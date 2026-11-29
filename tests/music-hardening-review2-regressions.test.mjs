import assert from "node:assert/strict";
import test from "node:test";

import { createMusicHostAdapter } from "../src/audio3/music-host-adapter.js";
import { MemoryMusicLibraryRepository } from "../src/audio3/music-library.js";
import { MusicPlayerRuntime } from "../src/audio3/music-player.js";

class ReviewTwoBackend {
  constructor() { this.plays = []; }

  async play(url, options) {
    const element = {
      paused: false,
      duration: 30,
      currentTime: 0,
      pauseCalls: 0,
      pause() { this.pauseCalls += 1; this.paused = true; },
      play() { this.paused = false; return Promise.resolve(); }
    };
    const handle = { url, element, options, ended: false };
    this.plays.push(handle);
    return handle;
  }

  stop(handle) {
    handle.ended = true;
    handle.element.pause();
    return Promise.resolve();
  }

  onEnded() {}
  onMediaPause() {}
  setBusGain() {}
  configureUserMusicEffects() {}
  setTrackNormalizationGain() {}
  deEsserReduction() { return 0; }
}

async function setup(t, { trackCount = 1 } = {}) {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks(Array.from({ length: trackCount }, (_, index) => ({
    id: index === 0 ? "a" : `track-${index}`,
    name: index === 0 ? "a" : `track-${index}`,
    size: 4,
    duration: 30,
    order: index
  })));
  await repository.saveSettings({ enabled: true, currentTrackId: "a" });
  const backend = new ReviewTwoBackend();
  const runtime = new MusicPlayerRuntime({
    repository,
    backend,
    resolveTrackSource: async () => ({ url: "test://a", needsRevoke: false })
  });
  await runtime.initialize();
  const adapter = createMusicHostAdapter({ runtime });
  const runEpoch = adapter.beginRun();
  await adapter.floorCommitted("F1", { runEpoch, floor: 1 });
  t.after(async () => runtime.dispose());
  return { runtime, adapter, backend, handle: runtime.handle };
}

async function flushMicrotasks() {
  for (let index = 0; index < 30; index += 1) await Promise.resolve();
}

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

async function observeExternalPause(runtime, handle) {
  handle.element.paused = true;
  await runtime.onExternalMediaPause(handle);
  assert.equal(runtime.transportReadModelSnapshot().pause?.reason, "external-interruption");
}

for (const lateOutcome of ["resolve", "reject"]) {
  test(`MH-R08: a late old same-handle play ${lateOutcome} cannot stop or rewrite a newer successful resume`, async t => {
    const { runtime, backend, handle } = await setup(t);
    await observeExternalPause(runtime, handle);
    let settleOldPlay;
    let playCalls = 0;
    handle.element.play = () => {
      playCalls += 1;
      if (playCalls === 1) {
        const pendingPlay = new Promise((resolve, reject) => {
          settleOldPlay = lateOutcome === "resolve" ? resolve : reject;
        });
        return pendingPlay.then(value => {
          if (lateOutcome === "resolve") handle.element.paused = false;
          return value;
        });
      }
      handle.element.paused = false;
      return Promise.resolve();
    };

    const oldResume = runtime.resumeActiveHandle({ handle, trigger: "visibility" });
    runtime.setUserPaused(true);
    const latestOperation = runtime.togglePlayback();
    await flushMicrotasks();
    assert.equal(runtime.resumeOutcome?.status, "COMMITTED",
      "an actual pause makes the old physical leg unjoinable; explicit action starts a fresh leg");
    assert.equal(runtime.resumeOutcome?.owner?.demandId, runtime.playbackDemand?.id);
    assert.equal(runtime.physicalReadinessSnapshot(handle).mediaReady, true,
      "the fresh physical leg has its own current receipt");

    if (lateOutcome === "resolve") settleOldPlay();
    else settleOldPlay(Object.assign(new Error("stale play rejected"), { name: "AbortError" }));
    const latest = await latestOperation;
    assert.equal(latest, true);
    await oldResume;
    await flushMicrotasks();

    const pauseCallsAfterCurrentCommit = handle.element.pauseCalls;
    const transportAfterCurrentCommit = runtime.transportReadModelSnapshot();
    const audioAfterCurrentCommit = runtime.activeAudioReadModelSnapshot();
    assert.equal(latest, true);
    await flushMicrotasks();

    assert.equal(latest, true);
    assert.equal(handle.element.paused, false);
    assert.equal(runtime.playing, true);
    assert.equal(runtime.handle, handle);
    assert.equal(handle.element.pauseCalls, pauseCallsAfterCurrentCommit,
      "the stale logical waiter does not pause the newer audible acquisition");
    assert.deepEqual(runtime.transportReadModelSnapshot(), transportAfterCurrentCommit,
      "the stale logical waiter does not rewrite transport pause/resume observation");
    assert.deepEqual(runtime.activeAudioReadModelSnapshot(), audioAfterCurrentCommit,
      "the stale logical waiter does not rewrite the active-audio read model");
    assert.equal(runtime.transportReadModelSnapshot().resume?.status, "COMMITTED");
    assert.equal(backend.plays.length, 1);
    assert.equal(playCalls, 2, "the post-pause action owns a fresh physical play in both old-settlement cases");
  });
}

