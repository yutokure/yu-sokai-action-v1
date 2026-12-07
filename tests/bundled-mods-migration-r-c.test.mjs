// Gate R-C migration / storage / compatibility harness (Manual Batch root fix
// R-C). The bundled resource architecture (R-A source layer, R-B distribution)
// is exercised against stored user state: imported MODs, enabled preferences,
// same-key conflicts, corrupt copies, versions, locks and the fixed set hash.
//
// Scenario matrix (Given / When / Expected -> test):
//   1. stored user row byte-identical to the bundled pack / initialize /
//      bundled owner, no bytes in IndexedDB, preference kept -> migration
//   2. identical copy disabled by the user / initialize + restart / stays
//      disabled because the preference is carried over -> disabled-copy
//   3. same identity imported while the catalog is loaded / install / adoption
//      instead of archive bytes -> install-adoption
//   4. same key with different integrity / initialize + restart / user
//      override stays the owner, bundled entry reported as counterpart ->
//      conflict
//   5. same key, healthy user copy, bundled resource broken / initialize /
//      user copy keeps the key, counterpart = unavailable -> unavailable
//   6. same key, corrupt user copy, bundled healthy / initialize + restart /
//      copy preserved outside the active set, bundled pack takes the key ->
//      corrupt-fallback
//   7. same key, corrupt user copy, bundled broken / initialize / row stays
//      visible in place, nothing relocated -> corrupt-no-fallback
//   8. same id, different versions + checkpoint lock / initialize, switch /
//      one enabled version, bundled version retained, lock respected ->
//      version-policy
//   9. dedup-disabled bundled version / owner removed / catalog default comes
//      back instead of a stored override -> derived-disable
//  10. mixed bundled/user/conflicting state / storage audit / bundled rows
//      hold metadata only -> storage-audit
//  11. same logical pack through ZIP and resource routes / resolve / same
//      modSetHash, migration included -> modset-hash
//  12. lock taken before a migration / restart + re-lock / same keys, same
//      hash, locks still refuse -> lock-compat
//  13. bundled key / remove / refused at manager level -> removal
//  14. legacy bundled rows / initialize / stored enabled preference kept and
//      labeled as a user decision -> legacy-preference
import test from "node:test";
import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";
import { MemoryMod3Repository, Mod3PackageManager } from "../src/mods3/package-store.js";
import { inspectYuActionMod3 } from "../src/mods3/package-loader.js";
import { normalizeBundledIndex, openBundledResourceArchive } from "../src/mods3/bundled-source.js";
import { quarantineStorageKey } from "../src/mods3/stored-records.js";
import { bundledHarness, expandYuActionModArchive, minimalManifest, storedZip } from "./mod3-test-helpers.mjs";
import { BUNDLED_RESOURCE_TREE } from "../tools/lib/bundled-resources.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");
// Reference fixed set for the refreshed 20-pack distribution. PF-04-R5-B
// reconciled the official package hashes with current generated JSON and
// rebuilt the expanded transports; this value pins that new package identity.
// The fixed set covers the resolved payload, which includes the world seed, so
// the reference is compared at the seed the packaging audit resolves with
// (tools/bundled-mods.mjs: 20260921).
const REFERENCE_MODSET_HASH = "383f818da4285bb076ea38a9a0a0f539a6097ba4515ac53e1473d213f3a41b8c";
const REFERENCE_WORLD_SEED = 20260921;

function cavesExport() {
  return {
    exports: { generator: ["caves"] },
    generators: [{ id: "caves", kind: "cave", class: "classic", space: { mode: "fixed", width: 31, height: 31 } }]
  };
}

async function pathExists(target) {
  try {
    await stat(target);
    return true;
  } catch {
    return false;
  }
}

// Repository that refuses bundled archive bytes at the write boundary and
// records every write / removal, so the suite can prove what IndexedDB keeps.
class TrackingRepository extends MemoryMod3Repository {
  constructor(rows = []) {
    super(rows);
    this.writes = [];
    this.removals = [];
  }

  async putMany(records) {
    for (const record of records) {
      if (record && record.source === "bundled") {
        assert.equal("bytes" in record, false, "bundled archive bytes in IndexedDB: " + record.key);
      }
    }
    this.writes.push(...records.map(record => record.key));
    return super.putMany(records);
  }

  async remove(key) {
    this.removals.push(key);
    return super.remove(key);
  }
}

async function bundledOptionsFor(defs) {
  const harness = await bundledHarness(defs.map(def => ({ name: def.name, entries: [["manifest.json", def.manifest]] })));
  return { index: harness.index, openArchive: harness.openArchive, byKey: harness.byKey, calls: harness.calls };
}

// Build one pack twice: as the bundled resource root the product ships and as
// the .yuactionmod a user would have imported. storedZip is deterministic, so
// rebuilding the same entries yields byte-identical archives; the recorded
// sha256 is the identity both routes must agree on.
async function identicalCopy({ name, manifest }) {
  const entries = [["manifest.json", manifest]];
  const file = storedZip(entries, name + ".yuactionmod");
  const pack = await inspectYuActionMod3(file, { allowLarge: true, deviceSupportsLargeImages: true });
  const bytes = await file.arrayBuffer();
  pack.archive.dispose();
  const harness = await bundledOptionsFor([{ name, manifest }]);
  assert.ok(harness.byKey.has(pack.key), "bundled fixture for " + pack.key);
  assert.equal(harness.byKey.get(pack.key).integrity, pack.integrity, "the user archive and the bundled pack must be byte-identical");
  return { harness, key: pack.key, integrity: pack.integrity, file, bytes, manifest: pack.manifest };
}

