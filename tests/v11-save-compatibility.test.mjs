// v1.1.0 DSR-09: save / MOD-configuration compatibility across the bundled
// catalog growth (v1.0.0: 40 active + 14 restore-only -> v1.1.0: 68 active +
// 14 restore-only).
//
// The contract under test is the one the release depends on and that the
// master plan states explicitly:
//   - an existing profile keeps every stored enabled/disabled decision, its
//     versions, its manual MODs and its locks; newly shipped bundled packs are
//     recognised but are NOT enabled behind the user's back;
//   - a fresh install (no stored profile) recognises the whole shipped catalog
//     and enables the default-enabled packs;
//   - a manually installed MOD whose bytes are identical to a newly shipped
//     bundled pack migrates to bundled ownership without changing the user's
//     enabled decision.
//
// The fixtures use the same Gate R-A bundled layout (per-file resource tree
// plus the build catalog) and the same package manager the product boots with,
// so the behaviour proved here is the behaviour the runtime executes.
import test from "node:test";
import assert from "node:assert/strict";
import { PNG } from "pngjs";
import { MemoryMod3Repository, Mod3PackageManager } from "../src/mods3/package-store.js";
import { inspectYuActionMod3 } from "../src/mods3/package-loader.js";
import { bundledHarness, minimalManifest, storedZip } from "./mod3-test-helpers.mjs";

// Headless Node has no native image decoder; the strict loader decodes images at
// read time. The packs in this file carry no images, but the shim keeps the
// fixture honest if one is added later.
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
          getImageData() { return { data: bitmap?.data || new Uint8Array() }; }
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

// A realm with a published checkpoint predecessor exercises the restore-only
// rule the runtime enforces (fantasy-* 1.1.0 pinned below an enabled 2.x pack).
const REALM_ID = "fantasy-dsr09realm";
const V1_ACTIVE = [
  { id: REALM_ID, version: "2.0.0" },
  { id: "dsr09-b", version: "1.0.0" },
  { id: "dsr09-c", version: "1.0.0" },
  { id: "dsr09-d", version: "1.0.0" }
];
const PREDECESSOR = { id: REALM_ID, version: "1.1.0" };
const V11_NEW = [
  { id: "mega-mega-expansion-core", version: "1.210.0" },
  { id: "mega-mega-expansion-t01", version: "11.14.1" },
  { id: "mega-mega-expansion-t02", version: "0.1.0" }
];

function defFor(row) {
  return { name: row.id + "-" + row.version, manifest: minimalManifest({ id: row.id, version: row.version, name: row.id }) };
}

async function catalog(rows) {
  return bundledHarness(rows.map(row => ({ name: row.id + "-" + row.version, entries: [["manifest.json", defFor(row).manifest]] })));
}

function sameRow(left, right) {
  return left.id === right.id && left.version === right.version;
}

function activeEntries(harness) {
  return harness.fixtures.filter(fixture => !sameRow(fixture, PREDECESSOR)).map(fixture => fixture.indexEntry);
}

function restoreOnlyEntries(harness) {
  // A published predecessor stays in the index with restoreOnly=true and
  // defaultEnabled=false, exactly like the shipped Fantasy Realms predecessors.
  return harness.fixtures.filter(fixture => sameRow(fixture, PREDECESSOR)).map(fixture => ({
    ...fixture.indexEntry,
    defaultEnabled: false,
    restoreOnly: true
  }));
}

function catalogIndex(harness) {
  return { schemaVersion: 1, packs: [...activeEntries(harness), ...restoreOnlyEntries(harness)] };
}

function openerFor(...harnesses) {
  return async entry => {
    for (const harness of harnesses) {
      if (harness.byKey.has(entry.key)) return harness.openArchive(entry);
    }
    throw new Error("bundled resource unavailable for " + entry.key);
  };
}

