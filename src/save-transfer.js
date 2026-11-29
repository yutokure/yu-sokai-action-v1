import { t } from "./localization/index.js";
import "./localization/ja-save.js";
import { normalizeGenerationIdentity } from "./continue-checkpoint.js";
import { settingsFromStorage } from "./settings.js";
import { resolvePublishedLocale } from "./localization/locales.js";

export const SAVE_EXPORT_FORMAT = "yu-sokai-save";
export const SAVE_EXPORT_VERSION = 1;

export function buildSaveExport(save, preferences) {
  return {
    format: SAVE_EXPORT_FORMAT,
    version: SAVE_EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    save: save && typeof save === "object" && !Array.isArray(save) ? save : null,
    ...(preferences && typeof preferences === "object" && !Array.isArray(preferences)
      ? { preferences }
      : {})
  };
}

// MEX-11.8: import failures carry the save-import verifier codes.
function importError(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
}

function validateDetailValues(draft) {
  if (!draft || typeof draft !== "object") return;
  for (const key of ["blockRangeVersion", "blockLevelMin", "blockLevelMax", "dungeon", "seed", "nested",
    "levelMin", "levelMax", "width", "height", "focus", "typeIndex", "blockIndex", "bookmarkIndex"]) Number(draft[key]);
  for (const key of ["world", "search", "mode", "blockSlot", "name"]) String(draft[key]);
  for (const weights of [draft.generationWeights, draft.generatorWeights]) {
    for (const weight of Object.values(weights ?? {})) Number(weight);
  }
}

function validateImportedSave({ save, preferences, clearReceipts }) {
  // Existing restore code accepts numeric strings and other coercible legacy
  // input. Exercise those reads without replacing values or interpreting opaque
  // adventure slots and extensions. JSON can shadow the conversion methods.
  const { player, viewZoom, blockDim, detailDraft } = save;
  for (const value of [player?.level, player?.exp, player?.kills]) {
    if (value != null && !Number.isFinite(Number(value))) throw new TypeError("Invalid player number");
  }
  for (const value of [save.dungeon, save.seed, save.generatorIndex, viewZoom?.scene, viewZoom?.map,
    blockDim?.nested, blockDim?.dimensionIndex, blockDim?.block1Index, blockDim?.block2Index, blockDim?.block3Index]) Number(value);
  normalizeGenerationIdentity(save.generationIdentity);
  const { gamepad } = settingsFromStorage(preferences, save.settings);
  for (const value of [gamepad.innerDeadzone, gamepad.outerDeadzone, gamepad.triggerThreshold]) Number(value);
  validateDetailValues(detailDraft);
  if (Array.isArray(detailDraft?.bookmarks)) for (const bookmark of detailDraft.bookmarks.slice(0, 30)) validateDetailValues(bookmark);
  for (const receipt of clearReceipts ?? []) {
    if (typeof receipt?.receiptId === "string") String(receipt.runtimeCommittedAt ?? "");
  }
}

export function parseSaveExport(text) {
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw importError("E_SAVE_CORRUPT", t("save.invalid-json"));
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw importError("E_SAVE_CORRUPT", t("save.invalid-format"));
  }
  if (parsed.format !== SAVE_EXPORT_FORMAT) {
    throw importError("E_SAVE_CORRUPT", t("save.wrong-game"));
  }
  if (parsed.version !== SAVE_EXPORT_VERSION) {
    throw importError("E_SAVE_VERSION", t("save.unsupported-version", { version: String(SAVE_EXPORT_VERSION) }));
  }
  if (!parsed.save || typeof parsed.save !== "object" || Array.isArray(parsed.save)) {
    throw importError("E_SAVE_CORRUPT", t("save.missing-progress"));
  }
  const result = { save: parsed.save };
  if (parsed.preferences && typeof parsed.preferences === "object" && !Array.isArray(parsed.preferences)) {
    result.preferences = parsed.preferences;
  }
  if (Array.isArray(parsed.clearReceipts)) result.clearReceipts = parsed.clearReceipts;
  try { validateImportedSave(result); }
  catch { throw importError("E_SAVE_CORRUPT", t("save.invalid-format")); }
  for (const settings of [result.save.settings, result.preferences?.settings]) {
    if (settings && Object.hasOwn(settings, "locale")) settings.locale = resolvePublishedLocale(settings.locale);
  }
  return result;
}

// A second file selection or leaving Settings releases the uncommitted read.
export async function readSelectedSaveFile(file, isCurrent) {
  let text;
  try { text = await file.text(); }
  catch (error) { if (isCurrent()) throw error; return null; }
  return isCurrent() ? { name: file.name, ...parseSaveExport(text) } : null;
}
