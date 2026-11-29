const DEFAULT_MAX_DIAGNOSTICS = 32;

function finiteNumber(value) {
  return Number.isFinite(Number(value)) ? Number(value) : null;
}

function cloneDiagnosticValue(value, depth = 0) {
  if (depth > 4 || value === null || value === undefined) return value ?? null;
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return value;
  if (Array.isArray(value)) return value.slice(0, 32).map(item => cloneDiagnosticValue(item, depth + 1));
  if (typeof value !== "object") return String(value);
  const result = {};
  for (const [key, item] of Object.entries(value).slice(0, 64)) {
    if (typeof item === "function" || typeof item === "symbol") continue;
    result[key] = cloneDiagnosticValue(item, depth + 1);
  }
  return result;
}

function normalizeError(error) {
  if (error instanceof Error) {
    return {
      name: String(error.name || "Error"),
      message: String(error.message || error),
      stack: String(error.stack || "")
    };
  }
  return {
    name: String(error?.name || "Error"),
    message: String(error?.message || error || "Unknown frame error"),
    stack: String(error?.stack || "")
  };
}

function errorKey(error, metadata, stage) {
  const normalized = normalizeError(error);
  return String(metadata.faultKey || [
    metadata.scopeKey || "default",
    metadata.kind || "core",
    stage,
    metadata.optionalLayer || "",
    metadata.resourceIdentity || metadata.visualIdentity || "",
    normalized.name,
    normalized.message
  ].join("|"));
}

function copySnapshot(value) {
  return cloneDiagnosticValue(value);
}

function stableScopeValue(value, depth = 0) {
  if (depth > 4 || value === null || value === undefined) return value ?? null;
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") return value;
  if (Array.isArray(value)) return value.slice(0, 32).map(item => stableScopeValue(item, depth + 1));
  if (typeof value !== "object") return String(value);
  return Object.fromEntries(Object.keys(value).sort().slice(0, 64).map(key => [key, stableScopeValue(value[key], depth + 1)]));
}

function scopeKeyFor(identity) {
  const normalized = stableScopeValue(identity);
  return typeof normalized === "string" ? normalized : JSON.stringify(normalized);
}

/**
 * Owns frame-stage state, bounded diagnostics, and optional visual circuit
 * breakers.  It deliberately has no DOM dependency so browser seams and
 * failure-path regressions can be exercised by node tests.
 */
