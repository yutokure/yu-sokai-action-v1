import {
  MOD3_LIMITS,
  PRIMARY_NATURAL_ALLOWED_SOURCE_TYPES,
  PRIMARY_NATURAL_CONSTRAINT_KEYS,
  PRIMARY_NATURAL_DEPENDENCY_CONTRACT,
  PRIMARY_NATURAL_DERIVED_FIELDS,
  PRIMARY_NATURAL_FEATURE_KINDS
} from "../mods3/constants.js";
import { combineSeed, createIncrementalHash32, hashText32, hashTypedArray } from "../mods3/hash.js";
import {
  boundsContains,
  createCanonicalWindowCache,
  normalizeWorldgen45Bounds,
  sameBounds
} from "./canonical-window.js";
import { createChunkedGeographyMap } from "./chunked-geography-map.js";
import { createFixedGeographyMap } from "./fixed-geography-map.js";
import { cloneTypedValue, createTypedValue, snapshotValue } from "./types.js";

/**
 * Gate K1 host-owned primary natural geography.
 *
 * The implementation deliberately materializes one world/region snapshot and
 * lets FixedGeographyMap/ChunkedGeographyMap crop that snapshot through the
 * existing Canonical Window contract.  It never calls a MOD callback or an
 * algorithm-kernel implementation for the natural-geography calculation.
 */

export const PRIMARY_NATURAL_FEATURE_SET_KIND = "primary-natural-features";
export const PRIMARY_NATURAL_FEATURE_VERSION = "worldgen45-k1-v1";

const FLOW_SINK = 255;
const FLOW_WATER = 254;
const D8 = Object.freeze([
  Object.freeze([-1, -1]), Object.freeze([0, -1]), Object.freeze([1, -1]),
  Object.freeze([-1, 0]), Object.freeze([1, 0]),
  Object.freeze([-1, 1]), Object.freeze([0, 1]), Object.freeze([1, 1])
]);
const CARDINAL = Object.freeze([
  Object.freeze([0, -1]), Object.freeze([1, 0]), Object.freeze([0, 1]), Object.freeze([-1, 0])
]);
const FEATURE_KINDS = new Set(PRIMARY_NATURAL_FEATURE_KINDS);
const DERIVED_FIELD_SET = new Set(PRIMARY_NATURAL_DERIVED_FIELDS);

