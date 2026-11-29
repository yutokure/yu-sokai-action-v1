// GF-Q: combat UI "chrome" - the cheap richness layer shared by the player panel, boss plate, toast, level banner,
// enemy plates, popup plates and the combo keyline, so they read as one family (same notch language, same keyline
// weights and colours, same top highlight).
//
// Cost model (the point of this module):
//   * Panels with a vertical gradient are painted ONCE per (variant, width, height, effects, backing scale) into a small
//     LRU-bounded cache of offscreen canvases and then composited with one drawImage per frame. The gradient is created
//     only inside paintChrome() (the cache builder); nothing here runs a gradient / shadow / filter per frame.
//   * Tiny things (enemy plates, popup plates, shine) are flat fills on a cut-corner path: no cache needed.
//   * The shine sweep is a pure one-shot function of its age (<= 360 ms, a single 2px diagonal, no loop). Effects LOW and
//     reduced motion return "inactive" (information is unchanged; only the sweep and the gradient are dropped).
//
// Pure: no globals, no clocks, no randomness. Canvas is only touched through the ctx / factory that callers pass in.
import { ALPHA, COLOR, LINE_WIDTH, withAlpha } from "./combat-ui-tokens.js";

/** Corner bit masks for notched (cut) corners. */
export const CORNER = Object.freeze({ tl: 1, tr: 2, br: 4, bl: 8 });

/** Family notch language: every variant is a plate with two diagonally opposite cut corners (boss: both top corners). */
export const CHROME_VARIANT = Object.freeze({
  panel: Object.freeze({ cut: 7, corners: CORNER.tl | CORNER.br, alpha: ALPHA.panelRaised, top: COLOR.surfaceTop, bottom: COLOR.surfaceBottom, keyline: COLOR.keyline }),
  boss: Object.freeze({ cut: 6, corners: CORNER.tl | CORNER.tr, alpha: ALPHA.panelRaised, top: COLOR.surfaceTop, bottom: COLOR.surfaceBottom, keyline: COLOR.keylineSoft }),
  toast: Object.freeze({ cut: 6, corners: CORNER.tl | CORNER.br, alpha: ALPHA.panelRaised, top: COLOR.surfaceTop, bottom: COLOR.surfaceBottom, keyline: COLOR.keyline })
});
export const CHROME_VARIANT_NAMES = Object.freeze(Object.keys(CHROME_VARIANT));

export const CHROME = Object.freeze({
  cacheLimit: 24,          // offscreen canvases kept (LRU); the real set in play is ~4-6
  maxSide: 1600,           // clamp of cached width / height (logical px)
  keylineWidth: LINE_WIDTH.hairline,
  highlightAlpha: 0.2,     // 1px inner highlight under the top edge
  plateCut: 3,             // small plates (enemy label, popup frame)
  plateAlpha: 0.92,
  sweep: Object.freeze({ ms: 320, maxMs: 360, widthPx: 2, slant: 0.45, peakAlpha: 0.5 })
});

// ---------------------------------------------------------------------------------------------
// Geometry (pure helpers on any 2D-path-like object)
// ---------------------------------------------------------------------------------------------

/** Trace a rectangle with notched corners (mask of CORNER bits). Starts a new path. */
export function traceCutRect(ctx, x, y, w, h, cut, corners) {
  const c = Math.max(0, Math.min(cut, w / 2, h / 2));
  const tl = corners & CORNER.tl ? c : 0;
  const tr = corners & CORNER.tr ? c : 0;
  const br = corners & CORNER.br ? c : 0;
  const bl = corners & CORNER.bl ? c : 0;
  ctx.beginPath();
  ctx.moveTo(x + tl, y);
  ctx.lineTo(x + w - tr, y);
  if (tr) ctx.lineTo(x + w, y + tr);
  ctx.lineTo(x + w, y + h - br);
  if (br) ctx.lineTo(x + w - br, y + h);
  ctx.lineTo(x + bl, y + h);
  if (bl) ctx.lineTo(x, y + h - bl);
  ctx.lineTo(x, y + tl);
  if (tl) ctx.lineTo(x + tl, y);
  ctx.closePath();
}

/** Same path, inset by `d` on every side (keyline centred on a pixel). */
function traceInset(ctx, w, h, cut, corners, d) {
  traceCutRect(ctx, d, d, w - 2 * d, h - 2 * d, Math.max(0, cut - d * 0.41), corners);
}

// ---------------------------------------------------------------------------------------------
// Cache key + LRU
// ---------------------------------------------------------------------------------------------
function side(value) {
  const n = Math.round(Number(value));
  return n >= 1 ? (n > CHROME.maxSide ? CHROME.maxSide : n) : 1;
}

