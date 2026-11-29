import { combineSeed, hashText32 } from "../mods3/hash.js";
import { qualifyMod3Reference } from "../mods3/pack-identity.js";

export const VISUAL_QUALITY_ORDER = Object.freeze(["off", "light", "standard", "high"]);
export const VISUAL_RECIPE_SELECTION_MODES = Object.freeze(["all", "one-of"]);
export const VISUAL_RECIPE_PLACEMENT_MODES = Object.freeze([
  "random", "clustered", "jittered-grid", "wall-edge", "floor-edge",
  "biome-interior", "biome-border", "corridor-side", "room-center", "room-edge",
  "grid", "line", "spline", "landmark", "sparse", "candidate", "repeated-line"
]);
const QUALITY_DENSITY = Object.freeze({ off: 0, light: .25, standard: .6, high: 1 });
const normalizedPlacementCache = new WeakMap();
const repeatedLinePhaseCache = new WeakMap();

function finiteInteger(value, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.floor(number) : fallback;
}

function clamp(value, minimum = 0, maximum = 1) {
  return Math.max(minimum, Math.min(maximum, Number(value) || 0));
}

function qualityRank(value) {
  return Math.max(0, VISUAL_QUALITY_ORDER.indexOf(value));
}

function array(value) {
  return Array.isArray(value) ? value : [];
}

function keyFor(x, y) {
  return `${finiteInteger(x)},${finiteInteger(y)}`;
}

function tagSet(tile, resolved) {
  const tags = new Set([
    ...array(tile?.semanticTags),
    ...array(tile?.floorSemanticTags),
    ...array(tile?.wallSemanticTags),
    ...array(resolved?.floor?.semanticTags),
    ...array(resolved?.wall?.semanticTags),
    ...array(resolved?.primary?.semanticTags)
  ].map(String));
  return tags;
}

function bindingIds(binding) {
  if (!binding) return [];
  return [binding.asset, binding.material, binding.materialSet, binding.id].filter(Boolean).map(String);
}

function valuesMatch(filter, values) {
  if (!array(filter).length) return true;
  const set = new Set(values.map(String));
  return array(filter).some(value => set.has(String(value)));
}

function recipeId(set, entry) {
  return String(entry?.id || "entry").includes(":") ? String(entry.id) : `${String(set?.id || "recipe")}:${String(entry?.id || "entry")}`;
}

function selectionMode(set) {
  return VISUAL_RECIPE_SELECTION_MODES.includes(set?.selectionMode) ? set.selectionMode : "all";
}

/**
 * `poisson` was the pre-canonical name for the jittered-grid placement.
 * Keep the input alias at the compatibility boundary, but never let the
 * runtime carry a second minimum-distance algorithm or its non-canonical
 * options into placement matching.
 */
export function normalizeVisualRecipePlacement(placement, { diagnostics = null, source = null } = {}) {
  if (!placement || typeof placement !== "object" || placement.mode !== "poisson") return placement;
  const cached = normalizedPlacementCache.get(placement);
  if (Array.isArray(diagnostics)) {
    diagnostics.push(Object.freeze({
      code: "deprecated-visual-recipe-placement",
      from: "poisson",
      to: "jittered-grid",
      source: source || null
    }));
  }
  if (cached) return cached;
  const canonical = { ...placement, mode: "jittered-grid" };
  delete canonical.minDistance;
  const normalized = Object.freeze(canonical);
  normalizedPlacementCache.set(placement, normalized);
  return normalized;
}

export function normalizeVisualQuality(value, fallback = "standard") {
  return VISUAL_QUALITY_ORDER.includes(value) ? value : fallback;
}

/** The hash inputs are intentionally public and stable for audit tooling. */
export function visualRecipeSeed(worldSeed, fullyQualifiedRecipeId, x, y, candidateSource = "cell") {
  return combineSeed(Number(worldSeed) >>> 0, String(fullyQualifiedRecipeId), finiteInteger(x), finiteInteger(y), String(candidateSource || "cell"));
}

export function visualRecipeUnit(...parts) {
  return hashText32(parts.join("|"), 2166136261) / 0x100000000;
}

export function qualityIncludes(value, minimumQuality = "off") {
  return qualityRank(normalizeVisualQuality(value)) >= qualityRank(normalizeVisualQuality(minimumQuality));
}

