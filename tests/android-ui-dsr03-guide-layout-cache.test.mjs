// DSR-03 / external review #3 P2-01: the cached player's-guide placement plan
// must be invalidated by every state that actually moves a hit-tested rectangle,
// and must NOT be invalidated by state that leaves those rectangles alone.
//
// The pre-fix key (`modeGuideStateKey()` + `workspaceMenuSignature()`) only
// covered the screen, the workshop panel/focus, the settings page/focus, the
// input method and a coarse per-screen menu signature. States that move the real
// rectangles were missing:
//   - the UI-size / text-size settings (settings tab/row heights),
//   - the music-effect basic/detailed toggle and its visible page,
//   - the music player folder/list switch and its list sizes/scale,
//   - the MOD manager record/list composition (install/remove/toggle),
//   - the settings scroll window.
// This suite pins the dependency table that fixes that, and cross-checks every
// dependency against the real pure layout modules the screen draws and
// hit-tests with (`settingsLayout`, `effectMenuLayout`, `musicPlayerLayout`,
// `packageMenuButtons`/`packageListRects`, `menuRects`).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  GUIDE_LAYOUT_DEPENDENCIES,
  guideLayoutSignature,
  guidePlanStateKey
} from "../src/guide-layout-state.js";
import { effectMenuLayout, effectMenuPageStart, effectMenuRows } from "../src/audio3/music-effects-menu.js";
import { musicPlayerLayout } from "../src/audio3/music-player-view.js";
import { settingsLayout } from "../src/support-screen-layout.js";
import { packageMenuButtons, packageListRects } from "../src/editor3/package-menu.js";
import { menuRects } from "../src/workshop-menu-layout.js";

const mainSource = readFileSync(new URL("../src/main.js", import.meta.url), "utf8");
const measure = (value, size) => String(value).length * size * 0.6;
const rectsOf = rows => rows.filter(Boolean).map(({ x, y, w, h }) => ({ x, y, w, h }));
const key = (kind, values) => guideLayoutSignature(kind, values);

// ---------------------------------------------------------------------------
// Real layout builders (same arguments main.js feeds the modules).

function settingsView({ uiSize = "standard", textScale = 1, smartphone = false, scrollStart = 0, long = false } = {}) {
  const entries = Array.from({ length: 40 }, (_, index) => ({
    label: long ? `setting-${index}-` + "長いラベル".repeat(8) : `setting-${index}`,
    displayValue: `value-${index}`, kind: "choice"
  }));
  return settingsLayout({
    page: 2, focus: 3, tabFocus: null, scrollStart, isSmartphone: smartphone, uiSize,
    headerReserve: 0, entries, description: "description text", guide: "guide text",
    measure, resolveTextSize: size => size * textScale
  });
}

const settingsRows = view => rectsOf([
  ...view.tabs, ...view.rows, view.returnButton, view.previous, view.next
]);

const MUSIC_TRACKS = Array.from({ length: 12 }, (_, index) => ({ id: index, name: `track-${index}` }));
const MUSIC_FOLDERS = Array.from({ length: 3 }, (_, index) => ({ id: index, name: `folder-${index}` }));

function playerLayout(overrides = {}) {
  return musicPlayerLayout({
    page: "library", tracks: MUSIC_TRACKS, folders: MUSIC_FOLDERS, trackIndex: 2, folderIndex: 0,
    showFolders: false, large: true, scale: 1, topInset: 0, ...overrides
  });
}

const playerRows = layout => rectsOf([...layout.controls, ...layout.tracks, ...layout.folders]);

const effectRows = page => effectMenuRows(page, false);
const effectDetailedRows = page => effectMenuRows(page, true);

// ---------------------------------------------------------------------------
// settings

const SETTINGS_BASE = Object.freeze({
  page: 2, focus: 3, scrollStart: 0, uiSize: "standard", textSize: "standard",
  smartphone: false, locale: "ja", input: "keyboard"
});

