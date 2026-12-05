// DSR-03 (issue #4): the player's-guide shortcut must not cover canvas controls.
//
// The overlay used to sit in a fixed top-right CSS slot. Its 44 CSS px touch
// target becomes ~88 view units on a 640x360 Android landscape viewport, which
// covered the settings tab row, the My World HUD row, the music player back tab
// and the MOD manager toolbar. These tests pin the policy that replaced it:
//   - all rectangles follow one normalized contract (`x/y/w/h` plus
//     `left/top/right/bottom` aliases); the blocker-edge scan must never produce
//     NaN (review #2 P2-02 A),
//   - screens that own their layout (settings, My World, music-effect heading)
//     reserve the measured box through their own layout,
//   - every other canvas screen reports only its *hit-tested* controls and the
//     solver returns a genuinely collision-free slot (corners, then the whole
//     safe area; a flush placement is the last geometric option),
//   - when no free rectangle exists, `planGuidePlacement` re-collects the screen
//     layout with the shared top-inset reserve applied, re-searches, and only
//     then falls back to the icon-sized dock / deterministic `deferred` state.
//     It never reports a collision as resolved and never repeats the search: the
//     caller caches one plan per state (review #2 P2-02 B).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  DEFAULT_GUIDE_GAP,
  GUIDE_MIN_TOUCH_CSS_PX,
  GUIDE_PLAN_MAX_LAYOUT_PASSES,
  guideButtonCssPlacement,
  guideButtonDockSize,
  guideButtonReserve,
  guideButtonViewSize,
  guideCandidateSlots,
  musicEffectGuideControls,
  musicEffectHeadingControls,
  musicPlayerGuideControls,
  placeGuideButton,
  planGuidePlacement,
  rectsOverlap,
  topInsetForReserve
} from "../src/guide-button-layout.js";
import { SETTINGS_PANEL, settingsLayout } from "../src/support-screen-layout.js";
import { hitMusicPlayer, musicPlayerLayout } from "../src/audio3/music-player-view.js";
import { effectMenuLayout } from "../src/audio3/music-effects-menu.js";
import { packageMenuButtons, packageListRects, packageMenuPointer } from "../src/editor3/package-menu.js";
import { menuRects } from "../src/workshop-menu-layout.js";

const mainSource = readFileSync(new URL("../src/main.js", import.meta.url), "utf8");
const stylesSource = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
const VIEW = { width: 1280, height: 720 };
const SHELL_DESKTOP = { width: 1280, height: 720 };
const SHELL_PHONE = { width: 640, height: 360 };
const SHELL_NARROW = { width: 480, height: 270 };
const BUTTON = { width: 120, height: 44 };       // "ガイド" at the clamped CSS size
const BUTTON_LONG = { width: 256, height: 44 };  // longest translation (40% cap)
// The music-effect heading pair is owned by main.js.
const MUSIC_EFFECT_APPLY = { x: 810, y: 30, w: 185, h: 54 };
const MUSIC_EFFECT_BACK = { x: 1015, y: 30, w: 170, h: 54 };
const MUSIC_EFFECT_GRAPH = { x: 105, y: 88, w: 1070, h: 210 }; // EQ band picker

function measure(value, size) {
  return String(value).length * size * 0.6;
}
const resolveTextSize = size => size;

function longCssFor(shell) {
  // styles.css caps the button at 40% of the shell width.
  return { width: Math.min(BUTTON_LONG.width, shell.width * 0.4), height: BUTTON_LONG.height };
}

function buttonSize({ css = BUTTON, shell = SHELL_PHONE } = {}) {
  return {
    ...guideButtonViewSize({
      width: css.width, height: css.height,
      shellWidth: shell.width, shellHeight: shell.height,
      viewWidth: VIEW.width, viewHeight: VIEW.height
    }),
    shell
  };
}

function reserveFor({ css = BUTTON, shell = SHELL_PHONE, safe = {} } = {}) {
  const size = buttonSize({ css, shell });
  return { size, reserve: guideButtonReserve({ view: VIEW, size, safe }) };
}

function settingsView({ headerReserve = 0, isSmartphone = false, page = 2, focus = 3, uiSize = "normal" } = {}) {
  const entries = Array.from({ length: 40 }, (_, index) => ({
    label: `setting-${index}`, displayValue: `value-${index}`, kind: "choice"
  }));
  return settingsLayout({
    page, focus, tabFocus: null, scrollStart: 0, isSmartphone, uiSize, headerReserve,
    entries, description: "description text", guide: "guide text",
    measure, resolveTextSize
  });
}

function place({ reserve, safe = {}, occupied = [] }) {
  return placeGuideButton({ reserve, view: VIEW, safe, occupied, gap: DEFAULT_GUIDE_GAP });
}

/** The icon-sized dock box (>= 44 CSS px) for a shell. */
function dockFor(shell) {
  return guideButtonDockSize({ shellWidth: shell.width, shellHeight: shell.height, viewWidth: VIEW.width, viewHeight: VIEW.height });
}

/** Run the finite placement policy with a screen-specific layout collector. */
function plan({ reserve, safe = {}, shell = SHELL_PHONE, collectOccupied }) {
  return planGuidePlacement({
    reserve, view: VIEW, safe, gap: DEFAULT_GUIDE_GAP, dock: dockFor(shell), collectOccupied
  });
}

function assertNoCollision(placement, rects, label) {
  for (const rect of rects) {
    assert.equal(rectsOverlap(placement, rect, 0), false, `${label}: overlaps ${JSON.stringify(rect)}`);
  }
}

// Landscape Android phones are the reported environment: 640x360 CSS shell.
const phone = reserveFor();
const desktop = reserveFor({ shell: SHELL_DESKTOP });
const phoneNotched = reserveFor({ safe: { top: 48 } }); // 24 CSS px safe-area at 0.5 scale
const phoneLong = reserveFor({ css: BUTTON_LONG });
// 480x270 CSS with a translated label and a 27 CSS px notch: the MOD manager has
// no free full-size slot before the shared reserve (see the plan tests).
const narrowNotched = reserveFor({ css: { width: 160, height: 44 }, shell: SHELL_NARROW, safe: { top: 72 } });

// ---------------------------------------------------------------- music player

function musicPlayerControls({ shell = SHELL_PHONE, inset = 0, scale = 1 } = {}) {
  const layout = musicPlayerLayout({
    page: "library",
    tracks: Array.from({ length: 12 }, (_, index) => ({ id: index, name: `track-${index}` })),
    folders: [{ id: 0, name: "folder" }],
    trackIndex: 2, folderIndex: 0, showFolders: false,
    // main.js uses the large layout below 900 CSS px ("state.isCoarse || innerWidth < 900").
    large: shell.width <= SHELL_PHONE.width, scale, topInset: inset
  });
  return { layout, controls: musicPlayerGuideControls(layout) };
}

// -------------------------------------------------------------- music effects

const EFFECT_ROWS = Array.from({ length: 16 }, (_, index) => ({ id: `row-${index}`, label: `row-${index}` }));

function musicEffectPage({ page = "music-eq", shell = SHELL_PHONE, reserve = phone.reserve, safe = {} } = {}) {
  const layout = effectMenuLayout(page, EFFECT_ROWS, 3, shell.height);
  const heading = musicEffectHeadingControls({
    apply: MUSIC_EFFECT_APPLY, back: MUSIC_EFFECT_BACK,
    reserve, gap: DEFAULT_GUIDE_GAP, view: VIEW, safe, leftLimit: 55
  });
  const graph = page === "music-eq" ? [MUSIC_EFFECT_GRAPH] : [];
  return { layout, heading, controls: musicEffectGuideControls(layout, heading, graph) };
}

