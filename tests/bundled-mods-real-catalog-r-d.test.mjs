// Gate R-D integration / real catalog / closure harness (Manual Batch root
// fix, IMPLEMENTER 4 — R-D).
//
// R-D adds no new architecture: it drives the inherited Gate R-A (source /
// memory ownership), Gate R-B (Tauri distribution) and Gate R-C (storage
// ownership) contracts over the *real* official catalog — the 20 packs under
// assets/bundled-mods-index.json and the expanded tree the release ships —
// and pins the closure facts the final acceptance is written against:
//
//  R-D.1  20 packs detected / default-enabled / 0 quarantined / 0 dependency
//         errors, with the recorded fixed-set hash
//  R-D.2  the named catalog entries resolve real generators and resources
//         through Mod3Runtime, including a real gameplay world
//  R-D.3  no whole archive, no whole package and no media bytes stay resident
//         after the 20-pack startup (structural assertion, not a heap reading)
//  R-D.4  startup reads are the per-pack build catalog, the JSON definitions
//         and the fixed-map definition files: no display media (assets/**),
//         no large media, nothing read twice where metadata already answers
//  R-D.5  a real Realm asset materializes on demand and is released again
//         (boot -> not resident -> Realm load -> read -> URL -> dispose)
//  R-D.7  one physical copy: no bundled payload in frontendDist, no archive
//         bytes in IndexedDB, exactly one expanded resource root per pack
//  R-D.8  a Tauri product build without its bundled catalog is an explicit
//         degraded state, while a plain page keeps its documented fallback
//
// Scenario matrix (Given/When/Expected -> test):
//  1. real 20 pack catalog + staged tree / boot / all enabled, hash intact ->
//     R-D.1
//  2. real catalog / resolve named generators, recipes, compositions and
//     geography / documented definitions load and generate -> R-D.2
//  3. real 20 pack boot / inspect every loaded source object graph / no
//     archive, package or media buffer -> R-D.3
//  4. real 20 pack boot / classify the instrumented read log / metadata only,
//     assets/** untouched -> R-D.4
//  5. real realm pack / materialize one realm asset, then dispose / the read
//     happens once, the Blob URL is released, nothing stays resident -> R-D.5
//  6. real 20 pack boot / inspect storage + distribution / one physical copy,
//     zero IDB bytes, zero frontendDist payload -> R-D.7
//  7. Tauri product / bundled catalog missing / degraded state, never silent
//     success; plain page / missing bootstrap catalog / allowed fallback ->
//     R-D.8
//
// The resource tree and the dist build artifacts are generated output. When
// they are absent the evidence tests skip explicitly instead of pretending to
// cover the shipped catalog; the R-D.8 policy tests run everywhere.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";
import { MemoryMod3Repository, Mod3PackageManager } from "../src/mods3/package-store.js";
import { Mod3Runtime } from "../src/mods3/runtime.js";
import { normalizeBundledIndex, openBundledResourceArchive } from "../src/mods3/bundled-source.js";
import {
  BUNDLED_BOOT_DEGRADED,
  BUNDLED_BOOT_READY,
  BUNDLED_BOOT_WEB_FALLBACK,
  BUNDLED_BOOTSTRAP_INDEX_PATH,
  BUNDLED_INDEX_COMMAND,
  BUNDLED_INDEX_PATH,
  BUNDLED_READ_COMMAND,
  bundledSourceRequirement,
  resolveBundledResourceSource
} from "../src/mods3/bundled-resources.js";
import { normalizeArchivePath } from "../src/mods3/zip-reader.js";
import { MOD3_LIMITS } from "../src/mods3/constants.js";
import { BUNDLED_RESOURCE_TREE, auditBundledFrontendDistribution } from "../tools/lib/bundled-resources.mjs";
import { collectBuffers } from "./mod3-test-helpers.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");
const RESOURCE_TREE = path.join(ROOT, ...BUNDLED_RESOURCE_TREE.split("/"));
const INDEX_PATH = path.join(ROOT, "assets", "bundled-mods-index.json");
const MAIN_SOURCE = await readFile(path.join(ROOT, "src", "main.js"), "utf8");

// Recorded identity of the reference 20 pack set (Gate R-C handoff): the pack
// integrity is the .yuactionmod sha256, and this hash is what a checkpoint or
// reference lock taken against the shipped catalog carries.
const REFERENCE_MODSET_HASH = "383f818da4285bb076ea38a9a0a0f539a6097ba4515ac53e1473d213f3a41b8c";
const REFERENCE_WORLD_SEED = 20260921;
const EXPECTED_PACKS = 68;
const EXPECTED_RESTORE_ONLY = 14;
const NAMED_PACKS = [
  "yu-standard-tiles",
  "core-visual-showcase",
  "worldgen-biomes",
  "worldgen-research-algorithms",
  "worldgen45-showcase",
  "fantasy-realms-core",
  "fantasy-realms-golden-recipes",
  "fantasy-realms-worldgen-compositions"
];

const MEDIA_EXTENSION = /\.(png|webp|jpe?g|ogg|wav|mp3|webm)$/iu;

async function pathExists(target) {
  try {
    await stat(target);
    return true;
  } catch {
    return false;
  }
}

