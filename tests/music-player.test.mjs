import test from "node:test";
import assert from "node:assert/strict";
import {
  MemoryMusicLibraryRepository,
  naturalTrackCompare,
  prepareLinkedTracks,
  prepareMusicTrackImports,
  resolveLinkedFolderId,
  trackIdentity
} from "../src/audio3/music-library.js";
import {
  MusicPlayerRuntime,
  normalizeMusicPlayerSettings,
  createMusicAnalysisFailure,
  classifyMusicAnalysisError,
  classifyMusicPlaybackError
} from "../src/audio3/music-player.js";
import { MusicPerformanceDiagnostics } from "../src/audio3/music-performance.js";
import { MusicIoArbiter } from "../src/audio3/music-io-arbiter.js";
import {
  analysisMatchesSourceLease,
  createSourceLease,
  DerivedAudioReconciler,
  MusicAnalysisJobScheduler,
  sourceLeaseIsVerified
} from "../src/audio3/music-source-lifecycle.js";
import {
  classifyMusicFailure,
  createNativeMusicError,
  normalizeNativeMusicError,
  RecoveryPlanner,
  SourceHealth
} from "../src/audio3/music-recovery.js";
import { LOUDNESS_ANALYSIS_ALGORITHM, LOUDNESS_ANALYSIS_VERSION, loudnessSourceIdentitiesEqual } from "../src/audio3/loudness-analyzer.js";
import {
  isTauriAndroidEnvironment,
  isTauriDesktopEnvironment,
  createTauriMusicRegistrationOwner,
  createTauriMusicStreamInfoOwner,
  createTauriMusicSourceOpenOwner,
  getTauriMusicFileIdentity,
  getTauriMusicFileIdentityByPath,
  cancelTauriMusicFolderJob,
  getTauriMusicFolderJobStatus,
  getTauriMusicStreamInfo,
  registerTauriMusicFolder,
  readTauriAudioEntries,
  revokeTauriMusicFolder,
  scanTauriMusicFolder,
  tauriConvertFileSrc,
  tauriLegacyMusicStreamUrl,
  tauriMusicTransportMode,
  tauriMusicStreamTokenIsCurrent,
  tauriMusicStreamUrl,
  tauriPathBasename
} from "../src/audio3/tauri-music.js";

function file(name, relativePath, size = 10, lastModified = 1) {
  const blob = new Blob([new Uint8Array(size)], { type: "audio/mpeg" });
  Object.defineProperties(blob, {
    name: { value: name },
    webkitRelativePath: { value: relativePath || name },
    lastModified: { value: lastModified }
  });
  return blob;
}

function record(id, order = 0) {
  return { id, name: `${id}.mp3`, relativePath: `${id}.mp3`, size: 4, duration: 10, blob: new Blob([id]), order };
}

test("source lease freshness requires a verified open source and current revision/cache epoch", async () => {
  const file = new Blob(["source bytes"]);
  const track = {
    id: "lease-track",
    folderId: "root-1",
    sourceRevision: 4,
    cacheEpoch: 2,
    sourceIdentity: { known: true, size: file.size, lastModified: 0, kind: "browser-file" }
  };
  const lease = createSourceLease(track, { file, transport: "browser-file" });
  const analysis = {
    trackId: track.id,
    sourceRevision: 4,
    cacheEpoch: 2,
    version: LOUDNESS_ANALYSIS_VERSION,
    sourceIdentity: track.sourceIdentity,
    algorithm: LOUDNESS_ANALYSIS_ALGORITHM,
    status: "DONE",
    integratedLufs: -18,
    truePeakDbtp: -1
  };

  assert.equal(sourceLeaseIsVerified(lease), true);
  assert.equal(lease.rootId, "root-1");
  assert.equal(lease.openOwner, file);
  assert.equal(analysisMatchesSourceLease(track, analysis, lease, LOUDNESS_ANALYSIS_ALGORITHM), true);
  assert.equal(analysisMatchesSourceLease(track, { ...analysis, version: 1 }, lease, LOUDNESS_ANALYSIS_ALGORITHM), false,
    "a previous analyzer version cannot be considered fresh by the MH-05 lease adapter");
  assert.equal(analysisMatchesSourceLease({ ...track, sourceRevision: 5 }, analysis, lease, LOUDNESS_ANALYSIS_ALGORITHM), false);
  assert.equal(analysisMatchesSourceLease({ ...track, cacheEpoch: 3 }, analysis, lease, LOUDNESS_ANALYSIS_ALGORITHM), false);
  assert.equal(sourceLeaseIsVerified(createSourceLease(track, { url: "asset://track" })), false);

  const scheduler = new MusicAnalysisJobScheduler();
  const reserved = scheduler.reserve(track, LOUDNESS_ANALYSIS_ALGORITHM, { consumer: "normalization" });
  assert.ok(reserved.owner);
  assert.equal(reserved.owner.sourceRevision, 4);
  assert.equal(reserved.owner.cacheEpoch, 2);
  assert.equal(scheduler.finish(reserved.owner, { blockedReason: "active playback changed" }), true);
  assert.equal(scheduler.isBlocked(track, LOUDNESS_ANALYSIS_ALGORITHM), "active playback changed");
  assert.equal(scheduler.reserve(track, LOUDNESS_ANALYSIS_ALGORITHM, { consumer: "normalization" }), null);
  const explicitlyRequeued = scheduler.reserve(track, LOUDNESS_ANALYSIS_ALGORITHM, {
    consumer: "manual",
    force: true
  });
  assert.ok(explicitlyRequeued.owner, "an explicit manual request can re-evaluate a blocked job");
  assert.equal(scheduler.reserve(track, LOUDNESS_ANALYSIS_ALGORITHM, { consumer: "idle" }).owner, explicitlyRequeued.owner);

  const reconciler = new DerivedAudioReconciler({
    applyGain: (handle, gainDb, sourceLease, playbackGeneration) => ({
      accepted: true, handle, openOwner: sourceLease.openOwner,
      trackId: sourceLease.trackId, sourceRevision: sourceLease.sourceRevision,
      cacheEpoch: sourceLease.cacheEpoch, playbackGeneration, gainDb
    })
  });
  const handle = {};
  const oldVersionOutcome = await reconciler.reconcile({
    enabled: true, track, analysis: { ...analysis, version: 1 }, lease, handle,
    algorithmVersion: LOUDNESS_ANALYSIS_ALGORITHM,
    settings: {}, computeGain: () => 6
  });
  assert.equal(oldVersionOutcome.desiredGainDb, 0);
  assert.equal(oldVersionOutcome.appliedGainDb, 0);
  const outcome = await reconciler.reconcile({
    enabled: true, track, analysis, lease, handle,
    algorithmVersion: LOUDNESS_ANALYSIS_ALGORITHM,
    settings: {}, computeGain: () => 6
  });
  assert.deepEqual(outcome, { desiredGainDb: 6, appliedGainDb: 6, acknowledged: true });
  assert.equal(reconciler.appliedOwner, file);
});

test("an old analyzer cache version enters UNKNOWN and cannot drive normalization", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([{
    ...record("legacy-analysis"),
    sourceRevision: 1,
    cacheEpoch: 0,
    loudnessAnalysis: {
      version: 1,
      algorithm: "bs1770-4-k-weighted-4x-linear-true-peak",
      trackId: "legacy-analysis",
      status: "DONE",
      integratedLufs: -30,
      truePeakDbtp: -20
    }
  }]);
  await repository.saveSettings({
    enabled: false,
    currentTrackId: "legacy-analysis",
    normalization: { enabled: true, targetLufs: -18, truePeakCeilingDbtp: -1, maxBoostDb: 12 }
  });
  const player = new MusicPlayerRuntime({ backend: new FakeBackend(), repository, objectUrl: fakeUrls });
  await player.initialize();
  const track = player.activeTrack();
  assert.equal(player.trackAnalysisState(track), "UNKNOWN");
  assert.equal(player.trackNormalizationGain(track, null), 0);
  assert.equal(player.snapshot().currentTrackAnalysisState, "UNKNOWN");
  await player.dispose();
});

class FakeBackend {
  constructor() { this.plays = []; this.stops = []; this.normalizationUpdates = []; this.bus = new Map(); }
  async play(url, options) {
    const element = { paused: false, currentTime: 0, duration: 10, play: async () => { element.paused = false; }, pause: () => { element.paused = true; } };
    const lease = options.normalizationLease;
    const handle = {
      url, options, element, ended: false,
      trackNormalizationGainDb: Number(options.trackNormalizationGainDb) || 0,
      normalizationGainAck: {
        accepted: true, handle: null, openOwner: lease?.openOwner ?? null,
        trackId: lease?.trackId ?? null, sourceRevision: lease?.sourceRevision ?? null,
        cacheEpoch: lease?.cacheEpoch ?? null, playbackGeneration: options.playbackGeneration,
        gainDb: Number(options.trackNormalizationGainDb) || 0
      }
    };
    handle.normalizationGainAck.handle = handle;
    this.plays.push(handle);
    return handle;
  }
  async stop(handle, options = {}) { handle.ended = true; handle.stopOptions = options; this.stops.push(handle); }
  setTrackNormalizationGain(handle, gainDb, options = {}) {
    this.normalizationUpdates.push({ handle, gainDb, options });
    if (handle) handle.trackNormalizationGainDb = gainDb;
    const lease = options.lease;
    return {
      accepted: Boolean(handle), handle,
      openOwner: lease?.openOwner ?? null,
      trackId: lease?.trackId ?? null,
      sourceRevision: lease?.sourceRevision ?? null,
      cacheEpoch: lease?.cacheEpoch ?? null,
      playbackGeneration: options.playbackGeneration,
      gainDb: Number(gainDb) || 0
    };
  }
  onEnded(handle, callback, onError) { handle.onEnded = callback; handle.onError = onError; }
  setBusGain(bus, value) { this.bus.set(bus, value); }
  configureUserMusicEffects(value) { this.effects = value; }
  deEsserReduction() { return -3; }
}

class ActiveMediaBackend extends FakeBackend {
  async play(url, options) {
    const element = new EventTarget();
    element.paused = false;
    element.currentTime = 0;
    element.duration = 0;
    element.play = async () => { element.paused = false; };
    element.pause = () => { element.paused = true; };
    const handle = { url, options, element, ended: false };
    this.plays.push(handle);
    return handle;
  }
}

class DiagnosticBackend extends FakeBackend {
  async play(url, options) {
    const handle = await super.play(url, options);
    for (const event of ["Audio element created", "src assigned", "element.play() called", "playing"]) options.onEvent?.(event);
    return handle;
  }
}

const fakeUrls = {
  count: 0,
  revoked: [],
  createObjectURL() { return `blob:music-${++this.count}`; },
  revokeObjectURL(url) { this.revoked.push(url); }
};

async function flushMicrotasks(count = 6) {
  for (let index = 0; index < count; index++) await Promise.resolve();
}

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((done, fail) => { resolve = done; reject = fail; });
  return { promise, resolve, reject };
}

async function waitForCondition(predicate, message = "condition did not become true") {
  for (let index = 0; index < 1000; index++) {
    if (predicate()) return;
    await new Promise(resolve => setTimeout(resolve, 0));
  }
  throw new Error(message);
}

class ManualClock {
  constructor() {
    this.time = 0;
    this.visible = true;
    this.nextId = 0;
    this.timers = new Map();
  }
  now = () => this.time;
  isVisible = () => this.visible;
  setTimeout = (callback, delay = 0) => {
    const id = ++this.nextId;
    this.timers.set(id, { at: this.time + Math.max(0, Number(delay) || 0), callback });
    return id;
  };
  clearTimeout = id => { this.timers.delete(id); };
  advance(milliseconds) {
    const target = this.time + Math.max(0, Number(milliseconds) || 0);
    let executions = 0;
    while (true) {
      let next = null;
      for (const [id, timer] of this.timers) {
        if (timer.at <= target && (!next || timer.at < next.timer.at)) next = { id, timer };
      }
      if (!next) break;
      if (++executions > 10000) throw new Error("manual clock timer loop exceeded its limit");
      this.time = next.timer.at;
      this.timers.delete(next.id);
      next.timer.callback();
    }
    this.time = target;
  }
}

test("typed SourceHealth separates Native root faults from source-revision track faults", () => {
  const clock = new ManualClock();
  const health = new SourceHealth({ now: clock.now, random: () => 0 });
  const planner = new RecoveryPlanner({ health, now: clock.now, maxCandidates: 8 });
  const first = { id: "a", folderId: "nas", sourceRevision: 3, order: 0 };
  const second = { id: "b", folderId: "nas", sourceRevision: 8, order: 1 };
  const healthyRoot = { id: "c", folderId: "local", sourceRevision: 1, order: 2 };

  const browserFailure = Object.assign(new Error("503 timed out permission denied"), { name: "MediaError" });
  assert.deepEqual(classifyMusicFailure(browserFailure), {
    code: "UNCLASSIFIED", scope: "track", kind: "unknown", retryable: false, native: null
  });
  health.recordFailure({ rootId: "nas", trackId: "a", sourceRevision: 3, error: browserFailure, now: 0 });
  assert.equal(health.snapshot().roots.length, 0, "browser error text cannot poison a root");
  assert.deepEqual(planner.plan({ tracks: [first, second], selectedTrackId: "a", includeSelected: true, now: 0 }).candidateIds, ["b"]);

  const nativeHttpCases = [
    [{ status: 404 }, "NATIVE_NOT_FOUND", "track", "terminal"],
    [{ status: 403 }, "NATIVE_PERMISSION", "root", "permission"],
    [{ status: 503 }, "NATIVE_BUSY", "root", "transient"],
    [{ status: 504 }, "NATIVE_TIMED_OUT", "root", "transient"],
    [{ code: "NATIVE_UNKNOWN_FORMAT" }, "NATIVE_UNKNOWN_FORMAT", "track", "unknown"]
  ];
  for (const [error, code, scope, kind] of nativeHttpCases) {
    const typed = classifyMusicFailure(error);
    assert.equal(typed.code, code);
    assert.equal(typed.scope, scope);
    assert.equal(typed.kind, kind);
  }

  const rootFailure = health.recordFailure({
    rootId: "nas", trackId: "a", sourceRevision: 3,
    error: { status: 503, operation: "open" }, now: 0
  });
  assert.equal(rootFailure.decision.kind, "transient");
  assert.equal(rootFailure.root.state, "cooldown");
  assert.equal(rootFailure.root.healthGeneration, health.snapshot().generation);
  assert.equal(rootFailure.root.retryAt, 750);
  const blocked = planner.plan({ tracks: [first, second, healthyRoot], selectedTrackId: "a", includeSelected: true, now: 0 });
  assert.deepEqual(blocked.candidateIds, ["c"], "a root fault blocks that root, not another linked root");
  assert.equal(blocked.retryAt, 750);

  health.markHealthy("nas", { trackId: "a", sourceRevision: 3 });
  health.recordFailure({ rootId: "nas", trackId: "a", sourceRevision: 3, error: createNativeMusicError("NATIVE_NOT_FOUND"), now: 1000 });
  assert.deepEqual(planner.plan({ tracks: [first, second], selectedTrackId: "a", includeSelected: true, now: 1000 }).candidateIds, ["b"]);
  const refreshed = { ...first, sourceRevision: 4 };
  assert.deepEqual(planner.plan({ tracks: [refreshed, second], selectedTrackId: "a", includeSelected: true, now: 1000 }).candidateIds, ["a", "b"], "new source revision clears old track failure");

  health.recordFailure({ rootId: "locked", trackId: "p", sourceRevision: 0, error: { status: 403 }, now: 0 });
  assert.equal(health.rootEligibility("locked", 50_000).eligible, false);
  assert.equal(health.rootEligibility("locked", 50_000, { force: true }).eligible, true, "explicit permission recovery can probe again");

  const exhausted = new SourceHealth({ now: clock.now, random: () => 0, maxAutomaticRetries: 3 });
  for (let attempt = 0; attempt < 4; attempt++) exhausted.recordFailure({ rootId: "busy", trackId: `t${attempt}`, error: { status: 503 }, now: attempt * 40_000 });
  assert.equal(exhausted.rootEligibility("busy", 200_000).eligible, false, "automatic root retries stop after the configured budget");
  assert.equal(exhausted.snapshot().roots[0].failures, 4);

  const many = Array.from({ length: 10 }, (_, index) => ({ id: `candidate-${index}`, folderId: `root-${index}`, sourceRevision: 0, order: index }));
  assert.equal(planner.plan({ tracks: many, now: 0, includeSelected: true }).candidateIds.length, 8);
  assert.equal(planner.plan({ tracks: many, now: 0, includeSelected: true }).outcome, "ROUND_EXHAUSTED");
  assert.equal(normalizeNativeMusicError({ status: 504 })?.code, "NATIVE_TIMED_OUT");
  assert.equal(normalizeNativeMusicError({ status: 404 })?.code, "NATIVE_NOT_FOUND");
});

test("Tauri IPC Native error payloads retain typed status and SourceHealth scope", async () => {
  const cases = [
    [{ code: "NATIVE_NOT_FOUND", status: 404, operation: "identity", retryable: false, message: "private path omitted" }, "NATIVE_NOT_FOUND", "track", "terminal"],
    [{ code: "NATIVE_INVALID_REQUEST", status: 400, operation: "scan", retryable: false, message: "invalid request" }, "NATIVE_INVALID_REQUEST", "operation", "invalid"],
    [{ code: "NATIVE_PERMISSION", status: 403, operation: "identity", retryable: false, message: "permission" }, "NATIVE_PERMISSION", "root", "permission"],
    [{ code: "NATIVE_BUSY", status: 503, operation: "identity", retryable: true, message: "busy" }, "NATIVE_BUSY", "root", "transient"],
    [{ code: "NATIVE_TIMED_OUT", status: 504, operation: "identity", retryable: true, message: "timeout" }, "NATIVE_TIMED_OUT", "root", "transient"],
    [{ code: "NATIVE_UNSUPPORTED_FORMAT", status: 415, operation: "identity", retryable: false, message: "unsupported" }, "NATIVE_UNSUPPORTED_FORMAT", "track", "terminal"],
    [{ code: "NATIVE_UNKNOWN_FORMAT", status: 422, operation: "decode", retryable: false, message: "unknown format" }, "NATIVE_UNKNOWN_FORMAT", "track", "unknown"]
  ];
  let index = 0;
  const scope = {
    __TAURI__: { core: { invoke: async command => {
      assert.equal(command, "get_music_file_identity");
      throw cases[index++][0];
    } } }
  };
  for (const [payload, code, expectedScope, kind] of cases) {
    let received;
    await assert.rejects(getTauriMusicFileIdentity("opaque-token", "song.mp3", scope), error => {
      received = error;
      return error === payload;
    });
    const decision = classifyMusicFailure(received);
    assert.equal(decision.code, code);
    assert.equal(decision.scope, expectedScope);
    assert.equal(decision.kind, kind);
  }
  assert.equal(index, cases.length);
  assert.equal(classifyMusicFailure(cases.at(-1)[0]).code, "NATIVE_UNKNOWN_FORMAT", "unknown format remains distinct from unsupported/decode/budget codes");
});

test("unknown analysis format keeps its diagnostic code without a decode-budget relabel", () => {
  const failure = createMusicAnalysisFailure({ code: "analysis-unknown-format", message: "unknown media format" });
  assert.equal(failure.code, "analysis-unknown-format");
  assert.equal(failure.retryable, false);
  assert.equal(failure.terminal, true);
  assert.equal(failure.code.includes("budget"), false);
  assert.equal(failure.code.includes("decode-size"), false);
});

test("registration owner retires a cancelled unstarted flight before same-microtask reacquire", async () => {
  let calls = 0;
  let resolveNative;
  const owner = createTauriMusicRegistrationOwner({
    registerFolder: () => { calls += 1; return new Promise(resolve => { resolveNative = resolve; }); },
    revokeFolder: async () => {},
    timeoutMs: 1000
  });
  const controller = new AbortController();
  const cancelled = owner.acquire("root", "/Music", { signal: controller.signal, generation: 1 });
  controller.abort();
  const fresh = owner.acquire("root", "/Music", { generation: 1 });
  await assert.rejects(cancelled.promise, error => error.code === "NATIVE_CANCELLED");
  await flushMicrotasks();
  assert.equal(calls, 1, "the retired flight did not cross the native start boundary");
  resolveNative("fresh-token");
  assert.equal(await fresh.promise, "fresh-token");
  assert.equal(fresh.adopt("fresh-token"), true);
  fresh.release();
  assert.equal(owner.snapshot("root").length, 0);
});

test("registration owner separates timeout outcome from physical drain and grant cleanup", async () => {
  const clock = new ManualClock();
  let calls = 0;
  let resolveNative;
  const revoked = [];
  const owner = createTauriMusicRegistrationOwner({
    registerFolder: () => { calls += 1; return new Promise(resolve => { resolveNative = resolve; }); },
    revokeFolder: async token => { revoked.push(token); },
    timeoutMs: 10,
    now: clock.now,
    setTimer: clock.setTimeout,
    clearTimer: clock.clearTimeout
  });
  const first = owner.acquire("root", "/Music", { generation: 2 });
  await flushMicrotasks();
  assert.equal(calls, 1);
  clock.advance(10);
  await assert.rejects(first.promise, error => error.code === "NATIVE_TIMED_OUT");
  assert.deepEqual(owner.snapshot("root").map(item => [item.logicalOutcome, item.physicalState, item.quarantined]), [["NATIVE_TIMED_OUT", "draining", true]]);

  const blocked = owner.acquire("root", "/Music", { generation: 2 });
  await assert.rejects(blocked.promise, error => error.code === "NATIVE_FLIGHT_DRAINING");
  assert.equal(calls, 1, "a timed-out native invoke remains the sole physical owner");

  resolveNative("late-token");
  await waitForCondition(() => revoked.length === 1);
  assert.deepEqual(revoked, ["late-token"]);
  await waitForCondition(() => owner.snapshot("root").length === 0);

  const next = owner.acquire("root", "/Music", { generation: 2 });
  await flushMicrotasks();
  assert.equal(calls, 2, "a new flight is admitted after the physical drain and token revoke");
  resolveNative("next-token");
  assert.equal(await next.promise, "next-token");
  next.adopt("next-token");
  next.release();
  assert.equal(owner.snapshot().length, 0);
});

test("Native scan timeout cancels the owner and retains its physical slot until status proves drain", async () => {
  const clock = new ManualClock();
  let resolveNative;
  let nativeOwner;
  let cancelOwner;
  let statusDrained = false;
  let statusCalls = 0;
  const revoked = [];
  const owner = createTauriMusicRegistrationOwner({
    registerFolder: (_path, identity) => {
      nativeOwner = identity;
      return new Promise(resolve => { resolveNative = resolve; });
    },
    tokenFromResult: result => result?.streamToken,
    revokeFolder: async token => { revoked.push(token); },
    cancelJob: async identity => {
      cancelOwner = identity;
      return { physicalDrained: false, physicalState: "QUARANTINED" };
    },
    getJobStatus: async identity => {
      statusCalls += 1;
      assert.equal(identity.jobId, nativeOwner.jobId);
      assert.equal(identity.rootOwner, nativeOwner.rootOwner);
      assert.equal(identity.flightOwner, nativeOwner.flightOwner);
      assert.equal(identity.generation, nativeOwner.generation);
      return { physicalDrained: statusDrained, physicalState: statusDrained ? "DRAINED" : "QUARANTINED" };
    },
    timeoutMs: 10,
    now: clock.now,
    setTimer: clock.setTimeout,
    clearTimer: clock.clearTimeout
  });

  const scan = owner.acquire("scan-root", "/Music", { generation: 7, operation: "scan" });
  await flushMicrotasks();
  const firstJobId = nativeOwner.jobId;
  assert.equal(nativeOwner.jobId, scan.flight.jobId);
  assert.equal(nativeOwner.rootOwner, scan.flight.rootOwner);
  assert.equal(nativeOwner.flightOwner, scan.flight.flightOwner);
  assert.equal(nativeOwner.generation, 7);

  clock.advance(10);
  await assert.rejects(scan.promise, error => error.code === "NATIVE_TIMED_OUT");
  await flushMicrotasks();
  assert.deepEqual(cancelOwner, {
    jobId: nativeOwner.jobId,
    rootOwner: nativeOwner.rootOwner,
    flightOwner: nativeOwner.flightOwner,
    generation: nativeOwner.generation
  }, "timeout propagates the exact physical owner to Native cancel");
  assert.equal(owner.snapshot("scan-root")[0].physicalState, "quarantined");
  const blocked = owner.acquire("scan-root", "/Music", { generation: 7, operation: "scan" });
  await assert.rejects(blocked.promise, error => error.code === "NATIVE_FLIGHT_DRAINING");

  resolveNative({ streamToken: "late-token", entries: [] });
  await waitForCondition(() => revoked.length === 1);
  assert.deepEqual(revoked, ["late-token"], "a late grant is revoked instead of being adopted");
  assert.equal(owner.snapshot("scan-root").length, 1, "late command completion alone does not release an undrained worker slot");
  clock.advance(1100);
  await waitForCondition(() => statusCalls >= 2);
  assert.equal(owner.snapshot("scan-root").length, 1, "one quarantine status retry still retains the physical owner");
  statusDrained = true;
  clock.advance(1100);
  await waitForCondition(() => owner.snapshot("scan-root").length === 0);
  assert.equal(owner.snapshot("scan-root").length, 0);

  const next = owner.acquire("scan-root", "/Music", { generation: 7, operation: "scan" });
  await flushMicrotasks();
  assert.notEqual(next.flight.jobId, firstJobId);
  next.release();
});

test("adopted scan results release their joinable owner before the next scan", async () => {
  const owners = [];
  const scanOwner = createTauriMusicRegistrationOwner({
    registerFolder: async (_path, identity) => {
      owners.push(identity);
      return { streamToken: `token-${owners.length}`, entries: [] };
    },
    tokenFromResult: result => result.streamToken,
    getJobStatus: async () => ({ physicalDrained: true, physicalState: "DRAINED" }),
    revokeFolder: async () => {}
  });

  const first = scanOwner.acquire("scan-root", "/Music", { operation: "scan" });
  const firstResult = await first.promise;
  assert.equal(first.adopt(firstResult.streamToken), true);
  first.release();
  const second = scanOwner.acquire("scan-root", "/Music", { operation: "scan" });
  const secondResult = await second.promise;
  assert.notEqual(owners[0].jobId, owners[1].jobId, "a later scan receives a fresh physical owner");
  assert.notEqual(secondResult.streamToken, firstResult.streamToken);
  second.adopt(secondResult.streamToken);
  second.release();
  await scanOwner.dispose();
});

async function waitForStablePlayback(player) {
  for (let index = 0; index < 100; index++) {
    if (player.isStablePlaybackForTrack(player.activeTrackId)) return;
    await new Promise(resolve => setTimeout(resolve, 0));
  }
  throw new Error("playback did not become stable");
}

test("music settings migrate the old EQ and clamp the expanded effects schema", () => {
  const settings = normalizeMusicPlayerSettings({
    enabled: true,
    mode: "bad",
    volume: 4,
    eq: { enabled: true, preampDb: 20, gains: Array(10).fill(-99) },
    deEsser: { enabled: true, frequencyHz: 20000, thresholdDb: -90, ratio: 50, attackMs: -1, releaseMs: 900 }
  });
  assert.equal(settings.mode, "sequential");
  assert.equal(settings.volume, 1);
  assert.equal(settings.effectsVersion, 3);
  assert.equal(settings.eq.preampDb, 12);
  assert.equal(settings.eq.bands.length, 15);
  assert.equal(settings.eq.gains.length, 15);
  assert.equal(settings.eq.gains.filter(value => value === -24).length, 10);
  assert.equal(settings.eq.autoHeadroom, true);
  assert.equal(settings.limiter.enabled, true);
  assert.equal(settings.deEsser.frequencyHz, 16000);
  assert.equal(settings.deEsser.thresholdDb, -60);
  assert.equal(settings.deEsser.ratio, 20);
  assert.equal(settings.deEsser.attackMs, .2);
  assert.equal(settings.deEsser.releaseMs, 800);
  assert.equal(settings.deEsser.rangeDb, 6);
  assert.equal(settings.deEsser.q, 2.5);

  const versionField = normalizeMusicPlayerSettings({ version: 1, eq: { enabled: true, gains: Array(10).fill(2) } });
  assert.equal(versionField.effectsVersion, 3);
  assert.equal(versionField.eq.autoHeadroom, true);
  assert.equal(versionField.limiter.enabled, true);
});

test("expanded effects update, persist without compatibility gains, and reload unchanged", async () => {
  const repository = new MemoryMusicLibraryRepository();
  const backend = new FakeBackend();
  const first = new MusicPlayerRuntime({ backend, repository, objectUrl: fakeUrls });
  await first.initialize();
  const bands = first.settings.eq.bands.map((band, index) => index === 8 ? { ...band, enabled: true, gainDb: 7.5, q: 2.25 } : band);
  await first.updateSettings({
    eq: { enabled: true, mode: "parametric", bands },
    deEsser: { enabled: true, frequencyHz: 7200, bandGainDb: -2, q: 3.5, rangeDb: 8, mix: .7 },
    limiter: { enabled: true, thresholdDb: -2 }
  });
  await first.flushSettings();
  assert.equal(backend.effects.limiter.enabled, true);
  const persisted = await repository.loadSettings();
  assert.equal(persisted.effectsVersion, 3);
  assert.equal("gains" in persisted.eq, false);
  assert.equal("bands" in persisted.eq, false);
  assert.equal(persisted.eq.graphic.bands.length, 15);
  assert.equal(persisted.eq.parametric.bands.length, 16);
  const second = new MusicPlayerRuntime({ backend: new FakeBackend(), repository, objectUrl: fakeUrls });
  await second.initialize();
  assert.equal(second.settings.eq.mode, "parametric");
  assert.equal(second.settings.eq.bands[8].gainDb, 7.5);
  assert.equal(second.settings.eq.bands[8].q, 2.25);
  assert.equal(second.settings.deEsser.bandGainDb, -2);
  assert.equal(second.settings.deEsser.rangeDb, 8);
  assert.equal(second.settings.limiter.enabled, true);
  assert.equal(second.settings.limiter.thresholdDb, -2);
  await second.updateSettings({ normalization: { enabled: true, targetLufs: -12 }, leveler: { enabled: true, strength: .4 } });
  await second.resetEffects("normalization");
  await second.resetEffects("leveler");
  assert.equal(second.settings.normalization.enabled, false);
  assert.equal(second.settings.leveler.enabled, false);
});

