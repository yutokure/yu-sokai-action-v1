import test from "node:test";
import assert from "node:assert/strict";
import { MemoryMusicLibraryRepository } from "../src/audio3/music-library.js";
import { MusicPlayerRuntime, normalizeMusicPlayerSettings } from "../src/audio3/music-player.js";
import { createMusicHostAdapter } from "../src/audio3/music-host-adapter.js";
import { cycleTrackAdvance } from "../src/audio3/music-navigation-policy.js";
import { PlaylistNavigator } from "../src/audio3/playlist-navigator.js";

function track(id, order = 0) {
  return { id, name: `${id}.mp3`, relativePath: `${id}.mp3`, size: 4, duration: 10, blob: new Blob([id]), order, sourceRevision: 0, cacheEpoch: 0 };
}

class NavigationBackend {
  constructor() { this.plays = []; this.stops = []; this.bus = new Map(); this.deferNext = false; }
  configureUserMusicEffects() {}
  setBusGain(bus, value) { this.bus.set(bus, value); }
  async play(url, options) {
    if (this.deferNext) {
      this.deferNext = false;
      return new Promise((resolve, reject) => {
        options.signal?.addEventListener("abort", () => {
          const error = new Error("aborted");
          error.name = "AbortError";
          reject(error);
        }, { once: true });
      });
    }
    const element = { paused: false, currentTime: 0, duration: 10, play: async () => { element.paused = false; }, pause: () => { element.paused = true; } };
    const handle = { url, options, element, ended: false, trackNormalizationGainDb: options.trackNormalizationGainDb };
    this.plays.push(handle);
    return handle;
  }
  async stop(handle) { handle.ended = true; this.stops.push(handle); }
  setTrackNormalizationGain(handle, gainDb, options = {}) {
    if (handle) handle.trackNormalizationGainDb = gainDb;
    return { accepted: Boolean(handle), handle, openOwner: options.lease?.openOwner ?? null, trackId: options.lease?.trackId ?? null,
      sourceRevision: options.lease?.sourceRevision ?? null, cacheEpoch: options.lease?.cacheEpoch ?? null,
      playbackGeneration: options.playbackGeneration, gainDb };
  }
  onEnded(handle, callback, onError) { handle.onEnded = callback; handle.onError = onError; }
}

const objectUrl = {
  sequence: 0,
  createObjectURL() { return `blob:navigation-${++this.sequence}`; },
  revokeObjectURL() {}
};

test("track-advance mode migrates legacy settings and persists independently of audio effects", async () => {
  assert.equal(normalizeMusicPlayerSettings({ changeOnFloor: false }).trackAdvance, "track-end");
  assert.equal(normalizeMusicPlayerSettings({ changeOnFloor: true }).trackAdvance, "track-end-and-floor");
  assert.equal(normalizeMusicPlayerSettings().trackAdvance, "track-end-and-floor");
  assert.equal(cycleTrackAdvance("track-end", -1), "floor-only");
  assert.equal(cycleTrackAdvance("floor-only"), "track-end");
  const { player, repository } = await createPlayer([track("a")], { changeOnFloor: false });
  try {
    assert.equal(player.readModel.get("transport").trackAdvance, "track-end");
    await player.updateSettings({ trackAdvance: "floor-only" });
    await player.updateSettings({ limiter: { enabled: true }, mode: "shuffle" });
    await player.flushSettings();
    const saved = await repository.loadSettings();
    assert.equal(saved.trackAdvance, "floor-only");
    assert.equal(saved.mode, "shuffle");
    assert.equal(Object.hasOwn(saved, "changeOnFloor"), false);
    assert.equal(normalizeMusicPlayerSettings(saved).trackAdvance, "floor-only");
  } finally { await player.dispose(); }
});

