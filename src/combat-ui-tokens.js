// GF-I: Combat UI design tokens (Milestone 2 "Combat Presentation / Visual Polish").
//
// Pure, dependency-free and side-effect free: no DOM, no Canvas, nothing touched at import time
// other than building frozen data. Later gates (GF-J..GF-Q) migrate main.js draw code onto these
// roles; GF-I itself deliberately does not import this file from main.js (zero visual change).
//
// Direction: Dark Navy / Warm Ivory / Muted Gold / Controlled Crimson, thin keylines, clean
// geometry, strong numeric typography, quiet by default. See
// docs/COMBAT_PRESENTATION_VISUAL_LANGUAGE.md for the rules and the "current value -> token" table.
//
// Values that already shipped (panel navy gradient, #b89043 keyline, HP/EXP ramps, trail colours,
// the 1280x720 logical canvas, "Yu Gothic UI" canvas family) are kept as-is so migration is jump-free.

function deepFreeze(value) {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const key of Object.keys(value)) deepFreeze(value[key]);
  }
  return value;
}

// ---------------------------------------------------------------------------------------------
// Reference geometry
// ---------------------------------------------------------------------------------------------
// The canvas is a fixed 1280x720 logical surface (VIEW_WIDTH/VIEW_HEIGHT) that CSS scales to the
// 16:9 shell, so every HUD rectangle is authored in these coordinates on every device.
export const VIEW = deepFreeze({ width: 1280, height: 720 });

// ---------------------------------------------------------------------------------------------
// Colour roles (hex only: #rgb, #rrggbb or #rrggbbaa so every value parses and caches)
// ---------------------------------------------------------------------------------------------
export const COLOR = deepFreeze({
  // Surfaces (Dark Navy). Panels are a top->bottom navy ramp at a panel alpha step.
  surface: "#0b1a30",
  surfaceTop: "#152745",
  surfaceBottom: "#050e1f",
  surfaceRaised: "#12233d",
  surfaceInset: "#050a13",
  scrim: "#030812",

  // Keylines (Muted Gold). One thin line is the default; strong is for the focused / key element.
  keyline: "#b89043",
  keylineSoft: "#b8904366",
  keylineStrong: "#e2bf65",
  menuFocus: "#fff0ac",
  keylineCool: "#dcf0ff52",

  // Text (Warm Ivory primary, cool-grey secondary, quiet muted).
  textPrimary: "#fff4d5",
  textSecondary: "#c5d8ed",
  textMuted: "#8fa6bf",
  textInverse: "#1a1208",
  textGold: "#f3d580",

  // Gold family (rare / identity). Four steps replace ~12 hand-picked golds.
  goldDeep: "#b89043",
  gold: "#dfb95b",
  goldBright: "#f3d580",
  rare: "#ffe19a",

  // HP (Controlled Crimson). Ramps are [deep, base, high] gradient stops.
  hp: "#ee3f5e",
  hpDeep: "#b81842",
  hpHigh: "#ff8b70",
  hpLow: "#f26a4f",
  hpDanger: "#ff4b5c",
  hpRamp: ["#b81842", "#ee3f5e", "#ff8b70"],
  hpLowRamp: ["#a8321f", "#f26a4f", "#ffb08a"],
  hpDangerRamp: ["#a30f2f", "#ff4b5c", "#ff9a8c"],

  // EXP (the only cool bar).
  exp: "#3f91dc",
  expDeep: "#2454a5",
  expHigh: "#8bdcff",
  expRamp: ["#2454a5", "#3f91dc", "#8bdcff"],

  // Bar trail (mirrors HUD_TRAIL_COLORS in hud-effects.js).
  trailGain: "#76e6a0",
  trailLoss: "#ffd45f",
  barTrackTop: "#111c2c",
  barTrackMid: "#050a13",
  barTrackBottom: "#0d1725",

  // Danger / enemy / boss.
  danger: "#ff6b78",
  dangerSoft: "#ff7d8c",
  enemy: "#ee735d",
  enemyTrack: "#130d18",
  enemyLabel: "#d7e2ed",
  boss: "#e04b70",
  bossDeep: "#8d2349",
  bossHigh: "#f16279",
  bossRamp: ["#8d2349", "#e04b70", "#f16279"],
  bossAccent: "#ffe19a",

  // Friendly / player.
  player: "#70c7ff",

  // Damage numbers: dealt by the player vs taken by the player (crimson, not violet) vs zero.
  damageDealt: "#fff2a5",
  damageDealtOutline: "#2a1606",
  damageTaken: "#ffb3bc",
  damageTakenOutline: "#3a0d1e",
  damageZero: "#d8e0e8",
  damageLethalFrame: "#ff8da1",

  // Restrained accents (each has one job).
  accentCyan: "#9cf2ff",
  accentGreen: "#76e6a0",
  accentBlue: "#4aa8ff",
  accentAmber: "#ffd45f",

  // Full-screen punctuation (alpha limited by ALPHA.flashMax).
  flash: "#fff0a0",
  flashBoss: "#fff8d7"
});

