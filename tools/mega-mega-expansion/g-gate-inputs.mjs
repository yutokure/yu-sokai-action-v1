// Read-only inputs that every category content Gate takes from the closed F Track:
// the compiled F0–F2 Visual Scene bundle of a category and the F3 patches
// (audio binding) applied to its scenes.
import fs from "node:fs/promises";
import path from "node:path";
import { ROOT } from "./category-content.mjs";

export const F0_COMPILED = "authoring/mme/visuals/compiled/f0-visual-resources.v1.json";
const VISUAL_COMPILED = Object.freeze(["f0", "f1", "f2"].map(gate => `authoring/mme/visuals/compiled/${gate}-visual-resources.v1.json`));
export const F3_COMPILED = "authoring/mme/audio/compiled/f3-atmosphere-audio.v1.json";

const readJson = async file => JSON.parse(await fs.readFile(path.join(ROOT, file), "utf8"));

export async function loadVisualBundle(categoryId) {
  for (const file of VISUAL_COMPILED) {
    const compiled = await readJson(file);
    const bundle = compiled.bundles.find(entry => entry.categoryId === categoryId);
    if (bundle) return bundle;
  }
  throw new Error(`no compiled F-Track visual bundle for ${categoryId}`);
}

/** scene resource id -> F3 patch (only the fields F3 changes: audioScene, clamped fog speed). */
export async function loadScenePatches(categoryId) {
  const compiled = await readJson(F3_COMPILED);
  return new Map(compiled.sceneApplications.filter(row => row.categoryId === categoryId).map(row => [row.resourceId, row.patch]));
}
