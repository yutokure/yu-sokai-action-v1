/**
 * v1.1 review#7 P1-03: explicit Floor retry ownership across its async stop.
 *
 * `performFloorRetry()` awaits `stopActive()` before allocating the new
 * attempt. Every user intent that can happen during that await (cancel,
 * re-departure, next floor, manual track skip, music OFF, title return, a new
 * run) must revoke the old retry *before* it allocates a new request id, a new
 * playback demand or a new deadline. These tests hold the stop itself and
 * assert the fencing on the real Audio3 runtime and host adapter.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { createMusicHostAdapter } from "../src/audio3/music-host-adapter.js";
import { MemoryMusicLibraryRepository } from "../src/audio3/music-library.js";
import { MusicPlayerRuntime } from "../src/audio3/music-player.js";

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
    while (true) {
      let next = null;
      for (const [id, timer] of this.timers) {
        if (timer.at <= target && (!next || timer.at < next.timer.at)) next = { id, timer };
      }
      if (!next) break;
      this.time = next.timer.at;
      this.timers.delete(next.id);
      next.timer.callback();
    }
    this.time = target;
  }
}

class Backend {
  constructor() {
    this.playUrls = [];
    this.stops = [];
  }
  async play(url) {
    this.playUrls.push(String(url));
    const element = {
      paused: false,
      currentTime: 0,
      duration: 30,
      async play() { this.paused = false; },
      pause() { this.paused = true; }
    };
    const handle = { url, element, ended: false };
    this.plays = (this.plays || 0) + 1;
    this.lastHandle = handle;
    return handle;
  }
  async stop(handle) { handle.ended = true; this.stops.push(handle); }
  onEnded(handle, onEnded, onError) { handle.onEnded = onEnded; handle.onError = onError; }
  onMediaPause(handle, callback) { handle.onMediaPause = callback; }
  setBusGain() {}
  configureUserMusicEffects() {}
  setTrackNormalizationGain() {}
  deEsserReduction() { return 0; }
}

function deferred() {
  let resolve;
  const promise = new Promise(resolvePromise => { resolve = resolvePromise; });
  return { promise, resolve };
}

async function flushMicrotasks(count = 60) {
  for (let index = 0; index < count; index += 1) await Promise.resolve();
}

async function waitFor(predicate, { steps = 200 } = {}) {
  for (let index = 0; index < steps; index += 1) {
    if (predicate()) return true;
    await flushMicrotasks(4);
  }
  return Boolean(predicate());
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

async function createHost({ trackCount = 3 } = {}) {
  const clock = new HostClock();
  const repository = new MemoryMusicLibraryRepository();
  const tracks = records(trackCount);
  await repository.addTracks(tracks);
  repository.settings = { enabled: true, currentTrackId: tracks[0].id, changeOnFloor: true };
  const backend = new Backend();
  const runtime = new MusicPlayerRuntime({
    backend,
    repository,
    clock,
    resolveTrackSource: async track => ({ url: `test-audio://${track.id}`, needsRevoke: false })
  });
  await runtime.initialize();
  const adapter = createMusicHostAdapter({ runtime, clock: clock.timerPort() });
  adapter.beginRun();
  await adapter.floorCommitted("challenge:A:1:1:1", { floor: 1 });
  await flushMicrotasks();
  return { clock, repository, tracks, backend, runtime, adapter };
}

/**
 * Commits a deferred Challenge Floor and waits for its own attempt to run.
 * This is the state an exploration-start music wait observes.
 */
async function openDeferredFloor(host, { key = "challenge:A:1:2:2", floor = 2 } = {}) {
  const proposal = host.adapter.proposeFloorTransition({
    floorKey: key, floor, source: "challenge", intent: "next-floor"
  });
  host.adapter.prefetchFloorTransition(proposal.transitionId, { floorKey: key, floor });
  const commit = await host.adapter.floorCommitted(key, {
    floor, transitionId: proposal.transitionId, deferPlaying: true
  });
  assert.equal(["COMMITTED", "WAITING"].includes(commit.outcome), true,
    `the deferred floor is committed or loading (${commit.outcome})`);
  assert.ok(await waitFor(() => host.runtime.playing && host.runtime.handle && !host.runtime.pendingPlayback),
    "the deferred floor owns a live handle before the retry starts");
  return {
    key,
    floor,
    proposal,
    reservationId: proposal.navigationReservationId,
    transitionId: proposal.transitionId
  };
}

/**
 * Holds only the explicit retry's `stopActive()` so the test can change the
 * user intent while the retry is inside its async boundary. Other stops (for
 * example the manual track change itself) pass through.
 */
