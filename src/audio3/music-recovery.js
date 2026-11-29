import { t } from "../localization/index.js";
import "../localization/ja-music.js";

const NATIVE_CODE_ALIASES = new Map([
  ["MUSIC_NATIVE_NOT_FOUND", "NATIVE_NOT_FOUND"],
  ["NATIVE_NOT_FOUND", "NATIVE_NOT_FOUND"],
  ["NOT_FOUND", "NATIVE_NOT_FOUND"],
  ["MUSIC_NATIVE_PERMISSION_DENIED", "NATIVE_PERMISSION"],
  ["NATIVE_PERMISSION", "NATIVE_PERMISSION"],
  ["PERMISSION_DENIED", "NATIVE_PERMISSION"],
  ["MUSIC_NATIVE_BUSY", "NATIVE_BUSY"],
  ["NATIVE_BUSY", "NATIVE_BUSY"],
  ["BUSY", "NATIVE_BUSY"],
  ["MUSIC_NATIVE_TIMED_OUT", "NATIVE_TIMED_OUT"],
  ["NATIVE_TIMED_OUT", "NATIVE_TIMED_OUT"],
  ["TIMED_OUT", "NATIVE_TIMED_OUT"],
  ["MUSIC_NATIVE_CANCELLED", "NATIVE_CANCELLED"],
  ["NATIVE_CANCELLED", "NATIVE_CANCELLED"],
  ["CANCELLED", "NATIVE_CANCELLED"],
  ["MUSIC_NATIVE_UNSUPPORTED_FORMAT", "NATIVE_UNSUPPORTED_FORMAT"],
  ["NATIVE_UNSUPPORTED_FORMAT", "NATIVE_UNSUPPORTED_FORMAT"],
  ["UNSUPPORTED_FORMAT", "NATIVE_UNSUPPORTED_FORMAT"],
  ["MUSIC_NATIVE_UNKNOWN_FORMAT", "NATIVE_UNKNOWN_FORMAT"],
  ["NATIVE_UNKNOWN_FORMAT", "NATIVE_UNKNOWN_FORMAT"],
  ["UNKNOWN_FORMAT", "NATIVE_UNKNOWN_FORMAT"],
  ["NATIVE_INVALID_REQUEST", "NATIVE_INVALID_REQUEST"],
  ["MUSIC_NATIVE_IO", "NATIVE_IO"],
  ["NATIVE_IO", "NATIVE_IO"],
  ["IO", "NATIVE_IO"]
]);

const TRANSIENT_NATIVE_CODES = new Set(["NATIVE_BUSY", "NATIVE_TIMED_OUT", "NATIVE_IO"]);
const TERMINAL_NATIVE_CODES = new Set(["NATIVE_NOT_FOUND", "NATIVE_UNSUPPORTED_FORMAT"]);
const BASE_RETRY_MS = [1000, 2000, 4000];
const MAX_RETRY_MS = 30_000;
const FAILURE_TTL_MS = 60_000;
const DEFAULT_CANDIDATE_BUDGET = 8;

function safeNow(value) {
  const time = Number(value);
  return Number.isFinite(time) && time >= 0 ? time : Date.now();
}

function safeRevision(value) {
  const revision = Number(value);
  return Number.isSafeInteger(revision) && revision >= 0 ? revision : 0;
}

export function createNativeMusicError(code, {
  operation = "unknown",
  retryable = null,
  status = null,
  retryAt = null,
  cause = null
} = {}) {
  const normalized = NATIVE_CODE_ALIASES.get(String(code || "").toUpperCase()) || "NATIVE_IO";
  const error = new Error(`Native music operation failed (${normalized})`, cause ? { cause } : undefined);
  error.name = "MusicNativeIoError";
  error.code = normalized;
  error.operation = String(operation || "unknown");
  error.retryable = retryable == null ? TRANSIENT_NATIVE_CODES.has(normalized) : Boolean(retryable);
  error.status = status != null && Number.isInteger(Number(status)) ? Number(status) : null;
  error.retryAt = retryAt != null && Number.isFinite(Number(retryAt)) ? Number(retryAt) : null;
  return error;
}