function storedUserRow(pack, { bytes, enabled = true, updatedAt = 2000, installedAt = 100 }) {
  return {
    key: pack.key,
    id: pack.id,
    name: pack.manifest.name,
    version: pack.version,
    filename: pack.key + ".yuactionmod",
    bytes,
    integrity: pack.integrity,
    mediaProfile: pack.mediaProfile,
    manifest: pack.manifest,
    source: "user",
    enabled,
    installedAt,
    updatedAt,
    warnings: [],
    quarantinedReason: null,
    activationError: null
  };
}

// Every byte payload reachable from a stored row, whatever field a foreign
// write hid it behind: bundled rows must keep none of these (R-C.6).
function bytePayloads(row) {
  const found = [];
  const visit = value => {
    if (!value || typeof value !== "object") return;
    if (value instanceof ArrayBuffer || ArrayBuffer.isView(value)) { found.push("buffer"); return; }
    if (typeof Blob !== "undefined" && value instanceof Blob) { found.push("blob"); return; }
    if (typeof value.arrayBuffer === "function") { found.push("archive-like"); return; }
    for (const child of Object.values(value)) visit(child);
  };
  visit(row);
  return found;
}

// Headless Node has no native image decoder; the real catalog contains fixed
// map collision PNGs that the strict loader decodes at build/read time (the
// same shim tools/bundled-mods.mjs and the Gate W heavy test use).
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

test("R-C.2 an identical imported copy migrates to bundled ownership without archive bytes", async () => {
  const copy = await identicalCopy({
    name: "rc-same-1.0.0",
    manifest: minimalManifest({ id: "rc-same", name: "RC Same", version: "1.0.0", ...cavesExport() })
  });
  const row = {
    key: copy.key,
    id: "rc-same",
    name: "RC Same",
    version: "1.0.0",
    filename: "rc-same-1.0.0.yuactionmod",
    bytes: copy.bytes,
    integrity: copy.integrity,
    mediaProfile: "normal",
    manifest: copy.manifest,
    source: "user",
    enabled: true,
    installedAt: 100,
    updatedAt: 2000,
    warnings: [],
    quarantinedReason: null,
    activationError: null
  };
  const repository = new TrackingRepository([row]);
  assert.equal(repository.records.get(copy.key).bytes.byteLength, copy.bytes.byteLength);

  const manager = new Mod3PackageManager(repository, { worldSeed: 7 });
  const snapshot = await manager.initialize({ bundled: copy.harness });
  assert.equal(snapshot.packages.length, 1);
  const record = snapshot.packages[0];
  assert.equal(record.source, "bundled");
  assert.equal(record.enabled, true);
  assert.equal(record.enabledSource, "user", "the stored preference survives the migration");
  assert.equal(record.migratedFrom, "user");
  assert.ok(Number.isFinite(record.migratedAt));
  assert.equal(record.integrity, copy.integrity, "identity is unchanged by the migration");
  assert.equal(record.quarantinedReason, null);
  assert.equal(manager.loadedPacks.get(copy.key).archive.sourceType, "bundled", "the bundled resource owns the pack now");
  const stored = repository.records.get(copy.key);
  assert.equal("bytes" in stored, false, "the user archive must not stay in IndexedDB");
  assert.equal(stored.source, "bundled");
  assert.deepEqual(repository.removals, []);
  manager.close();

  const callsBefore = copy.harness.calls.length;
  const restarted = new Mod3PackageManager(repository, { worldSeed: 7 });
  const after = await restarted.initialize({ bundled: copy.harness });
  assert.equal(after.packages[0].source, "bundled");
  assert.equal(after.packages[0].enabled, true);
  assert.equal(after.modSetHash, snapshot.modSetHash);
  assert.ok(copy.harness.calls.length > callsBefore, "a restart re-reads the bundled catalog");
  assert.equal("bytes" in repository.records.get(copy.key), false);
  restarted.close();
});

test("R-C.2 a disabled preference survives the migration across restarts", async () => {
  const copy = await identicalCopy({
    name: "rc-off-1.0.0",
    manifest: minimalManifest({ id: "rc-off", name: "RC Off", version: "1.0.0", ...cavesExport() })
  });
  const repository = new TrackingRepository([{
    key: copy.key,
    id: "rc-off",
    name: "RC Off",
    version: "1.0.0",
    filename: "rc-off-1.0.0.yuactionmod",
    bytes: copy.bytes,
    integrity: copy.integrity,
    mediaProfile: "normal",
    manifest: copy.manifest,
    source: "user",
    enabled: false,
    installedAt: 100,
    updatedAt: 2000,
    warnings: [],
    quarantinedReason: null,
    activationError: null
  }]);
  const manager = new Mod3PackageManager(repository, { worldSeed: 7 });
  const snapshot = await manager.initialize({ bundled: copy.harness });
  assert.equal(snapshot.packages[0].source, "bundled");
  assert.equal(snapshot.packages[0].enabled, false, "the user's choice is not undone by the migration");
  assert.equal(snapshot.packages[0].enabledSource, "user");
  assert.deepEqual(snapshot.activePackKeys, []);
  manager.close();

  const second = new Mod3PackageManager(repository, { worldSeed: 7 });
  const restarted = await second.initialize({ bundled: copy.harness });
  assert.equal(restarted.packages[0].enabled, false);
  assert.equal(restarted.modSetHash, snapshot.modSetHash);
  second.close();
});

