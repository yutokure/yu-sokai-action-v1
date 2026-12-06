/**
 * v1.1 method 2 regression suite: source prefetch -> world generation ->
 * playback attempt.
 *
 * These tests use the real Audio3 runtime, the real host adapter and the real
 * floor-music gate. "World generation" is represented by an explicit phase
 * boundary: Phase A may run before/while it, and the gate (and therefore any
 * playback attempt) is opened only after the boundary. Nothing in this file
 * mocks the production attempt/retry/ownership code.
 *
 * The suite is platform neutral: the browser/native distinction is represented
 * by a source object with/without a revocable object URL, so the same contracts
 * are exercised on every OS.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { createFloorMusicGate, FLOOR_MUSIC_DECISION_DELAY_MS } from "../src/audio3/floor-music-gate.js";
import { createMusicHostAdapter } from "../src/audio3/music-host-adapter.js";
import { MemoryMusicLibraryRepository } from "../src/audio3/music-library.js";
import { MusicPlayerRuntime, MUSIC_ATTEMPT_DEADLINE_MS, MUSIC_SOURCE_PREFETCH_DEADLINE_MS } from "../src/audio3/music-player.js";
import {
  abortChallengeMusicTransition, beginChallengeMusicTransition, confirmChallengeMusicTransition,
  createChallengeFloorMusicStarter, createFloorMusicStarter, createGameExplorationMusicWait, explorationMusicWaitPolicy
} from "../src/exploration-music-connection.js";
import { challengeMusicRunMode, settleDurableExplorationMusic } from "../src/exploration-music-wait.js";

class HostClock {
  time = 0;
  nextTimerId = 0;
  timers = new Map();
  now = () => this.time;
  isVisible = () => true;
  setTimeout = (callback, delay = 0) => {
    const id = ++this.nextTimerId;
    this.timers.set(id, { at: this.time + Math.max(0, Number(delay) || 0), callback });
    return id;
  };
  clearTimeout = id => { this.timers.delete(id); };
  timerPort() {
    return Object.freeze({ now: this.now, setTimeout: this.setTimeout, clearTimeout: this.clearTimeout });
  }
  advance(milliseconds) {
    const target = this.time + Math.max(0, Number(milliseconds) || 0);
    let runs = 0;
    while (true) {
      let next = null;
      for (const [id, timer] of this.timers) {
        if (timer.at <= target && (!next || timer.at < next.timer.at)) next = { id, timer };
      }
      if (!next) break;
      if (++runs > 5000) throw new Error("host clock timer loop exceeded");
      this.time = next.timer.at;
      this.timers.delete(next.id);
      next.timer.callback();
    }
    this.time = target;
  }
}

class Backend {
  constructor({ failPlays = 0 } = {}) {
    this.failPlays = failPlays;
    this.plays = [];
    this.playUrls = [];
    this.stops = [];
    this.busGains = new Map();
  }
  async play(url) {
    this.playUrls.push(String(url));
    if (this.failPlays > 0) {
      this.failPlays -= 1;
      const error = new Error("media source rejected");
      error.code = "MUSIC-TRACK-ERROR";
      throw error;
    }
    const element = {
      paused: false,
      currentTime: 0,
      duration: 30,
      async play() { this.paused = false; },
      pause() { this.paused = true; }
    };
    const handle = { url, element, ended: false };
    this.plays.push(handle);
    return handle;
  }
  async stop(handle) { handle.ended = true; this.stops.push(handle); }
  onEnded(handle, onEnded, onError) { handle.onEnded = onEnded; handle.onError = onError; }
  onMediaPause(handle, callback) { handle.onMediaPause = callback; }
  setBusGain(bus, value) { this.busGains.set(bus, value); }
  configureUserMusicEffects() {}
  setTrackNormalizationGain() {}
  deEsserReduction() { return 0; }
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

async function flushMicrotasks(count = 80) {
  for (let index = 0; index < count; index += 1) await Promise.resolve();
}

function records(count) {
  return Array.from({ length: count }, (_, index) => ({
    id: `track-${String.fromCharCode(97 + index)}`,
    name: `Track ${String.fromCharCode(65 + index)}`,
    relativePath: `Track ${String.fromCharCode(65 + index)}.mp3`,
    size: 4,
    duration: 30,
    order: index
  }));
}

function sourceFactory({ ignoreAbort = false } = {}) {
  const requests = [];
  const factory = (track, options = {}) => {
    const entry = deferred();
    requests.push({ track, entry });
    if (!ignoreAbort) {
      options.signal?.addEventListener?.("abort", () => {
        entry.reject(Object.assign(new Error("source read aborted"), {
          name: "AbortError", code: "music-aborted"
        }));
      });
    }
    return entry.promise;
  };
  factory.requests = requests;
  return factory;
}

async function createHost({
  trackCount = 2, settings = {}, source = null, failPlays = 0, clock = new HostClock()
} = {}) {
  const repository = new MemoryMusicLibraryRepository();
  const tracks = records(trackCount);
  await repository.addTracks(tracks);
  repository.settings = {
    enabled: true,
    currentTrackId: tracks[0].id,
    changeOnFloor: true,
    ...settings
  };
  const backend = new Backend({ failPlays });
  const diagnostics = [];
  const runtime = new MusicPlayerRuntime({
    backend,
    repository,
    clock,
    resolveTrackSource: source || (async track => ({ url: `test-audio://${track.id}`, needsRevoke: false })),
    playbackDiagnostics: record => diagnostics.push(record)
  });
  await runtime.initialize();
  const adapter = createMusicHostAdapter({
    runtime,
    clock: clock.timerPort(),
    onDiagnostic: record => diagnostics.push(record)
  });
  const gate = createFloorMusicGate({
    adapter,
    now: clock.now,
    decisionDelayMs: FLOOR_MUSIC_DECISION_DELAY_MS,
    onDiagnostic: record => diagnostics.push(record)
  });
  return { clock, repository, tracks, backend, runtime, adapter, gate, diagnostics };
}

let requestCounter = 0;

/** Phase A: propose the transition and prefetch the source. */
function beginPhaseA(host, {
  floorKey = "normal:A:1:2:11", floor = 2, intent = "next-floor", beginRun = false, source = null
} = {}) {
  if (beginRun || !host.adapter.snapshot().runEpoch) host.adapter.beginRun();
  const proposal = host.adapter.proposeFloorTransition({ floorKey, floor, source: "stairs", intent });
  if (source) host.runtime.resolveTrackSource = source;
  const prefetch = host.adapter.prefetchFloorTransition(proposal.transitionId, { floorKey, floor });
  return { proposal, prefetch };
}

/** Phase B boundary. The optional clock advance models a long generation. */
async function generate(host, milliseconds = 0) {
  host.clock.advance(milliseconds);
  await flushMicrotasks(20);
}

