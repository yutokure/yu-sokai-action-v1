// DSR-03 (issue #4): the player's-guide shortcut must not cover canvas controls.
//
// The overlay used to sit in a fixed top-right CSS slot. Its 44 CSS px touch
// target becomes ~88 view units on a 640x360 Android landscape viewport, which
// covered the settings tab row, the My World HUD row, the music player back tab
// and the MOD manager toolbar. These tests pin the two policies that replaced it:
//   - screens that own their layout (settings, My World menus) reserve the
//     measured box and start their content below it (desktop geometry unchanged),
//   - every other canvas screen reports its interactive rectangles and the box
//     takes the first collision-free placement.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  DEFAULT_GUIDE_GAP,
  guideButtonCssPlacement,
  guideButtonReserve,
  guideButtonViewSize,
  placeGuideButton,
  rectsOverlap,
  topInsetForReserve
} from "../src/guide-button-layout.js";
import { SETTINGS_PANEL, settingsLayout } from "../src/support-screen-layout.js";

const mainSource = readFileSync(new URL("../src/main.js", import.meta.url), "utf8");
const stylesSource = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
const VIEW = { width: 1280, height: 720 };
const SHELL_DESKTOP = { width: 1280, height: 720 };
const SHELL_PHONE = { width: 640, height: 360 };
const BUTTON = { width: 120, height: 44 };       // "ガイド" at the clamped CSS size
const BUTTON_LONG = { width: 256, height: 44 };  // longest translation (40% cap)

function measure(value, size) {
  return String(value).length * size * 0.6;
}
const resolveTextSize = size => size;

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

function settingsView({ headerReserve = 0, isSmartphone = false, page = 2, focus = 3 } = {}) {
  const entries = Array.from({ length: 40 }, (_, index) => ({
    label: `setting-${index}`, displayValue: `value-${index}`, kind: "choice"
  }));
  return settingsLayout({
    page, focus, tabFocus: null, scrollStart: 0, isSmartphone, uiSize: "normal", headerReserve,
    entries, description: "description text", guide: "guide text",
    measure, resolveTextSize
  });
}

// Landscape Android phones are the reported environment: 640x360 CSS shell.
const phone = reserveFor();
const desktop = reserveFor({ shell: SHELL_DESKTOP });
const phoneNotched = reserveFor({ safe: { top: 48 } }); // 24 CSS px safe-area at 0.5 scale
const phoneLong = reserveFor({ css: BUTTON_LONG });

// Interactive rectangles copied from the real layout owners (view units).
const SCREEN_FIXTURES = Object.freeze({
  settingsTabs: { x: SETTINGS_PANEL.x + 30, y: 79, w: SETTINGS_PANEL.w - 60, h: 44 },
  workshopHudRow: { x: 16, y: 57, w: 1290, h: 84 },
  workshopPopitPanel: { x: 830, y: 112, w: 422, h: 534 },
  musicHeader: { x: 98, y: 34, w: 1103, h: 76 },
  musicBackTab: { x: 1025, y: 34, w: 176, h: 76 },
  modManagerToolbar: { x: 887, y: 88, w: 213, h: 44 },
  detailTabs: { x: 94, y: 108, w: 1086, h: 38 },
  detailBack: { x: 1030, y: 108, w: 150, h: 38 },
  playerMenuRows: { x: 104, y: 166, w: 1072, h: 60 }
});

