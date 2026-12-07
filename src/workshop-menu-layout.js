// Pure layout and touch-scroll maths for the My World (workshop) menus.
//
// The canvas menus used to derive the visible window from the focused row only,
// so a touch swipe first walked the focus marker down the static viewport and
// only then started moving the drawn rows. The masters' acceptance criteria are
// expressed on the *drawn* rows (index/y), so the window is now first class:
//   - keyboard / gamepad / wheel keep the historical focus-anchored window,
//   - touch drags move the window itself (`scrollStart`), which is what the
//     finger expects, and the focused row is only pushed when it would leave.
//
// Everything here is a pure function of the arguments so the tests can rebuild
// the exact rectangles that main.js draws and hit-tests.

export const VIEW_WIDTH = 1280;

const LIST_GEOMETRY = Object.freeze({
  touch: { step: 1, stride: 87, visible: 6, rowHeight: 82, top: 112 },
  desktop: { step: 1, stride: 53, visible: 9, rowHeight: 49, top: 112 }
});

const CATALOG_GEOMETRY = Object.freeze({
  columns: 2,
  controls: 4,
  controlHeight: Object.freeze({ touch: 82, desktop: 51 }),
  controlGap: Object.freeze({ touch: 5, desktop: 4 }),
  visible: Object.freeze({ touch: 6, desktop: 8 }),
  stride: 94,
  rowHeight: 86,
  top: 109,
  paneX: VIEW_WIDTH - 530,
  paneWidth: 500
});

const CHARACTER_GEOMETRY = Object.freeze({
  columns: 5,
  rows: 5,
  width: 90,
  gap: 8,
  stride: 85,
  height: Object.freeze({ touch: 82, desktop: 78 }),
  top: 122
});

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

function isGrid(panel) {
  return panel === "catalog" || panel === "characters";
}

function listGeometry(touch) {
  return touch ? LIST_GEOMETRY.touch : LIST_GEOMETRY.desktop;
}

/** Row pitch in view pixels for the touch drag threshold/residual arithmetic. */
export function menuScrollStride(panel, touch) {
  if (panel === "catalog") return CATALOG_GEOMETRY.stride;
  if (panel === "characters") return CHARACTER_GEOMETRY.stride;
  return listGeometry(touch).stride;
}

function catalogMaxStart(count, touch) {
  const visible = CATALOG_GEOMETRY.visible[touch ? "touch" : "desktop"];
  return Math.floor(Math.max(0, count - CATALOG_GEOMETRY.controls - visible + 1) / CATALOG_GEOMETRY.columns)
    * CATALOG_GEOMETRY.columns;
}

function characterMaxStart(count) {
  return Math.ceil(Math.max(0, count - CHARACTER_GEOMETRY.rows * CHARACTER_GEOMETRY.columns) / CHARACTER_GEOMETRY.columns)
    * CHARACTER_GEOMETRY.columns;
}

/**
 * Resolve the visible window.
 * `scrollStart` (an explicit touch-scroll position) wins over the focus anchoring
 * used by keyboard, gamepad and wheel input.
 */
export function menuWindow({ panel = null, focus = 0, count = 0, touch = false, scrollStart = null } = {}) {
  const total = Math.max(0, Number(count) || 0);
  const explicit = Number.isInteger(scrollStart) ? scrollStart : null;
  if (panel === "catalog") {
    const visible = CATALOG_GEOMETRY.visible[touch ? "touch" : "desktop"];
    const maxStart = catalogMaxStart(total, touch);
    const derived = Math.max(0, Math.floor((Math.max(0, focus - CATALOG_GEOMETRY.controls) - visible + CATALOG_GEOMETRY.columns)
      / CATALOG_GEOMETRY.columns) * CATALOG_GEOMETRY.columns);
    const start = explicit == null ? Math.min(maxStart, derived)
      : clamp(Math.floor(explicit / CATALOG_GEOMETRY.columns) * CATALOG_GEOMETRY.columns, 0, maxStart);
    return {
      kind: "catalog", start, maxStart, visible, step: CATALOG_GEOMETRY.columns,
      stride: CATALOG_GEOMETRY.stride, focusBase: CATALOG_GEOMETRY.controls, touch, count: total
    };
  }
  if (panel === "characters") {
    const visible = CHARACTER_GEOMETRY.rows * CHARACTER_GEOMETRY.columns;
    const maxStart = characterMaxStart(total);
    const derived = Math.max(0, Math.floor((focus - visible + CHARACTER_GEOMETRY.columns) / CHARACTER_GEOMETRY.columns)
      * CHARACTER_GEOMETRY.columns);
    const start = explicit == null ? Math.min(maxStart, derived)
      : clamp(Math.floor(explicit / CHARACTER_GEOMETRY.columns) * CHARACTER_GEOMETRY.columns, 0, maxStart);
    return {
      kind: "characters", start, maxStart, visible, step: CHARACTER_GEOMETRY.columns,
      stride: CHARACTER_GEOMETRY.stride, focusBase: 0, touch, count: total
    };
  }
  const geometry = listGeometry(touch);
  const visible = Math.min(geometry.visible, total);
  const maxStart = Math.max(0, total - geometry.visible);
  const derived = clamp(focus - visible + 1, 0, maxStart);
  const start = explicit == null ? derived : clamp(explicit, 0, maxStart);
  return {
    kind: "list", start, maxStart, visible, step: geometry.step,
    stride: geometry.stride, focusBase: 0, touch, count: total
  };
}

