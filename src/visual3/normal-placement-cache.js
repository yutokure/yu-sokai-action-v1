const NORMAL_PLACEMENT_CACHE_FIELDS = Object.freeze([
  "map",
  "worldMap",
  "resolver",
  "visualScene",
  "visualRecipeSets",
  "recipeIndex",
  "sets",
  "mod3",
  "theme",
  "resourceGeneration",
  "materialRegistryRevision",
  "worldSeed",
  "quality",
  "mapWidth",
  "mapHeight",
  "originX",
  "originY",
  "infiniteScenery",
  "recipeSignature",
  "sceneSignature",
  "weightsSignature"
]);

export const NORMAL_VISUAL_PLACEMENT_CHUNK_SIZE = 8;
export const NORMAL_VISUAL_PLACEMENT_CACHE_MAX_CHUNKS = 256;
const NORMAL_VISUAL_PLACEMENT_TERRAIN_HALO = 1;
const immutableInputSignatures = new WeakMap();
const immutableInputIdentities = new WeakMap();
let nextImmutableInputIdentity = 1;

function stableSnapshotPart(value, ancestors) {
  if (value === null) return "n";
  if (value === undefined) return "u";
  if (typeof value === "boolean") return value ? "b1" : "b0";
  if (typeof value === "number") return `d${Object.is(value, -0) ? "-0" : String(value)}`;
  if (typeof value === "string") return `s${JSON.stringify(value)}`;
  if (typeof value !== "object") return null;
  if (ancestors.has(value)) return null;

  ancestors.add(value);
  try {
    if (Array.isArray(value)) {
      const keys = Reflect.ownKeys(value);
      if (keys.some(key => key !== "length"
        && (typeof key !== "string" || !/^(0|[1-9]\d*)$/.test(key) || Number(key) >= value.length))) return null;
      const parts = [];
      for (let index = 0; index < value.length; index++) {
        const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
        if (descriptor && (!descriptor.enumerable || !("value" in descriptor))) return null;
        const part = stableSnapshotPart(descriptor ? descriptor.value : undefined, ancestors);
        if (part === null) return null;
        parts.push(part);
      }
      return `a[${parts.join(",")}]`;
    }

    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return null;
    const keys = Reflect.ownKeys(value);
    if (keys.some(key => typeof key !== "string")) return null;
    keys.sort();
    const parts = [];
    for (const key of keys) {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor?.enumerable || !("value" in descriptor)) return null;
      const part = stableSnapshotPart(descriptor.value, ancestors);
      if (part === null) return null;
      parts.push(`${JSON.stringify(key)}:${part}`);
    }
    return `o{${parts.join(",")}}`;
  } finally {
    ancestors.delete(value);
  }
}

function immutableSnapshotPart(value, ancestors) {
  if (value === null || (typeof value !== "object" && typeof value !== "function")) {
    return stableSnapshotPart(value, ancestors);
  }
  if (ancestors.has(value) || !Object.isFrozen(value)) return null;
  const known = immutableInputSignatures.get(value);
  if (known !== undefined) return known;

  ancestors.add(value);
  try {
    if (Array.isArray(value)) {
      if (Object.getPrototypeOf(value) !== Array.prototype) return null;
      const keys = Reflect.ownKeys(value);
      if (keys.some(key => key !== "length"
        && (typeof key !== "string" || !/^(0|[1-9]\d*)$/.test(key) || Number(key) >= value.length))) return null;
      const parts = [];
      for (let index = 0; index < value.length; index++) {
        const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
        if (descriptor && (!descriptor.enumerable || !("value" in descriptor))) return null;
        const part = immutableSnapshotPart(descriptor ? descriptor.value : undefined, ancestors);
        if (part === null) return null;
        parts.push(part);
      }
      const signature = `a[${parts.join(",")}]`;
      immutableInputSignatures.set(value, signature);
      return signature;
    }

    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return null;
    const keys = Reflect.ownKeys(value);
    if (keys.some(key => typeof key !== "string")) return null;
    keys.sort();
    const parts = [];
    for (const key of keys) {
      const descriptor = Object.getOwnPropertyDescriptor(value, key);
      if (!descriptor?.enumerable || !("value" in descriptor)) return null;
      const part = immutableSnapshotPart(descriptor.value, ancestors);
      if (part === null) return null;
      parts.push(`${JSON.stringify(key)}:${part}`);
    }
    const signature = `o{${parts.join(",")}}`;
    immutableInputSignatures.set(value, signature);
    return signature;
  } finally {
    ancestors.delete(value);
  }
}