// World-space hit FX (slash / spark / ring) shapes that sit on the world palette. Same job, one definition:
// everything that is just "amber / ivory / blue / muted" reuses COLOR roles; only the hot orange halo ramp is FX-specific.
export const HIT_FX_COLOR = deepFreeze({
  halo: "#ffb02e",
  haloHeavy: "#ff8a1f",
  slash: "#ff9d1f",
  core: "#fff1b8",
  coreHeavy: "#ffffff",
  spark: "#f4fbff",
  sparkHeavy: "#2f8cff",
  enemyRing: "#b88aff"
});

// ---------------------------------------------------------------------------------------------
// Typography. Canvas draws "Yu Gothic UI", sans-serif everywhere; no web fonts (offline / PWA).
// ---------------------------------------------------------------------------------------------
export const FONT_FAMILY = deepFreeze({
  // Exactly what main.js text()/outlinedText() use today.
  ui: '"Yu Gothic UI", sans-serif',
  // CSS shell stack (styles.css :root), for DOM overlays only.
  dom: '"Yu Gothic UI", "Noto Sans JP", system-ui, sans-serif'
});

export const FONT_WEIGHT = deepFreeze({ regular: 500, medium: 600, bold: 700, heavy: 800, black: 900 });

// Logical px at the 1280x720 reference BEFORE main.js resolvedTextSize() user scaling.
// Floor is 10px: the shell can render at 0.5x (640x360) so anything below 10 is unreadable.
export const TYPE = deepFreeze({
  micro: { size: 10, weight: 600, tracking: 0.06 },
  caption: { size: 12, weight: 600, tracking: 0.04 },
  body: { size: 14, weight: 700, tracking: 0 },
  bodyLarge: { size: 16, weight: 700, tracking: 0 },
  section: { size: 18, weight: 700, tracking: 0.02 },
  title: { size: 22, weight: 800, tracking: 0.02 },
  numericSmall: { size: 14, weight: 800, tracking: 0, tabular: true },
  numericMedium: { size: 22, weight: 800, tracking: 0, tabular: true },
  numericLarge: { size: 32, weight: 900, tracking: 0, tabular: true },
  numericHero: { size: 48, weight: 900, tracking: 0, tabular: true }
});

// ---------------------------------------------------------------------------------------------
// Geometry
// ---------------------------------------------------------------------------------------------
export const SPACING = deepFreeze({ xxs: 2, xs: 4, sm: 6, md: 8, lg: 12, xl: 16, xxl: 24, xxxl: 32, edge: 18, panelPadding: 12, sectionGap: 8 });
export const RADIUS = deepFreeze({ none: 0, xs: 2, sm: 4, md: 8, lg: 10, pill: 999 });
export const LINE_WIDTH = deepFreeze({ hairline: 1, thin: 1.5, medium: 2, strong: 3, heavy: 4 });
// ctx.lineWidth for text outlines (the stroke is centred, so the visible rim is half of this).
export const TEXT_OUTLINE = deepFreeze({ none: 0, light: 3, normal: 4, max: 5 });
// Target bar heights (logical px). Current: hp 22, exp 13, boss 17, enemy 7.
export const BAR_HEIGHT = deepFreeze({ hp: 16, exp: 4, boss: 14, enemy: 3, enemySelected: 5 });

