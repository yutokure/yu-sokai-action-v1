import assert from "node:assert/strict";
import test from "node:test";
import { PNG } from "pngjs";
import { CollisionGridEditor3 } from "../src/editor3/collision-grid-editor.js";
import { exportFixedImageMod3 } from "../src/editor3/mod-exporter.js";
import { MemoryMod3Repository, Mod3PackageManager } from "../src/mods3/package-store.js";
import { Mod3Runtime } from "../src/mods3/runtime.js";
import { defaultConnectivityMinimum } from "../src/worldgen3/connectivity-validator.js";
import { storedZip, minimalManifest } from "./mod3-test-helpers.mjs";

function image(width, height) {
  const png = new PNG({ width, height });
  png.data.fill(255);
  return new Uint8Array(PNG.sync.write(png));
}

test("有効パックのgraphを名前空間化し、有限攻略圏を持つ無限WorldMapとして起動する", async () => {
  const file = storedZip([["manifest.json", minimalManifest({
    id: "city-world",
    generators: [{
      id: "streets",
      name: "Infinite Streets",
      class: "graph",
      capabilities: ["chunked"],
      space: { mode: "chunked", chunkSize: 16 },
      graph: {
        nodes: [{ id: "roads", type: "grid-city", params: { blockSize: 8, roadWidth: 3 } }],
        outputs: { floorMask: "roads" }
      }
    }]
  })]], "city-world.yuactionmod");
  const manager = new Mod3PackageManager(new MemoryMod3Repository(), { worldSeed: 37 });
  await manager.initialize();
  await manager.install(file);
  const runtime = new Mod3Runtime();
  const catalog = runtime.load(manager.resolved);
  assert.equal(catalog.some(entry => entry.id === "city-world:streets" && entry.space === "chunked"), true);
  assert.ok(runtime.gameplayGenerationCatalog().some(entry => entry.key === "generator:city-world:streets"));
  const started = runtime.createGameplayWorld({ kind: "generator", id: "city-world:streets" }, { seed: 37, objectiveSize: 31 });
  assert.equal(started.world.mode, "chunked");
  // GB-OBJ-1/2: the request (31x31) and the materialization envelope (32x32 at
  // chunkSize 16) are two labelled concepts; objectiveBounds is the deprecated
  // alias of the envelope with its value unchanged.
  assert.equal(started.world.objectiveRequest.area, 961);
  assert.equal(started.world.objectiveRequest.span, 31);
  assert.deepEqual(started.world.objectiveRequest.bounds, { x: -15, y: -15, width: 31, height: 31 });
  assert.equal(started.world.objectiveEnvelope.width, 32);
  assert.equal(started.world.objectiveEnvelope.height, 32);
  assert.equal(started.world.objectiveBounds, started.world.objectiveEnvelope);
  assert.ok(started.accessibleCells.length >= defaultConnectivityMinimum(started.world.objectiveBounds));
  assert.equal(started.acceptance.objective.domain, "objective-request");
  assert.equal(started.acceptance.objective.area, 961);
  assert.equal(started.acceptance.window.domain, "playable-window");
  assert.equal(started.acceptance.window.area, 1024);
  const coordinates = [[-1000, 0], [0, 0], [17, -35], [800, 802]];
  const before = coordinates.map(([x, y]) => started.world.collisionAt(x, y));
  started.world.clearGeneratedChunks();
  assert.deepEqual(coordinates.map(([x, y]) => started.world.collisionAt(x, y)), before);
  assert.equal(started.resolvedModSetHash, manager.snapshot().modSetHash);
  const anotherSeed = runtime.createWorld("city-world:streets", { seed: 38, objectiveSize: 31, validate: false });
  assert.notEqual(anotherSeed.resolvedModSetHash, started.resolvedModSetHash);
  assert.match(anotherSeed.resolvedModSetHash, /\.00000026$/);
  manager.close();
});

test("runtime update pending before MOD install commit restores manager and repository state", async () => {
  const file = storedZip([["manifest.json", minimalManifest({ id: "pending-runtime-pack" })]], "pending-runtime-pack.yuactionmod");
  const repository = new MemoryMod3Repository();
  const manager = new Mod3PackageManager(repository);
  await manager.initialize();
  let checks = 0;
  let updatePending = false;

  await assert.rejects(manager.install(file, {
    validateRuntime() {
      checks += 1;
      if (updatePending) throw new Error("runtime update pending");
    },
    beforeCommit() {
      updatePending = true;
    }
  }), /runtime update pending/);

  assert.equal(checks, 2);
  assert.equal(manager.snapshot().packages.length, 0);
  assert.equal(repository.records.size, 0);
  assert.equal(manager.managementOperation, false);
  manager.close();
});

