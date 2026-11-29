import {
  BIOME_ARCHITECTURE_STRATEGIES,
  ENVIRONMENTAL_FIELD_KINDS,
  MOD3_LIMITS
} from "../mods3/constants.js";
import {
  combineSeed,
  createIncrementalHash32,
  hashText32,
  stableStringify
} from "../mods3/hash.js";
import {
  boundsContains,
  normalizeWorldgen45Bounds
} from "./canonical-window.js";
import { createChunkedGeographyMap } from "./chunked-geography-map.js";
import { createFixedGeographyMap } from "./fixed-geography-map.js";
import { normalizeSettlementIntent as normalizeCanonicalSettlementIntent } from "./settlement-intent.js";
import { createTypedValue } from "./types.js";

const STRATEGY_SET = new Set(BIOME_ARCHITECTURE_STRATEGIES);
const SAFE_ID = /^[a-z0-9][a-z0-9_-]{0,63}$/;
const SAFE_REFERENCE = /^[A-Za-z0-9_.:-]{1,256}$/;
const K1_DEPENDENCIES = Object.freeze({
  "watershed-mosaic": Object.freeze(["watershedIds"]),
  "coast-gradient": Object.freeze(["distanceToCoast"]),
  "river-corridor": Object.freeze(["distanceToRiver"]),
  "ridge-valley": Object.freeze(["distanceToRidge", "distanceToValley"])
});
const STRATEGY_FIELD_REQUIREMENTS = Object.freeze({
  "climate-grid": Object.freeze(["temperature", "moisture"]),
  "altitude-bands": Object.freeze(["elevation"]),
  "moisture-gradient": Object.freeze(["moisture"]),
  "disturbance-mosaic": Object.freeze(["disturbance"])
});
const FORBIDDEN_DOWNSTREAM_INPUTS = new Set([
  "k2",
  "k2Output",
  "road",
  "roads",
  "roadNetwork",
  "route",
  "routes",
  "routeNetwork",
  "infrastructure",
  "infrastructurePlan",
  "gameplay",
  "gameplayState",
  "gameplayEffects",
  "settlementGraph",
  "connectionGraph",
  "secondaryFeatures"
]);
const NEIGHBORS_4 = Object.freeze([
  Object.freeze([-1, 0]),
  Object.freeze([0, -1]),
  Object.freeze([1, 0]),
  Object.freeze([0, 1])
]);

export { BIOME_ARCHITECTURE_STRATEGIES };

function isPlainObject(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function fail(path, message) {
  throw new Error(`${path}: ${message}`);
}

function finiteNumber(value, path) {
  const number = Number(value);
  if (!Number.isFinite(number)) fail(path, "有限値が必要です");
  return number;
}

function uint32(value) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.floor(number) >>> 0 : 0;
}

function clamp01(value) {
  return Math.max(0, Math.min(1, finiteNumber(value, "$selector")));
}

function stableUnit(seed, ...parts) {
  return hashText32(`${String(seed)}|${parts.map(part => String(part)).join("|")}`) / 0x100000000;
}

function hashValue(prefix, value) {
  return `${prefix}-${hashText32(stableStringify(value)).toString(16).padStart(8, "0")}`;
}

function safeReference(value, path) {
  if (typeof value !== "string" || !SAFE_REFERENCE.test(value)) fail(path, "安全なresource referenceが必要です");
  return value;
}

function normalizeTypedReference(value, type, path, { allowString = true } = {}) {
  if (allowString && typeof value === "string") return Object.freeze({ type, resource: safeReference(value, path) });
  if (!isPlainObject(value)) fail(path, `{type:${type},resource}形式が必要です`);
  if (value.type !== type) fail(`${path}.type`, `${type}が必要です`);
  const keys = Object.keys(value);
  if (keys.some(key => !["type", "resource"].includes(key))) fail(path, "未対応フィールドがあります");
  return Object.freeze({ type, resource: safeReference(value.resource, `${path}.resource`) });
}

function normalizeBiomeReference(value, path) {
  if (typeof value === "string") return safeReference(value, path);
  if (!isPlainObject(value) || value.type !== "biome") fail(path, "biome referenceが必要です");
  return safeReference(value.resource, `${path}.resource`);
}

function normalizePredicateValue(value, operator, path) {
  if (operator === "between") {
    if (!isPlainObject(value)) fail(path, "betweenには{min,max}が必要です");
    const keys = Object.keys(value);
    if (keys.some(key => !["min", "max"].includes(key))) fail(path, "betweenにはmin/max以外を指定できません");
    const min = finiteNumber(value.min, `${path}.min`);
    const max = finiteNumber(value.max, `${path}.max`);
    if (max < min) fail(path, "betweenのmaxはmin以上が必要です");
    return Object.freeze({ min, max });
  }
  if (operator === "in") {
    if (!Array.isArray(value) || value.length < 1 || value.length > 64) fail(path, "inには1〜64件の配列が必要です");
    return Object.freeze(value.map((entry, index) => {
      if (typeof entry === "number") return finiteNumber(entry, `${path}[${index}]`);
      if (!["string", "boolean"].includes(typeof entry)) fail(`${path}[${index}]`, "有限数値・文字列・booleanが必要です");
      return entry;
    }));
  }
  if (!["number", "string", "boolean"].includes(typeof value)) fail(path, "有限数値・文字列・booleanが必要です");
  return typeof value === "number" ? finiteNumber(value, path) : value;
}

function normalizePredicate(value, path) {
  if (!isPlainObject(value)) fail(path, "predicate objectが必要です");
  const keys = Object.keys(value);
  if (keys.some(key => !["field", "operator", "value"].includes(key))) fail(path, "未対応フィールドがあります");
  const field = normalizeTypedReference(value.field, "environmentalField", `${path}.field`);
  const operator = value.operator;
  if (!["lt", "lte", "eq", "gte", "gt", "in", "between"].includes(operator)) fail(`${path}.operator`, "predicate operatorが不正です");
  return Object.freeze({ field, operator, value: normalizePredicateValue(value.value, operator, `${path}.value`) });
}

function normalizePipelineReference(value, path) {
  if (!isPlainObject(value) || value.type !== "algorithmPipeline") fail(path, "algorithmPipeline typed referenceが必要です");
  const keys = Object.keys(value);
  if (keys.some(key => !["type", "resource"].includes(key))) fail(path, "pipeline referenceに未対応フィールドがあります");
  return Object.freeze({ type: "algorithmPipeline", resource: safeReference(value.resource, `${path}.resource`) });
}

function normalizeBudget(value, path) {
  if (value === undefined) return Object.freeze({});
  if (!isPlainObject(value)) fail(path, "budget objectが必要です");
  const keys = Object.keys(value);
  if (keys.some(key => !["maxWork", "maxMemoryBytes", "maxOutputCells"].includes(key))) fail(path, "未対応のbudget項目があります");
  const normalized = {};
  if (value.maxWork !== undefined) {
    if (!Number.isInteger(value.maxWork) || value.maxWork < 1 || value.maxWork > MOD3_LIMITS.worldgen45.budgetValue) fail(`${path}.maxWork`, "1〜1000000の整数が必要です");
    normalized.maxWork = value.maxWork;
  }
  if (value.maxMemoryBytes !== undefined) {
    if (!Number.isInteger(value.maxMemoryBytes) || value.maxMemoryBytes < 1 || value.maxMemoryBytes > MOD3_LIMITS.worldgen45.maxMemoryBytes) fail(`${path}.maxMemoryBytes`, "有効なmemory limitが必要です");
    normalized.maxMemoryBytes = value.maxMemoryBytes;
  }
  if (value.maxOutputCells !== undefined) {
    if (!Number.isInteger(value.maxOutputCells) || value.maxOutputCells < 1 || value.maxOutputCells > MOD3_LIMITS.worldgen45.maxOutputCells) fail(`${path}.maxOutputCells`, "有効なoutput cell limitが必要です");
    normalized.maxOutputCells = value.maxOutputCells;
  }
  return Object.freeze(normalized);
}

const IGNORED_RESOURCE_METADATA = new Set([
  "name", "description", "tags", "packId", "localId", "resourceType", "packFeatures",
  "minimumRuntime", "canonicalDefinition", "semanticRoles", "traits", "usage"
]);

