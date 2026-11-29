// Gate A Android clean-install harness (requirement section 4, A-1..A-6).
//
// Headless coverage for the Android/Tauri-specific pieces of the bundled MOD
// batch: APK resource path resolution through the expanded
// bundled-mods/<pack root> resource roots, Windows-vs-Android separator
// normalization, offline first boot
// with every pack default-enabled, MOD manager source/remove behavior, the
// source classification the canvas UI reads (touch-safe operation runs
// through the same pointer path), worldgen/Fantasy dependency chains through
// the shared synchronizeBundled mechanism (Gate W), restart persistence
// without IndexedDB archive copies, and lazy asset memory (no eager Blob
// URLs, on-demand url, revoke/dispose accounting).
// No Android SDK, device, APK install, touch screen, or RAM measurement is
// available here; those stay reported as unexecuted physical checks. This
// suite proves the shared mechanism those checks would exercise.
//
// Scenario matrix (Given/When/Expected -> test):
//  1. index entry resource root / normalize + traversal rejected / missing
//     root rejected -> apk-path test
//  2. resource root and artifact path with backslashes / normalize / forward
//     slash paths, basename intact -> separator test
//  3. offline fetch stub serving only the APK resource root / per-file reader
//     / resolves through bundled-mods/, never touches the network -> offline
//     test
//  4. stub missing the resource root / open / explicit error naming the pack
//     key and the catalog path -> missing-resource test
//  5. empty repo + full index, offline / initialize / all detected+enabled,
//     quarantine 0, resolve ok, hash set -> first-boot tests
//  6. loader missing one APK file / initialize / explicit quarantine for
//     that key, others resolve, never silently dropped -> quarantine test
//  7. booted manager / remove bundled / rejected; install+remove user / ok;
//     snapshot carries bundled/user source for the UI -> manager test
//  8. foundations (tiles/core/biomes roles) + consumers / disable+remove
//     foundation / rejected, state and hash unchanged -> dependency test
//  9. enabled leaf / disable, restart, re-enable / override persists, hash
//     stable, repo writes never carry bytes, bytes re-read from the loader
//     on every boot (no IndexedDB copy) -> restart test
// 10. loaded packs / count Blob URLs + archive cache / zero eager Blobs,
//     JSON-only cache -> lazy boot test
// 11. realm asset via registry / url on demand, disable pack / registry
//     disposed and URLs released; refcount accounting on switch -> lazy tests
// 12. resolved set / runtime.load + generator world; real canonical index /
//     composition (realms/biomes/4.5/tiles), path safety, harness ok ->
//     gameplay + catalog tests
import test from "node:test";
import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";
import { MemoryMod3Repository, Mod3PackageManager } from "../src/mods3/package-store.js";
import { Mod3AssetRegistry } from "../src/mods3/asset-registry.js";
import { Mod3Runtime } from "../src/mods3/runtime.js";
import { normalizeBundledIndex, openBundledResourceArchive } from "../src/mods3/bundled-source.js";
import { createBundledResourceReader } from "../src/mods3/bundled-resources.js";
import { androidPathIssues, auditAndroidBundled, findCaseCollisions } from "../tools/android-bundled-harness.mjs";
import { bundledHarness, minimalManifest, storedZip } from "./mod3-test-helpers.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");

function streetsExport() {
  return {
    exports: { generator: ["streets"] },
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
  };
}

function foundationManifest(id, version) {
  return minimalManifest({ id: id, name: id, version: version, ...streetsExport() });
}

function realmManifest(id, version, foundationId, foundationVersion) {
  return minimalManifest({
    id: id,
    name: id,
    version: version,
    imports: [{ pack: foundationId, version: "^" + foundationVersion, required: true, allow: ["generator:streets"] }]
  });
}

function audioManifest(id, version) {
  return minimalManifest({
    id: id,
    name: id,
    version: version,
    features: ["resource-federation-v1"],
    audioAssets: [{ id: "s1", name: "S", asset: "assets/s.ogg", category: "ambient", loop: false }]
  });
}

const OGG_BYTES = new Uint8Array([0x4f, 0x67, 0x67, 0x53, 0x00, 0x00, 0x00, 0x00]);