async function walkFiles(directory, prefix = "") {
  const out = [];
  let entries = [];
  try {
    entries = await readdir(directory, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const entry of entries) {
    const relative = prefix ? prefix + "/" + entry.name : entry.name;
    if (entry.isDirectory()) out.push(...await walkFiles(path.join(directory, entry.name), relative));
    else out.push(relative);
  }
  return out;
}

// Headless Node has no native image decoder, so mirror the decode shim the
// shipped audit tools use. Fixed-map collision / region masks are resource
// definitions the loader decodes while it builds a pack definition.
async function withPngDecodeShim(fn) {
  const prevBitmap = globalThis.createImageBitmap;
  const prevDocument = globalThis.document;
  globalThis.createImageBitmap = async blob => {
    const decoded = PNG.sync.read(Buffer.from(await blob.arrayBuffer()));
    return { width: decoded.width, height: decoded.height, data: decoded.data, close() {} };
  };
  globalThis.document = {
    createElement: type => {
      if (type !== "canvas") throw new Error("shim creates canvas only: " + type);
      let bitmap = null;
      return {
        width: 0,
        height: 0,
        getContext: () => ({
          drawImage(value) { bitmap = value; },
          getImageData() { return { data: (bitmap && bitmap.data) || new Uint8Array() }; }
        })
      };
    }
  };
  try {
    return await fn();
  } finally {
    if (prevBitmap === undefined) delete globalThis.createImageBitmap;
    else globalThis.createImageBitmap = prevBitmap;
    if (prevDocument === undefined) delete globalThis.document;
    else globalThis.document = prevDocument;
  }
}

// IndexedDB boundary guard: a bundled row may carry metadata and preferences
// only, never archive bytes or media (Gate R-C.6).
class TrackingRepository extends MemoryMod3Repository {
  constructor(rows = []) {
    super(rows);
  }
  async putMany(records) {
    for (const record of records) {
      if (record && record.source === "bundled") {
        assert.equal("bytes" in record, false, "bundled archive bytes must never reach IndexedDB: " + record.key);
      }
    }
    return super.putMany(records);
  }
}

// One instrumented reader over the real shipped tree: every request is
// recorded with the bytes it served, which is what makes "startup read only
// metadata" observable instead of a claim.
function createInstrumentedTreeReader({ reads }) {
  return async relativePath => {
    const requested = String(relativePath);
    const relative = requested.replace(/^bundled-mods\//u, "");
    const bytes = await readFile(path.join(RESOURCE_TREE, ...relative.split("/")));
    reads.push({ path: requested, bytes: bytes.length });
    return bytes;
  };
}

// The fixed-map definition files of one pack: the collision grid and region
// mask the loader decodes to build that fixed map. They are definition input,
// not display media, so they are the only non-JSON files startup may read.
function fixedMapDefinitionFiles(pack) {
  const files = new Set();
  for (const definition of pack.resources.get("fixedMap").values()) {
    for (const key of ["collision", "regionMap"]) {
      const value = definition?.imageMap?.[key];
      if (value) files.add(normalizeArchivePath(value));
    }
  }
  return files;
}

function packForResourcePath(boot, resourcePath) {
  for (const [key, pack] of boot.manager.loadedPacks) {
    const root = boot.manager.bundledCatalog.get(key)?.resourceRoot;
    if (root && resourcePath.startsWith(root + "/")) return { key, pack, relative: resourcePath.slice(root.length + 1) };
  }
  return null;
}

// Boot the real catalog from the shipped resource tree. Shared by the
// evidence tests (node:test runs them in file order) and closed by the file's
// after hook.
async function bootRealCatalog() {
  const index = JSON.parse(await readFile(INDEX_PATH, "utf8"));
  const entries = normalizeBundledIndex(index);
  const reads = [];
  const repository = new TrackingRepository();
  const manager = new Mod3PackageManager(repository, { worldSeed: REFERENCE_WORLD_SEED });
  const before = process.memoryUsage();
  const started = performance.now();
  const snapshot = await withPngDecodeShim(() => manager.initialize({
    allowLarge: true,
    deviceSupportsLargeImages: true,
    bundled: { index, openArchive: entry => openBundledResourceArchive(entry, { readFile: createInstrumentedTreeReader({ reads }) }) }
  }));
  const bootMs = performance.now() - started;
  const after = process.memoryUsage();
  const runtime = new Mod3Runtime();
  const catalog = runtime.load(manager.resolved);
  return {
    index,
    entries,
    reads,
    startupReads: [...reads],
    repository,
    manager,
    snapshot,
    runtime,
    catalog,
    bootMs,
    memory: {
      rssDelta: after.rss - before.rss,
      heapUsedDelta: after.heapUsed - before.heapUsed,
      arrayBuffersDelta: after.arrayBuffers - before.arrayBuffers,
      rss: after.rss,
      heapUsed: after.heapUsed,
      arrayBuffers: after.arrayBuffers
    }
  };
}

let realBootPromise = null;
function loadRealBoot() {
  if (!realBootPromise) realBootPromise = bootRealCatalog();
  return realBootPromise;
}

async function realBootOrSkip(t) {
  if (!(await pathExists(RESOURCE_TREE))) {
    t.skip("tauri-resources/bundled-mods is not staged; run node tools/prepare-tauri-build.mjs");
    return null;
  }
  return loadRealBoot();
}

after(async () => {
  if (!realBootPromise) return;
  const boot = await realBootPromise;
  boot.manager.close();
});

test("R-D.1 the official catalog boots 68 packs enabled with no quarantine and no dependency error", async t => {
  const boot = await realBootOrSkip(t);
  if (!boot) return;
  assert.equal(boot.entries.length, EXPECTED_PACKS + EXPECTED_RESTORE_ONLY, "expected: the canonical catalog pack count");
  assert.equal(boot.snapshot.packages.length, EXPECTED_PACKS + EXPECTED_RESTORE_ONLY, "detected: every indexed pack is a stored package");
  assert.equal(boot.snapshot.activePackKeys.length, EXPECTED_PACKS, "default enabled: every pack resolves");
  assert.equal(boot.snapshot.packages.filter(record => record.quarantinedReason).length, 0, "quarantined");
  assert.equal(boot.snapshot.packages.filter(record => record.activationError).length, 0, "activation errors");
  assert.equal(boot.snapshot.quarantinedCopies.length, 0);
  assert.equal(boot.snapshot.droppedStoredRows, 0);
  const defaults = boot.entries.filter(entry => entry.defaultEnabled);
  const defaultKeys = new Set(defaults.map(entry => entry.key));
  assert.ok(boot.snapshot.packages.every(record => record.source === "bundled" && record.enabled === defaultKeys.has(record.key)));
  // "dependency errors: 0" is what a successful full-set resolution means: any
  // missing or unsatisfied required import rejects the whole resolve.
  assert.equal(boot.manager.resolved.packs.length, EXPECTED_PACKS);
  assert.deepEqual([...boot.manager.resolved.packs.map(pack => pack.id)].sort(), [...defaults.map(entry => entry.id)].sort());
  // A save checkpoint recorded against the previous (predecessor) versions is
  // still restorable: the manager substitutes the published predecessors and
  // resolves that reference set. With the 68-pack catalog the substituted
  // resolution is no longer hash-identical to the current default set (the new
  // MME packs import the current Fantasy Realms versions), so a checkpoint
  // carries the hash it resolved to when it was written, exactly like a v1.0
  // save recorded the v1.0 resolution.
  const priorKeys = defaults.map(entry => boot.entries.find(candidate => candidate.id === entry.id && candidate.restoreOnly)?.key ?? entry.key);
  const substitutions = boot.manager.bundledCheckpointSubstitutions({ mod3PackKeys: priorKeys, modSetHash: REFERENCE_MODSET_HASH });
  assert.ok(substitutions.length > 0, "the published predecessors are still substitutable");
  const substitutedHash = await withPngDecodeShim(async () => {
    const replacements = new Map(substitutions);
    const staged = new Map();
    try {
      for (const key of replacements.values()) {
        if (!boot.manager.loadedPacks.has(key)) staged.set(key, await boot.manager.openBundledPack(boot.manager.bundledCatalog.get(key)));
      }
      const set = boot.manager.resolved.order.map(pack => {
        const key = replacements.get(pack.key) ?? pack.key;
        return { ...(staged.get(key) ?? boot.manager.loadedPacks.get(key)), enabled: true };
      });
      const { resolveMod3Set } = await import("../src/mods3/dependency-resolver.js");
      return (await resolveMod3Set(set, REFERENCE_WORLD_SEED)).modSetHash;
    } finally {
      for (const pack of staged.values()) {
        try { pack.assetRegistry?.dispose?.(); } catch { /* optional cleanup */ }
        try { pack.archive?.dispose?.(); } catch { /* optional cleanup */ }
      }
    }
  });
  assert.equal(await withPngDecodeShim(() => boot.manager.activateBundledCheckpoint({ mod3PackKeys: priorKeys, modSetHash: substitutedHash })), true,
    "a checkpoint recorded against the published predecessors remains restorable");
  assert.equal(boot.manager.resolved.modSetHash, substitutedHash);
  assert.equal(boot.manager.releaseBundledCheckpoint(), true);
  assert.equal(boot.manager.resolved.modSetHash, boot.snapshot.modSetHash);
  // A checkpoint hash that does not describe the substituted resolution is
  // refused, and the default set stays active: the caller falls back to the
  // default runtime instead of resuming under an unverified MOD set.
  assert.equal(await withPngDecodeShim(() => boot.manager.activateBundledCheckpoint({ mod3PackKeys: priorKeys, modSetHash: REFERENCE_MODSET_HASH })), false);
  assert.equal(boot.manager.resolved.modSetHash, boot.snapshot.modSetHash);
  // "detected" in the distribution sense: every catalog row still describes
  // the build artifact it was recorded from.
  if (await pathExists(path.join(ROOT, "dist"))) {
    for (const entry of boot.entries) {
      const bytes = await readFile(path.join(ROOT, ...entry.file.split("/")));
      assert.equal(bytes.length, entry.bytes, "dist artifact size drift: " + entry.file);
    }
  }
});

test("R-D.2 named catalog packs resolve real generators and resources through the runtime", async t => {
  const boot = await realBootOrSkip(t);
  if (!boot) return;
  const byId = new Map(boot.snapshot.packages.filter(record => record.enabled).map(record => [record.id, record]));
  for (const id of [...NAMED_PACKS, "fantasy-arcane"]) {
    const record = byId.get(id);
    assert.ok(record, id + " must be in the shipped catalog");
    assert.equal(record.source, "bundled");
    assert.equal(record.enabled, true, id + " must be enabled by default");
    assert.equal(record.quarantinedReason, null, id + " must load without quarantine");
  }
  // The 12 fantasy realms are the "Fantasy Realms" entry of the requirement.
  const realmPacks = boot.snapshot.packages.filter(record => record.enabled && record.id.startsWith("fantasy-") && !record.id.startsWith("fantasy-realms"));
  assert.equal(realmPacks.length, 12, "Fantasy Realms realm packs");
  assert.ok(realmPacks.every(record => record.enabled && record.source === "bundled"));

  const packs = key => boot.manager.loadedPacks.get(key);
  const summary = id => packs(`${id}@${byId.get(id).version}`).resourceSummary;
  assert.deepEqual(summary("yu-standard-tiles").materialSet, ["yu-standard-tiles:standard-materials"]);
  assert.deepEqual(summary("yu-standard-tiles").imageAtlas, ["yu-standard-tiles:standard-atlas"]);
  assert.deepEqual(summary("core-visual-showcase").generator, ["core-visual-showcase:showcase"]);
  assert.equal(summary("worldgen-biomes").generator.length, 336);
  assert.equal(summary("worldgen-biomes").modifier.length, 78);
  assert.equal(summary("worldgen-biomes").generatorTemplate.length, 27);
  assert.equal(summary("worldgen-biomes").worldArchitecture.length, 16);
  assert.equal(summary("worldgen-biomes").worldComposition.length, 20);
  assert.equal(summary("worldgen-biomes").visualScene.length, 140);
  assert.equal(summary("worldgen-research-algorithms").algorithmKernel.length, 90);
  assert.equal(summary("worldgen-research-algorithms").algorithmPipeline.length, 53);
  assert.equal(summary("worldgen45-showcase").worldGeography.length, 17);
  assert.equal(summary("worldgen45-showcase").macroLandmass.length, 12);
  assert.equal(summary("worldgen45-showcase").macroFeatureNetwork.length, 33);
  assert.equal(summary("fantasy-realms-golden-recipes").catalogRecipe.length, 96);
  assert.equal(summary("fantasy-realms-worldgen-compositions").worldComposition.length, 20);
  assert.equal(summary("fantasy-realms-worldgen-compositions").catalogRecipe.length, 66);
  assert.equal(summary("fantasy-arcane").realmProfile.length, 1);
  assert.equal(summary("fantasy-arcane").biome.length, 5);
  // The shared Fantasy Realms core carries the cross-realm visuals the twelve
  // realms reference.
  assert.equal(summary("fantasy-realms-core").decorationSet.length, 1);
  assert.equal(summary("fantasy-realms-core").animation.length, 1);
  assert.equal(summary("fantasy-realms-core").particleEmitter.length, 1);

  // Runtime catalog + resource wiring: every named pack owns entries the
  // runtime can resolve, and the owners are the packs the catalog says.
  const owned = type => boot.runtime.queryResources(type);
  const ownersOf = (type, packId) => owned(type).filter(row => row.packId === packId);
  assert.ok(boot.catalog.some(entry => entry.id === "core-visual-showcase:showcase" && entry.source === "mod3"));
  assert.equal(boot.catalog.filter(entry => entry.source === "mod3").length, boot.catalog.length, "the catalog carries MOD packs only");
  assert.equal(boot.catalog.length, 452 + 12 + 200, "452 MOD generators (the 68-pack catalog adds 7 MME generators) plus the 12 Fantasy Realms fixed maps plus the 200 Fixed Map 200 maps (FM-30)");
  assert.equal(ownersOf("generator", "worldgen-biomes").length, 336);
  assert.equal(ownersOf("algorithmKernel", "worldgen-research-algorithms").length, 90);
  assert.equal(ownersOf("worldGeography", "worldgen45-showcase").length, 17);
  assert.equal(ownersOf("worldComposition", "fantasy-realms-worldgen-compositions").length, 20);
  assert.equal(ownersOf("materialSet", "yu-standard-tiles").length, 1);
  // 452 = the 445 generators of the v1.0 catalog plus the 7 the MME packs add.
  assert.equal(owned("generator").length, 452);
  assert.equal(owned("realmProfile").length, 12);
  // 276 = the 78 biomes of the v1.0 catalog plus the 198 the MME packs declare.
  assert.equal(owned("biome").length, 276);
  const strayBiomeOwners = [...new Set(owned("biome").map(row => row.packId))].filter(id =>
    !(id.startsWith("fantasy-") || id === "worldgen45-showcase"
      || id.startsWith("mega-mega-expansion-") || id.startsWith("mme-")));
  assert.deepEqual(strayBiomeOwners, [], "unexpected biome owners");
  // Every recipe and composition the packs declare must be resolvable through
  // the runtime (the recipes federate across the two fantasy resource packs,
  // so the check is over the declared ids, not over one owner bucket).
  const resolvedRecipes = new Set(owned("catalogRecipe").map(row => row.id));
  const resolvedCompositions = new Set(owned("worldComposition").map(row => row.id));
  assert.equal(owned("catalogRecipe").length, 162);
  assert.equal(owned("worldComposition").length, 40);
  assert.deepEqual(summary("fantasy-realms-golden-recipes").catalogRecipe.filter(id => !resolvedRecipes.has(id)), []);
  assert.deepEqual(summary("fantasy-realms-worldgen-compositions").catalogRecipe.filter(id => !resolvedRecipes.has(id)), []);
  assert.deepEqual(summary("fantasy-realms-worldgen-compositions").worldComposition.filter(id => !resolvedCompositions.has(id)), []);
  assert.deepEqual(summary("worldgen-biomes").worldComposition.filter(id => !resolvedCompositions.has(id)), []);

  // Real generation / resolution, not just catalog bookkeeping.
  const showcase = boot.runtime.createGeneratorWorld("core-visual-showcase:showcase", { seed: REFERENCE_WORLD_SEED, objectiveSize: 31 });
  assert.ok(showcase.accessibleCells.length > 0);
  // A generated world records the resolved set it was built from (plus the
  // visual/appearance components that participate in the run identity).
  assert.ok(showcase.resolvedModSetHash.startsWith(boot.snapshot.modSetHash), showcase.resolvedModSetHash);
  const biome = boot.runtime.createGeneratorWorld(ownersOf("generator", "worldgen-biomes")[0].id, { seed: REFERENCE_WORLD_SEED, objectiveSize: 31 });
  assert.ok(biome.accessibleCells.length > 0);
  const recipeId = ownersOf("catalogRecipe", "fantasy-realms-golden-recipes")[0].id;
  const recipeWorld = boot.runtime.createCatalogRecipeWorld(recipeId, { seed: REFERENCE_WORLD_SEED, objectiveSize: 31 });
  assert.ok(recipeWorld.accessibleCells.length > 0, recipeId);
  const compositionId = ownersOf("worldComposition", "fantasy-realms-worldgen-compositions")[0].id;
  assert.ok(boot.runtime.materializeWorldComposition(compositionId));
  assert.ok(boot.runtime.createWorldComposition(compositionId, { seed: REFERENCE_WORLD_SEED }));
  assert.ok(boot.runtime.materializeWorldGeography(ownersOf("worldGeography", "worldgen45-showcase")[0].id));
  const gameplay = boot.runtime.gameplayGenerationCatalog();
  assert.ok(gameplay.length > 0);
  const showcaseGameplay = gameplay.find(entry => entry.sourcePackId === "worldgen45-showcase");
  assert.ok(showcaseGameplay, "the showcase pack must offer a gameplay entry");
  const started = boot.runtime.createGameplayWorld(showcaseGameplay, { seed: REFERENCE_WORLD_SEED, objectiveSize: 31 });
  assert.ok(started.world);
  assert.ok(started.qualityGate || started.quality);
});

test("R-D.3 startup keeps no whole archive, whole package or media resident", async t => {
  const boot = await realBootOrSkip(t);
  if (!boot) return;
  const catalogBytes = boot.entries.reduce((total, entry) => total + entry.bytes, 0);
  assert.ok(catalogBytes > 300 * 1024 * 1024, "fixture sanity: the shipped catalog is the ~346MiB payload: " + catalogBytes);

  let archiveResident = 0;
  let archiveLargest = 0;
  let packResident = 0;
  let packLargest = 0;
  assert.equal(boot.manager.loadedPacks.size, EXPECTED_PACKS);
  for (const [key, pack] of boot.manager.loadedPacks) {
    const archive = pack.archive;
    assert.equal(archive.sourceType, "bundled", key);
    // The ownership structure itself: no archive payload field exists on a
    // bundled source, and the only buffers it can hold are the small JSON
    // metadata it caches.
    assert.equal("data" in archive, false, key);
    assert.equal("zip" in archive, false, key);
    assert.equal("bytes" in archive, false, key);
    const archiveBuffers = collectBuffers(archive);
    const packBuffers = collectBuffers(pack);
    const archiveTotal = archiveBuffers.reduce((total, bytes) => total + bytes, 0);
    const packTotal = packBuffers.reduce((total, bytes) => total + bytes, 0);
    assert.ok(!archiveBuffers.includes(archive.packBytes), key + " kept its whole .yuactionmod (" + archive.packBytes + " bytes)");
    assert.ok(Math.max(0, ...archiveBuffers) <= MOD3_LIMITS.jsonBytes, key + " holds a buffer above the metadata bound");
    for (const cacheKey of archive.cache.keys()) assert.ok(cacheKey.endsWith(".json"), key + " cached a non-JSON resource: " + cacheKey);
    archiveResident += archiveTotal;
    packResident += packTotal;
    archiveLargest = Math.max(archiveLargest, 0, ...archiveBuffers);
    packLargest = Math.max(packLargest, 0, ...packBuffers);
    assert.ok(packTotal < archive.packBytes + MOD3_LIMITS.jsonBytes, key + " holds more than its metadata: " + packTotal);
  }
  assert.ok(archiveResident < 16 * 1024 * 1024, "resident archive metadata: " + archiveResident);
  assert.ok(archiveResident * 32 < catalogBytes, "resident metadata must stay far below the packaged payload: " + archiveResident + " vs " + catalogBytes);
  assert.ok(archiveLargest < 512 * 1024, "largest resident buffer: " + archiveLargest);
  assert.ok(packResident < 16 * 1024 * 1024, "resident pack state: " + packResident);
  assert.ok(packLargest < 512 * 1024, "largest resident pack buffer: " + packLargest);
  // No reader request ever names an archive: the whole-package route does not
  // exist any more (Gate R-A removal).
  assert.equal(boot.reads.some(read => read.path.endsWith(".yuactionmod")), false);
  // Supplementary, never the pass criterion: process memory may grow, but not
  // by anything resembling the packaged payload.
  assert.ok(boot.memory.arrayBuffersDelta < 64 * 1024 * 1024, JSON.stringify(boot.memory));
  assert.ok(boot.memory.heapUsedDelta < 256 * 1024 * 1024, JSON.stringify(boot.memory));
});

test("R-D.4 startup reads the build catalogs and definitions only, never display media", async t => {
  const boot = await realBootOrSkip(t);
  if (!boot) return;
  const reads = boot.startupReads;
  const assetReads = reads.filter(read => read.path.includes("/assets/"));
  assert.equal(assetReads.length, 0, "startup must not read asset bytes: " + JSON.stringify(assetReads.slice(0, 4)));

  const undeclared = [];
  let mediaReads = 0;
  let mediaBytes = 0;
  let largeMedia = 0;
  let totalBytes = 0;
  let largest = 0;
  for (const read of reads) {
    totalBytes += read.bytes;
    largest = Math.max(largest, read.bytes);
    if (read.path.endsWith(".json")) continue;
    mediaReads += 1;
    mediaBytes += read.bytes;
    if (read.bytes > 64 * 1024) largeMedia += 1;
    const owner = packForResourcePath(boot, read.path);
    if (!owner || !fixedMapDefinitionFiles(owner.pack).has(owner.relative)) undeclared.push(read);
  }
  assert.deepEqual(undeclared, [], "only fixed-map definition files may be read outside JSON: " + JSON.stringify(undeclared.slice(0, 4)));
  assert.equal(largeMedia, 0, "no large media may be read at startup");
  // The region masks and collision grids of the 20 packs are ~1KB each; the
  // remaining startup traffic is the metadata the loader needs.
  assert.ok(mediaReads <= 64, "startup media-like reads: " + mediaReads);
  assert.ok(mediaBytes <= 128 * 1024, "startup media-like bytes: " + mediaBytes);
  // FM-30: the 20 Fixed Map 200 packs are inspected at startup like every other pack, and every one of their
  // 200 maps is a JSON definition the loader reads in full. Their traffic is budgeted on its own
  // (measured 11.6 MB of definitions for 200 maps) so the budget of the original 20 packs is not loosened.
  const fixedMap200Reads = reads.filter(read => read.path.startsWith("bundled-mods/fixed-map-200-"));
  const fixedMap200Bytes = fixedMap200Reads.reduce((total, read) => total + read.bytes, 0);
  assert.ok(fixedMap200Reads.length > 0, "the Fixed Map 200 packs must be part of the startup read log");
  assert.ok(fixedMap200Bytes < 13 * 1024 * 1024, "Fixed Map 200 startup bytes: " + fixedMap200Bytes);
  // The budget is per indexed pack (68 active + 14 restore-only in v1.1.0): the
  // catalog + manifest of every opened pack, plus the fixed-map definition files
  // that belong to that pack. It scales with the shipped catalog instead of
  // pinning the v1.0 pack count.
  const startupRequestBudget = 10 * (EXPECTED_PACKS + EXPECTED_RESTORE_ONLY);
  assert.ok(reads.length - fixedMap200Reads.length <= startupRequestBudget, "startup requests (original packs): " + (reads.length - fixedMap200Reads.length));
  assert.ok(reads.length <= startupRequestBudget + fixedMap200Reads.length, "startup requests: " + reads.length);
  assert.ok(totalBytes - fixedMap200Bytes < 16 * 1024 * 1024, "startup bytes (original packs): " + (totalBytes - fixedMap200Bytes));
  assert.ok(largest <= MOD3_LIMITS.jsonBytes, "largest startup read: " + largest);
  // Metadata-first startup: each pack's build catalog and manifest are read
  // exactly once, and no resource is requested twice.
  const requested = new Map();
  for (const read of reads) requested.set(read.path, (requested.get(read.path) || 0) + 1);
  for (const entry of boot.entries) {
    if (entry.restoreOnly) {
      assert.equal(reads.some(read => read.path.startsWith(entry.resourceRoot + "/")), false, entry.key + " was opened at startup");
      continue;
    }
    assert.equal(requested.get(entry.resourceRoot + "/mod3-package.json"), 1, entry.key + " build catalog reads");
    assert.equal(requested.get(entry.resourceRoot + "/manifest.json"), 1, entry.key + " manifest reads");
  }
  const bootLog = { requests: reads.length, bytes: totalBytes, nonJsonReads: mediaReads, nonJsonBytes: mediaBytes, largestRequest: largest, bootMs: Math.round(boot.bootMs) };
  assert.ok(bootLog.requests > EXPECTED_PACKS * 2, "every pack contributes at least its catalog and manifest: " + JSON.stringify(bootLog));
});

test("R-D.5 a real Realm asset materializes on demand and is released on disposal", async t => {
  if (!(await pathExists(RESOURCE_TREE))) {
    t.skip("tauri-resources/bundled-mods is not staged; run node tools/prepare-tauri-build.mjs");
    return;
  }
  const index = JSON.parse(await readFile(INDEX_PATH, "utf8"));
  const reads = [];
  const manager = new Mod3PackageManager(new TrackingRepository(), { worldSeed: REFERENCE_WORLD_SEED });
  const snapshot = await withPngDecodeShim(() => manager.initialize({
    allowLarge: true,
    deviceSupportsLargeImages: true,
    bundled: { index, openArchive: entry => openBundledResourceArchive(entry, { readFile: createInstrumentedTreeReader({ reads }) }) }
  }));
  const realmPack = manager.loadedPacks.get("fantasy-arcane@1.2.0");
  assert.ok(realmPack, "the arcane Realm pack must boot");
  assert.ok(snapshot.packages.every(record => !record.quarantinedReason));
  const registry = realmPack.assetRegistry;
  try {
    // Realm load: the profile names the realm's scenes, and each scene names
    // the media a rendered realm needs. The registry already knows the asset
    // facts from build metadata, so nothing has been read for it yet.
    const runtime = new Mod3Runtime();
    runtime.load(manager.resolved);
    const profile = runtime.resource("realmProfile", "fantasy-arcane:profile");
    assert.ok(profile, "the realm profile must resolve");
    const scene = runtime.resource("visualScene", "fantasy-arcane:scene-heart");
    assert.ok(scene, "the realm scene must resolve");
    const asset = scene.backgrounds.find(row => row.type === "image").asset;
    const atlasPage = realmPack.resources.get("imageAtlas").get("fantasy-arcane:atlas").pages[0].asset;
    const info = registry.assetInfo.get(asset);
    const atlasInfo = registry.assetInfo.get(atlasPage);
    assert.equal(info.kind, "image");
    assert.ok(info.bytes > 1024 * 1024, "fixture sanity: a real realm image asset: " + JSON.stringify(info));
    assert.ok(info.width > 0 && info.height > 0, "dimensions come from build metadata, not from the bytes");
    const bootReads = reads.filter(read => read.path === realmPack.archive.resourceRoot + "/" + asset);
    assert.deepEqual(bootReads, [], "boot must not have read the realm asset");
    const bootAtlasReads = reads.filter(read => read.path === realmPack.archive.resourceRoot + "/" + atlasPage);
    assert.deepEqual(bootAtlasReads, [], "boot must not have read the realm atlas page");

    // Materialization is what reads the bytes, exactly once per asset, and it
    // is what creates the Blob URL the renderer consumes.
    const created = [];
    const revoked = [];
    const originalCreate = URL.createObjectURL;
    const originalRevoke = URL.revokeObjectURL;
    URL.createObjectURL = blob => {
      created.push(blob);
      return originalCreate.call(URL, blob);
    };
    URL.revokeObjectURL = url => {
      revoked.push(url);
      return originalRevoke.call(URL, url);
    };
    try {
      const url = await registry.url(asset);
      assert.equal(typeof url, "string");
      assert.equal(created.length, 1);
      assert.equal(created[0].type, info.mime);
      assert.equal(created[0].size, info.bytes);
      const readsAfter = reads.filter(read => read.path === realmPack.archive.resourceRoot + "/" + asset);
      assert.equal(readsAfter.length, 1, "one request per materialized asset");
      assert.equal(readsAfter[0].bytes, info.bytes, "the served bytes are the recorded asset");
      assert.equal(registry.objectUrls.size, 1);
      assert.equal(await registry.url(asset), url, "a second request reuses the materialized asset");
      assert.equal(reads.filter(read => read.path === realmPack.archive.resourceRoot + "/" + asset).length, 1);
      assert.equal(created.length, 1);
      const atlasUrl = await registry.url(atlasPage);
      assert.notEqual(atlasUrl, url);
      assert.equal(registry.objectUrls.size, 2);
      assert.equal(reads.filter(read => read.path === realmPack.archive.resourceRoot + "/" + atlasPage).length, 1);

      // Realm disposal: the map disposal path revokes every materialized
      // handle, and the registry reports nothing left to release.
      assert.equal(registry.revoke(asset), true);
      assert.equal(registry.revoke(asset), true, "revoking twice is a no-op, not an error");
      assert.deepEqual(revoked, [url]);
      assert.equal(registry.objectUrls.has(asset), false);
      registry.dispose();
      assert.deepEqual(revoked, [url, atlasUrl]);
      assert.equal(registry.objectUrls.size, 0);
      // The registry keeps no materialized media: what remains reachable is the
      // pack's small JSON definition cache, never an asset buffer.
      const residue = collectBuffers(registry);
      assert.ok(Math.max(0, ...residue) <= MOD3_LIMITS.jsonBytes, JSON.stringify(residue));
      assert.ok(residue.reduce((total, bytes) => total + bytes, 0) < 1024 * 1024, JSON.stringify(residue));
    } finally {
      URL.createObjectURL = originalCreate;
      URL.revokeObjectURL = originalRevoke;
    }
  } finally {
    manager.close();
  }
  // Release: the source is closed and the media is gone with it.
  assert.equal(realmPack.archive.disposed, true);
  assert.deepEqual(collectBuffers(realmPack.archive), [], "a disposed bundled source holds no bytes");
  assert.equal(realmPack.archive.cache.size, 0);
  await assert.rejects(() => realmPack.archive.read("manifest.json"), /破棄済み/);
});

test("R-D.7 the real distribution owns exactly one copy and keeps IndexedDB metadata only", async t => {
  const boot = await realBootOrSkip(t);
  if (!boot) return;
  assert.equal(boot.repository.records.size, EXPECTED_PACKS + EXPECTED_RESTORE_ONLY);
  let storedBytes = 0;
  for (const [key, row] of boot.repository.records) {
    assert.equal(row.source, "bundled", key);
    assert.equal("bytes" in row, false, key);
    assert.deepEqual(collectBuffers(row), [], key + " stored archive/media bytes");
    storedBytes += JSON.stringify(row).length;
  }
  // IndexedDB keeps one small metadata row per catalog pack; archive and media
  // bytes are rejected above, so this bound only catches metadata growth.
  assert.ok(storedBytes < 4 * 1024 * (EXPECTED_PACKS + EXPECTED_RESTORE_ONLY), "stored bundled metadata: " + storedBytes);

  // Tauri resources: one expanded root per catalog pack, and no archive file
  // anywhere in the shipped trees. The file set is exactly the indexed one:
  // every resource the build catalog lists plus that pack's own catalog.
  const treeFiles = await walkFiles(RESOURCE_TREE);
  assert.equal(treeFiles.some(file => file.endsWith(".yuactionmod")), false);
  let indexedFiles = boot.entries.length;
  for (const entry of boot.entries) {
    const packPrefix = entry.id + "/" + entry.version + "/";
    const catalogPath = packPrefix + "mod3-package.json";
    assert.ok(treeFiles.includes(catalogPath), entry.key);
    const catalog = JSON.parse(await readFile(path.join(RESOURCE_TREE, catalogPath), "utf8"));
    for (const file of catalog.files) {
      assert.ok(treeFiles.includes(packPrefix + file.path), entry.key + " " + file.path);
      indexedFiles += 1;
    }
  }
  assert.equal(treeFiles.length, indexedFiles + 1, "tree = indexed pack files + the runtime catalog copy");
  // frontendDist keeps the runtime and the small bootstrap catalog only.
  const frontend = await auditBundledFrontendDistribution({ root: ROOT, canonicalIndexText: await readFile(INDEX_PATH, "utf8") });
  assert.deepEqual(frontend.errors, []);
  assert.equal(frontend.counts.payloadFiles, 0);
  assert.equal(frontend.counts.payloadBytes, 0);
  assert.equal(frontend.counts.bootstrapIndex, true);
  for (const file of await walkFiles(path.join(ROOT, "tauri-dist"))) {
    assert.equal(file.endsWith(".yuactionmod"), false, file);
    assert.equal(file.startsWith("bundled-mods"), false, file);
  }
});

test("R-D.8 a product build without its bundled catalog is degraded, a plain page may fall back", async () => {
  assert.equal(bundledSourceRequirement({ invoke: async () => "{}" }), "required");
  assert.equal(bundledSourceRequirement({}), "optional");
  assert.equal(bundledSourceRequirement(), "optional");

  const resourceMap = new Map();
  const index = { schemaVersion: 1, packs: [] };
  const invoke = async (command, args) => {
    if (command === BUNDLED_INDEX_COMMAND) return JSON.stringify(index);
    if (command === BUNDLED_READ_COMMAND) {
      const bytes = resourceMap.get(String(args?.path));
      if (!bytes) throw new Error("no such resource");
      return bytes;
    }
    throw new Error("unexpected command: " + command);
  };
  const ready = await resolveBundledResourceSource({ invoke });
  assert.equal(ready.status, BUNDLED_BOOT_DEGRADED);
  assert.equal(ready.requirement, "required");
  assert.equal(ready.transport, null);
  assert.equal(ready.indexPath, BUNDLED_INDEX_PATH);
  assert.equal(ready.index, null);
  assert.equal(ready.readFile, null);
  assert.match(String(ready.error?.message), /at least one pack/u);

  // Product build, missing catalog: the state says degraded, keeps the path
  // and the reason, and never reports a working bundled set.
  const degraded = await resolveBundledResourceSource({ invoke: async () => { throw new Error("no resources directory"); } });
  assert.equal(degraded.status, BUNDLED_BOOT_DEGRADED);
  assert.equal(degraded.requirement, "required");
  assert.equal(degraded.transport, null);
  assert.equal(degraded.index, null);
  assert.equal(degraded.readFile, null);
  assert.equal(degraded.indexPath, BUNDLED_INDEX_PATH);
  assert.match(String(degraded.error?.message), /no resources directory/);
  const malformed = await resolveBundledResourceSource({ invoke: async () => "not json" });
  assert.equal(malformed.status, BUNDLED_BOOT_DEGRADED);
  assert.equal(malformed.index, null);

  // Plain page: same failure, documented fallback, and the frontend bootstrap
  // path is what the state reports.
  const webFallback = await resolveBundledResourceSource({ fetchImpl: async () => ({ ok: false, status: 404 }) });
  assert.equal(webFallback.status, BUNDLED_BOOT_WEB_FALLBACK);
  assert.equal(webFallback.requirement, "optional");
  assert.equal(webFallback.indexPath, BUNDLED_INDEX_PATH);
  assert.ok(webFallback.error);
  let webFetches = 0;
  const webReady = await resolveBundledResourceSource({
    fetchImpl: async () => {
      webFetches += 1;
      return { ok: true, status: 200, text: async () => JSON.stringify(index), arrayBuffer: async () => new ArrayBuffer(0) };
    }
  });
  assert.equal(webReady.status, BUNDLED_BOOT_WEB_FALLBACK);
  assert.equal(webReady.requirement, "optional");
  assert.equal(webReady.transport, null);
  assert.equal(webReady.index, null);
  assert.equal(webFetches, 1, "plain Web verifies the expanded catalog before declaring readiness");

  // A degraded boot still starts the game: the manager runs with the user's
  // installed MODs only, and the state is what reports the missing catalog.
  const manager = new Mod3PackageManager(new TrackingRepository(), { worldSeed: REFERENCE_WORLD_SEED });
  const snapshot = await manager.initialize({ allowLarge: true, bundled: undefined });
  assert.deepEqual(snapshot.packages, []);
  assert.deepEqual(snapshot.activePackKeys, []);
  assert.ok(snapshot.modSetHash);
  manager.close();
});

test("R-D.8 the product boot state is recorded and surfaced, not swallowed", async () => {
  assert.match(MAIN_SOURCE, /resolveBundledResourceSource/u);
  assert.match(MAIN_SOURCE, /BUNDLED_BOOT_DEGRADED/u);
  assert.match(MAIN_SOURCE, /BUNDLED_BOOT_WEB_FALLBACK/u);
  assert.match(MAIN_SOURCE, /console\.error\(detail\)/u, "a product build must report the missing catalog as an error");
  assert.match(MAIN_SOURCE, /console\.warn\(detail\)/u);
  assert.match(MAIN_SOURCE, /mod3BundledStatus: mod3BundledBoot\.status/u, "the MOD state must carry the boot outcome");
  assert.match(MAIN_SOURCE, /mod3BundledError: mod3BundledBoot\.error/u);
  const manager = /^function drawMod3Manager\(\) \{([\s\S]*?)\n\}/mu.exec(MAIN_SOURCE)?.[1] ?? "";
  assert.match(manager, /const bundledBootLine = bundledBootStatusLine\(\{\s*status: mod3BundledBoot\.status,/u);
  assert.match(manager, /if \(bundledBootLine\) \{\s*drawFittedText\(bundledBootLine,/u, "the MOD manager must show the localized boot status");
  assert.equal(
    MAIN_SOURCE.includes('console.warn("bundled MOD index unavailable'),
    false,
    "the silent installed-MODs-only fallback must be gone"
  );
});
