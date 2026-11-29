// Gate R-C.1 stored record normalization harness (Manual Batch root fix R-C:
// migration / storage / compatibility).
//
// IndexedDB is not trusted input. Every stored row passes through
// normalizeStoredPackageRecord() before the package manager sees it, so this
// suite proves the decision for each malformed shape the requirement lists and
// that no sort / localeCompare / snapshot / resolve path can throw because of
// a stored row.
//
// Scenario matrix (stored row -> expected decision):
//   1. null / undefined / string / number / array   -> drop
//   2. empty object                                 -> drop (no identity)
//   3. no key but id+version                        -> package, derived key
//   4. key but no id/version fields                 -> package, identity from key
//   5. key with wrong-typed id/version              -> package, repaired from key
//   6. missing filename / name                      -> package, derived values
//   7. missing or malformed integrity               -> package, integrity reason
//   8. missing archive bytes                        -> package, archive reason
//   9. unknown source value                         -> package as user, noted
//  10. non-boolean enabled                          -> package, enabled false
//  11. bundled row carrying archive bytes           -> package, bytes dropped
//  12. quarantined: key                             -> history (never active)
import test from "node:test";
import assert from "node:assert/strict";
import { MemoryMod3Repository, Mod3PackageManager } from "../src/mods3/package-store.js";
import {
  ARCHIVE_MISSING_REASON,
  INTEGRITY_UNUSABLE_REASON,
  STORED_RECORD_DROP,
  STORED_RECORD_HISTORY,
  STORED_RECORD_PACKAGE,
  normalizeStoredPackageRecord,
  quarantineStorageKey
} from "../src/mods3/stored-records.js";
import { inspectYuActionMod3 } from "../src/mods3/package-loader.js";
import { bundledHarness, minimalManifest, storedZip } from "./mod3-test-helpers.mjs";

function cavesExport() {
  return {
    exports: { generator: ["caves"] },
    generators: [{ id: "caves", kind: "cave", class: "classic", space: { mode: "fixed", width: 31, height: 31 } }]
  };
}

async function userPackFixture(name, manifest) {
  const file = storedZip([["manifest.json", manifest]], name + ".yuactionmod");
  const pack = await inspectYuActionMod3(file, { allowLarge: true, deviceSupportsLargeImages: true });
  const bytes = await file.arrayBuffer();
  pack.archive.dispose();
  return { file, bytes, pack };
}

async function bundledOptionsFor(defs) {
  const harness = await bundledHarness(defs.map(def => ({ name: def.name, entries: [["manifest.json", def.manifest]] })));
  return { index: harness.index, openArchive: harness.openArchive, harness };
}

// Repository that returns whatever rows the test hands it, and records every
// write, so the suite can tell a durable repair from a restart rewrite.
class RawRepository extends MemoryMod3Repository {
  constructor(rows = []) {
    super([]);
    this.rawRows = rows;
    this.writes = [];
    this.removals = [];
  }

  async list() {
    return this.rawRows;
  }

  async putMany(records) {
    this.writes.push(...records.map(record => record.key));
    return super.putMany(records);
  }

  async remove(key) {
    this.removals.push(key);
    return super.remove(key);
  }
}

test("R-C.1 every malformed stored shape normalizes to a decision instead of a throw", () => {
  const cases = [
    [null, STORED_RECORD_DROP],
    [undefined, STORED_RECORD_DROP],
    ["just-a-string", STORED_RECORD_DROP],
    [42, STORED_RECORD_DROP],
    [true, STORED_RECORD_DROP],
    [[], STORED_RECORD_DROP],
    [{}, STORED_RECORD_DROP],
    [{ filename: "no-identity.yuactionmod", source: "user", enabled: true }, STORED_RECORD_DROP],
    [{ key: "rc-derived", id: "rc-derived", version: "1.0.0" }, STORED_RECORD_PACKAGE],
    [{ key: "rc-keyonly@1.0.0" }, STORED_RECORD_PACKAGE],
    [{ key: "rc-typed@1.0.0", id: 7, version: null }, STORED_RECORD_PACKAGE],
    [{ key: "rc-nofile@1.0.0", id: "rc-nofile", version: "1.0.0" }, STORED_RECORD_PACKAGE],
    [{ key: "rc-noname@1.0.0", id: "rc-noname", version: "1.0.0" }, STORED_RECORD_PACKAGE],
    [{ key: "rc-nobytes@1.0.0", id: "rc-nobytes", version: "1.0.0", filename: "rc-nobytes.yuactionmod", integrity: "a".repeat(64) }, STORED_RECORD_PACKAGE],
    [{ key: "rc-badint@1.0.0", id: "rc-badint", version: "1.0.0", filename: "rc-badint.yuactionmod", bytes: new Uint8Array([1]).buffer, integrity: "not-a-hash" }, STORED_RECORD_PACKAGE],
    [{ key: "rc-src@1.0.0", id: "rc-src", version: "1.0.0", filename: "rc-src.yuactionmod", source: "sideways" }, STORED_RECORD_PACKAGE],
    [{ key: "rc-enabled@1.0.0", id: "rc-enabled", version: "1.0.0", filename: "rc-enabled.yuactionmod", enabled: "yes" }, STORED_RECORD_PACKAGE],
    [{ key: quarantineStorageKey("rc-history@1.0.0"), packKey: "rc-history@1.0.0", filename: "rc-history.yuactionmod" }, STORED_RECORD_HISTORY]
  ];
  for (const [raw, expected] of cases) {
    const decision = normalizeStoredPackageRecord(raw, { rowIndex: 0 });
    assert.equal(decision.disposition, expected, JSON.stringify(raw));
    if (expected === STORED_RECORD_PACKAGE) {
      for (const field of ["key", "id", "version", "name", "filename"]) {
        assert.equal(typeof decision.row[field], "string", `${field} must be a string: ${JSON.stringify(raw)}`);
      }
      assert.equal(typeof decision.row.integrity, "string");
      assert.equal(typeof decision.row.enabled, "boolean");
      assert.ok(Number.isFinite(decision.row.installedAt) && Number.isFinite(decision.row.updatedAt));
    }
  }
});