export function normalizeNativeMusicError(error, { operation = null } = {}) {
  if (!error) return null;
  const rawCode = String(error.code ?? error.nativeCode ?? error.kind ?? "").toUpperCase();
  let code = NATIVE_CODE_ALIASES.get(rawCode) || null;
  const status = Number(error.status ?? error.httpStatus);
  if (!code && Number.isInteger(status)) {
    if (status === 404 || status === 410) code = "NATIVE_NOT_FOUND";
    else if (status === 401 || status === 403) code = "NATIVE_PERMISSION";
    else if (status === 408 || status === 504) code = "NATIVE_TIMED_OUT";
    else if (status === 425 || status === 429 || status === 502 || status === 503) code = "NATIVE_BUSY";
    else if (status === 415) code = "NATIVE_UNSUPPORTED_FORMAT";
  }
  if (!code && error.name === "AbortError") code = "NATIVE_CANCELLED";
  if (!code && error.name === "TimeoutError") code = "NATIVE_TIMED_OUT";
  if (!code) return null;
  return createNativeMusicError(code, {
    operation: operation || error.operation || "unknown",
    retryable: error.retryable,
    status: Number.isInteger(status) ? status : error.status,
    retryAt: error.retryAt,
    cause: error
  });
}

export function classifyMusicFailure(error, source = null) {
  const native = normalizeNativeMusicError(error, { operation: source?.operation || error?.operation });
  if (native) {
    if (native.code === "NATIVE_CANCELLED") return { code: native.code, scope: "operation", kind: "cancelled", retryable: false, native };
    if (native.code === "NATIVE_INVALID_REQUEST") return { code: native.code, scope: "operation", kind: "invalid", retryable: false, native };
    if (native.code === "NATIVE_PERMISSION") return { code: native.code, scope: "root", kind: "permission", retryable: false, native };
    if (TRANSIENT_NATIVE_CODES.has(native.code)) return { code: native.code, scope: "root", kind: "transient", retryable: true, native };
    if (TERMINAL_NATIVE_CODES.has(native.code)) return { code: native.code, scope: "track", kind: "terminal", retryable: false, native };
    if (native.code === "NATIVE_UNKNOWN_FORMAT") return { code: native.code, scope: "track", kind: "unknown", retryable: false, native };
    return { code: native.code, scope: "track", kind: "unknown", retryable: false, native };
  }

  const code = String(error?.code || "").toUpperCase();
  const name = String(error?.name || "");
  if (name === "AbortError" || code === "MUSIC-ABORTED" || code === "ANALYSIS-CANCELLED") {
    return { code: "CANCELLED", scope: "operation", kind: "cancelled", retryable: false, native: null };
  }
  if (name === "NotAllowedError" || code === "MUSIC-RECOVERABLE" || code === "MUSIC-CONTEXT-INTERRUPTED" || code === "AUDIO-CONTEXT-INTERRUPTED") {
    return { code: name === "NotAllowedError" ? "WAITING_FOR_USER" : code || "RECOVERABLE", scope: "operation", kind: "transient", retryable: true, native: null };
  }
  const mediaCode = Number(error?.code);
  if (Number.isInteger(mediaCode) && mediaCode >= 1 && mediaCode <= 4) {
    if (mediaCode === 2) return { code: "MEDIA_NETWORK", scope: "track", kind: "transient", retryable: true, native: null };
    if (mediaCode === 3 || mediaCode === 4) return { code: mediaCode === 3 ? "MEDIA_DECODE" : "MEDIA_SOURCE_UNSUPPORTED", scope: "track", kind: "terminal", retryable: false, native: null };
    return { code: "MEDIA_ABORTED", scope: "operation", kind: "transient", retryable: true, native: null };
  }
  if (code === "MUSIC-TRACK-ERROR" || code === "MUSIC-PERMISSION-DENIED") {
    return { code, scope: code === "MUSIC-PERMISSION-DENIED" ? "root" : "track", kind: code === "MUSIC-PERMISSION-DENIED" ? "permission" : "terminal", retryable: false, native: null };
  }
  return { code: "UNCLASSIFIED", scope: "track", kind: "unknown", retryable: false, native: null };
}

