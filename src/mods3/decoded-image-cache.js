import { normalizeArchivePath } from "./zip-reader.js";

export const MOD3_DECODED_IMAGE_CACHE_MAX_BYTES = 128 * 1024 * 1024;
export const MOD3_DECODED_IMAGE_CACHE_MAX_ENTRIES = 64;

function abortError() {
  const error = new Error("Image acquisition was aborted");
  error.name = "AbortError";
  return error;
}

function waitWithAbort(promise, signal, onAbort = null) {
  if (!signal) return Promise.resolve(promise);
  return new Promise((resolve, reject) => {
    let settled = false;
    const cleanup = () => signal.removeEventListener?.("abort", handleAbort);
    const handleAbort = () => {
      if (settled) return;
      settled = true;
      cleanup();
      try { onAbort?.(); } catch { /* keep cancellation best-effort */ }
      reject(abortError());
    };
    signal.addEventListener?.("abort", handleAbort, { once: true });
    if (signal.aborted) {
      handleAbort();
    }
    Promise.resolve(promise).then(value => {
      if (signal.aborted) {
        handleAbort();
        return;
      }
      if (settled) return;
      settled = true;
      cleanup();
      resolve(value);
    }, error => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(error);
    });
  });
}

function registryGeneration(registry) {
  return Number.isFinite(registry?.generation) ? registry.generation : null;
}

function pendingSourceIsCurrent(entry) {
  if (entry.sourceRegistry?.disposed === true) return false;
  return entry.sourceGeneration === null
    || entry.sourceRegistry?.generation === entry.sourceGeneration;
}

function imageByteSize(image) {
  const width = Number(image?.naturalWidth || image?.width);
  const height = Number(image?.naturalHeight || image?.height);
  return Number.isSafeInteger(width) && width > 0
    && Number.isSafeInteger(height) && height > 0
    ? width * height * 4
    : 1024 * 1024;
}

function releaseImage(image) {
  if (!image) return;
  try { image.onload = null; image.onerror = null; image.onabort = null; } catch { /* ignore */ }
  try {
    if (typeof image.removeAttribute === "function") image.removeAttribute("src");
    else if ("src" in image) image.src = "";
  } catch { /* best-effort decoded-image release */ }
  try { image.close?.(); } catch { /* best-effort native release */ }
}

async function decodePackageImage(pack, path, ImageConstructor, { signal = null, onImageObservation = null } = {}) {
  const registry = pack?.assetRegistry;
  let url = null;
  const observe = (stage, image, error = null, state = {}) => {
    if (typeof onImageObservation !== "function") return;
    try { onImageObservation({ stage, image, url, rawUrl: path, error, ...state }); } catch { /* diagnostics never change image loading */ }
  };
  if (!registry?.url || !registry?.revoke) {
    const error = new Error("MOD image asset registry is unavailable");
    observe("load-rejected", null, error, { loadState: "failed", decodeState: "not-started" });
    throw error;
  }
  if (signal?.aborted) throw abortError();
  try {
    url = await registry.url(path);
  } catch (error) {
    observe("load-rejected", null, error, { loadState: "failed", decodeState: "not-started" });
    throw error;
  }
  let image = null;
  let urlReleased = false;
  let observationCleanup = () => {};
  let loadState = "pending";
  let decodeState = "not-started";
  let decodeSucceeded = false;
  const revokeUrl = () => {
    if (urlReleased) return;
    urlReleased = true;
    try { registry.revoke(path); } catch { /* URL may already have been released by registry disposal */ }
  };
  try {
    if (signal?.aborted) throw abortError();
    const ImageType = ImageConstructor || globalThis.Image;
    if (typeof ImageType !== "function") throw new Error("Image decoding is unavailable in this environment");
    image = new ImageType();
    observe("created", image, null, { loadState, decodeState });
    let loadReady = null;
    let loadFailed = null;
    if (typeof image.addEventListener === "function" && typeof onImageObservation === "function") {
      loadReady = () => {
        loadState = "loaded";
        observe("load-ready", image, null, { loadState, decodeState });
      };
      loadFailed = event => {
        loadState = "failed";
        observe("load-rejected", image, event?.error || new Error(`MOD image failed to load: ${path}`), { loadState, decodeState });
      };
      image.addEventListener("load", loadReady);
      image.addEventListener("error", loadFailed);
      observationCleanup = () => {
        image.removeEventListener?.("load", loadReady);
        image.removeEventListener?.("error", loadFailed);
      };
    }
    let loaded = null;
    if (typeof image.decode !== "function") {
      loaded = new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = () => reject(new Error(`MOD image failed to load: ${path}`));
      });
    }
    if (signal?.aborted) throw abortError();
    image.src = url;
    observe("source-assigned", image, null, { loadState, decodeState });
    decodeState = "pending";
    observe("decode-pending", image, null, { loadState, decodeState });
    const decoding = loaded || Promise.resolve().then(() => image.decode());
    await waitWithAbort(decoding, signal, () => {
      releaseImage(image);
      revokeUrl();
    });
    if (signal?.aborted) throw abortError();
    decodeSucceeded = true;
    decodeState = "ready";
    if (loadState === "pending") loadState = "loaded";
    observe("decode-ready", image, null, { loadState, decodeState });
    const width = Number(image.naturalWidth ?? image.width);
    const height = Number(image.naturalHeight ?? image.height);
    if (typeof image.complete === "boolean" && image.complete !== true) {
      throw new Error(`MOD image load is incomplete after decode: ${path}`);
    }
    if (!(Number.isFinite(width) && width > 0 && Number.isFinite(height) && height > 0)) {
      throw new Error(`MOD image decode produced zero dimensions: ${path}`);
    }
    return image;
  } catch (error) {
    if (error?.name === "AbortError") decodeState = "aborted";
    else if (!decodeSucceeded) decodeState = "rejected";
    if (!decodeSucceeded && loadState === "pending" && error?.name !== "AbortError") {
      const width = Number(image?.naturalWidth ?? image?.width);
      const height = Number(image?.naturalHeight ?? image?.height);
      loadState = image?.complete === true && width > 0 && height > 0 ? "loaded" : "failed";
    }
    observe(error?.name === "AbortError" ? "aborted" : "decode-rejected", image, error, { loadState, decodeState });
    releaseImage(image);
    throw error;
  } finally {
    try { observationCleanup(); } catch { /* remove passive Doctor listeners */ }
    if (image) {
      try { image.onload = null; image.onerror = null; image.onabort = null; } catch { /* clear load callbacks */ }
    }
    revokeUrl();
  }
}