test("effect setting writes are debounced, flushable, and serialized", async () => {
  class CountingRepository extends MemoryMusicLibraryRepository {
    constructor() {
      super();
      this.saveCalls = 0;
    }
    async saveSettings(settings) {
      this.saveCalls += 1;
      await new Promise(resolve => setTimeout(resolve, 2));
      return super.saveSettings(settings);
    }
  }
  const repository = new CountingRepository();
  const player = new MusicPlayerRuntime({ backend: new FakeBackend(), repository, objectUrl: fakeUrls });
  await player.initialize();
  repository.saveCalls = 0;
  await player.updateSettings({ volume: .8 });
  await player.updateSettings({ volume: .6 });
  assert.equal(repository.saveCalls, 0);
  await new Promise(resolve => setTimeout(resolve, 450));
  assert.equal(repository.saveCalls, 1);
  await player.updateSettings({ volume: .4 });
  await player.flushSettings();
  assert.equal(repository.saveCalls, 2);
  assert.equal((await repository.loadSettings()).volume, .4);
});

test("settings writer reports a typed timeout and a late old write cannot overwrite the latest revision", async () => {
  const repository = new MemoryMusicLibraryRepository();
  const originalSave = repository.saveSettings.bind(repository);
  let releaseFirst;
  let firstSaveStarted;
  const firstStarted = new Promise(resolve => { firstSaveStarted = resolve; });
  let first = false;
  repository.saveSettings = async (settings, options) => {
    if (first) {
      first = false;
      firstSaveStarted();
      await new Promise(resolve => { releaseFirst = resolve; });
    }
    return originalSave(settings, options);
  };
  const player = new MusicPlayerRuntime({
    backend: new FakeBackend(),
    repository,
    objectUrl: fakeUrls,
    settingsWriteTimeoutMs: 15
  });
  await player.initialize();
  first = true;
  await player.updateSettings({ volume: .2 });
  const oldFlush = player.flushSettings();
  await firstStarted;
  await player.updateSettings({ volume: .7 });
  const oldError = await assert.rejects(oldFlush, error =>
    error?.name === "MusicSettingsWriteError"
      && error?.code === "SETTINGS_WRITE_TIMEOUT"
      && error?.outcome === "TIMED_OUT"
      && error?.durable === false
  );
  assert.equal(oldError, undefined);
  assert.ok(player.snapshot().persistence.dirtyRevision > player.snapshot().persistence.durableRevision);
  assert.equal(player.snapshot().persistence.lastSaveError.code, "SETTINGS_WRITE_TIMEOUT");

  const latestRevision = player.settingsSaveRevision;
  releaseFirst();
  await player.flushSettings(latestRevision);
  assert.equal((await repository.loadSettings()).volume, .7);
  assert.equal(player.snapshot().persistence.durableRevision, latestRevision);
  assert.equal(player.snapshot().persistence.dirtyRevision, latestRevision);
  assert.equal(player.snapshot().persistence.lastSaveError, null);
});

test("settings writer retains dirty state and reports quota as a typed failure", async () => {
  const repository = new MemoryMusicLibraryRepository();
  const originalSave = repository.saveSettings.bind(repository);
  const player = new MusicPlayerRuntime({ backend: new FakeBackend(), repository, objectUrl: fakeUrls });
  await player.initialize();
  repository.saveSettings = async () => {
    throw Object.assign(new Error("storage quota exceeded"), { name: "QuotaExceededError" });
  };
  player.settings.volume = .31;
  await assert.rejects(player.flushSettings(), error =>
    error?.name === "MusicSettingsWriteError"
      && error?.code === "SETTINGS_QUOTA_EXCEEDED"
      && error?.outcome === "FAILED_QUOTA"
      && error?.durable === false
  );
  const failed = player.snapshot().persistence;
  assert.ok(failed.dirtyRevision > failed.durableRevision);
  assert.equal(failed.lastSaveError.code, "SETTINGS_QUOTA_EXCEEDED");

  repository.saveSettings = originalSave;
  await player.flushSettings();
  assert.equal((await repository.loadSettings()).volume, .31);
  assert.equal(player.snapshot().persistence.dirtyRevision, player.snapshot().persistence.durableRevision);
});

test("track normalization is fixed before playback and does not move mid-track", async () => {
  const repository = new MemoryMusicLibraryRepository();
  const sourceFile = new Blob([new Uint8Array(4)], { type: "audio/wav" });
  Object.defineProperty(sourceFile, "name", { value: "norm.mp3" });
  repository.tracks = [{
    ...record("norm"),
    size: 4,
    lastModified: 0,
    duration: 10,
    blob: sourceFile,
    loudnessAnalysis: {
      version: LOUDNESS_ANALYSIS_VERSION,
      algorithm: LOUDNESS_ANALYSIS_ALGORITHM,
      trackId: "norm",
      integratedLufs: -24,
      truePeakDbtp: -12,
      samplePeakDbfs: -12,
      sourceSize: 4,
      sourceLastModified: 0,
      status: "DONE"
    }
  }];
  repository.settings = {
    enabled: true,
    currentTrackId: "norm",
    normalization: { enabled: true, targetLufs: -18, truePeakCeilingDbtp: -1, maxBoostDb: 12 }
  };
  const backend = new FakeBackend();
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    objectUrl: fakeUrls,
    resolveTrackSource: async () => ({ url: "memory:norm", needsRevoke: false, file: sourceFile })
  });
  await player.initialize();
  assert.equal(await player.playCurrent({ source: "normalization-test", modal: false }), true);
  assert.equal(backend.plays[0].options.trackNormalizationGainDb, 6);
  const fixedGain = player.trackNormalizationGainDb;
  await player.updateSettings({ normalization: { targetLufs: -10 } });
  assert.equal(player.trackNormalizationGainDb, fixedGain);
  assert.equal(player.handle.trackNormalizationGainDb, fixedGain);
  player.analysisStates.set("norm", "DONE");
  const changedFile = new Blob([new Uint8Array(5)], { type: "audio/wav" });
  await player.updateResolvedTrackMetadata(player.tracks[0], { file: changedFile });
  assert.equal(player.trackAnalysisState(player.tracks[0]), "STALE");
  assert.equal(player.desiredNormalizationGainDb, 0, "a changed source clears the desired boost");
  assert.equal(player.trackNormalizationGainDb, 0, "the old handle is acknowledged back to unity");
  assert.equal(backend.normalizationUpdates.at(-1).gainDb, 0);
  await player.stopCurrent();
});

test("stable playback admits ANALYZE CURRENT without treating the active handle as busy", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("stable-current")]);
  await repository.saveSettings({ enabled: true, currentTrackId: "stable-current" });
  const backend = new FakeBackend();
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    resolveTrackSource: async () => ({ url: "memory:stable-current", needsRevoke: false })
  });
  let analysisStarts = 0;
  player.analyzeTrackNow = async track => {
    analysisStarts += 1;
    return { status: "DONE", trackId: track.id };
  };
  await player.initialize();
  assert.equal(await player.playCurrent(), true);
  await waitForStablePlayback(player);
  assert.equal(player.playbackPriorityActive(), false);
  assert.equal(player.backgroundPlaybackPriorityActive(), true);
  const result = player.analyzeCurrentTrack();
  assert.equal(result.deferred, false);
  while (player.analysisSnapshot().running) await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(analysisStarts, 1);
  assert.equal(player.analysisSnapshot().activeTrackId, null);
  await player.dispose();
});

test("same-size and mtime replacement keeps distinct File owners but has only metadata-key proof", async () => {
  const originalFile = new Blob(["AAAA"]);
  const replacementFile = new Blob(["BBBB"]);
  const track = {
    id: "same-metadata-source",
    rootId: "root-meta",
    sourceRevision: 3,
    cacheEpoch: 1,
    lastModified: 7
  };
  const originalLease = createSourceLease(track, { file: originalFile, transport: "browser-file" });
  const replacementLease = createSourceLease(track, { file: replacementFile, transport: "browser-file" });
  assert.equal(await originalFile.text(), "AAAA");
  assert.equal(await replacementFile.text(), "BBBB");
  assert.notEqual(originalLease.openOwner, replacementLease.openOwner, "each playback lease pins its actual File/Blob object");
  assert.equal(loudnessSourceIdentitiesEqual(originalLease.verifiedIdentity, replacementLease.verifiedIdentity), true);
  assert.equal(originalLease.verificationLevel, "open-file-snapshot");
  assert.equal(replacementLease.verificationLevel, "open-file-snapshot");
  // Equal size/mtime keys cannot prove byte equality. This evidence records
  // the v1.1 metadata-freshness boundary; no full-content guarantee is made.
});

test("Native SourceLease carries registration generation and its track-scoped Range owner", () => {
  const identity = { known: true, size: 4, lastModified: null, kind: "native-file" };
  let currentGeneration = 8;
  const owner = createTauriMusicSourceOpenOwner({
    rootId: "native-root",
    registrationGeneration: 8,
    streamToken: "opaque-registration-token",
    trackId: "native-track",
    relativePath: "Album/song.mp3",
    transport: "loopback-http-stream",
    isCurrent: () => tauriMusicStreamTokenIsCurrent({
      token: "opaque-registration-token",
      expectedGeneration: 8,
      currentToken: "opaque-registration-token",
      currentGeneration
    })
  });
  const lease = createSourceLease({
    id: "native-track",
    rootId: "native-root",
    sourceRevision: 2,
    cacheEpoch: 5
  }, {
    url: "http://127.0.0.1/track/opaque-registration-token/Album-song",
    streamToken: "opaque-registration-token",
    registrationGeneration: 8,
    transport: "loopback-http-stream",
    sourceIdentity: identity,
    sourceIdentityVerified: true,
    openOwner: owner
  });
  const track = {
    id: "native-track",
    rootId: "native-root",
    sourceRevision: 2,
    cacheEpoch: 5
  };
  const analysis = {
    trackId: "native-track",
    sourceRevision: 2,
    cacheEpoch: 5,
    version: LOUDNESS_ANALYSIS_VERSION,
    algorithm: LOUDNESS_ANALYSIS_ALGORITHM,
    sourceIdentity: identity
  };
  assert.equal(lease.openOwner, owner);
  assert.equal(sourceLeaseIsVerified(lease), true);
  assert.equal(analysisMatchesSourceLease(track, analysis, lease, LOUDNESS_ANALYSIS_ALGORITHM), true);
  assert.deepEqual({
    rootId: owner.rootId,
    registrationGeneration: owner.registrationGeneration,
    trackId: owner.trackId,
    relativePath: owner.relativePath,
    transport: owner.transport
  }, {
    rootId: "native-root",
    registrationGeneration: 8,
    trackId: "native-track",
    relativePath: "Album/song.mp3",
    transport: "loopback-http-stream"
  });
  assert.equal(Object.isFrozen(owner), true);
  assert.equal(tauriMusicStreamTokenIsCurrent({
    token: owner.streamToken,
    expectedGeneration: owner.registrationGeneration,
    currentToken: owner.streamToken,
    currentGeneration: 8
  }), true);
  assert.equal(tauriMusicStreamTokenIsCurrent({
    token: owner.streamToken,
    expectedGeneration: owner.registrationGeneration,
    currentToken: owner.streamToken,
    currentGeneration: 9
  }), false);
  currentGeneration = 9;
  assert.equal(sourceLeaseIsVerified(lease), false, "a replaced Native registration invalidates its open owner");
  assert.equal(analysisMatchesSourceLease(track, analysis, lease, LOUDNESS_ANALYSIS_ALGORITHM), false);
});

test("successful playback resumes deferred current analysis after foreground admission is released", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("deferred-until-commit")]);
  await repository.saveSettings({ enabled: true, currentTrackId: "deferred-until-commit" });
  let releaseSource;
  const backend = new FakeBackend();
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    resolveTrackSource: async () => new Promise(resolve => {
      releaseSource = () => resolve({ url: "memory:deferred-until-commit", needsRevoke: false });
    })
  });
  let analysisStarts = 0;
  player.analyzeTrackNow = async () => {
    analysisStarts += 1;
    return { status: "DONE" };
  };
  await player.initialize();
  const playback = player.playCurrent({ source: "manual-select" });
  while (!releaseSource) await new Promise(resolve => setTimeout(resolve, 0));
  const deferred = player.analyzeCurrentTrack();
  assert.equal(deferred.deferred, true);
  releaseSource();
  assert.equal(await playback, true);
  for (let index = 0; index < 100 && analysisStarts < 1; index++) {
    await new Promise(resolve => setTimeout(resolve, 0));
  }
  assert.equal(analysisStarts, 1);
  await player.dispose();
});

test("same-handle playCurrent does not retain foreground admission for current analysis", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("same-handle")]);
  await repository.saveSettings({ enabled: true, currentTrackId: "same-handle" });
  const backend = new FakeBackend();
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    resolveTrackSource: async () => ({ url: "memory:same-handle", needsRevoke: false })
  });
  let analysisStarts = 0;
  player.analyzeTrackNow = async () => {
    analysisStarts += 1;
    return { status: "DONE" };
  };
  await player.initialize();
  assert.equal(await player.playCurrent(), true);
  await waitForStablePlayback(player);
  const handle = player.handle;
  assert.equal(await player.playCurrent(), true);
  assert.equal(player.handle, handle);
  assert.equal(player.foregroundPlaybackRequested, false);
  const result = player.analyzeCurrentTrack();
  assert.equal(result.deferred, false);
  for (let index = 0; index < 100 && analysisStarts < 1; index++) {
    await new Promise(resolve => setTimeout(resolve, 0));
  }
  assert.equal(analysisStarts, 1);
  await player.dispose();
});

test("normalization ON starts current-track analysis and applies its result to the same handle", async () => {
  const repository = new MemoryMusicLibraryRepository();
  const sourceIdentity = { known: true, size: 4, lastModified: 1, kind: "browser-file" };
  await repository.addTracks([{ ...record("toggle-current"), sourceIdentity }]);
  await repository.saveSettings({
    enabled: true,
    currentTrackId: "toggle-current",
    normalization: { enabled: false, targetLufs: -18, truePeakCeilingDbtp: -1, maxBoostDb: 12 }
  });
  const backend = new FakeBackend();
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    resolveTrackSource: async () => ({ url: "memory:toggle-current", needsRevoke: false, sourceIdentity, sourceIdentityVerified: true })
  });
  let releaseAnalysis;
  let analysisStarts = 0;
  player.analyzeTrackNow = (track, signal) => {
    analysisStarts += 1;
    return new Promise((resolve, reject) => {
      signal?.addEventListener("abort", () => reject(Object.assign(new Error("aborted"), { name: "AbortError" })), { once: true });
      releaseAnalysis = () => {
        const current = player.currentTrack();
        const result = {
          version: LOUDNESS_ANALYSIS_VERSION,
          algorithm: LOUDNESS_ANALYSIS_ALGORITHM,
          trackId: String(track.id),
          sourceRevision: current.sourceRevision || 0,
          cacheEpoch: current.cacheEpoch || 0,
          integratedLufs: -24,
          truePeakDbtp: -12,
          sourceIdentity,
          sourceSize: 4,
          sourceLastModified: 0,
          status: "DONE"
        };
        track.loudnessAnalysis = result;
        resolve(result);
      };
    });
  };
  await player.initialize();
  assert.equal(await player.playCurrent(), true);
  await waitForStablePlayback(player);
  const handle = player.handle;
  const element = handle.element;
  await player.updateSettings({ normalization: { enabled: true } });
  while (!releaseAnalysis) await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(analysisStarts, 1);
  assert.equal(player.handle, handle);
  assert.equal(backend.plays.length, 1);
  assert.equal(player.trackAnalysisState(player.currentTrack()), "ANALYZING");
  releaseAnalysis();
  while (player.analysisSnapshot().running) await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(player.handle, handle);
  assert.equal(player.handle.element, element);
  assert.equal(backend.plays.length, 1);
  assert.equal(backend.normalizationUpdates.at(-1).handle, handle);
  assert.equal(backend.normalizationUpdates.at(-1).gainDb, 6);
  assert.equal(player.trackNormalizationGainDb, 6);
  await player.dispose();
});

test("Normalization enabled across A-to-B playback switch analyzes the newly committed track", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("switch-a"), record("switch-b", 1)]);
  await repository.saveSettings({
    enabled: true,
    currentTrackId: "switch-a",
    normalization: { enabled: true }
  });
  const backend = new FakeBackend();
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    resolveTrackSource: async track => ({ url: `memory:${track.id}`, needsRevoke: false })
  });
  const analysisStarts = [];
  let finishB;
  player.analyzeTrackNow = (track, signal) => {
    analysisStarts.push(String(track.id));
    if (track.id === "switch-b") {
      return new Promise(resolve => { finishB = () => resolve(null); });
    }
    return new Promise((_resolve, reject) => {
      signal?.addEventListener("abort", () => reject(Object.assign(new Error("aborted"), { name: "AbortError" })), { once: true });
    });
  };

  await player.initialize();
  assert.equal(await player.playCurrent(), true);
  await waitForStablePlayback(player);
  while (!analysisStarts.includes("switch-a")) await new Promise(resolve => setTimeout(resolve, 0));

  assert.equal(await player.select("switch-b"), true);
  for (let index = 0; index < 100 && !finishB; index++) await new Promise(resolve => setTimeout(resolve, 0));
  assert.deepEqual(analysisStarts, ["switch-a", "switch-b"]);
  assert.equal(player.activeTrackId, "switch-b");
  assert.equal(player.trackAnalysisState(player.currentTrack()), "ANALYZING");

  finishB?.();
  while (player.analysisSnapshot().running) await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(backend.plays.length, 2, "analysis must not restart the newly committed playback");
  assert.equal(player.activeTrackId, "switch-b");
  await player.dispose();
});

test("normalization analysis adopts an identity learned after target capture", async () => {
  const identity = { known: true, size: 4, lastModified: 42, kind: "native-file" };
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([{
    ...record("late-analysis-identity"),
    sourceIdentity: { known: false, size: 4, lastModified: null, kind: "native-file" }
  }]);
  await repository.saveSettings({
    enabled: true,
    currentTrackId: "late-analysis-identity",
    normalization: { enabled: false, targetLufs: -18, truePeakCeilingDbtp: -1, maxBoostDb: 12 }
  });
  class AnalysisBackend extends FakeBackend {
    async decodeAudioSource() {
      return {
        sampleRate: 48000,
        numberOfChannels: 1,
        getChannelData: () => Float32Array.from({ length: 4800 }, () => .1)
      };
    }
  }
  let identityCalls = 0;
  const backend = new AnalysisBackend();
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    resolveTrackSource: async () => ({
      url: "asset://late-analysis-identity.mp3",
      transport: "asset-protocol",
      needsRevoke: false,
      sourceIdentity: null,
      refreshSourceIdentity: async () => {
        identityCalls += 1;
        return identity;
      }
    })
  });
  await player.initialize();
  assert.equal(await player.playCurrent(), true);
  await waitForStablePlayback(player);
  const handle = player.handle;
  await player.updateSettings({ normalization: { enabled: true } });
  while (player.analysisSnapshot().running) await new Promise(resolve => setTimeout(resolve, 0));

  assert.ok(identityCalls >= 2);
  assert.equal(player.handle, handle);
  assert.equal(backend.plays.length, 1);
  assert.equal(player.tracks[0].sourceIdentity.lastModified, identity.lastModified);
  const update = backend.normalizationUpdates.at(-1);
  assert.equal(update?.handle, handle);
  assert.equal(update?.gainDb, player.trackNormalizationGain(player.currentTrack()));
  await player.dispose();
});

test("pending playback re-evaluates Fresh normalization after OFF to ON", async () => {
  const identity = { known: true, size: 4, lastModified: 0, kind: "native-file" };
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([{
    ...record("pending-fresh"),
    sourceIdentity: identity,
    loudnessAnalysis: {
      version: LOUDNESS_ANALYSIS_VERSION,
      algorithm: LOUDNESS_ANALYSIS_ALGORITHM,
      trackId: "pending-fresh",
      sourceRevision: 0,
      cacheEpoch: 0,
      integratedLufs: -24,
      truePeakDbtp: -12,
      sourceIdentity: identity,
      sourceSize: 4,
      sourceLastModified: 0,
      status: "DONE"
    }
  }]);
  await repository.saveSettings({
    enabled: true,
    currentTrackId: "pending-fresh",
    normalization: { enabled: false, targetLufs: -18, truePeakCeilingDbtp: -1, maxBoostDb: 12 }
  });
  const backend = new FakeBackend();
  let releaseSource;
  let requireIdentity;
  let identityCalls = 0;
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    resolveTrackSource: async (_track, options) => {
      requireIdentity = options.requireSourceIdentity;
      return new Promise(resolve => {
        releaseSource = () => resolve({
          url: "memory:pending-fresh",
          needsRevoke: false,
          refreshSourceIdentity: async () => {
            identityCalls += 1;
            return identity;
          }
        });
      });
    }
  });
  await player.initialize();
  const playback = player.playCurrent();
  while (!releaseSource) await new Promise(resolve => setTimeout(resolve, 0));
  await player.updateSettings({ normalization: { enabled: true } });
  releaseSource();
  assert.equal(await playback, true);
  assert.equal(requireIdentity, false);
  assert.equal(identityCalls, 1);
  assert.equal(backend.plays.length, 1);
  assert.equal(backend.plays[0].options.trackNormalizationGainDb, 6);
  await player.dispose();
});

test("pending transport fallback reuses verified identity for Fresh normalization", async () => {
  const identity = { known: true, size: 4, lastModified: 0, kind: "native-file" };
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([{
    ...record("pending-transport-fallback"),
    sourceIdentity: identity,
    loudnessAnalysis: {
      version: LOUDNESS_ANALYSIS_VERSION,
      algorithm: LOUDNESS_ANALYSIS_ALGORITHM,
      trackId: "pending-transport-fallback",
      sourceRevision: 0,
      cacheEpoch: 0,
      integratedLufs: -24,
      truePeakDbtp: -12,
      sourceIdentity: identity,
      sourceSize: 4,
      sourceLastModified: 0,
      status: "DONE"
    }
  }]);
  await repository.saveSettings({
    enabled: true,
    currentTrackId: "pending-transport-fallback",
    normalization: { enabled: false, targetLufs: -18, truePeakCeilingDbtp: -1, maxBoostDb: 12 }
  });
  const backend = new FakeBackend();
  const originalPlay = backend.play.bind(backend);
  backend.play = async (url, options) => {
    if (url === "loopback:pending-transport-fallback") throw new Error("loopback playback failed");
    return originalPlay(url, options);
  };
  let releaseSource;
  let requireIdentity;
  let identityCalls = 0;
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    resolveTrackSource: async (_track, options) => {
      requireIdentity = options.requireSourceIdentity;
      return new Promise(resolve => {
        releaseSource = () => resolve({
          url: "loopback:pending-transport-fallback",
          transport: "loopback-http-stream",
          needsRevoke: false,
          refreshSourceIdentity: async () => {
            identityCalls += 1;
            return identity;
          },
          fallback: {
            url: "asset://pending-transport-fallback.mp3",
            transport: "asset-protocol",
            needsRevoke: false
          }
        });
      });
    }
  });
  await player.initialize();
  const playback = player.playCurrent();
  while (!releaseSource) await new Promise(resolve => setTimeout(resolve, 0));
  await player.updateSettings({ normalization: { enabled: true } });
  releaseSource();

  assert.equal(await playback, true);
  assert.equal(requireIdentity, false);
  assert.equal(identityCalls, 1);
  assert.equal(backend.plays.length, 1);
  assert.equal(backend.plays[0].url, "asset://pending-transport-fallback.mp3");
  assert.equal(backend.plays[0].options.trackNormalizationGainDb, 6);
  assert.equal(player.trackNormalizationGainDb, 6);
  await player.dispose();
});

test("pending asset fallback without an identity verifier skips stale cached normalization", async () => {
  const identity = { known: true, size: 4, lastModified: 0, kind: "native-file" };
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([{
    ...record("pending-asset-fallback"),
    sourceIdentity: identity,
    loudnessAnalysis: {
      version: LOUDNESS_ANALYSIS_VERSION,
      algorithm: LOUDNESS_ANALYSIS_ALGORITHM,
      trackId: "pending-asset-fallback",
      sourceRevision: 0,
      cacheEpoch: 0,
      integratedLufs: -24,
      truePeakDbtp: -12,
      sourceIdentity: identity,
      sourceSize: 4,
      sourceLastModified: 0,
      status: "DONE"
    }
  }]);
  await repository.saveSettings({
    enabled: true,
    currentTrackId: "pending-asset-fallback",
    normalization: { enabled: false, targetLufs: -18, truePeakCeilingDbtp: -1, maxBoostDb: 12 }
  });
  const backend = new FakeBackend();
  let releaseSource;
  let requireIdentity;
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    resolveTrackSource: async (_track, options) => {
      requireIdentity = options.requireSourceIdentity;
      return new Promise(resolve => {
        releaseSource = () => resolve({
          url: "asset://pending-asset-fallback.mp3",
          assetPath: "C:\\Music\\pending-asset-fallback.mp3",
          transport: "asset-protocol",
          needsRevoke: false
        });
      });
    }
  });
  await player.initialize();
  const playback = player.playCurrent();
  while (!releaseSource) await new Promise(resolve => setTimeout(resolve, 0));
  await player.updateSettings({ normalization: { enabled: true } });
  releaseSource();

  assert.equal(await playback, true);
  assert.equal(requireIdentity, false);
  assert.equal(backend.plays[0].options.trackNormalizationGainDb, 0);
  assert.ok(backend.normalizationUpdates.every(update => update.gainDb === 0));
  assert.equal(player.trackNormalizationGainDb, 0);
  await player.dispose();
});

test("pending backend playback re-evaluates Fresh normalization before commit", async () => {
  const identity = { known: true, size: 4, lastModified: 0, kind: "native-file" };
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([{
    ...record("pending-backend-fresh"),
    sourceIdentity: identity,
    loudnessAnalysis: {
      version: LOUDNESS_ANALYSIS_VERSION,
      algorithm: LOUDNESS_ANALYSIS_ALGORITHM,
      trackId: "pending-backend-fresh",
      sourceRevision: 0,
      cacheEpoch: 0,
      integratedLufs: -24,
      truePeakDbtp: -12,
      sourceIdentity: identity,
      sourceSize: 4,
      sourceLastModified: 0,
      status: "DONE"
    }
  }]);
  await repository.saveSettings({
    enabled: true,
    currentTrackId: "pending-backend-fresh",
    normalization: { enabled: false, targetLufs: -18, truePeakCeilingDbtp: -1, maxBoostDb: 12 }
  });
  let releaseBackend;
  let identityCalls = 0;
  class DelayedBackend extends FakeBackend {
    async play(url, options) {
      return new Promise(resolve => {
        releaseBackend = () => {
          const element = {
            paused: false,
            currentTime: 0,
            duration: 10,
            play: async () => { element.paused = false; },
            pause: () => { element.paused = true; }
          };
          const handle = { url, options, element, ended: false };
          this.plays.push(handle);
          resolve(handle);
        };
      });
    }
  }
  const backend = new DelayedBackend();
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    resolveTrackSource: async () => ({
      url: "memory:pending-backend-fresh",
      needsRevoke: false,
      refreshSourceIdentity: async () => {
        identityCalls += 1;
        return identity;
      }
    })
  });
  await player.initialize();
  const playback = player.playCurrent();
  while (!releaseBackend) await new Promise(resolve => setTimeout(resolve, 0));
  await player.updateSettings({ normalization: { enabled: true } });
  releaseBackend();
  assert.equal(await playback, true);
  assert.equal(identityCalls, 1);
  assert.equal(backend.plays.length, 1);
  assert.equal(backend.plays[0].options.trackNormalizationGainDb, 0);
  assert.equal(backend.normalizationUpdates.at(-1).gainDb, 6);
  assert.equal(player.handle.trackNormalizationGainDb, 6);
  await player.dispose();
});

test("Fresh cached normalization applies on ON and OFF without recreating playback", async () => {
  const identity = { known: true, size: 4, lastModified: 0, kind: "native-file" };
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([{
    ...record("fresh-toggle"),
    sourceIdentity: identity,
    loudnessAnalysis: {
      version: LOUDNESS_ANALYSIS_VERSION,
      algorithm: LOUDNESS_ANALYSIS_ALGORITHM,
      trackId: "fresh-toggle",
      sourceRevision: 0,
      cacheEpoch: 0,
      integratedLufs: -24,
      truePeakDbtp: -12,
      sourceIdentity: identity,
      sourceSize: 4,
      sourceLastModified: 0,
      status: "DONE"
    }
  }]);
  await repository.saveSettings({
    enabled: true,
    currentTrackId: "fresh-toggle",
    normalization: { enabled: false, targetLufs: -18, truePeakCeilingDbtp: -1, maxBoostDb: 12 }
  });
  const backend = new FakeBackend();
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    resolveTrackSource: async () => ({
      url: "memory:fresh-toggle",
      needsRevoke: false,
      sourceIdentity: identity,
      sourceIdentityVerified: true
    })
  });
  let analysisStarts = 0;
  player.analyzeTrackNow = async () => { analysisStarts += 1; };
  await player.initialize();
  assert.equal(await player.playCurrent(), true);
  await waitForStablePlayback(player);
  const handle = player.handle;
  await player.updateSettings({ normalization: { enabled: true } });
  assert.equal(analysisStarts, 0);
  assert.equal(backend.plays.length, 1);
  assert.equal(backend.normalizationUpdates.at(-1).gainDb, 6);
  const openOwner = player.activeSourceLease.openOwner;
  const applyGain = backend.setTrackNormalizationGain.bind(backend);
  let rejectNextGain = true;
  backend.setTrackNormalizationGain = (targetHandle, gainDb, options = {}) => {
    const lease = options.lease;
    if (rejectNextGain) {
      rejectNextGain = false;
      backend.normalizationUpdates.push({ handle: targetHandle, gainDb, options });
      return {
        accepted: false,
        handle: targetHandle,
        openOwner: lease?.openOwner,
        trackId: lease?.trackId,
        sourceRevision: lease?.sourceRevision,
        cacheEpoch: lease?.cacheEpoch,
        playbackGeneration: options.playbackGeneration,
        gainDb
      };
    }
    return applyGain(targetHandle, gainDb, options);
  };
  await player.updateSettings({ normalization: { targetLufs: -12 } });
  assert.equal(player.desiredNormalizationGainDb, 11);
  assert.equal(player.trackNormalizationGainDb, 6, "a missing audio ack cannot advance appliedGain");
  assert.equal(player.handle.trackNormalizationGainDb, 6);
  assert.equal(backend.normalizationUpdates.at(-1).options.lease.openOwner, openOwner);
  await player.updateSettings({ normalization: { targetLufs: -10 } });
  assert.equal(player.trackNormalizationGainDb, 11);
  assert.equal(player.handle.trackNormalizationGainDb, 11);
  assert.equal(backend.normalizationUpdates.at(-1).options.lease.openOwner, openOwner);
  await player.updateSettings({ normalization: { enabled: false } });
  assert.equal(backend.plays.length, 1);
  assert.equal(backend.normalizationUpdates.at(-1).handle, handle);
  assert.equal(backend.normalizationUpdates.at(-1).gainDb, 0);
  assert.equal(player.trackNormalizationGainDb, 0);
  await player.dispose();
});

