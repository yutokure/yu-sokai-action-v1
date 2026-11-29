import test from "node:test";
import assert from "node:assert/strict";
import { MemoryMusicLibraryRepository } from "../src/audio3/music-library.js";
import { MusicPlayerRuntime } from "../src/audio3/music-player.js";
import { analyzeChannelsForTest } from "../src/audio3/loudness-analyzer.js";
import { createMusicAnalysisWork } from "../src/audio3/music-analysis-work.js";
import { analyzeInLoudnessWorker } from "../src/audio3/music-loudness-worker-client.js";
import { musicAnalysisProgressView } from "../src/audio3/music-player-view.js";

function deferred() {
  let resolve;
  const promise = new Promise(complete => { resolve = complete; });
  return { promise, resolve };
}

async function observe(predicate) {
  for (let attempt = 0; attempt < 500; attempt++) {
    if (predicate()) return;
    await new Promise(resolve => setTimeout(resolve, 2));
  }
  assert.fail("The expected analysis state was not reached");
}

function virtualClock() {
  let now = 0;
  let lastId = 0;
  const timers = new Map();
  return {
    now: () => now,
    setTimeout(callback, ms) { timers.set(++lastId, { callback, at: now + ms }); return lastId; },
    clearTimeout(id) { timers.delete(id); },
    advance(ms) {
      now += ms;
      for (const [id, timer] of timers) {
        if (timer.at <= now) { timers.delete(id); timer.callback(); }
      }
    }
  };
}

async function createRuntime(options = {}) {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks(["one", "two"].map((id, order) => ({ id, name: id, blob: new Blob([id]), size: id.length, order })));
  const player = new MusicPlayerRuntime({ repository, backend: {}, ...options });
  await player.initialize();
  return { player, repository };
}

test("worker transfers PCM, reports frames from both calculation stages, and exactly matches the v2 algorithm", async () => {
  const tone = Float32Array.from({ length: 32000 }, (_, frame) => .2 * Math.sin(frame * Math.PI / 3));
  const expected = await analyzeChannelsForTest([tone], 48000, { yieldWork: false });
  const progress = [];
  const actual = await analyzeInLoudnessWorker({ sampleRate: 48000, numberOfChannels: 1, getChannelData: () => tone }, {
    onProgress: event => progress.push(event)
  });
  assert.equal(tone.buffer.byteLength, 0);
  assert.deepEqual(actual, expected);
  for (const phase of ["k-weighting", "true-peak"]) {
    const frames = progress.filter(item => item.phase === phase);
    assert.ok(frames.length >= 2);
    assert.equal(frames.at(-1).processedFrames, 32000);
    assert.equal(frames.at(-1).totalFrames, 32000);
  }
});

test("peak analysis can run past 15 seconds with forward progress and times out when frames stall", () => {
  const clock = virtualClock();
  const controller = new AbortController();
  const snapshot = createMusicAnalysisWork(controller, { ...clock, setTimer: clock.setTimeout, clearTimer: clock.clearTimeout }, () => {});
  try {
    assert.equal(musicAnalysisProgressView(null).detailText, "");
    snapshot.report({ phase: "true-peak", processedFrames: 0, totalFrames: 44100000 });
    for (let step = 1; step <= 3; step++) {
      clock.advance(10000);
      snapshot.report({ phase: "true-peak", processedFrames: step * 441000, totalFrames: 44100000 });
      assert.equal(controller.signal.aborted, false);
    }
    assert.match(musicAnalysisProgressView({ status: "running", activeWork: snapshot.snapshot() }).detailText, /ピーク計算 3%　30\.0秒/);
    clock.advance(15000);
    assert.equal(controller.signal.reason.code, "analysis-deadline");
  } finally { snapshot.close(); }
});

test("bulk analysis starts after physical playback cleanup and preserves the stop intent", async () => {
  const drain = deferred();
  const backend = {
    play: async () => ({ ended: false, element: { paused: false, pause() { this.paused = true; }, async play() { this.paused = false; } } }),
    stop: () => drain.promise
  };
  const { player } = await createRuntime({ backend });
  const analyzed = [];
  player.analyzeTrackNow = async track => { analyzed.push(track.id); };
  try {
    await player.enable(true);
    assert.equal(player.playing, true);
    const request = player.analyzeAllTracks();
    assert.equal(player.handle, null);
    assert.equal(request.status, "waiting");
    assert.equal(request.total, 2);
    assert.equal(request.queued, 2);
    assert.equal(request.waitingReason, "playback-cleanup");
    assert.deepEqual(analyzed, []);
    drain.resolve();
    await observe(() => player.analysisSnapshot().status === "success");
    assert.deepEqual(analyzed, ["one", "two"]);
    assert.equal(player.handle, null);
    assert.equal(player.stopLatch, true);
    assert.equal(player.settings.enabled, true);
  } finally { drain.resolve(); await player.dispose(); }
});

