import assert from "node:assert/strict";
import test from "node:test";
import { MemoryMod3Repository, Mod3PackageManager } from "../src/mods3/package-store.js";
import { minimalManifest, storedZip } from "./mod3-test-helpers.mjs";

function packFile(id, version, additions = {}) {
  return storedZip([["manifest.json", minimalManifest({ id, name: id, version, ...additions })]], `${id}-${version}.yuactionmod`);
}

function exportedCaves() {
  return {
    exports: { generator: ["caves"] },
    generators: [{ id: "caves", kind: "cave", class: "classic", space: { mode: "fixed", width: 31, height: 31 } }]
  };
}

test("同じpack IDでは一版だけを有効にし、保存後も固定集合を復元する", async () => {
  const repository = new MemoryMod3Repository();
  const manager = new Mod3PackageManager(repository, { worldSeed: 91 });
  await manager.initialize();
  await manager.install(packFile("terrain", "1.0.0"));
  await manager.install(packFile("terrain", "2.0.0"));
  let snapshot = manager.snapshot();
  assert.deepEqual(snapshot.activePackKeys, ["terrain@2.0.0"]);
  assert.equal(snapshot.packages.find(pack => pack.key === "terrain@1.0.0").enabled, false);
  const hash = snapshot.modSetHash;
  manager.close();

  const restored = new Mod3PackageManager(repository, { worldSeed: 91 });
  snapshot = await restored.initialize();
  assert.deepEqual(snapshot.activePackKeys, ["terrain@2.0.0"]);
  assert.equal(snapshot.modSetHash, hash);
  restored.close();
});

test("ユーザーMODの保存bytesとruntime ZIPを共有し、検査JSON cacheは破棄する", async () => {
  const repository = new MemoryMod3Repository();
  const manager = new Mod3PackageManager(repository);
  await manager.initialize();
  const file = packFile("shared-bytes", "1.0.0");
  const originalBytes = new Uint8Array(await file.arrayBuffer());
  const installed = await manager.install(file);
  const record = manager.records.get("shared-bytes@1.0.0");
  const source = installed.pack.archive;

  assert.equal(source.zip.data.buffer, record.bytes, "record and ZIP source share one ArrayBuffer");
  assert.equal(source.zip.data.byteOffset, 0);
  assert.equal(source.zip.data.byteLength, record.bytes.byteLength);
  assert.deepEqual(new Uint8Array(record.bytes), originalBytes, "integrity bytes are unchanged");
  assert.equal(source.cache.size, 0, "raw inspection JSON is not retained beside parsed resources");
  assert.equal((await source.readJson("manifest.json")).id, "shared-bytes", "a later JSON read still works");

  const oldSource = source;
  const integrity = installed.pack.integrity;
  manager.close();
  assert.equal(oldSource.zip.data.byteLength, 0, "disposing the loaded source releases its view");
  assert.equal(record.bytes.byteLength, originalBytes.byteLength, "the stored record remains available for reload");

  const restored = new Mod3PackageManager(repository);
  await restored.initialize();
  const reloadedRecord = restored.records.get("shared-bytes@1.0.0");
  const reloadedPack = restored.loadedPacks.get("shared-bytes@1.0.0");
  assert.notEqual(reloadedPack.archive, oldSource);
  assert.equal(reloadedPack.archive.zip.data.buffer, reloadedRecord.bytes, "reload also avoids a full archive copy");
  assert.equal(reloadedPack.integrity, integrity, "archive integrity survives dispose and reload");
  restored.close();
});

test("不足する必須依存はインストールを保持したまま無効化し、後から有効化できる", async () => {
  const manager = new Mod3PackageManager(new MemoryMod3Repository());
  await manager.initialize();
  const consumer = packFile("consumer", "1.0.0", {
    imports: [{ pack: "foundation", version: "^1.0.0", required: true, allow: ["generator:caves"] }]
  });
  const first = await manager.install(consumer);
  assert.equal(first.record.enabled, false);
  assert.match(first.record.activationError, /必須依存/);
  await manager.install(packFile("foundation", "1.1.0", exportedCaves()));
  await manager.setEnabled("consumer@1.0.0", true);
  assert.deepEqual(manager.snapshot().activePackKeys, ["foundation@1.1.0", "consumer@1.0.0"]);
  manager.close();
});

test("有効な必須依存を無効化または削除できない", async () => {
  const manager = new Mod3PackageManager(new MemoryMod3Repository());
  await manager.initialize();
  await manager.install(packFile("foundation", "1.0.0", exportedCaves()));
  await manager.install(packFile("consumer", "1.0.0", {
    imports: [{ pack: "foundation", version: "1.0.0", required: true, allow: ["generator:caves"] }]
  }));
  await assert.rejects(() => manager.setEnabled("foundation@1.0.0", false), /必須依存/);
  await assert.rejects(() => manager.remove("foundation@1.0.0"), /依存中/);
  assert.equal(await manager.remove("consumer@1.0.0"), true);
  assert.equal(await manager.remove("foundation@1.0.0"), true);
  manager.close();
});

test("出撃またはチェックポイントが固定したpack versionは削除できない", async () => {
  const manager = new Mod3PackageManager(new MemoryMod3Repository());
  await manager.initialize();
  await manager.install(packFile("locked-world", "1.0.0"));
  manager.lockResolvedSet("continue-checkpoint");
  await assert.rejects(() => manager.setEnabled("locked-world@1.0.0", false), /参照中/);
  const newer = await manager.install(packFile("locked-world", "2.0.0"));
  assert.equal(newer.record.enabled, false);
  assert.match(newer.record.activationError, /参照中/);
  await assert.rejects(() => manager.remove("locked-world@1.0.0"), /参照中/);
  assert.deepEqual(manager.snapshot().referenceLocks[0].packKeys, ["locked-world@1.0.0"]);
  manager.unlock("continue-checkpoint");
  await manager.remove("locked-world@2.0.0");
  assert.equal(await manager.remove("locked-world@1.0.0"), true);
  manager.close();
});

test("改変された保存パックを隔離し、旧2.1保存件数を失わない", async () => {
  class LegacyMemoryRepository extends MemoryMod3Repository {
    async legacyV2Records() {
      return [{ name: "old.yuactionmod", bytes: new ArrayBuffer(1) }];
    }
  }
  const repository = new LegacyMemoryRepository();
  const manager = new Mod3PackageManager(repository);
  await manager.initialize();
  await manager.install(packFile("safe", "1.0.0"));
  manager.close();
  const record = repository.records.get("safe@1.0.0");
  const bytes = new Uint8Array(record.bytes.slice(0));
  bytes[0] ^= 0xff;
  record.bytes = bytes.buffer;
  repository.records.set(record.key, record);

  const restored = new Mod3PackageManager(repository);
  const snapshot = await restored.initialize();
  assert.equal(snapshot.legacyV2Count, 1);
  assert.equal(snapshot.activePackKeys.length, 0);
  assert.match(snapshot.packages[0].quarantinedReason, /ZIP|整合性/);
  restored.close();
});
