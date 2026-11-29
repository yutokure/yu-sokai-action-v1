import { combineSeed } from "../mods3/hash.js";
import { isFamilyKind } from "./generator-families.js";
import { createMapFragment, fragmentIndex } from "./map-fragment.js";

// Gate D (Findings 27-36): biome / recipe / composition semantics and performance.
//
// The Voronoi region choice used to recompute, per cell, up to 9 neighbour
// region hashes plus a weight-total reduction (Findings 34-36).  Region seeds
// depend only on (seed, regionX, regionY), so they are computed once per
// touched region and reused for every cell.  Weight totals are computed once
// per assignment.  Selection order, tie-breaking, and the total<=0 fallback
// match the pre-Gate-D evaluation exactly, so cached assignment is identical.

function normalizedWeights(entries) {
  const weights = entries.map(entry => Math.max(0, Number(entry.weight) || 0));
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  return { weights, total };
}

function weightedIndexWith(weights, total, roll) {
  if (total <= 0) return 0;
  let cursor = roll * total;
  for (let index = 0; index < weights.length; index++) {
    cursor -= weights[index];
    if (cursor <= 0) return index;
  }
  return weights.length - 1;
}

export function createBiomeAssignment(bounds, entries, { seed = 1, regionSize = 32 } = {}) {
  if (!Array.isArray(entries) || !entries.length) throw new Error("biome-mixには1件以上のbiomeが必要です");
  const size = Math.max(8, Math.min(128, Math.floor(Number(regionSize) || 32)));
  const data = new Uint16Array(bounds.width * bounds.height);
  if (!data.length) return data;
  const { weights, total } = normalizedWeights(entries);
  if (total <= 0) return data;
  // Region seed cache (Findings 35-36): every region tile touched by bounds,
  // plus a one-region halo so the 3x3 neighbour lookup never hashes per cell.
  const minRegionX = Math.floor(bounds.x / size) - 1;
  const minRegionY = Math.floor(bounds.y / size) - 1;
  const maxRegionX = Math.floor((bounds.x + bounds.width - 1) / size) + 1;
  const maxRegionY = Math.floor((bounds.y + bounds.height - 1) / size) + 1;
  const stride = maxRegionX - minRegionX + 1;
  const centersX = new Float64Array(stride * (maxRegionY - minRegionY + 1));
  const centersY = new Float64Array(centersX.length);
  const selected = new Uint16Array(centersX.length);
  for (let ry = minRegionY; ry <= maxRegionY; ry++) {
    for (let rx = minRegionX; rx <= maxRegionX; rx++) {
      const slot = (ry - minRegionY) * stride + (rx - minRegionX);
      const hash = combineSeed(seed, rx, ry, "biome");
      centersX[slot] = (rx + .15 + (hash & 0xffff) / 0xffff * .7) * size;
      centersY[slot] = (ry + .15 + (hash >>> 16) / 0xffff * .7) * size;
      selected[slot] = weightedIndexWith(weights, total, combineSeed(seed, rx, ry, "select") / 4294967295);
    }
  }
  for (let localY = 0; localY < bounds.height; localY++) {
    const y = bounds.y + localY;
    const regionY = Math.floor(y / size);
    for (let localX = 0; localX < bounds.width; localX++) {
      const x = bounds.x + localX;
      const regionX = Math.floor(x / size);
      let bestDistance = Infinity;
      let owner = 0;
      for (let offsetY = -1; offsetY <= 1; offsetY++) {
        for (let offsetX = -1; offsetX <= 1; offsetX++) {
          const slot = (regionY + offsetY - minRegionY) * stride + (regionX + offsetX - minRegionX);
          const distance = Math.hypot(x - centersX[slot], y - centersY[slot]);
          if (distance < bestDistance) {
            bestDistance = distance;
            owner = selected[slot];
          }
        }
      }
      data[localY * bounds.width + localX] = owner;
    }
  }
  return data;
}

// Gate L composition work is observable by design.  The counters describe the
// amount of work requested from a child generator, rather than the amount of
// output that happened to survive owner masking.  Keeping this accounting at
// the shared mixer boundary makes the recipe and meta-composer paths report the
// same contract.
const biomeCompositionWork = {
  generatedArea: 0,
  generatorInvocations: 0,
  fullBoundFallbacks: 0,
  metadataOnlyAcquisitions: 0,
  partitionCount: 0
};