export function chromeKey(variant, w, h, low, scale = 1) {
  const s = Math.round((Number(scale) > 0 ? Number(scale) : 1) * 4) / 4;
  return `${CHROME_VARIANT[variant] ? variant : "panel"}|${side(w)}|${side(h)}|${low ? 1 : 0}|${s}`;
}

/** Small LRU Map. `get` refreshes recency; `set` evicts the oldest beyond `limit`. */
export function createChromeCache(limit = CHROME.cacheLimit) {
  const map = new Map();
  const cap = Math.max(1, Math.floor(limit));
  return {
    get size() { return map.size; },
    limit: cap,
    get(key) {
      const value = map.get(key);
      if (value !== undefined) {
        map.delete(key);
        map.set(key, value);
      }
      return value;
    },
    set(key, value) {
      if (map.has(key)) map.delete(key);
      map.set(key, value);
      while (map.size > cap) map.delete(map.keys().next().value);
      return value;
    },
    clear() { map.clear(); },
    keys() { return [...map.keys()]; }
  };
}

// ---------------------------------------------------------------------------------------------
// Cache builder: the ONLY place a gradient is created (once per cache miss, never per frame)
// ---------------------------------------------------------------------------------------------

/**
 * Paint one chrome plate at the origin of `ctx` (logical w x h). HIGH: thin vertical navy gradient. LOW: flat fill.
 * Both: 1px keyline on the notched path and a 1px inner highlight just under the top edge.
 */
export function paintChrome(ctx, variantName, w, h, low) {
  const v = CHROME_VARIANT[variantName] || CHROME_VARIANT.panel;
  traceCutRect(ctx, 0, 0, w, h, v.cut, v.corners);
  if (low) {
    ctx.fillStyle = withAlpha(COLOR.surface, v.alpha);
  } else {
    const gradient = ctx.createLinearGradient(0, 0, 0, h);
    gradient.addColorStop(0, withAlpha(v.top, v.alpha));
    gradient.addColorStop(1, withAlpha(v.bottom, v.alpha));
    ctx.fillStyle = gradient;
  }
  ctx.fill();
  ctx.strokeStyle = v.keyline;
  ctx.lineWidth = CHROME.keylineWidth;
  traceInset(ctx, w, h, v.cut, v.corners, 0.5);
  ctx.stroke();
  // inner top highlight: stays on the straight part of the top edge
  const left = (v.corners & CORNER.tl ? v.cut : 0) + 2;
  const right = w - (v.corners & CORNER.tr ? v.cut : 0) - 2;
  if (right > left) {
    ctx.fillStyle = withAlpha(COLOR.textPrimary, CHROME.highlightAlpha);
    ctx.fillRect(left, 1, right - left, 1);
  }
}

function defaultCanvasFactory(w, h) {
  if (typeof OffscreenCanvas === "function") return new OffscreenCanvas(w, h);
  if (typeof document !== "undefined" && document.createElement) {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    return canvas;
  }
  return null;
}

/**
 * Cached bitmap for (variant, w, h, low, scale), or null when no offscreen canvas can be made (callers then paint
 * directly, which is still gradient-free in LOW and only costs one gradient per call on exotic hosts).
 */
export function getChromeBitmap(cache, variant, w, h, low, scale = 1, createCanvas = defaultCanvasFactory) {
  const key = chromeKey(variant, w, h, low, scale);
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  const lw = side(w);
  const lh = side(h);
  const s = Math.round((Number(scale) > 0 ? Number(scale) : 1) * 4) / 4;
  const canvas = createCanvas(Math.max(1, Math.round(lw * s)), Math.max(1, Math.round(lh * s)));
  let bitmap = null;
  const bctx = canvas && canvas.getContext ? canvas.getContext("2d") : null;
  if (bctx) {
    bctx.scale(s, s);
    paintChrome(bctx, variant, lw, lh, low);
    bitmap = canvas;
  }
  return cache.set(key, bitmap);
}

/**
 * Draw a chrome plate at (x, y). One drawImage on a cache hit. Coordinates are rounded to whole pixels so the 1px
 * keyline stays crisp (the bitmap is a 1:1 copy at the backing scale).
 */
export function drawChrome(ctx, cache, variant, x, y, w, h, low, scale = 1, createCanvas) {
  const lw = side(w);
  const lh = side(h);
  const bitmap = getChromeBitmap(cache, variant, lw, lh, low, scale, createCanvas);
  const px = Math.round(x);
  const py = Math.round(y);
  if (bitmap) {
    ctx.drawImage(bitmap, px, py, lw, lh);
    return true;
  }
  ctx.save();
  ctx.translate(px, py);
  paintChrome(ctx, variant, lw, lh, low);
  ctx.restore();
  return false;
}

// ---------------------------------------------------------------------------------------------
// One-shot shine sweep
// ---------------------------------------------------------------------------------------------

