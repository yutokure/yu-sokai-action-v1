import test from "node:test";
import assert from "node:assert/strict";
import { MemoryMusicLibraryRepository } from "../src/audio3/music-library.js";
import { MusicPlayerRuntime } from "../src/audio3/music-player.js";
import {
  hitMusicPlayer,
  musicControlDisabled,
  musicFailureView,
  musicPlayerLayout,
  musicTransportAction,
  paintMusicRows
} from "../src/audio3/music-player-view.js";

function record(id, order = 0) {
  return { id, name: `${id}.mp3`, relativePath: `${id}.mp3`, size: 4, duration: 10, blob: new Blob([id]), order };
}

function handleFor(url, options = {}) {
  const element = {
    paused: false, currentTime: 0, duration: 10,
    play: async () => { element.paused = false; },
    pause: () => { element.paused = true; }
  };
  const lease = options.normalizationLease;
  const handle = {
    url, options, element, ended: false,
    normalizationGainAck: {
      accepted: true, handle: null, openOwner: lease?.openOwner ?? null,
      trackId: lease?.trackId ?? null, sourceRevision: lease?.sourceRevision ?? null,
      cacheEpoch: lease?.cacheEpoch ?? null, playbackGeneration: options.playbackGeneration, gainDb: 0
    }
  };
  handle.normalizationGainAck.handle = handle;
  return handle;
}

class RetryBackend {
  constructor() { this.plays = []; this.stops = []; this.playImplementation = null; }
  async play(url, options) {
    if (this.playImplementation) return this.playImplementation(url, options, this.plays.length + 1);
    const handle = handleFor(url, options);
    this.plays.push(handle);
    return handle;
  }
  async stop(handle) { handle.ended = true; this.stops.push(handle); }
  setTrackNormalizationGain(handle, gainDb, options = {}) {
    return { accepted: Boolean(handle), handle, gainDb, openOwner: options.lease?.openOwner ?? null };
  }
  onEnded(handle, callback, onError) { handle.onEnded = callback; handle.onError = onError; }
  setBusGain() {}
  configureUserMusicEffects() {}
  deEsserReduction() { return 0; }
}

const flush = async (count = 20) => {
  for (let index = 0; index < count; index++) await new Promise(resolve => setTimeout(resolve, 0));
};
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

function deferred() {
  let resolve;
  const promise = new Promise(resolvePromise => { resolve = resolvePromise; });
  return { promise, resolve };
}

// Holds the first physical backend start open. The explicit retry cancels that
// owner and then awaits its cleanup, so every ownership window named by review
// P1-02 can be raced deterministically and the late old handle can be delivered
// on demand.
function gateFirstBackendPlay(backend) {
  const gate = deferred();
  const calls = [];
  let count = 0;
  backend.playImplementation = (url, options) => {
    count += 1;
    calls.push(url);
    if (count === 1) return gate.promise.then(() => handleFor(url, options));
    const handle = handleFor(url, options);
    backend.plays.push(handle);
    return handle;
  };
  return { release: () => gate.resolve(), calls, callsCount: () => count };
}

async function startGatedAttempt(player, backend) {
  const gate = gateFirstBackendPlay(backend);
  const initial = player.playCurrent();
  await flush();
  assert.ok(player.pendingPlayback, "the first attempt is loading behind the controlled backend start");
  return { initial, gate };
}

function expectNewerStopWins(player, backend, gate) {
  assert.equal(player.stopLatch, true, "the newer Stop stays latched");
  assert.equal(player.playbackDemand, null, "the stale retry never allocates a playback demand");
  assert.equal(player.activeTrackId, null, "no track becomes active after the newer Stop");
  assert.equal(player.handle, null);
  assert.equal(player.pendingPlayback, null);
  assert.equal(backend.plays.length, 0, "the stale retry never reaches the backend");
  assert.equal(gate.callsCount(), 1, "only the superseded initial attempt ever called the backend");
}

