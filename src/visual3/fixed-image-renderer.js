import { StandardTileTintCache } from "../core-visuals/appearance.js";

const minimaps = new WeakMap();

export function fixedImageSourceRect({
  camera, viewport, logicalTileSize = 48, pixelsPerTile, mapWidth, mapHeight,
  imageWidth = mapWidth * pixelsPerTile, imageHeight = mapHeight * pixelsPerTile, overscanTiles = 1
}) {
  const sourcePerLogicalPixel = pixelsPerTile / logicalTileSize;
  const halfTilesX = viewport.width / logicalTileSize / 2 + overscanTiles;
  const halfTilesY = viewport.height / logicalTileSize / 2 + overscanTiles;
  const minTileX = Math.max(0, camera.x - halfTilesX);
  const minTileY = Math.max(0, camera.y - halfTilesY);
  const maxTileX = Math.min(mapWidth, imageWidth / pixelsPerTile, camera.x + halfTilesX);
  const maxTileY = Math.min(mapHeight, imageHeight / pixelsPerTile, camera.y + halfTilesY);
  const width = Math.max(0, maxTileX - minTileX);
  const height = Math.max(0, maxTileY - minTileY);
  // Match the world-to-screen transform even when the viewport edge crosses
  // a fractional tile. Rounding source and destination independently drifts.
  return {
    sx: minTileX * pixelsPerTile,
    sy: minTileY * pixelsPerTile,
    sw: width * pixelsPerTile,
    sh: height * pixelsPerTile,
    dx: viewport.width / 2 + (minTileX - camera.x) * logicalTileSize,
    dy: viewport.height / 2 + (minTileY - camera.y) * logicalTileSize,
    dw: width * logicalTileSize,
    dh: height * logicalTileSize,
    sourceScale: sourcePerLogicalPixel
  };
}

export class FixedImageRenderer3 {
  constructor({ image, foreground = null, pixelsPerTile, mapWidth, mapHeight }) {
    this.image = image;
    this.foreground = foreground;
    this.pixelsPerTile = pixelsPerTile;
    this.mapWidth = mapWidth;
    this.mapHeight = mapHeight;
  }

  draw(context, options, layer = "base") {
    const image = layer === "foreground" ? this.foreground : this.image;
    if (!image) return false;
    const rect = fixedImageSourceRect({ ...options, pixelsPerTile: this.pixelsPerTile,
      mapWidth: this.mapWidth, mapHeight: this.mapHeight,
      imageWidth: image.naturalWidth || image.width, imageHeight: image.naturalHeight || image.height });
    if (!rect.sw || !rect.sh) return true;
    context.save();
    context.globalAlpha = Math.max(0, Math.min(1, Number(options.opacity ?? 1)));
    try {
      const patches = layer === "base" && options.paint?.size ? this.visiblePaint(image, rect, options.paint) : [];
      const drawBase = () => context.drawImage(image, rect.sx, rect.sy, rect.sw, rect.sh, rect.dx, rect.dy, rect.dw, rect.dh);
      if (patches.length) {
        context.save();
        context.beginPath();
        context.rect(rect.dx, rect.dy, rect.dw, rect.dh);
        for (const { dx, dy, dw, dh } of patches) context.rect(dx, dy, dw, dh);
        context.clip("evenodd");
        try { drawBase(); } finally { context.restore(); }
        this.paintCache ??= new StandardTileTintCache({ maximumEntries: 4096, maximumBytes: 48 * 1024 * 1024 });
        // Quantize to the next display resolution so a zoomed-out view does not
        // decode every source pixel or evict the preceding frame's visible tiles.
        const rasterScale = Math.min(1, 2 ** Math.ceil(Math.log2(options.logicalTileSize ?? 48)) / this.pixelsPerTile);
        for (const { key, appearance, source, dx, dy, dw, dh } of patches) {
          const rasterSize = { width: Math.ceil(source.width * rasterScale), height: Math.ceil(source.height * rasterScale) };
          const canvas = this.paintCache.get(image, source, { sourceIdentity: key, appearance }, rasterSize);
          context.drawImage(canvas, dx, dy, dw, dh);
        }
      } else drawBase();
    } finally {
      context.restore();
    }
    return true;
  }

  visiblePaint(image, rect, paint) {
    const tile = this.pixelsPerTile;
    const scale = rect.dw / rect.sw;
    const right = rect.sx + rect.sw;
    const bottom = rect.sy + rect.sh;
    const patches = [];
    for (let y = Math.floor(rect.sy / tile); y < Math.ceil(bottom / tile); y++) {
      for (let x = Math.floor(rect.sx / tile); x < Math.ceil(right / tile); x++) {
        const key = `${x},${y}`;
        const appearance = paint.get(key)?.appearance;
        if (!appearance?.tint && !appearance?.hsv) continue;
        const sx = x * tile, sy = y * tile;
        const width = Math.min(tile, (image.naturalWidth || image.width) - sx);
        const height = Math.min(tile, (image.naturalHeight || image.height) - sy);
        if (width <= 0 || height <= 0) continue;
        patches.push({ key, appearance, source: { x: sx, y: sy, width, height },
          dx: rect.dx + (sx - rect.sx) * scale, dy: rect.dy + (sy - rect.sy) * scale,
          dw: width * scale, dh: height * scale });
      }
    }
    return patches;
  }

  minimap() {
    const image = this.image;
    const previous = minimaps.get(image);
    if (previous?.width === this.mapWidth && previous.height === this.mapHeight
        && previous.pixelsPerTile === this.pixelsPerTile) return previous.pixels;
    const canvas = document.createElement("canvas");
    canvas.width = this.mapWidth;
    canvas.height = this.mapHeight;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    context.drawImage(image, 0, 0, (image.naturalWidth || image.width) / this.pixelsPerTile,
      (image.naturalHeight || image.height) / this.pixelsPerTile);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
    minimaps.set(image, { width: canvas.width, height: canvas.height, pixelsPerTile: this.pixelsPerTile, pixels });
    return pixels;
  }

  dispose() {
    this.paintCache?.clear();
    this.image = null;
    this.foreground = null;
  }
}