function holdExplicitRetryStop(runtime) {
  const gate = deferred();
  const original = runtime.stopActive.bind(runtime);
  const stats = { calls: 0, completed: 0 };
  runtime.stopActive = async (handle, options = {}) => {
    if (options.reason === "explicit-floor-retry") {
      stats.calls += 1;
      await gate.promise;
      stats.completed += 1;
    }
    return original(handle, options);
  };
  return {
    gate,
    stats,
    restore: () => { runtime.stopActive = original; }
  };
}

function snapshotBeforeRelease(host) {
  return Object.freeze({
    requestSequence: host.runtime.playRequestSequence,
    demandId: host.runtime.playbackDemand?.id ?? null,
    demand: host.runtime.playbackDemand,
    pending: host.runtime.pendingPlayback,
    committedFloorId: host.adapter.snapshot().committedFloorId,
    committedFloorKey: host.adapter.snapshot().committedFloorKey,
    selection: host.runtime.settings.currentTrackId,
    playUrls: host.backend.playUrls.length,
    lastHostOutcome: host.runtime.lastHostOutcome,
    reservationIds: new Set(host.runtime.floorNavigationReservations.keys())
  });
}

async function assertOldRetryIsFenced(host, { retry, held, before, oldReservationId }) {
  held.gate.resolve();
  const result = await retry;
  held.restore();
  assert.equal(result.outcome, "REFUSED", "the old retry is refused, not started");
  assert.equal(result.attemptId, null, "no new playback request id is reported");
  assert.equal(host.runtime.playRequestSequence, before.requestSequence,
    "no new playback request id is allocated after the ownership loss");
  assert.equal(host.runtime.playbackDemand, before.demand,
    "no new playbackDemand is allocated or replaces the current one");
  assert.equal(host.runtime.pendingPlayback, before.pending,
    "the current pendingPlayback is not overwritten or cancelled by the old retry");
  assert.equal(host.adapter.snapshot().committedFloorId, before.committedFloorId);
  assert.equal(host.adapter.snapshot().committedFloorKey, before.committedFloorKey);
  assert.equal(host.runtime.settings.currentTrackId, before.selection,
    "the old retry never changes the selected track");
  assert.equal(host.backend.playUrls.length, before.playUrls,
    "the old retry never starts playback");
  assert.equal(host.runtime.lastHostOutcome, before.lastHostOutcome,
    "the old retry never revives its WAITING/FAILED host outcome");
  assert.deepEqual(new Set(host.runtime.floorNavigationReservations.keys()), before.reservationIds,
    "the old retry creates no new reservation or floor ownership");
  assert.notEqual(host.runtime.pendingPlayback?.floorNavigationReservationId, oldReservationId,
    "no playback belongs to the revoked retry reservation");
}

test("R-01 dispatch cancel while the retry stop is pending refuses the old retry", async () => {
  const host = await createHost();
  const floor = await openDeferredFloor(host);
  const held = holdExplicitRetryStop(host.runtime);
  const retry = host.runtime.retryFloorPlayback({
    reservationId: floor.reservationId, transitionId: floor.transitionId
  });
  assert.ok(await waitFor(() => held.stats.calls === 1), "the retry is inside stopActive()");
  host.runtime.cancelCommittedFloorPlayback(floor.reservationId, floor.transitionId);
  await flushMicrotasks();
  const before = snapshotBeforeRelease(host);
  await assertOldRetryIsFenced(host, {
    retry, held, before, oldReservationId: floor.reservationId
  });
});

test("R-02 a re-departure after cancel wins over the pending retry", async () => {
  const host = await createHost();
  const floor = await openDeferredFloor(host);
  const held = holdExplicitRetryStop(host.runtime);
  const retry = host.runtime.retryFloorPlayback({
    reservationId: floor.reservationId, transitionId: floor.transitionId
  });
  assert.ok(await waitFor(() => held.stats.calls === 1));
  host.runtime.cancelCommittedFloorPlayback(floor.reservationId, floor.transitionId);
  host.adapter.beginRun();
  await host.adapter.floorCommitted("challenge:A:1:1:9", { floor: 1 });
  await flushMicrotasks();
  const before = snapshotBeforeRelease(host);
  await assertOldRetryIsFenced(host, {
    retry, held, before, oldReservationId: floor.reservationId
  });
});

test("R-03 a next Floor transition supersedes the pending retry", async () => {
  const host = await createHost();
  const first = await openDeferredFloor(host);
  const held = holdExplicitRetryStop(host.runtime);
  const retry = host.runtime.retryFloorPlayback({
    reservationId: first.reservationId, transitionId: first.transitionId
  });
  assert.ok(await waitFor(() => held.stats.calls === 1));
  const nextKey = "challenge:A:1:3:3";
  const nextProposal = host.adapter.proposeFloorTransition({
    floorKey: nextKey, floor: 3, source: "challenge", intent: "next-floor"
  });
  host.adapter.prefetchFloorTransition(nextProposal.transitionId, { floorKey: nextKey, floor: 3 });
  await host.adapter.floorCommitted(nextKey, {
    floor: 3, transitionId: nextProposal.transitionId, deferPlaying: true
  });
  await flushMicrotasks();
  const before = snapshotBeforeRelease(host);
  await assertOldRetryIsFenced(host, {
    retry, held, before, oldReservationId: first.reservationId
  });
});

