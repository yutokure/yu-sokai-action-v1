import test from "node:test";
import assert from "node:assert/strict";
import {
  GAMEPAD_DEFAULTS,
  GAMEPAD_REPEAT_DEFAULTS,
  createGamepadState,
  gamepadRecoveryAction,
  gamepadGlyph,
  gamepadRepeatReady,
  pollGamepad
} from "../src/gamepad.js";

function pad({ axes = [0, 0, 0, 0], pressed = [], id = "Xbox Controller" } = {}) {
  return {
    index: 0,
    id,
    axes,
    buttons: Array.from({ length: 16 }, (_, index) => ({
      pressed: pressed.includes(index),
      value: pressed.includes(index) ? 1 : 0
    }))
  };
}

test("gamepad deadzones and action edges are deterministic", () => {
  const state = createGamepadState();
  pollGamepad(state, GAMEPAD_DEFAULTS, [pad({ axes: [0.1, 0.1, 0.2, 0] })]);
  assert.equal(state.move.strength, 0);
  assert.ok(state.aim.strength > 0);
  pollGamepad(state, GAMEPAD_DEFAULTS, [pad({ pressed: [0, 2, 7] })]);
  assert.ok(state.actions.has("confirm"));
  assert.ok(state.actions.has("detail"));
  assert.ok(state.actions.has("attack"));
  assert.equal(state.attackHeld, true);
  pollGamepad(state, GAMEPAD_DEFAULTS, [pad({ pressed: [0, 2, 7] })]);
  assert.equal(state.actions.size, 0);
  assert.deepEqual([...state.heldActions].sort(), ["attack", "confirm", "detail"]);
  assert.equal(state.attackHeld, true);
  pollGamepad(state, GAMEPAD_DEFAULTS, [pad({ pressed: [10] })]);
  assert.ok(state.actions.has("dash"));
  assert.equal(state.dashHeld, true);
  pollGamepad(state, GAMEPAD_DEFAULTS, [pad({ pressed: [10] })]);
  assert.equal(state.actions.size, 0);
  assert.equal(state.dashHeld, true);
  pollGamepad(state, GAMEPAD_DEFAULTS, [pad()]);
  pollGamepad(state, GAMEPAD_DEFAULTS, [pad({ pressed: [8, 9] })]);
  assert.ok(state.actions.has("view"));
  assert.ok(state.actions.has("options"));
  assert.equal(state.attackHeld, false);
  pollGamepad(state, GAMEPAD_DEFAULTS, [pad({ pressed: [2] })]);
  assert.equal(state.attackHeld, true);
});

test("gamepad exposes held directions, analog triggers, and deterministic repeat timing", () => {
  const state = createGamepadState();
  const triggerPad = pad({ pressed: [6, 14] });
  triggerPad.buttons[6].value = .42;
  pollGamepad(state, GAMEPAD_DEFAULTS, [triggerPad]);
  assert.equal(state.leftTrigger, .42);
  assert.equal(state.leftTriggerHeld, true);
  assert.equal(state.rightTriggerHeld, false);
  assert.ok(state.heldActions.has("left"));
  assert.ok(state.heldActions.has("attack"));
  pollGamepad(state, GAMEPAD_DEFAULTS, [triggerPad]);
  assert.equal(state.actions.size, 0);
  assert.ok(state.heldActions.has("left"));

  const repeat = { key: "", nextAt: 0 };
  assert.equal(gamepadRepeatReady(repeat, "eq", -1, 0), true);
  assert.equal(repeat.nextAt, GAMEPAD_REPEAT_DEFAULTS.initialDelayMs);
  assert.equal(gamepadRepeatReady(repeat, "eq", -1, 349), false);
  assert.equal(gamepadRepeatReady(repeat, "eq", -1, 350), true);
  assert.equal(repeat.nextAt, 460);
  assert.equal(gamepadRepeatReady(repeat, "eq", -1, 459), false);
  assert.equal(gamepadRepeatReady(repeat, "eq", -1, 460, "coarse"), true);
  assert.equal(repeat.nextAt, 810);
  assert.equal(gamepadRepeatReady(repeat, "eq", -1, 810, "coarse"), true);
  assert.equal(repeat.nextAt, 880);
});

test("gamepad profile glyphs and disconnect are exposed", () => {
  const state = createGamepadState();
  pollGamepad(state, GAMEPAD_DEFAULTS, [pad({ id: "DualSense Wireless Controller" })]);
  assert.equal(state.profile, "playstation");
  assert.equal(gamepadGlyph("confirm", state.profile), "×");
  assert.equal(gamepadGlyph("dash", state.profile), "L3");
  assert.equal(gamepadGlyph("detail", state.profile), "□");
  assert.equal(gamepadGlyph("view", state.profile), "SHARE");
  assert.equal(gamepadGlyph("options", state.profile), "OPTIONS");
  assert.equal(gamepadGlyph("tabPrevious", state.profile), "L1");
  assert.equal(gamepadGlyph("tabPrevious", "xbox"), "LB");
  assert.equal(gamepadGlyph("tabPrevious", "nintendo"), "L");
  pollGamepad(state, GAMEPAD_DEFAULTS, []);
  assert.equal(state.connected, false);
  assert.equal(state.disconnectedThisFrame, true);
  assert.equal(state.dashHeld, false);
});

test("diagnostic-safe gamepad recovery accepts only confirm/cancel", () => {
  const state = createGamepadState();
  pollGamepad(state, GAMEPAD_DEFAULTS, [pad({ pressed: [14, 6, 10] })]);
  assert.equal(gamepadRecoveryAction(state), null, "movement/attack/dash cannot leave safe state");
  pollGamepad(state, GAMEPAD_DEFAULTS, [pad({ pressed: [0] })]);
  assert.equal(gamepadRecoveryAction(state), "confirm");
  pollGamepad(state, GAMEPAD_DEFAULTS, [pad()]);
  pollGamepad(state, GAMEPAD_DEFAULTS, [pad({ pressed: [1] })]);
  assert.equal(gamepadRecoveryAction(state), "cancel");
  pollGamepad(state, GAMEPAD_DEFAULTS, []);
  assert.equal(gamepadRecoveryAction(state), null, "disconnect is safe and keeps keyboard/pointer fallback available");
});
