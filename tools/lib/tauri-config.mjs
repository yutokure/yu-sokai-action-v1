// Effective Tauri configuration for build audits (Gate BR-X Phase C).
//
// Tauri merges the base tauri.conf.json with one platform file
// (tauri.windows.conf.json / tauri.android.conf.json) using JSON Merge Patch
// (RFC 7396): objects merge recursively, arrays and leaves are replaced, null
// deletes a key. This is what tauri_utils::config::parse::read_from does for
// build.rs embedding and what the CLI documents for its own config handling
// ("a platform-specific file is looked up and merged with the default file by
// default"). Audits and tests read the effective config through this module
// instead of asserting on the base file alone.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const DEFAULT_ROOT = path.resolve(HERE, "..", "..");

export const TAURI_PLATFORM_FILES = Object.freeze({
  windows: "tauri.windows.conf.json",
  android: "tauri.android.conf.json"
});

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

// JSON Merge Patch (RFC 7396) over JSON values. The patch wins on every
// conflict; a null patch value deletes the key.
export function mergePatch(target, patch) {
  if (!isPlainObject(patch)) return patch === undefined ? target : patch;
  const out = isPlainObject(target) ? { ...target } : {};
  for (const [key, value] of Object.entries(patch)) {
    if (value === null) delete out[key];
    // RFC 7396 recurses into an empty object when the target side is not an
    // object, so a patch object over a scalar/missing target still merges
    // (and a nested null still deletes) instead of being assigned verbatim.
    else if (isPlainObject(value)) out[key] = mergePatch(isPlainObject(out[key]) ? out[key] : {}, value);
    else out[key] = value;
  }
  return out;
}

export async function readTauriConfigFile({ root = DEFAULT_ROOT, file }) {
  return JSON.parse(await readFile(path.join(root, "src-tauri", file), "utf8"));
}

// Effective config for a platform: base merged with that platform's overlay
// (or the base alone when platform is null). Unknown platforms throw.
export async function readEffectiveTauriConfig({ root = DEFAULT_ROOT, platform = null } = {}) {
  const base = await readTauriConfigFile({ root, file: "tauri.conf.json" });
  if (platform === null || platform === undefined) return base;
  const overlayFile = TAURI_PLATFORM_FILES[platform];
  if (!overlayFile) throw new Error("unknown Tauri platform: " + String(platform));
  let overlay = null;
  try {
    overlay = await readTauriConfigFile({ root, file: overlayFile });
  } catch (error) {
    throw new Error("missing Tauri platform config " + overlayFile + ": " + String(error?.message || error));
  }
  return mergePatch(base, overlay);
}