test("the settings key changes for every state that moves the settings rectangles", () => {
  const base = key("settings", SETTINGS_BASE);
  for (const [field, value] of [
    ["page", 3], ["focus", 4], ["scrollStart", 2], ["uiSize", "large"], ["uiSize", "xlarge"],
    ["textSize", "large"], ["textSize", "xlarge"], ["smartphone", true], ["locale", "en"], ["input", "touch"]
  ]) {
    assert.notEqual(key("settings", { ...SETTINGS_BASE, [field]: value }), base,
      `settings key must change when ${field} changes to ${value}`);
  }
  // The same state keeps the same key (a resolved plan is reused).
  assert.equal(key("settings", { ...SETTINGS_BASE }), base);
  // State owned by other screens never leaks into the settings key.
  for (const [field, value] of [
    ["musicPage", "library"], ["musicShowFolders", true], ["trackCount", 99],
    ["modManagerIndex", 7], ["modManagerRevision", 9], ["workshopPanel", "catalog"], ["detailed", true]
  ]) {
    assert.equal(key("settings", { ...SETTINGS_BASE, [field]: value }), base,
      `settings key must ignore unrelated ${field}`);
  }
});

test("UI size and text size really move the settings tab and row rectangles", () => {
  const standard = settingsRows(settingsView({ uiSize: "standard" }));
  const large = settingsRows(settingsView({ uiSize: "large" }));
  assert.notDeepEqual(large, standard, "UI size changes the settings target heights");
  assert.notEqual(key("settings", { ...SETTINGS_BASE, uiSize: "large" }), key("settings", SETTINGS_BASE));

  const normalText = settingsRows(settingsView({ long: true, textScale: 1 }));
  const largeText = settingsRows(settingsView({ long: true, textScale: 1.25 }));
  assert.notDeepEqual(largeText, normalText, "text size changes the wrapped row heights");
  assert.notEqual(key("settings", { ...SETTINGS_BASE, textSize: "xlarge" }), key("settings", SETTINGS_BASE));

  const phone = settingsRows(settingsView({ smartphone: true }));
  assert.notDeepEqual(phone, standard, "the phone target height differs");
});

test("the settings scroll window is part of the key", () => {
  const atTop = settingsRows(settingsView({ scrollStart: 0 }));
  const scrolled = settingsRows(settingsView({ scrollStart: 6 }));
  assert.notDeepEqual(scrolled, atTop, "the visible settings window moved");
  assert.notEqual(key("settings", { ...SETTINGS_BASE, scrollStart: 6 }), key("settings", SETTINGS_BASE));
});

test("the settings key is what the placement plan is cached with", () => {
  const a = guidePlanStateKey({ screen: "settings", kind: "settings", values: SETTINGS_BASE });
  const b = guidePlanStateKey({ screen: "settings", kind: "settings", values: { ...SETTINGS_BASE, uiSize: "large" } });
  assert.notEqual(a, b);
  // A screen transition invalidates even when the layout values are identical.
  assert.notEqual(
    guidePlanStateKey({ screen: "settings", kind: "settings", values: SETTINGS_BASE }),
    guidePlanStateKey({ screen: "detail", kind: "detail", values: SETTINGS_BASE })
  );
  // Unknown/detail screens have no layout dependencies at all.
  assert.deepEqual(GUIDE_LAYOUT_DEPENDENCIES.detail, []);
  assert.equal(guidePlanStateKey({ screen: "detail", kind: "detail", values: SETTINGS_BASE }),
    guidePlanStateKey({ screen: "detail", kind: "detail", values: { ...SETTINGS_BASE, uiSize: "xlarge", locale: "en" } }));
});

// ---------------------------------------------------------------------------
// music-effect pages

const EFFECT_BASE = Object.freeze({ page: "music-eq", detailed: false, pageStart: 0, height: 360 });

test("effectMenuPageStart mirrors the real visible page boundary", () => {
  const rows = effectRows("music-eq");
  for (const height of [360, 270, 225, 720]) {
    for (const focus of [0, 1, 2, 3, 4, 5, 6, 20]) {
      assert.equal(effectMenuPageStart("music-eq", focus, height), effectMenuLayout("music-eq", rows, focus, height).start,
        `page start matches the layout (height ${height}, focus ${focus})`);
    }
  }
  // Same page: the raw focus moved but the visible range did not.
  assert.equal(effectMenuPageStart("music-eq", 0, 360), effectMenuPageStart("music-eq", 1, 360));
  // Next page: the visible range moved.
  assert.notEqual(effectMenuPageStart("music-eq", 1, 360), effectMenuPageStart("music-eq", 2, 360));
});

