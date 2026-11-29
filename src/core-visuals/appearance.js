import { RENDER_SLOT_DEFAULTS, projectAuthoringPalette, renderSlotsFor, validatePaletteContract, knownScenePaletteRole } from './palette-contract.js';
import { stateMaterial } from './semantic-landmarks.js';
const COLOR_PATTERN = /^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/i;
const ORIENTATIONS = new Set([0, 90, 180, 270]);

const STATE_HSV = Object.freeze({
  normal: Object.freeze({ hue: 0, saturation: 1, value: 1, alpha: 1 }),
  withered: Object.freeze({ hue: -12, saturation: .45, value: .7, alpha: 1 }),
  burnt: Object.freeze({ hue: 8, saturation: .28, value: .42, alpha: 1 }),
  frozen: Object.freeze({ hue: 0, saturation: .35, value: 1.12, alpha: 1 }),
  damaged: Object.freeze({ hue: 0, saturation: .8, value: .72, alpha: 1 }),
  overgrown: Object.freeze({ hue: 0, saturation: .82, value: .82, alpha: 1 }),
  corroded: Object.freeze({ hue: 24, saturation: .62, value: .67, alpha: 1 }),
  holographic: Object.freeze({ hue: 0, saturation: 1.2, value: 1.18, alpha: .72 }),
  unstable: Object.freeze({ hue: 0, saturation: 1.2, value: 1.12, alpha: .82 })
});

const FALLBACK_PALETTE = RENDER_SLOT_DEFAULTS;

function clamp(value, minimum, maximum, fallback) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(minimum, Math.min(maximum, number)) : fallback;
}

function byte(value) {
  return Math.max(0, Math.min(255, Math.round(value)));
}

export function validColor(value) {
  return typeof value === "string" && COLOR_PATTERN.test(value);
}

export function normalizeColor(value, label = "color") {
  if (!validColor(value)) throw new Error(`${label} must use #RRGGBB or #RRGGBBAA`);
  return value.toLowerCase();
}

export function parseColor(value) {
  const normalized = normalizeColor(value);
  return {
    red: Number.parseInt(normalized.slice(1, 3), 16),
    green: Number.parseInt(normalized.slice(3, 5), 16),
    blue: Number.parseInt(normalized.slice(5, 7), 16),
    alpha: normalized.length === 9 ? Number.parseInt(normalized.slice(7, 9), 16) : 255
  };
}

export function formatColor({ red, green, blue, alpha = 255 }) {
  const parts = [red, green, blue, alpha].map(value => byte(value).toString(16).padStart(2, "0"));
  return `#${parts.slice(0, 3).join("")}${parts[3] === "ff" ? "" : parts[3]}`;
}

export function rgbToHsv({ red, green, blue }) {
  const r = red / 255, g = green / 255, b = blue / 255;
  const maximum = Math.max(r, g, b), minimum = Math.min(r, g, b), delta = maximum - minimum;
  let hue = 0;
  if (delta) hue = maximum === r ? 60 * (((g - b) / delta) % 6) : maximum === g ? 60 * ((b - r) / delta + 2) : 60 * ((r - g) / delta + 4);
  return { hue: (hue + 360) % 360, saturation: maximum ? delta / maximum : 0, value: maximum };
}

export function hsvToRgb({ hue, saturation, value }) {
  const chroma = value * saturation;
  const sector = ((hue % 360) + 360) % 360 / 60;
  const x = chroma * (1 - Math.abs(sector % 2 - 1));
  const [r, g, b] = sector < 1 ? [chroma, x, 0] : sector < 2 ? [x, chroma, 0] : sector < 3 ? [0, chroma, x]
    : sector < 4 ? [0, x, chroma] : sector < 5 ? [x, 0, chroma] : [chroma, 0, x];
  const m = value - chroma;
  return { red: byte((r + m) * 255), green: byte((g + m) * 255), blue: byte((b + m) * 255) };
}

