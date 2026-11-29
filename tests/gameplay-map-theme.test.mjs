import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import test from "node:test";
import { findNearestFloor } from "../src/generator.js";
import { buildLegacyVisualRenderPlan } from "../src/legacy-visuals.js";
import { resolveGameplayMapTheme } from "../src/gameplay-map-theme.js";
import { gameplayResultToMod3SceneContext, prepareGameplayVisualScene } from "../src/mods3/gameplay-scene-binding.js";
import { registerVisualTheme } from "../src/visuals.js";
import { createMapFragment, setFragmentCollision } from "../src/worldgen3/map-fragment.js";
import { ChunkedWorldMap, FixedWorldMap } from "../src/worldgen3/world-map.js";
import { loadGateNRuntime } from "../tools/worldgen45-gate-n-fixture.mjs";

function fixture(path) {
  return JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), "utf8"));
}

function runtimeFor(resources, { defaultVisualScene } = {}) {
  return {
    packForResource: () => ({ manifest: { defaultVisualScene } }),
    resource: (type, id) => resources[type]?.[id] ?? null
  };
}

function themeSnapshot(theme) {
  return [theme.sceneId, theme.enemyTheme.id, theme.enemyTheme.enemyFamily, theme.musicThemeId, theme.musicProfile];
}

test("MME Floor scene takes precedence over the Generator's base scene and sortie theme", () => {
  const forest = fixture("generated/mega-mega-expansion/t01/visuals/scenes.json")[0];
  const id = "mme-fixture:vs-t01-a";
  const runtime = runtimeFor({ visualScene: { [id]: forest } });
  const map = { mod3: { definition: { packId: "mme-fixture", visualScene: "base" }, visualScene: id } };
  assert.equal(prepareGameplayVisualScene(map, runtime).scene.id, forest.id);
  assert.deepEqual(themeSnapshot(resolveGameplayMapTheme(map, runtime, { fallbackTheme: "void" })),
    [id, "verdant", 1, "verdant", "VF"]);
});

test("Fantasy Realms atlas Scenes preserve their theme through Generator and fixed-map paths", () => {
  const cases = [
    ["sylvan", "generators/worlds.json", "ancient-canopy", "verdant", 1, "VF"],
    ["sylvan", "maps/fixed-maps.json", "queen-heart-garden", "verdant", 1, "VF"],
    ["deepforge", "generators/worlds.json", null, "factory", 5, "DV"]
  ];
  for (const [realm, definitions, worldId, theme, family, profile] of cases) {
    const packId = `fantasy-${realm}`;
    const root = `generated/fantasy-realms/${packId}`;
    const rows = fixture(`${root}/${definitions}`);
    const world = worldId ? rows.find(row => row.id === worldId) : rows[0];
    const sceneId = `${packId}:${world.visualScene}`;
    const scenes = fixture(`${root}/visuals/scenes.json`);
    const scene = scenes.find(row => row.id === world.visualScene);
    const runtime = runtimeFor({ visualScene: { [sceneId]: { ...scene, packId } } });
    assert.deepEqual(themeSnapshot(resolveGameplayMapTheme({ mod3: { definition: { ...world, packId } } }, runtime)),
      [sceneId, theme, family, theme, profile]);
  }
});

