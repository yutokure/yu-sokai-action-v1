// GF-P: combat UI motion layer. One pure, dependency-light module (tokens only) that every combat UI
// animation reads, so Player HP / Boss HP / EXP / enemy rails / combo / banner / toast / popups / windup ring
// share the same durations, easing families, trail physics and danger pulse.
//
// Semantics (durations + easing live in MOTION.semantic of combat-ui-tokens.js):
//   enter   200ms outCubic     appear (alpha 0->1, slide <= 16px)
//   exit    160ms outQuad      leave quickly once read (slide <= 12px)
//   change  200ms outCubic     value change; the TRUE value is applied at once, the trail follows
//   confirm 140ms outBackLite  small scale pop on an accepted action (overshoot <= 4%, hard cap 5%)
//   danger  360ms inOutCubic   bounded pulse: 1 per second, <= 3 cycles (LOW 1, reduced 0), then steady
// Effects LOW = every duration x0.72 (information and final states are unchanged). Reduced motion = every
// phase is already complete (instant state change, same final state; danger pulse never starts).
//
// Time source (documented once, used by every consumer): UI motion runs on REAL (unscaled) frame time, so
// hitstop never freezes a bar / banner / toast / combo block, and the pause menu freezes all of it because
// the update is not called while paused. Only world-space popups (damage numbers) follow world time, so they
// hold with the impact frame (that is hit feedback, GF-C, not UI motion).
//
// Nothing here allocates per call except where an `out` object is omitted; no clocks, DOM or globals.
import { MOTION, OVERSHOOT_CAP, clamp01, dangerCycles, ease, motionDuration } from "./combat-ui-tokens.js";

export { clamp01, ease, motionDuration };

/** No ordinary (non key-moment) UI motion is longer than this many ms. */
export const UI_MAX_MS = MOTION.ui.maxMs;
export const STAGGER_K = MOTION.ui.staggerK;
export const SLIDE_PX = MOTION.ui.slidePx;
export const PULSE_SPAN = MOTION.ui.pulseSpan;
export const WINDUP_RING_PX = MOTION.ui.windupRingPx;
/** Longest delay between a state change and the trail finishing (hold + drain, HIGH). */
export const TRAIL_TOTAL_MS = MOTION.hudBar.decreaseHold + MOTION.hudBar.decreaseTrail;
export const TRAIL = Object.freeze({
  holdMs: MOTION.hudBar.decreaseHold,
  drainMs: MOTION.hudBar.decreaseTrail,
  minVisible: 0.004
});

