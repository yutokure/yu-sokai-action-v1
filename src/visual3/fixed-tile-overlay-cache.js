import { CORE_VISUAL_LIBRARY } from "../core-visuals/catalog.js";
import { stableStringify } from "../core-visuals/appearance.js";
import { applyObjectCollisionMask, rotatedObjectFootprint } from "../core-visuals/bindings.js";
import { fragmentCollision, fragmentIndex } from "../worldgen3/map-fragment.js";

function positionKey(x, y) {
  return `${x},${y}`;
}

function bucketKey(x, y, chunkSize) {
  return `${Math.floor(x / chunkSize)},${Math.floor(y / chunkSize)}`;
}

function isBorder(x, y, width, height) {
  return x === 0 || y === 0 || x === width - 1 || y === height - 1;
}

function anchorBounds(anchor) {
  return {
    minX: anchor.x,
    minY: anchor.y,
    maxX: anchor.x + Math.max(1, anchor.width || 1) - 1,
    maxY: anchor.y + Math.max(1, anchor.height || 1) - 1
  };
}

function appendToBucket(index, anchor) {
  const key = bucketKey(anchor.x, anchor.y, index.chunkSize);
  let bucket = index.buckets.get(key);
  if (!bucket) index.buckets.set(key, bucket = new Map());
  bucket.set(positionKey(anchor.x, anchor.y), anchor);
}

function removeFromBucket(index, anchor) {
  const key = bucketKey(anchor.x, anchor.y, index.chunkSize);
  const bucket = index.buckets.get(key);
  if (!bucket) return;
  bucket.delete(positionKey(anchor.x, anchor.y));
  if (!bucket.size) index.buckets.delete(key);
}

export function createFixedTileOverlayIndex(anchors = [], chunkSize = 8) {
  if (!Number.isSafeInteger(chunkSize) || chunkSize < 1) throw new Error("overlay chunk size must be a positive integer");
  const index = { chunkSize, anchors: new Map(), buckets: new Map(), maxFootprint: 1, revision: 0 };
  for (const source of anchors) {
    const anchor = { ...source, prepared: null };
    const key = positionKey(anchor.x, anchor.y);
    if (index.anchors.has(key)) throw new Error(`duplicate fixed-tile overlay anchor: ${key}`);
    index.anchors.set(key, anchor);
    appendToBucket(index, anchor);
    index.maxFootprint = Math.max(index.maxFootprint, anchor.width || 1, anchor.height || 1);
  }
  return index;
}

export function fixedTileOverlayAppearanceIdentity({
  coreStyleKey = null,
  visualScene = null,
  mapVisualRevision = 0,
  mapVisualTheme = null,
  runtimeGeneration = 0,
  runtimeIdentity = null,
  resourceGeneration = 0,
  coreSourceIdentity = CORE_VISUAL_LIBRARY.sha256,
  accessibility = {}
} = {}) {
  return stableStringify({
    coreStyleKey,
    visualScene: visualScene && {
      id: visualScene.id || null,
      revision: visualScene.revision ?? visualScene.version ?? visualScene.generation ?? null,
      palette: visualScene.palette || null,
      coreStyle: visualScene.coreStyle || null
    },
    mapVisualRevision: Number(mapVisualRevision) || 0,
    mapVisualTheme: mapVisualTheme || null,
    runtimeGeneration: Number(runtimeGeneration) || 0,
    runtimeIdentity: runtimeIdentity && {
      modSetHash: runtimeIdentity.modSetHash || null,
      loadGeneration: Number(runtimeIdentity.loadGeneration) || 0,
      active: runtimeIdentity.active !== false
    },
    resourceGeneration: Number(resourceGeneration) || 0,
    coreSourceIdentity,
    accessibility: {
      reduceMotion: accessibility.reduceMotion === true,
      reduceFlicker: accessibility.reduceFlicker === true
    }
  });
}

/** Prepare a visible anchor only when its fixed-tile appearance inputs change. */
export function prepareFixedTileOverlayAnchor(anchor, identity, prepare) {
  if (!anchor || typeof prepare !== "function") throw new Error("fixed-tile anchor and prepare callback are required");
  if (anchor.prepared && anchor.prepared.appearanceIdentity === identity) return anchor.prepared;
  const prepared = prepare();
  if (prepared && typeof prepared === "object") prepared.appearanceIdentity = identity;
  anchor.prepared = prepared || null;
  return anchor.prepared;
}