function geographyThemeFixture(worldMap, originX, originY) {
  const packId = "worldgen45-showcase";
  const biomeRows = fixture("mods/worldgen45-showcase/biomes/showcase.json");
  const snow = biomeRows.find(row => row.id === "snow");
  const forest = biomeRows.find(row => row.id === "forest");
  const scenes = fixture("mods/worldgen-biomes/visuals/scenes.json");
  const snowfield = fixture("mods/worldgen-biomes/generators/worlds.json").find(row => row.id === "snowfield");
  const snowSceneRef = `worldgen-biomes:${snowfield.visualScene}`;
  const forestSceneRef = forest.visualScene;
  const runtime = runtimeFor({
    biome: { [`${packId}:snow`]: { ...snow, packId }, [`${packId}:forest`]: { ...forest, packId } },
    generator: { [snow.generator]: { ...snowfield, packId: "worldgen-biomes" } },
    visualScene: {
      [snowSceneRef]: scenes.find(row => row.id === snowfield.visualScene),
      [forestSceneRef]: scenes.find(row => row.id === "forest")
    }
  });
  const definition = { packId };
  const map = {
    mod3: { definition },
    geographyBiomeCategories: [
      { index: 0, biome: `${packId}:forest` },
      { index: 2, biome: "snow" },
      { index: 3, biome: "unknown-pack:forest" }
    ],
    worldMap,
    originX,
    originY
  };
  const resolve = (x, y = 0.5) => themeSnapshot(resolveGameplayMapTheme(map, runtime, {
    fallbackTheme: "void", spawn: { x, y }
  }));
  return { map, definition, resolve, snowSceneRef, forestSceneRef };
}

function geographyBiomeFragment(bounds, biomeForCell) {
  const fragment = createMapFragment(bounds);
  for (let y = 0; y < bounds.height; y++) {
    for (let x = 0; x < bounds.width; x++) {
      const wx = bounds.x + x, wy = bounds.y + y;
      setFragmentCollision(fragment, wx, wy, 0);
      fragment.biomeMap[y * bounds.width + x] = biomeForCell(wx, wy);
    }
  }
  return fragment;
}

test("Fixed WorldGen 4.5 uses the resident biome at the spawn's world coordinates", () => {
  const fragment = geographyBiomeFragment({ x: -6, y: 18, width: 4, height: 3 }, (wx, wy) => {
    if (wy === 19 && wx === -4) return 2;
    if (wy === 19 && wx === -3) return 3;
    return 0;
  });
  const world = new FixedWorldMap(fragment, { forceBorder: false });
  const { map, definition, resolve, snowSceneRef, forestSceneRef } = geographyThemeFixture(world, -5, 19);
  assert.deepEqual(resolve(0.999), [forestSceneRef, "verdant", 1, "verdant", "VF"]);
  assert.deepEqual(resolve(1), [snowSceneRef, "coast", 3, "coast", "CI"]);
  assert.deepEqual(resolve(2), [null, "void", 7, "void", null], "unregistered Biome");
  assert.deepEqual(resolve(-2), [null, "void", 7, "void", null], "outside the fixed world");
  map.mod3.visualScene = forestSceneRef;
  assert.deepEqual(resolve(1), [forestSceneRef, "verdant", 1, "verdant", "VF"], "declared scene takes priority");
  definition.tags = ["gameplay-theme-neon"];
  assert.deepEqual(resolve(1), [forestSceneRef, "neon", 4, "neon", null], "world theme setting takes priority");
});

test("Chunked spawn theme uses the resident side of a negative chunk boundary and never generates missing terrain", () => {
  const world = new ChunkedWorldMap({
    generatorId: "chunked-geography-theme",
    chunkSize: 16,
    generator: ({ bounds }) => geographyBiomeFragment(bounds, x => x < -16 ? 0 : 2)
  });
  world.ensureChunk(-2, -1);
  world.ensureChunk(-1, -1);
  const before = world.accessStats();
  const { resolve, forestSceneRef, snowSceneRef } = geographyThemeFixture(world, -17, -9);
  assert.deepEqual(resolve(0.999), [forestSceneRef, "verdant", 1, "verdant", "VF"]);
  assert.deepEqual(resolve(1), [snowSceneRef, "coast", 3, "coast", "CI"]);
  assert.deepEqual(resolve(17), [null, "void", 7, "void", null]);
  const after = world.accessStats();
  assert.deepEqual(after.generations, before.generations);
  assert.deepEqual(after.ensure, before.ensure);
  assert.equal(after.cache.resident, before.cache.resident);
  assert.equal(after.peek.hits - before.peek.hits, 2);
  assert.equal(after.peek.misses - before.peek.misses, 1);
});