function isPlainObject(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function finite(value, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function clamp01(value) {
  return Math.max(0, Math.min(1, finite(value, 0)));
}

function integer(value, path, minimum = 1, maximum = Number.MAX_SAFE_INTEGER) {
  const number = Number(value);
  if (!Number.isInteger(number) || number < minimum || number > maximum) {
    throw new Error(`${path}は${minimum}〜${maximum}の整数が必要です`);
  }
  return number;
}

function updateHashValue(hasher, value, work = null, seen = new Set()) {
  if (value === null) {
    hasher.updateText("null;");
    if (work) incrementWork(work, "hashUnits");
    return;
  }
  if (value === undefined) {
    hasher.updateText("undefined;");
    if (work) incrementWork(work, "hashUnits");
    return;
  }
  if (ArrayBuffer.isView(value)) {
    hasher.updateText(`typed-hash:${hashTypedArray("k1-typed", value)};`);
    if (work) incrementWork(work, "hashUnits", value.length);
    return;
  }
  if (Array.isArray(value)) {
    hasher.updateText(`array:${value.length}:[`);
    if (work) incrementWork(work, "hashUnits");
    for (const item of value) updateHashValue(hasher, item, work, seen);
    hasher.updateText("]; ");
    return;
  }
  if (typeof value === "object") {
    if (seen.has(value)) throw new Error("K1 hash対象に循環参照があります");
    seen.add(value);
    const keys = Object.keys(value).sort();
    hasher.updateText(`object:${keys.length}:{`);
    if (work) incrementWork(work, "hashUnits");
    for (const key of keys) {
      hasher.updateText(`${key}:`);
      updateHashValue(hasher, value[key], work, seen);
    }
    hasher.updateText("};");
    seen.delete(value);
    return;
  }
  hasher.updateText(`${typeof value}:${String(value)};`);
  if (work) incrementWork(work, "hashUnits");
}

function hashValue(prefix, value, work = null) {
  const hasher = createIncrementalHash32();
  hasher.updateText(`${String(prefix)}|`);
  updateHashValue(hasher, value, work);
  return `${prefix}-${hasher.digest().toString(16).padStart(8, "0")}`;
}

function hashGeometryIdentity(prefix, metadata, points, work) {
  const hasher = createIncrementalHash32();
  hasher.updateText(`${String(prefix)}|`);
  updateHashValue(hasher, metadata, work);
  hasher.updateText(`points:${points.length}|`);
  incrementWork(work, "hashUnits");
  for (const value of points) {
    hasher.updateText(`x:${Number(value.x)};y:${Number(value.y)}|`);
    incrementWork(work, "hashUnits", 2);
  }
  return `${prefix}-${hasher.digest().toString(16).padStart(8, "0")}`;
}

function point(x, y) {
  return Object.freeze({ x: Number(x), y: Number(y) });
}

function pointKey(value) {
  return `${Number(value.x)},${Number(value.y)}`;
}

function coordinateInBounds(bounds, x, y) {
  return x >= bounds.x && y >= bounds.y
    && x < bounds.x + bounds.width && y < bounds.y + bounds.height;
}

function pointInBounds(bounds, value, { includeMaximum = false } = {}) {
  const x = Number(value.x), y = Number(value.y);
  const maxX = bounds.x + bounds.width;
  const maxY = bounds.y + bounds.height;
  return includeMaximum
    ? x >= bounds.x && y >= bounds.y && x <= maxX && y <= maxY
    : coordinateInBounds(bounds, x, y);
}

function cellIndex(bounds, x, y) {
  return (y - bounds.y) * bounds.width + (x - bounds.x);
}

function cellCoordinates(bounds, index) {
  return point(bounds.x + (index % bounds.width), bounds.y + Math.floor(index / bounds.width));
}

function directionIndex(offsetX, offsetY) {
  for (let index = 0; index < D8.length; index++) {
    if (D8[index][0] === offsetX && D8[index][1] === offsetY) return index;
  }
  return FLOW_SINK;
}

function nextIndex(bounds, index, offsetX, offsetY) {
  const x = bounds.x + (index % bounds.width) + offsetX;
  const y = bounds.y + Math.floor(index / bounds.width) + offsetY;
  if (!coordinateInBounds(bounds, x, y)) return -1;
  return cellIndex(bounds, x, y);
}

function boundaryCell(bounds, index) {
  const x = index % bounds.width;
  const y = Math.floor(index / bounds.width);
  return x === 0 || y === 0 || x === bounds.width - 1 || y === bounds.height - 1;
}

function normalizeFeatureBounds(value, path = "$bounds") {
  return normalizeWorldgen45Bounds(value, path);
}

function macroPayload(value) {
  if (!value || typeof value !== "object") return null;
  if (value.type === "binary-mask") return value.value;
  if (value.value && value.value.type === "binary-mask") return value.value.value;
  if (value.value && value.value.bounds && value.value.data) return value.value;
  if (value.bounds && value.data) return value;
  return null;
}

function macroSample(macro, x, y) {
  if (typeof macro?.sample === "function") {
    const value = macro.sample(x, y);
    if (typeof value === "boolean") return Object.freeze({ x, y, land: value, water: !value });
    return Object.freeze({
      x,
      y,
      land: Boolean(value?.land ?? (value?.water !== undefined ? !value.water : false)),
      water: Boolean(value?.water ?? !value?.land),
      coastDistance: value?.coastDistance,
      elevationBasis: value?.elevationBasis,
      landmassId: value?.landmassId
    });
  }
  if (typeof macro?.valueAt === "function") {
    const value = macro.valueAt(x, y);
    if (typeof value === "boolean") return Object.freeze({ x, y, land: value, water: !value });
    if (value && typeof value === "object") return macroSample({ sample: () => value }, x, y);
  }
  if (typeof macro?.isLand === "function") {
    const land = Boolean(macro.isLand(x, y));
    return Object.freeze({ x, y, land, water: !land });
  }
  const payload = macroPayload(macro);
  if (payload) {
    const bounds = normalizeFeatureBounds(payload.bounds, "$macroLandmass.bounds");
    if (!coordinateInBounds(bounds, x, y)) throw new Error(`macroLandmass sampleがbounds外です: ${x},${y}`);
    const index = cellIndex(bounds, x, y);
    return Object.freeze({
      x,
      y,
      land: Boolean(payload.data[index]),
      water: Boolean(payload.water?.[index] ?? !payload.data[index]),
      coastDistance: payload.coastDistances?.[index],
      elevationBasis: payload.elevationBasis?.[index],
      landmassId: payload.landmassIds?.[index]
    });
  }
  throw new Error("K1にはsample/isLandを提供するMacro Landmassが必要です");
}

function safeMacroLand(macro, x, y, fallback = false) {
  try {
    return macroSample(macro, x, y).land;
  } catch {
    return fallback;
  }
}

const K1_REQUIRED_ENVIRONMENTAL_FIELD_KIND = PRIMARY_NATURAL_DEPENDENCY_CONTRACT.requiredSources
  .find(source => source.type === "environmentalField")?.kind || "elevation";
const K1_OPTIONAL_ENVIRONMENTAL_FIELD_KINDS = Object.freeze(PRIMARY_NATURAL_DEPENDENCY_CONTRACT.optionalSources
  .filter(source => source.type === "environmentalField")
  .map(source => source.kind));
const K1_ALLOWED_ENVIRONMENTAL_FIELD_KINDS = new Set([
  K1_REQUIRED_ENVIRONMENTAL_FIELD_KIND,
  ...K1_OPTIONAL_ENVIRONMENTAL_FIELD_KINDS
]);

function directFieldCandidate(fields, name) {
  if (!fields) return null;
  const accessors = [];
  if (typeof fields.field === "function") accessors.push(fields.field.bind(fields));
  if (typeof fields.get === "function") accessors.push(fields.get.bind(fields));
  for (const accessor of accessors) {
    try {
      const candidate = accessor(name);
      if (candidate && typeof candidate.sample === "function") return candidate;
    } catch {
      // Try the next formal field accessor.
    }
  }
  const entry = fields[name] ?? fields[String(name)];
  if (entry && typeof entry.sample === "function") return entry;
  if (typeof fields.sample === "function") return { sample: (x, y) => fields.sample(name, x, y) };
  return null;
}

function formalFieldKind(reader) {
  const candidates = [
    reader?.kind,
    reader?.fieldKind,
    reader?.metadata?.kind,
    reader?.definition?.kind,
    reader?.value?.kind,
    reader?.value?.fieldKind
  ];
  return candidates.find(value => typeof value === "string" && value.length > 0) || null;
}

function fieldResourceIds(reader) {
  return [reader?.id, reader?.fieldId, reader?.resourceId, reader?.localId, reader?.resourceIdentity]
    .filter(value => typeof value === "string" && value.length > 0);
}

function localFieldId(value) {
  return String(value).split(":").at(-1);
}

function fieldReferenceMatches(reader, requested) {
  const reference = String(requested);
  return fieldResourceIds(reader).some(id => id === reference
    || (!reference.includes(":") && localFieldId(id) === reference));
}

function fieldIdentity(reader, key, fields = null, requested = null) {
  const candidates = [reader?.[key], reader?.metadata?.[key], reader?.value?.[key]];
  const names = [requested, ...fieldResourceIds(reader)].filter(value => typeof value === "string" && value.length > 0);
  if (fields && typeof fields[`${key}For`] === "function") {
    for (const name of names) {
      try { candidates.push(fields[`${key}For`](name)); } catch { /* data-only fallback */ }
    }
  }
  if (fields && typeof fields[key] === "object" && !Array.isArray(fields[key])) {
    for (const name of names) candidates.push(fields[key]?.[name]);
  }
  if (fields && typeof fields[key] === "string") candidates.push(fields[key]);
  return candidates.find(value => typeof value === "string" && value.length > 0) || null;
}

function resolvedFieldEntry(reader, requested, { requireExactResource = false } = {}) {
  if (!reader) return null;
  if (requireExactResource && fieldResourceIds(reader).length > 0 && !fieldReferenceMatches(reader, requested)) {
    throw new Error(`K1 environmentalField sourceが指定resourceへ解決できません: ${requested}`);
  }
  const kind = formalFieldKind(reader);
  if (!kind) throw new Error(`K1 environmentalField sourceにはformal semantic kind metadataが必要です: ${requested}`);
  if (!K1_ALLOWED_ENVIRONMENTAL_FIELD_KINDS.has(kind)) {
    throw new Error(`K1 environmentalField source kind ${kind} is not allowed for K1: ${requested}`);
  }
  return Object.freeze({
    resource: String(requested),
    resourceId: fieldResourceIds(reader)[0] || String(requested),
    kind,
    reader
  });
}

function resolvePrimaryEnvironmentalFields(sources, fields) {
  const hasDeclaredSources = sources !== undefined;
  const declaredEnvironmentalSources = hasDeclaredSources
    ? (Array.isArray(sources) ? sources.filter(source => source?.type === "environmentalField") : [])
    : null;
  const entries = [];
  if (hasDeclaredSources) {
    for (const source of declaredEnvironmentalSources) {
      const requested = String(source.resource || "");
      const reader = directFieldCandidate(fields, requested);
      if (!reader) throw new Error(`K1 environmentalField sourceが解決できません: ${requested}`);
      entries.push(resolvedFieldEntry(reader, requested, { requireExactResource: true }));
    }
  } else {
    const elevationReader = directFieldCandidate(fields, K1_REQUIRED_ENVIRONMENTAL_FIELD_KIND);
    if (elevationReader) entries.push(resolvedFieldEntry(elevationReader, K1_REQUIRED_ENVIRONMENTAL_FIELD_KIND));
    for (const kind of K1_OPTIONAL_ENVIRONMENTAL_FIELD_KINDS) {
      const reader = directFieldCandidate(fields, kind);
      if (reader) entries.push(resolvedFieldEntry(reader, kind));
    }
  }
  const byKind = new Map();
  for (const entry of entries) {
    if (byKind.has(entry.kind)) {
      throw new Error(`K1 duplicate ${entry.kind} semantic dependency is ambiguous`);
    }
    byKind.set(entry.kind, entry);
  }
  const elevation = byKind.get(K1_REQUIRED_ENVIRONMENTAL_FIELD_KIND) || null;
  if (!elevation) throw new Error("K1 requires one resolved environmentalField with kind=elevation");
  return Object.freeze({
    entries: Object.freeze(entries),
    elevation,
    roughness: byKind.get("roughness") || null
  });
}

function fieldSample(reader, x, y) {
  if (!reader) throw new Error("K1にはformal elevation fieldが必要です");
  const value = reader.sample(x, y);
  const sampled = value && typeof value === "object" && value.value !== undefined ? value.value : value;
  if (!Number.isFinite(Number(sampled))) throw new Error(`K1 environmental field sampleが有限値ではありません: ${x},${y}`);
  return clamp01(sampled);
}

function sourceDefinitionHash(definition, fallbackIdentity) {
  if (typeof definition?.definitionHash === "string" && definition.definitionHash) return definition.definitionHash;
  if (typeof definition?.resourceDefinitionHash === "string" && definition.resourceDefinitionHash) return definition.resourceDefinitionHash;
  return hashValue("k1-definition-source", fallbackIdentity);
}

function resolvedEnvironmentalFieldIdentity(entry, fields) {
  const fieldDefinitionHash = fieldIdentity(entry.reader, "fieldDefinitionHash", fields, entry.resource)
    || fieldIdentity(entry.reader, "definitionHash", fields, entry.resource)
    || hashValue("k1-field-definition", { resource: entry.resource, resourceId: entry.resourceId, kind: entry.kind });
  const environmentalFieldHash = fieldIdentity(entry.reader, "environmentalFieldHash", fields, entry.resource)
    || hashValue("k1-environmental-field", { resource: entry.resource, resourceId: entry.resourceId, kind: entry.kind, fieldDefinitionHash });
  return Object.freeze({
    resource: entry.resource,
    resourceId: entry.resourceId,
    kind: entry.kind,
    fieldDefinitionHash,
    environmentalFieldHash
  });
}

function semanticDependencyIdentity({ definitionHash, worldSeed, worldIdentityHash, regionIdentityHash, macroLandmass, sourceMacroLandmassHash, resolvedEnvironmentalFields, environmentalFields, effectiveParams }) {
  return Object.freeze({
    version: PRIMARY_NATURAL_FEATURE_VERSION,
    definitionHash,
    worldSeed: Number(worldSeed ?? 0) >>> 0,
    worldIdentityHash,
    regionIdentityHash,
    macroLandmass: Object.freeze({
      resourceIdentity: String(macroLandmass?.resourceIdentity ?? macroLandmass?.id ?? "macro-landmass"),
      definitionHash: String(sourceMacroLandmassHash || sourceDefinitionHash(macroLandmass, {
        id: macroLandmass?.id,
        kind: macroLandmass?.kind,
        bounds: macroLandmass?.bounds
      }))
    }),
    environmentalFields: Object.freeze(resolvedEnvironmentalFields.entries
      .map(entry => resolvedEnvironmentalFieldIdentity(entry, environmentalFields))
      .sort((left, right) => `${left.kind}:${left.resourceId}`.localeCompare(`${right.kind}:${right.resourceId}`))),
    effectiveParams
  });
}

function assertK1ConstraintObject(value, path) {
  if (value === undefined) return;
  if (!isPlainObject(value)) throw new Error(`${path}はobjectが必要です`);
  for (const key of Object.keys(value)) if (!PRIMARY_NATURAL_CONSTRAINT_KEYS.includes(key)) {
    throw new Error(`${path}.${key}はK1で使用しないconstraintです`);
  }
}

function normalizeK1Params(options, cells) {
  assertK1ConstraintObject(options.params, "$k1.params");
  assertK1ConstraintObject(options.constraints, "$k1.constraints");
  const source = options.params === undefined ? {} : options.params;
  const constraints = options.constraints === undefined ? {} : options.constraints;
  const value = key => source[key] ?? constraints[key] ?? options[key];
  const bounded = (key, fallback, minimum, maximum) => {
    const candidate = value(key);
    if (candidate === undefined) return fallback;
    const number = Number(candidate);
    if (!Number.isFinite(number) || number < minimum || number > maximum) {
      throw new Error(`K1 params.${key}が範囲外です`);
    }
    return Number.isInteger(fallback) ? Math.floor(number) : number;
  };
  const maxFeatures = bounded("maxFeatures", Math.min(1024, Math.max(64, cells)), 1, Math.max(1, cells * 4));
  const maxRiverSources = bounded("maxRiverSources", Math.min(64, maxFeatures, cells), 1, Math.max(1, cells));
  const maxPathLength = bounded("maxPathLength", Math.min(cells, 512), 1, Math.max(1, cells));
  const maxOutputCells = bounded("maxOutputCells", MOD3_LIMITS.worldgen45.maxOutputCells, 1, MOD3_LIMITS.worldgen45.maxOutputCells);
  const maxMemoryBytes = bounded("maxMemoryBytes", MOD3_LIMITS.worldgen45.maxMemoryBytes, 1, MOD3_LIMITS.worldgen45.maxMemoryBytes);
  const maxWorkValue = value("maxWork");
  // `constraints.maxWork` is the resource's normal budget hint.  The Runtime
  // may provide `workCeiling` only through its private host-owned Gameplay
  // Geography path when a bounded composite window needs more work; that
  // value is still capped by the composite World Geography limit.
  const requestedWorkCeiling = Number(options.workCeiling);
  const workCeiling = Number.isFinite(requestedWorkCeiling) && requestedWorkCeiling > MOD3_LIMITS.worldgen45.budgetValue
    ? requestedWorkCeiling
    : MOD3_LIMITS.worldgen45.budgetValue;
  const maxWork = maxWorkValue === undefined ? Number.POSITIVE_INFINITY : bounded("maxWork", Number.POSITIVE_INFINITY, 1, workCeiling);
  const thresholdDefault = Math.max(2, Math.min(12, Math.floor(Math.sqrt(cells))));
  const riverSourceThreshold = bounded("riverSourceThreshold", thresholdDefault, 1, Math.max(1, cells));
  const minRiverLength = bounded("minRiverLength", Math.min(3, maxPathLength), 1, maxPathLength);
  const ridgeThreshold = bounded("ridgeThreshold", 0.55, 0, 1);
  const valleyConcavityThreshold = bounded("valleyConcavityThreshold", 0.025, 0, 1);
  const landWater = value("landWater");
  if (landWater !== undefined && landWater !== "land-only") {
    throw new Error("K1 landWaterは省略またはland-onlyだけを受け付けます");
  }
  const regionBoundary = value("regionBoundary");
  if (regionBoundary !== undefined && regionBoundary !== "allow") {
    throw new Error("K1 regionBoundaryは省略またはallowだけを受け付けます");
  }
  return Object.freeze({
    maxFeatures,
    maxRiverSources,
    maxPathLength,
    maxOutputCells,
    maxMemoryBytes,
    maxWork,
    riverSourceThreshold,
    minRiverLength,
    ridgeThreshold,
    valleyConcavityThreshold,
    distanceCap: Math.max(1, Math.max(options.bounds?.width || 1, options.bounds?.height || 1)),
    landWater: "land-only",
    regionBoundary: "allow"
  });
}

function sortComparisonUpperBound(count, factor = 4) {
  if (count < 2) return 0;
  return Math.ceil(count) * Math.ceil(Math.log2(Math.ceil(count) + 1)) * factor;
}

function featureUpperBounds(cells, params) {
  const maxComponentFeatures = Math.min(params.maxFeatures, cells);
  const maxCoastItems = Math.min(params.maxFeatures, cells * CARDINAL.length);
  const maxRiverPoints = params.maxRiverSources * (params.maxPathLength + 1);
  const maxComponentPoints = cells * 2;
  const maxCoastPoints = maxCoastItems * 2;
  return Object.freeze({
    maxComponentFeatures,
    maxCoastItems,
    maxRiverPoints,
    maxComponentPoints,
    maxCoastPoints,
    maxPointCount: maxRiverPoints + maxComponentPoints + maxCoastPoints,
    maxFeatureCount: params.maxRiverSources + cells + maxComponentFeatures * 2 + maxCoastItems
  });
}

function estimateWorkUpperBound(cells, params) {
  const neighborComparisons = cells * D8.length * 7 + cells * CARDINAL.length;
  const distancePropagation = cells * D8.length * 4;
  const riverPathSteps = params.maxRiverSources * params.maxPathLength;
  const upper = featureUpperBounds(cells, params);
  const categories = {
    elevationReads: cells,
    neighborComparisons,
    depressionFlatProcessing: cells * 2,
    flowAssignments: cells,
    accumulationPropagation: cells,
    sourceEvaluations: cells * D8.length,
    riverPathSteps,
    watershedAssignments: cells,
    ridgeEvaluations: cells,
    valleyEvaluations: cells,
    distancePropagation,
    sortComparisons: sortComparisonUpperBound(cells) * 2
      + sortComparisonUpperBound(params.maxRiverSources)
      + sortComparisonUpperBound(cells * CARDINAL.length),
    hashUnits: cells * 64 + upper.maxPointCount * 32 + upper.maxFeatureCount * 256 + 65_536,
    componentCellsVisited: cells * 4,
    componentNeighborChecks: cells * D8.length * 2,
    componentSortComparisons: sortComparisonUpperBound(cells) * 4
  };
  const total = Object.values(categories).reduce((sum, value) => sum + value, 0);
  return Object.freeze({ ...categories, total });
}

export function estimatePrimaryNaturalFeatureWorkUpperBound({ bounds, params, constraints, ...options } = {}) {
  const canonicalBounds = normalizeFeatureBounds(bounds, "$k1.bounds");
  const cells = canonicalBounds.width * canonicalBounds.height;
  const effectiveParams = normalizeK1Params({
    ...options,
    bounds: canonicalBounds,
    params,
    constraints
  }, cells);
  const work = estimateWorkUpperBound(cells, effectiveParams);
  return Object.freeze({
    bounds: canonicalBounds,
    cells,
    params: effectiveParams,
    work,
    breakdown: work,
    workUpperBound: work.total
  });
}

export const estimateK1WorkUpperBound = estimatePrimaryNaturalFeatureWorkUpperBound;

function workingMemoryBreakdown(cells, usesRoughness) {
  return {
    landBytes: cells,
    elevationBytes: cells * Float32Array.BYTES_PER_ELEMENT,
    ...(usesRoughness ? { roughnessBytes: cells * Float32Array.BYTES_PER_ELEMENT } : {}),
    macroCoastDistanceBytes: cells * Float32Array.BYTES_PER_ELEMENT,
    filledElevationBytes: cells * Float32Array.BYTES_PER_ELEMENT,
    flowDirectionBytes: cells,
    flowNextBytes: cells * Int32Array.BYTES_PER_ELEMENT,
    rankBytes: cells * Uint32Array.BYTES_PER_ELEMENT,
    accumulationWorkingBytes: cells * Float64Array.BYTES_PER_ELEMENT,
    accumulationOutputBytes: cells * Float32Array.BYTES_PER_ELEMENT,
    indegreeBytes: cells * Uint32Array.BYTES_PER_ELEMENT,
    topologicalOrderBytes: cells * Int32Array.BYTES_PER_ELEMENT,
    outletIndexBytes: cells * Int32Array.BYTES_PER_ELEMENT,
    outletMarkerBytes: cells,
    outletCollectionBytes: cells * Uint32Array.BYTES_PER_ELEMENT,
    watershedIdBytes: cells * Uint32Array.BYTES_PER_ELEMENT,
    ridgeMaskBytes: cells,
    valleyMaskBytes: cells,
    ridgeScoreBytes: cells * Float32Array.BYTES_PER_ELEMENT,
    valleyScoreBytes: cells * Float32Array.BYTES_PER_ELEMENT,
    ridgeLocalMeanBytes: cells * Float32Array.BYTES_PER_ELEMENT,
    coastMaskBytes: cells,
    coastSourceMaskBytes: cells,
    distanceScratchBytes: cells * Float32Array.BYTES_PER_ELEMENT,
    distanceQueueBytes: cells * Int32Array.BYTES_PER_ELEMENT,
    priorityQueueIndexBytes: cells * Int32Array.BYTES_PER_ELEMENT,
    priorityQueueKeyBytes: cells * Float32Array.BYTES_PER_ELEMENT,
    priorityVisitedBytes: cells,
    riverMaskBytes: cells,
    componentVisitedBytes: cells,
    componentQueueBytes: cells * Int32Array.BYTES_PER_ELEMENT,
    componentIndexReferenceBytes: cells * 8
  };
}

function outputCellBytes(cells, usesRoughness) {
  return cells * (
    Float32Array.BYTES_PER_ELEMENT // envelope data = flow accumulation
    + 1 // land
    + Float32Array.BYTES_PER_ELEMENT // elevation
    + (usesRoughness ? Float32Array.BYTES_PER_ELEMENT : 0)
    + 1 // flow direction
    + Int32Array.BYTES_PER_ELEMENT // flow next
    + Uint32Array.BYTES_PER_ELEMENT // watershed IDs
    + 3 // ridge/valley/coast masks
    + Float32Array.BYTES_PER_ELEMENT * 4 // distance fields
  );
}

function phaseBytes(breakdown) {
  return Object.values(breakdown).reduce((sum, value) => sum + value, 0);
}

function estimateMemoryUpperBound(cells, params, usesRoughness) {
  const working = workingMemoryBreakdown(cells, usesRoughness);
  const outputBytes = outputCellBytes(cells, usesRoughness);
  const upper = featureUpperBounds(cells, params);
  const geometryObjectUpperBoundBytes = upper.maxFeatureCount * 512;
  const geometryPointObjectUpperBoundBytes = upper.maxPointCount * 64;
  // Retained as a conservative consumer/serialization bound.  K1's own
  // hashes are streamed, so this is never allocated by the host hash path.
  const geometrySerializedUpperBoundBytes = upper.maxPointCount * 96 + upper.maxFeatureCount * 1024;
  const transientJsAllocationUpperBoundBytes = cells * 8
    + cells * 256
    + cells * 96
    + cells * CARDINAL.length * (256 + 128)
    + cells * 128
    + params.maxRiverSources * 128
    + params.maxPathLength * 80;
  const outputMetadataUpperBoundBytes = 4096 + upper.maxFeatureCount * 128;
  const hashScratchUpperBoundBytes = 512;
  const common = {
    ...working,
    geometryObjectUpperBoundBytes,
    geometryPointObjectUpperBoundBytes,
    geometrySerializedUpperBoundBytes,
    transientJsAllocationUpperBoundBytes,
    outputMetadataUpperBoundBytes,
    hashScratchUpperBoundBytes
  };
  const phases = Object.freeze({
    generation: Object.freeze({
      memoryEstimateBytes: phaseBytes({ ...common, canonicalEnvelopeSnapshotBytes: outputBytes }),
      memoryBreakdown: Object.freeze({ ...common, canonicalEnvelopeSnapshotBytes: outputBytes })
    }),
    fullMaterializeClone: Object.freeze({
      memoryEstimateBytes: phaseBytes({ ...common, canonicalEnvelopeSnapshotBytes: outputBytes, canonicalEnvelopeCloneBytes: outputBytes }),
      memoryBreakdown: Object.freeze({ ...common, canonicalEnvelopeSnapshotBytes: outputBytes, canonicalEnvelopeCloneBytes: outputBytes })
    }),
    partialMaterializeCrop: Object.freeze({
      memoryEstimateBytes: phaseBytes({
        ...common,
        canonicalEnvelopeSnapshotBytes: outputBytes,
        canonicalEnvelopeCloneBytes: outputBytes,
        cropTargetArraysBytes: outputBytes,
        cropResultSnapshotBytes: outputBytes
      }),
      memoryBreakdown: Object.freeze({
        ...common,
        canonicalEnvelopeSnapshotBytes: outputBytes,
        canonicalEnvelopeCloneBytes: outputBytes,
        cropTargetArraysBytes: outputBytes,
        cropResultSnapshotBytes: outputBytes
      })
    })
  });
  const peakPhase = Object.entries(phases).reduce((best, [name, phase]) => phase.memoryEstimateBytes > best.memoryEstimateBytes
    ? { name, ...phase } : best, { name: "", memoryEstimateBytes: -1, memoryBreakdown: {} });
  return Object.freeze({
    ...peakPhase.memoryBreakdown,
    snapshotOwnershipBytes: outputBytes * 3,
    peakBytes: peakPhase.memoryEstimateBytes,
    peakPhase: peakPhase.name,
    phases,
    outputCellBytes: outputBytes,
    geometryUpperBoundBytes: geometryObjectUpperBoundBytes + geometryPointObjectUpperBoundBytes + geometrySerializedUpperBoundBytes,
    accountingContract: "phase max of conservative typed-array, geometry-object, serialization, and snapshot ownership bounds"
  });
}

function estimateLegacyMemoryUpperBound(cells, params, usesRoughness) {
  const working = {
    landBytes: cells,
    elevationBytes: cells * Float32Array.BYTES_PER_ELEMENT,
    ...(usesRoughness ? { roughnessBytes: cells * Float32Array.BYTES_PER_ELEMENT } : {}),
    filledElevationBytes: cells * Float32Array.BYTES_PER_ELEMENT,
    flowDirectionBytes: cells,
    flowNextBytes: cells * Int32Array.BYTES_PER_ELEMENT,
    rankBytes: cells * Uint32Array.BYTES_PER_ELEMENT,
    accumulationWorkingBytes: cells * Float64Array.BYTES_PER_ELEMENT,
    accumulationOutputBytes: cells * Float32Array.BYTES_PER_ELEMENT,
    indegreeBytes: cells * Uint32Array.BYTES_PER_ELEMENT,
    topologicalOrderBytes: cells * Int32Array.BYTES_PER_ELEMENT,
    outletIndexBytes: cells * Int32Array.BYTES_PER_ELEMENT,
    watershedIdBytes: cells * Uint32Array.BYTES_PER_ELEMENT,
    ridgeMaskBytes: cells,
    valleyMaskBytes: cells,
    coastMaskBytes: cells,
    coastSourceMaskBytes: cells,
    distanceScratchBytes: cells * Float32Array.BYTES_PER_ELEMENT,
    distanceQueueBytes: cells * Int32Array.BYTES_PER_ELEMENT,
    priorityQueueIndexBytes: cells * Int32Array.BYTES_PER_ELEMENT,
    priorityQueueKeyBytes: cells * Float32Array.BYTES_PER_ELEMENT,
    priorityVisitedBytes: cells,
    riverMaskBytes: cells,
    componentVisitedBytes: cells,
    componentQueueBytes: cells * Int32Array.BYTES_PER_ELEMENT,
    componentIndexReferenceBytes: cells * 8
  };
  const outputBytes = outputCellBytes(cells, usesRoughness);
  const geometryUpperBoundBytes = cells * 256 + params.maxFeatures * 256 + params.maxFeatures * params.maxPathLength * 32;
  const upperBoundBreakdown = {
    ...working,
    canonicalEnvelopeSnapshotBytes: outputBytes,
    canonicalEnvelopeCloneBytes: outputBytes,
    cropTargetArraysBytes: outputBytes,
    cropResultSnapshotBytes: outputBytes,
    geometryObjectUpperBoundBytes: geometryUpperBoundBytes,
    outputMetadataUpperBoundBytes: cells * 256 + params.maxFeatures * 128
  };
  return phaseBytes(upperBoundBreakdown);
}

class DeterministicMinHeap {
  constructor(capacity) {
    this.indices = new Int32Array(Math.max(1, capacity));
    this.keys = new Float32Array(Math.max(1, capacity));
    this.size = 0;
  }

  clear() {
    this.size = 0;
  }

  less(left, right) {
    return this.keys[left] < this.keys[right]
      || (this.keys[left] === this.keys[right] && this.indices[left] < this.indices[right]);
  }

  push(index, key) {
    if (this.size >= this.indices.length) throw new Error("K1 priority queue上限を超えました");
    let position = this.size++;
    this.indices[position] = index;
    this.keys[position] = key;
    while (position > 0) {
      const parent = Math.floor((position - 1) / 2);
      if (this.less(parent, position)) break;
      if (this.keys[parent] === this.keys[position] && this.indices[parent] === this.indices[position]) break;
      [this.indices[parent], this.indices[position]] = [this.indices[position], this.indices[parent]];
      [this.keys[parent], this.keys[position]] = [this.keys[position], this.keys[parent]];
      position = parent;
    }
  }

  pop() {
    if (!this.size) return null;
    const result = { index: this.indices[0], key: this.keys[0] };
    this.size -= 1;
    if (this.size === 0) return result;
    this.indices[0] = this.indices[this.size];
    this.keys[0] = this.keys[this.size];
    let position = 0;
    while (true) {
      const left = position * 2 + 1;
      const right = left + 1;
      let smallest = position;
      if (left < this.size && this.less(left, smallest)) smallest = left;
      if (right < this.size && this.less(right, smallest)) smallest = right;
      if (smallest === position) break;
      [this.indices[position], this.indices[smallest]] = [this.indices[smallest], this.indices[position]];
      [this.keys[position], this.keys[smallest]] = [this.keys[smallest], this.keys[position]];
      position = smallest;
    }
    return result;
  }
}

function incrementWork(work, key, amount = 1) {
  work[key] = Number(work[key] || 0) + amount;
}

function visitWork(work, value) {
  if (typeof work === "function") work(value);
  else if (work && typeof work.visit === "function") work.visit(value);
}

function sortWithWork(values, comparator, work, category = "sortComparisons") {
  return values.sort((left, right) => {
    incrementWork(work, category);
    return comparator(left, right);
  });
}

function componentFeatures(mask, score, bounds, kind, maxFeatures, definitionHash, work) {
  const cells = bounds.width * bounds.height;
  const visited = new Uint8Array(cells);
  const queue = new Int32Array(cells);
  const components = [];
  for (let start = 0; start < cells; start++) {
    if (!mask[start] || visited[start]) continue;
    let head = 0, tail = 0, totalScore = 0;
    const indices = [];
    visited[start] = 1;
    queue[tail++] = start;
    while (head < tail) {
      const current = queue[head++];
      indices.push(current);
      incrementWork(work, "componentCellsVisited");
      totalScore += score[current];
      const x = current % bounds.width;
      const y = Math.floor(current / bounds.width);
      for (const [offsetX, offsetY] of D8) {
        incrementWork(work, "componentNeighborChecks");
        const nextX = x + offsetX;
        const nextY = y + offsetY;
        if (nextX < 0 || nextY < 0 || nextX >= bounds.width || nextY >= bounds.height) continue;
        const next = nextY * bounds.width + nextX;
        if (mask[next] && !visited[next]) {
          visited[next] = 1;
          queue[tail++] = next;
        }
      }
    }
    sortWithWork(indices, (left, right) => left - right, work, "componentSortComparisons");
    const points = [];
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const index of indices) {
      incrementWork(work, "componentCellsVisited");
      const value = cellCoordinates(bounds, index);
      points.push(value);
      minX = Math.min(minX, value.x);
      minY = Math.min(minY, value.y);
      maxX = Math.max(maxX, value.x);
      maxY = Math.max(maxY, value.y);
    }
    const first = points[0];
    components.push({
      firstIndex: indices[0],
      score: totalScore / Math.max(1, indices.length),
      item: {
        id: hashGeometryIdentity(kind, { definitionHash }, points, work),
        kind,
        points,
        bounds: {
          x: minX,
          y: minY,
          width: maxX - minX + 1,
          height: maxY - minY + 1
        },
        cellCount: indices.length,
        anchor: first
      }
    });
  }
  sortWithWork(components, (left, right) => right.score - left.score || left.firstIndex - right.firstIndex, work, "componentSortComparisons");
  return Object.freeze(components.slice(0, maxFeatures).map(entry => Object.freeze(entry.item)));
}

function clipAxisAlignedSegment(points, bounds) {
  const [first, second] = points;
  const inside = value => pointInBounds(bounds, value, { includeMaximum: true });
  if (inside(first) && inside(second)) return [first, second];
  const minX = bounds.x, maxX = bounds.x + bounds.width;
  const minY = bounds.y, maxY = bounds.y + bounds.height;
  const result = [];
  const add = (x, y) => {
    if (x < minX - 1e-9 || x > maxX + 1e-9 || y < minY - 1e-9 || y > maxY + 1e-9) return;
    const candidate = point(x, y);
    if (!result.some(existing => existing.x === candidate.x && existing.y === candidate.y)) result.push(candidate);
  };
  if (first.x === second.x) {
    if (first.x < minX || first.x > maxX) return [];
    const low = Math.max(minY, Math.min(first.y, second.y));
    const high = Math.min(maxY, Math.max(first.y, second.y));
    if (low <= high) { add(first.x, low); add(first.x, high); }
  } else if (first.y === second.y) {
    if (first.y < minY || first.y > maxY) return [];
    const low = Math.max(minX, Math.min(first.x, second.x));
    const high = Math.min(maxX, Math.max(first.x, second.x));
    if (low <= high) { add(low, first.y); add(high, first.y); }
  }
  return result;
}

function cropFeatureItems(items, bounds, kind) {
  const result = [];
  for (const item of items || []) {
    if (Array.isArray(item.points)) {
      const points = kind === "coast" && item.points.length === 2
        ? clipAxisAlignedSegment(item.points, bounds)
        : item.points.filter(value => pointInBounds(bounds, value));
      if (points.length) result.push({ ...item, points });
      continue;
    }
    if (item.bounds) {
      const itemBounds = normalizeFeatureBounds(item.bounds, "$k1.feature.bounds");
      const x = Math.max(bounds.x, itemBounds.x);
      const y = Math.max(bounds.y, itemBounds.y);
      const maxX = Math.min(bounds.x + bounds.width, itemBounds.x + itemBounds.width);
      const maxY = Math.min(bounds.y + bounds.height, itemBounds.y + itemBounds.height);
      if (x < maxX && y < maxY) result.push({ ...item, bounds: { x, y, width: maxX - x, height: maxY - y } });
      continue;
    }
    if (item.point && pointInBounds(bounds, item.point)) result.push({ ...item });
  }
  return Object.freeze(result);
}

function samePoint(left, right) {
  return Number(left?.x) === Number(right?.x) && Number(left?.y) === Number(right?.y);
}

function samePoints(left, right) {
  return Array.isArray(left) && Array.isArray(right)
    && left.length === right.length
    && left.every((value, index) => samePoint(value, right[index]));
}

function clipSegmentToCellBounds(firstValue, secondValue, bounds) {
  const first = point(firstValue.x, firstValue.y);
  const second = point(secondValue.x, secondValue.y);
  const minX = bounds.x;
  const maxX = bounds.x + bounds.width - 1;
  const minY = bounds.y;
  const maxY = bounds.y + bounds.height - 1;
  const dx = second.x - first.x;
  const dy = second.y - first.y;
  let start = 0;
  let end = 1;
  const constraints = [
    [-dx, first.x - minX],
    [dx, maxX - first.x],
    [-dy, first.y - minY],
    [dy, maxY - first.y]
  ];
  for (const [coefficient, distance] of constraints) {
    if (coefficient === 0) {
      if (distance < 0) return [];
      continue;
    }
    const ratio = distance / coefficient;
    if (coefficient < 0) start = Math.max(start, ratio);
    else end = Math.min(end, ratio);
    if (start > end) return [];
  }
  const clippedFirst = point(first.x + dx * start, first.y + dy * start);
  const clippedSecond = point(first.x + dx * end, first.y + dy * end);
  return samePoint(clippedFirst, clippedSecond)
    ? [clippedFirst]
    : [clippedFirst, clippedSecond];
}

function pathComponentsInBounds(points, bounds) {
  if (!Array.isArray(points) || points.length === 0) return [];
  if (points.length === 1) return pointInBounds(bounds, points[0]) ? [[point(points[0].x, points[0].y)]] : [];
  const components = [];
  let component = [];
  const flush = () => {
    if (component.length) components.push(component);
    component = [];
  };
  for (let index = 0; index < points.length - 1; index++) {
    const clipped = clipSegmentToCellBounds(points[index], points[index + 1], bounds);
    if (!clipped.length) {
      flush();
      continue;
    }
    if (!component.length) component.push(clipped[0]);
    else if (!samePoint(component.at(-1), clipped[0])) component.push(clipped[0]);
    if (clipped.length > 1 && !samePoint(component.at(-1), clipped[1])) component.push(clipped[1]);
  }
  flush();
  return components;
}

function componentPointsInBounds(points, bounds, work) {
  if (!Array.isArray(points) || points.length === 0) return [];
  const filtered = [];
  const indexByPoint = new Map();
  for (const value of points) {
    if (!pointInBounds(bounds, value)) continue;
    const copied = point(value.x, value.y);
    indexByPoint.set(pointKey(copied), filtered.length);
    filtered.push(copied);
  }
  if (!filtered.length) return [];
  const visited = new Uint8Array(filtered.length);
  const components = [];
  for (let start = 0; start < filtered.length; start++) {
    if (visited[start]) continue;
    const queue = [start];
    const indices = [];
    visited[start] = 1;
    for (let head = 0; head < queue.length; head++) {
      const current = queue[head];
      indices.push(current);
      const currentPoint = filtered[current];
      for (const [offsetX, offsetY] of D8) {
        if (work) incrementWork(work, "geometryScanWork");
        const neighbor = indexByPoint.get(`${currentPoint.x + offsetX},${currentPoint.y + offsetY}`);
        if (neighbor !== undefined && !visited[neighbor]) {
          visited[neighbor] = 1;
          queue.push(neighbor);
        }
      }
    }
    indices.sort((left, right) => left - right);
    components.push(indices.map(index => filtered[index]));
  }
  return components;
}

function boundsFromPoints(points) {
  if (!Array.isArray(points) || points.length === 0) return null;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const value of points) {
    minX = Math.min(minX, Number(value.x));
    minY = Math.min(minY, Number(value.y));
    maxX = Math.max(maxX, Number(value.x));
    maxY = Math.max(maxY, Number(value.y));
  }
  return {
    x: minX,
    y: minY,
    width: maxX - minX + 1,
    height: maxY - minY + 1
  };
}

