import test from "node:test";
import assert from "node:assert/strict";
import { MusicPlayerReadModel } from "../src/audio3/music-read-model.js";
import { MemoryMusicLibraryRepository } from "../src/audio3/music-library.js";
import { MusicPlayerRuntime } from "../src/audio3/music-player.js";
import { musicSelectedAnalysisText } from "../src/audio3/music-player-view.js";
import { LOUDNESS_ANALYSIS_ALGORITHM, LOUDNESS_ANALYSIS_VERSION } from "../src/audio3/loudness-analyzer.js";

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((done, fail) => { resolve = done; reject = fail; });
  return { promise, resolve, reject };
}

class ReadModelBackend {
  constructor() {
    this.context = { state: "running" };
    this.limiterCapability = { status: "fallback-guarded", enabled: true, path: "delay+wave-shaper", reason: "worklet-unavailable", contextGeneration: 3, pipelineGeneration: 6 };
    this.musicLimiterReductionDb = 0.75;
    this.levelerMeter = { currentLufs: -16, gainDb: 2, layoutError: null };
    this.plays = [];
  }
  configureUserMusicEffects() {}
  setBusGain() {}
  async play(url, options) {
    const element = {
      paused: false,
      currentTime: 0,
      duration: 0,
      play: async () => { element.paused = false; },
      pause: () => { element.paused = true; }
    };
    const handle = { url, options, element, ended: false, trackNormalizationGainDb: options.trackNormalizationGainDb };
    this.plays.push(handle);
    return handle;
  }
  async stop(handle) { handle.ended = true; }
  onEnded(handle, callback, onError) { handle.onEnded = callback; handle.onError = onError; }
  setTrackNormalizationGain(handle, gainDb, options = {}) {
    handle.trackNormalizationGainDb = gainDb;
    return {
      accepted: true,
      handle,
      openOwner: options.lease?.openOwner ?? null,
      trackId: options.lease?.trackId ?? null,
      sourceRevision: options.lease?.sourceRevision ?? null,
      cacheEpoch: options.lease?.cacheEpoch ?? null,
      playbackGeneration: options.playbackGeneration,
      gainDb
    };
  }
}

test("5k-track read model reuses catalog clones during loading and owner position updates", () => {
  const tracks = Array.from({ length: 5000 }, (_, index) => ({ id: `track-${index}`, name: `Track ${index}` }));
  let catalogRevision = 1;
  let transport = { loading: false, pendingTrackId: null };
  let activeAudio = { ownerTrackId: "track-1", position: 0, duration: 210, gainDb: 1.5 };
  let activeReads = 0;
  const model = new MusicPlayerReadModel({
    readers: {
      transport: () => ({ ...transport }),
      catalog: () => ({ revision: catalogRevision, tracks }),
      selectedAnalysis: () => ({ ownerTrackId: "track-2", state: "DONE", integratedLufs: -14 }),
      activeAudio: () => { activeReads += 1; return { ...activeAudio }; },
      persistence: () => ({ dirtyRevision: 2, durableRevision: 2 })
    }
  });

  const catalog = model.get("catalog");
  assert.equal(catalog.tracks.length, 5000);
  assert.notEqual(catalog.tracks[0], tracks[0]);
  assert.deepEqual(model.get("activeAudio"), { ownerTrackId: "track-1", position: 0, duration: 210, gainDb: 1.5 });
  assert.deepEqual(model.get("selectedAnalysis"), { ownerTrackId: "track-2", state: "DONE", integratedLufs: -14 });

  for (let frame = 1; frame <= 1200; frame += 1) {
    transport = { loading: frame % 2 === 0, pendingTrackId: frame % 2 === 0 ? "track-3" : null };
    activeAudio = { ...activeAudio, position: frame / 60 };
    model.refresh("transport");
    model.refresh("activeAudio");
    assert.equal(model.get("catalog"), catalog);
  }

  const stats = model.snapshotStats();
  assert.equal(stats.catalogClones, 1);
  assert.equal(stats.catalogItemsCloned, 5000);
  assert.equal(activeReads, 1201);
  assert.equal(stats.sourceReads.catalog, 1201);
  assert.equal(stats.sourceReads.activeAudio, 1201);
});

