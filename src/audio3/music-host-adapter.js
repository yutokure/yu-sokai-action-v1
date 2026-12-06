import { t } from "../localization/index.js";
import "../localization/ja-music.js";

const TERMINAL_PHASES = new Set(["result", "title", "blocked"]);
const VALID_PHASES = new Set([
  "playing", "paused", "musicUI", "transition", "result", "title", "blocked"
]);
const MUSIC_UI_SCREENS = new Set(["music-player", "music-eq", "music-deesser", "music-loudness"]);
const STARTUP_GRACE_MS = 750;
const HOST_OUTCOMES = new Set(["PREPARED", "COMMITTED", "OFF", "WAITING", "FAILED", "CANCELLED", "BYPASSED"]);

function normalizePhase(value) {
  const phase = String(value || "blocked");
  return VALID_PHASES.has(phase) ? phase : "blocked";
}

function finiteFactor(value, fallback = 1) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(0, Math.min(1, number)) : fallback;
}

/**
 * Production boundary between host facts, floor materialization, and the
 * playback runtime. Host-owned counters and proposal records never enter a
 * rollback snapshot. Every asynchronous floor effect is fenced by its run
 * and transition identity.
 */
export function createMusicHostAdapter({
  runtime,
  onBypassChange = null,
  onPolicyChange = null,
  onDiagnostic = null,
  getGameBgmFacts = null,
  handoffDurationMs = 150,
  clock = null
} = {}) {
  if (!runtime) throw new TypeError("Music host adapter requires a music runtime");

  const now = typeof clock?.now === "function"
    ? clock.now.bind(clock)
    : () => globalThis.performance?.now?.() ?? Date.now();
  const setTimer = typeof clock?.setTimeout === "function"
    ? clock.setTimeout.bind(clock)
    : (callback, delay) => setTimeout(callback, delay);
  const clearTimer = typeof clock?.clearTimeout === "function"
    ? clock.clearTimeout.bind(clock)
    : timer => clearTimeout(timer);

  let runEpochCounter = 0;
  let floorCommitCounter = 0;
  let transitionCounter = 0;
  let uiSessionCounter = 0;
  let runEpoch = 0;
  let hostPhase = "title";
  let committedFloorId = null;
  let committedFloorKey = null;
  let committedFloor = null;
  let bypass = null;
  let bypassReservation = null;
  let visible = true;
  let online = true;
  let sequencePaused = false;
  let contextState = "unknown";
  let observedMedia = "unknown";
  let scenePaused = false;
  let userAudioPauseMode = "duck";
  let modAudioPauseMode = "duck";
  let hostDuckFactor = 1;
  let uiOriginPhase = null;
  const musicUiStack = [];
  const proposals = new Map();
  const committedTransitions = new Map();
  let currentProposalId = null;
  let deferredFloor = null;
  let startupGrace = null;
  let startupTimer = null;
  let runStartupGraceEligible = false;
  let runStartupGraceUsed = false;
  const recoveryGraceEpisodes = new Set();
  let suppression = false;
  let lastHostOutcome = null;
  let outputOwner = "game-bgm";
  let outputGains = { gameBgm: 1, userMusic: 0 };
  let outputHandoff = null;
  let outputHandoffTimer = null;
  let outputHandoffSequence = 0;
  let gameBgmFactsOverride = null;
  const configuredHandoffMs = Number(handoffDurationMs);
  const HANDOFF_DURATION_MS = Math.max(0, Math.min(1000, Number.isFinite(configuredHandoffMs) ? configuredHandoffMs : 150));

  const isTerminal = () => TERMINAL_PHASES.has(hostPhase);
  const isHandleAlive = handle => {
    if (!handle) return false;
    const runtimeAlive = runtime.isHandleAlive?.(handle);
    if (typeof runtimeAlive === "boolean") return runtimeAlive;
    const backendAlive = runtime.backend?.isAlive?.(handle);
    if (typeof backendAlive === "boolean") return backendAlive;
    return !handle.ended && !handle.failed && !handle.disposed;
  };
  const activeHandle = () => runtime.handle || runtime.activeHandle || null;

  function readGameBgmFacts() {
    let facts = null;
    try { facts = typeof getGameBgmFacts === "function" ? getGameBgmFacts() : gameBgmFactsOverride; } catch { facts = gameBgmFactsOverride; }
    const handleCount = Math.max(0, Number(facts?.handleCount) || 0);
    const started = typeof facts?.started === "boolean" ? facts.started : handleCount > 0;
    return Object.freeze({
      started,
      audible: Boolean(facts?.audible),
      outputOwner: facts?.outputOwner == null ? (started ? "game-bgm" : null) : String(facts.outputOwner),
      handleCount,
      mediaReady: Boolean(facts?.mediaReady),
      contextState: String(facts?.contextState || contextState || "unknown")
    });
  }

  function liveUserMediaFacts(handle = activeHandle()) {
    const alive = isHandleAlive(handle);
    const element = handle?.element || null;
    const context = runtime.audioContextSnapshot?.() || Object.freeze({
      identity: runtime.backend?.context || null,
      generation: Number(runtime.backend?.musicContextGeneration ?? runtime.backend?.contextGeneration ?? runtime.backend?.contextEpoch ?? 0) || 0,
      state: runtime.backend?.context?.state || "unknown",
      required: Boolean(runtime.backend?.musicContextRequired || runtime.backend?.requiresAudioContext || runtime.backend?.context)
    });
    const readiness = runtime.physicalReadinessSnapshot?.(handle) || null;
    const mediaReady = Boolean(alive && (element
      ? element.paused === false && (!Number.isFinite(Number(element.readyState)) || Number(element.readyState) >= 2)
        && (readiness ? readiness.mediaReady : true)
      : readiness?.mediaReady));
    const liveContextState = context.state;
    const contextReady = context.ready ?? (!context.required || (context.identity && liveContextState === "running"));
    return Object.freeze({
      alive,
      mediaReady,
      contextReady,
      contextState: liveContextState,
      contextIdentity: context.identity,
      contextGeneration: context.generation,
      contextRequired: Boolean(context.required),
      readiness: readiness ? Object.freeze({ ...readiness, handle: undefined }) : null,
      gestureWaitOwner: runtime.publicGestureWaitOwner?.() || null,
      ready: Boolean(mediaReady && contextReady && runtime.playing && !runtime.userPaused
        && (readiness ? readiness.ready : true))
    });
  }

  function hostOutcomeFromRuntime(result) {
    const direct = typeof result === "string" ? result : result?.outcome;
    const resumeStatus = runtime.resumeOutcome?.status;
    if (["WAITING_FOR_USER", "WAITING_FOR_RESOURCE", "RESUMING"].includes(resumeStatus)) return "WAITING";
    if (direct === "COMMITTED") return liveUserMediaFacts().ready ? "COMMITTED" : "WAITING";
    if (HOST_OUTCOMES.has(String(direct || ""))) return String(direct);
    if (resumeStatus === "PAUSED") return "PREPARED";
    if (resumeStatus === "COMMITTED") return liveUserMediaFacts().ready ? "COMMITTED" : "WAITING";
    const pendingOutcome = runtime.pendingPlayback?.hostOutcome;
    if (result === false) {
      if (runtime.pendingPlayback?.state === "waiting" || runtime.pendingPlayback?.state === "loading" || runtime.pendingPlayback?.state === "recoverable") return "WAITING";
      if (!runtime.settings?.enabled && !runtime.desiredEnabled) return "OFF";
      if (runtime.lastError || runtime.availability === "unavailable") return "FAILED";
      return "CANCELLED";
    }
    if (result === true) {
      if (isHandleAlive(activeHandle())) return runtime.playing ? "COMMITTED" : "PREPARED";
      return "CANCELLED";
    }
    if (HOST_OUTCOMES.has(String(pendingOutcome || ""))) return String(pendingOutcome);
    if (!runtime.settings?.enabled && !runtime.desiredEnabled) return "OFF";
    if (isBypassed(committedFloor?.floor ?? null)) return "BYPASSED";
    if (runtime.pendingPlayback?.state === "waiting" || runtime.pendingPlayback?.state === "loading" || runtime.pendingPlayback?.state === "recoverable") return "WAITING";
    if (runtime.lastError || runtime.availability === "unavailable") return "FAILED";
    return "CANCELLED";
  }

  async function commitRuntimeFloor(floorKey, options) {
    const result = typeof runtime.onFloorChangedOutcome === "function"
      ? await runtime.onFloorChangedOutcome(floorKey, options)
      : await runtime.onFloorChanged?.(floorKey, options);
    const outcome = hostOutcomeFromRuntime(result);
    lastHostOutcome = outcome;
    return Object.freeze({
      ...(result && typeof result === "object" ? result : {}),
      outcome,
      floorKey,
      runEpoch,
      committedFloorId
    });
  }

  const publishBypass = () => {
    const current = bypassReservation || bypass;
    try { onBypassChange?.(current ? { ...current, proposed: current === bypassReservation } : null); } catch { /* UI callback is advisory */ }
  };

  function currentFloorOwner() {
    return Object.freeze({ lifecycleEpoch: 1, runEpoch, committedFloorId, committedFloorKey, floor: committedFloor });
  }

  function isBypassed(floor = null) {
    const matches = value => Boolean(value && value.runEpoch === runEpoch
      && (floor == null || value.floor === Number(floor)));
    // A proposed fallback releases host BGM policy during generation. The
    // destination floor is bypassed only once that generation commits.
    return matches(bypass);
  }

  function snapshot() {
    const runtimeContext = runtime.audioContextSnapshot?.();
    const liveMedia = liveUserMediaFacts();
    const resumeStatus = runtime.resumeOutcome?.status;
    const hostOutcome = ["WAITING_FOR_USER", "WAITING_FOR_RESOURCE", "RESUMING"].includes(resumeStatus)
      ? "WAITING"
      : resumeStatus === "COMMITTED"
        ? liveMedia.ready ? "COMMITTED" : "WAITING"
        : lastHostOutcome === "COMMITTED" && !liveMedia.ready ? "WAITING" : lastHostOutcome;
    return Object.freeze({
      lifecycleEpoch: 1,
      runEpoch,
      hostPhase,
      committedFloorId,
      committedFloorKey,
      committedFloor: committedFloor == null ? null : Object.freeze({ ...committedFloor }),
      // Public proof that a deferred (saved-but-not-published) Floor still
      // owns playback. Tests and diagnostics can distinguish "released" from
      // "never existed".
      deferredFloor: deferredFloor == null ? null : Object.freeze({
        runEpoch: deferredFloor.runEpoch,
        transitionId: deferredFloor.transitionId,
        generationRequestId: deferredFloor.generationRequestId,
        reservationId: deferredFloor.reservationId,
        candidateId: deferredFloor.candidateId,
        outcome: deferredFloor.outcome,
        previousFloorId: deferredFloor.previousFloor?.committedFloorId ?? null,
        previousFloorKey: deferredFloor.previousFloor?.key ?? null
      }),
      proposedTransition: currentProposalId == null ? null : proposals.get(currentProposalId)?.publicRecord || null,
      proposals: Object.freeze([...proposals.values()].map(entry => entry.publicRecord)),
      bypass: bypass ? Object.freeze({ ...bypass }) : null,
      bypassReservation: bypassReservation ? Object.freeze({ ...bypassReservation }) : null,
      musicUiSessionId: musicUiStack[0]?.sessionId ?? null,
      musicUiScreens: Object.freeze(musicUiStack.map(entry => entry.screen)),
      scenePaused,
      userAudioPauseMode,
      modAudioPauseMode,
      hostDuckFactor,
      visible,
      online,
      sequencePaused,
      bypassedFloor: isBypassed(committedFloor?.floor ?? null),
      transitionId: currentProposalId ?? committedFloor?.transitionId ?? null,
      generationRequestId: currentProposalId == null
        ? committedFloor?.generationRequestId ?? null
        : proposals.get(currentProposalId)?.generationRequestId ?? null,
      contextState: runtimeContext?.state || contextState,
      contextGeneration: runtimeContext?.generation ?? null,
      contextRequired: runtimeContext?.required ?? null,
      observedMedia,
      userPaused: Boolean(runtime.userPaused),
      playbackDemand: runtime.playbackDemand?.reason || "none",
      stopLatch: Boolean(runtime.stopLatch),
      gameBgmSuppressed: suppression,
      gameBgm: readGameBgmFacts(),
      graceEpisodeId: startupGrace?.episodeId || null,
      graceDemandId: startupGrace?.demandId ?? null,
      graceRemainingMs: Math.max(0, Number(startupGrace?.remainingMs) || 0),
      outputMix: Object.freeze({
        owner: outputOwner,
        gameBgmGain: outputGains.gameBgm,
        userMusicGain: outputGains.userMusic,
        generation: outputHandoff?.generation ?? outputHandoffSequence,
        targetOwner: outputHandoff?.toOwner ?? outputOwner,
        progress: outputHandoff?.progress ?? 1,
        active: Boolean(outputHandoff)
      }),
      terminal: isTerminal(),
      hostOutcome
    });
  }

  function syncRuntimeFacts() {
    runtime.syncHostFacts?.(snapshot());
  }

  function policySnapshot() {
    const handle = activeHandle();
    if (isBypassed(committedFloor?.floor ?? null)) {
      lastHostOutcome = "BYPASSED";
      return Object.freeze({
        outcome: "BYPASSED", reason: "floor-bypass", committedFloorId,
        gameBgmSuppressed: false, intent: Boolean(runtime.settings?.enabled || runtime.desiredEnabled),
        availability: "bypassed", outputOwner: "game-bgm", activeAlive: isHandleAlive(handle),
        userMedia: liveUserMediaFacts(handle), userMediaReady: false, gameBgm: readGameBgmFacts(),
        pending: Boolean(runtime.pendingPlayback), graceActive: false, floorBypassed: true,
        gain: finiteFactor(runtime.settings?.volume, 1), pauseMedia: false,
        hostPhase, runEpoch, committedFloorId, committedFloorKey, observedMedia, contextState
      });
    }
    const alive = isHandleAlive(handle);
    const intent = Boolean(runtime.settings?.enabled || runtime.desiredEnabled);
    const pending = Boolean(runtime.pendingPlayback);
    const pausedIntent = Boolean(runtime.userPaused);
    const floorBypassed = isBypassed(committedFloor?.floor ?? null);
    const phaseAllowsOutput = !isTerminal() && hostPhase !== "blocked";
    const gameBgm = readGameBgmFacts();
    const userMedia = liveUserMediaFacts(handle);
    const graceActive = Boolean(startupGrace && startupGrace.remainingMs > 0 && visible && startupGrace.active);
    let outputOwner = "game-bgm";
    if (!phaseAllowsOutput) outputOwner = "none";
    else if (!floorBypassed && intent && (pausedIntent || (alive && scenePaused))) outputOwner = "user-music";
    else if (!floorBypassed && intent && userMedia.ready) outputOwner = "user-music";
    // A hidden document pauses the visible-time clock, but it does not end the
    // run-start demand episode. Keep the current output owner until the visible
    // budget expires or user media becomes ready.
    else if (!floorBypassed && intent && startupGrace?.remainingMs > 0 && !gameBgm.started) outputOwner = "handoff";
    const suppress = Boolean(phaseAllowsOutput && !floorBypassed && intent
      && (outputOwner === "user-music" || outputOwner === "handoff"));
    return Object.freeze({
      gameBgmSuppressed: suppress,
      intent,
      availability: pending ? "loading" : userMedia.ready ? "ready" : alive ? "interrupted" : runtime.lastError ? "unavailable" : "idle",
      outputOwner,
      gain: finiteFactor(runtime.settings?.volume, 1)
        * (scenePaused && !runtime.previewMode ? userAudioPauseMode === "pause" ? 0 : .3 : 1)
        * (pausedIntent ? 0 : 1)
        * hostDuckFactor,
      pauseMedia: pausedIntent || (scenePaused && !runtime.previewMode && userAudioPauseMode === "pause"),
      activeAlive: alive,
      userMedia,
      userMediaReady: userMedia.ready,
      gameBgm,
      pending,
      graceActive,
      floorBypassed,
      hostPhase,
      runEpoch,
      committedFloorId,
      committedFloorKey,
      observedMedia,
      contextState
    });
  }

  function scheduleStartupGraceTimer() {
    if (startupTimer != null) clearTimer(startupTimer);
    startupTimer = null;
    if (!startupGrace || !startupGrace.active || startupGrace.remainingMs <= 0) return false;
    const episodeId = startupGrace.episodeId;
    startupGrace.lastAccruedAt = now();
    startupTimer = setTimer(() => {
      startupTimer = null;
      if (!startupGrace || startupGrace.episodeId !== episodeId) return;
      settleStartupGrace(now());
      publishPolicy({ graceEvent: startupGrace.remainingMs <= 0 ? "expired" : "tick" });
      if (startupGrace?.episodeId === episodeId && startupGrace.remainingMs > 0) scheduleStartupGraceTimer();
    }, startupGrace.remainingMs);
    return true;
  }

  function settleStartupGrace(at = now()) {
    if (!startupGrace || !startupGrace.active) return false;
    const elapsed = Math.max(0, Number(at) - Number(startupGrace.lastAccruedAt));
    startupGrace.remainingMs = Math.max(0, startupGrace.remainingMs - elapsed);
    startupGrace.lastAccruedAt = Number(at);
    if (startupGrace.remainingMs <= 0) {
      startupGrace.active = false;
      if (startupTimer != null) clearTimer(startupTimer);
      startupTimer = null;
    }
    return true;
  }

  function outputTarget(owner) {
    if (owner === "user-music") return { gameBgm: 0, userMusic: 1 };
    if (owner === "handoff" || owner === "none") return { gameBgm: 0, userMusic: 0 };
    return { gameBgm: 1, userMusic: 0 };
  }

  function scheduleOutputHandoff(generation) {
    if (!outputHandoff || outputHandoff.generation !== generation) return false;
    outputHandoffTimer = setTimer(() => {
      outputHandoffTimer = null;
      if (!outputHandoff || outputHandoff.generation !== generation) return;
      const elapsed = Math.max(0, now() - outputHandoff.startedAt);
      const progress = outputHandoff.durationMs <= 0 ? 1 : elapsed / outputHandoff.durationMs;
      applyOutputHandoffProgress(generation, progress);
    }, Math.min(16, Math.max(1, outputHandoff.durationMs * (1 - outputHandoff.progress))));
    return true;
  }

  function applyOutputHandoffProgress(generation, progress) {
    if (!outputHandoff || outputHandoff.generation !== generation) return false;
    const amount = Math.max(0, Math.min(1, Number(progress) || 0));
    outputHandoff.progress = amount;
    outputGains = {
      gameBgm: outputHandoff.from.gameBgm + (outputHandoff.to.gameBgm - outputHandoff.from.gameBgm) * amount,
      userMusic: outputHandoff.from.userMusic + (outputHandoff.to.userMusic - outputHandoff.from.userMusic) * amount
    };
    if (amount >= 1) {
      const finished = outputHandoff;
      if (outputHandoffTimer != null) clearTimer(outputHandoffTimer);
      outputHandoffTimer = null;
      outputGains = { ...finished.to };
      outputOwner = finished.toOwner;
      outputHandoff = null;
      publishPolicy({ handoffEvent: Object.freeze({ type: "completed", generation, owner: outputOwner }) });
      return true;
    }
    publishPolicy({ handoffEvent: Object.freeze({ type: "tick", generation, owner: outputHandoff.toOwner }) });
    scheduleOutputHandoff(generation);
    return true;
  }

  function beginOutputHandoff(toOwner) {
    if (outputHandoffTimer != null) clearTimer(outputHandoffTimer);
    outputHandoffTimer = null;
    const generation = ++outputHandoffSequence;
    const durationMs = HANDOFF_DURATION_MS;
    const target = outputTarget(toOwner);
    if (durationMs <= 0) {
      outputGains = target;
      outputOwner = toOwner;
      outputHandoff = null;
      return Object.freeze({ type: "completed", generation, owner: toOwner });
    }
    outputHandoff = {
      generation,
      fromOwner: outputOwner,
      toOwner,
      from: { ...outputGains },
      to: target,
      startedAt: now(),
      durationMs,
      progress: 0
    };
    scheduleOutputHandoff(generation);
    return Object.freeze({ type: "started", generation, fromOwner: outputOwner, owner: toOwner });
  }

  function publishPolicy(meta = {}) {
    syncRuntimeFacts();
    settleStartupGrace(now());
    let policy = policySnapshot();
    if (!policy.intent || policy.floorBypassed || isTerminal()
      || policy.userMediaReady || (startupGrace?.remainingMs > 0 && policy.gameBgm?.started)) {
      clearStartupGrace();
      if (!policy.intent || policy.floorBypassed || isTerminal() || policy.gameBgm?.started || policy.userMediaReady) runStartupGraceEligible = false;
      policy = policySnapshot();
    }
    let handoffEvent = meta.handoffEvent || null;
    const targetOwner = policy.outputOwner || "game-bgm";
    if ((outputHandoff && outputHandoff.toOwner !== targetOwner)
      || (!outputHandoff && outputOwner !== targetOwner)) {
      handoffEvent = beginOutputHandoff(targetOwner);
      policy = policySnapshot();
    }
    const changed = suppression !== policy.gameBgmSuppressed;
    suppression = policy.gameBgmSuppressed;
    const withMix = Object.freeze({
      ...policy,
      outputMix: Object.freeze({
        owner: outputOwner,
        gameBgmGain: outputGains.gameBgm,
        userMusicGain: outputGains.userMusic,
        generation: outputHandoff?.generation ?? outputHandoffSequence,
        targetOwner: outputHandoff?.toOwner ?? outputOwner,
        progress: outputHandoff?.progress ?? 1,
        active: Boolean(outputHandoff)
      })
    });
    try { onPolicyChange?.(withMix, { suppressionChanged: changed, ...meta, handoffEvent }); } catch { /* observers cannot affect policy */ }
    return withMix;
  }

  function clearStartupGrace() {
    if (startupTimer != null) clearTimer(startupTimer);
    startupTimer = null;
    startupGrace = null;
  }

  function beginStartupGrace(reason = "pending-playback", { episodeId = null, kind = "run-start" } = {}) {
    if (isTerminal() || isBypassed(committedFloor?.floor ?? null) || !runEpoch
      || !(runtime.settings?.enabled || runtime.desiredEnabled)) return false;
    if (startupGrace?.episodeId === episodeId || startupGrace?.remainingMs > 0) return false;
    if (readGameBgmFacts().started) return false;
    const demand = runtime.playbackDemand;
    if (kind === "run-start") {
      if (!runStartupGraceEligible || runStartupGraceUsed || !demand || demand.explicit
        || (demand.runEpoch != null && Number(demand.runEpoch) !== runEpoch)) return false;
      runStartupGraceUsed = true;
      episodeId = episodeId || `run:${runEpoch}:demand:${demand.id}`;
    } else {
      const observation = runtime.mediaPauseObservation;
      const captured = observation?.owner || null;
      const pauseRevision = observation?.pauseRevision ?? runtime.pauseRevision ?? 0;
      episodeId = episodeId || `run:${runEpoch}:recovery:${captured?.handleGeneration ?? "none"}:${pauseRevision}`;
      if (recoveryGraceEpisodes.has(episodeId)) return false;
      recoveryGraceEpisodes.add(episodeId);
      while (recoveryGraceEpisodes.size > 8) recoveryGraceEpisodes.delete(recoveryGraceEpisodes.values().next().value);
    }
    startupGrace = {
      episodeId,
      kind,
      demandId: kind === "run-start" ? runtime.playbackDemand?.id ?? null : null,
      reason: String(reason || "pending-playback"),
      remainingMs: STARTUP_GRACE_MS,
      active: visible,
      lastAccruedAt: now()
    };
    scheduleStartupGraceTimer();
    publishPolicy({ graceEvent: "started" });
    return true;
  }

  function notifyShortRecovery(owner = null) {
    const observation = runtime.mediaPauseObservation;
    if (observation?.reason !== "external-interruption" || runtime.userPaused) return false;
    const captured = owner || observation.owner || null;
    const episodeId = `run:${runEpoch}:recovery:${captured?.handleGeneration ?? "none"}:${observation.pauseRevision ?? 0}`;
    return beginStartupGrace("external-interruption", { episodeId, kind: "recovery" });
  }

  function setPhase(phase) {
    const requested = normalizePhase(phase);
    if (isTerminal() && !TERMINAL_PHASES.has(requested)) return hostPhase;
    if (musicUiStack.length && !TERMINAL_PHASES.has(requested) && requested !== "musicUI") {
      uiOriginPhase = requested;
      hostPhase = "musicUI";
      publishPolicy();
      return hostPhase;
    }
    hostPhase = requested;
    publishPolicy();
    return hostPhase;
  }

  function resetScenePolicy() {
    scenePaused = false;
    sequencePaused = false;
    musicUiStack.length = 0;
    uiOriginPhase = null;
    syncRuntimeFacts();
    runtime.pause?.(false, userAudioPauseMode);
    runtime.setPreviewMode?.(false);
  }

  function beginRun({ intent = "launch" } = {}) {
    clearStartupGrace();
    if (deferredFloor) cancelFloorPlayback(deferredFloor);
    runEpoch = ++runEpochCounter;
    runStartupGraceEligible = Boolean(runtime.settings?.enabled || runtime.desiredEnabled);
    runStartupGraceUsed = false;
    recoveryGraceEpisodes.clear();
    hostPhase = "transition";
    if (intent === "next-world" && committedFloor) {
      committedFloor = Object.freeze({ ...committedFloor, runEpoch });
    } else {
      committedFloorId = null;
      committedFloorKey = null;
      committedFloor = null;
    }
    bypass = null;
    bypassReservation = null;
    currentProposalId = null;
    deferredFloor = null;
    proposals.clear();
    committedTransitions.clear();
    lastHostOutcome = null;
    resetScenePolicy();
    runtime.beginRun?.(runEpoch, { intent });
    publishBypass();
    publishPolicy();
    return runEpoch;
  }

  function setBypass(floor, { transitionId = null, proposed = false, kind = "explicit", reason = null } = {}) {
    if (isTerminal() || !runEpoch || !Number.isFinite(Number(floor))) return false;
    const record = {
      runEpoch, floor: Number(floor), transitionId: transitionId == null ? null : Number(transitionId),
      // `kind` separates a user choice from a technical fallback after a
      // committed save; both use the same host bypass authority.
      kind: String(kind || "explicit"),
      reason: reason == null ? null : String(reason).slice(0, 80)
    };
    if (proposed) {
      const proposalId = transitionId == null ? currentProposalId : Number(transitionId);
      const proposal = proposals.get(proposalId);
      if (!proposal || proposal.runEpoch !== runEpoch || proposal.state !== "PROPOSED"
        || proposal.proposedFloor !== Number(floor)) return false;
      record.transitionId = proposal.transitionId;
      proposal.bypassCandidate = true;
      proposal.publicRecord = Object.freeze({ ...proposal });
      bypassReservation = record;
    }
    else {
      bypass = record;
      clearStartupGrace();
      runStartupGraceEligible = false;
    }
    publishBypass();
    publishPolicy();
    return true;
  }

  function clearBypassForUserAction({ floor = committedFloor?.floor ?? null } = {}) {
    if (isTerminal() || (!bypass && !bypassReservation)) return false;
    const currentMatches = bypass && (floor == null || bypass.floor === Number(floor));
    const reservationMatches = bypassReservation && (floor == null || bypassReservation.floor === Number(floor));
    if (!currentMatches && !reservationMatches) return false;
    if (currentMatches) bypass = null;
    if (reservationMatches) bypassReservation = null;
    publishBypass();
    publishPolicy();
    return true;
  }

  function updateFloorTransitionProposal(transitionId, { floorKey = null, floor = null } = {}) {
    const proposal = proposals.get(Number(transitionId));
    if (!proposal || proposal.state !== "PROPOSED" || proposal.runEpoch !== runEpoch) return false;
    if (floorKey != null) proposal.proposedFloorKey = String(floorKey);
    if (floor != null && Number.isFinite(Number(floor))) proposal.proposedFloor = Number(floor);
    runtime.updateFloorNavigationTarget?.(proposal.navigationReservationId, proposal.proposedFloor);
    if (bypassReservation?.runEpoch === runEpoch && bypassReservation.floor === proposal.proposedFloor) {
      bypassReservation.transitionId = proposal.transitionId;
      proposal.bypassCandidate = true;
    }
    proposal.publicRecord = Object.freeze({ ...proposal });
    return true;
  }

  function proposeFloorTransition({ floorKey = "", floor = null, generationRequestId = null, source = "stairs", intent = "next-floor", bypassCandidate = false } = {}) {
    if (!runEpoch || isTerminal() || hostPhase === "blocked") return null;
    const transitionId = ++transitionCounter;
    const record = {
      transitionId,
      runEpoch,
      proposedFloorKey: String(floorKey || ""),
      proposedFloor: floor == null || !Number.isFinite(Number(floor)) ? null : Number(floor),
      generationRequestId: generationRequestId == null ? null : Number(generationRequestId),
      source: String(source || "stairs"),
      intent,
      selectionRevision: Number(runtime.userSelectionRevision) || 0,
      bypassCandidate: Boolean(bypassCandidate),
      returnPhase: hostPhase,
      state: "PROPOSED"
    };
    record.publicRecord = Object.freeze({ ...record });
    proposals.set(transitionId, record);
    if (bypassReservation?.runEpoch === runEpoch && bypassReservation.floor === record.proposedFloor) {
      bypassReservation.transitionId = transitionId;
      record.bypassCandidate = true;
    }
    currentProposalId = transitionId;
    hostPhase = "transition";
    syncRuntimeFacts();
    const navigationReservation = runtime.reserveFloorNavigation?.({
      transitionId,
      runEpoch,
      targetFloor: record.proposedFloor,
      bypassed: record.bypassCandidate,
      intent
    }) || null;
    record.navigationReservationId = navigationReservation?.id ?? null;
    record.candidateId = navigationReservation?.candidateId ?? null;
    record.sourceRevision = navigationReservation?.sourceRevision ?? null;
    record.cacheEpoch = navigationReservation?.cacheEpoch ?? null;
    if (generationRequestId != null) runtime.bindFloorNavigationGeneration?.(record.navigationReservationId, generationRequestId);
    record.generationOwner = generationRequestId == null ? null : Object.freeze({ runEpoch, transitionId, generationRequestId: Number(generationRequestId) });
    record.publicRecord = Object.freeze({ ...record });
    publishPolicy();
    return record.publicRecord;
  }

  /**
   * Phase A entry: update the proposed Floor identity and ask Audio3 to
   * prefetch the candidate source only.
   *
   * This replaces the old `prepareFloorTransition` contract. It never starts a
   * playback attempt, never starts the 60-second attempt deadline and never
   * produces a WAITING receipt. It is safe to call before world generation.
   */
  function prefetchFloorTransition(transitionId, { floorKey = null, floor = null } = {}) {
    const proposal = proposals.get(Number(transitionId));
    if (!proposal || proposal.state !== "PROPOSED" || proposal.runEpoch !== runEpoch || isTerminal()) {
      return Object.freeze({ outcome: "CANCELLED", reason: "stale-transition", transitionId: Number(transitionId) || null });
    }
    updateFloorTransitionProposal(proposal.transitionId, { floorKey, floor });
    if (!proposal.bypassCandidate && isBypassed(proposal.proposedFloor)) proposal.bypassCandidate = true;
    if (proposal.bypassCandidate) {
      proposal.prefetch = Object.freeze({ outcome: "BYPASSED", reason: "floor-bypass" });
      proposal.publicRecord = Object.freeze({ ...proposal });
      return Object.freeze({ outcome: "BYPASSED", transitionId: proposal.transitionId, runEpoch, reservationId: proposal.navigationReservationId ?? null });
    }
    if (!(runtime.settings?.enabled || runtime.desiredEnabled)) {
      proposal.prefetch = Object.freeze({ outcome: "OFF", reason: "music-off" });
      proposal.publicRecord = Object.freeze({ ...proposal });
      return Object.freeze({ outcome: "OFF", transitionId: proposal.transitionId, runEpoch, reservationId: proposal.navigationReservationId ?? null });
    }
    if (!proposal.navigationReservationId) {
      proposal.prefetch = Object.freeze({ outcome: "FAILED", reason: "missing-navigation-reservation" });
      proposal.publicRecord = Object.freeze({ ...proposal });
      reportFloorDiagnostic("prefetch-unavailable", {
        transitionId: proposal.transitionId, runEpoch, reason: "missing-navigation-reservation"
      });
      return Object.freeze({ outcome: "FAILED", reason: "missing-navigation-reservation", transitionId: proposal.transitionId, runEpoch });
    }
    const prefetch = runtime.prefetchFloorNavigationSource(proposal.navigationReservationId);
    proposal.prefetch = prefetch;
    proposal.publicRecord = Object.freeze({ ...proposal });
    reportFloorDiagnostic("prefetch-requested", {
      transitionId: proposal.transitionId,
      runEpoch,
      reservationId: proposal.navigationReservationId,
      candidateTrackId: prefetch?.candidateId ?? null,
      outcome: prefetch?.outcome ?? null
    });
    return Object.freeze({
      outcome: prefetch?.outcome ?? "PREFETCHING",
      transitionId: proposal.transitionId,
      runEpoch,
      reservationId: proposal.navigationReservationId,
      candidateId: prefetch?.candidateId ?? null
    });
  }


  function bindFloorGeneration(transitionId, generationRequestId) {
    const proposal = proposals.get(Number(transitionId));
    if (!proposal || !["PROPOSED", "BYPASSED_PENDING_GENERATION"].includes(proposal.state)
      || !Number.isSafeInteger(Number(generationRequestId))) return false;
    proposal.generationRequestId = Number(generationRequestId);
    proposal.generationOwner = Object.freeze({ runEpoch, transitionId: proposal.transitionId, generationRequestId: proposal.generationRequestId });
    runtime.bindFloorNavigationGeneration?.(proposal.navigationReservationId, proposal.generationRequestId);
    const { publicRecord, ...visibleProposal } = proposal;
    proposal.publicRecord = Object.freeze(visibleProposal);
    syncRuntimeFacts();
    return true;
  }

  /**
   * Releases an uncommitted proposal and reports whether the released
   * proposal owned the current host phase.
   *
   * Releasing and restoring are different responsibilities. A proposal that
   * is not the current transition (an older transition of the same run, a
   * committed transition's late cleanup, a proposal whose generation was
   * already taken over) still owns its own reservation/prefetch and is
   * released, but it must not return the host to a phase that another
   * transition or a deferred Floor now owns.
   *
   * Ownership is captured *before* the record is mutated: releasing clears
   * `currentProposalId`, so any comparison made after the deletion would
   * compare against the wrong identity.
   */
  function releaseFloorTransition(transitionId, { reason = "generation-aborted", generationRequestId = null } = {}) {
    const id = Number(transitionId);
    const proposal = proposals.get(id);
    const receipt = (released, ownedHostPhase, detail) => Object.freeze({
      released,
      ownedHostPhase,
      transitionId: detail.transitionId,
      runEpoch: detail.runEpoch,
      generationRequestId: detail.generationRequestId,
      reason: detail.reason
    });
    if (!proposal || !["PROPOSED", "BYPASSED_PENDING_GENERATION"].includes(proposal.state)) {
      return receipt(false, false, {
        transitionId: Number.isSafeInteger(id) && id > 0 ? id : null, runEpoch, generationRequestId: null,
        // A commit removes the proposal and records it separately, so the two
        // outcomes are distinguishable without a tombstone for aborts.
        reason: committedTransitions.has(id) ? "already-committed" : "unknown-transition"
      });
    }
    // An unusable claim (`NaN`, `""`, `false`, a fraction) is not a claim at
    // all; it must not be read as a mismatch that leaks the reservation.
    // request ids start at 1, so a non-positive claim is never valid either.
    const claimedGeneration = generationRequestId == null ? null : Number(generationRequestId);
    const expectedGeneration = Number.isSafeInteger(claimedGeneration) && claimedGeneration > 0
      ? claimedGeneration : null;
    if (expectedGeneration != null && proposal.generationRequestId != null
      && expectedGeneration !== proposal.generationRequestId) {
      // The caller claims a generation that no longer owns this proposal (a
      // newer generation took it over). Releasing it would revoke the newer
      // owner's reservation, so the stale claim changes nothing.
      return receipt(false, false, {
        transitionId: proposal.transitionId, runEpoch: proposal.runEpoch,
        generationRequestId: proposal.generationRequestId, reason: "stale-generation-owner"
      });
    }
    const ownedHostPhase = isRunCurrent(proposal.runEpoch)
      && currentProposalId === proposal.transitionId
      && hostPhase === "transition"
      // A deferred Floor also owns the transient phase until it is published.
      && deferredFloor == null;
    const abortReason = String(reason || "generation-aborted");
    proposal.state = "ABORTED";
    proposal.abortReason = abortReason;
    runtime.discardFloorNavigationReservation?.(proposal.navigationReservationId, abortReason);
    proposals.delete(proposal.transitionId);
    if (currentProposalId === proposal.transitionId) currentProposalId = null;
    if (bypassReservation?.transitionId === proposal.transitionId) {
      // A proposal releases only its own reservation and preserves the current
      // committed floor's bypass.
      bypassReservation = null;
      publishBypass();
    }
    if (ownedHostPhase) hostPhase = normalizePhase(proposal.returnPhase || (scenePaused ? "paused" : "playing"));
    publishPolicy();
    return receipt(true, ownedHostPhase, {
      transitionId: proposal.transitionId, runEpoch: proposal.runEpoch,
      generationRequestId: proposal.generationRequestId ?? null, reason: abortReason
    });
  }

  /**
   * Boolean compatibility wrapper. Callers that hold a generation claim use
   * `releaseFloorTransition()` so a stale generation cannot revoke the newer
   * owner's transition.
   */
  function abortFloorTransition(transitionId, reason = "generation-aborted", { generationRequestId = null } = {}) {
    return releaseFloorTransition(transitionId, { reason, generationRequestId }).released;
  }

  async function commitFloorTransition(transitionId, { floorKey = "", floor = null, generationRequestId = null, source = null, modal = false, deferPlaying = false } = {}) {
    const priorCommit = committedTransitions.get(Number(transitionId));
    if (priorCommit) {
      lastHostOutcome = "COMMITTED";
      return Object.freeze({ outcome: "COMMITTED", duplicate: true, committedFloorId: priorCommit.committedFloorId ?? priorCommit });
    }
    const proposal = proposals.get(Number(transitionId));
    if (!proposal || !["PROPOSED", "BYPASSED_PENDING_GENERATION"].includes(proposal.state)
      || proposal.runEpoch !== runEpoch || isTerminal()
      // A commit publishes a Floor into the current transition slot. A proposal
      // that a newer transition replaced (same run, older transitionId) must not
      // overwrite the newer owner's phase, Floor or bypass reservation.
      || currentProposalId !== proposal.transitionId
      || (proposal.generationRequestId != null && Number(generationRequestId) !== proposal.generationRequestId)) {
      lastHostOutcome = "CANCELLED";
      return Object.freeze({ outcome: "CANCELLED", reason: "stale-transition" });
    }
    const key = String(floorKey || proposal.proposedFloorKey || "");
    if (!key) return Object.freeze({ outcome: "CANCELLED", reason: "missing-floor-key" });
    proposal.state = "COMMITTED";
    proposals.delete(proposal.transitionId);
    currentProposalId = null;
    const id = ++floorCommitCounter;
    if (deferPlaying) {
      deferredFloor = {
        runEpoch, transitionId: proposal.transitionId, generationRequestId: proposal.generationRequestId,
        reservationId: proposal.navigationReservationId, candidateId: proposal.candidateId,
        sourceRevision: proposal.sourceRevision, cacheEpoch: proposal.cacheEpoch,
        previousFloor: committedFloor, previousBypass: bypass, previousPhase: proposal.returnPhase,
        outcome: null
      };
    }
    committedFloorId = id;
    committedFloorKey = key;
    committedFloor = Object.freeze({
      committedFloorId: id,
      floor: floor == null || !Number.isFinite(Number(floor)) ? proposal.proposedFloor : Number(floor),
      key,
      runEpoch,
      transitionId: proposal.transitionId,
      generationRequestId: proposal.generationRequestId
    });
    hostPhase = deferPlaying ? "transition" : scenePaused ? "paused" : "playing";
    if (proposal.bypassCandidate && bypassReservation?.transitionId === proposal.transitionId) {
      bypass = { ...bypassReservation, floor: committedFloor.floor, transitionId: null };
      bypassReservation = null;
      publishBypass();
    }
    const duplicateId = committedTransitions.get(proposal.transitionId);
    if (duplicateId) {
      lastHostOutcome = "COMMITTED";
      return Object.freeze({ outcome: "COMMITTED", duplicate: true, committedFloorId: duplicateId.committedFloorId ?? duplicateId });
    }
    const selectionSuperseded = (Number(runtime.userSelectionRevision) || 0) !== proposal.selectionRevision;
    committedTransitions.set(proposal.transitionId, Object.freeze({
      committedFloorId: id,
      floor: committedFloor.floor,
      runEpoch,
      transitionId: proposal.transitionId,
      generationRequestId: proposal.generationRequestId
    }));
    syncRuntimeFacts();
    let result = Object.freeze({ outcome: "OFF" });
    if (proposal.bypassCandidate && bypass?.runEpoch === runEpoch && bypass.floor === committedFloor.floor) {
      runtime.discardFloorNavigationReservation?.(proposal.navigationReservationId, "stairs-game-bgm");
      runtime.adoptCommittedFloorKey?.(key);
      result = Object.freeze({ outcome: "BYPASSED" });
    } else if (!isBypassed(committedFloor.floor)) {
      if (selectionSuperseded) {
        runtime.discardFloorNavigationReservation?.(proposal.navigationReservationId, "selection-superseded");
        runtime.adoptCommittedFloorKey?.(key);
        if (!deferPlaying && !proposal.navigationReservationId && runtime.settings?.enabled && !runtime.handle && !runtime.pendingPlayback) {
          const recovered = await (runtime.recoverFromHost?.({ trigger: source || "floor-selection-superseded" })
            ?? runtime.playCurrent?.({ source: source || "floor-selection-superseded", modal: false, userInitiated: false, confirmedFloorKey: key }));
          result = Object.freeze({ outcome: hostOutcomeFromRuntime(recovered) });
        } else result = Object.freeze({ outcome: hostOutcomeFromRuntime(null) });
      } else if (proposal.navigationReservationId && typeof runtime.commitFloorNavigationReservation === "function") {
        result = runtime.commitFloorNavigationReservation(proposal.navigationReservationId, {
          floorKey: key,
          committedFloorId: id,
          transitionId: proposal.transitionId,
          source: source || proposal.source,
          modal,
          selectionSuperseded,
          deferSelection: deferPlaying
        });
      } else result = await commitRuntimeFloor(key, { source: source || proposal.source, modal });
    } else {
      runtime.adoptCommittedFloorKey?.(key);
      result = Object.freeze({ outcome: "BYPASSED" });
    }
    const outcome = result.outcome;
    if (deferredFloor?.transitionId === proposal.transitionId) {
      deferredFloor.outcome = outcome;
      deferredFloor.reason = result.reason ?? null;
      if (selectionSuperseded) {
        deferredFloor.candidateId = runtime.settings?.currentTrackId ?? null;
        deferredFloor.reservationId = null;
        deferredFloor.sourceRevision = deferredFloor.cacheEpoch = null;
      }
    }
    lastHostOutcome = outcome;
    publishPolicy();
    return Object.freeze({
      ...result,
      outcome,
      duplicate: false,
      committedFloorId: id,
      selectionSuperseded
    });
  }

  function continueWithGameBgm({ runEpoch: expectedRunEpoch = runEpoch, transitionId = null, committedFloorId: expectedFloorId = committedFloorId } = {}) {
    const id = transitionId == null ? null : Number(transitionId);
    if (!runEpoch || Number(expectedRunEpoch) !== runEpoch || (id != null && !Number.isSafeInteger(id))
      || isTerminal() || Number(expectedFloorId ?? null) !== Number(committedFloorId ?? null)) {
      return Object.freeze({ accepted: false, outcome: "CANCELLED", reason: "stale-host-owner" });
    }
    if (id == null && hostPhase === "transition" && committedFloor && committedFloor.transitionId == null && currentProposalId == null) {
      bypass = { runEpoch, floor: committedFloor.floor, transitionId: null, kind: "explicit", reason: "user-continue" };
      runtime.continueFloorTransitionWithGameBgm?.({ committedFloorId, committed: true });
      lastHostOutcome = "BYPASSED";
      publishBypass();
      publishPolicy();
      return Object.freeze({ accepted: true, outcome: "BYPASSED", phase: "COMMITTED", runEpoch, transitionId: null, committedFloorId, floor: committedFloor.floor });
    }
    const proposal = proposals.get(id);
    if (proposal && proposal.runEpoch === runEpoch && proposal.selectionRevision === (Number(runtime.userSelectionRevision) || 0)
      && ["PROPOSED", "BYPASSED_PENDING_GENERATION"].includes(proposal.state)
      && (currentProposalId === id || (bypassReservation?.transitionId === id))) {
      proposal.state = "BYPASSED_PENDING_GENERATION";
      proposal.bypassCandidate = true;
      bypassReservation = {
        runEpoch, floor: proposal.proposedFloor, transitionId: id,
        kind: "explicit", reason: "user-continue"
      };
      runtime.continueFloorTransitionWithGameBgm?.({
        reservationId: proposal.navigationReservationId,
        transitionId: id,
        committedFloorId: expectedFloorId,
        committed: false
      });
      proposal.hostOutcome = "BYPASSED";
      proposal.publicRecord = Object.freeze({ ...proposal });
      lastHostOutcome = "BYPASSED";
      publishBypass();
      publishPolicy();
      return Object.freeze({ accepted: true, outcome: "BYPASSED", phase: "PENDING_GENERATION", runEpoch, transitionId: id, committedFloorId: expectedFloorId, floor: proposal.proposedFloor });
    }
    const committed = committedTransitions.get(id);
    if (committed && committed.runEpoch === runEpoch && committed.transitionId === id
      && committed.committedFloorId === committedFloorId
      && committedFloor?.transitionId === id && committedFloor?.committedFloorId === committedFloorId) {
      bypass = { runEpoch, floor: committed.floor, transitionId: null, kind: "explicit", reason: "user-continue" };
      runtime.continueFloorTransitionWithGameBgm?.({
        transitionId: id,
        committedFloorId: committedFloorId,
        committed: true
      });
      lastHostOutcome = "BYPASSED";
      publishBypass();
      publishPolicy();
      return Object.freeze({ accepted: true, outcome: "BYPASSED", phase: "COMMITTED", runEpoch, transitionId: id, committedFloorId, floor: committed.floor });
    }
    return Object.freeze({ accepted: false, outcome: "CANCELLED", reason: "stale-transition" });
  }

  async function floorCommitted(floorKey, { floor = null, runEpoch: expectedRunEpoch = runEpoch, source = "recovery", modal = false, transitionId = null, generationRequestId = null, deferPlaying = false } = {}) {
    const key = String(floorKey || "");
    if (!key || !isRunCurrent(expectedRunEpoch) || hostPhase === "blocked") {
      lastHostOutcome = "CANCELLED";
      return Object.freeze({ outcome: "CANCELLED", reason: "stale-host" });
    }
    if (transitionId != null) return commitFloorTransition(transitionId, { floorKey: key, floor, generationRequestId, source, modal, deferPlaying });
    if (committedFloorKey === key && committedFloor?.runEpoch === runEpoch) {
      lastHostOutcome = "COMMITTED";
      return Object.freeze({ outcome: "COMMITTED", duplicate: true, committedFloorId });
    }
    const id = ++floorCommitCounter;
    committedFloorId = id;
    committedFloorKey = key;
    committedFloor = Object.freeze({ committedFloorId: id, floor: Number.isFinite(Number(floor)) ? Number(floor) : null, key, runEpoch });
    hostPhase = scenePaused ? "paused" : "playing";
    syncRuntimeFacts();
    if (isBypassed(committedFloor.floor)) {
      runtime.adoptCommittedFloorKey?.(key);
      lastHostOutcome = "BYPASSED";
      publishPolicy();
      return Object.freeze({ outcome: "BYPASSED", reason: "floor-bypass", committedFloorId: id });
    }
    const result = await commitRuntimeFloor(key, { source, modal });
    const outcome = result.outcome;
    publishPolicy();
    return Object.freeze({ ...result, outcome, duplicate: false, committedFloorId: id });
  }

  function ownsFloorPlayback({ runEpoch: expectedRunEpoch = runEpoch, transitionId = null, generationRequestId = null,
    committedFloorId: expectedFloorId = null, floorKey = null, reservationId = null } = {}) {
    return isRunCurrent(expectedRunEpoch) && Boolean(committedFloor)
      && (transitionId == null || Number(transitionId) === committedFloor.transitionId)
      && (generationRequestId == null || Number(generationRequestId) === committedFloor.generationRequestId)
      && (expectedFloorId == null || Number(expectedFloorId) === committedFloorId)
      && (floorKey == null || String(floorKey) === committedFloorKey)
      && (reservationId == null || String(reservationId) === String(deferredFloor?.reservationId));
  }

  function pendingBelongsToFloor(pending, target) {
    if (!pending || !target) return false;
    if (target.reservationId != null) {
      return pending.floorNavigationReservationId != null
        && String(pending.floorNavigationReservationId) === String(target.reservationId);
    }
    return pending.floorNavigationReservationId == null && pending.floorTransitionId != null
      && target.transitionId != null && pending.floorTransitionId === target.transitionId;
  }

  function floorPlaybackTarget(deferred) {
    return runtime.floorNavigationTarget?.(deferred?.reservationId) || deferred;
  }

  function floorSourceRevisionChanged(target) {
    return ["source-revision-mismatch", "cache-epoch-mismatch", "candidate-revision-changed"].includes(target?.reason);
  }

  function activeSourceMatchesFloor(target) {
    const source = runtime.activeSourceLease;
    return !target?.candidateId || Boolean(source && String(source.trackId) === String(target.candidateId)
      && (target.sourceRevision == null || source.sourceRevision === target.sourceRevision)
      && (target.cacheEpoch == null || source.cacheEpoch === target.cacheEpoch));
  }

  function floorPlaybackReadiness(owner = {}) {
    // Never attach a newer floor or a foreign request to a stale receipt.
    const owns = ownsFloorPlayback(owner);
    const pending = runtime.pendingPlayback;
    const ownedPending = owns && pendingBelongsToFloor(pending, deferredFloor) ? pending : null;
    const receipt = (ready, outcome, reason = null, media = null) => Object.freeze({
      ready, outcome, reason, media,
      runEpoch: owns ? runEpoch : owner.runEpoch ?? null,
      committedFloorId: owns ? committedFloorId : owner.committedFloorId ?? null,
      transitionId: owns ? committedFloor.transitionId ?? null : owner.transitionId ?? null,
      generationRequestId: owns ? committedFloor.generationRequestId ?? null : owner.generationRequestId ?? null,
      floorKey: owns ? committedFloorKey : owner.floorKey ?? null,
      floor: owns ? committedFloor.floor ?? null : null,
      reservationId: owns ? deferredFloor?.reservationId ?? null : owner.reservationId ?? null,
      candidateId: owns ? deferredFloor?.candidateId ?? null : null,
      prefetchState: owns ? runtime.floorNavigationPrefetchState?.(deferredFloor?.reservationId) ?? null : null,
      requestId: ownedPending?.id ?? null,
      attemptId: ownedPending?.attempt ?? null,
      deadlineAt: ownedPending?.deadlineAt ?? null,
      deadlineRemainingMs: ownedPending?.deadlineAt == null || !Number.isFinite(Number(ownedPending.deadlineAt))
        ? null
        : Math.max(0, Number(ownedPending.deadlineAt) - runtime.monotonicNow())
    });
    if (!owns) return receipt(false, "CANCELLED", "stale-floor-owner");
    if (isBypassed(committedFloor.floor)) return receipt(true, "BYPASSED", "floor-bypass");
    if (!(runtime.settings?.enabled || runtime.desiredEnabled)) return receipt(true, "OFF", "music-off");
    if (runtime.stopLatch) return receipt(true, "STOPPED", "user-stopped");
    if (runtime.userPaused) return receipt(true, "PAUSED", "user-paused");
    if (deferredFloor?.outcome === "selection-invalidated") return receipt(false, "FAILED", "selection-invalidated");
    const target = floorPlaybackTarget(deferredFloor);
    // The active handle and reservation can agree with one another while both
    // refer to an older catalog revision. This is retryable for the same Floor,
    // but cannot be published as ready or turn into a sticky selection refusal.
    if (floorSourceRevisionChanged(target) && !ownedPending?.sourceMetadataUpdate) {
      return receipt(false, "FAILED", "candidate-revision-changed");
    }
    if (ownedPending && ["loading", "waiting", "recoverable"].includes(ownedPending.state)) {
      return receipt(false, "WAITING", ownedPending.waitingReason || "WAITING_FOR_SOURCE");
    }
    const media = liveUserMediaFacts();
    const candidateMatches = activeSourceMatchesFloor(target);
    if (media.ready && candidateMatches) return receipt(true, "COMMITTED", null, media);
    if (pending && !ownedPending) return receipt(false, "FAILED", "foreign-attempt", media);
    const resume = runtime.publicResumeOutcome?.() || runtime.resumeOutcome;
    const resumeOwner = resume?.owner;
    if (media.alive && candidateMatches && resumeOwner?.runEpoch === runEpoch
      && resumeOwner.floorId === committedFloorId && resumeOwner.handleGeneration === runtime.activeHandleGeneration
      && (resumeOwner.transitionId == null || resumeOwner.transitionId === committedFloor.transitionId)
      && ["WAITING_FOR_USER", "WAITING_FOR_RESOURCE", "RESUMING"].includes(resume.status)) {
      return receipt(false, "WAITING", resume.status, media);
    }
    // Phase C's initial receipt commonly says WAITING. Once its attempt and
    // any matching live media are gone, that receipt is not a failure reason.
    return receipt(false, "FAILED", deferredFloor?.reason || runtime.lastError || "music-start-failed", media);
  }

  function finishFloorPlayback(owner = {}) {
    const receipt = floorPlaybackReadiness(owner);
    if (!receipt.ready) return false;
    if (deferredFloor) {
      const { reservationId, transitionId } = deferredFloor;
      if (receipt.outcome === "COMMITTED") {
        if (runtime.finishFloorNavigationReservation?.(reservationId, { useSelection: true }) === false) {
          if (!floorSourceRevisionChanged(floorPlaybackTarget(deferredFloor))) {
            deferredFloor.outcome = "selection-invalidated";
          }
          return false;
        }
      } else if (receipt.outcome === "PAUSED" || receipt.outcome === "STOPPED" || receipt.outcome === "OFF") {
        runtime.cancelCommittedFloorPlayback?.(reservationId, transitionId);
      } else runtime.finishFloorNavigationReservation?.(reservationId);
      deferredFloor = null;
    }
    setPhase(scenePaused ? "paused" : "playing");
    return true;
  }

  /**
   * Releases a deferred Floor's playback ownership while keeping the already
   * committed (and durably saved) Floor as the current one. Used only after a
   * save succeeded and the normal finish failed: rolling back to the previous
   * Floor here would desynchronise the saved state. A technical fallback to
   * game BGM is recorded with `kind:"technical-fallback"`, which is distinct
   * from a user's explicit standard-BGM choice.
   */
  function abandonDeferredFloorPlayback(owner = {}, { reason = "post-commit-fallback" } = {}) {
    if (!deferredFloor || !ownsFloorPlayback(owner)) return false;
    const { reservationId, transitionId } = deferredFloor;
    deferredFloor = null;
    // A leftover bypass reservation would take precedence over the technical
    // fallback in publishBypass(); after a durable commit it cannot own a
    // future generation any more.
    bypassReservation = null;
    try { runtime.cancelCommittedFloorPlayback?.(reservationId, transitionId); } catch { /* ownership cleanup is best effort */ }
    if (committedFloor) {
      bypass = {
        runEpoch, floor: committedFloor.floor, transitionId: null,
        kind: "technical-fallback", reason: String(reason || "post-commit-fallback").slice(0, 80)
      };
      publishBypass();
    }
    hostPhase = scenePaused ? "paused" : "playing";
    lastHostOutcome = "BYPASSED";
    publishPolicy();
    return true;
  }

  function waitForDeferredFloorSourceMetadata(owner = {}) {
    if (!deferredFloor || !ownsFloorPlayback(owner)) return null;
    return runtime.waitForCommittedFloorSourceMetadata?.(deferredFloor.reservationId) ?? null;
  }

  /**
   * Finalises the deferred Floor exactly once after its durable commit.
   *
   * - normal finish succeeds -> COMMITTED
   * - normal finish fails but the host accepts the validated bypass -> BYPASSED
   * - both fail -> the playback ownership is released without rolling the
   *   saved Floor back, and the host moves to a safe game-BGM state
   *
   * It never throws to the save path and never calls a game-specific save.
   */
  function settleDeferredFloorAfterCommit(owner = {}, { expectedFloorKey = null, reason = "durable-commit" } = {}) {
    if (!deferredFloor) return Object.freeze({ outcome: "NOTHING-PENDING", accepted: true, released: true });
    if (!ownsFloorPlayback(owner)) {
      return Object.freeze({ outcome: "STALE-OWNER", accepted: false, released: false, reason: "stale-floor-owner" });
    }
    const expectedKey = expectedFloorKey == null ? null : String(expectedFloorKey);
    if (expectedKey != null && committedFloorKey !== expectedKey) {
      const released = abandonDeferredFloorPlayback(owner, { reason: "saved-floor-mismatch" });
      reportFloorDiagnostic("post-commit-floor-mismatch", {
        reason, expectedFloorKey: expectedKey, committedFloorKey,
        runEpoch, transitionId: committedFloor?.transitionId ?? null
      });
      return Object.freeze({ outcome: "FLOOR-MISMATCH", accepted: false, released });
    }
    const receipt = floorPlaybackReadiness(owner);
    if (finishFloorPlayback(owner)) {
      return Object.freeze({
        outcome: "COMMITTED", accepted: true, released: true,
        floorKey: committedFloorKey, floor: committedFloor?.floor ?? null
      });
    }
    // The playback itself changed between readiness and publication. Try the
    // same validated identity as an explicit bypass, not a newly discovered
    // owner.
    if (typeof continueWithGameBgm === "function") {
      const args = {};
      if (owner?.runEpoch != null) args.runEpoch = owner.runEpoch;
      if (owner?.transitionId != null) args.transitionId = owner.transitionId;
      if (receipt?.committedFloorId != null) args.committedFloorId = receipt.committedFloorId;
      const continued = continueWithGameBgm(args);
      if (continued?.accepted === true) {
        if (bypass) {
          // This is a technical fallback after a durable save, not a user's
          // explicit standard-BGM choice. Record the distinction for the UI
          // and diagnostics while keeping the same host bypass authority.
          bypass = { ...bypass, kind: "technical-fallback", reason: "post-commit-finish-failed" };
          publishBypass();
        }
        const finished = finishFloorPlayback(owner);
        reportFloorDiagnostic("post-commit-bypass", {
          reason, runEpoch, transitionId: owner?.transitionId ?? null,
          finished, commitOutcome: receipt?.outcome ?? null
        });
        if (finished) {
          return Object.freeze({
            outcome: "BYPASSED", accepted: true, released: true,
            floorKey: committedFloorKey, floor: committedFloor?.floor ?? null
          });
        }
      }
    }
    const released = abandonDeferredFloorPlayback(owner, { reason: "post-commit-finish-failed" });
    reportFloorDiagnostic("post-commit-technical-fallback", {
      reason, runEpoch, transitionId: owner?.transitionId ?? null,
      commitOutcome: receipt?.outcome ?? null, released
    });
    return Object.freeze({
      outcome: released ? "TECHNICAL-FALLBACK" : "RELEASE-FAILED",
      accepted: released,
      released,
      reason: receipt?.reason ?? "finish-failed",
      floorKey: committedFloorKey,
      floor: committedFloor?.floor ?? null
    });
  }

  function cancelFloorPlayback(owner = {}) {
    if (!deferredFloor || !ownsFloorPlayback(owner)) return false;
    const { reservationId, transitionId, previousFloor, previousBypass, previousPhase } = deferredFloor;
    deferredFloor = null;
    // A cancellation before the proposal commit must release the Phase A
    // reservation/prefetch as well; a committed transition is already absent
    // from the proposal map and this is a no-op.
    if (transitionId != null) abortFloorTransition(transitionId, "floor-playback-cancelled");
    runtime.cancelCommittedFloorPlayback?.(reservationId, transitionId);
    committedTransitions.delete(transitionId);
    committedFloor = previousFloor;
    committedFloorId = previousFloor?.committedFloorId ?? null;
    committedFloorKey = previousFloor?.key ?? null;
    if (committedFloorKey) runtime.adoptCommittedFloorKey?.(committedFloorKey);
    bypass = previousBypass;
    hostPhase = previousPhase;
    lastHostOutcome = null;
    publishBypass();
    publishPolicy();
    return true;
  }

  async function sameFloorRegenerated({ floorKey = committedFloorKey, floor = committedFloor?.floor ?? null } = {}) {
    if (!floorKey || isTerminal() || !committedFloorId) {
      lastHostOutcome = "CANCELLED";
      return Object.freeze({ outcome: "CANCELLED", reason: "no-committed-floor" });
    }
    const handle = activeHandle();
    if (isHandleAlive(handle) || runtime.pendingPlayback) {
      lastHostOutcome = runtime.playing ? "COMMITTED" : "PREPARED";
      return Object.freeze({ outcome: lastHostOutcome, duplicate: true, committedFloorId });
    }
    const recovered = await (runtime.playCurrent?.({
      source: "same-floor-regenerated", modal: false, userInitiated: false,
      confirmedFloorKey: committedFloorKey, plannedCandidate: true
    }) ?? runtime.recoverFromHost?.({ trigger: "same-floor-regenerated" }));
    const outcome = hostOutcomeFromRuntime(recovered);
    lastHostOutcome = outcome;
    publishPolicy();
    return Object.freeze({ outcome, duplicate: false, committedFloorId, floor });
  }

  function enterMusicUI(screen = "music-player") {
    const normalized = String(screen || "");
    if (!MUSIC_UI_SCREENS.has(normalized) || isTerminal()) return null;
    if (!musicUiStack.length) {
      uiOriginPhase = hostPhase === "musicUI" ? "paused" : hostPhase;
      const sessionId = ++uiSessionCounter;
      musicUiStack.push({ screen: normalized, sessionId });
    } else musicUiStack.push({ screen: normalized, sessionId: musicUiStack[0].sessionId });
    hostPhase = "musicUI";
    runtime.setPreviewMode?.(true);
    publishPolicy();
    return musicUiStack[0].sessionId;
  }

  function leaveMusicUI(screen = null, { closeSession = false } = {}) {
    if (!musicUiStack.length) return hostPhase;
    if (closeSession) musicUiStack.length = 0;
    else if (screen == null) musicUiStack.pop();
    else {
      const index = musicUiStack.map(entry => entry.screen).lastIndexOf(String(screen));
      if (index >= 0) musicUiStack.splice(index, 1);
    }
    if (!musicUiStack.length) {
      hostPhase = normalizePhase(uiOriginPhase || "paused");
      uiOriginPhase = null;
      runtime.setPreviewMode?.(false);
    } else hostPhase = "musicUI";
    publishPolicy();
    return hostPhase;
  }

  function updateHostFacts(patch = {}) {
    if (Object.prototype.hasOwnProperty.call(patch, "visible")) {
      const nextVisible = Boolean(patch.visible);
      if (nextVisible !== visible) {
        settleStartupGrace(now());
        visible = nextVisible;
        if (startupGrace) {
          if (visible && startupGrace.remainingMs > 0) {
            startupGrace.active = true;
            scheduleStartupGraceTimer();
          } else {
            startupGrace.active = false;
            if (startupTimer != null) clearTimer(startupTimer);
            startupTimer = null;
          }
        }
      }
    }
    if (Object.prototype.hasOwnProperty.call(patch, "online")) online = Boolean(patch.online);
    if (Object.prototype.hasOwnProperty.call(patch, "sequencePaused")) sequencePaused = Boolean(patch.sequencePaused);
    if (Object.prototype.hasOwnProperty.call(patch, "contextState")) contextState = String(patch.contextState || "unknown");
    if (Object.prototype.hasOwnProperty.call(patch, "observedMedia")) observedMedia = String(patch.observedMedia || "unknown");
    if (Object.prototype.hasOwnProperty.call(patch, "gameBgmFacts") && typeof getGameBgmFacts !== "function") {
      gameBgmFactsOverride = patch.gameBgmFacts && typeof patch.gameBgmFacts === "object"
        ? Object.freeze({ ...patch.gameBgmFacts })
        : null;
    }
    let runtimePolicyChanged = false;
    if (Object.prototype.hasOwnProperty.call(patch, "scenePaused")) {
      scenePaused = Boolean(patch.scenePaused);
      if (Object.prototype.hasOwnProperty.call(patch, "userAudioPauseMode")) userAudioPauseMode = patch.userAudioPauseMode === "pause" ? "pause" : "duck";
      runtimePolicyChanged = true;
    }
    if (Object.prototype.hasOwnProperty.call(patch, "userAudioPauseMode")) {
      userAudioPauseMode = patch.userAudioPauseMode === "pause" ? "pause" : "duck";
      runtimePolicyChanged = true;
    }
    if (Object.prototype.hasOwnProperty.call(patch, "modAudioPauseMode")) modAudioPauseMode = patch.modAudioPauseMode === "pause" ? "pause" : "duck";
    if (Object.prototype.hasOwnProperty.call(patch, "hostDuckFactor")) {
      const next = finiteFactor(patch.hostDuckFactor, 1);
      const changed = Math.abs(next - hostDuckFactor) >= 1e-9;
      hostDuckFactor = next;
      if (changed) {
        runtime.setHostDuckFactor?.(hostDuckFactor);
      }
    }
    syncRuntimeFacts();
    if (runtimePolicyChanged) runtime.pause?.(scenePaused, userAudioPauseMode);
    // Host/run/floor/visibility facts can invalidate or unblock the current
    // recovery episode. Reconcile its owner and published wait as one unit;
    // this never starts media without a trusted gesture.
    runtime.reconcileCurrentRecovery?.("host-facts");
    publishPolicy();
    return snapshot();
  }

  function notifyPlaybackDemand(reason = "pending-playback", { requestId = null, demandId = null } = {}) {
    const demand = runtime.playbackDemand;
    if (demandId != null && Number(demand?.id) !== Number(demandId)) return false;
    if (requestId != null && Number(runtime.pendingPlayback?.id) !== Number(requestId)) return false;
    return beginStartupGrace(reason, {
      episodeId: demand?.id == null ? null : `run:${runEpoch}:demand:${demand.id}`,
      kind: "run-start"
    });
  }

  function canRecover({ floor = null, trigger = "host-recovery" } = {}) {
    const waitingForCommittedFloor = hostPhase === "transition" && committedFloor && currentProposalId == null;
    const hostAllows = runEpoch > 0
      && !isTerminal()
      && (hostPhase === "playing" || hostPhase === "paused" || hostPhase === "musicUI" || waitingForCommittedFloor)
      && !isBypassed(floor);
    if (!hostAllows) return false;
    const pending = runtime.pendingPlayback;
    if (waitingForCommittedFloor && !pending && !runtime.stopLatch && !runtime.userPaused
      && (runtime.settings?.enabled || runtime.desiredEnabled)) return true;
    return runtime.evaluatePlaybackAuthority?.({
      purpose: pending ? "existing-request" : "automatic-plan",
      source: trigger,
      owner: pending?.hostOwner,
      demandId: pending?.demandId
    }) ?? true;
  }

  function reportFloorDiagnostic(event, detail = {}) {
    if (typeof onDiagnostic !== "function") return;
    const clean = { event: String(event) };
    for (const [key, value] of Object.entries(detail)) {
      if (value == null) continue;
      if (typeof value === "number" && Number.isFinite(value)) clean[key] = value;
      else if (typeof value === "boolean") clean[key] = value;
      else if (typeof value === "string") clean[key] = value.slice(0, 120);
    }
    try { onDiagnostic(Object.freeze(clean)); } catch { /* diagnostics cannot affect playback */ }
  }

  /**
   * Readiness for an explicit retry of the *deferred committed floor*.
   *
   * This is the path the exploration-start wait uses while `hostPhase` is
   * still `transition` and the floor is committed with `deferPlaying`. The
   * legacy `canRecover()` intentionally models an already settled host
   * phase, so the wait phase has its own explicit-retry contract instead of
   * silently returning false.
   */
  function floorRetryTarget() {
    return deferredFloor && currentProposalId == null && ownsFloorPlayback(deferredFloor) ? deferredFloor : null;
  }

  function canRetryFloorPlayback({ floor = null, owner = {} } = {}) {
    const target = floorRetryTarget();
    const refuse = reason => Object.freeze({ allowed: false, reason, retryable: false,
      runEpoch, committedFloorId, transitionId: target?.transitionId ?? null });
    if (!runEpoch || isTerminal()) return refuse("host-not-playable");
    if (!target || !ownsFloorPlayback(owner)) return refuse("stale-floor-owner");
    if (isBypassed(committedFloor?.floor ?? floor ?? target.previousFloor?.floor ?? null)) return refuse("floor-bypass");
    if (!(runtime.settings?.enabled || runtime.desiredEnabled)) return refuse("music-off");
    if (runtime.stopLatch) return refuse("user-stopped");
    if (runtime.userPaused) return refuse("user-paused");
    if (target.outcome === "selection-invalidated") return refuse("selection-invalidated");
    const pending = runtime.pendingPlayback;
    if (pending && !pendingBelongsToFloor(pending, target)) return refuse("foreign-attempt");
    const releasePending = runtime.releaseBlockedForRetry?.() === true
      || runtime.ioArbiter?.hasTimedOutIo === true;
    if (releasePending) return Object.freeze({
      allowed: true, reason: "release-pending", retryable: false,
      runEpoch, committedFloorId, transitionId: target.transitionId,
      reservationId: target.reservationId, attemptId: pending?.id ?? null
    });
    return Object.freeze({
      allowed: true,
      reason: pending?.state === "recoverable" ? "recoverable" : pending ? "in-flight" : "idle",
      retryable: true,
      runEpoch,
      committedFloorId,
      transitionId: target.transitionId,
      reservationId: target.reservationId,
      attemptId: pending?.id ?? null
    });
  }

  /**
   * Explicit (user-initiated) retry of the floor playback that the
   * exploration start is waiting for.
   *
   * Method 2: Audio3 replaces an existing attempt with a fresh request and
   * deadline, and coalesces duplicate taps only while that retry is in flight.
   * This adapter proves that the wait and any pending attempt belong to the
   * current Floor; it does not override user intent or the runtime's release
   * and source-ownership fences.
   */
  async function retryFloorPlayback({ owner = {}, floor = null, gesture = false, unlock = null, trigger = "floor-preparation-retry" } = {}) {
    const readiness = canRetryFloorPlayback({ floor, owner });
    const target = floorRetryTarget();
    if (!readiness.allowed) {
      const ownedPending = target && ownsFloorPlayback(owner) && pendingBelongsToFloor(runtime.pendingPlayback, target)
        ? runtime.pendingPlayback : null;
      reportFloorDiagnostic("retry-refused", {
        reason: readiness.reason, trigger, floor,
        runEpoch: owner.runEpoch ?? runEpoch, transitionId: owner.transitionId ?? target?.transitionId ?? null,
        playbackRequestId: ownedPending?.id ?? null,
        playbackAttemptId: ownedPending?.attempt ?? null
      });
      return Object.freeze({
        accepted: false, outcome: "REFUSED", reason: readiness.reason,
        attemptId: ownedPending?.id ?? null, joined: false
      });
    }
    if (typeof runtime.retryFloorPlayback !== "function") {
      reportFloorDiagnostic("retry-unavailable", { trigger, runEpoch, transitionId: target.transitionId });
      return Object.freeze({ accepted: false, outcome: "REFUSED", reason: "runtime-retry-unavailable", attemptId: null, joined: false });
    }
    const pendingBefore = runtime.pendingPlayback?.id ?? null;
    let result = null;
    try {
      result = await runtime.retryFloorPlayback({
        reservationId: target.reservationId,
        transitionId: target.transitionId,
        gesture: Boolean(gesture),
        unlock,
        unlockPromise: null
      });
    } catch (error) {
      reportFloorDiagnostic("retry-error", { trigger, runEpoch: target.runEpoch, transitionId: target.transitionId,
        playbackRequestId: pendingBefore, message: String(error?.message || error).slice(0, 80) });
      return Object.freeze({ accepted: false, outcome: "REFUSED", reason: "start-refused", attemptId: pendingBefore, joined: false });
    }
    // The floor owner may have been cancelled, superseded or replaced while
    // the runtime released the old attempt. Never publish that late result.
    if (floorRetryTarget() !== target || !ownsFloorPlayback(owner)) {
      reportFloorDiagnostic("retry-late-rejected", { trigger, runEpoch: target.runEpoch,
        transitionId: target.transitionId, playbackRequestId: result?.attemptId ?? null });
      return Object.freeze({ accepted: false, outcome: "CANCELLED", reason: "stale-floor-owner",
        attemptId: result?.attemptId ?? pendingBefore, joined: false });
    }
    const accepted = result?.outcome === "STARTED" || result?.outcome === "JOINED";
    lastHostOutcome = accepted ? "WAITING"
      : result?.outcome === "REFUSED" ? "FAILED" : lastHostOutcome;
    reportFloorDiagnostic(accepted ? "retry-accepted" : "retry-refused", {
      trigger, runEpoch, transitionId: target.transitionId, generationRequestId: target.generationRequestId,
      committedFloorId, reservationId: target.reservationId,
      playbackRequestId: result?.attemptId ?? null, previousRequestId: pendingBefore,
      reason: result?.reason ?? null, gesture: Boolean(gesture),
      started: result?.outcome === "STARTED", joined: result?.outcome === "JOINED"
    });
    publishPolicy();
    return Object.freeze({
      accepted,
      outcome: result?.outcome || "REFUSED",
      reason: result?.reason ?? null,
      attemptId: result?.attemptId ?? pendingBefore,
      joined: result?.outcome === "JOINED",
      releasePending: readiness.reason === "release-pending"
    });
  }

  /**
   * Wait-specific automatic recovery.
   *
   * Unlike `retryPending()` (the legacy generic recovery entry used outside an
   * exploration wait), this entry never asks the runtime to plan a new track
   * or a new request when no attempt exists. It either continues the existing
   * recoverable request, resumes the already-live handle, or refuses with a
   * classified outcome. The result object is explicit so a refusal can never
   * be treated as success by a truthiness check.
   */
  async function autoRecoverFloorPlayback({ owner = {}, floor = null, trigger = "visibility" } = {}) {
    const target = floorRetryTarget();
    const pending = runtime.pendingPlayback;
    const ownedPending = ownsFloorPlayback(owner) && pendingBelongsToFloor(pending, target) ? pending : null;
    const result = (handled, outcome, reason) => Object.freeze({
      handled, outcome, reason, runEpoch, committedFloorId,
      transitionId: target?.transitionId ?? null,
      reservationId: target?.reservationId ?? null,
      attemptId: ownedPending?.id ?? null
    });
    if (!runEpoch || isTerminal()) return result(false, "REFUSED", "host-not-playable");
    if (!target || !ownsFloorPlayback(owner)) return result(false, "REFUSED", "stale-floor-owner");
    if (isBypassed(committedFloor?.floor ?? floor ?? target.previousFloor?.floor ?? null)) {
      return result(false, "REFUSED", "floor-bypass");
    }
    if (!(runtime.settings?.enabled || runtime.desiredEnabled)) return result(false, "REFUSED", "music-off");
    if (runtime.stopLatch) return result(false, "REFUSED", "user-stopped");
    if (runtime.userPaused) return result(false, "REFUSED", "user-paused");
    if (target.outcome === "selection-invalidated") return result(false, "REFUSED", "selection-invalidated");
    if (pending) {
      if (!ownedPending) return result(false, "REFUSED", "foreign-attempt");
      if (pending.state === "recoverable") {
        if (pending.waitingReason === "WAITING_FOR_USER") {
          return result(false, "REFUSED", "gesture-required");
        }
        const continued = typeof runtime.continueRecoverableFloorAttempt === "function"
          && runtime.continueRecoverableFloorAttempt(target.reservationId, target.transitionId) === true;
        reportFloorDiagnostic(continued ? "auto-recover-continued" : "auto-recover-refused", {
          trigger, runEpoch, transitionId: target.transitionId,
          reservationId: target.reservationId == null ? null : String(target.reservationId),
          playbackRequestId: pending.id, playbackAttemptId: pending.attempt,
          reason: continued ? "recoverable" : "not-continuable"
        });
        return continued
          ? result(true, "CONTINUED", "recoverable-attempt")
          : result(false, "REFUSED", "not-continuable");
      }
      if (pending.state === "loading" || pending.state === "waiting") {
        // The existing request is still alive; an automatic event observes it
        // instead of creating a parallel one.
        return result(true, "JOINED", "existing-attempt");
      }
      return result(false, "REFUSED", "attempt-failed");
    }
    const handle = runtime.handle;
    if (!handle || !runtime.isHandleAlive?.(handle)) {
      return result(false, "NOTHING_TO_RESUME", "no-live-attempt");
    }
    const playbackTarget = floorPlaybackTarget(target);
    if (floorSourceRevisionChanged(playbackTarget)) return result(false, "REFUSED", "candidate-revision-changed");
    if (!activeSourceMatchesFloor(playbackTarget)) return result(false, "REFUSED", "foreign-attempt");
    let resumed = false;
    try {
      resumed = await runtime.resumeActiveHandle({ handle, trigger: String(trigger), gesture: false }) === true;
    } catch {
      resumed = false;
    }
    if (floorRetryTarget() !== target || !ownsFloorPlayback(owner)) {
      return result(false, "CANCELLED", "stale-floor-owner");
    }
    reportFloorDiagnostic(resumed ? "auto-recover-resumed" : "auto-recover-refused", {
      trigger, runEpoch, transitionId: target.transitionId,
      reservationId: target.reservationId == null ? null : String(target.reservationId),
      reason: resumed ? "live-handle" : "resume-refused"
    });
    return resumed
      ? result(true, "CONTINUED", "live-handle")
      : result(false, "REFUSED", "resume-refused");
  }

  function retryPending({ floor = null, gesture = false, unlock = null, trigger = "host-recovery" } = {}) {
    const recover = typeof runtime.recoverFromHost === "function"
      ? unlockPromise => {
        if (!gesture && runtime.pendingPlayback?.waitingReason === "WAITING_FOR_USER") return false;
        if (gesture && deferredFloor && !runtime.pendingPlayback) {
          return runtime.retryCommittedFloorPlayback?.(deferredFloor.reservationId, { unlock, unlockPromise })
            ?? runtime.recoverFromHost({ trigger, gesture, unlock, unlockPromise });
        }
        return runtime.recoverFromHost({ trigger, gesture, unlock, unlockPromise });
      }
      : typeof runtime.retryPendingPlayback === "function"
        ? () => runtime.retryPendingPlayback()
        : null;
    if (!canRecover({ floor, trigger }) || !recover) {
      return Object.freeze({ outcome: "CANCELLED", reason: "host-not-playable" });
    }
    let unlockPromise = null;
    if (gesture && typeof unlock === "function") {
      try { unlockPromise = Promise.resolve(unlock()); } catch (error) { unlockPromise = Promise.reject(error); }
    }
    const retry = recover(unlockPromise);
    return unlockPromise ? Promise.allSettled([unlockPromise, retry]).then(results => results[1].status === "fulfilled" ? results[1].value : false) : retry;
  }

  function isRunCurrent(candidateRunEpoch) {
    return Number(candidateRunEpoch) === runEpoch && runEpoch > 0 && !isTerminal();
  }

  function enterTerminal(phase = "title") {
    hostPhase = normalizePhase(phase);
    if (!isTerminal()) hostPhase = "title";
    clearStartupGrace();
    runStartupGraceEligible = false;
    for (const proposal of proposals.values()) {
      runtime.discardFloorNavigationReservation?.(proposal.navigationReservationId, `host-${hostPhase}`);
    }
    currentProposalId = null;
    proposals.clear();
    if (deferredFloor) runtime.cancelCommittedFloorPlayback?.(deferredFloor.reservationId, deferredFloor.transitionId);
    deferredFloor = null;
    bypass = null;
    bypassReservation = null;
    lastHostOutcome = null;
    // stopAll() fences pending starts synchronously before cleanup awaits.
    syncRuntimeFacts();
    const stopping = runtime.stopAll?.({ reason: `host-${hostPhase}` }) || Promise.resolve();
    resetScenePolicy();
    runtime.setUserPaused?.(false);
    publishBypass();
    publishPolicy();
    return stopping;
  }

  function setPhaseAndReconcile(phase) {
    return setPhase(phase);
  }

  syncRuntimeFacts();

  return Object.freeze({
    snapshot,
    policySnapshot,
    reconcilePolicy: publishPolicy,
    beginRun,
    setPhase: setPhaseAndReconcile,
    isRunCurrent,
    isBypassed,
    setBypass,
    clearBypassForUserAction,
    proposeFloorTransition,
    prefetchFloorTransition,
    bindFloorGeneration,
    updateFloorTransitionProposal,
    releaseFloorTransition,
    abortFloorTransition,
    commitFloorTransition,
    continueWithGameBgm,
    floorCommitted,
    ownsFloorPlayback,
    floorPlaybackReadiness,
    finishFloorPlayback,
    waitForDeferredFloorSourceMetadata,
    settleDeferredFloorAfterCommit,
    abandonDeferredFloorPlayback,
    cancelFloorPlayback,
    sameFloorRegenerated,
    enterMusicUI,
    leaveMusicUI,
    updateHostFacts,
    notifyPlaybackDemand,
    notifyShortRecovery,
    canRecover,
    retryPending,
    canRetryFloorPlayback,
    retryFloorPlayback,
    autoRecoverFloorPlayback,
    enterTerminal,
    currentFloorOwner
  });
}

