import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { playerMenuRows } from "../src/player-menu.js";
import { IndexedDbMod3Repository, MemoryMod3Repository, Mod3PackageManager } from "../src/mods3/package-store.js";
import { archiveContentIdentity, compareModConfiguration, effectiveModConfiguration, normalizeModProfile } from "../src/mods3/mod-configuration.js";
import { readModDistribution } from "../src/mods3/distribution.js";
import { inspectYuActionMod3 } from "../src/mods3/package-loader.js";
import { openBundledResourceArchive } from "../src/mods3/bundled-source.js";
import { createBundledResourceReader, createTauriBundledResourceReader } from "../src/mods3/bundled-resources.js";
import { bundledPackFixture, minimalManifest, storedZip } from "./mod3-test-helpers.mjs";

const CHECKPOINT = Object.freeze({ entryMode: "normal", world: "A", dungeon: 1, floor: 4, seed: 19 });

async function userPackage(id, { version = "1.0.0", name = `${id} user`, additions = {} } = {}) {
  const file = storedZip([[
    "manifest.json",
    minimalManifest({ id, name, version, ...additions })
  ]], `${id}-${version}.yuactionmod`);
  const pack = await inspectYuActionMod3(file, { allowLarge: true, deviceSupportsLargeImages: true });
  const row = {
    key: pack.key,
    id: pack.id,
    name: pack.manifest.name,
    version: pack.version,
    filename: file.name,
    bytes: await file.arrayBuffer(),
    integrity: pack.integrity,
    mediaProfile: pack.mediaProfile,
    manifest: pack.manifest,
    source: "user",
    enabled: true,
    installedAt: 10,
    updatedAt: 20,
    warnings: [],
    quarantinedReason: null,
    activationError: null
  };
  pack.assetRegistry.dispose();
  pack.archive.dispose();
  return row;
}

async function managerWith(rows, options = {}) {
  const repository = options.repository || new MemoryMod3Repository(rows);
  const manager = new Mod3PackageManager(repository, { worldSeed: 7 });
  await manager.initialize(options.bundled ? { bundled: options.bundled } : {});
  return { manager, repository };
}

function storeCheckpoint(manager, repository, keys) {
  repository.saveData = {
    player: { level: 8 },
    settings: { audio: true },
    continueCheckpoint: structuredClone(CHECKPOINT)
  };
  manager.lockContinueCheckpointPackKeys(keys);
}

async function checkpointSwitchFixture(id = "checkpoint-switch", { userName = `${id} fork` } = {}) {
  const user = await userPackage(id, { name: userName });
  const fixture = await bundledPackFixture({
    name: `${id}-official`,
    entries: [["manifest.json", minimalManifest({ id, name: `${id} official`, version: "1.0.0" })]]
  });
  const bundled = {
    index: { schemaVersion: 1, packs: [fixture.indexEntry] },
    openArchive: entry => fixture.openArchive(entry)
  };
  return { user, fixture, bundled };
}

test("CASE 1: without a checkpoint, disable and user-package deletion retain normal behavior", async t => {
  const row = await userPackage("no-checkpoint");
  const { manager } = await managerWith([row]);
  t.after(() => manager.close());

  let snapshot = await manager.setEnabled(row.key, false);
  assert.equal(snapshot.packages.find(pack => pack.key === row.key).enabled, false);
  snapshot = await manager.setEnabled(row.key, true);
  assert.equal(snapshot.packages.find(pack => pack.key === row.key).enabled, true);
  assert.equal(await manager.remove(row.key), true);
  assert.equal(manager.records.has(row.key), false);
});

test("CASE 2: approving checkpoint recovery atomically disables or deletes the referenced user MOD", async t => {
  const row = await userPackage("approved-disable");
  const first = await managerWith([row]);
  t.after(() => first.manager.close());
  storeCheckpoint(first.manager, first.repository, [row.key]);
  let checkpointCallbackAfterCommit = false;
  const disabled = await first.manager.setEnabled(row.key, false, {
    confirmCheckpointDiscard: () => true,
    onCheckpointDiscarded: () => {
      assert.equal(first.repository.saveData.continueCheckpoint, null);
      assert.equal(first.manager.referencesFor(row.key).length, 0);
      checkpointCallbackAfterCommit = true;
    }
  });
  assert.equal(disabled.packages.find(pack => pack.key === row.key).enabled, false);
  assert.equal(first.repository.saveData.continueCheckpoint, null);
  assert.equal(first.repository.saveData.settings.audio, true);
  assert.equal(first.manager.referencesFor(row.key).length, 0);
  assert.equal(checkpointCallbackAfterCommit, true);

  const removeRow = await userPackage("approved-delete");
  const second = await managerWith([removeRow]);
  t.after(() => second.manager.close());
  storeCheckpoint(second.manager, second.repository, [removeRow.key]);
  assert.equal(await second.manager.remove(removeRow.key, { confirmCheckpointDiscard: () => true }), true);
  assert.equal(second.repository.records.has(removeRow.key), false);
  assert.equal(second.repository.saveData.continueCheckpoint, null);
  assert.equal(second.manager.referencesFor(removeRow.key).length, 0);
});

