import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  createFrameFaultController,
  createFrameRunner,
  withCanvasState,
  validateFloorHandoff
} from "../src/runtime-frame-safety.js";

const MAIN_SOURCE = readFileSync(new URL("../src/main.js", import.meta.url), "utf8");

function materializedMap(ready = true) {
  return {
    grid: [[0]],
    width: 1,
    height: 1,
    visual: { revision: 1 },
    accessibleFloorMask: new Uint8Array([1]),
    accessibleFloorCount: 1,
    floorGenerationReady: ready
  };
}

function materializedPlayer() {
  return { x: 0, y: 0, hp: 10, maxHp: 10 };
}

test("visual recipe faults retain generation identity and circuit-break the optional layer", () => {
  let now = 100;
  const controller = createFrameFaultController({ now: () => now++ });
  controller.beginFrame(12);
  const metadata = {
    stage: "visual-recipes",
    generationType: { kind: "world-composition", id: "worlds:test" },
    generationKey: "world-composition:worlds:test",
    seed: 4242,
    floor: 7,
    mapIdentity: { generationKey: "world-composition:worlds:test", seed: 4242, floor: 7 },
    visualIdentity: "test:scene",
    resourceIdentity: "test:recipe:broken"
  };
  const first = controller.runOptional("visual-recipes", () => {
    throw new Error("recipe exploded");
  }, metadata);

  assert.equal(first.ok, false);
  assert.equal(first.skipped, false);
  assert.equal(first.disabled, true);
  assert.equal(first.diagnostic.stage, "visual-recipes");
  assert.deepEqual(first.diagnostic.generationType, metadata.generationType);
  assert.equal(first.diagnostic.generationKey, metadata.generationKey);
  assert.equal(first.diagnostic.seed, metadata.seed);
  assert.equal(first.diagnostic.floor, metadata.floor);
  assert.deepEqual(first.diagnostic.mapIdentity, metadata.mapIdentity);
  assert.equal(first.diagnostic.visualIdentity, metadata.visualIdentity);
  assert.equal(first.diagnostic.resourceIdentity, metadata.resourceIdentity);
  assert.equal(first.diagnostic.errorName, "Error");
  assert.equal(first.diagnostic.errorMessage, "recipe exploded");
  assert.match(first.diagnostic.errorStack, /recipe exploded/);

  let replayed = false;
  const second = controller.runOptional("visual-recipes", () => {
    replayed = true;
  }, metadata);
  assert.equal(second.skipped, true);
  assert.equal(replayed, false);
  assert.equal(controller.snapshot().diagnostics.length, 1);
  assert.deepEqual(controller.snapshot().disabledOptionalLayers, ["visual-recipes"]);
});

test("optional fault after terrain preserves the later player and HUD path", () => {
  const controller = createFrameFaultController();
  const reached = [];
  reached.push("terrain");
  const visual = controller.runOptional("visual-recipes", () => {
    throw new Error("injected visual recipe failure");
  }, { stage: "visual-recipes", generationKey: "generator:rooms", seed: 19, floor: 2 });
  if (!visual.ok) reached.push("player");
  reached.push("HUD");
  assert.deepEqual(reached, ["terrain", "player", "HUD"]);
  assert.equal(visual.diagnostic.optionalLayer, "visual-recipes");
});

test("optional breakers are scoped to one map/visual lifetime", () => {
  const controller = createFrameFaultController();
  controller.beginScope({ map: "world:a", floor: 1, visual: "scene:a" });
  controller.runOptional("decorations", () => {
    throw new Error("broken decoration");
  }, { stage: "decorations", resourceIdentity: "scene:a" });
  assert.equal(controller.isOptionalLayerDisabled("decorations"), true);

  controller.beginScope({ map: "world:b", floor: 1, visual: "scene:b" });
  assert.equal(controller.isOptionalLayerDisabled("decorations"), false);
  const nextWorld = controller.runOptional("decorations", () => "rendered", { stage: "decorations" });
  assert.equal(nextWorld.ok, true);
  assert.notEqual(controller.snapshot().scopeKey, "{\"floor\":1,\"map\":\"world:a\",\"visual\":\"scene:a\"}");
});

