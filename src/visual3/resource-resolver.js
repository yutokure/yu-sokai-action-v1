import { CORE_VISUAL_LIBRARY } from "../core-visuals/catalog.js";
import { validColor } from "../core-visuals/appearance.js";
import { NEUTRAL_TERRAIN_ASSETS } from "../core-visuals/neutral-assets.js";
import { safeWorldMapCellCoordinates } from "../full-map-view.js";
import { hashText32 } from "../mods3/hash.js";
import { MaterialRegistry3 } from "./material-registry.js";
import { BUILTIN_STANDARD_TILES } from "./standard-tiles.js";
import { blob47Index, materialConnects, neighborMask8, normalizeBlobMask, selectAutotileReference, transitionOwner, wallTextureOrientation } from "./autotile.js";
import { peekWorldTile, residentFragmentCell } from "./world-read.js";
import { recordAtlasFallbackDoctorEvent, recordAtlasRecoveryIfNeeded } from "./fm07-atlas-fallback-doctor.js";
import {
  drawTerrainUnderlayPlan,
  resolveTerrainUnderlayPlan,
  TERRAIN_UNDERLAY_NEIGHBORS,
  terrainUnderlaySourceFromResolved
} from "./terrain-underlay.js";

const RESOURCE_TYPES = Object.freeze(["materialSet", "imageAtlas", "visualScene", "decorationSet", "surfaceTreatmentSet", "objectSet"]);

function terrainKindOf(tile) {
  return tile?.terrainKind === "floor" || tile?.terrainKind === "wall"
    ? tile.terrainKind
    : tile?.collision ? "wall" : "floor";
}
// The neutral terrain assets are owned by one shared module so the resolver
// implicit fallback and the explicit MapFragment neutral binding cannot drift.
const NEUTRAL_ASSETS = NEUTRAL_TERRAIN_ASSETS;
const MINIMAP_COLORS = Object.freeze({
  floor: "#52606d", barrier: "#202832", vegetation: "#6a8c2f", water: "#438fc2", hazard: "#b9482e",
  route: "#967b5a", object: "#e2b84b", landmark: "#e2b84b", decoration: "#7da85d", unknown: "#52606d"
});
const WALL_RELIEF_BANDS = Object.freeze([
  { bit: 1, x: 0, y: 0, width: 48, height: 6 },
  { bit: 4, x: 41, y: 0, width: 7, height: 48 },
  { bit: 16, x: 0, y: 40, width: 48, height: 8 },
  { bit: 64, x: 0, y: 0, width: 6, height: 48 }
]);
const WALL_INNER_CORNER_RELIEF = Object.freeze([
  { first: 1, second: 4, diagonal: 2, x: 44, y: 3 },
  { first: 4, second: 16, diagonal: 8, x: 44, y: 44 },
  { first: 16, second: 64, diagonal: 32, x: 3, y: 44 },
  { first: 64, second: 1, diagonal: 128, x: 3, y: 3 }
]);

export function materialSetUsesAtlasTerrain(materialSet) {
  if (!materialSet?.atlas) return false;
  return [...(materialSet.floors || []), ...(materialSet.walls || [])].some(material => (
    Boolean(material?.tile) || Boolean(material?.variations?.length) || Object.keys(material?.autotile || {}).length > 0
  ));
}

function mapForTypes() {
  return new Map(RESOURCE_TYPES.map(type => [type, new Map()]));
}

function qualified(value, packId = "") {
  const text = String(value || "");
  return text.includes(":") || !packId ? text : `${packId}:${text}`;
}

function resourcePackId(resource) {
  return String(resource?.packId || resource?.id || "").split(":")[0] || "unknown";
}

function normalizeRole(role, kind) {
  if (role) return String(role);
  return kind === "wall" ? "barrier" : kind === "object" ? "object" : kind === "decoration" ? "decoration" : "floor";
}

function fallbackColor(role, kind) {
  const named = MINIMAP_COLORS[role];
  return validColor(named) ? named : MINIMAP_COLORS[normalizeRole(null, kind)] || MINIMAP_COLORS.unknown;
}

function bindingKey(kind, binding) {
  return JSON.stringify({
    kind,
    asset: binding?.asset || null,
    materialSet: binding?.materialSet || null,
    material: binding?.material || null,
    appearance: binding?.appearance || null,
    collision: binding?.collision || null
  });
}

function materialIndex(value, length) {
  // Fail closed (GI-MATERIAL-01): an invalid numeric index never aliases
  // another valid material via modulo/abs. Valid only when finite integer in
  // [0, length). Absent values are invalid; callers decide neutral/unresolved.
  if (!length) return -1;
  if (value === null || value === undefined || value === "") return -1;
  const number = Number(value);
  if (!Number.isFinite(number) || !Number.isInteger(number)) return -1;
  if (number < 0 || number >= length) return -1;
  return number;
}

function sceneCacheId(scene) {
  if (scene === null || scene === undefined) return "scene:null";
  if (typeof scene === "string") return "scene:" + scene;
  if (typeof scene === "object") {
    const id = String(scene.id || scene.sceneId || "");
    const revision = scene.revision ?? scene.version ?? scene.resourceGeneration ?? scene.generation ?? null;
    if (id && revision !== null && revision !== undefined) return "scene:" + id + "@" + String(revision);
    if (id) {
      const fingerprint = hashText32(JSON.stringify({
        id,
        materialSet: scene.materialSet || null,
        palette: scene.palette || scene.coreStyle?.palette || null,
        coreStyle: scene.coreStyle || null
      }));
      return "scene:" + id + "#" + String(fingerprint);
    }
    try {
      return "scene:obj#" + String(hashText32(JSON.stringify(scene)));
    } catch {
      return "scene:obj";
    }
  }
  return "scene:" + String(scene);
}

let nextResolverWorldId = 1;
const resolverWorldIds = new WeakMap();

let nextThemeObjectId = 1;
const resolverThemeObjectIds = new WeakMap();

function themeCacheIdentity(theme) {
  if (theme !== null && (typeof theme === "object" || typeof theme === "function")) {
    let id = resolverThemeObjectIds.get(theme);
    if (!id) {
      id = "t" + String(nextThemeObjectId++);
      resolverThemeObjectIds.set(theme, id);
    }
    return "object:" + id;
  }
  if (theme === null) return "null";
  return `${typeof theme}:${theme}`;
}

function worldOf(map) {
  return map?.worldMap || map || null;
}

function worldIdFor(world) {
  if (!world || (typeof world !== "object" && typeof world !== "function")) return "world:null";
  let id = resolverWorldIds.get(world);
  if (!id) {
    id = "w" + String(nextResolverWorldId++);
    try { resolverWorldIds.set(world, id); } catch { return "world:obj"; }
  }
  return id;
}

function residentCellMutationToken(cell) {
  if (!cell?.fragment || !Number.isSafeInteger(cell.index) || cell.index < 0) return "unknown";
  const fragment = cell.fragment;
  const index = cell.index;
  const floorIndex = fragment.floorMaterialMap?.[index];
  const wallIndex = fragment.wallMaterialMap?.[index];
  const objectIndex = fragment.objectMap?.[index];
  const decorationIndex = fragment.decorationMap?.[index];
  return [
    fragment.collisionMask?.[index] ?? "",
    fragment.floorMask?.[index] ?? 0,
    fragment.wallMask?.[index] ?? 0,
    fragment.objectCollisionMask?.[index] ?? 0,
    fragment.biomeMap?.[index] ?? "",
    floorIndex ?? "",
    wallIndex ?? "",
    objectIndex ?? "",
    decorationIndex ?? "",
    bindingKey("floor", fragment.floorBindings?.[floorIndex] || null),
    bindingKey("wall", fragment.wallBindings?.[wallIndex] || null),
    bindingKey("object", fragment.objectBindings?.[objectIndex] || null),
    bindingKey("decoration", fragment.decorationBindings?.[decorationIndex] || null)
  ].join(";");
}

const WORLD_NEIGHBOR_OFFSETS = Object.freeze([
  [0, 0], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]
]);
const worldCacheTokenStates = new WeakMap();

function worldCacheTokenFor(worldOrView, x, y, kind) {
  const world = worldOf(worldOrView);
  if (!world || (typeof world !== "object" && typeof world !== "function")) return "world:unknown";
  const explicitRevision = Number(world.visualCacheRevision ?? world.visualRevision ?? world.revision ?? world.cacheRevision);
  const baseRevision = Number.isSafeInteger(explicitRevision) && explicitRevision >= 0 ? explicitRevision : 0;
  const signature = [String(baseRevision)];
  for (const [dx, dy] of WORLD_NEIGHBOR_OFFSETS) {
    signature.push(residentCellMutationToken(residentFragmentCell(worldOrView, x + dx, y + dy)));
  }
  const locationKey = String(kind) + "|" + String(x) + "," + String(y);
  let locations = worldCacheTokenStates.get(world);
  if (!locations) {
    locations = new Map();
    worldCacheTokenStates.set(world, locations);
  }
  let state = locations.get(locationKey);
  const nextSignature = signature.join("|");
  if (!state) {
    state = { signature: nextSignature, token: 0 };
    locations.set(locationKey, state);
  } else if (state.signature !== nextSignature) {
    state.signature = nextSignature;
    state.token += 1;
  }
  // The resident-cell signature is a bounded nine-cell observation, not a
  // world scan. Its per-location counter is monotonic and also catches direct
  // typed-array mutation in fixed/chunked resident fragments.
  if (locations.size > 4096) locations.delete(locations.keys().next().value);
  return String(baseRevision) + ":" + String(state.token);
}