test("固定画像resourceをFixedWorldMapとして起動する", async () => {
  const width = 7;
  const height = 7;
  const editor = new CollisionGridEditor3(width, height);
  editor.rectangle({ x: 1, y: 1 }, { x: 5, y: 5 }, false);
  const blob = await exportFixedImageMod3({
    id: "painted-world",
    name: "Painted World",
    author: "Test",
    width,
    height,
    pixelsPerTile: 1,
    collisionGrid: editor.grid,
    baseImage: { path: "assets/base.png", data: image(width, height) }
  });
  const file = { name: "painted.yuactionmod", size: blob.size, arrayBuffer: () => blob.arrayBuffer() };
  const manager = new Mod3PackageManager(new MemoryMod3Repository());
  await manager.initialize();
  await manager.install(file);
  const runtime = new Mod3Runtime();
  runtime.load(manager.resolved);
  assert.ok(runtime.gameplayGenerationCatalog().some(entry => entry.key === "fixed-map:painted-world:fixed-map"));
  const started = runtime.createGameplayWorld({ kind: "fixed-map", id: "painted-world:fixed-map" });
  assert.equal(started.world.mode, "fixed");
  assert.equal(started.world.collisionAt(3, 3), 0);
  assert.equal(started.world.collisionAt(0, 3), 1);
  assert.equal(started.accessibleCells.length, 25);
  manager.close();
});

test("不足する任意地形依存を明示fallbackへ置換して実行する", async () => {
  const file = storedZip([["manifest.json", minimalManifest({
    id: "fallback-world",
    imports: [{
      pack: "optional-terrain",
      version: "^1.0.0",
      required: false,
      allow: ["generator:caves"],
      fallbacks: { "generator:caves": "local-cave" }
    }],
    generators: [
      { id: "local-cave", kind: "cave", class: "classic", space: { mode: "fixed", width: 31, height: 31 } },
      { id: "world", class: "whole-map", space: { mode: "fixed", width: 31, height: 31 }, composition: { mode: "single", generator: "optional-terrain:caves" } }
    ]
  })]], "fallback-world.yuactionmod");
  const manager = new Mod3PackageManager(new MemoryMod3Repository());
  await manager.initialize();
  await manager.install(file);
  const runtime = new Mod3Runtime();
  runtime.load(manager.resolved);
  const started = runtime.createWorld("fallback-world:world", { seed: 12, objectiveSize: 31 });
  assert.equal(started.world.mode, "fixed");
  assert.ok(started.accessibleCells.length > 0);
  manager.close();
});

test("tag-query policyは依存パックがexportしたtag一致resourceだけを決定順で返す", async () => {
  const provider = storedZip([["manifest.json", minimalManifest({
    id: "tag-provider",
    exports: { generator: ["caves", "forest"] },
    generators: [
      { id: "forest", kind: "rooms", tags: ["nature"], space: { mode: "fixed", width: 31, height: 31 } },
      { id: "caves", kind: "cave", tags: ["dark", "nature"], space: { mode: "fixed", width: 31, height: 31 } }
    ]
  })]], "tag-provider.yuactionmod");
  const consumer = storedZip([["manifest.json", minimalManifest({
    id: "tag-consumer",
    usePolicy: "tag-query",
    imports: [{ pack: "tag-provider", version: "^1.0.0", required: true, allow: [] }]
  })]], "tag-consumer.yuactionmod");
  const manager = new Mod3PackageManager(new MemoryMod3Repository());
  await manager.initialize();
  await manager.install(provider);
  await manager.install(consumer);
  const runtime = new Mod3Runtime();
  runtime.load(manager.resolved);
  assert.deepEqual(runtime.queryResources("generator", { ownerPackId: "tag-consumer", tags: ["nature"] }).map(resource => resource.id), ["tag-provider:caves", "tag-provider:forest"]);
  assert.deepEqual(runtime.queryResources("generator", { ownerPackId: "tag-consumer", tags: ["dark"] }).map(resource => resource.id), ["tag-provider:caves"]);
  assert.deepEqual(runtime.queryResources("generator", { ownerPackId: "tag-consumer", tags: ["nature"], policy: "self-only" }), []);
  manager.close();
});