test("gameplay-critical visual faults use per-resource fallback without disabling actors", () => {
  const controller = createFrameFaultController();
  controller.beginScope({ map: "world:test", floor: 2 });
  let fallbackCalls = 0;
  const broken = controller.runCritical(
    "enemy",
    () => { throw new Error("enemy sprite failed"); },
    () => { fallbackCalls += 1; return "neutral"; },
    { stage: "actors", resourceIdentity: "enemy:a" }
  );
  const healthy = controller.runCritical(
    "enemy",
    () => "normal",
    () => "neutral",
    { stage: "actors", resourceIdentity: "enemy:b" }
  );
  assert.equal(broken.ok, false);
  assert.equal(broken.fallbackUsed, true);
  assert.equal(broken.value, "neutral");
  assert.equal(fallbackCalls, 1);
  assert.equal(healthy.ok, true);
  assert.equal(healthy.value, "normal");
  assert.deepEqual(controller.snapshot().disabledOptionalLayers, []);
  assert.equal(controller.snapshot().lastFault.fallbackUsed, true);
  assert.equal(controller.snapshot().diagnostics[0].resourceIdentity, "enemy:a");
});

test("critical renderer quarantine is shared by resource, bounded across frames, and scope-local", () => {
  const controller = createFrameFaultController();
  controller.beginScope({ map: "world:test", floor: 2 });
  let primaryCalls = 0;
  let fallbackCalls = 0;
  const renderBrokenEnemy = () => controller.runCritical(
    "enemy",
    () => {
      primaryCalls += 1;
      throw new Error("shared renderer failed");
    },
    () => {
      fallbackCalls += 1;
      return "neutral";
    },
    { stage: "actors", resourceIdentity: "enemy-renderer:characters:family:1", quarantineKey: "enemy-renderer:characters:family:1" }
  );

  const results = [];
  for (let frame = 0; frame < 120; frame++) {
    for (let enemy = 0; enemy < 60; enemy++) results.push(renderBrokenEnemy());
  }
  assert.equal(primaryCalls, 1);
  assert.equal(fallbackCalls, 60 * 120);
  assert.equal(controller.snapshot().diagnostics.length, 1);
  assert.deepEqual(controller.snapshot().quarantinedCriticalResources, ["enemy-renderer:characters:family:1"]);
  assert.ok(results.every(result => result.value === "neutral"));
  assert.ok(results.slice(1).every(result => result.quarantined === true));

  let healthyCalls = 0;
  const healthy = controller.runCritical(
    "enemy",
    () => { healthyCalls += 1; return "healthy"; },
    () => "neutral",
    { stage: "actors", resourceIdentity: "enemy-renderer:characters:family:2", quarantineKey: "enemy-renderer:characters:family:2" }
  );
  assert.equal(healthy.ok, true);
  assert.equal(healthy.value, "healthy");
  assert.equal(healthyCalls, 1);

  controller.beginScope({ map: "world:next", floor: 1 });
  const retried = controller.runCritical(
    "enemy",
    () => { primaryCalls += 1; throw new Error("shared renderer failed again"); },
    () => "neutral",
    { stage: "actors", resourceIdentity: "enemy-renderer:characters:family:1", quarantineKey: "enemy-renderer:characters:family:1" }
  );
  assert.equal(retried.quarantined, false);
  assert.equal(primaryCalls, 2);
});