for (const laterInvalidation of ["StopAll", "terminal", "re-Pause"]) {
  test(`MH-R08: a late old same-handle play cannot outlive a later successful resume then ${laterInvalidation}`, async t => {
    const { runtime, adapter, backend, handle } = await setup(t);
    await observeExternalPause(runtime, handle);
    const oldPlay = deferred();
    let playCalls = 0;
    handle.element.play = () => {
      playCalls += 1;
      handle.element.paused = false;
      return playCalls === 1
        ? oldPlay.promise.then(() => { handle.element.paused = false; })
        : Promise.resolve();
    };

    const staleResume = runtime.resumeActiveHandle({ handle, trigger: "visibility" });
    runtime.setUserPaused(true);
    const latestOperation = runtime.togglePlayback();
    await flushMicrotasks();
    assert.equal(runtime.resumeOutcome?.status, "COMMITTED",
      "the explicit action starts a fresh physical leg after actual pause");
    assert.equal(runtime.resumeOutcome?.owner?.demandId, runtime.playbackDemand?.id);
    if (laterInvalidation === "StopAll") await runtime.stopAll({ reason: "mhr11-late-output-test" });
    else if (laterInvalidation === "terminal") await adapter.enterTerminal("result");
    else runtime.setUserPaused(true);
    const stateAfterInvalidation = runtime.transportReadModelSnapshot();
    const audioAfterInvalidation = runtime.activeAudioReadModelSnapshot();
    const pauseCallsBeforeLateOldPlay = handle.element.pauseCalls;

    oldPlay.resolve();
    await staleResume;
    assert.equal(await latestOperation, true, "fresh current leg completed before the later terminal fence");
    await flushMicrotasks();

    assert.equal(handle.element.paused, true, "revoked output is stopped after the late play completes");
    assert.equal(runtime.playing, false);
    assert.deepEqual(runtime.transportReadModelSnapshot(), stateAfterInvalidation,
      "stale completion leaves the newer pause/terminal read model intact");
    assert.deepEqual(runtime.activeAudioReadModelSnapshot(), audioAfterInvalidation);
    assert.equal(handle.element.pauseCalls, pauseCallsBeforeLateOldPlay + 1,
      "the late invalid play is paused exactly once");
    if (laterInvalidation === "re-Pause") {
      assert.equal(runtime.handle, handle);
      assert.equal(runtime.userPaused, true);
      assert.equal(runtime.transportReadModelSnapshot().pause?.reason, "user-policy");
    } else {
      assert.equal(runtime.handle, null);
    }
    assert.equal(backend.plays.length, 1);
  });
}

