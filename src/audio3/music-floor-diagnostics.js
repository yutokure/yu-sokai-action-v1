/**
 * Bounded evidence for the floor/music handoff. This module never queries live
 * playback or host state. Every row is a flat, immutable projection of what
 * the producer actually reported; capture uses only those sanitized rows.
 */

export const MUSIC_FLOOR_DIAGNOSTIC_SCHEMA_VERSION = 2;
const DEFAULT_LIMIT = 96;
const MAX_FIRST_FAILURES = 12;
const MAX_MARKED_FAILURES = 256;
const CAPTURE_ROWS = 24;

const tokens = values => new Set(values.trim().split(/\s+/));
const OWNERS = tokens(`music runtime host gate worldgen floor mugen challenge`);
// Only application vocabulary goes here. A string that merely looks like a
// slug can still be a file name, a stream token or a flattened path.
const EVENTS = tokens(`
  open finish started startup-pending startup-failed startup-retried inspect inspect-error
  cancel cancelled failed start-failed commit-rejected playback-attempt-observed
  bypassed bypass-rejected bypass-refused-by-host late-completion-rejected
  retry-start retry-accepted retry-started retry-refused retry-error retry-unavailable
  retry-late-rejected retry-coalesced retry-logical-join retry-settled
  auto-recover auto-recover-unavailable auto-recover-continued auto-recover-resumed auto-recover-refused
  prefetch-requested prefetch-unavailable source-prefetch-start source-prefetch-ready
  source-prefetch-failed source-prefetch-cancelled source-prefetch-consumed source-prefetch-stale
  source-prefetch-skipped source-prefetch-await-start source-prefetch-await-fallback
  worldgen-start worldgen-complete worldgen-failed wait-error wait-not-ready
  post-commit-music post-commit-music-safety post-commit-floor-mismatch
  post-commit-bypass post-commit-technical-fallback
  floor-owner-missing floor-auto-recover floor-retry-start floor-retry-fence
  floor-retry-refused floor-retry-coalesced floor-retry-expired floor-retry-error
  attempt-start attempt-timeout attempt-failed attempt-recoverable attempt-settled
  attempt-abandoned reservation-released floor-source-metadata-adopted floor-source-renewed
  source-resolve-start source-resolve-end backend-play-start backend-play-resolved
  media-start media-handle-validation-failed post-play-owner-rejected pre-commit-owner-rejected
  playback-owner-rejected normalization-prepare-start normalization-prepare-complete
  normalization-prepare-failed source-identity-refresh-start source-identity-refresh-complete
  source-identity-refresh-failed commit-start commit
`);
const STAGES = new Set([...EVENTS, ...tokens(`
  loading source decode owner readiness retry after-stop commit-playback
`)]);
const FAILURE_DETAILS = tokens(`
  unknown unclassified cancelled recoverable waiting_for_user
  music-recoverable music-context-interrupted audio-context-interrupted music-track-error
  music-permission-denied music-timeout music-aborted music-prefetch-cancelled music-prefetch-timeout
  native_not_found native_permission native_busy native_timed_out native_cancelled native_unsupported_format
  native_unknown_format native_invalid_request native_io media_network media_decode
  media_source_unsupported media_aborted
  analysis-cancelled analysis-source-permission analysis-source-missing analysis-unsupported-format
  analysis-unrecognized-format analysis-read-failed analysis-source-identity-unavailable
  e_transition_identity e_transition_cancelled e_transition_music_wait_failed e_floor_generation
  e_floor_physical e_floor_presentation e_checkpoint_invalid e_hybrid_durability
  e_hybrid_pack_missing e_hybrid_resource e_hybrid_descriptor e_hybrid_host e_hybrid_state
  e_hybrid_catalog e_hybrid_restore e_playable_stale e_playable_start e_playable_unavailable
  e_music_post_commit_unsafe e_stairs_contact
`);
const REASONS = new Set([...FAILURE_DETAILS, ...tokens(`
  cancelled user-cancel user-cancelled request-cancelled generation-cancelled challenge-cancelled
  disposed superseded request-superseded stale-attempt selection-superseded disabled stop stopped
  user-intent user-stopped user-paused music-off floor-bypass stairs-game-bgm floor-game-bgm
  floor-transition-cancelled floor-transition-aborted floor-readiness-cancelled floor-attempt-ended
  floor-playback-not-published floor-playback-finished run-started explicit-floor-retry
  track-removed folder-removed all-links-cleared active-track-reselected single-track-next-resumes-active-handle
  generation-failed challenge-error challenge-wait-error mugen-durable-error
  not-started wait-finished stale-floor-owner host-not-playable gesture-required release-pending
  foreign-attempt attempt-in-flight attempt-expired selection-invalidated library-unavailable
  not-retryable start-refused music-start-failed music-wait-failed track-failed track-error
  runtime-retry-unavailable missing-floor-owner retry-in-flight explicit-retry floor-readiness
  readiness-unavailable owner-mismatch run-epoch transition generation-request committed-floor
  reservation floor-key floor host-refused stale-host stale-host-owner stale-transition
  missing-floor-key no-committed-floor already-committed unknown-transition stale-generation-owner
  in-flight idle not-continuable live-handle resume-refused auto-recovery-unavailable no-live-attempt resumed
  library-failed library-loading waiting waiting_for_source waiting_for_resource resuming failed
  already-playing candidate-unavailable candidate-revision-changed navigation-commit-rejected
  missing-reservation missing-navigation-reservation stale-navigation-reservation prefetch-timeout
  prefetch-aborted prefetch-source-invalidated prefetch-not-ready source-prefetch-failed
  attempt-deadline attempt-timeout external-abort recovery-plan-blocked all-tracks-failed
  stale-after-prefetch stale-after-source stale-before-backend stale-after-play stale-before-commit
  stale-after-metadata stale-at-commit stale-owner ended error lost
  pending-failed pending-cancelled pending-interrupted pending-timed_out
  post-commit-fallback
  durable-commit mugen-durable-commit challenge-durable-commit exploration-durable-commit
  adapter-unavailable saved-floor-mismatch ownership-not-released bypass-state-unconfirmed
  technical-fallback-unconfirmed unexpected-deferred-floor no-owner-with-deferred-floor
  release-failed settlement-unavailable missing-outcome post-commit-finish-failed finish-failed
  pending-instance-mismatch attempt-id-mismatch scope-mismatch operation-epoch-mismatch
  play-generation-mismatch lifecycle-epoch-mismatch run-epoch-mismatch transition-id-mismatch
  generation-request-mismatch demand-id-mismatch selection-revision-mismatch selection-track-mismatch
  reservation-missing reservation-instance-mismatch reservation-cancelled reservation-state-invalid
  committed-floor-id-mismatch source-revision-mismatch cache-epoch-mismatch pending-track-mismatch
  reservation-id-mismatch floor-key-mismatch host-authority-rejected scope-not-live missing-handle
  early-terminal dead-handle source-identity-unavailable normalization-aborted normalization-error
  floor-source-renewed metadata-refresh admission
`)]);
const OUTCOMES = tokens(`
  ready committed prepared bypassed off started waiting waiting_for_user waiting_for_source
  waiting_for_resource waiting-for-user waiting-for-source waiting-for-resource resuming resumed
  continued joined prefetching pending done reused stale skipped nothing-pending no-owner stopped paused
  failed refused cancelled timed-out timed_out interrupted error technical-fallback
  release-failed floor-mismatch stale-owner disposed unavailable
`);
const MODES = tokens(`normal challenge mugen mme-hybrid exploration`);
const INTENTS = tokens(`launch resume next-floor next-world regenerate`);
const SOURCES = tokens(`
  automatic unknown play manual enable fallback floor floor-readiness floor-transition
  stairs launch resume next-floor next-world regenerate ended transport-fallback cooldown-expiry
  library-scan track-select next previous user retry setting-toggle restore menu startup
`);
const TRIGGERS = tokens(`floor-music-gate visibility visibilitychange online focus resume pageshow manual`);
const TRANSPORTS = tokens(`
  unknown asset-protocol loopback-http-stream legacy-custom browser-file local-blob native-stream
`);
const CLASSIFICATIONS = tokens(`
  cancelled recoverable track timeout interrupted io unknown permission missing unsupported decode network owner-lost
`);
const STATES = tokens(`idle waiting loading recoverable track-error pending ready stale failed cancelled consumed`);
const ACTIONS = tokens(`proceed restore already-restored stale-owner`);