export function normalizeHsv(raw = {}) {
  const rawHue = Number(raw.hue);
  return Object.freeze({
    hue: Number.isFinite(rawHue) ? ((rawHue % 360) + 360) % 360 : 0,
    saturation: clamp(raw.saturation, 0, 2, 1),
    value: clamp(raw.value, 0, 2, 1),
    alpha: clamp(raw.alpha, 0, 1, 1)
  });
}

function transformRgba(source, adjustment, tintColor) {
  const neutral = adjustment.hue === 0 && adjustment.saturation === 1 && adjustment.value === 1;
  let rgb = source;
  if (!neutral) {
    const value = rgbToHsv(source);
    rgb = hsvToRgb({
      hue: value.hue + adjustment.hue,
      saturation: Math.max(0, Math.min(1, value.saturation * adjustment.saturation)),
      value: Math.max(0, Math.min(1, value.value * adjustment.value))
    });
  }
  return {
    red: rgb.red * tintColor.red / 255,
    green: rgb.green * tintColor.green / 255,
    blue: rgb.blue * tintColor.blue / 255,
    alpha: source.alpha * adjustment.alpha * tintColor.alpha / 255
  };
}

export function transformColor(color, hsv = {}, tint = "#ffffff") {
  return formatColor(transformRgba(parseColor(color), normalizeHsv(hsv), parseColor(tint)));
}

function sortedObject(value) {
  if (Array.isArray(value)) return value.map(sortedObject);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.keys(value).sort().map(key => [key, sortedObject(value[key])]));
}

export function stableStringify(value) {
  return JSON.stringify(sortedObject(value));
}

function normalizePalette(raw, slots, label) {
  if (raw === undefined || raw === null) return Object.freeze({});
  if (typeof raw !== "object" || Array.isArray(raw)) throw new Error(`${label} palette must be an object`);
  const entries = Object.entries(raw);
  if (entries.length > 16) throw new Error(`${label} palette cannot exceed 16 slots`);
  const supported = new Set(slots);
  const result = {};
  for (const [slot, color] of entries) {
    if (!supported.has(slot)) throw new Error(`${label} palette slot is unsupported: ${slot}`);
    result[slot] = normalizeColor(color, `${label}.${slot}`);
  }
  return Object.freeze(result);
}

export function normalizeAppearance(asset, raw = {}) {
  if (!asset?.id) throw new Error("appearance requires a catalog asset");
  const state = String(raw.state || "normal");
  if (!(asset.supportedStates || ["normal"]).includes(state)) throw new Error(`${asset.id} does not support state ${state}`);
  const variant = Math.floor(Number(raw.variant) || 0);
  if (variant < 0 || variant > 15 || variant >= (asset.variantCount || 1)) throw new Error(`${asset.id} variant is out of range: ${raw.variant}`);
  const orientation = Math.floor(Number(raw.orientation ?? 0));
  if (!ORIENTATIONS.has(orientation)) throw new Error(`orientation must be 0, 90, 180, or 270`);
  return Object.freeze({
    palette: normalizePalette(raw.palette, asset.paletteSlots || [], asset.id),
    state,
    variant,
    orientation,
    ...((asset.kind === "floor" || asset.kind === "wall") && raw.solidSurface === true && { solidSurface: true }),
    hsv: normalizeHsv(raw.hsv),
    tint: normalizeColor(raw.tint || "#ffffff", `${asset.id}.tint`)
  });
}

function paletteValue(slot, palette) {
  if (palette[slot]) return palette[slot];
  if (["leaf", "stem", "branch", "bark", "trunk"].includes(slot)) return palette.organic || palette.body;
  if (["tissue", "membrane", "vein", "fluid", "eye", "bioluminescent"].includes(slot)) return palette.organic || palette.accent;
  if (["panel", "metal", "warning"].includes(slot)) return palette.metal || palette.secondary;
  if (["petal", "flowerCenter", "fabric", "trim", "surface", "detail", "spine"].includes(slot)) return palette.accent || palette.secondary;
  if (["light", "emissive"].includes(slot)) return palette.emissive || palette.light;
  return FALLBACK_PALETTE[slot] || palette.base || FALLBACK_PALETTE.base;
}