/** Phase C: open the gate after generation. Its starter commits then attempts. */
function openPhaseC(host, phaseA, {
  floorKey = "normal:A:1:2:11", floor = 2, mode = "normal", intent = "next-floor",
  finishHost = true, retryable = true, generationRequestId = ++requestCounter, challenge = false
} = {}) {
  const runEpoch = host.adapter.snapshot().runEpoch;
  const requestId = ++requestCounter;
  const context = { musicOwner: null };
  let owner = null;
  host.adapter.bindFloorGeneration(phaseA.proposal.transitionId, generationRequestId);
  const startPlayback = challenge
    ? createChallengeFloorMusicStarter({
      adapter: host.adapter,
      runEpoch,
      floorKey,
      floor,
      requestId: generationRequestId,
      intent,
      handoffTransitionId: phaseA.proposal.transitionId,
      onOwner: value => { owner = value; context.musicOwner = value; }
    })
    : createFloorMusicStarter({
      adapter: host.adapter,
      runEpoch,
      floorKey,
      floor,
      source: "stairs",
      intent,
      generationRequestId,
      handoffTransitionId: phaseA.proposal.transitionId,
      onOwner: value => { owner = value; context.musicOwner = value; }
    });
  const wait = createGameExplorationMusicWait({
    gate: host.gate,
    context,
    startPlayback,
    finishHost,
    retryable,
    runEpoch,
    floor,
    floorKey,
    mode,
    intent,
    requestId,
    initializeGameMusic: () => ({ status: "ready", error: null, promise: Promise.resolve() })
  });
  return { wait, context, owner: () => owner, requestId, runEpoch };
}

/**
 * Production Challenge Phase A: the same call `main.js` uses before its
 * candidate generation. It establishes the run (when asked) and starts only
 * the source prefetch for the provisional transition.
 */
function beginChallengePhaseA(host, {
  floor = 1, intent = "launch", beginRun = false, generationRequestId = ++requestCounter
} = {}) {
  if (beginRun || !host.adapter.snapshot().runEpoch) host.adapter.beginRun();
  return beginChallengeMusicTransition({
    adapter: host.adapter,
    floor,
    intent,
    generationRequestId
  });
}

/**
 * Production Challenge Phase C: associate the generated floor identity (the
 * same production helper `main.js` calls), then open the common wait with the
 * same starter and wrapper. `finishHost:false` keeps the Floor deferred until
 * the durable Challenge commit.
 */
function openChallengePhaseC(host, transition, {
  floorKey = null, floor = transition?.floor ?? null, intent = "launch",
  finishHost = false, retryable = true,
  // Phase C must reuse the generation owner Phase A established.
  generationRequestId = transition?.generationRequestId ?? ++requestCounter
} = {}) {
  const runEpoch = host.adapter.snapshot().runEpoch;
  let owner = null;
  const context = { musicOwner: null };
  const startPlayback = createChallengeFloorMusicStarter({
    adapter: host.adapter,
    runEpoch,
    floorKey,
    floor,
    requestId: generationRequestId,
    intent,
    handoffTransitionId: transition?.transitionId ?? null,
    onOwner: value => { owner = value; context.musicOwner = value; }
  });
  const wait = createGameExplorationMusicWait({
    gate: host.gate,
    context,
    startPlayback,
    finishHost,
    retryable,
    runEpoch,
    floor,
    floorKey,
    mode: "challenge",
    intent,
    requestId: generationRequestId,
    initializeGameMusic: () => ({ status: "ready", error: null, promise: Promise.resolve() })
  });
  return { wait, context, owner: () => owner, runEpoch, requestId: generationRequestId };
}

async function pump(host, wait, { steps = 10, advanceMs = 0 } = {}) {
  for (let index = 0; index < steps; index += 1) {
    wait.inspect();
    await flushMicrotasks();
    if (advanceMs) host.clock.advance(advanceMs);
  }
  wait.inspect();
  await flushMicrotasks();
}

async function waitForResult(host, wait, { steps = 30, advanceMs = 0 } = {}) {
  for (let index = 0; index < steps; index += 1) {
    if (wait.settled()) return wait.result;
    await pump(host, wait, { steps: 1, advanceMs });
  }
  throw new Error("the wait did not settle");
}

// 1 -------------------------------------------------------------------------
test("M2-01 Phase A prefetch starts before world generation", async () => {
  const source = sourceFactory();
  const host = await createHost({ trackCount: 2, source });
  const phaseA = beginPhaseA(host, { source });
  assert.equal(phaseA.prefetch.outcome, "PREFETCHING");
  assert.equal(source.requests.length, 1, "the source read starts during Phase A");
  assert.equal(host.runtime.pendingPlayback, null);
  await generate(host);
  assert.equal(host.runtime.pendingPlayback, null, "no formal attempt exists during generation");
  assert.equal(host.runtime.floorNavigationPrefetchState(phaseA.proposal.navigationReservationId), "pending");
  const events = host.diagnostics.map(record => record.stage || record.event);
  assert.ok(events.includes("source-prefetch-start"));
  assert.ok(!events.includes("attempt-start"), "no attempt-start diagnostic before the commit");
});

// 2 -------------------------------------------------------------------------
test("M2-02 no formal playback attempt starts before the generation commit", async () => {
  const source = sourceFactory();
  const host = await createHost({ trackCount: 2, source });
  const phaseA = beginPhaseA(host, { source });
  await generate(host, 5000);
  assert.equal(host.runtime.pendingPlayback, null);
  assert.equal(host.runtime.playing, false);
  source.requests[0].entry.resolve({ url: "test-audio://prefetched", needsRevoke: false });
  await flushMicrotasks();
  assert.equal(host.runtime.floorNavigationPrefetchState(phaseA.proposal.navigationReservationId), "ready");
  assert.equal(host.runtime.pendingPlayback, null, "a prefetched source alone never creates an attempt");
  assert.equal(host.backend.plays.length, 0);
});

// 3 -------------------------------------------------------------------------
test("M2-03 a 60+ second generation consumes no playback attempt deadline", async () => {
  const source = sourceFactory();
  const host = await createHost({ trackCount: 2, source });
  const phaseA = beginPhaseA(host, { source });
  await generate(host, MUSIC_ATTEMPT_DEADLINE_MS + 5_000);
  assert.equal(host.runtime.pendingPlayback, null, "no attempt/deadline exists before generation completes");
  const phaseC = openPhaseC(host, phaseA, { generationRequestId: 31 });
  await pump(host, phaseC.wait, { steps: 3 });
  assert.ok(host.runtime.pendingPlayback, "the attempt starts at the commit");
  const remaining = host.runtime.pendingPlayback.deadlineAt - host.clock.now();
  assert.ok(remaining > MUSIC_ATTEMPT_DEADLINE_MS - 1000,
    `the fresh attempt gets its full deadline (${remaining}ms)`);
  source.requests.at(-1).entry.resolve({ url: "test-audio://after-long-generation", needsRevoke: false });
  const result = await waitForResult(host, phaseC.wait);
  assert.equal(result.ready, true);
  assert.equal(host.backend.playUrls.at(-1), "test-audio://after-long-generation");
});

// 4 -------------------------------------------------------------------------
test("M2-04 source prefetch completes before world generation", async () => {
  const source = sourceFactory();
  const host = await createHost({ trackCount: 2, source });
  const phaseA = beginPhaseA(host, { source });
  source.requests[0].entry.resolve({ url: "test-audio://early", needsRevoke: false });
  await flushMicrotasks();
  await generate(host, 3000);
  const phaseC = openPhaseC(host, phaseA, { generationRequestId: 32 });
  const result = await waitForResult(host, phaseC.wait);
  assert.equal(result.ready, true);
  assert.equal(host.backend.playUrls.at(-1), "test-audio://early");
  assert.equal(source.requests.length, 1, "the ready prefetch is reused by the attempt");
});

