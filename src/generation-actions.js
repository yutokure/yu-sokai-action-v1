/**
 * Resolution of one generation-screen action from already-normalized input.
 *
 * `main.js` combines keyboard, mouse/touch pointer hit testing and gamepad
 * confirm/cancel into the same `pressed` set and pointer action. This helper
 * owns the ordering (cancel wins, then pointer, then confirm) and the focus
 * movement so tests can exercise the real production decision instead of only
 * checking that an event handler exists.
 */
export function resolveGenerationAction({
  actions = [],
  focusId = null,
  direction = 0,
  pointer = null,
  pressed = null,
  cancelId = "cancel"
} = {}) {
  if (!Array.isArray(actions) || actions.length === 0) {
    return Object.freeze({ focused: null, focusedIndex: -1, action: null });
  }
  const previousIndex = actions.findIndex(action => action?.id === focusId);
  const step = Number(direction) || 0;
  const base = previousIndex < 0 ? actions.length - 1 : previousIndex;
  const focusedIndex = Math.max(0, Math.min(actions.length - 1, base + step));
  const focused = actions[focusedIndex];
  let action = null;
  if (pressed?.has?.("Escape")) {
    action = actions.find(candidate => candidate?.id === cancelId) ?? null;
  } else if (pointer) {
    action = pointer;
  } else if (pressed?.has?.("Enter") || pressed?.has?.("Space")) {
    action = focused;
  }
  return Object.freeze({ focused, focusedIndex, action });
}
