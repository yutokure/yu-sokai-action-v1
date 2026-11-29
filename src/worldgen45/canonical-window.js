import { MOD3_LIMITS } from "../mods3/constants.js";
import { combineSeed, stableStringify } from "../mods3/hash.js";
import {
  createBackendNeutralExecutionContextView,
  createExecutionContext,
  mergeExecutionBudgets,
  normalizeExecutionLimits,
  normalizeExecutionScale
} from "./execution-context.js";
import {
  cloneTypedValue,
  createTypedValue,
  isTypedValue,
  snapshotValue
} from "./types.js";

const MAX_COORDINATE = 1_000_000_000;
const MAX_BOUNDS_DIMENSION = MOD3_LIMITS.worldgen45.boundsDimension;
const MAX_OUTPUT_CELLS = MOD3_LIMITS.worldgen45.maxOutputCells;
const EXECUTION_MODES = new Set(["raw", "playable"]);
const DEFAULT_CANONICAL_NODE_ID = "canonical-window";
const HOST_FUNCTION_MARKER = "$worldgen45HostFunction";
const STRUCTURED_SET_TYPES = new Set(["room-set", "path-set", "point-set", "segment-set", "feature-set"]);
const NON_SPATIAL_TYPES = new Set(["symbol-sequence", "constraint-domain"]);
const GRAPH_TYPES = new Set(["graph"]);
const STRUCTURED_CROP_POLICIES = Object.freeze({
  "room-set": "full-item-containment",
  "path-set": "full-item-containment",
  "point-set": "point-in-bounds",
  "segment-set": "full-item-containment",
  "feature-set": "full-item-containment"
});
const GRAPH_CROP_POLICY = "full-item-containment";
const STRUCTURED_METADATA_KEYS = new Set([
  "bounds", "items", "count", "cropPolicy", "structuredSubset", "sourceBounds", "sourceMetadata"
]);
const GRAPH_METADATA_KEYS = new Set([
  "bounds", "points", "edges", "triangles", "pointCount", "edgeCount", "triangleCount",
  "cropPolicy", "structuredSubset", "sourceBounds", "sourceMetadata"
]);
const GRID_METADATA_KEYS = new Set(["bounds", "width", "height", "data"]);
const GRID_CELL_METADATA_KEYS = new Set([
  "land", "water", "landmassIds", "componentIds", "coastDistances", "interiorDistances", "elevationBasis"
]);
const GRID_CELL_METADATA_DESCRIPTOR = "cellMetadataKeys";
const GRID_SUM_METADATA_KEYS = new Set(["sampledCells", "evaluationCount", "estimatedEvaluationCount"]);
const GRID_WINDOW_LOCAL_METADATA_KEYS = new Set(["occupiedSiteCount", "siteCount"]);
const GRID_MEMORY_METADATA_KEYS = new Set(["memoryEstimateBytes", "memoryBreakdown", "memoryAggregation"]);
const GRID_WINDOW_STATISTICS_KEY = "windowStatistics";
const GRID_METADATA_AGGREGATION_ALGORITHMS = new Set([
  "voronoi",
  "weighted-voronoi",
  "value-noise",
  "gradient-noise",
  "simplex-noise",
  "worley-noise",
  "fractal-brownian-motion",
  "ridged-multifractal",
  "domain-warp",
  "thermal-erosion",
  "hydraulic-erosion"
]);
const GRID_NON_ADDITIVE_METADATA_KEYS = new Set([
  "transferCount",
  "totalTransfer",
  "flowEvents",
  "erodedAmount",
  "depositedAmount",
  "finalWaterVolume",
  "minimumWater",
  "neighborEvaluations",
  "estimatedCellUpdates"
]);
const GRID_NON_ADDITIVE_ALGORITHMS = new Set(["thermal-erosion", "hydraulic-erosion"]);

function isPlainObject(value) {
  if (!value || typeof value !== "object") return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function visitWork(work, value) {
  if (typeof work === "function") work(value);
  else if (work && typeof work.visit === "function") work.visit(value);
}

function integer(value, path) {
  const number = Number(value);
  if (!Number.isFinite(number) || !Number.isInteger(number)) throw new Error(`${path}は整数が必要です`);
  return number;
}

function uint32(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) throw new Error("worldSeedは有限の数値が必要です");
  return Math.floor(number) >>> 0;
}

function containsFunction(value, seen = new WeakSet()) {
  if (typeof value === "function") return true;
  if (!value || typeof value !== "object") return false;
  if (ArrayBuffer.isView(value)) return false;
  if (seen.has(value)) return false;
  seen.add(value);
  if (Array.isArray(value)) return value.some(item => containsFunction(item, seen));
  if (isPlainObject(value)) return Object.values(value).some(item => containsFunction(item, seen));
  return false;
}

function replaceFunctions(value, path = "$value", seen = new WeakSet()) {
  if (typeof value === "function") return { [HOST_FUNCTION_MARKER]: true };
  if (!value || typeof value !== "object" || ArrayBuffer.isView(value)) return value;
  if (seen.has(value)) throw new Error(`${path}に循環参照があります`);
  seen.add(value);
  let result;
  if (Array.isArray(value)) {
    result = value.map((item, index) => replaceFunctions(item, `${path}[${index}]`, seen));
  } else if (isPlainObject(value)) {
    result = Object.create(null);
    for (const key of Object.keys(value)) result[key] = replaceFunctions(value[key], `${path}.${key}`, seen);
  } else {
    result = value;
  }
  seen.delete(value);
  return result;
}

function cloneHostValue(value, path = "$value", seen = new WeakMap()) {
  if (typeof value === "function") return value;
  if (value === null || typeof value !== "object") return value;
  if (ArrayBuffer.isView(value)) {
    if (value instanceof DataView) throw new Error(`${path}にはDataViewを使用できません`);
    return value.slice();
  }
  if (seen.has(value)) throw new Error(`${path}に循環参照があります`);
  if (Array.isArray(value)) {
    const result = [];
    seen.set(value, result);
    for (const [index, item] of value.entries()) result.push(cloneHostValue(item, `${path}[${index}]`, seen));
    seen.delete(value);
    return Object.freeze(result);
  }
  if (!isPlainObject(value)) throw new Error(`${path}にはplain objectまたはhost functionだけを使用できます`);
  const result = Object.create(null);
  seen.set(value, result);
  for (const key of Object.keys(value).sort()) {
    if (["__proto__", "prototype", "constructor"].includes(key)) {
      throw new Error(`${path}.${key}には危険なオブジェクトキーを使用できません`);
    }
    result[key] = cloneHostValue(value[key], `${path}.${key}`, seen);
  }
  seen.delete(value);
  return Object.freeze(result);
}

function canonicalIdentityValue(value, path = "$value", seen = new WeakSet()) {
  if (!value || typeof value !== "object") return value;
  if (ArrayBuffer.isView(value)) {
    return { type: value.constructor.name, values: [...value] };
  }
  if (seen.has(value)) throw new Error(`${path}に循環参照があります`);
  seen.add(value);
  let result;
  if (Array.isArray(value)) {
    result = value.map((item, index) => canonicalIdentityValue(item, `${path}[${index}]`, seen));
  } else if (isPlainObject(value)) {
    result = {};
    for (const key of Object.keys(value).sort()) result[key] = canonicalIdentityValue(value[key], `${path}.${key}`, seen);
  } else {
    result = value;
  }
  seen.delete(value);
  return result;
}

function identitySnapshot(value, path, { allowHostFunctions = false } = {}) {
  const source = value ?? {};
  if (containsFunction(source)) {
    if (!allowHostFunctions) throw new Error(`${path}には実行可能な値を格納できません`);
    return snapshotValue(replaceFunctions(source, path), path);
  }
  return snapshotValue(source, path);
}

function identityString(value, path) {
  if (value === undefined || value === null) return "";
  if (typeof value !== "string") throw new Error(`${path}は文字列が必要です`);
  return value;
}

