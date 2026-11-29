import { WORLD_GEOGRAPHY_LEGACY_SEMANTIC_BRIDGES } from "./world-geography-legacy-semantic.generated.js";
import { K2_SEMANTIC_INPUT_IDENTITY_V2 } from './k2-semantic-input.js';
import { MOD3_LIMITS } from "../mods3/constants.js";
import { createIncrementalHash32, stableStringify } from "../mods3/hash.js";
import { assertMod3PackKeys } from "../mods3/pack-identity.js";
import {
  boundsContains,
  boundsKey,
  cropTypedValue,
  intersectBounds,
  normalizeWorldgen45Bounds,
  sameBounds
} from "./canonical-window.js";
import { cloneTypedValue, isTypedValue, snapshotValue } from "./types.js";
import {
  chunkBounds,
  chunkKey
} from "./chunked-geography-map.js";
import { estimateSecondaryFeaturePreflight, cropSecondaryFeatureSet } from "./macro-feature-network.js";
import { estimateMacroLandmassWorkUpperBound } from "./macro-landmass.js";
import { estimateEnvironmentalFieldWorkUpperBound } from "./environmental-field-operators.js";
import {
  cropPrimaryNaturalFeatureSet,
  estimatePrimaryNaturalFeatureWorkUpperBound
} from "./primary-natural-features.js";
import { estimateBiomeArchitectureWorkUpperBound } from "./biome-architecture-gate-i.js";
import { estimateEcotonePlanWorkUpperBound } from "./ecotone-gate-j.js";
import {
  isWorldGeographyPlan,
  materializeWorldGeographyPlan
} from "./world-geography-plan.js";

const COMPOSITE_BACKEND_VERSION = "worldgen45-gate-m-v1";
const CONTINUATION_DESCRIPTOR_VERSION = "worldgen45-gate-m-continuation-v1";
const CONTINUATION_GEOMETRY_V2_VERSION = 'worldgen45-gate-m-continuation-geometry-v2';
export const WORLD_GEOGRAPHY_SEMANTIC_CONTENT_IDENTITY = 'world-geography-semantic-v1';
export const WORLD_GEOGRAPHY_SEMANTIC_CONTINUATION_VERSION = 'worldgen45-gate-m-continuation-semantic-v3';
export const WORLD_GEOGRAPHY_K2_SEMANTIC_CONTINUATION_VERSION = 'worldgen45-gate-m-continuation-k2-semantic-v4';
const SEMANTIC_CONTENT_HASH_PREFIX = 'world-geography-semantic-content-v1';
// Snapshot keys are weak: clearing the ordinary canonical cache also releases
// its semantic identity. No raster copy or extra retained canonical window.
const semanticIdentityBySnapshot = new WeakMap();
const verifiedContinuationTransitions = new WeakMap();
const MAX_MEMORY_BYTES = MOD3_LIMITS.worldgen45.maxMemoryBytes;
const MAX_OUTPUT_CELLS = MOD3_LIMITS.worldgen45.maxOutputCells;
export const WORLD_GEOGRAPHY_COMPOSITE_WORK_LIMIT = 64 * 1024 * 1024;
const DEFAULT_WORK_LIMIT = WORLD_GEOGRAPHY_COMPOSITE_WORK_LIMIT;
const DEFAULT_CHUNK_CACHE_LIMIT = 96;
const SAFE_HASH = /^[0-9a-z.-]{8,512}$/i;
const STAGE_NAMES = Object.freeze([
  "landmass",
  "fields",
  "primaryNaturalFeatures",
  "biomeAssignment",
  "ecotones",
  "secondaryFeatures",
  "connectorPlan",
  "repairMetadata"
]);
const GATE_M_OWN_WORK_CATEGORIES = Object.freeze([
  "canonicalFingerprint",
  "cropProjection",
  "croppedFingerprint",
  "returnedClone",
  "compositeMetadataAssembly"
]);

function createGateMWorkObserver() {
  return Object.fromEntries(GATE_M_OWN_WORK_CATEGORIES.map(category => [category, 0]));
}

function addObservedGateMWork(observer, category, amount = 1) {
  if (!observer || !GATE_M_OWN_WORK_CATEGORIES.includes(category)) return;
  const value = Number(amount);
  if (!Number.isSafeInteger(value) || value < 0) return;
  observer[category] += value;
}

function observedGateMTotal(observer) {
  return GATE_M_OWN_WORK_CATEGORIES.reduce((sum, category) => sum + Number(observer?.[category] || 0), 0);
}

function freezeGateMObservedWork(observer) {
  const values = Object.fromEntries(GATE_M_OWN_WORK_CATEGORIES.map(category => [
    category,
    Number(observer?.[category] || 0)
  ]));
  return Object.freeze({
    ...values,
    observedCanonicalFingerprintWork: values.canonicalFingerprint,
    observedCropProjectionWork: values.cropProjection,
    observedCroppedFingerprintWork: values.croppedFingerprint,
    observedReturnedCloneWork: values.returnedClone,
    observedCompositeMetadataAssemblyWork: values.compositeMetadataAssembly,
    observedGateMOwnWork: observedGateMTotal(values)
  });
}

function recordObservedGateMWork(target, candidate) {
  for (const category of GATE_M_OWN_WORK_CATEGORIES) {
    target[category] = Math.max(Number(target[category] || 0), Number(candidate?.[category] || 0));
  }
}

function isPlainObject(value) {
  if (!value || typeof value !== "object") return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function fail(path, message, code = "WORLD_GEOGRAPHY_BACKEND_ERROR") {
  const error = new Error(`${path}: ${message}`);
  error.code = code;
  throw error;
}

function positiveInteger(value, path, maximum = Number.MAX_SAFE_INTEGER) {
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < 1 || number > maximum) fail(path, "正のsafe integerが必要です");
  return number;
}

function uint32(value, path) {
  const number = Number(value);
  if (!Number.isInteger(number) || number < 0 || number > 0xffffffff) fail(path, "uint32範囲の整数が必要です");
  return number >>> 0;
}

function safeAdd(left, right, path) {
  if (!Number.isSafeInteger(left) || !Number.isSafeInteger(right) || left < 0 || right < 0 || left > Number.MAX_SAFE_INTEGER - right) {
    fail(path, "safe arithmetic overflowです", "WORLD_GEOGRAPHY_PREFLIGHT_REJECTED");
  }
  return left + right;
}

function safeMultiply(left, right, path) {
  if (!Number.isSafeInteger(left) || !Number.isSafeInteger(right) || left < 0 || right < 0 || left !== 0 && right > Math.floor(Number.MAX_SAFE_INTEGER / left)) {
    fail(path, "safe arithmetic overflowです", "WORLD_GEOGRAPHY_PREFLIGHT_REJECTED");
  }
  return left * right;
}

function boundedLimit(value, fallback, hardMaximum, path) {
  if (value === undefined || value === null) return fallback;
  const requested = positiveInteger(value, path, Number.MAX_SAFE_INTEGER);
  return Math.min(requested, hardMaximum);
}

function normalizedBackendPolicy(plan) {
  const policy = plan?.backendPolicy;
  if (!isPlainObject(policy) || !["fixed", "chunked"].includes(policy.mode)) {
    fail("$plan.backendPolicy", "fixedまたはchunkedのplan backend policyが必要です");
  }
  if (policy.mode === "fixed" && policy.chunkSize !== undefined) fail("$plan.backendPolicy.chunkSize", "fixedではchunkSizeを指定できません");
  if (policy.mode === "chunked" && ![16, 32, 64].includes(policy.chunkSize)) fail("$plan.backendPolicy.chunkSize", "16・32・64のいずれかが必要です");
  if (policy.cacheLimit !== undefined) positiveInteger(policy.cacheLimit, "$plan.backendPolicy.cacheLimit", 4096);
  const canonicalStrategy = policy.canonicalStrategy === undefined ? "finite-single-window" : String(policy.canonicalStrategy);
  const windowPolicy = policy.windowPolicy === undefined ? "one-canonical-window-crop" : String(policy.windowPolicy);
  return Object.freeze({
    mode: policy.mode,
    ...(policy.chunkSize === undefined ? {} : { chunkSize: policy.chunkSize }),
    ...(policy.cacheLimit === undefined ? {} : { cacheLimit: policy.cacheLimit }),
    canonicalStrategy,
    windowPolicy
  });
}

function sameBackendPolicy(left, right) {
  if (!left || !right || left.mode !== right.mode) return false;
  if ((left.chunkSize ?? null) !== (right.chunkSize ?? null)) return false;
  if ((left.cacheLimit ?? null) !== (right.cacheLimit ?? null)) return false;
  return (left.canonicalStrategy ?? "finite-single-window") === right.canonicalStrategy
    && (left.windowPolicy ?? "one-canonical-window-crop") === right.windowPolicy;
}

function validatePlan(plan) {
  if (!isWorldGeographyPlan(plan)) fail("$plan", "WorldGeographyPlanが必要です");
  if (!plan.canonicalBounds) fail("$plan.canonicalBounds", "canonical boundsが必要です");
  normalizedBackendPolicy(plan);
  return plan;
}

function validateMapOptions(options, mode) {
  if (!isPlainObject(options)) fail("$options", "options objectが必要です");
  for (const key of [
    "canonicalSnapshot", "materializedSnapshot", "stageResults", "generatedChunks", "canonicalCache",
    "snapshot", "sourceSnapshot", "canonicalWindow", "stages", "cache", "chunks"
  ]) {
    if (Object.prototype.hasOwnProperty.call(options, key)) fail(`$options.${key}`, "caller supplied derived snapshot/cacheは許可されません");
  }
  if (options.backend !== undefined && options.backend !== mode) fail("$options.backend", "plan backend policyとのmode mismatchです");
  if (options.mode !== undefined && options.mode !== mode) fail("$options.mode", "plan backend policyとのmode mismatchです");
  if (options.backendPolicy !== undefined) fail("$options.backendPolicy", "MOD宣言のbackend policyをcaller optionで上書きできません");
  if (mode === "fixed" && options.chunkSize !== undefined) fail("$options.chunkSize", "fixed backendではchunkSizeを指定できません");
}

function cacheLimitFor(plan, mode, options) {
  const policy = normalizedBackendPolicy(plan);
  if (options.cacheLimit !== undefined && policy.cacheLimit !== undefined && Number(options.cacheLimit) !== policy.cacheLimit) {
    fail("$options.cacheLimit", "plan backend policyのcacheLimitと一致しません");
  }
  const fallback = mode === "chunked" ? DEFAULT_CHUNK_CACHE_LIMIT : 1;
  const limit = options.cacheLimit ?? policy.cacheLimit ?? fallback;
  if (limit === Infinity) return Infinity;
  return positiveInteger(limit, "$options.cacheLimit", 4096);
}

function stageCount(plan, key) {
  if (key === "fields") return Array.isArray(plan.fields) ? plan.fields.length : 0;
  if (key === "primaryNaturalFeatures") return Array.isArray(plan.primaryNetworks) ? plan.primaryNetworks.length : 0;
  if (key === "ecotones") return Array.isArray(plan.ecotones) ? plan.ecotones.length : 0;
  if (key === "secondaryFeatures") return Array.isArray(plan.secondaryNetworks) ? plan.secondaryNetworks.length : 0;
  return 1;
}

function safeSum(values, path) {
  return values.reduce((sum, value, index) => safeAdd(sum, value, `${path}[${index}]`), 0);
}

function safeCeilDivide(value, divisor, path) {
  if (!Number.isSafeInteger(value) || value < 0 || !Number.isSafeInteger(divisor) || divisor < 1) {
    fail(path, "safe arithmetic operandが不正です", "WORLD_GEOGRAPHY_PREFLIGHT_REJECTED");
  }
  return Math.floor(safeAdd(value, divisor - 1, `${path}.rounding`) / divisor);
}

function accountingTotal(accountings, key, path) {
  return safeSum(accountings.map((accounting, index) => {
    const value = Number(accounting?.[key] ?? 0);
    if (!Number.isSafeInteger(value) || value < 0) fail(`${path}[${index}]`, "stage accountingがsafe integerではありません", "WORLD_GEOGRAPHY_PREFLIGHT_REJECTED");
    return value;
  }), path);
}

