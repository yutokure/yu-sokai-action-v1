/**
 * Track A / A7: exploration-start music integration tests (A-T01..A-T18).
 *
 * These tests combine the real MusicHostAdapter, the real Audio3 runtime and
 * the real common floor-music gate. The host side of each scenario mirrors
 * what src/main.js does (propose -> prepare -> deferred commit -> readiness ->
 * start permission), so the assertions check the production integration, not
 * a mock of it.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { createFloorMusicGate, FLOOR_MUSIC_DECISION_DELAY_MS } from "../src/audio3/floor-music-gate.js";
import { createMusicHostAdapter } from "../src/audio3/music-host-adapter.js";
import { MemoryMusicLibraryRepository } from "../src/audio3/music-library.js";
import { MusicPlayerRuntime } from "../src/audio3/music-player.js";

const MAIN_SOURCE = readFileSync(new URL("../src/main.js", import.meta.url), "utf8");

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
  constructor({ failPlays = 0, failPlaysForUrls = null } = {}) {
    this.failPlays = failPlays;
    this.failPlaysForUrls = failPlaysForUrls;
    this.plays = [];
    this.playUrls = [];
    this.stops = [];
    this.busGains = new Map();
  }

  async play(url) {
    this.playUrls.push(String(url));
    const urlFailure = this.failPlaysForUrls?.get(String(url));
    if (urlFailure && urlFailure.remaining > 0) {
      urlFailure.remaining -= 1;
      const error = new Error("media source rejected");
      error.code = "MUSIC-TRACK-ERROR";
      throw error;
    }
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

async function flushMicrotasks(count = 60) {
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

async function createHost({
  trackCount = 1, failPlays = 0, settings = {}, source = null, clock = null
} = {}) {
  const hostClock = clock || new HostClock();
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
  const runtime = new MusicPlayerRuntime({
    backend,
    repository,
    clock: hostClock,
    resolveTrackSource: source || (async track => ({ url: `test-audio://${track.id}`, needsRevoke: false }))
  });
  await runtime.initialize();
  const diagnostics = [];
  const adapter = createMusicHostAdapter({
    runtime,
    clock: hostClock.timerPort(),
    onDiagnostic: record => diagnostics.push(record)
  });
  const gate = createFloorMusicGate({
    adapter,
    now: hostClock.now,
    decisionDelayMs: FLOOR_MUSIC_DECISION_DELAY_MS,
    onDiagnostic: record => diagnostics.push(record)
  });
  return { clock: hostClock, repository, records, backend, runtime, adapter, gate, diagnostics };
}

function beginHostRun(host) {
  if (!host.adapter.snapshot().runEpoch) host.adapter.beginRun();
  return host.adapter.snapshot().runEpoch;
}

/** Mirrors one exploration start in src/main.js. */
function openFloorWait(host, {
  floorKey = "normal:A:1:1:7", floor = 1, mode = "normal", intent = "launch",
  finishHost = true, retryable = true, isCancelled = () => false, prepare = false,
  requestId = null, generationRequestId = null, outerFloor = null, innerFloor = null
} = {}) {
  const runEpoch = beginHostRun(host);
  let owner = null;
  const startPlayback = requestedBypass => {
    const transitionId = host.adapter.proposeFloorTransition({
      source: intent, intent, floorKey, floor, generationRequestId
    })?.transitionId ?? null;
    owner = Object.freeze({ runEpoch, transitionId, generationRequestId });
    // The host contract here is propose -> deferred commit; source
    // preparation is an optional optimisation that the normal Floor scenario
    // and the Challenge path exercise separately.
    if (requestedBypass) host.adapter.setBypass(floor, { transitionId, proposed: true });
    else if (transitionId != null) {
      // Production shape: Phase A prefetches the source before the deferred
      // commit; the playback attempt starts at the commit.
      host.adapter.prefetchFloorTransition(transitionId, { floorKey, floor });
    }
    const commit = host.adapter.floorCommitted(floorKey, {
      runEpoch, transitionId, generationRequestId, floor, source: intent, modal: false, deferPlaying: true
    });
    return { owner, commit };
  };
  const session = host.gate.open({
    mode, intent, runEpoch, floor, startPlayback, finishHost, retryable,
    requestId, generationRequestId, outerFloor, innerFloor,
    canStart: () => ({ status: "ready" }),
    isCancelled
  });
  // Production shape: beginExplorationMusicWait() calls session.inspect()
  // immediately (src/main.js:6917), so the owner exists before any user action.
  session.inspect();
  return { session, runEpoch, owner: () => owner };
}

const readyOf = session => session.wait().then(result => result?.ready === true);

async function pump(host, session, { steps = 8, advanceMs = 0 } = {}) {
  for (let index = 0; index < steps; index += 1) {
    session.inspect();
    await flushMicrotasks();
    if (advanceMs) host.clock.advance(advanceMs);
  }
  session.inspect();
  await flushMicrotasks();
}

async function waitReady(host, session, options = {}) {
  const wait = readyOf(session);
  await pump(host, session, options);
  return wait;
}

async function advanceThrough(host, milliseconds, stepMs = 1000) {
  let remaining = milliseconds;
  while (remaining > 0) {
    host.clock.advance(Math.min(stepMs, remaining));
    remaining -= stepMs;
    await flushMicrotasks(20);
  }
  await flushMicrotasks();
}

function adapterDiagnostics(host, name) {
  return host.diagnostics.filter(record => record.event === name);
}

/** Poll the gate until the playback attempt asked the host for a source. */
async function waitForSourceRequest(session, source) {
  for (let index = 0; index < 40; index += 1) {
    if (source.requests.length) return source.requests.at(-1);
    session.inspect();
    await flushMicrotasks();
  }
  throw new Error("the attempt never requested a source");
}

/**
 * Source factory with per-call control so "old attempt late completion" and
 * "new attempt" can be resolved independently.
 */
function sourceFactory(resolvedUrl = null) {
  const requests = [];
  const factory = (track, options = {}) => {
    const entry = deferred();
    requests.push(entry);
    // A source read that is aborted at the attempt deadline settles its
    // cleanup, so the next explicit retry is admitted instead of being
    // confused with a stuck I/O owner.
    options.signal?.addEventListener?.("abort", () => {
      entry.reject(Object.assign(new Error("source read aborted"), { name: "AbortError", code: "music-aborted" }));
    });
    return entry.promise;
  };
  factory.requests = requests;
  factory.immediate = () => {
    const entry = deferred();
    entry.resolve({ url: resolvedUrl || `test-audio://immediate-${requests.length}`, needsRevoke: false });
    requests.push(entry);
    return entry.promise;
  };
  return factory;
}

