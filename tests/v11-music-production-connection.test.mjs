/**
 * v1.1 DSR Track A/B review RC-07: production-connection integration tests.
 *
 * These tests import the same module `src/main.js` uses
 * (`createExplorationMusicWait`, `settleDurableExplorationMusic`,
 * `challengeMusicRunMode`) together with the real MusicHostAdapter, the real
 * Audio3 runtime and the real floor-music gate. They do not reimplement the
 * completion notification: the assertion is made on the production wait
 * result, not on a view field or a copied helper.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { createFloorMusicGate, FLOOR_MUSIC_DECISION_DELAY_MS } from "../src/audio3/floor-music-gate.js";
import { createMusicFloorDiagnosticLog } from "../src/audio3/music-floor-diagnostics.js";
import { createMusicHostAdapter } from "../src/audio3/music-host-adapter.js";
import { MemoryMusicLibraryRepository } from "../src/audio3/music-library.js";
import { MusicPlayerRuntime } from "../src/audio3/music-player.js";
import {
  challengeMusicRunMode,
  createExplorationMusicWait,
  settleDurableExplorationMusic,
  shouldBeginChallengeMusicRun
} from "../src/exploration-music-wait.js";
import { resolveGenerationAction } from "../src/generation-actions.js";
import {
  createChallengeFloorMusicStarter, createFloorMusicStarter, createGameExplorationMusicWait, explorationMusicWaitPolicy
} from "../src/exploration-music-connection.js";
import {
  classifyMusicWaitFailure, decideHostMusicRecovery, evaluateDurableMusicSettlement,
  planChallengeStartRecovery
} from "../src/exploration-lifecycle.js";

class HostClock {
  time = 0;
  nextTimerId = 0;
  timers = new Map();
  visible = true;
  now = () => this.time;
  isVisible = () => this.visible;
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

class FloorBackend {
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
      playCalls: 0,
      async play() { this.playCalls += 1; this.paused = false; },
      pause() { this.paused = true; }
    };
    const handle = { url, element, ended: false };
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

function trackRecords(count) {
  return Array.from({ length: count }, (_, index) => ({
    id: `track-${String.fromCharCode(97 + index)}`,
    name: `Track ${String.fromCharCode(65 + index)}`,
    relativePath: `Track ${String.fromCharCode(65 + index)}.mp3`,
    size: 4,
    duration: 30,
    order: index
  }));
}

function sourceFactory() {
  const requests = [];
  const factory = (track, options = {}) => {
    const entry = deferred();
    requests.push(entry);
    options.signal?.addEventListener?.("abort", () => {
      entry.reject(Object.assign(new Error("source read aborted"), { name: "AbortError", code: "music-aborted" }));
    });
    return entry.promise;
  };
  factory.requests = requests;
  return factory;
}

async function createHost({ trackCount = 1, failPlays = 0, settings = {}, source = null } = {}) {
  const clock = new HostClock();
  const repository = new MemoryMusicLibraryRepository();
  const records = trackRecords(trackCount);
  await repository.addTracks(records);
  repository.settings = {
    enabled: true,
    currentTrackId: records[0]?.id || null,
    changeOnFloor: true,
    ...settings
  };
  const backend = new FloorBackend({ failPlays });
  const diagnostics = [];
  const runtime = new MusicPlayerRuntime({
    backend,
    repository,
    clock,
    resolveTrackSource: source || (async track => ({ url: `test-audio://${track.id}`, needsRevoke: false }))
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
  return { clock, repository, records, backend, runtime, adapter, gate, diagnostics };
}

let requestCounter = 0;
function openWait(host, {
  floorKey = "normal:A:1:1:7", floor = 1, mode = "normal", intent = "launch",
  finishHost = true, retryable = true, isCancelled = null, prepare = false,
  beginRun = false, expectedSource = null
} = {}) {
  if (beginRun || !host.adapter.snapshot().runEpoch) host.adapter.beginRun();
  const runEpoch = host.adapter.snapshot().runEpoch;
  const requestId = ++requestCounter;
  let owner = null;
  const context = {};
  // Use the same production starter factory as main.js. `prepare` selects the
  // stairs/next-floor shape (propose -> prepare -> deferred commit) versus the
  // launch shape used by a first departure.
  const startPlayback = mode === "challenge"
    ? createChallengeFloorMusicStarter({
      adapter: host.adapter,
      runEpoch,
      floorKey,
      floor,
      requestId,
      intent,
      onOwner: value => { owner = value; context.musicOwner = value; }
    })
    : createFloorMusicStarter({
      adapter: host.adapter,
      runEpoch,
      floorKey,
      floor,
      source: intent,
      intent,
      generationRequestId: requestId,
      regenerate: false,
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
    ownsWait: isCancelled,
    initializeGameMusic: () => ({ status: "ready", error: null, promise: Promise.resolve() })
  });
  return { wait, context, runEpoch, requestId, owner: () => owner };
}

async function pump(host, wait, { steps = 8, advanceMs = 0 } = {}) {
  for (let index = 0; index < steps; index += 1) {
    wait.inspect();
    await flushMicrotasks();
    if (advanceMs) host.clock.advance(advanceMs);
  }
  wait.inspect();
  await flushMicrotasks();
}

async function waitForResult(host, wait, { steps = 20, advanceMs = 0 } = {}) {
  for (let index = 0; index < steps; index += 1) {
    if (wait.settled()) return wait.result;
    await pump(host, wait, { steps: 1, advanceMs });
  }
  throw new Error("the wait did not settle");
}

async function advanceThrough(host, milliseconds, stepMs = 500) {
  let remaining = milliseconds;
  while (remaining > 0) {
    host.clock.advance(Math.min(stepMs, remaining));
    remaining -= stepMs;
    await flushMicrotasks(20);
  }
  await flushMicrotasks();
}

// T01 -----------------------------------------------------------------------
test("T01 the production wait starts exploration from the real completion result", async () => {
  const source = sourceFactory();
  const host = await createHost({ source });
  const { wait } = openWait(host, { beginRun: true });
  const settled = waitForResult(host, wait, { steps: 4 });
  await pump(host, wait, { steps: 2 });
  assert.equal(wait.settled(), false, "exploration must wait for readiness");
  source.requests.at(-1).resolve({ url: "test-audio://ready", needsRevoke: false });
  const result = await settled;
  assert.equal(result.ready, true, "the authoritative wait result must grant the start");
  assert.equal(result.outcome, "COMMITTED");
  assert.equal(result.attemptId, 1);
  assert.ok(result.playbackRequestId > 0);
  assert.equal(host.runtime.playing, true);
});

// P0 regression ------------------------------------------------------------
test("P0: the finish notification is the wait result, not a view.ready field", async () => {
  const source = sourceFactory();
  const host = await createHost({ source });
  host.adapter.beginRun();
  const runEpoch = host.adapter.snapshot().runEpoch;
  const finishNotifications = [];
  const views = [];
  let owner = null;
  const session = host.gate.open({
    mode: "normal",
    intent: "launch",
    runEpoch,
    floor: 1,
    floorKey: "normal:A:1:1:p0",
    startPlayback: () => {
      const transitionId = host.adapter.proposeFloorTransition({
        source: "launch", intent: "launch", floorKey: "normal:A:1:1:p0", floor: 1
      })?.transitionId ?? null;
      owner = Object.freeze({ runEpoch, transitionId });
      return {
        owner,
        commit: host.adapter.floorCommitted("normal:A:1:1:p0", {
          runEpoch, transitionId, floor: 1, source: "launch", modal: false, deferPlaying: true
        })
      };
    },
    canStart: () => ({ status: "ready" }),
    onFinish: result => finishNotifications.push(result),
    onUpdate: view => views.push(view)
  });
  session.inspect();
  await flushMicrotasks();
  source.requests.at(-1).resolve({ url: "test-audio://p0", needsRevoke: false });
  for (let index = 0; index < 12; index += 1) {
    session.inspect();
    await flushMicrotasks();
  }
  const result = await session.wait();
  assert.equal(result.ready, true);
  assert.equal(finishNotifications.length, 1, "completion is announced exactly once");
  assert.equal(finishNotifications[0], result,
    "the observer receives the same authoritative object as wait()");
  const finalView = views.at(-1);
  assert.equal(Object.hasOwn(finalView, "ready"), false,
    "the UI view is not a completion result; view.ready never existed");
  assert.equal(Boolean(finalView.ready), false,
    "the pre-fix `view.ready` conversion would have reported failure");
});

// T02 -----------------------------------------------------------------------
test("T02 music OFF starts exploration without waiting or playing", async () => {
  const host = await createHost({ settings: { enabled: false } });
  const { wait } = openWait(host, { beginRun: true });
  const result = await waitForResult(host, wait, { steps: 4 });
  assert.equal(result.ready, true);
  assert.equal(result.outcome, "OFF");
  assert.equal(wait.view().decisionNeeded, false);
  assert.equal(host.backend.plays.length, 0);
});

// T03 -----------------------------------------------------------------------
test("T03 a failed first load is retried on the same track and reaches readiness", async () => {
  const host = await createHost({ failPlays: 1 });
  const selected = host.runtime.settings.currentTrackId;
  const { wait } = openWait(host, { beginRun: true });
  await pump(host, wait, { steps: 8 });
  assert.equal(wait.view().phase, "failed");
  const retried = await wait.retry();
  assert.equal(retried.accepted, true, `retry refused: ${retried.reason}`);
  await pump(host, wait, { steps: 12 });
  const result = await waitForResult(host, wait, { steps: 3 });
  assert.equal(result.ready, true);
  assert.equal(host.runtime.settings.currentTrackId, selected);
  assert.equal(host.runtime.playing, true);
  assert.equal(host.backend.plays.length, 1);
});

test("T03b the retry path forwards the input gesture unlock to the attempt", async () => {
  const host = await createHost({ failPlays: 1 });
  const { wait } = openWait(host, { beginRun: true });
  await pump(host, wait, { steps: 8 });
  let unlocked = 0;
  const retried = await wait.retry({ unlock: () => { unlocked += 1; } });
  assert.equal(retried.accepted, true);
  assert.equal(unlocked, 1, "the user gesture reaches the Audio3 retry path");
});

// T04 -----------------------------------------------------------------------
test("T04 rapid retry taps join the one live retry instead of starting parallel attempts", async () => {
  const source = sourceFactory();
  const host = await createHost({ failPlays: 1, source });
  const { wait } = openWait(host, { beginRun: true });
  await pump(host, wait, { steps: 8 });
  const first = wait.retry();
  const second = wait.retry();
  const third = wait.retry();
  const results = await Promise.all([first, second, third]);
  assert.equal(results.filter(result => result?.accepted).length, 3);
  assert.equal(results[1].joined, true);
  assert.equal(results[2].joined, true);
  assert.equal(wait.session.view().retry.joins >= 2, true);
  assert.equal(host.runtime.pendingPlayback?.id, results[0].playbackRequestId);
});

// T05 -----------------------------------------------------------------------
test("T05 an expired attempt is fenced and replaced by a new request id", async () => {
  const source = sourceFactory();
  const host = await createHost({ source });
  const { wait } = openWait(host, { beginRun: true });
  await pump(host, wait, { steps: 4 });
  const firstRequest = wait.session.view().playbackRequestId;
  assert.ok(firstRequest > 0);
  await advanceThrough(host, 60_100);
  await pump(host, wait, { steps: 4 });
  assert.equal(host.runtime.pendingPlayback, null);
  // Phase A may have timed out during the long generation and the first
  // attempt may then have resolved one fallback source before its own 60s
  // deadline. The retry must add exactly one new source request, not a burst.
  const requestsBeforeRetry = source.requests.length;
  const retried = await wait.retry();
  assert.equal(retried.accepted, true);
  assert.ok(retried.playbackRequestId > firstRequest, "the expired request id is never reused");
  assert.equal(source.requests.length, requestsBeforeRetry + 1);
});

// T06 -----------------------------------------------------------------------
test("T06 an unreleased I/O owner refuses the explicit retry with a reason", async () => {
  const host = await createHost({ failPlays: 1 });
  const { wait } = openWait(host, { beginRun: true });
  await pump(host, wait, { steps: 8 });
  host.runtime.ioArbiter.quarantineTimedOutIo(new Promise(() => {}));
  const playsBefore = host.backend.playUrls.length;
  const retried = await wait.retry();
  assert.equal(retried.accepted, false);
  assert.equal(retried.reason, "release-pending");
  assert.equal(host.backend.playUrls.length, playsBefore, "no physical attempt was started");
});

// T07 / T08 ---------------------------------------------------------------
test("T07/T08 automatic recovery never starts a new attempt and never treats a refusal as success", async () => {
  const host = await createHost({ failPlays: 1 });
  const { wait } = openWait(host, { beginRun: true });
  await pump(host, wait, { steps: 8 });
  const playsBefore = host.backend.playUrls.length;
  const recovered = await wait.session.autoRecover({ trigger: "visibility" });
  assert.equal(recovered.handled, false, "a failed wait has no live attempt to continue");
  assert.ok(["REFUSED", "NOTHING_TO_RESUME"].includes(recovered.outcome));
  assert.equal(host.backend.playUrls.length, playsBefore, "automatic recovery started no new attempt");
  assert.equal(host.runtime.pendingPlayback, null);

  // A live loading request is merely joined, not duplicated.
  const source = sourceFactory();
  const liveHost = await createHost({ source });
  const live = openWait(liveHost, { beginRun: true });
  await pump(liveHost, live.wait, { steps: 2 });
  const requestsBefore = source.requests.length;
  const joined = await live.wait.session.autoRecover({ trigger: "online" });
  assert.equal(joined.handled, true);
  assert.equal(joined.outcome, "JOINED");
  assert.equal(source.requests.length, requestsBefore);
});

test("T07b automatic recovery continues a recoverable request without a new request id", async () => {
  const source = sourceFactory();
  const host = await createHost({ source });
  const { wait } = openWait(host, { beginRun: true });
  await pump(host, wait, { steps: 2 });
  const pending = host.runtime.pendingPlayback;
  assert.ok(pending);
  const requestId = pending.id;
  // The runtime exposes a recoverable request after a transient start failure;
  // model that same state without allocating a new request.
  pending.state = "recoverable";
  pending.waitingReason = "WAITING_FOR_SOURCE";
  let restarted = null;
  const originalStart = host.runtime.startForegroundPlaybackAttempt.bind(host.runtime);
  host.runtime.startForegroundPlaybackAttempt = value => {
    restarted = value;
    return originalStart(value);
  };
  const recovered = await wait.session.autoRecover({ trigger: "visibility" });
  assert.equal(recovered.handled, true, `auto recovery refused: ${recovered.reason}`);
  assert.equal(recovered.outcome, "CONTINUED");
  assert.equal(restarted, pending,
    "automatic recovery restarts the existing request instead of allocating a new one");
  assert.equal(requestId, pending.id);
});

// T09 -----------------------------------------------------------------------
test("T09 an explicit standard-BGM choice settles the wait as BYPASSED", async () => {
  const source = sourceFactory();
  const host = await createHost({ source });
  const { wait } = openWait(host, { beginRun: true });
  await pump(host, wait, { steps: 3 });
  await advanceThrough(host, FLOOR_MUSIC_DECISION_DELAY_MS + 100);
  wait.inspect();
  assert.equal(wait.view().decisionNeeded, true);
  assert.equal(wait.session.bypass(), true);
  const result = await waitForResult(host, wait, { steps: 3 });
  assert.equal(result.ready, true);
  assert.equal(result.outcome, "BYPASSED");
  assert.equal(host.adapter.isBypassed(1), true);
  assert.equal(host.backend.playUrls.length, 0);
});

// T10 / T20 -----------------------------------------------------------------
test("T10/T20 an older wait cannot bypass the floor owned by a newer wait", async () => {
  const source = sourceFactory();
  const host = await createHost({ trackCount: 2, source });
  const first = openWait(host, { beginRun: true, floorKey: "normal:A:1:1:31", floor: 1, finishHost: false });
  await pump(host, first.wait, { steps: 2 });
  const second = openWait(host, { floorKey: "normal:A:1:2:32", floor: 2, intent: "next-floor", finishHost: false });
  await pump(host, second.wait, { steps: 2 });
  assert.notEqual(first.owner().transitionId, second.owner().transitionId);
  await advanceThrough(host, FLOOR_MUSIC_DECISION_DELAY_MS + 100);
  first.wait.inspect();
  second.wait.inspect();
  assert.equal(first.wait.session.bypass(), false, "a stale wait must not authorize a bypass");
  const result = await waitForResult(host, first.wait, { steps: 3 });
  assert.equal(result.ready, false);
  assert.equal(result.outcome, "CANCELLED");
  assert.equal(result.reason, "stale-floor-owner");
  assert.equal(host.adapter.snapshot().bypass ?? null, null, "the newer floor was not bypassed");
  assert.equal(host.adapter.snapshot().bypassReservation ?? null, null);
});

// T11 -----------------------------------------------------------------------
test("T11 a superseded attempt's late source cannot satisfy the current wait", async () => {
  const source = sourceFactory();
  const host = await createHost({ source });
  const { wait } = openWait(host, { beginRun: true });
  await pump(host, wait, { steps: 3 });
  const firstRequest = wait.session.view().playbackRequestId;
  await advanceThrough(host, 60_100);
  const retried = await wait.retry();
  assert.equal(retried.accepted, true);
  assert.ok(retried.playbackRequestId > firstRequest);
  source.requests[0].resolve({ url: "test-audio://late-old", needsRevoke: true });
  await flushMicrotasks();
  await pump(host, wait, { steps: 4 });
  assert.equal(host.backend.playUrls.includes("test-audio://late-old"), false);
  assert.equal(wait.settled(), false, "the current wait is still open for its own new source");
  source.requests.at(-1).resolve({ url: "test-audio://new", needsRevoke: false });
  const result = await waitForResult(host, wait, { steps: 12 });
  assert.equal(result.ready, true);
  assert.equal(host.backend.playUrls.at(-1), "test-audio://new");
});

// T12 / T13 / T27 -----------------------------------------------------------
for (const [id, mode] of [["T12", "challenge"], ["T13", "challenge-mixed"]]) {
  test(`${id} T27 ${mode} retry is available while the host floor is deferred and the post-save finaliser publishes it`, async () => {
    const host = await createHost({ failPlays: 1 });
    const { wait, owner } = openWait(host, {
      beginRun: true, mode, intent: "challenge", floorKey: `challenge:A:1:1:${id}`, finishHost: false
    });
    await pump(host, wait, { steps: 8 });
    assert.equal(wait.view().phase, "failed");
    assert.equal(wait.view().retry.available, true, "finishHost:false must not disable retry");
    const retried = await wait.retry();
    assert.equal(retried.accepted, true);
    await pump(host, wait, { steps: 12 });
    const ready = await waitForResult(host, wait, { steps: 3 });
    assert.equal(ready.ready, true);
    assert.equal(host.adapter.floorPlaybackReadiness(owner()).ready, true);
    assert.ok(host.adapter.snapshot().deferredFloor, "the saved floor is still deferred before finalisation");
    // T27: the production post-save finaliser publishes the deferred floor.
    const committed = await settleDurableExplorationMusic({
      adapter: host.adapter,
      owner: owner(),
      expectedFloorKey: `challenge:A:1:1:${id}`,
      mode
    });
    assert.equal(committed.outcome, "COMMITTED");
    assert.equal(host.adapter.snapshot().deferredFloor ?? null, null);
    assert.equal(host.adapter.snapshot().committedFloorKey, `challenge:A:1:1:${id}`);
  });
}

test("T27 a durable Mugen/MME visit finaliser publishes the saved floor's music owner", async () => {
  const host = await createHost({ trackCount: 2 });
  const key = "mugen:visit:floor:3:visit-rc04";
  const { wait, owner } = openWait(host, {
    beginRun: true, mode: "mugen", intent: "resume", floorKey: key, floor: 3, finishHost: false
  });
  await pump(host, wait, { steps: 10 });
  assert.equal((await waitForResult(host, wait, { steps: 3 })).ready, true);
  assert.ok(host.adapter.snapshot().deferredFloor, "the durable visit owns a deferred playback before finalisation");
  const committed = await settleDurableExplorationMusic({
    adapter: host.adapter,
    owner: owner(),
    expectedFloorKey: key,
    mode: "mugen"
  });
  assert.equal(committed.outcome, "COMMITTED");
  assert.equal(committed.mode, "mugen");
  assert.equal(host.adapter.snapshot().deferredFloor ?? null, null);
  assert.equal(host.adapter.snapshot().committedFloorKey, key);
});

// T14 / T15 / T17 -----------------------------------------------------------
test("T14/T15 the Challenge run is opened by lifecycle, not by the pre-commit floor number", () => {
  assert.equal(challengeMusicRunMode({ hasActiveRun: true, screen: "playing" }), "continue",
    "1F -> 2F keeps the music run");
  assert.equal(challengeMusicRunMode({ hasActiveRun: true, screen: "pause" }), "continue",
    "an installed run stays the same run outside the playing screen");
  assert.equal(challengeMusicRunMode({ hasActiveRun: false, screen: "playing" }), "new",
    "a new departure opens a run even on floor 1");
  assert.equal(challengeMusicRunMode({ hasActiveRun: false, screen: "title" }), "new",
    "a resume/new entry opens a run");
  assert.equal(challengeMusicRunMode({ hasActiveRun: true, screen: "playing", deathRegeneration: true }), "reuse",
    "death regeneration never sends a new track");
  assert.equal(shouldBeginChallengeMusicRun({ hasActiveRun: true, screen: "playing" }), false);
  assert.equal(shouldBeginChallengeMusicRun({ hasActiveRun: false, screen: "playing" }), true);
});

test("T14c the production wait policy keeps finishHost and retryable independent", () => {
  const launch = explorationMusicWaitPolicy({ intent: "launch" });
  assert.equal(launch.finishHost, true);
  assert.equal(launch.retryable, true);

  const durable = explorationMusicWaitPolicy({ intent: "resume", durableDeferred: true });
  assert.equal(durable.finishHost, false, "the durable save owns publication");
  assert.equal(durable.retryable, true, "deferred publication does not disable retry");

  const challenge = explorationMusicWaitPolicy({ challenge: true, intent: "challenge" });
  assert.equal(challenge.finishHost, false);
  assert.equal(challenge.retryable, true);

  const regeneration = explorationMusicWaitPolicy({ intent: "regenerate" });
  assert.equal(regeneration.finishHost, false);
  assert.equal(regeneration.retryable, false, "only same-floor regeneration opts out of retry");
});

test("T14d the stairs handoff starter reuses the prepared transition", async () => {
  const host = await createHost({ trackCount: 1 });
  host.adapter.beginRun();
  const runEpoch = host.adapter.snapshot().runEpoch;
  const handoff = host.adapter.proposeFloorTransition({
    source: "stairs", intent: "next-floor", floorKey: "normal:A:1:2:handoff", floor: 2
  });
  assert.ok(handoff?.transitionId);
  const starter = createFloorMusicStarter({
    adapter: host.adapter,
    runEpoch,
    floorKey: "normal:A:1:2:handoff",
    floor: 2,
    source: "stairs",
    intent: "next-floor",
    handoffTransitionId: handoff.transitionId
  });
  const result = starter(false);
  assert.equal(result.owner.transitionId, handoff.transitionId,
    "the prepared stairs transition is reused, not replaced");
  const commit = await result.commit;
  assert.equal(commit.outcome, "WAITING");
  assert.equal(host.adapter.snapshot().committedFloorKey, "normal:A:1:2:handoff");
});

test("T14b a next-floor wait keeps the same runEpoch and a new departure changes it", async () => {
  const host = await createHost({ trackCount: 2 });
  const first = openWait(host, {
    beginRun: true, mode: "challenge", intent: "challenge", floorKey: "challenge:A:1:1:51", finishHost: false
  });
  await pump(host, first.wait, { steps: 8 });
  assert.equal((await waitForResult(host, first.wait, { steps: 3 })).ready, true);
  const next = openWait(host, {
    mode: "challenge", intent: "next-floor", floorKey: "challenge:A:1:2:52", floor: 2, finishHost: false
  });
  assert.equal(next.runEpoch, first.runEpoch, "a next floor stays in the same run");
  assert.equal(shouldBeginChallengeMusicRun({ hasActiveRun: true, screen: "playing" }), false);
});

// T16 / T17 -----------------------------------------------------------------
test("T16/T17 cancel is idempotent, releases ownership and allows a clean re-departure", async () => {
  const source = sourceFactory();
  const host = await createHost({ source });
  const first = openWait(host, {
    beginRun: true, mode: "challenge", intent: "challenge", floorKey: "challenge:A:1:1:61", finishHost: false
  });
  await pump(host, first.wait, { steps: 3 });
  assert.ok(host.adapter.snapshot().deferredFloor, "the cancelled floor owned a deferred playback");
  assert.equal(first.wait.cancel("user-cancel"), true);
  const result = await waitForResult(host, first.wait, { steps: 4 });
  assert.equal(result.ready, false);
  assert.equal(result.outcome, "CANCELLED");
  assert.equal(first.wait.cancel("second-cancel"), false, "a second cancel is a no-op");
  assert.equal(host.adapter.snapshot().committedFloorId, null);
  assert.equal(host.adapter.snapshot().deferredFloor ?? null, null);
  assert.equal(host.runtime.pendingPlayback, null);

  // T17: a post-cancel departure opens a new run and succeeds.
  host.adapter.beginRun();
  const second = openWait(host, {
    mode: "challenge", intent: "challenge", floorKey: "challenge:A:1:1:62", finishHost: false
  });
  assert.notEqual(second.runEpoch, first.runEpoch);
  await pump(host, second.wait, { steps: 3 });
  source.requests.at(-1).resolve({ url: "test-audio://redeparture", needsRevoke: false });
  await pump(host, second.wait, { steps: 10 });
  assert.equal((await waitForResult(host, second.wait, { steps: 3 })).ready, true);
});

// T18 -----------------------------------------------------------------------
test("T18 a failed durable commit can roll the deferred music ownership back safely", async () => {
  const source = sourceFactory();
  const host = await createHost({ source });
  const { wait, owner } = openWait(host, {
    beginRun: true, mode: "challenge", intent: "challenge", floorKey: "challenge:A:1:1:71", finishHost: false
  });
  await pump(host, wait, { steps: 3 });
  source.requests.at(-1).resolve({ url: "test-audio://save-failure", needsRevoke: false });
  await pump(host, wait, { steps: 10 });
  assert.equal((await waitForResult(host, wait, { steps: 3 })).ready, true);
  assert.ok(host.adapter.snapshot().deferredFloor, "the uncommitted floor owns a deferred playback");
  // Save failure: the caller cancels the uncommitted floor and restores.
  assert.equal(host.adapter.cancelFloorPlayback(owner()), true);
  host.adapter.setPhase("title");
  assert.equal(host.adapter.snapshot().committedFloorId, null);
  assert.equal(host.adapter.snapshot().deferredFloor ?? null, null);
  assert.equal(host.runtime.pendingPlayback, null);
  assert.equal(host.runtime.settings.currentTrackId, host.records[0].id,
    "the failed commit never publishes the new selection");
});

// T19 -----------------------------------------------------------------------
test("T19 a music finalisation failure after a durable save releases ownership without rolling the floor back", async () => {
  const host = await createHost({ trackCount: 2 });
  const key = "challenge:A:1:1:81";
  const { wait, owner } = openWait(host, {
    beginRun: true, mode: "challenge", intent: "challenge", floorKey: key, finishHost: false
  });
  await pump(host, wait, { steps: 10 });
  assert.equal((await waitForResult(host, wait, { steps: 3 })).ready, true);
  assert.ok(host.adapter.snapshot().deferredFloor, "the deferred playback exists before finalisation");
  const committedBefore = host.adapter.snapshot().committedFloorKey;
  // Invalidate the deferred selection so the normal finish cannot publish it.
  void host.runtime.select("track-b");
  await flushMicrotasks();
  const result = await settleDurableExplorationMusic({
    adapter: host.adapter,
    owner: owner(),
    expectedFloorKey: key,
    mode: "challenge"
  });
  assert.ok(["BYPASSED", "TECHNICAL-FALLBACK"].includes(result.outcome),
    `the invalidated selection must exercise the failure path, got ${result.outcome}`);
  assert.equal(result.accepted, true, "a music-only failure must not fail the saved commit");
  assert.equal(host.adapter.snapshot().deferredFloor ?? null, null,
    "the uncommitted music ownership is released");
  assert.equal(host.adapter.snapshot().committedFloorKey, committedBefore,
    "the saved floor is not rolled back to its predecessor");
  assert.equal(host.adapter.snapshot().bypass?.kind, "technical-fallback",
    "a technical fallback is not labelled as the user's explicit bypass");
});

// T21 -----------------------------------------------------------------------
test("T21 same-floor regeneration never advances the track", async () => {
  const host = await createHost({ trackCount: 2 });
  const first = openWait(host, { beginRun: true, floorKey: "normal:A:1:1:91", floor: 1 });
  await pump(host, first.wait, { steps: 10 });
  assert.equal((await waitForResult(host, first.wait, { steps: 3 })).ready, true);
  const selected = host.runtime.settings.currentTrackId;
  await host.runtime.stopActive(host.runtime.handle, { reason: "death-regeneration" });
  let nextCalls = 0;
  const next = host.runtime.next.bind(host.runtime);
  host.runtime.next = (...args) => { nextCalls += 1; return next(...args); };
  const starter = createFloorMusicStarter({
    adapter: host.adapter,
    runEpoch: first.runEpoch,
    floorKey: "normal:A:1:1:91",
    floor: 1,
    regenerate: true
  });
  const regenerated = await starter(false).commit;
  assert.equal(regenerated.duplicate === true || regenerated.outcome === "COMMITTED", true);
  await flushMicrotasks();
  assert.equal(nextCalls, 0);
  assert.equal(host.runtime.settings.currentTrackId, selected);
  assert.equal(host.runtime.activeTrackId, selected);
});

// T22 -----------------------------------------------------------------------
test("T22 a per-frame gate failure is recorded once and the first cause is preserved", async () => {
  const host = await createHost({ failPlays: 1 });
  const log = createMusicFloorDiagnosticLog({ limit: 4 });
  // The default source resolves immediately, so the first backend play fails
  // and the gate enters its terminal failed phase.
  host.gate = createFloorMusicGate({
    adapter: host.adapter,
    now: host.clock.now,
    decisionDelayMs: FLOOR_MUSIC_DECISION_DELAY_MS,
    onDiagnostic: record => log.record("gate", record)
  });
  const opened = openWait(host, { beginRun: true });
  const { wait } = opened;
  await pump(host, wait, { steps: 40 });
  assert.equal(wait.view().phase, "failed");
  const failureRows = log.snapshot().filter(row => row.code === "failed" || row.stage === "failed");
  assert.equal(failureRows.length, 1, "40 inspected frames produced one failure row");
  assert.ok(log.stats().totalRecorded < 10, "the gate does not emit a row per inspected frame");
  const first = log.firstFailures().find(row => row.code === "failed");
  assert.ok(first, "the first failure remains addressable after later records");
  assert.equal(first.firstFailure, true);
  assert.equal(first.requestId, opened.requestId);
  assert.equal(first.gateAttemptId, 1);
  assert.equal(first.attemptId, null, "the gate attempt is not conflated with Audio3's attempt");
  assert.equal(first.playbackAttemptId, 1, "Audio3's attempt id is still available for correlation");
  assert.ok(first.playbackRequestId > 0);
});

// E01-E14: abnormal-end production decisions ---------------------------------

test("E01/E02 a current music-wait failure is routed to the existing restore path", async () => {
  const host = await createHost({ trackCount: 2 });
  const { wait, owner } = openWait(host, {
    beginRun: true, floorKey: "normal:A:1:1:e01", floor: 1, finishHost: false
  });
  await pump(host, wait, { steps: 3 });
  // The wait still owns the request, so an abnormal CANCELLED/stale result
  // must restore, not be mistaken for the user's explicit cancel.
  const classified = classifyMusicWaitFailure({
    result: { ready: false, outcome: "CANCELLED", reason: "stale-floor-owner" },
    cancelled: false,
    ownsRequest: true
  });
  assert.equal(classified.action, "RESTORE");
  assert.equal(host.adapter.cancelFloorPlayback(owner()), true);
  assert.equal(host.adapter.snapshot().deferredFloor ?? null, null);
  assert.equal(host.adapter.snapshot().committedFloorId, null);

  const cancelled = classifyMusicWaitFailure({
    result: { ready: false, outcome: "CANCELLED", reason: "request-cancelled" },
    cancelled: false,
    ownsRequest: true
  });
  assert.equal(cancelled.action, "ALREADY-RESTORED", "the explicit cancel path already restored");
  const superseded = classifyMusicWaitFailure({
    result: { ready: false, outcome: "CANCELLED", reason: "stale-floor-owner" },
    cancelled: false,
    ownsRequest: false
  });
  assert.equal(superseded.action, "STALE-OWNER", "an obsolete request must not restore over the new one");
});

test("E03 cancelling the uncommitted floor releases the deferred ownership and prior floor state", async () => {
  const host = await createHost({ trackCount: 1 });
  const first = openWait(host, { beginRun: true, floorKey: "normal:A:1:1:e03a", floor: 1 });
  await pump(host, first.wait, { steps: 10 });
  assert.equal((await waitForResult(host, first.wait, { steps: 3 })).ready, true);
  const previousKey = host.adapter.snapshot().committedFloorKey;
  const next = openWait(host, { floorKey: "normal:A:1:2:e03b", floor: 2, intent: "next-floor", finishHost: false });
  await pump(host, next.wait, { steps: 3 });
  assert.ok(host.adapter.snapshot().deferredFloor);
  assert.equal(host.adapter.cancelFloorPlayback(next.owner()), true);
  assert.equal(host.adapter.snapshot().deferredFloor ?? null, null);
  assert.equal(host.adapter.snapshot().committedFloorKey, previousKey,
    "the predecessor floor is restored only for the cancelled request");
});

test("E04/E05 challenge history: startup exceptions and post-owner cancellation stay bounded", async () => {
  const source = sourceFactory();
  const host = await createHost({ trackCount: 1, source });
  assert.throws(() => createGameExplorationMusicWait({
    gate: host.gate,
    startPlayback: () => { throw new Error("must not start"); },
    initializeGameMusic: () => { throw new Error("startup failed"); }
  }), /startup failed/,
  "an exception before the wait context is not swallowed by the wait wrapper");

  const noContext = planChallengeStartRecovery({ context: null, durableSaved: false });
  assert.equal(noContext.cancelWait, false);
  assert.equal(noContext.restoreUi, false, "the screen was never switched before a context exists");
  const noOwner = planChallengeStartRecovery({
    context: { previousGenerationState: {}, musicOwner: null }, durableSaved: false
  });
  assert.equal(noOwner.release, "none");
  assert.equal(noOwner.restoreUi, true, "screen restoration is independent from a music owner");
  const preSave = planChallengeStartRecovery({
    context: { previousGenerationState: {}, musicOwner: { runEpoch: 1 } }, durableSaved: false
  });
  assert.equal(preSave.release, "cancel");
  assert.equal(preSave.restoreUi, true);
  const postSave = planChallengeStartRecovery({
    context: { previousGenerationState: {}, musicOwner: { runEpoch: 1 } }, durableSaved: true
  });
  assert.equal(postSave.release, "abandon");
  assert.equal(postSave.restoreUi, false);
  assert.equal(postSave.safeReload, true);

  const opened = openWait(host, {
    beginRun: true, mode: "challenge", intent: "challenge", floorKey: "challenge:A:1:1:e05",
    finishHost: false
  });
  // finishHost:false keeps the deferred ownership until the caller cancels.
  await pump(host, opened.wait, { steps: 3 });
  assert.ok(host.adapter.snapshot().deferredFloor);
  assert.equal(opened.wait.cancel("challenge-error"), true);
  assert.equal((await waitForResult(host, opened.wait, { steps: 3 })).ready, false);
  assert.equal(host.adapter.snapshot().deferredFloor ?? null, null,
    "the challenge owner is released after a post-owner exception/cancel");
});

test("E06 a pre-save failure cancels only the uncommitted ownership", async () => {
  const host = await createHost({ trackCount: 1 });
  const opened = openWait(host, {
    beginRun: true, mode: "challenge", intent: "challenge", floorKey: "challenge:A:1:1:e06",
    finishHost: false
  });
  await pump(host, opened.wait, { steps: 10 });
  assert.equal((await waitForResult(host, opened.wait, { steps: 3 })).ready, true);
  assert.ok(host.adapter.snapshot().deferredFloor);
  assert.equal(host.adapter.cancelFloorPlayback(opened.owner()), true);
  assert.equal(host.adapter.snapshot().committedFloorKey, null);
  assert.equal(host.adapter.snapshot().deferredFloor ?? null, null);
});

test("E07/E08 unsafe or failed post-save settlements are not accepted as success", () => {
  const adapter = {
    snapshot: () => ({
      committedFloorKey: "challenge:A:1:1:e07",
      deferredFloor: null,
      bypass: { kind: "technical-fallback" }
    })
  };
  for (const result of [
    { outcome: "RELEASE-FAILED", accepted: false, released: false },
    { outcome: "ERROR", accepted: false, released: false },
    { outcome: "UNAVAILABLE", accepted: false, released: false },
    { outcome: "FLOOR-MISMATCH", accepted: false, released: true },
    { outcome: "STALE-OWNER", accepted: false, released: false }
  ]) {
    const settlement = evaluateDurableMusicSettlement({
      result, adapter, expectedFloorKey: "challenge:A:1:1:e07"
    });
    assert.equal(settlement.disposition, "RECOVER", `${result.outcome} must recover`);
  }
  const committed = evaluateDurableMusicSettlement({
    result: { outcome: "COMMITTED", accepted: true, released: true },
    adapter, expectedFloorKey: "challenge:A:1:1:e07"
  });
  assert.equal(committed.disposition, "PROCEED");
  const mismatch = evaluateDurableMusicSettlement({
    result: { outcome: "COMMITTED", accepted: true, released: true },
    adapter, expectedFloorKey: "challenge:A:1:2:other"
  });
  assert.equal(mismatch.disposition, "RECOVER", "a saved-floor mismatch is never successful");
});

test("E09 an old owner's release never touches the newer owner", async () => {
  const host = await createHost({ trackCount: 2 });
  const first = openWait(host, { beginRun: true, floorKey: "normal:A:1:1:e09a", floor: 1, finishHost: false });
  await pump(host, first.wait, { steps: 2 });
  const second = openWait(host, { floorKey: "normal:A:1:2:e09b", floor: 2, finishHost: false });
  await pump(host, second.wait, { steps: 2 });
  const newerTransition = host.adapter.snapshot().deferredFloor?.transitionId;
  assert.equal(host.adapter.cancelFloorPlayback(first.owner()), false,
    "the old owner cannot release the newer deferred floor");
  assert.equal(host.adapter.snapshot().deferredFloor?.transitionId, newerTransition);
});

test("E10/E11 visibility/online/resume are held once the wait grants ownership", () => {
  const owner = Object.freeze({ runEpoch: 1, transitionId: 7, generationRequestId: 9 });
  const held = decideHostMusicRecovery({
    generationContext: { musicOwner: owner },
    challengePending: null,
    challengeWait: null
  });
  assert.equal(held.route, "HELD");
  const challengeHeld = decideHostMusicRecovery({
    generationContext: null,
    challengePending: { waitContext: { musicOwner: owner } },
    challengeWait: null
  });
  assert.equal(challengeHeld.route, "HELD");
  const waiting = decideHostMusicRecovery({
    generationContext: { retryMusic: () => true },
    challengePending: null,
    challengeWait: null
  });
  assert.equal(waiting.route, "WAIT");
});

test("E12 normal automatic recovery is available again after exploration starts", () => {
  const recovery = decideHostMusicRecovery({
    generationContext: null,
    challengePending: null,
    challengeWait: null
  });
  assert.equal(recovery.route, "LEGACY");
});

test("E13 cancel and abnormal termination are idempotent when duplicated", async () => {
  const host = await createHost({ trackCount: 1, source: sourceFactory() });
  const opened = openWait(host, {
    beginRun: true, mode: "challenge", intent: "challenge", floorKey: "challenge:A:1:1:e13", finishHost: false
  });
  await pump(host, opened.wait, { steps: 2 });
  assert.equal(opened.wait.cancel("user-cancel"), true);
  assert.equal(opened.wait.cancel("abnormal-duplicate"), false);
  assert.equal((await waitForResult(host, opened.wait, { steps: 3 })).outcome, "CANCELLED");
  const repeated = classifyMusicWaitFailure({
    result: { ready: false, outcome: "CANCELLED", reason: "request-cancelled" },
    cancelled: true,
    ownsRequest: true
  });
  assert.equal(repeated.action, "ALREADY-RESTORED");
});

test("E14 normal start, same-track retry and explicit bypass remain covered", async () => {
  const ok = await createHost({ trackCount: 1 });
  const normal = openWait(ok, { beginRun: true });
  await pump(ok, normal.wait, { steps: 10 });
  assert.equal((await waitForResult(ok, normal.wait, { steps: 3 })).ready, true);

  const retryHost = await createHost({ failPlays: 1 });
  const retried = openWait(retryHost, { beginRun: true });
  await pump(retryHost, retried.wait, { steps: 8 });
  assert.equal((await retried.wait.retry()).accepted, true);
  await pump(retryHost, retried.wait, { steps: 12 });
  assert.equal((await waitForResult(retryHost, retried.wait, { steps: 3 })).ready, true);

  const source = sourceFactory();
  const bypassHost = await createHost({ source });
  const bypassed = openWait(bypassHost, { beginRun: true });
  await pump(bypassHost, bypassed.wait, { steps: 3 });
  await advanceThrough(bypassHost, FLOOR_MUSIC_DECISION_DELAY_MS + 100);
  bypassed.wait.inspect();
  assert.equal(bypassed.wait.session.bypass(), true);
  assert.equal((await waitForResult(bypassHost, bypassed.wait, { steps: 3 })).outcome, "BYPASSED");
});

// T25 -----------------------------------------------------------------------
test("T25 keyboard, pointer/touch and gamepad-normalized input reach the retry action", () => {
  const retry = { id: "retry" };
  const bypass = { id: "bypass" };
  const cancel = { id: "cancel" };
  const actions = [retry, bypass, cancel];

  const keyboard = resolveGenerationAction({
    actions, focusId: "retry", direction: 0, pressed: new Set(["Enter"])
  });
  assert.equal(keyboard.action, retry, "keyboard/gamepad confirm activates the focused action");
  const space = resolveGenerationAction({
    actions, focusId: "bypass", direction: 0, pressed: new Set(["Space"])
  });
  assert.equal(space.action, bypass);
  const escape = resolveGenerationAction({
    actions, focusId: "retry", direction: 0, pressed: new Set(["Escape"])
  });
  assert.equal(escape.action, cancel, "Escape/cancel wins over the focused retry");

  // Mouse and touch arrive through the same pointer hit-test result.
  for (const pointer of [retry, bypass]) {
    const resolved = resolveGenerationAction({ actions, focusId: "cancel", direction: 0, pointer });
    assert.equal(resolved.action, pointer, "pointer/touch activates the hit action");
  }

  // Gamepad D-pad/stick focus movement goes through the same direction value.
  const left = resolveGenerationAction({ actions, focusId: "bypass", direction: -1, pressed: new Set() });
  assert.equal(left.focused, retry);
  const right = resolveGenerationAction({ actions, focusId: "bypass", direction: 1, pressed: new Set(["Enter"]) });
  assert.equal(right.focused, cancel);
  assert.equal(right.action, cancel, "confirm is applied to the moved focus");
});

// T26 -----------------------------------------------------------------------
test("T26 OFF, Stop, pause and a newer selection stay authoritative over retry", async () => {
  const off = await createHost({ settings: { enabled: false } });
  const offWait = openWait(off, { beginRun: true, finishHost: false });
  const offReady = await waitForResult(off, offWait.wait, { steps: 3 });
  assert.equal(offReady.outcome, "OFF");
  const offRetry = await off.adapter.retryFloorPlayback({ owner: offWait.owner(), floor: 1 });
  assert.equal(offRetry.accepted, false);
  assert.equal(offRetry.reason, "music-off");

  const stopped = await createHost({ failPlays: 1 });
  const stoppedWait = openWait(stopped, { beginRun: true });
  await pump(stopped, stoppedWait.wait, { steps: 8 });
  await stopped.runtime.stopAll({ reason: "user-stop" });
  const stoppedResult = await stoppedWait.wait.retry();
  assert.equal(stoppedResult.accepted, false);
  assert.equal(stoppedResult.reason, "user-stopped");

  const paused = await createHost({ failPlays: 1 });
  const pausedWait = openWait(paused, { beginRun: true });
  await pump(paused, pausedWait.wait, { steps: 8 });
  paused.runtime.setUserPaused?.(true);
  const pausedResult = await pausedWait.wait.retry();
  assert.equal(pausedResult.accepted, false);
  assert.equal(pausedResult.reason, "user-paused");
});

// ---------------------------------------------------------------------------
// Review #6 (P1-01/P2-01): abnormal Challenge music-wait ends are gated by
// ownership before any map/screen/host/music state is touched.
// ---------------------------------------------------------------------------

const MAIN_SOURCE = readFileSync(new URL("../src/main.js", import.meta.url), "utf8");
const LAUNCH_START = MAIN_SOURCE.indexOf("async function launchChallenge(");
const LAUNCH_END = MAIN_SOURCE.indexOf("async function retryChallengeFloor(");
const CHALLENGE_WAIT_START = MAIN_SOURCE.indexOf("async function beginChallengeExplorationMusicWait(");
const CHALLENGE_WAIT_BODY = MAIN_SOURCE.slice(CHALLENGE_WAIT_START, LAUNCH_START);
const LAUNCH_BODY = MAIN_SOURCE.slice(LAUNCH_START, LAUNCH_END);

function challengeContext() {
  return {
    previousScreen: "challenge-select",
    previousGenerationState: { screen: "challenge-select" },
    musicOwner: { runEpoch: 1, transitionId: 11, generationRequestId: 21 }
  };
}

test("E15/E16 a current failure restores while a cancelled request does not restore twice", () => {
  const current = classifyMusicWaitFailure({
    result: { ready: false, outcome: "CANCELLED", reason: "stale-floor-owner" },
    cancelled: false,
    ownsRequest: true
  });
  assert.equal(current.action, "RESTORE", "the still-current request keeps the existing restore path");
  const currentPlan = planChallengeStartRecovery({
    context: challengeContext(), durableSaved: false, ownsContext: true
  });
  assert.equal(currentPlan.restoreUi, true);
  assert.equal(currentPlan.release, "cancel");
  assert.equal(currentPlan.safeReload, false);

  const cancelled = classifyMusicWaitFailure({
    result: { ready: false, outcome: "CANCELLED", reason: "user-cancel" },
    cancelled: true,
    ownsRequest: false
  });
  assert.equal(cancelled.action, "ALREADY-RESTORED", "an explicit cancel already ran the restore");
  const cancelledPlan = planChallengeStartRecovery({
    context: challengeContext(), durableSaved: false, ownsContext: false
  });
  assert.equal(cancelledPlan.restoreUi, false, "a restored request must not restore again");
  assert.equal(cancelledPlan.release, "cancel", "only this request's own recording may be released");
});

test("E17 an obsolete request leaves the newer map/screen and floor ownership untouched", async () => {
  const host = await createHost({ trackCount: 2 });
  const first = openWait(host, {
    beginRun: true, mode: "challenge", intent: "challenge",
    floorKey: "challenge:E17:1", floor: 1, finishHost: false
  });
  assert.equal((await waitForResult(host, first.wait, { steps: 10 })).ready, true);
  const firstOwner = first.owner();
  assert.ok(host.adapter.snapshot().deferredFloor, "the first request owns a deferred floor");
  assert.equal(host.adapter.finishFloorPlayback(firstOwner), true);

  const second = openWait(host, {
    mode: "challenge", intent: "challenge", floorKey: "challenge:E17:2", floor: 2, finishHost: false
  });
  assert.equal((await waitForResult(host, second.wait, { steps: 10 })).ready, true);
  const newer = host.adapter.snapshot();
  assert.ok(newer.deferredFloor, "the newer request owns its own deferred floor");
  assert.equal(newer.committedFloorKey, "challenge:E17:2");

  // The obsolete request's release paths must be no-ops against the newer
  // owner: the real adapter rejects a stale owner instead of publishing a
  // rollback the newer request never asked for.
  assert.equal(host.adapter.cancelFloorPlayback(firstOwner), false,
    "the old request cannot roll the newer floor back");
  assert.equal(host.adapter.abandonDeferredFloorPlayback(firstOwner, { reason: "stale-owner" }), false,
    "the old request cannot abandon the newer deferred floor");
  assert.equal(host.adapter.snapshot().deferredFloor?.transitionId, newer.deferredFloor.transitionId);
  assert.equal(host.adapter.snapshot().committedFloorKey, "challenge:E17:2");
  // The owner that actually owns the newer floor can still release it.
  assert.equal(host.adapter.cancelFloorPlayback(second.owner()), true);
  assert.equal(host.adapter.snapshot().deferredFloor ?? null, null);

  const stalePlan = planChallengeStartRecovery({
    context: challengeContext(), durableSaved: false, ownsContext: false
  });
  assert.equal(stalePlan.restoreUi, false, "an obsolete request never rewrites the current screen");
});

test("E18 an exception before the music owner still restores only for the owning request", () => {
  const beforeOwner = planChallengeStartRecovery({
    context: { previousScreen: "title", previousGenerationState: { screen: "title" }, musicOwner: null },
    durableSaved: false,
    ownsContext: true
  });
  assert.equal(beforeOwner.release, "none");
  assert.equal(beforeOwner.restoreUi, true,
    "the generation screen that was already switched is restored without a music owner");
  const foreign = planChallengeStartRecovery({
    context: { previousScreen: "title", previousGenerationState: { screen: "title" }, musicOwner: null },
    durableSaved: false,
    ownsContext: false
  });
  assert.equal(foreign.restoreUi, false, "ownership is required even before startPlayback()");
});

test("E19 a post-save failure keeps the saved floor and only abandons its playback", async () => {
  const host = await createHost({ trackCount: 2 });
  const opened = openWait(host, {
    beginRun: true, mode: "challenge", intent: "challenge",
    floorKey: "challenge:E19:1", floor: 1, finishHost: false
  });
  assert.equal((await waitForResult(host, opened.wait, { steps: 10 })).ready, true);
  const owner = opened.owner();
  assert.ok(host.adapter.snapshot().deferredFloor);
  const savedKey = host.adapter.snapshot().committedFloorKey;
  assert.equal(savedKey, "challenge:E19:1");

  // Exactly the post-save recovery main.js runs: abandon the uncommitted
  // playback, never cancelFloorPlayback() (which would restore the predecessor
  // floor and desynchronise the durable save).
  assert.equal(host.adapter.abandonDeferredFloorPlayback(owner, { reason: "challenge-post-save-error" }), true);
  assert.equal(host.adapter.snapshot().committedFloorKey, savedKey,
    "the durably saved floor is not rolled back");
  assert.equal(host.adapter.snapshot().deferredFloor ?? null, null);
  assert.equal(host.adapter.snapshot().bypass?.kind, "technical-fallback");

  const postSave = planChallengeStartRecovery({
    context: challengeContext(), durableSaved: true, ownsContext: true
  });
  assert.equal(postSave.restoreUi, false);
  assert.equal(postSave.release, "abandon");
  assert.equal(postSave.safeReload, true, "the owning request keeps the existing safe-reload path");

  const stalePostSave = planChallengeStartRecovery({
    context: challengeContext(), durableSaved: true, ownsContext: false
  });
  assert.equal(stalePostSave.restoreUi, false);
  assert.equal(stalePostSave.safeReload, false,
    "a superseded request must not hijack the newer screen with a reload");
});

test("E20 the production Challenge paths decide ownership before mutating state", () => {
  assert.ok(LAUNCH_START > 0 && CHALLENGE_WAIT_START > 0, "both production functions exist");
  // The wait-end path re-checks ownership after the await and classifies the
  // end before restoring.
  const stillOwns = CHALLENGE_WAIT_BODY.indexOf("const stillOwns = ownsChallengeStartContext();");
  const clearWait = CHALLENGE_WAIT_BODY.indexOf("if (challengeMusicWait === context) challengeMusicWait = null;");
  const restore = CHALLENGE_WAIT_BODY.indexOf("state.map = context.previousMap");
  assert.ok(stillOwns > 0, "the wait end re-checks the Challenge ownership predicate");
  assert.ok(clearWait > stillOwns, "ownership is re-checked before the wait recording is cleared");
  assert.ok(restore > stillOwns, "ownership is decided before the map is restored");
  assert.ok(CHALLENGE_WAIT_BODY.indexOf("classifyMusicWaitFailure({") > 0,
    "the wait end uses the production failure classifier");
  assert.ok(CHALLENGE_WAIT_BODY.indexOf("ownsRequest: stillOwns") > 0);
  assert.ok(CHALLENGE_WAIT_BODY.indexOf('if (failure.action === "RESTORE")') > 0,
    "only a current failure may restore");
  assert.ok(CHALLENGE_WAIT_BODY.indexOf("ownsWait: ownsChallengeStartContext") > 0,
    "the gate fence and the caller share one ownership predicate");
  assert.ok(CHALLENGE_WAIT_BODY.indexOf("state.screen === \"generation\"") > 0,
    "a screen transition is part of the ownership predicate");

  // The exception path decides ownership (including the map published by the
  // durable save) before the recovery plan can restore or force a reload.
  assert.ok(LAUNCH_BODY.indexOf("const ownsRecoveryContext = () =>") > 0);
  assert.ok(LAUNCH_BODY.indexOf("ownsContext: ownsRecoveryContext()") > 0,
    "the exception path gates restoration on the request's own ownership");
  assert.ok(LAUNCH_BODY.indexOf("state.map === publishedMap") > 0,
    "post-save ownership accepts the map this request installed");
  assert.ok(LAUNCH_BODY.indexOf("publishedMap = generated.map;") > 0);
  assert.ok(LAUNCH_BODY.indexOf("waitContext?.cancelled !== true") > 0,
    "an explicitly cancelled request is never restored twice");
  assert.ok(LAUNCH_BODY.indexOf("const ownsSaveFailure = active();") > 0,
    "the failed-save restore decides ownership before restoring");
  assert.ok(LAUNCH_BODY.indexOf("planChallengeStartRecovery({") > 0);
});