function hashAccountingUnits(stageAccountings, rootMetadataBytes, path) {
  const canonicalRasterBytes = accountingTotal(stageAccountings, "canonicalRasterBytes", `${path}.canonicalRasterBytes`);
  const canonicalCellMetadataBytes = accountingTotal(stageAccountings, "canonicalCellMetadataBytes", `${path}.canonicalCellMetadataBytes`);
  const structuredGeometryUpperBoundBytes = accountingTotal(
    stageAccountings,
    "canonicalStructuredGeometryBytes",
    `${path}.structuredGeometryUpperBoundBytes`
  );
  const featureMetadataBytes = accountingTotal(stageAccountings, "canonicalFeatureMetadataBytes", `${path}.featureMetadataBytes`);
  const graphMetadataBytes = accountingTotal(stageAccountings, "canonicalGraphMetadataBytes", `${path}.graphMetadataBytes`);
  const canonicalTypedBytes = safeSum([
    safeMultiply(canonicalRasterBytes, 2, `${path}.canonicalRasterBytes.units`),
    safeMultiply(canonicalCellMetadataBytes, 2, `${path}.canonicalCellMetadataBytes.units`)
  ], `${path}.canonicalTypedBytes`);
  // Hash units deliberately use a logical structure convention rather than
  // treating memory bytes as wall-clock work: one typed byte is one unit;
  // structured/object upper-bound bytes are normalized by conservative
  // ownership ratios; metadata receives a separate fixed framing allowance.
  const structuredUnits = safeCeilDivide(structuredGeometryUpperBoundBytes, 4, `${path}.structuredUnits`);
  const metadataUnits = safeCeilDivide(
    safeSum([featureMetadataBytes, graphMetadataBytes, rootMetadataBytes], `${path}.metadataBytes`),
    2,
    `${path}.metadataUnits`
  );
  const singleTraversal = safeSum([
    canonicalTypedBytes,
    structuredUnits,
    metadataUnits,
    8_192
  ], `${path}.singleTraversal`);
  return Object.freeze({
    canonicalRasterBytes,
    canonicalCellMetadataBytes,
    structuredGeometryUpperBoundBytes,
    featureMetadataBytes,
    graphMetadataBytes,
    rootMetadataBytes,
    canonicalTypedBytes,
    structuredUnits,
    metadataUnits,
    singleTraversal
  });
}

function boundedConstraint(record, key, fallback, maximum, path) {
  const value = record?.constraints?.[key];
  if (value === undefined || value === null) return fallback;
  return positiveInteger(value, `${path}.${key}`, maximum);
}

function k1MemoryAccounting(record, cells, index) {
  const path = `$preflight.k1[${index}]`;
  const maxFeatures = boundedConstraint(
    record,
    "maxFeatures",
    Math.min(1024, Math.max(64, cells)),
    Math.min(MAX_OUTPUT_CELLS, safeMultiply(cells, 4, `${path}.maxFeaturesLimit`)),
    path
  );
  const maxRiverSources = boundedConstraint(record, "maxRiverSources", Math.min(64, maxFeatures, cells), cells, path);
  const maxPathLength = boundedConstraint(record, "maxPathLength", Math.min(cells, 512), cells, path);
  const maxComponentFeatures = Math.min(maxFeatures, cells);
  const maxCoastItems = Math.min(maxFeatures, safeMultiply(cells, 4, `${path}.maxCoastItems`));
  const maxRiverPoints = safeMultiply(maxRiverSources, safeAdd(maxPathLength, 1, `${path}.maxRiverPointsLength`), `${path}.maxRiverPoints`);
  const maxComponentPoints = safeMultiply(cells, 2, `${path}.maxComponentPoints`);
  const maxCoastPoints = safeMultiply(maxCoastItems, 2, `${path}.maxCoastPoints`);
  const maxPointCount = safeSum([maxRiverPoints, maxComponentPoints, maxCoastPoints], `${path}.maxPointCount`);
  const maxFeatureCount = safeSum([
    maxRiverSources,
    cells,
    safeMultiply(maxComponentFeatures, 2, `${path}.maxComponentFeatures`),
    maxCoastItems
  ], `${path}.maxFeatureCount`);
  const outputBytes = safeMultiply(cells, 41, `${path}.outputCellBytes`);
  const workingBytes = safeMultiply(cells, 110, `${path}.workingCellMetadataBytes`);
  const geometryObjectBytes = safeMultiply(maxFeatureCount, 512, `${path}.geometryObjectBytes`);
  const geometryPointBytes = safeMultiply(maxPointCount, 64, `${path}.geometryPointBytes`);
  const geometrySerializedBytes = safeAdd(
    safeMultiply(maxPointCount, 96, `${path}.geometrySerializedPointBytes`),
    safeMultiply(maxFeatureCount, 1024, `${path}.geometrySerializedFeatureBytes`),
    `${path}.geometrySerializedBytes`
  );
  const structuredGeometryUpperBoundBytes = safeSum(
    [geometryObjectBytes, geometryPointBytes, geometrySerializedBytes],
    `${path}.structuredGeometryUpperBoundBytes`
  );
  const transientBytes = safeSum([
    safeMultiply(cells, 2024, `${path}.transientCellBytes`),
    safeMultiply(maxRiverSources, 128, `${path}.transientRiverBytes`),
    safeMultiply(maxPathLength, 80, `${path}.transientPathBytes`)
  ], `${path}.transientBytes`);
  const featureMetadataBytes = safeAdd(4096, safeMultiply(maxFeatureCount, 128, `${path}.featureMetadata`), `${path}.featureMetadataTotal`);
  const graphMetadataBytes = 512;
  const rasterBytes = safeMultiply(outputBytes, 5, `${path}.rasterBytes`);
  const stageBytes = safeSum([
    rasterBytes,
    workingBytes,
    structuredGeometryUpperBoundBytes,
    featureMetadataBytes,
    graphMetadataBytes,
    transientBytes
  ], `${path}.stageBytes`);
  return Object.freeze({
    rasterBytes,
    cellMetadataArraysBytes: workingBytes,
    structuredGeometryUpperBoundBytes,
    featureMetadataBytes,
    graphMetadataBytes,
    transientBytes,
    stageBytes,
    canonicalRasterBytes: outputBytes,
    canonicalCellMetadataBytes: 0,
    canonicalStructuredGeometryBytes: structuredGeometryUpperBoundBytes,
    canonicalFeatureMetadataBytes: featureMetadataBytes,
    canonicalGraphMetadataBytes: graphMetadataBytes,
    detail: Object.freeze({
      maxFeatures,
      maxRiverSources,
      maxPathLength,
      maxFeatureCount,
      maxPointCount,
      geometryUpperBoundBytes: structuredGeometryUpperBoundBytes
    })
  });
}

function k2MemoryAccounting(plan, record, cells, index) {
  const path = `$preflight.k2[${index}]`;
  const anchors = Array.isArray(plan.settlementIntent?.anchors) ? plan.settlementIntent.anchors : [];
  const uniqueCoordinates = new Set(anchors.map(anchor => `${anchor.x},${anchor.y}`));
  const anchorCount = anchors.length;
  const uniqueCount = uniqueCoordinates.size;
  const connectors = Array.isArray(record?.protectedConnectors) ? record.protectedConnectors : [];
  const connectorCount = connectors.length;
  const connectorSegments = connectors.reduce((sum, connector) => sum + Math.max(0, (connector.points || []).length - 1), 0);
  const kind = record?.kind || "road";
  const maxCandidateEdges = boundedConstraint(record, "maxCandidateEdges", 4096, MOD3_LIMITS.worldgen45.secondaryCandidateEdges, path);
  const maxExtraEdges = boundedConstraint(record, "maxExtraEdges", 64, MOD3_LIMITS.worldgen45.secondaryExtraEdges, path);
  const extraEdgeRatio = Number.isFinite(Number(record?.constraints?.extraEdgeRatio))
    ? Number(record.constraints.extraEdgeRatio) : 0.35;
  const maxFeatures = boundedConstraint(record, "maxFeatures", MAX_OUTPUT_CELLS, MAX_OUTPUT_CELLS, path);
  const maxPathLength = boundedConstraint(record, "maxPathLength", MOD3_LIMITS.worldgen45.secondaryPathLength, MOD3_LIMITS.worldgen45.secondaryPathLength, path);
  const maxRepairAttempts = boundedConstraint(record, "maxRepairAttempts", 8, MOD3_LIMITS.worldgen45.secondaryRepairAttempts, path);
  const candidateEdges = uniqueCount < 3
    ? Math.max(0, uniqueCount - 1)
    : Math.max(1, Math.min(maxCandidateEdges, 3 * uniqueCount - 6));
  const mstEdgeUpperBound = Math.min(candidateEdges, Math.max(0, uniqueCount - 1));
  const availableExtraEdgeUpperBound = Math.max(0, candidateEdges - mstEdgeUpperBound);
  const extraEdges = kind === "road"
    ? Math.min(maxExtraEdges, availableExtraEdgeUpperBound, Math.floor(availableExtraEdgeUpperBound * extraEdgeRatio))
    : 0;
  const networkFeatureCount = kind === "road"
    ? Math.max(0, Math.min(uniqueCount - 1 + extraEdges, candidateEdges))
    : Math.max(0, uniqueCount - 1);
  const featureCount = safeAdd(networkFeatureCount, connectorSegments, `${path}.featureCount`);
  const pathAttemptUpperBound = safeAdd(
    networkFeatureCount,
    safeMultiply(connectorSegments, safeAdd(maxRepairAttempts, 1, `${path}.repairAttemptCount`), `${path}.protectedPathAttempts`),
    `${path}.pathAttemptUpperBound`
  );
  const pathCells = Math.min(cells, safeAdd(maxPathLength, 1, `${path}.pathCells`));
  const featureGeometryBytes = safeMultiply(safeMultiply(featureCount, pathCells, `${path}.featureGeometryCells`), 24, `${path}.featureGeometryBytes`);
  const candidateEdgeBytes = safeMultiply(candidateEdges, 80, `${path}.candidateEdgeBytes`);
  const networkEdgeBytes = safeMultiply(networkFeatureCount, 96, `${path}.networkEdgeBytes`);
  const connectorBytes = safeAdd(
    safeMultiply(connectorCount, 256, `${path}.connectorMetadataBytes`),
    safeMultiply(connectorSegments, 96, `${path}.connectorSegmentBytes`),
    `${path}.connectorBytes`
  );
  const rasterBytes = cells;
  const pathScratchBytes = safeMultiply(cells, 32, `${path}.pathScratchBytes`);
  const pathHeapBytes = safeMultiply(cells, 8, `${path}.pathHeapBytes`);
  const anchorBytes = safeMultiply(anchorCount, 96, `${path}.anchorBytes`);
  const metadataBytes = 65_536;
  const cloneBytes = safeAdd(cells, featureGeometryBytes, `${path}.canonicalCloneBytes`);
  const cropOwnershipBytes = safeAdd(cells, featureGeometryBytes, `${path}.cropOwnershipBytes`);
  const graphMetadataBytes = safeSum([candidateEdgeBytes, networkEdgeBytes], `${path}.graphMetadataBytes`);
  const structuredGeometryUpperBoundBytes = safeSum([featureGeometryBytes, cloneBytes, cropOwnershipBytes], `${path}.structuredGeometryUpperBoundBytes`);
  const featureMetadataBytes = safeSum([anchorBytes, connectorBytes, metadataBytes], `${path}.featureMetadataBytes`);
  const cellMetadataArraysBytes = safeAdd(pathScratchBytes, pathHeapBytes, `${path}.cellMetadataArraysBytes`);
  const stageBytes = safeSum([
    rasterBytes,
    cellMetadataArraysBytes,
    structuredGeometryUpperBoundBytes,
    featureMetadataBytes,
    graphMetadataBytes
  ], `${path}.stageBytes`);
  return Object.freeze({
    rasterBytes,
    cellMetadataArraysBytes,
    structuredGeometryUpperBoundBytes,
    featureMetadataBytes,
    graphMetadataBytes,
    transientBytes: 0,
    stageBytes,
    canonicalRasterBytes: rasterBytes,
    canonicalCellMetadataBytes: 0,
    canonicalStructuredGeometryBytes: featureGeometryBytes,
    canonicalFeatureMetadataBytes: featureMetadataBytes,
    canonicalGraphMetadataBytes: graphMetadataBytes,
    detail: Object.freeze({
      anchorCount,
      uniqueAnchorCount: uniqueCount,
      connectorCount,
      connectorSegmentCount: connectorSegments,
      candidateEdgeUpperBound: candidateEdges,
      networkFeatureCount,
      featureUpperBound: featureCount,
      pathAttemptUpperBound,
      pathLengthUpperBound: pathCells,
      maxRepairAttempts
    })
  });
}

function formalWorkEstimate(value, path) {
  if (!isPlainObject(value) || !Number.isSafeInteger(value.workUpperBound) || value.workUpperBound < 0) {
    fail(path, "formal work upper boundがsafe integerではありません", "WORLD_GEOGRAPHY_PREFLIGHT_REJECTED");
  }
  return Object.freeze({
    workUpperBound: value.workUpperBound,
    breakdown: value.breakdown || value.work || Object.freeze({ total: value.workUpperBound })
  });
}

function aggregateFormalStage(estimates, path) {
  const byResource = Object.freeze(Object.fromEntries(Object.entries(estimates).map(([resourceId, estimate]) => [
    resourceId,
    formalWorkEstimate(estimate, `${path}.${resourceId}`)
  ])));
  const workUpperBound = safeSum(Object.values(byResource).map(estimate => estimate.workUpperBound), `${path}.total`);
  return Object.freeze({
    workUpperBound,
    breakdown: Object.freeze(Object.fromEntries(Object.entries(byResource).map(([resourceId, estimate]) => [resourceId, estimate.breakdown]))),
    byResource
  });
}

