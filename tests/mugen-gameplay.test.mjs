import assert from "node:assert/strict";
import test from "node:test";
import { createRng, reachableCells } from "../src/generator.js";
import { beginCurrentHybrid, validateCurrentHybridSave } from "../src/mme-current-hybrid.js";
import { CURRENT_POOL_SELECTOR_VERSION, LEGACY_POOL_SELECTOR_VERSION } from "../src/mme-current-pool.js";
import { MME_HYBRID_SCHEMA, commitHybridFloor } from "../src/mme-hybrid.js";
import { Mod3Runtime } from "../src/mods3/runtime.js";
import { generateCompatibleMap } from "../src/mods.js";
import { mugenFloorDisplay } from "../src/mugen-adventure.js";
import { MUGEN_GAMEPLAY_VERSION, mugenFloorGameplay } from "../src/mugen-gameplay.js";
import { createRunLineage } from "../src/run-lineage.js";
import { planSpecialFloor } from "../src/special-dungeons.js";
import { createMapFragment } from "../src/worldgen3/map-fragment.js";
import { currentMugenBiomeEntries } from "../src/mods3/mugen-biome-adapter.js";
import { gameplayBiomeReference, gameplayResultToMod3SceneContext } from "../src/mods3/gameplay-scene-binding.js";
import { loadGateNRuntime } from "../tools/worldgen45-gate-n-fixture.mjs";

const rooms = { kind: "generator", id: "rooms" };
const draw = (seed, group = "LEGACY") => beginCurrentHybrid({
  ok: true, selectorVersion: CURRENT_POOL_SELECTOR_VERSION, poolHash: "a".repeat(64), rootSeed: 37, drawIndex: 0,
  selectionFamily: group === "WG45" ? "wg45" : "generator", innerFloor: 1,
  selected: { candidateId: "generator:rooms", sourceGroup: group, seed, generationType: rooms, entryPin: "old-rooms" }
});

function publish(draft, explorationMode, runConfig = null) {
  const seed = draft.current.worldSeed;
  const runLineage = createRunLineage({ profileNonce: "profile", runSerial: 1, hostSessionId: "host", rootSeed: seed,
    mode: explorationMode ? "exploration" : "combat", world: "A", dungeon: 1,
    visit: { id: draft.current.visit.id, floor: draft.current.floor } });
  return commitHybridFloor(draft, { entryMode: "normal", explorationMode, world: "A", dungeon: 1, floor: 1, seed,
    generationType: rooms, runConfig, runLineage });
}

test("LEGACY uses the old deterministic empty-floor, enemy-count, and rectangle rolls", () => {
  let emptyCount = 0;
  let rectangles = 0;
  const sampleCount = 1200;
  const base = draw(1);
  for (let index = 0; index < sampleCount; index++) {
    const worldSeed = index * 7919;
    const session = { ...base, outerFloor: 100 + index, current: { ...base.current, worldSeed } };
    const gameplay = mugenFloorGameplay(session);
    const old = planSpecialFloor(createRng(worldSeed ^ 0x51a7e), session.outerFloor, [rooms]);
    assert.equal(gameplay.explorationMode, old.emptyFloor);
    assert.equal(gameplay.enemyCount, old.enemyCount);
    assert.deepEqual(gameplay.legacySize, { width: old.width, height: old.height });
    assert.equal(gameplay.enemyLevel, session.outerFloor);
    assert.ok(old.width >= 15 && old.width <= 50 && old.height >= 15 && old.height <= 50);
    if (old.emptyFloor) assert.equal(gameplay.enemyCount, 0);
    else assert.ok(gameplay.enemyCount >= 15 && gameplay.enemyCount <= 50);
    emptyCount += Number(old.emptyFloor);
    rectangles += Number(old.width !== old.height);
  }
  assert.ok(Math.abs(emptyCount / sampleCount - 1 / 3) < 0.04, `empty Floors: ${emptyCount}/${sampleCount}`);
  assert.ok(rectangles > sampleCount * 0.9, `rectangles: ${rectangles}/${sampleCount}`);
});

