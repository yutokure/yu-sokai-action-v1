import { inspectYuActionMod3 } from "../mods3/package-loader.js";
import { resolveMod3Set } from "../mods3/dependency-resolver.js";
import { Mod3Runtime } from "../mods3/runtime.js";
import { createResearchAlgorithmKernelRegistry } from "./research-algorithm-pack.js";

export const RESEARCH_LAB_PACK_URLS = Object.freeze([
  Object.freeze({ path: "./dist/yu-standard-tiles/Yu-Standard-Tiles-1.1.0.yuactionmod", allowLarge: true }),
  Object.freeze({ path: "./dist/worldgen-biomes/WorldGen-Biomes-0.3.0.yuactionmod", allowLarge: false }),
  Object.freeze({ path: "./dist/worldgen45/worldgen-research-algorithms-1.0.0.yuactionmod", allowLarge: false }),
  Object.freeze({ path: "./dist/worldgen45-showcase/WorldGen45-Gate-N-Showcase-1.0.0.yuactionmod", allowLarge: false })
]);

function packFile(path, bytes) {
  const name = path.split("/").at(-1);
  return {
    name,
    size: bytes.byteLength,
    arrayBuffer: async () => bytes.slice(0)
  };
}
async function fetchFixedPack(entry) {
  const url = new URL(entry.path, document.baseURI);
  if (url.origin !== location.origin || url.protocol !== location.protocol || url.pathname.includes("..")) {
    throw new Error("Research Lab pack URLは同一originの固定パスである必要があります");
  }
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) throw new Error(`Research Lab packを読み込めません: ${response.status}`);
  return { entry, file: packFile(entry.path, await response.arrayBuffer()) };
}

export async function loadResearchLabBrowserRuntime({ worldSeed = 4511 } = {}) {
  const files = await Promise.all(RESEARCH_LAB_PACK_URLS.map(fetchFixedPack));
  const packs = await Promise.all(files.map(({ entry, file }) => inspectYuActionMod3(file, {
    allowLarge: entry.allowLarge,
    deviceSupportsLargeImages: true
  })));
  const resolved = await resolveMod3Set(packs, worldSeed);
  const runtime = new Mod3Runtime({ algorithmKernelRegistry: createResearchAlgorithmKernelRegistry() });
  runtime.load(resolved);
  return Object.freeze({
    runtime,
    resolved,
    packs,
    dispose() {
      for (const pack of packs) {
        pack.assetRegistry?.dispose?.();
        pack.archive?.dispose?.();
      }
    }
  });
}
