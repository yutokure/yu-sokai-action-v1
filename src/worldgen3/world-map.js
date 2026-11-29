// WorldMap access contract (Gate B / GATE-B-CHUNKEDWORLDMAP-ACCESS-CONTRACT).
//
// Every entry point below belongs to exactly one access class (GB-ACCESS-1):
//
//   peek    read-only: peekTileAt / peekCollisionAt / getChunkIfLoaded.
//           Never generates, never evicts, never reorders the cache, never
//           mutates discovery state, and answers an explicit `null` for a cell
//           whose chunk is not materialized (GB-ACCESS-3).
//   ensure  explicit materialization request: ensureChunk / ensureRegion.
//           The only class that may generate; idempotent for resident chunks,
//           budget checked before generating (GB-BUDGET-1/2).
//   compat  legacy convenience reads: tileAt / collisionAt / getChunk / toGrid /
//           worldRegionToGrid / candidateRows (legacy call shape).  They keep
//           today's generating behaviour and are deprecated for runtime query
//           paths, which must ensure a window and then read (GB-ACCESS-2).
//   resident candidate read: readCandidateRows / peekCandidateRows.  These are
//           the only candidate APIs allowed to runtime renderers; they never
//           materialize, evict, or mutate the world.

import { MOD3_LIMITS } from "../mods3/constants.js";
import { combineSeed } from "../mods3/hash.js";
import { stableStringify } from "../core-visuals/appearance.js";
import { bindingSemantic } from "../core-visuals/bindings.js";
import { createMapFragment, finalizeMapFragment, fragmentCollision, fragmentIndex } from "./map-fragment.js";
import { ChunkDiscoveryStore } from "./discovery-store.js";
import { WORLD_ACCESS_LIMITS } from "./world-access-limits.js";
import {
  createChunkSnapshot,
  snapshotCollisionAt,
  snapshotCoversBounds,
  snapshotCoveringFragments,
  snapshotFragmentAt
} from "./world-snapshot.js";

export const WORLD_ACCESS_CLASS = Object.freeze({
  PEEK: "peek",
  ENSURE: "ensure",
  COMPAT: "compat"
});

const ACCESS_CLASS = WORLD_ACCESS_CLASS;
const MAX_SAFE_BIGINT = BigInt(Number.MAX_SAFE_INTEGER);
const EMPTY_CANDIDATE_ROWS = Object.freeze([]);

function finiteInteger(value, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.floor(number) : fallback;
}

// Bounds are validated before generation and never silently clamped
// (GB-BUDGET-2 / contract section 12): a non-integer extent names the field and
// the offending value instead of being floored into a different request.
function boundsField(value, label, { allowAbsent = false } = {}) {
  if (value === undefined || value === null) {
    if (allowAbsent) return 0;
    throw new Error(`${label}は整数が必要です: ${String(value)}`);
  }
  const number = Number(value);
  if (!Number.isSafeInteger(number)) throw new Error(`${label}は安全な整数が必要です: ${String(value)}`);
  return number;
}

export function validateWorldBounds(bounds) {
  const x = boundsField(bounds?.x, "bounds.x", { allowAbsent: true });
  const y = boundsField(bounds?.y, "bounds.y", { allowAbsent: true });
  const width = boundsField(bounds?.width, "bounds.width");
  const height = boundsField(bounds?.height, "bounds.height");
  if (width < 1 || height < 1) throw new Error(`領域の幅と高さは正の整数が必要です: ${width}x${height}`);
  return { x, y, width, height };
}

function validateBounds(bounds) {
  return validateWorldBounds(bounds);
}

function boundsLabel(bounds) {
  return `x=${bounds.x} y=${bounds.y} width=${bounds.width} height=${bounds.height}`;
}

function requireChunkCoordinate(value, label) {
  const number = Number(value);
  if (!Number.isSafeInteger(number)) throw new Error(`${label}は安全な整数が必要です: ${String(value)}`);
  return number;
}

// ---------------------------------------------------------------------------
// Objective request / materialization envelope (GB-OBJ-1)
// ---------------------------------------------------------------------------

export function normalizeObjectiveSpan(size) {
  const limits = WORLD_ACCESS_LIMITS.objective;
  if (size === undefined || size === null) return limits.defaultSpan;
  const number = Number(size);
  if (!Number.isSafeInteger(number)) throw new Error(`objectiveSizeは整数が必要です: ${String(size)}`);
  if (number < limits.minSpan || number > limits.maxSpan) {
    throw new Error(`objectiveSizeは${limits.minSpan}〜${limits.maxSpan}が必要です: ${number}`);
  }
  return number;
}