test("current saves replay the planned gameplay and preserve saved encounter mode", () => {
  for (const seed of [36, 84]) {
    const draft = draw(seed);
    const gameplay = mugenFloorGameplay(draft);
    const active = publish(draft, gameplay.explorationMode, { mugenGameplayVersion: MUGEN_GAMEPLAY_VERSION });
    const replay = validateCurrentHybridSave(JSON.parse(JSON.stringify(active)));
    assert.deepEqual(mugenFloorGameplay(replay), gameplay);
  }
  for (const explorationMode of [false, true]) {
    const active = publish(draw(84), explorationMode);
    const { visit, ...legacyCurrent } = active.current;
    const olderSave = { ...active, selectorVersion: LEGACY_POOL_SELECTOR_VERSION, current: legacyCurrent };
    assert.deepEqual(mugenFloorGameplay(olderSave), { explorationMode, enemyCount: null, enemyLevel: null, legacySize: null });
    const current = validateCurrentHybridSave(publish(draw(84), explorationMode, { mugenGameplayVersion: MUGEN_GAMEPLAY_VERSION }));
    assert.equal(mugenFloorGameplay(current).explorationMode, explorationMode);
  }
});

test("WG45 keeps its own bounds and Mugen rolls", () => {
  const legacy = mugenFloorGameplay(draw(84));
  assert.deepEqual(mugenFloorGameplay(draw(84, "WG45")), { ...legacy, legacySize: null });
});

test("new MME visits roll their own mode, keep the native encounter, and use the cumulative enemy level", () => {
  const draft = draw(84);
  let explored = 0;
  for (let i = 0; i < 1200; i++) {
    const worldSeed = i * 7919;
    const outerFloor = 37 + i;
    const floor = 1 + i % 3;
    const mme = { ...draft, outerFloor, current: { ...draft.current, sourceGroup: "MME", worldSeed, floor,
      visit: { ...draft.current.visit, selectionFamily: "mme" },
      selected: { worldKind: "mme", runLifecycle: { firstFloor: 1, lastFloor: 3 } } } };
    const nativeEncounter = mugenFloorGameplay(mme, floor);
    const expected = planSpecialFloor(createRng(worldSeed ^ 0x51a7e), outerFloor, [rooms]);
    assert.deepEqual(nativeEncounter, {
      explorationMode: expected.emptyFloor, enemyCount: null, enemyLevel: outerFloor, legacySize: null
    });
    assert.equal(mugenFloorDisplay({ session: mme, floor }).outerFloor, outerFloor);
    assert.equal(mugenFloorDisplay({ session: mme, floor }).innerFloor, floor);
    assert.equal(mugenFloorGameplay(mme, floor % 3 + 1), null);
    const restored = JSON.parse(JSON.stringify({ ...mme, phase: "ACTIVE",
      current: { ...mme.current, checkpoint: { floor, explorationMode: expected.emptyFloor } } }));
    assert.deepEqual(mugenFloorGameplay(restored), nativeEncounter);
    explored += Number(expected.emptyFloor);
  }
  assert.ok(Math.abs(explored / 1200 - 1 / 3) < 0.04);
  assert.equal(mugenFloorGameplay({ ...draft, phase: "VISITED" }), null);
  assert.equal(mugenFloorGameplay({ current: draft.current }), null);
  assert.equal(mugenFloorGameplay(null), null);
});

test("older MME hybrid saves retain the original encounter mode and get the cumulative level", () => {
  const { worldSeed } = draw(84).current;
  for (const explorationMode of [undefined, false, true]) {
    const existing = { schemaVersion: MME_HYBRID_SCHEMA, phase: "ACTIVE", outerFloor: 39,
      current: { worldSeed, floor: 2, selected: { worldKind: "mme" }, checkpoint: { explorationMode } } };
    const nativeEncounter = { explorationMode: explorationMode === true, enemyCount: null, enemyLevel: 39, legacySize: null };
    assert.deepEqual(mugenFloorGameplay(existing), nativeEncounter);
    assert.deepEqual(mugenFloorGameplay(existing, 3), { ...nativeEncounter, enemyLevel: 40 });
    assert.equal(mugenFloorGameplay({ ...existing, current: { ...existing.current, selected: { worldKind: "legacy" } } }), null);
  }
});