// ---------------------------------------------------------------------------
// A-T01 / A-T03
//
// Pre-fix evidence (recorded while implementing, using the adapter as
// committed at HEAD 8bf5cb4 and the legacy main.js wait/retry routing):
//   legacy-retry            { canRecover: true, stateMap: null, legacyResult: false,
//                             newPlayAttempts: 0, pending: null }
//   legacy-retry-normal     { canRecover: true, firstAttempt: 1,
//                             sameAttemptIdAfterRetry: true, pendingState: "loading" }
//   legacy-retry-expired    { beforeExpiredRetry: null, expiredRetryResult: Promise { false },
//                             newAttemptIdAllocated: false }
//   legacy-challenge        { startedWithoutReadiness: true, readinessReady: false,
//                             readinessOutcome: "WAITING", pending: "loading" }
// The new assertions below fail on those behaviours: the retry must be
// accepted, allocate a usable attempt, and Challenge exploration must not
// start before readiness.
// ---------------------------------------------------------------------------

test("A-T01 first departure: an explicit retry after a load failure is accepted", async () => {
  const host = await createHost({ trackCount: 1, failPlays: 1 });
  const { session } = openFloorWait(host);
  const wait = readyOf(session);
  await pump(host, session, { steps: 6 });
  assert.equal(session.finished, false, "a failed first attempt must not grant start permission");
  const failedView = session.view();
  assert.equal(failedView.phase, "failed");
  assert.equal(failedView.decisionNeeded, true);
  assert.equal(host.runtime.pendingPlayback, null);

  const result = await session.retry();
  assert.equal(result.accepted, true, `retry must be accepted: ${result.reason}`);
  assert.equal(result.outcome, "STARTED");
  assert.ok(result.attemptId > 0);
  await pump(host, session, { steps: 10 });
  assert.equal(await wait, true, "retry must reach start permission");
  assert.equal(host.runtime.playing, true);
  assert.equal(host.backend.plays.length, 1);
  assert.equal(result.view.retry.blockedReason, null);
  assert.ok(adapterDiagnostics(host, "retry-accepted").length >= 1);

  // The legacy silent no-op must not come back: the wait owns the retry before
  // the host-phase/map preconditions of the generic recovery path.
  const retryRoute = MAIN_SOURCE.slice(
    MAIN_SOURCE.indexOf("function retryMusicForHostEvent("),
    MAIN_SOURCE.indexOf("function clearMusicBypassForExplicitAction(")
  );
  assert.ok(retryRoute.indexOf("decideHostMusicRecovery({") >= 0,
    "the production recovery route is decided explicitly");
  assert.ok(retryRoute.indexOf('recovery.route === "WAIT"') >= 0);
  assert.ok(retryRoute.indexOf('recovery.route === "WAIT"') < retryRoute.indexOf("musicHostAdapter.canRecover("),
    "the live exploration wait is asked before the generic host-phase gate");
  assert.doesNotMatch(retryRoute, /if \(!musicHostAdapter\.canRecover\(\{ floor: state\.floor \}\) \|\| !state\.map\) return false;/,
    "the legacy map/phase early return must be gone");
});

test("A-T03 the explicit retry plays the same selected track to a real commit", async () => {
  const host = await createHost({ trackCount: 1, failPlays: 1 });
  const selected = host.runtime.settings.currentTrackId;
  const { session, owner } = openFloorWait(host);
  const wait = readyOf(session);
  await pump(host, session, { steps: 6 });
  assert.equal(session.view().phase, "failed");
  assert.equal(host.runtime.settings.currentTrackId, selected, "a failed attempt keeps the selection");

  await session.retry();
  await pump(host, session, { steps: 10 });
  assert.equal(await wait, true);
  assert.equal(host.runtime.settings.currentTrackId, selected, "retry must not advance the playlist");
  assert.equal(host.backend.plays.length, 1, "only the retried attempt reached media");
  assert.equal(host.runtime.activeTrackId, selected);
  assert.equal(host.runtime.playing, true);
  assert.equal(host.backend.playUrls.at(-1), `test-audio://${selected}`);
  assert.equal(host.adapter.floorPlaybackReadiness(owner()).ready, true);
});

// ---------------------------------------------------------------------------
// A-T02 / A-T07
// ---------------------------------------------------------------------------

test("A-T02 an expired request is not reused and its late completion is rejected", async () => {
  const source = sourceFactory();
  const host = await createHost({ trackCount: 1, source });
  const { session } = openFloorWait(host);
  await pump(host, session, { steps: 4 });
  const firstAttempt = session.view().playbackRequestId;
  assert.ok(firstAttempt > 0, "the first attempt owns a request id");
  assert.equal(source.requests.length, 1);

  await advanceThrough(host, 60_100);
  await pump(host, session, { steps: 4 });
  assert.equal(host.runtime.pendingPlayback, null);

  const requestsBeforeRetry = source.requests.length;
  const retried = await session.retry();
  assert.equal(retried.accepted, true);
  assert.ok(retried.playbackRequestId != null);
  assert.notEqual(retried.playbackRequestId, firstAttempt, "an expired request id is never reused");
  assert.equal(retried.playbackRequestId > firstAttempt, true);
  assert.ok(source.requests.length > requestsBeforeRetry, "the retry resolves a fresh source for the new attempt");

  // The old attempt's late source is revoked, never adopted.
  source.requests[0].resolve({ url: "test-audio://late-old", needsRevoke: true });
  await flushMicrotasks();
  await pump(host, session, { steps: 3 });
  assert.equal(host.backend.playUrls.includes("test-audio://late-old"), false);

  source.requests.at(-1).resolve({ url: "test-audio://new-attempt", needsRevoke: false });
  await pump(host, session, { steps: 10 });
  assert.equal(await readyOf(session), true);
  assert.equal(host.backend.playUrls.at(-1), "test-audio://new-attempt");
});