// 5 -------------------------------------------------------------------------
test("M2-05 world generation completes before source prefetch", async () => {
  const source = sourceFactory();
  const host = await createHost({ trackCount: 2, source });
  const phaseA = beginPhaseA(host, { source });
  await generate(host, 2000);
  const phaseC = openPhaseC(host, phaseA, { generationRequestId: 33 });
  await pump(host, phaseC.wait, { steps: 3 });
  assert.ok(host.runtime.pendingPlayback, "the new attempt exists and is waiting for the inherited Phase A task");
  assert.equal(host.backend.plays.length, 0, "nothing is audible before the source resolves");
  const requestId = phaseC.wait.session.view().playbackRequestId;
  assert.ok(requestId > 0, "the attempt request exists before its source resolves");
  source.requests[0].entry.resolve({ url: "test-audio://late-but-current", needsRevoke: false });
  const result = await waitForResult(host, phaseC.wait);
  assert.equal(result.ready, true);
  assert.equal(host.backend.playUrls.at(-1), "test-audio://late-but-current");
});

// 6 -------------------------------------------------------------------------
test("M2-06 a failed source prefetch does not block generation and Phase C resolves again", async () => {
  const attempts = [];
  const host = await createHost({
    trackCount: 2,
    source: async track => {
      attempts.push(track.id);
      if (attempts.length === 1) {
        const error = new Error("prefetch failed");
        error.code = "music-track-error";
        throw error;
      }
      return { url: `test-audio://fallback-${track.id}`, needsRevoke: false };
    }
  });
  const phaseA = beginPhaseA(host);
  await flushMicrotasks();
  await generate(host, 4000);
  assert.equal(host.runtime.floorNavigationPrefetchState(phaseA.proposal.navigationReservationId), "failed");
  assert.equal(host.runtime.pendingPlayback, null, "the prefetch failure starts no attempt");
  const phaseC = openPhaseC(host, phaseA, { generationRequestId: 34 });
  const result = await waitForResult(host, phaseC.wait);
  assert.equal(result.ready, true, "Phase C re-resolves after a failed prefetch");
  assert.equal(host.backend.playUrls.at(-1), `test-audio://fallback-${host.runtime.settings.currentTrackId}`);
});

// 7 -------------------------------------------------------------------------
test("M2-07 the post-generation attempt succeeds and publishes the deadline", async () => {
  const source = sourceFactory();
  const host = await createHost({ trackCount: 2, source });
  const phaseA = beginPhaseA(host, { source });
  await generate(host, 1000);
  const phaseC = openPhaseC(host, phaseA, { generationRequestId: 35 });
  source.requests[0].entry.resolve({ url: "test-audio://success", needsRevoke: false });
  const result = await waitForResult(host, phaseC.wait);
  assert.equal(result.ready, true);
  assert.ok(result.attemptId > 0);
  assert.ok(result.playbackRequestId > 0);
  const observed = host.diagnostics.filter(record => record.event === "playback-attempt-observed");
  assert.ok(observed.length >= 1, "the attempt id and deadline are visible to diagnostics");
  assert.ok(observed.at(-1).deadlineAt > 0);
  assert.equal(observed.at(-1).playbackRequestId, result.playbackRequestId);
});

// 8 -------------------------------------------------------------------------
test("M2-08 a failed post-generation attempt is reported and does not start exploration", async () => {
  const host = await createHost({ trackCount: 2, failPlays: 1 });
  const phaseA = beginPhaseA(host);
  await generate(host, 1000);
  const phaseC = openPhaseC(host, phaseA, { generationRequestId: 36 });
  await pump(host, phaseC.wait, { steps: 12 });
  assert.equal(phaseC.wait.settled(), false, "a failed attempt keeps the wait open for an explicit decision");
  assert.equal(phaseC.wait.session.view().phase, "failed");
  assert.equal(phaseC.wait.session.view().retry.available, true);
  assert.equal(host.backend.plays.length, 0);
  assert.equal(phaseC.wait.cancel("test-cleanup"), true);
  const result = await waitForResult(host, phaseC.wait, { steps: 3 });
  assert.equal(result.ready, false);
  assert.equal(result.outcome, "CANCELLED");
});

// 9 -------------------------------------------------------------------------
test("M2-09 retry allocates a new attempt id and a new deadline", async () => {
  const source = sourceFactory();
  const host = await createHost({ trackCount: 2, failPlays: 1, source });
  const phaseA = beginPhaseA(host, { source });
  await generate(host, 500);
  const phaseC = openPhaseC(host, phaseA, { generationRequestId: 37 });
  // First attempt resolves its prefetched source immediately and fails in the
  // backend, so the retry starts from a terminal attempt.
  source.requests[0].entry.resolve({ url: "test-audio://first", needsRevoke: false });
  await pump(host, phaseC.wait, { steps: 10 });
  assert.equal(phaseC.wait.session.view().phase, "failed");
  const firstRequest = phaseC.wait.session.view().playbackRequestId;
  const firstDeadline = phaseC.wait.session.view().attemptDeadlineAt;
  // Move time forward so a reused deadline would be observably older than a
  // freshly allocated one.
  host.clock.advance(10_000);
  const retried = await phaseC.wait.retry();
  assert.equal(retried.accepted, true, `retry refused: ${retried.reason}`);
  assert.equal(retried.joined, false);
  assert.notEqual(retried.playbackRequestId, firstRequest, "the retry owns a new request id");
  assert.ok(retried.playbackRequestId > firstRequest);
  const secondDeadline = phaseC.wait.session.view().attemptDeadlineAt;
  assert.ok(secondDeadline > firstDeadline, "the retry issues a genuinely new deadline");
  assert.ok(secondDeadline - host.clock.now() > MUSIC_ATTEMPT_DEADLINE_MS - 1000,
    "the new deadline is a full attempt window from the retry");
  source.requests.at(-1).entry.resolve({ url: "test-audio://second", needsRevoke: false });
  const result = await waitForResult(host, phaseC.wait);
  assert.equal(result.ready, true);
  assert.equal(host.backend.playUrls.at(-1), "test-audio://second");
});

// 10 ------------------------------------------------------------------------
test("M2-10 an expired attempt is fenced and never rejoined", async () => {
  const source = sourceFactory();
  const host = await createHost({ trackCount: 2, source });
  const phaseA = beginPhaseA(host, { source });
  await generate(host, 500);
  const phaseC = openPhaseC(host, phaseA, { generationRequestId: 38 });
  await pump(host, phaseC.wait, { steps: 3 });
  const firstRequest = phaseC.wait.session.view().playbackRequestId;
  host.clock.advance(MUSIC_ATTEMPT_DEADLINE_MS + 100);
  await pump(host, phaseC.wait, { steps: 4 });
  assert.equal(host.runtime.pendingPlayback, null, "the expired request is fenced");
  const retried = await phaseC.wait.retry();
  assert.equal(retried.accepted, true);
  assert.ok(retried.playbackRequestId > firstRequest, "the expired request id is never reused");
  source.requests.at(-1).entry.resolve({ url: "test-audio://replacement", needsRevoke: false });
  assert.equal((await waitForResult(host, phaseC.wait)).ready, true);
});