function featureIdentity(item, kind, featureHashes, canonicalBounds, target, partial, points, componentIndex = 0, componentCount = 1) {
  const canonicalFeatureId = String(item.canonicalFeatureId ?? item.id ?? `${kind}-feature`);
  const canonicalFeatureHash = item.canonicalFeatureHash
    || featureHashes?.[canonicalFeatureId]
    || featureHashes?.[kind]
    || null;
  const fullItem = !partial && componentCount === 1;
  return {
    ...item,
    ...(fullItem ? {} : {
      id: `${canonicalFeatureId}--partial-${target.x}-${target.y}-${target.width}-${target.height}-${componentIndex + 1}`
    }),
    canonicalFeatureId,
    ...(canonicalFeatureHash ? { canonicalFeatureHash } : {}),
    points,
    partial: !fullItem,
    sourceBounds: canonicalBounds,
    ...(fullItem ? {} : {
      requestedBounds: target,
      partialIndex: componentIndex + 1,
      partialCount: componentCount
    })
  };
}

function projectPathFeatureItems(items, kind, target, canonicalBounds, featureHashes, work, resolvePoints) {
  const result = [];
  for (const [index, item] of (items || []).entries()) {
    work.geometryScanWork += 1;
    if (!isPlainObject(item)) throw new Error(`$k1.crop.${kind}[${index}]にはfeature objectが必要です`);
    let components;
    if (Array.isArray(item.points)) {
      components = resolvePoints(item.points, target, work);
      work.geometryScanWork += item.points.length;
    } else if (item.bounds) {
      const itemBounds = normalizeFeatureBounds(item.bounds, `$k1.crop.${kind}[${index}].bounds`);
      const x = Math.max(target.x, itemBounds.x);
      const y = Math.max(target.y, itemBounds.y);
      const maxX = Math.min(target.x + target.width, itemBounds.x + itemBounds.width);
      const maxY = Math.min(target.y + target.height, itemBounds.y + itemBounds.height);
      components = x < maxX && y < maxY
        ? [{ bounds: { x, y, width: maxX - x, height: maxY - y } }]
        : [];
    } else if (item.point && pointInBounds(target, item.point)) {
      components = [[point(item.point.x, item.point.y)]];
    } else {
      components = [];
    }
    for (const [componentIndex, component] of components.entries()) {
      const points = Array.isArray(component) ? component : null;
      const projected = points
        ? featureIdentity(
          item,
          kind,
          featureHashes,
          canonicalBounds,
          target,
          !(components.length === 1 && samePoints(points, item.points)),
          points,
          componentIndex,
          components.length
        )
        : {
          ...item,
          bounds: component.bounds,
          canonicalFeatureId: String(item.canonicalFeatureId ?? item.id ?? `${kind}-feature`),
          ...(item.canonicalFeatureHash || featureHashes?.[kind]
            ? { canonicalFeatureHash: item.canonicalFeatureHash || featureHashes?.[kind] }
            : {}),
          partial: !sameBounds(item.bounds, component.bounds),
          sourceBounds: canonicalBounds,
          ...(!sameBounds(item.bounds, component.bounds) ? { requestedBounds: target } : {})
        };
      work.geometryCopyWork += points?.length || 1;
      result.push(projected);
    }
  }
  return Object.freeze(result.map(item => Object.freeze(item)));
}