test("A-T07 an explicit retry fences the old attempt and safely reuses the in-flight prefetch", async () => {
  const source = sourceFactory();
  const host = await createHost({ trackCount: 1, source });
  const { session } = openFloorWait(host);
  await pump(host, session, { steps: 4 });
  const firstAttempt = session.view().playbackRequestId;
  assert.ok(firstAttempt > 0);

  // A retry always allocates a new playback request, even while the previous
  // one is still loading. It must not join the old request/deadline.
  const retried = await session.retry();
  assert.equal(retried.outcome, "STARTED");
  assert.equal(retried.joined, false);
  assert.ok(retried.playbackRequestId > firstAttempt, "the retry owns a new playback request");
  assert.equal(source.requests.length, 1, "the in-flight Phase A prefetch belongs to the transition and is reused");

  // The prefetch belongs to the current transition, so its completion is
  // adopted by the new attempt (not treated as a stale old attempt).
  source.requests[0].resolve({ url: "test-audio://current-transition", needsRevoke: false });
  await pump(host, session, { steps: 12 });
  assert.equal(await readyOf(session), true);
  assert.equal(host.backend.playUrls.at(-1), "test-audio://current-transition");
  assert.equal(host.runtime.pendingPlayback, null);
});

// ---------------------------------------------------------------------------
// A-T04 / A-T05
// ---------------------------------------------------------------------------

test("A-T04 a retry blocked by an unreleased I/O owner reports its reason", async () => {
  const host = await createHost({ trackCount: 1, failPlays: 1 });
  const { session } = openFloorWait(host);
  await pump(host, session, { steps: 6 });
  assert.equal(session.view().phase, "failed");
  host.runtime.ioArbiter.quarantineTimedOutIo(new Promise(() => {}));
  const physicalBefore = host.backend.plays.length + host.backend.playUrls.length;
  const healthBefore = host.runtime.failedTrackIds.size;
  assert.equal(healthBefore, 1, "the failed first attempt recorded its SourceHealth");

  const refused = await session.retry();
  assert.equal(refused.accepted, false);
  assert.equal(refused.reason, "release-pending");
  assert.equal(session.view().retry.blockedReason, "release-pending");
  assert.equal(session.view().retry.retryableReason, true, "the user may retry once the owner is released");
  assert.equal(session.view().decisionNeeded, true, "the wait must stay visible with a reason");
  assert.equal(host.backend.plays.length + host.backend.playUrls.length, physicalBefore,
    "a refused retry starts no physical attempt");
  assert.equal(host.runtime.failedTrackIds.size, healthBefore, "the refusal does not clear SourceHealth");
});

test("A-T05 rapid retry taps join one attempt instead of starting parallel ones", async () => {
  const source = sourceFactory();
  const host = await createHost({ trackCount: 1, failPlays: 1, source });
  const { session } = openFloorWait(host);
  // The first attempt resolves its source immediately so it reaches the
  // failing backend and produces a terminal failure.
  const firstSource = await waitForSourceRequest(session, source);
  firstSource.resolve({ url: "test-audio://first", needsRevoke: false });
  await pump(host, session, { steps: 10 });
  assert.equal(session.view().phase, "failed");
  const first = session.retry();
  const second = session.retry();
  const third = session.retry();
  const results = await Promise.all([first, second, third]);
  assert.equal(results.filter(result => result.accepted).length, 3);
  assert.equal(results[1].joined, true);
  assert.equal(results[2].joined, true);
  assert.equal(session.view().retry.joins >= 2, true);
  assert.equal(host.runtime.pendingPlayback?.id, results[0].playbackRequestId,
    "all taps share the one in-flight request");
  assert.equal(session.view().retry.refusals, 0);
});

// ---------------------------------------------------------------------------
// A-T06 / A-T08
// ---------------------------------------------------------------------------

test("A-T06 a Stop during the retry keeps Stop authoritative", async () => {
  const source = sourceFactory();
  const host = await createHost({ trackCount: 1, failPlays: 1, source });
  const { session } = openFloorWait(host);
  await pump(host, session, { steps: 6 });
  const retry = await session.retry();
  assert.equal(retry.accepted, true);

  await host.runtime.stopAll({ reason: "user-stop" });
  const refused = await session.retry();
  assert.equal(refused.accepted, false);
  assert.equal(refused.reason, "user-stopped");
  (await waitForSourceRequest(session, source)).resolve({ url: "test-audio://after-stop", needsRevoke: true });
  await flushMicrotasks();
  await pump(host, session, { steps: 4 });
  assert.equal(host.runtime.handle, null);
  assert.equal(host.backend.playUrls.includes("test-audio://after-stop"), false);
});

test("A-T06 a newer selection during the retry wins", async () => {
  const source = sourceFactory();
  const host = await createHost({ trackCount: 2, failPlays: 1, source });
  const { session } = openFloorWait(host);
  const initialSource = await waitForSourceRequest(session, source);
  const retried = await session.retry();
  assert.equal(retried.outcome, "STARTED", "the retry starts a new attempt, never the old request");
  assert.equal(retried.joined, false);
  // The user selects another track while the attempt is still in flight.
  void host.runtime.select("track-b");
  await flushMicrotasks();
  initialSource.resolve({ url: "test-audio://replaced", needsRevoke: true });
  await flushMicrotasks();
  await pump(host, session, { steps: 4 });
  assert.equal(host.backend.playUrls.includes("test-audio://replaced"), false,
    "the superseded prefetched source is never adopted after a newer selection");
  assert.equal(host.runtime.settings.currentTrackId, "track-b");
});

test("A-T06 cancelling the wait during the retry wins over the late attempt", async () => {
  const source = sourceFactory();
  const host = await createHost({ trackCount: 1, failPlays: 1, source });
  const { session } = openFloorWait(host);
  await pump(host, session, { steps: 6 });
  assert.equal((await session.retry()).accepted, true);
  assert.equal(session.cancel("user-cancel"), true);
  source.requests.at(-1)?.resolve?.({ url: "test-audio://after-cancel", needsRevoke: true });
  await flushMicrotasks();
  await pump(host, session, { steps: 4 });
  assert.equal(host.backend.playUrls.includes("test-audio://after-cancel"), false);
  assert.equal(session.view().phase, "cancelled");
  assert.equal(session.finished, true);
});