test("normal checkpoint discard removes only its save field and continue lock", async t => {
  const row = await userPackage("normal-checkpoint-discard");
  const { manager, repository } = await managerWith([row]);
  t.after(() => manager.close());
  storeCheckpoint(manager, repository, [row.key]);
  manager.lockPackKeys("active-run", [row.key]);
  const beforeRecord = structuredClone(repository.records.get(row.key));

  await manager.discardContinueCheckpoint();
  assert.equal(repository.saveData.continueCheckpoint, null);
  assert.equal(repository.saveData.player.level, 8);
  assert.equal(repository.saveData.settings.audio, true);
  assert.ok(manager.referencesFor(row.key).includes("active-run"));
  assert.equal(manager.referencesFor(row.key).includes("continue-checkpoint"), false);
  assert.deepEqual(repository.records.get(row.key), beforeRecord);
});

test("CASE 3: cancelling the shared prompt preserves checkpoint, lock, MOD rows, and resolved set", async t => {
  const row = await userPackage("cancelled-disable");
  const { manager, repository } = await managerWith([row]);
  t.after(() => manager.close());
  storeCheckpoint(manager, repository, [row.key]);
  const beforeSnapshot = manager.snapshot();
  const beforeResolved = manager.resolved;
  const beforeRows = [...repository.records].map(([key, value]) => [key, structuredClone(value)]);
  const beforeSave = structuredClone(repository.saveData);

  const result = await manager.setEnabled(row.key, false, { confirmCheckpointDiscard: () => false });
  assert.deepEqual(result, { cancelled: true });
  assert.deepEqual(manager.snapshot(), beforeSnapshot);
  assert.equal(manager.resolved, beforeResolved);
  assert.deepEqual([...repository.records], beforeRows);
  assert.deepEqual(repository.saveData, beforeSave);
});

test("CASE 3 revalidation: replacing a checkpoint during confirmation rejects the stale approval", async t => {
  const row = await userPackage("changed-during-confirmation");
  const { manager, repository } = await managerWith([row]);
  t.after(() => manager.close());
  storeCheckpoint(manager, repository, [row.key]);

  await assert.rejects(manager.setEnabled(row.key, false, {
    confirmCheckpointDiscard: () => {
      repository.saveData = { ...repository.saveData, continueCheckpoint: { ...CHECKPOINT, floor: 9 } };
      manager.lockContinueCheckpointPackKeys([row.key]);
      return true;
    }
  }), /参照状態が変わりました/u);
  assert.equal(repository.saveData.continueCheckpoint.floor, 9);
  assert.equal(manager.records.get(row.key).enabled, true);
  assert.ok(manager.referencesFor(row.key).includes("continue-checkpoint"));
});

test("CASE 4: an active-run reference always rejects even after checkpoint approval", async t => {
  const row = await userPackage("active-run-only");
  const { manager, repository } = await managerWith([row]);
  t.after(() => manager.close());
  manager.lockPackKeys("active-run", [row.key]);
  let prompted = false;
  await assert.rejects(
    manager.setEnabled(row.key, false, { confirmCheckpointDiscard: () => { prompted = true; return true; } }),
    /出撃中/u
  );
  assert.equal(prompted, false);
  assert.equal(manager.records.get(row.key).enabled, true);
  assert.deepEqual(repository.records.get(row.key).bytes, row.bytes);
});

test("CASE 5: active-run takes priority over a simultaneous continue-checkpoint lock", async t => {
  const row = await userPackage("active-and-checkpoint");
  const { manager, repository } = await managerWith([row]);
  t.after(() => manager.close());
  storeCheckpoint(manager, repository, [row.key]);
  manager.lockPackKeys("active-run", [row.key]);
  let prompted = false;
  await assert.rejects(
    manager.remove(row.key, { confirmCheckpointDiscard: () => { prompted = true; return true; } }),
    /出撃中/u
  );
  assert.equal(prompted, false);
  assert.deepEqual(repository.saveData.continueCheckpoint, CHECKPOINT);
  assert.ok(manager.referencesFor(row.key).includes("continue-checkpoint"));
});

test("CASE 6: MOD management rejects unknown references while their owner can release them", async t => {
  const row = await userPackage("unknown-reference");
  const { manager, repository } = await managerWith([row]);
  t.after(() => manager.close());
  manager.lockPackKeys("future-owner-v2", [row.key]);
  let prompted = false;
  await assert.rejects(
    manager.remove(row.key, { confirmCheckpointDiscard: () => { prompted = true; return true; } }),
    /用途不明/u
  );
  assert.equal(prompted, false);
  assert.equal(manager.unlock("future-owner-v2"), false);
  assert.ok(manager.referencesFor(row.key).includes("future-owner-v2"));
  assert.ok(repository.records.has(row.key));

  assert.equal(manager.releaseReferenceLock("future-owner-v2"), true);
  assert.deepEqual(manager.referencesFor(row.key), []);
  assert.equal(await manager.remove(row.key), true);
  assert.equal(repository.records.has(row.key), false);
});

