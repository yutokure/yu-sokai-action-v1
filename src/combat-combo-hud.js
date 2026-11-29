// GF-M: Combo / total-damage typography (pure: no DOM, no canvas, no globals).
//
// Hierarchy (player side, the "achievement"): big COMBO number (strong numeric) + small COMBO label,
// one thin keyline, then a quiet TOTAL DAMAGE line (caption + secondary value). Enemy side (the damage
// the player is TAKING) is pressure information, not a celebration: crimson role, smaller, no scale pop,
// own wording ("HITS TAKEN" / "DAMAGE TAKEN"). main.js drawCombo only draws what this module decides.
//
// Everything lives inside the comboPlayer / comboEnemy zones of combat-hud-layout.js (298x116).
import { COLOR, FONT_WEIGHT, MOTION, OVERSHOOT_CAP, TEXT_OUTLINE, TYPE, clamp01 } from "./combat-ui-tokens.js";
import { PULSE_SPAN, SLIDE_PX, eased, timeScale } from "./combat-motion.js";
import { capBaseSizeToRow, fitCandidates } from "./combat-player-hud.js";
import { clampCentre } from "./combat-hud-layout.js";
import { formatInteger } from "./math.js";

/** Combo counts that earn ONE bounded keyline flash (never per hit). */
export const COMBO_MILESTONES = Object.freeze([10, 25, 50, 100]);
/** Length of the milestone flash (token `change` maxMs). LOW shortens it by MOTION.lowScale. */
export const MILESTONE_FLASH_MS = MOTION.semantic.change.maxMs;
/** Peak scale of the player count pulse on increment (token `confirm`, <= OVERSHOOT_CAP). HIGH only. */
export const COMBO_PULSE_PEAK = MOTION.semantic.confirm.overshoot;
/** Horizontal slide of enter/exit in px (token Enter: <= 16px). combat-vfx supplies the eased px offset. */
export const COMBO_SLIDE_MAX_PX = SLIDE_PX.enter;

const PAD = 10;
const GAP = 6;

export const COMBO_STYLE = Object.freeze({
  player: Object.freeze({
    side: "player",
    count: Object.freeze({ base: TYPE.numericLarge.size + 6, min: 18, weight: FONT_WEIGHT.black, color: COLOR.textPrimary }),
    label: Object.freeze({ text: "COMBO", base: TYPE.caption.size, min: 10, weight: FONT_WEIGHT.bold, color: COLOR.gold }),
    totalLabel: Object.freeze({ text: "TOTAL DAMAGE", base: TYPE.caption.size, min: 10, weight: FONT_WEIGHT.medium, color: COLOR.textMuted }),
    totalValue: Object.freeze({ base: 15, min: 10, weight: FONT_WEIGHT.bold, color: COLOR.textSecondary }),
    keyline: COLOR.keyline,
    keylineWidth: 1.5,
    outline: COLOR.scrim,
    outlineWidth: TEXT_OUTLINE.light,
    // 12-15px captions get a lighter rim than the 26-44px count (a 3px rim swallows small glyphs)
    captionOutlineWidth: 2,
    alpha: 1,
    pulse: true,
    milestone: true
  }),
  enemy: Object.freeze({
    side: "enemy",
    count: Object.freeze({ base: TYPE.numericLarge.size - 6, min: 14, weight: FONT_WEIGHT.heavy, color: COLOR.damageTaken }),
    label: Object.freeze({ text: "HITS TAKEN", base: TYPE.caption.size, min: 10, weight: FONT_WEIGHT.bold, color: COLOR.danger }),
    totalLabel: Object.freeze({ text: "DAMAGE TAKEN", base: TYPE.caption.size, min: 10, weight: FONT_WEIGHT.medium, color: COLOR.textMuted }),
    totalValue: Object.freeze({ base: 14, min: 10, weight: FONT_WEIGHT.bold, color: COLOR.damageTaken }),
    keyline: COLOR.hpDeep,
    keylineWidth: 1,
    outline: COLOR.damageTakenOutline,
    outlineWidth: TEXT_OUTLINE.light,
    // 12-15px captions get a lighter rim than the 26-44px count (a 3px rim swallows small glyphs)
    captionOutlineWidth: 2,
    alpha: 0.9,
    // L3: restrained flat backing so the pressure read survives dark-green / bright floors (player side has none)
    backing: Object.freeze({ fill: COLOR.scrim, fillAlpha: 0.5, keyline: COLOR.hpDeep, keylineAlpha: 0.55, padX: 7, padY: 4 }),
    pulse: false,
    milestone: false
  })
});

export function comboStyleFor(side) {
  return side === "enemy" ? COMBO_STYLE.enemy : COMBO_STYLE.player;
}

/** Combo count text: grouped digits, compact "1.23e9" once it would be unreadably long. */
export function formatComboCount(count) {
  const n = Math.max(0, Math.floor(Number(count) || 0));
  if (!Number.isFinite(n)) return "∞";
  if (n < 1e9) return formatInteger(n);
  return n.toExponential(2).replace("e+", "e");
}

/** Highest milestone newly reached when the count goes prev -> next (0 when none). One per call. */
export function comboMilestoneCrossed(prev, next) {
  const a = Math.max(0, Math.floor(Number(prev) || 0));
  const b = Math.max(0, Math.floor(Number(next) || 0));
  let hit = 0;
  for (const milestone of COMBO_MILESTONES) if (a < milestone && b >= milestone) hit = milestone;
  return hit;
}