export function normalizeWorldgen45Bounds(bounds, path = "$bounds") {
  if (!isPlainObject(bounds)) throw new Error(`${path}はbounds objectが必要です`);
  const result = {
    x: integer(bounds.x, `${path}.x`),
    y: integer(bounds.y, `${path}.y`),
    width: integer(bounds.width, `${path}.width`),
    height: integer(bounds.height, `${path}.height`)
  };
  if (result.x < -MAX_COORDINATE || result.x > MAX_COORDINATE || result.y < -MAX_COORDINATE || result.y > MAX_COORDINATE) {
    throw new Error(`${path}の座標が範囲外です`);
  }
  if (result.width < 1 || result.height < 1 || result.width > MAX_BOUNDS_DIMENSION || result.height > MAX_BOUNDS_DIMENSION) {
    throw new Error(`${path}の幅・高さが範囲外です`);
  }
  if (result.width * result.height > MAX_OUTPUT_CELLS) throw new Error(`${path}は${MAX_OUTPUT_CELLS}セル以下にしてください`);
  return Object.freeze(result);
}

export const normalizeCanonicalBounds = normalizeWorldgen45Bounds;

export function boundsKey(boundsValue) {
  const bounds = normalizeWorldgen45Bounds(boundsValue);
  return `${bounds.x},${bounds.y},${bounds.width},${bounds.height}`;
}

export function sameBounds(leftValue, rightValue) {
  if (!leftValue || !rightValue) return false;
  const left = leftValue.bounds || leftValue;
  const right = rightValue.bounds || rightValue;
  return ["x", "y", "width", "height"].every(key => Number(left[key]) === Number(right[key]));
}

export function boundsContains(outerValue, innerValue) {
  const outer = normalizeWorldgen45Bounds(outerValue, "$outerBounds");
  const inner = normalizeWorldgen45Bounds(innerValue, "$innerBounds");
  return inner.x >= outer.x
    && inner.y >= outer.y
    && inner.x + inner.width <= outer.x + outer.width
    && inner.y + inner.height <= outer.y + outer.height;
}

export function intersectBounds(leftValue, rightValue) {
  const left = normalizeWorldgen45Bounds(leftValue, "$leftBounds");
  const right = normalizeWorldgen45Bounds(rightValue, "$rightBounds");
  const x = Math.max(left.x, right.x);
  const y = Math.max(left.y, right.y);
  const maxX = Math.min(left.x + left.width, right.x + right.width);
  const maxY = Math.min(left.y + left.height, right.y + right.height);
  if (x >= maxX || y >= maxY) return null;
  return Object.freeze({ x, y, width: maxX - x, height: maxY - y });
}

export function expandBounds(boundsValue, haloValue = 0) {
  const bounds = normalizeWorldgen45Bounds(boundsValue);
  const halo = integer(haloValue, "$halo");
  if (halo < 0 || halo > MAX_BOUNDS_DIMENSION) throw new Error("haloが範囲外です");
  return normalizeWorldgen45Bounds({
    x: bounds.x - halo,
    y: bounds.y - halo,
    width: bounds.width + halo * 2,
    height: bounds.height + halo * 2
  }, "$generationBounds");
}

function normalizeWindowSize(value, path = "$windowSize") {
  if (value === undefined || value === null) return null;
  const source = typeof value === "number" ? { width: value, height: value } : value;
  if (!isPlainObject(source)) throw new Error(`${path}は整数またはwindow size objectが必要です`);
  const result = {
    width: integer(source.width, `${path}.width`),
    height: integer(source.height, `${path}.height`)
  };
  if (result.width < 1 || result.height < 1 || result.width > MAX_BOUNDS_DIMENSION || result.height > MAX_BOUNDS_DIMENSION) {
    throw new Error(`${path}の幅・高さが範囲外です`);
  }
  if (result.width * result.height > MAX_OUTPUT_CELLS) throw new Error(`${path}は${MAX_OUTPUT_CELLS}セル以下にしてください`);
  return Object.freeze(result);
}

export function requireCanonicalPolicy({ canonicalBounds, windowSize } = {}) {
  const hasCanonicalBounds = canonicalBounds !== undefined && canonicalBounds !== null;
  const hasWindowSize = windowSize !== undefined && windowSize !== null;
  if (!hasCanonicalBounds && !hasWindowSize) {
    throw new Error("Canonical Window policyにはwindowSizeまたはcanonicalBoundsの明示指定が必要です");
  }
  return Object.freeze({
    kind: hasCanonicalBounds ? "canonicalBounds" : "windowSize",
    canonicalBounds: hasCanonicalBounds,
    windowSize: hasWindowSize
  });
}

function normalizeCoordinate(value, fallback, path = "$coordinate") {
  const source = value === undefined || value === null ? fallback : value;
  if (!isPlainObject(source)) throw new Error(`${path}は{ x, y }形式が必要です`);
  const result = { x: integer(source.x, `${path}.x`), y: integer(source.y, `${path}.y`) };
  if (result.x < -MAX_COORDINATE || result.x > MAX_COORDINATE || result.y < -MAX_COORDINATE || result.y > MAX_COORDINATE) {
    throw new Error(`${path}の座標が範囲外です`);
  }
  return Object.freeze(result);
}

function floorDivide(value, divisor) {
  return Math.floor(value / divisor);
}

export function canonicalWindowBoundsFor(requestedValue, { canonicalBounds, canonicalStrategy, windowSize, anchor = { x: 0, y: 0 } } = {}) {
  const requestedBounds = normalizeWorldgen45Bounds(requestedValue, "$requestedBounds");
  if (canonicalStrategy === "finite-single-window") {
    const normalized = normalizeWorldgen45Bounds(canonicalBounds ?? requestedBounds, "$canonicalBounds");
    if (!boundsContains(normalized, requestedBounds)) throw new Error("requested boundsがcanonical boundsの範囲外です");
    return Object.freeze([normalized]);
  }
  // An explicit canonicalBounds is the single authoritative window when both
  // policy fields are supplied.  The backend entry points validate that at
  // least one policy field is present before reaching this helper.
  if (canonicalBounds !== undefined && canonicalBounds !== null) {
    const normalized = normalizeWorldgen45Bounds(canonicalBounds, "$canonicalBounds");
    if (!boundsContains(normalized, requestedBounds)) throw new Error("requested boundsがcanonical boundsの範囲外です");
    return Object.freeze([normalized]);
  }
  const size = normalizeWindowSize(windowSize);
  if (!size) return Object.freeze([requestedBounds]);
  const origin = normalizeCoordinate(anchor, { x: 0, y: 0 }, "$windowAnchor");
  const firstX = floorDivide(requestedBounds.x - origin.x, size.width);
  const lastX = floorDivide(requestedBounds.x + requestedBounds.width - 1 - origin.x, size.width);
  const firstY = floorDivide(requestedBounds.y - origin.y, size.height);
  const lastY = floorDivide(requestedBounds.y + requestedBounds.height - 1 - origin.y, size.height);
  const windows = [];
  for (let windowY = firstY; windowY <= lastY; windowY++) {
    for (let windowX = firstX; windowX <= lastX; windowX++) {
      windows.push(normalizeWorldgen45Bounds({
        x: origin.x + windowX * size.width,
        y: origin.y + windowY * size.height,
        width: size.width,
        height: size.height
      }, "$canonicalBounds"));
    }
  }
  return Object.freeze(windows);
}