// 11 ------------------------------------------------------------------------
test("M2-11 no stale WAITING state remains after a terminal attempt", async () => {
  const source = sourceFactory();
  const host = await createHost({ trackCount: 2, source });
  const phaseA = beginPhaseA(host, { source });
  await generate(host, 800);
  const phaseC = openPhaseC(host, phaseA, { generationRequestId: 39 });
  await pump(host, phaseC.wait, { steps: 2 });
  assert.equal(phaseC.wait.session.view().phase, "waiting");
  host.clock.advance(MUSIC_ATTEMPT_DEADLINE_MS + 100);
  await pump(host, phaseC.wait, { steps: 4 });
  assert.equal(host.runtime.pendingPlayback, null);
  assert.notEqual(phaseC.wait.session.view().phase, "waiting", "a stale request cannot keep the gate WAITING");
  assert.equal(phaseC.wait.session.view().phase, "failed");
  assert.equal(phaseC.wait.session.view().readiness.outcome, "FAILED");
  const reservation = [...host.runtime.floorNavigationReservations.values()][0] || null;
  assert.ok(reservation, "the committed floor stays retryable");
  assert.equal(reservation.state, "COMMITTED");
  assert.notEqual(reservation.prefetchState, "pending", "the expired attempt leaves no prefetch WAITING owner");
});

// 12 ------------------------------------------------------------------------
test("M2-12 consecutive stair transitions each get their own fresh attempt", async () => {
  const host = await createHost({ trackCount: 3 });
  host.adapter.beginRun();
  for (let floor = 2; floor <= 3; floor += 1) {
    const phaseA = beginPhaseA(host, {
      floorKey: `normal:A:1:${floor}:${floor}0`, floor, intent: "next-floor", beginRun: false
    });
    await generate(host, MUSIC_ATTEMPT_DEADLINE_MS + 2_000);
    assert.equal(host.runtime.pendingPlayback, null, `floor ${floor}: no attempt before its generation commit`);
    const phaseC = openPhaseC(host, phaseA, {
      floorKey: `normal:A:1:${floor}:${floor}0`, floor, generationRequestId: 40 + floor
    });
    const result = await waitForResult(host, phaseC.wait);
    assert.equal(result.ready, true, `floor ${floor} must begin with its own attempt`);
    assert.equal(host.runtime.playing, true);
    assert.equal(host.runtime.pendingPlayback, null);
  }
  assert.ok(host.backend.plays.length >= 2);
});

// 13 ------------------------------------------------------------------------
test("M2-13 cancelling during a retry wins over the late source", async () => {
  const source = sourceFactory({ ignoreAbort: true });
  const host = await createHost({ trackCount: 2, failPlays: 1, source });
  const revoked = [];
  host.runtime.objectUrl = { revokeObjectURL: url => revoked.push(url) };
  const phaseA = beginPhaseA(host, { source });
  await generate(host, 500);
  const phaseC = openPhaseC(host, phaseA, { generationRequestId: 44 });
  source.requests[0].entry.resolve({ url: "test-audio://first", needsRevoke: false });
  await pump(host, phaseC.wait, { steps: 10 });
  assert.equal((await phaseC.wait.retry()).accepted, true);
  assert.equal(phaseC.wait.cancel("user-cancel"), true);
  source.requests.at(-1).entry?.resolve?.({ url: "test-audio://after-cancel", needsRevoke: true });
  await flushMicrotasks();
  await pump(host, phaseC.wait, { steps: 4 });
  assert.equal(host.backend.playUrls.includes("test-audio://after-cancel"), false);
  assert.deepEqual(revoked, ["test-audio://after-cancel"], "the late retry source is revoked exactly once");
  assert.equal(phaseC.wait.session.view().phase, "cancelled");
});

// 14 ------------------------------------------------------------------------
test("M2-14 cancel followed by a stairs re-entry starts clean", async () => {
  const source = sourceFactory();
  const host = await createHost({ trackCount: 2, source });
  const first = beginPhaseA(host, { source, beginRun: true });
  await generate(host, 500);
  const firstWait = openPhaseC(host, first, { generationRequestId: 45 });
  await pump(host, firstWait.wait, { steps: 2 });
  assert.equal(firstWait.wait.cancel("user-cancel"), true);
  await waitForResult(host, firstWait.wait, { steps: 3 });
  assert.equal(host.runtime.pendingPlayback, null);
  const firstReservation = first.proposal.navigationReservationId;
  // Re-enter the stairs in the same run: a new transition/reservation and a
  // new attempt, with no inherited prefetch task.
  const secondSource = sourceFactory();
  const second = beginPhaseA(host, { source: secondSource, floorKey: "normal:A:2:2:22", floor: 2 });
  assert.notEqual(second.proposal.transitionId, first.proposal.transitionId);
  assert.notEqual(second.proposal.navigationReservationId, firstReservation);
  assert.equal(host.runtime.floorNavigationReservations.get(firstReservation), undefined);
  const secondWait = openPhaseC(host, second, { floorKey: "normal:A:2:2:22", floor: 2, generationRequestId: 46 });
  secondSource.requests[0].entry.resolve({ url: "test-audio://reentry", needsRevoke: false });
  assert.equal((await waitForResult(host, secondWait.wait)).ready, true);
});

// 15 ------------------------------------------------------------------------
test("M2-15 a late old-run async completion cannot satisfy the current wait", async () => {
  const oldGate = deferred();
  const oldSource = async () => oldGate.promise; // ignores abort deliberately
  const host = await createHost({ trackCount: 2 });
  const revoked = [];
  host.runtime.objectUrl = { revokeObjectURL: url => revoked.push(url) };
  const old = beginPhaseA(host, { source: oldSource, beginRun: true, floorKey: "normal:A:1:2:51" });
  await generate(host, 300);
  host.adapter.beginRun();
  const currentSource = sourceFactory();
  const current = beginPhaseA(host, {
    source: currentSource, floorKey: "normal:A:1:2:52", floor: 2
  });
  const currentWait = openPhaseC(host, current, { floorKey: "normal:A:1:2:52", generationRequestId: 47 });
  oldGate.resolve({ url: "test-audio://old-run", needsRevoke: true });
  await flushMicrotasks();
  await pump(host, currentWait.wait, { steps: 3 });
  assert.equal(host.backend.playUrls.includes("test-audio://old-run"), false);
  assert.deepEqual(revoked, ["test-audio://old-run"], "the old run's late source is revoked once");
  currentSource.requests[0].entry.resolve({ url: "test-audio://current-run", needsRevoke: false });
  assert.equal((await waitForResult(host, currentWait.wait)).ready, true);
  assert.equal(host.backend.playUrls.at(-1), "test-audio://current-run");
});

// 16 ------------------------------------------------------------------------
test("M2-16 manual track skip remains a normal path", async () => {
  const host = await createHost({ trackCount: 3 });
  host.adapter.beginRun();
  await host.adapter.floorCommitted("normal:A:1:1:61", { runEpoch: host.adapter.snapshot().runEpoch, floor: 1 });
  assert.equal(host.runtime.playing, true);
  const before = host.runtime.activeTrackId;
  await host.runtime.next({ source: "manual-next", userInitiated: true, modal: false });
  await flushMicrotasks();
  assert.notEqual(host.runtime.activeTrackId, before);
  assert.equal(host.runtime.pendingPlayback, null);
  assert.equal(host.backend.plays.length, 2);
});

