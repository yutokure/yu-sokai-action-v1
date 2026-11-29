import { stableStringify } from "../core-visuals/appearance.js";
import { fragmentIndex } from "../worldgen3/map-fragment.js";
import { snapshotFragmentAt } from "../worldgen3/world-snapshot.js";

const DEFAULT_RENDER_CHUNK_SIZE = 8;

export function disposeRenderChunkRecord(record) {
  const canvas = record?.canvas;
  if (!canvas || !("width" in canvas) || !("height" in canvas)) return false;
  try {
    canvas.width = 0;
    canvas.height = 0;
    return true;
  } catch {
    return false;
  }
}

function deleteRenderChunkRecord(renderChunks, key) {
  const record = renderChunks.get(key);
  if (!renderChunks.delete(key)) return false;
  disposeRenderChunkRecord(record);
  return true;
}

export function disposeRenderChunkCache(renderChunks) {
  if (!(renderChunks instanceof Map)) return 0;
  const count = renderChunks.size;
  for (const record of renderChunks.values()) disposeRenderChunkRecord(record);
  renderChunks.clear();
  return count;
}

export function renderChunkRasterPlan({ chunkTiles, displayTileSize, nativeTileSize = null }) {
  const rasterTileSize = nativeTileSize == null ? displayTileSize : nativeTileSize;
  return Object.freeze({
    rasterTileSize,
    width: Math.ceil(chunkTiles * rasterTileSize),
    height: Math.ceil(chunkTiles * rasterTileSize)
  });
}

export function renderChunkCoordinatesForTileBounds(minX, minY, maxX, maxY, chunkSize = DEFAULT_RENDER_CHUNK_SIZE) {
  if (![minX, minY, maxX, maxY, chunkSize].every(Number.isSafeInteger)
    || minX > maxX || minY > maxY || chunkSize < 1) return new Map();
  const coordinates = new Map();
  const minChunkX = Math.floor(minX / chunkSize);
  const maxChunkX = Math.floor(maxX / chunkSize);
  const minChunkY = Math.floor(minY / chunkSize);
  const maxChunkY = Math.floor(maxY / chunkSize);
  for (let chunkY = minChunkY; chunkY <= maxChunkY; chunkY++) {
    for (let chunkX = minChunkX; chunkX <= maxChunkX; chunkX++) {
      coordinates.set(`${chunkX},${chunkY}`, { chunkX, chunkY });
    }
  }
  return coordinates;
}

export function renderChunkCacheContextKey({ revision, quality, tileSize, motionMode, styleKey, fixedResolution = false, nativeAtlasRaster = false, resourceIdentity = null, mmeSceneIdentity = null, mmeSceneReference = null }) {
  const identity = [
    revision,
    quality,
    fixedResolution ? "fixed" : Number(tileSize).toFixed(2),
    motionMode,
    styleKey,
    Boolean(fixedResolution),
    Boolean(nativeAtlasRaster)
  ];
  if (resourceIdentity != null) identity.push(String(resourceIdentity));
  if (mmeSceneIdentity != null) identity.push("mme-scene", String(mmeSceneIdentity), String(mmeSceneReference || ""));
  return JSON.stringify(identity);
}

export function renderChunkCacheKey({ revision, quality, chunkX, chunkY, tileSize, motionMode, styleKey, fixedResolution = false, resourceIdentity = null }) {
  const resourceSuffix = resourceIdentity == null ? "" : `,${encodeURIComponent(String(resourceIdentity))}`;
  const prefix = `${revision},${quality},${chunkX},${chunkY}${resourceSuffix}`;
  return fixedResolution
    ? `${prefix},${motionMode},${styleKey}`
    : `${prefix},${Number(tileSize).toFixed(2)},${motionMode},${styleKey}`;
}

export function getCurrentRenderChunkRecord(renderChunks, key, {
  resolver,
  sourceWorldMap,
  sourceWorldDependencies,
  sourceTerrainDependencySignature = undefined,
  cacheContextKey = undefined
} = {}) {
  if (!(renderChunks instanceof Map)) return null;
  const existing = renderChunks.get(key);
  const contextMatches = cacheContextKey === undefined || existing?.cacheContextKey === cacheContextKey;
  if (contextMatches && renderChunkRecordIsCurrent(existing, resolver, sourceWorldMap, sourceWorldDependencies, sourceTerrainDependencySignature)) {
    renderChunks.delete(key);
    renderChunks.set(key, existing);
    return existing;
  }
  if (existing) deleteRenderChunkRecord(renderChunks, key);
  return null;
}