test("the gameplay runtime passes the rectangle to the old generator and respects authored fixed dimensions", () => {
  const runtime = new Mod3Runtime({ legacy: { getCatalog: () => [rooms], generateMap: generateCompatibleMap } });
  runtime.load(null);
  const options = { seed: 84, mode: "combat", objectiveSize: 20 };
  const gameplay = mugenFloorGameplay(draw(options.seed));
  const legacyGameplayBounds = { x: 0, y: 0, ...gameplay.legacySize };
  const ordinary = runtime.createGameplayWorld(rooms, options).world;
  assert.deepEqual(ordinary.objectiveBounds, { x: 0, y: 0, width: 20, height: 20 });
  const rectangle = runtime.createGameplayWorld(rooms, { ...options, legacyGameplayBounds }).world;
  assert.deepEqual(rectangle.objectiveBounds, legacyGameplayBounds);
  const grid = rectangle.toGrid(legacyGameplayBounds);
  const firstOpenRow = grid.findIndex(row => row.includes(0));
  const firstOpenColumn = grid[firstOpenRow].indexOf(0);
  assert.equal(grid.length, legacyGameplayBounds.height);
  assert.ok(grid.every(row => row.length === legacyGameplayBounds.width));
  assert.ok(reachableCells(grid, { x: firstOpenColumn + 0.5, y: firstOpenRow + 0.5 }).length >= 12);

  runtime.registry.registerGenerator({ id: "authored", space: { mode: "fixed", width: 36, height: 42 } },
    ({ bounds }) => {
      const fragment = createMapFragment(bounds);
      fragment.floorMask.fill(1);
      return fragment;
    });
  runtime.rebuildGameplayGenerationCatalog();
  const fixed = runtime.createGameplayWorld({ ...rooms, id: "authored" }, { ...options, legacyGameplayBounds }).world;
  assert.deepEqual(fixed.objectiveBounds, { x: 0, y: 0, width: 36, height: 42 });
});


test("a declared raw Biome reaches the Mod3 generator, fragment and scene readers", async t => {
  const fixture = await loadGateNRuntime({ worldSeed: 240725 });
  t.after(() => fixture.dispose());
  const { runtime } = fixture;
  const catalog = runtime.gameplayGenerationCatalog();
  const candidates = currentMugenBiomeEntries(runtime, catalog);
  const candidate = candidates.find(row => row.biomeRef.startsWith("worldgen45-showcase:")
    && !row.unavailableReason && runtime.resource("biome", row.biomeRef)?.visualScene);
  assert.ok(candidate, "Gate N publishes a raw Biome with real execution and scene resources");
  const biome = runtime.resource("biome", candidate.biomeRef);
  const options = { seed: 240725, objectiveSize: 30, floor: 1, maxFloor: 3, mode: "exploration" };
  const native = runtime.createGameplayWorld(candidate.generationType, options);
  const visit = runtime.createGameplayWorld(candidate.generationType, { ...options, mugenBiomeRef: candidate.biomeRef });
  assert.deepEqual(visit.generationType, native.generationType);
  const bounds = visit.world.objectiveBounds;
  assert.deepEqual(visit.world.toGrid(bounds), native.world.toGrid(bounds));
  const [{ x, y }] = visit.accessibleCells;
  const tile = visit.world.tileAt(x, y);
  assert.equal(gameplayBiomeReference(visit.definition, tile.biome), candidate.biomeRef);
  assert.equal(gameplayResultToMod3SceneContext(visit).visualScene, biome.visualScene);
  assert.notEqual(gameplayBiomeReference(native.definition, native.world.tileAt(x, y).biome), candidate.biomeRef);
  assert.throws(() => runtime.createGameplayWorld(candidate.generationType, { ...options, mugenBiomeRef: "missing:biome" }),
    /Biome/);
});