test("read model keeps selected B analysis separate from active A values and releases closed owners", () => {
  const model = new MusicPlayerReadModel({
    readers: {
      selectedAnalysis: () => ({ ownerTrackId: "B", state: "DONE", truePeakDbtp: -1.25 }),
      activeAudio: () => ({ ownerTrackId: "A", position: 41, duration: 188, gainDb: 2.5 })
    }
  });
  const owner = { screen: "music-loudness" };
  const seen = [];
  model.subscribe("selectedAnalysis", value => seen.push(["selected", value.ownerTrackId]), { owner });
  model.subscribe("activeAudio", value => seen.push(["active", value.ownerTrackId, value.position, value.gainDb]), { owner });

  const selected = model.get("selectedAnalysis");
  const active = model.get("activeAudio");
  assert.equal(selected.ownerTrackId, "B");
  assert.equal(selected.truePeakDbtp, -1.25);
  assert.equal(Object.hasOwn(selected, "gainDb"), false);
  assert.equal(active.ownerTrackId, "A");
  assert.equal(active.position, 41);
  assert.equal(active.duration, 188);
  assert.equal(active.gainDb, 2.5);
  assert.deepEqual(seen, [["selected", "B"], ["active", "A", 41, 2.5]]);
  assert.equal(model.subscriptionCount(), 2);

  assert.equal(model.unsubscribeOwner(owner), 2);
  assert.equal(model.subscriptionCount(), 0);
});

test("capability and persistence sections retain their independent typed reasons", () => {
  const capability = { intentEnabled: true, status: "fallback-guarded", path: "delay+wave-shaper", reason: "worklet-unavailable" };
  const persistence = { state: "dirty", dirtyRevision: 8, durableRevision: 7, reason: null };
  const model = new MusicPlayerReadModel({ readers: { transport: () => capability, persistence: () => persistence } });
  assert.deepEqual(model.get("transport"), capability);
  assert.deepEqual(model.get("persistence"), persistence);
  assert.equal(model.get("transport").intentEnabled, true);
  assert.equal(model.get("transport").status, "fallback-guarded");
  assert.equal(model.get("persistence").state, "dirty");
  assert.notEqual(model.get("transport").status, "bypassed");
});

test("production Runtime read model keeps active A meters separate while selected B is pending", async () => {
  const sourceA = new Blob(["audio A"]);
  const sourceB = new Blob(["audio B"]);
  const identityA = { known: true, size: sourceA.size, lastModified: 0, kind: "browser-file" };
  const identityB = { known: true, size: sourceB.size, lastModified: 0, kind: "browser-file" };
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([
    {
      id: "A", name: "Active A", relativePath: "A.mp3", duration: 120, sourceRevision: 0, cacheEpoch: 0, sourceIdentity: identityA,
      loudnessAnalysis: { status: "DONE", trackId: "A", version: LOUDNESS_ANALYSIS_VERSION, algorithm: LOUDNESS_ANALYSIS_ALGORITHM, sourceRevision: 0, cacheEpoch: 0, sourceIdentity: identityA, integratedLufs: -12, truePeakDbtp: -8, momentaryLufs: null, channelLayout: "stereo" }
    },
    {
      id: "B", name: "Selected B", relativePath: "B.mp3", duration: 210, sourceRevision: 0, cacheEpoch: 0, sourceIdentity: identityB,
      loudnessAnalysis: { status: "DONE", trackId: "B", version: LOUDNESS_ANALYSIS_VERSION, algorithm: LOUDNESS_ANALYSIS_ALGORITHM, sourceRevision: 0, cacheEpoch: 0, sourceIdentity: identityB, integratedLufs: -21, momentaryLufs: -18.5, shortTermLufs: -20.1, truePeakDbtp: -2, channelLayout: "mono" }
    }
  ]);
  await repository.saveSettings({
    enabled: true,
    currentTrackId: "A",
    limiter: { enabled: true },
    normalization: { enabled: true, targetLufs: -18, truePeakCeilingDbtp: -1, maxBoostDb: 12 }
  });
  const backend = new ReadModelBackend();
  const bSource = deferred();
  const bResolverStarted = deferred();
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    resolveTrackSource: async track => {
      if (track.id === "B") {
        bResolverStarted.resolve();
        return bSource.promise;
      }
      return { url: "memory:A", file: sourceA, transport: "browser-file", sourceIdentity: identityA, sourceIdentityVerified: true };
    }
  });
  await player.initialize();
  assert.equal(await player.select("A"), true);
  const currentAnalysis = player.readModel.get("selectedAnalysis");
  assert.equal(currentAnalysis.momentaryLufs, null);
  assert.match(musicSelectedAnalysisText(currentAnalysis), /統合 -12\.0 LUFS · 瞬時 -- · 短時間 -- · True Peak -8\.0 dBTP/);
  const activeHandle = player.handle;
  activeHandle.element.currentTime = 41;
  activeHandle.element.duration = 125;
  const expectedGainDb = player.trackNormalizationGainDb;
  assert.notEqual(expectedGainDb, 0);

  const selectB = player.select("B");
  await bResolverStarted.promise;
  await Promise.resolve();
  const transport = player.readModel.get("transport");
  const selected = player.readModel.get("selectedAnalysis");
  const active = player.readModel.get("activeAudio");

  assert.equal(transport.selectedTrackId, "B");
  assert.equal(transport.pendingTrackId, "B");
  assert.equal(transport.isLoading, true);
  assert.equal(selected.ownerTrackId, "B");
  assert.equal(selected.integratedLufs, -21);
  assert.equal(selected.momentaryLufs, -18.5);
  assert.equal(selected.shortTermLufs, -20.1);
  assert.equal(selected.truePeakDbtp, -2);
  assert.equal(Object.hasOwn(selected, "gainDb"), false);
  assert.equal(active.ownerTrackId, "A");
  assert.equal(active.position, 41);
  assert.equal(active.duration, 125);
  assert.equal(active.gainDb, expectedGainDb);
  assert.equal(active.limiter.intentEnabled, true);
  assert.equal(active.limiter.status, "fallback-guarded");
  assert.equal(active.limiter.reason, "worklet-unavailable");
  assert.equal(active.context.status, "running");
  // This backend has no Worklet observations. Its legacy unscoped 0.75
  // cannot be attributed to the active track on the fallback protection path.
  assert.equal(active.meter.limiterReductionDb, null);
  assert.equal(Object.hasOwn(active, "integratedLufs"), false);

  await player.cancelPendingPlayback({ reason: "test-cleanup" });
  bSource.resolve({ url: "memory:B", file: sourceB, transport: "browser-file", sourceIdentity: identityB, sourceIdentityVerified: true });
  await selectB;
  await player.dispose();
});

