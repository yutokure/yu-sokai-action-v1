import test from "node:test";
import assert from "node:assert/strict";
import {
  SETTINGS_SCHEMA_VERSION,
  VIEW_ZOOM_KEYS,
  createPreferences,
  flushViewZoomPreferences,
  initializeViewZoomPreferences,
  normalizeLegacyVisualQuality,
  normalizeViewZoomPreferences,
  queueViewZoomPreference,
  readViewZoomPreferences,
  settingsFromStorage,
  syncViewZoomPreference
} from "../src/settings.js";

test("ordinary play, editing, and the full map have independent zoom bounds", () => {
  assert.deepEqual(normalizeViewZoomPreferences(), { scene: null, workshopScene: 1, map: 1 });
  assert.deepEqual(normalizeViewZoomPreferences({ scene: 1.4, workshopScene: 0.5, map: 2.5 }),
    { scene: 1.4, workshopScene: 0.5, map: 2.5 });
  assert.deepEqual(normalizeViewZoomPreferences({ scene: 0.8, workshopScene: 0.1, map: 6 }),
    { scene: 1, workshopScene: 0.35, map: 5 });
  assert.deepEqual(normalizeViewZoomPreferences({ scene: 3, workshopScene: 4, map: 0 }),
    { scene: 2, workshopScene: 3, map: 1 });
  assert.deepEqual(normalizeViewZoomPreferences({ scene: "invalid", workshopScene: "invalid" }),
    { scene: null, workshopScene: 1, map: 1 });
});

function zoomStorage(t, initial = {}) {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const values = new Map(Object.entries(initial).map(([view, value]) => [VIEW_ZOOM_KEYS[view], String(value)]));
  const writes = [];
  const storage = {
    getItem(key) { return values.get(key) ?? null; },
    setItem(key, value) {
      writes.push([key, value]);
      values.set(key, value);
    }
  };
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: storage });
  t.after(() => {
    flushViewZoomPreferences();
    if (descriptor) Object.defineProperty(globalThis, "localStorage", descriptor);
    else delete globalThis.localStorage;
  });
  return { storage, values, writes };
}

test("zoom initializes once from legacy saves and preserves subsequent independent values", t => {
  const { storage, writes } = zoomStorage(t);
  assert.equal(readViewZoomPreferences(), null);
  assert.deepEqual(initializeViewZoomPreferences({ scene: 1.42, map: 2.5 }),
    { scene: 1.42, workshopScene: 1.42, map: 2.5 });
  storage.setItem(VIEW_ZOOM_KEYS.workshopScene, "0.6");
  storage.setItem(VIEW_ZOOM_KEYS.scene, "1.7");
  const count = writes.length;
  const expected = { scene: 1.7, workshopScene: 0.6, map: 2.5 };
  assert.deepEqual(initializeViewZoomPreferences({ scene: 1, map: 1 }), expected);
  assert.deepEqual(readViewZoomPreferences(), expected);
  assert.equal(writes.length, count);
});

test("zoom normalizes the old shared setting and initializes editing before clamping play", t => {
  const { storage, values } = zoomStorage(t);
  assert.deepEqual(initializeViewZoomPreferences(), { scene: null, workshopScene: 1, map: 1 });
  assert.deepEqual(initializeViewZoomPreferences({ scene: 1.8, map: 4 }),
    { scene: null, workshopScene: 1, map: 1 });
  for (const [oldValue, expected] of [[0.5, 1], [2.8, 2]]) {
    storage.setItem(VIEW_ZOOM_KEYS.scene, String(oldValue));
    values.delete(VIEW_ZOOM_KEYS.workshopScene);
    assert.deepEqual(initializeViewZoomPreferences({ scene: 1.8, map: 4 }),
      { scene: expected, workshopScene: oldValue, map: 1 });
    assert.equal(storage.getItem(VIEW_ZOOM_KEYS.scene), String(oldValue));
    assert.equal(readViewZoomPreferences().scene, expected);
  }
});

test("initialization preserves a preference written by another tab during migration", t => {
  const { storage, values, writes } = zoomStorage(t, { scene: 0.5, map: 1 });
  const originalGet = storage.getItem;
  storage.getItem = key => {
    if (key === VIEW_ZOOM_KEYS.map) values.set(VIEW_ZOOM_KEYS.scene, "1.8");
    return originalGet(key);
  };
  assert.deepEqual(initializeViewZoomPreferences(), { scene: 1.8, workshopScene: 0.5, map: 1 });
  assert.deepEqual(writes, [[VIEW_ZOOM_KEYS.workshopScene, "0.5"]]);
});