/** Return an exact snapshot for plain data. Unsupported values fail closed. */
export function normalVisualPlacementInputSnapshot(value) {
  try {
    return stableSnapshotPart(value, new Set());
  } catch {
    return null;
  }
}

/**
 * Return a memoized snapshot only when the complete value tree is immutable.
 * Callers must use the uncached placement path when this returns null.
 */
export function normalVisualPlacementImmutableInputSignature(value) {
  try {
    return immutableSnapshotPart(value, new Set());
  } catch {
    return null;
  }
}

function terrainValueSignature(value, ancestors = new Set()) {
  if (value === null || (typeof value !== "object" && typeof value !== "function")) {
    return stableSnapshotPart(value, new Set());
  }
  if (Array.isArray(value)) {
    if (ancestors.has(value)) return null;
    ancestors.add(value);
    try {
      if (Object.getPrototypeOf(value) !== Array.prototype) return null;
      const keys = Reflect.ownKeys(value);
      if (keys.some(key => key !== "length"
        && (typeof key !== "string" || !/^(0|[1-9]\d*)$/.test(key) || Number(key) >= value.length))) return null;
      const parts = [];
      for (let index = 0; index < value.length; index++) {
        const descriptor = Object.getOwnPropertyDescriptor(value, String(index));
        if (descriptor && (!descriptor.enumerable || !("value" in descriptor))) return null;
        const part = terrainValueSignature(descriptor ? descriptor.value : undefined, ancestors);
        if (part === null) return null;
        parts.push(`${part.length}:${part}`);
      }
      return `a[${parts.join(",")}]`;
    } catch {
      return null;
    } finally {
      ancestors.delete(value);
    }
  }
  const immutableSignature = normalVisualPlacementImmutableInputSignature(value);
  if (immutableSignature === null) return normalVisualPlacementInputSnapshot(value);
  let identity = immutableInputIdentities.get(value);
  if (identity === undefined) {
    if (!Number.isSafeInteger(nextImmutableInputIdentity)) return null;
    identity = nextImmutableInputIdentity++;
    immutableInputIdentities.set(value, identity);
  }
  return `r${identity}`;
}

/**
 * Fingerprint the cell's own fields without reserializing immutable binding
 * trees for every visible cell and frame. TypedArray-backed values appear as
 * current scalar fields in the tile record and are compared exactly.
 */
export function normalVisualPlacementTerrainCellSignature(tile) {
  try {
    if (!tile || typeof tile !== "object" || Array.isArray(tile)) return null;
    const prototype = Object.getPrototypeOf(tile);
    if (prototype !== Object.prototype && prototype !== null) return null;
    const keys = Reflect.ownKeys(tile);
    if (keys.some(key => typeof key !== "string")) return null;
    keys.sort();
    const parts = [];
    for (const key of keys) {
      const descriptor = Object.getOwnPropertyDescriptor(tile, key);
      if (!descriptor?.enumerable || !("value" in descriptor)) return null;
      const valueSignature = terrainValueSignature(descriptor.value);
      if (valueSignature === null) return null;
      parts.push(`${JSON.stringify(key)}:${valueSignature.length}:${valueSignature}`);
    }
    return `o{${parts.join(",")}}`;
  } catch {
    return null;
  }
}

/** Player, stair, and sandbox state affects a cell's recipe input, not its neighbors. */
export function normalVisualPlacementCellStateSignature({ sandbox = false, playerCell = false, stairsCell = false } = {}) {
  return `s${sandbox ? 1 : 0}p${playerCell ? 1 : 0}t${stairsCell ? 1 : 0}`;
}

export function normalVisualPlacementChunkCoordinates(worldX, worldY) {
  if (!Number.isSafeInteger(worldX) || !Number.isSafeInteger(worldY)) return null;
  return {
    x: Math.floor(worldX / NORMAL_VISUAL_PLACEMENT_CHUNK_SIZE),
    y: Math.floor(worldY / NORMAL_VISUAL_PLACEMENT_CHUNK_SIZE)
  };
}

export function normalVisualPlacementChunkKey(worldX, worldY) {
  const coordinates = normalVisualPlacementChunkCoordinates(worldX, worldY);
  return coordinates ? `${coordinates.x},${coordinates.y}` : null;
}

