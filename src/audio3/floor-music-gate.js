/**
 * Common exploration-start music contract (Track A / A4).
 *
 * Every exploration start (normal departure, Mugen Jigen, MME exploration,
 * Challenge standard/mixed, next floor, same-floor regeneration) has to pass
 * the same handshake:
 *
 *   1. the host owns a floor transition / committed floor in Audio3,
 *   2. one playback attempt is started for that owner,
 *   3. the host waits until the audio receipt says ready (or the user
 *      explicitly continues with the game BGM),
 *   4. only then does the host begin exploration.
 *
 * This module owns steps 2-3 plus the explicit retry contract. It never
 * enumerates mode-specific world generation, saving, rewards or runtime
 * slots: the caller keeps those. It also never imports the host, so the same
 * object is exercised by the deterministic Node host scenarios.
 *
 * Explicit retry vs automatic recovery
 * ------------------------------------
 * - `retry()` is the user action. It always produces an observable result
 *   (`started`/`joined`/`refused`), increments the gate attempt id when a new
 *   physical attempt is started, coalesces duplicate taps to the same retry
 *   task (not to the old playback request), and refuses with a reason when
 *   the runtime cannot release or reuse an owner.
 * - `autoRecover()` is the visibility/online/resume path. It may only
 *   continue an attempt that already exists; it never starts a new explicit
 *   attempt for a wait that is still starting or has terminally failed. It
 *   asks the adapter for a wait-specific recovery result and never converts an
 *   arbitrary object (for example `{ outcome: "CANCELLED" }`) into success.
 *
 * One completion result
 * ---------------------
 * `settle()` creates exactly one frozen result object. The same object is
 * passed to the optional `onFinish` observer and resolved by `wait()`. The
 * view is only a UI snapshot and never carries the completion verdict.
 *
 * Attempt identity / late completion
 * ----------------------------------
 * `attemptId` is monotonic per session. Every result carries the attempt id
 * and the run/transition/request identity captured when it started, and any
 * asynchronous completion that resolves after `cancel()`, after a newer
 * attempt, or after the host owner changed is rejected instead of being
 * folded into the current wait. Migration from an expired request to a new
 * one is delegated to Audio3 (`retryFloorPlayback`), which fences the old
 * pending attempt before a new request id is allocated.
 *
 * The module never logs a path or file content. Diagnostics carry only
 * opaque ids, counters, mode/intent labels and classified reasons.
 */

export const FLOOR_MUSIC_DECISION_DELAY_MS = 3000;

export const FLOOR_MUSIC_GATE_PHASES = Object.freeze({
  IDLE: "idle",
  STARTING: "starting",
  WAITING: "waiting",
  READY: "ready",
  BYPASSED: "bypassed",
  CANCELLED: "cancelled",
  FAILED: "failed"
});

export const FLOOR_MUSIC_RETRY_REASONS = Object.freeze([
  "not-started",
  "wait-finished",
  "cancelled",
  "stale-floor-owner",
  "host-not-playable",
  "floor-bypass",
  "music-off",
  "user-stopped",
  "user-paused",
  "gesture-required",
  "release-pending",
  "foreign-attempt",
  "attempt-in-flight",
  "attempt-expired",
  "candidate-revision-changed",
  "selection-invalidated",
  "library-unavailable",
  "not-retryable",
  "start-refused"
]);

const RETRYABLE_REFUSALS = new Set([
  "release-pending", "attempt-expired", "candidate-revision-changed", "selection-invalidated", "start-refused",
  "gesture-required", "foreign-attempt"
]);