export function createCanonicalWindow({
  worldSeed = 0,
  regionId = "",
  regionIdentityHash,
  regionDefinitionHash,
  pipelineId = "",
  pipelineIdentityHash,
  pipelineDefinitionHash,
  definitionHash = "",
  regionSeed,
  pipelineSeed,
  nodeSeed,
  nodeId = DEFAULT_CANONICAL_NODE_ID,
  coordinate,
  canonicalCoordinate,
  canonicalCoordinates,
  coordinates,
  requestedBounds,
  bounds,
  canonicalBounds,
  canonicalStrategy,
  halo = 0,
  scale,
  budget,
  maxMemoryBytes,
  maxOutputCells,
  protectedConnectors,
  protectedConnectorsHash,
  protectedConnectorHash,
  environmentalFieldSamplers,
  environmentalFieldHash,
  fieldDefinitionHash,
  environmentalFieldDefinitionHash,
  params,
  algorithmParams,
  generatorInputs,
  declarativeInputs,
  algorithmMode = "raw",
  mode,
  allowPartial = false
} = {}) {
  const request = normalizeWorldgen45Bounds(requestedBounds ?? bounds, "$requestedBounds");
  const canonical = normalizeWorldgen45Bounds(canonicalBounds ?? request, "$canonicalBounds");
  if (!allowPartial && !boundsContains(canonical, request)) throw new Error("requested boundsがcanonical boundsの範囲外です");
  const normalizedHalo = integer(halo, "$halo");
  if (normalizedHalo < 0 || normalizedHalo > MAX_BOUNDS_DIMENSION) throw new Error("haloが範囲外です");
  const normalizedMode = mode ?? algorithmMode;
  if (!EXECUTION_MODES.has(normalizedMode)) throw new Error(`algorithm modeが不正です: ${String(normalizedMode)}`);
  const normalizedWorldSeed = uint32(worldSeed);
  const normalizedRegionId = String(regionId ?? "");
  const normalizedPipelineId = String(pipelineId ?? "");
  const normalizedDefinitionHash = String(definitionHash ?? "");
  const normalizedRegionIdentityHash = identityString(
    regionIdentityHash ?? regionDefinitionHash,
    "$regionIdentityHash"
  );
  const normalizedPipelineIdentityHash = identityString(
    pipelineIdentityHash ?? pipelineDefinitionHash,
    "$pipelineIdentityHash"
  );
  const normalizedNodeId = String(nodeId ?? DEFAULT_CANONICAL_NODE_ID);
  const normalizedRegionSeed = uint32(regionSeed ?? combineSeed(normalizedWorldSeed, "region", normalizedRegionId));
  const normalizedPipelineSeed = uint32(pipelineSeed ?? combineSeed(normalizedRegionSeed, "pipeline", normalizedPipelineId));
  const normalizedScale = normalizeExecutionScale(scale);
  const normalizedBudget = mergeExecutionBudgets(budget);
  const normalizedLimits = normalizeExecutionLimits({ maxMemoryBytes, maxOutputCells });
  const normalizedProtectedConnectors = snapshotValue(protectedConnectors ?? [], "$protectedConnectors");
  const normalizedProtectedConnectorsHash = identityString(
    protectedConnectorsHash ?? protectedConnectorHash,
    "$protectedConnectorsHash"
  );
  const fieldSamplerSource = environmentalFieldSamplers ?? {};
  const fieldSamplerHasFunctions = containsFunction(fieldSamplerSource);
  const normalizedEnvironmentalFieldHash = identityString(environmentalFieldHash, "$environmentalFieldHash");
  const normalizedFieldDefinitionHash = identityString(
    fieldDefinitionHash ?? environmentalFieldDefinitionHash,
    "$fieldDefinitionHash"
  );
  if (fieldSamplerHasFunctions && !normalizedEnvironmentalFieldHash && !normalizedFieldDefinitionHash) {
    throw new Error("functionを含むenvironmentalFieldSamplersにはenvironmentalFieldHashまたはfieldDefinitionHashが必要です");
  }
  const normalizedEnvironmentalFieldSamplers = identitySnapshot(fieldSamplerSource, "$environmentalFieldSamplers", {
    allowHostFunctions: true
  });
  const runtimeEnvironmentalFieldSamplers = fieldSamplerHasFunctions
    ? cloneHostValue(fieldSamplerSource, "$environmentalFieldSamplers")
    : null;
  const normalizedParams = snapshotValue(params ?? algorithmParams ?? {}, "$params");
  const normalizedGeneratorInputs = snapshotValue(generatorInputs ?? declarativeInputs ?? {}, "$generatorInputs");
  const normalizedCoordinate = normalizeCoordinate(coordinate ?? canonicalCoordinate, { x: canonical.x, y: canonical.y });
  const normalizedCanonicalCoordinates = normalizeWorldgen45Bounds(
    canonicalCoordinates ?? coordinates ?? canonical,
    "$canonicalCoordinates"
  );
  const normalizedCanonicalStrategy = canonicalStrategy === undefined || canonicalStrategy === null
    ? null
    : String(canonicalStrategy);
  const generationBounds = expandBounds(canonical, normalizedHalo);
  const cropBounds = intersectBounds(request, canonical);
  if (!cropBounds) throw new Error("requested boundsとcanonical boundsが交差していません");
  const baseIdentity = {
    version: "worldgen45-canonical-window-v2",
    worldSeed: normalizedWorldSeed,
    regionId: normalizedRegionId,
    regionIdentityHash: normalizedRegionIdentityHash,
    regionSeed: normalizedRegionSeed,
    pipelineId: normalizedPipelineId,
    pipelineIdentityHash: normalizedPipelineIdentityHash,
    pipelineSeed: normalizedPipelineSeed,
    definitionHash: normalizedDefinitionHash,
    coordinate: normalizedCoordinate,
    canonicalCoordinates: normalizedCanonicalCoordinates,
    canonicalBounds: canonical,
    canonicalStrategy: normalizedCanonicalStrategy,
    halo: normalizedHalo,
    scale: normalizedScale,
    algorithmMode: normalizedMode,
    budget: normalizedBudget,
    maxMemoryBytes: normalizedLimits.maxMemoryBytes,
    maxOutputCells: normalizedLimits.maxOutputCells,
    protectedConnectorsHash: normalizedProtectedConnectorsHash,
    protectedConnectorIdentity: {
      hash: normalizedProtectedConnectorsHash,
      value: canonicalIdentityValue(normalizedProtectedConnectors, "$protectedConnectors")
    },
    environmentalFieldHash: normalizedEnvironmentalFieldHash,
    fieldDefinitionHash: normalizedFieldDefinitionHash,
    environmentalFieldIdentity: {
      hash: normalizedEnvironmentalFieldHash,
      definitionHash: normalizedFieldDefinitionHash,
      samplers: canonicalIdentityValue(normalizedEnvironmentalFieldSamplers, "$environmentalFieldSamplers")
    },
    params: canonicalIdentityValue(normalizedParams, "$params"),
    generatorInputs: canonicalIdentityValue(normalizedGeneratorInputs, "$generatorInputs")
  };
  // A node seed belongs to the logical generator node, not to an individual
  // canonical window.  Keeping canonicalBounds out of this derivation is what
  // lets global-coordinate algorithms produce the same field on every window.
  const normalizedNodeSeed = uint32(nodeSeed ?? combineSeed(normalizedPipelineSeed, "node", normalizedNodeId));
  const identity = {
    ...baseIdentity,
    nodeId: normalizedNodeId,
    nodeSeed: normalizedNodeSeed
  };
  const key = stableStringify(identity);
  const requestKey = stableStringify({ ...identity, requestedBounds: request });
  const seed = combineSeed(
    "worldgen45-canonical-window-v2",
    key
  );
  return Object.freeze({
    ...identity,
    key,
    requestKey,
    seed,
    requestedBounds: request,
    cropBounds,
    generationBounds,
    protectedConnectors: normalizedProtectedConnectors,
    environmentalFieldSamplers: normalizedEnvironmentalFieldSamplers,
    environmentalFieldSamplersRuntime: runtimeEnvironmentalFieldSamplers,
    params: normalizedParams,
    generatorInputs: normalizedGeneratorInputs
  });
}

export function createCanonicalWindows(options = {}) {
  requireCanonicalPolicy(options);
  const requestedBounds = normalizeWorldgen45Bounds(options.requestedBounds ?? options.bounds, "$requestedBounds");
  const canonicalOptions = NON_SPATIAL_TYPES.has(options.valueType) && options.canonicalBounds == null
    ? { ...options, canonicalBounds: requestedBounds }
    : options;
  const canonicalBounds = canonicalWindowBoundsFor(requestedBounds, canonicalOptions);
  return Object.freeze(canonicalBounds.map(windowBounds => createCanonicalWindow({
    ...canonicalOptions,
    requestedBounds,
    canonicalBounds: windowBounds,
    coordinate: options.coordinate ?? { x: windowBounds.x, y: windowBounds.y },
    allowPartial: true
  })));
}

export const createCanonicalWindowPlan = createCanonicalWindows;

