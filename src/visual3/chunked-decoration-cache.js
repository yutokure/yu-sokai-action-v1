import { renderChunkCoordinatesForTileBounds, worldChunkDependenciesForRenderChunk } from "./render-cache.js";

const CHUNK_SIZE = 8;
const MAX_CHUNKS = 64;
const MAX_ROWS = 16384;
const MAX_FIXED_SNAPSHOT_BYTES = 2 * 1024 * 1024;
const MIN_RECIPE_WEIGHT = .001;
const BINDING_FIELDS = ["floorBindings", "wallBindings", "objectBindings", "decorationBindings"];

function sameValues(left, right) {
  if (!left || !right || left.length !== right.length) return false;
  if (left === right) return true;
  for (let index = 0; index < left.length; index++) {
    if (left[index] !== right[index]) return false;
  }
  return true;
}

function fragmentStamp(cache, fragment, maxBytes = Infinity) {
  const bindings = JSON.stringify(BINDING_FIELDS.map(field => fragment[field]));
  const channels = Object.values(fragment).filter(value => ArrayBuffer.isView(value) && !(value instanceof DataView));
  if (channels.reduce((bytes, channel) => bytes + channel.byteLength, bindings.length * 2) > maxBytes) return null;
  const prior = cache.fragments.get(fragment);
  // Terrain editors can mutate resident channels in place. Inspect the
  // compact arrays once per WorldMap fragment, shared by all local chunks.
  if (prior?.bindings === bindings && prior.channels.length === channels.length
    && channels.every((channel, index) => channel.constructor === prior.channels[index].constructor
      && sameValues(channel, prior.channels[index]))) return prior.stamp;
  const stamp = {};
  cache.fragments.set(fragment, { bindings, channels: channels.map(channel => channel.slice()), stamp });
  return stamp;
}

function groupCandidateSources(candidates, origin) {
  const groups = new Map();
  for (const { x, y, source } of candidates) {
    const key = `${Math.floor((x - origin.x) / CHUNK_SIZE)},${Math.floor((y - origin.y) / CHUNK_SIZE)}`;
    if (!groups.has(key)) groups.set(key, []);
    // Visual recipes use the first ordered source at a cell. Include all
    // current cell/source pairs in order, including cross-fragment anchors.
    groups.get(key).push(x, y, source);
  }
  return groups;
}

function pointInBounds(point, minX, minY, maxX, maxY) {
  return point && point.x >= minX && point.x <= maxX && point.y >= minY && point.y <= maxY;
}

/** Cache resolved rows for fixed or streamed WorldMaps and compose the view in its original order. */
export function chunkedDecorationRows(cached, { map, identity, bounds, origin, candidates, weights, player, stairs, build }) {
  const { minX, minY, maxX, maxY } = bounds;
  const visible = renderChunkCoordinatesForTileBounds(minX, minY, maxX, maxY, CHUNK_SIZE);
  if (!visible.size || visible.size > MAX_CHUNKS) return null;
  const cache = sameValues(cached?.identity, identity) ? cached : {
    identity, fragments: new WeakMap(), chunks: new Map(), retainedRows: 0, hits: 0, builds: 0
  };
  let fixedDependencies = null;
  if (map.worldMap?.mode === "fixed") {
    const fragment = map.worldMap.fragment;
    if (!fragment || (map.readSnapshot && map.readSnapshot !== fragment)) return null;
    const stamp = fragmentStamp(cache, fragment, MAX_FIXED_SNAPSHOT_BYTES);
    if (!stamp) return null;
    fixedDependencies = [stamp];
  }
  const candidateGroups = groupCandidateSources(candidates, origin);
  const checkedFragments = new Map();
  const rows = [];
  let hits = 0;
  let builds = 0;
  for (const [key, { chunkX, chunkY }] of visible) {
    const x = chunkX * CHUNK_SIZE;
    const y = chunkY * CHUNK_SIZE;
    const right = x + CHUNK_SIZE - 1;
    const bottom = y + CHUNK_SIZE - 1;
    let dependency = fixedDependencies;
    if (!dependency) {
      const fragments = worldChunkDependenciesForRenderChunk(map, chunkX, chunkY, {
        renderChunkSize: CHUNK_SIZE, halo: 1, originX: origin.x, originY: origin.y
      });
      if (!fragments) return null;
      dependency = fragments.map(({ fragment }) => {
        if (!fragment) return null;
        if (!checkedFragments.has(fragment)) checkedFragments.set(fragment, fragmentStamp(cache, fragment));
        return checkedFragments.get(fragment);
      });
    }
    const critical = [];
    for (const point of [player, stairs]) {
      critical.push(pointInBounds(point, x, y, right, bottom) ? point.x + "," + point.y : null);
    }
    const sources = candidateGroups.get(key) || [];
    const prior = cache.chunks.get(key);
    let record = prior;
    if (sameValues(prior?.dependency, dependency) && sameValues(prior.critical, critical) && sameValues(prior.sources, sources)) {
      hits++;
    } else {
      const placed = build(x, y, right, bottom);
      if (placed.length > MAX_ROWS) return null;
      record = { dependency, critical, sources, rows: placed };
      builds++;
    }
    if (prior) cache.retainedRows -= prior.rows.length;
    cache.chunks.delete(key);
    cache.chunks.set(key, record);
    cache.retainedRows += record.rows.length;
    for (const row of record.rows) {
      if (row.x < minX || row.x >= maxX + 1 || row.y < minY || row.y >= maxY + 1) continue;
      const weight = weights.get(row.recipe.setId) ?? 1;
      if (weight > MIN_RECIPE_WEIGHT) rows.push(weight === 1 ? row : { ...row, opacity: row.opacity * weight });
    }
  }
  while (cache.chunks.size > MAX_CHUNKS || cache.retainedRows > MAX_ROWS) {
    const key = cache.chunks.keys().next().value;
    cache.retainedRows -= cache.chunks.get(key).rows.length;
    cache.chunks.delete(key);
  }
  // Stable sort preserves ordering of multiple placements on the same cell.
  rows.sort((left, right) => left.y - right.y || left.x - right.x);
  cache.hits += hits;
  cache.builds += builds;
  return { cache, rows, stats: { hits, builds, totalHits: cache.hits, totalBuilds: cache.builds,
    chunks: cache.chunks.size, maxChunks: MAX_CHUNKS, retainedRows: cache.retainedRows, maxRows: MAX_ROWS } };
}