export function musicControlOutcome({ requestedEnabled = null, result = null, snapshot = {} } = {}) {
  if (snapshot.resume?.status === "WAITING_FOR_RESOURCE") return "WAITING_FOR_RESOURCE";
  if (requestedEnabled === false) return "OFF";
  const explicit = typeof result === "string" ? result : result?.outcome;
  if (HOST_OUTCOMES.has(String(explicit || ""))) return String(explicit);
  // A loading outcome is attached to the current request. The top-level
  // snapshot value is only a last observation and must not outlive a newer
  // boolean compatibility result.
  if (snapshot.loading?.waitingReason === "WAITING_FOR_USER") return "WAITING_FOR_USER";
  const hostOutcome = snapshot.loading?.hostOutcome;
  if (HOST_OUTCOMES.has(String(hostOutcome || ""))) return String(hostOutcome);
  if (snapshot.resume?.status === "WAITING_FOR_USER") return "WAITING_FOR_USER";
  if (snapshot.loading?.state === "recoverable") {
    return snapshot.loading?.waitingReason === "WAITING_FOR_USER" ? "WAITING_FOR_USER" : "WAITING_FOR_SOURCE";
  }
  if (snapshot.loading) return snapshot.loading?.waitingReason === "WAITING_FOR_USER" ? "WAITING_FOR_USER" : "WAITING";
  if (result === false) return snapshot.lastError ? "FAILED" : "CANCELLED";
  if (result === true) {
    if (snapshot.playing === true) return "COMMITTED";
    if (snapshot.handle && snapshot.playing === false) return "PREPARED";
    return "CANCELLED";
  }
  if (snapshot.playing === true) return "COMMITTED";
  if (snapshot.handle && snapshot.playing === false) return "PREPARED";
  if (HOST_OUTCOMES.has(String(snapshot.hostOutcome || ""))) return String(snapshot.hostOutcome);
  return "CANCELLED";
}

export function musicLoadingBlocksGameInput(loading) {
  if (!loading?.modal) return false;
  return !(loading.hostOutcome === "WAITING" && loading.modalOwnerId == null);
}

export function musicControlOutcomeMessage(outcome) {
  switch (String(outcome || "")) {
    case "COMMITTED": return t("music.outcome.committed");
    case "PREPARED": return t("music.outcome.prepared");
    case "WAITING_FOR_SOURCE":
    case "WAITING": return t("music.outcome.waiting-source");
    case "WAITING_FOR_USER": return t("music.outcome.waiting-user");
    case "WAITING_FOR_RESOURCE": return t("music.outcome.waiting-resource");
    case "OFF": return t("music.outcome.off");
    case "BYPASSED": return t("music.outcome.bypassed");
    case "FAILED": return t("music.outcome.failed");
    case "CANCELLED":
    case "SUPERSEDED": return "";
    default: return t("music.outcome.checking");
  }
}
