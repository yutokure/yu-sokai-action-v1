// Fully opaque world layers can be graded in place. Upper layers are isolated
// before composition so the grade never takes the actors underneath as input.
const upperLayerCanvases = new WeakMap();
const upperImageCaches = new WeakMap();
const UPPER_IMAGE_CACHE_BYTES = 16 * 1024 * 1024;

function applyWorldColorGrade(context, grade, operation) {
  const { width, height } = context.canvas;
  context.save();
  try {
    context.resetTransform();
    context.filter = "none";
    context.shadowBlur = 0;
    context.globalCompositeOperation = operation;
    context.globalAlpha = grade.strength;
    context.fillStyle = grade.color;
    context.fillRect(0, 0, width, height);
  } finally {
    context.restore();
  }
}

export function gradeWorldBackground(context, grade) {
  // A translucent wash retains texture and contrast. The non-separable
  // "color" blend makes the Canvas rasterizer process the entire backdrop
  // pixel by pixel, which is especially expensive at high DPR.
  if (grade) applyWorldColorGrade(context, grade, "source-over");
}

// The upper tint preserves alpha and is affine in premultiplied RGB, so it
// can run on each immutable image before scaling or source-over composition.
// Keep the result at the asset's resolution, independent of camera and DPR.
export function prepareWorldGradeForegroundImages(owner, target, grade, images) {
  let cache = upperImageCaches.get(owner);
  if (!cache || cache.color !== grade.color || cache.strength !== grade.strength) {
    disposeUpperImages(owner);
    cache = { color: grade.color, strength: grade.strength, images: new Map(), bytes: 0 };
    upperImageCaches.set(owner, cache);
  }
  const missing = [...images].filter(image => !cache.images.has(image));
  if (missing.some(image => image.naturalWidth > 4096 || image.naturalHeight > 4096)) return null;
  const bytes = missing.reduce((total, image) => total + image.naturalWidth * image.naturalHeight * 4, 0);
  if (cache.bytes + bytes > UPPER_IMAGE_CACHE_BYTES) return null;
  for (const image of missing) {
    const surface = target.canvas.ownerDocument.createElement("canvas");
    surface.width = image.naturalWidth;
    surface.height = image.naturalHeight;
    const layer = surface.getContext("2d", { alpha: true });
    if (!layer) return null;
    layer.drawImage(image, 0, 0);
    applyWorldColorGrade(layer, grade, "source-atop");
    if (layer.isContextLost?.()) return null;
    cache.images.set(image, surface);
    cache.bytes += surface.width * surface.height * 4;
  }
  return cache.images;
}

export function beginWorldGradeForeground(owner, target) {
  let buffer = upperLayerCanvases.get(owner);
  if (!buffer) {
    buffer = target.canvas.ownerDocument.createElement("canvas");
    upperLayerCanvases.set(owner, buffer);
  }
  const { width, height } = target.canvas;
  if (buffer.width !== width || buffer.height !== height) {
    buffer.width = width;
    buffer.height = height;
  }
  const layer = buffer.getContext("2d", { alpha: true });
  if (!layer) return null;
  layer.resetTransform();
  layer.clearRect(0, 0, width, height);
  layer.globalAlpha = 1;
  layer.globalCompositeOperation = "source-over";
  const transform = target.getTransform();
  layer.setTransform(transform);
  layer.imageSmoothingEnabled = target.imageSmoothingEnabled;
  return layer;
}

export function compositeWorldGradeForeground(target, layer, grade) {
  if (!layer) return;
  // source-atop keeps the foreground's alpha coverage and avoids adding color
  // where its sprites have transparent pixels.
  applyWorldColorGrade(layer, grade, "source-atop");
  target.save();
  try {
    target.resetTransform();
    target.filter = "none";
    target.shadowBlur = 0;
    target.globalAlpha = 1;
    target.globalCompositeOperation = "source-over";
    target.drawImage(layer.canvas, 0, 0);
  } finally {
    target.restore();
  }
}

export function disposeWorldGradeForeground(owner) {
  disposeUpperImages(owner);
  const buffer = upperLayerCanvases.get(owner);
  if (!buffer) return;
  upperLayerCanvases.delete(owner);
  buffer.width = 0;
  buffer.height = 0;
}

function disposeUpperImages(owner) {
  const cache = upperImageCaches.get(owner);
  if (!cache) return;
  upperImageCaches.delete(owner);
  for (const surface of cache.images.values()) {
    surface.width = 0;
    surface.height = 0;
  }
}