export function isCriticalVisualCell(tile, { x = 0, y = 0, criticalCells = null, exclude = true } = {}) {
  if (!exclude) return false;
  if (criticalCells instanceof Set && (criticalCells.has(keyFor(x, y)) || criticalCells.has(`${finiteInteger(x)}:${finiteInteger(y)}`))) return true;
  const policy = typeof exclude === "object" ? exclude : {
    collision: true,
    objects: true,
    spawn: true,
    stairs: true,
    protectedRoute: true
  };
  if (policy.collision && tile?.collision) return true;
  if (policy.objects && (tile?.objectBinding || tile?.objectId)) return true;
  if (policy.protectedRoute && (tile?.protectedRoute || tile?.protectedRouteMask)) return true;
  if (policy.spawn && (tile?.spawn || tile?.spawnPoint)) return true;
  if (policy.stairs && (tile?.stairs || tile?.stair)) return true;
  return false;
}

function biomeFiltersMatchTile(include, exclude, tile, packId) {
  if (!include.length && !exclude.length) return true;
  const identities = [tile?.biomeRuntimeId, tile?.biomeId, tile?.biome];
  const canonicalId = identities.find(id => typeof id === "string" && id.includes(":"));
  const matches = reference => {
    if (tile?.unknown || reference == null) return false;
    const text = String(reference);
    // Legacy raster selectors remain valid, but a MOD string can name a
    // numeric Biome slug when the cell has an authoritative resource ID.
    if ((!packId || !canonicalId || typeof reference === "number")
      && Number.isInteger(tile?.biome) && String(tile.biome) === text) return true;
    if (canonicalId) return (packId ? qualifyMod3Reference(text, packId) : text) === canonicalId;
    // Legacy and direct callers without pack ownership can supply raw IDs.
    return !packId && identities.some(id => id != null && String(id) === text);
  };
  return (!include.length || include.some(matches)) && !exclude.some(matches);
}

function recipeFiltersMatchTile(filters, tile, packId, resolved, candidateSource) {
  if (!filters) return true;
  if (!biomeFiltersMatchTile(array(filters.includeBiomes), array(filters.excludeBiomes), tile, packId)) return false;
  if (array(filters.floorMaterials).length && !valuesMatch(filters.floorMaterials, [
    ...bindingIds(tile?.floorBinding), resolved?.floor?.material?.localId, resolved?.floor?.material?.id, resolved?.floor?.resolvedId
  ].filter(Boolean))) return false;
  if (array(filters.wallMaterials).length && !valuesMatch(filters.wallMaterials, [
    ...bindingIds(tile?.wallBinding), resolved?.wall?.material?.localId, resolved?.wall?.material?.id, resolved?.wall?.resolvedId
  ].filter(Boolean))) return false;
  if (array(filters.candidateSources).length && !valuesMatch(filters.candidateSources, [candidateSource, tile?.candidateSource].filter(Boolean))) return false;
  if (array(filters.semanticTags).length && !valuesMatch(filters.semanticTags, [...tagSet(tile, resolved)])) return false;
  return true;
}

export function recipeMatchesTile(recipe, tile, { resolved = null, candidateSource = null } = {}) {
  return recipeFiltersMatchTile(recipe?.filters, tile, recipe?.packId, resolved, candidateSource);
}

function neighborCollision(context, x, y) {
  if (typeof context?.collisionAt !== "function") return null;
  return [context.collisionAt(x - 1, y), context.collisionAt(x + 1, y), context.collisionAt(x, y - 1), context.collisionAt(x, y + 1)];
}

function terrainKindOf(tile) {
  return tile?.terrainKind === "floor" || tile?.terrainKind === "wall"
    ? tile.terrainKind
    : tile?.collision ? "wall" : "floor";
}

function neighborTerrainKinds(context, x, y) {
  if (typeof context?.terrainAt === "function") {
    return [context.terrainAt(x - 1, y), context.terrainAt(x + 1, y), context.terrainAt(x, y - 1), context.terrainAt(x, y + 1)];
  }
  return neighborCollision(context, x, y)?.map(value => value === null || value === undefined ? value : value ? "wall" : "floor") || null;
}

function biomeIdentity(value) {
  if (value === null || value === undefined || value?.unknown === true) return null;
  const candidate = value && typeof value === "object"
    ? (value.biomeId ?? value.biome)
    : value;
  return candidate === null || candidate === undefined ? null : String(candidate);
}

