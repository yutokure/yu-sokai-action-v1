import test from "node:test";
import assert from "node:assert/strict";
import {
  COMBAT_VFX_CAPS,
  createCombatFxState,
  drawCombatFx,
  drawCombatFxOverlay,
  finishTotalPulse,
  getTotalPulseView,
  interpolateTotalAccumulator,
  queueDefeatFx,
  queueHitFx,
  queueTotalPulse,
  updateCombatFx
} from "../src/combat-vfx.js";
import { createTotalAccumulator } from "../src/math.js";
import { withCanvasState } from "../src/runtime-frame-safety.js";

function total(value) {
  if (!value) return createTotalAccumulator();
  return { exact: value, log10: Math.log10(value) };
}

function canvasProbe({ throwOnStroke = null, throwOnFillRect = false } = {}) {
  const state = { depth: 0, transform: "identity", alpha: 1, composite: "source-over" };
  const stack = [];
  const restoreLog = [];
  let strokeCount = 0;
  return {
    state,
    stack,
    restoreLog,
    context: {
      save() {
        stack.push({ transform: state.transform, alpha: state.alpha, composite: state.composite });
        state.depth += 1;
      },
      restore() {
        Object.assign(state, stack.pop());
        state.depth -= 1;
        restoreLog.push(state.depth);
      },
      translate(x, y) { state.transform = `${state.transform}:translate(${x},${y})`; },
      rotate(value) { state.transform = `${state.transform}:rotate(${value})`; },
      beginPath() {},
      moveTo() {},
      lineTo() {},
      arc() {},
      stroke() {
        strokeCount += 1;
        if (strokeCount === throwOnStroke) throw new Error("ray failure");
      },
      fill() {},
      fillRect() {
        if (throwOnFillRect) throw new Error("overlay failure");
      },
      get globalAlpha() { return state.alpha; },
      set globalAlpha(value) { state.alpha = value; },
      get globalCompositeOperation() { return state.composite; },
      set globalCompositeOperation(value) { state.composite = value; }
    }
  };
}

test("hit and zero hit effects are short-lived and distinguishable", () => {
  const state = createCombatFxState();
  queueHitFx(state, { x: 2, y: 3, side: "player", radius: 0.32 });
  queueHitFx(state, { x: 2, y: 3, side: "enemy", zero: true, radius: 0.32 });
  assert.equal(state.impacts.length, 2);
  assert.equal(state.impacts[0].zero, false);
  assert.equal(state.impacts[1].zero, true);
  updateCombatFx(state, 0.13, 0.13);
  assert.equal(state.impacts.length, 0);
});

test("defeat effects set hitstop and boss effects last longer", () => {
  const state = createCombatFxState();
  queueDefeatFx(state, { x: 1, y: 1, radius: 0.32, seed: 4 });
  assert.equal(state.defeats.length, 1);
  assert.equal(state.hitstop, COMBAT_VFX_CAPS.hitstop);
  assert.ok(COMBAT_VFX_CAPS.hitstop <= 0.035);
  assert.equal(state.defeats[0].rays, 8);
  queueDefeatFx(state, { x: 2, y: 2, radius: 0.56, boss: true, seed: 8 });
  assert.equal(state.defeats[1].rays, 12);
  assert.equal(state.hitstop, COMBAT_VFX_CAPS.bossHitstop);
  assert.ok(state.defeats[1].maxLife > state.defeats[0].maxLife);
});

test("total damage pulse rolls finite values and exits after combo timeout", () => {
  const state = createCombatFxState();
  queueTotalPulse(state, {
    side: "player",
    accepted: true,
    switched: true,
    totalBefore: total(0),
    totalAfter: total(30),
    totalChanged: true,
    count: 1
  });
  updateCombatFx(state, 0.09, 0);
  const mid = getTotalPulseView(state.totalPulse);
  assert.equal(mid.side, "player");
  assert.equal(mid.phase, "enter");
  assert.notEqual(mid.totalText, "0");
  updateCombatFx(state, 0.12, 0);
  assert.equal(getTotalPulseView(state.totalPulse).totalText, "30");
  finishTotalPulse(state);
  updateCombatFx(state, COMBAT_VFX_CAPS.totalExit, 0);
  assert.equal(state.totalPulse, null);
});