export function createFrameFaultController({
  now = () => Date.now(),
  maxDiagnostics = DEFAULT_MAX_DIAGNOSTICS
} = {}) {
  const diagnostics = [];
  const diagnosticsByKey = new Map();
  const scopeFaults = new Map();
  const scopeCriticalQuarantines = new Map();
  let currentScopeIdentity = "default";
  let currentScopeKey = scopeKeyFor(currentScopeIdentity);
  scopeFaults.set(currentScopeKey, new Map());
  scopeCriticalQuarantines.set(currentScopeKey, new Map());
  let currentStage = "idle";
  let currentContext = {};
  let frame = 0;
  let safeState = null;

  function currentScopeFaults() {
    let faults = scopeFaults.get(currentScopeKey);
    if (!faults) {
      faults = new Map();
      scopeFaults.set(currentScopeKey, faults);
    }
    return faults;
  }

  function currentScopeQuarantines() {
    let quarantines = scopeCriticalQuarantines.get(currentScopeKey);
    if (!quarantines) {
      quarantines = new Map();
      scopeCriticalQuarantines.set(currentScopeKey, quarantines);
    }
    return quarantines;
  }

  function currentScope() {
    return {
      scopeKey: currentScopeKey,
      identity: copySnapshot(currentScopeIdentity)
    };
  }

  function beginScope(identity = "default") {
    const nextKey = scopeKeyFor(identity);
    if (nextKey !== currentScopeKey) {
      // A handoff starts a new fault lifetime. Discarding the previous scope
      // here prevents a map breaker from becoming an application lifetime
      // breaker and keeps scope storage bounded by the active scope.
      scopeFaults.delete(currentScopeKey);
      scopeCriticalQuarantines.delete(currentScopeKey);
      currentScopeIdentity = copySnapshot(identity);
      currentScopeKey = nextKey;
    }
    currentScopeFaults();
    return currentScope();
  }

  function resetScope(identity = currentScopeKey) {
    const key = typeof identity === "object" && identity?.scopeKey
      ? String(identity.scopeKey)
      : scopeKeyFor(identity);
    if (key === currentScopeKey) {
      scopeFaults.set(currentScopeKey, new Map());
      scopeCriticalQuarantines.set(currentScopeKey, new Map());
    } else {
      scopeFaults.delete(key);
      scopeCriticalQuarantines.delete(key);
    }
    return currentScope();
  }

  function setStage(stage, context = {}) {
    currentStage = String(stage || "unknown");
    currentContext = copySnapshot(context) || {};
    return currentStage;
  }

  function beginFrame(frameNumber = frame + 1) {
    frame = Number.isFinite(Number(frameNumber)) ? Number(frameNumber) : frame + 1;
    currentStage = "frame";
    currentContext = {};
    return frame;
  }

  function record(error, metadata = {}) {
    const normalized = normalizeError(error);
    const stage = String(metadata.stage || currentStage || "unknown");
    const context = {
      ...currentContext,
      ...copySnapshot(metadata),
      scopeKey: currentScopeKey,
      scopeIdentity: copySnapshot(currentScopeIdentity)
    };
    const faultKey = errorKey(error, context, stage);
    const seenAt = now();
    const existing = diagnosticsByKey.get(faultKey);
    if (existing) {
      existing.occurrences += 1;
      existing.lastSeenAt = seenAt;
      existing.lastFrame = frame;
      return { diagnostic: copySnapshot(existing), isNew: false };
    }

    const diagnostic = {
      id: `frame-fault-${diagnostics.length + 1}`,
      faultKey,
      kind: String(context.kind || "core"),
      stage,
      frame,
      firstSeenAt: seenAt,
      lastSeenAt: seenAt,
      lastFrame: frame,
      occurrences: 1,
      generationType: copySnapshot(context.generationType),
      generationKey: context.generationKey == null ? null : String(context.generationKey),
      seed: finiteNumber(context.seed),
      floor: finiteNumber(context.floor),
      mapIdentity: copySnapshot(context.mapIdentity),
      visualIdentity: context.visualIdentity == null ? null : String(context.visualIdentity),
      resourceIdentity: context.resourceIdentity == null ? null : String(context.resourceIdentity),
      optionalLayer: context.optionalLayer == null ? null : String(context.optionalLayer),
      scopeKey: currentScopeKey,
      scopeIdentity: copySnapshot(currentScopeIdentity),
      faultPolicy: context.faultPolicy == null ? null : String(context.faultPolicy),
      fallbackUsed: context.fallbackUsed === true,
      quarantinedResource: context.quarantinedResource == null ? null : String(context.quarantinedResource),
      errorName: normalized.name,
      errorMessage: normalized.message,
      errorStack: normalized.stack
    };
    diagnostics.push(diagnostic);
    diagnosticsByKey.set(faultKey, diagnostic);
    while (diagnostics.length > Math.max(1, Number(maxDiagnostics) || DEFAULT_MAX_DIAGNOSTICS)) {
      const removed = diagnostics.shift();
      if (removed) diagnosticsByKey.delete(removed.faultKey);
    }
    return { diagnostic: copySnapshot(diagnostic), isNew: true };
  }

  function runOptional(layer, callback, metadata = {}) {
    const layerKey = String(layer || "optional");
    const disabled = currentScopeFaults().get(layerKey);
    if (disabled) {
      return {
        ok: false,
        skipped: true,
        layer: layerKey,
        diagnostic: copySnapshot(disabled.diagnostic)
      };
    }
    setStage(metadata.stage || layerKey, {
      ...metadata,
      kind: "optional-visual",
      optionalLayer: layerKey
    });
    try {
      return { ok: true, skipped: false, layer: layerKey, value: callback() };
    } catch (error) {
      const result = record(error, {
        ...metadata,
        kind: "optional-visual",
        optionalLayer: layerKey,
        stage: metadata.stage || layerKey,
        faultPolicy: "quarantine-layer",
        fallbackUsed: false,
        quarantinedResource: metadata.resourceIdentity || layerKey
      });
      currentScopeFaults().set(layerKey, { diagnostic: result.diagnostic });
      return {
        ok: false,
        skipped: false,
        layer: layerKey,
        error,
        diagnostic: result.diagnostic,
        isNew: result.isNew,
        disabled: true
      };
    }
  }

  function runCritical(layer, callback, fallback, metadata = {}) {
    const layerKey = String(layer || "critical-visual");
    const quarantineKey = metadata.quarantineKey == null
      ? metadata.resourceIdentity == null ? null : `${layerKey}:${String(metadata.resourceIdentity)}`
      : String(metadata.quarantineKey);
    const quarantined = quarantineKey ? currentScopeQuarantines().get(quarantineKey) : null;
    setStage(metadata.stage || layerKey, {
      ...metadata,
      kind: "gameplay-critical-visual",
      optionalLayer: layerKey
    });

    const runFallback = ({ error = null, diagnostic, isNew = false, quarantinedHit = false } = {}) => {
      try {
        return {
          ok: false,
          fallbackUsed: true,
          quarantined: quarantinedHit,
          layer: layerKey,
          error,
          diagnostic: copySnapshot(diagnostic),
          isNew,
          value: typeof fallback === "function" ? fallback(error) : undefined
        };
      } catch (fallbackError) {
        const fallbackResult = record(fallbackError, {
          ...metadata,
          kind: "gameplay-critical-fallback",
          optionalLayer: layerKey,
          stage: `${metadata.stage || layerKey}:fallback`,
          faultPolicy: "safe-state",
          fallbackUsed: true,
          faultKey: `${diagnostic.faultKey}:fallback`
        });
        safeState = {
          active: true,
          faultKey: fallbackResult.diagnostic.faultKey,
          stage: fallbackResult.diagnostic.stage,
          enteredAt: fallbackResult.diagnostic.lastSeenAt,
          reason: fallbackResult.diagnostic.errorMessage
        };
        return {
          ok: false,
          fatal: true,
          fallbackUsed: false,
          quarantined: quarantinedHit,
          layer: layerKey,
          error,
          fallbackError,
          diagnostic: copySnapshot(diagnostic),
          fallbackDiagnostic: fallbackResult.diagnostic,
          isNew: isNew || fallbackResult.isNew,
          safeState: copySnapshot(safeState)
        };
      }
    };

    if (quarantined) return runFallback({
      diagnostic: quarantined.diagnostic,
      quarantinedHit: true
    });

    try {
      return { ok: true, fallbackUsed: false, layer: layerKey, value: callback() };
    } catch (error) {
      const result = record(error, {
        ...metadata,
        kind: "gameplay-critical-visual",
        optionalLayer: layerKey,
        stage: metadata.stage || layerKey,
        faultPolicy: quarantineKey ? "quarantine-resource" : "fallback",
        fallbackUsed: true,
        quarantinedResource: quarantineKey
      });
      if (quarantineKey) currentScopeQuarantines().set(quarantineKey, { diagnostic: result.diagnostic });
      return runFallback({ error, diagnostic: result.diagnostic, isNew: result.isNew });
    }
  }

  function markCoreFailure(error, metadata = {}) {
    const result = record(error, { ...metadata, kind: metadata.kind || "core" });
    safeState = {
      active: true,
      faultKey: result.diagnostic.faultKey,
      stage: result.diagnostic.stage,
      enteredAt: result.diagnostic.lastSeenAt,
      reason: result.diagnostic.errorMessage
    };
    return { ...result, safeState: copySnapshot(safeState) };
  }

  function clearSafeState() {
    safeState = null;
  }

  function isOptionalLayerDisabled(layer) {
    return currentScopeFaults().has(String(layer || "optional"));
  }

  function snapshot() {
    const lastFault = diagnostics.at(-1) || null;
    return {
      frame,
      scopeKey: currentScopeKey,
      scopeIdentity: copySnapshot(currentScopeIdentity),
      stage: currentStage,
      safeState: copySnapshot(safeState),
      lastFault: copySnapshot(lastFault),
      disabledOptionalLayers: [...currentScopeFaults().keys()],
      quarantinedCriticalResources: [...currentScopeQuarantines().keys()],
      diagnostics: diagnostics.map(copySnapshot)
    };
  }

  return Object.freeze({
    beginScope,
    resetScope,
    currentScope,
    beginFrame,
    setStage,
    record,
    runOptional,
    runCritical,
    markCoreFailure,
    clearSafeState,
    isOptionalLayerDisabled,
    currentStage: () => currentStage,
    currentContext: () => copySnapshot(currentContext),
    snapshot
  });
}