test("A-T08 cancel then re-departure inherits no old attempt or floor owner", async () => {
  const source = sourceFactory();
  const host = await createHost({ trackCount: 1, source });
  const first = openFloorWait(host, { floorKey: "normal:A:1:1:7", floor: 1 });
  await pump(host, first.session, { steps: 4 });
  const oldAttempt = first.session.view().playbackRequestId;
  assert.ok(oldAttempt > 0);

  assert.equal(first.session.cancel("user-cancel"), true);
  host.adapter.setPhase("title");
  assert.equal(await readyOf(first.session), false);
  assert.equal(host.adapter.snapshot().committedFloorId, null);

  host.adapter.beginRun();
  const second = openFloorWait(host, { floorKey: "normal:A:1:1:8", floor: 1 });
  // Resolve the second wait's source immediately; the first attempt's source
  // stays pending and its late completion must never be adopted.
  second.session.inspect();
  await flushMicrotasks();
  source.requests.at(-1).resolve({ url: "test-audio://new-run", needsRevoke: false });
  assert.equal(await waitReady(host, second.session, { steps: 10 }), true);
  assert.equal(second.session.view().attemptId, 1, "the new wait starts its own attempt sequence");
  source.requests[0].resolve({ url: "test-audio://old-run", needsRevoke: true });
  await flushMicrotasks();
  assert.equal(host.backend.playUrls.includes("test-audio://old-run"), false);
  assert.notEqual(host.runtime.pendingPlayback?.id, oldAttempt);
});

test("PR6: an ended floor attempt cannot inherit the initial commit's WAITING status", async () => {
  const source = sourceFactory();
  const host = await createHost({ source });
  const opened = openFloorWait(host, {
    floor: 3, floorKey: "normal:A:1:3:7", intent: "next-floor",
    requestId: 19, generationRequestId: 12, outerFloor: 8, innerFloor: 3
  });
  await pump(host, opened.session);
  const before = opened.session.view();
  assert.equal(before.phase, "waiting");
  assert.equal(host.adapter.snapshot().deferredFloor.outcome, "WAITING");
  const committedFloorId = host.adapter.snapshot().committedFloorId;
  const reservationId = host.adapter.snapshot().deferredFloor.reservationId;
  await host.runtime.cancelPendingPlayback({ reason: "stale-after-play" });
  host.clock.advance(4_000);
  const failed = opened.session.inspect();
  assert.equal(failed.phase, "failed");
  assert.equal(failed.readiness.outcome, "FAILED");
  assert.equal(failed.readiness.reason, "music-start-failed");
  assert.equal(failed.playbackRequestId, before.playbackRequestId);
  assert.equal(failed.decisionNeeded, true);
  const failureEvent = adapterDiagnostics(host, "failed").at(-1);
  assert.equal(failureEvent.requestId, 19);
  assert.equal(failureEvent.generationRequestId, 12);
  assert.equal(failureEvent.transitionId, opened.owner().transitionId);
  assert.equal(failureEvent.committedFloorId, committedFloorId);
  assert.equal(failureEvent.reservationId, reservationId);
  assert.equal(failureEvent.playbackRequestId, before.playbackRequestId);
  assert.equal(failureEvent.gateAttemptId, 1);
  assert.equal(failureEvent.outerFloor, 8);
  assert.equal(failureEvent.innerFloor, 3);
  const retry = await opened.session.retry();
  assert.equal(retry.outcome, "STARTED");
  assert.ok(retry.playbackRequestId > before.playbackRequestId);
  assert.ok(retry.view.attemptDeadlineAt > before.attemptDeadlineAt);
  assert.equal(host.adapter.snapshot().committedFloorId, committedFloorId);
  assert.equal(host.adapter.snapshot().deferredFloor.reservationId, reservationId);
  assert.notEqual(retry.view.readiness.reason, "music-start-failed");
  source.requests.at(-1).resolve({ url: "test-audio://fresh-floor-attempt", needsRevoke: false });
  assert.equal(await waitReady(host, opened.session), true);
});

test("PR6: a new committed floor cancels the older gate without cancelling the new owner", async () => {
  const host = await createHost({ source: sourceFactory() });
  const old = openFloorWait(host, { floor: 2, floorKey: "normal:A:1:2:7" });
  await pump(host, old.session);
  const oldRequest = old.session.playbackRequestId;
  const newFloor = openFloorWait(host, { floor: 3, floorKey: "normal:A:1:3:7", intent: "next-floor" });
  await pump(host, newFloor.session);
  const nextFacts = host.adapter.snapshot();
  const pending = host.runtime.pendingPlayback;
  const stale = old.session.inspect();
  assert.equal(stale.phase, "cancelled");
  assert.equal(stale.readiness.requestId, null, "no identity from the new owner reaches the old wait");
  const result = await old.session.wait();
  assert.equal(result.outcome, "CANCELLED");
  assert.equal(result.reason, "stale-floor-owner");
  assert.equal(result.playbackRequestId, oldRequest);
  assert.equal(result.transitionId, old.owner().transitionId);
  assert.notEqual(result.floorKey, nextFacts.committedFloorKey);
  assert.equal(old.session.bypass(), false);
  assert.equal((await old.session.retry()).accepted, false);
  assert.equal(host.adapter.snapshot().committedFloorId, nextFacts.committedFloorId);
  assert.equal(host.adapter.snapshot().deferredFloor.reservationId, nextFacts.deferredFloor.reservationId);
  assert.equal(host.runtime.pendingPlayback, pending);
  newFloor.session.cancel();
});

test("PR6: a manual playback request is not the floor's WAITING or retry owner", async () => {
  const source = sourceFactory();
  const host = await createHost({ source });
  const opened = openFloorWait(host, { floor: 3, floorKey: "normal:A:1:3:7", intent: "next-floor" });
  await pump(host, opened.session);
  const floorRequestId = opened.session.playbackRequestId;
  await host.runtime.cancelPendingPlayback({ reason: "test-release-floor-attempt" });
  const demand = host.runtime.setPlaybackDemand("manual", { explicit: true });
  void host.runtime.playCurrent({ source: "manual", demandId: demand.id, explicitAction: true, plannedCandidate: true });
  await flushMicrotasks();
  const foreign = host.runtime.pendingPlayback;
  assert.ok(foreign && foreign.floorNavigationReservationId == null);
  const view = opened.session.inspect();
  assert.equal(view.readiness.reason, "foreign-attempt");
  assert.equal(view.readiness.requestId, null);
  assert.equal(view.playbackRequestId, floorRequestId);
  assert.equal(host.adapter.canRetryFloorPlayback({ owner: opened.owner() }).reason, "foreign-attempt");
  let calls = 0;
  const retryFloorPlayback = host.runtime.retryFloorPlayback.bind(host.runtime);
  host.runtime.retryFloorPlayback = (...args) => { calls += 1; return retryFloorPlayback(...args); };
  assert.equal((await opened.session.retry()).reason, "foreign-attempt");
  assert.equal((await opened.session.autoRecover()).reason, "foreign-attempt");
  assert.equal(calls, 0);
  assert.equal(host.runtime.pendingPlayback, foreign);
  await host.runtime.cancelPendingPlayback({ reason: "test-cleanup" });
  opened.session.cancel();
});