function biomeBorderState(tile, context, x, y) {
  if (context?.biomeBorder === true || context?.biomeBorder === false) return context.biomeBorder;
  if (typeof context?.biomeAt !== "function") return null;
  const center = biomeIdentity(context.biome ?? context.biomeId ?? tile);
  if (center === null) return null;
  let hasUnknown = false;
  let hasDifferent = false;
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
    let value;
    try {
      value = context.biomeAt(x + dx, y + dy);
    } catch {
      value = null;
    }
    const neighbor = biomeIdentity(value);
    if (neighbor === null) hasUnknown = true;
    else if (neighbor !== center) hasDifferent = true;
  }
  // A known different neighbor is sufficient evidence of a border. Unknown
  // neighbors never become an assumed copy of the center biome; without a
  // known difference, the relation remains unknown rather than interior.
  if (hasDifferent) return true;
  if (hasUnknown) return null;
  return false;
}

// Finding 91 (Gate J1): a collision wall is not a gameplay-critical cell.
// Wall-targeted surface treatments live on collision cells by definition,
// so the default critical exclusion must not treat collision as critical
// for them. An explicit criticalCells set entry still excludes, and an
// explicit object policy that sets collision is honored as written.
export function effectiveCriticalExclusion(kind, target, raw) {
  if (kind !== "treatment" || String(target) !== "wall") return raw;
  if (raw === true) return { collision: false, objects: true, spawn: true, stairs: true, protectedRoute: true };
  if (raw && typeof raw === "object") {
    if ("collision" in raw) return raw;
    return { ...raw, collision: false };
  }
  return raw;
}

function normalizePlacementPoints(placement) {
  const points = [];
  for (const point of array(placement?.points)) {
    if (!Array.isArray(point) || point.length < 2) continue;
    const px = Number(point[0]);
    const py = Number(point[1]);
    if (!Number.isFinite(px) || !Number.isFinite(py)) continue;
    points.push([px, py]);
  }
  return points;
}

function pointListMatches(points, x, y) {
  const cx = finiteInteger(x);
  const cy = finiteInteger(y);
  return points.some(function (pair) { return Math.round(pair[0]) === cx && Math.round(pair[1]) === cy; });
}

function distanceToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSquared = dx * dx + dy * dy;
  if (lengthSquared === 0) return Math.hypot(px - ax, py - ay);
  const projected = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lengthSquared));
  return Math.hypot(px - (ax + projected * dx), py - (ay + projected * dy));
}

function splineSegmentMatches(points, x, y) {
  if (!points.length) return false;
  const cx = finiteInteger(x);
  const cy = finiteInteger(y);
  if (pointListMatches(points, cx, cy)) return true;
  if (points.length < 2) return false;
  for (let index = 0; index < points.length - 1; index++) {
    const ax = points[index][0];
    const ay = points[index][1];
    const bx = points[index + 1][0];
    const by = points[index + 1][1];
    if (distanceToSegment(cx, cy, ax, ay, bx, by) <= 0.5001) return true;
  }
  return false;
}

function poissonCellPoint(cellX, cellY, spacing, worldSeed, recipeId, candidateSource) {
  const seed = visualRecipeSeed(worldSeed || 1, recipeId || "recipe", cellX, cellY, candidateSource || "cell") >>> 0;
  const ox = Math.floor(visualRecipeUnit(seed, "px") * spacing);
  const oy = Math.floor(visualRecipeUnit(seed, "py") * spacing);
  return { px: cellX * spacing + ox, py: cellY * spacing + oy, seed };
}

function jitteredGridMatches(placement, x, y, context) {
  const spacing = Math.max(1, finiteInteger(placement?.minSpacing, 2));
  const cx = finiteInteger(x);
  const cy = finiteInteger(y);
  const point = poissonCellPoint(Math.floor(cx / spacing), Math.floor(cy / spacing), spacing, context?.worldSeed, context?.recipeId, context?.candidateSource);
  return cx === point.px && cy === point.py;
}

