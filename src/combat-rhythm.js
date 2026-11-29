// GF-C: combat rhythm helpers (hitstop tiers, multikill aggregation, attack buffer).
// Pure and deterministic so they can be unit tested without the game loop.

// Hitstop durations in seconds. Normal (non-lethal) hits never freeze the world.
export const HITSTOP_TIERS = Object.freeze({
  none: 0,
  fodder: 0.03,
  strong: 0.05,
  bossImpact: 0.09,
  bossDefeat: 0.12
});

// An enemy counts as "strong" when its level is this far above the player's.
export const STRONG_ENEMY_LEVEL_MARGIN = 3;
// A boss "meaningful impact" is crossing one of these HP-ratio steps (quarters).
export const BOSS_IMPACT_STEPS = 4;
// After a hitstop starts, weaker-or-equal requests are ignored for this long
// (seconds, counted from the start of the stop and including its duration).
export const HITSTOP_COOLDOWN_GAP = 0.4;

// Attack input buffer window (seconds).
export const ATTACK_BUFFER_WINDOW = 0.1;

function finite(value, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function bossStep(hp, maxHp) {
  const max = Math.max(1, finite(maxHp, 1));
  const ratio = Math.max(0, Math.min(1, finite(hp) / max));
  return Math.ceil(ratio * BOSS_IMPACT_STEPS - 1e-9);
}

/**
 * Select a hitstop tier name from information the combat code already has.
 * Non-lethal hits are "none" except a boss crossing an HP step.
 */
export function selectHitstopTier({
  boss = false,
  defeat = false,
  enemyLevel = 1,
  playerLevel = 1,
  hpBefore = 0,
  hpAfter = 0,
  maxHp = 1
} = {}) {
  if (boss) {
    if (defeat) return "bossDefeat";
    return bossStep(hpAfter, maxHp) < bossStep(hpBefore, maxHp) ? "bossImpact" : "none";
  }
  if (!defeat) return "none";
  return finite(enemyLevel, 1) >= finite(playerLevel, 1) + STRONG_ENEMY_LEVEL_MARGIN ? "strong" : "fodder";
}

export function hitstopDuration(tier) {
  return HITSTOP_TIERS[tier] || 0;
}

/**
 * Request a hitstop on a fx state ({hitstop, hitstopTotal, hitstopLock, hitstopLockPower}).
 * Rules (never additive):
 *  - while a stop is running, a longer request upgrades the total; nothing extends it
 *  - after a stop, requests not stronger than the last one are ignored for a gap
 *  - strictly stronger requests may still pass, so bosses are never swallowed
 * Returns the applied remaining hitstop (seconds).
 */
export function requestHitstop(fx, tier) {
  if (!fx) return 0;
  const duration = hitstopDuration(tier);
  if (duration <= 0) return fx.hitstop || 0;
  const remaining = fx.hitstop || 0;
  if (remaining > 0) {
    const total = Math.max(remaining, fx.hitstopTotal || 0);
    if (duration > total) {
      fx.hitstop = duration - (total - remaining);
      fx.hitstopTotal = duration;
      fx.hitstopLockPower = Math.max(fx.hitstopLockPower || 0, duration);
      fx.hitstopLock = Math.max(fx.hitstopLock || 0, fx.hitstop + HITSTOP_COOLDOWN_GAP);
    }
    return fx.hitstop;
  }
  if ((fx.hitstopLock || 0) > 0 && duration <= (fx.hitstopLockPower || 0)) return 0;
  fx.hitstop = duration;
  fx.hitstopTotal = duration;
  fx.hitstopLockPower = duration;
  fx.hitstopLock = duration + HITSTOP_COOLDOWN_GAP;
  return fx.hitstop;
}

/** Advance hitstop timers by real (unscaled) time. */
export function tickHitstop(fx, realDt) {
  if (!fx) return;
  const dt = Math.max(0, finite(realDt));
  fx.hitstop = Math.max(0, (fx.hitstop || 0) - dt);
  if (fx.hitstop <= 0) fx.hitstopTotal = 0;
  fx.hitstopLock = Math.max(0, (fx.hitstopLock || 0) - dt);
  if (fx.hitstopLock <= 0) fx.hitstopLockPower = 0;
}

export function clearHitstop(fx) {
  if (!fx) return;
  fx.hitstop = 0;
  fx.hitstopTotal = 0;
  fx.hitstopLock = 0;
  fx.hitstopLockPower = 0;
}

// ---- Attack input buffer ----------------------------------------------------

export function createAttackBuffer() {
  return { remaining: 0 };
}

/** Arm from an explicit attack press (never from a held button). */
export function armAttackBuffer(buffer, window = ATTACK_BUFFER_WINDOW) {
  if (buffer) buffer.remaining = Math.max(0, finite(window));
}

export function clearAttackBuffer(buffer) {
  if (buffer) buffer.remaining = 0;
}

/** Decay by real time; the window is paused while hitstop freezes the world. */
export function tickAttackBuffer(buffer, realDt, hitstopActive = false) {
  if (!buffer || hitstopActive) return;
  buffer.remaining = Math.max(0, buffer.remaining - Math.max(0, finite(realDt)));
}

/** Consume the buffered press when the attack can fire. */
export function takeBufferedAttack(buffer, { cooldown = 0, hitstopActive = false } = {}) {
  if (!buffer || buffer.remaining <= 0) return false;
  if (hitstopActive || cooldown > 0) return false;
  buffer.remaining = 0;
  return true;
}