// Build synthetic packs the way the build pipeline does: strict ZIP build
// artifact -> expanded APK resource root plus its build catalog. The runtime
// only receives the per-file reader, so no whole archive is available to it.
async function buildAndroidHarness(defs) {
  const harness = await bundledHarness(defs.map(def => {
    const entries = [["manifest.json", def.manifest]];
    if (def.audio) entries.push(["assets/s.ogg", OGG_BYTES]);
    return { name: def.name, entries: entries };
  }));
  return {
    index: harness.index,
    calls: harness.calls,
    fixtures: harness.fixtures,
    byKey: harness.byKey,
    openArchive: harness.openArchive
  };
}

function bundledOptions(harness) {
  return { index: harness.index, openArchive: harness.openArchive };
}

// The expanded APK resource tree of the given packs, keyed by the spot the
// WebView fetches from: bundled-mods/<pack root>/<file>. This is what an APK
// actually ships for Gate R-A, so an offline stub over it proves both that
// boot needs no network and that no whole .yuactionmod was ever requested.
function apkResourceFiles(fixtures) {
  const filesByPath = new Map();
  for (const fixture of fixtures) {
    for (const [relative, content] of fixture.files) filesByPath.set(fixture.resourceRoot + "/" + relative, content);
    filesByPath.set(fixture.resourceRoot + "/mod3-package.json", new TextEncoder().encode(JSON.stringify(fixture.catalog)));
  }
  return filesByPath;
}

// Offline Android fetch: serves only APK-resident expanded resources, records
// every URL, and answers 404 for anything else.
function offlineApkFetch(filesByPath) {
  const urls = [];
  const fetch = async url => {
    const key = String(url);
    urls.push(key);
    const bytes = filesByPath.get(key);
    if (!bytes) return { ok: false, status: 404, arrayBuffer: async () => new ArrayBuffer(0) };
    return { ok: true, status: 200, arrayBuffer: async () => bytes.slice().buffer };
  };
  return { urls: urls, fetch: fetch };
}

// Repository that rejects any bundled archive bytes at the write boundary,
// proving IndexedDB keeps metadata/preferences only (restart re-reads bytes
// from the APK resources instead of copying them).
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

function androidPackSet() {
  return [
    { name: "yu-standard-tiles-1.1.0", manifest: foundationManifest("yu-standard-tiles", "1.1.0") },
    { name: "tiles-consumer-2.0.0", manifest: realmManifest("tiles-consumer", "2.0.0", "yu-standard-tiles", "1.1.0") },
    { name: "fantasy-realms-core-1.1.0", manifest: foundationManifest("fantasy-realms-core", "1.1.0") },
    { name: "a-realm-1.0.0", manifest: realmManifest("a-realm", "1.0.0", "fantasy-realms-core", "1.1.0") },
    { name: "worldgen-biomes-0.3.0", manifest: foundationManifest("worldgen-biomes", "0.3.0") },
    { name: "biomes-consumer-1.0.0", manifest: realmManifest("biomes-consumer", "1.0.0", "worldgen-biomes", "0.3.0") }
  ];
}

test("A-1 APK resource roots normalize separators and reject escapes", async () => {
  const [entry] = normalizeBundledIndex({ packs: [{
    id: "a-tiles",
    version: "1.1.0",
    key: "a-tiles@1.1.0",
    file: "dist\\a-tiles\\A-Tiles-1.1.0.yuactionmod",
    resourceRoot: "bundled-mods\\a-tiles\\1.1.0",
    integrity: "x".repeat(64),
    mediaProfile: "normal",
    defaultEnabled: true,
    dependencies: []
  }]});
  assert.equal(entry.resourceRoot, "bundled-mods/a-tiles/1.1.0");
  assert.equal(entry.file, "dist/a-tiles/A-Tiles-1.1.0.yuactionmod");
  assert.equal(entry.basename, "A-Tiles-1.1.0.yuactionmod");
  assert.throws(() => normalizeBundledIndex({ packs: [{
    id: "evil",
    version: "1.0.0",
    key: "evil@1.0.0",
    file: "dist/../evil.yuactionmod",
    resourceRoot: "bundled-mods/evil",
    integrity: "y".repeat(64)
  }] }), /inside the app resources/);
  assert.throws(() => normalizeBundledIndex({ packs: [{
    id: "evil-root",
    version: "1.0.0",
    key: "evil-root@1.0.0",
    resourceRoot: "bundled-mods/../../secrets",
    integrity: "y".repeat(64)
  }] }), /inside the app resources/);
  await assert.rejects(
    () => openBundledResourceArchive({ key: "a-tiles@1.1.0", resourceRoot: "" }, { readFile: async () => new Uint8Array() }),
    /resourceRoot/
  );
});