function projectRiverItems(items, target, canonicalBounds, featureHashes, work) {
  return projectPathFeatureItems(items, "river", target, canonicalBounds, featureHashes, work,
    (points, bounds) => pathComponentsInBounds(points, bounds));
}

function projectCoastItems(items, target, canonicalBounds, featureHashes, work) {
  return projectPathFeatureItems(items, "coast", target, canonicalBounds, featureHashes, work,
    (points, bounds) => points.length === 2
      ? (() => {
        const clipped = clipAxisAlignedSegment(points, bounds);
        return clipped.length ? [clipped] : [];
      })()
      : pathComponentsInBounds(points, bounds));
}

function projectComponentFeatureItems(items, kind, target, canonicalBounds, featureHashes, work) {
  const result = [];
  for (const [index, item] of (items || []).entries()) {
    work.geometryScanWork += 1;
    if (!isPlainObject(item)) throw new Error(`$k1.crop.${kind}[${index}]にはfeature objectが必要です`);
    if (!Array.isArray(item.points)) continue;
    work.geometryScanWork += item.points.length;
    const components = componentPointsInBounds(item.points, target, work);
    for (const [componentIndex, points] of components.entries()) {
      const projected = featureIdentity(
        item,
        kind,
        featureHashes,
        canonicalBounds,
        target,
        !(components.length === 1 && samePoints(points, item.points)),
        points,
        componentIndex,
        components.length
      );
      const partial = projected.partial === true;
      // A partial feature's anchor belongs to its current presentation window.
      // Keep its original canonical provenance through subsequent projections.
      const canonicalAnchor = item.canonicalAnchor ?? item.anchor;
      const componentBounds = boundsFromPoints(points);
      const componentItem = {
        ...projected,
        bounds: componentBounds,
        cellCount: points.length,
        anchor: points[0],
        ...(partial && canonicalAnchor && !samePoint(canonicalAnchor, points[0])
          ? { canonicalAnchor }
          : {})
      };
      work.geometryCopyWork += points.length;
      result.push(componentItem);
    }
  }
  return Object.freeze(result.map(item => Object.freeze(item)));
}

function projectPrimaryFeatureItems(items, kind, target, canonicalBounds, featureHashes, work) {
  if (kind === "river") return projectRiverItems(items, target, canonicalBounds, featureHashes, work);
  if (kind === "coast") return projectCoastItems(items, target, canonicalBounds, featureHashes, work);
  if (kind === "ridge" || kind === "valley") {
    return projectComponentFeatureItems(items, kind, target, canonicalBounds, featureHashes, work);
  }
  throw new Error(`$k1.crop.${kind}のprojection semanticsが未定義です`);
}

function projectPrimaryWatershedItems(items, target, canonicalBounds, featureHashes, watershedIds, rasterBounds, work) {
  const targetRasterBounds = normalizeFeatureBounds(rasterBounds, "$k1.crop.watershed.rasterBounds");
  const targetCells = targetRasterBounds.width * targetRasterBounds.height;
  if (!watershedIds || typeof watershedIds.length !== "number" || watershedIds.length !== targetCells) {
    throw new Error("$k1.crop.watershed.watershedIdsがcropped raster boundsと一致しません");
  }
  if (!sameBounds(targetRasterBounds, target)) {
    throw new Error("$k1.crop.watershed cropped raster boundsがrequested boundsと一致しません");
  }

  const targetMembership = new Map();
  const addMembership = (membership, basinId, x, y) => {
    let entry = membership.get(basinId);
    if (!entry) {
      entry = { minX: x, minY: y, maxX: x, maxY: y, cellCount: 0 };
      membership.set(basinId, entry);
    }
    entry.minX = Math.min(entry.minX, x);
    entry.minY = Math.min(entry.minY, y);
    entry.maxX = Math.max(entry.maxX, x);
    entry.maxY = Math.max(entry.maxY, y);
    entry.cellCount += 1;
  };
  for (let index = 0; index < targetCells; index++) {
    const basinId = Number(watershedIds[index]);
    if (work) incrementWork(work, "watershedTargetRasterScanWork");
    if (basinId === 0) continue;
    if (!Number.isSafeInteger(basinId) || basinId < 1 || basinId > 0xffffffff) {
      throw new Error(`$k1.crop.watershed cropped raster basin IDが不正です: ${String(watershedIds[index])}`);
    }
    const x = target.x + (index % target.width);
    const y = target.y + Math.floor(index / target.width);
    addMembership(targetMembership, basinId, x, y);
  }

  if (!Array.isArray(items)) throw new Error("$k1.crop.watershed.watershedItemsには配列が必要です");
  const canonicalItemByBasinId = new Map();
  const canonicalItemRecords = [];
  const boundsForStats = stats => stats && stats.cellCount > 0
    ? {
      x: stats.minX,
      y: stats.minY,
      width: stats.maxX - stats.minX + 1,
      height: stats.maxY - stats.minY + 1
    }
    : null;
  const canonicalBasinIdForItem = (item, index) => {
    const hasCanonicalBasinId = item.canonicalBasinId !== undefined;
    const hasCompatibilityBasinId = item.basinId !== undefined;
    const canonicalBasinId = hasCanonicalBasinId
      ? Number(item.canonicalBasinId)
      : hasCompatibilityBasinId ? Number(item.basinId) : index + 1;
    if (!Number.isSafeInteger(canonicalBasinId) || canonicalBasinId < 1 || canonicalBasinId > 0xffffffff) {
      throw new Error(`$k1.crop.watershed[${index}].canonicalBasinIdには正のuint32整数が必要です`);
    }
    if (hasCanonicalBasinId && hasCompatibilityBasinId
      && Number(item.basinId) !== canonicalBasinId) {
      throw new Error(`$k1.crop.watershed[${index}]のbasinId aliasがcanonicalBasinIdと一致しません`);
    }
    return canonicalBasinId;
  };

  // Producer ordering (or an existing formal numeric identity field) is the
  // only source of basin identity. Canonical bounds and cellCount are owned
  // metadata here; validating them against the full raster belongs to the
  // producer/materialization boundary, not to every partial projection.
  for (const [index, item] of items.entries()) {
    if (work) incrementWork(work, "watershedItemLookupWork");
    if (!isPlainObject(item)) throw new Error(`$k1.crop.watershed[${index}]にはfeature objectが必要です`);
    const basinId = canonicalBasinIdForItem(item, index);
    if (canonicalItemByBasinId.has(basinId)) {
      throw new Error(`$k1.crop.watershed basin ID ${basinId}が重複しています`);
    }
    if (!item.bounds || !Number.isSafeInteger(Number(item.cellCount)) || Number(item.cellCount) < 1) {
      throw new Error(`$k1.crop.watershed[${index}]にcanonical bounds/cellCountが必要です`);
    }
    const itemBounds = normalizeFeatureBounds(item.bounds, `$k1.crop.watershed[${index}].bounds`);
    const record = {
      item,
      basinId,
      canonicalCellCount: Number(item.cellCount),
      itemBounds
    };
    canonicalItemByBasinId.set(basinId, record);
    canonicalItemRecords.push(record);
  }

  // Every ID visible in the target raster must resolve through the producer's
  // canonical item lookup. Items that do not occur in the target are omitted.
  for (const basinId of targetMembership.keys()) {
    if (!canonicalItemByBasinId.has(basinId)) {
      throw new Error(`$k1.crop.watershed basin ID ${basinId}にcanonical itemがありません`);
    }
  }

  const result = [];
  const returnedBasinIds = new Set();
  for (const { item, basinId, canonicalCellCount, itemBounds } of canonicalItemRecords) {
    const stats = targetMembership.get(basinId);
    if (!stats) continue;
    const projectedBounds = boundsForStats(stats);
    const canonicalFeatureId = String(item.canonicalFeatureId ?? item.id ?? `watershed-${basinId}`);
    const canonicalFeatureHash = item.canonicalFeatureHash || featureHashes?.watershed || null;
    const partial = !sameBounds(canonicalBounds, target)
      || !sameBounds(itemBounds, projectedBounds)
      || canonicalCellCount !== stats.cellCount;
    const {
      outlet: itemOutlet,
      canonicalOutlet: itemCanonicalOutlet,
      canonicalBasinId: _canonicalBasinId,
      basinId: _basinId,
      ...itemMetadata
    } = item;
    const canonicalOutlet = itemCanonicalOutlet ?? itemOutlet;
    const projectedItem = {
      ...itemMetadata,
      bounds: projectedBounds,
      cellCount: stats.cellCount,
      canonicalFeatureId,
      ...(canonicalFeatureHash ? { canonicalFeatureHash } : {}),
      canonicalBasinId: basinId,
      partial,
      sourceBounds: canonicalBounds,
      ...(partial ? {
        requestedBounds: target,
        canonicalCellCount
      } : {})
    };
    if (canonicalOutlet !== undefined && canonicalOutlet !== null) {
      projectedItem.canonicalOutlet = canonicalOutlet;
      if (!partial || pointInBounds(target, canonicalOutlet)) projectedItem.outlet = canonicalOutlet;
    }
    if (returnedBasinIds.has(basinId)) {
      throw new Error(`$k1.crop.watershed basin ID ${basinId}が返却値で重複しています`);
    }
    returnedBasinIds.add(basinId);
    result.push(Object.freeze(projectedItem));
    if (work) incrementWork(work, "geometryCopyWork");
  }
  for (const basinId of targetMembership.keys()) {
    if (!returnedBasinIds.has(basinId)) {
      throw new Error(`$k1.crop.watershed basin ID ${basinId}にreturned canonical itemがありません`);
    }
  }
  if (returnedBasinIds.size !== targetMembership.size) {
    throw new Error("$k1.crop.watershed returned raster/item basin mappingが一致しません");
  }
  return Object.freeze(result);
}

const K1_SPATIAL_PAYLOAD_KEYS = new Set([
  "data", "land", "elevation", "roughness", "flowDirection", "flowNext", "watershedIds",
  "ridgeMask", "valleyMask", "coastMask", "distanceToRiver", "distanceToRidge", "distanceToValley", "distanceToCoast",
  "riverItems", "watershedItems", "ridgeItems", "valleyItems", "coastItems", "riverNetwork",
  "bounds", "width", "height", "sourceBounds", "requestedBounds", "partial", "projectionPolicy", "projectionWork"
]);

function cropPrimaryRaster(payload, key, target, path, work) {
  const source = payload[key];
  if (!source || typeof source.length !== "number") throw new Error(`${path}.${key} rasterがありません`);
  const copied = cropCellArray(source, payload.bounds, target, ArrayBuffer.isView(source) ? source.constructor : Array);
  work.rasterCopyWork += copied.length;
  visitWork(work, copied);
  return copied;
}

/**
 * Project a canonical K1 scalar-field envelope into requested bounds.
 *
 * The envelope is the producer-owned representation used by Gate M.  Only
 * requested raster cells and intersecting feature geometry are copied for a
 * partial request; global hashes/provenance remain canonical identity
 * metadata.  A full-bounds request deliberately retains the historical clone
 * path so full fixed/chunked content stays byte/content compatible.
 */