export function createCanonicalWindowContext(window, { backend = "fixed", nodeId, ...options } = {}) {
  if (!window || typeof window !== "object" || !window.generationBounds) throw new Error("Canonical Windowが必要です");
  const effectiveNodeId = String(nodeId ?? window.nodeId ?? DEFAULT_CANONICAL_NODE_ID);
  if (window.nodeId !== undefined && effectiveNodeId !== String(window.nodeId)) {
    throw new Error("Canonical WindowのnodeIdはidentityと一致する必要があります");
  }
  return createExecutionContext({
    ...options,
    worldSeed: window.worldSeed,
    regionSeed: window.regionSeed ?? combineSeed(window.worldSeed, "region", window.regionId),
    pipelineSeed: window.pipelineSeed ?? combineSeed(window.regionSeed ?? combineSeed(window.worldSeed, "region", window.regionId), "pipeline", window.pipelineId),
    nodeSeed: window.nodeSeed ?? combineSeed(
      window.pipelineSeed ?? combineSeed(window.regionSeed ?? combineSeed(window.worldSeed, "region", window.regionId), "pipeline", window.pipelineId),
      "node",
      effectiveNodeId
    ),
    definitionHash: window.definitionHash,
    pipelineId: window.pipelineId,
    nodeId: effectiveNodeId,
    bounds: window.generationBounds,
    canonicalCoordinates: window.canonicalCoordinates ?? window.canonicalBounds,
    halo: window.halo,
    scale: window.scale,
    budget: window.budget,
    maxMemoryBytes: window.maxMemoryBytes,
    maxOutputCells: window.maxOutputCells,
    protectedConnectors: window.protectedConnectors,
    environmentalFieldSamplers: window.environmentalFieldSamplers,
    environmentalFieldHash: window.environmentalFieldHash,
    fieldDefinitionHash: window.fieldDefinitionHash,
    params: window.params,
    generatorInputs: window.generatorInputs,
    algorithmMode: window.algorithmMode,
    backend
  });
}

function typedValueBounds(value, path = "$value") {
  if (!isTypedValue(value)) throw new Error(`${path}はtyped valueが必要です`);
  const raw = value.type === "region-bounds" ? value.value : value.value?.bounds;
  if (!raw) throw new Error(`${path}にはcrop用boundsが必要です`);
  return normalizeWorldgen45Bounds(raw, `${path}.bounds`);
}

function gridPayload(value, path = "$value") {
  const bounds = typedValueBounds(value, path);
  if (value.type === "region-bounds") return null;
  const payload = value.value;
  if (!isPlainObject(payload)) throw new Error(`${path}.valueはgrid payload objectが必要です`);
  const width = payload.width === undefined ? bounds.width : integer(payload.width, `${path}.value.width`);
  const height = payload.height === undefined ? bounds.height : integer(payload.height, `${path}.value.height`);
  if (width !== bounds.width || height !== bounds.height) throw new Error(`${path}のwidth/heightがboundsと一致しません`);
  const data = payload.data;
  if (!data || typeof data.length !== "number" || data.length !== width * height || data instanceof DataView) {
    throw new Error(`${path}.value.dataがboundsと一致しません`);
  }
  return Object.freeze({ payload, bounds, width, height, data });
}

function gridCellMetadataKeys(grids, path) {
  const keys = new Set();
  for (const grid of grids) {
    for (const key of GRID_CELL_METADATA_KEYS) if (Object.prototype.hasOwnProperty.call(grid.payload, key)) keys.add(key);
    const declared = grid.payload[GRID_CELL_METADATA_DESCRIPTOR];
    if (declared !== undefined) {
      if (!Array.isArray(declared) || declared.some(key => typeof key !== "string" || key.length === 0)) {
        throw new Error(`${path}.value.${GRID_CELL_METADATA_DESCRIPTOR}は文字列配列が必要です`);
      }
      for (const key of declared) keys.add(key);
    }
  }
  for (const key of keys) {
    for (const [index, grid] of grids.entries()) {
      if (!Object.prototype.hasOwnProperty.call(grid.payload, key)) {
        throw new Error(`${path}[${index}].value.${key}がセルメタデータ全体にありません`);
      }
      const metadata = grid.payload[key];
      if ((!Array.isArray(metadata) && !ArrayBuffer.isView(metadata))
        || metadata instanceof DataView || metadata.length !== grid.width * grid.height) {
        throw new Error(`${path}[${index}].value.${key}がboundsと一致しません`);
      }
    }
  }
  return keys;
}

function gridMergeMetadata(sources, path, cellMetadataKeys = new Set()) {
  const grids = sources.map((source, index) => gridPayload(source, `${path}[${index}]`));
  const firstPayload = grids[0].payload;
  const algorithm = firstPayload.algorithm;
  const multiWindow = sources.length > 1 && GRID_METADATA_AGGREGATION_ALGORITHMS.has(algorithm);
  const nonAdditive = GRID_NON_ADDITIVE_ALGORITHMS.has(algorithm);
  const result = {};
  for (const [key, payloadValue] of Object.entries(firstPayload)) {
    if (GRID_METADATA_KEYS.has(key) || cellMetadataKeys.has(key)) continue;
    if (multiWindow && (GRID_SUM_METADATA_KEYS.has(key)
      || GRID_WINDOW_LOCAL_METADATA_KEYS.has(key)
      || GRID_MEMORY_METADATA_KEYS.has(key)
      || key === GRID_WINDOW_STATISTICS_KEY
      || (nonAdditive && GRID_NON_ADDITIVE_METADATA_KEYS.has(key)))) continue;
    result[key] = snapshotValue(payloadValue, `${path}.result.${key}`);
  }
  if (!multiWindow) return result;

  for (const key of GRID_SUM_METADATA_KEYS) {
    const values = grids.map(grid => grid.payload[key]);
    if (values.every(value => Number.isInteger(value) && value >= 0)) {
      result[key] = values.reduce((sum, value) => sum + value, 0);
    }
  }

  const memoryBreakdown = {};
  let hasMemoryBreakdown = false;
  for (const grid of grids) {
    const breakdown = grid.payload.memoryBreakdown;
    if (!isPlainObject(breakdown)) continue;
    for (const [key, value] of Object.entries(breakdown)) {
      if (!Number.isInteger(value) || value < 0) continue;
      hasMemoryBreakdown = true;
      memoryBreakdown[key] = Math.max(memoryBreakdown[key] || 0, value);
    }
  }
  if (hasMemoryBreakdown) {
    result.memoryBreakdown = snapshotValue(memoryBreakdown, `${path}.result.memoryBreakdown`);
    result.memoryEstimateBytes = Object.values(memoryBreakdown).reduce((sum, value) => sum + value, 0);
    result.memoryAggregation = "peak-per-window";
  }

  const hasWindowLocalMetadata = grids.some(grid => (
    Object.prototype.hasOwnProperty.call(grid.payload, "siteCount")
    || Object.prototype.hasOwnProperty.call(grid.payload, "occupiedSiteCount")
    || Object.prototype.hasOwnProperty.call(grid.payload, GRID_WINDOW_STATISTICS_KEY)
  ));
  if (hasWindowLocalMetadata || GRID_METADATA_AGGREGATION_ALGORITHMS.has(algorithm)) {
    const windowCount = grids.reduce((sum, grid) => {
      const declared = grid.payload[GRID_WINDOW_STATISTICS_KEY]?.windowCount;
      return sum + (Number.isInteger(declared) && declared > 0 ? declared : 1);
    }, 0);
    result[GRID_WINDOW_STATISTICS_KEY] = {
      scope: "window-local",
      windowCount,
      aggregation: nonAdditive ? "non-additive-statistics-omitted" : "sum",
      omitted: nonAdditive
        ? [...GRID_NON_ADDITIVE_METADATA_KEYS].sort()
        : hasWindowLocalMetadata ? ["occupiedSiteCount", "siteCount"] : []
    };
  }
  return result;
}

