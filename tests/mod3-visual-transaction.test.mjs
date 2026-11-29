import assert from "node:assert/strict";
import test from "node:test";
import {
  beginMod3VisualTransaction,
  cancelMod3VisualTransaction,
  commitMod3VisualTransaction,
  failMod3VisualTransaction
} from "../src/visual3/mod3-visual-transaction.js";
import { awaitMod3VisualReadiness } from "../src/visual3/mod3-visual-readiness.js";

function makeVisual(id, ready = false) {
  return {
    id,
    ready,
    disposed: false,
    runtimeGeneration: 4,
    resolver: { id: `${id}:resolver`, disposed: false },
    transactionState: { id: `${id}:state` }
  };
}

function makeHarness() {
  const events = [];
  const active = makeVisual("A", true);
  const map = {
    mod3Visual: active,
    mod3VisualPending: null,
    mod3VisualPrepareGeneration: 0,
    mod3VisualReadyPromise: Promise.resolve(active),
    visualResolver: active.resolver,
    visualScene: { id: "A:scene" },
    renderChunks: new Map([["old", { id: "old" }]])
  };
  const disposeVisual = visual => {
    if (visual.disposed) return false;
    events.push(`dispose:${visual.id}`);
    visual.disposed = true;
    visual.ready = false;
    return true;
  };
  const disposeRenderChunks = chunks => {
    events.push("dispose:chunks");
    chunks.clear();
  };
  const commit = (candidate, generation, state = {}, overrides = {}) => commitMod3VisualTransaction(map, candidate, generation, state, {
    isCurrentMap: current => current === map,
    isCurrentRuntime: (_current, runtimeGeneration) => runtimeGeneration === 4,
    disposeVisual,
    disposeRenderChunks,
    ...overrides
  });
  return { map, active, events, disposeVisual, disposeRenderChunks, commit };
}

test("active rebuild retains A while B is pending and commits B before disposing A", () => {
  const { map, active, events, disposeVisual, commit } = makeHarness();
  const candidate = makeVisual("B");
  const generation = beginMod3VisualTransaction(map, candidate, { disposeVisual });
  const oldChunks = map.renderChunks;

  assert.equal(map.mod3Visual, active);
  assert.equal(map.mod3VisualPending, candidate);
  assert.equal(candidate.ready, false);
  assert.equal(active.disposed, false);
  assert.equal(commit(candidate, generation), false, "a not-ready candidate cannot be published");
  assert.equal(map.mod3Visual, active);
  assert.equal(map.renderChunks, oldChunks);
  assert.deepEqual(events, []);

  candidate.ready = true;
  const nextChunks = new Map();
  assert.equal(commit(candidate, generation, {
    visualResolver: candidate.resolver,
    visualScene: { id: "B:scene" },
    renderChunks: nextChunks
  }), true);
  assert.equal(map.mod3Visual, candidate);
  assert.equal(map.mod3VisualPending, null);
  assert.equal(map.visualResolver, candidate.resolver);
  assert.equal(map.visualScene.id, "B:scene");
  assert.equal(map.renderChunks, nextChunks);
  assert.equal(active.disposed, true);
  assert.deepEqual(events, ["dispose:chunks", "dispose:A"]);
});

test("failed candidate disposal preserves the ready active visual", () => {
  const { map, active, events, disposeVisual } = makeHarness();
  const candidate = makeVisual("B");
  const generation = beginMod3VisualTransaction(map, candidate, { disposeVisual });

  assert.equal(failMod3VisualTransaction(map, candidate, generation, { disposeVisual }), true);
  assert.equal(map.mod3Visual, active);
  assert.equal(map.mod3VisualPending, null);
  assert.equal(active.ready, true);
  assert.equal(active.disposed, false);
  assert.equal(candidate.disposed, true);
  assert.deepEqual(events, ["dispose:B"]);
});

test("a stale failure handler cannot dispose a candidate after it becomes ACTIVE", () => {
  const { map, events, disposeVisual, commit } = makeHarness();
  const candidate = makeVisual("B");
  const generation = beginMod3VisualTransaction(map, candidate, { disposeVisual });
  candidate.ready = true;
  assert.equal(commit(candidate, generation, { renderChunks: new Map() }), true);

  assert.equal(failMod3VisualTransaction(map, candidate, generation, { disposeVisual }), false);
  assert.equal(map.mod3Visual, candidate);
  assert.equal(map.mod3VisualPending, null);
  assert.equal(candidate.ready, true);
  assert.equal(candidate.disposed, false);
  assert.equal(events.includes("dispose:B"), false);
});