function buildFormalStageWorkAccounting(plan, bounds, stageAccountings) {
  const workInputs = plan.formalWorkInputs || {};
  const macroLandmass = formalWorkEstimate(
    estimateMacroLandmassWorkUpperBound(bounds),
    "$preflight.work.macroLandmass"
  );

  const fieldInputs = Array.isArray(workInputs.environmentalFields) ? workInputs.environmentalFields : [];
  const fieldDefinitions = fieldInputs.map(input => input.definition);
  const fieldIds = fieldInputs.map(input => input.resourceId);
  const fieldEstimate = estimateEnvironmentalFieldWorkUpperBound({
    definitions: fieldDefinitions,
    bounds,
    rootIds: fieldIds
  });
  const selectedFieldEstimates = Object.fromEntries(fieldIds.map(resourceId => {
    const estimate = fieldEstimate.fields?.[resourceId];
    if (!estimate) fail(`$preflight.work.environmentalFields.${resourceId}`, "selected fieldのformal work estimateがありません", "WORLD_GEOGRAPHY_PREFLIGHT_REJECTED");
    return [resourceId, estimate];
  }));
  const environmentalFields = aggregateFormalStage(
    selectedFieldEstimates,
    "$preflight.work.environmentalFields"
  );

  const primaryInputs = new Map((Array.isArray(workInputs.primaryNaturalFeatures) ? workInputs.primaryNaturalFeatures : [])
    .map(input => [input.resourceId, input]));
  const primaryEstimates = Object.fromEntries((plan.primaryNetworks || []).map((record, index) => {
    const input = primaryInputs.get(record.resourceId) || {};
    return [record.resourceId, estimatePrimaryNaturalFeatureWorkUpperBound({
      bounds,
      params: input.params || {},
      constraints: input.constraints || record.constraints || {},
      workCeiling: WORLD_GEOGRAPHY_COMPOSITE_WORK_LIMIT
    })];
  }));
  const primaryNaturalFeatures = aggregateFormalStage(primaryEstimates, "$preflight.work.primaryNaturalFeatures");

  const biomeInput = workInputs.biomeArchitecture || {};
  const biomeAssignment = formalWorkEstimate(estimateBiomeArchitectureWorkUpperBound({
    strategy: plan.biomeArchitecture?.strategy || biomeInput.strategy,
    bounds,
    archetypeCount: biomeInput.archetypeCount ?? 8,
    predicateCount: biomeInput.predicateCount ?? 0,
    fieldCount: Array.isArray(biomeInput.fieldResourceIds)
      ? biomeInput.fieldResourceIds.length
      : (plan.biomeArchitecture?.fieldResourceIds?.length || fieldIds.length),
    settlementAnchorCount: plan.settlementIntent?.anchors?.length || 0,
    usesMacro: biomeInput.usesMacro ?? plan.biomeArchitecture?.strategy === "island-zonation"
  }), "$preflight.work.biomeAssignment");

  const ecotoneInputs = new Map((Array.isArray(workInputs.ecotones) ? workInputs.ecotones : [])
    .map(input => [input.resourceId, input]));
  const ecotoneEstimates = Object.fromEntries((plan.ecotones || []).map((record, index) => {
    const input = ecotoneInputs.get(record.resourceId) || {};
    const definition = input.definition || {
      id: record.resourceId,
      biomes: ["biome-a", "biome-b"],
      width: 1,
      curve: "linear"
    };
    return [record.resourceId, estimateEcotonePlanWorkUpperBound({
      bounds,
      profiles: [definition],
      worldSeed: plan.worldSeed,
      regionIdentityHash: plan.regionIdentityHash
    })];
  }));
  const ecotones = aggregateFormalStage(ecotoneEstimates, "$preflight.work.ecotones");

  const secondaryEstimates = Object.fromEntries((plan.secondaryNetworks || []).map(record => [record.resourceId,
    estimateSecondaryFeaturePreflight({
      ...(plan.generationIdentityVersion ? { generationIdentityVersion: plan.generationIdentityVersion } : {}),
      bounds,
      settlementIntent: plan.settlementIntent,
      kind: record.kind,
      constraints: record.constraints || {},
      protectedConnectors: record.protectedConnectors || []
    })
  ]));
  const secondaryFeatures = aggregateFormalStage(secondaryEstimates, "$preflight.work.secondaryFeatures");

  const childStageWorkUpperBounds = Object.freeze({
    macroLandmass,
    environmentalFields,
    primaryNaturalFeatures,
    biomeAssignment,
    ecotones,
    secondaryFeatures
  });
  const childStageWorkSum = safeSum([
    macroLandmass.workUpperBound,
    environmentalFields.workUpperBound,
    primaryNaturalFeatures.workUpperBound,
    biomeAssignment.workUpperBound,
    ecotones.workUpperBound,
    secondaryFeatures.workUpperBound
  ], "$preflight.work.childStageWorkSum");

  const cells = safeMultiply(bounds.width, bounds.height, "$preflight.work.canonicalCellCount");
  const fields = fieldIds.length;
  const k1 = Array.isArray(plan.primaryNetworks) ? plan.primaryNetworks.length : 0;
  const ecotoneCount = Array.isArray(plan.ecotones) ? plan.ecotones.length : 0;
  const k2 = Array.isArray(plan.secondaryNetworks) ? plan.secondaryNetworks.length : 0;
  const rasterStageCount = safeAdd(2, safeAdd(fields, safeAdd(k1, safeAdd(ecotoneCount, k2, "$preflight.work.own.rasterStageCount.ecotones"), "$preflight.work.own.rasterStageCount.k1"), "$preflight.work.own.rasterStageCount.fields"), "$preflight.work.own.rasterStageCount.base");
  const canonicalStageCellWork = safeMultiply(cells, rasterStageCount, "$preflight.work.own.canonicalStageCellWork");
  const stageMetadataWork = safeAdd(
    STAGE_NAMES.length,
    safeAdd(fields, safeAdd(k1, safeAdd(ecotoneCount, k2, "$preflight.work.own.metadata.ecotones"), "$preflight.work.own.metadata.k1"), "$preflight.work.own.metadata.fields"),
    "$preflight.work.own.metadata"
  );
  const rootMetadataBytes = safeMultiply(1 + fields + k1 + ecotoneCount + k2, 16_384, "$preflight.work.own.rootMetadataBytes");
  const hashUnits = hashAccountingUnits(stageAccountings, rootMetadataBytes, "$preflight.work.own.hashUnits");
  const canonicalFingerprintWorkUpperBound = safeAdd(
    safeMultiply(hashUnits.singleTraversal, 2, "$preflight.work.own.canonicalFingerprint.twoTraversals"),
    safeMultiply(STAGE_NAMES.length, 512, "$preflight.work.own.canonicalFingerprint.framing"),
    "$preflight.work.own.canonicalFingerprint"
  );
  const cropRasterWorkUpperBound = safeMultiply(hashUnits.canonicalTypedBytes, 2, "$preflight.work.own.cropProjection.raster");
  const cropGeometryWorkUpperBound = safeCeilDivide(
    hashUnits.structuredGeometryUpperBoundBytes,
    2,
    "$preflight.work.own.cropProjection.geometry"
  );
  const cropMetadataWorkUpperBound = safeAdd(
    hashUnits.metadataUnits,
    safeMultiply(STAGE_NAMES.length, 128, "$preflight.work.own.cropProjection.metadataFraming"),
    "$preflight.work.own.cropProjection.metadata"
  );
  const cropProjectionWorkUpperBound = safeSum([
    cropRasterWorkUpperBound,
    cropGeometryWorkUpperBound,
    cropMetadataWorkUpperBound,
    canonicalStageCellWork
  ], "$preflight.work.own.cropProjection");
  const croppedFingerprintWorkUpperBound = safeAdd(
    hashUnits.singleTraversal,
    safeMultiply(STAGE_NAMES.length, 512, "$preflight.work.own.croppedFingerprint.framing"),
    "$preflight.work.own.croppedFingerprint"
  );
  const returnedCloneWorkUpperBound = safeAdd(
    hashUnits.singleTraversal,
    safeMultiply(1 + fields + k1 + ecotoneCount + k2, 512, "$preflight.work.own.returnedClone.metadata"),
    "$preflight.work.own.returnedClone"
  );
  const compositeMetadataAssemblyWorkUpperBound = safeSum([
    safeMultiply(stageMetadataWork, 256, "$preflight.work.own.metadata.stageEntries"),
    safeMultiply(rootMetadataBytes, 2, "$preflight.work.own.metadata.root"),
    safeMultiply(STAGE_NAMES.length, 512, "$preflight.work.own.metadata.framing")
  ], "$preflight.work.own.compositeMetadataAssembly");
  const formalOwnCategories = Object.freeze({
    canonicalFingerprintWorkUpperBound,
    cropProjectionWorkUpperBound,
    croppedFingerprintWorkUpperBound,
    returnedCloneWorkUpperBound,
    compositeMetadataAssemblyWorkUpperBound
  });
  const gateMOwnWorkUpperBound = safeSum(Object.values(formalOwnCategories), "$preflight.work.gateMOwnWorkUpperBound");
  const gateMOwnWork = Object.freeze({
    ...formalOwnCategories,
    // M.2 field aliases are retained for report/test compatibility.  Child
    // stage materialization already owns generation work; Gate M own work
    // starts with the canonical fingerprint/orchestration boundary here.
    canonicalMaterialization: 0,
    canonicalFingerprint: canonicalFingerprintWorkUpperBound,
    oneRequestedViewCrop: cropProjectionWorkUpperBound,
    compositeMetadataAssembly: compositeMetadataAssemblyWorkUpperBound,
    formalCategories: formalOwnCategories,
    hashAccounting: hashUnits
  });
  const canonicalMaterializationWorkUpperBound = safeAdd(
    childStageWorkSum,
    safeAdd(gateMOwnWork.canonicalMaterialization, gateMOwnWork.canonicalFingerprint, "$preflight.work.canonicalMaterializationWorkUpperBound.own"),
    "$preflight.work.canonicalMaterializationWorkUpperBound"
  );
  const workUpperBound = safeAdd(childStageWorkSum, gateMOwnWorkUpperBound, "$preflight.workUpperBound");
  return Object.freeze({
    childStageWorkUpperBounds,
    childStageWorkSum,
    gateMOwnWork,
    gateMOwnWorkUpperBound,
    canonicalFingerprintWorkUpperBound,
    cropProjectionWorkUpperBound,
    croppedFingerprintWorkUpperBound,
    returnedCloneWorkUpperBound,
    compositeMetadataAssemblyWorkUpperBound,
    hashAccountingUnits: hashUnits,
    canonicalMaterializationWorkUpperBound,
    workUpperBound,
    workScope: "initial canonical materialization + canonical fingerprint + one worst-case requested view/crop; repeated get/getChunk calls are outside this operation boundary"
  });
}