function structuredPayload(value, path = "$value") {
  if (!STRUCTURED_SET_TYPES.has(value.type)) return null;
  const payload = value.value;
  if (!isPlainObject(payload)) throw new Error(`${path}.valueはstructured set payload objectが必要です`);
  const bounds = normalizeWorldgen45Bounds(payload.bounds, `${path}.value.bounds`);
  const items = payload.items === undefined ? [] : payload.items;
  if (!Array.isArray(items) || items.length > MAX_OUTPUT_CELLS) throw new Error(`${path}.value.itemsが不正です`);
  if (payload.count !== undefined && (!Number.isInteger(payload.count) || payload.count !== items.length)) {
    throw new Error(`${path}.value.countがitemsと一致しません`);
  }
  const expectedCropPolicy = STRUCTURED_CROP_POLICIES[value.type];
  if (payload.cropPolicy !== undefined && payload.cropPolicy !== expectedCropPolicy) {
    throw new Error(`${path}.value.cropPolicyが${expectedCropPolicy}と一致しません`);
  }
  for (const [index, item] of items.entries()) {
    const geometry = structuredItemGeometry(value.type, item, index, `${path}.value.items[${index}]`);
    if (!structuredItemContained(value.type, geometry, bounds)) {
      throw new Error(`${path}.value.items[${index}]のgeometryがset boundsの範囲外です`);
    }
  }
  return Object.freeze({ payload, bounds, items, expectedCropPolicy });
}

function itemPoint(item, path) {
  const point = Array.isArray(item) ? item : item?.point || item;
  if (!point || !Number.isFinite(Number(point.x ?? point[0])) || !Number.isFinite(Number(point.y ?? point[1]))) {
    throw new Error(`${path}には有限の座標が必要です`);
  }
  return Object.freeze({ x: Number(point.x ?? point[0]), y: Number(point.y ?? point[1]) });
}

function structuredItemGeometry(type, item, index, path) {
  if (type === "room-set") {
    const bounds = normalizeWorldgen45Bounds(item?.bounds, `${path}.bounds`);
    return Object.freeze({ bounds });
  }
  if (type === "path-set") {
    const points = item?.points;
    if (!Array.isArray(points) || points.length < 1) throw new Error(`${path}.pointsが不正です`);
    return Object.freeze({ points: Object.freeze(points.map((point, pointIndex) => itemPoint(point, `${path}.points[${pointIndex}]`))) });
  }
  if (type === "segment-set") {
    const points = item?.points;
    if (!Array.isArray(points) || points.length < 2) throw new Error(`${path}.pointsが不正です`);
    return Object.freeze({ points: Object.freeze(points.map((point, pointIndex) => itemPoint(point, `${path}.points[${pointIndex}]`))) });
  }
  if (type === "feature-set") {
    const boundsValue = item?.bounds ?? item?.geometry?.bounds;
    if (boundsValue) return Object.freeze({ bounds: normalizeWorldgen45Bounds(boundsValue, `${path}.bounds`) });
    const pointsValue = item?.points ?? item?.geometry?.points;
    if (Array.isArray(pointsValue) && pointsValue.length > 0) {
      return Object.freeze({ points: Object.freeze(pointsValue.map((point, pointIndex) => itemPoint(point, `${path}.points[${pointIndex}]`))) });
    }
    return Object.freeze({ point: itemPoint(item?.point ?? item, `${path}[${index}]`) });
  }
  return Object.freeze({ point: itemPoint(item, `${path}[${index}]`) });
}

function pointInBounds(point, bounds) {
  return point.x >= bounds.x && point.y >= bounds.y
    && point.x < bounds.x + bounds.width && point.y < bounds.y + bounds.height;
}

function structuredItemContained(type, geometry, bounds) {
  if (type === "room-set") return boundsContains(bounds, geometry.bounds);
  if (type === "point-set") return pointInBounds(geometry.point, bounds);
  if (type === "feature-set" && geometry.bounds) return boundsContains(bounds, geometry.bounds);
  if (geometry.point) return pointInBounds(geometry.point, bounds);
  return geometry.points.every(point => pointInBounds(point, bounds));
}

function structuredItemKey(type, item, index, path) {
  const geometry = structuredItemGeometry(type, item, index, path);
  const geometryKey = stableStringify(canonicalIdentityValue(geometry, `${path}.geometry`));
  if (item && typeof item === "object" && !Array.isArray(item) && item.id !== undefined) {
    return { key: `id:${String(item.id)}`, geometryKey };
  }
  return { key: `value:${stableStringify(canonicalIdentityValue(item, path))}`, geometryKey };
}

function graphPoint(point, index, path) {
  if (!isPlainObject(point)) throw new Error(`${path}はpoint objectが必要です`);
  const x = Number(point.x), y = Number(point.y);
  if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error(`${path}には有限のx/yが必要です`);
  return { point, x, y, key: point.id === undefined ? `coord:${x}:${y}` : `id:${String(point.id)}` };
}

function graphPayload(value, path = "$graph") {
  if (!GRAPH_TYPES.has(value.type)) return null;
  const payload = value.value;
  if (!isPlainObject(payload)) throw new Error(`${path}.valueはgraph payload objectが必要です`);
  const bounds = normalizeWorldgen45Bounds(payload.bounds, `${path}.value.bounds`);
  const points = payload.points === undefined ? [] : payload.points;
  const edges = payload.edges === undefined ? [] : payload.edges;
  const triangles = payload.triangles === undefined ? [] : payload.triangles;
  if (!Array.isArray(points) || points.length > MAX_OUTPUT_CELLS) throw new Error(`${path}.value.pointsが不正です`);
  if (!Array.isArray(edges) || edges.length > MAX_OUTPUT_CELLS) throw new Error(`${path}.value.edgesが不正です`);
  if (!Array.isArray(triangles) || triangles.length > MAX_OUTPUT_CELLS) throw new Error(`${path}.value.trianglesが不正です`);
  const pointRecords = points.map((point, index) => graphPoint(point, index, `${path}.value.points[${index}]`));
  const pointKeys = new Set();
  for (const [index, record] of pointRecords.entries()) {
    if (pointKeys.has(record.key)) throw new Error(`${path}.value.points[${index}]のID/座標が重複しています`);
    pointKeys.add(record.key);
    if (!pointInBounds(record, bounds)) throw new Error(`${path}.value.points[${index}]がgraph boundsの範囲外です`);
  }
  for (const [index, edge] of edges.entries()) {
    if (!isPlainObject(edge)) throw new Error(`${path}.value.edges[${index}]はobjectが必要です`);
    if (!Number.isInteger(edge.from) || !Number.isInteger(edge.to)
      || edge.from < 0 || edge.to < 0 || edge.from >= points.length || edge.to >= points.length || edge.from === edge.to) {
      throw new Error(`${path}.value.edges[${index}]のfrom/toが不正です`);
    }
    if (edge.weight !== undefined && !Number.isFinite(Number(edge.weight))) throw new Error(`${path}.value.edges[${index}].weightが不正です`);
  }
  for (const [index, triangle] of triangles.entries()) {
    if (!Array.isArray(triangle) || triangle.length !== 3 || triangle.some(pointIndex => !Number.isInteger(pointIndex) || pointIndex < 0 || pointIndex >= points.length)) {
      throw new Error(`${path}.value.triangles[${index}]が不正です`);
    }
  }
  if (payload.pointCount !== undefined && payload.pointCount !== points.length) throw new Error(`${path}.value.pointCountがpointsと一致しません`);
  if (payload.edgeCount !== undefined && payload.edgeCount !== edges.length) throw new Error(`${path}.value.edgeCountがedgesと一致しません`);
  if (payload.triangleCount !== undefined && payload.triangleCount !== triangles.length) throw new Error(`${path}.value.triangleCountがtrianglesと一致しません`);
  if (payload.cropPolicy !== undefined && payload.cropPolicy !== GRAPH_CROP_POLICY) throw new Error(`${path}.value.cropPolicyが${GRAPH_CROP_POLICY}と一致しません`);
  return Object.freeze({ payload, bounds, points, edges, triangles, pointRecords });
}

function graphMetadata(payload, sourceBounds, partial, path, work = null) {
  const result = {};
  for (const [key, payloadValue] of Object.entries(payload)) {
    if (GRAPH_METADATA_KEYS.has(key)) continue;
    if (!partial || key === "algorithm" || key === "canonicalStrategy") {
      result[key] = snapshotValue(payloadValue, `${path}.${key}`, work);
    }
  }
  if (partial) {
    const originalMetadata = payload.sourceMetadata && isPlainObject(payload.sourceMetadata)
      ? payload.sourceMetadata
      : Object.fromEntries(Object.entries(payload).filter(([key]) => !GRAPH_METADATA_KEYS.has(key)));
    result.sourceBounds = snapshotValue(sourceBounds, `${path}.sourceBounds`, work);
    result.sourceMetadata = snapshotValue(originalMetadata, `${path}.sourceMetadata`, work);
  }
  if (partial) result.structuredSubset = true;
  return result;
}

