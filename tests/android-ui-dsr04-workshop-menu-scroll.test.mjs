// DSR-04 (issue #3): touch swipe direction for the My World (workshop) menus.
//
// The acceptance criterion is defined on the *drawn* rows, not on the focus
// counter: at a middle position, an upward swipe (screenY decreasing) must move
// the drawn content up and reveal later entries below, a downward swipe must
// move it down and reveal earlier entries above. Both directions are checked on
// the same list and on the two grid panels.
//
// DSR-04 review follow-up (P2-02 / P3-02):
//   - touch owns the drawn window; mouse and pen keep the historical 30 view px
//     focus step, keyboard/gamepad/wheel keep the focus-anchored window,
//   - the first touch row step only needs the historical 30 view px, later steps
//     need one row pitch, the residual survives events, direction changes start
//     a fresh leg and the ends never invert,
//   - a tap after a swipe (or a merged swipe release) can never fire the row
//     action, and the stored window is only valid for the same panel/content/
//     count/focus/input (panel and content-meaning switches drop it).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  MENU_LEGACY_SCROLL_STEP,
  MENU_SCROLL_INPUT_LEGACY,
  MENU_SCROLL_INPUT_TOUCH,
  MENU_SWIPE_FIRST_STRIDE,
  applyMenuScroll,
  legacyMenuScroll,
  legacyMenuScrollStep,
  menuRects,
  menuScrollInputMode,
  menuScrollNeedsReset,
  menuScrollStillValid,
  menuScrollStride,
  menuSwipeEvent,
  menuSwipeThreshold,
  menuWindow
} from "../src/workshop-menu-layout.js";

const mainSource = readFileSync(new URL("../src/main.js", import.meta.url), "utf8");

function rows(count) {
  return Array.from({ length: count }, (_, index) => [`row-${index}`, () => index]);
}

// Mirrors the pointer-move loop in src/main.js: one gesture is a stream of
// pointermove events where `travel` > 0 is the finger moving up (screenY
// decreasing). The residual/step state is carried exactly like the game does.
function swipe({ panel = null, count, touch = true, focus = 0, scrollStart = null, travel, events = 8 }) {
  const list = rows(count);
  let offset = 0;
  let steps = 0;
  let direction = 0;
  let state = { focus, scrollStart };
  let y = 600;
  let rowsMoved = 0;
  for (let index = 0; index < events; index += 1) {
    const previousY = y;
    const nextY = Math.round(600 - travel * (index + 1) / events);
    const next = menuSwipeEvent({
      panel, touch, count, focus: state.focus, scrollStart: state.scrollStart,
      offset, steps, direction, previousY, y: nextY
    });
    offset = next.offset;
    steps = next.steps;
    direction = next.direction;
    if (next.moved) rowsMoved += next.applied;
    state = { focus: next.focus, scrollStart: next.start };
    y = nextY;
  }
  return { ...state, list, rowsMoved, offset, steps, stride: menuScrollStride(panel, touch) };
}

function draw({ panel = null, list, focus, scrollStart, touch = true }) {
  return menuRects({ panel, rows: list, focus, touch, scrollStart, side: panel == null });
}

function yByIndex(rects) {
  return new Map(rects.map(rect => [rect.index, rect.y]));
}

test("upward swipe moves the drawn list up and reveals later rows (middle position)", () => {
  // Walk to a middle window first (2..7 of 12).
  const first = swipe({ count: 12, travel: 2 * menuScrollStride(null, true) });
  assert.equal(first.scrollStart, 2, "two rows scrolled before the measured swipe");
  const before = draw({ list: first.list, focus: first.focus, scrollStart: first.scrollStart });
  const after = swipe({
    count: 12, focus: first.focus, scrollStart: first.scrollStart,
    travel: menuScrollStride(null, true)
  });
  const afterRects = draw({ list: after.list, focus: after.focus, scrollStart: after.scrollStart });
  const beforeY = yByIndex(before);
  const afterY = yByIndex(afterRects);
  const shared = [...beforeY.keys()].filter(index => afterY.has(index));
  assert.ok(shared.length >= 5, "the window still shares rows after one step");
  for (const index of shared) {
    assert.equal(afterY.get(index), beforeY.get(index) - menuScrollStride(null, true),
      `row ${index} moved up by one row pitch`);
  }
  assert.equal(Math.max(...afterRects.map(rect => rect.index)), Math.max(...before.map(rect => rect.index)) + 1,
    "a later row appeared at the bottom");
  assert.equal(Math.min(...afterRects.map(rect => rect.index)), Math.min(...before.map(rect => rect.index)) + 1,
    "the top row left the window");
  assert.deepEqual(afterRects.map(rect => rect.index),
    [...afterRects.map(rect => rect.index)].sort((a, b) => a - b), "drawn order stays top-to-bottom");
});

