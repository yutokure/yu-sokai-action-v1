import { matchBlockDimLevel } from "../../blockdim-match.js";
import { selectAutoAttackTarget } from "../../combat-targeting.js";
import { commitSaveTransaction, openAppDatabase, readSaveSnapshot } from "../../database.js";
import { createYuActionMod3Zip } from "../../editor3/mod-exporter.js";
import { hasLineOfSight, reachableCells } from "../../generator.js";
import { generationNameKey } from "../../localization/ja-generation-names.js";
import { CONFIG } from "../../math.js";
import { composeBlockDimSpec, loadBlockData, seedFromBlockSelection } from "../../mods.js";
import { IndexedDbMod3Repository, Mod3PackageManager } from "../../mods3/package-store.js";
import { planNavigation } from "../../navigation.js";
import { mergeClearReceipts } from "../../run-lineage.js";
import { buildSaveExport, parseSaveExport } from "../../save-transfer.js";
import { createPreferences } from "../../settings.js";
import { ProjectStore } from "../../workshop/project-store.js";
import { blankTerrain, createSceneDocument, projectTerrain, sceneFixedPassabilityEdit } from "../../workshop/scene.js";
import { setFragmentCollision } from "../../worldgen3/map-fragment.js";
import { withPracticeStore } from "../practice-storage.js";

const trainingPackId = "ltaplus-learning-practice";

async function practiceBlockCatalog(signal) {
  signal?.throwIfAborted();
  const catalog = await loadBlockData();
  signal?.throwIfAborted();
  return catalog;
}

function blockExample(catalog, key, nested) {
  const keys = ["a", key, "b2049", "b3011"];
  const parts = [catalog.dimensions, catalog.blocks1, catalog.blocks2, catalog.blocks3]
    .map((rows, index) => rows.find(row => row.key === keys[index]));
  if (parts.some(part => !part)) return null;
  const spec = composeBlockDimSpec(...parts, nested);
  return {
    level: spec.level, depth: spec.depth, boss: spec.bossFloors.join(", "),
    types: { kind: "labels", items: spec.typePool.map(id => ({ id, key: generationNameKey("builtin", id) })) },
    modifier: parts.slice(1).reduce((sum, block) => sum + block.level, 0),
    seed: seedFromBlockSelection(...parts.map(part => part.key))
  };
}

async function compareBlockBoundary(playerLevel, signal) {
  const catalog = await practiceBlockCatalog(signal);
  const match = matchBlockDimLevel({ ...catalog, playerLevel, nestedMax: CONFIG.nestedMax, rng: () => 0.25 });
  if (!match) return null;
  // Keep the manual composition on Dimension A with the same blocks in both rows.
  const manual = blockExample(catalog, "b1005", match.nested);
  return manual && [match.nested, match.dimension.key.toUpperCase(), manual.level, manual.depth, manual.boss, String(manual.seed)];
}

function passageCase(open) {
  const terrain = blankTerrain(9, 7);
  for (let row = 1; row < 6; row++) setFragmentCollision(terrain, 4, row, 1);
  const spawn = { x: 2.5, y: 3.5 };
  const goal = { x: 6.5, y: 3.5 };
  const scene = createSceneDocument({ terrain, spawn, goal, rules: { clear: "stairs" },
    source: { kind: "fixed-image", presentation: { fixedKind: "fixed-image" } } });
  const patch = open ? sceneFixedPassabilityEdit(scene, [{ x: 4, y: 3 }], 0) : {};
  const { grid } = projectTerrain({ ...scene, ...patch });
  return [grid[3][4] === 0, reachableCells(grid, spawn).some(cell => cell.x === 6 && cell.y === 3)];
}

function withPracticeProject(signal, callback) {
  return withPracticeStore("project", signal, async databaseName => {
    const store = new ProjectStore(indexedDB, databaseName);
    const db = await store.open();
    try {
      const project = createSceneDocument({ width: 9, height: 7, spawn: { x: 2.5, y: 3.5 },
        entities: [{ id: 1, kind: "enemy", x: 5.5, y: 3.5, level: 1 }], rules: { enemyMode: "individual", startLevel: 1 } });
      signal?.throwIfAborted();
      await store.save(project);
      signal?.throwIfAborted();
      return await callback(store);
    } finally {
      db.close();
    }
  });
}

async function installPracticePack(manager, version, signal) {
  signal?.throwIfAborted();
  const manifest = { id: trainingPackId, api: "3.0", kind: "map-visual", name: trainingPackId, version, author: "Yu" };
  const archive = await createYuActionMod3Zip([["manifest.json", manifest]], { compress: false });
  signal?.throwIfAborted();
  return manager.install(new File([archive], `${trainingPackId}-${version}.yuactionmod`), {
    beforeCommit: () => signal?.throwIfAborted()
  });
}

