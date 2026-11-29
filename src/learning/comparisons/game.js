import { challengeFloorSpec, getChallengeDungeon, getChallengeWorld } from "../../challenge-dungeons.js";
import { beginChallengeRun, completeChallengeFloor, getChallengeRecord, readChallengeSave, snapshotChallengeFloor } from "../../challenge-save.js";
import { challengeBossPlacement, challengeVisitLayout, createStandardChallengeTerrain, hasChallengeStairContact } from "../../challenge-visit.js";
import { RewardLedger, advanceExperience, enemyRewardAmount, projectedLevel } from "../../combat-rewards.js";
import { generationTypeKey, pickWeightedGenerationType } from "../../generation-types.js";
import { computeFlowField, createRng, generateMap, reachableCellCoverage } from "../../generator.js";
import { generationNameKey } from "../../localization/ja-generation-names.js";
import { expForEnemy, playerStats } from "../../math.js";
import { getGeneratorCatalog } from "../../mods.js";

const practiceSeed = 27;
const visitFloor = 120;
const comparisonLabel = key => ({ kind: "label", key });
const generatorLabel = id => comparisonLabel(generationNameKey("builtin", id));

function growthRows() {
  const player = { level: 1, exp: 900 };
  const owner = { runId: "growth-practice", visitId: "comparison", segmentId: "rewards" };
  const enemy = { level: 1, boss: false };
  const ledger = new RewardLedger();
  const defeated = [1, 2].map(() => {
    const predicted = projectedLevel(player, ledger, owner);
    const earned = enemyRewardAmount(player, ledger, enemy, owner);
    ledger.add(owner, earned);
    const recovered = advanceExperience(player.level, player.exp, ledger.totalFor(owner));
    return [player.level, predicted, earned, recovered.exp];
  });
  const recovered = ledger.consume(undefined, owner);
  const settled = advanceExperience(player.level, player.exp, recovered);
  return [...defeated, [settled.level, settled.level, recovered, settled.exp]];
}

function shortestPath(grid, start, goal) {
  const distance = computeFlowField(grid, goal)[start.y][start.x];
  return distance < 0 ? null : distance;
}

function detourObservation(wall) {
  const grid = Array.from({ length: 3 }, () => Array(5).fill(0));
  grid[1][2] = Number(wall);
  return [shortestPath(grid, { x: 0, y: 1 }, { x: 4, y: 1 })];
}

function bridgeObservation(open) {
  const grid = [[0, 0, Number(!open), 0, 0], [0, 0, 1, 0, 0], [1, 1, 1, 1, 1]];
  const start = { x: 0, y: 0 };
  return [reachableCellCoverage(grid, start).cells.length, shortestPath(grid, start, { x: 4, y: 0 })];
}

function challengeObservation(worldId, dungeonId, floor) {
  const dungeon = getChallengeDungeon(worldId, dungeonId);
  const spec = challengeFloorSpec(dungeon, floor);
  return spec ? [spec.outerFloor, spec.maxFloor, spec.boss, spec.enemyLevelAt(0)] : null;
}

function challengeLayoutObservation(dungeonId) {
  const dungeon = getChallengeDungeon("A", dungeonId);
  const spec = challengeFloorSpec(dungeon, 1);
  return spec ? [comparisonLabel(`learning.comparison.challenge-${dungeon.mixed ? "mixed" : "standard"}`),
    spec.outerFloor, spec.maxFloor] : null;
}

function challengeCompletionObservation(scenario) {
  const dungeon = getChallengeDungeon("A", "1");
  const floor = challengeFloorSpec(dungeon, dungeon.lastFloor);
  const arena = createStandardChallengeTerrain(dungeon, getChallengeWorld("A"), floor, practiceSeed);
  const layout = challengeVisitLayout(arena);
  const bossPosition = challengeBossPlacement(arena, layout);
  const stairs = { ...layout.stairs, active: true };
  const runId = "challenge-practice";
  const run = beginChallengeRun(readChallengeSave({}), {
    worldId: dungeon.worldId, dungeonId: dungeon.dungeonId, runId, rootSeed: practiceSeed
  });
  // Place the lesson's in-memory example on the actual final floor.
  const example = { ...run, checkpoint: { ...run.checkpoint, outerFloor: floor.outerFloor } };
  const encounter = [{ id: 1, boss: true }];
  const pendingExperience = scenario.pending ? expForEnemy(1, floor.enemyLevelAt(0), true) : 0;
  const player = { ...(scenario.atStairs ? stairs : layout.spawn), hp: scenario.alive ? 1 : 0,
    maxHp: playerStats(1).maxHp, weapon: "sword" };
  const snapshot = snapshotChallengeFloor(example, {
    player, enemies: [{ ...encounter[0], ...bossPosition, hp: 0, alive: false }],
    defeatedIds: [1], pendingExperience
  });
  const next = completeChallengeFloor(snapshot, { runId, outerFloor: floor.outerFloor, encounter, stairs });
  return [player.hp > 0, hasChallengeStairContact(player, stairs), pendingExperience, getChallengeRecord(next ?? snapshot, dungeon).clears];
}

