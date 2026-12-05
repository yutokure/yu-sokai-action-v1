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
