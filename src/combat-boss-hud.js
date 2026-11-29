// GF-L: pure boss-encounter presentation state machine (no DOM, no canvas, no globals, no clock).
//
// main.js feeds it (boss present?, hp ratio, dt, effects level, reduced motion, boss instance id) once per
// update and draws the resulting presentation model. Everything is deterministic, allocation-free after
// creation and bounded: the whole memory of an encounter is a handful of numbers and booleans (three
// "threshold crossed" flags and at most one running one-shot pulse). Nothing is queued.
//
// Phases:   hidden -> entering -> steady <-> danger(one-shot pulse window) -> defeated -> exiting -> hidden
//           (a boss that merely disappears - floor change / leaving - goes steady -> exiting -> hidden)
// Entrance: staggered keyline -> name -> rail, each stage one token "enter" duration (HIGH 200ms), stages
//           start 0.6 * enter apart (motion layer stagger), so HIGH = 440ms, LOW = 317ms (x0.72), reduced motion = 0 (instant).
// Danger:   crossing 50% / 25% starts ONE pulse of the token "danger" duration (HIGH 360ms, LOW 259ms).
//           The state colour/marker (tone) is derived from the live ratio and stays; only the pulse is bounded.
// Defeat:   "defeated" (token "change": rail drains + dims, name fades) then "exiting" (token "exit": panel fades).
//
// Time: dtMs must be REAL (unscaled) time, like hud-effects. Boss threshold hitstops therefore do not freeze the
// pulse (the hitstop is exactly when the player should see it) and the pause menu still freezes everything because
// the update is not called while paused.
import { COLOR, clamp01, motionDuration } from "./combat-ui-tokens.js";
import { STAGGER_K, createTrail, eased, observeTrail, pulseCurve, resetTrail, trailHead, trailScale } from "./combat-motion.js";

export const BOSS_PHASE = Object.freeze({
  hidden: "hidden",
  entering: "entering",
  steady: "steady",
  danger: "danger",
  defeated: "defeated",
  exiting: "exiting"
});

/** Hairline phase notches on the rail (ratios). */
export const BOSS_NOTCHES = Object.freeze([0.75, 0.5, 0.25]);
/** Indices into BOSS_NOTCHES that earn a one-shot pulse when first crossed (75% is only a quiet notch). */
export const BOSS_PULSE_INDEXES = Object.freeze([1, 2]);
/** Tone = persistent state colour of the rail: 0 normal, 1 warn (<=50%), 2 low (<=25%, crimson + marker). */
export const BOSS_TONE = Object.freeze({ normal: 0, warn: 1, low: 2 });
export const BOSS_LOW_RATIO = 0.25;
export const BOSS_WARN_RATIO = 0.5;

/** Stage start offset as a fraction of one "enter" duration (shared stagger of the motion layer). */
export const BOSS_STAGGER = STAGGER_K;
/** One update never advances more than this (tab resume, debugger pause). */
export const BOSS_MAX_DT_MS = 250;
/** Inner-title drop (base px) while the name reveals; stays inside the boss zone. */
export const BOSS_NAME_DROP = 4;

export const BOSS_STYLE = Object.freeze({
  normal: Object.freeze({ fill: COLOR.boss, high: COLOR.bossHigh, keyline: COLOR.keyline, text: COLOR.textPrimary }),
  warn: Object.freeze({ fill: COLOR.boss, high: COLOR.bossHigh, keyline: COLOR.bossHigh, text: COLOR.textPrimary }),
  low: Object.freeze({ fill: COLOR.hpDanger, high: COLOR.hpDangerRamp[2], keyline: COLOR.hpDanger, text: COLOR.textPrimary })
});

function opts(effects, reduced) {
  return { effects: effects === "low" ? "low" : "high", reduced: Boolean(reduced) };
}

/** Stage / phase durations (ms) for an effects level; all 0 when reduced. */
export function bossHudTimings({ effects = "high", reduced = false } = {}) {
  const o = opts(effects, reduced);
  const enter = motionDuration("enter", o);
  return {
    enterStage: enter,
    enterTotal: Math.round(enter * (1 + 2 * BOSS_STAGGER)),
    defeat: motionDuration("change", o),
    exit: motionDuration("exit", o),
    pulse: motionDuration("danger", o)
  };
}

export function bossToneFor(ratio) {
  const r = clamp01(ratio);
  if (r <= BOSS_LOW_RATIO) return BOSS_TONE.low;
  if (r <= BOSS_WARN_RATIO) return BOSS_TONE.warn;
  return BOSS_TONE.normal;
}

