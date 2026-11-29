export const FM07_ATLAS_DOCTOR_GLOBAL = "__FM07_ATLAS_FALLBACK_DOCTOR__";

const PRIMARY_REASONS = Object.freeze([
  "ATLAS_ENTRY_MISSING",
  "IMAGE_NOT_REGISTERED",
  "IMAGE_NOT_LOADED",
  "IMAGE_NOT_DECODED",
  "ZERO_DIMENSION",
  "CACHE_MISS",
  "URI_RESOLVE_MISMATCH",
  "DRAW_EXCEPTION",
  "UNKNOWN"
]);

export function classifyAtlasFallbackReason(signals = {}) {
  if (signals.drawException) return "DRAW_EXCEPTION";
  if (signals.atlasEntryPresent === false) return "ATLAS_ENTRY_MISSING";
  if (signals.registryPresent === false) return "IMAGE_NOT_REGISTERED";
  if (signals.urlMismatch === true) return "URI_RESOLVE_MISMATCH";
  if (signals.loadState === "failed" || signals.mediaState === "failed") return "IMAGE_NOT_LOADED";
  if (signals.loadState === "pending" || signals.loadState === "loading"
    || (signals.complete === false && signals.loadState !== "loaded")) return "IMAGE_NOT_LOADED";
  if (signals.decodeState === "pending" || signals.decodeState === "rejected") return "IMAGE_NOT_DECODED";
  if ((signals.complete === true || signals.loadState === "loaded" || signals.decodeState === "ready")
    && (Number(signals.naturalWidth) <= 0 || Number(signals.naturalHeight) <= 0)) return "ZERO_DIMENSION";
  if (signals.imagePresent === false && signals.cacheImagePresent === true && signals.decodeState === "ready") return "CACHE_MISS";
  if (signals.cacheEntryPresent === false && signals.imagePresent !== true) return "CACHE_MISS";
  return "UNKNOWN";
}

function liveContext(map, collector) {
  let state = null;
  try { state = globalThis.__yuDebug?.state || null; } catch { /* diagnostic only */ }
  const mapId = map?.generationType?.id
    || map?.mod3?.definition?.id
    || state?.map?.generationType?.id
    || null;
  const ready = map?.mod3Visual?.ready === true;
  const screen = state?.screen || null;
  const stage = !state?.map
    ? "startup"
    : screen === "playing" && ready
      ? "active"
      : screen === "playing"
        ? "active-transition"
        : screen || "map-start";
  return {
    mapId,
    stage: stage || collector.stage || "unknown",
    screen,
    mapStartIdentity: collector.mapStartIdentity || `${mapId || "unknown"}:${map?.seed ?? "unknown"}`,
    seed: map?.seed ?? null
  };
}

function identityKey(collector, map, snapshot) {
  const context = liveContext(map, collector);
  return JSON.stringify([
    collector.runLabel || "run",
    context.mapStartIdentity,
    context.mapId,
    snapshot.atlasKey || null,
    snapshot.imageKey || snapshot.rawUrl || snapshot.page || null
  ]);
}

function enabledCollector() {
  try {
    const collector = globalThis[FM07_ATLAS_DOCTOR_GLOBAL];
    if (!collector || collector.enabled !== true || !Array.isArray(collector.events)) return null;
    return collector;
  } catch {
    return null;
  }
}

function diagnosticSnapshot(resolver, detail) {
  try {
    return resolver?.fm07AtlasFallbackSnapshot?.(detail) || {};
  } catch (error) {
    return { snapshotError: String(error?.message || error) };
  }
}

