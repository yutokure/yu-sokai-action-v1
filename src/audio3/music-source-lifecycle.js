import {
  LOUDNESS_ANALYSIS_VERSION,
  loudnessSourceIdentityFor,
  loudnessSourceIdentitiesEqual,
  normalizeLoudnessSourceIdentity
} from "./loudness-analyzer.js";

function nonNegativeInteger(value) {
  const number = Number(value);
  return Number.isSafeInteger(number) && number >= 0 ? number : 0;
}

/** Create the short lived, verified source owner used by playback and analysis. */
export function createSourceLease(track, resolved, { openOwner = null } = {}) {
  if (!track || !resolved) return null;
  const file = resolved.file || null;
  const verifiedByResolver = resolved.sourceIdentityVerified === true;
  const verifiedIdentity = verifiedByResolver
    ? normalizeLoudnessSourceIdentity(resolved.sourceIdentity)
    : file
      ? loudnessSourceIdentityFor(track, { file })
      : null;
  const owner = openOwner || resolved.openOwner || file || resolved;
  const verificationLevel = verifiedIdentity && owner
    ? file ? "open-file-snapshot" : "current-source-metadata"
    : "unknown";
  return Object.freeze({
    rootId: track.rootId ?? track.folderId ?? null,
    trackId: String(track.id),
    sourceRevision: nonNegativeInteger(track.sourceRevision),
    transport: String(resolved.transport || (file ? "browser-file" : resolved.streamToken ? "native-stream" : "unknown")),
    verifiedIdentity: verificationLevel === "unknown" ? null : Object.freeze({ ...verifiedIdentity }),
    verificationLevel,
    openOwner: owner,
    cacheEpoch: nonNegativeInteger(track.cacheEpoch)
  });
}

export function sourceLeaseIsVerified(lease) {
  if (!(lease && lease.verificationLevel !== "unknown" && lease.verifiedIdentity && lease.openOwner != null)) return false;
  if (typeof lease.openOwner.isCurrent === "function") {
    try { return lease.openOwner.isCurrent() === true; } catch { return false; }
  }
  return true;
}

export function analysisMatchesSourceLease(track, analysis, lease, algorithmVersion) {
  if (!sourceLeaseIsVerified(lease) || !track || !analysis) return false;
  if (String(track.id) !== lease.trackId || String(analysis.trackId) !== lease.trackId) return false;
  if (nonNegativeInteger(track.sourceRevision) !== lease.sourceRevision
    || nonNegativeInteger(track.cacheEpoch) !== lease.cacheEpoch) return false;
  const catalogIdentity = track.sourceIdentity && normalizeLoudnessSourceIdentity(track.sourceIdentity);
  if (catalogIdentity && !loudnessSourceIdentitiesEqual(catalogIdentity, lease.verifiedIdentity)) return false;
  if (nonNegativeInteger(analysis.sourceRevision) !== lease.sourceRevision
    || nonNegativeInteger(analysis.cacheEpoch) !== lease.cacheEpoch) return false;
  if (Number(analysis.version) !== LOUDNESS_ANALYSIS_VERSION) return false;
  if (String(analysis.algorithm || "") !== String(algorithmVersion || "")) return false;
  return loudnessSourceIdentitiesEqual(
    lease.verifiedIdentity,
    analysis.sourceIdentity || analysis
  );
}

export function musicAnalysisJobKey(track, algorithmVersion, cacheEpoch = track?.cacheEpoch) {
  if (!track?.id) return null;
  return JSON.stringify([
    String(track.id),
    nonNegativeInteger(track.sourceRevision),
    String(algorithmVersion || ""),
    nonNegativeInteger(cacheEpoch)
  ]);
}

/** Owns de-duplicated analysis attempts and prevents an unchanged blocked job from hot-looping. */
export class MusicAnalysisJobScheduler {
  constructor() {
    this.lifecycleEpoch = 0;
    this.sequence = 0;
    this.jobs = new Map();
    this.blocked = new Map();
  }

  reserve(track, algorithmVersion, { cacheEpoch = track?.cacheEpoch, consumer = "manual", force = false } = {}) {
    const key = musicAnalysisJobKey(track, algorithmVersion, cacheEpoch);
    if (!key) return null;
    let job = this.jobs.get(key);
    if (job) {
      job.consumers.add(String(consumer));
      return { owner: job.owner, joined: true };
    }
    if (!force && this.blocked.has(key)) return null;
    const owner = {
      lifecycleEpoch: this.lifecycleEpoch,
      trackId: String(track.id),
      sourceRevision: nonNegativeInteger(track.sourceRevision),
      jobId: ++this.sequence,
      cacheEpoch: nonNegativeInteger(cacheEpoch),
      algorithmVersion: String(algorithmVersion || "")
    };
    job = { key, owner, consumers: new Set([String(consumer)]) };
    this.jobs.set(key, job);
    this.blocked.delete(key);
    return { owner, joined: false };
  }