test("chunk cleanup failure is diagnostic and still attempts old visual disposal", () => {
  const { map, active, events, disposeVisual } = makeHarness();
  const candidate = makeVisual("B");
  const generation = beginMod3VisualTransaction(map, candidate, { disposeVisual });
  candidate.ready = true;
  const cleanupError = new Error("injected chunk cleanup failure");
  const diagnostics = [];

  assert.equal(commitMod3VisualTransaction(map, candidate, generation, {
    renderChunks: new Map()
  }, {
    isCurrentMap: current => current === map,
    isCurrentRuntime: (_current, runtimeGeneration) => runtimeGeneration === 4,
    disposeVisual,
    disposeRenderChunks() { throw cleanupError; },
    onCleanupError(error, detail) { diagnostics.push({ error, ...detail }); }
  }), true);

  assert.equal(map.mod3Visual, candidate);
  assert.equal(map.mod3VisualPending, null);
  assert.equal(candidate.ready, true);
  assert.equal(candidate.disposed, false);
  assert.equal(active.disposed, true, "old-visual retirement still runs after a chunk cleanup error");
  assert.deepEqual(diagnostics, [{ error: cleanupError, owner: "render-chunks" }]);
  assert.deepEqual(events, ["dispose:A"]);
  assert.equal(failMod3VisualTransaction(map, candidate, generation, { disposeVisual }), false);
  assert.equal(map.mod3Visual, candidate);
  assert.equal(candidate.disposed, false);
  assert.equal(events.includes("dispose:B"), false);
});

test("old visual cleanup failure preserves the newly published ACTIVE candidate", () => {
  const { map, active, disposeVisual, commit } = makeHarness();
  const candidate = makeVisual("B");
  const generation = beginMod3VisualTransaction(map, candidate, { disposeVisual });
  candidate.ready = true;
  const cleanupError = new Error("injected old visual cleanup failure");
  const diagnostics = [];

  assert.equal(commit(candidate, generation, { renderChunks: new Map() }, {
    disposeVisual(visual) {
      if (visual === active) throw cleanupError;
      return disposeVisual(visual);
    },
    onCleanupError(error, detail) { diagnostics.push({ error, ...detail }); }
  }), true);
  assert.equal(map.mod3Visual, candidate);
  assert.equal(map.mod3VisualPending, null);
  assert.equal(candidate.ready, true);
  assert.equal(candidate.disposed, false);
  assert.deepEqual(diagnostics, [{ error: cleanupError, owner: "visual" }]);
});

test("both old-owner cleanup failures remain diagnostic and do not fail publication", () => {
  const { map, active, disposeVisual, commit } = makeHarness();
  const candidate = makeVisual("B");
  const generation = beginMod3VisualTransaction(map, candidate, { disposeVisual });
  candidate.ready = true;
  const chunkError = new Error("injected chunk cleanup failure");
  const visualError = new Error("injected visual cleanup failure");
  const diagnostics = [];

  assert.equal(commit(candidate, generation, { renderChunks: new Map() }, {
    disposeRenderChunks() { throw chunkError; },
    disposeVisual(visual) {
      if (visual === active) throw visualError;
      return disposeVisual(visual);
    },
    onCleanupError(error, detail) { diagnostics.push({ error, ...detail }); }
  }), true);
  assert.equal(map.mod3Visual, candidate);
  assert.equal(map.mod3VisualPending, null);
  assert.equal(candidate.ready, true);
  assert.equal(candidate.disposed, false);
  assert.deepEqual(diagnostics, [
    { error: chunkError, owner: "render-chunks" },
    { error: visualError, owner: "visual" }
  ]);
});

