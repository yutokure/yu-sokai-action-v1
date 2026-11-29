import { MOD3_LIMITS, WORLDGEN45_VALUE_TYPES } from "../mods3/constants.js";

const VALUE_TYPE_SET = new Set(WORLDGEN45_VALUE_TYPES);
const PORT_NAME = /^[a-z0-9][a-z0-9_-]{0,63}$/;
const MAX_EXECUTION_CELLS = MOD3_LIMITS.worldgen45.maxOutputCells;
const MAX_SNAPSHOT_ITEMS = MAX_EXECUTION_CELLS;
const MAX_SNAPSHOT_ARRAY_ITEMS = 65_536;
const MAX_SNAPSHOT_STRING_LENGTH = 32_768;
const MAX_SNAPSHOT_VALUES = 1_000_000;
const BIGINT_TYPED_ARRAY_NAMES = new Set(["BigInt64Array", "BigUint64Array"]);
const DANGEROUS_KEYS = new Set(["__proto__", "prototype", "constructor"]);
const SEARCH_ALGORITHM_KIND_SET = new Set([
  "hill-climbing", "simulated-annealing", "tabu-search", "genetic-algorithm", "differential-evolution", "cma-es",
  "monte-carlo-tree-search", "novelty-search", "map-elites", "constrained-map-elites", "cma-me", "evolutionary-wfc", "behavior-tree-pcg"
]);

const VALUE_TYPE_FAMILIES = Object.freeze({
  "region-bounds": "geometry",
  "scalar-field": "field",
  "binary-mask": "field",
  "categorical-field": "field",
  "point-set": "geometry",
  "segment-set": "geometry",
  "path-set": "geometry",
  graph: "graph",
  "region-set": "geometry",
  "room-set": "geometry",
  "tile-domain": "tile",
  "tile-map": "tile",
  "feature-set": "feature",
  "symbol-sequence": "grammar",
  "constraint-domain": "constraint"
});

function isPlainObject(value) {
  if (!value || typeof value !== "object") return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function recordCloneWork(work, value) {
  if (typeof work === "function") work(value);
  else if (work && typeof work.visit === "function") work.visit(value);
}

function cloneSnapshot(value, path = "$value", seen = new WeakMap(), state = { values: 0 }, depth = 0, work = null) {
  recordCloneWork(work, value);
  state.values += 1;
  if (state.values > MAX_SNAPSHOT_VALUES) throw new Error(`${path}の宣言データが大きすぎます`);
  if (depth > MOD3_LIMITS.graphDepth) throw new Error(`${path}の入れ子が深すぎます`);
  if (value === null || typeof value === "boolean") return value;
  if (typeof value === "string") {
    if (value.length > MAX_SNAPSHOT_STRING_LENGTH) throw new Error(`${path}の文字列が長すぎます`);
    return value;
  }
  if (value === undefined) throw new Error(`${path}にはundefinedを格納できません`);
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new Error(`${path}には有限の数値が必要です`);
    return value;
  }
  if (typeof value === "function" || typeof value === "symbol" || typeof value === "bigint") {
    throw new Error(`${path}には実行可能な値を格納できません`);
  }
  if (ArrayBuffer.isView(value)) {
    if (value instanceof DataView) throw new Error(`${path}にはDataViewを使用できません`);
    if (BIGINT_TYPED_ARRAY_NAMES.has(value.constructor?.name)) throw new Error(`${path}にはBigInt TypedArrayを使用できません`);
    if (value.length > MAX_SNAPSHOT_ITEMS) throw new Error(`${path}の要素数が上限を超えています: ${MAX_SNAPSHOT_ITEMS}`);
    for (let index = 0; index < value.length; index++) {
      if (typeof value[index] === "number" && !Number.isFinite(value[index])) {
        throw new Error(`${path}[${index}]には有限の数値が必要です`);
      }
    }
    // TypedArray itself cannot be made readonly in JavaScript.  slice() gives
    // every boundary an owned buffer; callers must treat that buffer as
    // immutable by contract and it is never reused as an internal value.
    return value.slice();
  }
  if (value instanceof ArrayBuffer || value instanceof Date || value instanceof Map || value instanceof Set) {
    throw new Error(`${path}には安全なJSON値またはTypedArrayだけを使用できます`);
  }
  if (seen.has(value)) throw new Error(`${path}に循環参照があります`);
  if (Array.isArray(value)) {
    if (value.length > MAX_SNAPSHOT_ARRAY_ITEMS) throw new Error(`${path}の配列が大きすぎます: ${MAX_SNAPSHOT_ARRAY_ITEMS}`);
    const result = [];
    seen.set(value, result);
    for (let index = 0; index < value.length; index++) result.push(cloneSnapshot(value[index], `${path}[${index}]`, seen, state, depth + 1, work));
    seen.delete(value);
    return Object.freeze(result);
  }
  if (!isPlainObject(value)) throw new Error(`${path}にはplain objectだけを使用できます`);
  const result = {};
  seen.set(value, result);
  for (const key of Object.keys(value).sort()) {
    if (DANGEROUS_KEYS.has(key)) throw new Error(`${path}.${key}には危険なオブジェクトキーを使用できません`);
    result[key] = cloneSnapshot(value[key], `${path}.${key}`, seen, state, depth + 1, work);
  }
  seen.delete(value);
  return Object.freeze(result);
}