// -------------------------------------------------------------------- package

function packageControls(sandbox, { inset = 0, count = 12 } = {}) {
  const record = { enabled: true, source: "bundled", key: "fixture" };
  const shift = sandbox ? 0 : -130; // TITLE_MENU_OFFSET
  const packages = Array.from({ length: count }, (_, index) => ({ key: `p-${index}` }));
  return [
    ...packageMenuButtons(record, sandbox, inset).map(button => ({ ...button, x: button.x + shift })),
    ...packageListRects(packages.length, 2, inset).map(row => ({ ...row, x: row.x + shift }))
  ];
}

function packageInset({ reserve, sandbox = true } = {}) {
  const contentX = sandbox ? 285 : 285 - 130; // Sandbox and title MOD manager panels
  return topInsetForReserve({ reserve, contentX, contentWidth: 970, view: VIEW, gap: DEFAULT_GUIDE_GAP });
}

// -------------------------------------------------------------------- detail

function detailControls() {
  return [
    ...["types", "blockdim", "generate", "bookmarks"].map((id, index) => ({ id, x: 94 + index * 169, y: 108, w: 159, h: 38 })),
    { x: 1030, y: 108, w: 150, h: 38 },
    { x: 665, y: 138, w: 470, h: 38 },
    { x: 690, y: 460, w: 222, h: 44 },
    { x: 924, y: 460, w: 216, h: 44 },
    { x: 130, y: 528, w: 275, h: 48 },
    { x: 425, y: 528, w: 205, h: 48 }
  ];
}

// --------------------------------------------------------- player menus / title

function playerMenuControls({ inset = 0, rows = 6 } = {}) {
  const columns = rows > 6 ? 2 : 1;
  const perColumn = Math.ceil(rows / columns);
  const width = columns > 1 ? 528 : 840;
  const x = columns > 1 ? 104 : 220;
  const baseTop = 166;
  const maxTop = Math.max(baseTop, VIEW.height - 8 - 60 - Math.max(0, perColumn - 1) * 73);
  const top = Math.max(baseTop, Math.min(inset, maxTop));
  return Array.from({ length: columns }, (_, column) => Array.from({ length: perColumn }, (_, row) => ({
    x: x + column * (width + 16), y: top + row * 73, w: width, h: 60
  }))).flat();
}

// -------------------------------------------------------------------- workshop

function workshopControls({ reserve, safe = {}, inset = null } = {}) {
  const resolved = inset ?? topInsetForReserve({ reserve, contentX: 16, contentWidth: VIEW.width - 32, view: VIEW });
  const hudTop = Math.max(57, resolved);
  const hud = Array.from({ length: 8 }, (_, index) => ({ x: 16 + index * 162, y: hudTop, w: 156, h: 84 }));
  return [
    ...hud,
    { x: 22, y: VIEW.height - 91, w: 170, h: 82 },   // back
    { x: VIEW.width - 268, y: VIEW.height - 91, w: 235, h: 82 } // finish
  ];
}

// --------------------------------------------------------- player menus / title

function assertFreeAndOnScreen(placement, occupied, label) {
  assert.equal(placement.resolved, "free", `${label}: placement resolved`);
  assert.equal(placement.overlaps.length, 0, `${label}: no residual overlaps`);
  for (const rect of occupied) {
    assert.equal(rectsOverlap(placement, rect, 0), false, `${label}: overlaps ${JSON.stringify(rect)}`);
  }
  assert.ok(placement.x >= 0 && placement.y >= 0, `${label}: on screen (left/top)`);
  assert.ok(placement.x + placement.w <= VIEW.width && placement.y + placement.h <= VIEW.height,
    `${label}: on screen (right/bottom)`);
}

// ---------------------------------------------------------------------- tests

test("the measured CSS box becomes view units and the reserve is the historical slot", () => {
  assert.deepEqual(guideButtonViewSize({
    width: 120, height: 44, shellWidth: 640, shellHeight: 360, viewWidth: 1280, viewHeight: 720
  }), { w: 240, h: 88 });
  assert.deepEqual(desktop.reserve, { x: 1160, y: 0, w: 120, h: 44 });
  assert.deepEqual(phone.reserve, { x: 1040, y: 0, w: 240, h: 88 });
  assert.deepEqual(phoneNotched.reserve, { x: 1040, y: 48, w: 240, h: 88 });
  // No occupied rectangles -> no extra offset: no blanket fixed margin.
  assert.deepEqual(place({ reserve: desktop.reserve }), {
    anchor: "top-right", x: 1160, y: 0, w: 120, h: 44, overlaps: [], resolved: "free", flush: false
  });
  assert.deepEqual(place({ reserve: phone.reserve }), {
    anchor: "top-right", x: 1040, y: 0, w: 240, h: 88, overlaps: [], resolved: "free", flush: false
  });
});

test("settings reserves the measured box: desktop is byte-identical, phones move the tab row", () => {
  const baseline = settingsView({ headerReserve: 0 });
  assert.equal(baseline.tabs[0].y, 79);
  // Desktop: 0 + 44 + 4 = 48 < 79 -> the reservation is a no-op.
  const desktopInset = topInsetForReserve({ reserve: desktop.reserve, contentX: SETTINGS_PANEL.x, contentWidth: SETTINGS_PANEL.w, view: VIEW });
  assert.equal(desktopInset, 48);
  const desktopView = settingsView({ headerReserve: desktopInset });
  assert.deepEqual(desktopView.tabs.map(tab => tab.y), baseline.tabs.map(tab => tab.y));
  assert.deepEqual(desktopView.rows.map(row => row.y), baseline.rows.map(row => row.y));
  // Phone: the tab row starts below the reserved box and nothing overlaps it.
  const phoneInset = topInsetForReserve({ reserve: phone.reserve, contentX: SETTINGS_PANEL.x, contentWidth: SETTINGS_PANEL.w, view: VIEW });
  assert.equal(phoneInset, 92);
  const phoneView = settingsView({ headerReserve: phoneInset, isSmartphone: true });
  assert.equal(phoneView.tabs[0].y, 92);
  for (const rect of [...phoneView.tabs, ...phoneView.rows, phoneView.returnButton, phoneView.previous, phoneView.next]) {
    if (!rect) continue;
    assert.equal(rectsOverlap(rect, phone.reserve), false, "no settings control sits under the guide box");
  }
  assert.ok(phoneView.rows.some(row => row.id === phoneView.focus), "the focused row stays visible");
  assert.ok(phoneView.rows.at(-1).y + phoneView.rows.at(-1).h <= phoneView.description.y,
    "rows stay above the description");
});

test("settings keeps a short viewport usable with a notched safe area", () => {
  const inset = topInsetForReserve({
    reserve: phoneNotched.reserve, contentX: SETTINGS_PANEL.x, contentWidth: SETTINGS_PANEL.w, view: VIEW
  });
  assert.equal(inset, 140);
  const view = settingsView({ headerReserve: inset, isSmartphone: true });
  assert.equal(view.tabs[0].y, 140);
  assert.ok(view.rows.length >= 1, "at least one setting row remains visible");
  assert.ok(view.rows.some(row => row.id === view.focus), "the focused row is still drawn");
  for (const rect of [...view.tabs, ...view.rows]) {
    assert.equal(rectsOverlap(rect, phoneNotched.reserve), false);
  }
  assert.ok(view.rows.at(-1).y + view.rows.at(-1).h <= view.description.y);
});

