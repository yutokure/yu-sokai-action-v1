// Device-independent UI direction repeat (GF-A).
//
// Menu cursors must keep moving while a direction is held, regardless of the
// device (keyboard, D-pad, stick) and without KeyboardEvent.repeat / OS key
// repeat. Callers feed the *currently held* direction every UI frame together
// with a monotonic millisecond clock; the helper answers "should the cursor
// step this frame?".
//
// This is for discrete UI navigation only. Gameplay movement and continuous
// map panning must keep reading held input directly and must not use it.
//
// State is a plain object ({ h, v } channels) so it can live inside the
// existing `state` object. This module has no imports (no circular deps) and
// does not replace gamepadRepeatReady in gamepad.js, which keeps its behaviour.

export const UI_REPEAT_DEFAULTS = Object.freeze({
  initialDelayMs: 350,
  fineRateMs: 180,
  normalRateMs: 110,
  coarseRateMs: 70,
  // Held this long (since the last fresh press) a "normal" repeat speeds up to
  // the coarse rate. fine and coarse never change speed on their own.
  accelerateAfterMs: 900
});

export const UI_REPEAT_MODES = Object.freeze(["fine", "normal", "coarse"]);

function emptyChannel() {
  return { dir: 0, scope: "", heldSince: 0, nextAt: 0, lastNow: 0 };
}

export function createUiRepeat() {
  return { h: emptyChannel(), v: emptyChannel() };
}

function channelOf(repeatState, axis) {
  if (!repeatState) return null;
  const key = axis === "v" || axis === "vertical" ? "v" : "h";
  return repeatState[key] || (repeatState[key] = emptyChannel());
}

function clearChannel(channel) {
  channel.dir = 0;
  channel.scope = "";
  channel.heldSince = 0;
  channel.nextAt = 0;
  channel.lastNow = 0;
}

/**
 * @param repeatState state from createUiRepeat()
 * @param axis "h" (horizontal) or "v" (vertical); channels are independent
 * @param scope identifies the menu/list; changing it restarts the press
 * @param direction held direction, negative / positive; 0 = released
 * @param nowMs monotonic clock in milliseconds
 * @param options { mode: "fine"|"normal"|"coarse", accelerate: boolean, repeat: overrides }
 * @returns true when the cursor should step this frame
 */
export function uiRepeatStep(repeatState, axis, scope, direction, nowMs, options = {}) {
  const channel = channelOf(repeatState, axis);
  if (!channel) return false;
  const dir = Math.sign(Number(direction)) || 0;
  if (!dir) {
    clearChannel(channel);
    return false;
  }
  const now = Number(nowMs);
  if (!Number.isFinite(now)) return false;
  const repeat = options.repeat || UI_REPEAT_DEFAULTS;
  const initialDelay = Math.max(0, Number(repeat.initialDelayMs) || 0);
  const scopeKey = String(scope ?? "");

  if (channel.dir !== dir || channel.scope !== scopeKey) {
    // Fresh press, direction reversal or scope change: step immediately.
    channel.dir = dir;
    channel.scope = scopeKey;
    channel.heldSince = now;
    channel.nextAt = now + initialDelay;
    channel.lastNow = now;
    return true;
  }

  if (now < channel.lastNow) {
    // Clock moved backwards: re-anchor so the hold neither fires in a burst nor stalls.
    const delta = now - channel.lastNow;
    channel.heldSince += delta;
    channel.nextAt += delta;
  }
  channel.lastNow = now;
  if (now < channel.nextAt) return false;

  const mode = UI_REPEAT_MODES.includes(options.mode) ? options.mode : "normal";
  const accelerate = options.accelerate !== false && mode === "normal"
    && now - channel.heldSince >= Math.max(0, Number(repeat.accelerateAfterMs) || 0);
  const rateKey = accelerate ? "coarse" : mode;
  const rate = Number(repeat[`${rateKey}RateMs`]) || Number(repeat.normalRateMs) || UI_REPEAT_DEFAULTS.normalRateMs;
  // Single step per call: a long frame stall never produces catch-up bursts.
  channel.nextAt = now + Math.max(1, rate);
  return true;
}

/** Release one axis (or both when axis is omitted). */
export function resetUiRepeat(repeatState, axis) {
  if (!repeatState) return repeatState;
  if (axis === undefined) {
    clearChannel(channelOf(repeatState, "h"));
    clearChannel(channelOf(repeatState, "v"));
  } else {
    clearChannel(channelOf(repeatState, axis));
  }
  return repeatState;
}
