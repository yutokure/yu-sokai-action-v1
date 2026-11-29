// All budgets are RGBA backing stores or typed-array bytes. Browser bookkeeping
// is implementation-dependent. A bake has its own allowance while the two
// persistent caches remain live.
const MiB = 1024 * 1024;
const TEMPLATE_BYTES = 10 * MiB;
const SOURCE_BYTES = MiB;
const SCRATCH_BYTES = 5 * MiB;
const MAX_ENTRIES = 64;
const MAX_STACK = 16;
const MAX_RUN = 8;
const MAX_DEPTH = 32;

function newCanvas(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function releaseCanvas(canvas) {
  canvas.width = 0;
  canvas.height = 0;
}

function releaseTemplate(template) {
  for (const surface of template.surfaces) releaseCanvas(surface);
}

function scratchBudget() {
  let used = 0;
  return {
    take(bytes) {
      if (used + bytes > SCRATCH_BYTES) throw new RangeError("Decoration raster scratch budget");
      used += bytes;
    },
    give(bytes) { used -= bytes; }
  };
}

function supportsContext(ctx, zoom) {
  const t = ctx.getTransform(), attributes = ctx.getContextAttributes?.();
  return !ctx.isContextLost?.() && zoom > 0 && t.b === 0 && t.c === 0 && t.a * zoom >= 1 && t.d * zoom >= 1
    && Number.isInteger(t.a * zoom) && Number.isInteger(t.d * zoom)
    && ctx.globalCompositeOperation === "source-over" && ctx.filter === "none"
    && ctx.shadowColor === "rgba(0, 0, 0, 0)"
    && (!attributes?.colorSpace || attributes.colorSpace === "srgb")
    && (!attributes?.colorType || attributes.colorType === "unorm8");
}

// At a texel boundary two equivalent drawImage rectangles can land on
// opposite sides of a backing pixel's center after Canvas matrix rounding.
// Keep the atlas rectangle intact there, especially for horizontal runs.
function nearSampleBoundary(edge, extent) {
  const roundingMargin = Math.max(1 / 256, (Math.abs(edge) + extent) * 2 ** -20);
  return Math.abs(edge - Math.floor(edge) - .5) <= roundingMargin;
}

// A single cache lookup per distinct entry each layer still observes image
// replacement, frame edits and asset leases on every draw.
function spriteFrame(row, frames, imageFor, imageId) {
  const entry = row.entry, sprite = entry.sprite;
  if (!sprite || entry.proceduralAsset || row.animation) return null;
  const prior = frames.get(entry);
  if (prior && prior.owner === row.imageOwner) return prior;
  if (typeof sprite.asset !== "string" || !/\.png$/i.test(sprite.asset)) return null;
  const image = imageFor(row.imageOwner, sprite.asset);
  const width = sprite.frameWidth, height = sprite.frameHeight;
  if (!image || !Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width < 1 || height < 1) return null;
  const index = Math.max(0, Math.floor(Number(sprite.frame) || 0));
  const columns = Math.max(1, Math.floor(image.naturalWidth / width));
  const sx = index % columns * width, sy = Math.floor(index / columns) * height;
  if (!Number.isSafeInteger(sx) || !Number.isSafeInteger(sy)
    || sx + width > image.naturalWidth || sy + height > image.naturalHeight) return null;
  const frame = { owner: row.imageOwner, image, sx, sy, width, height, ax: sprite.anchor?.x ?? width / 2,
    ay: sprite.anchor?.y ?? height, key: [imageId(image), sx, sy, width, height].join("/") };
  frames.set(entry, frame);
  return frame;
}

function drawFrame(ctx, frame, x, y) {
  ctx.drawImage(frame.image, frame.sx, frame.sy, frame.width, frame.height, x, y, frame.width, frame.height);
}

// Each premultiplied source-over component is monotone in the destination
// component. A byte-identical result over transparent, opaque black and opaque
// white is therefore independent of all background RGBA, including actors.
// Other pixels keep the individual source samples in their original order.
function classifyPixels(width, height, commands, createCanvas, scratch) {
  const pixels = width * height;
  // Three readbacks, probe surface, output plane and per-pixel depth.
  scratch.take(pixels * 21);
  const probe = createCanvas(width, height);
  try {
    const target = probe.getContext("2d");
    const [clear, black, white] = [null, "#000", "#fff"].map(fill => {
      if (fill) {
        target.fillStyle = fill;
        target.fillRect(0, 0, width, height);
      }
      for (const { frame, x } of commands) drawFrame(target, frame, x, 0);
      const bytes = target.getImageData(0, 0, width, height).data;
      if (target.isContextLost?.() || (fill && bytes[3] !== 255)) throw new Error("Decoration probe surface lost");
      return new Uint32Array(bytes.buffer);
    });
    const first = new Uint32Array(pixels), depths = new Uint8Array(pixels);
    for (let i = 0; i < pixels; i++) {
      if (clear[i] === black[i] && clear[i] === white[i]) {
        first[i] = clear[i];
        depths[i] = 255;
      }
    }
    return { planes: [first], depths };
  } finally {
    releaseCanvas(probe);
    scratch.give(pixels * 16);
  }
}

function appendSamples(planes, depths, width, height, frame, offset, source, scratch) {
  for (let y = 0; y < height; y++) {
    const left = source.left[y], right = source.right[y];
    let target = y * width + offset + left;
    let src = y * frame.width + left;
    for (let x = left; x < right; x++, src++, target++) {
      const depth = depths[target], sample = source.pixels[src];
      if (!sample || depth === 255) continue;
      if (depth >= MAX_DEPTH) throw new RangeError("Decoration raster depth");
      if (depth === planes.length) {
        scratch.take(width * height * 4);
        planes.push(new Uint32Array(width * height));
      }
      planes[depth][target] = sample;
      depths[target]++;
    }
  }
}

function croppedPlane(pixels, width, height, previous, surfaces, createCanvas, scratch) {
  let left = width, top = height, right = -1, bottom = -1, hash = 1;
  for (let i = 0; i < pixels.length; i++) {
    if (!pixels[i]) continue;
    const x = i % width, y = Math.floor(i / width);
    left = Math.min(left, x); right = Math.max(right, x);
    top = Math.min(top, y); bottom = Math.max(bottom, y);
    hash = Math.imul(hash ^ pixels[i], 16777619) ^ i;
  }
  if (right < left) return null;
  // In particular, consecutive shadow samples often form identical planes.
  for (const record of previous) {
    if (record.hash === hash && record.pixels.every((value, i) => value === pixels[i])) return record.layer;
  }
  const w = right - left + 1, h = bottom - top + 1, bytes = w * h * 4;
  scratch.take(bytes * 2);
  const canvas = createCanvas(w, h);
  surfaces.push(canvas);
  const target = canvas.getContext("2d"), data = target.createImageData(w, h);
  const dest = new Uint32Array(data.data.buffer);
  for (let y = 0; y < h; y++) {
    const start = (y + top) * width + left;
    dest.set(pixels.subarray(start, start + w), y * w);
  }
  target.putImageData(data, 0, 0);
  if (target.isContextLost?.()) throw new Error("Decoration template surface lost");
  scratch.give(bytes);
  const layer = { canvas, x: left, y: top, w, h };
  previous.push({ pixels, hash, layer });
  return layer;
}

function sameCellStack(first, next) {
  return first.x === next.x && first.y === next.y && first.opacity === 1 && next.opacity === 1
    && first.frame.ax === next.frame.ax && first.frame.ay === next.frame.ay
    && first.frame.width === next.frame.width && first.frame.height === next.frame.height;
}

function nextCellMatches(commands, start, stride, end, count) {
  if (end + stride > commands.length) return false;
  const first = commands[start];
  for (let i = 0; i < stride; i++) {
    const next = commands[end + i];
    if (next.x !== first.x + count || next.y !== first.y || next.opacity !== 1
      || next.frame.ax !== first.frame.ax || next.frame.ay !== first.frame.ay
      || next.frame.key !== commands[start + i].frame.key) return false;
  }
  return true;
}

export class DecorationRasterCache {
  constructor(createCanvas = newCanvas) {
    this.createCanvas = createCanvas;
    this.templates = new Map();
    this.sources = new Map();
    this.unavailable = new Set();
    this.imageIds = new WeakMap();
    this.nextId = 0;
    this.stats = { hits: 0, builds: 0, buildMs: 0, draws: 0, individual: 0, deferred: 0, failures: 0,
      horizontalRuns: 0, horizontalCells: 0, bytes: 0, sourceBytes: 0, entries: 0, sourceEntries: 0 };
  }

  clear() {
    for (const template of this.templates.values()) releaseTemplate(template);
    this.templates.clear();
    this.sources.clear();
    this.unavailable.clear();
    this.imageIds = new WeakMap();
    this.stats.bytes = this.stats.sourceBytes = this.stats.entries = this.stats.sourceEntries = 0;
  }

  imageId(image) {
    const src = image.currentSrc || image.src;
    let stamp = this.imageIds.get(image);
    if (!stamp || stamp.src !== src) {
      stamp = { id: ++this.nextId, src };
      this.imageIds.set(image, stamp);
    }
    return stamp.id;
  }

  source(frame, scratch) {
    let record = this.sources.get(frame.key);
    if (record) {
      this.sources.delete(frame.key);
      this.sources.set(frame.key, record);
      return record;
    }
    const { width, height } = frame;
    const bitmapBytes = width * height * 4;
    const bytes = bitmapBytes + height * 4;
    scratch.take(bitmapBytes + bytes);
    const canvas = this.createCanvas(width, height);
    try {
      const target = canvas.getContext("2d");
      drawFrame(target, frame, 0, 0);
      const pixels = new Uint32Array(target.getImageData(0, 0, width, height).data.buffer);
      if (target.isContextLost?.()) throw new Error("Decoration source surface lost");
      const left = new Uint16Array(height), right = new Uint16Array(height);
      for (let y = 0; y < height; y++) {
        let a = 0, b = width;
        while (a < b && !pixels[y * width + a]) a++;
        while (b > a && !pixels[y * width + b - 1]) b--;
        left[y] = a;
        right[y] = b;
      }
      record = { pixels, left, right, bytes };
      while (this.sources.size >= MAX_ENTRIES || this.stats.sourceBytes + bytes > SOURCE_BYTES) {
        const oldest = this.sources.keys().next().value;
        const evicted = this.sources.get(oldest);
        this.sources.delete(oldest);
        this.stats.sourceBytes -= evicted.bytes;
        this.stats.bytes -= evicted.bytes;
      }
      this.sources.set(frame.key, record);
      this.stats.sourceBytes += bytes;
      this.stats.bytes += bytes;
      this.stats.sourceEntries = this.sources.size;
      return record;
    } finally {
      releaseCanvas(canvas);
      scratch.give(bitmapBytes + bytes);
    }
  }

  bake(stack, count, tileSize) {
    const frame = stack[0].frame;
    const width = frame.width + (count - 1) * tileSize, height = frame.height;
    const commands = [];
    for (let n = 0; n < count; n++) {
      for (const cmd of stack) commands.push({ frame: cmd.frame, x: n * tileSize });
    }
    const scratch = scratchBudget(), surfaces = [];
    try {
      const { planes, depths } = classifyPixels(width, height, commands, this.createCanvas, scratch);
      for (const cmd of commands) {
        const source = this.source(cmd.frame, scratch);
        appendSamples(planes, depths, width, height, cmd.frame, cmd.x, source, scratch);
      }
      const previous = [];
      const layers = planes.map(plane => croppedPlane(plane, width, height, previous, surfaces, this.createCanvas, scratch)).filter(Boolean);
      const template = { surfaces, layers, bytes: surfaces.reduce((sum, c) => sum + c.width * c.height * 4, 0), lost: false };
      for (const canvas of surfaces) canvas.addEventListener("contextlost", () => { template.lost = true; }, { once: true });
      return template;
    } catch (error) {
      for (const surface of surfaces) releaseCanvas(surface);
      throw error;
    }
  }

  template(commands, start, stride, count, tileSize, budget) {
    const stack = commands.slice(start, start + stride);
    const key = count + ":" + tileSize + ":" + stack.map(cmd => cmd.frame.key).join(",");
    let template = this.templates.get(key);
    if (template?.lost) {
      this.templates.delete(key);
      this.stats.bytes -= template.bytes;
      releaseTemplate(template);
      template = null;
    }
    if (template) {
      this.templates.delete(key);
      this.templates.set(key, template);
      this.stats.hits++;
      return template;
    }
    if (this.unavailable.has(key)) return null;
    if (budget.count >= 2 || budget.ms >= 4) { this.stats.deferred++; return null; }
    const started = performance.now();
    budget.count++;
    try {
      template = this.bake(stack, count, tileSize);
    } catch {
      if (this.unavailable.size >= MAX_ENTRIES) this.unavailable.delete(this.unavailable.values().next().value);
      this.unavailable.add(key);
      this.stats.failures++;
      return null;
    } finally {
      const elapsed = performance.now() - started;
      this.stats.buildMs += elapsed;
      budget.ms += elapsed;
    }
    while (this.templates.size >= MAX_ENTRIES || this.stats.bytes - this.stats.sourceBytes + template.bytes > TEMPLATE_BYTES) {
      const oldest = this.templates.keys().next().value;
      const evicted = this.templates.get(oldest);
      this.templates.delete(oldest);
      this.stats.bytes -= evicted.bytes;
      releaseTemplate(evicted);
    }
    this.templates.set(key, template);
    this.stats.bytes += template.bytes;
    this.stats.entries = this.templates.size;
    this.stats.builds++;
    return template;
  }

  draw(ctx, rows, layer, { imageFor, project, zoom, tileSize }) {
    if (!supportsContext(ctx, zoom) || !Number.isSafeInteger(tileSize) || tileSize <= 0 ||
        tileSize * zoom / tileSize !== zoom || rows.length > 8192) return false;
    const commands = [], frames = new Map(), id = image => this.imageId(image);
    // Do not paint anything before deciding whether this layer needs the
    // existing animated, procedural, missing-media or special-context path.
    for (const row of rows) {
      if (row.layer !== layer) continue;
      const frame = spriteFrame(row, frames, imageFor, id), opacity = row.opacity ?? 1;
      if (!frame || !(opacity >= 0 && opacity <= 1)) return false;
      commands.push({ frame, x: row.x, y: row.y, opacity });
    }
    const transform = ctx.getTransform(), budget = { count: 0, ms: 0 };
    const pixelX = transform.a * zoom, pixelY = transform.d * zoom;
    let alpha = ctx.globalAlpha;
    ctx.save();
    try {
      ctx.imageSmoothingEnabled = false;
      for (let start = 0; start < commands.length;) {
        const cmd = commands[start], frame = cmd.frame, point = project(cmd.x, cmd.y);
        const originX = transform.e + transform.a * point.x, originY = transform.f + transform.d * point.y;
        let end = start + 1;
        while (end < commands.length && end - start < MAX_STACK && sameCellStack(cmd, commands[end])) end++;
        const stride = end - start;
        let count = 1, template = null;
        const cacheable = stride >= 3 && frame.width * frame.height <= 65536 && frame.width <= 65535 && frame.height <= 65535;
        if (cacheable) {
          while (count < MAX_RUN && (frame.width + count * tileSize) * frame.height <= 131072
            && nextCellMatches(commands, start, stride, end, count)) {
            count++;
            end += stride;
          }
        }
        // The source-over path has no filter or shadow. Include a backing pixel
        // of slack for the Canvas implementation's rounding of fractional pans.
        const left = originX - frame.ax * pixelX, top = originY - frame.ay * pixelY;
        if (left > ctx.canvas.width + 1 || top > ctx.canvas.height + 1 || top + frame.height * pixelY < -1 ||
            left + (frame.width + (count - 1) * tileSize) * pixelX < -1) {
          start = end;
          continue;
        }
        const width = (frame.width + (count - 1) * tileSize) * pixelX;
        const height = frame.height * pixelY;
        if (cacheable && !nearSampleBoundary(left, width) && !nearSampleBoundary(top, height)) {
          template = this.template(commands, start, stride, count, tileSize, budget);
        }
        ctx.setTransform(transform.a, 0, 0, transform.d, originX, originY);
        if (template) {
          if (alpha !== 1) {
            ctx.globalAlpha = 1;
            alpha = 1;
          }
          for (const { canvas, x, y, w, h } of template.layers) {
            ctx.drawImage(canvas, (x - frame.ax) * zoom, (y - frame.ay) * zoom, w * zoom, h * zoom);
            this.stats.draws++;
          }
          if (count > 1) { this.stats.horizontalRuns++; this.stats.horizontalCells += count; }
        } else {
          // Only this cell needs to fall back. Re-evaluate adjacent cells
          // in order; their individually cached template may already exist.
          end = start + stride;
          for (let i = start; i < end; i++) {
            const { frame: f, opacity } = commands[i];
            if (alpha !== opacity) {
              ctx.globalAlpha = opacity;
              alpha = opacity;
            }
            ctx.drawImage(f.image, f.sx, f.sy, f.width, f.height, -f.ax * zoom, -f.ay * zoom, f.width * zoom, f.height * zoom);
            this.stats.individual++;
          }
        }
        start = end;
      }
    } finally {
      ctx.restore();
    }
    return true;
  }
}
