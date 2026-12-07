import assert from "node:assert/strict";
import test from "node:test";
import { LOUDNESS_ANALYSIS_ALGORITHM, LOUDNESS_ANALYSIS_VERSION } from "../src/audio3/loudness-analyzer.js";
import { createMusicHostAdapter } from "../src/audio3/music-host-adapter.js";
import { MemoryMusicLibraryRepository } from "../src/audio3/music-library.js";
import { MusicPlayerRuntime } from "../src/audio3/music-player.js";
import { settleDurableExplorationMusic } from "../src/exploration-music-wait.js";

function deferred() {
  let resolve;
  const promise = new Promise(r => { resolve = r; });
  return { promise, resolve };
}

async function waitFor(predicate, label) {
  for (let step = 0; step < 100; step++) {
    if (predicate()) return;
    await new Promise(resolve => setImmediate(resolve));
  }
  assert.ok(predicate(), label);
}

const originalIdentity = { known: true, size: 4, lastModified: 11, kind: "native-file" };
const currentIdentity = { known: true, size: 9, lastModified: 12, kind: "native-file" };

async function fixture(t, { identity = currentIdentity, normalization = true, beforeFloorCommit = null, holdReceipt = false } = {}) {
  const repository = new MemoryMusicLibraryRepository();
  const target = "track-8eacf9c67748fc8c";
  const previous = "track-deb0dba2166d07e0";
  await repository.addTracks([
    { id: previous, name: "previous", relativePath: "previous.mp3", order: 0 },
    {
      id: target, name: "target", relativePath: "target.mp3", order: 1, sourceIdentity: originalIdentity,
      loudnessAnalysis: {
        version: LOUDNESS_ANALYSIS_VERSION, algorithm: LOUDNESS_ANALYSIS_ALGORITHM,
        trackId: target, status: "DONE", integratedLufs: -24, truePeakDbtp: -12,
        sourceIdentity: originalIdentity, sourceSize: 4, sourceLastModified: 11
      }
    }
  ]);
  await repository.saveSettings({ enabled: true, currentTrackId: previous, changeOnFloor: true, normalization: { enabled: normalization } });
  const persistStarted = deferred();
  const allowPersist = deferred();
  const durable = deferred();
  const returnReceipt = deferred();
  const allowPlay = deferred();
  const update = repository.updateTracks.bind(repository);
  repository.updateTracks = async (patches, options) => {
    if (patches.some(patch => patch.id === target && patch.sourceIdentity)) {
      persistStarted.resolve();
      await allowPersist.promise;
      const receipt = await update(patches, options);
      durable.resolve();
      if (holdReceipt) await returnReceipt.promise;
      return receipt;
    }
    return update(patches, options);
  };
  const rows = [];
  const calls = [];
  const runtime = new MusicPlayerRuntime({
    backend: {
      async play(url, options) {
        calls.push({ url, gainDb: options.trackNormalizationGainDb });
        if (url.endsWith(target)) await allowPlay.promise;
        return { url, element: { paused: false, pause() { this.paused = true; } } };
      },
      async stop(handle) { handle.ended = true; },
      setBusGain() {}, onEnded() {}, configureUserMusicEffects() {},
      setTrackNormalizationGain() {}, onMediaPause() {}
    },
    repository,
    playbackDiagnostics: row => rows.push(row),
    resolveTrackSource: async track => ({
      url: `http://asset.localhost/${track.id}`,
      transport: "asset-protocol",
      refreshSourceIdentity: async () => {
        if (identity instanceof Error) throw identity;
        return track.id === target ? identity : originalIdentity;
      }
    })
  });
  t.after(async () => { allowPersist.resolve(); returnReceipt.resolve(); allowPlay.resolve(); await runtime.dispose(); });
  await runtime.initialize();
  const adapter = createMusicHostAdapter({ runtime });
  adapter.beginRun();
  await adapter.floorCommitted("challenge:A:1:2:2", { floor: 2 });
  await waitFor(() => runtime.playing, "prior floor playback");
  const floorKey = "challenge:A:1:3:3";
  const proposal = adapter.proposeFloorTransition({ floorKey, floor: 3, source: "challenge", intent: "next-floor" });
  adapter.prefetchFloorTransition(proposal.transitionId, { floorKey, floor: 3 });
  await beforeFloorCommit?.({ runtime, proposal, update, target, rows });
  const commit = await adapter.floorCommitted(floorKey, { floor: 3, transitionId: proposal.transitionId, deferPlaying: true });
  if (!beforeFloorCommit) {
    assert.equal(commit.outcome, "WAITING");
    await waitFor(() => calls.some(call => call.url.endsWith(target)), "candidate entered backend.play");
  }
  return { runtime, adapter, repository, commit, proposal, rows, calls, target, previous, floorKey, allowPersist, allowPlay, persistStarted, durable, returnReceipt, update };
}

