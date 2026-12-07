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
  trackCount = 2, settings = {}, source = null, failPlays = 0, clock = new HostClock(),
  onPolicyChange = null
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
    onDiagnostic: record => diagnostics.push(record),
    ...(onPolicyChange ? { onPolicyChange } : {})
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
  return { wait, context, owner: () => owner, requestId, generationRequestId, runEpoch };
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
  const settled = await settleDurableExplorationMusic({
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

// R8 ------------------------------------------------------------------------
/**
 * Every fact a stale release could wrongly rewrite.
 *
 * The adapter's own phase is only one of them: a stale release must also leave
 * the current proposal, the deferred Floor, the bypass reservation, the
 * playback request/demand ownership, the selected track and the backend call
 * counts alone. Two synchronous snapshots around one release therefore prove
 * more than a host-phase assertion.
 */
function hostOwnershipSnapshot(host) {
  const adapter = host.adapter.snapshot();
  return {
    runEpoch: adapter.runEpoch,
    hostPhase: adapter.hostPhase,
    hostOutcome: adapter.hostOutcome,
    currentTransitionId: adapter.transitionId,
    currentGenerationRequestId: adapter.generationRequestId,
    currentProposalId: adapter.proposedTransition?.transitionId ?? null,
    proposals: adapter.proposals
      .map(entry => ({
        transitionId: entry.transitionId,
        state: entry.state,
        generationRequestId: entry.generationRequestId ?? null,
        bypassCandidate: entry.bypassCandidate === true
      }))
      .sort((left, right) => left.transitionId - right.transitionId),
    committedFloorId: adapter.committedFloorId,
    committedFloorKey: adapter.committedFloorKey,
    committedFloor: adapter.committedFloor,
    deferredFloor: adapter.deferredFloor,
    bypass: adapter.bypass,
    bypassReservation: adapter.bypassReservation,
    bypassedFloor: adapter.bypassedFloor,
    gameBgmSuppressed: adapter.gameBgmSuppressed,
    playRequestSequence: host.runtime.playRequestSequence,
    playbackDemand: host.runtime.playbackDemand?.id ?? null,
    pendingPlayback: host.runtime.pendingPlayback?.id ?? null,
    pendingPlaybackState: host.runtime.pendingPlayback?.state ?? null,
    selectedTrackId: host.runtime.settings.currentTrackId,
    plays: host.backend.plays.length,
    playUrls: host.backend.playUrls.length,
    reservations: [...host.runtime.floorNavigationReservations.keys()].map(String).sort()
  };
}

/** A run that is already playing a floor, so `returnPhase` is meaningful. */
async function playingHost({ floorKey = "normal:A:1:1:1", floor = 1, onPolicyChange = null } = {}) {
  const host = await createHost({ trackCount: 3, onPolicyChange });
  host.adapter.beginRun();
  await host.adapter.floorCommitted(floorKey, { floor });
  await flushMicrotasks();
  assert.equal(host.adapter.snapshot().hostPhase, "playing");
  return host;
}

test("R8-01 a normal cancel restores the phase the current transition came from", async () => {
  const host = await playingHost();
  const runEpoch = host.adapter.snapshot().runEpoch;
  const transition = beginChallengePhaseA(host, { floor: 2, intent: "next-floor", generationRequestId: 71 });
  assert.equal(host.adapter.snapshot().hostPhase, "transition");
  assert.ok(transition.navigationReservationId, "the transition really reserved a prefetch slot");
  assert.equal(host.runtime.floorNavigationPrefetchState(transition.navigationReservationId), "pending");
  const released = abortChallengeMusicTransition(transition, {
    adapter: host.adapter, reason: "challenge-cancelled", restorePhase: "playing", runEpoch
  });
  assert.equal(released, true, "the current transition is released");
  assert.equal(host.adapter.snapshot().hostPhase, "playing",
    "the host returns to the phase the player came from");
  assert.equal(host.adapter.snapshot().proposedTransition, null);
  assert.equal(host.runtime.floorNavigationReservations.get(transition.navigationReservationId), undefined,
    "the released proposal's reservation is discarded");
  assert.equal(host.runtime.floorNavigationPrefetchState(transition.navigationReservationId), null);
  // A released transition cannot be committed afterwards.
  assert.equal((await host.adapter.floorCommitted("normal:A:1:2:2", {
    floor: 2, transitionId: transition.transitionId
  })).outcome, "CANCELLED");
  // A cancel during world generation starts before the proposal knows the real
  // predecessor: the caller's pre-preparation phase is the one that restores.
  host.adapter.beginRun();
  const started = beginChallengePhaseA(host, { floor: 1, intent: "launch", generationRequestId: 72 });
  assert.equal(host.adapter.snapshot().hostPhase, "transition");
  assert.equal(abortChallengeMusicTransition(started, {
    adapter: host.adapter, reason: "challenge-cancelled",
    restorePhase: "playing", runEpoch: host.adapter.snapshot().runEpoch
  }), true);
  assert.equal(host.adapter.snapshot().hostPhase, "playing",
    "the caller's pre-preparation phase overrides the transient proposal phase");
});

test("R8-02 releasing A again after B started in the same run cannot rewrite B", async () => {
  const host = await playingHost();
  const runEpoch = host.adapter.snapshot().runEpoch;
  const a = beginChallengePhaseA(host, { floor: 2, intent: "next-floor", generationRequestId: 73 });
  assert.equal(abortChallengeMusicTransition(a, {
    adapter: host.adapter, reason: "challenge-cancelled", restorePhase: "playing", runEpoch,
    generationRequestId: 73
  }), true);
  // The same run continues: the player immediately retries the stairs.
  const b = beginChallengePhaseA(host, { floor: 3, intent: "next-floor", generationRequestId: 74 });
  assert.ok(b.transitionId > a.transitionId, "a new transition owns the run");
  assert.equal(host.adapter.snapshot().runEpoch, runEpoch, "both transitions belong to the same run");
  assert.equal(host.adapter.snapshot().hostPhase, "transition");
  assert.equal(host.adapter.snapshot().proposedTransition.transitionId, b.transitionId);
  const before = hostOwnershipSnapshot(host);
  const again = abortChallengeMusicTransition(a, {
    adapter: host.adapter, reason: "challenge-exit", restorePhase: "playing", runEpoch,
    generationRequestId: 73
  });
  assert.equal(again, false, "an already released transition is not released twice");
  assert.deepEqual(hostOwnershipSnapshot(host), before,
    "A's late cleanup leaves B's phase, proposal, reservation and playback ownership untouched");
});

test("R8-03 releasing an older live proposal of the same run preserves the current proposal", async () => {
  const host = await playingHost();
  const runEpoch = host.adapter.snapshot().runEpoch;
  // A is still live (its generation was abandoned without a release). B is the
  // current transition of the same run.
  const stale = beginChallengePhaseA(host, { floor: 2, intent: "next-floor", generationRequestId: 75 });
  const current = beginChallengePhaseA(host, { floor: 3, intent: "next-floor", generationRequestId: 76 });
  assert.equal(host.adapter.snapshot().proposedTransition.transitionId, current.transitionId);
  assert.equal(host.adapter.setBypass(3, { transitionId: current.transitionId, proposed: true }), true,
    "the current transition owns a proposed bypass reservation");
  const before = hostOwnershipSnapshot(host);
  const released = abortChallengeMusicTransition(stale, {
    adapter: host.adapter, reason: "challenge-exit", restorePhase: "playing", runEpoch,
    generationRequestId: 75
  });
  assert.equal(released, true, "the stale proposal is still released");
  const after = hostOwnershipSnapshot(host);
  assert.equal(after.hostPhase, "transition",
    "releasing a non-owner proposal never restores the host phase");
  assert.equal(after.currentProposalId, current.transitionId);
  assert.equal(after.currentTransitionId, current.transitionId);
  assert.equal(after.currentGenerationRequestId, 76);
  assert.equal(after.bypassReservation?.transitionId, current.transitionId,
    "the current transition keeps its bypass reservation");
  assert.deepEqual(after.proposals, before.proposals.filter(entry => entry.transitionId !== stale.transitionId),
    "only the stale proposal is removed");
  assert.deepEqual(after.reservations, before.reservations.filter(id => id !== String(stale.navigationReservationId)),
    "only the stale proposal's own reservation is discarded");
  for (const key of [
    "runEpoch", "hostOutcome", "committedFloorId", "committedFloorKey", "committedFloor", "deferredFloor",
    "bypass", "gameBgmSuppressed", "playRequestSequence", "playbackDemand", "pendingPlayback",
    "pendingPlaybackState", "selectedTrackId", "plays", "playUrls", "bypassedFloor"
  ]) {
    assert.deepEqual(after[key], before[key], `${key} is not touched by the stale release`);
  }
});

test("R8-04 releasing a transition that does not exist changes no state", async () => {
  const host = await playingHost();
  const runEpoch = host.adapter.snapshot().runEpoch;
  const current = beginChallengePhaseA(host, { floor: 2, intent: "next-floor", generationRequestId: 77 });
  const before = hostOwnershipSnapshot(host);
  assert.equal(abortChallengeMusicTransition({ transitionId: 999999 }, {
    adapter: host.adapter, reason: "late-release", restorePhase: "playing", runEpoch
  }), false);
  assert.deepEqual(hostOwnershipSnapshot(host), before,
    "an unknown transition id cannot restore the phase or release a reservation");
  assert.equal(abortChallengeMusicTransition({ transitionId: 999999 }, {
    adapter: host.adapter, reason: "late-release", restorePhase: "playing", runEpoch,
    generationRequestId: 77
  }), false);
  assert.deepEqual(hostOwnershipSnapshot(host), before);
  // An absent cleanup context has no transition at all.
  assert.equal(abortChallengeMusicTransition(null, {
    adapter: host.adapter, reason: "late-release", restorePhase: "playing", runEpoch
  }), false);
  assert.equal(abortChallengeMusicTransition({}, {
    adapter: host.adapter, reason: "late-release", restorePhase: "playing", runEpoch
  }), false);
  assert.deepEqual(hostOwnershipSnapshot(host), before);
  assert.equal(host.adapter.snapshot().proposedTransition.transitionId, current.transitionId);
});

test("R8-05 a late finally of a committed transition cannot touch a newer transition", async () => {
  const host = await playingHost();
  const runEpoch = host.adapter.snapshot().runEpoch;
  const a = beginPhaseA(host, { floorKey: "normal:A:1:2:2", floor: 2 });
  const phaseC = openPhaseC(host, a, { floorKey: "normal:A:1:2:2", floor: 2 });
  assert.equal((await waitForResult(host, phaseC.wait)).ready, true);
  assert.equal(host.adapter.snapshot().committedFloorKey, "normal:A:1:2:2");
  assert.equal(host.adapter.snapshot().hostPhase, "playing");
  // The player immediately takes the next stairs: B is the current transition.
  const b = beginPhaseA(host, { floorKey: "normal:A:1:3:3", floor: 3 });
  assert.equal(host.adapter.snapshot().hostPhase, "transition");
  const before = hostOwnershipSnapshot(host);
  // A's delayed finally names A's committed transition and the generation that
  // committed it. Releasing a committed transition is a classified no-op.
  const receipt = host.adapter.releaseFloorTransition(a.proposal.transitionId, {
    reason: "challenge-exit", generationRequestId: phaseC.generationRequestId
  });
  assert.equal(receipt.released, false);
  assert.equal(receipt.reason, "already-committed",
    "a committed transition is distinguished from an unknown one");
  const late = abortChallengeMusicTransition({ transitionId: a.proposal.transitionId }, {
    adapter: host.adapter, reason: "challenge-exit", restorePhase: "playing", runEpoch,
    generationRequestId: phaseC.generationRequestId
  });
  assert.equal(late, false, "a committed transition has no live proposal to release");
  assert.deepEqual(hostOwnershipSnapshot(host), before,
    "B's phase, proposal and playback ownership survive A's late finally");
  assert.equal(host.adapter.snapshot().proposedTransition.transitionId, b.proposal.transitionId);
  assert.equal(host.adapter.snapshot().committedFloorKey, "normal:A:1:2:2",
    "the committed Floor is never rolled back by the late finally");
});

test("R8-06 the AbortSignal listener and the finally may release the same transition twice", async () => {
  // The policy callback is the observable proof that the second release does
  // not even publish a policy change.
  const policyChanges = [];
  const host = await playingHost({ onPolicyChange: value => policyChanges.push(value) });
  const runEpoch = host.adapter.snapshot().runEpoch;
  const playsBefore = host.backend.plays.length;
  const transition = beginChallengePhaseA(host, { floor: 2, intent: "next-floor", generationRequestId: 86 });
  const reservationId = transition.navigationReservationId;
  assert.ok(reservationId, "the transition really reserved a prefetch slot");
  assert.equal(host.runtime.floorNavigationPrefetchState(reservationId), "pending");
  const controller = new AbortController();
  const release = () => abortChallengeMusicTransition(transition, {
    adapter: host.adapter, reason: "challenge-cancelled", restorePhase: "playing", runEpoch,
    generationRequestId: 86
  });
  controller.signal.addEventListener("abort", release, { once: true });
  // 1) The listener runs during controller.abort(), as in launchChallenge().
  const policiesBefore = policyChanges.length;
  controller.abort();
  const afterFirst = hostOwnershipSnapshot(host);
  const policiesAfterFirst = policyChanges.length;
  assert.ok(policiesAfterFirst > policiesBefore, "the real release publishes its policy");
  assert.equal(afterFirst.hostPhase, "playing");
  assert.equal(host.runtime.floorNavigationReservations.get(reservationId), undefined);
  // 2) The finally runs afterwards for the same request.
  assert.equal(release(), false, "the second release is a no-op");
  assert.deepEqual(hostOwnershipSnapshot(host), afterFirst,
    "the second release does not change any state");
  assert.equal(policyChanges.length, policiesAfterFirst,
    "the second release publishes no policy change at all");
  await flushMicrotasks();
  assert.equal(host.runtime.pendingPlayback, null);
  assert.equal(host.backend.plays.length, playsBefore, "no playback attempt is opened by the cleanup");
});

test("R8-07 a stale generationRequestId claim cannot restore the host phase", async () => {
  const host = await playingHost();
  const runEpoch = host.adapter.snapshot().runEpoch;
  const transition = beginChallengeMusicTransition({
    adapter: host.adapter, floor: 2, intent: "next-floor", generationRequestId: 78
  });
  assert.equal(transition.generationRequestId, 78);
  assert.equal(host.adapter.bindFloorGeneration(transition.transitionId, 79), true,
    "a newer generation request takes over the same transition");
  const before = hostOwnershipSnapshot(host);
  // The old cleanup context still claims generation 78.
  assert.equal(abortChallengeMusicTransition(transition, {
    adapter: host.adapter, reason: "challenge-exit", restorePhase: "playing", runEpoch,
    generationRequestId: 78
  }), false, "the stale generation claim cannot release the transition");
  assert.deepEqual(hostOwnershipSnapshot(host), before,
    "the host phase, proposal and reservation stay with generation 79");
  // The owner's own release still works.
  assert.equal(abortChallengeMusicTransition(transition, {
    adapter: host.adapter, reason: "challenge-cancelled", restorePhase: "playing", runEpoch,
    generationRequestId: 79
  }), true);
  assert.equal(host.adapter.snapshot().hostPhase, "playing");
});

test("R8-08 an old release never overwrites title, result or a newer run", async () => {
  const host = await playingHost();
  const firstRun = host.adapter.snapshot().runEpoch;
  const transition = beginChallengePhaseA(host, { floor: 2, intent: "next-floor", generationRequestId: 80 });
  // A result screen ends the run and owns the phase.
  await host.adapter.enterTerminal("result");
  assert.equal(host.adapter.snapshot().hostPhase, "result");
  const result = hostOwnershipSnapshot(host);
  assert.equal(abortChallengeMusicTransition(transition, {
    adapter: host.adapter, reason: "challenge-exit", restorePhase: "playing",
    runEpoch: firstRun, generationRequestId: 80
  }), false);
  assert.deepEqual(hostOwnershipSnapshot(host), result,
    "the result phase is never overwritten by an old release");
  // The title screen is the other terminal phase.
  await host.adapter.enterTerminal("title");
  assert.equal(host.adapter.snapshot().hostPhase, "title");
  const title = hostOwnershipSnapshot(host);
  assert.equal(abortChallengeMusicTransition(transition, {
    adapter: host.adapter, reason: "challenge-exit", restorePhase: "playing",
    runEpoch: firstRun, generationRequestId: 80
  }), false);
  assert.deepEqual(hostOwnershipSnapshot(host), title,
    "the title phase is never overwritten by an old release");
  // A newer run owns everything the old context could try to restore.
  host.adapter.beginRun();
  const secondRun = host.adapter.snapshot().runEpoch;
  assert.ok(secondRun > firstRun);
  const newer = beginChallengePhaseA(host, { floor: 1, intent: "launch", generationRequestId: 81 });
  const newRun = hostOwnershipSnapshot(host);
  assert.equal(abortChallengeMusicTransition(transition, {
    adapter: host.adapter, reason: "challenge-exit", restorePhase: "result",
    runEpoch: firstRun, generationRequestId: 80
  }), false);
  assert.deepEqual(hostOwnershipSnapshot(host), newRun,
    "the newer run keeps its phase, proposal and reservations");
  assert.equal(host.adapter.snapshot().proposedTransition.transitionId, newer.transitionId);
});

test("R8-09 a delayed commit of a replaced transition cannot publish over the newer one", async () => {
  const host = await playingHost();
  const stale = beginChallengePhaseA(host, { floor: 2, intent: "next-floor", generationRequestId: 82 });
  const current = beginChallengePhaseA(host, { floor: 3, intent: "next-floor", generationRequestId: 83 });
  assert.equal(host.adapter.snapshot().proposedTransition.transitionId, current.transitionId);
  const before = hostOwnershipSnapshot(host);
  // The abandoned generation's commit arrives after the newer transition took
  // over the host phase.
  const refused = await host.adapter.commitFloorTransition(stale.transitionId, {
    floorKey: "normal:A:1:2:2", floor: 2, generationRequestId: 82
  });
  assert.equal(refused.outcome, "CANCELLED");
  assert.deepEqual(hostOwnershipSnapshot(host), before,
    "the stale commit publishes no Floor, phase or bypass");
  // The current transition still commits and keeps its ownership.
  const published = await host.adapter.commitFloorTransition(current.transitionId, {
    floorKey: "normal:A:1:3:3", floor: 3, generationRequestId: 83
  });
  assert.notEqual(published.outcome, "CANCELLED");
  assert.equal(host.adapter.snapshot().committedFloorKey, "normal:A:1:3:3");
});

test("R8-10 a direct release honours the generation claim and ignores an unusable one", async () => {
  const host = await playingHost();
  const transition = beginChallengeMusicTransition({
    adapter: host.adapter, floor: 2, intent: "next-floor", generationRequestId: 84
  });
  assert.equal(host.adapter.bindFloorGeneration(transition.transitionId, 85), true);
  const before = hostOwnershipSnapshot(host);
  // The production stair/generation cleanup calls the boolean release with its
  // own generation request id.
  assert.equal(host.adapter.abortFloorTransition(transition.transitionId, "generation-cancelled", {
    generationRequestId: 84
  }), false, "the older generation cannot release the newer owner's transition");
  assert.deepEqual(hostOwnershipSnapshot(host), before);
  // An unusable claim is not a mismatch: it must not leak the reservation.
  // `""` coerces to 0 and request ids start at 1, so it means "no claim".
  const released = host.adapter.releaseFloorTransition(transition.transitionId, {
    reason: "challenge-cancelled", generationRequestId: ""
  });
  assert.equal(released.released, true);
  assert.equal(released.ownedHostPhase, true);
  assert.equal(host.adapter.snapshot().hostPhase, "playing");
  // The same holds for a non-numeric claim.
  const next = beginChallengeMusicTransition({
    adapter: host.adapter, floor: 3, intent: "next-floor", generationRequestId: 89
  });
  const releasedNext = host.adapter.releaseFloorTransition(next.transitionId, {
    reason: "challenge-cancelled", generationRequestId: "not-a-number"
  });
  assert.equal(releasedNext.released, true, "an unusable claim still releases its own proposal");
  assert.equal(releasedNext.ownedHostPhase, true);
});

test("R8-11 a deferred Floor owns the transient phase, not a newer proposal", async () => {
  const host = await playingHost();
  const runEpoch = host.adapter.snapshot().runEpoch;
  const committed = host.adapter.proposeFloorTransition({
    floorKey: "normal:A:1:2:2", floor: 2, source: "stairs", intent: "next-floor"
  });
  host.adapter.prefetchFloorTransition(committed.transitionId, { floorKey: "normal:A:1:2:2", floor: 2 });
  // The Challenge flow commits its Floor before the durable save publishes it.
  const commit = await host.adapter.floorCommitted("normal:A:1:2:2", {
    floor: 2, transitionId: committed.transitionId, deferPlaying: true
  });
  assert.notEqual(commit.outcome, "CANCELLED");
  assert.notEqual(host.adapter.snapshot().deferredFloor, null, "the committed Floor is not published yet");
  assert.equal(host.adapter.snapshot().hostPhase, "transition");
  const deferred = host.adapter.snapshot().deferredFloor;
  // A newer proposal exists while the deferred Floor still owns the phase.
  const newer = beginChallengePhaseA(host, { floor: 3, intent: "next-floor", generationRequestId: 87 });
  assert.equal(host.adapter.snapshot().proposedTransition.transitionId, newer.transitionId);
  const before = hostOwnershipSnapshot(host);
  assert.equal(abortChallengeMusicTransition(newer, {
    adapter: host.adapter, reason: "challenge-cancelled", restorePhase: "playing",
    runEpoch, generationRequestId: 87
  }), true, "the newer proposal is still released");
  assert.equal(host.adapter.snapshot().hostPhase, "transition",
    "the unpublished deferred Floor keeps the transient phase");
  assert.deepEqual(host.adapter.snapshot().deferredFloor, deferred,
    "the deferred Floor keeps its ownership");
  assert.equal(host.runtime.floorNavigationReservations.get(deferred.reservationId) == null, false,
    "the deferred Floor keeps its navigation reservation");
  assert.equal(host.runtime.floorNavigationReservations.get(newer.navigationReservationId), undefined,
    "the released proposal discards only its own reservation");
  const after = hostOwnershipSnapshot(host);
  for (const key of [
    "hostPhase", "deferredFloor", "committedFloorId", "committedFloorKey", "committedFloor",
    "playbackDemand", "pendingPlayback", "selectedTrackId", "gameBgmSuppressed"
  ]) {
    assert.deepEqual(after[key], before[key], `${key} belongs to the deferred Floor`);
  }
});

test("R8-12 releasing a bypass-pending proposal restores only its own reservation", async () => {
  const host = await playingHost();
  const runEpoch = host.adapter.snapshot().runEpoch;
  const transition = beginChallengePhaseA(host, { floor: 2, intent: "next-floor", generationRequestId: 88 });
  assert.ok(transition.navigationReservationId, "the transition owns a navigation reservation");
  assert.equal(host.adapter.continueWithGameBgm({ transitionId: transition.transitionId }).accepted, true,
    "the player chooses standard BGM for this transition");
  assert.equal(host.adapter.snapshot().proposedTransition.state, "BYPASSED_PENDING_GENERATION");
  assert.equal(host.adapter.snapshot().bypassReservation?.transitionId, transition.transitionId);
  const released = abortChallengeMusicTransition(transition, {
    adapter: host.adapter, reason: "challenge-cancelled", restorePhase: "playing",
    runEpoch, generationRequestId: 88
  });
  assert.equal(released, true);
  assert.equal(host.adapter.snapshot().hostPhase, "playing");
  assert.equal(host.adapter.snapshot().bypassReservation, null,
    "the release drops its own bypass reservation");
  assert.equal(host.adapter.snapshot().bypass, null,
    "the release never installs a committed bypass");
  assert.equal(host.adapter.snapshot().proposedTransition, null);
  assert.equal(host.runtime.floorNavigationReservations.get(transition.navigationReservationId), undefined,
    "the released bypass-pending proposal discards its own reservation");
  assert.equal(host.runtime.floorNavigationPrefetchState(transition.navigationReservationId), null);
});

test("R8-14 a release never rewrites a phase the proposal no longer owns", async () => {
  const host = await playingHost();
  const runEpoch = host.adapter.snapshot().runEpoch;
  const transition = beginChallengePhaseA(host, { floor: 2, intent: "next-floor", generationRequestId: 90 });
  // The host moved on (pause menu opened while the transition was pending): the
  // transient phase is no longer the proposal's to restore.
  host.adapter.setPhase("paused");
  assert.equal(host.adapter.snapshot().hostPhase, "paused");
  const before = hostOwnershipSnapshot(host);
  assert.equal(abortChallengeMusicTransition(transition, {
    adapter: host.adapter, reason: "challenge-cancelled", restorePhase: "playing",
    runEpoch, generationRequestId: 90
  }), true, "the proposal is still released");
  assert.equal(host.adapter.snapshot().hostPhase, "paused",
    "the current phase is not restored to the proposal's returnPhase");
  const after = hostOwnershipSnapshot(host);
  assert.deepEqual(after.proposals, before.proposals.filter(entry => entry.transitionId !== transition.transitionId));
  assert.deepEqual(after.reservations, before.reservations.filter(id => id !== String(transition.navigationReservationId)));
  assert.equal(after.currentProposalId, null);
  // A proposal that recorded a meaningful predecessor phase restores it itself;
  // the caller's stale phase must not override it on the way back.
  const next = beginChallengePhaseA(host, { floor: 3, intent: "next-floor", generationRequestId: 91 });
  assert.equal(host.adapter.snapshot().hostPhase, "transition");
  assert.equal(abortChallengeMusicTransition(next, {
    adapter: host.adapter, reason: "challenge-cancelled", restorePhase: "title",
    runEpoch, generationRequestId: 91
  }), true);
  assert.equal(host.adapter.snapshot().hostPhase, "paused",
    "the proposal's own recorded phase wins over the caller's stale phase");
});

test("R8-13 the production cleanup carries its generation claim", async () => {
  const main = readFileSync(new URL("../src/main.js", import.meta.url), "utf8");
  // One call expression, bounded by its closing statement.
  const callBody = segment => {
    const lines = [];
    for (const line of segment.split("\n")) {
      lines.push(line);
      if (line.trim() === "});" || line.trim().endsWith('");')) break;
    }
    return lines.join("\n");
  };
  // Every generation cleanup passes the request that owns the transition; a
  // boolean release without the right claim would revoke a newer generation.
  // The order is the file order of the call sites.
  const releases = main.split("musicHostAdapter.abortFloorTransition(").slice(1).map(callBody);
  const expectedClaims = [
    "context?.requestId ?? null", // cancelActiveFloorGeneration
    "requestId", // bind failure
    "requestId", // stale paint
    "requestId", // generation failure
    "musicHandoff?.generationRequestId ?? null", // Mugen legacy-clear save failure
    "musicHandoff?.generationRequestId ?? null", // Mugen legacy-clear owner change
    "musicHandoff?.generationRequestId ?? null", // Mugen visit save failure
    "musicHandoff?.generationRequestId ?? null", // Mugen visit owner change
    "musicHandoff?.generationRequestId ?? null", // bundled checkpoint advance
    "context.requestId ?? null" // cancelChallengeMusicWait
  ];
  assert.equal(releases.length, expectedClaims.length,
    "every floor-transition release in main.js is accounted for");
  const claims = releases.map(body => {
    const match = body.match(/generationRequestId:\s*([^,\n}]+)/);
    assert.ok(match, `the release carries a generation claim: ${body.slice(0, 120)}`);
    return match[1].trim();
  });
  assert.deepEqual(claims, expectedClaims, "each call site names the generation bound to its transition");
  // The Challenge listener, finally and wait-error paths also carry the claim.
  const challengeClaims = main.split("abortChallengeMusicTransition(").slice(1).map(callBody).map(body => {
    const match = body.match(/generationRequestId:\s*([^,\n}]+)/);
    return match ? match[1].trim() : null;
  });
  assert.equal(challengeClaims.length, 4, "the four Challenge release sites are accounted for");
  assert.deepEqual(challengeClaims, [
    "context.musicTransition?.generationRequestId ?? context.requestId ?? null", // wait error
    "context.musicTransition?.generationRequestId ?? context.requestId ?? null", // wait not ready
    "request.waitContext?.musicTransition?.generationRequestId ?? null", // AbortSignal listener
    "request.waitContext?.musicTransition?.generationRequestId ?? null" // finally
  ]);
});
