import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { createMusicHostAdapter } from "../src/audio3/music-host-adapter.js";
import { MemoryMusicLibraryRepository } from "../src/audio3/music-library.js";
import { MusicPlayerRuntime } from "../src/audio3/music-player.js";

const mainSource = await readFile(new URL("../src/main.js", import.meta.url), "utf8");
const rustStreamSource = await readFile(new URL("../src-tauri/src/music_stream.rs", import.meta.url), "utf8");
const musicPlayerSource = await readFile(new URL("../src/audio3/music-player.js", import.meta.url), "utf8");

test("non-persistent pagehide cancels the background duration owner before disposal", () => {
  const start = mainSource.indexOf('window.addEventListener("pagehide"');
  const end = mainSource.indexOf('window.addEventListener("blur"', start);
  assert.ok(start >= 0, "pagehide listener must exist");
  assert.ok(end > start, "pagehide listener boundary must be readable");
  const pagehide = mainSource.slice(start, end);
  const cancelAt = pagehide.indexOf("cancelBackgroundDurationFill()");
  const disposeAt = pagehide.indexOf("musicPlayer.dispose()");
  assert.ok(cancelAt >= 0, "pagehide must cancel the background duration owner");
  assert.ok(disposeAt > cancelAt, "background cancellation must precede player disposal");
  assert.match(mainSource, /musicBackgroundFillPromise/);
  assert.match(mainSource, /musicBackgroundFillOwners/);
  assert.match(mainSource, /trackMusicBackgroundFill\(scheduled\)/);
});

test("playback cancellation preserves and resumes pending duration fill", () => {
  assert.match(mainSource, /onPlaybackStart = \(\) => cancelBackgroundDurationFill\(\{ preserveRequest: true \}\)/);
  assert.match(mainSource, /musicPlayer\.onPlaybackIdle = \(\) => resumeBackgroundDurationFillIfIdle\(\)/);
  assert.match(mainSource, /function resumeBackgroundDurationFillIfIdle\(\)/);
  assert.match(mainSource, /musicPlayer\.backgroundPlaybackPriorityActive\(\)/);
  assert.match(mainSource, /if \(!preserveRequest\) musicBackgroundFillRequest = null/);
});

test("path identity admission is scoped and shutdown-owned before native probing", () => {
  const start = rustStreamSource.indexOf("pub fn get_music_file_identity_by_path");
  const end = rustStreamSource.indexOf("\n}\n\n#[cfg", start);
  assert.ok(start >= 0, "path identity command must exist");
  assert.ok(end > start, "path identity command boundary must be readable");
  const command = rustStreamSource.slice(start, end);
  const scopeAdmission = command.indexOf("ensure_user_allowed_path(&app, raw");
  const operationRegistration = command.indexOf("acquire_operation()");
  const identityProbe = command.indexOf("read_music_file_identity_by_path(raw");
  const canonicalScopeCheck = command.indexOf("ensure_user_allowed_path(&app, path");
  assert.ok(scopeAdmission >= 0, "raw path scope admission must exist");
  assert.ok(operationRegistration > scopeAdmission, "identity operation must be registered after scope admission");
  assert.ok(identityProbe > operationRegistration, "native identity probe must be owned by the registered operation");
  assert.ok(canonicalScopeCheck > identityProbe, "canonical scope must be rechecked after materialization");
});