test("CASE 7: enabled dependents block deletion before checkpoint confirmation", async t => {
  const foundation = await userPackage("checkpoint-foundation", {
    additions: {
      exports: { generator: ["caves"] },
      generators: [{ id: "caves", kind: "cave", class: "classic", space: { mode: "fixed", width: 31, height: 31 } }]
    }
  });
  const consumer = await userPackage("checkpoint-consumer", {
    additions: { imports: [{ pack: foundation.id, version: "1.0.0", required: true, allow: ["generator:caves"] }] }
  });
  const { manager, repository } = await managerWith([foundation, consumer]);
  t.after(() => manager.close());
  storeCheckpoint(manager, repository, [foundation.key, consumer.key]);
  let prompted = false;
  await assert.rejects(
    manager.remove(foundation.key, { confirmCheckpointDiscard: () => { prompted = true; return true; } }),
    /依存中/u
  );
  assert.equal(prompted, false);
  assert.deepEqual(repository.saveData.continueCheckpoint, CHECKPOINT);
  assert.ok(repository.records.has(foundation.key));
});

test("CASE 8: approving a bundled switch preserves the old user archive in history", async t => {
  const { user, bundled } = await checkpointSwitchFixture("checkpoint-bundled-switch");
  const { manager, repository } = await managerWith([user], { bundled });
  t.after(() => manager.close());
  storeCheckpoint(manager, repository, [user.key]);

  const snapshot = await manager.useBundledCounterpart(user.key, { confirmCheckpointDiscard: () => true });
  const active = snapshot.packages.find(pack => pack.key === user.key);
  const history = snapshot.quarantinedCopies.find(copy => copy.packKey === user.key);
  assert.equal(active.source, "bundled");
  assert.equal(active.enabled, true);
  assert.equal(repository.saveData.continueCheckpoint, null);
  assert.ok(history);
  assert.deepEqual(Buffer.from(repository.records.get(history.key).bytes), Buffer.from(user.bytes));
});

test("CASE 9: after switch and restart, the checkpoint stays absent and bundled selection persists", async t => {
  const { user, bundled } = await checkpointSwitchFixture("checkpoint-restart-switch");
  const { manager, repository } = await managerWith([user], { bundled });
  storeCheckpoint(manager, repository, [user.key]);
  await manager.useBundledCounterpart(user.key, { confirmCheckpointDiscard: () => true });
  manager.close();

  const restarted = new Mod3PackageManager(repository, { worldSeed: 7 });
  t.after(() => restarted.close());
  const snapshot = await restarted.initialize({ bundled });
  assert.equal(repository.saveData.continueCheckpoint, null);
  assert.equal(snapshot.packages.find(pack => pack.key === user.key).source, "bundled");
  assert.ok(snapshot.activePackKeys.includes(user.key));
  assert.equal(snapshot.quarantinedCopies.find(copy => copy.packKey === user.key).integrity, user.integrity);
});

test("CASE 10a: IndexedDB write failure preserves the old checkpoint, lock, user row, and resolved set", async t => {
  class FailingCommitRepository extends MemoryMod3Repository {
    async commitMutation() {
      throw new Error("simulated IndexedDB quota failure");
    }
  }
  const row = await userPackage("checkpoint-write-failure");
  const repository = new FailingCommitRepository([row]);
  const { manager } = await managerWith([], { repository });
  t.after(() => manager.close());
  storeCheckpoint(manager, repository, [row.key]);
  const previousResolved = manager.resolved;
  const previousSnapshot = manager.snapshot();

  await assert.rejects(
    manager.setEnabled(row.key, false, { confirmCheckpointDiscard: () => true }),
    /quota failure/u
  );
  assert.equal(repository.saveData.continueCheckpoint.floor, CHECKPOINT.floor);
  assert.ok(manager.referencesFor(row.key).includes("continue-checkpoint"));
  assert.equal(manager.records.get(row.key).enabled, true);
  assert.equal(manager.resolved, previousResolved);
  assert.deepEqual(manager.snapshot(), previousSnapshot);
  assert.deepEqual(Buffer.from(repository.records.get(row.key).bytes), Buffer.from(row.bytes));
  await assert.rejects(manager.discardContinueCheckpoint(), /quota failure/u);
  assert.equal(repository.saveData.continueCheckpoint.floor, CHECKPOINT.floor);
  assert.ok(manager.referencesFor(row.key).includes("continue-checkpoint"));
});

test("CASE 10b: dependency-resolution failure happens before asking to discard", async t => {
  const foundation = await userPackage("resolve-foundation", {
    additions: {
      exports: { generator: ["caves"] },
      generators: [{ id: "caves", kind: "cave", class: "classic", space: { mode: "fixed", width: 31, height: 31 } }]
    }
  });
  const consumer = await userPackage("resolve-consumer", {
    additions: { imports: [{ pack: foundation.id, version: "1.0.0", required: true, allow: ["generator:caves"] }] }
  });
  const { manager, repository } = await managerWith([foundation, consumer]);
  t.after(() => manager.close());
  storeCheckpoint(manager, repository, [foundation.key, consumer.key]);
  let prompted = false;
  await assert.rejects(
    manager.setEnabled(foundation.key, false, { confirmCheckpointDiscard: () => { prompted = true; return true; } }),
    /必須依存/u
  );
  assert.equal(prompted, false);
  assert.deepEqual(repository.saveData.continueCheckpoint, CHECKPOINT);
  assert.equal(manager.records.get(foundation.key).enabled, true);
});