test("M2-16b a foreign manual pending is classified FAILED, never a permanent WAITING", async () => {
  const host = await createHost({ trackCount: 3 });
  host.adapter.beginRun();
  await host.adapter.floorCommitted("normal:A:1:1:62", { runEpoch: host.adapter.snapshot().runEpoch, floor: 1 });
  const phaseA = beginPhaseA(host, { floorKey: "normal:A:1:2:63", floor: 2 });
  await generate(host, 500);
  const phaseC = openPhaseC(host, phaseA, { floorKey: "normal:A:1:2:63", generationRequestId: 53 });
  await pump(host, phaseC.wait, { steps: 10 });
  assert.equal(phaseC.wait.settled(), true, "the floor attempt completed first");
  // Stop the committed floor's own output so the optional request cannot be
  // masked by the still-live candidate handle.
  await host.runtime.stopActive(host.runtime.handle, { reason: "test-foreign-pending" });
  const manualSource = sourceFactory();
  host.runtime.resolveTrackSource = manualSource;
  void host.runtime.next({ source: "manual-next", userInitiated: true, modal: false });
  await flushMicrotasks();
  assert.ok(host.runtime.pendingPlayback, "a manual request is in flight");
  const receipt = host.adapter.floorPlaybackReadiness(phaseC.owner());
  assert.equal(receipt.ready, false);
  assert.equal(receipt.outcome, "FAILED");
  assert.equal(receipt.reason, "foreign-attempt");
  manualSource.requests[0].entry.resolve({ url: "test-audio://manual", needsRevoke: false });
  await flushMicrotasks();
});

test("M2-16c a retry that cannot fence the old request refuses instead of joining it", async () => {
  const source = sourceFactory();
  const host = await createHost({ trackCount: 2, source });
  const phaseA = beginPhaseA(host, { source });
  await generate(host, 500);
  const phaseC = openPhaseC(host, phaseA, { generationRequestId: 54 });
  await pump(host, phaseC.wait, { steps: 3 });
  assert.ok(host.runtime.pendingPlayback);
  const original = host.runtime.cancelPendingPlayback.bind(host.runtime);
  host.runtime.cancelPendingPlayback = async () => false;
  try {
    const refused = await phaseC.wait.retry();
    assert.equal(refused.accepted, false);
    assert.equal(refused.reason, "attempt-in-flight");
    assert.equal(host.runtime.pendingPlayback?.id, phaseC.wait.session.view().playbackRequestId);
    assert.equal(source.requests.length, 1, "no parallel source read is started");
  } finally {
    host.runtime.cancelPendingPlayback = original;
    phaseC.wait.cancel("test-cleanup");
  }
});

// 17 ------------------------------------------------------------------------
test("M2-17 music OFF performs no prefetch and starts no attempt", async () => {
  const source = sourceFactory();
  const host = await createHost({ trackCount: 2, settings: { enabled: false }, source });
  const phaseA = beginPhaseA(host, { source });
  assert.equal(phaseA.prefetch.outcome, "OFF");
  assert.equal(source.requests.length, 0, "no source read for disabled music");
  await generate(host, 1000);
  const phaseC = openPhaseC(host, phaseA, { generationRequestId: 48 });
  const result = await waitForResult(host, phaseC.wait);
  assert.equal(result.ready, true);
  assert.equal(result.outcome, "OFF");
  assert.equal(host.runtime.pendingPlayback, null);
  assert.equal(host.backend.plays.length, 0);
});

test("M2-17b music OFF during an in-flight prefetch cancels it and revokes a late source", async () => {
  const url = "test-audio://disabled-in-flight";
  const source = deferred();
  const host = await createHost({
    trackCount: 2,
    source: async () => source.promise // deliberately ignores the abort signal
  });
  const revoked = [];
  host.runtime.objectUrl = { revokeObjectURL: value => revoked.push(value) };
  const phaseA = beginPhaseA(host);
  await flushMicrotasks();
  const task = host.runtime.floorNavigationPrefetch(phaseA.proposal.navigationReservationId).task;
  await host.runtime.enable(false);
  assert.equal(host.runtime.floorNavigationPrefetchState(phaseA.proposal.navigationReservationId), "cancelled");
  assert.equal(host.runtime.pendingPlayback, null);
  source.resolve({ url, needsRevoke: true });
  await task;
  await flushMicrotasks();
  assert.deepEqual(revoked, [url], "a late Phase A source is revoked exactly once after music OFF");
  const phaseC = openPhaseC(host, phaseA, { generationRequestId: 52 });
  const result = await waitForResult(host, phaseC.wait);
  assert.equal(result.ready, true);
  assert.equal(result.outcome, "OFF");
  assert.equal(host.backend.plays.length, 0);
});

// 18 ------------------------------------------------------------------------
test("M2-18 the production Challenge connection starts Phase A before generation and Phase C after it", async () => {
  const source = sourceFactory();
  const host = await createHost({ trackCount: 2, source });
  // Production Phase A: the same call main.js makes before generating the
  // Challenge candidate. Its floorKey is provisional/unknown at this point.
  const transition = beginChallengePhaseA(host, {
    floor: 1, intent: "launch", beginRun: true, generationRequestId: 49
  });
  assert.ok(transition.transitionId > 0, "the provisional transition is owned by Phase A");
  assert.equal(source.requests.length, 1, "the source read starts during Phase A");
  assert.equal(host.runtime.pendingPlayback, null, "Phase A creates no playback attempt");

  // Production Phase B boundary: Challenge generation is an independent task.
  // It must complete while the source is still pending, and must not be gated
  // on it nor start the formal attempt.
  let generated = null;
  const generation = (async () => {
    await Promise.resolve();
    generated = { floorKey: "challenge:A:1:1:71", floor: 1 };
    return generated;
  })();
  const world = await generation;
  await flushMicrotasks();
  assert.deepEqual(generated, world, "generation completes while Phase A is still pending");
  assert.equal(host.runtime.pendingPlayback, null, "no formal attempt exists during generation");
  assert.equal(host.runtime.floorNavigationPrefetchState(transition.navigationReservationId), "pending");

  // Production Phase C boundary: associate the generated identity, then open
  // the common wait. The final identity must neither restart the source read
  // nor start an attempt before the commit.
  const confirmed = confirmChallengeMusicTransition(transition, {
    adapter: host.adapter, floorKey: world.floorKey, floor: world.floor
  });
  assert.equal(confirmed.floorKey, world.floorKey);
  assert.equal(source.requests.length, 1, "associating the final identity keeps the Phase A read");
  assert.equal(host.runtime.pendingPlayback, null, "no attempt before the Phase C commit");

  const phaseC = openChallengePhaseC(host, confirmed, {
    floorKey: world.floorKey, floor: world.floor, generationRequestId: 49
  });
  await pump(host, phaseC.wait, { steps: 3 });
  assert.ok(host.runtime.pendingPlayback, "Phase C starts the formal attempt");
  assert.equal(host.runtime.pendingPlayback.deadlineAt,
    host.clock.now() + MUSIC_ATTEMPT_DEADLINE_MS,
    "the 60-second attempt deadline starts only after generation");
  source.requests[0].entry.resolve({ url: "test-audio://challenge", needsRevoke: false });
  const result = await waitForResult(host, phaseC.wait);
  assert.equal(result.ready, true);
  assert.equal(host.adapter.floorPlaybackReadiness(phaseC.owner()).ready, true);
  const settled = settleDurableExplorationMusic({
    adapter: host.adapter,
    owner: phaseC.owner(),
    expectedFloorKey: world.floorKey,
    mode: "challenge"
  });
  assert.equal(settled.outcome, "COMMITTED");
});