test("A-1/A-2 the offline reader walks the APK resource root file by file", async () => {
  const harness = await buildAndroidHarness([
    { name: "a-tiles-1.1.0", manifest: foundationManifest("a-tiles", "1.1.0") }
  ]);
  const fixture = harness.byKey.get("a-tiles@1.1.0");
  const apkStub = offlineApkFetch(apkResourceFiles([fixture]));
  const [entry] = normalizeBundledIndex(harness.index);
  const source = await openBundledResourceArchive(entry, { readFile: createBundledResourceReader({ fetchImpl: apkStub.fetch }) });
  assert.equal(source.packBytes, fixture.packageBytes);
  assert.deepEqual(apkStub.urls, [fixture.resourceRoot + "/mod3-package.json"]);
  assert.equal((await source.readJson("manifest.json")).id, "a-tiles");
  assert.deepEqual(apkStub.urls, [fixture.resourceRoot + "/mod3-package.json", fixture.resourceRoot + "/manifest.json"]);
  const emptyReader = createBundledResourceReader({ fetchImpl: offlineApkFetch(new Map()).fetch });
  await assert.rejects(() => openBundledResourceArchive(entry, { readFile: emptyReader }), error => {
    const message = String((error && error.message) || error);
    return message.includes("a-tiles@1.1.0") && message.includes(fixture.resourceRoot + "/mod3-package.json");
  });
});

test("A-2 offline first boot enables every bundled pack with zero quarantine", async () => {
  const harness = await buildAndroidHarness(androidPackSet());
  const stub = offlineApkFetch(apkResourceFiles(harness.fixtures));
  const manager = new Mod3PackageManager(new TrackingRepository(), { worldSeed: 7 });
  const snapshot = await manager.initialize({
    bundled: { index: harness.index, openArchive: entry => openBundledResourceArchive(entry, { readFile: createBundledResourceReader({ fetchImpl: stub.fetch }) }) }
  });
  assert.equal(snapshot.packages.length, 6);
  for (const record of snapshot.packages) {
    assert.equal(record.source, "bundled");
    assert.equal(record.enabled, true);
    assert.equal(record.quarantinedReason, null);
    assert.equal(record.activationError, null);
  }
  assert.equal(snapshot.activePackKeys.length, 6);
  assert.ok(snapshot.modSetHash);
  for (const url of stub.urls) assert.ok(url.startsWith("bundled-mods/"), "first boot must read APK resources only: " + url);
  assert.equal(stub.urls.some(url => /\.(?:png|wav|mp3|ogg|webm)$/u.test(url)), false, "boot must not read media bytes");
  manager.close();
});

test("A-1 missing APK resource quarantines explicitly without silent loss", async () => {
  const harness = await buildAndroidHarness(androidPackSet());
  const missingKey = "a-realm@1.0.0";
  const missingRoot = harness.byKey.get(missingKey).resourceRoot + "/";
  const filesByPath = apkResourceFiles(harness.fixtures);
  for (const path of [...filesByPath.keys()]) if (path.startsWith(missingRoot)) filesByPath.delete(path);
  const readFile = createBundledResourceReader({ fetchImpl: offlineApkFetch(filesByPath).fetch });
  const manager = new Mod3PackageManager(new TrackingRepository(), { worldSeed: 7 });
  const snapshot = await manager.initialize({ bundled: { index: harness.index, openArchive: entry => openBundledResourceArchive(entry, { readFile: readFile }) } });
  assert.equal(snapshot.packages.length, 6);
  assert.equal(packById(snapshot, missingKey).enabled, false);
  assert.ok(String(packById(snapshot, missingKey).quarantinedReason).includes(missingKey));
  assert.equal(packById(snapshot, "fantasy-realms-core@1.1.0").enabled, true);
  assert.ok(snapshot.modSetHash);
  manager.close();
});

test("A-3 bundled packs are classified and non-removable while user packs are removable", async () => {
  const harness = await buildAndroidHarness([
    { name: "a-city-1.0.0", manifest: foundationManifest("a-city", "1.0.0") }
  ]);
  const manager = new Mod3PackageManager(new TrackingRepository(), { worldSeed: 7 });
  await manager.initialize({ bundled: bundledOptions(harness) });
  await assert.rejects(() => manager.remove("a-city@1.0.0"), /bundled|削除/);
  const userFile = storedZip([["manifest.json", minimalManifest({ id: "a-user", name: "A User", version: "1.0.0" })]], "a-user.yuactionmod");
  const installed = await manager.install(userFile);
  assert.equal(installed.record.source, "user");
  assert.equal(await manager.remove("a-user@1.0.0"), true);
  assert.equal(packById(manager.snapshot(), "a-city@1.0.0").source, "bundled");
  manager.close();
});