test("a narrow shell with a long label and a notched safe area still keeps the buttons operable", () => {
  const narrow = reserveFor({ css: longCssFor(SHELL_NARROW), shell: SHELL_NARROW, safe: { top: 40 } });
  const settingsInset = topInsetForReserve({
    reserve: narrow.reserve, contentX: SETTINGS_PANEL.x, contentWidth: SETTINGS_PANEL.w, view: VIEW
  });
  const view = settingsView({ headerReserve: settingsInset, isSmartphone: true });
  assert.equal(view.tabs[0].y, settingsInset);
  assert.equal(settingsInset, Math.round((narrow.reserve.y + narrow.reserve.h + DEFAULT_GUIDE_GAP) * 1000) / 1000);
  for (const rect of [...view.tabs, ...view.rows, view.returnButton]) {
    assert.equal(rectsOverlap(rect, narrow.reserve), false, "no control under the guide box");
  }
  assert.ok(view.returnButton.y + view.returnButton.h <= SETTINGS_PANEL.y + SETTINGS_PANEL.h,
    "the return button stays inside the panel");
  assert.ok(view.rows.some(row => row.id === view.focus), "the focused row is drawn");
  assert.ok(view.rows.at(-1).y + view.rows.at(-1).h <= view.description.y, "rows clamped above the description");
  // The My World HUD and its own bottom controls stay on screen as well.
  const occupied = workshopControls({ reserve: narrow.reserve });
  const placement = place({ reserve: narrow.reserve, safe: { top: 40 }, occupied });
  assertFreeAndOnScreen(placement, occupied, "narrow workshop");
  for (const rect of occupied) assert.ok(rect.y >= 0 && rect.y + rect.h <= VIEW.height, "workshop control on screen");
});

test("My World reserves the HUD row; desktop keeps its geometry", () => {
  const hud = { x: 16, y: 57, w: VIEW.width - 32, h: 84 }; // My World HUD row
  const panel = { x: 830, y: 112, w: 422, h: 534 };          // side popit panel
  const desktopHud = topInsetForReserve({ reserve: desktop.reserve, contentX: hud.x, contentWidth: hud.w, view: VIEW });
  assert.equal(Math.max(57, desktopHud), 57, "desktop HUD row does not move");
  const desktopPanel = topInsetForReserve({ reserve: desktop.reserve, contentX: panel.x, contentWidth: panel.w, view: VIEW });
  assert.equal(Math.max(112, desktopPanel), 112, "desktop popit panel does not move");
  const phoneHud = topInsetForReserve({ reserve: phone.reserve, contentX: hud.x, contentWidth: hud.w, view: VIEW });
  assert.equal(phoneHud, 92);
  assert.equal(rectsOverlap({ ...hud, y: Math.max(57, phoneHud) }, phone.reserve), false);
  const phonePanel = topInsetForReserve({ reserve: phone.reserve, contentX: panel.x, contentWidth: panel.w, view: VIEW });
  assert.equal(Math.max(112, phonePanel), 112, "the panel already starts below the box");
  assert.equal(rectsOverlap({ ...panel, y: 112 }, phone.reserve), false);
  const notchPanel = topInsetForReserve({ reserve: phoneNotched.reserve, contentX: panel.x, contentWidth: panel.w, view: VIEW });
  assert.equal(Math.max(112, notchPanel), 140, "notched phones push the side panel below the box");
  assert.equal(rectsOverlap({ ...panel, y: 140 }, phoneNotched.reserve), false);
});

test("a long translation only reserves the centred project list when it actually overlaps", () => {
  const list = { x: 380, w: 520 }; // My World project list (centred)
  assert.equal(topInsetForReserve({ reserve: desktop.reserve, contentX: list.x, contentWidth: list.w, view: VIEW }), 0);
  assert.equal(topInsetForReserve({ reserve: phone.reserve, contentX: list.x, contentWidth: list.w, view: VIEW }), 0,
    "the short Japanese label stays clear of the centred list");
  assert.equal(phoneLong.reserve.x, 768);
  assert.equal(topInsetForReserve({ reserve: phoneLong.reserve, contentX: list.x, contentWidth: list.w, view: VIEW }), 92,
    "a wide translated label forces the reservation");
});

test("collision solver prefers the historical corner, then finds any free slot", () => {
  const occupied = [
    { x: 900, y: 0, w: 380, h: 120 },     // blocks top-right
    { x: 900, y: 600, w: 380, h: 120 }    // blocks bottom-right
  ];
  const placed = place({ reserve: phone.reserve, occupied });
  assert.equal(placed.anchor, "top-left");
  assert.equal(placed.overlaps.length, 0);
  for (const blocker of occupied) assert.equal(rectsOverlap(placed, blocker), false);

  const threeBlocked = place({
    reserve: phone.reserve,
    occupied: [...occupied, { x: 0, y: 0, w: 400, h: 150 }]
  });
  assert.equal(threeBlocked.anchor, "bottom-left");
  assert.equal(threeBlocked.overlaps.length, 0);

  // Every corner is blocked by a full-width band, but the box still fits below
  // it: the solver must search the safe area instead of reporting top-right.
  const band = { x: 0, y: 0, w: VIEW.width, h: 140 };
  const corners = [{ x: 1000, y: 600, w: 280, h: 120 }, { x: 0, y: 600, w: 280, h: 120 }];
  const slid = place({ reserve: phone.reserve, occupied: [band, ...corners] });
  assert.equal(slid.resolved, "free");
  assert.ok(slid.y >= band.h + DEFAULT_GUIDE_GAP, "the box slid below the blocked band");
  for (const blocker of [band, ...corners]) assert.equal(rectsOverlap(slid, blocker), false);

  // A music-effect-like screen (heading pair, graph, rows, pager) leaves no
  // corner with the comfort gap but does leave a flush top-left slot.
  const effectLike = [
    { x: 810, y: 30, w: 185, h: 54 }, { x: 1015, y: 30, w: 170, h: 54 },
    { x: 105, y: 88, w: 1070, h: 210 }, { x: 105, y: 341, w: 1070, h: 230 },
    { x: 105, y: 575, w: 235, h: 62 }, { x: 940, y: 575, w: 235, h: 62 }
  ];
  const flush = place({ reserve: phone.reserve, occupied: effectLike });
  assert.equal(flush.resolved, "free");
  assert.equal(flush.flush, true, "the comfort gap had to be dropped");
  for (const blocker of effectLike) assert.equal(rectsOverlap(flush, blocker, 0), false);
});