export function fixedTileOverlayAnchorsForBounds(index, { minX, minY, maxX, maxY } = {}) {
  if (!index || ![minX, minY, maxX, maxY].every(Number.isSafeInteger) || minX > maxX || minY > maxY) return [];
  const padding = Math.max(0, index.maxFootprint - 1);
  const firstChunkX = Math.floor((minX - padding) / index.chunkSize);
  const firstChunkY = Math.floor((minY - padding) / index.chunkSize);
  const lastChunkX = Math.floor(maxX / index.chunkSize);
  const lastChunkY = Math.floor(maxY / index.chunkSize);
  const found = new Map();
  for (let chunkY = firstChunkY; chunkY <= lastChunkY; chunkY++) {
    for (let chunkX = firstChunkX; chunkX <= lastChunkX; chunkX++) {
      const bucket = index.buckets.get(`${chunkX},${chunkY}`);
      if (!bucket) continue;
      for (const [key, anchor] of bucket) {
        const bounds = anchorBounds(anchor);
        if (bounds.maxX >= minX && bounds.minX <= maxX && bounds.maxY >= minY && bounds.minY <= maxY) found.set(key, anchor);
      }
    }
  }
  return [...found.values()].sort((left, right) => left.y - right.y || left.x - right.x);
}

function affectedRenderChunks(oldAnchor, newAnchor, chunkSize, halo) {
  const candidates = [oldAnchor, newAnchor].filter(Boolean).map(anchorBounds);
  if (!candidates.length) return [];
  const minX = Math.min(...candidates.map(bounds => bounds.minX)) - halo;
  const minY = Math.min(...candidates.map(bounds => bounds.minY)) - halo;
  const maxX = Math.max(...candidates.map(bounds => bounds.maxX)) + halo;
  const maxY = Math.max(...candidates.map(bounds => bounds.maxY)) + halo;
  const result = [];
  for (let chunkY = Math.floor(minY / chunkSize); chunkY <= Math.floor(maxY / chunkSize); chunkY++) {
    for (let chunkX = Math.floor(minX / chunkSize); chunkX <= Math.floor(maxX / chunkSize); chunkX++) {
      result.push(`${chunkX},${chunkY}`);
    }
  }
  return result;
}

export function replaceFixedTileOverlayAnchor(index, x, y, nextAnchor, { halo = 1 } = {}) {
  if (!index || !Number.isSafeInteger(x) || !Number.isSafeInteger(y) || !Number.isSafeInteger(halo) || halo < 0) {
    throw new Error("valid overlay index, position, and halo are required");
  }
  const key = positionKey(x, y);
  const previous = index.anchors.get(key) || null;
  if (nextAnchor && (nextAnchor.x !== x || nextAnchor.y !== y)) throw new Error("replacement overlay anchor must keep its position");
  const next = nextAnchor ? { ...nextAnchor, prepared: null } : null;
  const nextBucketKey = next ? bucketKey(next.x, next.y, index.chunkSize) : null;
  const nextBucket = next && (index.buckets.get(nextBucketKey) || new Map());
  if (previous) {
    index.anchors.delete(key);
    removeFromBucket(index, previous);
  }
  if (next) {
    index.anchors.set(key, next);
    if (!index.buckets.has(nextBucketKey)) index.buckets.set(nextBucketKey, nextBucket);
    nextBucket.set(key, next);
    index.maxFootprint = Math.max(index.maxFootprint, next.width || 1, next.height || 1);
  }
  index.revision += 1;
  return Object.freeze({ previous, next, affectedRenderChunks: Object.freeze(affectedRenderChunks(previous, next, index.chunkSize, halo)) });
}

function objectRecordCells(anchor, fragment, library) {
  const binding = fragment.objectBindings?.[anchor.bindingIndex];
  if (!binding) return [];
  const asset = library.asset(binding.asset);
  return rotatedObjectFootprint(asset.footprint, binding.orientation).map(([dx, dy]) => [anchor.x + dx, anchor.y + dy]);
}

function checkedIndex(value, table, kind) {
  if (!Number.isSafeInteger(value) || value < 0 || value >= table.length || (value > 0 && !table[value])) {
    throw new Error(`${kind} binding index is invalid: ${value}`);
  }
}