function atlasIdentifier(value) {
  if (value && typeof value === "object") {
    if (value.id) return String(value.id);
    // An object atlas reference without a qualified id still carries owner
    // identity; never collapse two packs' same-localId atlases into one key.
    if (value.packId && value.localId) return `${value.packId}:${value.localId}`;
    return String(value.localId || "");
  }
  return String(value || "");
}

function atlasPageIdentifier(value) {
  const raw = value && typeof value === "object" ? value.id || value.page : value;
  return String(raw || "").split(":").at(-1) || "";
}

// Atlas references may be local page ids or qualified atlas/page ids. Both
// loader lifecycle notifications and draw lookup use this one canonical key.
export function atlasMediaKey(page, { atlasId = null, atlas = null } = {}) {
  return atlasIdentifier(atlasId || atlas) + "|" + atlasPageIdentifier(page);
}

function needsAtlasAppearance(appearance) {
  return Boolean(appearance && (
    appearance.tint && String(appearance.tint).toLowerCase() !== "#ffffff"
    || appearance.hsv?.hue
    || appearance.hsv?.saturation !== undefined && appearance.hsv.saturation !== 1
    || appearance.hsv?.value !== undefined && appearance.hsv.value !== 1
    || appearance.hsv?.alpha !== undefined && appearance.hsv.alpha !== 1
  ));
}

function drawAtlasReference(context, source, reference, screenX, screenY, size, orientation, cropped = false) {
  if (!orientation) {
    if (cropped) context.drawImage(source, screenX, screenY, size, size);
    else context.drawImage(source, reference.x, reference.y, reference.width, reference.height, screenX, screenY, size, size);
    return;
  }
  const flipX = Boolean(orientation & 1);
  const flipY = Boolean(orientation & 2);
  context.save();
  context.translate(flipX ? screenX + size : screenX, flipY ? screenY + size : screenY);
  context.scale(flipX ? -1 : 1, flipY ? -1 : 1);
  if (cropped) context.drawImage(source, 0, 0, size, size);
  else context.drawImage(source, reference.x, reference.y, reference.width, reference.height, 0, 0, size, size);
  context.restore();
}

function drawWallEdgeRelief(context, source, reference, screenX, screenY, size, mask, cropped = false) {
  const exposed = WALL_RELIEF_BANDS.filter(edge => !(mask & edge.bit));
  const openCorners = WALL_INNER_CORNER_RELIEF.filter(corner => (mask & corner.first)
    && (mask & corner.second) && !(mask & corner.diagonal));
  if (!exposed.length && !openCorners.length) return false;

  const scale = size / 48;
  context.save();
  context.beginPath();
  for (const edge of exposed) {
    context.rect(
      screenX + edge.x * scale,
      screenY + edge.y * scale,
      edge.width * scale,
      edge.height * scale
    );
  }
  for (const corner of openCorners) {
    const radius = 5 * scale;
    context.moveTo(screenX + corner.x * scale + radius, screenY + corner.y * scale);
    context.arc(screenX + corner.x * scale, screenY + corner.y * scale, radius, 0, Math.PI * 2);
    context.closePath();
  }
  context.clip();
  if (cropped) context.drawImage(source, screenX, screenY, size, size);
  else context.drawImage(source, reference.x, reference.y, reference.width, reference.height, screenX, screenY, size, size);
  context.restore();
  return true;
}

function safeLocalCoordinate(value) {
  let number;
  try {
    number = Number(value);
  } catch {
    return null;
  }
  if (!Number.isFinite(number)) return null;
  const coordinate = Math.floor(number);
  return Number.isSafeInteger(coordinate) ? coordinate : null;
}

function worldTileAt(map, x, y) {
  if (!Number.isSafeInteger(x) || !Number.isSafeInteger(y)) return null;
  // The resolver is an appearance path: it peeks and never generates, so a
  // neighbour outside the materialized window resolves to the declared neutral
  // appearance instead of world content (GB-ACCESS-2 / GB-WINDOW-2(a)).
  // appearance instead of world content (GB-ACCESS-2 / GB-WINDOW-2(a)).
  // GI-READ-01: renderer/autotile must never call a generating compat read.
  if (map?.worldMap) return peekWorldTile(map, x, y);
  const world = map || null;
  if (world && typeof world.peekTileAt === "function") return world.peekTileAt(x, y) || null;
  const hasChunkMachinery = world && (typeof world.getChunk === "function" || typeof world.ensureRegion === "function" || typeof world.ensureChunk === "function" || world.chunks instanceof Map);
  if (hasChunkMachinery) return null;
  return world?.tileAt?.(x, y) || null;
}

function makeMetrics() {
  return {
    semanticResolutions: 0,
    coreProceduralResolutions: 0,
    atlasResolutions: 0,
    atlasImageFallbacks: 0,
    numericMaterialBindings: 0,
    neutralFallbacks: 0,
    unknownCellReads: 0,
    legacyFallbackDraws: 0,
    renderPathCounts: { atlas: 0, semantic: 0, core: 0, neutral: 0, legacy: 0 },
    unresolvedBindings: 0,
    minimapResolutions: 0,
    tilesResolved: 0,
    maskCacheHits: 0,
    maskCacheMisses: 0,
    neighborLightClassifications: 0,
    neighborFullResolves: 0,
    transitionComputations: 0,
    transitionCacheHits: 0,
    atlasDiagnosticEvents: 0,
    atlasMissingKeyFallbacks: 0,
    atlasPendingFallbacks: 0,
    atlasFailedFallbacks: 0
  };
}

function freezeResolved(value) {
  return Object.freeze({ ...value, diagnostics: Object.freeze([...(value.diagnostics || [])]) });
}

/**
 * The only material/visual resource resolver used by WorldMap consumers.
 * WorldMap returns bindings and collision semantics; this class supplies the
 * actual Core, Standard, or installed MOD resource and the minimap meaning.
 */
export class VisualResourceResolver {
  constructor({ coreVisualLibrary = CORE_VISUAL_LIBRARY, materialRegistry = null, resources = null, standardTiles = BUILTIN_STANDARD_TILES, theme = "core:scene-geometry-neutral", imageResolver = null, materialSet = null, tileTintCache = null, runtimeIdentity = null, isRuntimeCurrent = null } = {}) {
    this.coreVisualLibrary = coreVisualLibrary;
    this.materialRegistry = materialRegistry || new MaterialRegistry3();
    this.resources = mapForTypes();
    this.imageResolver = imageResolver;
    this.tileTintCache = tileTintCache;
    this.activeMaterialSetReference = materialSet ? String(materialSet) : null;
    this.activeMaterialSetId = null;
    this.theme = theme || "core:scene-geometry-neutral";
    this.metrics = makeMetrics();
    this.diagnostics = [];
    this._cache = new Map();
    this.resourceGeneration = 0;
    this._materialRegistryRevision = Number(this.materialRegistry.revision) || 0;
    this._maskCache = new Map();
    this._maskCacheLimit = 2048;
    this.atlasMedia = new Map();
    this._recentRenderBuffer = new Array(16);
    this._recentRenderCursor = 0;
    this._recentRenderSize = 0;
    this._lastRenderEntry = null;
    this.atlasMediaMissingHook = null;
    this._atlasDiagEmitted = new Set();
    this.activeOwner = null;
    this.disposed = false;
    this.runtimeIdentity = runtimeIdentity && typeof runtimeIdentity === "object"
      ? Object.freeze({
        modSetHash: runtimeIdentity.modSetHash == null ? null : String(runtimeIdentity.modSetHash),
        loadGeneration: Number.isSafeInteger(runtimeIdentity.loadGeneration) ? runtimeIdentity.loadGeneration : null
      })
      : null;
    this._isRuntimeCurrent = typeof isRuntimeCurrent === "function" ? isRuntimeCurrent : null;
    this.registerCoreResources();
    if (standardTiles) for (const resource of [standardTiles.imageAtlas, standardTiles.materialSet, standardTiles.visualScene]) this.registerResource(resource.resourceType, resource);
    this.registerResources(resources);
    this._refreshActiveMaterialSet();
  }

  registerCoreResources() {
    const core = this.coreVisualLibrary.resources || {};
    for (const resource of [core.materialSet, core.decorationSet, core.objectSet, ...(core.surfaceTreatmentSets || []), ...(core.themedDecorationSets || []), ...(core.scenes || [])]) {
      if (resource) this.registerResource(resource.resourceType, resource);
    }
  }

  registerResource(type, resource, { replace = false } = {}) {
    if (!this.isRuntimeCurrent() || !RESOURCE_TYPES.includes(type) || !resource?.id) return null;
    const id = String(resource.id);
    if (type === "materialSet") {
      if (replace || !this.materialRegistry.hasSet(id)) this.materialRegistry.register(resourcePackId(resource), resource, { replace });
    }
    const existing = this.resources.get(type).get(id);
    // Core resources and the approved Standard library can be encountered
    // again when a resolved pack is registered.  Keep the first equivalent
    // declaration; a normal MOD collision is still rejected by package load.
    // GI-CACHE-02: any newly observable resource invalidates positive,
    // negative, and neutral-fallback entries. A previously cached neutral
    // fallback must never survive the registration that can resolve it,
    // which matters for async loads that register after first draw.
    if (replace || !existing) {
      this.resources.get(type).set(id, resource);
      this._bumpGeneration();
    }
    return id;
  }

