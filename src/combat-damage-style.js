// GF-N: damage number hierarchy (pure: no DOM, no canvas, no globals).
//
// The existing popup mechanisms (cap 48, lane offsets, isDefeat / lethal frames, damageNumbers setting)
// stay in main.js. This module decides ONLY how a popup looks and moves:
//   classifyDamagePopup(popup) -> style key,  DAMAGE_STYLES[key] -> typography / colour / motion row.
//
// Classification (first match wins):
//   exp                        EXP popup (drawExpPopup)
//   zero                       blocked / 0 damage, either side: muted, small, shortest life
//   takenLethal                the hit that kills the player (popup.lethal)
//   taken                      damage the player takes (side "enemy"): crimson role, never ivory/gold
//   bossDefeat                 player hit that defeats a boss
//   defeat                     player hit that defeats an enemy ("lethal")
//   boss                       any non-lethal player hit on a boss: accent marker, NOT size inflation
//   strong                     GF-E hit tier "strong" (non-lethal hit on an enemy >= STRONG_ENEMY_LEVEL_MARGIN
//                              levels above the player; combat-feedback.classifyHitTier). Damage-ratio rules
//                              were deliberately not added: any ratio threshold turns 3-hit enemies into
//                              "strong" on every hit and rebuilds the number wall.
//   normal                     everything else
//
// Size ordering (strict, in logical px before the phone text scale): zero < normal < boss < strong <
// defeat. bossDefeat / takenLethal equal defeat (never larger). All sizes stay >= 24 so main.js
// resolvedTextSize() applies the same scale bracket to every row and the ordering survives phone text.
import { COLOR, FONT_FAMILY, FONT_WEIGHT, MOTION, OVERSHOOT_CAP, TEXT_OUTLINE, motionDuration, withAlpha } from "./combat-ui-tokens.js";
import { alphaOf, eased, phase } from "./combat-motion.js";

export const DAMAGE_STYLE_KEYS = Object.freeze(["zero", "normal", "boss", "taken", "strong", "defeat", "bossDefeat", "takenLethal", "exp"]);

/** Tier names (combat-feedback FEEDBACK_TIERS) that mean "strong hit" for a popup. */
export const STRONG_POPUP_TIERS = Object.freeze(["strong", "multikill"]);

/**
 * @param {{exp?:boolean, side?:string, zero?:boolean, lethal?:boolean, isDefeat?:boolean, boss?:boolean, tier?:string}} popup
 * @returns {string} one of DAMAGE_STYLE_KEYS
 */
export function classifyDamagePopup(popup) {
  if (!popup) return "normal";
  if (popup.exp) return "exp";
  if (popup.zero) return "zero";
  if (popup.side === "enemy") return popup.lethal ? "takenLethal" : "taken";
  if (popup.lethal) return "takenLethal";
  if (popup.isDefeat) return popup.boss ? "bossDefeat" : "defeat";
  if (popup.boss) return "boss";
  return STRONG_POPUP_TIERS.includes(popup.tier) ? "strong" : "normal";
}

// accent: none | underline (strong) | marker (boss diamond) | frame (lethal brackets)
function style(key, o) {
  return Object.freeze({
    key,
    size: o.size,
    weight: o.weight,
    fill: o.fill,
    stroke: o.stroke,
    strokeWidth: o.strokeWidth,
    alpha: o.alpha ?? 1,
    accent: o.accent ?? "none",
    accentColor: o.accentColor ?? o.fill,
    accentWidth: o.accentWidth ?? 0,
    plate: o.plate ?? null,
    // motion (seconds / unit); LOW keeps the look and only shortens time and removes the pop
    life: o.life,
    riseK: o.riseK,
    popFrom: o.popFrom,
    // HIGH fade start as a life fraction: the fade is the shared `exit` duration at the END of the life
    fadeStart: Math.round((1 - motionDuration("exit") / (o.life * 1000)) * 1000) / 1000,
    easing: "outBackLite"
  });
}

