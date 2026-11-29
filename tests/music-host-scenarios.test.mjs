import assert from "node:assert/strict";
import test from "node:test";

import { createMusicHostHarness, FakeMonotonicClock } from "./music-host-harness-support.mjs";
import { createMusicHostAdapter, musicControlOutcome, musicControlOutcomeMessage, musicLoadingBlocksGameInput } from "../src/audio3/music-host-adapter.js";
import { AudioSceneRuntime3 } from "../src/audio3/audio-scene.js";
import { ModAudioManager3 } from "../src/audio3/audio-manager.js";
import { CoreAudioProvider } from "../src/audio3/core-audio.js";
import { MemoryMusicLibraryRepository } from "../src/audio3/music-library.js";
import { MusicPlayerRuntime } from "../src/audio3/music-player.js";
import { RecoveryPlanner, SourceHealth } from "../src/audio3/music-recovery.js";

class ScenarioBackend {
  constructor({ failPlayAttempts = 0, playEvents = [], playError = null } = {}) {
    this.plays = [];
    this.stops = [];
    this.busGains = new Map();
    this.failPlayAttempts = failPlayAttempts;
    this.playEvents = playEvents;
    this.playError = playError;
  }
  async play(url, options = {}) {
    this.playEvents.push(`backend-play:${url}`);
    if (this.failPlayAttempts > 0) {
      this.failPlayAttempts -= 1;
      const error = this.playError || new Error("media play rejected by user agent");
      if (!this.playError) error.name = "NotAllowedError";
      throw error;
    }
    const element = {
      paused: false,
      currentTime: 0,
      duration: 30,
      playCalls: 0,
      async play() { this.playCalls += 1; this.paused = false; },
      pause() { this.paused = true; }
    };
    const handle = { url, options, element, ended: false };
    this.plays.push(handle);
    return handle;
  }
  async stop(handle) { handle.ended = true; this.stops.push(handle); }
  onEnded(handle, callback, onError) { handle.onEnded = callback; handle.onError = onError; }
  onMediaPause(handle, callback) { handle.onMediaPause = callback; }
  setBusGain(bus, value) { this.busGains.set(bus, value); }
  configureUserMusicEffects() {}
  setTrackNormalizationGain() {}
  deEsserReduction() { return 0; }
}

class DeferredStopScenarioBackend extends ScenarioBackend {
  constructor() {
    super();
    this.stopCalls = [];
    this.stopOwners = new Map();
  }

  stop(handle, options = {}) {
    this.stops.push(handle);
    this.stopCalls.push({ handle, ...options });
    if (options.immediate) {
      handle.audible = false;
      handle.outputGain = 0;
    }
    let owner = this.stopOwners.get(handle);
    if (!owner) {
      let resolve;
      const promise = new Promise(done => { resolve = done; });
      owner = { promise, resolve, settled: false };
      this.stopOwners.set(handle, owner);
    }
    return owner.promise;
  }

  release(handle) {
    const owner = this.stopOwners.get(handle);
    if (!owner || owner.settled) return false;
    owner.settled = true;
    handle.ended = true;
    handle.audible = false;
    owner.resolve();
    return true;
  }
}