test("the measured CSS box becomes view units and the reserve is the historical slot", () => {
  assert.deepEqual(guideButtonViewSize({
    width: 120, height: 44, shellWidth: 640, shellHeight: 360, viewWidth: 1280, viewHeight: 720
  }), { w: 240, h: 88 });
  assert.deepEqual(desktop.reserve, { x: 1160, y: 0, w: 120, h: 44 });
  assert.deepEqual(phone.reserve, { x: 1040, y: 0, w: 240, h: 88 });
  assert.deepEqual(phoneNotched.reserve, { x: 1040, y: 48, w: 240, h: 88 });
  // No occupied rectangles -> no extra offset: no blanket fixed margin.
  assert.deepEqual(placeGuideButton({ reserve: desktop.reserve, view: VIEW }), {
    anchor: "top-right", x: 1160, y: 0, w: 120, h: 44, overlaps: []
  });
  assert.deepEqual(placeGuideButton({ reserve: phone.reserve, view: VIEW }), {
    anchor: "top-right", x: 1040, y: 0, w: 240, h: 88, overlaps: []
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

test("My World reserves the HUD row and side panels; desktop keeps its geometry", () => {
  const hud = SCREEN_FIXTURES.workshopHudRow;
  const panel = SCREEN_FIXTURES.workshopPopitPanel;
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

test("collision solver prefers the historical corner and reports residual overlap", () => {
  const occupied = [
    { x: 900, y: 0, w: 380, h: 120 },     // blocks top-right
    { x: 900, y: 600, w: 380, h: 120 }    // blocks bottom-right
  ];
  const placed = placeGuideButton({ reserve: phone.reserve, view: VIEW, occupied });
  assert.equal(placed.anchor, "top-left");
  assert.equal(placed.overlaps.length, 0);
  for (const blocker of occupied) assert.equal(rectsOverlap(placed, blocker), false);

  const threeBlocked = placeGuideButton({
    reserve: phone.reserve, view: VIEW,
    occupied: [...occupied, { x: 0, y: 0, w: 400, h: 150 }]
  });
  assert.equal(threeBlocked.anchor, "bottom-left");
  assert.equal(threeBlocked.overlaps.length, 0);

  // Entire top band blocked: slide the box below it instead of covering a row.
  const band = { x: 0, y: 0, w: 1280, h: 140 };
  const slid = placeGuideButton({ reserve: phone.reserve, view: VIEW, occupied: [band] });
  assert.ok(slid.y >= band.h + DEFAULT_GUIDE_GAP, "the box slid below the blocked band");
  assert.equal(rectsOverlap(slid, band), false);

  // Nothing is ever claimed to be free when it is not.
  const full = placeGuideButton({ reserve: phone.reserve, view: VIEW, occupied: [{ x: 0, y: 0, w: 1280, h: 720 }] });
  assert.ok(full.overlaps.length >= 1, "residual overlaps are reported, not hidden");
  assert.ok(full.x >= 0 && full.y >= 0 && full.x + full.w <= VIEW.width && full.y + full.h <= VIEW.height);
});

test("safe-area insets and CSS conversion are respected", () => {
  const safe = { top: 20, right: 30, bottom: 16, left: 12 };
  const { reserve } = reserveFor({ safe });
  assert.deepEqual(reserve, { x: 1040 - 30, y: 20, w: 240, h: 88 });
  const placed = placeGuideButton({ reserve, view: VIEW, safe, occupied: [{ x: 900, y: 0, w: 380, h: 120 }] });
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
});

test("every guide-eligible screen: the old fixed slot overlaps, the new policy does not", () => {
  const { settingsTabs, workshopHudRow, musicHeader, musicBackTab, modManagerToolbar,
    detailTabs, detailBack, playerMenuRows } = SCREEN_FIXTURES;
  // Repro of issue #4: on a phone-sized shell the fixed top-right box covers the
  // settings tab row, the My World HUD, the music header and the MOD toolbar.
  for (const [name, rect] of Object.entries({ settingsTabs, workshopHudRow, musicHeader, musicBackTab, modManagerToolbar })) {
    assert.equal(rectsOverlap(phone.reserve, rect, DEFAULT_GUIDE_GAP), true, `${name} was covered by the old slot`);
  }
  assert.equal(rectsOverlap(phone.reserve, detailTabs, DEFAULT_GUIDE_GAP), false,
    "detail tabs clear the box on a plain phone");
  assert.equal(rectsOverlap(phoneNotched.reserve, detailBack, DEFAULT_GUIDE_GAP), true,
    "a notched safe area brings the detail back button under the box");

  // 1. Settings / My World: layout reservation keeps the natural top-right slot.
  const settingsInset = topInsetForReserve({ reserve: phone.reserve, contentX: SETTINGS_PANEL.x, contentWidth: SETTINGS_PANEL.w, view: VIEW });
  const settings = settingsView({ headerReserve: settingsInset, isSmartphone: true });
  for (const rect of [...settings.tabs, ...settings.rows]) assert.equal(rectsOverlap(rect, phone.reserve), false);
  const hud = topInsetForReserve({ reserve: phone.reserve, contentX: workshopHudRow.x, contentWidth: workshopHudRow.w, view: VIEW });
  assert.equal(rectsOverlap({ ...workshopHudRow, y: Math.max(57, hud) }, phone.reserve), false);
  // 2. Screens that cannot reserve space: the solver picks a free placement.
  for (const [name, occupied] of Object.entries({
    music: [musicHeader, musicBackTab, { x: 666, y: 168, w: 535, h: 434 }],
    "mod-manager": [modManagerToolbar, { x: 195, y: 160, w: 600, h: 355 }, { x: 887, y: 590, w: 213, h: 44 }],
    detail: [detailTabs, detailBack],
    "player-menu": [playerMenuRows]
  })) {
    const placed = placeGuideButton({ reserve: phone.reserve, view: VIEW, occupied, gap: DEFAULT_GUIDE_GAP });
    assert.equal(placed.overlaps.length, 0, `${name}: placement is collision free`);
    for (const rect of occupied) assert.equal(rectsOverlap(placed, rect, DEFAULT_GUIDE_GAP), false, `${name}: ${JSON.stringify(rect)}`);
    assert.ok(placed.x >= 0 && placed.y >= 0 && placed.x + placed.w <= VIEW.width && placed.y + placed.h <= VIEW.height,
      `${name}: placement stays on screen`);
  }
});

test("main.js wires the measurement and reservation without hiding or re-layering the button", () => {
  assert.match(mainSource, /import \{[\s\S]*?guideButtonReserve[\s\S]*?\} from "\.\/guide-button-layout\.js";/);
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
  assert.match(mainSource, /function clearModeGuidePlacement\(\)/);
  assert.match(mainSource, /addEventListener\("resize", resetModeGuideGeometry\)/);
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