export function objectiveRequestForChunked(size, center = { x: 0, y: 0 }) {
  const span = normalizeObjectiveSpan(size);
  const centerX = boundsField(center?.x, "center.x", { allowAbsent: true });
  const centerY = boundsField(center?.y, "center.y", { allowAbsent: true });
  const half = Math.floor(span / 2);
  return Object.freeze({
    span,
    area: span * span,
    bounds: Object.freeze({ x: centerX - half, y: centerY - half, width: span, height: span })
  });
}

// The minimal chunk-aligned bounds containing the request.  This is a clip, not
// a world boundary (GB-OBJ-3), and it is never the objective size (GB-OBJ-2).
export function objectiveEnvelopeForChunked(size, chunkSize = MOD3_LIMITS.defaultChunkSize, center = { x: 0, y: 0 }) {
  if (!MOD3_LIMITS.chunkSizes.includes(chunkSize)) throw new Error("chunkSizeは16・32・64です");
  const request = objectiveRequestForChunked(size, center);
  const { x, y, width, height } = request.bounds;
  const minChunkX = Math.floor(x / chunkSize);
  const minChunkY = Math.floor(y / chunkSize);
  const maxChunkX = Math.floor((x + width - 1) / chunkSize);
  const maxChunkY = Math.floor((y + height - 1) / chunkSize);
  return Object.freeze({
    x: minChunkX * chunkSize,
    y: minChunkY * chunkSize,
    width: (maxChunkX - minChunkX + 1) * chunkSize,
    height: (maxChunkY - minChunkY + 1) * chunkSize
  });
}

// Deprecated alias: the name says "bounds", the value is the materialization
// envelope.  Consumers that mean "the objective" migrate to objectiveRequest.
export function objectiveBoundsForChunked(size, chunkSize = MOD3_LIMITS.defaultChunkSize, center = { x: 0, y: 0 }) {
  return objectiveEnvelopeForChunked(size, chunkSize, center);
}

function fixedObjectiveRequest(bounds) {
  const span = Math.max(1, Math.min(bounds.width, bounds.height));
  const x = bounds.x + Math.floor((bounds.width - span) / 2);
  const y = bounds.y + Math.floor((bounds.height - span) / 2);
  return Object.freeze({ span, area: span * span, bounds: Object.freeze({ x, y, width: span, height: span }) });
}

// ---------------------------------------------------------------------------
// Candidate identity / ordering (GB-CAND-1/2)
// ---------------------------------------------------------------------------

function compareCodeUnits(left, right) {
  if (left === right) return 0;
  return left < right ? -1 : 1;
}

// Two candidates are the same candidate iff their canonical representations are
// equal.  The canonical form covers the anchor cell (floored integers) and every
// significant (own enumerable) field, property-order independently — the same
// canonicalisation class Gate A's MF-METADATA-1 mandates on the fragment side.
function candidateIdentity(raw, x, y, source) {
  return stableStringify({ ...raw, x, y, source });
}

function candidatesWithin(fragments, bounds) {
  const maxX = bounds.x + bounds.width;
  const maxY = bounds.y + bounds.height;
  const seen = new Set();
  const entries = [];
  for (const fragment of fragments) for (const raw of fragment?.decorationCandidates || []) {
    const x = finiteInteger(raw.x);
    const y = finiteInteger(raw.y);
    if (x < bounds.x || y < bounds.y || x >= maxX || y >= maxY) continue;
    const source = String(raw.source || "");
    const identity = candidateIdentity(raw, x, y, source);
    if (seen.has(identity)) continue;
    seen.add(identity);
    entries.push({ identity, x, y, row: Object.freeze({ ...raw, x, y, source }) });
  }
  // Fully determined by the materialized fragments and this declared sort: no
  // fragment iteration order, no insertion order, no locale (GB-CAND-2).
  entries.sort((left, right) => left.y - right.y || left.x - right.x || compareCodeUnits(left.identity, right.identity));
  return Object.freeze(entries.map(entry => entry.row));
}

// ---------------------------------------------------------------------------
// Diagnostics (GB-DIAG-1)
// ---------------------------------------------------------------------------