test("the music-effect key follows the page, the basic/detailed toggle and the row height", () => {
  const base = key("music-effects", EFFECT_BASE);
  for (const [field, value] of [
    ["page", "music-loudness"], ["page", "music-deesser"], ["pageStart", 2], ["detailed", true], ["height", 225]
  ]) {
    assert.notEqual(key("music-effects", { ...EFFECT_BASE, [field]: value }), base,
      `music-effect key must change when ${field} changes to ${value}`);
  }
  // A focus move inside the same page leaves both the key and the rectangles alone.
  const insidePage = { ...EFFECT_BASE, pageStart: effectMenuPageStart("music-eq", 1, 360) };
  assert.equal(key("music-effects", insidePage), base);
  const a = effectMenuLayout("music-eq", effectRows("music-eq"), 0, 360).visible;
  const b = effectMenuLayout("music-eq", effectRows("music-eq"), 1, 360).visible;
  assert.deepEqual(rectsOf(b), rectsOf(a), "the same page draws the same rectangles");
  // State owned by other screens is ignored.
  for (const [field, value] of [["settingsPage", 1], ["musicShowFolders", true], ["modManagerIndex", 4]]) {
    assert.equal(key("music-effects", { ...EFFECT_BASE, [field]: value }), base);
  }
});

test("the basic/detailed toggle and the page change the visible music-effect controls", () => {
  // The last basic page holds one row; the detailed list still fills the page.
  const basicTail = effectMenuLayout("music-eq", effectRows("music-eq"), 6, 360).visible;
  const detailedTail = effectMenuLayout("music-eq", effectDetailedRows("music-eq"), 6, 360).visible;
  assert.equal(basicTail.length, 1);
  assert.equal(detailedTail.length, 2);
  assert.notDeepEqual(rectsOf(detailedTail), rectsOf(basicTail));

  // A row-height change (smaller shell) reflows the row pitch and page size.
  const tall = effectMenuLayout("music-loudness", effectRows("music-loudness"), 0, 360).visible;
  const short = effectMenuLayout("music-loudness", effectRows("music-loudness"), 0, 225).visible;
  assert.notDeepEqual(rectsOf(short), rectsOf(tall));

  // The EQ page starts lower than loudness, so the page change moves the rows.
  const eq = effectMenuLayout("music-eq", effectRows("music-eq"), 0, 360).visible;
  const loudness = effectMenuLayout("music-loudness", effectRows("music-loudness"), 0, 360).visible;
  assert.notEqual(eq[0].y, loudness[0].y);
});

// ---------------------------------------------------------------------------
// music player

const PLAYER_BASE = Object.freeze({
  page: "library", showFolders: false, trackCount: 12, folderCount: 3,
  large: true, scale: 1
});

test("the music-player key follows the visible list, its size, the scale and the shell class", () => {
  const base = key("music-player", PLAYER_BASE);
  for (const [field, value] of [
    ["page", "sound"], ["showFolders", true], ["trackCount", 2], ["folderCount", 9],
    ["large", false], ["scale", 1.3]
  ]) {
    assert.notEqual(key("music-player", { ...PLAYER_BASE, [field]: value }), base,
      `music-player key must change when ${field} changes to ${value}`);
  }
  // Selecting another row keeps every rectangle in place, so the cached plan is
  // reused instead of re-searched on every track/folder change.
  const first = playerRows(playerLayout({ trackIndex: 0 }));
  const later = playerRows(playerLayout({ trackIndex: 8 }));
  assert.deepEqual(later, first, "the row rectangles do not depend on the selected index");
  assert.equal(key("music-player", PLAYER_BASE), key("music-player", { ...PLAYER_BASE, trackIndex: 8, folderIndex: 2 }));
});

test("the music-player list/folder switch, list sizes and scale move the real controls", () => {
  const tracks = playerRows(playerLayout({ showFolders: false }));
  const folders = playerRows(playerLayout({ showFolders: true }));
  assert.notDeepEqual(folders, tracks, "switching to the folder list changes the drawn rows");

  const manyTracks = playerRows(playerLayout({ tracks: MUSIC_TRACKS }));
  const fewTracks = playerRows(playerLayout({ tracks: MUSIC_TRACKS.slice(0, 2) }));
  assert.notDeepEqual(fewTracks, manyTracks, "a shorter list draws fewer rows");

  const normal = playerRows(playerLayout({ scale: 1 }));
  const large = playerRows(playerLayout({ scale: 1.3 }));
  assert.notDeepEqual(large, normal, "the display scale changes the control height");

  const compact = playerRows(playerLayout({ large: false }));
  assert.notDeepEqual(compact, normal, "the compact shell class changes the row height");
});