// Opacity steps. Text may only sit on panels >= ALPHA.panelTextMin (contrast is tested at that step).
export const ALPHA = deepFreeze({
  panelQuiet: 0.55,
  panelStandard: 0.78,
  panelRaised: 0.92,   // GF-Q: 0.88 -> 0.92 so world sprites no longer ghost behind HUD text
  panelModal: 0.94,
  panelTextMin: 0.72,
  disabled: 0.46,
  keylineSoft: 0.4,
  scrimMax: 0.18,
  flashMax: 0.3,
  popupLow: 0.75
});

// ---------------------------------------------------------------------------------------------
// Motion
// ---------------------------------------------------------------------------------------------
export const EASING_NAMES = Object.freeze(["linear", "outQuad", "outCubic", "inCubic", "inOutCubic", "outBackLite"]);

/** Strict overshoot cap for outBackLite (fraction above 1.0). c1 = 1.0 -> ~3.7%. */
export const OVERSHOOT_CAP = 0.05;
const BACK_C1 = 1;

function unit(t) {
  const n = Number(t);
  if (Number.isNaN(n)) return 0;
  return n <= 0 ? 0 : n >= 1 ? 1 : n;
}

export function clamp01(value) {
  return unit(value);
}

export const EASE = Object.freeze({
  linear: t => unit(t),
  outQuad: t => {
    const x = unit(t);
    return 1 - (1 - x) * (1 - x);
  },
  outCubic: t => {
    const x = unit(t);
    return 1 - (1 - x) ** 3;
  },
  inCubic: t => {
    const x = unit(t);
    return x * x * x;
  },
  inOutCubic: t => {
    const x = unit(t);
    return x < 0.5 ? 4 * x * x * x : 1 - ((-2 * x + 2) ** 3) / 2;
  },
  // Back-ease with a small overshoot (<= OVERSHOOT_CAP). Only for Confirm / count-up scale.
  outBackLite: t => {
    const x = unit(t) - 1;
    return 1 + (BACK_C1 + 1) * x * x * x + BACK_C1 * x * x;
  }
});

export function ease(name, t) {
  return (EASE[name] || EASE.linear)(t);
}

/**
 * Motion semantics. `ms` is the HIGH-effects duration; LOW scales it by `lowScale`
 * (0.72 mirrors hud-effects transitionScale). Danger is a bounded pulse: one `ms`-long pulse per
 * `periodMs`, at most `maxCycles` cycles per trigger (LOW: `lowMaxCycles`), then it holds steady.
 */
const MOTION_SEMANTIC = {
  enter: { ms: 200, ease: "outCubic", maxMs: 320 },
  exit: { ms: 160, ease: "outQuad", maxMs: 320 },
  change: { ms: 200, ease: "outCubic", maxMs: 360 },
  confirm: { ms: 140, ease: "outBackLite", maxMs: 220, overshoot: 0.04 },
  danger: { ms: 360, ease: "inOutCubic", periodMs: 1000, maxCycles: 3, lowMaxCycles: 1, maxMs: 500 }
};
const MOTION_TIER = { quick: 100, normal: 180, emphasis: 300 };

export const MOTION = deepFreeze({
  tier: MOTION_TIER,
  semantic: MOTION_SEMANTIC,
  lowScale: 0.72,
  // GF-P: every bar / rail / EXP number is derived from the semantics above so a bar cannot drift away from them.
  //   increase / decreaseDisplay = value change; hold + drain = the delayed trail (hold quick, drain emphasis,
  //   hold + drain = 400 ms = the longest non-key-moment UI motion); increaseLead = green lead (normal tier).
  hudBar: {
    increase: MOTION_SEMANTIC.change.ms,
    increaseLead: MOTION_TIER.normal,
    decreaseDisplay: MOTION_TIER.quick,
    decreaseHold: MOTION_TIER.quick,
    decreaseTrail: MOTION_TIER.emphasis,
    expFullHold: 90
  },
  // GF-P shared constants (read through src/combat-motion.js only).
  ui: {
    maxMs: 400,            // no non-key-moment UI animation is longer than this
    staggerK: 0.6,         // staged reveals start 0.6 * enter apart (boss entrance, level banner)
    slidePx: { enter: 16, exit: 12 },
    pulseSpan: 0.1,        // peak fractional scale span of a count pulse (shown scale = 1 + min(overshoot, cap) * k)
    windupRingPx: 6        // enemy windup ring contraction distance
  }
});

