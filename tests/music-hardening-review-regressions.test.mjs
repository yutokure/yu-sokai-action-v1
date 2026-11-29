import assert from "node:assert/strict";
import test from "node:test";

import { createMusicHostAdapter, musicLoadingBlocksGameInput } from "../src/audio3/music-host-adapter.js";
import { dispatchStairsGameBgmFallback } from "../src/audio3/music-floor-fallback.js";
import { MemoryMusicLibraryRepository } from "../src/audio3/music-library.js";
import { MusicPlayerRuntime } from "../src/audio3/music-player.js";
import { FakeMonotonicClock } from "./music-host-harness-support.mjs";

class ReviewBackend {
  constructor({ slowStop = false } = {}) {
    this.plays = [];
    this.stops = [];
    this.slowStop = slowStop;
    this.releaseStops = [];
    this.stopOwners = new Map();
    this.busGains = new Map();
  }

  async play(url, options = {}) {
    const element = {
      paused: false,
      currentTime: 0,
      duration: 30,
      playCalls: 0,
      async play() {
        this.playCalls += 1;
        this.paused = false;
      },
      pause() { this.paused = true; }
    };
    const handle = { url, element, options, ended: false, audible: true, outputGain: 1, stopOwner: null };
    this.plays.push(handle);
    return handle;
  }

  stop(handle, options = {}) {
    const call = { handle, ...options };
    this.stops.push(call);
    if (options.immediate) {
      handle.audible = false;
      handle.outputGain = 0;
    }
    if (this.slowStop) {
      let owner = this.stopOwners.get(handle);
      if (!owner) {
        let resolve;
        const promise = new Promise(done => { resolve = done; });
        owner = { promise, resolve, settled: false };
        this.stopOwners.set(handle, owner);
        handle.stopOwner = owner;
        this.releaseStops.push(() => {
          if (owner.settled) return false;
          owner.settled = true;
          handle.ended = true;
          handle.audible = false;
          owner.resolve();
          return true;
        });
      }
      return owner.promise;
    }
    handle.ended = true;
    handle.audible = false;
    return Promise.resolve();
  }

  onEnded(handle, ended, error) {
    handle.onEnded = ended;
    handle.onError = error;
  }
  onMediaPause(handle, callback) { handle.onMediaPause = callback; }
  setBusGain(bus, gain) { this.busGains.set(String(bus), Number(gain)); }
  configureUserMusicEffects() {}
  setTrackNormalizationGain() {}
  deEsserReduction() { return 0; }
}

class AudibleBgmLoop {
  constructor() {
    this.started = false;
    this.suppressed = false;
    this.handles = [];
    this.playCalls = 0;
    this.stopCalls = 0;
    this.gain = 1;
    this.gainAutomation = [];
  }

  start() {
    this.started = true;
    if (!this.suppressed && !this.handles.some(handle => handle.playing)) {
      this.handles.push({ playing: true, stopped: false, gain: this.gain });
      this.playCalls += 1;
    }
  }

  setGain(value) {
    this.gain = Math.max(0, Math.min(1, Number(value) || 0));
    this.gainAutomation.push(this.gain);
    for (const handle of this.handles) if (handle.playing) handle.gain = this.gain;
  }

  setSuppressed(suppressed, { deferStop = false } = {}) {
    this.suppressed = Boolean(suppressed);
    if (!this.started) return;
    if (this.suppressed) {
      if (deferStop) return;
      this.finishHandoff();
    } else this.start();
  }

  finishHandoff() {
    if (this.suppressed) {
      for (const handle of this.handles) {
        if (!handle.playing) continue;
        handle.playing = false;
        handle.stopped = true;
        this.stopCalls += 1;
      }
    }
  }

  get audibleHandle() { return this.handles.find(handle => handle.playing) || null; }
  facts() {
    const audibleHandle = this.audibleHandle;
    return {
      started: Boolean(audibleHandle),
      audible: Boolean(audibleHandle),
      outputOwner: audibleHandle ? "core-bgm" : null,
      handleCount: audibleHandle ? 1 : 0,
      mediaReady: Boolean(audibleHandle),
      contextState: "running"
    };
  }
}