/**
 * Move the visible window by one row band in `direction` (+1 = towards later
 * items / content moves up, -1 = towards earlier items / content moves down).
 * The focused row is pushed only while it would leave the window, so the
 * selection and the viewport stay independently addressable.
 * Returns null when the window is already at that end (no inversion).
 */
export function applyMenuScroll({ panel = null, focus = 0, count = 0, touch = false, scrollStart = null, direction = 0 } = {}) {
  const step = Math.sign(direction);
  if (!step || !(Number(count) > 0)) return null;
  const window = menuWindow({ panel, focus, count, touch, scrollStart });
  const start = clamp(window.start + step * window.step, 0, window.maxStart);
  if (start === window.start) return null;
  let nextFocus = focus;
  if (panel === "catalog") {
    // The four control rows are pinned above the card grid; never remap them.
    if (focus >= window.focusBase) {
      nextFocus = clamp(focus, start + window.focusBase, start + window.focusBase + window.visible - 1);
    }
  } else {
    nextFocus = clamp(focus, start, start + window.visible - 1);
  }
  return { start, focus: nextFocus, moved: true, stride: window.stride, step: window.step, visible: window.visible };
}

// ---------------------------------------------------------------------------
// Input ownership of the drawn window.
//
// The menus share one pointer handler for touch, mouse, pen, the gamepad, the
// keyboard and the wheel, so the responsibility of each input is pinned here:
//   - touch: owns the drawn window (`scrollStart`) through `menuSwipeEvent`.
//     The first row step only needs the historical 30 view px, further steps
//     need one full row pitch, the residual survives events, a direction change
//     starts a fresh leg and the ends never invert.
//   - mouse / pen: keep the historical focus step (accumulate 30 view px, move
//     the focus by ±rowStep, reset the accumulator). The window follows the
//     focus again; the touch window is dropped.
//   - keyboard / gamepad / wheel: unchanged, they move the focus and the window
//     stays focus-anchored.
//   - god-mode camera/grab/brush/sticker gestures never take this path at all.
export const MENU_LEGACY_SCROLL_STEP = 30;
export const MENU_SWIPE_FIRST_STRIDE = 30;
export const MENU_SCROLL_INPUT_TOUCH = "touch";
export const MENU_SCROLL_INPUT_LEGACY = "legacy";
const MENU_SWIPE_MAX_STEPS = 64;

/** Which input owns a drag: touch scrolls the window, everything else keeps the legacy focus step. */
export function menuScrollInputMode(pointerType) {
  return pointerType === "touch" ? MENU_SCROLL_INPUT_TOUCH : MENU_SCROLL_INPUT_LEGACY;
}

/** Historical mouse/pen focus step: one card row of two, one character row of five, else one row. */
export function legacyMenuScrollStep(panel) {
  if (panel === "catalog") return CATALOG_GEOMETRY.columns;
  if (panel === "characters") return CHARACTER_GEOMETRY.columns;
  return 1;
}

/**
 * Historical mouse/pen scroll: accumulate the vertical travel and, once it
 * reaches 30 view px, move the focus by one row step and reset the accumulator.
 * The focus stays clamped to the list; the accumulator is still reset when the
 * focus cannot move further (the historical behavior).
 */