function buildCompositePreflight(plan, mode, options, chunkSize, cacheLimit) {
  const bounds = normalizeWorldgen45Bounds(plan.canonicalBounds, "$plan.canonicalBounds");
  const cells = safeMultiply(bounds.width, bounds.height, "$preflight.canonicalCellCount");
  const fields = stageCount(plan, "fields");
  const k1 = stageCount(plan, "primaryNaturalFeatures");
  const ecotones = Array.isArray(plan.ecotones) ? plan.ecotones.length : 0;
  const k2 = Array.isArray(plan.secondaryNetworks) ? plan.secondaryNetworks.length : 0;
  if (cacheLimit === Infinity) {
    fail("$preflight.cacheLimit", "unbounded presentation cacheは許可されません", "WORLD_GEOGRAPHY_PREFLIGHT_REJECTED");
  }

  // Each stage keeps its own formal accounting categories. The constants and
  // formulas mirror the existing Gate G/H/I/J/K1/K2 preflights; the composite
  // layer adds ownership overlap for the canonical source and returned views.
  const landmassOutputBytes = safeMultiply(cells, 18, "$preflight.landmass.outputRaster");
  const landmassWorkingBytes = safeMultiply(cells, 26, "$preflight.landmass.workingRaster");
  const landmassMetadataBytes = 4096;
  const landmass = Object.freeze({
    rasterBytes: safeMultiply(landmassOutputBytes, 5, "$preflight.landmass.rasterBytes"),
    cellMetadataArraysBytes: landmassWorkingBytes,
    structuredGeometryUpperBoundBytes: 0,
    featureMetadataBytes: landmassMetadataBytes,
    graphMetadataBytes: 0,
    transientBytes: 0,
    stageBytes: safeSum([
      safeMultiply(landmassOutputBytes, 5, "$preflight.landmass.stageRaster"),
      landmassWorkingBytes,
      landmassMetadataBytes
    ], "$preflight.landmass.stageBytes"),
    canonicalRasterBytes: landmassOutputBytes,
    canonicalCellMetadataBytes: 0,
    canonicalStructuredGeometryBytes: 0,
    canonicalFeatureMetadataBytes: landmassMetadataBytes,
    canonicalGraphMetadataBytes: 0
  });

  const fieldTargetBytes = safeMultiply(safeMultiply(cells, fields, "$preflight.fields.targetCells"), 4, "$preflight.fields.targetRaster");
  const fieldReachableBytes = safeMultiply(safeMultiply(fieldTargetBytes, fields, "$preflight.fields.reachableMultiplier"), 1, "$preflight.fields.reachableRaster");
  const fieldMetadataBytes = safeMultiply(Math.max(1, fields), 65_536, "$preflight.fields.metadata");
  const fieldGraphBytes = safeMultiply(Math.max(1, fields), 4096, "$preflight.fields.graphMetadata");
  const fieldRasterBytes = safeAdd(fieldReachableBytes, safeMultiply(fieldTargetBytes, 3, "$preflight.fields.targetOwnership"), "$preflight.fields.rasterBytes");
  const fieldsAccounting = Object.freeze({
    rasterBytes: fieldRasterBytes,
    cellMetadataArraysBytes: safeMultiply(safeMultiply(cells, Math.max(1, fields), "$preflight.fields.cellMetadataCells"), 8, "$preflight.fields.cellMetadata"),
    structuredGeometryUpperBoundBytes: 0,
    featureMetadataBytes: fieldMetadataBytes,
    graphMetadataBytes: fieldGraphBytes,
    transientBytes: 0,
    stageBytes: safeSum([fieldRasterBytes,
      safeMultiply(safeMultiply(cells, Math.max(1, fields), "$preflight.fields.stageCellMetadataCells"), 8, "$preflight.fields.stageCellMetadata"),
      fieldMetadataBytes,
      fieldGraphBytes], "$preflight.fields.stageBytes"),
    canonicalRasterBytes: fieldTargetBytes,
    canonicalCellMetadataBytes: 0,
    canonicalStructuredGeometryBytes: 0,
    canonicalFeatureMetadataBytes: fieldMetadataBytes,
    canonicalGraphMetadataBytes: fieldGraphBytes
  });

  const k1Accounting = Object.freeze((plan.primaryNetworks || []).map((record, index) => k1MemoryAccounting(record, cells, index)));
  const biomeMetadataBytes = 65_536;
  const biomeRasterBytes = safeMultiply(cells, 8, "$preflight.biome.rasterBytes");
  const biomeCellMetadataBytes = 16 * 1024 + 256 * 8;
  const biomeGraphMetadataBytes = 8192;
  const biome = Object.freeze({
    rasterBytes: biomeRasterBytes,
    cellMetadataArraysBytes: biomeCellMetadataBytes,
    structuredGeometryUpperBoundBytes: 0,
    featureMetadataBytes: biomeMetadataBytes,
    graphMetadataBytes: biomeGraphMetadataBytes,
    transientBytes: 0,
    stageBytes: safeSum([biomeRasterBytes, biomeCellMetadataBytes, biomeMetadataBytes, biomeGraphMetadataBytes], "$preflight.biome.stageBytes"),
    canonicalRasterBytes: safeMultiply(cells, 2, "$preflight.biome.canonicalRaster"),
    canonicalCellMetadataBytes: 0,
    canonicalStructuredGeometryBytes: 0,
    canonicalFeatureMetadataBytes: biomeMetadataBytes,
    canonicalGraphMetadataBytes: biomeGraphMetadataBytes
  });

  const ecotoneAccounting = Object.freeze((plan.ecotones || []).map((record, index) => {
    const path = `$preflight.ecotone[${index}]`;
    const outputBytes = safeMultiply(cells, 14, `${path}.outputBytes`);
    const workingBytes = safeMultiply(cells, 27, `${path}.workingBytes`);
    const profileMetadataBytes = 65_536;
    const rasterBytes = safeSum([workingBytes, safeMultiply(outputBytes, 3, `${path}.ownedRasterBytes`)], `${path}.rasterBytes`);
    return Object.freeze({
      rasterBytes,
      cellMetadataArraysBytes: 0,
      structuredGeometryUpperBoundBytes: 0,
      featureMetadataBytes: profileMetadataBytes,
      graphMetadataBytes: 4096,
      transientBytes: 0,
      stageBytes: safeSum([rasterBytes, profileMetadataBytes, 4096], `${path}.stageBytes`),
      canonicalRasterBytes: outputBytes,
      canonicalCellMetadataBytes: 0,
      canonicalStructuredGeometryBytes: 0,
      canonicalFeatureMetadataBytes: profileMetadataBytes,
      canonicalGraphMetadataBytes: 4096
    });
  }));
  const k2Accounting = Object.freeze((plan.secondaryNetworks || []).map((record, index) => k2MemoryAccounting(plan, record, cells, index)));
  const stageAccountings = [landmass, fieldsAccounting, biome, ...k1Accounting, ...ecotoneAccounting, ...k2Accounting];
  const stageMaterializationUpperBoundBytes = stageAccountings.reduce(
    (maximum, accounting) => Math.max(maximum, accounting.stageBytes),
    0
  );
  const canonicalRasterBytes = safeSum(stageAccountings.map(accounting => accounting.canonicalRasterBytes), "$preflight.canonicalRasterBytes");
  const canonicalCellMetadataBytes = safeSum(stageAccountings.map(accounting => accounting.canonicalCellMetadataBytes), "$preflight.canonicalCellMetadataBytes");
  const canonicalStructuredGeometryBytes = safeSum(stageAccountings.map(accounting => accounting.canonicalStructuredGeometryBytes), "$preflight.canonicalStructuredGeometryBytes");
  const canonicalFeatureMetadataBytes = safeSum(stageAccountings.map(accounting => accounting.canonicalFeatureMetadataBytes), "$preflight.canonicalFeatureMetadataBytes");
  const canonicalGraphMetadataBytes = safeSum(stageAccountings.map(accounting => accounting.canonicalGraphMetadataBytes), "$preflight.canonicalGraphMetadataBytes");
  const metadataAndGeometryBytes = safeSum([
    canonicalCellMetadataBytes,
    canonicalStructuredGeometryBytes,
    canonicalFeatureMetadataBytes,
    canonicalGraphMetadataBytes
  ], "$preflight.metadataAndGeometryBytes");
  const rootMetadataBytes = safeMultiply(1 + fields + k1 + ecotones + k2, 16_384, "$preflight.rootMetadataBytes");
  const canonicalRetainedBytes = safeSum([
    canonicalRasterBytes,
    metadataAndGeometryBytes,
    rootMetadataBytes
  ], "$preflight.canonicalRetainedBytes");
  const presentationViewBytes = safeSum([
    canonicalRasterBytes,
    metadataAndGeometryBytes,
    rootMetadataBytes
  ], "$preflight.presentationViewBytes");
  // A crop is built before it is inserted into the LRU. cloneView then creates
  // one caller-owned result while the cached source view remains resident.
  const currentCropUpperBoundBytes = presentationViewBytes;
  const returnedViewUpperBoundBytes = presentationViewBytes;
  const transientUpperBoundBytes = safeAdd(stageMaterializationUpperBoundBytes, presentationViewBytes, "$preflight.transientUpperBoundBytes");
  const presentationCacheUpperBoundBytes = safeMultiply(presentationViewBytes, cacheLimit, "$preflight.presentationCacheUpperBoundBytes");
  const peakLiveMemoryUpperBound = safeSum([
    canonicalRetainedBytes,
    presentationCacheUpperBoundBytes,
    currentCropUpperBoundBytes,
    returnedViewUpperBoundBytes,
    transientUpperBoundBytes
  ], "$preflight.peakLiveMemoryUpperBound");

  const formalWork = buildFormalStageWorkAccounting(plan, bounds, stageAccountings);
  const workUpperBound = formalWork.workUpperBound;
  const outputUpperBound = cells;
  const effectiveWorkLimit = boundedLimit(options.maxWork, DEFAULT_WORK_LIMIT, DEFAULT_WORK_LIMIT, "$options.maxWork");
  const effectiveMemoryLimit = boundedLimit(options.maxMemoryBytes, MAX_MEMORY_BYTES, MAX_MEMORY_BYTES, "$options.maxMemoryBytes");
  const effectiveOutputLimit = boundedLimit(options.maxOutputCells, MAX_OUTPUT_CELLS, MAX_OUTPUT_CELLS, "$options.maxOutputCells");

  if (outputUpperBound > effectiveOutputLimit) fail("$preflight.outputUpperBound", `${outputUpperBound} > ${effectiveOutputLimit}`, "WORLD_GEOGRAPHY_PREFLIGHT_REJECTED");
  if (workUpperBound > effectiveWorkLimit) fail("$preflight.workUpperBound", `${workUpperBound} > ${effectiveWorkLimit}`, "WORLD_GEOGRAPHY_PREFLIGHT_REJECTED");
  if (peakLiveMemoryUpperBound > effectiveMemoryLimit) fail("$preflight.memoryUpperBound", `${peakLiveMemoryUpperBound} > ${effectiveMemoryLimit}`, "WORLD_GEOGRAPHY_PREFLIGHT_REJECTED");

  return Object.freeze({
    version: COMPOSITE_BACKEND_VERSION,
    mode,
    canonicalCellCount: cells,
    selectedFieldCount: fields,
    selectedK1Count: k1,
    selectedEcotoneCount: ecotones,
    selectedK2Count: k2,
    chunkSize: chunkSize ?? null,
    cacheLimit,
    workUpperBound,
    compositeWorkUpperBound: workUpperBound,
    childStageWorkUpperBounds: formalWork.childStageWorkUpperBounds,
    childStageWorkSum: formalWork.childStageWorkSum,
    gateMOwnWork: formalWork.gateMOwnWork,
    gateMOwnWorkUpperBound: formalWork.gateMOwnWorkUpperBound,
    canonicalFingerprintWorkUpperBound: formalWork.canonicalFingerprintWorkUpperBound,
    cropProjectionWorkUpperBound: formalWork.cropProjectionWorkUpperBound,
    croppedFingerprintWorkUpperBound: formalWork.croppedFingerprintWorkUpperBound,
    returnedCloneWorkUpperBound: formalWork.returnedCloneWorkUpperBound,
    compositeMetadataAssemblyWorkUpperBound: formalWork.compositeMetadataAssemblyWorkUpperBound,
    hashAccountingUnits: formalWork.hashAccountingUnits,
    canonicalMaterializationWorkUpperBound: formalWork.canonicalMaterializationWorkUpperBound,
    workScope: formalWork.workScope,
    // Resource-keyed aliases make direct estimator comparisons explicit while
    // retaining the stage aggregate required by the composite contract.
    environmentalFieldWorkUpperBounds: formalWork.childStageWorkUpperBounds.environmentalFields.byResource,
    primaryNaturalFeatureWorkUpperBounds: formalWork.childStageWorkUpperBounds.primaryNaturalFeatures.byResource,
    ecotoneWorkUpperBounds: formalWork.childStageWorkUpperBounds.ecotones.byResource,
    secondaryFeatureWorkUpperBounds: formalWork.childStageWorkUpperBounds.secondaryFeatures.byResource,
    memoryUpperBound: peakLiveMemoryUpperBound,
    peakLiveMemoryUpperBound,
    canonicalRetainedBytes,
    presentationCacheUpperBoundBytes,
    currentCropUpperBoundBytes,
    returnedViewUpperBoundBytes,
    transientUpperBoundBytes,
    outputUpperBound,
    knownTypedRasterUpperBounds: Object.freeze({
      landmassBytes: landmass.canonicalRasterBytes,
      fieldBytes: fieldsAccounting.canonicalRasterBytes,
      k1Bytes: safeSum(k1Accounting.map(accounting => accounting.canonicalRasterBytes), "$preflight.k1Bytes"),
      biomeBytes: biome.canonicalRasterBytes,
      ecotoneBytes: safeSum(ecotoneAccounting.map(accounting => accounting.canonicalRasterBytes), "$preflight.ecotoneBytes"),
      k2Bytes: safeSum(k2Accounting.map(accounting => accounting.canonicalRasterBytes), "$preflight.k2Bytes"),
      canonicalRasterBytes,
      metadataBytes: rootMetadataBytes,
      presentationMemory: presentationCacheUpperBoundBytes
    }),
    stageAccounting: Object.freeze({
      macroLandmass: landmass,
      environmentalFields: fieldsAccounting,
      primaryNaturalFeatures: k1Accounting,
      biomeAssignment: biome,
      ecotones: ecotoneAccounting,
      secondaryFeatures: k2Accounting,
      stageMaterializationUpperBoundBytes
    }),
    limits: Object.freeze({
      maxWork: effectiveWorkLimit,
      maxMemoryBytes: effectiveMemoryLimit,
      maxOutputCells: effectiveOutputLimit
    }),
    accounting: Object.freeze({
      canonicalRetainedBytes,
      presentationCacheUpperBoundBytes,
      currentCropUpperBoundBytes,
      returnedViewUpperBoundBytes,
      transientUpperBoundBytes,
      peakLiveMemoryUpperBound,
      presentationViewBytes,
      residentViewCount: cacheLimit,
      cacheDerived: true,
      callerLimitsTightenOnly: true,
      callerOwnedReturnedViewCount: 1,
      transientCropConstructionCounted: true,
      stageMaterializationPeakCounted: true
    })
  });
}

