import { createTotalAccumulator, formatTotal } from "./math.js";
import { HITSTOP_TIERS, clearHitstop, requestHitstop, tickHitstop } from "./combat-rhythm.js";
import { COLOR, EASE, HIT_FX_COLOR as FX, MOTION } from "./combat-ui-tokens.js";
import { PULSE_SPAN, SLIDE_PX, motionDuration, popDecay } from "./combat-motion.js";
import { FEEDBACK_TIERS, clearCameraImpulse, createCameraImpulse, stepCameraImpulse } from "./combat-feedback.js";

export const COMBAT_VFX_CAPS = Object.freeze({
  maxEvents: 96,
  maxImpacts: 72,
  maxDefeats: 96,
  maxParticles: 720,
  // GF-P: combo block motion = the shared UI semantics (HIGH seconds; LOW / reduced are applied per pulse).
  totalEnter: MOTION.semantic.enter.ms / 1000,
  totalValue: MOTION.semantic.change.ms / 1000,
  totalPulse: MOTION.semantic.confirm.ms / 1000,
  totalExit: MOTION.semantic.exit.ms / 1000,
  defeatDuration: 0.34,
  bossDefeatDuration: 0.42,
  hitstop: HITSTOP_TIERS.fodder,
  strongHitstop: HITSTOP_TIERS.strong,
  bossImpactHitstop: HITSTOP_TIERS.bossImpact,
  bossHitstop: HITSTOP_TIERS.bossDefeat
});

const TAU = Math.PI * 2;

function clamp(value, min = 0, max = 1) {
  return Math.max(min, Math.min(max, value));
}

const easeOutCubic = EASE.outCubic;

// World hit feedback only (defeat ring, GF-C/E): deliberately NOT a UI semantic, so it keeps the classic back ease.
function easeOutBack(value) {
  const t = clamp(value);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2;
}

function cloneAccumulator(accumulator) {
  if (!accumulator) return createTotalAccumulator();
  return {
    exact: accumulator.exact,
    log10: accumulator.log10
  };
}

function accumulatorIsFinite(accumulator) {
  return Boolean(accumulator && Number.isFinite(accumulator.exact));
}

export function interpolateTotalAccumulator(from, to, progress) {
  const start = cloneAccumulator(from);
  const end = cloneAccumulator(to);
  const t = clamp(progress);
  if (t <= 0) return start;
  if (t >= 1) return end;
  if (accumulatorIsFinite(start) && accumulatorIsFinite(end)) {
    const exact = Math.max(0, Math.round(start.exact + (end.exact - start.exact) * t));
    return {
      exact,
      log10: exact > 0 ? Math.log10(exact) : -Infinity
    };
  }
  const startLog = Number.isFinite(start.log10) ? start.log10 : -Infinity;
  const endLog = Number.isFinite(end.log10) ? end.log10 : -Infinity;
  if (!Number.isFinite(endLog)) return createTotalAccumulator();
  if (!Number.isFinite(startLog)) {
    if (t <= 0) return createTotalAccumulator();
    const firstLog = endLog + Math.log10(Math.max(0.000001, t));
    return { exact: Infinity, log10: firstLog };
  }
  return {
    exact: Infinity,
    log10: startLog + (endLog - startLog) * t
  };
}

export function createCombatFxState() {
  return {
    hitstop: 0,
    hitstopTotal: 0,
    hitstopLock: 0,
    hitstopLockPower: 0,
    // Monotonic real-time clock (seconds) driving render-only enemy recoil; never reset.
    clock: 0,
    // Directional camera impulse (spring); drawn only while Screen Shake is ON.
    camera: createCameraImpulse(),
    screenFlash: { life: 0, maxLife: 0, color: COLOR.flash, alpha: 0 },
    impacts: [],
    defeats: [],
    totalPulse: null
  };
}

export function clearCombatFx(state) {
  if (!state) return;
  clearHitstop(state);
  clearCameraImpulse(state.camera);
  state.screenFlash = { life: 0, maxLife: 0, color: COLOR.flash, alpha: 0 };
  state.impacts.length = 0;
  state.defeats.length = 0;
  state.totalPulse = null;
}

function activeEventCount(state) {
  return state.impacts.length + state.defeats.length;
}