export function biomeCompositionMetrics() {
  return Object.freeze({ ...biomeCompositionWork });
}

export function resetBiomeCompositionMetrics() {
  for (const key of Object.keys(biomeCompositionWork)) biomeCompositionWork[key] = 0;
}

export function recordBiomeGenerationWork(bounds, fullBounds, {
  fullBoundFallback = false,
  metrics = null
} = {}) {
  const area = Math.max(0, Math.floor(Number(bounds?.width) || 0))
    * Math.max(0, Math.floor(Number(bounds?.height) || 0));
  biomeCompositionWork.generatedArea += area;
  biomeCompositionWork.generatorInvocations += 1;
  if (fullBoundFallback) biomeCompositionWork.fullBoundFallbacks += 1;
  if (metrics && typeof metrics === "object") {
    metrics.generatedArea = (Number(metrics.generatedArea) || 0) + area;
    metrics.generatorInvocations = (Number(metrics.generatorInvocations) || 0) + 1;
    if (fullBoundFallback) metrics.fullBoundFallbacks = (Number(metrics.fullBoundFallbacks) || 0) + 1;
  }
  return area;
}

export function recordBiomeMetadataAcquisition(metrics = null) {
  biomeCompositionWork.metadataOnlyAcquisitions += 1;
  if (metrics && typeof metrics === "object") {
    metrics.metadataOnlyAcquisitions = (Number(metrics.metadataOnlyAcquisitions) || 0) + 1;
  }
}

export function recordBiomePartitionCount(count, metrics = null) {
  const value = Math.max(0, Math.floor(Number(count) || 0));
  biomeCompositionWork.partitionCount += value;
  if (metrics && typeof metrics === "object") {
    metrics.partitionCount = (Number(metrics.partitionCount) || 0) + value;
  }
}

const BIOME_PARTITION_DEFAULT_CAP = 128;
const BIOME_PARTITION_MAX_CAP = 256;

function partitionCap(options = {}) {
  const requested = options.maxPartitionsPerOwner
    ?? options.maxPartitions
    ?? options.partitionCap
    ?? BIOME_PARTITION_DEFAULT_CAP;
  return Math.max(1, Math.min(BIOME_PARTITION_MAX_CAP, Math.floor(Number(requested) || BIOME_PARTITION_DEFAULT_CAP)));
}

function normalizedPartitionBounds(bounds) {
  return {
    x: Math.floor(Number(bounds?.x) || 0),
    y: Math.floor(Number(bounds?.y) || 0),
    width: Math.max(0, Math.floor(Number(bounds?.width) || 0)),
    height: Math.max(0, Math.floor(Number(bounds?.height) || 0))
  };
}

function ownerBounds(count) {
  return {
    minX: new Array(count).fill(Infinity),
    minY: new Array(count).fill(Infinity),
    maxX: new Array(count).fill(-Infinity),
    maxY: new Array(count).fill(-Infinity)
  };
}

function updateOwnerBounds(bounds, owner, x, y) {
  if (x < bounds.minX[owner]) bounds.minX[owner] = x;
  if (y < bounds.minY[owner]) bounds.minY[owner] = y;
  if (x > bounds.maxX[owner]) bounds.maxX[owner] = x;
  if (y > bounds.maxY[owner]) bounds.maxY[owner] = y;
}

function boundsFromOwner(ownerBoundsValue) {
  if (!ownerBoundsValue || ownerBoundsValue.maxX < ownerBoundsValue.minX || ownerBoundsValue.maxY < ownerBoundsValue.minY) return null;
  return Object.freeze({
    x: ownerBoundsValue.minX,
    y: ownerBoundsValue.minY,
    width: ownerBoundsValue.maxX - ownerBoundsValue.minX + 1,
    height: ownerBoundsValue.maxY - ownerBoundsValue.minY + 1
  });
}

function componentPartition(component) {
  return Object.freeze({
    x: component.minX,
    y: component.minY,
    width: component.maxX - component.minX + 1,
    height: component.maxY - component.minY + 1
  });
}