test("stopped normalization settings stay dormant until an explicit analysis demand", async () => {
  const repository = new MemoryMusicLibraryRepository();
  const sourceFile = file("stopped-normalization.mp3", "stopped-normalization.mp3", 4, 3);
  await repository.addTracks([{
    ...record("stopped-normalization"),
    duration: 0,
    blob: sourceFile,
    sourceIdentity: { known: true, size: 4, lastModified: 3, kind: "browser-file" },
    sourceRevision: 0,
    cacheEpoch: 0
  }]);
  const backend = new FakeBackend();
  let resolverCalls = 0;
  let decodeCalls = 0;
  backend.decodeAudioSource = async () => {
    decodeCalls += 1;
    return { sampleRate: 48000, numberOfChannels: 1, getChannelData: () => new Float32Array([.1]) };
  };
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    resolveTrackSource: async () => {
      resolverCalls += 1;
      return {
        url: "blob:stopped-normalization",
        file: sourceFile,
        transport: "browser-file",
        sourceIdentity: { known: true, size: 4, lastModified: 3, kind: "browser-file" },
        sourceIdentityVerified: true,
        needsRevoke: false
      };
    }
  });
  await player.initialize();
  await player.updateSettings({ normalization: { enabled: true } });
  await player.updateSettings({ normalization: { targetLufs: -12, truePeakCeilingDbtp: -1 } });
  await new Promise(resolve => setTimeout(resolve, 25));
  assert.equal(player.handle, null);
  assert.equal(player.analysisStartTimer, null);
  assert.equal(player.analysisSnapshot().queued, 0);
  assert.equal(player.analysisJobScheduler.snapshot().active.length, 0);
  assert.equal(resolverCalls, 0, "stopped settings edits must not resolve a source");
  assert.equal(decodeCalls, 0, "stopped settings edits must not decode or hot-loop");

  player.analyzeAllTracks();
  while (player.analysisSnapshot().running) await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(resolverCalls, 1, "an explicit manual demand admits one stopped analysis");
  assert.equal(decodeCalls, 1);
  assert.equal((await repository.listTracks())[0].loudnessAnalysis.status, "DONE");
  await player.dispose();
});

test("blocked normalization job remains terminal until eligibility changes", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("blocked-normalization")]);
  await repository.saveSettings({ enabled: true, currentTrackId: "blocked-normalization" });
  const backend = new FakeBackend();
  let resolverCalls = 0;
  let decodeCalls = 0;
  backend.decodeAudioSource = async () => {
    decodeCalls += 1;
    throw new Error("unstable playback must not decode");
  };
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    resolveTrackSource: async () => {
      resolverCalls += 1;
      return { url: "memory:blocked-normalization", needsRevoke: false };
    }
  });
  await player.initialize();
  assert.equal(await player.playCurrent(), true);
  await waitForStablePlayback(player);
  const isStablePlaybackForTrack = player.isStablePlaybackForTrack.bind(player);
  let stabilityChecks = 0;
  player.isStablePlaybackForTrack = trackId => {
    stabilityChecks += 1;
    return stabilityChecks === 1 && isStablePlaybackForTrack(trackId);
  };
  player.startAnalysis({
    trackIds: ["blocked-normalization"],
    missingOnly: false,
    requestKind: "normalization",
    automatic: false
  });
  while (player.analysisWorkerPromise) await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(stabilityChecks, 2, "the job passed request admission and was then blocked before execution");
  assert.equal(player.analysisJobScheduler.isBlocked(player.activeTrack(), LOUDNESS_ANALYSIS_ALGORITHM), "playback-not-stable");
  assert.equal(player.analysisSnapshot().queued, 1, "normalization demand remains explicitly deferred");
  await new Promise(resolve => setTimeout(resolve, 35));
  player.notifyPlaybackIdle();
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(player.analysisJobScheduler.snapshot().active.length, 0);
  assert.equal(resolverCalls, 1, "unchanged blocked eligibility cannot restart source acquisition");
  assert.equal(decodeCalls, 0, "unchanged blocked eligibility cannot spin a decode job");
  await player.dispose();
});

test("cache clear advances epoch, reconciles playback to unity, and waits for explicit reanalysis", async () => {
  const identity = { known: true, size: 4, lastModified: 11, kind: "browser-file" };
  const sourceFile = file("cache-clear.mp3", "cache-clear.mp3", 4, 11);
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([{
    ...record("cache-clear"),
    sourceIdentity: identity,
    sourceRevision: 0,
    cacheEpoch: 0,
    loudnessAnalysis: {
      version: LOUDNESS_ANALYSIS_VERSION,
      algorithm: LOUDNESS_ANALYSIS_ALGORITHM,
      trackId: "cache-clear",
      sourceRevision: 0,
      cacheEpoch: 0,
      sourceIdentity: identity,
      integratedLufs: -24,
      truePeakDbtp: -12,
      status: "DONE"
    }
  }]);
  await repository.saveSettings({
    enabled: true,
    currentTrackId: "cache-clear",
    normalization: { enabled: true, targetLufs: -18, truePeakCeilingDbtp: -1, maxBoostDb: 12 }
  });
  const backend = new FakeBackend();
  let decodeCalls = 0;
  backend.decodeAudioSource = async () => {
    decodeCalls += 1;
    return { sampleRate: 48000, numberOfChannels: 1, getChannelData: () => new Float32Array([.1]) };
  };
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    resolveTrackSource: async () => ({
      url: "blob:cache-clear",
      file: sourceFile,
      transport: "browser-file",
      sourceIdentity: identity,
      sourceIdentityVerified: true,
      needsRevoke: false
    })
  });
  await player.initialize();
  assert.equal(await player.playCurrent(), true);
  assert.equal(backend.plays[0].options.trackNormalizationGainDb, 6);
  assert.equal(player.handle.trackNormalizationGainDb, 6);

  assert.equal(await player.clearLoudnessAnalysisCache(), true);
  let stored = (await repository.listTracks())[0];
  assert.equal(stored.cacheEpoch, 1);
  assert.equal(stored.sourceRevision, 0);
  assert.equal(stored.duration, 10);
  assert.equal(stored.loudnessAnalysis, null);
  assert.equal(player.activeSourceLease.cacheEpoch, 1);
  assert.equal(player.desiredNormalizationGainDb, 0);
  assert.equal(player.trackNormalizationGainDb, 0);
  assert.equal(player.handle.trackNormalizationGainDb, 0);
  assert.equal(backend.normalizationUpdates.at(-1).gainDb, 0);
  assert.equal(decodeCalls, 0, "cache clearing must not refill the active source automatically");

  await player.stopCurrent();
  player.startBackgroundAnalysis({ delayMs: 60_000 });
  assert.ok(player.analysisStartTimer);
  assert.equal(await player.clearLoudnessAnalysisCache(), true);
  assert.equal(player.analysisStartTimer, null);
  assert.equal(player.analysisIdleRequested, false);
  await new Promise(resolve => setTimeout(resolve, 5));
  assert.equal(decodeCalls, 0, "a cancelled idle timer cannot refill after cache clear");
  assert.equal(player.analysisSnapshot().queued, 0);

  player.analyzeAllTracks();
  while (player.analysisSnapshot().running) await new Promise(resolve => setTimeout(resolve, 0));
  stored = (await repository.listTracks())[0];
  assert.equal(decodeCalls, 1, "an explicit stopped manual request can regenerate analysis");
  assert.equal(stored.cacheEpoch, 2);
  assert.equal(stored.loudnessAnalysis.status, "DONE");
  assert.equal(stored.loudnessAnalysis.cacheEpoch, 2);
  await player.dispose();
});

test("cache clear retains resolver ownership and admits a new job only after physical drain", async () => {
  const identity = { known: true, size: 4, lastModified: 21, kind: "browser-file" };
  const sourceFile = file("cleanup-drain.mp3", "cleanup-drain.mp3", 4, 21);
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([{
    ...record("cleanup-drain"),
    sourceIdentity: identity,
    sourceRevision: 0,
    cacheEpoch: 0
  }]);
  const resolverCalls = [];
  let releaseFirstResolver;
  let decodeCalls = 0;
  const player = new MusicPlayerRuntime({
    repository,
    backend: {
      decodeAudioSource: async () => {
        decodeCalls += 1;
        return { sampleRate: 48000, numberOfChannels: 1, getChannelData: () => new Float32Array([.1]) };
      }
    },
    resolveTrackSource: async () => {
      resolverCalls.push(resolverCalls.length + 1);
      if (resolverCalls.length === 1) {
        return new Promise(resolve => {
          releaseFirstResolver = () => resolve({
            url: "blob:cleanup-drain",
            file: sourceFile,
            transport: "browser-file",
            sourceIdentity: identity,
            sourceIdentityVerified: true,
            needsRevoke: false
          });
        });
      }
      return {
        url: "blob:cleanup-drain",
        file: sourceFile,
        transport: "browser-file",
        sourceIdentity: identity,
        sourceIdentityVerified: true,
        needsRevoke: false
      };
    }
  });
  await player.initialize();
  player.startAnalysis({ trackIds: ["cleanup-drain"], missingOnly: false, force: true });
  while (!releaseFirstResolver) await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(player.analysisCleanupOwners.size, 1);

  assert.equal(await player.clearLoudnessAnalysisCache(), true);
  assert.equal((await repository.listTracks())[0].cacheEpoch, 1);
  assert.equal(player.analysisCleanupOwners.size, 1, "clear must retain the unresolved source owner");
  player.analyzeAllTracks();
  assert.equal(player.analysisSnapshot().queued, 1, "manual demand stays queued behind physical cleanup");
  await new Promise(resolve => setTimeout(resolve, 5));
  assert.deepEqual(resolverCalls, [1], "the same-root source resolver cannot overlap before drain");
  assert.equal(decodeCalls, 0);

  releaseFirstResolver();
  await waitForCondition(() => resolverCalls.length === 2, "new resolver did not start after the old owner drained");
  while (player.analysisSnapshot().running) await new Promise(resolve => setTimeout(resolve, 0));
  const stored = (await repository.listTracks())[0];
  assert.equal(decodeCalls, 1);
  assert.equal(stored.cacheEpoch, 1);
  assert.equal(stored.loudnessAnalysis.status, "DONE");
  assert.equal(stored.loudnessAnalysis.cacheEpoch, 1);
  await player.dispose();
});

test("turning Normalization off cancels its analysis, resets live gain, and retains manual work", async () => {
  const repository = new MemoryMusicLibraryRepository();
  const sourceIdentity = { known: true, size: 4, lastModified: 1, kind: "browser-file" };
  await repository.addTracks([{ ...record("off-current"), sourceIdentity }, { ...record("manual-other", 1), sourceIdentity }]);
  await repository.saveSettings({
    enabled: true,
    currentTrackId: "off-current",
    normalization: { enabled: true }
  });
  const backend = new FakeBackend();
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    resolveTrackSource: async track => ({ url: `memory:${track.id}`, needsRevoke: false, sourceIdentity, sourceIdentityVerified: true })
  });
  const analysisStarts = [];
  let normalizationSignal;
  player.analyzeTrackNow = (track, signal) => {
    analysisStarts.push(String(track.id));
    if (track.id === "off-current") {
      normalizationSignal = signal;
      return new Promise((_resolve, reject) => {
        signal?.addEventListener("abort", () => reject(Object.assign(new Error("aborted"), { name: "AbortError" })), { once: true });
      });
    }
    return Promise.resolve(null);
  };

  await player.initialize();
  assert.equal(await player.playCurrent(), true);
  await waitForStablePlayback(player);
  while (!normalizationSignal) await new Promise(resolve => setTimeout(resolve, 0));
  const activeHandle = player.handle;
  player.applyNormalizationGainToHandle(activeHandle, 4);
  const manualRequest = player.startAnalysis({
    trackIds: ["manual-other"],
    missingOnly: false,
    force: true,
    currentFirst: true
  });
  assert.equal(manualRequest.deferred, true);

  await player.updateSettings({ normalization: { enabled: false } });
  assert.equal(normalizationSignal.aborted, true);
  assert.deepEqual(player.manualAnalysisRequest?.trackIds, ["manual-other"]);
  assert.equal(player.analysisSnapshot().deferred, true);
  assert.equal(player.analysisSnapshot().queued, 1);
  assert.equal(player.trackAnalysisState(player.currentTrack()), "UNKNOWN");
  assert.equal(backend.normalizationUpdates.at(-1).handle, activeHandle);
  assert.equal(backend.normalizationUpdates.at(-1).gainDb, 0);
  assert.equal(player.trackNormalizationGainDb, 0);
  assert.equal(activeHandle.trackNormalizationGainDb, 0);
  while (player.analysisSnapshot().running) await new Promise(resolve => setTimeout(resolve, 0));
  assert.deepEqual(analysisStarts, ["off-current"]);

  await player.stopCurrent();
  while (player.analysisSnapshot().running || !analysisStarts.includes("manual-other")) {
    await new Promise(resolve => setTimeout(resolve, 0));
  }
  assert.deepEqual(analysisStarts, ["off-current", "manual-other"]);
  assert.equal(backend.plays.length, 1, "cancellation and resumed manual analysis must not restart playback");
  await player.dispose();
});

test("late normalization analysis cannot apply an old track's gain to a replacement handle", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("old-track", 0), record("new-track", 1)]);
  await repository.saveSettings({
    enabled: true,
    currentTrackId: "old-track",
    normalization: { enabled: false, targetLufs: -18, truePeakCeilingDbtp: -1, maxBoostDb: 12 }
  });
  const backend = new FakeBackend();
  let releaseAnalysis;
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    resolveTrackSource: async track => ({ url: `memory:${track.id}`, needsRevoke: false })
  });
  player.analyzeTrackNow = (track, signal) => new Promise((resolve, reject) => {
    signal?.addEventListener("abort", () => reject(Object.assign(new Error("aborted"), { name: "AbortError" })), { once: true });
    releaseAnalysis = () => {
      const result = {
        version: LOUDNESS_ANALYSIS_VERSION,
        algorithm: LOUDNESS_ANALYSIS_ALGORITHM,
        trackId: String(track.id),
        integratedLufs: -24,
        truePeakDbtp: -12,
        sourceIdentity: { known: true, size: 4, lastModified: 0, kind: "file" },
        sourceSize: 4,
        sourceLastModified: 0,
        status: "DONE"
      };
      track.loudnessAnalysis = result;
      resolve(result);
    };
  });
  await player.initialize();
  assert.equal(await player.playCurrent(), true);
  await waitForStablePlayback(player);
  await player.updateSettings({ normalization: { enabled: true } });
  while (!releaseAnalysis) await new Promise(resolve => setTimeout(resolve, 0));
  const oldHandle = player.handle;
  const switching = player.select("new-track");
  assert.equal(await switching, true);
  assert.equal(player.activeTrackId, "new-track");
  releaseAnalysis();
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.ok(backend.normalizationUpdates
    .filter(update => update.handle === oldHandle)
    .every(update => update.gainDb === 0), "a stale analysis owner may reset the old handle to unity but cannot apply a boost");
  assert.equal(player.handle.trackNormalizationGainDb || 0, 0);
  await player.dispose();
});

test("Normalization-on playback commit requests UNKNOWN, STALE, and retryable ERROR analysis after stable playback", async t => {
  for (const initialState of ["UNKNOWN", "STALE", "STALE_AFTER_DONE", "RETRYABLE_ERROR"]) {
    await t.test(initialState, async () => {
      const repository = new MemoryMusicLibraryRepository();
      const selected = record("auto-current");
      if (initialState === "STALE" || initialState === "STALE_AFTER_DONE") {
        selected.loudnessAnalysis = {
          status: "DONE",
          version: 0,
          algorithm: "old-analysis"
        };
      } else if (initialState === "RETRYABLE_ERROR") {
        const identity = { known: true, size: 4, lastModified: 0, kind: "native-file" };
        selected.sourceIdentity = identity;
        selected.loudnessAnalysis = {
          status: "ERROR",
          retryable: true,
          version: LOUDNESS_ANALYSIS_VERSION,
          algorithm: LOUDNESS_ANALYSIS_ALGORITHM,
          trackId: "auto-current",
          sourceIdentity: identity
        };
      }
      await repository.addTracks([selected, record("other", 1)]);
      await repository.saveSettings({
        enabled: true,
        currentTrackId: "auto-current",
        normalization: { enabled: true }
      });
      const backend = new FakeBackend();
      const basePlay = backend.play.bind(backend);
      let signalPlaybackStarted;
      const playbackStarted = new Promise(resolve => { signalPlaybackStarted = resolve; });
      let releaseBackendPlay;
      backend.play = async (...args) => {
        signalPlaybackStarted();
        await new Promise(resolve => { releaseBackendPlay = resolve; });
        return basePlay(...args);
      };
      const player = new MusicPlayerRuntime({
        backend,
        repository,
        resolveTrackSource: async track => ({ url: `memory:${track.id}`, needsRevoke: false })
      });
      const analyzedTrackIds = [];
      let stableAtAnalysisStart = false;
      let finishAnalysis;
      player.analyzeTrackNow = track => {
        analyzedTrackIds.push(String(track.id));
        stableAtAnalysisStart = player.isStablePlaybackForTrack(track.id);
        return new Promise(resolve => { finishAnalysis = resolve; });
      };
      await player.initialize();
      if (initialState === "STALE_AFTER_DONE") player.analysisStates.set("auto-current", "DONE");
      try {
        const playback = player.playCurrent();
        await playbackStarted;
        assert.deepEqual(analyzedTrackIds, [], "analysis I/O must not start while backend.play is pending");
        assert.equal(player.pendingPlayback?.trackId, "auto-current");

        releaseBackendPlay();
        assert.equal(await playback, true, "playback commit must not wait for analysis");
        await waitForStablePlayback(player);
        for (let attempt = 0; attempt < 100 && !analyzedTrackIds.length; attempt++) {
          await new Promise(resolve => setTimeout(resolve, 0));
        }

        assert.deepEqual(analyzedTrackIds, ["auto-current"]);
        assert.equal(stableAtAnalysisStart, true);
        assert.equal(player.analysisSnapshot().running, true);
        assert.equal(player.activeTrackId, "auto-current");
      } finally {
        releaseBackendPlay?.();
        finishAnalysis?.(null);
        await player.dispose();
      }
    });
  }
});

test("current-track analysis resumes after the previous handle stop settles", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("stop-old", 0), record("stop-new", 1)]);
  await repository.saveSettings({
    enabled: true,
    currentTrackId: "stop-old",
    normalization: { enabled: false }
  });
  const backend = new FakeBackend();
  const baseStop = backend.stop.bind(backend);
  let oldHandle = null;
  let releaseOldStop;
  backend.stop = async (handle, options) => {
    if (handle === oldHandle) await new Promise(resolve => { releaseOldStop = resolve; });
    return baseStop(handle, options);
  };
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    objectUrl: fakeUrls,
    resolveTrackSource: async track => ({ url: `memory:${track.id}`, needsRevoke: false })
  });
  const analyzed = [];
  let signalAnalysisStarted;
  const analysisStarted = new Promise(resolve => { signalAnalysisStarted = resolve; });
  let releaseAnalysis;
  player.analyzeTrackNow = track => {
    analyzed.push(String(track.id));
    signalAnalysisStarted();
    return new Promise(resolve => { releaseAnalysis = resolve; });
  };
  await player.initialize();
  assert.equal(await player.playCurrent(), true);
  oldHandle = player.handle;
  player.settings.normalization.enabled = true;

  assert.equal(await player.select("stop-new"), true);
  const newHandle = player.handle;
  assert.equal(player.activeTrackId, "stop-new");
  assert.equal(analyzed.length, 0, "the old handle remains an I/O owner until stop settles");
  assert.equal(player.trackAnalysisState(player.currentTrack()), "DEFERRED");
  assert.equal(player.analysisSnapshot().activeTrackId, null);
  assert.equal(player.analysisSnapshot().deferred, true);
  for (let index = 0; index < 100 && !releaseOldStop; index++) await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(typeof releaseOldStop, "function");

  releaseOldStop();
  const resumed = await Promise.race([
    analysisStarted.then(() => true),
    new Promise(resolve => setTimeout(() => resolve(false), 100))
  ]);
  assert.equal(resumed, true);
  assert.deepEqual(analyzed, ["stop-new"]);
  assert.equal(player.handle, newHandle);
  assert.equal(player.activeTrackId, "stop-new");
  assert.equal(backend.plays.length, 2);
  assert.deepEqual(backend.stops, [oldHandle]);

  releaseAnalysis(null);
  while (player.analysisSnapshot().running) await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(backend.plays.length, 2, "analysis resumption must not restart playback");
  assert.equal(backend.stops.length, 1, "analysis resumption must not stop playback");
  await player.dispose();
});

test("Normalization-on commit reuses Fresh analysis without starting another decode", async () => {
  const identity = { known: true, size: 4, lastModified: 0, kind: "native-file" };
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([{
    ...record("auto-fresh"),
    sourceIdentity: identity,
    loudnessAnalysis: {
      version: LOUDNESS_ANALYSIS_VERSION,
      algorithm: LOUDNESS_ANALYSIS_ALGORITHM,
      trackId: "auto-fresh",
      sourceRevision: 0,
      cacheEpoch: 0,
      integratedLufs: -24,
      truePeakDbtp: -12,
      sourceIdentity: identity,
      sourceSize: 4,
      sourceLastModified: 0,
      status: "DONE"
    }
  }]);
  await repository.saveSettings({
    enabled: true,
    currentTrackId: "auto-fresh",
    normalization: { enabled: true, targetLufs: -18, truePeakCeilingDbtp: -1, maxBoostDb: 12 }
  });
  const backend = new FakeBackend();
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    resolveTrackSource: async () => ({
      url: "memory:auto-fresh",
      sourceIdentity: identity,
      sourceIdentityVerified: true,
      needsRevoke: false
    })
  });
  let analysisStarts = 0;
  player.analyzeTrackNow = async () => { analysisStarts += 1; };
  await player.initialize();
  assert.equal(await player.playCurrent(), true);
  await waitForStablePlayback(player);
  assert.equal(analysisStarts, 0);
  assert.equal(backend.plays[0].options.trackNormalizationGainDb, 6);
  assert.equal(player.trackNormalizationGainDb, 6);
  await player.dispose();
});

test("Normalization-on commit does not automatically retry a matching permanent analysis error", async () => {
  const identity = { known: true, size: 4, lastModified: 0, kind: "native-file" };
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([{
    ...record("auto-terminal"),
    sourceIdentity: identity,
    loudnessAnalysis: {
      status: "ERROR",
      retryable: false,
      code: "analysis-invalid-format",
      version: LOUDNESS_ANALYSIS_VERSION,
      algorithm: LOUDNESS_ANALYSIS_ALGORITHM,
      trackId: "auto-terminal",
      sourceIdentity: identity
    }
  }]);
  await repository.saveSettings({
    enabled: true,
    currentTrackId: "auto-terminal",
    normalization: { enabled: true }
  });
  const player = new MusicPlayerRuntime({
    backend: new FakeBackend(),
    repository,
    resolveTrackSource: async () => ({
      url: "memory:auto-terminal",
      sourceIdentity: identity,
      sourceIdentityVerified: true,
      needsRevoke: false
    })
  });
  let analysisStarts = 0;
  player.analyzeTrackNow = async () => { analysisStarts += 1; };
  await player.initialize();
  assert.equal(player.trackAnalysisState(player.currentTrack()), "ERROR");
  assert.equal(await player.playCurrent(), true);
  await waitForStablePlayback(player);
  assert.equal(await player.playCurrent({ force: true }), true);
  await waitForStablePlayback(player);
  assert.equal(analysisStarts, 0);
  assert.equal(player.trackAnalysisState(player.currentTrack()), "ERROR");
  await player.dispose();
});

test("automatic current analysis demand requires Normalization and a successful enabled playback commit", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("auto-off")]);
  await repository.saveSettings({
    enabled: true,
    currentTrackId: "auto-off",
    normalization: { enabled: false }
  });
  const offPlayer = new MusicPlayerRuntime({
    backend: new FakeBackend(),
    repository,
    resolveTrackSource: async () => ({ url: "memory:auto-off", needsRevoke: false })
  });
  let offAnalysisStarts = 0;
  offPlayer.analyzeTrackNow = async () => { offAnalysisStarts += 1; };
  await offPlayer.initialize();
  assert.equal(await offPlayer.playCurrent(), true);
  await waitForStablePlayback(offPlayer);
  assert.equal(offAnalysisStarts, 0);
  await offPlayer.dispose();

  const disabledRepository = new MemoryMusicLibraryRepository();
  await disabledRepository.addTracks([record("auto-disabled")]);
  await disabledRepository.saveSettings({
    enabled: false,
    currentTrackId: "auto-disabled",
    normalization: { enabled: true }
  });
  const disabledPlayer = new MusicPlayerRuntime({ backend: new FakeBackend(), repository: disabledRepository });
  let disabledAnalysisStarts = 0;
  disabledPlayer.analyzeTrackNow = async () => { disabledAnalysisStarts += 1; };
  await disabledPlayer.initialize();
  assert.equal(await disabledPlayer.playCurrent(), false);
  assert.equal(disabledAnalysisStarts, 0);
  await disabledPlayer.dispose();

  const emptyRepository = new MemoryMusicLibraryRepository();
  await emptyRepository.saveSettings({
    enabled: false,
    normalization: { enabled: true }
  });
  const emptyPlayer = new MusicPlayerRuntime({ backend: new FakeBackend(), repository: emptyRepository });
  let emptyAnalysisStarts = 0;
  emptyPlayer.analyzeTrackNow = async () => { emptyAnalysisStarts += 1; };
  await emptyPlayer.initialize();
  assert.equal(await emptyPlayer.playCurrent(), false);
  assert.equal(emptyAnalysisStarts, 0);
  await emptyPlayer.dispose();

  const failureRepository = new MemoryMusicLibraryRepository();
  await failureRepository.addTracks([record("auto-failed-play")]);
  await failureRepository.saveSettings({
    enabled: true,
    currentTrackId: "auto-failed-play",
    normalization: { enabled: true }
  });
  const failedBackend = new FakeBackend();
  failedBackend.play = async () => { throw new Error("backend play failed"); };
  const failedPlayer = new MusicPlayerRuntime({
    backend: failedBackend,
    repository: failureRepository,
    resolveTrackSource: async () => ({ url: "memory:auto-failed-play", needsRevoke: false })
  });
  let failedAnalysisStarts = 0;
  failedPlayer.analyzeTrackNow = async () => { failedAnalysisStarts += 1; };
  await failedPlayer.initialize();
  assert.equal(await failedPlayer.playCurrent(), false);
  assert.equal(failedPlayer.handle, null);
  assert.equal(failedAnalysisStarts, 0);
  await failedPlayer.dispose();
});

test("loudness analysis is serial, prioritizes the current track, skips playback blocking, and records errors", async () => {
  class AnalysisBackend extends FakeBackend {
    constructor() {
      super();
      this.decodeCalls = [];
      this.activeDecodes = 0;
      this.maxActiveDecodes = 0;
    }
    async decodeAudioSource({ file }) {
      const id = String(file?.name || "");
      this.decodeCalls.push(id);
      this.activeDecodes += 1;
      this.maxActiveDecodes = Math.max(this.maxActiveDecodes, this.activeDecodes);
      await new Promise(resolve => setTimeout(resolve, 3));
      this.activeDecodes -= 1;
      if (id === "bad.mp3") throw new Error("decode failed");
      const length = 4800;
      const samples = Float32Array.from({ length }, (_, index) => .1 * Math.sin(2 * Math.PI * 1000 * index / 48000));
      return { sampleRate: 48000, numberOfChannels: 1, getChannelData: () => samples };
    }
  }
  const repository = new MemoryMusicLibraryRepository();
  repository.tracks = [
    record("one"),
    { ...record("bad"), name: "bad.mp3", blob: Object.assign(new Blob(["bad"]), { name: "bad.mp3" }) },
    record("two")
  ];
  repository.settings = { currentTrackId: "two", normalization: { enabled: true } };
  const backend = new AnalysisBackend();
  const order = [];
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    objectUrl: fakeUrls,
    resolveTrackSource: async track => {
      order.push(track.id);
      return { url: "memory:" + track.id, needsRevoke: false, file: Object.assign(new Blob([track.id]), { name: track.name }) };
    }
  });
  await player.initialize();
  const started = player.analyzeAllTracks();
  assert.equal(started.running, true);
  while (player.analysisSnapshot().running) await new Promise(resolve => setTimeout(resolve, 5));
  assert.equal(backend.maxActiveDecodes, 1);
  assert.equal(order[0], "two");
  assert.equal(player.trackAnalysisState(player.tracks.find(track => track.id === "two")), "DONE");
  assert.equal(player.trackAnalysisState(player.tracks.find(track => track.id === "bad")), "ERROR");
  assert.equal(player.trackAnalysisState(player.tracks.find(track => track.id === "one")), "DONE");
  assert.equal(player.analysisSnapshot().errors, 1);
  const missing = player.analyzeMissingTracks();
  assert.equal(missing.total, 0);
  await player.clearLoudnessAnalysisCache();
  assert.ok(player.tracks.every(track => !track.loudnessAnalysis));
});