test("floor-only ends replay inside a visit, do not deplete shuffle history, and yield to a stairs reservation", async () => {
  const { player, backend } = await createPlayer([track("a"), track("b", 1), track("c", 2)], {
    enabled: true, mode: "shuffle", trackAdvance: "floor-only"
  });
  try {
    const adapter = createMusicHostAdapter({ runtime: player });
    const runEpoch = adapter.beginRun({ intent: "launch" });
    await adapter.floorCommitted("mugen:1", { floor: 1, runEpoch, source: "launch" });
    assert.equal(player.activeTrackId, "a");
    const beforeBag = [...player.shuffleBag];
    const beforeHistory = [...player.history];
    const original = player.handle;
    await player.onTrackEnded(original);
    assert.equal(player.activeTrackId, "a");
    assert.notEqual(player.handle, original);
    assert.deepEqual(player.shuffleBag, beforeBag);
    assert.deepEqual(player.history, beforeHistory);

    const aborted = adapter.proposeFloorTransition({ floorKey: "mugen:2", floor: 2, intent: "next-world" });
    assert.equal(adapter.abortFloorTransition(aborted.transitionId), true);
    assert.deepEqual(player.history, beforeHistory);
    assert.deepEqual(player.shuffleBag, beforeBag);

    const confirmed = adapter.proposeFloorTransition({ floorKey: "mugen:2", floor: 2, intent: "next-world" });
    const startedBeforeEnd = backend.plays.length;
    await player.onTrackEnded(player.handle);
    assert.equal(backend.plays.length, startedBeforeEnd);
    await adapter.prefetchFloorTransition(confirmed.transitionId, { floorKey: "mugen:2", floor: 2 });
    await adapter.commitFloorTransition(confirmed.transitionId, { floorKey: "mugen:2", floor: 2 });
    await player.pendingPlayback?.promise;
    assert.equal(player.activeTrackId, confirmed.candidateId);
    assert.notEqual(player.activeTrackId, "a");
    assert.deepEqual(player.history, [...beforeHistory, "a"]);
    const played = backend.plays.length;
    await adapter.sameFloorRegenerated({ floorKey: "mugen:2", floor: 2 });
    assert.equal(backend.plays.length, played);
    assert.equal(await adapter.commitFloorTransition(confirmed.transitionId, { floorKey: "mugen:2", floor: 2 }).then(receipt => receipt.duplicate), true);
    assert.deepEqual(player.history, [...beforeHistory, "a"]);
  } finally { await player.dispose(); }
});

test("title music preview uses natural track advance even with floor-only policy", async () => {
  const { player } = await createPlayer([track("a"), track("b", 1)], { enabled: true, trackAdvance: "floor-only" });
  try {
    player.syncHostFacts({ runEpoch: 0, committedFloorId: null, hostPhase: "musicUI" });
    await player.select("a");
    await player.onTrackEnded(player.handle);
    assert.equal(player.activeTrackId, "b");
  } finally { await player.dispose(); }
});

async function createPlayer(records, settings = {}, options = {}) {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks(records);
  await repository.saveSettings({ enabled: false, currentTrackId: records[0]?.id ?? null, ...settings });
  const backend = options.backend || new NavigationBackend();
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    objectUrl,
    random: options.random || (() => .73),
    ...(options.resolveTrackSource ? { resolveTrackSource: options.resolveTrackSource } : {})
  });
  await player.initialize();
  return { player, backend, repository };
}

test("PlaylistNavigator maintains a bounded 256-entry history and membership-unique shuffle bag", () => {
  const navigator = new PlaylistNavigator({ random: () => 0 });
  for (let index = 0; index < 300; index += 1) navigator.recordHistory(`track-${index}`);
  assert.equal(navigator.history.length, 256);
  assert.equal(navigator.history[0], "track-44");
  assert.equal(navigator.history.at(-1), "track-299");

  navigator.reconcileCandidates(["a", "b", "a"], { catalogRevision: 3, sourceHealthGeneration: 4 });
  assert.deepEqual(new Set(navigator.shuffleBag), new Set(["a", "b"]));
  assert.equal(navigator.shuffleBag.length, 2);
  navigator.select("a");
  assert.equal(navigator.shuffleBag.includes("a"), false);
});

test("manual selection updates shuffle candidates, refill avoids current track, and catalog edits prune removed ids", async () => {
  const { player } = await createPlayer([track("a"), track("b", 1), track("c", 2), track("d", 3)], { enabled: true, mode: "shuffle" });
  await player.select("a");
  assert.equal(player.activeTrackId, "a");
  await player.select("c");
  assert.equal(player.activeTrackId, "c");
  assert.equal(player.shuffleBag.includes("c"), false);

  const visited = [];
  for (let index = 0; index < 3; index += 1) {
    const current = player.settings.currentTrackId;
    await player.next();
    visited.push(player.settings.currentTrackId);
    assert.notEqual(player.settings.currentTrackId, current);
    assert.equal(player.shuffleBag.includes(player.settings.currentTrackId), false);
  }
  assert.equal(new Set(visited).size, 3, "a full eligible bag cycle does not repeat a candidate");

  const removedId = player.shuffleBag[0];
  if (removedId) {
    await player.removeTrack(removedId);
    assert.equal(player.shuffleBag.includes(removedId), false);
    assert.equal(player.history.includes(removedId), false);
  }
  const previousRevision = player.playlistNavigator.candidateRevision.catalogRevision;
  await player.moveTrack("a", 1);
  assert.equal(player.playlistNavigator.candidateRevision.catalogRevision, player.catalogRevision);
  assert.ok(player.catalogRevision >= previousRevision);
  await player.dispose();
});