function queueImpactWithCap(state, impact) {
  if (activeEventCount(state) >= COMBAT_VFX_CAPS.maxEvents) return false;
  if (state.impacts.length >= COMBAT_VFX_CAPS.maxImpacts) state.impacts.shift();
  state.impacts.push(impact);
  return true;
}

function queueDefeatWithCap(state, defeat) {
  while (activeEventCount(state) >= COMBAT_VFX_CAPS.maxEvents && state.impacts.length) state.impacts.shift();
  if (activeEventCount(state) >= COMBAT_VFX_CAPS.maxEvents) return false;
  if (state.defeats.length >= COMBAT_VFX_CAPS.maxDefeats) state.defeats.shift();
  state.defeats.push(defeat);
  return true;
}

// weapon "sword" -> thin directional slash accent, "gun" -> point impact, anything else
// keeps the original arc + rays (used for the player being hit).
export function queueHitFx(state, payload = {}) {
  if (!state) return false;
  const zero = Boolean(payload.zero);
  const side = payload.side === "enemy" ? "enemy" : "player";
  const kind = payload.weapon === "sword" ? "slash" : payload.weapon === "gun" ? "point" : "hit";
  const base = kind === "point" ? 0.09 : kind === "slash" ? 0.13 : 0.12;
  const life = zero ? Math.min(base, 0.08) : base;
  const weight = Math.max(0, Math.min(2, Math.floor(Number(payload.weight) || 0)));
  const x = Number(payload.x) || 0;
  const y = Number(payload.y) || 0;
  const impact = {
    x,
    y,
    side,
    zero,
    kind,
    weight,
    low: Boolean(payload.low),
    // Alternate the cut diagonal deterministically so neighbouring slashes do not all align.
    tilt: (Math.floor(x * 7 + y * 13) & 1 ? 1 : -1) * 0.5,
    angle: Number.isFinite(payload.angle) ? payload.angle : 0,
    life,
    maxLife: life,
    radius: Math.max(0.28, Number(payload.radius) || 0.4)
  };
  return queueImpactWithCap(state, impact);
}

// payload.mini    : tiny position mark for one kill of an aggregated multikill (no rays/flash/hitstop)
// payload.multi   : scale (>1) turns this into the single aggregated multikill event
// payload.flashAlpha overrides the tier flash (e.g. the player's own death)
export function queueDefeatFx(state, payload = {}) {
  if (!state) return false;
  const boss = Boolean(payload.boss);
  const low = Boolean(payload.low);
  const mini = Boolean(payload.mini);
  const multi = !mini && !boss && Number(payload.multi) > 0;
  const duration = boss ? COMBAT_VFX_CAPS.bossDefeatDuration : mini ? 0.2 : multi ? 0.32 : COMBAT_VFX_CAPS.defeatDuration;
  const defeat = {
    x: Number(payload.x) || 0,
    y: Number(payload.y) || 0,
    side: payload.side === "enemy" ? "enemy" : "player",
    boss,
    kind: mini ? "mini" : multi ? "multi" : "defeat",
    scale: multi ? Math.max(1, Math.min(1.35, Number(payload.multi))) : 1,
    radius: Math.max(0.3, Number(payload.radius) || 0.4),
    life: duration,
    maxLife: duration,
    rays: boss ? 12 : multi ? 10 : 8,
    workshopEntity: payload.workshopEntity ?? null,
    seed: Number.isFinite(payload.seed) ? payload.seed : 0
  };
  const queued = queueDefeatWithCap(state, defeat);
  if (mini) return queued;
  // Tier comes from the caller (fodder/strong/bossDefeat/none); never summed across kills.
  requestHitstop(state, typeof payload.hitstopTier === "string" ? payload.hitstopTier : boss ? "bossDefeat" : "fodder");
  const tier = FEEDBACK_TIERS[boss ? "bossDefeat" : multi ? "multikill" : "defeat"];
  const alpha = Number.isFinite(payload.flashAlpha) ? payload.flashAlpha : low ? tier.flashLow : tier.flash;
  // A weaker flash never overwrites a stronger one that is still fading (no flicker in chains).
  const current = state.screenFlash.life > 0 ? state.screenFlash.alpha * (state.screenFlash.life / Math.max(0.001, state.screenFlash.maxLife)) : 0;
  if (alpha > 0 && alpha >= current) {
    const life = boss ? 0.1 : 0.07;
    state.screenFlash = { life, maxLife: life, color: boss ? COLOR.flashBoss : COLOR.flash, alpha, workshopEntity: defeat.workshopEntity };
  }
  return queued;
}

