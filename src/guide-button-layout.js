// Pure placement maths for the DOM "player's guide" shortcut (#tutorial-mode-guide).
//
// The button is a DOM element layered over the 1280x720 canvas, but the canvas
// screens own their own layouts. On small/Android viewports the button's fixed
// CSS touch height covers a much larger part of the canvas, so a top-right fixed
// position covered real controls (settings tabs, the workshop HUD row, the music
// player back/tab row, ...). Placement is therefore resolved from the *measured*
// button box and the screen's actual interactive rectangles:
//   1. screens that can reserve room in their own layout (settings, workshop)
//      call `topInsetForReserve()` and keep their content below the button,
//   2. every other canvas screen supplies its interactive rectangles and takes
//      the first collision-free corner (`placeGuideButton`).
// No screen gets a blanket fixed margin: when there is nothing to avoid the box
// stays in the historical top-right slot (desktop geometry is byte-identical).

export const DEFAULT_GUIDE_GAP = 4;

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

function normalizeBox(box) {
  if (!box) return null;
  const x = Number(box.x) || 0;
  const y = Number(box.y) || 0;
  const w = Math.max(0, Number(box.w ?? box.width) || 0);
  const h = Math.max(0, Number(box.h ?? box.height) || 0);
  return { x, y, w, h, right: x + w, bottom: y + h };
}

/** Convert a CSS-pixel measurement of the button to 1280x720 view units. */
export function guideButtonViewSize({ width, height, shellWidth, shellHeight, viewWidth = 1280, viewHeight = 720 }) {
  const shellW = Number(shellWidth) || 0;
  const shellH = Number(shellHeight) || 0;
  if (!(shellW > 0 && shellH > 0)) return null;
  const w = Math.max(0, Number(width) || 0) * viewWidth / shellW;
  const h = Math.max(0, Number(height) || 0) * viewHeight / shellH;
  if (!(w > 0 && h > 0)) return null;
  return { w, h };
}

/**
 * The box the button would occupy in its natural (historically fixed) place:
 * top-right inside the safe area. Layout owners reserve against this box.
 */
export function guideButtonReserve({ view = { width: 1280, height: 720 }, size, safe = {} } = {}) {
  const box = normalizeBox(size);
  if (!box) return null;
  const left = Math.max(0, Number(safe.left) || 0);
  const right = Math.max(0, Number(safe.right) || 0);
  const top = Math.max(0, Number(safe.top) || 0);
  const width = Math.min(box.w, Math.max(1, view.width - left - right));
  const height = Math.min(box.h, Math.max(1, view.height - top));
  return { x: view.width - right - width, y: top, w: width, h: height };
}

export function rectsOverlap(a, b, gap = 0) {
  const left = normalizeBox(a);
  const right = normalizeBox(b);
  if (!left || !right) return false;
  return left.x < right.right + gap && right.x < left.right + gap
    && left.y < right.bottom + gap && right.y < left.bottom + gap;
}

/**
 * Determine whether a layout must be pushed down to keep clear of the reserved
 * guide box. Returns the minimum first-row y in view units (0 = no reservation).
 * Only layouts whose horizontal band actually intersects the reserved box are
 * affected, so e.g. the centred My World project list on a wide viewport keeps
 * its historical position.
 */
export function topInsetForReserve({ reserve, contentX = 0, contentWidth = null, view = { width: 1280 }, gap = DEFAULT_GUIDE_GAP } = {}) {
  const box = normalizeBox(reserve);
  if (!box) return 0;
  const left = Number(contentX) || 0;
  const right = contentWidth == null ? view.width : left + (Number(contentWidth) || 0);
  if (!(box.x < right && left < box.right)) return 0;
  return Math.round((box.bottom + gap) * 1000) / 1000;
}

function candidatePositions({ reserve, view, safe }) {
  const box = normalizeBox(reserve);
  if (!box) return [];
  const margin = {
    left: Math.max(0, Number(safe.left) || 0),
    right: Math.max(0, Number(safe.right) || 0),
    top: Math.max(0, Number(safe.top) || 0),
    bottom: Math.max(0, Number(safe.bottom) || 0)
  };
  const rightX = view.width - margin.right - box.w;
  const leftX = margin.left;
  const topY = margin.top;
  const bottomY = view.height - margin.bottom - box.h;
  return [
    { anchor: "top-right", x: rightX, y: topY },
    { anchor: "bottom-right", x: rightX, y: bottomY },
    { anchor: "top-left", x: leftX, y: topY },
    { anchor: "bottom-left", x: leftX, y: bottomY }
  ].map(rect => ({ ...rect, w: box.w, h: box.h }));
}

/**
 * Pick the first collision-free placement, preferring the historical top-right
 * corner and then the closest alternative. When every corner carries an
 * interactive rectangle (e.g. a full-screen list), slide along the right edge
 * just below the lowest blocker before giving up.
 */
export function placeGuideButton({ reserve, view = { width: 1280, height: 720 }, safe = {}, occupied = [], gap = DEFAULT_GUIDE_GAP } = {}) {
  const box = normalizeBox(reserve);
  if (!box) return null;
  const blockers = (occupied || []).map(normalizeBox).filter(Boolean);
  const candidates = candidatePositions({ reserve: box, view, safe });
  for (const candidate of candidates) {
    if (!blockers.some(blocker => rectsOverlap(candidate, blocker, gap))) {
      return { ...candidate, overlaps: [] };
    }
  }
  // Slide down the right edge below whatever shares the top-right band.
  const topRight = candidates[0];
  const bandBlockers = blockers.filter(blocker => rectsOverlap({
    x: topRight.x, y: 0, w: topRight.w, h: view.height
  }, blocker, gap));
  if (bandBlockers.length) {
    const lowest = Math.max(...bandBlockers.map(blocker => blocker.bottom));
    const slid = { ...topRight, y: clamp(lowest + gap, 0, Math.max(0, view.height - topRight.h)) };
    if (!blockers.some(blocker => rectsOverlap(slid, blocker, gap))) return { ...slid, overlaps: [] };
  }
  // Report the residual collisions so callers can log rather than silently cover UI.
  const overlaps = blockers
    .map(blocker => ({ blocker, candidate: candidates[0] }))
    .filter(({ blocker }) => rectsOverlap(candidates[0], blocker, gap))
    .map(({ blocker }) => blocker);
  void box;
  return { ...candidates[0], overlaps };
}

/** CSS px offsets for the resolved box relative to the canvas element. */
export function guideButtonCssPlacement({ placement, view = { width: 1280, height: 720 }, shellWidth, shellHeight }) {
  if (!placement) return null;
  const width = Number(shellWidth) || 0;
  const height = Number(shellHeight) || 0;
  if (!(width > 0 && height > 0)) return null;
  const anchorsRight = Math.abs(placement.x + placement.w / 2) >= view.width / 2;
  return {
    anchor: anchorsRight ? "right" : "left",
    top: placement.y / view.height * height,
    side: anchorsRight
      ? (view.width - (placement.x + placement.w)) / view.width * width
      : placement.x / view.width * width
  };
}