for (const [label, options] of [
  ["same candidate's fresh native metadata", {}],
  ["failed optional native stat", { identity: new Error("UNC stat unavailable") }]
]) {
  test(`W11-03/09: ${label} does not revoke the floor's own in-flight playback`, async t => {
    const { runtime, proposal, rows, calls, target, allowPersist, allowPlay, persistStarted } = await fixture(t, options);
    const pending = runtime.pendingPlayback;
    await persistStarted.promise;
    allowPersist.resolve();
    await waitFor(() => runtime.trackById.get(target).sourceRevision === 1, "catalog identity change published while backend.play is held");
    allowPlay.resolve();
    assert.equal(await pending.promise, true, JSON.stringify(rows.map(({ stage, reason }) => ({ stage, reason }))));
    assert.equal(runtime.activeTrackId, target);
    assert.equal(calls.at(-1).gainDb, 0, "the old analysis must not supply gain for changed or unverified identity");
    assert.ok(rows.some(row => row.stage === "media-start" && row.requestId === pending.id));
    assert.ok(rows.some(row => row.stage === "commit" && row.requestId === pending.id));
    assert.equal(runtime.finishFloorNavigationReservation(proposal.navigationReservationId, { useSelection: true }), true);
    assert.equal(runtime.settings.currentTrackId, target);
  });
}

for (const newerUnrelatedRecord of [false, true]) {
 test(`W11-03: a ${newerUnrelatedRecord ? "newer" : "same-revision"} catalog refresh before the successful CAS receipt does not revoke its owner`, async t => {
  const { runtime, adapter, proposal, rows, target, previous, update, floorKey, allowPersist, allowPlay, durable, returnReceipt } = await fixture(t, { holdReceipt: true });
  const pending = runtime.pendingPlayback;
  allowPersist.resolve();
  await durable.promise;
  if (newerUnrelatedRecord) await update([{ id: previous, duration: 123 }]);
  await runtime.refreshCatalogFromRepository();
  assert.equal(runtime.trackById.get(target).sourceRevision, 1);
  allowPlay.resolve();
  await waitFor(() => rows.some(row => row.stage === "media-start" && row.requestId === pending.id), "backend completed before the CAS receipt");
  const owner = { floorKey, transitionId: proposal.transitionId, reservationId: proposal.navigationReservationId };
  assert.equal(adapter.floorPlaybackReadiness(owner).outcome, "WAITING");
  returnReceipt.resolve();
  assert.equal(await pending.promise, true);
  assert.equal(runtime.activeSourceLease.sourceRevision, 1);
  assert.equal(adapter.finishFloorPlayback(owner), true);
  if (newerUnrelatedRecord) assert.equal(runtime.trackById.get(previous).duration, 123);
 });
}

test("W11-03: late own metadata publication preserves readiness of the committed handle", async t => {
  const { runtime, adapter, proposal, rows, target, floorKey, allowPersist, allowPlay, persistStarted } = await fixture(t);
  await persistStarted.promise;
  const pending = runtime.pendingPlayback;
  allowPlay.resolve();
  assert.equal(await pending.promise, true);
  const handle = runtime.handle;
  const owner = { floorKey, transitionId: proposal.transitionId, reservationId: proposal.navigationReservationId };
  assert.equal(adapter.floorPlaybackReadiness(owner).ready, true);
  allowPersist.resolve();
  await waitFor(() => runtime.trackById.get(target).sourceRevision === 1, "late metadata was published");
  assert.equal(runtime.handle, handle);
  assert.equal(runtime.activeSourceLease.sourceRevision, 1);
  assert.equal(adapter.floorPlaybackReadiness(owner).ready, true);
  assert.equal(adapter.finishFloorPlayback(owner), true);
  assert.equal(rows.filter(row => row.stage === "commit" && row.requestId === pending.id).length, 1);
});

test("W11-03: the durable save finalizer waits for the committed handle's own metadata receipt", async t => {
  const { runtime, adapter, proposal, target, floorKey, allowPersist, allowPlay, durable, returnReceipt } = await fixture(t, { holdReceipt: true });
  const pending = runtime.pendingPlayback;
  allowPlay.resolve();
  assert.equal(await pending.promise, true);
  const owner = { floorKey, transitionId: proposal.transitionId, reservationId: proposal.navigationReservationId };
  assert.equal(adapter.floorPlaybackReadiness(owner).ready, true);
  allowPersist.resolve();
  await durable.promise;
  await runtime.refreshCatalogFromRepository();
  const finish = settleDurableExplorationMusic({ adapter, owner, expectedFloorKey: floorKey, mode: "challenge" });
  assert.ok(adapter.snapshot().deferredFloor, "do not bypass or release during reconciliation");
  returnReceipt.resolve();
  assert.equal((await finish).outcome, "COMMITTED");
  assert.equal(runtime.activeTrackId, target);
  assert.equal(adapter.snapshot().deferredFloor, null);
});