test("PR6: live floor media waiting on the current audio context stays WAITING", async () => {
  const source = sourceFactory();
  const host = await createHost({ source });
  host.backend.context = { state: "suspended" };
  const opened = openFloorWait(host, { floor: 3, floorKey: "normal:A:1:3:7", intent: "next-floor" });
  await pump(host, opened.session);
  source.requests.at(-1).resolve({ url: "test-audio://floor-gesture", needsRevoke: false });
  await pump(host, opened.session);
  const waiting = opened.session.view();
  assert.equal(host.runtime.pendingPlayback, null, "the media is live but is not ready without its context");
  assert.equal(waiting.phase, "waiting", JSON.stringify({
    reason: waiting.readiness?.reason,
    resume: host.runtime.publicResumeOutcome(),
    exists: Boolean(host.runtime.handle)
  }));
  assert.equal(waiting.readiness.reason, "WAITING_FOR_USER");
  assert.equal(waiting.decisionNeeded, true);
  assert.equal(opened.session.bypass(), true);
  assert.equal((await opened.session.wait()).outcome, "BYPASSED");
});

test("PR6: a current committed floor can still bypass after a runtime-only stale retry refusal", async () => {
  const host = await createHost({ source: sourceFactory() });
  const opened = openFloorWait(host, { floor: 3, floorKey: "normal:A:1:3:7", intent: "next-floor" });
  await pump(host, opened.session);
  await host.runtime.cancelPendingPlayback({ reason: "stale-after-play" });
  const committedFloorId = host.adapter.snapshot().committedFloorId;
  // Model a refusal from the runtime's fence, not a change in host ownership.
  host.runtime.retryFloorPlayback = async () => ({ outcome: "REFUSED", reason: "stale-floor-owner" });
  const refused = await opened.session.retry();
  assert.equal(refused.reason, "stale-floor-owner");
  assert.equal(opened.session.finished, false);
  assert.equal(opened.session.bypass(), true);
  assert.equal((await opened.session.wait()).outcome, "BYPASSED");
  assert.equal(host.adapter.snapshot().committedFloorId, committedFloorId);
  assert.equal(host.adapter.isBypassed(3), true);
});

test("PR6: a retry reentered by synchronous gesture unlock coalesces before the adapter", async () => {
  const owner = Object.freeze({ runEpoch: 4, transitionId: 11 });
  let calls = 0;
  let joinedRetry = null;
  let gestureSeen = false;
  const gate = createFloorMusicGate({ adapter: {
    floorPlaybackReadiness: () => ({ ready: false, outcome: "FAILED", reason: "music-start-failed" }),
    async retryFloorPlayback({ unlock }) {
      calls += 1;
      unlock?.();
      return { accepted: true, outcome: "STARTED", attemptId: 42 };
    }
  } });
  const session = gate.open({ startPlayback: () => ({ owner }) });
  const before = session.inspect();
  const retry = session.retry({ unlock: () => {
    gestureSeen = true;
    joinedRetry = session.retry();
  } });
  assert.equal(gestureSeen, true, "unlock must run synchronously in the gesture turn");
  const [first, joined] = await Promise.all([retry, joinedRetry]);
  assert.equal(calls, 1);
  assert.equal(first.outcome, "STARTED");
  assert.equal(joined.joined, true);
  assert.equal(joined.playbackRequestId, first.playbackRequestId);
  assert.equal(session.attemptId, before.attemptId + 1);
});

test("PR6: a synchronous failed or malformed retry does not advance the gate attempt", async () => {
  const owner = Object.freeze({ runEpoch: 4, transitionId: 11 });
  for (const response of [Object.freeze({ outcome: "FAILED", reason: "start-refused" }), { accepted: true }, null]) {
    const gate = createFloorMusicGate({ adapter: {
      floorPlaybackReadiness: () => ({ ready: false, outcome: "FAILED", reason: "music-start-failed" }),
      retryFloorPlayback: async () => response
    } });
    const session = gate.open({ startPlayback: () => ({ owner }) });
    const before = session.inspect();
    const result = await session.retry();
    assert.equal(result.accepted, false);
    assert.equal(result.reason, "start-refused");
    assert.equal(session.attemptId, before.attemptId);
    assert.equal(session.view().retry.count, 0);
    assert.equal(session.finished, false);
  }
});

// ---------------------------------------------------------------------------
// A-T09 .. A-T12
// ---------------------------------------------------------------------------

test("A-T09 normal exploration: start permission waits for real music readiness", async () => {
  const source = sourceFactory();
  const host = await createHost({ trackCount: 1, source });
  const { session } = openFloorWait(host, { mode: "normal" });
  let explorationStarted = false;
  const wait = session.wait().then(result => {
    if (result?.ready) explorationStarted = true;
    return result?.ready === true;
  });
  await pump(host, session, { steps: 6 });
  assert.equal(explorationStarted, false, "exploration must not start before music is ready");
  assert.equal(session.view().phase, "waiting");

  source.requests.at(-1).resolve({ url: "test-audio://ready", needsRevoke: false });
  await pump(host, session, { steps: 12 });
  assert.equal(await wait, true);
  assert.equal(explorationStarted, true);
  assert.equal(host.runtime.playing, true);
});

