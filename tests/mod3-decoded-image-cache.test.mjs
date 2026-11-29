import assert from "node:assert/strict";
import test from "node:test";
import {
  acquireOwnedMod3Image,
  Mod3DecodedImageCache
} from "../src/mods3/decoded-image-cache.js";
import { StandardTileTintCache } from "../src/core-visuals/appearance.js";
import { classifyAtlasFallbackReason } from "../src/visual3/fm07-atlas-fallback-doctor.js";

function observedImageHarness() {
  let markSourceAssigned;
  let markDecodeStarted;
  let rejectDecode;
  let image = null;
  const sourceAssigned = new Promise(resolve => { markSourceAssigned = resolve; });
  const decodeStarted = new Promise(resolve => { markDecodeStarted = resolve; });
  class ObservedImage {
    constructor() {
      this.complete = false;
      this.naturalWidth = 0;
      this.naturalHeight = 0;
      this.listeners = new Map();
      this._src = "";
      image = this;
    }
    addEventListener(type, listener) {
      const listeners = this.listeners.get(type) || new Set();
      listeners.add(listener);
      this.listeners.set(type, listeners);
    }
    removeEventListener(type, listener) { this.listeners.get(type)?.delete(listener); }
    emit(type, event = {}) { for (const listener of this.listeners.get(type) || []) listener(event); }
    set src(value) {
      this._src = value;
      if (value) markSourceAssigned();
    }
    get src() { return this._src; }
    decode() {
      markDecodeStarted();
      return new Promise((_resolve, reject) => { rejectDecode = reject; });
    }
    removeAttribute(name) { if (name === "src") this.src = ""; }
  }
  return {
    Image: ObservedImage,
    sourceAssigned,
    decodeStarted,
    emit(type, event) { image.emit(type, event); },
    rejectDecode,
    reject(error) { rejectDecode(error); },
    listenerCount() { return [...(image?.listeners.values() || [])].reduce((count, listeners) => count + listeners.size, 0); },
    setDrawable() {
      image.complete = true;
      image.naturalWidth = 32;
      image.naturalHeight = 16;
    }
  };
}

test("package identity shares one decode and URL lifetime across map owners", async () => {
  let urlRequests = 0;
  let revocations = 0;
  let decodes = 0;
  const firstRegistry = {
    async url(path) { urlRequests += 1; return `blob:first:${path}`; },
    revoke() { revocations += 1; }
  };
  const secondRegistry = {
    async url(path) { urlRequests += 1; return `blob:second:${path}`; },
    revoke() { revocations += 1; }
  };
  class FakeImage {
    constructor() { this.naturalWidth = 2; this.naturalHeight = 2; this.src = ""; }
    async decode() { decodes += 1; }
    removeAttribute(name) { if (name === "src") this.src = ""; }
  }
  const firstPack = { id: "shared", version: "1.0.0", integrity: "sha256:one", assetRegistry: firstRegistry };
  const sameContentPack = { ...firstPack, assetRegistry: secondRegistry };
  const cache = new Mod3DecodedImageCache({
    maximumBytes: 64,
    maximumEntries: 4,
    ImageConstructor: FakeImage
  });

  const [ownerA, ownerB] = await Promise.all([
    cache.acquire(firstPack, "assets\\atlas.png"),
    cache.acquire(sameContentPack, "assets/atlas.png")
  ]);
  assert.equal(ownerA.image, ownerB.image);
  assert.equal(urlRequests, 1);
  assert.equal(revocations, 1, "the object URL is revoked after successful decode");
  assert.equal(decodes, 1);
  assert.equal(cache.metrics().activeReferences, 2);

  ownerA.release();
  assert.equal(cache.metrics().activeReferences, 1);
  ownerB.release();
  const warm = await cache.acquire(sameContentPack, "assets/atlas.png");
  assert.equal(warm.image, ownerA.image);
  assert.equal(urlRequests, 1, "the package cache reuses the decoded image");
  warm.release();
});