test("R-C.2/R-C.6 importing a byte-identical copy never writes archive bytes", async () => {
  const definition = { name: "rc-adopt-1.0.0", manifest: minimalManifest({ id: "rc-adopt", name: "RC Adopt", version: "1.0.0", ...cavesExport() }) };
  const harness = await bundledOptionsFor([definition]);
  const file = storedZip([["manifest.json", definition.manifest]], definition.name + ".yuactionmod");
  const repository = new TrackingRepository();
  const manager = new Mod3PackageManager(repository, { worldSeed: 7 });
  const clean = await manager.initialize({ bundled: harness });
  const key = clean.packages[0].key;

  const imported = await manager.install(file);
  assert.equal(imported.record.key, key);
  assert.equal(imported.record.source, "bundled");
  assert.equal(imported.record.enabled, true);
  assert.equal(imported.record.enabledSource, "user");
  assert.equal(imported.record.migratedFrom, "user");
  assert.equal(imported.pack.archive.sourceType, "bundled");
  assert.equal("bytes" in repository.records.get(key), false);
  assert.equal(manager.snapshot().modSetHash, clean.modSetHash, "adoption cannot change the fixed set");
  manager.close();

  const restarted = new Mod3PackageManager(repository, { worldSeed: 7 });
  const after = await restarted.initialize({ bundled: harness });
  assert.equal(after.packages[0].source, "bundled");
  assert.equal(after.packages[0].enabled, true);
  assert.equal("bytes" in repository.records.get(key), false);
  restarted.close();
});

test("R-C.3 same key with different integrity stays an explicit user override", async () => {
  const harness = await bundledOptionsFor([
    { name: "rc-dup-1.0.0", manifest: minimalManifest({ id: "rc-dup", name: "Bundled RC Dup", version: "1.0.0" }) }
  ]);
  const key = harness.index.packs[0].key;
  const bundledIntegrity = harness.index.packs[0].integrity;
  const userFile = storedZip([["manifest.json", minimalManifest({ id: "rc-dup", name: "User RC Dup", version: "1.0.0" })]], "rc-dup-1.0.0.yuactionmod");
  const userPack = await inspectYuActionMod3(userFile, { allowLarge: true, deviceSupportsLargeImages: true });
  const userBytes = await userFile.arrayBuffer();
  userPack.archive.dispose();
  assert.notEqual(userPack.integrity, bundledIntegrity, "premise: same key, different content");
  const repository = new TrackingRepository([storedUserRow(userPack, { bytes: userBytes })]);

  const manager = new Mod3PackageManager(repository, { worldSeed: 7 });
  const snapshot = await manager.initialize({ bundled: harness });
  assert.equal(snapshot.packages.length, 1);
  const record = snapshot.packages[0];
  assert.equal(record.source, "user", "the user override owns the key");
  assert.equal(record.enabled, true);
  assert.equal(record.integrity, userPack.integrity);
  assert.equal(record.migratedFrom, null);
  assert.equal(record.bundledCounterpart.status, "integrity-mismatch");
  assert.equal(record.bundledCounterpart.integrity, bundledIntegrity);
  assert.equal(record.bundledCounterpart.version, "1.0.0");
  assert.deepEqual(snapshot.activePackKeys, [key]);
  const stored = repository.records.get(key);
  assert.equal(stored.source, "user");
  assert.equal(stored.bytes.byteLength, userBytes.byteLength, "neither side is overwritten");
  assert.deepEqual(repository.removals, []);
  manager.close();

  const second = new Mod3PackageManager(repository, { worldSeed: 7 });
  const again = await second.initialize({ bundled: harness });
  assert.equal(again.packages[0].source, "user", "the choice is deterministic across restarts");
  assert.equal(await second.remove(key), true, "a real user archive stays removable");
  second.close();
  const third = new Mod3PackageManager(repository, { worldSeed: 7 });
  const restored = await third.initialize({ bundled: harness });
  assert.equal(restored.packages[0].source, "bundled", "the bundled entry was never deleted");
  assert.equal(restored.packages[0].enabled, true);
  assert.equal(restored.packages[0].bundledCounterpart, null);
  third.close();
});

test("R-C.3 an unavailable bundled entry never disables a healthy user override", async () => {
  const harness = await bundledOptionsFor([
    { name: "rc-ghost-1.0.0", manifest: minimalManifest({ id: "rc-ghost", name: "RC Ghost", version: "1.0.0", ...cavesExport() }) }
  ]);
  const key = harness.index.packs[0].key;
  const userFile = storedZip([["manifest.json", minimalManifest({ id: "rc-ghost", name: "User RC Ghost", version: "1.0.0", ...cavesExport() })]], "rc-ghost-1.0.0.yuactionmod");
  const userPack = await inspectYuActionMod3(userFile, { allowLarge: true, deviceSupportsLargeImages: true });
  const userBytes = await userFile.arrayBuffer();
  userPack.archive.dispose();
  const repository = new TrackingRepository([storedUserRow(userPack, { bytes: userBytes })]);
  const manager = new Mod3PackageManager(repository, { worldSeed: 7 });
  const snapshot = await manager.initialize({
    bundled: { index: harness.index, openArchive: async entry => { throw new Error("resource root missing: " + entry.key); } }
  });
  const record = snapshot.packages[0];
  assert.equal(record.source, "user");
  assert.equal(record.enabled, true);
  assert.equal(record.quarantinedReason, null);
  assert.equal(record.bundledCounterpart.status, "unavailable");
  assert.match(record.bundledCounterpart.reason, /resource root missing/);
  assert.equal(manager.loadedPacks.get(key).archive.sourceType, "zip");
  assert.deepEqual(snapshot.activePackKeys, [key]);
  manager.close();
});