function assertValueType(type, path = "$type") {
  if (typeof type !== "string" || !VALUE_TYPE_SET.has(type)) throw new Error(`${path}の型が未登録です: ${String(type)}`);
  return type;
}

function assertPortName(name, path = "$port") {
  if (typeof name !== "string" || !PORT_NAME.test(name)) throw new Error(`${path}は安全なport名が必要です`);
  return name;
}

function normalizeMaxItems(value, path) {
  if (value === undefined) return undefined;
  if (!Number.isInteger(value) || value < 1 || value > MAX_EXECUTION_CELLS) throw new Error(`${path}は1〜${MAX_EXECUTION_CELLS}の整数が必要です`);
  return value;
}

function normalizedSlug(value, path) {
  if (typeof value !== "string" || !PORT_NAME.test(value)) throw new Error(`${path}は安全なIDが必要です`);
  return value;
}

function positiveInteger(value, path, maximum = MOD3_LIMITS.worldgen45.budgetValue) {
  if (!Number.isInteger(value) || value < 1 || value > maximum) throw new Error(`${path}は1〜${maximum}の整数が必要です`);
  return value;
}

function finiteRange(value, path) {
  if (!isPlainObject(value)) throw new Error(`${path}はrange objectが必要です`);
  const min = Number(value.min), max = Number(value.max);
  if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) throw new Error(`${path}のmin/maxが不正です`);
  return Object.freeze({ min, max });
}

function allowedKeys(value, keys, path) {
  for (const key of Object.keys(value)) if (!keys.includes(key)) throw new Error(`${path}.${key}は未対応フィールドです`);
}

function normalizeDescriptorDimensions(value, path) {
  if (!Array.isArray(value) || value.length < 1 || value.length > 32) throw new Error(`${path}は1〜32件のdimensionが必要です`);
  const ids = new Set();
  return Object.freeze(value.map((dimension, index) => {
    const dimensionPath = `${path}[${index}]`;
    if (!isPlainObject(dimension)) throw new Error(`${dimensionPath}はobjectが必要です`);
    allowedKeys(dimension, ["id", "min", "max", "bins"], dimensionPath);
    const id = normalizedSlug(dimension.id, `${dimensionPath}.id`);
    if (ids.has(id)) throw new Error(`dimension IDが重複しています: ${id}`);
    ids.add(id);
    const range = finiteRange({ min: dimension.min, max: dimension.max }, `${dimensionPath}.range`);
    return Object.freeze({ id, min: range.min, max: range.max, bins: positiveInteger(dimension.bins, `${dimensionPath}.bins`, 4096) });
  }));
}