test("zero damage pulses combo count without changing total", () => {
  const state = createCombatFxState();
  queueTotalPulse(state, {
    side: "player",
    accepted: true,
    switched: true,
    totalBefore: total(10),
    totalAfter: total(10),
    totalChanged: false,
    count: 2
  });
  const view = getTotalPulseView(state.totalPulse);
  assert.equal(view.totalText, "10");
  assert.equal(view.comboCount, 2);
});

test("huge totals interpolate in log space", () => {
  const middle = interpolateTotalAccumulator(
    { exact: Infinity, log10: 9 },
    { exact: Infinity, log10: 11 },
    0.5
  );
  assert.equal(middle.exact, Infinity);
  assert.equal(middle.log10, 10);
});

test("effect caps retain defeat priority over ordinary impacts", () => {
  const state = createCombatFxState();
  for (let index = 0; index < COMBAT_VFX_CAPS.maxEvents; index++) {
    queueHitFx(state, { x: index, y: 0, side: "player" });
  }
  assert.equal(state.impacts.length, COMBAT_VFX_CAPS.maxImpacts);
  queueDefeatFx(state, { x: 99, y: 0, boss: true });
  assert.equal(state.defeats.length, 1);
  assert.ok(state.impacts.length + state.defeats.length <= COMBAT_VFX_CAPS.maxEvents);
});

test("normal impact, defeat, and screen-flash paths preserve a balanced Canvas state", () => {
  const state = createCombatFxState();
  queueHitFx(state, { x: 2, y: 3, side: "player" });
  queueDefeatFx(state, { x: 4, y: 5, side: "enemy", seed: 7 });
  const probe = canvasProbe();
  drawCombatFx(state, probe.context, { worldToScreen: (x, y) => ({ x: x * 10, y: y * 10 }), tileSize: 48 });
  drawCombatFxOverlay(state, probe.context, 100, 80);
  assert.equal(probe.stack.length, 0);
  assert.deepEqual(probe.state, { depth: 0, transform: "identity", alpha: 1, composite: "source-over" });
});

test("production impact ray fault restores the optional, impact, and ray Canvas boundaries", () => {
  const state = createCombatFxState();
  queueHitFx(state, { x: 2, y: 3, side: "player" });
  const probe = canvasProbe({ throwOnStroke: 2 });
  assert.throws(() => withCanvasState(probe.context, () => drawCombatFx(state, probe.context, {
    worldToScreen: () => ({ x: 20, y: 30 }),
    tileSize: 48
  })), /ray failure/);
  assert.equal(probe.stack.length, 0);
  assert.deepEqual(probe.state, { depth: 0, transform: "identity", alpha: 1, composite: "source-over" });
  assert.deepEqual(probe.restoreLog, [2, 1, 0]);
});

test("production defeat corner/ray fault restores every nested Canvas boundary", () => {
  const state = createCombatFxState();
  queueDefeatFx(state, { x: 2, y: 3, side: "enemy", seed: 4 });
  const probe = canvasProbe({ throwOnStroke: 4 });
  assert.throws(() => withCanvasState(probe.context, () => drawCombatFx(state, probe.context, {
    worldToScreen: () => ({ x: 20, y: 30 }),
    tileSize: 48
  })), /ray failure/);
  assert.equal(probe.stack.length, 0);
  assert.deepEqual(probe.state, { depth: 0, transform: "identity", alpha: 1, composite: "source-over" });
  assert.deepEqual(probe.restoreLog, [2, 2, 1, 0]);
});

test("combat overlay restores its Canvas boundary when fill fails", () => {
  const state = createCombatFxState();
  queueDefeatFx(state, { x: 1, y: 1 });
  const probe = canvasProbe({ throwOnFillRect: true });
  assert.throws(() => drawCombatFxOverlay(state, probe.context, 100, 80), /overlay failure/);
  assert.equal(probe.stack.length, 0);
  assert.deepEqual(probe.state, { depth: 0, transform: "identity", alpha: 1, composite: "source-over" });
  assert.deepEqual(probe.restoreLog, [0]);
});