export function cropPrimaryNaturalFeatureSet(value, targetValue, { path = "$k1.crop", work = null } = {}) {
  if (!value || value.type !== "scalar-field" || !isPlainObject(value.value)) {
    throw new Error(`${path}.sourceにはK1 scalar-field envelopeが必要です`);
  }
  const sourcePayload = value.value;
  const sourceBounds = normalizeFeatureBounds(sourcePayload.bounds, `${path}.source.value.bounds`);
  const canonicalBounds = normalizeFeatureBounds(sourcePayload.sourceBounds || sourceBounds, `${path}.source.value.sourceBounds`);
  const target = normalizeFeatureBounds(targetValue, `${path}.bounds`);
  if (!boundsContains(sourceBounds, target) || !boundsContains(canonicalBounds, target)) {
    throw new Error(`${path} requested boundsがK1 canonical bounds外です`);
  }
  if (sameBounds(sourceBounds, target)) return cloneTypedValue(value, { path: `${path}.full`, work });

  const projectionWork = work || {
    rasterCopyWork: 0,
    geometryScanWork: 0,
    geometryCopyWork: 0,
    metadataProjectionWork: 0,
    watershedTargetRasterScanWork: 0,
    watershedCanonicalRasterScanWork: 0,
    watershedItemLookupWork: 0
  };
  const featureHashes = isPlainObject(sourcePayload.featureHashes) ? sourcePayload.featureHashes : {};
  const watershedIds = cropPrimaryRaster(sourcePayload, "watershedIds", target, path, projectionWork);
  const payload = {
    bounds: target,
    width: target.width,
    height: target.height,
    data: cropPrimaryRaster(sourcePayload, "data", target, path, projectionWork),
    ...(sourcePayload.cellMetadataKeys ? { cellMetadataKeys: sourcePayload.cellMetadataKeys } : {}),
    ...(sourcePayload.field === undefined ? {} : { field: sourcePayload.field }),
    ...(sourcePayload.fieldKind === undefined ? {} : { fieldKind: sourcePayload.fieldKind }),
    land: cropPrimaryRaster(sourcePayload, "land", target, path, projectionWork),
    elevation: cropPrimaryRaster(sourcePayload, "elevation", target, path, projectionWork),
    ...(sourcePayload.roughness ? { roughness: cropPrimaryRaster(sourcePayload, "roughness", target, path, projectionWork) } : {}),
    flowDirection: cropPrimaryRaster(sourcePayload, "flowDirection", target, path, projectionWork),
    flowNext: cropPrimaryRaster(sourcePayload, "flowNext", target, path, projectionWork),
    watershedIds,
    ridgeMask: cropPrimaryRaster(sourcePayload, "ridgeMask", target, path, projectionWork),
    valleyMask: cropPrimaryRaster(sourcePayload, "valleyMask", target, path, projectionWork),
    coastMask: cropPrimaryRaster(sourcePayload, "coastMask", target, path, projectionWork),
    distanceToRiver: cropPrimaryRaster(sourcePayload, "distanceToRiver", target, path, projectionWork),
    distanceToRidge: cropPrimaryRaster(sourcePayload, "distanceToRidge", target, path, projectionWork),
    distanceToValley: cropPrimaryRaster(sourcePayload, "distanceToValley", target, path, projectionWork),
    distanceToCoast: cropPrimaryRaster(sourcePayload, "distanceToCoast", target, path, projectionWork),
    riverItems: projectPrimaryFeatureItems(sourcePayload.riverItems, "river", target, canonicalBounds, featureHashes, projectionWork),
    watershedItems: projectPrimaryWatershedItems(
      sourcePayload.watershedItems,
      target,
      canonicalBounds,
      featureHashes,
      watershedIds,
      target,
      projectionWork
    ),
    ridgeItems: projectPrimaryFeatureItems(sourcePayload.ridgeItems, "ridge", target, canonicalBounds, featureHashes, projectionWork),
    valleyItems: projectPrimaryFeatureItems(sourcePayload.valleyItems, "valley", target, canonicalBounds, featureHashes, projectionWork),
    coastItems: projectPrimaryFeatureItems(sourcePayload.coastItems, "coast", target, canonicalBounds, featureHashes, projectionWork),
    riverNetwork: {
      pathCount: 0,
      nodeCount: 0,
      paths: [],
      topologyHash: sourcePayload.riverNetwork?.topologyHash || sourcePayload.networkHash,
      canonicalPathCount: sourcePayload.riverNetwork?.pathCount ?? sourcePayload.riverItems?.length ?? 0,
      canonicalNodeCount: sourcePayload.riverNetwork?.nodeCount ?? 0,
      sourceBounds: canonicalBounds,
      partial: true
    }
  };
  payload.riverNetwork.paths = payload.riverItems;
  payload.riverNetwork.pathCount = payload.riverItems.length;
  payload.riverNetwork.nodeCount = new Set(payload.riverItems.flatMap(item => item.points || []).map(pointKey)).size;
  payload.riverNetwork = Object.freeze(payload.riverNetwork);
  for (const [key, source] of Object.entries(sourcePayload)) {
    if (K1_SPATIAL_PAYLOAD_KEYS.has(key)) continue;
    if (key === "cellMetadataKeys" || Object.prototype.hasOwnProperty.call(payload, key)) continue;
    payload[key] = source;
    projectionWork.metadataProjectionWork += 1;
  }
  payload.sourceBounds = canonicalBounds;
  payload.requestedBounds = target;
  payload.partial = true;
  payload.projectionPolicy = "k1-canonical-raster-grid-crop+partial-feature-geometry-projection";
  payload.projectionWork = Object.freeze({
    rasterCopyWork: Number(projectionWork.rasterCopyWork || 0),
    geometryScanWork: Number(projectionWork.geometryScanWork || 0),
    geometryCopyWork: Number(projectionWork.geometryCopyWork || 0),
    metadataProjectionWork: Number(projectionWork.metadataProjectionWork || 0),
    watershedTargetRasterScanWork: Number(projectionWork.watershedTargetRasterScanWork || 0),
    watershedCanonicalRasterScanWork: Number(projectionWork.watershedCanonicalRasterScanWork || 0),
    watershedItemLookupWork: Number(projectionWork.watershedItemLookupWork || 0)
  });
  return createTypedValue("scalar-field", payload, { path: `${path}.result`, work: projectionWork });
}

export const projectPrimaryNaturalFeatureEnvelope = cropPrimaryNaturalFeatureSet;

function cropCellArray(source, sourceBounds, target, Ctor) {
  const result = new Ctor(target.width * target.height);
  for (let y = 0; y < target.height; y++) for (let x = 0; x < target.width; x++) {
    const sourceIndex = (target.y + y - sourceBounds.y) * sourceBounds.width + target.x + x - sourceBounds.x;
    result[y * target.width + x] = source[sourceIndex];
  }
  return result;
}

function cloneCellPayload(value, key, type, target, extra = {}) {
  const source = value.value;
  const data = source[key];
  if (!data || typeof data.length !== "number") throw new Error(`K1 envelopeに${key} rasterがありません`);
  const Ctor = ArrayBuffer.isView(data) ? data.constructor : Float32Array;
  return createTypedValue(type, {
    bounds: target,
    width: target.width,
    height: target.height,
    data: cropCellArray(data, source.bounds, target, Ctor),
    ...extra
  }, { path: `$k1.${key}` });
}

function envelopeToSnapshot(value) {
  if (!value || value.type !== "scalar-field") throw new Error("K1 canonical envelopeはscalar-fieldである必要があります");
  return value.value;
}

function makeFieldPayload(value, key, type, target, metadata) {
  const payload = envelopeToSnapshot(value);
  const common = {
    bounds: target,
    width: target.width,
    height: target.height,
    field: key,
    fieldKind: key,
    k1NetworkHash: payload.networkHash,
    definitionHash: payload.definitionHash,
    semanticDependencyHash: payload.semanticDependencyHash,
    primaryNaturalFeatureHash: payload.primaryNaturalFeatureHash,
    globalCoordinate: true,
    finite: true,
    ...metadata
  };
  const dataKey = metadata?.dataKey || key;
  delete common.dataKey;
  const source = payload[dataKey];
  if (!source || typeof source.length !== "number") throw new Error(`K1 derived rasterがありません: ${dataKey}`);
  return createTypedValue(type, {
    ...common,
    data: cropCellArray(source, payload.bounds, target, source.constructor)
  }, { path: `$k1.${key}` });
}

function snapshotFromEnvelope(value) {
  const payload = envelopeToSnapshot(value);
  const bounds = normalizeFeatureBounds(payload.bounds, "$k1.snapshot.bounds");
  const features = {
    river: createTypedValue("path-set", {
      bounds,
      items: cropFeatureItems(payload.riverItems, bounds, "river"),
      count: cropFeatureItems(payload.riverItems, bounds, "river").length,
      cropPolicy: "full-item-containment",
      featureKind: "river",
      featureHash: payload.featureHashes.river,
      k1NetworkHash: payload.networkHash,
      definitionHash: payload.definitionHash
    }, { path: "$k1.features.river" }),
    watershed: cloneCellPayload(value, "watershedIds", "categorical-field", bounds, {
      field: "watershed",
      fieldKind: "watershed",
      categories: payload.watershedItems,
      watershedHash: payload.featureHashes.watershed,
      primaryNaturalFeatureHash: payload.primaryNaturalFeatureHash
    }),
    ridge: createTypedValue("feature-set", {
      bounds,
      items: cropFeatureItems(payload.ridgeItems, bounds, "ridge"),
      count: cropFeatureItems(payload.ridgeItems, bounds, "ridge").length,
      cropPolicy: "full-item-containment",
      featureKind: "ridge",
      featureHash: payload.featureHashes.ridge,
      k1NetworkHash: payload.networkHash,
      definitionHash: payload.definitionHash
    }, { path: "$k1.features.ridge" }),
    valley: createTypedValue("feature-set", {
      bounds,
      items: cropFeatureItems(payload.valleyItems, bounds, "valley"),
      count: cropFeatureItems(payload.valleyItems, bounds, "valley").length,
      cropPolicy: "full-item-containment",
      featureKind: "valley",
      featureHash: payload.featureHashes.valley,
      k1NetworkHash: payload.networkHash,
      definitionHash: payload.definitionHash
    }, { path: "$k1.features.valley" }),
    coast: createTypedValue("feature-set", {
      bounds,
      items: cropFeatureItems(payload.coastItems, bounds, "coast"),
      count: cropFeatureItems(payload.coastItems, bounds, "coast").length,
      cropPolicy: "full-item-containment",
      featureKind: "coast",
      featureHash: payload.featureHashes.coast,
      k1NetworkHash: payload.networkHash,
      definitionHash: payload.definitionHash
    }, { path: "$k1.features.coast" })
  };
  const derivedFields = {
    flowDirection: makeFieldPayload(value, "flowDirection", "categorical-field", bounds, {
      dataKey: "flowDirection",
      encoding: "d8-canonical-order-with-254-water-and-255-sink"
    }),
    flowAccumulation: makeFieldPayload(value, "flowAccumulation", "scalar-field", bounds, {
      dataKey: "data",
      unit: "cell-contribution"
    }),
    distanceToRiver: makeFieldPayload(value, "distanceToRiver", "scalar-field", bounds, {
      dataKey: "distanceToRiver",
      unit: "cells",
      sourceFeature: "river"
    }),
    distanceToRidge: makeFieldPayload(value, "distanceToRidge", "scalar-field", bounds, {
      dataKey: "distanceToRidge",
      unit: "cells",
      sourceFeature: "ridge"
    }),
    distanceToValley: makeFieldPayload(value, "distanceToValley", "scalar-field", bounds, {
      dataKey: "distanceToValley",
      unit: "cells",
      sourceFeature: "valley"
    }),
    distanceToCoast: makeFieldPayload(value, "distanceToCoast", "scalar-field", bounds, {
      dataKey: "distanceToCoast",
      unit: "cells",
      sourceFeature: "coast",
      sourceSemantics: payload.coastDistanceSource
    })
  };
  const cellAt = (xValue, yValue) => {
    const x = Number(xValue), y = Number(yValue);
    if (!coordinateInBounds(bounds, x, y)) return undefined;
    const index = cellIndex(bounds, x, y);
    return Object.freeze({
      x,
      y,
      land: Boolean(payload.land[index]),
      elevation: payload.elevation[index],
      flowDirection: payload.flowDirection[index],
      flowAccumulation: payload.data[index],
      watershedId: payload.watershedIds[index],
      ridge: Boolean(payload.ridgeMask[index]),
      valley: Boolean(payload.valleyMask[index]),
      coast: Boolean(payload.coastMask[index]),
      distanceToRiver: payload.distanceToRiver[index],
      distanceToRidge: payload.distanceToRidge[index],
      distanceToValley: payload.distanceToValley[index],
      distanceToCoast: payload.distanceToCoast[index]
    });
  };
  return Object.freeze({
    kind: PRIMARY_NATURAL_FEATURE_SET_KIND,
    version: PRIMARY_NATURAL_FEATURE_VERSION,
    bounds,
    featureKinds: PRIMARY_NATURAL_FEATURE_KINDS,
    derivedFieldKinds: PRIMARY_NATURAL_DERIVED_FIELDS,
    features: Object.freeze(features),
    derivedFields: Object.freeze(derivedFields),
    fields: Object.freeze(derivedFields),
    provenance: payload.provenance,
    definitionHash: payload.definitionHash,
    networkHash: payload.networkHash,
    semanticDependencyHash: payload.semanticDependencyHash,
    primaryNaturalFeatureHash: payload.primaryNaturalFeatureHash,
    featureHashes: payload.featureHashes,
    riverNetwork: payload.riverNetwork,
    work: payload.work,
    memory: payload.memory,
    preflight: payload.preflight,
    cellAt,
    valueAt: cellAt,
    sample: cellAt
  });
}

function distanceFromMask(mask, bounds, cap, work) {
  const cells = bounds.width * bounds.height;
  const distances = new Float32Array(cells);
  distances.fill(cap);
  const queue = new Int32Array(cells);
  let head = 0, tail = 0;
  for (let index = 0; index < cells; index++) {
    if (!mask[index]) continue;
    distances[index] = 0;
    queue[tail++] = index;
  }
  while (head < tail) {
    const current = queue[head++];
    incrementWork(work, "distancePropagation");
    const nextDistance = Math.min(cap, distances[current] + 1);
    for (const [offsetX, offsetY] of D8) {
      const next = nextIndex(bounds, current, offsetX, offsetY);
      incrementWork(work, "neighborComparisons");
      if (next < 0 || distances[next] <= nextDistance) continue;
      distances[next] = nextDistance;
      queue[tail++] = next;
    }
  }
  return distances;
}

