/**
 * Small, production-owned decisions for the abnormal ends of an exploration
 * start. They do not replace the existing floor-generation failure, challenge
 * cancellation or durable-save contracts; they only tell those existing paths
 * which one owns the failure and whether the post-save music state is usable.
 */

/**
 * Classifies a settled music wait.
 *
 * - PROCEED: the wait granted exploration.
 * - ALREADY-RESTORED: an explicit cancel (or a replaced request) already ran
 *   the existing cancellation/restore path; a second restore would be wrong.
 * - STALE-OWNER: this request no longer owns the game/music state. Release only
 *   its own recording; never touch the newer request's map/screen.
 * - RESTORE: this still-current request failed; use the existing floor
 *   generation failure/restore path.
 */
export function classifyMusicWaitFailure({
  result = null,
  cancelled = false,
  ownsRequest = true
} = {}) {
  if (result?.ready === true) {
    return Object.freeze({ action: "PROCEED", reason: null });
  }
  if (cancelled) {
    return Object.freeze({ action: "ALREADY-RESTORED", reason: "cancelled" });
  }
  if (!ownsRequest) {
    return Object.freeze({ action: "STALE-OWNER", reason: "request-superseded" });
  }
  const reason = result?.reason == null ? null : String(result.reason);
  if (reason === "request-cancelled") {
    // The gate's own cancel fence ran. cancelActiveFloorGeneration() already
    // restored the previous screen and ownership for this path.
    return Object.freeze({ action: "ALREADY-RESTORED", reason });
  }
  return Object.freeze({
    action: "RESTORE",
    reason: reason || (result?.outcome == null ? "music-wait-failed" : String(result.outcome))
  });
}

/**
 * Checks whether the post-durable-save music settlement really left the saved
 * Floor and the audio ownership in a safe state. A friendly outcome name is
 * not enough: `released:true`, no pending deferred floor and a matching saved
 * floor key are required before exploration may continue.
 */
export function evaluateDurableMusicSettlement({
  result = null,
  adapter = null,
  expectedFloorKey = null
} = {}) {
  const snapshot = adapter && typeof adapter.snapshot === "function" ? adapter.snapshot() : null;
  const expectedKey = expectedFloorKey == null ? null : String(expectedFloorKey);
  const keyMatches = expectedKey == null || snapshot?.committedFloorKey === expectedKey;
  const noDeferred = snapshot ? snapshot.deferredFloor == null : false;
  const outcome = result?.outcome == null ? "" : String(result.outcome);
  const accepted = result?.accepted === true;
  const released = result?.released === true;
  const bypassKind = snapshot?.bypass?.kind ?? null;
  const recovery = reason => Object.freeze({
    disposition: "RECOVER",
    reason,
    outcome,
    released,
    keyMatches,
    noDeferred
  });
  const proceed = () => Object.freeze({
    disposition: "PROCEED",
    reason: null,
    outcome,
    released,
    keyMatches,
    noDeferred
  });

  if (!snapshot) return recovery("adapter-unavailable");
  if (!keyMatches) return recovery("saved-floor-mismatch");
  switch (outcome) {
    case "COMMITTED":
      return accepted && released && noDeferred ? proceed() : recovery("ownership-not-released");
    case "BYPASSED":
      return accepted && released && noDeferred
        && (bypassKind === "technical-fallback" || bypassKind === "explicit")
        ? proceed()
        : recovery("bypass-state-unconfirmed");
    case "TECHNICAL-FALLBACK":
      return accepted && released && noDeferred && bypassKind === "technical-fallback"
        ? proceed()
        : recovery("technical-fallback-unconfirmed");
    case "NOTHING-PENDING":
      // No deferred owner exists. This is safe only when the committed audio
      // floor is already the saved floor and nothing else is pending.
      return noDeferred ? proceed() : recovery("unexpected-deferred-floor");
    case "NO-OWNER":
      return noDeferred ? proceed() : recovery("no-owner-with-deferred-floor");
    case "FLOOR-MISMATCH":
      return recovery("saved-floor-mismatch");
    case "STALE-OWNER":
      return recovery("stale-floor-owner");
    case "RELEASE-FAILED":
      return recovery("release-failed");
    case "ERROR":
    case "UNAVAILABLE":
      return recovery("settlement-unavailable");
    default:
      return recovery(outcome ? `unknown-outcome:${outcome}` : "missing-outcome");
  }
}

/**
 * The cleanup plan for a Challenge exploration-start exception. It separates
 * "a wait context exists" from "a music owner exists" from "the save is
 * durable", and from "this request still owns the game":
 *
 * - `ownsContext:false` means an explicit cancel already restored, a newer
 *   request replaced this one, or the player navigated away. In that case the
 *   plan must not touch the current UI and must not force the safe-reload
 *   screen over the newer state; only this request's own recording (wait
 *   session / music owner) may be released.
 * - The default is `true` so callers that already know they own the context
 *   keep the pre-existing contract.
 */
export function planChallengeStartRecovery({ context = null, durableSaved = false, ownsContext = true } = {}) {
  if (durableSaved) {
    return Object.freeze({
      cancelWait: Boolean(context),
      release: context?.musicOwner ? "abandon" : "none",
      restoreUi: false,
      // The save is durable. Only the request that still owns the game may send
      // it to the existing safe-reload path; a superseded request must not
      // hijack the newer screen.
      safeReload: Boolean(ownsContext),
      reason: "challenge-post-save-error"
    });
  }
  return Object.freeze({
    cancelWait: Boolean(context),
    release: context?.musicOwner ? "cancel" : "none",
    restoreUi: Boolean(context) && Boolean(ownsContext),
    safeReload: false,
    reason: context?.musicOwner ? "challenge-start-error" : "challenge-ui-restore"
  });
}

/**
 * Routes a visibility/online/resume event for the music host.
 *
 * WAIT: a live gate session owns the attempt (existing gate auto recovery).
 * HELD: the wait already granted permission but its ownership is being held
 *       for the durable save/publication. Automatic recovery must not start a
 *       new plan here.
 * LEGACY: normal exploration (or a state with no held floor owner); use the
 *         existing Audio3 automatic recovery contract.
 */
export function decideHostMusicRecovery({
  generationContext = null,
  challengePending = null,
  challengeWait = null
} = {}) {
  if (challengeWait || generationContext?.retryMusic) {
    return Object.freeze({ route: "WAIT", reason: "gate-session-live" });
  }
  // The wait has ended but the generation/Journey context still owns the
  // publication or durable save. Do not start a new automatic plan, even if
  // the deferred owner was just released: the context ends only after the
  // exploration state is installed.
  if (generationContext?.musicOwner) {
    return Object.freeze({ route: "HELD", reason: "generation-owner-held" });
  }
  const challengeContext = challengePending?.waitContext;
  if (challengeContext?.musicOwner || challengePending?.committing) {
    return Object.freeze({ route: "HELD", reason: "challenge-owner-held" });
  }
  return Object.freeze({ route: "LEGACY", reason: null });
}