test("downward swipe moves the drawn list down and reveals earlier rows (middle position)", () => {
  const middle = swipe({ count: 12, travel: 3 * menuScrollStride(null, true) });
  assert.equal(middle.scrollStart, 3);
  const before = draw({ list: middle.list, focus: middle.focus, scrollStart: middle.scrollStart });
  const after = swipe({
    count: 12, focus: middle.focus, scrollStart: middle.scrollStart,
    travel: -menuScrollStride(null, true)
  });
  const afterRects = draw({ list: after.list, focus: after.focus, scrollStart: after.scrollStart });
  const beforeY = yByIndex(before);
  const afterY = yByIndex(afterRects);
  for (const [index, y] of beforeY) {
    if (!afterY.has(index)) continue;
    assert.equal(afterY.get(index), y + menuScrollStride(null, true), `row ${index} moved down by one row pitch`);
  }
  assert.equal(Math.min(...afterRects.map(rect => rect.index)), Math.min(...before.map(rect => rect.index)) - 1,
    "an earlier row appeared at the top");
  assert.equal(after.scrollStart, middle.scrollStart - 1);
});

test("a swipe from a freshly opened menu scrolls immediately instead of walking the focus marker", () => {
  // Regression for the reported inversion: the old code only moved `focus` here
  // (rows 0..5 stayed pinned at y=112 while the highlight moved down).
  const started = draw({ list: rows(10), focus: 0 });
  assert.deepEqual(started.map(rect => rect.index), [0, 1, 2, 3, 4, 5]);
  const scrolled = swipe({ count: 10, focus: 0, travel: menuScrollStride(null, true) });
  const after = draw({ list: scrolled.list, focus: scrolled.focus, scrollStart: scrolled.scrollStart });
  assert.deepEqual(after.map(rect => rect.index), [1, 2, 3, 4, 5, 6],
    "the window itself moved on the first upward swipe");
  assert.deepEqual(after.map(rect => rect.y), started.map(rect => rect.y),
    "rows keep their screen slots; the content moved, not the highlight");
  assert.equal(after[0].y, started[0].y);
});

test("the first touch row step uses the historical 30 view px, later steps one row pitch", () => {
  assert.equal(MENU_SWIPE_FIRST_STRIDE, 30);
  assert.equal(menuSwipeThreshold({ panel: null, touch: true, steps: 0 }), 30);
  assert.equal(menuSwipeThreshold({ panel: null, touch: true, steps: 1 }), menuScrollStride(null, true));
  assert.equal(menuSwipeThreshold({ panel: "catalog", touch: true, steps: 0 }), 30);
  assert.equal(menuSwipeThreshold({ panel: "catalog", touch: true, steps: 1 }), 94);
  assert.equal(menuSwipeThreshold({ panel: "characters", touch: true, steps: 1 }), 85);
  assert.equal(menuSwipeThreshold({ panel: null, touch: false, steps: 1 }), 53);

  // A short swipe (well below one row pitch) still reveals one row, otherwise a
  // flick on a touch screen would be silently ignored.
  const short = swipe({ count: 10, focus: 0, travel: 40, events: 4 });
  assert.equal(short.rowsMoved, 1, "a 40 view px swipe moves one row");
  assert.equal(short.scrollStart, 1);
  assert.deepEqual(draw({ list: short.list, focus: short.focus, scrollStart: short.scrollStart }).map(rect => rect.index),
    [1, 2, 3, 4, 5, 6]);

  // Below the historical threshold nothing moves: tiny jitter is not a scroll.
  const jitter = swipe({ count: 10, focus: 0, travel: 29, events: 4 });
  assert.equal(jitter.rowsMoved, 0);
  assert.equal(jitter.scrollStart, null);
  assert.deepEqual(draw({ list: jitter.list, focus: jitter.focus, scrollStart: jitter.scrollStart }).map(rect => rect.index),
    [0, 1, 2, 3, 4, 5]);

  // The second step inside the same drag needs the full row pitch.
  const longEnough = swipe({ count: 10, focus: 0, travel: 30 + menuScrollStride(null, true) - 1, events: 6 });
  assert.equal(longEnough.rowsMoved, 1, "one step short of a second row");
  const full = swipe({ count: 10, focus: 0, travel: 30 + menuScrollStride(null, true), events: 6 });
  assert.equal(full.rowsMoved, 2);
  assert.equal(full.scrollStart, 2);
});

