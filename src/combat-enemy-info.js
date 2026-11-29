// GF-O: world-space enemy information (Lv label, HP rail, danger tier) - pure helpers.
//
// Everything here is DOM/Canvas free. main.js keeps the Canvas drawing (drawEnemyInfo); this module owns
//   * the display CONDITIONS (kept behaviour-identical to the pre-GF-O drawEnemy / important-label budget),
//   * the tier classification that decides how strong the already-visible information is drawn,
//   * rail geometry, level-difference roles, the bounded delayed-damage trail and the bounded text caches.
//
// Semantic split (see docs/COMBAT_PRESENTATION_VISUAL_LANGUAGE.md "Enemy information"):
//   player HP  = pink-crimson ramp (COLOR.hp) on navy panels, 16px HUD bar
//   enemy HP   = coral (COLOR.enemy) / warning red (COLOR.danger) on a dark plum track, 3-4px world rail
//   boss in world = pointer + 2px rail, no text (the boss HUD owns name / level / numbers)
//
// Danger (attack windup) uses the Attack Director's own cap: attackWindup / attackPending are only ever set
// for enemies that hold a COMMITTED token, so at most normalWithBoss(2)+boss(1) or normal(3) enemies can be
// in the danger tier through a windup at once. Nothing here grants or releases tokens (read only).

import { BAR_HEIGHT, COLOR, MOTION } from "./combat-ui-tokens.js";
import { TRAIL as SHARED_TRAIL, createTrail, observeTrail, trailDrainValue } from "./combat-motion.js";

export const ENEMY_INFO = Object.freeze({
  labelBudget: 14,          // important labels on screen (<= 40 visible enemies)
  labelBudgetCrowded: 8,    // important labels on screen (> crowdedAbove visible enemies)
  crowdedAbove: 40,
  lowHpRatio: 0.25,         // rail is shown (crimson) at or below this
  dangerLevelDelta: 5,      // enemy level - player level >= this reads as "much stronger"
  cacheLimit: 256           // every text cache is cleared when it reaches this size
});

export const LABEL_MODES = Object.freeze(["important", "always", "off"]);

// ---------------------------------------------------------------------------------------------
// Display conditions (identical to the previous inline logic in main.js)
// ---------------------------------------------------------------------------------------------

/** Pre-GF-O: visibleEnemies.length > 40 ? 8 : 14. */
export function labelBudgetFor(visibleCount) {
  return visibleCount > ENEMY_INFO.crowdedAbove ? ENEMY_INFO.labelBudgetCrowded : ENEMY_INFO.labelBudget;
}

/** Enemy can compete for an important label: boss, recently hit or a level different from the player's. */
export function isImportantCandidate(enemy, playerLevel) {
  return Boolean(enemy.boss || enemy.lastHitTimer > 0 || enemy.level !== playerLevel);
}

/** Sorting priority. Same arithmetic, same operand order as the old comparator. */
export function importantPriority(enemy, selected, playerLevel, playerX, playerY) {
  return (enemy.boss ? 10_000 : 0) + (selected ? 5_000 : 0) + (enemy.lastHitTimer > 0 ? 2_500 : 0)
    + Math.abs(enemy.level - playerLevel) * 50 - Math.hypot(enemy.x - playerX, enemy.y - playerY);
}

const scratchCandidates = [];
const scratchPriority = [];
const scratchOrder = [];
const scratchIds = new Set();

/**
 * Ids of the enemies that get the "important" label: candidates sorted by priority (desc, stable) and cut to
 * the budget. `selectedA` / `selectedB` are the pause-selected and hovered enemy objects (or undefined).
 * Returns a REUSED Set (valid until the next call); the old code built a fresh Set per frame.
 */