function cellsForAnchor(anchor, fragment, library) {
  if (!anchor) return [];
  if (anchor.type !== "object") return [[anchor.x, anchor.y]];
  return objectRecordCells(anchor, fragment, library);
}

/** Validate placement and build all derived collision state without mutating the world. */
export function prepareFixedTilePlacement(world, x, y, placement = {}, {
  library = CORE_VISUAL_LIBRARY,
  halo = 1
} = {}) {
  const fragment = world?.fragment;
  const index = world?.fixedTileOverlayIndex;
  if (!fragment?.fixedTile || !index) throw new Error("world is not a fixed-tile world");
  if (!(index.anchors instanceof Map) || !(index.buckets instanceof Map)) throw new Error("fixed-tile overlay index is invalid");
  if (!Number.isSafeInteger(x) || !Number.isSafeInteger(y)) throw new Error("fixed-tile placement coordinates must be integers");
  if (!Number.isSafeInteger(halo) || halo < 0) throw new Error("fixed-tile placement halo must be a non-negative integer");
  if (!placement || typeof placement !== "object" || Array.isArray(placement)) throw new Error("fixed-tile placement must be an object");
  const { objectBindingIndex = 0, decorationBindingIndex = 0 } = placement;
  const { width, height } = fragment.bounds;
  const cell = fragmentIndex(fragment, x, y);
  if (cell < 0 || isBorder(x, y, width, height)) throw new Error(`fixed-tile placement must be inside the non-border map: ${x},${y}`);
  if (!fragment.floorMask[cell] || fragment.wallMask[cell]) throw new Error(`fixed-tile placement requires floor terrain: ${x},${y}`);
  checkedIndex(objectBindingIndex, fragment.objectBindings, "object");
  checkedIndex(decorationBindingIndex, fragment.decorationBindings, "decoration");
  if (objectBindingIndex && decorationBindingIndex) throw new Error("object and decoration cannot share a fixed-tile anchor");

  const oldObject = fragment.objectMap[cell];
  const oldDecoration = fragment.decorationMap[cell];
  const oldAnchor = index.anchors.get(positionKey(x, y)) || null;
  let nextAnchor = null;
  if (objectBindingIndex) {
    const binding = fragment.objectBindings[objectBindingIndex];
    const asset = library.asset(binding.asset);
    if (asset.footprint.length > 1 && binding.orientation !== 0) throw new Error(`${asset.id} multi-cell orientation must be 0 in fixed-tile v1`);
    const footprint = rotatedObjectFootprint(asset.footprint, binding.orientation);
    const ownKey = positionKey(x, y);
    const reserved = new Map();
    for (const anchor of index.anchors.values()) {
      if (anchor.type !== "object" || positionKey(anchor.x, anchor.y) === ownKey) continue;
      for (const [cellX, cellY] of objectRecordCells(anchor, fragment, library)) reserved.set(positionKey(cellX, cellY), anchor);
    }
    for (const [dx, dy] of footprint) {
      const cellX = x + dx, cellY = y + dy;
      const footprintCell = fragmentIndex(fragment, cellX, cellY);
      if (footprintCell < 0 || isBorder(cellX, cellY, width, height) || !fragment.floorMask[footprintCell] || fragment.wallMask[footprintCell]) {
        throw new Error(`${asset.id} footprint is outside floor at ${cellX},${cellY}`);
      }
      if (reserved.has(positionKey(cellX, cellY))) throw new Error(`${asset.id} overlaps another object at ${cellX},${cellY}`);
      if (fragment.decorationMap[footprintCell] && footprintCell !== cell) throw new Error(`${asset.id} footprint overlaps a decoration at ${cellX},${cellY}`);
    }
    nextAnchor = Object.freeze({
      x, y, index: cell, type: "object", bindingIndex: objectBindingIndex,
      width: Math.max(...footprint.map(([dx]) => dx)) + 1,
      height: Math.max(...footprint.map(([, dy]) => dy)) + 1,
      footprint: Object.freeze(footprint.map(point => Object.freeze([...point])))
    });
  } else if (decorationBindingIndex) {
    for (const anchor of index.anchors.values()) {
      if (anchor.type !== "object" || (anchor.x === x && anchor.y === y)) continue;
      if (objectRecordCells(anchor, fragment, library).some(([cellX, cellY]) => cellX === x && cellY === y)) {
        throw new Error(`decoration at ${x},${y} overlaps object footprint`);
      }
    }
    nextAnchor = Object.freeze({ x, y, index: cell, type: "decoration", bindingIndex: decorationBindingIndex, width: 1, height: 1 });
  }

  const objectMapChanged = oldObject !== objectBindingIndex;
  let nextObjectMap = null;
  let nextCollisionMask = null;
  if (objectMapChanged) {
    nextObjectMap = fragment.objectMap.slice();
    nextObjectMap[cell] = objectBindingIndex;
    nextCollisionMask = fragment.objectCollisionMask.slice();
    applyObjectCollisionMask({ ...fragment, objectMap: nextObjectMap, objectCollisionMask: nextCollisionMask }, { library });
  }
  const visualCells = new Map();
  for (const anchor of [oldAnchor, nextAnchor]) {
    for (const [cellX, cellY] of cellsForAnchor(anchor, fragment, library)) visualCells.set(positionKey(cellX, cellY), Object.freeze({ x: cellX, y: cellY }));
  }
  const collisionCells = new Map();
  for (const anchor of [oldAnchor, nextAnchor]) {
    if (anchor?.type !== "object") continue;
    for (const [cellX, cellY] of cellsForAnchor(anchor, fragment, library)) collisionCells.set(positionKey(cellX, cellY), Object.freeze({ x: cellX, y: cellY }));
  }
  const nextFragment = nextCollisionMask
    ? { ...fragment, objectMap: nextObjectMap, objectCollisionMask: nextCollisionMask }
    : fragment;
  return {
    token: FIXED_TILE_PLACEMENT_PLAN,
    world,
    fragment,
    index,
    indexRevision: index.revision,
    x,
    y,
    cell,
    oldObject,
    oldDecoration,
    objectBindingIndex,
    decorationBindingIndex,
    halo,
    objectMapChanged,
    nextCollisionMask,
    previous: oldAnchor,
    next: nextAnchor,
    visualCells: Object.freeze([...visualCells.values()]),
    collisionCells: Object.freeze([...collisionCells.values()]),
    affectedRenderChunks: Object.freeze(affectedRenderChunks(oldAnchor, nextAnchor, index.chunkSize, halo)),
    collisionFragment: nextFragment
  };
}