export function analysisSourceIoError(error, fallbackCode = "analysis-read-failed") {
  const code = String(error?.code || "");
  const nativeCode = normalizeNativeMusicError(error)?.code;
  if (error?.name === "AbortError" || code === "music-aborted") return error;
  if (nativeCode === "NATIVE_CANCELLED") {
    return Object.assign(new Error(t("music.recovery.cancelled"), { cause: error }), { name: "AbortError", code: "analysis-cancelled" });
  }
  if (nativeCode === "NATIVE_PERMISSION" || code === "music-permission-denied" || /^analysis-http-(401|403)$/.test(code)
    || error?.name === "NotAllowedError" || error?.name === "SecurityError") {
    return Object.assign(new Error(t("music.recovery.source-permission"), { cause: error }),
      { code: "analysis-source-permission", retryable: true });
  }
  if (nativeCode === "NATIVE_NOT_FOUND" || code === "music-track-error" || /^analysis-http-(404|410)$/.test(code)
    || error?.name === "NotFoundError") {
    return Object.assign(new Error(t("music.recovery.source-missing"), { cause: error }),
      { code: "analysis-source-missing", retryable: true });
  }
  if (nativeCode === "NATIVE_UNSUPPORTED_FORMAT" || nativeCode === "NATIVE_UNKNOWN_FORMAT") {
    return Object.assign(new Error(t("music.recovery.unsupported-format"), { cause: error }),
      { code: nativeCode === "NATIVE_UNKNOWN_FORMAT" ? "analysis-unrecognized-format" : "analysis-unsupported-format" });
  }
  if (/^(?:analysis|audio)-/.test(code) || code === "music-recoverable") return error;
  return Object.assign(new Error(String(error?.message || t("music.recovery.read-failed")), { cause: error }),
    { code: fallbackCode, retryable: true });
}

function retryDelay(attempt, random) {
  const base = BASE_RETRY_MS[Math.min(BASE_RETRY_MS.length - 1, Math.max(0, attempt - 1))]
    ?? MAX_RETRY_MS;
  const jitter = .75 + Math.max(0, Math.min(1, Number(random()) || 0)) * .5;
  return Math.min(MAX_RETRY_MS, Math.max(1, Math.round(base * jitter)));
}

function trackKey(trackId) { return String(trackId ?? ""); }

/**
 * Holds typed root health and source-revision scoped track failures. Root
 * cooldown never becomes a persistent per-track failure, and browser media
 * errors are deliberately kept at track scope.
 */
export class SourceHealth {
  constructor({ now = Date.now, random = Math.random, ttlMs = FAILURE_TTL_MS, maxAutomaticRetries = 3 } = {}) {
    this.now = now;
    this.random = random;
    this.ttlMs = Math.max(1, Number(ttlMs) || FAILURE_TTL_MS);
    this.maxAutomaticRetries = Math.max(1, Number(maxAutomaticRetries) || 3);
    this.generation = 0;
    this.roots = new Map();
    this.tracks = new Map();
  }

  root(rootId) { return this.roots.get(String(rootId ?? "")) || null; }