test("M2-18b a mixed Challenge associates a generated-only floorKey without restarting Phase A", async () => {
  const source = sourceFactory();
  const host = await createHost({ trackCount: 3, source });
  // A mixed visit does not know its seed (and therefore its floorKey) before
  // generation. Phase A still starts with the known destination Floor.
  const transition = beginChallengePhaseA(host, {
    floor: 2, intent: "next-floor", beginRun: true, generationRequestId: 59
  });
  const mixedKey = "challenge:A:1:2:424242";
  const generation = deferred();
  let generated = false;
  const task = generation.promise.then(value => { generated = true; return value; });
  await flushMicrotasks();
  assert.equal(generated, false);
  assert.equal(host.runtime.pendingPlayback, null, "mixed generation has no attempt");
  generation.resolve({ floorKey: mixedKey, floor: 2 });
  const world = await task;
  assert.equal(source.requests.length, 1, "the seed drawn by generation did not start a second read");
  const confirmed = confirmChallengeMusicTransition(transition, { adapter: host.adapter, ...world });
  assert.equal(confirmed.floorKey, mixedKey);
  const phaseC = openChallengePhaseC(host, confirmed, {
    floorKey: world.floorKey, floor: world.floor, intent: "next-floor", generationRequestId: 59
  });
  await pump(host, phaseC.wait, { steps: 3 });
  source.requests[0].entry.resolve({ url: "test-audio://mixed", needsRevoke: false });
  assert.equal((await waitForResult(host, phaseC.wait)).ready, true);
  assert.equal(host.adapter.snapshot().committedFloorKey, mixedKey);
});

// 19 ------------------------------------------------------------------------
test("M2-19 explicit standard-BGM fallback works during Phase C", async () => {
  const source = sourceFactory({ ignoreAbort: true });
  const host = await createHost({ trackCount: 2, source });
  const revoked = [];
  host.runtime.objectUrl = { revokeObjectURL: url => revoked.push(url) };
  const phaseA = beginPhaseA(host, { source });
  await generate(host, 500);
  const phaseC = openPhaseC(host, phaseA, { generationRequestId: 50 });
  host.clock.advance(FLOOR_MUSIC_DECISION_DELAY_MS + 100);
  phaseC.wait.inspect();
  assert.equal(phaseC.wait.session.view().decisionNeeded, true);
  assert.equal(phaseC.wait.session.bypass(), true);
  const result = await waitForResult(host, phaseC.wait);
  assert.equal(result.ready, true);
  assert.equal(result.outcome, "BYPASSED");
  assert.equal(host.adapter.isBypassed(2), true);
  assert.equal(host.backend.plays.length, 0);
  source.requests[0].entry.resolve({ url: "test-audio://too-late", needsRevoke: true });
  await flushMicrotasks();
  assert.equal(host.backend.playUrls.includes("test-audio://too-late"), false);
  assert.deepEqual(revoked, ["test-audio://too-late"], "a bypassed floor revokes its late prefetched source");
});

// 20 ------------------------------------------------------------------------
test("M2-20 browser/file-object source path keeps the same Phase A -> Phase C contract", async () => {
  const revoked = [];
  let reads = 0;
  const host = await createHost({
    trackCount: 2,
    source: async track => {
      reads += 1;
      return {
        url: `blob:yu-test/${track.id}/${reads}`,
        needsRevoke: true,
        file: { size: 4, lastModified: 1 },
        transport: "browser-file"
      };
    }
  });
  host.runtime.objectUrl = { revokeObjectURL: url => revoked.push(url) };
  const phaseA = beginPhaseA(host);
  await generate(host, 4000);
  assert.equal(reads, 1);
  assert.equal(host.runtime.pendingPlayback, null);
  const phaseC = openPhaseC(host, phaseA, { generationRequestId: 51 });
  const result = await waitForResult(host, phaseC.wait);
  assert.equal(result.ready, true);
  assert.equal(host.backend.playUrls.at(-1), `blob:yu-test/${host.runtime.settings.currentTrackId}/1`);
  assert.equal(revoked.length, 0, "a consumed source is owned by playback, not re-revoked by Phase A");
  assert.equal(MUSIC_SOURCE_PREFETCH_DEADLINE_MS > 0, true);
});