function placementMatches(placement, x, y, tile, context, { densityOverride = null } = {}) {
  const canonicalPlacement = normalizeVisualRecipePlacement(placement) || {};
  const mode = canonicalPlacement.mode || "random";
  const density = clamp(densityOverride ?? canonicalPlacement.density ?? 1);
  if (density <= 0) return false;
  if (mode === "repeated-line") {
    // Coordinate-local, seed-stable stripes; no map scan or generator RNG.
    const period = Math.max(2, Math.min(64, finiteInteger(canonicalPlacement.period, 12)));
    const width = Math.max(1, Math.min(4, period - 1, finiteInteger(canonicalPlacement.width, 1)));
    const spacing = Math.max(1, finiteInteger(canonicalPlacement.minSpacing, 1));
    const horizontal = canonicalPlacement.axis !== "y";
    const along = finiteInteger(horizontal ? x : y);
    const across = finiteInteger(horizontal ? y : x);
    const worldSeed = context?.worldSeed || 1, recipeId = context?.recipeId || "recipe";
    let cached = repeatedLinePhaseCache.get(canonicalPlacement);
    if (!cached || cached.worldSeed !== worldSeed || cached.recipeId !== recipeId || cached.period !== period) {
      cached = { worldSeed, recipeId, period, phase: visualRecipeSeed(worldSeed, recipeId, 0, 0, "repeated-line-phase") % period };
      repeatedLinePhaseCache.set(canonicalPlacement, cached);
    }
    return ((across - cached.phase) % period + period) % period < width && (along % spacing + spacing) % spacing === 0;
  }
  if (mode === "grid") {
    const spacing = Math.max(1, finiteInteger(canonicalPlacement.minSpacing, 2));
    return finiteInteger(x) % spacing === 0 && finiteInteger(y) % spacing === 0;
  }
  // Finding 93 (Gate J3): spline walks polyline segments; point-list is the
  // accurate name for exact-point matching. line keeps legacy behavior.
  if (mode === "spline") return splineSegmentMatches(normalizePlacementPoints(canonicalPlacement), x, y);
  if (mode === "point-list" || mode === "points") return pointListMatches(normalizePlacementPoints(canonicalPlacement), x, y);
  if (mode === "line") return array(canonicalPlacement.points).some(function (pair) { return Math.round(Number(pair[0])) === finiteInteger(x) && Math.round(Number(pair[1])) === finiteInteger(y); });
  if (mode === "landmark" || mode === "candidate") return Boolean(context?.candidateSource || context?.candidate);
  // Finding 92 (Gate J2): a wall edge is a wall cell next to a non-wall cell.
  if (mode === "wall-edge") {
    if (terrainKindOf(tile) !== "wall") return false;
    const edgeNeighbors = neighborTerrainKinds(context, x, y);
    return edgeNeighbors?.some(value => value !== null && value !== undefined && value === "floor") || false;
  }
  if (mode === "floor-edge") {
    const neighbors = neighborTerrainKinds(context, x, y);
    return neighbors?.some(value => value !== null && value !== undefined && value !== terrainKindOf(tile)) || false;
  }
  const borderState = ["biome-interior", "biome-border"].includes(mode)
    ? biomeBorderState(tile, context, finiteInteger(x), finiteInteger(y))
    : null;
  if (mode === "biome-border") return borderState === true;
  // Unknown border information is not an interior result.
  if (mode === "biome-interior") return borderState === false;
  if (mode === "room-center") return Boolean(context?.roomCenter);
  if (mode === "room-edge") return Boolean(context?.roomEdge);
  if (mode === "corridor-side") return Boolean(context?.corridorSide);
  if (mode === "clustered") {
    const radius = Math.max(1, finiteInteger(canonicalPlacement.clusterRadius, 4));
    const clusterSeed = visualRecipeSeed(context?.worldSeed || 1, context?.recipeId || "recipe", Math.floor(finiteInteger(x) / radius), Math.floor(finiteInteger(y) / radius), context?.candidateSource || "cell");
    return visualRecipeUnit(clusterSeed, "cluster") < density;
  }
  if (mode === "jittered-grid") return jitteredGridMatches(canonicalPlacement, x, y, context);
  return true;
}

function candidateRowsAt(rows, x, y) {
  return array(rows).filter(row => finiteInteger(row?.x) === finiteInteger(x) && finiteInteger(row?.y) === finiteInteger(y));
}

// Finding 96 (Gate J6): coordinate index for candidate rows. Single-cell
// resolvers memoize the index per candidate array identity with a length
// guard, so a viewport loop passing one shared snapshot array pays the row
// scan once instead of once per cell. Batch helpers build it once per call.
export function createCandidateRowIndex(rows) {
  const index = new Map();
  for (const row of array(rows)) {
    if (!row || typeof row !== "object") continue;
    const key = keyFor(row.x, row.y);
    const bucket = index.get(key);
    if (bucket) bucket.push(row);
    else index.set(key, [row]);
  }
  return index;
}

