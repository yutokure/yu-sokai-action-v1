export const GAMEPAD_DEFAULTS = Object.freeze({
  innerDeadzone: 0.18,
  outerDeadzone: 0.95,
  triggerThreshold: 0.15,
  aimAssist: "standard",
  invertY: false,
  rumble: true,
  glyphs: "auto"
});

export const GAMEPAD_REPEAT_DEFAULTS = Object.freeze({
  initialDelayMs: 350,
  fineRateMs: 180,
  normalRateMs: 110,
  coarseRateMs: 70
});

export function gamepadRepeatReady(repeatState, scope, direction, nowMs, mode = "normal", repeat = GAMEPAD_REPEAT_DEFAULTS) {
  if (!repeatState || !direction) return false;
  const normalizedMode = ["fine", "normal", "coarse"].includes(mode) ? mode : "normal";
  const key = `${scope}:${Math.sign(Number(direction))}:${normalizedMode}`;
  const now = Number.isFinite(Number(nowMs)) ? Number(nowMs) : 0;
  if (repeatState.key !== key) {
    repeatState.key = key;
    repeatState.nextAt = now + Math.max(0, Number(repeat.initialDelayMs) || 0);
    return true;
  }
  if (now < repeatState.nextAt) return false;
  repeatState.nextAt = now + Math.max(1, Number(repeat[`${normalizedMode}RateMs`]) || Number(repeat.normalRateMs) || 110);
  return true;
}

export function resetGamepadRepeat(repeatState) {
  if (!repeatState) return repeatState;
  repeatState.key = "";
  repeatState.nextAt = 0;
  return repeatState;
}

const BUTTON_ACTIONS = Object.freeze({
  0: "confirm",
  1: "cancel",
  2: "detail",
  3: "weapon",
  4: "tabPrevious",
  5: "tabNext",
  6: "attack",
  7: "attack",
  8: "view",
  9: "options",
  10: "dash",
  12: "up",
  13: "down",
  14: "left",
  15: "right"
});

function applyDeadzone(x, y, inner, outer) {
  const length = Math.hypot(x, y);
  if (length <= inner) return { x: 0, y: 0, strength: 0 };
  const normalized = Math.min(1, (length - inner) / Math.max(0.001, outer - inner));
  const scale = normalized / Math.max(length, 0.001);
  return { x: x * scale, y: y * scale, strength: normalized };
}

function profileFor(id = "") {
  const normalized = id.toLowerCase();
  if (/playstation|dualshock|dualsense|054c/.test(normalized)) return "playstation";
  if (/nintendo|switch|057e/.test(normalized)) return "nintendo";
  if (/xbox|xinput|045e/.test(normalized)) return "xbox";
  return "generic";
}

export function createGamepadState() {
  return {
    connected: false,
    index: -1,
    id: "",
    profile: "generic",
    move: { x: 0, y: 0 },
    aim: { x: 0, y: 0, strength: 0 },
    attackHeld: false,
    dashHeld: false,
    actions: new Set(),
    heldActions: new Set(),
    heldButtons: new Set(),
    leftTrigger: 0,
    rightTrigger: 0,
    leftTriggerHeld: false,
    rightTriggerHeld: false,
    previousButtons: new Set(),
    lastActiveAt: 0,
    disconnectedThisFrame: false
  };
}