function gridPartitionsForOverflowOwners(assignment, bounds, owners, ownerBoundsById, cap, options) {
  const tileStates = new Map();
  for (const owner of owners) {
    const box = boundsFromOwner({
      minX: ownerBoundsById.minX[owner],
      minY: ownerBoundsById.minY[owner],
      maxX: ownerBoundsById.maxX[owner],
      maxY: ownerBoundsById.maxY[owner]
    });
    if (!box) continue;
    const requestedSize = Math.max(1, Math.floor(Number(options.partitionSize) || 1));
    let tileSize = Math.max(requestedSize, Math.ceil(Math.sqrt((box.width * box.height) / cap)));
    while (Math.ceil(box.width / tileSize) * Math.ceil(box.height / tileSize) > cap) tileSize *= 2;
    tileStates.set(owner, {
      box,
      tileSize,
      columns: Math.max(1, Math.ceil(box.width / tileSize)),
      tiles: new Set()
    });
  }

  // One pass serves every overflowed owner.  This avoids multiplying a full
  // assignment scan by the number of biomes when a composition has many
  // candidates.
  for (let localY = 0; localY < bounds.height; localY++) {
    for (let localX = 0; localX < bounds.width; localX++) {
      const owner = Number(assignment[localY * bounds.width + localX]);
      const state = tileStates.get(owner);
      if (!state) continue;
      const worldX = bounds.x + localX;
      const worldY = bounds.y + localY;
      const tileX = Math.floor((worldX - state.box.x) / state.tileSize);
      const tileY = Math.floor((worldY - state.box.y) / state.tileSize);
      state.tiles.add(tileY * state.columns + tileX);
    }
  }

  const result = new Map();
  for (const [owner, state] of tileStates) {
    const partitions = [];
    for (const key of state.tiles) {
      const tileY = Math.floor(key / state.columns);
      const tileX = key - tileY * state.columns;
      partitions.push(Object.freeze({
        x: state.box.x + tileX * state.tileSize,
        y: state.box.y + tileY * state.tileSize,
        width: Math.min(state.tileSize, state.box.width - tileX * state.tileSize),
        height: Math.min(state.tileSize, state.box.height - tileY * state.tileSize)
      }));
    }
    result.set(owner, partitions);
  }
  return result;
}

// Build compact owner-local rectangles.  Connected components provide tight
// rectangles for normal Voronoi/region assignments.  If a malicious or highly
// fragmented assignment would exceed the cap, occupied tiles inside the
// owner's actual extent replace the component list.  The tile fallback is
// deliberately bounded, deterministic, and never expands to an owner's
// global min/max box merely because a few cells are far apart.
export function ownershipPartitions(assignment, bounds, count, options = {}) {
  const normalized = normalizedPartitionBounds(bounds);
  const ownerCount = Math.max(0, Math.floor(Number(count) || 0));
  const result = Array.from({ length: ownerCount }, () => []);
  if (!assignment || assignment.length !== normalized.width * normalized.height || !normalized.width || !normalized.height || !ownerCount) {
    return result;
  }

  const cap = partitionCap(options);
  const area = normalized.width * normalized.height;
  const visited = new Uint8Array(area);
  const stack = new Int32Array(area);
  const components = Array.from({ length: ownerCount }, () => []);
  const componentOverflow = new Uint8Array(ownerCount);
  const ownerExtents = ownerBounds(ownerCount);

  for (let start = 0; start < area; start++) {
    if (visited[start]) continue;
    const owner = Number(assignment[start]);
    visited[start] = 1;
    if (owner < 0 || owner >= ownerCount) continue;

    let top = 0;
    stack[top++] = start;
    let minX = normalized.width;
    let minY = normalized.height;
    let maxX = -1;
    let maxY = -1;
    while (top > 0) {
      const current = stack[--top];
      const localX = current % normalized.width;
      const localY = Math.floor(current / normalized.width);
      minX = Math.min(minX, localX);
      minY = Math.min(minY, localY);
      maxX = Math.max(maxX, localX);
      maxY = Math.max(maxY, localY);

      const left = localX - 1;
      const right = localX + 1;
      const above = localY - 1;
      const below = localY + 1;
      const neighbours = [
        left >= 0 ? current - 1 : -1,
        right < normalized.width ? current + 1 : -1,
        above >= 0 ? current - normalized.width : -1,
        below < normalized.height ? current + normalized.width : -1
      ];
      for (const neighbour of neighbours) {
        if (neighbour < 0 || visited[neighbour] || Number(assignment[neighbour]) !== owner) continue;
        visited[neighbour] = 1;
        stack[top++] = neighbour;
      }
    }

    updateOwnerBounds(ownerExtents, owner, normalized.x + minX, normalized.y + minY);
    updateOwnerBounds(ownerExtents, owner, normalized.x + maxX, normalized.y + maxY);
    if (componentOverflow[owner]) continue;
    if (components[owner].length >= cap) {
      componentOverflow[owner] = 1;
      components[owner].length = 0;
      continue;
    }
    components[owner].push({
      minX: normalized.x + minX,
      minY: normalized.y + minY,
      maxX: normalized.x + maxX,
      maxY: normalized.y + maxY
    });
  }

  const overflowOwners = [];
  for (let owner = 0; owner < ownerCount; owner++) {
    if (componentOverflow[owner]) overflowOwners.push(owner);
    else result[owner] = components[owner].map(componentPartition);
  }
  const overflowPartitions = gridPartitionsForOverflowOwners(
    assignment,
    normalized,
    overflowOwners,
    ownerExtents,
    cap,
    options
  );
  for (const owner of overflowOwners) result[owner] = overflowPartitions.get(owner) || [];
  return result;
}