const FAILURE_EVENTS = tokens(`
  attempt-failed attempt-timeout start-failed commit-rejected startup-failed inspect-error
  retry-refused retry-error retry-late-rejected retry-unavailable bypass-rejected failed
  floor-retry-refused floor-retry-expired floor-retry-error wait-error wait-not-ready worldgen-failed
  post-commit-technical-fallback post-commit-floor-mismatch post-commit-music-safety
  media-handle-validation-failed normalization-prepare-failed source-identity-refresh-failed
`);
const FAILURE_OUTCOMES = tokens(`failed timed-out timed_out error technical-fallback release-failed floor-mismatch`);
const REGULAR_REFUSALS = tokens(`
  cancelled wait-finished not-retryable not-started user-stopped user-paused music-off floor-bypass
  attempt-in-flight retry-in-flight disposed
`);
// Failures warn only when first pinned. These are the *other* rows worth a
// console line; routine polls/attempt checks stay in the bounded capture.
const CONSOLE_MILESTONES = tokens(`
  source-prefetch-start source-prefetch-ready source-prefetch-failed source-prefetch-cancelled
  source-prefetch-consumed prefetch-requested worldgen-start worldgen-complete
  playback-attempt-observed attempt-start retry-start retry-started cancelled
  late-completion-rejected bypassed attempt-settled
`);