const candidateRowIndexCache = new WeakMap();

function candidateRowIndexFor(rows) {
  if (!Array.isArray(rows) || rows.length < 16) return null;
  const cached = candidateRowIndexCache.get(rows);
  if (cached && cached.length === rows.length && cached.index instanceof Map) return cached.index;
  const index = createCandidateRowIndex(rows);
  candidateRowIndexCache.set(rows, { length: rows.length, index });
  return index;
}

function candidateRowsAtIndexed(rows, x, y, sharedIndex) {
  const index = sharedIndex instanceof Map ? sharedIndex : candidateRowIndexFor(rows);
  if (index) return index.get(keyFor(x, y)) || [];
  return candidateRowsAt(rows, x, y);
}

// Finding 98 (Gate J8): pre-indexed set and entry lookup for placements.
export function createVisualRecipeIndex(sets) {
  const setById = new Map();
  const entryById = new Map();
  const entryBySetAndEntry = new Map();
  for (const set of array(sets)) {
    const setId = String(set?.id || "");
    if (setId && !setById.has(setId)) setById.set(setId, set);
    let perSet = entryBySetAndEntry.get(setId);
    if (!perSet) {
      perSet = new Map();
      entryBySetAndEntry.set(setId, perSet);
    }
    for (const entry of array(set?.entries)) {
      const localId = String(entry?.id || "entry");
      const record = Object.freeze({ set, entry });
      const fullyQualified = localId.includes(":") ? localId : (setId || "recipe") + ":" + localId;
      if (!entryById.has(fullyQualified)) entryById.set(fullyQualified, record);
      if (!perSet.has(localId)) perSet.set(localId, record);
    }
  }
  return Object.freeze({ setById, entryById, entryBySetAndEntry, size: setById.size });
}

export function visualRecipeSetForPlacement(recipeIndex, placement) {
  return recipeIndex?.setById?.get(String(placement?.setId || "")) || null;
}

export function visualRecipeEntryForPlacement(recipeIndex, placement) {
  if (!recipeIndex || !placement) return null;
  const fullId = String(placement?.id || "");
  if (recipeIndex.entryById && recipeIndex.entryById.has(fullId)) return recipeIndex.entryById.get(fullId);
  const marker = fullId.lastIndexOf(":");
  const setId = String(placement?.setId || (marker >= 0 ? fullId.slice(0, marker) : ""));
  const suffix = marker >= 0 ? fullId.slice(marker + 1) : fullId;
  const perSet = recipeIndex.entryBySetAndEntry ? recipeIndex.entryBySetAndEntry.get(setId) : null;
  if (perSet && perSet.has(suffix)) return perSet.get(suffix);
  return null;
}

function recipeDensity(set, placement, requestedQuality) {
  placement = normalizeVisualRecipePlacement(placement) || {};
  const placementDensity = Number.isFinite(Number(placement?.density)) ? Number(placement.density) : 1;
  const setDensity = Number.isFinite(Number(set?.decorationDensity)) ? Number(set.decorationDensity) : 1;
  const sparseScale = placement?.mode === "sparse" ? .25 : 1;
  return clamp(placementDensity * setDensity * QUALITY_DENSITY[requestedQuality] * sparseScale);
}

