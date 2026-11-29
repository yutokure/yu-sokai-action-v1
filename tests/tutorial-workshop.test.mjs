import assert from "node:assert/strict";
import test from "node:test";
import { t } from "../src/localization/index.js";
import { getBlockCatalog } from "../src/mods.js";
import { createBlockDimPractice } from "../src/tutorial/block-dim.js";
import { createTutorialModeHints, tutorialModeForMenu } from "../src/tutorial/contexts.js";
import { advanceTutorial, createTutorialSession, currentTutorialStep, observeTutorialEvent, resetTutorialStep,
  tickTutorialSuccess, TUTORIAL_SUCCESS_SECONDS } from "../src/tutorial/session.js";
import { WORKSHOP_LESSON, WORKSHOP_PRACTICE_DATABASE, readWorkshopPracticeState, workshopPracticeDocument, workshopPracticeProgress } from "../src/tutorial/workshop.js";
import { EditorSession } from "../src/workshop/editor-session.js";
import { ProjectStore, WORKSHOP_DATABASE } from "../src/workshop/project-store.js";

const step = id => WORKSHOP_LESSON.steps.find(item => item.id === id);

function scenario(start) {
  const document = workshopPracticeDocument(step(start));
  const state = { editor: new EditorSession(document), panel: null, tool: "cursor", formal: null, map: {}, player: { ...document.spawn } };
  const sample = () => readWorkshopPracticeState(state);
  return { state, sample };
}

test("Workshop goals require editor actions and committed brush and enemy changes", () => {
  const { state, sample } = scenario("move");
  const memory = {};
  const observe = (id, before, screen) => workshopPracticeProgress(step(id), memory, before, sample(), { screen });
  let before = sample();
  assert.equal(observe("move", before), false);
  state.player.x += 2;
  assert.equal(observe("move", before, "pause"), false);
  assert.equal(observe("move", before), true);

  before = sample();
  state.panel = "popit";
  assert.equal(observe("popit", before), true);
  before = sample();
  state.tool = "wall";
  assert.equal(observe("wall", before), false);
  state.editor.paint([{ x: 6, y: 5 }], 1);
  assert.equal(observe("wall", before), true);
  before = sample();
  state.tool = "floor";
  state.editor.paint([{ x: 6, y: 5 }], 0);
  assert.equal(observe("floor", before), true);

  before = sample();
  state.editor.createEntity({ kind: "enemy", x: 10.5, y: 10.5, level: 1 });
  assert.equal(observe("enemy", before), false);
  before = sample();
  state.panel = "goodies";
  assert.equal(observe("enemy", before), false);
  before = sample();
  state.panel = null;
  state.editor.createEntity({ kind: "enemy", x: 12.5, y: 11.5, level: 1 });
  assert.equal(observe("enemy", before), true);
});

test("Workshop rehearsal observes committed grabs, explicit release and genuine Runtime restoration", () => {
  const { state, sample } = scenario("grab");
  const memory = {};
  const observe = (id, before) => workshopPracticeProgress(step(id), memory, before, sample());
  const enemy = state.editor.document.entities[0];
  state.editor.startGrab(enemy.id, "keyboard");
  const grabbed = sample();
  const destination = { x: 16.5, y: 6.5 };
  state.editor.aimGrab(destination);
  assert.equal(observe("grab", grabbed), false);
  state.editor.edit(state.editor.planMoveSelection(enemy.id, destination));
  state.editor.releaseGrab();
  assert.equal(observe("grab", grabbed), true);
  const held = sample();
  assert.equal(observe("release", held), false);
  state.editor.completeProduction(state.editor.planCompletion());
  assert.equal(observe("release", held), true);

  const editing = sample();
  state.formal = { heldRuntime: { slots: { map: state.map } } };
  state.map = {};
  assert.equal(observe("formal", editing), true);
  const formal = sample();
  state.formal = null;
  assert.equal(observe("restore", formal), false);
  state.map = editing.map;
  assert.equal(observe("restore", formal), true);

  const saving = sample();
  assert.equal(observe("save", saving), false);
  state.editor.markSaved(state.editor.document, 1);
  assert.equal(observe("save", saving), true);
});