/**
 * Keep all keys needed by the current draw passes, then use the remaining LRU
 * budget for off-screen chunks from the same render context and WorldMap.
 * Required keys stay protected while row-major terrain and overlay walks run.
 */
export function pruneRenderChunkCache(renderChunks, {
  requiredKeys = [],
  limit = 0,
  contextKey = null,
  resolver = null,
  sourceWorldMap = null
} = {}) {
  if (!(renderChunks instanceof Map)) return 0;
  const required = requiredKeys instanceof Set ? requiredKeys : new Set(requiredKeys || []);
  const requestedLimit = Number.isSafeInteger(limit) && limit >= 0 ? limit : required.size;
  const capacity = Math.max(required.size, requestedLimit);
  const reusable = [];
  let removed = 0;

  for (const [key, record] of renderChunks) {
    if (required.has(key)) {
      if (record?.cacheContextKey !== contextKey
        || record?.resolver !== resolver
        || record?.sourceWorldMap !== sourceWorldMap) {
        deleteRenderChunkRecord(renderChunks, key);
        removed += 1;
      }
      continue;
    }
    if (record?.cacheContextKey !== contextKey
      || record?.resolver !== resolver
      || record?.sourceWorldMap !== sourceWorldMap) {
      deleteRenderChunkRecord(renderChunks, key);
      removed += 1;
      continue;
    }
    reusable.push(key);
  }

  const reusableLimit = Math.max(0, capacity - required.size);
  while (reusable.length > reusableLimit) {
    deleteRenderChunkRecord(renderChunks, reusable.shift());
    removed += 1;
  }
  return removed;
}

export function renderChunkRecordIsCurrent(record, resolver, sourceWorldMap, sourceWorldDependencies, sourceTerrainDependencySignature = undefined) {
  return Boolean(record)
    && record.resolver === resolver
    && record.sourceWorldMap === sourceWorldMap
    && sameWorldChunkDependencies(record.sourceWorldDependencies, sourceWorldDependencies)
    && (sourceTerrainDependencySignature === undefined
      || record.terrainDependencySignature === sourceTerrainDependencySignature);
}

function safeOrigin(value) {
  const origin = Number(value ?? 0);
  return Number.isSafeInteger(origin) ? origin : null;
}

/**
 * Read the resident WorldMap chunks that can contribute terrain to one cached
 * render chunk. The one-cell halo covers autotile and transition neighbors.
 * This is deliberately a direct Map peek: cache validation never materializes
 * an unknown world chunk.
 */
export function worldChunkDependenciesForRenderChunk(world, chunkX, chunkY, {
  renderChunkSize = DEFAULT_RENDER_CHUNK_SIZE,
  halo = 1,
  originX = 0,
  originY = 0
} = {}) {
  const view = world?.worldMap ? world : null;
  const source = view?.worldMap || world;
  const size = Number(source?.chunkSize);
  const tileSpan = Number(renderChunkSize);
  const border = Number(halo);
  const ox = safeOrigin(originX);
  const oy = safeOrigin(originY);
  if (source?.mode !== "chunked" || !(source.chunks instanceof Map)
    || !Number.isSafeInteger(size) || size < 1
    || !Number.isSafeInteger(tileSpan) || tileSpan < 1
    || !Number.isSafeInteger(border) || border < 0
    || !Number.isSafeInteger(chunkX) || !Number.isSafeInteger(chunkY)
    || ox === null || oy === null) return null;

  const minX = ox + chunkX * tileSpan - border;
  const minY = oy + chunkY * tileSpan - border;
  const maxX = ox + (chunkX + 1) * tileSpan - 1 + border;
  const maxY = oy + (chunkY + 1) * tileSpan - 1 + border;
  if (![minX, minY, maxX, maxY].every(Number.isSafeInteger)) return null;

  const dependencies = [];
  for (let cy = Math.floor(minY / size); cy <= Math.floor(maxY / size); cy++) {
    for (let cx = Math.floor(minX / size); cx <= Math.floor(maxX / size); cx++) {
      const key = `${cx},${cy}`;
      const snapshotFragment = view?.readSnapshot ? snapshotFragmentAt(view.readSnapshot, cx * size, cy * size) : null;
      dependencies.push({ key, fragment: snapshotFragment || source.chunks.get(key) || null });
    }
  }
  return dependencies;
}

