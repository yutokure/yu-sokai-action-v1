import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { inspectYuActionMod3 } from "../src/mods3/package-loader.js";
import { resolveMod3Set } from "../src/mods3/dependency-resolver.js";
import { Mod3Runtime } from "../src/mods3/runtime.js";
import { createResearchAlgorithmKernelRegistry } from "../src/worldgen45/research-algorithm-pack.js";
import { deterministicStoredZip } from "./fantasy-realms/build-packages.mjs";
import { PACK_ROOT, buildGateNPackage, packageFile as showcasePackageFile } from "./worldgen45-gate-n-pack.mjs";

export const ROOT = path.resolve(PACK_ROOT, "..", "..");
export const GATE_N_CATALOG_ROOT = path.join(PACK_ROOT, "catalog");
export const GATE_N_SEED = 4511;

async function walkFiles(directory, prefix = "") {
  const entries = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) entries.push(...await walkFiles(absolute, relative));
    else entries.push([relative.replaceAll("\\", "/"), absolute]);
  }
  return entries;
}

export async function directoryPackage(directory, { includeAssets = false } = {}) {
  const manifest = JSON.parse(await readFile(path.join(directory, "manifest.json"), "utf8"));
  const names = new Set(["manifest.json"]);
  for (const value of Object.values(manifest.content || {})) {
    for (const name of Array.isArray(value) ? value : [value]) names.add(name);
  }
  if (includeAssets) {
    for (const [name] of await walkFiles(path.join(directory, "assets")).catch(() => [])) names.add(`assets/${name}`);
  }
  const entries = await Promise.all([...names].sort().map(async name => [
    name,
    await readFile(path.join(directory, ...name.split("/")))
  ]));
  const bytes = deterministicStoredZip(entries);
  return {
    manifest,
    bytes,
    file: {
      name: `${manifest.id}.yuactionmod`,
      size: bytes.length,
      arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
    }
  };
}

export async function readGateNCatalog(name) {
  return JSON.parse(await readFile(path.join(GATE_N_CATALOG_ROOT, name), "utf8"));
}

export async function loadGateNRuntime({ worldSeed = GATE_N_SEED } = {}) {
  const showcaseBuild = await buildGateNPackage({ write: false });
  const [standardSource, biomesSource, researchSource] = await Promise.all([
    directoryPackage(path.join(ROOT, "generated", "yu-standard-tiles"), { includeAssets: true }),
    directoryPackage(path.join(ROOT, "mods", "worldgen-biomes")),
    directoryPackage(path.join(ROOT, "mods", "worldgen-research-algorithms"))
  ]);
  const showcaseSource = { bytes: showcaseBuild.bytes, file: showcasePackageFile(showcaseBuild.bytes) };
  const packs = await Promise.all([
    inspectYuActionMod3(standardSource.file, { allowLarge: true }),
    inspectYuActionMod3(biomesSource.file),
    inspectYuActionMod3(researchSource.file),
    inspectYuActionMod3(showcaseSource.file)
  ]);
  const resolved = await resolveMod3Set(packs, worldSeed);
  const runtime = new Mod3Runtime({ algorithmKernelRegistry: createResearchAlgorithmKernelRegistry() });
  runtime.load(resolved);
  return {
    runtime,
    resolved,
    packs,
    source: { showcaseBuild, standardSource, biomesSource, researchSource },
    dispose() {
      for (const pack of packs) {
        pack.assetRegistry?.dispose?.();
        pack.archive?.dispose?.();
      }
    }
  };
}

export function stageData(view) {
  return {
    landmass: view.landmassSnapshot.value,
    fields: Object.fromEntries(Object.entries(view.fieldSnapshots).map(([id, value]) => [id, value.value])),
    k1: Object.fromEntries(Object.entries(view.primaryNaturalFeatures).map(([id, value]) => [id, value.value])),
    biome: view.biomeAssignment.value,
    ecotones: Object.fromEntries(Object.entries(view.ecotonePlans).map(([id, value]) => [id, value.value])),
    k2: Object.fromEntries(Object.entries(view.secondaryFeatures).map(([id, value]) => [id, value.value]))
  };
}

export function plainData(value, seen = new WeakSet()) {
  if (value === null || typeof value !== "object") return true;
  if (ArrayBuffer.isView(value) || value instanceof ArrayBuffer) return false;
  if (seen.has(value)) return false;
  seen.add(value);
  const result = Array.isArray(value) || Object.getPrototypeOf(value) === Object.prototype;
  if (result) for (const child of Object.values(value)) if (!plainData(child, seen)) return false;
  seen.delete(value);
  return result;
}
