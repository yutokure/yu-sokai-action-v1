// Fixed Map 200 distribution build (FM-30).
//
//   node tools/fixed-map-200/build-distribution.mjs
//
// Packs the 20 committed fixed-map-200 packages (generated/fixed-map-200/<pack>/) into
// dist/fixed-map-200/<Pack>-<version>.yuactionmod with the same deterministic stored ZIP the other bundled
// packs use, strict-loads every archive, and checks it against the global catalog. dist/ is a gitignored
// build output; this only produces the input that tools/bundled-mods.mjs indexes and Tauri expands.
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { deterministicStoredZip } from "../fantasy-realms/build-packages.mjs";
import { inspectYuActionMod3 } from "../../src/mods3/package-loader.js";
import { auditCatalogStructure, buildGlobalCatalog, GENERATED_ROOT } from "./global-catalog.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
export const FIXED_MAP_200_DIST = path.join(ROOT, "dist", "fixed-map-200");

export function distributionFileName(pack) {
  return `Fixed-Map-200-${pack.authoringId}-${pack.manifest.version}.yuactionmod`;
}

async function folderEntries(root, relative = "") {
  const rows = [];
  for (const entry of await readdir(path.join(root, relative), { withFileTypes: true })) {
    const child = relative ? `${relative}/${entry.name}` : entry.name;
    if (entry.isDirectory()) rows.push(...await folderEntries(root, child));
    else if (!entry.name.endsWith(".yuactionmod")) rows.push([child, await readFile(path.join(root, child))]);
  }
  return rows;
}

const modFile = (name, bytes) => ({
  name,
  size: bytes.length,
  arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
});

// A plain page decodes collision / region PNGs through browser APIs. The fixed-tile packs carry none, so the
// strict load below needs no decoder; a pack that tries to use one fails here instead of being silently shimmed.
export async function buildFixedMap200Packages({ outputDirectory = FIXED_MAP_200_DIST, generatedRoot = GENERATED_ROOT } = {}) {
  const catalog = await buildGlobalCatalog({ generatedRoot });
  const findings = auditCatalogStructure(catalog);
  if (findings.length) throw new Error(`global catalog is invalid:\n${findings.map(item => `  ${item.code}: ${item.message}`).join("\n")}`);
  await mkdir(outputDirectory, { recursive: true });
  const reports = [];
  for (const pack of catalog.packs) {
    const entries = await folderEntries(path.join(generatedRoot, pack.runtimePackId));
    if (!entries.some(([name]) => name === "manifest.json")) throw new Error(`${pack.runtimePackId}: manifest.json is missing`);
    const bytes = deterministicStoredZip(entries);
    const name = distributionFileName(pack);
    await writeFile(path.join(outputDirectory, name), bytes);
    const loaded = await inspectYuActionMod3(modFile(name, bytes));
    try {
      if (loaded.id !== pack.runtimePackId || loaded.version !== pack.manifest.version) throw new Error(`${name}: loaded identity ${loaded.id}@${loaded.version} differs from the catalog`);
      const fixedMaps = loaded.resourceSummary?.fixedMap || [];
      const expected = pack.maps.map(map => map.qualifiedId);
      if (JSON.stringify([...fixedMaps].sort()) !== JSON.stringify([...expected].sort())) throw new Error(`${name}: loaded fixedMap resources differ from the catalog`);
    } finally {
      loaded.assetRegistry?.dispose?.();
      loaded.archive?.dispose?.();
    }
    reports.push({ pack: pack.runtimePackId, version: pack.manifest.version, file: name, bytes: bytes.length, entries: entries.length, maps: pack.maps.length });
  }
  await writeFile(path.join(outputDirectory, "package-build.json"), `${JSON.stringify(reports, null, 2)}\n`);
  return reports;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log(JSON.stringify(await buildFixedMap200Packages(), null, 2));
}