function addHashObservedWork(observer, amount) {
  if (!observer) return;
  addObservedGateMWork(observer.observer, observer.category, amount);
}

function updateDigest(hasher, value, path, seen = new WeakSet(), observer = null) {
  if (value === null) {
    hasher.updateText("null|");
    addHashObservedWork(observer, 1);
    return;
  }
  if (typeof value === "string" || typeof value === "boolean") {
    hasher.updateText(`${typeof value}:${String(value)}|`);
    addHashObservedWork(observer, 1);
    return;
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) fail(path, "content hashには有限の数値が必要です");
    hasher.updateText(`number:${String(value)}|`);
    addHashObservedWork(observer, 1);
    return;
  }
  if (value === undefined || typeof value === "function" || typeof value === "symbol" || typeof value === "bigint") {
    fail(path, "content hashにはdata-only valueが必要です");
  }
  if (ArrayBuffer.isView(value)) {
    if (value instanceof DataView) fail(path, "DataViewはcontent hashに使用できません");
    hasher.updateText(`typed:${value.constructor.name}:${value.length}:${value.byteLength}|`);
    hasher.updateBytes(new Uint8Array(value.buffer, value.byteOffset, value.byteLength));
    addHashObservedWork(observer, value.byteLength + 1);
    return;
  }
  if (seen.has(value)) fail(path, "content hash対象に循環参照があります");
  seen.add(value);
  if (Array.isArray(value)) {
    hasher.updateText(`array:${value.length}|`);
    addHashObservedWork(observer, value.length + 2);
    value.forEach((entry, index) => updateDigest(hasher, entry, `${path}[${index}]`, seen, observer));
  } else if (isPlainObject(value)) {
    const keys = Object.keys(value).sort();
    addHashObservedWork(observer, keys.length * 2 + 1);
    for (const key of keys) {
      hasher.updateText(`key:${key}|`);
      updateDigest(hasher, value[key], `${path}.${key}`, seen, observer);
    }
  } else {
    fail(path, "plain dataまたはTypedArrayが必要です");
  }
  seen.delete(value);
}

function contentHash(label, value, observer = null) {
  const hasher = createIncrementalHash32();
  hasher.updateText(`${label}|`);
  addHashObservedWork(observer, 1);
  updateDigest(hasher, value, `$${label}`, new WeakSet(), observer);
  return `${label}-${hasher.digest().toString(16).padStart(8, "0")}`;
}

function canonicalStageValues(snapshot) {
  return {
    landmass: snapshot.landmassSnapshot,
    fields: snapshot.fieldSnapshots,
    primaryNaturalFeatures: snapshot.primaryNaturalFeatures,
    biomeAssignment: snapshot.biomeAssignment,
    ecotones: snapshot.ecotonePlans,
    secondaryFeatures: snapshot.secondaryFeatures,
    connectorPlan: snapshot.connectorPlan,
    repairMetadata: snapshot.repairMetadata
  };
}

function stageContentFingerprint(snapshot, observer = null) {
  const values = canonicalStageValues(snapshot);
  const stageContentHashes = Object.freeze(Object.fromEntries(
    STAGE_NAMES.map(name => [name, contentHash(
      `world-geography-stage-${name}`,
      values[name],
      observer ? { observer, category: "canonicalFingerprint" } : null
    )])
  ));
  return Object.freeze({
    stageContentHashes,
    canonicalContentHash: contentHash(
      "world-geography-canonical-content",
      values,
      observer ? { observer, category: "canonicalFingerprint" } : null
    )
  });
}

export function canonicalWorldGeographyContentFingerprint(snapshot) {
  if (!isPlainObject(snapshot) || snapshot.type !== "world-geography-snapshot") {
    fail("$snapshot", "materialized WorldGeography snapshotが必要です");
  }
  return stageContentFingerprint(snapshot);
}

// Successor identity, explicitly separate from legacy diagnostic fingerprints.
// K1 observed work is validated and retained on the original envelope; only its
// inclusion in durable content identity changes. Model/limits and every other
// byte of all eight stages remain in the projection.
export function canonicalSemanticWorldGeographyContentFingerprint(snapshot) {
  if (!isPlainObject(snapshot) || snapshot.type !== 'world-geography-snapshot') {
    fail('$snapshot', 'materialized WorldGeography snapshot is required');
  }
  const values = canonicalStageValues(snapshot);
  if (!isPlainObject(values.primaryNaturalFeatures)) fail('$snapshot.primaryNaturalFeatures', 'K1 collection is required');
  let projectionUnits = 16, projectionSlots = 16;
  const primary = Object.fromEntries(Object.entries(values.primaryNaturalFeatures).map(([id, record]) => {
    const payload = record?.value, work = payload?.work;
    if (!isPlainObject(work) || !Object.hasOwn(work, 'observed')) return [id, record];
    if (!isPlainObject(work.observed)) fail('$snapshot.K1.work.observed', 'observed work must be a data-only counter record');
    let total = 0;
    for (const [key, count] of Object.entries(work.observed)) {
      if (!Number.isSafeInteger(count) || count < 0) fail('$snapshot.K1.work.observed.' + key, 'observed counters must be nonnegative safe integers');
      if (!Number.isSafeInteger(work.upperBound?.[key]) || count > work.upperBound[key]) fail('$snapshot.K1.work.observed.' + key, 'actual counter exceeds its unchanged model bound');
      if (key !== 'total') total = safeAdd(total, count, '$semantic.observed.total');
      projectionUnits += 2;
    }
    if (work.observed.total !== total) fail('$snapshot.K1.work.observed.total', 'observed total must remain the actual counter sum');
    if (Number.isFinite(work.upperBound?.total) && total > work.upperBound.total) fail('$snapshot.K1.work.observed.total', 'actual work exceeds its unchanged model bound');
    const projectedWork = { ...work };
    delete projectedWork.observed;
    projectionSlots += Object.keys(record).length + Object.keys(payload).length + Object.keys(work).length + 2;
    projectionUnits += Object.keys(record).length * 2 + Object.keys(payload).length * 2 + Object.keys(work).length * 2 + 4;
    return [id, { ...record, value: { ...payload, work: projectedWork } }];
  }));
  const projected = { ...values, primaryNaturalFeatures: primary };
  const observed = createGateMWorkObserver();
  const canonicalContentHash = contentHash(SEMANTIC_CONTENT_HASH_PREFIX, projected, { observer: observed, category: 'canonicalFingerprint' });
  return Object.freeze({
    contentIdentityVersion: WORLD_GEOGRAPHY_SEMANTIC_CONTENT_IDENTITY,
    canonicalContentHash,
    observedWork: safeAdd(observed.canonicalFingerprint, projectionUnits, '$semantic.observedWork'),
    // Existing Gate M metadata ownership model; typed rasters are shared.
    projectionScratchBytes: safeAdd(512, safeMultiply(projectionSlots, 32, '$semantic.projectionSlots'), '$semantic.scratch'),
    clonedTypedArrayBytes: 0
  });
}

function requestedSemanticContinuation(options) {
  const value = options.contentIdentityVersion;
  if (value !== undefined && value !== WORLD_GEOGRAPHY_SEMANTIC_CONTENT_IDENTITY) fail('$continuation.contentIdentityVersion', 'unknown semantic content identity');
  return value === WORLD_GEOGRAPHY_SEMANTIC_CONTENT_IDENTITY;
}

// Pack identity is verified by verifyWorldGeographyContinuationDescriptor and
// the existing authenticated MME closure reader. All geometry/plan/seed/region
// fields, the exact legacy hash and materialized hash remain in this key.
export function worldGeographyLegacyContinuationScope(descriptor) {
  const normalized = normalizeWorldGeographyContinuationDescriptor(descriptor);
  if (!normalized || [WORLD_GEOGRAPHY_SEMANTIC_CONTINUATION_VERSION, WORLD_GEOGRAPHY_K2_SEMANTIC_CONTINUATION_VERSION].includes(normalized.version)) fail('$continuation.version', 'an exact legacy descriptor is required');
  const scope = { ...normalized };
  delete scope.mod3PackKeys;
  delete scope.modSetHash;
  return stableStringify(scope);
}

export function verifiedWorldGeographyContinuationTransition(map) {
  return verifiedContinuationTransitions.get(map) || null;
}

function cropStageValue(value, target, path, { k2 = false, work = null } = {}) {
  if (!isTypedValue(value)) fail(path, "canonical stage TypedValueが必要です");
  if (k2 && value.type === "feature-set") {
    const result = cropSecondaryFeatureSet(value, target, { path });
    const projection = result.value?.projectionWork;
    addObservedGateMWork(work, "cropProjection", Number(projection?.geometryClipWork || 0)
      + Number(projection?.snapshotCropWork || 0)
      + Number(projection?.graphCropWork || 0)
      + 1);
    return result;
  }
  const isK1 = value.type === "scalar-field"
    && isPlainObject(value.value)
    && (value.value.fieldKind === "primary-natural-feature-envelope" || value.value.primaryNaturalFeatureHash);
  if (isK1) {
    const projection = {
      rasterCopyWork: 0,
      geometryScanWork: 0,
      geometryCopyWork: 0,
      metadataProjectionWork: 0,
      watershedTargetRasterScanWork: 0,
      watershedCanonicalRasterScanWork: 0,
      watershedItemLookupWork: 0
    };
    if (work) projection.visit = entry => addObservedGateMWork(work, "cropProjection", cloneSnapshotWorkUnits(entry));
    const result = cropPrimaryNaturalFeatureSet(value, target, { path, work: projection });
    addObservedGateMWork(work, "cropProjection", projection.rasterCopyWork
      + projection.geometryScanWork
      + projection.geometryCopyWork
      + projection.metadataProjectionWork
      + projection.watershedTargetRasterScanWork
      + projection.watershedCanonicalRasterScanWork
      + projection.watershedItemLookupWork
      + 1);
    return result;
  }
  const cropObserver = work
    ? { visit: entry => addObservedGateMWork(work, "cropProjection", cloneSnapshotWorkUnits(entry)) }
    : null;
  const result = cropTypedValue(value, target, { path, work: cropObserver });
  addObservedGateMWork(work, "cropProjection", target.width * target.height + 1);
  return result;
}

function cropStageCollection(values, records, target, path, options = {}) {
  const result = {};
  for (const record of records || []) {
    const id = record.resourceId;
    const value = values?.[id];
    if (!value) fail(`${path}.${id}`, "canonical stage outputがありません");
    result[id] = cropStageValue(value, target, `${path}.${id}`, options);
  }
  return Object.freeze(result);
}

function viewMetadata(snapshot, plan, target, mode, preflight, fingerprint, croppedStageHashes, work = null) {
  const partial = !sameBounds(target, plan.canonicalBounds);
  const intent = snapshot.settlementIntent
    ? Object.freeze({
      ...snapshotValue(snapshot.settlementIntent, "$worldGeography.view.settlementIntent"),
      sourceBounds: plan.canonicalBounds,
      requestedBounds: target,
      partial
    })
    : null;
  const provenance = Object.freeze({
    ...snapshotValue(snapshot.provenance, "$worldGeography.view.provenance"),
    gate: "M",
    layer: "world-geography-backend",
    backend: mode,
    canonicalMaterialization: "one-canonical-snapshot-then-crop",
    canonicalContentHash: fingerprint.canonicalContentHash,
    cropPolicy: "stage-aware-canonical-crop",
    partial
  });
  addObservedGateMWork(work, "compositeMetadataAssembly", 16
    + Object.keys(plan.fields || {}).length
    + Object.keys(plan.primaryNetworks || {}).length
    + Object.keys(plan.ecotones || {}).length
    + Object.keys(plan.secondaryNetworks || {}).length);
  return {
    type: "world-geography-view",
    version: COMPOSITE_BACKEND_VERSION,
    id: plan.id,
    planId: plan.id,
    status: "materialized",
    mode,
    backend: mode,
    worldSeed: snapshot.worldSeed,
    bounds: target,
    requestedBounds: target,
    sourceBounds: plan.canonicalBounds,
    canonicalBounds: plan.canonicalBounds,
    partial,
    worldIdentity: snapshotValue(snapshot.worldIdentity, "$worldGeography.view.worldIdentity"),
    regionIdentity: plan.regionIdentity,
    regionIdentityHash: plan.regionIdentityHash,
    region: snapshotValue(snapshot.region, "$worldGeography.view.region"),
    regionAssignment: snapshotValue(snapshot.regionAssignment, "$worldGeography.view.regionAssignment"),
    worldGeography: snapshotValue(plan.worldGeography, "$worldGeography.view.worldGeography"),
    pipelineRefs: snapshotValue(plan.pipelineRefs, "$worldGeography.view.pipelineRefs"),
    dependencyGraph: plan.dependencyGraph,
    backendPolicy: plan.backendPolicy,
    definitionHash: plan.definitionHash,
    dependencyHash: plan.dependencyHash,
    materializedHash: snapshot.materializedHash,
    canonicalContentHash: fingerprint.canonicalContentHash,
    stageContentHashes: fingerprint.stageContentHashes,
    croppedStageContentHashes: croppedStageHashes,
    hashes: Object.freeze({
      definitionHash: plan.definitionHash,
      dependencyHash: plan.dependencyHash,
      materializedHash: snapshot.materializedHash,
      canonicalContentHash: fingerprint.canonicalContentHash,
      stageContentHashes: fingerprint.stageContentHashes,
      croppedStageContentHashes: croppedStageHashes
    }),
    settlementIntent: intent,
    repairMetadata: snapshotValue(snapshot.repairMetadata, "$worldGeography.view.repairMetadata"),
    connectorPlan: snapshotValue(snapshot.connectorPlan, "$worldGeography.view.connectorPlan"),
    preflight,
    provenance,
    ownership: Object.freeze({
      canonicalSourceReadOnly: true,
      returnedSpatialBuffersOwned: true,
      tinyCropFullClone: false,
      cropPolicy: "spatial-data-owned-global-identity-metadata-shared-frozen"
    })
  };
}