test("Atlas Doctor observes the existing image decode without starting another decode", async () => {
  const previous = globalThis.__FM07_ATLAS_FALLBACK_DOCTOR__;
  let markStarted;
  let finishDecode;
  let decodes = 0;
  let image;
  const started = new Promise(resolve => { markStarted = resolve; });
  const registry = {
    async url(path) { return `blob:doctor:${path}`; },
    revoke() {}
  };
  class FakeImage {
    constructor() {
      this.complete = false;
      this.naturalWidth = 0;
      this.naturalHeight = 0;
      this.src = "";
      image = this;
    }
    decode() {
      decodes += 1;
      markStarted();
      return new Promise(resolve => { finishDecode = () => {
        this.complete = true;
        this.naturalWidth = 32;
        this.naturalHeight = 16;
        resolve();
      }; });
    }
    removeAttribute(name) { if (name === "src") this.src = ""; }
  }
  const pack = { id: "doctor", version: "1", integrity: "sha256:doctor", assetRegistry: registry };
  const cache = new Mod3DecodedImageCache({ maximumBytes: 4096, ImageConstructor: FakeImage });
  try {
    globalThis.__FM07_ATLAS_FALLBACK_DOCTOR__ = { enabled: true, events: [] };
    const loading = cache.acquire(pack, "assets/atlas.png");
    await started;
    const pending = cache.diagnosticSnapshot(pack, "assets/atlas.png");
    assert.equal(pending.complete, false);
    assert.equal(pending.loadState, "pending");
    assert.equal(pending.decodeState, "pending");
    assert.equal(pending.naturalWidth, 0);
    assert.equal(pending.resolvedUrl, "blob:doctor:assets/atlas.png");
    assert.equal(decodes, 1);

    finishDecode();
    const lease = await loading;
    const ready = cache.diagnosticSnapshot(pack, "assets/atlas.png");
    assert.equal(ready.decodeState, "ready");
    assert.equal(ready.naturalWidth, 32);
    assert.equal(decodes, 1, "Doctor observes the decode promise the runtime already awaited");
    lease.release();
  } finally {
    if (previous === undefined) delete globalThis.__FM07_ATLAS_FALLBACK_DOCTOR__;
    else globalThis.__FM07_ATLAS_FALLBACK_DOCTOR__ = previous;
  }
});

test("decoded-image cache waits for the existing image load event before returning a drawable image", async () => {
  let imageAtLoad;
  let markSourceAssigned;
  let registryRevocations = 0;
  const sourceAssigned = new Promise(resolve => { markSourceAssigned = resolve; });
  const registry = {
    async url(path) { return `blob:load:${path}`; },
    revoke() { registryRevocations += 1; }
  };
  class LoadOnlyImage {
    constructor() {
      this.complete = false;
      this.naturalWidth = 0;
      this.naturalHeight = 0;
      this.onload = null;
      this.onerror = null;
      this._src = "";
    }
    set src(value) {
      this._src = value;
      if (value) {
        imageAtLoad = this;
        markSourceAssigned();
      }
    }
    get src() { return this._src; }
    removeAttribute(name) { if (name === "src") this.src = ""; }
  }
  const pack = { id: "delayed-load", version: "1", integrity: "sha256:load", assetRegistry: registry };
  const cache = new Mod3DecodedImageCache({ maximumBytes: 4096, ImageConstructor: LoadOnlyImage });
  const loading = cache.acquire(pack, "assets/atlas.png");
  await sourceAssigned;
  let settled = false;
  void loading.finally(() => { settled = true; });
  assert.equal(settled, false);
  assert.equal(imageAtLoad.complete, false);
  imageAtLoad.complete = true;
  imageAtLoad.naturalWidth = 128;
  imageAtLoad.naturalHeight = 64;
  imageAtLoad.onload();

  const lease = await loading;
  assert.equal(lease.image, imageAtLoad);
  assert.equal(cache.metrics().decodes, 1);
  assert.equal(registryRevocations, 1);
  lease.release();
});