test("DSR-09 an existing v1.0 profile keeps its decisions and does not auto-enable new bundled packs", async () => {
  // --- v1.0 shipped catalog ------------------------------------------------
  const v1Harness = await catalog([...V1_ACTIVE, PREDECESSOR]);
  const v1Index = catalogIndex(v1Harness);
  const repository = new MemoryMod3Repository();
  const first = new Mod3PackageManager(repository, { worldSeed: 7 });
  // The v1.0 install creates its stored MOD rows on the first boot: this is the
  // state an upgrading user has when v1.1 starts for the first time.
  const v1Snapshot = await withPngDecodeShim(() => first.initialize({
    allowLarge: true,
    bundled: { index: v1Index, openArchive: openerFor(v1Harness) }
  }));
  const predecessorKey = PREDECESSOR.id + "@" + PREDECESSOR.version;
  const v1Bundled = v1Snapshot.packages.filter(record => record.source === "bundled" && record.key !== predecessorKey);
  assert.equal(v1Bundled.length, V1_ACTIVE.length, "v1.0 shipped exactly its active catalog");
  assert.equal(v1Snapshot.activePackKeys.length, V1_ACTIVE.length, "v1.0 enabled every default-enabled bundled pack");
  // The user turns one pack off in v1.0, then closes the app.
  await first.setEnabled("dsr09-b@1.0.0", false);
  const v1Enabled = new Map(first.snapshot().packages.map(record => [record.key, record.enabled]));
  first.close();

  // --- v1.1 shipped catalog over the same stored state ----------------------
  const v11Harness = await catalog([...V1_ACTIVE, PREDECESSOR, ...V11_NEW]);
  const v11Index = catalogIndex(v11Harness);
  const second = new Mod3PackageManager(repository, { worldSeed: 7 });
  const v11Snapshot = await withPngDecodeShim(() => second.initialize({
    allowLarge: true,
    bundled: { index: v11Index, openArchive: openerFor(v11Harness) },
    profile: { v2Enabled: true },
    existingSave: true
  }));

  const byKey = new Map(v11Snapshot.packages.map(record => [record.key, record]));
  for (const [key, enabled] of v1Enabled) {
    assert.equal(byKey.get(key)?.enabled, enabled, "the stored decision must survive the catalog growth: " + key);
  }
  assert.equal(byKey.get("dsr09-b@1.0.0").enabled, false, "a user disable survives");
  const predecessor = byKey.get(predecessorKey);
  assert.equal(predecessor.enabled, false, "a published predecessor is never enabled");
  assert.equal(second.bundledCatalog.get(predecessorKey)?.restoreOnly, true, "the predecessor keeps its restore-only identity");

  for (const row of V11_NEW) {
    const key = row.id + "@" + row.version;
    const record = byKey.get(key);
    assert.ok(record, "a newly shipped bundled pack is recognised: " + key);
    assert.equal(record.source, "bundled", key);
    assert.equal(record.enabled, false, "a newly shipped bundled pack must not be enabled behind the user's back: " + key);
    assert.equal(record.enabledSource, "catalog", key);
    assert.equal(record.quarantinedReason, null, key);
  }
  assert.deepEqual([...v11Snapshot.activePackKeys].sort(),
    [REALM_ID + "@2.0.0", "dsr09-c@1.0.0", "dsr09-d@1.0.0"].sort(),
    "the resolved set is exactly the v1.0 user decision");

  // Enabling a new pack is an explicit user action and then resolves.
  const afterEnable = await second.setEnabled("mega-mega-expansion-core@1.210.0", true);
  const enabledRecord = afterEnable.packages.find(record => record.key === "mega-mega-expansion-core@1.210.0");
  assert.equal(enabledRecord.enabled, true);
  assert.equal(enabledRecord.enabledSource, "user");
  assert.ok(second.snapshot().activePackKeys.includes("mega-mega-expansion-core@1.210.0"),
    "the explicit enable resolves the new pack");
  for (const [key, row] of repository.records) {
    assert.equal("bytes" in row, false, "bundled rows keep no archive bytes: " + key);
  }
  second.close();
});

test("DSR-09 a fresh install recognises the whole v1.1 catalog and enables the defaults", async () => {
  const harness = await catalog([...V1_ACTIVE, PREDECESSOR, ...V11_NEW]);
  const index = catalogIndex(harness);
  const manager = new Mod3PackageManager(new MemoryMod3Repository(), { worldSeed: 7 });
  const snapshot = await withPngDecodeShim(() => manager.initialize({
    allowLarge: true,
    bundled: { index, openArchive: openerFor(harness) }
  }));
  const predecessorKey = PREDECESSOR.id + "@" + PREDECESSOR.version;
  const active = snapshot.packages.filter(record => record.key !== predecessorKey);
  assert.equal(active.length, V1_ACTIVE.length + V11_NEW.length, "a new install recognises every shipped pack");
  assert.ok(active.every(record => record.enabled === true && record.source === "bundled" && !record.quarantinedReason),
    JSON.stringify(active.map(record => [record.key, record.enabled, record.quarantinedReason])));
  assert.equal(snapshot.activePackKeys.length, V1_ACTIVE.length + V11_NEW.length);
  assert.equal(snapshot.packages.find(record => record.key === predecessorKey).enabled, false);
  assert.equal(manager.bundledCatalog.get(predecessorKey)?.restoreOnly, true);
  manager.close();
});