/**
 * Package-identity keyed decoded images shared by live map owners. Released
 * entries stay warm for reuse, but both the decoded pixel budget and entry
 * count are bounded. A lease keeps a shared image alive until its last owner
 * releases it.
 */
export class Mod3DecodedImageCache {
  constructor({
    maximumBytes = MOD3_DECODED_IMAGE_CACHE_MAX_BYTES,
    maximumEntries = MOD3_DECODED_IMAGE_CACHE_MAX_ENTRIES,
    ImageConstructor = null,
    loadImage = null,
    disposeImage = releaseImage,
    estimateBytes = imageByteSize
  } = {}) {
    this.maximumBytes = Math.max(4, Math.floor(Number(maximumBytes) || MOD3_DECODED_IMAGE_CACHE_MAX_BYTES));
    this.maximumEntries = Math.max(1, Math.floor(Number(maximumEntries) || MOD3_DECODED_IMAGE_CACHE_MAX_ENTRIES));
    this.ImageConstructor = ImageConstructor;
    this.loadImage = loadImage || ((pack, path, options) => decodePackageImage(pack, path, this.ImageConstructor, options));
    this.disposeImage = disposeImage;
    this.estimateBytes = estimateBytes;
    this.entries = new Map();
    this.diagnosticStates = null;
    this.cachedBytes = 0;
    this.registryIds = new WeakMap();
    this.nextRegistryId = 1;
    this.stats = { hits: 0, misses: 0, decodes: 0, evictions: 0, failures: 0, aborts: 0, cancelledLoads: 0 };
  }

  keyFor(pack, path) {
    const registry = pack?.assetRegistry;
    if (!registry || (typeof registry !== "object" && typeof registry !== "function")) {
      throw new TypeError("A package asset registry is required for decoded-image identity");
    }
    const normalized = normalizeArchivePath(path);
    const id = String(pack.id || "");
    const version = String(pack.version || "");
    const integrity = String(pack.integrity || "");
    let identity;
    if (id && version && integrity) {
      identity = [id, version, integrity];
    } else {
      let registryId = this.registryIds.get(registry);
      if (!registryId) {
        registryId = this.nextRegistryId++;
        this.registryIds.set(registry, registryId);
      }
      identity = ["registry", registryId];
    }
    return JSON.stringify([identity, normalized]);
  }

