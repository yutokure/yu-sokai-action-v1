import { applicationLocalization, localeProfile, t } from "./localization/index.js";
import { languageCopy } from "./localization/language-copy.js";
import "./localization/ja-support-screens.js";
import { normalizeEnvironmentVisualQuality } from "./settings.js";

export const SETTINGS_ENTRY_IDS = Object.freeze([
  "effects", "screen-shake", "auto-attack", "damage-numbers", "enemy-labels", "aim-assist",
  "gamepad-rumble", "invert-y", "minimap-enemies", "minimap-stairs", "on-clear", "text-size", "ui-size",
  "environment-quality", "mod-volume", "pause-mod-audio", "particle-density", "reduce-darkness",
  "reduce-flashing", "reduce-glow", "reduce-screen-effects", "auto-battle", "pointer-mode", "export-save",
  "import-save", "master-volume", "bgm-volume", "environment-volume", "sfx-volume", "pause-bgm", "mod-environment-fx",
  "language"
]);
export const LANGUAGE_SETTING_INDEX = SETTINGS_ENTRY_IDS.indexOf("language");

function text(key) {
  return t("settings.value." + key);
}

function toggle(value, enabled = "on", disabled = "off") {
  return [text(value ? enabled : disabled), { kind: "toggle", checked: value }];
}

function volume(value) {
  const label = value === 0 ? text("mute")
    : t("settings.value.volume", { volume: String(Math.round(value * 100)) });
  return [label, { kind: "volume", ratio: value }];
}

const enemyLabels = { important: "important-only", always: "always", off: "hidden" };

export function settingsEntries(settings, { dataTransfer, clearBehavior }) {
  const importState = dataTransfer?.pending ? "pending" : dataTransfer?.reading ? "reading" : "json-file";
  const entries = [
    [text(settings.effects === "high" ? "high-token" : "low-token")],
    toggle(settings.screenShake),
    toggle(settings.autoAttack),
    toggle(settings.damageNumbers, "always", "hidden"),
    [text(enemyLabels[settings.enemyLabels] || "important-only")],
    [text(settings.gamepad.aimAssist)],
    toggle(settings.gamepad.rumble),
    toggle(settings.gamepad.invertY),
    toggle(settings.minimapEnemyRoute),
    toggle(settings.minimapStairsRoute),
    [text(clearBehavior === "title" ? "go-to-title" : clearBehavior)],
    [text(settings.textSize)],
    [text(settings.uiSize)],
    [text(normalizeEnvironmentVisualQuality(settings.environmentVisualQuality))],
    volume(settings.modAudioVolume),
    [text(settings.modAudioPauseMode === "pause" ? "stop" : "reduced-volume")],
    [text(settings.modEnvironmentDensity)],
    toggle(settings.reduceModDarkness),
    toggle(settings.reduceModFlashing),
    toggle(settings.reduceModGlow),
    toggle(settings.reduceModScreenEffects),
    toggle(settings.autoBattle),
    [text(settings.pointerMode === "move" ? "move-to-point" : "attack")],
    [text("json-file"), { kind: "data" }],
    [text(importState), { kind: "data", busy: importState === "reading", destructive: importState === "pending" }],
    volume(settings.audioMasterVolume),
    volume(settings.audioBgmVolume),
    volume(settings.audioEnvironmentVolume),
    volume(settings.audioSfxVolume),
    [text(settings.audioPauseMode === "pause" ? "stop" : "reduced-volume")],
    toggle(settings.modEnvironmentFxEnabled !== false)
  ];
  const translated = entries.map(([value, state], id) => ({
    label: t("settings." + SETTINGS_ENTRY_IDS[id] + ".label"),
    value,
    kind: "choice",
    ...state
  }));
  translated.push({
    label: languageCopy(applicationLocalization.locale).title,
    value: localeProfile(settings.locale).nativeName,
    kind: "choice"
  });
  return translated;
}