export const SEARCH_ALGORITHM_KINDS = Object.freeze([...SEARCH_ALGORITHM_KIND_SET].sort());

export const CANONICAL_VALUE_TYPES = WORLDGEN45_VALUE_TYPES;
export const VALUE_TYPES = WORLDGEN45_VALUE_TYPES;
export const WORLDGEN45_VALUE_TYPE_DEFINITIONS = Object.freeze(Object.fromEntries(
  WORLDGEN45_VALUE_TYPES.map(type => [type, Object.freeze({ type, family: VALUE_TYPE_FAMILIES[type] })])
));

export function isCanonicalValueType(type) {
  return typeof type === "string" && VALUE_TYPE_SET.has(type);
}

export function normalizePortDefinition(port, { requiredDefault = false, path = "$port" } = {}) {
  if (typeof port === "string") {
    return Object.freeze({ type: assertValueType(port, path), required: Boolean(requiredDefault) });
  }
  if (!isPlainObject(port)) throw new Error(`${path}は型名またはport定義が必要です`);
  const keys = Object.keys(port);
  for (const key of keys) if (!["type", "required", "maxItems"].includes(key)) throw new Error(`${path}.${key}は未対応のportフィールドです`);
  if (port.required !== undefined && typeof port.required !== "boolean") throw new Error(`${path}.requiredはbooleanが必要です`);
  return Object.freeze({
    type: assertValueType(port.type, `${path}.type`),
    required: port.required === undefined ? Boolean(requiredDefault) : Boolean(port.required),
    ...(normalizeMaxItems(port.maxItems, `${path}.maxItems`) === undefined ? {} : { maxItems: port.maxItems })
  });
}

export function normalizePortMap(ports, { requiredDefault = false, required = false, maximum = MOD3_LIMITS.worldgen45.ports, path = "$ports" } = {}) {
  if (!isPlainObject(ports)) throw new Error(`${path}はport mapが必要です`);
  const names = Object.keys(ports);
  if (names.length > maximum) throw new Error(`${path}は${maximum}件以下です`);
  if (required && names.length === 0) throw new Error(`${path}には1件以上のportが必要です`);
  const normalized = {};
  for (const name of names.sort()) {
    assertPortName(name, `${path}.${name}`);
    normalized[name] = normalizePortDefinition(ports[name], { requiredDefault, path: `${path}.${name}` });
  }
  return Object.freeze(normalized);
}

export function createTypedValue(type, value, { path = "$value", work = null } = {}) {
  assertValueType(type, `${path}.type`);
  if (type === "region-bounds") {
    if (!isPlainObject(value)) throw new Error(`${path}.valueはregion-bounds objectが必要です`);
    const allowed = new Set(["x", "y", "width", "height"]);
    for (const key of Object.keys(value)) if (!allowed.has(key)) throw new Error(`${path}.value.${key}は未対応のboundsフィールドです`);
    for (const key of ["x", "y", "width", "height"]) if (!Number.isInteger(value[key])) throw new Error(`${path}.value.${key}は整数が必要です`);
    if (value.x < -1_000_000_000 || value.x > 1_000_000_000 || value.y < -1_000_000_000 || value.y > 1_000_000_000
      || value.width < 1 || value.height < 1
      || value.width > MOD3_LIMITS.worldgen45.boundsDimension
      || value.height > MOD3_LIMITS.worldgen45.boundsDimension
      || value.width * value.height > MAX_EXECUTION_CELLS) throw new Error(`${path}.valueの領域が範囲外です`);
  }
  return Object.freeze({ type, value: cloneSnapshot(value, `${path}.value`, new WeakMap(), { values: 0 }, 0, work) });
}