test("R-C.4 a corrupt user copy is preserved outside the active set and stops shadowing the bundled pack", async () => {
  const harness = await bundledOptionsFor([
    { name: "rc-broken-1.0.0", manifest: minimalManifest({ id: "rc-broken", name: "RC Broken", version: "1.0.0", ...cavesExport() }) }
  ]);
  const key = harness.index.packs[0].key;
  const cleanManager = new Mod3PackageManager(new TrackingRepository(), { worldSeed: 7 });
  const clean = await cleanManager.initialize({ bundled: harness });
  cleanManager.close();
  const repository = new TrackingRepository([{
    key,
    id: "rc-broken",
    name: "RC Broken",
    version: "1.0.0",
    filename: "rc-broken-1.0.0.yuactionmod",
    bytes: new Uint8Array([1, 2, 3, 4]).buffer,
    integrity: harness.index.packs[0].integrity,
    mediaProfile: "normal",
    manifest: null,
    source: "user",
    enabled: true,
    installedAt: 100,
    updatedAt: 2000,
    warnings: [],
    quarantinedReason: null,
    activationError: null
  }]);
  const manager = new Mod3PackageManager(repository, { worldSeed: 7 });
  const snapshot = await manager.initialize({ bundled: harness });
  const record = snapshot.packages.find(candidate => candidate.key === key);
  assert.equal(record.source, "bundled", "the healthy bundled pack takes the key back");
  assert.equal(record.enabled, true);
  assert.equal(record.quarantinedReason, null);
  assert.deepEqual(snapshot.activePackKeys, [key]);
  assert.equal(snapshot.modSetHash, clean.modSetHash);
  assert.equal(snapshot.quarantinedCopies.length, 1);
  const copy = snapshot.quarantinedCopies[0];
  assert.equal(copy.key, quarantineStorageKey(key));
  assert.equal(copy.packKey, key);
  assert.ok(copy.reason);
  assert.ok(Number.isFinite(copy.quarantinedAt));
  const history = repository.records.get(quarantineStorageKey(key));
  assert.ok(history, "the corrupt copy stays recoverable");
  assert.equal(history.bytes.byteLength, 4, "the corrupt archive is preserved byte for byte");
  assert.equal(history.enabled, false);
  assert.equal(history.packKey, key);
  assert.equal(history.supersededBy, key);
  const canonical = repository.records.get(key);
  assert.equal(canonical.source, "bundled");
  assert.equal("bytes" in canonical, false, "the canonical key holds bundled metadata only");
  manager.close();

  const second = new Mod3PackageManager(repository, { worldSeed: 7 });
  const restarted = await second.initialize({ bundled: harness });
  assert.equal(restarted.quarantinedCopies.length, 1, "a restart must not duplicate the preserved copy");
  assert.equal([...repository.records.keys()].filter(entry => entry.startsWith("quarantined:")).length, 1);
  assert.equal(restarted.packages.find(candidate => candidate.key === key).source, "bundled");
  assert.equal(restarted.modSetHash, clean.modSetHash);
  second.close();
});

test("R-C.4 a corrupt user copy stays visible when the bundled copy is unavailable too", async () => {
  const harness = await bundledOptionsFor([
    { name: "rc-orphan-1.0.0", manifest: minimalManifest({ id: "rc-orphan", name: "RC Orphan", version: "1.0.0" }) }
  ]);
  const key = harness.index.packs[0].key;
  const repository = new TrackingRepository([{
    key,
    id: "rc-orphan",
    name: "RC Orphan",
    version: "1.0.0",
    filename: "rc-orphan-1.0.0.yuactionmod",
    bytes: new Uint8Array([9, 9, 9, 9]).buffer,
    integrity: harness.index.packs[0].integrity,
    mediaProfile: "normal",
    source: "user",
    enabled: true,
    installedAt: 100,
    updatedAt: 2000,
    warnings: [],
    quarantinedReason: null,
    activationError: null
  }]);
  const manager = new Mod3PackageManager(repository, { worldSeed: 7 });
  const snapshot = await manager.initialize({
    bundled: { index: harness.index, openArchive: async () => { throw new Error("resource root missing"); } }
  });
  const record = snapshot.packages.find(candidate => candidate.key === key);
  assert.equal(record.source, "user", "with no healthy bundled copy the row stays where it is");
  assert.equal(record.enabled, false);
  assert.ok(record.quarantinedReason);
  assert.equal(record.bundledCounterpart.status, "unavailable");
  assert.equal(snapshot.quarantinedCopies.length, 0, "nothing is relocated while the bundled copy cannot serve the key");
  assert.equal(repository.records.get(key).source, "user");
  assert.equal(repository.records.get(key).bytes.byteLength, 4);
  manager.close();
});

