// Runtime loader shared by every category content Gate (tests, audits, previews).
//
// Loads the exact bundled host packages used by B6 plus the MME core and the
// requested category packages from dist/ through the real MOD3 inspector,
// resolver and Mod3Runtime — the same objects the product loads.
import fs from "node:fs/promises";
import path from "node:path";
import { inspectYuActionMod3 } from "../../src/mods3/package-loader.js";
import { resolveMod3Set } from "../../src/mods3/dependency-resolver.js";
import { Mod3Runtime } from "../../src/mods3/runtime.js";
import { createResearchAlgorithmKernelRegistry } from "../../src/worldgen45/research-algorithm-pack.js";
import { ROOT } from "./category-content.mjs";
import { CORE_FILE_NAME, DIST_DIRECTORY, POOLED_CORE_DIRECTORY, packageFileName } from "./build-category-package.mjs";

export const HOST_PACKAGES = Object.freeze([
  "dist/yu-standard-tiles/Yu-Standard-Tiles-1.1.0.yuactionmod",
  "dist/worldgen-biomes/WorldGen-Biomes-0.3.0.yuactionmod",
  "dist/worldgen45/worldgen-research-algorithms-1.0.0.yuactionmod",
  "dist/worldgen45-showcase/WorldGen45-Gate-N-Showcase-1.0.0.yuactionmod"
]);

async function localFile(relativePath) {
  const bytes = new Uint8Array(await fs.readFile(path.join(ROOT, relativePath)));
  return {
    name: path.basename(relativePath),
    size: bytes.length,
    async arrayBuffer() { return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength); }
  };
}

const memoryFile = (name, bytes) => ({ name, size: bytes.length, async arrayBuffer() { return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength); } });

/**
 * `built` ({ core: Uint8Array, categories: { T01: Uint8Array } }) loads in-memory freshly built packages instead of dist/,
 * so tests and audits never depend on a stale dist/mega-mega-expansion directory.
 */
export async function loadCategoryRuntime({ categories = ["T01"], worldSeed = 240725, built = null } = {}) {
  const hostFiles = await Promise.all(HOST_PACKAGES.map(localFile));
  const mmeFiles = built
    ? [memoryFile(CORE_FILE_NAME, built.core), ...categories.map(categoryId => memoryFile(packageFileName(categoryId), built.categories[categoryId]))]
    : await Promise.all([`${POOLED_CORE_DIRECTORY}/${CORE_FILE_NAME}`, ...categories.map(categoryId => `${DIST_DIRECTORY}/${packageFileName(categoryId)}`)].map(localFile));
  const packs = await Promise.all([...hostFiles, ...mmeFiles].map(file => inspectYuActionMod3(file, { allowLarge: true, deviceSupportsLargeImages: true })));
  const dispose = () => {
    for (const pack of packs) {
      pack.assetRegistry?.dispose?.();
      pack.archive?.dispose?.();
    }
  };
  try {
    const resolved = await resolveMod3Set(packs, worldSeed);
    const runtime = new Mod3Runtime({ algorithmKernelRegistry: createResearchAlgorithmKernelRegistry() });
    runtime.load(resolved);
    return {
      runtime,
      resolved,
      packages: packs.map(pack => ({ key: pack.key, integrity: pack.integrity })),
      dispose
    };
  } catch (error) {
    dispose();
    throw error;
  }
}
