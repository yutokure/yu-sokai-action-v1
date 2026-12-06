/**
 * Bounded, path-free music/floor diagnostic log (review fix RC-05 / P2-02).
 *
 * Why this module exists
 * ----------------------
 * The first exploration-start music failure is not attributable yet: the same
 * failure can currently be written once per frame, the first failure can be
 * evicted by the 96-row ring, `requestId` and `attemptId` can be folded into
 * one another, and free text is truncated instead of classified. This module
 * owns only the log: it never starts playback, never times anything, never
 * reads the DOM, never writes to storage and never imports the host
 * (`src/main.js`). It records evidence; it does not claim a root cause.
 *
 * Row contract
 * ------------
 * A row is a frozen object built only from a whitelist of classified/opaque
 * fields plus `owner`, `at` (wall clock), `seq` (monotonic local sequence) and
 * the derived `firstFailure`/`suppressedSincePrevious` markers. Arbitrary
 * record keys (paths, messages, nested objects, caller-supplied `at`/`seq`/
 * `owner`/`firstFailure`) are dropped, never copied.
 *
 * Redaction
 * ---------
 * Every string that could carry free text is classified into a token:
 * lowercase, every character outside `[a-z0-9._:-]` replaced by `-`, dash runs
 * collapsed, length capped (48 or 64). This is deliberately not a path parser:
 * it is cheap, applied per field, and destroys the syntax of a Windows path,
 * a URL, a file path or a native stream token so an absolute path can never
 * appear in a row. `reservationId` is an opaque string and follows the same
 * rule. Numeric identity fields are accepted only when finite and are never
 * derived from a different identity field.
 *
 * Duplicate suppression
 * ---------------------
 * A music attempt can report the same stage every frame. Consecutive records
 * with the same identity key (owner + code + stage + requestId + attemptId +
 * gateAttemptId + playbackRequestId + runEpoch + transitionId + reason +
 * classification + outcome + accepted + started + joined) are collapsed into
 * one row; suppressed calls are counted, `record()` returns `null`, and the
 * next distinct row carries `suppressedSincePrevious`. Any change of attempt,
 * request, stage, reason or outcome appends immediately because those fields
 * are part of the key. `elapsedMs` is intentionally not part of the key so a
 * per-frame elapsed update cannot produce a per-frame row.
 *
 * First-failure retention
 * -----------------------
 * The first failure for each `(requestId, attemptId, code)` is marked
 * `firstFailure: true`. Trimming the main ring never evicts such a row while a
 * newer non-failure row is available to evict, so the first cause normally
 * stays visible in `snapshot()`. In addition, every first failure is kept in a
 * bounded separate list (12 rows, independent of `limit`), which guarantees
 * the first cause survives after hundreds of later records even when the ring
 * is saturated with distinct failures. A first failure is also reported to
 * `onAlert` exactly once; repeated rows (suppressed duplicates or later rows
 * for the same attempt) never alert twice.
 */

const DEFAULT_LIMIT = 96;
const MAX_FIRST_FAILURES = 12;
const MAX_MARKED_FAILURES = 256;

/** Everything outside this set is classified into a dash. */
const NON_TOKEN_CHARACTERS = /[^a-z0-9._:-]+/g;
const REPEATED_DASHES = /-{2,}/g;
const EDGE_DASHES = /^-+|-+$/g;

/**
 * Field length caps. 48 for identity/label tokens and 64 for the two fields
 * that can legitimately carry a longer classified value (`reason`,
 * `reservationId`). Capping after classification never re-exposes a path.
 */
const FIELD_MAX = Object.freeze({
  owner: 48,
  code: 48,
  stage: 48,
  failureCode: 48,
  mode: 48,
  intent: 48,
  reason: 64,
  classification: 48,
  transport: 48,
  reservationId: 64,
  candidateTrackId: 48,
  outcome: 48
});

/**
 * Classified failure markers. A row whose `code` or `stage` is in this set is
 * a failure for first-failure retention and alerting. The required minimum is
 * the first block; the second block lists the runtime/gate stages that also
 * terminate a music attempt.
 */