function normalizeDefinition(source) {
  if (!isPlainObject(source)) fail("$biomeArchitecture", "objectが必要です");
  for (const key of Object.keys(source)) if (![
    "id", "strategy", "fields", "archetypes", "definitionHash", "budget", "bounds", "worldSeed",
    "regionId", "regionIdentity", "regionIdentityHash"
  ].includes(key) && !IGNORED_RESOURCE_METADATA.has(key)) fail(`$biomeArchitecture.${key}`, "Gate Iでは未対応です");
  const id = source.id === undefined ? "gate-i-biome-architecture" : source.id;
  if (typeof id !== "string" || !SAFE_REFERENCE.test(id)) fail("$biomeArchitecture.id", "安全なresource IDが必要です");
  if (!STRATEGY_SET.has(source.strategy)) fail("$biomeArchitecture.strategy", `exact Gate I strategyが必要です: ${String(source.strategy)}`);
  if (!Array.isArray(source.fields) || source.fields.length < 1 || source.fields.length > MOD3_LIMITS.worldgen45.references) fail("$biomeArchitecture.fields", "1〜64件のfield referenceが必要です");
  const fields = source.fields.map((field, index) => normalizeTypedReference(field, "environmentalField", `$biomeArchitecture.fields[${index}]`));
  const fieldIds = new Set();
  for (const field of fields) {
    if (fieldIds.has(field.resource)) fail("$biomeArchitecture.fields", `field referenceが重複しています: ${field.resource}`);
    fieldIds.add(field.resource);
  }
  if (!Array.isArray(source.archetypes) || source.archetypes.length < 2 || source.archetypes.length > MOD3_LIMITS.worldgen45.archetypes) fail("$biomeArchitecture.archetypes", "archetypeは2〜8件必要です");
  const archetypeIds = new Set();
  const archetypes = source.archetypes.map((archetype, index) => {
    const path = `$biomeArchitecture.archetypes[${index}]`;
    if (!isPlainObject(archetype)) fail(path, "objectが必要です");
    if (Object.keys(archetype).some(key => !["id", "biome", "predicates", "pipeline", "weight", "priority"].includes(key))) fail(path, "未対応フィールドがあります");
    if (typeof archetype.id !== "string" || !SAFE_ID.test(archetype.id)) fail(`${path}.id`, "安全なIDが必要です");
    if (archetypeIds.has(archetype.id)) fail(`${path}.id`, `archetype IDが重複しています: ${archetype.id}`);
    archetypeIds.add(archetype.id);
    const predicates = archetype.predicates === undefined ? [] : archetype.predicates.map((predicate, predicateIndex) => normalizePredicate(predicate, `${path}.predicates[${predicateIndex}]`));
    if (predicates.length > MOD3_LIMITS.worldgen45.predicates) fail(`${path}.predicates`, "predicate上限を超えています");
    const sortedPredicates = [...predicates].sort((left, right) => stableStringify(left).localeCompare(stableStringify(right)));
    const weight = archetype.weight === undefined ? 1 : finiteNumber(archetype.weight, `${path}.weight`);
    if (weight <= 0) fail(`${path}.weight`, "正の値が必要です");
    const priority = archetype.priority === undefined ? 0 : archetype.priority;
    if (!Number.isInteger(priority) || priority < -1_000_000 || priority > 1_000_000) fail(`${path}.priority`, "整数priorityが必要です");
    return Object.freeze({
      id: archetype.id,
      biome: normalizeBiomeReference(archetype.biome, `${path}.biome`),
      predicates: Object.freeze(sortedPredicates),
      ...(archetype.pipeline === undefined ? {} : { pipeline: normalizePipelineReference(archetype.pipeline, `${path}.pipeline`) }),
      weight,
      priority
    });
  });
  const normalizedBounds = source.bounds === undefined
    ? undefined
    : normalizeWorldgen45Bounds(source.bounds, "$biomeArchitecture.bounds");
  return Object.freeze({
    id,
    strategy: source.strategy,
    fields: Object.freeze([...fields].sort((left, right) => left.resource.localeCompare(right.resource))),
    archetypes: Object.freeze(archetypes.sort((left, right) => left.id.localeCompare(right.id))),
    ...(source.definitionHash === undefined ? {} : { definitionHash: safeReference(String(source.definitionHash), "$biomeArchitecture.definitionHash") }),
    ...(normalizedBounds ? { bounds: normalizedBounds } : {}),
    ...(source.worldSeed === undefined ? {} : { worldSeed: uint32(source.worldSeed) }),
    ...(source.regionId === undefined ? {} : { regionId: safeReference(String(source.regionId), "$biomeArchitecture.regionId") }),
    ...(source.regionIdentity === undefined ? {} : { regionIdentity: safeReference(String(source.regionIdentity), "$biomeArchitecture.regionIdentity") }),
    ...(source.regionIdentityHash === undefined ? {} : { regionIdentityHash: safeReference(String(source.regionIdentityHash), "$biomeArchitecture.regionIdentityHash") }),
    budget: normalizeBudget(source.budget, "$biomeArchitecture.budget")
  });
}

function candidateField(fields, reference) {
  const requested = reference.resource;
  if (fields && typeof fields.field === "function") return fields.field(requested);
  if (fields && typeof fields.get === "function") return fields.get(requested);
  if (fields instanceof Map) return fields.get(requested);
  if (fields && Object.prototype.hasOwnProperty.call(fields, requested)) return fields[requested];
  if (Array.isArray(fields)) {
    const entry = fields.find(value => value?.id === requested || value?.resourceIdentity === requested || value?.resource === requested);
    if (entry) return entry;
  }
  if (fields && Array.isArray(fields.fields)) {
    const entry = fields.fields.find(value => value?.id === requested || value?.resourceIdentity === requested || value?.resource === requested);
    if (entry) return entry;
  }
  return undefined;
}

function fieldResourceIdentities(candidate) {
  return [
    candidate?.resourceIdentity,
    candidate?.id,
    candidate?.resourceId,
    candidate?.fieldId,
    candidate?.value?.resourceIdentity,
    candidate?.value?.id,
    candidate?.value?.resourceId,
    candidate?.value?.fieldId
  ].filter(value => typeof value === "string" && value.length > 0);
}

function fieldLocalIdentities(candidate, identities) {
  return [
    candidate?.localId,
    candidate?.value?.localId,
    ...identities.map(identity => identity.split(":").at(-1))
  ].filter(value => typeof value === "string" && value.length > 0);
}

function exactResourceMatch(candidate, requested) {
  const identities = fieldResourceIdentities(candidate);
  if (identities.includes(requested)) return true;
  // A pack-local reference is valid only when the resolved resource exposes
  // the same local identity.  Semantic kind alone is never an identity match.
  return !requested.includes(":") && fieldLocalIdentities(candidate, identities).includes(requested);
}

function resolveExactDeclaredEnvironmentalField(fields, reference, path) {
  let candidate;
  try {
    candidate = candidateField(fields, reference);
  } catch (error) {
    fail(path, `declared exact environmental field resourceが解決できません: requested=${reference.resource}; ${error?.message || String(error)}`);
  }
  if (!candidate) fail(path, `宣言されたexact environmental fieldを解決できません: ${reference.resource}`);
  if (!exactResourceMatch(candidate, reference.resource)) {
    const resolved = fieldResourceIdentities(candidate)[0] || "<unknown>";
    fail(path, `declared exact environmental field resourceが一致しません: requested=${reference.resource}, resolved=${resolved}`);
  }
  return candidate;
}

function fieldKind(candidate, path) {
  const kind = candidate?.kind
    ?? candidate?.fieldKind
    ?? candidate?.definition?.kind
    ?? candidate?.value?.fieldKind
    ?? candidate?.value?.field;
  if (!ENVIRONMENTAL_FIELD_KINDS.includes(String(kind))) fail(path, `formal semantic field kindが解決できません: ${String(kind)}`);
  return String(kind);
}

function candidateHash(candidate, key, requested) {
  const explicit = candidate?.[key] ?? candidate?.value?.[key];
  if (typeof explicit === "string" && explicit) return explicit;
  return hashValue(`gate-i-${key}`, {
    requested,
    resolved: candidate?.resourceIdentity ?? candidate?.id ?? requested,
    kind: candidate?.kind ?? candidate?.fieldKind ?? candidate?.value?.fieldKind
  });
}

function resolveDeclaredFields(fields, declarations) {
  if (!fields) fail("$biomeArchitecture.environmentalFields", "formal Environmental Field set/samplersが必要です");
  return declarations.map((reference, index) => {
    const path = `$biomeArchitecture.fields[${index}]`;
    const candidate = resolveExactDeclaredEnvironmentalField(fields, reference, path);
    const sample = typeof candidate.sample === "function"
      ? candidate.sample.bind(candidate)
      : typeof candidate.sampler === "function"
        ? candidate.sampler.bind(candidate)
        : typeof candidate.sampler?.sample === "function"
          ? candidate.sampler.sample.bind(candidate.sampler)
          : candidate?.type === "scalar-field" || candidate?.value?.data
            ? (x, y) => rasterSample(candidate, x, y, path)
            : null;
    if (!sample) fail(path, "formal field samplerが必要です");
    const kind = fieldKind(candidate, path);
    const resolvedResource = String(candidate.resourceIdentity ?? candidate.id ?? reference.resource);
    return Object.freeze({
      requestedResource: reference.resource,
      resolvedResource,
      kind,
      fieldDefinitionHash: candidateHash(candidate, "fieldDefinitionHash", reference.resource),
      environmentalFieldHash: candidateHash(candidate, "environmentalFieldHash", reference.resource),
      sampler: sample,
      source: candidate
    });
  });
}