// ---------------------------------------------------------------------------
// MOD manager / sandbox package screen

const PACKAGE_BASE = Object.freeze({
  screen: "mod-manager", index: 2, key: "fixture", revision: 3, records: 12
});

test("the MOD-manager key follows the selected record, the list size and management revisions", () => {
  const base = key("package", PACKAGE_BASE);
  for (const [field, value] of [
    ["screen", "sandbox"], ["index", 3], ["key", "other"], ["revision", 4], ["records", 13]
  ]) {
    assert.notEqual(key("package", { ...PACKAGE_BASE, [field]: value }), base,
      `package key must change when ${field} changes to ${value}`);
  }
  for (const [field, value] of [["settingsPage", 2], ["musicShowFolders", true], ["detailed", true]]) {
    assert.equal(key("package", { ...PACKAGE_BASE, [field]: value }), base);
  }
});

test("a management mutation changes the package control composition and the key", () => {
  const record = { enabled: true, source: "bundled", key: "fixture" };
  const conflict = { ...record, source: "user", bundledCounterpart: { status: "integrity-mismatch" } };
  const base = packageMenuButtons(record, false, 0);
  const withBundled = packageMenuButtons(conflict, false, 0);
  assert.equal(withBundled.length, base.length + 1);
  assert.ok(withBundled.some(button => button.action === "bundled"));
  assert.notEqual(key("package", { ...PACKAGE_BASE, revision: 4 }), key("package", PACKAGE_BASE),
    "the mutation revision invalidates the cached plan");

  const empty = packageListRects(0, 0, 0);
  const one = packageListRects(1, 0, 0);
  assert.equal(empty.length, 0);
  assert.equal(one.length, 1);
  assert.notEqual(key("package", { ...PACKAGE_BASE, records: 0 }), key("package", PACKAGE_BASE));
});

// ---------------------------------------------------------------------------
// My World (workshop) menus

const WORKSHOP_ROWS = Array.from({ length: 20 }, (_, index) => [`row-${index}`, () => index]);
const WORKSHOP_BASE = Object.freeze({
  panel: "popit", panelKey: "popit", focus: 0, touch: true, input: "touch",
  mode: "god", formal: false, production: false, rows: 6
});

test("the workshop key follows the panel, its content key, the touch layout and the HUD composition", () => {
  const base = key("workshop", WORKSHOP_BASE);
  for (const [field, value] of [
    ["panel", "catalog"], ["panelKey", "catalog:all::" ], ["focus", 4], ["touch", false],
    ["input", "gamepad"], ["mode", "play"], ["formal", true], ["production", true], ["rows", 7]
  ]) {
    assert.notEqual(key("workshop", { ...WORKSHOP_BASE, [field]: value }), base,
      `workshop key must change when ${field} changes to ${value}`);
  }
  for (const [field, value] of [["settingsPage", 2], ["musicShowFolders", true], ["detailed", true]]) {
    assert.equal(key("workshop", { ...WORKSHOP_BASE, [field]: value }), base);
  }
});

test("the touch layout and the row count move the workshop menu rectangles", () => {
  const touch = rectsOf(menuRects({ panel: null, rows: WORKSHOP_ROWS, focus: 0, touch: true, top: 112 }));
  const desktop = rectsOf(menuRects({ panel: null, rows: WORKSHOP_ROWS, focus: 0, touch: false, top: 112 }));
  assert.notDeepEqual(desktop, touch, "the touch layout owns a taller row pitch");

  const many = rectsOf(menuRects({ panel: null, rows: WORKSHOP_ROWS, focus: 0, touch: true, top: 112 }));
  const few = rectsOf(menuRects({ panel: null, rows: WORKSHOP_ROWS.slice(0, 3), focus: 0, touch: true, top: 112 }));
  assert.notDeepEqual(few, many, "a shorter menu draws fewer rows");

  // Scrolling the window changes which rows are drawn, not where the rows are:
  // no need to re-search the placement for it.
  const start = menuRects({ panel: null, rows: WORKSHOP_ROWS, focus: 0, touch: true, scrollStart: 0, top: 112 });
  const scrolled = menuRects({ panel: null, rows: WORKSHOP_ROWS, focus: 0, touch: true, scrollStart: 4, top: 112 });
  assert.notDeepEqual(scrolled.map(row => row.index), start.map(row => row.index));
  assert.deepEqual(rectsOf(scrolled), rectsOf(start));
  assert.equal(key("workshop", { ...WORKSHOP_BASE, scrollStart: 4 }), key("workshop", WORKSHOP_BASE));
});