// Finding 27: per-owner ownership bounding boxes so biome generators run only
// over the cells they can own instead of N x full bounds.  Returns one frozen
// bounds per entry, or null where the entry owns no cell (the caller keeps a
// legacy full-bounds pass there so generator metadata still merges).
export function ownershipBoundsBoxes(assignment, bounds, count) {
  const boxes = new Array(count).fill(null);
  if (!assignment || assignment.length !== bounds.width * bounds.height) {
    return boxes;
  }
  const minX = new Array(count).fill(Infinity);
  const minY = new Array(count).fill(Infinity);
  const maxX = new Array(count).fill(-Infinity);
  const maxY = new Array(count).fill(-Infinity);
  for (let localY = 0; localY < bounds.height; localY++) {
    for (let localX = 0; localX < bounds.width; localX++) {
      const owner = assignment[localY * bounds.width + localX];
      if (owner < 0 || owner >= count) continue;
      const x = bounds.x + localX;
      const y = bounds.y + localY;
      if (x < minX[owner]) minX[owner] = x;
      if (y < minY[owner]) minY[owner] = y;
      if (x > maxX[owner]) maxX[owner] = x;
      if (y > maxY[owner]) maxY[owner] = y;
    }
  }
  for (let index = 0; index < count; index++) {
    if (maxX[index] < minX[index] || maxY[index] < minY[index]) continue;
    boxes[index] = Object.freeze({
      x: minX[index],
      y: minY[index],
      width: maxX[index] - minX[index] + 1,
      height: maxY[index] - minY[index] + 1
    });
  }
  return boxes;
}

const METADATA_ARRAY_FIELDS = Object.freeze([
  "backgroundHints", "visualTags", "floorBindings", "wallBindings", "objectBindings", "decorationBindings"
]);

function metadataObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function metadataValues(value) {
  if (value === undefined || value === null) return [];
  if (value instanceof Set) return [...value];
  return Array.isArray(value) ? value : [value];
}

function copyMetadataValue(value) {
  if (Array.isArray(value)) return value.map(copyMetadataValue);
  if (value instanceof Set) return [...value].map(copyMetadataValue);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, copyMetadataValue(child)]));
  return value;
}

function appendMetadataValues(target, field, values) {
  const incoming = metadataValues(values);
  if (!incoming.length) return;
  if (field === "visualTags") {
    for (const value of incoming) target.visualTags.add(String(value));
    return;
  }
  if (!Array.isArray(target[field])) target[field] = [];
  for (const value of incoming) {
    const normalized = copyMetadataValue(value);
    const key = JSON.stringify(normalized);
    if (!target[field].some(existing => JSON.stringify(existing) === key)) target[field].push(normalized);
  }
}