test("A-3/A-6 dependency foundations cannot be disabled or removed", async () => {
  const harness = await buildAndroidHarness(androidPackSet());
  const manager = new Mod3PackageManager(new TrackingRepository(), { worldSeed: 7 });
  await manager.initialize({ bundled: bundledOptions(harness) });
  const hashBefore = manager.snapshot().modSetHash;
  for (const key of ["yu-standard-tiles@1.1.0", "fantasy-realms-core@1.1.0", "worldgen-biomes@0.3.0"]) {
    await assert.rejects(() => manager.setEnabled(key, false));
    await assert.rejects(() => manager.remove(key));
    assert.equal(packById(manager.snapshot(), key).enabled, true);
  }
  assert.equal(manager.snapshot().activePackKeys.length, 6);
  assert.equal(manager.snapshot().modSetHash, hashBefore);
  manager.close();
});

test("A-6 restart persists overrides without copying archives to IndexedDB", async () => {
  const harness = await buildAndroidHarness(androidPackSet());
  const repository = new TrackingRepository();
  const manager = new Mod3PackageManager(repository, { worldSeed: 7 });
  const first = await manager.initialize({ bundled: bundledOptions(harness) });
  const hashEnabled = first.modSetHash;
  await manager.setEnabled("tiles-consumer@2.0.0", false);
  assert.equal(packById(manager.snapshot(), "tiles-consumer@2.0.0").enabled, false);
  manager.close();
  const callsBefore = harness.calls.length;
  const second = new Mod3PackageManager(repository, { worldSeed: 7 });
  const restarted = await second.initialize({ bundled: bundledOptions(harness) });
  assert.equal(packById(restarted, "tiles-consumer@2.0.0").enabled, false);
  assert.equal(packById(restarted, "yu-standard-tiles@1.1.0").enabled, true);
  assert.ok(harness.calls.length > callsBefore);
  let storedBytes = 0;
  for (const row of repository.records.values()) {
    assert.equal("bytes" in row, false);
    storedBytes += JSON.stringify(row).length;
  }
  assert.ok(storedBytes < 64 * 1024);
  await second.setEnabled("tiles-consumer@2.0.0", true);
  second.close();
  const third = new Mod3PackageManager(repository, { worldSeed: 7 });
  const reenabled = await third.initialize({ bundled: bundledOptions(harness) });
  assert.equal(packById(reenabled, "tiles-consumer@2.0.0").enabled, true);
  assert.equal(reenabled.modSetHash, hashEnabled);
  third.close();
});

test("A-5 boot creates no eager Blob URLs and caches JSON only", async () => {
  const harness = await buildAndroidHarness([
    { name: "a-city-1.0.0", manifest: foundationManifest("a-city", "1.0.0") },
    { name: "a-jingle-1.0.0", manifest: audioManifest("a-jingle", "1.0.0"), audio: true }
  ]);
  const manager = new Mod3PackageManager(new TrackingRepository(), { worldSeed: 7 });
  await manager.initialize({ bundled: bundledOptions(harness) });
  assert.equal(manager.loadedPacks.size, 2);
  for (const pack of manager.loadedPacks.values()) {
    assert.equal(pack.assetRegistry.objectUrls.size, 0);
    for (const key of pack.archive.cache.keys()) {
      assert.ok(key.endsWith(".json"), "only small JSON stays cached, never expanded media: " + key);
    }
  }
  manager.close();
});

test("A-5 realm assets materialize on demand and release on disable", async () => {
  const harness = await buildAndroidHarness([
    { name: "a-jingle-1.0.0", manifest: audioManifest("a-jingle", "1.0.0"), audio: true }
  ]);
  const manager = new Mod3PackageManager(new TrackingRepository(), { worldSeed: 7 });
  await manager.initialize({ bundled: bundledOptions(harness) });
  const pack = manager.loadedPacks.get("a-jingle@1.0.0");
  assert.ok(pack);
  assert.equal(pack.assetRegistry.objectUrls.size, 0);
  const url = await pack.assetRegistry.url("assets/s.ogg");
  assert.equal(typeof url, "string");
  assert.equal(pack.assetRegistry.objectUrls.size, 1);
  await manager.setEnabled("a-jingle@1.0.0", false);
  assert.equal(pack.assetRegistry.objectUrls.size, 0);
  manager.close();
});

