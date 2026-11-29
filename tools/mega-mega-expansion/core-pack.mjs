// MME core package assembly.
//
// The core package keeps the A1 dependency contract (it imports the four host
// foundation packages, mods/mega-mega-expansion/core/manifest.json) and, as each
// category content Gate lands, pools that category's F3 Audio Scene
// (`as-tnn`, authoring/mme/audio/compiled/f3-atmosphere-audio.v1.json) and the
// CC0 audio assets it references. F3 closed the audio pool in the core package
// so that categories never copy the same WAV bytes; this module only fills it,
// one category at a time. Asset bytes are produced exactly like the F3 lab
// (one-shots verbatim, loops with the duplicated crossfade tail trimmed) and
// are not committed twice: only the scene JSON is committed under
// generated/mega-mega-expansion/core/.
import fs from "node:fs/promises";
import path from "node:path";
import { deterministicStoredZip } from "../fantasy-realms/build-packages.mjs";
import { packAssetBytes, F3_COMPILED_PATH } from "./atmosphere-audio.mjs";
import { ROOT, jsonText, sha256, GENERATED_DIRECTORY, CORE_PACKAGE_ID } from "./category-content.mjs";
import { stableStringify } from '../../src/mods3/hash.js';

export const CORE_SKELETON_MANIFEST = "mods/mega-mega-expansion/core/manifest.json";
export const CORE_GENERATED_DIRECTORY = `${GENERATED_DIRECTORY}/core`;
export const AUDIO_SCENE_FILE = "audio/scenes.json";

const readJson = async file => JSON.parse(await fs.readFile(path.join(ROOT, file), "utf8"));

function sceneAssetPaths(scene) {
  const paths = new Set();
  if (scene.bgm?.asset) paths.add(scene.bgm.asset);
  for (const key of ["ambientLoops", "biomeLoops", "intermittent", "positional"]) for (const row of scene[key] || []) if (row.asset) paths.add(row.asset);
  return [...paths].sort();
}

/**
 * @param {string[]} categoryIds categories whose Audio Scene is pooled (e.g. ["T01"])
 * @returns {{manifest, scenes, files, assets}} files = [path, Buffer|string] pack entries without assets
 */
export function mergeSharedResources(rows, label = 'Core resource') {
  const values = new Map();
  for (const row of rows) {
    if (!row?.id) throw new Error(`${label} requires an ID`);
    const existing = values.get(row.id);
    if (existing && stableStringify(existing) !== stableStringify(row)) throw new Error(`${label} ID conflict: ${row.id}`);
    if (!existing) values.set(row.id, row);
  }
  return [...values.values()].sort((a, b) => a.id.localeCompare(b.id));
}

export async function buildCoreModel(categoryIds, { sceneIds = null, sceneSources = [], version = '1.0.0' } = {}) {
  const skeleton = await readJson(CORE_SKELETON_MANIFEST);
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error('Explicit Core semantic version required');
  if (skeleton.id !== CORE_PACKAGE_ID || skeleton.version !== "1.0.0") throw new Error("Unexpected MME core package identity");
  const compiled = await readJson(F3_COMPILED_PATH);
  const wanted = new Set(sceneIds || categoryIds.map(id => `as-${id.toLowerCase()}`));
  const available = mergeSharedResources([...compiled.audioBundle.resources.audioScenes, ...sceneSources.flatMap(source => source.audioScenes || [])], 'Audio Scene');
  const scenes = available.filter(scene => wanted.has(scene.id));
  if (scenes.length !== wanted.size) throw new Error(`F3 compiled bundle lacks Audio Scenes for ${[...wanted].join(",")}`);
  const manifest = { ...skeleton, version };
  const files = [];
  const assets = [];
  if (scenes.length) {
    manifest.content = { audioScenes: AUDIO_SCENE_FILE };
    manifest.exports = { audioScene: scenes.map(scene => scene.id) };
    files.push([AUDIO_SCENE_FILE, jsonText(scenes)]);
    const assetRows = mergeSharedResources([...compiled.assetManifest.assets, ...sceneSources.flatMap(source => source.assets || [])].map(asset => ({ id: asset.plannedPath, asset })), 'Core asset path');
    const byPath = new Map(assetRows.map(({ id, asset }) => [id, asset]));
    const needed = [...new Set(scenes.flatMap(sceneAssetPaths))].sort();
    for (const plannedPath of needed) {
      const asset = byPath.get(plannedPath);
      if (!asset) throw new Error(`F3 asset manifest has no entry for ${plannedPath}`);
      assets.push({ plannedPath, asset });
    }
  }
  files.push(["manifest.json", jsonText(manifest)]);
  return { manifest, scenes, files, assets };
}

/** Materialize pooled asset bytes (verified against the F3 manifest hashes). */
export async function coreAssetEntries(model) {
  const entries = [];
  for (const { plannedPath, asset } of model.assets) {
    const { bytes } = await packAssetBytes(asset);
    if (sha256(bytes) !== asset.sha256 || bytes.length !== asset.bytes) throw new Error(`pooled audio asset drifted from the F3 manifest: ${plannedPath}`);
    entries.push([plannedPath, bytes]);
  }
  return entries;
}

export async function buildCoreZip(model) {
  const entries = [...model.files.map(([name, text]) => [name, Buffer.from(text, "utf8")]), ...await coreAssetEntries(model)];
  return { bytes: deterministicStoredZip(entries), entries };
}
