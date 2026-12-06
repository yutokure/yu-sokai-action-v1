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

import { createMusicFloorDiagnosticLog } from "../src/audio3/music-floor-diagnostics.js";

const TOKEN = /^[a-z0-9._:-]+$/;

const FAILURE = Object.freeze({
  event: "attempt-failed",
  stage: "source",
  requestId: 41,
  attemptId: 7,
  reason: "source unavailable",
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

  const nextReason = log.record("runtime", { ...FAILURE, attemptId: 8, reason: "decode error" });
  assert.ok(nextReason);
  assert.equal(nextReason.reason, "decode-error");

  const nextStage = log.record("runtime", {
    ...FAILURE, attemptId: 8, reason: "decode error", stage: "decode"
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

test("T22-05: paths, URLs and token-like text become classified tokens only", () => {
  const log = createMusicFloorDiagnosticLog();
  const rawPath = "C:\\Users\\youmi\\OneDrive\\secret track.mp3";
  const row = log.record("C:\\Users\\youmi\\AppData", {
    event: "C:\\Users\\youmi\\AppData\\cache\\track.ogg",
    mode: "https://example.com/stream?token=abc123",
    reason: `failed to open ${rawPath}`,
    reservationId: "C:\\Users\\youmi\\nav\\reservation 12",
    classification: "io"
  });

  assert.equal(row.owner, "c:-users-youmi-appdata");
  assert.equal(row.code, "c:-users-youmi-appdata-cache-track.ogg");
  assert.equal(row.mode, "https:-example.com-stream-token-abc123");
  assert.equal(row.reservationId, "c:-users-youmi-nav-reservation-12");
  assert.match(row.reason, TOKEN);
  assert.match(row.mode, TOKEN);
  assert.match(row.reservationId, TOKEN);
  assert.equal(row.classification, "io");

  const dump = JSON.stringify(log.snapshot());
  assert.equal(dump.includes("\\"), false, "no backslash may survive classification");
  assert.equal(dump.includes("C:\\Users\\youmi"), false, "the absolute path must be absent");
  assert.equal(dump.includes("https://"), false, "no URL syntax may survive");
  assert.equal(dump.includes("?token="), false, "no query-token syntax may survive");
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
    at: "1999-01-01T00:00:00.000Z",
    seq: 999,
    owner: "evil",
    firstFailure: true,
    suppressedSincePrevious: 5
  });

  for (const key of ["secret", "rawPath", "nested", "message", "released"]) {
    assert.equal(Object.hasOwn(row, key), false, `unknown key ${key} must not be copied`);
  }
  assert.equal(row.at, "2026-12-06T04:00:00.000Z");
  assert.equal(row.seq, 1);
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

test("T22-12: outcomes are classified and terminal outcomes alert", () => {
  const alerts = [];
  const log = createMusicFloorDiagnosticLog({ onAlert: row => alerts.push(row) });
  const cancelled = log.record("gate", { event: "cancel", outcome: "CANCELLED", reason: "user-cancel" });
  assert.equal(cancelled.outcome, "cancelled");
  assert.equal(cancelled.code, "cancel");
  assert.equal(alerts.length, 1, "a terminal outcome is alertable");
});

test("T22-13: alerting is once per attempt/code while reason changes are still recorded", () => {
  const alerts = [];
  const log = createMusicFloorDiagnosticLog({ onAlert: row => alerts.push(row) });
  log.record("runtime", FAILURE);
  const changedReason = log.record("runtime", { ...FAILURE, reason: "permission denied" });
  assert.ok(changedReason, "a reason change is a new row");
  assert.equal(alerts.length, 1, "the same attempt/stage alerts only once");
  const nextAttempt = log.record("runtime", { ...FAILURE, attemptId: 8 });
  assert.ok(nextAttempt);
  assert.equal(alerts.length, 2, "a new attempt is alertable");
});
