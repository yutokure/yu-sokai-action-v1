export function beginMod3VisualTransaction(map, candidate, { disposeVisual } = {}) {
  if (!map || !candidate) throw new TypeError("A map and MOD3 visual candidate are required");
  const generation = (Number(map.mod3VisualPrepareGeneration) || 0) + 1;
  const superseded = map.mod3VisualPending || null;
  map.mod3VisualPrepareGeneration = generation;
  candidate.prepareGeneration = generation;
  candidate.lifecycleState = "pending";
  map.mod3VisualPending = candidate;
  if (superseded && superseded !== candidate && superseded !== map.mod3Visual) disposeVisual?.(superseded);
  return generation;
}

export function isCurrentMod3VisualTransaction(map, candidate, generation) {
  return Boolean(map && candidate
    && map.mod3VisualPending === candidate
    && Number(map.mod3VisualPrepareGeneration) === Number(generation)
    && candidate.prepareGeneration === generation
    && candidate.disposed !== true);
}

export function failMod3VisualTransaction(map, candidate, generation, { disposeVisual } = {}) {
  const wasCurrent = isCurrentMod3VisualTransaction(map, candidate, generation);
  if (!wasCurrent || map.mod3Visual === candidate) return false;
  map.mod3VisualPending = null;
  disposeVisual?.(candidate);
  return true;
}

export function cancelMod3VisualTransaction(map, { disposeVisual } = {}) {
  if (!map) return null;
  map.mod3VisualPrepareGeneration = (Number(map.mod3VisualPrepareGeneration) || 0) + 1;
  const pending = map.mod3VisualPending || null;
  map.mod3VisualPending = null;
  map.mod3VisualReadyPromise = null;
  if (pending && pending !== map.mod3Visual) disposeVisual?.(pending);
  return pending;
}

/** Publish all map-owned visual state in one synchronous turn, then retire the old owner. */
export function commitMod3VisualTransaction(map, candidate, generation, mapState, {
  isCurrentMap,
  isCurrentRuntime,
  disposeVisual,
  disposeRenderChunks,
  onCleanupError
} = {}) {
  if (!isCurrentMod3VisualTransaction(map, candidate, generation)
    || candidate.ready !== true
    || !candidate.resolver
    || candidate.resolver.disposed === true
    || typeof isCurrentMap !== "function"
    || isCurrentMap(map) !== true
    || typeof isCurrentRuntime !== "function"
    || isCurrentRuntime(map, candidate.runtimeGeneration) !== true) return false;

  const previousVisual = map.mod3Visual || null;
  const previousChunks = map.renderChunks || null;
  Object.assign(map, {
    ...mapState,
    mod3Visual: candidate,
    mod3VisualPending: null
  });
  candidate.lifecycleState = "active";
  candidate.transactionState = null;

  const reportCleanupError = (error, owner) => {
    try { onCleanupError?.(error, { owner }); } catch { /* diagnostics cannot change a committed result */ }
  };
  if (previousChunks && previousChunks !== map.renderChunks) {
    try { disposeRenderChunks?.(previousChunks); } catch (error) { reportCleanupError(error, "render-chunks"); }
  }
  if (previousVisual && previousVisual !== candidate) {
    try { disposeVisual?.(previousVisual); } catch (error) { reportCleanupError(error, "visual"); }
  }
  // Publication is the transaction boundary. Retiring previous owners is
  // best-effort cleanup and must not turn a committed candidate into failure.
  return true;
}