async function setup({ tracks = [record("a")], resolver = null, settings = {} } = {}) {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks(tracks);
  await repository.saveSettings({ enabled: true, currentTrackId: tracks[0]?.id ?? null, ...settings });
  const backend = new RetryBackend();
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    resolveTrackSource: resolver || (async track => ({ url: `asset://${track.id}`, needsRevoke: false }))
  });
  await player.initialize();
  return { player, backend, repository };
}

test("a terminal load failure keeps the failed track and attempt id separate from the selection", async () => {
  let fail = true;
  const { player, backend } = await setup({
    resolver: async track => fail ? null : { url: `asset://${track.id}`, needsRevoke: false }
  });
  const loadingIds = [];
  player.onLoadingChange = loading => { if (loading?.requestId != null) loadingIds.push(loading.requestId); };
  assert.equal(await player.playCurrent(), false);
  await flush();

  const transport = player.transportReadModelSnapshot();
  assert.deepEqual(transport.failedTrackIds, ["a"]);
  assert.equal(transport.failure?.trackId, "a");
  assert.equal(transport.failure?.attemptId, 1);
  assert.equal(transport.failure?.retryable, true);
  assert.equal(transport.failure?.kind, "unknown");
  assert.equal(player.settings.currentTrackId, "a", "the failed track remains the selected track");
  assert.equal(player.activeTrackId, null, "a failed load never becomes the active track");

  fail = false;
  const retry = player.retryFailedTrack();
  const duplicate = player.retryFailedTrack();
  assert.equal(duplicate, retry, "rapid taps join the one in-flight retry");
  assert.equal(player.transportReadModelSnapshot().retryInFlightTrackId, "a");
  assert.equal(await retry, true);
  await flush();

  const settled = player.transportReadModelSnapshot();
  assert.equal(player.activeTrackId, "a");
  assert.equal(backend.plays.length, 1);
  assert.deepEqual(settled.failedTrackIds, []);
  assert.equal(settled.failure, null);
  assert.ok(loadingIds.includes(2), `the retry owns a new request id: ${loadingIds.join(",")}`);
  assert.equal(loadingIds.filter(id => id === 1).length >= 1, true);
});

test("a failed retry records the new attempt and never starts an automatic retry loop", async () => {
  const { player, backend } = await setup({ resolver: async () => null });
  assert.equal(await player.playCurrent(), false);
  await flush();
  assert.equal(player.transportReadModelSnapshot().failure?.attemptId, 1);

  assert.equal(await player.retryFailedTrack(), false);
  await flush(40);
  const transport = player.transportReadModelSnapshot();
  assert.equal(transport.failure?.attemptId, 2, "the failed retry is attributed to its own attempt");
  assert.deepEqual(transport.failedTrackIds, ["a"]);
  assert.equal(transport.failure?.retryable, true);
  assert.equal(player.pendingPlayback, null);
  assert.equal(player.recoveryTimer, null, "an explicit retry failure does not arm an automatic timer");
  assert.equal(backend.plays.length, 0, "no backend attempt may be started without another user action");
});

test("explicit Play retries a recoverable attempt instead of returning its settled promise", async () => {
  const { player, backend } = await setup();
  let blocked = true;
  backend.playImplementation = async (url, options) => {
    if (blocked) throw new DOMException("autoplay blocked", "NotAllowedError");
    const handle = handleFor(url, options);
    backend.plays.push(handle);
    return handle;
  };
  assert.equal(await player.playCurrent(), false);
  await flush();
  assert.equal(player.pendingPlayback?.state, "recoverable");
  const transport = player.transportReadModelSnapshot();
  assert.equal(transport.loading?.state, "recoverable");
  assert.deepEqual(musicTransportAction(transport), { label: "再試行", status: "読込失敗" });
  assert.equal(musicControlDisabled("retry", {}, player.tracks, transport), false);

  blocked = false;
  assert.equal(await player.togglePlayback(), true, "explicit Play owns a fresh attempt");
  await flush();
  assert.equal(player.pendingPlayback, null);
  assert.equal(player.activeTrackId, "a");
  assert.equal(backend.plays.length, 1);
});