export function recordAtlasFallbackDoctorEvent({
  resolver,
  map,
  detail = {},
  eventType = "fallback",
  reason = null,
  error = null
} = {}) {
  const collector = enabledCollector();
  if (!collector) return false;

  const snapshot = diagnosticSnapshot(resolver, detail);
  const context = liveContext(map, collector);
  const signals = {
    atlasEntryPresent: snapshot.atlasEntryPresent,
    registryPresent: snapshot.registryPresent,
    manifestPresent: snapshot.manifestPresent,
    cacheEntryPresent: snapshot.cacheEntryPresent,
    imagePresent: snapshot.imagePresent,
    cacheImagePresent: snapshot.cacheImagePresent,
    complete: snapshot.complete,
    naturalWidth: snapshot.naturalWidth,
    naturalHeight: snapshot.naturalHeight,
    loadState: snapshot.loadState,
    decodeState: snapshot.decodeState,
    loadLifecycle: snapshot.lifecycleStages || [],
    mediaState: detail.mediaState || null,
    urlMismatch: snapshot.urlMismatch === true,
    drawException: eventType === "draw-exception"
  };
  const primaryReason = reason || classifyAtlasFallbackReason(signals);
  const atlasKey = snapshot.atlasKey || detail.atlasId || null;
  const imageKey = snapshot.imageKey || null;
  const rawUrl = snapshot.rawUrl || null;
  const resolvedUrl = snapshot.resolvedUrl || null;
  const identity = identityKey(collector, map, { ...snapshot, atlasKey, imageKey, rawUrl, page: detail.page });
  const event = {
    eventType,
    timeMs: Number(globalThis.performance?.now?.() ?? Date.now()),
    frame: Number.isSafeInteger(collector.frame) ? collector.frame : null,
    stage: context.stage,
    screen: context.screen,
    mapId: context.mapId,
    mapStartIdentity: context.mapStartIdentity,
    mapSeed: context.seed,
    runLabel: collector.runLabel || "run",
    runtime: collector.runtime || "browser",
    buildIdentity: collector.buildIdentity || null,
    activeBackend: detail.primarySource === "atlas" ? "atlas" : null,
    atlasKey,
    page: detail.page && typeof detail.page === "object"
      ? String(detail.page.id || detail.page.page || "")
      : detail.page || null,
    imageKey,
    rawUrl,
    resolvedUrl,
    registryPresent: snapshot.registryPresent ?? null,
    manifestPresent: snapshot.manifestPresent ?? null,
    complete: snapshot.complete ?? null,
    naturalWidth: snapshot.naturalWidth ?? null,
    naturalHeight: snapshot.naturalHeight ?? null,
    imagePresent: signals.imagePresent ?? null,
    cacheImagePresent: signals.cacheImagePresent ?? null,
    loadState: snapshot.loadState || "unknown",
    decodeState: snapshot.decodeState || "unknown",
    loadLifecycle: signals.loadLifecycle,
    mediaState: detail.mediaState || null,
    reason: primaryReason,
    signals,
    fallbackCount: Number(detail.fallbackCount) || 0,
    identityKey: identity,
    tile: detail.tile || null,
    error: error ? String(error?.message || error) : null
  };

  const maximum = Number.isSafeInteger(collector.maximumEvents) && collector.maximumEvents > 0
    ? collector.maximumEvents
    : 250000;
  if (collector.events.length >= maximum) {
    collector.droppedEvents = (Number(collector.droppedEvents) || 0) + 1;
    return false;
  }
  if (!(collector.failedIdentityKeys instanceof Set)) collector.failedIdentityKeys = new Set();
  if (!(collector.recoveredIdentityKeys instanceof Set)) collector.recoveredIdentityKeys = new Set();
  if (!(collector.stackKeys instanceof Set)) collector.stackKeys = new Set();

  if (eventType === "fallback" || eventType === "draw-exception") collector.failedIdentityKeys.add(identity);
  if (eventType === "recovery") collector.recoveredIdentityKeys.add(identity);

  const stackKey = `${identity}|${primaryReason}`;
  if (collector.stackKeys.size < 32 && !collector.stackKeys.has(stackKey)) {
    collector.stackKeys.add(stackKey);
    event.stack = new Error("FM-07 Atlas fallback diagnostic sample").stack || null;
  }
  collector.events.push(event);
  return true;
}

export function recordAtlasRecoveryIfNeeded({ resolver, map, detail = {} } = {}) {
  const collector = enabledCollector();
  if (!collector || !(collector.failedIdentityKeys instanceof Set)) return false;
  const snapshot = diagnosticSnapshot(resolver, detail);
  const atlasKey = snapshot.atlasKey || detail.atlasId || null;
  const identity = identityKey(collector, map, {
    ...snapshot,
    atlasKey,
    imageKey: snapshot.imageKey || null,
    rawUrl: snapshot.rawUrl || null,
    page: detail.page
  });
  if (!collector.failedIdentityKeys.has(identity) || collector.recoveredIdentityKeys?.has(identity)) return false;
  return recordAtlasFallbackDoctorEvent({
    resolver,
    map,
    detail: { ...detail, ...snapshot, atlasId: atlasKey, primarySource: "atlas" },
    eventType: "recovery",
    reason: "ATLAS_DRAW_RECOVERED"
  });
}

export const ATLAS_FALLBACK_PRIMARY_REASONS = PRIMARY_REASONS;