test("HS-04 through HS-07 floor proposals commit once, abort stale work, and preserve same-floor selection", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([
    { id: "track-a", name: "A", relativePath: "A.mp3", size: 4, duration: 30, order: 0 },
    { id: "track-b", name: "B", relativePath: "B.mp3", size: 4, duration: 30, order: 1 }
  ]);
  repository.settings = { enabled: true, currentTrackId: "track-a", changeOnFloor: true };
  const backend = {
    plays: [], stops: [],
    async play(url) {
      const handle = { url, ended: false, element: { paused: false, pause() { this.paused = true; }, async play() { this.paused = false; } } };
      this.plays.push(handle);
      return handle;
    },
    async stop(handle) { handle.ended = true; this.stops.push(handle); },
    onEnded() {}, onMediaPause() {}, setBusGain() {}, configureUserMusicEffects() {},
    setTrackNormalizationGain() {}, deEsserReduction() { return 0; }
  };
  const runtime = new MusicPlayerRuntime({
    backend,
    repository,
    resolveTrackSource: async track => ({ url: `memory:${track.id}`, needsRevoke: false })
  });
  await runtime.initialize();
  const adapter = createMusicHostAdapter({ runtime });
  const runEpoch = adapter.beginRun();
  await adapter.floorCommitted("floor:1", { runEpoch, floor: 1 });
  const before = {
    selected: runtime.settings.currentTrackId,
    history: [...runtime.history],
    shuffle: [...runtime.shuffleBag],
    lastFloorKey: runtime.lastFloorKey,
    committedFloorId: adapter.snapshot().committedFloorId,
    plays: backend.plays.length
  };

  const proposal = adapter.proposeFloorTransition({ floorKey: "floor:2", floor: 2 });
  assert.equal(runtime.settings.currentTrackId, before.selected);
  assert.deepEqual(runtime.history, before.history);
  assert.deepEqual(runtime.shuffleBag, before.shuffle);
  assert.equal(runtime.lastFloorKey, before.lastFloorKey);
  assert.equal(adapter.snapshot().committedFloorId, before.committedFloorId);
  assert.equal(backend.plays.length, before.plays);
  const prefetch = adapter.prefetchFloorTransition(proposal.transitionId, {
    floorKey: "floor:2", floor: 2
  });
  assert.equal(prefetch.outcome, "PREFETCHING");
  assert.equal(runtime.pendingPlayback, null, "Phase A starts no playback attempt");
  assert.equal(backend.plays.length, before.plays, "candidate output waits for the generation commit");
  assert.equal(adapter.bindFloorGeneration(proposal.transitionId, 22), true);
  const commit = await adapter.commitFloorTransition(proposal.transitionId, {
    floorKey: "floor:2", floor: 2, generationRequestId: 22
  });
  assert.equal(commit.outcome, "WAITING");
  const candidatePlayback = runtime.pendingPlayback?.promise;
  if (candidatePlayback) await candidatePlayback;
  assert.equal(runtime.settings.currentTrackId, "track-b");
  assert.deepEqual(runtime.history, ["track-a"]);
  assert.equal(adapter.snapshot().committedFloorId, before.committedFloorId + 1);
  assert.equal(backend.plays.length, before.plays + 1);
  assert.equal((await adapter.commitFloorTransition(proposal.transitionId, { floorKey: "floor:2", floor: 2 })).duplicate, true);
  assert.equal(backend.plays.length, before.plays + 1);

  const committedFloorId = adapter.snapshot().committedFloorId;
  const stale = adapter.proposeFloorTransition({ floorKey: "floor:3", floor: 3 });
  adapter.bindFloorGeneration(stale.transitionId, 23);
  assert.equal(adapter.abortFloorTransition(stale.transitionId, "stale-render"), true);
  assert.equal((await adapter.commitFloorTransition(stale.transitionId, {
    floorKey: "floor:3", floor: 3, generationRequestId: 23
  })).outcome, "CANCELLED");
  assert.equal(adapter.snapshot().committedFloorId, committedFloorId);
  assert.equal(adapter.snapshot().committedFloorKey, "floor:2");
  assert.equal(runtime.settings.currentTrackId, "track-b");

  // Game death regeneration retires the current handle without a user StopAll.
  await runtime.stopActive(runtime.handle, { reason: "death-regeneration" });
  const next = runtime.next.bind(runtime);
  let nextCalls = 0;
  runtime.next = (...args) => { nextCalls += 1; return next(...args); };
  await adapter.sameFloorRegenerated({ floorKey: "floor:2", floor: 2 });
  assert.equal(adapter.snapshot().committedFloorId, committedFloorId);
  assert.equal(runtime.settings.currentTrackId, "track-b");
  assert.equal(runtime.lastFloorKey, "floor:2");
  assert.equal(nextCalls, 0);

  await runtime.updateSettings({ trackAdvance: "track-end" });
  await runtime.stopActive(runtime.handle, { reason: "same-track-handoff" });
  const unchanged = adapter.proposeFloorTransition({ floorKey: "floor:3", floor: 3 });
  assert.equal(adapter.prefetchFloorTransition(unchanged.transitionId, { floorKey: "floor:3", floor: 3 }).outcome, "PREFETCHING");
  assert.equal(adapter.bindFloorGeneration(unchanged.transitionId, 24), true);
  assert.equal((await adapter.commitFloorTransition(unchanged.transitionId, {
    floorKey: "floor:3", floor: 3, generationRequestId: 24
  })).outcome, "WAITING");
  const unchangedPlayback = runtime.pendingPlayback?.promise;
  if (unchangedPlayback) await unchangedPlayback;
  assert.equal(runtime.settings.currentTrackId, "track-b");
  assert.equal(nextCalls, 0);
  assert.equal(backend.plays.length, before.plays + 3);
  await runtime.dispose();
});

test("playback identity is requested only for fresh cached Normalization", () => {
  const sourceStart = mainSource.indexOf("async function resolveTauriMusicStreamSource");
  const sourceEnd = mainSource.indexOf("async function resolveLinkedTrackSource", sourceStart);
  const source = mainSource.slice(sourceStart, sourceEnd);
  assert.match(source, /if \(requireIdentity\)/);
  assert.match(source, /sourceIdentityVerified: Boolean\(sourceIdentity\)/);
  assert.match(musicPlayerSource, /requireSourceIdentity: pending\.requiresFreshNormalizationIdentity/);
  assert.match(musicPlayerSource, /sourceIdentityVerified/);
});

test("asset fallback preserves a lazy identity verifier for a late Normalization toggle", () => {
  const start = mainSource.indexOf("async function attachTauriAssetFallbackIdentity");
  const end = mainSource.indexOf("function disposeTauriMusicStreamInfoOwner", start);
  assert.ok(start >= 0 && end > start, "asset fallback identity helper must exist");
  const helper = mainSource.slice(start, end);
  const lazyBranch = helper.indexOf("if (!requireIdentity)");
  assert.ok(lazyBranch >= 0, "normal playback must retain a lazy identity branch");
  const lazySource = helper.slice(lazyBranch);
  assert.match(lazySource, /sourceIdentityAttempted: false/);
  assert.match(lazySource, /refreshSourceIdentity/);
});
