// GF-F: combat audio event model. Pure logic only (no Web Audio, no DOM) so it is unit-testable.
//
// Sound events are separated by role:
//   swing / shot  - played when the attack is made (input feedback). Never implies a hit.
//   impact        - normal hit; only when an enemy was actually hit.
//   heavy impact  - strong / boss / boss-break / boss-defeat hit.
//   player hit    - the hero was hit.
//   enemy defeat  - ONE per attack (multikill collapses to a single defeat sound).
//   boss defeat   - a boss died in this attack (strongest event wins over a plain defeat).
// The asset set is fixed (no new audio files); roles are told apart by cue -> file/pitch mapping
// in audio3/core-audio-assets.js.

export const COMBAT_CUES = Object.freeze({
  swing: "attack.sword",
  shot: "attack.gun",
  impact: "combat.enemy-hit",
  heavyImpact: "combat.enemy-hit-heavy",
  playerHit: "combat.player-hit",
  defeat: "combat.enemy-defeat",
  bossDefeat: "combat.boss-defeat"
});

const HEAVY_TIERS = new Set(["strong", "boss", "bossBreak", "bossDefeat"]);
const IMPACT_RANK = Object.freeze({ none: 0, impact: 1, heavy: 2 });

/** Cue played at the moment the attack is made (hit or miss). */
export function attackCueForWeapon(weapon) {
  return weapon === "gun" ? COMBAT_CUES.shot : COMBAT_CUES.swing;
}

/** Impact cue for one hit's feedback tier name (see classifyHitTier). */
export function impactCueForTier(tierName) {
  return HEAVY_TIERS.has(tierName) ? COMBAT_CUES.heavyImpact : COMBAT_CUES.impact;
}

export function createAudioBatch() {
  return { impact: 0, defeats: 0, bossDefeat: false };
}

export function beginAudioBatch(batch) {
  batch.impact = 0;
  batch.defeats = 0;
  batch.bossDefeat = false;
  return batch;
}

/** Register one landed hit. Only the strongest impact of the attack is kept. */
export function recordAudioImpact(batch, tierName) {
  const rank = HEAVY_TIERS.has(tierName) ? IMPACT_RANK.heavy : IMPACT_RANK.impact;
  if (rank > batch.impact) batch.impact = rank;
}

export function recordAudioDefeat(batch, { boss = false } = {}) {
  batch.defeats += 1;
  if (boss) batch.bossDefeat = true;
}

/**
 * Close the attack: the (at most two) cues to play now, in order, written into `out`.
 * Zero hits -> nothing (a miss never makes an impact sound). N defeats -> one defeat sound.
 * Returns the number of cues written. Resets the batch.
 */
export function resolveAudioBatch(batch, out = []) {
  let count = 0;
  if (batch.impact > 0) {
    out[count++] = batch.impact >= IMPACT_RANK.heavy ? COMBAT_CUES.heavyImpact : COMBAT_CUES.impact;
  }
  if (batch.defeats > 0) {
    out[count++] = batch.bossDefeat ? COMBAT_CUES.bossDefeat : COMBAT_CUES.defeat;
  }
  out.length = count;
  beginAudioBatch(batch);
  return count;
}