test("an explicit retry waits for the cancelled attempt and never adopts its late handle", async () => {
  let releaseFirst;
  let playCalls = 0;
  const { player, backend } = await setup();
  backend.playImplementation = async (url, options) => {
    playCalls += 1;
    if (playCalls === 1) {
      return new Promise(resolve => {
        releaseFirst = () => resolve(handleFor(url, options));
      });
    }
    const handle = handleFor(url, options);
    backend.plays.push(handle);
    return handle;
  };
  const first = player.playCurrent();
  await flush();
  const retry = player.retryFailedTrack("a");
  await flush();
  assert.equal(player.pendingPlayback, null, "the superseded pending owner is detached before cleanup");

  releaseFirst();
  assert.equal(await retry, true);
  await flush();
  assert.equal(backend.plays.length, 1, "only the new attempt produces a live handle");
  assert.equal(player.activeTrackId, "a");
  assert.equal(await first, false, "the superseded attempt settles without committing");
  assert.equal(backend.stops.length, 1, "the late handle from the old attempt is stopped once");
  assert.equal(backend.plays.every(handle => handle.ended === false), true);
});

test("stop and track change during a retry keep the newer request authoritative", async () => {
  const { player, backend } = await setup({ tracks: [record("a", 0), record("b", 1)] });
  let retryRelease;
  const failing = new Set(["a"]);
  // Replace the resolver so track "a" fails once and then can be gated.
  player.resolveTrackSource = async track => {
    if (track.id === "b") return { url: "asset://b", needsRevoke: false };
    if (failing.has("a")) return null;
    return new Promise(resolve => { retryRelease = () => resolve({ url: "asset://a", needsRevoke: false }); });
  };
  assert.equal(await player.playCurrent(), false);
  await flush();
  assert.deepEqual(player.transportReadModelSnapshot().failedTrackIds, ["a"]);

  failing.delete("a");
  const retry = player.retryFailedTrack("a");
  await flush();
  assert.ok(player.pendingPlayback, "the retry owns a pending attempt");

  assert.equal(await player.select("b", { userInitiated: true, modal: false }), true);
  retryRelease?.();
  assert.equal(await retry, false, "the superseded retry settles without resurrecting track a");
  await flush();
  assert.equal(player.activeTrackId, "b");
  assert.equal(player.settings.currentTrackId, "b");
  assert.equal(player.pendingPlayback, null);

  // Stopping while a retry is in flight leaves no active/pending owner.
  await player.stopAll({ reason: "test-stop" });
  assert.equal(player.activeTrackId, null);
  assert.equal(player.handle, null);
});

test("a stuck timed-out read refuses a user retry without starting a physical attempt", async () => {
  const { player, backend } = await setup({ resolver: async () => null });
  assert.equal(await player.playCurrent(), false);
  await flush();
  player.ioArbiter.quarantineTimedOutIo(new Promise(() => {}));
  const transport = player.transportReadModelSnapshot();
  assert.equal(transport.failure?.stuckIo, true);
  assert.equal(musicFailureView(transport).retryable, false);
  assert.equal(await player.retryFailedTrack("a"), false);
  assert.equal(backend.plays.length, 0);
  assert.equal(player.pendingPlayback, null);
  assert.match(player.lastError || "", /再試行/);
  await player.dispose();
});