test("decoded-image cache rejects complete images with zero dimensions", async () => {
  let revocations = 0;
  const registry = {
    async url(path) { return `blob:zero:${path}`; },
    revoke() { revocations += 1; }
  };
  class ZeroDimensionImage {
    constructor() {
      this.complete = false;
      this.naturalWidth = 0;
      this.naturalHeight = 0;
      this.src = "";
    }
    async decode() { this.complete = true; }
    removeAttribute(name) { if (name === "src") this.src = ""; }
  }
  const pack = { id: "zero-dimensions", version: "1", integrity: "sha256:zero", assetRegistry: registry };
  const cache = new Mod3DecodedImageCache({ maximumBytes: 4096, ImageConstructor: ZeroDimensionImage });
  await assert.rejects(cache.acquire(pack, "assets/atlas.png"), /zero dimensions/);
  assert.equal(cache.metrics().failures, 1);
  assert.equal(cache.metrics().entries, 0, "non-drawable images never become a ready cache entry");
  assert.equal(revocations, 1);
});

test("decoded-image cache does not publish an image when decode rejects", async () => {
  const pack = {
    id: "decode-rejected", version: "1", integrity: "sha256:rejected",
    assetRegistry: { async url(path) { return `blob:reject:${path}`; }, revoke() {} }
  };
  class RejectedImage {
    constructor() { this.complete = true; this.naturalWidth = 0; this.naturalHeight = 0; this.src = ""; }
    async decode() { throw new Error("decode failed"); }
    removeAttribute(name) { if (name === "src") this.src = ""; }
  }
  const cache = new Mod3DecodedImageCache({ maximumBytes: 4096, ImageConstructor: RejectedImage });
  await assert.rejects(cache.acquire(pack, "assets/atlas.png"), /decode failed/);
  assert.equal(cache.metrics().failures, 1);
  assert.equal(cache.metrics().entries, 0);
});

test("Atlas Doctor separates load error from decode rejection after load success", async () => {
  const previous = globalThis.__FM07_ATLAS_FALLBACK_DOCTOR__;
  const harness = observedImageHarness();
  const pack = {
    id: "observed-lifecycle", version: "1", integrity: "sha256:lifecycle",
    assetRegistry: { async url(path) { return `blob:observed:${path}`; }, revoke() {} }
  };
  const cache = new Mod3DecodedImageCache({ maximumBytes: 4096, ImageConstructor: harness.Image });
  try {
    globalThis.__FM07_ATLAS_FALLBACK_DOCTOR__ = { enabled: true, events: [] };
    const loading = cache.acquire(pack, "assets/atlas.png");
    await harness.sourceAssigned;
    await harness.decodeStarted;

    let snapshot = cache.diagnosticSnapshot(pack, "assets/atlas.png");
    assert.equal(snapshot.loadState, "pending");
    assert.equal(snapshot.decodeState, "pending");
    assert.equal(classifyAtlasFallbackReason({ atlasEntryPresent: true, registryPresent: true, ...snapshot }), "IMAGE_NOT_LOADED");

    harness.setDrawable();
    harness.emit("load");
    snapshot = cache.diagnosticSnapshot(pack, "assets/atlas.png");
    assert.equal(snapshot.loadState, "loaded");
    assert.equal(snapshot.decodeState, "pending");
    assert.ok(snapshot.lifecycleStages.includes("source-assigned"));
    assert.ok(snapshot.lifecycleStages.includes("load-ready"));
    assert.ok(snapshot.lifecycleStages.includes("decode-pending"));
    assert.equal(classifyAtlasFallbackReason({ atlasEntryPresent: true, registryPresent: true, ...snapshot }), "IMAGE_NOT_DECODED");

    harness.reject(new Error("decode failed after load"));
    await assert.rejects(loading, /decode failed after load/);
    snapshot = cache.diagnosticSnapshot(pack, "assets/atlas.png");
    assert.equal(snapshot.loadState, "loaded");
    assert.equal(snapshot.decodeState, "rejected");
    assert.ok(snapshot.lifecycleStages.includes("decode-rejected"));
    assert.equal(classifyAtlasFallbackReason({ atlasEntryPresent: true, registryPresent: true, ...snapshot }), "IMAGE_NOT_DECODED");
    assert.equal(harness.listenerCount(), 0, "passive lifecycle listeners are removed after settlement");
  } finally {
    if (previous === undefined) delete globalThis.__FM07_ATLAS_FALLBACK_DOCTOR__;
    else globalThis.__FM07_ATLAS_FALLBACK_DOCTOR__ = previous;
  }
});