test("sequential navigation uses the eligible order after reorder and skips a failed candidate", async () => {
  const { player } = await createPlayer([track("a"), track("b", 1), track("c", 2)], { enabled: true });
  assert.equal(await player.moveTrack("c", -1), true);
  assert.deepEqual(player.tracks.map(value => value.id), ["a", "c", "b"]);
  player.recoveryPlanner.recordFailure({
    trackId: "c",
    sourceRevision: player.trackById.get("c").sourceRevision,
    error: Object.assign(new Error("unsupported source"), { code: "music-track-error" }),
    now: player.monotonicNow()
  });
  player.reconcileNavigationCandidates();
  assert.equal(await player.next({ userInitiated: false }), true);
  assert.equal(player.settings.currentTrackId, "b", "a failed candidate is excluded by the shared planner policy");
  await player.dispose();
});

test("manual Next may force its explicit candidate through a root cooldown; automatic Next keeps shared eligibility", async () => {
  async function cooldownPlayer() {
    const records = [track("a"), track("b", 1), track("c", 2)];
    records[0].folderId = "root-a";
    records[1].folderId = "root-b";
    records[2].folderId = "root-c";
    const { player } = await createPlayer(records, { enabled: true });
    player.recoveryPlanner.recordFailure({
      rootId: "root-b",
      trackId: "b",
      sourceRevision: player.trackById.get("b").sourceRevision,
      error: Object.assign(new Error("root timed out"), { code: "NATIVE_TIMED_OUT" }),
      transport: "native-local-file",
      now: player.monotonicNow()
    });
    player.reconcileNavigationCandidates();
    return player;
  }

  const automatic = await cooldownPlayer();
  assert.equal(await automatic.next({ userInitiated: false }), true);
  assert.equal(automatic.settings.currentTrackId, "c");
  await automatic.dispose();

  const manual = await cooldownPlayer();
  assert.equal(await manual.next({ userInitiated: true }), true);
  assert.equal(manual.settings.currentTrackId, "b");
  await manual.dispose();
});

test("automatic Next has no playback side effects while OFF; manual selection stays available", async () => {
  let sourceAcquisitions = 0;
  const backend = new NavigationBackend();
  const { player } = await createPlayer(
    [track("a"), track("b", 1)],
    { enabled: false },
    {
      backend,
      resolveTrackSource: async value => {
        sourceAcquisitions += 1;
        return { url: `test://${value.id}`, needsRevoke: false };
      }
    }
  );

  const initialSelection = player.settings.currentTrackId;
  const initialHistory = [...player.history];
  const initialAcquisitions = sourceAcquisitions;
  const initialBackendPlays = backend.plays.length;
  assert.equal(await player.next({ userInitiated: false }), false);
  assert.equal(player.settings.currentTrackId, initialSelection);
  assert.deepEqual(player.history, initialHistory);
  assert.equal(sourceAcquisitions, initialAcquisitions);
  assert.equal(backend.plays.length, initialBackendPlays);
  assert.equal(player.handle, null);
  assert.equal(player.settings.enabled, false);

  assert.equal(await player.select("b", { userInitiated: true, modal: false }), true);
  assert.equal(player.settings.currentTrackId, "b");
  assert.deepEqual(player.history, ["a"]);
  assert.equal(player.settings.enabled, false);
  assert.equal(sourceAcquisitions, initialAcquisitions);
  assert.equal(backend.plays.length, initialBackendPlays);
  assert.equal(player.handle, null);
  await player.dispose();
});