function graphPointInBounds(record, bounds) {
  return record.x >= bounds.x && record.y >= bounds.y
    && record.x < bounds.x + bounds.width && record.y < bounds.y + bounds.height;
}

function graphEdgeEndpointKey(edge, points, path) {
  if (!Number.isInteger(edge.from) || !Number.isInteger(edge.to) || !points[edge.from] || !points[edge.to]) {
    throw new Error(`${path}のfrom/toが不正です`);
  }
  const left = points[edge.from].key, right = points[edge.to].key;
  return Object.freeze([left, right].sort());
}

function cropGraphValue(value, target, path, work = null) {
  const source = graphPayload(value, `${path}.source`);
  const included = new Map();
  const points = [];
  for (const [index, record] of source.pointRecords.entries()) {
    if (!graphPointInBounds(record, target)) continue;
    included.set(index, points.length);
    points.push(record.point);
  }
  const edges = source.edges
    .filter(edge => included.has(edge.from) && included.has(edge.to))
    .map(edge => ({ ...edge, from: included.get(edge.from), to: included.get(edge.to) }));
  const triangles = source.triangles
    .filter(triangle => triangle.every(index => included.has(index)))
    .map(triangle => triangle.map(index => included.get(index)));
  const partial = !sameBounds(source.bounds, target) || source.payload.structuredSubset === true;
  const payload = graphMetadata(source.payload, source.payload.sourceBounds ?? source.bounds, partial, `${path}.result`, work);
  payload.bounds = target;
  payload.points = points;
  payload.edges = edges;
  payload.triangles = triangles;
  payload.pointCount = points.length;
  payload.edgeCount = edges.length;
  payload.triangleCount = triangles.length;
  payload.cropPolicy = GRAPH_CROP_POLICY;
  visitWork(work, points);
  visitWork(work, edges);
  visitWork(work, triangles);
  return createTypedValue("graph", payload, { path: `${path}.result`, work });
}

function mergeGraphValues(sources, target, path) {
  const graphs = sources.map((value, index) => graphPayload(value, `${path}[${index}]`));
  const pointsByKey = new Map();
  const edgesByKey = new Map();
  const trianglesByKey = new Map();
  const metadataSource = graphs[0];
  const sourceBounds = metadataSource.payload.sourceBounds ?? metadataSource.bounds;
  for (const [sourceIndex, graph] of graphs.entries()) {
    if (!boundsContains(target, graph.bounds)) throw new Error(`${path}[${sourceIndex}].boundsがmerge targetの範囲外です`);
    for (const [pointIndex, record] of graph.pointRecords.entries()) {
      const existing = pointsByKey.get(record.key);
      const geometryKey = stableStringify({ x: record.x, y: record.y });
      if (existing && existing.geometryKey !== geometryKey) throw new Error(`${path}のgraph point IDが異なるgeometryで重複しています`);
      if (!existing) pointsByKey.set(record.key, { key: record.key, point: record.point, x: record.x, y: record.y, geometryKey });
      if (!graphPointInBounds(record, target)) throw new Error(`${path}[${sourceIndex}].points[${pointIndex}]がmerge targetの範囲外です`);
    }
    for (const [edgeIndex, edge] of graph.edges.entries()) {
      const endpointKeys = graphEdgeEndpointKey(edge, graph.pointRecords, `${path}[${sourceIndex}].edges[${edgeIndex}]`);
      const endpointKey = stableStringify(endpointKeys);
      const key = edge.id === undefined ? `endpoints:${endpointKey}` : `id:${String(edge.id)}`;
      const normalizedEdge = { ...edge, endpointKeys };
      const geometryKey = stableStringify({
        endpointKey,
        weight: edge.weight === undefined ? null : Number(edge.weight)
      });
      const existing = edgesByKey.get(key);
      if (existing && existing.geometryKey !== geometryKey) throw new Error(`${path}のgraph edge IDが異なるgeometryで重複しています`);
      if (!existing) edgesByKey.set(key, { key, edge: normalizedEdge, geometryKey });
    }
    for (const triangle of graph.triangles) {
      const triangleKey = stableStringify(triangle.map(index => graph.pointRecords[index].key).sort());
      if (!trianglesByKey.has(triangleKey)) trianglesByKey.set(triangleKey, triangle.map(index => graph.pointRecords[index].key));
    }
  }
  const points = [...pointsByKey.values()]
    .sort((left, right) => left.x - right.x || left.y - right.y || left.key.localeCompare(right.key))
    .map(entry => entry.point);
  const pointIndexByKey = new Map(points.map((point, index) => [point.id === undefined ? `coord:${Number(point.x)}:${Number(point.y)}` : `id:${String(point.id)}`, index]));
  const edges = [...edgesByKey.values()]
    .map(entry => {
      const [leftKey, rightKey] = entry.edge.endpointKeys;
      const from = pointIndexByKey.get(leftKey), to = pointIndexByKey.get(rightKey);
      if (from === undefined || to === undefined) throw new Error(`${path}のgraph edge endpointがmerge後に見つかりません`);
      const { endpointKeys, ...edge } = entry.edge;
      return { ...edge, from: Math.min(from, to), to: Math.max(from, to) };
    })
    .sort((left, right) => left.from - right.from || left.to - right.to || String(left.id || "").localeCompare(String(right.id || "")));
  const triangles = [...trianglesByKey.values()]
    .map(keys => keys.map(key => pointIndexByKey.get(key)).sort((left, right) => left - right))
    .sort((left, right) => JSON.stringify(left).localeCompare(JSON.stringify(right)));
  const partial = !sameBounds(sourceBounds, target)
    || sources.length !== 1
    || sources.some(source => source.value?.structuredSubset === true);
  const payload = graphMetadata(metadataSource.payload, sourceBounds, partial, `${path}.result`);
  payload.bounds = target;
  payload.points = points;
  payload.edges = edges;
  payload.triangles = triangles;
  payload.pointCount = points.length;
  payload.edgeCount = edges.length;
  payload.triangleCount = triangles.length;
  payload.cropPolicy = GRAPH_CROP_POLICY;
  return createTypedValue("graph", payload, { path: `${path}.result` });
}

function structuredMetadata(payload, sourceBounds, partial, path, work = null) {
  const result = {};
  for (const [key, payloadValue] of Object.entries(payload)) {
    if (STRUCTURED_METADATA_KEYS.has(key)) continue;
    if (!partial || key === "algorithm" || key === "canonicalStrategy") {
      result[key] = snapshotValue(payloadValue, `${path}.${key}`, work);
    }
  }
  if (partial) {
    const originalMetadata = payload.sourceMetadata && isPlainObject(payload.sourceMetadata)
      ? payload.sourceMetadata
      : Object.fromEntries(Object.entries(payload).filter(([key]) => !STRUCTURED_METADATA_KEYS.has(key)));
    result.sourceBounds = snapshotValue(sourceBounds, `${path}.sourceBounds`, work);
    result.sourceMetadata = snapshotValue(originalMetadata, `${path}.sourceMetadata`, work);
  }
  if (partial) result.structuredSubset = true;
  return result;
}

function cropStructuredValue(value, target, path, work = null) {
  const source = structuredPayload(value, `${path}.source`);
  const items = source.items.filter((item, index) => structuredItemContained(
    value.type,
    structuredItemGeometry(value.type, item, index, `${path}.source.items[${index}]`),
    target
  ));
  const partial = !sameBounds(source.bounds, target) || source.payload.structuredSubset === true;
  const payload = structuredMetadata(source.payload, source.payload.sourceBounds ?? source.bounds, partial, `${path}.result`, work);
  payload.bounds = target;
  payload.items = items;
  payload.count = items.length;
  payload.cropPolicy = source.expectedCropPolicy;
  visitWork(work, items);
  return createTypedValue(value.type, payload, { path: `${path}.result`, work });
}

