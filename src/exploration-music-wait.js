/**
 * Production connection between the common floor-music gate and a host
 * exploration start.
 *
 * The gate owns the attempt/readiness/retry/ownership state. This module owns
 * the *connection* to a caller:
 *
 *   - it opens exactly one gate session,
 *   - it observes the authoritative `session.wait()` result (never a view
 *     projection such as `view.ready`, which does not exist),
 *   - it updates the caller's lightweight UI object from the view,
 *   - it wires the caller's cancel/retry/bypass hooks to the same session,
 *   - it releases the hooks and disposes the session exactly once, after the
 *     completion result has been produced.
 *
 * It deliberately contains no mode-specific world generation, saving, reward
 * or runtime slot logic: `main.js` passes `startPlayback`, `canStart` and
 * `retryStartup` for the mode, and keeps its own save/commit afterwards.
 */

export function createExplorationMusicWait({
  gate,
  ui = null,
  context = null,
  startPlayback,
  finishHost = true,
  // Retryability is an independent authority from publishing the deferred
  // host Floor. A Challenge wait defers the host floor (finishHost:false) and
  // still allows an explicit retry.
  retryable = true,
  runEpoch = null,
  floor = null,
  outerFloor = null,
  innerFloor = null,
  floorKey = null,
  mode = "normal",
  intent = "launch",
  requestId = null,
  generationRequestId = null,
  ownsWait = null,
  canStart = null,
  retryStartup = null
} = {}) {
  if (!gate || typeof gate.open !== "function") throw new TypeError("Exploration music wait requires the floor music gate");
  if (typeof startPlayback !== "function") throw new TypeError("Exploration music wait requires startPlayback()");

  let settled = false;
  let session = null;
  let resolveResult = null;
  const resultPromise = new Promise(resolve => { resolveResult = resolve; });

  const clearHooks = () => {
    if (!context) return;
    if (context.cancelMusicWait === cancelMusicWait) context.cancelMusicWait = null;
    if (context.endMusicWait === cancelMusicWait) context.endMusicWait = null;
    if (context.inspectMusic === inspectMusic) context.inspectMusic = null;
    if (context.retryMusic === retryMusic) context.retryMusic = null;
    if (context.bypassMusic === bypassMusic) context.bypassMusic = null;
    if (context.musicSession === session) context.musicSession = null;
  };

  const finalize = result => {
    if (settled) return result;
    settled = true;
    clearHooks();
    try { session?.dispose?.(); } catch { /* disposal cannot change the result */ }
    resolveResult(result);
    return result;
  };

  session = gate.open({
    mode,
    intent,
    requestId,
    runEpoch,
    floor,
    outerFloor,
    innerFloor,
    floorKey,
    generationRequestId,
    retryable,
    startPlayback,
    finishHost,
    canStart: typeof canStart === "function" ? canStart : null,
    retryStartup: typeof retryStartup === "function" ? retryStartup : null,
    isCancelled: typeof ownsWait === "function" ? () => !ownsWait() : null,
    onUpdate: view => {
      if (!ui) return;
      ui.musicReadiness = view.readiness;
      ui.musicDecisionNeeded = view.decisionNeeded;
      ui.musicError = view.failure ?? (view.readiness?.outcome === "FAILED" ? view.readiness.reason : null);
      ui.musicRetry = view.retry;
      ui.musicAttemptId = view.attemptId;
      ui.musicPlaybackRequestId = view.playbackRequestId;
    }
  });

  const inspectMusic = () => {
    if (settled) return null;
    return session.inspect();
  };

  const retryMusic = (options = {}) => {
    if (settled) return null;
    if (options?.automatic) {
      // Automatic recovery returns an explicit result and never starts a new
      // attempt. It is not awaited here so a visibility event cannot stall the
      // frame; the caller may observe the view/diagnostics.
      return Promise.resolve(session.autoRecover({
        trigger: options.trigger || options.source || "visibility"
      })).catch(() => null);
    }
    return Promise.resolve(session.retry({
      gesture: true,
      unlock: options?.unlock ?? null
    })).catch(error => Object.freeze({
      accepted: false,
      outcome: "REFUSED",
      reason: String(error?.message || error).slice(0, 80),
      joined: false
    }));
  };

  const bypassMusic = () => {
    if (settled) return false;
    return session.bypass();
  };

  const cancelMusicWait = (reason = "cancelled") => {
    if (settled) return false;
    // The gate fences late completions and releases the captured playback
    // owner synchronously. The completion arrives through `session.wait()`.
    return session.cancel(String(reason || "cancelled"));
  };

  // The authoritative completion path. `onFinish` is intentionally not used:
  // there is exactly one source of truth, and it is the wait result.
  void session.wait().then(result => finalize(result), error => finalize(Object.freeze({
    ready: false,
    outcome: "FAILED",
    reason: String(error?.message || error).slice(0, 80),
    attemptId: session?.attemptId ?? null,
    playbackRequestId: session?.playbackRequestId ?? null
  })));

  if (context) {
    context.musicSession = session;
    context.inspectMusic = inspectMusic;
    context.retryMusic = retryMusic;
    context.bypassMusic = bypassMusic;
    // `cancelMusicWait` is the production cancellation entry. Keep
    // `endMusicWait` as the same function so older call sites cannot bypass
    // the session (a boolean `endMusicWait(false)` used to dispose the session
    // before its cancel ran).
    context.cancelMusicWait = cancelMusicWait;
    context.endMusicWait = cancelMusicWait;
  }

  // Production shape: the gate is polled immediately after open so the owner
  // exists before any user action can be handled on the generation screen.
  session.inspect();

  return Object.freeze({
    session,
    result: resultPromise,
    cancel: cancelMusicWait,
    inspect: inspectMusic,
    retry: retryMusic,
    bypass: bypassMusic,
    settled: () => settled,
    view: () => session.view(),
    // Kept for callers that used the old wait object; both resolve to the same
    // promise and the same authoritative result.
    waited: resultPromise,
    dispose: () => {
      if (settled) return false;
      settled = true;
      clearHooks();
      try { session.dispose(); } catch { /* no-op */ }
      resolveResult(Object.freeze({ ready: false, outcome: "DISPOSED", reason: "disposed" }));
      return true;
    }
  });
}