export function pollGamepad(state, settings = GAMEPAD_DEFAULTS, pads = globalThis.navigator?.getGamepads?.() || []) {
  state.actions.clear();
  state.disconnectedThisFrame = false;
  const candidates = Array.from(pads || []).filter(Boolean);
  let pad = candidates.find(candidate => candidate.index === state.index) || candidates[0] || null;
  if (!pad) {
    state.disconnectedThisFrame = state.connected;
    state.connected = false;
    state.index = -1;
    state.id = "";
    state.move = { x: 0, y: 0 };
    state.aim = { x: 0, y: 0, strength: 0 };
    state.attackHeld = false;
    state.dashHeld = false;
    state.heldActions.clear();
    state.heldButtons.clear();
    state.leftTrigger = 0;
    state.rightTrigger = 0;
    state.leftTriggerHeld = false;
    state.rightTriggerHeld = false;
    state.previousButtons.clear();
    return state;
  }
  state.connected = true;
  state.index = pad.index;
  state.id = pad.id || "Gamepad";
  state.profile = profileFor(state.id);
  state.move = applyDeadzone(
    Number(pad.axes?.[0]) || 0,
    Number(pad.axes?.[1]) || 0,
    settings.innerDeadzone ?? GAMEPAD_DEFAULTS.innerDeadzone,
    settings.outerDeadzone ?? GAMEPAD_DEFAULTS.outerDeadzone
  );
  state.aim = applyDeadzone(
    Number(pad.axes?.[2]) || 0,
    (Number(pad.axes?.[3]) || 0) * (settings.invertY ? -1 : 1),
    settings.innerDeadzone ?? GAMEPAD_DEFAULTS.innerDeadzone,
    settings.outerDeadzone ?? GAMEPAD_DEFAULTS.outerDeadzone
  );
  const current = new Set();
  for (let index = 0; index < (pad.buttons?.length || 0); index++) {
    const button = pad.buttons[index];
    const pressed = Boolean(button?.pressed) || Number(button?.value || 0) >= (
      index === 6 || index === 7
        ? settings.triggerThreshold ?? GAMEPAD_DEFAULTS.triggerThreshold
        : 0.5
    );
    if (!pressed) continue;
    current.add(index);
    if (!state.previousButtons.has(index) && BUTTON_ACTIONS[index]) state.actions.add(BUTTON_ACTIONS[index]);
  }
  state.heldButtons = current;
  state.heldActions.clear();
  for (const index of current) if (BUTTON_ACTIONS[index]) state.heldActions.add(BUTTON_ACTIONS[index]);
  state.leftTrigger = Math.max(0, Math.min(1, Number(pad.buttons?.[6]?.value) || 0));
  state.rightTrigger = Math.max(0, Math.min(1, Number(pad.buttons?.[7]?.value) || 0));
  state.leftTriggerHeld = current.has(6);
  state.rightTriggerHeld = current.has(7);
  // Button X is a legacy attack input in the gameplay mapping; triggers are
  // also held attacks. Keep both paths while exposing the named held action.
  state.attackHeld = current.has(2) || current.has(6) || current.has(7);
  state.dashHeld = current.has(10);
  const active = current.size > 0 || state.move.strength > 0 || state.aim.strength > 0;
  if (active) state.lastActiveAt = performance.now();
  state.previousButtons = current;
  return state;
}

// Diagnostic-safe screens accept only the two navigation actions needed to
// recover. Movement, attack, dash, and a disconnected pad intentionally map to
// no recovery action.
export function gamepadRecoveryAction(state) {
  if (!state || state.disconnectedThisFrame) return null;
  if (state.actions?.has("confirm")) return "confirm";
  if (state.actions?.has("cancel")) return "cancel";
  return null;
}

export function gamepadGlyph(action, profile = "generic") {
  const glyphs = {
    xbox: { confirm: "A", cancel: "B", attack: "RT", detail: "X", dash: "LS", weapon: "Y", pause: "MENU", map: "VIEW", view: "VIEW", options: "MENU", tabPrevious: "LB" },
    playstation: { confirm: "×", cancel: "○", attack: "R2", detail: "□", dash: "L3", weapon: "△", pause: "OPTIONS", map: "SHARE", view: "SHARE", options: "OPTIONS", tabPrevious: "L1" },
    nintendo: { confirm: "B", cancel: "A", attack: "ZR", detail: "Y", dash: "L3", weapon: "X", pause: "+", map: "−", view: "−", options: "+", tabPrevious: "L" },
    generic: { confirm: "①", cancel: "②", attack: "RT", detail: "③", dash: "L3", weapon: "④", pause: "START", map: "SELECT", view: "SELECT", options: "START", tabPrevious: "L" }
  };
  return glyphs[profile]?.[action] || glyphs.generic[action] || action;
}

export function rumbleGamepad(gamepadState, { weak = 0.25, strong = 0.4, duration = 80 } = {}) {
  if (!gamepadState.connected) return;
  const pad = globalThis.navigator?.getGamepads?.()[gamepadState.index];
  const actuator = pad?.vibrationActuator;
  if (!actuator?.playEffect) return;
  actuator.playEffect("dual-rumble", {
    duration,
    startDelay: 0,
    weakMagnitude: Math.max(0, Math.min(1, weak)),
    strongMagnitude: Math.max(0, Math.min(1, strong))
  }).catch(() => {});
}