test("CASE 10c: bundled-load failure leaves the user package and checkpoint untouched", async t => {
  const { user, bundled } = await checkpointSwitchFixture("checkpoint-bundle-failure");
  const { manager, repository } = await managerWith([user], { bundled });
  t.after(() => manager.close());
  storeCheckpoint(manager, repository, [user.key]);
  manager.bundledSource.openArchive = async () => { throw new Error("fixture resource missing"); };
  let prompted = false;
  await assert.rejects(
    manager.useBundledCounterpart(user.key, { confirmCheckpointDiscard: () => { prompted = true; return true; } }),
    /検証できない/u
  );
  assert.equal(prompted, false);
  assert.deepEqual(repository.saveData.continueCheckpoint, CHECKPOINT);
  assert.equal(manager.records.get(user.key).source, "user");
  assert.deepEqual(Buffer.from(repository.records.get(user.key).bytes), Buffer.from(user.bytes));
});

test("CASE 11: enabling a new version preflights the locked prior version it will disable", async t => {
  const oldVersion = await userPackage("implicit-disable-version", { version: "1.0.0" });
  const newVersion = await userPackage("implicit-disable-version", { version: "2.0.0" });
  newVersion.enabled = false;
  const { manager, repository } = await managerWith([oldVersion, newVersion]);
  t.after(() => manager.close());
  storeCheckpoint(manager, repository, [oldVersion.key]);

  const snapshot = await manager.setEnabled(newVersion.key, true, { confirmCheckpointDiscard: () => true });
  assert.equal(snapshot.packages.find(pack => pack.key === newVersion.key).enabled, true);
  assert.equal(snapshot.packages.find(pack => pack.key === oldVersion.key).enabled, false);
  assert.equal(repository.saveData.continueCheckpoint, null);
  assert.equal(manager.referencesFor(oldVersion.key).length, 0);
});