test("retryable analysis errors persist diagnostics and return to missing analysis", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("retryable")]);
  let decodeCalls = 0;
  const backend = {
    decodeAudioSource: async () => {
      decodeCalls += 1;
      if (decodeCalls === 1) {
        throw Object.assign(new Error("loopback unavailable"), {
          code: "analysis-loopback-failed",
          phase: "fetch-response",
          transport: "loopback-http-stream",
          retryable: true
        });
      }
      return {
        sampleRate: 48000,
        numberOfChannels: 1,
        getChannelData: () => Float32Array.from({ length: 4800 }, () => .1)
      };
    }
  };
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    resolveTrackSource: async () => ({
      url: "memory:retryable",
      file: Object.assign(new Blob([new Uint8Array(4)]), { name: "retryable.mp3" }),
      needsRevoke: false,
      transport: "loopback-http-stream"
    })
  });
  await player.initialize();
  player.startAnalysis({ trackIds: ["retryable"], missingOnly: false, force: true });
  while (player.analysisSnapshot().running) await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(classifyMusicAnalysisError({ code: "analysis-loopback-failed" }), "retryable");
  assert.equal(player.tracks[0].loudnessAnalysis.status, "ERROR");
  assert.equal(player.tracks[0].loudnessAnalysis.retryable, true);
  assert.equal(player.tracks[0].loudnessAnalysis.phase, "fetch-response");
  assert.equal(player.tracks[0].loudnessAnalysis.transport, "loopback-http-stream");
  assert.equal(player.analyzeMissingTracks().total, 1);
  while (player.analysisSnapshot().running) await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(player.tracks[0].loudnessAnalysis.status, "DONE");
  assert.equal(decodeCalls, 2);
});

test("analysis HTTP 404 uses the bounded source fallback before persisting failure", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("analysis-fallback")]);
  const sourceIdentity = { known: true, size: 4, lastModified: 7, kind: "native-file" };
  const attempts = [];
  const backend = {
    decodeAudioSource: async ({ url, transport }) => {
      attempts.push({ url, transport });
      if (transport === "loopback-http-stream") {
        throw Object.assign(new Error("音源を読み込めません: 404"), {
          code: "analysis-http-404",
          phase: "fetch-response",
          transport
        });
      }
      return {
        sampleRate: 48000,
        numberOfChannels: 1,
        getChannelData: () => Float32Array.from({ length: 4800 }, () => .1)
      };
    }
  };
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    resolveTrackAnalysisSource: async () => ({
      url: "http://127.0.0.1:43123/track/token/analysis-fallback",
      transport: "loopback-http-stream",
      sourceIdentity,
      sourceIdentityVerified: true,
      fallback: {
        url: "asset://analysis-fallback.mp3",
        transport: "asset-protocol",
        sourceIdentity,
        sourceIdentityVerified: true
      }
    })
  });
  await player.initialize();
  assert.equal(classifyMusicAnalysisError({ code: "analysis-http-404" }), "retryable");
  player.startAnalysis({ trackIds: ["analysis-fallback"], missingOnly: false, force: true });
  while (player.analysisSnapshot().running) await new Promise(resolve => setTimeout(resolve, 0));
  assert.deepEqual(attempts.map(attempt => attempt.transport), ["loopback-http-stream", "asset-protocol"]);
  assert.equal(player.tracks[0].loudnessAnalysis.status, "DONE");
  assert.ok(Number.isFinite(player.tracks[0].loudnessAnalysis.integratedLufs));
  await player.dispose();
});

test("terminal and cancelled analysis failures never become retryable ERROR records", async () => {
  assert.equal(classifyMusicAnalysisError({ code: "audio-decode-size-limit" }), "terminal");
  assert.equal(classifyMusicAnalysisError(Object.assign(new Error("cancelled"), { name: "AbortError" })), "cancelled");
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("terminal"), record("cancel", 1)]);
  const player = new MusicPlayerRuntime({
    backend: {
      decodeAudioSource: async ({ file }, signal) => {
        if (file?.name === "terminal.mp3") throw Object.assign(new Error("invalid format"), { code: "analysis-invalid-format" });
        await new Promise(resolve => setTimeout(resolve, 15));
        if (signal?.aborted) throw Object.assign(new Error("cancelled"), { name: "AbortError" });
        return { sampleRate: 48000, numberOfChannels: 1, getChannelData: () => new Float32Array([.1]) };
      }
    },
    repository,
    resolveTrackSource: async track => ({
      url: `memory:${track.id}`,
      file: Object.assign(new Blob([new Uint8Array(4)]), { name: track.name }),
      needsRevoke: false
    })
  });
  await player.initialize();
  player.startAnalysis({ trackIds: ["terminal"], missingOnly: false, force: true });
  while (player.analysisSnapshot().running) await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(player.tracks[0].loudnessAnalysis.retryable, false);
  assert.equal(player.analyzeMissingTracks().total, 1);
  player.cancelAnalysis();
  player.startAnalysis({ trackIds: ["cancel"], missingOnly: false, force: true });
  player.cancelAnalysis();
  while (player.analysisSnapshot().running) await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(player.tracks[1].loudnessAnalysis, undefined);
});

test("offline classification uses transport identity instead of navigator.onLine alone", () => {
  const originalNavigator = globalThis.navigator;
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: { onLine: false } });
  try {
    assert.equal(classifyMusicPlaybackError(new Error("file not found"), { transport: "native-local-file" }), "track");
    assert.equal(classifyMusicPlaybackError(Object.assign(new Error("network unavailable"), { name: "NetworkError" }), { transport: "asset-protocol" }), "track");
    assert.equal(classifyMusicPlaybackError(Object.assign(new Error("invalid state"), { name: "InvalidStateError" }), { transport: "native-local-file" }), "track");
    assert.equal(classifyMusicPlaybackError(new Error("network unavailable"), { transport: "remote-network" }), "track");
    assert.equal(classifyMusicPlaybackError(new Error("temporary interruption"), { transport: "loopback-http-stream" }), "track");
  } finally {
    Object.defineProperty(globalThis, "navigator", { configurable: true, value: originalNavigator });
  }
});

test("numeric MediaError codes classify network interruption by transport", () => {
  assert.equal(
    classifyMusicPlaybackError({ name: "MediaError", code: 2 }, { transport: "loopback-http-stream" }),
    "recoverable"
  );
  assert.equal(
    classifyMusicPlaybackError({ name: "MediaError", code: 2 }, { transport: "remote-network" }),
    "recoverable"
  );
  assert.equal(
    classifyMusicPlaybackError({ name: "MediaError", code: 2 }, { transport: "asset-protocol" }),
    "recoverable"
  );
  assert.equal(classifyMusicFailure({ name: "MediaError", code: 2 }).scope, "track", "Browser MediaError never excludes an entire root");
  assert.equal(
    classifyMusicPlaybackError({ name: "MediaError", code: 3 }, { transport: "loopback-http-stream" }),
    "track"
  );
  assert.equal(
    classifyMusicPlaybackError({ name: "MediaError", code: 4 }, { transport: "remote-network" }),
    "track"
  );
});

test("background I/O admission wakes the highest-priority waiter first", async () => {
  const arbiter = new MusicIoArbiter();
  let releasePlayback;
  const order = [];
  const playback = arbiter.withLease("playback", "foreground", () => new Promise(resolve => {
    releasePlayback = resolve;
  }));
  await flushMicrotasks();
  const duration = arbiter.withLease("duration", "duration", async () => {
    order.push("duration");
  });
  const manual = arbiter.withLease("manual", "manual", async () => {
    order.push("manual");
  });
  await flushMicrotasks();
  releasePlayback();
  await Promise.all([playback, duration, manual]);
  assert.deepEqual(order, ["manual", "duration"]);
});

test("typed Native loopback timeout cools down only its root and continues on another root", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.upsertFolderAndTracks({ id: "offline-root", kind: "filesystem", name: "Offline" }, [{ ...record("loopback-broken", 0), folderId: "offline-root", sourceRevision: 1 }]);
  await repository.upsertFolderAndTracks({ id: "healthy-root", kind: "filesystem", name: "Healthy" }, [{ ...record("loopback-next", 1), folderId: "healthy-root", sourceRevision: 1 }]);
  await repository.saveSettings({ enabled: true, currentTrackId: "loopback-broken" });
  const backend = new FakeBackend();
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    resolveTrackSource: async track => ({
      url: `http://127.0.0.1/music/${track.id}`,
      transport: "loopback-http-stream",
      needsRevoke: false
    })
  });
  await player.initialize();
  assert.equal(await player.playCurrent(), true);

  const firstHandle = player.handle;
  firstHandle.error = Object.assign(new Error("native failure label is diagnostic only"), { code: "NATIVE_TIMED_OUT" });
  await firstHandle.onError(firstHandle);
  assert.equal(player.activeTrackId, "loopback-next");
  assert.equal(player.failedTrackIds.has("loopback-broken"), false);
  assert.equal(player.recoveryPlanner.health.root("offline-root").code, "NATIVE_TIMED_OUT");
  assert.equal(player.recoveryPlanner.health.rootEligibility("offline-root").eligible, false);
  assert.equal(backend.plays.length, 2);
  await player.dispose();
});

test("foreground cleanup owner keeps admission and resumes idle arbitration after settlement", async () => {
  const player = new MusicPlayerRuntime({ backend: new FakeBackend(), repository: new MemoryMusicLibraryRepository() });
  let releaseCleanup;
  const cleanup = new Promise(resolve => { releaseCleanup = resolve; });
  let idleNotifications = 0;
  player.onPlaybackIdle = () => { idleNotifications += 1; };
  player.foregroundPlaybackRequested = true;
  player.setForegroundPlaybackAdmission(true);
  player.registerForegroundCleanup(cleanup);

  await player.stopCurrent();
  assert.equal(player.foregroundCleanupOwners.size, 1);
  assert.equal(player.backgroundIoSnapshot().foreground, true);
  let backgroundStarted = false;
  const background = player.withBackgroundIo("cleanup-barrier", "duration", async () => {
    backgroundStarted = true;
    return "done";
  });
  await flushMicrotasks();
  assert.equal(backgroundStarted, false);

  releaseCleanup();
  assert.equal(await background, "done");
  assert.equal(backgroundStarted, true);
  assert.equal(player.backgroundIoSnapshot().foreground, false);
  assert.equal(idleNotifications, 1);
  await player.dispose();
});

test("foreground cleanup owner cannot release admission before media stop settles", async () => {
  let releaseStop;
  const backend = new FakeBackend();
  backend.stop = async () => new Promise(resolve => { releaseStop = resolve; });
  const player = new MusicPlayerRuntime({ backend, repository: new MemoryMusicLibraryRepository() });
  let releaseCleanup;
  const cleanup = new Promise(resolve => { releaseCleanup = resolve; });
  player.handle = { ended: false };
  player.activeTrackId = "stopping";
  player.foregroundPlaybackRequested = true;
  player.setForegroundPlaybackAdmission(true);
  player.registerForegroundCleanup(cleanup);

  const stopping = player.stopCurrent();
  while (!releaseStop) await new Promise(resolve => setTimeout(resolve, 0));
  let backgroundStarted = false;
  const background = player.withBackgroundIo("stop-barrier", "duration", async () => {
    backgroundStarted = true;
    return "done";
  });
  releaseCleanup();
  await flushMicrotasks();
  assert.equal(backgroundStarted, false);
  assert.equal(player.backgroundIoSnapshot().foreground, true);

  releaseStop();
  await stopping;
  assert.equal(await background, "done");
  assert.equal(backgroundStarted, true);
  await player.dispose();
});

test("analysis cleanup settlement resumes deferred current-track work", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("analysis-cleanup-resume")]);
  await repository.saveSettings({ enabled: true, currentTrackId: "analysis-cleanup-resume" });
  const backend = new FakeBackend();
  const player = new MusicPlayerRuntime({ backend, repository, objectUrl: fakeUrls });
  let releaseCleanup;
  const cleanup = new Promise(resolve => { releaseCleanup = resolve; });
  const started = [];
  let signalAnalysisStarted;
  const analysisStarted = new Promise(resolve => { signalAnalysisStarted = resolve; });
  player.analyzeTrackNow = async track => {
    started.push(String(track.id));
    signalAnalysisStarted();
    return { status: "DONE" };
  };
  await player.initialize();
  const handle = {};
  player.handle = handle;
  player.activeTrackId = "analysis-cleanup-resume";
  player.registerAnalysisCleanup(cleanup);

  const deferred = player.analyzeCurrentTrack();
  assert.equal(deferred.deferred, true);
  assert.deepEqual(started, []);
  assert.equal(player.trackAnalysisState(player.currentTrack()), "DEFERRED");

  releaseCleanup();
  const resumed = await Promise.race([
    analysisStarted.then(() => true),
    new Promise(resolve => setTimeout(() => resolve(false), 100))
  ]);
  assert.equal(resumed, true, "cleanup settlement must notify the request owner without polling");
  while (player.analysisSnapshot().running) await new Promise(resolve => setTimeout(resolve, 0));
  assert.deepEqual(started, ["analysis-cleanup-resume"]);
  assert.equal(player.handle, handle);
  assert.equal(player.activeTrackId, "analysis-cleanup-resume");
  assert.equal(backend.plays.length, 0);
  assert.equal(backend.stops.length, 0);
  await player.dispose();
});

test("shared background admission preempts duration work for manual analysis and waits for cleanup", async () => {
  const player = new MusicPlayerRuntime({ backend: new FakeBackend(), repository: new MemoryMusicLibraryRepository() });
  let durationAborted = false;
  let durationRelease;
  const duration = player.withBackgroundIo("duration-track", "duration", signal => new Promise(resolve => {
    durationRelease = resolve;
    signal.addEventListener("abort", () => { durationAborted = true; }, { once: true });
  }));
  while (!durationRelease) await new Promise(resolve => setTimeout(resolve, 0));
  let manualStarted = false;
  const manual = player.withBackgroundIo("analysis-track", "manual", async () => {
    manualStarted = true;
    return "manual-done";
  });
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(durationAborted, true);
  assert.equal(manualStarted, false);
  durationRelease();
  assert.equal(await manual, "manual-done");
  await duration;
});

test("foreground playback waits for an active background lease to settle before resolving", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("foreground-lease")]);
  await repository.saveSettings({ enabled: true, currentTrackId: "foreground-lease" });
  const backend = new FakeBackend();
  let resolverCalls = 0;
  let releaseBackground;
  let backgroundAborted = false;
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    resolveTrackSource: async () => {
      resolverCalls += 1;
      return { url: "memory:foreground-lease", needsRevoke: false };
    }
  });
  await player.initialize();
  const background = player.withBackgroundIo("duration-lease", "duration", signal => new Promise(resolve => {
    releaseBackground = resolve;
    signal.addEventListener("abort", () => { backgroundAborted = true; }, { once: true });
  }));
  while (!releaseBackground) await new Promise(resolve => setTimeout(resolve, 0));

  const playback = player.playCurrent({ source: "manual-select" });
  await flushMicrotasks();
  assert.equal(backgroundAborted, true);
  assert.equal(resolverCalls, 0);
  assert.equal(player.backgroundIoSnapshot().foreground, true);

  releaseBackground();
  assert.equal(await playback, true);
  await background;
  await player.dispose();
});

test("track end keeps foreground admission while replacement playback is pending", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("ended-current", 0), record("ended-next", 1)]);
  await repository.saveSettings({ enabled: true, currentTrackId: "ended-current" });
  let releaseReplacement;
  const player = new MusicPlayerRuntime({
    backend: new FakeBackend(),
    repository,
    resolveTrackSource: async track => {
      if (track.id === "ended-next") {
        return new Promise(resolve => {
          releaseReplacement = () => resolve({ url: "memory:ended-next", needsRevoke: false });
        });
      }
      return { url: "memory:ended-current", needsRevoke: false };
    }
  });
  await player.initialize();
  assert.equal(await player.playCurrent(), true);
  const oldHandle = player.handle;
  const replacement = player.select("ended-next");
  while (!releaseReplacement) await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(await player.onTrackEnded(oldHandle), false);
  assert.equal(player.backgroundIoSnapshot().foreground, true);
  assert.equal(player.pendingPlayback?.trackId, "ended-next");
  releaseReplacement();
  assert.equal(await replacement, true);
  await player.dispose();
});

test("context interruption does not mask a concrete local playback failure", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("missing-local", 0), record("next-local", 1)]);
  await repository.saveSettings({ enabled: true, currentTrackId: "missing-local" });
  const backend = new FakeBackend();
  backend.metrics = () => ({ contextInterrupted: true });
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    resolveTrackSource: async track => ({
      url: `memory:${track.id}`,
      transport: "native-local-file",
      needsRevoke: false
    })
  });
  await player.initialize();
  assert.equal(await player.playCurrent(), true);
  const failedHandle = player.handle;
  failedHandle.error = Object.assign(new Error("native detail"), { code: "NATIVE_NOT_FOUND" });
  await failedHandle.onError(failedHandle);
  assert.equal(player.activeTrackId, "next-local");
  assert.equal(player.failedTrackIds.has("missing-local"), true);
  assert.equal(backend.plays.length, 2);
  await player.dispose();
});

test("numeric MediaError decode failure stays track-specific during context interruption", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("decode-local", 0), record("decode-next", 1)]);
  await repository.saveSettings({ enabled: true, currentTrackId: "decode-local" });
  const backend = new FakeBackend();
  backend.metrics = () => ({ contextInterrupted: true });
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    resolveTrackSource: async track => ({
      url: `memory:${track.id}`,
      transport: "native-local-file",
      needsRevoke: false
    })
  });
  await player.initialize();
  assert.equal(await player.playCurrent(), true);
  const failedHandle = player.handle;
  failedHandle.error = { name: "MediaError", code: 3 };
  await failedHandle.onError(failedHandle);
  assert.equal(player.activeTrackId, "decode-next");
  assert.equal(player.failedTrackIds.has("decode-local"), true);
  await player.dispose();
});

test("typed context interruption waits for a host gesture before retrying the selected track", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("context-local", 0), record("context-next", 1)]);
  await repository.saveSettings({ enabled: true, currentTrackId: "context-local" });
  const backend = new FakeBackend();
  backend.metrics = () => ({ contextInterrupted: true });
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    resolveTrackSource: async track => ({
      url: `memory:${track.id}`,
      transport: "native-local-file",
      needsRevoke: false
    })
  });
  await player.initialize();
  assert.equal(await player.playCurrent(), true);
  const firstHandle = player.handle;
  firstHandle.error = Object.assign(new Error("context state is diagnostic only"), { code: "MUSIC-CONTEXT-INTERRUPTED" });
  await firstHandle.onError(firstHandle);
  assert.equal(player.activeTrackId, null);
  assert.equal(player.availability, "waiting");
  assert.equal(player.pendingPlayback, null);
  assert.equal(player.failedTrackIds.has("context-local"), false);
  assert.equal(await player.recoverFromHost({ trigger: "gesture", gesture: true }), true);
  assert.equal(player.activeTrackId, "context-local");
  assert.equal(player.failedTrackIds.has("context-local"), false);
  assert.equal(backend.plays.length, 2);
  await player.dispose();
});

test("loopback media failure probes Native IPC and cools down only the failed root", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([
    { ...record("nas-failed", 0), folderId: "nas-root", sourceRevision: 2 },
    { ...record("nas-sibling", 1), folderId: "nas-root", sourceRevision: 4 },
    { ...record("local-ready", 2), folderId: "local-root", sourceRevision: 1 }
  ]);
  await repository.saveSettings({ enabled: true, currentTrackId: "nas-failed" });
  const backend = new FakeBackend();
  let probes = 0;
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    resolveTrackSource: async track => ({
      url: `http://127.0.0.1/music/${track.id}`,
      transport: "loopback-http-stream",
      probeNativeFailure: async () => {
        probes += 1;
        throw createNativeMusicError("NATIVE_TIMED_OUT", { operation: "identity", status: 504 });
      }
    })
  });
  await player.initialize();
  assert.equal(await player.playCurrent(), true);
  const failedHandle = player.handle;
  failedHandle.error = { name: "MediaError", code: 2 };
  await failedHandle.onError(failedHandle);
  assert.equal(probes, 1);
  assert.equal(player.activeTrackId, "local-ready", "typed Native root cooldown skips sibling tracks on the failed root");
  assert.equal(player.failedTrackIds.has("nas-failed"), false, "transient root failure is not persisted as a terminal track failure");
  assert.equal(player.failedTrackIds.has("nas-sibling"), false);
  const nasHealth = player.recoveryPlanner.health.snapshot().roots.find(root => root.rootId === "nas-root");
  assert.equal(nasHealth?.state, "cooldown");
  assert.equal(player.settings.enabled, true);
  await player.dispose();
});

test("unknown native source identity invalidates cached DONE before normalization", async () => {
  const repository = new MemoryMusicLibraryRepository();
  const sourceIdentity = { known: true, size: 4, lastModified: 11, kind: "native-file" };
  await repository.addTracks([{
    ...record("unknown-identity"),
    sourceIdentity,
    loudnessAnalysis: {
      version: LOUDNESS_ANALYSIS_VERSION,
      algorithm: LOUDNESS_ANALYSIS_ALGORITHM,
      trackId: "unknown-identity",
      integratedLufs: -24,
      truePeakDbtp: -12,
      sourceIdentity,
      sourceSize: 4,
      sourceLastModified: 11,
      status: "DONE"
    }
  }]);
  await repository.saveSettings({
    enabled: true,
    currentTrackId: "unknown-identity",
    normalization: { enabled: true, targetLufs: -18, truePeakCeilingDbtp: -1, maxBoostDb: 12 }
  });
  const backend = new FakeBackend();
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    resolveTrackSource: async () => ({
      url: "asset://unknown-identity.mp3",
      transport: "asset-protocol",
      needsRevoke: false,
      sourceIdentity: null
    })
  });
  await player.initialize();
  assert.equal(await player.playCurrent(), true);
  assert.equal(backend.plays[0].options.trackNormalizationGainDb, 0);
  assert.equal(player.trackAnalysisState(player.tracks[0]), "DEFERRED");
  assert.deepEqual(player.normalizationAnalysisRequest?.trackIds, ["unknown-identity"]);
  assert.equal(player.tracks[0].sourceIdentity.known, false);
  assert.equal((await repository.listTracks())[0].sourceIdentity.known, false);
  await player.dispose();
});

test("playback revalidates native identity before applying cached normalization", async () => {
  const repository = new MemoryMusicLibraryRepository();
  const originalIdentity = { known: true, size: 4, lastModified: 11, kind: "native-file" };
  const replacementIdentity = { known: true, size: 9, lastModified: 12, kind: "native-file" };
  await repository.addTracks([{
    ...record("playback-identity"),
    sourceIdentity: originalIdentity,
    loudnessAnalysis: {
      version: LOUDNESS_ANALYSIS_VERSION,
      algorithm: LOUDNESS_ANALYSIS_ALGORITHM,
      trackId: "playback-identity",
      integratedLufs: -24,
      truePeakDbtp: -12,
      sourceIdentity: originalIdentity,
      sourceSize: 4,
      sourceLastModified: 11,
      status: "DONE"
    }
  }]);
  await repository.saveSettings({
    enabled: true,
    currentTrackId: "playback-identity",
    normalization: { enabled: true, targetLufs: -18, truePeakCeilingDbtp: -1, maxBoostDb: 12 }
  });
  let refreshCalls = 0;
  const backend = new FakeBackend();
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    resolveTrackSource: async () => ({
      url: "http://127.0.0.1:43123/track/token/playback-identity",
      transport: "loopback-http-stream",
      sourceIdentity: originalIdentity,
      refreshSourceIdentity: async () => {
        refreshCalls += 1;
        return replacementIdentity;
      }
    })
  });
  await player.initialize();
  assert.equal(await player.playCurrent(), true);
  assert.equal(refreshCalls, 1);
  assert.equal(backend.plays[0].options.trackNormalizationGainDb, 0);
  assert.equal(player.tracks[0].sourceIdentity.size, replacementIdentity.size);
  assert.equal(player.tracks[0].sourceIdentity.lastModified, replacementIdentity.lastModified);
  assert.equal(player.trackAnalysisState(player.tracks[0]), "DEFERRED");
  assert.deepEqual(player.normalizationAnalysisRequest?.trackIds, ["playback-identity"]);
  await player.dispose();
});

test("normal playback does not refresh native identity before backend.play", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("identity-fast-path")]);
  await repository.saveSettings({
    enabled: true,
    currentTrackId: "identity-fast-path",
    normalization: { enabled: false }
  });
  const backend = new FakeBackend();
  const events = [];
  const originalPlay = backend.play.bind(backend);
  backend.play = async (...args) => {
    events.push("play");
    return originalPlay(...args);
  };
  let refreshCalls = 0;
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    resolveTrackSource: async () => {
      events.push("resolve");
      return {
        url: "memory:identity-fast-path",
        needsRevoke: false,
        refreshSourceIdentity: async () => {
          refreshCalls += 1;
          events.push("identity");
          return { known: true, size: 4, lastModified: 0, kind: "native-file" };
        }
      };
    }
  });
  await player.initialize();
  assert.equal(await player.playCurrent(), true);
  assert.equal(refreshCalls, 0);
  assert.deepEqual(events, ["resolve", "play"]);
  assert.equal(backend.plays[0].options.trackNormalizationGainDb, 0);
  await player.dispose();
});

test("a failed cached identity verification is attempted once and skips the cached gain", async () => {
  const identity = { known: true, size: 4, lastModified: 0, kind: "native-file" };
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([{
    ...record("identity-failed-once"),
    sourceIdentity: identity,
    loudnessAnalysis: {
      version: LOUDNESS_ANALYSIS_VERSION,
      algorithm: LOUDNESS_ANALYSIS_ALGORITHM,
      trackId: "identity-failed-once",
      integratedLufs: -24,
      truePeakDbtp: -12,
      sourceIdentity: identity,
      sourceSize: 4,
      sourceLastModified: 0,
      status: "DONE"
    }
  }]);
  await repository.saveSettings({
    enabled: true,
    currentTrackId: "identity-failed-once",
    normalization: { enabled: true, targetLufs: -18, truePeakCeilingDbtp: -1, maxBoostDb: 12 }
  });
  let refreshCalls = 0;
  const backend = new FakeBackend();
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    resolveTrackSource: async () => ({
      url: "memory:identity-failed-once",
      needsRevoke: false,
      sourceIdentity: identity,
      refreshSourceIdentity: async () => {
        refreshCalls += 1;
        return null;
      }
    })
  });
  await player.initialize();
  assert.equal(await player.playCurrent(), true);
  assert.equal(refreshCalls, 1);
  assert.equal(backend.plays[0].options.trackNormalizationGainDb, 0);
  await player.dispose();
});

test("analysis rechecks native source identity before persisting decoded results", async () => {
  const repository = new MemoryMusicLibraryRepository();
  const initialIdentity = { known: true, size: 4, lastModified: 21, kind: "native-file" };
  await repository.addTracks([{
    ...record("identity-refresh"),
    sourceIdentity: initialIdentity,
    loudnessAnalysis: {
      version: LOUDNESS_ANALYSIS_VERSION,
      algorithm: LOUDNESS_ANALYSIS_ALGORITHM,
      trackId: "identity-refresh",
      integratedLufs: -24,
      truePeakDbtp: -12,
      sourceIdentity: initialIdentity,
      sourceSize: 4,
      sourceLastModified: 21,
      status: "DONE"
    }
  }]);
  let lastModified = 21;
  let decodeStarted;
  let releaseDecode;
  const decodeReady = new Promise(resolve => { decodeStarted = resolve; });
  const decodeRelease = new Promise(resolve => { releaseDecode = resolve; });
  const player = new MusicPlayerRuntime({
    repository,
    backend: {
      decodeAudioSource: async () => {
        decodeStarted();
        await decodeRelease;
        return { sampleRate: 48000, numberOfChannels: 1, getChannelData: () => new Float32Array([.1]) };
      }
    },
    resolveTrackSource: async () => ({
      url: "http://127.0.0.1/music/identity-refresh",
      transport: "loopback-http-stream",
      sourceIdentity: { ...initialIdentity, lastModified },
      refreshSourceIdentity: async () => ({ known: true, size: 4, lastModified, kind: "native-file" }),
      needsRevoke: false
    })
  });
  await player.initialize();
  player.startAnalysis({ trackIds: ["identity-refresh"], missingOnly: false, force: true });
  await decodeReady;
  lastModified = 22;
  releaseDecode();
  while (player.analysisSnapshot().running) await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(player.tracks[0].loudnessAnalysis.status, "ERROR");
  assert.equal(player.tracks[0].loudnessAnalysis.code, "analysis-source-changed");
  assert.equal(player.tracks[0].loudnessAnalysis.retryable, true);
  assert.equal(player.tracks[0].sourceIdentity.lastModified, 22);
  await player.dispose();
});