test("A-5 asset URLs are refcounted and fully released on realm switch", async () => {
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
    createObjectURL: blob => { created.push(blob); return "blob:android-" + created.length; },
    revokeObjectURL: url => { revoked.push(url); }
  };
  const registry = new Mod3AssetRegistry("a-realm", fakeArchive, "normal", fakeUrl);
  const first = await registry.url("assets/pic.png");
  const second = await registry.url("assets/pic.png");
  assert.equal(first, second);
  assert.equal(created.length, 1);
  assert.equal(registry.revoke("assets/pic.png"), true);
  assert.deepEqual(revoked, []);
  registry.dispose();
  assert.deepEqual(revoked, [first]);
});

test("A-4 resolved packs drive generator gameplay with fantasy chains resolved", async () => {
  const harness = await buildAndroidHarness([
    { name: "a-city-1.0.0", manifest: foundationManifest("a-city", "1.0.0") },
    { name: "fantasy-realms-core-1.1.0", manifest: foundationManifest("fantasy-realms-core", "1.1.0") },
    { name: "a-realm-1.0.0", manifest: realmManifest("a-realm", "1.0.0", "fantasy-realms-core", "1.1.0") }
  ]);
  const manager = new Mod3PackageManager(new TrackingRepository(), { worldSeed: 7 });
  await manager.initialize({ bundled: bundledOptions(harness) });
  const runtime = new Mod3Runtime();
  const catalog = runtime.load(manager.resolved);
  assert.ok(catalog.some(entry => entry.id === "a-city:streets"));
  assert.ok(runtime.gameplayGenerationCatalog().some(entry => entry.key === "generator:a-city:streets"));
  const started = runtime.createGameplayWorld({ kind: "generator", id: "a-city:streets" }, { seed: 7, objectiveSize: 31 });
  assert.equal(started.world.mode, "chunked");
  assert.ok(manager.snapshot().activePackKeys.includes("a-realm@1.0.0"));
  manager.close();
});

test("A-4 canonical Android catalog carries every required gameplay family", async () => {
  const index = JSON.parse(await readFile(path.join(ROOT, "assets", "bundled-mods-index.json"), "utf8"));
  const entries = normalizeBundledIndex(index);
  assert.ok(entries.length > 0);
  const byId = new Map(entries.map(entry => [entry.id, entry]));
  for (const id of ["yu-standard-tiles", "worldgen-biomes", "fantasy-realms-core", "worldgen45-showcase"]) {
    assert.ok(byId.has(id), "canonical catalog is missing " + id);
  }
  const realms = entries.filter(entry => entry.id.startsWith("fantasy-") && entry.dependencies.some(dep => dep.pack === "fantasy-realms-core"));
  assert.ok(realms.length >= 3, "need at least three Fantasy realms, saw " + realms.length);
  for (const entry of entries) {
    assert.equal(entry.defaultEnabled, !entry.restoreOnly);
    assert.deepEqual(androidPathIssues(entry.file), []);
  }
  assert.deepEqual(findCaseCollisions(entries.map(entry => entry.basename)), []);
});

test("A-1 Android APK harness passes on the built resource tree", async t => {
  try {
    await stat(path.join(ROOT, "tauri-resources", "bundled-mods"));
  } catch {
    t.skip("tauri-resources/bundled-mods is not built; run node tools/build-bundled-resources.mjs expand first");
    return;
  }
  const result = await auditAndroidBundled({ root: ROOT });
  assert.deepEqual(result.errors, []);
  // Gate BR-X section 20: this PASS is structural only, never an executed
  // APK/device check.
  assert.equal(result.scope, "structural");
  assert.equal(result.runtimeTransport, "MANUAL_REQUIRED");
  assert.ok(result.checks.indexEntries > 0);
  assert.equal(result.checks.indexResourceFiles, result.checks.resourceFiles);
  assert.equal(result.checks.resourceTarget, "bundled-mods");
  assert.ok(result.checks.sharedBasenames > 0, "identical file names across packs must stay distinct through the pack root");
});
