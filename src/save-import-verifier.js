// MEX-11.8 save import / first-load verifier (mex112.save-import.v1). It runs
// on the real supported import and continue path, before the restored run is
// committed, and reports exact codes: E_SAVE_CORRUPT, E_SAVE_VERSION,
// E_SAVE_PACKAGE, E_SAVE_SEED and E_SAVE_FLOOR.
export const SAVE_IMPORT_VERIFIER = "mex112.save-import.v1";

export function saveError(code, message) {
  const error = new Error(message);
  error.code = code;
  error.verifierId = SAVE_IMPORT_VERIFIER;
  return error;
}

// Runtime MOD set hash = `<resolved base>[.<seed hex>][.<appearance parts>]`.
// The base names the resolved package set; the seed part is the checkpoint
// seed (absent when the seed equals the resolve seed).
export function splitModSetHash(value) {
  const [base = null, second = null, ...rest] = String(value || "").split(".");
  const seedPart = second && /^[0-9a-f]{8}$/.test(second) ? second : null;
  return { base, seedPart, appearance: [seedPart ? null : second, ...rest].filter(Boolean).join(".") };
}

export function classifyCheckpointPackageMismatch({ saved, expected, savedPackKeys, activePackKeys }) {
  const a = splitModSetHash(saved), b = splitModSetHash(expected);
  const samePacks = savedPackKeys.length === activePackKeys.length && savedPackKeys.every(key => activePackKeys.includes(key));
  if (!samePacks || a.base !== b.base || a.appearance !== b.appearance) return "E_SAVE_PACKAGE";
  return a.seedPart !== b.seedPart ? "E_SAVE_SEED" : "E_SAVE_PACKAGE";
}

// The restored runtime must be exactly the checkpoint's run position before
// the continue is committed.
export function verifyFirstLoadRestoration(checkpoint, runtime) {
  if (runtime.floor !== checkpoint.floor) throw saveError("E_SAVE_FLOOR", `restored Floor ${runtime.floor} is not the checkpoint Floor ${checkpoint.floor}`);
  if (runtime.seed !== checkpoint.seed) throw saveError("E_SAVE_SEED", `restored seed ${runtime.seed} is not the checkpoint seed ${checkpoint.seed}`);
  if (runtime.explorationMode !== checkpoint.explorationMode || runtime.world !== checkpoint.world || runtime.dungeon !== checkpoint.dungeon
    || runtime.entryMode !== checkpoint.entryMode) throw saveError("E_SAVE_FLOOR", "restored run position/mode is not the checkpoint's");
  return true;
}
