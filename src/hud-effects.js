// GF-P: durations, easing and the delayed trail come from the shared motion layer (tokens -> combat-motion).
import { MOTION, EASE, clamp01 } from "./combat-ui-tokens.js";
import { trailDrainValue, trailSpan } from "./combat-motion.js";

export const HUD_TRAIL_COLORS = Object.freeze({
  increase: "#76e6a0",
  decrease: "#ffd45f"
});

// Seconds, derived from MOTION.hudBar (ms) so a bar can never drift from the semantics.
export const HUD_EFFECT_TIMINGS = Object.freeze({
  increase: MOTION.hudBar.increase / 1000,
  increaseLead: MOTION.hudBar.increaseLead / 1000,
  decrease: MOTION.hudBar.decreaseDisplay / 1000,
  decreaseHold: MOTION.hudBar.decreaseHold / 1000,
  decreaseTrail: MOTION.hudBar.decreaseTrail / 1000,
  expFullHold: MOTION.hudBar.expFullHold / 1000
});

const EPSILON = 1e-6;

function lerp(from, to, amount) {
  return from + (to - from) * amount;
}

function transitionScale(lowEffects) {
  return lowEffects ? MOTION.lowScale : 1;
}

export function createHudBarState(ratio = 0) {
  const safe = clamp01(ratio);
  return {
    actual: safe,
    display: safe,
    trail: safe,
    start: safe,
    trailStart: safe,
    target: safe,
    finalTarget: safe,
    phase: "idle",
    trailColor: null,
    elapsed: 0,
    lowEffects: false,
    flash: 0
  };
}

export function createHudEffects({ hpRatio = 1, expRatio = 0, level = 1 } = {}) {
  return {
    hp: createHudBarState(hpRatio),
    exp: createHudBarState(expRatio),
    level: Math.max(1, Math.floor(Number(level) || 1))
  };
}

function beginIncrease(bar, target, lowEffects, phase = "increase") {
  const safe = clamp01(target);
  bar.start = bar.display;
  bar.trailStart = Math.max(bar.trail, bar.display);
  bar.target = safe;
  bar.finalTarget = safe;
  bar.phase = phase;
  bar.trailColor = "increase";
  bar.elapsed = 0;
  bar.lowEffects = Boolean(lowEffects);
  bar.flash = 0;
}

function beginDecrease(bar, target, lowEffects) {
  const safe = clamp01(target);
  bar.start = bar.display;
  bar.trailStart = Math.max(bar.trail, bar.display);
  bar.target = safe;
  bar.finalTarget = safe;
  bar.phase = "decrease";
  bar.trailColor = "decrease";
  bar.elapsed = 0;
  bar.lowEffects = Boolean(lowEffects);
  bar.flash = 0;
}

function beginExpWrap(bar, target, lowEffects) {
  bar.start = bar.display;
  bar.trailStart = bar.display;
  bar.target = 1;
  bar.finalTarget = clamp01(target);
  bar.phase = "exp-fill";
  bar.trailColor = "increase";
  bar.elapsed = 0;
  bar.lowEffects = Boolean(lowEffects);
  bar.flash = 0;
}

function syncBar(bar, ratio, lowEffects, reducedMotion = false) {
  const safe = clamp01(ratio);
  if (Math.abs(safe - bar.actual) <= EPSILON) return;
  const increasing = safe > bar.actual;
  bar.actual = safe;
  // GF-P: reduced motion = instant state change (same final state, no trail).
  if (reducedMotion) {
    finishBar(bar);
    return;
  }
  if (increasing) beginIncrease(bar, safe, lowEffects);
  else beginDecrease(bar, safe, lowEffects);
}

export function syncHudEffects(hud, {
  hpRatio = hud?.hp?.actual ?? 1,
  expRatio = hud?.exp?.actual ?? 0,
  level = hud?.level ?? 1,
  lowEffects = false,
  reducedMotion = false
} = {}) {
  if (!hud?.hp || !hud?.exp) return hud;
  syncBar(hud.hp, hpRatio, lowEffects, reducedMotion);

  const safeLevel = Math.max(1, Math.floor(Number(level) || 1));
  const safeExp = clamp01(expRatio);
  if (reducedMotion) {
    hud.exp.actual = safeExp;
    finishBar(hud.exp);
  } else if (safeLevel > hud.level) {
    hud.exp.actual = safeExp;
    beginExpWrap(hud.exp, safeExp, lowEffects);
  } else if (Math.abs(safeExp - hud.exp.actual) > EPSILON) {
    hud.exp.actual = safeExp;
    if (["exp-fill", "exp-hold"].includes(hud.exp.phase)) {
      hud.exp.finalTarget = safeExp;
    } else if (hud.exp.phase === "exp-remainder") {
      beginIncrease(hud.exp, safeExp, lowEffects, "exp-remainder");
    } else if (safeExp > hud.exp.display) {
      beginIncrease(hud.exp, safeExp, lowEffects);
    } else {
      beginDecrease(hud.exp, safeExp, lowEffects);
    }
  }
  hud.level = safeLevel;
  return hud;
}