const FAILURE_CODES = new Set([
  "attempt-failed",
  "attempt-timeout",
  "start-failed",
  "commit-rejected",
  "startup-failed",
  "inspect-error",
  "retry-refused",
  "retry-error",
  "retry-late-rejected",
  "late-completion-rejected",
  "bypass-rejected",
  "failed",
  "cancelled",
  // Runtime/gate stages that also end an attempt without a newer attempt id.
  "floor-retry-refused",
  "floor-retry-expired",
  "floor-retry-error",
  "retry-unavailable",
  "wait-error",
  "wait-not-ready",
  "post-commit-technical-fallback",
  "post-commit-floor-mismatch",
  "post-commit-music-safety"
]);

/** Classified outcomes that are terminal even when the code/stage is not. */
const TERMINAL_OUTCOMES = new Set([
  "failed",
  "refused",
  "cancelled",
  "timed-out",
  "interrupted",
  "error",
  "technical-fallback",
  "release-failed",
  "floor-mismatch"
]);

function finiteId(value) {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string") {
    const text = value.trim();
    if (!text) return null;
    const number = Number(text);
    return Number.isFinite(number) ? number : null;
  }
  return null;
}

/**
 * Classify one free-text/opaque value into a safe token.
 *
 * Objects, arrays, booleans and functions are rejected instead of being
 * stringified, so no `[object Object]`/`toString()` payload can enter a row.
 */
function classifyToken(value, max) {
  if (value == null) return null;
  const type = typeof value;
  if (type !== "string" && type !== "number" && type !== "bigint") return null;
  const text = String(value).trim().toLowerCase();
  if (!text) return null;
  const token = text
    .replace(NON_TOKEN_CHARACTERS, "-")
    .replace(REPEATED_DASHES, "-")
    .replace(EDGE_DASHES, "")
    .slice(0, max)
    .replace(EDGE_DASHES, "");
  return token || null;
}

/**
 * Encode one key part unambiguously: `null`, `true`, `false`, numbers and
 * strings never collapse into the same part, so a numeric id cannot be
 * mistaken for a token that looks like it.
 */
function keyPart(value) {
  if (value == null) return "~";
  if (value === true) return "b1";
  if (value === false) return "b0";
  if (typeof value === "number") return `n${value}`;
  return `s${value}`;
}

function identityKey(parts) {
  return parts.map(keyPart).join("\u0001");
}

function attemptKey(requestId, attemptId, code) {
  return `${keyPart(requestId)}\u0001${keyPart(attemptId)}\u0001${keyPart(code)}`;
}

/**
 * Create the diagnostic log.
 *
 * @param {object} [options]
 * @param {number} [options.limit=96] main ring size (newest last)
 * @param {() => number} [options.now] monotonic clock, used only as a wall
 *   clock fallback when `wallClock` throws or returns a non-string
 * @param {() => string} [options.wallClock] wall clock for the row `at` field
 * @param {((row: object) => void) | null} [options.onAlert] observer for newly
 *   accepted first failures and terminal failures; exceptions are swallowed
 * @returns {{
 *   readonly limit: number,
 *   readonly suppressedCount: number,
 *   readonly totalRecorded: number,
 *   record: (owner?: string, record?: object | null) => object | null,
 *   snapshot: () => object[],
 *   firstFailures: () => object[],
 *   stats: () => { totalRecorded: number, suppressedCount: number, firstFailureCount: number }
 * }}
 */
