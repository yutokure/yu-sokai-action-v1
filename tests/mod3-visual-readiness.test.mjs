import assert from "node:assert/strict";
import test from "node:test";
import { awaitMod3VisualReadiness } from "../src/visual3/mod3-visual-readiness.js";

test("MOD3 active start waits for the required visual readiness promise", async () => {
  let finishDecode;
  const decode = new Promise(resolve => { finishDecode = resolve; });
  const visual = { ready: false };
  const map = { mod3: { definition: { id: "test:map" } }, mod3Visual: visual, mod3VisualReadyPromise: decode };
  let active = false;
  const activeStart = awaitMod3VisualReadiness(map).then(() => { active = true; });

  await Promise.resolve();
  assert.equal(active, false, "map active state remains closed while the atlas decode is pending");
  visual.ready = true;
  finishDecode(visual);
  await activeStart;
  assert.equal(active, true);
});

test("MOD3 readiness rejects load/decode failures and visuals without ready state", async () => {
  const failure = new Error("atlas decode rejected");
  const failedMap = {
    mod3: {},
    mod3Visual: { ready: false },
    mod3VisualReadyPromise: Promise.reject(failure)
  };
  await assert.rejects(awaitMod3VisualReadiness(failedMap), error => error === failure);

  const incompleteVisual = { ready: false };
  const incompleteMap = {
    mod3: {},
    mod3Visual: incompleteVisual,
    mod3VisualReadyPromise: Promise.resolve(incompleteVisual)
  };
  await assert.rejects(awaitMod3VisualReadiness(incompleteMap), /did not become drawable/);
});

test("MOD3 readiness rejects a superseded map visual promise", async () => {
  let finish;
  const firstPromise = new Promise(resolve => { finish = resolve; });
  const visual = { ready: true };
  const map = { mod3: {}, mod3Visual: visual, mod3VisualReadyPromise: firstPromise };
  const waiting = awaitMod3VisualReadiness(map);
  map.mod3VisualReadyPromise = Promise.resolve(visual);
  finish(visual);
  await assert.rejects(waiting, /superseded/);
});

test("non-MOD3 maps do not acquire an Atlas readiness dependency", async () => {
  assert.equal(await awaitMod3VisualReadiness({ mod3: null }), null);
});