function cropWorldGeographySnapshot(snapshot, plan, target, mode, preflight, fingerprint, work = null) {
  const fields = cropStageCollection(snapshot.fieldSnapshots, plan.fields, target, "$worldGeography.view.fields", { work });
  const primaryNaturalFeatures = cropStageCollection(
    snapshot.primaryNaturalFeatures,
    plan.primaryNetworks,
    target,
    "$worldGeography.view.primaryNaturalFeatures",
    { work }
  );
  const ecotones = cropStageCollection(snapshot.ecotonePlans, plan.ecotones, target, "$worldGeography.view.ecotones", { work });
  const secondaryFeatures = cropStageCollection(
    snapshot.secondaryFeatures,
    plan.secondaryNetworks,
    target,
    "$worldGeography.view.secondaryFeatures",
    { k2: true, work }
  );
  const landmassSnapshot = cropStageValue(snapshot.landmassSnapshot, target, "$worldGeography.view.landmass", { work });
  const biomeAssignment = cropStageValue(snapshot.biomeAssignment, target, "$worldGeography.view.biomeAssignment", { work });
  const croppedStageHashes = Object.freeze({
    landmass: contentHash("world-geography-cropped-stage-landmass", landmassSnapshot, work ? { observer: work, category: "croppedFingerprint" } : null),
    fields: contentHash("world-geography-cropped-stage-fields", fields, work ? { observer: work, category: "croppedFingerprint" } : null),
    primaryNaturalFeatures: contentHash("world-geography-cropped-stage-k1", primaryNaturalFeatures, work ? { observer: work, category: "croppedFingerprint" } : null),
    biomeAssignment: contentHash("world-geography-cropped-stage-biome", biomeAssignment, work ? { observer: work, category: "croppedFingerprint" } : null),
    ecotones: contentHash("world-geography-cropped-stage-ecotones", ecotones, work ? { observer: work, category: "croppedFingerprint" } : null),
    secondaryFeatures: contentHash("world-geography-cropped-stage-k2", secondaryFeatures, work ? { observer: work, category: "croppedFingerprint" } : null),
    connectorPlan: contentHash("world-geography-cropped-stage-connector", snapshot.connectorPlan, work ? { observer: work, category: "croppedFingerprint" } : null),
    repairMetadata: contentHash("world-geography-cropped-stage-repair", snapshot.repairMetadata, work ? { observer: work, category: "croppedFingerprint" } : null)
  });
  const view = viewMetadata(snapshot, plan, target, mode, preflight, fingerprint, croppedStageHashes, work);
  const fieldMetadata = Object.freeze(Object.fromEntries(plan.fields.map(record => [record.resourceId, Object.freeze({
    ...record,
    snapshot: fields[record.resourceId]
  })])));
  const k1Metadata = Object.freeze(Object.fromEntries(plan.primaryNetworks.map(record => [record.resourceId, Object.freeze({
    ...record,
    snapshot: primaryNaturalFeatures[record.resourceId]
  })])));
  const ecotoneMetadata = Object.freeze(Object.fromEntries(plan.ecotones.map(record => [record.resourceId, Object.freeze({
    ...record,
    snapshot: ecotones[record.resourceId]
  })])));
  const k2Metadata = Object.freeze(Object.fromEntries(plan.secondaryNetworks.map(record => [record.resourceId, Object.freeze({
    ...record,
    snapshot: secondaryFeatures[record.resourceId]
  })])));
  const result = {
    ...view,
    landmass: Object.freeze({ ...plan.landmass, snapshot: landmassSnapshot }),
    landmassSnapshot,
    fields: fieldMetadata,
    fieldSnapshots: fields,
    primaryNetworks: k1Metadata,
    k1: k1Metadata,
    primaryNaturalFeatures,
    biomeArchitecture: Object.freeze({ ...plan.biomeArchitecture, assignment: biomeAssignment }),
    biomeAssignment,
    ecotones: ecotoneMetadata,
    ecotonePlans: ecotones,
    secondaryNetworks: k2Metadata,
    k2: k2Metadata,
    secondaryFeatures
  };
  return Object.freeze(result);
}

function cloneSnapshotWorkUnits(value) {
  if (value === null || typeof value !== "object") return 1;
  if (ArrayBuffer.isView(value)) return value.byteLength + 1;
  if (Array.isArray(value)) return value.length + 2;
  if (isPlainObject(value)) return Object.keys(value).length * 2 + 1;
  return 1;
}

function cloneStageCollection(values, path, work = null) {
  return Object.freeze(Object.fromEntries(Object.entries(values || {}).map(([id, value]) => [id, cloneTypedValue(value, {
    path: `${path}.${id}`,
    work: work ? { visit: entry => addObservedGateMWork(work, "returnedClone", cloneSnapshotWorkUnits(entry)) } : null
  })])));
}

function cloneView(view, work = null) {
  const cloneObserver = work ? { visit: entry => addObservedGateMWork(work, "returnedClone", cloneSnapshotWorkUnits(entry)) } : null;
  const landmassSnapshot = cloneTypedValue(view.landmassSnapshot, { path: "$worldGeography.clone.landmass", work: cloneObserver });
  const fields = cloneStageCollection(view.fieldSnapshots, "$worldGeography.clone.fields", work);
  const primaryNaturalFeatures = cloneStageCollection(view.primaryNaturalFeatures, "$worldGeography.clone.k1", work);
  const biomeAssignment = cloneTypedValue(view.biomeAssignment, { path: "$worldGeography.clone.biome", work: cloneObserver });
  const ecotones = cloneStageCollection(view.ecotonePlans, "$worldGeography.clone.ecotones", work);
  const secondaryFeatures = cloneStageCollection(view.secondaryFeatures, "$worldGeography.clone.k2", work);
  const fieldMetadata = Object.freeze(Object.fromEntries(Object.entries(view.fields).map(([id, record]) => [id, Object.freeze({ ...record, snapshot: fields[id] })])));
  const k1Metadata = Object.freeze(Object.fromEntries(Object.entries(view.primaryNetworks).map(([id, record]) => [id, Object.freeze({ ...record, snapshot: primaryNaturalFeatures[id] })])));
  const ecotoneMetadata = Object.freeze(Object.fromEntries(Object.entries(view.ecotones).map(([id, record]) => [id, Object.freeze({ ...record, snapshot: ecotones[id] })])));
  const k2Metadata = Object.freeze(Object.fromEntries(Object.entries(view.secondaryNetworks).map(([id, record]) => [id, Object.freeze({ ...record, snapshot: secondaryFeatures[id] })])));
  return Object.freeze({
    ...view,
    landmass: Object.freeze({ ...view.landmass, snapshot: landmassSnapshot }),
    landmassSnapshot,
    fields: fieldMetadata,
    fieldSnapshots: fields,
    primaryNetworks: k1Metadata,
    k1: k1Metadata,
    primaryNaturalFeatures,
    biomeArchitecture: Object.freeze({ ...view.biomeArchitecture, assignment: biomeAssignment }),
    biomeAssignment,
    ecotones: ecotoneMetadata,
    ecotonePlans: ecotones,
    secondaryNetworks: k2Metadata,
    k2: k2Metadata,
    secondaryFeatures
  });
}

function valueAtTyped(value, x, y, path) {
  if (!isTypedValue(value)) return undefined;
  const payload = value.value;
  if (!isPlainObject(payload) || !payload.bounds || !payload.data) return undefined;
  const bounds = payload.bounds;
  if (x < bounds.x || y < bounds.y || x >= bounds.x + bounds.width || y >= bounds.y + bounds.height) return undefined;
  return payload.data[(y - bounds.y) * bounds.width + x - bounds.x];
}

function valueAtFeatureSet(value, x, y) {
  const payload = value?.value;
  const raster = payload?.raster;
  if (!raster || !raster.bounds || !raster.data) return undefined;
  const bounds = raster.bounds;
  if (x < bounds.x || y < bounds.y || x >= bounds.x + bounds.width || y >= bounds.y + bounds.height) return undefined;
  return raster.data[(y - bounds.y) * bounds.width + x - bounds.x];
}

function cellFromView(view, x, y) {
  const fields = Object.fromEntries(Object.entries(view.fieldSnapshots).map(([id, value]) => [id, valueAtTyped(value, x, y, `$cell.fields.${id}`)]));
  const k1 = Object.fromEntries(Object.entries(view.primaryNaturalFeatures).map(([id, value]) => [id, valueAtTyped(value, x, y, `$cell.k1.${id}`)]));
  const ecotones = Object.fromEntries(Object.entries(view.ecotonePlans).map(([id, value]) => [id, valueAtTyped(value, x, y, `$cell.ecotones.${id}`)]));
  const k2 = Object.fromEntries(Object.entries(view.secondaryFeatures).map(([id, value]) => [id, valueAtFeatureSet(value, x, y)]));
  return Object.freeze({
    x,
    y,
    landmass: valueAtTyped(view.landmassSnapshot, x, y, "$cell.landmass"),
    fields: Object.freeze(fields),
    k1: Object.freeze(k1),
    biome: valueAtTyped(view.biomeAssignment, x, y, "$cell.biome"),
    ecotones: Object.freeze(ecotones),
    k2: Object.freeze(k2)
  });
}

function validateRequestedBounds(bounds, canonicalBounds, path) {
  const target = normalizeWorldgen45Bounds(bounds, path);
  if (!boundsContains(canonicalBounds, target)) fail(path, "requested boundsがplan canonical bounds外です");
  return target;
}

class WorldGeographyBackendBase {
  constructor(plan, mode, options = {}) {
    validatePlan(plan);
    validateMapOptions(options, mode);
    const policy = normalizedBackendPolicy(plan);
    if (policy.mode !== mode) fail("$plan.backendPolicy.mode", `explicit ${mode} backendとplan policyが一致しません`);
    this.plan = plan;
    this.mode = mode;
    this.backend = mode;
    this.bounds = normalizeWorldgen45Bounds(plan.canonicalBounds, "$plan.canonicalBounds");
    this.regionBounds = this.bounds;
    this.worldSeed = uint32(options.worldSeed ?? options.seed ?? plan.worldSeed, "$options.worldSeed");
    this.chunkSize = mode === "chunked" ? policy.chunkSize : null;
    this.cacheLimit = cacheLimitFor(plan, mode, options);
    this.preflight = buildCompositePreflight(plan, mode, options, this.chunkSize, this.cacheLimit);
    this.canonicalStrategy = "finite-single-window";
    this._presentationCache = new Map();
    this._canonicalSnapshot = null;
    this._canonicalFingerprint = null;
    this._diagnostics = {
      canonicalMaterializationCount: 0,
      canonicalCacheHitCount: 0,
      canonicalCacheMissCount: 0,
      cropCount: 0,
      chunkCropCount: 0,
      chunkCacheHitCount: 0,
      chunkCacheMissCount: 0,
      chunkEvictionCount: 0,
      canonicalCacheClearCount: 0,
      presentationCacheClearCount: 0,
      fullCanonicalCloneCount: 0,
      tinyCropFullCloneCount: 0,
      observedGateMWork: createGateMWorkObserver()
    };
  }

  _ensureCanonical() {
    if (this._canonicalSnapshot) {
      this._diagnostics.canonicalCacheHitCount += 1;
      return this._canonicalSnapshot;
    }
    this._diagnostics.canonicalCacheMissCount += 1;
    const snapshot = materializeWorldGeographyPlan(this.plan, { worldSeed: this.worldSeed });
    if (!snapshot || snapshot.status !== "materialized") fail("$worldGeography.materialize", "host runtimeがmaterialized snapshotを返しませんでした");
    this._canonicalSnapshot = snapshot;
    const observed = createGateMWorkObserver();
    this._canonicalFingerprint = stageContentFingerprint(snapshot, observed);
    recordObservedGateMWork(this._diagnostics.observedGateMWork, observed);
    this._diagnostics.canonicalMaterializationCount += 1;
    return snapshot;
  }