export function bossStyleFor(tone) {
  return tone >= BOSS_TONE.low ? BOSS_STYLE.low : tone === BOSS_TONE.warn ? BOSS_STYLE.warn : BOSS_STYLE.normal;
}

export function createBossHud() {
  return {
    phase: BOSS_PHASE.hidden,
    id: "",
    elapsedMs: 0,
    ratio: 1,
    display: 1,
    trail: createTrail(),
    clockMs: 0,
    crossed: [false, false, false],
    pulseMs: -1,
    pulseIndex: -1,
    vanished: false,
    // presentation model (mutated in place; read-only for the renderer)
    view: {
      visible: false,
      phase: BOSS_PHASE.hidden,
      t: 0,
      alpha: 0,
      keylineT: 0,
      nameT: 0,
      railT: 0,
      nameOffsetY: 0,
      fill: 1,
      trail: 1,
      dim: 0,
      tone: BOSS_TONE.normal,
      lowHp: false,
      pulse: 0,
      crossed: [false, false, false],
      crossedCount: 0
    }
  };
}

export function resetBossHud(model) {
  const fresh = createBossHud();
  const view = model.view;
  Object.assign(model, fresh, { view });
  Object.assign(model.view, fresh.view);
  model.view.crossed = fresh.view.crossed;
  return model;
}

export function bossHudVisible(model) {
  return Boolean(model && model.phase !== BOSS_PHASE.hidden);
}