test("R-04 a manual track skip supersedes the pending retry", async () => {
  const host = await createHost();
  const floor = await openDeferredFloor(host);
  const held = holdExplicitRetryStop(host.runtime);
  const retry = host.runtime.retryFloorPlayback({
    reservationId: floor.reservationId, transitionId: floor.transitionId
  });
  assert.ok(await waitFor(() => held.stats.calls === 1));
  await host.runtime.next({ source: "manual-next", userInitiated: true, modal: false });
  await flushMicrotasks();
  const before = snapshotBeforeRelease(host);
  await assertOldRetryIsFenced(host, {
    retry, held, before, oldReservationId: floor.reservationId
  });
});

test("R-05 music OFF supersedes the pending retry", async () => {
  const host = await createHost();
  const floor = await openDeferredFloor(host);
  const held = holdExplicitRetryStop(host.runtime);
  const retry = host.runtime.retryFloorPlayback({
    reservationId: floor.reservationId, transitionId: floor.transitionId
  });
  assert.ok(await waitFor(() => held.stats.calls === 1));
  await host.runtime.enable(false);
  await flushMicrotasks();
  const before = snapshotBeforeRelease(host);
  await assertOldRetryIsFenced(host, {
    retry, held, before, oldReservationId: floor.reservationId
  });
});

test("R-06 a title return supersedes the pending retry", async () => {
  const host = await createHost();
  const floor = await openDeferredFloor(host);
  const held = holdExplicitRetryStop(host.runtime);
  const retry = host.runtime.retryFloorPlayback({
    reservationId: floor.reservationId, transitionId: floor.transitionId
  });
  assert.ok(await waitFor(() => held.stats.calls === 1));
  await host.adapter.enterTerminal("title");
  await flushMicrotasks();
  const before = snapshotBeforeRelease(host);
  await assertOldRetryIsFenced(host, {
    retry, held, before, oldReservationId: floor.reservationId
  });
});

test("R-07 a new run supersedes the pending retry", async () => {
  const host = await createHost();
  const floor = await openDeferredFloor(host);
  const held = holdExplicitRetryStop(host.runtime);
  const retry = host.runtime.retryFloorPlayback({
    reservationId: floor.reservationId, transitionId: floor.transitionId
  });
  assert.ok(await waitFor(() => held.stats.calls === 1));
  host.adapter.beginRun();
  await flushMicrotasks();
  const before = snapshotBeforeRelease(host);
  await assertOldRetryIsFenced(host, {
    retry, held, before, oldReservationId: floor.reservationId
  });
});

test("R-08 playCurrent with a missing reservation never falls through to manual playback", async () => {
  const host = await createHost();
  const requestSequence = host.runtime.playRequestSequence;
  const demand = host.runtime.playbackDemand;
  const playUrls = host.backend.playUrls.length;
  const started = await host.runtime.playCurrent({
    source: "test-missing-reservation",
    floorNavigationReservationId: "999:1:1"
  });
  assert.equal(started, false, "an explicit reservation id is an ownership claim");
  assert.equal(host.runtime.playRequestSequence, requestSequence);
  assert.equal(host.runtime.playbackDemand, demand);
  assert.equal(host.backend.playUrls.length, playUrls);
  assert.equal(host.runtime.pendingPlayback, null);
});

test("R-09 startCommittedFloorPlayback validates the reservation before setPlaybackDemand", async () => {
  const host = await createHost();
  const proposal = host.adapter.proposeFloorTransition({
    floorKey: "challenge:A:1:5:5", floor: 5, source: "challenge", intent: "next-floor"
  });
  host.adapter.prefetchFloorTransition(proposal.transitionId, {
    floorKey: "challenge:A:1:5:5", floor: 5
  });
  await flushMicrotasks();
  const reservation = host.runtime.floorNavigationReservations.get(String(proposal.navigationReservationId));
  assert.ok(reservation, "the prepared reservation exists");
  // Cancel it exactly like a wait teardown would.
  host.adapter.abortFloorTransition(proposal.transitionId, "test-stale-owner");
  const demand = host.runtime.playbackDemand;
  const requestSequence = host.runtime.playRequestSequence;
  const started = await host.runtime.startCommittedFloorPlayback(reservation, "floor-readiness");
  assert.equal(started, false);
  assert.equal(host.runtime.playbackDemand, demand, "no demand is allocated for a stale reservation");
  assert.equal(host.runtime.playRequestSequence, requestSequence);
  assert.equal(host.runtime.pendingPlayback, null);
});