function connectReviewBgmPolicy(bgm) {
  return (policy, meta = {}) => {
    const mix = policy.outputMix || {};
    bgm.setGain(mix.gameBgmGain ?? (policy.gameBgmSuppressed ? 0 : 1));
    if (meta.suppressionChanged) bgm.setSuppressed(policy.gameBgmSuppressed, { deferStop: true });
    if (!policy.gameBgmSuppressed && policy.outputOwner === "game-bgm" && !bgm.audibleHandle
      && ["playing", "musicUI", "paused"].includes(policy.hostPhase)) bgm.start();
    if (meta.handoffEvent?.type === "completed" && meta.handoffEvent.owner === "user-music"
      && policy.gameBgmSuppressed) bgm.finishHandoff();
  };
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

async function setup(t, {
  count = 1,
  clock = null,
  backend = new ReviewBackend(),
  resolver = null,
  onPolicyChange = null,
  getGameBgmFacts = null
} = {}) {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks(Array.from({ length: count }, (_, index) => ({
    id: String(index),
    name: `Track ${index}`,
    relativePath: `Track ${index}.mp3`,
    order: index,
    duration: 30,
    size: 4
  })));
  repository.settings = { enabled: true, currentTrackId: "0", changeOnFloor: true };
  const runtime = new MusicPlayerRuntime({
    repository,
    backend,
    clock,
    resolveTrackSource: resolver || (async track => ({ url: `review://${track.id}`, needsRevoke: false }))
  });
  await runtime.initialize();
  const adapter = createMusicHostAdapter({ runtime, clock, onPolicyChange, getGameBgmFacts });
  const runEpoch = adapter.beginRun();
  t.after(async () => {
    for (const release of backend.releaseStops) release();
    await runtime.dispose();
  });
  return { runtime, adapter, backend, repository, runEpoch };
}

async function flush(count = 80) {
  for (let index = 0; index < count; index += 1) await Promise.resolve();
}

function delayedSource(t) {
  const source = deferred();
  t.after(() => source.resolve({ url: "review://late", needsRevoke: false }));
  return source;
}

test("R1a: public StopAll latches against visibility recovery", async t => {
  const { runtime, adapter, backend, runEpoch } = await setup(t);
  await adapter.floorCommitted("F1", { runEpoch, floor: 1 });
  await runtime.stopAll({ reason: "public-stop-all" });
  const playCount = backend.plays.length;

  await adapter.retryPending({ floor: 1, trigger: "visibility" });

  assert.equal(backend.plays.length, playCount,
    `visibility recovery cannot recreate playback after public StopAll; plays ${playCount} -> ${backend.plays.length}`);
});

test("R1b: queued recovery timer cannot start music on result", async t => {
  const fake = new FakeMonotonicClock();
  const { runtime, adapter, backend, runEpoch } = await setup(t, {
    clock: { ...fake.timerPort(), isVisible: () => true }
  });
  await adapter.floorCommitted("F1", { runEpoch, floor: 1 });
  runtime.scheduleRecoveryRetry(1000);
  await adapter.enterTerminal("result");
  const playCount = backend.plays.length;

  await fake.advanceBy(1000);
  await flush();

  assert.equal(adapter.snapshot().hostPhase, "result");
  assert.equal(backend.plays.length, playCount,
    `a queued cooldown callback cannot cross result; phase=${adapter.snapshot().hostPhase}, plays ${playCount} -> ${backend.plays.length}, playing=${runtime.playing}`);
});

test("R1c: StopAll fences visibility, online, auto-floor, and cooldown recovery", async t => {
  const fake = new FakeMonotonicClock();
  const { runtime, adapter, backend, runEpoch } = await setup(t, {
    clock: { ...fake.timerPort(), isVisible: () => true }
  });
  await adapter.floorCommitted("F1", { runEpoch, floor: 1 });
  assert.equal(runtime.scheduleRecoveryRetry(1000), true);
  await runtime.stopAll({ reason: "public-stop-all" });
  const playCount = backend.plays.length;

  await adapter.updateHostFacts({ visible: true, online: true });
  await adapter.retryPending({ floor: 1, trigger: "visibility" });
  await adapter.retryPending({ floor: 1, trigger: "online" });
  await runtime.onFloorChanged("F2", { source: "stairs", modal: false });
  await fake.advanceBy(1000);
  await flush();

  assert.equal(runtime.settings.enabled, true, "StopAll retains the enabled preference");
  assert.equal(runtime.stopLatch, true);
  assert.equal(backend.plays.length, playCount);
  assert.equal(runtime.handle, null);
  assert.equal(runtime.pendingPlayback, null);
});

test("R1d: an already queued cooldown callback loses authority after StopAll", async t => {
  let queuedCallback = null;
  const clock = {
    now: () => 0,
    isVisible: () => true,
    setTimeout(callback) { queuedCallback = callback; return callback; },
    clearTimeout() {}
  };
  const { runtime, adapter, backend, runEpoch } = await setup(t, { clock });
  await adapter.floorCommitted("F1", { runEpoch, floor: 1 });
  assert.equal(runtime.scheduleRecoveryRetry(1000), true);
  const staleCallback = queuedCallback;
  await runtime.stopAll({ reason: "queued-timer-race" });
  staleCallback();
  await flush();

  assert.equal(runtime.settings.enabled, true);
  assert.equal(backend.plays.length, 1);
  assert.equal(runtime.handle, null);
  assert.equal(runtime.stopLatch, true);
});

test("R1e: result, title, and blocked phases reject queued cooldown callbacks", async t => {
  for (const phase of ["result", "title", "blocked"]) {
    await t.test(phase, async t2 => {
      const fake = new FakeMonotonicClock();
      const { runtime, adapter, backend, runEpoch } = await setup(t2, {
        clock: { ...fake.timerPort(), isVisible: () => true }
      });
      await adapter.floorCommitted("F1", { runEpoch, floor: 1 });
      const existingHandle = runtime.handle;
      assert.equal(runtime.scheduleRecoveryRetry(1000), true);
      if (phase === "blocked") adapter.setPhase("blocked");
      else await adapter.enterTerminal(phase);
      const playCount = backend.plays.length;
      await fake.advanceBy(1000);
      await flush();

      assert.equal(backend.plays.length, playCount);
      if (phase === "blocked") assert.equal(runtime.handle, existingHandle);
      else assert.equal(runtime.handle, null);
      assert.equal(runtime.pendingPlayback, null);
      assert.equal(runtime.hostFacts.hostPhase, phase);
    });
  }
});

test("R1f: result, title, and blocked phases reject late source completion", async t => {
  for (const phase of ["result", "title", "blocked"]) {
    await t.test(phase, async t2 => {
      const source = delayedSource(t2);
      const { runtime, adapter, backend, runEpoch } = await setup(t2, { resolver: () => source.promise });
      const floorCommit = adapter.floorCommitted("F1", { runEpoch, floor: 1 });
      await flush();
      assert.ok(runtime.pendingPlayback, "fixture has an unresolved playback owner");
      if (phase === "blocked") adapter.setPhase("blocked");
      else await adapter.enterTerminal(phase);
      source.resolve({ url: "review://late", needsRevoke: false });
      await floorCommit;
      await flush();

      assert.equal(backend.plays.length, 0);
      assert.equal(runtime.handle, null);
      assert.equal(runtime.pendingPlayback, null);
      assert.equal(runtime.hostFacts.hostPhase, phase);
    });
  }
});

test("R1g: terminal invalidation fences late error and policy-resume completions", async t => {
  const { runtime, adapter, backend, runEpoch } = await setup(t);
  await adapter.floorCommitted("F1", { runEpoch, floor: 1 });
  const handle = runtime.handle;
  const errorProbe = deferred();
  handle.musicFailureProbe = () => errorProbe.promise;
  const errorCompletion = runtime.onTrackError(handle);
  await flush();
  await adapter.enterTerminal("result");
  errorProbe.resolve();
  await errorCompletion;
  await flush();
  assert.equal(backend.plays.length, 1, "late error does not create a replacement handle");
  assert.equal(runtime.handle, null);

  const secondRunEpoch = adapter.beginRun();
  await adapter.floorCommitted("F2", { runEpoch: secondRunEpoch, floor: 2 });
  const resumeHandle = runtime.handle;
  const resume = deferred();
  resumeHandle.element.play = () => resume.promise.then(() => { resumeHandle.element.paused = false; });
  runtime.setUserPaused(true);
  runtime.setUserPaused(false);
  assert.ok(runtime.resumeOperation, "fixture has a pending policy-resume completion");
  await adapter.enterTerminal("result");
  resume.resolve();
  await flush();

  assert.equal(backend.plays.length, 2, "late resume completion does not create another source handle");
  assert.equal(runtime.handle, null);
  assert.equal(runtime.playing, false);
});

test("R1h: bypass blocks same-floor recovery while paused blocks only new auto-plans", async t => {
  const { runtime, adapter, backend, runEpoch } = await setup(t, { count: 2 });
  await adapter.floorCommitted("F1", { runEpoch, floor: 1 });
  await runtime.stopActive(runtime.handle, { reason: "death-regeneration" });
  adapter.setBypass(1);
  const regenerated = await adapter.sameFloorRegenerated({ floorKey: "F1", floor: 1 });
  assert.notEqual(regenerated.outcome, "COMMITTED");
  assert.equal(backend.plays.length, 1);

  const secondRunEpoch = adapter.beginRun();
  adapter.clearBypassForUserAction({ floor: 1 });
  await adapter.floorCommitted("F1", { runEpoch: secondRunEpoch, floor: 1 });
  const beforePausedAutoPlan = backend.plays.length;
  adapter.updateHostFacts({ scenePaused: true, userAudioPauseMode: "pause" });
  const autoPlan = await runtime.onFloorChanged("F2", { source: "stairs", modal: false });
  assert.equal(autoPlan, false);
  assert.equal(backend.plays.length, beforePausedAutoPlan);
});

test("R1k: scene pause still permits an existing source request to commit under pause policy", async t => {
  const source = delayedSource(t);
  const { runtime, adapter, backend, runEpoch } = await setup(t, { resolver: () => source.promise });
  const floorCommit = adapter.floorCommitted("F1", { runEpoch, floor: 1 });
  await flush();
  assert.ok(runtime.pendingPlayback);
  adapter.updateHostFacts({ scenePaused: true, userAudioPauseMode: "pause" });
  source.resolve({ url: "review://paused-existing", needsRevoke: false });
  await floorCommit;

  assert.equal(backend.plays.length, 1);
  assert.ok(runtime.handle, "the pre-existing owner is allowed to finish preparation and commit");
  assert.equal(runtime.handle.element.paused, true, "the configured scene pause policy remains in force");
  assert.equal(runtime.playing, false);
});

test("R1i: explicit Play clears StopAll latch and title-to-continue starts one same-key track", async t => {
  const { runtime, adapter, backend, runEpoch } = await setup(t, { count: 2 });
  await adapter.floorCommitted("F1", { runEpoch, floor: 1 });
  await runtime.stopAll({ reason: "explicit-play-fixture" });
  assert.equal(runtime.settings.enabled, true);
  assert.equal(await runtime.togglePlayback(), true);
  assert.equal(runtime.stopLatch, false);
  assert.equal(backend.plays.length, 2);
  assert.equal(runtime.settings.currentTrackId, "0");

  await adapter.enterTerminal("title");
  const continueEpoch = adapter.beginRun();
  const continued = await adapter.floorCommitted("F1", { runEpoch: continueEpoch, floor: 1 });
  assert.equal(continued.outcome, "COMMITTED");
  assert.equal(runtime.stopLatch, false);
  assert.equal(runtime.settings.currentTrackId, "0");
  assert.equal(backend.plays.length, 3);
});

test("R1j: explicit selection supersedes a stale recovery timer owner", async t => {
  let queuedCallback = null;
  const clock = {
    now: () => 0,
    isVisible: () => true,
    setTimeout(callback) { queuedCallback = callback; return callback; },
    clearTimeout() {}
  };
  const { runtime, adapter, backend, runEpoch } = await setup(t, { count: 2, clock });
  await adapter.floorCommitted("F1", { runEpoch, floor: 1 });
  assert.equal(runtime.scheduleRecoveryRetry(1000), true);
  const staleCallback = queuedCallback;
  await runtime.select("1", { source: "manual-select", modal: false, userInitiated: true });
  const currentPlayCount = backend.plays.length;
  staleCallback();
  await flush();

  assert.equal(runtime.settings.currentTrackId, "1");
  assert.equal(runtime.stopLatch, false);
  assert.equal(backend.plays.length, currentPlayCount);
});

test("R2a: a fresh external pause resumes through visibility recovery", async t => {
  const { runtime, adapter, backend, runEpoch } = await setup(t);
  await adapter.floorCommitted("F1", { runEpoch, floor: 1 });
  const handle = runtime.handle;
  handle.element.paused = true;
  await runtime.onExternalMediaPause(handle);
  const playCallsBefore = handle.element.playCalls;

  await adapter.retryPending({ floor: 1, trigger: "visibility" });
  await flush();

  assert.equal(handle.element.playCalls, playCallsBefore + 1,
    `visibility recovery must call play on the live handle; playCalls=${handle.element.playCalls}, paused=${handle.element.paused}, playing=${runtime.playing}, handles=${backend.plays.length}`);
  assert.equal(handle.element.paused, false);
  assert.equal(runtime.playing, true, "playing reflects the observed media state");
  assert.equal(backend.plays.length, 1, "resume reuses the live handle instead of creating a source handle");
});

test("R2b: a fresh external pause resumes through explicit Play without a prior visibility event", async t => {
  const { runtime, adapter, backend, runEpoch } = await setup(t);
  await adapter.floorCommitted("F1", { runEpoch, floor: 1 });
  const handle = runtime.handle;
  handle.element.paused = true;
  await runtime.onExternalMediaPause(handle);

  const result = await runtime.togglePlayback();
  await flush();

  assert.equal(result, true);
  assert.equal(handle.element.playCalls, 1,
    `explicit Play must issue a real media resume call; playCalls=${handle.element.playCalls}, paused=${handle.element.paused}, playing=${runtime.playing}, handles=${backend.plays.length}`);
  assert.equal(handle.element.paused, false);
  assert.equal(runtime.playing, true, "a true result must correspond to observed playing media");
  assert.equal(backend.plays.length, 1);
});

test("R2c: intentional and hidden pauses do not use automatic external-resume authority", async t => {
  await t.test("intentional pause", async t2 => {
    const { runtime, adapter, backend, runEpoch } = await setup(t2);
    await adapter.floorCommitted("F1", { runEpoch, floor: 1 });
    const handle = runtime.handle;
    runtime.setUserPaused(true);
    await adapter.retryPending({ floor: 1, trigger: "visibility" });
    assert.equal(handle.element.playCalls, 0, "user-policy pause cannot auto-resume");
    assert.equal(runtime.transportReadModelSnapshot().pause?.reason, "user-policy");
    assert.equal(runtime.playing, false);
    assert.equal(backend.plays.length, 1);
  });
  await t.test("hidden host", async t2 => {
    const { runtime, adapter, backend, runEpoch } = await setup(t2);
    await adapter.floorCommitted("F1", { runEpoch, floor: 1 });
    const handle = runtime.handle;
    adapter.updateHostFacts({ visible: false });
    handle.element.paused = true;
    await runtime.onExternalMediaPause(handle);
    await adapter.retryPending({ floor: 1, trigger: "visibility" });
    await adapter.retryPending({ floor: 1, trigger: "online" });
    assert.equal(handle.element.playCalls, 0, "hidden host cannot resume an external interruption");
    assert.equal(runtime.playing, false);
    assert.equal(backend.plays.length, 1);
  });
  await t.test("ended handle", async t2 => {
    const { runtime, adapter, backend, runEpoch } = await setup(t2, { count: 2 });
    await adapter.floorCommitted("F1", { runEpoch, floor: 1 });
    const endedHandle = runtime.handle;
    endedHandle.element.paused = true;
    endedHandle.ended = true;
    await runtime.onTrackEnded(endedHandle);
    const currentHandle = runtime.handle;
    assert.notEqual(currentHandle, endedHandle);
    const endedPlayCalls = endedHandle.element.playCalls;
    await adapter.retryPending({ floor: 1, trigger: "visibility" });
    assert.equal(endedHandle.element.playCalls, endedPlayCalls, "ended owner cannot be resumed");
    assert.equal(runtime.handle, currentHandle);
    assert.equal(runtime.playing, true);
    assert.equal(backend.plays.length, 2);
  });
});

test("R2d: NotAllowed is typed as WAITING_FOR_USER and one trusted gesture retries in order", async t => {
  const { runtime, adapter, runEpoch } = await setup(t);
  await adapter.floorCommitted("F1", { runEpoch, floor: 1 });
  const handle = runtime.handle;
  handle.element.paused = true;
  await runtime.onExternalMediaPause(handle);

  const order = [];
  let playCalls = 0;
  handle.element.play = () => {
    playCalls += 1;
    order.push("play");
    if (playCalls === 1) return Promise.reject(Object.assign(new Error("gesture required"), { name: "NotAllowedError" }));
    handle.element.paused = false;
    return Promise.resolve();
  };
  await adapter.retryPending({ floor: 1, trigger: "visibility" });
  assert.equal(runtime.transportReadModelSnapshot().resume?.status, "WAITING_FOR_USER");
  assert.equal(runtime.transportReadModelSnapshot().playing, false);
  assert.equal(runtime.activeAudioReadModelSnapshot().playing, false);

  const unlockGate = deferred();
  const gestureRetry = runtime.retryWaitingForUserFromGesture({
    unlock: () => {
      order.push("unlock");
      return unlockGate.promise;
    }
  });
  assert.deepEqual(order, ["play", "unlock", "play"], "gesture starts unlock and media.play before either promise is awaited");
  assert.equal(playCalls, 2, "one gesture causes exactly one additional play call");
  unlockGate.resolve(true);
  assert.equal(await gestureRetry, true);
  assert.equal(runtime.transportReadModelSnapshot().resume?.status, "COMMITTED");
  assert.equal(runtime.activeAudioReadModelSnapshot().playing, true);
});

test("R2e: delayed resume completion cannot cross Next, StopAll, terminal, or re-pause", async t => {
  for (const action of ["next", "stop-all", "terminal", "repause"]) {
    await t.test(action, async t2 => {
      const { runtime, adapter, backend, runEpoch } = await setup(t2, { count: 3 });
      await adapter.floorCommitted("F1", { runEpoch, floor: 1 });
      const oldHandle = runtime.handle;
      oldHandle.element.paused = true;
      await runtime.onExternalMediaPause(oldHandle);

      const playGate = deferred();
      oldHandle.element.play = () => playGate.promise.then(() => { oldHandle.element.paused = false; });
      const resuming = adapter.retryPending({ floor: 1, trigger: "visibility" });
      assert.equal(oldHandle.element.paused, true);
      if (action === "next") await runtime.next({ modal: false });
      else if (action === "stop-all") await runtime.stopAll({ reason: "resume-race" });
      else if (action === "terminal") await adapter.enterTerminal("result");
      else runtime.setUserPaused(true);

      const currentHandle = runtime.handle;
      const playingBeforeLateCompletion = runtime.playing;
      playGate.resolve();
      await resuming;
      await flush();

      if (action === "next") {
        assert.notEqual(currentHandle, oldHandle);
        assert.equal(runtime.handle, currentHandle);
        assert.equal(runtime.transportReadModelSnapshot().activeTrackId, "1");
        assert.equal(runtime.activeAudioReadModelSnapshot().playing, true);
      } else if (action === "stop-all" || action === "terminal") {
        assert.equal(runtime.handle, null);
        assert.equal(runtime.transportReadModelSnapshot().playing, false);
        assert.equal(runtime.activeAudioReadModelSnapshot().playing, false);
      } else {
        assert.equal(runtime.handle, oldHandle);
        assert.equal(runtime.userPaused, true);
        assert.equal(runtime.transportReadModelSnapshot().playing, false);
        assert.equal(runtime.activeAudioReadModelSnapshot().playing, false);
      }
      assert.equal(oldHandle.element.paused, true, "a late media.play completion is paused after losing its owner");
      assert.equal(runtime.playing, playingBeforeLateCompletion,
        `stale resume cannot alter playing state after ${action}; current=${runtime.handle?.url || "none"}`);
      if (action === "next") assert.equal(backend.plays.length, 2);
    });
  }
});

test("R2f: concurrent resume calls join the same active-handle operation", async t => {
  const { runtime, adapter, runEpoch } = await setup(t);
  await adapter.floorCommitted("F1", { runEpoch, floor: 1 });
  const handle = runtime.handle;
  handle.element.paused = true;
  await runtime.onExternalMediaPause(handle);

  const playGate = deferred();
  let playCalls = 0;
  handle.element.play = () => {
    playCalls += 1;
    return playGate.promise.then(() => { handle.element.paused = false; });
  };
  const first = runtime.resumeActiveHandle({ handle, trigger: "visibility" });
  const second = runtime.resumeActiveHandle({ handle, trigger: "visibility" });
  assert.equal(first, second, "same owner receives the same joinable resume promise");
  assert.equal(playCalls, 1, "joining does not duplicate media.play");

  playGate.resolve();
  assert.equal(await first, true);
  assert.equal(await second, true);
  assert.equal(runtime.activeAudioReadModelSnapshot().playing, true);
});

test("R3a: the 15-second host WAITING releases only the attempt's modal", async t => {
  const fake = new FakeMonotonicClock();
  const source = delayedSource(t);
  const sourceStarted = deferred();
  const { runtime, adapter, runEpoch } = await setup(t, {
    count: 2,
    clock: { ...fake.timerPort(), isVisible: () => true },
    resolver: async track => {
      if (track.id === "1") {
        sourceStarted.resolve();
        return source.promise;
      }
      return { url: `review://${track.id}`, needsRevoke: false };
    }
  });
  await adapter.floorCommitted("F1", { runEpoch, floor: 1 });
  const proposal = adapter.proposeFloorTransition({ floorKey: "F2", floor: 2, source: "stairs" });
  assert.ok(proposal);
  const preparation = adapter.prepareFloorTransition(proposal.transitionId, { floorKey: "F2", floor: 2, modal: true });
  await sourceStarted.promise;
  await flush();
  await fake.advanceBy(15000);
  const outcome = await preparation;
  assert.equal(outcome.outcome, "WAITING");
  assert.equal(adapter.bindFloorGeneration(proposal.transitionId, 2), true);
  await adapter.commitFloorTransition(proposal.transitionId, {
    floorKey: "F2", floor: 2, source: "stairs", modal: true, generationRequestId: 2
  });
  const loading = runtime.transportReadModelSnapshot().loading;

  assert.equal(outcome.outcome, "WAITING",
    `source-not-ready cannot be reported as PREPARED; outcome=${outcome.outcome}, state=${loading?.state}, modal=${loading?.modal}, reason=${loading?.waitingReason}`);
  assert.equal(outcome.requestId, runtime.pendingPlayback?.id, "WAITING result is attached to its playback request owner");
  assert.equal(outcome.owner?.requestId, runtime.pendingPlayback?.id);
  assert.equal(loading?.state, "waiting");
  assert.equal(loading?.modal, false, "host waiter expiry releases its modal while the attempt remains alive");
  assert.equal(musicLoadingBlocksGameInput(loading), false, "ordinary main/game input is released after WAITING");
  assert.equal(runtime.pendingPlayback?.state, "waiting");
});

test("R3a: a waiter cannot release a modal that has transferred to another owner", async t => {
  const fake = new FakeMonotonicClock();
  const source = delayedSource(t);
  const sourceStarted = deferred();
  const { runtime, adapter, runEpoch } = await setup(t, {
    count: 2,
    clock: { ...fake.timerPort(), isVisible: () => true },
    resolver: async track => {
      if (track.id === "1") {
        sourceStarted.resolve();
        return source.promise;
      }
      return { url: `review://${track.id}`, needsRevoke: false };
    }
  });
  await adapter.floorCommitted("F1", { runEpoch, floor: 1 });
  const proposal = adapter.proposeFloorTransition({ floorKey: "F2", floor: 2, source: "stairs" });
  const preparation = adapter.prepareFloorTransition(proposal.transitionId, { floorKey: "F2", floor: 2, modal: true });
  await sourceStarted.promise;
  await flush();
  const pending = runtime.pendingPlayback;
  const transferredOwner = `newer-modal-owner:${pending.id}`;
  pending.modal = true;
  pending.modalOwnerId = transferredOwner;

  await fake.advanceBy(15000);
  assert.equal((await preparation).outcome, "WAITING");
  assert.equal(adapter.bindFloorGeneration(proposal.transitionId, 2), true);
  await adapter.commitFloorTransition(proposal.transitionId, {
    floorKey: "F2", floor: 2, source: "stairs", modal: true, generationRequestId: 2
  });
  const loading = runtime.transportReadModelSnapshot().loading;
  assert.equal(loading?.modal, true);
  assert.equal(loading?.modalOwnerId, transferredOwner);
  assert.equal(musicLoadingBlocksGameInput(loading), true, "the newer modal keeps its input guard");
  assert.equal(pending.scope.cancelled, false, "the host waiter still does not cancel the source attempt");
});

test("R3b-a: a stale floor proposal cannot create a proposed bypass reservation", async t => {
  const { adapter, runEpoch } = await setup(t, { count: 2 });
  await adapter.floorCommitted("F1", { runEpoch, floor: 1 });
  const proposal = adapter.proposeFloorTransition({ floorKey: "F2", floor: 2, source: "stairs" });
  assert.ok(proposal);
  assert.equal(adapter.abortFloorTransition(proposal.transitionId, "generation-aborted"), true);

  const accepted = adapter.setBypass(2, { transitionId: proposal.transitionId, proposed: true });

  assert.equal(accepted, false,
    `a removed proposal has no authority to reserve a bypass; accepted=${accepted}, reservation=${JSON.stringify(adapter.snapshot().bypassReservation)}`);
  assert.equal(adapter.snapshot().bypassReservation, null);
  assert.equal(adapter.isBypassed(2), false);
});

test("MHR-04: prepared stair candidate stays silent until its generation commits", async t => {
  const { runtime, adapter, backend, runEpoch } = await setup(t, { count: 2 });
  await adapter.floorCommitted("F1", { runEpoch, floor: 1 });
  const oldHandle = runtime.handle;
  const oldSelected = runtime.settings.currentTrackId;
  const oldHistory = [...runtime.playlistNavigator.history];
  const oldShuffleBag = [...runtime.playlistNavigator.shuffleBag];
  const oldPlayCount = backend.plays.length;
  const proposal = adapter.proposeFloorTransition({ floorKey: "F2", floor: 2, source: "stairs" });
  const prepared = await adapter.prepareFloorTransition(proposal.transitionId, { floorKey: "F2", floor: 2, modal: true });

  assert.equal(prepared.outcome, "PREPARED");
  assert.equal(prepared.candidateId, proposal.candidateId);
  assert.equal(runtime.handle, oldHandle, "the committed floor's output remains active during preparation");
  assert.equal(runtime.settings.currentTrackId, oldSelected, "selection is reserved but not changed before generation");
  assert.deepEqual(runtime.playlistNavigator.history, oldHistory, "history is not committed before generation");
  assert.deepEqual(runtime.playlistNavigator.shuffleBag, oldShuffleBag, "shuffle membership is not committed before generation");
  assert.equal(backend.plays.length, oldPlayCount, "prepared candidate has not reached backend.play");

  assert.equal(adapter.bindFloorGeneration(proposal.transitionId, 41), true);
  const committed = await adapter.commitFloorTransition(proposal.transitionId, {
    floorKey: "F2", floor: 2, source: "stairs", modal: true, generationRequestId: 41
  });
  assert.equal(committed.outcome, "PREPARED");
  await flush();
  assert.equal(runtime.settings.currentTrackId, proposal.candidateId);
  assert.deepEqual(runtime.playlistNavigator.history, [oldSelected], "the previous selection enters history once at commit");
  assert.equal(backend.plays.length, oldPlayCount + 1, "the candidate reaches backend.play after generation commit");
  assert.equal(runtime.handle?.url, `review://${proposal.candidateId}`);
  const committedShuffleBag = [...runtime.playlistNavigator.shuffleBag];
  const duplicate = await adapter.commitFloorTransition(proposal.transitionId, {
    floorKey: "F2", floor: 2, source: "stairs", modal: true, generationRequestId: 41
  });
  assert.equal(duplicate.duplicate, true, "a repeated generation callback cannot recommit navigation");
  assert.deepEqual(runtime.playlistNavigator.history, [oldSelected], "duplicate floor commit records history only once");
  assert.deepEqual(runtime.playlistNavigator.shuffleBag, committedShuffleBag, "duplicate floor commit does not consume another shuffle candidate");
  assert.equal(backend.plays.length, oldPlayCount + 1);
});

test("MHR-04: production stair fallback dispatcher owns only its proposed floor", async t => {
  const source = delayedSource(t);
  const sourceStarted = deferred();
  const { runtime, adapter, backend, runEpoch } = await setup(t, {
    count: 2,
    resolver: async track => {
      if (track.id === "1") {
        sourceStarted.resolve();
        return source.promise;
      }
      return { url: `review://${track.id}`, needsRevoke: false };
    }
  });
  await adapter.floorCommitted("F1", { runEpoch, floor: 1 });
  const oldHandle = runtime.handle;
  const proposal = adapter.proposeFloorTransition({ floorKey: "F2", floor: 2, source: "stairs" });
  const preparation = adapter.prepareFloorTransition(proposal.transitionId, { floorKey: "F2", floor: 2, modal: true });
  await sourceStarted.promise;
  await flush();
  const snapshot = adapter.snapshot();
  let uiAccepted = 0;
  const accepted = dispatchStairsGameBgmFallback({
    loading: runtime.transportReadModelSnapshot().loading,
    elapsed: 3,
    confirmReleased: true,
    pressed: true,
    owner: { runEpoch: snapshot.runEpoch, transitionId: proposal.transitionId, committedFloorId: snapshot.committedFloorId },
    hostAdapter: adapter,
    onAccepted: () => { uiAccepted += 1; }
  });
  assert.equal(accepted?.accepted, true);
  assert.equal(uiAccepted, 1);
  assert.equal(adapter.isBypassed(2), false, "the proposed floor remains provisional until generation materializes it");
  assert.equal(adapter.isBypassed(3), false, "fallback does not infer or bypass the next floor");
  assert.equal(runtime.handle, oldHandle, "pre-generation fallback preserves old committed output");
  assert.equal(backend.plays.length, 1, "candidate never reaches backend before generation");
  assert.equal(adapter.bindFloorGeneration(proposal.transitionId, 42), true);
  const committed = await adapter.commitFloorTransition(proposal.transitionId, {
    floorKey: "F2", floor: 2, source: "stairs", generationRequestId: 42
  });
  assert.equal(committed.outcome, "BYPASSED");
  assert.equal(adapter.isBypassed(2), true);
  assert.equal(adapter.isBypassed(3), false);
  assert.equal((await preparation).outcome, "BYPASSED");
  await flush();
  assert.equal(backend.plays.length, 1);
  assert.equal(runtime.settings.currentTrackId, "0");
});

test("MHR-04: a WAITING candidate that resolves at 20 seconds commits once after generation", async t => {
  const fake = new FakeMonotonicClock();
  const source = delayedSource(t);
  const sourceStarted = deferred();
  const { runtime, adapter, backend, runEpoch } = await setup(t, {
    count: 2,
    clock: { ...fake.timerPort(), isVisible: () => true },
    resolver: async track => {
      if (track.id === "1") {
        sourceStarted.resolve();
        return source.promise;
      }
      return { url: `review://${track.id}`, needsRevoke: false };
    }
  });
  await adapter.floorCommitted("F1", { runEpoch, floor: 1 });
  const oldHandle = runtime.handle;
  const proposal = adapter.proposeFloorTransition({ floorKey: "F2", floor: 2, source: "stairs" });
  const preparation = adapter.prepareFloorTransition(proposal.transitionId, { floorKey: "F2", floor: 2, modal: true });
  await sourceStarted.promise;
  await flush();
  await fake.advanceBy(15000);
  assert.equal((await preparation).outcome, "WAITING");
  assert.equal(runtime.pendingPlayback?.state, "waiting");
  assert.equal(backend.plays.length, 1, "the candidate is still silent at the 15-second WAITING boundary");
  assert.equal(adapter.bindFloorGeneration(proposal.transitionId, 43), true);
  const floorCommit = await adapter.commitFloorTransition(proposal.transitionId, {
    floorKey: "F2", floor: 2, source: "stairs", modal: true, generationRequestId: 43
  });
  assert.equal(floorCommit.outcome, "WAITING");
  assert.equal(runtime.handle, oldHandle, "the old floor handle remains until the late source can commit");
  await fake.advanceBy(5000);
  source.resolve({ url: "review://late-candidate", needsRevoke: false });
  await flush(120);
  assert.equal(backend.plays.length, 2, "a same-owner late source creates exactly one backend play");
  assert.equal(runtime.handle?.url, "review://late-candidate");
  assert.equal(runtime.settings.currentTrackId, proposal.candidateId);
  assert.deepEqual(runtime.playlistNavigator.history, ["0"]);
});

test("MHR-04: generation abort releases prepared candidate resources and keeps the old floor output", async t => {
  const source = deferred();
  const sourceStarted = deferred();
  const { runtime, adapter, backend, runEpoch } = await setup(t, {
    count: 2,
    resolver: async track => {
      if (track.id === "1") {
        sourceStarted.resolve();
        return source.promise;
      }
      return { url: `review://${track.id}`, needsRevoke: false };
    }
  });
  const revoked = [];
  runtime.objectUrl = { revokeObjectURL: url => revoked.push(url) };
  await adapter.floorCommitted("F1", { runEpoch, floor: 1 });
  const oldHandle = runtime.handle;
  const oldSelected = runtime.settings.currentTrackId;
  const oldHistory = [...runtime.playlistNavigator.history];
  const proposal = adapter.proposeFloorTransition({ floorKey: "F2", floor: 2, source: "stairs" });
  const preparation = adapter.prepareFloorTransition(proposal.transitionId, { floorKey: "F2", floor: 2 });
  await sourceStarted.promise;
  source.resolve({ url: "review://abort-candidate", needsRevoke: true, transport: "browser-file" });
  assert.equal((await preparation).outcome, "PREPARED");
  assert.equal(runtime.handle, oldHandle);
  assert.equal(backend.plays.length, 1);
  assert.equal(adapter.abortFloorTransition(proposal.transitionId, "generation-aborted"), true);
  assert.equal(adapter.abortFloorTransition(proposal.transitionId, "duplicate-abort"), false);
  await flush(120);
  assert.equal(runtime.handle, oldHandle, "aborted generation preserves the previous committed handle");
  assert.equal(runtime.settings.currentTrackId, oldSelected);
  assert.deepEqual(runtime.playlistNavigator.history, oldHistory);
  assert.equal(backend.plays.length, 1, "generation abort never sends the reserved candidate to the backend");
  assert.deepEqual(revoked, ["review://abort-candidate"], "the staged object URL is revoked once after abort");
  assert.equal(runtime.floorNavigationReservations.has(proposal.navigationReservationId), false,
    "aborted navigation drops its SourceLease owner from the runtime map");
});

test("MHR-04: a new run cancels a prepared generation owner and releases its staged URL", async t => {
  const { runtime, adapter, backend, runEpoch } = await setup(t, {
    count: 2,
    resolver: async track => ({ url: `review://${track.id}`, needsRevoke: track.id === "1" })
  });
  const revoked = [];
  runtime.objectUrl = { revokeObjectURL: url => revoked.push(url) };
  await adapter.floorCommitted("F1", { runEpoch, floor: 1 });
  const oldHandle = runtime.handle;
  const proposal = adapter.proposeFloorTransition({ floorKey: "F2", floor: 2, source: "stairs" });
  assert.equal((await adapter.prepareFloorTransition(proposal.transitionId, { floorKey: "F2", floor: 2 })).outcome, "PREPARED");
  const stagedLease = runtime.pendingPlayback?.sourceLease;
  assert.ok(stagedLease);
  adapter.beginRun();
  await flush(120);
  assert.equal(runtime.pendingPlayback, null);
  assert.equal(runtime.floorNavigationReservations.size, 0);
  assert.equal(runtime.handle, oldHandle, "a new run preserves the last committed handle while dropping the staged candidate");
  assert.equal(backend.plays.length, 1);
  assert.deepEqual(revoked, ["review://1"], "the new-run cancellation revokes the staged URL once");
  assert.equal(stagedLease.trackId, proposal.candidateId, "the captured lease belongs only to the cancelled candidate");
});

test("MHR-04: the 60-second attempt deadline discards a late stair source", async t => {
  const fake = new FakeMonotonicClock();
  const source = deferred();
  const sourceStarted = deferred();
  const { runtime, adapter, backend, runEpoch } = await setup(t, {
    count: 2,
    clock: { ...fake.timerPort(), isVisible: () => true },
    resolver: async track => {
      if (track.id === "1") {
        sourceStarted.resolve();
        return source.promise;
      }
      return { url: `review://${track.id}`, needsRevoke: false };
    }
  });
  const revoked = [];
  runtime.objectUrl = { revokeObjectURL: url => revoked.push(url) };
  await adapter.floorCommitted("F1", { runEpoch, floor: 1 });
  const oldHandle = runtime.handle;
  const proposal = adapter.proposeFloorTransition({ floorKey: "F2", floor: 2, source: "stairs" });
  const preparation = adapter.prepareFloorTransition(proposal.transitionId, { floorKey: "F2", floor: 2 });
  await sourceStarted.promise;
  await fake.advanceBy(15000);
  assert.equal((await preparation).outcome, "WAITING");
  assert.equal(adapter.bindFloorGeneration(proposal.transitionId, 47), true);
  await adapter.commitFloorTransition(proposal.transitionId, {
    floorKey: "F2", floor: 2, source: "stairs", generationRequestId: 47
  });
  await fake.advanceBy(45000);
  assert.equal(runtime.pendingPlayback, null, "the attempt owner expires at 60 seconds");
  assert.equal(runtime.floorNavigationReservations.has(proposal.navigationReservationId), false,
    "attempt expiry releases its navigation and SourceLease owner");
  source.resolve({ url: "review://after-attempt-deadline", needsRevoke: true });
  await flush(120);
  assert.equal(runtime.handle, oldHandle);
  assert.equal(backend.plays.length, 1);
  assert.deepEqual(revoked, ["review://after-attempt-deadline"], "late source URL is revoked once");
});

test("MHR-04: explicit Select before generation supersedes a reserved candidate", async t => {
  const { runtime, adapter, backend, runEpoch } = await setup(t, { count: 3 });
  await adapter.floorCommitted("F1", { runEpoch, floor: 1 });
  const oldHandle = runtime.handle;
  const proposal = adapter.proposeFloorTransition({ floorKey: "F2", floor: 2, source: "stairs" });
  const prepared = await adapter.prepareFloorTransition(proposal.transitionId, { floorKey: "F2", floor: 2 });
  assert.equal(prepared.outcome, "PREPARED");
  const selectedByUser = runtime.tracks.find(track => String(track.id) !== String(proposal.candidateId)
    && String(track.id) !== String(runtime.settings.currentTrackId));
  assert.ok(selectedByUser);
  await runtime.select(selectedByUser.id, { modal: false });
  const userHandle = runtime.handle;
  assert.equal(runtime.settings.currentTrackId, selectedByUser.id);
  assert.equal(adapter.bindFloorGeneration(proposal.transitionId, 45), true);
  await adapter.commitFloorTransition(proposal.transitionId, {
    floorKey: "F2", floor: 2, source: "stairs", generationRequestId: 45
  });
  await flush(120);
  assert.equal(runtime.settings.currentTrackId, selectedByUser.id,
    `generation cannot restore superseded candidate ${proposal.candidateId}; initial=${oldHandle?.url}, current=${runtime.handle?.url}`);
  assert.equal(runtime.handle, userHandle);
  assert.notEqual(runtime.handle?.url, `review://${proposal.candidateId}`);
  assert.equal(backend.plays.at(-1).url, `review://${selectedByUser.id}`);
});

test("MHR-04: explicit Select after generation commit fences a ready but gated candidate", async t => {
  const { runtime, adapter, backend, runEpoch } = await setup(t, { count: 3 });
  await adapter.floorCommitted("F1", { runEpoch, floor: 1 });
  const proposal = adapter.proposeFloorTransition({ floorKey: "F2", floor: 2, source: "stairs" });
  assert.equal((await adapter.prepareFloorTransition(proposal.transitionId, { floorKey: "F2", floor: 2 })).outcome, "PREPARED");
  assert.equal(adapter.bindFloorGeneration(proposal.transitionId, 46), true);
  await adapter.commitFloorTransition(proposal.transitionId, {
    floorKey: "F2", floor: 2, source: "stairs", generationRequestId: 46
  });
  const selectedByUser = runtime.tracks.find(track => String(track.id) !== String(proposal.candidateId)
    && String(track.id) !== String(runtime.settings.currentTrackId));
  assert.ok(selectedByUser);
  await runtime.select(selectedByUser.id, { modal: false });
  await flush(120);
  assert.equal(runtime.settings.currentTrackId, selectedByUser.id);
  assert.equal(runtime.handle?.url, `review://${selectedByUser.id}`);
  assert.equal(backend.plays.filter(handle => handle.url === `review://${proposal.candidateId}`).length, 0,
    "the post-generation selection supersedes the ready candidate before audible commit");
  assert.equal(adapter.isBypassed(2), false, "user selection does not infer a bypass for the committed floor");
});

test("MHR-04: committed-floor fallback is transition-owned and stale fallback is rejected", async t => {
  const { runtime, adapter, backend, runEpoch } = await setup(t, { count: 3 });
  await adapter.floorCommitted("F1", { runEpoch, floor: 1 });
  const proposal = adapter.proposeFloorTransition({ floorKey: "F2", floor: 2, source: "stairs" });
  const preparation = await adapter.prepareFloorTransition(proposal.transitionId, { floorKey: "F2", floor: 2 });
  assert.equal(preparation.outcome, "PREPARED");
  assert.equal(adapter.bindFloorGeneration(proposal.transitionId, 44), true);
  const floorCommit = await adapter.commitFloorTransition(proposal.transitionId, {
    floorKey: "F2", floor: 2, source: "stairs", generationRequestId: 44
  });
  assert.equal(floorCommit.outcome, "PREPARED");
  await flush(120);
  assert.equal(runtime.handle?.musicTransitionId, proposal.transitionId,
    `generation commit should make its transition-owned candidate audible; selected=${runtime.settings.currentTrackId}, candidate=${proposal.candidateId}, plays=${JSON.stringify(backend.plays.map(handle => ({ url: handle.url, transitionId: handle.musicTransitionId })))}`);
  const committedOwner = adapter.snapshot();
  const accepted = dispatchStairsGameBgmFallback({
    loading: { source: "stairs", state: "waiting", modal: true },
    elapsed: 3,
    confirmReleased: true,
    pressed: true,
    owner: { runEpoch: committedOwner.runEpoch, transitionId: proposal.transitionId, committedFloorId: committedOwner.committedFloorId },
    hostAdapter: adapter
  });
  assert.equal(accepted?.phase, "COMMITTED");
  await flush(120);
  assert.equal(adapter.isBypassed(2), true);
  assert.equal(adapter.isBypassed(3), false);
  assert.ok(backend.stops.some(({ handle }) => handle.musicTransitionId === proposal.transitionId),
    `post-commit fallback stops only the handle tagged to its transition; owner=${JSON.stringify({ transitionId: proposal.transitionId, handle: runtime.handle && { url: runtime.handle.url, transitionId: runtime.handle.musicTransitionId }, stops: backend.stops.map(({ handle }) => ({ url: handle.url, transitionId: handle.musicTransitionId })) })}`);

  await adapter.floorCommitted("F3", { runEpoch, floor: 3 });
  const current = adapter.snapshot();
  const stale = dispatchStairsGameBgmFallback({
    loading: { source: "stairs", state: "waiting", modal: true },
    elapsed: 3,
    confirmReleased: true,
    pressed: true,
    owner: { runEpoch: current.runEpoch, transitionId: proposal.transitionId, committedFloorId: committedOwner.committedFloorId },
    hostAdapter: adapter
  });
  assert.equal(stale, null, "a previous transition cannot bypass a newly committed floor");
  assert.equal(adapter.isBypassed(3), false);
});

test("R4: rapid Next preempts the older delayed fade before a third handle survives", async t => {
  const backend = new ReviewBackend({ slowStop: true });
  const { runtime, adapter, runEpoch } = await setup(t, { count: 3, backend });
  await adapter.floorCommitted("F1", { runEpoch, floor: 1 });
  const first = backend.plays.at(-1);

  await runtime.next({ modal: false });
  await flush();
  const second = backend.plays.at(-1);
  await runtime.next({ modal: false });
  await flush();

  const current = runtime.handle;
  const firstStopOwner = backend.stopOwners.get(first);
  let firstSettlements = 0;
  firstStopOwner.promise.then(() => { firstSettlements += 1; });
  const firstStop = backend.stops.find(stop => stop.handle === first && stop.immediate === true);
  assert.equal(current, backend.plays.at(-1), "the latest Next owns the active handle");
  assert.equal(runtime.activePlaybackOwner?.handle, current);
  assert.equal(runtime.retiringPlayback?.handle, second, "only B occupies the logical retiring slot");
  assert.ok(runtime.playbackDrainOwners.size <= 3, "physical cleanup records stay within the drain bound");
  assert.ok(runtime.playbackPhysicalOwnerCount() <= 4, "three draining owners plus one active owner is the hard bound");
  assert.equal(firstStop?.immediate, true,
    `the oldest in-flight fade is preempted before the next commit; stops=${JSON.stringify(backend.stops.map(stop => ({ url: stop.handle.url, immediate: stop.immediate ?? null, fadeOut: stop.fadeOut ?? null })))}`);
  assert.equal(first.audible, false, "immediate preemption revokes output before delayed cleanup settles");
  assert.equal(first.outputGain, 0);
  assert.equal(first.ended, false, "a JS fade timeout cannot claim physical cleanup");
  assert.equal(runtime.playbackDrainOwners.has(first), true, "the unresolved physical owner remains tracked");
  assert.equal(runtime.playbackDrainOwners.get(first)?.state, "QUARANTINED");

  assert.equal(backend.releaseStops[0](), true);
  await flush();
  assert.equal(firstSettlements, 1);
  assert.equal(runtime.playbackDrainOwners.has(first), false);
  assert.equal(runtime.handle, current, "late cleanup for A cannot alter current C");
  assert.equal(runtime.activeTrackId, "2");

  const stopAll = runtime.stopAll({ reason: "mhr-05-stop-all" });
  assert.equal(runtime.handle, null, "StopAll detaches current playback synchronously");
  assert.equal(runtime.activePlaybackOwner, null);
  assert.equal(runtime.retiringPlayback, null);
  assert.equal(second.audible, false);
  assert.equal(current.audible, false);
  for (const release of backend.releaseStops) release();
  await stopAll;
  await flush();
  assert.equal(firstSettlements, 1, "the preempted stop promise settles only once");
  assert.equal(runtime.playbackDrainOwners.size, 0);
});

test("R4 drain admission stays bounded while a hung cleanup is quarantined", async t => {
  const backend = new ReviewBackend({ slowStop: true });
  const { runtime, adapter, runEpoch } = await setup(t, { count: 5, backend });
  await adapter.floorCommitted("F1", { runEpoch, floor: 1 });
  for (let index = 0; index < 3; index += 1) {
    await runtime.next({ modal: false });
    await flush();
  }
  assert.equal(runtime.handle?.musicTrackId, "3");
  assert.equal(runtime.playbackDrainOwners.size, 3);
  assert.equal(runtime.playbackPhysicalOwnerCount(), 4);
  const waitingNext = runtime.next({ modal: false });
  await flush();
  assert.equal(backend.plays.length, 4, "the next physical handle is not admitted above the drain bound");
  assert.equal(runtime.handle?.musicTrackId, "3", "current owner remains audible while admission waits");
  assert.equal(runtime.playbackDrainCapacityWaiters.size, 1);
  assert.ok(runtime.playbackDrainOwners.size <= 3);
  assert.ok(runtime.playbackPhysicalOwnerCount() <= 4);

  assert.equal(backend.releaseStops[0](), true);
  await flush();
  assert.equal(await waitingNext, true);
  assert.equal(runtime.handle?.musicTrackId, "4");
  assert.ok(runtime.playbackDrainOwners.size <= 3, "releasing one cleanup owner admits one replacement");
  assert.ok(runtime.playbackPhysicalOwnerCount() <= 4);

  const stopAll = runtime.stopAll({ reason: "mhr-05-drain-bound" });
  for (const release of backend.releaseStops) release();
  await stopAll;
  assert.equal(runtime.playbackDrainOwners.size, 0);
});

test("R4 StopAll retains a detached object URL owner until physical stop settles", async t => {
  const backend = new ReviewBackend({ slowStop: true });
  const { runtime, adapter, runEpoch } = await setup(t, {
    backend,
    resolver: async track => ({ url: `review://owned-${track.id}`, needsRevoke: true })
  });
  const revoked = [];
  runtime.objectUrl = { revokeObjectURL: url => revoked.push(url) };
  await adapter.floorCommitted("F1", { runEpoch, floor: 1 });
  const handle = runtime.handle;

  const stopping = runtime.stopAll({ reason: "mhr-05-detached-url" });
  assert.equal(runtime.handle, null, "StopAll detaches the current handle before returning");
  assert.equal(runtime.currentUrl, null);
  assert.equal(runtime.playbackDrainOwners.get(handle)?.owner.url, "review://owned-0");
  await stopping;
  assert.deepEqual(revoked, [], "a cleanup timeout or logical detach cannot revoke the URL early");

  for (const release of backend.releaseStops) release();
  await flush();
  assert.deepEqual(revoked, ["review://owned-0"]);
  assert.equal(runtime.playbackDrainOwners.size, 0);
});

test("R5: reorder completion preserves persisted cacheEpoch and analysis after cache clear", async t => {
  const { runtime, repository } = await setup(t, { count: 2 });
  await repository.updateTracks([{
    id: "0",
    cacheEpoch: 7,
    loudnessAnalysis: { marker: "persisted-old-analysis" }
  }]);
  await runtime.refreshCatalogFromRepository();

  let releaseOrder;
  const orderGate = new Promise(resolve => { releaseOrder = resolve; });
  const saveOrder = repository.saveOrder.bind(repository);
  repository.saveOrder = async records => {
    await orderGate;
    return saveOrder(records);
  };
  const move = runtime.moveTrack("0", 1);
  await flush();
  await runtime.clearLoudnessAnalysisCache();
  const afterClear = runtime.tracks.find(track => track.id === "0");
  releaseOrder();
  await move;

  const afterMove = runtime.tracks.find(track => track.id === "0");
  const durable = (await repository.listTracks()).find(track => track.id === "0");
  assert.equal(afterClear.cacheEpoch, 8);
  assert.equal(afterClear.loudnessAnalysis, null);
  assert.equal(afterMove.cacheEpoch, afterClear.cacheEpoch,
    `reorder cannot restore an older persisted epoch; afterClear=${afterClear.cacheEpoch}, afterMove=${afterMove.cacheEpoch}, durable=${durable.cacheEpoch}`);
  assert.equal(afterMove.loudnessAnalysis, null,
    `reorder cannot restore persisted analysis cleared during its write; afterClear=${JSON.stringify(afterClear.loudnessAnalysis)}, afterMove=${JSON.stringify(afterMove.loudnessAnalysis)}, durable=${JSON.stringify(durable.loudnessAnalysis)}`);
  assert.equal(durable.cacheEpoch, afterMove.cacheEpoch);
  assert.equal(durable.loudnessAnalysis, afterMove.loudnessAnalysis);
  assert.equal(afterMove.trackRevision, durable.trackRevision);
  assert.equal(runtime.catalogRevision, repository.catalogRevision);
  assert.equal(runtime.readModel.get("catalog").revision, repository.catalogRevision);
});

async function assertRuntimeCatalogMatchesRepository(runtime, repository) {
  const snapshot = await repository.catalogSnapshot();
  const durable = [...snapshot.records.values()].sort((left, right) => Number(left.order) - Number(right.order));
  const readModel = runtime.readModel.get("catalog");
  const project = tracks => tracks.map(track => ({
    id: String(track.id),
    order: Number(track.order) || 0,
    duration: Number(track.duration) || 0,
    sourceRevision: Number(track.sourceRevision) || 0,
    cacheEpoch: Number(track.cacheEpoch) || 0,
    sourceIdentity: track.sourceIdentity ?? null,
    loudnessAnalysis: track.loudnessAnalysis ?? null,
    trackRevision: Number(track.trackRevision) || 0,
    catalogRevision: Number(track.catalogRevision) || 0
  }));
  assert.equal(runtime.catalogRevision, snapshot.revision);
  assert.equal(readModel.revision, snapshot.revision);
  assert.deepEqual(project(runtime.tracks), project(durable));
  assert.deepEqual(project(readModel.tracks), project(durable));
}

test("MHR-06 serializes rapid move intents and commits the latest order revision", async t => {
  const { runtime, repository } = await setup(t, { count: 3 });
  const calls = [];
  const firstWrite = deferred();
  const releaseFirstWrite = deferred();
  const saveOrder = repository.saveOrder.bind(repository);
  repository.saveOrder = async (ids, options) => {
    calls.push({ ids: [...ids], revision: options.orderRevision });
    if (calls.length === 1) await releaseFirstWrite.promise;
    const result = await saveOrder(ids, options);
    if (calls.length === 1) firstWrite.resolve(result);
    return result;
  };

  const first = runtime.moveTrack("0", 1);
  const latest = runtime.moveTrack("2", -1);
  await flush();
  assert.equal(calls.length, 1, "one ordered writer owns all overlapping reorder commands");
  assert.deepEqual(runtime.catalogOrderIntentIds, ["1", "2", "0"]);
  releaseFirstWrite.resolve();
  const [firstResult, latestResult] = await Promise.all([first, latest]);
  assert.equal(firstResult, true);
  assert.equal(latestResult, true);
  assert.deepEqual(calls.map(call => call.revision), [1, 2]);
  assert.deepEqual((await repository.listTracks()).map(track => track.id), ["1", "2", "0"]);
  assert.equal(runtime.catalogOrderPersistence.durableRevision, 2);
  await assertRuntimeCatalogMatchesRepository(runtime, repository);
});

test("MHR-06 analysis completion and reorder preserve the latest record in both commit orders", async t => {
  for (const analysisCommitsFirst of [true, false]) {
    const { runtime, repository } = await setup(t, { count: 2 });
    const identity = { known: true, size: 4, lastModified: 17, kind: "native-file" };
    await repository.updateTracks([{ id: "0", sourceIdentity: identity }]);
    await runtime.refreshCatalogFromRepository();
    runtime.resolveTrackAnalysisSource = async () => ({
      url: "asset://music/Track-0.mp3",
      transport: "asset-protocol",
      sourceIdentity: identity,
      sourceIdentityVerified: true
    });
    runtime.backend.decodeAudioSource = async () => ({
      sampleRate: 48000,
      numberOfChannels: 1,
      getChannelData: () => Float32Array.from({ length: 4800 }, () => .1)
    });

    const persistStarted = deferred();
    const releaseAnalysisWrite = deferred();
    const updateTracks = repository.updateTracks.bind(repository);
    repository.updateTracks = async (patches, options) => {
      if (patches.some(patch => patch.id === "0" && patch.loudnessAnalysis?.status === "DONE")) {
        persistStarted.resolve();
        await releaseAnalysisWrite.promise;
      }
      return updateTracks(patches, options);
    };
    const analyzing = runtime.analyzeTrackNow(runtime.tracks.find(track => track.id === "0"));
    await persistStarted.promise;
    if (analysisCommitsFirst) {
      releaseAnalysisWrite.resolve();
      const analysis = await analyzing;
      assert.equal(analysis.status, "DONE");
      assert.equal(await runtime.moveTrack("0", 1), true);
    } else {
      assert.equal(await runtime.moveTrack("0", 1), true);
      releaseAnalysisWrite.resolve();
      const analysis = await analyzing;
      assert.equal(analysis.status, "DONE");
    }
    assert.deepEqual(runtime.tracks.map(track => track.id), ["1", "0"]);
    assert.equal(runtime.tracks.find(track => track.id === "0").loudnessAnalysis.status, "DONE");
    await assertRuntimeCatalogMatchesRepository(runtime, repository);
  }
});

test("MHR-06 duration patches survive both orders around reorder completion", async t => {
  for (const durationFirst of [true, false]) {
    const { runtime, repository } = await setup(t, { count: 2 });
    await repository.updateTracks([{ id: "0", duration: 0 }]);
    await runtime.refreshCatalogFromRepository();
    const track = runtime.tracks.find(item => item.id === "0");
    if (durationFirst) {
      await runtime.persistTrackDuration(track, 222, { sourceRevision: track.sourceRevision || 0, cacheEpoch: track.cacheEpoch || 0 });
      assert.equal(await runtime.moveTrack("0", 1), true);
    } else {
      assert.equal(await runtime.moveTrack("0", 1), true);
      await runtime.persistTrackDuration(track, 222, { sourceRevision: track.sourceRevision || 0, cacheEpoch: track.cacheEpoch || 0 });
    }
    assert.equal(runtime.tracks.find(item => item.id === "0").duration, 222);
    await assertRuntimeCatalogMatchesRepository(runtime, repository);
  }
});

test("MHR-06 cache clear after reorder preserves epoch and removes old analysis", async t => {
  const { runtime, repository } = await setup(t, { count: 2 });
  await repository.updateTracks([{
    id: "0",
    cacheEpoch: 5,
    loudnessAnalysis: { marker: "old", cacheEpoch: 5 }
  }]);
  await runtime.refreshCatalogFromRepository();
  assert.equal(await runtime.moveTrack("0", 1), true);
  await runtime.clearLoudnessAnalysisCache();
  const track = runtime.tracks.find(item => item.id === "0");
  assert.equal(track.cacheEpoch, 6);
  assert.equal(track.loudnessAnalysis, null);
  await assertRuntimeCatalogMatchesRepository(runtime, repository);
});

test("MHR-06 relink and removal racing reorder preserve latest membership and fields", async t => {
  const { runtime, repository } = await setup(t, { count: 3 });
  const saveOrder = repository.saveOrder.bind(repository);
  const gate = deferred();
  const entered = deferred();
  repository.saveOrder = async (ids, options) => {
    entered.resolve();
    await gate.promise;
    return saveOrder(ids, options);
  };
  const move = runtime.moveTrack("2", -1);
  await entered.promise;
  const replacementIdentity = { known: true, size: 9, lastModified: 23, kind: "native-file" };
  const original = runtime.tracks.find(track => track.id === "0");
  await runtime.addTracks([{ ...original, sourceIdentity: replacementIdentity, size: 9, lastModified: 23 }]);
  await runtime.removeTrack("2");
  gate.resolve();
  assert.equal(await move, true);
  assert.deepEqual(runtime.tracks.map(track => track.id), ["0", "1"]);
  const relinked = runtime.tracks.find(track => track.id === "0");
  assert.equal(relinked.sourceIdentity.size, 9);
  assert.equal(relinked.sourceRevision, 1);
  assert.equal(relinked.duration, 0);
  assert.equal(runtime.tracks.some(track => track.id === "2"), false);
  await assertRuntimeCatalogMatchesRepository(runtime, repository);
});

test("MHR-06 stale reorder reply rereads a newer relink and removal snapshot", async t => {
  const { runtime, repository } = await setup(t, { count: 3 });
  const saveOrder = repository.saveOrder.bind(repository);
  const replyGate = deferred();
  const committed = deferred();
  repository.saveOrder = async (ids, options) => {
    const result = await saveOrder(ids, options);
    committed.resolve();
    await replyGate.promise;
    return result;
  };
  const move = runtime.moveTrack("2", -1);
  await committed.promise;
  const replacementIdentity = { known: true, size: 12, lastModified: 24, kind: "native-file" };
  const original = runtime.tracks.find(track => track.id === "0");
  await runtime.addTracks([{ ...original, sourceIdentity: replacementIdentity, size: 12, lastModified: 24 }]);
  await runtime.removeTrack("2");
  replyGate.resolve();
  assert.equal(await move, true);
  assert.deepEqual(runtime.tracks.map(track => track.id), ["0", "1"]);
  const relinked = runtime.tracks.find(track => track.id === "0");
  assert.equal(relinked.sourceIdentity.size, 12);
  assert.equal(relinked.sourceRevision, 1);
  assert.equal(runtime.tracks.some(track => track.id === "2"), false);
  await assertRuntimeCatalogMatchesRepository(runtime, repository);
});

test("MHR-06 rejected order save stays typed and dirty without losing field updates", async t => {
  const { runtime, repository } = await setup(t, { count: 2 });
  await repository.updateTracks([{ id: "0", duration: 0 }]);
  await runtime.refreshCatalogFromRepository();
  await runtime.persistTrackDuration(runtime.tracks[0], 333, {
    sourceRevision: runtime.tracks[0].sourceRevision || 0,
    cacheEpoch: runtime.tracks[0].cacheEpoch || 0
  });
  repository.saveOrder = async () => {
    throw Object.assign(new Error("quota rejected order write"), { name: "QuotaExceededError", code: "MUSIC_PERSISTENCE_QUOTA" });
  };
  assert.equal(await runtime.moveTrack("0", 1), false);
  const orderState = runtime.readModel.get("persistence").catalogOrder;
  assert.equal(orderState.status, "failed");
  assert.equal(orderState.dirtyRevision, 1);
  assert.equal(orderState.durableRevision, 0);
  assert.equal(orderState.lastSaveError.name, "MusicCatalogOrderWriteError");
  assert.equal(orderState.lastSaveError.code, "MUSIC_CATALOG_ORDER_QUOTA");
  assert.equal(runtime.catalogOrderIntentIds.join(","), "1,0");
  assert.equal(runtime.tracks.find(track => track.id === "0").duration, 333);
  assert.equal(await runtime.removeTrack("1"), true);
  assert.deepEqual(runtime.catalogOrderIntentIds, ["0"]);
  assert.deepEqual(runtime.tracks.map(track => track.id), ["0"]);
  assert.equal(runtime.tracks[0].duration, 333);
  await assertRuntimeCatalogMatchesRepository(runtime, repository);
});

test("R6a: explicit enable preserves an actually running BGM loop until the 150ms handoff endpoint", async t => {
  const source = delayedSource(t);
  const sourceStarted = deferred();
  const bgm = new AudibleBgmLoop();
  const fake = new FakeMonotonicClock();
  const { runtime, adapter, runEpoch } = await setup(t, {
    clock: { ...fake.timerPort(), isVisible: () => true },
    resolver: async () => {
      sourceStarted.resolve();
      return source.promise;
    },
    onPolicyChange: connectReviewBgmPolicy(bgm),
    getGameBgmFacts: () => bgm.facts()
  });
  await runtime.enable(false);
  await adapter.floorCommitted("F1", { runEpoch, floor: 1 });
  bgm.start();
  const originalHandle = bgm.audibleHandle;
  assert.ok(originalHandle?.playing, "fixture starts with a live and audible game-BGM loop handle");

  runtime.onLoadingChange = loading => loading
    ? adapter.notifyPlaybackDemand(loading.source)
    : adapter.reconcilePolicy();
  const enabling = runtime.enable(true);
  await sourceStarted.promise;
  await flush();

  assert.equal(adapter.policySnapshot().gameBgmSuppressed, false,
    `explicit enable cannot hide an already audible BGM while source is pending; suppressed=${adapter.policySnapshot().gameBgmSuppressed}, originalHandlePlaying=${originalHandle.playing}, bgmStops=${bgm.stopCalls}, bgmPlays=${bgm.playCalls}`);
  assert.equal(originalHandle.playing, true);
  assert.equal(bgm.stopCalls, 0, "loading grace cannot stop and later restart the existing BGM");
  assert.equal(bgm.playCalls, 1, "retry/loading policy cannot create another BGM loop");
  assert.equal(adapter.policySnapshot().graceActive, false, "an explicit enable does not acquire run-start grace");

  for (const [label, elapsed] of [["100ms", 100], ["700ms", 600], ["800ms", 100], ["20s", 19_200]]) {
    await fake.advanceBy(elapsed);
    const pendingPolicy = adapter.policySnapshot();
    assert.equal(pendingPolicy.gameBgmSuppressed, false, `${label} source wait keeps the existing BGM as output owner`);
    assert.equal(originalHandle.playing, true, `${label} source wait leaves the same BGM handle alive`);
    assert.equal(bgm.stopCalls, 0, `${label} source wait does not stop BGM before readiness`);
    assert.equal(bgm.playCalls, 1, `${label} source wait does not create a duplicate BGM loop`);
    assert.equal(pendingPolicy.graceActive, false, `${label} explicit-enable wait has no startup grace owner`);
  }

  source.resolve({ url: "review://late", needsRevoke: false });
  await enabling;
  assert.equal(runtime.playing, true);
  assert.equal(bgm.stopCalls, 0, "the existing BGM handle stays alive during the handoff ramp");
  assert.equal(bgm.playCalls, 1);
  await fake.advanceBy(75);
  await flush();
  assert.ok(bgm.gainAutomation.some(value => value > 0 && value < 1), `the game-BGM bus follows the arbiter's finite gain ramp; samples=${JSON.stringify(bgm.gainAutomation)}`);
  await fake.advanceBy(75);
  await flush();
  assert.equal(bgm.stopCalls, 1, "the old game-BGM handle is stopped once at the handoff endpoint");
  assert.equal(bgm.playCalls, 1, "handoff and retries do not create another BGM loop");
  assert.equal(bgm.audibleHandle, null);
  assert.equal(runtime.backend.busGains.get("user-music"), runtime.settings.volume,
    "the user-music bus reaches its single configured volume after the shared handoff");
});

test("R6b: the 750ms BGM grace clock accumulates visible time only", async t => {
  const fake = new FakeMonotonicClock();
  const source = delayedSource(t);
  const sourceStarted = deferred();
  const bgm = new AudibleBgmLoop();
  const { runtime, adapter, runEpoch } = await setup(t, {
    clock: { ...fake.timerPort(), isVisible: () => true },
    resolver: async () => {
      sourceStarted.resolve();
      return source.promise;
    },
    onPolicyChange: connectReviewBgmPolicy(bgm),
    getGameBgmFacts: () => bgm.facts()
  });
  let loadingGraceResult = null;
  runtime.onLoadingChange = loading => loading
    ? (loadingGraceResult = adapter.notifyPlaybackDemand(loading.source))
    : adapter.reconcilePolicy();
  const starting = adapter.floorCommitted("F1", { runEpoch, floor: 1 });
  await sourceStarted.promise;
  await flush();
  const initialEpisodeId = adapter.snapshot().graceEpisodeId;
  assert.ok(initialEpisodeId, "the saved-ON run-start pending demand owns one stable episode");
  assert.equal(adapter.notifyPlaybackDemand("stale-loading", {
    requestId: runtime.pendingPlayback.id + 1,
    demandId: runtime.playbackDemand.id
  }), false, "a stale loading callback cannot acquire the current demand's grace owner");
  assert.equal(adapter.snapshot().graceEpisodeId, initialEpisodeId);

  await fake.advanceBy(100);
  adapter.updateHostFacts({ visible: false });
  await fake.advanceBy(1000);
  adapter.updateHostFacts({ visible: true });

  assert.equal(adapter.policySnapshot().graceActive, true,
    `hidden wall time does not consume the visible grace budget; visibleMs=100, wallMs=1100, loadingGraceResult=${loadingGraceResult}, grace=${adapter.snapshot().graceEpisodeId}/${adapter.snapshot().graceRemainingMs}, demand=${JSON.stringify(runtime.playbackDemand)}, pendingState=${runtime.pendingPlayback?.state}, owner=${adapter.policySnapshot().outputOwner}, intent=${adapter.policySnapshot().intent}, bgmStarted=${bgm.facts().started}`);
  assert.equal(adapter.snapshot().graceRemainingMs, 650);
  const episodeId = adapter.snapshot().graceEpisodeId;
  for (let index = 0; index < 5; index += 1) adapter.notifyPlaybackDemand("retry-spam");
  assert.equal(adapter.snapshot().graceEpisodeId, episodeId);
  assert.equal(adapter.snapshot().graceRemainingMs, 650, "retry notifications retain the same grace episode and budget");
  await fake.advanceBy(649);
  assert.equal(adapter.policySnapshot().graceActive, true);
  assert.equal(bgm.playCalls, 0);
  await fake.advanceBy(1);
  await flush();
  assert.equal(adapter.policySnapshot().graceActive, false);
  assert.equal(adapter.policySnapshot().gameBgmSuppressed, false);
  assert.equal(bgm.playCalls, 1, "the run-start fallback creates one BGM loop after 750 visible milliseconds");

  source.resolve({ url: "review://late", needsRevoke: false });
  await starting;
  await fake.advanceBy(150);
  await flush();
  assert.equal(bgm.playCalls, 1, "late user-music readiness crosses to the same BGM owner without recreating its loop");

  for (const delayMs of [100, 700]) {
    const shortClock = new FakeMonotonicClock();
    const shortSource = delayedSource(t);
    const shortSourceStarted = deferred();
    const shortBgm = new AudibleBgmLoop();
    const short = await setup(t, {
      clock: { ...shortClock.timerPort(), isVisible: () => true },
      resolver: async () => {
        shortSourceStarted.resolve();
        return shortSource.promise;
      },
      onPolicyChange: connectReviewBgmPolicy(shortBgm),
      getGameBgmFacts: () => shortBgm.facts()
    });
    short.runtime.onLoadingChange = loading => loading
      ? short.adapter.notifyPlaybackDemand(loading.source)
      : short.adapter.reconcilePolicy();
    const shortStarting = short.adapter.floorCommitted("F1", { runEpoch: short.runEpoch, floor: 1 });
    await shortSourceStarted.promise;
    await flush();
    assert.equal(short.adapter.snapshot().graceRemainingMs, 750);
    await shortClock.advanceBy(delayMs);
    shortSource.resolve({ url: `review://ready-${delayMs}`, needsRevoke: false });
    await shortStarting;
    await shortClock.advanceBy(150);
    await flush();
    assert.equal(shortBgm.playCalls, 0, `${delayMs}ms successful run-start source does not create a BGM loop`);
    assert.equal(short.adapter.snapshot().graceEpisodeId, null, `${delayMs}ms successful source ends its startup episode`);
    assert.ok(short.runtime.handle?.element?.paused === false, `${delayMs}ms source succeeds on its real user-music handle`);
  }
});