test("MH-R09: explicit same-track Select resumes an externally paused active handle", async t => {
  const { runtime, backend, handle } = await setup(t);
  await observeExternalPause(runtime, handle);
  const selectionRevisionBefore = runtime.userSelectionRevision;
  const demandIdBefore = runtime.playbackDemand?.id ?? 0;
  let playCalls = 0;
  handle.element.play = () => { playCalls += 1; handle.element.paused = false; return Promise.resolve(); };
  const handlesBefore = backend.plays.length;

  const result = await runtime.select("a", { userInitiated: true, modal: false });
  await flushMicrotasks();

  assert.equal(result, true);
  assert.equal(handle.element.paused, false);
  assert.equal(runtime.playing, true);
  assert.equal(runtime.handle, handle);
  assert.equal(backend.plays.length, handlesBefore);
  assert.equal(playCalls, 1);
  assert.equal(runtime.transportReadModelSnapshot().resume?.status, "COMMITTED");
  assert.equal(runtime.transportReadModelSnapshot().playing, true);
  assert.equal(runtime.activeAudioReadModelSnapshot().playing, true);
  assert.equal(runtime.settings.currentTrackId, "a");
  assert.equal(runtime.userSelectionRevision, selectionRevisionBefore + 1);
  assert.ok(runtime.playbackDemand.id > demandIdBefore);
  assert.equal(runtime.playbackDemand.explicit, true);
  assert.equal(runtime.transportReadModelSnapshot().resume.owner.selectionRevision, runtime.userSelectionRevision);
  assert.equal(runtime.transportReadModelSnapshot().resume.owner.demandId, runtime.playbackDemand.id);
});

for (const operation of ["Enable", "single-track Next"]) {
  test(`MH-R09: explicit ${operation} resumes an externally paused single-track handle`, async t => {
    const { runtime, backend, handle } = await setup(t);
    await observeExternalPause(runtime, handle);
    const selectionRevisionBefore = runtime.userSelectionRevision;
    const demandIdBefore = runtime.playbackDemand?.id ?? 0;
    let playCalls = 0;
    handle.element.play = () => { playCalls += 1; handle.element.paused = false; return Promise.resolve(); };
    const handlesBefore = backend.plays.length;

    const result = operation === "Enable"
      ? await runtime.enable(true)
      : await runtime.next({ userInitiated: true });
    await flushMicrotasks();

    assert.equal(result, true);
    assert.equal(handle.element.paused, false);
    assert.equal(runtime.playing, true);
    assert.equal(runtime.handle, handle);
    assert.equal(backend.plays.length, handlesBefore);
    assert.equal(playCalls, 1);
    assert.equal(runtime.transportReadModelSnapshot().resume?.status, "COMMITTED");
    assert.equal(runtime.transportReadModelSnapshot().playing, true);
    assert.equal(runtime.activeAudioReadModelSnapshot().playing, true);
    assert.equal(runtime.settings.currentTrackId, "a");
    assert.equal(runtime.userSelectionRevision, selectionRevisionBefore + (operation === "Enable" ? 0 : 1));
    assert.ok(runtime.playbackDemand.id > demandIdBefore);
    assert.equal(runtime.playbackDemand.explicit, true);
    assert.equal(runtime.transportReadModelSnapshot().resume.owner.selectionRevision, runtime.userSelectionRevision);
    assert.equal(runtime.transportReadModelSnapshot().resume.owner.demandId, runtime.playbackDemand.id);
  });
}

for (const operation of ["Select", "Enable", "single-track Next"]) {
  test(`MH-R09: explicit ${operation} keeps unlock and media.play in the gesture stack and can retry`, async t => {
    const { runtime, backend, handle } = await setup(t);
    await observeExternalPause(runtime, handle);
    // This case specifically exercises trusted activation, so model the real
    // required AudioContext contract instead of relying on a context-free
    // fixture's optional unlock hook.
    backend.musicContextRequired = true;
    backend.musicContextGeneration = 1;
    backend.context = { state: "suspended" };
    const callOrder = [];
    let playCalls = 0;
    backend.unlock = () => {
      callOrder.push("unlock");
      backend.context.state = "running";
      return Promise.resolve(true);
    };
    handle.element.play = () => {
      callOrder.push("play");
      playCalls += 1;
      if (playCalls === 1) return Promise.reject(Object.assign(new Error("gesture required"), { name: "NotAllowedError" }));
      handle.element.paused = false;
      return Promise.resolve();
    };
    const handlesBefore = backend.plays.length;
    const explicitOperation = operation === "Select"
      ? runtime.select("a", { userInitiated: true, modal: false })
      : operation === "Enable"
        ? runtime.enable(true)
        : runtime.next({ userInitiated: true, modal: false });

    assert.deepEqual(callOrder, ["unlock", "play"], "the initiating user event starts unlock and media.play before yielding");
    assert.equal(await explicitOperation, false);
    await flushMicrotasks();
    assert.equal(handle.element.paused, true);
    assert.equal(runtime.playing, false);
    assert.equal(runtime.transportReadModelSnapshot().resume?.status, "WAITING_FOR_USER");
    assert.equal(runtime.transportReadModelSnapshot().playing, false);
    assert.equal(runtime.transportReadModelSnapshot().hostOutcome, "WAITING");
    assert.equal(runtime.lastHostOutcome, "WAITING");
    assert.equal(backend.plays.length, handlesBefore);

    const retry = runtime.retryWaitingForUserFromGesture();
    assert.deepEqual(callOrder, ["unlock", "play", "play"],
      "a running required context needs the trusted media.play retry, not a redundant context unlock");
    assert.equal(await retry, true);
    await flushMicrotasks();
    assert.equal(handle.element.paused, false);
    assert.equal(runtime.playing, true);
    assert.equal(runtime.handle, handle);
    assert.equal(runtime.transportReadModelSnapshot().resume?.status, "COMMITTED");
    assert.equal(runtime.transportReadModelSnapshot().playing, true);
    assert.equal(runtime.activeAudioReadModelSnapshot().playing, true);
    assert.equal(runtime.transportReadModelSnapshot().hostOutcome, "COMMITTED");
    assert.equal(runtime.lastHostOutcome, "COMMITTED");
    assert.equal(backend.plays.length, handlesBefore);
    assert.equal(playCalls, 2);
  });
}