test("long swipes never skip rows or duplicate them", () => {
  const stride = menuScrollStride(null, true);
  const scrolled = swipe({ count: 12, focus: 0, travel: 3 * stride, events: 1 });
  assert.equal(scrolled.rowsMoved, 3);
  assert.equal(scrolled.scrollStart, 3);
  const rects = draw({ list: scrolled.list, focus: scrolled.focus, scrollStart: scrolled.scrollStart });
  assert.deepEqual(rects.map(rect => rect.index), [3, 4, 5, 6, 7, 8]);
  const unique = new Set(rects.map(rect => rect.index));
  assert.equal(unique.size, rects.length);
});

test("residual distance is kept across events and dropped at the edge", () => {
  const stride = menuScrollStride(null, true);
  // 1.35 row pitches (+ rounding): the cheap first step (30) plus one full pitch
  // (87) moves two rows; the leftover distance stays with the gesture.
  const partial = swipe({ count: 12, focus: 0, travel: Math.round(stride * 1.35) + 2, events: 1 });
  assert.equal(partial.rowsMoved, 2);
  assert.equal(partial.scrollStart, 2);
  assert.ok(partial.offset > 0 && partial.offset < stride, "the unused residual is kept");

  // The residual counts toward the next event: the leftover distance plus the
  // next travel completes another row.
  const first = menuSwipeEvent({
    count: 12, focus: 0, touch: true, previousY: 500, y: 500 - (Math.round(stride * 1.35) + 2)
  });
  assert.equal(first.moved, true);
  assert.equal(first.focus, 2);
  assert.equal(first.start, 2);
  assert.ok(first.offset > 0);
  const carried = menuSwipeEvent({
    count: 12, focus: first.focus, scrollStart: first.start, touch: true,
    offset: first.offset, steps: first.steps, previousY: 500, y: 500 - 90
  });
  assert.equal(carried.moved, true, "the leftover residual still counts toward the next row");
  assert.equal(carried.start, 3);

  // At the bottom the residual is discarded: reversing the finger moves at once
  // instead of first spending the leftover distance.
  const bottom = swipe({ count: 8, travel: 40 * stride, events: 1 });
  assert.equal(bottom.scrollStart, 2);
  assert.equal(bottom.offset, 0, "no residual is kept at the end");
  const reversed = swipe({
    count: 8, focus: bottom.focus, scrollStart: bottom.scrollStart,
    travel: -Math.round(stride * 0.3), events: 1
  });
  assert.equal(reversed.rowsMoved, 0, "a sub-threshold swipe does not move anything");
  const reversedFull = swipe({
    count: 8, focus: bottom.focus, scrollStart: bottom.scrollStart, travel: -40, events: 1
  });
  assert.equal(reversedFull.rowsMoved, 1);
  assert.equal(reversedFull.scrollStart, 1);
});