export function isTypedValue(value) {
  return isPlainObject(value)
    && Object.keys(value).every(key => key === "type" || key === "value")
    && isCanonicalValueType(value.type)
    && Object.prototype.hasOwnProperty.call(value, "value");
}

export function cloneTypedValue(value, { path = "$value", work = null } = {}) {
  if (!isTypedValue(value)) throw new Error(`${path}は{type,value}形式のtyped valueが必要です`);
  return createTypedValue(value.type, value.value, { path, work });
}

export function assertTypedValue(value, expectedType, { path = "$value", maxItems } = {}) {
  assertValueType(expectedType, `${path}.expectedType`);
  if (!isTypedValue(value)) throw new Error(`${path}はtyped valueが必要です: ${expectedType}`);
  if (value.type !== expectedType) throw new Error(`${path}の型が一致しません: expected ${expectedType}, received ${value.type}`);
  const limit = maxItems === undefined ? undefined : normalizeMaxItems(maxItems, `${path}.maxItems`);
  if (limit !== undefined && estimateValueItems(value) > limit) throw new Error(`${path}の要素数がport上限を超えています: ${limit}`);
  return value;
}

export function compatibleValueTypes(expectedType, actualType) {
  return expectedType === actualType && isCanonicalValueType(expectedType);
}

export function assertCompatibleValueTypes(expectedType, actualType, path = "$value") {
  if (!compatibleValueTypes(expectedType, actualType)) throw new Error(`${path}の型変換は暗黙に許可されません: expected ${expectedType}, received ${actualType}`);
  return true;
}

export function estimateValueItems(value) {
  if (!isTypedValue(value)) return 0;
  const payload = value.value;
  if (payload && typeof payload === "object") {
    const estimates = [];
    if (Number.isInteger(payload.count) && payload.count >= 0) estimates.push(payload.count);
    if (Number.isInteger(payload.length) && payload.length >= 0) estimates.push(payload.length);
    if (payload.data && typeof payload.data.length === "number") estimates.push(payload.data.length);
    if (payload.items && typeof payload.items.length === "number") estimates.push(payload.items.length);
    const structuredSet = [
      "room-set", "path-set", "point-set", "segment-set", "graph", "feature-set", "symbol-sequence", "constraint-domain"
    ].includes(value.type);
    if (value.type === "graph") {
      if (Array.isArray(payload.points)) estimates.push(payload.points.length);
      if (Array.isArray(payload.edges)) estimates.push(payload.edges.length);
      if (Array.isArray(payload.triangles)) estimates.push(payload.triangles.length);
    }
    if (value.type === "symbol-sequence") {
      if (Array.isArray(payload.symbols)) estimates.push(payload.symbols.length);
      if (Array.isArray(payload.items)) estimates.push(payload.items.length);
    }
    if (value.type === "constraint-domain" && Array.isArray(payload.variables)) estimates.push(payload.variables.length);
    if (!structuredSet && payload.bounds && Number.isInteger(payload.bounds.width) && Number.isInteger(payload.bounds.height)) {
      estimates.push(payload.bounds.width * payload.bounds.height);
    }
    if (estimates.length) return Math.max(...estimates);
  }
  if (Array.isArray(payload) || ArrayBuffer.isView(payload)) return payload.length;
  return 1;
}

export function snapshotValue(value, path = "$value", work = null) {
  return cloneSnapshot(value, path, new WeakMap(), { values: 0 }, 0, work);
}

export function valueTypeFamily(type) {
  assertValueType(type);
  return VALUE_TYPE_FAMILIES[type];
}