function createPrimaryEnvelope(options) {
  const bounds = normalizeFeatureBounds(options.bounds, "$k1.bounds");
  const cells = bounds.width * bounds.height;
  const macro = options.macroLandmass;
  if (!macro) throw new Error("K1にはMacro Landmass inputが必要です");
  const workEstimate = estimatePrimaryNaturalFeatureWorkUpperBound({ ...options, bounds });
  const params = workEstimate.params;
  if (cells > params.maxOutputCells) throw new Error(`K1 maxOutputCellsを超えました: ${cells} > ${params.maxOutputCells}`);
  const resolvedEnvironmentalFields = options.resolvedEnvironmentalFields
    || resolvePrimaryEnvironmentalFields(options.definition?.sources, options.environmentalFields);
  const elevationReader = resolvedEnvironmentalFields.elevation?.reader;
  if (!elevationReader) throw new Error("K1 requires one resolved environmentalField with kind=elevation; Macro Landmass elevationBasis is not a substitute");
  const roughnessReader = resolvedEnvironmentalFields.roughness?.reader || null;
  const usesRoughness = Boolean(roughnessReader);
  const workUpperBound = workEstimate.work;
  if (Number.isFinite(params.maxWork) && workUpperBound.total > params.maxWork) {
    throw new Error(`K1 work preflightがmaxWorkを超えました: ${workUpperBound.total} > ${params.maxWork}`);
  }
  const memoryUpperBound = estimateMemoryUpperBound(cells, params, usesRoughness);
  if (memoryUpperBound.peakBytes > params.maxMemoryBytes) {
    throw new Error(`K1 memory preflightがmaxMemoryBytesを超えました: ${memoryUpperBound.peakBytes} > ${params.maxMemoryBytes}`);
  }

  const land = new Uint8Array(cells);
  const elevation = new Float32Array(cells);
  const roughness = usesRoughness ? new Float32Array(cells) : null;
  const macroCoastDistance = new Float32Array(cells);
  macroCoastDistance.fill(-1);
  const work = {
    elevationReads: 0,
    neighborComparisons: 0,
    depressionFlatProcessing: 0,
    flowAssignments: 0,
    accumulationPropagation: 0,
    sourceEvaluations: 0,
    riverPathSteps: 0,
    watershedAssignments: 0,
    ridgeEvaluations: 0,
    valleyEvaluations: 0,
    distancePropagation: 0,
    sortComparisons: 0,
    hashUnits: 0,
    componentCellsVisited: 0,
    componentNeighborChecks: 0,
    componentSortComparisons: 0
  };

  for (let y = 0; y < bounds.height; y++) for (let x = 0; x < bounds.width; x++) {
    const index = y * bounds.width + x;
    const globalX = bounds.x + x, globalY = bounds.y + y;
    const sample = macroSample(macro, globalX, globalY);
    land[index] = sample.land ? 1 : 0;
    elevation[index] = Math.fround(fieldSample(elevationReader, globalX, globalY));
    if (roughness) roughness[index] = Math.fround(fieldSample(roughnessReader, globalX, globalY));
    if (Number.isFinite(Number(sample.coastDistance))) macroCoastDistance[index] = Math.max(0, Number(sample.coastDistance));
    incrementWork(work, "elevationReads");
  }

  const filledElevation = new Float32Array(cells);
  filledElevation.set(elevation);
  const priorityVisited = new Uint8Array(cells);
  const heap = new DeterministicMinHeap(cells);
  for (let index = 0; index < cells; index++) {
    if (!land[index] || boundaryCell(bounds, index)) {
      priorityVisited[index] = 1;
      heap.push(index, filledElevation[index]);
    }
  }
  while (heap.size) {
    const currentRecord = heap.pop();
    const current = currentRecord.index;
    incrementWork(work, "depressionFlatProcessing");
    const currentX = current % bounds.width;
    const currentY = Math.floor(current / bounds.width);
    for (const [offsetX, offsetY] of D8) {
      const nextX = currentX + offsetX, nextY = currentY + offsetY;
      incrementWork(work, "neighborComparisons");
      if (nextX < 0 || nextY < 0 || nextX >= bounds.width || nextY >= bounds.height) continue;
      const next = nextY * bounds.width + nextX;
      if (priorityVisited[next] || !land[next]) continue;
      priorityVisited[next] = 1;
      filledElevation[next] = Math.max(elevation[next], currentRecord.key);
      heap.push(next, filledElevation[next]);
    }
  }

  const rank = new Uint32Array(cells);
  const rankSeed = combineSeed(options.worldSeed ?? 0, "worldgen45-k1-flow-tie");
  for (let index = 0; index < cells; index++) {
    const position = cellCoordinates(bounds, index);
    rank[index] = hashText32(`${position.x},${position.y}`, rankSeed);
    incrementWork(work, "hashUnits", 4);
  }
  const flowDirection = new Uint8Array(cells);
  const flowNext = new Int32Array(cells);
  flowNext.fill(-1);
  for (let index = 0; index < cells; index++) {
    if (!land[index]) {
      flowDirection[index] = FLOW_WATER;
      continue;
    }
    const currentElevation = filledElevation[index];
    let waterCandidate = null;
    let landCandidate = null;
    for (let direction = 0; direction < D8.length; direction++) {
      const [offsetX, offsetY] = D8[direction];
      const next = nextIndex(bounds, index, offsetX, offsetY);
      incrementWork(work, "neighborComparisons");
      if (next < 0) continue;
      if (!land[next]) {
        if (!waterCandidate) waterCandidate = { next, direction };
        continue;
      }
      const lower = filledElevation[next] < currentElevation
        || (filledElevation[next] === currentElevation && (rank[next] < rank[index]
          || (rank[next] === rank[index] && next < index)));
      if (!lower) continue;
      const candidate = { next, direction, elevation: filledElevation[next], rank: rank[next] };
      if (!landCandidate
        || candidate.elevation < landCandidate.elevation
        || (candidate.elevation === landCandidate.elevation && (candidate.rank < landCandidate.rank
          || (candidate.rank === landCandidate.rank && (candidate.next < landCandidate.next
            || (candidate.next === landCandidate.next && candidate.direction < landCandidate.direction)))))) {
        landCandidate = candidate;
      }
    }
    const selected = waterCandidate || landCandidate;
    if (!selected) {
      flowDirection[index] = FLOW_SINK;
      flowNext[index] = -1;
    } else {
      flowDirection[index] = selected.direction;
      flowNext[index] = selected.next;
    }
    incrementWork(work, "flowAssignments");
  }

  const indegree = new Uint32Array(cells);
  let landCount = 0;
  for (let index = 0; index < cells; index++) {
    if (!land[index]) continue;
    landCount += 1;
    const next = flowNext[index];
    if (next >= 0 && land[next]) indegree[next] += 1;
  }
  const topologicalOrder = new Int32Array(landCount);
  let orderCount = 0;
  heap.clear();
  for (let index = 0; index < cells; index++) if (land[index] && indegree[index] === 0) heap.push(index, index);
  while (heap.size) {
    const current = heap.pop().index;
    topologicalOrder[orderCount++] = current;
    const next = flowNext[current];
    incrementWork(work, "accumulationPropagation");
    if (next >= 0 && land[next]) {
      indegree[next] -= 1;
      if (indegree[next] === 0) heap.push(next, next);
    }
  }
  if (orderCount !== landCount) throw new Error("K1 flow graph cycleが検出されました");

  const accumulationWorking = new Float64Array(cells);
  for (let index = 0; index < cells; index++) if (land[index]) accumulationWorking[index] = 1;
  for (let orderIndex = 0; orderIndex < topologicalOrder.length; orderIndex++) {
    const current = topologicalOrder[orderIndex];
    const next = flowNext[current];
    if (next >= 0 && land[next]) accumulationWorking[next] += accumulationWorking[current];
  }
  const flowAccumulation = new Float32Array(cells);
  for (let index = 0; index < cells; index++) flowAccumulation[index] = Math.fround(accumulationWorking[index]);

  const outletIndex = new Int32Array(cells);
  outletIndex.fill(-1);
  for (let orderIndex = topologicalOrder.length - 1; orderIndex >= 0; orderIndex--) {
    const current = topologicalOrder[orderIndex];
    const next = flowNext[current];
    outletIndex[current] = next < 0 || !land[next] ? (next < 0 ? current : next) : outletIndex[next];
  }
  const outletMarker = new Uint8Array(cells);
  const outletCollection = new Uint32Array(cells);
  let outletCount = 0;
  for (let index = 0; index < cells; index++) {
    const outlet = outletIndex[index];
    if (outlet < 0 || outletMarker[outlet]) continue;
    outletMarker[outlet] = 1;
    outletCollection[outletCount++] = outlet;
  }
  const outletDescriptor = index => {
    const value = cellCoordinates(bounds, index);
    return {
      outletKind: land[index] ? "sink" : "coast",
      x: value.x,
      y: value.y,
      id: hashValue("k1-watershed-outlet", {
        worldIdentityHash: options.worldIdentityHash || "world",
        outletKind: land[index] ? "sink" : "coast",
        x: value.x,
        y: value.y
      }, work)
    };
  };
  const basinRows = [];
  for (let position = 0; position < outletCount; position++) {
    const index = outletCollection[position];
    basinRows.push({ index, ...outletDescriptor(index) });
  }
  sortWithWork(basinRows, (left, right) => left.id.localeCompare(right.id), work);
  const basinNumber = new Map(basinRows.map((row, index) => [row.index, index + 1]));
  const watershedIds = new Uint32Array(cells);
  const basinBounds = basinRows.map(() => ({ minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity, cellCount: 0 }));
  for (let index = 0; index < cells; index++) {
    if (!land[index]) continue;
    const basin = basinNumber.get(outletIndex[index]);
    watershedIds[index] = basin;
    const row = basinBounds[basin - 1];
    const value = cellCoordinates(bounds, index);
    row.minX = Math.min(row.minX, value.x);
    row.minY = Math.min(row.minY, value.y);
    row.maxX = Math.max(row.maxX, value.x);
    row.maxY = Math.max(row.maxY, value.y);
    row.cellCount += 1;
    incrementWork(work, "watershedAssignments");
  }
  const watershedItems = basinRows.map((row, index) => Object.freeze({
    id: `watershed-${row.id.slice(-8)}`,
    kind: "watershed",
    outletKind: row.outletKind,
    outlet: point(row.x, row.y),
    bounds: basinBounds[index].cellCount ? {
      x: basinBounds[index].minX,
      y: basinBounds[index].minY,
      width: basinBounds[index].maxX - basinBounds[index].minX + 1,
      height: basinBounds[index].maxY - basinBounds[index].minY + 1
    } : { x: row.x, y: row.y, width: 1, height: 1 },
    cellCount: basinBounds[index].cellCount,
    outletIdentity: row.id
  }));

  const sourceCandidates = [];
  for (let index = 0; index < cells; index++) {
    if (!land[index] || flowAccumulation[index] < params.riverSourceThreshold) continue;
    let upstreamAboveThreshold = false;
    const x = index % bounds.width, y = Math.floor(index / bounds.width);
    for (const [offsetX, offsetY] of D8) {
      const nextX = x + offsetX, nextY = y + offsetY;
      incrementWork(work, "sourceEvaluations");
      if (nextX < 0 || nextY < 0 || nextX >= bounds.width || nextY >= bounds.height) continue;
      const upstream = nextY * bounds.width + nextX;
      if (land[upstream] && flowNext[upstream] === index && flowAccumulation[upstream] >= params.riverSourceThreshold) {
        upstreamAboveThreshold = true;
        break;
      }
    }
    if (!upstreamAboveThreshold) sourceCandidates.push(index);
  }
  if (!sourceCandidates.length) {
    let best = -1;
    for (let index = 0; index < cells; index++) {
      if (!land[index]) continue;
      if (best < 0 || flowAccumulation[index] > flowAccumulation[best]
        || (flowAccumulation[index] === flowAccumulation[best] && elevation[index] > elevation[best])
        || (flowAccumulation[index] === flowAccumulation[best] && elevation[index] === elevation[best] && index < best)) best = index;
    }
    if (best >= 0) sourceCandidates.push(best);
  }
  sortWithWork(sourceCandidates, (left, right) => flowAccumulation[right] - flowAccumulation[left]
    || elevation[right] - elevation[left] || left - right, work);
  const riverNetworkMask = new Uint8Array(cells);
  const riverItems = [];
  const usedSources = new Set();
  for (const source of sourceCandidates.slice(0, params.maxRiverSources)) {
    if (usedSources.has(source)) continue;
    const indices = [];
    const seen = new Set();
    let current = source;
    let termination = "sink";
    let mergeIndex = -1;
    let mouthIndex = source;
    while (current >= 0 && indices.length < params.maxPathLength && !seen.has(current)) {
      seen.add(current);
      indices.push(current);
      mouthIndex = current;
      incrementWork(work, "riverPathSteps");
      const next = flowNext[current];
      if (next < 0) { termination = "sink"; break; }
      if (!land[next]) { termination = "coast"; mouthIndex = next; break; }
      if (riverNetworkMask[next]) { termination = "merge"; mergeIndex = next; indices.push(next); break; }
      current = next;
    }
    if (!indices.length || (indices.length < params.minRiverLength && riverItems.length > 0)) continue;
    for (const index of indices) if (land[index]) riverNetworkMask[index] = 1;
    usedSources.add(source);
    const sourcePoint = cellCoordinates(bounds, source);
    const mouthPoint = cellCoordinates(bounds, mouthIndex);
    const points = indices.filter(index => land[index]).map(index => cellCoordinates(bounds, index));
    const identity = {
      worldIdentityHash: options.worldIdentityHash || "world",
      definitionHash: options.definitionHash,
      source: [sourcePoint.x, sourcePoint.y],
      termination,
      mergeIndex: mergeIndex < 0 ? null : mergeIndex
    };
    riverItems.push(Object.freeze({
      id: hashGeometryIdentity("river", identity, points, work),
      kind: "river",
      points,
      source: sourcePoint,
      mouth: mouthPoint,
      termination,
      ...(mergeIndex >= 0 ? { mergeNode: cellCoordinates(bounds, mergeIndex) } : {}),
      sourceElevation: elevation[source],
      mouthElevation: elevation[mouthIndex] ?? elevation[indices.at(-1)],
      sourceAccumulation: flowAccumulation[source],
      cellCount: points.length
    }));
  }
  sortWithWork(riverItems, (left, right) => left.id.localeCompare(right.id), work);

  const ridgeMask = new Uint8Array(cells);
  const valleyMask = new Uint8Array(cells);
  const ridgeScore = new Float32Array(cells);
  const valleyScore = new Float32Array(cells);
  const ridgeLocalMean = new Float32Array(cells);
  for (let index = 0; index < cells; index++) {
    if (!land[index]) continue;
    const x = index % bounds.width, y = Math.floor(index / bounds.width);
    let sum = 0, count = 0, east = elevation[index], west = elevation[index], north = elevation[index], south = elevation[index];
    for (const [offsetX, offsetY] of D8) {
      const next = nextIndex(bounds, index, offsetX, offsetY);
      incrementWork(work, "neighborComparisons");
      if (next < 0 || !land[next]) continue;
      const value = elevation[next];
      sum += value;
      count += 1;
      if (offsetX === 1 && offsetY === 0) east = value;
      if (offsetX === -1 && offsetY === 0) west = value;
      if (offsetX === 0 && offsetY === -1) north = value;
      if (offsetX === 0 && offsetY === 1) south = value;
    }
    const mean = count ? sum / count : elevation[index];
    const roughnessValue = roughness ? roughness[index] : Math.min(1, Math.abs(east - west) + Math.abs(north - south));
    const score = elevation[index] * 0.9 + roughnessValue * 0.1;
    const gradientX = east - west, gradientY = south - north;
    const perpendicularHigh = Math.abs(gradientX) >= Math.abs(gradientY) ? Math.max(north, south) : Math.max(east, west);
    const prominence = score - (perpendicularHigh * 0.9 + roughnessValue * 0.1);
    const concavity = mean - score;
    ridgeScore[index] = Math.fround(score);
    valleyScore[index] = Math.fround(concavity);
    ridgeLocalMean[index] = Math.fround(mean);
    ridgeMask[index] = score >= params.ridgeThreshold && (prominence >= -0.025 || score >= mean + 0.04) ? 1 : 0;
    valleyMask[index] = concavity >= params.valleyConcavityThreshold
      || (flowAccumulation[index] >= params.riverSourceThreshold && score < 0.58 && score < mean) ? 1 : 0;
    incrementWork(work, "ridgeEvaluations");
    incrementWork(work, "valleyEvaluations");
  }
  for (let index = 0; index < cells; index++) {
    if (!ridgeMask[index] || !valleyMask[index]) continue;
    if (ridgeScore[index] >= ridgeLocalMean[index]) valleyMask[index] = 0;
    else ridgeMask[index] = 0;
  }
  const ridgeItems = componentFeatures(ridgeMask, ridgeScore, bounds, "ridge", params.maxFeatures, options.definitionHash, work);
  const valleyItems = componentFeatures(valleyMask, valleyScore, bounds, "valley", params.maxFeatures, options.definitionHash, work);

  const coastMask = new Uint8Array(cells);
  const coastSourceMask = new Uint8Array(cells);
  const coastItems = [];
  for (let index = 0; index < cells; index++) {
    if (!land[index]) continue;
    const x = bounds.x + (index % bounds.width), y = bounds.y + Math.floor(index / bounds.width);
    for (let direction = 0; direction < CARDINAL.length; direction++) {
      const [offsetX, offsetY] = CARDINAL[direction];
      const neighborX = x + offsetX, neighborY = y + offsetY;
      const water = !coordinateInBounds(bounds, neighborX, neighborY)
        ? !safeMacroLand(macro, neighborX, neighborY, false)
        : !land[cellIndex(bounds, neighborX, neighborY)];
      incrementWork(work, "neighborComparisons");
      if (!water) continue;
      coastMask[index] = 1;
      coastSourceMask[index] = 1;
      const first = direction === 0 ? point(x, y) : direction === 1 ? point(x + 1, y) : direction === 2 ? point(x, y + 1) : point(x, y);
      const second = direction === 0 ? point(x + 1, y) : direction === 1 ? point(x + 1, y + 1) : direction === 2 ? point(x + 1, y + 1) : point(x, y + 1);
      coastItems.push(Object.freeze({
        id: `coast-${x},${y}-${direction}`,
        kind: "coast",
        points: [first, second],
        landCell: point(x, y),
        direction
      }));
    }
  }
  for (let index = 0; index < cells; index++) if (!land[index]) {
    const x = bounds.x + (index % bounds.width), y = bounds.y + Math.floor(index / bounds.width);
    for (const [offsetX, offsetY] of CARDINAL) {
      const neighborX = x + offsetX, neighborY = y + offsetY;
      if (!coordinateInBounds(bounds, neighborX, neighborY)) continue;
      if (land[cellIndex(bounds, neighborX, neighborY)]) { coastSourceMask[index] = 1; break; }
    }
  }
  sortWithWork(coastItems, (left, right) => left.id.localeCompare(right.id), work);
  const cappedCoastItems = Object.freeze(coastItems.slice(0, params.maxFeatures));

  const distanceToRiver = distanceFromMask(riverNetworkMask, bounds, params.distanceCap, work);
  const distanceToRidge = distanceFromMask(ridgeMask, bounds, params.distanceCap, work);
  const distanceToValley = distanceFromMask(valleyMask, bounds, params.distanceCap, work);
  let distanceToCoast;
  const usableMacroCoast = macroCoastDistance.some(value => value >= 0);
  if (usableMacroCoast) {
    distanceToCoast = macroCoastDistance;
    for (let index = 0; index < cells; index++) if (distanceToCoast[index] < 0) distanceToCoast[index] = params.distanceCap;
  } else {
    distanceToCoast = distanceFromMask(coastSourceMask, bounds, params.distanceCap, work);
  }

  const sourceEnvironmentalFieldHashes = Object.freeze(Object.fromEntries(resolvedEnvironmentalFields.entries.map(entry => [entry.kind, Object.freeze({
    definitionHash: fieldIdentity(entry.reader, "definitionHash", options.environmentalFields, entry.resource)
      || fieldIdentity(entry.reader, "fieldDefinitionHash", options.environmentalFields, entry.resource)
      || null,
    fieldDefinitionHash: fieldIdentity(entry.reader, "fieldDefinitionHash", options.environmentalFields, entry.resource)
      || fieldIdentity(entry.reader, "definitionHash", options.environmentalFields, entry.resource)
      || null,
    environmentalFieldHash: fieldIdentity(entry.reader, "environmentalFieldHash", options.environmentalFields, entry.resource) || null
  })])));
  const sourceEnvironmentalFieldProvenance = Object.freeze(Object.fromEntries(resolvedEnvironmentalFields.entries.map(entry => [entry.kind, Object.freeze({
    resourceId: entry.resourceId,
    kind: entry.kind,
    fieldDefinitionHash: fieldIdentity(entry.reader, "fieldDefinitionHash", options.environmentalFields, entry.resource)
      || fieldIdentity(entry.reader, "definitionHash", options.environmentalFields, entry.resource)
      || null,
    definitionHash: fieldIdentity(entry.reader, "definitionHash", options.environmentalFields, entry.resource) || null,
    environmentalFieldHash: fieldIdentity(entry.reader, "environmentalFieldHash", options.environmentalFields, entry.resource) || null
  })])));
  const featureHashes = Object.freeze({
    river: hashValue("k1-river", riverItems, work),
    watershed: hashValue("k1-watershed", watershedItems, work),
    ridge: hashValue("k1-ridge", ridgeItems, work),
    valley: hashValue("k1-valley", valleyItems, work),
    coast: hashValue("k1-coast", cappedCoastItems, work)
  });
  // Keep the historical item id contract, while making the canonical
  // collection identity explicit for producer-owned partial projections.
  // The collection hash remains the existing K1 feature hash; adding these
  // fields does not change the hash inputs above or the generated geometry.
  const canonicalFeatureItems = (items, kind) => Object.freeze(items.map(item => Object.freeze({
    ...item,
    canonicalFeatureId: String(item.canonicalFeatureId ?? item.id),
    canonicalFeatureHash: item.canonicalFeatureHash || featureHashes[kind],
    partial: false,
    sourceBounds: bounds
  })));
  const canonicalRiverItems = canonicalFeatureItems(riverItems, "river");
  const canonicalWatershedItems = canonicalFeatureItems(watershedItems, "watershed");
  const canonicalRidgeItems = canonicalFeatureItems(ridgeItems, "ridge");
  const canonicalValleyItems = canonicalFeatureItems(valleyItems, "valley");
  const canonicalCoastItems = canonicalFeatureItems(cappedCoastItems, "coast");
  const networkHash = hashValue("k1-network", {
    version: PRIMARY_NATURAL_FEATURE_VERSION,
    definitionHash: options.definitionHash,
    worldIdentityHash: options.worldIdentityHash,
    bounds,
    sourceMacroLandmassHash: options.sourceMacroLandmassHash,
    sourceEnvironmentalFieldHashes,
    flowDirection,
    flowNext,
    watershedIds,
    featureHashes
  }, work);
  const derivedFieldHashes = Object.freeze(Object.fromEntries(PRIMARY_NATURAL_DERIVED_FIELDS.map(name => [name,
    hashValue("k1-derived-field", {
      name,
      definitionHash: options.definitionHash,
      networkHash,
      bounds,
      sourceFeature: name.startsWith("distanceTo") ? name.slice("distanceTo".length).toLowerCase() : name,
      sourceSemantics: name === "distanceToCoast" && usableMacroCoast ? "macro-landmass.coastDistance-reused" : "k1-raster"
    }, work)
  ])));
  const primaryNaturalFeatureHash = hashValue("k1-primary-natural-feature", {
    version: PRIMARY_NATURAL_FEATURE_VERSION,
    worldIdentity: {
      worldSeed: Number(options.worldSeed ?? 0) >>> 0,
      worldIdentityHash: options.worldIdentityHash,
      sourceMacroLandmassHash: options.sourceMacroLandmassHash,
      sourceEnvironmentalFieldHashes,
      regionIdentityHash: options.regionIdentityHash
    },
    definitionHash: options.definitionHash,
    bounds,
    params,
    networkHash,
    featureHashes,
    derivedFieldHashes,
    flowAccumulation,
    elevationFingerprint: elevation
  }, work);

  const observedWork = Object.freeze({ ...work, total: Object.values(work).reduce((sum, value) => sum + value, 0) });
  if (observedWork.total > workUpperBound.total) throw new Error(`K1 observed workがupper boundを超えました: ${observedWork.total} > ${workUpperBound.total}`);
  if (Number.isFinite(params.maxWork) && observedWork.total > params.maxWork) throw new Error(`K1 observed workがmaxWorkを超えました: ${observedWork.total} > ${params.maxWork}`);

  const workingMemory = workingMemoryBreakdown(cells, usesRoughness);
  const workingTypedArraysBytes = phaseBytes(workingMemory);
  const outputTypedArrayBytes = outputCellBytes(cells, usesRoughness);
  const allFeatureItems = [canonicalRiverItems, canonicalWatershedItems, canonicalRidgeItems, canonicalValleyItems, canonicalCoastItems];
  const geometryObjectBytes = riverItems.length * 256 + watershedItems.length * 256
    + ridgeItems.length * 256 + valleyItems.length * 256 + cappedCoastItems.length * 192;
  const geometryPointCount = allFeatureItems.reduce((sum, items) => sum + items.reduce((inner, item) => (
    inner + (item.points?.length || 0) + (item.outlet ? 1 : 0)
  ), 0), 0);
  const geometryPointObjectBytes = geometryPointCount * 64;
  const transientJsAllocationBytes = sourceCandidates.length * 8
    + basinRows.length * 256
    + basinBounds.length * 96
    + coastItems.length * (256 + 128)
    + cells * 128
    + params.maxRiverSources * 128
    + params.maxPathLength * 80;
  const outputMetadataBytes = 4096 + allFeatureItems.reduce((sum, items) => sum + items.length, 0) * 64;
  const actualCommon = {
    workingTypedArraysBytes,
    outputTypedArrayBytes,
    geometryObjectBytes,
    geometryPointObjectBytes,
    geometrySerializedBytes: 0,
    transientJsAllocationBytes,
    outputMetadataBytes,
    hashScratchBytes: 256
  };
  const actualMemoryPhases = Object.freeze({
    generation: Object.freeze({
      memoryEstimateBytes: phaseBytes({ ...actualCommon, canonicalEnvelopeSnapshotBytes: outputTypedArrayBytes }),
      memoryBreakdown: Object.freeze({ ...actualCommon, canonicalEnvelopeSnapshotBytes: outputTypedArrayBytes })
    }),
    fullMaterializeClone: Object.freeze({
      memoryEstimateBytes: phaseBytes({ ...actualCommon, canonicalEnvelopeSnapshotBytes: outputTypedArrayBytes, canonicalEnvelopeCloneBytes: outputTypedArrayBytes }),
      memoryBreakdown: Object.freeze({ ...actualCommon, canonicalEnvelopeSnapshotBytes: outputTypedArrayBytes, canonicalEnvelopeCloneBytes: outputTypedArrayBytes })
    }),
    partialMaterializeCrop: Object.freeze({
      memoryEstimateBytes: phaseBytes({
        ...actualCommon,
        canonicalEnvelopeSnapshotBytes: outputTypedArrayBytes,
        canonicalEnvelopeCloneBytes: outputTypedArrayBytes,
        cropTargetArraysBytes: outputTypedArrayBytes,
        cropResultSnapshotBytes: outputTypedArrayBytes
      }),
      memoryBreakdown: Object.freeze({
        ...actualCommon,
        canonicalEnvelopeSnapshotBytes: outputTypedArrayBytes,
        canonicalEnvelopeCloneBytes: outputTypedArrayBytes,
        cropTargetArraysBytes: outputTypedArrayBytes,
        cropResultSnapshotBytes: outputTypedArrayBytes
      })
    })
  });
  const actualPeakPhase = Object.entries(actualMemoryPhases).reduce((best, [name, phase]) => phase.memoryEstimateBytes > best.memoryEstimateBytes
    ? { name, ...phase } : best, { name: "", memoryEstimateBytes: -1, memoryBreakdown: {} });
  const actualMemoryBreakdown = actualPeakPhase.memoryBreakdown;
  const memoryEstimateBytes = actualPeakPhase.memoryEstimateBytes;
  if (memoryEstimateBytes > memoryUpperBound.peakBytes) {
    throw new Error(`K1 post-run memory estimateがpreflight upper boundを超えました: ${memoryEstimateBytes} > ${memoryUpperBound.peakBytes}`);
  }
  if (memoryEstimateBytes > params.maxMemoryBytes) throw new Error(`K1 actual memory estimateがmaxMemoryBytesを超えました: ${memoryEstimateBytes} > ${params.maxMemoryBytes}`);

  const provenance = Object.freeze({
    version: PRIMARY_NATURAL_FEATURE_VERSION,
    worldSeed: Number(options.worldSeed ?? 0) >>> 0,
    worldIdentityHash: options.worldIdentityHash,
    regionIdentity: options.regionIdentity || options.regionId || "worldgen45-region",
    regionIdentityHash: options.regionIdentityHash,
    canonicalBounds: bounds,
    sourceMacroLandmassHash: options.sourceMacroLandmassHash,
    sourceEnvironmentalFieldHashes,
    sourceEnvironmentalFieldProvenance,
    semanticDependencyHash: options.semanticDependencyHash,
    definitionHash: options.definitionHash,
    usedInputs: Object.freeze(["Macro Landmass", "Environmental Fields", "Region"]),
    forbiddenInputs: Object.freeze(["Biome", "Settlement Intent", "K2", "road", "route", "infrastructure"])
  });
  return createTypedValue("scalar-field", {
    bounds,
    width: bounds.width,
    height: bounds.height,
    data: flowAccumulation,
    cellMetadataKeys: Object.freeze([
      "land", "elevation", ...(roughness ? ["roughness"] : []), "flowDirection", "flowNext", "watershedIds",
      "ridgeMask", "valleyMask", "coastMask", "distanceToRiver", "distanceToRidge", "distanceToValley", "distanceToCoast"
    ]),
    field: "k1-envelope",
    fieldKind: "primary-natural-feature-envelope",
    land,
    elevation,
    ...(roughness ? { roughness } : {}),
    flowDirection,
    flowNext,
    watershedIds,
    ridgeMask,
    valleyMask,
    coastMask,
    distanceToRiver,
    distanceToRidge,
    distanceToValley,
    distanceToCoast,
    riverItems: canonicalRiverItems,
    watershedItems: canonicalWatershedItems,
    ridgeItems: canonicalRidgeItems,
    valleyItems: canonicalValleyItems,
    coastItems: canonicalCoastItems,
    riverNetwork: Object.freeze({
      pathCount: canonicalRiverItems.length,
      nodeCount: riverNetworkMask.reduce((sum, value) => sum + value, 0),
      paths: canonicalRiverItems,
      topologyHash: networkHash,
      sourceBounds: bounds,
      partial: false
    }),
    featureHashes,
    derivedFieldHashes,
    provenance,
    definitionHash: options.definitionHash,
    networkHash,
    semanticDependencyHash: options.semanticDependencyHash,
    primaryNaturalFeatureHash,
    coastDistanceSource: usableMacroCoast ? "macro-landmass.coastDistance-reused" : "k1-boundary-bfs",
    work: Object.freeze({
      observed: observedWork,
      upperBound: workUpperBound,
      accountingContract: "host-defined deterministic primitive work units including sort, streaming hash, and component extraction; no wall-clock or visit-order budget"
    }),
    memory: Object.freeze({
      memoryEstimateBytes,
      memoryBreakdown: actualMemoryBreakdown,
      peakMemoryEstimateBytes: memoryEstimateBytes,
      peakMemoryBreakdown: actualMemoryBreakdown,
      peakPhase: actualPeakPhase.name,
      phases: actualMemoryPhases,
      memoryUpperBoundBytes: memoryUpperBound.peakBytes,
      memoryUpperBoundBreakdown: memoryUpperBound,
      memoryAggregation: "peak-live-set; max(generation, fullMaterializeClone, partialMaterializeCrop)",
      allocationStrategy: "typed-array raster core plus bounded feature geometry; streaming hash with no per-cell JS object allocation or full raster JS Array clone",
      accountingContract: "typed-array byteLength plus bounded geometry/object ownership and phase-specific snapshot ownership"
    }),
    preflight: Object.freeze({
      maxOutputCells: params.maxOutputCells,
      maxMemoryBytes: params.maxMemoryBytes,
      maxWork: Number.isFinite(params.maxWork) ? params.maxWork : null,
      maxFeatureCount: params.maxFeatures,
      maxRiverSources: params.maxRiverSources,
      maxPathLength: params.maxPathLength,
      cells,
      workUpperBound: workUpperBound.total,
      memoryUpperBoundBytes: memoryUpperBound.peakBytes,
      legacyMemoryUpperBoundBytes: estimateLegacyMemoryUpperBound(cells, params, usesRoughness),
      memoryPeakPhase: memoryUpperBound.peakPhase
    })
  }, { path: "$k1.envelope" });
}