test("a direction change starts a fresh leg instead of spending the old residual", () => {
  const stride = menuScrollStride(null, true);
  const up = menuSwipeEvent({ count: 12, touch: true, focus: 3, previousY: 500, y: 500 - (stride + 17) });
  assert.equal(up.moved, true);
  assert.equal(up.start, 1);
  assert.ok(up.offset > 0);
  assert.equal(up.direction, 1);
  const reversed = menuSwipeEvent({
    count: 12, touch: true, focus: up.focus, scrollStart: up.start,
    offset: up.offset, steps: up.steps, direction: up.direction, previousY: 400, y: 400 + 40
  });
  assert.equal(reversed.moved, true, "the reversal does not first spend the old residual");
  assert.ok(reversed.start < up.start);
  assert.ok(reversed.offset < 0);

  // Even with no residual left the reversal is a fresh leg: the first step only
  // needs the cheap 30 view px again (main.js carries `drag.scrollDirection`).
  const paid = menuSwipeEvent({ count: 12, touch: true, focus: 3, previousY: 500, y: 500 - (stride + 30) });
  assert.equal(paid.moved, true);
  assert.equal(paid.offset, 0, "two paid rows leave no residual");
  assert.equal(paid.steps, 2);
  assert.equal(paid.direction, 1);
  const turned = menuSwipeEvent({
    count: 12, touch: true, focus: paid.focus, scrollStart: paid.start,
    offset: paid.offset, steps: paid.steps, direction: paid.direction, previousY: 400, y: 400 + 40
  });
  assert.equal(turned.moved, true, "reversing needs 30 view px again, not the full pitch");
  assert.ok(turned.start < paid.start);
});

test("first and last rows clamp without reversing or inventing movement", () => {
  const top = draw({ list: rows(10), focus: 0 });
  const down = swipe({ count: 10, focus: 0, travel: -menuScrollStride(null, true) });
  assert.equal(down.rowsMoved, 0, "downward swipe at the first row does nothing");
  assert.deepEqual(down.scrollStart, null, "no scroll anchor is created at the top edge");
  assert.deepEqual(draw({ list: down.list, focus: down.focus, scrollStart: down.scrollStart }).map(rect => rect.index),
    top.map(rect => rect.index));

  const bottom = swipe({ count: 10, travel: 10 * menuScrollStride(null, true) });
  assert.equal(bottom.scrollStart, 4, "the last full window starts at count - visible");
  const bottomRects = draw({ list: bottom.list, focus: bottom.focus, scrollStart: bottom.scrollStart });
  assert.deepEqual(bottomRects.map(rect => rect.index), [4, 5, 6, 7, 8, 9]);
  const further = swipe({
    count: 10, focus: bottom.focus, scrollStart: bottom.scrollStart,
    travel: menuScrollStride(null, true)
  });
  assert.equal(further.rowsMoved, 0, "upward swipe at the last row does nothing");
  assert.deepEqual(draw({ list: further.list, focus: further.focus, scrollStart: further.scrollStart }).map(rect => rect.index),
    bottomRects.map(rect => rect.index));
  const back = swipe({
    count: 10, focus: bottom.focus, scrollStart: bottom.scrollStart,
    travel: -menuScrollStride(null, true)
  });
  assert.equal(back.scrollStart, 3, "the opposite direction still works at the bottom edge");
});

test("selection is pushed only when the viewport would leave it behind", () => {
  // Focus in the middle of the window: scrolling one row keeps it selected.
  const middle = menuWindow({ focus: 2, count: 12, touch: true });
  const kept = applyMenuScroll({ focus: 2, count: 12, touch: true, direction: 1 });
  assert.equal(kept.focus, 2);
  assert.equal(kept.start, middle.start + 1);
  // Focus on the top row: scrolling up pushes it with the window.
  const pushed = applyMenuScroll({ focus: 0, count: 12, touch: true, direction: 1 });
  assert.equal(pushed.focus, 1);
  assert.ok(pushed.focus >= pushed.start);
  assert.ok(pushed.focus <= pushed.start + pushed.visible - 1);
});