// duration 0 (reduced motion) is already complete
function progressOf(life, duration) {
  return duration > 0 ? clamp(life / duration) : 1;
}

function currentPulseAccumulator(pulse) {
  if (!pulse) return createTotalAccumulator();
  const valueProgress = pulse.numericPulse
    ? progressOf(pulse.valueLife, pulse.valueS)
    : 1;
  return interpolateTotalAccumulator(pulse.from, pulse.to, valueProgress);
}

export function queueTotalPulse(state, payload = {}) {
  if (!state || !payload.accepted) return false;
  const side = payload.side === "enemy" ? "enemy" : "player";
  const existing = state.totalPulse;
  const switched = Boolean(payload.switched) || !existing || existing.side !== side || existing.phase === "exit";
  const from = switched
    ? cloneAccumulator(payload.totalBefore)
    : currentPulseAccumulator(existing);
  const to = cloneAccumulator(payload.totalAfter);
  const mo = { effects: payload.effects === "low" ? "low" : "high", reduced: Boolean(payload.reduced) };
  state.totalPulse = {
    // per-pulse durations (seconds) frozen at queue time from the shared motion layer
    fx: mo.effects,
    enterS: motionDuration("enter", mo) / 1000,
    exitS: motionDuration("exit", mo) / 1000,
    valueS: motionDuration("change", mo) / 1000,
    popS: motionDuration("confirm", mo) / 1000,
    side,
    // A second hit of the same swing must not skip a still-running enter: it continues from where it was.
    phase: switched ? "enter" : existing.phase === "enter" ? "enter" : "active",
    life: !switched && existing.phase === "enter" ? existing.life : 0,
    from,
    to,
    numericPulse: Boolean(payload.totalChanged),
    valueLife: payload.totalChanged ? 0 : 1e9,
    pulseLife: 0,
    comboCount: Number(payload.count) || 0
  };
  return true;
}

export function finishTotalPulse(state) {
  if (!state?.totalPulse) return;
  if (state.totalPulse.phase === "exit") return;
  state.totalPulse.phase = "exit";
  state.totalPulse.life = 0;
  state.totalPulse.from = currentPulseAccumulator(state.totalPulse);
  state.totalPulse.to = cloneAccumulator(state.totalPulse.from);
}

export function updateCombatFx(state, realDt, gameDt = realDt) {
  if (!state) return;
  const dt = Math.max(0, Number(realDt) || 0);
  const worldDt = Math.max(0, Number(gameDt) || 0);
  tickHitstop(state, dt);
  state.clock = (state.clock || 0) + dt;
  stepCameraImpulse(state.camera, dt);
  if (state.screenFlash.life > 0) state.screenFlash.life = Math.max(0, state.screenFlash.life - dt);
  for (const impact of state.impacts) impact.life -= dt;
  state.impacts = state.impacts.filter(impact => impact.life > 0);
  for (const defeat of state.defeats) defeat.life -= dt;
  state.defeats = state.defeats.filter(defeat => defeat.life > 0);

  const pulse = state.totalPulse;
  if (!pulse) return;
  pulse.life += dt;
  if (pulse.numericPulse) pulse.valueLife = Math.min(pulse.valueS, pulse.valueLife + dt);
  pulse.pulseLife = Math.min(pulse.popS, pulse.pulseLife + dt);
  if (pulse.phase === "enter" && pulse.life >= pulse.enterS) pulse.phase = "active";
  if (pulse.phase === "exit" && pulse.life >= pulse.exitS) state.totalPulse = null;
  // Keep the argument meaningful for callers that deliberately distinguish world and realtime steps.
  void worldDt;
}