  _bumpGeneration() {
    this.resourceGeneration += 1;
    this._materialRegistryRevision = Number(this.materialRegistry?.revision) || 0;
    this._cache.clear();
    this._maskCache.clear();
    return this.resourceGeneration;
  }

  _syncMaterialRegistryRevision() {
    const revision = Number(this.materialRegistry?.revision) || 0;
    if (revision !== this._materialRegistryRevision) this._bumpGeneration();
    return revision;
  }

  setActiveMapOwner(owner) {
    this.activeOwner = owner || null;
    return this.activeOwner;
  }

  dispose() {
    if (this.disposed) return this;
    this.disposed = true;
    this._cache.clear();
    this._maskCache.clear();
    for (const resources of this.resources.values()) resources.clear();
    this.atlasMedia.clear();
    this._atlasDiagEmitted.clear();
    this._recentRenderBuffer.fill(null);
    this._recentRenderSize = 0;
    this._recentRenderCursor = 0;
    this._lastRenderEntry = null;
    this.atlasMediaMissingHook = null;
    this.activeOwner = null;
    this.imageResolver = null;
    this.tileTintCache = null;
    this.activeMaterialSetReference = null;
    this.activeMaterialSetId = null;
    this.materialRegistry?.sets?.clear?.();
    this.materialRegistry?.materials?.clear?.();
    return this;
  }

  isRuntimeCurrent() {
    if (this.disposed) return false;
    if (!this._isRuntimeCurrent) return true;
    try { return this._isRuntimeCurrent() === true; } catch { return false; }
  }

  _checkOwner(owner) {
    if (!this.isRuntimeCurrent()) return false;
    if (!owner || !this.activeOwner) return true;
    return owner === this.activeOwner;
  }

  _atlasMediaKey(page, atlasId = null, atlas = null) {
    return atlasMediaKey(page, { atlasId, atlas });
  }

  notifyAtlasPending(page, { atlasId = null, atlas = null, owner = null } = {}) {
    if (!this._checkOwner(owner)) return false;
    const key = this._atlasMediaKey(page, atlasId, atlas);
    this.atlasMedia.set(key, { state: "pending", generation: this.resourceGeneration, owner: owner || null });
    return true;
  }

  notifyAtlasReady(page, { atlasId = null, atlas = null, owner = null } = {}) {
    if (!this._checkOwner(owner)) return false;
    const key = this._atlasMediaKey(page, atlasId, atlas);
    this.atlasMedia.set(key, { state: "ready", generation: this.resourceGeneration, owner: owner || null });
    return true;
  }

  notifyAtlasFailed(page, { atlasId = null, atlas = null, owner = null, error = null } = {}) {
    if (!this._checkOwner(owner)) return false;
    const key = this._atlasMediaKey(page, atlasId, atlas);
    this.atlasMedia.set(key, { state: "failed", generation: this.resourceGeneration, owner: owner || null, error: error ? String(error) : null });
    return true;
  }

  atlasMediaState(page, { atlasId = null, atlas = null } = {}) {
    const key = this._atlasMediaKey(page, atlasId, atlas);
    return this.atlasMedia.get(key)?.state || null;
  }

  visualTileCacheToken(map, x, y) {
    if (!Number.isSafeInteger(x) || !Number.isSafeInteger(y)) return "world:unknown";
    return worldCacheTokenFor(worldOf(map), x, y, "resolved-tile");
  }