const ID_FIELDS = [
  "requestId", "attemptId", "gateAttemptId", "playbackRequestId", "playbackAttemptId",
  "runEpoch", "lifecycleEpoch", "generationRequestId", "transitionId", "committedFloorId",
  "previousAttemptId", "previousRequestId", "floor", "floorId", "outerFloor", "innerFloor"
];
const BOOLEAN_FIELDS = [
  "gesture", "started", "joined", "accepted", "released", "handled", "finished", "bypass", "hadOwner",
  "hasSource", "hasElement", "mediaReady"
];

const COUNTER = /^(?:0|[1-9][0-9]{0,15})$/;
const RESERVATION_ID = /^(?:0|[1-9][0-9]{0,15}):(?:0|[1-9][0-9]{0,15}):(?:0|[1-9][0-9]{0,15})$/;
const TRACK_ID = /^track-[0-9a-f]{16}$/;
const ISO_UTC = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/;
const BUILD_ID = /^[0-9a-f]{64}$/;
const ASCII_TOKEN = /^[A-Za-z0-9._:-]{1,64}$/;

// Require the entire match, including no trailing newline (JS `$` can accept
// one). Keep the public API's numeric-string compatibility for real counters.
function matches(pattern, value) {
  return typeof value === "string" && pattern.exec(value)?.[0] === value;
}
function classified(value, vocabulary) {
  if (!matches(ASCII_TOKEN, value)) return null;
  const token = value.toLowerCase();
  return vocabulary.has(token) ? token : null;
}
function counter(value) {
  const number = matches(COUNTER, value) ? Number(value) : value;
  return Number.isSafeInteger(number) && number >= 0 ? number : null;
}
function duration(value) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
}
function reservationId(value) {
  // Audio3 allocates `${runEpoch}:${transitionId}:${reservationSequence}`.
  return matches(RESERVATION_ID, value) && value.split(":").every(part => counter(part) != null) ? value : null;
}