function sourceTypeSet(definition) {
  return new Set((definition?.sources || []).map(source => String(source?.type || "")));
}

export function assertPrimaryNaturalDependencyContract(definition, { requireSources = false } = {}) {
  if (!isPlainObject(definition)) throw new Error("K1 definitionにはobjectが必要です");
  if (definition.stage !== undefined && definition.stage !== "primary") throw new Error("K1はprimary macroFeatureNetworkだけを受け付けます");
  if (!FEATURE_KINDS.has(String(definition.kind || ""))) throw new Error(`K1 feature kindが不正です: ${String(definition.kind)}`);
  const hasSources = Object.prototype.hasOwnProperty.call(definition, "sources");
  if (requireSources && !hasSources) throw new Error("K1 definitionにはformal dependency sourcesが必要です");
  if (!hasSources) return;
  if (!Array.isArray(definition.sources) || !definition.sources.length) throw new Error("K1 definitionにはdependency sourceが1件以上必要です");
  const types = sourceTypeSet(definition);
  for (const type of types) if (!PRIMARY_NATURAL_ALLOWED_SOURCE_TYPES.includes(type)) {
    throw new Error(`K1 forbidden source typeです: ${type}`);
  }
  if (!types.has(PRIMARY_NATURAL_DEPENDENCY_CONTRACT.requiredSources[0].type)) {
    throw new Error("K1 definitionにはmacroLandmass sourceが必要です");
  }
  if (!definition.sources.some(source => source?.type === "environmentalField")) {
    throw new Error("K1 definitionには少なくとも1件のenvironmentalField sourceが必要です。semantic kindはresolve時に検証します");
  }
}

