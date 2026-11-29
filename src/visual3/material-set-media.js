import { mod3MediaReferenceState } from "../mods3/resource-registry.js";
import { atlasMediaKey } from "./resource-resolver.js";
import { BUILTIN_STANDARD_TILES } from "./standard-tiles.js";

// Binding-driven material-set media loading.
//
// Visual media ownership follows the terrain bindings that are actually drawn,
// not only the material set named by the active scene. A cross-realm fragment
// (WorldGen scene + Fantasy bindings) must load the Fantasy atlas; while that
// media is pending the draw path falls back to the correct semantic color and
// never to a foreign atlas image.

function visitFragment(fragment, ids) {
  if (!fragment || typeof fragment !== "object") return;
  for (const kind of ["floor", "wall"]) {
    const bindings = fragment[`${kind}Bindings`];
    if (!bindings) continue;
    for (const binding of bindings) {
      const setId = binding?.materialSet;
      if (typeof setId === "string" && setId.includes(":")) ids.add(setId);
    }
  }
}

function visitWorld(world, ids) {
  if (!world || typeof world !== "object") return;
  // Resident fragments only. Chunked worlds expose their materialized chunks
  // through the chunks map; this read path never generates new chunks.
  if (world.fragment) visitFragment(world.fragment, ids);
  if (world.chunks instanceof Map) for (const fragment of world.chunks.values()) visitFragment(fragment, ids);
}

// Collect the qualified material-set ids referenced by explicit terrain
// bindings. Accepts a MapFragment, a Fixed/ChunkedWorldMap, or a { worldMap }
// view. Chunked input covers resident chunks only and never generates.
export function collectBindingMaterialSetIds(source) {
  const ids = new Set();
  if (!source || typeof source !== "object") return ids;
  if (source.worldMap) visitWorld(source.worldMap, ids);
  visitWorld(source, ids);
  visitFragment(source, ids);
  return ids;
}

function qualifiedAtlasId(set, materialSetId) {
  const reference = set?.atlas && typeof set.atlas === "object"
    ? set.atlas.id || set.atlas.localId || null
    : set?.atlas || null;
  if (!reference) return null;
  const text = String(reference);
  if (text.includes(":")) return text;
  const packId = set?.packId || String(materialSetId || "").split(":")[0] || null;
  return packId ? `${packId}:${text}` : text;
}

export function describeMaterialSetMedia(runtime, set, member = null) {
  const atlasId = qualifiedAtlasId(set, set.id);
  const materials = member ? [member] : [...(set.floors || []), ...(set.walls || [])];
  const references = materials.flatMap(material =>
    [material.tile, ...(material.variations || []), ...Object.values(material.autotile || {})].filter(Boolean));
  const substitution = resourceSubstitution(set, member, references);
  // Core procedural and ordinary semantic materials have no external pixels.
  // The built-in Standard Tiles definition explicitly supports semantic fallback.
  if (!references.length && (!atlasId || member || set === BUILTIN_STANDARD_TILES.materialSet)) {
    return { kind: substitution || set === BUILTIN_STANDARD_TILES.materialSet ? "substitute" : "none", atlas: null, pages: [] };
  }
  const atlas = atlasId && runtime?.resource?.("imageAtlas", atlasId);
  if (!atlas || !atlas.pages?.length) {
    throw Object.assign(new Error(`Atlas unavailable for ${set.id}`), { code: "unknown-atlas", atlasId });
  }
  const pages = new Map(atlas.pages.map(page => [atlasMediaKey(page, { atlasId }), { page, rectangles: [] }]));
  if (pages.size !== atlas.pages.length) {
    throw Object.assign(new Error(`Duplicate atlas page for ${set.id}`), { code: "duplicate-atlas-page", atlasId });
  }
  for (const reference of references) {
    const [qualifier, qualifiedPage] = String(reference.page).split(":");
    const ownsPage = !qualifiedPage || qualifier === atlas.packId || qualifier === atlas.localId;
    const entry = ownsPage && pages.get(atlasMediaKey(reference.page, { atlasId }));
    if (!entry) {
      throw Object.assign(new Error(`Atlas page ${reference.page} unavailable for ${set.id}`),
        { code: "unknown-atlas-page", atlasId });
    }
    entry.rectangles.push(reference);
  }
  return { kind: "atlas", atlas, pages: [...pages.values()].filter(entry => !member || entry.rectangles.length),
    ...(substitution ? { substitute: true } : {}) };
}

function resourceSubstitution(set, member, references) {
  const resolution = mod3MediaReferenceState(set);
  if (resolution?.error && (!member || references.length)) {
    throw Object.assign(new Error(resolution.error), { code: "invalid-atlas-fallback", atlasId: null });
  }
  return Boolean(resolution?.omitted || (resolution?.substitute && (!member || references.length)));
}

export function mediaRectangleFits({ x, y, width, height }, image) {
  const imageWidth = image?.naturalWidth ?? image?.width;
  const imageHeight = image?.naturalHeight ?? image?.height;
  return [x, y, width, height].every(Number.isSafeInteger)
    && x >= 0 && y >= 0 && width > 0 && height > 0
    && x + width <= imageWidth && y + height <= imageHeight;
}