function mergeStructuredValues(sources, target, type, path) {
  const itemsByKey = new Map();
  const metadataSource = structuredPayload(sources[0], `${path}[0]`);
  const sourceBounds = metadataSource.payload.sourceBounds ?? metadataSource.bounds;
  for (const [sourceIndex, sourceValue] of sources.entries()) {
    const source = structuredPayload(sourceValue, `${path}[${sourceIndex}]`);
    if (!boundsContains(target, source.bounds)) throw new Error(`${path}[${sourceIndex}]のboundsがmerge targetの範囲外です`);
    for (const [itemIndex, item] of source.items.entries()) {
      const itemPath = `${path}[${sourceIndex}].items[${itemIndex}]`;
      const { key, geometryKey } = structuredItemKey(type, item, itemIndex, itemPath);
      const serialized = stableStringify(canonicalIdentityValue(item, itemPath));
      const previous = itemsByKey.get(key);
      if (previous && previous.geometryKey !== geometryKey) throw new Error(`${path}のstructured item IDが異なるgeometryで重複しています`);
      if (!previous) itemsByKey.set(key, { item, serialized, geometryKey });
    }
  }
  const items = [...itemsByKey.values()]
    .sort((left, right) => left.serialized.localeCompare(right.serialized))
    .map(entry => entry.item);
  const partial = !sameBounds(sourceBounds, target)
    || sources.length !== 1
    || sources.some(source => source.value?.structuredSubset === true);
  const payload = structuredMetadata(metadataSource.payload, sourceBounds, partial, `${path}.result`);
  payload.bounds = target;
  payload.items = items;
  payload.count = items.length;
  payload.cropPolicy = metadataSource.expectedCropPolicy;
  return createTypedValue(type, payload, { path: `${path}.result` });
}

function dataArray(length, source, path) {
  if (ArrayBuffer.isView(source)) return new source.constructor(length);
  if (Array.isArray(source)) return new Array(length);
  throw new Error(`${path}はArrayまたはTypedArrayが必要です`);
}

function typedValueMemoryBytes(value, path = "$value") {
  if (value.type === "region-bounds") return 0;
  if (NON_SPATIAL_TYPES.has(value.type)) {
    return stableStringify(canonicalIdentityValue(value.value, `${path}.value`)).length * 2;
  }
  if (GRAPH_TYPES.has(value.type)) {
    const graph = graphPayload(value, path);
    return stableStringify(canonicalIdentityValue(graph.payload, `${path}.value`)).length * 2;
  }
  if (STRUCTURED_SET_TYPES.has(value.type)) {
    const structured = structuredPayload(value, path);
    return stableStringify(canonicalIdentityValue(structured.payload, `${path}.value`)).length * 2;
  }
  const grid = gridPayload(value, path);
  const dataBytes = ArrayBuffer.isView(grid.data) ? grid.data.byteLength : grid.data.length * 8;
  const metadata = {};
  for (const [key, payloadValue] of Object.entries(grid.payload)) {
    if (![
      "bounds", "width", "height", "data"
    ].includes(key)) metadata[key] = payloadValue;
  }
  const metadataBytes = stableStringify(canonicalIdentityValue(metadata, `${path}.metadata`)).length * 2;
  return dataBytes + metadataBytes;
}

export function cropTypedValue(value, targetValue, { path = "$crop", work = null } = {}) {
  // Canonical values are read-only inputs at this boundary.  Validate and
  // inspect the existing value directly, then let createTypedValue own only
  // the requested result.  Cloning the complete source here makes a tiny
  // crop (especially 1x1) proportional to the canonical window rather than
  // to the requested bounds.
  if (!isTypedValue(value)) throw new Error(`${path}.sourceはtyped valueが必要です`);
  const source = value;
  const target = normalizeWorldgen45Bounds(targetValue, `${path}.bounds`);
  const sourceBounds = typedValueBounds(source, `${path}.source`);
  if (!boundsContains(sourceBounds, target)) throw new Error(`${path} boundsが入力値の範囲外です`);
  if (source.type === "region-bounds") return createTypedValue("region-bounds", target, { path: `${path}.result`, work });
  if (NON_SPATIAL_TYPES.has(source.type)) {
    return createTypedValue(source.type, { ...source.value, bounds: target }, { path: `${path}.result`, work });
  }
  if (GRAPH_TYPES.has(source.type)) return cropGraphValue(source, target, path, work);
  if (STRUCTURED_SET_TYPES.has(source.type)) return cropStructuredValue(source, target, path, work);
  const sourceGrid = gridPayload(source, `${path}.source`);
  const cellMetadataKeys = gridCellMetadataKeys([sourceGrid], `${path}.source`);
  const data = dataArray(target.width * target.height, sourceGrid.data, `${path}.source.data`);
  for (let y = 0; y < target.height; y++) {
    for (let x = 0; x < target.width; x++) {
      const sourceIndex = (target.y + y - sourceBounds.y) * sourceGrid.width + (target.x + x - sourceBounds.x);
      data[y * target.width + x] = sourceGrid.data[sourceIndex];
    }
  }
  visitWork(work, data);
  const payload = {};
  for (const [key, payloadValue] of Object.entries(sourceGrid.payload)) {
    if (["bounds", "width", "height", "data"].includes(key)) continue;
    if (cellMetadataKeys.has(key)) {
      if ((!Array.isArray(payloadValue) && !ArrayBuffer.isView(payloadValue))
        || payloadValue instanceof DataView || payloadValue.length !== sourceGrid.width * sourceGrid.height) {
        throw new Error(`${path}.source.value.${key}がboundsと一致しません`);
      }
      const metadata = dataArray(target.width * target.height, payloadValue, `${path}.source.${key}`);
      for (let y = 0; y < target.height; y++) {
        for (let x = 0; x < target.width; x++) {
          const sourceIndex = (target.y + y - sourceBounds.y) * sourceGrid.width + (target.x + x - sourceBounds.x);
          metadata[y * target.width + x] = payloadValue[sourceIndex];
        }
      }
      payload[key] = metadata;
      visitWork(work, metadata);
      continue;
    }
    payload[key] = snapshotValue(payloadValue, `${path}.result.${key}`, work);
  }
  payload.bounds = target;
  payload.width = target.width;
  payload.height = target.height;
  payload.data = data;
  return createTypedValue(source.type, payload, { path: `${path}.result`, work });
}

function placeGridValue(targetData, covered, targetBounds, sourceValue, path, cellMetadataTargets = new Map()) {
  const sourceGrid = gridPayload(sourceValue, path);
  if (sourceValue.type !== "region-bounds") {
    if (sourceGrid.bounds.x < targetBounds.x || sourceGrid.bounds.y < targetBounds.y
      || sourceGrid.bounds.x + sourceGrid.bounds.width > targetBounds.x + targetBounds.width
      || sourceGrid.bounds.y + sourceGrid.bounds.height > targetBounds.y + targetBounds.height) {
      throw new Error(`${path}のboundsがmerge targetの範囲外です`);
    }
    for (let y = 0; y < sourceGrid.height; y++) {
      for (let x = 0; x < sourceGrid.width; x++) {
        const targetIndex = (sourceGrid.bounds.y + y - targetBounds.y) * targetBounds.width + sourceGrid.bounds.x + x - targetBounds.x;
        if (covered[targetIndex]) throw new Error(`${path}のmerge範囲が重複しています`);
        covered[targetIndex] = 1;
        targetData[targetIndex] = sourceGrid.data[y * sourceGrid.width + x];
        for (const [key, targetMetadata] of cellMetadataTargets.entries()) {
          targetMetadata[targetIndex] = sourceGrid.payload[key][y * sourceGrid.width + x];
        }
      }
    }
  }
}

