import { t } from "../localization/index.js";
import { ProjectStore } from "../workshop/project-store.js";
import { blankTerrain, createSceneDocument } from "../workshop/scene.js";
import { setFragmentCollision } from "../worldgen3/map-fragment.js";
import "./mode-messages.js";

const definition = (id, kind = id) => Object.freeze({ id, action: `workshop-${kind}` });
export const WORKSHOP_LESSON = Object.freeze({
  id: "workshop",
  titleKey: "tutorial.workshop.title",
  articleId: "workshop",
  steps: Object.freeze([
    definition("move"), definition("popit"), definition("wall"), definition("floor"), definition("enemy"),
    definition("grab"), definition("decorate"), definition("start-time"), definition("stop-time"),
    definition("release"), definition("live"), definition("return-god"), definition("formal"),
    definition("restore"), definition("save")
  ])
});

export const WORKSHOP_ANALYSIS_LESSON = Object.freeze({
  id: "create-world-analysis",
  articleId: "create-world-analysis",
  kind: "workshop",
  steps: Object.freeze([definition("restore-analysis")])
});

export const WORKSHOP_PRACTICE_DATABASE = "yu-sokai-tutorial-workshop";
const practiceId = "practice-workshop";
let practiceProjects;

export async function prepareWorkshopPracticeDocument(step) {
  const projects = practiceProjects ??= new ProjectStore(globalThis.indexedDB, WORKSHOP_PRACTICE_DATABASE);
  const document = workshopPracticeDocument(step);
  const previous = await projects.versions(document.id);
  return { projects, document, ...previous };
}

export function workshopPracticeDocument(step) {
  const width = 24;
  const height = 17;
  const spawn = { x: 8.5, y: 8.5 };
  const terrain = blankTerrain(width, height);
  if (step?.id === "restore-analysis") {
    return createSceneDocument({ id: "practice-workshop-analysis", name: t(WORKSHOP_LESSON.titleKey), seed: 82323,
      terrain, spawn, source: { kind: "blank" }, goal: { x: 20.5, y: 12.5 },
      entities: [{ id: 1, kind: "enemy", x: 13.5, y: 8.5, level: 1 }],
      rules: { enemyMode: "individual", startLevel: 1, clear: "stairs" } });
  }
  // The floor brush exercise has a wall even when resumed or tried again.
  setFragmentCollision(terrain, 12, 8, 1);
  const enemy = { id: 1, kind: "enemy", x: 13.5, y: 7.5, level: 1 };
  const index = WORKSHOP_LESSON.steps.findIndex(item => item.id === step?.id);
  const firstEnemy = WORKSHOP_LESSON.steps.findIndex(item => item.id === "grab");
  return createSceneDocument({ id: practiceId, name: t(WORKSHOP_LESSON.titleKey), seed: 82323,
    terrain, spawn, source: { kind: "blank" }, entities: index >= firstEnemy ? [enemy] : [],
    rules: { enemyMode: "individual", startLevel: 1 } });
}

function changedCollision(before, after, target) {
  if (before === after || before.bounds.width !== after.bounds.width || before.bounds.height !== after.bounds.height) return false;
  return after.wallMask.some((wall, index) => index < before.wallMask.length && wall === target && before.wallMask[index] !== wall);
}

function addedEntity(before, after, kind) {
  const previousIds = new Set(before.filter(entity => entity.kind === kind).map(entity => entity.id));
  return after.some(entity => entity.kind === kind && !previousIds.has(entity.id));
}

export function readWorkshopPracticeState({ editor, panel, tool, formal, player, map, enemies }) {
  return { document: editor.document, editEpoch: editor.editEpoch, production: editor.production,
    running: editor.running, mode: editor.mode, savedVersion: editor.savedVersion, held: editor.held.size,
    grabId: editor.grab?.id ?? null, panel, tool, formal, map, x: player.x, y: player.y, player,
    kills: player.kills, aliveEnemies: enemies?.filter(enemy => enemy.alive).map(({ id, x, y }) => ({ id, x, y })) };
}

