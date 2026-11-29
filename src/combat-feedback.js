// GF-E: lightweight combat feedback helpers.
// Pure and deterministic (no DOM, no Math.random) so the hit hierarchy, render-only
// recoil, camera impulse and multikill aggregation can be unit tested directly.
//
// Nothing here ever touches world coordinates, collision or AI: recoil is a draw-time
// offset sampled from a couple of numbers stored on the enemy, and the camera impulse
// is a draw-time translate that decays on its own.

function finite(value, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function clamp(value, min = 0, max = 1) {
  return Math.max(min, Math.min(max, value));
}

// ---- Hit hierarchy -----------------------------------------------------------
// recoil   : peak render-only displacement in screen px (before zoom), RECOIL_MAX_PX bound
// recoilMs : recoil duration
// pulse    : scale pulse amplitude (strong / boss break only; HIGH effects only)
// camera   : camera impulse peak displacement in px (Screen Shake ON only)
// flash    : full-screen flash alpha (HIGH); LOW uses flashLow
// spark    : 0 thin / 1 emphasised / 2 heavy (drives impact size in combat-vfx)
export const FEEDBACK_TIERS = Object.freeze({
  normal: Object.freeze({ rank: 0, recoil: 2.5, recoilMs: 70, pulse: 0, camera: 0.7, flash: 0, flashLow: 0, spark: 0 }),
  strong: Object.freeze({ rank: 1, recoil: 3.5, recoilMs: 85, pulse: 0.05, camera: 1.5, flash: 0, flashLow: 0, spark: 1 }),
  defeat: Object.freeze({ rank: 2, recoil: 0, recoilMs: 0, pulse: 0, camera: 1.3, flash: 0.08, flashLow: 0.05, spark: 1 }),
  multikill: Object.freeze({ rank: 3, recoil: 0, recoilMs: 0, pulse: 0, camera: 2.6, flash: 0.16, flashLow: 0.1, spark: 2 }),
  boss: Object.freeze({ rank: 3, recoil: 2, recoilMs: 90, pulse: 0, camera: 1.6, flash: 0, flashLow: 0, spark: 1 }),
  bossBreak: Object.freeze({ rank: 4, recoil: 3, recoilMs: 90, pulse: 0.05, camera: 3.4, flash: 0.1, flashLow: 0.06, spark: 2 }),
  bossDefeat: Object.freeze({ rank: 5, recoil: 0, recoilMs: 0, pulse: 0, camera: 5, flash: 0.3, flashLow: 0.18, spark: 2 }),
  playerHit: Object.freeze({ rank: 2, recoil: 0, recoilMs: 0, pulse: 0, camera: 2.2, flash: 0, flashLow: 0, spark: 1 })
});

export const RECOIL_MAX_PX = 4;
export const RECOIL_MIN_MS = 60;
export const RECOIL_MAX_MS = 90;
export const RECOIL_PEAK = 0.25;
export const PULSE_MS = 120;
export const LOW_RECOIL_SCALE = 0.75;
export const ZERO_DAMAGE_SCALE = 0.5;
export const MULTIKILL_MIN_KILLS = 3;
export const MAX_SPARKS_PER_ATTACK = 6;
export const MAX_SPARKS_PER_ATTACK_LOW = 3;
export const MAX_DEFERRED_KILLS = 6;
export const WEAPON_CAMERA_FACTOR = Object.freeze({ sword: 1, gun: 0.6 });
export const CAMERA_LOW_FACTOR = 0.6;
export const CAMERA_MAX_PX = 6;
export const CAMERA_OMEGA = 38;

/**
 * Pick the feedback tier name for one hit from information the combat code already has.
 * `hitstopTier` is the GF-C tier (none/fodder/strong/bossImpact/bossDefeat).
 */
export function classifyHitTier({ boss = false, defeat = false, hitstopTier = "none", strongEnemy = false } = {}) {
  if (boss) {
    if (defeat || hitstopTier === "bossDefeat") return "bossDefeat";
    return hitstopTier === "bossImpact" ? "bossBreak" : "boss";
  }
  if (defeat) return "defeat";
  return strongEnemy || hitstopTier === "strong" ? "strong" : "normal";
}

export function tierRank(name) {
  return (FEEDBACK_TIERS[name] || FEEDBACK_TIERS.normal).rank;
}

// ---- Render-only recoil ------------------------------------------------------
function smoothstep(t) {
  const v = clamp(t);
  return v * v * (3 - 2 * v);
}

/** 0 -> 1 at RECOIL_PEAK (fast, ease-out) -> 0 at 1 (smooth). Zero outside [0,1). */
export function recoilCurve(t) {
  if (!(t > 0) || t >= 1) return 0;
  if (t < RECOIL_PEAK) {
    const u = t / RECOIL_PEAK;
    return 1 - (1 - u) * (1 - u);
  }
  return 1 - smoothstep((t - RECOIL_PEAK) / (1 - RECOIL_PEAK));
}

/** 1.00 -> 1+amp -> 0.98 -> 1.00 over t in [0,1). */
export function pulseCurve(t, amp) {
  if (!(amp > 0) || !(t > 0) || t >= 1) return 1;
  if (t < 0.3) return 1 + amp * smoothstep(t / 0.3);
  if (t < 0.65) {
    const u = smoothstep((t - 0.3) / 0.35);
    return 1 + amp + (0.98 - (1 + amp)) * u;
  }
  return 0.98 + 0.02 * smoothstep((t - 0.65) / 0.35);
}

export function recoilParams(tierName, { low = false, zero = false } = {}) {
  const tier = FEEDBACK_TIERS[tierName] || FEEDBACK_TIERS.normal;
  let amp = tier.recoil * (low ? LOW_RECOIL_SCALE : 1) * (zero ? ZERO_DAMAGE_SCALE : 1);
  amp = clamp(amp, 0, RECOIL_MAX_PX);
  const ms = amp > 0 ? clamp(tier.recoilMs, RECOIL_MIN_MS, RECOIL_MAX_MS) : 0;
  return { amp, ms, pulse: low || zero ? 0 : tier.pulse };
}

/** Initial per-enemy recoil fields (call when spawning so every enemy has the same shape). */
export function initRecoilFields(enemy) {
  enemy.fxAt = -1;
  enemy.fxX = 0;
  enemy.fxY = 0;
  enemy.fxDur = 0;
  enemy.fxPulse = 0;
  return enemy;
}

function recoilAge(enemy, clock) {
  const age = clock - enemy.fxAt;
  return age >= 0 ? age : NaN;
}

/**
 * Start (or restart) a recoil on `enemy`. `angle` is the impact direction (attacker -> enemy);
 * the enemy is shoved along it. Only fxAt/fxX/fxY/fxDur/fxPulse change - never x/y.
 * A re-hit while the previous recoil is still near its peak resumes at the peak so rapid
 * hits do not snap the sprite back to rest between hits.
 */
export function markRecoil(enemy, clock, angle, tierName, options = {}) {
  const { amp, ms, pulse } = recoilParams(tierName, options);
  if (amp <= 0 || ms <= 0) return false;
  const a = finite(angle);
  let startOffset = 0;
  if (enemy.fxDur > 0) {
    const age = recoilAge(enemy, clock);
    if (age < enemy.fxDur / 1000 && recoilCurve(age / (enemy.fxDur / 1000)) > 0.5) startOffset = RECOIL_PEAK * ms / 1000;
  }
  enemy.fxAt = clock - startOffset;
  enemy.fxX = Math.cos(a) * amp;
  enemy.fxY = Math.sin(a) * amp;
  enemy.fxDur = ms;
  enemy.fxPulse = pulse;
  return true;
}

/**
 * Sample the recoil into `out` ({x, y, scale}); returns false (and leaves out at rest)
 * when idle. Allocation free.
 */
export function sampleRecoil(enemy, clock, out) {
  out.x = 0;
  out.y = 0;
  out.scale = 1;
  if (!enemy || !(enemy.fxDur > 0)) return false;
  const age = recoilAge(enemy, clock);
  if (!(age >= 0)) return false;
  const dur = enemy.fxDur / 1000;
  let active = false;
  if (age < dur) {
    const k = recoilCurve(age / dur);
    out.x = enemy.fxX * k;
    out.y = enemy.fxY * k;
    active = true;
  }
  if (enemy.fxPulse > 0 && age < PULSE_MS / 1000) {
    out.scale = pulseCurve(age / (PULSE_MS / 1000), enemy.fxPulse);
    active = true;
  }
  return active;
}

// ---- Camera impulse ----------------------------------------------------------
// Critically damped spring: an impulse adds velocity, the offset rises over ~1-2 frames to
// the requested peak and returns without overshoot. No per-frame random jitter.
export function createCameraImpulse() {
  return { x: 0, y: 0, vx: 0, vy: 0 };
}

export function clearCameraImpulse(c) {
  if (!c) return;
  c.x = 0;
  c.y = 0;
  c.vx = 0;
  c.vy = 0;
}

/** Peak displacement `amp` px toward `angle`. No-op when disabled (Screen Shake OFF). */
export function addCameraImpulse(c, angle, amp, { enabled = true, low = false, factor = 1 } = {}) {
  if (!c || !enabled) return false;
  const peak = finite(amp) * finite(factor, 1) * (low ? CAMERA_LOW_FACTOR : 1);
  if (!(peak > 0)) return false;
  const a = finite(angle);
  // x(t) = v t e^{-wt} peaks at v/(e w): choose v for the requested peak.
  const v = Math.min(peak, CAMERA_MAX_PX) * Math.E * CAMERA_OMEGA;
  c.vx += Math.cos(a) * v;
  c.vy += Math.sin(a) * v;
  return true;
}

export function stepCameraImpulse(c, dt) {
  if (!c) return;
  const step = clamp(finite(dt), 0, 0.1);
  if (step <= 0) return;
  const w = CAMERA_OMEGA;
  const e = Math.exp(-w * step);
  const bx = c.vx + w * c.x;
  const by = c.vy + w * c.y;
  c.x = (c.x + bx * step) * e;
  c.y = (c.y + by * step) * e;
  c.vx = (c.vx - w * bx * step) * e;
  c.vy = (c.vy - w * by * step) * e;
  const length = Math.hypot(c.x, c.y);
  if (length > CAMERA_MAX_PX) {
    c.x *= CAMERA_MAX_PX / length;
    c.y *= CAMERA_MAX_PX / length;
  }
  if (Math.hypot(c.x, c.y) < 0.02 && Math.hypot(c.vx, c.vy) < 0.5) clearCameraImpulse(c);
}

/** Draw-time camera offset; exactly zero when Screen Shake is OFF. */
export function cameraOffset(c, enabled, out) {
  if (!enabled || !c) {
    out.x = 0;
    out.y = 0;
    return out;
  }
  out.x = c.x;
  out.y = c.y;
  return out;
}

// ---- Multikill / per-attack aggregation -------------------------------------
// One attack (sword swing or gun shot) is one event boundary: per-hit sparks are capped,
// kills are deferred and resolved into either ordinary defeats (<3) or ONE multikill
// event plus tiny position marks.
export function createHitBatch() {
  return {
    active: false,
    weapon: "sword",
    angle: 0,
    hits: 0,
    sparks: 0,
    kills: 0,
    deferred: 0,
    topRank: -1,
    topTier: "normal",
    sumX: 0,
    sumY: 0,
    hitstopRank: 0,
    hitstopTier: "none",
    kx: new Float32Array(MAX_DEFERRED_KILLS),
    ky: new Float32Array(MAX_DEFERRED_KILLS),
    kr: new Float32Array(MAX_DEFERRED_KILLS),
    ks: new Float32Array(MAX_DEFERRED_KILLS),
    kHitstop: new Array(MAX_DEFERRED_KILLS).fill("none")
  };
}

export function beginHitBatch(b, weapon, angle) {
  b.active = true;
  b.weapon = weapon === "gun" ? "gun" : "sword";
  b.angle = finite(angle);
  b.hits = 0;
  b.sparks = 0;
  b.kills = 0;
  b.deferred = 0;
  b.topRank = -1;
  b.topTier = "normal";
  b.sumX = 0;
  b.sumY = 0;
  b.hitstopRank = 0;
  b.hitstopTier = "none";
  return b;
}

/**
 * Register one hit; returns true when this hit may spawn its own spark/burst.
 * Emphasised hits (strong and up) always may; ordinary ones are capped per attack.
 */
export function recordBatchHit(b, tierName, { low = false, zero = false } = {}) {
  const rank = tierRank(tierName);
  // Zero-damage hits still get a (capped) spark but never drive the camera or the top tier.
  if (!zero) b.hits += 1;
  if (!zero && rank > b.topRank) {
    b.topRank = rank;
    b.topTier = tierName;
  }
  const limit = low ? MAX_SPARKS_PER_ATTACK_LOW : MAX_SPARKS_PER_ATTACK;
  if (rank >= 1 || b.sparks < limit) {
    b.sparks += 1;
    return true;
  }
  return false;
}

const HITSTOP_RANK = Object.freeze({ none: 0, fodder: 1, strong: 2, bossImpact: 3, bossDefeat: 4 });

/** Defer a non-boss kill. Returns the 0-based kill index (used to thin per-kill particles). */
export function recordBatchKill(b, { x, y, radius, seed, hitstopTier = "fodder" }) {
  const index = b.kills;
  b.kills += 1;
  b.sumX += finite(x);
  b.sumY += finite(y);
  if ((HITSTOP_RANK[hitstopTier] || 0) > b.hitstopRank) {
    b.hitstopRank = HITSTOP_RANK[hitstopTier] || 0;
    b.hitstopTier = hitstopTier;
  }
  if (b.deferred < MAX_DEFERRED_KILLS) {
    const slot = b.deferred++;
    b.kx[slot] = finite(x);
    b.ky[slot] = finite(y);
    b.kr[slot] = finite(radius, 0.4);
    b.ks[slot] = finite(seed);
    b.kHitstop[slot] = hitstopTier;
  }
  return index;
}

/**
 * Close the batch. Returns a plain summary (once per attack, so the tiny allocation is fine):
 *  multikill - 3+ non-boss kills in one attack
 *  tier      - strongest tier seen (drives the single camera impulse)
 *  cx, cy    - centroid of the kills
 */
export function resolveHitBatch(b, { low = false } = {}) {
  b.active = false;
  const multikill = b.kills >= MULTIKILL_MIN_KILLS;
  let tier = b.topTier;
  if (multikill && tierRank("multikill") > tierRank(tier)) tier = "multikill";
  const style = FEEDBACK_TIERS[tier] || FEEDBACK_TIERS.normal;
  const factor = WEAPON_CAMERA_FACTOR[b.weapon] ?? 1;
  const kills = b.kills;
  return {
    hits: b.hits,
    kills,
    multikill,
    tier,
    cx: kills > 0 ? b.sumX / kills : 0,
    cy: kills > 0 ? b.sumY / kills : 0,
    hitstopTier: b.hitstopTier,
    // Raw peak; addCameraImpulse applies LOW scaling. Boss kills are strongest-wins here too.
    cameraAmp: b.hits > 0 ? style.camera : 0,
    cameraFactor: factor,
    cameraAngle: b.angle,
    flash: multikill ? (low ? FEEDBACK_TIERS.multikill.flashLow : FEEDBACK_TIERS.multikill.flash) : 0,
    scale: multikill ? Math.min(1.35, 1 + 0.08 * (kills - MULTIKILL_MIN_KILLS + 1)) : 1
  };
}