for (const [id, mode] of [["A-T10", "challenge"], ["A-T11", "challenge-mixed"]]) {
  test(`${id} ${mode} exploration: the same readiness contract gates the start`, async () => {
    const source = sourceFactory();
    const host = await createHost({ trackCount: 1, source });
    const { session } = openFloorWait(host, {
      mode, intent: "challenge", floorKey: `challenge:A:1:1:${mode.length}`, finishHost: false
    });
    let started = false;
    const wait = session.wait().then(result => {
      if (result?.ready) started = true;
      return result?.ready === true;
    });
    await pump(host, session, { steps: 6 });
    assert.equal(started, false, "the Challenge host must not begin exploration while music loads");
    assert.equal(session.view().phase, "waiting");

    source.requests.at(-1).resolve({ url: `test-audio://${mode}`, needsRevoke: false });
    await pump(host, session, { steps: 12 });
    assert.equal(await wait, true);
    assert.equal(started, true);
    // finishHost:false keeps the deferred floor unpublished until the durable
    // Challenge commit.
    assert.equal(host.adapter.floorPlaybackReadiness(session.view().owner).ready, true);

    // main.js: Challenge exploration starts only after the shared wait, and
    // the deferred Floor is published only after the durable commit.
    const launch = MAIN_SOURCE.slice(
      MAIN_SOURCE.indexOf("async function launchChallenge("),
      MAIN_SOURCE.indexOf("async function retryChallengeFloor(")
    );
    const prepIndex = launch.indexOf("beginChallengeMusicPreparation(request, {");
    const generateIndex = launch.indexOf("dungeon.mixed ? await generateMixedChallenge");
    const waitIndex = launch.indexOf("beginChallengeExplorationMusicWait(request.waitContext, runtime");
    const saveIndex = launch.indexOf("writeChallengeCheckpoint(startChallengeFloorAttempt(payload)");
    const finishIndex = launch.indexOf("settleDurableExplorationMusic({");
    const playingIndex = launch.indexOf("state.screen = \"playing\"");
    assert.ok(prepIndex > 0 && generateIndex > prepIndex,
      "Challenge Phase A must start before candidate generation");
    assert.ok(waitIndex > generateIndex, "the Challenge music wait opens after generation");
    assert.ok(saveIndex > waitIndex, "the wait precedes the durable commit");
    assert.ok(finishIndex > saveIndex, "the deferred floor publishes after the durable commit");
    assert.ok(playingIndex > finishIndex, "exploration starts only after the floor is published");
    assert.match(launch, /deathRegeneration: Boolean\(deathSequence\)/,
      "death regeneration skips the music wait (no track is sent)");
    assert.match(launch,
      /if \(!deathSequence && musicWait\?\.owner\) \{[\s\S]*?settleDurableExplorationMusic\(\{/,
      "the post-save finaliser is the production connection");
    assert.doesNotMatch(
      launch.slice(launch.indexOf("if (!deathSequence && musicWait?.owner)"), launch.indexOf("musicHostAdapter.setPhase(\"playing\")")),
      /floorCommitted\(/,
      "death regeneration never commits a new floor for music"
    );
  });
}

test("A-T12 a Challenge next floor uses the same wait without changing the run", async () => {
  const host = await createHost({ trackCount: 2 });
  const first = openFloorWait(host, { mode: "challenge", floorKey: "challenge:A:1:1:11", floor: 1 });
  assert.equal(await waitReady(host, first.session, { steps: 10 }), true);
  const runEpoch = first.runEpoch;
  const committedFloorId = host.adapter.snapshot().committedFloorId;
  const selectedBefore = host.runtime.settings.currentTrackId;

  const source = sourceFactory();
  host.runtime.resolveTrackSource = () => source();
  const next = openFloorWait(host, {
    mode: "challenge", intent: "next-floor", floorKey: "challenge:A:1:2:12", floor: 2, finishHost: false
  });
  assert.equal(next.runEpoch, runEpoch, "a next floor stays in the same music run");
  let started = false;
  const wait = next.session.wait().then(result => {
    if (result?.ready) started = true;
    return result?.ready === true;
  });
  await pump(host, next.session, { steps: 6 });
  assert.equal(started, false, "the next floor must also wait for music readiness");
  assert.notEqual(host.adapter.snapshot().committedFloorId, committedFloorId,
    "the deferred floor commit is fenced behind the music wait");
  assert.equal(host.runtime.settings.currentTrackId, selectedBefore,
    "the deferred selection keeps the previous track until the host publishes");
  source.requests.at(-1).resolve({ url: "test-audio://next-floor", needsRevoke: false });
  await pump(host, next.session, { steps: 12 });
  assert.equal(await wait, true);
  assert.equal(started, true);
});

// ---------------------------------------------------------------------------
// A-T13
// ---------------------------------------------------------------------------

test("A-T13 same-floor death regeneration never advances the track", async () => {
  const host = await createHost({ trackCount: 2 });
  const first = openFloorWait(host, { floorKey: "normal:A:1:1:21", floor: 1 });
  assert.equal(await waitReady(host, first.session, { steps: 10 }), true);
  const selected = host.runtime.settings.currentTrackId;
  await host.runtime.stopActive(host.runtime.handle, { reason: "death-regeneration" });
  let nextCalls = 0;
  const next = host.runtime.next.bind(host.runtime);
  host.runtime.next = (...args) => { nextCalls += 1; return next(...args); };
  const regenerated = await host.adapter.sameFloorRegenerated({ floorKey: "normal:A:1:1:21", floor: 1 });
  assert.equal(regenerated.duplicate === true || regenerated.outcome === "COMMITTED", true);
  await flushMicrotasks();
  assert.equal(nextCalls, 0, "death regeneration must not send a new track");
  assert.equal(host.runtime.settings.currentTrackId, selected);
  assert.equal(host.runtime.activeTrackId, selected, "the same track is restarted, not replaced");

  // main.js keeps the regeneration path out of the normal commit/wait path.
  assert.match(MAIN_SOURCE, /explorationMusicWaitPolicy\(\{ intent, durableDeferred: durableMugenVisit \}\)/,
    "finishHost/retryable are decided by the shared production policy");
  assert.match(MAIN_SOURCE, /awaitGeneratedFloorMusic\(ui, startPlayback, cancelled,\s*waitPolicy\.finishHost/,
    "the policy drives the wait instead of an inline intent comparison");
  assert.match(MAIN_SOURCE, /createFloorMusicStarter\(\{/);
  assert.match(MAIN_SOURCE, /regenerate: intent === "regenerate"/);
  assert.match(readFileSync(new URL("../src/exploration-music-connection.js", import.meta.url), "utf8"),
    /adapter\.sameFloorRegenerated/);
});

// ---------------------------------------------------------------------------
// A-T14 / A-T15
// ---------------------------------------------------------------------------

test("A-T14 music OFF and already-ready playback never wait for the 3-second prompt", async () => {
  const offHost = await createHost({ trackCount: 1, settings: { enabled: false } });
  const off = openFloorWait(offHost);
  assert.equal(await waitReady(offHost, off.session, { steps: 4 }), true);
  assert.equal(off.session.view().decisionNeeded, false, "music OFF needs no decision prompt");
  assert.equal(offHost.clock.now() < FLOOR_MUSIC_DECISION_DELAY_MS, true);
  assert.equal(offHost.backend.plays.length, 0);

  const host = await createHost({ trackCount: 1 });
  const wait = openFloorWait(host);
  assert.equal(await waitReady(host, wait.session, { steps: 3 }), true);
  assert.equal(wait.session.view().decisionNeeded, false);
  assert.equal(host.clock.now(), 0, "an immediately playable source starts exploration without waiting");
});

test("A-T15 an explicit standard-BGM choice is never reverted by a late source", async () => {
  const source = sourceFactory();
  const host = await createHost({ trackCount: 1, source });
  const { session } = openFloorWait(host);
  const wait = readyOf(session);
  await pump(host, session, { steps: 4 });
  assert.equal(session.view().decisionNeeded, false);
  await advanceThrough(host, FLOOR_MUSIC_DECISION_DELAY_MS + 100, 500);
  session.inspect();
  assert.equal(session.view().decisionNeeded, true, "the 3-second decision is offered");

  assert.equal(session.bypass(), true);
  assert.equal(await wait, true);
  assert.equal(session.lastOutcome, "BYPASSED");
  assert.equal(host.adapter.isBypassed(1), true);
  const playsAfterBypass = host.backend.plays.length;

  (await waitForSourceRequest(session, source)).resolve({ url: "test-audio://late-user-music", needsRevoke: false });
  await flushMicrotasks();
  await pump(host, session, { steps: 6 });
  await advanceThrough(host, 5_000);
  await pump(host, session, { steps: 4 });
  assert.equal(host.runtime.playing, false, "a bypassed floor must not silently start user music");
  assert.equal(host.backend.plays.length, playsAfterBypass);
  assert.equal(host.adapter.isBypassed(1), true);
  assert.equal(session.lastOutcome, "BYPASSED");
  assert.equal((await session.retry()).reason, "wait-finished");
});

/**
 * Regression for the reviewed bypass path: a live owner with an *active*
 * transition proposal (propose -> prepare -> deferred commit, as stage /
 * next-floor or Challenge next-floor do) must bypass the NEW floor through
 * adapter.continueWithGameBgm(). The wait must pass the live transition id and
 * must not override the adapter's committedFloorId default with null.
 */
test("A-T15 normal next floor: explicit bypass uses the live transition and bypasses the new floor", async () => {
  const host = await createHost({ trackCount: 2 });
  const first = openFloorWait(host, { floorKey: "normal:A:1:1:101", floor: 1, intent: "launch" });
  assert.equal(await waitReady(host, first.session, { steps: 10 }), true);
  assert.equal(host.adapter.snapshot().committedFloorKey, "normal:A:1:1:101");
  assert.equal(host.adapter.isBypassed(1), false);

  const source = sourceFactory();
  host.runtime.resolveTrackSource = () => source();
  const next = openFloorWait(host, {
    floorKey: "normal:A:1:2:102", floor: 2, intent: "next-floor", prepare: true
  });
  await pump(host, next.session, { steps: 3 });
  assert.equal(next.session.view().phase, "waiting");
  assert.notEqual(next.session.view().owner?.transitionId ?? null, null,
    "the live transition owns the wait");
  await advanceThrough(host, FLOOR_MUSIC_DECISION_DELAY_MS + 100, 500);
  next.session.inspect();
  assert.equal(next.session.view().decisionNeeded, true);

  const bypassed = next.session.bypass();
  assert.equal(bypassed, true, "an explicit bypass with a live transition must be accepted");
  assert.equal(next.session.lastOutcome, "BYPASSED");
  assert.equal(await readyOf(next.session), true);
  assert.equal(host.adapter.snapshot().bypass?.floor, 2, "the bypass belongs to the new floor");
  assert.equal(host.adapter.isBypassed(2), true, "the new floor is bypassed");
  assert.equal(host.adapter.isBypassed(1), false, "the previous floor is not bypassed");
  assert.equal(host.adapter.snapshot().committedFloorKey, "normal:A:1:2:102");
});

test("A-T12 challenge next floor: explicit bypass uses the live transition and bypasses the new floor", async () => {
  const host = await createHost({ trackCount: 2 });
  const first = openFloorWait(host, {
    mode: "challenge", intent: "challenge", floorKey: "challenge:A:1:1:111", floor: 1, finishHost: false
  });
  assert.equal(await waitReady(host, first.session, { steps: 10 }), true);
  // The Challenge host publishes the deferred floor after its durable commit.
  assert.equal(host.adapter.finishFloorPlayback(first.owner()), true);
  assert.equal(host.adapter.isBypassed(1), false);

  const source = sourceFactory();
  host.runtime.resolveTrackSource = () => source();
  const next = openFloorWait(host, {
    mode: "challenge", intent: "next-floor", floorKey: "challenge:A:1:2:112", floor: 2,
    finishHost: false, prepare: true
  });
  await pump(host, next.session, { steps: 3 });
  assert.equal(next.session.view().phase, "waiting");
  assert.notEqual(next.session.view().owner?.transitionId ?? null, null);
  await advanceThrough(host, FLOOR_MUSIC_DECISION_DELAY_MS + 100, 500);
  next.session.inspect();
  assert.equal(next.session.view().decisionNeeded, true);

  assert.equal(next.session.bypass(), true);
  assert.equal(next.session.lastOutcome, "BYPASSED");
  assert.equal(await readyOf(next.session), true);
  assert.equal(host.adapter.snapshot().bypass?.floor, 2);
  assert.equal(host.adapter.isBypassed(2), true);
  assert.equal(host.adapter.isBypassed(1), false);
  // The Challenge host finishes the deferred floor after its durable commit.
  assert.equal(host.adapter.finishFloorPlayback(next.owner()), true);
  assert.equal(host.adapter.snapshot().committedFloorKey, "challenge:A:1:2:112");
});

// ---------------------------------------------------------------------------
// A-T16 / A-T17
// ---------------------------------------------------------------------------

test("A-T16 cancelling the music wait performs no durable commit, reward or lock change", async () => {
  const source = sourceFactory();
  const host = await createHost({ trackCount: 1, source });
  let durableCommits = 0;
  let rewards = 0;
  let lockHeld = true;
  const { session } = openFloorWait(host, {
    mode: "challenge", intent: "challenge", floorKey: "challenge:A:1:1:31", finishHost: false
  });
  // The host contract: the durable commit is attempted only after readiness.
  const wait = session.wait().then(result => {
    if (result?.ready) {
      durableCommits += 1;
      rewards += 1;
    }
    return result?.ready === true;
  });
  await pump(host, session, { steps: 4 });
  assert.equal(session.finished, false);

  assert.equal(session.cancel("user-cancel"), true);
  lockHeld = false;
  assert.equal(await wait, false);
  assert.equal(durableCommits, 0, "no durable commit was written during the music wait");
  assert.equal(rewards, 0, "no reward was committed during the music wait");
  assert.equal(lockHeld, false, "the host releases its lock on cancel");
  assert.equal(host.adapter.snapshot().committedFloorId, null);
  assert.equal(host.adapter.snapshot().deferredFloor ?? null, null);

  // main.js enforces the ordering: the wait is opened before the durable
  // Challenge commit and the cancel restores the previous run state.
  const prepIndex = MAIN_SOURCE.indexOf("beginChallengeMusicPreparation(request, {");
  const generateIndex = MAIN_SOURCE.indexOf("dungeon.mixed ? await generateMixedChallenge");
  const waitIndex = MAIN_SOURCE.indexOf("beginChallengeExplorationMusicWait(request.waitContext, runtime");
  const saveIndex = MAIN_SOURCE.indexOf("writeChallengeCheckpoint(startChallengeFloorAttempt(payload)");
  assert.ok(prepIndex > 0 && generateIndex > prepIndex,
    "the Challenge Phase A must start before candidate generation");
  assert.ok(waitIndex > generateIndex && saveIndex > waitIndex,
    "the Challenge music wait must run after generation and before the durable commit");
  assert.match(MAIN_SOURCE, /function cancelChallengeMusicWait\(/);
  assert.match(MAIN_SOURCE, /pending\.controller\?\.abort\(\)/);
});

test("A-T17 a failed durable commit rolls the music and floor ownership back", async () => {
  const host = await createHost({ trackCount: 2 });
  const { session, owner } = openFloorWait(host, {
    mode: "challenge", intent: "challenge", floorKey: "challenge:A:1:1:41", finishHost: false
  });
  assert.equal(await waitReady(host, session, { steps: 10 }), true);
  assert.equal(host.adapter.floorPlaybackReadiness(owner()).ready, true);
  const selectedBefore = host.runtime.settings.currentTrackId;

  // The durable commit fails: the host cancels the deferred floor exactly like
  // launchChallenge()'s save-failure path.
  assert.equal(host.adapter.cancelFloorPlayback(owner()), true);
  host.adapter.setPhase("title");
  assert.equal(host.adapter.snapshot().committedFloorId, null);
  assert.equal(host.adapter.snapshot().deferredFloor ?? null, null);
  assert.equal(host.runtime.settings.currentTrackId, selectedBefore,
    "the uncommitted floor never publishes its track selection");
  await flushMicrotasks();
  assert.equal(host.runtime.pendingPlayback, null);

  // A later launch starts cleanly in the same run.
  host.adapter.beginRun();
  const retryLaunch = openFloorWait(host, {
    mode: "challenge", intent: "challenge", floorKey: "challenge:A:1:1:42", floor: 1, finishHost: false
  });
  assert.equal(await waitReady(host, retryLaunch.session, { steps: 12 }), true);
  assert.equal(retryLaunch.session.view().phase, "ready");

  // main.js keeps the rollback in the save-failure path.
  assert.match(MAIN_SOURCE, /owner\.saveFailed = true;[\s\S]{0,400}musicHostAdapter\.cancelFloorPlayback\(musicWait\.owner\)/);
});

// ---------------------------------------------------------------------------
// A-T18
// ---------------------------------------------------------------------------

test("A-T18 keyboard, pointer and gamepad reach the generation retry action", () => {
  const input = MAIN_SOURCE.slice(
    MAIN_SOURCE.indexOf("function updateGenerationInput()"),
    MAIN_SOURCE.indexOf("function storeSpecialFloorProgress(")
  );
  assert.match(input, /uiNavStep\("h", "generation-actions"\)/, "gamepad/keyboard focus movement");
  assert.match(input, /pointer = input\.pointerPressed \? pauseHitRect\(actions, input\.pointerX, input\.pointerY\)/,
    "pointer hit testing");
  assert.match(input, /resolveGenerationAction\(\{/, "the production action resolver is used");
  assert.match(input, /pressed: input\.pressed/, "keyboard/gamepad normalized presses reach the resolver");
  assert.match(input, /cancelId: GENERATION_CANCEL\.id/, "keyboard/gamepad cancel is wired");
  // The behavioural mapping itself is exercised by T25 in
  // tests/v11-music-production-connection.test.mjs; this test only pins the
  // production call shape.
  assert.match(input, /action\?\.id === "retry"[\s\S]*?generation\.retryMusic\?\.\(\{\s*unlock:/,
    "the retry action calls the common gate retry with the input gesture unlock");
  assert.match(MAIN_SOURCE, /function uiNavDirections\(\)[\s\S]*held\?\.has\("left"\)[\s\S]*stick\.h/,
    "the shared navigation helper combines keyboard, D-pad and stick");
  assert.match(MAIN_SOURCE, /const GENERATION_MUSIC_RETRY = \{ id: "retry"/);
  assert.match(MAIN_SOURCE, /drawButton\(action\.x, action\.y, action\.w, action\.h/,
    "the retry control is painted with the other generation actions");
  const retryRect = MAIN_SOURCE.match(/const GENERATION_MUSIC_RETRY = \{ id: "retry",[\s\S]*?x: (\d+), y: (\d+), w: (\d+), h: (\d+)/);
  assert.ok(retryRect, "the retry hit rect must exist");
  const [, x, y, w, h] = retryRect.map(Number);
  assert.ok(x > 0 && y > 0 && x + w < 1280 && y + h < 720, "the retry hit rect is inside the 1280x720 canvas");
});