  _getView(target, { key = null, chunk = false } = {}) {
    if (key && this._presentationCache.has(key)) {
      const cached = this._presentationCache.get(key);
      this._presentationCache.delete(key);
      this._presentationCache.set(key, cached);
      if (chunk) this._diagnostics.chunkCacheHitCount += 1;
      const observed = createGateMWorkObserver();
      const result = cloneView(cached, observed);
      recordObservedGateMWork(this._diagnostics.observedGateMWork, observed);
      return result;
    }
    if (chunk) this._diagnostics.chunkCacheMissCount += 1;
    const snapshot = this._ensureCanonical();
    this._diagnostics.cropCount += 1;
    if (chunk) this._diagnostics.chunkCropCount += 1;
    const observed = createGateMWorkObserver();
    const view = cropWorldGeographySnapshot(
      snapshot,
      this.plan,
      target,
      this.mode,
      this.preflight,
      this._canonicalFingerprint,
      observed
    );
    if (key) {
      this._presentationCache.set(key, view);
      while (this.cacheLimit !== Infinity && this._presentationCache.size > this.cacheLimit) {
        this._presentationCache.delete(this._presentationCache.keys().next().value);
        this._diagnostics.chunkEvictionCount += chunk ? 1 : 0;
      }
    }
    // A crop owns its spatial buffers. Duplicate them when the presentation
    // cache also retains a copy on behalf of future callers.
    const result = key ? cloneView(view, observed) : view;
    recordObservedGateMWork(this._diagnostics.observedGateMWork, observed);
    return result;
  }

  get(requestedBounds = this.bounds) {
    const target = validateRequestedBounds(requestedBounds, this.bounds, "$requestedBounds");
    return this._getView(target, { key: `bounds:${boundsKey(target)}` });
  }

  getUncached(requestedBounds = this.bounds) {
    const target = validateRequestedBounds(requestedBounds, this.bounds, "$requestedBounds");
    return this._getView(target);
  }

  getValue(requestedBounds = this.bounds) {
    return this.get(requestedBounds);
  }

  ensureRegion(requestedBounds = this.bounds) {
    return this.get(requestedBounds);
  }

  valueAt(xValue, yValue) {
    const x = Number(xValue), y = Number(yValue);
    if (!Number.isInteger(x) || !Number.isInteger(y)) fail("$valueAt", "整数座標が必要です");
    const target = validateRequestedBounds({ x, y, width: 1, height: 1 }, this.bounds, "$valueAt");
    return cellFromView(this._getView(target, { key: `bounds:${boundsKey(target)}` }), x, y);
  }

  sample(x, y) {
    return this.valueAt(x, y);
  }

  clearPresentationCache() {
    this._presentationCache.clear();
    this._diagnostics.presentationCacheClearCount += 1;
  }

  clearCanonicalCache() {
    this._canonicalSnapshot = null;
    this._canonicalFingerprint = null;
    this.clearPresentationCache();
    this._diagnostics.canonicalCacheClearCount += 1;
  }

  clearCanonicalWindowCache() {
    this.clearCanonicalCache();
  }

  clearCache() {
    this.clearCanonicalCache();
  }

  clearGeneratedWindows() {
    this.clearCanonicalCache();
  }

  diagnostics() {
    const observedGateMWork = freezeGateMObservedWork(this._diagnostics.observedGateMWork);
    return Object.freeze({
      ...this._diagnostics,
      observedCanonicalFingerprintWork: observedGateMWork.observedCanonicalFingerprintWork,
      observedCropProjectionWork: observedGateMWork.observedCropProjectionWork,
      observedCroppedFingerprintWork: observedGateMWork.observedCroppedFingerprintWork,
      observedReturnedCloneWork: observedGateMWork.observedReturnedCloneWork,
      observedCompositeMetadataAssemblyWork: observedGateMWork.observedCompositeMetadataAssemblyWork,
      observedGateMOwnWork: observedGateMWork.observedGateMOwnWork,
      observedGateMWork,
      mode: this.mode,
      canonicalBounds: this.bounds,
      canonicalContentHash: this._canonicalFingerprint?.canonicalContentHash || null,
      stageContentHashes: this._canonicalFingerprint?.stageContentHashes || null,
      residentChunkCount: this.mode === "chunked" ? this._presentationCache.size : 0,
      residentPresentationCount: this._presentationCache.size,
      preflight: this.preflight
    });
  }

  queryDiagnostics() {
    return this.diagnostics();
  }

  cacheStats() {
    return Object.freeze({
      mode: this.mode,
      limit: this.cacheLimit,
      size: this._presentationCache.size,
      keys: Object.freeze([...this._presentationCache.keys()]),
      canonicalResident: Boolean(this._canonicalSnapshot),
      canonicalContentHash: this._canonicalFingerprint?.canonicalContentHash || null,
      diagnostics: this.diagnostics()
    });
  }

  windowKeys() {
    return Object.freeze([...this._presentationCache.keys()].sort());
  }

  get canonicalMaterializationCount() {
    return this._diagnostics.canonicalMaterializationCount;
  }

  get generationCount() {
    return this.canonicalMaterializationCount;
  }

  get totalGeneratedWindowCount() {
    return this.canonicalMaterializationCount;
  }

  get generatedWindowCount() {
    return this.canonicalMaterializationCount;
  }

  get residentGeneratedWindowCount() {
    return this._canonicalSnapshot ? 1 : 0;
  }

  get canonicalContentHash() {
    this._ensureCanonical();
    return this._canonicalFingerprint.canonicalContentHash;
  }

  get semanticContentFingerprint() {
    const snapshot = this._ensureCanonical();
    let identity = semanticIdentityBySnapshot.get(snapshot);
    if (!identity) {
      identity = canonicalSemanticWorldGeographyContentFingerprint(snapshot);
      semanticIdentityBySnapshot.set(snapshot, identity);
    }
    // One additional streaming hash/projection is its own bounded operation.
    // It fits the unchanged canonical-hash work and metadata scratch reserves;
    // it neither clones rasters nor raises the generation/crop ceilings.
    if (identity.observedWork > this.preflight.canonicalFingerprintWorkUpperBound
      || identity.projectionScratchBytes > this.preflight.knownTypedRasterUpperBounds.metadataBytes) {
      fail('$continuation.semanticBudget', 'semantic identity exceeds the existing fingerprint/metadata reserve', 'WORLD_GEOGRAPHY_PREFLIGHT_REJECTED');
    }
    return identity;
  }

  get semanticContentHash() {
    return this.semanticContentFingerprint.canonicalContentHash;
  }

  get stageContentHashes() {
    this._ensureCanonical();
    return this._canonicalFingerprint.stageContentHashes;
  }

  get materializedHash() {
    return this._ensureCanonical().materializedHash;
  }

  get chunkCacheSize() {
    return this.mode === "chunked" ? this._presentationCache.size : 0;
  }
}

export class FixedWorldGeographyMap extends WorldGeographyBackendBase {
  constructor(plan, options = {}) {
    super(plan, "fixed", options);
  }

  getChunk() {
    fail("$fixed.getChunk", "fixed backendにはchunk取得がありません");
  }
}

export class ChunkedWorldGeographyMap extends WorldGeographyBackendBase {
  constructor(plan, options = {}) {
    super(plan, "chunked", options);
    if (options.chunkSize !== undefined && Number(options.chunkSize) !== this.chunkSize) {
      fail("$options.chunkSize", "plan backend policyのchunkSizeと一致しません");
    }
  }

  getChunk(chunkXValue, chunkYValue) {
    const chunkX = Number(chunkXValue), chunkY = Number(chunkYValue);
    if (!Number.isInteger(chunkX) || !Number.isInteger(chunkY)) fail("$chunk", "整数chunk coordinateが必要です");
    const bounds = chunkBounds(chunkX, chunkY, this.chunkSize);
    const requestedBounds = intersectBounds(bounds, this.bounds);
    if (!requestedBounds) fail("$chunk", "chunkがplan canonical boundsの範囲外です");
    return this._getView(requestedBounds, { key: `chunk:${chunkKey(chunkX, chunkY)}`, chunk: true });
  }

  get(requestedBounds = this.bounds) {
    const target = validateRequestedBounds(requestedBounds, this.bounds, "$requestedBounds");
    return this._getView(target, { key: `bounds:${boundsKey(target)}` });
  }

  clearGeneratedChunks() {
    this.clearPresentationCache();
  }
}

export function createFixedWorldGeographyMap(plan, options = {}) {
  return new FixedWorldGeographyMap(plan, options);
}

export function createChunkedWorldGeographyMap(plan, options = {}) {
  return new ChunkedWorldGeographyMap(plan, options);
}

export function createWorldGeographyMap(plan, options = {}) {
  validatePlan(plan);
  const mode = normalizedBackendPolicy(plan).mode;
  return mode === "fixed"
    ? createFixedWorldGeographyMap(plan, options)
    : createChunkedWorldGeographyMap(plan, options);
}

function normalizedHash(value, path, { optional = true } = {}) {
  if (value === undefined || value === null || value === "") {
    if (optional) return null;
    fail(path, "hashが必要です");
  }
  if (typeof value !== "string" || !SAFE_HASH.test(value)) fail(path, "安全なhash文字列が必要です");
  return value;
}

function normalizedPackKeys(value, path) {
  return Object.freeze([...assertMod3PackKeys(value ?? [], path)].sort());
}

function normalizedDescriptorPolicy(value, path) {
  if (!isPlainObject(value)) fail(path, "backend policyが必要です");
  const allowed = new Set(["mode", "chunkSize", "cacheLimit", "canonicalStrategy", "windowPolicy"]);
  for (const key of Object.keys(value)) if (!allowed.has(key)) fail(`${path}.${key}`, "未対応backend policyです");
  if (!["fixed", "chunked"].includes(value.mode)) fail(`${path}.mode`, "fixedまたはchunkedが必要です");
  if (value.mode === "fixed" && value.chunkSize !== undefined) fail(`${path}.chunkSize`, "fixedではchunkSizeを指定できません");
  if (value.mode === "chunked") positiveInteger(value.chunkSize, `${path}.chunkSize`, 64);
  if (value.mode === "chunked" && ![16, 32, 64].includes(value.chunkSize)) fail(`${path}.chunkSize`, "16・32・64のいずれかが必要です");
  if (value.cacheLimit !== undefined) positiveInteger(value.cacheLimit, `${path}.cacheLimit`, 4096);
  for (const key of ["canonicalStrategy", "windowPolicy"])
    if (value[key] !== undefined && typeof value[key] !== "string") fail(`${path}.${key}`, "文字列が必要です");
  return Object.freeze({
    mode: value.mode,
    ...(value.chunkSize === undefined ? {} : { chunkSize: value.chunkSize }),
    ...(value.cacheLimit === undefined ? {} : { cacheLimit: value.cacheLimit }),
    ...(value.canonicalStrategy === undefined ? {} : { canonicalStrategy: String(value.canonicalStrategy) }),
    ...(value.windowPolicy === undefined ? {} : { windowPolicy: String(value.windowPolicy) })
  });
}

function descriptorRegion(value, path) {
  if (!isPlainObject(value)) fail(path, "region identity descriptorが必要です");
  const bounds = normalizeWorldgen45Bounds(value.bounds, `${path}.bounds`);
  for (const key of ["identity", "identityHash", "architectureId", "architectureDefinitionHash"]) {
    if (typeof value[key] !== "string" || !value[key].length) fail(`${path}.${key}`, "region identity fieldが必要です");
  }
  return Object.freeze({
    identity: value.identity,
    identityHash: value.identityHash,
    architectureId: value.architectureId,
    architectureDefinitionHash: value.architectureDefinitionHash,
    bounds,
    ...(value.assignment === undefined ? {} : { assignment: snapshotValue(value.assignment, `${path}.assignment`) })
  });
}

