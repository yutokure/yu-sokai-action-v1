import { normalizeCombatPowerDisplayFormat } from "./combat-power.js";
import { resolvePublishedLocale } from "./localization/locales.js";

export const SETTINGS_SCHEMA_VERSION = 5;
export const LEGACY_VISUAL_QUALITIES = Object.freeze(["off", "light", "standard", "high"]);
export const ENVIRONMENT_VISUAL_QUALITIES = LEGACY_VISUAL_QUALITIES;
export const MOD_ENVIRONMENT_DENSITIES = Object.freeze(["hidden", "low", "medium", "high"]);
export const SCENE_ZOOM_MIN = 1;
export const SCENE_ZOOM_MAX = 2;
export const WORKSHOP_SCENE_ZOOM_MIN = 0.35;
export const WORKSHOP_SCENE_ZOOM_MAX = 3;
export const MAP_ZOOM_MIN = 1;
export const MAP_ZOOM_MAX = 5;
export const VIEW_ZOOM_KEYS = Object.freeze({
  workshopScene: "yu-sokai-action:view-zoom:workshop-scene",
  scene: "yu-sokai-action:view-zoom:scene",
  map: "yu-sokai-action:view-zoom:map"
});

export function normalizeZoom(value, minimum, maximum, fallback) {
  if (value === null || value === undefined || value === "") return fallback;
  const numeric = Number(value);
  return Number.isFinite(numeric) ? Math.max(minimum, Math.min(maximum, numeric)) : fallback;
}

const ZOOM_WRITE_DELAY_MS = 350;
const pendingZoomWrites = new Map();

function normalizeViewZoomPreference(view, value) {
  if (view === "scene") return normalizeZoom(value, SCENE_ZOOM_MIN, SCENE_ZOOM_MAX, null);
  if (view === "workshopScene") return normalizeZoom(value, WORKSHOP_SCENE_ZOOM_MIN, WORKSHOP_SCENE_ZOOM_MAX, 1);
  return normalizeZoom(value, MAP_ZOOM_MIN, MAP_ZOOM_MAX, 1);
}

export function normalizeViewZoomPreferences(raw) {
  return Object.fromEntries(Object.keys(VIEW_ZOOM_KEYS).map(view => [view, normalizeViewZoomPreference(view, raw?.[view])]));
}

function readStoredZoomPreferences(storage) {
  return Object.fromEntries(Object.entries(VIEW_ZOOM_KEYS).map(([view, key]) => [view, storage.getItem(key)]));
}

export function readViewZoomPreferences() {
  try {
    const raw = readStoredZoomPreferences(globalThis.localStorage);
    if (Object.values(raw).some(value => value !== null)) return normalizeViewZoomPreferences(raw);
  } catch {}
  return null;
}

export function initializeViewZoomPreferences(legacy) {
  let preferences = normalizeViewZoomPreferences({ ...legacy, workshopScene: legacy?.scene });
  try {
    const storage = globalThis.localStorage;
    const raw = readStoredZoomPreferences(storage);
    preferences = normalizeViewZoomPreferences({
      scene: raw.scene ?? legacy?.scene,
      workshopScene: raw.workshopScene ?? raw.scene ?? legacy?.scene,
      map: raw.map ?? legacy?.map
    });
    for (const [view, key] of Object.entries(VIEW_ZOOM_KEYS)) {
      if (raw[view] === null && storage.getItem(key) === null) storage.setItem(key, String(preferences[view]));
    }
    return normalizeViewZoomPreferences(readStoredZoomPreferences(storage));
  } catch {}
  return preferences;
}

function takePendingZoomWrite(view) {
  const pending = pendingZoomWrites.get(view);
  if (pending) {
    clearTimeout(pending.timer);
    pendingZoomWrites.delete(view);
  }
  return pending;
}

export function flushViewZoomPreferences(view) {
  if (view === undefined) {
    for (const pendingView of pendingZoomWrites.keys()) flushViewZoomPreferences(pendingView);
    return;
  }
  const pending = takePendingZoomWrite(view);
  if (!pending) return;
  let external;
  try {
    const storage = globalThis.localStorage;
    const key = VIEW_ZOOM_KEYS[view];
    const current = storage.getItem(key);
    if (current !== pending.baseline) external = normalizeViewZoomPreference(view, current);
    else if (current !== String(pending.zoom)) storage.setItem(key, String(pending.zoom));
  } catch {}
  if (external !== undefined) pending.onExternalChange(view, external);
}

export function queueViewZoomPreference(view, value, onExternalChange) {
  if (!Object.hasOwn(VIEW_ZOOM_KEYS, view)) return;
  const pending = takePendingZoomWrite(view);
  let baseline = pending?.baseline;
  if (!pending) {
    try { baseline = globalThis.localStorage.getItem(VIEW_ZOOM_KEYS[view]); }
    catch { return; }
  }
  const zoom = normalizeViewZoomPreference(view, value);
  const timer = setTimeout(() => flushViewZoomPreferences(view), ZOOM_WRITE_DELAY_MS);
  pendingZoomWrites.set(view, { zoom, baseline, timer, onExternalChange });
}

