const RUNTIME_BUILD_ID = "__RUNTIME_BUILD_ID__";
const CACHE_VERSION = `yu-sokai-action-runtime-${RUNTIME_BUILD_ID}`;
const RUNTIME_FILES = __RUNTIME_APP_SHELL_FILES__;
const BUNDLED_PACKAGE_FILES = __RUNTIME_BUNDLED_PACKAGE_FILES__;
const RUNTIME_FILE_HASHES = new Map(RUNTIME_FILES.map(file => [normalizeResourcePath(file.path), file.sha256]));
const BUNDLED_PACKAGE_HASHES = new Map(BUNDLED_PACKAGE_FILES.map(file => [normalizeResourcePath(file.path), file.sha256]));
const APP_SHELL = [
  ...RUNTIME_FILES.filter(file => file.precache === true).map(file => file.path),
  "./src/runtime-release.generated.js"
];

function normalizeResourcePath(value) {
  const path = String(value || "").replace(/^\.\//u, "");
  if (!path || path.startsWith("/") || path.includes("\\")
    || path.split("/").some(part => part === "" || part === "." || part === "..")) return null;
  return path;
}

function cacheUrlForPath(path) {
  return new URL(path, self.registration.scope).href;
}

function unavailableResponse() {
  return new Response("Runtime resource is unavailable for this generation.", {
    status: 503,
    headers: { "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" }
  });
}

async function sha256Bytes(bytes) {
  if (!self.crypto?.subtle) return null;
  const digest = await self.crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

async function responseSha256(response) {
  return typeof response?.arrayBuffer === "function" ? sha256Bytes(await response.clone().arrayBuffer()) : null;
}

async function fetchRuntimeBuildId() {
  const metadataUrl = new URL("__runtime", self.registration.scope);
  metadataUrl.searchParams.set("_", `${Date.now()}-${Math.random().toString(36).slice(2)}`);
  const response = await fetch(metadataUrl.href, {
    cache: "no-store",
    credentials: "same-origin",
    headers: { Accept: "application/json" }
  });
  if (!response.ok) throw new Error("Runtime generation metadata is unavailable");
  const metadata = await response.json();
  return typeof metadata?.buildId === "string" ? metadata.buildId : null;
}

async function fetchVerifiedResource(url, expectedHash, cache) {
  if (!/^[a-f0-9]{64}$/u.test(expectedHash || "")) return unavailableResponse();
  try {
    // The metadata request detects an already-switched deployment. The digest
    // check below also closes the race where the deployment changes after
    // this request but before the resource response arrives.
    if (await fetchRuntimeBuildId() !== RUNTIME_BUILD_ID) return unavailableResponse();
    const response = await fetch(url, { cache: "no-store", credentials: "same-origin" });
    if (!response.ok) return response;
    if (await responseSha256(response) !== expectedHash) return unavailableResponse();
    await cache.put(url, response.clone());
    return response;
  } catch {
    return unavailableResponse();
  }
}

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_VERSION);
    try {
      const pending = [...new Set(APP_SHELL)];
      let next = 0;
      async function precache() {
        while (next < pending.length) {
          const path = pending[next++];
          const relativePath = normalizeResourcePath(path);
          const expectedHash = relativePath ? RUNTIME_FILE_HASHES.get(relativePath) : null;
          if (!expectedHash) throw new Error(`App shell resource has no generation hash: ${path}`);
          const url = cacheUrlForPath(relativePath);
          const response = await fetch(url, { cache: "no-store", credentials: "same-origin" });
          const bytes = response.ok ? await response.arrayBuffer() : null;
          if (!bytes || await sha256Bytes(bytes) !== expectedHash) {
            throw new Error(`App shell resource does not match runtime generation: ${path}`);
          }
          // Cache the authenticated bytes. A large fetch stream split for hashing
          // can fail during Cache.put even after its other branch has finished.
          const headers = new Headers(response.headers);
          headers.delete("Content-Encoding");
          headers.delete("Content-Length");
          const verified = new Response(new Blob([bytes]), { status: response.status, statusText: response.statusText, headers });
          await cache.put(url, verified);
        }
      }
      const results = await Promise.allSettled(Array.from({ length: 6 }, precache));
      const failed = results.find(result => result.status === "rejected");
      if (failed) throw failed.reason;
    } catch (error) {
      // A failed install may discard only its own partial cache. The active
      // worker and all caches it owns remain untouched.
      await caches.delete(CACHE_VERSION);
      throw error;
    }
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key !== CACHE_VERSION
      && (key.startsWith("yu-sokai-action-runtime-") || /^yu-sokai-action-v\d+-/.test(key)))
    .map(key => caches.delete(key)))));
});

async function navigationForThisGeneration() {
  const cache = await caches.open(CACHE_VERSION);
  return (await cache.match(cacheUrlForPath("index.html"))) || unavailableResponse();
}