/**
 * Classifies whether a Challenge exploration start is a new music run or a
 * continuation. The old `state.floor === 1` check used the pre-commit Floor
 * number, so a 1F -> 2F transition re-opened the run and restarted the track.
 * `deathRegeneration` never opens a wait and never sends a new track.
 */
export function challengeMusicRunMode({ hasActiveRun = false, screen = "title", deathRegeneration = false } = {}) {
  if (deathRegeneration) return "reuse";
  // A Challenge run that is already installed can only be continuing: a new
  // departure is launched with challengeRun === null, and the result/title
  // paths clear the run before another departure. `screen` is informational so
  // this decision does not depend on the pre-commit Floor number or a screen
  // string.
  if (!hasActiveRun) return "new";
  return "continue";
}

/** True only when the decision above asks the adapter to open a new run. */
export function shouldBeginChallengeMusicRun(decision = {}) {
  return challengeMusicRunMode(decision) === "new";
}

/**
 * Post-save finalisation shared by Challenge and durable Mugen visits.
 *
 * The save is already durable when this is called; it therefore never throws
 * and never rolls a saved Floor back. A technical music failure becomes an
 * explicit outcome so the caller can record it and continue exploration.
 */
export async function settleDurableExplorationMusic({
  adapter,
  owner = null,
  expectedFloorKey = null,
  mode = "exploration",
  onDiagnostic = null
} = {}) {
  if (!owner) return Object.freeze({ outcome: "NO-OWNER", accepted: false, released: true, mode });
  if (!adapter || typeof adapter.settleDeferredFloorAfterCommit !== "function") {
    return Object.freeze({ outcome: "UNAVAILABLE", accepted: false, released: false, mode });
  }
  let result;
  try {
    const reconciliation = adapter.waitForDeferredFloorSourceMetadata?.(owner);
    if (reconciliation) await reconciliation;
    result = adapter.settleDeferredFloorAfterCommit(owner, {
      expectedFloorKey,
      reason: `${mode}-durable-commit`
    });
  } catch (error) {
    result = Object.freeze({
      outcome: "ERROR",
      accepted: false,
      released: false,
      reason: String(error?.message || error).slice(0, 80)
    });
  }
  if (typeof onDiagnostic === "function") {
    try {
      onDiagnostic(Object.freeze({
        stage: "post-commit-music",
        mode,
        outcome: result?.outcome ?? null,
        reason: result?.reason ?? null,
        released: result?.released === true,
        floorKey: result?.floorKey ?? (expectedFloorKey == null ? null : String(expectedFloorKey))
      }));
    } catch { /* diagnostics cannot affect the commit result */ }
  }
  return Object.freeze({ ...result, mode });
}