test("the solver never claims a free placement while overlapping, and reports the reserved band otherwise", () => {
  // Nothing is ever claimed to be free when it is not.
  const full = place({ reserve: phone.reserve, occupied: [{ x: 0, y: 0, w: VIEW.width, h: VIEW.height }] });
  assert.equal(full.resolved, "reserve");
  assert.ok(full.overlaps.length >= 1, "residual overlaps are reported, not hidden");
  assert.ok(full.x >= 0 && full.y >= 0 && full.x + full.w <= VIEW.width && full.y + full.h <= VIEW.height);
  assert.ok(full.reserveBand.h > 0, "the band the owner layout must reserve is returned");
  assert.deepEqual(full.reserveBox, { ...phone.reserve }, "the historical slot is the reserved box");
  assert.ok(full.reserveBand.y <= full.y && full.reserveBand.h >= full.h, "the band covers the button height");

  // Deterministic pseudo-random blocker sets: free means genuinely free.
  let seed = 0x2f6e2b1;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
  for (let round = 0; round < 60; round += 1) {
    const occupied = Array.from({ length: 1 + Math.floor(random() * 8) }, () => ({
      x: Math.floor(random() * 1200),
      y: Math.floor(random() * 660),
      w: 40 + Math.floor(random() * 500),
      h: 30 + Math.floor(random() * 240)
    }));
    const placement = place({ reserve: phone.reserve, occupied });
    assert.ok(placement.x >= 0 && placement.y >= 0);
    assert.ok(placement.x + placement.w <= VIEW.width && placement.y + placement.h <= VIEW.height);
    if (placement.resolved === "free") {
      for (const rect of occupied) assert.equal(rectsOverlap(placement, rect, 0), false);
      assert.equal(placement.overlaps.length, 0);
    } else {
      assert.ok(placement.overlaps.length >= 1, "an unresolved placement carries its overlaps");
    }
  }
});

test("the reserved band is the band the layout owners already keep clear", () => {
  // The reserve branch is only reachable when the screen leaves no free rectangle
  // at all (a synthetic full-screen blocker). Its handshake is the existing
  // reserve mechanism: the band it reports is exactly what `topInsetForReserve`
  // hands to the owning layout, and a reserve-aware owner renders below it.
  const natural = phoneNotched.reserve;
  const tiled = [
    { x: 0, y: 0, w: VIEW.width, h: 140 },
    { x: 0, y: 140, w: VIEW.width, h: 460 },
    { x: 0, y: 600, w: VIEW.width, h: 120 }
  ];
  const blocked = place({ reserve: natural, safe: { top: 48 }, occupied: tiled });
  assert.equal(blocked.resolved, "reserve");
  assert.ok(blocked.reserveBand.h >= natural.h, "the band covers the reserved box");
  assert.deepEqual(blocked.reserveBox, natural, "the reserved box is the historical slot");

  // The owner (settings) uses the same box: content starts below the band and no
  // control sits under the reserved box, so the top-right slot can be reclaimed.
  const inset = topInsetForReserve({ reserve: blocked.reserveBox, contentX: SETTINGS_PANEL.x, contentWidth: SETTINGS_PANEL.w, view: VIEW });
  assert.equal(inset, natural.y + natural.h + DEFAULT_GUIDE_GAP);
  const view = settingsView({ headerReserve: inset, isSmartphone: true });
  const controls = [...view.tabs, ...view.rows, view.returnButton, view.previous, view.next].filter(Boolean);
  for (const rect of controls) assert.equal(rectsOverlap(rect, natural), false, "the owner stayed out of the reserved box");
  assert.ok(controls.every(rect => rect.y + rect.h <= VIEW.height), "the owner did not leave the screen");
  const reclaim = place({ reserve: natural, occupied: controls });
  assert.equal(reclaim.resolved, "free");
  assert.equal(reclaim.anchor, "top-right");
  for (const rect of controls) assert.equal(rectsOverlap(reclaim, rect, 0), false);
});

test("music-effect pages give the shared corner to the shortcut by sliding the heading pair", () => {
  for (const shell of [SHELL_PHONE, SHELL_NARROW, SHELL_DESKTOP]) {
    for (const css of [BUTTON, { width: Math.min(BUTTON_LONG.width, shell.width * 0.4), height: 44 }]) {
      for (const safe of [{}, { top: 40 }]) {
        const { reserve } = reserveFor({ css, shell, safe });
        for (const page of ["music-eq", "music-deesser", "music-loudness"]) {
          const { heading, controls } = musicEffectPage({ page, shell, reserve, safe });
          assert.equal(heading.shifted, true, `${page}: the heading pair slid clear of the shortcut`);
          // The shifted pair stays clear of the reserved corner, on screen and
          // ordered exactly like the historical pair.
          assert.equal(rectsOverlap(heading.apply, reserve, DEFAULT_GUIDE_GAP), false);
          assert.equal(rectsOverlap(heading.back, reserve, DEFAULT_GUIDE_GAP), false);
          assert.ok(heading.back.x > heading.apply.x + heading.apply.w, "the pair order is preserved");
          assert.ok(heading.apply.x >= 55 && heading.back.x + heading.back.w <= VIEW.width, "the pair stays inside the screen");
          const placement = place({ reserve, safe, occupied: controls });
          assertFreeAndOnScreen(placement, controls, `${page} ${shell.width} ${css.width}`);
          // On the normal phone/desktop shells the historical corner is usable
          // again. On an extremely narrow shell the (much taller) button may not
          // physically fit above the EQ graph; both stay operable at another
          // collision-free slot.
          if (shell !== SHELL_NARROW && !(shell === SHELL_PHONE && safe.top)) {
            assert.equal(placement.anchor, "top-right", "the historical slot is usable again");
          }
        }
      }
    }
  }
});

test("music-effect heading keeps the historical geometry when the shortcut is absent or clear", () => {
  const absent = musicEffectHeadingControls({
    apply: MUSIC_EFFECT_APPLY, back: MUSIC_EFFECT_BACK, reserve: null, gap: DEFAULT_GUIDE_GAP, view: VIEW, leftLimit: 55
  });
  assert.equal(absent.shifted, false);
  assert.deepEqual(absent.apply, MUSIC_EFFECT_APPLY);
  assert.deepEqual(absent.back, MUSIC_EFFECT_BACK);
  // A reserve box on the opposite side does not move the pair.
  const clear = musicEffectHeadingControls({
    apply: MUSIC_EFFECT_APPLY, back: MUSIC_EFFECT_BACK,
    reserve: { x: 0, y: 0, w: 120, h: 44 }, gap: DEFAULT_GUIDE_GAP, view: VIEW, leftLimit: 55
  });
  assert.equal(clear.shifted, false);
  assert.deepEqual(clear.apply, MUSIC_EFFECT_APPLY);
  assert.deepEqual(clear.back, MUSIC_EFFECT_BACK);
  // A reserve that cannot be honoured without leaving the screen keeps the
  // historical geometry and hands the problem back to the solver.
  const impossible = musicEffectHeadingControls({
    apply: { x: 100, y: 30, w: 150, h: 54 }, back: { x: 260, y: 30, w: 150, h: 54 },
    reserve: { x: 1040, y: 0, w: 240, h: 88 }, gap: DEFAULT_GUIDE_GAP, view: VIEW, leftLimit: 55
  });
  assert.equal(impossible.shifted, false);
});

test("music player reports only its hit-tested controls, not decorative bands", () => {
  const { layout, controls } = musicPlayerControls();
  // The old implementation reported the whole header/footer bands, which pushed
  // the shortcut out of free space it could actually use.
  for (const band of [layout.header, layout.nowPlaying, layout.footer]) {
    assert.equal(controls.some(rect => rect.x === band.x && rect.y === band.y && rect.w === band.w && rect.h === band.h), false,
      "decorative band is not reported as a control");
  }
  assert.ok(controls.some(rect => rect.id === "back"), "the back tab is reported");
  assert.ok(controls.some(rect => rect.id === "files"), "the library controls are reported");
  assert.ok(controls.some(rect => rect.index != null && rect.x === layout.list.x), "the track rows are reported");
  const placement = place({ reserve: phone.reserve, occupied: controls });
  assertFreeAndOnScreen(placement, controls, "music-player phone");
  assert.equal(placement.anchor, "bottom-right", "the free bottom-right corner is used");
  const desktopPlacement = place({ reserve: desktop.reserve, occupied: controls });
  assertFreeAndOnScreen(desktopPlacement, controls, "music-player desktop");
});