test("File System Access source refreshes the current handle identity before DONE persistence", async () => {
  const repository = new MemoryMusicLibraryRepository();
  const folderId = "file-system-folder";
  const initialIdentity = { known: true, size: 4, lastModified: 61, kind: "browser-file" };
  let currentFile = file("file-system-identity-refresh.mp3", "file-system-identity-refresh.mp3", 4, 61);
  let getFileCalls = 0;
  const fileHandle = {
    async getFile() {
      getFileCalls += 1;
      return currentFile;
    }
  };
  const folderHandle = {
    async queryPermission() { return "granted"; },
    async getFileHandle() { return fileHandle; }
  };
  await repository.putFolder({ id: folderId, handle: folderHandle });
  await repository.addTracks([{
    ...record("file-system-identity-refresh"),
    blob: null,
    folderId,
    sourceIdentity: initialIdentity,
    loudnessAnalysis: {
      version: LOUDNESS_ANALYSIS_VERSION,
      algorithm: LOUDNESS_ANALYSIS_ALGORITHM,
      trackId: "file-system-identity-refresh",
      integratedLufs: -24,
      truePeakDbtp: -12,
      sourceIdentity: initialIdentity,
      sourceSize: 4,
      sourceLastModified: 61,
      status: "DONE"
    }
  }]);
  let decodeStarted;
  let releaseDecode;
  const decodeReady = new Promise(resolve => { decodeStarted = resolve; });
  const decodeRelease = new Promise(resolve => { releaseDecode = resolve; });
  const player = new MusicPlayerRuntime({
    repository,
    backend: {
      decodeAudioSource: async () => {
        decodeStarted();
        await decodeRelease;
        return { sampleRate: 48000, numberOfChannels: 1, getChannelData: () => new Float32Array([.1]) };
      }
    }
  });
  await player.initialize();
  player.startAnalysis({ trackIds: ["file-system-identity-refresh"], missingOnly: false, force: true });
  await decodeReady;
  currentFile = file("file-system-identity-refresh.mp3", "file-system-identity-refresh.mp3", 5, 62);
  releaseDecode();
  while (player.analysisSnapshot().running) await new Promise(resolve => setTimeout(resolve, 0));
  assert.ok(getFileCalls >= 2);
  assert.equal(player.tracks[0].loudnessAnalysis.status, "ERROR");
  assert.equal(player.tracks[0].loudnessAnalysis.code, "analysis-source-changed");
  assert.equal(player.tracks[0].sourceIdentity.size, 5);
  assert.equal(player.tracks[0].sourceIdentity.lastModified, 62);
  await player.dispose();
});

test("analysis completion cannot patch a replacement source revision", async () => {
  const repository = new MemoryMusicLibraryRepository();
  const initialIdentity = { known: true, size: 4, lastModified: 71, kind: "native-file" };
  await repository.addTracks([{
    ...record("stale-analysis-completion"),
    sourceIdentity: initialIdentity
  }]);
  let decodeStarted;
  let releaseDecode;
  const decodeReady = new Promise(resolve => { decodeStarted = resolve; });
  const decodeRelease = new Promise(resolve => { releaseDecode = resolve; });
  const player = new MusicPlayerRuntime({
    repository,
    backend: {
      decodeAudioSource: async () => {
        decodeStarted();
        await decodeRelease;
        return { sampleRate: 48000, numberOfChannels: 1, getChannelData: () => new Float32Array([.1]) };
      }
    },
    resolveTrackSource: async () => ({
      url: "asset://stale-analysis-completion",
      transport: "asset-protocol",
      sourceIdentity: initialIdentity,
      sourceIdentityVerified: true,
      refreshSourceIdentity: async () => initialIdentity
    })
  });
  await player.initialize();
  player.startAnalysis({ trackIds: ["stale-analysis-completion"], missingOnly: false, force: true });
  await decodeReady;

  const current = repository.tracks[0];
  const sourceRevision = Math.max(0, Number(current.sourceRevision) || 0);
  const cacheEpoch = Math.max(0, Number(current.cacheEpoch) || 0);
  const replacementIdentity = { known: true, size: 5, lastModified: 72, kind: "native-file" };
  assert.equal(await repository.updateTracks([{
    id: current.id,
    sourceIdentity: replacementIdentity,
    sourceRevision: sourceRevision + 1,
    cacheEpoch: cacheEpoch + 1,
    duration: 0,
    loudnessAnalysis: null,
    expectedSourceRevision: sourceRevision,
    expectedCacheEpoch: cacheEpoch
  }]), 1);
  player.tracks = await repository.listTracks();
  releaseDecode();
  while (player.analysisSnapshot().running) await new Promise(resolve => setTimeout(resolve, 0));

  const stored = (await repository.listTracks())[0];
  assert.equal(stored.sourceRevision, 1);
  assert.equal(stored.cacheEpoch, 1);
  assert.equal(stored.duration, 0);
  assert.equal(stored.sourceIdentity.size, 5);
  assert.equal(stored.loudnessAnalysis, null);
  assert.equal(player.tracks[0].loudnessAnalysis, null);
  assert.equal(player.trackAnalysisState(player.tracks[0]), "STALE");
  await player.dispose();
});

test("terminal analysis ERROR becomes missing after a source identity replacement", async () => {
  const repository = new MemoryMusicLibraryRepository();
  const originalIdentity = { known: true, size: 4, lastModified: 41, kind: "native-file" };
  const replacementIdentity = { known: true, size: 5, lastModified: 42, kind: "native-file" };
  await repository.addTracks([{
    ...record("replaced-terminal"),
    sourceIdentity: originalIdentity,
    loudnessAnalysis: {
      version: LOUDNESS_ANALYSIS_VERSION,
      algorithm: LOUDNESS_ANALYSIS_ALGORITHM,
      trackId: "replaced-terminal",
      sourceIdentity: originalIdentity,
      sourceSize: 4,
      sourceLastModified: 41,
      status: "ERROR",
      retryable: false,
      terminal: true,
      code: "analysis-invalid-format"
    }
  }]);
  let decodeCalls = 0;
  const player = new MusicPlayerRuntime({
    repository,
    backend: {
      decodeAudioSource: async () => {
        decodeCalls += 1;
        return { sampleRate: 48000, numberOfChannels: 1, getChannelData: () => new Float32Array([.1]) };
      }
    },
    resolveTrackAnalysisSource: async () => ({
      url: "asset://music/replaced-terminal.mp3",
      transport: "asset-protocol",
      sourceIdentity: replacementIdentity,
      refreshSourceIdentity: async () => replacementIdentity,
      needsRevoke: false
    })
  });
  await player.initialize();
  assert.equal(player.trackAnalysisState(player.tracks[0]), "ERROR");
  player.tracks[0].sourceIdentity = replacementIdentity;
  assert.equal(player.trackAnalysisState(player.tracks[0]), "STALE");
  player.analyzeMissingTracks();
  while (player.analysisSnapshot().running) await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(decodeCalls, 1);
  assert.equal(player.tracks[0].loudnessAnalysis.status, "DONE");
  await player.dispose();
});

test("asset analysis source with native identity reaches DONE and refreshes identity", async () => {
  const repository = new MemoryMusicLibraryRepository();
  const identity = { known: true, size: 4, lastModified: 31, kind: "native-file" };
  await repository.addTracks([{ ...record("asset-analysis"), sourceIdentity: identity }]);
  const player = new MusicPlayerRuntime({
    repository,
    backend: {
      decodeAudioSource: async () => ({
        sampleRate: 48000,
        numberOfChannels: 1,
        getChannelData: () => new Float32Array([.1])
      })
    },
    resolveTrackAnalysisSource: async () => ({
      url: "asset://music/asset-analysis.mp3",
      assetPath: "C:\\Music\\asset-analysis.mp3",
      transport: "asset-protocol",
      sourceIdentity: identity,
      refreshSourceIdentity: async () => identity,
      needsRevoke: false
    })
  });
  await player.initialize();
  player.startAnalysis({ trackIds: ["asset-analysis"], missingOnly: false, force: true });
  while (player.analysisSnapshot().running) await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(player.tracks[0].loudnessAnalysis.status, "DONE");
  assert.ok(Number.isFinite(player.tracks[0].loudnessAnalysis.integratedLufs));
  assert.ok(Number.isFinite(player.tracks[0].loudnessAnalysis.truePeakDbtp));
  await player.dispose();
});

test("analysis can use a current identity provider on an asset fallback before decoding", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("asset-refresh-before-decode")]);
  let refreshCalls = 0;
  let decodeCalls = 0;
  const identity = { known: true, size: 4, lastModified: 51, kind: "native-file" };
  const player = new MusicPlayerRuntime({
    repository,
    backend: {
      decodeAudioSource: async () => {
        decodeCalls += 1;
        return { sampleRate: 48000, numberOfChannels: 1, getChannelData: () => new Float32Array([.1]) };
      }
    },
    resolveTrackAnalysisSource: async () => ({
      url: "asset://music/asset-refresh-before-decode.mp3",
      assetPath: "C:\\Music\\asset-refresh-before-decode.mp3",
      transport: "asset-protocol",
      sourceIdentity: null,
      refreshSourceIdentity: async () => {
        refreshCalls += 1;
        return identity;
      },
      needsRevoke: false
    })
  });
  await player.initialize();
  player.startAnalysis({ trackIds: ["asset-refresh-before-decode"], missingOnly: false, force: true });
  while (player.analysisSnapshot().running) await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(decodeCalls, 1);
  assert.ok(refreshCalls >= 2);
  assert.equal(player.tracks[0].loudnessAnalysis.status, "DONE");
  await player.dispose();
});

test("dispose aborts analysis persistence before joining its worker", async () => {
  class PersistenceRepository extends MemoryMusicLibraryRepository {
    constructor() {
      super();
      this.persistenceStarted = false;
      this.persistenceAborted = false;
      this.releasePersistence = null;
    }
    async updateTracks(patches, options = {}) {
      if ((patches || []).some(patch => patch.loudnessAnalysis?.status === "DONE")) {
        this.persistenceStarted = true;
        return new Promise((resolve, reject) => {
          const abort = () => {
            this.persistenceAborted = true;
            reject(Object.assign(new Error("analysis persistence aborted"), { name: "AbortError" }));
          };
          options.signal?.addEventListener("abort", abort, { once: true });
          this.releasePersistence = () => resolve(0);
        });
      }
      return super.updateTracks(patches, options);
    }
  }
  const repository = new PersistenceRepository();
  await repository.addTracks([record("dispose-persistence")]);
  await repository.saveSettings({ enabled: true, currentTrackId: "dispose-persistence" });
  const player = new MusicPlayerRuntime({
    backend: {
      decodeAudioSource: async () => ({
        sampleRate: 48000,
        numberOfChannels: 1,
        getChannelData: () => new Float32Array([.1])
      })
    },
    repository,
    resolveTrackSource: async () => ({
      url: "memory:dispose-persistence",
      needsRevoke: false,
      sourceIdentity: { known: true, size: 4, lastModified: 0, kind: "native-file" },
      sourceIdentityVerified: true
    })
  });
  await player.initialize();
  player.startAnalysis({ trackIds: ["dispose-persistence"], missingOnly: false, force: true, automatic: false });
  while (!repository.persistenceStarted) await new Promise(resolve => setTimeout(resolve, 0));
  const disposing = player.dispose();
  const settled = await Promise.race([
    disposing.then(() => true),
    new Promise(resolve => setTimeout(() => resolve(false), 250))
  ]);
  if (!settled) repository.releasePersistence?.();
  await disposing;
  assert.equal(settled, true);
  assert.equal(repository.persistenceAborted, true);
  assert.equal(player.tracks[0].loudnessAnalysis, undefined);
});

test("folder imports sort naturally, skip duplicates and accept unlimited links", async () => {
  const files = [file("10.mp3", "album/sub/10.mp3"), file("2.mp3", "album/sub/2.mp3"), file("x.txt", "album/x.txt")];
  const duplicate = { id: trackIdentity(files[0]) };
  const result = await prepareMusicTrackImports(files, { existing: [duplicate], probe: async () => ({ duration: 12 }), availableBytes: 100 });
  assert.deepEqual(result.accepted.map(track => track.relativePath), ["album/sub/2.mp3"]);
  assert.equal(result.skipped[0].reason, "duplicate");
  assert.equal(result.ignored, 1);
  // In linked mode, quota is no longer enforced (streaming). Large files should be accepted.
  const largeResult = await prepareMusicTrackImports([file("large.mp3", "large.mp3", 50)], { probe: async () => ({ duration: 1 }), availableBytes: 20 });
  assert.equal(largeResult.accepted.length, 1);
  assert.equal(largeResult.accepted[0].relativePath, "large.mp3");
  assert.ok(naturalTrackCompare({ relativePath: "2.mp3" }, { relativePath: "10.mp3" }) < 0);
});

test("linked folder listing skips probes and starts with unknown duration", async () => {
  let probes = 0;
  const result = await prepareLinkedTracks({
    folderId: "nas-folder",
    entries: [
      { name: "10.mp3", relativePath: "album/10.mp3", size: 100, lastModified: 1 },
      { name: "2.mp3", relativePath: "album/2.mp3", size: 200, lastModified: 2 }
    ],
    probe: async () => { probes += 1; throw new Error("probe must not run while listing"); }
  });
  assert.equal(probes, 0);
  assert.deepEqual(result.accepted.map(track => track.relativePath), ["album/2.mp3", "album/10.mp3"]);
  assert.deepEqual(result.accepted.map(track => track.duration), [0, 0]);
});

test("same-root relink reuses track IDs while different roots remain distinct", async () => {
  const previous = {
    id: "legacy-stable-id",
    folderId: "root-a",
    relativePath: "Album/song.mp3",
    size: 10,
    lastModified: 1,
    sourceIdentity: { known: true, size: 10, lastModified: 1, kind: "native-file", fingerprint: null },
    duration: 42,
    loudnessAnalysis: { integratedLufs: -18 },
    order: 4
  };
  const relinked = await prepareLinkedTracks({
    folderId: "root-a",
    entries: [{ name: "song.mp3", relativePath: "Album/song.mp3", size: 12, lastModified: 2, sourceKind: "native-file" }],
    existing: [previous]
  });
  assert.equal(relinked.accepted.length, 1);
  assert.equal(relinked.accepted[0].id, previous.id);
  assert.equal(relinked.accepted[0].order, previous.order);
  const otherRoot = await prepareLinkedTracks({
    folderId: "root-b",
    entries: [{ name: "song.mp3", relativePath: "Album/song.mp3", size: 12, lastModified: 2, sourceKind: "native-file" }],
    existing: [previous]
  });
  assert.equal(otherRoot.accepted.length, 1);
  assert.notEqual(otherRoot.accepted[0].id, previous.id);
});

test("linked folder ID reuse requires canonical platform identity", async () => {
  let nextId = 0;
  const createId = () => `new-${++nextId}`;
  const folders = [
    { id: "browser-root", kind: "browser-handle", name: "Music", handle: { name: "Music" } },
    { id: "native-root", kind: "tauri-path", name: "Music", rootIdentity: "/canonical/music" }
  ];
  const browserHandle = { isSameEntry: async () => true };
  assert.equal(await resolveLinkedFolderId({ kind: "browser-handle", handle: browserHandle, existingFolders: folders, createId }), "browser-root");
  assert.equal(await resolveLinkedFolderId({ kind: "browser-handle", handle: { name: "Music" }, existingFolders: folders, createId }), "new-1");
  assert.equal(await resolveLinkedFolderId({ kind: "tauri-path", rootIdentity: "/canonical/music", existingFolders: folders, createId }), "native-root");
  assert.equal(await resolveLinkedFolderId({ kind: "tauri-path", rootIdentity: "/different/music", existingFolders: folders, createId }), "new-2");
  assert.equal(await resolveLinkedFolderId({ kind: "tauri-path", existingFolders: folders, createId }), "new-3");
});

test("linked native metadata keeps an unavailable mtime explicitly unknown", async () => {
  const result = await prepareLinkedTracks({
    folderId: "native-unknown-mtime",
    entries: [{
      name: "unknown.mp3",
      relativePath: "unknown.mp3",
      size: 4,
      lastModified: null,
      sourceKind: "native-file"
    }]
  });
  assert.equal(result.accepted[0].lastModified, null);
  assert.equal(result.accepted[0].sourceIdentity.known, false);
  assert.equal(result.accepted[0].sourceIdentity.lastModified, null);
});

test("Tauri globals convert asset URLs and recursively report scoped subfolder failures", async () => {
  const calls = [];
  const readDir = async path => {
    calls.push(path);
    if (path === "C:\\Music") return [
      { name: "root.mp3", isFile: true, size: 10 },
      { name: "日本語 Album", isDirectory: true }
    ];
    if (path === "C:\\Music\\日本語 Album") return [
      { name: "空白 song.flac", isFile: true, size: 20 },
      { name: "NAS", isDirectory: true }
    ];
    throw new Error("scope denied");
  };
  const scope = {
    __TAURI__: { core: { convertFileSrc: path => `asset://${encodeURIComponent(path)}` } },
    navigator: { userAgent: "Mozilla/5.0 Windows" }
  };
  const scan = await readTauriAudioEntries("C:\\Music", { readDir });
  assert.deepEqual(scan.entries.map(entry => entry.relativePath), ["root.mp3", "日本語 Album/空白 song.flac"]);
  assert.equal(scan.entries[0].lastModified, null);
  assert.deepEqual(scan.errors.map(error => error.relativePath), ["日本語 Album/NAS"]);
  assert.deepEqual(calls, ["C:\\Music", "C:\\Music\\日本語 Album", "C:\\Music\\日本語 Album\\NAS"]);
  assert.equal(tauriConvertFileSrc("C:\\Music\\root.mp3", scope), "asset://C%3A%5CMusic%5Croot.mp3");
  assert.equal(tauriPathBasename("C:\\Music\\日本語 Album"), "日本語 Album");
  assert.equal(isTauriAndroidEnvironment(scope), false);
});

test("Tauri desktop music commands use opaque stream URLs without exposing the absolute path", async () => {
  const calls = [];
  const scope = {
    __TAURI__: {
      core: {
        invoke: async (command, args) => {
          calls.push([command, args]);
          if (command === "scan_music_folder") return { streamToken: "a".repeat(32), entries: [], errors: [] };
          if (command === "register_music_folder") return "b".repeat(32);
          if (command === "get_music_stream_info") return { origin: "http://127.0.0.1:45678", transport: "loopback-http-stream" };
          if (command === "get_music_file_identity_by_path") return { size: 4, lastModified: null, kind: "native-file" };
          if (command === "cancel_music_folder_job" || command === "get_music_folder_job_status") return { physicalDrained: false, physicalState: "QUARANTINED" };
          return true;
        }
      }
    },
    navigator: { userAgent: "Mozilla/5.0 Windows" }
  };
  assert.equal(isTauriDesktopEnvironment(scope), true);
  const scan = await scanTauriMusicFolder("C:\\Music\\日本語", scope);
  assert.equal(scan.streamToken.length, 32);
  assert.equal(await registerTauriMusicFolder("C:\\Music\\日本語", scope), "b".repeat(32));
  assert.equal((await getTauriMusicStreamInfo(scope)).origin, "http://127.0.0.1:45678");
  assert.deepEqual(await getTauriMusicFileIdentityByPath("C:\\Music\\日本語\\song.mp3", scope), {
    size: 4,
    lastModified: null,
    kind: "native-file"
  });
  assert.equal(await revokeTauriMusicFolder("b".repeat(32), scope), true);
  const owner = { jobId: "job-1", rootOwner: "root-1", flightOwner: "flight-1", generation: 3 };
  assert.equal((await cancelTauriMusicFolderJob(owner, scope)).physicalDrained, false);
  assert.equal((await getTauriMusicFolderJobStatus(owner, scope)).physicalState, "QUARANTINED");
  assert.deepEqual(calls.at(-2)[1], { jobId: "job-1", rootOwner: "root-1", flightOwner: "flight-1", generation: 3 });
  assert.deepEqual(calls.at(-1)[1], { jobId: "job-1", rootOwner: "root-1", flightOwner: "flight-1", generation: 3 });
  const url = tauriMusicStreamUrl("a".repeat(32), "日本語 Album/space% song.mp3", scope, "http://127.0.0.1:45678");
  assert.match(url, /^http:\/\/127\.0\.0\.1:45678\/track\/a{32}\/[A-Za-z0-9_-]+$/);
  assert.equal(url.includes("C:"), false);
  const linuxScope = {
    __TAURI__: { core: { convertFileSrc() {}, invoke: scope.__TAURI__.core.invoke } },
    navigator: { userAgent: "Mozilla/5.0 X11; Linux x86_64" }
  };
  assert.match(tauriMusicStreamUrl("a".repeat(32), "song.mp3", linuxScope, "http://127.0.0.1:45678"), /^http:\/\/127\.0\.0\.1:45678\/track\/a{32}\/[A-Za-z0-9_-]+$/);
  assert.match(tauriLegacyMusicStreamUrl("a".repeat(32), "song.mp3", scope), /^http:\/\/yu-music\.localhost\/track\/a{32}\/[A-Za-z0-9_-]+$/);
  assert.equal(tauriMusicTransportMode({ __YU_MUSIC_TRANSPORT__: "legacy-custom" }), "legacy-custom");
  assert.equal(tauriMusicTransportMode({ location: { search: "?musicTransport=asset" } }), "asset");
  assert.deepEqual(calls.map(([command]) => command), ["scan_music_folder", "register_music_folder", "get_music_stream_info", "get_music_file_identity_by_path", "revoke_music_folder", "cancel_music_folder_job", "get_music_folder_job_status"]);
});

test("Tauri stream token identity rejects a token retained after invalidation or replacement", () => {
  assert.equal(tauriMusicStreamTokenIsCurrent({
    token: "a",
    expectedGeneration: 3,
    currentToken: "a",
    currentGeneration: 3
  }), true);
  assert.equal(tauriMusicStreamTokenIsCurrent({
    token: "a",
    expectedGeneration: 3,
    currentToken: "a",
    currentGeneration: 4
  }), false);
  assert.equal(tauriMusicStreamTokenIsCurrent({
    token: "a",
    expectedGeneration: 3,
    currentToken: "b",
    currentGeneration: 3
  }), false);
});

test("a cancelled last stream-info consumer prevents an unstarted native query", async () => {
  let nativeCalls = 0;
  const owner = createTauriMusicStreamInfoOwner({
    getStreamInfo: async () => {
      nativeCalls += 1;
      return { origin: "http://127.0.0.1:45678" };
    },
    timeoutMs: 50,
    abortError: () => Object.assign(new Error("aborted"), { name: "AbortError", code: "music-aborted" }),
    timeoutError: () => Object.assign(new Error("timed out"), { code: "music-recoverable" })
  });
  const controller = new AbortController();
  const pending = owner.resolve(controller.signal);
  controller.abort();
  await assert.rejects(pending, error => error?.code === "music-aborted");
  await flushMicrotasks();
  assert.equal(nativeCalls, 0);
  assert.equal((await owner.resolve()).origin, "http://127.0.0.1:45678");
  assert.equal(nativeCalls, 1);
  owner.dispose();
});

test("disposing the stream-info owner prevents a pending native start", async () => {
  let nativeCalls = 0;
  const owner = createTauriMusicStreamInfoOwner({
    getStreamInfo: () => {
      nativeCalls += 1;
      return Promise.resolve({ origin: "http://127.0.0.1:45678" });
    },
    timeoutMs: 50,
    abortError: () => Object.assign(new Error("aborted"), { name: "AbortError", code: "music-aborted" })
  });
  const pending = owner.resolve();
  owner.dispose();
  await assert.rejects(pending, error => error?.code === "music-aborted");
  await flushMicrotasks();
  assert.equal(nativeCalls, 0);
});

test("an in-flight stream-info owner outlives a cancelled consumer and settles once", async () => {
  let nativeCalls = 0;
  let releaseNative;
  const owner = createTauriMusicStreamInfoOwner({
    getStreamInfo: () => {
      nativeCalls += 1;
      return new Promise(resolve => { releaseNative = resolve; });
    },
    timeoutMs: 100,
    abortError: () => Object.assign(new Error("aborted"), { name: "AbortError", code: "music-aborted" }),
    timeoutError: () => Object.assign(new Error("timed out"), { code: "music-recoverable" })
  });
  const controller = new AbortController();
  const cancelled = owner.resolve(controller.signal);
  while (!releaseNative) await new Promise(resolve => setTimeout(resolve, 0));
  controller.abort();
  await assert.rejects(cancelled, error => error?.code === "music-aborted");
  const surviving = owner.resolve();
  releaseNative({ origin: "http://127.0.0.1:45678" });
  assert.equal((await surviving).origin, "http://127.0.0.1:45678");
  assert.equal(nativeCalls, 1);
  owner.dispose();
});

test("a timed-out stream-info owner retires its cache while retaining late settlement ownership", async () => {
  let nativeCalls = 0;
  const releases = [];
  const owner = createTauriMusicStreamInfoOwner({
    getStreamInfo: () => {
      nativeCalls += 1;
      return new Promise(resolve => releases.push(resolve));
    },
    timeoutMs: 5,
    abortError: () => Object.assign(new Error("aborted"), { name: "AbortError", code: "music-aborted" }),
    timeoutError: () => Object.assign(new Error("timed out"), { code: "music-recoverable" })
  });
  await assert.rejects(owner.resolve(), error => error?.code === "music-recoverable");
  assert.equal(nativeCalls, 1);
  assert.deepEqual(owner.snapshot(), {
    logical: "RETIRED",
    physical: "DRAINING",
    quarantined: true,
    consumers: 0,
    nativeStarted: true,
    nativeSettled: false
  });
  await assert.rejects(owner.resolve(), error => error?.code === "NATIVE_BUSY");
  assert.equal(nativeCalls, 1, "undrained native invoke has one physical owner");
  releases[0]({ origin: "http://127.0.0.1:45678" });
  await flushMicrotasks();
  assert.deepEqual(owner.snapshot(), { logical: null, physical: null, quarantined: false });
  const retry = owner.resolve();
  while (releases.length < 2) await new Promise(resolve => setTimeout(resolve, 0));
  releases[1]({ origin: "http://127.0.0.1:45679" });
  assert.equal((await retry).origin, "http://127.0.0.1:45679");
  assert.equal(nativeCalls, 2);
  owner.dispose();
});

test("duration patches are persisted without rewriting the linked playlist", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([{ id: "linked", folderId: "folder", relativePath: "song.mp3", duration: 0, order: 0 }]);
  assert.equal(await repository.updateTracks([{ id: "linked", duration: 123.5 }]), 1);
  assert.equal((await repository.listTracks())[0].duration, 123.5);
});

test("manual selection starts playback before settings persistence settles and uses a short fade", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("a", 0), record("b", 1)]);
  await repository.saveSettings({ enabled: true, currentTrackId: "a" });
  const backend = new FakeBackend();
  const player = new MusicPlayerRuntime({ backend, repository, objectUrl: fakeUrls });
  await player.initialize();
  let releaseSave;
  let saveStarted = false;
  const originalSave = repository.saveSettings.bind(repository);
  repository.saveSettings = async settings => {
    if (settings.currentTrackId === "b") {
      saveStarted = true;
      await new Promise(resolve => { releaseSave = resolve; });
    }
    return originalSave(settings);
  };

  const selecting = player.select("b");
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(saveStarted, true);
  assert.equal(player.activeTrackId, "b");
  assert.equal(backend.plays.at(-1).options.fadeIn, .05);
  assert.equal(backend.plays.at(-1).options.fadeOut, .05);
  releaseSave();
  assert.equal(await selecting, true);
  assert.equal((await repository.loadSettings()).currentTrackId, "b");
  repository.saveSettings = originalSave;
  await player.dispose();
});

test("a failed candidate does not make fallback playback wait for its settings save", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("a", 0), record("b", 1), record("c", 2)]);
  await repository.saveSettings({ enabled: true, currentTrackId: "a" });
  const backend = new FakeBackend();
  let releaseSave;
  let saveStarted = false;
  const originalSave = repository.saveSettings.bind(repository);
  repository.saveSettings = async settings => {
    if (settings.currentTrackId === "b") {
      saveStarted = true;
      await new Promise(resolve => { releaseSave = resolve; });
    }
    return originalSave(settings);
  };
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    objectUrl: fakeUrls,
    resolveTrackSource: async track => {
      if (track.id === "b") throw Object.assign(new Error("broken candidate"), { code: "music-track-error" });
      return { url: `memory:${track.id}`, needsRevoke: false };
    }
  });
  await player.initialize();

  const selecting = player.select("b");
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(saveStarted, true);
  const result = await Promise.race([
    selecting,
    new Promise(resolve => setTimeout(() => resolve("save-blocked"), 50))
  ]);
  assert.equal(result, true);
  assert.equal(player.activeTrackId, "c");
  assert.equal(backend.plays.at(-1).url, "memory:c");
  releaseSave();
  await player.flushSettings();
  assert.equal((await repository.loadSettings()).currentTrackId, "c");
  repository.saveSettings = originalSave;
  await player.dispose();
});

test("rapid selections serialize settings snapshots and auto-next keeps the longer fade", async () => {
  class DelayedRepository extends MemoryMusicLibraryRepository {
    constructor() { super(); this.savedIds = []; }
    async saveSettings(settings) {
      this.savedIds.push(settings.currentTrackId);
      if (settings.currentTrackId === "b") await new Promise(resolve => setTimeout(resolve, 8));
      return super.saveSettings(settings);
    }
  }
  const repository = new DelayedRepository();
  await repository.addTracks([record("a", 0), record("b", 1), record("c", 2)]);
  await repository.saveSettings({ enabled: true, currentTrackId: "a" });
  const backend = new FakeBackend();
  const player = new MusicPlayerRuntime({ backend, repository, objectUrl: fakeUrls });
  await player.initialize();
  const first = player.select("b");
  const second = player.select("c");
  assert.equal(await first, false);
  assert.equal(await second, true);
  await player.flushSettings();
  const rapidSaveIds = repository.savedIds.slice(repository.savedIds.lastIndexOf("b"));
  assert.equal(rapidSaveIds[0], "b");
  assert.equal(rapidSaveIds.at(-1), "c");
  assert.equal((await repository.loadSettings()).currentTrackId, "c");
  await player.next({ source: "auto-next", modal: false, userInitiated: false });
  assert.equal(backend.plays.at(-1).options.fadeIn, .18);
  assert.equal(backend.plays.at(-1).options.fadeOut, .18);
  await player.dispose();
});