export function sameWorldChunkDependencies(left, right) {
  if (left === right) return true;
  if (!left || !right || left.length !== right.length) return false;
  for (let index = 0; index < left.length; index++) {
    if (left[index]?.key !== right[index]?.key || left[index]?.fragment !== right[index]?.fragment) return false;
  }
  return true;
}

function boundArrayValue(array, index, fallback = null) {
  return array && index >= 0 && index < array.length ? array[index] ?? fallback : fallback;
}

function terrainBindingSignature(binding, cache) {
  if (!binding || typeof binding !== "object") return "";
  if (cache.has(binding)) return cache.get(binding);
  const material = binding.material && typeof binding.material === "object"
    ? {
      id: binding.material.id ?? null,
      runtimeId: binding.material.runtimeId ?? null,
      connectGroup: binding.material.connectGroup ?? null,
      topology: binding.material.topology ?? null,
      role: binding.material.role ?? null,
      autotileKeyFormat: binding.material.autotileKeyFormat ?? null,
      autotile: binding.material.autotile ?? null
    }
    : binding.material ?? null;
  const signature = stableStringify({
    asset: binding.asset ?? null,
    materialSet: binding.materialSet ?? null,
    material,
    connectGroup: binding.connectGroup ?? null,
    appearance: binding.appearance ?? null,
    collision: binding.collision ?? null,
    topology: binding.topology ?? null,
    role: binding.role ?? null,
    autotileKeyFormat: binding.autotileKeyFormat ?? null,
    autotile: binding.autotile ?? null
  });
  cache.set(binding, signature);
  return signature;
}

function residentTerrainCell(worldOrView, x, y) {
  const view = worldOrView?.worldMap ? worldOrView : null;
  const world = view?.worldMap || worldOrView;
  const snapshotFragment = view?.readSnapshot ? snapshotFragmentAt(view.readSnapshot, x, y) : null;
  if (snapshotFragment) {
    const index = fragmentIndex(snapshotFragment, x, y);
    return index >= 0 ? { state: "resident", fragment: snapshotFragment, index } : { state: "unknown" };
  }
  if (world?.mode === "fixed" && world.fragment) {
    const fragment = world.fragment;
    const bounds = fragment.bounds;
    if (x < bounds.x || y < bounds.y || x >= bounds.x + bounds.width || y >= bounds.y + bounds.height) {
      return { state: "world-border" };
    }
    const localX = x - bounds.x;
    const localY = y - bounds.y;
    return { state: "resident", fragment, index: localY * bounds.width + localX };
  }
  if (world?.mode === "chunked" && world.chunks instanceof Map) {
    const chunkSize = Number(world.chunkSize);
    if (!Number.isSafeInteger(chunkSize) || chunkSize < 1) return { state: "unsupported" };
    const chunkX = Math.floor(x / chunkSize);
    const chunkY = Math.floor(y / chunkSize);
    const fragment = world.chunks.get(`${chunkX},${chunkY}`);
    if (!fragment) return { state: "unknown" };
    const localX = x - chunkX * chunkSize;
    const localY = y - chunkY * chunkSize;
    if (localX < 0 || localY < 0 || localX >= fragment.bounds.width || localY >= fragment.bounds.height) {
      return { state: "unknown" };
    }
    return { state: "resident", fragment, index: localY * fragment.bounds.width + localX };
  }
  return { state: "unsupported" };
}

function terrainCellSignature(world, x, y, bindingSignatures) {
  const cell = residentTerrainCell(world, x, y);
  if (cell.state !== "resident") return [cell.state, x, y];
  const { fragment, index } = cell;
  const floorIndex = Number(boundArrayValue(fragment.floorMaterialMap, index, -1));
  const wallIndex = Number(boundArrayValue(fragment.wallMaterialMap, index, -1));
  return [
    x,
    y,
    "resident",
    boundArrayValue(fragment.floorMask, index, 0),
    boundArrayValue(fragment.wallMask, index, 0),
    floorIndex,
    wallIndex,
    terrainBindingSignature(boundArrayValue(fragment.floorBindings, floorIndex), bindingSignatures),
    terrainBindingSignature(boundArrayValue(fragment.wallBindings, wallIndex), bindingSignatures)
  ];
}