function rasterSample(candidate, x, y, path) {
  const typed = candidate?.type === "scalar-field" ? candidate : candidate?.value?.data ? candidate : null;
  const payload = typed?.value ?? typed;
  const bounds = payload?.bounds;
  if (!bounds || !payload.data) fail(path, "scalar field raster bounds/dataが必要です");
  const ix = Number(x) - bounds.x;
  const iy = Number(y) - bounds.y;
  if (!Number.isInteger(ix) || !Number.isInteger(iy) || ix < 0 || iy < 0 || ix >= bounds.width || iy >= bounds.height) fail(path, "scalar field sampleがbounds外です");
  return payload.data[iy * bounds.width + ix];
}

function resourceFieldMap(entries) {
  return new Map(entries.map(entry => [entry.requestedResource, entry]));
}

function fieldsByKind(entries) {
  const map = new Map();
  for (const entry of entries) {
    if (!map.has(entry.kind)) map.set(entry.kind, []);
    map.get(entry.kind).push(entry);
  }
  return map;
}

function resolveK1Identity(k1) {
  return String(k1?.semanticDependencyHash
    ?? k1?.value?.semanticDependencyHash
    ?? k1?.primaryNaturalFeatureHash
    ?? k1?.definitionHash
    ?? k1?.networkHash
    ?? k1?.value?.primaryNaturalFeatureHash
    ?? hashValue("gate-i-k1", { kind: k1?.kind, bounds: k1?.bounds }));
}

function normalizeK1Snapshot(value, path) {
  if (!value) fail(path, "K1 snapshotがありません");
  if (value.type === "scalar-field") return value.value;
  if (value.value && value.type && value.value.bounds) return value.value;
  return value;
}

function k1Raster(snapshot, key, bounds, path) {
  const source = normalizeK1Snapshot(snapshot, path);
  const derived = source.derivedFields?.[key] ?? source.fields?.[key] ?? source[key];
  const watershed = key === "watershedIds"
    ? source.features?.watershed ?? source.watershed ?? source.watershedIds
    : null;
  const candidate = derived ?? watershed;
  const payload = candidate?.type ? candidate.value : candidate?.value?.data ? candidate.value : candidate;
  const data = payload?.data ?? (key === "watershedIds" ? source.watershedIds : source[key]);
  const sourceBounds = payload?.bounds ?? source.bounds;
  if (!data || typeof data.length !== "number" || !sourceBounds) fail(path, `K1 formal output ${key} rasterがありません`);
  if (!boundsContains(sourceBounds, bounds)) fail(path, `K1 ${key} boundsがarchitecture boundsを包含しません`);
  return Object.freeze({ data, bounds: sourceBounds, width: sourceBounds.width, height: sourceBounds.height });
}

function normalizeMacroSample(value, path) {
  if (!isPlainObject(value)) fail(path, "Macro Landmass formal sampleが必要です");
  for (const key of ["landmassId", "coastDistance", "interiorDistance"]) if (value[key] === undefined) fail(path, `Macro Landmass field ${key} が必要です`);
  const coastDistance = finiteNumber(value.coastDistance, `${path}.coastDistance`);
  const interiorDistance = finiteNumber(value.interiorDistance, `${path}.interiorDistance`);
  if (coastDistance < 0 || interiorDistance < 0) fail(path, "Macro Landmass distanceは0以上が必要です");
  return Object.freeze({ ...value, coastDistance, interiorDistance });
}

function normalizeMacroIdentity(macro) {
  if (!macro) return null;
  if (typeof macro.sample !== "function" && typeof macro.valueAt !== "function") fail("$macroLandmass", "formal Macro Landmass samplerが必要です");
  return Object.freeze({
    resourceIdentity: String(macro.resourceIdentity ?? macro.id ?? "macro-landmass"),
    definitionHash: String(macro.definitionHash ?? macro.computedDefinitionHash ?? hashValue("gate-i-macro", { id: macro.id, kind: macro.kind, bounds: macro.bounds })),
    kind: String(macro.kind ?? "unknown")
  });
}

function scratchLengths(strategy) {
  if (strategy === "voronoi-ecology") return Object.freeze({ strategy: 16, site: 50 });
  if (["patch-mosaic", "nested-biomes"].includes(strategy)) return Object.freeze({ strategy: 16, site: 16 });
  if (strategy === "settlement-gradient") return Object.freeze({ strategy: 8, site: 256 });
  return Object.freeze({ strategy: 8, site: 8 });
}

function categoryMetadataBytes(archetypes, adjacencyLimit = 28) {
  const categories = archetypes.map((archetype, index) => ({ index, id: archetype.id, biome: archetype.biome, weight: archetype.weight, priority: archetype.priority }));
  return stableStringify({ categories, adjacencyLimit }).length * 2;
}

function maximumArchetypeMetadata() {
  return new Array(8).fill(null).map(() => ({
    id: "a".repeat(64),
    biome: "b".repeat(256),
    weight: Number.MAX_VALUE,
    priority: 1_000_000
  }));
}

function maximumAdjacencyPairs() {
  const id = "a".repeat(64);
  const pairs = [];
  for (let left = 0; left < 8; left++) for (let right = left + 1; right < 8; right++) pairs.push({ a: id, b: id });
  return pairs;
}

function rasterHashUnitsUpper(bounds) {
  const cells = bounds.width * bounds.height;
  const typedDescriptor = `typed:Uint8Array:${cells}:${cells}|`.length;
  const prefix = `gate-i-raster|${"x".repeat(256)}|`;
  return prefix.length + (cells * 2) + (typedDescriptor * 2) + stableStringify(maximumAdjacencyPairs()).length;
}

function fieldReadUpper(strategy, entries, predicateCount) {
  const required = STRATEGY_FIELD_REQUIREMENTS[strategy]?.length ?? (strategy === "hybrid-field" ? entries.length : 0);
  return required + predicateCount;
}

function estimatePreflight({ strategy, bounds, archetypes, resolvedFields, predicateCount, k1Dependencies, settlementIntent, macro }) {
  const cells = bounds.width * bounds.height;
  const scratch = scratchLengths(strategy);
  const fieldReads = cells * fieldReadUpper(strategy, resolvedFields, predicateCount);
  const k1Reads = cells * k1Dependencies.length;
  const macroReads = cells * (strategy === "island-zonation" ? 1 : 0);
  const categories = Object.freeze({
    fieldReads,
    predicateEvaluations: cells * predicateCount,
    strategyEvaluations: cells,
    archetypeEvaluations: cells * archetypes.length,
    weightedSelections: cells,
    boundaryNeighborChecks: cells * NEIGHBORS_4.length,
    hashUnits: rasterHashUnitsUpper(bounds),
    voronoiDistanceChecks: strategy === "voronoi-ecology" ? cells * 25 : 0,
    settlementDistanceChecks: strategy === "settlement-gradient" ? cells * (settlementIntent?.anchors.length ?? 0) : 0,
    k1Reads,
    macroLandmassReads: macro ? macroReads : 0
  });
  const workUpperBound = Object.values(categories).reduce((sum, value) => sum + value, 0);
  const metadataUpper = Math.max(categoryMetadataBytes(archetypes), categoryMetadataBytes(maximumArchetypeMetadata()));
  const memoryBreakdown = Object.freeze({
    categoricalRasterBytes: cells,
    boundaryMaskBytes: cells,
    strategyScratchBytes: scratch.strategy * Float64Array.BYTES_PER_ELEMENT,
    siteAnchorScratchBytes: scratch.site * Float64Array.BYTES_PER_ELEMENT,
    categoryMetadataBytes: metadataUpper,
    canonicalCloneBytes: cells * 2,
    cropOwnershipBytes: cells * 4,
    hashScratchBytes: 256,
    upstreamSnapshotBytes: 0
  });
  const memoryUpperBound = Object.values(memoryBreakdown).reduce((sum, value) => sum + value, 0);
  return Object.freeze({
    cells,
    work: Object.freeze({ ...categories, total: workUpperBound }),
    workUpperBound,
    memory: Object.freeze({ ...memoryBreakdown, total: memoryUpperBound }),
    memoryUpperBound
  });
}