const SEMANTIC_NAMES = Object.freeze(Object.keys(MOTION.semantic));
export const MOTION_SEMANTICS = SEMANTIC_NAMES;

/**
 * Duration in ms for a motion semantic.
 *   effects "high" (default) -> full duration
 *   effects "low"            -> shortened by MOTION.lowScale (information is kept, only time shrinks)
 *   reduced: true            -> 0 (instant state change; callers show the final state / static accent)
 * Unknown semantics fall back to "change".
 */
export function motionDuration(semantic, { effects = "high", reduced = false } = {}) {
  const def = MOTION.semantic[semantic] || MOTION.semantic.change;
  if (reduced) return 0;
  return Math.round(effects === "low" ? def.ms * MOTION.lowScale : def.ms);
}

/** Number of danger pulse cycles allowed for the given effects level. */
export function dangerCycles({ effects = "high", reduced = false } = {}) {
  if (reduced) return 0;
  return effects === "low" ? MOTION.semantic.danger.lowMaxCycles : MOTION.semantic.danger.maxCycles;
}

/** Eased 0..1 progress for a semantic at `elapsedMs`; a zero duration is already complete. */
export function motionProgress(semantic, elapsedMs, options) {
  const duration = motionDuration(semantic, options);
  if (duration <= 0) return 1;
  const def = MOTION.semantic[semantic] || MOTION.semantic.change;
  return ease(def.ease, Number(elapsedMs) / duration);
}

// ---------------------------------------------------------------------------------------------
// Colour helpers (cache friendly: repeated calls with the same inputs return the same string)
// ---------------------------------------------------------------------------------------------
const CACHE_LIMIT = 512;
const parseCache = new Map();
const rgbaCache = new Map();
const lerpCache = new Map();

function remember(cache, key, value) {
  if (cache.size >= CACHE_LIMIT) cache.clear();
  cache.set(key, value);
  return value;
}

/** Parse #rgb / #rrggbb / #rrggbbaa. Returns a shared frozen {r,g,b,a} (a in 0..1) or null. */
export function parseColor(hex) {
  if (typeof hex !== "string") return null;
  const cached = parseCache.get(hex);
  if (cached !== undefined) return cached;
  let result = null;
  const match = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.exec(hex);
  if (match) {
    let digits = match[1];
    if (digits.length === 3) digits = digits.replace(/./g, "$&$&");
    result = Object.freeze({
      r: parseInt(digits.slice(0, 2), 16),
      g: parseInt(digits.slice(2, 4), 16),
      b: parseInt(digits.slice(4, 6), 16),
      a: digits.length === 8 ? parseInt(digits.slice(6, 8), 16) / 255 : 1
    });
  }
  return remember(parseCache, hex, result);
}

function alphaStep(a) {
  return Math.round(unit(a) * 64);
}

function byte(value) {
  const n = Math.round(Number(value));
  return Number.isFinite(n) ? Math.max(0, Math.min(255, n)) : 0;
}

/** "rgba(r,g,b,a)" with alpha quantised to 1/64 so the cache stays bounded. */
export function rgba(r, g, b, a = 1) {
  const step = alphaStep(a);
  const key = ((byte(r) * 256 + byte(g)) * 256 + byte(b)) * 128 + step;
  const cached = rgbaCache.get(key);
  if (cached !== undefined) return cached;
  return remember(rgbaCache, key, `rgba(${byte(r)},${byte(g)},${byte(b)},${step / 64})`);
}

