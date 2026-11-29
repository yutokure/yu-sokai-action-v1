// Gate M migration / coexistence harness (requirement sections 5 and 6).
// Headless coverage for upgrade with pre-existing IndexedDB and external
// MOD coexistence, reusing the Gate W/A shared mechanism
// (bundled-source.js + synchronizeBundled, metadata-only bundled storage).
// Physical installer/APK boot and device memory remain unexecuted.
// Scenario matrix (Given/When/Expected -> test):
//  1. empty repo + index / init / all enabled, hash set, no bytes -> empty
//  2. legacy user rows + legacyV2 / init / preserved, bundled added -> legacy
//  3. user consumer + bundled foundation / install+restart / coexist -> consumer
//  4. null/string/missing-key/corrupt rows / init / quarantined, bundled ok -> malformed
//  5. same ID diff version pre-existing user / migration / user wins, bundled
//     disabled but preserved, repo final, hash stable -> duplicate
//  6. same key same version user override / init / user wins, remove falls
//     back to bundled -> same-key
//  7. normal import / install / source=user with bytes, restart ok -> import
//  8. bundled remove / rejected; user remove / ok -> removal
//  9. disable/restart/re-enable + quiet restart / hash returns+stable -> restart
// 10. broken user dependency / install+restart / bundled resolve ok -> resilience
import test from "node:test";
import assert from "node:assert/strict";
import { MemoryMod3Repository, Mod3PackageManager } from "../src/mods3/package-store.js";
import { inspectYuActionMod3 } from "../src/mods3/package-loader.js";
import { bundledHarness, minimalManifest, storedZip } from "./mod3-test-helpers.mjs";

function cavesExport() {
  return {
    exports: { generator: ["caves"] },
    generators: [{ id: "caves", kind: "cave", class: "classic", space: { mode: "fixed", width: 31, height: 31 } }]
  };
}