function eligibleRecipeEntry(kind, set, entry, index, {
  requestedQuality,
  tile,
  resolved,
  worldSeed,
  x,
  y,
  rowsAtCell,
  criticalCells,
  context,
  oneOf = false
} = {}) {
  if (tile?.unknown) return null;
  const id = recipeId(set, entry);
  const requiredQuality = entry.minimumQuality || "off";
  if (!qualityIncludes(requestedQuality, requiredQuality)) return null;
  const target = kind === "treatment" ? String(set.target || "surface") : "decoration";
  const terrainKind = terrainKindOf(tile);
  if (kind === "treatment" && target === "wall" && terrainKind !== "wall") return null;
  if (kind === "treatment" && target === "floor" && terrainKind !== "floor") return null;
  const candidateSource = rowsAtCell[0]?.source || context.candidateSource || tile.candidateSource || "cell";
  const candidate = rowsAtCell.length > 0 || Boolean(context.candidate);
  const placement = normalizeVisualRecipePlacement(entry.placement || set.placement || { mode: "random", density: 1 });
  if (placement.mode === "candidate" && !candidate) return null;
  const filters = Object.hasOwn(entry, "filters") ? entry.filters : set.filters;
  if (!recipeFiltersMatchTile(filters, tile, set.packId, resolved, candidateSource)) return null;
  // Gate J1: a collision wall is not gameplay-critical. Wall-targeted surface
  // treatments keep collision out of the critical default; explicit critical
  // sets and explicit collision policies still exclude.
  const rawCriticalExclusion = entry.criticalCellExclusion ?? set.criticalCellExclusion ?? true;
  const criticalExclusion = effectiveCriticalExclusion(kind, target, rawCriticalExclusion);
  if (isCriticalVisualCell(tile, { x, y, criticalCells, exclude: criticalExclusion })) return null;

  // one-of still honors entry-specific placement constraints. Its density is
  // not rolled here; set-level density owns whether the pool is present.
  if (oneOf && entry.placement) {
    if (Number.isFinite(Number(entry.placement.density)) && Number(entry.placement.density) <= 0) return null;
    if (!placementMatches(entry.placement, x, y, tile, {
      ...context,
      candidate,
      candidateSource,
      worldSeed,
      recipeId: String(set.id || "recipe")
    })) return null;
  }
  return Object.freeze({ set, entry, index, id, requiredQuality, candidateSource, candidate });
}

function materializeRecipe(kind, candidate, seed) {
  const { set, entry, index, id, requiredQuality, candidateSource } = candidate;
  const variant = combineSeed(seed, finiteInteger(index), entry.proceduralAsset || entry.sprite?.asset || entry.tint || "visual") >>> 0;
  return Object.freeze({
   kind,
   id,
   setId: String(set.id || ""),
    // Finding 98 (Gate J8): local entry id travels with the placement so a
    // caller resolves placement to set and entry with Map lookups.
    entryId: String(entry?.id || "entry"),
    x: finiteInteger(candidate.x),
    y: finiteInteger(candidate.y),
    candidateSource,
    seed,
    variant,
    minimumQuality: requiredQuality,
    renderLayer: entry.renderLayer || (kind === "treatment" ? "ground-overlay" : "lower-decoration"),
    asset: entry.proceduralAsset || null,
    sprite: entry.sprite || null,
    tint: entry.tint || null,
    opacity: clamp(entry.opacity ?? (kind === "treatment" ? .12 : 1)),
    blend: entry.blend || entry.blendMode || "source-over",
    visualFamily: entry.visualFamily || null,
    placementRole: entry.placementRole || null,
    salience: entry.salience || null,
    selectionWeight: Number.isFinite(Number(entry.selectionWeight)) ? Number(entry.selectionWeight) : 1,
    maximumPerCell: Number.isFinite(Number(entry.maximumPerCell)) ? Number(entry.maximumPerCell) : null,
    semanticTags: Object.freeze([...(entry.semanticTags || set.semanticTags || [])].map(String))
  });
}

function selectWeightedEntry(entries, seed) {
  if (!entries.some(candidate => Number.isFinite(Number(candidate.entry.selectionWeight)))) return entries[seed % entries.length];
  const weights = entries.map(candidate => Math.max(0, Number(candidate.entry.selectionWeight) || 0));
  const total = weights.reduce((sum, value) => sum + value, 0);
  if (total <= 0) return entries[seed % entries.length];
  let cursor = visualRecipeUnit(seed, "one-of-weighted-choice") * total;
  for (let index = 0; index < entries.length; index++) {
    cursor -= weights[index];
    if (cursor < 0) return entries[index];
  }
  return entries[entries.length - 1];
}

function oneOfPlacement(set, eligibleEntries) {
  // Finding 98 (Gate J8): early-exit loop over the already-eligible entries;
  // set and entry identity lookups for callers live in createVisualRecipeIndex.
  if (set.placement) return set.placement;
  for (const candidate of eligibleEntries) {
    if (candidate.entry.placement) return candidate.entry.placement;
  }
  return { mode: "random", density: 1 };
}

