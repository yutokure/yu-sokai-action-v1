// Gate F failure-injection + performance acceptance (requirement sections 7-8).
//
// Focused automated fixtures for F-1..F-4 with small synthetic packs, plus a
// deterministic timing sanity check. Earlier Gates already cover the
// Windows/Android/migration happy paths; this suite pins the failure
// boundaries and records what headless timing can and cannot prove.
// Physical cold start, device RAM/OOM, APK/installer sizes, and on-device
// asset-load timings stay reported as unexecuted checks.
//
// Scenario matrix (Given/When/Expected -> test):
//  1. index entry with no dist row / diff / reported as missing-from-dist
//     -> F-1 index entry without a file is caught at build time
//  2. dist row with no index entry / diff / reported as missing-from-index
//     -> F-1 file without an index entry is caught at build time
//  3. same file with drifted bytes/sha / diff / both drifts reported;
//     clean pair / diff / silent -> F-1 drift is caught, clean is silent
//  4. bundled consumer requires an absent pack / initialize / consumer
//     disabled with an explicit required-dependency error while the
//     foundation stays enabled and the runtime resolves -> F-2 blocks
//     broken runtime
//  5. missing required import at resolve / resolveMod3Set / rejects with
//     the offender pack id -> F-2 names the broken pack
//  6. resource tree of one pack is not the artifact its catalog entry
//     describes / initialize / explicit integrity quarantine, siblings
//     resolve -> F-3 integrity mismatch
//  7. empty bundled index + corrupt user rows / initialize / succeeds,
//     corrupt rows quarantined, no throw -> F-4 base game survives
//  8. healthy bundled packs + corrupt user rows / initialize / every
//     bundled pack enabled with the same hash as a clean boot ->
//     F-4 corrupt rows do not perturb bundled startup
//  9. canonical 20-pack index + synthetic resolve / timed /
//     normalize+resolve complete under generous bounds with a stable hash
//     -> section 8 headless timing sanity
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { MemoryMod3Repository, Mod3PackageManager } from "../src/mods3/package-store.js";
import { resolveMod3Set } from "../src/mods3/dependency-resolver.js";
import { normalizeBundledIndex } from "../src/mods3/bundled-source.js";
import { bundledHarness, fakeResolvedPack, minimalManifest } from "./mod3-test-helpers.mjs";
import { diffBundledCatalog } from "../tools/bundled-mods.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");

function indexRow(id, version, file, bytes = 128, sha256 = "a".repeat(64)) {
  return {
    id, version, key: id + "@" + version, file, bytes, sha256,
    integrity: sha256, mediaProfile: "normal", source: "bundled",
    defaultEnabled: true, dependencies: [], warnings: []
  };
}

function distRow(id, version, file, bytes = 128, sha256 = "a".repeat(64)) {
  return { id, version, file, bytes, sha256 };
}

async function buildBundledHarness(defs) {
  // Bundled packs are built and expanded the way the product pipeline does:
  // strict ZIP build artifact -> per-file resource root + build catalog, and
  // the runtime only ever receives the per-file reader (Gate R-A).
  const harness = await bundledHarness(defs.map(def => ({ name: def.name, entries: [["manifest.json", def.manifest]] })));
  return { index: harness.index, openArchive: harness.openArchive };
}

function bundledOptions(harness) {
  return { index: harness.index, openArchive: harness.openArchive };
}

class GuardedRepository extends MemoryMod3Repository {
  async putMany(records) {
    for (const record of records) {
      if (record && record.source === "bundled") {
        assert.equal("bytes" in record, false, "bundled bytes in IDB: " + record.key);
      }
    }
    return super.putMany(records);
  }
}