test("R-C.1 malformed rows are named: archive, integrity, source and enabled each get an explicit reason", () => {
  const derived = normalizeStoredPackageRecord({ id: "rc-derived", version: "1.0.0" });
  assert.equal(derived.storageKey, "rc-derived@1.0.0");
  assert.ok(derived.row.normalized.includes("key"));

  // A storage key that disagrees with id/version keeps its storage address and
  // is left for the identity check in the manager: normalization never rewrites
  // the address a row is stored under.
  const offKey = normalizeStoredPackageRecord({ key: "rc-offkey", id: "rc-offkey", version: "1.0.0" });
  assert.equal(offKey.storageKey, "rc-offkey");
  assert.equal(offKey.packKey, "rc-offkey");

  const typed = normalizeStoredPackageRecord({ key: "rc-typed@1.0.0", id: 7, version: null });
  assert.equal(typed.row.id, "rc-typed");
  assert.equal(typed.row.version, "1.0.0");

  const noBytes = normalizeStoredPackageRecord({ key: "rc-nobytes@1.0.0", id: "rc-nobytes", version: "1.0.0", integrity: "a".repeat(64) });
  assert.equal(noBytes.row.unusableReason, ARCHIVE_MISSING_REASON);
  assert.equal(noBytes.row.filename, "rc-nobytes-1.0.0.yuactionmod");

  const badIntegrity = normalizeStoredPackageRecord({ key: "rc-badint@1.0.0", id: "rc-badint", version: "1.0.0", bytes: new Uint8Array([1]).buffer, integrity: "not-a-hash" });
  assert.equal(badIntegrity.row.unusableReason, INTEGRITY_UNUSABLE_REASON);

  const badSource = normalizeStoredPackageRecord({ key: "rc-src@1.0.0", id: "rc-src", version: "1.0.0", source: "sideways" });
  assert.equal(badSource.row.source, "user");
  assert.ok(badSource.row.normalized.includes("source"));

  const badEnabled = normalizeStoredPackageRecord({ key: "rc-enabled@1.0.0", id: "rc-enabled", version: "1.0.0", enabled: "yes" });
  assert.equal(badEnabled.row.enabled, false);
  assert.ok(badEnabled.row.normalized.includes("enabled"));

  const history = normalizeStoredPackageRecord({ key: quarantineStorageKey("rc-history@1.0.0"), packKey: "rc-history@1.0.0" });
  assert.equal(history.disposition, STORED_RECORD_HISTORY);
  assert.equal(history.packKey, "rc-history@1.0.0");
});