test("Atlas Doctor classifies a load error before decode settles as IMAGE_NOT_LOADED", async () => {
  const previous = globalThis.__FM07_ATLAS_FALLBACK_DOCTOR__;
  const harness = observedImageHarness();
  const pack = {
    id: "load-error", version: "1", integrity: "sha256:load-error",
    assetRegistry: { async url(path) { return `blob:load-error:${path}`; }, revoke() {} }
  };
  const cache = new Mod3DecodedImageCache({ maximumBytes: 4096, ImageConstructor: harness.Image });
  try {
    globalThis.__FM07_ATLAS_FALLBACK_DOCTOR__ = { enabled: true, events: [] };
    const loading = cache.acquire(pack, "assets/atlas.png");
    await harness.sourceAssigned;
    await harness.decodeStarted;

    harness.emit("error", { error: new Error("network load failed") });
    let snapshot = cache.diagnosticSnapshot(pack, "assets/atlas.png");
    assert.equal(snapshot.loadState, "failed");
    harness.reject(new Error("decode rejected after load error"));
    await assert.rejects(loading, /decode rejected after load error/);
    snapshot = cache.diagnosticSnapshot(pack, "assets/atlas.png");
    assert.equal(snapshot.loadState, "failed");
    assert.equal(snapshot.decodeState, "rejected");
    assert.equal(classifyAtlasFallbackReason({ atlasEntryPresent: true, registryPresent: true, ...snapshot }), "IMAGE_NOT_LOADED");
    assert.equal(harness.listenerCount(), 0);
  } finally {
    if (previous === undefined) delete globalThis.__FM07_ATLAS_FALLBACK_DOCTOR__;
    else globalThis.__FM07_ATLAS_FALLBACK_DOCTOR__ = previous;
  }
});

test("Atlas Doctor reports ZERO_DIMENSION after the image load and decode succeed", async () => {
  const previous = globalThis.__FM07_ATLAS_FALLBACK_DOCTOR__;
  const pack = {
    id: "zero-diagnostic", version: "1", integrity: "sha256:zero-diagnostic",
    assetRegistry: { async url(path) { return `blob:zero-diagnostic:${path}`; }, revoke() {} }
  };
  class EmptyImage {
    constructor() { this.complete = false; this.naturalWidth = 0; this.naturalHeight = 0; this.src = ""; }
    async decode() { this.complete = true; }
    removeAttribute(name) { if (name === "src") this.src = ""; }
  }
  const cache = new Mod3DecodedImageCache({ maximumBytes: 4096, ImageConstructor: EmptyImage });
  try {
    globalThis.__FM07_ATLAS_FALLBACK_DOCTOR__ = { enabled: true, events: [] };
    await assert.rejects(cache.acquire(pack, "assets/atlas.png"), /zero dimensions/);
    const snapshot = cache.diagnosticSnapshot(pack, "assets/atlas.png");
    assert.equal(snapshot.loadState, "loaded");
    assert.equal(snapshot.decodeState, "ready");
    assert.equal(classifyAtlasFallbackReason({ atlasEntryPresent: true, registryPresent: true, ...snapshot }), "ZERO_DIMENSION");
  } finally {
    if (previous === undefined) delete globalThis.__FM07_ATLAS_FALLBACK_DOCTOR__;
    else globalThis.__FM07_ATLAS_FALLBACK_DOCTOR__ = previous;
  }
});