const OUT = TEXT_OUTLINE;
export const DAMAGE_STYLES = Object.freeze({
  zero: style("zero", { size: 24, weight: FONT_WEIGHT.medium, fill: COLOR.damageZero, stroke: COLOR.surfaceInset, strokeWidth: OUT.light, alpha: 0.82, life: 0.5, riseK: 0.55, popFrom: 1 }),
  normal: style("normal", { size: 26, weight: FONT_WEIGHT.bold, fill: COLOR.damageDealt, stroke: COLOR.damageDealtOutline, strokeWidth: OUT.light, life: 0.7, riseK: 1, popFrom: 0.88 }),
  boss: style("boss", { size: 28, weight: FONT_WEIGHT.heavy, fill: COLOR.damageDealt, stroke: COLOR.damageDealtOutline, strokeWidth: OUT.normal, accent: "marker", accentColor: COLOR.bossAccent, life: 0.78, riseK: 0.9, popFrom: 0.86 }),
  taken: style("taken", { size: 28, weight: FONT_WEIGHT.heavy, fill: COLOR.damageTaken, stroke: COLOR.damageTakenOutline, strokeWidth: OUT.normal, life: 0.8, riseK: 0.9, popFrom: 0.9 }),
  strong: style("strong", { size: 30, weight: FONT_WEIGHT.black, fill: COLOR.goldBright, stroke: COLOR.damageDealtOutline, strokeWidth: OUT.normal, accent: "underline", accentColor: COLOR.keylineStrong, accentWidth: 2, life: 0.82, riseK: 1, popFrom: 0.84 }),
  defeat: style("defeat", { size: 34, weight: FONT_WEIGHT.black, fill: COLOR.textPrimary, stroke: COLOR.damageDealtOutline, strokeWidth: OUT.normal, accent: "frame", accentColor: COLOR.keylineStrong, accentWidth: 1.5, plate: COLOR.surface, life: 0.95, riseK: 0.75, popFrom: 0.8 }),
  bossDefeat: style("bossDefeat", { size: 34, weight: FONT_WEIGHT.black, fill: COLOR.textPrimary, stroke: COLOR.damageDealtOutline, strokeWidth: OUT.normal, accent: "frame", accentColor: COLOR.bossAccent, accentWidth: 2, plate: COLOR.surface, life: 1.05, riseK: 0.7, popFrom: 0.8 }),
  takenLethal: style("takenLethal", { size: 34, weight: FONT_WEIGHT.black, fill: COLOR.damageTaken, stroke: COLOR.damageTakenOutline, strokeWidth: OUT.normal, accent: "frame", accentColor: COLOR.damageLethalFrame, accentWidth: 2, plate: COLOR.damageTakenOutline, life: 1.5, riseK: 0.5, popFrom: 0.8 }),
  exp: style("exp", { size: 24, weight: FONT_WEIGHT.bold, fill: COLOR.expHigh, stroke: COLOR.surface, strokeWidth: OUT.light, alpha: 0.92, life: 1.05, riseK: 1, popFrom: 0.92 })
});

export function damageStyle(key) {
  return DAMAGE_STYLES[key] || DAMAGE_STYLES.normal;
}

// L1 (Combat Presentation 1.0 hardening): dense-melee aggregation. PRESENTATION ONLY: the damage that was applied,
// combo / hit counts and invulnerability are untouched; only the number drawn is folded.
// Only ordinary (style "normal" dealt / "taken") popups may fold into a very fresh neighbouring popup; lethal, boss, strong,
// zero and heavy-taken popups always get their own number so the hierarchy survives. No cap/lifetime change.
export const POPUP_MERGE = Object.freeze({ windowSec: 0.3, radius: 1.5, maxHits: 99 });
const MERGEABLE_STYLES = Object.freeze(["normal", "taken"]);

/** True when `incoming` (a not-yet-pushed popup) may fold into the live popup `existing`. */
export function canMergePopup(existing, incoming) {
  if (!existing || !incoming || existing === incoming) return false;
  if (existing.side !== incoming.side) return false;
  if (incoming.heavy || existing.heavy || incoming.lethal || existing.lethal) return false;
  const key = classifyDamagePopup(incoming);
  if (!MERGEABLE_STYLES.includes(key) || classifyDamagePopup(existing) !== key) return false;
  if ((existing.hits || 1) >= POPUP_MERGE.maxHits) return false;
  if (existing.maxLife - existing.life > POPUP_MERGE.windowSec) return false;
  return Math.hypot((existing.ax ?? existing.x) - incoming.ax, (existing.ay ?? existing.y) - incoming.ay) <= POPUP_MERGE.radius;
}

/**
 * Fold `incoming` into `existing`: keeps the larger single-hit text (it is NOT a sum, so a stack never looks like
 * one huge hit) and shows the hit count as a " ×N" suffix. Life / position are untouched, so a stack can never
 * outlive the span it started in.
 */