test("DSR-09 a manual MOD identical to a new bundled pack migrates without changing the user's choice", async () => {
  const row = { id: "mega-mega-expansion-t01", version: "11.14.1" };
  const harness = await catalog([row]);
  const fixture = harness.fixtures[0];
  const file = storedZip([["manifest.json", defFor(row).manifest]], row.id + ".yuactionmod");
  const pack = await inspectYuActionMod3(file, { allowLarge: true, deviceSupportsLargeImages: true });
  const raw = await file.arrayBuffer();
  pack.archive.dispose();
  assert.equal(pack.integrity, fixture.integrity, "the manual archive is byte-identical to the bundled pack");

  const repository = new MemoryMod3Repository([{
    key: pack.key,
    id: pack.id,
    name: pack.manifest.name,
    version: pack.version,
    filename: pack.key + ".yuactionmod",
    bytes: raw,
    integrity: pack.integrity,
    mediaProfile: pack.mediaProfile,
    source: "user",
    enabled: false,
    installedAt: 10,
    updatedAt: 20,
    warnings: [],
    quarantinedReason: null,
    activationError: null
  }]);
  const manager = new Mod3PackageManager(repository, { worldSeed: 7 });
  const snapshot = await withPngDecodeShim(() => manager.initialize({
    allowLarge: true,
    bundled: { index: harness.index, openArchive: openerFor(harness) },
    profile: { v2Enabled: true },
    existingSave: true
  }));
  const record = snapshot.packages.find(candidate => candidate.key === pack.key);
  assert.equal(record.source, "bundled", "an identical manual pack becomes a bundled pack");
  assert.equal(record.migratedFrom, "user");
  assert.equal(record.enabled, false, "the user's disabled choice is carried over, not flipped");
  assert.equal(record.enabledSource, "user");
  assert.equal("bytes" in record, false, "the migrated bundled record keeps no archive bytes");
  assert.equal(snapshot.activePackKeys.includes(pack.key), false);
  assert.equal(harness.byKey.get(pack.key).readCount("manifest.json") >= 1, true, "the bundled copy is the one read");
  manager.close();
});

test("DSR-09 a manual MOD with different bytes keeps ownership of its key", async () => {
  const row = { id: "mega-mega-expansion-t02", version: "0.1.0" };
  const harness = await catalog([row]);
  const userManifest = minimalManifest({ id: row.id, version: row.version, name: "local edit" });
  const file = storedZip([["manifest.json", userManifest]], "local-edit.yuactionmod");
  const pack = await inspectYuActionMod3(file, { allowLarge: true, deviceSupportsLargeImages: true });
  const raw = await file.arrayBuffer();
  pack.archive.dispose();
  assert.notEqual(pack.integrity, harness.fixtures[0].integrity, "the fixtures must differ for this scenario");

  const repository = new MemoryMod3Repository([{
    key: pack.key,
    id: pack.id,
    name: pack.manifest.name,
    version: pack.version,
    filename: pack.key + ".yuactionmod",
    bytes: raw,
    integrity: pack.integrity,
    mediaProfile: pack.mediaProfile,
    source: "user",
    enabled: true,
    installedAt: 10,
    updatedAt: 20,
    warnings: [],
    quarantinedReason: null,
    activationError: null
  }]);
  const manager = new Mod3PackageManager(repository, { worldSeed: 7 });
  const snapshot = await withPngDecodeShim(() => manager.initialize({
    allowLarge: true,
    bundled: { index: harness.index, openArchive: openerFor(harness) },
    profile: { v2Enabled: true },
    existingSave: true
  }));
  const record = snapshot.packages.find(candidate => candidate.key === pack.key);
  assert.equal(record.source, "user", "a differing local copy keeps the key");
  assert.equal(record.enabled, true);
  assert.equal(snapshot.activePackKeys.includes(pack.key), true);
  manager.close();
});