test("zoom writes debounce per key and explicit flush commits the last pending value", t => {
  const { writes } = zoomStorage(t, { scene: 1, workshopScene: 1, map: 1 });
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const noConflict = () => assert.fail("Unexpected zoom conflict");
  queueViewZoomPreference("scene", 1.2, noConflict);
  t.mock.timers.tick(250);
  queueViewZoomPreference("scene", 1.6, noConflict);
  queueViewZoomPreference("workshopScene", 0.4, noConflict);
  t.mock.timers.tick(349);
  assert.deepEqual(writes, []);
  flushViewZoomPreferences("workshopScene");
  assert.deepEqual(writes, [[VIEW_ZOOM_KEYS.workshopScene, "0.4"]]);
  t.mock.timers.tick(1);
  assert.deepEqual(writes, [[VIEW_ZOOM_KEYS.workshopScene, "0.4"], [VIEW_ZOOM_KEYS.scene, "1.6"]]);
  assert.deepEqual(readViewZoomPreferences(), { scene: 1.6, workshopScene: 0.4, map: 1 });
});

test("cross-tab updates cancel only a conflicting pending key, even before event delivery", t => {
  const { storage, values, writes } = zoomStorage(t, { scene: 1, workshopScene: 1, map: 1 });
  const seen = [];
  const accept = (view, value) => seen.push([view, value]);
  queueViewZoomPreference("scene", 1.4, accept);
  queueViewZoomPreference("workshopScene", 0.5, accept);
  queueViewZoomPreference("map", 3, accept);
  values.set(VIEW_ZOOM_KEYS.scene, "1.8");
  values.set(VIEW_ZOOM_KEYS.map, "2");
  syncViewZoomPreference({ storageArea: storage, key: VIEW_ZOOM_KEYS.scene }, accept);
  assert.deepEqual(seen, [["scene", 1.8]]);
  assert.deepEqual(writes, []);
  flushViewZoomPreferences();
  assert.deepEqual(seen, [["scene", 1.8], ["map", 2]]);
  assert.deepEqual(writes, [[VIEW_ZOOM_KEYS.workshopScene, "0.5"]]);
  assert.deepEqual(readViewZoomPreferences(), { scene: 1.8, workshopScene: 0.5, map: 2 });
});

test("an older storage event cannot discard an edit made against the latest value", t => {
  const { storage, values, writes } = zoomStorage(t, { scene: 1 });
  values.set(VIEW_ZOOM_KEYS.scene, "1.8");
  const noConflict = () => assert.fail("Should keep the edit made after the external write");
  queueViewZoomPreference("scene", 1.6, noConflict);
  syncViewZoomPreference({ storageArea: storage, key: VIEW_ZOOM_KEYS.scene, newValue: "1.8" }, noConflict);
  flushViewZoomPreferences();
  assert.deepEqual(writes, [[VIEW_ZOOM_KEYS.scene, "1.6"]]);
});

test("queued events reveal a conflicting write followed by a return to the baseline", t => {
  const { storage, writes } = zoomStorage(t, { scene: 1.6 });
  const seen = [];
  const accept = (view, value) => seen.push([view, value]);
  queueViewZoomPreference("scene", 1.8, accept);
  syncViewZoomPreference({ storageArea: storage, key: VIEW_ZOOM_KEYS.scene, oldValue: "1.6", newValue: "2" }, accept);
  syncViewZoomPreference({ storageArea: storage, key: VIEW_ZOOM_KEYS.scene, oldValue: "2", newValue: "1.6" }, accept);
  flushViewZoomPreferences();
  assert.deepEqual(seen, [["scene", 1.6], ["scene", 1.6]]);
  assert.deepEqual(writes, []);
});

test("storage read, write, and access errors keep zoom usable in memory", t => {
  const { storage } = zoomStorage(t);
  const fail = () => { throw new Error("storage unavailable"); };
  const noConflict = () => assert.fail("Read failures should leave the current zoom in memory");
  storage.setItem = fail;
  assert.deepEqual(initializeViewZoomPreferences({ scene: 1.5, map: 3 }),
    { scene: 1.5, workshopScene: 1.5, map: 3 });
  queueViewZoomPreference("scene", 1.6, noConflict);
  assert.doesNotThrow(() => flushViewZoomPreferences());
  storage.getItem = fail;
  assert.doesNotThrow(() => queueViewZoomPreference("workshopScene", 0.4, noConflict));
  Object.defineProperty(globalThis, "localStorage", { configurable: true, get: fail });
  assert.equal(readViewZoomPreferences(), null);
  assert.doesNotThrow(() => syncViewZoomPreference({ storageArea: storage, key: null }, noConflict));
});