test("cleanup diagnostics cannot throw back across the commit boundary", () => {
  const { map, active, disposeVisual } = makeHarness();
  const candidate = makeVisual("B");
  const generation = beginMod3VisualTransaction(map, candidate, { disposeVisual });
  candidate.ready = true;

  assert.equal(commitMod3VisualTransaction(map, candidate, generation, { renderChunks: new Map() }, {
    isCurrentMap: current => current === map,
    isCurrentRuntime: (_current, runtimeGeneration) => runtimeGeneration === 4,
    disposeVisual,
    disposeRenderChunks() { throw new Error("cleanup failed"); },
    onCleanupError() { throw new Error("diagnostic logger failed"); }
  }), true);
  assert.equal(map.mod3Visual, candidate);
  assert.equal(candidate.ready, true);
  assert.equal(candidate.disposed, false);
  assert.equal(active.disposed, true);
});

test("readiness resolves with B after post-publication cleanup failure", async () => {
  const { map, active, disposeVisual } = makeHarness();
  map.mod3 = {};
  const candidate = makeVisual("B");
  const generation = beginMod3VisualTransaction(map, candidate, { disposeVisual });
  map.mod3VisualReadyPromise = (async () => {
    candidate.ready = true;
    const committed = commitMod3VisualTransaction(map, candidate, generation, { renderChunks: new Map() }, {
      isCurrentMap: current => current === map,
      isCurrentRuntime: (_current, runtimeGeneration) => runtimeGeneration === 4,
      disposeVisual,
      disposeRenderChunks() { throw new Error("cleanup failed after publication"); }
    });
    if (!committed) throw new Error("candidate was not committed");
    return candidate;
  })();

  assert.equal(await awaitMod3VisualReadiness(map), candidate);
  assert.equal(map.mod3Visual, candidate);
  assert.equal(map.mod3VisualPending, null);
  assert.equal(candidate.ready, true);
  assert.equal(candidate.disposed, false);
  assert.equal(active.disposed, true);
});

test("superseded B cannot commit after C becomes the latest pending candidate", () => {
  const { map, active, events, disposeVisual, commit } = makeHarness();
  const candidateB = makeVisual("B");
  const generationB = beginMod3VisualTransaction(map, candidateB, { disposeVisual });
  const candidateC = makeVisual("C");
  const generationC = beginMod3VisualTransaction(map, candidateC, { disposeVisual });
  candidateB.ready = true;

  assert.equal(candidateB.disposed, true);
  assert.equal(map.mod3Visual, active);
  assert.equal(map.mod3VisualPending, candidateC);
  assert.equal(failMod3VisualTransaction(map, candidateB, generationB, { disposeVisual }), false);
  assert.equal(events.filter(event => event === "dispose:B").length, 1, "late failure does not dispose a superseded candidate twice");
  assert.equal(commit(candidateB, generationB), false);
  assert.equal(map.mod3Visual, active);

  candidateC.ready = true;
  assert.equal(commit(candidateC, generationC, { renderChunks: new Map() }), true);
  assert.equal(map.mod3Visual, candidateC);
  assert.deepEqual(events, ["dispose:B", "dispose:chunks", "dispose:A"]);
});

test("map disposal invalidates pending work and late completion cannot resurrect it", () => {
  const { map, active, events, disposeVisual, commit } = makeHarness();
  const candidate = makeVisual("B");
  const generation = beginMod3VisualTransaction(map, candidate, { disposeVisual });
  const promise = map.mod3VisualReadyPromise;

  assert.equal(cancelMod3VisualTransaction(map, { disposeVisual }), candidate);
  candidate.ready = true;
  assert.equal(map.mod3VisualReadyPromise, null);
  assert.notEqual(map.mod3VisualPrepareGeneration, generation);
  assert.equal(commit(candidate, generation), false);
  assert.equal(map.mod3Visual, active);
  assert.equal(map.mod3VisualPending, null);
  assert.equal(candidate.disposed, true);
  assert.equal(promise instanceof Promise, true);
  assert.deepEqual(events, ["dispose:B"]);
});

test("ACTIVE visual assignments only publish ready candidates", () => {
  const { map, disposeVisual, commit } = makeHarness();
  const assignments = [];
  let active = map.mod3Visual;
  Object.defineProperty(map, "mod3Visual", {
    configurable: true,
    get: () => active,
    set: value => {
      if (value) assignments.push(value.ready);
      active = value;
    }
  });
  const candidate = makeVisual("B");
  const generation = beginMod3VisualTransaction(map, candidate, { disposeVisual });
  candidate.ready = true;

  assert.equal(commit(candidate, generation), true);
  assert.deepEqual(assignments, [true]);
});