function assertPrimaryNaturalInputs(macroLandmass, environmentalFields, resolvedEnvironmentalFields) {
  if (!macroLandmass) throw new Error("K1にはMacro Landmass inputが必要です");
  if (!environmentalFields) throw new Error("K1 formal elevation fieldが必要です。environmentalFieldsがありません");
  if (!resolvedEnvironmentalFields?.elevation) throw new Error("K1 requires one resolved environmentalField with kind=elevation; Macro Landmass elevationBasis is not a substitute");
}

export class PrimaryNaturalFeatureSet {
  constructor(options = {}) {
    const definition = options.definition || options;
    if (typeof definition.algorithm === "function" || typeof definition.generate === "function" || typeof definition.callback === "function") {
      throw new Error("K1 algorithmはdata-only declarationだけを受け付けます");
    }
    assertPrimaryNaturalDependencyContract(definition);
    assertK1ConstraintObject(definition.params, "$k1.definition.params");
    assertK1ConstraintObject(definition.constraints, "$k1.definition.constraints");
    assertK1ConstraintObject(options.params, "$k1.options.params");
    assertK1ConstraintObject(options.constraints, "$k1.options.constraints");
    this.featureKind = String(options.featureKind || definition.kind || "river");
    if (!FEATURE_KINDS.has(this.featureKind)) throw new Error(`K1 feature kindが不正です: ${this.featureKind}`);
    const hasMacroOverride = Object.prototype.hasOwnProperty.call(options, "macroLandmass");
    this.macroLandmass = hasMacroOverride ? options.macroLandmass : definition.macroLandmass || definition.landmass;
    const hasEnvironmentalOverride = Object.prototype.hasOwnProperty.call(options, "environmentalFields");
    this.environmentalFields = hasEnvironmentalOverride
      ? options.environmentalFields
      : definition.environmentalFields || definition.fields || null;
    this.resolvedEnvironmentalFields = resolvePrimaryEnvironmentalFields(definition.sources, this.environmentalFields);
    assertPrimaryNaturalInputs(this.macroLandmass, this.environmentalFields, this.resolvedEnvironmentalFields);
    this.bounds = normalizeFeatureBounds(options.bounds || definition.bounds || this.macroLandmass.bounds, "$k1.bounds");
    if (this.macroLandmass.bounds && !boundsContains(this.macroLandmass.bounds, this.bounds)) {
      throw new Error("K1 boundsはMacro Landmass canonical bounds内である必要があります");
    }
    this.worldSeed = Number(options.worldSeed ?? definition.worldSeed ?? 0) >>> 0;
    this.regionIdentity = String(options.regionIdentity || options.regionId || definition.regionIdentity || "worldgen45-region");
    this.regionIdentityHash = String(options.regionIdentityHash || definition.regionIdentityHash || hashValue("k1-region", { id: this.regionIdentity, bounds: this.bounds }));
    this.sourceMacroLandmassHash = String(options.sourceMacroLandmassHash
      || definition.sourceMacroLandmassHash
      || sourceDefinitionHash(this.macroLandmass, { id: this.macroLandmass.id, kind: this.macroLandmass.kind, bounds: this.macroLandmass.bounds }));
    this.sourceEnvironmentalFieldHashes = options.sourceEnvironmentalFieldHashes || definition.sourceEnvironmentalFieldHashes || null;
    this.definition = Object.freeze({
      id: String(options.id || definition.id || `k1-${this.featureKind}`),
      kind: this.featureKind,
      stage: "primary",
      ...(definition.algorithm ? { algorithm: definition.algorithm } : {}),
      ...(definition.sources ? { sources: snapshotValue(definition.sources) } : {})
    });
    this.worldIdentityHash = String(options.worldIdentityHash || definition.worldIdentityHash || hashValue("k1-world", {
      worldSeed: this.worldSeed,
      macroLandmassHash: this.sourceMacroLandmassHash,
      regionIdentityHash: this.regionIdentityHash
    }));
    this.constraints = Object.freeze({ ...(definition.constraints || {}), ...(options.constraints || {}) });
    this.params = Object.freeze({ ...(definition.params || {}), ...(options.params || {}) });
    this.effectiveParams = normalizeK1Params({
      ...options,
      bounds: this.bounds,
      params: this.params,
      constraints: this.constraints
    }, this.bounds.width * this.bounds.height);
    this.definitionHash = String(options.definitionHash || definition.definitionHash || hashValue("k1-definition", {
      version: PRIMARY_NATURAL_FEATURE_VERSION,
      id: this.definition.id,
      kind: this.featureKind,
      bounds: this.bounds,
      canonicalBoundsSemantics: "global-coordinate-finite-single-window",
      algorithm: definition.algorithm || "host-owned-primary-natural-features",
      params: this.effectiveParams
    }));
    this.semanticDependencyInputs = semanticDependencyIdentity({
      definitionHash: this.definitionHash,
      worldSeed: this.worldSeed,
      worldIdentityHash: this.worldIdentityHash,
      regionIdentityHash: this.regionIdentityHash,
      macroLandmass: this.macroLandmass,
      sourceMacroLandmassHash: this.sourceMacroLandmassHash,
      resolvedEnvironmentalFields: this.resolvedEnvironmentalFields,
      environmentalFields: this.environmentalFields,
      effectiveParams: this.effectiveParams
    });
    this.semanticDependencyHash = String(options.semanticDependencyHash || definition.semanticDependencyHash || hashValue("k1-semantic-dependency", this.semanticDependencyInputs));
    this.maxMemoryBytes = options.maxMemoryBytes;
    this.maxOutputCells = options.maxOutputCells;
    this.workCeiling = options.workCeiling;
    this._canonicalEnvelope = null;
  }

  _generateEnvelope() {
    if (!this._canonicalEnvelope) {
      this._canonicalEnvelope = createPrimaryEnvelope({
        bounds: this.bounds,
        macroLandmass: this.macroLandmass,
        environmentalFields: this.environmentalFields,
        worldSeed: this.worldSeed,
        worldIdentityHash: this.worldIdentityHash,
        regionIdentity: this.regionIdentity,
        regionIdentityHash: this.regionIdentityHash,
        definitionHash: this.definitionHash,
        semanticDependencyHash: this.semanticDependencyHash,
        sourceMacroLandmassHash: this.sourceMacroLandmassHash,
        sourceEnvironmentalFieldHashes: this.sourceEnvironmentalFieldHashes,
        resolvedEnvironmentalFields: this.resolvedEnvironmentalFields,
        params: this.params,
        constraints: this.constraints,
        workCeiling: this.workCeiling,
        maxMemoryBytes: this.maxMemoryBytes,
        maxOutputCells: this.maxOutputCells
      });
    }
    return cloneTypedValue(this._canonicalEnvelope, { path: "$k1.canonicalEnvelope" });
  }

  materialize(boundsValue = this.bounds) {
    const target = normalizeFeatureBounds(boundsValue, "$k1.materialize.bounds");
    if (!boundsContains(this.bounds, target)) throw new Error("K1 materialize boundsがcanonical bounds外です");
    return this.createFixedMap({ cacheLimit: Infinity }).get(target);
  }

  sample(x, y) {
    return this.materialize({ x: Number(x), y: Number(y), width: 1, height: 1 }).cellAt(x, y);
  }

  valueAt(x, y) {
    return this.sample(x, y);
  }

  feature(kind, boundsValue = this.bounds) {
    if (!FEATURE_KINDS.has(String(kind))) throw new Error(`K1 feature kindが不正です: ${String(kind)}`);
    return this.materialize(boundsValue).features[String(kind)];
  }

  field(kind, boundsValue = this.bounds) {
    if (!DERIVED_FIELD_SET.has(String(kind))) throw new Error(`K1 derived fieldが不正です: ${String(kind)}`);
    return this.materialize(boundsValue).derivedFields[String(kind)];
  }

  createFixedMap(options = {}) {
    return new PrimaryNaturalFeatureMap(this, "fixed", options);
  }

  createChunkedMap(options = {}) {
    return new PrimaryNaturalFeatureMap(this, "chunked", options);
  }

  createFixed(options = {}) {
    return this.createFixedMap(options);
  }

  createChunked(options = {}) {
    return this.createChunkedMap(options);
  }
}

export class PrimaryNaturalFeatureMap {
  constructor(set, backend, options = {}) {
    if (!(set instanceof PrimaryNaturalFeatureSet)) throw new Error("K1 mapにはPrimaryNaturalFeatureSetが必要です");
    if (!["fixed", "chunked"].includes(backend)) throw new Error(`K1 backendが不正です: ${backend}`);
    this.set = set;
    this.mode = backend;
    this.backend = backend;
    this.bounds = set.bounds;
    this.regionBounds = set.bounds;
    this.canonicalStrategy = "finite-single-window";
    this._cache = options.cache || createCanonicalWindowCache(options.cacheLimit ?? Infinity);
    const mapOptions = {
      ...options,
      bounds: set.bounds,
      regionBounds: set.bounds,
      canonicalBounds: set.bounds,
      canonicalStrategy: "finite-single-window",
      valueType: "scalar-field",
      worldSeed: set.worldSeed,
      regionId: set.regionIdentity,
      regionIdentityHash: set.regionIdentityHash,
      pipelineId: "primary-natural-features",
      pipelineIdentityHash: set.definitionHash,
      definitionHash: set.definitionHash,
      nodeId: `k1-${set.featureKind}`,
      maxMemoryBytes: options.maxMemoryBytes ?? set.maxMemoryBytes,
      maxOutputCells: options.maxOutputCells ?? set.maxOutputCells,
      cache: this._cache,
      generate: () => set._generateEnvelope()
    };
    this._map = backend === "fixed"
      ? createFixedGeographyMap(mapOptions)
      : createChunkedGeographyMap({ ...mapOptions, chunkSize: options.chunkSize, cacheLimit: options.cacheLimit });
  }

  get(requestedBounds = this.bounds) {
    return snapshotFromEnvelope(this._map.get(requestedBounds));
  }

  getValue(requestedBounds = this.bounds) {
    return this.get(requestedBounds);
  }

  getChunk(chunkX, chunkY) {
    if (this.mode !== "chunked") throw new Error("fixed K1 mapにはchunk取得がありません");
    return snapshotFromEnvelope(this._map.getChunk(chunkX, chunkY));
  }

  ensureRegion(requestedBounds = this.bounds) {
    return this.get(requestedBounds);
  }

  valueAt(x, y) {
    return this.get({ x: Number(x), y: Number(y), width: 1, height: 1 }).cellAt(x, y);
  }

  sample(x, y) {
    return this.valueAt(x, y);
  }

  windowKeys() {
    return this._map.windowKeys();
  }

  cacheStats() {
    return this._map.cacheStats();
  }

  clearCanonicalWindowCache() {
    return this._map.clearCanonicalWindowCache();
  }

  clearGeneratedWindows() {
    return this._map.clearGeneratedWindows?.() ?? this.clearCanonicalWindowCache();
  }

  clearCache() {
    return this._map.clearCache();
  }

  get generationCount() {
    return this._map.generationCount;
  }

  get generatedWindowCount() {
    return this._map.generatedWindowCount;
  }

  get totalGeneratedWindowCount() {
    return this._map.totalGeneratedWindowCount;
  }

  get chunkCacheSize() {
    return this._map.chunkCacheSize;
  }
}

export class PrimaryNaturalFeatureRegistry {
  constructor() {
    this._entries = new Map(PRIMARY_NATURAL_FEATURE_KINDS.map(kind => [kind, Object.freeze({
      namespace: "worldgen45.primary-natural-features",
      kind,
      featureKind: kind,
      outputTypes: Object.freeze({
        river: "path-set",
        watershed: "categorical-field",
        ridge: "feature-set",
        valley: "feature-set",
        coast: "feature-set"
      }),
      derivedFields: PRIMARY_NATURAL_DERIVED_FIELDS,
      hostOwned: true,
      deterministic: true,
      bounded: true,
      readOnly: true
    })]));
    this.frozen = true;
  }

  list() {
    return Object.freeze([...this._entries.keys()]);
  }

  resolve(kind, { required = true } = {}) {
    const entry = this._entries.get(String(kind));
    if (!entry && required) throw new Error(`正式K1 primary natural feature kindではありません: ${String(kind)}`);
    return entry || null;
  }

  create(definitionOrKind = {}, options = {}) {
    const definition = typeof definitionOrKind === "string" ? { kind: definitionOrKind } : definitionOrKind;
    const kind = String(definition?.kind || options.featureKind || "river");
    this.resolve(kind);
    return new PrimaryNaturalFeatureSet({ ...options, definition, featureKind: kind });
  }
}

export function createPrimaryNaturalFeatureRegistry() {
  return new PrimaryNaturalFeatureRegistry();
}

export const PRIMARY_NATURAL_FEATURE_REGISTRY = createPrimaryNaturalFeatureRegistry();

export function primaryNaturalFeatureKinds() {
  return PRIMARY_NATURAL_FEATURE_KINDS;
}

export function primaryNaturalDerivedFields() {
  return PRIMARY_NATURAL_DERIVED_FIELDS;
}

export function createPrimaryNaturalFeatureSet(definitionOrOptions = {}, options = {}) {
  const definition = definitionOrOptions?.definition || definitionOrOptions;
  const merged = definitionOrOptions?.definition
    ? { ...definitionOrOptions, ...options }
    : { ...options, definition };
  return PRIMARY_NATURAL_FEATURE_REGISTRY.create(definition, merged);
}

export const createPrimaryNaturalFeatureGraph = createPrimaryNaturalFeatureSet;
export const createPrimaryNaturalFeatures = createPrimaryNaturalFeatureSet;

export function materializePrimaryNaturalFeatureSet(definitionOrOptions = {}, options = {}) {
  return createPrimaryNaturalFeatureSet(definitionOrOptions, options).materialize(options.bounds);
}