test("R-C.5/R-C.8 one enabled version per id, user selection respected, locks intact", async () => {
  const harness = await bundledOptionsFor([
    { name: "rc-ver-1.0.0", manifest: minimalManifest({ id: "rc-ver", name: "RC Ver", version: "1.0.0", ...cavesExport() }) }
  ]);
  const bundledKey = harness.index.packs[0].key;
  const userFile = storedZip([["manifest.json", minimalManifest({ id: "rc-ver", name: "RC Ver", version: "2.0.0" })]], "rc-ver-2.0.0.yuactionmod");
  const userPack = await inspectYuActionMod3(userFile, { allowLarge: true, deviceSupportsLargeImages: true });
  const userBytes = await userFile.arrayBuffer();
  userPack.archive.dispose();
  const repository = new TrackingRepository([storedUserRow(userPack, { bytes: userBytes })]);
  const manager = new Mod3PackageManager(repository, { worldSeed: 7 });
  const snapshot = await manager.initialize({ bundled: harness });
  assert.deepEqual(snapshot.activePackKeys, ["rc-ver@2.0.0"]);
  assert.equal(snapshot.packages.length, 2, "the bundled version stays stored, not deleted");
  const bundledRecord = snapshot.packages.find(candidate => candidate.key === bundledKey);
  assert.equal(bundledRecord.source, "bundled");
  assert.equal(bundledRecord.enabled, false);
  assert.equal(bundledRecord.enabledSource, "catalog");
  assert.match(bundledRecord.activationError, /2\.0\.0/);

  const lockedKeys = manager.lockResolvedSet("continue-checkpoint");
  assert.deepEqual(lockedKeys, ["rc-ver@2.0.0"]);
  assert.deepEqual(manager.referencesFor("rc-ver@2.0.0"), ["continue-checkpoint"]);
  await assert.rejects(() => manager.setEnabled(bundledKey, true), /参照中/);
  await assert.rejects(() => manager.setEnabled("rc-ver@2.0.0", false), /参照中/);
  await assert.rejects(() => manager.remove("rc-ver@2.0.0"), /参照中/);
  const hashLocked = manager.snapshot().modSetHash;
  const deferred = await manager.install(storedZip([["manifest.json", minimalManifest({ id: "rc-ver", name: "RC Ver", version: "3.0.0" })]], "rc-ver-3.0.0.yuactionmod"));
  assert.equal(deferred.record.enabled, false, "a switch is deferred while a checkpoint holds the version");
  assert.match(deferred.record.activationError, /参照中/);
  assert.equal(manager.snapshot().modSetHash, hashLocked);

  manager.unlock("continue-checkpoint");
  await manager.setEnabled(bundledKey, true);
  assert.deepEqual(manager.snapshot().activePackKeys, [bundledKey]);
  assert.equal(manager.snapshot().packages.find(candidate => candidate.key === "rc-ver@2.0.0").enabled, false);
  assert.ok(repository.records.get("rc-ver@2.0.0").bytes, "losing the active slot does not delete the user archive");
  manager.close();

  const restarted = new Mod3PackageManager(repository, { worldSeed: 7 });
  const after = await restarted.initialize({ bundled: harness });
  assert.deepEqual(after.activePackKeys, [bundledKey], "the explicit selection survives a restart");
  assert.equal(after.packages.find(candidate => candidate.key === bundledKey).enabledSource, "user");
  const hashAfter = after.modSetHash;
  restarted.close();
  const quiet = new Mod3PackageManager(repository, { worldSeed: 7 });
  const quietSnapshot = await quiet.initialize({ bundled: harness });
  assert.equal(quietSnapshot.modSetHash, hashAfter);
  assert.deepEqual(quietSnapshot.activePackKeys, [bundledKey]);
  quiet.close();
});

test("R-C.6 a catalog-derived disable is not stored as a user override", async () => {
  const harness = await bundledOptionsFor([
    { name: "rc-heal-1.0.0", manifest: minimalManifest({ id: "rc-heal", name: "RC Heal", version: "1.0.0", ...cavesExport() }) }
  ]);
  const bundledKey = harness.index.packs[0].key;
  const userFile = storedZip([["manifest.json", minimalManifest({ id: "rc-heal", name: "RC Heal", version: "2.0.0" })]], "rc-heal-2.0.0.yuactionmod");
  const userPack = await inspectYuActionMod3(userFile, { allowLarge: true, deviceSupportsLargeImages: true });
  const userBytes = await userFile.arrayBuffer();
  userPack.archive.dispose();
  const repository = new TrackingRepository([storedUserRow(userPack, { bytes: userBytes })]);
  const manager = new Mod3PackageManager(repository, { worldSeed: 7 });
  const snapshot = await manager.initialize({ bundled: harness });
  assert.deepEqual(snapshot.activePackKeys, ["rc-heal@2.0.0"]);
  const loser = snapshot.packages.find(candidate => candidate.key === bundledKey);
  assert.equal(loser.enabled, false);
  assert.equal(loser.enabledSource, "catalog");
  manager.close();

  const second = new Mod3PackageManager(repository, { worldSeed: 7 });
  await second.initialize({ bundled: harness });
  assert.equal(await second.remove("rc-heal@2.0.0"), true);
  second.close();
  const third = new Mod3PackageManager(repository, { worldSeed: 7 });
  const healed = await third.initialize({ bundled: harness });
  assert.deepEqual(healed.activePackKeys, [bundledKey], "the catalog default comes back once the winner is gone");
  assert.equal(healed.packages.find(candidate => candidate.key === bundledKey).enabled, true);
  third.close();
});