test("every guide-eligible screen resolves to a collision-free placement", () => {
  const screens = {
    settings: () => {
      const inset = topInsetForReserve({ reserve: phone.reserve, contentX: SETTINGS_PANEL.x, contentWidth: SETTINGS_PANEL.w, view: VIEW });
      const view = settingsView({ headerReserve: inset, isSmartphone: true });
      return [view.tabs, view.rows, [view.returnButton], [view.previous, view.next]].flat().filter(Boolean);
    },
    "music-player": () => musicPlayerControls().controls,
    "music-eq": () => musicEffectPage({ page: "music-eq" }).controls,
    "music-deesser": () => musicEffectPage({ page: "music-deesser" }).controls,
    "music-loudness": () => musicEffectPage({ page: "music-loudness" }).controls,
    detail: detailControls,
    "mod-manager": () => packageControls(false),
    sandbox: () => packageControls(true),
    "player-menu": playerMenuControls,
    workshop: () => workshopControls({ reserve: phone.reserve })
  };
  for (const [name, build] of Object.entries(screens)) {
    for (const [label, reserve, safe] of [
      ["phone", phone.reserve, {}],
      ["phone-notched", phoneNotched.reserve, { top: 48 }],
      ["phone-long", phoneLong.reserve, {}]
    ]) {
      const occupied = name === "settings"
        ? (() => {
          const inset = topInsetForReserve({ reserve, contentX: SETTINGS_PANEL.x, contentWidth: SETTINGS_PANEL.w, view: VIEW });
          const view = settingsView({ headerReserve: inset, isSmartphone: true });
          return [view.tabs, view.rows, [view.returnButton], [view.previous, view.next]].flat().filter(Boolean);
        })()
        : build();
      assertFreeAndOnScreen(place({ reserve, safe, occupied }), occupied, `${name} ${label}`);
    }
  }
});

test("safe-area insets and CSS conversion are respected", () => {
  const safe = { top: 20, right: 30, bottom: 16, left: 12 };
  const { reserve } = reserveFor({ safe });
  assert.deepEqual(reserve, { x: 1040 - 30, y: 20, w: 240, h: 88 });
  const placed = place({ reserve, safe, occupied: [{ x: 900, y: 0, w: 380, h: 120 }] });
  assert.ok(placed.x >= safe.left && placed.y >= safe.top);
  assert.ok(placed.x + placed.w <= VIEW.width - safe.right);
  assert.ok(placed.y + placed.h <= VIEW.height - safe.bottom);
  const css = guideButtonCssPlacement({ placement: placed, view: VIEW, shellWidth: 640, shellHeight: 360 });
  assert.equal(css.anchor, placed.x + placed.w / 2 >= VIEW.width / 2 ? "right" : "left");
  assert.equal(css.top, placed.y / 720 * 360);
  const expectedSide = css.anchor === "right"
    ? (VIEW.width - (placed.x + placed.w)) / VIEW.width * 640
    : placed.x / VIEW.width * 640;
  assert.equal(css.side, expectedSide);
  // An impossible reserve box larger than the view is clamped, never negative.
  const oversized = guideButtonReserve({ view: VIEW, size: { w: 2000, h: 900 }, safe: { top: 40, right: 20 } });
  assert.ok(oversized.x >= 0 && oversized.w <= VIEW.width);
  assert.ok(oversized.y >= 40 && oversized.y + oversized.h <= VIEW.height + 1);
});