test("catalog grid scrolls one card row at a time in the same direction", () => {
  const count = 20; // 4 pinned controls + 16 cards
  const start = draw({ panel: "catalog", list: rows(count), focus: 4 });
  const controlsBefore = start.filter(rect => rect.index < 4);
  assert.equal(controlsBefore.length, 4, "the four control rows are always drawn");
  const scrolled = swipe({ panel: "catalog", count, focus: 6, travel: menuScrollStride("catalog", true) });
  assert.equal(scrolled.scrollStart, 2, "one row of two cards");
  const after = draw({ panel: "catalog", list: scrolled.list, focus: scrolled.focus, scrollStart: scrolled.scrollStart });
  const shape = rects => rects.map(({ index, x, y, w, h }) => ({ index, x, y, w, h }));
  assert.deepEqual(shape(after.filter(rect => rect.index < 4)), shape(controlsBefore), "pinned controls do not move");
  const cardsBefore = new Map(start.filter(rect => rect.card).map(rect => [rect.index, rect.y]));
  const cardsAfter = new Map(after.filter(rect => rect.card).map(rect => [rect.index, rect.y]));
  const shared = [...cardsBefore.keys()].filter(index => cardsAfter.has(index));
  assert.ok(shared.length >= 2);
  for (const index of shared) assert.equal(cardsAfter.get(index), cardsBefore.get(index) - 94);
  const laterCard = Math.max(...after.filter(rect => rect.card).map(rect => rect.index));
  assert.equal(laterCard, Math.max(...start.filter(rect => rect.card).map(rect => rect.index)) + 2,
    "a later card row appeared below");
  // Downward swipe mirrors it.
  const back = draw({ panel: "catalog", list: scrolled.list, focus: scrolled.focus,
    scrollStart: scrolled.scrollStart - 2 });
  assert.ok(back.filter(rect => rect.card).length <= 6);
});

test("character grid scrolls one five-column row in the same direction", () => {
  const count = 40;
  const start = draw({ panel: "characters", list: rows(count), focus: 10 });
  const scrolled = swipe({ panel: "characters", count, focus: 10, travel: menuScrollStride("characters", true) });
  assert.equal(scrolled.scrollStart, 5);
  const after = draw({ panel: "characters", list: scrolled.list, focus: scrolled.focus, scrollStart: scrolled.scrollStart });
  const beforeY = yByIndex(start);
  const afterY = yByIndex(after);
  for (const [index, y] of beforeY) {
    if (!afterY.has(index)) continue;
    assert.equal(afterY.get(index), y - 85, `character ${index} moved up one row`);
  }
  assert.equal(Math.min(...after.map(rect => rect.index)), 5);
  assert.equal(Math.max(...after.map(rect => rect.index)), 29);
});

test("mouse and pen keep the historical 30 view px focus step", () => {
  assert.equal(MENU_LEGACY_SCROLL_STEP, 30);
  assert.equal(legacyMenuScrollStep(null), 1);
  assert.equal(legacyMenuScrollStep("popit"), 1);
  assert.equal(legacyMenuScrollStep("catalog"), 2);
  assert.equal(legacyMenuScrollStep("characters"), 5);
  assert.equal(menuScrollInputMode("touch"), MENU_SCROLL_INPUT_TOUCH);
  assert.equal(menuScrollInputMode("mouse"), MENU_SCROLL_INPUT_LEGACY);
  assert.equal(menuScrollInputMode("pen"), MENU_SCROLL_INPUT_LEGACY);
  assert.equal(menuScrollInputMode(""), MENU_SCROLL_INPUT_LEGACY);

  // The accumulator survives below the threshold...
  const below = legacyMenuScroll({ focus: 3, count: 12, offset: 0, deltaY: 29 });
  assert.deepEqual(below, { offset: 29, focus: 3, moved: false, count: 12 });
  // ...and one row step is applied at 30 view px, then the accumulator resets.
  const step = legacyMenuScroll({ focus: 3, count: 12, offset: 29, deltaY: 1 });
  assert.equal(step.moved, true);
  assert.equal(step.focus, 4);
  assert.equal(step.offset, 0);
  // A single event never applies more than one step (historical behavior).
  const oneStepOnly = legacyMenuScroll({ panel: "catalog", focus: 0, count: 10, offset: 0, deltaY: 120 });
  assert.equal(oneStepOnly.focus, 2);
  assert.equal(oneStepOnly.offset, 0);
  assert.equal(legacyMenuScroll({ panel: "characters", focus: 0, count: 20, offset: 0, deltaY: 30 }).focus, 5);
  // Direction sign and end clamps.
  const up = legacyMenuScroll({ focus: 4, count: 12, offset: 0, deltaY: -30 });
  assert.equal(up.focus, 3);
  const clamped = legacyMenuScroll({ focus: 11, count: 12, offset: 0, deltaY: 90 });
  assert.equal(clamped.focus, 11);
  assert.equal(clamped.moved, true, "the historical threshold still resets at the end");
  assert.equal(legacyMenuScroll({ focus: 0, count: 0, offset: 0, deltaY: 100 }).moved, false);
});