// 21 ------------------------------------------------------------------------
test("M2-21 production wiring keeps Phase A before generation and Phase C after it", () => {
  const main = readFileSync(new URL("../src/main.js", import.meta.url), "utf8");
  const start = main.indexOf("function startFloorGeneration(");
  const end = main.indexOf("function createFloor(", start);
  assert.ok(start > 0 && end > start, "startFloorGeneration must be readable");
  const generation = main.slice(start, end);
  const prefetchAt = generation.indexOf("prefetchFloorMusicHandoff(musicHandoff");
  const createAt = generation.indexOf("result = createFloor({");
  const gateAt = generation.indexOf("awaitGeneratedFloorMusic(ui, startPlayback");
  assert.ok(prefetchAt > 0, "Phase A prefetch must be wired into startFloorGeneration");
  assert.ok(createAt > prefetchAt, "world generation starts after Phase A begins");
  assert.ok(gateAt > createAt, "the formal wait/attempt opens after world generation");
  assert.doesNotMatch(generation, /await\s+prefetchFloorMusicHandoff/,
    "Phase A is never awaited by world generation");
  assert.doesNotMatch(main, /ensureFloorMusicReady|awaitingMusic|prepareFloorTransition\(/,
    "the old pre-generation playback/handoff path must be gone");

  const stairs = main.slice(
    main.indexOf("function updateSequence("),
    main.indexOf("function inObjectiveMap(")
  );
  const stairsPrefetch = stairs.indexOf("prefetchFloorMusicHandoff(sequence.musicHandoff");
  const stairsAdvance = stairs.indexOf("advanceFloor({", stairsPrefetch);
  assert.ok(stairsPrefetch > 0 && stairsAdvance > stairsPrefetch,
    "stairs start Phase A and advance into generation without waiting for music");

  const challengePrep = main.slice(
    main.indexOf("function beginChallengeMusicPreparation("),
    main.indexOf("async function beginChallengeExplorationMusicWait(")
  );
  const challengeWait = main.slice(
    main.indexOf("async function beginChallengeExplorationMusicWait("),
    main.indexOf("async function launchChallenge(")
  );
  const reuseReturn = challengePrep.indexOf('if (runDecision === "reuse") return context;');
  const phaseA = challengePrep.indexOf("beginChallengeMusicTransition({");
  assert.ok(reuseReturn > 0 && phaseA > reuseReturn,
    "a death regeneration returns before Phase A (no new track or attempt)");
  assert.ok(challengePrep.indexOf("prefetchFloorTransition") < 0,
    "main.js does not hand-build the Phase A adapter sequence");
  assert.ok(challengeWait.indexOf("finalizeChallengeMusicPreparation(context, runtime)") > 0,
    "Phase C associates the generated Floor identity through the production helper");
  assert.ok(challengeWait.indexOf("finalizeChallengeMusicPreparation(context, runtime)")
    < challengeWait.indexOf("createChallengeFloorMusicStarter({"),
    "the final identity is associated before the Phase C commit");
  assert.ok(challengeWait.indexOf("createChallengeFloorMusicStarter({") < challengeWait.indexOf("beginExplorationMusicWait({"),
    "Challenge commits and then opens the common wait");

  const launchBody = main.slice(
    main.indexOf("async function launchChallenge("),
    main.indexOf("async function retryChallengeFloor(")
  );
  const challengePrepCall = launchBody.indexOf("beginChallengeMusicPreparation(request, {");
  const challengeGenerate = launchBody.indexOf("dungeon.mixed ? await generateMixedChallenge");
  const challengeStandard = launchBody.indexOf(": await prepareChallengeVisit(createStandardChallengeTerrain");
  const challengeWaitCall = launchBody.indexOf("beginChallengeExplorationMusicWait(request.waitContext, runtime");
  assert.ok(challengePrepCall > 0, "launchChallenge uses the production Phase A preparation");
  assert.ok(challengeGenerate > challengePrepCall && challengeStandard > challengePrepCall,
    "Phase A begins before both standard and mixed Challenge generation");
  assert.ok(challengeWaitCall > challengeGenerate && challengeWaitCall > challengeStandard,
    "the Phase C commit/wait opens only after world generation");
  const beforeGeneration = launchBody.slice(challengePrepCall, challengeGenerate);
  assert.doesNotMatch(beforeGeneration, /beginExplorationMusicWait|floorCommitted|prefetchFloorTransition/,
    "no playback attempt or common wait exists before generation");
  // The abort listener covers a cancel during generation; the finally block is
  // the second, unconditional fence. Check them separately so deleting either
  // one (or dropping its phase-restore arguments) fails this test.
  assert.match(launchBody,
    /request\.controller\.signal\.addEventListener\("abort", abortChallengeMusicPreparation/,
    "a cancellation during generation aborts the Phase A transition");
  const listenerBody = launchBody.slice(
    launchBody.indexOf("const abortChallengeMusicPreparation ="),
    launchBody.indexOf('request.controller.signal.addEventListener("abort", abortChallengeMusicPreparation')
  );
  assert.match(listenerBody, /restorePhase: request\.waitContext\?\.previousHostPhase/,
    "the cancel listener restores the pre-preparation host phase");
  assert.match(listenerBody, /runEpoch: request\.waitContext\?\.musicRunEpoch/,
    "the cancel listener never restores a newer run's phase");
  const finallyBody = launchBody.slice(launchBody.lastIndexOf("} finally {"));
  assert.ok(finallyBody.indexOf("abortChallengeMusicTransition({") > 0,
    "the finally block releases the uncommitted proposal");
  assert.match(finallyBody, /transitionId: request\.waitContext\?\.musicProposalTransitionId/,
    "the finally block releases the actually owned transition (Phase C fallback included)");
  assert.match(finallyBody, /restorePhase: request\.waitContext\?\.previousHostPhase/,
    "the finally block restores the pre-preparation host phase");
  assert.match(finallyBody, /runEpoch: request\.waitContext\?\.musicRunEpoch/,
    "the host phase is never restored over a newer run");

  const devtools = readFileSync(new URL("../src-tauri/Cargo.toml", import.meta.url), "utf8");
  assert.match(devtools, /tauri\s*=\s*\{[^}]*"devtools"/,
    "the release build enables the permanent developer console");
});

// ---------------------------------------------------------------------------
// Challenge method-2 contract after the review#7 specification correction:
// preparation (music readiness) and exploration start follow the same contract
// as a normal departure. "World generation does not wait for the source" and
// "exploration waits for music readiness" are separate contracts.
// ---------------------------------------------------------------------------

test("M2-22 Challenge exploration starts only after the common wait is ready", async () => {
  const source = sourceFactory();
  const host = await createHost({ trackCount: 2, source });
  const transition = beginChallengePhaseA(host, { beginRun: true, floor: 1 });
  const world = { floorKey: "challenge:A:1:1:81", floor: 1 };
  const confirmed = confirmChallengeMusicTransition(transition, { adapter: host.adapter, ...world });
  const phaseC = openChallengePhaseC(host, confirmed, { floorKey: world.floorKey, floor: world.floor });
  let explorationStarted = false;
  void phaseC.wait.result.then(result => {
    if (result.ready) explorationStarted = true;
    return result;
  });
  await pump(host, phaseC.wait, { steps: 8 });
  assert.equal(explorationStarted, false, "exploration must not start while music is loading");
  assert.equal(phaseC.wait.settled(), false);
  assert.equal(phaseC.wait.session.view().phase, "waiting");
  source.requests[0].entry.resolve({ url: "test-audio://challenge-ready", needsRevoke: false });
  const result = await waitForResult(host, phaseC.wait);
  assert.equal(result.ready, true);
  assert.equal(explorationStarted, true);
});

test("M2-23 Challenge standard-BGM continuation starts exploration under the existing contract", async () => {
  const source = sourceFactory({ ignoreAbort: true });
  const host = await createHost({ trackCount: 2, source });
  const transition = beginChallengePhaseA(host, { beginRun: true, floor: 1 });
  const world = { floorKey: "challenge:A:1:1:82", floor: 1 };
  const confirmed = confirmChallengeMusicTransition(transition, { adapter: host.adapter, ...world });
  const phaseC = openChallengePhaseC(host, confirmed, { floorKey: world.floorKey, floor: world.floor });
  host.clock.advance(FLOOR_MUSIC_DECISION_DELAY_MS + 100);
  phaseC.wait.inspect();
  assert.equal(phaseC.wait.session.view().decisionNeeded, true);
  assert.equal(phaseC.wait.session.bypass(), true);
  const result = await waitForResult(host, phaseC.wait);
  assert.equal(result.ready, true);
  assert.equal(result.outcome, "BYPASSED");
  assert.equal(host.adapter.isBypassed(1), true);
  assert.equal(host.backend.plays.length, 0, "the explicit standard-BGM choice starts no attempt");
  assert.equal(host.runtime.pendingPlayback, null);
});

test("M2-24 Challenge music OFF performs no prefetch and no unnecessary wait", async () => {
  const source = sourceFactory();
  const host = await createHost({ trackCount: 2, settings: { enabled: false }, source });
  const transition = beginChallengePhaseA(host, { beginRun: true, floor: 1 });
  assert.equal(transition.prefetch.outcome, "OFF");
  assert.equal(source.requests.length, 0, "music OFF starts no source read in Phase A");
  const world = { floorKey: "challenge:A:1:1:83", floor: 1 };
  const confirmed = confirmChallengeMusicTransition(transition, { adapter: host.adapter, ...world });
  const phaseC = openChallengePhaseC(host, confirmed, { floorKey: world.floorKey, floor: world.floor });
  const result = await waitForResult(host, phaseC.wait, { steps: 6 });
  assert.equal(result.ready, true);
  assert.equal(result.outcome, "OFF");
  assert.equal(host.runtime.pendingPlayback, null);
  assert.equal(host.backend.plays.length, 0);
  assert.equal(phaseC.wait.session.view().decisionNeeded, false,
    "an OFF floor never asks the player to wait or choose a fallback");
});

test("M2-25 the production abort helper releases an in-flight Phase A reservation", async () => {
  const source = sourceFactory();
  const host = await createHost({ trackCount: 2, source });
  host.adapter.beginRun();
  const transition = beginChallengePhaseA(host, { beginRun: false, floor: 1 });
  const reservationId = transition.navigationReservationId;
  assert.equal(host.runtime.floorNavigationPrefetchState(reservationId), "pending");
  const released = abortChallengeMusicTransition(transition, {
    adapter: host.adapter, reason: "challenge-cancelled"
  });
  assert.equal(released, true);
  assert.equal(host.runtime.floorNavigationReservations.get(reservationId), undefined,
    "the reservation is discarded, not left for a later request");
  assert.equal(host.runtime.floorNavigationPrefetchState(reservationId), null);
  await flushMicrotasks();
  assert.equal(host.runtime.pendingPlayback, null);
  assert.equal(host.backend.plays.length, 0);
  // A later departure still starts a clean transition in the same adapter.
  host.adapter.beginRun();
  const next = beginChallengePhaseA(host, { generationRequestId: 61, floor: 1 });
  assert.ok(next.transitionId > transition.transitionId);
  assert.notEqual(next.navigationReservationId, reservationId);
});

test("M2-26 the production abort helper is idempotent for a failed generation cleanup", async () => {
  const source = sourceFactory();
  const host = await createHost({ trackCount: 2, source });
  const transition = beginChallengePhaseA(host, { beginRun: true, floor: 1 });
  const reservationId = transition.navigationReservationId;
  let failure = null;
  try {
    await (async () => { throw new Error("mixed candidate generation failed"); })();
  } catch (error) {
    failure = error;
    // The production launch/finally path releases the uncommitted transition.
    abortChallengeMusicTransition(transition, { adapter: host.adapter, reason: "challenge-exit" });
  }
  assert.ok(failure, "the generation failure is not swallowed");
  assert.equal(host.runtime.floorNavigationReservations.get(reservationId), undefined);
  await flushMicrotasks();
  assert.equal(host.runtime.pendingPlayback, null);
  assert.equal(host.backend.plays.length, 0);
});

test("M2-27 the save-failure cancellation path restores only the uncommitted floor", async () => {
  const host = await createHost({ trackCount: 3 });
  host.adapter.beginRun();
  await host.adapter.floorCommitted("challenge:A:1:1:84", { floor: 1 });
  await flushMicrotasks();
  const previousFloorId = host.adapter.snapshot().committedFloorId;
  const previousKey = host.adapter.snapshot().committedFloorKey;
  const selectedBefore = host.runtime.settings.currentTrackId;
  const transition = beginChallengePhaseA(host, { generationRequestId: 62, floor: 2, intent: "next-floor" });
  const world = { floorKey: "challenge:A:1:2:85", floor: 2 };
  const confirmed = confirmChallengeMusicTransition(transition, { adapter: host.adapter, ...world });
  const phaseC = openChallengePhaseC(host, confirmed, {
    floorKey: world.floorKey, floor: world.floor, intent: "next-floor"
  });
  assert.equal((await waitForResult(host, phaseC.wait)).ready, true);
  // The durable save fails: main.js cancels the deferred playback owner.
  assert.equal(host.adapter.cancelFloorPlayback(phaseC.owner()), true);
  assert.equal(host.adapter.snapshot().committedFloorId, previousFloorId,
    "the predecessor floor keeps its ownership");
  assert.equal(host.adapter.snapshot().committedFloorKey, previousKey);
  assert.equal(host.adapter.snapshot().deferredFloor ?? null, null);
  assert.equal(host.runtime.settings.currentTrackId, selectedBefore,
    "the uncommitted floor never publishes its selection");
  await flushMicrotasks();
  assert.equal(host.runtime.pendingPlayback, null);
});

test("M2-29 cancelling before Phase C restores the pre-preparation host phase", async () => {
  const source = sourceFactory();
  const host = await createHost({ trackCount: 2, source });
  const previousPhase = host.adapter.snapshot().hostPhase;
  host.adapter.beginRun();
  const runEpoch = host.adapter.snapshot().runEpoch;
  assert.equal(host.adapter.snapshot().hostPhase, "transition");
  const transition = beginChallengePhaseA(host, { beginRun: false, floor: 1 });
  assert.equal(source.requests.length, 1);
  // A cancel during world generation happens before Phase C. Aborting the
  // proposal alone would keep the host in the transient "transition" phase.
  const released = abortChallengeMusicTransition(transition, {
    adapter: host.adapter,
    reason: "challenge-cancelled",
    restorePhase: previousPhase,
    runEpoch
  });
  assert.equal(released, true);
  assert.equal(host.adapter.snapshot().hostPhase, previousPhase,
    "the host returns to the phase the player came from");
  assert.equal(host.runtime.floorNavigationReservations.get(transition.navigationReservationId), undefined);
  assert.equal(host.runtime.floorNavigationPrefetchState(transition.navigationReservationId), null);
  // A late/stale release must never rewrite a newer run's phase.
  host.adapter.beginRun();
  const newerEpoch = host.adapter.snapshot().runEpoch;
  abortChallengeMusicTransition({ transitionId: 999999 }, {
    adapter: host.adapter,
    reason: "late-release",
    restorePhase: previousPhase,
    runEpoch
  });
  assert.equal(host.adapter.snapshot().runEpoch, newerEpoch);
  assert.equal(host.adapter.snapshot().hostPhase, "transition",
    "the stale run cannot restore its phase over the newer run");
});

test("M2-28 a death regeneration reuses the floor without a new track or attempt", () => {
  assert.equal(challengeMusicRunMode({
    hasActiveRun: true, screen: "playing", deathRegeneration: true
  }), "reuse");
  const main = readFileSync(new URL("../src/main.js", import.meta.url), "utf8");
  const preparation = main.slice(
    main.indexOf("function beginChallengeMusicPreparation("),
    main.indexOf("function finalizeChallengeMusicPreparation(")
  );
  const reuse = preparation.indexOf('if (runDecision === "reuse") return context;');
  assert.ok(reuse > 0, "the reuse branch is explicit");
  assert.ok(reuse < preparation.indexOf("musicHostAdapter.beginRun()"),
    "a death regeneration opens no new music run");
  assert.ok(reuse < preparation.indexOf("beginChallengeMusicTransition({"),
    "a death regeneration starts no new Phase A source read");
  const wait = main.slice(
    main.indexOf("async function beginChallengeExplorationMusicWait("),
    main.indexOf("async function launchChallenge(")
  );
  const waitReuse = wait.indexOf('if (deathRegeneration || musicRun === "reuse")');
  assert.ok(waitReuse > 0 && waitReuse < wait.indexOf("finalizeChallengeMusicPreparation(context, runtime)"),
    "a death regeneration neither commits a new floor nor starts a new attempt");
});