function collectMetadataSource(source, result, context, seen) {
  if (!source) return;
  if (typeof source === "function") {
    try {
      collectMetadataSource(source({ ...context, metadataOnly: true }), result, context, seen);
    } catch {
      // Metadata is an optional fast path.  A generator that does not expose
      // metadata without terrain work must not make composition fail here.
    }
    return;
  }
  if (!metadataObject(source) || seen.has(source)) return;
  seen.add(source);
  for (const field of METADATA_ARRAY_FIELDS) appendMetadataValues(result, field, source[field]);
  if (metadataObject(source.compatibility)) result.compatibility = { ...(result.compatibility || {}), ...copyMetadataValue(source.compatibility) };
  for (const field of ["metadata", "generatorMetadata", "fragmentMetadata"]) {
    if (source[field] !== source) collectMetadataSource(source[field], result, context, seen);
  }
}

function collectGraphMetadata(definition, result) {
  const graph = definition?.graph;
  if (!metadataObject(graph) || !metadataObject(graph.outputs)) return;
  const nodes = new Map((Array.isArray(graph.nodes) ? graph.nodes : []).map(node => [String(node.id), node]));
  for (const [channel, raw] of Object.entries(graph.outputs)) {
    const reference = typeof raw === "string" ? { node: raw } : raw;
    const node = nodes.get(String(reference?.node || ""));
    const params = node?.params || {};
    if (channel === "backgroundHints") appendMetadataValues(result, "backgroundHints", params.values || params.hints);
    if (channel === "visualTags") appendMetadataValues(result, "visualTags", params.values || params.tags);
    if (reference?.bindings) {
      const field = ({
        floorMaterialMap: "floorBindings",
        wallMaterialMap: "wallBindings",
        objectMap: "objectBindings",
        decorationMap: "decorationBindings"
      })[channel];
      if (field) appendMetadataValues(result, field, reference.bindings);
    }
  }
}

// Declarative metadata is deliberately separate from terrain generation.  It
// covers graph output metadata and optional definition metadata, and it also
// supports a metadata-only callback for host-owned generators.  No fallback
// invokes a normal terrain handler with a large bounds object.
export function metadataForDefinition(definition, context = {}) {
  const result = { backgroundHints: [], visualTags: new Set() };
  const seen = new Set();
  collectMetadataSource(definition, result, context, seen);
  collectGraphMetadata(definition, result);
  return result;
}

export function mergeBiomeMetadata(target, ...sources) {
  for (const source of sources) {
    if (!source) continue;
    appendMetadataValues(target, "backgroundHints", source.backgroundHints);
    appendMetadataValues(target, "visualTags", source.visualTags);
    if (metadataObject(source.compatibility)) target.compatibility = { ...(target.compatibility || {}), ...copyMetadataValue(source.compatibility) };
    for (const field of ["floorBindings", "wallBindings", "objectBindings", "decorationBindings"]) {
      // Metadata-only binding declarations have no cell references yet.  Keep
      // them when the target table is otherwise empty; generated cell bindings
      // remain authoritative once a terrain pass has populated the namespace.
      if ((!Array.isArray(target[field]) || !target[field].some(Boolean)) && Array.isArray(source[field])) {
        target[field] = source[field].map(copyMetadataValue);
      }
    }
  }
  return target;
}

// Finding 29: write the 1-based biome map without the intermediate
// TypedArray .map() allocation the composition paths used before.
export function writeAssignmentBiomeMap(fragment, assignment) {
  const target = fragment.biomeMap;
  const length = Math.min(target.length, assignment.length);
  for (let index = 0; index < length; index++) target[index] = assignment[index] + 1;
  return fragment;
}