export function getTotalPulseView(pulse) {
  if (!pulse) return null;
  const direction = pulse.side === "player" ? 1 : -1;
  const entering = pulse.phase === "enter";
  const exiting = pulse.phase === "exit";
  // alpha = linear progress of the enter / exit phase (combat-combo-hud applies the token easing);
  // offset = eased slide in px, bounded by the token slide distance (enter 16 / exit 12).
  const enterMs = pulse.enterS * 1000;
  const exitMs = pulse.exitS * 1000;
  const phaseProgress = entering ? progressOf(pulse.life, pulse.enterS) : exiting ? progressOf(pulse.life, pulse.exitS) : 1;
  const alpha = exiting ? 1 - phaseProgress : phaseProgress;
  let offset = 0;
  if (exiting) {
    offset = direction * SLIDE_PX.exit * (exitMs > 0 ? EASE.outQuad(phaseProgress) : 1);
  } else if (entering) {
    offset = direction * SLIDE_PX.enter * (enterMs > 0 ? 1 - EASE.outCubic(phaseProgress) : 0);
  }
  const numericProgress = pulse.numericPulse
    ? EASE.outCubic(progressOf(pulse.valueLife, pulse.valueS))
    : 1;
  // Count pulse: 1 -> 0 over the `confirm` duration (the shared pop decay), shown as 1 + PULSE_SPAN * k.
  const k = pulse.popS > 0 && pulse.pulseLife < pulse.popS ? popDecay(pulse.pulseLife * 1000, { effects: pulse.fx }) : 0;
  return {
    side: pulse.side,
    phase: pulse.phase,
    alpha,
    offset,
    pulseK: k,
    comboScale: 1 + PULSE_SPAN * k,
    comboCount: pulse.comboCount,
    totalText: formatTotal(interpolateTotalAccumulator(pulse.from, pulse.to, numericProgress)),
    numericProgress
  };
}

function drawCornerFrame(context, radius, alpha, color, lineWidth, rotation = 0) {
  context.save();
  try {
    context.rotate(rotation);
    context.strokeStyle = color;
    context.globalAlpha = alpha;
    context.lineWidth = lineWidth;
    context.lineCap = "square";
    const gap = radius * 0.27;
    const arm = radius * 0.46;
    for (const corner of [-1, 1]) {
      context.beginPath();
      context.moveTo(corner * gap, -radius);
      context.lineTo(corner * (gap + arm), -radius);
      context.moveTo(corner * radius, -gap);
      context.lineTo(corner * radius, -(gap + arm));
      context.moveTo(corner * gap, radius);
      context.lineTo(corner * (gap + arm), radius);
      context.moveTo(corner * radius, gap);
      context.lineTo(corner * radius, gap + arm);
      context.stroke();
    }
  } finally {
    context.restore();
  }
}

function drawRayBurst(context, radius, rays, alpha, color, rotation = 0) {
  context.save();
  try {
    context.rotate(rotation);
    context.strokeStyle = color;
    context.globalAlpha = alpha;
    context.lineWidth = 2.5;
    context.lineCap = "round";
    for (let index = 0; index < rays; index++) {
      const angle = index * TAU / rays;
      const inner = radius * 0.72;
      const outer = radius * (1.25 + (index % 2) * 0.18);
      context.beginPath();
      context.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner);
      context.lineTo(Math.cos(angle) * outer, Math.sin(angle) * outer);
      context.stroke();
    }
  } finally {
    context.restore();
  }
}