for (const lateOutcome of ["resolve", "reject"]) {
  test(`MH-R08: a late old gesture-unlock ${lateOutcome} cannot stop a newer same-handle gesture retry`, async t => {
    const { runtime, backend, handle } = await setup(t);
    await observeExternalPause(runtime, handle);
    let settleOldUnlock;
    let playCalls = 0;
    handle.element.play = () => {
      playCalls += 1;
      if (playCalls === 1) return Promise.reject(Object.assign(new Error("gesture required"), { name: "NotAllowedError" }));
      handle.element.paused = false;
      return Promise.resolve();
    };

    await runtime.resumeActiveHandle({ handle, trigger: "visibility" });
    assert.equal(runtime.transportReadModelSnapshot().resume?.status, "WAITING_FOR_USER");
    const oldGestureRetry = runtime.retryWaitingForUserFromGesture({
      unlock: () => new Promise((resolve, reject) => {
        settleOldUnlock = lateOutcome === "resolve" ? resolve : reject;
      })
    });
    await flushMicrotasks();
    assert.equal(handle.element.paused, false, "gesture retry acquired the existing handle");

    runtime.setUserPaused(true);
    const latest = await runtime.togglePlayback();
    await flushMicrotasks();
    const pauseCallsBeforeOldUnlock = handle.element.pauseCalls;
    const transportBeforeOldUnlock = runtime.transportReadModelSnapshot();
    const audioBeforeOldUnlock = runtime.activeAudioReadModelSnapshot();

    if (lateOutcome === "resolve") settleOldUnlock(true);
    else settleOldUnlock(Object.assign(new Error("stale unlock rejected"), { name: "NotAllowedError" }));
    await oldGestureRetry;
    await flushMicrotasks();

    assert.equal(latest, true);
    assert.equal(handle.element.paused, false);
    assert.equal(runtime.playing, true);
    assert.equal(runtime.handle, handle);
    assert.equal(handle.element.pauseCalls, pauseCallsBeforeOldUnlock,
      "stale unlock completion does not pause the newer audible acquisition");
    assert.deepEqual(runtime.transportReadModelSnapshot(), transportBeforeOldUnlock);
    assert.deepEqual(runtime.activeAudioReadModelSnapshot(), audioBeforeOldUnlock);
    assert.equal(runtime.transportReadModelSnapshot().resume?.status, "COMMITTED");
    assert.equal(backend.plays.length, 1);
    assert.equal(playCalls, 3);
  });
}

test("MH-R10: OFF rejects automatic Next without changing selection or starting media", async t => {
  const { runtime, backend } = await setup(t);
  await runtime.enable(false);
  const selected = runtime.settings.currentTrackId;
  const history = [...runtime.history];
  const handlesBefore = backend.plays.length;

  assert.equal(await runtime.next({ userInitiated: false }), false);
  assert.equal(runtime.settings.currentTrackId, selected);
  assert.deepEqual(runtime.history, history);
  assert.equal(runtime.handle, null);
  assert.equal(backend.plays.length, handlesBefore);
});