function createAccessCounters() {
  return {
    generationsTotal: 0,
    generationsEnsure: 0,
    generationsCompat: 0,
    ensureChunkRequests: 0,
    ensureRegionRequests: 0,
    ensureRequestedChunks: 0,
    ensureGeneratedChunks: 0,
    ensureRejections: 0,
    cacheHits: 0,
    cacheMisses: 0,
    cacheEvictions: 0,
    peekHits: 0,
    peekMisses: 0,
    lastRequest: null
  };
}

function resetAccessCounters(world) {
  world.access = createAccessCounters();
}

function accessStatsFor(world) {
  const access = world.access;
  const request = world.objectiveRequest;
  const envelope = world.objectiveEnvelope;
  return Object.freeze({
    mode: world.mode,
    chunkSize: world.chunkSize ?? null,
    generations: Object.freeze({
      total: access.generationsTotal,
      ensure: access.generationsEnsure,
      compat: access.generationsCompat
    }),
    ensure: Object.freeze({
      chunkRequests: access.ensureChunkRequests,
      regionRequests: access.ensureRegionRequests,
      requestedChunks: access.ensureRequestedChunks,
      generatedChunks: access.ensureGeneratedChunks,
      rejections: access.ensureRejections,
      last: access.lastRequest ? Object.freeze({ ...access.lastRequest }) : null
    }),
    cache: Object.freeze({
      hits: access.cacheHits,
      misses: access.cacheMisses,
      evictions: access.cacheEvictions,
      resident: world.mode === "chunked" ? world.chunks.size : 1,
      capacity: world.mode === "chunked" ? world.cacheLimit : 1
    }),
    peek: Object.freeze({ hits: access.peekHits, misses: access.peekMisses }),
    objective: Object.freeze({
      request: Object.freeze({ span: request.span, area: request.area, bounds: Object.freeze({ ...request.bounds }) }),
      envelope: Object.freeze({ ...envelope }),
      requestArea: request.area,
      envelopeArea: envelope.width * envelope.height
    }),
    discovery: world.discoveryStats()
  });
}

function recordLastRequest(world, request) {
  world.access.lastRequest = Object.freeze(request);
}

// ---------------------------------------------------------------------------
// Tile records
// ---------------------------------------------------------------------------

// WorldMap is deliberately limited to gameplay semantics.  Visual assets,
// palettes, atlas pages, and minimap colors are resolved by VisualResourceResolver.
function tileRecord(fragment, index, collision) {
  const terrainKind = fragment.wallMask?.[index]
    ? "wall"
    : fragment.floorMask?.[index]
      ? "floor"
      : collision ? "wall" : "floor";
  const floorBinding = fragment.floorBindings?.[fragment.floorMaterialMap[index]] || null;
  const wallBinding = fragment.wallBindings?.[fragment.wallMaterialMap[index]] || null;
  const objectBinding = fragment.objectBindings?.[fragment.objectMap[index]] || null;
  const decorationBinding = fragment.decorationBindings?.[fragment.decorationMap[index]] || null;
  const floor = bindingSemantic(floorBinding), wall = bindingSemantic(wallBinding), object = bindingSemantic(objectBinding), decoration = bindingSemantic(decorationBinding);
  const primary = (terrainKind === "wall" ? wall : floor) || object || decoration;
  return {
    collision,
    terrainKind,
    biome: fragment.biomeMap[index],
    floorBinding,
    wallBinding,
    objectBinding,
    decorationBindings: decorationBinding ? [decorationBinding] : [],
    floorMaterial: fragment.floorMaterialMap[index],
    wallMaterial: fragment.wallMaterialMap[index],
    floorMaterialId: floor?.id || null,
    wallMaterialId: wall?.id || null,
    floorAppearance: floor?.appearance || null,
    wallAppearance: wall?.appearance || null,
    objectId: object?.id || null,
    objectCollision: object?.collision || null,
    objectAppearance: object?.appearance || null,
    decorationIds: decoration ? [decoration.id] : [],
    decorationAppearances: decoration ? [decoration.appearance] : [],
    attachment: object?.attachments || [],
    protectedRoute: Boolean(fragment.protectedRouteMask?.[index]),
    semanticTags: Object.freeze([
      ...(floorBinding?.semanticTags || []),
      ...(wallBinding?.semanticTags || []),
      ...(objectBinding?.semanticTags || []),
      ...(decorationBinding?.semanticTags || [])
    ].map(String)),
    state: primary?.state || "normal",
    variant: primary?.variant || 0,
    // Kept as a raw semantic hint for old callers; this is never resolved to
    // a Core appearance here.  The resolver owns effective palettes.
    appearance: primary?.appearance || null,
    minimapRole: null
  };
}

