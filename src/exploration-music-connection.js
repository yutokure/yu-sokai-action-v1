import { createExplorationMusicWait } from "./exploration-music-wait.js";

/**
 * Production construction of an exploration-start playback attempt.
 *
 * `main.js` owns mode decisions (which floor key, which transition handoff,
 * whether the floor is deferred behind a durable save). This module owns the
 * adapter call sequence so the exact same sequence is exercised by the
 * production-connection tests instead of a copied test implementation.
 */

export function createFloorMusicStarter({
  adapter,
  runEpoch,
  floorKey,
  floor,
  source = "launch",
  intent = "launch",
  generationRequestId = null,
  handoffTransitionId = null,
  regenerate = false,
  onOwner = null
} = {}) {
  if (!adapter) throw new TypeError("Floor music starter requires the host adapter");
  return bypass => {
    if (regenerate) {
      if (bypass) {
        adapter.continueWithGameBgm(adapter.floorPlaybackReadiness({ runEpoch }));
      }
      const owner = Object.freeze({ runEpoch });
      onOwner?.(owner);
      return { owner, commit: adapter.sameFloorRegenerated({ floorKey, floor }) };
    }
    const transitionId = handoffTransitionId ?? adapter.proposeFloorTransition({
      source, intent, floorKey, floor, generationRequestId
    })?.transitionId ?? null;
    const owner = Object.freeze({ runEpoch, generationRequestId, transitionId });
    onOwner?.(owner);
    if (bypass) {
      adapter.setBypass(floor, { transitionId, proposed: true });
    } else if (transitionId != null) {
      // Phase A only. This must finish before the deferred commit below; the
      // call is synchronous and never waits for the source.
      adapter.prefetchFloorTransition(transitionId, { floorKey, floor });
    }
    const commit = adapter.floorCommitted(floorKey, {
      ...owner, floor, source, modal: false, deferPlaying: true
    });
    return { owner, commit };
  };
}

/**
 * Method 2 Phase A for a Challenge exploration start.
 *
 * The transition is proposed and only the candidate source is prefetched
 * before the candidate world is generated. A Challenge candidate does not
 * always know its final `floorKey` before generation (a mixed visit draws its
 * seed during generation), so the initial proposal carries the already known
 * destination Floor and the final identity is associated later by
 * `confirmChallengeMusicTransition()`. No playback attempt, 60-second deadline
 * or WAITING state is created here, and nothing awaits the source read.
 */