export function selectImportantIds(visibleEnemies, playerLevel, playerX, playerY, selectedA, selectedB) {
  scratchIds.clear();
  const budget = labelBudgetFor(visibleEnemies.length);
  scratchCandidates.length = 0;
  scratchPriority.length = 0;
  scratchOrder.length = 0;
  for (let index = 0; index < visibleEnemies.length; index++) {
    const enemy = visibleEnemies[index];
    if (!isImportantCandidate(enemy, playerLevel)) continue;
    const selected = enemy === selectedA || enemy === selectedB;
    scratchOrder.push(scratchCandidates.length);
    scratchCandidates.push(enemy);
    scratchPriority.push(importantPriority(enemy, selected, playerLevel, playerX, playerY));
  }
  scratchOrder.sort((left, right) => scratchPriority[right] - scratchPriority[left]);
  const count = Math.min(budget, scratchOrder.length);
  for (let index = 0; index < count; index++) scratchIds.add(scratchCandidates[scratchOrder[index]].id);
  scratchCandidates.length = 0;
  return scratchIds;
}

/** HP rail condition. `hpRatio` is the raw `enemy.hp / enemy.maxHp` (NaN never shows a rail, as before). */
export function railVisible(boss, lastHitTimer, selected, hpRatio) {
  return Boolean(boss || lastHitTimer > 0 || selected || hpRatio <= ENEMY_INFO.lowHpRatio);
}

/** Lv label condition for the `enemyLabels` setting ("important" | "always" | anything else = off). */
export function labelVisible(mode, boss, selected, lastHitTimer, important) {
  return mode === "always" || (mode === "important" && Boolean(boss || selected || lastHitTimer > 0 || important));
}

// ---------------------------------------------------------------------------------------------
// Tiers and level roles
// ---------------------------------------------------------------------------------------------
export const TIER = Object.freeze({ normal: 0, low: 1, hit: 2, danger: 3, selected: 4, boss: 5 });
export const ROLE = Object.freeze({ even: 0, higher: 1, danger: 2, lower: 3 });

/** boss > selected > danger (windup / much higher level) > recently hit > low HP > normal. */
export function enemyTier(boss, selected, windup, hit, low, role) {
  if (boss) return TIER.boss;
  if (selected) return TIER.selected;
  if (windup || role === ROLE.danger) return TIER.danger;
  if (hit) return TIER.hit;
  if (low) return TIER.low;
  return TIER.normal;
}

/** Level-difference role from `enemy.level - player.level`. */
export function levelRole(delta) {
  if (!(delta > 0 || delta < 0)) return ROLE.even; // 0 and NaN
  if (delta >= ENEMY_INFO.dangerLevelDelta) return ROLE.danger;
  return delta > 0 ? ROLE.higher : ROLE.lower;
}

/**
 * Per-tier rendering recipe (data only). `label` null = no text in world (boss HUD owns it).
 * plate: thin keylined mini plate behind the label. rail: [width, height] in world px (unzoomed).
 */
export const TIER_STYLE = Object.freeze({
  [TIER.normal]: Object.freeze({ labelSize: 10, weight: 600, plate: false, label: true, railW: 40, railH: BAR_HEIGHT.enemy, keyline: COLOR.keylineSoft, tick: false }),
  [TIER.low]: Object.freeze({ labelSize: 10, weight: 600, plate: false, label: true, railW: 40, railH: BAR_HEIGHT.enemy, keyline: COLOR.keylineSoft, tick: true }),
  [TIER.hit]: Object.freeze({ labelSize: 11, weight: 700, plate: false, label: true, railW: 40, railH: BAR_HEIGHT.enemy, keyline: COLOR.keylineSoft, tick: false }),
  [TIER.danger]: Object.freeze({ labelSize: 11, weight: 700, plate: true, label: true, railW: 44, railH: 4, keyline: COLOR.keyline, tick: true }),
  [TIER.selected]: Object.freeze({ labelSize: 11, weight: 700, plate: true, label: true, railW: 44, railH: 4, keyline: COLOR.keylineStrong, tick: true }),
  [TIER.boss]: Object.freeze({ labelSize: 0, weight: 700, plate: false, label: false, railW: 64, railH: 2, keyline: COLOR.keylineSoft, tick: false })
});

export const RAIL_COLOR = Object.freeze({
  fill: COLOR.enemy,
  low: COLOR.danger,
  track: COLOR.enemyTrack,
  trail: COLOR.trailLoss,
  boss: COLOR.boss,
  pointer: COLOR.bossAccent
});