test("decoded-image diagnostic inspection is unavailable when Doctor is disabled", async () => {
  const previous = globalThis.__FM07_ATLAS_FALLBACK_DOCTOR__;
  try {
    delete globalThis.__FM07_ATLAS_FALLBACK_DOCTOR__;
    const pack = { id: "doctor-off", version: "1", integrity: "sha256:off", assetRegistry: { async url() { return "blob:off"; }, revoke() {} } };
    let listenerRegistrations = 0;
    class UnobservedImage {
      constructor() { this.complete = false; this.naturalWidth = 2; this.naturalHeight = 2; this.src = ""; }
      addEventListener() { listenerRegistrations += 1; }
      removeEventListener() {}
      async decode() { this.complete = true; }
      removeAttribute(name) { if (name === "src") this.src = ""; }
    }
    const cache = new Mod3DecodedImageCache({
      maximumBytes: 64,
      ImageConstructor: UnobservedImage
    });
    const lease = await cache.acquire(pack, "assets/atlas.png");
    assert.equal(cache.diagnosticSnapshot(pack, "assets/atlas.png"), null);
    assert.equal(listenerRegistrations, 0, "Doctor OFF adds no load/decode observers");
    lease.release();
  } finally {
    if (previous === undefined) delete globalThis.__FM07_ATLAS_FALLBACK_DOCTOR__;
    else globalThis.__FM07_ATLAS_FALLBACK_DOCTOR__ = previous;
  }
});

test("decoded-image cache evicts released maps by byte and entry limits", async () => {
  const disposed = [];
  const pack = { id: "tiles", version: "2.0.0", integrity: "same", assetRegistry: {} };
  const cache = new Mod3DecodedImageCache({
    maximumBytes: 32,
    maximumEntries: 2,
    loadImage: async (_pack, path) => ({ path, width: 2, height: 2 }),
    disposeImage: image => disposed.push(image.path)
  });

  for (let index = 0; index < 10; index += 1) {
    const lease = await cache.acquire(pack, `assets/map-${index}.png`);
    lease.release();
  }
  const metrics = cache.metrics();
  assert.ok(metrics.entries <= 2);
  assert.ok(metrics.cachedBytes <= 32);
  assert.equal(metrics.activeReferences, 0);
  assert.ok(metrics.evictions >= 8);
  assert.ok(disposed.length >= 8);
});

test("a disposed scene cannot adopt a delayed image decode", async () => {
  let resolveImage;
  let markStarted;
  let loadSignal;
  const started = new Promise(resolve => { markStarted = resolve; });
  const pack = { id: "late", version: "1.0.0", integrity: "late", assetRegistry: {} };
  const cache = new Mod3DecodedImageCache({
    maximumBytes: 64,
    loadImage: (_pack, _path, { signal } = {}) => {
      loadSignal = signal;
      markStarted();
      return new Promise(resolve => { resolveImage = resolve; });
    }
  });
  const owner = { disposed: false, assetHandles: [], images: new Map() };
  const controller = new AbortController();
  const pending = acquireOwnedMod3Image(cache, pack, "assets/late.png", {
    owner,
    signal: controller.signal,
    isActive: () => !owner.disposed
  });

  await started;
  owner.disposed = true;
  controller.abort();
  assert.equal(loadSignal.aborted, true, "the underlying loader receives entry lifetime cancellation");
  resolveImage({ width: 2, height: 2 });

  assert.equal(await pending, null);
  assert.equal(owner.assetHandles.length, 0);
  assert.equal(owner.images.size, 0);
  assert.equal(cache.metrics().activeReferences, 0);
  assert.equal(cache.metrics().loadingEntries, 0);
  assert.equal(cache.metrics().cachedBytes, 0);
  assert.equal(cache.metrics().entries, 0);
});