export function normalizeOptimizationDomain(value, path = "$optimizationDomain") {
  if (!isPlainObject(value)) throw new Error(`${path}はobjectが必要です`);
  allowedKeys(value, ["candidateType", "dimensions", "mutation", "recombination", "candidateBudget"], path);
  assertValueType(value.candidateType, `${path}.candidateType`);
  const dimensions = normalizeDescriptorDimensions(value.dimensions, `${path}.dimensions`);
  const normalizeOperator = (operator, operatorPath) => {
    if (operator === undefined) return Object.freeze({ maxOperations: 1 });
    if (!isPlainObject(operator)) throw new Error(`${operatorPath}はobjectが必要です`);
    allowedKeys(operator, ["maxOperations"], operatorPath);
    return Object.freeze({ maxOperations: positiveInteger(operator.maxOperations, `${operatorPath}.maxOperations`) });
  };
  return Object.freeze({
    candidateType: value.candidateType,
    dimensions,
    mutation: normalizeOperator(value.mutation, `${path}.mutation`),
    recombination: normalizeOperator(value.recombination, `${path}.recombination`),
    candidateBudget: positiveInteger(value.candidateBudget, `${path}.candidateBudget`)
  });
}

export function normalizeObjectiveProfile(value, path = "$objectiveProfile") {
  if (!isPlainObject(value)) throw new Error(`${path}はobjectが必要です`);
  allowedKeys(value, ["objectives", "aggregation", "tieBreak", "evaluationBudget"], path);
  if (!Array.isArray(value.objectives) || value.objectives.length < 1 || value.objectives.length > 32) throw new Error(`${path}.objectivesは1〜32件必要です`);
  const ids = new Set();
  const objectives = value.objectives.map((objective, index) => {
    const objectivePath = `${path}.objectives[${index}]`;
    if (!isPlainObject(objective)) throw new Error(`${objectivePath}はobjectが必要です`);
    allowedKeys(objective, ["id", "direction", "weight"], objectivePath);
    const id = normalizedSlug(objective.id, `${objectivePath}.id`);
    if (ids.has(id)) throw new Error(`objective IDが重複しています: ${id}`);
    ids.add(id);
    if (!["maximize", "minimize"].includes(objective.direction)) throw new Error(`${objectivePath}.directionが不正です`);
    const weight = objective.weight === undefined ? 1 : Number(objective.weight);
    if (!Number.isFinite(weight) || weight <= 0) throw new Error(`${objectivePath}.weightは正の有限値が必要です`);
    return Object.freeze({ id, direction: objective.direction, weight });
  });
  if (!["weighted-sum", "lexicographic"].includes(value.aggregation)) throw new Error(`${path}.aggregationが不正です`);
  if (!["canonical", "stable-id"].includes(value.tieBreak)) throw new Error(`${path}.tieBreakが不正です`);
  return Object.freeze({
    objectives: Object.freeze(objectives),
    aggregation: value.aggregation,
    tieBreak: value.tieBreak,
    evaluationBudget: positiveInteger(value.evaluationBudget, `${path}.evaluationBudget`)
  });
}

export function normalizeConstraintContract(value, path = "$constraintContract") {
  if (!isPlainObject(value)) throw new Error(`${path}はobjectが必要です`);
  allowedKeys(value, ["constraints", "feasibility", "maxRepairAttempts"], path);
  if (!Array.isArray(value.constraints) || value.constraints.length > 32) throw new Error(`${path}.constraintsは0〜32件必要です`);
  const ids = new Set();
  const constraints = value.constraints.map((constraint, index) => {
    const constraintPath = `${path}.constraints[${index}]`;
    if (!isPlainObject(constraint)) throw new Error(`${constraintPath}はobjectが必要です`);
    allowedKeys(constraint, ["id", "kind", "metric", "repair"], constraintPath);
    const id = normalizedSlug(constraint.id, `${constraintPath}.id`);
    if (ids.has(id)) throw new Error(`constraint IDが重複しています: ${id}`);
    ids.add(id);
    if (!["hard", "soft"].includes(constraint.kind)) throw new Error(`${constraintPath}.kindが不正です`);
    if (!["count", "sum", "max"].includes(constraint.metric)) throw new Error(`${constraintPath}.metricが不正です`);
    if (!["none", "bounded"].includes(constraint.repair)) throw new Error(`${constraintPath}.repairが不正です`);
    return Object.freeze({ id, kind: constraint.kind, metric: constraint.metric, repair: constraint.repair });
  });
  if (!["all-hard", "weighted"].includes(value.feasibility)) throw new Error(`${path}.feasibilityが不正です`);
  const maxRepairAttempts = value.maxRepairAttempts === undefined ? 0 : Number(value.maxRepairAttempts);
  if (!Number.isInteger(maxRepairAttempts) || maxRepairAttempts < 0 || maxRepairAttempts > 64) throw new Error(`${path}.maxRepairAttemptsが範囲外です`);
  return Object.freeze({ constraints: Object.freeze(constraints), feasibility: value.feasibility, maxRepairAttempts });
}