test("Real fixed and chunked WG4.5 Geography backends align the published spawn Scene and themes", async () => {
  const fixture = await loadGateNRuntime();
  try {
    const { runtime } = fixture;
    const cases = [
      ["world-01-climate-grid", 104729, "fixed"],
      ["world-17-climate-grid-chunked", 240725, "chunked"]
    ];
    for (const [id, seed, backend] of cases) {
      const generationType = { kind: "world-composition", id: `worldgen45:worldGeography:worldgen45-showcase:${id}` };
      const started = runtime.createGameplayWorld(generationType, { seed, objectiveSize: 31, mode: "combat", floor: 1 });
      assert.equal(started.geographyPlan.backendPolicy.mode, backend);
      // The Host publishes a finite gameplay crop for either Geography backend.
      const world = started.world;
      assert.ok(world instanceof FixedWorldMap);
      const bounds = world.objectiveBounds;
      assert.ok(bounds.x < 0 && bounds.y < 0);
      const grid = world.toGrid(bounds, { snapshot: world.ensureRegion(bounds) });
      const spawn = findNearestFloor(grid, bounds.width / 2, bounds.height / 2);
      const before = world.accessStats();
      const map = {
        mod3: gameplayResultToMod3SceneContext(started),
        geographyBiomeCategories: started.geographyView.biomeAssignment.value.categories,
        worldMap: world,
        originX: bounds.x,
        originY: bounds.y
      };
      assert.deepEqual(themeSnapshot(resolveGameplayMapTheme(map, runtime, { fallbackTheme: "void", spawn })),
        ["worldgen-biomes:forest", "verdant", 1, "verdant", "VF"], id);
      assert.deepEqual(world.accessStats().generations, before.generations);
    }
  } finally {
    fixture.dispose();
  }
});

test("a pack default VisualScene can distinguish worlds of the same generator kind and keeps a specific music pool", () => {
  const packId = "scene-fixture";
  const factoryId = `${packId}:factory`;
  const forestId = `${packId}:forest`;
  const runtime = runtimeFor({ visualScene: {
    [factoryId]: { id: factoryId, coreStyle: { theme: "core:scene-space-hologram" } },
    [forestId]: { id: forestId, coreStyle: { theme: "core:scene-verdant-forest" } }
  } }, { defaultVisualScene: "factory" });
  const definition = { packId, kind: "rooms" };
  assert.deepEqual(themeSnapshot(resolveGameplayMapTheme({ mod3: { definition } }, runtime)),
    [factoryId, "factory", 5, "factory", "NS"]);
  assert.deepEqual(themeSnapshot(resolveGameplayMapTheme({ mod3: { definition: { ...definition, visualScene: "forest" } } }, runtime)),
    [forestId, "verdant", 1, "verdant", "VF"]);
});

test("legacy visual quality can disable treatments with the same enemy and standard music theme", () => {
  const map = {
    type: "lava-caves",
    generatorMeta: { source: "legacy-v1", addonId: "lava_pack", legacyId: "lava-caves" }
  };
  for (const quality of ["off", "high"]) {
    map.visualPlan = buildLegacyVisualRenderPlan(map, { quality, fallbackTheme: "castle" });
    assert.deepEqual(themeSnapshot(resolveGameplayMapTheme(map, null, { fallbackTheme: "castle" })),
      [null, "desert", 2, "desert", "DV"]);
  }
  assert.deepEqual(themeSnapshot(resolveGameplayMapTheme({ type: "rooms" }, null, { fallbackTheme: "neon" })),
    ["core:scene-medieval-castle", "castle", 0, "castle", "CM"]);
  assert.deepEqual(themeSnapshot(resolveGameplayMapTheme({ type: "maze" }, null, { fallbackTheme: "coast" })),
    ["core:scene-geometry-neutral", "coast", 3, "coast", null]);
});

test("a registered MOD 2 visual profile retains its enemy family and uses the corresponding music pool", () => {
  const visualProfile = registerVisualTheme({ id: "volcanic", enemyFamily: 2 }, "theme-regression");
  assert.deepEqual(themeSnapshot(resolveGameplayMapTheme({ type: "rooms", visualProfile }, null)),
    ["core:scene-medieval-castle", visualProfile, 2, "desert", null]);
});
