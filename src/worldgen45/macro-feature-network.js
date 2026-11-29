import {
  MOD3_LIMITS,
  SECONDARY_ALLOWED_SOURCE_TYPES,
  SECONDARY_CONSTRAINT_KEYS,
  SECONDARY_DEPENDENCY_CONTRACT,
  SECONDARY_SOURCE_CARDINALITY,
  SECONDARY_FEATURE_ALGORITHM_POLICY,
  SECONDARY_FEATURE_KINDS
} from "../mods3/constants.js";
import {
  combineSeed,
  createIncrementalHash32,
  hashText32,
  stableStringify
} from "../mods3/hash.js";
import {
  boundsContains,
  createCanonicalWindowCache,
  normalizeWorldgen45Bounds,
  sameBounds
} from "./canonical-window.js";
import { createChunkedGeographyMap } from "./chunked-geography-map.js";
import { createFixedGeographyMap } from "./fixed-geography-map.js";
import { createTypedValue, isTypedValue } from "./types.js";
import { runDelaunayV2 } from './delaunay-v2.js';
import { K2_SEMANTIC_INPUT_IDENTITY_V2, validateK2SemanticInputIdentityVersion, projectK1SemanticInputPayload } from './k2-semantic-input.js';

export const SECONDARY_FEATURE_SET_KIND = "secondary-features";
export const SECONDARY_FEATURE_VERSION = "worldgen45-k2-v1";
export const SECONDARY_FEATURE_VERSION_V2 = "worldgen45-k2-geometry-v2";
export const SECONDARY_FEATURE_NETWORK_POLICY = SECONDARY_FEATURE_ALGORITHM_POLICY;

const SAFE_ID = /^[a-z0-9][a-z0-9_-]{0,63}$/;
const SAFE_REFERENCE = /^[A-Za-z0-9_.:-]{1,256}$/;
const DOWNSTREAM_TOKENS = [
  "road", "route", "infrastructure", "settlementgraph", "connectiongraph",
  "secondary", "gameplay", "enemy", "spawn", "damage", "script", "callback"
];
const NEIGHBORS_4 = Object.freeze([
  Object.freeze([-1, 0]),
  Object.freeze([0, -1]),
  Object.freeze([1, 0]),
  Object.freeze([0, 1])
]);
const DEFAULTS = Object.freeze({
  maxAnchors: MOD3_LIMITS.worldgen45.secondaryFeatureAnchors,
  maxCandidateEdges: MOD3_LIMITS.worldgen45.secondaryCandidateEdges,
  maxExtraEdges: 64,
  maxFeatures: MOD3_LIMITS.worldgen45.maxOutputCells,
  maxPathLength: MOD3_LIMITS.worldgen45.secondaryPathLength,
  maxRepairAttempts: 8,
  maxMemoryBytes: MOD3_LIMITS.worldgen45.maxMemoryBytes,
  maxOutputCells: MOD3_LIMITS.worldgen45.maxOutputCells,
  maxWork: MOD3_LIMITS.worldgen45.budgetValue,
  extraEdgeRatio: 0.35,
  landWater: "land-only",
  regionBoundary: "allow"
});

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

function safeReference(value, path) {
  if (typeof value !== "string" || !SAFE_REFERENCE.test(value)) fail(path, "安全なresource referenceが必要です");
  return value;
}

function safeId(value, path) {
  if (typeof value !== "string" || !SAFE_ID.test(value)) fail(path, "安全な小文字IDが必要です");
  return value;
}

function hashValue(prefix, value) {
  return `${prefix}-${hashText32(stableStringify(value)).toString(16).padStart(8, "0")}`;
}

function containsExecutable(value, path = "$value", seen = new WeakSet()) {
  if (typeof value === "function" || typeof value === "symbol" || typeof value === "bigint") {
    fail(path, "宣言に実行可能な値を格納できません");
  }
  if (value === undefined) fail(path, "宣言にundefinedを格納できません");
  if (!value || typeof value !== "object" || ArrayBuffer.isView(value)) return;
  if (seen.has(value)) fail(path, "循環参照があります");
  seen.add(value);
  if (!Array.isArray(value) && !isPlainObject(value)) fail(path, "宣言にはplain objectだけを使用できます");
  for (const [key, child] of Object.entries(value)) containsExecutable(child, `${path}.${key}`, seen);
  seen.delete(value);
}

function normalizeTypedReference(value, path, expectedTypes = SECONDARY_ALLOWED_SOURCE_TYPES) {
  if (!isPlainObject(value)) fail(path, "typed resource referenceが必要です");
  const keys = Object.keys(value);
  const allowedKeys = value.type === "macroFeatureNetwork" ? ["type", "resource", "stage"] : ["type", "resource"];
  if (keys.some(key => !allowedKeys.includes(key))) fail(path, "未対応のreference項目があります");
  if (!expectedTypes.includes(value.type)) fail(`${path}.type`, `${expectedTypes.join("・")}だけを受け付けます`);
  if (value.type === "macroFeatureNetwork" && value.stage !== "primary") {
    fail(`${path}.stage`, "K2のmacroFeatureNetwork sourceはprimaryである必要があります");
  }
  return Object.freeze({
    type: value.type,
    resource: safeReference(value.resource, `${path}.resource`),
    ...(value.type === "macroFeatureNetwork" ? { stage: "primary" } : {})
  });
}

function validateSecondarySourceCardinality(sources, path) {
  for (const [type, contract] of Object.entries(SECONDARY_SOURCE_CARDINALITY)) {
    const count = sources.filter(source => source.type === type).length;
    if (count < contract.min || count > contract.max) {
      const expected = contract.min === contract.max
        ? `exactly ${contract.min}`
        : `${contract.min}〜${contract.max}`;
      fail(path, `${type} sourceは${expected}件が必要です（actual: ${count}）`);
    }
  }
}

function normalizeAlgorithmReference(value, path) {
  if (!isPlainObject(value)) fail(path, "algorithmはtyped resource referenceが必要です");
  const keys = Object.keys(value);
  if (keys.some(key => !["type", "resource"].includes(key))) fail(path, "algorithm declarationに未対応項目があります");
  if (!["algorithmKernel", "algorithmPipeline"].includes(value.type)) fail(`${path}.type`, "algorithmKernelまたはalgorithmPipelineが必要です");
  return Object.freeze({ type: value.type, resource: safeReference(value.resource, `${path}.resource`) });
}

function integerLimit(value, path, minimum, maximum, fallback) {
  if (value === undefined) return fallback;
  if (!Number.isInteger(value) || value < minimum || value > maximum) fail(path, `${minimum}〜${maximum}の整数が必要です`);
  return value;
}

function normalizeSecondaryConstraints(value, path = "$secondary.constraints") {
  if (value !== undefined && !isPlainObject(value)) fail(path, "constraints objectが必要です");
  const source = value || {};
  for (const key of Object.keys(source)) if (!SECONDARY_CONSTRAINT_KEYS.includes(key)) fail(`${path}.${key}`, "K2では未対応のconstraintです");
  const normalized = {
    maxAnchors: integerLimit(source.maxAnchors, `${path}.maxAnchors`, 0, DEFAULTS.maxAnchors, DEFAULTS.maxAnchors),
    maxCandidateEdges: integerLimit(source.maxCandidateEdges, `${path}.maxCandidateEdges`, 1, DEFAULTS.maxCandidateEdges, DEFAULTS.maxCandidateEdges),
    maxExtraEdges: integerLimit(source.maxExtraEdges, `${path}.maxExtraEdges`, 0, MOD3_LIMITS.worldgen45.secondaryExtraEdges, DEFAULTS.maxExtraEdges),
    maxFeatures: integerLimit(source.maxFeatures, `${path}.maxFeatures`, 1, MOD3_LIMITS.worldgen45.maxOutputCells, DEFAULTS.maxFeatures),
    maxPathLength: integerLimit(source.maxPathLength, `${path}.maxPathLength`, 1, MOD3_LIMITS.worldgen45.secondaryPathLength, DEFAULTS.maxPathLength),
    maxRepairAttempts: integerLimit(source.maxRepairAttempts, `${path}.maxRepairAttempts`, 0, MOD3_LIMITS.worldgen45.secondaryRepairAttempts, DEFAULTS.maxRepairAttempts),
    maxMemoryBytes: integerLimit(source.maxMemoryBytes, `${path}.maxMemoryBytes`, 1, MOD3_LIMITS.worldgen45.maxMemoryBytes, DEFAULTS.maxMemoryBytes),
    maxOutputCells: integerLimit(source.maxOutputCells, `${path}.maxOutputCells`, 1, MOD3_LIMITS.worldgen45.maxOutputCells, DEFAULTS.maxOutputCells),
    maxWork: integerLimit(source.maxWork, `${path}.maxWork`, 1, MOD3_LIMITS.worldgen45.budgetValue, DEFAULTS.maxWork),
    extraEdgeRatio: source.extraEdgeRatio === undefined ? DEFAULTS.extraEdgeRatio : finiteNumber(source.extraEdgeRatio, `${path}.extraEdgeRatio`),
    landWater: source.landWater === undefined ? DEFAULTS.landWater : source.landWater,
    regionBoundary: source.regionBoundary === undefined ? DEFAULTS.regionBoundary : source.regionBoundary
  };
  if (normalized.extraEdgeRatio < 0 || normalized.extraEdgeRatio > 1) fail(`${path}.extraEdgeRatio`, "0〜1の値が必要です");
  if (normalized.landWater !== "land-only") fail(`${path}.landWater`, "K2はland-onlyだけを受け付けます");
  if (normalized.regionBoundary !== "allow") fail(`${path}.regionBoundary`, "K2はallowだけを受け付けます");
  return Object.freeze(normalized);
}

const RESOURCE_METADATA_KEYS = new Set([
  "name", "description", "tags", "packId", "localId", "resourceType", "packFeatures",
  "minimumRuntime", "canonicalDefinition", "semanticRoles", "traits", "usage", "reuseScope", "realm", "shareGroup"
]);

function normalizeDefinition(source, { requireSources = false } = {}) {
  if (!isPlainObject(source)) fail("$macroFeatureNetwork", "objectが必要です");
  containsExecutable(source, "$macroFeatureNetwork");
  const allowed = new Set(["id", "stage", "kind", "sources", "algorithm", "constraints", "protectedConnectors", "definitionHash", ...RESOURCE_METADATA_KEYS]);
  for (const key of Object.keys(source)) if (!allowed.has(key)) fail(`$macroFeatureNetwork.${key}`, "K2では未対応です");
  const kind = String(source.kind || "");
  if (!SECONDARY_FEATURE_KINDS.includes(kind)) fail("$macroFeatureNetwork.kind", `exact K2 kindが必要です: ${kind}`);
  if (source.stage !== undefined && source.stage !== "secondary") fail("$macroFeatureNetwork.stage", "K2はsecondaryだけを受け付けます");
  const id = source.id === undefined ? `${kind}-network` : safeReference(source.id, "$macroFeatureNetwork.id");
  const hasSources = Object.prototype.hasOwnProperty.call(source, "sources");
  if (requireSources && !hasSources) fail("$macroFeatureNetwork.sources", "formal dependency sourcesが必要です");
  if (hasSources && (!Array.isArray(source.sources) || source.sources.length < 1 || source.sources.length > MOD3_LIMITS.worldgen45.references)) {
    fail("$macroFeatureNetwork.sources", "1〜64件のK2 sourceが必要です");
  }
  const sources = (source.sources || []).map((entry, index) => normalizeTypedReference(entry, `$macroFeatureNetwork.sources[${index}]`));
  const sourceKeys = new Set();
  for (const [index, entry] of sources.entries()) {
    const key = `${entry.type}:${entry.resource}`;
    if (sourceKeys.has(key)) fail(`$macroFeatureNetwork.sources[${index}]`, "sourceが重複しています");
    sourceKeys.add(key);
  }
  if (hasSources) validateSecondarySourceCardinality(sources, "$macroFeatureNetwork.sources");
  if (requireSources && !sources.some(sourceEntry => sourceEntry.type === SECONDARY_DEPENDENCY_CONTRACT.requiredSources[0].type)) {
    fail("$macroFeatureNetwork.sources", "biomeArchitecture sourceが必要です");
  }
  const ownerPackId = typeof source.packId === "string" && source.packId
    ? source.packId
    : String(id).includes(":") ? String(id).split(":", 1)[0] : null;
  const resourceIdentity = value => {
    const reference = String(value);
    return reference.includes(":") || !ownerPackId ? reference : `${ownerPackId}:${reference}`;
  };
  if (sources.some(sourceEntry => sourceEntry.type === "macroFeatureNetwork"
    && resourceIdentity(sourceEntry.resource) === resourceIdentity(id))) {
    fail("$macroFeatureNetwork.sources", "secondary networkは自分自身をsourceにできません");
  }
  const algorithm = source.algorithm === undefined ? null : normalizeAlgorithmReference(source.algorithm, "$macroFeatureNetwork.algorithm");
  const connectors = normalizeProtectedConnectors(source.protectedConnectors, "$macroFeatureNetwork.protectedConnectors");
  return Object.freeze({
    id,
    stage: "secondary",
    kind,
    sources: Object.freeze([...sources].sort((left, right) => `${left.type}:${left.resource}`.localeCompare(`${right.type}:${right.resource}`))),
    ...(algorithm ? { algorithm } : {}),
    constraints: normalizeSecondaryConstraints(source.constraints),
    protectedConnectors: connectors,
    ...(typeof source.definitionHash === "string" && source.definitionHash ? { resourceDefinitionHash: source.definitionHash } : {})
  });
}

function normalizeProtectedConnectors(value, path) {
  if (value === undefined) return Object.freeze([]);
  if (!Array.isArray(value) || value.length > 64) fail(path, "protectedConnectorsは64件以下の配列が必要です");
  const ids = new Set();
  const result = value.map((connector, index) => {
    const connectorPath = `${path}[${index}]`;
    if (!isPlainObject(connector)) fail(connectorPath, "connector objectが必要です");
    if (Object.keys(connector).some(key => !["id", "points"].includes(key))) fail(connectorPath, "未対応のconnector項目があります");
    const id = safeId(connector.id, `${connectorPath}.id`);
    if (ids.has(id)) fail(`${connectorPath}.id`, "connector IDが重複しています");
    ids.add(id);
    const points = connector.points === undefined ? [] : connector.points;
    if (!Array.isArray(points) || points.length > MOD3_LIMITS.worldgen45.connectorPoints) fail(`${connectorPath}.points`, "connector pointsの上限を超えています");
    const normalizedPoints = points.map((point, pointIndex) => {
      if (!Array.isArray(point) || point.length !== 2 || !Number.isInteger(point[0]) || !Number.isInteger(point[1])) {
        fail(`${connectorPath}.points[${pointIndex}]`, "world-coordinate整数[x,y]が必要です");
      }
      return Object.freeze({ x: point[0], y: point[1] });
    });
    return Object.freeze({ id, points: Object.freeze(normalizedPoints) });
  });
  return Object.freeze(result.sort((left, right) => left.id.localeCompare(right.id)));
}

export function assertSecondaryFeatureDefinition(definition, { requireSources = false } = {}) {
  normalizeDefinition(definition, { requireSources });
  return true;
}