function safeChunkBounds(chunkX, chunkY) {
  if (!Number.isSafeInteger(chunkX) || !Number.isSafeInteger(chunkY)) return null;
  const left = BigInt(chunkX) * BigInt(NORMAL_VISUAL_PLACEMENT_CHUNK_SIZE);
  const top = BigInt(chunkY) * BigInt(NORMAL_VISUAL_PLACEMENT_CHUNK_SIZE);
  const right = left + BigInt(NORMAL_VISUAL_PLACEMENT_CHUNK_SIZE - 1);
  const bottom = top + BigInt(NORMAL_VISUAL_PLACEMENT_CHUNK_SIZE - 1);
  const minX = Number(left);
  const minY = Number(top);
  const maxX = Number(right);
  const maxY = Number(bottom);
  if (![minX, minY, maxX, maxY, minX - NORMAL_VISUAL_PLACEMENT_TERRAIN_HALO,
    minY - NORMAL_VISUAL_PLACEMENT_TERRAIN_HALO, maxX + NORMAL_VISUAL_PLACEMENT_TERRAIN_HALO,
    maxY + NORMAL_VISUAL_PLACEMENT_TERRAIN_HALO].every(Number.isSafeInteger)) return null;
  return { minX, minY, maxX, maxY };
}

export function normalVisualPlacementCacheMatches(cached, inputs) {
  return Boolean(cached?.chunks instanceof Map
    && cached.terrainSignatures instanceof Map
    && cached.placementSignatures instanceof Map
    && inputs)
    && NORMAL_PLACEMENT_CACHE_FIELDS.every(field => cached[field] === inputs[field]);
}

export function makeNormalVisualPlacementCacheRecord(
  inputs,
  chunks = new Map(),
  terrainSignatures = new Map(),
  placementSignatures = new Map()
) {
  return Object.freeze({ ...inputs, chunks, terrainSignatures, placementSignatures });
}

function touchChunk(chunks, key) {
  const entry = chunks.get(key);
  if (!entry) return null;
  chunks.delete(key);
  chunks.set(key, entry);
  return entry;
}

function cellKey(worldX, worldY) {
  return `${worldX},${worldY}`;
}

function parseChunkKey(key) {
  const separator = key.indexOf(",");
  if (separator < 0) return null;
  const x = Number(key.slice(0, separator));
  const y = Number(key.slice(separator + 1));
  return Number.isSafeInteger(x) && Number.isSafeInteger(y) ? { x, y } : null;
}

function chunkContainsTerrainDependency(bounds, worldX, worldY) {
  return worldX >= bounds.minX - NORMAL_VISUAL_PLACEMENT_TERRAIN_HALO
    && worldX <= bounds.maxX + NORMAL_VISUAL_PLACEMENT_TERRAIN_HALO
    && worldY >= bounds.minY - NORMAL_VISUAL_PLACEMENT_TERRAIN_HALO
    && worldY <= bounds.maxY + NORMAL_VISUAL_PLACEMENT_TERRAIN_HALO;
}

function pruneCellSignatures(chunks, terrainSignatures, placementSignatures) {
  const retainedTerrainCells = new Set();
  const retainedPlacementCells = new Set();
  for (const key of chunks.keys()) {
    const coordinates = parseChunkKey(key);
    const bounds = coordinates ? safeChunkBounds(coordinates.x, coordinates.y) : null;
    if (!bounds) continue;
    for (let worldY = bounds.minY - NORMAL_VISUAL_PLACEMENT_TERRAIN_HALO;
      worldY <= bounds.maxY + NORMAL_VISUAL_PLACEMENT_TERRAIN_HALO; worldY++) {
      for (let worldX = bounds.minX - NORMAL_VISUAL_PLACEMENT_TERRAIN_HALO;
        worldX <= bounds.maxX + NORMAL_VISUAL_PLACEMENT_TERRAIN_HALO; worldX++) {
        retainedTerrainCells.add(cellKey(worldX, worldY));
        if (worldX >= bounds.minX && worldX <= bounds.maxX
          && worldY >= bounds.minY && worldY <= bounds.maxY) {
          retainedPlacementCells.add(cellKey(worldX, worldY));
        }
      }
    }
  }
  for (const key of terrainSignatures.keys()) if (!retainedTerrainCells.has(key)) terrainSignatures.delete(key);
  for (const key of placementSignatures.keys()) if (!retainedPlacementCells.has(key)) placementSignatures.delete(key);
}