// Finding 28: mask a generated biome fragment to its owner without the full
// TypedArray clones createMapFragment(bounds, source) performs.  Only owned
// cells are copied; every other cell stays zero so downstream apply passes
// skip it.  Binding tables, candidates, tags, and compatibility travel with
// the mask exactly as the cloning version carried them.
// Works with any source bounds: ownership is resolved by world coordinates.
export function maskFragmentToOwner(source, assignment, owner, assignmentBounds = null) {
  const result = createMapFragment(source.bounds);
  const bounds = assignmentBounds || source.bounds;
  const stride = bounds.width;
  const inBounds = assignment && assignment.length === bounds.width * bounds.height;
  const cells = result.floorMask.length;
  for (let index = 0; index < cells; index++) {
    const worldX = source.bounds.x + (index % source.bounds.width);
    const worldY = source.bounds.y + Math.floor(index / source.bounds.width);
    const localX = worldX - bounds.x;
    const localY = worldY - bounds.y;
    const owned = inBounds
      && localX >= 0 && localY >= 0 && localX < bounds.width && localY < bounds.height
      && assignment[localY * stride + localX] === owner;
    if (!owned) continue;
    result.floorMask[index] = source.floorMask[index];
    result.wallMask[index] = source.wallMask[index];
    result.floorMaterialMap[index] = source.floorMaterialMap[index];
    result.wallMaterialMap[index] = source.wallMaterialMap[index];
    result.objectMap[index] = source.objectMap[index];
    result.decorationMap[index] = source.decorationMap[index];
    result.objectCollisionMask[index] = source.objectCollisionMask[index];
    result.protectedRouteMask[index] = source.protectedRouteMask[index];
    result.biomeMap[index] = owner + 1;
  }
  result.floorBindings = Array.isArray(source.floorBindings) ? source.floorBindings.slice() : [];
  result.wallBindings = Array.isArray(source.wallBindings) ? source.wallBindings.slice() : [];
  result.objectBindings = Array.isArray(source.objectBindings) ? source.objectBindings.slice() : [null];
  result.decorationBindings = Array.isArray(source.decorationBindings) ? source.decorationBindings.slice() : [null];
  result.decorationCandidates = Array.isArray(source.decorationCandidates)
    ? source.decorationCandidates
      .filter(candidate => {
        const localX = Math.floor(candidate.x) - bounds.x;
        const localY = Math.floor(candidate.y) - bounds.y;
        return localX >= 0 && localY >= 0 && localX < bounds.width && localY < bounds.height
          && assignment[localY * stride + localX] === owner;
      })
      .map(candidate => ({ ...candidate }))
    : [];
  result.backgroundHints = Array.isArray(source.backgroundHints) ? [...source.backgroundHints] : [];
  result.visualTags = new Set(source.visualTags || []);
  if (source.compatibility) result.compatibility = { ...source.compatibility };
  else delete result.compatibility;
  return result;
}

// Finding 27, clip-safety contract: a biome generator may run over a clipped
// ownership box only when its output is a pure function of world coordinates
// (plus seed).  Anything bounds-relative (fixed layout tiling from the local
// origin, neighbourhood morphology, unparameterized radial defaults, nested
// compositions that re-derive their own assignment, meta composers) keeps the
// legacy full-bounds pass so clipped output stays bit-identical.
const CLIP_UNSAFE_GRAPH_NODES = Object.freeze([
  "expand", "erode", "smooth", "remove-islands", "fill-holes",
  "cellular-cave", "domain-warp", "radial-distance"
]);

export function isClipSafeDefinition(definition) {
  if (!definition) return false;
  if (definition.clipSafe === false) return false;
  if (typeof definition.handler === "function") return definition.clipSafe === true;
  if (definition.composition) return false;
  if (definition.kind === "fixed") return false;
  if (definition.kind === "meta-random" || definition.kind === "meta-chaos") return false;
  if (isFamilyKind(definition.kind)) return true;
  if (definition.kind === "cellular-cave") return false;
  if (Array.isArray(definition.graph?.nodes)) {
    return definition.graph.nodes.every(node => {
      if (CLIP_UNSAFE_GRAPH_NODES.includes(node.type) && node.type !== "radial-distance") return false;
      if (node.type === "radial-distance") return Number.isFinite(Number(node.params?.radius));
      return true;
    });
  }
  if (definition.graph) return false;
  return false;
}

export function isClipSafeGenerator(registry, generatorId) {
  try {
    return isClipSafeDefinition(registry?.generator?.(String(generatorId)) ?? null);
  } catch {
    return false;
  }
}