test("R-C.1 a repository full of malformed rows still boots, sorts, snapshots and resolves", async () => {
  const bundled = await bundledOptionsFor([
    { name: "rc-good-1.0.0", manifest: minimalManifest({ id: "rc-good", name: "RC Good", version: "1.0.0", ...cavesExport() }) }
  ]);
  const rows = [
    null,
    "just-a-string",
    42,
    {},
    { filename: "no-identity.yuactionmod", source: "user", enabled: true },
    { key: "rc-typed@1.0.0", id: 7, version: null, bytes: new Uint8Array([1, 2, 3]).buffer, enabled: true },
    { key: "rc-nobytes@1.0.0", id: "rc-nobytes", version: "1.0.0", filename: "rc-nobytes.yuactionmod", integrity: "b".repeat(64), source: "user", enabled: true },
    { key: "rc-badint@1.0.0", id: "rc-badint", version: "1.0.0", filename: "rc-badint.yuactionmod", bytes: new Uint8Array([1]).buffer, integrity: 12345, source: "user", enabled: 1 },
    { key: "rc-history-row", source: "bundled", enabled: "true", bytes: new Uint8Array([9, 9]).buffer }
  ];
  const repository = new RawRepository(rows);
  const manager = new Mod3PackageManager(repository, { worldSeed: 7 });
  const snapshot = await manager.initialize({ bundled: { index: bundled.index, openArchive: bundled.openArchive } });

  assert.deepEqual(snapshot.activePackKeys, ["rc-good@1.0.0"]);
  assert.ok(snapshot.modSetHash);
  assert.equal(snapshot.droppedStoredRows, 5);
  // Sorting, the snapshot and the UI-shaped reads are total functions of a
  // stored row: this is the property the requirement protects.
  for (const record of snapshot.packages) {
    assert.equal(typeof record.id, "string");
    assert.equal(typeof record.version, "string");
    assert.equal(typeof record.key, "string");
    assert.equal(typeof record.name, "string");
    assert.equal(typeof record.filename, "string");
    assert.equal(typeof record.enabled, "boolean");
    assert.equal(typeof record.integrity, "string");
    assert.equal(record.integrity.slice(0, 16).length, Math.min(16, record.integrity.length));
    assert.doesNotThrow(() => record.id.localeCompare(record.id));
  }
  const good = snapshot.packages.find(record => record.key === "rc-good@1.0.0");
  assert.equal(good.enabled, true);
  assert.equal(good.source, "bundled");
  assert.equal(good.enabledSource, "catalog");
  const noBytes = snapshot.packages.find(record => record.key === "rc-nobytes@1.0.0");
  assert.equal(noBytes.enabled, false);
  assert.equal(noBytes.quarantinedReason, ARCHIVE_MISSING_REASON);
  const badIntegrity = snapshot.packages.find(record => record.key === "rc-badint@1.0.0");
  assert.equal(badIntegrity.enabled, false);
  assert.equal(badIntegrity.quarantinedReason, INTEGRITY_UNUSABLE_REASON);
  assert.equal(badIntegrity.integrity, "", "a non-string integrity is reported as unusable, not as text");
  // Rows without identity stay in storage: normalization only removes them
  // from the active set, it never deletes user data. The single removal below
  // is the Gate R-B reconciliation of a stale bundled metadata row (a key the
  // catalog does not list, carrying no user archive).
  assert.deepEqual(repository.removals, ["rc-history-row"]);
  manager.close();
});

test("R-C.1 a repaired row is written once and a quiet restart writes nothing back", async () => {
  const { bytes, pack } = await userPackFixture("rc-repair-1.0.0", minimalManifest({ id: "rc-repair", name: "RC Repair", version: "1.0.0" }));
  const raw = {
    key: pack.key,
    id: pack.id,
    version: pack.version,
    bytes,
    integrity: pack.integrity.toUpperCase(),
    source: "user",
    enabled: true
  };
  const repository = new RawRepository([raw]);
  const manager = new Mod3PackageManager(repository, { worldSeed: 7 });
  const snapshot = await manager.initialize();
  manager.close();
  const record = snapshot.packages[0];
  assert.equal(record.enabled, true);
  assert.equal(record.quarantinedReason, null);
  assert.equal(record.integrity, pack.integrity);
  assert.equal(record.filename, "rc-repair-1.0.0.yuactionmod");
  assert.deepEqual(repository.writes, [pack.key]);
  const stored = repository.records.get(pack.key);
  assert.equal(stored.filename, "rc-repair-1.0.0.yuactionmod");
  assert.equal(stored.integrity, pack.integrity);
  assert.ok(stored.normalized.includes("filename"));
  assert.equal(stored.bytes.byteLength, bytes.byteLength);

  const quiet = new RawRepository([stored]);
  const second = new Mod3PackageManager(quiet, { worldSeed: 7 });
  const restarted = await second.initialize();
  second.close();
  assert.deepEqual(quiet.writes, [], "a quiet restart must not rewrite stored archive bytes");
  assert.equal(restarted.modSetHash, snapshot.modSetHash);
});

test("R-C.1/R-C.6 a stored bundled row that carries archive bytes loses them durably", async () => {
  const bundled = await bundledOptionsFor([
    { name: "rc-bytes-1.0.0", manifest: minimalManifest({ id: "rc-bytes", name: "RC Bytes", version: "1.0.0", ...cavesExport() }) }
  ]);
  const key = bundled.index.packs[0].key;
  const repository = new RawRepository([{
    key,
    id: "rc-bytes",
    name: "RC Bytes",
    version: "1.0.0",
    filename: "rc-bytes-1.0.0.yuactionmod",
    integrity: bundled.index.packs[0].integrity,
    source: "bundled",
    enabled: false,
    bytes: new Uint8Array([7, 7, 7, 7]).buffer,
    installedAt: 10,
    updatedAt: 20
  }]);
  const manager = new Mod3PackageManager(repository, { worldSeed: 7 });
  const snapshot = await manager.initialize({ bundled: { index: bundled.index, openArchive: bundled.openArchive } });
  manager.close();
  const record = snapshot.packages.find(candidate => candidate.key === key);
  assert.equal(record.source, "bundled");
  assert.equal(record.enabled, false);
  assert.equal(record.enabledSource, "user");
  const stored = repository.records.get(key);
  assert.equal("bytes" in stored, false);
  assert.ok(stored.normalized.includes("bytes"));
  assert.ok(repository.writes.includes(key));
});