async function compareMod(lesson, option, signal) {
  return withPracticeStore("mod", signal, async databaseName => {
    const repository = new IndexedDbMod3Repository({ databaseName });
    const manager = new Mod3PackageManager(repository);
    const beforeCommit = () => signal?.throwIfAborted();
    try {
      await repository.open();
      signal?.throwIfAborted();
      await manager.initialize({ profile: null });
      if (lesson === "mod-workflow-intro" && option === 0) return ["—", "—", manager.snapshot().activePackKeys.length];
      const installed = await installPracticePack(manager, "1.0.0", signal);
      if (lesson === "mod-workflow-use") {
        if (option === 2) await manager.setEnabled(installed.record.key, false, { beforeCommit });
        else {
          await manager.configure("settings", { startupAction: "vanilla", beforeCommit });
          if (option === 1) await manager.configure("settings", { startupAction: null, beforeCommit });
        }
        const saved = await repository.readData("modProfile");
        const records = await repository.list();
        return [Boolean(saved?.pendingStartup), manager.snapshot().activePackKeys.length, records.length];
      }
      if (lesson === "mod-workflow-analysis" && option === 1) await installPracticePack(manager, "1.1.0", signal);
      const active = manager.snapshot().activePackKeys;
      const record = (await repository.list()).find(item => item.enabled && active.includes(item.key));
      return [record?.id ?? "—", record?.version ?? "—", active.length];
    } finally {
      manager.close();
    }
  });
}

function setupCase(far) {
  const grid = projectTerrain(createSceneDocument({ width: 9, height: 7 })).grid;
  const start = { x: 2.5, y: 3.5 };
  const foe = { id: 1, x: far ? 6.5 : 3.5, y: 3.5, alive: true, radius: 0 };
  const ray = (from, to) => hasLineOfSight(grid, from, to);
  const attack = selectAutoAttackTarget({ player: start, enemies: [foe], weapon: "sword",
    swordRange: CONFIG.swordRange, gunRange: CONFIG.gunRange, hasLineOfSight: ray });
  const navigation = planNavigation({ grid, start, target: foe, attackRange: CONFIG.swordRange, hasLineOfSight: ray });
  return [Boolean(attack), navigation.status === "moving"];
}

function compareSave(confirm, signal) {
  return withPracticeProject(signal, store => withPracticeStore("save", signal, async databaseName => {
    const db = await openAppDatabase({ databaseName });
    try {
      const initial = { player: { level: 1, exp: 0, kills: 0, weapon: "sword" } };
      const imported = { player: { level: 9, exp: 23, kills: 2, weapon: "sword" }, continueCheckpoint: { seed: 1701, floor: 2 } };
      const preferences = createPreferences({ locale: "ja" });
      const writer = { writerId: databaseName, mergeReceipts: mergeClearReceipts, replaceProfile: true };
      signal?.throwIfAborted();
      const established = await commitSaveTransaction(db, { save: initial, preferences, expectedSaveOrdinal: 0, ...writer });
      const file = parseSaveExport(JSON.stringify(buildSaveExport(imported, preferences)));
      if (confirm) {
        signal?.throwIfAborted();
        await commitSaveTransaction(db, { ...file, ...writer, expectedSaveOrdinal: established.ordinal, basisOrdinal: established.ordinal });
      }
      const { save } = await readSaveSnapshot(db);
      const projects = await store.list();
      return [save.player.level, save.continueCheckpoint?.floor ?? null, projects.length];
    } finally {
      db.close();
    }
  }));
}

const cases = {
  "block-combine-use": ["b1005", "b1046"].map(key => async ({ signal } = {}) => {
    const data = blockExample(await practiceBlockCatalog(signal), key, 1);
    return data && [data.modifier, data.level, data.types, data.depth];
  }),
  "block-combine-analysis": [2600, 2601].map(level => ({ signal } = {}) => compareBlockBoundary(level, signal)),
  "create-world-use": [false, true].map(open => () => passageCase(open)),
  "play-setup-use": [false, true].map(far => () => setupCase(far)),
  "play-setup-analysis": [false, true].map(confirm => ({ signal } = {}) => compareSave(confirm, signal))
};

export function workshopComparison(id) {
  if (id === "mod-workflow-use") return [0, 1, 2].map(option => ({ signal } = {}) => compareMod(id, option, signal));
  if (id === "mod-workflow-intro" || id === "mod-workflow-analysis") {
    return [0, 1].map(option => ({ signal } = {}) => compareMod(id, option, signal));
  }
  return Object.hasOwn(cases, id) ? cases[id] : null;
}