test("switching between shuffle and sequential keeps mode semantics on the same eligible candidates", async () => {
  const { player } = await createPlayer([track("a"), track("b", 1), track("c", 2)], { enabled: true, mode: "shuffle" });
  await player.select("a");
  await player.updateSettings({ mode: "sequential" });
  assert.equal(await player.next(), true);
  assert.equal(player.settings.currentTrackId, "b");
  await player.updateSettings({ mode: "shuffle" });
  assert.equal(await player.next(), true);
  assert.notEqual(player.settings.currentTrackId, "b");
  assert.equal(player.playlistNavigator.candidateRevision.catalogRevision, player.catalogRevision);
  await player.dispose();
});

test("automatic next avoids the active owner while another eligible candidate exists", async () => {
  const backend = new NavigationBackend();
  const { player } = await createPlayer([track("a"), track("b", 1), track("c", 2)], { enabled: true }, { backend });
  await player.select("a");
  backend.deferNext = true;
  const pendingB = player.select("b");
  for (let index = 0; index < 1000 && backend.deferNext; index += 1) await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(backend.deferNext, false, "replacement source reached the deferred backend.play call");
  assert.equal(player.activeTrackId, "a");
  assert.equal(player.pendingPlayback?.trackId, "b");
  assert.equal(await player.next({ userInitiated: false }), true);
  assert.equal(player.settings.currentTrackId, "c");
  assert.equal(player.activeTrackId, "c");
  await pendingB;
  await player.dispose();
});

test("one-track end restarts the same track; two-track sequential and shuffle floor changes advance without active-track no-op", async () => {
  const one = await createPlayer([track("only")], { enabled: true, mode: "shuffle" });
  await one.player.select("only");
  const ended = one.player.handle;
  assert.equal(await one.player.onTrackEnded(ended), true);
  assert.equal(one.player.activeTrackId, "only");
  assert.equal(one.backend.plays.length, 2);
  await one.player.dispose();

  for (const mode of ["sequential", "shuffle"]) {
    const two = await createPlayer([track("a"), track("b", 1)], { enabled: true, mode, changeOnFloor: true });
    await two.player.select("a");
    assert.equal(await two.player.onFloorChanged("floor-1"), true);
    assert.equal(two.player.activeTrackId, "a");
    assert.equal(await two.player.onFloorChanged("floor-2"), true);
    assert.equal(two.player.activeTrackId, "b", `${mode} advances away from the active track on floor change`);
    assert.equal(await two.player.onFloorChanged("floor-3"), true);
    assert.equal(two.player.activeTrackId, "a", `${mode} refills/continues its eligible candidates`);
    await two.player.dispose();
  }
});

test("Runtime selection history trims to the latest 256 entries and previous stays inside the ring", async () => {
  const records = Array.from({ length: 300 }, (_, index) => track(`track-${index}`, index));
  const { player } = await createPlayer(records);
  for (let index = 1; index < records.length; index += 1) await player.select(`track-${index}`);
  assert.equal(player.history.length, 256);
  assert.equal(player.history[0], "track-43");
  assert.equal(player.history.at(-1), "track-298");
  assert.equal(await player.previous(), true);
  assert.equal(player.settings.currentTrackId, "track-298");
  assert.equal(player.history.length, 255);
  await player.dispose();
});

test("105 eligible tracks complete two full Shuffle cycles, while recovery remains bounded", async () => {
  const count = 105;
  const records = Array.from({ length: count }, (_, index) => track(String(index), index));
  let seed = 101;
  const { player } = await createPlayer(records, { mode: "shuffle" }, {
    random: () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32)
  });
  try {
    const first = [player.settings.currentTrackId];
    for (let index = 1; index < count; index++) {
      await player.next();
      first.push(player.settings.currentTrackId);
    }
    assert.equal(new Set(first).size, count);
    const second = [];
    for (let index = 0; index < count; index++) {
      await player.next();
      second.push(player.settings.currentTrackId);
    }
    assert.equal(new Set(second).size, count);
    assert.notEqual(first.at(-1), second[0]);
    assert.equal(player.settings.enabled, false);
    assert.equal(player.planRecovery().candidateIds.length, 8);
  } finally { await player.dispose(); }
});