/** Sweep duration (ms). 0 for LOW / reduced motion (no sweep at all). */
export function shineDuration({ effects = "high", reduced = false } = {}) {
  return reduced || effects === "low" ? 0 : CHROME.sweep.ms;
}

/**
 * Sweep progress 0..1 for an age in ms since the key moment; -1 when inactive (before start, after end, LOW, reduced,
 * non-finite age). A sweep can never restart by itself: it is a pure function of age and ends for good at `ms`.
 */
export function shineProgress(ageMs, options) {
  const duration = shineDuration(options);
  const age = Number(ageMs);
  if (duration <= 0 || !(age >= 0) || age >= duration) return -1;
  return age / duration;
}

/** Alpha envelope of the sweep (0 at both ends, peak mid-way). */
export function shineAlpha(t) {
  if (!(t >= 0 && t <= 1)) return 0;
  return CHROME.sweep.peakAlpha * Math.sin(Math.PI * t);
}

/**
 * Diagonal sweep segment ("/" leaning) clipped analytically to the rect [0,w]x[0,h] (no ctx.clip needed).
 * Writes {x1,y1,x2,y2} into `out` and returns true when any part is inside.
 */
export function shineSegment(w, h, t, out = { x1: 0, y1: 0, x2: 0, y2: 0 }) {
  if (!(t >= 0 && t <= 1) || !(w > 0) || !(h > 0)) return false;
  const lean = h * CHROME.sweep.slant;
  // bottom end x runs -lean/2 .. w + lean/2 ; the top end is `lean` to the right of it
  const xb = -lean + (w + lean) * t;
  // x at fractional height u from the bottom: xb + lean * u. Keep 0 <= x <= w.
  let u0 = 0;
  let u1 = 1;
  if (lean > 0) {
    u0 = Math.max(u0, (0 - xb) / lean);
    u1 = Math.min(u1, (w - xb) / lean);
  } else if (xb < 0 || xb > w) {
    return false;
  }
  if (!(u1 > u0)) return false;
  out.x1 = xb + lean * u0;
  out.y1 = h - h * u0;
  out.x2 = xb + lean * u1;
  out.y2 = h - h * u1;
  return true;
}

const segmentScratch = { x1: 0, y1: 0, x2: 0, y2: 0 };

/** Draw the sweep over the rect at (x, y, w, h). Leaves globalAlpha at `baseAlpha`. Returns true if drawn. */
export function drawShine(ctx, x, y, w, h, t, baseAlpha = 1) {
  const a = shineAlpha(t);
  if (a <= 0 || !shineSegment(w, h, t, segmentScratch)) return false;
  ctx.globalAlpha = baseAlpha * a;
  ctx.strokeStyle = COLOR.textPrimary;
  ctx.lineWidth = CHROME.sweep.widthPx;
  ctx.lineCap = "butt";
  ctx.beginPath();
  ctx.moveTo(x + segmentScratch.x1, y + segmentScratch.y1);
  ctx.lineTo(x + segmentScratch.x2, y + segmentScratch.y2);
  ctx.stroke();
  ctx.globalAlpha = baseAlpha;
  return true;
}

// ---------------------------------------------------------------------------------------------
// Small flat helpers shared by plates
// ---------------------------------------------------------------------------------------------

/** Flat notched plate (enemy label / popup frame): fill, 1px keyline at `lw`, 1px top highlight. No cache needed. */
export function drawFlatPlate(ctx, x, y, w, h, fill, keyline, lw = 1, cut = CHROME.plateCut, corners = CORNER.tl | CORNER.br, highlight = true) {
  traceCutRect(ctx, x, y, w, h, cut, corners);
  ctx.fillStyle = fill;
  ctx.fill();
  if (keyline) {
    ctx.strokeStyle = keyline;
    ctx.lineWidth = lw;
    traceCutRect(ctx, x + lw / 2, y + lw / 2, w - lw, h - lw, Math.max(0, cut - lw * 0.41), corners);
    ctx.stroke();
  }
  if (highlight && w > 2 * (cut + 2) + 2) {
    ctx.fillStyle = withAlpha(COLOR.textPrimary, CHROME.highlightAlpha);
    ctx.fillRect(x + cut + 1, y + lw, w - 2 * cut - 2, 1);
  }
}

/** Corner tick marks (danger legibility): 4 L-shapes in one path, `len` long. Caller sets stroke style / width. */
export function traceCornerTicks(ctx, x, y, w, h, len, inset = 0) {
  ctx.beginPath();
  const x0 = x + inset;
  const y0 = y + inset;
  const x1 = x + w - inset;
  const y1 = y + h - inset;
  ctx.moveTo(x1 - len, y0); ctx.lineTo(x1, y0); ctx.lineTo(x1, y0 + len);   // top-right
  ctx.moveTo(x0, y1 - len); ctx.lineTo(x0, y1); ctx.lineTo(x0 + len, y1);   // bottom-left
}
