// GF-K: pure helpers behind the premium player HUD (no DOM, no canvas, no globals).
// main.js draws; everything that can be decided without a canvas lives here so it is unit tested:
//   - HP state classification (normal / low <=35% / danger <=25%) and its colours,
//   - the bounded danger pulse (token motion "danger", LOW = fewer cycles, reduced = none),
//   - number formatting that stays inside a width (full -> shrink -> compact "9.88e10").
import { COLOR, HP_THRESHOLDS, clamp01 } from "./combat-ui-tokens.js";
import { pulse, pulseSpan } from "./combat-motion.js";
import { formatInteger } from "./math.js";

export const HP_STATE = Object.freeze({ normal: "normal", low: "low", danger: "danger" });

/** HP state from a ratio. Thresholds are inclusive (<=) and come from the design tokens. */
export function hpStateFor(ratio) {
  const r = clamp01(ratio);
  if (r <= HP_THRESHOLDS.danger) return HP_STATE.danger;
  if (r <= HP_THRESHOLDS.low) return HP_STATE.low;
  return HP_STATE.normal;
}

const HP_STYLES = Object.freeze({
  normal: Object.freeze({ fill: COLOR.hp, high: COLOR.hpHigh, deep: COLOR.hpDeep, keyline: COLOR.keylineStrong, marker: null }),
  low: Object.freeze({ fill: COLOR.hpLow, high: COLOR.hpLowRamp[2], deep: COLOR.hpLowRamp[0], keyline: COLOR.hpLow, marker: "low" }),
  danger: Object.freeze({ fill: COLOR.hpDanger, high: COLOR.hpDangerRamp[2], deep: COLOR.hpDangerRamp[0], keyline: COLOR.hpDanger, marker: "danger" })
});

/** Flat colours for an HP state. `marker` says which non-colour cue is drawn (null / "low" / "danger"). */
export function hpStyleFor(state) {
  return HP_STYLES[state] || HP_STYLES.normal;
}

/** Notch positions drawn on the HP rail (ratios) so the thresholds are readable by shape as well. */
export const HP_NOTCHES = Object.freeze([HP_THRESHOLDS.danger, HP_THRESHOLDS.low]);

// ---------------------------------------------------------------------------------------------
// Bounded danger pulse
// ---------------------------------------------------------------------------------------------
export function createHpAlert() {
  return { state: HP_STATE.normal, elapsedMs: 0 };
}

/**
 * Advance the alert tracker. Entering danger restarts the pulse clock; leaving it clears it.
 * `dtMs` is real (unscaled) time so hitstop / pause behaviour matches the HP bar animation.
 */
export function updateHpAlert(alert, ratio, dtMs = 0) {
  const next = hpStateFor(ratio);
  if (next === HP_STATE.danger) {
    if (alert.state !== HP_STATE.danger) alert.elapsedMs = 0;
    else alert.elapsedMs += Math.max(0, Number(dtMs) || 0);
  } else {
    alert.elapsedMs = 0;
  }
  alert.state = next;
  return alert;
}

/**
 * Pulse intensity 0..1 at `elapsedMs` since danger began. One pulse of `ms` per `periodMs`,
 * at most dangerCycles() cycles (HIGH 3, LOW 1, reduced 0), then exactly 0 forever (steady state:
 * the danger colour, notch and marker stay, only the pulse stops).
 */
export function dangerPulse(elapsedMs, { effects = "high", reduced = false } = {}) {
  return pulse(elapsedMs, { effects, reduced });
}

/** Total time (ms) after which the pulse has finished for an effects level (0 when reduced). */
export function dangerPulseSpan({ effects = "high", reduced = false } = {}) {
  return pulseSpan({ effects, reduced });
}

// ---------------------------------------------------------------------------------------------
// Number formatting
// ---------------------------------------------------------------------------------------------
/** "9.88e10" style compact form for large integers; small values keep their comma grouping. */
export function compactNumber(value) {
  const n = Math.max(0, Math.floor(Number(value) || 0));
  if (!Number.isFinite(n)) return "∞";
  if (n < 1e6) return formatInteger(n);
  return n.toExponential(2).replace("e+", "e");
}

/**
 * Pick the text for a width. `candidates` are alternatives from most to least complete (e.g. full
 * comma grouping, then compact). A candidate is taken at the largest size in [min, base] that fits;
 * a more complete candidate is only accepted while it stays at or above `comfort` * base so we
 * prefer a compact form at a readable size over a full form at a tiny size.
 * measure(text, size) -> width.
 * @returns {{text:string,size:number,width:number,fits:boolean,index:number}}
 */
export function fitCandidates(candidates, measure, maxWidth, base, min, comfort = 0.78) {
  const floor = Math.max(1, Math.floor(min));
  const top = Math.max(floor, Math.floor(base));
  const comfortSize = Math.max(floor, Math.ceil(top * comfort));
  let last = { text: String(candidates[candidates.length - 1] ?? ""), size: floor, width: Infinity, fits: false, index: candidates.length - 1 };
  for (let i = 0; i < candidates.length; i++) {
    const text = String(candidates[i]);
    const lowest = i === candidates.length - 1 ? floor : comfortSize;
    for (let size = top; size >= lowest; size -= 1) {
      const width = Number(measure(text, size));
      if (width <= maxWidth) return { text, size, width, fits: true, index: i };
      if (i === candidates.length - 1 && size === floor) last = { text, size, width, fits: false, index: i };
    }
  }
  return last;
}

/**
 * HP numbers "current / max": current is the strong numeric, max is quiet. Both shrink together
 * until the pair fits `maxWidth`, falling back to compact notation. Right-align the pair.
 * measureCur(text,size) / measureMax(text,size) allow different weights.
 */
export function layoutHpNumbers({ cur, max, maxWidth, curBase = 22, curMin = 12, maxBase = 14, maxMin = 10, measureCur, measureMax, sep = " / " }) {
  const forms = [
    [formatInteger(cur), formatInteger(max)],
    [compactNumber(cur), compactNumber(max)]
  ];
  let fallback = null;
  for (let f = 0; f < forms.length; f++) {
    const [curText, maxText] = forms[f];
    const lastForm = f === forms.length - 1;
    const floorCur = lastForm ? curMin : Math.ceil(curBase * 0.78);
    for (let curSize = curBase; curSize >= floorCur; curSize -= 1) {
      const ratio = (curSize - curMin) / Math.max(1, curBase - curMin);
      const maxSize = Math.max(maxMin, Math.round(maxMin + (maxBase - maxMin) * ratio));
      const curW = Number(measureCur(curText, curSize));
      const maxW = Number(measureMax(sep + maxText, maxSize));
      const result = { curText, maxText: sep + maxText, curSize, maxSize, curW, maxW, compact: f > 0, fits: curW + maxW <= maxWidth };
      fallback = result;
      if (result.fits) return result;
    }
  }
  return fallback;
}

/** Large phone text scales: the largest base size whose RESOLVED size stays inside `rowPx` (never below `min`). */
export function capBaseSizeToRow(base, scaleFactor, rowPx, min = 9) {
  const f = scaleFactor > 0 ? scaleFactor : 1;
  return Math.max(min, Math.min(base, Math.floor(rowPx / f)));
}