  recordFailure({ rootId = null, trackId = null, sourceRevision = 0, error, transport = null, now = this.now() } = {}) {
    const time = safeNow(now);
    const decision = classifyMusicFailure(error, { transport });
    const rootKey = String(rootId ?? "");
    const id = trackKey(trackId);
    const revision = safeRevision(sourceRevision);
    if (decision.kind === "cancelled") return Object.freeze({ decision, root: this.root(rootKey), track: null });

    let root = null;
    if (rootKey && decision.scope === "root") {
      const previous = this.roots.get(rootKey);
      const generation = ++this.generation;
      const failures = decision.kind === "transient" ? (previous?.failures || 0) + 1 : 0;
      const permission = decision.kind === "permission";
      const exhausted = !permission && failures > this.maxAutomaticRetries;
      const delay = decision.kind === "transient" ? retryDelay(failures, this.random) : null;
      root = Object.freeze({
        rootId: rootKey,
        state: permission ? "permission-required" : "cooldown",
        code: decision.code,
        failures,
        healthGeneration: generation,
        retryAt: delay == null ? null : time + delay,
        ttlUntil: time + this.ttlMs,
        sourceRevision: revision,
        retryable: decision.retryable,
        automaticRetryAllowed: !exhausted && decision.kind === "transient",
        quarantine: false
      });
      this.roots.set(rootKey, root);
    }

    let track = null;
    if (id) {
      const existing = this.tracks.get(id);
      const sameRevision = existing && existing.sourceRevision === revision;
      const failures = sameRevision ? existing.failures + 1 : 1;
      const permanent = decision.kind === "terminal";
      const delay = decision.kind === "transient" || decision.kind === "unknown"
        ? retryDelay(failures, this.random)
        : null;
      track = Object.freeze({
        trackId: id,
        rootId: rootKey || null,
        sourceRevision: revision,
        state: permanent ? "terminal" : decision.kind === "transient" || decision.kind === "unknown" ? "cooldown" : "unknown",
        code: decision.code,
        failures,
        healthGeneration: root?.healthGeneration ?? this.root(rootKey)?.healthGeneration ?? this.generation,
        retryAt: delay == null ? null : time + delay,
        ttlUntil: time + this.ttlMs,
        permanent,
        automaticRetryAllowed: !permanent && failures <= this.maxAutomaticRetries
      });
      this.tracks.set(id, track);
    }
    return Object.freeze({ decision, root, track });
  }

  markHealthy(rootId, { trackId = null, sourceRevision = 0 } = {}) {
    const key = String(rootId ?? "");
    const id = trackKey(trackId);
    const generation = ++this.generation;
    if (key) this.roots.delete(key);
    if (id) this.tracks.delete(id);
    return generation;
  }

  trackEligibility(track, now = this.now(), { force = false } = {}) {
    const id = trackKey(track?.id);
    const failure = this.tracks.get(id);
    if (!failure) return Object.freeze({ eligible: true, retryAt: null, reason: null });
    const sourceRevision = safeRevision(track?.sourceRevision);
    const root = this.root(track?.folderId);
    if (failure.sourceRevision !== sourceRevision || (root && failure.healthGeneration !== root.healthGeneration)) {
      this.tracks.delete(id);
      return Object.freeze({ eligible: true, retryAt: null, reason: "stale-failure" });
    }
    const time = safeNow(now);
    if (failure.permanent) return Object.freeze({ eligible: Boolean(force), retryAt: null, reason: "terminal-source-revision" });
    if (!failure.automaticRetryAllowed && !force) {
      return Object.freeze({ eligible: false, retryAt: failure.retryAt, reason: "retry-budget-exhausted" });
    }
    if (failure.ttlUntil <= time) {
      this.tracks.delete(id);
      return Object.freeze({ eligible: true, retryAt: null, reason: "expired" });
    }
    if (failure.retryAt != null && failure.retryAt > time && !force) {
      return Object.freeze({ eligible: false, retryAt: failure.retryAt, reason: failure.code });
    }
    return Object.freeze({ eligible: true, retryAt: null, reason: null });
  }

  rootEligibility(rootId, now = this.now(), { force = false } = {}) {
    const health = this.root(rootId);
    if (!health) return Object.freeze({ eligible: true, retryAt: null, reason: null });
    const time = safeNow(now);
    if (health.state === "permission-required") return Object.freeze({ eligible: Boolean(force), retryAt: null, reason: health.code });
    if (!health.automaticRetryAllowed && !force) {
      return Object.freeze({ eligible: false, retryAt: health.retryAt, reason: "retry-budget-exhausted" });
    }
    if (health.retryAt != null && health.retryAt > time && !force) {
      return Object.freeze({ eligible: false, retryAt: health.retryAt, reason: health.code });
    }
    if (health.ttlUntil <= time && !force) {
      return Object.freeze({ eligible: false, retryAt: null, reason: "confirmation-required" });
    }
    return Object.freeze({ eligible: true, retryAt: null, reason: null });
  }

  snapshot() {
    return Object.freeze({
      generation: this.generation,
      roots: Object.freeze([...this.roots.values()]),
      tracks: Object.freeze([...this.tracks.values()])
    });
  }
}