test("W11-04/05: external same-candidate cache invalidation fences the old handle, then explicit retry uses a fresh attempt", async t => {
  const { runtime, repository, proposal, rows, calls, target, allowPlay, update } = await fixture(t, { normalization: false });
  const pending = runtime.pendingPlayback;
  await update([{ id: target, cacheEpoch: 1, deleteFields: ["loudnessAnalysis"] }]);
  await runtime.refreshCatalogFromRepository();
  allowPlay.resolve();
  assert.equal(await pending.promise, false, "must not publish the handle across an unrelated catalog invalidation");
  assert.ok(rows.some(row => row.stage === "media-start" && row.requestId === pending.id));
  assert.ok(!rows.some(row => row.stage === "commit" && row.requestId === pending.id));
  const owner = { reservationId: proposal.navigationReservationId, transitionId: proposal.transitionId };
  let nested;
  const first = runtime.retryFloorPlayback({ ...owner, gesture: true, unlock() {
    nested = runtime.retryFloorPlayback(owner);
  } });
  assert.ok(nested, "gesture unlock executes synchronously");
  const [retry, joined] = await Promise.all([first, nested]);
  assert.equal(retry.outcome, "STARTED", retry.reason);
  assert.equal(joined.joined, true);
  assert.equal(joined.attemptId, retry.attemptId);
  assert.notEqual(retry.attemptId, pending.id);
  assert.ok(retry.deadlineAt > pending.deadlineAt);
  await waitFor(() => runtime.activeTrackId === target && runtime.playing, "new attempt commits");
  assert.equal(calls.filter(call => call.url.endsWith(target)).length, 2);
  assert.equal(runtime.finishFloorNavigationReservation(proposal.navigationReservationId, { useSelection: true }), true);
  assert.equal((await repository.listTracks()).find(track => track.id === target).cacheEpoch, 1);
});

test("W11-04: cache invalidation after media commit does not turn the live floor into a bypass-only trap", async t => {
  const { runtime, adapter, proposal, target, floorKey, allowPlay, update } = await fixture(t, { normalization: false });
  const pending = runtime.pendingPlayback;
  allowPlay.resolve();
  assert.equal(await pending.promise, true);
  const staleHandle = runtime.handle;
  const owner = { floorKey, transitionId: proposal.transitionId, reservationId: proposal.navigationReservationId };
  assert.equal(adapter.floorPlaybackReadiness(owner).ready, true);
  await update([{ id: target, cacheEpoch: 1, deleteFields: ["loudnessAnalysis"] }]);
  await runtime.refreshCatalogFromRepository();
  assert.equal(adapter.floorPlaybackReadiness(owner).reason, "candidate-revision-changed");
  assert.equal(adapter.finishFloorPlayback(owner), false);
  const retry = await adapter.retryFloorPlayback();
  assert.equal(retry.accepted, true, retry.reason);
  await waitFor(() => adapter.floorPlaybackReadiness(owner).ready, "new source is ready in the original world");
  assert.notEqual(runtime.handle, staleHandle);
  assert.equal(adapter.finishFloorPlayback(owner), true);
});

test("W11-04: cache invalidation between Phase A and Phase C preserves only the current floor's retry intent", async t => {
  const { runtime, adapter, commit, proposal, target, floorKey, allowPlay, calls } = await fixture(t, {
    normalization: false,
    async beforeFloorCommit({ runtime, proposal, update, target }) {
      await runtime.floorNavigationPrefetch(proposal.navigationReservationId).task;
      await update([{ id: target, cacheEpoch: 1, deleteFields: ["loudnessAnalysis"] }]);
      await runtime.refreshCatalogFromRepository();
    }
  });
  assert.equal(commit.reason, "candidate-revision-changed");
  assert.equal(calls.filter(call => call.url.endsWith(target)).length, 0, "stale prefetched source was not played");
  const retry = await adapter.retryFloorPlayback();
  assert.equal(retry.accepted, true, retry.reason);
  allowPlay.resolve();
  const owner = { floorKey, transitionId: proposal.transitionId, reservationId: proposal.navigationReservationId };
  await waitFor(() => adapter.floorPlaybackReadiness(owner).ready, "replacement source is ready on the generated floor");
  assert.equal(adapter.finishFloorPlayback(owner), true);
});