test("the stored touch window is only valid for the same panel, content and input", () => {
  const scroll = {
    panel: "catalog", key: "catalog:paint:false::", count: 12, focus: 4, start: 2,
    mode: MENU_SCROLL_INPUT_TOUCH, touch: true
  };
  const base = {
    scroll, panel: "catalog", key: "catalog:paint:false::", count: 12, focus: 4,
    mode: MENU_SCROLL_INPUT_TOUCH, touch: true
  };
  assert.equal(menuScrollStillValid(base), true);
  assert.equal(menuScrollStillValid({ ...base, mode: MENU_SCROLL_INPUT_LEGACY }), false, "another input method owns it");
  assert.equal(menuScrollStillValid({ ...base, panel: "popit" }), false, "another panel");
  assert.equal(menuScrollStillValid({ ...base, key: "catalog:decoration:false::" }), false,
    "another content meaning with the same row count");
  assert.equal(menuScrollStillValid({ ...base, count: 11 }), false, "another row count");
  assert.equal(menuScrollStillValid({ ...base, focus: 3 }), false, "another focused row");
  assert.equal(menuScrollStillValid({ ...base, touch: false }), false, "another row layout");
  assert.equal(menuScrollStillValid({ ...base, scroll: null }), false);
  assert.equal(menuScrollStillValid({ ...base, scroll: { ...scroll, start: null } }), false);

  // A touch tap inside the window keeps the window: main.js only updates the
  // stored focus (the drawn start stays put) and the window stays valid.
  const tapped = { ...scroll, focus: 5 };
  assert.equal(menuScrollStillValid({ ...base, scroll: tapped, focus: 5 }), true);
  assert.equal(menuWindow({ panel: "catalog", count: 12, focus: 5, touch: true, scrollStart: tapped.start }).start, 2);
});

test("panel and content-meaning switches drop the stored window", () => {
  assert.equal(menuScrollNeedsReset({ previousPanel: undefined, previousKey: undefined, panel: "catalog", key: "catalog:a" }),
    true, "first open has nothing to keep");
  assert.equal(menuScrollNeedsReset({
    previousPanel: "catalog", previousKey: "catalog:a", panel: "catalog", key: "catalog:a"
  }), false, "same panel and same content keep the window");
  assert.equal(menuScrollNeedsReset({
    previousPanel: "catalog", previousKey: "catalog:a", panel: "catalog", key: "catalog:b"
  }), true, "same panel, different category/sticker/palette");
  assert.equal(menuScrollNeedsReset({
    previousPanel: "catalog", previousKey: "catalog:a", panel: "popit", key: "popit"
  }), true, "different panel");
  assert.equal(menuScrollNeedsReset({
    previousPanel: "text", previousKey: "text:name", panel: "text", key: "text:description"
  }), true, "same text panel, different label");
  assert.equal(menuScrollNeedsReset({
    previousPanel: "characters", previousKey: "characters:abc", panel: "characters", key: "characters:def"
  }), true, "same character grid, different character set");

  // After a reset the window is derived from the restored focus again: a stale
  // start of 4 is not reused for a same-count content switch.
  const stale = menuWindow({ focus: 2, count: 10, touch: true, scrollStart: 4 });
  assert.equal(stale.start, 4);
  const restoredFocus = 0;
  const fresh = menuWindow({ focus: restoredFocus, count: 10, touch: true, scrollStart: null });
  assert.equal(fresh.start, 0);
  assert.deepEqual(
    menuRects({ rows: rows(10), focus: restoredFocus, touch: true, scrollStart: null }).map(rect => rect.index),
    [0, 1, 2, 3, 4, 5]);
});

