// Gate W Windows clean-install harness (requirement section 3, W-1..W-7).
// Headless coverage for the first-boot / override / restart /
// disable-protection / lazy-load / IndexedDB-ownership matrix. Physical
// installer boot, on-screen title entry, APK/device runs, and device
// memory measurement cannot execute in this environment and stay
// reported as unexecuted checks; this suite proves the shared mechanism
// (src/mods3/bundled-source.js + Mod3PackageManager.synchronizeBundled)
// those checks would exercise.
//
// Scenario matrix (Given/When/Expected -> test):
//  1. empty repo + full index / initialize / all discovered+enabled,
//     resolve ok, hash set, zero quarantine/errors -> first-boot test
//  2. resolved set / runtime.load + createGameplayWorld / catalog and
//     gameplay world build (title/gameplay path headlessly) -> runtime test
//  3. enabled leaf pack / disable, restart, re-enable / override
//     persists, hash stable, repo writes never carry bytes -> restart test
//  4. foundation+consumer enabled / disable+remove foundation / rejected,
//     state unchanged, resolve still ok -> dependency test
//  5. bundled pack / remove / rejected non-removable; user pack
//     removable -> removability test
//  6. initialized repo / inspect stored rows / bundled rows lack bytes,
//     small metadata only -> ownership test
//  7. loaded packs / count Blob URLs + archive cache / zero eager Blobs,
//     JSON-only cache, on-demand url with refcounted revoke/dispose ->
//     lazy tests
//  8. tampered index integrity / initialize / explicit quarantine, others
//     resolve -> integrity test
//  9. bundled id + newer user install of same id / re-initialize / user
//     wins deterministically -> duplicate test
// 10. loader missing one file / initialize / explicit quarantine, others
//     resolve, never silently dropped -> missing-file test
// 11. malformed index or missing loader / initialize / explicit throw ->
//     malformed tests
// 12. real canonical index (+ dist when staged) / normalize + inspect one
//     small real pack / shape holds, integrity matches -> catalog tests
import test from "node:test";
import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";
import { MemoryMod3Repository, Mod3PackageManager } from "../src/mods3/package-store.js";
import { Mod3AssetRegistry } from "../src/mods3/asset-registry.js";
import { Mod3Runtime } from "../src/mods3/runtime.js";
import { resolveMod3Set } from "../src/mods3/dependency-resolver.js";
import { normalizeBundledIndex, openBundledResourceArchive } from "../src/mods3/bundled-source.js";
import { createBundledResourceReader } from "../src/mods3/bundled-resources.js";
import { inspectYuActionMod3 } from "../src/mods3/package-loader.js";
import { MOD3_LIMITS } from "../src/mods3/constants.js";
import { bundledHarness, bundledPackFixture, collectBuffers, expandYuActionModArchive, minimalManifest, storedZip } from "./mod3-test-helpers.mjs";
import { BUNDLED_RESOURCE_TREE } from "../tools/lib/bundled-resources.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");

async function pathExists(target) {
  try {
    await stat(target);
    return true;
  } catch {
    return false;
  }
}

function cavesExport() {
  return {
    exports: { generator: ["caves"] },
    generators: [{ id: "caves", kind: "cave", class: "classic", space: { mode: "fixed", width: 31, height: 31 } }]
  };
}

function cityManifest(id, version) {
  return minimalManifest({
    id: id,
    name: id,
    version: version,
    generators: [{
      id: "streets",
      name: "Streets",
      class: "graph",
      capabilities: ["chunked"],
      space: { mode: "chunked", chunkSize: 16 },
      graph: {
        nodes: [{ id: "roads", type: "grid-city", params: { blockSize: 8, roadWidth: 3 } }],
        outputs: { floorMask: "roads" }
      }
    }]
  });
}

function consumerManifest(id, version, foundationId) {
  return minimalManifest({
    id: id,
    name: id,
    version: version,
    imports: [{ pack: foundationId, version: "^1.0.0", required: true, allow: ["generator:caves"] }]
  });
}

// Build synthetic packs the way the build pipeline does: strict ZIP build
// artifact -> expanded resource root plus its build catalog. The runtime only
// ever gets the per-file reader, so no whole archive is available to it
// (Gate R-A). The derived integrity/mediaProfile stay build-recorded values.
async function buildBundledHarness(defs) {
  const harness = await bundledHarness(defs.map(def => ({ name: def.name, entries: [["manifest.json", def.manifest]] })));
  return {
    index: harness.index,
    calls: harness.calls,
    openArchive: harness.openArchive,
    byKey: harness.byKey
  };
}