/** Shared bounded candidate and retry policy for host and player recovery. */
export class RecoveryPlanner {
  constructor({ health = null, now = Date.now, maxCandidates = DEFAULT_CANDIDATE_BUDGET } = {}) {
    this.health = health || new SourceHealth({ now });
    this.now = now;
    this.maxCandidates = Math.max(1, Number(maxCandidates) || DEFAULT_CANDIDATE_BUDGET);
    this.lastPlan = null;
  }

  recordFailure(input) { return this.health.recordFailure(input); }
  markHealthy(rootId, input) { return this.health.markHealthy(rootId, input); }

  eligibleCandidates({ tracks = [], catalogRevision = null, selectedTrackId = null, now = this.now(), includeSelected = false, force = false, forceTrackIds = [] } = {}) {
    const time = safeNow(now);
    // A healthy, revisioned catalog has no per-track restrictions. Cache
    // its ordering and index once and keep recovery diagnostics untouched.
    if (catalogRevision != null && this.health.roots?.size === 0 && this.health.tracks?.size === 0) {
      if (this.catalog?.revision !== catalogRevision || this.catalog.tracks !== tracks) {
        const ids = Object.freeze(tracks.map(track => String(track.id)));
        this.catalog = { tracks, revision: catalogRevision, ids, index: new Map(ids.map((id, i) => [id, i])) };
      }
      const { ids, index } = this.catalog;
      const start = (index.get(String(selectedTrackId)) ?? -1) + (includeSelected ? 0 : 1);
      const candidateIds = start > 0 && start < ids.length ? Object.freeze(ids.slice(start).concat(ids.slice(0, start))) : ids;
      return { candidateIds, blocked: Object.freeze([]), retryAt: null, healthGeneration: this.health.generation };
    }
    const list = tracks || [];
    const selectedIndex = list.findIndex(track => String(track.id) === String(selectedTrackId));
    const start = selectedIndex < 0 ? 0 : selectedIndex + (includeSelected ? 0 : 1);
    const ordered = start > 0 && start < list.length ? list.slice(start).concat(list.slice(0, start)) : list;
    const candidateIds = [];
    const blockedRetryAt = [];
    const blocked = [];
    for (const track of ordered) {
      const id = String(track.id);
      const candidateForce = force || forceTrackIds.some(value => String(value) === id);
      const root = this.health.rootEligibility(track.folderId, time, { force: candidateForce });
      const local = this.health.trackEligibility(track, time, { force: candidateForce });
      if (!root.eligible || !local.eligible) {
        const retryAt = [root.retryAt, local.retryAt].filter(Number.isFinite).sort((a, b) => a - b)[0] ?? null;
        if (retryAt != null) blockedRetryAt.push(retryAt);
        blocked.push(Object.freeze({ trackId: String(track.id), rootId: String(track.folderId ?? ""), reason: root.reason || local.reason, retryAt }));
        continue;
      }
      candidateIds.push(String(track.id));
    }
    return {
      candidateIds: Object.freeze(candidateIds), blocked: Object.freeze(blocked),
      retryAt: blockedRetryAt.length ? Math.min(...blockedRetryAt) : null,
      healthGeneration: this.health.generation
    };
  }

  plan({ maxCandidates = this.maxCandidates, trigger = "recovery", ...options } = {}) {
    const eligibility = this.eligibleCandidates(options);
    const { candidateIds } = eligibility;
    const budget = Math.max(1, Math.floor(Number(maxCandidates) || this.maxCandidates));
    const selected = candidateIds.slice(0, budget);
    const outcome = selected.length
      ? candidateIds.length > budget ? "ROUND_EXHAUSTED" : "READY"
      : eligibility.retryAt != null ? "WAITING" : "UNAVAILABLE";
    const result = Object.freeze({
      ...eligibility,
      outcome,
      trigger: String(trigger || "recovery"),
      candidateIds: Object.freeze(selected),
      remaining: Math.max(0, candidateIds.length - selected.length)
    });
    this.lastPlan = result;
    return result;
  }
}