export function estimateBiomeArchitectureWorkUpperBound({
  strategy,
  bounds,
  archetypes,
  resolvedFields,
  predicateCount,
  k1Dependencies,
  settlementIntent,
  macro,
  archetypeCount = 0,
  fieldCount = 0,
  k1DependencyCount = null,
  settlementAnchorCount = 0,
  usesMacro = false
} = {}) {
  const canonicalBounds = normalizeWorldgen45Bounds(bounds, "$biomeArchitecture.bounds");
  if (!STRATEGY_SET.has(strategy)) fail("$biomeArchitecture.strategy", `formal strategyではありません: ${String(strategy)}`);
  const effectiveArchetypes = Array.isArray(archetypes)
    ? archetypes
    : Array.from({ length: Math.max(0, Math.floor(Number(archetypeCount) || 0)) }, (_, index) => ({
      id: `archetype-${index}`,
      biome: `biome-${index}`,
      weight: 1,
      priority: 0
    }));
  const effectiveFields = Array.isArray(resolvedFields)
    ? resolvedFields
    : Array.from({ length: Math.max(0, Math.floor(Number(fieldCount) || 0)) }, (_, index) => ({
      kind: "field",
      resolvedResource: `field-${index}`
    }));
  const effectiveK1Dependencies = Array.isArray(k1Dependencies)
    ? k1Dependencies
    : Array.from({
      length: k1DependencyCount === null
        ? (K1_DEPENDENCIES[strategy] || []).length
        : Math.max(0, Math.floor(Number(k1DependencyCount) || 0))
    }, (_, index) => `k1-${index}`);
  const effectivePredicateCount = predicateCount === undefined
    ? 0
    : Math.max(0, Math.floor(Number(predicateCount) || 0));
  const effectiveSettlementIntent = settlementIntent || (settlementAnchorCount > 0
    ? { anchors: Array.from({ length: Math.max(0, Math.floor(Number(settlementAnchorCount) || 0)) }, () => null) }
    : null);
  const result = estimatePreflight({
    strategy,
    bounds: canonicalBounds,
    archetypes: effectiveArchetypes,
    resolvedFields: effectiveFields,
    predicateCount: effectivePredicateCount,
    k1Dependencies: effectiveK1Dependencies,
    settlementIntent: effectiveSettlementIntent,
    macro: macro || (usesMacro ? {} : null)
  });
  return Object.freeze({ ...result, bounds: canonicalBounds, breakdown: result.work });
}

export const estimateBiomeArchitecturePreflight = estimateBiomeArchitectureWorkUpperBound;

function sameCategory(data, left, right) {
  return data[left] === data[right];
}

function readMacro(ctx, x, y) {
  ctx.work.macroLandmassReads += 1;
  const sampler = ctx.macro.source;
  const value = typeof sampler.sample === "function" ? sampler.sample(x, y) : sampler.valueAt(x, y);
  return normalizeMacroSample(value, "$macroLandmass.sample");
}

function readK1(ctx, key, x, y) {
  ctx.work.k1Reads += 1;
  const raster = ctx.k1Rasters.get(key);
  if (!raster) fail("$k1", `required K1 rasterがありません: ${key}`);
  const ix = x - raster.bounds.x, iy = y - raster.bounds.y;
  return raster.data[iy * raster.width + ix];
}

function readField(ctx, entry, x, y) {
  ctx.work.fieldReads += 1;
  const value = entry.sampler(x, y);
  const sampled = value && typeof value === "object" && value.value !== undefined ? value.value : value;
  return finiteNumber(sampled, `$environmentalField.${entry.requestedResource}.sample`);
}

function readFieldKind(ctx, kind, x, y) {
  const entry = ctx.fieldsByKind.get(kind);
  if (!entry) fail("$environmentalFields", `strategyに必要なkindがありません: ${kind}`);
  return readField(ctx, entry, x, y);
}

function smoothstep(value) {
  const amount = clamp01(value);
  return amount * amount * (3 - 2 * amount);
}

function voronoiSelector(ctx, x, y) {
  const spacing = 16;
  const cellX = Math.floor(x / spacing), cellY = Math.floor(y / spacing);
  let bestDistance = Number.POSITIVE_INFINITY;
  let bestX = 0, bestY = 0;
  for (let offsetY = -2; offsetY <= 2; offsetY++) for (let offsetX = -2; offsetX <= 2; offsetX++) {
    const siteX = cellX + offsetX, siteY = cellY + offsetY;
    const jitterX = (stableUnit(ctx.worldSeed, "voronoi-x", siteX, siteY) - 0.5) * spacing * 0.8;
    const jitterY = (stableUnit(ctx.worldSeed, "voronoi-y", siteX, siteY) - 0.5) * spacing * 0.8;
    const dx = x - (siteX * spacing + spacing * 0.5 + jitterX);
    const dy = y - (siteY * spacing + spacing * 0.5 + jitterY);
    const distance = dx * dx + dy * dy;
    ctx.work.voronoiDistanceChecks += 1;
    if (distance < bestDistance || (distance === bestDistance && `${siteX},${siteY}` < `${bestX},${bestY}`)) {
      bestDistance = distance;
      bestX = siteX;
      bestY = siteY;
    }
  }
  ctx.siteScratch[0] = bestX;
  ctx.siteScratch[1] = bestY;
  return clamp01(stableUnit(ctx.worldSeed, "voronoi-selector", bestX, bestY) * 0.75 + Math.min(1, Math.sqrt(bestDistance) / (spacing * 1.5)) * 0.25);
}

function executeStrategy(strategy, ctx, x, y) {
  switch (strategy) {
    case "climate-grid": {
      const temperature = clamp01(readFieldKind(ctx, "temperature", x, y));
      const moisture = clamp01(readFieldKind(ctx, "moisture", x, y));
      return clamp01(temperature * 0.55 + moisture * 0.45);
    }
    case "altitude-bands":
      return clamp01(readFieldKind(ctx, "elevation", x, y));
    case "moisture-gradient":
      return clamp01(readFieldKind(ctx, "moisture", x, y));
    case "watershed-mosaic": {
      const watershedId = readK1(ctx, "watershedIds", x, y);
      return stableUnit(ctx.worldSeed, "watershed-mosaic", watershedId);
    }
    case "voronoi-ecology":
      return voronoiSelector(ctx, x, y);
    case "patch-mosaic": {
      const size = 12;
      const patchX = Math.floor(x / size), patchY = Math.floor(y / size);
      const localX = (x - patchX * size) / size, localY = (y - patchY * size) / size;
      const identity = stableUnit(ctx.worldSeed, "patch", patchX, patchY);
      return clamp01(identity * 0.72 + smoothstep(localX) * 0.16 + smoothstep(localY) * 0.12);
    }
    case "nested-biomes": {
      const coarseX = Math.floor(x / 32), coarseY = Math.floor(y / 32);
      const fineX = Math.floor(x / 8), fineY = Math.floor(y / 8);
      const coarse = stableUnit(ctx.worldSeed, "nested-coarse", coarseX, coarseY);
      const fine = stableUnit(ctx.worldSeed, "nested-fine", fineX, fineY);
      ctx.siteScratch[0] = coarse;
      ctx.siteScratch[1] = fine;
      return clamp01(coarse * 0.65 + fine * 0.35);
    }
    case "coast-gradient": {
      const distance = Math.max(0, readK1(ctx, "distanceToCoast", x, y));
      return clamp01(distance / (distance + 8));
    }
    case "river-corridor": {
      const distance = Math.max(0, readK1(ctx, "distanceToRiver", x, y));
      return clamp01(1 - Math.exp(-distance / 4));
    }
    case "ridge-valley": {
      const ridge = Math.max(0, readK1(ctx, "distanceToRidge", x, y));
      const valley = Math.max(0, readK1(ctx, "distanceToValley", x, y));
      return clamp01(0.5 + (valley - ridge) / (2 * (ridge + valley + 1)));
    }
    case "island-zonation": {
      const sample = readMacro(ctx, x, y);
      const identity = stableUnit(ctx.worldSeed, "island", sample.landmassId);
      const zone = Number(sample.coastDistance) / (Number(sample.coastDistance) + Number(sample.interiorDistance) + 1);
      return clamp01(identity * 0.45 + zone * 0.55);
    }
    case "disturbance-mosaic": {
      const disturbance = clamp01(readFieldKind(ctx, "disturbance", x, y));
      const patchX = Math.floor(x / 10), patchY = Math.floor(y / 10);
      return clamp01(disturbance * 0.7 + stableUnit(ctx.worldSeed, "disturbance-patch", patchX, patchY) * 0.3);
    }
    case "radial-ecology": {
      const dx = x - ctx.radialCenter.x, dy = y - ctx.radialCenter.y;
      return clamp01(Math.sqrt(dx * dx + dy * dy) / ctx.radialRadius);
    }
    case "linear-succession": {
      const projection = x * ctx.linearAxis.x + y * ctx.linearAxis.y;
      return clamp01((projection - ctx.linearProjectionMin) / (ctx.linearProjectionMax - ctx.linearProjectionMin || 1));
    }
    case "settlement-gradient": {
      let nearest = Number.POSITIVE_INFINITY;
      for (const anchor of ctx.settlementIntent.anchors) {
        const dx = x - anchor.x, dy = y - anchor.y;
        const distance = Math.sqrt(dx * dx + dy * dy) / Math.max(1, anchor.weight);
        ctx.work.settlementDistanceChecks += 1;
        if (distance < nearest) nearest = distance;
      }
      return clamp01(1 - nearest / ctx.settlementRadius);
    }
    case "hybrid-field": {
      let total = 0;
      for (let index = 0; index < ctx.hybridFields.length; index++) {
        const value = clamp01(readField(ctx, ctx.hybridFields[index], x, y));
        ctx.strategyScratch[index % ctx.strategyScratch.length] = value;
        total += value * (index + 1);
      }
      const denominator = ctx.hybridFields.reduce((sum, _, index) => sum + index + 1, 0);
      return clamp01(total / denominator);
    }
    default:
      fail("$biomeArchitecture.strategy", `実行handlerがありません: ${strategy}`);
  }
}