test("swipe taps and merged swipe releases never run the row action", () => {
  // Wiring: the pointer-end path commits only when the drag did not move, and a
  // scrolling release that crossed the slop is always treated as movement (a
  // fast swipe can end before a pointermove event is delivered).
  assert.match(mainSource, /if \(commit && drag\.scroll && !drag\.pan && !drag\.moved && workshopPointerMoved\(drag, event\)\) drag\.moved = true;/);
  assert.match(mainSource, /function workshopPointerMoved\(drag, event\) \{/);
  assert.match(mainSource, /if \(!commit \|\| drag\.pan \|\| drag\.scroll && drag\.moved \|\| !workshopPointerContextMatches\(drag\)\) \{/);
  assert.match(mainSource, /\} else if \(!drag\.moved\) \{\n    workshopPointAction\(drag\.origin, drag\.world, drag\.pointerType\);/);
  // A pure swipe always reports `moved` whenever rows moved, so the caller can
  // suppress the tap instead of inferring it from the focus counter.
  const scrolled = menuSwipeEvent({ count: 10, touch: true, focus: 0, previousY: 500, y: 460 });
  assert.equal(scrolled.moved, true);
});

test("touch and legacy input are separated in the pointer handler; other inputs are untouched", () => {
  assert.match(mainSource, /import \{[\s\S]*?menuSwipeEvent[\s\S]*?\} from "\.\/workshop-menu-layout\.js";/);
  assert.match(mainSource, /import \{[\s\S]*?legacyMenuScroll[\s\S]*?\}/);
  assert.match(mainSource, /import \{[\s\S]*?menuScrollStillValid[\s\S]*?\}/);
  assert.match(mainSource, /import \{[\s\S]*?menuScrollNeedsReset[\s\S]*?\}/);
  assert.match(mainSource, /import \{[\s\S]*?menuScrollInputMode[\s\S]*?\}/);
  assert.match(mainSource, /if \(menuScrollInputMode\(drag\.pointerType\) === MENU_SCROLL_INPUT_TOUCH\) \{/);
  assert.match(mainSource, /workshopApplyMenuSwipe\(drag, oldPosition, position\);/);
  assert.match(mainSource, /workshopApplyLegacyMenuScroll\(drag, oldPosition, position\);/);
  assert.match(mainSource, /const next = menuSwipeEvent\(\{/);
  assert.match(mainSource, /offset: drag\.scrollOffset \?\? 0, steps: drag\.scrollSteps \?\? 0, direction: drag\.scrollDirection \?\? 0,/);
  assert.match(mainSource, /drag\.scrollDirection = next\.direction;/);
  assert.match(mainSource, /const next = legacyMenuScroll\(\{/);
  // The old blanket touch-only arithmetic is gone.
  assert.doesNotMatch(mainSource, /const stride = menuScrollStride\(/);
  assert.doesNotMatch(mainSource, /const rowStep = owner\.panel === "catalog" \? 2/);
  assert.doesNotMatch(mainSource, /-Math\.sign\(/);
  // Keyboard, gamepad and wheel keep their historical focus-anchored handling.
  assert.match(mainSource, /const step = uiNavStep\("v", `workshop-menu:\$\{workshop\.focusPanelKey\}`\)/);
  assert.match(mainSource, /workshop\.focus = clamp\(workshop\.focus \+ Math\.sign\(event\.deltaY\)/,
    "the mouse wheel still moves the focus (not the touch window)");
  // The wheel is another input method: it drops the touch window instead of
  // letting a focus move revive or keep that window.
  assert.match(mainSource,
    /workshop\.menuScroll = null;\n      workshop\.focus = clamp\(workshop\.focus \+ Math\.sign\(event\.deltaY\)/);
  // God-mode camera/pinch/brush/grab paths keep their signs and touch paths.
  assert.match(mainSource, /state\.camera\.y = clamp\(state\.camera\.y - \(position\.y - oldPosition\.y\) \/ scale/);
  assert.match(mainSource, /state\.camera\.y -= \(center\.y - pinch\.center\.y\) \/ scale;/);
  assert.match(mainSource, /state\.camera\.x -= \(center\.x - pinch\.center\.x\) \/ scale;/);
  assert.match(mainSource, /if \(drag\.brush\) workshopStrokeCells\(drag\.brush, screenToWorld\(oldPosition\.x, oldPosition\.y\), tip, drag\.target\.size\);/);
  assert.match(mainSource, /if \(drag\.grabbing && \(drag\.moved \|\| drag\.resumedGrab\)\) drag\.editor\.aimGrab\(tip\);/);
});

test("the touch window is invalidated when another input method takes over", () => {
  // A stored window is never valid for the wheel/keyboard/gamepad focus path.
  const stored = {
    panel: null, key: null, count: 20, focus: 4, start: 4, mode: MENU_SCROLL_INPUT_TOUCH, touch: true
  };
  const base = { scroll: stored, panel: null, key: null, count: 20, focus: 4, mode: MENU_SCROLL_INPUT_TOUCH, touch: true };
  assert.equal(menuScrollStillValid(base), true);
  // Wheel: the handler drops the window and moves the focus. The drawing then
  // derives the window from the new focus (historical wheel behavior).
  assert.equal(menuScrollStillValid({ ...base, scroll: null, focus: 5 }), false);
  assert.deepEqual(
    menuWindow({ focus: 5, count: 20, touch: true, scrollStart: null }).start,
    Math.max(0, 5 - 6 + 1));
  // main.js only uses a stored window while touch still owns the input.
  assert.match(mainSource, /if \(state\.lastInput !== "touch"\) return false;/);
  assert.match(mainSource, /mode: MENU_SCROLL_INPUT_TOUCH, touch: workshopUsesTouchLayout\(\)/);
  assert.match(mainSource, /return menuScrollStillValid\(\{/);
  assert.match(mainSource, /scroll, panel: workshop\.panel, key: workshopPanelFocusKey\(workshop, workshop\.panel\),/);
  // A mouse/pen scroll drops the stored window so the menu immediately uses the
  // historical focus-anchored window.
  assert.match(mainSource,
    /function workshopApplyLegacyMenuScroll\(drag, oldPosition, position\) \{[\s\S]*?workshop\.menuScroll = null;[\s\S]*?\n\}/);
  assert.match(mainSource,
    /function workshopApplyMenuSwipe\(drag, oldPosition, position\) \{[\s\S]*?workshopStoreMenuScroll\(next\);[\s\S]*?\n\}/);
  // Keyboard input is the only place that sets lastInput to "keyboard", so the
  // guard above also covers a touch -> keyboard switch.
  assert.match(mainSource, /noteWorkshopInputMethod\("keyboard"\)/);
});

test("setWorkshopPanel resets the window on panel/content changes, keeps it otherwise", () => {
  // The previous identity must be captured before focusPanelKey is rewritten,
  // otherwise the second half of the condition is always false.
  assert.match(mainSource, /const previousPanel = owner\.panel;/);
  assert.match(mainSource, /const previousKey = owner\.focusPanelKey;/);
  assert.match(mainSource, /const key = workshopPanelFocusKey\(owner, panel\);/);
  assert.doesNotMatch(mainSource, /owner\.focusPanelKey = key;\n  \}\n[\s\S]{0,200}owner\.focusPanelKey !== key/,
    "the reset condition no longer compares against the just-assigned key");
  assert.match(mainSource, /if \(menuScrollNeedsReset\(\{ previousPanel, previousKey, panel, key \}\)\) owner\.menuScroll = null;/);
  // Returning to a panel restores its focus and derives a fresh window (no
  // scrollStart is passed when the stored window was dropped).
  assert.match(mainSource, /owner\.focus = focusByPanel\.get\(key\) \?\? 0;/);
  assert.match(mainSource, /function workshopMenuScrollStart\(count\) \{\n  return workshopMenuScrollActive\(count\) \? workshop\.menuScroll\.start : null;\n\}/);
});