function resolveOneOfSet(kind, set, options, rowsAtCell, requestedQuality) {
  const eligibleEntries = array(set?.entries).map((entry, index) => eligibleRecipeEntry(kind, set, entry, index, {
    ...options,
    requestedQuality,
    rowsAtCell,
    oneOf: true
  })).filter(Boolean);
  if (!eligibleEntries.length) return [];

  const { tile, worldSeed, x, y, context } = options;
  const candidateSource = rowsAtCell[0]?.source || context.candidateSource || tile.candidateSource || "cell";
  const candidate = rowsAtCell.length > 0 || Boolean(context.candidate);
  const placement = normalizeVisualRecipePlacement(oneOfPlacement(set, eligibleEntries));
  if (placement.mode === "candidate" && !candidate) return [];
  const setId = String(set.id || "recipe");
  const placementContext = { ...context, candidate, candidateSource, worldSeed, recipeId: setId };
  const density = recipeDensity(set, placement, requestedQuality);

  // Clustered placement uses its cluster gate as the single set-level
  // density decision. All other modes use the dedicated presence seed.
  if (placement.mode === "clustered") {
    if (!placementMatches(placement, x, y, tile, placementContext, { densityOverride: density })) return [];
  } else {
    if (!placementMatches(placement, x, y, tile, placementContext)) return [];
    const presenceSeed = visualRecipeSeed(worldSeed, setId, x, y, "one-of-presence");
    if (visualRecipeUnit(presenceSeed, "density") >= density) return [];
  }

  const choiceSeed = visualRecipeSeed(worldSeed, setId, x, y, "one-of-choice");
  const selected = selectWeightedEntry(eligibleEntries, choiceSeed);
  return [materializeRecipe(kind, { ...selected, x, y }, choiceSeed)];
}

// Shared per-cell loop used by the single-cell resolvers and by the batch
// helpers (Findings 96 and 97): one candidate-index build and one already-
// resolved snapshot per cell serve every set in that cell.
function resolveCellInto(kind, setList, results, cellParams) {
  const tile = cellParams.tile;
  const resolved = cellParams.resolved;
  const worldSeed = cellParams.worldSeed;
  const x = cellParams.x;
  const y = cellParams.y;
  const requestedQuality = cellParams.requestedQuality;
  const rowsAtCell = cellParams.rowsAtCell;
  const candidateRows = cellParams.candidateRows;
  const criticalCells = cellParams.criticalCells;
  const context = cellParams.context || {};
  const options = { tile, resolved, worldSeed, x, y, candidateRows, criticalCells, context };
  for (const set of array(setList)) {
    if (selectionMode(set) === "one-of") {
      results.push(...resolveOneOfSet(kind, set, options, rowsAtCell, requestedQuality));
      continue;
    }
    for (const [index, entry] of array(set?.entries).entries()) {
      const candidate = eligibleRecipeEntry(kind, set, entry, index, { ...options, requestedQuality, rowsAtCell });
      if (!candidate) continue;
      const placement = entry.placement || set.placement || { mode: "random", density: 1 };
      const seed = visualRecipeSeed(worldSeed, candidate.id, x, y, candidate.candidateSource);
      if (!placementMatches(placement, x, y, tile, { ...context, candidate: candidate.candidate, candidateSource: candidate.candidateSource, worldSeed, recipeId: candidate.id })) continue;
      const density = recipeDensity(set, placement, requestedQuality);
      if (visualRecipeUnit(seed, "density") >= density) continue;
      results.push(materializeRecipe(kind, { ...candidate, x, y }, seed));
    }
  }
  return Object.freeze(results);
}

function resolveEntries(kind, sets, resolveOptions) {
  const opts = resolveOptions || {};
  const tile = opts.tile || {};
  const resolved = opts.resolved || null;
  const worldSeed = opts.worldSeed || 1;
  const x = opts.x || 0;
  const y = opts.y || 0;
  const requestedQuality = normalizeVisualQuality(opts.quality);
  if (requestedQuality === "off") return Object.freeze([]);
  const rowsAtCell = candidateRowsAtIndexed(opts.candidateRows || [], x, y, opts.candidateRowIndex);
  const results = [];
  resolveCellInto(kind, sets, results, { tile, resolved, worldSeed, x, y, requestedQuality, rowsAtCell, candidateRows: opts.candidateRows || [], criticalCells: opts.criticalCells || null, context: opts.context || {} });
  return Object.freeze(results);
}