test("R-C.6 bundled storage keeps metadata and preferences only", async () => {
  const defs = [
    { name: "rc-audit-a-1.0.0", manifest: minimalManifest({ id: "rc-audit-a", name: "RC Audit A", version: "1.0.0", ...cavesExport() }) },
    { name: "rc-audit-b-1.0.0", manifest: minimalManifest({ id: "rc-audit-b", name: "RC Audit B", version: "1.0.0" }) },
    { name: "rc-audit-c-1.0.0", manifest: minimalManifest({ id: "rc-audit-c", name: "RC Audit C", version: "1.0.0" }) }
  ];
  const harness = await bundledOptionsFor(defs);
  const identicalFile = storedZip([["manifest.json", defs[0].manifest]], defs[0].name + ".yuactionmod");
  const identicalPack = await inspectYuActionMod3(identicalFile, { allowLarge: true, deviceSupportsLargeImages: true });
  const identicalBytes = await identicalFile.arrayBuffer();
  identicalPack.archive.dispose();
  assert.equal(identicalPack.integrity, harness.byKey.get(identicalPack.key).integrity);
  const conflictFile = storedZip([["manifest.json", minimalManifest({ id: "rc-audit-c", name: "User RC Audit C", version: "1.0.0" })]], "rc-audit-c-1.0.0.yuactionmod");
  const conflictPack = await inspectYuActionMod3(conflictFile, { allowLarge: true, deviceSupportsLargeImages: true });
  const conflictBytes = await conflictFile.arrayBuffer();
  conflictPack.archive.dispose();
  const repository = new TrackingRepository([
    storedUserRow(identicalPack, { bytes: identicalBytes }),
    storedUserRow(conflictPack, { bytes: conflictBytes })
  ]);
  const manager = new Mod3PackageManager(repository, { worldSeed: 7 });
  const snapshot = await manager.initialize({ bundled: harness });
  assert.equal(snapshot.packages.find(candidate => candidate.key === "rc-audit-a@1.0.0").enabledSource, "user");
  assert.equal(snapshot.packages.find(candidate => candidate.key === "rc-audit-b@1.0.0").enabledSource, "catalog", "a fresh bundled pack follows the catalog default");
  assert.equal(snapshot.packages.find(candidate => candidate.key === "rc-audit-c@1.0.0").source, "user");
  await manager.setEnabled("rc-audit-b@1.0.0", false);
  assert.equal(manager.snapshot().packages.find(candidate => candidate.key === "rc-audit-b@1.0.0").enabledSource, "user");
  manager.close();

  let bundledRows = 0;
  for (const [key, row] of repository.records) {
    if (row.source !== "bundled") continue;
    bundledRows++;
    assert.equal("bytes" in row, false, key);
    assert.deepEqual(bytePayloads(row), [], key + " carries a byte payload");
    assert.ok(JSON.stringify(row).length < 64 * 1024, key + " stores more than metadata");
  }
  assert.equal(bundledRows, 2, "the migrated and the plain bundled key are stored as metadata");
  assert.equal(repository.records.get("rc-audit-a@1.0.0").migratedFrom, "user");
  assert.equal(repository.records.get("rc-audit-b@1.0.0").enabledSource, "user");
  assert.equal(repository.records.get("rc-audit-c@1.0.0").source, "user");
  assert.ok(repository.records.get("rc-audit-c@1.0.0").bytes, "the user override keeps its archive");
});

test("R-C.7 the same pack set hashes identically through the ZIP and resource routes", async () => {
  const copy = await identicalCopy({
    name: "rc-hash-1.0.0",
    manifest: minimalManifest({ id: "rc-hash", name: "RC Hash", version: "1.0.0", ...cavesExport() })
  });
  const userPack = await inspectYuActionMod3(copy.file, { allowLarge: true, deviceSupportsLargeImages: true });
  userPack.archive.dispose();
  const row = storedUserRow(userPack, { bytes: copy.bytes });
  const bundledOnly = new Mod3PackageManager(new TrackingRepository(), { worldSeed: 7 });
  const fromResources = await bundledOnly.initialize({ bundled: copy.harness });
  bundledOnly.close();
  const userOnly = new Mod3PackageManager(new TrackingRepository([row]), { worldSeed: 7 });
  const fromZip = await userOnly.initialize();
  userOnly.close();
  assert.deepEqual(fromZip.activePackKeys, fromResources.activePackKeys);
  assert.equal(fromZip.modSetHash, fromResources.modSetHash, "identity must not depend on the physical source");
  const migrated = new Mod3PackageManager(new TrackingRepository([row]), { worldSeed: 7 });
  const afterMigration = await migrated.initialize({ bundled: copy.harness });
  migrated.close();
  assert.equal(afterMigration.modSetHash, fromResources.modSetHash, "the migration must not change the fixed set");
  assert.equal(afterMigration.packages[0].migratedFrom, "user");
});