export function syncViewZoomPreference(event, apply) {
  // Check the latest stored value in case several events were queued while hidden.
  let updates;
  try {
    const storage = globalThis.localStorage;
    if (event.storageArea !== storage) return;
    updates = Object.entries(VIEW_ZOOM_KEYS)
      .filter(([, key]) => event.key === key || event.key === null)
      .map(([view, key]) => [view, storage.getItem(key)]);
  } catch { return; }
  for (const [view, current] of updates) {
    const pending = pendingZoomWrites.get(view);
    // An intervening write can be followed by another write back to our baseline.
    const leftBaseline = pending && event.oldValue === pending.baseline && event.newValue !== pending.baseline;
    if (pending && current === pending.baseline && !leftBaseline) continue;
    takePendingZoomWrite(view);
    apply(view, normalizeViewZoomPreference(view, current));
  }
}

export function normalizeLegacyVisualQuality(value, fallback = "standard") {
  return LEGACY_VISUAL_QUALITIES.includes(value) ? value : fallback;
}

export function normalizeEnvironmentVisualQuality(value, fallback = "standard") {
  return ENVIRONMENT_VISUAL_QUALITIES.includes(value) ? value : fallback;
}

function normalizeVolume(value, fallback = 1) {
  const numeric = Number(value ?? fallback);
  return Number.isFinite(numeric) ? Math.max(0, Math.min(1, numeric)) : fallback;
}

export function normalizeSettings(raw, defaults) {
  const source = raw && typeof raw === "object" ? raw : {};
  const base = defaults && typeof defaults === "object" ? defaults : {};
  const migratedQuality = source.environmentVisualQuality !== undefined
    ? normalizeEnvironmentVisualQuality(source.environmentVisualQuality, normalizeEnvironmentVisualQuality(base.environmentVisualQuality))
    : normalizeEnvironmentVisualQuality(source.legacyVisualQuality, normalizeEnvironmentVisualQuality(base.environmentVisualQuality));
  return {
    ...base,
    ...source,
    locale: resolvePublishedLocale(source.locale ?? base.locale),
    modEnvironmentFxEnabled: typeof source.modEnvironmentFxEnabled === "boolean" ? source.modEnvironmentFxEnabled : true,
    autoBattle: typeof source.autoBattle === "boolean" ? source.autoBattle : false,
    pointerMode: source.pointerMode === "move" || source.pointerMode === "attack" ? source.pointerMode : "attack",
    // environmentVisualQuality is the canonical setting.  The old key is
    // retained only as a read/write compatibility alias for saved settings.
    environmentVisualQuality: migratedQuality,
    legacyVisualQuality: normalizeLegacyVisualQuality(source.legacyVisualQuality, migratedQuality),
    modAudioVolume: normalizeVolume(source.modAudioVolume, base.modAudioVolume ?? 1),
    modAudioPauseMode: source.modAudioPauseMode === "pause" ? "pause" : "duck",
    audioMasterVolume: normalizeVolume(source.audioMasterVolume, base.audioMasterVolume ?? 1),
    audioBgmVolume: normalizeVolume(source.audioBgmVolume, base.audioBgmVolume ?? 1),
    audioEnvironmentVolume: normalizeVolume(source.audioEnvironmentVolume, base.audioEnvironmentVolume ?? 1),
    audioSfxVolume: normalizeVolume(source.audioSfxVolume, base.audioSfxVolume ?? 1),
    audioPauseMode: source.audioPauseMode === "pause" ? "pause" : "duck",
    combatPowerDisplayFormat: normalizeCombatPowerDisplayFormat(
      source.combatPowerDisplayFormat,
      normalizeCombatPowerDisplayFormat(base.combatPowerDisplayFormat)
    ),
    modEnvironmentDensity: MOD_ENVIRONMENT_DENSITIES.includes(source.modEnvironmentDensity)
      ? source.modEnvironmentDensity
      : MOD_ENVIRONMENT_DENSITIES.includes(base.modEnvironmentDensity) ? base.modEnvironmentDensity : "medium",
    reduceModDarkness: Boolean(source.reduceModDarkness ?? base.reduceModDarkness ?? false),
    reduceModFlashing: Boolean(source.reduceModFlashing ?? base.reduceModFlashing ?? true),
    reduceModGlow: Boolean(source.reduceModGlow ?? base.reduceModGlow ?? false),
    reduceModScreenEffects: Boolean(source.reduceModScreenEffects ?? base.reduceModScreenEffects ?? false),
    gamepad: { ...(base.gamepad || {}), ...(source.gamepad && typeof source.gamepad === "object" ? source.gamepad : {}) }
  };
}

export function createPreferences(settings) {
  return {
    schemaVersion: SETTINGS_SCHEMA_VERSION,
    settings: normalizeSettings(settings, settings)
  };
}

export function readStoredLocale(preferences, savedSettings) {
  const locale = (preferences?.schemaVersion >= 2 ? preferences.settings?.locale : undefined) ?? savedSettings?.locale;
  return locale == null ? undefined : resolvePublishedLocale(locale);
}

export function settingsFromStorage(preferences, savedSettings, defaults) {
  const preferred = preferences?.schemaVersion >= 2 && preferences.settings
    ? preferences.settings
    : savedSettings;
  const settings = normalizeSettings(preferred, defaults);
  return { ...settings, locale: readStoredLocale(preferences, savedSettings) ?? settings.locale };
}