test("legacy visual quality defaults and invalid values normalize to standard", () => {
  assert.equal(normalizeLegacyVisualQuality(undefined), "standard");
  assert.equal(normalizeLegacyVisualQuality("ultra"), "standard");
  assert.equal(normalizeLegacyVisualQuality("off"), "off");
  assert.equal(normalizeLegacyVisualQuality("high"), "high");
});

test("preferences storage wins over legacy save settings without sharing gamepad state", () => {
  const defaults = { legacyVisualQuality: "standard", effects: "high", gamepad: { rumble: true } };
  const loaded = settingsFromStorage(
    { schemaVersion: SETTINGS_SCHEMA_VERSION, settings: { legacyVisualQuality: "light", gamepad: { rumble: false } } },
    { legacyVisualQuality: "high", effects: "low" },
    defaults
  );
  assert.equal(loaded.legacyVisualQuality, "light");
  assert.equal(loaded.effects, "high");
  assert.equal(loaded.gamepad.rumble, false);
  loaded.gamepad.rumble = true;
  assert.equal(defaults.gamepad.rumble, true);
  assert.equal(createPreferences(loaded).schemaVersion, 5);
});

test("audio volume settings default to 1, clamp to 0..1, and normalize pause mode", () => {
  const defaults = { gamepad: {} };
  const loaded = settingsFromStorage(null, {
    audioMasterVolume: 2,
    audioBgmVolume: -1,
    audioEnvironmentVolume: .5,
    audioSfxVolume: "loud",
    audioPauseMode: "pause"
  }, defaults);
  assert.equal(loaded.audioMasterVolume, 1);
  assert.equal(loaded.audioBgmVolume, 0);
  assert.equal(loaded.audioEnvironmentVolume, .5);
  assert.equal(loaded.audioSfxVolume, 1);
  assert.equal(loaded.audioPauseMode, "pause");
  const fallback = settingsFromStorage(null, { audioPauseMode: "stop" }, defaults);
  assert.equal(fallback.audioPauseMode, "duck");
  assert.equal(fallback.audioMasterVolume, 1);
});

test("navigation settings default safely and reject invalid legacy values", () => {
  const defaults = { autoBattle: false, pointerMode: "attack", gamepad: {} };
  const legacy = settingsFromStorage(null, { effects: "low" }, defaults);
  assert.equal(legacy.autoBattle, false);
  assert.equal(legacy.pointerMode, "attack");
  const invalid = settingsFromStorage(null, { autoBattle: "yes", pointerMode: "teleport" }, defaults);
  assert.equal(invalid.autoBattle, false);
  assert.equal(invalid.pointerMode, "attack");
  const enabled = settingsFromStorage(null, { autoBattle: true, pointerMode: "move" }, defaults);
  assert.equal(enabled.autoBattle, true);
  assert.equal(enabled.pointerMode, "move");
});

test("legacy save settings migrate when preferences are missing", () => {
  const loaded = settingsFromStorage(null, { legacyVisualQuality: "off", effects: "low" }, { legacyVisualQuality: "standard", effects: "high", gamepad: {} });
  assert.equal(loaded.legacyVisualQuality, "off");
  assert.equal(loaded.effects, "low");
});

test("combat power display format is the only combat-power setting persisted", () => {
  const defaults = { combatPowerDisplayFormat: "scientific", gamepad: {} };
  const loaded = settingsFromStorage(null, { combatPowerDisplayFormat: "manoku" }, defaults);
  assert.equal(loaded.combatPowerDisplayFormat, "manoku");
  assert.equal(settingsFromStorage(null, { combatPowerDisplayFormat: "invalid" }, defaults).combatPowerDisplayFormat, "scientific");
  assert.equal(createPreferences(loaded).settings.combatPowerDisplayFormat, "manoku");
});

test("MOD 3 accessibility preferences normalize independently and default safely", () => {
  const defaults = {
    modEnvironmentDensity: "medium",
    reduceModDarkness: false,
    reduceModFlashing: true,
    reduceModGlow: false,
    reduceModScreenEffects: false,
    gamepad: {}
  };
  const loaded = settingsFromStorage(null, {
    modEnvironmentDensity: "hidden",
    reduceModDarkness: true,
    reduceModFlashing: false,
    reduceModGlow: true,
    reduceModScreenEffects: true
  }, defaults);
  assert.equal(loaded.modEnvironmentDensity, "hidden");
  assert.equal(loaded.reduceModDarkness, true);
  assert.equal(loaded.reduceModFlashing, false);
  assert.equal(loaded.reduceModGlow, true);
  assert.equal(loaded.reduceModScreenEffects, true);
  const invalid = settingsFromStorage(null, { modEnvironmentDensity: "extreme" }, defaults);
  assert.equal(invalid.modEnvironmentDensity, "medium");
});