// Sword: a thin elongated rhombus laid across the enemy on the cut diagonal, with a few short
// ticks thrown forward along the impact direction. One fill (+ optional faint halo) per hit.
function drawSlashImpact(context, impact, point, progress, low) {
  const e = easeOutCubic(progress);
  const fade = 1 - progress;
  const unit = 48 * impact.radius;
  const heavy = impact.weight >= 2 ? 1.3 : impact.weight === 1 ? 1.15 : 1;
  const half = unit * 1.7 * heavy * (0.55 + e * 0.45) * (impact.zero ? 0.6 : 1);
  const width = Math.max(1.4, unit * 0.1 * heavy * (1 - progress * 0.55));
  const slide = unit * 0.35 * e;
  context.save();
  try {
    context.translate(point.x, point.y);
    context.rotate(impact.angle);
    context.translate(slide, 0);
    context.rotate(Math.PI / 2 + impact.tilt);
    // Saturated halo keeps the thin core readable over the white hit-flash of the sprite.
    context.globalAlpha = fade * (low ? 0.75 : 0.9);
    context.fillStyle = impact.zero ? COLOR.textMuted : impact.weight >= 1 ? FX.haloHeavy : FX.halo;
    context.beginPath();
    context.moveTo(-half * 1.05, 0);
    context.lineTo(0, -width * 2.6);
    context.lineTo(half * 1.05, 0);
    context.lineTo(0, width * 2.6);
    context.fill();
    context.globalAlpha = fade * (low ? 0.8 : 1);
    context.fillStyle = impact.zero ? COLOR.damageZero : impact.weight >= 1 ? FX.coreHeavy : FX.core;
    context.beginPath();
    context.moveTo(-half, 0);
    context.lineTo(0, -width);
    context.lineTo(half, 0);
    context.lineTo(0, width);
    context.fill();
  } finally {
    context.restore();
  }
  if (low || impact.zero) return;
  const ticks = impact.weight >= 1 ? 3 : 2;
  context.save();
  try {
    context.translate(point.x, point.y);
    context.rotate(impact.angle);
    context.globalAlpha = fade * 0.8;
    context.strokeStyle = FX.slash;
    context.lineWidth = 2.5;
    context.lineCap = "round";
    context.beginPath();
    for (let index = 0; index < ticks; index++) {
      const spread = (index - (ticks - 1) / 2) * 0.55;
      const inner = unit * (0.7 + e * 0.5);
      const outer = unit * (1.1 + e * 0.9);
      context.moveTo(Math.cos(spread) * inner, Math.sin(spread) * inner);
      context.lineTo(Math.cos(spread) * outer, Math.sin(spread) * outer);
    }
    context.stroke();
  } finally {
    context.restore();
  }
}

// Gun: a compact point flash with a tiny radial burst, cool white-blue so it never reads as a cut.
function drawPointImpact(context, impact, point, progress, low) {
  const e = easeOutCubic(progress);
  const fade = 1 - progress;
  const unit = 48 * impact.radius;
  const heavy = impact.weight >= 2 ? 1.35 : impact.weight === 1 ? 1.15 : 1;
  context.save();
  try {
    context.translate(point.x, point.y);
    context.globalAlpha = fade * (impact.zero ? 0.6 : 1);
    context.fillStyle = impact.zero ? COLOR.damageZero : FX.spark;
    context.beginPath();
    context.arc(0, 0, Math.max(2, unit * 0.2 * heavy * (1 - progress * 0.5)), 0, TAU);
    context.fill();
    if (impact.zero) return;
    context.strokeStyle = impact.weight >= 1 ? FX.sparkHeavy : COLOR.accentBlue;
    context.lineWidth = 2.5;
    context.lineCap = "round";
    const count = low ? 4 : 6;
    context.beginPath();
    for (let index = 0; index < count; index++) {
      const angle = impact.angle + Math.PI / count + index * TAU / count;
      const inner = unit * 0.28 * heavy;
      const outer = unit * (0.5 + e * 0.4) * heavy;
      context.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner);
      context.lineTo(Math.cos(angle) * outer, Math.sin(angle) * outer);
    }
    context.stroke();
    if (impact.weight >= 1 && !low) {
      context.globalAlpha = fade * 0.7;
      context.beginPath();
      context.arc(0, 0, unit * (0.35 + e * 0.5) * heavy, 0, TAU);
      context.stroke();
    }
  } finally {
    context.restore();
  }
}