/** Exact terrain state for one render chunk and its autotile/transition halo. */
export function terrainDependencySignatureForRenderChunk(world, chunkX, chunkY, {
  renderChunkSize = DEFAULT_RENDER_CHUNK_SIZE,
  halo = 1,
  originX = 0,
  originY = 0
} = {}) {
  const source = world?.worldMap || world;
  const tileSpan = Number(renderChunkSize);
  const border = Number(halo);
  const ox = safeOrigin(originX);
  const oy = safeOrigin(originY);
  if (!(source?.mode === "fixed" || source?.mode === "chunked")
    || !Number.isSafeInteger(tileSpan) || tileSpan < 1
    || !Number.isSafeInteger(border) || border < 0
    || !Number.isSafeInteger(chunkX) || !Number.isSafeInteger(chunkY)
    || ox === null || oy === null) return null;

  const minX = ox + chunkX * tileSpan - border;
  const minY = oy + chunkY * tileSpan - border;
  const maxX = ox + (chunkX + 1) * tileSpan - 1 + border;
  const maxY = oy + (chunkY + 1) * tileSpan - 1 + border;
  if (![minX, minY, maxX, maxY].every(Number.isSafeInteger)) return null;

  const cells = [];
  const bindingSignatures = new Map();
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) cells.push(terrainCellSignature(world, x, y, bindingSignatures));
  }
  return stableStringify(cells);
}

/** Remove only cached chunks whose terrain used a material set that changed. */
export function invalidateRenderChunksForMaterialSets(renderChunks, materialSetIds) {
  if (!(renderChunks instanceof Map)) return 0;
  const ids = new Set((materialSetIds instanceof Set ? materialSetIds : Array.isArray(materialSetIds) ? materialSetIds : [materialSetIds])
    .filter(value => value != null && String(value).length)
    .map(String));
  if (!ids.size) return 0;
  const targets = [...ids];
  let removed = 0;
  for (const [key, record] of renderChunks) {
    const dependencies = record?.materialSetIds;
    if (!dependencies) continue;
    if (targets.some(id => dependencies.has?.(id) || dependencies.includes?.(id))) {
      deleteRenderChunkRecord(renderChunks, key);
      removed += 1;
    }
  }
  return removed;
}

/**
 * Invalidate terrain records affected by an edited cell, including the
 * neighboring cells whose autotile shape or transition edge depends on it.
 */
export function invalidateVisualTerrainAt(map, x, y, {
  renderChunkSize = DEFAULT_RENDER_CHUNK_SIZE,
  halo = 1
} = {}) {
  if (!map || !Number.isSafeInteger(x) || !Number.isSafeInteger(y)
    || !Number.isSafeInteger(renderChunkSize) || renderChunkSize < 1
    || !Number.isSafeInteger(halo) || halo < 0) {
    return { renderChunks: 0, resolvedTiles: 0, resolverEntries: 0 };
  }

  let resolvedTiles = 0;
  const resolvedCache = map.visualRecipeResolutionCache;
  const originX = safeOrigin(map.originX);
  const originY = safeOrigin(map.originY);
  if (resolvedCache instanceof Map && originX !== null && originY !== null) {
    for (let dy = -halo; dy <= halo; dy++) {
      for (let dx = -halo; dx <= halo; dx++) {
        const worldX = originX + x + dx;
        const worldY = originY + y + dy;
        if (!Number.isSafeInteger(worldX) || !Number.isSafeInteger(worldY)) continue;
        if (resolvedCache.delete(`${worldX},${worldY}`)) resolvedTiles += 1;
      }
    }
  }

  let resolverEntries = 0;
  const world = map.worldMap || map;
  const centerWorldX = originX === null ? x : originX + x;
  const centerWorldY = originY === null ? y : originY + y;
  if (Number.isSafeInteger(centerWorldX) && Number.isSafeInteger(centerWorldY)) {
    resolverEntries = map.visualResolver?.invalidateNeighborhoodAt?.(world, centerWorldX, centerWorldY, { radius: halo }) || 0;
  }

  let renderChunkCount = 0;
  const renderChunks = map.renderChunks;
  if (renderChunks instanceof Map) {
    const minChunkX = Math.floor((x - halo) / renderChunkSize);
    const maxChunkX = Math.floor((x + halo) / renderChunkSize);
    const minChunkY = Math.floor((y - halo) / renderChunkSize);
    const maxChunkY = Math.floor((y + halo) / renderChunkSize);
    for (const [key, record] of renderChunks) {
      if (Number.isSafeInteger(record?.chunkX) && Number.isSafeInteger(record?.chunkY)
        && record.chunkX >= minChunkX && record.chunkX <= maxChunkX
        && record.chunkY >= minChunkY && record.chunkY <= maxChunkY) {
        deleteRenderChunkRecord(renderChunks, key);
        renderChunkCount += 1;
      }
    }
  }
  return { renderChunks: renderChunkCount, resolvedTiles, resolverEntries };
}

