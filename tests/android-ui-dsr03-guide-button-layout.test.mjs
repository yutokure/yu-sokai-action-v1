// DSR-03 (issue #4): the player's-guide shortcut must not cover canvas controls.
//
// The overlay used to sit in a fixed top-right CSS slot. Its 44 CSS px touch
// target becomes ~88 view units on a 640x360 Android landscape viewport, which
// covered the settings tab row, the My World HUD row, the music player back tab
// and the MOD manager toolbar. These tests pin the policy that replaced it:
//   - screens that own their layout (settings, My World, music-effect heading)
//     reserve the measured box through their own layout,
//   - every other canvas screen reports only its *hit-tested* controls and the
//     solver returns a genuinely collision-free slot (corners, then the whole
//     safe area; a flush placement is the last geometric option),
//   - when no free rectangle exists the solver never claims freedom: it returns
//     the reserved top band the owning layout must keep clear.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  DEFAULT_GUIDE_GAP,
  guideButtonCssPlacement,
  guideButtonReserve,
  guideButtonViewSize,
  musicEffectGuideControls,
  musicEffectHeadingControls,
  musicPlayerGuideControls,
  placeGuideButton,
  rectsOverlap,
  topInsetForReserve
} from "../src/guide-button-layout.js";
import { SETTINGS_PANEL, settingsLayout } from "../src/support-screen-layout.js";
import { musicPlayerLayout } from "../src/audio3/music-player-view.js";
import { effectMenuLayout } from "../src/audio3/music-effects-menu.js";
import { packageMenuButtons, packageListRects } from "../src/editor3/package-menu.js";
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

// Landscape Android phones are the reported environment: 640x360 CSS shell.
const phone = reserveFor();
const desktop = reserveFor({ shell: SHELL_DESKTOP });
const phoneNotched = reserveFor({ safe: { top: 48 } }); // 24 CSS px safe-area at 0.5 scale
const phoneLong = reserveFor({ css: BUTTON_LONG });

// ---------------------------------------------------------------- music player

