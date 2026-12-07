/**
 * Review fix RC-05 / P2-02: music/floor diagnostic log (T22-01..T22-07).
 *
 * The log is the evidence collector for the exploration-start music failure
 * whose root cause is not established yet. These tests pin the four defects it
 * has to fix: per-frame duplicate rows, eviction of the first failure, one ID
 * field standing in for another, and free text (paths/URLs/tokens) surviving
 * in the log. Nothing here asserts a cause.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { createMusicFloorDiagnosticLog, MUSIC_FLOOR_DIAGNOSTIC_SCHEMA_VERSION,
  reportMusicFloorDiagnosticToConsole } from "../src/audio3/music-floor-diagnostics.js";

const FAILURE = Object.freeze({
  event: "attempt-failed",
  stage: "source",
  requestId: 41,
  attemptId: 7,
  reason: "candidate-unavailable",
  classification: "track",
  elapsedMs: 12
});

test("T22-01: 200 identical per-frame failure records append exactly one row", () => {
  const log = createMusicFloorDiagnosticLog();
  let appended = 0;
  for (let frame = 0; frame < 200; frame += 1) {
    // Only the elapsed time changes per frame; the attempt/stage/reason do not.
    if (log.record("runtime", { ...FAILURE, elapsedMs: frame })) appended += 1;
  }
  assert.equal(appended, 1);
  assert.equal(log.snapshot().length, 1, "no per-frame rows may be retained");
  assert.equal(log.suppressedCount, 199);
  assert.deepEqual(log.stats(), {
    totalRecorded: 1,
    suppressedCount: 199,
    firstFailureCount: 1
  });
});

test("T22-02: a new attemptId, reason or stage appends a new row immediately", () => {
  const log = createMusicFloorDiagnosticLog();
  const first = log.record("runtime", FAILURE);
  assert.ok(first);
  assert.equal(first.attemptId, 7);

  const nextAttempt = log.record("runtime", { ...FAILURE, attemptId: 8 });
  assert.ok(nextAttempt);
  assert.equal(nextAttempt.attemptId, 8);

  const nextReason = log.record("runtime", { ...FAILURE, attemptId: 8, reason: "media_decode" });
  assert.ok(nextReason);
  assert.equal(nextReason.reason, "media_decode");

  const nextStage = log.record("runtime", {
    ...FAILURE, attemptId: 8, reason: "media_decode", stage: "decode"
  });
  assert.ok(nextStage);
  assert.equal(nextStage.stage, "decode");

  assert.equal(log.snapshot().length, 4);
  assert.equal(log.suppressedCount, 0);
  assert.ok(!Object.hasOwn(first, "suppressedSincePrevious"));
});

test("T22-02b: a suppressed run is counted on the next distinct row", () => {
  const log = createMusicFloorDiagnosticLog();
  log.record("runtime", FAILURE);
  log.record("runtime", FAILURE);
  log.record("runtime", FAILURE);
  const next = log.record("runtime", { ...FAILURE, attemptId: 9 });
  assert.equal(next.suppressedSincePrevious, 2);
  assert.equal(log.snapshot()[1].suppressedSincePrevious, 2);
  assert.equal(log.snapshot().length, 2);
});

test("T22-03: limit 8 and 200 later records never evict the first failure", () => {
  const log = createMusicFloorDiagnosticLog({ limit: 8 });
  const first = log.record("runtime", {
    event: "start-failed", requestId: 1, attemptId: 1, floor: 1, reason: "media start failed"
  });
  assert.equal(first.firstFailure, true);
  assert.equal(first.seq, 1);

  for (let index = 0; index < 200; index += 1) {
    log.record("runtime", { stage: "loading", attemptId: 1_000 + index });
  }

  const rows = log.snapshot();
  assert.equal(rows.length, 8, "the main ring stays bounded at its limit");
  assert.equal(rows[0].seq, first.seq, "the first failure is pinned in the main ring");
  assert.equal(rows[0].firstFailure, true);
  assert.equal(rows.at(-1).attemptId, 1_199);
  assert.ok(rows.some(row => row.seq === first.seq));

  const preserved = log.firstFailures();
  assert.equal(preserved.length, 1);
  assert.equal(preserved[0].seq, first.seq);
  assert.equal(preserved[0].firstFailure, true);
  assert.equal(preserved[0].code, "start-failed");
  assert.equal(preserved[0].attemptId, 1);
  assert.equal(log.stats().firstFailureCount, 1);
});

test("T22-03b: first failures are bounded to 12 newest attempts", () => {
  const log = createMusicFloorDiagnosticLog({ limit: 4 });
  for (let attempt = 1; attempt <= 20; attempt += 1) {
    log.record("runtime", { event: "attempt-failed", requestId: 1, attemptId: attempt });
  }
  const preserved = log.firstFailures();
  assert.equal(preserved.length, 12);
  assert.equal(log.stats().firstFailureCount, 12);
  assert.equal(preserved[0].attemptId, 9);
  assert.equal(preserved.at(-1).attemptId, 20);
  assert.ok(preserved.every(row => row.firstFailure === true));
});

test("T22-03c: first failures are keyed by request, attempt and code", () => {
  const log = createMusicFloorDiagnosticLog();
  log.record("runtime", { event: "attempt-failed", requestId: 5, attemptId: 1 });
  log.record("runtime", { event: "attempt-failed", requestId: 5, attemptId: 1 });
  assert.equal(log.firstFailures().length, 1);
  log.record("runtime", { event: "start-failed", requestId: 5, attemptId: 1 });
  assert.equal(log.firstFailures().length, 2, "a different failure code is a different first cause");
  assert.deepEqual(log.firstFailures().map(row => row.code), ["attempt-failed", "start-failed"]);
});

test("T22-03d: the main ring stays bounded when it is saturated with first failures", () => {
  const log = createMusicFloorDiagnosticLog({ limit: 4 });
  for (let attempt = 1; attempt <= 20; attempt += 1) {
    log.record("runtime", { event: "attempt-failed", requestId: 1, attemptId: attempt });
  }
  const rows = log.snapshot();
  assert.equal(rows.length, 4, "first-failure pinning never grows the ring past its limit");
  assert.deepEqual(rows.map(row => row.attemptId), [17, 18, 19, 20]);
  assert.equal(log.firstFailures().length, 12);
});

test("T22-04: requestId and attemptId are never derived from one another", () => {
  const log = createMusicFloorDiagnosticLog();
  const requestOnly = log.record("runtime", { event: "attempt-failed", requestId: 12 });
  assert.equal(requestOnly.requestId, 12);
  assert.equal(requestOnly.attemptId, null);

  const attemptOnly = log.record("runtime", { event: "attempt-failed", attemptId: 34 });
  assert.equal(attemptOnly.requestId, null);
  assert.equal(attemptOnly.attemptId, 34);

  const invalid = log.record("runtime", {
    event: "attempt-failed",
    requestId: "not-a-number",
    attemptId: Number.POSITIVE_INFINITY,
    runEpoch: Number.NaN
  });
  assert.equal(invalid.requestId, null, "non-finite ids are dropped, not stringified");
  assert.equal(invalid.attemptId, null);
  assert.equal(invalid.runEpoch, null);
});

test("T22-05: private text is dropped, not flattened into a slug", () => {
  const log = createMusicFloorDiagnosticLog({ wallClock: () => "private-profile", now: () => 0 });
  const row = log.record("C:\\Users\\private-profile\\AppData", {
    event: "C:\\Users\\private-profile\\cache\\track.ogg",
    stage: "local/private-track.ogg",
    mode: "https://private.example/stream?token=abc123",
    intent: "private.folder",
    reason: "c:-users-private-profile-secret-music",
    source: "secret.source",
    trigger: "secret.trigger",
    action: "secret.action",
    outcome: "private-outcome",
    commitOutcome: "private-outcome",
    transport: "https:-private.example-stream-token-abc123",
    reservationId: "raw-stream-token-xyz",
    candidateTrackId: "track-private-name",
    failureCode: "native_io-secret",
    code: "analysis-private-file.ogg",
    expectedId: "9876543210123456",
    actualId: "opaque.stream.token",
    classification: "io"
  });
  assert.equal(row.owner, "music");
  assert.equal(row.code, "music-floor");
  assert.equal(row.classification, "io");
  assert.equal(row.at, "1970-01-01T00:00:00.000Z");
  for (const field of ["stage", "mode", "intent", "reason", "source", "trigger", "action", "outcome",
    "commitOutcome", "transport", "reservationId", "candidateTrackId", "failureCode", "expectedId", "actualId"]) {
    assert.equal(row[field], null, field);
  }
  const dump = JSON.stringify(log.capture());
  assert.doesNotMatch(dump, /private|secret|abc123|xyz|9876543210123456/);
});

test("T22-06: unknown and reserved record fields are ignored", () => {
  const log = createMusicFloorDiagnosticLog({ wallClock: () => "2026-12-06T04:00:00.000Z" });
  const row = log.record("music", {
    event: "open",
    secret: "do-not-copy",
    rawPath: "C:\\Users\\youmi\\secret.mp3",
    nested: { path: "C:\\secret" },
    message: "free text",
    released: true,
    schemaVersion: 999,
    at: "1999-01-01T00:00:00.000Z",
    seq: 999,
    owner: "evil",
    firstFailure: true,
    suppressedSincePrevious: 5
  });

  for (const key of ["secret", "rawPath", "nested", "message"]) {
    assert.equal(Object.hasOwn(row, key), false, `unknown key ${key} must not be copied`);
  }
  assert.equal(row.at, "2026-12-06T04:00:00.000Z");
  assert.equal(row.seq, 1);
  assert.equal(row.schemaVersion, MUSIC_FLOOR_DIAGNOSTIC_SCHEMA_VERSION);
  assert.equal(row.released, true);
  assert.equal(row.owner, "music");
  assert.equal(row.code, "open");
  assert.equal(Object.hasOwn(row, "firstFailure"), false);
  assert.equal(Object.hasOwn(row, "suppressedSincePrevious"), false);
});

test("T22-07: the alert observer fires once for 200 repeated failures", () => {
  const alerts = [];
  const log = createMusicFloorDiagnosticLog({ onAlert: row => alerts.push(row) });
  for (let frame = 0; frame < 200; frame += 1) log.record("runtime", FAILURE);
  assert.equal(alerts.length, 1);
  assert.equal(alerts[0].firstFailure, true);
  assert.equal(alerts[0], log.firstFailures()[0]);
});

test("T22-07b: alert exceptions never affect recording", () => {
  const log = createMusicFloorDiagnosticLog({
    onAlert: () => { throw new Error("observer failed"); }
  });
  const row = log.record("runtime", FAILURE);
  assert.ok(row);
  assert.equal(row.firstFailure, true);
  assert.equal(log.snapshot().length, 1);
});

test("T22-07c: successful rows and suppressed duplicates never alert", () => {
  const alerts = [];
  const log = createMusicFloorDiagnosticLog({ onAlert: row => alerts.push(row) });
  log.record("runtime", { stage: "media-start", attemptId: 1, started: true });
  assert.equal(alerts.length, 0);
  log.record("runtime", FAILURE);
  log.record("runtime", FAILURE);
  log.record("runtime", FAILURE);
  assert.equal(alerts.length, 1);
});

test("T22-08: rows are frozen and snapshots are defensive copies", () => {
  const log = createMusicFloorDiagnosticLog();
  const row = log.record("runtime", FAILURE);
  assert.ok(Object.isFrozen(row));
  assert.throws(() => { row.reason = "mutated"; }, TypeError);

  const snapshot = log.snapshot();
  snapshot.push({ fake: true });
  assert.equal(log.snapshot().length, 1);
  assert.equal(log.firstFailures().length, 1);
  assert.equal(log.record("runtime", FAILURE), null);
});

test("T22-09: at uses the injected wall clock and falls back to now()", () => {
  const fixed = createMusicFloorDiagnosticLog({
    wallClock: () => "2026-01-02T03:04:05.000Z",
    now: () => 0
  });
  assert.equal(fixed.record("runtime", FAILURE).at, "2026-01-02T03:04:05.000Z");

  const broken = createMusicFloorDiagnosticLog({
    wallClock: () => { throw new Error("clock unavailable"); },
    now: () => 1_700_000_000_000
  });
  assert.equal(broken.record("runtime", FAILURE).at, new Date(1_700_000_000_000).toISOString());
});

test("T22-10: the default ring keeps the newest 96 rows with monotonic seq", () => {
  const log = createMusicFloorDiagnosticLog();
  for (let index = 0; index < 150; index += 1) {
    log.record("runtime", { stage: "loading", attemptId: index + 1 });
  }
  const rows = log.snapshot();
  assert.equal(rows.length, 96);
  assert.equal(rows[0].attemptId, 55);
  assert.equal(rows[0].seq, 55);
  assert.equal(rows.at(-1).attemptId, 150);
  assert.equal(rows.at(-1).seq, 150);
  assert.equal(log.stats().totalRecorded, 150);
});

test("T22-11: dedupe only collapses consecutive identical identities", () => {
  const log = createMusicFloorDiagnosticLog();
  log.record("runtime", FAILURE);
  log.record("runtime", { ...FAILURE, attemptId: 8 });
  const repeat = log.record("runtime", FAILURE);
  assert.ok(repeat, "the same identity is appended again after a different row");
  assert.equal(log.snapshot().length, 3);
  assert.equal(log.suppressedCount, 0);
});

test("T22-12: regular cancellation and interruptions are not faults", () => {
  const alerts = [];
  const log = createMusicFloorDiagnosticLog({ onAlert: row => alerts.push(row) });
  const cancelled = log.record("gate", { event: "cancel", outcome: "CANCELLED", reason: "user-cancel" });
  assert.equal(cancelled.outcome, "cancelled");
  assert.equal(cancelled.code, "cancel");
  const elected = log.record("gate", { event: "cancelled", reason: "generation-cancelled" });
  const restored = log.record("floor", { stage: "wait-not-ready", action: "ALREADY-RESTORED" });
  const replaced = log.record("runtime", { stage: "attempt-settled", outcome: "CANCELLED", reason: "superseded" });
  const interrupted = log.record("runtime", { stage: "attempt-settled", outcome: "INTERRUPTED", reason: "WAITING_FOR_USER" });
  const aborted = log.record("runtime", { stage: "normalization-prepare-failed", reason: "normalization-aborted" });
  const late = log.record("gate", { event: "late-completion-rejected", stage: "retry" });
  for (const row of [cancelled, elected, restored, replaced, interrupted, aborted, late]) {
    assert.ok(row);
    assert.equal(row.firstFailure, undefined);
  }
  assert.equal(alerts.length, 0);
  assert.equal(log.firstFailures().length, 0);
  const failed = log.record("runtime", { stage: "attempt-settled", outcome: "FAILED" });
  assert.deepEqual(alerts, [failed]);
  assert.deepEqual(log.firstFailures(), [failed]);
});

test("T22-13: alerting is once per attempt/code while reason changes are still recorded", () => {
  const alerts = [];
  const log = createMusicFloorDiagnosticLog({ onAlert: row => alerts.push(row) });
  log.record("runtime", FAILURE);
  const changedReason = log.record("runtime", { ...FAILURE, reason: "native_permission" });
  assert.ok(changedReason, "a reason change is a new row");
  assert.equal(alerts.length, 1, "the same attempt/stage alerts only once");
  const nextAttempt = log.record("runtime", { ...FAILURE, attemptId: 8 });
  assert.ok(nextAttempt);
  assert.equal(alerts.length, 2, "a new attempt is alertable");
});

test("independent floor coordinates, request ownership and mismatch counters are never inferred", () => {
  const log = createMusicFloorDiagnosticLog();
  const row = log.record("runtime", {
    stage: "post-play-owner-rejected", reason: "committed-floor-id-mismatch",
    floor: 3, floorId: 40, committedFloorId: 70, outerFloor: 12, innerFloor: 4,
    expectedId: 70, actualId: 71, lifecycleEpoch: 2,
    requestId: 5, attemptId: 6, gateAttemptId: 7, playbackRequestId: 8, playbackAttemptId: 9,
    stageElapsedMs: 7.125, elapsedMs: 8.5
  });
  for (const [key, expected] of Object.entries({ floor: 3, floorId: 40, committedFloorId: 70,
    outerFloor: 12, innerFloor: 4, expectedId: 70, actualId: 71, lifecycleEpoch: 2,
    requestId: 5, attemptId: 6, gateAttemptId: 7, playbackRequestId: 8, playbackAttemptId: 9,
    stageElapsedMs: 7.125, elapsedMs: 8.5, reason: "committed-floor-id-mismatch" })) {
    assert.equal(row[key], expected, key);
  }
  const partial = log.record("runtime", { ...row, floor: null, innerFloor: null, actualId: "71", stageElapsedMs: null });
  assert.equal(partial.floor, null);
  assert.equal(partial.innerFloor, null);
  assert.equal(partial.actualId, null);
  const sparse = log.record("gate", { stage: "started", outerFloor: 12, committedFloorId: 70 });
  for (const field of ["floor", "floorId", "innerFloor", "requestId", "expectedId", "stageElapsedMs", "elapsedMs", "gesture"]) {
    assert.equal(sparse[field], null, field);
  }
  for (const changed of [{ generationRequestId: 23 }, { outerFloor: 13 }, { innerFloor: 6 }, { committedFloorId: 71 }]) {
    assert.ok(log.record("gate", { stage: "started", outerFloor: 12, committedFloorId: 70, ...changed }));
  }
});

test("only Audio3's documented opaque identity formats survive", () => {
  const log = createMusicFloorDiagnosticLog();
  const input = {
    stage: "source-prefetch-ready", reservationId: "4:19:3", candidateTrackId: "track-0123456789abcdef",
    transport: "asset-protocol", prefetchState: "ready", deadlineMs: 377.5,
    elapsedMs: 5.125, reason: "NATIVE_NOT_FOUND"
  };
  const row = log.record("runtime", input);
  assert.equal(row.reservationId, input.reservationId);
  assert.equal(row.candidateTrackId, input.candidateTrackId);
  assert.equal(row.transport, "asset-protocol");
  assert.equal(row.prefetchState, "ready");
  assert.equal(row.deadlineMs, 377.5);
  assert.equal(row.elapsedMs, 5.125);
  assert.equal(row.reason, "native_not_found");
  const unsafe = log.record("runtime", { ...input, reservationId: "4:19:3\n", candidateTrackId: "track-0123456789abcdef\n" });
  assert.equal(unsafe.reservationId, null);
  assert.equal(unsafe.candidateTrackId, null);
  const unsafeCounter = log.record("runtime", { ...input, reservationId: "4:19:9999999999999999", floorId: "0x3", runEpoch: 1.5 });
  assert.equal(unsafeCounter.reservationId, null);
  assert.equal(unsafeCounter.floorId, null);
  assert.equal(unsafeCounter.runEpoch, null);
});

test("first failure and warning dedupe are scoped across owners, runs, gate and playback attempts", () => {
  const alerts = [];
  const log = createMusicFloorDiagnosticLog({ onAlert: row => alerts.push(row) });
  const base = { event: "failed", runEpoch: 3, transitionId: 8, generationRequestId: 1, gateAttemptId: 1,
    playbackRequestId: 12, playbackAttemptId: 3, reason: "music-start-failed" };
  const first = log.record("gate", base);
  const second = log.record("gate", { ...base, reason: "foreign-attempt" });
  assert.equal(second.firstFailure, undefined);
  assert.equal(second.reason, "foreign-attempt");
  const others = [
    log.record("host", base),
    log.record("gate", { ...base, runEpoch: 4 }),
    log.record("gate", { ...base, transitionId: 9 }),
    log.record("gate", { ...base, generationRequestId: 2 }),
    log.record("gate", { ...base, gateAttemptId: 2 }),
    log.record("gate", { ...base, playbackRequestId: 13 }),
    log.record("gate", { ...base, playbackAttemptId: 4 })
  ];
  assert.ok([first, ...others].every(row => row.firstFailure === true));
  assert.deepEqual(alerts, [first, ...others]);
  assert.deepEqual(log.firstFailures(), alerts);
});

test("Console reports one line per selected row and only one warning for a scoped fault", () => {
  const log = createMusicFloorDiagnosticLog();
  const lines = [];
  const target = { warn: (_, row) => lines.push(["warn", row.code]), info: (_, row) => lines.push(["info", row.code]) };
  const report = (owner, input) => reportMusicFloorDiagnosticToConsole(log.record(owner, input), target);
  report("runtime", { stage: "attempt-start", attemptId: 1 });
  report("runtime", { stage: "attempt-failed", attemptId: 1, reason: "native_not_found" });
  report("runtime", { stage: "attempt-failed", attemptId: 1, reason: "media_decode" });
  report("runtime", { stage: "attempt-failed", attemptId: 1, reason: "media_decode", elapsedMs: 8 });
  report("gate", { event: "cancelled", reason: "user-cancel" });
  report("gate", { event: "inspect" });
  report("runtime", { stage: "attempt-abandoned", attemptId: 2, classification: "owner-lost", reason: "scope-mismatch",
    outcome: "CANCELLED" });
  assert.deepEqual(lines, [["info", "attempt-start"], ["warn", "attempt-failed"], ["info", "cancelled"],
    ["warn", "attempt-abandoned"]]);
  assert.doesNotThrow(() => reportMusicFloorDiagnosticToConsole(log.firstFailures()[0], { warn() { throw Error(); } }));
});

test("versioned capture is bounded, read-only, preserves the first fault and contains no raw state", () => {
  const buildId = "0123456789abcdef".repeat(4);
  const log = createMusicFloorDiagnosticLog({ buildId });
  const first = log.record("runtime", { ...FAILURE, reason: "absolute C:\\private\\file.mp3", floorKey: "private-floor-key" });
  for (let i = 0; i < 150; i++) log.record("gate", { event: "inspect", gateAttemptId: i, floorKey: "private-floor-key" });
  const capture = log.capture();
  assert.equal(capture.schemaVersion, 2);
  assert.equal(capture.buildId, buildId);
  assert.equal(createMusicFloorDiagnosticLog({ buildId: "private-url" }).capture().buildId, null);
  assert.equal(capture.rows.length, 24);
  assert.deepEqual(capture.firstFailures, [first]);
  assert.deepEqual(capture.stats, log.stats());
  assert.ok(capture.rows.every(row => row.schemaVersion === MUSIC_FLOOR_DIAGNOSTIC_SCHEMA_VERSION));
  assert.equal(capture.rows.at(-1).gateAttemptId, 149);
  assert.equal(capture.rows[0].gateAttemptId, 126);
  assert.ok(Object.isFrozen(capture));
  assert.ok(Object.isFrozen(capture.stats));
  assert.ok(Object.isFrozen(capture.firstFailures));
  assert.throws(() => capture.rows.pop(), TypeError);
  assert.doesNotMatch(JSON.stringify(capture), /private/);
});