test("R-C.7 a real catalog artifact keeps one identity across both routes", async t => {
  const index = JSON.parse(await readFile(path.join(ROOT, "assets", "bundled-mods-index.json"), "utf8"));
  // A dependency-free catalog pack, so the resolved set of this single artifact
  // is non-empty on its own.
  const entry = index.packs.find(pack => pack.id === "fantasy-realms-core");
  assert.ok(entry, "fantasy-realms-core must stay catalogued");
  assert.deepEqual(entry.dependencies, [], "premise: the chosen artifact stands alone");
  let bytes = null;
  try {
    bytes = await readFile(path.join(ROOT, entry.file));
  } catch {
    t.skip("dist is not staged in this checkout");
    return;
  }
  const userFile = {
    name: entry.file.split("/").pop(),
    size: bytes.length,
    arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
  };
  const userPack = await inspectYuActionMod3(userFile, { allowLarge: true, deviceSupportsLargeImages: true });
  assert.equal(userPack.integrity, entry.integrity);
  userPack.archive.dispose();
  // Resource route: expand the very artifact the catalog points at through the
  // Gate R-B build pipeline, so this exercises the shipped layout, not a mock.
  const expanded = await expandYuActionModArchive(bytes, {
    key: entry.key,
    integrity: entry.integrity,
    mediaProfile: entry.mediaProfile,
    resourceRoot: entry.resourceRoot,
    fileName: entry.file.split("/").pop()
  });
  const resourceFiles = new Map();
  for (const [relative, content] of expanded.files) resourceFiles.set(entry.resourceRoot + "/" + relative, content);
  resourceFiles.set(entry.resourceRoot + "/mod3-package.json", new TextEncoder().encode(JSON.stringify(expanded.catalog)));
  const catalog = { schemaVersion: 1, packs: [entry] };
  const readResource = async relativePath => {
    const content = resourceFiles.get(String(relativePath));
    if (!content) throw new Error("missing bundled resource: " + relativePath);
    return content.slice();
  };
  const fromResources = new Mod3PackageManager(new TrackingRepository(), { worldSeed: 7 });
  const viaResource = await withPngDecodeShim(() => fromResources.initialize({
    allowLarge: true,
    bundled: { index: catalog, openArchive: loadEntry => openBundledResourceArchive(loadEntry, { readFile: readResource }) }
  }));
  fromResources.close();
  assert.equal(viaResource.packages[0].source, "bundled");
  assert.equal(viaResource.packages[0].quarantinedReason, null, JSON.stringify(viaResource.packages[0]));
  assert.equal(viaResource.packages[0].enabled, true, JSON.stringify(viaResource.packages[0]));
  assert.equal(viaResource.activePackKeys.length, 1);
  const userRow = {
    key: entry.key,
    id: entry.id,
    name: entry.id,
    version: entry.version,
    filename: userFile.name,
    bytes: bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    integrity: entry.integrity,
    mediaProfile: entry.mediaProfile,
    source: "user",
    enabled: true,
    installedAt: 1,
    updatedAt: 2,
    warnings: [],
    quarantinedReason: null,
    activationError: null
  };
  const fromZip = new Mod3PackageManager(new TrackingRepository([userRow]), { worldSeed: 7 });
  const viaZip = await withPngDecodeShim(() => fromZip.initialize({ allowLarge: true }));
  fromZip.close();
  assert.equal(viaZip.packages[0].source, "user");
  assert.equal(viaZip.modSetHash, viaResource.modSetHash, "a real artifact keeps one fixed set across sources");
  const migrated = new Mod3PackageManager(new TrackingRepository([userRow]), { worldSeed: 7 });
  const viaMigration = await withPngDecodeShim(() => migrated.initialize({
    allowLarge: true,
    bundled: { index: catalog, openArchive: loadEntry => openBundledResourceArchive(loadEntry, { readFile: readResource }) }
  }));
  migrated.close();
  assert.equal(viaMigration.packages[0].source, "bundled");
  assert.equal(viaMigration.packages[0].migratedFrom, "user");
  assert.equal(viaMigration.modSetHash, viaResource.modSetHash);
});