function weightedGenerationObservation(rooms, cave) {
  const pool = ["rooms", "cave"].map(id => ({ kind: "generator", id }));
  const catalog = getGeneratorCatalog().filter(entry => entry.source === "builtin")
    .map(entry => ({ ...entry, kind: "generator", key: generationTypeKey(entry.id) }));
  const weights = { "generator:rooms": rooms, "generator:cave": cave };
  const selected = pickWeightedGenerationType(pool, catalog, weights, createRng(practiceSeed));
  return selected ? [rooms, cave, practiceSeed, generatorLabel(selected.id)] : null;
}

function generationObservation(type) {
  const { grid } = generateMap({ width: 15, height: 15, seed: practiceSeed, type });
  for (let x = 0; x < grid[0].length; x++) {
    const y = grid.findIndex(row => row[x] === 0);
    if (y >= 0) return [generatorLabel(type), practiceSeed, grid, reachableCellCoverage(grid, { x, y }).cells.length];
  }
  return null;
}

async function visitDisplayObservation(mugen, signal) {
  const { MME_RELEASE_CATALOG } = await import("../../mme-selector.js");
  signal?.throwIfAborted();
  const world = MME_RELEASE_CATALOG.worlds.find(world => world.logicalWorldId === "mme-01-01");
  if (!world) return null;
  const { runLifecycle } = world;
  const floor = 2;
  if (!mugen) return [null, `${floor}/${runLifecycle.lastFloor}`];
  const { mugenFloorDisplay } = await import("../../mugen-adventure.js");
  signal?.throwIfAborted();
  const visit = mugenFloorDisplay({ session: {
    outerFloor: visitFloor, current: { sourceGroup: "MME", floor, selected: world, visit: {} }
  } });
  return visit ? [visit.outerFloor, `${visit.innerFloor}/${visit.totalFloors}`] : null;
}

async function mmeSelectionObservation(entryPoint, condition, signal) {
  const { MME_RELEASE_CATALOG, selectMMEWorld } = await import("../../mme-selector.js");
  signal?.throwIfAborted();
  // Use the official release catalog's declared packs for this read-only draw.
  // A player's installed configuration and the current Host can reject a World.
  const availablePackIds = [...new Set(MME_RELEASE_CATALOG.worlds.flatMap(world => world.requiredPackIds))];
  const result = selectMMEWorld({ entryPoint, seed: practiceSeed, drawIndex: 0, availablePackIds, ...condition });
  return result.ok ? [comparisonLabel(`mme-entry.mode.${entryPoint}`), result.selected.category,
    result.selected.geographyFamily, result.selected.logicalWorldId] : null;
}