test("aborting one of two owners preserves their shared pending decode", async () => {
  let resolveImage;
  let markStarted;
  let loadSignal;
  let loads = 0;
  const started = new Promise(resolve => { markStarted = resolve; });
  const pack = { id: "shared-pending", version: "1.0.0", integrity: "same", assetRegistry: {} };
  const cache = new Mod3DecodedImageCache({
    maximumBytes: 64,
    loadImage: (_pack, _path, { signal } = {}) => {
      loads += 1;
      loadSignal = signal;
      markStarted();
      return new Promise(resolve => { resolveImage = resolve; });
    }
  });
  const ownerA = new AbortController();
  const ownerB = new AbortController();
  const pendingA = cache.acquire(pack, "assets/shared.png", { signal: ownerA.signal });
  const pendingB = cache.acquire(pack, "assets/shared.png", { signal: ownerB.signal });
  await started;

  assert.equal(cache.metrics().activeReferences, 2);
  ownerA.abort();
  await assert.rejects(pendingA, { name: "AbortError" });
  assert.equal(loadSignal.aborted, false, "one departed owner must not cancel shared work");
  assert.equal(cache.metrics().activeReferences, 1);
  resolveImage({ width: 2, height: 2 });

  const leaseB = await pendingB;
  assert.equal(leaseB.image.width, 2);
  assert.equal(loads, 1);
  assert.equal(cache.metrics().decodes, 1);
  leaseB.release();
});

test("all owners leaving cancels and removes the shared pending decode", async () => {
  let markStarted;
  let loadSignal;
  const started = new Promise(resolve => { markStarted = resolve; });
  const pack = { id: "orphaned", version: "1.0.0", integrity: "same", assetRegistry: {} };
  const cache = new Mod3DecodedImageCache({
    maximumBytes: 64,
    loadImage: (_pack, _path, { signal } = {}) => {
      loadSignal = signal;
      markStarted();
      return new Promise(() => {});
    }
  });
  const ownerA = new AbortController();
  const ownerB = new AbortController();
  const pendingA = cache.acquire(pack, "assets/orphaned.png", { signal: ownerA.signal });
  const pendingB = cache.acquire(pack, "assets/orphaned.png", { signal: ownerB.signal });
  await started;

  ownerA.abort();
  await assert.rejects(pendingA, { name: "AbortError" });
  assert.equal(loadSignal.aborted, false);
  assert.equal(cache.metrics().activeReferences, 1);
  ownerB.abort();
  await assert.rejects(pendingB, { name: "AbortError" });

  assert.equal(loadSignal.aborted, true);
  assert.equal(cache.metrics().entries, 0);
  assert.equal(cache.metrics().activeReferences, 0);
  assert.equal(cache.metrics().loadingEntries, 0);
  assert.equal(cache.metrics().cachedBytes, 0);
  assert.equal(cache.metrics().cancelledLoads, 1);
});

test("an aborted old-registry pending entry is replaced by a fresh decode", async () => {
  let markOldStarted;
  let resolveOld;
  let oldLoadSignal;
  let loads = 0;
  const oldStarted = new Promise(resolve => { markOldStarted = resolve; });
  const oldRegistry = { generation: 0, disposed: false };
  const newRegistry = { generation: 0, disposed: false };
  const oldPack = { id: "same-package", version: "1.0.0", integrity: "sha256:same", assetRegistry: oldRegistry };
  const newPack = { ...oldPack, assetRegistry: newRegistry };
  const disposed = [];
  const cache = new Mod3DecodedImageCache({
    maximumBytes: 64,
    loadImage: (pack, _path, { signal } = {}) => {
      loads += 1;
      if (pack.assetRegistry === oldRegistry) {
        oldLoadSignal = signal;
        markOldStarted();
        return new Promise(resolve => { resolveOld = resolve; });
      }
      return Promise.resolve({ source: "new-registry", width: 2, height: 2 });
    },
    disposeImage: image => disposed.push(image.source)
  });
  const oldOwner = new AbortController();
  const oldPending = cache.acquire(oldPack, "assets/atlas.png", { signal: oldOwner.signal });
  await oldStarted;

  oldRegistry.disposed = true;
  oldRegistry.generation += 1;
  oldOwner.abort();
  await assert.rejects(oldPending, { name: "AbortError" });
  assert.equal(oldLoadSignal.aborted, true);

  const freshLease = await cache.acquire(newPack, "assets/atlas.png");
  assert.equal(loads, 2, "the new registry starts a new load instead of joining the old promise");
  assert.equal(freshLease.image.source, "new-registry");
  assert.equal(cache.metrics().decodes, 1);
  resolveOld({ source: "stale-old-registry", width: 2, height: 2 });
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(disposed, ["stale-old-registry"]);
  assert.equal(cache.metrics().entries, 1);
  assert.equal(cache.metrics().activeReferences, 1);
  assert.equal(cache.metrics().cachedBytes, 16);
  freshLease.release();
});