function sourceBounds(value) {
  if (!value) return null;
  if (isTypedValue(value)) return value.value?.bounds || null;
  if (value.type && isPlainObject(value.value) && value.value.bounds) return value.value.bounds;
  return value.canonicalBounds || value.bounds || value.set?.bounds || null;
}

function canonicalBoundsHint(definition, options, settlementIntent, biomeArchitecture, ecotone, k1) {
  const candidate = options.canonicalBounds
    ?? definition.bounds
    ?? options.bounds
    ?? sourceBounds(settlementIntent)
    ?? sourceBounds(biomeArchitecture)
    ?? sourceBounds(ecotone)
    ?? sourceBounds(k1);
  if (!candidate) fail("$secondary.canonicalBounds", "canonical boundsが必要です");
  return normalizeWorldgen45Bounds(candidate, "$secondary.canonicalBounds");
}

function normalizeSettlementIntent(value, bounds) {
  if (!isPlainObject(value) || value.type !== "settlement-intent") fail("$settlementIntent", "current canonical settlement-intent representationだけを受け付けます");
  const allowed = new Set(["type", "bounds", "anchors", "definitionHash", "settlementIntentHash", "computedDefinitionHash", "computedIntentHash"]);
  for (const key of Object.keys(value)) if (!allowed.has(key)) fail(`$settlementIntent.${key}`, "K2はdownstream/producer拡張を受け付けません");
  const intentBounds = normalizeWorldgen45Bounds(value.bounds, "$settlementIntent.bounds");
  // K2 consumes the settlement intent as a semantic sub-region of its canonical
  // bounds; the canonical bounds contain the intent region.
  if (!boundsContains(bounds, intentBounds)) fail("$settlementIntent.bounds", "settlement intent boundsはK2 canonical bounds内に収まる必要があります");
  if (!Array.isArray(value.anchors) || value.anchors.length > MOD3_LIMITS.worldgen45.secondaryFeatureAnchors) fail("$settlementIntent.anchors", "0〜256件のanchorが必要です");
  const ids = new Set();
  const anchors = value.anchors.map((anchor, index) => {
    const path = `$settlementIntent.anchors[${index}]`;
    if (!isPlainObject(anchor)) fail(path, "anchor objectが必要です");
    if (Object.keys(anchor).some(key => !["id", "x", "y", "role", "weight"].includes(key))) fail(path, "未対応のanchor項目があります");
    const id = safeId(anchor.id, `${path}.id`);
    if (ids.has(id)) fail(`${path}.id`, "anchor IDが重複しています");
    ids.add(id);
    const x = finiteNumber(anchor.x, `${path}.x`), y = finiteNumber(anchor.y, `${path}.y`);
    if (x < intentBounds.x || y < intentBounds.y || x >= intentBounds.x + intentBounds.width || y >= intentBounds.y + intentBounds.height) {
      fail(path, "canonical intent bounds内のworld-coordinateが必要です");
    }
    const role = anchor.role === undefined ? "settlement" : safeReference(String(anchor.role), `${path}.role`);
    const normalizedRole = role.toLowerCase();
    if (DOWNSTREAM_TOKENS.some(token => normalizedRole.includes(token))) fail(`${path}.role`, "downstream roleは許可されません");
    const weight = anchor.weight === undefined ? 1 : finiteNumber(anchor.weight, `${path}.weight`);
    if (weight <= 0) fail(`${path}.weight`, "正のweightが必要です");
    return Object.freeze({ id, x, y, role, weight });
  });
  const canonicalById = Object.freeze([...anchors].sort((left, right) => left.id.localeCompare(right.id)));
  const canonical = Object.freeze({ type: "settlement-intent", bounds: intentBounds, anchors: canonicalById });
  const computedDefinitionHash = hashValue("gate-i-settlement-definition", canonical);
  const computedIntentHash = hashValue("gate-i-settlement-intent", { canonical, definitionHash: value.definitionHash ?? null });
  return Object.freeze({
    ...canonical,
    definitionHash: typeof value.definitionHash === "string" && value.definitionHash ? value.definitionHash : computedDefinitionHash,
    settlementIntentHash: typeof value.settlementIntentHash === "string" && value.settlementIntentHash ? value.settlementIntentHash : computedIntentHash,
    computedDefinitionHash: value.computedDefinitionHash || computedDefinitionHash,
    computedIntentHash: value.computedIntentHash || computedIntentHash
  });
}

function canonicalizeAnchors(intent) {
  const anchors = [...intent.anchors].sort((left, right) => left.x - right.x || left.y - right.y || left.id.localeCompare(right.id));
  const unique = [];
  const byCoordinate = new Map();
  const duplicateGroups = [];
  for (const anchor of anchors) {
    const key = `${Object.is(anchor.x, -0) ? 0 : anchor.x}:${Object.is(anchor.y, -0) ? 0 : anchor.y}`;
    const existing = byCoordinate.get(key);
    if (existing) {
      existing.aliasIds.push(anchor.id);
      continue;
    }
    const entry = { ...anchor, aliasIds: [anchor.id] };
    byCoordinate.set(key, entry);
    unique.push(entry);
  }
  for (const entry of unique) if (entry.aliasIds.length > 1) duplicateGroups.push(Object.freeze({ coordinate: { x: entry.x, y: entry.y }, anchorIds: Object.freeze([...entry.aliasIds]) }));
  const normalizedUnique = Object.freeze(unique.map(entry => Object.freeze({
    id: entry.id,
    x: entry.x,
    y: entry.y,
    role: entry.role,
    weight: entry.weight,
    aliasIds: Object.freeze([...entry.aliasIds])
  })));
  return Object.freeze({
    anchors: Object.freeze(anchors),
    uniqueAnchors: normalizedUnique,
    duplicateGroups: Object.freeze(duplicateGroups),
    coordinatePolicy: "world-coordinate-x-y-stable-id"
  });
}

function semanticHashUpdate(hasher, value, seen = new WeakSet()) {
  if (value === null) {
    hasher.updateText("null|");
    return;
  }
  if (value === undefined || typeof value === "function" || typeof value === "symbol") return;
  if (typeof value !== "object") {
    hasher.updateText(`${typeof value}:${String(value)}|`);
    return;
  }
  if (ArrayBuffer.isView(value) && !(value instanceof DataView)) {
    hasher.updateTypedArray(value);
    return;
  }
  if (seen.has(value)) {
    hasher.updateText("cycle|");
    return;
  }
  seen.add(value);
  if (Array.isArray(value)) {
    hasher.updateText(`array:${value.length}|`);
    for (const entry of value) semanticHashUpdate(hasher, entry, seen);
  } else {
    for (const key of Object.keys(value).sort()) {
      if (["_map", "_cache", "cache", "cellAt", "valueAt", "sample", "get", "materialize"].includes(key)) continue;
      hasher.updateText(`key:${key}|`);
      semanticHashUpdate(hasher, value[key], seen);
    }
  }
  seen.delete(value);
}

function semanticPayloadHash(value, { type, secondaryInputIdentityVersion } = {}) {
  const payload = isTypedValue(value)
    ? value.value
    : value?.type && isPlainObject(value.value) ? value.value : null;
  if (!payload) {
    if (secondaryInputIdentityVersion === K2_SEMANTIC_INPUT_IDENTITY_V2 && type === 'k1') throw new TypeError('K2 semantic input v2 requires a materialized typed K1 snapshot');
    return null;
  }
  const hasher = createIncrementalHash32();
  const successor = secondaryInputIdentityVersion === K2_SEMANTIC_INPUT_IDENTITY_V2;
  hasher.updateText(successor ? 'k2-semantic-input-v2|' : "k2-semantic-input|");
  semanticHashUpdate(hasher, successor && type === 'k1' ? projectK1SemanticInputPayload(payload) : payload);
  return `${successor ? 'k2-input-v2' : 'k2-input'}-${hasher.digest().toString(16).padStart(8, "0")}`;
}

function inputIdentity(value, type, fallback, secondaryInputIdentityVersion) {
  const host = value?.set || value;
  const typedPayload = isTypedValue(value) ? value.value : value?.type && isPlainObject(value.value) ? value.value : null;
  const payload = typedPayload || host;
  const identity = {
    type,
    resourceIdentity: host?.resourceIdentity || host?.id || host?.definition?.id || null,
    definitionHash: host?.definitionHash || payload?.definitionHash || null,
    semanticDependencyHash: host?.semanticDependencyHash || payload?.semanticDependencyHash || null,
    semanticPayloadHash: semanticPayloadHash(value, { type, secondaryInputIdentityVersion }),
    ...(type === "biomeArchitecture" ? {
      biomeArchitectureHash: host?.biomeArchitectureHash || payload?.biomeArchitectureHash || null,
      rasterHash: host?.rasterHash || payload?.rasterHash || null
    } : {}),
    ...(type === "ecotone" ? {
      ecotoneDefinitionHash: host?.ecotoneDefinitionHash || payload?.ecotoneDefinitionHash || null,
      ecotonePlanHash: host?.ecotonePlanHash || payload?.ecotonePlanHash || null,
      rasterHash: host?.rasterHash || payload?.rasterHash || null
    } : {}),
    ...(type === "k1" ? {
      primaryNaturalFeatureHash: host?.primaryNaturalFeatureHash || payload?.primaryNaturalFeatureHash || null,
      networkHash: host?.networkHash || payload?.networkHash || null
    } : {})
  };
  const present = Object.fromEntries(Object.entries(identity).filter(([, entry]) => entry !== null && entry !== undefined));
  return Object.keys(present).length > 1 ? present : { type, identity: fallback };
}

function materializeInput(value, bounds, path) {
  if (!value) return null;
  let result;
  if (isTypedValue(value)) result = value;
  else if (value.type && value.value && isPlainObject(value.value)) result = value;
  else if (typeof value.get === "function") result = value.get(bounds);
  else if (typeof value.materialize === "function") result = value.materialize(bounds);
  else if (isTypedValue(value.value)) result = value.value;
  else result = value;
  if (result && typeof result.then === "function") fail(path, "非同期inputは許可されません");
  return result;
}

function payloadOf(value) {
  if (!value) return null;
  if (isTypedValue(value)) return value.value;
  if (value.type && isPlainObject(value.value) && value.value.bounds) return value.value;
  return value;
}

function ensureInputBounds(value, bounds, path) {
  const candidate = sourceBounds(value);
  if (candidate && !boundsContains(candidate, bounds)) fail(`${path}.bounds`, "input boundsがK2 canonical boundsを包含していません");
}

function arrayAt(payload, key, x, y, path) {
  if (!payload || !payload.bounds) return undefined;
  const value = payload?.[key];
  if (!value || typeof value.length !== "number") return undefined;
  const bounds = normalizeWorldgen45Bounds(payload.bounds, `${path}.bounds`);
  if (x < bounds.x || y < bounds.y || x >= bounds.x + bounds.width || y >= bounds.y + bounds.height) fail(path, "source raster bounds外です");
  return value[(y - bounds.y) * bounds.width + x - bounds.x];
}

function nestedArrayAt(payload, key, x, y, path) {
  const nested = payload?.[key];
  if (nested?.value?.data) return arrayAt({ ...nested.value, data: nested.value.data }, "data", x, y, path);
  if (nested?.data) return arrayAt(nested, "data", x, y, path);
  return undefined;
}

function createConstraintReader({ biomeArchitecture, ecotone, k1, bounds }) {
  const biomeValue = materializeInput(biomeArchitecture, bounds, "$biomeArchitecture");
  const biomePayload = payloadOf(biomeValue);
  if (!biomePayload?.bounds || !biomePayload?.data) fail("$biomeArchitecture", "Gate I categorical assignment rasterが必要です");
  ensureInputBounds(biomePayload, bounds, "$biomeArchitecture");
  const categories = biomePayload.categories || biomePayload.categoryTable || biomePayload.archetypeTable || [];
  const biomeAt = (x, y) => {
    const index = Number(arrayAt(biomePayload, "data", x, y, "$biomeArchitecture.data"));
    if (!Number.isInteger(index) || index < 0 || index >= categories.length) fail("$biomeArchitecture.data", `category indexが不正です: ${index}`);
    return String(categories[index]?.biome ?? categories[index]?.biomeResourceId ?? categories[index]?.id ?? index);
  };

  const ecotoneValue = ecotone ? materializeInput(ecotone, bounds, "$ecotone") : null;
  const ecotonePayload = payloadOf(ecotoneValue);
  if (ecotonePayload) ensureInputBounds(ecotonePayload, bounds, "$ecotone");
  const k1Value = k1 ? materializeInput(k1, bounds, "$k1") : null;
  const k1Payload = payloadOf(k1Value);
  if (k1Payload) ensureInputBounds(k1Payload, bounds, "$k1");
  const k1CellAt = typeof k1Value?.cellAt === "function" ? k1Value.cellAt.bind(k1Value) : null;
  const k1At = (key, x, y) => arrayAt(k1Payload, key, x, y, `$k1.${key}`)
    ?? nestedArrayAt(k1Payload, key, x, y, `$k1.${key}`)
    ?? (k1CellAt ? k1CellAt(x, y)?.[key] : undefined);
  const hasLandRaster = Boolean(k1Payload && (
    k1Payload.land?.length || k1Payload.landMask?.length
      || k1Payload.land?.data?.length || k1Payload.landMask?.data?.length
      || k1Payload.land?.value?.data?.length || k1Payload.landMask?.value?.data?.length
      || k1CellAt
  ));
  const landAt = (x, y) => {
    const value = arrayAt(k1Payload, "land", x, y, "$k1.land")
      ?? arrayAt(k1Payload, "landMask", x, y, "$k1.landMask")
      ?? (k1CellAt ? k1CellAt(x, y)?.land : undefined);
    return value === undefined ? true : Boolean(Number(value));
  };
  const k1Distance = (key, x, y) => {
    const direct = k1At(key, x, y);
    if (direct !== undefined) return Math.max(0, Number(direct));
    return 0;
  };
  const ecotoneAt = (x, y) => {
    if (!ecotonePayload?.data) return 0;
    return Number(arrayAt(ecotonePayload, "data", x, y, "$ecotone.data")) || 0;
  };
  const ecotoneStrengthAt = (x, y) => {
    if (!ecotonePayload) return 0;
    return Math.max(0, Number(arrayAt(ecotonePayload, "transitionStrength", x, y, "$ecotone.transitionStrength") || 0));
  };
  return Object.freeze({
    biomeAt,
    ecotoneAt,
    ecotoneStrengthAt,
    landAt,
    hasLandRaster,
    k1At,
    k1Distance,
    sourceValues: Object.freeze({ biome: biomeValue, ecotone: ecotoneValue, k1: k1Value })
  });
}

function pointIndex(bounds, x, y) {
  return (y - bounds.y) * bounds.width + x - bounds.x;
}

function coordinateForIndex(bounds, index) {
  return { x: bounds.x + (index % bounds.width), y: bounds.y + Math.floor(index / bounds.width) };
}