export function resolveAppearance(asset, raw = {}, { theme = null, scene = null } = {}) {
  const errors = validatePaletteContract(asset);
  if (errors.length) throw new Error(errors.join('\n'));
  const normalized = normalizeAppearance(asset, raw);
  const themePalette = theme?.palette || {};
  const scenePalette = scene?.coreStyle?.palette || scene?.palette || {};
  const assetPalette = asset.defaultPalette || {};
  for (const [label,palette] of [['theme',themePalette],['scene',scenePalette]]) {
    for (const [slot,color] of Object.entries(palette)) {
      // Legacy theme/scene material colours remain supported; unknown vocabulary fails.
      if (!knownScenePaletteRole(slot)) throw new Error(`${label}: unknown render palette slot ${slot}`);
      normalizeColor(color,`${label}.${slot}`);
    }
  }
  const base = { ...RENDER_SLOT_DEFAULTS, ...assetPalette, ...projectAuthoringPalette(asset,themePalette), ...projectAuthoringPalette(asset,scenePalette) };
  const instancePalette = projectAuthoringPalette(asset,normalized.palette);
  const renderState = asset.stateAliases?.[normalized.state] || normalized.state;
  const charred={wood:{saturation:.22,value:.32},stone:{saturation:.5,value:.60},metal:{saturation:.45,value:.58},machine:{saturation:.35,value:.48},organic:{saturation:.25,value:.42}};
  const stateHsv = renderState==='burnt' ? {...STATE_HSV.burnt,...charred[stateMaterial(asset)]} : STATE_HSV[renderState] || STATE_HSV.normal;
  const effectivePalette = {};
  for (const slot of renderSlotsFor(asset)) {
    if (slot === 'shadow') { effectivePalette.shadow = RENDER_SLOT_DEFAULTS.shadow; continue; }
    const preState = normalizeColor(paletteValue(slot, base), `${asset.id}.${slot}`);
    let afterState = transformColor(preState, stateHsv);
    const stateTint = {frozen:['#b7dcff',.3],holographic:['#58dbff',.65],unstable:['#c778ee',.40]}[renderState];
    if(stateTint && slot !== 'outline') {
      const color=parseColor(afterState),tint=parseColor(stateTint[0]),amount=stateTint[1];
      afterState=formatColor({red:color.red*(1-amount)+tint.red*amount,green:color.green*(1-amount)+tint.green*amount,blue:color.blue*(1-amount)+tint.blue*amount,alpha:color.alpha});
    }
    const bound = instancePalette[slot] || afterState;
    effectivePalette[slot] = transformColor(bound, normalized.hsv, normalized.tint);
  }
  return Object.freeze({ ...normalized, effectivePalette: Object.freeze(effectivePalette) });
}

export function visualCacheKey({ assetId = "", materialId = "", sourceIdentity = "", theme = "", appearance = {}, connectionMask = 0, scale = 1, dpr = 1 } = {}) {
  return stableStringify({ assetId, materialId, sourceIdentity, theme, appearance, connectionMask: Number(connectionMask) || 0, scale: Number(scale) || 1, dpr: Number(dpr) || 1 });
}