  isCurrent(owner) {
    if (!owner || owner.lifecycleEpoch !== this.lifecycleEpoch) return false;
    const key = JSON.stringify([owner.trackId, owner.sourceRevision, owner.algorithmVersion, owner.cacheEpoch]);
    return this.jobs.get(key)?.owner === owner;
  }

  rebase(owner, track) {
    if (!owner || !track || !this.isCurrent(owner)) return null;
    const previousKey = JSON.stringify([owner.trackId, owner.sourceRevision, owner.algorithmVersion, owner.cacheEpoch]);
    const nextSourceRevision = nonNegativeInteger(track.sourceRevision);
    const nextCacheEpoch = nonNegativeInteger(track.cacheEpoch);
    const nextKey = musicAnalysisJobKey(track, owner.algorithmVersion, nextCacheEpoch);
    const job = this.jobs.get(previousKey);
    if (!job || job.owner !== owner || !nextKey) return null;
    if (nextKey !== previousKey) this.jobs.delete(previousKey);
    owner.sourceRevision = nextSourceRevision;
    owner.cacheEpoch = nextCacheEpoch;
    job.key = nextKey;
    this.jobs.set(nextKey, job);
    return owner;
  }

  finish(owner, { blockedReason = null } = {}) {
    if (!owner) return false;
    const key = JSON.stringify([owner.trackId, owner.sourceRevision, owner.algorithmVersion, owner.cacheEpoch]);
    const current = this.jobs.get(key);
    if (current?.owner !== owner) return false;
    this.jobs.delete(key);
    if (blockedReason) this.blocked.set(key, String(blockedReason));
    return true;
  }

  cancel(owner) {
    return this.finish(owner);
  }

  cancelAll() {
    this.lifecycleEpoch += 1;
    this.jobs.clear();
    return this.lifecycleEpoch;
  }

  isBlocked(track, algorithmVersion, cacheEpoch = track?.cacheEpoch) {
    const key = musicAnalysisJobKey(track, algorithmVersion, cacheEpoch);
    return key ? this.blocked.get(key) || null : null;
  }

  block(track, algorithmVersion, reason, cacheEpoch = track?.cacheEpoch) {
    const key = musicAnalysisJobKey(track, algorithmVersion, cacheEpoch);
    if (!key) return false;
    this.blocked.set(key, String(reason || "ineligible"));
    return true;
  }

  eligibilityChanged() {
    this.blocked.clear();
    return this.lifecycleEpoch;
  }

  clearCache() {
    this.cancelAll();
    this.blocked.clear();
    return this.lifecycleEpoch;
  }

  snapshot() {
    return {
      lifecycleEpoch: this.lifecycleEpoch,
      active: [...this.jobs.values()].map(job => ({ owner: job.owner, consumers: [...job.consumers] })),
      blocked: [...this.blocked.entries()].map(([key, reason]) => ({ key, reason }))
    };
  }
}

/** Calculates requested normalization separately from backend-acknowledged gain. */
export class DerivedAudioReconciler {
  constructor({ applyGain = null } = {}) {
    this.applyGain = applyGain;
    this.desiredGainDb = 0;
    this.appliedGainDb = 0;
    this.appliedOwner = null;
  }

  desiredFor({ enabled, track, analysis, lease, algorithmVersion, settings, computeGain }) {
    if (!enabled || !analysisMatchesSourceLease(track, analysis, lease, algorithmVersion)) return 0;
    const gain = Number(computeGain?.(analysis, settings));
    return Number.isFinite(gain) ? gain : 0;
  }

  reconcile(context) {
    const lease = context?.lease || null;
    const handle = context?.handle || null;
    const requestedGain = Number(context?.requestedGainDb);
    const expected = Number.isFinite(requestedGain) ? requestedGain : this.desiredFor(context || {});
    this.desiredGainDb = expected;
    if (!handle || !lease?.openOwner || typeof this.applyGain !== "function") {
      this.appliedGainDb = 0;
      this.appliedOwner = null;
      return { desiredGainDb: expected, appliedGainDb: 0, acknowledged: false };
    }
    const ack = this.applyGain(handle, expected, lease, context?.playbackGeneration);
    const acknowledged = Boolean(ack?.accepted === true
      && ack.handle === handle
      && ack.openOwner === lease.openOwner
      && String(ack.trackId) === lease.trackId
      && Number(ack.sourceRevision) === lease.sourceRevision
      && nonNegativeInteger(ack.cacheEpoch) === lease.cacheEpoch
      && ack.playbackGeneration === context?.playbackGeneration);
    if (acknowledged) {
      this.appliedGainDb = expected;
      this.appliedOwner = lease.openOwner;
    }
    return { desiredGainDb: expected, appliedGainDb: this.appliedGainDb, acknowledged };
  }
}