// ---------------------------------------------------------------------------
// player menus

test("the player-menu key follows the row count that selects the one/two-column layout", () => {
  assert.notEqual(key("player-menu", { rows: 7 }), key("player-menu", { rows: 6 }));
  assert.equal(key("player-menu", { rows: 6 }), key("player-menu", { rows: 6 }));
  for (const [field, value] of [["settingsPage", 1], ["uiSize", "large"], ["detailed", true]]) {
    assert.equal(key("player-menu", { rows: 6, [field]: value }), key("player-menu", { rows: 6 }));
  }
});

// ---------------------------------------------------------------------------
// main.js wiring

test("main.js derives the plan key from the dependency table and keeps the finite plan cache", () => {
  assert.match(mainSource, /import \{[\s\S]*?guidePlanStateKey[\s\S]*?\} from "\.\/guide-layout-state\.js";/);
  assert.match(mainSource, /import \{ effectMenuLayout, effectMenuRows, effectMenuPageStart, effectNumericField, effectRowPatch, effectRowValue \} from "\.\/audio3\/music-effects-menu\.js";/);
  assert.match(mainSource, /function modeGuideLayoutKind\(\) \{/);
  assert.match(mainSource, /function modeGuideLayoutValues\(kind\) \{/);
  assert.match(mainSource, /function modeGuideStateKey\(\) \{[\s\S]*?guidePlanStateKey\(\{ screen: state\.screen, kind, values: modeGuideLayoutValues\(kind\) \}\)/);
  assert.doesNotMatch(mainSource, /function workspaceMenuSignature\(\)/);
  // settings: page/focus/scroll window + UI/text size + phone + locale + input.
  assert.match(mainSource, /scrollStart: state\.settingsPagePositions\[state\.settingsPage\]\?\.top \?\? 0/);
  assert.match(mainSource, /uiSize: state\.settings\.uiSize/);
  assert.match(mainSource, /textSize: state\.settings\.textSize/);
  assert.match(mainSource, /locale: applicationLocalization\.locale/);
  // music-effect: basic/detailed + visible page + row height.
  assert.match(mainSource, /detailed: musicEffectDetailed/);
  assert.match(mainSource, /pageStart: effectMenuPageStart\(state\.screen, musicEffectFocus, musicEffectCssHeight\)/);
  assert.match(mainSource, /height: musicEffectCssHeight/);
  // music player: list/folder switch + list sizes + scale/large shell.
  assert.match(mainSource, /showFolders: state\.musicShowFolders/);
  assert.match(mainSource, /trackCount: musicReadViewSnapshot\("catalog"\)\?\.tracks\?\.length \?\? 0/);
  assert.match(mainSource, /folderCount: state\.musicFolders\?\.length \?\? 0/);
  assert.match(mainSource, /scale: uiSizeScale\(\)/);
  assert.match(mainSource, /large: Boolean\(state\.isCoarse \|\| window\.innerWidth < 900\)/);
  // MOD manager: install/remove/toggle revisions and record/list size.
  assert.match(mainSource, /revision: mod3PackageManager\.profile\?\.revision \?\? 0/);
  assert.match(mainSource, /records: mod3PackageManager\.records\?\.size \?\? 0/);
  // workshop: content key + scroll window validity inputs + HUD composition.
  assert.match(mainSource, /panelKey: workshop \? workshopPanelFocusKey\(workshop, workshop\.panel\) : ""/);
  assert.match(mainSource, /production: Boolean\(workshop\?\.editor\?\.production\)/);
  // The plan is still cached per state and never re-collected while the key holds.
  assert.match(mainSource, /if \(modeGuidePlacementResolved && modeGuidePlan && stateKey === modeGuidePlacementKey/);
  assert.match(mainSource, /modeGuidePlanShell && modeGuidePlanShell\.width === bounds\.width/);
  assert.match(mainSource, /modeGuidePlanShell\.height === bounds\.height && modeGuidePlanShell\.label === label/);
  assert.match(mainSource, /function clearModeGuidePlacement\(\) \{[\s\S]*?resetModeGuidePlan\(\);/);
  assert.match(mainSource, /function resetModeGuidePlan\(\) \{[\s\S]*?modeGuideFallbackReserve = false;/);
});