  invalidateNeighborhoodAt(map, x, y, { radius = 1 } = {}) {
    if (!Number.isSafeInteger(x) || !Number.isSafeInteger(y)
      || !Number.isSafeInteger(radius) || radius < 0) return 0;
    const worldKey = worldIdFor(worldOf(map));
    const prefixes = [];
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        prefixes.push(`${worldKey}|${x + dx},${y + dy}|`);
      }
    }
    let removed = 0;
    for (const key of this._maskCache.keys()) {
      let matches = false;
      for (const prefix of prefixes) {
        if (key.startsWith(prefix)) { matches = true; break; }
      }
      if (!matches) continue;
      this._maskCache.delete(key);
      removed += 1;
    }
    return removed;
  }

  registerResources(resources) {
    if (!resources) return this;
    if (resources instanceof Map) {
      for (const [type, values] of resources) for (const resource of values?.values?.() || values || []) this.registerResource(type, resource);
    } else if (Array.isArray(resources)) {
      for (const resource of resources) this.registerResource(resource.resourceType, resource);
    } else if (typeof resources === "object") {
      for (const type of RESOURCE_TYPES) {
        const values = resources[type] || resources[`${type}s`];
        if (values) for (const resource of values instanceof Map ? values.values() : Array.isArray(values) ? values : [values]) this.registerResource(type, resource);
      }
    }
    return this;
  }

  _packResourceEntries(pack, type) {
    // The runtime resource-collection contract is Map<type, Map<id, resource>>
    // (see inspectMod3Archive). This is the single read path for installed
    // pack resources; object property access on the Map would silently match
    // nothing and leave stale builtin declarations authoritative.
    const resources = pack?.resources;
    if (!(resources instanceof Map)) return [];
    const values = resources.get(type);
    if (!values) return [];
    return [...(values.values?.() || [])];
  }

  registerRuntime(runtime) {
    if (!runtime) return this;
    this.registerResources(runtime.resources);
    for (const pack of runtime.packs?.values?.() || []) {
      // A resolved installed resource is authoritative over the bundled copy
      // when it intentionally uses the same fully-qualified Standard id.
      const replaceStandard = pack.id === "yu-standard-tiles";
      if (replaceStandard) {
        for (const type of RESOURCE_TYPES) {
          const entries = this._packResourceEntries(pack, type);
          for (const resource of entries) {
            this.registerResource(type, runtime.resource?.(type, resource.id) || resource, { replace: true });
          }
        }
      } else this.registerResources(pack.resources);
    }
    this._refreshActiveMaterialSet();
    return this;
  }

  scene(reference, fallback = null) {
    const id = qualified(reference, "");
    return this.resources.get("visualScene").get(id) || (fallback ? this.resources.get("visualScene").get(String(fallback)) : null);
  }

  resource(type, id) {
    return this.resources.get(String(type))?.get(String(id)) || null;
  }

  materialSet(id) {
    this._syncMaterialRegistryRevision();
    return this.materialRegistry.getSet(String(id));
  }

  _materialSetReferenceMatches(set, reference) {
    const text = String(reference || "");
    if (!set || !text) return false;
    const id = String(set.id || "");
    return id === text || id.split(":").at(-1) === text;
  }

  _findMaterialSet(reference, { preferActive = true } = {}) {
    this._syncMaterialRegistryRevision();
    const text = String(reference || "");
    if (!text) return null;
    const exact = this.materialRegistry.getSet(text);
    if (exact) return exact;
    // GI-NS-01: qualified identity is canonical. An unqualified reference may
    // only match the active set at draw time. Global unique-local-name search
    // is removed: pack registration must never change an already normalized
    // binding, and ownerless aliases fail closed with a diagnostic upstream.
    if (text.includes(":")) return null;
    const active = this.activeMaterialSetId ? this.materialRegistry.getSet(this.activeMaterialSetId) : null;
    if (preferActive && active && this._materialSetReferenceMatches(active, text)) return active;
    return null;
  }

  canonicalizeMaterialSetReference(reference, ownerPackId = null) {
    const text = String(reference || "");
    if (!text) return null;
    if (text.includes(":")) return this.materialRegistry.getSet(text)?.id || null;
    if (ownerPackId) {
      const qualifiedId = String(ownerPackId) + ":" + text;
      if (this.materialRegistry.getSet(qualifiedId)) return qualifiedId;
      const suffix = ":" + text;
      const owned = [...(this.materialRegistry.sets?.values?.() || [])].filter(set => String(set.id || "").endsWith(suffix) && String(set.id || "").startsWith(String(ownerPackId) + ":"));
      if (owned.length === 1) return owned[0].id;
    }
    return null;
  }

  _refreshActiveMaterialSet() {
    if (!this.activeMaterialSetReference) return this.activeMaterialSetId;
    const set = this._findMaterialSet(this.activeMaterialSetReference, { preferActive: false });
    this.activeMaterialSetId = set?.id || null;
    return this.activeMaterialSetId;
  }

  setActiveMaterialSet(reference) {
    this.activeMaterialSetReference = reference ? String(reference) : null;
    this._bumpGeneration();
    this.activeMaterialSetId = null;
    return this._refreshActiveMaterialSet();
  }

  /**
   * Convert the legacy numeric MOD3 material slot into the same fully
   * qualified binding used by modern WorldMap output.  Explicit bindings are
   * deliberately returned first so a numeric hint can never overwrite them.
   */
  materialBindingForTile(tile, kind, { scene = null, materialSet = null } = {}) {
    this._syncMaterialRegistryRevision();
    if (!tile || !["floor", "wall"].includes(kind)) return tile?.[`${kind}Binding`] || null;
    const explicit = tile[`${kind}Binding`];
    if (explicit && typeof explicit === "object") return explicit;
    const reference = materialSet || scene?.materialSet || this.activeMaterialSetReference || this.activeMaterialSetId;
    const set = this._findMaterialSet(reference);
    if (!set) return null;
    const materials = kind === "wall" ? set.walls : set.floors;
    const raw = tile[`${kind}Material`];
    const index = materialIndex(raw, materials.length);
    const material = index >= 0 ? materials[index] : null;
    if (!material) {
      if (raw !== null && raw !== undefined && raw !== "") {
        this._diagnose("invalid-material-index", { materialSet: set.id, material: raw }, { kind, message: "invalid numeric material index fails closed: " + String(raw) });
      }
      return null;
    }
    this.metrics.numericMaterialBindings += 1;
    const appearance = tile[`${kind}Appearance`];
    return Object.freeze({
      materialSet: set.id,
      material: material.localId,
      ...(appearance ? { appearance } : {})
    });
  }

  resolveTerrainMaterial(tile, kind, options = {}) {
    const binding = this.materialBindingForTile(tile, kind, options);
    return this.resolveBinding(binding, {
      ...options,
      kind,
      allowNeutral: false
    });
  }

  _diagnose(code, binding, context = {}) {
    this.metrics.unresolvedBindings += 1;
    const row = Object.freeze({
      code,
      kind: context.kind || null,
      binding: bindingKey(context.kind || "unknown", binding),
      x: Number.isFinite(Number(context.x)) ? Math.floor(Number(context.x)) : null,
      y: Number.isFinite(Number(context.y)) ? Math.floor(Number(context.y)) : null,
      message: String(context.message || code)
    });
    this.diagnostics.push(row);
    if (this.diagnostics.length > 256) this.diagnostics.shift();
    return row;
  }

  _resolveCoreAsset(kind, assetId, binding, context, neutral = false) {
    const asset = this.coreVisualLibrary.asset(assetId, { required: false });
    if (!asset || asset.kind !== kind) return null;
    const declaredMinimapRole = asset.minimapRole ? String(asset.minimapRole) : null;
    const terrainMinimapRole = ["floor", "wall"].includes(kind) ? normalizeRole(null, kind) : null;
    let appearance = binding?.appearance || {};
    try {
      appearance = this.coreVisualLibrary.appearance(asset.id, appearance, { theme: context.theme || this.theme, scene: context.scene || null });
    } catch (error) {
      if (!neutral) this._diagnose("invalid-core-appearance", binding, { ...context, kind, message: error.message });
    }
    if (!neutral) this.metrics.coreProceduralResolutions += 1;
    return freezeResolved({
      kind,
      source: "core",
      resolvedId: asset.id,
      asset,
      material: null,
      materialSet: null,
      atlas: null,
      appearance,
      minimapRole: declaredMinimapRole || terrainMinimapRole,
      minimapColor: fallbackColor(declaredMinimapRole || terrainMinimapRole, kind),
      hasMinimapRole: Boolean(declaredMinimapRole),
      semanticTags: Object.freeze([...(asset.semanticTags || [])]),
      neutral,
      diagnostics: []
    });
  }

  _neutral(kind, context, original) {
    const assetId = NEUTRAL_ASSETS[kind];
    if (assetId) {
      const result = this._resolveCoreAsset(kind, assetId, {}, context, true);
      this.metrics.neutralFallbacks += 1;
      return freezeResolved({ ...result, source: "neutral", neutral: true, diagnostics: [this._diagnose("neutral-core-fallback", original, { ...context, kind, message: "unresolved binding uses deterministic neutral Core visual" })] });
    }
    this.metrics.neutralFallbacks += 1;
    return freezeResolved({
      kind, source: "neutral", resolvedId: null, asset: null, material: null, materialSet: null, atlas: null,
      appearance: Object.freeze({}), minimapRole: normalizeRole(null, kind), minimapColor: fallbackColor(null, kind), hasMinimapRole: false, semanticTags: Object.freeze([]), neutral: true,
      diagnostics: [this._diagnose("neutral-empty-fallback", original, { ...context, kind })]
    });
  }

  resolveBinding(binding, { kind = "floor", scene = null, theme = this.theme, x = 0, y = 0, worldSeed = 1, allowNeutral = true } = {}) {
    const registryRevision = this._syncMaterialRegistryRevision();
    const context = { kind, scene, theme, x, y, worldSeed };
    const runtimeIdentity = this.runtimeIdentity
      ? `${this.runtimeIdentity.modSetHash || "builtin"}:${this.runtimeIdentity.loadGeneration ?? "unknown"}:${this.isRuntimeCurrent() ? "current" : "stale"}`
      : (this.isRuntimeCurrent() ? "standalone" : "stale");
    if (!binding || typeof binding !== "object") return allowNeutral ? this._neutral(kind, context, binding) : null;
    // GI-CACHE-01: the cache key contains every appearance-affecting context.
    // Scene identity/version, allowNeutral mode, theme, active material set,
    // and the resolver/resource generation are mandatory. Coordinates and
    // worldSeed are omitted: the semantic result is proven independent of them
    // (deterministicVariant uses them only for atlas variation selection).
    const cacheKey = `${kind}|${bindingKey(kind, binding)}|${themeCacheIdentity(theme)}|${sceneCacheId(scene)}|${allowNeutral ? "neutral1" : "neutral0"}|${String(this.activeMaterialSetId || "")}|${String(this.resourceGeneration)}|reg${String(registryRevision)}|runtime:${runtimeIdentity}`;
    const cached = this._cache.get(cacheKey);
    if (cached) return cached;
    if (!this.isRuntimeCurrent()) {
      const fallback = allowNeutral ? this._neutral(kind, context, binding) : null;
      if (fallback) this._cache.set(cacheKey, fallback);
      return fallback;
    }
    if (binding.asset) {
      const resolved = this._resolveCoreAsset(kind, String(binding.asset), binding, context);
      if (resolved) {
        this._cache.set(cacheKey, resolved);
        return resolved;
      }
      this._diagnose("unknown-core-asset", binding, { ...context, message: `unknown Core asset: ${binding.asset}` });
      const fallback = allowNeutral ? this._neutral(kind, context, binding) : null;
      if (fallback) this._cache.set(cacheKey, fallback);
      return fallback;
    }
    const setId = String(binding.materialSet || "");
    const localId = String(binding.material || "");
    if (!setId.includes(":")) {
      this._diagnose("unqualified-material-set", binding, { ...context, message: "materialSet must be fully qualified" });
      return allowNeutral ? this._neutral(kind, context, binding) : null;
    }
    const material = this.materialRegistry.getMaterialInSet(setId, kind, localId);
    const set = this.materialRegistry.getSet(setId);
    if (material && set) {
      const procedural = material.proceduralAsset ? this._resolveCoreAsset(kind, material.proceduralAsset, binding, context) : null;
      const minimapRole = material.hasMinimapRole ? material.minimapRole : normalizeRole(null, kind);
      const namedMinimapColor = set.minimap[minimapRole];
      const defaultMinimapColor = material.hasMinimapRole ? MINIMAP_COLORS[minimapRole] : null;
      // Display colors describe the authored map role independently of atlas pixels.
      const minimapColor = validColor(namedMinimapColor) ? namedMinimapColor
        : validColor(defaultMinimapColor) ? defaultMinimapColor : material.color || fallbackColor(minimapRole, kind);
      const result = freezeResolved({
        kind,
        source: procedural ? "core" : (material.tile || material.variations.length || Object.keys(material.autotile).length) ? "atlas" : "semantic",
        resolvedId: material.id,
        asset: procedural?.asset || null,
        material,
        materialSet: set.id,
        atlas: set.atlas,
        appearance: procedural?.appearance || binding.appearance || Object.freeze({}),
        minimapRole,
        minimapColor,
        hasMinimapRole: material.hasMinimapRole !== false,
        semanticTags: Object.freeze([...(material.semanticTags || [])]),
        neutral: false,
        diagnostics: []
      });
      if (result.source === "atlas") this.metrics.atlasResolutions += 1;
      else if (result.source === "semantic") this.metrics.semanticResolutions += 1;
      this._cache.set(cacheKey, result);
      return result;
    }
    this._diagnose("unresolved-material-binding", binding, { ...context, message: `material is not registered: ${setId}/${localId}` });
    const fallback = allowNeutral ? this._neutral(kind, context, binding) : null;
    if (fallback) this._cache.set(cacheKey, fallback);
    return fallback;
  }

  resolveTile(tile, { scene = null, theme = this.theme, x = 0, y = 0, worldSeed = 1, allowNeutral = true, materialSet = null } = {}) {
    const terrainKind = terrainKindOf(tile);
    const wallPrimary = terrainKind === "wall";
    const floorBinding = this.materialBindingForTile(tile, "floor", { scene, materialSet });
    const wallBinding = this.materialBindingForTile(tile, "wall", { scene, materialSet });
    const resolvedFloor = this.resolveBinding(floorBinding, { kind: "floor", scene, theme, x, y, worldSeed, allowNeutral: wallPrimary ? false : allowNeutral });
    const resolvedWall = this.resolveBinding(wallBinding, { kind: "wall", scene, theme, x, y, worldSeed, allowNeutral: wallPrimary ? allowNeutral : false });
    const resolvedObject = tile?.objectBinding ? this.resolveBinding(tile.objectBinding, { kind: "object", scene, theme, x, y, worldSeed, allowNeutral }) : null;
    const decorations = (tile?.decorationBindings || []).map(binding => this.resolveBinding(binding, { kind: "decoration", scene, theme, x, y, worldSeed, allowNeutral: false })).filter(Boolean);
    // Objects and decorations are overlays.  The terrain primary always comes
    // from the collision-selected wall/floor binding so an object can never
    // replace the walkability surface underneath it.
    const primary = wallPrimary ? resolvedWall : resolvedFloor;
    this.metrics.tilesResolved += 1;
    return Object.freeze({
      x: Math.floor(Number(x) || 0), y: Math.floor(Number(y) || 0), collision: tile?.collision ? 1 : 0, terrainKind,
      floorBinding, wallBinding,
      floor: resolvedFloor, wall: resolvedWall, object: resolvedObject, decorations: Object.freeze(decorations), primary,
      minimapRole: primary?.minimapRole || (wallPrimary ? resolvedWall?.minimapRole : resolvedFloor?.minimapRole) || "unknown",
      minimapColor: primary?.minimapColor || (wallPrimary ? resolvedWall?.minimapColor : resolvedFloor?.minimapColor) || MINIMAP_COLORS.unknown
    });
  }

  resolveMinimapTile(tile, options = {}) {
    const resolved = this.resolveTile(tile, options);
    this.metrics.minimapResolutions += 1;
    const overlay = [resolved.object, ...resolved.decorations].find(candidate => candidate?.hasMinimapRole && candidate.minimapRole);
    const selected = overlay || resolved.primary;
    return Object.freeze({
      role: selected?.minimapRole || resolved.minimapRole,
      color: selected?.minimapColor || resolved.minimapColor,
      resolvedId: selected?.resolvedId || null,
      source: selected?.source || "neutral"
    });
  }

  recordRenderPath(path, detail = null) {
    if (path === "legacy") this.metrics.legacyFallbackDraws += 1;
    const counts = this.metrics.renderPathCounts;
    if (counts && Object.prototype.hasOwnProperty.call(counts, path)) counts[path] += 1;
    if (!detail) return path;
    // Hot-path guard: consecutive draws of the identical render state reuse
    // the last entry without allocating a record. Field-wise comparison keeps
    // the steady-state cost at integer counting only.
    const renderPath = String(path);
    const materialSet = detail.materialSet != null ? String(detail.materialSet) : null;
    const material = detail.material != null ? String(detail.material) : null;
    const atlas = detail.atlas != null ? String(detail.atlas) : null;
    const page = detail.page != null ? String(detail.page) : null;
    const mediaState = detail.mediaState != null ? String(detail.mediaState) : null;
    const fallbackReason = detail.fallbackReason != null ? String(detail.fallbackReason) : null;
    const last = this._lastRenderEntry;
    if (last && last.renderPath === renderPath && last.materialSet === materialSet
      && last.material === material && last.atlas === atlas && last.page === page && last.mediaState === mediaState
      && last.fallbackReason === fallbackReason) {
      return path;
    }
    const entry = Object.freeze({ renderPath, materialSet, material, atlas, page, mediaState, fallbackReason });
    this._lastRenderEntry = entry;
    if (!Array.isArray(this._recentRenderBuffer) || this._recentRenderBuffer.length !== 16) {
      this._recentRenderBuffer = new Array(16);
      this._recentRenderCursor = 0;
      this._recentRenderSize = 0;
    }
    this._recentRenderBuffer[this._recentRenderCursor] = entry;
    this._recentRenderCursor = (this._recentRenderCursor + 1) % 16;
    if (this._recentRenderSize < 16) this._recentRenderSize += 1;
    return path;
  }

  diagnosticsSnapshot() {
    const ordered = [];
    const size = Math.max(0, Math.min(16, Number(this._recentRenderSize) || 0));
    if (size > 0 && Array.isArray(this._recentRenderBuffer)) {
      const start = (((Number(this._recentRenderCursor) || 0) - size) % 16 + 16) % 16;
      for (let index = 0; index < size; index++) ordered.push(this._recentRenderBuffer[(start + index) % 16]);
    }
    return Object.freeze({
      ...this.metrics,
      resourceGeneration: this.resourceGeneration,
      renderPathCounts: Object.freeze({ ...(this.metrics.renderPathCounts || {}) }),
      recentRenders: Object.freeze(ordered),
      diagnostics: Object.freeze([...this.diagnostics])
    });
  }

  resetDiagnostics() {
    this.metrics = makeMetrics();
    this.diagnostics = [];
    this._recentRenderBuffer = new Array(16);
    this._recentRenderCursor = 0;
    this._recentRenderSize = 0;
    this._lastRenderEntry = null;
    if (this._atlasDiagEmitted) this._atlasDiagEmitted.clear();
  }

  _materialRecordForTile(tile, kind, { scene = null, materialSet = null } = {}) {
    this._syncMaterialRegistryRevision();
    if (!tile || !["floor", "wall"].includes(kind)) return null;
    const explicit = tile[`${kind}Binding`];
    if (explicit && typeof explicit === "object") {
      const setId = String(explicit.materialSet || "");
      const localId = String(explicit.material || "");
      if (setId.includes(":")) return this.materialRegistry.getMaterialInSet(setId, kind, localId);
      return null;
    }
    const reference = materialSet || scene?.materialSet || this.activeMaterialSetReference || this.activeMaterialSetId;
    const set = this._findMaterialSet(reference);
    if (!set) return null;
    const materials = kind === "wall" ? set.walls : set.floors;
    const index = materialIndex(tile[`${kind}Material`], materials.length);
    return index >= 0 ? materials[index] : null;
  }

  _neighborAssetFamilyForTile(tile, kind, { scene = null, materialSet = null } = {}) {
    const explicitAsset = tile?.[`${kind}Binding`]?.asset;
    if (explicitAsset) {
      const asset = this.coreVisualLibrary.asset(String(explicitAsset), { required: false });
      if (asset) return asset.materialFamily || asset.id;
    }
    const record = this._materialRecordForTile(tile, kind, { scene, materialSet });
    if (record?.proceduralAsset) {
      const asset = this.coreVisualLibrary.asset(String(record.proceduralAsset), { required: false });
      if (asset) return asset.materialFamily || asset.id;
    }
    return null;
  }

  _neighborhoodCacheKey(worldOrView, x, y, kind, centerKey) {
    const worldKey = worldIdFor(worldOf(worldOrView));
    const version = worldCacheTokenFor(worldOrView, x, y, kind);
    const registryRevision = this._syncMaterialRegistryRevision();
    return worldKey + "|" + String(x) + "," + String(y) + "|" + String(kind) + "|" + String(centerKey) + "|mat" + String(this.resourceGeneration) + "|reg" + String(registryRevision) + "|v" + String(version);
  }

  _computeNeighborhoodSummary(centerMaterial, centerAssetFamily, tile, map, kind, x, y, { scene = null, materialSet = null } = {}) {
    // GI-AUTO-02: one shared neighborhood classification supplies both the
    // 8-neighbor mask and the 4 cardinal transition edges. Each distinct
    // neighbor is peeked at most once with lightweight semantic
    // classification (material record or asset family). Full appearance
    // resolution is never called per neighbor (neighborFullResolves stays 0).
    const terrainKind = terrainKindOf(tile);
    const world = worldOf(map);
    const inBounds = typeof world?.inBounds === "function" ? world.inBounds.bind(world) : null;
    let unknownCount = 0;
    const connected = new Map();
    const records = new Map();
    const matches = (tx, ty) => {
      if (!Number.isSafeInteger(tx) || !Number.isSafeInteger(ty)) return false;
      // GI-READ-02: fixed-world out-of-domain is a tagged boundary, never a
      // matching neighbor and never a synthesized tile. Unknown (peek miss)
      // is likewise excluded from the connection mask.
      if (inBounds) {
        try { if (!inBounds(tx, ty)) return false; } catch { /* fall through */ }
      }
      const neighbor = worldTileAt(map, tx, ty);
      if (!neighbor) {
        unknownCount += 1;
        return false;
      }
      if (terrainKindOf(neighbor) !== terrainKind) {
        connected.set(tx + "," + ty, false);
        return false;
      }
      let isConnected = false;
      if (centerMaterial) {
        const record = this._materialRecordForTile(neighbor, kind, { scene, materialSet });
        this.metrics.neighborLightClassifications += 1;
        records.set(tx + "," + ty, record);
        isConnected = Boolean(record) && materialConnects(centerMaterial, record);
      } else {
        const family = this._neighborAssetFamilyForTile(neighbor, kind, { scene, materialSet });
        this.metrics.neighborLightClassifications += 1;
        isConnected = Boolean(family && centerAssetFamily && family === centerAssetFamily);
      }
      connected.set(tx + "," + ty, isConnected);
      return isConnected;
    };
    const mask = normalizeBlobMask(neighborMask8(matches, x, y));
    this.metrics.unknownCellReads += unknownCount;
    const edges = [];
    if (centerMaterial) {
      const cardinals = [["top", 0, -1], ["right", 1, 0], ["bottom", 0, 1], ["left", -1, 0]];
      for (const [name, dx, dy] of cardinals) {
        const key = (x + dx) + "," + (y + dy);
        if (connected.get(key)) continue;
        if (inBounds) {
          try { if (!inBounds(x + dx, y + dy)) continue; } catch { /* fall through */ }
        }
        const neighbor = worldTileAt(map, x + dx, y + dy);
        if (!neighbor) continue;
        if (terrainKindOf(neighbor) !== terrainKind) continue;
        let neighborRecord = records.get(key);
        if (neighborRecord === undefined) {
          neighborRecord = this._materialRecordForTile(neighbor, kind, { scene, materialSet });
          this.metrics.neighborLightClassifications += 1;
        }
        if (!neighborRecord) continue;
        if (materialConnects(centerMaterial, neighborRecord)) continue;
        if (transitionOwner(centerMaterial, neighborRecord) !== centerMaterial) continue;
        edges.push(name);
      }
    }
    return { mask, edges: Object.freeze(edges), unknownCount };
  }

  _cachedNeighborhoodSummary(centerMaterial, centerAssetFamily, tile, map, kind, x, y, { scene = null, materialSet = null } = {}) {
    const centerKey = centerMaterial ? ("mat:" + String(centerMaterial.id)) : ("fam:" + String(centerAssetFamily || "none") + ":" + String(kind));
    const key = this._neighborhoodCacheKey(map, x, y, kind, centerKey);
    const cached = this._maskCache.get(key);
    if (cached) {
      this.metrics.maskCacheHits += 1;
      this.metrics.transitionCacheHits += 1;
      return cached;
    }
    this.metrics.maskCacheMisses += 1;
    this.metrics.transitionComputations += 1;
    const summary = this._computeNeighborhoodSummary(centerMaterial, centerAssetFamily, tile, map, kind, x, y, { scene, materialSet });
    const frozen = Object.freeze({ mask: summary.mask, edges: summary.edges, unknownCount: summary.unknownCount });
    this._maskCache.set(key, frozen);
    while (this._maskCache.size > this._maskCacheLimit) {
      const oldest = this._maskCache.keys().next().value;
      this._maskCache.delete(oldest);
    }
    return frozen;
  }

  connectionMaskFor(resolved, map, tile, kind, { scene = null, theme = this.theme, x = 0, y = 0, worldSeed = 1, materialSet = null } = {}) {
    const material = resolved?.material;
    const asset = resolved?.asset;
    if (!material && !asset) return null;
    if (!Number.isSafeInteger(x) || !Number.isSafeInteger(y)) return 0;
    const assetFamily = asset?.materialFamily || asset?.id || null;
    const summary = this._cachedNeighborhoodSummary(material || null, assetFamily, tile, map, kind, x, y, { scene, materialSet });
    return summary.mask;
  }

  tileReferenceFor(resolved, map, tile, kind, { scene = null, theme = this.theme, x = 0, y = 0, worldSeed = 1, materialSet = null } = {}) {
    const material = resolved?.material;
    if (!material) return Object.freeze({ reference: null, connectionMask: null, blob47Index: null });
    const autotile = material.autotile || {};
    let connectionMask = null;
    let canonicalIndex = null;
    let reference = null;
    if (Object.keys(autotile).length) {
      connectionMask = this.connectionMaskFor(resolved, map, tile, kind, {
        scene, theme, x, y, worldSeed, materialSet
      });
      canonicalIndex = blob47Index(connectionMask);
      reference = selectAutotileReference(material, connectionMask, canonicalIndex);
    }
    if (!reference && material.variations.length) {
      reference = material.variations[this.deterministicVariant(resolved, worldSeed, x, y) % material.variations.length];
    }
    if (!reference) reference = material.tile || null;
    return Object.freeze({ reference, connectionMask, blob47Index: canonicalIndex });
  }

  transitionEdgesForTile(tile, resolved, map, kind, { scene = null, theme = this.theme, x = 0, y = 0, worldSeed = 1, materialSet = null } = {}) {
    const material = resolved?.material;
    if (!material || !Number.isSafeInteger(x) || !Number.isSafeInteger(y)) return Object.freeze([]);
    const summary = this._cachedNeighborhoodSummary(material, null, tile, map, kind, x, y, { scene, materialSet });
    return summary.edges;
  }

  deterministicVariant(resolved, worldSeed, x, y) {
    const count = resolved?.material?.variations?.length || resolved?.asset?.variantCount || 1;
    return count > 1 ? hashText32(`${worldSeed}:${resolved.resolvedId}:${x}:${y}`) % count : 0;
  }
}