function finiteOr(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function opts(options) {
  return options && typeof options === "object" ? options : EMPTY;
}
const EMPTY = Object.freeze({});

// ---------------------------------------------------------------------------------------------
// phase(): the one progress function
// ---------------------------------------------------------------------------------------------
/**
 * Progress of a semantic at `elapsedMs`.
 * @returns {{t:number, raw:number, done:boolean, ms:number}} t = eased (outBackLite may exceed 1 by <= OVERSHOOT_CAP),
 *   raw = linear 0..1, done = raw reached 1, ms = the duration used (0 when reduced).
 * Writes into `out` when given (draw loops allocate nothing).
 */
export function phase(semantic, elapsedMs, options, out = { t: 0, raw: 0, done: true, ms: 0 }) {
  const o = opts(options);
  const ms = motionDuration(semantic, o);
  const def = MOTION.semantic[semantic] || MOTION.semantic.change;
  const elapsed = finiteOr(elapsedMs, 0);
  const raw = ms <= 0 ? 1 : clamp01(elapsed / ms);
  out.raw = raw;
  out.t = Math.min(ease(def.ease, raw), 1 + OVERSHOOT_CAP);
  out.done = raw >= 1;
  out.ms = ms;
  return out;
}

/** Eased value for an already-normalised 0..1 progress (for callers whose clock is not ms, e.g. a gameplay timer). */
export function eased(semantic, raw01) {
  const def = MOTION.semantic[semantic] || MOTION.semantic.change;
  return Math.min(ease(def.ease, raw01), 1 + OVERSHOOT_CAP);
}

/** Alpha for a phase: entering = t, leaving = 1 - t (always 0..1; overshoot never reaches alpha). */
export function alphaOf(p, leaving = false) {
  return clamp01(leaving ? 1 - p.t : p.t);
}

/** Scale from `from` (<= 1) to 1 along a phase; never above 1 + OVERSHOOT_CAP. */
export function scaleOf(p, from = 1) {
  return Math.min(from + (1 - from) * p.t, 1 + OVERSHOOT_CAP);
}

/** Offset in px that shrinks to 0 while entering (px signed), bounded by SLIDE_PX.enter. */
export function slideIn(p, px) {
  const limit = SLIDE_PX.enter;
  const v = finiteOr(px, 0) * (1 - clamp01(p.t));
  return Math.max(-limit, Math.min(limit, v));
}

/** Offset in px that grows from 0 while leaving, bounded by SLIDE_PX.exit. */
export function slideOut(p, px) {
  const limit = SLIDE_PX.exit;
  const v = finiteOr(px, 0) * clamp01(p.t);
  return Math.max(-limit, Math.min(limit, v));
}

/** Start offset (ms) of stage `index` in a staggered reveal: index * STAGGER_K * enter. */
export function stagger(index, options) {
  return Math.round(Math.max(0, finiteOr(index, 0)) * STAGGER_K * motionDuration("enter", opts(options)));
}

/**
 * Alpha of a timed element that enters, holds, then leaves inside a known life:
 *   enter eased over `enter` after `delayMs`, exit eased over the LAST `exit` ms of the life.
 * Reduced motion: fully visible from `delayMs` (0 = immediately) until the life ends, then gone.
 */
export function envelope(ageMs, lifeMs, options, delayMs = 0) {
  const o = opts(options);
  const age = finiteOr(ageMs, 0);
  const life = finiteOr(lifeMs, 0);
  if (age >= life) return 0;
  const reduced = Boolean(o.reduced);
  const inMs = motionDuration("enter", o);
  const enterAge = age - finiteOr(delayMs, 0);
  if (enterAge < 0) return 0;
  const a = inMs <= 0 ? 1 : eased("enter", enterAge / inMs);
  if (reduced) return 1;
  const outMs = motionDuration("exit", o);
  const remaining = life - age;
  const b = remaining >= outMs ? 1 : 1 - eased("exit", 1 - remaining / outMs);
  return clamp01(a) * clamp01(b);
}

// ---------------------------------------------------------------------------------------------
// Delayed-value trail (shared by Player HP, EXP, Boss HP, enemy rails)
// ---------------------------------------------------------------------------------------------
/** Duration multiplier of an effects level: LOW x0.72, otherwise 1 (reduced motion is handled by each caller). */
export function timeScale(options) {
  return opts(options).effects === "low" ? MOTION.lowScale : 1;
}

/** Trail time scale: reduced = 0 (no trail, instant), LOW = x0.72, otherwise 1. */
export function trailScale(options) {
  return opts(options).reduced ? 0 : timeScale(options);
}

/** Total ms a trail started now stays visible for a scale (0 when instant). */
export function trailSpan(scale = 1) {
  return scale > 0 ? (TRAIL.holdMs + TRAIL.drainMs) * scale : 0;
}

/**
 * Pure trail head: holds at `from` for the hold time, then drains to `to` over the drain time (outCubic,
 * the same family as `change`). A rising target (to >= from), an instant scale (<= 0) or NaN gives `to`.
 */
export function trailDrainValue(from, to, sinceMs, scale = 1) {
  if (!(scale > 0) || !(from > to)) return to;
  const hold = TRAIL.holdMs * scale;
  const since = Number(sinceMs);
  if (!(since > hold)) return from;
  const progress = (since - hold) / (TRAIL.drainMs * scale);
  if (!(progress < 1)) return to;
  return to + (from - to) * (1 - ease("outCubic", progress));
}

/** Bounded tracker: four numbers, no queue. `value < 0` = not initialised yet. */
export function createTrail() {
  return { value: -1, from: 0, at: 0 };
}

export function resetTrail(trail, value = 0, nowMs = 0) {
  const v = clamp01(finiteOr(value, 0));
  trail.value = v;
  trail.from = v;
  trail.at = finiteOr(nowMs, 0);
  return trail;
}

/** Current trail head (>= value, <= 1). */
export function trailHead(trail, nowMs, scale = 1) {
  const v = trail.value;
  if (!(v >= 0)) return 0;
  return Math.min(1, trailDrainValue(trail.from, v, finiteOr(nowMs, 0) - trail.at, scale));
}

/**
 * Observe the live value at `nowMs`: a DROP starts (or extends from the visible head) a trail; a rise or
 * no change leaves no trail (the true value is always applied immediately). Returns the clamped value.
 */
export function observeTrail(trail, value, nowMs, scale = 1) {
  const v = clamp01(finiteOr(value, 0));
  const now = finiteOr(nowMs, 0);
  if (trail.value < 0) return resetTrail(trail, v, now).value;
  if (v < trail.value - 1e-9) {
    trail.from = Math.max(trailHead(trail, now, scale), trail.value);
    trail.at = now;
  } else if (v > trail.value + 1e-9 && trail.from > v) {
    trail.from = v; // heal while a trail is up: the head can never sit above a risen value
  }
  trail.value = v;
  return v;
}

// ---------------------------------------------------------------------------------------------
// Danger pulse
// ---------------------------------------------------------------------------------------------
/** Triangle 0 -> 1 -> 0 over x in 0..1 shaped with the danger easing. */
export function pulseCurve(x) {
  const u = clamp01(x);
  return ease(MOTION.semantic.danger.ease, u < 0.5 ? u * 2 : 2 - u * 2);
}

/** Pulse length in ms for an effects level (0 when reduced). */
export function pulseMs(options) {
  return motionDuration("danger", opts(options));
}

/** Time after which a pulse series has finished (cycles * period; 0 when reduced). */
export function pulseSpan(options) {
  const o = opts(options);
  const cycles = Math.min(o.cycles ?? Infinity, dangerCycles(o));
  if (!(cycles > 0)) return 0;
  return cycles * MOTION.semantic.danger.periodMs * (o.effects === "low" ? MOTION.lowScale : 1);
}

/**
 * Pulse intensity 0..1 at `elapsedMs` since the trigger. One pulse per period, at most `dangerCycles()`
 * cycles (HIGH 3, LOW 1, reduced 0) or `options.cycles` if smaller, then exactly 0 forever.
 */
export function pulse(elapsedMs, options) {
  const o = opts(options);
  const cycles = Math.min(o.cycles ?? Infinity, dangerCycles(o));
  const t = Number(elapsedMs);
  if (!(t >= 0) || !(cycles > 0)) return 0;
  const low = o.effects === "low";
  const period = MOTION.semantic.danger.periodMs * (low ? MOTION.lowScale : 1);
  const duration = MOTION.semantic.danger.ms * (low ? MOTION.lowScale : 1);
  if (Math.floor(t / period) >= cycles) return 0;
  const within = t % period;
  return within >= duration ? 0 : pulseCurve(within / duration);
}

// ---------------------------------------------------------------------------------------------
// Pop (confirm) and windup ring
// ---------------------------------------------------------------------------------------------
/** 1 -> 0 decay of a count pulse over `confirm` (clamped >= 0: the settle never undershoots below rest). */
export function popDecay(elapsedMs, options) {
  const p = phase("confirm", elapsedMs, options, POP_SCRATCH);
  return clamp01(1 - p.t);
}
const POP_SCRATCH = { t: 0, raw: 0, done: true, ms: 0 };

/**
 * Contraction (px, >= 0) of an enemy windup ring: starts WINDUP_RING_PX outside the rest radius and eases in
 * (`enter` curve) to 0 as the gameplay windup timer runs out. Reduced motion: always 0 (final state).
 * `remaining`/`total` are in the SAME unit (seconds of the attack windup).
 */
export function windupRingExtra(remaining, total, options) {
  const o = opts(options);
  if (o.reduced) return 0;
  const tot = Number(total);
  if (!(tot > 0)) return 0;
  const left = clamp01(Number(remaining) / tot);
  return WINDUP_RING_PX * (1 - eased("enter", 1 - left));
}

// ---------------------------------------------------------------------------------------------
// Toast
// ---------------------------------------------------------------------------------------------
/** Tracks how long the current toast has been visible (real ms) so it can enter, hold and exit on the shared curves. */
export function createToastMotion() {
  return { text: "", ageMs: 0, lastTimerMs: 0, visible: false };
}

/**
 * Advance a toast tracker. `timerSec` is the remaining life (the game's toastTimer). A new text, or a timer that
 * went UP (same text re-triggered), restarts the enter phase; the exit is the last `exit` ms of the timer.
 */
export function updateToastMotion(m, text, timerSec, dtMs) {
  const timerMs = Math.max(0, finiteOr(timerSec, 0) * 1000);
  if (!(timerMs > 0)) {
    m.visible = false;
    m.ageMs = 0;
    m.lastTimerMs = 0;
    m.text = "";
    return m;
  }
  if (!m.visible || text !== m.text || timerMs > m.lastTimerMs + 1) m.ageMs = 0;
  else m.ageMs = Math.min(m.ageMs + Math.max(0, finiteOr(dtMs, 0)), 1e7);
  m.visible = true;
  m.text = text;
  m.lastTimerMs = timerMs;
  return m;
}

/** Alpha of the toast (0 when hidden). */
export function toastAlpha(m, options) {
  if (!m.visible) return 0;
  return envelope(m.ageMs, m.ageMs + m.lastTimerMs, options);
}