test("advanced Workshop practice reports real movement and combat only after restoring the same editor", () => {
  const analysis = createTutorialSession("create-world-analysis", "analysis-practice");
  const objective = currentTutorialStep(analysis);
  const document = workshopPracticeDocument(objective);
  assert.notEqual(document.id, workshopPracticeDocument(step("restore")).id);
  assert.equal(document.entities.length, 1);
  assert.equal(document.rules.startLevel, 1);

  const attempts = ["untouched", "movement only", "defeat only", "formal retry", "reopened map",
    "moved editor", "moved restored enemy", "returned to live play", "restored editor"];
  for (const attempt of attempts) {
    const memory = {};
    const editing = {
      editor: new EditorSession(document), map: {}, player: { ...document.spawn, kills: 0 },
      enemies: document.entities.map(enemy => ({ ...enemy, alive: true }))
    };
    let previous = readWorkshopPracticeState(editing);
    const observe = state => {
      const current = readWorkshopPracticeState(state);
      const completed = workshopPracticeProgress(objective, memory, previous, current);
      previous = current;
      return completed;
    };
    const formal = { position: document.spawn, heldRuntime: { slots: { map: editing.map, player: editing.player } } };
    const playback = { ...editing, formal, map: {}, player: { ...editing.player }, enemies: editing.enemies.map(enemy => ({ ...enemy })) };
    assert.equal(observe(playback), false);
    if (attempt !== "untouched" && attempt !== "defeat only") playback.player.x += 2;
    if (attempt !== "untouched" && attempt !== "movement only") {
      playback.player.kills += 1;
      playback.enemies[0].alive = false;
    }
    assert.equal(observe(playback), false);
    if (attempt === "formal retry") {
      playback.map = {};
      playback.enemies[0].alive = true;
      playback.player = { ...editing.player };
      assert.equal(observe(playback), false);
    }
    if (attempt === "moved editor") editing.player.x += 1;
    if (attempt === "moved restored enemy") editing.enemies[0].x += 1;
    if (attempt === "returned to live play") editing.editor.mode = "live";
    if (attempt === "reopened map") {
      assert.equal(observe({ ...editing, map: {} }), false, attempt);
    } else {
      assert.equal(observe(editing), attempt === "restored editor", attempt);
    }
    assert.deepEqual(memory.results, attempt === "restored editor" ? [["8, 8", 1], ["10, 8", 0], ["8, 8", 1]] : undefined);
  }
});

test("first mode hints remember only valid safe menus and stay available with refused storage", () => {
  const stores = new Map();
  const storage = { getItem: key => stores.get(key), setItem: (key, value) => stores.set(key, value) };
  const offer = createTutorialModeHints(() => storage);
  assert.equal(offer("playing"), null);
  assert.equal(offer("constructor"), null);
  assert.equal(offer("workshop").articleId, WORKSHOP_LESSON.articleId);
  assert.equal(offer("workshop"), null);
  assert.equal(createTutorialModeHints(() => storage)("workshop"), null);
  const offline = createTutorialModeHints(() => { throw new Error("unavailable"); });
  assert.equal(offline("blockdim").articleId, "block-dim");
  assert.equal(offline("blockdim"), null);
  assert.equal(offline("challenge-worlds").id, "challenge");
  assert.equal(offline("challenge-detail"), null);
  assert.equal(offline("music-eq").id, "music");
  assert.equal(offline("music-player"), null);
  for (const menu of ["title", "freeplay", "challenge-worlds", "mugen-resume", "mme-hub", "mod-manager", "music-player", "settings"]) {
    const mode = tutorialModeForMenu(menu);
    assert.notEqual(t(mode.textKey), "—");
  }
  assert.equal(new ProjectStore(null).databaseName, WORKSHOP_DATABASE);
  assert.notEqual(WORKSHOP_PRACTICE_DATABASE, WORKSHOP_DATABASE);
});