function finiteNumber(value, fallback = null) {
  // `Number(null)` is 0 and `Number("")` is 0. A missing optional id must not
  // become a real id (or overwrite a previously observed one), so absent
  // values fall back before coercion.
  if (value == null || value === "") return fallback;
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function sanitizeDetail(detail = {}) {
  const clean = {};
  for (const [key, value] of Object.entries(detail)) {
    if (value == null) continue;
    if (typeof value === "number" && Number.isFinite(value)) clean[key] = value;
    else if (typeof value === "boolean") clean[key] = value;
    else if (typeof value === "string") clean[key] = value.slice(0, 120);
  }
  return clean;
}

export function createFloorMusicGate({
  adapter,
  decisionDelayMs = FLOOR_MUSIC_DECISION_DELAY_MS,
  now = () => globalThis.performance?.now?.() ?? Date.now(),
  onDiagnostic = null
} = {}) {
  if (!adapter) throw new TypeError("Floor music gate requires a music host adapter");
  const decisions = Math.max(0, Number(decisionDelayMs) || 0);
  const sessions = new Set();

  function open(request = {}) {
    if (!request || typeof request !== "object") throw new TypeError("Floor music gate open() requires a request");
    const startPlayback = request.startPlayback;
    if (typeof startPlayback !== "function") throw new TypeError("Floor music gate request requires startPlayback()");
    const isCancelled = typeof request.isCancelled === "function" ? request.isCancelled : () => false;
    const onUpdate = typeof request.onUpdate === "function" ? request.onUpdate : null;
    const onFinish = typeof request.onFinish === "function" ? request.onFinish : null;
    const finishHost = request.finishHost !== false;
    const retryable = request.retryable !== false;
    const mode = String(request.mode || "normal");
    let attemptId = 0;
    let playbackRequestId = finiteNumber(request.owner?.playbackRequestId, null);
    let playbackAttemptId = finiteNumber(request.owner?.playbackAttemptId, null);
    let phase = FLOOR_MUSIC_GATE_PHASES.IDLE;
    let owner = request.owner || null;
    let startedAt = finiteNumber(now(), 0);
    let attemptStartedAt = startedAt;
    let readiness = null;
    let lastOutcome = null;
    let lastReason = null;
    let blockedReason = null;
    let retryTask = null;
    let retryCount = 0;
    let retryJoins = 0;
    let retryRefusals = 0;
    let bypassRequested = false;
    let bypassFinal = false;
    let startCount = 0;
    let commitPending = false;
    let finished = false;
    let disposed = false;
    let failure = null;
    let lastFailureReport = null;
    let lastObservedRequestId = null;
    let resolveWait = null;
    const waitPromise = new Promise(resolve => { resolveWait = resolve; });

    const report = (event, detail = {}) => {
      if (typeof onDiagnostic !== "function") return;
      try {
        // Keep the host request, world-generation request, gate attempt,
        // and Audio3 playback identities separate.
        const { attemptId: detailGateAttemptId, ...rest } = detail;
        const enriched = {
          ...rest,
          requestId: rest.requestId ?? request.requestId ?? null,
          runEpoch: rest.runEpoch ?? owner?.runEpoch ?? request.runEpoch ?? readiness?.runEpoch ?? null,
          transitionId: rest.transitionId ?? owner?.transitionId ?? request.transitionId ?? readiness?.transitionId ?? null,
          generationRequestId: rest.generationRequestId ?? owner?.generationRequestId ?? request.generationRequestId
            ?? readiness?.generationRequestId ?? null,
          committedFloorId: rest.committedFloorId ?? owner?.committedFloorId ?? request.committedFloorId
            ?? readiness?.committedFloorId ?? null,
          reservationId: rest.reservationId ?? owner?.reservationId ?? request.reservationId ?? readiness?.reservationId ?? null,
          floor: rest.floor ?? request.floor ?? null,
          outerFloor: rest.outerFloor ?? request.outerFloor ?? null,
          innerFloor: rest.innerFloor ?? request.innerFloor ?? null,
          // Keep the gate's logical attempt distinct from both Audio3 ids.
          gateAttemptId: detailGateAttemptId ?? attemptId,
          playbackRequestId: rest.playbackRequestId ?? playbackRequestId,
          playbackAttemptId: rest.playbackAttemptId ?? playbackAttemptId
        };
        onDiagnostic(Object.freeze({ event: String(event), at: finiteNumber(now(), 0), ...sanitizeDetail(enriched) }));
      } catch { /* diagnostics can never affect playback */ }
    };

    const elapsed = () => Math.max(0, finiteNumber(now(), 0) - startedAt);
    const attemptElapsed = () => Math.max(0, finiteNumber(now(), 0) - attemptStartedAt);

    function currentView() {
      const decisionNeeded = !finished && (phase === FLOOR_MUSIC_GATE_PHASES.FAILED
        || Boolean(blockedReason)
        || ["gesture-required", "WAITING_FOR_USER"].includes(readiness?.reason)
        || attemptElapsed() >= decisions);
      return Object.freeze({
        mode,
        intent: request.intent ?? null,
        phase,
        runEpoch: request.runEpoch ?? null,
        transitionId: request.transitionId ?? null,
        generationRequestId: request.generationRequestId ?? null,
        floorKey: request.floorKey == null ? null : String(request.floorKey),
        floor: finiteNumber(request.floor, null),
        attemptId,
        playbackRequestId,
        playbackAttemptId,
        attemptDeadlineAt: finiteNumber(readiness?.deadlineAt, null),
        attemptDeadlineRemainingMs: finiteNumber(readiness?.deadlineRemainingMs, null),
        attemptElapsedMs: attemptElapsed(),
        elapsedMs: elapsed(),
        decisionDelayMs: decisions,
        decisionNeeded,
        readiness,
        failure,
        owner,
        started: startCount > 0,
        cancelled: phase === FLOOR_MUSIC_GATE_PHASES.CANCELLED,
        finished,
        bypass: Object.freeze({
          requested: bypassRequested,
          finalized: bypassFinal
        }),
        retry: Object.freeze({
          available: retryable && !finished && phase !== FLOOR_MUSIC_GATE_PHASES.CANCELLED,
          retryable,
          count: retryCount,
          joins: retryJoins,
          refusals: retryRefusals,
          inFlight: Boolean(retryTask),
          blockedReason,
          reason: blockedReason,
          retryableReason: blockedReason == null ? null : RETRYABLE_REFUSALS.has(blockedReason)
        }),
        lastOutcome,
        lastReason
      });
    }

    function publish(meta = {}) {
      const view = currentView();
      try { onUpdate?.(view, meta); } catch { /* observers cannot affect the wait */ }
      return view;
    }

    function settle(ready, outcome, reason = null) {
      if (finished) return false;
      finished = true;
      lastOutcome = outcome;
      lastReason = reason;
      const view = publish({ event: "finish", ready, outcome, reason });
      // The completion result is the single authoritative notification. The
      // optional observer receives this exact object (not a view projection)
      // and wait() resolves with the same object.
      const result = Object.freeze({
        ready: Boolean(ready),
        outcome: outcome == null ? null : String(outcome),
        reason: reason == null ? null : String(reason),
        attemptId,
        playbackRequestId,
        playbackAttemptId,
        attemptDeadlineAt: finiteNumber(readiness?.deadlineAt, null),
        attemptDeadlineRemainingMs: finiteNumber(readiness?.deadlineRemainingMs, null),
        runEpoch: owner?.runEpoch ?? request.runEpoch ?? null,
        transitionId: owner?.transitionId ?? request.transitionId ?? null,
        generationRequestId: owner?.generationRequestId ?? request.generationRequestId ?? null,
        committedFloorId: readiness?.committedFloorId ?? request.committedFloorId ?? null,
        floorKey: readiness?.floorKey ?? request.floorKey ?? null,
        view
      });
      try { onFinish?.(result); } catch { /* observers cannot affect the wait */ }
      resolveWait(result);
      return true;
    }

    function rejectLate(what) {
      report("late-completion-rejected", { mode, attemptId, stage: what });
    }

    function ownerIsCurrent() {
      return !finished && !disposed && !isCancelled();
    }

    function startAttempt({ bypass = false } = {}) {
      if (startCount > 0) return owner;
      let playback;
      try {
        playback = startPlayback(bypass);
      } catch (error) {
        failure = String(error?.message || error);
        phase = FLOOR_MUSIC_GATE_PHASES.FAILED;
        blockedReason = "start-refused";
        report("start-failed", { mode, attemptId, floor: request.floor ?? null });
        publish({ event: "start-failed" });
        return null;
      }
      startCount += 1;
      owner = playback?.owner || null;
      attemptId += 1;
      lastFailureReport = null;
      attemptStartedAt = finiteNumber(now(), 0);
      phase = FLOOR_MUSIC_GATE_PHASES.STARTING;
      if (playback && typeof playback.commit?.then === "function") {
        commitPending = true;
        playback.commit.then(() => {
          if (finished || disposed) {
            rejectLate("commit");
            return;
          }
          commitPending = false;
          // The formal playback attempt starts when the Floor transition
          // commits, not when this gate was opened. The 3-second decision
          // window therefore also starts here.
          attemptStartedAt = finiteNumber(now(), 0);
          inspect();
        }, error => {
          commitPending = false;
          if (!ownerIsCurrent()) {
            rejectLate("commit");
            return;
          }
          failure = String(error?.message || error);
          blockedReason = "start-refused";
          report("commit-rejected", { mode, attemptId, floor: request.floor ?? null });
          inspect();
        });
      }
      report("started", {
        mode, intent: request.intent ?? null, attemptId,
        runEpoch: request.runEpoch ?? null, transitionId: request.transitionId ?? null,
        generationRequestId: request.generationRequestId ?? null, floor: request.floor ?? null,
        bypass
      });
      return owner;
    }

    /**
     * Authoritative host identity for an explicit bypass.
     *
     * Only the identity captured by this wait may authorize its bypass. A
     * newer committed floor must never be bypassed by an older wait: a
     * `CANCELLED` / `stale-floor-owner` receipt, or a receipt whose
     * runEpoch/transition/generation/committed-floor identity does not match
     * this wait, is rejected instead of being adopted as the current owner.
     * The last polled readiness is one frame old, so the live receipt is
     * re-read; it is used only when it still belongs to this wait.
     */
    function currentBypassIdentity() {
      const expected = Object.freeze({
        runEpoch: owner?.runEpoch ?? request.runEpoch ?? null,
        transitionId: owner?.transitionId ?? request.transitionId ?? null,
        generationRequestId: owner?.generationRequestId ?? request.generationRequestId ?? null,
        committedFloorId: owner?.committedFloorId ?? request.committedFloorId ?? null,
        reservationId: owner?.reservationId ?? request.reservationId ?? null,
        floorKey: request.floorKey == null ? null : String(request.floorKey),
        floor: finiteNumber(request.floor, null)
      });
      let live = null;
      if (owner && typeof adapter.floorPlaybackReadiness === "function") {
        try { live = adapter.floorPlaybackReadiness(owner); } catch { live = null; }
      }
      const liveUsable = Boolean(live
        && live.outcome !== "CANCELLED"
        && live.reason !== "stale-floor-owner");
      const owns = typeof adapter.ownsFloorPlayback === "function"
        ? adapter.ownsFloorPlayback(owner) === true
        : liveUsable;
      const mismatches = [];
      if (!liveUsable) mismatches.push("readiness-unavailable");
      if (!owns) mismatches.push("owner-mismatch");
      const differs = (left, right) => left != null && right != null && String(left) !== String(right);
      if (liveUsable) {
        if (differs(live.runEpoch, expected.runEpoch)) mismatches.push("run-epoch");
        if (differs(live.transitionId, expected.transitionId)) mismatches.push("transition");
        if (differs(live.generationRequestId, expected.generationRequestId)) mismatches.push("generation-request");
        if (differs(live.committedFloorId, expected.committedFloorId)) mismatches.push("committed-floor");
        if (differs(live.reservationId, expected.reservationId)) mismatches.push("reservation");
        if (differs(live.floorKey, expected.floorKey)) mismatches.push("floor-key");
        if (differs(live.floor, expected.floor)) mismatches.push("floor");
      }
      return Object.freeze({
        valid: mismatches.length === 0,
        reason: mismatches[0] ?? null,
        mismatches: Object.freeze(mismatches),
        live: liveUsable ? live : null,
        runEpoch: expected.runEpoch,
        transitionId: expected.transitionId,
        generationRequestId: expected.generationRequestId,
        committedFloorId: liveUsable ? live.committedFloorId ?? expected.committedFloorId : expected.committedFloorId,
        reservationId: liveUsable ? live.reservationId ?? expected.reservationId : expected.reservationId
      });
    }

    function commitBypass() {
      if (bypassFinal) return true;
      if (!owner) {
        bypassRequested = true;
        startAttempt({ bypass: true });
        return Boolean(owner);
      }
      const identity = currentBypassIdentity();
      if (!identity.valid) {
        bypassRequested = false;
        report("bypass-rejected", {
          mode, attemptId, runEpoch: identity.runEpoch,
          transitionId: identity.transitionId, reason: identity.reason
        });
        // A stale wait is over. It must not turn its failure into a bypass of
        // whichever floor owns the host now.
        blockedReason = "stale-floor-owner";
        phase = FLOOR_MUSIC_GATE_PHASES.CANCELLED;
        settle(false, "CANCELLED", "stale-floor-owner");
        return false;
      }
      // Keep the published readiness aligned with the identity that actually
      // owns the host at this moment.
      if (identity.live) readiness = identity.live;
      let accepted = true;
      if (typeof adapter.continueWithGameBgm === "function") {
        // Only known keys are passed: an explicit null committedFloorId would
        // override the adapter's own default and reject a valid bypass.
        const args = {};
        if (identity.runEpoch != null) args.runEpoch = identity.runEpoch;
        if (identity.transitionId != null) args.transitionId = identity.transitionId;
        if (identity.committedFloorId != null) args.committedFloorId = identity.committedFloorId;
        const result = adapter.continueWithGameBgm(args);
        accepted = result?.accepted === true;
        if (!accepted) {
          report("bypass-refused-by-host", {
            mode, attemptId, runEpoch: identity.runEpoch,
            transitionId: identity.transitionId, reason: result?.reason ?? null
          });
        }
      }
      if (!accepted) {
        // The floor owner changed between the validation and the action. Do
        // not silently publish a bypass for a floor this wait no longer owns.
        bypassRequested = false;
        blockedReason = "stale-floor-owner";
        report("bypass-rejected", {
          mode, attemptId, runEpoch: identity.runEpoch,
          transitionId: identity.transitionId, reason: "host-refused"
        });
        phase = FLOOR_MUSIC_GATE_PHASES.CANCELLED;
        settle(false, "CANCELLED", "stale-floor-owner");
        return false;
      }
      bypassRequested = true;
      bypassFinal = true;
      phase = FLOOR_MUSIC_GATE_PHASES.BYPASSED;
      report("bypassed", {
        mode, attemptId, runEpoch: identity.runEpoch,
        transitionId: identity.transitionId,
        committedFloorId: identity.committedFloorId,
        floor: finiteNumber(request.floor, null),
        accepted
      });
      inspect();
      return accepted;
    }

    function finishReady(outcome) {
      if (outcome === "BYPASSED" || bypassFinal) {
        phase = FLOOR_MUSIC_GATE_PHASES.BYPASSED;
        return settle(true, "BYPASSED", "floor-bypass");
      }
      phase = FLOOR_MUSIC_GATE_PHASES.READY;
      return settle(true, outcome || "COMMITTED", null);
    }

    function inspect() {
      if (finished || disposed) return currentView();
      if (isCancelled()) {
        phase = FLOOR_MUSIC_GATE_PHASES.CANCELLED;
        settle(false, "CANCELLED", "request-cancelled");
        return currentView();
      }
      if (bypassRequested && !bypassFinal) {
        commitBypass();
        return currentView();
      }
      if (!owner) {
        const startState = typeof request.canStart === "function" ? request.canStart() : { status: "ready" };
        if (bypassRequested) startAttempt({ bypass: true });
        else if (startState?.status === "failed") {
          phase = FLOOR_MUSIC_GATE_PHASES.FAILED;
          failure = startState.error == null ? null : String(startState.error);
          blockedReason = "library-unavailable";
          readiness = Object.freeze({ ready: false, outcome: "FAILED", reason: "library-failed" });
          return publish({ event: "startup-failed" });
        } else if (startState?.status !== "ready") {
          phase = FLOOR_MUSIC_GATE_PHASES.WAITING;
          readiness = Object.freeze({ ready: false, outcome: "WAITING", reason: "library-loading" });
          return publish({ event: "startup-pending" });
        } else startAttempt({ bypass: bypassRequested });
        if (!owner) return publish({ event: "inspect" });
      }
      if (!ownerIsCurrent()) {
        rejectLate("owner");
        return currentView();
      }
      let receipt = null;
      try {
        receipt = adapter.floorPlaybackReadiness(owner);
      } catch (error) {
        failure = String(error?.message || error);
        phase = FLOOR_MUSIC_GATE_PHASES.FAILED;
        blockedReason = "host-not-playable";
        return publish({ event: "inspect-error" });
      }
      if (!ownerIsCurrent()) {
        rejectLate("readiness");
        return currentView();
      }
      readiness = receipt;
      const observedRequestId = finiteNumber(receipt?.requestId, null);
      if (observedRequestId != null) {
        if (observedRequestId !== playbackRequestId) playbackAttemptId = null;
        playbackRequestId = observedRequestId;
        playbackAttemptId = finiteNumber(receipt?.attemptId, playbackAttemptId);
      }
      if (playbackRequestId != null && playbackRequestId !== lastObservedRequestId) {
        lastObservedRequestId = playbackRequestId;
        // Exactly one row per new playback attempt. The deadline belongs to
        // Audio3 and starts only after the Floor transition commits.
        report("playback-attempt-observed", {
          mode,
          attemptId,
          playbackAttemptId: receipt?.attemptId ?? null,
          deadlineAt: finiteNumber(receipt?.deadlineAt, null),
          deadlineRemainingMs: finiteNumber(receipt?.deadlineRemainingMs, null),
          floor: request.floor ?? null
        });
      }
      if (receipt?.ready) {
        const completed = finishHost ? adapter.finishFloorPlayback(owner) : true;
        if (completed) {
          if (bypassRequested || receipt.outcome === "BYPASSED") bypassFinal = true;
          finishReady(receipt.outcome);
          return currentView();
        }
        // The receipt changed between readiness and publication (a newer
        // owner, selection or stop). Re-read instead of starting exploration.
        receipt = adapter.floorPlaybackReadiness(owner);
        readiness = receipt;
        if (receipt?.ready && (finishHost ? adapter.finishFloorPlayback(owner) : true)) {
          finishReady(receipt.outcome);
          return currentView();
        }
      }
      if (receipt?.outcome === "FAILED") {
        // The floor commit may still be publishing its attempt. Only a
        // settled commit may classify the wait as failed.
        if (commitPending) {
          phase = FLOOR_MUSIC_GATE_PHASES.STARTING;
          return publish({ event: "inspect" });
        }
        phase = FLOOR_MUSIC_GATE_PHASES.FAILED;
        if (!blockedReason) blockedReason = String(receipt.reason || "music-start-failed");
        // Inspect is polled every frame while the decision UI is open. Report
        // only the first observation of this attempt/reason; the collector
        // also de-duplicates, but the gate should not build a row per frame.
        const failureReportKey = `${attemptId}:${String(receipt.reason || "music-start-failed")}`;
        if (failureReportKey !== lastFailureReport) {
          lastFailureReport = failureReportKey;
          report("failed", {
            mode, attemptId, floor: request.floor ?? null,
            reason: String(receipt.reason || "music-start-failed")
          });
        }
      } else if (receipt?.outcome === "CANCELLED" && receipt?.reason === "stale-floor-owner") {
        if (commitPending) {
          phase = FLOOR_MUSIC_GATE_PHASES.STARTING;
          return publish({ event: "inspect" });
        }
        // Only the adapter's live floor receipt proves loss of host ownership.
        // A runtime refusing one retry alone does not cancel the floor/world.
        phase = FLOOR_MUSIC_GATE_PHASES.CANCELLED;
        blockedReason = "stale-floor-owner";
        report("cancelled", { mode, attemptId, floor: request.floor ?? null, reason: blockedReason, hadOwner: true });
        settle(false, "CANCELLED", blockedReason);
        return currentView();
      } else {
        phase = FLOOR_MUSIC_GATE_PHASES.WAITING;
      }
      return publish({ event: "inspect" });
    }

    function refusal(reason, extra = {}) {
      const refusedReason = String(reason || "start-refused");
      // A late retry that arrives after this wait settled must not rewrite the
      // completed wait's UI or counters.
      if (finished || disposed) {
        return Object.freeze({
          accepted: false, outcome: "REFUSED", reason: refusedReason,
          attemptId, playbackRequestId, joined: false, view: currentView()
        });
      }
      retryRefusals += 1;
      blockedReason = refusedReason;
      report("retry-refused", {
        mode, attemptId, floor: request.floor ?? null, reason: blockedReason, ...extra
      });
      publish({ event: "retry-refused" });
      return Object.freeze({
        accepted: false, outcome: "REFUSED", reason: blockedReason,
        attemptId, playbackRequestId, joined: false, view: currentView()
      });
    }

    async function performRetry({ gesture = true, unlock = null } = {}) {
      if (finished || disposed) return refusal("wait-finished");
      if (!retryable) return refusal("not-retryable");
      if (isCancelled()) return refusal("cancelled");
      if (!owner) {
        if (typeof request.retryStartup === "function") {
          attemptId += 1;
          let started = false;
          try { started = Boolean(await request.retryStartup()); } catch { started = false; }
          if (!ownerIsCurrent()) return refusal("cancelled");
          blockedReason = started ? null : "library-unavailable";
          report("startup-retried", { mode, attemptId, started });
          inspect();
          return Object.freeze({
            accepted: started, outcome: started ? "STARTED" : "REFUSED",
            reason: started ? null : "library-unavailable",
            attemptId, playbackRequestId, joined: false, view: currentView()
          });
        }
        return refusal("not-started");
      }
      let result;
      try {
        result = await adapter.retryFloorPlayback({
          owner,
          floor: request.floor ?? null,
          gesture,
          unlock,
          trigger: "floor-music-gate"
        });
      } catch (error) {
        return refusal("start-refused", { message: String(error?.message || error).slice(0, 80) });
      }
      if (!ownerIsCurrent()) {
        rejectLate("retry");
        return refusal("cancelled");
      }
      if (result?.accepted !== true || !["STARTED", "JOINED"].includes(result.outcome)) {
        // A stale runtime reservation can refuse a retry while the host still
        // owns this generated Floor. Only a stale host receipt ends the wait.
        const refused = refusal(result?.reason || "start-refused");
        if (refused.reason === "stale-floor-owner") inspect();
        return refused;
      }
      const joined = result.outcome === "JOINED";
      const previousRequestId = playbackRequestId;
      retryCount += 1;
      if (joined) retryJoins += 1;
      else attemptId += 1;
      attemptStartedAt = finiteNumber(now(), 0);
      playbackRequestId = finiteNumber(result?.attemptId, playbackRequestId);
      if (playbackRequestId !== previousRequestId) playbackAttemptId = null;
      blockedReason = null;
      failure = null;
      lastFailureReport = null;
      phase = joined ? FLOOR_MUSIC_GATE_PHASES.WAITING : FLOOR_MUSIC_GATE_PHASES.STARTING;
      report(joined ? "retry-coalesced" : "retry-started", {
        mode, attemptId, playbackRequestId,
        previousRequestId,
        floor: request.floor ?? null, gesture: Boolean(gesture)
      });
      inspect();
      return Object.freeze({
        accepted: true, outcome: joined ? "JOINED" : "STARTED", reason: null,
        attemptId, playbackRequestId, joined, view: currentView()
      });
    }

    function retry({ gesture = true, unlock = null } = {}) {
      if (retryTask) {
        retryJoins += 1;
        report("retry-logical-join", { mode, attemptId, floor: request.floor ?? null });
        return retryTask.then(result => Object.freeze({ ...result, joined: true }));
      }
      // Publish the latch before calling the adapter: the unlock callback must
      // run in this gesture turn and can synchronously reenter retry().
      let resolveTask;
      let rejectTask;
      const task = new Promise((resolve, reject) => { resolveTask = resolve; rejectTask = reject; });
      retryTask = task;
      performRetry({ gesture, unlock }).then(resolveTask, rejectTask);
      return task.finally(() => {
        if (retryTask === task) retryTask = null;
        publish({ event: "retry-settled" });
      });
    }

    async function autoRecover({ trigger = "visibility" } = {}) {
      if (finished || disposed) return Object.freeze({
        handled: false, outcome: "REFUSED", reason: "wait-finished"
      });
      if (isCancelled()) return Object.freeze({
        handled: false, outcome: "REFUSED", reason: "cancelled"
      });
      // An explicit retry owns the attempt. An automatic host event must not
      // start a second physical attempt while it is running.
      if (retryTask) return Object.freeze({
        handled: false, outcome: "REFUSED", reason: "attempt-in-flight"
      });
      // Automatic recovery never starts a new attempt for a wait that has not
      // started one. It only continues an existing valid attempt.
      if (!owner) return Object.freeze({
        handled: false, outcome: "REFUSED", reason: "not-started"
      });
      if (typeof adapter.autoRecoverFloorPlayback !== "function") {
        report("auto-recover-unavailable", { mode, attemptId, trigger });
        return Object.freeze({
          handled: false, outcome: "REFUSED", reason: "auto-recovery-unavailable"
        });
      }
      let result = null;
      try {
        result = await adapter.autoRecoverFloorPlayback({
          owner,
          floor: request.floor ?? null,
          trigger
        });
      } catch {
        result = null;
      }
      if (!ownerIsCurrent()) return Object.freeze({
        handled: false, outcome: "CANCELLED", reason: "cancelled"
      });
      // Never `Boolean(result)`: a refusal object is truthy. Only the explicit
      // continuation outcomes count, and the adapter's `handled` must agree.
      const outcome = result == null ? "REFUSED" : String(result.outcome || "REFUSED");
      const handled = result?.handled === true
        && ["RESUMED", "CONTINUED", "JOINED"].includes(outcome);
      report("auto-recover", {
        mode, attemptId, trigger, handled, outcome,
        reason: result?.reason == null ? null : String(result.reason)
      });
      if (handled) inspect();
      return Object.freeze({
        handled,
        outcome,
        reason: result?.reason ?? (handled ? "resumed" : "no-live-attempt")
      });
    }

    function bypass() {
      if (finished || disposed) return false;
      if (isCancelled()) return false;
      const view = currentView();
      // The bypass control is shown for a failed wait and for a library that
      // is still loading, so both must accept the explicit action instead of
      // appearing inert.
      if (!view.decisionNeeded && readiness?.reason !== "library-loading") return false;
      bypassRequested = true;
      const accepted = commitBypass();
      inspect();
      return accepted;
    }

    function cancel(reason = "cancelled") {
      if (finished || disposed) return false;
      const hadOwner = Boolean(owner);
      if (typeof adapter.cancelFloorPlayback === "function" && owner) {
        try { adapter.cancelFloorPlayback(owner); } catch { /* ownership cleanup is best effort */ }
      }
      phase = FLOOR_MUSIC_GATE_PHASES.CANCELLED;
      report("cancelled", {
        mode, attemptId, floor: request.floor ?? null,
        reason: String(reason || "cancelled").slice(0, 80), hadOwner
      });
      publish({ event: "cancel" });
      return settle(false, "CANCELLED", String(reason || "cancelled"));
    }

    function dispose() {
      if (disposed) return false;
      disposed = true;
      sessions.delete(session);
      return true;
    }

    const session = Object.freeze({
      mode,
      inspect,
      wait: () => waitPromise,
      retry,
      autoRecover,
      bypass,
      cancel,
      dispose,
      view: currentView,
      get finished() { return finished; },
      get attemptId() { return attemptId; },
      get playbackRequestId() { return playbackRequestId; },
      get lastOutcome() { return lastOutcome; }
    });
    sessions.add(session);
    report("open", {
      mode, intent: request.intent ?? null, runEpoch: request.runEpoch ?? null,
      transitionId: request.transitionId ?? null,
      generationRequestId: request.generationRequestId ?? null, floor: request.floor ?? null
    });
    return session;
  }

  return Object.freeze({
    open,
    decisionDelayMs: decisions,
    activeSessionCount: () => sessions.size
  });
}
