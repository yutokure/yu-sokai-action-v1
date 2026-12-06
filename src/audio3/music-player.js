import { t } from "../localization/index.js";
import "../localization/ja-music-runtime.js";
import { EFFECT_SECTIONS, mergeMusicSettings, musicEffectsSnapshot } from "./music-effects-edit.js";
import {
  computeTrackNormalizationGainDb,
  createDefaultMusicEffects,
  normalizeMusicEffects,
  normalizeLoudnessSettings,
  resetMusicEffects,
  serializeMusicEffects
} from "./music-effects-config.js";
import {
  LOUDNESS_ANALYSIS_ALGORITHM,
  LOUDNESS_ANALYSIS_VERSION,
  isLoudnessAnalysisFresh,
  isLoudnessAnalysisAlgorithmCurrent,
  loudnessSourceIdentityFor,
  loudnessSourceIdentitiesEqual,
  normalizeLoudnessSourceIdentity
} from "./loudness-analyzer.js";
import { awaitWithAbort } from "./abortable.js";
import { createFileSystemAccessSource, naturalTrackCompare } from "./music-library.js";
import { MusicPerformanceDiagnostics } from "./music-performance.js";
import { MusicPlayerReadModel } from "./music-read-model.js";
import { normalizeTrackAdvance } from "./music-navigation-policy.js";
import { createMusicAnalysisWork, musicAnalysisTimedOut, waitForMusicAnalysis } from "./music-analysis-work.js";
import { analyzeInLoudnessWorker } from "./music-loudness-worker-client.js";
import { PlaylistNavigator } from "./playlist-navigator.js";
import { tauriConvertFileSrc } from "./tauri-music.js";
import { MusicIoArbiter } from "./music-io-arbiter.js";
import {
  analysisMatchesSourceLease,
  createSourceLease,
  DerivedAudioReconciler,
  MusicAnalysisJobScheduler,
  musicAnalysisJobKey,
  sourceLeaseIsVerified
} from "./music-source-lifecycle.js";
import { RecoveryPlanner, analysisSourceIoError, classifyMusicFailure } from "./music-recovery.js";

const MANUAL_PLAYBACK_FADE_SECONDS = .05;
const DEFAULT_PLAYBACK_FADE_SECONDS = .18;
const MUSIC_PERSIST_TIMEOUT_MS = 5000;
const MUSIC_CLEANUP_HARD_TIMEOUT_MS = 1000;
const MUSIC_PLAYBACK_DRAIN_LIMIT = 3;
const MUSIC_PLAYBACK_PHYSICAL_OWNER_LIMIT = MUSIC_PLAYBACK_DRAIN_LIMIT + 1;
const TRACK_NORMALIZATION_RAMP_SECONDS = .15;
const MUSIC_HOST_WAIT_BUDGET_MS = 15_000;
const MUSIC_ATTEMPT_DEADLINE_MS = 60_000;
// Phase A (source prefetch) has its own bounded lifetime. It is intentionally
// independent from the 60-second playback-attempt deadline: a prefetch that
// starts before world generation may time out or fail without consuming any
// part of the later playback attempt.
const MUSIC_SOURCE_PREFETCH_DEADLINE_MS = 30_000;
export { MUSIC_SOURCE_PREFETCH_DEADLINE_MS, MUSIC_ATTEMPT_DEADLINE_MS };
const MUSIC_RECOVERY_MAX_CANDIDATES = 8;

function createDeferred() {
  let resolve;
  const promise = new Promise(resolvePromise => { resolve = resolvePromise; });
  return { promise, resolve };
}

function settingsPersistenceError(error, revision, dirtyRevision, durableRevision) {
  const code = String(error?.code || "");
  const quota = error?.name === "QuotaExceededError" || code === "MUSIC_PERSISTENCE_QUOTA";
  const timeout = error?.name === "TimeoutError" || code.includes("TIMEOUT") || code.includes("timeout");
  const typed = new Error(String(error?.message || t("music-runtime.settings-save-failed")), { cause: error });
  typed.name = "MusicSettingsWriteError";
  typed.code = quota ? "SETTINGS_QUOTA_EXCEEDED" : timeout ? "SETTINGS_WRITE_TIMEOUT" : "SETTINGS_WRITE_REJECTED";
  typed.outcome = quota ? "FAILED_QUOTA" : timeout ? "TIMED_OUT" : "FAILED";
  typed.revision = revision;
  typed.dirtyRevision = dirtyRevision;
  typed.durableRevision = durableRevision;
  typed.durable = false;
  return typed;
}

function catalogOrderPersistenceError(error, revision) {
  const cause = error instanceof Error ? error : new Error(String(error || t("music-runtime.catalog-order-write-failed")));
  const code = String(cause.code || "");
  const timeout = cause.name === "TimeoutError" || code.includes("TIMEOUT") || code.toLowerCase().includes("timeout");
  const quota = cause.name === "QuotaExceededError" || code === "MUSIC_PERSISTENCE_QUOTA";
  const typed = new Error(String(cause.message || t("music-runtime.playlist-save-failed")), { cause });
  typed.name = "MusicCatalogOrderWriteError";
  typed.code = quota ? "MUSIC_CATALOG_ORDER_QUOTA" : timeout ? "MUSIC_CATALOG_ORDER_TIMEOUT" : "MUSIC_CATALOG_ORDER_REJECTED";
  typed.outcome = quota ? "FAILED_QUOTA" : timeout ? "TIMED_OUT" : "FAILED";
  typed.operation = "catalog-order";
  typed.revision = revision;
  typed.durable = false;
  return typed;
}

function orderedCatalogTracks(tracks) {
  return [...(tracks || [])].sort((left, right) =>
    (Number(left?.order) || 0) - (Number(right?.order) || 0) || naturalTrackCompare(left, right)
  );
}

class LatestSettingsWriter {
  constructor({ save, timeoutMs, onChange = () => {} }) {
    this.save = save;
    this.timeoutMs = timeoutMs;
    this.onChange = onChange;
    this.memoryRevision = 0;
    this.dirtyRevision = 0;
    this.durableRevision = 0;
    this.lastSaveError = null;
    this.latest = null;
    this.inFlightRevision = null;
    this.failure = null;
    this.waiters = new Set();
  }

  publish(snapshot) {
    const revision = ++this.memoryRevision;
    this.dirtyRevision = revision;
    this.latest = { revision, snapshot: structuredClone(snapshot) };
    this.onChange(this.snapshot());
    return revision;
  }

  snapshot() {
    return {
      memoryRevision: this.memoryRevision,
      dirtyRevision: this.dirtyRevision,
      durableRevision: this.durableRevision,
      lastSaveError: this.lastSaveError ? {
        code: this.lastSaveError.code,
        outcome: this.lastSaveError.outcome,
        message: this.lastSaveError.message
      } : null
    };
  }

  flush(revision = this.memoryRevision, timeoutMs = this.timeoutMs) {
    const targetRevision = Math.max(0, Number(revision) || 0);
    if (this.durableRevision >= targetRevision) {
      return Promise.resolve({ outcome: "DURABLE", revision: this.durableRevision });
    }
    this._drain();
    return new Promise((resolve, reject) => {
      const waiter = { revision: targetRevision, resolve, reject, timer: null };
      const timeout = Math.max(1, Number(timeoutMs) || this.timeoutMs);
      waiter.timer = setTimeout(() => {
        this.waiters.delete(waiter);
        const error = settingsPersistenceError(
          Object.assign(new Error(t("music-runtime.settings-save-timeout", { duration: String(timeout) })), { name: "TimeoutError" }),
          targetRevision,
          this.dirtyRevision,
          this.durableRevision
        );
        this.lastSaveError = error;
        this.onChange(this.snapshot());
        reject(error);
      }, timeout);
      waiter.timer.unref?.();
      this.waiters.add(waiter);
      this._settleWaiters();
    });
  }

  _drain() {
    if (this.inFlightRevision != null || !this.latest || this.durableRevision >= this.dirtyRevision) return;
    const { revision, snapshot } = this.latest;
    this.inFlightRevision = revision;
    Promise.resolve()
      .then(() => this.save(snapshot, { revision, timeoutMs: this.timeoutMs }))
      .then(() => {
        this.durableRevision = Math.max(this.durableRevision, revision);
        this.failure = null;
        this.lastSaveError = null;
      }, error => {
        this.failure = { revision, error };
        this.lastSaveError = settingsPersistenceError(error, revision, this.dirtyRevision, this.durableRevision);
      })
      .finally(() => {
        this.inFlightRevision = null;
        this._settleWaiters();
        this.onChange(this.snapshot());
        if (this.durableRevision < this.dirtyRevision && this.latest?.revision > revision) this._drain();
      });
  }

  _settleWaiters() {
    for (const waiter of [...this.waiters]) {
      if (this.durableRevision >= waiter.revision) {
        clearTimeout(waiter.timer);
        this.waiters.delete(waiter);
        waiter.resolve({ outcome: "DURABLE", revision: this.durableRevision });
        continue;
      }
      if (this.failure && this.failure.revision >= waiter.revision
        && this.inFlightRevision == null && this.latest?.revision <= this.failure.revision) {
        clearTimeout(waiter.timer);
        this.waiters.delete(waiter);
        waiter.reject(this.lastSaveError || settingsPersistenceError(
          this.failure.error, waiter.revision, this.dirtyRevision, this.durableRevision
        ));
      }
    }
  }
}

class OperationScope {
  constructor({ id, generation, deadlineAt, now, setTimer, clearTimer }) {
    this.id = id;
    this.generation = generation;
    this.deadlineAt = deadlineAt;
    this.now = now;
    this.controller = new AbortController();
    this.signal = this.controller.signal;
    this.cancelReason = null;
    this.result = null;
    this.settleCount = 0;
    this.clearTimer = clearTimer;
    this.timer = null;
    this.setTimer = setTimer;
    this.resultPromise = new Promise(resolve => { this.resolveResult = resolve; });
  }

  get cancelled() { return this.signal.aborted; }
  get settled() { return this.result !== null; }
  isLive() { return !this.cancelled && !this.settled && this.now() < this.deadlineAt; }

  cancel(reason = "cancelled") {
    if (this.signal.aborted || this.settled) return false;
    this.cancelReason = String(reason || "cancelled");
    this.controller.abort(playbackAbortError(this.cancelReason));
    return true;
  }

  settle(outcome, details = {}) {
    if (this.result) return false;
    this.result = Object.freeze({
      outcome,
      operationId: this.id,
      generation: this.generation,
      reason: details.reason || this.cancelReason || null
    });
    this.settleCount += 1;
    if (this.timer !== null) this.clearTimer(this.timer);
    this.timer = null;
    this.resolveResult(this.result);
    return true;
  }
}

function playbackFadeForSource(source) {
  return ["manual-select", "manual-next", "manual-previous"].includes(String(source || ""))
    ? MANUAL_PLAYBACK_FADE_SECONDS
    : DEFAULT_PLAYBACK_FADE_SECONDS;
}

function clamp(value, minimum, maximum, fallback) {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? Math.max(minimum, Math.min(maximum, numeric)) : fallback;
}

function finiteDuration(value) {
  const duration = Number(value);
  return Number.isFinite(duration) && duration > 0 ? duration : 0;
}

export function defaultMusicPlayerSettings() {
  const effects = createDefaultMusicEffects();
  return {
    enabled: false,
    mode: "sequential",
    trackAdvance: normalizeTrackAdvance(),
    volume: 1,
    currentTrackId: null,
    effectsVersion: effects.effectsVersion,
    eq: { ...effects.eq, gains: effects.eq.bands.map(band => band.gainDb) },
    deEsser: effects.deEsser,
    limiter: effects.limiter,
    normalization: effects.normalization,
    leveler: effects.leveler
  };
}

export function normalizeMusicPlayerSettings(raw = {}) {
  raw = raw && typeof raw === "object" ? raw : {};
  const effects = normalizeMusicEffects({
    effectsVersion: raw.effectsVersion,
    version: raw.version,
    eq: raw.eq,
    deEsser: raw.deEsser,
    limiter: raw.limiter,
    normalization: raw.normalization ?? raw.loudness?.normalization,
    leveler: raw.leveler ?? raw.loudness?.leveler
  });
  const loudness = normalizeLoudnessSettings({
    normalization: effects.normalization,
    leveler: effects.leveler
  });
  return {
    enabled: Boolean(raw.enabled),
    mode: raw.mode === "shuffle" ? "shuffle" : "sequential",
    trackAdvance: normalizeTrackAdvance(raw.trackAdvance, raw.changeOnFloor),
    volume: clamp(raw.volume, 0, 1, 1),
    currentTrackId: typeof raw.currentTrackId === "string" ? raw.currentTrackId : null,
    effectsVersion: effects.effectsVersion,
    eq: effects.eq,
    deEsser: effects.deEsser,
    limiter: effects.limiter,
    normalization: loudness.normalization,
    leveler: loudness.leveler
  };
}

function musicTimeoutError(message = t("music-runtime.preparation-timed-out")) {
  const error = new Error(message);
  error.code = "music-timeout";
  return error;
}

function playbackAbortError(message = t("music-runtime.preparation-aborted")) {
  const error = new Error(message);
  error.name = "AbortError";
  error.code = "music-aborted";
  return error;
}

function isAbortError(error) {
  return error?.name === "AbortError" || error?.code === "music-aborted";
}

function throwIfPlaybackAborted(signal) {
  if (signal?.aborted) throw playbackAbortError();
}

export function musicSourceTransport(source = null) {
  const declared = String(source?.transport || source?.musicTransport || source?.sourceTransport || "").toLowerCase();
  if (declared && declared !== "unknown") return declared;
  if (source?.file) return "local-blob";
  if (source?.assetPath) return "asset-protocol";
  if (source?.streamToken) return "loopback-http-stream";
  return declared === "unknown" ? "" : declared;
}

function isGenuineContextInterruption(error, source = null, contextInterrupted = false) {
  const code = String(error?.code || "").toLowerCase();
  if (code === "music-context-interrupted" || code === "audio-context-interrupted") return true;
  if (!contextInterrupted) return false;
  const decision = classifyMusicFailure(error, { transport: musicSourceTransport(source) });
  return decision.scope === "operation" || decision.kind === "unknown";
}

export function classifyMusicPlaybackError(error, source = null) {
  const decision = classifyMusicFailure(error, { transport: musicSourceTransport(source) });
  if (decision.kind === "cancelled") return "cancelled";
  if (decision.scope === "operation" && decision.retryable) return "recoverable";
  if (decision.kind === "transient" && decision.retryable) return "recoverable";
  return "track";
}

/**
 * Stable failure category for the player UI. The category only selects the
 * guidance text; the retry decision itself stays in the playback runtime.
 */
export function musicPlaybackFailureKind(decision = null, { stuckIo = false } = {}) {
  if (stuckIo) return "stuck";
  const code = String(decision?.code || "").toUpperCase();
  const kind = String(decision?.kind || "");
  if (kind === "permission" || code.includes("PERMISSION") || code === "MUSIC-PERMISSION-DENIED") return "permission";
  if (code === "NATIVE_NOT_FOUND" || code === "ANALYSIS-SOURCE-MISSING" || code === "HTTP-404" || code === "HTTP-410") return "missing";
  if (code === "NATIVE_UNSUPPORTED_FORMAT" || code === "NATIVE_UNKNOWN_FORMAT"
    || code === "MEDIA_SOURCE_UNSUPPORTED" || code === "UNSUPPORTED_FORMAT") return "unsupported";
  if (code === "MEDIA_DECODE" || code === "DECODE") return "decode";
  if (code === "MEDIA_NETWORK") return "network";
  if (code === "NATIVE_TIMED_OUT" || code === "TIMEOUT" || code === "TIMED-OUT") return "timeout";
  if (code === "NATIVE_BUSY" || code === "NATIVE_IO") return "io";
  return "unknown";
}

const TERMINAL_ANALYSIS_CODES = new Set([
  "audio-decode-size-limit",
  "analysis-unrecognized-format",
  "analysis-invalid-format",
  "analysis-unsupported-format",
  "analysis-invalid-metadata",
  "audio-decode-invalid-format"
]);

const RETRYABLE_ANALYSIS_CODES = new Set([
  "audio-decode-timeout",
  "audio-decoder-unavailable",
  "analysis-fetch-failed",
  "analysis-read-failed",
  "analysis-source-missing",
  "analysis-source-permission",
  "analysis-loopback-failed",
  "analysis-webview-interrupted",
  "analysis-native-temporary-failure",
  "music-recoverable",
  "music-timeout"
]);

export function classifyMusicAnalysisError(error) {
  if (isAbortError(error) || error?.code === "analysis-cancelled") return "cancelled";
  const code = String(error?.code || "").toLowerCase();
  if (TERMINAL_ANALYSIS_CODES.has(code)) return "terminal";
  if (error?.retryable === true || RETRYABLE_ANALYSIS_CODES.has(code)
    || /^analysis-http-(?:401|403|404|408|410|425|429|5\d\d)$/.test(code)) return "retryable";
  // An unclassified decoder failure is conservatively terminal: automatic
  // retries must never turn a permanently invalid file into an infinite loop.
  return "terminal";
}

export function createMusicAnalysisFailure(error, {
  trackId = null,
  sourceRevision = null,
  cacheEpoch = null,
  sourceIdentity = null,
  phase = null,
  transport = null
} = {}) {
  const classification = classifyMusicAnalysisError(error);
  if (classification === "cancelled") return null;
  const diagnostic = {
    status: "ERROR",
    retryable: classification === "retryable",
    terminal: classification === "terminal",
    code: String(error?.code || (classification === "retryable" ? "analysis-retryable" : "analysis-failed")),
    phase: String(error?.phase || phase || "analyze"),
    transport: String(error?.transport || transport || "unknown"),
    message: String(error?.message || error || t("music-runtime.analysis-default-error")),
    error: String(error?.message || error || t("music-runtime.analysis-default-error"))
  };
  return {
    version: LOUDNESS_ANALYSIS_VERSION,
    algorithm: LOUDNESS_ANALYSIS_ALGORITHM,
    trackId: trackId == null ? null : String(trackId),
    ...(sourceRevision == null ? {} : { sourceRevision }),
    ...(cacheEpoch == null ? {} : { cacheEpoch }),
    sourceIdentity: normalizeLoudnessSourceIdentity(sourceIdentity),
    sourceSize: normalizeLoudnessSourceIdentity(sourceIdentity)?.size ?? null,
    sourceLastModified: normalizeLoudnessSourceIdentity(sourceIdentity)?.lastModified ?? null,
    ...diagnostic,
    analyzedAt: Date.now()
  };
}

function probeAudioDuration(url, timeoutMs, signal = null) {
  if (signal?.aborted) return Promise.reject(playbackAbortError());
  return new Promise((resolve, reject) => {
    const audio = new Audio();
    let settled = false;
    let timer = null;
    const finish = (error = null) => {
      if (settled) return;
      settled = true;
      const duration = finiteDuration(audio.duration);
      clearTimeout(timer);
      signal?.removeEventListener("abort", abort);
      try { audio.removeAttribute("src"); audio.load(); } catch {}
      if (error) reject(error);
      else resolve({ duration });
    };
    const abort = () => finish(playbackAbortError());
    if (signal?.aborted) return abort();
    signal?.addEventListener("abort", abort, { once: true });
    audio.preload = "metadata";
    audio.addEventListener("loadedmetadata", () => finish(), { once: true });
    audio.addEventListener("error", () => finish(new Error(t("music-runtime.unknown-format"))), { once: true });
    timer = setTimeout(() => finish(musicTimeoutError(t("music-runtime.format-timed-out"))), Math.max(1, Number(timeoutMs) || 1));
    timer.unref?.();
    audio.src = url;
    audio.load();
  });
}

function readMediaDuration(element) {
  try { return finiteDuration(element?.duration); } catch { return 0; }
}

function waitForMediaDuration(element, timeoutMs, signal = null) {
  if (signal?.aborted) return Promise.reject(playbackAbortError());
  if (!element || typeof element.addEventListener !== "function") return Promise.resolve(0);
  const immediate = readMediaDuration(element);
  if (immediate > 0) return Promise.resolve(immediate);
  return new Promise((resolve, reject) => {
    let settled = false;
    let timer = null;
    const cleanup = () => {
      clearTimeout(timer);
      element.removeEventListener?.("loadedmetadata", onMetadata);
      element.removeEventListener?.("durationchange", onMetadata);
      element.removeEventListener?.("error", onError);
      signal?.removeEventListener("abort", onAbort);
    };
    const finish = (error = null, duration = readMediaDuration(element)) => {
      if (settled) return;
      settled = true;
      cleanup();
      if (error) reject(error);
      else resolve(duration);
    };
    const onMetadata = () => {
      const duration = readMediaDuration(element);
      if (duration > 0) finish(null, duration);
    };
    const onError = () => finish();
    const onAbort = () => finish(playbackAbortError());
    if (signal?.aborted) return onAbort();
    try {
      element.addEventListener("loadedmetadata", onMetadata);
      element.addEventListener("durationchange", onMetadata);
      element.addEventListener("error", onError);
      signal?.addEventListener("abort", onAbort, { once: true });
    } catch {
      cleanup();
      resolve(0);
      return;
    }
    timer = setTimeout(() => finish(), Math.max(1, Number(timeoutMs) || 1));
    timer.unref?.();
    // The event may have fired between the initial read and listener setup.
    onMetadata();
  });
}

export class MusicPlayerRuntime {
  constructor({
    backend,
    repository,
    random = Math.random,
    objectUrl = globalThis.URL,
    setUserMusicGain = null,
    resolveTrackSource = null,
    resolveTrackAnalysisSource = null,
    performanceDiagnostics = null,
    playbackDiagnostics = null,
    ioArbiter = null,
    recoveryPlanner = null,
    clock = null,
    settingsWriteTimeoutMs = MUSIC_PERSIST_TIMEOUT_MS,
    mediaStartBudget = 2
  } = {}) {
    if (!backend) throw new Error(t("music-runtime.backend-required"));
    if (!repository) throw new Error(t("music-runtime.library-required"));
    this.backend = backend;
    this.repository = repository;
    this.mediaStartBudget = Number(mediaStartBudget);
    if (!Number.isSafeInteger(this.mediaStartBudget) || this.mediaStartBudget < 1) {
      throw new TypeError("mediaStartBudget must be a finite positive integer");
    }
    this.mediaStartReservationCount = 0;
    this.mediaStartCapacityWait = null;
    this.analysisJobScheduler = new MusicAnalysisJobScheduler();
    this.derivedAudioReconciler = new DerivedAudioReconciler({
      applyGain: (handle, gainDb, lease, playbackGeneration) => this.backend.setTrackNormalizationGain?.(handle, gainDb, {
        rampSeconds: TRACK_NORMALIZATION_RAMP_SECONDS,
        lease,
        playbackGeneration
      })
    });
    this.settingsWriteTimeoutMs = Math.max(1, Number(settingsWriteTimeoutMs) || MUSIC_PERSIST_TIMEOUT_MS);
    this.onPersistenceChange = null;
    this.settingsWriter = new LatestSettingsWriter({
      save: (snapshot, options) => this.repository.saveSettings(snapshot, options),
      timeoutMs: this.settingsWriteTimeoutMs,
      onChange: () => {
        this.onPersistenceChange?.();
        this.readModel?.refresh("persistence");
      }
    });
    this.random = random;
    this.playlistNavigator = new PlaylistNavigator({ random: this.random });
    this.navigationOperations = new WeakSet();
    this.objectUrl = objectUrl;
    this.setUserMusicGain = setUserMusicGain;
    this.resolveTrackSource = resolveTrackSource;
    this.resolveTrackAnalysisSource = resolveTrackAnalysisSource || resolveTrackSource;
    this.performanceDiagnostics = performanceDiagnostics || new MusicPerformanceDiagnostics();
    // Structured, path-free playback stage diagnostics (requestId/attemptId/
    // runEpoch/transitionId/candidate/stage/elapsedMs/classification). The
    // host decides where to retain them; this runtime only classifies.
    this.playbackDiagnostics = playbackDiagnostics;
    this.ioArbiter = ioArbiter || new MusicIoArbiter();
    this.clock = clock || {};
    this.monotonicNow = typeof this.clock.now === "function"
      ? this.clock.now.bind(this.clock)
      : () => globalThis.performance?.now?.() ?? Date.now();
    this.setTimer = typeof this.clock.setTimeout === "function"
      ? this.clock.setTimeout.bind(this.clock)
      : (callback, delay) => setTimeout(callback, delay);
    this.clearTimer = typeof this.clock.clearTimeout === "function"
      ? this.clock.clearTimeout.bind(this.clock)
      : timer => clearTimeout(timer);
    this.isHostVisible = typeof this.clock.isVisible === "function"
      ? this.clock.isVisible.bind(this.clock)
      : () => globalThis.document?.visibilityState !== "hidden";
    this.recoveryPlanner = recoveryPlanner || new RecoveryPlanner({ now: () => this.monotonicNow(), health: undefined });
    this.lastRecoveryPlan = null;
    this.recoveryTimer = null;
    this.recoveryTimerAt = null;
    this.availability = "unknown";
    this.tracks = [];
    this.trackById = new Map();
    this.catalogRevision = 0;
    this.catalogPersistedRevision = 0;
    this.catalogSnapshotInitialized = false;
    this.catalogOrderIntentIds = [];
    this.catalogOrderOperationRevision = 0;
    this.catalogOrderWriteTail = Promise.resolve();
    this.catalogOrderPersistence = {
      memoryRevision: 0,
      dirtyRevision: 0,
      durableRevision: 0,
      lastSaveError: null
    };
    this.catalogPendingFieldOverlays = new Map();
    this.settings = defaultMusicPlayerSettings();
    this.committedEffectsSnapshot = null;
    this.effectsEdit = null;
    this._handle = null;
    this.activePlaybackOwner = null;
    this.retiringPlayback = null;
    this.playbackDrainOwners = new Map();
    this.playbackDrainReservations = 0;
    this.playbackDrainCapacityWaiters = new Set();
    this.activeTrackId = null;
    this.currentUrl = null;
    this.currentUrlNeedsRevoke = false;
    this.lastFloorKey = null;
    this.previewMode = false;
    this.paused = false;
    this.userPaused = false;
    this.pauseRevision = 0;
    this.pauseMode = "duck";
    this.hostDuckFactor = 1;
    this.handoffGain = 1;
    this.userSelectionRevision = 0;
    this.playing = false;
    this.playGeneration = 0;
    this.activeHandleGeneration = 0;
    this.operationEpoch = 0;
    this.attemptSequence = 0;
    this.resumeSequence = 0;
    this.mediaOutputAuthoritySequence = 0;
    this.mediaOutputAuthorities = new WeakMap();
    this.hostWaiterSequence = 0;
    this.hostWaiters = new Set();
    this.lastHostOutcome = null;
    this.lastHostOutcomeOwner = null;
    this.resumeOperation = null;
    this.resumeOutcome = null;
    this.mediaPauseObservation = null;
    this.policyPausedHandle = null;
    // A media play promise and a logical demand have different lifetimes. Keep
    // unresolved physical starts visible until they settle so a newer demand
    // can safely join the same handle without treating `paused === false` as
    // proof that play() completed.
    this.mediaStartReceipts = new WeakMap();
    this.mediaStartOperations = new Map();
    this.mediaStartValidity = new WeakMap();
    // WAITING_FOR_USER is a recovery blocker, independent of the current
    // display outcome and of scene/user pause policy.
    this.gestureWaitOwner = null;
    this.lifecycleEpoch = 1;
    this.hostControlled = false;
    this.hostFacts = Object.freeze({
      lifecycleEpoch: this.lifecycleEpoch,
      runEpoch: null,
      committedFloorId: null,
      committedFloorKey: null,
      transitionId: null,
      generationRequestId: null,
      hostPhase: "playing",
      scenePaused: false,
      sequencePaused: false,
      visible: true,
      online: true,
      contextState: "unknown",
      observedMedia: "unknown",
      mediaPauseObservation: null,
      resumeOutcome: null,
      bypassedFloor: false,
      selectionRevision: 0,
      enabled: false,
      playbackDemand: "none",
      demandId: null,
      stopLatch: false,
      userPaused: false
    });
    this.playbackDemand = null;
    this.playbackDemandSequence = 0;
    this.stopLatch = false;
    this.playRequestSequence = 0;
    this.playSessionSequence = 0;
    this.floorNavigationReservationSequence = 0;
    this.floorNavigationReservations = new Map();
    // One explicit floor-retry task per reservation. Repeated user taps join
    // the running task instead of creating a parallel physical attempt.
    this.floorRetryTasks = new Map();
    this.foregroundPlaybackRequested = false;
    this.foregroundCleanupOwners = new Set();
    this.foregroundCleanupReleaseWhenIdle = false;
    this.foregroundCleanupInProgress = false;
    this.pendingPlayback = null;
    this.durationProbeTasks = new Map();
    this.cancelledSessions = new Set();
    this.disposed = false;
    this.disposePromise = null;
    this.desiredEnabled = false;
    this.scenePausedHandle = null;
    this.failedTrackIds = new Set();
    this.onSuppressionChange = null;
    this.onTrackChange = null;
    this.onLoadingChange = null;
    this.onAnalysisChange = null;
    this.onPlaybackIdle = null;
    this.onPlaybackStart = null;
    this.onPlaybackStateChange = null;
    this.onHostAudioPolicyChange = null;
    this.lastError = null;
    // DSR-05/06: keep the failed track identity and reason separate from the
    // selected track, the active track and the pending request. The UI reads
    // this record to offer an explicit retry and never has to infer the cause
    // from `lastError` alone.
    this.lastFailure = null;
    // At most one user-triggered retry may own the attempt; repeated taps join
    // that promise instead of starting overlapping physical attempts.
    this.explicitRetry = null;
    this.trackNormalizationGainDb = 0;
    this.desiredNormalizationGainDb = 0;
    this.activeSourceLease = null;
    this.activeResolvedSource = null;
    this.settingsSaveTimer = null;
    this.settingsSaveChain = Promise.resolve();
    this.settingsSaveRevision = 0;
    this.analysisQueue = [];
    this.analysisQueuedIds = new Set();
    this.analysisQueueKeys = new Map();
    this.analysisQueueKind = null;
    this.analysisQueueRequest = null;
    this.analysisActiveWork = null;
    this.analysisStates = new Map();
    this.analysisController = null;
    this.analysisAutomatic = false;
    this.manualAnalysisRequest = null;
    this.manualAnalysisWaitTimer = null;
    this.normalizationAnalysisRequest = null;
    this.analysisIdleRequested = false;
    this.analysisIdleCurrentFirst = false;
    this.analysisRunning = false;
    this.analysisWorkerPromise = null;
    this.analysisCleanupOwners = new Set();
    this.analysisRunId = 0;
    this.analysisStartTimer = null;
    this.analysisStartToken = 0;
    this.analysisCompleted = 0;
    this.analysisTotal = 0;
    this.analysisErrors = 0;
    this.analysisExcluded = 0;
    this.analysisOutcome = null;
    this.normalizationAnalysisTrackIds = new Set();
    this.analysisSummary = null;
    this.readModel = new MusicPlayerReadModel({
      readers: {
        transport: () => this.transportReadModelSnapshot(),
        catalog: () => ({ revision: this.catalogRevision, tracks: this.tracks }),
        selectedAnalysis: () => this.selectedAnalysisReadModelSnapshot(),
        activeAudio: () => this.activeAudioReadModelSnapshot(),
        persistence: () => this.persistenceReadModelSnapshot(),
        effectsSettings: () => this.committedEffectsSnapshot ??= musicEffectsSnapshot(this.settings)
      }
    });
  }

  get shuffleBag() { return this.playlistNavigator.shuffleBag; }
  set shuffleBag(ids) { this.playlistNavigator.setBag(ids); }
  get history() { return this.playlistNavigator.history; }
  set history(ids) { this.playlistNavigator.setHistory(ids); }

  syncHostFacts(facts = {}) {
    if (facts && typeof facts === "object" && Object.keys(facts).length) this.hostControlled = true;
    const previous = this.hostFacts || {};
    const audioContext = this.audioContextSnapshot();
    const now = this.monotonicNow();
    this.accrueHostWaiters(now);
    const phase = String(facts.hostPhase ?? previous.hostPhase ?? "playing");
    const demand = this.playbackDemand;
    const fact = (key, fallback) => Object.prototype.hasOwnProperty.call(facts, key) ? facts[key] : fallback;
    const transitionId = Object.prototype.hasOwnProperty.call(facts, "proposedTransition")
      ? facts.proposedTransition?.transitionId ?? fact("transitionId", previous.transitionId ?? null)
      : fact("transitionId", previous.transitionId ?? null);
    const bypassedFloor = Object.prototype.hasOwnProperty.call(facts, "bypassedFloor")
      ? Boolean(facts.bypassedFloor)
      : Boolean(previous.bypassedFloor);
    this.hostFacts = Object.freeze({
      lifecycleEpoch: this.lifecycleEpoch,
      runEpoch: fact("runEpoch", previous.runEpoch ?? null),
      committedFloorId: fact("committedFloorId", previous.committedFloorId ?? null),
      committedFloorKey: fact("committedFloorKey", previous.committedFloorKey ?? null),
      transitionId,
      generationRequestId: fact("generationRequestId", previous.generationRequestId ?? null),
      hostPhase: phase,
      scenePaused: Object.prototype.hasOwnProperty.call(facts, "scenePaused") ? Boolean(facts.scenePaused) : Boolean(previous.scenePaused),
      sequencePaused: Object.prototype.hasOwnProperty.call(facts, "sequencePaused") ? Boolean(facts.sequencePaused) : Boolean(previous.sequencePaused),
      visible: Object.prototype.hasOwnProperty.call(facts, "visible") ? Boolean(facts.visible) : previous.visible !== false,
      online: Object.prototype.hasOwnProperty.call(facts, "online") ? Boolean(facts.online) : previous.online !== false,
      contextState: audioContext.state,
      contextGeneration: audioContext.generation,
      contextRequired: audioContext.required,
      observedMedia: String(facts.observedMedia ?? previous.observedMedia ?? "unknown"),
      mediaPauseObservation: this.publicMediaPauseObservation(),
      gestureWaitOwner: this.publicGestureWaitOwner(),
      resumeOutcome: this.publicResumeOutcome(),
      bypassedFloor,
      bypass: fact("bypass", previous.bypass || null) ? Object.freeze({ ...fact("bypass", previous.bypass) }) : null,
      bypassReservation: fact("bypassReservation", previous.bypassReservation || null)
        ? Object.freeze({ ...fact("bypassReservation", previous.bypassReservation) })
        : null,
      selectionRevision: this.userSelectionRevision,
      enabled: Boolean(this.settings.enabled || this.desiredEnabled),
      playbackDemand: demand?.reason || "none",
      demandId: demand?.id ?? null,
      stopLatch: Boolean(this.stopLatch),
      userPaused: Boolean(this.userPaused)
    });
    this.reconcileHostWaiters(now);
    return this.hostFacts;
  }

  hostOutcomeForResult(result, { preferred = null } = {}) {
    const valid = new Set(["PREPARED", "COMMITTED", "OFF", "WAITING", "FAILED", "CANCELLED", "BYPASSED"]);
    if (this.resumeOutcome?.status === "WAITING_FOR_RESOURCE") return "WAITING";
    if (valid.has(String(preferred || ""))) return String(preferred);
    const pending = this.pendingPlayback;
    if (valid.has(String(pending?.hostOutcome || ""))) return pending.hostOutcome;
    if (result === true) {
      if (this.isHandleAlive(this._handle)) return this.playing ? "COMMITTED" : "PREPARED";
      return "CANCELLED";
    }
    if (!this.settings.enabled && !this.desiredEnabled) return "OFF";
    if (this.hostFacts?.bypassedFloor) return "BYPASSED";
    if (pending?.state === "waiting" || pending?.state === "loading" || pending?.state === "recoverable") return "WAITING";
    if (pending?.outcome === "FAILED" || pending?.outcome === "TIMED_OUT" || this.lastError) return "FAILED";
    return "CANCELLED";
  }

  hostOutcomeOwner(pending, outcome) {
    if (!pending) return null;
    return Object.freeze({
      requestId: pending.id,
      sessionId: pending.sessionId,
      outcome,
      lifecycleEpoch: pending.lifecycleEpoch,
      runEpoch: pending.runEpoch,
      floorId: pending.hostOwner?.floorId ?? null,
      transitionId: pending.hostOwner?.transitionId ?? null,
      selectionRevision: pending.selectionRevision,
      demandId: pending.demandId,
      hostOwner: pending.hostOwner
    });
  }

  hostWaitClockIsActive(facts = this.hostFacts) {
    return Boolean(facts?.visible !== false
      && !facts?.sequencePaused
      && (facts?.hostPhase === "musicUI" || (!facts?.scenePaused && !this.paused))
      && !["result", "title", "blocked"].includes(String(facts?.hostPhase || "")));
  }

  accrueHostWaiters(now = this.monotonicNow()) {
    for (const waiter of this.hostWaiters) {
      const elapsed = Math.max(0, now - waiter.lastAccruedAt);
      if (waiter.clockActive) waiter.activeMs += elapsed;
      waiter.lastAccruedAt = now;
    }
  }

  reconcileHostWaiters(now = this.monotonicNow()) {
    for (const waiter of [...this.hostWaiters]) {
      if (waiter.settled) continue;
      const pending = waiter.pending;
      if (this.pendingPlayback !== pending || this.disposed) {
        const outcome = this.disposed ? "CANCELLED" : this.hostOutcomeForResult(null, { preferred: pending.hostOutcome });
        this.finishHostWaiter(waiter, {
          outcome,
          value: outcome === "COMMITTED" || outcome === "PREPARED",
          reason: outcome === "CANCELLED" ? "owner-ended" : null
        });
        continue;
      }
      if (waiter.activeMs >= waiter.budgetMs) {
        this.expireHostWaiter(waiter);
        continue;
      }
      const clockActive = this.hostWaitClockIsActive();
      waiter.clockActive = clockActive;
      if (waiter.timer != null) this.clearTimer(waiter.timer);
      waiter.timer = clockActive
        ? this.setTimer(() => {
          waiter.timer = null;
          const tickNow = this.monotonicNow();
          this.accrueHostWaiters(tickNow);
          this.reconcileHostWaiters(tickNow);
        }, Math.max(1, waiter.budgetMs - waiter.activeMs))
        : null;
    }
  }

  finishHostWaiter(waiter, result) {
    if (!waiter || waiter.settled) return false;
    waiter.settled = true;
    if (waiter.timer != null) this.clearTimer(waiter.timer);
    waiter.timer = null;
    this.hostWaiters.delete(waiter);
    if (waiter.pending.hostWaiter === waiter) waiter.pending.hostWaiter = null;
    waiter.resolve(Object.freeze({ ...result, waiterId: waiter.id }));
    return true;
  }

  expireHostWaiter(waiter) {
    const pending = waiter?.pending;
    if (!pending || this.pendingPlayback !== pending || pending.hostWaiter !== waiter) {
      return this.finishHostWaiter(waiter, { outcome: "CANCELLED", value: false, reason: "owner-ended" });
    }
    // Only this host-waiter owns this modal. The source attempt, playback
    // demand, and its independent 60-second deadline remain live.
    if (pending.modalOwnerId === waiter.id) {
      pending.modal = false;
      pending.modalOwnerId = null;
    }
    pending.state = "waiting";
    pending.waitingReason = "WAITING_FOR_SOURCE";
    pending.hostOutcome = "WAITING";
    this.lastHostOutcome = "WAITING";
    this.lastHostOutcomeOwner = this.hostOutcomeOwner(pending, "WAITING");
    this.notifyLoading();
    return this.finishHostWaiter(waiter, { waiting: true, outcome: "WAITING", value: false, reason: "host-wait-budget" });
  }

  setPlaybackDemand(reason, { explicit = false, clearStopLatch = false } = {}) {
    // A new demand invalidates the old operation owner, but demand alone does
    // not revoke output. The caller reconciles the new demand against current
    // policy and the same handle after updating intent.
    this.cancelResumeOperation({ pause: false, reason: "playback-demand-superseded" });
    if (clearStopLatch) {
      this.stopLatch = false;
      this.clearRecoveryTimer();
    }
    this.playbackDemand = Object.freeze({
      id: ++this.playbackDemandSequence,
      reason: String(reason || "playback"),
      explicit: Boolean(explicit),
      lifecycleEpoch: this.lifecycleEpoch,
      runEpoch: this.hostFacts?.runEpoch ?? null,
      committedFloorId: this.hostFacts?.committedFloorId ?? null,
      selectionRevision: this.userSelectionRevision
    });
    if (this.gestureWaitOwner && this.gestureWaitOwner.demandId !== this.playbackDemand.id) this.clearGestureWaitOwner();
    this.syncHostFacts();
    return this.playbackDemand;
  }

  evaluatePlaybackAuthority({
    purpose = "automatic-plan",
    source = "automatic",
    owner = null,
    demandId = null,
    explicit = false
  } = {}) {
    const facts = this.hostFacts || {};
    if (this.disposed || facts.hostPhase === "result" || facts.hostPhase === "title" || facts.hostPhase === "blocked") return false;
    if (owner?.lifecycleEpoch != null && Number(owner.lifecycleEpoch) !== this.lifecycleEpoch) return false;
    if (owner?.runEpoch != null && facts.runEpoch != null && Number(owner.runEpoch) !== Number(facts.runEpoch)) return false;
    if (demandId != null && this.playbackDemand?.id !== demandId) return false;
    if (owner?.demandId != null && this.playbackDemand?.id !== owner.demandId) return false;
    if (owner?.selectionRevision != null && Number(owner.selectionRevision) !== this.userSelectionRevision) return false;
    if (this.stopLatch && !explicit) return false;
    const transitionPreparation = purpose === "floor-preparation"
      && facts.hostPhase === "transition"
      && owner?.transitionId != null
      && Number(owner.transitionId) === Number(facts.transitionId)
      && owner.targetFloor != null
      && (!facts.bypass || Number(owner.targetFloor) !== Number(facts.bypass.floor));
    if (facts.bypassedFloor && !explicit && !transitionPreparation) return false;
    if (!(this.settings.enabled || this.desiredEnabled) && purpose !== "explicit-enable") return false;
    if (source === "visibility" && facts.visible === false) return false;
    if (source === "online" && facts.online === false) return false;
    const phase = facts.hostPhase || "playing";
    if (purpose === "automatic-plan") {
      const regenerating = phase === "transition" && facts.committedFloorId != null
        && (source === "same-floor-regenerated" || source === "floor-readiness");
      const allowedPhase = phase === "musicUI" || (!facts.scenePaused && (phase === "playing" || regenerating));
      return allowedPhase && (!this.userPaused || source === "stairs");
    }
    if (purpose === "floor-preparation") return transitionPreparation && !facts.scenePaused && !this.userPaused;
    if (purpose === "existing-request" || purpose === "late-commit" || purpose === "resume" || purpose === "resume-completion") {
      if ((purpose === "resume" || purpose === "resume-completion") && this.mediaPauseRequired) return false;
      if (phase === "playing" || phase === "paused" || phase === "musicUI") return true;
      if (phase === "transition") {
        const ownerTransition = owner?.transitionId;
        if (ownerTransition != null) return Number(ownerTransition) === Number(facts.transitionId);
        return facts.transitionId == null && facts.committedFloorId != null && owner?.floorId === facts.committedFloorId
          && (source === "same-floor-regenerated" || source === "floor-readiness");
      }
    }
    if (purpose === "explicit-enable") {
      return phase === "playing" || phase === "paused" || phase === "musicUI"
        || (phase === "transition" && Number(facts.runEpoch) > 0);
    }
    return false;
  }

  authorizeNewPlaybackPlan({ source = "automatic", explicit = false, demandId = null } = {}) {
    if (!this.evaluatePlaybackAuthority({
      purpose: explicit ? "explicit-enable" : "automatic-plan",
      source,
      explicit,
      demandId
    })) return null;
    if (demandId != null && this.playbackDemand?.id !== demandId) return null;
    if (demandId == null && (!this.playbackDemand || this.playbackDemand.runEpoch !== (this.hostFacts?.runEpoch ?? null))) {
      return this.setPlaybackDemand(source || "automatic");
    }
    return this.playbackDemand;
  }

  async initialize({ signal = null } = {}) {
    if (this.disposed) return false;
    const deadline = signal ? null : new AbortController();
    const lifecycle = signal ?? deadline.signal;
    const timer = deadline && this.setTimer(() => deadline.abort(
      new Error(t("music-runtime.saved-data-read-timeout"))
    ), MUSIC_HOST_WAIT_BUDGET_MS);
    const [catalog, settings] = await awaitWithAbort(
      () => Promise.all([this.readRepositoryCatalogSnapshot(), this.repository.loadSettings()]),
      lifecycle, null, () => lifecycle.reason
    ).finally(() => { if (timer != null) this.clearTimer(timer); });
    if (this.disposed) return false;
    this.acceptCatalogSnapshot(catalog, { force: true });
    this.settings = normalizeMusicPlayerSettings(settings);
    this.effectsEdit = null;
    this.committedEffectsSnapshot = null;
    this.publishReadModel("effectsSettings");
    if (!this.tracks.some(track => track.id === this.settings.currentTrackId)) this.settings.currentTrackId = this.tracks[0]?.id || null;
    this.desiredEnabled = this.settings.enabled;
    this.trackNormalizationGainDb = 0;
    this.applyAudioSettings();
    await this.persistSettings();
    this.reconcileNavigationCandidates();
    this.publishReadModel("transport", "selectedAnalysis");
    this.syncHostFacts();
    return this.snapshot();
  }

  async readRepositoryCatalogSnapshot() {
    if (typeof this.repository.catalogSnapshot === "function") {
      return this.repository.catalogSnapshot();
    }
    const tracks = await this.repository.listTracks();
    const revision = Math.max(
      0,
      Number(this.repository.catalogRevision) || 0,
      ...tracks.map(track => Number(track?.catalogRevision) || 0)
    );
    return { revision, records: new Map(tracks.map(track => [String(track.id), track])) };
  }

  catalogSnapshotTracks(snapshot) {
    const records = snapshot?.records instanceof Map
      ? [...snapshot.records.values()]
      : Array.isArray(snapshot?.records)
        ? snapshot.records
        : Array.isArray(snapshot?.tracks)
          ? snapshot.tracks
          : [];
    return orderedCatalogTracks(records.filter(track => track && track.deleted !== true && track.tombstoneAt == null)
      .map(record => {
        const overlay = this.catalogPendingFieldOverlays.get(String(record.id));
        if (!overlay) return record;
        const currentSourceRevision = Math.max(0, Number(record.sourceRevision) || 0);
        if (currentSourceRevision > overlay.expectedSourceRevision
          && !loudnessSourceIdentitiesEqual(record.sourceIdentity ?? null, overlay.fields.sourceIdentity ?? null)) {
          this.catalogPendingFieldOverlays.delete(String(record.id));
          return record;
        }
        const merged = { ...record, ...overlay.fields };
        for (const field of overlay.deleteFields) delete merged[field];
        return merged;
      }));
  }

  acceptCatalogSnapshot(snapshot, { force = false, beforePublish = null } = {}) {
    const revision = Math.max(0, Number(snapshot?.revision) || 0);
    if (!force && this.catalogSnapshotInitialized && revision <= this.catalogPersistedRevision) {
      // A later catalog read may already have published this exact track
      // write in the same or a newer catalog. Don't roll the catalog back or
      // merge its overlays: only reconcile an exact successful CAS receipt.
      if (beforePublish) beforePublish(snapshot.records instanceof Map ? [...snapshot.records.values()] : snapshot.records, true);
      return false;
    }

    const tracks = this.catalogSnapshotTracks(snapshot);
    beforePublish?.(tracks);
    this.catalogPersistedRevision = revision;
    this.catalogRevision = revision;
    this.catalogSnapshotInitialized = true;
    this.tracks = tracks;
    this.trackById = new Map(tracks.map(track => [String(track.id), track]));

    const membership = tracks.map(track => String(track.id));
    if (this.catalogOrderPersistence.dirtyRevision > this.catalogOrderPersistence.durableRevision) {
      const present = new Set(membership);
      const intent = this.catalogOrderIntentIds.filter(id => present.has(String(id)));
      const seen = new Set(intent);
      for (const id of membership) if (!seen.has(id)) intent.push(id);
      this.catalogOrderIntentIds = intent;
    } else {
      this.catalogOrderIntentIds = membership;
    }

    this.publishReadModel("catalog", "transport", "selectedAnalysis");
    this.reconcileNavigationCandidates();
    return true;
  }

  async refreshCatalogFromRepository() {
    const snapshot = await this.readRepositoryCatalogSnapshot();
    return this.acceptCatalogSnapshot(snapshot);
  }

  async updateCatalogTracks(patches, options = {}, { beforeSnapshot = null, beforePublish = null } = {}) {
    if (typeof this.repository.updateTracks !== "function") return 0;
    const result = await this.repository.updateTracks(patches, {
      ...options,
      returnSnapshot: true
    });
    throwIfPlaybackAborted(options.signal);
    if (result && typeof result === "object" && Array.isArray(result.records)) {
      const count = Number(result.updated) || 0;
      beforeSnapshot?.();
      this.acceptCatalogSnapshot({ revision: result.catalogRevision, records: result.records }, { beforePublish: count ? beforePublish : null });
      return count;
    }
    const count = Number(result) || 0;
    beforeSnapshot?.();
    const snapshot = await this.readRepositoryCatalogSnapshot();
    throwIfPlaybackAborted(options.signal);
    this.acceptCatalogSnapshot(snapshot);
    return count;
  }

  enqueueCatalogOrderWrite(intent) {
    const write = () => this.persistCatalogOrderIntent(intent);
    const operation = this.catalogOrderWriteTail.then(write, write);
    this.catalogOrderWriteTail = operation.then(() => undefined, () => undefined);
    return operation;
  }

  async persistCatalogOrderIntent(intent) {
    const state = this.catalogOrderPersistence;
    try {
      const result = await this.repository.saveOrder(intent.ids, { orderRevision: intent.revision, timeoutMs: MUSIC_PERSIST_TIMEOUT_MS });
      let snapshot = result && Number.isFinite(Number(result.catalogRevision)) && Array.isArray(result.records)
        ? { revision: result.catalogRevision, records: result.records }
        : await this.readRepositoryCatalogSnapshot();
      if (!this.acceptCatalogSnapshot(snapshot)) {
        // A newer catalog mutation may have committed while this order command
        // was settling. Re-read once and let the durable catalog revision fence
        // stale completions before publishing any records.
        snapshot = await this.readRepositoryCatalogSnapshot();
        this.acceptCatalogSnapshot(snapshot);
      }
      state.durableRevision = Math.max(state.durableRevision, intent.revision);
      if (state.durableRevision >= state.dirtyRevision) state.lastSaveError = null;
      if (intent.revision === this.catalogOrderOperationRevision) {
        this.catalogOrderIntentIds = this.tracks.map(track => String(track.id));
      }
      this.readModel?.refresh("persistence");
      return true;
    } catch (error) {
      state.lastSaveError = catalogOrderPersistenceError(error, intent.revision);
      this.readModel?.refresh("persistence");
      return false;
    }
  }

  replaceTracks(tracks) {
    this.tracks = orderedCatalogTracks(Array.isArray(tracks) ? tracks : []);
    this.trackById = new Map(this.tracks.map(track => [String(track.id), track]));
    this.catalogRevision += 1;
    this.catalogPersistedRevision = Math.max(
      this.catalogPersistedRevision,
      ...this.tracks.map(track => Number(track?.catalogRevision) || 0)
    );
    if (this.catalogOrderPersistence.dirtyRevision <= this.catalogOrderPersistence.durableRevision) {
      this.catalogOrderIntentIds = this.tracks.map(track => String(track.id));
    }
    this.publishReadModel("catalog", "transport", "selectedAnalysis");
    this.reconcileNavigationCandidates();
    return this.tracks;
  }

  markCatalogChanged() {
    this.catalogRevision += 1;
    this.readModel?.refresh("catalog");
    this.readModel?.refresh("selectedAnalysis");
    this.reconcileNavigationCandidates();
    return this.catalogRevision;
  }

  publishReadModel(...sections) {
    for (const section of sections) this.readModel?.refresh(section);
  }

  currentTrack() { return this.trackById.get(String(this.settings.currentTrackId ?? "")) || null; }
  activeTrack() { return this.trackById.get(String(this.activeTrackId ?? "")) || null; }
  pendingTrack() { return this.trackById.get(String(this.pendingPlayback?.trackId ?? "")) || null; }

  /**
   * Structured playback stage diagnostic for one attempt. Only opaque ids,
   * counters, a classified reason and elapsed time are emitted: never a path,
   * a token or file content.
   */
  reportPlaybackStage(stage, pending = this.pendingPlayback, detail = {}) {
    if (typeof this.playbackDiagnostics !== "function") return null;
    const attemptStartedAt = pending && Number.isFinite(Number(pending.deadlineAt))
      ? Number(pending.deadlineAt) - MUSIC_ATTEMPT_DEADLINE_MS : null;
    const record = Object.freeze({
      event: stage,
      stage,
      requestId: pending?.id ?? null,
      attemptId: pending?.attempt ?? null,
      lifecycleEpoch: pending?.lifecycleEpoch ?? this.lifecycleEpoch,
      runEpoch: pending ? pending.runEpoch : this.hostFacts?.runEpoch ?? null,
      transitionId: pending ? pending.floorTransitionId ?? pending.hostOwner?.transitionId ?? null : this.hostFacts?.transitionId ?? null,
      generationRequestId: pending?.generationRequestId ?? null,
      floor: pending?.targetFloor ?? null,
      committedFloorId: pending ? pending.hostOwner?.floorId ?? null : this.hostFacts?.committedFloorId ?? null,
      reservationId: pending?.floorNavigationReservationId == null
        ? null : String(pending.floorNavigationReservationId),
      candidateTrackId: pending?.trackId == null ? null : String(pending.trackId),
      stageElapsedMs: attemptStartedAt == null ? null : Math.max(0, this.monotonicNow() - attemptStartedAt),
      ...detail
    });
    try { this.playbackDiagnostics(record); } catch { /* diagnostics cannot affect playback */ }
    return record;
  }

  /**
   * True while an unreleased physical owner forbids a new attempt: a platform
   * read that timed out (STUCK_IO fence) or a Stop whose cleanup has not
   * settled. An explicit retry must report this instead of reusing the owner.
   */
  releaseBlockedForRetry() {
    // A Stop is user intent and is reported as such by the retry path; this
    // check is only about an unreleased physical owner (a platform read that
    // timed out and is still owned).
    return Boolean(this.ioArbiter?.hasTimedOutIo);
  }

  /**
   * A failed load must stay attributable to one track and one attempt. This
   * snapshot never contains an absolute path: the catalog already exposes the
   * user-visible name, and diagnostics only need the track identity plus the
   * classified reason.
   */
  failureReadModelSnapshot(pending = this.pendingPlayback) {
    // A recoverable attempt still owns the request; the UI gets its guidance
    // from `loading.state === "recoverable"` instead of a terminal record.
    if (pending?.state === "recoverable") return null;
    const failure = this.lastFailure;
    if (!failure) return null;
    const stuckIo = Boolean(this.ioArbiter?.hasTimedOutIo);
    return {
      trackId: failure.trackId ?? null,
      trackName: failure.trackName ?? null,
      code: failure.code || "UNKNOWN",
      kind: stuckIo ? "stuck" : failure.kind || "unknown",
      reason: failure.reason || this.lastError || null,
      attemptId: failure.attemptId ?? null,
      transport: failure.transport || null,
      // A user retry may force a terminally quarantined track; the permanent
      // health record is kept, so automatic plans still refuse it.
      retryable: !stuckIo,
      stuckIo
    };
  }

  recordPlaybackFailure({ pending = null, track = null, decision = null, classification = null, attemptId = null } = {}) {
    if (!track) return null;
    const stuckIo = Boolean(this.ioArbiter?.hasTimedOutIo);
    const failure = Object.freeze({
      trackId: String(track.id),
      trackName: track.relativePath || track.name || null,
      code: String(decision?.code || classification || "UNKNOWN"),
      kind: musicPlaybackFailureKind(decision, { stuckIo }),
      reason: this.lastError || null,
      attemptId: attemptId ?? pending?.id ?? null,
      transport: musicSourceTransport(pending?.resolved || pending?.resolvedSource) || null
    });
    this.lastFailure = failure;
    return failure;
  }

  clearPlaybackFailure(trackId = null) {
    if (trackId != null && this.lastFailure?.trackId != null
      && String(this.lastFailure.trackId) !== String(trackId)) return false;
    const changed = this.lastFailure != null;
    this.lastFailure = null;
    return changed;
  }

  transportReadModelSnapshot() {
    const pending = this.pendingPlayback;
    const pendingTrack = pending ? this.pendingTrack() : null;
    const loading = pending ? {
      requestId: pending.id,
      sessionId: pending.sessionId,
      trackId: pending.trackId,
      trackName: pendingTrack?.relativePath || pendingTrack?.name || t("music-runtime.unknown-track"),
      source: pending.source,
      modal: pending.modal,
      modalOwnerId: pending.modalOwnerId,
      state: pending.state,
      hostOutcome: pending.hostOutcome || null,
      waiterId: pending.hostWaiter?.id ?? null,
      errorClassification: pending.errorClassification,
      waitingReason: pending.waitingReason,
      startedAt: pending.startedAt,
      waitingSeconds: Math.max(0, (Date.now() - pending.startedAt) / 1000)
    } : null;
    return {
      intentEnabled: Boolean(this.settings.enabled),
      desiredEnabled: Boolean(this.desiredEnabled),
      selectedTrackId: this.settings.currentTrackId ?? null,
      activeTrackId: this.activeTrackId ?? null,
      pendingTrackId: pending?.trackId ?? null,
      pendingState: pending?.state ?? null,
      pendingReason: pending?.waitingReason || pending?.errorClassification || null,
      pendingName: pendingTrack?.relativePath || pendingTrack?.name || null,
      loading,
      hostOutcome: pending?.hostOutcome || this.lastHostOutcome || null,
      isLoading: Boolean(pending),
      playing: Boolean(this.playing),
      userPaused: Boolean(this.userPaused),
      stopLatch: Boolean(this.stopLatch),
      resume: this.publicResumeOutcome(),
      pause: this.publicMediaPauseObservation(),
      gestureWait: this.publicGestureWaitOwner(),
      availability: this.availability,
      mode: this.settings.mode,
      trackAdvance: this.settings.trackAdvance,
      volume: Number(this.settings.volume) || 0,
      limiterIntentEnabled: Boolean(this.settings.limiter?.enabled),
      previewMode: Boolean(this.previewMode),
      lastError: this.lastError || null,
      failure: this.failureReadModelSnapshot(pending),
      failedTrackIds: [...this.failedTrackIds],
      retryInFlightTrackId: this.explicitRetry?.trackId ?? null
    };
  }

  selectedAnalysisReadModelSnapshot() {
    const track = this.currentTrack();
    const analysis = track?.loudnessAnalysis && typeof track.loudnessAnalysis === "object"
      ? { ...track.loudnessAnalysis }
      : null;
    const measurement = key => {
      const value = analysis?.[key];
      return value != null && Number.isFinite(Number(value)) ? Number(value) : null;
    };
    return {
      ownerTrackId: track?.id ?? this.settings.currentTrackId ?? null,
      trackName: track?.relativePath || track?.name || null,
      state: this.trackAnalysisState(track),
      integratedLufs: measurement("integratedLufs"),
      truePeakDbtp: measurement("truePeakDbtp"),
      momentaryLufs: measurement("momentaryLufs"),
      shortTermLufs: measurement("shortTermLufs"),
      samplePeakDbfs: measurement("samplePeakDbfs"),
      channelLayout: analysis?.channelLayout || null,
      truePeakMethod: analysis?.truePeakMethod || null,
      analysisVersion: analysis?.version ?? null,
      analysisAlgorithm: analysis?.algorithm || null,
      errorCode: analysis?.status === "ERROR" ? analysis.code || null : null,
      errorMessage: analysis?.status === "ERROR" ? analysis.message || null : null,
      analysisProgress: this.analysisSummary || null
    };
  }

  activeAudioReadModelSnapshot() {
    const handle = this.handle;
    const element = handle?.element;
    const track = this.activeTrack();
    const contextSnapshot = this.audioContextSnapshot();
    const context = contextSnapshot.identity;
    const capability = this.backend.limiterCapability || null;
    const contextState = context?.state || (contextSnapshot.required ? "unknown" : "unavailable");
    const contextStatus = !contextSnapshot.required
      ? "not-required"
      : contextState === "running"
      ? "running"
      : contextState === "suspended" || contextState === "closed"
        ? "blocked"
        : contextState === "interrupted" || this.backend.contextInterrupted
          ? "interrupted"
          : "unavailable";
    const limiterStatus = capability?.status || (this.settings.limiter?.enabled ? "unavailable" : "bypassed");
    const limiterReason = capability?.reason || (limiterStatus === "unavailable" ? "capability-not-reported" : null);
    const meter = this.backend.musicMeterSnapshot?.();
    return {
      ownerTrackId: this.activeTrackId ?? null,
      trackName: track?.relativePath || track?.name || null,
      playing: Boolean(this.playing && (!element || !element.paused) && this.physicalReadinessSnapshot(handle).ready),
      position: Math.max(0, Number(element?.currentTime) || 0),
      sampleRate: Number(this.backend.context?.sampleRate) || null,
      duration: Math.max(0, Number(element?.duration) || Number(track?.duration) || 0),
      gainDb: Number(this.trackNormalizationGainDb) || 0,
      context: { status: contextStatus, state: contextState, reason: contextStatus === "running" || contextStatus === "not-required" ? null : contextState },
      limiter: {
        intentEnabled: Boolean(this.settings.limiter?.enabled),
        status: limiterStatus,
        path: capability?.path || "none",
        reason: limiterReason,
        contextGeneration: capability?.contextGeneration ?? null,
        pipelineGeneration: capability?.pipelineGeneration ?? null
      },
      meter: meter || {
        currentLufs: null, gainDb: null, layoutError: null,
        limiterReductionDb: null, deEsserReductionDb: null
      }
    };
  }

  persistenceReadModelSnapshot() {
    const state = this.settingsWriter.snapshot();
    const status = state.lastSaveError
      ? "failed"
      : state.dirtyRevision > state.durableRevision
        ? "dirty"
        : "durable";
    const catalogOrder = { ...this.catalogOrderPersistence };
    catalogOrder.status = catalogOrder.lastSaveError
      ? "failed"
      : catalogOrder.dirtyRevision > catalogOrder.durableRevision
        ? "dirty"
        : "durable";
    catalogOrder.reason = catalogOrder.lastSaveError?.code || null;
    return { ...state, status, reason: state.lastSaveError?.code || null, catalogOrder };
  }

  get playing() {
    return this._playing;
  }

  set playing(value) {
    this._playing = Boolean(value);
    this.backend.setMusicMeterOwner?.(this._playing ? this._handle : null);
  }

  get handle() {
    return this.isHandleAlive(this._handle) ? this._handle : null;
  }

  set handle(handle) {
    this._handle = handle || null;
    this.backend.setMusicMeterOwner?.(this._playing ? this._handle : null);
  }

  isHandleAlive(handle) {
    if (!handle) return false;
    try {
      if (typeof this.backend.isAlive === "function") return Boolean(this.backend.isAlive(handle));
    } catch { return false; }
    return !Boolean(handle.ended || handle.failed || handle.disposed || handle.alive === false);
  }

  pendingOwnerIsLive(pending, attemptId = pending?.attempt, scope = pending?.scope, rejectedStage = null) {
    const rejection = this.pendingOwnerRejection(pending, attemptId, scope);
    if (rejection && rejectedStage) this.reportPlaybackStage(rejectedStage, pending, rejection);
    return rejection === null;
  }

  pendingOwnerRejection(pending, attemptId, scope, publishedSource = null) {
    if (this.disposed) return { reason: "disposed" };
    if (!pending || this.pendingPlayback !== pending) return { reason: "pending-instance-mismatch" };
    if (pending.attempt !== attemptId) return { reason: "attempt-id-mismatch", expectedId: attemptId, actualId: pending.attempt };
    if (!scope || pending.scope !== scope) return { reason: "scope-mismatch" };
    if (pending.operationEpoch !== this.operationEpoch) return { reason: "operation-epoch-mismatch", expectedId: pending.operationEpoch, actualId: this.operationEpoch };
    if (pending.generation !== this.playGeneration) return { reason: "play-generation-mismatch", expectedId: pending.generation, actualId: this.playGeneration };
    if (pending.lifecycleEpoch !== this.lifecycleEpoch) return { reason: "lifecycle-epoch-mismatch", expectedId: pending.lifecycleEpoch, actualId: this.lifecycleEpoch };
    if (pending.runEpoch !== (this.hostFacts?.runEpoch ?? null)) return { reason: "run-epoch-mismatch", expectedId: pending.runEpoch, actualId: this.hostFacts?.runEpoch };
    if (pending.demandId !== this.playbackDemand?.id) return { reason: "demand-id-mismatch", expectedId: pending.demandId, actualId: this.playbackDemand?.id };
    if (pending.selectionRevision !== this.userSelectionRevision) return { reason: "selection-revision-mismatch", expectedId: pending.selectionRevision, actualId: this.userSelectionRevision };
    const reservation = pending.floorNavigationReservationId == null
      ? null : this.floorNavigationReservations.get(String(pending.floorNavigationReservationId));
    if (pending.floorNavigationReservationId != null) {
      const rejection = this.floorNavigationReservationRejection(reservation, pending, publishedSource);
      if (rejection) return rejection;
    } else if (String(this.settings.currentTrackId) !== String(pending.trackId)) return { reason: "selection-track-mismatch" };
    if (pending.confirmedFloorKey != null && String(pending.confirmedFloorKey) !== String(this.lastFloorKey)) return { reason: "floor-key-mismatch" };
    const preparing = reservation && reservation.state !== "COMMITTED";
    if (!this.evaluatePlaybackAuthority({
      purpose: preparing ? "floor-preparation" : "late-commit",
      source: pending.source,
      owner: preparing ? { ...pending.hostOwner, targetFloor: reservation.targetFloor } : pending.hostOwner,
      demandId: pending.demandId
    })) return { reason: "host-authority-rejected" };
    if (!scope.isLive()) return { reason: "scope-not-live" };
    return null;
  }

  floorNavigationReservationIsLive(reservation, pending = null) {
    return this.floorNavigationReservationRejection(reservation, pending) === null;
  }

  floorNavigationReservationRejection(reservation, pending = null, publishedSource = null) {
    if (!reservation) return { reason: "reservation-missing" };
    if (reservation.cancelled) return { reason: "reservation-cancelled" };
    if (reservation.state === "BYPASSED" || reservation.state === "DISCARDED") return { reason: "reservation-state-invalid" };
    const facts = this.hostFacts || {};
    if (reservation.lifecycleEpoch !== this.lifecycleEpoch) return { reason: "lifecycle-epoch-mismatch", expectedId: reservation.lifecycleEpoch, actualId: this.lifecycleEpoch };
    if (reservation.runEpoch !== facts.runEpoch) return { reason: "run-epoch-mismatch", expectedId: reservation.runEpoch, actualId: facts.runEpoch };
    if (reservation.transitionId !== facts.transitionId) return { reason: "transition-id-mismatch", expectedId: reservation.transitionId, actualId: facts.transitionId };
    if (reservation.generationRequestId != null && reservation.generationRequestId !== facts.generationRequestId) return { reason: "generation-request-mismatch", expectedId: reservation.generationRequestId, actualId: facts.generationRequestId };
    // A committed Floor's intent is independent of individual attempt demands.
    if (reservation.state !== "COMMITTED" && reservation.demandId != null && reservation.demandId !== this.playbackDemand?.id) return { reason: "demand-id-mismatch", expectedId: reservation.demandId, actualId: this.playbackDemand?.id };
    if (reservation.selectionRevision !== this.userSelectionRevision) return { reason: "selection-revision-mismatch", expectedId: reservation.selectionRevision, actualId: this.userSelectionRevision };
    const committed = reservation.state === "COMMITTED";
    const expectedFloorId = committed ? reservation.committedFloorId : reservation.originCommittedFloorId;
    if (expectedFloorId !== (facts.committedFloorId ?? null)) return { reason: "committed-floor-id-mismatch", expectedId: expectedFloorId, actualId: facts.committedFloorId };
    const expectedTrack = committed && !reservation.deferSelection ? reservation.candidateId : reservation.previousSelectedTrackId;
    if (String(this.settings.currentTrackId ?? "") !== String(expectedTrack ?? "")) return { reason: "selection-track-mismatch" };
    if (pending && String(pending.trackId) !== String(reservation.candidateId)) return { reason: "pending-track-mismatch" };
    if (pending?.floorNavigationReservationId != null && String(pending.floorNavigationReservationId) !== String(reservation.id)) return { reason: "reservation-id-mismatch" };
    const track = this.trackById.get(String(reservation.candidateId));
    if (!track || track.deleted === true || track.tombstoneAt != null) return { reason: "candidate-unavailable" };
    const sourceRevision = Math.max(0, Number(track.sourceRevision) || 0);
    const cacheEpoch = Math.max(0, Number(track.cacheEpoch) || 0);
    const expectedSource = publishedSource ?? reservation;
    if (sourceRevision !== expectedSource.sourceRevision) return { reason: "source-revision-mismatch", expectedId: expectedSource.sourceRevision, actualId: sourceRevision };
    if (cacheEpoch !== expectedSource.cacheEpoch) return { reason: "cache-epoch-mismatch", expectedId: expectedSource.cacheEpoch, actualId: cacheEpoch };
    return null;
  }

  settleAttempt(pending, scope, outcome, details = {}) {
    if (!scope) return null;
    const settled = scope.settle(outcome, details);
    if (!settled) return scope.result;
    pending.lastOutcome = scope.result;
    pending.outcomes ||= [];
    pending.outcomes.push(scope.result);
    this.reportPlaybackStage("attempt-settled", pending, {
      playbackAttemptId: scope.id, outcome, reason: scope.result.reason
    });
    return scope.result;
  }

  settlePending(pending, outcome, { keepForRetry = false } = {}) {
    if (!pending || pending.resultSettled) return false;
    pending.resultSettled = true;
    pending.outcome = outcome;
    if (outcome === "COMMITTED") {
      pending.hostOutcome = "COMMITTED";
      this.lastHostOutcome = "COMMITTED";
      if (pending.floorNavigationReservationId != null
        && !this.floorNavigationReservations.get(String(pending.floorNavigationReservationId))?.deferSelection) {
        this.floorNavigationReservations.delete(String(pending.floorNavigationReservationId));
      }
    } else if (outcome === "FAILED" || outcome === "TIMED_OUT") {
      pending.hostOutcome = "FAILED";
      this.lastHostOutcome = "FAILED";
    } else if (outcome === "CANCELLED") {
      pending.hostOutcome = "CANCELLED";
      this.lastHostOutcome = "CANCELLED";
    } else if (outcome === "INTERRUPTED" && pending.waitingReason) {
      pending.hostOutcome = "WAITING";
      this.lastHostOutcome = "WAITING";
    }
    const deferredSelection = this.floorNavigationReservations.get(String(pending.floorNavigationReservationId))?.deferSelection;
    if (outcome !== "COMMITTED" && !keepForRetry && pending.floorNavigationReservationId != null && !deferredSelection) {
      this.releaseFloorNavigationReservation(pending.floorNavigationReservationId, {
        reason: pending.cancelReason || `pending-${String(outcome).toLowerCase()}`,
        notifyPreparation: outcome === "TIMED_OUT" ? "FAILED" : "CANCELLED"
      });
      pending.sourceLease = null;
    }
    if (pending.hostOutcome) this.lastHostOutcomeOwner = this.hostOutcomeOwner(pending, pending.hostOutcome);
    const result = Object.freeze({ outcome, requestId: pending.id, reason: pending.cancelReason || null });
    pending.resolveOutcome?.(result);
    pending.resolve?.(outcome === "COMMITTED");
    if (!keepForRetry && pending.deadlineTimer != null) {
      this.clearTimer(pending.deadlineTimer);
      pending.deadlineTimer = null;
    }
    return true;
  }

  releaseFloorNavigationReservation(reservationId, { reason = "floor-attempt-ended", notifyPreparation = "CANCELLED" } = {}) {
    const id = String(reservationId ?? "");
    const reservation = this.floorNavigationReservations.get(id);
    if (!reservation) return false;
    // Phase A owns only the source. Cancel it before the reservation and its
    // candidate are forgotten so a late resolver completion cannot adopt the
    // source into a newer Floor.
    this.cancelFloorNavigationPrefetch(reservation, reason);
    reservation.cancelled = true;
    reservation.cancelReason = String(reason || "floor-attempt-ended");
    reservation.state = "DISCARDED";
    reservation.bypassSignal?.resolve(Object.freeze({
      outcome: notifyPreparation,
      transitionId: reservation.transitionId,
      runEpoch: reservation.runEpoch,
      candidateId: reservation.candidateId,
      reason: reservation.cancelReason
    }));
    reservation.sourceLease = null;
    this.floorNavigationReservations.delete(id);
    this.reportPrefetchStage("reservation-released", reservation, { reason: reservation.cancelReason });
    return true;
  }

  abandonStaleAttempt(pending, scope, reason = "stale-owner") {
    if (this.pendingPlayback === pending && pending.scope === scope && !scope?.settled) {
      if (this.monotonicNow() >= pending.deadlineAt) {
        this.expirePendingPlayback(pending);
        return;
      }
      this.reportPlaybackStage("attempt-abandoned", pending, { reason, classification: "owner-lost" });
      this.cancelPendingPlayback({ reason, preserveForeground: true, suppressIdle: true }).catch(() => {});
      return;
    }
    scope?.cancel(reason);
    this.settleAttempt(pending, scope, "CANCELLED", { reason });
  }

  createPendingPromise(pending) {
    pending.resultSettled = false;
    pending.outcome = null;
    pending.promise = new Promise(resolve => { pending.resolve = resolve; });
    pending.outcomePromise = new Promise(resolve => { pending.resolveOutcome = resolve; });
  }

  expirePendingPlayback(pending) {
    if (this.pendingPlayback !== pending || (pending.resultSettled && pending.state !== "recoverable")) return false;
    const hadSettledCaller = pending.resultSettled;
    this.reportPlaybackStage("attempt-timeout", pending, { classification: "timeout" });
    pending.scope?.cancel("attempt-timeout");
    if (!pending.scope?.settled) this.settleAttempt(pending, pending.scope, "TIMED_OUT", { reason: "attempt-deadline" });
    pending.state = "timed-out";
    pending.cancelReason = "attempt-deadline";
    pending.hostOutcome = "FAILED";
    this.lastHostOutcome = "FAILED";
    if (pending.hostWaiter) this.finishHostWaiter(pending.hostWaiter, {
      outcome: "FAILED", value: false, reason: "attempt-deadline"
    });
    pending.controller?.abort(playbackAbortError("Playback attempt deadline exceeded"));
    if (pending.floorNavigationReservationId != null
      && !this.floorNavigationReservations.get(String(pending.floorNavigationReservationId))?.deferSelection) {
      this.releaseFloorNavigationReservation(pending.floorNavigationReservationId, {
        reason: "attempt-deadline",
        notifyPreparation: "FAILED"
      });
      pending.sourceLease = null;
    }
    this.cancelPlaybackDrainCapacityWaiter(pending);
    const cleanup = pending.waitForCleanup();
    this.ioArbiter.quarantineTimedOutIo(pending.scope && pending.workPromises.size ? cleanup : null);
    this.lastError = this.ioArbiter.hasTimedOutIo ? t("music-runtime.io-stalled")
      : this.lastError || t("music-runtime.source-timed-out");
    this.recordPlaybackFailure({
      pending,
      track: this.trackById.get(String(pending.trackId ?? "")) || null,
      decision: { code: this.ioArbiter.hasTimedOutIo ? "STUCK_IO" : "TIMEOUT", kind: "transient", retryable: true },
      classification: "timeout",
      attemptId: pending.id
    });
    this.availability = "unavailable";
    this.registerForegroundCleanup(cleanup, () => {
      this.releasePlaybackDrainReservation(pending);
      this.releaseStablePlaybackAdmission();
    });
    this.performanceDiagnostics.cancel(pending.performanceTrace);
    this.pendingPlayback = null;
    this.notifyLoading();
    if (!hadSettledCaller) this.settlePending(pending, "TIMED_OUT");
    if (!this._handle && !this.foregroundCleanupOwners.size) {
      this.foregroundPlaybackRequested = false;
      this.setForegroundPlaybackAdmission(false);
      this.notifyPlaybackIdle();
    }
    return true;
  }

  beginRun(runEpoch = null, { intent = "launch" } = {}) {
    if (this.disposed) return false;
    if (runEpoch != null) {
      this.hostFacts = Object.freeze({ ...this.hostFacts, runEpoch: Number(runEpoch), hostPhase: "transition" });
    } else if (!this.hostControlled) {
      this.hostFacts = Object.freeze({ ...this.hostFacts, runEpoch: Number(this.hostFacts.runEpoch || 0) + 1 });
    }
    const nextWorld = intent === "next-world";
    if (!nextWorld) this.stopLatch = false;
    this.clearRecoveryTimer();
    this.setPlaybackDemand("run-started");
    // Floor identity belongs to a run visit. Resetting it here makes the first
    // successful floor start-if-needed even when continue reuses the same key.
    this.operationEpoch += 1;
    this.playGeneration += 1;
    this.cancelResumeOperation({ pause: true });
    for (const reservation of this.floorNavigationReservations.values()) {
      this.cancelFloorNavigationPrefetch(reservation, "run-started");
      reservation.cancelled = true;
      reservation.cancelReason = "run-started";
      reservation.state = "DISCARDED";
      reservation.bypassSignal?.resolve(Object.freeze({
        outcome: "CANCELLED",
        transitionId: reservation.transitionId,
        runEpoch: reservation.runEpoch,
        candidateId: reservation.candidateId,
        reason: "run-started"
      }));
      reservation.sourceLease = null;
    }
    this.floorNavigationReservations.clear();
    // A new host run supersedes an unresolved start from the previous visit.
    // Detach it synchronously while allowing any already committed handle to
    // keep playing across the run boundary.
    this.cancelPendingPlayback({
      reason: "run-started",
      preserveForeground: Boolean(this._handle),
      suppressIdle: true
    }).catch(() => {});
    this.lastFloorKey = null;
    this.clearGestureWaitOwner();
    if (!nextWorld) this.setUserPaused(false);
  }

  get mediaPauseRequired() {
    return Boolean(this.userPaused || (this.paused && !this.previewMode && this.pauseMode === "pause"));
  }

  markExpectedMediaPause(handle = this.handle) {
    if (!handle) return false;
    handle.expectedPauseEvents = Math.max(0, Number(handle.expectedPauseEvents) || 0) + 1;
    return true;
  }

  mediaStartValidityEpoch(handle) {
    return this.mediaStartValidity.get(handle) || 0;
  }

  invalidatePhysicalStart(handle, reason = "physical-interruption") {
    if (!handle) return 0;
    const currentEpoch = this.mediaStartValidityEpoch(handle);
    const hasReceipt = Boolean(this.mediaStartReceipts.get(handle));
    const hasJoinableAttempt = [...(this.mediaStartOperations.get(handle) || [])]
      .some(attempt => attempt.status === "pending" && attempt.joinable !== false
        && attempt.physicalValidity === currentEpoch);
    if (!hasReceipt && !hasJoinableAttempt) return currentEpoch;
    const epoch = currentEpoch + 1;
    this.mediaStartValidity.set(handle, epoch);
    this.mediaStartReceipts.delete(handle);
    for (const attempt of this.mediaStartOperations.get(handle) || []) {
      if (attempt.status === "pending") attempt.joinable = false;
    }
    return epoch;
  }

  pausePhysicalHandle(handle, { expected = true, reason = "physical-pause" } = {}) {
    if (!handle?.element || handle.element.paused !== false) return false;
    this.invalidatePhysicalStart(handle, reason);
    if (expected) this.markExpectedMediaPause(handle);
    try { handle.element.pause?.(); } catch { /* pause policy remains authoritative */ }
    return true;
  }

  audioContextSnapshot() {
    const backend = this.backend || {};
    const declaredRequired = typeof backend.musicContextRequired === "boolean"
      ? backend.musicContextRequired
      : typeof backend.requiresAudioContext === "boolean"
        ? backend.requiresAudioContext
        : null;
    const exposesContext = Object.prototype.hasOwnProperty.call(backend, "context")
      || "musicContextGeneration" in backend
      || "contextGeneration" in backend
      || "contextEpoch" in backend;
    // Older embedders with no AudioContext surface are media-element-only
    // backends. AudioManager declares its requirement explicitly, so a lost
    // AudioManager context can never silently take this compatibility path.
    const required = declaredRequired ?? exposesContext;
    const context = backend.context || null;
    const generation = Number(backend.musicContextGeneration
      ?? backend.contextGeneration
      ?? backend.contextEpoch
      ?? 0) || 0;
    const state = context?.state || (required ? "unknown" : "not-required");
    return Object.freeze({
      context,
      identity: context,
      generation,
      state: String(state),
      required: Boolean(required),
      ready: !required || Boolean(context && context.state === "running")
    });
  }

  captureAudioContextOwner() {
    return this.audioContextSnapshot();
  }

  mediaStartReceipt(handle = this._handle) {
    if (!handle) return null;
    const receipt = this.mediaStartReceipts.get(handle) || null;
    const handleGeneration = Number(handle.musicHandleGeneration ?? this.activeHandleGeneration) || 0;
    if (!receipt || receipt.handleGeneration !== handleGeneration || receipt.status !== "ready"
      || receipt.physicalValidity !== this.mediaStartValidityEpoch(handle)) return null;
    if (handle.element && handle.element.paused !== false) return null;
    const context = this.audioContextSnapshot();
    if (context.required && (receipt.contextIdentity !== context.identity || receipt.contextGeneration !== context.generation)) return null;
    return receipt;
  }

  physicalReadinessSnapshot(handle = this._handle) {
    const context = this.audioContextSnapshot();
    const mediaReceipt = this.mediaStartReceipt(handle);
    const mediaReady = Boolean(handle && this.isHandleAlive(handle)
      && (mediaReceipt || (!handle.element && this.backend.mediaStartRequired === false)));
    const outputAuthority = handle ? this.mediaOutputAuthorities.get(handle) : null;
    const ready = Boolean(handle === this._handle
      && mediaReady
      && context.ready
      && !this.mediaPauseRequired
      && outputAuthority?.state === "acquired");
    return Object.freeze({
      handle,
      mediaReady,
      mediaReceipt: mediaReceipt ? Object.freeze({ ...mediaReceipt, promise: undefined }) : null,
      contextIdentity: context.identity,
      contextGeneration: context.generation,
      contextState: context.state,
      contextRequired: context.required,
      contextReady: context.ready,
      outputAuthorized: outputAuthority?.state === "acquired",
      ready
    });
  }

  mediaStartLeg(handle, contextSnapshot = this.audioContextSnapshot()) {
    const handleGeneration = Number(handle?.musicHandleGeneration ?? this.activeHandleGeneration) || 0;
    const attempts = this.mediaStartOperations.get(handle);
    const existing = attempts && [...attempts].find(attempt => attempt.handleGeneration === handleGeneration
      && attempt.contextIdentity === contextSnapshot.identity
      && attempt.contextGeneration === contextSnapshot.generation
      && attempt.physicalValidity === this.mediaStartValidityEpoch(handle)
      && attempt.joinable !== false && attempt.status === "pending");
    if (existing) return existing;
    const existingReceipt = this.mediaStartReceipt(handle);
    if (existingReceipt) return { handleGeneration, status: "ready", promise: Promise.resolve({ ok: true, value: existingReceipt.value }) };
    const element = handle?.element;
    if (!element || typeof element.play !== "function") {
      if (this.backend.mediaStartRequired === false) {
        const receipt = Object.freeze({ handleGeneration, physicalValidity: this.mediaStartValidityEpoch(handle), status: "ready", value: true, operationId: null,
          contextIdentity: contextSnapshot.identity, contextGeneration: contextSnapshot.generation });
        this.mediaStartReceipts.set(handle, receipt);
        return { handleGeneration, status: "ready", promise: Promise.resolve({ ok: true, value: true }) };
      }
      return { handleGeneration, status: "failed", promise: Promise.resolve({
        ok: false,
        error: Object.assign(new Error(t("music-runtime.media-start-unavailable")), { code: "MEDIA_START_UNAVAILABLE" })
      }) };
    }
    if (this.mediaStartReservationCount >= this.mediaStartBudget) {
      return { handleGeneration, status: "waiting", reason: "media-start-capacity",
        promise: Promise.resolve({ ok: false, waiting: true, reason: "media-start-capacity" }) };
    }
    // A prior receipt becomes invalid as soon as a replacement media.start is
    // requested. In particular, setting paused=false before play() settles
    // must not make the old receipt look current to a newer logical owner.
    this.mediaStartReceipts.delete(handle);
    const attempt = {
      operationId: ++this.resumeSequence,
      handle,
      handleGeneration,
      contextIdentity: contextSnapshot.identity,
      contextGeneration: contextSnapshot.generation,
      physicalValidity: this.mediaStartValidityEpoch(handle),
      joinable: true,
      status: "pending",
      promise: null
    };
    if (!this.mediaStartOperations.has(handle)) this.mediaStartOperations.set(handle, new Set());
    // Reserve before invoking play(): play() and its observers may reenter the
    // Runtime synchronously, so admission must be atomic with respect to them.
    this.mediaStartReservationCount += 1;
    attempt.reserved = true;
    this.mediaStartOperations.get(handle).add(attempt);
    let playPromise;
    try { playPromise = element.play(); }
    catch (error) {
      attempt.status = "failed";
      attempt.error = error;
      this.releaseMediaStartReservation(handle, attempt);
      attempt.promise = Promise.resolve({ ok: false, error });
      return attempt;
    }
    attempt.promise = Promise.resolve(playPromise).then(value => {
      attempt.status = "ready";
      attempt.value = value;
      const liveContext = this.audioContextSnapshot();
      if (handle === this._handle && this.isHandleAlive(handle) && handle.element?.paused === false
        && Number(handle.musicHandleGeneration ?? this.activeHandleGeneration) === handleGeneration
        && liveContext.identity === attempt.contextIdentity
        && liveContext.generation === attempt.contextGeneration
        && attempt.physicalValidity === this.mediaStartValidityEpoch(handle)) {
        this.mediaStartReceipts.set(handle, Object.freeze({
          operationId: attempt.operationId,
          handleGeneration,
          contextIdentity: attempt.contextIdentity,
          contextGeneration: attempt.contextGeneration,
          physicalValidity: attempt.physicalValidity,
          status: "ready",
          value
        }));
      }
      return { ok: true, value };
    }, error => {
      attempt.status = "failed";
      attempt.error = error;
      return { ok: false, error };
    }).finally(() => {
      this.releaseMediaStartReservation(handle, attempt);
    });
    return attempt;
  }

  releaseMediaStartReservation(handle, attempt) {
    const current = this.mediaStartOperations.get(handle);
    current?.delete(attempt);
    if (current && !current.size) this.mediaStartOperations.delete(handle);
    if (!attempt.reserved) return false;
    attempt.reserved = false;
    this.mediaStartReservationCount = Math.max(0, this.mediaStartReservationCount - 1);
    this.onMediaStartCapacityReleased(attempt);
    return true;
  }

  onMediaStartCapacityReleased() {
    return this.reconcileCurrentRecovery("capacity-release");
  }

  reconcileCurrentRecovery(trigger = "reconcile") {
    const wait = this.mediaStartCapacityWait;
    if (!wait || this.disposed) return false;
    const context = this.audioContextSnapshot();
    const valid = wait.handle === this._handle && wait.handleGeneration === this.activeHandleGeneration
      && wait.lifecycleEpoch === this.lifecycleEpoch && wait.demandId === (this.playbackDemand?.id ?? null)
      && wait.selectionRevision === this.userSelectionRevision
      && wait.runEpoch === (this.hostFacts?.runEpoch ?? null)
      && wait.floorId === (this.hostFacts?.committedFloorId ?? null)
      && wait.transitionId === (this.hostFacts?.transitionId ?? null)
      && !["terminal", "title", "result", "blocked", "transition"].includes(String(this.hostFacts?.hostPhase || ""))
      && this.isHandleAlive(wait.handle);
    if (!valid) {
      this.mediaStartCapacityWait = null;
      if (this.gestureWaitOwner?.demandId === wait.demandId) this.clearGestureWaitOwner();
      if (this.resumeOutcome?.owner?.demandId === wait.demandId
        && ["WAITING_FOR_USER", "WAITING_FOR_RESOURCE"].includes(this.resumeOutcome.status)) {
        this.publishResumeOutcome("CANCELLED", null, { reason: "recovery-owner-invalidated" });
      }
      return false;
    }
    const current = { ...wait, capacityReleased: this.mediaStartReservationCount < this.mediaStartBudget,
      context: context.identity, contextIdentity: context.identity, contextGeneration: context.generation,
      contextState: context.state, contextRequired: context.required,
      reason: this.mediaStartReservationCount < this.mediaStartBudget ? "new-gesture-required" : "media-start-capacity" };
    this.mediaStartCapacityWait = current;
    if (!current.capacityReleased) {
      this.playing = false;
      this.publishResumeOutcome("WAITING_FOR_RESOURCE", current, { reason: "media-start-capacity" });
      return true;
    }
    if (this.mediaPauseRequired) {
      this.playing = false;
      this.policyPausedHandle = current.handle;
      this.publishResumeOutcome("PAUSED", current, { reason: "independent-resume-blocker" });
      return true;
    }
    if (!this.evaluatePlaybackAuthority({ purpose: "resume", source: trigger, demandId: current.demandId })) {
      this.playing = false;
      this.publishResumeOutcome("PAUSED", current, { reason: this.hostFacts?.bypassedFloor ? "host-bypass" : "independent-resume-blocker" });
      return true;
    }
    const reason = this.gestureWaitOwner && this.gestureWaitOwner.errorCode
      && this.gestureWaitOwner.demandId === current.demandId
      ? this.gestureWaitOwner.reason : "new-gesture-required";
    // Register first: WAITING_FOR_USER promises the permanent listener can act.
    const owner = this.recordGestureWait(current, {
      reason,
      error: this.gestureWaitOwner?.demandId === current.demandId && this.gestureWaitOwner.errorCode
        ? { name: this.gestureWaitOwner.errorCode } : null
    });
    if (!owner || !this.gestureWaitOwnerIsCurrent(owner)) return false;
    this.publishResumeOutcome("WAITING_FOR_USER", { ...current, ...owner }, { reason });
    return true;
  }

  gestureWaitOwnerIsCurrent(owner = this.gestureWaitOwner) {
    return Boolean(owner && !this.disposed
      && this._handle === owner.handle
      && this.isHandleAlive(owner.handle)
      && owner.handleGeneration === this.activeHandleGeneration
      && owner.lifecycleEpoch === this.lifecycleEpoch
      && owner.runEpoch === (this.hostFacts?.runEpoch ?? null)
      && owner.floorId === (this.hostFacts?.committedFloorId ?? null)
      && owner.selectionRevision === this.userSelectionRevision
      && owner.demandId === (this.playbackDemand?.id ?? null));
  }

  recordGestureWait(owner, { reason = "user-gesture-required", error = null } = {}) {
    if (!owner || owner.handle !== this._handle || owner.demandId !== (this.playbackDemand?.id ?? null)) return null;
    this.gestureWaitOwner = Object.freeze({
      handle: owner.handle,
      handleGeneration: owner.handleGeneration,
      lifecycleEpoch: owner.lifecycleEpoch,
      runEpoch: owner.runEpoch,
      floorId: owner.floorId,
      selectionRevision: owner.selectionRevision,
      demandId: owner.demandId,
      context: owner.context,
      contextIdentity: owner.contextIdentity ?? owner.context ?? null,
      contextGeneration: owner.contextGeneration,
      pauseRevision: this.pauseRevision,
      reason: String(reason),
      errorCode: error?.code || error?.name || null
    });
    return this.gestureWaitOwner;
  }

  clearGestureWaitOwner() {
    this.gestureWaitOwner = null;
  }

  hasIndependentResumeBlocker(handle = this._handle) {
    if (this.gestureWaitOwnerIsCurrent() && this.gestureWaitOwner.handle === handle) return true;
    const observation = this.mediaPauseObservation;
    const owner = observation?.owner;
    return Boolean(handle && observation?.reason === "external-interruption"
      && owner?.handleGeneration === this.activeHandleGeneration
      && owner?.lifecycleEpoch === this.lifecycleEpoch
      && owner?.runEpoch === (this.hostFacts?.runEpoch ?? null)
      && owner?.selectionRevision === this.userSelectionRevision
      && owner?.demandId === (this.playbackDemand?.id ?? null));
  }

  carryResumeBlockersAcrossPolicyRevision() {
    const waiting = this.gestureWaitOwner;
    if (waiting && this.gestureWaitOwnerIsCurrent(waiting)) {
      this.gestureWaitOwner = Object.freeze({ ...waiting, pauseRevision: this.pauseRevision });
    }
    const observation = this.mediaPauseObservation;
    const owner = observation?.owner;
    if (observation?.reason === "external-interruption" && owner
      && this._handle === this.handle
      && owner.handleGeneration === this.activeHandleGeneration
      && owner.lifecycleEpoch === this.lifecycleEpoch
      && owner.runEpoch === (this.hostFacts?.runEpoch ?? null)
      && owner.selectionRevision === this.userSelectionRevision
      && owner.demandId === (this.playbackDemand?.id ?? null)) {
      const context = this.audioContextSnapshot();
      if ((owner.contextIdentity ?? null) !== context.identity || owner.contextGeneration !== context.generation) return;
      const nextOwner = Object.freeze({ ...owner, pauseRevision: this.pauseRevision,
        contextIdentity: context.identity, contextGeneration: context.generation });
      this.mediaPauseObservation = Object.freeze({ ...observation, pauseRevision: this.pauseRevision, owner: nextOwner });
    }
  }

  resumeOwnerSnapshot(owner) {
    if (!owner) return null;
    return Object.freeze({
      lifecycleEpoch: owner.lifecycleEpoch,
      runEpoch: owner.runEpoch,
      floorId: owner.floorId,
      transitionId: owner.transitionId,
      handleGeneration: owner.handleGeneration,
      pauseRevision: owner.pauseRevision,
      selectionRevision: owner.selectionRevision,
      demandId: owner.demandId,
      contextIdentity: owner.contextIdentity ?? owner.context ?? null,
      contextGeneration: owner.contextGeneration,
      contextState: owner.contextState ?? null,
      contextRequired: Boolean(owner.contextRequired),
      pauseRevision: owner.pauseRevision,
      trigger: owner.trigger
    });
  }

  acquireMediaOutputAuthority(handle, { owner = null, trigger = "resume", demandId = null } = {}) {
    if (!handle) return null;
    const authority = Object.freeze({
      sequence: ++this.mediaOutputAuthoritySequence,
      handleGeneration: Number(handle.musicHandleGeneration ?? this.activeHandleGeneration) || 0,
      state: "acquired",
      resumeId: owner?.id ?? null,
      demandId: demandId ?? this.playbackDemand?.id ?? null,
      trigger: String(trigger || "resume")
    });
    this.mediaOutputAuthorities.set(handle, authority);
    if (owner) owner.mediaOutputAuthoritySequence = authority.sequence;
    return authority;
  }

  revokeMediaOutputAuthority(handle = this._handle, reason = "output-revoked") {
    if (!handle) return null;
    const current = this.mediaOutputAuthorities.get(handle);
    if (current?.state === "revoked" && current.reason === reason) return current;
    const authority = Object.freeze({
      sequence: ++this.mediaOutputAuthoritySequence,
      handleGeneration: Number(handle.musicHandleGeneration ?? this.activeHandleGeneration) || 0,
      state: "revoked",
      reason: String(reason || "output-revoked")
    });
    this.mediaOutputAuthorities.set(handle, authority);
    return authority;
  }

  hasNewerMediaOutputAcquisition(owner) {
    const authority = owner?.handle ? this.mediaOutputAuthorities.get(owner.handle) : null;
    return Boolean(owner && authority
      && authority.state === "acquired"
      && authority.sequence > Number(owner.mediaOutputAuthoritySequence || 0));
  }

  cleanupStaleResumeOutput(owner) {
    if (!owner || this.hasNewerMediaOutputAcquisition(owner)) return false;
    const { handle } = owner;
    const element = handle?.element;
    if (element?.paused === false)
      this.pausePhysicalHandle(handle, { reason: "stale-resume-cleanup" });
    if (this._handle === handle && this.playing) {
      this.playing = false;
      this.publishReadModel("transport", "activeAudio");
    }
    return false;
  }

  publicResumeOutcome() {
    const outcome = this.resumeOutcome;
    if (!outcome) return null;
    return Object.freeze({
      status: outcome.status,
      reason: outcome.reason || null,
      errorCode: outcome.errorCode || null,
      owner: outcome.owner || null
    });
  }

  publicMediaPauseObservation() {
    const observation = this.mediaPauseObservation;
    if (!observation) return null;
    return Object.freeze({
      reason: observation.reason,
      pauseRevision: observation.pauseRevision,
      observedAt: observation.observedAt,
      owner: observation.owner || null
    });
  }

  publicGestureWaitOwner() {
    const owner = this.gestureWaitOwner;
    if (!owner) return null;
    return Object.freeze({
      handleGeneration: owner.handleGeneration,
      lifecycleEpoch: owner.lifecycleEpoch,
      runEpoch: owner.runEpoch,
      floorId: owner.floorId,
      selectionRevision: owner.selectionRevision,
      demandId: owner.demandId,
      contextGeneration: owner.contextGeneration,
      contextIdentity: owner.context ? "current" : null,
      pauseRevision: owner.pauseRevision,
      reason: owner.reason,
      errorCode: owner.errorCode || null
    });
  }

  setMediaPauseObservation(reason, handle = this._handle) {
    if (!reason || reason === "none" || !handle) {
      this.mediaPauseObservation = null;
      this.syncHostFacts();
      return null;
    }
    const demand = this.playbackDemand;
    const contextOwner = this.captureAudioContextOwner();
    const owner = Object.freeze({
      lifecycleEpoch: this.lifecycleEpoch,
      runEpoch: this.hostFacts?.runEpoch ?? null,
      floorId: this.hostFacts?.committedFloorId ?? null,
      transitionId: this.hostFacts?.transitionId ?? null,
      handleGeneration: Number(handle.musicHandleGeneration ?? this.activeHandleGeneration) || 0,
      pauseRevision: this.pauseRevision,
      selectionRevision: this.userSelectionRevision,
      demandId: demand?.id ?? null,
      contextIdentity: contextOwner.identity,
      contextGeneration: contextOwner.generation
    });
    this.mediaPauseObservation = Object.freeze({
      reason: String(reason),
      pauseRevision: this.pauseRevision,
      observedAt: this.monotonicNow(),
      owner
    });
    this.syncHostFacts();
    return this.mediaPauseObservation;
  }

  publishResumeOutcome(status, owner = null, { reason = null, error = null } = {}) {
    this.resumeOutcome = Object.freeze({
      status: String(status),
      reason: reason == null ? null : String(reason),
      errorCode: error?.code || error?.name || null,
      owner: this.resumeOwnerSnapshot(owner)
    });
    if (status === "COMMITTED") this.lastHostOutcome = "COMMITTED";
    else if (status === "WAITING_FOR_RESOURCE") this.lastHostOutcome = "WAITING";
    else if (status === "WAITING_FOR_USER") this.lastHostOutcome = "WAITING";
    else if (status === "PAUSED") this.lastHostOutcome = "PREPARED";
    this.syncHostFacts();
    this.publishReadModel("transport", "activeAudio");
    return this.resumeOutcome;
  }

  resumeLogicalOwnerIsCurrent(owner) {
    const outputAuthority = owner?.handle ? this.mediaOutputAuthorities.get(owner.handle) : null;
    return Boolean(owner && !owner.cancelled
      && this.resumeOperation === owner
      && !this.disposed
      && this._handle === owner.handle
      && this.isHandleAlive(owner.handle)
      && outputAuthority?.state === "acquired"
      && outputAuthority?.sequence === owner.mediaOutputAuthoritySequence
      && this.activeHandleGeneration === owner.handleGeneration
      && owner.generation === this.playGeneration
      && owner.pauseRevision === this.pauseRevision
      && owner.selectionRevision === this.userSelectionRevision
      && owner.lifecycleEpoch === this.lifecycleEpoch
      && owner.runEpoch === (this.hostFacts?.runEpoch ?? null)
      && owner.floorId === (this.hostFacts?.committedFloorId ?? null)
      && owner.transitionId === (this.hostFacts?.transitionId ?? null)
      && owner.demandId === (this.playbackDemand?.id ?? null)
      && !this.mediaPauseRequired
      && this.evaluatePlaybackAuthority({
        purpose: "resume-completion",
        source: owner.trigger,
        owner,
        demandId: owner.demandId,
        explicit: owner.explicit
      }));
  }

  resumeOwnerIsCurrent(owner) {
    const contextOwner = this.audioContextSnapshot();
    return Boolean(this.resumeLogicalOwnerIsCurrent(owner)
      && owner.contextIdentity === contextOwner.identity
      && owner.contextGeneration === contextOwner.generation
      && owner.contextRequired === contextOwner.required);
  }

  currentResumeOwner(handle, trigger, explicit) {
    const context = this.audioContextSnapshot();
    return {
      id: ++this.resumeSequence,
      handle,
      generation: this.playGeneration,
      handleGeneration: this.activeHandleGeneration,
      pauseRevision: this.pauseRevision,
      selectionRevision: this.userSelectionRevision,
      lifecycleEpoch: this.lifecycleEpoch,
      runEpoch: this.hostFacts?.runEpoch ?? null,
      floorId: this.hostFacts?.committedFloorId ?? null,
      transitionId: this.hostFacts?.transitionId ?? null,
      demandId: this.playbackDemand?.id ?? null,
      context: context.identity,
      contextIdentity: context.identity,
      contextGeneration: context.generation,
      contextState: context.state,
      contextRequired: context.required,
      trigger: String(trigger || "host-resume"),
      explicit: Boolean(explicit),
      cancelled: false,
      promise: null,
      physicalPromise: null,
      resolveLogicalCancel: null
    };
  }

  resumeActiveHandle({
    handle = this._handle,
    trigger = "host-resume",
    explicit = false,
    gesture = false,
    unlock = null,
    unlockPromise = null
  } = {}) {
    if (this.disposed || !handle || handle !== this._handle || !handle.element || !this.isHandleAlive(handle)) {
      return Promise.resolve(false);
    }
    // Apply the same authority gate before the already-playing fast path and
    // before joining an operation. A live element does not override terminal,
    // bypass, run, demand, or effective-policy prohibitions.
    if (!this.evaluatePlaybackAuthority({
      purpose: "resume",
      source: trigger,
      demandId: this.playbackDemand?.id ?? null,
      explicit: Boolean(explicit)
    })) return Promise.resolve(false);
    const element = handle.element;
    if (this.gestureWaitOwnerIsCurrent()
      && !gesture
      && !explicit
      && this.gestureWaitOwner.handle === handle) {
      const waitingOwner = this.gestureWaitOwner;
      this.playing = false;
      this.publishResumeOutcome("WAITING_FOR_USER", {
        ...waitingOwner,
        handleGeneration: waitingOwner.handleGeneration,
        context: waitingOwner.context,
        contextIdentity: waitingOwner.context,
        contextGeneration: waitingOwner.contextGeneration,
        contextRequired: this.audioContextSnapshot().required,
        trigger
      }, { reason: waitingOwner.reason, error: waitingOwner.errorCode ? { name: waitingOwner.errorCode } : null });
      return Promise.resolve(false);
    }
    const contextSnapshot = this.audioContextSnapshot();
    const sameOperation = this.resumeOperation && !this.resumeOperation.cancelled
      && this.resumeOperation.handle === handle
      && this.resumeOperation.handleGeneration === this.activeHandleGeneration
      && this.resumeOperation.pauseRevision === this.pauseRevision
      && this.resumeOperation.selectionRevision === this.userSelectionRevision
      && this.resumeOperation.lifecycleEpoch === this.lifecycleEpoch
      && this.resumeOperation.runEpoch === (this.hostFacts?.runEpoch ?? null)
      && this.resumeOperation.floorId === (this.hostFacts?.committedFloorId ?? null)
      && this.resumeOperation.transitionId === (this.hostFacts?.transitionId ?? null)
      && this.resumeOperation.demandId === (this.playbackDemand?.id ?? null)
      && this.resumeOperation.generation === this.playGeneration
      && this.resumeOperation.contextIdentity === contextSnapshot.identity
      && this.resumeOperation.contextGeneration === contextSnapshot.generation
      && this.resumeOperation.contextRequired === contextSnapshot.required
      && this.resumeOperation.physicalValidity === this.mediaStartValidityEpoch(handle)
      && this.mediaOutputAuthorities.get(handle)?.state === "acquired"
      && this.mediaOutputAuthorities.get(handle)?.sequence === this.resumeOperation.mediaOutputAuthoritySequence
      && Boolean(this.mediaStartReceipt(handle) || [...(this.mediaStartOperations.get(handle) || [])].some(attempt =>
        attempt.status === "pending" && attempt.joinable !== false
        && attempt.physicalValidity === this.resumeOperation.physicalValidity));
    if (sameOperation) return this.resumeOperation.promise;
    if (this.resumeOperation) {
      this.cancelResumeOperation({ pause: false, reason: "resume-demand-reconciled" });
    }
    if (this.mediaPauseRequired) {
      this.playing = false;
      if (!this.gestureWaitOwnerIsCurrent()) this.setMediaPauseObservation(this.userPaused ? "user-policy" : "scene-policy", handle);
      this.publishResumeOutcome("PAUSED", null, { reason: "pause-policy" });
      return Promise.resolve(false);
    }
    const releasedCapacityWait = this.mediaStartCapacityWait;
    const capacityWaitIsCurrent = Boolean(releasedCapacityWait?.capacityReleased
      && releasedCapacityWait.handle === handle
      && releasedCapacityWait.handleGeneration === this.activeHandleGeneration
      && releasedCapacityWait.lifecycleEpoch === this.lifecycleEpoch
      && releasedCapacityWait.demandId === (this.playbackDemand?.id ?? null)
      && releasedCapacityWait.selectionRevision === this.userSelectionRevision);
    if (capacityWaitIsCurrent && !gesture && !explicit) {
      this.reconcileCurrentRecovery("resume-preflight");
      return Promise.resolve(false);
    }
    if (capacityWaitIsCurrent && (gesture || explicit)) this.mediaStartCapacityWait = null;
    const currentOutput = this.mediaOutputAuthorities.get(handle);
    const receipt = this.mediaStartReceipt(handle);
    if (receipt && !element?.paused && contextSnapshot.ready
      && currentOutput?.state === "acquired") {
      this.playing = true;
      this.policyPausedHandle = null;
      this.mediaPauseObservation = null;
      this.clearGestureWaitOwner();
      const owner = this.currentResumeOwner(handle, trigger, explicit);
      this.acquireMediaOutputAuthority(handle, { owner, trigger, demandId: this.playbackDemand?.id ?? null });
      this.publishResumeOutcome("COMMITTED", owner, { reason: trigger });
      this.publishReadModel("transport", "activeAudio");
      return Promise.resolve(true);
    }
    const hasCompatiblePendingLeg = [...(this.mediaStartOperations.get(handle) || [])].some(attempt =>
      attempt.status === "pending" && attempt.joinable !== false
      && attempt.handleGeneration === this.activeHandleGeneration
      && attempt.contextIdentity === contextSnapshot.identity
      && attempt.contextGeneration === contextSnapshot.generation
      && attempt.physicalValidity === this.mediaStartValidityEpoch(handle));
    if (this.mediaStartReservationCount >= this.mediaStartBudget && !hasCompatiblePendingLeg) {
      const waitOwner = this.currentResumeOwner(handle, trigger, explicit);
      this.mediaStartCapacityWait = { ...waitOwner, reason: "media-start-capacity", capacityReleased: false };
      this.playing = false;
      this.publishResumeOutcome("WAITING_FOR_RESOURCE", this.mediaStartCapacityWait, { reason: "media-start-capacity" });
      return Promise.resolve(false);
    }
    if (this.mediaStartCapacityWait && (this.mediaStartCapacityWait.handle !== handle
      || this.mediaStartCapacityWait.demandId !== (this.playbackDemand?.id ?? null))) this.mediaStartCapacityWait = null;
    const owner = this.currentResumeOwner(handle, trigger, explicit);
    this.mediaStartCapacityWait = null;
    owner.gesture = Boolean(gesture);
    if (!this.evaluatePlaybackAuthority({
      purpose: "resume",
      source: owner.trigger,
      owner,
      demandId: owner.demandId,
      explicit: owner.explicit
    })) return Promise.resolve(false);
    this.acquireMediaOutputAuthority(handle, { owner, trigger: owner.trigger, demandId: owner.demandId });
    this.resumeOperation = owner;
    owner.physicalValidity = this.mediaStartValidityEpoch(handle);
    owner.promise = new Promise(resolve => { owner.resolveLogicalResult = resolve; });
    owner.resolveLogicalCancel = () => owner.resolveLogicalResult?.(false);
    this.playing = false;
    this.publishResumeOutcome("RESUMING", owner, { reason: owner.trigger });

    // A trusted activation must start context.resume() and media.play() in the
    // same call stack. Join a still-needed play() receipt across logical owner
    // changes; activation remains bound to this current context owner.
    let activation = null;
    let activationRequired = Boolean(contextSnapshot.required && !contextSnapshot.ready);
    if (unlockPromise != null) {
      activation = unlockPromise;
      activationRequired = Boolean(contextSnapshot.required && !contextSnapshot.ready);
    } else if (gesture && typeof unlock === "function") {
      try { activation = unlock(); }
      catch (error) { activation = Promise.reject(error); }
      activationRequired = Boolean(contextSnapshot.required && !contextSnapshot.ready);
    } else if (!contextSnapshot.required || contextSnapshot.ready) {
      activation = Promise.resolve({ ok: true, value: true, skipped: true });
      activationRequired = false;
    } else if (gesture) {
      try {
        activation = this.backend.unlock?.();
      } catch (error) {
        activation = Promise.reject(error);
      }
    }
    // unlock() may synchronously construct the AudioContext. Bind this owner
    // after the call, but before awaiting its promise.
    const activationContext = this.audioContextSnapshot();
    owner.context = activationContext.identity;
    owner.contextIdentity = activationContext.identity;
    owner.contextGeneration = activationContext.generation;
    owner.contextState = activationContext.state;
    owner.contextRequired = activationContext.required;
    const canStartMedia = !activationContext.required || activationContext.ready || Boolean(gesture);
    const mediaLeg = canStartMedia
      ? this.mediaStartLeg(handle, activationContext)
      : { handleGeneration: owner.handleGeneration, status: "pending", promise: Promise.resolve({ ok: false, waiting: true }) };
    if (mediaLeg.status === "waiting" && mediaLeg.reason === "media-start-capacity") {
      owner.cancelled = true;
      if (this.resumeOperation === owner) this.resumeOperation = null;
      this.revokeMediaOutputAuthority(handle, "media-start-capacity");
      this.mediaStartCapacityWait = { ...owner, reason: "media-start-capacity", capacityReleased: false };
      this.playing = false;
      this.publishResumeOutcome("WAITING_FOR_RESOURCE", this.mediaStartCapacityWait, { reason: "media-start-capacity" });
      return Promise.resolve(false);
    }
    owner.physicalValidity = mediaLeg.physicalValidity ?? this.mediaStartValidityEpoch(handle);
    owner.physicalLeg = mediaLeg;
    if (activation == null) activation = Promise.resolve({ ok: false, waiting: true });
    const activationResult = Promise.resolve(activation).then(
      value => ({ ok: true, value }),
      error => ({ ok: false, error })
    );
    owner.physicalPromise = Promise.all([activationResult, mediaLeg.promise]).then(([activationOutcome, mediaOutcome]) => {
      const logicalCurrent = this.resumeLogicalOwnerIsCurrent(owner);
      if (!logicalCurrent) return this.cleanupStaleResumeOutput(owner);
      if (owner.physicalValidity !== this.mediaStartValidityEpoch(handle)) return false;
      const liveContext = this.audioContextSnapshot();
      const contextMatches = owner.contextIdentity === liveContext.identity
        && owner.contextGeneration === liveContext.generation
        && owner.contextRequired === liveContext.required;
      const error = !mediaOutcome.ok ? mediaOutcome.error
        : activationRequired && !activationOutcome.ok ? activationOutcome.error : null;
      const activationDenied = activationRequired && (!activationOutcome.ok || activationOutcome.value === false);
      const contextReady = liveContext.ready && contextMatches;
      const mediaReady = Boolean(this.mediaStartReceipt(handle) && element?.paused === false);
      let status = null;
      let reason = null;
      let outcomeError = error;
      if (!contextMatches) {
        status = "INTERRUPTED";
        reason = "audio-context-owner-changed";
        outcomeError = Object.assign(new Error(t("music-runtime.audio-context-owner-changed")), { code: "AUDIO_CONTEXT_OWNER_CHANGED" });
      } else if (activationDenied || error?.name === "NotAllowedError"
        || (liveContext.required && !liveContext.ready
          && ["suspended", "interrupted", "unknown"].includes(liveContext.state))) {
        status = "WAITING_FOR_USER";
        reason = activationDenied ? "context-activation-required" : "user-gesture-required";
      } else if (error?.name === "AbortError") {
        status = "INTERRUPTED";
        reason = "resume-aborted";
      } else if (error) {
        status = "FAILED";
        reason = "media-resume-failed";
      } else if (!mediaReady) {
        status = element?.paused ? "FAILED" : "RESUMING";
        reason = element?.paused ? "media-start-unconfirmed" : "media-start-pending";
        outcomeError ||= element?.paused
          ? Object.assign(new Error(t("music-runtime.media-still-paused")), { code: "MEDIA_STILL_PAUSED" })
          : null;
      } else if (!contextReady) {
        status = "WAITING_FOR_USER";
        reason = "audio-context-not-running";
      }
      if (status) {
        this.revokeMediaOutputAuthority(handle, status === "WAITING_FOR_USER" ? "waiting-for-user" : "resume-failed");
        this.pausePhysicalHandle(handle, { reason: "resume-failed" });
        this.playing = false;
        if (status === "WAITING_FOR_USER") {
          const waitOwner = { ...owner, context: liveContext.identity, contextIdentity: liveContext.identity,
            contextGeneration: liveContext.generation, contextRequired: liveContext.required };
          this.recordGestureWait(waitOwner, { reason, error: outcomeError });
        }
        this.publishResumeOutcome(status, owner, { reason, error: outcomeError });
        this.onPlaybackStateChange?.("interrupted", {
          owner: handle,
          cause: reason,
          resumeStatus: status,
          pauseObservation: this.publicMediaPauseObservation(),
          error: outcomeError || null
        });
        return false;
      }
      this.policyPausedHandle = null;
      this.mediaPauseObservation = null;
      this.clearGestureWaitOwner();
      this.playing = true;
      this.publishResumeOutcome("COMMITTED", owner, { reason: owner.trigger });
      this.onPlaybackStateChange?.("playing", {
        owner: handle,
        cause: owner.trigger === "policy-resume" ? "policy-resume" : "external-media-resume",
        pauseObservation: null
      });
      return true;
    }).catch(error => {
      if (!this.resumeLogicalOwnerIsCurrent(owner)) return this.cleanupStaleResumeOutput(owner);
      if (owner.physicalValidity !== this.mediaStartValidityEpoch(handle)) return false;
      this.revokeMediaOutputAuthority(handle, "resume-failed");
      this.pausePhysicalHandle(handle, { reason: "resume-failed" });
      this.playing = false;
      const status = error?.name === "NotAllowedError" ? "WAITING_FOR_USER" : error?.name === "AbortError" ? "INTERRUPTED" : "FAILED";
      if (status === "WAITING_FOR_USER") this.recordGestureWait(owner, { reason: "user-gesture-required", error });
      this.publishResumeOutcome(status, owner, { reason: "media-resume-failed", error });
      this.onPlaybackStateChange?.("interrupted", {
        owner: handle,
        cause: "external-media-pause",
        resumeStatus: status,
        pauseObservation: this.publicMediaPauseObservation(),
        error
      });
      return false;
    }).finally(() => {
      if (this.resumeOperation === owner) this.resumeOperation = null;
    });
    Promise.resolve(owner.physicalPromise).then(owner.resolveLogicalResult);
    return owner.promise;
  }

  resumeExistingHandleForExplicitAction(handle, trigger, { unlock = null, unlockPromise = null, demandId = this.playbackDemand?.id ?? null } = {}) {
    const selectionRevision = this.userSelectionRevision;
    // Start unlock and media.play synchronously from the caller's user-event
    // stack. In particular, callers must not await pending cleanup or storage
    // before reaching this call.
    const resume = this.resumeActiveHandle({
      handle,
      trigger,
      explicit: true,
      gesture: true,
      unlock,
      unlockPromise
    });
    return Promise.resolve(resume).then(result => {
      if (this.playbackDemand?.id !== demandId || this.userSelectionRevision !== selectionRevision) return result;
      const status = this.resumeOutcome?.status;
      const hostOutcome = status === "COMMITTED" ? "COMMITTED"
        : status === "WAITING_FOR_RESOURCE" || status === "WAITING_FOR_USER" || status === "RESUMING" ? "WAITING"
          : status === "PAUSED" ? "PREPARED"
            : status === "FAILED" ? "FAILED"
              : status === "INTERRUPTED" || status === "CANCELLED" ? "CANCELLED"
                : this.hostOutcomeForResult(result);
      this.lastHostOutcome = hostOutcome;
      this.publishReadModel("transport");
      return result;
    });
  }

  reconcileMediaPause() {
    const handle = this.handle;
    const element = handle?.element;
    if (!handle || !element || !this.isHandleAlive(handle)) return false;
    if (this.mediaPauseRequired) {
      this.invalidatePhysicalStart(handle, this.userPaused ? "user-policy" : "scene-policy");
      this.revokeMediaOutputAuthority(handle, this.userPaused ? "user-policy" : "scene-policy");
      if (!this.hasIndependentResumeBlocker(handle)) this.policyPausedHandle = handle;
      this.pausePhysicalHandle(handle, { reason: this.userPaused ? "user-policy" : "scene-policy" });
      this.playing = false;
      if (!this.hasIndependentResumeBlocker(handle)) {
        this.setMediaPauseObservation(this.userPaused ? "user-policy" : "scene-policy", handle);
        this.resumeOutcome = null;
      } else if (this.gestureWaitOwnerIsCurrent()) {
        this.publishResumeOutcome("WAITING_FOR_USER", {
          ...this.gestureWaitOwner,
          context: this.gestureWaitOwner.context,
          contextIdentity: this.gestureWaitOwner.context,
          contextRequired: this.audioContextSnapshot().required,
          trigger: "policy-blocked"
        }, { reason: this.gestureWaitOwner.reason, error: this.gestureWaitOwner.errorCode ? { name: this.gestureWaitOwner.errorCode } : null });
      }
      this.syncHostFacts();
      this.publishReadModel("transport", "activeAudio");
      return true;
    }
    if (this.mediaStartCapacityWait?.handle === handle && !this.mediaPauseRequired) {
      this.policyPausedHandle = null;
      this.reconcileCurrentRecovery("policy-release");
      return false;
    }
    if (this.hasIndependentResumeBlocker(handle)) {
      this.policyPausedHandle = null;
      this.playing = false;
      if (this.gestureWaitOwnerIsCurrent()) {
        this.publishResumeOutcome("WAITING_FOR_USER", {
          ...this.gestureWaitOwner,
          context: this.gestureWaitOwner.context,
          contextIdentity: this.gestureWaitOwner.context,
          contextRequired: this.audioContextSnapshot().required,
          trigger: "policy-release"
        }, { reason: this.gestureWaitOwner.reason, error: this.gestureWaitOwner.errorCode ? { name: this.gestureWaitOwner.errorCode } : null });
      }
      return false;
    }
    if (this.policyPausedHandle !== handle || !element.paused) return false;
    this.resumeActiveHandle({ handle, trigger: "policy-resume" }).catch(() => {});
    return true;
  }

  setUserPaused(paused, { reconcile = true } = {}) {
    if (this.disposed) return false;
    const next = Boolean(paused);
    if (this.userPaused === next) return false;
    this.userPaused = next;
    this.pauseRevision += 1;
    this.carryResumeBlockersAcrossPolicyRevision();
    if (next && !this.resumeOperation) this.revokeMediaOutputAuthority(this._handle, "user-policy");
    this.syncHostFacts();
    if (next && this.resumeOperation) {
      this.cancelResumeOperation({ pause: true, reason: "pause-revision-changed" });
    }
    this.applyAudioSettings();
    if (reconcile) this.reconcileMediaPause();
    this.onPlaybackStateChange?.(this.handle?.element?.paused ? "paused" : this.playing ? "playing" : "unknown", {
      owner: this.handle,
      cause: "user-pause-policy",
      pauseObservation: this.publicMediaPauseObservation()
    });
    this.publishReadModel("transport", "activeAudio");
    this.onHostAudioPolicyChange?.();
    return true;
  }

  onAudioContextStateChange(state = null) {
    if (this.disposed) return false;
    const context = this.audioContextSnapshot();
    const handle = this.handle;
    if (!handle || !this.isHandleAlive(handle)) {
      this.syncHostFacts({ contextState: state || context.state });
      this.publishReadModel("activeAudio");
      return false;
    }
    const operation = this.resumeOperation;
    const capacityWait = this.mediaStartCapacityWait;
    const recoveryContextChanged = capacityWait && (capacityWait.contextIdentity !== context.identity
      || capacityWait.contextGeneration !== context.generation
      || capacityWait.contextRequired !== context.required);
    if (recoveryContextChanged) {
      // Context replacement invalidates physical proof but not the logical demand
      // or its budget reservation. Old settle handlers are attempt-scoped.
      this.invalidatePhysicalStart(handle, "audio-context-owner-changed");
      this.mediaStartReceipts.delete(handle);
      this.revokeMediaOutputAuthority(handle, "audio-context-owner-changed");
      if (this.resumeOperation) this.cancelResumeOperation({ pause: false, reason: "audio-context-owner-changed" });
      this.playing = false;
      this.reconcileCurrentRecovery("audio-context-statechange");
      this.syncHostFacts({ contextState: state || context.state });
      this.publishReadModel("transport", "activeAudio");
      return true;
    }
    const ownerContextChanged = operation && (operation.contextIdentity !== context.identity
      || operation.contextGeneration !== context.generation
      || operation.contextRequired !== context.required);
    if (ownerContextChanged) {
      this.cancelResumeOperation({ pause: false, reason: "audio-context-owner-changed" });
      const owner = this.currentResumeOwner(handle, "audio-context-statechange", Boolean(this.playbackDemand?.explicit));
      const reason = context.ready ? "audio-context-owner-changed" : `audio-context-${context.state}`;
      this.recordGestureWait(owner, { reason });
      this.playing = false;
      this.publishResumeOutcome("WAITING_FOR_USER", owner, { reason });
      this.onPlaybackStateChange?.("interrupted", {
        owner: handle,
        cause: "audio-context-owner-changed",
        resumeStatus: "WAITING_FOR_USER",
        pauseObservation: this.publicMediaPauseObservation()
      });
      this.publishReadModel("transport", "activeAudio");
      return true;
    }
    if (context.required && this.playing && !this.physicalReadinessSnapshot(handle).ready) {
      this.playing = false;
      const owner = this.currentResumeOwner(handle, "audio-context-interrupted", Boolean(this.playbackDemand?.explicit));
      const reason = context.ready ? "audio-context-owner-changed" : `audio-context-${context.state}`;
      this.recordGestureWait(owner, { reason });
      this.publishResumeOutcome("WAITING_FOR_USER", owner, { reason });
      this.onPlaybackStateChange?.("interrupted", {
        owner: handle,
        cause: "audio-context-interrupted",
        resumeStatus: "WAITING_FOR_USER",
        pauseObservation: this.publicMediaPauseObservation()
      });
      this.publishReadModel("transport", "activeAudio");
      return true;
    }
    const receipt = this.mediaStartReceipt(handle);
    const output = this.mediaOutputAuthorities.get(handle);
    if (!operation && context.ready && receipt && handle.element?.paused === false
      && output?.state === "acquired" && !this.mediaPauseRequired
      && this.playbackDemand && this.gestureWaitOwnerIsCurrent()) {
      this.playing = true;
      this.clearGestureWaitOwner();
      this.mediaPauseObservation = null;
      const owner = this.currentResumeOwner(handle, "audio-context-ready", Boolean(this.playbackDemand.explicit));
      this.publishResumeOutcome("COMMITTED", owner, { reason: "audio-context-ready" });
      this.onPlaybackStateChange?.("playing", { owner: handle, cause: "audio-context-ready" });
      this.publishReadModel("transport", "activeAudio");
      return true;
    }
    this.syncHostFacts({ contextState: state || context.state });
    this.publishReadModel("activeAudio");
    return false;
  }

  setHostDuckFactor(factor) {
    if (this.disposed) return false;
    const next = Math.max(0, Math.min(1, Number.isFinite(Number(factor)) ? Number(factor) : 1));
    if (Math.abs(next - this.hostDuckFactor) < 1e-9) return false;
    this.hostDuckFactor = next;
    this.applyAudioSettings();
    this.onHostAudioPolicyChange?.();
    return true;
  }

  setHandoffGain(factor) {
    if (this.disposed) return false;
    const next = Math.max(0, Math.min(1, Number.isFinite(Number(factor)) ? Number(factor) : 1));
    if (Math.abs(next - this.handoffGain) < 1e-9) return false;
    this.handoffGain = next;
    this.applyAudioSettings();
    return true;
  }

  adoptCommittedFloorKey(floorKey) {
    if (this.disposed) return false;
    const key = String(floorKey || "");
    if (!key) return false;
    this.lastFloorKey = key;
    return true;
  }

  async onExternalMediaPause(handle = this.handle) {
    if (this.disposed || !handle || handle !== this._handle || !this.isHandleAlive(handle)) return false;
    const expected = Math.max(0, Number(handle.expectedPauseEvents) || 0);
    if (expected) {
      handle.expectedPauseEvents = expected - 1;
      return false;
    }
    if (!handle.element?.paused) return false;
    this.invalidatePhysicalStart(handle, "external-interruption");
    // The public logical result must settle now; the physical play promise and
    // its admission reservation remain tracked until their own settlement.
    if (this.resumeOperation?.handle === handle) {
      this.cancelResumeOperation({ pause: false, reason: "external-media-pause" });
    }
    if (this.mediaPauseRequired) {
      this.setMediaPauseObservation(this.userPaused ? "user-policy" : "scene-policy", handle);
      this.playing = false;
      this.publishReadModel("transport", "activeAudio");
      return false;
    }
    this.playing = false;
    this.revokeMediaOutputAuthority(handle, "external-interruption");
    this.policyPausedHandle = null;
    this.setMediaPauseObservation("external-interruption", handle);
    this.publishResumeOutcome("INTERRUPTED", null, { reason: "external-media-pause" });
    this.onPlaybackStateChange?.("interrupted", {
      owner: handle,
      cause: "external-media-pause",
      pauseObservation: this.publicMediaPauseObservation()
    });
    return true;
  }

  cancelResumeOperation({ pause = false, reason = "resume-cancelled" } = {}) {
    const owner = this.resumeOperation;
    if (!owner) return false;
    owner.cancelled = true;
    this.resumeOperation = null;
    this.resumeSequence += 1;
    owner.resolveLogicalCancel?.(false);
    if (pause) {
      this.invalidatePhysicalStart(owner.handle, reason);
      this.revokeMediaOutputAuthority(owner.handle, reason);
    }
    if (pause && this._handle === owner.handle && owner.handle.element?.paused === false) {
      this.pausePhysicalHandle(owner.handle, { reason });
      this.playing = false;
    }
    if (reason !== "external-media-pause") this.publishResumeOutcome("CANCELLED", owner, { reason });
    return true;
  }

  retryWaitingForUserFromGesture({ unlock = null, unlockPromise = null } = {}) {
    const handle = this._handle;
    const waiting = this.gestureWaitOwner;
    if (this.disposed || !handle || !waiting || !this.gestureWaitOwnerIsCurrent(waiting)
      || this.mediaPauseRequired) return Promise.resolve(false);
    return this.resumeExistingHandleForExplicitAction(handle, "gesture", {
      unlock,
      unlockPromise,
      demandId: this.playbackDemand?.id ?? null
    });
  }

  stopAll({ reason = "stop-all" } = {}) {
    if (this.disposed) return Promise.resolve(false);
    // Invalidate playback before either cancellation or backend cleanup can
    // yield. Late source/backend results then fail their pending-owner check.
    this.stopLatch = true;
    this.revokeMediaOutputAuthority(this._handle, reason);
    this.playbackDemand = null;
    this.clearGestureWaitOwner();
    this.playbackDemandSequence += 1;
    this.syncHostFacts();
    this.clearRecoveryTimer();
    this.playGeneration += 1;
    this.operationEpoch += 1;
    this.cancelResumeOperation({ pause: true });
    for (const reservation of this.floorNavigationReservations.values()) {
      this.cancelFloorNavigationPrefetch(reservation, reason);
    }
    const cancelPending = this.cancelPendingPlayback({ reason });
    this.preemptRetiringPlayback(reason);
    for (const entry of this.playbackDrainOwners.values()) this.requestPlaybackDrainStop(entry, { immediate: true, reason });
    // Start active teardown before returning, but don't join a detached physical
    // cleanup promise here. A quarantined platform owner remains tracked and
    // keeps admission bounded while StopAll's logical fence settles promptly.
    this.stopActive(this._handle, { preserveGeneration: true, reason }).catch(() => {});
    return cancelPending.then(() => !this.disposed);
  }

  stopActive(owner = this._handle, options = {}) {
    if (owner ? this._handle !== owner : (!this.currentUrl && this.activeTrackId == null)) return Promise.resolve(false);
    return this.stopCurrent({ ...options, owner });
  }

  // A committed handle is stable playback. Only a pending request, explicit
  // foreground admission, or cleanup owner blocks background work.
  isPlaybackBusy() {
    return Boolean(
      this.pendingPlayback
      || this.foregroundPlaybackRequested
      || this.foregroundCleanupInProgress
      || this.foregroundCleanupOwners.size
    );
  }

  isCurrentOnlyAnalysisRequest(request) {
    const ids = request?.trackIds;
    const currentId = this.settings.currentTrackId == null ? null : String(this.settings.currentTrackId);
    return Boolean(currentId && Array.isArray(ids) && ids.length === 1 && String(ids[0]) === currentId);
  }

  isStablePlaybackForTrack(trackId) {
    return Boolean(
      this.handle
      && this.activeTrackId != null
      && String(this.activeTrackId) === String(trackId)
      && !this.pendingPlayback
      && !this.foregroundPlaybackRequested
      && !this.foregroundCleanupInProgress
      && !this.foregroundCleanupOwners.size
      && !this.disposed
    );
  }

  releaseStablePlaybackAdmission() {
    if (this.pendingPlayback || this.foregroundCleanupInProgress || this.foregroundCleanupOwners.size) return false;
    if (!this.foregroundPlaybackRequested) return false;
    this.foregroundPlaybackRequested = false;
    this.setForegroundPlaybackAdmission(false);
    return true;
  }

  notifyPlaybackIdle() {
    this.releaseForegroundAfterCleanupIfIdle();
    if (this.playbackPriorityActive() || this.analysisCleanupOwners.size) return;
    this.setForegroundPlaybackAdmission(false);
    try { this.onPlaybackIdle?.(); } catch { /* idle callbacks never affect playback */ }
    if (!this.analysisWorkerPromise && !this.analysisStartTimer && !this.disposed) this.resumeAnalysisRequests();
  }

  cancelBackgroundWorkForPlayback() {
    const resumeAutomaticAnalysis = Boolean(this.analysisAutomatic || this.analysisStartTimer || this.analysisIdleRequested);
    if (!this.manualAnalysisRequest && this.analysisQueueKind === "manual") {
      this.manualAnalysisRequest = {
        ...this.analysisQueueRequest,
        candidateIds: [...new Set([this.analysisActiveWork?.id, ...this.analysisQueue].filter(Boolean))],
        recordedCompleted: this.analysisCompleted,
        recordedErrors: this.analysisErrors,
        excluded: this.analysisExcluded
      };
    }
    const preserveManualAnalysis = Boolean(this.manualAnalysisRequest);
    const preserveNormalizationAnalysis = Boolean(
      this.normalizationAnalysisRequest || this.analysisQueueKind === "normalization"
    );
    if (!this.normalizationAnalysisRequest && this.analysisQueueKind === "normalization") {
      this.normalizationAnalysisRequest = this.analysisQueueRequest;
    }
    const hadWork = Boolean(
      resumeAutomaticAnalysis
      || preserveManualAnalysis
      || preserveNormalizationAnalysis
      || this.analysisWorkerPromise
      || this.analysisController
      || this.analysisQueue.length
      || this.durationProbeTasks.size
    );
    this.analysisIdleRequested = resumeAutomaticAnalysis;
    clearTimeout(this.analysisStartTimer);
    this.analysisStartTimer = null;
    this.analysisStartToken += 1;
    for (const task of this.durationProbeTasks.values()) task.controller.abort();
    this.durationProbeTasks.clear();
    if (this.analysisWorkerPromise || this.analysisController || this.analysisQueue.length) {
      this.cancelAnalysis({
        preserveIdleRequest: resumeAutomaticAnalysis,
        preserveManualRequest: preserveManualAnalysis,
        preserveNormalizationRequest: preserveNormalizationAnalysis
      });
    }
    return hadWork;
  }

  cancelAutomaticAnalysisForPlayback() {
    return this.cancelBackgroundWorkForPlayback();
  }

  playbackPriorityActive() {
    return this.foregroundPlaybackRequested || this.isPlaybackBusy() || this.foregroundCleanupOwners.size > 0;
  }

  // Stable current-track analysis may share playback, while general
  // background file I/O must still wait for the active handle to finish.
  backgroundPlaybackPriorityActive() {
    return Boolean(this.playbackPriorityActive() || this.handle);
  }

  setForegroundPlaybackAdmission(active) {
    this.ioArbiter.setForeground(Boolean(active));
  }

  withBackgroundIo(trackId, priority, task, signal = null) {
    return this.ioArbiter.withLease(priority, trackId, task, signal);
  }

  withForegroundIo(trackId, task, signal = null) {
    return this.ioArbiter.withLease("playback", trackId, task, signal);
  }

  startForegroundPlaybackAttempt(pending) {
    const admissionController = new AbortController();
    pending.controller = admissionController;
    const operation = this.withForegroundIo(
      pending.trackId,
      leaseSignal => this.runPlaybackAttempt(pending, leaseSignal),
      admissionController.signal
    );
    return pending.trackWork(operation);
  }

  backgroundIoSnapshot() {
    return this.ioArbiter.snapshot();
  }

  trackAnalysisState(track) {
    if (!track) return "UNKNOWN";
    const transient = this.analysisStates.get(String(track.id));
    if (transient) return transient;
    if (isLoudnessAnalysisFresh(track, track.loudnessAnalysis)) return "DONE";
    const analysis = track.loudnessAnalysis;
    if (analysis && !isLoudnessAnalysisAlgorithmCurrent(analysis)) return "UNKNOWN";
    if (analysis?.status === "ERROR") {
      const currentIdentity = loudnessSourceIdentityFor(track);
      const errorIdentity = normalizeLoudnessSourceIdentity(analysis.sourceIdentity || analysis);
      const sameAlgorithm = isLoudnessAnalysisAlgorithmCurrent(analysis);
      // Terminal ERROR is a cache entry only for the source and algorithm
      // that produced it. A replacement source must become missing/stale so
      // ANALYZE MISSING can reconsider it, while the same identity remains
      // protected from automatic terminal retries.
      if (!sameAlgorithm || !loudnessSourceIdentitiesEqual(currentIdentity, errorIdentity)) return "STALE";
      return "ERROR";
    }
    return track.loudnessAnalysis ? "STALE" : "UNKNOWN";
  }

  trackNormalizationGain(track, lease = this.activeSourceLease) {
    if (!this.settings.normalization?.enabled
      || !analysisMatchesSourceLease(track, track?.loudnessAnalysis, lease, LOUDNESS_ANALYSIS_ALGORITHM)) return 0;
    return computeTrackNormalizationGainDb(track.loudnessAnalysis, this.settings.normalization);
  }

  captureNormalizationTarget(track, lease = this.activeSourceLease) {
    if (!track || !this.handle || this.activeTrackId !== track.id) return null;
    return {
      trackId: String(track.id),
      sourceIdentity: lease?.verifiedIdentity || null,
      sourceRevision: lease?.sourceRevision ?? null,
      cacheEpoch: lease?.cacheEpoch ?? null,
      lease,
      playbackGeneration: this.playGeneration,
      handle: this.handle
    };
  }

  rebaseNormalizationTargetIdentity(target, track) {
    if (!target || target.sourceIdentity) return target;
    const sourceIdentity = loudnessSourceIdentityFor(track);
    return sourceIdentity ? { ...target, sourceIdentity } : target;
  }

  applyNormalizationGainToHandle(handle, gainDb, lease = this.activeSourceLease, playbackGeneration = this.playGeneration) {
    const gain = Number.isFinite(Number(gainDb)) ? Number(gainDb) : 0;
    if (!handle || !lease) return false;
    if (gain !== 0 && !sourceLeaseIsVerified(lease)) return false;
    try {
      const result = this.derivedAudioReconciler.reconcile({
        requestedGainDb: gain,
        handle,
        lease,
        playbackGeneration
      });
      this.desiredNormalizationGainDb = gain;
      if (!result.acknowledged) return false;
      this.trackNormalizationGainDb = result.appliedGainDb;
      handle.trackNormalizationGainDb = result.appliedGainDb;
      return true;
    } catch {
      // A failed backend write leaves appliedGain unchanged until a later ack.
      return false;
    }
  }

  normalizationAckMatches(ack, handle, gainDb, lease, playbackGeneration) {
    return Boolean(ack?.accepted === true
      && ack.handle === handle
      && ack.openOwner === lease?.openOwner
      && String(ack.trackId) === String(lease?.trackId)
      && Number(ack.sourceRevision) === Number(lease?.sourceRevision)
      && Number(ack.cacheEpoch) === Number(lease?.cacheEpoch)
      && ack.playbackGeneration === playbackGeneration
      && Number(ack.gainDb) === Number(gainDb));
  }

  applyLiveNormalizationGain(track, analysis, target = null) {
    if (!track || !analysis || !this.settings.normalization?.enabled) return false;
    const liveTarget = target || this.captureNormalizationTarget(track);
    if (!liveTarget || liveTarget.trackId !== String(track.id)
      || liveTarget.playbackGeneration !== this.playGeneration
      || liveTarget.handle !== this.handle
      || this.activeTrackId !== track.id
      || this.pendingPlayback
      || !liveTarget.lease
      || !analysisMatchesSourceLease(track, analysis, liveTarget.lease, LOUDNESS_ANALYSIS_ALGORITHM)) return false;
    return this.applyNormalizationGainToHandle(
      liveTarget.handle,
      computeTrackNormalizationGainDb(analysis, this.settings.normalization),
      liveTarget.lease,
      liveTarget.playbackGeneration
    );
  }

  async applyNormalizationToggle(previousEnabled, enabled, settingsChanged = false) {
    if (this.disposed) return false;
    if (previousEnabled === enabled && !settingsChanged) return;
    const current = this.handle && this.activeTrackId != null
      ? this.tracks.find(track => String(track.id) === String(this.activeTrackId)) || this.currentTrack()
      : this.currentTrack();
    if (!enabled) {
      if (!previousEnabled) return;
      this.normalizationAnalysisTrackIds.clear();
      const cancelledNormalizationDemand = this.cancelQueuedNormalizationAnalysis();
      if (this.handle) this.applyNormalizationGainToHandle(this.handle, 0);
      else this.trackNormalizationGainDb = 0;
      if (!cancelledNormalizationDemand) this.notifyAnalysis();
      return;
    }
    if (!current) return;
    if (this.handle && String(this.activeTrackId) === String(current.id)) {
      await this.refreshActiveSourceLease();
    }
    if (!this.handle || String(this.activeTrackId) !== String(current.id)) return;
    const activeCurrent = this.handle && this.activeTrackId != null
      ? this.tracks.find(track => String(track.id) === String(this.activeTrackId))
      : null;
    if (!activeCurrent) return;
    if (analysisMatchesSourceLease(activeCurrent, activeCurrent?.loudnessAnalysis, this.activeSourceLease, LOUDNESS_ANALYSIS_ALGORITHM)) {
      this.applyLiveNormalizationGain(activeCurrent, activeCurrent.loudnessAnalysis);
      return;
    }
    // An ON/settings reconcile must not leave an earlier boost applied when
    // the active source or its cached analysis is no longer current.
    this.applyNormalizationGainToHandle(this.handle, 0, this.activeSourceLease, this.playGeneration);
    this.normalizationAnalysisTrackIds.add(String(activeCurrent.id));
    this.startAnalysis({
      trackIds: [activeCurrent.id],
      missingOnly: false,
      force: false,
      currentFirst: true,
      automatic: false,
      requestKind: "normalization"
    });
  }

  async refreshActiveSourceLease(signal = null) {
    const handle = this.handle;
    const trackId = this.activeTrackId == null ? null : String(this.activeTrackId);
    const originalLease = this.activeSourceLease;
    const originalSource = this.activeResolvedSource;
    if (!handle || !trackId || !originalLease || !originalSource
      || sourceLeaseIsVerified(originalLease)
      || typeof originalSource.refreshSourceIdentity !== "function") return originalLease;
    let identity;
    try {
      identity = normalizeLoudnessSourceIdentity(await originalSource.refreshSourceIdentity(signal));
    } catch { return originalLease; }
    if (signal?.aborted || !identity || this.handle !== handle || String(this.activeTrackId) !== trackId
      || this.activeSourceLease !== originalLease || this.activeResolvedSource !== originalSource) return originalLease;
    const track = this.tracks.find(item => String(item.id) === trackId);
    if (!track) return originalLease;
    const resolved = {
      ...originalSource,
      sourceIdentity: identity,
      sourceIdentityVerified: true,
      sourceIdentityAttempted: true
    };
    await this.updateResolvedTrackMetadata(track, resolved, { signal });
    if (signal?.aborted || this.handle !== handle || String(this.activeTrackId) !== trackId
      || this.activeSourceLease !== originalLease || this.activeResolvedSource !== originalSource) return originalLease;
    const currentTrack = this.tracks.find(item => String(item.id) === trackId);
    if (!currentTrack) return originalLease;
    this.activeResolvedSource = resolved;
    this.activeSourceLease = createSourceLease(currentTrack, resolved, { openOwner: originalLease.openOwner });
    return this.activeSourceLease;
  }

  requestCommittedNormalizationAnalysis(track) {
    const trackId = track?.id == null ? null : String(track.id);
    const eligible = Boolean(
      trackId && this.settings.enabled && this.settings.normalization?.enabled
      && !this.disposed && !this.pendingPlayback && this.handle
      && String(this.activeTrackId) === trackId
    );
    if (eligible) this.analysisJobScheduler.eligibilityChanged();
    const fresh = eligible && isLoudnessAnalysisFresh(track, track.loudnessAnalysis);
    const state = eligible ? this.trackAnalysisState(track) : null;
    const permanentError = state === "ERROR" && track.loudnessAnalysis?.retryable !== true;
    if (!eligible || fresh || permanentError) {
      this.normalizationAnalysisRequest = null;
      this.normalizationAnalysisTrackIds.clear();
      this.cancelQueuedNormalizationAnalysis();
      return null;
    }

    const currentKey = this.analysisWorkKey(track);
    const activeMatches = this.analysisActiveWork?.key && this.analysisActiveWork.key === currentKey
      && !this.analysisActiveWork.controller?.signal.aborted;
    const queuedMatches = [...this.analysisQueueKeys.values()].includes(currentKey);
    const pendingMatches = this.normalizationAnalysisRequest
      && this.analysisWorkKey(this.tracks.find(item => String(item.id) === String(this.normalizationAnalysisRequest.trackIds?.[0]))) === currentKey;
    if (!activeMatches && !queuedMatches && !pendingMatches) this.cancelQueuedNormalizationAnalysis();
    for (const pendingId of [...this.normalizationAnalysisTrackIds]) {
      if (pendingId !== trackId) this.normalizationAnalysisTrackIds.delete(pendingId);
    }
    this.normalizationAnalysisRequest = null;
    if (this.analysisStates.get(trackId) === "DONE") this.analysisStates.delete(trackId);

    this.normalizationAnalysisTrackIds.add(trackId);
    return this.startAnalysis({
      trackIds: [track.id],
      missingOnly: true,
      force: false,
      currentFirst: true,
      automatic: false,
      requestKind: "normalization"
    });
  }

  async refreshPlaybackSourceIdentityAtCommit(pending, track, resolved, signal) {
    if (!resolved || typeof resolved.refreshSourceIdentity !== "function") return resolved;
    this.reportPlaybackStage("source-identity-refresh-start", pending);
    const scope = pending.scope;
    const attempt = pending.attempt;
    let sourceIdentity = null;
    try {
      sourceIdentity = normalizeLoudnessSourceIdentity(await this.awaitPendingPlaybackOperation(
        pending,
        operationSignal => resolved.refreshSourceIdentity(operationSignal),
        signal
      ));
    } catch (error) {
      if (isAbortError(error)) {
        this.reportPlaybackStage("source-identity-refresh-failed", pending, { reason: "normalization-aborted" });
        throw error;
      }
      // Playback may continue when the optional native stat is temporarily
      // unavailable, but cached normalization must not survive an unknown
      // identity at the playback commit boundary.
    }
    this.reportPlaybackStage(sourceIdentity ? "source-identity-refresh-complete" : "source-identity-refresh-failed", pending,
      sourceIdentity ? {} : { reason: "source-identity-unavailable" });
    const refreshed = {
      ...resolved,
      sourceIdentity,
      sourceIdentityVerified: Boolean(sourceIdentity),
      sourceIdentityAttempted: true
    };
    if (this.pendingOwnerIsLive(pending, attempt, scope, "playback-owner-rejected")) {
      this.persistPendingSourceIdentity(pending, track, refreshed, signal);
    }
    return refreshed;
  }

  persistPendingSourceIdentity(pending, track, resolved, signal) {
    const scope = pending.scope;
    const attempt = pending.attempt;
    const reservation = this.floorNavigationReservations.get(String(pending.floorNavigationReservationId));
    // A browser File is an immutable snapshot. Do not transfer a floor's
    // source owner when a re-stat describes bytes other than that snapshot.
    const fileIdentity = resolved.file ? loudnessSourceIdentityFor(track, { file: resolved.file }) : null;
    const canAdopt = reservation && (!resolved.file || (fileIdentity
      && loudnessSourceIdentitiesEqual(fileIdentity, resolved.sourceIdentity)));
    const adopt = canAdopt ? (previous, patched, nextIdentity, alreadyPublished) => {
      const publishedSource = alreadyPublished ? patched : null;
      const published = pending.committedHandle != null && this._handle === pending.committedHandle
        && this.activeSourceLease === pending.sourceLease && this.isHandleAlive(this._handle)
        && !this.pendingPlayback && this.operationEpoch === pending.operationEpoch
        && this.playGeneration === pending.generation && this.playbackDemand?.id === pending.demandId
        && this.lastFloorKey === pending.confirmedFloorKey
        && !this.floorNavigationReservationRejection(reservation, pending, publishedSource);
      if (signal?.aborted || this.disposed || this.floorNavigationReservations.get(reservation.id) !== reservation
        || (!published && this.pendingOwnerRejection(pending, attempt, scope, publishedSource))
        || previous.sourceRevision !== reservation.sourceRevision || previous.cacheEpoch !== reservation.cacheEpoch
        || patched.sourceRevision !== previous.sourceRevision + 1 || patched.cacheEpoch !== previous.cacheEpoch + 1
        || (nextIdentity.known ? !loudnessSourceIdentitiesEqual(patched.sourceIdentity, nextIdentity)
          : patched.sourceIdentity?.known !== false || patched.sourceIdentity.size !== nextIdentity.size
            || patched.sourceIdentity.lastModified !== null || patched.sourceIdentity.kind !== nextIdentity.kind)) return false;
      // Only this request's own metadata CAS is eligible. Update the two
      // fences immediately before publishing its catalog revision; never
      // forgive a catalog revision published by another request or scan.
      reservation.sourceRevision = patched.sourceRevision;
      reservation.cacheEpoch = patched.cacheEpoch;
      if (pending.sourceLease) {
        const previousLease = pending.sourceLease;
        const lease = createSourceLease(patched, pending.resolved, { openOwner: previousLease.openOwner });
        pending.sourceLease = lease;
        reservation.sourceLease = lease;
        if (published && this.activeSourceLease === previousLease) this.activeSourceLease = lease;
      }
      return true;
    } : null;
    const update = this.updateResolvedTrackMetadata(track, resolved, { signal, adopt });
    if (adopt) {
      const write = { pending, update };
      pending.sourceMetadataUpdate = update;
      reservation.sourceMetadataWrite = write;
      const clear = () => {
        if (pending.sourceMetadataUpdate === update) pending.sourceMetadataUpdate = null;
        if (reservation.sourceMetadataWrite === write) reservation.sourceMetadataWrite = null;
      };
      update.then(clear, clear);
    }
    pending.trackWork(this.registerForegroundCleanup(update));
  }

  async waitForOwnSourceMetadata(pending, signal) {
    if (!pending.sourceMetadataUpdate) return;
    const reservation = this.floorNavigationReservations.get(String(pending.floorNavigationReservationId));
    const reason = this.floorNavigationReservationRejection(reservation, pending)?.reason;
    if (reason !== "source-revision-mismatch" && reason !== "cache-epoch-mismatch") return;
    // No wait on the ordinary path; only a published source mismatch while
    // this request's CAS is outstanding can need its transaction receipt.
    const update = pending.sourceMetadataUpdate;
    await this.awaitPendingPlaybackOperation(pending, () => update, signal);
  }

  async tracePendingNormalization(pending, track, resolved, signal) {
    this.reportPlaybackStage("normalization-prepare-start", pending);
    try {
      const prepared = await this.preparePendingNormalization(pending, track, resolved, signal);
      this.reportPlaybackStage("normalization-prepare-complete", pending);
      return prepared;
    } catch (error) {
      this.reportPlaybackStage("normalization-prepare-failed", pending, {
        reason: isAbortError(error) ? "normalization-aborted" : "normalization-error"
      });
      throw error;
    }
  }

  async preparePendingNormalization(pending, track, resolved, signal) {
    // The toggle may have changed after playCurrent() created this request.
    // Re-evaluate at both source and commit boundaries, with one identity
    // attempt shared across a primary/fallback attempt.
    pending.requiresFreshNormalizationIdentity = Boolean(
      this.settings.normalization?.enabled && track?.loudnessAnalysis
    );
    if (pending.requiresFreshNormalizationIdentity && !pending.identityVerificationAttempted) {
      pending.identityVerificationAttempted = true;
      if (!resolved?.sourceIdentityVerified
        && !resolved?.sourceIdentityAttempted
        && typeof resolved?.refreshSourceIdentity === "function") {
        resolved = await this.refreshPlaybackSourceIdentityAtCommit(pending, track, resolved, signal);
      } else if (!resolved?.sourceIdentityVerified
        && !resolved?.sourceIdentityAttempted
        && resolved?.file) {
        // A file snapshot supplies current source provenance. A native URL
        // fallback without a verifier must not inherit scan-time metadata.
        const sourceIdentity = loudnessSourceIdentityFor(track, resolved);
        if (sourceIdentity) resolved = { ...resolved, sourceIdentity, sourceIdentityVerified: true };
      }
    }
    if (resolved?.sourceIdentityVerified && resolved?.sourceIdentity && resolved?.fallback) {
      // Primary and fallback transports address the same track. Carry the
      // successful verification across the transport boundary so the single
      // identity attempt still authorizes the fallback's cached gain.
      resolved = {
        ...resolved,
        fallback: {
          ...resolved.fallback,
          sourceIdentity: resolved.sourceIdentity,
          sourceIdentityVerified: true,
          sourceIdentityAttempted: true
        }
      };
    }
    pending.requiresFreshNormalizationIdentity = Boolean(
      this.settings.normalization?.enabled && track?.loudnessAnalysis
    );
    pending.resolved = resolved;
    if (pending.sourceMetadataUpdate) await this.waitForOwnSourceMetadata(pending, signal);
    const liveTrack = this.trackById.get(String(track.id)) ?? track;
    const lease = createSourceLease(liveTrack, resolved);
    pending.sourceLease = lease;
    pending.normalizationGainDb = this.settings.normalization?.enabled
      && analysisMatchesSourceLease(liveTrack, liveTrack.loudnessAnalysis, lease, LOUDNESS_ANALYSIS_ALGORITHM)
      ? computeTrackNormalizationGainDb(liveTrack.loudnessAnalysis, this.settings.normalization)
      : 0;
    this.desiredNormalizationGainDb = pending.normalizationGainDb;
    if (pending.floorNavigationReservationId != null) {
      const reservation = this.floorNavigationReservations.get(String(pending.floorNavigationReservationId));
      const rejection = this.floorNavigationReservationRejection(reservation, pending);
      if (rejection) {
        this.reportPlaybackStage("playback-owner-rejected", pending, rejection);
        throw playbackAbortError("Floor navigation reservation expired before source preparation");
      }
      // The source belongs to this committed Floor's new attempt. There is no
      // pre-generation gate to wait for any more: Phase C only starts after the
      // Floor transition has committed, so the attempt continues immediately.
      reservation.sourceLease = lease;
      this.notifyLoading();
    }
    return resolved;
  }

  async updateResolvedTrackMetadata(track, resolved, { signal = null, adopt = null } = {}) {
    if (signal?.aborted) return;
    const file = resolved?.file;
    if (!track || (!file && !Object.prototype.hasOwnProperty.call(resolved || {}, "sourceIdentity"))) return;
    const current = this.tracks.find(item => String(item.id) === String(track.id));
    if (!current || current.deleted === true || current.tombstoneAt != null) return false;
    const identity = resolved && Object.prototype.hasOwnProperty.call(resolved, "sourceIdentity")
      ? normalizeLoudnessSourceIdentity(resolved.sourceIdentity)
      : normalizeLoudnessSourceIdentity({
        known: true,
        size: Number(file.size),
        lastModified: Number(file.lastModified ?? track.lastModified ?? 0),
        kind: resolved?.transport || "browser-file"
      });
    const nextIdentity = identity || {
      known: false,
      size: Number.isSafeInteger(Number(file?.size)) ? Number(file.size) : current.sourceIdentity?.size ?? null,
      lastModified: null,
      kind: String(resolved?.transport || (resolved?.assetPath ? "native-file" : "unknown"))
    };
    const normalizedCurrent = current.sourceIdentity ?? null;
    if (loudnessSourceIdentitiesEqual(normalizedCurrent, nextIdentity)) return true;
    const expectedSourceRevision = Math.max(0, Number(current.sourceRevision) || 0);
    const expectedCacheEpoch = Math.max(0, Number(current.cacheEpoch) || 0);
    const patch = {
      id: current.id,
      sourceIdentity: nextIdentity,
      sourceRevision: expectedSourceRevision + 1,
      cacheEpoch: expectedCacheEpoch + 1,
      duration: 0,
      deleteFields: ["loudnessAnalysis"],
      ...(nextIdentity.size != null ? { size: nextIdentity.size } : {}),
      ...(nextIdentity.lastModified != null ? { lastModified: nextIdentity.lastModified } : {}),
      expectedSourceRevision,
      expectedCacheEpoch
    };
    const previous = { sourceRevision: expectedSourceRevision, cacheEpoch: expectedCacheEpoch };
    // Keep the existing immediate invalidation outside Floor playback. For a
    // Floor attempt the unverified lease already forces 0 dB; adopting only a
    // successful CAS avoids binding the reservation to an optimistic revision
    // that would roll back if IndexedDB failed.
    const invalidatesUnknownNativeIdentity = !adopt && !file
      && Object.prototype.hasOwnProperty.call(resolved || {}, "sourceIdentity")
      && !identity;
    if (invalidatesUnknownNativeIdentity) {
      const fields = {
        sourceIdentity: nextIdentity,
        sourceRevision: expectedSourceRevision + 1,
        cacheEpoch: expectedCacheEpoch + 1,
        duration: 0,
        ...(nextIdentity.size != null ? { size: nextIdentity.size } : {}),
        ...(nextIdentity.lastModified != null ? { lastModified: nextIdentity.lastModified } : {})
      };
      this.catalogPendingFieldOverlays.set(String(current.id), {
        expectedSourceRevision,
        fields,
        deleteFields: ["loudnessAnalysis"]
      });
      adopt?.(previous, fields, nextIdentity);
      Object.assign(current, fields);
      delete current.loudnessAnalysis;
      if (track !== current) {
        Object.assign(track, fields);
        delete track.loudnessAnalysis;
      }
      this.publishReadModel("catalog", "selectedAnalysis");
    }
    if (nextIdentity.size != null) current.size = nextIdentity.size;
    if (nextIdentity.lastModified != null) current.lastModified = nextIdentity.lastModified;
    try {
      const updated = await this.updateCatalogTracks([patch], {
        signal,
        timeoutMs: MUSIC_PERSIST_TIMEOUT_MS
      }, {
        beforeSnapshot: invalidatesUnknownNativeIdentity
          ? () => this.catalogPendingFieldOverlays.delete(String(current.id))
          : null,
        beforePublish: !invalidatesUnknownNativeIdentity && adopt
          ? (tracks, alreadyPublished = false) => {
            const patched = tracks.find(item => String(item.id) === String(current.id));
            if (!patched) return;
            const live = this.trackById.get(String(current.id));
            // Equal global revision alone is not proof. The same track record
            // must carry this successful transaction's per-record revisions.
            if (alreadyPublished && (!live || !Number.isSafeInteger(patched.trackRevision)
              || !Number.isSafeInteger(patched.catalogRevision) || live.trackRevision !== patched.trackRevision
              || live.catalogRevision !== patched.catalogRevision || live.sourceRevision !== patched.sourceRevision
              || live.cacheEpoch !== patched.cacheEpoch)) return;
            adopt(previous, patched, nextIdentity, alreadyPublished);
          }
          : null
      });
      if (updated === 0) {
        if (invalidatesUnknownNativeIdentity && !this.disposed) {
          const snapshot = await this.readRepositoryCatalogSnapshot().catch(() => null);
          if (snapshot) this.acceptCatalogSnapshot(snapshot, { force: true });
        }
        return false;
      }
    } catch {
      this.catalogPendingFieldOverlays.delete(String(current.id));
      if (!this.disposed) {
        const snapshot = await this.readRepositoryCatalogSnapshot().catch(() => null);
        if (snapshot) this.acceptCatalogSnapshot(snapshot, { force: true });
      }
      return false;
    }
    if (signal?.aborted || this.disposed) return false;
    const live = this.tracks.find(item => String(item.id) === String(current.id));
    if (!live || live.deleted === true || live.tombstoneAt != null
      || Math.max(0, Number(live.sourceRevision) || 0) !== expectedSourceRevision + 1
      || Math.max(0, Number(live.cacheEpoch) || 0) !== expectedCacheEpoch + 1) return false;
    if (!loudnessSourceIdentitiesEqual(live.sourceIdentity ?? null, nextIdentity)) return false;
    if (this.analysisStates.get(String(live.id)) !== "DEFERRED") {
      this.analysisStates.set(String(live.id), "STALE");
    }
    this.analysisJobScheduler.eligibilityChanged();
    if (this.handle && String(this.activeTrackId) === String(live.id)
      && this.activeSourceLease
      && (this.activeSourceLease.sourceRevision !== live.sourceRevision
        || this.activeSourceLease.cacheEpoch !== live.cacheEpoch)) {
      // Source replacement invalidates the boost immediately. A zero-gain
      // teardown ack is safe for the existing handle even though this lease
      // can no longer authorize nonzero normalization.
      this.applyNormalizationGainToHandle(this.handle, 0, this.activeSourceLease, this.playGeneration);
    }
    if (track !== live) Object.assign(track, live);
    return true;
  }

  persistedSettings() {
    const effects = serializeMusicEffects(this.settings);
    return {
      ...this.settings,
      ...effects
    };
  }

  scheduleSettingsSave(delayMs = 400) {
    const revision = this.settingsWriter.publish(this.persistedSettings());
    this.settingsSaveRevision = revision;
    clearTimeout(this.settingsSaveTimer);
    this.settingsSaveTimer = setTimeout(() => {
      this.settingsSaveTimer = null;
      this.flushSettings(revision).catch(() => {});
    }, Math.max(300, Math.min(500, Number(delayMs) || 400)));
  }

  async flushSettings(revision = null) {
    clearTimeout(this.settingsSaveTimer);
    this.settingsSaveTimer = null;
    const targetRevision = revision == null
      ? this.settingsWriter.publish(this.persistedSettings())
      : revision;
    this.settingsSaveRevision = Math.max(this.settingsSaveRevision, targetRevision);
    this.settingsSaveChain = this.settingsWriter.flush(targetRevision, this.settingsWriteTimeoutMs);
    return this.settingsSaveChain;
  }

  async persistSettings() {
    return this.flushSettings();
  }

  persistSettingsForTrace(trace) {
    if (!trace) return this.persistSettings();
    this.performanceDiagnostics.mark(trace, "persist settings start");
    let operation;
    try { operation = this.persistSettings(); }
    catch (error) {
      this.performanceDiagnostics.mark(trace, "persist settings end");
      return Promise.reject(error);
    }
    return Promise.resolve(operation).then(
      value => { this.performanceDiagnostics.mark(trace, "persist settings end"); return value; },
      error => { this.performanceDiagnostics.mark(trace, "persist settings end"); throw error; }
    );
  }

  persistSettingsInBackground(trace) {
    this.persistSettingsForTrace(trace).catch(() => {});
  }

  effectsFrequencyResponse(count) {
    const sampleRate = Number(this.backend.context?.sampleRate) || 48000;
    return this.backend.getMusicEqFrequencyResponse?.({ count, sampleRate }) ?? null;
  }

  beginEffectsEdit() {
    if (this.disposed) return null;
    if (this.effectsEdit) this.cancelEffectsEdit(this.effectsEdit.token);
    const token = Symbol("music effects edit");
    this.effectsEdit = { token, draft: this.readModel.get("effectsSettings"), touched: new Set() };
    return token;
  }

  effectsEditSnapshot(token) {
    return this.effectsEdit && this.effectsEdit.token === token ? this.effectsEdit.draft : null;
  }

  previewEffectsEdit(token, patch) {
    const edit = this.effectsEdit;
    if (!edit || edit.token !== token || this.disposed) return false;
    const changes = Object.fromEntries(EFFECT_SECTIONS.filter(key => patch?.[key]).map(key => [key, patch[key]]));
    const sections = Object.keys(changes);
    if (!sections.length) return false;
    for (const key of sections) edit.touched.add(key);
    edit.draft = musicEffectsSnapshot(normalizeMusicEffects(mergeMusicSettings(edit.draft, changes)));
    this.applyAudioSettings();
    return true;
  }

  cancelEffectsEdit(token) {
    if (!this.effectsEdit || this.effectsEdit.token !== token) return false;
    this.effectsEdit = null;
    this.applyAudioSettings();
    return true;
  }

  applyEffectsEdit(token) {
    const edit = this.effectsEdit;
    if (!edit || edit.token !== token || this.disposed) return false;
    this.effectsEdit = null;
    if (!edit.touched.size) return true;
    return this.updateSettings(Object.fromEntries([...edit.touched].map(key => [key, edit.draft[key]])));
  }

  applyAudioSettings() {
    if (this.disposed) return false;
    const draft = this.effectsEdit?.draft;
    // Limiter protection and gain derived from track analysis change only on Apply.
    this.backend.configureUserMusicEffects?.({
      effectsVersion: this.settings.effectsVersion,
      eq: draft?.eq ?? this.settings.eq,
      deEsser: draft?.deEsser ?? this.settings.deEsser,
      limiter: this.settings.limiter,
      normalization: this.settings.normalization,
      leveler: draft?.leveler ?? this.settings.leveler
    });
    const sceneFactor = !this.paused || this.previewMode ? 1 : this.pauseMode === "pause" ? 0 : .3;
    const userFactor = this.userPaused ? 0 : 1;
    const gain = this.settings.volume * sceneFactor * userFactor * this.hostDuckFactor * this.handoffGain;
    if (this.setUserMusicGain) this.setUserMusicGain(gain);
    else this.backend.setBusGain?.("user-music", gain);
  }

  async updateSettings(patch = {}) {
    if (this.disposed) return false;
    const sourcePatch = patch && typeof patch === "object" ? patch : {};
    const previousNormalizationEnabled = Boolean(this.settings.normalization?.enabled);
    const previousNormalization = { ...this.settings.normalization };
    const effectsChanged = EFFECT_SECTIONS.some(section => sourcePatch[section] != null);
    this.settings = normalizeMusicPlayerSettings(mergeMusicSettings(this.settings, sourcePatch));
    if (effectsChanged) {
      this.effectsEdit = null;
      this.committedEffectsSnapshot = null;
      this.publishReadModel("effectsSettings");
    }
    this.applyAudioSettings();
    this.publishReadModel("transport", "selectedAnalysis", "activeAudio");
    this.scheduleSettingsSave();
    const normalizationSettingsChanged = Object.keys({ ...previousNormalization, ...this.settings.normalization })
      .some(key => previousNormalization[key] !== this.settings.normalization[key]);
    await this.applyNormalizationToggle(
      previousNormalizationEnabled,
      Boolean(this.settings.normalization?.enabled),
      normalizationSettingsChanged
    );
    return this.settings;
  }

  async resetEffects(scope = "all") {
    if (this.disposed) return false;
    const reset = resetMusicEffects(scope);
    if (scope === "eq") return this.updateSettings({ eq: reset });
    if (scope === "deEsser") return this.updateSettings({ effectsVersion: this.settings.effectsVersion, deEsser: reset });
    if (scope === "limiter") return this.updateSettings({ effectsVersion: this.settings.effectsVersion, limiter: reset });
    if (scope === "normalization") return this.updateSettings({ normalization: reset });
    if (scope === "leveler") return this.updateSettings({ leveler: reset });
    return this.updateSettings(reset);
  }

  async enable(enabled = true) {
    if (this.disposed) return false;
    const desired = Boolean(enabled);
    if (desired) {
      this.lastHostOutcome = null;
      const activeHandle = this.handle;
      const demand = this.setPlaybackDemand("explicit-enable", { explicit: true, clearStopLatch: true });
      this.setUserPaused(false, { reconcile: false });
      this.failedTrackIds.clear();
      this.clearPlaybackFailure();
      this.shuffleBag = [];
      this.desiredEnabled = true;
      const changed = !this.settings.enabled;
      this.settings.enabled = true;
      this.syncHostFacts();
      this.publishReadModel("transport", "activeAudio");
      if (changed) this.persistSettingsInBackground();
      if (!this.tracks.length) {
        this.lastHostOutcome = "FAILED";
        return false;
      }
      if (this.settings.enabled && this.handle) {
        if (this.handle === activeHandle && this.isHandleAlive(activeHandle)) {
          return this.resumeExistingHandleForExplicitAction(activeHandle, "explicit-enable");
        }
        this.lastHostOutcome = this.hostOutcomeForResult(true);
        return true;
      }
      const started = await this.startEnabledPlaylist({
        source: "enable", modal: !changed, enableIntent: changed, explicitAction: true, demandId: demand.id
      });
      // Playback itself is already committed. Preserve enable()'s persistence
      // contract for callers without putting IndexedDB on the audio start
      // path or leaving a cancellable commit half-owned.
      if (started) await this.flushSettings();
      return started;
    }
    await this.cancelPendingPlayback({ reason: "disabled", disable: false });
    for (const reservation of this.floorNavigationReservations.values()) {
      this.cancelFloorNavigationPrefetch(reservation, "music-off");
    }
    this.desiredEnabled = false;
    const changed = this.settings.enabled;
    this.settings.enabled = false;
    this.lastHostOutcome = "OFF";
    this.syncHostFacts();
    // Storage is ordered but not part of the stop/disable critical path.
    // A stalled IndexedDB write must not leave the old handle playing.
    this.persistSettingsInBackground();
    if (changed) this.onSuppressionChange?.(false);
    await this.stopCurrent();
    return false;
  }

  rejectTimedOutIo() {
    if (!this.ioArbiter.hasTimedOutIo) return false;
    this.lastError = t("music-runtime.io-stalled");
    this.lastHostOutcome = "FAILED";
    this.availability = "unavailable";
    this.publishReadModel("transport");
    return true;
  }

  async startEnabledPlaylist(options = {}) {
    this.lastHostOutcome = null;
    if (this.rejectTimedOutIo()) return false;
    if (this.disposed) {
      this.lastHostOutcome = "CANCELLED";
      return false;
    }
    const demand = this.authorizeNewPlaybackPlan({
      source: options.source || "automatic",
      explicit: Boolean(options.explicitAction),
      demandId: options.demandId ?? null
    });
    if (!demand) {
      this.lastHostOutcome = this.hostOutcomeForResult(false);
      return false;
    }
    options = { ...options, demandId: demand.id };
    if (!this.currentTrack()) {
      this.settings.currentTrackId = this.tracks[0]?.id || null;
      this.publishReadModel("transport", "selectedAnalysis");
    }
    const sessionId = options.sessionId || ++this.playSessionSequence;
    const releaseForegroundIfIdle = () => {
      if (!this.handle && !this.pendingPlayback && !this.foregroundCleanupOwners.size && this.foregroundPlaybackRequested) {
        this.foregroundPlaybackRequested = false;
        this.setForegroundPlaybackAdmission(false);
        this.notifyPlaybackIdle();
      }
    };
    this.foregroundPlaybackRequested = true;
    this.setForegroundPlaybackAdmission(true);
    let performanceTrace = options.performanceTrace || this.performanceDiagnostics.begin({
      source: options.source || "unknown",
      trackId: this.settings.currentTrackId,
      requireCommit: true
    });
    const errors = [];
    try {
      for (let attempt = 0; attempt < Math.min(this.tracks.length, MUSIC_RECOVERY_MAX_CANDIDATES); attempt++) {
        if (this.cancelledSessions.has(sessionId)) {
          this.lastHostOutcome = "CANCELLED";
          releaseForegroundIfIdle();
          return false;
        }
        const plan = this.planRecovery({
          selectedTrackId: this.settings.currentTrackId,
          trigger: options.source || "enable",
          includeSelected: true,
          forceTrackIds: attempt === 0 ? options.forceTrackIds || [] : []
        });
        const plannedId = plan.candidateIds[0];
        const track = this.tracks.find(item => String(item.id) === String(plannedId));
        if (!track) break;
        if (this.settings.currentTrackId !== track.id) {
          this.settings.currentTrackId = track.id;
          this.playlistNavigator.select(track.id);
          this.reconcileNavigationCandidates();
          this.publishReadModel("transport", "selectedAnalysis");
          this.persistSettingsInBackground(performanceTrace);
        }
        const playback = this.playCurrent({
          ...options,
          sessionId,
          plannedCandidate: true,
          performanceTrace,
          retainForegroundOnFailure: true,
          confirmedFloorKey: options.confirmedFloorKey ?? null
        });
        const request = this.pendingPlayback?.sessionId === sessionId ? this.pendingPlayback : null;
        let playbackResult = false;
        if (Number(options.hostWaitMs) > 0 && request) {
          const result = await this.waitForHostPlayback(request, playback, Number(options.hostWaitMs));
          if (result.waiting) {
            if (this.pendingPlayback === request) {
              request.state = "waiting";
              request.waitingReason = "WAITING_FOR_SOURCE";
              request.hostOutcome = "WAITING";
              this.lastHostOutcome = "WAITING";
              this.notifyLoading();
            }
            releaseForegroundIfIdle();
            return false;
          }
          playbackResult = result.value;
        } else playbackResult = await playback;
        // Recovery from an older operation must never advance the newer selection.
        if (this.playbackDemand?.id !== demand.id || this.disposed) return false;
        if (playbackResult) {
          this.lastHostOutcome = this.hostOutcomeForResult(true);
          return true;
        }
        if (request?.outcome === "TIMED_OUT") {
          releaseForegroundIfIdle();
          return false;
        }
        if (request?.outcome === "INTERRUPTED" && request.state !== "recoverable") {
          this.lastHostOutcome = "CANCELLED";
          releaseForegroundIfIdle();
          return false;
        }
        if (this.pendingPlayback?.sessionId === sessionId && this.pendingPlayback.state === "recoverable") {
          this.pendingPlayback.hostOutcome = "WAITING";
          this.lastHostOutcome = "WAITING";
          releaseForegroundIfIdle();
          return false;
        }
        if (this.pendingPlayback?.sessionId === sessionId && this.pendingPlayback.state === "waiting") {
          this.pendingPlayback.hostOutcome = "WAITING";
          this.lastHostOutcome = "WAITING";
          releaseForegroundIfIdle();
          return false;
        }
        if (this.cancelledSessions.has(sessionId) || !this.desiredEnabled) {
          this.lastHostOutcome = this.settings.enabled || this.desiredEnabled ? "CANCELLED" : "OFF";
          releaseForegroundIfIdle();
          return false;
        }
        if (this.lastError) errors.push(`${track.name || track.relativePath}: ${this.lastError}`);
        const nextPlan = this.planRecovery({
          selectedTrackId: this.settings.currentTrackId,
          trigger: options.source || "fallback",
          includeSelected: true
        });
        const nextId = nextPlan.candidateIds[0];
        if (!nextId) break;
        this.settings.currentTrackId = nextId;
        this.playlistNavigator.select(nextId);
        this.reconcileNavigationCandidates();
        this.publishReadModel("transport", "selectedAnalysis");
        performanceTrace = this.performanceDiagnostics.begin({ source: options.source || "fallback", trackId: nextId, requireCommit: true });
        this.persistSettingsInBackground(performanceTrace);
      }
      this.lastRecoveryPlan = this.planRecovery({ selectedTrackId: this.settings.currentTrackId, trigger: options.source || "fallback", includeSelected: true });
      await this.disableAfterAllFailures(errors);
      this.lastHostOutcome = "FAILED";
      return false;
    } finally {
      this.cancelledSessions.delete(sessionId);
      releaseForegroundIfIdle();
    }
  }

  waitForHostPlayback(pending, attemptPromise, budgetMs = MUSIC_HOST_WAIT_BUDGET_MS) {
    const budget = Math.max(0, Number(budgetMs) || MUSIC_HOST_WAIT_BUDGET_MS);
    if (pending.hostWaiter && !pending.hostWaiter.settled) return pending.hostWaiter.promise;
    const now = this.monotonicNow();
    const waiter = {
      id: ++this.hostWaiterSequence,
      pending,
      owner: Object.freeze({
        requestId: pending.id,
        sessionId: pending.sessionId,
        lifecycleEpoch: pending.lifecycleEpoch,
        runEpoch: pending.runEpoch,
        demandId: pending.demandId,
        selectionRevision: pending.selectionRevision
      }),
      budgetMs: budget,
      activeMs: 0,
      lastAccruedAt: now,
      clockActive: this.hostWaitClockIsActive(),
      timer: null,
      settled: false,
      resolve: null,
      promise: null
    };
    waiter.promise = new Promise(resolve => { waiter.resolve = resolve; });
    pending.hostWaiter = waiter;
    pending.modalOwnerId = pending.modal ? waiter.id : null;
    pending.hostOutcome = null;
    this.hostWaiters.add(waiter);
    this.reconcileHostWaiters(now);
    attemptPromise.then(
      value => this.finishHostWaiter(waiter, {
        outcome: pending.hostOutcome || this.hostOutcomeForResult(value),
        value: value === true,
        reason: null
      }),
      () => this.finishHostWaiter(waiter, { outcome: pending.hostOutcome || "FAILED", value: false, reason: "attempt-rejected" })
    );
    return waiter.promise;
  }

  createSession(source = "manual", modal = false) {
    return { sessionId: ++this.playSessionSequence, source, modal: Boolean(modal) };
  }

  notifyLoading() {
    this.publishReadModel("transport", "activeAudio");
    this.onLoadingChange?.(this.readModel.get("transport")?.loading || null);
  }

  createPlaybackOwner(handle, { trackId = null, url = null, needsRevoke = false, generation = null } = {}) {
    return {
      handle,
      trackId: trackId == null ? null : String(trackId),
      url: url == null ? null : String(url),
      needsRevoke: Boolean(needsRevoke),
      generation: generation == null ? null : Number(generation),
      logicalState: "active",
      physicalState: "active",
      urlRevoked: false
    };
  }

  playbackPhysicalOwnerCount() {
    return this.playbackDrainOwners.size
      + this.playbackDrainReservations
      + Number(Boolean(this._handle));
  }

  notifyPlaybackDrainCapacity() {
    for (const waiter of [...this.playbackDrainCapacityWaiters]) waiter.resolve();
    return true;
  }

  cancelPlaybackDrainCapacityWaiter(pending) {
    const waiter = pending?.playbackDrainWaiter;
    if (!waiter) return false;
    pending.playbackDrainWaiter = null;
    this.playbackDrainCapacityWaiters.delete(waiter);
    waiter.signal?.removeEventListener?.("abort", waiter.onAbort);
    waiter.resolve();
    return true;
  }

  releasePlaybackDrainReservation(pending) {
    if (!pending?.playbackDrainReservation) return false;
    pending.playbackDrainReservation = false;
    this.playbackDrainReservations = Math.max(0, this.playbackDrainReservations - 1);
    this.notifyPlaybackDrainCapacity();
    return true;
  }

  consumePlaybackDrainReservation(pending) {
    if (!pending?.playbackDrainReservation) return false;
    pending.playbackDrainReservation = false;
    this.playbackDrainReservations = Math.max(0, this.playbackDrainReservations - 1);
    return true;
  }

  async reservePlaybackDrainCapacity(pending, signal) {
    if (pending?.playbackDrainReservation) return true;
    while (this.playbackPhysicalOwnerCount() >= MUSIC_PLAYBACK_PHYSICAL_OWNER_LIMIT) {
      throwIfPlaybackAborted(signal);
      if (this.pendingPlayback !== pending || this.disposed) throw playbackAbortError("Playback owner is no longer live");
      const waiting = createDeferred();
      const waiter = {
        pending,
        signal,
        resolve: waiting.resolve,
        promise: waiting.promise,
        onAbort: null
      };
      waiter.onAbort = () => this.cancelPlaybackDrainCapacityWaiter(pending);
      pending.playbackDrainWaiter = waiter;
      this.playbackDrainCapacityWaiters.add(waiter);
      signal?.addEventListener?.("abort", waiter.onAbort, { once: true });
      if (signal?.aborted) waiter.onAbort();
      await waiter.promise;
      if (pending.playbackDrainWaiter === waiter) pending.playbackDrainWaiter = null;
      this.playbackDrainCapacityWaiters.delete(waiter);
      signal?.removeEventListener?.("abort", waiter.onAbort);
      throwIfPlaybackAborted(signal);
    }
    if (this.pendingPlayback !== pending || this.disposed) throw playbackAbortError("Playback owner is no longer live");
    pending.playbackDrainReservation = true;
    this.playbackDrainReservations += 1;
    return true;
  }

  playbackUrlHasAnotherOwner(url, entry = null) {
    if (!url) return false;
    if (this.activePlaybackOwner?.url === url) return true;
    if (this.retiringPlayback && this.retiringPlayback !== entry?.owner && this.retiringPlayback.url === url) return true;
    for (const other of this.playbackDrainOwners.values()) {
      if (other !== entry && other.owner.url === url) return true;
    }
    return false;
  }

  completePlaybackDrain(entry) {
    if (!entry || entry.settled || this.playbackDrainOwners.get(entry.owner.handle) !== entry) return false;
    entry.settled = true;
    entry.state = "DRAINED";
    entry.owner.physicalState = "drained";
    if (this.retiringPlayback === entry.owner) this.retiringPlayback = null;
    this.playbackDrainOwners.delete(entry.owner.handle);
    if (entry.owner.url && entry.owner.needsRevoke && !entry.owner.urlRevoked
      && !this.playbackUrlHasAnotherOwner(entry.owner.url, entry)) {
      this.revokeUrl(entry.owner.url, true);
      entry.owner.urlRevoked = true;
    }
    entry.resolveDrained(true);
    this.notifyPlaybackDrainCapacity();
    this.releaseStablePlaybackAdmission();
    this.releaseForegroundAfterCleanupIfIdle();
    this.notifyPlaybackIdle();
    return true;
  }

  quarantinePlaybackDrain(entry, error) {
    if (!entry || entry.settled || this.playbackDrainOwners.get(entry.owner.handle) !== entry) return false;
    entry.state = "QUARANTINED";
    entry.owner.physicalState = "quarantined";
    entry.lastError = error instanceof Error ? error.message : String(error || "playback-cleanup-failed");
    if (this.retiringPlayback === entry.owner) this.retiringPlayback = null;
    // A failed fade cannot keep the logical retiring slot occupied. Escalate
    // once to immediate stop; a rejected or unresolved physical owner stays
    // in this bounded map until a backend stop acknowledgement arrives.
    if (!entry.immediateRequested) this.requestPlaybackDrainStop(entry, { immediate: true, reason: "retiring-stop-failed" });
    return true;
  }

  requestPlaybackDrainStop(entry, options = {}) {
    if (!entry || entry.settled || this.playbackDrainOwners.get(entry.owner.handle) !== entry) return entry?.drainPromise || Promise.resolve(false);
    const immediate = Boolean(options.immediate);
    if (immediate && entry.immediateRequested) return entry.drainPromise;
    if (immediate) {
      entry.immediateRequested = true;
      entry.state = "QUARANTINED";
      entry.owner.physicalState = "quarantined";
      entry.owner.logicalState = "preempted";
      if (this.retiringPlayback === entry.owner) this.retiringPlayback = null;
    }
    entry.stopRequests += 1;
    let stopResult;
    try {
      stopResult = this.backend.stop?.(entry.owner.handle, {
        ...options,
        reason: options.reason || entry.reason
      });
    } catch (error) {
      this.quarantinePlaybackDrain(entry, error);
      return entry.drainPromise;
    }
    Promise.resolve(stopResult).then(
      () => this.completePlaybackDrain(entry),
      error => this.quarantinePlaybackDrain(entry, error)
    );
    return entry.drainPromise;
  }

  startPlaybackDrain(owner, { pending = null, immediate = false, fadeOut = null, reason = "playback-retire" } = {}) {
    if (!owner?.handle) {
      if (pending) this.releasePlaybackDrainReservation(pending);
      if (owner?.url && owner.needsRevoke && !this.playbackUrlHasAnotherOwner(owner.url)) this.revokeUrl(owner.url, true);
      return Promise.resolve(true);
    }
    const existing = this.playbackDrainOwners.get(owner.handle);
    if (existing) {
      if (pending) this.releasePlaybackDrainReservation(pending);
      return immediate
        ? this.requestPlaybackDrainStop(existing, { immediate: true, reason })
        : existing.drainPromise;
    }
    const reserved = this.consumePlaybackDrainReservation(pending);
    let resolveDrained;
    const drainPromise = new Promise(resolve => { resolveDrained = resolve; });
    const entry = {
      owner,
      reason,
      reservedAdmission: reserved,
      state: immediate ? "QUARANTINED" : "RETIRING",
      immediateRequested: false,
      stopRequests: 0,
      settled: false,
      lastError: null,
      drainPromise,
      resolveDrained
    };
    owner.logicalState = immediate ? "preempted" : "retiring";
    owner.physicalState = immediate ? "quarantined" : "draining";
    this.playbackDrainOwners.set(owner.handle, entry);
    this.foregroundCleanupOwners.add(drainPromise);
    drainPromise.then(() => {
      this.foregroundCleanupOwners.delete(drainPromise);
      this.releaseStablePlaybackAdmission();
      this.releaseForegroundAfterCleanupIfIdle();
      this.notifyPlaybackIdle();
    });
    return this.requestPlaybackDrainStop(entry, immediate ? { immediate: true, reason } : { fadeOut, reason });
  }

  preemptRetiringPlayback(reason = "playback-retire-preempt") {
    const owner = this.retiringPlayback;
    if (!owner) return Promise.resolve(false);
    // Free the one logical slot before requesting physical teardown. The
    // captured owner remains in playbackDrainOwners until an actual backend
    // acknowledgement confirms the handle is drained.
    this.retiringPlayback = null;
    owner.logicalState = "preempted";
    const entry = this.playbackDrainOwners.get(owner.handle);
    if (entry) return this.requestPlaybackDrainStop(entry, { immediate: true, reason });
    return this.startPlaybackDrain(owner, { immediate: true, reason });
  }

  registerForegroundCleanup(promise, onSettled = null) {
    const tracked = Promise.resolve(promise).catch(() => {});
    this.foregroundCleanupOwners.add(tracked);
    const settle = () => {
      this.foregroundCleanupOwners.delete(tracked);
      try { onSettled?.(); } catch { /* cleanup notifications never affect playback */ }
      this.releaseStablePlaybackAdmission();
      this.releaseForegroundAfterCleanupIfIdle();
      this.notifyPlaybackIdle();
    };
    tracked.then(settle, settle);
    return tracked;
  }

  releaseForegroundAfterCleanupIfIdle() {
    if (!this.foregroundCleanupReleaseWhenIdle
      || this.foregroundCleanupOwners.size
      || this.foregroundCleanupInProgress
      || this.handle
      || this.pendingPlayback) return false;
    this.foregroundCleanupReleaseWhenIdle = false;
    this.foregroundPlaybackRequested = false;
    this.setForegroundPlaybackAdmission(false);
    this.analysisJobScheduler.eligibilityChanged();
    return true;
  }

  registerAnalysisCleanup(promise) {
    const tracked = Promise.resolve(promise).catch(() => {});
    this.analysisCleanupOwners.add(tracked);
    const settle = () => {
      this.analysisCleanupOwners.delete(tracked);
      if (this.analysisCleanupOwners.size) return;
      this.analysisJobScheduler.eligibilityChanged();
      this.notifyAnalysis();
      if (this.analysisWorkerPromise) return;
      if (this.analysisQueue.length) this.kickAnalysisQueue();
      else this.notifyPlaybackIdle();
    };
    tracked.then(settle, settle);
    return tracked;
  }

  async waitForForegroundCleanup(timeoutMs = MUSIC_CLEANUP_HARD_TIMEOUT_MS) {
    const owners = [...this.foregroundCleanupOwners];
    if (!owners.length) return true;
    const timeout = new Promise(resolve => {
      const timer = setTimeout(() => resolve(false), Math.max(1, Number(timeoutMs) || MUSIC_CLEANUP_HARD_TIMEOUT_MS));
      timer.unref?.();
    });
    const settled = await Promise.race([Promise.all(owners).then(() => true), timeout]);
    // A promise whose platform owner ignores abort remains in the set as an
    // explicit hard-owner record. It is intentionally not mistaken for a
    // settled cleanup merely because disposal crossed its bounded wait.
    return settled === true;
  }

  awaitPendingPlaybackOperation(pending, task, signal, onLate = null) {
    let started = false;
    let resolveOwner;
    const owner = new Promise(resolve => { resolveOwner = resolve; });
    owner.catch(() => {});
    pending.trackWork(owner);
    const settleOwner = () => resolveOwner?.();
    const cleanupLateResult = onLate
      ? value => {
        this.foregroundPlaybackRequested = true;
        this.setForegroundPlaybackAdmission(true);
        return this.registerForegroundCleanup(Promise.resolve().then(() => onLate(value)));
      }
      : null;
    const operation = awaitWithAbort(
      operationSignal => {
        started = true;
        return task(operationSignal);
      },
      signal,
      cleanupLateResult,
      playbackAbortError,
      settleOwner
    );
    operation.catch(() => {
      // A pre-aborted operation never invokes the task, so there is no late
      // underlying owner to wait for in that case.
      if (!started) settleOwner();
    }).catch(() => {});
    return operation;
  }

  async cancelPendingPlayback({ reason = "cancelled", disable = false, stopActive = false, sessionId = null, preserveForeground = false, suppressIdle = false } = {}) {
    const pending = this.pendingPlayback;
    let cancelled = false;
    if (pending && (sessionId == null || pending.sessionId === sessionId)) {
      cancelled = true;
      pending.hostOutcome = "CANCELLED";
      this.lastHostOutcome = "CANCELLED";
      if (pending.hostWaiter) this.finishHostWaiter(pending.hostWaiter, {
        outcome: "CANCELLED", value: false, reason: String(reason || "cancelled")
      });
      this.cancelledSessions.add(pending.sessionId);
      pending.cancelReason = reason;
      this.cancelPlaybackDrainCapacityWaiter(pending);
      pending.scope?.cancel(reason);
      this.settleAttempt(pending, pending.scope, "CANCELLED", { reason });
      this.registerForegroundCleanup(pending.waitForCleanup(), () => {
        this.releasePlaybackDrainReservation(pending);
        if (!preserveForeground && !this._handle && !this.pendingPlayback) {
          this.foregroundPlaybackRequested = false;
          this.setForegroundPlaybackAdmission(false);
        }
        if (!suppressIdle) this.notifyPlaybackIdle();
      });
      pending.controller?.abort(playbackAbortError(reason));
      this.performanceDiagnostics.cancel(pending.performanceTrace);
      if (this.pendingPlayback === pending) this.pendingPlayback = null;
      this.settlePending(pending, "CANCELLED");
      this.notifyLoading();
    }
    if (stopActive) await this.stopActive(this._handle, { reason });
    if (disable) {
      this.desiredEnabled = false;
      const changed = this.settings.enabled;
      this.settings.enabled = false;
      this.publishReadModel("transport", "activeAudio");
      // Disabling playback must not wait for a potentially stalled storage
      // transaction. The ordered save chain still persists this snapshot in
      // the background after any earlier writes.
      this.persistSettingsInBackground();
      if (changed) this.onSuppressionChange?.(false);
    }
    if (!cancelled && !suppressIdle) this.notifyPlaybackIdle();
    return cancelled;
  }

  async defaultResolveTrackSource(track, { signal = null, requireSourceIdentity = false } = {}) {
    throwIfPlaybackAborted(signal);
    if (track?.blob) {
      try {
        throwIfPlaybackAborted(signal);
        const url = this.objectUrl.createObjectURL(track.blob);
        const source = {
          url,
          needsRevoke: true,
          file: track.blob
        };
        if (requireSourceIdentity) {
          const size = Number(track.blob.size);
          const lastModified = Number(track.blob.lastModified ?? track.lastModified ?? 0);
          source.sourceIdentity = loudnessSourceIdentityFor({
            sourceIdentity: { known: true, size, lastModified, kind: "file" }
          });
          source.sourceIdentityVerified = Boolean(source.sourceIdentity);
          source.sourceIdentityAttempted = true;
        }
        return source;
      } catch (error) { throw error; }
    }
    if (typeof this.repository.resolveTrackSource === "function") {
      throwIfPlaybackAborted(signal);
      return this.repository.resolveTrackSource(track, this.objectUrl, { signal, requireSourceIdentity });
    }
    if (track?.folderId && typeof this.repository.listFolders === "function") {
      const folders = await this.repository.listFolders().catch(() => []);
      throwIfPlaybackAborted(signal);
      const folder = folders.find(item => String(item.id) === String(track.folderId));
      if (folder?.handle) {
        let permission = "granted";
        try { permission = await folder.handle.queryPermission({ mode: "read" }); } catch {}
        throwIfPlaybackAborted(signal);
        if (permission !== "granted") {
          throwIfPlaybackAborted(signal);
          try { permission = await folder.handle.requestPermission({ mode: "read" }); }
          catch (error) {
            error.code = permission === "denied" ? "music-permission-denied" : "music-recoverable";
            throw error;
          }
          throwIfPlaybackAborted(signal);
          if (permission !== "granted") {
            const error = new Error(permission === "denied" ? t("music-runtime.folder-denied") : t("music-runtime.folder-access-required"));
            error.code = permission === "denied" ? "music-permission-denied" : "music-recoverable";
            throw error;
          }
        }
        const parts = String(track.relativePath || "").split("/").filter(Boolean);
        let dir = folder.handle;
        for (let index = 0; index < parts.length - 1; index++) {
          throwIfPlaybackAborted(signal);
          dir = await dir.getDirectoryHandle(parts[index]);
          throwIfPlaybackAborted(signal);
        }
        throwIfPlaybackAborted(signal);
        const fileHandle = await dir.getFileHandle(parts[parts.length - 1]);
        throwIfPlaybackAborted(signal);
        const file = await fileHandle.getFile();
        throwIfPlaybackAborted(signal);
        return createFileSystemAccessSource({
          fileHandle,
          file,
          objectUrl: this.objectUrl,
          assertNotAborted: throwIfPlaybackAborted
        });
      }
      if (track.absolutePath || folder?.path) {
        throwIfPlaybackAborted(signal);
        const abs = track.absolutePath || (folder?.path ? `${folder.path}/${track.relativePath}` : track.relativePath);
        const url = tauriConvertFileSrc(abs);
        return { url, needsRevoke: false, file: null, assetPath: abs };
      }
    }
    if (track?.absolutePath) {
      throwIfPlaybackAborted(signal);
      const url = tauriConvertFileSrc(track.absolutePath);
      return { url, needsRevoke: false, file: null, assetPath: track.absolutePath };
    }
    const error = new Error(t("music-runtime.relink-track"));
    error.code = "music-track-error";
    throw error;
  }

  durationSourceIdentity(track, resolved) {
    const file = resolved?.file;
    const identity = resolved && Object.prototype.hasOwnProperty.call(resolved, "sourceIdentity")
      ? normalizeLoudnessSourceIdentity(resolved.sourceIdentity)
      : file
        ? normalizeLoudnessSourceIdentity({
          known: true,
          size: Number(file.size),
          lastModified: Number(file.lastModified ?? track?.lastModified ?? 0),
          kind: "file"
        })
        : normalizeLoudnessSourceIdentity(track?.sourceIdentity || track);
    return {
      size: identity?.size ?? null,
      lastModified: identity?.lastModified ?? null,
      sourceRevision: Math.max(0, Number(track?.sourceRevision) || 0),
      cacheEpoch: Math.max(0, Number(track?.cacheEpoch) || 0)
    };
  }

  async persistTrackDuration(track, duration, {
    sourceSize = null,
    sourceLastModified = null,
    sourceRevision = Math.max(0, Number(track?.sourceRevision) || 0),
    cacheEpoch = Math.max(0, Number(track?.cacheEpoch) || 0),
    signal = null
  } = {}) {
    const value = finiteDuration(duration);
    if (!track || !value || signal?.aborted || this.disposed) return track;
    const existing = this.tracks.find(item => String(item.id) === String(track.id));
    if (!existing || existing.deleted === true || existing.tombstoneAt != null) return track;
    if (Math.max(0, Number(existing.sourceRevision) || 0) !== sourceRevision
      || Math.max(0, Number(existing.cacheEpoch) || 0) !== cacheEpoch) return track;
    const currentIdentity = normalizeLoudnessSourceIdentity(existing.sourceIdentity || existing);
    const currentSize = Number(currentIdentity?.size ?? existing?.size ?? track.size) || 0;
    const currentLastModified = Number(currentIdentity?.lastModified ?? existing?.lastModified ?? track.lastModified) || 0;
    if (
      (sourceSize != null && currentSize !== sourceSize)
      || (sourceLastModified != null && currentLastModified !== sourceLastModified)
      || finiteDuration(existing?.duration) > 0
    ) return track;
    if (signal?.aborted) return track;
    let persisted = true;
    try {
      const updated = await this.updateCatalogTracks([{
        id: existing.id,
        duration: value,
        expectedSourceRevision: sourceRevision,
        expectedCacheEpoch: cacheEpoch
      }], {
        signal,
        timeoutMs: MUSIC_PERSIST_TIMEOUT_MS
      });
      if (updated === 0) return track;
    } catch {
      if (signal?.aborted || this.disposed) return track;
      persisted = false;
    }
    if (signal?.aborted || this.disposed) return track;
    const live = this.tracks.find(item => String(item.id) === String(track.id));
    if (!live || live.deleted === true || live.tombstoneAt != null
      || Math.max(0, Number(live.sourceRevision) || 0) !== sourceRevision
      || Math.max(0, Number(live.cacheEpoch) || 0) !== cacheEpoch) return track;
    if (!persisted) {
      live.duration = value;
      this.markCatalogChanged();
    }
    if (live !== track) track.duration = live.duration;
    if (!persisted) return track;
    return track;
  }

  async ensureTrackDuration(track, resolved, {
    timeoutMs = 8000,
    failOnTimeout = false,
    signal = null,
    sourceSize = null,
    sourceLastModified = null,
    sourceRevision = Math.max(0, Number(track?.sourceRevision) || 0),
    cacheEpoch = Math.max(0, Number(track?.cacheEpoch) || 0)
  } = {}) {
    throwIfPlaybackAborted(signal);
    if (!track || Number(track.duration) > 0) return track;
    let duration = 0;
    try {
      if (resolved?.file) {
        const tmpUrl = this.objectUrl.createObjectURL(resolved.file);
        try {
          const probed = await probeAudioDuration(tmpUrl, timeoutMs, signal);
          duration = finiteDuration(probed?.duration);
        } finally {
          try { this.objectUrl.revokeObjectURL(tmpUrl); } catch {}
        }
      } else if (resolved?.assetPath || resolved?.url) {
        const url = resolved?.url || null;
        if (url) {
          try {
            const probed = await probeAudioDuration(url, timeoutMs, signal);
            duration = finiteDuration(probed?.duration);
          } catch (error) {
            if (isAbortError(error)) throw error;
            if (failOnTimeout && error?.code === "music-timeout") throw error;
          }
        }
      }
    } catch (error) {
      if (isAbortError(error)) throw error;
      if (failOnTimeout && error?.code === "music-timeout") throw error;
    }
    return this.persistTrackDuration(track, duration, { sourceSize, sourceLastModified, sourceRevision, cacheEpoch, signal });
  }

  async runTrackDurationProbe(track, resolved, handle, { timeoutMs = 8000, signal = null } = {}) {
    throwIfPlaybackAborted(signal);
    if (!track || finiteDuration(track.duration) > 0) return track;
    const source = this.durationSourceIdentity(track, resolved);
    const activeDuration = await waitForMediaDuration(handle?.element, timeoutMs, signal);
    if (activeDuration > 0) {
      const live = this.tracks.find(item => String(item.id) === String(track.id));
      if (!live || live.deleted === true || live.tombstoneAt != null) return track;
      const liveIdentity = normalizeLoudnessSourceIdentity(live.sourceIdentity || live);
      const openedIdentity = resolved?.sourceIdentityVerified === true
        ? normalizeLoudnessSourceIdentity(resolved.sourceIdentity)
        : resolved?.file
          ? loudnessSourceIdentityFor(live, { file: resolved.file })
          : source.size != null || source.lastModified != null
            ? normalizeLoudnessSourceIdentity({ known: true, size: source.size, lastModified: source.lastModified, kind: resolved?.transport || "file" })
            : null;
      if (liveIdentity && openedIdentity && !loudnessSourceIdentitiesEqual(liveIdentity, openedIdentity)) return track;
      const liveSourceRevision = Math.max(0, Number(live.sourceRevision) || 0);
      const liveCacheEpoch = Math.max(0, Number(live.cacheEpoch) || 0);
      return this.persistTrackDuration(track, activeDuration, {
        sourceSize: source.size,
        sourceLastModified: source.lastModified,
        sourceRevision: liveSourceRevision,
        cacheEpoch: liveCacheEpoch,
        signal
      });
    }
    if (signal?.aborted) throw playbackAbortError();
    // The active media element is the authoritative duration source while it
    // is playing. Do not launch a second metadata fetch against the same NAS,
    // USB, or loopback stream when its metadata is merely slow to arrive.
    // While a real foreground media element is active, never start a second
    // metadata read against the same file/stream. Its own metadata event
    // remains authoritative. Virtual/headless handles have no media I/O and
    // may use the bounded fallback probe for compatibility.
    if (this.activeTrackId === track.id && this.handle === handle && typeof handle?.element?.addEventListener === "function") return track;
    return this.ensureTrackDuration(track, resolved, {
      timeoutMs,
      failOnTimeout: false,
      signal,
      sourceSize: source.size,
      sourceLastModified: source.lastModified,
      sourceRevision: source.sourceRevision,
      cacheEpoch: source.cacheEpoch
    });
  }

  scheduleTrackDurationProbe(track, resolved, handle, { timeoutMs = 8000 } = {}) {
    if (!track || finiteDuration(track.duration) > 0 || this.disposed) return null;
    const trackId = String(track.id);
    const existing = this.durationProbeTasks.get(trackId);
    if (existing) {
      if (!existing.controller.signal.aborted) return existing.promise;
      this.durationProbeTasks.delete(trackId);
    }
    const controller = new AbortController();
    const task = { trackId, controller, promise: null };
    // This is optional post-commit metadata. It has its own cancellation
    // owner and must not make already stable playback look like cleanup.
    task.promise = this.runTrackDurationProbe(track, resolved, handle, { timeoutMs, signal: controller.signal })
      .catch(() => null)
      .finally(() => {
        if (this.durationProbeTasks.get(trackId) === task) this.durationProbeTasks.delete(trackId);
      });
    this.durationProbeTasks.set(trackId, task);
    return task.promise;
  }

  cancelTrackDurationProbe(trackId) {
    const task = trackId == null ? null : this.durationProbeTasks.get(String(trackId));
    if (!task) return false;
    task.controller.abort();
    return true;
  }

  playCurrent(options = {}) {
    if (this.disposed || this.rejectTimedOutIo()) return Promise.resolve(false);
    const floorReservation = options.floorNavigationReservationId == null
      ? null
      : this.floorNavigationReservations.get(String(options.floorNavigationReservationId));
    // An explicit Floor reservation id is an ownership claim, not a hint. If
    // the reservation disappeared (cancel, newer request, OFF/stop teardown),
    // this call must be refused instead of falling through to an ordinary
    // manual playback of the selected track.
    if (options.floorNavigationReservationId != null && String(options.floorNavigationReservationId) !== ""
      && !floorReservation) {
      this.reportPlaybackStage("floor-owner-missing", null, {
        reservationId: String(options.floorNavigationReservationId),
        source: options.source || "floor"
      });
      return Promise.resolve(false);
    }
    let demand = null;
    if (floorReservation) {
      const owner = {
        lifecycleEpoch: floorReservation.lifecycleEpoch,
        runEpoch: floorReservation.runEpoch,
        transitionId: floorReservation.transitionId,
        selectionRevision: floorReservation.selectionRevision,
        targetFloor: floorReservation.targetFloor
      };
      const purpose = floorReservation.state === "COMMITTED" ? "existing-request" : "floor-preparation";
      if (!this.floorNavigationReservationIsLive(floorReservation)
        || !this.evaluatePlaybackAuthority({ purpose, source: options.source, owner })) {
        return Promise.resolve(false);
      }
      demand = this.playbackDemand;
      if (!demand || demand.id !== floorReservation.demandId) return Promise.resolve(false);
    } else {
      demand = this.authorizeNewPlaybackPlan({
        source: options.source || "play",
        explicit: Boolean(options.explicitAction),
        demandId: options.demandId ?? null
      });
    }
    if (!demand) return Promise.resolve(false);
    options = { ...options, demandId: demand.id };
    const track = floorReservation
      ? this.tracks.find(item => String(item.id) === String(floorReservation.candidateId))
      : this.currentTrack();
    if ((!this.settings.enabled && !this.desiredEnabled) || !track) return Promise.resolve(false);
    if (!options.plannedCandidate) {
      const plan = this.planRecovery({
        selectedTrackId: track.id,
        trigger: options.source || "play",
        includeSelected: true,
        forceTrackIds: options.userInitiated ? [track.id] : []
      });
      if (!plan.candidateIds.includes(String(track.id))) {
        if (plan.retryAt != null) this.scheduleRecoveryRetry(plan.retryAt);
        if (!plan.candidateIds.length) return Promise.resolve(false);
        return this.startEnabledPlaylist({
          ...options,
          source: options.source || "play",
          forceTrackIds: options.userInitiated ? [track.id] : []
        });
      }
    }
    // Foreground playback owns the shared file/decode budget from the moment
    // the user requests it. Background analysis and metadata probes are
    // cancelled before source resolution can begin a competing read.
    this.foregroundCleanupReleaseWhenIdle = false;
    this.foregroundPlaybackRequested = true;
    this.setForegroundPlaybackAdmission(true);
    this.cancelBackgroundWorkForPlayback();
    if (!options.force && this.handle && this.activeTrackId === track.id && !this.pendingPlayback) {
      if (this.releaseStablePlaybackAdmission()) this.notifyPlaybackIdle();
      return Promise.resolve(true);
    }
    try { this.onPlaybackStart?.(); } catch { /* foreground transition callbacks never affect playback */ }
    const sessionId = options.sessionId || ++this.playSessionSequence;
    if (this.pendingPlayback?.trackId === track.id && this.pendingPlayback.sessionId === sessionId) return this.pendingPlayback.promise;
    if (this.pendingPlayback) {
      this.cancelPendingPlayback({ reason: "superseded", preserveForeground: true, suppressIdle: true }).catch(() => {});
    }
    this.playGeneration += 1;
    this.operationEpoch += 1;
    this.cancelResumeOperation({ pause: true });
    this.foregroundPlaybackRequested = true;
    let prefetchedSource = options.resolvedSource || null;
    let prefetchTask = null;
    if (floorReservation && !prefetchedSource) {
      // Reuse a ready prefetched source or hand the still-running Phase A task
      // to this new attempt. The attempt owns the fresh 60-second deadline;
      // Phase A never owns a playback deadline.
      prefetchedSource = this.takePrefetchedSource(floorReservation, track);
      if (!prefetchedSource && floorReservation.prefetchState === "pending"
        && floorReservation.prefetchTask) {
        prefetchTask = floorReservation.prefetchTask;
      }
    }
    const performanceTrace = options.performanceTrace || this.performanceDiagnostics.begin({
      source: options.source || "manual",
      trackId: track.id,
      requireCommit: true
    });
    const pending = {
      id: ++this.playRequestSequence,
      sessionId,
      source: options.source || "manual",
      modal: Boolean(options.modal),
      modalOwnerId: null,
      hostWaiter: null,
      hostOutcome: null,
      enableIntent: Boolean(options.enableIntent),
      userInitiated: Boolean(options.userInitiated),
      retainForegroundOnFailure: Boolean(options.retainForegroundOnFailure),
      trackId: track.id,
      startedAt: Number(options.startedAt) || Date.now(),
      generation: this.playGeneration,
      operationEpoch: this.operationEpoch,
      lifecycleEpoch: this.lifecycleEpoch,
      runEpoch: this.hostFacts?.runEpoch ?? null,
      demandId: this.playbackDemand?.id ?? options.demandId ?? null,
      floorNavigationReservationId: floorReservation?.id ?? null,
      targetFloor: floorReservation?.targetFloor ?? null,
      generationRequestId: floorReservation?.generationRequestId ?? null,
      floorTransitionId: Number(options.floorTransitionId ?? floorReservation?.transitionId) || null,
      explicitDemand: Boolean(this.playbackDemand?.explicit),
      selectionRevision: this.userSelectionRevision,
      hostOwner: Object.freeze({
        lifecycleEpoch: this.lifecycleEpoch,
        runEpoch: this.hostFacts?.runEpoch ?? null,
        floorId: this.hostFacts?.committedFloorId ?? null,
        transitionId: floorReservation?.transitionId ?? this.hostFacts?.transitionId ?? null,
        selectionRevision: this.userSelectionRevision,
        demandId: this.playbackDemand?.id ?? options.demandId ?? null
      }),
      confirmedFloorKey: options.confirmedFloorKey == null ? null : String(options.confirmedFloorKey),
      deadlineAt: this.monotonicNow() + MUSIC_ATTEMPT_DEADLINE_MS,
      deadlineTimer: null,
      scope: null,
      lastOutcome: null,
      outcomes: [],
      state: "loading",
      errorClassification: null,
      controller: null,
      attempt: 0,
      resolved: null,
      resolvedSource: prefetchedSource,
      prefetchTask,
      transportFallbackUsed: Boolean(options.transportFallbackUsed),
      performanceTrace,
      resolve: null,
      promise: null,
      workPromises: new Set(),
      playbackDrainReservation: false,
      playbackDrainWaiter: null,
      trackWork: null,
      waitForCleanup: null,
      appliedNormalizationGainDb: null
    };
    this.createPendingPromise(pending);
    pending.requiresFreshNormalizationIdentity = Boolean(
      this.settings.normalization?.enabled
      && isLoudnessAnalysisFresh(track, track.loudnessAnalysis)
    );
    pending.identityVerificationAttempted = false;
    pending.recoveryAttempt = Math.max(0, Math.floor(Number(options.recoveryAttempt) || 0));
    pending.trackWork = operation => {
      const tracked = Promise.resolve(operation).catch(() => {});
      pending.workPromises.add(tracked);
      tracked.then(
        () => pending.workPromises.delete(tracked),
        () => pending.workPromises.delete(tracked)
      );
      return tracked;
    };
    pending.waitForCleanup = () => Promise.all([...pending.workPromises]);
      this.pendingPlayback = pending;
    pending.deadlineTimer = this.setTimer(() => this.expirePendingPlayback(pending), MUSIC_ATTEMPT_DEADLINE_MS);
    this.notifyLoading();
    this.startForegroundPlaybackAttempt(pending);
    return pending.promise;
  }

  async runPlaybackAttempt(pending, leaseSignal = null) {
    const track = this.tracks.find(item => item.id === pending.trackId);
    if (!track || this.pendingPlayback !== pending || this.disposed) return;
    const attempt = ++pending.attempt;
    const scope = new OperationScope({
      id: ++this.attemptSequence,
      generation: pending.generation,
      deadlineAt: pending.deadlineAt,
      now: this.monotonicNow,
      setTimer: this.setTimer,
      clearTimer: this.clearTimer
    });
    pending.scope = scope;
    const controller = scope.controller;
    const abortFromLease = () => scope.cancel("foreground-lease-aborted");
    leaseSignal?.addEventListener?.("abort", abortFromLease, { once: true });
    if (leaseSignal?.aborted) abortFromLease();
    if (this.monotonicNow() >= pending.deadlineAt) {
      this.expirePendingPlayback(pending);
      leaseSignal?.removeEventListener?.("abort", abortFromLease);
      return;
    }
    pending.state = "loading";
    pending.errorClassification = null;
    pending.waitingReason = null;
    this.reportPlaybackStage("attempt-start", pending, { source: pending.source });
    this.notifyLoading();
    let resolved = pending.resolvedSource || null;
    pending.resolvedSource = null;
    let handle = null;
    try {
      if (!resolved && pending.prefetchTask) {
        // Phase C inherits the still-running Phase A acquisition for this
        // transition. It is bounded by the prefetch's own deadline and by this
        // attempt's abort; a failed/slow prefetch simply falls through to a
        // fresh source resolution inside the new attempt.
        const reservation = pending.floorNavigationReservationId == null
          ? null
          : this.floorNavigationReservations.get(String(pending.floorNavigationReservationId));
        const prefetchTask = pending.prefetchTask;
        pending.prefetchTask = null;
        this.reportPlaybackStage("source-prefetch-await-start", pending);
        let prefetched = null;
        try {
          prefetched = await this.awaitPendingPlaybackOperation(pending, () => prefetchTask, controller.signal);
        } catch (error) {
          if (controller.signal.aborted) throw error;
          prefetched = null;
        }
        if (!this.pendingOwnerIsLive(pending, attempt, scope, "playback-owner-rejected")) {
          this.abandonStaleAttempt(pending, scope, "stale-after-prefetch");
          return;
        }
        if (prefetched?.outcome === "READY" && reservation) {
          resolved = this.takePrefetchedSource(reservation, track);
        }
        if (!resolved) {
          this.reportPlaybackStage("source-prefetch-await-fallback", pending, {
            reason: prefetched?.reason || "prefetch-not-ready"
          });
        }
        throwIfPlaybackAborted(controller.signal);
      }
      if (!resolved) {
        const resolver = this.resolveTrackSource || this.defaultResolveTrackSource.bind(this);
        this.performanceDiagnostics.mark(pending.performanceTrace, "resolveTrackSource start");
        this.reportPlaybackStage("source-resolve-start", pending);
        try {
          resolved = await this.awaitPendingPlaybackOperation(pending,
            signal => resolver(track, {
              signal,
              purpose: "playback",
              requireSourceIdentity: pending.requiresFreshNormalizationIdentity
            }),
            controller.signal,
            lateResolved => this.revokeUrl(lateResolved?.url, Boolean(lateResolved?.needsRevoke))
          );
        } finally {
          this.performanceDiagnostics.mark(pending.performanceTrace, "resolveTrackSource end");
          this.reportPlaybackStage("source-resolve-end", pending, {
            transport: String(resolved?.transport || "unknown"),
            hasSource: Boolean(resolved?.url)
          });
        }
      }
      throwIfPlaybackAborted(controller.signal);
      if (!this.pendingOwnerIsLive(pending, attempt, scope, "playback-owner-rejected")) {
        this.revokeUrl(resolved?.url, Boolean(resolved?.needsRevoke));
        this.abandonStaleAttempt(pending, scope, "stale-after-source");
        return;
      }
      pending.resolved = resolved;
      if (!resolved?.url) {
        const error = new Error(t("music-runtime.track-unplayable", { track: String(track.relativePath || track.name) }));
        error.code = "music-track-error";
        throw error;
      }
      // Keep source identity current for normalization immediately; the
      // supplementary IndexedDB metadata write must not delay playback.
      if (pending.floorNavigationReservationId == null) {
        pending.trackWork(this.registerForegroundCleanup(
          this.updateResolvedTrackMetadata(track, resolved, { signal: controller.signal })
        ));
      }
      throwIfPlaybackAborted(controller.signal);
      this.performanceDiagnostics.setTransport?.(pending.performanceTrace, resolved.transport || (resolved.streamToken ? "loopback-http-stream" : resolved.assetPath ? "asset-protocol" : "unknown"));
      if (resolved?.assetPath || resolved?.streamToken || String(resolved.url).startsWith("asset:") || String(resolved.url).startsWith("http://127.0.0.1:")) {
        this.performanceDiagnostics.mark(pending.performanceTrace, "convertFileSrc complete");
      }
      while (true) {
        resolved = await this.tracePendingNormalization(pending, track, resolved, controller.signal);
        if (!this.pendingOwnerIsLive(pending, attempt, scope, "playback-owner-rejected")) {
          this.abandonStaleAttempt(pending, scope, "stale-before-backend");
          return;
        }
        await this.reservePlaybackDrainCapacity(pending, controller.signal);
        if (!this.pendingOwnerIsLive(pending, attempt, scope, "playback-owner-rejected")) {
          this.releasePlaybackDrainReservation(pending);
          this.abandonStaleAttempt(pending, scope, "stale-before-backend");
          return;
        }
        pending.appliedNormalizationGainDb = null;
        this.performanceDiagnostics.mark(pending.performanceTrace, "backend.play start");
        this.reportPlaybackStage("backend-play-start", pending, {
          transport: String(resolved?.transport || "unknown")
        });
        try {
          handle = await this.awaitPendingPlaybackOperation(pending,
            signal => {
              pending.backendPlayOperationPending = true;
              let play;
              try {
                play = this.backend.play(resolved.url, {
                  bus: "user-music", loop: false, volume: 1, trackNormalizationGainDb: pending.normalizationGainDb,
                  normalizationLease: pending.sourceLease,
                  playbackGeneration: pending.generation,
                  fadeIn: playbackFadeForSource(pending.source), fadeOut: playbackFadeForSource(pending.source), signal,
                  onEvent: (event, details) => {
                    this.performanceDiagnostics.mark(pending.performanceTrace, event);
                    this.performanceDiagnostics.recordPlayback?.(pending.performanceTrace, event, details);
                  },
                  onEnded: handle => this.onAttemptHandleTerminal(pending, attempt, handle, "ended"),
                  onError: handle => this.onAttemptHandleTerminal(pending, attempt, handle, "error"),
                  onLost: (handle, reason) => this.onAttemptHandleTerminal(pending, attempt, handle, reason || "lost")
                });
              } catch (error) {
                pending.backendPlayOperationPending = false;
                throw error;
              }
              return Promise.resolve(play).finally(() => { pending.backendPlayOperationPending = false; });
            },
            controller.signal,
            lateHandle => this.trackStaleHandleCleanup(lateHandle, "late-backend-handle", {
              pending,
              url: resolved?.url,
              needsRevoke: Boolean(resolved?.needsRevoke),
              trackId: track.id,
              generation: pending.generation
            })
          );
          break;
        } catch (error) {
          const fallback = resolved?.fallback;
          if (!fallback || pending.transportFallbackUsed || controller.signal.aborted) throw error;
          pending.transportFallbackUsed = true;
          this.performanceDiagnostics.mark(pending.performanceTrace, "transport fallback");
          this.revokeUrl(resolved?.url, Boolean(resolved?.needsRevoke));
          resolved = fallback;
          handle = null;
          this.performanceDiagnostics.setTransport?.(pending.performanceTrace, resolved.transport || "asset-protocol");
        }
      }
      this.performanceDiagnostics.mark(pending.performanceTrace, "element.play() resolved");
      this.reportPlaybackStage("backend-play-resolved", pending);
      this.reportPlaybackStage("media-start", pending, {
        hasElement: Boolean(handle?.element),
        mediaReady: Boolean(handle?.element?.paused === false)
      });
      if (!handle) {
        this.reportPlaybackStage("media-handle-validation-failed", pending, { reason: "missing-handle" });
        const error = new Error(t("music-runtime.track-unplayable", { track: String(track.relativePath || track.name) }));
        error.code = "music-track-error";
        throw error;
      }
      if (pending.earlyHandleTerminal?.attempt === attempt) {
        this.reportPlaybackStage("media-handle-validation-failed", pending, { reason: "early-terminal" });
        const error = handle.error || new Error(t("music-runtime.early-handle-ended", { reason: String(pending.earlyHandleTerminal.reason) }));
        error.code ||= "music-track-error";
        throw error;
      }
      if (pending.sourceMetadataUpdate) await this.waitForOwnSourceMetadata(pending, controller.signal);
      if (!this.pendingOwnerIsLive(pending, attempt, scope, "post-play-owner-rejected")) {
        this.trackStaleHandleCleanup(handle, "stale-or-dead-after-play", {
          pending, url: resolved?.url, needsRevoke: Boolean(resolved?.needsRevoke), trackId: track.id, generation: pending.generation
        });
        this.abandonStaleAttempt(pending, scope, "stale-after-play");
        return;
      }
      if (!this.isHandleAlive(handle)) {
        this.reportPlaybackStage("media-handle-validation-failed", pending, { reason: "dead-handle" });
        const error = new Error(t("music-runtime.handle-ended"));
        error.code = "music-track-error";
        throw error;
      }
      resolved = await this.tracePendingNormalization(pending, track, resolved, controller.signal);
      if (!this.pendingOwnerIsLive(pending, attempt, scope, "pre-commit-owner-rejected")) {
        this.trackStaleHandleCleanup(handle, "stale-or-dead-before-commit", {
          pending, url: resolved?.url, needsRevoke: Boolean(resolved?.needsRevoke), trackId: track.id, generation: pending.generation
        });
        this.abandonStaleAttempt(pending, scope, "stale-before-commit");
        return;
      }
      if (!this.isHandleAlive(handle)) {
        this.reportPlaybackStage("media-handle-validation-failed", pending, { reason: "dead-handle" });
        const error = new Error(t("music-runtime.handle-ended"));
        error.code = "music-track-error";
        throw error;
      }
      let gainAck = handle.normalizationGainAck;
      if (Number(gainAck?.gainDb) !== Number(pending.normalizationGainDb)) {
        try {
          gainAck = this.backend.setTrackNormalizationGain?.(handle, pending.normalizationGainDb, {
            rampSeconds: TRACK_NORMALIZATION_RAMP_SECONDS,
            lease: pending.sourceLease,
            playbackGeneration: pending.generation
          });
        } catch { gainAck = null; }
      }
      if (this.normalizationAckMatches(gainAck, handle, pending.normalizationGainDb, pending.sourceLease, pending.generation)) {
        pending.appliedNormalizationGainDb = pending.normalizationGainDb;
      }
      if (this.monotonicNow() >= pending.deadlineAt) {
        this.trackStaleHandleCleanup(handle, "attempt-timeout", {
          pending, url: resolved?.url, needsRevoke: Boolean(resolved?.needsRevoke), trackId: track.id, generation: pending.generation
        });
        this.expirePendingPlayback(pending);
        return;
      }
      await this.commitPlayback(pending, track, resolved, handle, scope);
      // A test/headless or partially-supported backend may return a virtual
      // handle without an HTMLMediaElement event stream. Close its opt-in
      // diagnostic trace synthetically after the commit; real Web Audio
      // handles finish from the native `playing` event.
      if (!handle.element) this.performanceDiagnostics.mark(pending.performanceTrace, "playing");
      // Duration is optional metadata. Start it only after playback has been
      // committed so probe latency cannot affect Loading or track fallback.
      if (this._handle === handle && this.activeTrackId === track.id && this.isHandleAlive(handle)) {
        this.scheduleTrackDurationProbe(track, resolved, handle);
        if (this.releaseStablePlaybackAdmission()) this.notifyPlaybackIdle();
      }
    } catch (error) {
      if (handle && this._handle !== handle) {
        this.trackStaleHandleCleanup(handle, "attempt-error", {
          pending, url: resolved?.url, needsRevoke: Boolean(resolved?.needsRevoke), trackId: track.id, generation: pending.generation
        });
      } else if (resolved && !pending.backendPlayOperationPending) {
        this.revokeUrl(resolved.url, Boolean(resolved.needsRevoke));
      }
      if (!handle && !scope.cancelled && !pending.backendPlayOperationPending) this.releasePlaybackDrainReservation(pending);
      if (this.pendingPlayback !== pending || pending.attempt !== attempt || pending.scope !== scope) {
        if (!scope.settled) this.settleAttempt(pending, scope, scope.cancelReason === "attempt-timeout" ? "TIMED_OUT" : "CANCELLED", { reason: scope.cancelReason || "stale-attempt" });
        return;
      }
      pending.resolved = null;
      if (scope.settled) return;
      const externalAbort = isAbortError(error) && !scope.cancelled;
      const earlyTerminal = pending.earlyHandleTerminal?.attempt === attempt ? pending.earlyHandleTerminal : null;
      const failureDecision = classifyMusicFailure(error, { transport: musicSourceTransport(resolved) });
      const contextRecoverable = !earlyTerminal && isGenuineContextInterruption(
        error,
        resolved,
        Boolean(this.backend.metrics?.()?.contextInterrupted)
      );
      const classification = earlyTerminal
        ? "track"
        : externalAbort || failureDecision.kind === "cancelled"
          ? "interrupted"
          : contextRecoverable || (failureDecision.scope === "operation" && failureDecision.retryable)
            ? "recoverable"
            : "track";
      if (scope.cancelled && !earlyTerminal) {
        const outcome = scope.cancelReason === "attempt-timeout" ? "TIMED_OUT" : "CANCELLED";
        this.settleAttempt(pending, scope, outcome, { reason: scope.cancelReason });
        if (this.pendingPlayback === pending) {
          this.pendingPlayback = null;
          this.notifyLoading();
          this.settlePending(pending, outcome);
        }
        if (this._handle && !this.pendingPlayback) {
          this.releaseStablePlaybackAdmission();
        } else if (!this._handle && !this.pendingPlayback && !this.foregroundCleanupOwners.size) {
          this.foregroundPlaybackRequested = false;
          this.setForegroundPlaybackAdmission(false);
          this.notifyPlaybackIdle();
        }
        return;
      }
      this.lastError = String(error?.message || error || t("music-runtime.track-unplayable", { track: String(track.relativePath || track.name) }));
      if (externalAbort || classification === "interrupted") {
        this.settleAttempt(pending, scope, "INTERRUPTED", { reason: "external-abort" });
        this.pendingPlayback = null;
        this.notifyLoading();
        this.settlePending(pending, "INTERRUPTED");
        if (this._handle) {
          this.releaseStablePlaybackAdmission();
        } else if (!this.foregroundCleanupOwners.size) {
          this.foregroundPlaybackRequested = false;
          this.setForegroundPlaybackAdmission(false);
          this.notifyPlaybackIdle();
        }
        return;
      }
      pending.state = classification === "recoverable" ? "recoverable" : "track-error";
      pending.errorClassification = classification === "recoverable" ? failureDecision.code : classification;
      pending.waitingReason = classification === "recoverable"
        ? error?.name === "NotAllowedError" ? "WAITING_FOR_USER" : "WAITING_FOR_SOURCE"
        : null;
      this.reportPlaybackStage(classification === "recoverable" ? "attempt-recoverable" : "attempt-failed", pending, {
        classification: String(classification),
        code: String(failureDecision.code || "unknown")
      });
      this.notifyLoading();
      if (classification === "recoverable") {
        this.settleAttempt(pending, scope, "INTERRUPTED", { reason: pending.waitingReason || "recoverable" });
        this.settlePending(pending, "INTERRUPTED", { keepForRetry: true });
        return;
      }
      this.settleAttempt(pending, scope, "FAILED", { reason: earlyTerminal?.reason || classification });
      const healthError = earlyTerminal
        ? Object.assign(new Error(t("music-runtime.playback-handle-error")), { code: "MUSIC-TRACK-ERROR" })
        : error;
      const healthFailure = this.recoveryPlanner.recordFailure({
        rootId: track.folderId,
        trackId: track.id,
        sourceRevision: track.sourceRevision,
        error: healthError,
        transport: musicSourceTransport(resolved),
        now: this.monotonicNow()
      });
      if (healthFailure.decision.kind === "terminal") this.failedTrackIds.add(track.id);
      else this.failedTrackIds.delete(track.id);
      // Keep the failed track and the failed attempt distinct from the next
      // selection. The record is cleared by a successful commit, an explicit
      // retry of the same track, or a new explicit selection.
      this.recordPlaybackFailure({
        pending,
        track,
        decision: healthFailure.decision,
        classification,
        attemptId: pending.id
      });
      this.reconcileNavigationCandidates();
      this.availability = "recovering";
      this.performanceDiagnostics.cancel(pending.performanceTrace);
      this.pendingPlayback = null;
      this.notifyLoading();
      this.settlePending(pending, "FAILED");
      this.tryDeferredFloorFallback(pending);
      if (!this.handle && !this.pendingPlayback) {
        // A terminal attempt failure has no active or pending owner left.
        // Release the foreground lease so deferred background work can
        // resume instead of remaining blocked forever.
        if (pending.retainForegroundOnFailure && this.desiredEnabled && !this.disposed) {
          this.foregroundPlaybackRequested = true;
          this.setForegroundPlaybackAdmission(true);
        } else if (this.foregroundCleanupOwners.size) {
          this.foregroundPlaybackRequested = true;
          this.setForegroundPlaybackAdmission(true);
        } else if (this._handle) {
          this.releaseStablePlaybackAdmission();
        } else {
          this.foregroundPlaybackRequested = false;
          this.setForegroundPlaybackAdmission(false);
          this.notifyPlaybackIdle();
        }
      }
    }
    finally {
      leaseSignal?.removeEventListener?.("abort", abortFromLease);
    }
  }

  onAttemptHandleTerminal(pending, attempt, handle, reason = "lost") {
    if (!handle) return false;
    if (this._handle === handle) {
      if (reason === "ended") this.onTrackEnded(handle).catch(() => {});
      else this.onTrackError(handle).catch(() => {});
      return true;
    }
    if (this.pendingPlayback !== pending || pending.attempt !== attempt || this.disposed) return false;
    if (pending.scope?.cancelled && !String(pending.scope.cancelReason || "").startsWith("backend-")) return false;
    pending.earlyHandleTerminal = { attempt, reason };
    pending.scope?.cancel(`backend-${reason}`);
    return true;
  }

  trackStaleHandleCleanup(handle, reason = "stale-handle", { pending = null, url = null, needsRevoke = false, trackId = null, generation = null } = {}) {
    if (!handle || this._handle === handle) return Promise.resolve(false);
    const existing = this.playbackDrainOwners.get(handle);
    const owner = existing?.owner || this.createPlaybackOwner(handle, {
      trackId: trackId ?? handle.musicTrackId ?? null,
      url: url ?? handle.musicUrl ?? null,
      needsRevoke,
      generation: generation ?? handle.musicHandleGeneration ?? null
    });
    if (existing) return this.requestPlaybackDrainStop(existing, { immediate: true, reason });
    return this.startPlaybackDrain(owner, {
      pending,
      immediate: true,
      reason
    });
  }

  async commitPlayback(pending, track, resolved, handle, scope = pending.scope) {
    if (!this.pendingOwnerIsLive(pending, pending.attempt, scope, "pre-commit-owner-rejected")) {
      throw playbackAbortError("Playback owner is no longer live");
    }
    if (!this.isHandleAlive(handle)) {
      this.reportPlaybackStage("media-handle-validation-failed", pending, { reason: "dead-handle" });
      throw playbackAbortError("Playback handle is no longer live");
    }
    this.reportPlaybackStage("commit-start", pending);
    const oldHandle = this._handle;
    const oldTrackId = this.activeTrackId;
    const oldOwner = oldHandle && oldHandle !== handle
      ? (this.activePlaybackOwner?.handle === oldHandle
        ? this.activePlaybackOwner
        : this.createPlaybackOwner(oldHandle, {
          trackId: oldTrackId,
          url: this.currentUrl,
          needsRevoke: this.currentUrlNeedsRevoke,
          generation: this.activeHandleGeneration
        }))
      : null;
    if (oldHandle && oldHandle !== handle) this.cancelTrackDurationProbe(oldTrackId);
    if (oldHandle && oldHandle !== handle) {
      this.invalidatePhysicalStart(oldHandle, "active-handle-replaced");
      this.cancelResumeOperation({ pause: true, reason: "active-handle-replaced" });
    }
    if (oldHandle && oldHandle !== handle) {
      this.mediaStartReceipts.delete(oldHandle);
      this.clearGestureWaitOwner();
    }
    if (oldOwner) {
      this.preemptRetiringPlayback("new-playback-commit");
      this.activePlaybackOwner = null;
      this.retiringPlayback = oldOwner;
      this.startPlaybackDrain(oldOwner, {
        pending,
        fadeOut: playbackFadeForSource(pending.source),
        reason: "playback-replaced"
      });
    } else this.releasePlaybackDrainReservation(pending);
    this.activeHandleGeneration += 1;
    handle.musicHandleGeneration = this.activeHandleGeneration;
    handle.musicTrackId = String(track.id);
    handle.musicUrl = String(resolved.url);
    handle.musicUrlNeedsRevoke = Boolean(resolved.needsRevoke);
    this.mediaPauseObservation = null;
    this.resumeOutcome = null;
    this.activePlaybackOwner = this.createPlaybackOwner(handle, {
      trackId: track.id,
      url: resolved.url,
      needsRevoke: Boolean(resolved.needsRevoke),
      generation: this.activeHandleGeneration
    });
    this.handle = handle;
    pending.committedHandle = handle;
    this.acquireMediaOutputAuthority(handle, { trigger: "playback-commit", demandId: pending.demandId });
    const contextSnapshot = this.audioContextSnapshot();
    if (handle.element?.paused === false) {
      this.mediaStartReceipts.set(handle, Object.freeze({
        operationId: `initial:${pending.id}`,
        handleGeneration: this.activeHandleGeneration,
        physicalValidity: this.mediaStartValidityEpoch(handle),
        contextIdentity: contextSnapshot.identity,
        contextGeneration: contextSnapshot.generation,
        status: "ready",
        value: true
      }));
    } else if (!handle.element && this.backend.mediaStartRequired === false) {
      this.mediaStartReceipts.set(handle, Object.freeze({
        operationId: `initial:${pending.id}`,
        handleGeneration: this.activeHandleGeneration,
        physicalValidity: this.mediaStartValidityEpoch(handle),
        contextIdentity: contextSnapshot.identity,
        contextGeneration: contextSnapshot.generation,
        status: "ready",
        value: true
      }));
    }
    this.activeTrackId = track.id;
    this.activeSourceLease = pending.sourceLease || createSourceLease(track, resolved);
    this.activeResolvedSource = resolved;
    this.analysisJobScheduler.eligibilityChanged();
    this.currentUrl = resolved.url;
    this.currentUrlNeedsRevoke = Boolean(resolved.needsRevoke);
    this.trackNormalizationGainDb = 0;
    this.desiredNormalizationGainDb = Number(pending.normalizationGainDb) || 0;
    handle.musicTransport = musicSourceTransport(resolved) || "unknown";
    handle.musicTransitionId = pending.floorTransitionId == null ? null : Number(pending.floorTransitionId);
    handle.musicFallback = resolved.fallback || null;
    handle.musicFailureProbe = typeof resolved.probeNativeFailure === "function"
      ? resolved.probeNativeFailure
      : null;
    handle.musicFallbackAttempted = Boolean(pending.transportFallbackUsed);
    handle.musicRecoveryAttempts = pending.recoveryAttempt;
    const initialMediaReady = Boolean(this.mediaStartReceipt(handle));
    const initialReady = initialMediaReady && contextSnapshot.ready && !this.mediaPauseRequired;
    this.playing = initialReady;
    this.availability = "available";
    this.clearRecoveryTimer();
    this.recoveryPlanner.markHealthy(track.folderId, { trackId: track.id, sourceRevision: track.sourceRevision });
    this.reconcileNavigationCandidates();
    this.performanceDiagnostics.mark(pending.performanceTrace, "commitPlayback");
    this.lastError = null;
    this.clearPlaybackFailure(track.id);
    this.failedTrackIds.delete(track.id);
    this.pendingPlayback = null;
    pending.hostOutcome = initialReady ? "COMMITTED" : "WAITING";
    this.lastHostOutcome = initialReady ? "COMMITTED" : "WAITING";
    if (initialReady) {
      const owner = this.currentResumeOwner(handle, "initial-playback", Boolean(pending.explicitAction));
      this.publishResumeOutcome("COMMITTED", owner, { reason: "initial-playback" });
    } else if (initialMediaReady && !contextSnapshot.ready) {
      const owner = this.currentResumeOwner(handle, "initial-playback", Boolean(pending.explicitAction));
      this.recordGestureWait(owner, { reason: `audio-context-${contextSnapshot.state}` });
      this.publishResumeOutcome("WAITING_FOR_USER", owner, { reason: `audio-context-${contextSnapshot.state}` });
    }
    this.publishReadModel("transport", "selectedAnalysis", "activeAudio");
    if (pending.enableIntent || (this.desiredEnabled && !this.settings.enabled)) {
      this.settings.enabled = true;
      this.persistSettingsInBackground(pending.performanceTrace);
      this.onSuppressionChange?.(true);
    }
    this.policyPausedHandle = null;
    this.reconcileMediaPause();
    this.applyAudioSettings();
    this.backend.onEnded?.(handle, () => this.onTrackEnded(handle), () => this.onTrackError(handle));
    this.backend.onMediaPause?.(handle, () => this.onExternalMediaPause(handle));
    this.requestCommittedNormalizationAnalysis(track);
    this.onTrackChange?.(track);
    this.onPlaybackStateChange?.(initialReady ? "playing" : "interrupted", {
      owner: handle,
      cause: "commit",
      resumeStatus: initialReady ? "COMMITTED" : "WAITING_FOR_USER",
      pauseObservation: this.publicMediaPauseObservation()
    });
    this.notifyLoading();
    this.onHostAudioPolicyChange?.();
    this.applyNormalizationGainToHandle(
      handle,
      Number(pending.normalizationGainDb) || 0,
      this.activeSourceLease,
      pending.generation
    );
    this.reportPlaybackStage("commit", pending, { transport: String(resolved?.transport || "unknown") });
    if (initialReady) {
      this.settleAttempt(pending, scope, "COMMITTED");
      this.settlePending(pending, "COMMITTED");
    } else {
      pending.waitingReason = "WAITING_FOR_USER";
      this.settleAttempt(pending, scope, "INTERRUPTED", { reason: pending.waitingReason });
      this.settlePending(pending, "INTERRUPTED");
    }
  }

  retryPendingPlayback() {
    if (this.disposed) return Promise.resolve(false);
    const pending = this.pendingPlayback;
    if (!pending || pending.state !== "recoverable") return pending?.promise || Promise.resolve(false);
    if (!this.evaluatePlaybackAuthority({
      purpose: "existing-request",
      source: "resume",
      owner: pending.hostOwner,
      demandId: pending.demandId
    })) return Promise.resolve(false);
    const plan = this.planRecovery({
      selectedTrackId: pending.trackId,
      trigger: "resume",
      includeSelected: true,
      forceTrackIds: pending.floorNavigationReservationId == null ? [] : [pending.trackId]
    });
    if (!plan.candidateIds.includes(String(pending.trackId))) {
      if (plan.retryAt != null) this.scheduleRecoveryRetry(plan.retryAt);
      this.cancelPendingPlayback({ reason: "recovery-plan-blocked" }).catch(() => {});
      return Promise.resolve(false);
    }
    if (this.monotonicNow() >= pending.deadlineAt) {
      this.expirePendingPlayback(pending);
      return Promise.resolve(false);
    }
    pending.controller?.abort();
    if (pending.resultSettled) this.createPendingPromise(pending);
    pending.earlyHandleTerminal = null;
    this.startForegroundPlaybackAttempt(pending);
    return pending.promise;
  }

  /**
   * Automatic (visibility/online/resume) continuation of an existing floor
   * attempt. It never allocates a new request and never calls the user retry
   * path; it only restarts the recoverable request that already owns the
   * floor. Returns a boolean that tells the caller whether an attempt was
   * actually continued, so `{ outcome: "CANCELLED" }` can never be mistaken
   * for success.
   */
  continueRecoverableFloorAttempt(reservationId = null, transitionId = null) {
    if (this.disposed) return false;
    const pending = this.pendingPlayback;
    if (!pending || pending.state !== "recoverable") return false;
    if (pending.waitingReason === "WAITING_FOR_USER") return false;
    const matches = reservationId != null && String(reservationId) !== ""
      ? String(pending.floorNavigationReservationId ?? "") === String(reservationId)
      : transitionId != null && Number(pending.floorTransitionId) === Number(transitionId);
    if (!matches) return false;
    if (this.monotonicNow() >= pending.deadlineAt) return false;
    if (!this.evaluatePlaybackAuthority({
      purpose: "existing-request",
      source: "visibility",
      owner: pending.hostOwner,
      demandId: pending.demandId
    })) return false;
    this.reportPlaybackStage("floor-auto-recover", pending, { reason: pending.waitingReason || "recoverable" });
    pending.controller?.abort();
    if (pending.resultSettled) this.createPendingPromise(pending);
    pending.earlyHandleTerminal = null;
    this.startForegroundPlaybackAttempt(pending);
    return true;
  }

  /**
   * User-initiated retry of one failed track (DSR-05/06).
   *
   * Deliberately not an automatic recovery entry point:
   * - only a user action reaches it (retry control, explicit play),
   * - one invocation starts at most one attempt and rapid taps join it,
   * - a permanently quarantined track is retried with explicit force while
   *   its SourceHealth record stays in place, so automatic plans keep
   *   refusing it until the source itself changes or a load succeeds,
   * - any older pending attempt is cancelled and its ownership cleanup is
   *   awaited before playCurrent() allocates the new attempt id,
   * - the cleanup wait is an async window: the ownership captured before it
   *   is re-validated after every yield, so a Stop, another selection, a
   *   disable, a deletion, a new app run or a newer retry that happened in
   *   between always wins and the stale retry aborts without side effects.
   */
  retryFailedTrack(trackId = null) {
    if (this.disposed) return Promise.resolve(false);
    const id = trackId ?? this.lastFailure?.trackId ?? this.settings.currentTrackId;
    const track = id == null ? null : this.trackById.get(String(id));
    if (!track) return Promise.resolve(false);
    if (this.explicitRetry?.trackId === String(track.id)) return this.explicitRetry.promise;
    // A platform read that has not settled cannot be abandoned safely; the
    // STUCK_IO fence stays in force until it settles or the app restarts.
    if (this.ioArbiter.hasTimedOutIo) {
      this.rejectTimedOutIo();
      this.publishReadModel("transport");
      return Promise.resolve(false);
    }
    if (!(this.settings.enabled || this.desiredEnabled)) return Promise.resolve(false);
    const retry = { trackId: String(track.id), promise: null };
    retry.promise = this.performExplicitTrackRetry(track, retry).finally(() => {
      if (this.explicitRetry !== retry) return;
      this.explicitRetry = null;
      // The retry marker is part of the transport read model. An aborted retry
      // can settle without any other transport event, so publish the cleared
      // marker explicitly instead of leaving the UI stuck on "retrying".
      this.publishReadModel("transport");
    });
    this.explicitRetry = retry;
    this.publishReadModel("transport");
    return retry.promise;
  }

  /**
   * Review P1-02: the explicit retry yields while the superseded attempt is
   * cancelled and its ownership is released. Snapshot the existing Audio3
   * ownership/revision fields that authorize the user's intent so the retry
   * can prove after every yield that nothing newer happened. No new state
   * machine is introduced: these are the same fields pendingOwnerIsLive(),
   * floorNavigationReservationIsLive() and captureReplacementPlaybackOwner()
   * already use for playback ownership.
   */
  captureExplicitRetryOwner(track, retryToken = null) {
    const facts = this.hostFacts || {};
    const current = track == null ? null : this.trackById.get(String(track.id)) || track;
    return Object.freeze({
      retryToken,
      trackId: String(track.id),
      folderId: current?.folderId ?? null,
      sourceRevision: Math.max(0, Number(current?.sourceRevision) || 0),
      cacheEpoch: Math.max(0, Number(current?.cacheEpoch) || 0),
      catalogRevision: this.catalogRevision,
      lifecycleEpoch: this.lifecycleEpoch,
      runEpoch: facts.runEpoch ?? null,
      transitionId: facts.transitionId ?? null,
      selectionRevision: this.userSelectionRevision,
      demandId: this.playbackDemand?.id ?? null,
      playGeneration: this.playGeneration,
      operationEpoch: this.operationEpoch,
      selectedTrackId: this.settings.currentTrackId == null ? null : String(this.settings.currentTrackId),
      stopLatch: Boolean(this.stopLatch),
      userPaused: Boolean(this.userPaused),
      settingsEnabled: Boolean(this.settings.enabled),
      desiredEnabled: Boolean(this.desiredEnabled)
    });
  }

  explicitRetryOwnerIsLive(owner) {
    if (!owner || this.disposed) return false;
    if (owner.retryToken != null && this.explicitRetry !== owner.retryToken) return false;
    const facts = this.hostFacts || {};
    if (this.lifecycleEpoch !== owner.lifecycleEpoch) return false;
    if ((facts.runEpoch ?? null) !== owner.runEpoch) return false;
    if ((facts.transitionId ?? null) !== owner.transitionId) return false;
    if (this.userSelectionRevision !== owner.selectionRevision) return false;
    if ((this.playbackDemand?.id ?? null) !== owner.demandId) return false;
    if (this.playGeneration !== owner.playGeneration) return false;
    if (this.operationEpoch !== owner.operationEpoch) return false;
    if ((this.settings.currentTrackId == null
      ? null
      : String(this.settings.currentTrackId)) !== owner.selectedTrackId) return false;
    if (Boolean(this.stopLatch) !== owner.stopLatch) return false;
    if (Boolean(this.userPaused) !== owner.userPaused) return false;
    if (Boolean(this.settings.enabled) !== owner.settingsEnabled) return false;
    if (Boolean(this.desiredEnabled) !== owner.desiredEnabled) return false;
    if (this.catalogRevision !== owner.catalogRevision) return false;
    // A new pending owner (another selection, an automatic advance or a newer
    // retry) was created while this retry was supposed to only be waiting.
    if (this.pendingPlayback) return false;
    // A platform read that timed out during the wait must keep the STUCK_IO
    // fence: no new attempt may start around it.
    if (this.ioArbiter?.hasTimedOutIo) return false;
    const track = this.trackById.get(owner.trackId);
    if (!track || track.deleted === true || track.tombstoneAt != null) return false;
    if ((track.folderId ?? null) !== owner.folderId) return false;
    if (Math.max(0, Number(track.sourceRevision) || 0) !== owner.sourceRevision) return false;
    if (Math.max(0, Number(track.cacheEpoch) || 0) !== owner.cacheEpoch) return false;
    // Existing Audio3 authority contract: terminal host phases, bypass,
    // disabled output and the stop latch with automatic purposes still refuse.
    if (!this.evaluatePlaybackAuthority({
      purpose: "explicit-enable",
      source: "explicit-retry",
      explicit: true
    })) return false;
    return true;
  }

  async performExplicitTrackRetry(track, retryToken = null) {
    const pending = this.pendingPlayback;
    if (pending && String(pending.trackId) === String(track.id) && pending.state === "recoverable") {
      return this.retryPendingPlayback();
    }
    // Capture the user's ownership before yielding. cancelPendingPlayback() and
    // the foreground cleanup wait are the only awaits here; every one of them
    // is a window for a newer user action or an app run/lifecycle change.
    const owner = this.captureExplicitRetryOwner(track, retryToken);
    if (pending) {
      await this.cancelPendingPlayback({
        reason: "explicit-retry",
        preserveForeground: Boolean(this._handle),
        suppressIdle: true
      });
      if (!this.explicitRetryOwnerIsLive(owner)) return false;
      // Wait for the old resolver/backend ownership to settle (or its bounded
      // cleanup window) so a late completion cannot be adopted by the retry.
      await this.waitForForegroundCleanup();
      if (!this.explicitRetryOwnerIsLive(owner)) return false;
    }
    if (this.disposed) return false;
    if (!this.evaluatePlaybackAuthority({
      purpose: "explicit-enable",
      source: "explicit-retry",
      explicit: true
    })) return false;
    this.userSelectionRevision += 1;
    this.setUserPaused(false, { reconcile: false });
    const demand = this.setPlaybackDemand("explicit-retry", { explicit: true, clearStopLatch: true });
    const previous = this.settings.currentTrackId;
    if (String(previous) !== String(track.id) && previous != null) this.playlistNavigator.recordHistory(previous);
    this.settings.currentTrackId = track.id;
    this.playlistNavigator.select(track.id);
    // Clear only the user-visible transient marker for the target track. The
    // SourceHealth record is intentionally kept: a failed retry re-records it
    // and automatic recovery must not resume the track without another
    // explicit action.
    this.failedTrackIds.delete(track.id);
    this.clearPlaybackFailure(track.id);
    this.reconcileNavigationCandidates();
    this.publishReadModel("transport", "selectedAnalysis");
    this.persistSettingsInBackground();
    this.cancelBackgroundWorkForPlayback();
    return this.playCurrent({
      source: "explicit-retry",
      modal: false,
      userInitiated: true,
      plannedCandidate: true,
      force: true,
      explicitAction: true,
      demandId: demand.id,
      retainForegroundOnFailure: true
    });
  }

  planRecovery({ selectedTrackId = this.settings.currentTrackId, trigger = "recovery", includeSelected = false, forceTrackIds = [] } = {}) {
    const plan = this.recoveryPlanner.plan({
      tracks: this.tracks,
      catalogRevision: this.catalogRevision,
      selectedTrackId,
      trigger,
      now: this.monotonicNow(),
      includeSelected,
      forceTrackIds
    });
    this.lastRecoveryPlan = plan;
    return plan;
  }

  navigationCandidatePlan({ selectedTrackId = this.settings.currentTrackId, forceTrackIds = [] } = {}) {
    return this.recoveryPlanner.eligibleCandidates({
      tracks: this.tracks, catalogRevision: this.catalogRevision, selectedTrackId,
      now: this.monotonicNow(), forceTrackIds
    });
  }

  previewNavigation({ selectedTrackId = this.settings.currentTrackId, mode = this.settings.mode, avoidActive = true, ...options } = {}) {
    const plan = this.navigationCandidatePlan({ selectedTrackId, ...options });
    return this.playlistNavigator.previewNext(plan.candidateIds, {
      selectedTrackId, activeTrackId: avoidActive ? this.activeTrackId : null, mode
    });
  }

  reserveFloorNavigation({ transitionId, runEpoch, targetFloor = null, bypassed = false, intent = "next-floor" } = {}) {
    if (this.disposed || !Number.isSafeInteger(Number(transitionId))
      || Number(runEpoch) !== Number(this.hostFacts?.runEpoch)
      || Number(transitionId) !== Number(this.hostFacts?.transitionId)
      || this.hostFacts?.hostPhase !== "transition") return null;
    const selectionRevision = this.userSelectionRevision;
    const id = `${Number(runEpoch)}:${Number(transitionId)}:${++this.floorNavigationReservationSequence}`;
    const previousSelectedTrackId = this.settings.currentTrackId == null ? null : String(this.settings.currentTrackId);
    const startsPlaylist = intent === "launch" || intent === "resume";
    const advancesOnFloor = this.settings.trackAdvance !== "track-end"
      && (intent === "next-floor" || intent === "next-world");
    let preview = null;
    let candidate = null;
    let state = "RESERVED";
    if (bypassed) state = "BYPASSED";
    else if (!(this.settings.enabled || this.desiredEnabled)) state = "OFF";
    else if (!this.tracks.length) state = "FAILED";
    else if (!advancesOnFloor) {
      const plannedId = startsPlaylist && !this.handle
        ? this.planRecovery({ trigger: intent, includeSelected: true }).candidateIds[0]
        : this.currentTrack()?.id;
      candidate = this.trackById.get(String(plannedId)) ?? null;
      if (candidate) state = "CURRENT";
      else state = "FAILED";
    } else if (this.tracks.length === 1 && this.currentTrack()) {
      candidate = this.currentTrack();
      state = "CURRENT";
    } else {
      preview = this.previewNavigation({ trigger: "stairs" });
      candidate = this.tracks.find(track => String(track.id) === String(preview.candidateId)) || null;
      if (!candidate) state = "FAILED";
    }
    const reservation = {
      id,
      transitionId: Number(transitionId),
      runEpoch: Number(runEpoch),
      lifecycleEpoch: this.lifecycleEpoch,
      originCommittedFloorId: this.hostFacts?.committedFloorId ?? null,
      committedFloorId: null,
      targetFloor: targetFloor == null || !Number.isFinite(Number(targetFloor)) ? null : Number(targetFloor),
      intent,
      startsPlaylist,
      attemptedTracks: startsPlaylist ? new Set(candidate ? [String(candidate.id)] : []) : null,
      selectionRevision,
      previousSelectedTrackId,
      candidateId: candidate == null ? null : String(candidate.id),
      sourceRevision: Math.max(0, Number(candidate?.sourceRevision) || 0),
      cacheEpoch: Math.max(0, Number(candidate?.cacheEpoch) || 0),
      catalogRevision: this.catalogRevision,
      preview,
      state,
      sourceLease: null,
      // Phase A owns only the source. None of these fields ever creates a
      // playback request, a playback timeout or a WAITING UI state.
      prefetchState: "idle",
      prefetchTask: null,
      prefetchController: null,
      prefetchTimer: null,
      prefetchTimeoutGate: null,
      prefetchStartedAt: null,
      prefetchFinishedAt: null,
      prefetchFailure: null,
      prefetchedSource: null,
      prefetchMeta: null,
      pendingRequestId: null,
      bypassSignal: createDeferred(),
      cancelled: false
    };
    this.floorNavigationReservations.set(id, reservation);
    return Object.freeze({
      id,
      transitionId: reservation.transitionId,
      runEpoch: reservation.runEpoch,
      lifecycleEpoch: reservation.lifecycleEpoch,
      originCommittedFloorId: reservation.originCommittedFloorId,
      selectionRevision,
      previousSelectedTrackId,
      candidateId: reservation.candidateId,
      sourceRevision: reservation.sourceRevision,
      cacheEpoch: reservation.cacheEpoch,
      catalogRevision: reservation.catalogRevision,
      state,
      prefetchState: reservation.prefetchState
    });
  }

  bindFloorNavigationGeneration(reservationId, generationRequestId) {
    const reservation = this.floorNavigationReservations.get(String(reservationId ?? ""));
    if (!reservation || reservation.cancelled || !Number.isSafeInteger(Number(generationRequestId))) return false;
    reservation.generationRequestId = Number(generationRequestId);
    const pending = this.pendingPlayback;
    if (pending?.floorNavigationReservationId === reservation.id) pending.generationRequestId = reservation.generationRequestId;
    return true;
  }

  updateFloorNavigationTarget(reservationId, targetFloor) {
    const reservation = this.floorNavigationReservations.get(String(reservationId ?? ""));
    if (!reservation || reservation.cancelled || reservation.state === "COMMITTED"
      || targetFloor == null || !Number.isFinite(Number(targetFloor))) return false;
    reservation.targetFloor = Number(targetFloor);
    return true;
  }

  discardFloorNavigationReservation(reservationId, reason = "floor-transition-aborted") {
    const reservation = this.floorNavigationReservations.get(String(reservationId ?? ""));
    if (!reservation || reservation.state === "DISCARDED") return false;
    if (reservation.state === "COMMITTED") return false;
    const pending = this.pendingPlayback;
    this.releaseFloorNavigationReservation(reservation.id, {
      reason: String(reason || "floor-transition-aborted"),
      notifyPreparation: "CANCELLED"
    });
    if (pending?.floorNavigationReservationId === reservation.id) {
      this.cancelPendingPlayback({ reason: reservation.cancelReason, preserveForeground: Boolean(this._handle), suppressIdle: true }).catch(() => {});
    }
    return true;
  }

  /**
   * Phase A: acquire the source for the reserved Floor without starting a
   * playback attempt.
   *
   * This method may only select/identify/access the source (resolve a file
   * handle, asset URL or native stream token) and keep it for Phase C. It
   * never creates `pendingPlayback`, never starts the 60-second playback
   * deadline and never reports WAITING. Its own deadline is independent and
   * bounded; a failure is carried by the reservation so world generation can
   * continue and Phase C can resolve again.
   *
   * The returned object is a synchronous status snapshot. The actual work is
   * exposed as `prefetchTask` on the reservation and consumed by
   * `playCurrent()` when the Floor transition commits.
   */
  prefetchFloorNavigationSource(reservationId, { deadlineMs = MUSIC_SOURCE_PREFETCH_DEADLINE_MS } = {}) {
    const reservation = this.floorNavigationReservations.get(String(reservationId ?? ""));
    const summary = (outcome, extra = {}) => Object.freeze({
      outcome,
      reservationId: reservation?.id ?? (reservationId == null ? null : String(reservationId)),
      transitionId: reservation?.transitionId ?? null,
      runEpoch: reservation?.runEpoch ?? null,
      candidateId: reservation?.candidateId ?? null,
      prefetchState: reservation?.prefetchState ?? "missing",
      ...extra
    });
    if (!reservation) return summary("CANCELLED", { reason: "missing-reservation" });
    if (reservation.cancelled || !this.floorNavigationReservationIsLive(reservation)) {
      return summary("CANCELLED", { reason: "stale-floor-owner" });
    }
    if (reservation.prefetchState === "ready") return summary("READY");
    if (reservation.prefetchState === "pending") return summary("PREFETCHING");
    if (reservation.prefetchState === "consumed") return summary("CONSUMED");
    if (reservation.state === "BYPASSED") return summary("BYPASSED", { reason: "floor-bypass" });
    if (reservation.state === "OFF" || !(this.settings.enabled || this.desiredEnabled)) {
      reservation.prefetchState = "skipped";
      this.reportPrefetchStage("source-prefetch-skipped", reservation, { reason: "music-off" });
      return summary("OFF", { reason: "music-off" });
    }
    if (this.stopLatch) {
      reservation.prefetchState = "skipped";
      this.reportPrefetchStage("source-prefetch-skipped", reservation, { reason: "user-stopped" });
      return summary("CANCELLED", { reason: "user-stopped" });
    }
    if (this.userPaused) {
      reservation.prefetchState = "skipped";
      this.reportPrefetchStage("source-prefetch-skipped", reservation, { reason: "user-paused" });
      return summary("CANCELLED", { reason: "user-paused" });
    }
    const track = this.trackById.get(String(reservation.candidateId ?? ""));
    if (!track || track.deleted === true || track.tombstoneAt != null) {
      reservation.prefetchState = "failed";
      reservation.prefetchFailure = "candidate-unavailable";
      this.reportPrefetchStage("source-prefetch-failed", reservation, { reason: "candidate-unavailable" });
      return summary("FAILED", { reason: "candidate-unavailable" });
    }
    if (reservation.state === "CURRENT" && this.handle
      && String(this.activeTrackId) === String(reservation.candidateId) && this.isHandleAlive(this._handle)) {
      // The track is already playing and remains the same. There is nothing to
      // prefetch, and the later commit keeps the live handle.
      reservation.prefetchState = "skipped";
      this.reportPrefetchStage("source-prefetch-skipped", reservation, { reason: "already-playing" });
      return summary("ALREADY-PLAYING");
    }
    const boundedDeadline = Math.max(1, Number(deadlineMs) || MUSIC_SOURCE_PREFETCH_DEADLINE_MS);
    const controller = new AbortController();
    const token = Object.freeze({});
    const timeoutGate = createDeferred();
    const startedAt = this.monotonicNow();
    reservation.prefetchState = "pending";
    reservation.prefetchController = controller;
    reservation.prefetchTimeoutGate = timeoutGate;
    reservation.prefetchStartedAt = startedAt;
    reservation.prefetchFinishedAt = null;
    reservation.prefetchFailure = null;
    reservation.prefetchToken = token;
    reservation.prefetchTimer = this.setTimer(() => {
      if (reservation.prefetchToken !== token || reservation.prefetchState !== "pending") return;
      controller.abort(Object.assign(new Error("source prefetch deadline exceeded"), {
        code: "music-prefetch-timeout"
      }));
      // The resolver may ignore the abort (a native read cannot always be
      // cancelled). The prefetch task must still settle within its own bound,
      // so Phase C never waits on a stale Phase A task.
      timeoutGate.resolve();
    }, boundedDeadline);
    const settle = (state, { reason = null, transport = null } = {}) => {
      if (reservation.prefetchToken !== token) {
        return Object.freeze({ outcome: "CANCELLED", reason: "superseded" });
      }
      reservation.prefetchToken = null;
      if (reservation.prefetchTimer != null) this.clearTimer(reservation.prefetchTimer);
      reservation.prefetchTimer = null;
      reservation.prefetchTimeoutGate = null;
      if (reservation.cancelled || this.disposed) {
        state = "cancelled";
        reason = reason || "cancelled";
      }
      reservation.prefetchState = state;
      reservation.prefetchFinishedAt = this.monotonicNow();
      if (state !== "ready") {
        reservation.prefetchFailure = reason == null ? state : String(reason).slice(0, 80);
        if (reservation.prefetchedSource) {
          this.revokeUrl(reservation.prefetchedSource?.url, Boolean(reservation.prefetchedSource?.needsRevoke));
          reservation.prefetchedSource = null;
          reservation.prefetchMeta = null;
        }
      }
      this.reportPrefetchStage(
        state === "ready" ? "source-prefetch-ready"
          : state === "cancelled" ? "source-prefetch-cancelled"
            : state === "stale" ? "source-prefetch-stale"
              : "source-prefetch-failed",
        reservation,
        {
          reason: reason == null ? null : String(reason).slice(0, 80),
          transport: transport == null ? null : String(transport),
          elapsedMs: Math.max(0, this.monotonicNow() - startedAt)
        }
      );
      return Object.freeze({
        outcome: state.toUpperCase(),
        reason: reason == null ? null : String(reason).slice(0, 80),
        reservationId: reservation.id,
        candidateId: reservation.candidateId,
        transport: transport == null ? null : String(transport)
      });
    };
    const task = (async () => {
      let source = null;
      try {
        const resolver = this.resolveTrackSource || this.defaultResolveTrackSource.bind(this);
        source = await resolver(track, {
          signal: controller.signal,
          purpose: "prefetch",
          requireSourceIdentity: false
        });
        throwIfPlaybackAborted(controller.signal);
        if (!this.prefetchOwnerIsCurrent(reservation, track)) {
          this.revokeUrl(source?.url, Boolean(source?.needsRevoke));
          return settle("stale", { reason: "stale-floor-owner" });
        }
        if (!source?.url) throw Object.assign(new Error("prefetched source has no playable URL"), {
          code: "music-track-error"
        });
        reservation.prefetchedSource = source;
        reservation.prefetchMeta = Object.freeze({
          trackId: String(track.id),
          sourceRevision: Math.max(0, Number(track.sourceRevision) || 0),
          cacheEpoch: Math.max(0, Number(track.cacheEpoch) || 0),
          transport: String(source.transport || "unknown"),
          needsRevoke: Boolean(source.needsRevoke),
          startedAt,
          finishedAt: this.monotonicNow()
        });
        return settle("ready", { transport: reservation.prefetchMeta.transport });
      } catch (error) {
        if (source) this.revokeUrl(source?.url, Boolean(source?.needsRevoke));
        const timedOut = controller.signal.aborted && controller.signal.reason?.code === "music-prefetch-timeout";
        if (controller.signal.aborted) {
          return settle("cancelled", { reason: timedOut ? "prefetch-timeout" : "prefetch-aborted" });
        }
        return settle("failed", { reason: classifyMusicFailure(error, { transport: musicSourceTransport(source) }).code });
      }
    })();
    reservation.prefetchTask = Promise.race([
      task,
      timeoutGate.promise.then(() => settle("failed", { reason: "prefetch-timeout" }))
    ]);
    this.reportPrefetchStage("source-prefetch-start", reservation, { deadlineMs: boundedDeadline });
    return summary("PREFETCHING", { deadlineMs: boundedDeadline });
  }

  prefetchOwnerIsCurrent(reservation, track) {
    return Boolean(reservation)
      && reservation.prefetchState === "pending"
      && !reservation.cancelled
      && this.floorNavigationReservations.get(reservation.id) === reservation
      && this.floorNavigationReservationIsLive(reservation)
      && reservation.candidateId != null
      && String(reservation.candidateId) === String(track?.id ?? "");
  }

  /** Cancel an in-flight or unused prefetch and release any URL it owns. */
  cancelFloorNavigationPrefetch(reservation, reason = "floor-transition-cancelled") {
    if (!reservation) return false;
    if (reservation.prefetchState === "cancelled" || reservation.prefetchState === "failed") return false;
    const wasActive = reservation.prefetchState === "pending";
    const hadSource = Boolean(reservation.prefetchedSource);
    reservation.prefetchToken = null;
    if (reservation.prefetchTimer != null) this.clearTimer(reservation.prefetchTimer);
    reservation.prefetchTimer = null;
    reservation.prefetchTimeoutGate?.resolve();
    reservation.prefetchTimeoutGate = null;
    if (wasActive) {
      reservation.prefetchController?.abort(Object.assign(new Error("source prefetch cancelled"), {
        code: "music-prefetch-cancelled"
      }));
    }
    if (reservation.prefetchedSource) {
      this.revokeUrl(reservation.prefetchedSource?.url, Boolean(reservation.prefetchedSource?.needsRevoke));
      reservation.prefetchedSource = null;
      reservation.prefetchMeta = null;
    }
    if (!wasActive && !hadSource && reservation.prefetchState !== "pending") return false;
    reservation.prefetchState = "cancelled";
    reservation.prefetchFailure = String(reason || "cancelled").slice(0, 80);
    reservation.prefetchFinishedAt = this.monotonicNow();
    this.reportPrefetchStage("source-prefetch-cancelled", reservation, { reason: reservation.prefetchFailure });
    return true;
  }

  /**
   * Hand a ready prefetched source to a new playback attempt. The source is
   * consumed exactly once; a stale/invalidated owner is revoked and Phase C
   * resolves a fresh source instead.
   */
  takePrefetchedSource(reservation, track) {
    if (!reservation?.prefetchedSource || !track) return null;
    const source = reservation.prefetchedSource;
    const meta = reservation.prefetchMeta;
    reservation.prefetchedSource = null;
    reservation.prefetchMeta = null;
    reservation.prefetchState = "consumed";
    const stale = reservation.cancelled
      || String(reservation.candidateId ?? "") !== String(track.id)
      || !this.floorNavigationReservationIsLive(reservation)
      || Math.max(0, Number(track.sourceRevision) || 0) !== Number(meta?.sourceRevision)
      || Math.max(0, Number(track.cacheEpoch) || 0) !== Number(meta?.cacheEpoch)
      || (typeof source?.openOwner?.isCurrent === "function" && source.openOwner.isCurrent() !== true);
    if (stale) {
      this.revokeUrl(source?.url, Boolean(source?.needsRevoke));
      this.reportPrefetchStage("source-prefetch-stale", reservation, { reason: "prefetch-source-invalidated" });
      return null;
    }
    this.reportPrefetchStage("source-prefetch-consumed", reservation, {
      transport: meta?.transport ?? null,
      elapsedMs: Math.max(0, this.monotonicNow() - Number(meta?.startedAt || this.monotonicNow()))
    });
    return source;
  }

  /** Path-free Phase A diagnostics (no file path, URL or stream token). */
  reportPrefetchStage(stage, reservation, detail = {}) {
    if (typeof this.playbackDiagnostics !== "function") return null;
    const clean = { stage: String(stage) };
    for (const [key, value] of Object.entries(detail)) {
      if (value == null) continue;
      if (typeof value === "number" && Number.isFinite(value)) clean[key] = value;
      else if (typeof value === "boolean") clean[key] = value;
      else if (typeof value === "string") clean[key] = value.slice(0, 80);
    }
    const record = Object.freeze({
      ...clean,
      reservationId: reservation?.id ?? null,
      candidateTrackId: reservation?.candidateId ?? null,
      lifecycleEpoch: reservation?.lifecycleEpoch ?? null,
      runEpoch: reservation?.runEpoch ?? null,
      transitionId: reservation?.transitionId ?? null,
      generationRequestId: reservation?.generationRequestId ?? null,
      floor: reservation?.targetFloor ?? null,
      committedFloorId: reservation?.committedFloorId ?? null,
      prefetchState: reservation?.prefetchState ?? null
    });
    try { this.playbackDiagnostics(record); } catch { /* diagnostics cannot affect prefetch */ }
    return record;
  }

  commitFloorNavigationReservation(reservationId, {
    floorKey,
    committedFloorId,
    transitionId,
    source = "stairs",
    modal = true,
    selectionSuperseded = false,
    deferSelection = false
  } = {}) {
    const reservation = this.floorNavigationReservations.get(String(reservationId ?? ""));
    if (!reservation || reservation.state === "DISCARDED" || reservation.state === "BYPASSED"
      || reservation.runEpoch !== this.hostFacts?.runEpoch
      || reservation.transitionId !== Number(transitionId)
      || reservation.selectionRevision !== this.userSelectionRevision) {
      this.adoptCommittedFloorKey?.(floorKey);
      return Object.freeze({ outcome: "CANCELLED", reason: "stale-navigation-reservation" });
    }
    const key = String(floorKey || "");
    if (!key) return Object.freeze({ outcome: "CANCELLED", reason: "missing-floor-key" });
    if (reservation.state === "COMMITTED") return Object.freeze({ outcome: "CANCELLED", reason: "already-committed" });
    const pending = this.pendingPlayback?.floorNavigationReservationId === reservation.id
      ? this.pendingPlayback
      : null;
    const currentTrack = this.trackById.get(String(reservation.candidateId));
    const candidateAvailable = Boolean(currentTrack && currentTrack.deleted !== true && currentTrack.tombstoneAt == null);
    const sourceChanged = candidateAvailable && (Math.max(0, Number(currentTrack.sourceRevision) || 0) !== reservation.sourceRevision
      || Math.max(0, Number(currentTrack.cacheEpoch) || 0) !== reservation.cacheEpoch);
    const canRetrySource = sourceChanged && deferSelection && !selectionSuperseded && !pending;
    if (reservation.candidateId && (!candidateAvailable || (sourceChanged && !canRetrySource))) {
      this.discardFloorNavigationReservation(reservation.id, "candidate-revision-changed");
      this.lastFloorKey = key;
      return Object.freeze({ outcome: "FAILED", reason: "candidate-revision-changed" });
    }
    if (deferSelection && (this.stopLatch || this.userPaused || !(this.settings.enabled || this.desiredEnabled))) {
      this.discardFloorNavigationReservation(reservation.id, "user-intent");
      this.adoptCommittedFloorKey(key);
      return Object.freeze({ outcome: "OFF", reason: "user-intent", committedFloorId });
    }
    if (!selectionSuperseded && reservation.candidateId && currentTrack
      && reservation.candidateId !== reservation.previousSelectedTrackId) {
      if (!this.navigationCandidatePlan().candidateIds.includes(reservation.candidateId)) {
        this.discardFloorNavigationReservation(reservation.id, "candidate-unavailable");
        this.adoptCommittedFloorKey(key);
        return Object.freeze({ outcome: "FAILED", reason: "candidate-unavailable" });
      }
      if (!deferSelection && !this.commitFloorNavigationSelection(reservation)) {
        this.discardFloorNavigationReservation(reservation.id, "navigation-commit-rejected");
        this.adoptCommittedFloorKey(key);
        return Object.freeze({ outcome: "CANCELLED", reason: "navigation-commit-rejected" });
      }
    }
    this.lastFloorKey = key;
    reservation.state = "COMMITTED";
    reservation.committedFloorId = committedFloorId ?? null;
    reservation.committedFloorKey = key;
    reservation.source = source;
    reservation.deferSelection = deferSelection;
    if (canRetrySource) {
      // The generated Floor is valid. Do not publish a stale prefetched
      // resource, but keep the exact transition/candidate for explicit retry.
      this.cancelFloorNavigationPrefetch(reservation, "candidate-revision-changed");
      return Object.freeze({ outcome: "FAILED", reason: "candidate-revision-changed", committedFloorId });
    }
    if (pending) {
      pending.confirmedFloorKey = key;
      pending.hostOwner = Object.freeze({
        ...pending.hostOwner,
        floorId: committedFloorId ?? null,
        transitionId: reservation.transitionId
      });
      this.syncHostFacts();
      return Object.freeze({
        outcome: "WAITING",
        requestId: pending.id,
        owner: this.hostOutcomeOwner(pending, "WAITING"),
        candidateId: reservation.candidateId,
        sourceLease: reservation.sourceLease,
        transitionId: reservation.transitionId,
        committedFloorId
      });
    }
    if (!deferSelection) this.floorNavigationReservations.delete(reservation.id);
    if (selectionSuperseded) {
      this.adoptCommittedFloorKey(key);
      return Object.freeze({ outcome: "CANCELLED", reason: "selection-superseded", committedFloorId });
    }
    if (!(this.settings.enabled || this.desiredEnabled)) return Object.freeze({ outcome: "OFF", committedFloorId });
    if (!reservation.candidateId) return Object.freeze({ outcome: "FAILED", committedFloorId });
    if (deferSelection && this.handle && String(this.activeTrackId) === reservation.candidateId) {
      return Object.freeze({ outcome: this.playing ? "COMMITTED" : "WAITING", committedFloorId });
    }
    if (deferSelection && reservation.demandId == null) {
      reservation.demandId = this.setPlaybackDemand(reservation.intent).id;
    }
    // Phase C: the source prefetched in Phase A is handed to this new playback
    // attempt. If it is missing, stale or still in flight, `playCurrent()` /
    // `runPlaybackAttempt()` either adopts the in-flight task or resolves a
    // fresh source inside the new attempt. No old playback request is reused.
    const prefetchedSource = deferSelection ? this.takePrefetchedSource(reservation, currentTrack) : null;
    const started = this.playCurrent({
      source,
      modal,
      userInitiated: false,
      plannedCandidate: true,
      confirmedFloorKey: key,
      demandId: this.playbackDemand?.id ?? null,
      floorTransitionId: reservation.transitionId,
      floorNavigationReservationId: deferSelection ? reservation.id : null,
      ...(prefetchedSource ? { resolvedSource: prefetchedSource } : {})
    });
    const playback = this.pendingPlayback;
    if (!playback) {
      if (prefetchedSource?.needsRevoke) this.revokeUrl(prefetchedSource.url, true);
      return Object.freeze({ outcome: this.hostOutcomeForResult(started), committedFloorId });
    }
    return Object.freeze({
      outcome: "WAITING",
      requestId: playback.id,
      owner: this.hostOutcomeOwner(playback, "WAITING"),
      committedFloorId
    });
  }

  commitFloorNavigationSelection(reservation) {
    const { candidateId, previousSelectedTrackId, preview } = reservation;
    if (!candidateId || candidateId === previousSelectedTrackId) return true;
    if (preview) {
      if (!this.playlistNavigator.commitPreview(preview, { fromTrackId: previousSelectedTrackId, candidateId })) return false;
    } else if (reservation.startsPlaylist) this.playlistNavigator.select(candidateId);
    this.settings.currentTrackId = candidateId;
    this.reconcileNavigationCandidates();
    this.publishReadModel("transport", "selectedAnalysis");
    this.persistSettingsInBackground();
    return true;
  }

  finishFloorNavigationReservation(reservationId, { useSelection = false } = {}) {
    const reservation = this.floorNavigationReservations.get(String(reservationId ?? ""));
    if (!reservation?.deferSelection) return !useSelection || !reservationId;
    if (useSelection && (!this.floorNavigationReservationIsLive(reservation) || !this.commitFloorNavigationSelection(reservation))) {
      // The failed publication cannot use the staged source any more.
      this.cancelFloorNavigationPrefetch(reservation, "floor-playback-not-published");
      return false;
    }
    // A source prefetched but never consumed by an attempt (for example the
    // candidate handle appeared while Phase A was still running) must not be
    // abandoned with its object URL/controller/timer.
    this.cancelFloorNavigationPrefetch(reservation, "floor-playback-finished");
    this.floorNavigationReservations.delete(reservation.id);
    return true;
  }

  cancelCommittedFloorPlayback(reservationId, transitionId) {
    const pending = this.pendingPlayback;
    const ownsPending = Boolean(pending) && (
      (transitionId != null && Number(pending.floorTransitionId) === Number(transitionId))
      || (reservationId != null && String(pending.floorNavigationReservationId ?? "") === String(reservationId))
    );
    if (ownsPending) {
      this.cancelPendingPlayback({ reason: "floor-readiness-cancelled", preserveForeground: Boolean(this._handle) }).catch(() => {});
    }
    this.releaseFloorNavigationReservation(reservationId, { reason: "floor-readiness-cancelled" });
    if (transitionId != null && this._handle?.musicTransitionId === transitionId) {
      this.stopActive(this._handle, { reason: "floor-readiness-cancelled" }).catch(() => {});
    }
  }

  retryCommittedFloorPlayback(reservationId, { unlock = null, unlockPromise = null } = {}) {
    const reservation = this.floorNavigationReservations.get(String(reservationId ?? ""));
    if (!reservation?.deferSelection || !this.floorNavigationReservationIsLive(reservation)
      || this.userPaused || this.stopLatch || !(this.settings.enabled || this.desiredEnabled)) return Promise.resolve(false);
    const handle = this.handle;
    if (handle && String(this.activeTrackId) === reservation.candidateId) {
      return this.resumeActiveHandle({ handle, trigger: "floor-readiness", gesture: true, unlock, unlockPromise });
    }
    return this.startCommittedFloorPlayback(reservation, "floor-readiness");
  }

  /**
   * Explicit (user-initiated) retry of the Floor playback a wait is observing.
   *
   * Method 2 contract:
   * - a retry always starts a **new** playback attempt: the previous request is
   *   fenced and cleaned up, then a new request id, a new 60-second deadline
   *   and a new attempt scope are allocated;
   * - a live or expired request is never joined, because joining would keep
   *   either the old deadline or the old WAITING state;
   * - a ready prefetched source belonging to the same transition may be reused;
   * - a Stop, a disabled intent, a paused user, a newer selection or an
   *   unreleased I/O owner is never overridden;
   * - repeated taps while one retry task runs share that one new attempt.
   */
  retryFloorPlayback({ reservationId = null, transitionId = null, gesture = false, unlock = null, unlockPromise = null } = {}) {
    if (this.disposed) return Promise.resolve(Object.freeze({ outcome: "REFUSED", reason: "disposed", attemptId: null, joined: false }));
    const reservation = reservationId != null && String(reservationId) !== ""
      ? this.floorNavigationReservations.get(String(reservationId))
      : [...this.floorNavigationReservations.values()].find(entry =>
        !entry.cancelled && Number(entry.transitionId) === Number(transitionId)) || null;
    if (!reservation) {
      return Promise.resolve(Object.freeze({ outcome: "REFUSED", reason: "missing-floor-owner", attemptId: null, joined: false }));
    }
    if (reservation.cancelled) {
      return Promise.resolve(Object.freeze({ outcome: "REFUSED", reason: "stale-floor-owner", attemptId: null, joined: false }));
    }
    if (!(this.settings.enabled || this.desiredEnabled)) {
      return Promise.resolve(Object.freeze({ outcome: "REFUSED", reason: "music-off", attemptId: null, joined: false }));
    }
    const pending = this.pendingPlayback;
    if (this.stopLatch) {
      return Promise.resolve(Object.freeze({ outcome: "REFUSED", reason: "user-stopped", attemptId: pending?.id ?? null, joined: false }));
    }
    if (this.userPaused) {
      return Promise.resolve(Object.freeze({ outcome: "REFUSED", reason: "user-paused", attemptId: pending?.id ?? null, joined: false }));
    }
    if (this.releaseBlockedForRetry()) {
      this.reportPlaybackStage("floor-retry-refused", pending, { reason: "release-pending" });
      return Promise.resolve(Object.freeze({ outcome: "REFUSED", reason: "release-pending", attemptId: pending?.id ?? null, joined: false }));
    }
    const key = `reservation:${reservation.id}`;
    const running = this.floorRetryTasks.get(key);
    if (running) {
      // One logical user action in flight: both taps observe the same *new*
      // attempt. This is not a join to the old request.
      this.reportPlaybackStage("floor-retry-coalesced", pending, { reason: "retry-in-flight" });
      return running.then(result => Object.freeze({ ...result, joined: true }));
    }
    const flight = createDeferred();
    const task = flight.promise;
    this.floorRetryTasks.set(key, task);
    // The unlock callback runs synchronously in the gesture, but can call
    // back into retry before its first await. Publish the flight first.
    flight.resolve(this.performFloorRetry(reservation, { gesture, unlock, unlockPromise, transitionId }));
    return task.finally(() => {
      if (this.floorRetryTasks.get(key) === task) this.floorRetryTasks.delete(key);
    });
  }

  /**
   * Ownership fence for an explicit Floor retry that has crossed an async
   * boundary (for example waiting for the old media handle to stop).
   *
   * It reuses the same `floorNavigationReservationIsLive()` predicate as
   * playback admission and adds only the runtime/identity/user-intent checks
   * that predicate does not own. A non-null return value means the retry lost
   * its authority and must refuse without allocating a demand, a request id,
   * a deadline or a WAITING state.
   */
  floorRetryOwnership(reservation, transitionId = null, { allowSourceRenewal = false } = {}) {
    if (this.disposed) return "disposed";
    if (!reservation || reservation.cancelled
      || this.floorNavigationReservations.get(String(reservation.id)) !== reservation) return "stale-floor-owner";
    if (transitionId != null && Number(transitionId) !== Number(reservation.transitionId)) return "stale-floor-owner";
    if (this.stopLatch) return "user-stopped";
    if (this.userPaused) return "user-paused";
    if (!(this.settings.enabled || this.desiredEnabled)) return "music-off";
    if (this.releaseBlockedForRetry()) return "release-pending";
    const rejection = this.floorNavigationReservationRejection(reservation);
    const canRenew = allowSourceRenewal && reservation.state === "COMMITTED" && reservation.deferSelection
      && reservation.committedFloorKey === this.lastFloorKey
      && ["source-revision-mismatch", "cache-epoch-mismatch"].includes(rejection?.reason);
    if (rejection && !canRenew) return "stale-floor-owner";
    if (!this.evaluatePlaybackAuthority({
      purpose: "existing-request", source: "floor-readiness",
      owner: { lifecycleEpoch: reservation.lifecycleEpoch, runEpoch: reservation.runEpoch, transitionId: reservation.transitionId }
    })) return "stale-floor-owner";
    // Another request owns the physical attempt: never cancel or overwrite it.
    if (this.pendingPlayback) return "attempt-in-flight";
    return null;
  }

  async performFloorRetry(reservation, { gesture = false, unlock = null, unlockPromise = null, transitionId = null } = {}) {
    const result = (outcome, reason = null, attemptId = null, extra = {}) => Object.freeze({
      outcome, reason, attemptId, joined: false, ...extra
    });
    let unlockResult = null;
    if (gesture && typeof unlock === "function") {
      try { unlockResult = Promise.resolve(unlock()); } catch { unlockResult = null; }
    }
    if (gesture && unlockPromise) unlockResult = unlockPromise;
    // The unlock may still be pending (AudioContext resume). Never start the
    // attempt blind on a rejected gesture, but never block on a slow resume:
    // a rejection settles through the attempt classification instead.
    unlockResult?.catch?.(() => {});
    // Fence every request that belongs to this reservation, whether it is
    // still loading, recoverable or already timed out. The new attempt never
    // inherits the old request id, deadline or WAITING state.
    const pending = this.pendingPlayback;
    // Confirm the floor/selection before cancelling anything, including a
    // request that still happens to carry the now-stale reservation id.
    const initialRefusal = this.floorRetryOwnership(reservation, transitionId, { allowSourceRenewal: true });
    if (initialRefusal && (initialRefusal !== "attempt-in-flight" || pending?.floorNavigationReservationId !== reservation.id)) {
      return result("REFUSED", initialRefusal, null);
    }
    if (pending && pending.floorNavigationReservationId === reservation.id) {
      this.reportPlaybackStage("floor-retry-fence", pending, {
        reason: this.monotonicNow() >= pending.deadlineAt ? "attempt-expired" : "explicit-retry",
        previousRequestId: pending.id,
        previousState: pending.state
      });
      try {
        await this.cancelPendingPlayback({
          reason: "explicit-floor-retry",
          preserveForeground: Boolean(this._handle),
          suppressIdle: true
        });
      } catch { /* the cleanup fence owns late completions */ }
      if (this.pendingPlayback) {
        return result("REFUSED", "attempt-in-flight", this.pendingPlayback.id);
      }
      if (this.disposed) return result("REFUSED", "disposed", null);
    }
    // A committed Floor is owned by its floor/selection identity, not by the
    // request-scoped demand id. Re-check the ownership predicate before the
    // first await as well; the post-await re-check below is the authoritative
    // fence for the attempt.
    const beforeStopRefusal = this.floorRetryOwnership(reservation, transitionId, { allowSourceRenewal: true });
    if (beforeStopRefusal) return result("REFUSED", beforeStopRefusal, null);
    // A live handle for the same candidate would make `playCurrent()` return
    // early without a new request. Explicit retry wants a fresh attempt, so
    // stop that handle first (this also resets a suspended/dead element).
    const handle = this.handle;
    if (handle && String(this.activeTrackId) === String(reservation.candidateId) && this.isHandleAlive(handle)) {
      try { await this.stopActive(handle, { reason: "explicit-floor-retry" }); } catch { /* cleanup is best effort */ }
    }
    // The stop is an asynchronous boundary. Cancellation, a new departure, a
    // next Floor, a manual track change, music OFF/Stop/pause, a title return
    // or a new run may all have happened while it was pending. Re-evaluate the
    // full ownership fence before allocating any new attempt or deadline.
    const afterStopRefusal = this.floorRetryOwnership(reservation, transitionId, { allowSourceRenewal: true });
    if (afterStopRefusal) {
      this.reportPlaybackStage("floor-retry-refused", null, {
        reason: afterStopRefusal,
        reservationId: String(reservation.id),
        transitionId: reservation.transitionId ?? null,
        stage: "after-stop"
      });
      return result("REFUSED", afterStopRefusal, null);
    }
    const staleSource = this.floorNavigationReservationRejection(reservation);
    if (staleSource) {
      // Retry may reopen only the same candidate for the same committed
      // floor. Discard Phase A's old resource/lease before binding the new
      // metadata. No previously open handle may cross this fence.
      const track = this.trackById.get(String(reservation.candidateId));
      this.cancelFloorNavigationPrefetch(reservation, "candidate-revision-changed");
      reservation.sourceLease = null;
      reservation.sourceRevision = Math.max(0, Number(track.sourceRevision) || 0);
      reservation.cacheEpoch = Math.max(0, Number(track.cacheEpoch) || 0);
      this.reportPrefetchStage("floor-source-renewed", reservation, staleSource);
    }
    const attemptStartedAt = this.monotonicNow();
    this.reportPlaybackStage("floor-retry-start", null, {
      reservationId: String(reservation.id), transitionId: reservation.transitionId,
      candidateTrackId: reservation.candidateId == null ? null : String(reservation.candidateId),
      reason: "floor-readiness"
    });
    const started = this.startCommittedFloorPlayback(reservation, "floor-readiness");
    // Never await the whole attempt: the host needs the attempt identity now.
    // A rejection is already classified by the attempt itself.
    Promise.resolve(started).catch(() => false);
    const created = this.pendingPlayback;
    if (created && String(created.floorNavigationReservationId ?? "") === String(reservation.id)) {
      return result("STARTED", null, created.id, {
        settled: false,
        deadlineAt: created.deadlineAt,
        elapsedMs: Math.max(0, this.monotonicNow() - attemptStartedAt)
      });
    }
    return result("FAILED", this.lastError ? "track-failed" : "start-refused", null, { settled: true });
  }

  floorNavigationTarget(reservationId) {
    const reservation = this.floorNavigationReservations.get(String(reservationId ?? ""));
    if (!reservation) return null;
    const { candidateId, sourceRevision, cacheEpoch } = reservation;
    return { candidateId, sourceRevision, cacheEpoch, reason: this.floorNavigationReservationRejection(reservation)?.reason ?? null };
  }

  waitForCommittedFloorSourceMetadata(reservationId) {
    const reservation = this.floorNavigationReservations.get(String(reservationId ?? ""));
    const write = reservation?.sourceMetadataWrite;
    if (!write || this.pendingPlayback || this._handle !== write.pending.committedHandle
      || this.operationEpoch !== write.pending.operationEpoch || this.playbackDemand?.id !== write.pending.demandId) return null;
    const reason = this.floorNavigationReservationRejection(reservation)?.reason;
    if (reason !== "source-revision-mismatch" && reason !== "cache-epoch-mismatch") return null;
    // The save is already durable. Wait at most the existing storage budget;
    // then the host revalidates the full owner or selects a safe fallback.
    return new Promise(resolve => {
      const timer = this.setTimer(resolve, MUSIC_PERSIST_TIMEOUT_MS);
      const finish = () => { this.clearTimer(timer); resolve(); };
      write.update.then(finish, finish);
    });
  }

  /** Phase A status for hosts/diagnostics. Never creates a playback request. */
  floorNavigationPrefetchState(reservationId) {
    return this.floorNavigationReservations.get(String(reservationId ?? ""))?.prefetchState ?? null;
  }

  floorNavigationPrefetch(reservationId) {
    const reservation = this.floorNavigationReservations.get(String(reservationId ?? ""));
    if (!reservation) return null;
    return Object.freeze({
      state: reservation.prefetchState,
      candidateId: reservation.candidateId ?? null,
      failure: reservation.prefetchFailure ?? null,
      task: reservation.prefetchTask ?? null,
      sourceReady: Boolean(reservation.prefetchedSource)
    });
  }

  startCommittedFloorPlayback(reservation, source) {
    // Defence in depth: `playCurrent()` must never be reached with a demand
    // that was allocated for an invalid/expired reservation. Validate the
    // same ownership fence before `setPlaybackDemand()`, because a demand
    // mutation is already a visible new request intent. An old retry that lost
    // its ownership must not change the current request's demand.
    const refusal = this.floorRetryOwnership(reservation);
    if (refusal) {
      this.reportPlaybackStage("floor-retry-refused", null, {
        reason: refusal,
        reservationId: reservation == null ? null : String(reservation.id),
        transitionId: reservation?.transitionId ?? null,
        stage: "commit-playback"
      });
      return Promise.resolve(false);
    }
    const demand = this.setPlaybackDemand(source);
    if (!demand) return Promise.resolve(false);
    reservation.demandId = demand.id;
    return this.playCurrent({
      source,
      floorNavigationReservationId: reservation.id,
      confirmedFloorKey: reservation.committedFloorKey,
      plannedCandidate: true
    });
  }

  tryDeferredFloorFallback(pending) {
    const reservation = this.floorNavigationReservations.get(String(pending.floorNavigationReservationId));
    if (!reservation?.deferSelection || !reservation.startsPlaylist || reservation.state !== "COMMITTED"
      || reservation.attemptedTracks.size >= MUSIC_RECOVERY_MAX_CANDIDATES
      || !this.floorNavigationReservationIsLive(reservation) || this.userPaused || this.stopLatch
      || !(this.settings.enabled || this.desiredEnabled)) return false;
    const plan = this.planRecovery({ trigger: "floor-readiness", includeSelected: true });
    const candidateId = plan.candidateIds.find(id => !reservation.attemptedTracks.has(String(id)));
    const track = this.trackById.get(String(candidateId));
    if (!track) return false;
    reservation.attemptedTracks.add(String(candidateId));
    reservation.candidateId = String(candidateId);
    reservation.sourceRevision = Math.max(0, Number(track.sourceRevision) || 0);
    reservation.cacheEpoch = Math.max(0, Number(track.cacheEpoch) || 0);
    reservation.sourceLease = null;
    this.startCommittedFloorPlayback(reservation, "floor-readiness");
    return true;
  }

  continueFloorTransitionWithGameBgm({ reservationId = null, transitionId = null, committedFloorId = null, committed = false } = {}) {
    if (transitionId == null && committed && this.hostFacts?.committedFloorId === committedFloorId) {
      this.cancelPendingPlayback({ reason: "floor-game-bgm", stopActive: true }).catch(() => {});
      return true;
    }
    const reservation = reservationId == null
      ? [...this.floorNavigationReservations.values()].find(item => item.transitionId === Number(transitionId))
      : this.floorNavigationReservations.get(String(reservationId));
    if (reservation && reservation.transitionId === Number(transitionId)) {
      reservation.state = "BYPASSED";
      reservation.cancelled = true;
      reservation.sourceLease = null;
      this.cancelFloorNavigationPrefetch(reservation, "stairs-game-bgm");
      reservation.bypassSignal?.resolve(Object.freeze({
        outcome: "BYPASSED",
        transitionId: reservation.transitionId,
        runEpoch: reservation.runEpoch,
        candidateId: reservation.candidateId
      }));
      const pending = this.pendingPlayback;
      if (pending?.floorNavigationReservationId === reservation.id) {
        pending.sourceLease = null;
        this.cancelPendingPlayback({ reason: "stairs-game-bgm", preserveForeground: Boolean(this._handle), suppressIdle: true }).catch(() => {});
      }
      if (committed && this._handle?.musicTransitionId === Number(transitionId)) {
        this.stopActive(this._handle, { reason: "stairs-game-bgm" }).catch(() => {});
      }
      return true;
    }
    if (committed && this._handle?.musicTransitionId === Number(transitionId)
      && Number(this.hostFacts?.committedFloorId) === Number(committedFloorId)) {
      this.stopActive(this._handle, { reason: "stairs-game-bgm" }).catch(() => {});
      return true;
    }
    return false;
  }

  reconcileNavigationCandidates() {
    if (!this.playlistNavigator || !Array.isArray(this.tracks)) return null;
    const plan = this.navigationCandidatePlan({ trigger: "navigation-membership" });
    return this.playlistNavigator.reconcileCandidates(plan.candidateIds, {
      catalogRevision: this.catalogRevision, sourceHealthGeneration: plan.healthGeneration,
      selectedTrackId: this.settings.currentTrackId
    });
  }

  clearRecoveryTimer() {
    this.recoveryTimerSequence = (this.recoveryTimerSequence || 0) + 1;
    if (this.recoveryTimer != null) this.clearTimer(this.recoveryTimer);
    this.recoveryTimer = null;
    this.recoveryTimerAt = null;
    this.recoveryTimerOwner = null;
  }

  scheduleRecoveryRetry(retryAt) {
    const at = Number(retryAt);
    if (!Number.isFinite(at) || at <= this.monotonicNow() || this.disposed
      || !(this.settings.enabled || this.desiredEnabled) || this.stopLatch) return false;
    const demand = this.playbackDemand || this.authorizeNewPlaybackPlan({ source: "cooldown-expiry" });
    if (!demand || !this.evaluatePlaybackAuthority({ purpose: "automatic-plan", source: "cooldown-expiry", demandId: demand.id })) return false;
    if (this.recoveryTimer != null && this.recoveryTimerAt === at
      && this.recoveryTimerOwner?.demandId === demand.id) return true;
    this.clearRecoveryTimer();
    const owner = Object.freeze({
      id: this.recoveryTimerSequence,
      lifecycleEpoch: this.lifecycleEpoch,
      runEpoch: this.hostFacts?.runEpoch ?? null,
      committedFloorId: this.hostFacts?.committedFloorId ?? null,
      transitionId: this.hostFacts?.transitionId ?? null,
      selectionRevision: this.userSelectionRevision,
      demandId: demand.id,
      enabled: Boolean(this.settings.enabled || this.desiredEnabled)
    });
    this.recoveryTimerOwner = owner;
    this.recoveryTimerAt = at;
    this.recoveryTimer = this.setTimer(() => {
      if (this.recoveryTimerOwner !== owner || owner.id !== this.recoveryTimerSequence) return;
      this.recoveryTimer = null;
      this.recoveryTimerAt = null;
      this.recoveryTimerOwner = null;
      const facts = this.hostFacts || {};
      const ownerStillCurrent = !this.disposed
        && owner.lifecycleEpoch === this.lifecycleEpoch
        && owner.runEpoch === (facts.runEpoch ?? null)
        && owner.committedFloorId === (facts.committedFloorId ?? null)
        && owner.transitionId === (facts.transitionId ?? null)
        && owner.selectionRevision === this.userSelectionRevision
        && owner.demandId === this.playbackDemand?.id
        && owner.enabled === Boolean(this.settings.enabled || this.desiredEnabled);
      if (!ownerStillCurrent || !this.isHostVisible() || this.handle || this.pendingPlayback
        || !this.evaluatePlaybackAuthority({ purpose: "automatic-plan", source: "cooldown-expiry", owner, demandId: owner.demandId })) return;
      this.recoverFromHost({ trigger: "cooldown-expiry", expectedOwner: owner }).catch(() => {});
    }, Math.max(0, at - this.monotonicNow()));
    return true;
  }

  async recoverFromHost({ trigger = "host-recovery", gesture = false, explicitPlay = false, demandId = null, expectedOwner = null, unlock = null, unlockPromise = null } = {}) {
    if (this.disposed || !(this.settings.enabled || this.desiredEnabled)) return false;
    if (expectedOwner && (expectedOwner.demandId !== this.playbackDemand?.id
      || expectedOwner.runEpoch !== (this.hostFacts?.runEpoch ?? null)
      || expectedOwner.selectionRevision !== this.userSelectionRevision)) return false;
    if (this.pendingPlayback) {
      if (!this.evaluatePlaybackAuthority({ purpose: "existing-request", source: trigger, owner: this.pendingPlayback.hostOwner, demandId: this.pendingPlayback.demandId })) return false;
      return this.retryPendingPlayback();
    }
    let demand = demandId == null ? this.playbackDemand : this.playbackDemand?.id === demandId ? this.playbackDemand : null;
    if (explicitPlay && !demand) demand = this.setPlaybackDemand(trigger, { explicit: true, clearStopLatch: true });
    const activeHandle = this.handle;
    if (activeHandle && this.isHandleAlive(activeHandle)) {
      if (this.gestureWaitOwnerIsCurrent() && this.gestureWaitOwner.handle === activeHandle) {
        if (!gesture || this.mediaPauseRequired) return false;
        return this.resumeActiveHandle({ handle: activeHandle, trigger, explicit: Boolean(explicitPlay), gesture, unlock, unlockPromise });
      }
      const observation = this.mediaPauseObservation;
      const pauseOwner = observation?.owner;
      const contextOwner = this.captureAudioContextOwner();
      const observationIsCurrent = observation?.reason === "external-interruption"
        && observation.pauseRevision === this.pauseRevision
        && pauseOwner?.handleGeneration === this.activeHandleGeneration
        && pauseOwner?.lifecycleEpoch === this.lifecycleEpoch
        && pauseOwner?.runEpoch === (this.hostFacts?.runEpoch ?? null)
        && pauseOwner?.floorId === (this.hostFacts?.committedFloorId ?? null)
        && pauseOwner?.transitionId === (this.hostFacts?.transitionId ?? null)
        && pauseOwner?.selectionRevision === this.userSelectionRevision
        && pauseOwner?.demandId === (this.playbackDemand?.id ?? null)
        && pauseOwner?.contextIdentity === contextOwner.identity
        && pauseOwner?.contextGeneration === contextOwner.generation;
      if (!activeHandle.element?.paused || this.mediaPauseRequired || !observationIsCurrent
        || (!explicitPlay && this.hostFacts?.visible === false)) return false;
      if (!demand) demand = this.playbackDemand;
      if (!demand || (demandId != null && demand.id !== demandId)) return false;
      return this.resumeActiveHandle({ activeHandle, handle: activeHandle, trigger, explicit: Boolean(explicitPlay), gesture, unlock, unlockPromise });
    }
    if (!demand) demand = this.authorizeNewPlaybackPlan({ source: trigger });
    if (!demand || !this.evaluatePlaybackAuthority({
      purpose: explicitPlay ? "explicit-enable" : "automatic-plan",
      source: trigger,
      owner: expectedOwner,
      demandId: demand.id,
      explicit: Boolean(explicitPlay)
    })) return false;
    const plan = this.planRecovery({
      selectedTrackId: this.settings.currentTrackId,
      trigger,
      includeSelected: true,
      forceTrackIds: gesture ? [this.settings.currentTrackId] : []
    });
    if (!plan.candidateIds.length) {
      this.availability = "unavailable";
      if (plan.retryAt != null) this.scheduleRecoveryRetry(plan.retryAt);
      return false;
    }
    return this.startEnabledPlaylist({
      source: trigger,
      modal: false,
      forceTrackIds: gesture ? [this.settings.currentTrackId] : [],
      explicitAction: Boolean(explicitPlay),
      demandId: demand.id
    });
  }

  async disableAfterAllFailures(errors = []) {
    this.lastError = errors.length ? t("music-runtime.playlist-unplayable", { errors: errors.join(" / ") }) : (this.lastError || t("music-runtime.no-playable-track"));
    await this.cancelPendingPlayback({ reason: "all-tracks-failed" });
    await this.stopCurrent();
    // Availability is observed independently from the user's persisted ON
    // intent. A later source recovery or explicit retry can act on that intent.
    this.desiredEnabled = Boolean(this.settings.enabled);
    this.availability = "unavailable";
    if (this.settings.enabled) this.persistSettingsInBackground();
    this.onSuppressionChange?.(false);
    if (this.lastRecoveryPlan?.retryAt != null) this.scheduleRecoveryRetry(this.lastRecoveryPlan.retryAt);
    this.onHostAudioPolicyChange?.();
  }

  revokeUrl(url, needsRevoke) {
    if (!url || !needsRevoke) return;
    try { this.objectUrl.revokeObjectURL(url); } catch { /* no-op */ }
  }

  analysisSnapshot() {
    const active = this.analysisActiveWork?.runId === this.analysisRunId
      && !this.analysisActiveWork.controller.signal.aborted ? this.analysisActiveWork : null;
    const activeId = active?.id ?? null;
    const activeTrack = activeId ? this.tracks.find(track => String(track.id) === activeId) : null;
    const waitingRequest = this.manualAnalysisRequest || this.normalizationAnalysisRequest;
    const total = waitingRequest?.candidateIds ? waitingRequest.candidateIds.length + (waitingRequest.recordedCompleted || 0) : this.analysisTotal;
    const excluded = waitingRequest?.excluded ?? this.analysisExcluded;
    const completed = waitingRequest?.candidateIds ? waitingRequest.recordedCompleted || 0 : this.analysisCompleted;
    const errors = waitingRequest?.candidateIds ? waitingRequest.recordedErrors || 0 : this.analysisErrors;
    const sourceCleanupPending = this.analysisCleanupOwners.size > Number(Boolean(active?.physicalOwner && this.analysisCleanupOwners.has(active.physicalOwner)));
    const playbackCleanupPending = this.stopLatch && this.foregroundCleanupOwners.size > 0;
    const cleanupPending = sourceCleanupPending || playbackCleanupPending;
    const queued = this.analysisQueue.length + (waitingRequest?.candidateIds?.length ?? Number(Boolean(waitingRequest)));
    const activeProgress = active?.work.snapshot() ?? null;
    const waitingReason = sourceCleanupPending ? "source-cleanup"
      : playbackCleanupPending || this.playbackPriorityActive() ? "playback-cleanup"
        : waitingRequest && this.handle ? "playback-active"
          : activeProgress?.phase === "waiting" || (!active && queued) ? "resource-owner" : null;
    const status = activeProgress && activeProgress.phase !== "waiting" ? "running"
      : queued || active ? "waiting" : this.analysisOutcome || "idle";
    return {
      total, completed, errors, queued, excluded, status, cleanupPending,
      succeeded: Math.max(0, completed - errors),
      waitingReason,
      deferred: Boolean(
        [...this.analysisStates.values()].some(state => state === "DEFERRED")
        || this.manualAnalysisRequest
        || this.normalizationAnalysisRequest
      ),
      activeTrackId: activeId,
      activeTrackName: activeTrack?.name || activeTrack?.relativePath || null,
      activeWork: activeProgress,
      running: Boolean(active),
      progress: total ? Math.min(1, completed / total) : 0
    };
  }

  notifyAnalysis() {
    this.analysisSummary = this.analysisSnapshot();
    this.publishReadModel("selectedAnalysis");
    this.onAnalysisChange?.(this.analysisSummary);
  }

  startBackgroundAnalysis({ delayMs = 900, currentFirst = false } = {}) {
    if (this.disposed) return false;
    clearTimeout(this.analysisStartTimer);
    this.analysisStartToken += 1;
    const startToken = this.analysisStartToken;
    this.analysisIdleRequested = true;
    this.analysisIdleCurrentFirst = Boolean(currentFirst);
    const playbackGeneration = this.playGeneration;
    this.analysisStartTimer = setTimeout(() => {
      this.analysisStartTimer = null;
      if (startToken !== this.analysisStartToken || !this.analysisIdleRequested
        || playbackGeneration !== this.playGeneration || this.playbackPriorityActive() || this.handle
        || this.analysisCleanupOwners.size || this.disposed) return;
      this.startAnalysis({
        missingOnly: true,
        force: false,
        currentFirst,
        automatic: true,
        requestKind: "idle"
      });
    }, Math.max(0, Number(delayMs) || 0));
  }

  analysisWorkKey(track) {
    if (!track) return null;
    return musicAnalysisJobKey(track, LOUDNESS_ANALYSIS_ALGORITHM, track.cacheEpoch);
  }

  cancelQueuedNormalizationAnalysis() {
    const pendingId = String(this.normalizationAnalysisRequest?.trackIds?.[0] ?? "");
    if (pendingId && (this.analysisStates.get(pendingId) === "QUEUED"
      || this.analysisStates.get(pendingId) === "DEFERRED")
      && !this.analysisQueue.includes(pendingId)) {
      this.analysisStates.delete(pendingId);
    }
    if (this.analysisQueueKind !== "normalization") {
      this.normalizationAnalysisRequest = null;
      return false;
    }
    this.analysisRunId += 1;
    this.analysisJobScheduler.cancelAll();
    this.analysisController?.abort();
    const cancelledIds = new Set([...this.analysisQueue, this.analysisActiveWork?.id].filter(Boolean).map(String));
    this.analysisQueue = [];
    this.analysisQueuedIds.clear();
    this.analysisQueueKeys.clear();
    this.analysisQueueKind = null;
    this.analysisQueueRequest = null;
    this.analysisAutomatic = false;
    this.normalizationAnalysisRequest = null;
    for (const id of cancelledIds) {
      if (this.analysisStates.get(id) === "QUEUED" || this.analysisStates.get(id) === "ANALYZING") {
        this.analysisStates.delete(id);
      }
    }
    this.notifyAnalysis();
    return true;
  }

  resumeAnalysisRequests() {
    if (this.disposed || this.analysisWorkerPromise || this.analysisCleanupOwners.size
      || this.playbackPriorityActive()) return false;
    if (this.analysisQueue.length) {
      this.kickAnalysisQueue();
      return true;
    }
    if (this.normalizationAnalysisRequest) {
      const request = this.normalizationAnalysisRequest;
      const trackId = String(request.trackIds?.[0] ?? "");
      const requestedTrack = this.tracks.find(track => String(track.id) === trackId);
      if (requestedTrack && this.analysisJobScheduler.isBlocked(requestedTrack, LOUDNESS_ANALYSIS_ALGORITHM)) return false;
      if (!trackId || trackId !== String(this.settings.currentTrackId ?? "")) {
        this.normalizationAnalysisRequest = null;
        this.normalizationAnalysisTrackIds.delete(trackId);
        if (this.analysisStates.get(trackId) === "DEFERRED") this.analysisStates.delete(trackId);
      } else {
        this.normalizationAnalysisRequest = null;
        this.startAnalysis({ ...request, automatic: false, requestKind: "normalization", internalResume: true });
        return true;
      }
    }
    if (this.manualAnalysisRequest) {
      const request = this.manualAnalysisRequest;
      if (!this.handle || (!request.stopPlayback && this.isCurrentOnlyAnalysisRequest(request))) {
        this.manualAnalysisRequest = null;
        this.startAnalysis({ ...request, automatic: false, requestKind: "manual", internalResume: true });
        return true;
      }
    }
    if (this.analysisIdleRequested && !this.handle) {
      this.startBackgroundAnalysis({ delayMs: 250, currentFirst: this.analysisIdleCurrentFirst });
      return true;
    }
    return false;
  }

  startAnalysis({
    trackIds = null,
    missingOnly = true,
    force = false,
    currentFirst = true,
    automatic = false,
    requestKind = null,
    internalResume = false,
    candidateIds = null,
    excluded = 0,
    recordedCompleted = 0,
    recordedErrors = 0,
    stopPlayback = false
  } = {}) {
    if (this.disposed) return this.analysisSnapshot();
    clearTimeout(this.analysisStartTimer);
    this.analysisStartTimer = null;
    this.analysisStartToken += 1;
    const kind = ["manual", "normalization", "idle"].includes(requestKind)
      ? requestKind
      : (automatic ? "idle" : "manual");
    if (kind === "manual") {
      this.clearTimer(this.manualAnalysisWaitTimer);
      this.manualAnalysisWaitTimer = null;
    }
    if (!internalResume) this.analysisJobScheduler.eligibilityChanged();
    const request = {
      trackIds: Array.isArray(trackIds) && trackIds.length ? trackIds.map(id => String(id)) : null,
      missingOnly: Boolean(missingOnly),
      force: Boolean(force),
      currentFirst: Boolean(currentFirst),
      requestKind: kind,
      stopPlayback, recordedCompleted, recordedErrors
    };
    const currentOnly = this.isCurrentOnlyAnalysisRequest(request);
    const stableCurrent = kind !== "idle" && !stopPlayback && currentOnly && this.isStablePlaybackForTrack(request.trackIds[0]);
    const unique = [...new Set(request.trackIds ?? this.trackById.keys())].filter(id => this.trackById.has(id));
    const candidates = candidateIds ? [...candidateIds] : unique.filter(id => {
      const track = this.trackById.get(id);
      if (request.force) return true;
      const status = this.trackAnalysisState(track);
      if (!request.missingOnly) return status !== "DONE";
      return status !== "DONE" && !(status === "ERROR" && track.loudnessAnalysis?.retryable !== true);
    });
    request.candidateIds = candidates;
    request.excluded = candidateIds ? excluded : unique.length - candidates.length;
    const currentId = this.settings.currentTrackId == null ? null : String(this.settings.currentTrackId);
    if (!candidateIds && request.currentFirst && currentId && candidates.includes(currentId)) {
      candidates.splice(candidates.indexOf(currentId), 1);
      candidates.unshift(currentId);
    }
    const blockedByStablePlayback = Boolean(this.handle && !stableCurrent);
    const pendingPhysicalCleanup = this.analysisCleanupOwners.size
      && (!this.analysisActiveWork || this.analysisActiveWork.controller.signal.aborted);
    if (this.playbackPriorityActive() || blockedByStablePlayback || this.disposed
      || (kind === "idle" && this.handle) || pendingPhysicalCleanup) {
      if (kind === "idle") {
        this.analysisIdleRequested = !this.disposed;
        this.analysisIdleCurrentFirst = Boolean(currentFirst);
      } else if (kind === "normalization" && !this.disposed) {
        this.normalizationAnalysisRequest = request;
        if (currentOnly) this.analysisStates.set(String(request.trackIds[0]), "DEFERRED");
      } else if (!this.disposed) {
        this.manualAnalysisRequest = request;
        if (currentOnly) this.analysisStates.set(String(request.trackIds[0]), "DEFERRED");
        if (stopPlayback) {
          this.manualAnalysisWaitTimer = this.setTimer(() => {
            if (this.manualAnalysisRequest === request) this.cancelAnalysis({ outcome: "timed-out" });
          }, MUSIC_HOST_WAIT_BUDGET_MS);
          this.manualAnalysisWaitTimer?.unref?.();
        }
      }
      this.notifyAnalysis();
      return this.analysisSnapshot();
    }

    const requestedTrack = currentOnly
      ? this.tracks.find(track => String(track.id) === String(request.trackIds[0]))
      : null;
    const requestedKey = this.analysisWorkKey(requestedTrack);
    const activeSame = Boolean(
      requestedKey
      && this.analysisActiveWork?.key === requestedKey
      && this.analysisActiveWork.runId === this.analysisRunId
      && !this.analysisActiveWork.controller.signal.aborted
    );
    const queuedSameId = requestedTrack && this.analysisQueueKeys.get(String(requestedTrack.id)) === requestedKey;
    const queuedSame = Boolean(requestedKey && queuedSameId);
    const coalescesCurrentWork = activeSame || queuedSame;
    if (coalescesCurrentWork && !(kind === "normalization" && this.analysisQueueKind === "idle")) {
      if (kind === "normalization") {
        this.normalizationAnalysisRequest = null;
        this.normalizationAnalysisTrackIds.add(String(requestedTrack.id));
        if (queuedSame && this.analysisQueue[0] !== String(requestedTrack.id)) {
          this.analysisQueue = this.analysisQueue.filter(id => id !== String(requestedTrack.id));
          this.analysisQueue.unshift(String(requestedTrack.id));
        }
      } else if (kind === "manual" && this.manualAnalysisRequest
        && this.isCurrentOnlyAnalysisRequest(this.manualAnalysisRequest)
        && this.analysisWorkKey(this.tracks.find(track => String(track.id) === String(this.manualAnalysisRequest.trackIds[0]))) === requestedKey) {
        this.manualAnalysisRequest = null;
      }
      this.notifyAnalysis();
      return this.analysisSnapshot();
    }

    if (kind === "normalization" && this.analysisWorkerPromise && this.analysisQueueKind === "manual") {
      this.normalizationAnalysisRequest = request;
      if (currentOnly) this.analysisStates.set(String(request.trackIds[0]), "QUEUED");
      this.notifyAnalysis();
      return this.analysisSnapshot();
    }
    if (kind === "idle" && this.analysisWorkerPromise && this.analysisQueueKind !== "idle") {
      this.analysisIdleRequested = true;
      this.analysisIdleCurrentFirst = Boolean(currentFirst);
      this.notifyAnalysis();
      return this.analysisSnapshot();
    }
    if (kind === "manual" && this.analysisWorkerPromise && this.analysisQueueKind === "normalization") {
      this.normalizationAnalysisRequest = this.analysisQueueRequest;
    }
    if ((kind === "normalization" || kind === "manual") && this.analysisWorkerPromise
      && this.analysisQueueKind === "idle") {
      this.analysisIdleRequested = true;
      this.analysisIdleCurrentFirst = Boolean(this.analysisQueueRequest?.currentFirst);
    }

    if (kind === "normalization") this.normalizationAnalysisRequest = null;
    if (kind === "manual") this.manualAnalysisRequest = null;
    if (kind === "idle") {
      this.analysisIdleRequested = false;
      this.analysisIdleCurrentFirst = Boolean(currentFirst);
    }
    const runId = ++this.analysisRunId;
    if (this.analysisWorkerPromise) this.analysisController?.abort();
    for (const [id, status] of this.analysisStates) {
      if (status === "QUEUED" && !candidates.includes(id)) this.analysisStates.delete(id);
    }
    this.analysisQueue = [...candidates];
    this.analysisQueuedIds = new Set(candidates);
    this.analysisQueueKeys = new Map(candidates.map(id => {
      const track = this.tracks.find(item => String(item.id) === id);
      return [id, this.analysisWorkKey(track)];
    }));
    this.analysisQueueKind = candidates.length ? kind : null;
    this.analysisQueueRequest = candidates.length ? request : null;
    this.analysisTotal = candidates.length + recordedCompleted;
    this.analysisCompleted = recordedCompleted;
    this.analysisErrors = recordedErrors;
    this.analysisExcluded = request.excluded;
    this.analysisOutcome = candidates.length ? null : "success";
    this.analysisAutomatic = Boolean(kind === "idle" && candidates.length);
    if (!candidates.length) {
      if (kind === "normalization") this.normalizationAnalysisRequest = null;
      if (kind === "manual") this.manualAnalysisRequest = null;
    }
    for (const id of candidates) this.analysisStates.set(id, "QUEUED");
    this.notifyAnalysis();
    if (candidates.length) this.kickAnalysisQueue();
    else this.resumeAnalysisRequests();
    return this.analysisSnapshot();
  }

  kickAnalysisQueue() {
    if (this.analysisWorkerPromise || this.analysisCleanupOwners.size || !this.analysisQueue.length) {
      if (!this.analysisWorkerPromise && !this.analysisCleanupOwners.size && !this.analysisQueue.length) {
        this.resumeAnalysisRequests();
      }
      return;
    }
    const runId = this.analysisRunId;
    const kind = this.analysisQueueKind || "manual";
    const request = this.analysisQueueRequest;
    this.analysisWorkerPromise = this.processAnalysisQueue(runId, kind, request)
      .catch(() => {})
      .finally(() => {
        this.analysisWorkerPromise = null;
        if (this.analysisRunId === runId) {
          this.analysisController = null;
          this.analysisAutomatic = false;
          this.analysisRunning = false;
          if (!this.analysisQueue.length) {
            this.analysisQueueKind = null;
            this.analysisQueueRequest = null;
            if (!this.analysisOutcome && this.analysisCompleted >= this.analysisTotal) {
              this.analysisOutcome = this.analysisErrors ? "failed" : "success";
            }
          }
          this.notifyAnalysis();
        } else if (!this.analysisQueue.length) this.analysisRunning = false;
        if (this.analysisQueue.length) this.kickAnalysisQueue();
        else {
          this.resumeAnalysisRequests();
          this.notifyPlaybackIdle();
        }
      });
  }

  async processAnalysisQueue(runId, kind, request) {
    this.analysisRunning = true;
    while (this.analysisQueue.length && runId === this.analysisRunId) {
      const nextId = this.analysisQueue[0];
      if (kind === "idle" && (this.playbackPriorityActive() || this.handle)) {
        this.analysisIdleRequested = true;
        this.analysisIdleCurrentFirst = Boolean(request?.currentFirst);
        for (const id of this.analysisQueue) {
          const track = this.tracks.find(item => String(item.id) === String(id));
          if (track) this.analysisJobScheduler.block(track, LOUDNESS_ANALYSIS_ALGORITHM, "playback-active");
          if (this.analysisStates.get(id) === "QUEUED") this.analysisStates.set(id, "DEFERRED");
        }
        this.analysisQueue = [];
        this.analysisQueuedIds.clear();
        this.analysisQueueKeys.clear();
        this.analysisQueueKind = null;
        this.analysisQueueRequest = null;
        this.analysisAutomatic = false;
        this.analysisController?.abort();
        break;
      }
      if (kind === "normalization" && !this.isStablePlaybackForTrack(nextId)) {
        this.normalizationAnalysisRequest = request;
        const blockedTrack = this.tracks.find(item => String(item.id) === String(nextId));
        if (blockedTrack) this.analysisJobScheduler.block(blockedTrack, LOUDNESS_ANALYSIS_ALGORITHM, "playback-not-stable");
        this.analysisStates.set(String(nextId), "DEFERRED");
        this.analysisQueue = [];
        this.analysisQueuedIds.clear();
        this.analysisQueueKeys.clear();
        this.analysisQueueKind = null;
        this.analysisQueueRequest = null;
        this.analysisAutomatic = false;
        this.analysisController?.abort();
        break;
      }
      const id = this.analysisQueue.shift();
      this.analysisQueuedIds.delete(id);
      this.analysisQueueKeys.delete(id);
      const track = this.tracks.find(item => String(item.id) === id);
      if (!track) {
        this.analysisTotal -= 1;
        this.analysisExcluded += 1;
        continue;
      }
      const reservation = this.analysisJobScheduler.reserve(track, LOUDNESS_ANALYSIS_ALGORITHM, {
        cacheEpoch: track.cacheEpoch,
        consumer: kind,
        force: Boolean(request?.force)
      });
      const jobOwner = reservation?.owner;
      if (!jobOwner) {
        this.analysisStates.set(id, "DEFERRED");
        if (kind === "normalization") this.normalizationAnalysisRequest = request;
        if (kind === "idle") this.analysisIdleRequested = true;
        this.analysisTotal -= 1;
        this.analysisExcluded += 1;
        continue;
      }
      this.analysisStates.set(id, "ANALYZING");
      const analysisController = new AbortController();
      this.analysisController = analysisController;
      const activeWork = {
        id,
        key: this.analysisWorkKey(track),
        runId,
        controller: analysisController,
        owner: jobOwner,
        work: createMusicAnalysisWork(analysisController, {
          now: () => this.monotonicNow(),
          setTimer: (...args) => this.setTimer(...args),
          clearTimer: timer => this.clearTimer(timer)
        }, () => this.notifyAnalysis())
      };
      this.analysisActiveWork = activeWork;
      this.notifyAnalysis();
      const normalizationTarget = kind !== "idle"
        && this.settings.normalization?.enabled
        && (this.normalizationAnalysisTrackIds.has(id) || String(this.activeTrackId) === id)
        ? this.captureNormalizationTarget(track)
        : null;
      try {
        const physical = this.withBackgroundIo(
          track.id,
          kind === "idle" ? "automatic" : "manual",
          async leaseSignal => {
            activeWork.work.report({ phase: "resolve" });
            const analysis = await this.analyzeTrackNow(track, leaseSignal, jobOwner, activeWork.work.report);
            throwIfPlaybackAborted(leaseSignal);
            let target = this.rebaseNormalizationTargetIdentity(normalizationTarget, track);
            if (this.settings.normalization?.enabled && String(this.activeTrackId) === id
              && !sourceLeaseIsVerified(this.activeSourceLease)) {
              activeWork.work.report({ phase: "verify" });
              await this.refreshActiveSourceLease(leaseSignal);
              throwIfPlaybackAborted(leaseSignal);
              target = this.captureNormalizationTarget(this.trackById.get(id), this.activeSourceLease);
            }
            return { analysis, target };
          },
          analysisController.signal
        );
        activeWork.physicalOwner = this.registerAnalysisCleanup(physical);
        const { analysis, target } = await waitForMusicAnalysis(physical, analysisController.signal);
        if (analysisController.signal.aborted || runId !== this.analysisRunId
          || !this.analysisJobScheduler.isCurrent(jobOwner)) break;
        const currentTrack = this.trackById.get(id);
        // The active handle's refresh can invalidate the record that this
        // job just saved. Leave the new revision eligible for analysis.
        if (!currentTrack || currentTrack.deleted === true || currentTrack.tombstoneAt != null
          || Number(currentTrack.sourceRevision || 0) !== jobOwner.sourceRevision
          || Number(currentTrack.cacheEpoch || 0) !== jobOwner.cacheEpoch) {
          throw playbackAbortError("Analysis source owner changed");
        }
        this.analysisStates.set(id, "DONE");
        this.applyLiveNormalizationGain(currentTrack, currentTrack?.loudnessAnalysis || analysis, target);
        this.normalizationAnalysisTrackIds.delete(id);
      } catch (error) {
        if (runId === this.analysisRunId && musicAnalysisTimedOut(error)) {
          this.endTimedOutAnalysis(id);
          break;
        }
        if (isAbortError(error) || analysisController.signal.aborted || runId !== this.analysisRunId) {
          const current = this.tracks.find(item => String(item.id) === id);
          const sourceOwnerChanged = !current || current.deleted === true || current.tombstoneAt != null
            || Math.max(0, Number(current.sourceRevision) || 0) !== jobOwner.sourceRevision
            || Math.max(0, Number(current.cacheEpoch) || 0) !== jobOwner.cacheEpoch;
          if (runId === this.analysisRunId && !analysisController.signal.aborted) {
            if (sourceOwnerChanged && current && current.deleted !== true && current.tombstoneAt == null) this.analysisStates.set(id, "STALE");
            else this.analysisStates.delete(id);
          }
          if (runId !== this.analysisRunId || analysisController.signal.aborted) break;
          this.analysisTotal -= 1;
          this.analysisExcluded += 1;
          continue;
        }
        if (!this.analysisJobScheduler.isCurrent(jobOwner)) break;
        const current = this.trackById.get(id);
        if (!current || Number(current.sourceRevision || 0) !== jobOwner.sourceRevision
          || Number(current.cacheEpoch || 0) !== jobOwner.cacheEpoch) break;
        this.analysisErrors += 1;
        const failure = createMusicAnalysisFailure(error, {
          trackId: track.id,
          sourceRevision: jobOwner.sourceRevision,
          cacheEpoch: jobOwner.cacheEpoch,
          sourceIdentity: loudnessSourceIdentityFor(current),
          phase: error?.phase || "analyze",
          transport: error?.transport || "unknown"
        });
        if (!failure) break;
        try {
          activeWork.work.report({ phase: "persist" });
          const persist = this.updateCatalogTracks([{
            id: track.id,
            loudnessAnalysis: failure,
            expectedSourceRevision: jobOwner.sourceRevision,
            expectedCacheEpoch: jobOwner.cacheEpoch
          }], {
            signal: analysisController.signal,
            timeoutMs: MUSIC_PERSIST_TIMEOUT_MS
          });
          activeWork.physicalOwner = this.registerAnalysisCleanup(persist);
          await waitForMusicAnalysis(persist, analysisController.signal);
        } catch (persistError) {
          if (runId === this.analysisRunId && musicAnalysisTimedOut(persistError)) {
            this.endTimedOutAnalysis(id);
            break;
          }
          if (analysisController.signal.aborted || runId !== this.analysisRunId) break;
        }
        if (analysisController.signal.aborted || runId !== this.analysisRunId) break;
        const published = this.trackById.get(id);
        if (!published || Number(published.sourceRevision || 0) !== jobOwner.sourceRevision
          || Number(published.cacheEpoch || 0) !== jobOwner.cacheEpoch) break;
        this.analysisStates.set(id, "ERROR");
        this.normalizationAnalysisTrackIds.delete(id);
      } finally {
        activeWork.work.close();
        if (this.analysisActiveWork === activeWork) this.analysisActiveWork = null;
        this.analysisJobScheduler.finish(jobOwner);
      }
      this.analysisCompleted += 1;
      this.notifyAnalysis();
    }
  }

  async analyzeTrackNow(track, signal = null, jobOwner = null, onProgress = null) {
    if (this.disposed) throw playbackAbortError("Music player is disposed");
    throwIfPlaybackAborted(signal);
    if (!track) throw new Error(t("music-runtime.analysis-no-track"));
    const resolver = this.resolveTrackAnalysisSource
      || this.resolveTrackSource
      || this.defaultResolveTrackSource.bind(this);
    let resolved = null;
    let sourceRevision = Math.max(0, Number(jobOwner?.sourceRevision ?? track.sourceRevision) || 0);
    let cacheEpoch = Math.max(0, Number(jobOwner?.cacheEpoch ?? track.cacheEpoch) || 0);
    const trackId = String(track.id);
    const currentAnalysisTrack = () => {
      throwIfPlaybackAborted(signal);
      const live = this.trackById.get(trackId);
      if (this.disposed || !live || live.deleted === true || live.tombstoneAt != null
        || Number(live.sourceRevision || 0) !== sourceRevision || Number(live.cacheEpoch || 0) !== cacheEpoch
        || (jobOwner && !this.analysisJobScheduler.isCurrent(jobOwner))) {
        throw playbackAbortError("Analysis source owner changed");
      }
      return live;
    };
    const verifiedIdentityFor = candidate => candidate?.sourceIdentityVerified === true
      ? normalizeLoudnessSourceIdentity(candidate.sourceIdentity)
      : candidate?.file ? loudnessSourceIdentityFor(track, { file: candidate.file }) : null;
    const diagnostic = {
      trackId: String(track.id),
      code: null,
      phase: "resolve",
      transport: null,
      message: ""
    };
    const report = payload => {
      if (!payload) return;
      if (payload.phase) diagnostic.phase = String(payload.phase);
      if (payload.code) diagnostic.code = String(payload.code);
      if (payload.transport) diagnostic.transport = String(payload.transport);
      if (payload.message) diagnostic.message = String(payload.message);
      onProgress?.(payload);
    };
    const annotate = (error, phase = diagnostic.phase, source = resolved) => {
      const result = error instanceof Error ? error : new Error(String(error || t("music-runtime.analysis-failed")));
      if (!result.phase) result.phase = phase;
      if (!result.transport) result.transport = source?.transport || diagnostic.transport || "unknown";
      if (result.trackId == null) result.trackId = String(track.id);
      diagnostic.phase = result.phase;
      diagnostic.transport = result.transport;
      diagnostic.code = String(result.code || diagnostic.code || "analysis-failed");
      diagnostic.message = String(result.message || t("music-runtime.analysis-default-error"));
      result.analysisDiagnostic = { ...diagnostic };
      return result;
    };
    try {
      try {
        report({ phase: "resolve", trackId: track.id });
        // Keep this operation under the analysis I/O lease through platform
        // settlement. Only the UI request can finish before physical cleanup.
        await Promise.resolve();
        throwIfPlaybackAborted(signal);
        resolved = await resolver(track, { signal, purpose: "analysis", onDiagnostic: report });
      } catch (error) {
        throw annotate(analysisSourceIoError(error), "resolve");
      }
      diagnostic.transport = resolved?.transport || diagnostic.transport || (resolved?.file ? "local-blob" : "unknown");
      currentAnalysisTrack();
      const sourceCandidates = [resolved, resolved?.analysisSource, resolved?.fallback].filter(Boolean);
      let sourceIdentity = null;
      let sourceIdentitySource = resolved;
      for (const candidate of sourceCandidates) {
        const candidateIdentity = verifiedIdentityFor(candidate);
        if (!candidateIdentity) continue;
        sourceIdentity = candidateIdentity;
        sourceIdentitySource = candidate;
        break;
      }
      if (!sourceIdentity) {
        const identityProvider = sourceCandidates.find(candidate => typeof candidate.refreshSourceIdentity === "function");
        if (identityProvider) {
          try {
            const refreshedIdentity = await identityProvider.refreshSourceIdentity(signal);
            sourceIdentity = normalizeLoudnessSourceIdentity(refreshedIdentity);
            sourceIdentitySource = identityProvider;
          } catch (error) {
            const readError = analysisSourceIoError(error, "analysis-source-identity-unavailable");
            if (readError.code !== "analysis-source-identity-unavailable") throw annotate(readError, "resolve", identityProvider);
            const identityError = Object.assign(new Error(t("music-runtime.verify-source-update")), {
              code: "analysis-source-identity-unavailable",
              retryable: true,
              cause: error
            });
            throw annotate(identityError, "resolve", identityProvider);
          }
        }
      }
      if (!sourceIdentity) {
        const error = new Error(t("music-runtime.read-source-update"));
        error.code = "analysis-source-identity-unavailable";
        error.retryable = true;
        throw annotate(error, "resolve");
      }
      currentAnalysisTrack();
      const persistSourceIdentity = async (candidate, identity) => {
        if (!await this.updateResolvedTrackMetadata(track, {
          ...candidate, sourceIdentity: identity, sourceIdentityVerified: true
        }, { signal })) throw playbackAbortError("Analysis metadata no longer owns this track");
        const live = this.trackById.get(trackId);
        if (!live || !loudnessSourceIdentitiesEqual(live.sourceIdentity, identity)
          || (jobOwner && !this.analysisJobScheduler.rebase(jobOwner, live))) {
          throw playbackAbortError("Analysis source owner changed");
        }
        sourceRevision = Math.max(0, Number(live.sourceRevision) || 0);
        cacheEpoch = Math.max(0, Number(live.cacheEpoch) || 0);
        currentAnalysisTrack();
      };
      report({ phase: "source-persist" });
      await persistSourceIdentity(sourceIdentitySource, sourceIdentity);
      if (!this.backend.decodeAudioSource) {
        const error = new Error(t("music-runtime.analysis-unsupported"));
        error.code = "audio-decoder-unavailable";
        throw annotate(error, "decoder-start");
      }
      const candidates = [];
      const seenSources = new Set();
      for (const candidate of [resolved?.analysisSource, resolved, resolved?.fallback]) {
        if (!candidate || (!candidate.url && !candidate.file)) continue;
        const key = candidate.file || candidate.url;
        if (seenSources.has(key)) continue;
        seenSources.add(key);
        candidates.push(candidate);
      }
      let buffer = null;
      let usedSource = resolved;
      let sourceLease = null;
      let lastError = null;
      for (const candidate of candidates) {
        const live = currentAnalysisTrack();
        diagnostic.transport = candidate.transport || diagnostic.transport || (candidate.file ? "local-blob" : "unknown");
        try {
          const candidateIdentity = verifiedIdentityFor(candidate);
          const sameOpenOwner = candidate === sourceIdentitySource
            || (candidate.openOwner != null && candidate.openOwner === sourceIdentitySource?.openOwner);
          if (candidateIdentity ? !loudnessSourceIdentitiesEqual(sourceIdentity, candidateIdentity) : !sameOpenOwner) {
            throw Object.assign(new Error(t("music-runtime.analysis-source-mismatch")),
              { code: "analysis-source-changed", retryable: true });
          }
          sourceLease = createSourceLease(live, { ...candidate, sourceIdentity, sourceIdentityVerified: true });
          if (!sourceLeaseIsVerified(sourceLease)) throw playbackAbortError("Analysis source is no longer open");
          report({ phase: candidate.file ? "read-stream" : "fetch-start" });
          buffer = await this.backend.decodeAudioSource({
            url: candidate.url || null,
            file: candidate.file || null,
            durationSeconds: finiteDuration(track.duration),
            transport: diagnostic.transport,
            trackId: track.id,
            sourceIdentity,
            diagnostics: report,
            onDiagnostic: report
          }, signal);
          usedSource = candidate;
          break;
        } catch (error) {
          lastError = annotate(error, error?.phase || "fetch-start", candidate);
          if (isAbortError(error) || musicAnalysisTimedOut(error) || classifyMusicAnalysisError(error) !== "retryable") throw lastError;
        }
      }
      if (!buffer) throw lastError || annotate(new Error(t("music-runtime.decoder-unavailable")), "decoder-start");
      currentAnalysisTrack();
      if (!sourceLeaseIsVerified(sourceLease)) throw playbackAbortError("Analysis source is no longer open");
      report({ phase: "analyze", transport: usedSource?.transport || diagnostic.transport, trackId: track.id });
      let analysis;
      try { analysis = await analyzeInLoudnessWorker(buffer, { signal, onProgress: report }); }
      catch (error) { throw annotate(error, diagnostic.phase, usedSource); }
      if (signal?.aborted) {
        throw playbackAbortError("Loudness analysis aborted");
      }
      throwIfPlaybackAborted(signal);
      if (!Number.isFinite(Number(analysis?.integratedLufs)) || !Number.isFinite(Number(analysis?.truePeakDbtp))) {
        const error = new Error(t("music-runtime.analysis-invalid"));
        error.code = "analysis-nonfinite-result";
        throw annotate(error, "analyze", usedSource);
      }
      let currentIdentity = sourceIdentity;
      const identityProvider = typeof usedSource?.refreshSourceIdentity === "function"
        ? usedSource
        : sourceIdentitySource;
      if (typeof identityProvider?.refreshSourceIdentity === "function") {
        let refreshedIdentity;
        try {
          report({ phase: "verify" });
          // Native identity is read again after decode. The provider owns the
          // native invoke through settlement, so cancellation cannot detach
          // the identity request or allow an old result to be persisted.
          refreshedIdentity = await identityProvider.refreshSourceIdentity(signal);
        } catch (error) {
          const readError = analysisSourceIoError(error, "analysis-source-identity-unavailable");
          if (readError.code !== "analysis-source-identity-unavailable") throw annotate(readError, "resolve", usedSource);
          const identityError = Object.assign(new Error(t("music-runtime.verify-source-update")), {
            code: "analysis-source-identity-unavailable",
            retryable: true,
            cause: error
          });
          throw annotate(identityError, "resolve", usedSource);
        }
        currentIdentity = normalizeLoudnessSourceIdentity(refreshedIdentity);
      }
      if (!currentIdentity) {
        const error = Object.assign(new Error(t("music-runtime.verify-source-update")), {
          code: "analysis-source-identity-unavailable",
          retryable: true
        });
        throw annotate(error, "resolve", usedSource);
      }
      if (!loudnessSourceIdentitiesEqual(sourceIdentity, currentIdentity)) {
        currentAnalysisTrack();
        await persistSourceIdentity(usedSource, currentIdentity);
        const error = Object.assign(new Error(t("music-runtime.analysis-changed-source")), {
          code: "analysis-source-changed",
          retryable: true
        });
        throw annotate(error, "resolve", usedSource);
      }
      currentAnalysisTrack();
      if (!sourceLeaseIsVerified(sourceLease)) throw playbackAbortError("Analysis source is no longer open");
      const record = {
        ...analysis,
        trackId: String(track.id),
        sourceRevision,
        cacheEpoch,
        sourceIdentity: currentIdentity,
        sourceSize: currentIdentity.size,
        sourceLastModified: currentIdentity.lastModified,
        normalizationGainDb: computeTrackNormalizationGainDb(analysis, this.settings.normalization),
        status: "DONE",
        analyzedAt: Date.now()
      };
      report({ phase: "persist", transport: usedSource?.transport || diagnostic.transport, trackId: track.id });
      try {
        const updated = await this.updateCatalogTracks([{
          id: track.id,
          loudnessAnalysis: record,
          expectedSourceRevision: sourceRevision,
          expectedCacheEpoch: cacheEpoch
        }], {
          signal,
          timeoutMs: MUSIC_PERSIST_TIMEOUT_MS
        });
        if (updated === 0) throw playbackAbortError("Analysis persistence owner became stale");
      } catch (error) {
        throw annotate(Object.assign(error instanceof Error ? error : new Error(String(error)), {
          code: error?.code || "analysis-persist-failed",
          retryable: true
        }), "persist", usedSource);
      }
      const live = currentAnalysisTrack();
      if (track !== live) track.loudnessAnalysis = live.loudnessAnalysis;
      report({ phase: "complete", transport: usedSource?.transport || diagnostic.transport, trackId: track.id });
      return live.loudnessAnalysis;
    } finally {
      this.revokeUrl(resolved?.url, Boolean(resolved?.needsRevoke));
      this.revokeUrl(resolved?.analysisSource?.url, Boolean(resolved?.analysisSource?.needsRevoke));
      this.revokeUrl(resolved?.fallback?.url, Boolean(resolved?.fallback?.needsRevoke));
    }
  }

  analyzeCurrentTrack() {
    const track = this.currentTrack();
    if (!track) return this.analysisSnapshot();
    return this.startAnalysis({ trackIds: [track.id], missingOnly: false, force: true, currentFirst: true });
  }

  analyzeMissingTracks() {
    return this.startStoppedAnalysis({ missingOnly: true, force: false });
  }

  analyzeAllTracks() {
    return this.startStoppedAnalysis({ missingOnly: false, force: true });
  }

  startStoppedAnalysis(options) {
    if (this.disposed) return this.analysisSnapshot();
    if (this.playbackPriorityActive() || this.handle) {
      this.stopAll({ reason: "analysis-stop" });
    } else {
      this.stopLatch = true;
      this.syncHostFacts();
      this.publishReadModel("transport");
    }
    return this.startAnalysis({ ...options, currentFirst: true, stopPlayback: true });
  }

  endTimedOutAnalysis(trackId) {
    this.analysisErrors += 1;
    this.analysisCompleted += 1;
    this.cancelAnalysis({ outcome: "timed-out" });
    this.analysisStates.set(String(trackId), "TIMED_OUT");
    this.notifyAnalysis();
  }

  cancelAnalysis({
    preserveIdleRequest = false,
    preserveManualRequest = false,
    preserveNormalizationRequest = false,
    outcome = "cancelled"
  } = {}) {
    const retainedIds = new Set();
    if (preserveManualRequest && this.manualAnalysisRequest?.trackIds) {
      for (const id of this.manualAnalysisRequest.trackIds) retainedIds.add(String(id));
    } else if (preserveManualRequest && this.analysisQueueKind === "manual") {
      if (this.analysisActiveWork?.id != null) retainedIds.add(String(this.analysisActiveWork.id));
      for (const id of this.analysisQueue) retainedIds.add(String(id));
    }
    if (preserveNormalizationRequest && this.normalizationAnalysisRequest?.trackIds) {
      for (const id of this.normalizationAnalysisRequest.trackIds) retainedIds.add(String(id));
    }
    this.analysisRunId += 1;
    this.analysisOutcome = outcome;
    this.analysisJobScheduler.cancelAll();
    this.analysisController?.abort();
    this.analysisController = null;
    clearTimeout(this.analysisStartTimer);
    this.analysisStartTimer = null;
    this.analysisStartToken += 1;
    this.analysisAutomatic = false;
    this.analysisQueue = [];
    this.analysisQueuedIds.clear();
    this.analysisQueueKeys.clear();
    this.analysisQueueKind = null;
    this.analysisQueueRequest = null;
    this.analysisRunning = false;
    if (!preserveIdleRequest) this.analysisIdleRequested = false;
    if (!preserveManualRequest) {
      const waiting = this.manualAnalysisRequest;
      if (waiting?.candidateIds) {
        this.analysisTotal = waiting.candidateIds.length + (waiting.recordedCompleted || 0);
        this.analysisCompleted = waiting.recordedCompleted || 0;
        this.analysisErrors = waiting.recordedErrors || 0;
        this.analysisExcluded = waiting.excluded;
      }
      this.clearTimer(this.manualAnalysisWaitTimer);
      this.manualAnalysisWaitTimer = null;
      this.manualAnalysisRequest = null;
    }
    if (!preserveNormalizationRequest) this.normalizationAnalysisRequest = null;
    if (!preserveNormalizationRequest) this.normalizationAnalysisTrackIds.clear();
    for (const [id, status] of this.analysisStates) {
      if (status !== "QUEUED" && status !== "DEFERRED" && status !== "ANALYZING") continue;
      if (retainedIds.has(id)) this.analysisStates.set(id, "DEFERRED");
      else this.analysisStates.delete(id);
    }
    this.notifyAnalysis();
    return this.analysisSnapshot();
  }

  async clearLoudnessAnalysisCache() {
    if (this.disposed) return false;
    clearTimeout(this.analysisStartTimer);
    this.analysisStartTimer = null;
    this.analysisStartToken += 1;
    this.analysisIdleRequested = false;
    this.analysisIdleCurrentFirst = false;
    this.cancelAnalysis();
    this.analysisJobScheduler.clearCache();
    this.manualAnalysisRequest = null;
    this.normalizationAnalysisRequest = null;
    this.normalizationAnalysisTrackIds.clear();
    const patches = this.tracks.map(track => {
      const sourceRevision = Math.max(0, Number(track.sourceRevision) || 0);
      const cacheEpoch = Math.max(0, Number(track.cacheEpoch) || 0);
      return {
        id: track.id,
        cacheEpoch: cacheEpoch + 1,
        loudnessAnalysis: null,
        expectedSourceRevision: sourceRevision,
        expectedCacheEpoch: cacheEpoch
      };
    });
    try {
      if (patches.length && typeof this.repository.updateTracks !== "function") {
        throw Object.assign(new Error(t("music-runtime.cache-removal-unsupported")), { code: "analysis-cache-clear-unsupported" });
      }
      if (patches.length) await this.updateCatalogTracks(patches, { timeoutMs: MUSIC_PERSIST_TIMEOUT_MS });
    } catch (error) {
      const failure = error instanceof Error ? error : new Error(String(error));
      failure.code ||= "analysis-cache-clear-persist-failed";
      throw failure;
    }
    this.analysisStates.clear();
    this.desiredNormalizationGainDb = 0;
    if (this.handle) {
      const active = this.activeSourceLease;
      const current = this.tracks.find(track => String(track.id) === String(this.activeTrackId));
      if (active && current && this.activeResolvedSource) {
        this.activeSourceLease = createSourceLease(current, this.activeResolvedSource, { openOwner: active.openOwner });
      }
      if (!this.applyNormalizationGainToHandle(this.handle, 0, this.activeSourceLease, this.playGeneration)) {
        throw Object.assign(new Error(t("music-runtime.clear-analysis-gain-failed")), { code: "analysis-cache-clear-gain-reset-failed" });
      }
    } else {
      this.trackNormalizationGainDb = 0;
      this.derivedAudioReconciler.desiredGainDb = 0;
      this.derivedAudioReconciler.appliedGainDb = 0;
      this.derivedAudioReconciler.appliedOwner = null;
    }
    this.notifyAnalysis();
    return true;
  }

  async stopCurrent({ preserveGeneration = true, preserveForeground = false, suppressIdle = false, owner = this._handle, reason = "internal-stop" } = {}) {
    if (this.disposed && reason !== "disposed") return false;
    if (owner && this._handle !== owner) return false;
    if (!owner && !this.currentUrl && this.activeTrackId == null) return false;
    if (!preserveGeneration) {
      this.playGeneration += 1;
      this.operationEpoch += 1;
    }
    const handle = owner;
    this.invalidatePhysicalStart(handle, reason);
    this.revokeMediaOutputAuthority(handle, reason);
    const activeTrackId = this.activeTrackId;
    const playbackOwner = this.activePlaybackOwner?.handle === handle
      ? this.activePlaybackOwner
      : this.createPlaybackOwner(handle, {
        trackId: activeTrackId,
        url: this.currentUrl,
        needsRevoke: this.currentUrlNeedsRevoke,
        generation: this.activeHandleGeneration
      });
    this.cancelTrackDurationProbe(activeTrackId);
    if (this.resumeOperation?.handle === handle) this.cancelResumeOperation({ pause: true, reason });
    if (this._handle === handle) this.activeHandleGeneration += 1;
    if (this.gestureWaitOwner?.handle === handle) this.clearGestureWaitOwner();
    this.mediaStartReceipts.delete(handle);
    this.mediaPauseObservation = null;
    this.resumeOutcome = null;
    this.handle = null;
    if (this.activePlaybackOwner === playbackOwner) this.activePlaybackOwner = null;
    this.activeTrackId = null;
    this.activeSourceLease = null;
    this.activeResolvedSource = null;
    this.scenePausedHandle = null;
    this.currentUrl = null;
    this.currentUrlNeedsRevoke = false;
    this.playing = false;
    if (handle) this.onPlaybackStateChange?.("stopped", { owner: handle, cause: reason });
    this.normalizationAnalysisTrackIds.clear();
    this.foregroundCleanupReleaseWhenIdle = !preserveForeground;
    this.foregroundCleanupInProgress = true;
    // Keep the foreground admission held through native/media cleanup. The
    // handle is detached from the visible state before stop() settles, but
    // background work must not enter that cleanup window.
    const cleanupKeepsForeground = Boolean(preserveForeground || handle || this.pendingPlayback || this.foregroundCleanupOwners.size);
    this.foregroundPlaybackRequested = cleanupKeepsForeground;
    this.setForegroundPlaybackAdmission(cleanupKeepsForeground);
    this.trackNormalizationGainDb = 0;
    try {
      const cleanup = this.startPlaybackDrain(playbackOwner, { immediate: true, reason });
      await cleanup;
    } finally {
      this.foregroundCleanupInProgress = false;
    }
    const cleanupPending = this.foregroundCleanupOwners.size > 0;
    const foregroundStillNeeded = Boolean(preserveForeground || this.pendingPlayback || cleanupPending);
    this.foregroundPlaybackRequested = foregroundStillNeeded;
    this.setForegroundPlaybackAdmission(foregroundStillNeeded);
    if (!cleanupPending && !preserveForeground) this.foregroundCleanupReleaseWhenIdle = false;
    if (!suppressIdle) this.notifyPlaybackIdle();
  }

  shuffleNextId({ forceTrackIds = [] } = {}) {
    return this.previewNavigation({ trigger: "shuffle", forceTrackIds, mode: "shuffle" }).candidateId;
  }

  claimNavigationOperation(operationId) {
    // UI operations use the original input edge object, shared across handlers.
    if (operationId == null) return true;
    if (typeof operationId !== "object" || this.navigationOperations.has(operationId)) return false;
    this.navigationOperations.add(operationId);
    return true;
  }

  async select(id, { addHistory = true, source = "manual-select", modal = true, userInitiated = true, hostWaitMs = 0, confirmedFloorKey = null, demandId = null, operationId = null, preview = null } = {}) {
    if (this.disposed || !this.claimNavigationOperation(operationId)) return false;
    const track = this.trackById.get(String(id));
    if (!track) return false;
    const sameActiveHandle = id === this.activeTrackId && Boolean(this.handle);
    const activeHandle = sameActiveHandle ? this.handle : null;
    let demand = null;
    if (userInitiated) {
      this.userSelectionRevision += 1;
      this.setUserPaused(false, { reconcile: false });
      demand = this.setPlaybackDemand(source, { explicit: true, clearStopLatch: true });
    } else {
      demand = this.authorizeNewPlaybackPlan({ source, demandId });
      if (!demand) return false;
    }
    const previous = this.settings.currentTrackId;
    if (preview) {
      if (!this.playlistNavigator.commitPreview(preview, { fromTrackId: previous, candidateId: id })) return false;
    } else if (String(previous) !== String(id)) {
      if (addHistory && previous != null) this.playlistNavigator.recordHistory(previous);
      this.playlistNavigator.select(id);
    }
    this.settings.currentTrackId = id;
    const performanceTrace = this.performanceDiagnostics.begin({ source, trackId: id, requireCommit: true });
    if (userInitiated) {
      this.failedTrackIds.delete(id);
      // An explicit selection of another track ends the retry offer for the
      // previous failure; the per-track failure marker is kept in
      // `failedTrackIds` so the row still shows why it is quarantined.
      this.clearPlaybackFailure();
    }
    if (id === this.activeTrackId && this.handle) {
      const pendingCancellation = this.pendingPlayback
        ? this.cancelPendingPlayback({ reason: "active-track-reselected" })
        : null;
      this.publishReadModel("transport", "selectedAnalysis");
      this.persistSettingsInBackground(performanceTrace);
      this.performanceDiagnostics.cancel(performanceTrace);
      const shouldResume = userInitiated
        && (this.settings.enabled || this.desiredEnabled)
        && activeHandle === this.handle
        && this.isHandleAlive(activeHandle);
      if (shouldResume) {
        const resume = this.resumeExistingHandleForExplicitAction(activeHandle, source);
        if (pendingCancellation) {
          const [result] = await Promise.all([resume, pendingCancellation]);
          return result;
        }
        return resume;
      }
      if (!shouldResume) this.reconcileMediaPause();
      if (pendingCancellation) await pendingCancellation;
      return true;
    }
    this.publishReadModel("transport", "selectedAnalysis");
    this.persistSettingsInBackground(performanceTrace);
    if (!this.settings.enabled && !this.desiredEnabled) {
      this.performanceDiagnostics.cancel(performanceTrace);
      return true;
    }
    return this.startEnabledPlaylist({
      source,
      modal,
      userInitiated,
      forceTrackIds: userInitiated ? [id] : [],
      enableIntent: !this.settings.enabled,
      performanceTrace,
      hostWaitMs,
      confirmedFloorKey,
      explicitAction: Boolean(userInitiated),
      demandId: demand?.id ?? null
    });
  }

  async next({ source = "manual-next", modal = true, userInitiated = true, hostWaitMs = 0, confirmedFloorKey = null, demandId = null, operationId = null } = {}) {
    if (this.disposed || !this.claimNavigationOperation(operationId)) return false;
    if (!this.tracks.length) return false;
    const singleTrackId = this.tracks.length === 1 ? this.tracks[0].id : null;
    const activeSingleTrackHandle = userInitiated
      && singleTrackId != null
      && String(this.activeTrackId) === String(singleTrackId)
      ? this.handle
      : null;
    if (!userInitiated && !this.authorizeNewPlaybackPlan({ source, demandId })) return false;
    if (this.tracks.length === 1) {
      if ((this.settings.enabled || this.desiredEnabled)
        && activeSingleTrackHandle === this.handle
        && this.isHandleAlive(activeSingleTrackHandle)) {
        this.userSelectionRevision += 1;
        this.setUserPaused(false, { reconcile: false });
        this.setPlaybackDemand(source, { explicit: true, clearStopLatch: true });
        const pendingCancellation = this.pendingPlayback
          ? this.cancelPendingPlayback({ reason: "single-track-next-resumes-active-handle" })
          : null;
        const resume = this.resumeExistingHandleForExplicitAction(activeSingleTrackHandle, source);
        if (pendingCancellation) {
          const [result] = await Promise.all([resume, pendingCancellation]);
          return result;
        }
        return resume;
      }
      if (this.pendingPlayback) return this.pendingPlayback.promise;
      if (userInitiated && String(this.activeTrackId) === String(singleTrackId) && this.handle) return true;
      return this.select(singleTrackId, {
        source, modal, userInitiated, hostWaitMs, confirmedFloorKey, demandId
      });
    }
    const index = Math.max(0, this.tracks.findIndex(track => String(track.id) === String(this.settings.currentTrackId)));
    const forceTrackIds = userInitiated
      ? [this.tracks[(index + 1) % this.tracks.length]?.id].filter(id => id != null)
      : [];
    const preview = this.previewNavigation({ trigger: source, forceTrackIds, avoidActive: !userInitiated });
    const id = preview.candidateId;
    if (!id) {
      if (!userInitiated) await this.disableAfterAllFailures();
      return false;
    }
    return this.select(id, {
      source, modal, userInitiated, hostWaitMs, confirmedFloorKey, demandId, preview
    });
  }

  nextCandidateId(fromIndex = Math.max(0, this.tracks.findIndex(track => track.id === this.settings.currentTrackId)), { forceTrackIds = [] } = {}) {
    const selectedTrackId = this.tracks[fromIndex]?.id ?? this.settings.currentTrackId;
    return this.previewNavigation({ selectedTrackId, trigger: "next", forceTrackIds, mode: "linear" }).candidateId;
  }

  async previous({ source = "manual-previous", modal = true, userInitiated = true, operationId = null } = {}) {
    if (this.disposed || !this.tracks.length || !this.claimNavigationOperation(operationId)) return false;
    if (!userInitiated && !this.authorizeNewPlaybackPlan({ source })) return false;
    if (this.tracks.length === 1) return this.pendingPlayback?.promise || Boolean(this.activeTrackId);
    const previousId = this.playlistNavigator.previousId(this.tracks.map(track => track.id));
    if (previousId && this.tracks.some(track => String(track.id) === String(previousId))) return this.select(previousId, { addHistory: false, source, modal, userInitiated });
    const index = Math.max(0, this.tracks.findIndex(track => track.id === this.settings.currentTrackId));
    return this.select(this.tracks[(index - 1 + this.tracks.length) % this.tracks.length].id, { addHistory: false, source, modal, userInitiated });
  }

  async onTrackEnded(endedHandle = this._handle) {
    if (!endedHandle || endedHandle !== this._handle) return false;
    if (this.disposed) return false;
    const recoveryAllowed = this.evaluatePlaybackAuthority({ purpose: "automatic-plan", source: "ended" });
    const endedTrackId = this.activeTrackId;
    const repeatInRun = this.settings.trackAdvance === "floor-only"
      && this.hostFacts?.committedFloorId != null
      && Number(this.hostFacts?.runEpoch) > 0;
    if (this.resumeOperation?.handle === endedHandle) this.cancelResumeOperation({ pause: false, reason: "handle-ended" });
    this.activeHandleGeneration += 1;
    if (this.gestureWaitOwner?.handle === endedHandle) this.clearGestureWaitOwner();
    this.mediaStartReceipts.delete(endedHandle);
    this.mediaPauseObservation = null;
    this.resumeOutcome = null;
    this.cancelTrackDurationProbe(this.activeTrackId);
    const endedOwner = this.activePlaybackOwner?.handle === endedHandle ? this.activePlaybackOwner : null;
    this.handle = null;
    if (this.activePlaybackOwner === endedOwner) this.activePlaybackOwner = null;
    this.activeTrackId = null;
    this.activeSourceLease = null;
    this.activeResolvedSource = null;
    const url = endedOwner?.url ?? this.currentUrl;
    const needsRevoke = endedOwner?.needsRevoke ?? this.currentUrlNeedsRevoke;
    this.currentUrl = null;
    this.currentUrlNeedsRevoke = false;
    this.playing = false;
    this.onPlaybackStateChange?.("ended", { owner: endedHandle, cause: "ended" });
    this.trackNormalizationGainDb = 0;
    const endedUrlOwner = endedOwner || this.createPlaybackOwner(endedHandle, { url, needsRevoke });
    if (url && needsRevoke && !this.playbackUrlHasAnotherOwner(url)) this.revokeUrl(url, true);
    if (endedUrlOwner) endedUrlOwner.urlRevoked = Boolean(url && needsRevoke);
    // A replacement request may already be waiting on the foreground lease.
    // Keep admission held until that request either commits or settles.
    if (this.pendingPlayback) {
      this.foregroundPlaybackRequested = true;
      this.setForegroundPlaybackAdmission(true);
      return false;
    }
    if ((this.settings.enabled || this.desiredEnabled) && recoveryAllowed) {
      this.foregroundPlaybackRequested = true;
      this.setForegroundPlaybackAdmission(true);
      const demand = this.setPlaybackDemand("auto-ended");
      if (repeatInRun && endedTrackId != null && String(endedTrackId) === String(this.settings.currentTrackId)) {
        await this.startEnabledPlaylist({ source: "auto-repeat", modal: false, demandId: demand.id });
      } else {
        await this.next({ source: "auto-next", modal: false, userInitiated: false, demandId: demand.id });
      }
    } else {
      this.foregroundPlaybackRequested = false;
      this.setForegroundPlaybackAdmission(false);
      this.notifyPlaybackIdle();
    }
    return true;
  }

  async onTrackError(failedHandle = this._handle) {
    if (!failedHandle || failedHandle !== this._handle) return false;
    if (this.disposed) return false;
    const recoveryOwner = Object.freeze({
      lifecycleEpoch: this.lifecycleEpoch,
      runEpoch: this.hostFacts?.runEpoch ?? null,
      transitionId: this.hostFacts?.transitionId ?? null,
      selectionRevision: this.userSelectionRevision,
      demandId: this.playbackDemand?.id ?? null
    });
    const transportFallback = failedHandle?.musicFallback;
    if (transportFallback && !failedHandle.musicFallbackAttempted) {
      failedHandle.musicFallbackAttempted = true;
      const failedId = this.activeTrackId;
      const fallbackEpoch = this.operationEpoch;
      const fallbackAllowed = this.evaluatePlaybackAuthority({ purpose: "automatic-plan", source: "transport-fallback", owner: recoveryOwner, demandId: recoveryOwner.demandId });
      await this.stopCurrent({ preserveForeground: true, suppressIdle: true });
      const stillFallbackOwner = !this.disposed
        && this.operationEpoch === fallbackEpoch
        && failedId
        && this.settings.currentTrackId === failedId
        && (this.settings.enabled || this.desiredEnabled)
        && fallbackAllowed
        && this.evaluatePlaybackAuthority({ purpose: "automatic-plan", source: "transport-fallback", owner: recoveryOwner, demandId: recoveryOwner.demandId });
      if (stillFallbackOwner && !this.pendingPlayback) {
        const plan = this.planRecovery({ selectedTrackId: failedId, trigger: "transport-fallback", includeSelected: true });
        if (!plan.candidateIds.includes(String(failedId))) {
          this.availability = "unavailable";
          if (plan.retryAt != null) this.scheduleRecoveryRetry(plan.retryAt);
          this.onHostAudioPolicyChange?.();
          return false;
        }
        const demand = this.setPlaybackDemand("transport-fallback");
        return this.playCurrent({
          force: true,
          plannedCandidate: true,
          source: "transport-fallback",
          modal: false,
          demandId: demand.id,
          resolvedSource: transportFallback,
          transportFallbackUsed: true
        });
      }
      if (this.pendingPlayback) {
        this.foregroundPlaybackRequested = true;
        this.setForegroundPlaybackAdmission(true);
      } else if (this._handle) {
        this.releaseStablePlaybackAdmission();
      } else if (this.foregroundCleanupOwners.size) {
        this.foregroundPlaybackRequested = true;
        this.setForegroundPlaybackAdmission(true);
      } else {
        this.foregroundPlaybackRequested = false;
        this.setForegroundPlaybackAdmission(false);
        this.notifyPlaybackIdle();
      }
      return false;
    }
    const failedTrack = this.activeTrack();
    const failedId = this.activeTrackId;
    this.cancelTrackDurationProbe(failedId);
    const failedOwner = this.activePlaybackOwner?.handle === failedHandle ? this.activePlaybackOwner : null;
    const failedResumeOwner = this.resumeOperation?.handle === failedHandle
      ? this.resumeOperation
      : this.currentResumeOwner(failedHandle, "track-error", Boolean(this.playbackDemand?.explicit));
    if (this.resumeOperation?.handle === failedHandle) this.cancelResumeOperation({ pause: true, reason: "track-error" });
    this.revokeMediaOutputAuthority(failedHandle, "track-error");
    if (this.gestureWaitOwner?.handle === failedHandle) this.clearGestureWaitOwner();
    this.mediaStartReceipts.delete(failedHandle);
    this.mediaPauseObservation = null;
    const url = failedOwner?.url ?? this.currentUrl;
    const needsRevoke = failedOwner?.needsRevoke ?? this.currentUrlNeedsRevoke;
    this.handle = null;
    if (this.activePlaybackOwner === failedOwner) this.activePlaybackOwner = null;
    this.activeTrackId = null;
    this.activeSourceLease = null;
    this.activeResolvedSource = null;
    this.currentUrl = null;
    this.currentUrlNeedsRevoke = false;
    this.playing = false;
    this.publishResumeOutcome("FAILED", failedResumeOwner, { reason: "track-error", error: failedHandle?.error || null });
    this.trackNormalizationGainDb = 0;
    if (url && needsRevoke && !this.playbackUrlHasAnotherOwner(url)) this.revokeUrl(url, true);
    this.lastError = t("music-runtime.playback-error", { track: String(failedTrack?.relativePath || failedTrack?.name || t("music-runtime.unknown-track")) });
    let playbackError = failedHandle?.error || new Error(this.lastError);
    const playbackSource = { transport: failedHandle?.musicTransport };
    let failureDecision = classifyMusicFailure(playbackError, { transport: failedHandle?.musicTransport || playbackSource.transport });
    if (!failureDecision.native && typeof failedHandle?.musicFailureProbe === "function") {
      const failureEpoch = this.operationEpoch;
      try {
        await failedHandle.musicFailureProbe();
      } catch (probeError) {
        if (classifyMusicFailure(probeError, { transport: failedHandle?.musicTransport }).native) {
          playbackError = probeError;
          failureDecision = classifyMusicFailure(playbackError, { transport: failedHandle?.musicTransport });
        }
      }
      if (this.disposed || this.operationEpoch !== failureEpoch
        || (this._handle && failedHandle !== this._handle) || this.pendingPlayback) return false;
    }
    if (failureDecision.scope === "operation" && failureDecision.retryable) {
      this.availability = "waiting";
      this.onSuppressionChange?.(false);
      this.notifyLoading();
      this.onHostAudioPolicyChange?.();
      return true;
    }
    const healthFailure = this.recoveryPlanner.recordFailure({
      rootId: failedTrack?.folderId,
      trackId: failedId,
      sourceRevision: failedTrack?.sourceRevision,
      error: playbackError,
      transport: failedHandle?.musicTransport || playbackSource.transport,
      now: this.monotonicNow()
    });
    if (failedId && healthFailure.decision.kind === "terminal") this.failedTrackIds.add(failedId);
    else if (failedId) this.failedTrackIds.delete(failedId);
    if (failedTrack && failedId) {
      this.recordPlaybackFailure({ track: failedTrack, decision: healthFailure.decision, classification: "track" });
      this.publishReadModel("transport");
    }
    this.reconcileNavigationCandidates();
    this.availability = "recovering";
    if (this.pendingPlayback) {
      this.foregroundPlaybackRequested = true;
      this.setForegroundPlaybackAdmission(true);
      return false;
    }
    const recoveryAllowed = this.evaluatePlaybackAuthority({
      purpose: "automatic-plan",
      source: "recovery",
      owner: recoveryOwner,
      demandId: recoveryOwner.demandId
    });
    if ((this.settings.enabled || this.desiredEnabled) && recoveryAllowed) {
      this.foregroundPlaybackRequested = true;
      this.setForegroundPlaybackAdmission(true);
      const demand = this.setPlaybackDemand("track-error-recovery");
      await this.next({ source: "recovery", modal: false, userInitiated: false, demandId: demand.id });
    } else {
      this.foregroundPlaybackRequested = false;
      this.setForegroundPlaybackAdmission(false);
      this.notifyPlaybackIdle();
    }
    return true;
  }

  async onFloorChanged(floorKey, { source = "stairs", modal = true } = {}) {
    this.lastHostOutcome = null;
    if (this.disposed) {
      this.lastHostOutcome = "CANCELLED";
      return false;
    }
    const key = String(floorKey || "");
    if (!key || key === this.lastFloorKey) {
      this.lastHostOutcome = "CANCELLED";
      return false;
    }
    const firstFloor = this.lastFloorKey == null;
    this.lastFloorKey = key;
    if (firstFloor && this.handle) {
      this.syncHostFacts();
      this.lastHostOutcome = this.hostOutcomeForResult(true);
      return true;
    }
    if (!this.settings.enabled && !this.desiredEnabled) {
      this.syncHostFacts();
      this.lastHostOutcome = "OFF";
      return false;
    }
    const demand = this.authorizeNewPlaybackPlan({ source });
    if (!demand) {
      this.syncHostFacts();
      this.lastHostOutcome = this.hostFacts?.bypassedFloor ? "BYPASSED" : "CANCELLED";
      return false;
    }
    const floorDemand = this.setPlaybackDemand(source);
    this.syncHostFacts();
    if (firstFloor || this.settings.trackAdvance === "track-end") {
      return this.handle ? true : this.startEnabledPlaylist({
        source,
        modal,
        demandId: floorDemand.id,
        hostWaitMs: MUSIC_HOST_WAIT_BUDGET_MS,
        confirmedFloorKey: key
      });
    }
    return this.next({
      source,
      modal,
      userInitiated: false,
      demandId: floorDemand.id,
      hostWaitMs: MUSIC_HOST_WAIT_BUDGET_MS,
      confirmedFloorKey: key
    });
  }

  async onFloorChangedOutcome(floorKey, options = {}) {
    const requestSequenceBefore = this.playRequestSequence;
    const existingRequestId = this.pendingPlayback?.id ?? null;
    const value = await this.onFloorChanged(floorKey, options);
    const outcome = this.hostOutcomeForResult(value);
    this.lastHostOutcome = outcome;
    const currentOwner = this.pendingPlayback?.hostOutcome === outcome
      ? this.hostOutcomeOwner(this.pendingPlayback, outcome)
      : null;
    const settledOwner = this.lastHostOutcomeOwner?.outcome === outcome
      && (this.lastHostOutcomeOwner.requestId > requestSequenceBefore
        || this.lastHostOutcomeOwner.requestId === existingRequestId)
      ? this.lastHostOutcomeOwner
      : null;
    const owner = currentOwner || settledOwner;
    return Object.freeze({
      outcome,
      requestId: owner?.requestId ?? null,
      owner,
      floorKey: String(floorKey || ""),
      runEpoch: this.hostFacts?.runEpoch ?? null,
      committedFloorId: this.hostFacts?.committedFloorId ?? null,
      transitionId: this.hostFacts?.transitionId ?? null,
      demandId: this.playbackDemand?.id ?? null
    });
  }

  setPreviewMode(enabled) {
    if (this.disposed) return false;
    this.previewMode = Boolean(enabled);
    this.applyAudioSettings();
    this.reconcileMediaPause();
    return true;
  }
  pause(paused, mode = "duck") {
    if (this.disposed) return false;
    const previousRequired = this.mediaPauseRequired;
    const previousPaused = this.paused;
    const previousMode = this.pauseMode;
    this.paused = Boolean(paused);
    this.pauseMode = mode === "pause" ? "pause" : "duck";
    this.applyAudioSettings();
    const nextRequired = this.mediaPauseRequired;
    const transportChanged = previousRequired !== nextRequired;
    if (transportChanged) {
      this.pauseRevision += 1;
      this.carryResumeBlockersAcrossPolicyRevision();
      if (nextRequired) {
        if (this.resumeOperation) this.cancelResumeOperation({ pause: true, reason: "scene-pause-policy" });
      } else if (this.handle && this.handle.element?.paused && !this.hasIndependentResumeBlocker(this.handle)) {
        // Remember policy as the stop reason even when an external pause had
        // already stopped the element before the policy arrived.
        this.policyPausedHandle = this.handle;
      }
      this.reconcileMediaPause();
    }
    const changed = previousPaused !== this.paused || previousMode !== this.pauseMode;
    if (!changed) return false;
    this.onPlaybackStateChange?.(this.handle?.element?.paused ? "paused" : this.playing ? "playing" : "unknown", {
      owner: this.handle,
      cause: "scene-pause-policy"
    });
    this.onHostAudioPolicyChange?.();
    return true;
  }

  async addTracks(records, options = {}) {
    if (this.disposed) return 0;
    const incoming = Array.isArray(records) ? records : [];
    if (!incoming.length && !options.folder) return 0;
    const shouldSelectFirst = !this.settings.currentTrackId;
    if (options.folder && typeof this.repository.upsertFolderAndTracks === "function") {
      await this.repository.upsertFolderAndTracks(options.folder, incoming, { selectFirst: shouldSelectFirst });
    } else {
      await this.repository.addTracks(incoming, { selectFirst: shouldSelectFirst });
    }
    await this.refreshCatalogFromRepository();
    if (!this.settings.currentTrackId) this.settings.currentTrackId = this.tracks[0]?.id || null;
    await this.persistSettings();
    return incoming.length;
  }

  async removeTrack(id) {
    if (this.disposed) return false;
    const owner = this.captureReplacementPlaybackOwner();
    const wasSelected = this.settings.currentTrackId === id;
    const wasActive = this.activeTrackId === id;
    if (this.pendingPlayback?.trackId === id) await this.cancelPendingPlayback({ reason: "track-removed" });
    if (wasActive) await this.stopCurrent();
    const remaining = this.tracks.filter(track => String(track.id) !== String(id));
    const settingsPatch = wasSelected ? { currentTrackId: remaining[0]?.id || null } : {};
    await this.repository.removeTrack(id, { settingsPatch });
    await this.refreshCatalogFromRepository();
    this.playlistNavigator.remove(id);
    this.failedTrackIds.delete(id);
    if (this.settings.currentTrackId === id) this.settings.currentTrackId = this.tracks[0]?.id || null;
    if (wasSelected || wasActive) await this.playDeletedTrackReplacement(owner);
    await this.persistSettings();
    return true;
  }

  async removeFolder(folderId) {
    if (this.disposed) return false;
    const owner = this.captureReplacementPlaybackOwner();
    const key = String(folderId);
    const removedIds = new Set(this.tracks.filter(track => String(track.folderId) === key).map(track => track.id));
    const wasCurrentFolder = removedIds.has(this.settings.currentTrackId);
    const wasActiveFolder = removedIds.has(this.activeTrackId);
    if (removedIds.has(this.pendingPlayback?.trackId)) await this.cancelPendingPlayback({ reason: "folder-removed" });
    if (wasActiveFolder) await this.stopCurrent();
    const remaining = this.tracks.filter(track => String(track.folderId) !== key);
    const settingsPatch = wasCurrentFolder ? { currentTrackId: remaining[0]?.id || null } : {};
    await this.repository.removeFolder(key, { settingsPatch });
    await this.refreshCatalogFromRepository();
    for (const id of removedIds) this.playlistNavigator.remove(id);
    for (const failedId of [...this.failedTrackIds]) {
      if (!this.tracks.some(track => track.id === failedId)) this.failedTrackIds.delete(failedId);
    }
    if (removedIds.has(this.settings.currentTrackId)) this.settings.currentTrackId = this.tracks[0]?.id || null;
    if (wasCurrentFolder || wasActiveFolder) await this.playDeletedTrackReplacement(owner);
    await this.persistSettings();
    return true;
  }

  captureReplacementPlaybackOwner() {
    return {
      lifecycleEpoch: this.lifecycleEpoch,
      runEpoch: this.hostFacts?.runEpoch ?? null,
      selectionRevision: this.userSelectionRevision,
      demandId: this.playbackDemand?.id ?? null
    };
  }

  playDeletedTrackReplacement(owner) {
    if (!this.tracks.length || this.handle || this.pendingPlayback
      || !this.evaluatePlaybackAuthority({ purpose: "automatic-plan", source: "replacement", owner })) return false;
    return this.startEnabledPlaylist({ source: "replacement", modal: false });
  }

  async clearTracks() {
    if (this.disposed) return false;
    await this.cancelPendingPlayback({ reason: "all-links-cleared" });
    await this.stopCurrent();
    if (typeof this.repository.clearAllMusic === "function") await this.repository.clearAllMusic();
    else await this.repository.clearTracks();
    await this.refreshCatalogFromRepository();
    this.shuffleBag = [];
    this.history = [];
    this.failedTrackIds.clear();
    this.settings.currentTrackId = null;
    this.onSuppressionChange?.(false);
    await this.persistSettings();
  }

  async moveTrack(id, direction) {
    if (this.disposed) return false;
    const trackId = String(id ?? "");
    if (!this.trackById.has(trackId)) return false;
    if (!this.catalogOrderIntentIds.length) this.catalogOrderIntentIds = this.tracks.map(track => String(track.id));
    const intentIds = [...this.catalogOrderIntentIds];
    const index = intentIds.indexOf(trackId);
    const nextIndex = Math.max(0, Math.min(intentIds.length - 1, index + Math.sign(Number(direction) || 0)));
    if (index < 0 || index === nextIndex) return false;
    [intentIds[index], intentIds[nextIndex]] = [intentIds[nextIndex], intentIds[index]];

    const revision = ++this.catalogOrderOperationRevision;
    this.catalogOrderIntentIds = intentIds;
    this.catalogOrderPersistence.memoryRevision = revision;
    this.catalogOrderPersistence.dirtyRevision = revision;
    this.readModel?.refresh("persistence");
    return this.enqueueCatalogOrderWrite({ revision, ids: intentIds });
  }

  togglePlayback() {
    if (this.disposed) return Promise.resolve(false);
    if (this.pendingPlayback) {
      // A recoverable attempt keeps its owner but its caller already settled
      // as INTERRUPTED. Returning that settled promise made the player's Play
      // control a no-op (the UI still displayed "loading"). An explicit Play
      // now owns a fresh attempt for the same request.
      if (this.pendingPlayback.state === "recoverable") return this.retryPendingPlayback();
      return this.pendingPlayback.promise;
    }
    const handle = this.handle;
    if (handle && this.resumeOperation?.handle === handle && !this.resumeOperation.cancelled
      && this.resumeOperation.handleGeneration === this.activeHandleGeneration
      && this.resumeOperation.pauseRevision === this.pauseRevision
      && this.resumeOperation.demandId === (this.playbackDemand?.id ?? null)) return this.resumeOperation.promise;
    if (!handle?.element) {
      // Explicit Play on the track that just failed is the same user intent as
      // the retry control, so route it through the deduplicated retry owner.
      if (this.lastFailure?.trackId != null
        && String(this.lastFailure.trackId) === String(this.settings.currentTrackId)) {
        return this.retryFailedTrack(this.lastFailure.trackId);
      }
      const demand = this.setPlaybackDemand("explicit-play", { explicit: true, clearStopLatch: true });
      this.setUserPaused(false);
      return this.recoverFromHost({ trigger: "resume", gesture: true, explicitPlay: true, demandId: demand.id });
    }
    const confirmedReady = this.physicalReadinessSnapshot(handle).ready && this.playing;
    if (this.userPaused || !confirmedReady) {
      this.setPlaybackDemand("explicit-play", { explicit: true, clearStopLatch: true });
      this.setUserPaused(false, { reconcile: false });
      if (this.mediaPauseRequired) {
        this.playing = false;
        this.publishReadModel("transport", "activeAudio");
        return Promise.resolve(false);
      }
      return this.resumeActiveHandle({ handle, trigger: "explicit-play", explicit: true, gesture: true });
    }
    this.setUserPaused(true);
    return Promise.resolve(true);
  }

  snapshot() {
    const element = this.handle?.element;
    const current = this.currentTrack();
    const active = this.activeTrack();
    const pending = this.pendingTrack();
    const loading = this.pendingPlayback ? {
      requestId: this.pendingPlayback.id,
      sessionId: this.pendingPlayback.sessionId,
      trackId: this.pendingPlayback.trackId,
      trackName: pending?.name || pending?.relativePath || t("music-runtime.unknown-track"),
      source: this.pendingPlayback.source,
      modal: this.pendingPlayback.modal,
      modalOwnerId: this.pendingPlayback.modalOwnerId,
      state: this.pendingPlayback.state,
      hostOutcome: this.pendingPlayback.hostOutcome || null,
      waiterId: this.pendingPlayback.hostWaiter?.id ?? null,
      errorClassification: this.pendingPlayback.errorClassification,
      waitingReason: this.pendingPlayback.waitingReason,
      startedAt: this.pendingPlayback.startedAt,
      waitingSeconds: Math.max(0, (Date.now() - this.pendingPlayback.startedAt) / 1000)
    } : null;
    const backendMetrics = this.backend.metrics?.() || null;
    const musicPerformance = this.performanceDiagnostics.snapshot();
    const playbackTrace = musicPerformance.active || musicPerformance.last;
    return {
      settings: structuredClone(this.settings),
      persistence: this.settingsWriter.snapshot(),
      tracks: this.tracks.map(track => ({ ...track })),
      currentTrack: current ? { ...current } : null,
      selectedTrack: current ? { ...current } : null,
      activeTrack: active ? { ...active } : null,
      pendingTrack: pending ? { ...pending } : null,
      activeTrackId: this.activeTrackId,
      pendingTrackId: this.pendingPlayback?.trackId || null,
      desiredEnabled: this.desiredEnabled,
      transport: this.handle?.musicTransport || this.pendingPlayback?.resolved?.transport || playbackTrace?.transport || null,
      loading,
      hostOutcome: this.pendingPlayback?.hostOutcome || this.lastHostOutcome || null,
      failedTrackIds: [...this.failedTrackIds],
      availability: this.availability,
      recovery: {
        plan: this.lastRecoveryPlan,
        health: this.recoveryPlanner.health.snapshot(),
        retryAt: this.recoveryTimerAt
      },
      playing: this.playing,
      resume: this.publicResumeOutcome(),
      pause: this.publicMediaPauseObservation(),
      position: Number(element?.currentTime) || 0,
      duration: Number(element?.duration) || Number(current?.duration) || 0,
      previewMode: this.previewMode,
      lastFloorKey: this.lastFloorKey,
      lastError: this.lastError,
      failure: this.failureReadModelSnapshot(),
      deEsserReduction: this.backend.deEsserReduction?.() || 0,
      trackNormalizationGainDb: this.trackNormalizationGainDb,
      currentTrackAnalysis: current?.loudnessAnalysis ? { ...current.loudnessAnalysis } : null,
      currentTrackAnalysisState: this.trackAnalysisState(current),
      analysis: this.analysisSnapshot(),
      musicPerformance,
      playbackDiagnostics: {
        transport: this.handle?.musicTransport || playbackTrace?.transport || null,
        rebufferCount: playbackTrace?.rebufferCount || 0,
        rebufferTotalDuration: playbackTrace?.rebufferTotalDuration || 0,
        bufferedSecondsAhead: playbackTrace?.bufferedSecondsAhead ?? null
      },
      levelerMeter: backendMetrics ? {
        currentLufs: Number(backendMetrics.levelerCurrentLufs) || -120,
        gainDb: Number(backendMetrics.levelerGainDb) || 0,
        layoutError: backendMetrics.levelerLayoutError || null,
        limiterReductionDb: Number(backendMetrics.limiterReductionDb) || 0
      } : { currentLufs: -120, gainDb: 0, layoutError: null, limiterReductionDb: 0 }
    };
  }

  dispose() {
    if (this.disposePromise) return this.disposePromise;
    this.disposed = true;
    this.lifecycleEpoch += 1;
    this.stopLatch = true;
    this.playbackDemand = null;
    this.playbackDemandSequence += 1;
    this.syncHostFacts();
    this.clearRecoveryTimer();
    this.playGeneration += 1;
    this.operationEpoch += 1;
    this.cancelResumeOperation({ pause: true });
    const activeHandle = this._handle;
    for (const reservation of this.floorNavigationReservations.values()) {
      this.cancelFloorNavigationPrefetch(reservation, "disposed");
    }
    this.floorNavigationReservations.clear();
    const cancelPending = this.cancelPendingPlayback({ reason: "disposed" });
    this.preemptRetiringPlayback("disposed");
    for (const entry of this.playbackDrainOwners.values()) this.requestPlaybackDrainStop(entry, { immediate: true, reason: "disposed" });
    this.stopActive(activeHandle, { preserveGeneration: true, reason: "disposed" });
    this.disposePromise = this.finishDispose(cancelPending);
    return this.disposePromise;
  }

  async finishDispose(cancelPending) {
    for (const task of this.durationProbeTasks.values()) task.controller.abort();
    this.durationProbeTasks.clear();
    clearTimeout(this.analysisStartTimer);
    this.analysisStartTimer = null;
    this.analysisStartToken += 1;
    const worker = this.analysisWorkerPromise;
    this.cancelAnalysis();
    // Release media and native/file-backed handles before waiting on any
    // optional analysis or persistence work. Teardown must remain bounded by
    // playback cleanup, not by a stalled IndexedDB transaction.
    await cancelPending;
    await this.waitForForegroundCleanup();
    this.persistSettingsInBackground();
    if (worker) await worker.catch(() => {});
    this.onSuppressionChange = null;
    this.onTrackChange = null;
    this.onLoadingChange = null;
    this.onAnalysisChange = null;
    this.onPlaybackIdle = null;
    this.onPlaybackStart = null;
    this.onPersistenceChange = null;
  }

  setPerformanceDebug(enabled = true) {
    if (this.disposed) return false;
    return this.performanceDiagnostics.setEnabled(enabled);
  }

  performanceSnapshot() {
    return this.performanceDiagnostics.snapshot();
  }
}