/**
 * Invalidate the exact render chunks returned by a fixed-tile placement plan,
 * plus resolver and recipe neighborhoods around its old/new footprint cells.
 */
export function invalidateFixedTilePlacementCaches(map, affectedCells, affectedChunkCoordinates, { halo = 1 } = {}) {
  if (!map || !Array.isArray(affectedCells) || !Array.isArray(affectedChunkCoordinates)
    || !Number.isSafeInteger(halo) || halo < 0) {
    return { renderChunks: 0, resolvedTiles: 0, resolverEntries: 0 };
  }
  const originX = safeOrigin(map.originX);
  const originY = safeOrigin(map.originY);
  if (originX === null || originY === null) return { renderChunks: 0, resolvedTiles: 0, resolverEntries: 0 };
  const changed = affectedCells.filter(cell => Number.isSafeInteger(cell?.x) && Number.isSafeInteger(cell?.y));
  const chunks = new Set(affectedChunkCoordinates.filter(key => typeof key === "string" && /^-?\d+,-?\d+$/.test(key)));
  if (!changed.length && !chunks.size) return { renderChunks: 0, resolvedTiles: 0, resolverEntries: 0 };

  // Minimap caches use map-local coordinates; recipe and resolver caches below use world coordinates.
  const mapWidth = map.width;
  const mapHeight = map.height;
  const minimapColors = map.minimapColors;
  const minimapWorldColors = map.minimapWorldColors;
  if (Number.isSafeInteger(mapWidth) && mapWidth > 0
    && Number.isSafeInteger(mapHeight) && mapHeight > 0
    && (Array.isArray(minimapColors) || minimapWorldColors instanceof Map)) {
    for (const cell of changed) {
      if (cell.x < 0 || cell.y < 0 || cell.x >= mapWidth || cell.y >= mapHeight) continue;
      const index = cell.y * mapWidth + cell.x;
      if (Array.isArray(minimapColors) && Number.isSafeInteger(index) && index < minimapColors.length) {
        minimapColors[index] = undefined;
      }
      if (minimapWorldColors instanceof Map) minimapWorldColors.delete(`${cell.x},${cell.y}`);
    }
  }

  let resolvedTiles = 0;
  const resolvedCache = map.visualRecipeResolutionCache;
  const resolvedCoordinates = new Set();
  for (const cell of changed) {
    const centerX = originX + cell.x;
    const centerY = originY + cell.y;
    if (![centerX, centerY].every(Number.isSafeInteger)) continue;
    for (let dy = -halo; dy <= halo; dy++) {
      for (let dx = -halo; dx <= halo; dx++) resolvedCoordinates.add(`${centerX + dx},${centerY + dy}`);
    }
  }
  if (resolvedCache instanceof Map) {
    for (const key of resolvedCoordinates) if (resolvedCache.delete(key)) resolvedTiles += 1;
  }

  let resolverEntries = 0;
  const world = map.worldMap || map;
  const resolver = map.visualResolver;
  if (typeof resolver?.invalidateNeighborhoodAt === "function") {
    for (const cell of changed) {
      const worldX = originX + cell.x;
      const worldY = originY + cell.y;
      if (![worldX, worldY].every(Number.isSafeInteger)) continue;
      resolverEntries += resolver.invalidateNeighborhoodAt(world, worldX, worldY, { radius: halo }) || 0;
    }
  }

  let renderChunkCount = 0;
  if (map.renderChunks instanceof Map && chunks.size) {
    for (const [key, record] of map.renderChunks) {
      if (Number.isSafeInteger(record?.chunkX) && Number.isSafeInteger(record?.chunkY)
        && chunks.has(`${record.chunkX},${record.chunkY}`)) {
        deleteRenderChunkRecord(map.renderChunks, key);
        renderChunkCount += 1;
      }
    }
  }
  return { renderChunks: renderChunkCount, resolvedTiles, resolverEntries };
}