function finishBar(bar) {
  bar.display = bar.actual;
  bar.trail = bar.actual;
  bar.start = bar.actual;
  bar.trailStart = bar.actual;
  bar.target = bar.actual;
  bar.finalTarget = bar.actual;
  bar.phase = "idle";
  bar.trailColor = null;
  bar.elapsed = 0;
  bar.flash = 0;
}

function updateIncrease(bar, dt) {
  const scale = transitionScale(bar.lowEffects);
  const duration = HUD_EFFECT_TIMINGS.increase * scale;
  const leadDuration = HUD_EFFECT_TIMINGS.increaseLead * scale;
  bar.elapsed += dt;
  bar.trail = lerp(bar.trailStart, bar.target, EASE.outCubic(bar.elapsed / leadDuration));
  bar.display = lerp(bar.start, bar.target, EASE.outCubic(bar.elapsed / duration));
  if (bar.elapsed + EPSILON < duration) return false;
  bar.display = bar.target;
  bar.trail = bar.target;
  return true;
}

function updateDecrease(bar, dt) {
  const scale = transitionScale(bar.lowEffects);
  const displayDuration = HUD_EFFECT_TIMINGS.decrease * scale;
  bar.elapsed += dt;
  bar.display = lerp(bar.start, bar.target, EASE.outCubic(bar.elapsed / displayDuration));
  // Shared trail physics (hold, then eased drain): the same function the boss HUD and enemy rails use.
  const elapsedMs = bar.elapsed * 1000;
  bar.trail = trailDrainValue(bar.trailStart, bar.target, elapsedMs, scale);
  if (elapsedMs + EPSILON < trailSpan(scale)) return false;
  bar.display = bar.target;
  bar.trail = bar.target;
  return true;
}

function updateBar(bar, dt) {
  const safeDt = Math.max(0, Number(dt) || 0);
  if (bar.phase === "idle") return;
  if (["increase", "exp-remainder"].includes(bar.phase)) {
    if (updateIncrease(bar, safeDt)) finishBar(bar);
    return;
  }
  if (bar.phase === "decrease") {
    if (updateDecrease(bar, safeDt)) finishBar(bar);
    return;
  }
  if (bar.phase === "exp-fill") {
    if (!updateIncrease(bar, safeDt)) return;
    bar.display = 1;
    bar.trail = 1;
    bar.phase = "exp-hold";
    bar.trailColor = null;
    bar.elapsed = 0;
    bar.flash = bar.lowEffects ? 0.45 : 1;
    return;
  }
  if (bar.phase === "exp-hold") {
    bar.elapsed += safeDt;
    const hold = HUD_EFFECT_TIMINGS.expFullHold * (bar.lowEffects ? MOTION.lowScale : 1);
    bar.flash = Math.max(0, 1 - bar.elapsed / Math.max(EPSILON, hold));
    if (bar.elapsed + EPSILON < hold) return;
    const finalTarget = bar.finalTarget;
    bar.display = 0;
    bar.trail = 0;
    bar.actual = finalTarget;
    if (finalTarget <= EPSILON) {
      finishBar(bar);
      return;
    }
    beginIncrease(bar, finalTarget, bar.lowEffects, "exp-remainder");
  }
}

export function updateHudEffects(hud, dt) {
  if (!hud?.hp || !hud?.exp) return hud;
  updateBar(hud.hp, dt);
  updateBar(hud.exp, dt);
  return hud;
}

export function getHudBarView(bar) {
  if (!bar) return { display: 0, trail: 0, phase: "idle", trailColor: null, flash: 0 };
  return {
    actual: clamp01(bar.actual),
    display: clamp01(bar.display),
    trail: clamp01(bar.trail),
    phase: bar.phase,
    trailColor: bar.trailColor,
    flash: clamp01(bar.flash)
  };
}

export function heroAnimationRate(player) {
  if (!player?.moving) return 3;
  return player.dashing ? 13 : 9;
}

export function heroBobOffset(player) {
  if (!player?.moving || Number(player.actionTime) > 0) return 0;
  const action = String(player.action || "idle");
  if (!["idle", "run"].includes(action)) return 0;
  const phase = Math.max(0, Number(player.animation) || 0);
  const amplitude = player.dashing ? 3.5 : 2;
  const offset = -amplitude * (1 - Math.cos(Math.PI * phase)) * 0.5;
  return Math.abs(offset) <= EPSILON ? 0 : offset;
}