function renderDetail(primary, atlasReference = null, mediaState = null, fallbackReason = null) {
  const atlas = primary?.atlas;
  return {
    materialSet: primary?.materialSet != null ? String(primary.materialSet) : null,
    material: primary?.material?.localId || primary?.material?.id || primary?.resolvedId || null,
    atlas: atlas != null && typeof atlas === "object" ? String(atlas.id || "") || null : atlas != null ? String(atlas) : null,
    page: atlasReference?.page != null ? String(atlasReference.page) : null,
    mediaState: mediaState != null ? String(mediaState) : null,
    fallbackReason: fallbackReason != null ? String(fallbackReason) : null
  };
}

function outsideWorldBounds(map, x, y) {
  const world = worldOf(map);
  const bounds = world?.mode === "fixed" ? world.bounds : map?.worldBounds || world?.worldBounds || null;
  if (!bounds || ![bounds.x, bounds.y, bounds.width, bounds.height].every(Number.isSafeInteger)) return false;
  return x < bounds.x || y < bounds.y || x >= bounds.x + bounds.width || y >= bounds.y + bounds.height;
}

function terrainUnderlayPlanForTile(tile, resolved, map, resolver, {
  scene,
  theme,
  worldX,
  worldY,
  worldSeed,
  materialSet,
  terrainUnderlayNeighborCache
}) {
  if (terrainKindOf(tile) !== "wall") return resolveTerrainUnderlayPlan({ tile, resolved });
  const neighbors = {};
  for (const direction of TERRAIN_UNDERLAY_NEIGHBORS) {
    const x = worldX + direction.dx;
    const y = worldY + direction.dy;
    if (!Number.isSafeInteger(x) || !Number.isSafeInteger(y)) {
      neighbors[direction.key] = { state: "unknown" };
      continue;
    }
    const cacheKey = `${x},${y}`;
    if (terrainUnderlayNeighborCache?.has(cacheKey)) {
      neighbors[direction.key] = terrainUnderlayNeighborCache.get(cacheKey);
      continue;
    }
    if (outsideWorldBounds(map, x, y)) {
      neighbors[direction.key] = { state: "world-border" };
    } else {
      const neighborTile = worldTileAt(map, x, y);
      if (!neighborTile || neighborTile.unknown) {
        neighbors[direction.key] = { state: "unknown" };
      } else {
        const neighborResolved = resolver.resolveTerrainMaterial(neighborTile, terrainKindOf(neighborTile), {
          scene, theme, x, y, worldSeed, materialSet
        });
        neighbors[direction.key] = {
          state: "materialized",
          source: terrainUnderlaySourceFromResolved(neighborResolved)
        };
      }
    }
    terrainUnderlayNeighborCache?.set(cacheKey, neighbors[direction.key]);
  }
  return resolveTerrainUnderlayPlan({ tile, resolved, neighbors });
}