/** Hex colour with its alpha replaced by `a` (0..1). Invalid colours fall back to transparent black. */
export function withAlpha(hex, a) {
  const color = parseColor(hex);
  if (!color) return rgba(0, 0, 0, 0);
  return rgba(color.r, color.g, color.b, a);
}

/** Linear RGB(A) interpolation of two colours, t quantised to 1/32; returns an rgba() string. */
export function lerpColor(from, to, t) {
  const a = parseColor(from);
  const b = parseColor(to);
  if (!a || !b) return rgba(0, 0, 0, 0);
  const step = Math.round(unit(t) * 32);
  const key = `${from}|${to}|${step}`;
  const cached = lerpCache.get(key);
  if (cached !== undefined) return cached;
  const k = step / 32;
  return remember(lerpCache, key, rgba(
    a.r + (b.r - a.r) * k,
    a.g + (b.g - a.g) * k,
    a.b + (b.b - a.b) * k,
    a.a + (b.a - a.a) * k
  ));
}

/** Font shorthand for a TYPE role at a user text-scale (main.js resolvedTextSize result). Cached. */
const fontCache = new Map();
export function fontFor(role, scale = 1, family = "ui") {
  const spec = TYPE[role] || TYPE.body;
  const px = Math.round(spec.size * (Number(scale) > 0 ? Number(scale) : 1) * 2) / 2;
  const key = `${role}|${px}|${family}`;
  const cached = fontCache.get(key);
  if (cached !== undefined) return cached;
  return remember(fontCache, key, `${spec.weight} ${px}px ${FONT_FAMILY[family] || FONT_FAMILY.ui}`);
}

/** HP ramp name for a ratio: thresholds are meaningful states, not decoration. */
export const HP_THRESHOLDS = deepFreeze({ low: 0.35, danger: 0.25 });
export function hpRampFor(ratio) {
  const r = unit(ratio);
  if (r <= HP_THRESHOLDS.danger) return COLOR.hpDangerRamp;
  if (r <= HP_THRESHOLDS.low) return COLOR.hpLowRamp;
  return COLOR.hpRamp;
}

// ---------------------------------------------------------------------------------------------
// Policy data (read by tests and by later gates' source scans)
// ---------------------------------------------------------------------------------------------
export const TIERS = deepFreeze({
  alwaysQuiet: ["player HP/LV/EXP", "weapon", "minimap", "floor label", "enemy thin HP rail"],
  contextual: ["boss HUD", "combo", "enemy labels", "damage numbers", "toast", "enemy windup ring"],
  keyMoment: ["boss enter / danger / defeat", "lethal + multikill hit", "level up", "player critical HP", "clear"]
});

export const LOW_MODE = deepFreeze({
  allowed: ["state colour change", "flat fill and 1px keylines", "short opacity fade", "single-cycle danger pulse", "number count-up"],
  reduced: ["motion durations x0.72", "danger pulse cycles 3 -> 1", "scale pulses removed", "decorative highlights removed"],
  keeps: ["every numeric value", "threshold colour state", "boss / selected / low-HP enemy bars", "enemy label setting"]
});

export const FORBIDDEN = deepFreeze({
  drawFeatures: ["shadowBlur", "ctx.filter", "backdrop blur", "glassmorphism", "per-frame createLinearGradient/createRadialGradient", "constant glow", "endless looping pulse"],
  usage: ["Unicode glyph combat icons (use vector paths)", "new web fonts", "text on panels below ALPHA.panelTextMin", "overshoot above OVERSHOOT_CAP"]
});

export const TOKENS = deepFreeze({
  version: 1,
  gate: "GF-I",
  view: VIEW,
  color: COLOR,
  fontFamily: FONT_FAMILY,
  fontWeight: FONT_WEIGHT,
  type: TYPE,
  spacing: SPACING,
  radius: RADIUS,
  lineWidth: LINE_WIDTH,
  textOutline: TEXT_OUTLINE,
  barHeight: BAR_HEIGHT,
  alpha: ALPHA,
  motion: MOTION,
  hpThresholds: HP_THRESHOLDS,
  tiers: TIERS,
  lowMode: LOW_MODE,
  forbidden: FORBIDDEN
});

export default TOKENS;