test("player diagnostics keep the playing trace through synchronous media events and commit", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("diagnostic")]);
  await repository.saveSettings({ enabled: true, currentTrackId: "diagnostic" });
  const logs = [];
  const diagnostics = new MusicPerformanceDiagnostics({ enabled: true, logger: message => logs.push(message) });
  const player = new MusicPlayerRuntime({
    backend: new DiagnosticBackend(),
    repository,
    objectUrl: fakeUrls,
    performanceDiagnostics: diagnostics
  });
  await player.initialize();
  assert.equal(await player.playCurrent({ source: "manual-select" }), true);
  await flushMicrotasks();
  const snapshot = diagnostics.snapshot();
  assert.equal(snapshot.active, null);
  assert.equal(snapshot.last.trackId, "diagnostic");
  assert.ok(snapshot.last.marks["element.play() resolved"] >= 0);
  assert.ok(snapshot.last.marks.commitPlayback >= 0);
  assert.match(logs[0], /playing/);
  await player.dispose();
});

test("loopback transport falls back to the asset source once without advancing tracks", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([{ id: "fallback", folderId: "folder", relativePath: "fallback.mp3", duration: 10, order: 0 }]);
  await repository.saveSettings({ enabled: true, currentTrackId: "fallback" });
  const attempts = [];
  const backend = new FakeBackend();
  const originalPlay = backend.play.bind(backend);
  backend.play = async (url, options) => {
    attempts.push(url);
    if (url.startsWith("http://127.0.0.1:")) throw new Error("loopback unavailable");
    return originalPlay(url, options);
  };
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    resolveTrackSource: async () => ({
      url: "http://127.0.0.1:43123/track/token/song",
      transport: "loopback-http-stream",
      fallback: { url: "asset://fallback.mp3", transport: "asset-protocol", assetPath: "C:\\Music\\fallback.mp3" },
      needsRevoke: false
    })
  });
  await player.initialize();
  assert.equal(await player.playCurrent(), true);
  assert.deepEqual(attempts, ["http://127.0.0.1:43123/track/token/song", "asset://fallback.mp3"]);
  assert.equal(player.activeTrackId, "fallback");
  assert.equal(player.handle.musicTransport, "asset-protocol");
  await player.dispose();
});

test("a media error retries the same track through its asset fallback before quarantine", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([{ id: "late-fallback", folderId: "folder", relativePath: "late.mp3", duration: 10, order: 0 }]);
  await repository.saveSettings({ enabled: true, currentTrackId: "late-fallback" });
  let resolveCalls = 0;
  const backend = new FakeBackend();
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    resolveTrackSource: async () => {
      resolveCalls += 1;
      return {
        url: "http://127.0.0.1:43123/track/token/late",
        transport: "loopback-http-stream",
        fallback: { url: "asset://late.mp3", transport: "asset-protocol" },
        needsRevoke: false
      };
    }
  });
  let analysisStarts = 0;
  player.analyzeTrackNow = async (_track, signal) => {
    analysisStarts += 1;
    await new Promise((resolve, reject) => {
      signal?.addEventListener("abort", () => reject(Object.assign(new Error("aborted"), { name: "AbortError" })), { once: true });
    });
  };
  await player.initialize();
  assert.equal(await player.playCurrent(), true);
  player.startAnalysis({ trackIds: ["late-fallback"], missingOnly: false, force: true, automatic: false });
  const failedHandle = player.handle;
  await failedHandle.onError(failedHandle);
  assert.equal(resolveCalls, 1);
  assert.equal(analysisStarts, 0);
  assert.equal(player.activeTrackId, "late-fallback");
  assert.equal(player.handle.url, "asset://late.mp3");
  assert.equal(player.failedTrackIds.size, 0);
  await player.dispose();
});

test("automatic analysis waits for an idle playback window", async () => {
  class AnalysisBackend extends FakeBackend {
    constructor() { super(); this.decodeCalls = 0; }
    async decodeAudioSource({ signal }) {
      this.decodeCalls += 1;
      await new Promise(resolve => setTimeout(resolve, 1));
      if (signal?.aborted) {
        const error = new Error("aborted");
        error.name = "AbortError";
        throw error;
      }
      return { sampleRate: 48000, numberOfChannels: 1, getChannelData: () => new Float32Array(4800) };
    }
  }
  const repository = new MemoryMusicLibraryRepository();
  const source = new Blob([new Uint8Array(8)], { type: "audio/mpeg" });
  Object.defineProperty(source, "name", { value: "idle.mp3" });
  await repository.addTracks([{ id: "idle", folderId: "folder", relativePath: "idle.mp3", duration: 10, blob: source, order: 0 }]);
  await repository.saveSettings({ enabled: true, currentTrackId: "idle" });
  const backend = new AnalysisBackend();
  const player = new MusicPlayerRuntime({ backend, repository, resolveTrackSource: async () => ({ url: "blob:idle", file: source, needsRevoke: false }) });
  await player.initialize();
  assert.equal(await player.playCurrent(), true);
  player.startBackgroundAnalysis({ delayMs: 0 });
  await new Promise(resolve => setTimeout(resolve, 30));
  assert.equal(backend.decodeCalls, 0);
  await player.stopCurrent();
  await new Promise(resolve => setTimeout(resolve, 320));
  assert.equal(backend.decodeCalls, 1);
  await player.dispose();
});

test("committed Normalization demand keeps only the latest track and waits for resolver cleanup", async () => {
  const repository = new MemoryMusicLibraryRepository();
  const tracks = [record("commit-a"), record("commit-b", 1), record("commit-c", 2)];
  await repository.addTracks(tracks);
  await repository.saveSettings({
    enabled: true,
    currentTrackId: "commit-a",
    normalization: { enabled: true }
  });
  const resolverCalls = [];
  const decodedTrackIds = [];
  let releaseA;
  let signalA = null;
  const backend = new FakeBackend();
  backend.decodeAudioSource = async ({ trackId }) => {
    decodedTrackIds.push(String(trackId));
    return {
      sampleRate: 48000,
      numberOfChannels: 1,
      getChannelData: () => new Float32Array(4800)
    };
  };
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    objectUrl: fakeUrls,
    resolveTrackSource: (track, { signal } = {}) => {
      resolverCalls.push(String(track.id));
      const source = {
        url: "memory:" + track.id,
        file: track.blob,
        transport: "local-blob",
        needsRevoke: false
      };
      if (track.id === "commit-a") {
        signalA = signal;
        return new Promise(resolve => { releaseA = () => resolve(source); });
      }
      return source;
    }
  });
  await player.initialize();
  player.handle = {};
  player.activeTrackId = "commit-a";
  player.requestCommittedNormalizationAnalysis(player.tracks[0]);
  while (!releaseA) await new Promise(resolve => setTimeout(resolve, 0));

  for (const id of ["commit-b", "commit-c"]) {
    const track = player.tracks.find(item => item.id === id);
    player.settings.currentTrackId = id;
    player.activeTrackId = id;
    player.requestCommittedNormalizationAnalysis(track);
  }

  assert.equal(signalA.aborted, true);
  assert.deepEqual(player.analysisQueue, []);
  assert.deepEqual(player.normalizationAnalysisRequest?.trackIds, ["commit-c"]);
  assert.deepEqual(resolverCalls, ["commit-a"], "new source resolution must wait for the cancelled resolver owner");
  releaseA();
  while (resolverCalls.length < 2) await new Promise(resolve => setTimeout(resolve, 0));
  while (player.analysisSnapshot().running) await new Promise(resolve => setTimeout(resolve, 0));
  assert.deepEqual(resolverCalls, ["commit-a", "commit-c"]);
  assert.deepEqual(decodedTrackIds, ["commit-c"]);
  assert.equal(player.analysisStates.get("commit-c"), "DONE");
  await player.dispose();
});

test("cancelled decoder retains analysis ownership until its native task settles", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("decode-a"), record("decode-b", 1)]);
  await repository.saveSettings({
    enabled: true,
    currentTrackId: "decode-a",
    normalization: { enabled: true }
  });
  const resolverCalls = [];
  const decoderCalls = [];
  let releaseA;
  let signalA = null;
  const backend = new FakeBackend();
  backend.decodeAudioSource = ({ trackId }, signal) => {
    decoderCalls.push(String(trackId));
    if (trackId === "decode-a") {
      signalA = signal;
      return new Promise(resolve => {
        releaseA = () => resolve({
          sampleRate: 48000,
          numberOfChannels: 1,
          getChannelData: () => new Float32Array(4800)
        });
      });
    }
    return Promise.resolve({
      sampleRate: 48000,
      numberOfChannels: 1,
      getChannelData: () => new Float32Array(4800)
    });
  };
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    objectUrl: fakeUrls,
    resolveTrackSource: async track => {
      resolverCalls.push(String(track.id));
      return {
        url: "memory:" + track.id,
        file: track.blob,
        transport: "local-blob",
        needsRevoke: false
      };
    }
  });
  await player.initialize();
  player.handle = {};
  player.activeTrackId = "decode-a";
  player.requestCommittedNormalizationAnalysis(player.tracks[0]);
  while (!releaseA) await new Promise(resolve => setTimeout(resolve, 0));

  player.settings.currentTrackId = "decode-b";
  player.activeTrackId = "decode-b";
  player.requestCommittedNormalizationAnalysis(player.tracks[1]);
  assert.equal(signalA.aborted, true);
  assert.deepEqual(player.normalizationAnalysisRequest?.candidateIds, ["decode-b"]);
  assert.equal(player.analysisSnapshot().waitingReason, "source-cleanup");
  assert.equal(player.analysisSnapshot().cleanupPending, true);
  assert.deepEqual(resolverCalls, ["decode-a"]);
  assert.deepEqual(decoderCalls, ["decode-a"]);

  releaseA();
  while (decoderCalls.length < 2) await new Promise(resolve => setTimeout(resolve, 0));
  while (player.analysisSnapshot().running) await new Promise(resolve => setTimeout(resolve, 0));
  assert.deepEqual(resolverCalls, ["decode-a", "decode-b"]);
  assert.deepEqual(decoderCalls, ["decode-a", "decode-b"]);
  await player.dispose();
});

test("automatic Normalization demand preserves an explicit manual request", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("manual-target", 0), record("normalization-current", 1)]);
  await repository.saveSettings({ enabled: true, currentTrackId: "normalization-current" });
  const player = new MusicPlayerRuntime({
    backend: new FakeBackend(),
    repository,
    objectUrl: fakeUrls
  });
  const started = [];
  player.analyzeTrackNow = async track => {
    started.push(String(track.id));
    return null;
  };
  await player.initialize();
  assert.equal(await player.playCurrent({ source: "manual-select" }), true);
  player.startAnalysis({
    trackIds: ["manual-target"],
    missingOnly: false,
    force: true,
    automatic: false
  });
  assert.deepEqual(player.manualAnalysisRequest?.trackIds, ["manual-target"]);

  player.settings.normalization.enabled = true;
  player.requestCommittedNormalizationAnalysis(player.currentTrack());
  while (!started.includes("normalization-current")) await new Promise(resolve => setTimeout(resolve, 0));
  while (player.analysisSnapshot().running) await new Promise(resolve => setTimeout(resolve, 0));
  assert.deepEqual(started, ["normalization-current"]);
  assert.deepEqual(player.manualAnalysisRequest?.trackIds, ["manual-target"]);

  await player.stopCurrent();
  while (started.length < 2) await new Promise(resolve => setTimeout(resolve, 0));
  while (player.analysisSnapshot().running) await new Promise(resolve => setTimeout(resolve, 0));
  assert.deepEqual(started, ["normalization-current", "manual-target"]);
  await player.dispose();
});

test("same track, source, and algorithm requests coalesce while changed source identity remains distinct", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("coalesced-source")]);
  await repository.saveSettings({ enabled: true, currentTrackId: "coalesced-source" });
  const player = new MusicPlayerRuntime({
    backend: new FakeBackend(),
    repository,
    objectUrl: fakeUrls
  });
  const started = [];
  let releaseFirst;
  player.analyzeTrackNow = track => {
    started.push(String(track.id));
    if (started.length === 1) return new Promise(resolve => { releaseFirst = () => resolve(null); });
    return Promise.resolve(null);
  };
  await player.initialize();
  assert.equal(await player.playCurrent({ source: "manual-select" }), true);
  player.settings.normalization.enabled = true;

  const current = player.currentTrack();
  player.startAnalysis({
    trackIds: [current.id],
    missingOnly: false,
    force: true,
    automatic: false
  });
  while (!releaseFirst) await new Promise(resolve => setTimeout(resolve, 0));
  player.requestCommittedNormalizationAnalysis(current);
  assert.deepEqual(started, ["coalesced-source"]);
  assert.equal(player.analysisController.signal.aborted, false);

  const originalWorkKey = player.analysisWorkKey(current);
  releaseFirst();
  while (player.analysisSnapshot().running) await new Promise(resolve => setTimeout(resolve, 0));
  current.blob = new Blob([new Uint8Array(23)]);
  current.sourceIdentity = { known: true, size: 23, lastModified: 0, kind: "file" };
  current.sourceRevision += 1;
  current.cacheEpoch += 1;
  assert.notEqual(player.analysisWorkKey(current), originalWorkKey);
  player.analysisStates.delete(String(current.id));
  player.startAnalysis({
    trackIds: [current.id],
    missingOnly: false,
    force: true,
    automatic: false
  });
  while (player.analysisSnapshot().running) await new Promise(resolve => setTimeout(resolve, 0));
  assert.deepEqual(started, ["coalesced-source", "coalesced-source"]);
  await player.dispose();
});

test("a superseded automatic analysis run cannot clear the next run's playback guard", async () => {
  let releaseFirst;
  let resolveSecondStarted;
  const secondStarted = new Promise(resolve => { resolveSecondStarted = resolve; });
  const signals = [];
  class OverlappingAnalysisBackend extends FakeBackend {
    async decodeAudioSource(_source, signal) {
      signals.push(signal);
      if (signals.length === 1) {
        await new Promise(resolve => { releaseFirst = resolve; });
      } else {
        resolveSecondStarted();
        await new Promise(resolve => setTimeout(resolve, 50));
      }
      if (signal?.aborted) {
        const error = new Error("aborted");
        error.name = "AbortError";
        throw error;
      }
      return { sampleRate: 48000, numberOfChannels: 1, getChannelData: () => new Float32Array(4800) };
    }
  }
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("analysis-a"), record("analysis-b", 1)]);
  await repository.saveSettings({ enabled: true, currentTrackId: "analysis-a" });
  const backend = new OverlappingAnalysisBackend();
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    resolveTrackSource: async track => ({ url: `asset://${track.id}`, file: track.blob, needsRevoke: false })
  });
  await player.initialize();
  player.startAnalysis({ trackIds: ["analysis-a"], missingOnly: false, force: true, automatic: true });
  while (signals.length < 1) await new Promise(resolve => setTimeout(resolve, 0));
  player.startAnalysis({ trackIds: ["analysis-b"], missingOnly: false, force: true, automatic: true });
  releaseFirst();
  await secondStarted;
  assert.equal(player.analysisAutomatic, true);
  assert.equal(await player.playCurrent(), true);
  assert.equal(signals[1].aborted, true);
  await player.dispose();
});

test("foreground playback cancels every active analysis run, not only automatic runs", async () => {
  let analysisSignal = null;
  let rejectDecode = null;
  class BlockingAnalysisBackend extends FakeBackend {
    async decodeAudioSource(_source, signal) {
      analysisSignal = signal;
      return new Promise((resolve, reject) => {
        rejectDecode = reject;
        signal?.addEventListener("abort", () => {
          const error = new Error("aborted");
          error.name = "AbortError";
          reject(error);
        }, { once: true });
      });
    }
  }
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("foreground")]);
  await repository.saveSettings({ enabled: true, currentTrackId: "foreground" });
  const backend = new BlockingAnalysisBackend();
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    objectUrl: fakeUrls,
    resolveTrackSource: async track => ({ url: `memory:${track.id}`, file: track.blob, needsRevoke: false })
  });
  await player.initialize();
  player.startAnalysis({ trackIds: ["foreground"], missingOnly: false, force: true, automatic: false });
  while (!analysisSignal) await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(player.analysisSnapshot().running, true);
  assert.equal(await player.playCurrent({ source: "manual-select" }), true);
  assert.equal(analysisSignal.aborted, true);
  rejectDecode?.(new Error("late decode should be ignored"));
  while (player.analysisSnapshot().running) await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(player.analysisSnapshot().activeTrackId, null);
  assert.equal(player.activeTrackId, "foreground");
  await player.dispose();
});

test("cancelling playback before its start boundary performs no resolver or backend I/O", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("pre-abort-playback")]);
  await repository.saveSettings({ enabled: true, currentTrackId: "pre-abort-playback" });
  let resolverCalls = 0;
  let backendPlayCalls = 0;
  const backend = new FakeBackend();
  backend.play = async (...args) => {
    backendPlayCalls += 1;
    return FakeBackend.prototype.play.apply(backend, args);
  };
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    objectUrl: fakeUrls,
    resolveTrackSource: async () => {
      resolverCalls += 1;
      return { url: "memory:pre-abort-playback", needsRevoke: false };
    }
  });
  await player.initialize();
  const playback = player.playCurrent({ source: "manual-select" });
  await player.cancelPendingPlayback({ reason: "pre-abort-test" });
  assert.equal(await playback, false);
  await flushMicrotasks();
  assert.equal(resolverCalls, 0);
  assert.equal(backendPlayCalls, 0);
  await player.dispose();
});

test("cancelling after source resolution prevents a pre-aborted backend.play call", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("pre-abort-backend")]);
  await repository.saveSettings({ enabled: true, currentTrackId: "pre-abort-backend" });
  let resolverCalls = 0;
  let releaseResolver;
  let backendPlayCalls = 0;
  const backend = new FakeBackend();
  backend.play = async (...args) => {
    backendPlayCalls += 1;
    return FakeBackend.prototype.play.apply(backend, args);
  };
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    objectUrl: fakeUrls,
    resolveTrackSource: () => {
      resolverCalls += 1;
      return new Promise(resolve => {
        releaseResolver = () => resolve({ url: "memory:pre-abort-backend", needsRevoke: false });
      });
    }
  });
  await player.initialize();
  const playback = player.playCurrent({ source: "manual-select" });
  while (!releaseResolver) await new Promise(resolve => setTimeout(resolve, 0));
  releaseResolver();
  await player.cancelPendingPlayback({ reason: "pre-abort-backend-test" });
  assert.equal(await playback, false);
  await flushMicrotasks();
  assert.equal(resolverCalls, 1);
  assert.equal(backendPlayCalls, 0);
  await player.dispose();
});

test("cancelling background analysis before its start boundary does not resolve or decode the old track", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("pre-abort-analysis")]);
  await repository.saveSettings({ enabled: true, currentTrackId: "pre-abort-analysis" });
  let resolverCalls = 0;
  let decodeCalls = 0;
  const backend = new FakeBackend();
  backend.decodeAudioSource = async () => {
    decodeCalls += 1;
    return { sampleRate: 48000, numberOfChannels: 1, getChannelData: () => new Float32Array(1) };
  };
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    objectUrl: fakeUrls,
    resolveTrackSource: async () => {
      resolverCalls += 1;
      return { url: "memory:pre-abort-analysis", needsRevoke: false };
    }
  });
  await player.initialize();
  player.startAnalysis({ trackIds: ["pre-abort-analysis"], missingOnly: false, force: true, automatic: false });
  player.cancelAnalysis();
  while (player.analysisWorkerPromise) await new Promise(resolve => setTimeout(resolve, 0));
  await flushMicrotasks();
  assert.equal(resolverCalls, 0);
  assert.equal(decodeCalls, 0);
  await player.dispose();
});

test("foreground playback cancels queued background analysis before it can start new I/O", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("priority-boundary")]);
  await repository.saveSettings({ enabled: true, currentTrackId: "priority-boundary" });
  let resolverCalls = 0;
  let decodeCalls = 0;
  const backend = new FakeBackend();
  backend.decodeAudioSource = async () => {
    decodeCalls += 1;
    throw new Error("background decode should not start");
  };
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    objectUrl: fakeUrls,
    resolveTrackSource: async track => {
      resolverCalls += 1;
      return { url: `memory:${track.id}`, needsRevoke: false };
    }
  });
  await player.initialize();
  player.startAnalysis({ trackIds: ["priority-boundary"], missingOnly: false, force: true, automatic: true });
  assert.equal(await player.playCurrent({ source: "manual-select" }), true);
  await flushMicrotasks();
  assert.equal(resolverCalls, 1);
  assert.equal(decodeCalls, 0);
  await player.dispose();
});

test("cancelled playback keeps the foreground lease until a late resolver settles", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("late-foreground")]);
  await repository.saveSettings({ enabled: true, currentTrackId: "late-foreground" });
  let resolverCalls = 0;
  let decodeCalls = 0;
  let releasePlaybackResolver;
  const backend = new FakeBackend();
  backend.decodeAudioSource = async () => {
    decodeCalls += 1;
    return { sampleRate: 48000, numberOfChannels: 1, getChannelData: () => new Float32Array(1) };
  };
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    objectUrl: fakeUrls,
    resolveTrackSource: (_track, { signal } = {}) => {
      resolverCalls += 1;
      if (resolverCalls === 1) {
        return new Promise(resolve => {
          releasePlaybackResolver = () => resolve({ url: "memory:late-foreground", needsRevoke: false });
          signal?.addEventListener("abort", () => {}, { once: true });
        });
      }
      return {
        url: "memory:late-foreground-analysis",
        sourceIdentity: { known: true, size: 4, lastModified: 0, kind: "memory" },
        sourceIdentityVerified: true,
        needsRevoke: false
      };
    }
  });
  let idleNotifications = 0;
  player.onPlaybackIdle = () => { idleNotifications += 1; };
  await player.initialize();
  const playback = player.playCurrent({ source: "manual-select" });
  while (!releasePlaybackResolver) await new Promise(resolve => setTimeout(resolve, 0));
  player.startAnalysis({ trackIds: ["late-foreground"], missingOnly: false, force: true, automatic: true });
  await player.cancelPendingPlayback({ reason: "late-foreground-test" });
  await new Promise(resolve => setTimeout(resolve, 320));
  assert.equal(await playback, false);
  assert.equal(idleNotifications, 0);
  assert.equal(resolverCalls, 1);
  assert.equal(decodeCalls, 0);

  releasePlaybackResolver();
  await new Promise(resolve => setTimeout(resolve, 350));
  assert.ok(idleNotifications >= 1);
  assert.equal(resolverCalls, 2);
  assert.equal(decodeCalls, 1);
  await player.dispose();
});

test("a pre-aborted analysis operation invokes neither resolver nor decoder", async () => {
  const repository = new MemoryMusicLibraryRepository();
  let resolverCalls = 0;
  let decodeCalls = 0;
  const player = new MusicPlayerRuntime({
    backend: {
      decodeAudioSource: async () => {
        decodeCalls += 1;
        return null;
      }
    },
    repository,
    resolveTrackSource: async () => {
      resolverCalls += 1;
      return { url: "memory:pre-aborted-analysis", needsRevoke: false };
    }
  });
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(
    player.analyzeTrackNow({ id: "pre-aborted-analysis", size: 1, lastModified: 1 }, controller.signal),
    error => error?.name === "AbortError"
  );
  assert.equal(resolverCalls, 0);
  assert.equal(decodeCalls, 0);
});

test("foreground playback cancellation after analysis resolution prevents decoder I/O", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("resolved-analysis-boundary")]);
  await repository.saveSettings({ enabled: true, currentTrackId: "resolved-analysis-boundary" });
  let releaseAnalysisResolver;
  let analysisResolverCalls = 0;
  let playbackResolverCalls = 0;
  let decodeCalls = 0;
  const backend = new FakeBackend();
  backend.decodeAudioSource = async () => {
    decodeCalls += 1;
    return { sampleRate: 48000, numberOfChannels: 1, getChannelData: () => new Float32Array(1) };
  };
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    objectUrl: fakeUrls,
    resolveTrackSource: (_track, { signal } = {}) => {
      if (signal && analysisResolverCalls === 0) {
        analysisResolverCalls += 1;
        return new Promise(resolve => {
          releaseAnalysisResolver = () => resolve({ url: "memory:resolved-analysis-boundary", needsRevoke: false });
        });
      }
      playbackResolverCalls += 1;
      return { url: "memory:resolved-analysis-boundary", needsRevoke: false };
    }
  });
  await player.initialize();
  player.startAnalysis({ trackIds: ["resolved-analysis-boundary"], missingOnly: false, force: true, automatic: true });
  while (!releaseAnalysisResolver) await new Promise(resolve => setTimeout(resolve, 0));
  releaseAnalysisResolver();
  const playback = player.playCurrent({ source: "manual-select" });
  assert.equal(await playback, true);
  while (player.analysisSnapshot().running) await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(analysisResolverCalls, 1);
  assert.equal(playbackResolverCalls, 1);
  assert.equal(decodeCalls, 0);
  await player.dispose();
});

test("cancelled analysis keeps a late resolver owner until playback becomes idle", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("late-analysis-owner")]);
  await repository.saveSettings({ enabled: true, currentTrackId: "late-analysis-owner" });
  let resolverCalls = 0;
  let decodeCalls = 0;
  let releaseAnalysisResolver;
  const backend = new FakeBackend();
  backend.decodeAudioSource = async () => {
    decodeCalls += 1;
    return { sampleRate: 48000, numberOfChannels: 1, getChannelData: () => new Float32Array(4800) };
  };
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    objectUrl: fakeUrls,
    resolveTrackSource: (_track, { signal } = {}) => {
      resolverCalls += 1;
      if (resolverCalls === 1) {
        return new Promise(resolve => {
          releaseAnalysisResolver = () => resolve({ url: "memory:late-analysis", needsRevoke: false });
          signal?.addEventListener("abort", () => {}, { once: true });
        });
      }
      return {
        url: `memory:resolver-${resolverCalls}`,
        sourceIdentity: { known: true, size: 4, lastModified: 0, kind: "memory" },
        sourceIdentityVerified: true,
        needsRevoke: false
      };
    }
  });
  await player.initialize();
  player.startAnalysis({ trackIds: ["late-analysis-owner"], missingOnly: false, force: true, automatic: true });
  while (!releaseAnalysisResolver) await new Promise(resolve => setTimeout(resolve, 0));

  const playback = player.playCurrent({ source: "manual-select" });
  await new Promise(resolve => setTimeout(resolve, 320));
  // Foreground admission waits for the cancelled analysis resolver's
  // underlying operation instead of starting playback beside ownerless I/O.
  assert.equal(resolverCalls, 1);
  assert.equal(decodeCalls, 0);
  assert.equal(player.pendingPlayback?.trackId, "late-analysis-owner");
  releaseAnalysisResolver();
  assert.equal(await playback, true);
  await player.stopCurrent();
  while (resolverCalls < 3) await new Promise(resolve => setTimeout(resolve, 0));
  while (player.analysisSnapshot().running) await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(decodeCalls, 1);
  await player.dispose();
});

test("a pre-aborted metadata probe allocates no Audio element", async () => {
  const previousAudio = globalThis.Audio;
  let audioConstructors = 0;
  globalThis.Audio = class {
    constructor() { audioConstructors += 1; }
  };
  try {
    const player = new MusicPlayerRuntime({ backend: new FakeBackend(), repository: new MemoryMusicLibraryRepository() });
    const controller = new AbortController();
    controller.abort();
    await assert.rejects(
      player.runTrackDurationProbe(
        { id: "pre-abort-probe", duration: 0 },
        { url: "asset://pre-abort-probe.mp3", needsRevoke: false },
        null,
        { signal: controller.signal }
      ),
      error => error?.name === "AbortError"
    );
    assert.equal(audioConstructors, 0);
  } finally {
    if (previousAudio === undefined) delete globalThis.Audio;
    else globalThis.Audio = previousAudio;
  }
});

test("foreground playback keeps its lease while falling back after a failed candidate", async () => {
  class FailingCandidateBackend extends FakeBackend {
    async play(url, options) {
      if (url === "memory:broken") throw Object.assign(new Error("broken candidate"), { code: "music-track-error" });
      return super.play(url, options);
    }
  }
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("broken", 0), record("good", 1)]);
  await repository.saveSettings({ enabled: true, currentTrackId: "broken" });
  const backend = new FailingCandidateBackend();
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    objectUrl: fakeUrls,
    resolveTrackSource: async track => ({ url: `memory:${track.id}`, needsRevoke: false })
  });
  let analysisStarts = 0;
  let analysisSignal = null;
  player.analyzeTrackNow = (_track, signal) => {
    analysisStarts += 1;
    analysisSignal = signal;
    return new Promise((_resolve, reject) => {
      signal?.addEventListener("abort", () => {
        const error = new Error("aborted");
        error.name = "AbortError";
        reject(error);
      }, { once: true });
    });
  };
  await player.initialize();
  player.startAnalysis({ trackIds: ["broken"], missingOnly: false, force: true, automatic: false });
  while (!analysisSignal) await new Promise(resolve => setTimeout(resolve, 0));
  const selecting = player.select("broken");
  assert.equal(await selecting, true);
  assert.equal(player.activeTrackId, "good");
  assert.equal(analysisSignal.aborted, true);
  assert.equal(analysisStarts, 1);
  await player.dispose();
});

test("foreground playback keeps cancelled automatic work deferred", async () => {
  let decodeCalls = 0;
  let analysisSignal = null;
  class AutomaticAnalysisBackend extends FakeBackend {
    async decodeAudioSource(_source, signal) {
      decodeCalls += 1;
      analysisSignal = signal;
      return new Promise((resolve, reject) => {
        signal?.addEventListener("abort", () => {
          const error = new Error("aborted");
          error.name = "AbortError";
          reject(error);
        }, { once: true });
      });
    }
  }
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("automatic-foreground")]);
  await repository.saveSettings({ enabled: true, currentTrackId: "automatic-foreground" });
  const backend = new AutomaticAnalysisBackend();
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    objectUrl: fakeUrls,
    resolveTrackSource: async track => ({ url: `memory:${track.id}`, file: track.blob, needsRevoke: false })
  });
  await player.initialize();
  player.startAnalysis({ trackIds: ["automatic-foreground"], missingOnly: false, force: true, automatic: true });
  while (!analysisSignal) await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(await player.playCurrent({ source: "manual-select" }), true);
  assert.equal(analysisSignal.aborted, true);
  await new Promise(resolve => setTimeout(resolve, 320));
  assert.equal(decodeCalls, 1);
  assert.equal(player.analysisSnapshot().running, false);
  assert.equal(player.analysisIdleRequested, true);
  await player.dispose();
});