const STRATEGY_FIDELITY = Object.freeze({
  "climate-grid": "temperature×moisture global climate selector",
  "altitude-bands": "elevation monotonic band selector",
  "moisture-gradient": "moisture gradient selector",
  "watershed-mosaic": "stable K1 watershed identity mosaic",
  "voronoi-ecology": "global deterministic Voronoi site selector",
  "patch-mosaic": "global coherent patch identity and local structure",
  "nested-biomes": "coarse zone plus fine nested pocket hierarchy",
  "coast-gradient": "K1 distanceToCoast gradient",
  "river-corridor": "K1 distanceToRiver corridor gradient",
  "ridge-valley": "K1 ridge/valley distance contrast",
  "island-zonation": "Macro Landmass identity and coast/interior zones",
  "disturbance-mosaic": "disturbance field plus coherent patch identity",
  "radial-ecology": "fixed world/region identity radial center",
  "linear-succession": "fixed world/region identity projection axis",
  "settlement-gradient": "read-only Settlement Intent distance gradient",
  "hybrid-field": "canonical multi-field weighted combination"
});

const STRATEGY_ENTRIES = Object.freeze(Object.fromEntries(BIOME_ARCHITECTURE_STRATEGIES.map(strategy => [
  strategy,
  Object.freeze({
    strategy,
    hostOwned: true,
    executable: true,
    requiredEnvironmentalKinds: Object.freeze([...(STRATEGY_FIELD_REQUIREMENTS[strategy] || [])]),
    requiredK1Fields: Object.freeze([...(K1_DEPENDENCIES[strategy] || [])]),
    requiresSettlementIntent: strategy === "settlement-gradient",
    fidelity: STRATEGY_FIDELITY[strategy],
    execute: (ctx, x, y) => executeStrategy(strategy, ctx, x, y)
  })
])));

export class BiomeArchitectureStrategyRegistry {
  constructor() {
    this._entries = new Map(BIOME_ARCHITECTURE_STRATEGIES.map(strategy => [strategy, STRATEGY_ENTRIES[strategy]]));
    Object.freeze(this);
  }

  list() {
    return Object.freeze([...BIOME_ARCHITECTURE_STRATEGIES]);
  }

  resolve(strategy, { required = true } = {}) {
    const entry = this._entries.get(String(strategy));
    if (!entry && required) fail("$biomeArchitecture.strategy", `formal strategyではありません: ${String(strategy)}`);
    return entry || null;
  }

  has(strategy) {
    return this._entries.has(String(strategy));
  }
}

export function createBiomeArchitectureStrategyRegistry() {
  return new BiomeArchitectureStrategyRegistry();
}

export const BIOME_ARCHITECTURE_STRATEGY_REGISTRY = createBiomeArchitectureStrategyRegistry();

export function biomeArchitectureStrategies() {
  return BIOME_ARCHITECTURE_STRATEGIES;
}

function normalizeWorldOptions(definition, options, fields, macro, k1) {
  for (const key of Object.keys(options)) if (FORBIDDEN_DOWNSTREAM_INPUTS.has(key)) fail(`$options.${key}`, "Gate IはK2/downstream inputを受け付けません");
  const invocationBudget = isPlainObject(options.budget) ? options.budget : {};
  const sourceBounds = options.bounds
    ?? definition.bounds
    ?? macro?.bounds
    ?? fields?.bounds
    ?? k1?.bounds;
  if (!sourceBounds) fail("$biomeArchitecture.bounds", "canonical boundsが必要です");
  const bounds = normalizeWorldgen45Bounds(sourceBounds, "$biomeArchitecture.bounds");
  const maxMemoryBytes = options.maxMemoryBytes ?? invocationBudget.maxMemoryBytes ?? definition.budget.maxMemoryBytes ?? MOD3_LIMITS.worldgen45.maxMemoryBytes;
  const maxOutputCells = options.maxOutputCells ?? invocationBudget.maxOutputCells ?? definition.budget.maxOutputCells ?? MOD3_LIMITS.worldgen45.maxOutputCells;
  if (!Number.isInteger(maxMemoryBytes) || maxMemoryBytes < 1 || maxMemoryBytes > MOD3_LIMITS.worldgen45.maxMemoryBytes) fail("$options.maxMemoryBytes", "有効なmemory limitが必要です");
  if (!Number.isInteger(maxOutputCells) || maxOutputCells < 1 || maxOutputCells > MOD3_LIMITS.worldgen45.maxOutputCells) fail("$options.maxOutputCells", "有効なoutput limitが必要です");
  const maxWork = options.maxWork ?? invocationBudget.maxWork ?? definition.budget.maxWork ?? Number.POSITIVE_INFINITY;
  if (maxWork !== Number.POSITIVE_INFINITY && (!Number.isInteger(maxWork) || maxWork < 1 || maxWork > MOD3_LIMITS.worldgen45.budgetValue)) fail("$options.maxWork", "有効なwork limitが必要です");
  return Object.freeze({
    bounds,
    worldSeed: uint32(options.worldSeed ?? options.seed ?? definition.worldSeed ?? 0),
    regionIdentity: String(options.regionIdentity ?? options.regionId ?? definition.regionIdentity ?? definition.regionId ?? "worldgen45-region"),
    regionIdentityHash: String(options.regionIdentityHash ?? definition.regionIdentityHash ?? hashValue("gate-i-region", {
      regionIdentity: options.regionIdentity ?? options.regionId ?? definition.regionIdentity ?? definition.regionId ?? "worldgen45-region",
      bounds
    })),
    maxMemoryBytes,
    maxOutputCells,
    maxWork
  });
}

function resolveStrategyFields(strategy, resolvedFields, fieldMap, definition) {
  const byKind = fieldsByKind(resolvedFields);
  const required = STRATEGY_FIELD_REQUIREMENTS[strategy] || [];
  for (const kind of required) {
    const matches = byKind.get(kind) || [];
    if (matches.length !== 1) fail("$biomeArchitecture.fields", `strategy ${strategy} requires exactly one resolved kind=${kind}`);
  }
  for (const archetype of definition.archetypes) for (const predicate of archetype.predicates) {
    if (!fieldMap.has(predicate.field.resource)) fail("$biomeArchitecture.archetypes.predicates", `predicate fieldは宣言されたexact resourceではありません: ${predicate.field.resource}`);
  }
  const hybridFields = strategy === "hybrid-field" ? [...resolvedFields].sort((left, right) => `${left.kind}:${left.resolvedResource}`.localeCompare(`${right.kind}:${right.resolvedResource}`)) : [];
  if (strategy === "hybrid-field" && hybridFields.length < 2) fail("$biomeArchitecture.fields", "hybrid-fieldには2件以上のresolved Environmental Fieldが必要です");
  const effectiveByIdentity = new Map();
  const addEffective = entry => {
    if (!entry) return;
    const identity = `${entry.kind}:${entry.resolvedResource}`;
    if (!effectiveByIdentity.has(identity)) effectiveByIdentity.set(identity, entry);
  };
  if (strategy === "hybrid-field") {
    for (const entry of hybridFields) addEffective(entry);
  } else {
    for (const kind of required) addEffective(byKind.get(kind)?.[0]);
  }
  const predicateFields = [];
  for (const archetype of definition.archetypes) for (const predicate of archetype.predicates) {
    const entry = fieldMap.get(predicate.field.resource);
    addEffective(entry);
    predicateFields.push(entry);
  }
  const effectiveFields = Object.freeze([...effectiveByIdentity.values()]
    .sort((left, right) => `${left.kind}:${left.resolvedResource}`.localeCompare(`${right.kind}:${right.resolvedResource}`)));
  return Object.freeze({ byKind, hybridFields, predicateFields: Object.freeze(predicateFields), effectiveFields });
}

