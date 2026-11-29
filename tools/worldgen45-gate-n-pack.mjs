import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { inspectYuActionMod3 } from "../src/mods3/package-loader.js";
import { deterministicStoredZip } from "./fantasy-realms/build-packages.mjs";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const PACK_ROOT = path.join(ROOT, "mods", "worldgen45-showcase");
export const DIST_ROOT = path.join(ROOT, "dist", "worldgen45-showcase");
export const VERSION = "1.0.0";
export const PACKAGE_NAME = `WorldGen45-Gate-N-Showcase-${VERSION}.yuactionmod`;
export const PACKAGE_PATH = path.join(DIST_ROOT, PACKAGE_NAME);

export const SOURCE_FILES = Object.freeze([
  "manifest.json",
  "biomes/showcase.json",
  "geography/landmasses/showcase.json",
  "geography/fields/showcase.json",
  "geography/features/showcase.json",
  "geography/biomes/showcase.json",
  "geography/ecotones/showcase.json",
  "worlds/geographies/showcase.json"
]);

const sha256 = value => createHash("sha256").update(value).digest("hex");
const json = value => `${JSON.stringify(value, null, 2)}\n`;

export const packageFile = bytes => ({
  name: PACKAGE_NAME,
  size: bytes.length,
  arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
});

export async function sourceEntries() {
  return Promise.all(SOURCE_FILES.map(async name => [
    name,
    await readFile(path.join(PACK_ROOT, ...name.split("/")))
  ]));
}

export async function buildGateNPackage({ write = true } = {}) {
  const entries = await sourceEntries();
  const bytes = deterministicStoredZip(entries);
  const pack = await inspectYuActionMod3(packageFile(bytes));
  try {
    const counts = {
      biome: 18,
      macroLandmass: 12,
      environmentalField: 120,
      macroFeatureNetwork: 33,
      biomeArchitecture: 16,
      ecotoneProfile: 16,
      worldGeography: 17
    };
    for (const [type, expected] of Object.entries(counts)) {
      if (pack.resourceSummary[type].length !== expected) {
        throw new Error(`Gate N ${type} count mismatch: ${pack.resourceSummary[type].length} !== ${expected}`);
      }
    }
    if (pack.warnings?.length) throw new Error(`Gate N package warnings: ${pack.warnings.join("; ")}`);
    const report = {
      schemaVersion: 1,
      product: "WorldGen 4.5 Gate N Showcase Worlds",
      pack: "worldgen45-showcase",
      version: VERSION,
      output: path.relative(ROOT, PACKAGE_PATH).replaceAll("\\", "/"),
      entries: entries.length,
      bytes: bytes.length,
      sha256: sha256(bytes),
      resources: counts,
      sourceFiles: SOURCE_FILES
    };
    if (write) {
      await mkdir(DIST_ROOT, { recursive: true });
      await writeFile(PACKAGE_PATH, bytes);
      await writeFile(path.join(DIST_ROOT, "build.json"), json(report));
    }
    return { ...report, bytes, entries };
  } finally {
    pack.assetRegistry?.dispose?.();
    pack.archive?.dispose?.();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = await buildGateNPackage();
  console.log(JSON.stringify({ ...result, bytes: undefined, entries: undefined }, null, 2));
}