test("selected analysis readout distinguishes missing values and localizes failures without dropping diagnostic codes", () => {
  assert.match(musicSelectedAnalysisText({ state: "DONE", integratedLufs: 0, truePeakDbtp: 0 }),
    /統合 0\.0 LUFS.*True Peak 0\.0 dBTP.*解析完了 \[DONE\]/);
  assert.match(musicSelectedAnalysisText({ state: "DONE", integratedLufs: null, truePeakDbtp: -4 }),
    /統合 --.*True Peak --.*測定値が不足 \[DONE\]/);
  assert.match(musicSelectedAnalysisText({ state: "DEFERRED" }), /解析を保留中 \[DEFERRED\]/);
  assert.equal(musicSelectedAnalysisText({ state: "ERROR", errorCode: "audio-analysis-unsupported-layout",
    errorMessage: "Raw decoder message" }), "モノラルとステレオの音源のみ解析できます [audio-analysis-unsupported-layout]");
  assert.equal(musicSelectedAnalysisText({ state: "ERROR", errorCode: "unrecognized-test-code",
    errorMessage: "Raw backend failure" }), "解析失敗 [unrecognized-test-code]");
});

test("production Runtime exposes a typed unsupported-layout analysis error to the selected-analysis reader", async () => {
  const repository = new MemoryMusicLibraryRepository();
  const source = new Blob(["unsupported layout source"]);
  const sourceIdentity = { known: true, size: source.size, lastModified: 0, kind: "browser-file" };
  await repository.addTracks([{
    id: "unsupported",
    name: "Unsupported layout",
    sourceRevision: 0,
    cacheEpoch: 0,
    sourceIdentity,
    loudnessAnalysis: {
      status: "ERROR",
      code: "audio-analysis-unsupported-layout",
      message: "Unsupported channel layout: 6 channels; supported mono/stereo",
      version: LOUDNESS_ANALYSIS_VERSION,
      algorithm: LOUDNESS_ANALYSIS_ALGORITHM,
      sourceRevision: 0,
      cacheEpoch: 0,
      sourceIdentity
    }
  }]);
  await repository.saveSettings({ currentTrackId: "unsupported" });
  const player = new MusicPlayerRuntime({
    backend: new ReadModelBackend(),
    repository,
    resolveTrackSource: async () => ({ url: "memory:unsupported", file: source, transport: "browser-file", sourceIdentity, sourceIdentityVerified: true })
  });
  await player.initialize();
  const selected = player.readModel.get("selectedAnalysis");
  assert.equal(selected.state, "ERROR");
  assert.equal(selected.errorCode, "audio-analysis-unsupported-layout");
  assert.match(selected.errorMessage, /supported mono\/stereo/);
  await player.dispose();
});