/** Milestone flash intensity 1 -> 0 over MILESTONE_FLASH_MS (LOW x0.72). Reduced motion keeps the colour cue. */
export function comboMilestoneFlash(ageMs, { effects = "high" } = {}) {
  const age = Number(ageMs);
  if (!(age >= 0)) return 0;
  const duration = MILESTONE_FLASH_MS * timeScale({ effects });
  if (age >= duration) return 0;
  return 1 - eased("exit", age / duration);
}

/** Scale of the player count while the combat-vfx pulse runs. Enemy / LOW / reduced motion: exactly 1. */
export function comboPulseScale(view, { effects = "high", reduced = false } = {}) {
  if (!view || view.side !== "player" || reduced || effects === "low") return 1;
  const k = clamp01(((Number(view.comboScale) || 1) - 1) / PULSE_SPAN);
  return 1 + Math.min(COMBO_PULSE_PEAK, OVERSHOOT_CAP) * k;
}

/** Whole-block alpha: token Enter (outCubic) in, token Exit (outQuad) out; steady = 1. */
export function comboAlpha(view, { reduced = false } = {}) {
  if (!view) return 1;
  const a = clamp01(view.alpha);
  if (view.phase === "exit") return reduced ? 0 : 1 - eased("exit", 1 - a);
  if (view.phase === "enter") return reduced ? 1 : eased("enter", a);
  return 1;
}

/** Horizontal slide in px, bounded to the token Enter distance. Reduced motion: none. */
export function comboSlidePx(view, { reduced = false } = {}) {
  if (!view || reduced) return 0;
  const offset = Number(view.offset) || 0;
  return Math.max(-COMBO_SLIDE_MAX_PX, Math.min(COMBO_SLIDE_MAX_PX, offset));
}

/**
 * Lay out one combo block inside `zone` ({x,y,w,h}); every number is in canvas px.
 *   measure(weight, text, baseSize) -> width in px (main.js hudMeasure: applies the phone text scale)
 *   scaleSmall / scaleLarge: resolvedTextSize(10)/10 and resolvedTextSize(30)/30 so a row never grows
 *   past its height at large phone text (rows are capped, then fitted to the width).
 * Player: right-aligned count + COMBO label; enemy: left-aligned. Total row: caption left, value right.
 * `slide` shifts the whole block and is clamped back into the zone (clampCentre).
 */
export function layoutComboBlock({ zone, side, countText, totalText, measure, scaleSmall = 1, scaleLarge = 1, slide = 0 }) {
  const style = comboStyleFor(side);
  const innerW = zone.w - PAD * 2;
  const blockHalf = innerW / 2;
  const cx = clampCentre(zone.x + zone.w / 2 + slide, blockHalf, zone.x, zone.x + zone.w);
  const left = cx - blockHalf;
  const right = cx + blockHalf;

  const countY = zone.y + 34;
  const keylineY = zone.y + 64;
  const totalY = zone.y + 85;

  const labelCap = capBaseSizeToRow(style.label.base, scaleSmall, 18, 10);
  const label = fitCandidates([style.label.text], (t, s) => measure(style.label.weight, t, s), innerW * 0.5, labelCap, Math.min(style.label.min, labelCap));
  const countCap = capBaseSizeToRow(style.count.base, scaleLarge, 50, 14);
  const countFit = fitCandidates([countText], (t, s) => measure(style.count.weight, t, s), innerW - label.width - GAP, countCap, Math.min(style.count.min, countCap));

  const countRight = side === "enemy" ? left + countFit.width : right - label.width - GAP;
  const labelX = side === "enemy" ? left + countFit.width + GAP : right - label.width;
  const labelY = countY + countFit.size * 0.22;

  const tlCap = capBaseSizeToRow(style.totalLabel.base, scaleSmall, 18, 10);
  const totalLabel = fitCandidates([style.totalLabel.text], (t, s) => measure(style.totalLabel.weight, t, s), innerW * 0.55, tlCap, Math.min(style.totalLabel.min, tlCap));
  const tvCap = capBaseSizeToRow(style.totalValue.base, scaleSmall, 22, 10);
  const totalValue = fitCandidates([totalText], (t, s) => measure(style.totalValue.weight, t, s), innerW - totalLabel.width - GAP * 2, tvCap, Math.min(style.totalValue.min, tvCap));

  const countH = countFit.size * scaleLarge;
  const rowsTop = countY - countH / 2;
  const rowsBottom = totalY + Math.max(totalLabel.size, totalValue.size) * scaleSmall / 2;
  return {
    side,
    cx,
    count: { text: countText, size: countFit.size, x: side === "enemy" ? left : countRight, y: countY, align: side === "enemy" ? "left" : "right", width: countFit.width },
    label: { text: style.label.text, size: label.size, x: labelX, y: labelY, align: "left", width: label.width },
    keyline: { x1: left, x2: right, y: keylineY },
    totalLabel: { text: style.totalLabel.text, size: totalLabel.size, x: left, y: totalY, align: "left", width: totalLabel.width },
    totalValue: { text: totalText, size: totalValue.size, x: right, y: totalY, align: "right", width: totalValue.width },
    bounds: { x: left, y: rowsTop, w: innerW, h: rowsBottom - rowsTop },
    fits: countFit.fits && label.fits && totalLabel.fits && totalValue.fits
  };
}