function bundledOptions(harness) {
  return { index: harness.index, openArchive: harness.openArchive };
}

// Repository that rejects any bundled archive bytes at the write
// boundary, proving IndexedDB keeps metadata/preferences only.
class TrackingRepository extends MemoryMod3Repository {
  constructor() {
    super([]);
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

function packById(snapshot, key) {
  return snapshot.packages.find(record => record.key === key);
}

test("W-1 first boot discovers every indexed pack enabled with no errors", async () => {
  const harness = await buildBundledHarness([
    { name: "w-foundation-1.0.0", manifest: minimalManifest({ id: "w-foundation", name: "W Foundation", version: "1.0.0", ...cavesExport() }) },
    { name: "w-consumer-1.0.0", manifest: consumerManifest("w-consumer", "1.0.0", "w-foundation") },
    { name: "w-city-1.0.0", manifest: cityManifest("w-city", "1.0.0") }
  ]);
  const manager = new Mod3PackageManager(new TrackingRepository(), { worldSeed: 7 });
  const snapshot = await manager.initialize({ bundled: bundledOptions(harness) });
  assert.equal(snapshot.packages.length, 3);
  for (const record of snapshot.packages) {
    assert.equal(record.source, "bundled");
    assert.equal(record.enabled, true);
    assert.equal(record.quarantinedReason, null);
    assert.equal(record.activationError, null);
  }
  assert.equal(snapshot.activePackKeys.length, 3);
  assert.ok(snapshot.modSetHash);
  assert.equal(harness.calls.length, 3);
  manager.close();
});

test("W-2 resolved packs load into the runtime gameplay path", async () => {
  const harness = await buildBundledHarness([
    { name: "w-city-1.0.0", manifest: cityManifest("w-city", "1.0.0") }
  ]);
  const manager = new Mod3PackageManager(new TrackingRepository(), { worldSeed: 7 });
  await manager.initialize({ bundled: bundledOptions(harness) });
  const runtime = new Mod3Runtime();
  const catalog = runtime.load(manager.resolved);
  assert.ok(catalog.some(entry => entry.id === "w-city:streets"));
  assert.ok(runtime.gameplayGenerationCatalog().some(entry => entry.key === "generator:w-city:streets"));
  const started = runtime.createGameplayWorld({ kind: "generator", id: "w-city:streets" }, { seed: 7, objectiveSize: 31 });
  assert.equal(started.world.mode, "chunked");
  manager.close();
});

test("W-5/W-7 disable and enable persist across restart with a stable hash", async () => {
  const harness = await buildBundledHarness([
    { name: "w-foundation-1.0.0", manifest: minimalManifest({ id: "w-foundation", name: "W Foundation", version: "1.0.0", ...cavesExport() }) },
    { name: "w-consumer-1.0.0", manifest: consumerManifest("w-consumer", "1.0.0", "w-foundation") }
  ]);
  const repository = new TrackingRepository();
  const manager = new Mod3PackageManager(repository, { worldSeed: 7 });
  const first = await manager.initialize({ bundled: bundledOptions(harness) });
  const hashEnabled = first.modSetHash;
  await manager.setEnabled("w-consumer@1.0.0", false);
  assert.equal(packById(manager.snapshot(), "w-consumer@1.0.0").enabled, false);
  assert.ok(manager.snapshot().modSetHash);
  manager.close();
  const callsBefore = harness.calls.length;
  const second = new Mod3PackageManager(repository, { worldSeed: 7 });
  const restarted = await second.initialize({ bundled: bundledOptions(harness) });
  assert.equal(packById(restarted, "w-consumer@1.0.0").enabled, false);
  assert.equal(packById(restarted, "w-foundation@1.0.0").enabled, true);
  assert.ok(harness.calls.length > callsBefore);
  await second.setEnabled("w-consumer@1.0.0", true);
  second.close();
  const third = new Mod3PackageManager(repository, { worldSeed: 7 });
  const reenabled = await third.initialize({ bundled: bundledOptions(harness) });
  assert.equal(packById(reenabled, "w-consumer@1.0.0").enabled, true);
  assert.equal(reenabled.modSetHash, hashEnabled);
  third.close();
});

test("W-6 depended-upon bundled packs cannot be disabled or removed", async () => {
  const harness = await buildBundledHarness([
    { name: "w-foundation-1.0.0", manifest: minimalManifest({ id: "w-foundation", name: "W Foundation", version: "1.0.0", ...cavesExport() }) },
    { name: "w-consumer-1.0.0", manifest: consumerManifest("w-consumer", "1.0.0", "w-foundation") }
  ]);
  const manager = new Mod3PackageManager(new TrackingRepository(), { worldSeed: 7 });
  await manager.initialize({ bundled: bundledOptions(harness) });
  await assert.rejects(() => manager.setEnabled("w-foundation@1.0.0", false));
  await assert.rejects(() => manager.remove("w-foundation@1.0.0"));
  assert.equal(packById(manager.snapshot(), "w-foundation@1.0.0").enabled, true);
  assert.equal(manager.snapshot().activePackKeys.length, 2);
  assert.ok(manager.snapshot().modSetHash);
  manager.close();
});

test("W-5 bundled packs are not removable while user packs are", async () => {
  const harness = await buildBundledHarness([
    { name: "w-city-1.0.0", manifest: cityManifest("w-city", "1.0.0") }
  ]);
  const manager = new Mod3PackageManager(new TrackingRepository(), { worldSeed: 7 });
  await manager.initialize({ bundled: bundledOptions(harness) });
  await assert.rejects(() => manager.remove("w-city@1.0.0"), /削除|bundled|non-removable/i);
  const userFile = storedZip([["manifest.json", minimalManifest({ id: "w-user", name: "W User", version: "1.0.0" })]], "w-user.yuactionmod");
  const installed = await manager.install(userFile);
  assert.equal(installed.record.source, "user");
  assert.equal(await manager.remove("w-user@1.0.0"), true);
  assert.equal(packById(manager.snapshot(), "w-city@1.0.0").source, "bundled");
  manager.close();
});

test("W-4 IndexedDB rows for bundled packs carry metadata only", async () => {
  const harness = await buildBundledHarness([
    { name: "w-foundation-1.0.0", manifest: minimalManifest({ id: "w-foundation", name: "W Foundation", version: "1.0.0", ...cavesExport() }) },
    { name: "w-city-1.0.0", manifest: cityManifest("w-city", "1.0.0") }
  ]);
  const repository = new TrackingRepository();
  const manager = new Mod3PackageManager(repository, { worldSeed: 7 });
  await manager.initialize({ bundled: bundledOptions(harness) });
  let storedBytes = 0;
  for (const row of repository.records.values()) {
    assert.equal(row.source, "bundled");
    assert.equal("bytes" in row, false);
    storedBytes += JSON.stringify(row).length;
  }
  assert.ok(storedBytes < 32 * 1024);
  manager.close();
});

test("W-3 loaded packs expose no eager Blob URLs and cache JSON only", async () => {
  const harness = await buildBundledHarness([
    { name: "w-city-1.0.0", manifest: cityManifest("w-city", "1.0.0") }
  ]);
  const manager = new Mod3PackageManager(new TrackingRepository(), { worldSeed: 7 });
  await manager.initialize({ bundled: bundledOptions(harness) });
  for (const pack of manager.loadedPacks.values()) {
    assert.equal(pack.assetRegistry.objectUrls.size, 0);
    for (const key of pack.archive.cache.keys()) {
      assert.ok(key.endsWith(".json"), "only small JSON stays cached, never expanded media: " + key);
    }
  }
  manager.close();
});

test("W-3 asset URLs are created on demand and released exactly once", async () => {
  const png = new PNG({ width: 4, height: 4 });
  png.data.fill(255);
  const imageBytes = PNG.sync.write(png);
  const entries = new Map([["assets/pic.png", { uncompressedSize: imageBytes.length }]]);
  const fakeArchive = {
    get: key => entries.get(key) || null,
    read: async () => imageBytes.slice()
  };
  const created = [];
  const revoked = [];
  const fakeUrl = {
    createObjectURL: blob => { created.push(blob); return "blob:test-" + created.length; },
    revokeObjectURL: url => { revoked.push(url); }
  };
  const registry = new Mod3AssetRegistry("w-pack", fakeArchive, "normal", fakeUrl);
  const info = await registry.validate("assets/pic.png");
  assert.equal(info.kind, "image");
  assert.equal(created.length, 0);
  const first = await registry.url("assets/pic.png");
  assert.equal(created.length, 1);
  const second = await registry.url("assets/pic.png");
  assert.equal(second, first);
  assert.equal(created.length, 1);
  assert.equal(registry.revoke("assets/pic.png"), true);
  assert.equal(registry.revoke("assets/pic.png"), true);
  assert.deepEqual(revoked, [first]);
  registry.dispose();
  assert.equal(registry.objectUrls.size, 0);
});

test("F-3 bundled integrity mismatch quarantines explicitly without breaking others", async () => {
  const harness = await buildBundledHarness([
    { name: "w-foundation-1.0.0", manifest: minimalManifest({ id: "w-foundation", name: "W Foundation", version: "1.0.0", ...cavesExport() }) },
    { name: "w-city-1.0.0", manifest: cityManifest("w-city", "1.0.0") }
  ]);
  // The payload of one pack is no longer the artifact the canonical catalog
  // recorded: its own build catalog reports a different integrity than the
  // index entry, so the runtime must quarantine it instead of loading it
  // under a foreign identity.
  const victimKey = "w-foundation@1.0.0";
  harness.byKey.get(victimKey).catalog.integrity = "0".repeat(64);
  const manager = new Mod3PackageManager(new TrackingRepository(), { worldSeed: 7 });
  const snapshot = await manager.initialize({ bundled: bundledOptions(harness) });
  const bad = packById(snapshot, victimKey);
  assert.equal(bad.enabled, false);
  assert.match(bad.quarantinedReason, /integrity/);
  const goodKey = "w-city@1.0.0";
  assert.equal(packById(snapshot, goodKey).enabled, true);
  assert.ok(snapshot.modSetHash);
  manager.close();
});

test("same-id user and bundled packs resolve deterministically in favor of the user copy", async () => {
  const harness = await buildBundledHarness([
    { name: "w-terrain-1.0.0", manifest: minimalManifest({ id: "w-terrain", name: "W Terrain", version: "1.0.0" }) }
  ]);
  const repository = new TrackingRepository();
  const manager = new Mod3PackageManager(repository, { worldSeed: 7 });
  await manager.initialize({ bundled: bundledOptions(harness) });
  assert.equal(packById(manager.snapshot(), "w-terrain@1.0.0").enabled, true);
  const userFile = storedZip([["manifest.json", minimalManifest({ id: "w-terrain", name: "W Terrain", version: "2.0.0" })]], "w-terrain-2.0.0.yuactionmod");
  await manager.install(userFile);
  manager.close();
  const restored = new Mod3PackageManager(repository, { worldSeed: 7 });
  const snapshot = await restored.initialize({ bundled: bundledOptions(harness) });
  assert.equal(packById(snapshot, "w-terrain@2.0.0").source, "user");
  assert.equal(packById(snapshot, "w-terrain@2.0.0").enabled, true);
  assert.equal(packById(snapshot, "w-terrain@1.0.0").source, "bundled");
  assert.equal(packById(snapshot, "w-terrain@1.0.0").enabled, false);
  assert.deepEqual(snapshot.activePackKeys, ["w-terrain@2.0.0"]);
  restored.close();
});

test("missing bundled file quarantines explicitly instead of vanishing", async () => {
  const harness = await buildBundledHarness([
    { name: "w-foundation-1.0.0", manifest: minimalManifest({ id: "w-foundation", name: "W Foundation", version: "1.0.0", ...cavesExport() }) },
    { name: "w-city-1.0.0", manifest: cityManifest("w-city", "1.0.0") }
  ]);
  const missingKey = "w-city@1.0.0";
  const openArchive = async entry => {
    if (entry.key === missingKey) throw new Error("missing bundled file: " + entry.key);
    return harness.openArchive(entry);
  };
  const manager = new Mod3PackageManager(new TrackingRepository(), { worldSeed: 7 });
  const snapshot = await manager.initialize({ bundled: { index: harness.index, openArchive: openArchive } });
  const missing = packById(snapshot, missingKey);
  assert.ok(missing);
  assert.equal(missing.enabled, false);
  assert.match(missing.quarantinedReason, /missing bundled file/);
  assert.equal(packById(snapshot, "w-foundation@1.0.0").enabled, true);
  assert.ok(snapshot.modSetHash);
  manager.close();
});

test("malformed bundled index and missing loader fail explicitly", async () => {
  const manager = new Mod3PackageManager(new TrackingRepository(), { worldSeed: 7 });
  await assert.rejects(
    () => manager.initialize({ bundled: { index: { packs: "nope" }, openArchive: async () => { throw new Error("unreachable"); } } }),
    /packs must be an array/
  );
  await assert.rejects(
    () => manager.initialize({ bundled: { index: { schemaVersion: 1, packs: [] } } }),
    /openArchive/
  );
  manager.close();
});

test("bundled resources are fetched file by file and missing files are reported", async () => {
  const fixture = await bundledPackFixture({
    name: "w-fetch-1.0.0",
    entries: [["manifest.json", cityManifest("w-fetch", "1.0.0")]]
  });
  const [entry] = normalizeBundledIndex({ packs: [fixture.indexEntry] });
  const catalogPath = fixture.resourceRoot + "/mod3-package.json";
  const seen = [];
  const onlineFetch = async target => {
    seen.push(String(target));
    if (String(target) !== catalogPath) return { ok: false, status: 404, arrayBuffer: async () => new ArrayBuffer(0) };
    return { ok: true, status: 200, arrayBuffer: async () => new TextEncoder().encode(JSON.stringify(fixture.catalog)).buffer };
  };
  const source = await openBundledResourceArchive(entry, { readFile: createBundledResourceReader({ fetchImpl: onlineFetch }) });
  assert.deepEqual(seen, [catalogPath], "opening a pack reads its build catalog only");
  assert.equal(source.packBytes, fixture.packageBytes);
  assert.equal(source.has("manifest.json"), true);
  await assert.rejects(() => source.read("manifest.json"), /manifest\.json/);
  assert.deepEqual(seen, [catalogPath, fixture.resourceRoot + "/manifest.json"]);
  const offlineFetch = createBundledResourceReader({ fetchImpl: async () => ({ ok: false, status: 404 }) });
  await assert.rejects(() => openBundledResourceArchive(entry, { readFile: offlineFetch }), /mod3-package\.json/);
});

test("canonical index separates default bundles from restore-only predecessors", async () => {
  const index = JSON.parse(await readFile(path.join(ROOT, "assets", "bundled-mods-index.json"), "utf8"));
  const entries = normalizeBundledIndex(index);
  assert.ok(entries.length > 0);
  for (const entry of entries) {
    assert.equal(entry.defaultEnabled, !entry.restoreOnly);
    assert.equal(entry.key, entry.id + "@" + entry.version);
  }
});

test("small real pack integrity matches the catalog when dist is staged", async t => {
  const index = JSON.parse(await readFile(path.join(ROOT, "assets", "bundled-mods-index.json"), "utf8"));
  const target = index.packs.find(pack => pack.id === "core-visual-showcase");
  assert.ok(target);
  let bytes = null;
  try {
    bytes = await readFile(path.join(ROOT, target.file));
  } catch {
    t.skip("dist is not staged in this checkout");
    return;
  }
  const file = {
    name: "Core-Visual-Showcase-1.0.0.yuactionmod",
    size: bytes.length,
    arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
  };
  const pack = await inspectYuActionMod3(file, { allowLarge: true, deviceSupportsLargeImages: true });
  assert.equal(pack.integrity, target.integrity);
  assert.equal(pack.key, target.key);
});

test("full catalog first boot over the staged dist packs (opt-in heavy)", async t => {
// Headless Node has no native image decoder; real browsers and Tauri
// WebViews do. Fixed-map collision PNGs are resource definitions that the
// strict loader decodes at boot, so mirror the tools/bundled-mods.mjs audit
// shim here (Gate R-A does not read assets/** media at boot, and the
// assertion below checks exactly that).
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

  if (process.env.GATE_W_FULL_CATALOG !== "1") {
    t.skip("set GATE_W_FULL_CATALOG=1 to run");
    return;
  }
  const index = JSON.parse(await readFile(path.join(ROOT, "assets", "bundled-mods-index.json"), "utf8"));
  const entries = normalizeBundledIndex(index);
  // Real distribution: the catalog already carries the Gate R-B resource roots,
  // and the expanded tree tauri-resources/bundled-mods is exactly what Tauri
  // ships. When it is present the boot below reads the shipped tree; otherwise
  // the staged artifacts are expanded in memory through the same build
  // pipeline so the contract is still exercised on a package-only checkout.
  const catalogIndex = index;
  assert.equal(normalizeBundledIndex(catalogIndex).length, entries.length);
  const resourceTree = path.join(ROOT, ...BUNDLED_RESOURCE_TREE.split("/"));
  const reads = [];
  let readResource = null;
  if (await pathExists(resourceTree)) {
    readResource = async relativePath => {
      const requested = String(relativePath);
      reads.push(requested);
      const relative = requested.replace(/^bundled-mods\//u, "");
      return readFile(path.join(resourceTree, ...relative.split("/")));
    };
  } else {
    const resources = new Map();
    for (const entry of catalogIndex.packs) {
      const bytes = await readFile(path.join(ROOT, entry.file));
      const expanded = await expandYuActionModArchive(bytes, {
        key: entry.key,
        integrity: entry.integrity,
        mediaProfile: entry.mediaProfile,
        resourceRoot: entry.resourceRoot,
        fileName: entry.file.split("/").pop()
      });
      for (const [relative, content] of expanded.files) resources.set(expanded.indexEntry.resourceRoot + "/" + relative, content);
      resources.set(expanded.indexEntry.resourceRoot + "/mod3-package.json", new TextEncoder().encode(JSON.stringify(expanded.catalog)));
    }
    readResource = async relativePath => {
      reads.push(String(relativePath));
      const content = resources.get(String(relativePath));
      if (!content) throw new Error("missing bundled resource: " + relativePath);
      return content.slice();
    };
  }
  const manager = new Mod3PackageManager(new TrackingRepository(), { worldSeed: 7 });
  const snapshot = await withPngDecodeShim(() => manager.initialize({
    allowLarge: true,
    bundled: { index: catalogIndex, openArchive: entry => openBundledResourceArchive(entry, { readFile: readResource }) }
  }));
  assert.equal(snapshot.packages.length, entries.length);
  assert.ok(snapshot.packages.every(record => record.source === "bundled"));
  assert.ok(snapshot.packages.every(record => !record.quarantinedReason && !record.activationError));
  const defaults = entries.filter(entry => entry.defaultEnabled);
  assert.deepEqual([...snapshot.activePackKeys].sort(), defaults.map(entry => entry.key).sort());
  assert.ok(snapshot.modSetHash);
  // R-A ownership: no pack keeps a whole-archive copy, and every resident
  // buffer stays inside the 2MB JSON metadata bound the loader enforces.
  for (const pack of manager.loadedPacks.values()) {
    const buffers = collectBuffers(pack.archive);
    assert.ok(Math.max(0, ...buffers) <= MOD3_LIMITS.jsonBytes, pack.key + " holds too large a buffer");
    assert.ok(!buffers.includes(pack.archive.packBytes), pack.key + " kept the whole package");
  }
  assert.deepEqual(reads.filter(read => read.includes("/assets/")), [], "boot must not read media bytes");
  // R-A.8: the logical pack representation must not depend on the physical
  // source. Inspecting the default build artifacts through the user ZIP route
  // (the pre-split bundled route) has to yield the same identity, canonical
  // definition, resource definition hashes and modSetHash, so checkpoints and
  // reference locks taken before the split keep matching afterwards.
  const zipPacks = [];
  for (const entry of defaults) {
    const bytes = await readFile(path.join(ROOT, entry.file));
    const zipPack = await withPngDecodeShim(() => inspectYuActionMod3({
      name: entry.file.split("/").pop(),
      size: bytes.length,
      arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
    }, { allowLarge: true, deviceSupportsLargeImages: true }));
    assert.equal(zipPack.key, entry.key);
    assert.equal(zipPack.integrity, entry.integrity);
    assert.equal(zipPack.archive.sourceType, "zip");
    const sourcePack = manager.loadedPacks.get(entry.key);
    assert.equal(sourcePack.archive.sourceType, "bundled");
    assert.equal(sourcePack.integrity, zipPack.integrity);
    assert.equal(sourcePack.canonicalDefinition, zipPack.canonicalDefinition);
    assert.deepEqual(sourcePack.resourceDefinitionHashes, zipPack.resourceDefinitionHashes);
    assert.deepEqual(sourcePack.assetHashes, zipPack.assetHashes);
    zipPacks.push({ ...zipPack, enabled: true });
    zipPack.archive.dispose();
  }
  const zipResolved = await resolveMod3Set(zipPacks, 7);
  assert.deepEqual(zipResolved.packs.map(pack => pack.id + "@" + pack.version), snapshot.activePackKeys);
  assert.equal(zipResolved.modSetHash, snapshot.modSetHash);
  const runtime = new Mod3Runtime();
  const catalog = runtime.load(manager.resolved);
  assert.ok(catalog.length > 0);
  manager.close();
});