export function legacyMenuScroll({ panel = null, focus = 0, count = 0, offset = 0, deltaY = 0 } = {}) {
  const total = Math.max(0, Math.trunc(Number(count) || 0));
  const current = Number.isFinite(focus) ? focus : 0;
  let next = Number.isFinite(offset) ? offset : 0;
  if (!total) return { offset: next, focus: current, moved: false, count: total };
  next += Number.isFinite(deltaY) ? deltaY : 0;
  if (Math.abs(next) < MENU_LEGACY_SCROLL_STEP) return { offset: next, focus: current, moved: false, count: total };
  const step = legacyMenuScrollStep(panel);
  const direction = Math.sign(next);
  const target = clamp(current + direction * step, 0, total - 1);
  return { offset: 0, focus: target, moved: true, step, direction, count: total };
}

/** Distance the finger must travel for the next touch row step. */
export function menuSwipeThreshold({ panel = null, touch = false, steps = 0 } = {}) {
  const stride = menuScrollStride(panel, touch);
  return steps > 0 ? stride : Math.min(MENU_SWIPE_FIRST_STRIDE, stride);
}

/**
 * Apply one touch pointermove to the swipe accumulator.
 *
 * `previousY`/`y` are canvas view coordinates; a finger moving up the screen
 * (screenY decreasing) produces a positive travel that reveals later items.
 * Returns the new residual and leg step count, plus the new window when at least
 * one row moved. The residual is never discarded silently except at a list end
 * or on a direction change, where dropping it is what keeps a reversal from
 * spending the previous direction's leftover.
 */
export function menuSwipeEvent({
  panel = null, touch = false, count = 0, focus = 0, scrollStart = null,
  offset = 0, steps = 0, direction: lastDirection = 0,
  previousY = 0, y = 0, maxSteps = MENU_SWIPE_MAX_STEPS
} = {}) {
  const total = Math.max(0, Math.trunc(Number(count) || 0));
  const state = {
    count: total,
    focus: Number.isFinite(focus) ? focus : 0,
    start: Number.isInteger(scrollStart) ? scrollStart : null,
    offset: Number.isFinite(offset) ? offset : 0,
    steps: Math.max(0, Math.trunc(Number(steps) || 0)),
    direction: Number.isFinite(lastDirection) ? Math.sign(lastDirection) : 0,
    applied: 0,
    moved: false
  };
  const travel = Number(previousY) - Number(y);
  if (!total || !Number.isFinite(travel) || travel === 0) return state;
  const direction = Math.sign(travel);
  // A direction change starts a fresh leg: the leftover distance was travelled
  // towards the other direction, so it is not owed to the new one, and the first
  // step of the new leg is the cheap one again.
  if ((state.direction && state.direction !== direction) || (state.offset && Math.sign(state.offset) !== direction)) {
    state.offset = 0;
    state.steps = 0;
  }
  state.direction = direction;
  state.offset += travel;
  const limit = Number.isFinite(maxSteps) ? Math.max(1, Math.trunc(maxSteps)) : MENU_SWIPE_MAX_STEPS;
  let applied = 0;
  while (applied < limit) {
    const threshold = menuSwipeThreshold({ panel, touch, steps: state.steps });
    if (Math.abs(state.offset) < threshold) break;
    const result = applyMenuScroll({
      panel, focus: state.focus, count: total, touch, scrollStart: state.start, direction
    });
    if (!result) {
      // First/last row: drop the distance so the list neither reverses nor jumps
      // and turning the finger around moves immediately.
      state.offset = 0;
      state.steps = 0;
      break;
    }
    state.focus = result.focus;
    state.start = result.start;
    state.offset -= direction * threshold;
    state.steps += 1;
    applied += 1;
  }
  state.moved = applied > 0;
  state.applied = applied;
  return state;
}

/**
 * Whether a stored touch window still belongs to the current menu state. The
 * window is only valid for the same panel, content key, row count, focused row,
 * touch layout and while touch still owns the input; otherwise the drawing must
 * fall back to the historical focus-anchored window (`scrollStart: null`).
 */
export function menuScrollStillValid({
  scroll = null, panel = null, key = null, count = 0, focus = 0,
  mode = MENU_SCROLL_INPUT_TOUCH, touch = false
} = {}) {
  if (!scroll) return false;
  if (scroll.mode !== mode) return false;
  if (scroll.panel !== panel || scroll.key !== key) return false;
  if (scroll.count !== Math.max(0, Math.trunc(Number(count) || 0))) return false;
  if (scroll.focus !== focus) return false;
  if (scroll.touch !== Boolean(touch)) return false;
  return Number.isInteger(scroll.start);
}