function resolveFragmentCollision(fragment, x, y) {
  return fragmentCollision(fragment, x, y) ?? 1;
}

export function chunkCoordinate(value, chunkSize) {
  const coordinate = Math.floor(Number(value));
  const chunk = Math.floor(coordinate / chunkSize);
  return { chunk, local: coordinate - chunk * chunkSize };
}

export function chunkKey(chunkX, chunkY) {
  return `${finiteInteger(chunkX)},${finiteInteger(chunkY)}`;
}

// ---------------------------------------------------------------------------
// Snapshots (contract section 6)
// ---------------------------------------------------------------------------

// Read a tile record out of a snapshot, read-only and non-generating.
export function snapshotTileAt(snapshot, x, y) {
  const fragment = snapshotFragmentAt(snapshot, x, y);
  if (!fragment) return null;
  const index = fragmentIndex(fragment, x, y);
  if (index < 0) return null;
  return tileRecord(fragment, index, resolveFragmentCollision(fragment, x, y));
}

export function snapshotTileRequired(snapshot, x, y) {
  const tile = snapshotTileAt(snapshot, x, y);
  if (!tile) throw new Error(`snapshotがセルを解決できません: ${x},${y}`);
  return tile;
}

export { snapshotCollisionAt, snapshotCoversBounds, snapshotCoveringFragments, snapshotFragmentAt } from "./world-snapshot.js";

// ---------------------------------------------------------------------------
// FixedWorldMap
// ---------------------------------------------------------------------------

export class FixedWorldMap {
  constructor(fragment, { forceBorder = true } = {}) {
    this.mode = "fixed";
    this.fragment = finalizeMapFragment(fragment, { unspecifiedCollision: 1, forceFixedBorder: forceBorder });
    this.bounds = this.fragment.bounds;
    this.width = this.bounds.width;
    this.height = this.bounds.height;
    this.discovered = new Uint8Array(this.width * this.height);
    this.objectiveEnvelope = this.bounds;
    // Deprecated alias of objectiveEnvelope with its value unchanged (GB-OBJ-1).
    this.objectiveBounds = this.bounds;
    this.objectiveRequest = fixedObjectiveRequest(this.bounds);
    resetAccessCounters(this);
  }

  // A fixed world is fully materialized: peek answers exactly what the compat
  // read answers, inside and outside the world bounds alike (GB-ACCESS-4 / A4).
  peekCollisionAt(x, y) {
    if (this.inBounds(x, y)) this.access.peekHits += 1; else this.access.peekMisses += 1;
    return this.collisionAt(x, y);
  }

  peekTileAt(x, y) {
    if (this.inBounds(x, y)) this.access.peekHits += 1; else this.access.peekMisses += 1;
    return this.tileAt(x, y);
  }

  chunkIntersectsWorld(chunkX, chunkY) {
    const size = MOD3_LIMITS.defaultChunkSize;
    const startX = chunkX * size, startY = chunkY * size;
    return startX < this.bounds.x + this.bounds.width && startX + size > this.bounds.x
      && startY < this.bounds.y + this.bounds.height && startY + size > this.bounds.y;
  }

  getChunkIfLoaded(chunkX, chunkY) {
    const intersects = this.chunkIntersectsWorld(requireChunkCoordinate(chunkX, "chunkX"), requireChunkCoordinate(chunkY, "chunkY"));
    if (intersects) this.access.peekHits += 1; else this.access.peekMisses += 1;
    return intersects ? this.fragment : null;
  }

  // Everything a fixed world owns is materialized at construction, so an ensure
  // is a no-op that answers the world fragment (null outside the world).
  ensureChunk(chunkX, chunkY) {
    return this.getChunkIfLoaded(chunkX, chunkY);
  }

  ensureRegion() {
    return this.fragment;
  }

  inBounds(x, y) {
    return Number.isSafeInteger(x) && Number.isSafeInteger(y)
      && x >= this.bounds.x && y >= this.bounds.y
      && x < this.bounds.x + this.bounds.width && y < this.bounds.y + this.bounds.height;
  }

  collisionAt(x, y) {
    const collision = fragmentCollision(this.fragment, x, y);
    return collision === null ? 1 : collision;
  }