function consumerManifest(id, version, foundationId) {
  return minimalManifest({
    id, name: id, version,
    imports: [{ pack: foundationId, version: "^1.0.0", required: true, allow: ["generator:caves"] }]
  });
}
async function buildBundledHarness(defs) {
  // Bundled packs are built and expanded the way the product pipeline does:
  // strict ZIP build artifact -> per-file resource root + build catalog. The
  // runtime only ever receives the per-file reader (Gate R-A).
  const harness = await bundledHarness(defs.map(def => ({ name: def.name, entries: [["manifest.json", def.manifest]] })));
  return { index: harness.index, openArchive: harness.openArchive };
}
function bundledOptions(harness) {
  return { index: harness.index, openArchive: harness.openArchive };
}
class TrackingRepository extends MemoryMod3Repository {
  async putMany(records) {
    for (const record of records) {
      if (record && record.source === "bundled") {
        assert.equal("bytes" in record, false, "bundled bytes in IDB: " + record.key);
      }
    }
    return super.putMany(records);
  }
}
class LegacyRepository extends TrackingRepository {
  constructor(rows = [], legacyV2 = []) {
    super(rows);
    this.legacyV2 = legacyV2;
  }
  async legacyV2Records() {
    return this.legacyV2;
  }
}
class CorruptListRepository extends TrackingRepository {
  constructor(rows) {
    super([]);
    this.corruptRows = rows;
  }
  async list() {
    return this.corruptRows;
  }
}
function packByKey(snapshot, key) {
  return snapshot.packages.find(record => record.key === key);
}
test("M empty DB migrates to all bundled enabled with metadata only", async () => {
  const harness = await buildBundledHarness([
    { name: "m-empty-a-1.0.0", manifest: minimalManifest({ id: "m-empty-a", name: "M Empty A", version: "1.0.0", ...cavesExport() }) },
    { name: "m-empty-b-1.0.0", manifest: minimalManifest({ id: "m-empty-b", name: "M Empty B", version: "1.0.0" }) }
  ]);
  const repository = new TrackingRepository();
  const manager = new Mod3PackageManager(repository, { worldSeed: 7 });
  const snapshot = await manager.initialize({ bundled: bundledOptions(harness) });
  assert.equal(snapshot.packages.length, 2);
  for (const record of snapshot.packages) {
    assert.equal(record.source, "bundled");
    assert.equal(record.enabled, true);
    assert.equal(record.quarantinedReason, null);
  }
  assert.equal(snapshot.activePackKeys.length, 2);
  assert.ok(snapshot.modSetHash);
  for (const row of repository.records.values()) {
    assert.equal(row.source, "bundled");
    assert.equal("bytes" in row, false);
  }
  manager.close();
});
test("M legacy user rows and v2 history survive bundled migration", async () => {
  const harness = await buildBundledHarness([
    { name: "m-base-1.0.0", manifest: minimalManifest({ id: "m-base", name: "M Base", version: "1.0.0", ...cavesExport() }) }
  ]);
  const userFile = storedZip([["manifest.json", minimalManifest({ id: "m-legacy-user", name: "M Legacy User", version: "1.0.0" })]], "m-legacy-user.yuactionmod");
  const userPack = await inspectYuActionMod3(userFile, { allowLarge: true, deviceSupportsLargeImages: true });
  const userBytes = await userFile.arrayBuffer();
  const repository = new LegacyRepository([{
    key: userPack.key, id: userPack.id, name: "M Legacy User", version: "1.0.0",
    filename: userFile.name, bytes: userBytes, integrity: userPack.integrity,
    mediaProfile: "normal", manifest: userPack.manifest, source: "user",
    enabled: true, installedAt: 1000, updatedAt: 1000, warnings: [],
    quarantinedReason: null, activationError: null
  }], [{ name: "old.yuactionmod", bytes: new ArrayBuffer(1) }]);
  const manager = new Mod3PackageManager(repository, { worldSeed: 7 });
  const snapshot = await manager.initialize({ bundled: bundledOptions(harness) });
  assert.equal(snapshot.legacyV2Count, 1);
  const user = packByKey(snapshot, "m-legacy-user@1.0.0");
  assert.ok(user);
  assert.equal(user.source, "user");
  assert.equal(user.enabled, true);
  assert.equal(packByKey(snapshot, "m-base@1.0.0").enabled, true);
  assert.ok(snapshot.modSetHash);
  assert.ok("bytes" in repository.records.get("m-legacy-user@1.0.0"));
  assert.equal("bytes" in repository.records.get("m-base@1.0.0"), false);
  manager.close();
});
test("M user consumer depending on bundled foundation resolves alongside it", async () => {
  const harness = await buildBundledHarness([
    { name: "m-foundation-1.0.0", manifest: minimalManifest({ id: "m-foundation", name: "M Foundation", version: "1.0.0", ...cavesExport() }) }
  ]);
  const repository = new TrackingRepository();
  const manager = new Mod3PackageManager(repository, { worldSeed: 7 });
  await manager.initialize({ bundled: bundledOptions(harness) });
  const consumerFile = storedZip([["manifest.json", consumerManifest("m-consumer", "1.0.0", "m-foundation")]], "m-consumer.yuactionmod");
  const installed = await manager.install(consumerFile);
  assert.equal(installed.record.source, "user");
  assert.equal(installed.record.enabled, true);
  const hashBefore = manager.snapshot().modSetHash;
  manager.close();
  const restored = new Mod3PackageManager(repository, { worldSeed: 7 });
  const snapshot = await restored.initialize({ bundled: bundledOptions(harness) });
  assert.equal(packByKey(snapshot, "m-consumer@1.0.0").enabled, true);
  assert.equal(packByKey(snapshot, "m-foundation@1.0.0").enabled, true);
  assert.equal(snapshot.modSetHash, hashBefore);
  restored.close();
});
test("M malformed user rows never disable bundled packs or the base game", async () => {
  const harness = await buildBundledHarness([
    { name: "m-good-1.0.0", manifest: minimalManifest({ id: "m-good", name: "M Good", version: "1.0.0", ...cavesExport() }) }
  ]);
  const corruptBytes = new Uint8Array([1, 2, 3]).buffer;
  const rows = [
    null,
    "just-a-string",
    42,
    { filename: "no-identity.yuactionmod", source: "user", enabled: true },
    { id: "m-no-bytes", version: "1.0.0", filename: "m-no-bytes.yuactionmod", source: "user", enabled: true, installedAt: 1, updatedAt: 2 },
    { key: "m-corrupt@1.0.0", id: "m-corrupt", name: "M Corrupt", version: "1.0.0", filename: "m-corrupt.yuactionmod", bytes: corruptBytes, integrity: "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx", source: "user", enabled: true, installedAt: 1, updatedAt: 3, warnings: [], quarantinedReason: null, activationError: null }
  ];
  const manager = new Mod3PackageManager(new CorruptListRepository(rows), { worldSeed: 7 });
  const snapshot = await manager.initialize({ bundled: bundledOptions(harness) });
  const good = packByKey(snapshot, "m-good@1.0.0");
  assert.ok(good);
  assert.equal(good.enabled, true);
  assert.ok(snapshot.modSetHash);
  assert.ok(snapshot.activePackKeys.includes("m-good@1.0.0"));
  assert.equal(packByKey(snapshot, "m-no-bytes@1.0.0").enabled, false);
  assert.ok(packByKey(snapshot, "m-no-bytes@1.0.0").quarantinedReason);
  assert.equal(packByKey(snapshot, "m-corrupt@1.0.0").enabled, false);
  manager.close();
});
test("M same-ID user vs bundled resolves deterministically without deleting user", async () => {
  const harness = await buildBundledHarness([
    { name: "m-dup-1.0.0", manifest: minimalManifest({ id: "m-dup", name: "M Dup", version: "1.0.0" }) }
  ]);
  const userFile = storedZip([["manifest.json", minimalManifest({ id: "m-dup", name: "M Dup", version: "2.0.0" })]], "m-dup-2.0.0.yuactionmod");
  const userPack = await inspectYuActionMod3(userFile, { allowLarge: true, deviceSupportsLargeImages: true });
  const userBytes = await userFile.arrayBuffer();
  const repository = new TrackingRepository([{
    key: userPack.key, id: userPack.id, name: "M Dup", version: "2.0.0",
    filename: userFile.name, bytes: userBytes, integrity: userPack.integrity,
    mediaProfile: "normal", manifest: userPack.manifest, source: "user",
    enabled: true, installedAt: 1000, updatedAt: 1000, warnings: [],
    quarantinedReason: null, activationError: null
  }]);
  const manager = new Mod3PackageManager(repository, { worldSeed: 7 });
  const first = await manager.initialize({ bundled: bundledOptions(harness) });
  assert.equal(packByKey(first, "m-dup@2.0.0").enabled, true);
  assert.equal(packByKey(first, "m-dup@1.0.0").enabled, false);
  assert.deepEqual(first.activePackKeys, ["m-dup@2.0.0"]);
  assert.equal(repository.records.get("m-dup@1.0.0").enabled, false);
  assert.ok("bytes" in repository.records.get("m-dup@2.0.0"));
  const hashFirst = first.modSetHash;
  manager.close();
  const secondManager = new Mod3PackageManager(repository, { worldSeed: 7 });
  const second = await secondManager.initialize({ bundled: bundledOptions(harness) });
  assert.equal(second.modSetHash, hashFirst);
  assert.deepEqual(second.activePackKeys, ["m-dup@2.0.0"]);
  secondManager.close();
});
test("M same key user override wins and removal falls back to bundled", async () => {
  const harness = await buildBundledHarness([
    { name: "m-same-1.0.0", manifest: minimalManifest({ id: "m-same", name: "Bundled Same", version: "1.0.0" }) }
  ]);
  const userFile = storedZip([["manifest.json", minimalManifest({ id: "m-same", name: "User Same", version: "1.0.0" })]], "m-same-1.0.0.yuactionmod");
  const userPack = await inspectYuActionMod3(userFile, { allowLarge: true, deviceSupportsLargeImages: true });
  const userBytes = await userFile.arrayBuffer();
  const repository = new TrackingRepository([{
    key: userPack.key, id: userPack.id, name: "User Same", version: "1.0.0",
    filename: userFile.name, bytes: userBytes, integrity: userPack.integrity,
    mediaProfile: "normal", manifest: userPack.manifest, source: "user",
    enabled: true, installedAt: 1000, updatedAt: 2000, warnings: [],
    quarantinedReason: null, activationError: null
  }]);
  const manager = new Mod3PackageManager(repository, { worldSeed: 7 });
  const snapshot = await manager.initialize({ bundled: bundledOptions(harness) });
  assert.equal(snapshot.packages.length, 1);
  assert.equal(snapshot.packages[0].source, "user");
  assert.equal(await manager.remove("m-same@1.0.0"), true);
  manager.close();
  const restored = new Mod3PackageManager(repository, { worldSeed: 7 });
  const afterRemove = await restored.initialize({ bundled: bundledOptions(harness) });
  assert.equal(afterRemove.packages[0].source, "bundled");
  assert.equal(afterRemove.packages[0].enabled, true);
  restored.close();
});
test("M importing normal mod stores source=user and survives restart", async () => {
  const harness = await buildBundledHarness([
    { name: "m-base2-1.0.0", manifest: minimalManifest({ id: "m-base2", name: "M Base2", version: "1.0.0", ...cavesExport() }) }
  ]);
  const repository = new TrackingRepository();
  const manager = new Mod3PackageManager(repository, { worldSeed: 7 });
  await manager.initialize({ bundled: bundledOptions(harness) });
  const userFile = storedZip([["manifest.json", minimalManifest({ id: "m-imported", name: "M Imported", version: "1.0.0" })]], "m-imported.yuactionmod");
  const installed = await manager.install(userFile);
  assert.equal(installed.record.source, "user");
  assert.equal(installed.record.enabled, true);
  const hashBefore = manager.snapshot().modSetHash;
  manager.close();
  const restored = new Mod3PackageManager(repository, { worldSeed: 7 });
  const snapshot = await restored.initialize({ bundled: bundledOptions(harness) });
  assert.equal(packByKey(snapshot, "m-imported@1.0.0").source, "user");
  assert.equal(snapshot.modSetHash, hashBefore);
  assert.equal(await restored.remove("m-imported@1.0.0"), true);
  assert.ok(packByKey(restored.snapshot(), "m-base2@1.0.0"));
  restored.close();
});
test("M bundled non-removable while user removable", async () => {
  const harness = await buildBundledHarness([
    { name: "m-leaf-1.0.0", manifest: minimalManifest({ id: "m-leaf", name: "M Leaf", version: "1.0.0" }) }
  ]);
  const manager = new Mod3PackageManager(new TrackingRepository(), { worldSeed: 7 });
  await manager.initialize({ bundled: bundledOptions(harness) });
  const hashBefore = manager.snapshot().modSetHash;
  await assert.rejects(() => manager.remove("m-leaf@1.0.0"), /削除|bundled/);
  assert.equal(manager.snapshot().modSetHash, hashBefore);
  const userFile = storedZip([["manifest.json", minimalManifest({ id: "m-temp", name: "M Temp", version: "1.0.0" })]], "m-temp.yuactionmod");
  await manager.install(userFile);
  assert.equal(await manager.remove("m-temp@1.0.0"), true);
  manager.close();
});
test("M disable persist and hash stable across quiet restart", async () => {
  const harness = await buildBundledHarness([
    { name: "m-toggle-a-1.0.0", manifest: minimalManifest({ id: "m-toggle-a", name: "M Toggle A", version: "1.0.0", ...cavesExport() }) },
    { name: "m-toggle-b-1.0.0", manifest: minimalManifest({ id: "m-toggle-b", name: "M Toggle B", version: "1.0.0" }) }
  ]);
  const repository = new TrackingRepository();
  const manager = new Mod3PackageManager(repository, { worldSeed: 7 });
  const first = await manager.initialize({ bundled: bundledOptions(harness) });
  const hashEnabled = first.modSetHash;
  await manager.setEnabled("m-toggle-b@1.0.0", false);
  const hashDisabled = manager.snapshot().modSetHash;
  assert.notEqual(hashDisabled, hashEnabled);
  manager.close();
  const second = new Mod3PackageManager(repository, { worldSeed: 7 });
  const restarted = await second.initialize({ bundled: bundledOptions(harness) });
  assert.equal(packByKey(restarted, "m-toggle-b@1.0.0").enabled, false);
  assert.equal(restarted.modSetHash, hashDisabled);
  await second.setEnabled("m-toggle-b@1.0.0", true);
  second.close();
  const third = new Mod3PackageManager(repository, { worldSeed: 7 });
  const reenabled = await third.initialize({ bundled: bundledOptions(harness) });
  assert.equal(reenabled.modSetHash, hashEnabled);
  third.close();
  const fourth = new Mod3PackageManager(repository, { worldSeed: 7 });
  const quiet = await fourth.initialize({ bundled: bundledOptions(harness) });
  assert.equal(quiet.modSetHash, hashEnabled);
  fourth.close();
});
test("M broken user dependency does not break bundled resolve", async () => {
  const harness = await buildBundledHarness([
    { name: "m-steady-1.0.0", manifest: minimalManifest({ id: "m-steady", name: "M Steady", version: "1.0.0", ...cavesExport() }) }
  ]);
  const repository = new TrackingRepository();
  const manager = new Mod3PackageManager(repository, { worldSeed: 7 });
  await manager.initialize({ bundled: bundledOptions(harness) });
  const brokenFile = storedZip([["manifest.json", minimalManifest({
    id: "m-broken", name: "M Broken", version: "1.0.0",
    imports: [{ pack: "m-missing", version: "^1.0.0", required: true, allow: ["generator:caves"] }]
  })]], "m-broken.yuactionmod");
  const installed = await manager.install(brokenFile);
  assert.equal(installed.record.enabled, false);
  assert.ok(manager.snapshot().modSetHash);
  manager.close();
  const restored = new Mod3PackageManager(repository, { worldSeed: 7 });
  const snapshot = await restored.initialize({ bundled: bundledOptions(harness) });
  assert.equal(packByKey(snapshot, "m-steady@1.0.0").enabled, true);
  assert.equal(packByKey(snapshot, "m-broken@1.0.0").enabled, false);
  assert.ok(snapshot.modSetHash);
  restored.close();
});
