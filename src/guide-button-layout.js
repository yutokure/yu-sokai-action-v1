// Pure placement maths for the DOM "player's guide" shortcut (#tutorial-mode-guide).
//
// The button is a DOM element layered over the 1280x720 canvas, but the canvas
// screens own their own layouts. On small/Android viewports the button's fixed
// CSS touch height covers a much larger part of the canvas, so a top-right fixed
// position covered real controls (settings tabs, the workshop HUD row, the music
// player back/tab row, ...). Placement is therefore resolved from the *measured*
// button box and the screen's actual interactive rectangles:
//   1. screens that can reserve room in their own layout (settings, workshop,
//      the music-effect heading) reserve the measured box and keep their content
//      clear of it,
//   2. every other canvas screen supplies its interactive rectangles and takes
//      the first collision-free slot (`placeGuideButton`).
// No screen gets a blanket fixed margin: when there is nothing to avoid the box
// stays in the historical top-right slot (desktop geometry is byte-identical).
//
// The solver is *complete* for the box/rectangle model: it first tries the four
// corners and a comfort gap, then every free axis-aligned slot derived from the
// blocker edges (with the gap), and finally the same search flush against the
// controls. It never reports `resolved: "free"` while overlapping.
//
// One rectangle contract (review #2 P2-02 A): every box that enters or leaves
// this module is normalized to `{ x, y, w, h, left, top, right, bottom }` where
// `left`/`top` are aliases of `x`/`y`. The previous implementation mixed this
// normalized family (`x`/`right`) with DOMRect-style `left`/`top` inside the
// candidate scan, so every blocker-edge candidate became NaN and was filtered
// out (only corners and view bounds were ever tried). Nothing here may read an
// un-normalized rectangle: the scan uses the normalized fields only.
//
// `planGuidePlacement()` below drives the whole finite placement policy: one
// search as drawn, one re-search after the screen vacates the reserved band
// (the existing `topInsetForReserve` contract), one icon-sized dock fallback,
// and a deterministic terminal state. The caller can therefore cache the plan
// per state key and never repeat the search every frame.

export const DEFAULT_GUIDE_GAP = 4;
/** The minimum Android touch target; the fallback dock never goes below it. */
export const GUIDE_MIN_TOUCH_CSS_PX = 44;
/** Upper bound on how often a plan may re-collect the screen layout. */
export const GUIDE_PLAN_MAX_LAYOUT_PASSES = 2;

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

/** The single rectangle contract used by every helper in this module. */
function normalizeBox(box) {
  if (!box) return null;
  const x = Number(box.x) || 0;
  const y = Number(box.y) || 0;
  const w = Math.max(0, Number(box.w ?? box.width) || 0);
  const h = Math.max(0, Number(box.h ?? box.height) || 0);
  return { x, y, w, h, left: x, top: y, right: x + w, bottom: y + h };
}