export function deterministicUnit(...parts) {
  let hash = 2166136261;
  for (const character of parts.join("|")) {
    hash ^= character.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  hash ^= hash >>> 16;
  return (hash >>> 0) / 0xffffffff;
}

export function motionSample(asset, { worldSeed = 1, x = 0, y = 0, variant = 0, timeMs = 0, reduceMotion = false, reduceFlicker = false } = {}) {
  const motion = asset?.motion;
  if (!motion || reduceMotion) return Object.freeze({ type: "none", phase: 0, amount: 0 });
  const phase = deterministicUnit(worldSeed, asset.id, x, y, variant) * Math.PI * 2;
  const hz = motion.type === "flicker" && reduceFlicker ? Math.min(.5, motion.frequency) : Math.min(motion.maximumHz || 60, motion.frequency || 1);
  const amount = Math.sin(timeMs / 1000 * Math.PI * 2 * hz + phase) * (motion.amplitude || 0);
  return Object.freeze({ type: motion.type, phase, amount });
}

function disposeTintCanvas(canvas) {
  try { canvas?.close?.(); } catch { /* best-effort native release */ }
  if (!canvas) return;
  try {
    canvas.width = 0;
    canvas.height = 0;
  } catch { /* best-effort canvas backing-store release */ }
}

export class StandardTileTintCache {
  constructor({ canvasFactory = null, maximumEntries = 256, maximumBytes = 32 * 1024 * 1024 } = {}) {
    this.canvasFactory = canvasFactory || ((width, height) => {
      if (typeof OffscreenCanvas === "function") return new OffscreenCanvas(width, height);
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      return canvas;
    });
    this.maximumEntries = Math.max(1, Math.floor(Number(maximumEntries) || 256));
    this.maximumBytes = Math.max(4, Math.floor(Number(maximumBytes) || 32 * 1024 * 1024));
    this.entries = new Map();
    this.bytes = 0;
  }

  get(image, rectangle, options = {}, rasterSize = rectangle) {
    const { width, height } = rasterSize;
    const key = `${visualCacheKey(options)}:${width}×${height}`;
    if (this.entries.has(key)) {
      const cached = this.entries.get(key);
      this.entries.delete(key);
      this.entries.set(key, cached);
      return cached.canvas;
    }
    const canvas = this.canvasFactory(width, height);
    const context = canvas.getContext("2d", { willReadFrequently: true });
    context.drawImage(image, rectangle.x, rectangle.y, rectangle.width, rectangle.height, 0, 0, width, height);
    const data = context.getImageData(0, 0, width, height);
    const adjustment = normalizeHsv(options.appearance?.hsv);
    const tint = parseColor(options.appearance?.tint || "#ffffff");
    for (let offset = 0; offset < data.data.length; offset += 4) {
      const source = { red: data.data[offset], green: data.data[offset + 1], blue: data.data[offset + 2], alpha: data.data[offset + 3] };
      const pixel = transformRgba(source, adjustment, tint);
      data.data[offset] = byte(pixel.red);
      data.data[offset + 1] = byte(pixel.green);
      data.data[offset + 2] = byte(pixel.blue);
      data.data[offset + 3] = byte(pixel.alpha);
    }
    context.putImageData(data, 0, 0);
    const bytes = Math.max(4, Number(canvas.width) * Number(canvas.height) * 4 || 0);
    // Oversized one-off transforms remain usable for this draw but do not turn
    // the shared cache into an unbounded pixel store.
    if (bytes <= this.maximumBytes) {
      this.entries.set(key, { canvas, bytes });
      this.bytes += bytes;
      this.prune();
    }
    return canvas;
  }

  prune() {
    while (this.entries.size > this.maximumEntries || this.bytes > this.maximumBytes) {
      const [key, entry] = this.entries.entries().next().value || [];
      if (!entry) break;
      this.entries.delete(key);
      this.bytes = Math.max(0, this.bytes - entry.bytes);
      disposeTintCanvas(entry.canvas);
    }
  }

  setMaximumBytes(value) {
    this.maximumBytes = Math.max(4, Math.floor(Number(value) || 32 * 1024 * 1024));
    this.prune();
  }

  clear() {
    for (const entry of this.entries.values()) disposeTintCanvas(entry.canvas);
    this.entries.clear();
    this.bytes = 0;
  }

  metrics() {
    return {
      entries: this.entries.size,
      bytes: this.bytes,
      maximumEntries: this.maximumEntries,
      maximumBytes: this.maximumBytes
    };
  }
}