function isFault(row) {
  if (row.code === "attempt-abandoned" && row.classification === "owner-lost") return true;
  if (row.outcome === "cancelled" || row.outcome === "disposed"
    || row.action === "already-restored" || row.action === "stale-owner"
    || row.code === "cancel" || row.code === "cancelled" || row.code === "source-prefetch-cancelled"
    || row.reason === "normalization-aborted") return false;
  const refusal = row.code.endsWith("-refused") || row.stage?.endsWith("-refused");
  if (refusal && REGULAR_REFUSALS.has(row.reason)) return false;
  return FAILURE_EVENTS.has(row.code) || FAILURE_EVENTS.has(row.stage) || FAILURE_OUTCOMES.has(row.outcome);
}

function failureKey(row) {
  // Scope by the producer, run and each independent logical/physical owner.
  // Do not substitute gate or playback IDs for missing ordinary IDs, or let a
  // reason/elapsed change pin another copy of the same failure.
  return JSON.stringify([
    row.owner, row.code, row.runEpoch, row.lifecycleEpoch, row.transitionId, row.generationRequestId,
    row.requestId, row.attemptId, row.gateAttemptId, row.playbackRequestId, row.playbackAttemptId,
    row.reservationId, row.committedFloorId, row.floorId, row.floor, row.outerFloor, row.innerFloor
  ]);
}

/** Send an accepted row down at most one console path. */
export function reportMusicFloorDiagnosticToConsole(row, target = globalThis.console) {
  if (!row) return;
  try {
    if (row.firstFailure === true) target?.warn?.("[Yuソーカイ][music]", row);
    else if (!isFault(row) && (CONSOLE_MILESTONES.has(row.code) || CONSOLE_MILESTONES.has(row.stage))) {
      target?.info?.("[Yuソーカイ][music]", row);
    }
  } catch { /* diagnostics never affect playback */ }
}

