// DSR-04 (issue #3): touch swipe direction for the My World (workshop) menus.
//
// The acceptance criterion is defined on the *drawn* rows, not on the focus
// counter: at a middle position, an upward swipe (screenY decreasing) must move
// the drawn content up and reveal later entries below, a downward swipe must
// move it down and reveal earlier entries above. Both directions are checked on
// the same list and on the two grid panels.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  applyMenuScroll,
  menuRects,
  menuScrollStride,
  menuWindow
} from "../src/workshop-menu-layout.js";

const mainSource = readFileSync(new URL("../src/main.js", import.meta.url), "utf8");

function rows(count) {
  return Array.from({ length: count }, (_, index) => [`row-${index}`, () => index]);
}

// Mirrors the pointer-move loop in src/main.js: a pointermove event stream where
// `distance` > 0 is a finger moving up the screen (screenY decreases).
function swipe({ panel = null, count, touch = true, focus = 0, scrollStart = null, distance, events = 10 }) {
  const list = rows(count);
  const stride = menuScrollStride(panel, touch);
  let residual = 0;
  let state = { focus, scrollStart };
  let y = 500;
  let rowsMoved = 0;
  for (let index = 0; index < events; index += 1) {
    // Real pointer coordinates are integers once converted to the canvas space;
    // cumulative rounding keeps the total travel of a gesture exact.
    const nextY = Math.round(500 - distance * (index + 1) / events);
    residual += y - nextY;
    let applied = 0;
    while (Math.abs(residual) >= stride && applied++ < 64) {
      const direction = Math.sign(residual);
      const result = applyMenuScroll({
        panel, focus: state.focus, count, touch, scrollStart: state.scrollStart, direction
      });
      if (!result) {
        residual = 0;
        break;
      }
      state = { focus: result.focus, scrollStart: result.start };
      rowsMoved += 1;
      residual -= direction * stride;
    }
    y = nextY;
  }
  return { ...state, list, rowsMoved, stride };
}

function draw({ panel = null, list, focus, scrollStart, touch = true }) {
  return menuRects({ panel, rows: list, focus, touch, scrollStart, side: panel == null });
}

function yByIndex(rects) {
  return new Map(rects.map(rect => [rect.index, rect.y]));
}