  tileAt(x, y) {
    const index = fragmentIndex(this.fragment, x, y);
    if (index < 0) return {
      collision: 1, terrainKind: "wall", biome: 0, floorMaterial: 0, wallMaterial: 0,
      floorBinding: null, wallBinding: null, objectBinding: null, decorationBindings: [],
      floorMaterialId: null, wallMaterialId: null, objectId: null, objectCollision: null, decorationIds: [], protectedRoute: false, semanticTags: [], minimapRole: null
    };
    return tileRecord(this.fragment, index, this.collisionAt(x, y));
  }

  markDiscovered(x, y) {
    const index = fragmentIndex(this.fragment, x, y);
    if (index < 0) return false;
    if (this.discovered[index]) return false;
    this.discovered[index] = 1;
    return true;
  }

  isDiscovered(x, y) {
    const index = fragmentIndex(this.fragment, x, y);
    return index >= 0 && Boolean(this.discovered[index]);
  }

  discoveryStats() {
    let historyCells = 0;
    for (let index = 0; index < this.discovered.length; index++) if (this.discovered[index]) historyCells += 1;
    return Object.freeze({
      chunkSize: null,
      chunks: 0,
      historyCells,
      residentBytes: this.discovered.length,
      indexEntries: 0,
      bytesPerChunk: 0,
      bitsPerCell: 8,
      declaredBitsPerCellTarget: WORLD_ACCESS_LIMITS.discovery.bitsPerCell,
      declaredIndexOverheadBytesPerChunk: WORLD_ACCESS_LIMITS.discovery.indexOverheadBytesPerChunk,
      demotions: 0,
      spills: 0,
      durable: false,
      revision: null
    });
  }

  accessStats() {
    return accessStatsFor(this);
  }

  resetAccessStats() {
    resetAccessCounters(this);
    return this.accessStats();
  }

  toGrid(bounds = this.bounds, options = {}) {
    return worldRegionToGrid(this, bounds, options);
  }

  candidateRows(boundsValue = this.bounds, options = {}) {
    const bounds = validateBounds(boundsValue);
    const snapshot = options?.snapshot ?? null;
    if (snapshot) {
      if (!snapshotCoversBounds(snapshot, bounds)) throw new Error(`candidateRowsのsnapshotがboundsを覆っていません: ${boundsLabel(bounds)}`);
      return candidatesWithin(snapshotCoveringFragments(snapshot, bounds), bounds);
    }
    return candidatesWithin([this.fragment], bounds);
  }

  // Explicit resident read for runtime renderers. A fixed world is fully
  // materialized at construction, so the fragment is the canonical source.
  readCandidateRows(boundsValue = this.bounds) {
    const bounds = validateBounds(boundsValue);
    return candidatesWithin([this.fragment], bounds);
  }

  peekCandidateRows(boundsValue = this.bounds) {
    return this.readCandidateRows(boundsValue);
  }
}

// ---------------------------------------------------------------------------
// ChunkedWorldMap
// ---------------------------------------------------------------------------

function floorDivideBigInt(value, divisor) {
  const quotient = value / divisor;
  return value % divisor < 0n ? quotient - 1n : quotient;
}

// Overflow-safe minimal chunk cover of a bounds request, with the declared
// budget checked before anything is generated (GB-BUDGET-1/2/3).
function chunkRangeForBounds(world, bounds) {
  const size = BigInt(world.chunkSize);
  const minX = BigInt(bounds.x);
  const minY = BigInt(bounds.y);
  const maxX = minX + BigInt(bounds.width) - 1n;
  const maxY = minY + BigInt(bounds.height) - 1n;
  if (maxX > MAX_SAFE_BIGINT || maxY > MAX_SAFE_BIGINT) {
    throw new Error(`領域が表現可能な範囲を超えています: ${boundsLabel(bounds)}`);
  }
  const minChunkX = floorDivideBigInt(minX, size);
  const minChunkY = floorDivideBigInt(minY, size);
  const maxChunkX = floorDivideBigInt(maxX, size);
  const maxChunkY = floorDivideBigInt(maxY, size);
  const columns = maxChunkX - minChunkX + 1n;
  const rows = maxChunkY - minChunkY + 1n;
  const chunks = columns * rows;
  const cells = chunks * size * size;
  const chunkLimit = BigInt(WORLD_ACCESS_LIMITS.ensure.maxChunks);
  const cellLimit = BigInt(WORLD_ACCESS_LIMITS.ensure.maxCells);
  if (chunks > chunkLimit) {
    throw new Error(`ensureRegionの要求がchunk budgetを超えています: 範囲[${boundsLabel(bounds)}] chunk数=${chunks} 上限=${chunkLimit}`);
  }
  if (cells > cellLimit) {
    throw new Error(`ensureRegionの要求がcell budgetを超えています: 範囲[${boundsLabel(bounds)}] セル数=${cells} 上限=${cellLimit}`);
  }
  return {
    minChunkX: Number(minChunkX),
    maxChunkX: Number(maxChunkX),
    minChunkY: Number(minChunkY),
    maxChunkY: Number(maxChunkY),
    columns: Number(columns),
    rows: Number(rows),
    chunks: Number(chunks),
    cells: Number(cells)
  };
}