test("aborting a native image decode revokes its Blob URL and disconnects the image", async () => {
  let markDecoding;
  let resolveDecode;
  let urlRequests = 0;
  let revocations = 0;
  const decoding = new Promise(resolve => { markDecoding = resolve; });
  const registry = {
    async url() { urlRequests += 1; return "blob:decode-cancel"; },
    revoke() { revocations += 1; }
  };
  const images = [];
  class FakeImage {
    constructor() {
      this.src = "";
      this.onload = null;
      this.onerror = null;
      images.push(this);
    }
    decode() {
      markDecoding();
      return new Promise(resolve => { resolveDecode = resolve; });
    }
    removeAttribute(name) { if (name === "src") this.src = ""; }
  }
  const pack = { id: "blob-cleanup", version: "1.0.0", integrity: "same", assetRegistry: registry };
  const cache = new Mod3DecodedImageCache({ maximumBytes: 64, ImageConstructor: FakeImage });
  const owner = new AbortController();
  const pending = cache.acquire(pack, "assets/decode.png", { signal: owner.signal });
  await decoding;
  assert.equal(images[0].src, "blob:decode-cancel");

  owner.abort();
  await assert.rejects(pending, { name: "AbortError" });
  assert.equal(urlRequests, 1);
  assert.equal(revocations, 1);
  assert.equal(images[0].src, "");
  assert.equal(images[0].onload, null);
  assert.equal(images[0].onerror, null);
  assert.equal(cache.metrics().entries, 0);
  assert.equal(cache.metrics().cachedBytes, 0);
  resolveDecode();
});

test("tinted canvas cache keys source identity and releases backing stores on eviction", () => {
  const canvases = [];
  const cache = new StandardTileTintCache({
    maximumEntries: 4,
    maximumBytes: 16,
    canvasFactory(width, height) {
      const canvas = {
        width,
        height,
        getContext() {
          return {
            drawImage() {},
            getImageData() { return { data: new Uint8ClampedArray(width * height * 4) }; },
            putImageData() {}
          };
        }
      };
      canvases.push(canvas);
      return canvas;
    }
  });
  const reference = { x: 0, y: 0, width: 2, height: 2 };
  const options = { materialId: "grass", appearance: { tint: "#ff8080" } };
  const sourceA = cache.get({}, reference, { ...options, sourceIdentity: "package-a/atlas" });
  assert.equal(cache.get({}, reference, { ...options, sourceIdentity: "package-a/atlas" }), sourceA);
  const sourceB = cache.get({}, reference, { ...options, sourceIdentity: "package-b/atlas" });

  assert.equal(canvases.length, 2, "different canonical atlas sources do not alias");
  assert.equal(sourceA.width, 0, "the oldest derived canvas is released at the byte limit");
  assert.equal(sourceB.width, 2);
  assert.ok(cache.metrics().bytes <= 16);
  cache.clear();
  assert.equal(sourceB.width, 0);
  assert.equal(cache.metrics().entries, 0);
});
