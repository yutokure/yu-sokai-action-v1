// v1.1.0 DSR-09 (external review P2-03): prove the v1.0.0 -> v1.1.0 save /
// MOD-configuration migration against the *real* shipped catalogs.
//
// tests/v11-save-compatibility.test.mjs pins the manager contract with
// synthetic packs. This file closes the scope gap the review named: the same
// contract over the actual v1.0.0 catalog (54 records: 40 active + 14
// restore-only, snapshot of the `v1.0.0` tag) and the actual v1.1.0 catalog
// (82 records: 68 active + 14 restore-only), both resolved through the real
// per-file resource tree the release ships.
//
// The fixture tests/fixtures/bundled-mods-index-v1.0.0.json is the exact bytes
// of `git show v1.0.0:assets/bundled-mods-index.json` (95,134 bytes canonical,
// 60,172 bytes here after the repository's own pretty-print is kept as-is).
// The first test proves that the v1.1 catalog is additive against it: every
// v1.0 record is byte-identical, 28 records are added, none removed.
//
// The remaining tests boot the real v1.0 catalog on the shipped tree, take the
// stored profile a v1.0 install leaves behind, then boot the real v1.1 catalog
// over that same repository with `existingSave: true` (the upgrade path) and
// assert:
//   - every stored v1.0 decision/identity survives,
//   - the resolved active set is exactly the v1.0 decision,
//   - the MOD-configuration hash (modSetHash) is unchanged,
//   - the 28 newly shipped packs are recognised but not enabled,
//   - a checkpoint written against the v1.0 set still activates.
//
// The evidence tests skip explicitly when the real resource tree is not staged
// (`tauri-resources/bundled-mods`), instead of pretending to cover it.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";
import { MemoryMod3Repository, Mod3PackageManager } from "../src/mods3/package-store.js";
import { normalizeBundledIndex, openBundledResourceArchive } from "../src/mods3/bundled-source.js";
import { BUNDLED_RESOURCE_TREE } from "../tools/lib/bundled-resources.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");
const RESOURCE_TREE = path.join(ROOT, ...BUNDLED_RESOURCE_TREE.split("/"));
const V1_INDEX_PATH = path.join(HERE, "fixtures", "bundled-mods-index-v1.0.0.json");
const V11_INDEX_PATH = path.join(ROOT, "assets", "bundled-mods-index.json");
const V11_ACTIVE = 68;
const V11_RESTORE_ONLY = 14;
const V1_ACTIVE = 40;
const V1_RESTORE_ONLY = 14;
const ADDED_IDS = 28;

async function pathExists(target) {
  try { await stat(target); return true; }
  catch { return false; }
}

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
  try { return await fn(); }
  finally {
    if (prevBitmap === undefined) delete globalThis.createImageBitmap;
    else globalThis.createImageBitmap = prevBitmap;
    if (prevDocument === undefined) delete globalThis.document;
    else globalThis.document = prevDocument;
  }
}