function normalizeK1Rasters(k1, dependencies, bounds) {
  if (!dependencies.length) return Object.freeze({ snapshot: null, rasters: new Map(), bytes: 0 });
  if (!k1 || (typeof k1.materialize !== "function" && typeof k1.get !== "function" && !k1.value && !k1.derivedFields && !k1.fields)) fail("$k1", "required K1 read-only snapshot/mapが必要です");
  const snapshot = typeof k1.materialize === "function"
    ? k1.materialize(bounds)
    : typeof k1.get === "function"
      ? k1.get(bounds)
      : k1;
  const rasters = new Map(dependencies.map(key => [key, k1Raster(snapshot, key, bounds, "$k1")]));
  // K1 owns the snapshot. Gate I borrows its immutable raster buffers and
  // therefore does not count the upstream snapshot a second time.
  return Object.freeze({ snapshot, rasters, bytes: 0 });
}

function hashRaster(definitionHash, data, boundaryMask, adjacencyPairs) {
  const hasher = createIncrementalHash32();
  let units = 0;
  const updateText = value => {
    const text = String(value);
    units += text.length;
    hasher.updateText(text);
  };
  const updateTypedArray = value => {
    const descriptor = `typed:${value.constructor.name}:${value.length}:${value.byteLength}|`;
    units += descriptor.length + value.byteLength;
    hasher.updateTypedArray(value);
  };
  updateText(`gate-i-raster|${definitionHash}|`);
  updateTypedArray(data);
  updateTypedArray(boundaryMask);
  updateText(stableStringify(adjacencyPairs));
  return Object.freeze({ hash: `biome-raster-${hasher.digest().toString(16).padStart(8, "0")}`, units });
}

function selectArchetype(ctx, selector, x, y) {
  let maxPriority = Number.NEGATIVE_INFINITY;
  const eligible = [];
  for (const archetype of ctx.archetypes) {
    ctx.work.archetypeEvaluations += 1;
    let matches = true;
    for (const predicate of archetype.predicates) {
      const entry = ctx.fieldByResource.get(predicate.field.resource);
      const sampled = readField(ctx, entry, x, y);
      let result;
      if (predicate.operator === "lt") result = sampled < predicate.value;
      else if (predicate.operator === "lte") result = sampled <= predicate.value;
      else if (predicate.operator === "eq") result = sampled === predicate.value;
      else if (predicate.operator === "gte") result = sampled >= predicate.value;
      else if (predicate.operator === "gt") result = sampled > predicate.value;
      else if (predicate.operator === "in") result = predicate.value.some(value => sampled === value);
      else result = sampled >= predicate.value.min && sampled <= predicate.value.max;
      ctx.work.predicateEvaluations += 1;
      if (!result) matches = false;
    }
    if (!matches) continue;
    if (archetype.priority > maxPriority) {
      maxPriority = archetype.priority;
      eligible.length = 0;
      eligible.push(archetype);
    } else if (archetype.priority === maxPriority) eligible.push(archetype);
  }
  if (!eligible.length) fail("$biomeArchitecture.assignment", `Biome Architecture uncovered cell at ${x},${y}`);
  let totalWeight = 0;
  for (const archetype of eligible) totalWeight += archetype.weight;
  const target = Math.min(0.9999999999999999, Math.max(0, selector)) * totalWeight;
  let cumulative = 0;
  for (const archetype of eligible) {
    cumulative += archetype.weight;
    if (target < cumulative) {
      ctx.work.weightedSelections += 1;
      return archetype;
    }
  }
  ctx.work.weightedSelections += 1;
  return eligible[eligible.length - 1];
}

function adjacencyAndBoundary(data, bounds, archetypes, work) {
  const boundaryMask = new Uint8Array(data.length);
  const pairs = new Set();
  const idForIndex = archetypes.map(archetype => archetype.id);
  const indexAt = (x, y) => (y - bounds.y) * bounds.width + (x - bounds.x);
  for (let y = bounds.y; y < bounds.y + bounds.height; y++) for (let x = bounds.x; x < bounds.x + bounds.width; x++) {
    const index = indexAt(x, y);
    for (const [offsetX, offsetY] of NEIGHBORS_4) {
      work.boundaryNeighborChecks += 1;
      const neighborX = x + offsetX, neighborY = y + offsetY;
      if (neighborX < bounds.x || neighborY < bounds.y || neighborX >= bounds.x + bounds.width || neighborY >= bounds.y + bounds.height) continue;
      const neighbor = indexAt(neighborX, neighborY);
      if (!sameCategory(data, index, neighbor)) {
        boundaryMask[index] = 1;
        const left = idForIndex[Math.min(data[index], data[neighbor])];
        const right = idForIndex[Math.max(data[index], data[neighbor])];
        pairs.add(`${left}\u0000${right}`);
      }
    }
  }
  const adjacencyPairs = Object.freeze([...pairs].map(value => {
    const [left, right] = value.split("\u0000");
    return Object.freeze({ a: left, b: right });
  }).sort((left, right) => `${left.a}\u0000${left.b}`.localeCompare(`${right.a}\u0000${right.b}`)));
  return Object.freeze({ boundaryMask, adjacencyPairs });
}

function strategyHashInputs(set, usedK1Dependencies) {
  return {
    version: "worldgen45-gate-i-v1",
    resourceId: set.definition.id,
    ...(set.definition.definitionHash ? { resourceDefinitionHash: set.definition.definitionHash } : {}),
    strategy: set.strategy,
    canonicalArchetypes: set.archetypes,
    effectiveEnvironmentalFields: set.effectiveFields.map(field => ({
      requestedResource: field.requestedResource,
      resolvedResource: field.resolvedResource,
      kind: field.kind,
      fieldDefinitionHash: field.fieldDefinitionHash,
      environmentalFieldHash: field.environmentalFieldHash
    })),
    canonicalBounds: set.bounds,
    worldSeed: set.worldSeed,
    regionIdentity: set.regionIdentity,
    regionIdentityHash: set.regionIdentityHash,
    ...(set.macroIdentity ? { macroLandmass: set.macroIdentity } : {}),
    ...(usedK1Dependencies.length ? {
      k1: {
        dependencies: usedK1Dependencies,
        identityHash: set.k1Identity
      }
    } : {}),
    ...(set.settlementIntent ? {
      settlementIntent: {
        definitionHash: set.settlementIntent.definitionHash,
        settlementIntentHash: set.settlementIntent.settlementIntentHash,
        computedIntentHash: set.settlementIntent.computedIntentHash
      }
    } : {})
  };
}