test("the player view exposes failure guidance, a reachable retry control and the failed row marker", () => {
  const tracks = Array.from({ length: 12 }, (_, id) => ({ id: String(id), name: `${id}.mp3`, relativePath: `${id}.mp3` }));
  const transport = {
    intentEnabled: true,
    selectedTrackId: "3",
    failedTrackIds: ["3"],
    loading: null,
    playing: false,
    failure: {
      trackId: "3", trackName: "3.mp3", kind: "permission", code: "NATIVE_PERMISSION",
      reason: "permission is required", attemptId: 4, retryable: true, stuckIo: false
    }
  };
  const layout = musicPlayerLayout({ tracks, folders: [], trackIndex: 3, folderIndex: 0, page: "player", large: true });
  const retryRow = layout.controls.find(row => row.id === "retry");
  assert.ok(retryRow, "the retry control is always laid out on the player page");
  assert.equal(hitMusicPlayer(layout, retryRow.x + retryRow.w / 2, retryRow.y + retryRow.h / 2).row.id, "retry");
  assert.equal(musicControlDisabled("retry", {}, tracks, transport), false);

  const failure = musicFailureView(transport);
  assert.match(failure.message, /読み込めませんでした/);
  assert.match(failure.guidance, /許可/);
  assert.deepEqual(musicTransportAction(transport), { label: "再試行", status: "読込失敗" });

  const labels = [];
  paintMusicRows(layout, {
    state: { musicTrackIndex: 3, musicFocus: retryRow.index },
    catalog: { tracks },
    transport,
    active: { ownerTrackId: null, playing: false },
    focus: "tracks",
    drawMenuButton: (row, label) => labels.push({ id: row.id, label }),
    fitMusicLabel: value => value,
    musicTime: () => ""
  });
  assert.match(labels.find(entry => entry.id === "3").label, /⚠/);
  assert.equal(musicControlDisabled("retry", {}, tracks, { ...transport, loading: { state: "loading" } }), true);
  assert.equal(musicControlDisabled("retry", {}, tracks, {
    ...transport,
    loading: { state: "recoverable", trackId: "3" },
    failure: null
  }), false, "a recoverable attempt offers the retry control");
  assert.deepEqual(musicTransportAction({
    ...transport,
    loading: { state: "recoverable", trackId: "3" },
    failure: null
  }), { label: "再試行", status: "読込失敗" });
  assert.equal(musicFailureView({ failure: { ...transport.failure, stuckIo: true, retryable: false } }).retryable, false);
  assert.match(musicFailureView({ failure: { ...transport.failure, stuckIo: true, retryable: false } }).guidance, /再起動/);
});

test("a retained failure from an auto-advanced track never turns Play into retry", () => {
  // DSR-05/06 review P2-2: after an automatic advance the previous track's
  // failure record can still be published, but the control must keep pausing the
  // track that is actually audible instead of claiming a retry.
  const stale = {
    intentEnabled: true,
    selectedTrackId: "4",
    activeTrackId: "5",
    failedTrackIds: ["3"],
    loading: null,
    playing: true,
    failure: {
      trackId: "3", trackName: "3.mp3", kind: "permission", code: "NATIVE_PERMISSION",
      reason: "permission is required", attemptId: 4, retryable: true, stuckIo: false
    }
  };
  assert.deepEqual(musicTransportAction(stale), { label: "一時停止", status: "再生中" });
  // The failed row stays marked so the user can still find and retry it.
  assert.deepEqual(stale.failedTrackIds, ["3"]);
  // Once playback stops, the retained failure is the actionable state again.
  assert.deepEqual(musicTransportAction({ ...stale, playing: false }), { label: "再試行", status: "読込失敗" });
});

// ---------------------------------------------------------------------------
// DSR-05/06 review P1-02: the explicit retry awaited the cancellation of an
// older pending attempt and then mutated playback state unconditionally. A
// Stop / different selection / disable / deletion / new app run that happened
// inside those waits was overwritten by the stale retry (including
// `clearStopLatch`). The tests below inject the newer action inside the
// pre-new-pending wait window; after the fix the stale retry must settle false
// with no side effects, and every user action that happened later must win.
// ---------------------------------------------------------------------------