test("production Runtime 5k catalog path performs 1,200 loading/position reads without catalog recloning", async t => {
  const repository = new MemoryMusicLibraryRepository();
  const source = new Blob(["shared test audio"]);
  const sourceIdentity = { known: true, size: source.size, lastModified: 0, kind: "browser-file" };
  repository.tracks = Array.from({ length: 5000 }, (_, index) => ({
    id: `track-${index}`,
    name: `Track ${index}`,
    relativePath: `folder-${index % 10}/track-${index}.mp3`,
    folderId: `folder-${index % 10}`,
    duration: 180,
    sourceRevision: 0,
    cacheEpoch: 0,
    sourceIdentity,
    trackRevision: 1,
    catalogRevision: 1,
    blob: source
  }));
  repository.catalogRevision = 1;
  await repository.saveSettings({ enabled: true, currentTrackId: "track-0" });
  const backend = new ReadModelBackend();
  const pendingSource = deferred();
  const resolverStarted = deferred();
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    resolveTrackSource: async track => {
      if (track.id === "track-1") {
        resolverStarted.resolve();
        return pendingSource.promise;
      }
      return { url: `memory:${track.id}`, file: source, transport: "browser-file", sourceIdentity, sourceIdentityVerified: true };
    }
  });
  await player.initialize();
  assert.equal(await player.select("track-0"), true);
  const activeHandle = player.handle;
  assert.ok(activeHandle.element, "Runtime committed a live owner whose real position drives the read model");
  const catalog = player.readModel.get("catalog");
  assert.equal(catalog.tracks.length, 5000);
  assert.equal(catalog.folderCounts["folder-0"], 500);

  const selectPending = player.select("track-1");
  await resolverStarted.promise;
  assert.equal(player.readModel.get("transport").pendingTrackId, "track-1");
  assert.equal(player.readModel.get("activeAudio").ownerTrackId, "track-0");
  const owner = Object.freeze({ test: "production-5k-read-view" });
  const deliveries = { transport: 0, catalog: 0, selectedAnalysis: 0, activeAudio: 0, persistence: 0 };
  for (const section of Object.keys(deliveries)) {
    player.readModel.subscribe(section, () => { deliveries[section] += 1; }, { owner });
  }
  const deliveryBaseline = { ...deliveries };
  const before = player.readModel.snapshotStats();
  for (let frame = 1; frame <= 1200; frame += 1) {
    activeHandle.element.currentTime = frame / 60;
    player.readModel.refreshMany(["transport", "catalog", "selectedAnalysis", "activeAudio", "persistence"]);
  }
  const after = player.readModel.snapshotStats();
  assert.equal(after.catalogClones - before.catalogClones, 0);
  assert.equal(after.catalogItemsCloned - before.catalogItemsCloned, 0);
  assert.equal(after.sourceReads.catalog - before.sourceReads.catalog, 1200);
  assert.equal(after.sourceReads.activeAudio - before.sourceReads.activeAudio, 1200);
  assert.equal(after.sourceReads.transport - before.sourceReads.transport, 1200);
  assert.equal(after.notifications.catalog - before.notifications.catalog, 0);
  assert.equal(deliveries.activeAudio - deliveryBaseline.activeAudio, 1200);
  assert.equal(player.readModel.get("activeAudio").position, 20);
  assert.equal(player.readModel.get("selectedAnalysis").ownerTrackId, "track-1");
  assert.equal(player.readModel.get("catalog"), catalog);
  assert.equal(player.readModel.subscriptionCount(), 5);
  assert.equal(player.readModel.unsubscribeOwner(owner), 5);
  assert.equal(player.readModel.subscriptionCount(), 0);
  t.diagnostic(JSON.stringify({
    tracks: catalog.tracks.length,
    updates: 1200,
    catalogClones: { before: before.catalogClones, after: after.catalogClones },
    catalogItemsCloned: { before: before.catalogItemsCloned, after: after.catalogItemsCloned },
    catalogReads: { before: before.sourceReads.catalog, after: after.sourceReads.catalog },
    activeAudioReads: { before: before.sourceReads.activeAudio, after: after.sourceReads.activeAudio },
    transportReads: { before: before.sourceReads.transport, after: after.sourceReads.transport },
    activeAudioNotifications: { before: before.notifications.activeAudio, after: after.notifications.activeAudio },
    catalogNotifications: { before: before.notifications.catalog, after: after.notifications.catalog }
  }));

  await player.cancelPendingPlayback({ reason: "test-cleanup" });
  pendingSource.resolve({ url: "memory:track-1", file: source, transport: "browser-file" });
  await selectPending;
  await player.dispose();
});