test("terminal playback failure releases foreground priority when no owner remains", async () => {
  class TerminalFailureBackend extends FakeBackend {
    async play() {
      const error = new Error("unsupported audio");
      error.code = "music-track-error";
      throw error;
    }
  }
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("terminal-failure")]);
  await repository.saveSettings({ enabled: true, currentTrackId: "terminal-failure" });
  const player = new MusicPlayerRuntime({
    backend: new TerminalFailureBackend(),
    repository,
    objectUrl: fakeUrls
  });
  let idleNotifications = 0;
  player.onPlaybackIdle = () => { idleNotifications += 1; };
  await player.initialize();
  assert.equal(await player.playCurrent({ source: "manual-select" }), false);
  assert.equal(player.pendingPlayback, null);
  assert.equal(player.foregroundPlaybackRequested, false);
  assert.equal(player.playbackPriorityActive(), false);
  assert.equal(idleNotifications, 1);
  await player.dispose();
});

test("manual analysis cancelled by playback resumes after foreground becomes idle", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("manual-resume")]);
  await repository.saveSettings({ enabled: true, currentTrackId: "manual-resume" });
  const player = new MusicPlayerRuntime({
    backend: new FakeBackend(),
    repository,
    objectUrl: fakeUrls
  });
  let analysisStarts = 0;
  player.analyzeTrackNow = (_track, signal) => {
    analysisStarts += 1;
    if (analysisStarts === 1) {
      return new Promise((_resolve, reject) => {
        signal?.addEventListener("abort", () => {
          const error = new Error("aborted");
          error.name = "AbortError";
          reject(error);
        }, { once: true });
      });
    }
    return Promise.resolve({ status: "DONE" });
  };
  await player.initialize();
  player.startAnalysis({ trackIds: ["manual-resume"], missingOnly: false, force: true, automatic: false });
  while (analysisStarts < 1) await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(player.analysisSnapshot().running, true);
  assert.equal(await player.playCurrent({ source: "manual-select" }), true);
  assert.equal(player.analysisSnapshot().running, false);
  await player.stopCurrent();
  while (analysisStarts < 2) await new Promise(resolve => setTimeout(resolve, 0));
  while (player.analysisSnapshot().running) await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(analysisStarts, 2);
  await player.dispose();
});

test("committed current-track demand resumes after playback cancels an older analysis", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("cancel-old", 0), record("cancel-current", 1)]);
  await repository.saveSettings({
    enabled: true,
    currentTrackId: "cancel-current",
    normalization: { enabled: true }
  });
  const backend = new FakeBackend();
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    objectUrl: fakeUrls,
    resolveTrackSource: async track => ({ url: `memory:${track.id}`, needsRevoke: false })
  });
  const analyzed = [];
  let firstSignal;
  let releaseCurrentAnalysis;
  let signalFirstAnalysis;
  let signalCurrentAnalysis;
  const firstAnalysisStarted = new Promise(resolve => { signalFirstAnalysis = resolve; });
  const currentAnalysisStarted = new Promise(resolve => { signalCurrentAnalysis = resolve; });
  player.analyzeTrackNow = (track, signal) => {
    analyzed.push(String(track.id));
    if (track.id === "cancel-old") {
      firstSignal = signal;
      signalFirstAnalysis();
      return new Promise((_resolve, reject) => {
        signal?.addEventListener("abort", () => {
          reject(Object.assign(new Error("aborted"), { name: "AbortError" }));
        }, { once: true });
      });
    }
    signalCurrentAnalysis();
    return new Promise(resolve => { releaseCurrentAnalysis = resolve; });
  };
  await player.initialize();
  player.startAnalysis({ trackIds: ["cancel-old"], missingOnly: false, force: true, automatic: false });
  await firstAnalysisStarted;
  assert.equal(player.analysisActiveWork?.id, "cancel-old");

  assert.equal(await player.playCurrent({ source: "manual-select" }), true);
  await waitForStablePlayback(player);
  const resumed = await Promise.race([
    currentAnalysisStarted.then(() => true),
    new Promise(resolve => setTimeout(() => resolve(false), 100))
  ]);
  assert.equal(firstSignal.aborted, true);
  assert.equal(resumed, true, "the latest committed current-track request must survive cancellation");
  assert.deepEqual(analyzed, ["cancel-old", "cancel-current"]);
  assert.equal(player.isStablePlaybackForTrack("cancel-current"), true);
  const handle = player.handle;
  assert.equal(backend.plays.length, 1);
  assert.equal(backend.stops.length, 0);

  releaseCurrentAnalysis(null);
  while (player.analysisSnapshot().running) await new Promise(resolve => setTimeout(resolve, 0));
  assert.deepEqual(player.manualAnalysisRequest?.trackIds, ["cancel-old"], "the explicit manual request remains available");
  assert.equal(player.handle, handle);
  assert.equal(player.activeTrackId, "cancel-current");
  assert.equal(backend.plays.length, 1);
  assert.equal(backend.stops.length, 0);
  await player.dispose();
});

test("manual analysis requested during playback is deferred instead of dropped", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("manual-deferred")]);
  await repository.saveSettings({ enabled: true, currentTrackId: "manual-deferred" });
  const player = new MusicPlayerRuntime({
    backend: new FakeBackend(),
    repository,
    objectUrl: fakeUrls
  });
  let analysisStarts = 0;
  player.analyzeTrackNow = async () => {
    analysisStarts += 1;
    return { status: "DONE" };
  };
  await player.initialize();
  assert.equal(await player.playCurrent({ source: "manual-select" }), true);
  const snapshot = player.startAnalysis({ trackIds: ["manual-deferred"], missingOnly: false, force: true, automatic: false });
  assert.equal(analysisStarts, 0);
  assert.equal(snapshot.deferred, true);
  assert.equal(player.snapshot().currentTrackAnalysisState, "DEFERRED");
  await player.stopCurrent();
  while (analysisStarts < 1) await new Promise(resolve => setTimeout(resolve, 0));
  while (player.analysisSnapshot().running) await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(analysisStarts, 1);
  await player.dispose();
});

test("superseding pending playback does not expose an idle window to deferred manual analysis", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("a", 0), record("b", 1), record("c", 2)]);
  await repository.saveSettings({ enabled: true, currentTrackId: "a" });
  let releaseB;
  const player = new MusicPlayerRuntime({
    backend: new FakeBackend(),
    repository,
    objectUrl: fakeUrls,
    resolveTrackSource: async track => {
      if (track.id === "b") {
        return new Promise(resolve => {
          releaseB = () => resolve({ url: "memory:b", needsRevoke: false });
        });
      }
      return { url: `memory:${track.id}`, needsRevoke: false };
    }
  });
  let analysisStarts = 0;
  player.analyzeTrackNow = async () => {
    analysisStarts += 1;
    return { status: "DONE" };
  };
  await player.initialize();
  assert.equal(await player.playCurrent({ source: "manual-select" }), true);
  player.startAnalysis({ trackIds: ["a"], missingOnly: false, force: true, automatic: false });
  assert.equal(player.analysisSnapshot().deferred, true);

  const selectingB = player.select("b");
  while (!releaseB) await new Promise(resolve => setTimeout(resolve, 0));
  const selectingC = player.select("c");
  assert.equal(player.pendingPlayback?.trackId, "c");
  assert.equal(analysisStarts, 0);

  releaseB();
  assert.equal(await selectingB, false);
  assert.equal(await selectingC, true);
  assert.equal(analysisStarts, 0);
  await player.stopCurrent();
  while (analysisStarts < 1) await new Promise(resolve => setTimeout(resolve, 0));
  while (player.analysisSnapshot().running) await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(analysisStarts, 1);
  await player.dispose();
});

test("playback starts before the fallback duration probe and persists its result", async () => {
  const previousAudio = globalThis.Audio;
  class FakeAudio {
    constructor() { this.duration = 42; this.listeners = new Map(); }
    addEventListener(type, listener) { this.listeners.set(type, listener); }
    removeAttribute() {}
    load() { queueMicrotask(() => this.listeners.get("loadedmetadata")?.()); }
  }
  globalThis.Audio = FakeAudio;
  try {
    const repository = new MemoryMusicLibraryRepository();
    await repository.addTracks([{ id: "unknown", folderId: "folder", relativePath: "song.mp3", duration: 0, order: 0 }]);
    await repository.saveSettings({ enabled: true, currentTrackId: "unknown" });
    const backend = new FakeBackend();
    const urls = { count: 0, createObjectURL() { return `blob:probe-${++this.count}`; }, revokeObjectURL() {} };
    const player = new MusicPlayerRuntime({
      backend,
      repository,
      objectUrl: urls,
      resolveTrackSource: async () => ({ url: "asset://song.mp3", needsRevoke: false, file: new Blob(["audio"]) })
    });
    await player.initialize();
    assert.equal(await player.playCurrent(), true);
    assert.equal(backend.plays[0].url, "asset://song.mp3");
    assert.equal(player.pendingPlayback, null);
    assert.equal(player.snapshot().loading, null);
    await flushMicrotasks();
    assert.equal(player.currentTrack().duration, 42);
    assert.equal((await repository.listTracks())[0].duration, 42);
  } finally {
    if (previousAudio === undefined) delete globalThis.Audio;
    else globalThis.Audio = previousAudio;
  }
});

test("post-commit duration probing does not block stable current-track analysis", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([{ id: "probe-admission", folderId: "folder", relativePath: "probe.mp3", duration: 0, order: 0 }]);
  await repository.saveSettings({ enabled: true, currentTrackId: "probe-admission" });
  const backend = new ActiveMediaBackend();
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    resolveTrackSource: async () => ({ url: "asset://probe.mp3", assetPath: "C:\\Music\\probe.mp3", needsRevoke: false })
  });
  const schedule = player.scheduleTrackDurationProbe.bind(player);
  let scheduledTask;
  player.scheduleTrackDurationProbe = (track, resolved, handle) => {
    scheduledTask = schedule(track, resolved, handle, { timeoutMs: 1000 });
    return scheduledTask;
  };
  let analysisStarts = 0;
  player.analyzeTrackNow = async () => {
    analysisStarts += 1;
    return { status: "DONE" };
  };
  await player.initialize();
  assert.equal(await player.playCurrent(), true);
  await flushMicrotasks();
  assert.ok(scheduledTask);
  assert.equal(player.foregroundCleanupOwners.size, 0);
  assert.equal(player.isStablePlaybackForTrack("probe-admission"), true);
  const result = player.analyzeCurrentTrack();
  assert.equal(result.deferred, false);
  while (player.analysisSnapshot().running) await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(analysisStarts, 1);
  await player.dispose();
});

test("a pending duration probe cannot block playback or Loading", async () => {
  const previousAudio = globalThis.Audio;
  let probeCalls = 0;
  class NeverAudio {
    constructor() { probeCalls += 1; this.duration = NaN; this.listeners = new Map(); }
    addEventListener(type, listener) { this.listeners.set(type, listener); }
    removeAttribute() {}
    load() {}
  }
  globalThis.Audio = NeverAudio;
  try {
    const repository = new MemoryMusicLibraryRepository();
    await repository.addTracks([{ id: "slow", folderId: "folder", relativePath: "slow.mp3", duration: 0, order: 0 }]);
    await repository.saveSettings({ enabled: true, currentTrackId: "slow" });
    const backend = new FakeBackend();
    const player = new MusicPlayerRuntime({
      backend,
      repository,
      resolveTrackSource: async () => ({ url: "asset://slow.mp3", assetPath: "C:\\Music\\slow.mp3", needsRevoke: false })
    });
    const loading = [];
    await player.initialize();
    player.onLoadingChange = value => loading.push(Boolean(value));
    assert.equal(await player.playCurrent(), true);
    await flushMicrotasks();
    assert.equal(probeCalls, 1);
    assert.equal(backend.plays.length, 1);
    assert.equal(player.pendingPlayback, null);
    assert.equal(player.snapshot().loading, null);
    assert.equal(player.playing, true);
    assert.equal(loading.at(-1), false);
    assert.equal(player.failedTrackIds.size, 0);
    await player.dispose();
  } finally {
    if (previousAudio === undefined) delete globalThis.Audio;
    else globalThis.Audio = previousAudio;
  }
});

test("duration probe timeout is non-fatal after playback starts", async () => {
  const previousAudio = globalThis.Audio;
  class NeverAudio {
    constructor() { this.duration = NaN; this.listeners = new Map(); }
    addEventListener(type, listener) { this.listeners.set(type, listener); }
    removeAttribute() {}
    load() {}
  }
  globalThis.Audio = NeverAudio;
  try {
    const repository = new MemoryMusicLibraryRepository();
    await repository.addTracks([{ id: "timeout", folderId: "folder", relativePath: "timeout.mp3", duration: 0, order: 0 }]);
    await repository.saveSettings({ enabled: true, currentTrackId: "timeout" });
    const backend = new FakeBackend();
    const player = new MusicPlayerRuntime({
      backend,
      repository,
      resolveTrackSource: async () => ({ url: "asset://timeout.mp3", assetPath: "C:\\Music\\timeout.mp3", needsRevoke: false })
    });
    const schedule = player.scheduleTrackDurationProbe.bind(player);
    let scheduledTask;
    player.scheduleTrackDurationProbe = (track, resolved, handle) => {
      scheduledTask = schedule(track, resolved, handle, { timeoutMs: 1 });
      return scheduledTask;
    };
    await player.initialize();
    assert.equal(await player.playCurrent(), true);
    await flushMicrotasks();
    assert.ok(scheduledTask);
    await scheduledTask;
    assert.equal(player.activeTrackId, "timeout");
    assert.equal(player.failedTrackIds.size, 0);
    assert.equal(player.snapshot().loading, null);
    await player.dispose();
  } finally {
    if (previousAudio === undefined) delete globalThis.Audio;
    else globalThis.Audio = previousAudio;
  }
});

test("duration probe failure does not quarantine the playing track", async () => {
  const previousAudio = globalThis.Audio;
  class ErrorAudio {
    constructor() { this.duration = NaN; this.listeners = new Map(); }
    addEventListener(type, listener) { this.listeners.set(type, listener); }
    removeAttribute() {}
    load() { queueMicrotask(() => this.listeners.get("error")?.()); }
  }
  globalThis.Audio = ErrorAudio;
  try {
    const repository = new MemoryMusicLibraryRepository();
    await repository.addTracks([
      { id: "a", folderId: "folder", relativePath: "a.mp3", duration: 0, order: 0 },
      { id: "b", folderId: "folder", relativePath: "b.mp3", duration: 0, order: 1 }
    ]);
    await repository.saveSettings({ enabled: true, currentTrackId: "a" });
    const backend = new FakeBackend();
    const player = new MusicPlayerRuntime({
      backend,
      repository,
      resolveTrackSource: async track => ({ url: `asset://${track.id}.mp3`, assetPath: `C:\\Music\\${track.id}.mp3`, needsRevoke: false })
    });
    await player.initialize();
    assert.equal(await player.playCurrent(), true);
    await flushMicrotasks();
    assert.equal(player.activeTrackId, "a");
    assert.equal(player.settings.currentTrackId, "a");
    assert.equal(player.failedTrackIds.size, 0);
    assert.equal(player.lastError, null);
    await player.dispose();
  } finally {
    if (previousAudio === undefined) delete globalThis.Audio;
    else globalThis.Audio = previousAudio;
  }
});

test("active media metadata is persisted without starting a fallback probe", async () => {
  const previousAudio = globalThis.Audio;
  let probeCalls = 0;
  globalThis.Audio = class {
    constructor() { probeCalls += 1; throw new Error("fallback probe should not run"); }
  };
  try {
    const repository = new MemoryMusicLibraryRepository();
    await repository.addTracks([{ id: "active", folderId: "folder", relativePath: "active.mp3", size: 4, duration: 0, order: 0 }]);
    await repository.saveSettings({ enabled: true, currentTrackId: "active" });
    const backend = new ActiveMediaBackend();
    const player = new MusicPlayerRuntime({
      backend,
      repository,
      resolveTrackSource: async () => ({ url: "asset://active.mp3", assetPath: "C:\\Music\\active.mp3", needsRevoke: false })
    });
    await player.initialize();
    assert.equal(await player.playCurrent(), true);
    const element = backend.plays[0].element;
    element.duration = 27.5;
    element.dispatchEvent(new Event("loadedmetadata"));
    await flushMicrotasks();
    assert.equal(probeCalls, 0);
    assert.equal(player.currentTrack().duration, 27.5);
    assert.equal((await repository.listTracks())[0].duration, 27.5);
    await player.dispose();
  } finally {
    if (previousAudio === undefined) delete globalThis.Audio;
    else globalThis.Audio = previousAudio;
  }
});

test("known duration skips both active-media and fallback duration probes", async () => {
  const previousAudio = globalThis.Audio;
  let probeCalls = 0;
  globalThis.Audio = class { constructor() { probeCalls += 1; } };
  try {
    const repository = new MemoryMusicLibraryRepository();
    await repository.addTracks([{ id: "known", folderId: "folder", relativePath: "known.mp3", duration: 18, order: 0 }]);
    await repository.saveSettings({ enabled: true, currentTrackId: "known" });
    const player = new MusicPlayerRuntime({
      backend: new ActiveMediaBackend(),
      repository,
      resolveTrackSource: async () => ({ url: "asset://known.mp3", needsRevoke: false })
    });
    await player.initialize();
    assert.equal(await player.playCurrent(), true);
    await flushMicrotasks();
    assert.equal(probeCalls, 0);
    assert.equal(player.currentTrack().duration, 18);
    await player.dispose();
  } finally {
    if (previousAudio === undefined) delete globalThis.Audio;
    else globalThis.Audio = previousAudio;
  }
});

test("duration persistence failure does not turn successful playback into track failure", async () => {
  const previousAudio = globalThis.Audio;
  class DurationSaveFailureRepository extends MemoryMusicLibraryRepository {
    async updateTracks(patches) {
      if ((patches || []).some(patch => Object.hasOwn(patch, "duration"))) throw new Error("duration save failed");
      return super.updateTracks(patches);
    }
  }
  class FakeAudio {
    constructor() { this.duration = 31; this.listeners = new Map(); }
    addEventListener(type, listener) { this.listeners.set(type, listener); }
    removeAttribute() {}
    load() { queueMicrotask(() => this.listeners.get("loadedmetadata")?.()); }
  }
  globalThis.Audio = FakeAudio;
  try {
    const repository = new DurationSaveFailureRepository();
    await repository.addTracks([{ id: "save-failure", folderId: "folder", relativePath: "save-failure.mp3", duration: 0, order: 0 }]);
    await repository.saveSettings({ enabled: true, currentTrackId: "save-failure" });
    const player = new MusicPlayerRuntime({
      backend: new FakeBackend(),
      repository,
      resolveTrackSource: async () => ({ url: "asset://save-failure.mp3", needsRevoke: false })
    });
    await player.initialize();
    assert.equal(await player.playCurrent(), true);
    await flushMicrotasks();
    assert.equal(player.currentTrack().duration, 31);
    assert.equal(player.activeTrackId, "save-failure");
    assert.equal(player.failedTrackIds.size, 0);
    await player.dispose();
  } finally {
    if (previousAudio === undefined) delete globalThis.Audio;
    else globalThis.Audio = previousAudio;
  }
});

test("a duration patch racing a source replacement is rejected by source revision", async () => {
  class HeldDurationRepository extends MemoryMusicLibraryRepository {
    constructor() { super(); this.releaseDuration = null; }
    async updateTracks(patches, options = {}) {
      if ((patches || []).some(patch => patch.duration === 37)) {
        return new Promise(resolve => {
          this.releaseDuration = async () => resolve(await super.updateTracks(patches, options));
        });
      }
      return super.updateTracks(patches, options);
    }
  }
  const repository = new HeldDurationRepository();
  await repository.addTracks([{
    ...record("duration-source-race"),
    duration: 0,
    sourceRevision: 0,
    cacheEpoch: 0
  }]);
  const player = new MusicPlayerRuntime({ backend: new FakeBackend(), repository });
  await player.initialize();
  const track = player.tracks.find(item => item.id === "duration-source-race");
  const savingDuration = player.persistTrackDuration(track, 37, {
    sourceRevision: 0,
    cacheEpoch: 0
  });
  while (!repository.releaseDuration) await new Promise(resolve => setTimeout(resolve, 0));

  const replacementIdentity = { known: true, size: 4, lastModified: 99, kind: "browser-file" };
  assert.equal(await player.updateResolvedTrackMetadata(track, {
    sourceIdentity: replacementIdentity,
    sourceIdentityVerified: true,
    transport: "browser-file"
  }), true);
  assert.equal(track.sourceRevision, 1);
  assert.equal(track.cacheEpoch, 1);
  assert.equal(track.duration, 0, "source replacement invalidates prior duration immediately");
  repository.releaseDuration();
  await savingDuration;

  const stored = (await repository.listTracks())[0];
  assert.equal(stored.sourceRevision, 1);
  assert.equal(stored.cacheEpoch, 1);
  assert.equal(stored.duration, 0, "the stale expected revision cannot patch the replacement row");
  assert.equal(track.duration, 0, "the stale completion cannot change the runtime read model");
  await player.dispose();
});

test("resolved source metadata persistence does not delay playback", async () => {
  class SlowMetadataRepository extends MemoryMusicLibraryRepository {
    constructor() { super(); this.releaseMetadata = null; }
    async updateTracks(patches) {
      if ((patches || []).some(patch => Object.hasOwn(patch, "size"))) {
        return new Promise(resolve => { this.releaseMetadata = () => resolve(super.updateTracks(patches)); });
      }
      return super.updateTracks(patches);
    }
  }
  const repository = new SlowMetadataRepository();
  await repository.addTracks([{ id: "metadata", folderId: "folder", relativePath: "metadata.mp3", size: 4, lastModified: 1, duration: 10, order: 0 }]);
  await repository.saveSettings({ enabled: true, currentTrackId: "metadata" });
  const sourceFile = file("metadata.mp3", "metadata.mp3", 9, 2);
  const backend = new FakeBackend();
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    resolveTrackSource: async () => ({ url: "blob:metadata", needsRevoke: false, file: sourceFile })
  });
  await player.initialize();
  assert.equal(await player.playCurrent(), true);
  assert.equal(backend.plays.length, 1);
  assert.equal(player.currentTrack().size, 9);
  let disposed = false;
  const disposing = player.dispose().then(() => { disposed = true; });
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(disposed, false);
  repository.releaseMetadata?.();
  await disposing;
  assert.equal(disposed, true);
});

test("dispose waits for a cancelled resolver until its underlying owner settles", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("dispose-resolver")]);
  await repository.saveSettings({ enabled: true, currentTrackId: "dispose-resolver" });
  let releaseResolver;
  const player = new MusicPlayerRuntime({
    backend: new FakeBackend(),
    repository,
    resolveTrackSource: (_track, { signal } = {}) => new Promise(resolve => {
      releaseResolver = () => resolve({ url: "memory:dispose-resolver", needsRevoke: false });
      signal?.addEventListener("abort", () => {}, { once: true });
    })
  });
  await player.initialize();
  const playback = player.playCurrent();
  while (!releaseResolver) await new Promise(resolve => setTimeout(resolve, 0));
  let disposed = false;
  const disposing = player.dispose().then(() => { disposed = true; });
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(disposed, false);
  assert.equal(await playback, false);
  releaseResolver();
  await disposing;
  assert.equal(disposed, true);
});

test("duration metadata from a replaced track cannot affect the new track", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([
    { id: "a", folderId: "folder", relativePath: "a.mp3", size: 1, duration: 0, order: 0 },
    { id: "b", folderId: "folder", relativePath: "b.mp3", size: 2, duration: 0, order: 1 }
  ]);
  await repository.saveSettings({ enabled: true, currentTrackId: "a" });
  const backend = new ActiveMediaBackend();
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    resolveTrackSource: async track => ({ url: `asset://${track.id}.mp3`, assetPath: `C:\\Music\\${track.id}.mp3`, needsRevoke: false })
  });
  await player.initialize();
  assert.equal(await player.playCurrent(), true);
  const firstElement = backend.plays[0].element;
  assert.equal(await player.next(), true);
  const secondElement = backend.plays[1].element;
  firstElement.duration = 11;
  firstElement.dispatchEvent(new Event("loadedmetadata"));
  secondElement.duration = 22;
  secondElement.dispatchEvent(new Event("loadedmetadata"));
  await flushMicrotasks();
  assert.equal(player.activeTrackId, "b");
  assert.equal(player.tracks.find(track => track.id === "a").duration, 0);
  assert.equal(player.tracks.find(track => track.id === "b").duration, 22);
  assert.equal(player.failedTrackIds.size, 0);
  await player.dispose();
});

test("explicit enable intent is persisted while playback is still pending", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([{
    id: "tauri-linked",
    folderId: "folder",
    relativePath: "song.mp3",
    duration: 10,
    order: 0
  }]);
  const backend = new FakeBackend();
  backend.play = async () => new Promise(() => {});
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    resolveTrackSource: async () => ({ url: "asset://song.mp3", assetPath: "C:\\Music\\song.mp3", needsRevoke: false })
  });
  const suppression = [];
  player.onSuppressionChange = value => suppression.push(value);
  await player.initialize();
  const enabling = player.enable(true);
  await new Promise(resolve => setTimeout(resolve, 30));
  assert.equal(player.pendingPlayback?.state, "loading");
  assert.equal(player.settings.enabled, true);
  assert.equal((await repository.loadSettings()).enabled, true);
  assert.deepEqual(suppression, []);
  await player.cancelPendingPlayback({ reason: "test", disable: true });
  assert.equal(await enabling, false);
});

test("disable during enable persistence cannot resurrect the committed track", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("race")]);
  const originalSave = repository.saveSettings.bind(repository);
  let releaseEnabledSave;
  repository.saveSettings = async settings => {
    if (settings.enabled && !releaseEnabledSave) await new Promise(resolve => { releaseEnabledSave = resolve; });
    return originalSave(settings);
  };
  const backend = new FakeBackend();
  const suppression = [];
  const player = new MusicPlayerRuntime({ backend, repository, objectUrl: fakeUrls });
  player.onSuppressionChange = value => suppression.push(value);
  await player.initialize();
  const enabling = player.enable(true);
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(player.settings.enabled, true);
  assert.ok(player.handle);
  let disableSettled = false;
  const disabling = player.enable(false);
  disabling.then(() => { disableSettled = true; });
  await Promise.resolve();
  assert.equal(player.settings.enabled, false);
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(disableSettled, true);
  assert.equal(player.handle, null);
  releaseEnabledSave();
  assert.equal(await enabling, true);
  assert.equal(await disabling, false);
  assert.equal(player.settings.enabled, false);
  assert.equal(player.handle, null);
  assert.deepEqual(suppression, [true, false]);
  repository.saveSettings = originalSave;
});

test("dispose releases playback before a stalled settings save settles", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("dispose-race")]);
  const originalSave = repository.saveSettings.bind(repository);
  let releaseSave;
  repository.saveSettings = async settings => {
    if (settings.enabled && !releaseSave) await new Promise(resolve => { releaseSave = resolve; });
    return originalSave(settings);
  };
  const backend = new FakeBackend();
  const player = new MusicPlayerRuntime({ backend, repository, objectUrl: fakeUrls });
  await player.initialize();
  const enabling = player.enable(true);
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.ok(player.handle);
  await player.dispose();
  assert.equal(player.handle, null);
  releaseSave();
  await enabling;
  repository.saveSettings = originalSave;
});

test("the active track continues while a replacement loads and crossfades on commit", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("a", 0), record("b", 1)]);
  const backend = new FakeBackend();
  const originalPlay = backend.play.bind(backend);
  let releaseSecond;
  backend.play = async (url, options) => {
    if (!backend.plays.length) return originalPlay(url, options);
    return new Promise(resolve => { releaseSecond = () => originalPlay(url, options).then(resolve); });
  };
  const player = new MusicPlayerRuntime({ backend, repository, objectUrl: fakeUrls });
  await player.initialize();
  assert.equal(await player.enable(true), true);
  const oldHandle = player.handle;
  const replacing = player.next();
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(player.handle, oldHandle);
  assert.equal(backend.stops.includes(oldHandle), false);
  releaseSecond();
  assert.equal(await replacing, true);
  assert.equal(player.activeTrackId, "b");
  assert.equal(backend.stops.includes(oldHandle), true);
  assert.equal(backend.stops.at(-1).stopOptions.fadeOut, .05);
});

test("cancelling a pending play rejects late completion and releases its URL", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("a")]);
  const backend = new FakeBackend();
  let release;
  backend.play = async (url, options) => new Promise(resolve => {
    release = () => resolve({ url, options, element: { paused: false, pause() {}, play: async () => {} } });
  });
  const urls = { count: 0, revoked: [], createObjectURL() { return `blob:cancel-${++this.count}`; }, revokeObjectURL(url) { this.revoked.push(url); } };
  const player = new MusicPlayerRuntime({ backend, repository, objectUrl: urls });
  await player.initialize();
  const enabling = player.enable(true);
  await new Promise(resolve => setTimeout(resolve, 0));
  await player.cancelPendingPlayback({ reason: "test", disable: true });
  assert.equal(await enabling, false);
  release();
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(player.handle, null);
  assert.equal(backend.stops.length, 1);
  assert.equal(urls.revoked.length, 1);
});

test("recoverable playback settles its attempt as interrupted and retry owns a new promise", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("a")]);
  const backend = new FakeBackend();
  backend.play = async () => { throw new DOMException("autoplay blocked", "NotAllowedError"); };
  const player = new MusicPlayerRuntime({ backend, repository, objectUrl: fakeUrls });
  await player.initialize();
  const enabling = player.enable(true);
  await new Promise(resolve => setTimeout(resolve, 0));
  const pending = player.pendingPlayback;
  const firstScope = pending?.scope;
  const sessionId = pending?.sessionId;
  assert.equal(player.pendingPlayback?.state, "recoverable");
  assert.equal(player.settings.enabled, true, "explicit enable intent survives the interrupted attempt");
  assert.equal(await enabling, false, "an interrupted attempt must settle its original caller");
  assert.equal((await firstScope.resultPromise).outcome, "INTERRUPTED");
  assert.equal(firstScope.settleCount, 1);
  assert.equal(pending.outcome, "INTERRUPTED");
  backend.play = FakeBackend.prototype.play.bind(backend);
  const retry = player.retryPendingPlayback();
  assert.equal(await retry, true, "the retry has its own completion promise");
  assert.equal(player.settings.enabled, true);
  assert.equal(player.pendingPlayback, null);
  assert.equal(sessionId > 0, true);
  assert.equal(pending.outcomes.length, 2);
  assert.equal(pending.outcomes.at(-1).outcome, "COMMITTED");
  assert.equal(pending.scope.settleCount, 1);
  await player.dispose();
});