export function createMusicFloorDiagnosticLog({
  limit = DEFAULT_LIMIT,
  now = () => Date.now(),
  wallClock = () => new Date().toISOString(),
  onAlert = null
} = {}) {
  const requestedLimit = Number(limit);
  const capacity = Number.isFinite(requestedLimit)
    ? Math.max(1, Math.floor(requestedLimit))
    : DEFAULT_LIMIT;
  const monotonicNow = typeof now === "function" ? now : () => Date.now();
  const wallClockNow = typeof wallClock === "function" ? wallClock : () => new Date().toISOString();
  const alert = typeof onAlert === "function" ? onAlert : null;

  /** Main ring: newest last, bounded by `capacity`. */
  const rows = [];
  /** First failure per (requestId, attemptId, code), oldest first, max 12. */
  const preservedFailures = new Map();
  /** Attempt keys already marked, bounded so a long session cannot grow it. */
  const markedFailures = new Set();
  /** Attempt keys already alerted (first/terminal), bounded like markedFailures. */
  const alertedKeys = new Set();

  let totalRecorded = 0;
  let suppressedCount = 0;
  let suppressedRun = 0;
  let lastKey = null;

  function wallClockStamp() {
    try {
      const value = wallClockNow();
      if (typeof value === "string" && value) return value;
    } catch { /* fall through to the injected monotonic clock */ }
    try {
      const milliseconds = Number(monotonicNow());
      if (Number.isFinite(milliseconds)) return new Date(milliseconds).toISOString();
    } catch { /* fall through to a deterministic epoch */ }
    return "1970-01-01T00:00:00.000Z";
  }

  function markFailureKey(key) {
    markedFailures.add(key);
    if (markedFailures.size <= MAX_MARKED_FAILURES) return;
    const oldest = markedFailures.values().next().value;
    if (oldest !== undefined) markedFailures.delete(oldest);
  }

  function preserveFailure(key, row) {
    preservedFailures.set(key, row);
    if (preservedFailures.size <= MAX_FIRST_FAILURES) return;
    const oldest = preservedFailures.keys().next().value;
    if (oldest !== undefined) preservedFailures.delete(oldest);
  }

  function markAlerted(key) {
    alertedKeys.add(key);
    if (alertedKeys.size <= MAX_MARKED_FAILURES) return;
    const oldest = alertedKeys.values().next().value;
    if (oldest !== undefined) alertedKeys.delete(oldest);
  }

  /**
   * Trim the main ring back to `capacity`, evicting the oldest row that is
   * not a first failure. Only when every row is a first failure (the ring is
   * saturated with distinct causes) is the oldest one dropped from the ring;
   * the bounded `preservedFailures` list still holds that row.
   */
  function trimRows() {
    while (rows.length > capacity) {
      let index = -1;
      for (let position = 0; position < rows.length; position += 1) {
        if (rows[position].firstFailure !== true) { index = position; break; }
      }
      rows.splice(index === -1 ? 0 : index, 1);
    }
  }

  /**
   * Record one normalized diagnostic row.
   *
   * @param {string} [owner="music"] producer tag ("runtime", "host", "gate", ...)
   * @param {object | null} [record] raw record; only whitelisted keys are read
   * @returns {object | null} the frozen accepted row, or `null` for a
   *   suppressed duplicate / invalid payload
   */
  function record(owner = "music", record = null) {
    if (!record || typeof record !== "object" || Array.isArray(record)) return null;
    try {
      const ownerToken = classifyToken(owner, FIELD_MAX.owner) || "music";
      // `code` is the producer's event/stage name, preferred in that order.
      const code = classifyToken(record.event, FIELD_MAX.code)
        || classifyToken(record.stage, FIELD_MAX.code)
        || "music-floor";
      const stage = classifyToken(record.stage, FIELD_MAX.stage);
      // Identity: one field at a time, finite only, never derived from another.
      const requestId = finiteId(record.requestId);
      const attemptId = finiteId(record.attemptId);
      const gateAttemptId = finiteId(record.gateAttemptId);
      const playbackRequestId = finiteId(record.playbackRequestId);
      const playbackAttemptId = finiteId(record.playbackAttemptId);
      const runEpoch = finiteId(record.runEpoch);
      const generationRequestId = finiteId(record.generationRequestId);
      const transitionId = finiteId(record.transitionId);
      const committedFloorId = finiteId(record.committedFloorId);
      const previousAttemptId = finiteId(record.previousAttemptId);
      // `floor`/`floorId` and `elapsedMs`/`stageElapsedMs` are the same value
      // under two producer spellings, not two identities.
      const floor = finiteId(record.floor) ?? finiteId(record.floorId);
      const elapsedMs = finiteId(record.elapsedMs) ?? finiteId(record.stageElapsedMs);
      // Free text / opaque strings: classified tokens only.
      const mode = classifyToken(record.mode, FIELD_MAX.mode);
      const intent = classifyToken(record.intent, FIELD_MAX.intent);
      const reason = classifyToken(record.reason, FIELD_MAX.reason);
      const classification = classifyToken(record.classification, FIELD_MAX.classification);
      const transport = classifyToken(record.transport, FIELD_MAX.transport);
      const reservationId = classifyToken(record.reservationId, FIELD_MAX.reservationId);
      const candidateTrackId = classifyToken(record.candidateTrackId, FIELD_MAX.candidateTrackId);
      // The runtime reports its classified failure code as `code`; `code` is
      // reserved for the event/stage name above, so it is kept separately.
      const failureCode = classifyToken(record.failureCode, FIELD_MAX.failureCode)
        ?? classifyToken(record.code, FIELD_MAX.failureCode);
      const outcome = classifyToken(record.outcome, FIELD_MAX.outcome);
      const gesture = record.gesture === true;
      const started = record.started === true;
      const joined = record.joined === true;
      const accepted = record.accepted === true;

      const key = identityKey([
        ownerToken, code, stage, requestId, attemptId, gateAttemptId, playbackRequestId, playbackAttemptId,
        runEpoch, transitionId, reason, classification, failureCode, transport,
        outcome, accepted, started, joined
      ]);
      if (key === lastKey) {
        suppressedCount += 1;
        suppressedRun += 1;
        return null;
      }

      const failure = FAILURE_CODES.has(code) || (stage != null && FAILURE_CODES.has(stage));
      const failureKey = failure ? attemptKey(requestId, attemptId, code) : null;
      const firstFailure = failure && !markedFailures.has(failureKey);
      const alertable = failure || (outcome != null && TERMINAL_OUTCOMES.has(outcome));
      // Gate rows carry their logical attempt in `gateAttemptId` (attemptId is
      // reserved for Audio3), so alert suppression keys on whichever attempt
      // identity the producer actually supplied.
      const alertKey = alertable ? attemptKey(requestId, attemptId ?? gateAttemptId, code) : null;
      const shouldAlert = alertable && !alertedKeys.has(alertKey);

      totalRecorded += 1;
      const row = {
        at: wallClockStamp(),
        seq: totalRecorded,
        owner: ownerToken,
        code,
        stage,
        requestId,
        attemptId,
        gateAttemptId,
        playbackRequestId,
        playbackAttemptId,
        runEpoch,
        generationRequestId,
        transitionId,
        committedFloorId,
        previousAttemptId,
        floor,
        reservationId,
        candidateTrackId,
        mode,
        intent,
        reason,
        classification,
        transport,
        failureCode,
        outcome,
        elapsedMs,
        gesture,
        started,
        joined,
        accepted
      };
      if (firstFailure) row.firstFailure = true;
      if (suppressedRun > 0) row.suppressedSincePrevious = suppressedRun;
      Object.freeze(row);

      rows.push(row);
      trimRows();

      lastKey = key;
      suppressedRun = 0;
      if (firstFailure) {
        markFailureKey(failureKey);
        preserveFailure(failureKey, row);
      }

      if (alert && shouldAlert) {
        markAlerted(alertKey);
        try { alert(row); } catch { /* observers can never affect recording */ }
      }
      return row;
    } catch {
      // Diagnostics are advisory: a hostile getter or a broken clock must
      // never affect music playback or the caller's frame.
      return null;
    }
  }

  return Object.freeze({
    get limit() { return capacity; },
    get suppressedCount() { return suppressedCount; },
    get totalRecorded() { return totalRecorded; },
    record,
    /** Main ring, newest last (mutating the returned array is harmless). */
    snapshot() { return rows.slice(); },
    /** Preserved first failures per (requestId, attemptId, code), oldest first. */
    firstFailures() { return Array.from(preservedFailures.values()); },
    stats() {
      return Object.freeze({
        totalRecorded,
        suppressedCount,
        firstFailureCount: preservedFailures.size
      });
    }
  });
}