function musicPlayerControls({ shell = SHELL_PHONE } = {}) {
  const layout = musicPlayerLayout({
    page: "library",
    tracks: Array.from({ length: 12 }, (_, index) => ({ id: index, name: `track-${index}` })),
    folders: [{ id: 0, name: "folder" }],
    trackIndex: 2, folderIndex: 0, showFolders: false, large: shell === SHELL_PHONE, scale: 1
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

function packageControls(sandbox) {
  const record = { enabled: true, source: "bundled", key: "fixture" };
  const shift = sandbox ? 0 : -130; // TITLE_MENU_OFFSET
  const packages = Array.from({ length: 12 }, (_, index) => ({ key: `p-${index}` }));
  return [
    ...packageMenuButtons(record, sandbox).map(button => ({ ...button, x: button.x + shift })),
    ...packageListRects(packages.length, 2).map(row => ({ ...row, x: row.x + shift }))
  ];
}

// -------------------------------------------------------------------- detail

function detailControls() {
  return [
    ...["types", "blockdim", "generate", "bookmarks"].map((id, index) => ({ id, x: 94 + index * 169, y: 108, w: 159, h: 38 })),
    { x: 1030, y: 108, w: 150, h: 38 },
    { x: 665, y: 138, w: 470, h: 38 },
    { x: 690, y: 460, w: 222, h: 44 },
    { x: 924, y: 460, w: 216, h: 44 }
  ];
}

// -------------------------------------------------------------------- workshop

function workshopControls({ reserve, safe = {} } = {}) {
  const inset = topInsetForReserve({ reserve, contentX: 16, contentWidth: VIEW.width - 32, view: VIEW });
  const hudTop = Math.max(57, inset);
  const hud = Array.from({ length: 8 }, (_, index) => ({ x: 16 + index * 162, y: hudTop, w: 156, h: 84 }));
  return [
    ...hud,
    { x: 22, y: VIEW.height - 91, w: 170, h: 82 },   // back
    { x: VIEW.width - 268, y: VIEW.height - 91, w: 235, h: 82 } // finish
  ];
}

// --------------------------------------------------------- player menus / title

function playerMenuControls() {
  return Array.from({ length: 3 }, (_, row) => ({ x: 220, y: 166 + row * 73, w: 840, h: 60 }));
}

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

test("main.js wires measurement, per-screen reservation and the solve result", () => {
  assert.match(mainSource, /import \{[\s\S]*?guideButtonReserve[\s\S]*?\} from "\.\/guide-button-layout\.js";/);
  assert.match(mainSource, /import \{[\s\S]*?musicEffectGuideControls[\s\S]*?\} from "\.\/guide-button-layout\.js";/);
  assert.match(mainSource, /import \{[\s\S]*?musicEffectHeadingControls[\s\S]*?\} from "\.\/guide-button-layout\.js";/);
  assert.match(mainSource, /import \{[\s\S]*?musicPlayerGuideControls[\s\S]*?\} from "\.\/guide-button-layout\.js";/);
  assert.match(mainSource, /function modeGuideCanvasGeometry\(\)/);
  assert.match(mainSource, /const reserve = guideButtonReserve\(\{ view: MODE_GUIDE_VIEW, size, safe: size\.safe \}\)/);
  assert.match(mainSource, /const placement = placeGuideButton\(\{/);
  assert.match(mainSource, /guideButtonCssPlacement\(\{/);
  assert.match(mainSource, /function modeGuideLayoutInset\(contentX, contentWidth\)/);
  assert.match(mainSource, /headerReserve: modeGuideLayoutInset\(SETTINGS_PANEL\.x, SETTINGS_PANEL\.w\)/);
  assert.match(mainSource, /y: Math\.max\(57, hudTop\)/);
  assert.match(mainSource, /y: Math\.max\(98, hudTop\)/);
  assert.match(mainSource, /top: guideTopForWorkshopMenu\("catalog"\)/);
  assert.match(mainSource, /top: guideTopForWorkshopMenu\("characters"\)/);
  assert.match(mainSource, /function modeGuideOccupiedRects\(\)/);
  // Screens report only hit-tested controls; the effect heading pair participates
  // in the screen-owned reservation.
  assert.match(mainSource, /if \(state\.screen === "music-player"\) return musicPlayerGuideControls\(currentMusicPlayerLayout\(\)\);/);
  assert.match(mainSource, /return musicEffectGuideControls\(musicEffectLayout\(\), musicEffectHeading\(\), graph\);/);
  assert.match(mainSource, /const graph = state\.screen === "music-eq" \? \[MUSIC_EFFECT_GRAPH\] : \[\];/);
  assert.match(mainSource, /const heading = musicEffectHeading\(\);/);
  assert.match(mainSource, /musicEffectHeadingShift = isMusicEffectPage\(state\.screen\)/);
  assert.match(mainSource, /musicEffectHeadingControls\(\{/);
  assert.match(mainSource, /musicEffectHeadingShift = null;/);
  // The placement result is applied honestly: reserved is not reported as free,
  // and an unresolved placement is retried while the owner applies its reserve.
  assert.match(mainSource, /modeGuideButton\.dataset\.guidePlacement = placement\.resolved === "free"/);
  assert.match(mainSource, /modeGuidePlacementResolved = placement\?\.resolved === "free";/);
  assert.match(mainSource, /if \(key === modeGuidePlacementKey && modeGuidePlacementResolved\) return;/);
  // Screen transitions / resizes reset the placement key and the reserve state.
  assert.match(mainSource, /state\.screen, workshop\?\.panel \?\? "", workshop\?\.focus \?\? "", state\.settingsPage, state\.settingsFocus,/);
  assert.match(mainSource, /function clearModeGuidePlacement\(\)/);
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