/**
 * Whether `setWorkshopPanel` must drop the stored window. The panel identity or
 * the content key changing means the rows have a different meaning (catalog
 * category/sticker/palette, text label, character set, ...), so a same-count
 * window must never be reused for the new content.
 */
export function menuScrollNeedsReset({ previousPanel = null, previousKey = null, panel = null, key = null } = {}) {
  return previousPanel !== panel || previousKey !== key;
}

function listRects({ rows, focus, touch, scrollStart, top, side, stickerLeft }) {
  const geometry = listGeometry(touch);
  const window = menuWindow({ panel: null, focus, count: rows.length, touch, scrollStart });
  const width = side ? (touch ? 422 : 320) : 520;
  let left = side ? VIEW_WIDTH - width - 28 : (VIEW_WIDTH - width) / 2;
  if (side && stickerLeft) left = 28;
  const maximum = Math.min(geometry.visible, rows.length);
  const start = window.start;
  return rows.slice(start, start + maximum).map(([label, action, asset], offset) => ({
    label, action, asset, index: start + offset, x: left, y: top + offset * geometry.stride,
    w: width, h: geometry.rowHeight
  }));
}

function catalogRects({ rows, focus, touch, scrollStart, top }) {
  const touchKey = touch ? "touch" : "desktop";
  const controlHeight = CATALOG_GEOMETRY.controlHeight[touchKey];
  const controlGap = CATALOG_GEOMETRY.controlGap[touchKey];
  const visible = CATALOG_GEOMETRY.visible[touchKey];
  const columns = CATALOG_GEOMETRY.columns;
  const controlCount = CATALOG_GEOMETRY.controls;
  const width = (CATALOG_GEOMETRY.paneWidth - 9) / columns;
  const result = [];
  const add = (row, index, rect) => {
    if (!row) return;
    const [label, action, asset] = row;
    result.push({ label, action, asset, index, ...rect });
  };
  for (let index = 0; index < controlCount; index++) {
    add(rows[index], index, {
      x: CATALOG_GEOMETRY.paneX + index % columns * (width + 9),
      y: top + Math.floor(index / columns) * (controlHeight + controlGap),
      w: width, h: controlHeight
    });
  }
  const window = menuWindow({ panel: "catalog", focus, count: rows.length, touch, scrollStart });
  for (let i = 0; i < visible; i++) {
    add(rows[controlCount + window.start + i], controlCount + window.start + i, {
      x: CATALOG_GEOMETRY.paneX + i % columns * (width + 9),
      y: top + 2 * (controlHeight + controlGap) + 2 + Math.floor(i / columns) * CATALOG_GEOMETRY.stride,
      w: width, h: CATALOG_GEOMETRY.rowHeight, card: true
    });
  }
  return result;
}

function characterRects({ rows, focus, touch, scrollStart, top }) {
  const columns = CHARACTER_GEOMETRY.columns;
  const visible = CHARACTER_GEOMETRY.rows * columns;
  const width = CHARACTER_GEOMETRY.width;
  const gap = CHARACTER_GEOMETRY.gap;
  const height = CHARACTER_GEOMETRY.height[touch ? "touch" : "desktop"];
  const left = (VIEW_WIDTH - columns * (width + gap) + gap) / 2;
  const window = menuWindow({ panel: "characters", focus, count: rows.length, touch, scrollStart });
  return rows.slice(window.start, window.start + visible).map(([label, action], offset) => ({
    label, action, index: window.start + offset, x: left + offset % columns * (width + gap),
    y: top + Math.floor(offset / columns) * CHARACTER_GEOMETRY.stride, w: width, h: height,
    character: label.length === 1
  }));
}

/**
 * Build the exact rectangles main.js draws and hit-tests.
 * `top` is the panel's first-row y (base 112 / 109 / 122 before any reservation).
 */
export function menuRects({
  panel = null, rows = [], focus = 0, touch = false, scrollStart = null, top = null,
  side = false, stickerLeft = false
} = {}) {
  if (panel === "catalog") {
    return catalogRects({ rows, focus, touch, scrollStart, top: top ?? CATALOG_GEOMETRY.top });
  }
  if (panel === "characters") {
    return characterRects({ rows, focus, touch, scrollStart, top: top ?? CHARACTER_GEOMETRY.top });
  }
  return listRects({
    rows, focus, touch, scrollStart, top: top ?? LIST_GEOMETRY.desktop.top, side, stickerLeft
  });
}