function pathForRequest(url) {
  const scope = new URL(self.registration.scope);
  if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return null;
  let decoded;
  try {
    decoded = decodeURIComponent(url.pathname.slice(scope.pathname.length));
  } catch {
    return null;
  }
  return normalizeResourcePath(decoded);
}

const BUNDLED_BOOTSTRAP = "assets/bundled-mods-index.json";
const BUNDLED_ROOT = "bundled-mods/";
let expandedIndex = null;
const expandedCatalogs = new Map();

async function verifiedJson(path, hash, cache) {
  const url = cacheUrlForPath(path);
  const response = (await cache.match(url)) || await fetchVerifiedResource(url, hash, cache);
  if (!response.ok) throw new Error("Bundled catalog is unavailable");
  return response.json();
}

async function expandedBundleHash(path, cache) {
  if (!path.startsWith(BUNDLED_ROOT)) return null;
  const indexHash = RUNTIME_FILE_HASHES.get(BUNDLED_BOOTSTRAP);
  if (path === BUNDLED_ROOT + "index.json") return indexHash;
  const [, id, version, ...fileParts] = path.split("/");
  if (!fileParts.length) return null;
  const root = BUNDLED_ROOT + id + "/" + version;
  const catalogPath = root + "/mod3-package.json";
  const index = await (expandedIndex ??= verifiedJson(BUNDLED_BOOTSTRAP, indexHash, cache)
    .catch(error => { expandedIndex = null; throw error; }));
  const pack = index.packs.find(entry => entry.resourceRoot === root);
  const expected = pack?.resourceCatalogSha256;
  if (!expected) return null;
  if (path === catalogPath) return expected;
  if (!expandedCatalogs.has(root)) {
    expandedCatalogs.set(root, verifiedJson(catalogPath, expected, cache)
      .then(catalog => new Map(catalog.files.map(file => [file.path, file.sha256])))
      .catch(error => { expandedCatalogs.delete(root); throw error; }));
  }
  return (await expandedCatalogs.get(root)).get(fileParts.join("/"));
}

async function cacheFirstForThisGeneration(request, url) {
  const path = pathForRequest(url);
  if (!path) return unavailableResponse();
  const cache = await caches.open(CACHE_VERSION);
  const cacheUrl = cacheUrlForPath(path);
  const cached = await cache.match(cacheUrl);
  if (cached) return cached;

  // Only files whose expected bytes are part of this generation's manifest or
  // its hashed bundled package catalog may be fetched. Unknown paths fail
  // closed; an online response alone cannot prove generation ownership.
  const expectedHash = RUNTIME_FILE_HASHES.get(path) || BUNDLED_PACKAGE_HASHES.get(path)
    || await expandedBundleHash(path, cache).catch(() => null);
  if (!expectedHash) return unavailableResponse();
  return fetchVerifiedResource(cacheUrl, expectedHash, cache);
}

self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  const runtimeMetadataPath = new URL("__runtime", self.registration.scope).pathname;
  if (url.pathname === runtimeMetadataPath) {
    // Runtime provenance must always describe the server that answered this
    // request and must never be retained in a generation cache.
    event.respondWith(fetch(event.request, { cache: "no-store" }));
    return;
  }
  const distributionPath = new URL("__distribution", self.registration.scope).pathname;
  if (url.pathname === distributionPath || url.pathname.startsWith(`${distributionPath}/`)) {
    // Explicit one-time install transport. The server authenticates the pinned
    // archive, and the importer checks the exact runtime/release/catalog/SHA.
    // These endpoints never become unverified runtime cache overlays.
    event.respondWith(fetch(event.request, { cache: "no-store" }));
    return;
  }
  const topLevelNavigation = event.request.mode === "navigate"
    && event.request.destination === "document";
  event.respondWith(topLevelNavigation
    ? navigationForThisGeneration()
    : cacheFirstForThisGeneration(event.request, url));
});

self.addEventListener("message", event => {
  if (event.data?.type === "GET_RUNTIME_BUILD_ID") {
    event.ports?.[0]?.postMessage({ type: "RUNTIME_BUILD_ID", buildId: RUNTIME_BUILD_ID });
  }
});

// An explicit launcher navigation is forwarded by older workers at /__runtime.
// Only replace the active worker when other game tabs have been closed.
self.addEventListener("message", event => {
  if (event.data?.type !== "ACTIVATE_LOCAL_CANDIDATE" || !event.source?.url) return;
  event.waitUntil((async () => {
    const launch = new URL("__runtime", self.registration.scope);
    launch.searchParams.set("launch", RUNTIME_BUILD_ID);
    if (event.source.url !== launch.href) return;
    const response = await fetch(launch.href, { cache: "no-store", headers: { Accept: "application/json" } });
    if (!response.ok || (await response.json()).buildId !== RUNTIME_BUILD_ID) return;
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    if (windows.some(client => client.id !== event.source.id && client.url.startsWith(self.registration.scope))) return;
    await self.skipWaiting();
  })().catch(() => {}));
});