  async acquire(pack, path, { signal = null } = {}) {
    if (signal?.aborted) throw abortError();
    const normalized = normalizeArchivePath(path);
    const key = this.keyFor(pack, normalized);
    let entry = this.entries.get(key);
    if (entry?.loading && !pendingSourceIsCurrent(entry)) this.cancelPendingEntry(entry);
    if (entry && (entry.cancelled || entry.cancelling || entry.failed
      || entry.loadAbortController?.signal.aborted || (!entry.loading && !entry.image))) {
      if (entry.loading) this.cancelPendingEntry(entry);
      entry = null;
    }
    if (entry) {
      this.stats.hits += 1;
      this.entries.delete(key);
      this.entries.set(key, entry);
    } else {
      this.stats.misses += 1;
      entry = {
        key,
        references: 0,
        loading: true,
        image: null,
        bytes: 0,
        promise: null,
        cancelled: false,
        cancelling: false,
        failed: false,
        sourceRegistry: pack.assetRegistry,
        sourceGeneration: registryGeneration(pack.assetRegistry),
        loadAbortController: new AbortController()
      };
      this.entries.set(key, entry);
      const loadSignal = entry.loadAbortController.signal;
      const diagnosticEnabled = globalThis.__FM07_ATLAS_FALLBACK_DOCTOR__?.enabled === true;
      const onImageObservation = diagnosticEnabled
        ? observation => {
          const image = observation.image;
          const width = Number(image?.naturalWidth || image?.width) || 0;
          const height = Number(image?.naturalHeight || image?.height) || 0;
          const complete = typeof image?.complete === "boolean" ? image.complete : null;
          const url = observation.url || null;
          const imageUrl = image ? String(image.currentSrc || image.src || "") || null : null;
          const loadState = observation.loadState || (observation.stage === "load-rejected"
            ? "failed"
            : observation.stage === "load-ready"
              ? "loaded"
              : observation.stage === "decode-ready" && complete === true && width > 0 && height > 0
                ? "loaded"
                : observation.stage === "decode-rejected" && complete === true && width > 0 && height > 0
                  ? "loaded"
                  : observation.stage === "decode-rejected"
                    ? "failed"
                    : complete === true && width > 0 && height > 0 ? "loaded" : "pending");
          const decodeState = observation.decodeState || (observation.stage === "decode-ready" || observation.stage === "decoded"
            ? "ready"
            : observation.stage === "decode-rejected" || observation.stage === "rejected"
              ? "rejected"
              : observation.stage === "aborted"
                ? "aborted"
                : observation.stage === "source-assigned" || observation.stage === "decode-pending"
                  ? "pending"
                  : "not-started");
          const state = {
            rawUrl: observation.rawUrl || normalized,
            resolvedUrl: url,
            imageUrl,
            complete,
            naturalWidth: width,
            naturalHeight: height,
            loadState,
            decodeState,
            observedStage: observation.stage,
            lifecycleStages: [...(entry.diagnosticState?.lifecycleStages || []), observation.stage].slice(-12),
            error: observation.error ? String(observation.error?.message || observation.error) : null
          };
          entry.diagnosticState = state;
          entry.loadingImage = observation.stage === "decode-ready" || observation.stage === "decoded"
            || observation.stage === "decode-rejected" || observation.stage === "rejected" || observation.stage === "aborted"
            ? null
            : image;
          if (!this.diagnosticStates) this.diagnosticStates = new Map();
          this.diagnosticStates.delete(key);
          this.diagnosticStates.set(key, state);
          while (this.diagnosticStates.size > 256) this.diagnosticStates.delete(this.diagnosticStates.keys().next().value);
        }
        : null;
      entry.promise = Promise.resolve()
        .then(() => {
          if (entry.cancelled || loadSignal.aborted) throw abortError();
          return onImageObservation
            ? this.loadImage(pack, normalized, { signal: loadSignal, onImageObservation })
            : this.loadImage(pack, normalized, { signal: loadSignal });
        })
        .then(image => {
          if (!image) throw new Error(`MOD image decode produced no image: ${normalized}`);
          if (entry.cancelled || loadSignal.aborted || this.entries.get(key) !== entry) {
            try { this.disposeImage(image); } catch { /* best-effort late native release */ }
            throw abortError();
          }
          const bytes = Math.max(4, Number(this.estimateBytes(image, pack, normalized)) || 0);
          entry.image = image;
          entry.loadingImage = null;
          entry.bytes = bytes;
          entry.loading = false;
          entry.promise = null;
          this.cachedBytes += entry.bytes;
          this.stats.decodes += 1;
          this.prune();
          return image;
        })
        .catch(error => {
          entry.promise = null;
          if (entry.cancelled || error?.name === "AbortError") {
            if (!entry.cancelled) this.cancelPendingEntry(entry);
            entry.loading = false;
          } else {
            entry.loading = false;
            entry.failed = true;
            this.stats.failures += 1;
            if (this.entries.get(key) === entry) this.entries.delete(key);
          }
          throw error;
        });
    }

    entry.references += 1;
    let referenceHeld = true;
    let abortListener = null;
    const releaseReference = () => {
      if (!referenceHeld) return false;
      referenceHeld = false;
      if (abortListener) signal?.removeEventListener?.("abort", abortListener);
      entry.references = Math.max(0, entry.references - 1);
      if (entry.references === 0 && entry.loading) this.cancelPendingEntry(entry);
      else this.prune();
      return true;
    };
    try {
      const image = await waitWithAbort(entry.loading ? entry.promise : entry.image, signal, releaseReference);
      if (!image) throw new Error(`Decoded image cache entry is empty: ${normalized}`);
      if (entry.cancelled || entry.loadAbortController.signal.aborted) throw abortError();
      abortListener = () => releaseReference();
      signal?.addEventListener?.("abort", abortListener, { once: true });
      if (signal?.aborted) {
        releaseReference();
        throw abortError();
      }
      return Object.freeze({ image, release: releaseReference });
    } catch (error) {
      releaseReference();
      throw error;
    }
  }

