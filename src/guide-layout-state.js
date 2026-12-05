// The cache key for the player's-guide placement plan (DSR-03 / review #3 P2-01).
//
// `planGuidePlacement()` is expensive enough that main.js resolves one plan per
// state and re-applies it on later frames. That cache is only sound when the key
// covers every state that can move a hit-tested control of the current screen -
// and stays stable for everything else (a resolved plan must not be re-searched
// on unrelated changes).
//
// The dependency table below is that contract, one entry per screen-owned layout:
//   - `settings`      `settingsLayout()` (tabs/rows/scroll window; UI + text size)
//   - `workshop`      `menuRects()` + the workshop HUD/panel rows
//   - `music-player`  `musicPlayerLayout()` (list/folder switch, sizes, scale)
//   - `music-effects` `effectMenuLayout()` (basic/detailed, visible page, height)
//   - `package`       `packageMenuButtons()`/`packageListRects()` (MOD manager)
//   - `player-menu`   `playerMenuRects()` (row count selects one/two columns)
//   - `detail`        static hit-tested controls
//   - `none`          the screen reports no controls
//
// This module is pure data + serialization: it never reads the DOM, the canvas
// or the layout modules, so it can run every frame without touching layout.

/**
 * Which state values the hit-tested rectangles of each layout depend on.
 * Fields are read from the values object built by `modeGuideLayoutValues()`.
 */
export const GUIDE_LAYOUT_DEPENDENCIES = Object.freeze({
  settings: Object.freeze([
    "page", "focus", "scrollStart", "uiSize", "textSize", "smartphone", "locale", "input"
  ]),
  workshop: Object.freeze([
    "panel", "panelKey", "focus", "touch", "input", "mode", "formal", "production", "rows"
  ]),
  "music-player": Object.freeze([
    "page", "showFolders", "trackCount", "folderCount", "large", "scale"
  ]),
  "music-effects": Object.freeze(["page", "detailed", "pageStart", "height"]),
  package: Object.freeze(["screen", "index", "key", "revision", "records"]),
  "player-menu": Object.freeze(["rows"]),
  detail: Object.freeze([]),
  none: Object.freeze([])
});

function stableValue(value) {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "";
  if (typeof value === "boolean") return value ? "1" : "0";
  // Keep the '|' separator unambiguous for keys/locales that may contain it.
  return String(value).replace(/\|/gu, "¦");
}

/**
 * Serialize the layout inputs of one screen kind into a cache-key fragment.
 * Only the fields in `GUIDE_LAYOUT_DEPENDENCIES[kind]` participate, so state
 * owned by another screen can never evict the current plan.
 */
export function guideLayoutSignature(kind, values = {}) {
  const fields = GUIDE_LAYOUT_DEPENDENCIES[kind] ?? GUIDE_LAYOUT_DEPENDENCIES.none;
  return [kind, ...fields.map(field => `${field}=${stableValue(values[field])}`)].join("|");
}

/**
 * The plan cache key: the screen plus the layout signature of its controls.
 * The screen is always part of the key so a transition invalidates the plan even
 * when the layout input values happen to be identical.
 */
export function guidePlanStateKey({ screen = "", kind = "none", values = {} } = {}) {
  return `${stableValue(screen)}||${guideLayoutSignature(kind, values)}`;
}