const FIXED_TILE_PLACEMENT_PLAN = Symbol("fixed-tile-placement-plan");

export function fixedTilePlacementCollisionAt(world, plan, x, y) {
  if (!plan || plan.token !== FIXED_TILE_PLACEMENT_PLAN || plan.world !== world) throw new Error("fixed-tile placement plan does not belong to this world");
  const collision = fragmentCollision(plan.collisionFragment, x, y);
  return collision === null ? 1 : collision;
}

/** Commit a previously validated plan. No input-dependent work remains after the index update. */
export function commitFixedTilePlacement(world, plan) {
  if (!plan || plan.token !== FIXED_TILE_PLACEMENT_PLAN || plan.world !== world
    || world?.fragment !== plan.fragment || world?.fixedTileOverlayIndex !== plan.index
    || plan.index.revision !== plan.indexRevision
    || (plan.index.anchors.get(positionKey(plan.x, plan.y)) || null) !== plan.previous
    || plan.fragment.objectMap[plan.cell] !== plan.oldObject
    || plan.fragment.decorationMap[plan.cell] !== plan.oldDecoration) {
    throw new Error("fixed-tile placement plan is stale");
  }
  const changed = replaceFixedTileOverlayAnchor(plan.index, plan.x, plan.y, plan.next, { halo: plan.halo });
  plan.fragment.objectMap[plan.cell] = plan.objectBindingIndex;
  plan.fragment.decorationMap[plan.cell] = plan.decorationBindingIndex;
  if (plan.objectMapChanged) plan.fragment.objectCollisionMask.set(plan.nextCollisionMask);
  return Object.freeze({
    previous: plan.previous,
    next: changed.next,
    affectedCells: plan.visualCells,
    affectedCollisionCells: plan.collisionCells,
    affectedRenderChunks: changed.affectedRenderChunks
  });
}

/**
 * Fixed-tile-only low-level placement mutation. Gameplay grid and render-cache
 * synchronization belongs to the game-map integration API.
 */
export function updateFixedTilePlacement(world, x, y, placement = {}, options = {}) {
  const plan = prepareFixedTilePlacement(world, x, y, placement, options);
  return commitFixedTilePlacement(world, plan);
}