test("P1-02: a Stop during explicit-retry cancellation keeps the newer Stop authoritative", async () => {
  const { player, backend } = await setup({ tracks: [record("a")] });
  const { initial, gate } = await startGatedAttempt(player, backend);
  const revisionBefore = player.userSelectionRevision;
  const transportEvents = [];
  const unsubscribe = player.readModel.subscribe("transport", snapshot => {
    transportEvents.push(snapshot.retryInFlightTrackId);
  });

  const retry = player.retryFailedTrack("a");
  // The retry is suspended on cancelPendingPlayback() here: the Stop below is
  // the user's newer action and owns the resulting state.
  const stopped = player.stopAll({ reason: "test-stop-during-cancel" });
  await stopped;
  gate.release();

  assert.equal(await retry, false, "the retry superseded during cancellation must settle false");
  await flush();
  assert.equal(await initial, false, "the superseded initial attempt settles without committing");
  expectNewerStopWins(player, backend, gate);
  assert.equal(player.settings.currentTrackId, "a", "the Stop keeps the selection unchanged");
  assert.equal(player.userSelectionRevision, revisionBefore, "the stale retry never bumps the selection revision");
  assert.equal(transportEvents.at(-1), null, "the retry-in-flight marker is cleared in the read model");
  unsubscribe();
  await player.dispose();
});

test("P1-02: a Stop while the cancelled attempt releases ownership wins and its late handle is not adopted", async () => {
  const { player, backend } = await setup({ tracks: [record("a")] });
  const { initial, gate } = await startGatedAttempt(player, backend);
  const revisionBefore = player.userSelectionRevision;

  const retry = player.retryFailedTrack("a");
  await flush();
  assert.equal(player.pendingPlayback, null, "the retry detaches the superseded attempt before waiting");
  assert.ok(player.foregroundCleanupOwners.size > 0, "the retry is parked waiting for the old ownership to release");

  assert.equal(await player.stopAll({ reason: "test-stop-during-release-wait" }), true);
  gate.release();

  assert.equal(await retry, false, "the retry must not resurrect playback after the newer Stop");
  await flush();
  assert.equal(await initial, false);
  expectNewerStopWins(player, backend, gate);
  assert.equal(player.userSelectionRevision, revisionBefore);
  assert.equal(backend.stops.length, 1, "the delayed old handle is torn down exactly once");
  assert.equal(backend.stops[0].ended, true, "the delayed old handle never becomes the active playback");
  await player.dispose();
});

test("P1-02: a different track selected while the retry waits keeps that newer selection", async () => {
  const { player, backend } = await setup({ tracks: [record("a", 0), record("b", 1)] });
  const { initial, gate } = await startGatedAttempt(player, backend);

  const retry = player.retryFailedTrack("a");
  await flush();
  assert.equal(player.pendingPlayback, null);
  assert.equal(await player.select("b", { userInitiated: true, modal: false }), true);
  assert.equal(player.activeTrackId, "b", "the newer selection starts before the old owner settles");

  gate.release();
  assert.equal(await retry, false, "the stale retry must not override the newer selection");
  await flush();
  assert.equal(await initial, false);
  assert.equal(player.trackById.has("a"), true);
  assert.equal(player.settings.currentTrackId, "b");
  assert.equal(player.activeTrackId, "b");
  assert.equal(player.playbackDemand?.reason, "manual-select", "the newer selection keeps its demand");
  assert.equal(player.pendingPlayback, null);
  assert.equal(backend.plays.length, 1, "only the newer selection started a physical attempt");
  assert.equal(backend.stops.length, 1, "the delayed handle from the superseded attempt is stopped once");
  assert.equal(backend.plays[0].ended, false, "the newer handle keeps playing");
  assert.equal(gate.callsCount(), 2);
  await player.dispose();
});