/**
 * Balances one drawing boundary even when the callback throws. Callers use
 * this at layer/batch/entity granularity; it is intentionally not a per-tile
 * helper so hot render loops do not acquire a save/restore pair per cell.
 */
export function withCanvasState(context, callback) {
  if (!context || typeof context.save !== "function" || typeof context.restore !== "function") {
    throw new TypeError("canvas context with save/restore is required");
  }
  if (typeof callback !== "function") throw new TypeError("canvas state callback is required");
  context.save();
  try {
    return callback();
  } finally {
    context.restore();
  }
}

/**
 * Runs one frame and guarantees that the next frame is scheduled even when
 * the frame body or its diagnostic handler throws.  A fallback scheduler is
 * used only when requestAnimationFrame itself cannot be scheduled.
 */
export function createFrameRunner({
  schedule,
  fallbackSchedule = callback => setTimeout(callback, 0),
  onFrame,
  onFrameError = () => {},
  onScheduleError = () => {}
} = {}) {
  if (typeof schedule !== "function") throw new TypeError("frame schedule is required");
  if (typeof onFrame !== "function") throw new TypeError("frame callback is required");

  function report(error) {
    try { onScheduleError(error); } catch { /* keep the scheduler alive */ }
  }

  function scheduleNext(run) {
    try {
      schedule(run);
      return true;
    } catch (error) {
      report(error);
      try {
        if (typeof fallbackSchedule !== "function") return false;
        fallbackSchedule(run);
        return true;
      } catch (fallbackError) {
        report(fallbackError);
        return false;
      }
    }
  }

  function run(now) {
    try {
      onFrame(now);
    } catch (error) {
      try { onFrameError(error); } catch (handlerError) { report(handlerError); }
    } finally {
      scheduleNext(run);
    }
  }

  return Object.freeze({
    run,
    start() { return scheduleNext(run); },
    scheduleNext() { return scheduleNext(run); }
  });
}