test("enemy renderer identity is computed once and shared by resource and quarantine metadata", () => {
  const drawBlock = MAIN_SOURCE.match(/const rendererIdentity = enemyRendererResourceIdentity\(actor\.enemy, visualTheme\);[\s\S]*?quarantineKey: rendererIdentity/);
  assert.ok(drawBlock);
  assert.equal((drawBlock[0].match(/enemyRendererResourceIdentity\(/g) || []).length, 1);
  assert.match(drawBlock[0], /resourceIdentity:\s*rendererIdentity/);
});

test("critical fallback failure transitions the application without re-recording the fallback as core", () => {
  assert.match(MAIN_SOURCE, /if \(result\.fallbackError\) enterDiagnosticSafeScreen\(\);/);
  assert.doesNotMatch(MAIN_SOURCE, /if \(result\.fallbackError\) handleFrameException\(/);
});

test("critical fallback failure enters safe state without escaping runCritical", () => {
  const controller = createFrameFaultController();
  controller.beginScope({ map: "world:fallback", floor: 1 });
  const result = controller.runCritical(
    "enemy",
    () => { throw new Error("primary failed"); },
    () => { throw new Error("fallback failed"); },
    { stage: "actors", resourceIdentity: "enemy-renderer:characters:family:1" }
  );
  assert.equal(result.ok, false);
  assert.equal(result.fatal, true);
  assert.equal(result.fallbackUsed, false);
  assert.match(result.fallbackError.message, /fallback failed/);
  assert.equal(controller.snapshot().safeState.active, true);
  assert.equal(controller.snapshot().diagnostics.length, 2);
  assert.equal(controller.snapshot().diagnostics[0].errorMessage, "primary failed");
  assert.equal(controller.snapshot().diagnostics[1].errorMessage, "fallback failed");
});

test("canvas state guard restores depth and state after an optional throw", () => {
  const state = { depth: 0, transform: "identity", alpha: 1, composite: "source-over" };
  const context = {
    save() { this.saved = { ...state }; state.depth += 1; },
    restore() { Object.assign(state, this.saved); state.depth = Math.max(0, state.depth - 1); },
    translate() { state.transform = "translated"; },
    setAlpha(value) { state.alpha = value; },
    setComposite(value) { state.composite = value; }
  };
  assert.throws(() => withCanvasState(context, () => {
    context.translate();
    context.setAlpha(.2);
    context.setComposite("destination-in");
    throw new Error("canvas corruption attempt");
  }), /canvas corruption attempt/);
  assert.deepEqual(state, { depth: 0, transform: "identity", alpha: 1, composite: "source-over" });
});

test("optional layer nested canvas save restores depth and all state after an inner throw", () => {
  const controller = createFrameFaultController();
  const state = { depth: 0, transform: "identity", alpha: 1, composite: "source-over" };
  const stack = [];
  const context = {
    save() { stack.push({ ...state }); state.depth += 1; },
    restore() { Object.assign(state, stack.pop()); },
    translate() { state.transform = "translated"; },
    setAlpha(value) { state.alpha = value; },
    setComposite(value) { state.composite = value; }
  };
  const result = controller.runOptional("visual-recipes", () => withCanvasState(context, () => {
    withCanvasState(context, () => {
      context.translate();
      context.setAlpha(.2);
      context.setComposite("destination-in");
      throw new Error("nested renderer failed");
    });
  }), { stage: "visual-recipes", resourceIdentity: "nested-test" });
  assert.equal(result.ok, false);
  assert.match(result.diagnostic.errorMessage, /nested renderer failed/);
  assert.equal(stack.length, 0);
  assert.deepEqual(state, { depth: 0, transform: "identity", alpha: 1, composite: "source-over" });
});

test("repeated core failures remain diagnostic but do not create unbounded records", () => {
  let now = 0;
  const controller = createFrameFaultController({ now: () => ++now });
  controller.beginFrame(1);
  const context = {
    stage: "update",
    generationKey: "generator:rooms",
    seed: 99,
    floor: 3,
    mapIdentity: { generationKey: "generator:rooms", seed: 99, floor: 3 }
  };
  const first = controller.markCoreFailure(new Error("core update failure"), context);
  const second = controller.markCoreFailure(new Error("core update failure"), context);
  assert.equal(first.isNew, true);
  assert.equal(second.isNew, false);
  assert.equal(second.diagnostic.occurrences, 2);
  assert.equal(controller.snapshot().diagnostics.length, 1);
  assert.equal(controller.snapshot().safeState.active, true);
});

test("frame runner schedules the next RAF after a frame exception", () => {
  const scheduled = [];
  let frameCount = 0;
  let handled = 0;
  const runner = createFrameRunner({
    schedule: callback => scheduled.push(callback),
    onFrame: () => {
      frameCount += 1;
      throw new Error("frame exploded");
    },
    onFrameError: () => { handled += 1; }
  });

  assert.equal(runner.start(), true);
  assert.equal(scheduled.length, 1);
  scheduled.shift()(16);
  assert.equal(frameCount, 1);
  assert.equal(handled, 1);
  assert.equal(scheduled.length, 1);
  scheduled.shift()(32);
  assert.equal(frameCount, 2);
  assert.equal(handled, 2);
  assert.equal(scheduled.length, 1);
});

test("frame runner falls back when RAF scheduling itself throws", () => {
  let fallbackCallback = null;
  let scheduleErrors = 0;
  const runner = createFrameRunner({
    schedule: () => { throw new Error("RAF unavailable"); },
    fallbackSchedule: callback => { fallbackCallback = callback; },
    onFrame: () => {},
    onScheduleError: () => { scheduleErrors += 1; }
  });
  assert.equal(runner.start(), true);
  assert.equal(scheduleErrors, 1);
  assert.equal(typeof fallbackCallback, "function");
});

test("floor handoff validates materialization before publishing playing readiness", () => {
  const base = {
    map: materializedMap(false),
    player: materializedPlayer(),
    enemies: [],
    stairs: { x: 0.5, y: 0.5, active: false },
    flow: [[0]]
  };
  const materialized = validateFloorHandoff({ ...base, requireReady: false });
  assert.equal(materialized.ready, true);
  const premature = validateFloorHandoff(base);
  assert.equal(premature.ready, false);
  assert.deepEqual(premature.missing, ["floorGenerationReady"]);

  base.map.floorGenerationReady = true;
  assert.equal(validateFloorHandoff(base).ready, true);
  const incomplete = validateFloorHandoff({ ...base, player: null });
  assert.equal(incomplete.ready, false);
  assert.deepEqual(incomplete.missing, ["player", "hud"]);
});