test("P1-02: disabling the player while the retry waits keeps it disabled and side-effect free", async () => {
  const { player, backend } = await setup({ tracks: [record("a")] });
  const { initial, gate } = await startGatedAttempt(player, backend);

  const retry = player.retryFailedTrack("a");
  await flush();
  assert.equal(player.pendingPlayback, null);
  const demandBefore = player.playbackDemand;
  const revisionBefore = player.userSelectionRevision;
  await player.enable(false);
  assert.equal(player.settings.enabled, false);

  gate.release();
  assert.equal(await retry, false, "the retry must not re-enable or restart playback after Disable");
  await flush();
  await initial;
  assert.equal(player.settings.enabled, false);
  assert.equal(player.desiredEnabled, false);
  assert.equal(player.playbackDemand, demandBefore, "the stale retry never replaces the playback demand");
  assert.equal(player.userSelectionRevision, revisionBefore, "the stale retry never bumps the selection revision");
  assert.equal(player.settings.currentTrackId, "a");
  assert.equal(player.activeTrackId, null);
  assert.equal(player.pendingPlayback, null);
  assert.equal(backend.plays.length, 0, "a disabled player never starts a physical attempt");
  assert.equal(gate.callsCount(), 1);
  await player.dispose();
});

test("P1-02: deleting the retry target while it waits leaves the catalog replacement in charge", async () => {
  const { player, backend } = await setup({ tracks: [record("a", 0), record("b", 1)] });
  const { initial, gate } = await startGatedAttempt(player, backend);

  const retry = player.retryFailedTrack("a");
  await flush();
  assert.equal(player.pendingPlayback, null);
  assert.equal(await player.removeTrack("a"), true);
  assert.equal(player.trackById.has("a"), false);
  assert.equal(player.settings.currentTrackId, "b");

  gate.release();
  assert.equal(await retry, false, "the retry must not select a track that was deleted meanwhile");
  await flush();
  assert.equal(await initial, false);
  assert.equal(player.trackById.has("a"), false);
  assert.equal(player.settings.currentTrackId, "b");
  assert.equal(player.activeTrackId, "b");
  assert.notEqual(player.playbackDemand?.reason, "explicit-retry");
  assert.equal(player.pendingPlayback, null);
  assert.equal(backend.plays.length, 1, "only the replacement playback started a physical attempt");
  assert.equal(gate.callsCount(), 2);
  await player.dispose();
});

test("P1-02: deleting the retry target's folder while it waits leaves the replacement in charge", async () => {
  const { player, backend } = await setup({
    tracks: [
      { ...record("a", 0), folderId: "f1" },
      { ...record("b", 1), folderId: "f2" }
    ]
  });
  const { initial, gate } = await startGatedAttempt(player, backend);

  const retry = player.retryFailedTrack("a");
  await flush();
  assert.equal(player.pendingPlayback, null);
  assert.equal(await player.removeFolder("f1"), true);
  assert.equal(player.trackById.has("a"), false);
  assert.equal(player.settings.currentTrackId, "b");

  gate.release();
  assert.equal(await retry, false, "the retry must not resurrect a track whose folder was deleted");
  await flush();
  assert.equal(await initial, false);
  assert.equal(player.trackById.has("a"), false);
  assert.equal(player.settings.currentTrackId, "b");
  assert.equal(player.activeTrackId, "b");
  assert.notEqual(player.playbackDemand?.reason, "explicit-retry");
  assert.equal(player.pendingPlayback, null);
  assert.equal(backend.plays.length, 1);
  assert.equal(gate.callsCount(), 2);
  await player.dispose();
});

test("P1-02: an app run ending during the retry wait supersedes the stale retry", async () => {
  const { player, backend } = await setup({ tracks: [record("a")] });
  const { initial, gate } = await startGatedAttempt(player, backend);
  const revisionBefore = player.userSelectionRevision;

  const retry = player.retryFailedTrack("a");
  await flush();
  assert.equal(player.pendingPlayback, null);
  player.beginRun(7);
  assert.equal(player.hostFacts.runEpoch, 7);

  gate.release();
  assert.equal(await retry, false, "a retry started in the previous app run must not resume it");
  await flush();
  await initial;
  assert.equal(player.hostFacts.runEpoch, 7);
  assert.equal(player.playbackDemand?.reason, "run-started", "the newer run keeps its playback demand");
  assert.equal(player.userSelectionRevision, revisionBefore);
  assert.equal(player.activeTrackId, null);
  assert.equal(player.pendingPlayback, null);
  assert.equal(backend.plays.length, 0);
  assert.equal(gate.callsCount(), 1);
  await player.dispose();
});