/**
 * Checks the materialization boundary used before a world may enter the
 * playing screen.  The ready flag is checked separately from the structural
 * prerequisites so createFloor can validate before publishing readiness.
 */
export function validateFloorHandoff({
  map = null,
  player = null,
  enemies = null,
  stairs = null,
  flow = null,
  requireReady = true
} = {}) {
  const missing = [];
  const mapReady = Boolean(map
    && Array.isArray(map.grid)
    && map.grid.length > 0
    && Number.isInteger(map.width)
    && map.width > 0
    && Number.isInteger(map.height)
    && map.height > 0
    && map.visual
    && map.accessibleFloorMask
    && Number.isFinite(map.accessibleFloorCount));
  if (!mapReady) missing.push("map");

  const playerReady = Boolean(player
    && Number.isFinite(Number(player.x))
    && Number.isFinite(Number(player.y))
    && Number.isFinite(Number(player.hp))
    && Number.isFinite(Number(player.maxHp)));
  if (!playerReady) missing.push("player");

  const hudReady = Boolean(playerReady && Array.isArray(enemies) && stairs
    && Number.isFinite(Number(stairs.x))
    && Number.isFinite(Number(stairs.y))
    && typeof stairs.active === "boolean");
  if (!hudReady) missing.push("hud");

  if (!flow) missing.push("flow");
  if (requireReady && map?.floorGenerationReady !== true) missing.push("floorGenerationReady");
  return {
    ready: missing.length === 0,
    missing,
    mapReady,
    playerReady,
    hudReady,
    flowReady: Boolean(flow),
    floorGenerationReady: map?.floorGenerationReady === true
  };
}