// Finding 97 (Gate J7) reuse contract: this module never calls a terrain
// resolver. Callers pass each cell base-chunk already-resolved snapshot, and
// batch resolution threads it through untouched, so a viewport decoration
// pass performs zero additional full terrain resolves. Finding 96: the shared
// candidate index is built once per batch and reused for every cell.
function resolveEntriesBatch(kind, sets, batchOptions) {
  const batch = batchOptions || {};
  const worldSeed = batch.worldSeed || 1;
  const requestedQuality = normalizeVisualQuality(batch.quality);
  const setList = array(sets);
  const cellList = array(batch.cells);
  const sharedRows = batch.candidateRows || [];
  const sharedCandidateIndex = batch.candidateRowIndex instanceof Map ? batch.candidateRowIndex : candidateRowIndexFor(sharedRows);
  const baseContext = batch.context || {};
  const baseCritical = batch.criticalCells || null;
  if (requestedQuality === "off" || !setList.length) {
    return Object.freeze(cellList.map(function (cell) {
      return Object.freeze({ x: finiteInteger(cell && cell.x), y: finiteInteger(cell && cell.y), placements: Object.freeze([]) });
    }));
  }
  return Object.freeze(cellList.map(function (cell) {
    const safe = cell || {};
    const x = safe.x || 0;
    const y = safe.y || 0;
    const cellRows = safe.candidateRows || sharedRows;
    const cellIndex = safe.candidateRowIndex instanceof Map ? safe.candidateRowIndex : (safe.candidateRows ? candidateRowIndexFor(safe.candidateRows) : sharedCandidateIndex);
    const rowsAtCell = candidateRowsAtIndexed(cellRows, x, y, cellIndex);
    const results = [];
    resolveCellInto(kind, setList, results, {
      tile: safe.tile || {},
      resolved: safe.resolved || null,
      worldSeed: safe.worldSeed || worldSeed,
      x,
      y,
      requestedQuality,
      rowsAtCell,
      candidateRows: cellRows,
      criticalCells: safe.criticalCells || baseCritical,
      context: { ...baseContext, ...(safe.context || {}) }
    });
    return Object.freeze({ x: finiteInteger(x), y: finiteInteger(y), placements: Object.freeze(results) });
  }));
}

/** Stable animation/cache identity for a placement within one cell. */
export function visualDecorationInstanceId(set, x, y, placement = null, entry = null) {
  const placementId = placement?.id || entry?.id || "entry";
  return `${String(set?.id || "recipe")}:${finiteInteger(x)},${finiteInteger(y)}:${String(placementId)}`;
}

export function resolveSurfaceTreatments(options = {}) {
  return resolveEntries("treatment", options.sets || options.surfaceTreatmentSets || [], options);
}

export function resolveAuthoredSurfaceTreatment(set, entry, { x, y, tile, worldSeed = 1 }) {
  const target = set.target || "surface";
  if ((target === "floor" || target === "wall") && terrainKindOf(tile) !== target) return null;
  const index = set.entries.findIndex(candidate => candidate.id === entry.id);
  if (index < 0) return null;
  const id = recipeId(set, entry);
  const candidate = { set, entry, index, id, x, y, requiredQuality: entry.minimumQuality || "off", candidateSource: "authored" };
  return materializeRecipe("treatment", candidate, visualRecipeSeed(worldSeed, id, x, y, "authored"));
}

export function resolveDecorationPlacements(options = {}) {
  return resolveEntries("decoration", options.sets || options.decorationSets || [], options);
}

export function resolveSurfaceTreatmentsBatch(batchOptions) {
  const batch = batchOptions || {};
  return resolveEntriesBatch("treatment", batch.sets || batch.surfaceTreatmentSets || [], batch);
}

export function resolveDecorationPlacementsBatch(batchOptions) {
  const batch = batchOptions || {};
  return resolveEntriesBatch("decoration", batch.sets || batch.decorationSets || [], batch);
}

export function resolveVisualRecipes({ scene = null, ...options } = {}) {
  const treatments = resolveSurfaceTreatments({ ...options, sets: options.surfaceTreatmentSets || scene?.surfaceTreatmentSets || [] });
  const decorations = resolveDecorationPlacements({ ...options, sets: options.decorationSets || scene?.decorationSets || [] });
  return Object.freeze({ treatments, decorations });
}

export const VISUAL_RECIPE_QUALITY_DENSITY = QUALITY_DENSITY;