/** Label colour: quiet tiers use the secondary token (GF-Q: muted was too dim on bright floors), hit/selected/danger use ivory; level roles tint it. */
export function labelColorFor(tier, role) {
  if (role === ROLE.danger) return COLOR.danger;
  if (role === ROLE.higher) return COLOR.textGold;
  return tier >= TIER.hit ? COLOR.textPrimary : COLOR.textSecondary;
}

/**
 * Rail rectangle in the enemy's local (unzoomed) space, written into `out` ({x,y,w,h}).
 * Anchored above the sprite head; the rail never leaves [-w/2 .. w/2] and has a fixed y per kind.
 */
export function railRect(tier, size, out) {
  const style = TIER_STYLE[tier] || TIER_STYLE[TIER.normal];
  out.w = style.railW;
  out.h = style.railH;
  out.x = -style.railW / 2;
  out.y = tier === TIER.boss ? -58 : -size - 16;
  return out;
}

/** Filled width of a rail (0..w), robust to NaN / negative / > 1 ratios. */
export function railFillWidth(width, ratio) {
  if (!(ratio > 0)) return 0;
  return width * (ratio >= 1 ? 1 : ratio);
}

// ---------------------------------------------------------------------------------------------
// Delayed-damage trail (recently hit only; one entry per enemy held by a WeakMap in main.js)
// ---------------------------------------------------------------------------------------------
// GF-P: the trail is the shared motion-layer tracker (hold + eased drain, same numbers as the HUD bars and the
// boss rail). Seconds API kept for main.js: clock = combatFx.clock (real seconds), scale = trailScale().
export const TRAIL = Object.freeze({
  holdSeconds: SHARED_TRAIL.holdMs / 1000,
  decaySeconds: SHARED_TRAIL.drainMs / 1000,
  minVisible: SHARED_TRAIL.minVisible,
  lowScale: MOTION.lowScale
});

export function createTrailEntry() {
  return createTrail();
}

/** Current trail head (>= ratio). Pure of the entry. */
export function trailValue(entry, ratio, clock, scale = 1) {
  if (!(ratio >= 0)) return 0;
  const r = ratio > 1 ? 1 : ratio;
  return Math.min(1, Math.max(r, trailDrainValue(entry.from, r, clock * 1000 - entry.at, scale)));
}

/** Observe the live ratio; a drop starts (or extends) a trail from the highest visible head. */
export function stepTrail(entry, ratio, clock, scale = 1) {
  return observeTrail(entry, ratio, clock * 1000, scale);
}

// ---------------------------------------------------------------------------------------------
// Bounded text caches (no string churn, no measureText per enemy per frame)
// ---------------------------------------------------------------------------------------------
const labelTextCache = new Map();
const fontCache = new Map();
const widthCache = new Map();

function bounded(cache, key, value) {
  if (cache.size >= ENEMY_INFO.cacheLimit) cache.clear();
  cache.set(key, value);
  return value;
}

/** "Lv12" for a level, built once per distinct level. */
export function labelText(level) {
  const cached = labelTextCache.get(level);
  if (cached !== undefined) return cached;
  return bounded(labelTextCache, level, `Lv${level}`);
}

/** Canvas font string for a resolved px size / weight; px quantised to 1/8. */
export function infoFont(px, weight) {
  const key = Math.round(px * 8) * 1000 + weight;
  const cached = fontCache.get(key);
  if (cached !== undefined) return cached;
  return bounded(fontCache, key, `${weight} ${Math.round(px * 8) / 8}px "Yu Gothic UI", sans-serif`);
}

/** Width of labelText(level) at px/weight; `measure(text)` runs once per (level, px, weight). */
export function labelWidth(level, px, weight, measure) {
  const key = (Number(level) * 4096 + Math.round(px * 8)) * 1024 + weight;
  const cached = widthCache.get(key);
  if (cached !== undefined) return cached;
  return bounded(widthCache, key, measure(labelText(level)));
}

export function infoCacheSizes() {
  return { labels: labelTextCache.size, fonts: fontCache.size, widths: widthCache.size };
}

export function clearInfoCaches() {
  labelTextCache.clear();
  fontCache.clear();
  widthCache.clear();
}