async function visitResumeObservation(cleared, signal) {
  const [{ Mod3Runtime }, { MemoryMod3Repository, Mod3PackageManager }, { generateCompatibleMap, getGeneratorCatalog },
    { buildCurrentPoolCandidates, drawCurrentPlayable }, { capturePlayableRuntime, resolveCurrentPlayable },
    { beginCurrentHybrid, createLegacySpecialClear, replaceCurrentMugenVisit, validateMugenReplacementSource },
    { SPECIAL_DUNGEON_FLOOR_SEED_STEP }, { createRunLineage }, { createClearReceipt }] = await Promise.all([
    import("../../mods3/runtime.js"), import("../../mods3/package-store.js"), import("../../mods.js"),
    import("../../mme-current-pool.js"), import("../../playable-host.js"),
    import("../../mme-current-hybrid.js"), import("../../special-dungeons.js"),
    import("../../run-lineage.js"), import("../../worldgen45/mme-floor-lifecycle.js")
  ]);
  signal?.throwIfAborted();

  // A fixed progress example and built-in terrain only. No live save, packs,
  // network requests, or Host launch are needed to inspect the draft result.
  const manager = new Mod3PackageManager(new MemoryMod3Repository());
  await manager.initialize({ profile: null });
  signal?.throwIfAborted();
  const runtime = new Mod3Runtime({ legacy: {
    getCatalog: () => getGeneratorCatalog().filter(entry => entry.source === "builtin"),
    generateMap: generateCompatibleMap
  } });
  runtime.load(manager.resolved);
  const catalog = runtime.gameplayGenerationCatalog();
  const mmeCatalog = [];
  const snapshot = capturePlayableRuntime(runtime, manager);
  const candidates = buildCurrentPoolCandidates({ gameplayCatalog: catalog, mmeCatalog });
  const prior = validateMugenReplacementSource({ seed: practiceSeed, floor: visitFloor }, "legacySpecial");
  const draw = await drawCurrentPlayable({
    candidates, snapshot, rootSeed: practiceSeed, drawIndex: 0,
    replacement: cleared ? null : { epoch: 1, worldSeed: prior.current.worldSeed },
    resolveCurrentPlayable: intent => resolveCurrentPlayable({ ...intent, snapshot },
      { runtime, manager, catalog, mmeCatalog, explicitEntries: catalog })
  });
  signal?.throwIfAborted();
  if (!draw.ok) return null;
  if (!cleared) return [prior.outerFloor, replaceCurrentMugenVisit(draw, prior).outerFloor];
  const lineage = createRunLineage({ profileNonce: "practice", runSerial: 1, hostSessionId: "comparison",
    rootSeed: practiceSeed + visitFloor * SPECIAL_DUNGEON_FLOOR_SEED_STEP, mode: "combat", world: "A", dungeon: 1 });
  const receipt = createClearReceipt(lineage, { floor: visitFloor, clearBehavior: "title", now: "2026-11-28T00:00:00Z" });
  const previous = createLegacySpecialClear({ rootSeed: practiceSeed, outerFloor: visitFloor, receipt });
  return [previous.outerFloor, beginCurrentHybrid(draw, { legacySpecial: previous }).outerFloor];
}

const generationChoices = ["rooms", "cave", "maze"].map(type => () => generationObservation(type));

const comparisons = {
  "growth-use": [[2, false], [2, true], [3, false], [1, false]].map(([level, boss]) =>
    () => [2, level, expForEnemy(2, level, boss)]),
  "growth-analysis": [0, 1, 2].map(index => () => growthRows()[index]),
  "explore-use": [false, true].map(wall => () => detourObservation(wall)),
  "explore-analysis": [false, true].map(open => () => bridgeObservation(open)),
  "challenge-play-intro": [1, 10].map(floor => () => challengeObservation("A", "1", floor)),
  "challenge-play-use": ["1", "91"].map(dungeon => () => challengeLayoutObservation(dungeon)),
  "challenge-play-analysis": [
    { alive: true, atStairs: false }, { alive: false, atStairs: true },
    { alive: true, atStairs: true, pending: true }, { alive: true, atStairs: true }
  ].map(scenario => () => challengeCompletionObservation(scenario)),
  "generation-intro": generationChoices,
  "generation-use": [[3, 3], [3, 7], [0, 7]].map(([rooms, cave]) => () => weightedGenerationObservation(rooms, cave)),
  "generation-analysis": ["maze", "cave"].map(type => () => generationObservation(type)),
  "world-visits-intro": [false, true].map(mugen => ({ signal } = {}) => visitDisplayObservation(mugen, signal)),
  "world-visits-use": [
    ({ signal } = {}) => mmeSelectionObservation("theme-random", { themeCategory: "T01" }, signal),
    ({ signal } = {}) => mmeSelectionObservation("geography-random", { geographyFamily: "G02" }, signal)
  ],
  "world-visits-analysis": [false, true].map(cleared => ({ signal } = {}) => visitResumeObservation(cleared, signal))
};

export function gameComparison(id) {
  return Object.hasOwn(comparisons, id) ? comparisons[id] : null;
}