export function drawCombatFx(state, context, { worldToScreen, tileSize = 48, low = false } = {}) {
  if (!state || !context || typeof worldToScreen !== "function") return;
  context.shadowBlur = 0;
  for (const impact of state.impacts) {
    const point = worldToScreen(impact.x, impact.y);
    const progress = 1 - impact.life / impact.maxLife;
    if (impact.kind === "slash") {
      drawSlashImpact(context, impact, point, clamp(progress), low);
      continue;
    }
    if (impact.kind === "point") {
      drawPointImpact(context, impact, point, clamp(progress), low);
      continue;
    }
    const alpha = (1 - progress) * (low ? 0.65 : 1);
    const radius = tileSize * impact.radius * (0.55 + easeOutCubic(progress) * 0.45);
    const color = impact.zero ? COLOR.damageZero : impact.side === "player" ? COLOR.accentAmber : FX.enemyRing;
    context.save();
    try {
      context.translate(point.x, point.y);
      context.rotate(impact.angle);
      context.globalAlpha = alpha;
      context.strokeStyle = color;
      context.lineWidth = impact.zero ? 2 : 3;
      context.beginPath();
      context.arc(0, 0, radius, -Math.PI * 0.75, Math.PI * 0.75);
      context.stroke();
      drawRayBurst(context, radius, impact.zero ? 4 : 6, alpha * 0.7, color, 0);
    } finally {
      context.restore();
    }
  }
  for (const defeat of state.defeats) {
    const point = worldToScreen(defeat.x, defeat.y);
    const progress = clamp(1 - defeat.life / defeat.maxLife);
    if (defeat.kind === "mini") {
      // Position mark for one kill inside a multikill: a single thin ring, nothing else.
      context.save();
      try {
        context.translate(point.x, point.y);
        context.globalAlpha = (1 - progress) * (low ? 0.6 : 0.85);
        context.strokeStyle = COLOR.accentAmber;
        context.lineWidth = 2;
        context.beginPath();
        context.arc(0, 0, tileSize * defeat.radius * (0.7 + easeOutCubic(progress) * 0.9), 0, TAU);
        context.stroke();
      } finally {
        context.restore();
      }
      continue;
    }
    const radiusScale = easeOutBack(Math.min(1, progress / 0.65));
    const radius = tileSize * defeat.radius * (1.2 + radiusScale * (defeat.boss ? 2.05 : 1.45)) * (defeat.scale || 1);
    const fade = progress > 0.72 ? (1 - progress) / 0.28 : 1;
    const color = defeat.boss ? COLOR.flashBoss : defeat.kind === "multi" ? COLOR.flash : COLOR.accentAmber;
    const secondary = defeat.boss || defeat.kind === "multi" ? FX.coreHeavy : FX.slash;
    context.save();
    try {
      context.translate(point.x, point.y);
      context.globalAlpha = fade * (low ? 0.72 : 1);
      context.strokeStyle = color;
      context.lineWidth = (defeat.boss ? 7 : 4) * (1 - progress * 0.35);
      context.beginPath();
      context.arc(0, 0, radius * 0.72, 0, TAU);
      context.stroke();
      drawCornerFrame(context, radius, fade, secondary, defeat.boss ? 5 : 3, progress * 0.55 + defeat.seed * 0.01);
      drawRayBurst(context, radius, defeat.rays, fade * 0.9, color, -progress * 0.35);
      if (progress < 0.2) {
        context.globalAlpha = (1 - progress / 0.2) * (defeat.boss ? 0.32 : 0.2);
        context.fillStyle = color;
        context.beginPath();
        context.arc(0, 0, radius * 0.75, 0, TAU);
        context.fill();
      }
    } finally {
      context.restore();
    }
  }
}

export function drawCombatFxOverlay(state, context, width, height) {
  if (!state?.screenFlash?.life || !context) return;
  const flash = state.screenFlash;
  const progress = clamp(flash.life / Math.max(0.001, flash.maxLife));
  const alpha = flash.alpha * (progress > 0.35 ? 1 : progress / 0.35);
  context.save();
  try {
    context.globalAlpha = alpha;
    context.fillStyle = flash.color;
    context.fillRect(0, 0, width, height);
  } finally {
    context.restore();
  }
}

export function getCombatFxText(state) {
  return {
    hitstop: Number((state?.hitstop || 0).toFixed(3)),
    impacts: state?.impacts?.length || 0,
    defeats: state?.defeats?.length || 0,
    totalPulse: getTotalPulseView(state?.totalPulse)
      ? {
        side: state.totalPulse.side,
        phase: state.totalPulse.phase,
        alpha: Number(getTotalPulseView(state.totalPulse).alpha.toFixed(3)),
        total: getTotalPulseView(state.totalPulse).totalText,
        combo: state.totalPulse.comboCount
      }
      : null
  };
}