// Apply presentation after reading the raw cache, so a World-specific color
// cannot leak into another call through shared neighbor-source entries.
function adaptTerrainUnderlayPlan(plan, tile, resolved, worldX, worldY, adapter) {
  if (typeof adapter !== "function") return plan;
  if (plan.kind === "single") {
    if (plan.center?.state !== "materialized") return plan;
    const center = adapter(plan.center, { worldX, worldY });
    return center === plan.center ? plan : resolveTerrainUnderlayPlan({ tile, centerSource: center });
  }
  if (plan.kind !== "neighbor-field") return plan;
  let neighbors = null;
  for (const { key, dx, dy } of TERRAIN_UNDERLAY_NEIGHBORS) {
    const source = plan.neighbors[key];
    if (source?.state !== "materialized") continue;
    const adapted = adapter(source, { worldX: worldX + dx, worldY: worldY + dy });
    if (adapted !== source) {
      neighbors ||= { ...plan.neighbors };
      neighbors[key] = adapted;
    }
  }
  return neighbors ? resolveTerrainUnderlayPlan({ tile, resolved, neighbors }) : plan;
}

// Which generator-placed Core overlays a gameplay map draws above its terrain
// chunks. Fixed-tile maps draw their anchors through the fixed-tile overlay
// index ("none" here). A map drawn through a MOD3 visual resolver takes its
// decoration from the visual scene (decoration sets / surface treatments), but
// generator objects are gameplay geometry (they block movement) and must stay
// visible ("objects"); without this they were collision with no draw (MME F4).
// Maps without a resolver keep the legacy objects + decorations ("all").
export function coreSemanticOverlayPolicy(map) {
  if (map?.worldMap?.fixedTileOverlayIndex) return "none";
  if (map?.workshopEntities) return "all";
  if (map?.visualResolver) return "objects";
  return "all";
}