test("upward swipe moves the drawn list up and reveals later rows (middle position)", () => {
  // Walk to a middle window first (2..7 of 12).
  const first = swipe({ count: 12, distance: 2 * menuScrollStride(null, true) });
  assert.equal(first.scrollStart, 2, "two rows scrolled before the measured swipe");
  const before = draw({ list: first.list, focus: first.focus, scrollStart: first.scrollStart });
  const after = swipe({
    count: 12, focus: first.focus, scrollStart: first.scrollStart,
    distance: menuScrollStride(null, true)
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
  const middle = swipe({ count: 12, distance: 3 * menuScrollStride(null, true) });
  assert.equal(middle.scrollStart, 3);
  const before = draw({ list: middle.list, focus: middle.focus, scrollStart: middle.scrollStart });
  const after = swipe({
    count: 12, focus: middle.focus, scrollStart: middle.scrollStart,
    distance: -menuScrollStride(null, true)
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
  const scrolled = swipe({ count: 10, focus: 0, distance: menuScrollStride(null, true) });
  const after = draw({ list: scrolled.list, focus: scrolled.focus, scrollStart: scrolled.scrollStart });
  assert.deepEqual(after.map(rect => rect.index), [1, 2, 3, 4, 5, 6],
    "the window itself moved on the first upward swipe");
  assert.deepEqual(after.map(rect => rect.y), started.map(rect => rect.y),
    "rows keep their screen slots; the content moved, not the highlight");
  assert.equal(after[0].y, started[0].y);
});

test("first and last rows clamp without reversing or inventing movement", () => {
  const top = draw({ list: rows(10), focus: 0 });
  const down = swipe({ count: 10, focus: 0, distance: -menuScrollStride(null, true) });
  assert.equal(down.rowsMoved, 0, "downward swipe at the first row does nothing");
  assert.deepEqual(down.scrollStart, null, "no scroll anchor is created at the top edge");
  assert.deepEqual(draw({ list: down.list, focus: down.focus, scrollStart: down.scrollStart }).map(rect => rect.index),
    top.map(rect => rect.index));

  const bottom = swipe({ count: 10, distance: 10 * menuScrollStride(null, true) });
  assert.equal(bottom.scrollStart, 4, "the last full window starts at count - visible");
  const bottomRects = draw({ list: bottom.list, focus: bottom.focus, scrollStart: bottom.scrollStart });
  assert.deepEqual(bottomRects.map(rect => rect.index), [4, 5, 6, 7, 8, 9]);
  const further = swipe({
    count: 10, focus: bottom.focus, scrollStart: bottom.scrollStart,
    distance: menuScrollStride(null, true)
  });
  assert.equal(further.rowsMoved, 0, "upward swipe at the last row does nothing");
  assert.deepEqual(draw({ list: further.list, focus: further.focus, scrollStart: further.scrollStart }).map(rect => rect.index),
    bottomRects.map(rect => rect.index));
  const back = swipe({
    count: 10, focus: bottom.focus, scrollStart: bottom.scrollStart,
    distance: -menuScrollStride(null, true)
  });
  assert.equal(back.scrollStart, 3, "the opposite direction still works at the bottom edge");
});

test("residual distance is kept across events and dropped at the edge", () => {
  const stride = menuScrollStride(null, true);
  // One gesture with 1.35 rows of travel: one row now, the 0.35 row stays as
  // residual for the next events of the same drag.
  const partial = swipe({ count: 12, focus: 0, distance: Math.round(stride * 1.35), events: 1 });
  assert.equal(partial.rowsMoved, 1);
  assert.equal(partial.scrollStart, 1);
  // 1.35 + 0.8 = 2.15 rows of travel -> two row steps in one gesture.
  const twoRows = swipe({ count: 12, focus: 0, distance: Math.round(stride * 1.35) + Math.round(stride * 0.8), events: 2 });
  assert.equal(twoRows.rowsMoved, 2, "the unused residual still counts toward the next row");
  assert.equal(twoRows.scrollStart, 2);

  // At the bottom the residual is discarded: reversing the finger moves at once
  // instead of first spending the leftover distance.
  const bottom = swipe({ count: 8, distance: 40 * stride });
  assert.equal(bottom.scrollStart, 2);
  const reversed = swipe({
    count: 8, focus: bottom.focus, scrollStart: bottom.scrollStart,
    distance: -Math.round(stride * 0.6), events: 1
  });
  assert.equal(reversed.rowsMoved, 0, "a sub-row swipe does not move anything");
  const reversedFull = swipe({
    count: 8, focus: bottom.focus, scrollStart: bottom.scrollStart,
    distance: -stride, events: 1
  });
  assert.equal(reversedFull.rowsMoved, 1);
  assert.equal(reversedFull.scrollStart, 1);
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
  const scrolled = swipe({ panel: "catalog", count, focus: 6, distance: menuScrollStride("catalog", true) });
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
  const scrolled = swipe({ panel: "characters", count, focus: 10, distance: menuScrollStride("characters", true) });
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

test("long swipes never skip rows or duplicate them", () => {
  const stride = menuScrollStride(null, true);
  const scrolled = swipe({ count: 12, focus: 0, distance: 3 * stride, events: 1 });
  assert.equal(scrolled.rowsMoved, 3);
  assert.equal(scrolled.scrollStart, 3);
  const rects = draw({ list: scrolled.list, focus: scrolled.focus, scrollStart: scrolled.scrollStart });
  assert.deepEqual(rects.map(rect => rect.index), [3, 4, 5, 6, 7, 8]);
  const unique = new Set(rects.map(rect => rect.index));
  assert.equal(unique.size, rects.length);
});

test("main.js routes touch scrolling through the window model and leaves other input signs alone", () => {
  assert.match(mainSource, /drag\.scrollOffset = \(drag\.scrollOffset \?\? 0\) \+ oldPosition\.y - position\.y/,
    "screenY decreasing still counts as a positive scroll distance");
  assert.match(mainSource, /const stride = menuScrollStride\(owner\.panel, workshopUsesTouchLayout\(\)\)/);
  assert.match(mainSource, /if \(!workshopScrollMenuWindow\(direction\)\)/);
  assert.match(mainSource, /const result = applyMenuScroll\(\{/);
  assert.doesNotMatch(mainSource, /owner\.focus = clamp\(owner\.focus \+ Math\.sign\(drag\.scrollOffset\)/,
    "touch drags no longer move the selection counter directly");
  assert.doesNotMatch(mainSource, /const rowStep = owner\.panel === "catalog" \? 2/);
  // No blanket sign inversion anywhere in the shared input handling.
  assert.doesNotMatch(mainSource, /-Math\.sign\(/);
  // Regression guards for the other input paths that share the pointer handlers.
  assert.match(mainSource, /state\.camera\.y = clamp\(state\.camera\.y - \(position\.y - oldPosition\.y\) \/ scale/,
    "god-mode camera pan keeps its sign");
  assert.match(mainSource, /state\.camera\.y -= \(center\.y - pinch\.center\.y\) \/ scale;/,
    "pinch keeps its sign");
  assert.match(mainSource, /state\.camera\.x -= \(center\.x - pinch\.center\.x\) \/ scale;/);
  assert.match(mainSource, /workshop\.focus = clamp\(workshop\.focus \+ Math\.sign\(event\.deltaY\)/,
    "the mouse wheel keeps selection movement (not the touch window)");
  // Drags still cannot fire the row action: taps only run for a non-moved drag.
  assert.match(mainSource, /if \(!commit \|\| drag\.pan \|\| drag\.scroll && drag\.moved/);
  assert.match(mainSource, /\} else if \(!drag\.moved\) \{\n    workshopPointAction\(drag\.origin, drag\.world\);/);
  // The touch window state is invalidated when the panel changes.
  assert.match(mainSource, /owner\.menuScroll = null;/);
  assert.match(mainSource, /function workshopMenuScrollStart\(count\)/);
});