test("CASE 12: failed MOD actions leave Preview invalidation after, never before, persistence", async () => {
  const source = await readFile(new URL("../src/main.js", import.meta.url), "utf8");
  const cases = [
    ["toggleSelectedMod3", "switchSelectedMod3ToBundled"],
    ["switchSelectedMod3ToBundled", "removeSelectedMod3"],
    ["removeSelectedMod3", "previewSelectedMod3"]
  ];
  for (const [name, nextName] of cases) {
    const start = source.indexOf(`async function ${name}(`);
    const end = source.indexOf(`async function ${nextName}(`, start + 1);
    assert.ok(start >= 0 && end > start, `${name} is present`);
    const body = source.slice(start, end);
    const persistedMutation = body.indexOf("await enqueueMod3Management(");
    assert.ok(persistedMutation >= 0, `${name} uses the shared persisted mutation`);
    assert.doesNotMatch(body, /beginMod3RuntimeChange\(\)/u);

  }
  const managerSource = await readFile(new URL("../src/mods3/package-store.js", import.meta.url), "utf8");
  assert.match(source, /async stageRuntime\(plan\)[\s\S]*?return \(\) => \{\s+beginMod3RuntimeChange\(\)/u);
  assert.match(managerSource, /await this\.persistManagementMutation\(plan,[\s\S]*?staged\?\.\(\)/u);
  const checkpointActions = view => playerMenuRows("freeplay", view)
    .filter(row => ["continue", "discard-continue"].includes(row.id));
  assert.deepEqual(checkpointActions({}), []);
  assert.deepEqual(checkpointActions({ checkpoint: "A世界 1F" }).map(row => [row.id, row.label]), [
    ["continue", "A世界 1F"], ["discard-continue", "チェックポイントを破棄"]
  ]);
  assert.match(source, /if \(id === "discard-continue"\) return discardContinueCheckpointFromTitle\(\)/u);
  assert.match(source, /discardContinueCheckpoint\(\{ confirm = false \} = \{\}\)/u);
  assert.match(source, /discardContinueCheckpoint[\s\S]*?await discardAdventureSaves\("continue", \{ confirm \}\)/u);
  assert.match(source, /await commitSaveDiscard\(repository, plan, \{ validateCommit \}\);\s+state\.persistence\.basisOrdinal = ordinal;\s+try \{ applyDiscardedSave\(plan.save\);/u);
  assert.match(source, /onCheckpointDiscarded\(ordinal\) \{\s+state\.continueCheckpoint = null;/u);
  assert.match(source, /clearContinueCheckpoint\(\) \{\s+discardContinueCheckpoint\(\)\.catch/u);
  assert.match(source, /return null;\s+\},\s+getRunStats/u, "the debug API keeps its synchronous null return contract");
});

test("CASE 13: frontend-fetch and Tauri resource transports share checkpoint lock decisions", async t => {
  const id = "shared-lock-transport";
  const user = await userPackage(id, { name: "Old transport fork" });
  const fixture = await bundledPackFixture({
    name: `${id}-official`,
    entries: [["manifest.json", minimalManifest({ id, name: "Official transport pack", version: "1.0.0" })]]
  });
  const index = { schemaVersion: 1, packs: [fixture.indexEntry] };
  const resources = new Map();
  for (const [name, bytes] of fixture.files) resources.set(`${fixture.resourceRoot}/${name}`, bytes);
  resources.set(`${fixture.resourceRoot}/mod3-package.json`, new TextEncoder().encode(JSON.stringify(fixture.catalog)));

  const fetchReader = createBundledResourceReader({
    fetchImpl: async relativePath => {
      const bytes = resources.get(String(relativePath));
      return bytes
        ? { ok: true, arrayBuffer: async () => bytes.slice().buffer }
        : { ok: false, status: 404 };
    }
  });
  const tauriReader = createTauriBundledResourceReader({
    invoke: async (_command, { path }) => {
      const bytes = resources.get(String(path));
      if (!bytes) throw new Error(`missing resource: ${path}`);
      return bytes.slice().buffer;
    }
  });

  for (const [transport, readFile] of [["frontend-fetch", fetchReader], ["tauri-resource", tauriReader]]) {
    const repository = new MemoryMod3Repository([user]);
    const manager = new Mod3PackageManager(repository, { worldSeed: 7 });
    t.after(() => manager.close());
    await manager.initialize({ bundled: { index, openArchive: entry => openBundledResourceArchive(entry, { readFile }) } });
    storeCheckpoint(manager, repository, [user.key]);
    const snapshot = await manager.useBundledCounterpart(user.key, { confirmCheckpointDiscard: () => true });
    assert.equal(snapshot.packages.find(pack => pack.key === user.key).source, "bundled", transport);
    assert.equal(repository.saveData.continueCheckpoint, null, transport);
    assert.equal(manager.referencesFor(user.key).length, 0, transport);
  }
});

class FakeRequest {
  constructor(action) {
    this.result = undefined;
    this.error = null;
    this.onsuccess = null;
    this.onerror = null;
    this.action = action;
  }
}

class FakeTransaction {
  constructor(database, storeNames) {
    this.database = database;
    this.storeNames = [...storeNames];
    this.stores = new Map(storeNames.map(name => [name, new Map(database.stores.get(name))]));
    this.pending = 0;
    this.finished = false;
    this.completionScheduled = false;
    this.error = null;
    this.oncomplete = null;
    this.onerror = null;
    this.onabort = null;
  }

  objectStore(name) {
    const transaction = this;
    const store = this.stores.get(name);
    if (!store) throw new Error(`store not in transaction: ${name}`);
    return {
      get(key) { return transaction.request(() => store.get(key)); },
      put(value, key = value.key) { return transaction.request(() => { store.set(key, structuredClone(value)); return key; }); },
      delete(key) { return transaction.request(() => { store.delete(key); return undefined; }); }
    };
  }

  request(action) {
    const request = new FakeRequest(action);
    this.pending++;
    queueMicrotask(() => {
      if (this.finished) return;
      try {
        if (this.database.failNextRequest) {
          const error = this.database.failNextRequest;
          this.database.failNextRequest = null;
          throw error;
        }
        request.result = action();
        request.onsuccess?.();
      } catch (error) {
        request.error = error;
        request.onerror?.();
        this.abort(error);
      } finally {
        this.pending--;
        this.scheduleCompletion();
      }
    });
    return request;
  }

  scheduleCompletion() {
    if (this.finished || this.pending || this.completionScheduled) return;
    this.completionScheduled = true;
    queueMicrotask(() => {
      this.completionScheduled = false;
      if (this.finished || this.pending) return;
      for (const [name, values] of this.stores) this.database.stores.set(name, values);
      this.finished = true;
      this.oncomplete?.();
    });
  }

  abort(error = new Error("transaction aborted")) {
    if (this.finished) return;
    this.finished = true;
    this.error = error;
    this.onerror?.();
    this.onabort?.();
  }
}

class FakeDatabase {
  constructor() {
    this.stores = new Map([
      ["data", new Map()],
      ["mod3Packages", new Map()]
    ]);
    this.transactions = [];
    this.failNextRequest = null;
  }

  transaction(storeNames) {
    const names = Array.isArray(storeNames) ? storeNames : [storeNames];
    const transaction = new FakeTransaction(this, names);
    this.transactions.push(transaction);
    return transaction;
  }
}

test("checkpoint and MOD rows commit in one two-store IndexedDB transaction, or both roll back", async () => {
  const database = new FakeDatabase();
  database.stores.get("data").set("save", { player: { level: 14 }, settings: { keep: true }, continueCheckpoint: CHECKPOINT });
  database.stores.get("mod3Packages").set("old@1.0.0", { key: "old@1.0.0", enabled: true });
  const repository = new IndexedDbMod3Repository({ indexedDb: {} });
  repository.database = database;

  await repository.commitMutation({
    putRecords: [{ key: "new@1.0.0", source: "bundled", enabled: true }],
    deleteKeys: ["old@1.0.0"],
    clearContinueCheckpoint: true
  });
  assert.deepEqual(database.transactions[0].storeNames.sort(), ["data", "mod3Packages"]);
  assert.equal(database.stores.get("data").get("save").continueCheckpoint, null);
  assert.equal(database.stores.get("data").get("save").player.level, 14);
  assert.equal(database.stores.get("data").get("save").settings.keep, true);
  assert.equal(database.stores.get("mod3Packages").has("old@1.0.0"), false);
  assert.equal(database.stores.get("mod3Packages").get("new@1.0.0").enabled, true);

  const failureDb = new FakeDatabase();
  failureDb.stores.get("data").set("save", { player: { level: 7 }, continueCheckpoint: CHECKPOINT });
  failureDb.stores.get("mod3Packages").set("old@1.0.0", { key: "old@1.0.0", enabled: true });
  failureDb.failNextRequest = new Error("simulated IndexedDB write failure");
  const failingRepository = new IndexedDbMod3Repository({ indexedDb: {} });
  failingRepository.database = failureDb;
  await assert.rejects(failingRepository.commitMutation({
    putRecords: [{ key: "new@1.0.0", enabled: true }],
    deleteKeys: ["old@1.0.0"],
    clearContinueCheckpoint: true
  }), /write failure/u);
  assert.deepEqual(failureDb.stores.get("data").get("save").continueCheckpoint, CHECKPOINT);
  assert.equal(failureDb.stores.get("mod3Packages").has("old@1.0.0"), true);
  assert.equal(failureDb.stores.get("mod3Packages").has("new@1.0.0"), false);
});

function distributionEntry(row, fetchFile = async () => rowFile(row), prerequisites = []) {
  return { id: row.id, version: row.version, key: row.key, source: "mme", integrity: row.integrity, prerequisites, fetchFile };
}

function rowFile(row) {
  return { name: row.filename, size: row.bytes.byteLength, arrayBuffer: async () => row.bytes };
}

test("bulk acquisition and persistence errors preserve the complete prior configuration", async t => {
  const foundation = await userPackage("bulk-foundation");
  const consumer = await userPackage("bulk-consumer", { additions: { imports: [{ pack: foundation.id, version: "^1.0.0" }] } });
  const manual = await userPackage("manual-retained");
  const repository = new MemoryMod3Repository([manual]);
  const manager = new Mod3PackageManager(repository);
  t.after(() => manager.close());
  await manager.initialize({ profile: null });
  const before = manager.resolved;
  const acquired = [];
  let rejectDownload = true;
  const distribution = new Map([
    [consumer.id, distributionEntry(consumer, async () => {
      acquired.push(consumer.id);
      if (rejectDownload) throw new Error("download interrupted");
      return rowFile(consumer);
    }, [foundation.id])],
    [foundation.id, distributionEntry(foundation, async () => {
      acquired.push(foundation.id);
      return rowFile(foundation);
    })]
  ]);
  await assert.rejects(manager.configure("all", { distribution }), /download interrupted/u);
  assert.deepEqual(acquired, [foundation.id, consumer.id]);
  assert.equal(manager.resolved, before);
  assert.deepEqual((await repository.list()).map(row => row.key), [manual.key]);
  rejectDownload = false;
  const commit = repository.commitMutation.bind(repository);
  repository.commitMutation = async () => { throw new Error("quota injected"); };
  await assert.rejects(manager.configure("all", { distribution }), /quota injected/u);
  assert.equal(manager.resolved, before);
  assert.equal(manager.profile.revision, 0);
  repository.commitMutation = commit;
  await manager.configure("all", { distribution });
  assert.deepEqual(manager.snapshot().activePackKeys, [foundation.key, consumer.key, manual.key]);
  const revision = manager.profile.revision;
  const requests = acquired.length;
  await manager.configure("all", { distribution });
  assert.equal(manager.profile.revision, revision);
  assert.equal(acquired.length, requests);
});

test("update respects disabled IDs, same-version replacement protects other saves, and vanilla survives new defaults", async t => {
  const previous = await userPackage("bulk-enabled");
  const newEdition = await userPackage(previous.id, { name: "new execution content" });
  const disabled = await userPackage("bulk-disabled");
  disabled.enabled = false;
  const repository = new MemoryMod3Repository([previous, disabled]);
  const manager = new Mod3PackageManager(repository);
  t.after(() => manager.close());
  await manager.initialize({ profile: null });
  manager.lockSavedPackKeys("mme-checkpoint", [previous.key]);
  await assert.rejects(manager.install(rowFile(newEdition)), /MME単体/u);
  manager.releaseReferenceLock("mme-checkpoint");
  const distribution = new Map([previous, disabled].map(row => [row.id, distributionEntry(row.id === previous.id ? newEdition : row)]));
  const current = await effectiveModConfiguration(manager.resolved, []);
  await manager.configure("update", { distribution });
  const updated = await effectiveModConfiguration(manager.resolved, []);
  assert.equal(compareModConfiguration(current, updated), "changed");
  assert.deepEqual(manager.snapshot().activePackKeys, [previous.key]);
  assert.equal(manager.records.get(disabled.key).enabled, false);
  assert.ok(manager.snapshot().quarantinedCopies.some(row => row.packKey === previous.key));
  await manager.configure("vanilla");
  const freshBundle = await bundledPackFixture({
    name: "new-default", entries: [["manifest.json", minimalManifest({ id: "new-default", name: "New", version: "1.0.0" })]]
  });
  await manager.initialize({ profile: repository.profile,
    bundled: { index: { packs: [freshBundle.indexEntry] }, openArchive: entry => freshBundle.openArchive(entry) } });
  assert.equal(manager.profile.pendingStartup, null);
  assert.equal(manager.profile.v2Enabled, false);
  assert.deepEqual(manager.snapshot().activePackKeys, []);
  assert.equal(manager.configurationAvailable(), true);
  assert.ok(manager.records.has(previous.key));
});

test("a requested package that fails during boot remains requested and is recoverable by vanilla", async t => {
  const previous = await userPackage("bulk-boot-fault");
  previous.bytes = new ArrayBuffer(12);
  const repository = new MemoryMod3Repository([previous]);
  const manager = new Mod3PackageManager(repository);
  t.after(() => manager.close());
  await manager.initialize({ profile: null });
  assert.equal(manager.configurationAvailable(), false);
  assert.equal((await repository.list())[0].enabled, true);
  await manager.configure("vanilla");
  assert.equal(manager.configurationAvailable(), true);
  assert.equal((await repository.list())[0].enabled, false);
});

test("old and invalid profiles cannot authorize a startup change", () => {
  const approved = { version: 1, revision: 5, action: "vanilla", status: "approved" };
  for (const pendingStartup of [undefined, [], { ...approved, version: 2 }, { ...approved, revision: 4 },
    { ...approved, status: "completed" }, { ...approved, status: "cancelled" },
    { ...approved, status: "failed" }, { ...approved, action: "update" }]) {
    assert.deepEqual(normalizeModProfile({ revision: 5, startup: "vanilla", v2Enabled: false, pendingStartup }),
      { revision: 5, v2Enabled: false, pendingStartup: null });
  }
  assert.deepEqual(normalizeModProfile({ revision: 5, pendingStartup: approved }),
    { revision: 5, v2Enabled: true, pendingStartup: approved });
});

test("a claimed startup request is single-use and cannot discard a protected save", async t => {
  const row = await userPackage("startup-request");
  const repository = new MemoryMod3Repository([row]);
  const manager = new Mod3PackageManager(repository);
  const otherTab = new Mod3PackageManager(repository);
  t.after(() => { manager.close(); otherTab.close(); });
  await manager.initialize({ profile: null });
  storeCheckpoint(manager, repository, [row.key]);
  const originalSave = structuredClone(repository.saveData);
  await manager.configure("settings", { startupAction: "vanilla" });
  const approved = manager.profile.pendingStartup;
  await otherTab.initialize({ profile: repository.profile });
  await manager.configure("settings", { startupRequest: approved });
  const claimed = manager.profile.pendingStartup;
  assert.equal(claimed.status, "review");
  await assert.rejects(otherTab.configure("settings", { startupRequest: otherTab.profile.pendingStartup }), /別の画面/u);
  await assert.rejects(manager.configure("settings", { startupRequest: approved }), /予約が変更/u);
  await assert.rejects(manager.configure("vanilla", { startupRequest: claimed }), /保存.*確認/u);
  assert.deepEqual(repository.saveData, originalSave);
  assert.equal(repository.profile.pendingStartup.status, "review");
  assert.deepEqual(manager.snapshot().activePackKeys, [row.key]);
  await manager.initialize({ profile: repository.profile });
  await assert.rejects(manager.configure("settings", { startupRequest: manager.profile.pendingStartup }), /予約が変更/u);
  await manager.configure("settings", { startupAction: null });
  assert.equal(repository.profile.pendingStartup, null);
  assert.deepEqual(repository.saveData, originalSave);
});

test("bundled metadata repair preserves and rebinds the approved startup request atomically", async t => {
  const bundled = await bundledPackFixture({ name: "startup-repair",
    entries: [["manifest.json", minimalManifest({ id: "startup-repair" })]] });
  const repository = new MemoryMod3Repository([{ key: bundled.key, id: bundled.id, version: bundled.version,
    source: "bundled", enabled: true, integrity: bundled.integrity.toUpperCase() }]);
  repository.profile = { revision: 4, v2Enabled: true,
    pendingStartup: { version: 1, revision: 4, action: "vanilla", status: "approved" } };
  const manager = new Mod3PackageManager(repository);
  t.after(() => manager.close());
  const options = { bundled: { index: { packs: [bundled.indexEntry] }, openArchive: bundled.openArchive } };
  await manager.initialize({ ...options, profile: repository.profile });
  assert.deepEqual(manager.snapshot().activePackKeys, [bundled.key]);
  assert.equal(repository.profile.revision, 5);
  assert.equal(repository.profile.pendingStartup.revision, 5);
  assert.equal((await repository.list())[0].integrity, bundled.integrity);
  // An interruption after metadata repair leaves the original approval valid.
  await manager.initialize({ ...options, profile: repository.profile });
  assert.equal(manager.profile.pendingStartup.status, "approved");
  const { pendingStartup } = await manager.configure("settings", { startupRequest: manager.profile.pendingStartup });
  assert.equal(pendingStartup.status, "review");
  await manager.configure("vanilla", { startupRequest: pendingStartup });
  assert.equal(repository.profile.pendingStartup, null);
  assert.deepEqual(manager.snapshot().activePackKeys, []);
});

test("successful startup commits and no-op bulk installs consume their request", async t => {
  const row = await userPackage("startup-all");
  const repository = new MemoryMod3Repository([row]);
  const manager = new Mod3PackageManager(repository);
  t.after(() => manager.close());
  await manager.initialize({ profile: null });
  await manager.configure("settings", { startupAction: "all" });
  await manager.configure("settings", { startupRequest: manager.profile.pendingStartup });
  const distribution = new Map([[row.id, distributionEntry(row)]]);
  await manager.configure("all", { distribution, startupRequest: manager.profile.pendingStartup });
  assert.equal(repository.profile.pendingStartup, null);
  assert.deepEqual(manager.snapshot().activePackKeys, [row.key]);
  await manager.configure("settings", { startupAction: "vanilla" });
  await manager.configure("settings", { startupRequest: manager.profile.pendingStartup });
  await manager.configure("vanilla", { startupRequest: manager.profile.pendingStartup });
  assert.equal(repository.profile.pendingStartup, null);
  assert.equal(repository.profile.v2Enabled, false);
  assert.deepEqual(manager.snapshot().activePackKeys, []);
  await manager.setEnabled(row.key, true);
  await manager.initialize({ profile: repository.profile });
  assert.deepEqual(manager.snapshot().activePackKeys, [row.key]);
});

test("the distribution adapter coalesces matching source archives and rejects a mixed generation", async () => {
  const row = await userPackage("catalog-overlap");
  const restoreOnly = await userPackage("catalog-archived");
  const remote = await userPackage("catalog-mme");
  const catalog = { schemaVersion: "mme-browser-distribution-v1", runtimeBuildId: "build", packages: [row, remote].map(pack => ({
    ...pack, path: pack.filename, sha256: pack.integrity, bytes: pack.bytes.byteLength, dependencies: []
  })) };
  const options = {
    bundled: [{ ...row, dependencies: [] }, { ...restoreOnly, dependencies: [], restoreOnly: true }],
    provenance: { serverRuntimeBuildId: "build", runtimeBuildId: "build" },
    fetchImpl: async () => ({ ok: true, json: async () => catalog })
  };
  const distribution = await readModDistribution(options);
  assert.deepEqual([...distribution.keys()], [row.id, remote.id]);
  assert.equal(distribution.get(row.id).source, "bundled");
  assert.equal(distribution.get(remote.id).source, "mme");
  assert.deepEqual([...await readModDistribution({ ...options, tauri: true })].map(([id]) => id), [row.id]);
  catalog.runtimeBuildId = "surprise";
  await assert.rejects(readModDistribution(options), /世代/u);
});

test("content comparison disregards archive layout, source and catalog metadata", async () => {
  const items = new Map([
    ["manifest.json", new TextEncoder().encode("{}")],
    ["assets/example.png", new Uint8Array([1, 2, 3])]
  ]);
  const archive = order => ({ list: () => order.map(name => ({ name })), read: async name => items.get(name) });
  const content = await archiveContentIdentity(archive([...items.keys()]));
  assert.equal(await archiveContentIdentity(archive([...items.keys()].reverse())), content);
  const row = { api: 3, id: "content-identity", version: "1.0.0", content };
  const current = { version: 1, packs: [row] };
  assert.equal(compareModConfiguration({ version: 1, packs: [{ ...row, source: "user", installedAt: 100 }], buildId: "old" }, current), "unchanged");
  assert.equal(compareModConfiguration(undefined, current), "unknown");
  assert.equal(compareModConfiguration(undefined, current, []), "changed");
  assert.equal(compareModConfiguration({ version: 1, packs: [{ ...row, version: "1.1.0" }] }, current), "changed");
  items.set("assets/example.png", new Uint8Array([1, 2, 4]));
  const different = await archiveContentIdentity(archive([...items.keys()]));
  assert.equal(compareModConfiguration({ version: 1, packs: [{ ...row, content: different }] }, current), "changed");
});

test("retained packages can reopen released media after vanilla and re-enabling", async t => {
  const file = storedZip([
    ["manifest.json", minimalManifest({ id: "retained-media", version: "1.0.0" })],
    ["assets/fixture.wav", new Uint8Array([82, 73, 70, 70, 0, 0, 0, 0, 87, 65, 86, 69])]
  ], "retained-media.yuactionmod");
  const manager = new Mod3PackageManager(new MemoryMod3Repository());
  t.after(() => manager.close());
  await manager.initialize({ profile: null });
  const { pack } = await manager.install(file);
  const existing = await pack.assetRegistry.url("assets/fixture.wav");
  await manager.configure("vanilla");
  assert.equal(pack.assetRegistry.objectUrls.size, 0);
  await manager.setEnabled(pack.key, true);
  assert.notEqual(await pack.assetRegistry.url("assets/fixture.wav"), existing);
});

test("failed Runtime publication retains committed MOD and checkpoint data and blocks further changes", async t => {
  const row = await userPackage("publication-fault");
  const repository = new MemoryMod3Repository([row]);
  const manager = new Mod3PackageManager(repository);
  t.after(() => manager.close());
  await manager.initialize({ profile: null });
  storeCheckpoint(manager, repository, [row.key]);
  let discarded = false;
  const publicationError = new Error("injected publication fault");
  await assert.rejects(manager.configure("vanilla", {
    confirmPlan(_plan, _refs, discard) {
      assert.equal(discard.entries[0].kind, "normal");
      return true;
    },
    onCheckpointDiscarded() { discarded = true; },
    stageRuntime: () => () => { throw publicationError; }
  }), { code: "E_MOD_RUNTIME_PUBLICATION", cause: publicationError });
  assert.equal(discarded, true);
  assert.equal(repository.saveData.continueCheckpoint, null);
  assert.equal((await repository.list())[0].enabled, false);
  assert.equal(repository.profile.pendingStartup, null);
  assert.equal(repository.profile.v2Enabled, false);
  assert.equal(manager.configurationAvailable(), false);
  await assert.rejects(manager.setEnabled(row.key, true), { code: "E_MOD_RUNTIME_PUBLICATION" });
  const restarted = new Mod3PackageManager(repository);
  t.after(() => restarted.close());
  await restarted.initialize({ profile: repository.profile });
  assert.deepEqual(restarted.snapshot().activePackKeys, []);
  assert.equal(restarted.configurationAvailable(), true);
});