class CorruptListRepository extends GuardedRepository {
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

test("F-1 index entry without a file is caught at build time", () => {
  const indexPacks = [indexRow("f-present", "1.0.0", "dist/f-present/f-present-1.0.0.yuactionmod")];
  const diff = diffBundledCatalog(indexPacks, [], []);
  assert.deepEqual(diff.missingFromDist, ["index entry missing from dist/: f-present@1.0.0"]);
  assert.deepEqual(diff.missingFromIndex, []);
  assert.deepEqual(diff.drifts, []);
});

test("F-1 file without an index entry is caught at build time", () => {
  const selected = [distRow("f-stowaway", "9.9.9", "dist/f-stowaway/f-stowaway-9.9.9.yuactionmod")];
  const diff = diffBundledCatalog([], selected, selected);
  assert.deepEqual(diff.missingFromDist, []);
  assert.equal(diff.missingFromIndex.length, 1);
  assert.match(diff.missingFromIndex[0], /dist bundled pack missing from index/);
  assert.match(diff.missingFromIndex[0], /f-stowaway@9/);
  assert.deepEqual(diff.drifts, []);
});

test("F-1 byte and sha drift is caught while a clean pair stays silent", () => {
  const clean = indexRow("f-clean", "1.0.0", "dist/f-clean/f-clean-1.0.0.yuactionmod");
  const cleanRow = distRow("f-clean", "1.0.0", "dist/f-clean/f-clean-1.0.0.yuactionmod");
  assert.deepEqual(diffBundledCatalog([clean], [cleanRow], [cleanRow]), {
    missingFromDist: [], missingFromIndex: [], drifts: []
  });
  const indexed = indexRow("f-drift", "1.0.0", "dist/f-drift/f-drift-1.0.0.yuactionmod", 128, "a".repeat(64));
  const drifted = distRow("f-drift", "1.0.0", "dist/f-drift/f-drift-1.0.0.yuactionmod", 129, "b".repeat(64));
  const diff = diffBundledCatalog([indexed], [drifted], [drifted]);
  assert.deepEqual(diff.missingFromDist, []);
  assert.deepEqual(diff.missingFromIndex, []);
  assert.deepEqual(diff.drifts, [
    "byte size drift: dist/f-drift/f-drift-1.0.0.yuactionmod",
    "sha256 drift: dist/f-drift/f-drift-1.0.0.yuactionmod"
  ]);
});

test("F-2 required dependency missing blocks broken runtime", async () => {
  const harness = await buildBundledHarness([
    { name: "f-foundation-1.0.0", manifest: minimalManifest({ id: "f-foundation", name: "F Foundation", version: "1.0.0" }) },
    {
      name: "f-consumer-1.0.0",
      manifest: minimalManifest({
        id: "f-consumer", name: "F Consumer", version: "1.0.0",
        imports: [{ pack: "f-ghost", version: "*", required: true }]
      })
    }
  ]);
  const manager = new Mod3PackageManager(new GuardedRepository(), { worldSeed: 7 });
  const snapshot = await manager.initialize({ bundled: bundledOptions(harness) });
  const consumer = packByKey(snapshot, "f-consumer@1.0.0");
  assert.ok(consumer);
  assert.equal(consumer.enabled, false);
  assert.match(consumer.activationError || consumer.quarantinedReason || "", /f-ghost/);
  const foundation = packByKey(snapshot, "f-foundation@1.0.0");
  assert.equal(foundation.enabled, true);
  assert.deepEqual(snapshot.activePackKeys, ["f-foundation@1.0.0"]);
  assert.ok(snapshot.modSetHash);
  manager.close();
});

test("F-2 missing required dependency rejects at resolve with the offender id", async () => {
  const orphan = fakeResolvedPack("f-orphan", {
    imports: [{ pack: "f-nowhere", version: "*", required: true }]
  });
  await assert.rejects(resolveMod3Set([orphan], 7), error => {
    assert.match(String(error?.message || error), /f-nowhere/);
    assert.equal(error?.packId, "f-orphan");
    return true;
  });
});

test("F-3 tampered bundled bytes quarantine explicitly without breaking siblings", async () => {
  const harness = await buildBundledHarness([
    { name: "f-sibling-1.0.0", manifest: minimalManifest({ id: "f-sibling", name: "F Sibling", version: "1.0.0" }) },
    { name: "f-victim-1.0.0", manifest: minimalManifest({ id: "f-victim", name: "F Victim", version: "1.0.0" }) }
  ]);
  const victimKey = "f-victim@1.0.0";
  // Same id/version, different payload (renamed display name), so the resource
  // tree expands and loads fine while the build catalog it ships reports a
  // different package integrity than the canonical index entry.
  const tampered = await bundledHarness([
    { name: "f-victim-1.0.0", entries: [["manifest.json", minimalManifest({ id: "f-victim", name: "F Victim (tampered)", version: "1.0.0" })]] }
  ]);
  const manager = new Mod3PackageManager(new GuardedRepository(), { worldSeed: 7 });
  const snapshot = await manager.initialize({
    bundled: {
      index: harness.index,
      openArchive: entry => (entry.key === victimKey ? tampered.openArchive(entry) : harness.openArchive(entry))
    }
  });
  const victim = packByKey(snapshot, victimKey);
  assert.ok(victim);
  assert.equal(victim.enabled, false);
  assert.match(victim.quarantinedReason || "", /integrity/);
  assert.equal(packByKey(snapshot, "f-sibling@1.0.0").enabled, true);
  assert.deepEqual(snapshot.activePackKeys, ["f-sibling@1.0.0"]);
  assert.ok(snapshot.modSetHash);
  manager.close();
});

test("F-4 corrupt user rows never stop base-game startup with an empty index", async () => {
  const rows = [
    null,
    "not-a-record",
    { filename: "no-identity.yuactionmod", source: "user", enabled: true },
    {
      key: "f-garbage@1.0.0", id: "f-garbage", name: "F Garbage", version: "1.0.0",
      filename: "f-garbage.yuactionmod", bytes: new Uint8Array([9, 9, 9]).buffer,
      integrity: "0".repeat(64), source: "user", enabled: true,
      installedAt: 1, updatedAt: 1, warnings: [], quarantinedReason: null, activationError: null
    }
  ];
  const manager = new Mod3PackageManager(new CorruptListRepository(rows), { worldSeed: 7 });
  const snapshot = await manager.initialize({
    bundled: { index: { schemaVersion: 1, packs: [] }, openArchive: async () => { throw new Error("must not load"); } }
  });
  assert.deepEqual(snapshot.activePackKeys, []);
  assert.ok(snapshot.modSetHash);
  const garbage = packByKey(snapshot, "f-garbage@1.0.0");
  assert.ok(garbage);
  assert.equal(garbage.enabled, false);
  assert.ok(garbage.quarantinedReason);
  manager.close();
});

test("F-4 corrupt rows do not perturb bundled startup or its hash", async () => {
  const defs = [
    { name: "f-steady-a-1.0.0", manifest: minimalManifest({ id: "f-steady-a", name: "F Steady A", version: "1.0.0" }) },
    { name: "f-steady-b-1.0.0", manifest: minimalManifest({ id: "f-steady-b", name: "F Steady B", version: "1.0.0" }) }
  ];
  const cleanHarness = await buildBundledHarness(defs);
  const cleanManager = new Mod3PackageManager(new GuardedRepository(), { worldSeed: 7 });
  const clean = await cleanManager.initialize({ bundled: bundledOptions(cleanHarness) });
  const cleanHash = clean.modSetHash;
  cleanManager.close();
  const noisyHarness = await buildBundledHarness(defs);
  const rows = [
    null,
    { filename: "junk.yuactionmod", source: "user", enabled: true },
    {
      key: "f-junk@1.0.0", id: "f-junk", name: "F Junk", version: "1.0.0",
      filename: "f-junk.yuactionmod", bytes: new Uint8Array([7]).buffer,
      integrity: "f".repeat(64), source: "user", enabled: true,
      installedAt: 1, updatedAt: 1, warnings: [], quarantinedReason: null, activationError: null
    }
  ];
  const noisyManager = new Mod3PackageManager(new CorruptListRepository(rows), { worldSeed: 7 });
  const noisy = await noisyManager.initialize({ bundled: bundledOptions(noisyHarness) });
  assert.equal(packByKey(noisy, "f-steady-a@1.0.0").enabled, true);
  assert.equal(packByKey(noisy, "f-steady-b@1.0.0").enabled, true);
  assert.deepEqual(noisy.activePackKeys, ["f-steady-a@1.0.0", "f-steady-b@1.0.0"]);
  assert.equal(noisy.modSetHash, cleanHash);
  noisyManager.close();
});

test("section 8 canonical index normalize and resolve stay fast with a stable hash", async () => {
  const index = JSON.parse(await readFile(path.join(ROOT, "assets", "bundled-mods-index.json"), "utf8"));
  const normalizeStart = performance.now();
  const entries = normalizeBundledIndex(index);
  const normalizeMs = performance.now() - normalizeStart;
  assert.ok(entries.length > 0);
  const packs = entries.filter(entry => entry.defaultEnabled).map(entry => fakeResolvedPack(entry.id, {
    version: entry.version,
    integrity: entry.integrity,
    imports: (entry.dependencies || []).map(dep => ({ pack: dep.pack, version: dep.version || "*" }))
  }));
  assert.ok(packs.length > 0);
  const resolveStart = performance.now();
  const first = await resolveMod3Set(packs, 20260921);
  const resolveMs = performance.now() - resolveStart;
  const second = await resolveMod3Set(packs, 20260921);
  assert.equal(second.modSetHash, first.modSetHash);
  assert.ok(normalizeMs < 1000, "index normalize unexpectedly slow: " + normalizeMs + "ms");
  assert.ok(resolveMs < 5000, "dependency resolve unexpectedly slow: " + resolveMs + "ms");
});