  cancelPendingEntry(entry) {
    if (!entry?.loading || entry.cancelled) return false;
    entry.cancelling = true;
    entry.cancelled = true;
    entry.loading = false;
    if (this.entries.get(entry.key) === entry) this.entries.delete(entry.key);
    this.stats.aborts += 1;
    this.stats.cancelledLoads += 1;
    try { entry.loadAbortController.abort(); } catch { /* best-effort decode cancellation */ }
    return true;
  }

  prune() {
    while (this.entries.size > this.maximumEntries || this.cachedBytes > this.maximumBytes) {
      let candidate = null;
      for (const entry of this.entries.values()) {
        if (!entry.loading && entry.references === 0 && entry.image) {
          candidate = entry;
          break;
        }
      }
      if (!candidate) break;
      this.entries.delete(candidate.key);
      this.cachedBytes = Math.max(0, this.cachedBytes - candidate.bytes);
      try { this.disposeImage(candidate.image); } catch { /* best-effort native release */ }
      candidate.image = null;
      candidate.bytes = 0;
      this.stats.evictions += 1;
    }
  }

  metrics() {
    let activeEntries = 0;
    let activeReferences = 0;
    let loadingEntries = 0;
    for (const entry of this.entries.values()) {
      if (entry.references > 0) activeEntries += 1;
      activeReferences += entry.references;
      if (entry.loading) loadingEntries += 1;
    }
    return {
      entries: this.entries.size,
      cachedBytes: this.cachedBytes,
      maximumBytes: this.maximumBytes,
      maximumEntries: this.maximumEntries,
      activeEntries,
      activeReferences,
      loadingEntries,
      ...this.stats
    };
  }

  diagnosticSnapshot(pack, path) {
    if (globalThis.__FM07_ATLAS_FALLBACK_DOCTOR__?.enabled !== true) return null;
    let key;
    try { key = this.keyFor(pack, path); } catch { return null; }
    const entry = this.entries.get(key) || null;
    const state = entry?.diagnosticState || this.diagnosticStates?.get(key) || null;
    const image = entry?.loadingImage || entry?.image || null;
    const imageUrl = image ? String(image.currentSrc || image.src || "") || null : state?.imageUrl || null;
    const complete = image && typeof image.complete === "boolean" ? image.complete : state?.complete ?? null;
    const naturalWidth = image ? Number(image.naturalWidth || image.width) || 0 : state?.naturalWidth ?? null;
    const naturalHeight = image ? Number(image.naturalHeight || image.height) || 0 : state?.naturalHeight ?? null;
    return {
      cacheEntryPresent: Boolean(entry || state),
      imagePresent: Boolean(image || state?.decodeState === "ready"),
      complete,
      naturalWidth,
      naturalHeight,
      loadState: state?.loadState || (entry?.loading ? "loading" : entry?.image ? "loaded" : "unknown"),
      decodeState: state?.decodeState || (entry?.loading ? "pending" : entry?.image ? "ready" : "unknown"),
      lifecycleStages: state?.lifecycleStages ? [...state.lifecycleStages] : [],
      rawUrl: state?.rawUrl || String(path),
      resolvedUrl: state?.resolvedUrl || imageUrl,
      imageUrl,
      urlMismatch: Boolean(state?.resolvedUrl && imageUrl && state.resolvedUrl !== imageUrl),
      error: state?.error || null
    };
  }
}

/** Load one package image into a scene owner without allowing late resurrection. */
export async function acquireOwnedMod3Image(cache, pack, path, {
  owner,
  signal = null,
  isActive = null
} = {}) {
  if (!owner || !Array.isArray(owner.assetHandles)) {
    throw new TypeError("A scene owner with an assetHandles array is required");
  }
  const active = () => !owner.disposed
    && !signal?.aborted
    && (typeof isActive !== "function" || isActive() === true);
  if (!active() || !pack?.assetRegistry || !path) return null;
  let lease;
  try {
    lease = await cache.acquire(pack, path, { signal });
  } catch (error) {
    if (!active() || error?.name === "AbortError") return null;
    throw error;
  }
  if (!active()) {
    lease.release();
    return null;
  }
  owner.assetHandles.push(lease);
  return lease.image;
}