export function createMusicFloorDiagnosticLog({
  limit = DEFAULT_LIMIT,
  now = () => Date.now(),
  wallClock = () => new Date().toISOString(),
  buildId = null,
  onAlert = null
} = {}) {
  const requestedLimit = Number(limit);
  const capacity = Number.isFinite(requestedLimit) ? Math.max(1, Math.floor(requestedLimit)) : DEFAULT_LIMIT;
  const monotonicNow = typeof now === "function" ? now : () => Date.now();
  const wallClockNow = typeof wallClock === "function" ? wallClock : () => new Date().toISOString();
  const alert = typeof onAlert === "function" ? onAlert : null;
  const rows = [];
  const preservedFailures = new Map();
  const markedFailures = new Set();
  let totalRecorded = 0;
  let suppressedCount = 0;
  let suppressedRun = 0;
  let lastKey = null;

  function wallClockStamp() {
    try {
      const value = wallClockNow();
      if (matches(ISO_UTC, value) && new Date(value).toISOString() === value) return value;
    } catch { /* fall through to the injected clock */ }
    try {
      const milliseconds = monotonicNow();
      if (typeof milliseconds === "number" && Number.isFinite(milliseconds)) return new Date(milliseconds).toISOString();
    } catch { /* fall through to a deterministic epoch */ }
    return "1970-01-01T00:00:00.000Z";
  }

  function record(owner = "music", input = null) {
    if (!input || typeof input !== "object" || Array.isArray(input)) return null;
    try {
      const row = {
        schemaVersion: MUSIC_FLOOR_DIAGNOSTIC_SCHEMA_VERSION,
        owner: classified(owner, OWNERS) ?? "music",
        // `code` is the event name; the runtime's error code has its own field.
        code: classified(input.event, EVENTS) ?? classified(input.stage, STAGES) ?? "music-floor",
        stage: classified(input.stage, STAGES),
        mode: classified(input.mode, MODES),
        intent: classified(input.intent, INTENTS),
        source: classified(input.source, SOURCES),
        trigger: classified(input.trigger, TRIGGERS),
        reason: classified(input.reason, REASONS),
        classification: classified(input.classification, CLASSIFICATIONS),
        transport: classified(input.transport, TRANSPORTS),
        failureCode: classified(input.failureCode, FAILURE_DETAILS) ?? classified(input.code, FAILURE_DETAILS),
        outcome: classified(input.outcome, OUTCOMES),
        commitOutcome: classified(input.commitOutcome, OUTCOMES),
        action: classified(input.action, ACTIONS),
        prefetchState: classified(input.prefetchState, STATES),
        previousState: classified(input.previousState, STATES),
        reservationId: reservationId(input.reservationId),
        candidateTrackId: matches(TRACK_ID, input.candidateTrackId) ? input.candidateTrackId : null,
        expectedId: Number.isSafeInteger(input.expectedId) && input.expectedId >= 0 ? input.expectedId : null,
        actualId: Number.isSafeInteger(input.actualId) && input.actualId >= 0 ? input.actualId : null
      };
      for (const field of ID_FIELDS) row[field] = counter(input[field]);
      for (const field of BOOLEAN_FIELDS) row[field] = typeof input[field] === "boolean" ? input[field] : null;
      // All meaningful identity/classification changes break a duplicate run;
      // sampling elapsed/deadline counters alone never does.
      const key = JSON.stringify(Object.values(row));
      if (key === lastKey) {
        suppressedCount += 1;
        suppressedRun += 1;
        return null;
      }

      row.stageElapsedMs = duration(input.stageElapsedMs);
      row.elapsedMs = duration(input.elapsedMs) ?? row.stageElapsedMs;
      row.deadlineAt = duration(input.deadlineAt);
      row.deadlineMs = duration(input.deadlineMs);
      row.deadlineRemainingMs = duration(input.deadlineRemainingMs);
      const faultKey = isFault(row) ? failureKey(row) : null;
      const firstFailure = faultKey != null && !markedFailures.has(faultKey);
      row.at = wallClockStamp();
      row.seq = ++totalRecorded;
      if (firstFailure) row.firstFailure = true;
      if (suppressedRun > 0) row.suppressedSincePrevious = suppressedRun;
      Object.freeze(row);

      rows.push(row);
      if (rows.length > capacity) {
        const ordinaryIndex = rows.findIndex(item => item.firstFailure !== true);
        rows.splice(ordinaryIndex === -1 ? 0 : ordinaryIndex, 1);
      }
      lastKey = key;
      suppressedRun = 0;
      if (firstFailure) {
        markedFailures.add(faultKey);
        if (markedFailures.size > MAX_MARKED_FAILURES) markedFailures.delete(markedFailures.values().next().value);
        preservedFailures.set(faultKey, row);
        if (preservedFailures.size > MAX_FIRST_FAILURES) preservedFailures.delete(preservedFailures.keys().next().value);
        try { alert?.(row); } catch { /* observers are advisory */ }
      }
      return row;
    } catch {
      // A hostile getter or a broken clock must never affect the caller.
      return null;
    }
  }

  const firstFailures = () => [...preservedFailures.values()];
  const stats = () => Object.freeze({ totalRecorded, suppressedCount, firstFailureCount: preservedFailures.size });
  return Object.freeze({
    get limit() { return capacity; },
    get suppressedCount() { return suppressedCount; },
    get totalRecorded() { return totalRecorded; },
    record,
    snapshot: () => rows.slice(),
    firstFailures,
    stats,
    capture: () => Object.freeze({
      schemaVersion: MUSIC_FLOOR_DIAGNOSTIC_SCHEMA_VERSION,
      buildId: matches(BUILD_ID, buildId) ? buildId : null,
      rows: Object.freeze(rows.slice(-CAPTURE_ROWS)),
      firstFailures: Object.freeze(firstFailures()),
      stats: stats()
    })
  });
}