test("foreground selection waits for the post-analysis native identity refresh to release its lease", async () => {
  const refresh = deferred();
  const requests = [];
  let refreshSignal;
  const backend = {
    play: async () => ({ ended: false, element: { paused: false, pause() { this.paused = true; }, async play() { this.paused = false; } } }),
    stop: async handle => { handle.ended = true; },
    decodeAudioSource: async () => ({ sampleRate: 48000, numberOfChannels: 1, getChannelData: () => new Float32Array(64) })
  };
  const { player, repository } = await createRuntime({
    backend,
    resolveTrackSource: async track => {
      requests.push(track.id);
      return {
        url: `asset://${track.id}`,
        transport: "asset-protocol",
        sourceIdentity: null,
        ...(track.id === "one" ? { refreshSourceIdentity: signal => { refreshSignal = signal; return refresh.promise; } } : {})
      };
    },
    resolveTrackAnalysisSource: async track => ({ file: track.blob })
  });
  try {
    await player.updateSettings({ normalization: { enabled: true } });
    assert.equal(await player.enable(true), true);
    await observe(() => Boolean(refreshSignal));
    const analyzed = (await repository.listTracks())[0];
    assert.equal(analyzed.loudnessAnalysis.status, "DONE");
    const selection = player.select("two", { modal: false });
    await observe(() => refreshSignal.aborted);
    await new Promise(resolve => setImmediate(resolve));
    assert.deepEqual(requests, ["one"], "foreground resolver must wait for the physical native refresh");
    assert.equal(player.backgroundIoSnapshot().active.find(lease => lease.trackId === "one")?.aborted, true);
    refresh.resolve({ known: true, size: 3, lastModified: 7, kind: "native-file" });
    assert.equal(await selection, true);
    assert.deepEqual(requests, ["one", "two"]);
    assert.equal(player.activeTrackId, "two");
    assert.deepEqual((await repository.listTracks())[0].loudnessAnalysis, analyzed.loudnessAnalysis);
  } finally { refresh.resolve(null); await player.dispose(); }
});

test("a newer native identity discovered after analysis leaves the new source eligible for Analyze Missing", async () => {
  let lastModified = 21;
  const identityFor = (track, time = lastModified) => ({ known: true, size: track.blob.size, lastModified: time, kind: "native-file" });
  const backend = {
    play: async () => ({ ended: false, element: { paused: false, pause() { this.paused = true; }, async play() { this.paused = false; } } }),
    stop: async handle => { handle.ended = true; },
    decodeAudioSource: async () => ({ sampleRate: 48000, numberOfChannels: 1, getChannelData: () => new Float32Array(64) })
  };
  const { player, repository } = await createRuntime({
    backend,
    resolveTrackSource: async track => ({
      url: `asset://${track.id}`,
      transport: "asset-protocol",
      sourceIdentity: null,
      refreshSourceIdentity() {
        lastModified = 22;
        return identityFor(track);
      }
    }),
    resolveTrackAnalysisSource: async track => ({ file: track.blob, sourceIdentity: identityFor(track), sourceIdentityVerified: true })
  });
  try {
    await player.updateSettings({ normalization: { enabled: true } });
    assert.equal(await player.enable(true), true);
    await observe(() => lastModified === 22 && !player.analysisWorkerPromise);
    const replaced = (await repository.listTracks())[0];
    assert.equal(replaced.sourceIdentity.lastModified, 22);
    assert.equal(replaced.loudnessAnalysis, undefined);
    assert.equal(player.trackAnalysisState(player.currentTrack()), "STALE");
    assert.equal(player.analysisSnapshot().excluded, 1);
    assert.equal(player.analysisSnapshot().succeeded, 0);

    const missing = player.analyzeMissingTracks();
    assert.equal(missing.total, 2, "both the replaced track and the untouched track are eligible");
    await observe(() => player.analysisSnapshot().status === "success" && player.analysisSnapshot().succeeded === 2);
    const reanalyzed = (await repository.listTracks())[0];
    assert.equal(reanalyzed.loudnessAnalysis.status, "DONE");
    assert.equal(reanalyzed.loudnessAnalysis.sourceIdentity.lastModified, 22);
    assert.equal(reanalyzed.loudnessAnalysis.sourceRevision, replaced.sourceRevision);
    assert.equal(reanalyzed.loudnessAnalysis.cacheEpoch, replaced.cacheEpoch);
  } finally { await player.dispose(); }
});

for (const cancel of [false, true]) {
  test(`source ${cancel ? "cancellation" : "deadline"} settles logically and rejects late results while retaining its I/O lease`, async () => {
    const clock = virtualClock();
    const first = deferred();
    const resolved = [];
    const revoked = [];
    let decodes = 0;
    const { player, repository } = await createRuntime({
      clock,
      objectUrl: { revokeObjectURL: url => revoked.push(url) },
      backend: { decodeAudioSource: async () => { decodes += 1; throw new Error("cannot decode fixture"); } },
      resolveTrackSource: track => {
        resolved.push(track.id);
        return resolved.length === 1 ? first.promise : Promise.resolve({ file: track.blob });
      }
    });
    try {
      player.analyzeAllTracks();
      await observe(() => resolved.length === 1);
      if (cancel) player.cancelAnalysis();
      else clock.advance(16000);
      const expectedStatus = cancel ? "cancelled" : "timed-out";
      await observe(() => player.analysisSnapshot().status === expectedStatus);
      const status = player.analysisSnapshot();
      assert.equal(status.running, false);
      assert.equal(status.cleanupPending, true);
      assert.match(musicAnalysisProgressView(status).detailText, /音源処理の終了待ち/);
      assert.deepEqual(resolved, ["one"]);
      assert.equal(player.backgroundIoSnapshot().active.length, 1);
      player.analyzeAllTracks();
      assert.equal(player.analysisSnapshot().queued, 2);
      assert.deepEqual(resolved, ["one"]);
      assert.ok((await repository.listTracks()).every(track => !track.loudnessAnalysis));
      first.resolve({ url: "blob:late", file: new Blob(["one"]), needsRevoke: true });
      await observe(() => player.analysisSnapshot().status === "failed");
      assert.equal(decodes, 2, "only the replacement batch decoded");
      assert.deepEqual(revoked, ["blob:late"]);
      assert.deepEqual(resolved, ["one", "one", "two"]);
    } finally { first.resolve(null); await player.dispose(); }
  });
}