test("floor reservations see all 105 tracks, reserve silently, discard freely and commit once", async () => {
  const records = Array.from({ length: 105 }, (_, index) => track(String(index), index));
  const { player } = await createPlayer(records, { mode: "shuffle", enabled: true, changeOnFloor: true });
  try {
    const floor = { runEpoch: 1, transitionId: 2 };
    player.syncHostFacts({ ...floor, hostPhase: "transition" });
    const before = [...player.shuffleBag];
    const proposed = player.reserveFloorNavigation(floor);
    const preview = player.floorNavigationReservations.get(proposed.id).preview;
    assert.equal(preview.candidateIds.length, 104, "every other eligible track can be chosen");
    assert.deepEqual(player.history, []);
    assert.deepEqual(player.shuffleBag, before);
    assert.equal(player.discardFloorNavigationReservation(proposed.id), true);
    assert.deepEqual(player.shuffleBag, before);
    const reserved = player.reserveFloorNavigation(floor);
    const opts = { ...floor, floorKey: "test:2", committedFloorId: 2 };
    player.commitFloorNavigationReservation(reserved.id, opts);
    assert.equal(player.settings.currentTrackId, reserved.candidateId);
    assert.deepEqual(player.history, ["0"]);
    assert.equal(player.commitFloorNavigationReservation(reserved.id, opts).outcome, "CANCELLED");
    assert.deepEqual(player.history, ["0"]);
  } finally { await player.dispose(); }
});

test("one input edge commits once, three rapid distinct edges commit in order, stale audio cannot advance again", async () => {
  const records = ["a", "b", "c"].map(track);
  const { player } = await createPlayer(records, { enabled: true });
  try {
    await player.select("a");
    const oldHandle = player.handle;
    const initialRevision = player.userSelectionRevision;
    const firstEdge = {};
    const first = player.next({ operationId: firstEdge });
    assert.equal(await player.next({ operationId: firstEdge }), false);
    assert.equal(player.settings.currentTrackId, "b");
    const second = player.next({ operationId: {} });
    const third = player.next({ operationId: {} });
    assert.equal(player.settings.currentTrackId, "a");
    assert.deepEqual(player.history, ["a", "b", "c"]);
    assert.equal(player.userSelectionRevision, initialRevision + 3);
    await Promise.all([first, second, third]);
    assert.equal(player.activeTrackId, "a");
    assert.equal(player.handle, oldHandle, "returning to the active track cancels pending replacements");
    await player.next({ operationId: {} });
    assert.equal(await player.onTrackEnded(oldHandle), false);
    assert.equal(await player.onTrackError(oldHandle), false);
    assert.equal(player.activeTrackId, "b");
  } finally { await player.dispose(); }
});

test("Shuffle retains consumed membership across reordering, temporary loss and restoration", () => {
  const navigator = new PlaylistNavigator({ random: () => .2 });
  const ids = ["a", "b", "c", "d"];
  navigator.reconcileCandidates(ids, { selectedTrackId: "a" });
  const preview = navigator.previewNext(ids, { selectedTrackId: "a", mode: "shuffle" });
  assert.equal(navigator.commitPreview(preview, { fromTrackId: "a" }), true);
  assert.equal(navigator.commitPreview(preview, { fromTrackId: "a" }), false);
  navigator.reconcileCandidates(ids.filter(id => id !== preview.candidateId), { selectedTrackId: preview.candidateId });
  navigator.reconcileCandidates(["e", ...[...ids].reverse()], { selectedTrackId: preview.candidateId });
  assert.deepEqual(new Set(navigator.shuffleBag), new Set(["e", ...ids.filter(id => id !== "a" && id !== preview.candidateId)]));
  assert.deepEqual(navigator.history, ["a"]);
});

test("permission loss between floor reservation and commit cannot consume the candidate", async () => {
  const records = ["a", "b", "c"].map(track);
  records[1].folderId = "linked";
  const { player } = await createPlayer(records, { enabled: true, changeOnFloor: true });
  try {
    const floor = { runEpoch: 1, transitionId: 2 };
    player.syncHostFacts({ ...floor, hostPhase: "transition" });
    const proposed = player.reserveFloorNavigation(floor);
    assert.equal(proposed.candidateId, "b");
    player.recoveryPlanner.recordFailure({
      rootId: "linked", trackId: "b", error: { code: "music-permission-denied" }
    });
    const result = player.commitFloorNavigationReservation(proposed.id, { ...floor, floorKey: "test:2", committedFloorId: 2 });
    assert.equal(result.reason, "candidate-unavailable");
    assert.equal(player.settings.currentTrackId, "a");
    assert.deepEqual(player.history, []);
  } finally { await player.dispose(); }
});