test("R-C.7 the shipped 68 active + 14 restore-only catalog keeps the reference fixed set hash", async t => {
  const resourceTree = path.join(ROOT, ...BUNDLED_RESOURCE_TREE.split("/"));
  if (!(await pathExists(resourceTree))) {
    t.skip("tauri-resources is not staged in this checkout");
    return;
  }
  const index = JSON.parse(await readFile(path.join(ROOT, "assets", "bundled-mods-index.json"), "utf8"));
  const entries = normalizeBundledIndex(index);
  // v1.1.0 DSR-01/02: the catalog grew from 40 active + 14 restore-only to
  // 68 active + 14 restore-only. Only default-enabled packs resolve, and the
  // published predecessors stay indexed and disabled for checkpoint restore.
  const active = entries.filter(entry => entry.defaultEnabled === true);
  const restoreOnly = entries.filter(entry => entry.restoreOnly === true);
  assert.equal(active.length, 68, "the shipped catalog enables 68 packs");
  assert.equal(restoreOnly.length, 14, "the published predecessors are still indexed");
  const readResource = async relativePath => readFile(path.join(resourceTree, ...String(relativePath).replace(/^bundled-mods\//u, "").split("/")));
  const repository = new TrackingRepository();
  const manager = new Mod3PackageManager(repository, { worldSeed: REFERENCE_WORLD_SEED });
  const snapshot = await withPngDecodeShim(() => manager.initialize({
    allowLarge: true,
    bundled: { index, openArchive: entry => openBundledResourceArchive(entry, { readFile: readResource }) }
  }));
  assert.equal(snapshot.packages.length, entries.length);
  const byKey = new Map(snapshot.packages.map(record => [record.key, record]));
  assert.ok(active.every(entry => {
    const record = byKey.get(entry.key);
    return record && record.source === "bundled" && record.enabled && !record.quarantinedReason;
  }), "every default-enabled pack is bundled, enabled and healthy");
  assert.ok(restoreOnly.every(entry => {
    const record = byKey.get(entry.key);
    return record && record.source === "bundled" && record.enabled === false && !record.quarantinedReason;
  }), "every restore-only predecessor is indexed, disabled and healthy");
  assert.equal(snapshot.activePackKeys.length, active.length);
  assert.equal(snapshot.modSetHash, REFERENCE_MODSET_HASH, "the shipped catalog must keep its recorded fixed set");
  for (const [key, row] of repository.records) assert.equal("bytes" in row, false, key);
  manager.close();
});

test("R-C.8 locks and pack keys survive the migration to bundled ownership", async () => {
  const copy = await identicalCopy({
    name: "rc-lock-1.0.0",
    manifest: minimalManifest({ id: "rc-lock", name: "RC Lock", version: "1.0.0", ...cavesExport() })
  });
  const userPack = await inspectYuActionMod3(copy.file, { allowLarge: true, deviceSupportsLargeImages: true });
  userPack.archive.dispose();
  const row = storedUserRow(userPack, { bytes: copy.bytes });
  const repository = new TrackingRepository([row]);
  const first = new Mod3PackageManager(repository, { worldSeed: 7 });
  const before = await first.initialize({ bundled: copy.harness });
  const lockedKeys = first.lockResolvedSet("continue-checkpoint");
  assert.deepEqual(lockedKeys, [copy.key]);
  first.close();

  const second = new Mod3PackageManager(repository, { worldSeed: 7 });
  const after = await second.initialize({ bundled: copy.harness });
  assert.equal(after.modSetHash, before.modSetHash, "a checkpoint hash must survive the migration");
  assert.deepEqual(second.lockPackKeys("continue-checkpoint", lockedKeys), [copy.key]);
  assert.deepEqual(second.referencesFor(copy.key), ["continue-checkpoint"]);
  await assert.rejects(() => second.setEnabled(copy.key, false), /参照中/);
  await assert.rejects(() => second.remove(copy.key), /削除できません/);
  assert.equal("bytes" in repository.records.get(copy.key), false);
  second.close();

  // The same key stays lockable when the copy is corrupt and the bundled pack
  // takes over: the checkpoint keeps referring to the pack, not to a source.
  const corruptRepository = new TrackingRepository([{ ...row, bytes: new Uint8Array([1, 2, 3]).buffer }]);
  const third = new Mod3PackageManager(corruptRepository, { worldSeed: 7 });
  const fallback = await third.initialize({ bundled: copy.harness });
  assert.deepEqual(fallback.activePackKeys, [copy.key]);
  assert.equal(fallback.modSetHash, before.modSetHash);
  assert.deepEqual(third.lockPackKeys("continue-checkpoint", lockedKeys), [copy.key]);
  third.close();
});

test("R-C.9 removal is refused at the manager level, even for a row that lost its metadata", async () => {
  const harness = await bundledOptionsFor([
    { name: "rc-remove-1.0.0", manifest: minimalManifest({ id: "rc-remove", name: "RC Remove", version: "1.0.0", ...cavesExport() }) }
  ]);
  const key = harness.index.packs[0].key;
  const manager = new Mod3PackageManager(new TrackingRepository(), { worldSeed: 7 });
  const snapshot = await manager.initialize({ bundled: harness });
  const hash = snapshot.modSetHash;
  await assert.rejects(() => manager.remove(key), /削除できません/);
  assert.equal(manager.snapshot().modSetHash, hash);
  manager.close();

  // Ownership follows the catalog, not the row's own claim: a persisted row
  // that says "user" without an archive is still not removable.
  const mangled = new TrackingRepository([{
    key,
    id: "rc-remove",
    name: "RC Remove",
    version: "1.0.0",
    filename: "rc-remove-1.0.0.yuactionmod",
    integrity: harness.index.packs[0].integrity,
    source: "user",
    enabled: true,
    installedAt: 1,
    updatedAt: 2
  }]);
  const second = new Mod3PackageManager(mangled, { worldSeed: 7 });
  const repaired = await second.initialize({ bundled: harness });
  assert.equal(repaired.packages.find(candidate => candidate.key === key).source, "bundled");
  assert.equal(repaired.packages.find(candidate => candidate.key === key).enabled, true);
  await assert.rejects(() => second.remove(key), /削除できません/);
  second.close();
});

test("R-C.10 legacy bundled rows keep their stored enabled preference and gain its source", async () => {
  const defs = [
    { name: "rc-legacy-on-1.0.0", manifest: minimalManifest({ id: "rc-legacy-on", name: "RC Legacy On", version: "1.0.0", ...cavesExport() }) },
    { name: "rc-legacy-off-1.0.0", manifest: minimalManifest({ id: "rc-legacy-off", name: "RC Legacy Off", version: "1.0.0" }) }
  ];
  const harness = await bundledOptionsFor(defs);
  const legacyRow = (entry, enabled) => ({
    key: entry.key,
    id: entry.id,
    name: entry.id,
    version: entry.version,
    filename: entry.key + ".yuactionmod",
    integrity: entry.integrity,
    mediaProfile: entry.mediaProfile,
    manifest: null,
    source: "bundled",
    enabled,
    installedAt: 5,
    updatedAt: 6,
    warnings: [],
    quarantinedReason: null,
    activationError: null
  });
  const onEntry = harness.index.packs.find(pack => pack.id === "rc-legacy-on");
  const offEntry = harness.index.packs.find(pack => pack.id === "rc-legacy-off");
  const repository = new TrackingRepository([legacyRow(onEntry, true), legacyRow(offEntry, false)]);
  const manager = new Mod3PackageManager(repository, { worldSeed: 7 });
  const snapshot = await manager.initialize({ bundled: harness });
  assert.deepEqual(snapshot.activePackKeys, [onEntry.key], "the stored disabled preference is honored");
  const off = snapshot.packages.find(candidate => candidate.key === offEntry.key);
  assert.equal(off.enabled, false);
  assert.equal(off.enabledSource, "user", "a stored boolean from the previous implementation is a user decision");
  assert.equal(snapshot.packages.find(candidate => candidate.key === onEntry.key).enabledSource, "user");
  manager.close();
  assert.equal(repository.records.get(offEntry.key).enabledSource, "user");
  assert.equal(repository.records.get(onEntry.key).enabled, true);
  assert.equal(repository.records.get(offEntry.key).enabled, false);
});