export function mergePopupInto(existing, incoming) {
  const hits = (existing.hits || 1) + (incoming.hits || 1);
  if ((incoming.magnitude ?? -Infinity) > (existing.magnitude ?? -Infinity)) {
    existing.magnitude = incoming.magnitude;
    existing.base = incoming.text;
  } else if (existing.base === undefined) {
    existing.base = existing.text;
  }
  existing.hits = hits;
  existing.text = `${existing.base} ×${hits}`;
  existing.tw = undefined;
  return existing;
}

/** Popup lifetime in seconds. LOW trims it slightly (information stays readable, it just clears earlier). */
export const LOW_LIFE_SCALE = 0.85;
export function damageLife(key, { effects = "high" } = {}) {
  const life = damageStyle(key).life;
  return effects === "low" ? Math.round(life * LOW_LIFE_SCALE * 1000) / 1000 : life;
}

/** Pop-in fraction of the life: the shared `confirm` duration (HIGH 140ms, LOW 101ms) over the popup life. */
export function popFraction(key, options = {}) {
  const life = damageLife(key, options) * 1000;
  return life > 0 ? Math.min(1, motionDuration("confirm", options) / life) : 1;
}

const popPhase = { t: 0, raw: 0, done: true, ms: 0 };

/**
 * Scale + alpha at `progress` (0..1 of the life). Shared motion semantics:
 *   enter  = `confirm` (140ms, outBackLite, <= OVERSHOOT_CAP above 1): HIGH scales from `popFrom` to 1 while the
 *            alpha rises; LOW keeps the alpha rise only (no scale); reduced motion shows the final state at once.
 *   leave  = `exit` (160ms, outQuad) over the END of the life; reduced motion holds, then clears with the life.
 * Writes into `out` ({scale, alpha}) so the draw loop allocates nothing.
 */
export function damageMotion(key, progress, { effects = "high", reduced = false } = {}, out = { scale: 1, alpha: 1 }) {
  const s = damageStyle(key);
  const options = effects === "low" ? LOW_OPTIONS : reduced ? REDUCED_OPTIONS : HIGH_OPTIONS;
  const p = progress > 0 ? (progress < 1 ? progress : 1) : 0;
  const lifeMs = damageLife(key, options) * 1000;
  const age = p * lifeMs;
  let scale = 1;
  let alpha = s.alpha;
  const enter = phase("confirm", age, options, popPhase);
  alpha *= alphaOf(enter);
  if (effects !== "low" && !reduced) scale = s.popFrom + (1 - s.popFrom) * enter.t;
  if (p >= 1) alpha = 0;
  else if (!reduced) {
    const remaining = lifeMs - age;
    const outMs = motionDuration("exit", options);
    if (remaining < outMs) alpha *= 1 - eased("exit", 1 - remaining / outMs);
  }
  out.scale = Math.min(scale, 1 + OVERSHOOT_CAP);
  out.alpha = alpha;
  return out;
}
const HIGH_OPTIONS = Object.freeze({ effects: "high", reduced: false });
const LOW_OPTIONS = Object.freeze({ effects: "low", reduced: false });
const REDUCED_OPTIONS = Object.freeze({ effects: "high", reduced: true });

const fontCache = new Map();
/** Cached canvas font shorthand for a style at an already-resolved px size (no per-frame string building). */
export function damageFont(key, px) {
  const id = `${key}|${px}`;
  let font = fontCache.get(id);
  if (font === undefined) {
    if (fontCache.size > 256) fontCache.clear();
    font = `${damageStyle(key).weight} ${px}px ${FONT_FAMILY.ui}`;
    fontCache.set(id, font);
  }
  return font;
}

const colorCache = new Map();
/** Cached rgba string of a style colour at an alpha step (plate fills). */
export function damagePlateColor(key, alpha) {
  const s = damageStyle(key);
  if (!s.plate) return null;
  const id = `${key}|${Math.round(alpha * 32)}`;
  let value = colorCache.get(id);
  if (value === undefined) {
    if (colorCache.size > 256) colorCache.clear();
    value = withAlpha(s.plate, Math.round(alpha * 32) / 32);
    colorCache.set(id, value);
  }
  return value;
}

export const DAMAGE_MOTION_TOKENS = Object.freeze({ lowScale: MOTION.lowScale, overshootCap: OVERSHOOT_CAP });