function finiteFloor(value) {
  // `Number(null)` and `Number("")` are 0; an absent Floor must stay absent.
  if (value == null || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

export function beginChallengeMusicTransition({
  adapter,
  floor = null,
  intent = "launch",
  generationRequestId = null
} = {}) {
  if (!adapter) throw new TypeError("Challenge music transition requires the host adapter");
  const targetFloor = finiteFloor(floor);
  const proposal = adapter.proposeFloorTransition({
    source: "challenge",
    intent,
    floor: targetFloor,
    generationRequestId
  });
  const transitionId = proposal?.transitionId ?? null;
  const prefetch = transitionId == null
    ? null
    : adapter.prefetchFloorTransition(transitionId, { floor: targetFloor });
  return Object.freeze({
    transitionId,
    navigationReservationId: proposal?.navigationReservationId ?? null,
    runEpoch: proposal?.runEpoch ?? null,
    generationRequestId: proposal?.generationRequestId ?? (generationRequestId == null ? null : Number(generationRequestId)),
    floor: proposal?.proposedFloor ?? targetFloor,
    intent,
    prefetch: prefetch ?? null,
    confirmed: false
  });
}

/**
 * Associates the final Floor identity once generation finished.
 *
 * This only updates the existing proposal/reservation. An already ready or
 * pending Phase A source read is reused (the adapter does not start a second
 * read); a failed/cancelled Phase A read may be resolved again by Phase C.
 * This never opens a playback attempt.
 */
export function confirmChallengeMusicTransition(transition, { adapter, floorKey = null, floor = null } = {}) {
  if (!transition || transition.transitionId == null) return transition;
  if (!adapter) throw new TypeError("Challenge music transition requires the host adapter");
  const finalFloor = finiteFloor(floor) ?? transition.floor;
  const prefetch = adapter.prefetchFloorTransition(transition.transitionId, {
    floorKey: floorKey == null ? null : String(floorKey),
    floor: finalFloor
  });
  return Object.freeze({
    ...transition,
    floor: finalFloor,
    floorKey: floorKey == null ? null : String(floorKey),
    prefetch: prefetch ?? transition.prefetch,
    confirmed: true
  });
}

/**
 * Releases an uncommitted Challenge proposal (cancel, generation failure, exit).
 *
 * When the request opened a new music run, aborting the proposal only restores
 * the proposal's `returnPhase`, which was captured after `beginRun()` and is
 * therefore `"transition"`. The caller passes the pre-preparation host phase so
 * a cancel during world generation returns the host to the phase the player
 * actually came from (a newer run is never overwritten).
 */
export function abortChallengeMusicTransition(transition, {
  adapter,
  reason = "challenge-cancelled",
  restorePhase = null,
  runEpoch = null
} = {}) {
  if (!adapter) return false;
  const aborted = transition?.transitionId == null
    ? false
    : adapter.abortFloorTransition(transition.transitionId, String(reason || "challenge-cancelled")) === true;
  if (restorePhase != null && runEpoch != null
    && typeof adapter.isRunCurrent === "function" && adapter.isRunCurrent(runEpoch)
    && typeof adapter.setPhase === "function" && adapter.snapshot?.().hostPhase === "transition") {
    adapter.setPhase(restorePhase);
  }
  return aborted;
}

export function createChallengeFloorMusicStarter({
  adapter,
  runEpoch,
  floorKey,
  floor,
  requestId,
  intent = "launch",
  handoffTransitionId = null,
  onOwner = null
} = {}) {
  if (!adapter) throw new TypeError("Challenge floor music starter requires the host adapter");
  return bypass => {
    const transitionId = handoffTransitionId ?? adapter.proposeFloorTransition({
      source: "challenge", intent, floorKey, floor, generationRequestId: requestId
    })?.transitionId ?? null;
    const owner = Object.freeze({ runEpoch, transitionId, generationRequestId: requestId });
    onOwner?.(owner);
    if (bypass && floor != null) adapter.setBypass(floor, { transitionId, proposed: true });
    else if (transitionId != null) {
      adapter.prefetchFloorTransition(transitionId, { floorKey, floor });
    }
    const commit = adapter.floorCommitted(floorKey, {
      ...owner, floor, source: "challenge", modal: false, deferPlaying: true
    });
    return { owner, commit };
  };
}

/**
 * Sole policy for the two independent authorities:
 * - `finishHost` controls whether the gate publishes the deferred Floor.
 * - `retryable` controls the explicit retry control; it must not be derived
 *   from `finishHost` (a Challenge wait does both).
 */
export function explorationMusicWaitPolicy({
  intent = "launch",
  durableDeferred = false,
  challenge = false
} = {}) {
  return Object.freeze({
    finishHost: !challenge && !durableDeferred && intent !== "regenerate",
    retryable: intent !== "regenerate"
  });
}

/**
 * The exact wrapper `main.js` uses for both normal and Challenge waits.
 * `initializeGameMusic` is injected because it belongs to the host page; every
 * other step is production code shared with the connection tests.
 */
export function createGameExplorationMusicWait({
  gate,
  ui = null,
  context = null,
  startPlayback,
  finishHost = true,
  retryable = true,
  runEpoch = null,
  floor = null,
  floorKey = null,
  mode = "normal",
  intent = "launch",
  requestId = null,
  ownsWait = null,
  initializeGameMusic
} = {}) {
  if (typeof initializeGameMusic !== "function") {
    throw new TypeError("Exploration music wait requires initializeGameMusic()");
  }
  let startup = initializeGameMusic();
  const floorNumber = () => (typeof floor === "function" ? floor() : floor);
  if (ui) {
    ui.phase = "music-readiness";
    ui.musicRetry = null;
  }
  return createExplorationMusicWait({
    gate,
    ui,
    context,
    startPlayback,
    finishHost,
    retryable,
    runEpoch,
    floor: floorNumber(),
    floorKey,
    mode,
    intent,
    requestId,
    ownsWait,
    canStart: () => ({
      status: startup.status === "ready" ? "ready" : startup.status === "failed" ? "failed" : "loading",
      error: startup.error
    }),
    retryStartup: async () => {
      startup = initializeGameMusic({ retry: true });
      await Promise.resolve(startup.promise).catch(() => {});
      return startup.status === "ready";
    }
  });
}