test("a track-specific failure is quarantined and the next candidate plays", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("a", 0), record("b", 1)]);
  const backend = new FakeBackend();
  const originalPlay = backend.play.bind(backend);
  backend.play = async (url, options) => url.includes("music-") && backend.plays.length === 0 ? null : originalPlay(url, options);
  let resolutions = 0;
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    objectUrl: fakeUrls,
    resolveTrackSource: async track => ({ url: `asset://${track.id}-${++resolutions}`, needsRevoke: false })
  });
  await player.initialize();
  backend.play = async (url, options) => url.includes("asset://a-") ? null : originalPlay(url, options);
  assert.equal(await player.enable(true), true);
  assert.equal(player.activeTrackId, "b");
  assert.equal(player.failedTrackIds.has("a"), true);
  assert.equal(player.settings.enabled, true);
});

test("a track committed while paused inherits the stop pause mode", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("a", 0), record("b", 1)]);
  const backend = new FakeBackend();
  const originalPlay = backend.play.bind(backend);
  let releaseSecond;
  backend.play = async (url, options) => {
    if (!backend.plays.length) return originalPlay(url, options);
    return new Promise(resolve => { releaseSecond = () => originalPlay(url, options).then(resolve); });
  };
  const player = new MusicPlayerRuntime({ backend, repository, objectUrl: fakeUrls });
  await player.initialize();
  await player.enable(true);
  const replacing = player.next();
  await new Promise(resolve => setTimeout(resolve, 0));
  player.pause(true, "pause");
  releaseSecond();
  assert.equal(await replacing, false,
    "a track adopted while stop-pause is active is not reported as a ready playback commit");
  assert.equal(player.activeTrackId, "b");
  assert.equal(player.handle.musicTrackId, "b");
  assert.equal(player.handle.element.paused, true);
  assert.equal(player.playing, false);
  assert.notEqual(player.lastHostOutcome, "COMMITTED");
});

test("reselecting the active track cancels a replacement without reloading it", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("a", 0), record("b", 1)]);
  const backend = new FakeBackend();
  const originalPlay = backend.play.bind(backend);
  backend.play = async (url, options) => backend.plays.length ? new Promise(() => {}) : originalPlay(url, options);
  const player = new MusicPlayerRuntime({ backend, repository, objectUrl: fakeUrls });
  await player.initialize();
  await player.enable(true);
  const oldHandle = player.handle;
  const replacing = player.next();
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.ok(player.pendingPlayback);
  assert.equal(await player.select("a"), true);
  assert.equal(await replacing, false);
  assert.equal(player.pendingPlayback, null);
  assert.equal(player.handle, oldHandle);
  assert.equal(player.activeTrackId, "a");
});

test("floor change settles when playback starts instead of before the play promise", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("a", 0), record("b", 1)]);
  await repository.saveSettings({ enabled: true, currentTrackId: "a" });
  const backend = new FakeBackend();
  let releasePlayback;
  backend.play = async (url, options) => new Promise(resolve => {
    releasePlayback = () => resolve({
      url,
      options,
      element: { paused: false, currentTime: 0, duration: 10 }
    });
  });
  const player = new MusicPlayerRuntime({ backend, repository, objectUrl: fakeUrls });
  await player.initialize();
  let settled = false;
  const pending = player.onFloorChanged("1F").then(result => { settled = true; return result; });
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(settled, false);
  releasePlayback();
  assert.equal(await pending, true);
  assert.equal(settled, true);
  assert.equal(player.playing, true);
});

test("sequential player advances on end and only once per floor key", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("a", 0), record("b", 1), record("c", 2)]);
  await repository.saveSettings({ enabled: true, mode: "sequential", changeOnFloor: true, currentTrackId: "a" });
  const backend = new FakeBackend();
  const player = new MusicPlayerRuntime({ backend, repository, objectUrl: fakeUrls });
  await player.initialize();
  await player.onFloorChanged("1F");
  assert.equal(player.settings.currentTrackId, "a");
  await player.onFloorChanged("1F");
  assert.equal(player.settings.currentTrackId, "a");
  await player.onFloorChanged("2F");
  assert.equal(player.settings.currentTrackId, "b");
  await player.onTrackEnded();
  assert.equal(player.settings.currentTrackId, "c");
  await player.next();
  assert.equal(player.settings.currentTrackId, "a");
});

test("changeOnFloor=false keeps the current track across floor handoffs", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("a", 0), record("b", 1)]);
  await repository.saveSettings({ enabled: true, mode: "sequential", changeOnFloor: false, currentTrackId: "a" });
  const backend = new FakeBackend();
  const player = new MusicPlayerRuntime({ backend, repository, objectUrl: fakeUrls });
  await player.initialize();
  await player.onFloorChanged("1F");
  const playCount = backend.plays.length;
  await player.onFloorChanged("2F");
  assert.equal(player.settings.currentTrackId, "a");
  assert.equal(backend.plays.length, playCount);
  await player.dispose();
});

test("changeOnFloor=false starts the current track after a floor handoff without a handle", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("a", 0), record("b", 1)]);
  await repository.saveSettings({ enabled: true, mode: "sequential", changeOnFloor: false, currentTrackId: "a" });
  const backend = new FakeBackend();
  const player = new MusicPlayerRuntime({ backend, repository, objectUrl: fakeUrls });
  await player.initialize();
  player.lastFloorKey = "1F";
  assert.equal(await player.onFloorChanged("2F"), true);
  assert.equal(player.activeTrackId, "a");
  assert.equal(backend.plays.length, 1);
  await player.dispose();
});

test("shuffle bag visits every track without immediate repeat", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("a", 0), record("b", 1), record("c", 2)]);
  await repository.saveSettings({ enabled: true, mode: "shuffle", currentTrackId: "a" });
  const backend = new FakeBackend();
  const player = new MusicPlayerRuntime({ backend, repository, random: () => .9, objectUrl: fakeUrls });
  await player.initialize();
  const visited = [];
  for (let index = 0; index < 3; index++) { await player.next(); visited.push(player.settings.currentTrackId); }
  assert.equal(new Set(visited).size, 3);
  assert.notEqual(visited[0], "a");
});

test("explicit disable restores stock BGM while clear preserves enabled intent", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("a")]);
  const backend = new FakeBackend();
  const player = new MusicPlayerRuntime({ backend, repository, objectUrl: fakeUrls });
  const suppression = [];
  player.onSuppressionChange = value => suppression.push(value);
  await player.initialize();
  assert.equal(await player.enable(true), true);
  await player.enable(false);
  await player.enable(true);
  await player.clearTracks();
  assert.deepEqual(suppression, [true, false, true, false]);
  assert.equal(player.tracks.length, 0);
  assert.equal(player.settings.enabled, true);
  assert.equal((await repository.loadSettings()).enabled, true);
});

test("all unplayable tracks keep explicit ON intent while restoring stock BGM", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("a"), record("b", 1)]);
  const backend = new FakeBackend();
  backend.play = async () => null;
  const player = new MusicPlayerRuntime({ backend, repository, objectUrl: fakeUrls });
  const suppression = [];
  player.onSuppressionChange = value => suppression.push(value);
  await player.initialize();
  assert.equal(await player.enable(true), false);
  assert.equal(player.settings.enabled, true);
  assert.equal((await repository.loadSettings()).enabled, true);
  // OFF→ON never suppresses the stock BGM until a user track has actually started.
  assert.deepEqual(suppression, [false]);
});

test("persisted enabled player also falls back when the first floor cannot play", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("a")]);
  await repository.saveSettings({ enabled: true, currentTrackId: "a" });
  const backend = new FakeBackend();
  backend.play = async () => null;
  const player = new MusicPlayerRuntime({ backend, repository, objectUrl: fakeUrls });
  const suppression = [];
  player.onSuppressionChange = value => suppression.push(value);
  await player.initialize();
  assert.equal(await player.onFloorChanged("1F"), false);
  assert.equal(player.settings.enabled, true);
  assert.equal((await repository.loadSettings()).enabled, true);
  assert.deepEqual(suppression, [false]);
});

test("external AbortError settles one INTERRUPTED attempt and leaves the old handle intact", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("abort-active", 0), record("abort-pending", 1)]);
  await repository.saveSettings({ enabled: true, currentTrackId: "abort-active" });
  const source = deferred();
  const sourceStarted = deferred();
  const backend = new FakeBackend();
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    resolveTrackSource: async track => {
      if (track.id === "abort-pending") {
        sourceStarted.resolve();
        return source.promise;
      }
      return { url: `memory:${track.id}`, needsRevoke: false };
    }
  });
  await player.initialize();
  assert.equal(await player.playCurrent(), true);
  const oldHandle = player.handle;

  const selecting = player.select("abort-pending");
  await sourceStarted.promise;
  const pending = player.pendingPlayback;
  const attemptOutcome = pending.scope.resultPromise;
  const externalAbort = Object.assign(new Error("resolver aborted outside its operation scope"), { name: "AbortError" });
  source.reject(externalAbort);

  const outcome = await attemptOutcome;
  assert.equal(await selecting, false);
  assert.equal(outcome.outcome, "INTERRUPTED");
  assert.equal(pending.scope.settleCount, 1);
  assert.equal(pending.outcomes.length, 1);
  assert.equal((await pending.outcomePromise).outcome, "INTERRUPTED");
  assert.equal(player.pendingPlayback, null);
  assert.equal(player.snapshot().loading, null);
  assert.equal(player.handle, oldHandle);
  assert.equal(player.activeTrackId, "abort-active");
  assert.equal(player.settings.currentTrackId, "abort-pending");
  assert.equal(player.backgroundIoSnapshot().foreground, false);
  assert.equal(backend.plays.length, 1);
  await player.dispose();
});

test("an old active handle error cannot cancel or roll back a newer pending selection", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("old-error-active", 0), record("new-selection-pending", 1)]);
  await repository.saveSettings({ enabled: true, currentTrackId: "old-error-active" });
  const source = deferred();
  const sourceStarted = deferred();
  const backend = new FakeBackend();
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    resolveTrackSource: async track => {
      if (track.id === "new-selection-pending") {
        sourceStarted.resolve();
        return source.promise;
      }
      return { url: `memory:${track.id}`, needsRevoke: false };
    }
  });
  await player.initialize();
  assert.equal(await player.playCurrent(), true);
  const oldHandle = player.handle;
  const selection = player.select("new-selection-pending");
  await sourceStarted.promise;
  const pending = player.pendingPlayback;
  const attemptOutcome = pending.scope.resultPromise;

  oldHandle.ended = true;
  oldHandle.error = Object.assign(new Error("old track ended with an error"), { code: "music-track-error" });
  await oldHandle.onError(oldHandle);
  assert.equal(player.pendingPlayback, pending);
  assert.equal(player.pendingTrack()?.id, "new-selection-pending");
  assert.equal(player.settings.currentTrackId, "new-selection-pending");
  assert.equal(player.activeTrackId, null, "the failed old handle is detached while its replacement remains pending");
  assert.equal(player.snapshot().loading.trackId, "new-selection-pending");
  assert.equal(pending.scope.settled, false);

  source.resolve({ url: "memory:new-selection-pending", needsRevoke: false });
  assert.equal(await selection, true);
  assert.equal((await attemptOutcome).outcome, "COMMITTED");
  assert.equal(pending.scope.settleCount, 1);
  assert.equal(player.settings.currentTrackId, "new-selection-pending");
  assert.equal(player.activeTrackId, "new-selection-pending");
  assert.equal(backend.plays.length, 2);
  await player.dispose();
});

test("public StopAll fences and revokes a source that resolves after cancellation", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("late-source")]);
  await repository.saveSettings({ enabled: true, currentTrackId: "late-source" });
  const source = deferred();
  const sourceStarted = deferred();
  const revoked = [];
  const backend = new FakeBackend();
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    objectUrl: { createObjectURL: () => "blob:unused", revokeObjectURL: url => revoked.push(url) },
    resolveTrackSource: async () => {
      sourceStarted.resolve();
      return source.promise;
    }
  });
  await player.initialize();
  const playback = player.playCurrent();
  await sourceStarted.promise;
  const pending = player.pendingPlayback;
  const result = pending.scope.resultPromise;

  const stopping = player.stopAll({ reason: "public-stop" });
  assert.equal((await result).outcome, "CANCELLED");
  assert.equal(pending.scope.settleCount, 1);
  assert.equal(await playback, false);
  assert.equal(player.pendingPlayback, null);
  assert.equal(player.snapshot().loading, null);
  assert.equal(player.backgroundIoSnapshot().foreground, true, "late source cleanup must retain foreground ownership");

  source.resolve({ url: "blob:late-source", needsRevoke: true });
  await stopping;
  await waitForCondition(() => player.foregroundCleanupOwners.size === 0);
  assert.deepEqual(revoked, ["blob:late-source"]);
  assert.equal(backend.plays.length, 0);
  assert.equal(player.handle, null);
  assert.equal(player.backgroundIoSnapshot().foreground, false);
  await player.dispose();
});

test("beginRun synchronously cancels the previous pending start and fences its late source", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("previous-run-pending")]);
  await repository.saveSettings({ enabled: true, currentTrackId: "previous-run-pending" });
  const source = deferred();
  const sourceStarted = deferred();
  const revoked = [];
  const backend = new FakeBackend();
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    objectUrl: { createObjectURL: () => "blob:unused", revokeObjectURL: url => revoked.push(url) },
    resolveTrackSource: async () => {
      sourceStarted.resolve();
      return source.promise;
    }
  });
  await player.initialize();
  const playback = player.playCurrent({ source: "floor" });
  await sourceStarted.promise;
  const pending = player.pendingPlayback;
  const attemptOutcome = pending.scope.resultPromise;

  player.beginRun();
  assert.equal(player.pendingPlayback, null);
  assert.equal(player.snapshot().loading, null);
  assert.equal(await playback, false);
  assert.equal((await attemptOutcome).outcome, "CANCELLED");
  assert.equal(pending.scope.settleCount, 1);
  assert.equal(player.backgroundIoSnapshot().foreground, true, "the late resolver remains owned until cleanup completes");

  source.resolve({ url: "blob:old-run-source", needsRevoke: true });
  await waitForCondition(() => player.foregroundCleanupOwners.size === 0);
  assert.deepEqual(revoked, ["blob:old-run-source"]);
  assert.equal(backend.plays.length, 0);
  assert.equal(player.handle, null);
  assert.equal(player.backgroundIoSnapshot().foreground, false);
  await player.dispose();
});

test("dispose fences normalization IPC and rejects its late source identity", async () => {
  const identity = { known: true, size: 4, lastModified: 11, kind: "native-file" };
  const track = {
    ...record("dispose-normalization"),
    sourceIdentity: identity,
    loudnessAnalysis: {
      version: LOUDNESS_ANALYSIS_VERSION,
      algorithm: LOUDNESS_ANALYSIS_ALGORITHM,
      trackId: "dispose-normalization",
      integratedLufs: -24,
      truePeakDbtp: -12,
      sourceIdentity: identity,
      sourceSize: 4,
      sourceLastModified: 11,
      status: "DONE"
    }
  };
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([track]);
  await repository.saveSettings({
    enabled: true,
    currentTrackId: track.id,
    normalization: { enabled: true, targetLufs: -18, truePeakCeilingDbtp: -1, maxBoostDb: 12 }
  });
  const identityResult = deferred();
  const identityStarted = deferred();
  const backend = new FakeBackend();
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    resolveTrackSource: async () => ({
      url: "asset://dispose-normalization.mp3",
      needsRevoke: false,
      refreshSourceIdentity: async () => {
        identityStarted.resolve();
        return identityResult.promise;
      }
    })
  });
  await player.initialize();
  const playback = player.playCurrent();
  await identityStarted.promise;
  const pending = player.pendingPlayback;
  const attemptOutcome = pending.scope.resultPromise;
  const disposing = player.dispose();
  assert.equal(player.disposed, true);
  assert.equal(await player.playCurrent(), false);
  assert.equal(await player.initialize(), false);
  assert.equal(await player.updateSettings({ volume: .25 }), false);
  assert.equal(await player.enable(true), false);
  assert.equal(await player.select(track.id), false);
  assert.equal(await player.stopAll(), false);
  assert.equal(await player.addTracks([record("must-not-add-after-dispose")]), 0);
  assert.equal(await player.removeTrack(track.id), false);
  assert.equal(await player.moveTrack(track.id, 1), false);
  assert.equal(await player.clearLoudnessAnalysisCache(), false);
  player.startAnalysis({ force: true, requestKind: "manual" });
  assert.equal(player.analysisWorkerPromise, null);
  assert.equal(player.manualAnalysisRequest, null);
  assert.equal(await playback, false);
  assert.equal((await attemptOutcome).outcome, "CANCELLED");
  assert.equal(pending.scope.settleCount, 1);
  assert.equal(player.pendingPlayback, null);
  assert.equal(player.snapshot().loading, null);
  assert.equal(player.foregroundCleanupOwners.size > 0, true, "dispose must retain ownership of the in-flight identity operation");

  identityResult.resolve(identity);
  await disposing;
  await waitForCondition(() => player.foregroundCleanupOwners.size === 0);
  assert.equal(backend.plays.length, 0);
  assert.equal(player.handle, null);
  assert.equal(await player.playCurrent(), false);
});

test("a handle returned after dispose is stopped once and never committed", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("late-handle")]);
  await repository.saveSettings({ enabled: true, currentTrackId: "late-handle" });
  const playResult = deferred();
  const playStarted = deferred();
  const revoked = [];
  const backend = new FakeBackend();
  backend.play = async () => {
    playStarted.resolve();
    return playResult.promise;
  };
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    objectUrl: { createObjectURL: () => "blob:unused", revokeObjectURL: url => revoked.push(url) },
    resolveTrackSource: async () => ({ url: "blob:late-handle", needsRevoke: true })
  });
  await player.initialize();
  const playback = player.playCurrent();
  await playStarted.promise;
  const pending = player.pendingPlayback;
  const attemptOutcome = pending.scope.resultPromise;
  const disposing = player.dispose();
  assert.equal(await playback, false);
  assert.equal((await attemptOutcome).outcome, "CANCELLED");
  assert.equal(pending.scope.settleCount, 1);
  assert.equal(player.handle, null);
  assert.equal(player.activeTrackId, null);

  const lateHandle = { ended: false, url: "blob:late-handle" };
  playResult.resolve(lateHandle);
  await disposing;
  await waitForCondition(() => player.foregroundCleanupOwners.size === 0);
  assert.equal(backend.stops.filter(handle => handle === lateHandle).length, 1);
  assert.equal(lateHandle.ended, true);
  assert.deepEqual(revoked, ["blob:late-handle"]);
  assert.equal(player.handle, null);
  assert.equal(player.activeTrackId, null);
});

test("late resume after StopAll and a new commit cannot reclaim the active slot", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("resume-old", 0), record("resume-new", 1)]);
  await repository.saveSettings({ enabled: true, currentTrackId: "resume-old" });
  const backend = new FakeBackend();
  const player = new MusicPlayerRuntime({ backend, repository });
  await player.initialize();
  assert.equal(await player.playCurrent(), true);
  const oldHandle = player.handle;
  const resume = deferred();
  oldHandle.element.play = () => resume.promise;
  player.pause(true, "pause");
  assert.equal(oldHandle.element.paused, true);
  player.pause(false, "pause");
  assert.ok(player.resumeOperation);

  await player.stopAll();
  assert.equal(player.handle, null);
  assert.equal(oldHandle.element.paused, true, "StopAll must synchronously pause the pending resume owner");
  assert.equal(await player.select("resume-new"), true);
  const newHandle = player.handle;
  assert.equal(player.activeTrackId, "resume-new");

  resume.resolve();
  await flushMicrotasks();
  await waitForCondition(() => player.foregroundCleanupOwners.size === 0);
  assert.equal(player.handle, newHandle);
  assert.equal(player.activeTrackId, "resume-new");
  assert.equal(player.settings.currentTrackId, "resume-new");
  assert.equal(oldHandle.element.paused, true);
  assert.equal(backend.plays.length, 2);
  await player.dispose();
});

test("dispose during a fallback stop cannot start fallback playback after the stop settles", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("fallback-dispose")]);
  await repository.saveSettings({ enabled: true, currentTrackId: "fallback-dispose" });
  const releaseStop = deferred();
  const stopStarted = deferred();
  const backend = new FakeBackend();
  backend.stop = async (handle, options = {}) => {
    handle.stopOptions = options;
    backend.stops.push(handle);
    stopStarted.resolve();
    await releaseStop.promise;
    handle.ended = true;
  };
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    resolveTrackSource: async () => ({
      url: "loopback:fallback-dispose",
      needsRevoke: false,
      fallback: { url: "asset://fallback-dispose.mp3", needsRevoke: false }
    })
  });
  await player.initialize();
  assert.equal(await player.playCurrent(), true);
  const active = player.handle;
  const fallback = player.onTrackError(active);
  await stopStarted.promise;
  const disposing = player.dispose();
  assert.equal(player.disposed, true);
  releaseStop.resolve();
  await Promise.all([fallback, disposing]);
  assert.equal(backend.plays.length, 1, "fallback must not begin after terminal disposal");
  assert.equal(player.handle, null);
  assert.equal(player.activeTrackId, null);
});

test("public StopAll during a fallback stop fences the fallback continuation", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("fallback-stop-all")]);
  await repository.saveSettings({ enabled: true, currentTrackId: "fallback-stop-all" });
  const releaseStop = deferred();
  const stopStarted = deferred();
  const backend = new FakeBackend();
  backend.stop = async handle => {
    backend.stops.push(handle);
    stopStarted.resolve();
    await releaseStop.promise;
    handle.ended = true;
  };
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    resolveTrackSource: async () => ({
      url: "loopback:fallback-stop-all",
      needsRevoke: false,
      fallback: { url: "asset://fallback-stop-all.mp3", needsRevoke: false }
    })
  });
  await player.initialize();
  assert.equal(await player.playCurrent(), true);
  const active = player.handle;
  const fallback = player.onTrackError(active);
  await stopStarted.promise;
  assert.equal(player.handle, null);
  await player.stopAll({ reason: "public-stop-during-fallback" });
  releaseStop.resolve();
  assert.equal(await fallback, false);
  assert.equal(backend.plays.length, 1, "stale fallback continuation cannot start a new backend play");
  assert.equal(player.settings.currentTrackId, "fallback-stop-all");
  assert.equal(player.activeTrackId, null);
  assert.equal(player.handle, null);
  await player.dispose();
});

test("an error delivered during backend handle creation settles FAILED before commit", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("early-handle-error")]);
  await repository.saveSettings({ enabled: true, currentTrackId: "early-handle-error" });
  const backend = new FakeBackend();
  const cleanup = deferred();
  const cleanupStarted = deferred();
  backend.stop = async handle => {
    backend.stops.push(handle);
    cleanupStarted.resolve();
    await cleanup.promise;
    handle.ended = true;
  };
  backend.play = async (url, options) => {
    const handle = { url, ended: true, failed: true, alive: false, error: Object.assign(new Error("early backend error"), { code: "music-track-error" }) };
    backend.plays.push(handle);
    options.onError(handle);
    return handle;
  };
  const player = new MusicPlayerRuntime({ backend, repository });
  await player.initialize();
  const playback = player.playCurrent();
  const pending = player.pendingPlayback;
  await waitForCondition(() => backend.plays.length === 1);
  await waitForCondition(() => Boolean(pending.scope));
  const attemptOutcome = pending.scope.resultPromise;

  assert.equal(await playback, false);
  assert.equal((await attemptOutcome).outcome, "FAILED");
  assert.equal(pending.scope.settleCount, 1);
  assert.equal(pending.outcomes.length, 1);
  assert.equal(pending.state, "track-error");
  assert.equal(player.pendingPlayback, null);
  assert.equal(player.snapshot().loading, null);
  assert.equal(player.handle, null);
  assert.equal(player.activeTrackId, null);
  assert.equal(player.failedTrackIds.has("early-handle-error"), true);
  await cleanupStarted.promise;
  assert.equal(player.backgroundIoSnapshot().foreground, true, `stale handle cleanup remains a foreground owner: ${JSON.stringify({ owners: player.foregroundCleanupOwners.size, foreground: player.backgroundIoSnapshot().foreground, requested: player.foregroundPlaybackRequested })}`);

  cleanup.resolve();
  await waitForCondition(() => player.foregroundCleanupOwners.size === 0);
  assert.equal(player.backgroundIoSnapshot().foreground, false);
  assert.equal(backend.stops.filter(handle => handle === backend.plays[0]).length, 1);
  await player.dispose();
});

test("floor host wait excludes hidden and paused time, then permits same-owner late commit", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("floor-budget")]);
  await repository.saveSettings({ enabled: true, currentTrackId: "floor-budget" });
  const source = deferred();
  const sourceStarted = deferred();
  const clock = new ManualClock();
  const backend = new FakeBackend();
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    clock,
    resolveTrackSource: async () => {
      sourceStarted.resolve();
      return source.promise;
    }
  });
  await player.initialize();
  const hostWait = player.onFloorChanged("floor-1");
  await sourceStarted.promise;
  const pending = player.pendingPlayback;
  const attemptOutcome = pending.scope.resultPromise;

  clock.visible = false;
  player.syncHostFacts({ visible: false });
  clock.advance(20_000);
  await flushMicrotasks();
  assert.equal(pending.state, "loading");
  assert.equal(pending.scope.cancelled, false);

  clock.visible = true;
  player.paused = true;
  player.syncHostFacts({ visible: true, scenePaused: true });
  clock.advance(20_000);
  await flushMicrotasks();
  assert.equal(pending.state, "loading");
  assert.equal(pending.scope.cancelled, false);

  player.paused = false;
  player.syncHostFacts({ scenePaused: false });
  clock.advance(14_900);
  await flushMicrotasks();
  assert.equal(pending.state, "loading");
  clock.advance(100);
  assert.equal(await hostWait, false);
  assert.equal(pending.state, "waiting");
  assert.equal(pending.resultSettled, false, "WAITING is not a caller-attempt cancellation");
  assert.equal(pending.scope.cancelled, false);
  assert.equal(pending.confirmedFloorKey, "floor-1");

  source.resolve({ url: "memory:floor-budget", needsRevoke: false });
  assert.equal(await pending.promise, true);
  assert.equal((await attemptOutcome).outcome, "COMMITTED");
  assert.equal(pending.scope.settleCount, 1);
  assert.equal(player.activeTrackId, "floor-budget");
  assert.equal(player.lastFloorKey, "floor-1");
  assert.equal(backend.plays.length, 1);
  await player.dispose();
});

test("60-second attempt deadline settles TIMED_OUT and fences a late source result", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("attempt-deadline")]);
  await repository.saveSettings({ enabled: true, currentTrackId: "attempt-deadline" });
  const source = deferred();
  const sourceStarted = deferred();
  const clock = new ManualClock();
  const revoked = [];
  const backend = new FakeBackend();
  const player = new MusicPlayerRuntime({
    backend,
    repository,
    clock,
    objectUrl: { createObjectURL: () => "blob:unused", revokeObjectURL: url => revoked.push(url) },
    resolveTrackSource: async () => {
      sourceStarted.resolve();
      return source.promise;
    }
  });
  await player.initialize();
  const playback = player.playCurrent();
  await sourceStarted.promise;
  const pending = player.pendingPlayback;
  const attemptOutcome = pending.scope.resultPromise;

  clock.advance(60_000);
  assert.equal(await playback, false);
  assert.equal((await attemptOutcome).outcome, "TIMED_OUT");
  assert.equal(pending.scope.settleCount, 1);
  assert.equal((await pending.outcomePromise).outcome, "TIMED_OUT");
  assert.equal(player.pendingPlayback, null);
  assert.equal(player.snapshot().loading, null);

  source.resolve({ url: "blob:after-deadline", needsRevoke: true });
  await waitForCondition(() => player.foregroundCleanupOwners.size === 0);
  assert.deepEqual(revoked, ["blob:after-deadline"]);
  assert.equal(backend.plays.length, 0);
  assert.equal(player.handle, null);
  await player.dispose();
});

test("a stalled background read fails the shared playback admission once and retains its physical lease (#272)", async () => {
  const repository = new MemoryMusicLibraryRepository();
  await repository.addTracks([record("first"), record("second", 1)]);
  await repository.saveSettings({ enabled: true, currentTrackId: "first" });
  const clock = new ManualClock();
  const backend = new FakeBackend();
  const player = new MusicPlayerRuntime({ repository, backend, objectUrl: fakeUrls, clock });
  await player.initialize();
  const reader = deferred();
  let readerSignal;
  const cleanup = player.withBackgroundIo("second", "duration", signal => {
    readerSignal = signal;
    return reader.promise;
  });
  try {
    const first = player.playCurrent();
    assert.equal(readerSignal.aborted, true);
    clock.advance(60_000);
    assert.equal(await first, false);
    assert.equal(player.snapshot().hostOutcome, "FAILED");
    assert.match(player.lastError, /STUCK_IO/);
    assert.equal(player.pendingPlayback, null);
    assert.equal(await player.select("second"), false, "retry does not wait for another deadline");
    assert.equal(player.pendingPlayback, null);
    assert.equal(backend.plays.length, 0);
    assert.equal(player.ioArbiter.active.size, 1);
    assert.equal(player.ioArbiter.waiters.size, 0);
  } finally {
    reader.resolve();
    await cleanup;
  }
  assert.equal(await player.select("second"), true, "manual retry works after physical settlement");
  assert.equal(backend.plays.length, 1);
  await player.dispose();
});
