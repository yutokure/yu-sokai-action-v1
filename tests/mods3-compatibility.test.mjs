import assert from "node:assert/strict";
import test from "node:test";
import { convertV2ManifestToMod3, registerLegacyGeneratorsInMod3 } from "../src/mods3/compatibility-v2.js";
import { Worldgen3Registry } from "../src/worldgen3/generator-registry.js";
import { fragmentCollision } from "../src/worldgen3/map-fragment.js";

test("MOD 2.1を内部3.0資源へ変換し、ゲームルール項目を運ばない", () => {
  const converted = convertV2ManifestToMod3({
    api: "2.1",
    id: "Moon Pack",
    name: "Moon",
    version: "2.1.9-beta",
    enemyFamily: 7,
    blocks: { blocks1: [{ chest: "more", bossFloors: [3] }] },
    generators: [{ id: "moon-cave", name: "Moon Cave", kind: "cave", visualProfile: "moon", damage: 999 }],
    visuals: { themes: [{
      id: "moon",
      name: "Moon Theme",
      enemyFamily: 6,
      palette: { glow: "#abcdef", void: "#010203" },
      floors: [{ name: "Floor", color: "#445566", pattern: "stone", hazard: true }],
      walls: [{ name: "Wall", color: "#112233", pattern: "brick" }],
      props: [{ name: "Crate", kind: "crate", damage: 10 }]
    }] }
  });
  assert.equal(converted.api, "3.0-internal");
  assert.equal(converted.id, "moon-pack");
  assert.equal(converted.version, "2.1.9");
  assert.equal(converted.generators[0].visualScene, "moon-pack:moon");
  const resources = JSON.stringify({
    generators: converted.generators,
    materialSets: converted.materialSets,
    visualScenes: converted.visualScenes,
    decorationSets: converted.decorationSets
  });
  for (const forbidden of ["enemyFamily", "damage", "hazard", "chest", "bossFloors"]) assert.equal(resources.includes(forbidden), false, forbidden);
});

test("builtin/legacy生成器を3.0 MapFragment固定・Macro Region経路へ登録する", () => {
  const registry = new Worldgen3Registry();
  const calls = [];
  const ids = registerLegacyGeneratorsInMod3(registry, {
    getCatalog: () => [{ id: "rooms", name: "Rooms", source: "builtin" }, { id: "old-cave", name: "Old Cave", source: "legacy-v1" }],
    generateMap: options => {
      calls.push(options);
      const grid = Array.from({ length: options.height }, (_, y) => Array.from({ length: options.width }, (_, x) => x === 0 || y === 0 || x === options.width - 1 || y === options.height - 1 ? 1 : 0));
      return { ...options, grid, generatorMeta: { stableKey: options.type } };
    }
  });
  assert.deepEqual(ids, ["rooms", "old-cave"]);
  const fixed = registry.generate("rooms", { bounds: { x: 0, y: 0, width: 31, height: 31 }, seed: 4 });
  assert.equal(fragmentCollision(fixed, 15, 15), 0);
  assert.equal(fragmentCollision(fixed, 0, 15), 1);
  const chunkContext = { bounds: { x: -32, y: 0, width: 32, height: 32 }, chunkX: -1, chunkY: 0, worldSeed: 77, seed: 77 };
  const first = registry.generate("old-cave", chunkContext);
  const second = registry.generate("old-cave", chunkContext);
  assert.deepEqual([...first.floorMask], [...second.floorMask]);
  assert.equal(calls.some(call => call.width === 128 && call.height === 128), true);
});