async function createScenarioPlayer({ trackCount = 1, changeOnFloor = true, separateFolders = false, backend: backendOverride = null, resolveTrackSource = null, clock = null } = {}) {
  const repository = new MemoryMusicLibraryRepository();
  const tracks = Array.from({ length: trackCount }, (_, index) => ({
    id: `track-${String.fromCharCode(97 + index)}`,
    name: `Track ${String.fromCharCode(65 + index)}`,
    relativePath: `Track ${String.fromCharCode(65 + index)}.mp3`,
    size: 4,
    duration: 30,
    order: index,
    ...(separateFolders ? { folderId: `folder-${index}` } : {})
  }));
  await repository.addTracks(tracks);
  repository.settings = { enabled: true, currentTrackId: tracks[0]?.id || null, changeOnFloor };
  const backend = backendOverride || new ScenarioBackend();
  const runtime = new MusicPlayerRuntime({
    backend,
    repository,
    clock,
    resolveTrackSource: resolveTrackSource || (async track => ({ url: `test-audio://${track.id}`, needsRevoke: false }))
  });
  await runtime.initialize();
  return { runtime, backend };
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

async function flushHostScenarioMicrotasks(count = 24) {
  for (let index = 0; index < count; index += 1) await Promise.resolve();
}

async function closeScenarioPlayer(runtime) {
  await runtime.dispose();
}

test("host harness injects a controllable monotonic clock and backend/BGM observations", async () => {
  let harnessPorts;
  const harness = createMusicHostHarness({
    runtime: { label: "injected-runtime" },
    createAdapter: ports => {
      harnessPorts = ports;
      ports.observeBackend("play-requested", { trackId: "track-a" });
      ports.observeBgm("suppression-requested", { suppressed: true });
      ports.clock.setTimeout(() => ports.observeBackend("ready", { trackId: "track-a" }), 700);
      return { injected: true };
    },
  });

  assert.equal(harness.adapter.injected, true);
  assert.equal(harnessPorts.runtime.label, "injected-runtime");
  assert.deepEqual(harness.observations.backend.map(entry => entry.event), ["play-requested"]);
  assert.deepEqual(harness.observations.bgm.map(entry => entry.event), ["suppression-requested"]);

  await harness.clock.advanceBy(699);
  assert.equal(harness.observations.backend.length, 1);
  await harness.clock.advanceBy(1);
  assert.deepEqual(harness.observations.backend.map(entry => [entry.event, entry.at]), [
    ["play-requested", 0],
    ["ready", 700],
  ]);
  assert.equal(harness.observations.order.length, 3);
});

test("host harness lets each generation request settle once as success or abort", async () => {
  const harness = createMusicHostHarness();
  const committed = harness.generation.begin({ transitionId: 11, floorKey: "2F" });
  const aborted = harness.generation.begin({ transitionId: 12, floorKey: "3F" });

  assert.equal(harness.generation.commit(committed.requestId, { floorKey: "2F" }), true);
  assert.equal(harness.generation.commit(committed.requestId, { floorKey: "wrong-late-commit" }), false);
  assert.equal(harness.generation.abort(aborted.requestId, "paint-stale"), true);
  assert.equal(harness.generation.commit(aborted.requestId, { floorKey: "3F" }), false);

  assert.deepEqual(await committed.promise, {
    requestId: committed.requestId,
    status: "COMMITTED",
    value: { floorKey: "2F" },
  });
  assert.deepEqual(await aborted.promise, {
    requestId: aborted.requestId,
    status: "ABORTED",
    reason: "paint-stale",
  });
  assert.deepEqual(harness.observations.generation.map(entry => [entry.event, entry.at]), [
    ["requested", 0],
    ["requested", 0],
    ["committed", 0],
    ["aborted", 0],
  ]);
  assert.equal(harness.generation.getRequest(committed.requestId).state, "COMMITTED");
  assert.equal(harness.generation.getRequest(aborted.requestId).state, "ABORTED");
});

test("fake clock does not block on an async timer handler awaiting a later host event", async () => {
  const harness = createMusicHostHarness();
  let releaseHostEvent;
  let handlerFinished = false;
  const hostEvent = new Promise(resolve => {
    releaseHostEvent = resolve;
  });

  harness.clock.setTimeout(async () => {
    await hostEvent;
    handlerFinished = true;
  }, 10);
  await harness.clock.advanceBy(10);
  assert.equal(handlerFinished, false);

  releaseHostEvent();
  await Promise.resolve();
  await Promise.resolve();
  assert.equal(handlerFinished, true);
});

test("HS-01 returning to title from a paused game starts music on continue without Next", async () => {
  const { runtime, backend } = await createScenarioPlayer();
  let nextCalls = 0;
  const next = runtime.next.bind(runtime);
  runtime.next = (...args) => { nextCalls += 1; return next(...args); };
  const harness = createMusicHostHarness({
    runtime,
    createAdapter: ports => createMusicHostAdapter({ runtime: ports.runtime })
  });
  const adapter = harness.adapter;

  const firstEpoch = adapter.beginRun();
  const firstFloor = await adapter.floorCommitted("normal:W:1:1:101", { runEpoch: firstEpoch, floor: 1 });
  assert.equal(firstFloor.outcome, "COMMITTED");
  assert.equal(firstFloor.duplicate, false);
  assert.equal(backend.plays.length, 1);
  assert.equal(nextCalls, 0);

  adapter.setPhase("paused");
  adapter.updateHostFacts({ scenePaused: true, sequencePaused: true, userAudioPauseMode: "pause" });
  assert.equal(runtime.paused, true);
  await adapter.enterTerminal("title");
  const continueEpoch = adapter.beginRun();
  assert.ok(continueEpoch > firstEpoch);
  assert.equal(adapter.snapshot().scenePaused, false);
  assert.equal(adapter.snapshot().sequencePaused, false);
  assert.equal(runtime.paused, false);
  await adapter.floorCommitted("normal:W:1:1:101", { runEpoch: continueEpoch, floor: 1 });
  assert.equal(backend.plays.length, 2);
  assert.equal(nextCalls, 0);
  await closeScenarioPlayer(runtime);
});

test("the paused game's music detail screens continue a natural track end and allow replacement", async () => {
  for (const trackCount of [1, 3]) {
    const { runtime, backend } = await createScenarioPlayer({ trackCount, separateFolders: true });
    const adapter = createMusicHostAdapter({ runtime });
    const runEpoch = adapter.beginRun();
    await adapter.floorCommitted("floor-1", { runEpoch, floor: 1 });
    adapter.setPhase("paused");
    adapter.updateHostFacts({ scenePaused: true, userAudioPauseMode: "pause" });
    adapter.enterMusicUI("music-player");
    adapter.enterMusicUI("music-eq");
    const first = backend.plays[0];
    first.ended = true;
    await first.onEnded();
    assert.equal(adapter.snapshot().scenePaused, true);
    assert.equal(adapter.snapshot().hostPhase, "musicUI");
    assert.equal(runtime.activeTrackId, trackCount === 1 ? "track-a" : "track-b");
    assert.equal(backend.plays.length, 2);
    assert.equal(runtime.physicalReadinessSnapshot().ready, true);
    adapter.leaveMusicUI("music-eq");
    if (trackCount > 1) {
      await runtime.removeFolder("folder-1");
      assert.equal(runtime.activeTrackId, "track-a");
      runtime.setUserPaused(true);
      await runtime.removeTrack("track-a");
      assert.equal(runtime.activeTrackId, null);
      assert.equal(runtime.userPaused, true);
      assert.equal(backend.plays.length, 3);
    }
    adapter.leaveMusicUI("music-player");
    assert.equal(adapter.snapshot().hostPhase, "paused");
    assert.equal(adapter.snapshot().scenePaused, true);
    await closeScenarioPlayer(runtime);
  }
});

test("held launch tries a healthy fallback without publishing the failed selection", async () => {
  const playError = new Error("cannot decode selected track");
  playError.name = "NotSupportedError";
  const backend = new ScenarioBackend({ failPlayAttempts: 1, playError });
  const { runtime } = await createScenarioPlayer({ trackCount: 2, backend });
  const adapter = createMusicHostAdapter({ runtime });
  const runEpoch = adapter.beginRun();
  const launch = adapter.proposeFloorTransition({ intent: "launch", floor: 1, floorKey: "floor-1", generationRequestId: 1 });
  const owner = { runEpoch, transitionId: launch.transitionId, generationRequestId: 1 };
  void adapter.prepareFloorTransition(launch.transitionId, { floor: 1 });
  await adapter.floorCommitted(launch.proposedFloorKey, { ...owner, floor: 1, deferPlaying: true });
  await runtime.pendingPlayback?.promise;
  await runtime.pendingPlayback?.promise;
  assert.deepEqual(backend.playEvents, ["backend-play:test-audio://track-a", "backend-play:test-audio://track-b"]);
  assert.equal(runtime.settings.currentTrackId, "track-a");
  assert.equal(adapter.floorPlaybackReadiness(owner).ready, true);
  assert.equal(adapter.finishFloorPlayback(owner), true);
  assert.equal(runtime.settings.currentTrackId, "track-b");
  assert.deepEqual(runtime.history, []);
  await closeScenarioPlayer(runtime);
});

test("legacy same-floor recovery keeps the selected song and can be bypassed while waiting", async () => {
  const { runtime, backend } = await createScenarioPlayer({ trackCount: 2 });
  const adapter = createMusicHostAdapter({ runtime });
  const runEpoch = adapter.beginRun();
  const initialFloor = await adapter.floorCommitted("floor-1", { runEpoch, floor: 1 });
  await runtime.stopActive(runtime.handle);
  adapter.setPhase("transition");
  await adapter.sameFloorRegenerated({ floorKey: "floor-1", floor: 1 });
  assert.equal(adapter.floorPlaybackReadiness({ runEpoch }).ready, true);
  assert.deepEqual(backend.plays.map(handle => handle.url), ["test-audio://track-a", "test-audio://track-a"]);
  assert.deepEqual(runtime.history, []);
  const bypass = adapter.continueWithGameBgm({ runEpoch, committedFloorId: initialFloor.committedFloorId, transitionId: null });
  assert.equal(bypass.accepted, true);
  assert.equal(adapter.floorPlaybackReadiness({ runEpoch }).outcome, "BYPASSED");
  assert.equal(adapter.finishFloorPlayback({ runEpoch }), true);
  await closeScenarioPlayer(runtime);
});

test("a new World holds transition for physical playback and publishes navigation only on finish", async () => {
  const nextSource = deferred();
  const startedReading = deferred();
  let delayedReads = 0;
  const { runtime, backend } = await createScenarioPlayer({
    trackCount: 2,
    resolveTrackSource: async track => {
      if (track.id === "track-b" && ++delayedReads === 1) {
        startedReading.resolve();
        return nextSource.promise;
      }
      return { url: `test-audio://${track.id}`, needsRevoke: false };
    }
  });
  const adapter = createMusicHostAdapter({ runtime });
  const launchEpoch = adapter.beginRun();
  const launch = adapter.proposeFloorTransition({ intent: "launch", floor: 1, floorKey: "adventure:world-a", generationRequestId: 1 });
  const launchOwner = { runEpoch: launchEpoch, transitionId: launch.transitionId, generationRequestId: 1 };
  void adapter.prepareFloorTransition(launch.transitionId, { floor: 1 });
  await adapter.floorCommitted(launch.proposedFloorKey, { ...launchOwner, floor: 1, deferPlaying: true });
  await runtime.pendingPlayback?.promise;
  assert.equal(adapter.finishFloorPlayback(launchOwner), true);
  assert.equal(runtime.activeTrackId, "track-a", "launch does not advance an enabled playlist");

  const runEpoch = adapter.beginRun({ intent: "next-world" });
  assert.ok(runEpoch > launchEpoch);
  const proposal = adapter.proposeFloorTransition({ intent: "next-world", floor: 1, floorKey: "adventure:world-b", generationRequestId: 2 });
  const owner = { runEpoch, transitionId: proposal.transitionId, generationRequestId: 2 };
  void adapter.prepareFloorTransition(proposal.transitionId, { floor: 1 });
  await adapter.floorCommitted(proposal.proposedFloorKey, { ...owner, floor: 1, deferPlaying: true });
  await startedReading.promise;
  const pending = runtime.pendingPlayback;
  assert.equal(adapter.snapshot().hostPhase, "transition");
  assert.equal(adapter.floorPlaybackReadiness(owner).ready, false, "prior track cannot satisfy a new track's receipt");
  assert.equal(adapter.finishFloorPlayback(owner), false);
  assert.deepEqual(runtime.history, []);
  assert.equal(adapter.cancelFloorPlayback(owner), true);
  nextSource.resolve({ url: "test-audio://stale-track-b", needsRevoke: false });
  assert.equal(await pending.promise, false);
  assert.equal(adapter.snapshot().committedFloorKey, "adventure:world-a");
  assert.equal(adapter.floorPlaybackReadiness(owner).outcome, "CANCELLED");
  assert.equal(backend.plays.length, 1);

  const retry = adapter.proposeFloorTransition({ intent: "next-world", floor: 1, floorKey: "adventure:world-b", generationRequestId: 3 });
  const retryOwner = { runEpoch, transitionId: retry.transitionId, generationRequestId: 3 };
  void adapter.prepareFloorTransition(retry.transitionId, { floor: 1 });
  await adapter.floorCommitted(retry.proposedFloorKey, { ...retryOwner, floor: 1, deferPlaying: true });
  await runtime.pendingPlayback?.promise;
  assert.equal(adapter.snapshot().hostPhase, "transition");
  assert.equal(adapter.floorPlaybackReadiness(retryOwner).media.readiness.ready, true);
  assert.equal(runtime.activeTrackId, "track-b");
  assert.equal(runtime.settings.currentTrackId, "track-a");
  assert.deepEqual(runtime.history, []);
  assert.equal(adapter.finishFloorPlayback(retryOwner), true);
  assert.equal(adapter.snapshot().hostPhase, "playing");
  assert.equal(runtime.settings.currentTrackId, "track-b");
  assert.deepEqual(runtime.history, ["track-a"]);
  assert.equal(backend.plays.length, 2);
  await closeScenarioPlayer(runtime);
});

test("HS-04 proposed next floor changes no selection/history/shuffle/audio before generation, then commits once", async () => {
  const { runtime, backend } = await createScenarioPlayer({ trackCount: 2, changeOnFloor: true });
  const harness = createMusicHostHarness({
    runtime,
    createAdapter: ports => createMusicHostAdapter({ runtime: ports.runtime, clock: ports.clock })
  });
  const adapter = harness.adapter;
  const runEpoch = adapter.beginRun();
  await adapter.floorCommitted("normal:W:1:1:101", { runEpoch, floor: 1 });
  assert.equal(backend.plays.length, 1);
  const before = {
    selected: runtime.settings.currentTrackId,
    history: [...runtime.history],
    shuffle: [...runtime.shuffleBag],
    lastFloorKey: runtime.lastFloorKey,
    committedFloorId: adapter.snapshot().committedFloorId,
    committedFloorKey: adapter.snapshot().committedFloorKey,
    plays: backend.plays.length
  };

  const proposal = adapter.proposeFloorTransition({ floorKey: "normal:W:1:2:202", floor: 2, source: "stairs" });
  assert.ok(proposal);
  assert.equal(runtime.settings.currentTrackId, before.selected);
  assert.deepEqual(runtime.history, before.history);
  assert.deepEqual(runtime.shuffleBag, before.shuffle);
  assert.equal(runtime.lastFloorKey, before.lastFloorKey);
  assert.equal(adapter.snapshot().committedFloorId, before.committedFloorId);
  assert.equal(adapter.snapshot().committedFloorKey, before.committedFloorKey);
  assert.equal(backend.plays.length, before.plays);

  const preparation = await adapter.prepareFloorTransition(proposal.transitionId, {
    floorKey: proposal.proposedFloorKey, floor: 2, modal: true
  });
  assert.equal(preparation.outcome, "PREPARED");
  assert.equal(runtime.settings.currentTrackId, before.selected);
  assert.deepEqual(runtime.history, before.history);
  assert.deepEqual(runtime.shuffleBag, before.shuffle);
  assert.equal(backend.plays.length, before.plays, "source preparation is silent until generation commits");

  const generation = harness.generation.begin({ transitionId: proposal.transitionId, floorKey: proposal.proposedFloorKey });
  assert.equal(adapter.bindFloorGeneration(proposal.transitionId, generation.requestId), true);
  assert.equal(harness.generation.commit(generation.requestId, { floorKey: proposal.proposedFloorKey }), true);
  await generation.promise;
  const committed = await adapter.commitFloorTransition(proposal.transitionId, {
    floorKey: proposal.proposedFloorKey,
    floor: 2,
    generationRequestId: generation.requestId,
    source: "stairs"
  });
  assert.equal(committed.outcome, "PREPARED");
  const candidatePlayback = runtime.pendingPlayback?.promise;
  if (candidatePlayback) await candidatePlayback;
  assert.equal(runtime.settings.currentTrackId, "track-b");
  assert.deepEqual(runtime.history, ["track-a"]);
  assert.equal(adapter.snapshot().committedFloorId, before.committedFloorId + 1);
  assert.equal(adapter.snapshot().committedFloorKey, proposal.proposedFloorKey);
  assert.equal(backend.plays.length, 2);

  const duplicate = await adapter.commitFloorTransition(proposal.transitionId, {
    floorKey: proposal.proposedFloorKey,
    floor: 2,
    generationRequestId: generation.requestId
  });
  assert.equal(duplicate.duplicate, true);
  assert.equal(runtime.settings.currentTrackId, "track-b");
  assert.deepEqual(runtime.history, ["track-a"]);
  assert.equal(backend.plays.length, 2);
  await closeScenarioPlayer(runtime);
});

test("HS-05 generation abort preserves committed floor and bypass; stale late commit is rejected", async () => {
  const { runtime, backend } = await createScenarioPlayer({ trackCount: 2, changeOnFloor: true });
  const harness = createMusicHostHarness({
    runtime,
    createAdapter: ports => createMusicHostAdapter({ runtime: ports.runtime, clock: ports.clock })
  });
  const adapter = harness.adapter;
  const runEpoch = adapter.beginRun();
  await adapter.floorCommitted("normal:W:1:1:101", { runEpoch, floor: 1 });
  const committedFloorId = adapter.snapshot().committedFloorId;
  await runtime.stopAll({ reason: "test-bypass" });
  adapter.setBypass(1);
  const proposal = adapter.proposeFloorTransition({ floorKey: "normal:W:1:2:202", floor: 2 });
  const generation = harness.generation.begin({ transitionId: proposal.transitionId });
  adapter.bindFloorGeneration(proposal.transitionId, generation.requestId);
  assert.equal(harness.generation.abort(generation.requestId, "stale-paint"), true);
  await generation.promise;
  assert.equal(adapter.abortFloorTransition(proposal.transitionId, "stale-paint"), true);
  assert.equal((await adapter.commitFloorTransition(proposal.transitionId, {
    floorKey: proposal.proposedFloorKey,
    floor: 2,
    generationRequestId: generation.requestId
  })).outcome, "CANCELLED");
  assert.equal(adapter.snapshot().committedFloorId, committedFloorId);
  assert.equal(adapter.snapshot().committedFloorKey, "normal:W:1:1:101");
  assert.equal(adapter.isBypassed(1), true);
  assert.equal(runtime.settings.currentTrackId, "track-a");
  assert.equal(runtime.lastFloorKey, "normal:W:1:1:101");
  assert.equal(backend.plays.length, 1);
  await closeScenarioPlayer(runtime);
});

test("HS-05 explicit B selection superseding an in-flight floor proposal survives floor commit", async () => {
  const { runtime, backend } = await createScenarioPlayer({ trackCount: 2, changeOnFloor: true });
  const adapter = createMusicHostAdapter({ runtime });
  const runEpoch = adapter.beginRun();
  await adapter.floorCommitted("normal:W:1:1:101", { runEpoch, floor: 1 });
  const proposal = adapter.proposeFloorTransition({ floorKey: "normal:W:1:2:202", floor: 2 });
  await runtime.select("track-b", { source: "manual-select", userInitiated: true, modal: false });
  const committed = await adapter.commitFloorTransition(proposal.transitionId, {
    floorKey: proposal.proposedFloorKey,
    floor: 2,
    source: "stairs"
  });
  assert.equal(committed.selectionSuperseded, true);
  assert.equal(runtime.settings.currentTrackId, "track-b");
  assert.deepEqual(runtime.history, ["track-a"]);
  assert.equal(backend.plays.length, 2);
  await closeScenarioPlayer(runtime);
});

test("HS-06 same-floor death regeneration retains floor identity and restarts only the selected track", async () => {
  const { runtime, backend } = await createScenarioPlayer({ trackCount: 2, changeOnFloor: true });
  const adapter = createMusicHostAdapter({ runtime });
  const runEpoch = adapter.beginRun();
  await adapter.floorCommitted("normal:W:1:1:101", { runEpoch, floor: 1 });
  const committedFloorId = adapter.snapshot().committedFloorId;
  let nextCalls = 0;
  const next = runtime.next.bind(runtime);
  runtime.next = (...args) => { nextCalls += 1; return next(...args); };
  // Death regeneration retires the current handle without expressing a user StopAll intent.
  await runtime.stopActive(runtime.handle, { reason: "death-regeneration" });
  const regenerated = await adapter.sameFloorRegenerated({ floorKey: "normal:W:1:1:101", floor: 1 });
  assert.equal(regenerated.outcome, "COMMITTED");
  assert.equal(adapter.snapshot().committedFloorId, committedFloorId);
  assert.equal(runtime.settings.currentTrackId, "track-a");
  assert.equal(runtime.lastFloorKey, "normal:W:1:1:101");
  assert.equal(backend.plays.length, 2);
  assert.equal(nextCalls, 0);
  await adapter.sameFloorRegenerated({ floorKey: "normal:W:1:1:101", floor: 1 });
  assert.equal(backend.plays.length, 2);
  assert.equal(nextCalls, 0);
  await closeScenarioPlayer(runtime);
});

test("HS-07 changeOnFloor=false starts the same selected track once after materialization", async () => {
  const { runtime, backend } = await createScenarioPlayer({ trackCount: 2, changeOnFloor: false });
  const adapter = createMusicHostAdapter({ runtime });
  const runEpoch = adapter.beginRun();
  await adapter.floorCommitted("normal:W:1:1:101", { runEpoch, floor: 1 });
  const committedFloorId = adapter.snapshot().committedFloorId;
  // Floor handoff cleanup does not carry the user's StopAll intent.
  await runtime.stopActive(runtime.handle, { reason: "floor-handoff-without-active" });
  let nextCalls = 0;
  const next = runtime.next.bind(runtime);
  runtime.next = (...args) => { nextCalls += 1; return next(...args); };
  const proposal = adapter.proposeFloorTransition({ floorKey: "normal:W:1:2:202", floor: 2 });
  assert.equal(runtime.settings.currentTrackId, "track-a");
  assert.equal(adapter.snapshot().committedFloorId, committedFloorId);
  assert.equal(backend.plays.length, 1);
  const preparation = await adapter.prepareFloorTransition(proposal.transitionId, {
    floorKey: proposal.proposedFloorKey, floor: 2, modal: true
  });
  assert.equal(preparation.outcome, "PREPARED");
  assert.equal(backend.plays.length, 1, "restarting the same selected track is gated behind generation");
  assert.equal(adapter.bindFloorGeneration(proposal.transitionId, 17), true);
  const commit = await adapter.commitFloorTransition(proposal.transitionId, {
    floorKey: proposal.proposedFloorKey, floor: 2, generationRequestId: 17
  });
  assert.equal(commit.outcome, "PREPARED");
  const candidatePlayback = runtime.pendingPlayback?.promise;
  if (candidatePlayback) await candidatePlayback;
  assert.equal(runtime.settings.currentTrackId, "track-a");
  assert.equal(adapter.snapshot().committedFloorId, committedFloorId + 1);
  assert.equal(backend.plays.length, 2);
  assert.equal(nextCalls, 0);
  await adapter.commitFloorTransition(proposal.transitionId, { floorKey: proposal.proposedFloorKey, floor: 2 });
  assert.equal(backend.plays.length, 2);
  assert.equal(nextCalls, 0);
  await closeScenarioPlayer(runtime);
});

test("HS-09 manual pause survives game resume and auto floor, while explicit Next resumes", async () => {
  const { runtime, backend } = await createScenarioPlayer({ trackCount: 3, changeOnFloor: true });
  const adapter = createMusicHostAdapter({ runtime });
  const runEpoch = adapter.beginRun();
  await adapter.floorCommitted("normal:W:1:1:101", { runEpoch, floor: 1 });
  assert.equal(backend.plays.length, 1);

  runtime.setUserPaused(true);
  assert.equal(runtime.userPaused, true);
  adapter.updateHostFacts({ scenePaused: true, sequencePaused: true });
  adapter.updateHostFacts({ scenePaused: false, sequencePaused: false });
  assert.equal(runtime.userPaused, true);
  assert.equal(backend.busGains.get("user-music"), 0);

  await adapter.floorCommitted("normal:W:1:2:202", { runEpoch, floor: 2, source: "stairs" });
  assert.equal(runtime.settings.currentTrackId, "track-b");
  assert.equal(runtime.userPaused, true);
  assert.equal(runtime.playing, false);
  assert.equal(backend.busGains.get("user-music"), 0);

  await runtime.next({ source: "manual-next", userInitiated: true });
  assert.equal(runtime.settings.currentTrackId, "track-c");
  assert.equal(runtime.userPaused, false);
  assert.equal(runtime.playing, true);
  assert.equal(backend.busGains.get("user-music"), runtime.settings.volume);
  await closeScenarioPlayer(runtime);
});

test("HS-10 MOD scene pause stays on its owner; preview, user pause, and HostDuck multiply independently", async () => {
  const { runtime, backend } = await createScenarioPlayer();
  const adapter = createMusicHostAdapter({ runtime });
  const runEpoch = adapter.beginRun();
  await adapter.floorCommitted("normal:W:1:1:101", { runEpoch, floor: 1 });
  const manager = new ModAudioManager3();
  const scene = new AudioSceneRuntime3({ backend: manager });
  const userOwner = await manager.play("user-music-handle", { bus: "user-music", owner: "user-music", volume: 1 });
  const coreOwner = await manager.play("core-bgm-handle", { bus: "bgm", owner: "core", volume: 1 });
  await scene.enter({ id: "test:owner-isolation", bgm: { asset: "test:mod-bgm" }, ambientLoops: [{ asset: "test:ambient" }] });
  const sceneHandles = [...scene.handles];
  assert.ok(sceneHandles.length >= 2);
  assert.ok(sceneHandles.every(handle => handle.owner === "mod-scene"));

  scene.pause(true, "pause");
  assert.equal(manager.ownerGains.get(scene.ownerToken), 0);
  assert.equal(manager.ownerPaused.get(scene.ownerToken), true);
  assert.equal(userOwner.owner, "user-music");
  assert.equal(userOwner.ownerGain, 1);
  assert.equal(manager.ownerPaused.get("user-music"), undefined);
  assert.equal(coreOwner.owner, "core");
  assert.equal(manager.ownerPaused.get("core"), undefined);
  scene.pause(true, "duck");
  assert.equal(manager.ownerGains.get(scene.ownerToken), .3);
  scene.pause(false, "pause");
  assert.equal(manager.ownerGains.get(scene.ownerToken), 1);
  assert.equal(manager.ownerPaused.get(scene.ownerToken), false);

  const core = new CoreAudioProvider(manager);
  core.setBgmVolume(1);
  core.setModBgmVolume(.8);
  core.onHostDuckChange = factor => adapter.updateHostFacts({ hostDuckFactor: factor });
  core.duckBgm({ reason: "dialog", factor: .5 });
  assert.equal(manager.busGains.get("bgm"), .5);
  assert.equal(manager.busGains.get("mod-bgm"), .4);
  assert.equal(manager.busGains.has("user-music"), false);
  assert.equal(runtime.hostDuckFactor, .5);
  assert.equal(backend.busGains.get("user-music"), runtime.settings.volume * .5);

  adapter.updateHostFacts({ scenePaused: true, userAudioPauseMode: "duck", modAudioPauseMode: "pause" });
  assert.equal(backend.busGains.get("user-music"), runtime.settings.volume * .3 * .5);
  assert.equal(manager.busGains.get("bgm"), .5);
  assert.equal(manager.busGains.get("mod-bgm"), .4);
  adapter.updateHostFacts({ scenePaused: true, userAudioPauseMode: "pause" });
  assert.equal(backend.busGains.get("user-music"), 0);
  assert.equal(manager.busGains.get("bgm"), .5);
  assert.equal(manager.busGains.get("mod-bgm"), .4);
  adapter.enterMusicUI("music-player");
  assert.equal(runtime.previewMode, true);
  assert.equal(backend.busGains.get("user-music"), runtime.settings.volume * .5);
  runtime.setUserPaused(true);
  assert.equal(backend.busGains.get("user-music"), 0);
  runtime.setUserPaused(false);
  assert.equal(backend.busGains.get("user-music"), runtime.settings.volume * .5);
  adapter.leaveMusicUI(null, { closeSession: true });
  assert.equal(runtime.previewMode, false);
  assert.equal(backend.busGains.get("user-music"), 0);
  adapter.updateHostFacts({ scenePaused: false });
  assert.equal(backend.busGains.get("user-music"), runtime.settings.volume * .5);
  adapter.updateHostFacts({ scenePaused: true, userAudioPauseMode: "duck" });
  assert.equal(backend.busGains.get("user-music"), runtime.settings.volume * .3 * .5);

  await scene.leave();
  assert.equal(manager.ownerGains.has(scene.ownerToken), false);
  assert.equal(manager.ownerPaused.has(scene.ownerToken), false);
  assert.ok(sceneHandles.every(handle => !manager.handles.has(handle) && handle.disposed));
  await manager.dispose();
  await closeScenarioPlayer(runtime);
});

test("HS-11 later NotAllowed recovery unlocks before retry and retries the current owner", async () => {
  const order = [];
  const backend = new ScenarioBackend({ failPlayAttempts: 1, playEvents: order });
  const { runtime } = await createScenarioPlayer({ backend });
  const adapter = createMusicHostAdapter({ runtime });
  const runEpoch = adapter.beginRun();
  // A previous trusted gesture successfully unlocked the context. A later
  // platform NotAllowed result must still be recoverable by another gesture.
  order.push("initial-unlock");
  const floorCommit = adapter.floorCommitted("normal:W:1:1:101", { runEpoch, floor: 1 });
  for (let index = 0; index < 40 && runtime.pendingPlayback?.state !== "recoverable"; index += 1) await Promise.resolve();
  assert.equal(runtime.pendingPlayback?.state, "recoverable");
  const pendingOwner = runtime.pendingPlayback;
  const retry = adapter.retryPending({
    floor: 1,
    gesture: true,
    unlock: () => { order.push("gesture-unlock"); return Promise.resolve(true); }
  });
  assert.equal(order.at(-1), "gesture-unlock");
  for (let index = 0; index < 40 && backend.plays.length === 0; index += 1) await Promise.resolve();
  assert.equal(order.lastIndexOf("backend-play:test-audio://track-a") > order.indexOf("gesture-unlock"), true);
  assert.equal(runtime.pendingPlayback, pendingOwner);
  assert.equal(await retry, true);
  await floorCommit;
  assert.equal(runtime.playing, true);
  assert.equal(backend.plays.length, 1);
  await closeScenarioPlayer(runtime);
});

test("HS-12 external pause is observed, intentional pause does not resume, and stale owner events are ignored", async () => {
  const { runtime, backend } = await createScenarioPlayer({ trackCount: 2 });
  const adapter = createMusicHostAdapter({ runtime });
  const runEpoch = adapter.beginRun();
  await adapter.floorCommitted("normal:W:1:1:101", { runEpoch, floor: 1 });
  const firstHandle = runtime.handle;
  runtime.setUserPaused(true);
  assert.equal(await runtime.onExternalMediaPause(firstHandle), false);
  assert.equal(runtime.userPaused, true);
  assert.equal(runtime.playing, false);
  assert.equal(backend.plays.length, 1);

  runtime.setUserPaused(false);
  await runtime.select("track-b", { source: "manual-select", userInitiated: true, modal: false });
  const secondHandle = runtime.handle;
  assert.notEqual(secondHandle, firstHandle);
  firstHandle.element.paused = true;
  assert.equal(await runtime.onExternalMediaPause(firstHandle), false);
  assert.equal(await runtime.onTrackEnded(firstHandle), false);
  assert.equal(runtime.handle, secondHandle);
  assert.equal(runtime.activeTrackId, "track-b");

  secondHandle.element.paused = true;
  assert.equal(await runtime.onExternalMediaPause(secondHandle), true);
  assert.equal(runtime.playing, false);
  assert.equal(runtime.userPaused, false);
  assert.equal(backend.plays.length, 2);
  assert.equal(runtime.transportReadModelSnapshot().pause?.reason, "external-interruption");
  assert.equal(await adapter.retryPending({ trigger: "visibility" }), true);
  assert.equal(secondHandle.element.playCalls, 1);
  assert.equal(secondHandle.element.paused, false);
  assert.equal(runtime.activeAudioReadModelSnapshot().playing, true);
  secondHandle.element.paused = true;
  assert.equal(await runtime.onExternalMediaPause(secondHandle), true);
  await closeScenarioPlayer(runtime);
});

test("HS-13 a 20-second source may commit after the 15-second host wait without cancelling its 60-second attempt", async () => {
  const harness = createMusicHostHarness();
  const source = deferred();
  const sourceStarted = deferred();
  const backend = new ScenarioBackend();
  const runtimeClock = { ...harness.clock.timerPort(), isVisible: () => true };
  const { runtime } = await createScenarioPlayer({
    backend,
    clock: runtimeClock,
    resolveTrackSource: async () => { sourceStarted.resolve(); return source.promise; }
  });
  const adapter = createMusicHostAdapter({ runtime, clock: harness.clock.timerPort() });
  runtime.onLoadingChange = loading => loading ? adapter.notifyPlaybackDemand("hs-13-source") : adapter.reconcilePolicy();
  const runEpoch = adapter.beginRun();
  const floorCommit = adapter.floorCommitted("normal:W:1:1:101", { runEpoch, floor: 1, modal: true });
  await sourceStarted.promise;
  await flushHostScenarioMicrotasks();
  const pending = runtime.pendingPlayback;
  assert.ok(pending);

  await harness.clock.advanceBy(15_000);
  const hostResult = await floorCommit;
  assert.equal(hostResult.outcome, "WAITING");
  assert.equal(hostResult.requestId, pending.id);
  assert.equal(hostResult.owner?.requestId, pending.id);
  assert.equal(pending.state, "waiting");
  assert.equal(pending.hostOutcome, "WAITING");
  assert.equal(pending.modal, false, "the expired host wait releases its modal");
  assert.equal(pending.modalOwnerId, null);
  assert.equal(pending.hostWaiter, null, "host waiter is released while the attempt stays live");
  assert.equal(musicLoadingBlocksGameInput(runtime.transportReadModelSnapshot().loading), false,
    "the main input guard allows ordinary game input after WAITING");
  assert.equal(pending.resultSettled, false);
  assert.equal(pending.scope.cancelled, false, "the 15 second host wait does not cancel the 60 second source attempt");
  assert.equal(backend.plays.length, 0);
  assert.equal(adapter.snapshot().committedFloorKey, "normal:W:1:1:101");

  await harness.clock.advanceBy(5_000);
  source.resolve({ url: "test-audio://late-at-20s", needsRevoke: false });
  assert.equal(await pending.promise, true);
  assert.equal(pending.scope.resultPromise && (await pending.scope.resultPromise).outcome, "COMMITTED");
  assert.equal(pending.scope.settleCount, 1);
  assert.equal(runtime.pendingPlayback, null, "the original request settles once after its late source commits");
  assert.equal(backend.plays.length, 1);
  assert.equal(runtime.activeTrackId, "track-a");
  await closeScenarioPlayer(runtime);
});

test("HS-14 after WAITING, explicit selection fences old late source while proposal abort preserves the committed floor", async () => {
  const harness = createMusicHostHarness();
  const oldSource = deferred();
  const oldSourceStarted = deferred();
  const backend = new ScenarioBackend();
  const runtimeClock = { ...harness.clock.timerPort(), isVisible: () => true };
  const { runtime } = await createScenarioPlayer({
    trackCount: 2,
    backend,
    clock: runtimeClock,
    resolveTrackSource: async track => {
      if (track.id === "track-a") { oldSourceStarted.resolve(); return oldSource.promise; }
      return { url: `test-audio://${track.id}`, needsRevoke: false };
    }
  });
  const adapter = createMusicHostAdapter({ runtime, clock: harness.clock.timerPort() });
  const runEpoch = adapter.beginRun();
  const floorCommit = adapter.floorCommitted("normal:W:1:1:101", { runEpoch, floor: 1, modal: true });
  await oldSourceStarted.promise;
  await flushHostScenarioMicrotasks();
  const oldPending = runtime.pendingPlayback;
  assert.ok(oldPending);

  await harness.clock.advanceBy(15_000);
  assert.equal((await floorCommit).outcome, "WAITING");
  assert.equal(oldPending.state, "waiting");
  assert.equal(oldPending.modal, false);
  assert.equal(musicLoadingBlocksGameInput(runtime.transportReadModelSnapshot().loading), false);
  const committedFloorId = adapter.snapshot().committedFloorId;
  const proposal = adapter.proposeFloorTransition({ floorKey: "normal:W:1:2:202", floor: 2, source: "stairs" });
  assert.ok(proposal);
  assert.equal(adapter.abortFloorTransition(proposal.transitionId, "generation-cancelled"), true);
  assert.equal(adapter.snapshot().committedFloorId, committedFloorId);
  assert.equal(adapter.snapshot().committedFloorKey, "normal:W:1:1:101");
  assert.equal(oldPending.scope.cancelled, false, "aborting an uncommitted floor proposal does not cancel the prior committed floor's music owner");

  const selected = await runtime.select("track-b", { source: "manual-select", modal: false, userInitiated: true });
  assert.equal(selected, true);
  assert.equal(runtime.activeTrackId, "track-b");
  await harness.clock.advanceBy(5_000);
  oldSource.resolve({ url: "test-audio://stale-track-a", needsRevoke: false });
  assert.equal(await oldPending.promise, false);
  assert.equal(backend.plays.length, 1);
  assert.equal(backend.plays[0].url, "test-audio://track-b");
  assert.equal(runtime.settings.currentTrackId, "track-b");
  assert.equal(adapter.snapshot().committedFloorId, committedFloorId);
  await closeScenarioPlayer(runtime);
});

test("HS-15 hidden, sequence-paused, and scene-paused time stop only the host wait clock while the attempt still expires at 60 seconds", async () => {
  const harness = createMusicHostHarness();
  const source = deferred();
  const sourceStarted = deferred();
  const backend = new ScenarioBackend();
  let visible = true;
  const runtimeClock = { ...harness.clock.timerPort(), isVisible: () => visible };
  const { runtime } = await createScenarioPlayer({
    backend,
    clock: runtimeClock,
    resolveTrackSource: async () => { sourceStarted.resolve(); return source.promise; }
  });
  const adapter = createMusicHostAdapter({ runtime, clock: harness.clock.timerPort() });
  const runEpoch = adapter.beginRun();
  const floorCommit = adapter.floorCommitted("normal:W:1:1:101", { runEpoch, floor: 1, modal: true });
  await sourceStarted.promise;
  await flushHostScenarioMicrotasks();
  const pending = runtime.pendingPlayback;
  assert.ok(pending);
  const waiter = pending.hostWaiter;

  await harness.clock.advanceBy(5_000);
  assert.equal(pending.hostWaiter.activeMs, 0, "active time is accrued at phase edges, not timer polls");

  visible = false;
  adapter.updateHostFacts({ visible: false });
  await harness.clock.advanceBy(10_000);
  assert.equal(pending.state, "loading");
  assert.equal(pending.scope.cancelled, false);

  visible = true;
  adapter.updateHostFacts({ visible: true, sequencePaused: true });
  await harness.clock.advanceBy(10_000);
  assert.equal(pending.state, "loading");
  assert.equal(pending.scope.cancelled, false);

  adapter.updateHostFacts({ sequencePaused: false, scenePaused: true, userAudioPauseMode: "pause" });
  await harness.clock.advanceBy(10_000);
  assert.equal(pending.state, "loading");
  assert.equal(pending.scope.cancelled, false);

  adapter.updateHostFacts({ scenePaused: false });
  await harness.clock.advanceBy(10_000);
  const hostResult = await floorCommit;
  assert.equal(hostResult.outcome, "WAITING");
  assert.equal(hostResult.requestId, pending.id);
  assert.equal(waiter.activeMs, 15_000, "only visible, unpaused intervals accrue; hidden/pause edges do not overcount");
  assert.equal(pending.state, "waiting");
  assert.equal(pending.modal, false);
  assert.equal(musicLoadingBlocksGameInput(runtime.transportReadModelSnapshot().loading), false);
  assert.equal(pending.scope.cancelled, false);
  assert.equal(harness.clock.now(), 45_000);

  await harness.clock.advanceBy(15_000);
  assert.equal((await pending.scope.resultPromise).outcome, "TIMED_OUT");
  assert.equal(pending.scope.settleCount, 1);
  assert.equal(backend.plays.length, 0);
  await harness.clock.advanceBy(1_000);
  source.resolve({ url: "test-audio://late-at-61s", needsRevoke: false });
  await flushHostScenarioMicrotasks();
  assert.equal(backend.plays.length, 0);
  assert.equal(runtime.handle, null);
  await closeScenarioPlayer(runtime);
});

test("HS-16 short source success keeps game BGM suppressed; retry spam does not restart the 750ms grace", async () => {
  let releaseSource;
  const pendingSource = new Promise(resolve => { releaseSource = resolve; });
  const backend = new ScenarioBackend();
  const { runtime } = await createScenarioPlayer({ backend, resolveTrackSource: async () => pendingSource });
  const policyChanges = [];
  const harness = createMusicHostHarness({
    runtime,
    createAdapter: ports => createMusicHostAdapter({
      runtime: ports.runtime,
      clock: ports.clock,
      onPolicyChange: policy => {
        const prior = policyChanges.at(-1);
        if (prior !== policy.gameBgmSuppressed) policyChanges.push(policy.gameBgmSuppressed);
      }
    })
  });
  const adapter = harness.adapter;
  runtime.onLoadingChange = loading => loading
    ? adapter.notifyPlaybackDemand(loading.source || "music-load")
    : adapter.reconcilePolicy();
  const runEpoch = adapter.beginRun();
  const floorCommit = adapter.floorCommitted("normal:W:1:1:101", { runEpoch, floor: 1 });
  for (let index = 0; index < 80 && !runtime.pendingPlayback; index += 1) await Promise.resolve();
  assert.equal(Boolean(runtime.pendingPlayback), true);
  assert.equal(adapter.policySnapshot().gameBgmSuppressed, true);

  await harness.clock.advanceBy(100);
  for (let index = 0; index < 4; index += 1) {
    adapter.notifyPlaybackDemand("retry-spam");
    void adapter.retryPending({ floor: 1 });
  }
  await harness.clock.advanceBy(600);
  assert.equal(adapter.policySnapshot().graceActive, true);
  assert.equal(adapter.policySnapshot().gameBgmSuppressed, true);
  assert.equal(backend.plays.length, 0);
  releaseSource({ url: "test-audio://track-a", needsRevoke: false, transport: "file" });
  await floorCommit;
  assert.equal(runtime.playing, true);
  assert.equal(adapter.policySnapshot().gameBgmSuppressed, true);
  assert.equal(policyChanges.slice(policyChanges.indexOf(true) + 1).includes(false), false);
  assert.equal(backend.plays.length, 1);
  await closeScenarioPlayer(runtime);
});

test("HS-16 startup grace expires once at 750ms; terminal failure leaves intent ON and retry calls do not storm", async () => {
  let releaseSource;
  const pendingSource = new Promise(resolve => { releaseSource = resolve; });
  const terminalError = new Error("unsupported source");
  terminalError.name = "NotSupportedError";
  const backend = new ScenarioBackend({ failPlayAttempts: 1, playError: terminalError });
  const { runtime } = await createScenarioPlayer({ backend, resolveTrackSource: async () => pendingSource });
  const policyChanges = [];
  const harness = createMusicHostHarness({
    runtime,
    createAdapter: ports => createMusicHostAdapter({
      runtime: ports.runtime,
      clock: ports.clock,
      onPolicyChange: policy => {
        const prior = policyChanges.at(-1);
        if (prior !== policy.gameBgmSuppressed) policyChanges.push(policy.gameBgmSuppressed);
      }
    })
  });
  const adapter = harness.adapter;
  runtime.onLoadingChange = loading => loading
    ? adapter.notifyPlaybackDemand(loading.source || "music-load")
    : adapter.reconcilePolicy();
  adapter.beginRun();
  adapter.setPhase("playing");
  const playback = runtime.playCurrent({ source: "manual-select", modal: false, hostWaitMs: 0 });
  for (let index = 0; index < 80 && !runtime.pendingPlayback; index += 1) await Promise.resolve();
  assert.equal(Boolean(runtime.pendingPlayback), true);
  await harness.clock.advanceBy(700);
  for (let index = 0; index < 5; index += 1) {
    adapter.notifyPlaybackDemand("retry-spam");
    void adapter.retryPending({ floor: 1 });
  }
  assert.equal(adapter.policySnapshot().gameBgmSuppressed, true);
  await harness.clock.advanceBy(50);
  assert.equal(adapter.policySnapshot().graceActive, false);
  assert.equal(adapter.policySnapshot().gameBgmSuppressed, false);
  const firstSuppressed = policyChanges.indexOf(true);
  assert.equal(policyChanges.slice(firstSuppressed + 1).filter(value => value === false).length, 1);
  await harness.clock.advanceBy(50);
  releaseSource({ url: "test-audio://track-a", needsRevoke: false, transport: "file" });
  await playback;
  assert.equal(runtime.settings.enabled, true);
  assert.equal(runtime.pendingPlayback, null);
  assert.equal(adapter.policySnapshot().gameBgmSuppressed, false);
  assert.equal(backend.plays.length, 0);
  for (let index = 0; index < 5; index += 1) await adapter.retryPending({ floor: 1 });
  assert.equal(backend.playEvents.length, 1);
  assert.equal(policyChanges.slice(policyChanges.indexOf(true) + 1).filter(value => value === false).length, 1);
  await closeScenarioPlayer(runtime);
});

test("HS-17 failed floor proposal never waits on root recovery and host restores game BGM", async () => {
  const { runtime, backend } = await createScenarioPlayer({ trackCount: 2 });
  const adapter = createMusicHostAdapter({ runtime });
  const runEpoch = adapter.beginRun();
  await adapter.floorCommitted("normal:W:1:1:101", { runEpoch, floor: 1 });
  const committedId = adapter.snapshot().committedFloorId;
  // Failure cleanup leaves enabled intent eligible for later host recovery.
  await runtime.stopActive(runtime.handle, { reason: "all-candidates-failed" });
  const proposal = adapter.proposeFloorTransition({ floorKey: "normal:W:1:2:202", floor: 2, source: "stairs" });
  assert.ok(proposal);
  assert.equal(adapter.snapshot().hostPhase, "transition");
  assert.equal(runtime.pendingPlayback, null);
  assert.equal(backend.plays.length, 1);
  assert.equal(adapter.abortFloorTransition(proposal.transitionId, "all-candidates-unavailable"), true);
  assert.equal(adapter.snapshot().committedFloorId, committedId);
  assert.equal(adapter.snapshot().hostPhase, "playing");
  assert.equal(runtime.settings.enabled, true);
  assert.equal(adapter.policySnapshot().gameBgmSuppressed, false);
  assert.equal(await adapter.retryPending({ floor: 1 }), true);
  assert.equal(backend.plays.length, 2, "a host recovery signal uses the shared planner when an eligible candidate exists");
  await closeScenarioPlayer(runtime);
});

test("MH-06 HS-17 keeps enabled intent through root cooldown, manual advance, and one timer retry", async () => {
  const clock = new FakeMonotonicClock();
  const repository = new MemoryMusicLibraryRepository();
  await repository.upsertFolderAndTracks({ id: "root-a", kind: "filesystem", name: "Root A" }, [{
    id: "track-a", folderId: "root-a", name: "Track A", relativePath: "a.mp3", size: 4, duration: 30, order: 0, sourceRevision: 1
  }]);
  await repository.upsertFolderAndTracks({ id: "root-b", kind: "filesystem", name: "Root B" }, [{
    id: "track-b", folderId: "root-b", name: "Track B", relativePath: "b.mp3", size: 4, duration: 30, order: 1, sourceRevision: 1
  }]);
  repository.settings = { enabled: true, currentTrackId: "track-a", changeOnFloor: true };
  const attempts = [];
  const backend = new ScenarioBackend({
    playEvents: attempts,
    failPlayAttempts: 3,
    playError: Object.assign(new Error("not classified from this text"), { code: "NATIVE_TIMED_OUT" })
  });
  const runtime = new MusicPlayerRuntime({
    backend,
    repository,
    clock: clock.timerPort(),
    recoveryPlanner: new RecoveryPlanner({
      now: clock.now,
      health: new SourceHealth({ now: clock.now, random: () => 0 })
    }),
    resolveTrackSource: async track => ({ url: `test-audio://${track.id}`, transport: "native-local-file", needsRevoke: false })
  });
  await runtime.initialize();
  const policies = [];
  const adapter = createMusicHostAdapter({
    runtime,
    clock: clock.timerPort(),
    onPolicyChange: policy => policies.push({ at: clock.now(), suppressed: policy.gameBgmSuppressed, availability: policy.availability })
  });
  const runEpoch = adapter.beginRun();
  await adapter.floorCommitted("normal:W:1:1:101", { runEpoch, floor: 1 });

  assert.deepEqual(attempts, ["backend-play:test-audio://track-a", "backend-play:test-audio://track-b"]);
  assert.equal(runtime.settings.enabled, true);
  assert.equal((await repository.loadSettings()).enabled, true);
  assert.equal(runtime.pendingPlayback, null);
  assert.equal(runtime.snapshot().availability, "unavailable");
  assert.deepEqual(runtime.snapshot().failedTrackIds, []);
  assert.deepEqual(runtime.recoveryPlanner.health.snapshot().roots.map(root => root.rootId).sort(), ["root-a", "root-b"]);
  assert.equal(adapter.policySnapshot().gameBgmSuppressed, false);
  assert.equal(adapter.policySnapshot().pending, false);
  assert.equal(runtime.recoveryTimerAt, 750);

  // A deliberate manual advance forces one candidate through its root's
  // cooldown; the rest of that plan still obeys the shared health policy.
  assert.equal(await runtime.next({ source: "manual-next", userInitiated: true, modal: false }), false);
  assert.equal(attempts.length, 3);
  assert.equal(runtime.settings.enabled, true);
  assert.equal(runtime.pendingPlayback, null);
  assert.equal(runtime.recoveryTimerAt, 750);

  await clock.advanceBy(749);
  assert.equal(attempts.length, 3);
  await clock.advanceBy(1);
  await flushHostScenarioMicrotasks();
  assert.equal(attempts.length, 4);
  assert.equal(runtime.activeTrackId, "track-b");
  assert.equal(runtime.settings.enabled, true);
  assert.equal(adapter.policySnapshot().gameBgmSuppressed, true);
  assert.equal(backend.plays.length, 1);
  await clock.advanceBy(5000);
  await flushHostScenarioMicrotasks();
  assert.equal(attempts.length, 4);
  assert.deepEqual(policies.filter(item => item.at === 0).map(item => item.suppressed).slice(-1), [false]);
  assert.equal(policies.some(item => item.suppressed && item.availability === "unavailable"), false);
  await closeScenarioPlayer(runtime);
});

test("HS-18 rapid Next A to B to C preempts one logical retiree and terminal silences all owners", async () => {
  const backend = new DeferredStopScenarioBackend();
  const { runtime } = await createScenarioPlayer({ trackCount: 3, backend });
  const adapter = createMusicHostAdapter({ runtime });
  const runEpoch = adapter.beginRun();
  await adapter.floorCommitted("normal:W:1:1:101", { runEpoch, floor: 1 });
  const first = runtime.handle;
  await runtime.next({ source: "manual-next", userInitiated: true, modal: false });
  const second = runtime.handle;
  await runtime.next({ source: "manual-next", userInitiated: true, modal: false });
  const third = runtime.handle;
  assert.equal(runtime.activeTrackId, "track-c");
  assert.notEqual(second, first);
  assert.notEqual(third, second);
  assert.equal(runtime.activePlaybackOwner?.handle, third);
  assert.equal(runtime.retiringPlayback?.handle, second);
  assert.equal(runtime.playbackDrainOwners.has(first), true, "A remains tracked while its platform cleanup is delayed");
  assert.ok(backend.stopCalls.some(call => call.handle === first && call.immediate === true));
  assert.equal(first.audible, false, "A loses output authority before physical cleanup acknowledges");
  assert.ok(runtime.playbackDrainOwners.size <= 3);

  const terminal = adapter.enterTerminal("result");
  assert.equal(runtime.handle, null, "terminal invalidation detaches current playback synchronously");
  assert.equal(runtime.activePlaybackOwner, null);
  assert.equal(runtime.retiringPlayback, null);
  assert.equal(first.audible, false);
  assert.equal(second.audible, false);
  assert.equal(third.audible, false);
  for (const handle of backend.plays) backend.release(handle);
  await terminal;
  assert.equal(runtime.playbackDrainOwners.size, 0);
  assert.equal(new Set(backend.stopOwners.keys()).size, 3, "each physical handle has one shared cleanup promise");
  assert.ok(backend.stopCalls.filter(call => call.handle === third).length >= 1);
  await closeScenarioPlayer(runtime);
});

test("HS-02 residual map visibility and debug retries cannot cross a result fence", async () => {
  const { runtime, backend } = await createScenarioPlayer();
  const adapter = createMusicHostAdapter({ runtime });
  const epoch = adapter.beginRun();
  await adapter.floorCommitted("normal:W:1:1:101", { runEpoch: epoch, floor: 1 });
  assert.equal(backend.plays.length, 1);

  await adapter.enterTerminal("result");
  adapter.updateHostFacts({ visible: false, online: false, contextState: "suspended", observedMedia: "interrupted" });
  adapter.updateHostFacts({ visible: true, online: true, contextState: "running", observedMedia: "unknown" });
  assert.equal(adapter.canRecover({ floor: 1 }), false);
  assert.deepEqual(adapter.retryPending({ floor: 1 }), { outcome: "CANCELLED", reason: "host-not-playable" });
  assert.deepEqual(await adapter.floorCommitted("normal:W:1:1:101", { runEpoch: epoch, floor: 1 }), {
    outcome: "CANCELLED",
    reason: "stale-host"
  });
  assert.equal(backend.plays.length, 1);
  assert.equal(backend.stops.length, 1);
  await closeScenarioPlayer(runtime);
});

test("HS-03 aborted continue consumes its epoch and rejects late floor/source completion", async () => {
  const { runtime, backend } = await createScenarioPlayer();
  const harness = createMusicHostHarness({
    runtime,
    createAdapter: ports => createMusicHostAdapter({ runtime: ports.runtime })
  });
  const adapter = harness.adapter;
  const firstEpoch = adapter.beginRun();
  const generation = harness.generation.begin({ runEpoch: firstEpoch, floorKey: "same-key" });
  let releaseLateSource;
  const lateSource = new Promise(resolve => { releaseLateSource = resolve; });
  const staleCommit = lateSource.then(() => adapter.floorCommitted("same-key", { runEpoch: firstEpoch, floor: 1 }));
  assert.equal(harness.generation.abort(generation.requestId, "continue-generation-failed"), true);
  adapter.setPhase("title");

  const nextEpoch = adapter.beginRun();
  assert.ok(nextEpoch > firstEpoch);
  releaseLateSource();
  assert.deepEqual(await staleCommit, { outcome: "CANCELLED", reason: "stale-host" });
  assert.equal(backend.plays.length, 0);
  await adapter.floorCommitted("same-key", { runEpoch: nextEpoch, floor: 1 });
  assert.equal(backend.plays.length, 1);
  assert.equal(nextEpoch, 2);
  await closeScenarioPlayer(runtime);
});

test("HS-08 bypass blocks UI-open/visibility plans; explicit selection clears it through close", async () => {
  const { runtime, backend } = await createScenarioPlayer();
  const harness = createMusicHostHarness({ runtime });
  let bgmAudible = false;
  let userMusicAudible = false;
  runtime.onSuppressionChange = suppressed => { bgmAudible = !suppressed; };
  const adapter = createMusicHostAdapter({
    runtime,
    onBypassChange: bypass => { bgmAudible = Boolean(bypass); }
  });
  const epoch = adapter.beginRun();
  await adapter.floorCommitted("floor-1", { runEpoch: epoch, floor: 1 });
  userMusicAudible = true;
  await runtime.stopAll({ reason: "manual-bypass" });
  userMusicAudible = false;
  adapter.setBypass(1);
  const playsBeforeUi = backend.plays.length;

  adapter.enterMusicUI("music-player");
  adapter.enterMusicUI("music-eq");
  adapter.enterMusicUI("music-deesser");
  adapter.enterMusicUI("music-loudness");
  adapter.updateHostFacts({ visible: false, online: false });
  assert.equal(adapter.snapshot().hostPhase, "musicUI");
  assert.equal(adapter.canRecover({ floor: 1 }), false);
  for (let index = 0; index < 4; index += 1) {
    assert.deepEqual(adapter.retryPending({ floor: 1 }), { outcome: "CANCELLED", reason: "host-not-playable" });
  }
  assert.equal(backend.plays.length, playsBeforeUi);

  assert.equal(adapter.clearBypassForUserAction(), true);
  assert.equal(bgmAudible, false);
  await runtime.select("track-a", { source: "manual-select", userInitiated: true });
  userMusicAudible = Boolean(runtime.handle && runtime.playing);
  assert.equal(userMusicAudible, true);
  assert.equal(bgmAudible && userMusicAudible, false);
  adapter.updateHostFacts({ visible: true, online: true });
  adapter.leaveMusicUI("music-loudness");
  adapter.leaveMusicUI("music-deesser");
  adapter.leaveMusicUI("music-eq");
  adapter.leaveMusicUI(null, { closeSession: true });
  assert.equal(adapter.snapshot().hostPhase, "playing");
  assert.equal(adapter.isBypassed(1), false);
  assert.equal(backend.plays.length, playsBeforeUi + 1);
  await closeScenarioPlayer(runtime);
});

test("HS-19 UI outcome labels preserve WAITING, OFF, PREPARED and FAILED distinctions", async () => {
  const { runtime, backend } = await createScenarioPlayer();
  const adapter = createMusicHostAdapter({ runtime });
  const runEpoch = adapter.beginRun();
  await adapter.floorCommitted("normal:W:1:1:101", { runEpoch, floor: 1 });
  const playingSnapshot = runtime.snapshot();
  assert.equal(backend.plays.length, 1);
  assert.equal(playingSnapshot.playing, true);
  assert.equal(musicControlOutcome({ requestedEnabled: true, result: true, snapshot: playingSnapshot }), "COMMITTED");
  assert.equal(musicControlOutcomeMessage("COMMITTED"), "ユーザー音楽でBGMを置き換えました");
  await runtime.pause(true, "pause");
  assert.equal(musicControlOutcome({ requestedEnabled: true, result: true, snapshot: { ...runtime.snapshot(), handle: Boolean(runtime.handle) } }), "PREPARED");

  const cases = [
    ["WAITING_FOR_SOURCE", musicControlOutcome({ result: false, snapshot: { loading: { state: "recoverable" } } })],
    ["WAITING_FOR_USER", musicControlOutcome({ result: false, snapshot: { loading: { state: "recoverable", waitingReason: "WAITING_FOR_USER" } } })],
    ["WAITING_FOR_USER", musicControlOutcome({ result: false, snapshot: { resume: { status: "WAITING_FOR_USER" } } })],
    ["WAITING_FOR_USER", musicControlOutcome({ result: false, snapshot: { loading: { state: "recoverable", hostOutcome: "WAITING", waitingReason: "WAITING_FOR_USER" } } })],
    ["OFF", musicControlOutcome({ requestedEnabled: false, result: false, snapshot: {} })],
    ["PREPARED", musicControlOutcome({ result: true, snapshot: { handle: true, playing: false } })],
    ["FAILED", musicControlOutcome({ result: false, snapshot: { lastError: "source failed" } })],
    ["CANCELLED", musicControlOutcome({ result: false, snapshot: { hostOutcome: "COMMITTED" } })],
    ["CANCELLED", musicControlOutcome({ result: true, snapshot: { playing: false } })],
    ["WAITING", musicControlOutcome({ result: false, snapshot: { loading: { requestId: 7, state: "waiting", modal: false, hostOutcome: "WAITING" } } })],
    ["OFF", musicControlOutcome({ result: { outcome: "OFF", requestId: 8 }, snapshot: {} })],
    ["FAILED", musicControlOutcome({ result: { outcome: "FAILED", requestId: 9 }, snapshot: {} })],
    ["CANCELLED", musicControlOutcome({ result: { outcome: "CANCELLED", requestId: 10 }, snapshot: {} })],
    ["BYPASSED", musicControlOutcome({ result: { outcome: "BYPASSED", requestId: 11 }, snapshot: {} })]
  ];
  for (const [expected, outcome] of cases) {
    assert.equal(outcome, expected);
    if (outcome !== "CANCELLED") assert.ok(musicControlOutcomeMessage(outcome));
  }
  assert.equal(musicLoadingBlocksGameInput({ state: "waiting", hostOutcome: "WAITING", modal: false }), false);
  assert.equal(musicLoadingBlocksGameInput({ state: "loading", hostOutcome: "PREPARED", modal: true }), true);
  assert.equal(musicControlOutcomeMessage("WAITING_FOR_SOURCE"), "音源の接続待ちです。ゲームは続行できます");
  assert.equal(musicControlOutcomeMessage("WAITING"), "音源の接続待ちです。ゲームは続行できます");
  assert.equal(musicControlOutcomeMessage("WAITING").includes("標準BGMへ戻"), false);
  assert.equal(musicControlOutcomeMessage("BYPASSED"), "この階は標準BGMで続行します");
  assert.equal(musicControlOutcomeMessage("FAILED").includes("OFF"), false);

  const legacyRuntime = {
    settings: { enabled: true, volume: 1 },
    desiredEnabled: true,
    lastHostOutcome: "COMMITTED",
    async onFloorChanged() { return false; }
  };
  const legacyAdapter = createMusicHostAdapter({ runtime: legacyRuntime });
  const legacyRunEpoch = legacyAdapter.beginRun();
  const legacyResult = await legacyAdapter.floorCommitted("legacy-false-result", { runEpoch: legacyRunEpoch, floor: 1 });
  assert.equal(legacyResult.outcome, "CANCELLED", "a stale lastHostOutcome cannot turn boolean false into COMMITTED or PREPARED");

  for (const typedOutcome of ["OFF", "FAILED", "CANCELLED", "BYPASSED"]) {
    const requestId = 100 + ["OFF", "FAILED", "CANCELLED", "BYPASSED"].indexOf(typedOutcome);
    const typedRuntime = {
      settings: { enabled: true, volume: 1 },
      desiredEnabled: true,
      async onFloorChangedOutcome(floorKey) {
        return { outcome: typedOutcome, requestId, owner: { requestId }, floorKey };
      }
    };
    const typedAdapter = createMusicHostAdapter({ runtime: typedRuntime });
    const typedRunEpoch = typedAdapter.beginRun();
    const typedResult = await typedAdapter.floorCommitted(`typed-${typedOutcome}`, { runEpoch: typedRunEpoch, floor: 1 });
    assert.equal(typedResult.outcome, typedOutcome, `Adapter preserves typed ${typedOutcome}`);
    assert.equal(typedResult.requestId, requestId);
    assert.equal(typedResult.owner?.requestId, requestId);
  }
  await closeScenarioPlayer(runtime);
});