function finiteOr(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function start(model, key, ratio, reduced) {
  model.id = key;
  model.ratio = ratio;
  model.display = ratio;
  model.clockMs = 0;
  resetTrail(model.trail, ratio, 0);
  model.pulseMs = -1;
  model.pulseIndex = -1;
  model.vanished = false;
  model.elapsedMs = 0;
  // Thresholds already passed when the encounter becomes visible (loaded save, boss at 40%) are latched
  // silently: a pulse announces a crossing the player just caused, not the state they join.
  for (let i = 0; i < BOSS_NOTCHES.length; i++) model.crossed[i] = ratio <= BOSS_NOTCHES[i];
  model.phase = reduced ? BOSS_PHASE.steady : BOSS_PHASE.entering;
}

function setPhase(model, phase) {
  model.phase = phase;
  model.elapsedMs = 0;
}

/**
 * Advance the encounter presentation by `dtMs` (real time) and refresh `model.view`.
 * @param {object} model createBossHud()
 * @param {{present?:boolean, defeated?:boolean, id?:any, ratio?:number, effects?:string, reduced?:boolean}} input
 *   present  a living boss exists this frame; defeated  the boss of `id` just died (only read when !present)
 * @returns the same model (for chaining)
 */
export function updateBossHud(model, input = {}, dtMs = 0) {
  const dt = Math.min(BOSS_MAX_DT_MS, Math.max(0, finiteOr(dtMs, 0)));
  const reduced = Boolean(input.reduced);
  const effects = input.effects === "low" ? "low" : "high";
  const T = bossHudTimings({ effects, reduced });
  const present = Boolean(input.present);
  const key = input.id === undefined || input.id === null ? "" : String(input.id);
  const ratio = clamp01(finiteOr(input.ratio, model.ratio));

  if (present) {
    if (model.phase === BOSS_PHASE.hidden || model.phase === BOSS_PHASE.defeated || model.phase === BOSS_PHASE.exiting || model.id !== key) {
      start(model, key, ratio, reduced);
    }
  } else if (model.phase !== BOSS_PHASE.hidden && model.phase !== BOSS_PHASE.defeated && model.phase !== BOSS_PHASE.exiting) {
    if (input.defeated) {
      model.ratio = 0;
      setPhase(model, reduced ? BOSS_PHASE.hidden : BOSS_PHASE.defeated);
      model.pulseMs = -1;
      model.pulseIndex = -1;
      if (model.phase === BOSS_PHASE.defeated && model.display > 0) {
        observeTrail(model.trail, 0, model.clockMs, trailScale(opts(effects, reduced)));
        model.display = 0;
      }
    } else {
      model.vanished = true;
      setPhase(model, reduced ? BOSS_PHASE.hidden : BOSS_PHASE.exiting);
    }
  }

  model.elapsedMs += dt;
  model.clockMs += dt;
  const tScale = trailScale(opts(effects, reduced));

  let pulseStarted = false;
  // Live hp tracking while the encounter is alive.
  const alive = model.phase === BOSS_PHASE.entering || model.phase === BOSS_PHASE.steady || model.phase === BOSS_PHASE.danger;
  if (alive && present) {
    model.display = ratio;
    model.ratio = ratio;
    observeTrail(model.trail, ratio, model.clockMs, tScale);
    let pulseIndex = -1;
    for (let i = 0; i < BOSS_NOTCHES.length; i++) {
      if (!model.crossed[i] && ratio <= BOSS_NOTCHES[i]) {
        model.crossed[i] = true;
        if (BOSS_PULSE_INDEXES.includes(i)) pulseIndex = i; // the deepest newly crossed notch wins
      }
    }
    if (pulseIndex >= 0 && model.phase !== BOSS_PHASE.entering && T.pulse > 0) {
      model.pulseMs = 0;
      model.pulseIndex = pulseIndex;
      pulseStarted = true;
    }
  }

  // Trail: shared motion layer physics (hold, then eased drain); reduced motion = no trail.

  // Phase clocks.
  if (model.phase === BOSS_PHASE.entering && model.elapsedMs >= T.enterTotal) setPhase(model, BOSS_PHASE.steady);
  if (model.pulseMs >= 0 && (model.phase === BOSS_PHASE.steady || model.phase === BOSS_PHASE.danger)) {
    if (!pulseStarted) model.pulseMs += dt;
    if (model.pulseMs >= T.pulse) {
      model.pulseMs = -1;
      model.pulseIndex = -1;
      model.phase = BOSS_PHASE.steady;
    } else {
      model.phase = BOSS_PHASE.danger;
    }
  }
  if (model.phase === BOSS_PHASE.defeated && model.elapsedMs >= T.defeat) setPhase(model, BOSS_PHASE.exiting);
  if (model.phase === BOSS_PHASE.exiting && model.elapsedMs >= T.exit) {
    setPhase(model, BOSS_PHASE.hidden);
    resetTrail(model.trail, model.display, model.clockMs);
  }

  fillView(model, T, tScale);
  return model;
}

function fillView(model, T, tScale) {
  const v = model.view;
  const phase = model.phase;
  const el = model.elapsedMs;
  v.phase = phase;
  v.visible = phase !== BOSS_PHASE.hidden;
  v.fill = model.display;
  v.trail = Math.max(model.display, trailHead(model.trail, model.clockMs, tScale));
  v.tone = bossToneFor(model.ratio);
  v.lowHp = model.ratio <= BOSS_LOW_RATIO && phase !== BOSS_PHASE.hidden && phase !== BOSS_PHASE.defeated && phase !== BOSS_PHASE.exiting;
  v.pulse = 0;
  v.dim = 0;
  let count = 0;
  for (let i = 0; i < BOSS_NOTCHES.length; i++) {
    v.crossed[i] = model.crossed[i];
    if (model.crossed[i]) count += 1;
  }
  v.crossedCount = count;
  switch (phase) {
    case BOSS_PHASE.hidden:
      v.t = 0; v.alpha = 0; v.keylineT = 0; v.nameT = 0; v.railT = 0; v.nameOffsetY = 0;
      break;
    case BOSS_PHASE.entering: {
      const stage = Math.max(1, T.enterStage);
      v.t = clamp01(el / Math.max(1, T.enterTotal));
      v.alpha = 1;
      v.keylineT = eased("enter", el / stage);
      v.nameT = eased("enter", (el - BOSS_STAGGER * stage) / stage);
      v.railT = eased("enter", (el - 2 * BOSS_STAGGER * stage) / stage);
      v.nameOffsetY = BOSS_NAME_DROP * (1 - v.nameT);
      break;
    }
    case BOSS_PHASE.defeated: {
      const p = clamp01(el / Math.max(1, T.defeat));
      v.t = p;
      v.alpha = 1;
      v.keylineT = 1;
      v.railT = 1;
      v.nameT = 1 - eased("exit", p);
      v.nameOffsetY = 0;
      v.dim = eased("exit", p);
      break;
    }
    case BOSS_PHASE.exiting: {
      const p = clamp01(el / Math.max(1, T.exit));
      const out = eased("exit", p);
      v.t = p;
      v.alpha = 1 - out;
      v.keylineT = 1 - out;
      v.railT = 1;
      v.nameT = model.vanished ? 1 : 0;
      v.nameOffsetY = 0;
      v.dim = model.vanished ? 0 : 1;
      break;
    }
    default: {
      v.alpha = 1; v.keylineT = 1; v.nameT = 1; v.railT = 1; v.nameOffsetY = 0;
      if (phase === BOSS_PHASE.danger && model.pulseMs >= 0 && T.pulse > 0) {
        const x = clamp01(model.pulseMs / T.pulse);
        v.t = x;
        v.pulse = pulseCurve(x);
      } else {
        v.t = 1;
      }
    }
  }
}