export class BiomeArchitectureSet {
  constructor(options = {}) {
    const sourceDefinition = options.definition || options;
    const definition = normalizeDefinition(sourceDefinition);
    const environmentalFields = options.environmentalFields ?? options.fields;
    const macroLandmass = options.macroLandmass ?? options.landmass;
    const k1 = options.k1 ?? options.primaryNaturalFeatures ?? options.primaryNaturalFeatureSet ?? options.primaryNaturalFeatureMap;
    const host = normalizeWorldOptions(definition, options, environmentalFields, macroLandmass, k1);
    const resolvedFields = resolveDeclaredFields(environmentalFields, definition.fields);
    const fieldMap = resourceFieldMap(resolvedFields);
    const resolvedStrategyFields = resolveStrategyFields(definition.strategy, resolvedFields, fieldMap, definition);
    const strategyEntry = BIOME_ARCHITECTURE_STRATEGY_REGISTRY.resolve(definition.strategy);
    const requiredK1 = strategyEntry.requiredK1Fields;
    if (requiredK1.length && !k1) fail("$k1", `${definition.strategy}にはK1 read-only inputが必要です`);
    if (definition.strategy === "island-zonation" && !macroLandmass) fail("$macroLandmass", "island-zonationにはMacro Landmass formal outputが必要です");
    if (macroLandmass?.bounds && !boundsContains(macroLandmass.bounds, host.bounds)) fail("$macroLandmass.bounds", "architecture canonical boundsを包含する必要があります");
    if (k1?.bounds && !boundsContains(k1.bounds, host.bounds)) fail("$k1.bounds", "architecture canonical boundsを包含する必要があります");
    const macroIdentity = definition.strategy === "island-zonation" ? normalizeMacroIdentity(macroLandmass) : null;
    const settlementIntent = definition.strategy === "settlement-gradient"
      ? normalizeCanonicalSettlementIntent(options.settlementIntent, host.bounds, {
        minAnchors: 1,
        anchorIdPattern: SAFE_ID
      })
      : null;
    const requiredKinds = strategyEntry.requiredEnvironmentalKinds;
    const fieldsByKindMap = resolvedStrategyFields.byKind;
    const selectedByKind = new Map(requiredKinds.map(kind => [kind, fieldsByKindMap.get(kind)[0]]));
    this.definition = definition;
    this.id = definition.id;
    this.strategy = definition.strategy;
    this.archetypes = definition.archetypes;
    this.fields = definition.fields;
    this.resolvedFields = Object.freeze(resolvedFields);
    this.effectiveFields = resolvedStrategyFields.effectiveFields;
    this.predicateFields = resolvedStrategyFields.predicateFields;
    this.resolvedFieldByResource = fieldMap;
    this.fieldsByKind = selectedByKind;
    this.hybridFields = resolvedStrategyFields.hybridFields;
    this.macroLandmass = macroLandmass || null;
    this.macroIdentity = macroIdentity;
    this.k1 = k1 || null;
    this.k1Dependencies = requiredK1;
    this.k1Identity = requiredK1.length ? resolveK1Identity(k1) : null;
    this.settlementIntent = settlementIntent;
    this.bounds = host.bounds;
    this.worldSeed = host.worldSeed;
    this.regionIdentity = host.regionIdentity;
    this.regionIdentityHash = host.regionIdentityHash;
    this.maxMemoryBytes = host.maxMemoryBytes;
    this.maxOutputCells = host.maxOutputCells;
    this.maxWork = host.maxWork;
    this.strategyEntry = strategyEntry;
    const spatialSeed = combineSeed(this.worldSeed, this.regionIdentityHash, this.strategy);
    const radialAngle = stableUnit(spatialSeed, "radial-angle") * Math.PI * 2;
    this.radialCenter = Object.freeze({
      x: this.bounds.x + this.bounds.width * (0.35 + stableUnit(spatialSeed, "radial-x") * 0.3),
      y: this.bounds.y + this.bounds.height * (0.35 + stableUnit(spatialSeed, "radial-y") * 0.3)
    });
    this.radialRadius = Math.max(1, Math.hypot(this.bounds.width, this.bounds.height) * 0.65);
    this.linearAxis = Object.freeze({ x: Math.cos(radialAngle), y: Math.sin(radialAngle) });
    const corners = [
      [this.bounds.x, this.bounds.y],
      [this.bounds.x + this.bounds.width - 1, this.bounds.y],
      [this.bounds.x, this.bounds.y + this.bounds.height - 1],
      [this.bounds.x + this.bounds.width - 1, this.bounds.y + this.bounds.height - 1]
    ].map(([x, y]) => x * this.linearAxis.x + y * this.linearAxis.y);
    this.linearProjectionMin = Math.min(...corners);
    this.linearProjectionMax = Math.max(...corners);
    this.settlementRadius = settlementIntent ? Math.max(1, Math.hypot(host.bounds.width, host.bounds.height) * 0.7) : 1;
    const identity = strategyHashInputs(this, requiredK1);
    this.definitionHash = hashValue("biome-architecture-definition", identity);
    this.biomeArchitectureHash = hashValue("biome-architecture", { definitionHash: this.definitionHash, strategy: this.strategy });
    this.preflight = estimateBiomeArchitectureWorkUpperBound({
      strategy: this.strategy,
      bounds: this.bounds,
      archetypes: this.archetypes,
      resolvedFields,
      predicateCount: this.archetypes.reduce((sum, archetype) => sum + archetype.predicates.length, 0),
      k1Dependencies: requiredK1,
      settlementIntent,
      macro: macroIdentity
    });
    if (this.preflight.cells > this.maxOutputCells) fail("$biomeArchitecture.preflight", `output cell数が上限を超えています: ${this.preflight.cells} > ${this.maxOutputCells}`);
    if (this.preflight.memoryUpperBound > this.maxMemoryBytes) fail("$biomeArchitecture.preflight", `memory upper boundが上限を超えています: ${this.preflight.memoryUpperBound} > ${this.maxMemoryBytes}`);
    if (this.preflight.workUpperBound > this.maxWork) fail("$biomeArchitecture.preflight", `work upper boundが上限を超えています: ${this.preflight.workUpperBound} > ${this.maxWork}`);
    Object.freeze(this);
  }

  _preflightFor(bounds) {
    const predicateCount = this.archetypes.reduce((sum, archetype) => sum + archetype.predicates.length, 0);
    const result = estimateBiomeArchitectureWorkUpperBound({
      strategy: this.strategy,
      bounds,
      archetypes: this.archetypes,
      resolvedFields: this.resolvedFields,
      predicateCount,
      k1Dependencies: this.k1Dependencies,
      settlementIntent: this.settlementIntent,
      macro: this.macroIdentity
    });
    if (result.cells > this.maxOutputCells) fail("$biomeArchitecture.preflight", `output cell数が上限を超えています: ${result.cells} > ${this.maxOutputCells}`);
    if (result.memoryUpperBound > this.maxMemoryBytes) fail("$biomeArchitecture.preflight", `memory upper boundが上限を超えています: ${result.memoryUpperBound} > ${this.maxMemoryBytes}`);
    if (result.workUpperBound > this.maxWork) fail("$biomeArchitecture.preflight", `work upper boundが上限を超えています: ${result.workUpperBound} > ${this.maxWork}`);
    return result;
  }

