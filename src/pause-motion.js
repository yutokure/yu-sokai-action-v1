// GF-Z: Pause motion (pure). One short, quiet vocabulary on the UI clock - never the simulation clock.
//
//   open     80-180 ms: backdrop dim + chrome (header / tabs / footer) first, content settles 30 ms later (<= 8 px rise)
//   page     110 ms: new page fades in and shifts <= 8 px in the direction of travel (no full-screen slide)
//   resume   70 ms: the dim lifts over the live game; gameplay and input are NOT held for it
//   LOW      same timing x0.72, fades only (translation 0);  reduced motion: everything is instantly in its final state
// Input is never gated by these phases: callers read them for drawing only.
import { MOTION, ease } from "./combat-ui-tokens.js";

export const PAUSE_MOTION = Object.freeze({
  openMs: 140,
  contentDelayMs: 30,
  pageMs: 110,
  resumeMs: 70,
  shiftPx: 8
});

function timeScale({ effects = "high", reduced = false } = {}) {
  if (reduced) return 0;
  return effects === "low" ? MOTION.lowScale : 1;
}

function progress(ageMs, durationMs, easing) {
  if (!(durationMs > 0)) return 1;
  const raw = Number(ageMs) / durationMs;
  if (!(raw > 0)) return 0;
  return raw >= 1 ? 1 : ease(easing, raw);
}

/** Writes { dim, chrome, content, shift } (0..1 / px) into `out`. */
export function openPhase(ageMs, options, out = { dim: 1, chrome: 1, content: 1, shift: 0 }) {
  const o = options || {};
  const k = timeScale(o);
  const ms = PAUSE_MOTION.openMs * k;
  out.dim = progress(ageMs, ms, "outCubic");
  out.chrome = progress(ageMs, ms, "outCubic");
  out.content = progress(Number(ageMs) - PAUSE_MOTION.contentDelayMs * k, ms, "outCubic");
  out.shift = o.effects === "low" || k === 0 ? 0 : (1 - out.content) * PAUSE_MOTION.shiftPx;
  return out;
}

/** Page change: writes { alpha, shiftX } (px, signed by travel direction; 0 in LOW / reduced). */
export function pagePhase(ageMs, direction, options, out = { alpha: 1, shiftX: 0 }) {
  const o = options || {};
  const k = timeScale(o);
  const t = progress(ageMs, PAUSE_MOTION.pageMs * k, "outCubic");
  out.alpha = t;
  out.shiftX = o.effects === "low" || k === 0 ? 0 : (Math.sign(Number(direction)) || 0) * (1 - t) * PAUSE_MOTION.shiftPx;
  return out;
}

/** Alpha of the lifting dim after Resume: 1 -> 0 over resumeMs (reduced motion: gone at once). */
export function resumeAlpha(ageMs, options) {
  const k = timeScale(options);
  if (k === 0) return 0;
  return 1 - progress(ageMs, PAUSE_MOTION.resumeMs * k, "outQuad");
}

export function resumeActive(ageMs, options) {
  return resumeAlpha(ageMs, options) > 0;
}

/** Longest total pause animation (ms) at an effects level - for budgets / tests. */
export function pauseMotionBudgetMs(options) {
  const k = timeScale(options);
  return Math.max(PAUSE_MOTION.openMs + PAUSE_MOTION.contentDelayMs, PAUSE_MOTION.pageMs, PAUSE_MOTION.resumeMs) * k;
}
