export const STALE_RUNTIME = "STALE_RUNTIME";
export const RUNTIME_METADATA_PATH = "./__runtime";

function validBuildId(value) {
  return typeof value === "string" && /^[a-f0-9]{64}$/u.test(value);
}

export async function getRuntimeBuildInfo({
  runtimeBuildId,
  serviceWorkerBuildId = null,
  pendingServiceWorkerBuildId = null,
  modSetHash = null,
  bundledCatalogGeneratedAt = null,
  fetchImpl = globalThis.fetch,
  metadataPath = RUNTIME_METADATA_PATH,
  baseUrl = globalThis.location?.href || "http://localhost/",
  now = Date.now,
  random = Math.random
} = {}) {
  let serverRuntimeBuildId = null;
  let serverMetadataError = null;
  let serverMetadataStatus = null;
  let distributionAvailable = null;

  if (typeof fetchImpl === "function") {
    try {
      const url = new URL(metadataPath, baseUrl);
      // A unique URL also avoids a hit in an older Service Worker that does
      // not yet know to make this metadata route network-only.
      url.searchParams.set("_", `${now()}-${random().toString(36).slice(2)}`);
      const response = await fetchImpl(url.toString(), {
        cache: "no-store",
        credentials: "same-origin",
        headers: { Accept: "application/json" }
      });
      serverMetadataStatus = response?.status ?? null;
      if (!response?.ok) throw new Error(`runtime metadata request failed (${response?.status ?? "no response"})`);
      const payload = await response.json();
      if (!validBuildId(payload?.buildId)) throw new Error("runtime metadata returned an invalid buildId");
      serverRuntimeBuildId = payload.buildId;
      distributionAvailable = typeof payload.distributionAvailable === "boolean" ? payload.distributionAvailable : null;
    } catch (error) {
      serverMetadataError = String(error?.message || error);
    }
  } else {
    serverMetadataError = "fetch is unavailable";
  }

  const loadedVsServer = serverRuntimeBuildId === null
    ? null
    : serverRuntimeBuildId !== runtimeBuildId;
  const loadedVsServiceWorker = validBuildId(serviceWorkerBuildId)
    ? serviceWorkerBuildId !== runtimeBuildId
    : null;
  const loadedVsPendingServiceWorker = validBuildId(pendingServiceWorkerBuildId)
    ? pendingServiceWorkerBuildId !== runtimeBuildId
    : null;
  const comparisons = [loadedVsServer, loadedVsServiceWorker, loadedVsPendingServiceWorker];
  const mismatch = comparisons.some(value => value === true)
    ? true
    : comparisons.some(value => value !== null)
      ? false
      : null;

  return Object.freeze({
    status: mismatch === true ? STALE_RUNTIME : mismatch === false ? "CURRENT" : "UNAVAILABLE",
    runtimeBuildId: validBuildId(runtimeBuildId) ? runtimeBuildId : null,
    serverRuntimeBuildId,
    serviceWorkerBuildId: validBuildId(serviceWorkerBuildId) ? serviceWorkerBuildId : null,
    pendingServiceWorkerBuildId: validBuildId(pendingServiceWorkerBuildId) ? pendingServiceWorkerBuildId : null,
    modSetHash: typeof modSetHash === "string" ? modSetHash : null,
    bundledCatalogGeneratedAt: typeof bundledCatalogGeneratedAt === "string" ? bundledCatalogGeneratedAt : null,
    mismatch,
    mismatches: Object.freeze({ loadedVsServer, loadedVsServiceWorker, loadedVsPendingServiceWorker }),
    serverMetadataError, serverMetadataStatus, distributionAvailable
  });
}

export function createStaleRuntimeError(provenance) {
  const error = new Error(
    `${STALE_RUNTIME}: loaded=${provenance?.runtimeBuildId || "unknown"}, `
      + `server=${provenance?.serverRuntimeBuildId || "unknown"}, `
      + `serviceWorker=${provenance?.serviceWorkerBuildId || "unknown"}`
  );
  error.name = "StaleRuntimeError";
  error.code = STALE_RUNTIME;
  error.runtimeProvenance = provenance || null;
  return error;
}

export function isStaleRuntimeError(error) {
  return error?.code === STALE_RUNTIME;
}