export function normalizeWorldGeographyContinuationDescriptor(value, path = "$worldGeographyContinuation") {
  if (value === undefined || value === null) return null;
  if (!isPlainObject(value)) fail(path, "continuation descriptorが必要です");
  const allowed = new Set([
    "type", "version", "resourceId", "planId", "planVersion", "definitionHash", "dependencyHash", "worldSeed",
    "region", "regionAssignment", "regionAssignmentIdentityHash", "canonicalBounds", "backendPolicy", "mod3PackKeys", "modSetHash",
    "settlementIntent", "materializedHash", "canonicalContentHash", "generationIdentityVersion", "contentIdentityVersion", "secondaryInputIdentityVersion"
  ]);
  for (const key of Object.keys(value)) if (!allowed.has(key)) fail(`${path}.${key}`, "未対応continuation fieldです");
  if (value.type !== "world-geography-continuation") fail(`${path}.type`, "world-geography-continuationが必要です");
  if (![CONTINUATION_DESCRIPTOR_VERSION, CONTINUATION_GEOMETRY_V2_VERSION, WORLD_GEOGRAPHY_SEMANTIC_CONTINUATION_VERSION, WORLD_GEOGRAPHY_K2_SEMANTIC_CONTINUATION_VERSION].includes(value.version)) fail(`${path}.version`, "対応していないcontinuation versionです");
  const k2Semantic = value.version === WORLD_GEOGRAPHY_K2_SEMANTIC_CONTINUATION_VERSION;
  if (k2Semantic) {
    if (value.secondaryInputIdentityVersion !== K2_SEMANTIC_INPUT_IDENTITY_V2 || value.generationIdentityVersion !== 'mme-generation-v2') fail(path + '.secondaryInputIdentityVersion', 'K2 continuation and generation/input ABI disagree');
  } else if (value.secondaryInputIdentityVersion !== undefined) fail(path + '.secondaryInputIdentityVersion', 'legacy continuations cannot claim the K2 successor ABI');
  const semantic = value.version === WORLD_GEOGRAPHY_SEMANTIC_CONTINUATION_VERSION || k2Semantic;
  if (semantic) {
    if (value.contentIdentityVersion !== WORLD_GEOGRAPHY_SEMANTIC_CONTENT_IDENTITY) fail(path + '.contentIdentityVersion', 'semantic continuation version and content ABI disagree');
    if (value.generationIdentityVersion !== undefined && value.generationIdentityVersion !== 'mme-generation-v2') fail(path + '.generationIdentityVersion', 'unsupported generation ABI');
    if (typeof value.canonicalContentHash !== 'string' || !/^world-geography-semantic-content-v1-[0-9a-f]{8}$/.test(value.canonicalContentHash)) fail(path + '.canonicalContentHash', 'a domain-separated semantic content hash is required');
    normalizedHash(value.materializedHash, path + '.materializedHash', { optional: false });
  } else {
    if (value.contentIdentityVersion !== undefined) fail(path + '.contentIdentityVersion', 'legacy continuations cannot claim the semantic ABI');
    if ((value.version === CONTINUATION_GEOMETRY_V2_VERSION) !== (value.generationIdentityVersion === 'mme-generation-v2')
      || (value.generationIdentityVersion !== undefined && value.generationIdentityVersion !== 'mme-generation-v2')) fail(`${path}.generationIdentityVersion`, 'continuation version and generation ABI disagree');
  }
  for (const key of ["resourceId", "planId", "planVersion", "definitionHash", "dependencyHash"]) {
    if (typeof value[key] !== "string" || !value[key].length) fail(`${path}.${key}`, "identity fieldが必要です");
  }
  const worldSeed = uint32(value.worldSeed, `${path}.worldSeed`);
  const canonicalBounds = normalizeWorldgen45Bounds(value.canonicalBounds, `${path}.canonicalBounds`);
  const region = descriptorRegion(value.region, `${path}.region`);
  if (!sameBounds(region.bounds, canonicalBounds)) fail(`${path}.region.bounds`, "region boundsとcanonical boundsが一致しません");
  const regionAssignment = value.regionAssignment === undefined
    ? null
    : snapshotValue(value.regionAssignment, `${path}.regionAssignment`);
  const settlementIntent = value.settlementIntent === undefined || value.settlementIntent === null
    ? null
    : snapshotValue(value.settlementIntent, `${path}.settlementIntent`);
  return Object.freeze({
    type: value.type,
    version: value.version,
    ...(semantic ? { contentIdentityVersion: WORLD_GEOGRAPHY_SEMANTIC_CONTENT_IDENTITY } : {}),
    ...(value.generationIdentityVersion ? { generationIdentityVersion: value.generationIdentityVersion } : {}),
    ...(k2Semantic ? { secondaryInputIdentityVersion: K2_SEMANTIC_INPUT_IDENTITY_V2 } : {}),
    resourceId: value.resourceId,
    planId: value.planId,
    planVersion: value.planVersion,
    definitionHash: value.definitionHash,
    dependencyHash: value.dependencyHash,
    worldSeed,
    region,
    ...(regionAssignment ? { regionAssignment } : {}),
    regionAssignmentIdentityHash: normalizedHash(value.regionAssignmentIdentityHash, `${path}.regionAssignmentIdentityHash`),
    canonicalBounds,
    backendPolicy: normalizedDescriptorPolicy(value.backendPolicy, `${path}.backendPolicy`),
    mod3PackKeys: normalizedPackKeys(value.mod3PackKeys, `${path}.mod3PackKeys`),
    modSetHash: normalizedHash(value.modSetHash, `${path}.modSetHash`),
    settlementIntent,
    materializedHash: normalizedHash(value.materializedHash, `${path}.materializedHash`),
    canonicalContentHash: normalizedHash(value.canonicalContentHash, `${path}.canonicalContentHash`)
  });
}

export function createWorldGeographyContinuationDescriptor(plan, options = {}) {
  validatePlan(plan);
  if (!isPlainObject(options)) fail("$continuation.options", "options objectが必要です");
  const mod3PackKeys = assertMod3PackKeys(options.mod3PackKeys ?? [], "$continuation.mod3PackKeys");
  const map = options.map || null;
  if (map && map.plan !== plan) fail("$continuation.map", "descriptor mapとplanが一致しません");
  const semantic = requestedSemanticContinuation(options);
  if (plan.secondaryInputIdentityVersion && !semantic) fail('$continuation.contentIdentityVersion', 'K2 semantic input v2 requires an explicit semantic continuation');
  const canonicalContentHash = options.canonicalContentHash ?? (semantic ? map?.semanticContentHash : map?.canonicalContentHash) ?? null;
  const materializedHash = options.materializedHash ?? map?.materializedHash ?? null;
  const descriptor = {
    type: "world-geography-continuation",
    version: plan.secondaryInputIdentityVersion ? WORLD_GEOGRAPHY_K2_SEMANTIC_CONTINUATION_VERSION : semantic ? WORLD_GEOGRAPHY_SEMANTIC_CONTINUATION_VERSION : plan.generationIdentityVersion ? CONTINUATION_GEOMETRY_V2_VERSION : CONTINUATION_DESCRIPTOR_VERSION,
    ...(semantic ? { contentIdentityVersion: WORLD_GEOGRAPHY_SEMANTIC_CONTENT_IDENTITY } : {}),
    ...(plan.generationIdentityVersion ? { generationIdentityVersion: plan.generationIdentityVersion } : {}),
    ...(plan.secondaryInputIdentityVersion ? { secondaryInputIdentityVersion: plan.secondaryInputIdentityVersion } : {}),
    resourceId: plan.worldGeography.resourceId,
    planId: plan.id,
    planVersion: plan.version,
    definitionHash: plan.definitionHash,
    dependencyHash: plan.dependencyHash,
    worldSeed: uint32(options.worldSeed ?? map?.worldSeed ?? plan.worldSeed, "$continuation.worldSeed"),
    region: {
      identity: plan.regionIdentity,
      identityHash: plan.regionIdentityHash,
      architectureId: plan.region.architectureId,
      architectureDefinitionHash: plan.region.architectureDefinitionHash,
      bounds: plan.canonicalBounds
    },
    regionAssignment: plan.regionAssignment,
    regionAssignmentIdentityHash: plan.regionIdentityHash,
    canonicalBounds: plan.canonicalBounds,
    backendPolicy: normalizedBackendPolicy(plan),
    mod3PackKeys,
    modSetHash: options.modSetHash ?? null,
    settlementIntent: plan.settlementIntent,
    ...(materializedHash ? { materializedHash } : {}),
    ...(canonicalContentHash ? { canonicalContentHash } : {})
  };
  return normalizeWorldGeographyContinuationDescriptor(descriptor);
}

function continuationMismatch(path, message) {
  fail(path, message, "WORLD_GEOGRAPHY_CONTINUATION_INCOMPATIBLE");
}

export function verifyWorldGeographyContinuationDescriptor(descriptorValue, plan, options = {}) {
  const descriptor = normalizeWorldGeographyContinuationDescriptor(descriptorValue);
  if (!descriptor) return null;
  validatePlan(plan);
  if (descriptor.generationIdentityVersion !== plan.generationIdentityVersion) continuationMismatch('$continuation.generationIdentityVersion', 'generation ABI does not match the GeographyPlan');
  if (descriptor.secondaryInputIdentityVersion !== plan.secondaryInputIdentityVersion) continuationMismatch('$continuation.secondaryInputIdentityVersion', 'K2 input ABI does not match the GeographyPlan');
  const policy = normalizedBackendPolicy(plan);
  if (descriptor.resourceId !== plan.worldGeography.resourceId || descriptor.planId !== plan.id) continuationMismatch("$continuation.resourceId", "worldGeography resource identityが一致しません");
  if (descriptor.planVersion !== plan.version) continuationMismatch("$continuation.planVersion", "GeographyPlan versionが一致しません");
  if (descriptor.definitionHash !== plan.definitionHash) continuationMismatch("$continuation.definitionHash", "definitionHashが一致しません");
  if (descriptor.dependencyHash !== plan.dependencyHash) continuationMismatch("$continuation.dependencyHash", "dependencyHashが一致しません");
  if (descriptor.worldSeed !== uint32(options.worldSeed ?? plan.worldSeed, "$continuation.currentWorldSeed")) continuationMismatch("$continuation.worldSeed", "worldSeedが一致しません");
  if (descriptor.region.identity !== plan.regionIdentity || descriptor.region.identityHash !== plan.regionIdentityHash) continuationMismatch("$continuation.region", "region identityが一致しません");
  if (descriptor.region.architectureId !== plan.region.architectureId || descriptor.region.architectureDefinitionHash !== plan.region.architectureDefinitionHash) continuationMismatch("$continuation.region", "region architecture provenanceが一致しません");
  if (!sameBounds(descriptor.canonicalBounds, plan.canonicalBounds)) continuationMismatch("$continuation.canonicalBounds", "canonical boundsが一致しません");
  if (!sameBackendPolicy(descriptor.backendPolicy, policy)) continuationMismatch("$continuation.backendPolicy", "backend policyが一致しません");
  if (descriptor.regionAssignmentIdentityHash && descriptor.regionAssignmentIdentityHash !== plan.regionIdentityHash) {
    continuationMismatch("$continuation.regionAssignmentIdentityHash", "region assignment identity hashが一致しません");
  }
  if (descriptor.regionAssignment !== null
    && stableStringify(descriptor.regionAssignment) !== stableStringify(plan.regionAssignment)) {
    continuationMismatch("$continuation.regionAssignment", "raw region assignmentが一致しません");
  }
  if (descriptor.settlementIntent?.settlementIntentHash !== plan.settlementIntent?.settlementIntentHash) continuationMismatch("$continuation.settlementIntent", "Settlement Intent identityが一致しません");

  if (options.mod3PackKeys !== undefined) {
    const expectedKeys = normalizedPackKeys(options.mod3PackKeys, "$continuation.currentMod3PackKeys");
    if (stableStringify(descriptor.mod3PackKeys) !== stableStringify(expectedKeys)) continuationMismatch("$continuation.mod3PackKeys", "MOD pack identityが一致しません");
  }
  if (options.modSetHash !== undefined && descriptor.modSetHash !== (options.modSetHash || null)) {
    continuationMismatch("$continuation.modSetHash", "MOD set hashが一致しません");
  }
  return descriptor;
}

export function restoreWorldGeographyMap(plan, descriptor, options = {}) {
  const normalized = verifyWorldGeographyContinuationDescriptor(descriptor, plan, options);
  if (!normalized) return null;
  const semanticRequested = requestedSemanticContinuation(options);
  const semanticDescriptor = [WORLD_GEOGRAPHY_SEMANTIC_CONTINUATION_VERSION, WORLD_GEOGRAPHY_K2_SEMANTIC_CONTINUATION_VERSION].includes(normalized.version);
  const mapOptions = { ...options, worldSeed: normalized.worldSeed };
  delete mapOptions.contentIdentityVersion;
  for (const key of ["regionAssignment", "bounds", "backendPolicy", "mod3PackKeys", "modSetHash"]) delete mapOptions[key];
  const map = createWorldGeographyMap(plan, mapOptions);
  let legacyWitness = null;
  const actualContentHash = semanticDescriptor ? map.semanticContentHash : map.canonicalContentHash;
  if (normalized.canonicalContentHash && actualContentHash !== normalized.canonicalContentHash) {
    // Explicit successor reader only. Unknown historical work variants remain
    // rejected; known aliases require an actual full canonical witness and an
    // exact independently recomputed semantic/materialized match.
    if (!semanticDescriptor && semanticRequested && normalized.materializedHash) {
      const scope = worldGeographyLegacyContinuationScope(normalized);
      const witness = WORLD_GEOGRAPHY_LEGACY_SEMANTIC_BRIDGES.find(row => row.scope === scope);
      if (witness && witness.semanticContentHash === map.semanticContentHash
        && witness.materializedHash === map.materializedHash) legacyWitness = witness;
    }
    if (!legacyWitness) continuationMismatch("$continuation.canonicalContentHash", "canonical geography content hashが一致しません");
  }
  if (normalized.materializedHash && map.materializedHash !== normalized.materializedHash) {
    continuationMismatch("$continuation.materializedHash", "materialized geography hashが一致しません");
  }
  if (semanticRequested && !semanticDescriptor && normalized.canonicalContentHash && normalized.materializedHash) {
    verifiedContinuationTransitions.set(map, Object.freeze({
      recorded: normalized,
      semanticContentHash: map.semanticContentHash,
      materializedHash: map.materializedHash,
      legacyWitnessSha256: legacyWitness?.witnessSha256 || null
    }));
  }
  return map;
}