function materializeChunk(world, chunkX, chunkY, accessClass) {
  const key = chunkKey(chunkX, chunkY);
  const cached = world.chunks.get(key);
  if (cached) {
    world.access.cacheHits += 1;
    // Only the compat class refreshes eviction order; an ensure is idempotent
    // and a peek never reaches here (GB-LRU-1).
    if (accessClass === ACCESS_CLASS.COMPAT) {
      world.chunks.delete(key);
      world.chunks.set(key, cached);
    }
    return cached;
  }
  world.access.cacheMisses += 1;
  const bounds = { x: chunkX * world.chunkSize, y: chunkY * world.chunkSize, width: world.chunkSize, height: world.chunkSize };
  const seed = combineSeed(world.worldSeed, world.generatorId, chunkX, chunkY, world.generationPass);
  const generated = world.generator(Object.freeze({
    worldSeed: world.worldSeed,
    generatorId: world.generatorId,
    chunkX,
    chunkY,
    generationPass: world.generationPass,
    chunkSize: world.chunkSize,
    bounds: Object.freeze({ ...bounds }),
    seed
  }));
  const fragment = finalizeMapFragment(generated || createMapFragment(bounds), { unspecifiedCollision: 1 });
  if (fragment.bounds.x !== bounds.x || fragment.bounds.y !== bounds.y || fragment.bounds.width !== bounds.width || fragment.bounds.height !== bounds.height) {
    throw new Error(`chunk generatorのboundsが一致しません: ${key}`);
  }
  world.chunks.set(key, fragment);
  while (world.chunks.size > world.cacheLimit) {
    world.chunks.delete(world.chunks.keys().next().value);
    world.access.cacheEvictions += 1;
  }
  world.access.generationsTotal += 1;
  if (accessClass === ACCESS_CLASS.ENSURE) world.access.generationsEnsure += 1;
  else if (accessClass === ACCESS_CLASS.COMPAT) world.access.generationsCompat += 1;
  return fragment;
}

export class ChunkedWorldMap {
  constructor({ worldSeed = 1, generatorId, chunkSize = MOD3_LIMITS.defaultChunkSize, generationPass = 0, generator, cacheLimit = WORLD_ACCESS_LIMITS.cache.defaultLimit, objectiveSize = WORLD_ACCESS_LIMITS.objective.defaultSpan, objectiveCenter = { x: 0, y: 0 } }) {
    if (!MOD3_LIMITS.chunkSizes.includes(chunkSize)) throw new Error("chunkSizeは16・32・64です");
    if (typeof generator !== "function") throw new Error("chunked WorldMapにはgeneratorが必要です");
    const span = normalizeObjectiveSpan(objectiveSize);
    this.mode = "chunked";
    this.worldSeed = Number(worldSeed) >>> 0;
    this.generatorId = String(generatorId || "unknown");
    this.chunkSize = chunkSize;
    this.generationPass = finiteInteger(generationPass);
    this.generator = generator;
    this.cacheLimit = Math.max(WORLD_ACCESS_LIMITS.cache.minimumLimit, finiteInteger(cacheLimit, WORLD_ACCESS_LIMITS.cache.defaultLimit));
    this.chunks = new Map();
    this.objectiveRequest = objectiveRequestForChunked(span, objectiveCenter);
    this.objectiveEnvelope = objectiveEnvelopeForChunked(span, chunkSize, objectiveCenter);
    // Deprecated alias of objectiveEnvelope with its value unchanged (GB-OBJ-1).
    this.objectiveBounds = this.objectiveEnvelope;
    // The objective request must always be materializable by construction
    // (GB-BUDGET-3): a request whose envelope exceeds the declared budget is a
    // construction failure, not a runtime surprise.
    const envelopeRange = chunkRangeForBounds(this, this.objectiveEnvelope);
    if (envelopeRange.chunks > WORLD_ACCESS_LIMITS.ensure.maxChunks) {
      throw new Error(`objectiveSizeのenvelopeがensure budgetを超えています: objectiveSize=${span} chunkSize=${chunkSize} chunk数=${envelopeRange.chunks} 上限=${WORLD_ACCESS_LIMITS.ensure.maxChunks}`);
    }
    this.discovery = new ChunkDiscoveryStore({ chunkSize });
    resetAccessCounters(this);
  }