function normalizeBlockers(occupied) {
  return (occupied || []).map(normalizeBox).filter(blocker => blocker && blocker.w > 0 && blocker.h > 0);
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

function safeBounds(view, safe) {
  const left = Math.max(0, Number(safe.left) || 0);
  const right = Math.max(0, Number(safe.right) || 0);
  const top = Math.max(0, Number(safe.top) || 0);
  const bottom = Math.max(0, Number(safe.bottom) || 0);
  return { left, top, right: view.width - right, bottom: view.height - bottom };
}

function cornerCandidates({ box, view, bounds }) {
  const rightX = bounds.right - box.w;
  const leftX = bounds.left;
  const topY = bounds.top;
  const bottomY = bounds.bottom - box.h;
  return [
    { anchor: "top-right", x: rightX, y: topY },
    { anchor: "bottom-right", x: rightX, y: bottomY },
    { anchor: "top-left", x: leftX, y: topY },
    { anchor: "bottom-left", x: leftX, y: bottomY }
  ].map(rect => ({ ...rect, w: box.w, h: box.h }));
}

const EPSILON = 1e-6;
const uniqueSorted = values => [...new Set(values.filter(Number.isFinite).map(value => Math.round(value * 1000) / 1000))]
  .sort((a, b) => a - b);

/**
 * Every position where the box can start a free run, derived from the safe
 * bounds and the blocker edges. A free box can always be slid right until it
 * hits the right safe bound or a blocker's left edge, and up until it hits the
 * top safe bound or a blocker's bottom edge, so the product of these lines
 * contains a free slot whenever one exists.
 *
 * The blockers passed in are already normalized (`x`/`right`/`y`/`bottom`); the
 * normalized `left`/`top` aliases must not be mixed with the DOMRect family.
 */
function scanCandidates({ box, bounds, blockers, gap }) {
  const xs = uniqueSorted([
    bounds.right - box.w,
    bounds.left,
    ...blockers.map(blocker => blocker.x - box.w - gap),
    ...blockers.map(blocker => blocker.right + gap)
  ]).filter(x => x >= bounds.left - EPSILON && x + box.w <= bounds.right + EPSILON);
  const ys = uniqueSorted([
    bounds.top,
    ...blockers.map(blocker => blocker.bottom + gap),
    ...blockers.map(blocker => blocker.y - box.h - gap)
  ]).filter(y => y >= bounds.top - EPSILON && y + box.h <= bounds.bottom + EPSILON);
  // The historical corner is top-right: topmost row first, then rightmost.
  const result = [];
  for (const y of ys) for (const x of [...xs].sort((a, b) => b - a)) result.push({ x, y, w: box.w, h: box.h });
  return result;
}

function anchorFor(rect, view) {
  const horizontal = rect.x + rect.w / 2 >= view.width / 2 ? "right" : "left";
  const vertical = rect.y + rect.h / 2 >= view.height / 2 ? "bottom" : "top";
  return `${vertical}-${horizontal}`;
}

function cornersFree({ box, view, bounds, blockers, gap }) {
  const inside = rect => rect.x >= bounds.left - EPSILON && rect.y >= bounds.top - EPSILON
    && rect.x + rect.w <= bounds.right + EPSILON && rect.y + rect.h <= bounds.bottom + EPSILON;
  for (const candidate of cornerCandidates({ box, view, bounds })) {
    if (inside(candidate) && !blockers.some(blocker => rectsOverlap(candidate, blocker, gap))) return candidate;
  }
  return null;
}

function slotFree({ box, bounds, blockers, gap }) {
  for (const candidate of scanCandidates({ box, bounds, blockers, gap })) {
    if (!blockers.some(blocker => rectsOverlap(candidate, blocker, gap))) return candidate;
  }
  return null;
}

/**
 * Resolve the guide-button placement so that the button and the screen's controls
 * are both operable.
 *
 * Returns:
 *   - `{ anchor, x, y, w, h, overlaps: [], resolved: "free", flush }` when a
 *     collision-free slot exists (`flush` is true when it sits exactly against a
 *     control because the comfort gap could not be honoured),
 *   - `{ anchor, x, y, w, h, overlaps: [...], resolved: "reserve", reserveBox,
 *     reserveBand }` when no free rectangle of the button size exists at all.
 *     The placement is then the historical top-right slot and the caller must
 *     keep `reserveBand` clear (the existing topInset/reserve owners do that);
 *     the residual overlaps are reported, never hidden. `planGuidePlacement()`
 *     below is the finite policy that actually establishes that free band.
 */
export function placeGuideButton({ reserve, view = { width: 1280, height: 720 }, safe = {}, occupied = [], gap = DEFAULT_GUIDE_GAP } = {}) {
  const box = normalizeBox(reserve);
  if (!box) return null;
  const bounds = safeBounds(view, safe);
  const blockers = normalizeBlockers(occupied);
  // The four canonical corners are the preferred slots (historical top-right
  // first), then any free slot in the safe area. The comfort gap is tried first;
  // a flush (touching) placement is the last geometric option before reserving
  // the band for the owning layout.
  const gapValue = Math.max(0, Number(gap) || 0);
  for (const [tolerance, tier] of [
    [gapValue, "corners"], [0, "corners"], [gapValue, "slot"], [0, "slot"]
  ]) {
    const candidate = tier === "corners"
      ? cornersFree({ box, view, bounds, blockers, gap: tolerance })
      : slotFree({ box, bounds, blockers, gap: tolerance });
    if (!candidate) continue;
    const overlaps = blockers.filter(blocker => rectsOverlap(candidate, blocker, 0));
    if (overlaps.length) continue; // defensive: never claim a colliding slot is free
    return {
      anchor: anchorFor(candidate, view), x: candidate.x, y: candidate.y, w: candidate.w, h: candidate.h,
      overlaps: [], resolved: "free", flush: tolerance === 0 && gapValue > 0
    };
  }
  // No free rectangle exists: keep the historical slot and hand the owning layout
  // the band it must reserve; this is never reported as free.
  const topRight = cornerCandidates({ box, view, bounds })[0];
  const overlaps = blockers.filter(blocker => rectsOverlap(topRight, blocker, gapValue));
  const reserveBand = {
    x: bounds.left, y: bounds.top,
    w: Math.max(0, bounds.right - bounds.left),
    h: clamp(topRight.y + topRight.h + gapValue - bounds.top, 0, Math.max(0, bounds.bottom - bounds.top))
  };
  return {
    anchor: "top-right", x: topRight.x, y: topRight.y, w: topRight.w, h: topRight.h,
    overlaps, resolved: "reserve",
    reserveBox: { x: topRight.x, y: topRight.y, w: topRight.w, h: topRight.h }, reserveBand
  };
}

/**
 * Diagnostic view of the geometric candidates the solver considers. Tests pin
 * that every candidate coordinate is finite (review #2 P2-02 A: the blocker-edge
 * candidates used to become NaN because two rectangle families were mixed).
 */
export function guideCandidateSlots({ reserve, view = { width: 1280, height: 720 }, safe = {}, occupied = [], gap = DEFAULT_GUIDE_GAP } = {}) {
  const box = normalizeBox(reserve);
  if (!box) return { corners: [], slots: [] };
  const bounds = safeBounds(view, safe);
  const blockers = normalizeBlockers(occupied);
  return {
    corners: cornerCandidates({ box, view, bounds }).map(candidate => ({ ...candidate, tier: "corner" })),
    slots: scanCandidates({ box, bounds, blockers, gap: Math.max(0, Number(gap) || 0) })
      .map(candidate => ({ ...candidate, tier: "slot" }))
  };
}

/**
 * The icon-sized dock box in view units: a 44 CSS px square touch target scaled
 * like the measured button. The fallback never goes below the touch minimum.
 */
export function guideButtonDockSize({ shellWidth, shellHeight, viewWidth = 1280, viewHeight = 720, cssSize = GUIDE_MIN_TOUCH_CSS_PX } = {}) {
  const shellW = Number(shellWidth) || 0;
  const shellH = Number(shellHeight) || 0;
  if (!(shellW > 0 && shellH > 0)) return null;
  const side = Math.max(GUIDE_MIN_TOUCH_CSS_PX, Number(cssSize) || 0);
  return { w: side * viewWidth / shellW, h: side * viewHeight / shellH };
}

/**
 * Finite placement policy for the player's-guide shortcut (review #2 P2-02 B).
 *
 * `collectOccupied(reserved)` must return the *drawn / hit-tested* rectangles of
 * the screen for the two layout states: `false` = as drawn without the shared
 * reserve, `true` = after the screen vacated the reserved band through the same
 * `topInsetForReserve` contract that the settings header / My World HUD already
 * use. The caller must paint with exactly the rectangles it reported.
 *
 * Stages (each finite, no per-frame retry):
 *   1. search the screen as drawn;
 *   2. if there is no slot, re-collect the reserved layout and search again;
 *      the reserved layout is only used when every control stays on screen;
 *   3. if the reserved layout still has no slot, try the icon-sized dock box in
 *      any free gap (still >= 44 CSS px, so the shortcut stays touchable);
 *   4. otherwise settle on `terminal: "deferred"`: the caller must suppress the
 *      floating overlay for this state (the guide stays reachable through the
 *      existing alternate access) instead of drawing a colliding button or
 *      searching again every frame.
 *
 * Returns `null` only for an unusable reserve box.
 */
export function planGuidePlacement({
  reserve, view = { width: 1280, height: 720 }, safe = {}, gap = DEFAULT_GUIDE_GAP,
  dock = null, collectOccupied
} = {}) {
  const box = normalizeBox(reserve);
  if (!box) return null;
  const collect = typeof collectOccupied === "function" ? collectOccupied : () => [];
  const collectRects = reserved => {
    try {
      const rects = collect(reserved);
      return Array.isArray(rects) ? normalizeBlockers(rects) : [];
    } catch {
      // A placement helper must never break the frame; "nothing known" is safe.
      return [];
    }
  };
  const base = collectRects(false);
  const first = placeGuideButton({ reserve, view, safe, occupied: base, gap });
  if (!first) return null;
  if (first.resolved === "free") {
    return { placement: first, occupied: base, layout: "base", inset: false, dock: false, passes: 1, terminal: null };
  }
  const reserved = collectRects(true);
  const reservedUsable = reserved.every(rect => rect.x >= -EPSILON && rect.y >= -EPSILON
    && rect.x + rect.w <= view.width + EPSILON && rect.y + rect.h <= view.height + EPSILON);
  if (reservedUsable) {
    const second = placeGuideButton({ reserve, view, safe, occupied: reserved, gap });
    if (second?.resolved === "free") {
      return { placement: second, occupied: reserved, layout: "reserved", inset: true, dock: false, passes: 2, terminal: null };
    }
  }
  const dockBox = normalizeBox(dock);
  if (dockBox && dockBox.w > 0 && dockBox.h > 0) {
    // The dock is the documented common alternative: an icon-sized target in the
    // largest free gap, never below the 44 CSS px touch minimum.
    const placed = placeGuideButton({ reserve: dockBox, view, safe, occupied: reservedUsable ? reserved : base, gap });
    if (placed?.resolved === "free") {
      return {
        placement: placed, occupied: reservedUsable ? reserved : base,
        layout: reservedUsable ? "reserved" : "base", inset: reservedUsable, dock: true, passes: 2, terminal: null
      };
    }
  }
  return { placement: first, occupied: base, layout: "base", inset: false, dock: false, passes: 2, terminal: "deferred" };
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

// ---------------------------------------------------------------------------
// Screen-owned controls that are reported to the solver.
//
// Only hit-tested controls belong in the occupied set: decorative panel bands
// (the music player header/footer, the effect-page frame) are not tappable and
// must not push the shortcut out of an otherwise free corner. Keeping the
// extraction here lets the tests feed the real module layouts to the solver.

/** Hit-tested controls of the music player: control buttons, tabs, back, rows. */
export function musicPlayerGuideControls(layout) {
  if (!layout) return [];
  return [layout.controls, layout.tracks, layout.folders].flat().filter(Boolean)
    .map(rect => ({ ...rect, ...normalizeBox(rect) }));
}

/** Hit-tested controls of the music-effect pages: heading pair, pager, rows. */
export function musicEffectGuideControls(layout, heading, extra = []) {
  if (!layout) return [];
  return [heading?.apply, heading?.back, layout.previous, layout.next, layout.visible, extra]
    .flat().filter(Boolean).map(rect => ({ ...rect, ...normalizeBox(rect) }));
}

/**
 * The music-effect heading keeps APPLY and BACK in the top-right corner, which is
 * exactly where the guide shortcut sits. When the shortcut is on screen the pair
 * slides left as one block so both the shortcut and the heading buttons stay
 * tappable; the block keeps its row and its internal gap, never leaves the
 * screen and never collides with itself. Returns the historical rectangles when
 * they already clear the reserve (`shifted: false`).
 */
export function musicEffectHeadingControls({
  apply, back, reserve, gap = DEFAULT_GUIDE_GAP,
  view = { width: 1280, height: 720 }, safe = {}, leftLimit = 0
} = {}) {
  const applyBox = normalizeBox(apply);
  const backBox = normalizeBox(back);
  if (!applyBox || !backBox) return { apply, back, shifted: false };
  const reserveBox = normalizeBox(reserve);
  if (!reserveBox) return { apply, back, shifted: false };
  const pair = {
    x: Math.min(applyBox.x, backBox.x), y: Math.min(applyBox.y, backBox.y),
    w: Math.max(applyBox.right, backBox.right) - Math.min(applyBox.x, backBox.x),
    h: Math.max(applyBox.bottom, backBox.bottom) - Math.min(applyBox.y, backBox.y)
  };
  if (!rectsOverlap(pair, reserveBox, gap)) return { apply, back, shifted: false };
  const target = reserveBox.x - gap;
  const shift = Math.max(0, Math.round((backBox.right - target) * 1000) / 1000);
  if (!(shift > 0)) return { apply, back, shifted: false };
  const bounds = safeBounds(view, safe);
  const limit = Math.max(Number(leftLimit) || 0, bounds.left);
  if (applyBox.x - shift < limit - EPSILON) return { apply, back, shifted: false };
  if (backBox.x - shift < limit - EPSILON) return { apply, back, shifted: false };
  const shiftedApply = { ...apply, x: applyBox.x - shift };
  const shiftedBack = { ...back, x: backBox.x - shift };
  // Nothing may leave the view or overlap the sibling after the slide.
  if (shiftedBack.right > bounds.right + EPSILON) return { apply, back, shifted: false };
  if (rectsOverlap(shiftedApply, shiftedBack, 0)) return { apply, back, shifted: false };
  return { apply: shiftedApply, back: shiftedBack, shifted: true, shift };
}