// Ensure the image-atlas media for one material set through a single path:
// register the set, resolve its atlas, notify pending, decode each page once,
// publish under the atlas-qualified media key, then notify ready/failed.
// Stale completions (disposed owner, non-current map) publish nothing and
// leave lifecycle state untouched. Concurrent callers share in-flight decodes.
// Partial success publishes every decoded page: ok is false when any page
// fails, while changed reports whether this call newly published at least one
// page. Callers invalidate render caches on changed, not on ok, so a ready
// page is reflected even when a sibling page fails, and re-ensuring an
// already-ready set invalidates nothing.
export async function ensureMaterialSetMedia({
  resolver = null,
  runtime = null,
  materialSetId = null,
  loadPage = null,
  atlasImages = null,
  inFlight = null,
  owner = null,
  isStale = null
} = {}) {
  const id = String(materialSetId || "");
  const images = atlasImages instanceof Map ? atlasImages : new Map();
  const pending = inFlight instanceof Map ? inFlight : new Map();
  const stale = typeof isStale === "function" ? isStale : () => false;
  const emptyResult = (extra) => ({
    ok: false, changed: false, readyCount: 0, failedCount: 0,
    newlyReadyKeys: [], readyKeys: [], keys: [], ...extra
  });
  if (stale()) return emptyResult({ materialSet: id, atlas: null, reason: "stale-owner", stale: true });
  if (!id || !id.includes(":")) return emptyResult({ materialSet: id, atlas: null, reason: "unqualified-material-set" });
  const set = runtime?.resource?.("materialSet", id) || null;
  if (!set) return emptyResult({ materialSet: id, atlas: null, reason: "unknown-material-set" });
  try {
    resolver?.registerResource?.("materialSet", set);
  } catch {
    // Registration conflicts never block media loading; resolution already
    // fails closed for genuinely unknown sets.
  }
  let media;
  try {
    media = describeMaterialSetMedia(runtime, set);
  } catch (error) {
    return emptyResult({ materialSet: set.id || id, atlas: error.atlasId, reason: error.code });
  }
  if (media.kind !== "atlas") {
    return emptyResult({ ok: true, materialSet: set.id || id, atlas: null, kind: media.kind });
  }
  const { atlas, pages } = media;
  const pack = runtime?.packForResource?.(atlas) || null;
  const pageStatus = (page, state, error = null) => {
    try { resolver?.[state]?.(page.id, { atlasId: atlas.id, owner, error }); } catch { /* observer */ }
  };
  const results = await Promise.all(pages.map(async ({ page, rectangles }) => {
    const key = atlasMediaKey(page, { atlasId: atlas.id });
    let image = images.get(key);
    let error;
    if (!image) {
      let task = pending.get(key);
      if (!task) {
        pageStatus(page, "notifyAtlasPending");
        task = Promise.resolve().then(() => loadPage?.(pack, page)).finally(() => {
          if (pending.get(key) === task) pending.delete(key);
        });
        pending.set(key, task);
      }
      try { image = await task; } catch (failure) { error = failure; }
    }
    if (stale()) return { key, stale: true };
    if (!image || !rectangles.every(rectangle => mediaRectangleFits(rectangle, image))) {
      const reason = image ? "atlas-rectangle-outside-image" : "atlas-image-load-failed";
      // A different material set can use the same page with valid rectangles.
      if (!images.has(key)) pageStatus(page, "notifyAtlasFailed", error || reason);
      return { key, reason };
    }
    const changed = !images.has(key);
    if (changed) images.set(key, image);
    if (resolver?.atlasMediaState?.(page.id, { atlasId: atlas.id }) !== "ready") pageStatus(page, "notifyAtlasReady");
    return { key, ready: true, changed };
  }));
  const keys = results.map(row => row.key);
  if (stale()) return emptyResult({ materialSet: set.id || id, atlas: atlas.id, reason: "stale-owner", stale: true, keys });
  const readyKeys = results.filter(row => row.ready).map(row => row.key);
  const newlyReadyKeys = results.filter(row => row.changed).map(row => row.key);
  return {
    ok: readyKeys.length === keys.length,
    changed: newlyReadyKeys.length > 0,
    readyCount: readyKeys.length,
    failedCount: keys.length - readyKeys.length,
    newlyReadyKeys,
    readyKeys,
    stale: false,
    materialSet: set.id || id,
    atlas: atlas.id,
    reason: results.find(row => row.reason)?.reason,
    keys
  };
}

// Install the resolver missing-media hook that routes late-binding draws to
// the binding-driven loader. The hook is synchronous fire-and-forget: it never
// throws, never rejects unhandled, and no-ops when the owner is stale. Callers
// install this before the first media await so draws during prewarm can still
// trigger loads. Returns an uninstaller.
export function installAtlasMediaMissingHook(resolver, { ensure = null, isActive = null } = {}) {
  if (!resolver || typeof resolver !== "object") return () => {};
  const hook = (detail) => {
    if (!detail?.materialSet) return;
    try {
      if (typeof isActive === "function" && !isActive()) return;
    } catch {
      return;
    }
    let result = null;
    try {
      result = typeof ensure === "function" ? ensure(detail.materialSet) : null;
    } catch {
      return;
    }
    if (result && typeof result.catch === "function") result.catch(() => {});
  };
  resolver.atlasMediaMissingHook = hook;
  return () => {
    if (resolver.atlasMediaMissingHook === hook) resolver.atlasMediaMissingHook = null;
  };
}