  get discoveryRevision() {
    return this.discovery.revision;
  }

  // --- peek class ---------------------------------------------------------

  getChunkIfLoaded(chunkX, chunkY) {
    const cx = requireChunkCoordinate(chunkX, "chunkX");
    const cy = requireChunkCoordinate(chunkY, "chunkY");
    const fragment = this.chunks.get(chunkKey(cx, cy)) || null;
    if (fragment) this.access.peekHits += 1; else this.access.peekMisses += 1;
    return fragment;
  }

  peekCollisionAt(x, y) {
    if (!Number.isSafeInteger(x) || !Number.isSafeInteger(y)) return null;
    const fragment = this.chunks.get(chunkKey(Math.floor(x / this.chunkSize), Math.floor(y / this.chunkSize)));
    if (!fragment) {
      this.access.peekMisses += 1;
      return null;
    }
    this.access.peekHits += 1;
    return resolveFragmentCollision(fragment, x, y);
  }

  peekTileAt(x, y) {
    if (!Number.isSafeInteger(x) || !Number.isSafeInteger(y)) return null;
    const fragment = this.chunks.get(chunkKey(Math.floor(x / this.chunkSize), Math.floor(y / this.chunkSize)));
    if (!fragment) {
      this.access.peekMisses += 1;
      return null;
    }
    const index = fragmentIndex(fragment, x, y);
    if (index < 0) {
      this.access.peekMisses += 1;
      return null;
    }
    this.access.peekHits += 1;
    return tileRecord(fragment, index, resolveFragmentCollision(fragment, x, y));
  }

  // --- ensure class -------------------------------------------------------

  ensureChunk(chunkX, chunkY) {
    const cx = requireChunkCoordinate(chunkX, "chunkX");
    const cy = requireChunkCoordinate(chunkY, "chunkY");
    this.access.ensureChunkRequests += 1;
    this.access.ensureRequestedChunks += 1;
    const before = this.access.generationsEnsure;
    const fragment = materializeChunk(this, cx, cy, ACCESS_CLASS.ENSURE);
    this.access.ensureGeneratedChunks += this.access.generationsEnsure - before;
    recordLastRequest(this, {
      kind: "chunk",
      bounds: Object.freeze({ x: cx * this.chunkSize, y: cy * this.chunkSize, width: this.chunkSize, height: this.chunkSize }),
      chunks: 1,
      cells: this.chunkSize * this.chunkSize,
      outcome: "ok",
      chunkLimit: WORLD_ACCESS_LIMITS.ensure.maxChunks
    });
    return fragment;
  }

  // Compat generating read (deprecated alias of ensureChunk for the legacy
  // callers that materialize by definition).
  getChunk(chunkX, chunkY) {
    return materializeChunk(this, requireChunkCoordinate(chunkX, "chunkX"), requireChunkCoordinate(chunkY, "chunkY"), ACCESS_CLASS.COMPAT);
  }

  ensureRegion(boundsValue) {
    const bounds = validateBounds(boundsValue);
    this.access.ensureRegionRequests += 1;
    let range;
    try {
      range = chunkRangeForBounds(this, bounds);
    } catch (error) {
      this.access.ensureRejections += 1;
      recordLastRequest(this, { kind: "region", bounds: Object.freeze({ ...bounds }), chunks: null, cells: null, outcome: "rejected-budget", reason: String(error?.message || error) });
      throw error;
    }
    this.access.ensureRequestedChunks += range.chunks;
    const before = this.access.generationsEnsure;
    const fragments = [];
    for (let chunkY = range.minChunkY; chunkY <= range.maxChunkY; chunkY++) {
      for (let chunkX = range.minChunkX; chunkX <= range.maxChunkX; chunkX++) fragments.push(materializeChunk(this, chunkX, chunkY, ACCESS_CLASS.ENSURE));
    }
    this.access.ensureGeneratedChunks += this.access.generationsEnsure - before;
    recordLastRequest(this, {
      kind: "region",
      bounds: Object.freeze({ ...bounds }),
      chunks: range.chunks,
      cells: range.cells,
      outcome: "ok",
      chunkLimit: WORLD_ACCESS_LIMITS.ensure.maxChunks
    });
    return createChunkSnapshot(fragments, {
      chunkX: range.minChunkX,
      chunkY: range.minChunkY,
      columns: range.columns,
      rows: range.rows,
      chunkSize: this.chunkSize
    });
  }