test("main.js wires measurement, per-screen reservation and the finite plan", () => {
  assert.match(mainSource, /import \{[\s\S]*?guideButtonReserve[\s\S]*?\} from "\.\/guide-button-layout\.js";/);
  assert.match(mainSource, /import \{[\s\S]*?musicEffectGuideControls[\s\S]*?\} from "\.\/guide-button-layout\.js";/);
  assert.match(mainSource, /import \{[\s\S]*?musicEffectHeadingControls[\s\S]*?\} from "\.\/guide-button-layout\.js";/);
  assert.match(mainSource, /import \{[\s\S]*?musicPlayerGuideControls[\s\S]*?\} from "\.\/guide-button-layout\.js";/);
  assert.match(mainSource, /import \{[\s\S]*?planGuidePlacement[\s\S]*?\} from "\.\/guide-button-layout\.js";/);
  assert.match(mainSource, /import \{[\s\S]*?guideButtonDockSize[\s\S]*?\} from "\.\/guide-button-layout\.js";/);
  assert.match(mainSource, /function modeGuideCanvasGeometry\(\)/);
  assert.match(mainSource, /const reserve = guideButtonReserve\(\{ view: MODE_GUIDE_VIEW, size, safe: size\.safe \}\)/);
  assert.match(mainSource, /const plan = planGuidePlacement\(\{/);
  assert.match(mainSource, /collectOccupied: reserved => collectModeGuideOccupiedRects\(reserved\)/);
  assert.match(mainSource, /guideButtonCssPlacement\(\{/);
  assert.match(mainSource, /function modeGuideLayoutInset\(contentX, contentWidth\)/);
  assert.match(mainSource, /headerReserve: modeGuideLayoutInset\(SETTINGS_PANEL\.x, SETTINGS_PANEL\.w\)/);
  assert.match(mainSource, /y: Math\.max\(57, hudTop\)/);
  assert.match(mainSource, /y: Math\.max\(98, hudTop\)/);
  assert.match(mainSource, /top: guideTopForWorkshopMenu\("catalog"\)/);
  assert.match(mainSource, /top: guideTopForWorkshopMenu\("characters"\)/);
  assert.match(mainSource, /function modeGuideOccupiedRects\(\)/);
  // The shared fallback reserve uses the same topInsetForReserve contract as the
  // owning layouts and is consumed by the remaining canvas screens.
  assert.match(mainSource, /function modeGuideReserveInset\(contentX, contentWidth\)/);
  assert.match(mainSource, /const engaged = modeGuideFallbackOverride \?\? modeGuideFallbackReserve;/);
  assert.match(mainSource, /topInset: modeGuideReserveInset\(65, 1150\)/);
  assert.match(mainSource, /function packageGuideInset\(\)/);
  assert.match(mainSource, /Math\.min\(modeGuideReserveInset\(x, contentWidth\), maxTop\)/);
  assert.match(mainSource, /packageMenuControls\(packages\[menu\.modManagerIndex\], state\.screen === "sandbox", inset\)/);
  // Screens report only hit-tested controls; the effect heading pair participates
  // in the screen-owned reservation.
  assert.match(mainSource, /if \(state\.screen === "music-player"\) return musicPlayerGuideControls\(currentMusicPlayerLayout\(\)\);/);
  assert.match(mainSource, /return musicEffectGuideControls\(musicEffectLayout\(\), musicEffectHeading\(\), graph\);/);
  assert.match(mainSource, /const graph = state\.screen === "music-eq" \? \[MUSIC_EFFECT_GRAPH\] : \[\];/);
  assert.match(mainSource, /const heading = musicEffectHeading\(\);/);
  assert.match(mainSource, /musicEffectHeadingShift = isMusicEffectPage\(state\.screen\)/);
  assert.match(mainSource, /musicEffectHeadingControls\(\{/);
  assert.match(mainSource, /musicEffectHeadingShift = null;/);
  // The plan is applied honestly and cached per state: a resolved placement is
  // never re-searched every frame, and no result is faked as free.
  assert.match(mainSource, /modeGuidePlacementResolved = true;/);
  assert.match(mainSource, /modeGuideFallbackReserve = Boolean\(plan\.inset\);/);
  assert.match(mainSource, /applyModeGuidePlacement\(plan\.placement, size, plan\);/);
  assert.match(mainSource, /if \(modeGuidePlacementResolved && modeGuidePlan && stateKey === modeGuidePlacementKey/);
  assert.doesNotMatch(mainSource, /modeGuidePlacementResolved = placement\?\.resolved === "free"/);
  assert.doesNotMatch(mainSource, /if \(key === modeGuidePlacementKey && modeGuidePlacementResolved\) return;/);
  assert.match(mainSource, /modeGuideButton\.dataset\.guidePlacement = plan\?\.dock \? "dock" : placement\.flush \? "flush" : "free";/);
  // The documented fallback chain: a dock with the 44 CSS px touch minimum, then
  // a deterministic deferred terminal instead of a colliding overlay.
  assert.match(mainSource, /function setModeGuideDock\(dock\)/);
  assert.match(mainSource, /modeGuideButton\.style\.width = "44px";/);
  assert.match(mainSource, /modeGuideButton\.style\.minHeight = "44px";/);
  assert.match(mainSource, /if \(plan\?\.terminal === "deferred"\)/);
  assert.match(mainSource, /modeGuideButton\.dataset\.guidePlacement = "deferred";/);
  // Draw and hit testing use the same rectangle functions after the reserve.
  assert.ok((mainSource.match(/playerMenuRects\(/g) || []).length >= 3, "player menu draw + hit both use playerMenuRects");
  assert.match(mainSource, /const view = currentSettingsView\(\);[\s\S]*?pauseHitRect\(view\.tabs/);
  assert.match(mainSource, /packageMenuPointer\(packages, menu\.modManagerIndex, sandbox,[\s\S]*?packageGuideInset\(\)\);/);
  assert.match(mainSource, /const topInset = packageGuideInset\(\);[\s\S]*?packageMenuControls\(selected, sandbox, topInset\)/);
  assert.match(mainSource, /packageListRects\(snapshot\.packages\.length, menu\.modManagerIndex, topInset\)/);
  assert.match(mainSource, /const layout = currentMusicPlayerLayout\(\);[\s\S]*?hitMusicPlayer\(layout, input\.pointerX, input\.pointerY\)/);
  // Screen transitions / resizes reset the placement key, the fallback reserve
  // and the cached plan. The key itself is built from the per-screen dependency
  // table (review #3 P2-01; see android-ui-dsr03-guide-layout-cache.test.mjs).
  assert.match(mainSource, /function modeGuideStateKey\(\) \{/);
  assert.match(mainSource, /guidePlanStateKey\(\{ screen: state\.screen, kind, values: modeGuideLayoutValues\(kind\) \}\)/);
  assert.match(mainSource, /function modeGuideLayoutKind\(\) \{/);
  assert.match(mainSource, /function modeGuideLayoutValues\(kind\) \{/);
  assert.match(mainSource, /function clearModeGuidePlacement\(\) \{[\s\S]*?resetModeGuidePlan\(\);/);
  assert.match(mainSource, /function resetModeGuidePlan\(\) \{[\s\S]*?modeGuideFallbackReserve = false;/);
  assert.match(mainSource, /addEventListener\("resize", resetModeGuideGeometry\)/);
  assert.match(mainSource, /addEventListener\("orientationchange", resetModeGuideGeometry\)/);
  assert.match(mainSource, /globalThis\.visualViewport\?\.addEventListener\?\.\("resize", resetModeGuideGeometry\)/);
  // No z-index hack and no removal of the shortcut.
  assert.doesNotMatch(mainSource, /modeGuideButton\.style\.zIndex/);
  assert.match(mainSource, /canvas\.after\(modeGuideButton\)/);
  assert.match(mainSource, /modeGuideButton\.hidden = !available/);
  // styles.css keeps the same stacking/positioning contract (no z-index bump).
  assert.match(stylesSource, /#game-shell > #tutorial-mode-guide \{[^}]*position: absolute;[^}]*z-index: 3;/);
  assert.match(stylesSource, /#game-shell > #tutorial-mode-guide \{[^}]*min-height: 44px;/);
  assert.match(stylesSource, /#tutorial-mode-guide\[hidden\] \{ display: none; \}/);
});

test("support-screen layouts keep a stable default when no reservation is requested", () => {
  const view = settingsView({ headerReserve: 0 });
  assert.equal(view.tabs[0].y, 79);
  assert.equal(view.rows[0].y, 134);
  // Unknown/NaN reservation values must never move the layout.
  const nanView = settingsView({ headerReserve: Number.NaN });
  assert.equal(nanView.tabs[0].y, view.tabs[0].y);
  const negative = settingsView({ headerReserve: -20 });
  assert.equal(negative.tabs[0].y, view.tabs[0].y);
});

test("My World menu rows are drawn below the reserved band when the shortcut is present", () => {
  const rows = Array.from({ length: 20 }, (_, index) => [`row-${index}`, () => index]);
  const contentX = VIEW.width - 320 - 28; // side menu column used by the editor panels
  const inset = topInsetForReserve({ reserve: phoneNotched.reserve, contentX, contentWidth: 320, view: VIEW });
  assert.equal(inset, 140);
  const rects = menuRects({ panel: "popit", rows, focus: 4, touch: true, top: Math.max(112, inset), side: true });
  assert.equal(rects[0].y, 140);
  for (const rect of rects) assert.equal(rectsOverlap(rect, phoneNotched.reserve), false);
  assert.ok(rects.at(-1).y + rects.at(-1).h <= VIEW.height, "the last row stays on screen");
});

// ---------------------------------------------------------------------------
// Review #2 P2-02 A: one normalized rectangle contract behind the blocker-edge
// scan. The old code read `blocker.left`/`blocker.top` from boxes that only had
// `x`/`right`, so those candidate coordinates were NaN and silently dropped: the
// "slot left of / above a blocker" preference family was dead.

test("the blocker-edge scan follows the normalized rectangle contract and never emits NaN", () => {
  const blockers = [
    { x: 68, y: 13, w: 585, h: 237 },
    { x: 101, y: 452, w: 480, h: 213 },
    { x: 1062, y: 34, w: 496, h: 58 },
    { x: 1245, y: 559, w: 587, h: 88 }
  ];
  const candidates = guideCandidateSlots({ reserve: phone.reserve, view: VIEW, occupied: blockers, gap: DEFAULT_GUIDE_GAP });
  assert.equal(candidates.corners.length, 4);
  assert.ok(candidates.slots.length > 0, "edge-derived slots are generated");
  for (const candidate of [...candidates.corners, ...candidates.slots]) {
    for (const key of ["x", "y", "w", "h"]) {
      assert.ok(Number.isFinite(candidate[key]), `candidate ${key} is finite: ${JSON.stringify(candidate)}`);
    }
  }
  // x = blocker.x - box.w - gap (the slot just left of the right-hand blocker).
  const leftSlot = 1062 - phone.reserve.w - DEFAULT_GUIDE_GAP;
  assert.ok(candidates.slots.some(candidate => Math.abs(candidate.x - leftSlot) < 0.001),
    `left-of-blocker slot ${leftSlot} is a candidate`);
  // y = blocker.y - box.h - gap (the slot just above the lower blocker).
  const topSlot = 452 - phone.reserve.h - DEFAULT_GUIDE_GAP;
  assert.ok(candidates.slots.some(candidate => Math.abs(candidate.y - topSlot) < 0.001),
    `above-blocker slot ${topSlot} is a candidate`);
  // The controls normalize to the one contract: left/top aliases of x/y.
  const { controls } = musicPlayerControls();
  assert.ok(controls.length > 0);
  for (const rect of controls) {
    assert.equal(rect.left, rect.x);
    assert.equal(rect.top, rect.y);
    assert.equal(rect.right, rect.x + rect.w);
    assert.equal(rect.bottom, rect.y + rect.h);
  }
});

test("the solver picks the blocker-edge-derived intermediate slot, not the leftmost fallback", () => {
  // Free space for the phone box is only the band x in [653, 1062] between the
  // top-left panel and the right-hand heading block. The preferred slot is the
  // one derived from the blocker's left edge (1062 - 240 - 4 = 818); the old
  // NaN scan could only slide left to a blocker's right edge (657).
  const blockers = [
    { x: 68, y: 13, w: 585, h: 237 },
    { x: 101, y: 452, w: 480, h: 213 },
    { x: 1062, y: 34, w: 496, h: 58 },
    { x: 1245, y: 559, w: 587, h: 88 }
  ];
  const placed = place({ reserve: phone.reserve, occupied: blockers });
  assert.equal(placed.resolved, "free");
  assert.equal(placed.anchor, "top-right");
  assert.equal(placed.x, 818, "the slot derives from the blocker's left edge");
  assert.equal(placed.y, 0);
  assert.equal(placed.flush, false, "the comfort gap is honoured");
  assertNoCollision(placed, blockers, "intermediate slot");
});

// ---------------------------------------------------------------------------
// Review #2 P2-02 B: finite placement policy. A reserve result must be applied
// to the real layout, re-checked, and then settled — never re-searched per frame.

test("the placement plan collects the screen layout at most twice", () => {
  assert.equal(GUIDE_PLAN_MAX_LAYOUT_PASSES, 2);
  const fullScreen = [{ x: 0, y: 0, w: VIEW.width, h: VIEW.height }];
  let calls = 0;
  const freePlan = plan({ reserve: phone.reserve, collectOccupied: () => { calls += 1; return [{ x: 1200, y: 0, w: 80, h: 80 }]; } });
  assert.equal(freePlan.passes, 1);
  assert.equal(calls, 1, "a free placement needs one layout collection");
  calls = 0;
  const blocked = plan({ reserve: phone.reserve, collectOccupied: () => { calls += 1; return fullScreen; } });
  assert.equal(blocked.passes, 2);
  assert.equal(calls, 2, "a failed search re-collects once, then settles");
  assert.equal(blocked.terminal, "deferred");
  // Re-planning the same state never exceeds the bound either.
  calls = 0;
  const again = plan({ reserve: phone.reserve, collectOccupied: () => { calls += 1; return fullScreen; } });
  assert.deepEqual(
    { passes: again.passes, terminal: again.terminal, dock: again.dock, inset: again.inset, x: again.placement.x, y: again.placement.y },
    { passes: blocked.passes, terminal: blocked.terminal, dock: blocked.dock, inset: blocked.inset, x: blocked.placement.x, y: blocked.placement.y },
    "the terminal state is deterministic"
  );
  assert.equal(calls, 2);
});

test("all full-size slots blocked: the shared reserve frees the real top-right slot", () => {
  // 480x270 CSS, 27 CSS px notch, 160 CSS px translated label: every full-size
  // candidate overlaps the MOD manager's Sandbox panel before the reserve.
  const { reserve } = narrowNotched;
  const safe = { top: 72 };
  const inset = packageInset({ reserve, sandbox: true });
  assert.ok(inset > 0);
  const base = packageControls(true);
  const before = place({ reserve, safe, occupied: base });
  assert.equal(before.resolved, "reserve", "no full-size slot exists as drawn");
  assert.ok(before.overlaps.length >= 1, "the residual overlap is reported, not hidden");

  // The re-layout is the real package layout with the shared inset applied: the
  // toolbar and the list move below the reserved band, nothing leaves the screen.
  const reserved = packageControls(true, { inset });
  assert.equal(reserved.some(rect => rect.y === 88), false, "the top toolbar row moved");
  for (const rect of reserved) {
    assert.ok(rect.y >= inset - 0.001, `control starts below the reserved band: ${JSON.stringify(rect)}`);
    assert.ok(rect.y + rect.h <= VIEW.height, "no control is pushed off the bottom");
  }

  const settled = plan({ reserve, safe, shell: SHELL_NARROW, collectOccupied: isReserved => (isReserved ? reserved : base) });
  assert.equal(settled.passes, 2);
  assert.equal(settled.inset, true, "the plan used the reserved layout");
  assert.equal(settled.dock, false);
  assert.equal(settled.terminal, null);
  assert.equal(settled.placement.resolved, "free");
  assert.equal(settled.placement.anchor, "top-right");
  assert.equal(settled.placement.x, reserve.x);
  assert.equal(settled.placement.y, reserve.y);
  assertNoCollision(settled.placement, settled.occupied, "post-reserve layout");
  assertControlsOnScreenY(settled.occupied, "post-reserve package");

  // Draw / hit-test agreement: the moved controls are hit at their drawn place
  // and nothing is hit under the settled button.
  const packages = Array.from({ length: 30 }, (_, index) => ({ key: `p-${index}` }));
  assert.equal(packageMenuPointer(packages, 2, true, 870, 175, 0), 0, "the row was drawn there before the reserve");
  assert.equal(packageMenuPointer(packages, 2, true, 870, 175, inset), null, "the row is no longer drawn there");
  assert.equal(packageMenuPointer(packages, 2, true, 870, 250, inset), 0, "the moved row is hit-tested at its new place");
  assert.equal(packageMenuPointer(packages, 2, true, 1066, 130, inset), null, "no control under the settled button");
  assert.equal(packageMenuPointer(packages, 2, true, 1066, 130, 0), null);
  assert.equal(packageMenuPointer(packages, 2, true, 726, Math.round(inset + 22), inset), "create",
    "the moved top toolbar button is hit-tested where it is drawn");
});

test("a screen that cannot vacate a full-size slot settles on the 44 CSS px dock", () => {
  // 400x225 CSS is a physically cramped shell: the music player cannot move its
  // tab row far enough (a 44 CSS px row would no longer fit), so the documented
  // common fallback is the icon-sized dock in a free gap.
  const shell = { width: 400, height: 225 };
  const css = longCssFor(shell); // 160 CSS px (40% cap)
  const { reserve } = reserveFor({ css, shell });
  const inset = topInsetForReserve({ reserve, contentX: 65, contentWidth: 1150, view: VIEW });
  const base = musicPlayerControls({ shell, inset: 0 }).controls;
  const reserved = musicPlayerControls({ shell, inset }).controls;
  assert.equal(place({ reserve, occupied: base }).resolved, "reserve", "no full-size slot as drawn");
  const settled = plan({ reserve, shell, collectOccupied: isReserved => (isReserved ? reserved : base) });
  assert.equal(settled.dock, true, "the icon dock is used");
  assert.equal(settled.terminal, null);
  assert.equal(settled.passes, 2);
  const dock = dockFor(shell);
  assert.ok(Math.abs(settled.placement.w - dock.w) < 0.001 && Math.abs(settled.placement.h - dock.h) < 0.001,
    "the dock is the icon-sized box");
  assert.ok(dock.w * shell.width / VIEW.width >= GUIDE_MIN_TOUCH_CSS_PX - 0.001,
    "the dock keeps the 44 CSS px touch minimum");
  assert.ok(settled.placement.w * shell.width / VIEW.width >= GUIDE_MIN_TOUCH_CSS_PX - 0.001);
  assertNoCollision(settled.placement, settled.occupied, "dock");
  assert.ok(settled.placement.x >= 0 && settled.placement.y >= 0
    && settled.placement.x + settled.placement.w <= VIEW.width
    && settled.placement.y + settled.placement.h <= VIEW.height, "the dock stays on screen");
  assertControlsOnScreenY(settled.occupied, "dock layout");
});

test("a physically impossible state settles deterministically instead of drawing a collision", () => {
  const fullScreen = [{ x: 0, y: 0, w: VIEW.width, h: VIEW.height }];
  for (let round = 0; round < 2; round += 1) {
    const settled = plan({ reserve: phone.reserve, collectOccupied: () => fullScreen });
    assert.equal(settled.passes, 2);
    assert.equal(settled.dock, false, "not even the dock fits");
    assert.equal(settled.terminal, "deferred");
    assert.equal(settled.placement.resolved, "reserve", "the geometry is never claimed free");
    assert.ok(settled.placement.overlaps.length >= 1, "the collision stays reported");
  }
});

function assertControlsOnScreenY(rects, label) {
  for (const rect of rects) {
    assert.ok(rect.y >= 0, `${label}: control top on screen ${JSON.stringify(rect)}`);
    assert.ok(rect.y + rect.h <= VIEW.height, `${label}: control bottom on screen ${JSON.stringify(rect)}`);
  }
}

test("every target screen settles through one finite plan (settings, My World, music, MOD, detail)", () => {
  const configs = [
    ["phone", SHELL_PHONE, BUTTON, {}],
    ["phone-notched", SHELL_PHONE, BUTTON, { top: 48 }],
    ["phone-long", SHELL_PHONE, BUTTON_LONG, {}],
    ["narrow-notched-long", SHELL_NARROW, { width: 160, height: 44 }, { top: 72 }],
    ["narrow-long", SHELL_NARROW, longCssFor(SHELL_NARROW), {}],
    ["desktop", SHELL_DESKTOP, BUTTON, {}]
  ];
  for (const [label, shell, css, safe] of configs) {
    const { reserve } = reserveFor({ css, shell, safe });
    const settingsInset = topInsetForReserve({ reserve, contentX: SETTINGS_PANEL.x, contentWidth: SETTINGS_PANEL.w, view: VIEW });
    const musicInset = topInsetForReserve({ reserve, contentX: 65, contentWidth: 1150, view: VIEW });
    const playerInset = topInsetForReserve({ reserve, contentX: 220, contentWidth: 840, view: VIEW });
    const packageTitleInset = packageInset({ reserve, sandbox: false });
    const packageSandboxInset = packageInset({ reserve, sandbox: true });
    const wsInset = topInsetForReserve({ reserve, contentX: 16, contentWidth: VIEW.width - 32, view: VIEW });
    const builders = {
      settings: () => {
        const view = settingsView({ headerReserve: settingsInset, isSmartphone: true });
        return [view.tabs, view.rows, [view.returnButton], [view.previous, view.next]].flat().filter(Boolean);
      },
      "player-menu": isReserved => playerMenuControls({ inset: isReserved ? playerInset : 0 }),
      detail: () => detailControls(),
      "music-player": isReserved => musicPlayerControls({ shell, inset: isReserved ? musicInset : 0 }).controls,
      "music-eq": () => musicEffectPage({ shell, reserve, safe }).controls,
      "mod-manager": isReserved => packageControls(false, { inset: isReserved ? packageTitleInset : 0 }),
      sandbox: isReserved => packageControls(true, { inset: isReserved ? packageSandboxInset : 0 }),
      workshop: () => workshopControls({ reserve })
    };
    for (const [name, collect] of Object.entries(builders)) {
      const settled = plan({ reserve, safe, shell, collectOccupied: collect });
      assert.ok(settled, `${name} ${label}: plan`);
      assert.ok(settled.passes >= 1 && settled.passes <= GUIDE_PLAN_MAX_LAYOUT_PASSES,
        `${name} ${label}: bounded passes (${settled.passes})`);
      assert.equal(settled.terminal, null, `${name} ${label}: no physically impossible state`);
      assertControlsOnScreenY(settled.occupied, `${name} ${label}`);
      if (settled.dock) {
        const dock = dockFor(shell);
        assert.ok(settled.placement.w <= dock.w + 0.001 && settled.placement.h <= dock.h + 0.001,
          `${name} ${label}: dock box`);
      } else {
        assert.equal(settled.placement.resolved, "free", `${name} ${label}: resolved`);
      }
      assertNoCollision(settled.placement, settled.occupied, `${name} ${label}`);
      assert.ok(settled.placement.x >= 0 && settled.placement.y >= 0
        && settled.placement.x + settled.placement.w <= VIEW.width
        && settled.placement.y + settled.placement.h <= VIEW.height, `${name} ${label}: on screen`);
    }
  }
});

test("display scale, long translations and the notched safe area keep the innermost rows visible", () => {
  // Settings rows keep the focused row drawn and above the description at every
  // reserve width the shortcut can produce.
  for (const shell of [SHELL_PHONE, SHELL_NARROW]) {
    for (const css of [BUTTON, longCssFor(shell)]) {
      for (const safe of [{}, { top: 72 }]) {
        const { reserve } = reserveFor({ css, shell, safe });
        const inset = topInsetForReserve({ reserve, contentX: SETTINGS_PANEL.x, contentWidth: SETTINGS_PANEL.w, view: VIEW });
        const view = settingsView({ headerReserve: inset, isSmartphone: true });
        assert.ok(view.rows.some(row => row.id === view.focus), "the focused row is drawn");
        assert.ok(view.rows.at(-1).y + view.rows.at(-1).h <= view.description.y, "rows stay above the description");
        assert.ok(view.returnButton.y + view.returnButton.h <= SETTINGS_PANEL.y + SETTINGS_PANEL.h,
          "the return button stays inside the panel");
      }
    }
  }
  // The music player's tab/BACK row only moves while a full-height row still
  // fits; a display scale must not squeeze the touch targets.
  const musicInset = 92;
  const layout = musicPlayerLayout({
    page: "library", tracks: [], folders: [], trackIndex: 0, folderIndex: 0, showFolders: false,
    large: true, scale: 1.3, topInset: musicInset
  });
  const header = [...layout.tabs, layout.back];
  for (const rect of header) {
    assert.equal(rect.y, 92, "the header row starts below the reserved band");
    assert.equal(rect.h, 76, "the header row keeps its full touch height");
    assert.equal(rectsOverlap(rect, { x: 1040, y: 0, w: 240, h: 88 }), false);
  }
  // Controls never overlap each other after the reserve.
  for (const a of layout.controls) for (const b of layout.controls) {
    if (a === b) continue;
    assert.equal(rectsOverlap(a, b, 0), false, `music controls overlap: ${a.id} / ${b.id}`);
  }
});