/**
 * Resolve and select rows for visible 8x8 absolute-world chunks. Terrain is
 * read once for the union of those chunks and their one-cell halos. Resolver
 * callbacks receive only cells from dirty chunks, in the original y/x order.
 * Returns null when any coordinate or input cannot safely enter this cache.
 */
export function normalVisualPlacementRowsForChunks({
  cached,
  inputs,
  worldBounds,
  readCell,
  resolveCells,
  maxChunks = NORMAL_VISUAL_PLACEMENT_CACHE_MAX_CHUNKS
} = {}) {
  if (!inputs || !worldBounds || typeof readCell !== "function" || typeof resolveCells !== "function"
    || ![worldBounds.minX, worldBounds.minY, worldBounds.maxX, worldBounds.maxY, maxChunks].every(Number.isSafeInteger)
    || worldBounds.minX > worldBounds.maxX || worldBounds.minY > worldBounds.maxY || maxChunks < 1) return null;

  const minChunkX = Math.floor(worldBounds.minX / NORMAL_VISUAL_PLACEMENT_CHUNK_SIZE);
  const minChunkY = Math.floor(worldBounds.minY / NORMAL_VISUAL_PLACEMENT_CHUNK_SIZE);
  const maxChunkX = Math.floor(worldBounds.maxX / NORMAL_VISUAL_PLACEMENT_CHUNK_SIZE);
  const maxChunkY = Math.floor(worldBounds.maxY / NORMAL_VISUAL_PLACEMENT_CHUNK_SIZE);
  const chunkWidth = maxChunkX - minChunkX + 1;
  const chunkHeight = maxChunkY - minChunkY + 1;
  if (!Number.isSafeInteger(chunkWidth) || !Number.isSafeInteger(chunkHeight)
    || chunkWidth <= 0 || chunkHeight <= 0 || chunkWidth * chunkHeight > maxChunks) return null;

  const activeChunks = [];
  const activeKeys = new Set();
  for (let chunkY = minChunkY; chunkY <= maxChunkY; chunkY++) {
    for (let chunkX = minChunkX; chunkX <= maxChunkX; chunkX++) {
      const bounds = safeChunkBounds(chunkX, chunkY);
      if (!bounds) return null;
      const key = `${chunkX},${chunkY}`;
      activeKeys.add(key);
      activeChunks.push({ key, chunkX, chunkY, bounds });
    }
  }

  const previousMatches = normalVisualPlacementCacheMatches(cached, inputs);
  const chunks = previousMatches ? cached.chunks : new Map();
  const terrainSignatures = previousMatches ? cached.terrainSignatures : new Map();
  const placementSignatures = previousMatches ? cached.placementSignatures : new Map();
  const cache = previousMatches
    ? cached
    : makeNormalVisualPlacementCacheRecord(inputs, chunks, terrainSignatures, placementSignatures);
  for (const { key } of activeChunks) touchChunk(chunks, key);

  const terrainCells = new Map();
  try {
    for (const { bounds } of activeChunks) {
      for (let worldY = bounds.minY - NORMAL_VISUAL_PLACEMENT_TERRAIN_HALO;
        worldY <= bounds.maxY + NORMAL_VISUAL_PLACEMENT_TERRAIN_HALO; worldY++) {
        for (let worldX = bounds.minX - NORMAL_VISUAL_PLACEMENT_TERRAIN_HALO;
          worldX <= bounds.maxX + NORMAL_VISUAL_PLACEMENT_TERRAIN_HALO; worldX++) {
          const key = cellKey(worldX, worldY);
          if (terrainCells.has(key)) continue;
          const cell = readCell(worldX, worldY);
          if (!cell || typeof cell.terrainSignature !== "string" || typeof cell.placementSignature !== "string") return null;
          terrainCells.set(key, { ...cell, worldX, worldY });
        }
      }
    }
  } catch {
    return null;
  }

  const changedTerrainCells = [];
  const changedPlacementCells = [];
  let shouldPruneCellSignatures = false;
  for (const [key, cell] of terrainCells) {
    const previousTerrain = terrainSignatures.get(key);
    const previousPlacement = placementSignatures.get(key);
    if (previousTerrain !== undefined && previousTerrain !== cell.terrainSignature) {
      changedTerrainCells.push([cell.worldX, cell.worldY]);
    }
    if (previousPlacement !== undefined && previousPlacement !== cell.placementSignature) {
      changedPlacementCells.push([cell.worldX, cell.worldY]);
    }
    terrainSignatures.set(key, cell.terrainSignature);
    placementSignatures.set(key, cell.placementSignature);
  }
  if (changedTerrainCells.length || changedPlacementCells.length) {
    for (const key of [...chunks.keys()]) {
      const coordinates = parseChunkKey(key);
      const bounds = coordinates ? safeChunkBounds(coordinates.x, coordinates.y) : null;
      if (!bounds) {
        chunks.delete(key);
        shouldPruneCellSignatures = true;
        continue;
      }
      const terrainChanged = changedTerrainCells.some(([worldX, worldY]) =>
        chunkContainsTerrainDependency(bounds, worldX, worldY));
      const placementChanged = changedPlacementCells.some(([worldX, worldY]) =>
        worldX >= bounds.minX && worldX <= bounds.maxX && worldY >= bounds.minY && worldY <= bounds.maxY);
      if (terrainChanged || placementChanged) {
        chunks.delete(key);
        shouldPruneCellSignatures = true;
      }
    }
  }

  const dirtyChunks = [];
  for (const chunk of activeChunks) {
    const previous = chunks.get(chunk.key);
    if (!previous) dirtyChunks.push(chunk);
  }

  const dirtyCells = [];
  for (const chunk of dirtyChunks) {
    for (let worldY = chunk.bounds.minY; worldY <= chunk.bounds.maxY; worldY++) {
      for (let worldX = chunk.bounds.minX; worldX <= chunk.bounds.maxX; worldX++) {
        const cell = terrainCells.get(cellKey(worldX, worldY));
        if (!cell) return null;
        dirtyCells.push(cell);
      }
    }
  }
  dirtyCells.sort((left, right) => left.worldY - right.worldY || left.worldX - right.worldX);

  let resolvedRows;
  try {
    resolvedRows = dirtyCells.length ? resolveCells(dirtyCells) : [];
  } catch {
    return null;
  }
  if (!Array.isArray(resolvedRows) || resolvedRows.length !== dirtyCells.length
    || resolvedRows.some(rows => !Array.isArray(rows))) return null;

  const rowsByChunk = new Map(dirtyChunks.map(chunk => [chunk.key, []]));
  for (let cellIndex = 0; cellIndex < dirtyCells.length; cellIndex++) {
    const cell = dirtyCells[cellIndex];
    const chunkKeyForCell = `${Math.floor(cell.worldX / NORMAL_VISUAL_PLACEMENT_CHUNK_SIZE)},${Math.floor(cell.worldY / NORMAL_VISUAL_PLACEMENT_CHUNK_SIZE)}`;
    const rows = rowsByChunk.get(chunkKeyForCell);
    if (!rows) return null;
    for (const [placementOrder, row] of resolvedRows[cellIndex].entries()) {
      if (!row || typeof row !== "object") return null;
      rows.push({ ...row, worldX: cell.worldX, worldY: cell.worldY, placementOrder });
    }
  }

  for (const chunk of dirtyChunks) {
    chunks.set(chunk.key, {
      rows: rowsByChunk.get(chunk.key)
    });
  }
  while (chunks.size > maxChunks) {
    const offscreenKey = [...chunks.keys()].find(key => !activeKeys.has(key));
    if (offscreenKey === undefined) return null;
    chunks.delete(offscreenKey);
    shouldPruneCellSignatures = true;
  }
  if (shouldPruneCellSignatures) pruneCellSignatures(chunks, terrainSignatures, placementSignatures);

  const rows = [];
  for (const { key } of activeChunks) {
    const entry = chunks.get(key);
    if (!entry) return null;
    for (const row of entry.rows) {
      if (row.worldX < worldBounds.minX || row.worldX > worldBounds.maxX
        || row.worldY < worldBounds.minY || row.worldY > worldBounds.maxY) continue;
      rows.push(row);
    }
  }
  rows.sort((left, right) => left.worldY - right.worldY
    || left.worldX - right.worldX
    || left.placementOrder - right.placementOrder);

  return {
    cache,
    rows,
    stats: Object.freeze({
      terrainCellsRead: terrainCells.size,
      chunksRecomputed: dirtyChunks.length,
      chunkHits: activeChunks.length - dirtyChunks.length,
      chunkCount: chunks.size
    })
  };
}