test("P1-02: rapid retry taps coalesce per track and the newest tap always wins", async () => {
  const { player, backend } = await setup({ tracks: [record("a", 0), record("b", 1)] });
  const { initial, gate } = await startGatedAttempt(player, backend);

  const retryA = player.retryFailedTrack("a");
  const retryA2 = player.retryFailedTrack("a");
  assert.equal(retryA2, retryA, "same-track taps join the one in-flight retry");
  await flush();

  const retryB = player.retryFailedTrack("b");
  const retryB2 = player.retryFailedTrack("b");
  assert.equal(retryB2, retryB, "the newest track's taps join that retry");
  assert.equal(await retryB, true);
  assert.equal(player.activeTrackId, "b");

  gate.release();
  assert.equal(await retryA, false, "the older retry loses ownership to the newest tap");
  await flush();
  await initial;
  assert.equal(player.settings.currentTrackId, "b");
  assert.equal(player.activeTrackId, "b");
  assert.equal(player.playbackDemand?.reason, "explicit-retry");
  assert.equal(player.pendingPlayback, null);
  assert.equal(backend.plays.length, 1, "only the newest retry started a physical attempt");
  assert.equal(gate.callsCount(), 2);
  await player.dispose();
});

test("P1-02: a quarantined timed-out I/O during the retry wait keeps the retry refused and side-effect free", async () => {
  const { player, backend } = await setup({ tracks: [record("a")] });
  const { initial, gate } = await startGatedAttempt(player, backend);

  const retry = player.retryFailedTrack("a");
  await flush();
  assert.equal(player.pendingPlayback, null);
  const demandBefore = player.playbackDemand;
  const revisionBefore = player.userSelectionRevision;
  player.ioArbiter.quarantineTimedOutIo(new Promise(() => {}));
  assert.equal(player.ioArbiter.hasTimedOutIo, true);

  gate.release();
  assert.equal(await retry, false, "the stale retry must not bypass the STUCK_IO fence");
  await flush();
  await initial;
  assert.equal(player.playbackDemand, demandBefore, "the stale retry never replaces the demand");
  assert.equal(player.userSelectionRevision, revisionBefore);
  assert.equal(player.settings.currentTrackId, "a");
  assert.equal(player.activeTrackId, null);
  assert.equal(player.pendingPlayback, null);
  assert.equal(backend.plays.length, 0, "a quarantined player never starts a physical attempt");
  assert.equal(await player.retryFailedTrack("a"), false, "the existing STUCK_IO contract still refuses a retry");
  assert.equal(backend.plays.length, 0);
  await player.dispose();
});

test("P1-02: a Stop during the bounded ownership-cleanup wait is never undone by a late retry", async () => {
  const { player, backend } = await setup({ tracks: [record("a")] });
  const { initial, gate } = await startGatedAttempt(player, backend);

  const retry = player.retryFailedTrack("a");
  await flush();
  assert.ok(player.foregroundCleanupOwners.size > 0, "the retry is parked in the bounded cleanup wait");
  await player.stopAll({ reason: "test-stop-before-bounded-cleanup-timeout" });

  // The retry resumes only from the bounded cleanup timeout. Even with the old
  // async work still unresolved, the newer Stop must win.
  assert.equal(await retry, false, "the retry resumed from the bounded cleanup timeout only to abort");
  assert.equal(player.activeTrackId, null);
  assert.equal(player.pendingPlayback, null);
  assert.equal(backend.plays.length, 0);

  gate.release();
  await flush();
  assert.equal(await initial, false);
  assert.equal(player.stopLatch, true);
  assert.equal(player.playbackDemand, null);
  assert.equal(backend.plays.length, 0, "the delayed old handle never becomes a new playback attempt");
  assert.equal(backend.stops.length, 1, "the delayed old handle is torn down exactly once");
  await player.dispose();
});