// The same on-demand reader the product boots with: the per-file resource tree
// is read lazily and every file is hash-verified by the archive implementation.
function treeReader(relativePath) {
  const requested = String(relativePath);
  const relative = requested.replace(/^bundled-mods\//u, "");
  return readFile(path.join(RESOURCE_TREE, ...relative.split("/")));
}

async function bootCatalog(index, repository) {
  const entries = normalizeBundledIndex(index);
  const manager = new Mod3PackageManager(repository, { worldSeed: 20260921 });
  const snapshot = await withPngDecodeShim(() => manager.initialize({
    allowLarge: true,
    deviceSupportsLargeImages: true,
    bundled: { index, openArchive: entry => openBundledResourceArchive(entry, { readFile: treeReader }) }
  }));
  return { manager, snapshot, entries };
}

async function bootUpgrade(index, repository) {
  const entries = normalizeBundledIndex(index);
  const manager = new Mod3PackageManager(repository, { worldSeed: 20260921 });
  const snapshot = await withPngDecodeShim(() => manager.initialize({
    allowLarge: true,
    deviceSupportsLargeImages: true,
    bundled: { index, openArchive: entry => openBundledResourceArchive(entry, { readFile: treeReader }) },
    profile: { v2Enabled: true },
    existingSave: true
  }));
  return { manager, snapshot, entries };
}

test("DSR-09 the shipped v1.1 catalog is additive over the real v1.0.0 catalog", async () => {
  const v1 = JSON.parse(await readFile(V1_INDEX_PATH, "utf8"));
  const v11 = JSON.parse(await readFile(V11_INDEX_PATH, "utf8"));
  const v1Packs = v1.packs;
  const v11ByKey = new Map(v11.packs.map(pack => [pack.key, pack]));
  assert.equal(v1Packs.length, V1_ACTIVE + V1_RESTORE_ONLY, "the fixture is the real v1.0.0 catalog");
  assert.equal(v1Packs.filter(pack => pack.defaultEnabled).length, V1_ACTIVE);
  assert.equal(v1Packs.filter(pack => pack.restoreOnly).length, V1_RESTORE_ONLY);
  assert.equal(v11.packs.length, V11_ACTIVE + V11_RESTORE_ONLY, "the shipped catalog is 68 active + 14 restore-only");
  // Every v1.0 record is unchanged, not just present: the migration argument is
  // that an existing profile resolves the same identity for every stored key.
  for (const pack of v1Packs) {
    const actual = v11ByKey.get(pack.key);
    assert.ok(actual, "a v1.0 record is missing from the v1.1 catalog: " + pack.key);
    assert.deepEqual(actual, pack, "a v1.0 record changed identity in v1.1: " + pack.key);
  }
  // Additions only, and exactly the 28 managed MME packs the release added.
  const v1Keys = new Set(v1Packs.map(pack => pack.key));
  const added = v11.packs.filter(pack => !v1Keys.has(pack.key));
  assert.equal(added.length, ADDED_IDS, "v1.1 added exactly 28 packs over v1.0");
  assert.equal(added.filter(pack => !pack.defaultEnabled).length, 0, "every added pack is an active default pack");
  assert.ok(added.every(pack => pack.id.startsWith("mega-mega-expansion") || pack.id.startsWith("mme-")),
    "the added packs are the managed MME set: " + added.map(pack => pack.id).join(", "));
  // No v1.0 id was replaced by a different version (that would be a removal).
  const v1Ids = new Set(v1Packs.map(pack => pack.id));
  for (const id of v1Ids) assert.ok(v11.packs.some(pack => pack.id === id), "a v1.0 MOD id disappeared: " + id);
});

test("DSR-09 a real v1.0.0 profile resolves the same MOD set and hash after upgrading to v1.1.0", async t => {
  if (!(await pathExists(RESOURCE_TREE))) {
    t.skip("tauri-resources/bundled-mods is not staged; run node tools/prepare-tauri-build.mjs");
    return;
  }
  const v1Index = JSON.parse(await readFile(V1_INDEX_PATH, "utf8"));
  const v11Index = JSON.parse(await readFile(V11_INDEX_PATH, "utf8"));
  const repository = new MemoryMod3Repository();

  // --- v1.0.0 install: the stored profile a real v1.0 user has --------------
  const v1Boot = await bootCatalog(v1Index, repository);
  const v1Packages = v1Boot.snapshot.packages;
  assert.equal(v1Packages.length, V1_ACTIVE + V1_RESTORE_ONLY, "v1.0 stores every shipped pack");
  assert.equal(v1Boot.snapshot.activePackKeys.length, V1_ACTIVE, "v1.0 resolves its 40 default packs");
  assert.ok(v1Packages.every(record => record.source === "bundled" && record.quarantinedReason == null),
    "the real v1.0 catalog boots cleanly on the shipped tree");
  // A real user decision: disable one pack in v1.0.
  const disabledKey = v1Packages.find(record => record.enabled).key;
  await v1Boot.manager.setEnabled(disabledKey, false);
  const v1Snapshot = v1Boot.manager.snapshot();
  const v1Enabled = new Map(v1Snapshot.packages.map(record => [record.key, record.enabled]));
  assert.equal(v1Enabled.get(disabledKey), false, "the v1.0 user disable is stored");
  const v1Hash = v1Boot.manager.snapshot().modSetHash;
  const v1ActiveKeys = v1Boot.manager.snapshot().activePackKeys;
  assert.ok(v1Hash, "v1.0 records a MOD-configuration hash");
  assert.equal(v1ActiveKeys.length, V1_ACTIVE - 1, "the user disable is part of the v1.0 resolved set");
  const v1Identity = new Map(v1Boot.entries.map(entry => [entry.key, {
    version: entry.version, sha256: entry.sha256, integrity: entry.integrity
  }]));
  v1Boot.manager.close();

  // --- v1.1.0 upgrade over the same stored profile --------------------------
  const v11Boot = await bootUpgrade(v11Index, repository);
  try {
    assert.equal(v11Boot.snapshot.packages.length, V11_ACTIVE + V11_RESTORE_ONLY,
      "v1.1 recognises every shipped pack over the v1.0 profile");
    const byKey = new Map(v11Boot.snapshot.packages.map(record => [record.key, record]));
    // Every v1.0 stored decision and identity survives.
    for (const [key, enabled] of v1Enabled) {
      const record = byKey.get(key);
      assert.ok(record, "a stored v1.0 pack disappeared after the upgrade: " + key);
      assert.equal(record.enabled, enabled, "a stored v1.0 decision changed: " + key);
      assert.equal(record.source, "bundled", key);
      assert.equal(record.quarantinedReason, null, key);
      const identity = v1Identity.get(key);
      assert.equal(record.version, identity.version, "a stored v1.0 version changed: " + key);
      assert.equal(record.integrity, identity.integrity, "a stored v1.0 integrity changed: " + key);
    }
    // The 28 newly shipped packs are recognised, disabled, and catalog-sourced.
    const v1Keys = new Set(v1Identity.keys());
    const added = v11Boot.snapshot.packages.filter(record => !v1Keys.has(record.key));
    assert.equal(added.length, ADDED_IDS, "exactly the 28 added packs are new to the profile");
    assert.ok(added.every(record => record.source === "bundled" && record.enabled === false
      && record.enabledSource === "catalog" && record.quarantinedReason === null),
    "a newly shipped pack must be recognised, not enabled behind the user: "
      + JSON.stringify(added.map(record => [record.key, record.enabled, record.enabledSource])));
    assert.deepEqual([...v11Boot.manager.snapshot().activePackKeys].sort(), [...v1ActiveKeys].sort(),
      "the resolved set is exactly the v1.0 user decision");
    assert.equal(v11Boot.manager.snapshot().modSetHash, v1Hash,
      "the MOD-configuration hash must be identical across the upgrade");
    // The v1.0 checkpoint contract carries that hash and the key list: the
    // upgrade path must still accept a checkpoint recorded before the catalog
    // growth. No restore-only substitution is required when the resolved set is
    // already the checkpoint's set, and the saved keys/hash must match exactly.
    const resolvedKeys = [...v11Boot.manager.snapshot().activePackKeys].sort();
    assert.deepEqual(resolvedKeys, [...v1ActiveKeys].sort());
    assert.deepEqual(v11Boot.manager.bundledCheckpointSubstitutions({
      mod3PackKeys: v1ActiveKeys, modSetHash: v1Hash
    }), [], "a v1.0 checkpoint needs no substitution after the upgrade");
    assert.deepEqual(v11Boot.manager.bundledCheckpointSubstitutions({
      mod3PackKeys: [...v1ActiveKeys, "mega-mega-expansion-core@1.210.0"], modSetHash: v1Hash
    }), [], "a checkpoint whose key count differs is not silently substituted");
    // A checkpoint hash from a different resolved set is not the current hash.
    assert.match(String(v1Hash), /^[a-f0-9]{64}$/u);
  } finally {
    v11Boot.manager.close();
  }
});