  // --- compat generating reads -------------------------------------------

  collisionAt(x, y) {
    const cx = chunkCoordinate(x, this.chunkSize);
    const cy = chunkCoordinate(y, this.chunkSize);
    return resolveFragmentCollision(materializeChunk(this, cx.chunk, cy.chunk, ACCESS_CLASS.COMPAT), Math.floor(x), Math.floor(y));
  }

  tileAt(x, y) {
    const cx = chunkCoordinate(x, this.chunkSize);
    const cy = chunkCoordinate(y, this.chunkSize);
    const fragment = materializeChunk(this, cx.chunk, cy.chunk, ACCESS_CLASS.COMPAT);
    const index = cy.local * this.chunkSize + cx.local;
    return tileRecord(fragment, index, resolveFragmentCollision(fragment, Math.floor(x), Math.floor(y)));
  }

  // --- discovery (GB-DISC-1..4) ------------------------------------------

  markDiscovered(x, y) {
    return this.discovery.markDiscovered(x, y);
  }

  isDiscovered(x, y) {
    return this.discovery.isDiscovered(x, y);
  }

  discoveryState(x, y) {
    return this.discovery.state(x, y);
  }

  discoveryStats() {
    return this.discovery.stats();
  }

  // --- diagnostics --------------------------------------------------------

  accessStats() {
    return accessStatsFor(this);
  }

  resetAccessStats() {
    resetAccessCounters(this);
    return this.accessStats();
  }

  // --- grid / candidate views --------------------------------------------

  toGrid(bounds = this.objectiveEnvelope, options = {}) {
    return worldRegionToGrid(this, bounds, options);
  }

  candidateRows(boundsValue = this.objectiveEnvelope, options = {}) {
    const bounds = validateBounds(boundsValue);
    const snapshot = options?.snapshot ?? null;
    if (snapshot) {
      if (!snapshotCoversBounds(snapshot, bounds)) throw new Error(`candidateRowsのsnapshotがboundsを覆っていません: ${boundsLabel(bounds)}`);
      return candidatesWithin(snapshotCoveringFragments(snapshot, bounds), bounds);
    }
    // Legacy compat generating read: materializes the requested range.  Runtime
    // read paths must ensure their window and pass { snapshot } instead.
    return candidatesWithin(this.ensureRegion(bounds), bounds);
  }

  // Explicit non-generating candidate read for runtime renderers. Missing or
  // incomplete residency is an ordinary unknown/empty result, never an
  // implicit ensure and never a cache mutation.
  readCandidateRows(boundsValue = this.objectiveEnvelope, { snapshot = null } = {}) {
    const bounds = validateBounds(boundsValue);
    if (!snapshot || !snapshotCoversBounds(snapshot, bounds)) return EMPTY_CANDIDATE_ROWS;
    return candidatesWithin(snapshotCoveringFragments(snapshot, bounds), bounds);
  }

  peekCandidateRows(boundsValue = this.objectiveEnvelope, options = {}) {
    return this.readCandidateRows(boundsValue, options);
  }

  clearGeneratedChunks() {
    this.chunks.clear();
  }
}

// Builds the collision grid for a region.  With a snapshot it resolves only
// from that snapshot; without one it keeps the legacy ensure-then-read
// behaviour of the compat class (deprecated for runtime query paths).
export function worldRegionToGrid(world, boundsValue, { snapshot = null } = {}) {
  const bounds = validateBounds(boundsValue);
  if (snapshot) {
    if (!snapshotCoversBounds(snapshot, bounds)) throw new Error(`snapshotが領域を覆っていません: ${boundsLabel(bounds)}`);
    return Array.from({ length: bounds.height }, (_, localY) => Array.from(
      { length: bounds.width },
      (_, localX) => {
        const x = bounds.x + localX;
        const y = bounds.y + localY;
        const collision = snapshotCollisionAt(snapshot, x, y);
        if (collision === null) throw new Error(`snapshotのセルが解決できません: ${x},${y}`);
        return collision;
      }
    ));
  }
  world.ensureRegion(bounds);
  return Array.from({ length: bounds.height }, (_, localY) => Array.from(
    { length: bounds.width },
    (_, localX) => world.collisionAt(bounds.x + localX, bounds.y + localY)
  ));
}