  _generate(boundsValue = this.bounds) {
    const bounds = normalizeWorldgen45Bounds(boundsValue, "$biomeArchitecture.generationBounds");
    if (!boundsContains(this.bounds, bounds)) fail("$biomeArchitecture.generationBounds", "canonical bounds外です");
    const preflight = this._preflightFor(bounds);
    const k1State = normalizeK1Rasters(this.k1, this.k1Dependencies, bounds);
    const scratch = scratchLengths(this.strategy);
    const ctx = {
      worldSeed: this.worldSeed,
      regionIdentity: this.regionIdentity,
      bounds,
      archetypes: this.archetypes,
      fieldByResource: this.resolvedFieldByResource,
      fieldsByKind: this.fieldsByKind,
      hybridFields: this.hybridFields,
      macro: this.macroLandmass ? { source: this.macroLandmass } : null,
      k1Rasters: k1State.rasters,
      settlementIntent: this.settlementIntent,
      radialCenter: this.radialCenter,
      radialRadius: this.radialRadius,
      linearAxis: this.linearAxis,
      linearProjectionMin: this.linearProjectionMin,
      linearProjectionMax: this.linearProjectionMax,
      settlementRadius: this.settlementRadius,
      strategyScratch: new Float64Array(scratch.strategy),
      siteScratch: new Float64Array(scratch.site),
      work: {
        fieldReads: 0,
        predicateEvaluations: 0,
        strategyEvaluations: 0,
        archetypeEvaluations: 0,
        weightedSelections: 0,
        boundaryNeighborChecks: 0,
        hashUnits: 0,
        voronoiDistanceChecks: 0,
        settlementDistanceChecks: 0,
        k1Reads: 0,
        macroLandmassReads: 0
      }
    };
    const cells = bounds.width * bounds.height;
    const data = new Uint8Array(cells);
    for (let y = bounds.y; y < bounds.y + bounds.height; y++) for (let x = bounds.x; x < bounds.x + bounds.width; x++) {
      const index = (y - bounds.y) * bounds.width + x - bounds.x;
      ctx.work.strategyEvaluations += 1;
      const selector = this.strategyEntry.execute(ctx, x, y);
      ctx.strategyScratch[0] = selector;
      const archetype = selectArchetype(ctx, selector, x, y);
      data[index] = this.archetypes.indexOf(archetype);
    }
    const boundary = adjacencyAndBoundary(data, bounds, this.archetypes, ctx.work);
    const archetypeTable = Object.freeze(this.archetypes.map((archetype, index) => Object.freeze({
      index,
      id: archetype.id,
      biome: archetype.biome,
      ...(archetype.pipeline ? { pipeline: archetype.pipeline } : {}),
      weight: archetype.weight,
      priority: archetype.priority
    })));
    const raster = hashRaster(this.biomeArchitectureHash, data, boundary.boundaryMask, boundary.adjacencyPairs);
    ctx.work.hashUnits = raster.units;
    const workObserved = Object.freeze({ ...ctx.work });
    const observedTotal = Object.values(workObserved).reduce((sum, value) => sum + value, 0);
    for (const [key, observed] of Object.entries(workObserved)) if (observed > preflight.work[key]) fail("$biomeArchitecture.work", `${key}がupper boundを超えました: ${observed} > ${preflight.work[key]}`);
    if (observedTotal > preflight.workUpperBound) fail("$biomeArchitecture.work", `observed workがupper boundを超えました: ${observedTotal} > ${preflight.workUpperBound}`);
    const metadataBytes = categoryMetadataBytes(this.archetypes, boundary.adjacencyPairs.length);
    const memoryBreakdown = Object.freeze({
      categoricalRasterBytes: data.byteLength,
      boundaryMaskBytes: boundary.boundaryMask.byteLength,
      strategyScratchBytes: ctx.strategyScratch.byteLength,
      siteAnchorScratchBytes: ctx.siteScratch.byteLength,
      categoryMetadataBytes: metadataBytes,
      canonicalCloneBytes: data.byteLength + boundary.boundaryMask.byteLength,
      cropOwnershipBytes: (data.byteLength + boundary.boundaryMask.byteLength) * 2,
      hashScratchBytes: 256,
      upstreamSnapshotBytes: k1State.bytes
    });
    const memoryEstimateBytes = Object.values(memoryBreakdown).reduce((sum, value) => sum + value, 0);
    if (memoryEstimateBytes > preflight.memoryUpperBound) fail("$biomeArchitecture.memory", `memory estimateがpreflight upper boundを超えました: ${memoryEstimateBytes} > ${preflight.memoryUpperBound}`);
    const provenance = Object.freeze({
      gate: "I",
      layer: "biome-architecture",
      version: "worldgen45-gate-i-v1",
      hostOwnedStrategy: true,
      globalCoordinates: true,
      canonicalBounds: this.bounds,
      regionIdentity: this.regionIdentity,
      declaredEnvironmentalFields: Object.freeze(this.resolvedFields.map(field => Object.freeze({
        requestedResource: field.requestedResource,
        resolvedResource: field.resolvedResource,
        kind: field.kind,
        fieldDefinitionHash: field.fieldDefinitionHash,
        environmentalFieldHash: field.environmentalFieldHash
      }))),
      effectiveEnvironmentalFields: Object.freeze(this.effectiveFields.map(field => Object.freeze({
        requestedResource: field.requestedResource,
        resolvedResource: field.resolvedResource,
        kind: field.kind,
        fieldDefinitionHash: field.fieldDefinitionHash,
        environmentalFieldHash: field.environmentalFieldHash
      }))),
      ...(this.macroIdentity ? { macroLandmass: this.macroIdentity } : {}),
      ...(this.k1Dependencies.length ? { k1: Object.freeze({ readOnly: true, dependencies: this.k1Dependencies, identityHash: this.k1Identity }) } : {}),
      ...(this.settlementIntent ? { settlementIntent: Object.freeze({ readOnly: true, settlementIntentHash: this.settlementIntent.settlementIntentHash }) } : {})
    });
    const payload = {
      bounds,
      width: bounds.width,
      height: bounds.height,
      data,
      boundaryMask: boundary.boundaryMask,
      cellMetadataKeys: Object.freeze(["boundaryMask"]),
      categories: archetypeTable,
      categoryTable: archetypeTable,
      archetypeTable,
      biomeIds: Object.freeze(this.archetypes.map(archetype => archetype.biome)),
      adjacencyPairs: boundary.adjacencyPairs,
      stableAdjacencyBiomePairs: boundary.adjacencyPairs,
      boundaryRule: "4-neighbor-canonical",
      boundaryMetadataScope: "canonical-assignment",
      adjacencyPairsScope: "canonical-assignment",
      strategy: this.strategy,
      strategyVersion: "worldgen45-gate-i-v1",
      fidelityEvidence: this.strategyEntry.fidelity,
      strategyParameters: Object.freeze({
        requiredEnvironmentalKinds: this.strategyEntry.requiredEnvironmentalKinds,
        requiredK1Fields: this.strategyEntry.requiredK1Fields,
        requiresSettlementIntent: this.strategyEntry.requiresSettlementIntent,
        ...(this.strategy === "voronoi-ecology" ? { siteSpacing: 16, coordinatePolicy: "global-canonical" } : {}),
        ...(this.strategy === "patch-mosaic" ? { patchSize: 12, coordinatePolicy: "global-canonical" } : {}),
        ...(this.strategy === "nested-biomes" ? { coarseSize: 32, fineSize: 8, coordinatePolicy: "global-canonical" } : {}),
        ...(this.strategy === "radial-ecology" ? { center: this.radialCenter, radius: this.radialRadius, coordinatePolicy: "canonical-region-identity" } : {}),
        ...(this.strategy === "linear-succession" ? { axis: this.linearAxis, coordinatePolicy: "canonical-region-identity" } : {}),
        ...(this.strategy === "settlement-gradient" ? { anchorCount: this.settlementIntent.anchors.length, coordinatePolicy: "settlement-intent-canonical" } : {})
      }),
      definitionHash: this.definitionHash,
      biomeArchitectureHash: this.biomeArchitectureHash,
      rasterHash: raster.hash,
      provenance,
      work: Object.freeze({ observed: workObserved, upperBound: preflight.work, observedTotal, upperBoundTotal: preflight.workUpperBound }),
      workUpperBound: preflight.workUpperBound,
      memoryEstimateBytes,
      memoryUpperBound: preflight.memoryUpperBound,
      memoryBreakdown,
      preflight: Object.freeze({
        cells: preflight.cells,
        workUpperBound: preflight.workUpperBound,
        memoryUpperBound: preflight.memoryUpperBound,
        memoryBreakdown: preflight.memory
      })
    };
    return createTypedValue("categorical-field", payload, { path: "$biomeArchitecture.materialize" });
  }

  materialize(boundsValue = this.bounds) {
    const target = normalizeWorldgen45Bounds(boundsValue, "$biomeArchitecture.materialize.bounds");
    if (!boundsContains(this.bounds, target)) fail("$biomeArchitecture.materialize.bounds", "canonical bounds外です");
    return this.createFixedMap({ cacheLimit: Infinity }).get(target);
  }

  createFixedMap(options = {}) {
    return new BiomeArchitectureMap(this, "fixed", options);
  }

  createChunkedMap(options = {}) {
    return new BiomeArchitectureMap(this, "chunked", options);
  }

  createFixed(options = {}) {
    return this.createFixedMap(options);
  }

  createChunked(options = {}) {
    return this.createChunkedMap(options);
  }
}

export class BiomeArchitectureMap {
  constructor(set, backend, options = {}) {
    if (!(set instanceof BiomeArchitectureSet)) fail("$biomeArchitecture.map", "BiomeArchitectureSetが必要です");
    if (!["fixed", "chunked"].includes(backend)) fail("$biomeArchitecture.map.backend", "fixedまたはchunkedが必要です");
    this.set = set;
    this.mode = backend;
    this.backend = backend;
    this.bounds = set.bounds;
    this.regionBounds = set.bounds;
    this.canonicalStrategy = "finite-single-window";
    const mapOptions = {
      ...options,
      bounds: set.bounds,
      regionBounds: set.bounds,
      canonicalBounds: set.bounds,
      canonicalStrategy: "finite-single-window",
      valueType: "categorical-field",
      worldSeed: set.worldSeed,
      regionId: set.regionIdentity,
      regionIdentityHash: set.regionIdentityHash,
      pipelineId: "biome-architecture-gate-i",
      pipelineIdentityHash: set.biomeArchitectureHash,
      definitionHash: set.definitionHash,
      environmentalFieldHash: hashValue("gate-i-fields", set.effectiveFields.map(field => field.environmentalFieldHash)),
      fieldDefinitionHash: hashValue("gate-i-field-definitions", set.effectiveFields.map(field => field.fieldDefinitionHash)),
      nodeId: `biome-architecture-${set.strategy}`,
      maxMemoryBytes: options.maxMemoryBytes ?? set.maxMemoryBytes,
      maxOutputCells: options.maxOutputCells ?? set.maxOutputCells,
      generate: invocation => set._generate(invocation.generationBounds || invocation.bounds || set.bounds)
    };
    this._map = backend === "fixed"
      ? createFixedGeographyMap(mapOptions)
      : createChunkedGeographyMap({ ...mapOptions, chunkSize: options.chunkSize, cacheLimit: options.cacheLimit });
  }

  get(requestedBounds = this.bounds) {
    return this._map.get(requestedBounds);
  }

  getValue(requestedBounds = this.bounds) {
    return this.get(requestedBounds);
  }

  getChunk(chunkX, chunkY) {
    if (this.mode !== "chunked") fail("$biomeArchitecture.map", "fixed mapにはchunk取得がありません");
    return this._map.getChunk(chunkX, chunkY);
  }

  ensureRegion(requestedBounds = this.bounds) {
    return this.get(requestedBounds);
  }

  valueAt(x, y) {
    return this._map.valueAt(x, y);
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

export function createBiomeArchitectureSet(definitionOrOptions = {}, options = {}) {
  const definition = definitionOrOptions?.definition || definitionOrOptions;
  const merged = definitionOrOptions?.definition
    ? { ...definitionOrOptions, ...options }
    : { ...options, definition };
  return new BiomeArchitectureSet(merged);
}

export const createFormalBiomeArchitecture = createBiomeArchitectureSet;
export const createBiomeArchitectureExecution = createBiomeArchitectureSet;

export function materializeBiomeAssignment(definitionOrOptions = {}, options = {}) {
  const set = createBiomeArchitectureSet(definitionOrOptions, options);
  return set.materialize(options.bounds || set.bounds);
}

export function biomeArchitectureStrategyFidelity(strategy) {
  if (!STRATEGY_SET.has(strategy)) fail("$strategy", `formal strategyではありません: ${String(strategy)}`);
  return STRATEGY_FIDELITY[strategy];
}