test("Workshop reuses tutorial ownership and checkpoints without routing raw action input", () => {
  const lesson = createTutorialSession("workshop", "live-sample", "formal");
  assert.equal(currentTutorialStep(lesson).id, "formal");
  assert.equal(observeTutorialEvent(lesson, { runId: "stale-sample", action: "workshop-formal" }), false);
  assert.equal(observeTutorialEvent(lesson, { runId: "live-sample", action: "confirm" }), false);
  assert.equal(advanceTutorial(lesson), false);
  assert.equal(observeTutorialEvent(lesson, { runId: "live-sample", action: "workshop-formal" }), true);
  assert.equal(observeTutorialEvent(lesson, { runId: "live-sample", action: "workshop-formal" }), false);
  assert.equal(observeTutorialEvent(lesson, { runId: "live-sample", action: "workshop-restore" }), false);
  assert.equal(advanceTutorial(lesson, { skip: true }), false);
  assert.equal(tickTutorialSuccess(lesson, 1), false);
  assert.equal(currentTutorialStep(lesson).id, "formal");
  assert.equal(tickTutorialSuccess(lesson, 0.2), true);
  assert.equal(advanceTutorial(lesson), true);
  assert.equal(currentTutorialStep(lesson).id, "restore");
  assert.equal(advanceTutorial(lesson), false);
});

test("Basic practice can retry during success, skip an active goal and complete the final goal once", () => {
  const session = createTutorialSession("basic", "practice-retry", "stairs");
  const event = { runId: session.runId };
  assert.equal(observeTutorialEvent(session, { ...event, action: "floor", floor: 1 }), false);
  assert.equal(observeTutorialEvent(session, { ...event, action: "floor", floor: 2 }), true);
  assert.equal(tickTutorialSuccess(session, 0.5), false);
  resetTutorialStep(session);
  assert.equal(tickTutorialSuccess(session, TUTORIAL_SUCCESS_SECONDS), false);
  assert.equal(advanceTutorial(session, { skip: true }), true);
  assert.equal(currentTutorialStep(session).id, "clear");
  assert.equal(session.skipped, true);
  assert.equal(observeTutorialEvent(session, { ...event, action: "clear" }), true);
  assert.equal(tickTutorialSuccess(session, TUTORIAL_SUCCESS_SECONDS), true);
  assert.equal(advanceTutorial(session), true);
  assert.equal(currentTutorialStep(session), null);
  assert.equal(advanceTutorial(session, { skip: true }), false);
  assert.equal(observeTutorialEvent(session, { ...event, action: "clear" }), false);
});

test("BlockDim practice runs the actual preview calculations with independent selections and records", () => {
  const catalog = getBlockCatalog({ dimensions: [{ id: "a", baseLevel: 10 }, { id: "b", baseLevel: 20 }],
    blocks1: [{ id: "b1", depth: 1, level: 1 }, { id: "b1-extra", level: -2 }],
    blocks2: [{ id: "b2", level: -1 }], blocks3: [{ id: "b3", level: 2 }] });
  const before = structuredClone(catalog);
  const first = createBlockDimPractice(catalog);
  const second = createBlockDimPractice(catalog);
  assert.equal(first.model.spec.level, 12);
  assert.equal(first.model.spec.depth, 2);
  assert.equal(first.choose("dimensions", "missing", null), false);
  assert.equal(first.model.changed, false);
  assert.equal(first.choose("dimensions", "b", null), true);
  assert.equal(first.model.spec.level, 22);
  assert.equal(first.model.changed, true);
  first.nested(2);
  assert.equal(first.model.spec.level, 2622);
  assert.equal(second.model.spec.level, 12);
  assert.deepEqual(first.model.history, []);
  assert.deepEqual(first.model.bookmarks, []);
  assert.deepEqual(catalog, before);
  assert.equal(createBlockDimPractice({}), null);
});