export function mergeCroppedTypedValues(values, targetValue, { path = "$merge" } = {}) {
  if (!Array.isArray(values) || values.length < 1) throw new Error(`${path}には1件以上のtyped valueが必要です`);
  const target = normalizeWorldgen45Bounds(targetValue, `${path}.bounds`);
  const sources = values.map((value, index) => cloneTypedValue(value, { path: `${path}[${index}]` }));
  const type = sources[0].type;
  if (sources.some(value => value.type !== type)) throw new Error(`${path}のtyped value型が一致しません`);
  if (type === "region-bounds") {
    if (sources.length !== 1 || !sameBounds(typedValueBounds(sources[0]), target)) throw new Error(`${path}のregion-boundsは単一の完全一致だけを許可します`);
    return createTypedValue(type, target, { path: `${path}.result` });
  }
  if (NON_SPATIAL_TYPES.has(type)) {
    if (sources.length !== 1) throw new Error(`${path}の非空間typed valueは単一windowだけを許可します`);
    return cropTypedValue(sources[0], target, { path: `${path}.result` });
  }
  if (GRAPH_TYPES.has(type)) return mergeGraphValues(sources, target, path);
  if (STRUCTURED_SET_TYPES.has(type)) return mergeStructuredValues(sources, target, type, path);
  const firstGrid = gridPayload(sources[0], `${path}[0]`);
  const grids = sources.map((source, index) => gridPayload(source, `${path}[${index}]`));
  const cellMetadataKeys = gridCellMetadataKeys(grids, path);
  const data = dataArray(target.width * target.height, firstGrid.data, `${path}.result.data`);
  const cellMetadataTargets = new Map();
  for (const key of cellMetadataKeys) cellMetadataTargets.set(
    key,
    dataArray(target.width * target.height, firstGrid.payload[key], `${path}.result.${key}`)
  );
  const covered = new Uint8Array(target.width * target.height);
  for (const [index, source] of sources.entries()) placeGridValue(
    data,
    covered,
    target,
    source,
    `${path}[${index}]`,
    cellMetadataTargets
  );
  if (covered.some(value => value === 0)) throw new Error(`${path}のmerge結果に未充填セルがあります`);
  const payload = gridMergeMetadata(sources, path, cellMetadataKeys);
  payload.bounds = target;
  payload.width = target.width;
  payload.height = target.height;
  payload.data = data;
  for (const [key, targetMetadata] of cellMetadataTargets.entries()) payload[key] = targetMetadata;
  return createTypedValue(type, payload, { path: `${path}.result` });
}

export function valueAtTypedGrid(value, xValue, yValue, { path = "$value" } = {}) {
  const source = cloneTypedValue(value, { path });
  const x = integer(xValue, `${path}.x`), y = integer(yValue, `${path}.y`);
  const grid = gridPayload(source, path);
  if (x < grid.bounds.x || y < grid.bounds.y || x >= grid.bounds.x + grid.width || y >= grid.bounds.y + grid.height) return undefined;
  return grid.data[(y - grid.bounds.y) * grid.width + (x - grid.bounds.x)];
}

export function createCanonicalWindowCache(limit = 64) {
  if (limit === Infinity) {
    return new CanonicalWindowCache(Infinity);
  }
  const normalized = integer(limit, "$cacheLimit");
  if (normalized < 1) throw new Error("cacheLimitは1以上の整数が必要です");
  return new CanonicalWindowCache(normalized);
}

export class CanonicalWindowCache {
  constructor(limit = 64) {
    if (limit !== Infinity && (!Number.isInteger(limit) || limit < 1)) throw new Error("cacheLimitは1以上またはInfinityが必要です");
    this.limit = limit;
    this.values = new Map();
    this.hits = 0;
    this.misses = 0;
    this.evictions = 0;
  }

  get(key) {
    const value = this.values.get(String(key));
    if (!value) {
      this.misses += 1;
      return null;
    }
    this.values.delete(String(key));
    this.values.set(String(key), value);
    this.hits += 1;
    return cloneTypedValue(value, { path: "$cache.value" });
  }

  set(key, value) {
    const normalizedKey = String(key);
    const copy = cloneTypedValue(value, { path: "$cache.value" });
    if (this.values.has(normalizedKey)) this.values.delete(normalizedKey);
    this.values.set(normalizedKey, copy);
    while (this.limit !== Infinity && this.values.size > this.limit) {
      this.values.delete(this.values.keys().next().value);
      this.evictions += 1;
    }
    return cloneTypedValue(copy, { path: "$cache.value" });
  }

  clear() {
    this.values.clear();
  }

  snapshot() {
    return Object.freeze({
      limit: this.limit,
      size: this.values.size,
      hits: this.hits,
      misses: this.misses,
      evictions: this.evictions,
      keys: Object.freeze([...this.values.keys()])
    });
  }
}

export function generateCanonicalWindowValue(window, {
  generate,
  valueType,
  backend = "fixed",
  nodeId,
  ...contextOptions
} = {}) {
  if (typeof generate !== "function") throw new Error("Canonical Windowには同期generate関数が必要です");
  const context = createCanonicalWindowContext(window, { ...contextOptions, backend, nodeId });
  const generationCells = window.generationBounds.width * window.generationBounds.height;
  if (generationCells > context.maxOutputCells) {
    throw new Error("Canonical Windowの生成セル数がmaxOutputCellsを超えています");
  }
  if (generationCells > context.maxMemoryBytes) {
    throw new Error("Canonical Windowの生成セル数がmaxMemoryBytesを超えています");
  }
  const canonicalContext = createBackendNeutralExecutionContextView(context);
  const invocation = Object.freeze({
    ...canonicalContext,
    environmentalFieldSamplers: window.environmentalFieldSamplersRuntime ?? canonicalContext.environmentalFieldSamplers,
    params: window.params,
    generatorInputs: window.generatorInputs,
    canonicalWindow: window,
    requestedBounds: window.requestedBounds,
    cropBounds: window.cropBounds,
    canonicalBounds: window.canonicalBounds,
    generationBounds: window.generationBounds
  });
  const raw = generate(invocation);
  if (!isTypedValue(raw) || (raw && typeof raw.then === "function")) throw new Error("Canonical Window generatorは同期typed valueを返す必要があります");
  const value = cloneTypedValue(raw, { path: "$canonicalWindow.output" });
  if (valueType !== undefined && value.type !== valueType) throw new Error(`Canonical Window output typeが一致しません: expected ${valueType}, received ${value.type}`);
  const outputBounds = typedValueBounds(value, "$canonicalWindow.output");
  if (!sameBounds(outputBounds, window.generationBounds)) throw new Error("Canonical Window generatorのboundsがgeneration boundsと一致しません");
  const outputBytes = typedValueMemoryBytes(value, "$canonicalWindow.output");
  if (outputBytes > context.maxMemoryBytes) {
    throw new Error(`Canonical Windowの出力メモリがmaxMemoryBytesを超えています: ${outputBytes} > ${context.maxMemoryBytes}`);
  }
  return Object.freeze({ value, context: invocation });
}

export function materializeCanonicalRequest({
  requestedBounds,
  bounds,
  cache = null,
  backend = "fixed",
  generate,
  valueType,
  cropValue = null,
  ...options
} = {}) {
  const request = normalizeWorldgen45Bounds(requestedBounds ?? bounds, "$requestedBounds");
  requireCanonicalPolicy(options);
  const windows = createCanonicalWindows({ ...options, valueType, requestedBounds: request });
  const records = [];
  for (const window of windows) {
    let generated = cache?.get(window.key);
    let cacheHit = Boolean(generated);
    let context = null;
    if (!generated) {
      const result = generateCanonicalWindowValue(window, { ...options, generate, valueType, backend });
      generated = result.value;
      context = result.context;
      cache?.set(window.key, generated);
    }
    const cropped = typeof cropValue === "function"
      ? cropValue(generated, window.cropBounds, { path: "$canonicalWindow.crop" })
      : cropTypedValue(generated, window.cropBounds, { path: "$canonicalWindow.crop" });
    records.push(Object.freeze({ window, value: cropped, cacheHit, context }));
  }
  const value = mergeCroppedTypedValues(records.map(record => record.value), request, { path: "$canonicalWindow.merge" });
  return Object.freeze({
    value,
    windows,
    records: Object.freeze(records),
    generatedWindowCount: records.filter(record => !record.cacheHit).length,
    cacheHitCount: records.filter(record => record.cacheHit).length
  });
}

export const materializeCanonicalWindow = materializeCanonicalRequest;
export const generateCanonicalWindow = generateCanonicalWindowValue;