// Optional MEX-09 authored decorations are part of the actual destination.
// Scene-selected ambient decoration keeps the existing policy. Neither a
// producer PASS flag nor arbitrary evidence may enable unrelated cell art.
export function coreSemanticDecorationIds(map,x,y,tile,{objectsOnly=false}={}) {
  const ids=tile?.decorationIds || [];
  if(!objectsOnly) return ids;
  const contract=map?.mmeProfile?.artifact?.descriptor?.bindings?.compositeRecipes;
  const evidence=map?.mmeLandmarkIntegration?.compositeIntegration;
  if(contract?.schemaVersion!=='mme-composite-recipes-v1' || evidence?.schemaVersion!=='mme-composite-evidence-v1'
    || !Array.isArray(contract.recipes) || contract.recipes.length>2 || !Array.isArray(evidence.recipes) || evidence.recipes.length>2) return [];
  const wx=x+(map.originX || 0),wy=y+(map.originY || 0);
  return ids.filter(asset=>contract.recipes.some(r=>{
    if(!Array.isArray(r.decorations) || r.decorations.length>12) return false;
    const placed=evidence.recipes?.find(p=>p.recipeId===r.recipeId && p.version===r.version && p.landmarkId===r.landmarkId);
    const landmark=map.mmeLandmarkIntegration.landmarks?.find(l=>l.id===r.landmarkId);
    if(!placed || placed.origin.x!==landmark?.landmarkCell?.x || placed.origin.y!==landmark?.landmarkCell?.y) return false;
    return r.decorations.some(p=>placed.origin.x+p.x===wx && placed.origin.y+p.y===wy && p.binding.asset===asset);
  }));
}