function restorationProgress(memory, before, after, screen) {
  if (after.formal) {
    if (!before.formal && before.mode === "god" && after.formal.heldRuntime.slots.map === before.map
        && after.formal.heldRuntime.slots.player === before.player && after.map !== before.map) {
      memory.editing = before;
      memory.trial = null;
    }
    if (!memory.editing || screen !== "playing" || !after.aliveEnemies) return false;
    if (memory.trial?.map !== after.map) memory.trial = { map: after.map };
    const trial = memory.trial;
    trial.moved = Math.hypot(after.x - after.formal.position.x, after.y - after.formal.position.y) >= 1;
    if (!trial.played && trial.moved && after.kills > 0 && after.aliveEnemies.length === 0) trial.played = after;
    return false;
  }
  if (!before.formal) return false;
  const { editing, trial } = memory;
  memory.editing = null;
  memory.trial = null;
  const originalEnemy = editing?.aliveEnemies?.[0];
  const restoredEnemy = after.aliveEnemies?.[0];
  if (!trial?.played || after.mode !== "god" || !originalEnemy || editing.aliveEnemies.length !== 1 || after.aliveEnemies?.length !== 1
      || before.map !== trial.map || after.map !== editing.map || after.document !== editing.document
      || after.player !== editing.player || after.x !== editing.x || after.y !== editing.y
      || restoredEnemy.id !== originalEnemy.id || restoredEnemy.x !== originalEnemy.x || restoredEnemy.y !== originalEnemy.y) return false;
  memory.results = [editing, trial.played, after].map(state => [
    `${Math.floor(state.x)}, ${Math.floor(state.y)}`, state.aliveEnemies.length
  ]);
  return true;
}

export function workshopPracticeProgress(step, memory, before, after, { screen = "playing" } = {}) {
  if (!step || !before || !after) return false;
  const committed = before.document !== after.document && after.editEpoch !== before.editEpoch;
  switch (step.id) {
    case "move":
      if (screen !== "playing" || after.formal || after.mode !== "god" || after.panel) return false;
      memory.distance = (memory.distance ?? 0) + Math.hypot(after.x - before.x, after.y - before.y);
      return memory.distance >= 1.5;
    case "popit": return after.panel === "popit" && before.panel !== "popit";
    case "wall": return committed && after.tool === "wall" && changedCollision(before.document.terrain, after.document.terrain, 1);
    case "floor": return committed && after.tool === "floor" && changedCollision(before.document.terrain, after.document.terrain, 0);
    case "enemy":
      if (after.panel === "goodies") memory.openedBag = true;
      return memory.openedBag === true && committed && addedEntity(before.document.entities, after.document.entities, "enemy");
    case "grab": {
      if (!committed || before.grabId == null || after.grabId != null || !after.held) return false;
      const from = before.document.entities.find(entity => entity.id === before.grabId && entity.kind === "enemy");
      const to = after.document.entities.find(entity => entity.id === before.grabId);
      return Boolean(from && to && (from.x !== to.x || from.y !== to.y));
    }
    case "decorate": return committed && (addedEntity(before.document.entities, after.document.entities, "decoration")
      || before.document.scene.tileAppearance !== after.document.scene.tileAppearance && after.tool === "paint");
    case "start-time": return !before.running && after.running;
    case "stop-time": return before.running && !after.running;
    case "release": return before.production && !after.production && before.held > 0 && after.held === 0
      && screen === "playing" && after.mode === "god" && !after.formal;
    case "live": return before.mode === "god" && after.mode === "live" && !after.formal;
    case "return-god": return before.mode === "live" && after.mode === "god" && !after.formal;
    case "formal": return !before.formal && Boolean(after.formal) && after.map !== before.map;
    case "restore": return Boolean(before.formal?.heldRuntime.slots.map === after.map && !after.formal && before.document === after.document);
    case "restore-analysis": return restorationProgress(memory, before, after, screen);
    case "save": return after.savedVersion > before.savedVersion;
    default: return false;
  }
}