export function normalizeBehaviorDescriptor(value, path = "$behaviorDescriptor") {
  if (!isPlainObject(value)) throw new Error(`${path}はobjectが必要です`);
  allowedKeys(value, ["dimensions", "normalization", "archive", "tieBreak"], path);
  const dimensions = normalizeDescriptorDimensions(value.dimensions, `${path}.dimensions`);
  if (value.normalization !== "min-max") throw new Error(`${path}.normalizationはmin-maxだけを許可します`);
  if (!isPlainObject(value.archive)) throw new Error(`${path}.archiveはobjectが必要です`);
  allowedKeys(value.archive, ["kind", "cells", "maxCells", "semantics"], `${path}.archive`);
  if (value.archive.kind !== "grid") throw new Error(`${path}.archive.kindはgridだけを許可します`);
  const hasCells = value.archive.cells !== undefined;
  const hasMaxCells = value.archive.maxCells !== undefined;
  if (hasCells === hasMaxCells) throw new Error(`${path}.archiveにはcellsまたはmaxCellsのいずれか一つが必要です`);
  const cellKey = hasMaxCells ? "maxCells" : "cells";
  const cells = positiveInteger(value.archive[cellKey], `${path}.archive.${cellKey}`, MAX_EXECUTION_CELLS);
  if (!["canonical", "stable-id"].includes(value.tieBreak)) throw new Error(`${path}.tieBreakが不正です`);
  if (hasMaxCells) {
    if (value.archive.semantics !== "maximum") throw new Error(`${path}.archive.semanticsはmaximumが必要です`);
    return Object.freeze({
      dimensions,
      normalization: "min-max",
      archive: Object.freeze({ kind: "grid", maxCells: cells, semantics: "maximum" }),
      tieBreak: value.tieBreak
    });
  }
  if (value.archive.semantics !== undefined) throw new Error(`${path}.archive.semanticsはmaxCells contractだけで使用できます`);
  return Object.freeze({ dimensions, normalization: "min-max", archive: Object.freeze({ kind: "grid", cells }), tieBreak: value.tieBreak });
}

export function normalizeSearchContract(value, path = "$searchContract") {
  if (!isPlainObject(value)) throw new Error(`${path}はobjectが必要です`);
  allowedKeys(value, ["optimizationDomain", "objectiveProfile", "constraintContract", "behaviorDescriptor"], path);
  return Object.freeze({
    optimizationDomain: normalizeOptimizationDomain(value.optimizationDomain, `${path}.optimizationDomain`),
    objectiveProfile: normalizeObjectiveProfile(value.objectiveProfile, `${path}.objectiveProfile`),
    constraintContract: normalizeConstraintContract(value.constraintContract, `${path}.constraintContract`),
    behaviorDescriptor: normalizeBehaviorDescriptor(value.behaviorDescriptor, `${path}.behaviorDescriptor`)
  });
}

export function requiresSearchContract(kind) {
  return SEARCH_ALGORITHM_KIND_SET.has(kind);
}