export function drawResolvedVisualTile(context, map, resolver, x, y, screenX, screenY, size, { scene = null, theme = resolver?.theme, worldSeed = map?.worldSeed || map?.seed || 1, elapsed = 0, accessibility = {}, tile: suppliedTile = null, resolved: suppliedResolved = undefined, materialSet = null, terrainUnderlayNeighborCache = null, terrainUnderlaySourceAdapter = null, drawSemanticOverlays = true } = {}) {
  const localX = safeLocalCoordinate(x);
  const localY = safeLocalCoordinate(y);
  const world = localX === null || localY === null ? null : safeWorldMapCellCoordinates(map, localX, localY);
  if (!world) return { wall: true, resolved: null, prop: null, decal: null, lighting: null };
  const worldX = world.x;
  const worldY = world.y;
  const tile = suppliedTile
    || (map?.worldMap ? worldTileAt(map, worldX, worldY) : null)
    || (typeof map?.peekTileAt === "function" ? (map.peekTileAt(localX, localY) || null) : null)
    || (() => {
      const worldLike = map || null;
      const hasChunkMachinery = worldLike && (typeof worldLike.getChunk === "function" || typeof worldLike.ensureRegion === "function" || typeof worldLike.ensureChunk === "function" || worldLike.chunks instanceof Map);
      if (hasChunkMachinery) return null;
      return worldLike?.tileAt?.(localX, localY) || null;
    })();
  if (!tile && resolver && map?.worldMap) resolver.metrics.unknownCellReads += 1;
  if (!resolver || !tile) return { wall: terrainKindOf(tile) === "wall", resolved: null, prop: null, decal: null, lighting: null };
  const resolved = suppliedResolved === undefined
    ? resolver.resolveTile(tile, { scene, theme, x: worldX, y: worldY, worldSeed, materialSet })
    : suppliedResolved;
  const primary = resolved.primary;
  if (terrainUnderlayNeighborCache) {
    const cacheKey = `${worldX},${worldY}`;
    if (!terrainUnderlayNeighborCache.has(cacheKey)) {
      terrainUnderlayNeighborCache.set(cacheKey, {
        state: "materialized",
        source: terrainUnderlaySourceFromResolved(resolved)
      });
    }
  }
  const rawUnderlayPlan = terrainUnderlayPlanForTile(tile, resolved, map, resolver, {
    scene, theme, worldX, worldY, worldSeed, materialSet, terrainUnderlayNeighborCache
  });
  const underlayPlan = adaptTerrainUnderlayPlan(rawUnderlayPlan, tile, resolved, worldX, worldY, terrainUnderlaySourceAdapter);
  drawTerrainUnderlayPlan(context, underlayPlan, screenX, screenY, size);
  const terrainKind = terrainKindOf(tile);
  let atlasReference = null;
  let connectionMask = null;
  let canonicalIndex = null;
  let atlasTextureOrientation = 0;
  let wallInteriorReference = null;
  let transitionEdges = Object.freeze([]);
  let missingAutotileKey = false;
  let requestedAutotileKey = null;
  let renderPath = primary?.source || "neutral";
  if (primary?.asset) {
    connectionMask = resolver.connectionMaskFor(primary, map, tile, terrainKind, {
      scene, theme, x: worldX, y: worldY, worldSeed, materialSet
    });
    resolver.coreVisualLibrary.canvas(context, primary.asset.id, {
      x: screenX, y: screenY, size, appearance: primary.appearance,
      theme, worldSeed, tileX: worldX, tileY: worldY, timeMs: elapsed, accessibility,
      connectionMask: connectionMask ?? 0
    });
    resolver.recordRenderPath("core", renderDetail(primary));
    renderPath = "core";
  } else if (primary?.material) {
    const selection = resolver.tileReferenceFor(primary, map, tile, terrainKind, {
      scene, theme, x: worldX, y: worldY, worldSeed, materialSet
    });
    atlasReference = selection.reference;
    connectionMask = selection.connectionMask;
    canonicalIndex = selection.blob47Index;
    const autotile = primary.material.autotile || {};
    const autotileFormat = primary.material.autotileKeyFormat || "raw-mask";
    if (Object.keys(autotile).length && Number.isInteger(connectionMask)) {
      requestedAutotileKey = autotileFormat === "raw-mask" ? String(connectionMask) : String(canonicalIndex);
      missingAutotileKey = !Object.prototype.hasOwnProperty.call(autotile, requestedAutotileKey);
      if (missingAutotileKey) {
        const diagKey = `${primary.materialSet}|${primary.material?.localId || primary.material?.id}|${autotileFormat}|${requestedAutotileKey}|g${resolver.resourceGeneration}|missing-key`;
        resolver.metrics.atlasMissingKeyFallbacks += 1;
        if (!resolver._atlasDiagEmitted?.has(diagKey)) {
          resolver._atlasDiagEmitted?.add(diagKey);
          resolver.metrics.atlasDiagnosticEvents += 1;
          resolver._diagnose?.("autotile-key-missing", {
            materialSet: primary.materialSet,
            material: primary.material?.localId || null,
            autotileKeyFormat: autotileFormat,
            requestedKey: requestedAutotileKey,
            connectionMask,
            blob47Index: canonicalIndex
          }, { kind: terrainKind, x: worldX, y: worldY, message: `autotile key is not declared: ${requestedAutotileKey}` });
        }
      }
    }
    if (terrainKind === "wall" && connectionMask !== null) {
      const orientation = wallTextureOrientation(primary.material, worldX, worldY);
      if (orientation) {
        wallInteriorReference = selectAutotileReference(primary.material, 255, blob47Index(255));
        if (wallInteriorReference) atlasTextureOrientation = orientation;
      }
    }
    const image = atlasReference && resolver.imageResolver
      ? resolver.imageResolver(atlasReference.page, atlasReference, { atlas: primary.atlas, materialSet: primary.materialSet })
      : null;
    if (primary.source === "atlas" && atlasReference && image) {
      const doctorDetail = resolver.fm07AtlasFallbackSnapshot ? {
        primarySource: "atlas",
        atlas: primary.atlas,
        atlasId: atlasIdentifier(primary.atlas || primary.materialSet || ""),
        page: atlasReference.page,
        reference: atlasReference,
        materialSet: primary.materialSet,
        material: primary.material?.localId || primary.material?.id || null,
        image,
        mediaState: resolver.atlasMediaState?.(atlasReference?.page, {
          atlasId: atlasIdentifier(primary.atlas || primary.materialSet || ""),
          atlas: primary.atlas
        }) || "ready",
        fallbackCount: resolver.metrics.atlasImageFallbacks,
        tile: { x: worldX, y: worldY, kind: terrainKind }
      } : null;
      const adjusted = needsAtlasAppearance(primary.appearance);
      const tintAtlasReference = (reference, tintMask) => adjusted && resolver.tileTintCache
        ? resolver.tileTintCache.get(image, reference, {
          assetId: `${primary.materialSet}:${primary.material.id}`,
          materialId: primary.material.runtimeId || primary.material.id,
          sourceIdentity: JSON.stringify([
            resolver.runtimeIdentity?.modSetHash || null,
            atlasIdentifier(primary.atlas || primary.materialSet),
            atlasReference.page
          ]),
          theme,
          appearance: primary.appearance,
          connectionMask: tintMask,
          scale: size,
          dpr: globalThis.devicePixelRatio || 1
        })
        : image;
      if (doctorDetail) {
        try {
          if (wallInteriorReference) {
            const base = tintAtlasReference(wallInteriorReference, 255);
            drawAtlasReference(context, base, wallInteriorReference, screenX, screenY, size, atlasTextureOrientation, adjusted && resolver.tileTintCache);
            const relief = tintAtlasReference(atlasReference, connectionMask);
            drawWallEdgeRelief(context, relief, atlasReference, screenX, screenY, size, connectionMask, adjusted && resolver.tileTintCache);
          } else {
            const source = tintAtlasReference(atlasReference, connectionMask);
            drawAtlasReference(context, source, atlasReference, screenX, screenY, size, 0, adjusted && resolver.tileTintCache);
          }
        } catch (error) {
          recordAtlasFallbackDoctorEvent({
            resolver,
            map,
            detail: doctorDetail,
            eventType: "draw-exception",
            reason: "DRAW_EXCEPTION",
            error
          });
          throw error;
        }
      } else if (wallInteriorReference) {
        const base = tintAtlasReference(wallInteriorReference, 255);
        drawAtlasReference(context, base, wallInteriorReference, screenX, screenY, size, atlasTextureOrientation, adjusted && resolver.tileTintCache);
        const relief = tintAtlasReference(atlasReference, connectionMask);
        drawWallEdgeRelief(context, relief, atlasReference, screenX, screenY, size, connectionMask, adjusted && resolver.tileTintCache);
      } else {
        const source = tintAtlasReference(atlasReference, connectionMask);
        drawAtlasReference(context, source, atlasReference, screenX, screenY, size, 0, adjusted && resolver.tileTintCache);
      }
      if (doctorDetail) recordAtlasRecoveryIfNeeded({ resolver, map, detail: doctorDetail });
      resolver.recordRenderPath("atlas", renderDetail(primary, atlasReference, "ready", missingAutotileKey ? "autotile-key-missing" : null));
      renderPath = "atlas";
    } else {
      context.fillStyle = primary.material.representativeColor || primary.material.color || primary.minimapColor || "#52606d";
      context.fillRect(screenX, screenY, size, size);
      renderPath = primary.source === "atlas" ? "semantic" : primary.source || "semantic";
      if (missingAutotileKey && !atlasReference) {
        resolver.recordRenderPath("semantic", renderDetail(primary, null, null, "autotile-key-missing"));
      } else if (primary.source === "atlas" && atlasReference) {
        resolver.metrics.atlasImageFallbacks += 1;
        const atlasId = atlasIdentifier(primary.atlas || primary.materialSet || "");
        const page = atlasPageIdentifier(atlasReference?.page);
        const mediaState = resolver.atlasMediaState?.(atlasReference?.page, { atlasId, atlas: primary.atlas }) || null;
        const effectiveState = mediaState === "failed" || mediaState === "ready" || !resolver.imageResolver ? "failed" : "pending";
        if (resolver.fm07AtlasFallbackSnapshot) recordAtlasFallbackDoctorEvent({
          resolver,
          map,
          detail: {
            primarySource: "atlas",
            atlas: primary.atlas,
            atlasId,
            page: atlasReference.page,
            reference: atlasReference,
            materialSet: primary.materialSet,
            material: primary.material?.localId || primary.material?.id || null,
            image: null,
            mediaState: effectiveState,
            fallbackCount: resolver.metrics.atlasImageFallbacks,
            tile: { x: worldX, y: worldY, kind: terrainKind }
          }
        });
        const fallbackReason = missingAutotileKey
          ? `autotile-key-missing+atlas-image-${effectiveState}`
          : `atlas-image-${effectiveState}`;
        resolver.recordRenderPath("semantic", renderDetail(primary, atlasReference, effectiveState, fallbackReason));
        if (effectiveState === "pending" && !mediaState && typeof resolver.atlasMediaMissingHook === "function") {
          try {
            resolver.atlasMediaMissingHook({
              materialSet: primary.materialSet,
              material: primary.material?.localId || primary.material?.id || null,
              atlas: atlasId,
              page: atlasReference?.page || page || null
            });
          } catch { /* loader wiring never breaks the draw path */ }
        }
        if (effectiveState === "failed") resolver.metrics.atlasFailedFallbacks += 1;
        else resolver.metrics.atlasPendingFallbacks += 1;
        const diagKey = atlasMediaKey(atlasReference?.page, { atlasId, atlas: primary.atlas }) + "|" + String(primary.materialSet) + "/" + String(primary.material?.localId || primary.material?.id) + "|g" + String(resolver.resourceGeneration) + "|" + String(effectiveState);
        if (!resolver._atlasDiagEmitted?.has(diagKey)) {
          resolver._atlasDiagEmitted?.add(diagKey);
          resolver.metrics.atlasDiagnosticEvents += 1;
          resolver._diagnose?.(effectiveState === "failed" ? "atlas-image-failed" : "atlas-image-pending", {
            materialSet: primary.materialSet,
            material: primary.material.localId,
            tile: atlasReference?.page || null
          }, { kind: terrainKind, x: worldX, y: worldY, message: effectiveState === "failed" ? "atlas material image failed" : "atlas material image pending" });
        }
      } else {
        const fallbackReason = missingAutotileKey
          ? "autotile-key-missing"
          : primary.source === "semantic" ? "semantic-material" : null;
        resolver.recordRenderPath(primary.source || "semantic", renderDetail(primary, atlasReference, null, fallbackReason));
      }
    }
    if (primary.material.proceduralOverlay) {
      const shade = hashText32(`${worldX},${worldY}:${primary.material.id}`) % 18;
      context.fillStyle = terrainKind === "wall" ? `rgba(255,255,255,${.025 + shade / 1000})` : `rgba(0,0,0,${.02 + shade / 1200})`;
      context.fillRect(screenX, screenY, size, size);
    }
    transitionEdges = resolver.transitionEdgesForTile(tile, primary, map, terrainKind, {
      scene, theme, x: worldX, y: worldY, worldSeed, materialSet
    });
    if (transitionEdges.length && context.save && context.beginPath && context.stroke) {
      context.save();
      context.strokeStyle = primary.material.representativeColor || primary.material.color;
      context.lineWidth = Math.max(1, size * .05);
      for (const edge of transitionEdges) {
        context.beginPath();
        if (edge === "right") { context.moveTo(screenX + size, screenY); context.lineTo(screenX + size, screenY + size); }
        if (edge === "left") { context.moveTo(screenX, screenY); context.lineTo(screenX, screenY + size); }
        if (edge === "bottom") { context.moveTo(screenX, screenY + size); context.lineTo(screenX + size, screenY + size); }
        if (edge === "top") { context.moveTo(screenX, screenY); context.lineTo(screenX + size, screenY); }
        context.stroke();
      }
      context.restore();
    }
  } else {
    context.fillStyle = primary?.material?.color || primary?.minimapColor || "#52606d";
    context.fillRect(screenX, screenY, size, size);
    resolver.recordRenderPath(primary?.source || "neutral", renderDetail(primary));
    renderPath = primary?.source || "neutral";
  }
  const drawResolvedOverlay = (overlay, overlayX, overlayY, overlaySize) => {
    if (!overlay) return false;
    if (overlay.asset) {
      resolver.coreVisualLibrary.canvas(context, overlay.asset.id, {
        x: overlayX,
        y: overlayY,
        size: overlaySize,
        appearance: overlay.appearance,
        theme,
        scene,
        worldSeed,
        tileX: worldX,
        tileY: worldY,
        timeMs: elapsed,
        accessibility
      });
      resolver.recordRenderPath("core", renderDetail(overlay));
      return true;
    }
    if (overlay.material?.color) {
      context.save();
      context.globalAlpha *= .65;
      context.fillStyle = overlay.material.representativeColor || overlay.material.color;
      context.fillRect(overlayX + overlaySize * .18, overlayY + overlaySize * .18, overlaySize * .64, overlaySize * .64);
      context.restore();
      resolver.recordRenderPath(overlay.source || "semantic", renderDetail(overlay));
      return true;
    }
    return false;
  };
  // Objects and semantic decorations are visual overlays, never alternate
  // terrain.  Resolve and render them here so renderer consumers do not need
  // a second Core/legacy lookup path.
  if (drawSemanticOverlays) for (const decoration of resolved.decorations) drawResolvedOverlay(decoration, screenX, screenY, size);
  if (drawSemanticOverlays && resolved.object?.asset) {
    drawResolvedOverlay(resolved.object, screenX, screenY, size);
    for (const attachment of tile.attachment || []) {
      const attached = resolver.resolveBinding({ asset: attachment.asset, appearance: attachment.appearance }, {
        kind: "decoration", scene, theme, x: worldX, y: worldY, worldSeed
      });
      if (attached?.asset) drawResolvedOverlay(attached, screenX + size * .3, screenY + size * .08, size * .38);
    }
  }
  return {
    wall: terrainKind === "wall",
    terrainKind,
    resolved,
    underlayPlan,
    underlayMaterialSetIds: [...new Set([
      underlayPlan.center?.materialSetId,
      ...TERRAIN_UNDERLAY_NEIGHBORS.map(({ key }) => underlayPlan.neighbors?.[key]?.materialSetId)
    ].filter(Boolean).map(String))],
    atlasReference,
    connectionMask,
    blob47Index: canonicalIndex,
    atlasTextureOrientation,
    transitionEdges,
    renderPath,
    prop: resolved.object?.asset ? { appearance: resolved.object.appearance, asset: resolved.object.asset } : null,
    decal: resolved.decorations[0] || null,
    lighting: null
  };
}

export const VISUAL_RESOLVER_RESOURCE_TYPES = RESOURCE_TYPES;