function orientation(a, b, c) {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

function circumcircle(a, b, c) {
  const determinant = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
  if (Math.abs(determinant) < 1e-12) return null;
  const aa = a.x * a.x + a.y * a.y;
  const bb = b.x * b.x + b.y * b.y;
  const cc = c.x * c.x + c.y * c.y;
  const centerX = (aa * (b.y - c.y) + bb * (c.y - a.y) + cc * (a.y - b.y)) / determinant;
  const centerY = (aa * (c.x - b.x) + bb * (a.x - c.x) + cc * (b.x - a.x)) / determinant;
  return { x: centerX, y: centerY, radiusSquared: (centerX - a.x) ** 2 + (centerY - a.y) ** 2 };
}

function edgeKeyByIds(points, from, to) {
  const ids = [points[from].id, points[to].id].sort();
  return `${ids[0]}\u0000${ids[1]}`;
}

function edgeFromPoints(points, from, to, source = "delaunay", role = "candidate") {
  const low = points[from].id.localeCompare(points[to].id) <= 0 ? from : to;
  const high = low === from ? to : from;
  return Object.freeze({
    id: `${source}-${points[low].id}-${points[high].id}`,
    from: low,
    to: high,
    weight: Math.hypot(points[high].x - points[low].x, points[high].y - points[low].y),
    source,
    role
  });
}

function chainEdges(points, source, work) {
  const edges = [];
  for (let index = 1; index < points.length; index++) {
    work.candidateEdgeWrites += 1;
    edges.push(edgeFromPoints(points, index - 1, index, source, "degenerate-fallback"));
  }
  return edges;
}

function delaunayCandidates(points, maxCandidateEdges, work) {
  if (points.length < 3) {
    return Object.freeze({
      edges: Object.freeze(chainEdges(points, "delaunay-small-n", work)),
      triangles: Object.freeze([]),
      fallback: "small-n"
    });
  }
  const minX = Math.min(...points.map(point => point.x));
  const maxX = Math.max(...points.map(point => point.x));
  const minY = Math.min(...points.map(point => point.y));
  const maxY = Math.max(...points.map(point => point.y));
  const delta = Math.max(maxX - minX, maxY - minY, 1);
  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;
  const vertices = [
    ...points,
    { id: "__k2-super-a", x: centerX - 20 * delta, y: centerY - delta },
    { id: "__k2-super-b", x: centerX, y: centerY + 20 * delta },
    { id: "__k2-super-c", x: centerX + 20 * delta, y: centerY - delta }
  ];
  const superStart = points.length;
  let triangles = [[superStart, superStart + 1, superStart + 2]];
  const edgeKey = (from, to) => from < to ? `${from}:${to}` : `${to}:${from}`;
  for (let pointIndexValue = 0; pointIndexValue < points.length; pointIndexValue++) {
    work.delaunayIterations += 1;
    const point = vertices[pointIndexValue];
    const bad = [];
    for (const triangle of triangles) {
      work.delaunayEvaluations += 1;
      const circle = circumcircle(vertices[triangle[0]], vertices[triangle[1]], vertices[triangle[2]]);
      if (circle && (point.x - circle.x) ** 2 + (point.y - circle.y) ** 2 <= circle.radiusSquared + 1e-9) bad.push(triangle);
    }
    const boundary = new Map();
    for (const triangle of bad) for (const [from, to] of [[triangle[0], triangle[1]], [triangle[1], triangle[2]], [triangle[2], triangle[0]]]) {
      const key = edgeKey(from, to);
      const record = boundary.get(key) || { from, to, count: 0 };
      record.count += 1;
      boundary.set(key, record);
    }
    const badSet = new Set(bad);
    triangles = triangles.filter(triangle => !badSet.has(triangle));
    for (const edge of [...boundary.values()].filter(candidate => candidate.count === 1).sort((left, right) => edgeKey(left.from, left.to).localeCompare(edgeKey(right.from, right.to)))) {
      const triangle = [edge.from, edge.to, pointIndexValue];
      if (orientation(vertices[triangle[0]], vertices[triangle[1]], vertices[triangle[2]]) < 0) [triangle[0], triangle[1]] = [triangle[1], triangle[0]];
      triangles.push(triangle);
    }
  }
  const usableTriangles = triangles
    .filter(triangle => triangle.every(index => index < superStart))
    .map(triangle => [...triangle].sort((left, right) => left - right));
  const edgeMap = new Map();
  for (const triangle of usableTriangles) for (const [from, to] of [[triangle[0], triangle[1]], [triangle[1], triangle[2]], [triangle[2], triangle[0]]]) {
    const key = edgeKeyByIds(points, from, to);
    if (!edgeMap.has(key)) {
      if (edgeMap.size >= maxCandidateEdges) fail("$secondary.delaunay", "maxCandidateEdgesを超えました");
      work.candidateEdgeWrites += 1;
      edgeMap.set(key, edgeFromPoints(points, from, to, "delaunay", "candidate"));
    }
  }
  let edges = [...edgeMap.values()].sort((left, right) => left.from - right.from || left.to - right.to || left.id.localeCompare(right.id));
  let fallback = null;
  if (!edges.length) {
    const collinear = points.slice(2).every(point => Math.abs(orientation(points[0], points[1], point)) < 1e-12);
    fallback = collinear ? "collinear-chain" : "deterministic-degenerate-chain";
    edges = chainEdges(points, fallback, work);
  }
  if (edges.length > maxCandidateEdges) fail("$secondary.delaunay", "maxCandidateEdgesを超えました");
  return Object.freeze({ edges: Object.freeze(edges), triangles: Object.freeze(usableTriangles), fallback });
}

function delaunayCandidatesV2(set, points, work) {
  if (!points.length) return { edges: [], triangles: [], fallback: 'empty', memoryEstimateBytes: 0 };
  const graph = runDelaunayV2({
    inputs: { points: createTypedValue('point-set', { bounds: set.bounds, items: points }) },
    maxMemoryBytes: set.constraints.maxMemoryBytes,
    budget: { consume(key, amount = 1) {
      if (key === 'evaluations') work.delaunayEvaluations += amount;
      else if (key === 'iterations') work.delaunayIterations += amount;
      else throw new Error(`Unsupported K2 geometry counter ${key}`);
    } }
  }).graph.value;
  if (graph.edges.length > set.constraints.maxCandidateEdges) fail('$secondary.delaunay', 'maxCandidateEdgesを超えました');
  // K2 owns anchor indices/roles. The common geometry sorts its own point
  // projection, so map every output back to the original canonical anchors.
  const byId = new Map(points.map((point, index) => [point.id, index]));
  const indices = graph.points.map(point => byId.get(point.id));
  const edges = graph.edges.map(edge => edgeFromPoints(points, indices[edge.from], indices[edge.to]));
  edges.sort((left, right) => left.from - right.from || left.to - right.to || left.id.localeCompare(right.id));
  work.candidateEdgeWrites += edges.length;
  return { edges, triangles: graph.triangles.map(triangle => triangle.map(index => indices[index])),
    fallback: graph.degeneracy === 'triangulation' ? null : graph.degeneracy, memoryEstimateBytes: graph.memoryEstimateBytes };
}

function unionFind(size) {
  const parent = Array.from({ length: size }, (_, index) => index);
  const find = value => {
    let root = value;
    while (parent[root] !== root) root = parent[root];
    while (parent[value] !== value) {
      const next = parent[value];
      parent[value] = root;
      value = next;
    }
    return root;
  };
  return { parent, find };
}

function deterministicMst(points, candidates, work) {
  if (points.length < 2) return Object.freeze([]);
  const sorted = [...candidates].sort((left, right) => left.weight - right.weight
    || points[left.from].id.localeCompare(points[right.from].id)
    || points[left.to].id.localeCompare(points[right.to].id)
    || left.id.localeCompare(right.id));
  const uf = unionFind(points.length);
  const selected = [];
  for (const edge of sorted) {
    work.mstComparisons += 1;
    const left = uf.find(edge.from), right = uf.find(edge.to);
    if (left === right) continue;
    uf.parent[left] = right;
    selected.push(Object.freeze({ ...edge, role: "mst" }));
    if (selected.length === points.length - 1) break;
  }
  if (selected.length !== points.length - 1) fail("$secondary.mst", `candidate graphが非連結です: ${selected.length}/${points.length - 1}`);
  return Object.freeze(selected.sort((left, right) => left.from - right.from || left.to - right.to || left.id.localeCompare(right.id)));
}

function selectExtraEdges(points, candidates, mst, kind, seed, constraints, work) {
  if (kind !== "road" || constraints.maxExtraEdges === 0) return Object.freeze([]);
  const mstKeys = new Set(mst.map(edge => edgeKeyByIds(points, edge.from, edge.to)));
  const available = candidates.filter(edge => !mstKeys.has(edgeKeyByIds(points, edge.from, edge.to))).map(edge => ({
    edge,
    score: hashText32(`${seed}|${kind}|${points[edge.from].id}|${points[edge.to].id}`)
  })).sort((left, right) => left.score - right.score || left.edge.id.localeCompare(right.edge.id));
  const count = Math.min(constraints.maxExtraEdges, available.length, Math.floor(available.length * constraints.extraEdgeRatio));
  const result = available.slice(0, count).map(entry => Object.freeze({ ...entry.edge, role: "extra", extraScore: entry.score }));
  work.extraEdgeScoring += available.length;
  return Object.freeze(result);
}

function directEdge(points, from, to, kind, role) {
  return edgeFromPoints(points, from, to, `${kind}-${role}`, role);
}

function routeSelection(points, kind, candidates, mst, extras, work) {
  if (kind === "road") return Object.freeze([...mst, ...extras].sort((left, right) => left.from - right.from || left.to - right.to || left.role.localeCompare(right.role)));
  if (kind === "infrastructure") return Object.freeze([...mst].map(edge => Object.freeze({ ...edge, role: "infrastructure-mst" })));
  if (kind === "route") {
    const order = [...points].sort((left, right) => left.role.localeCompare(right.role) || left.id.localeCompare(right.id));
    const indices = new Map(points.map((point, index) => [point.id, index]));
    const result = [];
    for (let index = 1; index < order.length; index++) {
      work.semanticSelection += 1;
      result.push(directEdge(points, indices.get(order[index - 1].id), indices.get(order[index].id), kind, "itinerary"));
    }
    return Object.freeze(result);
  }
  const hub = [...points].sort((left, right) => right.weight - left.weight || left.id.localeCompare(right.id))[0];
  if (!hub) return Object.freeze([]);
  const hubIndex = points.indexOf(hub);
  const result = [];
  for (let index = 0; index < points.length; index++) if (index !== hubIndex) {
    work.semanticSelection += 1;
    result.push(directEdge(points, hubIndex, index, kind, "hub-and-spoke"));
  }
  return Object.freeze(result);
}

function createPathScratch(cells) {
  const scratch = {
    g: new Float64Array(cells),
    f: new Float64Array(cells),
    parent: new Int32Array(cells),
    depth: new Uint32Array(cells),
    stamp: new Int32Array(cells),
    closed: new Int32Array(cells),
    heap: new Int32Array(Math.max(1, cells)),
    heapPosition: new Int32Array(cells),
    heapPositionStamp: new Int32Array(cells),
    runId: 0,
    heapSize: 0
  };
  // heapPosition is valid only when heapPositionStamp[index] belongs to the current run.
  // Typed arrays start at zero, so no full-window sentinel fill is needed.
  return scratch;
}

function comparePathNodes(left, right, scratch, bounds, targetIndex) {
  const leftF = scratch.f[left], rightF = scratch.f[right];
  if (leftF !== rightF) return leftF - rightF;
  const leftPoint = coordinateForIndex(bounds, left), rightPoint = coordinateForIndex(bounds, right);
  const target = coordinateForIndex(bounds, targetIndex);
  const leftH = Math.abs(target.x - leftPoint.x) + Math.abs(target.y - leftPoint.y);
  const rightH = Math.abs(target.x - rightPoint.x) + Math.abs(target.y - rightPoint.y);
  if (leftH !== rightH) return leftH - rightH;
  if (scratch.g[left] !== scratch.g[right]) return scratch.g[left] - scratch.g[right];
  return left - right;
}

function heapSwap(scratch, first, second) {
  const a = scratch.heap[first], b = scratch.heap[second];
  scratch.heap[first] = b;
  scratch.heap[second] = a;
  scratch.heapPosition[a] = second;
  scratch.heapPosition[b] = first;
  scratch.heapPositionStamp[a] = scratch.runId;
  scratch.heapPositionStamp[b] = scratch.runId;
}

function heapPush(scratch, index, bounds, targetIndex, work) {
  // The prior A* run may have left any value in heapPosition. A current-run
  // stamp plus a non-negative slot is the only valid membership test.
  let position = scratch.heapPositionStamp[index] === scratch.runId ? scratch.heapPosition[index] : -1;
  if (position >= 0) {
    while (position > 0) {
      const parent = Math.floor((position - 1) / 2);
      if (comparePathNodes(scratch.heap[parent], index, scratch, bounds, targetIndex) <= 0) break;
      heapSwap(scratch, parent, position);
      position = parent;
      work.pathHeapOperations += 1;
    }
    return;
  }
  if (scratch.heapSize >= scratch.heap.length) fail("$secondary.path", "bounded path heap上限を超えました");
  position = scratch.heapSize++;
  scratch.heap[position] = index;
  scratch.heapPosition[index] = position;
  scratch.heapPositionStamp[index] = scratch.runId;
  while (position > 0) {
    const parent = Math.floor((position - 1) / 2);
    if (comparePathNodes(scratch.heap[parent], index, scratch, bounds, targetIndex) <= 0) break;
    heapSwap(scratch, parent, position);
    position = parent;
    work.pathHeapOperations += 1;
  }
  work.pathHeapOperations += 1;
}

function heapPop(scratch, bounds, targetIndex, work) {
  if (!scratch.heapSize) return -1;
  const result = scratch.heap[0];
  const last = scratch.heap[--scratch.heapSize];
  scratch.heapPosition[result] = -1;
  if (scratch.heapSize > 0) {
    scratch.heap[0] = last;
    scratch.heapPosition[last] = 0;
    let position = 0;
    while (true) {
      const left = position * 2 + 1;
      const right = left + 1;
      let best = position;
      if (left < scratch.heapSize && comparePathNodes(scratch.heap[left], scratch.heap[best], scratch, bounds, targetIndex) < 0) best = left;
      if (right < scratch.heapSize && comparePathNodes(scratch.heap[right], scratch.heap[best], scratch, bounds, targetIndex) < 0) best = right;
      if (best === position) break;
      heapSwap(scratch, position, best);
      position = best;
      work.pathHeapOperations += 1;
    }
  }
  work.pathHeapOperations += 1;
  return result;
}

function pathPassable(reader, constraints, x, y) {
  return constraints.landWater !== "land-only" || reader.landAt(x, y);
}

function pathStepCost(reader, kind, constraints, x, y, nx, ny) {
  let cost = 1;
  if (kind === "road") cost += reader.k1Distance("distanceToRidge", nx, ny) > 0 ? 0.08 : 0;
  if (kind === "route") cost += reader.biomeAt(x, y) === reader.biomeAt(nx, ny) ? 0 : 0.15;
  if (kind === "settlement-connection") cost += reader.ecotoneStrengthAt(nx, ny) * 0.03;
  if (kind === "infrastructure") cost += reader.k1Distance("distanceToValley", nx, ny) > 0 ? 0.12 : 0;
  if (reader.k1Distance("distanceToRiver", nx, ny) === 0) cost += kind === "infrastructure" ? 0.35 : 0.05;
  if (reader.ecotoneAt(nx, ny) > 0) cost += 0.02;
  return cost;
}

function aStar(reader, bounds, kind, constraints, start, end, scratch, work) {
  if (!pathPassable(reader, constraints, start.x, start.y) || !pathPassable(reader, constraints, end.x, end.y)) return null;
  if (start.x === end.x && start.y === end.y) return Object.freeze([{ x: start.x, y: start.y }]);
  scratch.runId += 1;
  if (scratch.runId >= 2_000_000_000) {
    scratch.stamp.fill(0);
    scratch.closed.fill(0);
    scratch.heapPosition.fill(-1);
    scratch.heapPositionStamp.fill(0);
    work.scratchResetWork += scratch.stamp.length + scratch.closed.length
      + scratch.heapPosition.length + scratch.heapPositionStamp.length;
    scratch.runId = 1;
  }
  scratch.heapSize = 0;
  const runId = scratch.runId;
  const startIndex = pointIndex(bounds, start.x, start.y);
  const endIndex = pointIndex(bounds, end.x, end.y);
  const heuristic = (x, y) => Math.abs(end.x - x) + Math.abs(end.y - y);
  scratch.stamp[startIndex] = runId;
  scratch.closed[startIndex] = 0;
  scratch.g[startIndex] = 0;
  scratch.f[startIndex] = heuristic(start.x, start.y);
  scratch.parent[startIndex] = -1;
  scratch.depth[startIndex] = 0;
  work.pathStateInitializationWork += 1;
  heapPush(scratch, startIndex, bounds, endIndex, work);
  while (scratch.heapSize > 0) {
    const current = heapPop(scratch, bounds, endIndex, work);
    if (current < 0) break;
    if (scratch.closed[current] === runId) continue;
    scratch.closed[current] = runId;
    work.pathExpansions += 1;
    if (current === endIndex) {
      const path = [];
      let cursor = current;
      while (cursor >= 0) {
        path.push(coordinateForIndex(bounds, cursor));
        cursor = scratch.parent[cursor];
      }
      path.reverse();
      if (path.length - 1 <= constraints.maxPathLength) return Object.freeze(path);
      return null;
    }
    const currentPoint = coordinateForIndex(bounds, current);
    const nextDepth = scratch.depth[current] + 1;
    if (nextDepth > constraints.maxPathLength) continue;
    for (const [dx, dy] of NEIGHBORS_4) {
      work.pathNeighborChecks += 1;
      const nx = currentPoint.x + dx, ny = currentPoint.y + dy;
      if (nx < bounds.x || ny < bounds.y || nx >= bounds.x + bounds.width || ny >= bounds.y + bounds.height) continue;
      if (!pathPassable(reader, constraints, nx, ny)) continue;
      const neighbor = pointIndex(bounds, nx, ny);
      if (scratch.closed[neighbor] === runId) continue;
      const tentative = scratch.g[current] + pathStepCost(reader, kind, constraints, currentPoint.x, currentPoint.y, nx, ny);
      const wasVisited = scratch.stamp[neighbor] === runId;
      const previousParent = wasVisited ? scratch.parent[neighbor] : -1;
      const improves = !wasVisited || tentative < scratch.g[neighbor] - 1e-12
        || (Math.abs(tentative - scratch.g[neighbor]) <= 1e-12 && current < previousParent);
      if (!improves) continue;
      scratch.stamp[neighbor] = runId;
      scratch.g[neighbor] = tentative;
      scratch.f[neighbor] = tentative + heuristic(nx, ny);
      scratch.parent[neighbor] = current;
      scratch.depth[neighbor] = nextDepth;
      work.pathStateInitializationWork += 1;
      heapPush(scratch, neighbor, bounds, endIndex, work);
    }
  }
  return null;
}

function snapPoint(point, bounds) {
  return Object.freeze({
    x: Math.max(bounds.x, Math.min(bounds.x + bounds.width - 1, Math.round(point.x))),
    y: Math.max(bounds.y, Math.min(bounds.y + bounds.height - 1, Math.round(point.y)))
  });
}

function repairCandidates(point, bounds, reader, constraints, work) {
  const original = snapPoint(point, bounds);
  const candidates = [original];
  const radius = Math.max(1, Math.ceil(Math.sqrt(Math.max(1, constraints.maxRepairAttempts))));
  for (let distance = 1; distance <= radius; distance++) {
    for (let y = original.y - distance; y <= original.y + distance; y++) for (let x = original.x - distance; x <= original.x + distance; x++) {
      if (Math.abs(x - original.x) + Math.abs(y - original.y) !== distance) continue;
      if (x < bounds.x || y < bounds.y || x >= bounds.x + bounds.width || y >= bounds.y + bounds.height) continue;
      work.repairCandidateChecks += 1;
      if (!pathPassable(reader, constraints, x, y)) continue;
      if (!candidates.some(candidate => candidate.x === x && candidate.y === y)) candidates.push(Object.freeze({ x, y }));
    }
  }
  return Object.freeze(candidates.slice(0, Math.max(1, constraints.maxRepairAttempts + 1)));
}

function boundedRoute(reader, bounds, kind, constraints, start, end, scratch, work, { protectedConnector = false } = {}) {
  const originalStart = snapPoint(start, bounds);
  const originalEnd = snapPoint(end, bounds);
  const startCandidates = protectedConnector ? repairCandidates(start, bounds, reader, constraints, work) : [originalStart];
  const endCandidates = protectedConnector ? repairCandidates(end, bounds, reader, constraints, work) : [originalEnd];
  const attemptLimit = protectedConnector ? constraints.maxRepairAttempts + 1 : 1;
  const candidatePairs = [];
  for (const candidateStart of startCandidates) for (const candidateEnd of endCandidates) {
    candidatePairs.push({
      candidateStart,
      candidateEnd,
      repairDistance: Math.abs(candidateStart.x - originalStart.x) + Math.abs(candidateStart.y - originalStart.y)
        + Math.abs(candidateEnd.x - originalEnd.x) + Math.abs(candidateEnd.y - originalEnd.y)
    });
  }
  candidatePairs.sort((left, right) => left.repairDistance - right.repairDistance
    || left.candidateStart.y - right.candidateStart.y
    || left.candidateStart.x - right.candidateStart.x
    || left.candidateEnd.y - right.candidateEnd.y
    || left.candidateEnd.x - right.candidateEnd.x);
  for (const [attemptIndex, { candidateStart, candidateEnd }] of candidatePairs.slice(0, attemptLimit).entries()) {
    work.pathAttempts += 1;
    const path = aStar(reader, bounds, kind, constraints, candidateStart, candidateEnd, scratch, work);
    if (!path) continue;
    return Object.freeze({
      path,
      requestedStart: Object.freeze({ x: start.x, y: start.y }),
      requestedEnd: Object.freeze({ x: end.x, y: end.y }),
      actualStart: candidateStart,
      actualEnd: candidateEnd,
      attempts: attemptIndex + 1,
      repairAttempts: Math.max(0, attemptIndex),
      repaired: candidateStart.x !== originalStart.x || candidateStart.y !== originalStart.y
        || candidateEnd.x !== originalEnd.x || candidateEnd.y !== originalEnd.y,
      repairReason: candidateStart.x !== originalStart.x || candidateStart.y !== originalStart.y
        || candidateEnd.x !== originalEnd.x || candidateEnd.y !== originalEnd.y
        ? "bounded-protected-endpoint-repair" : null
    });
  }
  return null;
}

function preflightFor({ bounds, anchorCount, uniqueCount, connectorCount, connectorSegments, kind, constraints, generationIdentityVersion }) {
  const geometryV2 = generationIdentityVersion === 'mme-generation-v2';
  const cells = bounds.width * bounds.height;
  const candidateEdges = uniqueCount < 3 ? Math.max(0, uniqueCount - 1) : Math.max(1, Math.min(constraints.maxCandidateEdges, 3 * uniqueCount - 6));
  // The runtime selects extras with extraEdgeRatio after the MST is built.
  // Keep the formal upper bound aligned with that policy instead of charging
  // every candidate edge as an extra.  The available set cannot contain MST
  // edges, so this remains conservative while avoiding a false 47x47
  // preflight rejection for the showcase road network.
  const mstEdgeUpperBound = Math.min(candidateEdges, Math.max(0, uniqueCount - 1));
  const availableExtraEdgeUpperBound = Math.max(0, candidateEdges - mstEdgeUpperBound);
  const extraEdgeRatio = Number.isFinite(Number(constraints.extraEdgeRatio)) ? Number(constraints.extraEdgeRatio) : DEFAULTS.extraEdgeRatio;
  const extraEdges = kind === "road"
    ? Math.min(constraints.maxExtraEdges, availableExtraEdgeUpperBound, Math.floor(availableExtraEdgeUpperBound * extraEdgeRatio))
    : 0;
  const networkFeatureCount = kind === "road"
    ? Math.max(0, Math.min(uniqueCount - 1 + extraEdges, candidateEdges))
    : Math.max(0, uniqueCount - 1);
  const connectorSegmentCount = connectorSegments;
  const featureCount = networkFeatureCount + connectorSegmentCount;
  const normalPathAttemptUpperBound = networkFeatureCount;
  const protectedPathAttemptUpperBound = connectorSegmentCount * (constraints.maxRepairAttempts + 1);
  const pathAttemptUpperBound = normalPathAttemptUpperBound + protectedPathAttemptUpperBound;
  const pathCells = Math.min(cells, constraints.maxPathLength + 1);
  const searchCellBudget = pathAttemptUpperBound * Math.max(1, cells);
  const heapHeight = Math.max(1, Math.ceil(Math.log2(Math.max(2, cells))));
  // The counted heap work is swaps plus one push/pop operation.  A binary
  // heap of at most `cells` entries needs at most `heapHeight` swaps per
  // operation, so each push/decrease-key and pop is bounded by height + 1.
  // Comparisons are not included in work.pathHeapOperations (heapSwap sites
  // and the operation increments below are the complete accounting points).
  const heapOperationWorkBound = heapHeight + 1;
  const heapOperationUpperBound = pathAttemptUpperBound
    * ((4 * Math.max(1, cells) + 1) * heapOperationWorkBound + Math.max(1, cells) * heapOperationWorkBound);
  const work = Object.freeze({
    anchorCanonicalization: anchorCount,
    delaunayIterations: Math.max(1, uniqueCount),
    delaunayEvaluations: geometryV2 ? 5 * uniqueCount * uniqueCount + 2 * uniqueCount : uniqueCount < 3 ? 0 : uniqueCount * (uniqueCount + 3),
    candidateEdgeWrites: candidateEdges,
    mstComparisons: candidateEdges,
    extraEdgeScoring: kind === "road" ? candidateEdges : 0,
    semanticSelection: kind === "road" ? 0 : networkFeatureCount,
    connectorChecks: networkFeatureCount + connectorCount,
    repairCandidateChecks: connectorSegmentCount * Math.max(1, constraints.maxRepairAttempts) * 16,
    pathAttempts: pathAttemptUpperBound,
    pathExpansions: searchCellBudget,
    pathNeighborChecks: searchCellBudget * 4,
    pathHeapOperations: heapOperationUpperBound,
    rasterWrites: featureCount * Math.max(1, pathCells),
    scratchResetWork: cells * 4,
    // Generation-stamped membership removes the per-attempt O(cells) clear.
    heapPositionResetWork: 0,
    pathStateInitializationWork: pathAttemptUpperBound * (1 + Math.max(1, cells) * 4),
    rasterHashWork: cells + 256,
    snapshotCropWork: cells,
    geometryClipWork: featureCount * Math.max(1, pathCells),
    graphCropWork: uniqueCount * 4 + candidateEdges * 4 + networkFeatureCount * 4,
    hashUnits: cells + 16_384 + anchorCount * 512 + candidateEdges * 256 + connectorCount * 32_768
      + connectorSegmentCount * 8_192 + featureCount * Math.max(1, pathCells) * 64,
    total: 0
  });
  const total = Object.entries(work).filter(([key]) => key !== "total").reduce((sum, [, value]) => sum + value, 0);
  const workWithTotal = Object.freeze({ ...work, total });
  const pathPoints = Math.max(1, pathCells);
  const memory = Object.freeze({
    ...(geometryV2 ? { delaunayWorkspaceBytes: uniqueCount ? uniqueCount * 8192 + 65_536 : 0 } : {}),
    pathScratchBytes: cells * (Float64Array.BYTES_PER_ELEMENT * 2 + Int32Array.BYTES_PER_ELEMENT * 3 + Uint32Array.BYTES_PER_ELEMENT),
    pathHeapBytes: cells * Int32Array.BYTES_PER_ELEMENT * 3,
    rasterBytes: cells,
    anchorBytes: anchorCount * 96,
    candidateEdgeBytes: candidateEdges * 80,
    networkEdgeBytes: Math.max(0, networkFeatureCount) * 96,
    connectorBytes: connectorCount * 256 + connectorSegmentCount * 96,
    featureGeometryBytes: featureCount * pathPoints * 24,
    metadataBytes: 65_536,
    canonicalCloneBytes: cells + featureCount * pathPoints * 24,
    cropOwnershipBytes: cells + featureCount * pathPoints * 24,
    upstreamSnapshotBytes: 0
  });
  const memoryUpperBound = Object.values(memory).reduce((sum, value) => sum + value, 0);
  return Object.freeze({
    cells,
    anchorCount,
    uniqueAnchorCount: uniqueCount,
    networkFeatureCount,
    connectorSegmentCount,
    normalPathAttemptUpperBound,
    protectedPathAttemptUpperBound,
    pathAttemptUpperBound,
    candidateEdgeUpperBound: candidateEdges,
    extraEdgeUpperBound: extraEdges,
    featureUpperBound: featureCount,
    connectorSegments: connectorSegmentCount,
    work: workWithTotal,
    workUpperBound: total,
    memory,
    memoryUpperBound
  });
}

export function estimateSecondaryFeaturePreflight({
  bounds,
  settlementIntent,
  anchors,
  kind,
  constraints,
  definition,
  protectedConnectors,
  generationIdentityVersion
} = {}) {
  if (generationIdentityVersion !== undefined && !['mme-generation-v1', 'mme-generation-v2'].includes(generationIdentityVersion)) fail('$secondary.generationIdentityVersion', 'unsupported generation ABI');
  const canonicalBounds = normalizeWorldgen45Bounds(bounds, "$secondary.canonicalBounds");
  const intent = settlementIntent || {
    type: "settlement-intent",
    bounds: canonicalBounds,
    anchors: anchors || []
  };
  const normalizedIntent = normalizeSettlementIntent(intent, canonicalBounds);
  const canonical = canonicalizeAnchors(normalizedIntent);
  const effectiveKind = String(kind ?? definition?.kind ?? "road");
  if (!SECONDARY_FEATURE_KINDS.includes(effectiveKind)) fail("$secondary.kind", `formal K2 kindではありません: ${effectiveKind}`);
  const sourceConstraints = {
    ...(definition?.constraints || {}),
    ...(constraints || {})
  };
  const normalizedConstraints = normalizeSecondaryConstraints(sourceConstraints, "$secondary.constraints");
  if (normalizedIntent.anchors.length > normalizedConstraints.maxAnchors) {
    fail("$secondary.anchors", `anchor countが上限を超えています: ${normalizedIntent.anchors.length} > ${normalizedConstraints.maxAnchors}`);
  }
  const connectors = protectedConnectors ?? definition?.protectedConnectors ?? [];
  if (!Array.isArray(connectors)) fail("$secondary.protectedConnectors", "protectedConnectors配列が必要です");
  const connectorSegments = connectors.reduce((sum, connector) => {
    const points = Array.isArray(connector?.points) ? connector.points : [];
    return sum + Math.max(0, points.length - 1);
  }, 0);
  const result = preflightFor({
    bounds: canonicalBounds,
    anchorCount: normalizedIntent.anchors.length,
    uniqueCount: canonical.uniqueAnchors.length,
    connectorCount: connectors.length,
    connectorSegments,
    kind: effectiveKind,
    constraints: normalizedConstraints,
    generationIdentityVersion
  });
  return Object.freeze({
    ...result,
    bounds: canonicalBounds,
    kind: effectiveKind,
    constraints: normalizedConstraints,
    breakdown: result.work
  });
}

export const estimateSecondaryFeatureWorkUpperBound = estimateSecondaryFeaturePreflight;

function assertPreflight(preflight, constraints) {
  const reject = message => {
    const error = new Error(`$secondary.preflight: ${message}`);
    Object.defineProperty(error, "code", { value: "K2_PREFLIGHT_REJECTED", enumerable: false });
    Object.defineProperty(error, "preflight", { value: preflight, enumerable: false });
    throw error;
  };
  if (preflight.cells > constraints.maxOutputCells) reject(`output cell数が上限を超えています: ${preflight.cells} > ${constraints.maxOutputCells}`);
  if (preflight.candidateEdgeUpperBound > constraints.maxCandidateEdges) reject("candidate edge upper boundが上限を超えています");
  if (preflight.featureUpperBound > constraints.maxFeatures) reject(`feature count upper boundが上限を超えています: ${preflight.featureUpperBound} > ${constraints.maxFeatures}`);
  if (preflight.workUpperBound > constraints.maxWork) reject(`work upper boundが上限を超えています: ${preflight.workUpperBound} > ${constraints.maxWork}`);
  if (preflight.memoryUpperBound > constraints.maxMemoryBytes) reject(`memory upper boundが上限を超えています: ${preflight.memoryUpperBound} > ${constraints.maxMemoryBytes}`);
}

function consume(work, key, value = 1) {
  work[key] += value;
}

function assertObservedWork(work, preflight, maxWork) {
  const observed = Object.freeze({ ...work });
  const observedTotal = Object.values(observed).reduce((sum, value) => sum + value, 0);
  for (const [key, value] of Object.entries(observed)) if (value > (preflight.work[key] ?? Number.POSITIVE_INFINITY)) {
    fail("$secondary.work", `${key}がupper boundを超えました: ${value} > ${preflight.work[key]}`);
  }
  if (observedTotal > maxWork) fail("$secondary.work", `observed workが上限を超えました: ${observedTotal} > ${maxWork}`);
  return Object.freeze({ observed, upperBound: preflight.work, observedTotal, upperBoundTotal: preflight.workUpperBound });
}

function hashPlan({ bounds, worldSeed, regionIdentity, regionIdentityHash, definitionHash, dependencyHash, kind, points, candidate, mst, selected, features, raster, connectors, work }) {
  const hasher = createIncrementalHash32();
  let units = 0;
  const text = value => {
    const source = String(value);
    units += source.length;
    hasher.updateText(source);
  };
  const edge = value => text(`${value.id}|${value.from}|${value.to}|${value.weight}|${value.role}|`);
  text("gate-k2-materialized-plan|");
  text(stableStringify({ bounds, worldSeed, regionIdentity, regionIdentityHash, definitionHash, dependencyHash, kind }));
  for (const point of points) text(`point|${point.id}|${point.x}|${point.y}|`);
  for (const value of candidate) edge(value);
  for (const value of mst) edge(value);
  for (const value of selected) edge(value);
  for (const feature of features) {
    text(`feature|${feature.id}|${feature.edgeId || ""}|${feature.protectedConnectorId || ""}|${feature.length}|`);
    for (const point of feature.points) text(`${point.x},${point.y};`);
  }
  text(stableStringify(connectors));
  hasher.updateTypedArray(raster);
  units += raster.byteLength + `typed:${raster.constructor.name}:${raster.length}:${raster.byteLength}|`.length;
  work.hashUnits += units;
  return Object.freeze({ hash: `secondary-plan-${hasher.digest().toString(16).padStart(8, "0")}`, units });
}

function hashRaster(planHash, raster, work = null) {
  const hasher = createIncrementalHash32();
  hasher.updateText(`secondary-raster|${planHash}|`);
  hasher.updateTypedArray(raster);
  if (work) work.rasterHashWork += raster.byteLength + `secondary-raster|${planHash}|`.length + 8;
  return `secondary-raster-${hasher.digest().toString(16).padStart(8, "0")}`;
}

function rasterizeFeatures(bounds, features, work) {
  const data = new Uint8Array(bounds.width * bounds.height);
  for (const feature of features) for (const point of feature.points) {
    if (point.x < bounds.x || point.y < bounds.y || point.x >= bounds.x + bounds.width || point.y >= bounds.y + bounds.height) continue;
    data[pointIndex(bounds, point.x, point.y)] = 1;
    work.rasterWrites += 1;
  }
  return data;
}

function graphRaw(bounds, points, edges, triangles = [], metadata = {}) {
  return Object.freeze({
    ...metadata,
    bounds,
    points: Object.freeze(points.map(point => Object.freeze({ id: point.id, x: point.x, y: point.y }))),
    edges: Object.freeze(edges.map(edge => Object.freeze({ ...edge }))),
    triangles: Object.freeze(triangles.map(triangle => Object.freeze([...triangle]))),
    pointCount: points.length,
    edgeCount: edges.length,
    triangleCount: triangles.length,
    cropPolicy: "full-item-containment",
    canonicalStrategy: "finite-single-window"
  });
}

function pathFeatureId(kind, edge) {
  return `${kind}-${edge.role}-${edge.id.replace(/[^A-Za-z0-9_-]/g, "-")}`;
}

function connectorPathFeatureId(kind, connectorId, index) {
  return `${kind}-connector-${connectorId}-${index + 1}`;
}

function buildSecondaryEnvelope(set) {
  const canonical = canonicalizeAnchors(set.settlementIntent);
  if (canonical.anchors.length > set.constraints.maxAnchors) fail("$secondary.anchors", `anchor countが上限を超えています: ${canonical.anchors.length} > ${set.constraints.maxAnchors}`);
  const points = canonical.uniqueAnchors.map(anchor => ({ ...anchor }));
  const work = {
    anchorCanonicalization: canonical.anchors.length,
    delaunayIterations: 0,
    delaunayEvaluations: 0,
    candidateEdgeWrites: 0,
    mstComparisons: 0,
    extraEdgeScoring: 0,
    semanticSelection: 0,
    connectorChecks: 0,
    repairCandidateChecks: 0,
    pathAttempts: 0,
    pathExpansions: 0,
    pathNeighborChecks: 0,
    pathHeapOperations: 0,
    rasterWrites: 0,
    scratchResetWork: 0,
    heapPositionResetWork: 0,
    pathStateInitializationWork: 0,
    rasterHashWork: 0,
    snapshotCropWork: 0,
    geometryClipWork: 0,
    graphCropWork: 0,
    hashUnits: 0
  };
  const delaunay = set.generationIdentityVersion === 'mme-generation-v2'
    ? delaunayCandidatesV2(set, points, work) : delaunayCandidates(points, set.constraints.maxCandidateEdges, work);
  if (delaunay.edges.length > set.constraints.maxCandidateEdges) fail("$secondary.candidateGraph", "maxCandidateEdgesを超えました");
  const mst = deterministicMst(points, delaunay.edges, work);
  const seed = combineSeed(set.worldSeed, set.regionIdentityHash, set.definitionHash, set.featureKind, "secondary-extra-edges");
  const extras = selectExtraEdges(points, delaunay.edges, mst, set.featureKind, seed, set.constraints, work);
  const selected = routeSelection(points, set.featureKind, delaunay.edges, mst, extras, work);
  const connectorSegments = set.protectedConnectors.reduce((sum, connector) => sum + Math.max(0, connector.points.length - 1), 0);
  const featureUpper = selected.length + connectorSegments;
  if (featureUpper > set.constraints.maxFeatures) fail("$secondary.features", `feature countが上限を超えています: ${featureUpper} > ${set.constraints.maxFeatures}`);
  const reader = createConstraintReader({
    biomeArchitecture: set.biomeArchitecture,
    ecotone: set.ecotone,
    k1: set.k1,
    bounds: set.bounds
  });
  const scratch = createPathScratch(set.bounds.width * set.bounds.height);
  const features = [];
  const repairRows = [];
  for (const edge of selected) {
    consume(work, "connectorChecks", 1);
    const from = points[edge.from], to = points[edge.to];
    const routed = boundedRoute(reader, set.bounds, set.featureKind, set.constraints, from, to, scratch, work);
    if (!routed) fail("$secondary.path", `network edgeをbounded land-only pathへ変換できません: ${edge.id}`);
    features.push(Object.freeze({
      id: pathFeatureId(set.featureKind, edge),
      edgeId: edge.id,
      kind: set.featureKind,
      role: edge.role,
      anchorIds: Object.freeze([from.id, to.id]),
      requestedEndpoints: Object.freeze([{ x: from.x, y: from.y }, { x: to.x, y: to.y }]),
      points: routed.path,
      length: routed.path.length - 1,
      protected: false
    }));
  }
  const connectorMetadata = [];
  for (const connector of set.protectedConnectors) {
    consume(work, "connectorChecks", 1);
    const pathIds = [];
    if (connector.points.length === 0) {
      connectorMetadata.push(Object.freeze({
        id: connector.id,
        points: connector.points,
        pathIds: Object.freeze([]),
        status: "empty",
        preserved: true,
        repairCount: 0,
        repairAttemptCount: 0,
        connectorSegmentCount: 0,
        maxRepairAttemptsPerSegment: set.constraints.maxRepairAttempts,
        totalRepairAttemptUpperBound: 0
      }));
      continue;
    }
    if (connector.points.some(point => point.x < set.bounds.x || point.y < set.bounds.y || point.x >= set.bounds.x + set.bounds.width || point.y >= set.bounds.y + set.bounds.height)) {
      fail(`$secondary.protectedConnectors.${connector.id}`, "connector world-coordinateがcanonical bounds外です");
    }
    if (connector.points.length === 1) {
      connectorMetadata.push(Object.freeze({
        id: connector.id,
        points: connector.points,
        pathIds: Object.freeze([]),
        status: "point-only",
        preserved: true,
        repairCount: 0,
        repairAttemptCount: 0,
        connectorSegmentCount: 0,
        maxRepairAttemptsPerSegment: set.constraints.maxRepairAttempts,
        totalRepairAttemptUpperBound: 0
      }));
      continue;
    }
    let repairCount = 0;
    let repairAttemptCount = 0;
    const reasons = [];
    const repairDetails = [];
    for (let index = 1; index < connector.points.length; index++) {
      const start = connector.points[index - 1], end = connector.points[index];
      const routed = boundedRoute(reader, set.bounds, set.featureKind, set.constraints, start, end, scratch, work, { protectedConnector: true });
      if (!routed) fail(`$secondary.protectedConnectors.${connector.id}`, `protected connector segment ${index}を満たせません`);
      repairAttemptCount += routed.repairAttempts;
      if (routed.repaired) {
        repairCount += (routed.actualStart.x !== start.x || routed.actualStart.y !== start.y ? 1 : 0)
          + (routed.actualEnd.x !== end.x || routed.actualEnd.y !== end.y ? 1 : 0);
        reasons.push(routed.repairReason);
        repairDetails.push(Object.freeze({
          segment: index,
          requestedEndpoints: Object.freeze([{ x: start.x, y: start.y }, { x: end.x, y: end.y }]),
          actualEndpoints: Object.freeze([routed.actualStart, routed.actualEnd]),
          reason: routed.repairReason
        }));
      }
      const id = connectorPathFeatureId(set.featureKind, connector.id, index - 1);
      pathIds.push(id);
      features.push(Object.freeze({
        id,
        kind: set.featureKind,
        role: "protected-connector",
        protectedConnectorId: connector.id,
        connectorSegment: index,
        requestedEndpoints: Object.freeze([{ x: start.x, y: start.y }, { x: end.x, y: end.y }]),
        actualEndpoints: Object.freeze([routed.actualStart, routed.actualEnd]),
        points: routed.path,
        length: routed.path.length - 1,
        protected: true,
        repaired: routed.repaired,
        repairReason: routed.repairReason
      }));
    }
    connectorMetadata.push(Object.freeze({
      id: connector.id,
      points: connector.points,
      pathIds: Object.freeze(pathIds),
      status: "satisfied",
      preserved: true,
      repairCount,
      repairAttemptCount,
      connectorSegmentCount: connector.points.length - 1,
      maxRepairAttemptsPerSegment: set.constraints.maxRepairAttempts,
      totalRepairAttemptUpperBound: (connector.points.length - 1) * set.constraints.maxRepairAttempts,
      repairReasons: Object.freeze(reasons),
      repairs: Object.freeze(repairDetails)
    }));
    repairRows.push(...(repairCount || repairAttemptCount ? [{
      connectorId: connector.id,
      repairCount,
      repairAttemptCount,
      connectorSegmentCount: connector.points.length - 1,
      maxRepairAttemptsPerSegment: set.constraints.maxRepairAttempts,
      totalRepairAttemptUpperBound: (connector.points.length - 1) * set.constraints.maxRepairAttempts,
      reasons,
      details: repairDetails
    }] : []));
  }
  const sortedFeatures = Object.freeze([...features].sort((left, right) => left.id.localeCompare(right.id)));
  if (sortedFeatures.length > set.constraints.maxFeatures) fail("$secondary.features", "feature countが上限を超えました");
  const raster = rasterizeFeatures(set.bounds, sortedFeatures, work);
  const planHash = hashPlan({
    bounds: set.bounds,
    worldSeed: set.worldSeed,
    regionIdentity: set.regionIdentity,
    regionIdentityHash: set.regionIdentityHash,
    definitionHash: set.definitionHash,
    dependencyHash: set.dependencyHash,
    kind: set.featureKind,
    points,
    candidate: delaunay.edges,
    mst,
    selected,
    features: sortedFeatures,
    raster,
    connectors: connectorMetadata,
    work
  });
  const materializedPlanHash = `${planHash.hash}`;
  const rasterHash = hashRaster(materializedPlanHash, raster, work);
  const observedWork = assertObservedWork(work, set.preflight, set.constraints.maxWork);
  const actualMemoryBreakdown = Object.freeze({
    ...(set.generationIdentityVersion ? { delaunayWorkspaceBytes: delaunay.memoryEstimateBytes } : {}),
    pathScratchBytes: scratch.g.byteLength + scratch.f.byteLength + scratch.parent.byteLength + scratch.depth.byteLength + scratch.stamp.byteLength + scratch.closed.byteLength,
    pathHeapBytes: scratch.heap.byteLength + scratch.heapPosition.byteLength,
    rasterBytes: raster.byteLength,
    anchorBytes: canonical.anchors.length * 96,
    candidateEdgeBytes: delaunay.edges.length * 80,
    networkEdgeBytes: selected.length * 96,
    connectorBytes: connectorMetadata.length * 256 + connectorSegments * 96,
    featureGeometryBytes: sortedFeatures.reduce((sum, feature) => sum + feature.points.length * 24, 0),
    metadataBytes: stableStringify({ canonical, connectorMetadata }).length * 2,
    canonicalCloneBytes: raster.byteLength + sortedFeatures.reduce((sum, feature) => sum + feature.points.length * 24, 0),
    cropOwnershipBytes: raster.byteLength + sortedFeatures.reduce((sum, feature) => sum + feature.points.length * 24, 0),
    upstreamSnapshotBytes: 0
  });
  const memoryEstimateBytes = Object.values(actualMemoryBreakdown).reduce((sum, value) => sum + value, 0);
  if (memoryEstimateBytes > set.constraints.maxMemoryBytes) fail("$secondary.memory", `memory estimateが上限を超えました: ${memoryEstimateBytes} > ${set.constraints.maxMemoryBytes}`);
  const provenance = Object.freeze({
    gate: "K2",
    layer: "macro-feature-network-secondary",
    version: set.generationIdentityVersion ? SECONDARY_FEATURE_VERSION_V2 : SECONDARY_FEATURE_VERSION,
    ...(set.generationIdentityVersion ? { generationIdentityVersion: set.generationIdentityVersion } : {}),
    ...(set.secondaryInputIdentityVersion ? { secondaryInputIdentityVersion: set.secondaryInputIdentityVersion } : {}),
    hostOwnedCompiler: SECONDARY_FEATURE_NETWORK_POLICY,
    declarationAlgorithmNotExecuted: true,
    featureKind: set.featureKind,
    canonicalBounds: set.bounds,
    worldSeed: set.worldSeed,
    regionIdentity: set.regionIdentity,
    regionIdentityHash: set.regionIdentityHash,
    coordinatePolicy: canonical.coordinatePolicy,
    landWaterPolicy: set.constraints.landWater,
    landWaterSource: reader.hasLandRaster ? "K1.land-read-only" : "no-land-channel-declared-canonical-cells-treated-as-land",
    regionBoundaryPolicy: set.constraints.regionBoundary,
    readOnlyInputs: Object.freeze(["Settlement Intent", "Biome Architecture", ...(set.ecotone ? ["Ecotone"] : []), ...(set.k1 ? ["Gate K1"] : [])]),
    forbiddenInputs: Object.freeze(["K2", "road", "route", "settlement-connection", "infrastructure", "gameplay"]),
    settlementIntent: Object.freeze({
      readOnly: true,
      definitionHash: set.settlementIntent.definitionHash,
      settlementIntentHash: set.settlementIntent.settlementIntentHash,
      anchorCount: canonical.anchors.length,
      duplicateCoordinateGroups: canonical.duplicateGroups
    }),
    dependencies: set.dependencyIdentity,
    algorithmPolicy: SECONDARY_FEATURE_NETWORK_POLICY,
    protectedConnectorPolicy: "canonical-world-coordinate-preserve-with-bounded-deterministic-repair",
    repairCount: repairRows.reduce((sum, row) => sum + row.repairCount, 0),
    repairAttemptCount: repairRows.reduce((sum, row) => sum + row.repairAttemptCount, 0),
    repairAttemptUpperBound: connectorSegments * set.constraints.maxRepairAttempts,
    repairAttemptBoundScope: "total-repair-attempts-across-all-protected-connector-segments",
    downstreamFeedback: false,
    gameplayEffects: false
  });
  const featureHashes = Object.freeze(Object.fromEntries(sortedFeatures.map(feature => [feature.id, hashValue("secondary-feature", {
    id: feature.id,
    kind: set.featureKind,
    edgeId: feature.edgeId || null,
    protectedConnectorId: feature.protectedConnectorId || null,
    points: feature.points
  })])));
  const canonicalFeatures = Object.freeze(sortedFeatures.map(feature => Object.freeze({
    ...feature,
    canonicalFeatureId: feature.id,
    canonicalFeatureHash: featureHashes[feature.id],
    partial: false,
    sourceBounds: set.bounds
  })));
  const canonicalGraphIdentity = Object.freeze({
    connection: hashValue("secondary-connection-graph", { bounds: set.bounds, points, edges: selected }),
    candidate: hashValue("secondary-candidate-graph", { bounds: set.bounds, points, edges: delaunay.edges, triangles: delaunay.triangles })
  });
  const payload = {
    bounds: set.bounds,
    width: set.bounds.width,
    height: set.bounds.height,
    items: canonicalFeatures,
    count: canonicalFeatures.length,
    cropPolicy: "full-item-containment",
    canonicalStrategy: "finite-single-window",
    featureKind: set.featureKind,
    secondaryFeatureKind: set.featureKind,
    featureSemantics: set.semanticContract,
    anchorCount: canonical.anchors.length,
    uniqueAnchorCount: canonical.uniqueAnchors.length,
    duplicateCoordinateGroups: canonical.duplicateGroups,
    connectionGraph: graphRaw(set.bounds, points, selected, [], { canonicalGraphIdentity: canonicalGraphIdentity.connection }),
    candidateGraph: graphRaw(set.bounds, points, delaunay.edges, delaunay.triangles, { canonicalGraphIdentity: canonicalGraphIdentity.candidate }),
    canonicalGraphIdentity,
    graphProjectionPolicy: "graph-is-independent-endpoint-contained-subset",
    candidateGraphAlgorithm: set.generationIdentityVersion ? 'real-hull-delaunay-v2' : "bowyer-watson-delaunay",
    candidateGraphFallback: delaunay.fallback,
    candidateEdgeCount: delaunay.edges.length,
    mstEdges: Object.freeze(mst.map(edge => edge.id)),
    mstEdgeCount: mst.length,
    extraEdges: Object.freeze(extras.map(edge => edge.id)),
    extraEdgeCount: extras.length,
    selectedEdgeCount: selected.length,
    routeSequence: set.featureKind === "route" ? Object.freeze([...points].sort((left, right) => left.role.localeCompare(right.role) || left.id.localeCompare(right.id)).map(point => point.id)) : Object.freeze([]),
    hubAnchorId: set.featureKind === "settlement-connection" ? [...points].sort((left, right) => right.weight - left.weight || left.id.localeCompare(right.id))[0]?.id || null : null,
    paths: canonicalFeatures,
    featureHashes,
    protectedConnectors: Object.freeze(connectorMetadata),
    repair: Object.freeze({
      repairCount: repairRows.reduce((sum, row) => sum + row.repairCount, 0),
      repairAttemptCount: repairRows.reduce((sum, row) => sum + row.repairAttemptCount, 0),
      repairs: Object.freeze(repairRows.map(row => Object.freeze(row))),
      connectorSegmentCount: connectorSegments,
      maxRepairAttempts: set.constraints.maxRepairAttempts,
      maxRepairAttemptsPerSegment: set.constraints.maxRepairAttempts,
      hardUpperBoundPerSegment: set.constraints.maxRepairAttempts,
      totalRepairAttemptUpperBound: connectorSegments * set.constraints.maxRepairAttempts,
      hardUpperBound: connectorSegments * set.constraints.maxRepairAttempts,
      hardUpperBoundScope: "total-repair-attempts-across-all-protected-connector-segments"
    }),
    definitionHash: set.definitionHash,
    dependencyHash: set.dependencyHash,
    materializedPlanHash,
    canonicalRaster: Object.freeze({
      bounds: set.bounds,
      width: set.bounds.width,
      height: set.bounds.height,
      data: raster,
      algorithm: "host-owned-secondary-feature-rasterize",
      rasterHash,
      scope: "canonical-bounds"
    }),
    raster: Object.freeze({
      bounds: set.bounds,
      width: set.bounds.width,
      height: set.bounds.height,
      data: raster,
      algorithm: "host-owned-secondary-feature-rasterize",
      rasterHash,
      scope: "canonical-bounds"
    }),
    rasterized: true,
    rasterHash,
    seedPolicy: "world-region-definition-kind",
    seed: seed >>> 0,
    provenance,
    work: observedWork,
    workUpperBound: set.preflight.workUpperBound,
    memoryEstimateBytes,
    memoryUpperBound: set.preflight.memoryUpperBound,
    memoryBreakdown: actualMemoryBreakdown,
    memory: Object.freeze({
      memoryEstimateBytes,
      memoryBreakdown: actualMemoryBreakdown,
      peakMemoryEstimateBytes: memoryEstimateBytes,
      peakMemoryBreakdown: actualMemoryBreakdown,
      memoryUpperBoundBytes: set.preflight.memoryUpperBound,
      memoryAggregation: "peak-live-set; borrowed upstream snapshots counted as zero",
      allocationStrategy: "typed-array path scratch plus bounded canonical feature geometry"
    }),
    preflight: Object.freeze({
      maxAnchors: set.constraints.maxAnchors,
      maxCandidateEdges: set.constraints.maxCandidateEdges,
      maxExtraEdges: set.constraints.maxExtraEdges,
      maxFeatures: set.constraints.maxFeatures,
      maxPathLength: set.constraints.maxPathLength,
      maxRepairAttempts: set.constraints.maxRepairAttempts,
      maxWork: set.constraints.maxWork,
      maxMemoryBytes: set.constraints.maxMemoryBytes,
      maxOutputCells: set.constraints.maxOutputCells,
      cells: set.preflight.cells,
      candidateEdgeUpperBound: set.preflight.candidateEdgeUpperBound,
      featureUpperBound: set.preflight.featureUpperBound,
      workUpperBound: set.preflight.workUpperBound,
      workUpperBoundByCategory: set.preflight.work,
      memoryUpperBoundBytes: set.preflight.memoryUpperBound,
      memoryBreakdown: set.preflight.memory
    })
  };
  return createTypedValue("feature-set", payload, { path: "$secondary.envelope" });
}

function cropPointWithin(bounds, point) {
  return point.x >= bounds.x && point.y >= bounds.y && point.x < bounds.x + bounds.width && point.y < bounds.y + bounds.height;
}

function cropRawGraph(raw, target, edgeIds = null, work = null) {
  if (!raw) return graphRaw(target, [], []);
  if (sameBounds(raw.bounds, target)) return raw;
  const sourcePoints = raw.points || [];
  const points = sourcePoints.filter(point => {
    if (work) work.graphCropWork += 1;
    return cropPointWithin(target, point);
  });
  const included = new Map(points.map((point, index) => [String(point.id), index]));
  const edges = (raw.edges || []).filter(edge => {
    if (work) work.graphCropWork += 1;
    return (edgeIds === null || edgeIds.has(edge.id))
      && included.has(String(sourcePoints[edge.from]?.id)) && included.has(String(sourcePoints[edge.to]?.id));
  }).map(edge => ({
      ...edge,
      from: included.get(String(sourcePoints[edge.from].id)),
      to: included.get(String(sourcePoints[edge.to].id))
    }));
  const triangles = (raw.triangles || []).filter(triangle => {
    if (work) work.graphCropWork += 1;
    return triangle.every(index => included.has(String(sourcePoints[index]?.id)));
  })
    .map(triangle => triangle.map(index => included.get(String(raw.points[index].id))));
  return graphRaw(target, points, edges, triangles, {
    sourceBounds: raw.sourceBounds || raw.bounds,
    canonicalGraphIdentity: raw.canonicalGraphIdentity || null,
    graphProjectionPolicy: "canonical-graph-endpoint-contained-subset"
  });
}

function normalizedRasterPayload(value, path) {
  if (!isPlainObject(value)) fail(path, "canonical raster payloadが必要です");
  const bounds = normalizeWorldgen45Bounds(value.bounds, `${path}.bounds`);
  const data = value.data;
  if ((!ArrayBuffer.isView(data) && !Array.isArray(data)) || data.length !== bounds.width * bounds.height) {
    fail(`${path}.data`, "canonical raster dataがboundsと一致しません");
  }
  return Object.freeze({ value, bounds, data });
}

function cropCanonicalRaster(payload, target, path) {
  const sourceValue = payload.canonicalRaster || payload.raster;
  if (!sourceValue) return null;
  const source = normalizedRasterPayload(sourceValue, `${path}.source`);
  if (!boundsContains(source.bounds, target)) fail(path, "requested boundsがcanonical rasterの範囲外です");
  const data = new Uint8Array(target.width * target.height);
  for (let y = 0; y < target.height; y++) for (let x = 0; x < target.width; x++) {
    const sourceIndex = (target.y + y - source.bounds.y) * source.bounds.width + target.x + x - source.bounds.x;
    data[y * target.width + x] = source.data[sourceIndex];
  }
  return Object.freeze({
    bounds: target,
    width: target.width,
    height: target.height,
    data,
    algorithm: source.value.algorithm || "host-owned-secondary-feature-rasterize",
    rasterHash: source.value.rasterHash || payload.rasterHash || null,
    sourceBounds: source.bounds,
    cropPolicy: "canonical-raster-grid-crop",
    scope: "requested-bounds"
  });
}

function canonicalRasterValueAt(value, x, y, path) {
  if (!isTypedValue(value) || value.type !== "feature-set") fail(`${path}.source`, "feature-set envelopeが必要です");
  const sourceValue = value.value.canonicalRaster || value.value.raster;
  if (!sourceValue) fail(`${path}.source`, "canonical rasterが必要です");
  const source = normalizedRasterPayload(sourceValue, `${path}.source`);
  if (!cropPointWithin(source.bounds, { x, y })) fail(path, "座標がcanonical rasterの範囲外です");
  return source.data[(y - source.bounds.y) * source.bounds.width + x - source.bounds.x];
}

function cropSecondaryFeatureSet(value, targetValue, { path = "$secondary.crop" } = {}) {
  if (!isTypedValue(value) || value.type !== "feature-set") fail(`${path}.source`, "feature-set envelopeが必要です");
  // K2 canonical values are immutable inputs.  Do not clone the canonical
  // raster/feature envelope before deciding which cells and geometries the
  // requested projection needs; createTypedValue below owns only the result.
  const sourcePayload = value.value;
  const inheritedMetadata = isPlainObject(sourcePayload.sourceMetadata) ? sourcePayload.sourceMetadata : {};
  const sourceWindowBounds = normalizeWorldgen45Bounds(sourcePayload.bounds, `${path}.source.value.bounds`);
  const canonicalBounds = normalizeWorldgen45Bounds(
    sourcePayload.sourceBounds || inheritedMetadata.sourceBounds || sourcePayload.canonicalBounds
      || inheritedMetadata.canonicalBounds || sourceWindowBounds,
    `${path}.source.value.sourceBounds`
  );
  const target = normalizeWorldgen45Bounds(targetValue, `${path}.bounds`);
  if (!boundsContains(canonicalBounds, target)) fail(path, "requested boundsがK2 canonical bounds外です");
  const fullWindow = sameBounds(sourceWindowBounds, target);
  const sourceItems = Array.isArray(sourcePayload.items) ? sourcePayload.items : [];
  const featureHashes = isPlainObject(sourcePayload.featureHashes)
    ? sourcePayload.featureHashes
    : isPlainObject(inheritedMetadata.featureHashes) ? inheritedMetadata.featureHashes : {};
  const projectedItems = [];
  let geometryClipWork = 0;
  for (const [index, item] of sourceItems.entries()) {
    const itemPath = `${path}.source.value.items[${index}]`;
    if (!isPlainObject(item) || !Array.isArray(item.points) || item.points.length < 1) {
      fail(itemPath, "K2 feature geometryには1件以上のpointsが必要です");
    }
    if (fullWindow) {
      projectedItems.push(item);
      continue;
    }
    geometryClipWork += item.points.length;
    const components = [];
    let component = [];
    for (const point of item.points) {
      if (cropPointWithin(target, point)) {
        component.push(point);
      } else if (component.length) {
        components.push(component);
        component = [];
      }
    }
    if (component.length) components.push(component);
    if (!components.length) continue;
    const canonicalFeatureId = String(item.canonicalFeatureId ?? item.id);
    const canonicalFeatureHash = item.canonicalFeatureHash
      || featureHashes[canonicalFeatureId]
      || featureHashes[String(item.id)]
      || null;
    const fullItem = components.length === 1 && components[0].length === item.points.length && item.partial !== true;
    if (fullItem) {
      projectedItems.push({
        ...item,
        canonicalFeatureId,
        ...(canonicalFeatureHash ? { canonicalFeatureHash } : {}),
        partial: false,
        sourceBounds: canonicalBounds
      });
      continue;
    }
    for (const [componentIndex, points] of components.entries()) {
      const partialId = `${canonicalFeatureId}--partial-${target.x}-${target.y}-${target.width}-${target.height}-${componentIndex + 1}`;
      projectedItems.push({
        ...item,
        id: partialId,
        canonicalFeatureId,
        ...(canonicalFeatureHash ? { canonicalFeatureHash } : {}),
        points,
        length: Math.max(0, points.length - 1),
        partial: true,
        sourceBounds: canonicalBounds,
        requestedBounds: target,
        partialIndex: componentIndex + 1,
        partialCount: components.length
      });
    }
  }
  const projectionWork = { graphCropWork: 0 };
  const selectedEdgeIds = new Set(projectedItems.map(item => item.edgeId).filter(Boolean));
  const connectionGraph = cropRawGraph(
    sourcePayload.connectionGraph || inheritedMetadata.connectionGraph,
    target,
    selectedEdgeIds,
    projectionWork
  );
  const candidateGraph = cropRawGraph(
    sourcePayload.candidateGraph || inheritedMetadata.candidateGraph,
    target,
    null,
    projectionWork
  );
  const canonicalRasterSource = sourcePayload.canonicalRaster || inheritedMetadata.canonicalRaster;
  const canonicalRaster = canonicalRasterSource
    ? normalizedRasterPayload(canonicalRasterSource, `${path}.source.canonicalRaster`)
    : null;
  const sourceRaster = sourcePayload.raster || inheritedMetadata.raster;
  let raster = null;
  if (fullWindow && sourceRaster) {
    const normalizedSourceRaster = normalizedRasterPayload(sourceRaster, `${path}.source.raster`);
    if (sameBounds(normalizedSourceRaster.bounds, target)) raster = sourceRaster;
  }
  if (!raster) raster = cropCanonicalRaster({
    ...inheritedMetadata,
    ...sourcePayload,
    canonicalRaster: canonicalRasterSource,
    raster: sourceRaster
  }, target, path);
  const canonicalRasterBounds = canonicalRaster?.bounds
    || sourcePayload.canonicalRasterBounds
    || inheritedMetadata.canonicalRasterBounds
    || canonicalBounds;
  const canonicalRasterHash = canonicalRaster?.value?.rasterHash
    || sourcePayload.canonicalRasterHash
    || inheritedMetadata.canonicalRasterHash
    || sourcePayload.rasterHash
    || inheritedMetadata.rasterHash
    || null;
  const payload = { ...inheritedMetadata, ...sourcePayload };
  delete payload.canonicalRaster;
  delete payload.sourceMetadata;
  delete payload.candidateConnectionGraph;
  payload.bounds = target;
  payload.width = target.width;
  payload.height = target.height;
  payload.items = projectedItems;
  payload.paths = projectedItems;
  payload.count = projectedItems.length;
  payload.connectionGraph = connectionGraph;
  payload.candidateGraph = candidateGraph;
  payload.cropPolicy = "full-item-containment";
  payload.canonicalStrategy = "finite-single-window";
  payload.sourceBounds = canonicalBounds;
  payload.requestedBounds = target;
  payload.structuredSubset = !fullWindow || sourcePayload.structuredSubset === true;
  payload.projectionPolicy = "k2-canonical-raster-grid-crop+partial-geometry-clip";
  payload.projectionWork = {
    geometryClipWork,
    snapshotCropWork: fullWindow ? 0 : target.width * target.height,
    graphCropWork: projectionWork.graphCropWork
  };
  payload.canonicalRasterBounds = canonicalRasterBounds;
  payload.canonicalRasterHash = canonicalRasterHash;
  if (raster) payload.raster = raster;
  return createTypedValue("feature-set", payload, { path: `${path}.result` });
}

// Gate M's composite Geography backend uses the same K2 projection contract
// as SecondaryFeatureMap.  Keep the clipper owned by K2 so partial feature
// identity, graph projection, and protected-connector metadata cannot drift
// between the standalone and composite paths.
export { cropSecondaryFeatureSet };

function rasterizeSnapshot(bounds, features) {
  const data = new Uint8Array(bounds.width * bounds.height);
  for (const feature of features || []) for (const point of feature.points || []) {
    if (cropPointWithin(bounds, point)) data[pointIndex(bounds, point.x, point.y)] = 1;
  }
  return data;
}

function projectWorkSnapshot(sourceMetadata, projectionWork) {
  const sourceWork = isPlainObject(sourceMetadata.work) ? sourceMetadata.work : {};
  const generationObserved = isPlainObject(sourceWork.observed) ? sourceWork.observed : sourceWork;
  const observed = { ...generationObserved };
  for (const [key, value] of Object.entries(projectionWork)) observed[key] = (observed[key] || 0) + value;
  const upperBound = isPlainObject(sourceWork.upperBound) ? sourceWork.upperBound : {};
  const observedTotal = Object.entries(observed)
    .filter(([key]) => key !== "total")
    .reduce((sum, [, value]) => sum + Number(value || 0), 0);
  const upperBoundTotal = Number(sourceWork.upperBoundTotal ?? sourceMetadata.workUpperBound ?? Number.POSITIVE_INFINITY);
  for (const [key, value] of Object.entries(observed)) {
    if (key === "total") continue;
    if (value > (upperBound[key] ?? Number.POSITIVE_INFINITY)) {
      fail("$secondary.snapshot.work", `${key}がupper boundを超えました: ${value} > ${upperBound[key]}`);
    }
  }
  if (observedTotal > upperBoundTotal) {
    fail("$secondary.snapshot.work", `projected workがupper boundを超えました: ${observedTotal} > ${upperBoundTotal}`);
  }
  return Object.freeze({
    observed: Object.freeze(observed),
    upperBound: sourceWork.upperBound || Object.freeze({}),
    observedTotal,
    upperBoundTotal
  });
}

function snapshotFromEnvelope(value) {
  if (!isTypedValue(value) || value.type !== "feature-set") fail("$secondary.snapshot", "feature-set envelopeが必要です");
  const payload = value.value;
  const bounds = normalizeWorldgen45Bounds(payload.bounds, "$secondary.snapshot.bounds");
  const sourceMetadata = payload.sourceMetadata && isPlainObject(payload.sourceMetadata)
    ? Object.freeze({ ...payload.sourceMetadata, ...payload })
    : payload;
  const features = Object.freeze([...(payload.items || [])]);
  const selectedEdgeIds = new Set(features.map(feature => feature.edgeId).filter(Boolean));
  const projectionWork = {
    geometryClipWork: Number(sourceMetadata.projectionWork?.geometryClipWork || 0),
    snapshotCropWork: Number(sourceMetadata.projectionWork?.snapshotCropWork || 0),
    graphCropWork: Number(sourceMetadata.projectionWork?.graphCropWork || 0)
  };
  const connectionGraphRaw = cropRawGraph(sourceMetadata.connectionGraph, bounds, selectedEdgeIds, projectionWork);
  const candidateGraphRaw = cropRawGraph(sourceMetadata.candidateGraph, bounds, null, projectionWork);
  const graph = createTypedValue("graph", connectionGraphRaw, { path: "$secondary.graph" });
  const candidateGraph = createTypedValue("graph", candidateGraphRaw, { path: "$secondary.candidateGraph" });
  const paths = createTypedValue("path-set", {
    bounds,
    items: features,
    count: features.length,
    cropPolicy: "full-item-containment",
    canonicalStrategy: "finite-single-window",
    featureKind: sourceMetadata.featureKind,
    materializedPlanHash: sourceMetadata.materializedPlanHash,
    definitionHash: sourceMetadata.definitionHash,
    dependencyHash: sourceMetadata.dependencyHash
  }, { path: "$secondary.paths" });
  let rasterData;
  const projectedRaster = sourceMetadata.raster || payload.raster;
  if (projectedRaster) {
    const normalized = normalizedRasterPayload(projectedRaster, "$secondary.raster.source");
    if (!sameBounds(normalized.bounds, bounds)) fail("$secondary.raster.source", "projected raster boundsがsnapshot boundsと一致しません");
    rasterData = new Uint8Array(normalized.data);
  } else {
    const canonicalRaster = sourceMetadata.canonicalRaster || payload.canonicalRaster;
    const cropped = canonicalRaster ? cropCanonicalRaster({ canonicalRaster }, bounds, "$secondary.raster") : null;
    rasterData = cropped ? cropped.data : rasterizeSnapshot(bounds, features);
  }
  if (!projectedRaster) projectionWork.snapshotCropWork += bounds.width * bounds.height;
  const raster = createTypedValue("binary-mask", {
    bounds,
    width: bounds.width,
    height: bounds.height,
    data: rasterData,
    algorithm: "host-owned-secondary-feature-rasterize",
    canonicalStrategy: "finite-single-window",
    materializedPlanHash: sourceMetadata.materializedPlanHash,
    rasterHash: sourceMetadata.rasterHash
  }, { path: "$secondary.raster" });
  const protectedConnectors = Object.freeze(sourceMetadata.protectedConnectors || []);
  const repair = sourceMetadata.repair || Object.freeze({
    repairCount: 0,
    repairAttemptCount: 0,
    repairs: [],
    connectorSegmentCount: 0,
    maxRepairAttempts: 0,
    maxRepairAttemptsPerSegment: 0,
    hardUpperBoundPerSegment: 0,
    totalRepairAttemptUpperBound: 0,
    hardUpperBound: 0
  });
  const work = projectWorkSnapshot(sourceMetadata, projectionWork);
  const canonicalRasterSource = sourceMetadata.canonicalRaster || payload.canonicalRaster;
  const canonicalRaster = canonicalRasterSource ? normalizedRasterPayload(canonicalRasterSource, "$secondary.canonicalRaster") : null;
  const canonicalRasterBounds = canonicalRaster?.bounds
    || sourceMetadata.canonicalRasterBounds
    || sourceMetadata.sourceBounds
    || null;
  const canonicalRasterHash = canonicalRaster?.value?.rasterHash
    || sourceMetadata.canonicalRasterHash
    || sourceMetadata.rasterHash
    || null;
  return Object.freeze({
    kind: SECONDARY_FEATURE_SET_KIND,
    version: sourceMetadata.provenance?.generationIdentityVersion ? SECONDARY_FEATURE_VERSION_V2 : SECONDARY_FEATURE_VERSION,
    ...(sourceMetadata.provenance?.generationIdentityVersion ? { generationIdentityVersion: sourceMetadata.provenance.generationIdentityVersion } : {}),
    type: "feature-set",
    bounds,
    featureKind: sourceMetadata.featureKind,
    secondaryFeatureKind: sourceMetadata.secondaryFeatureKind || sourceMetadata.featureKind,
    featureSemantics: sourceMetadata.featureSemantics,
    features,
    paths,
    graph,
    connectionGraph: graph.value,
    candidateGraph,
    candidateConnectionGraph: candidateGraph.value,
    candidateGraphAlgorithm: sourceMetadata.candidateGraphAlgorithm,
    candidateGraphFallback: sourceMetadata.candidateGraphFallback || null,
    canonicalGraphIdentity: sourceMetadata.canonicalGraphIdentity || Object.freeze({
      connection: sourceMetadata.connectionGraph?.canonicalGraphIdentity || null,
      candidate: sourceMetadata.candidateGraph?.canonicalGraphIdentity || null
    }),
    graphProjectionPolicy: "graph-is-independent-endpoint-contained-subset",
    graphProjection: Object.freeze({
      sourceBounds: sourceMetadata.connectionGraph?.sourceBounds || sourceMetadata.connectionGraph?.bounds || null,
      requestedBounds: bounds,
      policy: "canonical-graph-endpoint-contained-subset",
      canonicalGraphIdentity: sourceMetadata.canonicalGraphIdentity || null
    }),
    anchorCount: sourceMetadata.anchorCount,
    uniqueAnchorCount: sourceMetadata.uniqueAnchorCount,
    duplicateCoordinateGroups: sourceMetadata.duplicateCoordinateGroups || Object.freeze([]),
    candidateEdgeCount: sourceMetadata.candidateEdgeCount,
    mstEdges: sourceMetadata.mstEdges || Object.freeze([]),
    mstEdgeCount: sourceMetadata.mstEdgeCount,
    extraEdges: sourceMetadata.extraEdges || Object.freeze([]),
    extraEdgeCount: sourceMetadata.extraEdgeCount,
    selectedEdgeCount: sourceMetadata.selectedEdgeCount,
    routeSequence: sourceMetadata.routeSequence || Object.freeze([]),
    hubAnchorId: sourceMetadata.hubAnchorId || null,
    protectedConnectors,
    repair,
    featureHashes: sourceMetadata.featureHashes || Object.freeze({}),
    raster,
    rasterHash: sourceMetadata.rasterHash,
    definitionHash: sourceMetadata.definitionHash,
    dependencyHash: sourceMetadata.dependencyHash,
    materializedPlanHash: sourceMetadata.materializedPlanHash,
    seedPolicy: sourceMetadata.seedPolicy,
    seed: sourceMetadata.seed,
    provenance: sourceMetadata.provenance,
    work,
    workUpperBound: sourceMetadata.workUpperBound,
    memoryEstimateBytes: sourceMetadata.memoryEstimateBytes,
    memoryUpperBound: sourceMetadata.memoryUpperBound,
    memoryBreakdown: sourceMetadata.memoryBreakdown,
    memory: sourceMetadata.memory,
    preflight: sourceMetadata.preflight,
    canonicalRasterBounds,
    canonicalRasterHash,
    rasterProjectionPolicy: projectedRaster?.cropPolicy || "canonical-raster-grid-crop",
    projectionPolicy: payload.projectionPolicy || "k2-canonical-raster-grid-crop+partial-geometry-clip",
    structuredSubset: payload.structuredSubset === true
  });
}

export class SecondaryFeatureSet {
  constructor(options = {}) {
    validateK2SemanticInputIdentityVersion(options.secondaryInputIdentityVersion);
    if (options.generationIdentityVersion !== undefined && !['mme-generation-v1', 'mme-generation-v2'].includes(options.generationIdentityVersion)) fail('$secondary.generationIdentityVersion', 'unsupported generation ABI');
    const geometryV2 = options.generationIdentityVersion === 'mme-generation-v2';
    if (options.secondaryInputIdentityVersion && !geometryV2) fail('$secondary.secondaryInputIdentityVersion', 'K2 semantic input v2 requires explicit mme-generation-v2');
    const definitionSource = options.definition || options;
    const definition = normalizeDefinition(definitionSource);
    const forbiddenOptionKeys = new Set(["k2", "k2Output", "road", "route", "settlementGraph", "connectionGraph", "secondaryFeatures", "gameplay", "callback", "algorithmImplementation"]);
    for (const key of Object.keys(options)) if (forbiddenOptionKeys.has(key)) fail(`$options.${key}`, "K2 downstream/gameplay feedbackは許可されません");
    const settlementIntent = options.settlementIntent || options.settlementIntentSnapshot;
    const biomeArchitecture = options.biomeArchitecture || options.biomeAssignment;
    const ecotone = options.ecotone || options.ecotonePlan || options.ecotoneProfile || null;
    const k1 = options.k1 || options.primaryNaturalFeatures || options.primaryNaturalFeatureSet || options.primaryNaturalFeatureMap || null;
    if (!settlementIntent) fail("$settlementIntent", "explicit current Settlement Intent inputが必要です");
    if (!biomeArchitecture) fail("$biomeArchitecture", "Gate I Biome Architecture inputが必要です");
    if (k1 && (k1.kind === SECONDARY_FEATURE_SET_KIND || SECONDARY_FEATURE_KINDS.includes(k1.featureKind))) fail("$k1", "K2 output/self dependencyは許可されません");
    const canonicalBounds = canonicalBoundsHint(definition, options, settlementIntent, biomeArchitecture, ecotone, k1);
    const intent = normalizeSettlementIntent(settlementIntent, canonicalBounds);
    const constraintsSource = {
      ...(definition.constraints || {}),
      ...(isPlainObject(options.constraints) ? options.constraints : {})
    };
    for (const key of SECONDARY_CONSTRAINT_KEYS) if (options[key] !== undefined) constraintsSource[key] = options[key];
    const budget = isPlainObject(options.budget) ? options.budget : {};
    for (const key of ["maxWork", "maxMemoryBytes", "maxOutputCells"]) if (budget[key] !== undefined && options[key] === undefined && constraintsSource[key] === undefined) constraintsSource[key] = budget[key];
    const constraints = normalizeSecondaryConstraints(constraintsSource, "$secondary.constraints");
    if (intent.anchors.length > constraints.maxAnchors) fail("$secondary.anchors", `anchor countが上限を超えています: ${intent.anchors.length} > ${constraints.maxAnchors}`);
    for (const [name, value] of [["biomeArchitecture", biomeArchitecture], ["ecotone", ecotone], ["k1", k1]]) ensureInputBounds(value, canonicalBounds, `$${name}`);
    const preflight = estimateSecondaryFeaturePreflight({
      bounds: canonicalBounds,
      settlementIntent: intent,
      kind: definition.kind,
      constraints,
      ...(geometryV2 ? { generationIdentityVersion: 'mme-generation-v2' } : {}),
      protectedConnectors: definition.protectedConnectors
    });
    assertPreflight(preflight, constraints);
    this.definition = definition;
    this.id = definition.id;
    this.featureKind = definition.kind;
    this.kind = definition.kind;
    this.semanticContract = Object.freeze({
      inputContract: definition.kind === "road" ? "settlement-points+delaunay-natural-constraints"
        : definition.kind === "route" ? "ordered-settlement-itinerary+natural-constraints"
          : definition.kind === "settlement-connection" ? "weighted-hub-settlement-connections+natural-constraints"
            : "settlement-points+deterministic-infrastructure-mst+natural-constraints",
      effectiveConstraints: Object.freeze([...SECONDARY_CONSTRAINT_KEYS].filter(key => constraints[key] !== undefined)),
      geometryRole: definition.kind === "road" ? "general-road-network"
        : definition.kind === "route" ? "ordered-route-corridor"
          : definition.kind === "settlement-connection" ? "settlement-hub-connection-geometry"
            : "infrastructure-corridor-geometry",
      fidelityEvidence: definition.kind === "road" ? "Delaunay→MST→seed-aware-extra→bounded-A*→raster"
        : definition.kind === "route" ? "stable-role/id-itinerary→bounded-A*→raster"
          : definition.kind === "settlement-connection" ? "stable-weight/id-hub-and-spoke→bounded-A*→raster"
            : "Delaunay→deterministic-MST→bounded-A*→raster"
    });
    this.settlementIntent = intent;
    this.biomeArchitecture = biomeArchitecture;
    this.ecotone = ecotone;
    this.k1 = k1;
    this.bounds = canonicalBounds;
    this.canonicalBounds = canonicalBounds;
    this.regionBounds = canonicalBounds;
    this.worldSeed = uint32(options.worldSeed ?? options.seed ?? definition.worldSeed ?? 0);
    this.regionIdentity = String(options.regionIdentity ?? options.regionId ?? definition.regionIdentity ?? "worldgen45-region");
    this.regionIdentityHash = String(options.regionIdentityHash ?? definition.regionIdentityHash ?? hashValue("k2-region", { regionIdentity: this.regionIdentity, bounds: canonicalBounds }));
    this.constraints = constraints;
    if (geometryV2) this.generationIdentityVersion = 'mme-generation-v2';
    if (options.secondaryInputIdentityVersion) this.secondaryInputIdentityVersion = options.secondaryInputIdentityVersion;
    this.maxWork = constraints.maxWork;
    this.maxMemoryBytes = constraints.maxMemoryBytes;
    this.maxOutputCells = constraints.maxOutputCells;
    this.protectedConnectors = definition.protectedConnectors;
    this.resourceDefinitionHash = definition.resourceDefinitionHash || null;
    this.definitionHash = hashValue("k2-definition", {
      version: geometryV2 ? SECONDARY_FEATURE_VERSION_V2 : SECONDARY_FEATURE_VERSION,
      id: definition.id,
      stage: definition.stage,
      kind: definition.kind,
      sources: definition.sources,
      algorithm: definition.algorithm || null,
      constraints: definition.constraints,
      protectedConnectors: definition.protectedConnectors,
      resourceDefinitionHash: this.resourceDefinitionHash
    });
    this.dependencyIdentity = Object.freeze({
      ...(this.secondaryInputIdentityVersion ? { secondaryInputIdentityVersion: this.secondaryInputIdentityVersion } : {}),
      ...(geometryV2 ? { generationIdentityVersion: 'mme-generation-v2', geometryAlgorithm: 'delaunay-v2' } : {}),
      settlementIntent: inputIdentity(intent, "settlementIntent", "current-gate-i-settlement-intent", this.secondaryInputIdentityVersion),
      biomeArchitecture: inputIdentity(biomeArchitecture, "biomeArchitecture", "gate-i-biome-architecture", this.secondaryInputIdentityVersion),
      ...(ecotone ? { ecotone: inputIdentity(ecotone, "ecotone", "gate-j-ecotone", this.secondaryInputIdentityVersion) } : {}),
      ...(k1 ? { k1: inputIdentity(k1, "k1", "gate-k1-primary-natural-features", this.secondaryInputIdentityVersion) } : {}),
      resolvedSources: Object.freeze(options.resolvedSourceIdentities || definition.sources),
      constraints,
      algorithmPolicy: SECONDARY_FEATURE_NETWORK_POLICY,
      declaredAlgorithm: definition.algorithm || null
    });
    this.dependencyHash = hashValue("k2-effective-dependency", this.dependencyIdentity);
    this.preflight = preflight;
    this._queryStats = {
      canonicalEnvelopeGenerationCount: 0,
      directMaterializeCount: 0,
      directValueAtCount: 0,
      directSampleCount: 0,
      fixedMapConstructionCount: 0,
      chunkedMapConstructionCount: 0
    };
    this._canonicalEnvelope = null;
  }

  _generateEnvelope() {
    if (!this._canonicalEnvelope) {
      this._queryStats.canonicalEnvelopeGenerationCount += 1;
      this._canonicalEnvelope = buildSecondaryEnvelope(this);
    }
    return this._canonicalEnvelope;
  }

  queryDiagnostics() {
    return Object.freeze({ ...this._queryStats });
  }

  materialize(boundsValue = this.bounds) {
    const target = normalizeWorldgen45Bounds(boundsValue, "$secondary.materialize.bounds");
    if (!boundsContains(this.bounds, target)) fail("$secondary.materialize.bounds", "requested boundsがcanonical bounds外です");
    this._queryStats.directMaterializeCount += 1;
    return snapshotFromEnvelope(cropSecondaryFeatureSet(
      this._generateEnvelope(),
      target,
      { path: "$secondary.materialize.crop" }
    ));
  }

  sample(x, y) {
    const target = requestedBoundsForCell(this.bounds, x, y);
    this._queryStats.directSampleCount += 1;
    return canonicalRasterValueAt(this._generateEnvelope(), target.x, target.y, "$secondary.sample");
  }

  valueAt(x, y) {
    const target = requestedBoundsForCell(this.bounds, x, y);
    this._queryStats.directValueAtCount += 1;
    return canonicalRasterValueAt(this._generateEnvelope(), target.x, target.y, "$secondary.valueAt");
  }

  feature(id, boundsValue = this.bounds) {
    const snapshot = this.materialize(boundsValue);
    return snapshot.features.find(feature => feature.id === String(id) || feature.canonicalFeatureId === String(id)) || null;
  }

  createFixedMap(options = {}) {
    return new SecondaryFeatureMap(this, "fixed", options);
  }

  createChunkedMap(options = {}) {
    return new SecondaryFeatureMap(this, "chunked", options);
  }

  createFixed(options = {}) {
    return this.createFixedMap(options);
  }

  createChunked(options = {}) {
    return this.createChunkedMap(options);
  }
}

export class SecondaryFeatureMap {
  constructor(set, backend, options = {}) {
    if (!(set instanceof SecondaryFeatureSet)) fail("$secondary.map", "SecondaryFeatureSetが必要です");
    if (!["fixed", "chunked"].includes(backend)) fail("$secondary.map.backend", "fixedまたはchunkedが必要です");
    set._queryStats[backend === "fixed" ? "fixedMapConstructionCount" : "chunkedMapConstructionCount"] += 1;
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
      valueType: "feature-set",
      worldSeed: set.worldSeed,
      regionId: set.regionIdentity,
      regionIdentityHash: set.regionIdentityHash,
      pipelineId: `secondary-features-${set.featureKind}`,
      pipelineIdentityHash: set.dependencyHash,
      definitionHash: set.definitionHash,
      nodeId: `k2-${set.featureKind}`,
      maxMemoryBytes: options.maxMemoryBytes ?? set.maxMemoryBytes,
      maxOutputCells: options.maxOutputCells ?? set.maxOutputCells,
      cache: this._cache,
      protectedConnectorsHash: hashValue("k2-protected-connectors", set.protectedConnectors),
      params: set.constraints,
      generatorInputs: set.dependencyIdentity,
      generate: invocation => set._generateEnvelope(invocation),
      cropValue: cropSecondaryFeatureSet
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
    if (this.mode !== "chunked") fail("$secondary.map", "fixed mapにはchunk取得がありません");
    return snapshotFromEnvelope(this._map.getChunk(chunkX, chunkY));
  }

  ensureRegion(requestedBounds = this.bounds) {
    return this.get(requestedBounds);
  }

  valueAt(x, y) {
    return this.get(requestedBoundsForCell(this.bounds, x, y)).raster.value.data[0];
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

function requestedBoundsForCell(bounds, x, y) {
  const pointX = Number(x), pointY = Number(y);
  if (!Number.isInteger(pointX) || !Number.isInteger(pointY)) fail("$secondary.valueAt", "整数座標が必要です");
  if (!cropPointWithin(bounds, { x: pointX, y: pointY })) fail("$secondary.valueAt", "bounds外です");
  return { x: pointX, y: pointY, width: 1, height: 1 };
}

export class SecondaryFeatureRegistry {
  constructor() {
    this._entries = new Map(SECONDARY_FEATURE_KINDS.map(kind => [kind, Object.freeze({
      namespace: "worldgen45.secondary-features",
      kind,
      featureKind: kind,
      outputType: "feature-set",
      hostOwned: true,
      deterministic: true,
      bounded: true,
      readOnlyInputs: true,
      semanticContract: kind === "road" ? "Delaunay-MST-extra-A*-raster"
        : kind === "route" ? "ordered-itinerary-A*-raster"
          : kind === "settlement-connection" ? "weighted-hub-A*-raster"
            : "MST-A*-raster"
    })]));
    Object.freeze(this);
  }

  list() {
    return Object.freeze([...SECONDARY_FEATURE_KINDS]);
  }

  resolve(kind, { required = true } = {}) {
    const entry = this._entries.get(String(kind));
    if (!entry && required) fail("$secondary.kind", `formal K2 kindではありません: ${String(kind)}`);
    return entry || null;
  }

  create(definitionOrKind = {}, options = {}) {
    const definition = typeof definitionOrKind === "string" ? { kind: definitionOrKind } : definitionOrKind;
    const kind = String(definition?.kind || options.featureKind || "road");
    this.resolve(kind);
    return new SecondaryFeatureSet({ ...options, definition: { ...definition, kind, stage: "secondary" } });
  }
}

export function createSecondaryFeatureRegistry() {
  return new SecondaryFeatureRegistry();
}

export const SECONDARY_FEATURE_REGISTRY = createSecondaryFeatureRegistry();

export function secondaryFeatureKinds() {
  return SECONDARY_FEATURE_KINDS;
}

export function createSecondaryFeatureSet(definitionOrOptions = {}, options = {}) {
  const definition = definitionOrOptions?.definition || definitionOrOptions;
  const merged = definitionOrOptions?.definition
    ? { ...definitionOrOptions, ...options }
    : { ...options, definition };
  return SECONDARY_FEATURE_REGISTRY.create(definition, merged);
}

export const createSecondaryFeatureGraph = createSecondaryFeatureSet;
export const createSecondaryFeatures = createSecondaryFeatureSet;
export const createMacroFeatureNetwork = createSecondaryFeatureSet;

export function materializeSecondaryFeatureSet(definitionOrOptions = {}, options = {}) {
  return createSecondaryFeatureSet(definitionOrOptions, options).materialize(options.bounds || options.requestedBounds);
}
