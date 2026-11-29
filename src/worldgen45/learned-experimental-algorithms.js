import { MOD3_LIMITS, WORLDGEN45_ALGORITHM_KINDS } from "../mods3/constants.js";
import { combineSeed, createDeterministicRng, hashText32, stableStringify } from "../mods3/hash.js";
import { createAlgorithmKernelRegistry } from "./algorithm-kernel-registry.js";
import { executeAlgorithmKernel } from "./algorithm-kernel-runtime.js";
import { normalizeWorldgen45Bounds } from "./canonical-window.js";
import { safeAdd, safeMultiply } from "./wfc-accounting.js";
import { createTypedValue, snapshotValue } from "./types.js";

const MAX_E10_CELLS = 65_536;
const MAX_E10_MODEL_BYTES = 128 * 1024;
const MAX_E10_MODEL_ELEMENTS = 65_536;
const MAX_E10_STEPS = 64;
const E10_FIXED_WORKSPACE_BYTES = 4_096;
const E10_MAX_CATEGORIES = 16;
const E10_MAX_CONTEXT = 8;
const E10_MEMORY_BYTES = 32 * 1024 * 1024;
const SCALAR_BYTES = Float64Array.BYTES_PER_ELEMENT;
const CELL_BYTES = Uint8Array.BYTES_PER_ELEMENT;
const MODEL_DTYPES = new Set([
  "categorical", "float16", "float32", "float64", "int8", "uint8", "int16", "uint16", "int32", "uint32"
]);
const MODEL_FORBIDDEN_KEYS = new Set([
  "api", "callback", "command", "constructor", "endpoint", "ev" + "al", "execute", "executor", "fe" + "tch", "function",
  "import", "module", "remote", "require", "runtime", "script", "url", "uri", "wasm", "webassembly"
]);
const NCA_NEIGHBOR_OFFSETS = Object.freeze([
  [-1, -1], [0, -1], [1, -1],
  [-1, 0], [0, 0], [1, 0],
  [-1, 1], [0, 1], [1, 1]
]);
const CARDINAL_OFFSETS = Object.freeze([[-1, 0], [1, 0], [0, -1], [0, 1]]);
const NARROW_FEATURE_COUNT = 4;
const WIDE_FEATURE_COUNT = 7;
const DIFFUSION_FEATURE_COUNT = 6;
const VAE_SPATIAL_FEATURE_COUNT = 3;
const MAX_PCGRL_CANDIDATE_POSITIONS = 64;
const E10_EVALUATION_ACCOUNTING = "conservative-static-upper-bound-consumed-at-runtime";

export const LEARNED_EXPERIMENTAL_ALGORITHM_KINDS = Object.freeze([
  "markov-chain-pcg",
  "n-gram-pcg",
  "neural-cellular-automata",
  "pcgrl-narrow",
  "pcgrl-wide",
  "variational-autoencoder-pcg",
  "autoregressive-transformer-pcg",
  "discrete-diffusion-pcg"
]);
export const E10_ALGORITHM_KINDS = LEARNED_EXPERIMENTAL_ALGORITHM_KINDS;
const E10_KIND_SET = new Set(LEARNED_EXPERIMENTAL_ALGORITHM_KINDS);

function isPlainObject(value) {
  if (!value || typeof value !== "object") return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function arrayLike(value, path, maximum = MAX_E10_MODEL_ELEMENTS) {
  if (!Array.isArray(value) && !ArrayBuffer.isView(value)) throw new Error(`${path}は配列またはTypedArrayが必要です`);
  if (value instanceof DataView || value.length > maximum) throw new Error(`${path}の要素数が上限を超えています`);
  return value;
}

function finiteNumber(value, path) {
  const number = Number(value);
  if (!Number.isFinite(number)) throw new Error(`${path}は有限値が必要です`);
  return number;
}

function integerNumber(value, path, minimum, maximum) {
  const number = finiteNumber(value, path);
  if (!Number.isInteger(number) || number < minimum || number > maximum) {
    throw new Error(`${path}は${minimum}〜${maximum}の整数が必要です`);
  }
  return number;
}

function snapshotModelIdentity(value) {
  if (ArrayBuffer.isView(value)) return { type: value.constructor.name, values: [...value] };
  if (Array.isArray(value)) return value.map(item => snapshotModelIdentity(item));
  if (!isPlainObject(value)) return value;
  const result = {};
  for (const key of Object.keys(value).sort()) result[key] = snapshotModelIdentity(value[key]);
  return result;
}

function validateModelTree(value, path, state) {
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new Error(`${path}には有限値が必要です`);
    return;
  }
  if (typeof value === "string") {
    if (value.length > 32_768) throw new Error(`${path}の文字列が長すぎます`);
    if (/[a-z][a-z0-9+.-]*:\/\//i.test(value) || /^(?:data|javascript):/i.test(value)) {
      throw new Error(`${path}には外部URLまたは実行形式を指定できません`);
    }
    return;
  }
  if (ArrayBuffer.isView(value)) {
    if (value instanceof DataView || value.length > MAX_E10_MODEL_ELEMENTS) throw new Error(`${path}のtensor要素数が上限を超えています`);
    state.elements = safeAdd("E10 model elements", state.elements, value.length);
    for (let index = 0; index < value.length; index++) finiteNumber(value[index], `${path}[${index}]`);
    return;
  }
  if (Array.isArray(value)) {
    if (value.length > MAX_E10_MODEL_ELEMENTS) throw new Error(`${path}の配列が大きすぎます`);
    state.elements = safeAdd("E10 model elements", state.elements, value.length);
    for (const [index, item] of value.entries()) validateModelTree(item, `${path}[${index}]`, state);
    return;
  }
  if (!isPlainObject(value)) throw new Error(`${path}にはJSON相当のplain objectだけを使用できます`);
  for (const key of Object.keys(value)) {
    const lowerKey = key.toLowerCase();
    if (MODEL_FORBIDDEN_KEYS.has(lowerKey) || /(?:^|[-_])(api|code|script|runtime|execute|remote|url|uri|wasm)(?:$|[-_])/.test(lowerKey)) {
      throw new Error(`${path}.${key}には実行可能または外部参照のmodel fieldを使用できません`);
    }
    validateModelTree(value[key], `${path}.${key}`, state);
  }
}

function validateModelShape(model, path) {
  if (model.shape === undefined) return;
  const shape = arrayLike(model.shape, `${path}.shape`, 16);
  let product = 1;
  for (const [index, dimension] of [...shape].entries()) {
    const size = integerNumber(dimension, `${path}.shape[${index}]`, 1, 256);
    product = safeMultiply("E10 model shape", product, size);
  }
  if (product > MAX_E10_MODEL_ELEMENTS) throw new Error(`${path}.shapeのtensor要素数が上限を超えています`);
  if (model.data !== undefined) {
    const data = arrayLike(model.data, `${path}.data`);
    if (data.length !== product) throw new Error(`${path}.shapeとdataの要素数が一致しません`);
  }
}

export function normalizeLearnedExperimentalModel(candidate, kind = "learned-experimental") {
  if (!isPlainObject(candidate)) throw new Error(`${kind}のmodelはplain objectが必要です`);
  const model = snapshotValue(candidate, "$model");
  const state = { elements: 0 };
  validateModelTree(model, "$model", state);
  if (state.elements > MAX_E10_MODEL_ELEMENTS) throw new Error("E10 modelの総要素数が上限を超えています");
  validateModelShape(model, "$model");
  if (model.dtype !== undefined && (typeof model.dtype !== "string" || !MODEL_DTYPES.has(model.dtype))) {
    throw new Error("$model.dtypeが未対応です");
  }
  const serialized = stableStringify(snapshotModelIdentity(model));
  const bytes = safeMultiply("E10 model bytes", serialized.length, 2);
  if (bytes > MAX_E10_MODEL_BYTES) throw new Error(`$modelのbyte数が上限を超えています: ${bytes} > ${MAX_E10_MODEL_BYTES}`);
  const hash = `e10-model-${hashText32(serialized).toString(16).padStart(8, "0")}`;
  return Object.freeze({ value: model, bytes, hash, format: "json-equivalent-data-only" });
}

export function learnedExperimentalModelHash(model, kind = "learned-experimental") {
  return normalizeLearnedExperimentalModel(model, kind).hash;
}

const DEFAULT_MODEL_SOURCE = {
  "markov-chain-pcg": {
    version: 2, dtype: "float32", shape: [2, 2], data: [0.86, 0.14, 0.28, 0.72], states: [0, 1],
    initialDistribution: [0.55, 0.45], transition: [[0.86, 0.14], [0.28, 0.72]], training: "offline-deterministic"
  },
  "n-gram-pcg": {
    version: 2, dtype: "float32", shape: [4, 2], data: [0.92, 0.08, 0.18, 0.82, 0.42, 0.58, 0.76, 0.24],
    states: [0, 1], n: 2, seedTokens: [0, 0], fallbackDistribution: [0.5, 0.5],
    table: { "0,0": [0.92, 0.08], "0,1": [0.18, 0.82], "1,0": [0.42, 0.58], "1,1": [0.76, 0.24] },
    training: "offline-deterministic"
  },
  "neural-cellular-automata": {
    version: 2, dtype: "float32", shape: [9], data: [-0.2, 0.1, -0.2, 0.1, 0.8, 0.1, -0.2, 0.1, -0.2],
    kernel: [-0.2, 0.1, -0.2, 0.1, 0.8, 0.1, -0.2, 0.1, -0.2], bias: -0.35,
    activation: "sigmoid", steps: 3, training: "offline-deterministic"
  },
  "pcgrl-narrow": {
    version: 2, dtype: "float32", shape: [2, 4], data: [0.9, 0.35, -0.2, 0.1, -0.25, 0.2, 0.75, -0.1], tiles: [0, 1],
    actionWeights: [[0.9, 0.35, -0.2, 0.1], [-0.25, 0.2, 0.75, -0.1]], actionBias: [0.08, -0.02], exploration: 0.04,
    training: "offline-deterministic"
  },
  "pcgrl-wide": {
    version: 2, dtype: "float32", shape: [2, 7], data: [0.35, 0.8, -0.4, 0.2, 0.1, -0.3, 0.5, -0.2, -0.55, 0.25, 0.65, -0.1, 0.45, -0.35], tiles: [0, 1],
    positionWeights: [0.35, 0.8, -0.4, 0.2, 0.1, -0.3, 0.5],
    tileWeights: [[-0.2, -0.55, 0.25, 0.65, -0.1, 0.45, -0.35], [0.2, 0.3, -0.15, -0.4, 0.2, -0.25, 0.15]],
    actionBias: [0.03, 0.04], exploration: 0.06, candidatePositions: 16,
    training: "offline-deterministic"
  },
  "variational-autoencoder-pcg": {
    version: 2, dtype: "float32", shape: [2, 5], data: [0.72, -0.38, 0.18, -0.12, 0.08, -0.24, 0.64, -0.2, 0.16, -0.1], tiles: [0, 1],
    latentDimension: 2,
    encoderMean: [[0.32, -0.18, 0.45, 0.12, -0.16], [-0.24, 0.28, -0.22, 0.18, 0.31]],
    encoderMeanBias: [0.12, -0.08],
    encoderLogVariance: [[-0.1, 0.04, -0.08, 0.02, 0.03], [0.06, -0.05, 0.02, -0.03, -0.04]],
    encoderLogVarianceBias: [-2.1, -1.8],
    decoder: [[0.72, -0.38, 0.18, -0.12, 0.08], [-0.24, 0.64, -0.2, 0.16, -0.1]],
    decoderBias: [0.02, -0.01], temperature: 0.7,
    training: "offline-deterministic"
  },
  "autoregressive-transformer-pcg": {
    version: 2, dtype: "float32", shape: [2, 2], data: [0.74, 0.26, 0.31, 0.69], tiles: [0, 1],
    contextSize: 3, embeddingDimension: 2,
    tokenEmbedding: [[1, 0], [0, 1]], positionEmbedding: [[0, 0], [0.08, 0], [0, 0.08]],
    queryWeights: [[1, 0], [0, 1]], keyWeights: [[1, 0], [0, 1]], valueWeights: [[1, 0], [0, 1]],
    outputProjection: [[0.55, -0.35], [-0.45, 0.65]],
    ffn1: [[0.8, -0.2], [-0.1, 0.7], [0.25, 0.3]], ffn1Bias: [0, 0, 0],
    ffn2: [[0.7, 0.1, 0.1], [-0.1, 0.7, 0.2]], ffn2Bias: [0, 0],
    tokenBias: [0.03, -0.02], attentionHeads: 1,
    training: "offline-deterministic"
  },
  "discrete-diffusion-pcg": {
    version: 2, dtype: "float32", shape: [2, 6], data: [0.62, 0.15, 0.15, 0.15, 0.15, 0.2, -0.4, 0.2, 0.2, 0.2, 0.2, -0.2], tiles: [0, 1],
    denoiserWeights: [[0.8, -0.1, -0.1, -0.1, -0.1, 0.2], [-0.4, 0.2, 0.2, 0.2, 0.2, -0.2]],
    denoiserBias: [0, 0], noiseSchedule: [0.8, 0.55, 0.3, 0.1], noiseLevel: 0.42,
    forwardNoiseSteps: 1, reverseDenoisingSteps: 4,
    training: "offline-deterministic"
  }
};

export const DEFAULT_E10_MODELS = Object.freeze(Object.fromEntries(
  Object.entries(DEFAULT_MODEL_SOURCE).map(([kind, model]) => [kind, snapshotValue(model, `$defaultModels.${kind}`)])
));

const PARAMETER_KEYS = Object.freeze({
  "markov-chain-pcg": new Set(["model", "temperature"]),
  "n-gram-pcg": new Set(["model", "order", "temperature"]),
  "neural-cellular-automata": new Set(["model", "steps", "threshold"]),
  "pcgrl-narrow": new Set(["model", "steps", "exploration"]),
  "pcgrl-wide": new Set(["model", "steps", "exploration", "candidatePositions"]),
  "variational-autoencoder-pcg": new Set(["model", "latent", "latentDimension", "temperature"]),
  "autoregressive-transformer-pcg": new Set(["model", "contextSize", "temperature"]),
  "discrete-diffusion-pcg": new Set(["model", "steps", "noiseLevel"])
});

function validateAlgorithmParams(kind, params) {
  if (!isPlainObject(params)) throw new Error(`${kind} paramsはplain objectが必要です`);
  for (const key of Object.keys(params)) if (!PARAMETER_KEYS[kind].has(key)) throw new Error(`${kind}の未対応のparamです: ${key}`);
}

function parameterInteger(params, key, fallback, minimum, maximum) {
  return params[key] === undefined ? fallback : integerNumber(params[key], `$params.${key}`, minimum, maximum);
}

function parameterFinite(params, key, fallback, minimum, maximum) {
  if (params[key] === undefined) return fallback;
  const value = finiteNumber(params[key], `$params.${key}`);
  if (value < minimum || value > maximum) throw new Error(`$params.${key}は${minimum}〜${maximum}の有限値が必要です`);
  return value;
}

function normalizeCategoryValues(value, path, fallback = [0, 1]) {
  const source = value === undefined ? fallback : arrayLike(value, path, E10_MAX_CATEGORIES);
  const result = [];
  for (const [index, item] of [...source].entries()) {
    const number = integerNumber(item, `${path}[${index}]`, 0, 255);
    if (!result.includes(number)) result.push(number);
  }
  if (!result.length) throw new Error(`${path}には1件以上のcategoryが必要です`);
  return result;
}

function normalizeGridInput(value, expectedType, path) {
  if (!value || value.type !== expectedType) throw new Error(`${path}は${expectedType} typed valueが必要です`);
  const payload = value.value;
  if (!isPlainObject(payload)) throw new Error(`${path}.valueはgrid payload objectが必要です`);
  const bounds = normalizeWorldgen45Bounds(payload.bounds, `${path}.value.bounds`);
  const width = payload.width === undefined ? bounds.width : integerNumber(payload.width, `${path}.value.width`, 1, MOD3_LIMITS.worldgen45.boundsDimension);
  const height = payload.height === undefined ? bounds.height : integerNumber(payload.height, `${path}.value.height`, 1, MOD3_LIMITS.worldgen45.boundsDimension);
  if (width !== bounds.width || height !== bounds.height) throw new Error(`${path}のwidth/heightがboundsと一致しません`);
  const cells = safeMultiply(`${path} cells`, width, height);
  if (cells > MAX_E10_CELLS) throw new Error(`${path}は${MAX_E10_CELLS}セル以下にしてください`);
  let data = null;
  if (payload.data !== undefined) {
    data = arrayLike(payload.data, `${path}.value.data`, MAX_E10_CELLS);
    if (data.length !== cells) throw new Error(`${path}.value.dataがboundsと一致しません`);
    for (const [index, item] of [...data].entries()) {
      const number = finiteNumber(item, `${path}.value.data[${index}]`);
      const minimum = expectedType === "tile-domain" ? -1 : 0;
      if (!Number.isInteger(number) || number < minimum || number > 255) throw new Error(`${path}.value.data[${index}]がcategory範囲外です`);
    }
  }
  let categories;
  if (expectedType === "tile-domain") {
    categories = normalizeCategoryValues(payload.tiles, `${path}.value.tiles`);
    if (data) for (const [index, item] of [...data].entries()) if (item !== -1 && !categories.includes(Number(item))) {
      throw new Error(`${path}.value.data[${index}]がtilesにありません`);
    }
  } else {
    const declared = payload.states ?? payload.categories;
    if (declared !== undefined) categories = normalizeCategoryValues(declared, `${path}.value.states`);
    else {
      const observed = data ? [...new Set([...data].map(Number).filter(number => number >= 0))] : [];
      categories = normalizeCategoryValues(observed.length ? observed : undefined, `${path}.value.states`);
    }
  }
  return Object.freeze({ type: expectedType, payload, bounds, width, height, cells, data, categories });
}

function contextSeed(invocation) {
  return Number(invocation.context.nodeSeed ?? invocation.context.seed) >>> 0;
}

function cellRng(invocation, salt, x, y, extra = "") {
  return createDeterministicRng(combineSeed(contextSeed(invocation), invocation.definition.kind, salt, x, y, extra));
}

function categoryIndex(grid, value, invocation, x, y, salt) {
  const index = grid.categories.indexOf(Number(value));
  if (index >= 0) return index;
  const random = cellRng(invocation, salt, x, y);
  return Math.min(grid.categories.length - 1, Math.floor(random() * grid.categories.length));
}

function sourceCategoryIndex(grid, invocation, x, y, salt = "source") {
  const inside = x >= grid.bounds.x && y >= grid.bounds.y && x < grid.bounds.x + grid.width && y < grid.bounds.y + grid.height;
  if (inside && grid.data) return categoryIndex(grid, grid.data[(y - grid.bounds.y) * grid.width + x - grid.bounds.x], invocation, x, y, salt);
  const random = cellRng(invocation, `${salt}-fallback`, x, y);
  return Math.min(grid.categories.length - 1, Math.floor(random() * grid.categories.length));
}

function sourceTileIndex(grid, invocation, x, y, salt = "source") {
  const inside = x >= grid.bounds.x && y >= grid.bounds.y && x < grid.bounds.x + grid.width && y < grid.bounds.y + grid.height;
  if (inside && grid.data) {
    const value = Number(grid.data[(y - grid.bounds.y) * grid.width + x - grid.bounds.x]);
    const index = value < 0 ? -1 : grid.categories.indexOf(value);
    if (index >= 0) return index;
  }
  const random = cellRng(invocation, `${salt}-fallback`, x, y);
  return Math.min(grid.categories.length - 1, Math.floor(random() * grid.categories.length));
}

function numericArray(value, path, maximum = MAX_E10_MODEL_ELEMENTS) {
  const source = arrayLike(value, path, maximum);
  return [...source].map((item, index) => finiteNumber(item, `${path}[${index}]`));
}

function numericMatrix(value, rows, columns, path) {
  const source = arrayLike(value, path, rows);
  if (source.length !== rows) throw new Error(`${path}の行数が${rows}と一致しません`);
  return [...source].map((row, rowIndex) => {
    const numbers = numericArray(row, `${path}[${rowIndex}]`, columns);
    if (numbers.length !== columns) throw new Error(`${path}[${rowIndex}]の列数が${columns}と一致しません`);
    return numbers;
  });
}

function modelCategories(model, key, inputCategories, path) {
  const result = normalizeCategoryValues(model[key], path, inputCategories);
  if (result.length !== inputCategories.length) throw new Error(`${path}のcategory数がinputと一致しません`);
  return result;
}

function requireModelInteger(model, key, path, minimum, maximum) {
  if (model[key] === undefined) throw new Error(`${path}が必要です`);
  return integerNumber(model[key], path, minimum, maximum);
}

function requireModelFinite(model, key, path) {
  if (model[key] === undefined) throw new Error(`${path}が必要です`);
  return finiteNumber(model[key], path);
}

function resolveModel(invocation, grid) {
  const requested = invocation.params.model ?? grid.payload.model;
  return normalizeLearnedExperimentalModel(requested ?? DEFAULT_E10_MODELS[invocation.definition.kind], invocation.definition.kind);
}

function memoryPlan(model, fields) {
  const breakdown = { modelBytes: model.bytes, fixedWorkspaceBytes: E10_FIXED_WORKSPACE_BYTES, ...fields };
  for (const [key, value] of Object.entries(breakdown)) {
    if (!Number.isSafeInteger(value) || value < 0) throw new Error(`E10 memory planの${key}が不正です`);
  }
  const plannedBytes = safeAdd("E10 memory plan", ...Object.values(breakdown));
  return Object.freeze({ breakdown: Object.freeze(breakdown), plannedBytes });
}

function evaluationPlan(label, breakdown) {
  if (!isPlainObject(breakdown)) throw new Error(`${label} evaluation breakdownが不正です`);
  const normalized = {};
  for (const [key, value] of Object.entries(breakdown)) {
    if (!Number.isSafeInteger(value) || value < 0) throw new Error(`${label} evaluation breakdownの${key}が不正です`);
    normalized[key] = value;
  }
  const evaluationUpperBound = safeAdd(`${label} evaluation upper bound`, ...Object.values(normalized));
  return Object.freeze({
    breakdown: Object.freeze(normalized),
    evaluationUpperBound
  });
}

function beginExecution(invocation, grid, model, { evaluationUpperBound, evaluationBreakdown, steps = 0, memory = {} } = {}) {
  const bounds = normalizeWorldgen45Bounds(invocation.context.bounds, "$context.bounds");
  const cells = safeMultiply("E10 output cells", bounds.width, bounds.height);
  if (cells > invocation.maxOutputCells || cells > MAX_E10_CELLS) throw new Error(`E10 outputは${MAX_E10_CELLS}セル以下にしてください`);
  if (grid.cells > MAX_E10_CELLS) throw new Error(`E10 inputは${MAX_E10_CELLS}セル以下にしてください`);
  if (!Number.isSafeInteger(evaluationUpperBound) || evaluationUpperBound < 1) throw new Error("E10 evaluationUpperBoundが不正です");
  if (!isPlainObject(evaluationBreakdown)) throw new Error("E10 evaluationBreakdownが不正です");
  const breakdownTotal = safeAdd("E10 evaluation breakdown", ...Object.values(evaluationBreakdown));
  if (breakdownTotal !== evaluationUpperBound) throw new Error("E10 evaluationBreakdownの合計がevaluationUpperBoundと一致しません");
  if (!Number.isInteger(steps) || steps < 0) throw new Error("E10 budget計画が不正です");
  invocation.budget.assertWithin("cells", cells);
  invocation.budget.assertWithin("evaluations", evaluationUpperBound);
  if (steps) invocation.budget.assertWithin("steps", steps);
  const plan = memoryPlan(model, memory);
  if (plan.plannedBytes > invocation.maxMemoryBytes) {
    throw new Error(`E10 memory preflightがmaxMemoryBytesを超えています: ${plan.plannedBytes} > ${invocation.maxMemoryBytes}`);
  }
  if (steps) invocation.budget.consume("steps", steps);
  return Object.freeze({
    bounds,
    cells,
    plannedBytes: plan.plannedBytes,
    memoryBreakdown: plan.breakdown,
    evaluationBreakdown,
    evaluationUpperBound,
    evaluationCount: evaluationUpperBound
  });
}

function finishExecution(invocation, execution, evaluationCount) {
  if (!Number.isSafeInteger(evaluationCount) || evaluationCount < 1 || evaluationCount > execution.evaluationUpperBound) {
    throw new Error(`E10 runtime evaluationCountがpreflight上限を超えています: ${evaluationCount} > ${execution.evaluationUpperBound}`);
  }
  invocation.budget.consume("evaluations", evaluationCount);
  return evaluationCount;
}

function baseMapMetadata(kind, model, principle, execution, extra = {}) {
  return {
    algorithm: kind,
    family: "learned-experimental",
    principle,
    modelHash: model.hash,
    modelBytes: model.bytes,
    modelFormat: model.format,
    execution: "offline-deterministic-inference",
    training: "offline-deterministic-model-pack",
    windowSemantics: "full-global-input-single-execution",
    canonicalStrategy: "finite-single-window",
    requiredHalo: 0,
    memoryPolicy: "bounded",
    memoryEstimateBytes: execution.plannedBytes,
    memoryBreakdown: execution.memoryBreakdown,
    memoryPreflight: {
      beforeHeavyWorkspaceAllocation: true,
      plannedBytes: execution.plannedBytes,
      bound: "model-snapshot-plus-family-live-state-plus-owned-output-snapshot"
    },
    evaluationAccounting: E10_EVALUATION_ACCOUNTING,
    evaluationBreakdown: execution.evaluationBreakdown,
    ...execution.evaluationBreakdown,
    evaluationCount: execution.evaluationCount,
    evaluationUpperBound: execution.evaluationUpperBound,
    ...extra
  };
}

function createMap(kind, execution, data, model, principle, extra = {}) {
  return createTypedValue("tile-map", {
    ...baseMapMetadata(kind, model, principle, execution, extra),
    bounds: execution.bounds,
    width: execution.bounds.width,
    height: execution.bounds.height,
    data
  }, { path: `$${kind}.map` });
}

function weightedChoiceIndex(weights, random) {
  const positive = weights.map(weight => Math.max(0, Number.isFinite(weight) ? weight : 0));
  if (!positive.length) return 0;
  let total = 0;
  for (const weight of positive) total += weight;
  if (!(total > 0)) return Math.max(0, Math.min(positive.length - 1, Math.floor(random() * positive.length)));
  const target = random() * total;
  let cumulative = 0;
  let selected = positive.length - 1;
  for (let index = 0; index < positive.length; index++) {
    cumulative += positive[index];
    if (selected === positive.length - 1 && target < cumulative) selected = index;
  }
  return selected;
}

function argmax(scores, random) {
  let best = -Infinity;
  let selected = 0;
  for (let index = 0; index < scores.length; index++) {
    const score = scores[index];
    if (score > best) {
      best = score;
      selected = index;
    } else if (score === best && random() < 0.5) {
      selected = index;
    }
  }
  return selected;
}

function dot(row, vector) {
  let result = 0;
  for (let index = 0; index < vector.length; index++) result += row[index] * vector[index];
  return result;
}

function matrixVector(matrix, vector) {
  return matrix.map(row => dot(row, vector));
}

function softmax(values) {
  if (!values.length) return [];
  const maximum = Math.max(...values);
  const exponentials = values.map(value => Math.exp(Math.max(-32, Math.min(32, value - maximum))));
  const total = exponentials.reduce((sum, value) => sum + value, 0);
  return exponentials.map(value => value / total);
}

function executionCellCount(invocation) {
  const bounds = normalizeWorldgen45Bounds(invocation.context.bounds, "$context.bounds");
  return safeMultiply("E10 context cells", bounds.width, bounds.height);
}

function mapIndex(bounds, x, y) {
  if (x < bounds.x || y < bounds.y || x >= bounds.x + bounds.width || y >= bounds.y + bounds.height) return -1;
  return (y - bounds.y) * bounds.width + x - bounds.x;
}

function modelStateValues(model, key, inputCategories, path) {
  return model[key] === undefined ? [...inputCategories] : modelCategories(model, key, inputCategories, path);
}

function runMarkovChainPcg(invocation) {
  validateAlgorithmParams(invocation.definition.kind, invocation.params);
  const input = normalizeGridInput(invocation.inputs.field, "categorical-field", "$inputs.field");
  const model = resolveModel(invocation, input);
  const states = modelStateValues(model.value, "states", input.categories, "$model.states");
  const transition = numericMatrix(model.value.transition, states.length, states.length, "$model.transition");
  const initialDistribution = model.value.initialDistribution === undefined
    ? null
    : numericArray(model.value.initialDistribution, "$model.initialDistribution", states.length);
  if (initialDistribution && initialDistribution.length !== states.length) throw new Error("$model.initialDistributionの要素数がstatesと一致しません");
  const temperature = parameterFinite(invocation.params, "temperature", 1, 0.05, 4);
  const cells = executionCellCount(invocation);
  const transitionTransformVisits = safeMultiply("Markov transition transform visits", cells, states.length);
  const weightNormalizationVisits = safeMultiply("Markov weight normalization visits", cells, states.length);
  const weightSumVisits = safeMultiply("Markov weight sum visits", cells, states.length);
  const weightSelectionVisits = safeMultiply("Markov weight selection visits", cells, states.length);
  const accounting = evaluationPlan("Markov", {
    transitionTransformVisits,
    weightNormalizationVisits,
    weightSumVisits,
    weightSelectionVisits
  });
  const execution = beginExecution(invocation, input, model, {
    evaluationUpperBound: accounting.evaluationUpperBound,
    evaluationBreakdown: accounting.breakdown,
    memory: {
      generatedStateBytes: safeMultiply("Markov generated state bytes", cells, CELL_BYTES),
      transitionRowScratchBytes: safeMultiply("Markov transition row scratch bytes", states.length, SCALAR_BYTES),
      weightedChoicePositiveBytes: safeMultiply("Markov weighted choice positive bytes", states.length, SCALAR_BYTES),
      outputDataBytes: safeMultiply("Markov output data bytes", cells, CELL_BYTES),
      outputSnapshotBytes: safeMultiply("Markov output snapshot bytes", cells, CELL_BYTES)
    }
  });
  const generated = new Uint8Array(cells);
  for (let index = 0; index < cells; index++) {
    const x = execution.bounds.x + (index % execution.bounds.width);
    const y = execution.bounds.y + Math.floor(index / execution.bounds.width);
    const random = cellRng(invocation, "markov-transition", x, y, String(index));
    if (index === 0) {
      const initialWeights = initialDistribution || states.map((_, state) => state === sourceCategoryIndex(input, invocation, x, y, "markov-initial") ? 1 : 0);
      generated[index] = weightedChoiceIndex(initialWeights, random);
      continue;
    }
    const previous = generated[index - 1];
    const row = transition[previous].map(weight => Math.pow(Math.max(0, weight), 1 / temperature));
    generated[index] = weightedChoiceIndex(row, random);
  }
  finishExecution(invocation, execution, accounting.evaluationUpperBound);
  const data = Uint8Array.from(generated, state => states[state]);
  return { map: createMap(invocation.definition.kind, execution, data, model, "autoregressive generated-state Markov transition", {
    stateCount: states.length,
    generationOrder: "global-row-major",
    initialState: initialDistribution ? "seeded-model-initial-distribution" : "source-first-category",
    generatedRecurrence: "previous-generated-state-to-next-generated-state",
    teacherForcingRemoved: true,
    transitionOrder: "global-row-major-generated-state",
    evaluationFormula: "cells × stateCount transition transform visits + cells × stateCount weight normalization visits + cells × stateCount weight sum visits + cells × stateCount weight selection visits"
  }) };
}

function deterministicSeedToken(invocation, model, states, ordinal) {
  const declared = model.seedTokens;
  if (declared !== undefined) {
    const tokens = numericArray(declared, "$model.seedTokens", E10_MAX_CONTEXT);
    const value = tokens[((ordinal % tokens.length) + tokens.length) % tokens.length];
    const index = states.indexOf(value);
    if (index >= 0) return index;
  }
  const random = createDeterministicRng(combineSeed(contextSeed(invocation), invocation.definition.kind, "ngram-bos", ordinal));
  return Math.min(states.length - 1, Math.floor(random() * states.length));
}

function runNGramPcg(invocation) {
  validateAlgorithmParams(invocation.definition.kind, invocation.params);
  const input = normalizeGridInput(invocation.inputs.field, "categorical-field", "$inputs.field");
  const model = resolveModel(invocation, input);
  const states = modelStateValues(model.value, "states", input.categories, "$model.states");
  const modelOrder = requireModelInteger(model.value, "n", "$model.n", 1, E10_MAX_CONTEXT);
  const order = parameterInteger(invocation.params, "order", modelOrder, 1, E10_MAX_CONTEXT);
  const temperature = parameterFinite(invocation.params, "temperature", 1, 0.05, 4);
  if (!isPlainObject(model.value.table)) throw new Error("$model.tableが必要です");
  const table = model.value.table;
  for (const [key, row] of Object.entries(table)) {
    const numbers = numericArray(row, `$model.table.${key}`, states.length);
    if (numbers.length !== states.length) throw new Error(`$model.table.${key}の要素数がstatesと一致しません`);
  }
  const fallbackDistribution = model.value.fallbackDistribution === undefined
    ? Array(states.length).fill(1)
    : numericArray(model.value.fallbackDistribution, "$model.fallbackDistribution", states.length);
  if (fallbackDistribution.length !== states.length) throw new Error("$model.fallbackDistributionの要素数がstatesと一致しません");
  if (model.value.seedTokens !== undefined) {
    const seedTokens = numericArray(model.value.seedTokens, "$model.seedTokens", E10_MAX_CONTEXT);
    if (seedTokens.length > order) throw new Error("$model.seedTokensの長さがorderを超えています");
  }
  const cells = executionCellCount(invocation);
  const historyVisits = safeMultiply("N-gram history visits", cells, order);
  const backoffLookupVisits = safeMultiply("N-gram backoff lookup visits", cells, order);
  const backoffWidthSumProduct = safeMultiply("N-gram backoff key width sum", order, safeAdd("N-gram backoff order successor", order, 1));
  const backoffKeyElementVisits = safeMultiply("N-gram backoff key element visits", cells, backoffWidthSumProduct / 2);
  const categoryTransformVisits = safeMultiply("N-gram category transform visits", cells, states.length);
  const weightNormalizationVisits = safeMultiply("N-gram weight normalization visits", cells, states.length);
  const weightSumVisits = safeMultiply("N-gram weight sum visits", cells, states.length);
  const weightSelectionVisits = safeMultiply("N-gram weight selection visits", cells, states.length);
  const accounting = evaluationPlan("N-gram", {
    historyVisits,
    backoffLookupVisits,
    backoffKeyElementVisits,
    categoryTransformVisits,
    weightNormalizationVisits,
    weightSumVisits,
    weightSelectionVisits
  });
  const execution = beginExecution(invocation, input, model, {
    evaluationUpperBound: accounting.evaluationUpperBound,
    evaluationBreakdown: accounting.breakdown,
    memory: {
      generatedTokenBytes: safeMultiply("N-gram generated token bytes", cells, CELL_BYTES),
      historyBufferBytes: safeMultiply("N-gram history buffer bytes", order, CELL_BYTES),
      probabilityRowScratchBytes: safeMultiply("N-gram probability row scratch bytes", states.length, SCALAR_BYTES),
      weightedChoicePositiveBytes: safeMultiply("N-gram weighted choice positive bytes", states.length, SCALAR_BYTES),
      outputDataBytes: safeMultiply("N-gram output data bytes", cells, CELL_BYTES),
      outputSnapshotBytes: safeMultiply("N-gram output snapshot bytes", cells, CELL_BYTES)
    }
  });
  const generated = new Uint8Array(cells);
  let backoffFallbackCount = 0;
  let backoffLookupCount = 0;
  for (let index = 0; index < cells; index++) {
    const history = [];
    for (let offset = order; offset >= 1; offset--) {
      const previousIndex = index - offset;
      history.push(previousIndex >= 0 ? generated[previousIndex] : deterministicSeedToken(invocation, model.value, states, previousIndex));
    }
    let row = null;
    for (let width = order; width >= 1; width--) {
      backoffLookupCount += 1;
      const key = history.slice(order - width).join(",");
      if (Object.prototype.hasOwnProperty.call(table, key)) {
        row = numericArray(table[key], `$model.table.${key}`, states.length);
        break;
      }
    }
    if (!row) {
      row = fallbackDistribution;
      backoffFallbackCount += 1;
    }
    const x = execution.bounds.x + (index % execution.bounds.width);
    const y = execution.bounds.y + Math.floor(index / execution.bounds.width);
    const random = cellRng(invocation, "ngram-transition", x, y, history.join(","));
    const weights = row.map(weight => Math.pow(Math.max(0, weight), 1 / temperature));
    generated[index] = weightedChoiceIndex(weights, random);
  }
  finishExecution(invocation, execution, accounting.evaluationUpperBound);
  const data = Uint8Array.from(generated, state => states[state]);
  return { map: createMap(invocation.definition.kind, execution, data, model, "generated-history N-gram sequence synthesis", {
    stateCount: states.length,
    order,
    generationOrder: "global-row-major",
    contextSource: "generated-history",
    generatedHistory: true,
    teacherForcingRemoved: true,
    backoff: "order-to-one-then-fallback-distribution",
    backoffFallbackCount,
    backoffLookupCount,
    evaluationFormula: "cells × history order + cells × bounded backoff lookups + cells × triangular backoff key elements + cells × stateCount category transform visits + cells × stateCount weight normalization visits + cells × stateCount weight sum visits + cells × stateCount weight selection visits"
  }) };
}

function activationValue(value, activation) {
  if (activation === "relu") return Math.max(0, value);
  if (activation === "tanh") return Math.tanh(value);
  if (activation === "threshold") return value >= 0 ? 1 : 0;
  return 1 / (1 + Math.exp(-Math.max(-32, Math.min(32, value))));
}

function runNeuralCellularAutomata(invocation) {
  validateAlgorithmParams(invocation.definition.kind, invocation.params);
  const input = normalizeGridInput(invocation.inputs.field, "categorical-field", "$inputs.field");
  if (input.categories.length !== 2) throw new Error("Neural CAはbinary learned CAとして2状態のinputが必要です");
  const model = resolveModel(invocation, input);
  const steps = parameterInteger(invocation.params, "steps", requireModelInteger(model.value, "steps", "$model.steps", 1, MAX_E10_STEPS), 1, MAX_E10_STEPS);
  const threshold = parameterFinite(invocation.params, "threshold", Number(model.value.threshold ?? 0.5), -32, 32);
  const outputStates = input.categories.length >= 2 ? input.categories.slice(0, 2) : [input.categories[0], (input.categories[0] + 1) % 256];
  const kernel = numericArray(model.value.kernel, "$model.kernel", 9);
  if (kernel.length !== 9) throw new Error("$model.kernelは9要素のlocal update tensorが必要です");
  const bias = requireModelFinite(model.value, "bias", "$model.bias");
  const activation = model.value.activation === undefined ? "sigmoid" : String(model.value.activation);
  if (!["sigmoid", "relu", "tanh", "threshold"].includes(activation)) throw new Error("$model.activationが不正です");
  if (model.value.states !== undefined && normalizeCategoryValues(model.value.states, "$model.states").length !== 2) throw new Error("$model.statesはbinary CAの2状態が必要です");
  const cells = executionCellCount(invocation);
  const initializationVisits = cells;
  const neighborhoodVisits = safeMultiply("NCA neighborhood visits", steps, cells, 9);
  const kernelOperations = safeMultiply("NCA kernel operations", steps, cells, 9);
  const accounting = evaluationPlan("NCA", {
    initializationVisits,
    neighborhoodVisits,
    kernelOperations
  });
  const execution = beginExecution(invocation, input, model, {
    evaluationUpperBound: accounting.evaluationUpperBound,
    evaluationBreakdown: accounting.breakdown,
    steps,
    memory: {
      currentMapBytes: safeMultiply("NCA current map bytes", cells, CELL_BYTES),
      nextMapBytes: safeMultiply("NCA next map bytes", cells, CELL_BYTES),
      outputDataBytes: safeMultiply("NCA output data bytes", cells, CELL_BYTES),
      outputSnapshotBytes: safeMultiply("NCA output snapshot bytes", cells, CELL_BYTES)
    }
  });
  let current = new Uint8Array(cells);
  for (let index = 0; index < cells; index++) {
    const x = execution.bounds.x + (index % execution.bounds.width);
    const y = execution.bounds.y + Math.floor(index / execution.bounds.width);
    current[index] = sourceCategoryIndex(input, invocation, x, y, "nca-initial") % 2;
  }
  for (let step = 0; step < steps; step++) {
    const next = new Uint8Array(cells);
    for (let index = 0; index < cells; index++) {
      const x = execution.bounds.x + (index % execution.bounds.width);
      const y = execution.bounds.y + Math.floor(index / execution.bounds.width);
      let score = bias;
      for (let kernelIndex = 0; kernelIndex < NCA_NEIGHBOR_OFFSETS.length; kernelIndex++) {
        const [dx, dy] = NCA_NEIGHBOR_OFFSETS[kernelIndex];
        const neighborIndex = mapIndex(execution.bounds, x + dx, y + dy);
        const localState = neighborIndex >= 0
          ? current[neighborIndex]
          : sourceCategoryIndex(input, invocation, x + dx, y + dy, `nca-boundary-${step}`) % 2;
        score += kernel[kernelIndex] * localState;
      }
      next[index] = activationValue(score - threshold, activation) >= 0.5 ? 1 : 0;
    }
    current = next;
  }
  finishExecution(invocation, execution, accounting.evaluationUpperBound);
  const data = Uint8Array.from(current, state => outputStates[state]);
  return { map: createMap(invocation.definition.kind, execution, data, model, "synchronous recurrent learned local cellular automaton", {
    steps,
    activation,
    stateCount: 2,
    kernelSize: 9,
    updateRule: "synchronous-current-neighborhood-to-next-state",
    synchronousUpdate: true,
    currentNeighborRecurrence: "current-map-only-then-swap",
    boundary: "deterministic-source-boundary",
    evaluationFormula: "initialization cells + steps × cells × (9 neighborhood visits + 9 kernel operations)"
  }) };
}

function editableStateAt(editable, bounds, grid, invocation, x, y, salt) {
  const index = mapIndex(bounds, x, y);
  if (index >= 0) return editable[index];
  return sourceTileIndex(grid, invocation, x, y, salt);
}

function normalizedCoordinate(value, minimum, size) {
  return size <= 1 ? 0 : (value - minimum) / (size - 1);
}

function pcgrlFeatures(editable, bounds, grid, invocation, x, y, currentIndex, wide) {
  const count = grid.categories.length;
  const normalized = count <= 1 ? 0 : currentIndex / (count - 1);
  const cardinal = CARDINAL_OFFSETS.map(([dx, dy]) => editableStateAt(editable, bounds, grid, invocation, x + dx, y + dy, "pcgrl-cardinal"));
  const localMean = cardinal.reduce((sum, value) => sum + (count <= 1 ? 0 : value / (count - 1)), 0) / cardinal.length;
  const xNorm = normalizedCoordinate(x, bounds.x, bounds.width);
  const yNorm = normalizedCoordinate(y, bounds.y, bounds.height);
  if (!wide) return [normalized, localMean, xNorm, yNorm];
  const diagonal = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([dx, dy]) => editableStateAt(editable, bounds, grid, invocation, x + dx, y + dy, "pcgrl-diagonal"));
  const diagonalMean = diagonal.reduce((sum, value) => sum + (count <= 1 ? 0 : value / (count - 1)), 0) / diagonal.length;
  const radial = Math.hypot(x - (bounds.x + bounds.width / 2), y - (bounds.y + bounds.height / 2))
    / Math.max(1, Math.hypot(bounds.width / 2, bounds.height / 2));
  return [normalized, localMean, diagonalMean, radial, xNorm, yNorm, 1 - radial];
}

function candidatePositionIndices(cells, count) {
  if (count >= cells) return Array.from({ length: cells }, (_, index) => index);
  const result = [];
  const seen = new Set();
  for (let candidate = 0; candidate < count; candidate++) {
    let index = Math.floor(candidate * cells / count);
    while (seen.has(index)) index = (index + 1) % cells;
    seen.add(index);
    result.push(index);
  }
  return result;
}

function runPcgrl(invocation, wide) {
  validateAlgorithmParams(invocation.definition.kind, invocation.params);
  const input = normalizeGridInput(invocation.inputs.domain, "tile-domain", "$inputs.domain");
  const model = resolveModel(invocation, input);
  const steps = parameterInteger(invocation.params, "steps", 3, 1, MAX_E10_STEPS);
  const exploration = parameterFinite(invocation.params, "exploration", Number(model.value.exploration ?? 0.05), 0, 1);
  const featureCount = wide ? WIDE_FEATURE_COUNT : NARROW_FEATURE_COUNT;
  const actionWeights = wide ? model.value.tileWeights : (model.value.actionWeights ?? model.value.policy);
  if (!Array.isArray(actionWeights) || actionWeights.length !== input.categories.length) throw new Error(`$model.${wide ? "tileWeights" : "actionWeights"}のaction数がtilesと一致しません`);
  const normalizedActionWeights = actionWeights.map((row, action) => {
    const values = numericArray(row, `$model.${wide ? "tileWeights" : "actionWeights"}[${action}]`, featureCount);
    if (values.length !== featureCount) throw new Error(`$model.${wide ? "tileWeights" : "actionWeights"}[${action}]のfeature数が一致しません`);
    return values;
  });
  const actionBias = model.value.actionBias === undefined ? Array(input.categories.length).fill(0) : numericArray(model.value.actionBias, "$model.actionBias", input.categories.length);
  if (actionBias.length !== input.categories.length) throw new Error("$model.actionBiasの要素数がtilesと一致しません");
  let positionWeights = null;
  let candidateCount = 1;
  const cells = executionCellCount(invocation);
  if (wide) {
    positionWeights = numericArray(model.value.positionWeights, "$model.positionWeights", featureCount);
    if (positionWeights.length !== featureCount) throw new Error("$model.positionWeightsのfeature数が一致しません");
    const requestedCandidates = parameterInteger(invocation.params, "candidatePositions", integerNumber(model.value.candidatePositions ?? 16, "$model.candidatePositions", 1, MAX_PCGRL_CANDIDATE_POSITIONS), 1, MAX_PCGRL_CANDIDATE_POSITIONS);
    candidateCount = Math.min(cells, requestedCandidates);
  }
  const neighborhoodVisitsPerObservation = wide ? 8 : 4;
  const observationWorkPerVisit = safeAdd("PCGRL observation work per visit", featureCount, neighborhoodVisitsPerObservation);
  const observationVisits = wide
    ? safeMultiply("PCGRL wide observation visits", steps, candidateCount, observationWorkPerVisit)
    : safeMultiply("PCGRL narrow observation visits", steps, observationWorkPerVisit);
  const positionScoreVisits = wide ? safeMultiply("PCGRL position score visits", steps, candidateCount, featureCount) : 0;
  const actionScoreVisits = wide
    ? safeMultiply("PCGRL wide action score visits", steps, candidateCount, input.categories.length, featureCount)
    : safeMultiply("PCGRL narrow action score visits", steps, input.categories.length, featureCount);
  const actionSelectionVisits = wide
    ? safeMultiply("PCGRL wide action selection visits", steps, candidateCount, input.categories.length)
    : safeMultiply("PCGRL narrow action selection visits", steps, input.categories.length);
  const accounting = evaluationPlan("PCGRL", {
    initializationVisits: cells,
    observationVisits,
    positionScoreVisits,
    actionScoreVisits,
    actionSelectionVisits
  });
  const execution = beginExecution(invocation, input, model, {
    evaluationUpperBound: accounting.evaluationUpperBound,
    evaluationBreakdown: accounting.breakdown,
    steps,
    memory: {
      editableMapBytes: safeMultiply("PCGRL editable map bytes", cells, CELL_BYTES),
      featureVectorBytes: safeMultiply("PCGRL feature vector bytes", featureCount, SCALAR_BYTES),
      positionScoreBytes: wide ? SCALAR_BYTES : 0,
      actionScoreBytes: safeMultiply("PCGRL action score bytes", input.categories.length, SCALAR_BYTES),
      candidatePositionScratchBytes: wide ? safeMultiply("PCGRL candidate position scratch bytes", candidateCount, Uint32Array.BYTES_PER_ELEMENT) : 0,
      outputDataBytes: safeMultiply("PCGRL output data bytes", cells, CELL_BYTES),
      outputSnapshotBytes: safeMultiply("PCGRL output snapshot bytes", cells, CELL_BYTES)
    }
  });
  const editable = new Uint8Array(cells);
  for (let index = 0; index < cells; index++) {
    const x = execution.bounds.x + (index % execution.bounds.width);
    const y = execution.bounds.y + Math.floor(index / execution.bounds.width);
    editable[index] = sourceTileIndex(input, invocation, x, y, "pcgrl-initial");
  }
  for (let step = 0; step < steps; step++) {
    if (!wide) {
      const position = step % cells;
      const x = execution.bounds.x + (position % execution.bounds.width);
      const y = execution.bounds.y + Math.floor(position / execution.bounds.width);
      const features = pcgrlFeatures(editable, execution.bounds, input, invocation, x, y, editable[position], false);
      const scores = normalizedActionWeights.map((row, action) => dot(row, features) + actionBias[action]);
      const random = cellRng(invocation, "pcgrl-narrow-policy", x, y, String(step));
      const selected = random() < exploration ? Math.floor(random() * input.categories.length) : argmax(scores, random);
      editable[position] = selected;
      continue;
    }
    const candidates = candidatePositionIndices(cells, candidateCount);
    let bestScore = -Infinity;
    let bestPosition = candidates[0];
    let bestTile = editable[bestPosition];
    for (const position of candidates) {
      const x = execution.bounds.x + (position % execution.bounds.width);
      const y = execution.bounds.y + Math.floor(position / execution.bounds.width);
      const features = pcgrlFeatures(editable, execution.bounds, input, invocation, x, y, editable[position], true);
      const positionScore = dot(positionWeights, features);
      for (let tile = 0; tile < input.categories.length; tile++) {
        const score = positionScore + dot(normalizedActionWeights[tile], features) + actionBias[tile];
        if (score > bestScore) {
          bestScore = score;
          bestPosition = position;
          bestTile = tile;
        }
      }
    }
    const selectedRandom = cellRng(invocation, "pcgrl-wide-policy", bestPosition, step, String(step));
    if (selectedRandom() < exploration) {
      const randomCandidate = candidates[Math.floor(selectedRandom() * candidates.length)];
      bestPosition = randomCandidate;
      bestTile = Math.floor(selectedRandom() * input.categories.length);
    }
    editable[bestPosition] = bestTile;
  }
  finishExecution(invocation, execution, accounting.evaluationUpperBound);
  const data = Uint8Array.from(editable, state => input.categories[state]);
  return { map: createMap(invocation.definition.kind, execution, data, model,
    wide ? "policy-position-and-tile edit policy" : "environment-positioned tile-edit policy", {
      representation: wide ? "wide" : "narrow",
      policyWidth: wide ? "wide" : "narrow",
      receptiveField: wide ? 2 : 1,
      positionControl: wide ? "policy" : "environment",
      action: wide ? "position-plus-tile" : "tile-only",
      persistentEditedState: true,
      steps,
      exploration,
      candidatePositionBound: wide ? MAX_PCGRL_CANDIDATE_POSITIONS : 1,
      candidatePositionsPerStep: wide ? candidateCount : 1,
      positionSequence: wide ? "bounded-deterministic-candidate-set" : "deterministic-global-row-major",
      evaluationFormula: wide
        ? "initialization cells + steps × candidatePositions × (feature/neighborhood visits + position score visits + category score/selection visits)"
        : "initialization cells + steps × (feature/neighborhood visits + category score/selection visits)"
    }) };
}

function gaussian(random) {
  const first = Math.max(Number.MIN_VALUE, random());
  const second = random();
  return Math.sqrt(-2 * Math.log(first)) * Math.cos(2 * Math.PI * second);
}

function vaeFeatureVector(grid, invocation) {
  const counts = Array(grid.categories.length).fill(0);
  let sum = 0;
  let rowSummary = 0;
  let columnSummary = 0;
  for (let y = grid.bounds.y; y < grid.bounds.y + grid.bounds.height; y++) {
    for (let x = grid.bounds.x; x < grid.bounds.x + grid.bounds.width; x++) {
      const state = sourceTileIndex(grid, invocation, x, y, "vae-feature");
      const normalizedState = grid.categories.length <= 1 ? 0 : state / (grid.categories.length - 1);
      counts[state] += 1;
      sum += normalizedState;
      rowSummary += normalizedState * (1 + normalizedCoordinate(y, grid.bounds.y, grid.bounds.height));
      columnSummary += normalizedState * (1 + normalizedCoordinate(x, grid.bounds.x, grid.bounds.width));
    }
  }
  const cells = grid.cells;
  return [...counts.map(count => count / cells), sum / cells, rowSummary / cells, columnSummary / cells];
}

function runVariationalAutoencoderPcg(invocation) {
  validateAlgorithmParams(invocation.definition.kind, invocation.params);
  const input = normalizeGridInput(invocation.inputs.domain, "tile-domain", "$inputs.domain");
  const model = resolveModel(invocation, input);
  const modelDimension = requireModelInteger(model.value, "latentDimension", "$model.latentDimension", 1, E10_MAX_CONTEXT);
  const dimension = parameterInteger(invocation.params, "latentDimension", modelDimension, 1, E10_MAX_CONTEXT);
  if (dimension !== modelDimension) throw new Error("$params.latentDimensionはmodel latentDimensionと一致する必要があります");
  const temperature = parameterFinite(invocation.params, "temperature", Number(model.value.temperature ?? 0.7), 0, 4);
  const declaredLatent = invocation.params.latent === undefined ? null : numericArray(invocation.params.latent, "$params.latent", E10_MAX_CONTEXT);
  if (declaredLatent && declaredLatent.length !== dimension) throw new Error("$params.latentの次元数がlatentDimensionと一致しません");
  const featureCount = safeAdd("VAE encoder feature count", input.categories.length, VAE_SPATIAL_FEATURE_COUNT);
  const encoderMean = numericMatrix(model.value.encoderMean, dimension, featureCount, "$model.encoderMean");
  const encoderMeanBias = numericArray(model.value.encoderMeanBias, "$model.encoderMeanBias", dimension);
  if (encoderMeanBias.length !== dimension) throw new Error("$model.encoderMeanBiasの次元数が一致しません");
  const encoderLogVariance = numericMatrix(model.value.encoderLogVariance, dimension, featureCount, "$model.encoderLogVariance");
  const encoderLogVarianceBias = numericArray(model.value.encoderLogVarianceBias, "$model.encoderLogVarianceBias", dimension);
  if (encoderLogVarianceBias.length !== dimension) throw new Error("$model.encoderLogVarianceBiasの次元数が一致しません");
  const decoderInputCount = dimension + VAE_SPATIAL_FEATURE_COUNT;
  const decoder = numericMatrix(model.value.decoder, input.categories.length, decoderInputCount, "$model.decoder");
  const decoderBias = numericArray(model.value.decoderBias, "$model.decoderBias", input.categories.length);
  if (decoderBias.length !== input.categories.length) throw new Error("$model.decoderBiasの要素数がtilesと一致しません");
  const cells = executionCellCount(invocation);
  const encoderSourceCellVisits = input.cells;
  const encoderStatisticVisits = safeMultiply("VAE encoder statistic visits", input.cells, 4);
  const encoderFrequencyNormalizationVisits = input.categories.length;
  const encoderProjectionVisits = safeMultiply("VAE encoder projection visits", 2, dimension, featureCount);
  const reparameterizationVisits = dimension;
  const decoderProjectionVisits = safeMultiply("VAE decoder projection visits", cells, input.categories.length, decoderInputCount);
  const decoderSelectionVisits = safeMultiply("VAE decoder category visits", cells, input.categories.length);
  const accounting = evaluationPlan("VAE", {
    encoderSourceCellVisits,
    encoderStatisticVisits,
    encoderFrequencyNormalizationVisits,
    encoderProjectionVisits,
    reparameterizationVisits,
    decoderProjectionVisits,
    decoderSelectionVisits
  });
  const execution = beginExecution(invocation, input, model, {
    evaluationUpperBound: accounting.evaluationUpperBound,
    evaluationBreakdown: accounting.breakdown,
    memory: {
      encoderFeaturesBytes: safeMultiply("VAE encoder features bytes", featureCount, SCALAR_BYTES),
      muBytes: safeMultiply("VAE mu bytes", dimension, SCALAR_BYTES),
      logVarianceBytes: safeMultiply("VAE log variance bytes", dimension, SCALAR_BYTES),
      epsilonBytes: safeMultiply("VAE epsilon bytes", dimension, SCALAR_BYTES),
      sampledLatentBytes: declaredLatent ? safeMultiply("VAE sampled latent bytes", dimension, SCALAR_BYTES) : 0,
      latentBytes: safeMultiply("VAE latent bytes", dimension, SCALAR_BYTES),
      decoderInputBytes: safeMultiply("VAE decoder input bytes", decoderInputCount, SCALAR_BYTES),
      decoderScoreBytes: safeMultiply("VAE decoder score bytes", input.categories.length, SCALAR_BYTES),
      outputDataBytes: safeMultiply("VAE output data bytes", cells, CELL_BYTES),
      outputSnapshotBytes: safeMultiply("VAE output snapshot bytes", cells, CELL_BYTES)
    }
  });
  const features = vaeFeatureVector(input, invocation);
  if (features.length !== featureCount) throw new Error("VAE encoder feature countが実装と一致しません");
  const mu = encoderMean.map((row, index) => dot(row, features) + encoderMeanBias[index]);
  const logVariance = encoderLogVariance.map((row, index) => dot(row, features) + encoderLogVarianceBias[index]);
  const epsilon = [];
  const sampledLatent = [];
  for (let index = 0; index < dimension; index++) {
    const random = createDeterministicRng(combineSeed(contextSeed(invocation), invocation.definition.kind, "vae-epsilon", index));
    const sample = gaussian(random);
    epsilon.push(sample);
    const standardDeviation = Math.exp(0.5 * logVariance[index]);
    if (!Number.isFinite(standardDeviation)) throw new Error("$model.encoderLogVarianceから有限の標準偏差を生成できません");
    sampledLatent.push(mu[index] + standardDeviation * sample);
  }
  const latent = declaredLatent ? [...declaredLatent] : sampledLatent;
  const data = new Uint8Array(cells);
  for (let index = 0; index < cells; index++) {
    const x = execution.bounds.x + (index % execution.bounds.width);
    const y = execution.bounds.y + Math.floor(index / execution.bounds.width);
    const decoderInput = [
      ...latent,
      normalizedCoordinate(x, execution.bounds.x, execution.bounds.width),
      normalizedCoordinate(y, execution.bounds.y, execution.bounds.height),
      1
    ];
    const scale = Math.max(0.05, temperature);
    const scores = decoder.map((row, tileIndex) => (dot(row, decoderInput) + decoderBias[tileIndex]) / scale);
    const selected = argmax(scores, cellRng(invocation, "vae-decode", x, y));
    data[index] = input.categories[selected];
  }
  finishExecution(invocation, execution, accounting.evaluationUpperBound);
  return { map: createMap(invocation.definition.kind, execution, data, model, "compact variational posterior plus reparameterized latent decode", {
    encoderFeatures: ["category-frequencies", "global-mean", "row-summary", "column-summary"],
    encoderFeatureCount: featureCount,
    encoderFeatureValues: features,
    latentDimension: dimension,
    mu,
    logVar: logVariance,
    epsilon,
    latent,
    latentSource: declaredLatent ? "parameter-override" : "variational-posterior",
    reparameterization: "z = mu + exp(0.5 * logVar) * epsilon",
    decoder: "latent-plus-spatial-linear-categorical",
    spatialFeatureCount: VAE_SPATIAL_FEATURE_COUNT,
    temperature,
    evaluationFormula: "input cells + input cells × 4 encoder statistics + categoryCount frequency normalization + 2 × latentDimension × featureCount encoder projection + latentDimension reparameterization + cells × categoryCount × decoderInputCount + cells × categoryCount decoder selection"
  }) };
}

function transformerModel(model, inputCategories, contextSize) {
  const tiles = modelStateValues(model, "tiles", inputCategories, "$model.tiles");
  const tokenEmbeddingSource = arrayLike(model.tokenEmbedding, "$model.tokenEmbedding", tiles.length);
  if (tokenEmbeddingSource.length !== tiles.length) throw new Error("$model.tokenEmbeddingのvocabulary行数がtilesと一致しません");
  const tokenEmbedding = [...tokenEmbeddingSource].map((row, index) => numericArray(row, `$model.tokenEmbedding[${index}]`, 8));
  const embeddingDimension = tokenEmbedding[0].length;
  if (embeddingDimension < 1 || embeddingDimension > 8) throw new Error("$model.tokenEmbeddingのembedding dimensionは1〜8が必要です");
  if (tokenEmbedding.some(row => row.length !== embeddingDimension)) throw new Error("$model.tokenEmbeddingの行dimensionが一致しません");
  const positionEmbedding = numericMatrix(model.positionEmbedding, contextSize, embeddingDimension, "$model.positionEmbedding");
  const queryWeights = numericMatrix(model.queryWeights, embeddingDimension, embeddingDimension, "$model.queryWeights");
  const keyWeights = numericMatrix(model.keyWeights, embeddingDimension, embeddingDimension, "$model.keyWeights");
  const valueWeights = numericMatrix(model.valueWeights, embeddingDimension, embeddingDimension, "$model.valueWeights");
  const outputProjection = numericMatrix(model.outputProjection, tiles.length, embeddingDimension, "$model.outputProjection");
  const tokenBias = numericArray(model.tokenBias, "$model.tokenBias", tiles.length);
  if (tokenBias.length !== tiles.length) throw new Error("$model.tokenBiasの要素数がtilesと一致しません");
  const ffn1Source = arrayLike(model.ffn1, "$model.ffn1", 8);
  const hiddenDimension = ffn1Source.length;
  if (hiddenDimension < 1 || hiddenDimension > 8) throw new Error("$model.ffn1のhidden dimensionは1〜8が必要です");
  const ffn1 = numericMatrix(ffn1Source, hiddenDimension, embeddingDimension, "$model.ffn1");
  const ffn1Bias = numericArray(model.ffn1Bias, "$model.ffn1Bias", hiddenDimension);
  if (ffn1Bias.length !== hiddenDimension) throw new Error("$model.ffn1Biasの次元数が一致しません");
  const ffn2 = numericMatrix(model.ffn2, embeddingDimension, hiddenDimension, "$model.ffn2");
  const ffn2Bias = numericArray(model.ffn2Bias, "$model.ffn2Bias", embeddingDimension);
  if (ffn2Bias.length !== embeddingDimension) throw new Error("$model.ffn2Biasの次元数が一致しません");
  const attentionHeads = integerNumber(model.attentionHeads ?? 1, "$model.attentionHeads", 1, 1);
  return Object.freeze({ tiles, tokenEmbedding, embeddingDimension, positionEmbedding, queryWeights, keyWeights, valueWeights,
    outputProjection, tokenBias, ffn1, ffn1Bias, ffn2, ffn2Bias, hiddenDimension, attentionHeads });
}

function runAutoregressiveTransformerPcg(invocation) {
  validateAlgorithmParams(invocation.definition.kind, invocation.params);
  const input = normalizeGridInput(invocation.inputs.domain, "tile-domain", "$inputs.domain");
  const model = resolveModel(invocation, input);
  const modelContextSize = requireModelInteger(model.value, "contextSize", "$model.contextSize", 1, E10_MAX_CONTEXT);
  const contextSize = parameterInteger(invocation.params, "contextSize", modelContextSize, 1, E10_MAX_CONTEXT);
  if (contextSize !== modelContextSize) throw new Error("$params.contextSizeはmodel contextSizeと一致する必要があります");
  const temperature = parameterFinite(invocation.params, "temperature", 1, 0.05, 4);
  const transformer = transformerModel(model.value, input.categories, contextSize);
  const cells = executionCellCount(invocation);
  const traceCount = Math.min(cells, 16);
  const contextEmbeddingVisits = safeMultiply("Transformer context embedding visits", cells, contextSize, transformer.embeddingDimension);
  const queryProjectionVisits = safeMultiply("Transformer query projection visits", cells, transformer.embeddingDimension, transformer.embeddingDimension);
  const keyProjectionVisits = safeMultiply("Transformer key projection visits", cells, contextSize, transformer.embeddingDimension, transformer.embeddingDimension);
  const valueProjectionVisits = safeMultiply("Transformer value projection visits", cells, contextSize, transformer.embeddingDimension, transformer.embeddingDimension);
  const attentionDotVisits = safeMultiply("Transformer attention dot visits", cells, contextSize, transformer.embeddingDimension);
  const softmaxMaxVisits = safeMultiply("Transformer softmax max visits", cells, contextSize);
  const softmaxExpVisits = safeMultiply("Transformer softmax exp visits", cells, contextSize);
  const softmaxSumVisits = safeMultiply("Transformer softmax sum visits", cells, contextSize);
  const softmaxNormalizeVisits = safeMultiply("Transformer softmax normalize visits", cells, contextSize);
  const valueAggregationVisits = safeMultiply("Transformer value aggregation visits", cells, contextSize, transformer.embeddingDimension);
  const ffn1Visits = safeMultiply("Transformer FFN1 visits", cells, transformer.hiddenDimension, transformer.embeddingDimension);
  const ffn2Visits = safeMultiply("Transformer FFN2 visits", cells, transformer.embeddingDimension, transformer.hiddenDimension);
  const outputProjectionVisits = safeMultiply("Transformer output projection visits", cells, input.categories.length, transformer.embeddingDimension);
  const outputSelectionVisits = safeMultiply("Transformer output selection visits", cells, input.categories.length);
  const traceVisits = safeMultiply("Transformer trace visits", traceCount, contextSize);
  const accounting = evaluationPlan("Transformer", {
    contextEmbeddingVisits,
    queryProjectionVisits,
    keyProjectionVisits,
    valueProjectionVisits,
    attentionDotVisits,
    softmaxMaxVisits,
    softmaxExpVisits,
    softmaxSumVisits,
    softmaxNormalizeVisits,
    valueAggregationVisits,
    ffn1Visits,
    ffn2Visits,
    outputProjectionVisits,
    outputSelectionVisits,
    traceVisits
  });
  const execution = beginExecution(invocation, input, model, {
    evaluationUpperBound: accounting.evaluationUpperBound,
    evaluationBreakdown: accounting.breakdown,
    memory: {
      generatedTokenBytes: safeMultiply("Transformer generated token bytes", cells, CELL_BYTES),
      contextEmbeddingBytes: safeMultiply("Transformer context embedding bytes", contextSize, transformer.embeddingDimension, SCALAR_BYTES),
      queryVectorBytes: safeMultiply("Transformer query vector bytes", transformer.embeddingDimension, SCALAR_BYTES),
      keyVectorsBytes: safeMultiply("Transformer key vectors bytes", contextSize, transformer.embeddingDimension, SCALAR_BYTES),
      valueVectorsBytes: safeMultiply("Transformer value vectors bytes", contextSize, transformer.embeddingDimension, SCALAR_BYTES),
      attentionScoreBytes: safeMultiply("Transformer attention score bytes", contextSize, SCALAR_BYTES),
      attentionWeightBytes: safeMultiply("Transformer attention weight bytes", contextSize, SCALAR_BYTES),
      contextVectorBytes: safeMultiply("Transformer context vector bytes", transformer.embeddingDimension, SCALAR_BYTES),
      ffnHiddenBytes: safeMultiply("Transformer FFN hidden bytes", transformer.hiddenDimension, SCALAR_BYTES),
      ffnOutputBytes: safeMultiply("Transformer FFN output bytes", transformer.embeddingDimension, SCALAR_BYTES),
      outputLogitBytes: safeMultiply("Transformer output logit bytes", input.categories.length, SCALAR_BYTES),
      attentionTraceBytes: safeMultiply("Transformer attention trace bytes", traceCount, contextSize, SCALAR_BYTES),
      outputDataBytes: safeMultiply("Transformer output data bytes", cells, CELL_BYTES),
      outputSnapshotBytes: safeMultiply("Transformer output snapshot bytes", cells, CELL_BYTES)
    }
  });
  const generated = new Uint8Array(cells);
  const attentionTrace = [];
  for (let index = 0; index < cells; index++) {
    const start = Math.max(0, index - contextSize);
    const contextTokens = [];
    const contextEmbeddings = [];
    for (let cursor = start; cursor < index; cursor++) {
      const distance = index - 1 - cursor;
      const token = generated[cursor];
      const embedding = transformer.tokenEmbedding[token].map((value, component) => value + transformer.positionEmbedding[distance][component]);
      contextTokens.push(token);
      contextEmbeddings.push(embedding);
    }
    const queryInput = contextEmbeddings.length ? contextEmbeddings[contextEmbeddings.length - 1] : Array(transformer.embeddingDimension).fill(0);
    const query = matrixVector(transformer.queryWeights, queryInput);
    const keys = contextEmbeddings.map(embedding => matrixVector(transformer.keyWeights, embedding));
    const values = contextEmbeddings.map(embedding => matrixVector(transformer.valueWeights, embedding));
    const scale = Math.sqrt(transformer.embeddingDimension);
    const attentionScores = keys.map(key => dot(query, key) / scale);
    const attentionWeights = softmax(attentionScores);
    const contextVector = Array(transformer.embeddingDimension).fill(0);
    for (let cursor = 0; cursor < values.length; cursor++) {
      for (let component = 0; component < contextVector.length; component++) contextVector[component] += attentionWeights[cursor] * values[cursor][component];
    }
    const hidden = matrixVector(transformer.ffn1, contextVector).map((value, hiddenIndex) => Math.max(0, value + transformer.ffn1Bias[hiddenIndex]));
    const transformed = matrixVector(transformer.ffn2, hidden).map((value, component) => value + transformer.ffn2Bias[component]);
    const logits = transformer.outputProjection.map((row, token) => (dot(row, transformed) + transformer.tokenBias[token]) / temperature);
    const x = execution.bounds.x + (index % execution.bounds.width);
    const y = execution.bounds.y + Math.floor(index / execution.bounds.width);
    const selected = argmax(logits, cellRng(invocation, "transformer-token", x, y, String(index)));
    generated[index] = selected;
    if (index < traceCount) attentionTrace.push({ tokenIndex: index, contextTokens, attentionWeights, selectedToken: selected });
  }
  finishExecution(invocation, execution, accounting.evaluationUpperBound);
  const data = Uint8Array.from(generated, token => transformer.tiles[token]);
  return { map: createMap(invocation.definition.kind, execution, data, model, "compact causal self-attention autoregressive generation", {
    architecture: "compact-causal-transformer",
    embeddingDimension: transformer.embeddingDimension,
    contextSize,
    attentionHeads: transformer.attentionHeads,
    attentionActive: true,
    qkv: "query-key-value-linear-projections",
    causalMask: "generated-prefix-only",
    contextSource: "generated-autoregressive",
    generationOrder: "global-row-major",
    ffn: "two-projection-relu-ffn",
    outputProjection: "categorical-logit-projection",
    tokenCount: cells,
    attentionTrace,
    softmaxPasses: 4,
    softmaxAccounting: "max-exp-sum-normalize",
    evaluationFormula: "context embedding + query projection + context key projection + context value projection + attention dot + softmax max/exp/sum/normalize + value aggregation + FFN1 + FFN2 + output projection + category selection + trace copy"
  }) };
}

function diffusionModel(model, inputCategories, steps) {
  const tiles = modelStateValues(model, "tiles", inputCategories, "$model.tiles");
  const denoiserWeights = numericMatrix(model.denoiserWeights, tiles.length, DIFFUSION_FEATURE_COUNT, "$model.denoiserWeights");
  const denoiserBias = numericArray(model.denoiserBias, "$model.denoiserBias", tiles.length);
  if (denoiserBias.length !== tiles.length) throw new Error("$model.denoiserBiasの要素数がtilesと一致しません");
  const schedule = numericArray(model.noiseSchedule, "$model.noiseSchedule", MAX_E10_STEPS);
  if (schedule.length < steps) throw new Error("$model.noiseScheduleのstep数が不足しています");
  if (schedule.some(value => value < 0 || value > 1)) throw new Error("$model.noiseScheduleは0〜1の有限値が必要です");
  const forwardNoiseSteps = integerNumber(model.forwardNoiseSteps ?? 1, "$model.forwardNoiseSteps", 1, MAX_E10_STEPS);
  if (model.reverseDenoisingSteps !== undefined && integerNumber(model.reverseDenoisingSteps, "$model.reverseDenoisingSteps", 1, MAX_E10_STEPS) !== steps) {
    throw new Error("$model.reverseDenoisingStepsはeffective stepsと一致する必要があります");
  }
  return Object.freeze({ tiles, denoiserWeights, denoiserBias, schedule: schedule.slice(0, steps), forwardNoiseSteps });
}

function diffusionStateAt(current, bounds, grid, invocation, x, y, salt) {
  const index = mapIndex(bounds, x, y);
  if (index >= 0) return current[index];
  return sourceTileIndex(grid, invocation, x, y, salt);
}

function runDiscreteDiffusionPcg(invocation) {
  validateAlgorithmParams(invocation.definition.kind, invocation.params);
  const input = normalizeGridInput(invocation.inputs.domain, "tile-domain", "$inputs.domain");
  const model = resolveModel(invocation, input);
  const defaultSteps = Math.min(MAX_E10_STEPS, Array.isArray(model.value.noiseSchedule) ? model.value.noiseSchedule.length : 4);
  const steps = parameterInteger(invocation.params, "steps", defaultSteps, 1, MAX_E10_STEPS);
  const noiseLevel = parameterFinite(invocation.params, "noiseLevel", Number(model.value.noiseLevel ?? 0.35), 0, 1);
  const denoiser = diffusionModel(model.value, input.categories, steps);
  const cells = executionCellCount(invocation);
  const initializationVisits = cells;
  const forwardNoiseVisits = safeMultiply("Diffusion forward noise visits", denoiser.forwardNoiseSteps, cells);
  const neighborhoodVisits = safeMultiply("Diffusion denoiser neighbor visits", steps, cells, CARDINAL_OFFSETS.length);
  const categoryScoreVisits = safeMultiply("Diffusion category score visits", steps, cells, input.categories.length, DIFFUSION_FEATURE_COUNT);
  const categorySelectionVisits = safeMultiply("Diffusion category selection visits", steps, cells, input.categories.length);
  const accounting = evaluationPlan("Diffusion", {
    initializationVisits,
    forwardNoiseVisits,
    neighborhoodVisits,
    categoryScoreVisits,
    categorySelectionVisits
  });
  const execution = beginExecution(invocation, input, model, {
    evaluationUpperBound: accounting.evaluationUpperBound,
    evaluationBreakdown: accounting.breakdown,
    steps,
    memory: {
      currentMapBytes: safeMultiply("Diffusion current map bytes", cells, CELL_BYTES),
      nextMapBytes: safeMultiply("Diffusion next map bytes", cells, CELL_BYTES),
      scoreVectorBytes: safeMultiply("Diffusion score vector bytes", input.categories.length, SCALAR_BYTES),
      outputDataBytes: safeMultiply("Diffusion output data bytes", cells, CELL_BYTES),
      outputSnapshotBytes: safeMultiply("Diffusion output snapshot bytes", cells, CELL_BYTES)
    }
  });
  let current = new Uint8Array(cells);
  for (let index = 0; index < cells; index++) {
    const x = execution.bounds.x + (index % execution.bounds.width);
    const y = execution.bounds.y + Math.floor(index / execution.bounds.width);
    current[index] = sourceTileIndex(input, invocation, x, y, "diffusion-source");
  }
  for (let forwardStep = 0; forwardStep < denoiser.forwardNoiseSteps; forwardStep++) {
    for (let index = 0; index < cells; index++) {
      const x = execution.bounds.x + (index % execution.bounds.width);
      const y = execution.bounds.y + Math.floor(index / execution.bounds.width);
      const random = cellRng(invocation, "diffusion-forward-noise", x, y, String(forwardStep));
      if (random() < noiseLevel) current[index] = Math.floor(random() * input.categories.length);
    }
  }
  for (let step = 0; step < steps; step++) {
    const next = new Uint8Array(cells);
    for (let index = 0; index < cells; index++) {
      const x = execution.bounds.x + (index % execution.bounds.width);
      const y = execution.bounds.y + Math.floor(index / execution.bounds.width);
      const neighborStates = CARDINAL_OFFSETS.map(([dx, dy]) => diffusionStateAt(current, execution.bounds, input, invocation, x + dx, y + dy, `diffusion-boundary-${step}`));
      const denominator = Math.max(1, input.categories.length - 1);
      const features = [current[index] / denominator, ...neighborStates.map(state => state / denominator), denoiser.schedule[step]];
      const scores = denoiser.denoiserWeights.map((row, tile) => dot(row, features) + denoiser.denoiserBias[tile]);
      next[index] = argmax(scores, cellRng(invocation, "diffusion-denoise-choice", x, y, String(step)));
    }
    current = next;
  }
  finishExecution(invocation, execution, accounting.evaluationUpperBound);
  const data = Uint8Array.from(current, state => denoiser.tiles[state]);
  return { map: createMap(invocation.definition.kind, execution, data, model, "iterative current-state categorical denoising", {
    forwardNoise: "xT-noisy-source-or-domain",
    forwardNoiseSteps: denoiser.forwardNoiseSteps,
    reverseState: "current-noisy-map",
    currentStateDenoising: "current-to-next-synchronous-swap",
    denoisingSteps: steps,
    reverseDenoisingSteps: steps,
    noiseSchedule: denoiser.schedule,
    noiseLevel,
    noiseProcess: "forward-noise-then-current-state-categorical-reverse",
    timestepConditioning: true,
    evaluationFormula: "initialization source copy cells + forward noise cells + reverse steps × cells × (neighbor visits + category score visits + category selection visits)"
  }) };
}

const EXECUTORS = Object.freeze({
  "markov-chain-pcg": runMarkovChainPcg,
  "n-gram-pcg": runNGramPcg,
  "neural-cellular-automata": runNeuralCellularAutomata,
  "pcgrl-narrow": invocation => runPcgrl(invocation, false),
  "pcgrl-wide": invocation => runPcgrl(invocation, true),
  "variational-autoencoder-pcg": runVariationalAutoencoderPcg,
  "autoregressive-transformer-pcg": runAutoregressiveTransformerPcg,
  "discrete-diffusion-pcg": runDiscreteDiffusionPcg
});

const DEFINITIONS = {
  "markov-chain-pcg": { inputs: { field: { type: "categorical-field", maxItems: MAX_E10_CELLS } }, outputs: { map: { type: "tile-map", maxItems: MAX_E10_CELLS } }, raw: true, playable: false, costClass: "medium", budget: { evaluations: 1_000_000, cells: 1_000_000 }, params: { temperature: 1 }, requiredHalo: 0, canonicalStrategy: "finite-single-window", memoryPolicy: "bounded", maxMemoryBytes: E10_MEMORY_BYTES, maxOutputCells: MAX_E10_CELLS },
  "n-gram-pcg": { inputs: { field: { type: "categorical-field", maxItems: MAX_E10_CELLS } }, outputs: { map: { type: "tile-map", maxItems: MAX_E10_CELLS } }, raw: true, playable: false, costClass: "medium", budget: { evaluations: 1_000_000, cells: 1_000_000 }, params: { order: 2, temperature: 1 }, requiredHalo: 0, canonicalStrategy: "finite-single-window", memoryPolicy: "bounded", maxMemoryBytes: E10_MEMORY_BYTES, maxOutputCells: MAX_E10_CELLS },
  "neural-cellular-automata": { inputs: { field: { type: "categorical-field", maxItems: MAX_E10_CELLS } }, outputs: { map: { type: "tile-map", maxItems: MAX_E10_CELLS } }, raw: true, playable: false, costClass: "experimental", budget: { evaluations: 1_000_000, steps: MAX_E10_STEPS, cells: 1_000_000 }, params: { steps: 3 }, requiredHalo: 0, canonicalStrategy: "finite-single-window", memoryPolicy: "bounded", maxMemoryBytes: E10_MEMORY_BYTES, maxOutputCells: MAX_E10_CELLS },
  "pcgrl-narrow": { inputs: { domain: { type: "tile-domain", maxItems: MAX_E10_CELLS } }, outputs: { map: { type: "tile-map", maxItems: MAX_E10_CELLS } }, raw: true, playable: false, costClass: "experimental", budget: { evaluations: 1_000_000, steps: MAX_E10_STEPS, cells: 1_000_000 }, params: { steps: 3 }, requiredHalo: 0, canonicalStrategy: "finite-single-window", memoryPolicy: "bounded", maxMemoryBytes: E10_MEMORY_BYTES, maxOutputCells: MAX_E10_CELLS },
  "pcgrl-wide": { inputs: { domain: { type: "tile-domain", maxItems: MAX_E10_CELLS } }, outputs: { map: { type: "tile-map", maxItems: MAX_E10_CELLS } }, raw: true, playable: false, costClass: "experimental", budget: { evaluations: 1_000_000, steps: MAX_E10_STEPS, cells: 1_000_000 }, params: { steps: 3, candidatePositions: 16 }, requiredHalo: 0, canonicalStrategy: "finite-single-window", memoryPolicy: "bounded", maxMemoryBytes: E10_MEMORY_BYTES, maxOutputCells: MAX_E10_CELLS },
  "variational-autoencoder-pcg": { inputs: { domain: { type: "tile-domain", maxItems: MAX_E10_CELLS } }, outputs: { map: { type: "tile-map", maxItems: MAX_E10_CELLS } }, raw: true, playable: false, costClass: "experimental", budget: { evaluations: 1_000_000, cells: 1_000_000 }, params: { temperature: 0.7 }, requiredHalo: 0, canonicalStrategy: "finite-single-window", memoryPolicy: "bounded", maxMemoryBytes: E10_MEMORY_BYTES, maxOutputCells: MAX_E10_CELLS },
  "autoregressive-transformer-pcg": { inputs: { domain: { type: "tile-domain", maxItems: MAX_E10_CELLS } }, outputs: { map: { type: "tile-map", maxItems: MAX_E10_CELLS } }, raw: true, playable: false, costClass: "experimental", budget: { evaluations: 1_000_000, cells: 1_000_000 }, params: { contextSize: 3, temperature: 1 }, requiredHalo: 0, canonicalStrategy: "finite-single-window", memoryPolicy: "bounded", maxMemoryBytes: E10_MEMORY_BYTES, maxOutputCells: MAX_E10_CELLS },
  "discrete-diffusion-pcg": { inputs: { domain: { type: "tile-domain", maxItems: MAX_E10_CELLS } }, outputs: { map: { type: "tile-map", maxItems: MAX_E10_CELLS } }, raw: true, playable: false, costClass: "experimental", budget: { evaluations: 1_000_000, steps: MAX_E10_STEPS, cells: 1_000_000 }, params: { steps: 4, noiseLevel: 0.42 }, requiredHalo: 0, canonicalStrategy: "finite-single-window", memoryPolicy: "bounded", maxMemoryBytes: E10_MEMORY_BYTES, maxOutputCells: MAX_E10_CELLS }
};

export const LEARNED_EXPERIMENTAL_ALGORITHM_DEFINITIONS = Object.freeze(Object.fromEntries(
  LEARNED_EXPERIMENTAL_ALGORITHM_KINDS.map(kind => [kind, Object.freeze({ kind, ...DEFINITIONS[kind] })])
));
export const E10_ALGORITHM_DEFINITIONS = LEARNED_EXPERIMENTAL_ALGORITHM_DEFINITIONS;

export function isLearnedExperimentalAlgorithmKind(kind) {
  return E10_KIND_SET.has(kind);
}

export function registerLearnedExperimentalAlgorithmKernels(registry) {
  if (!registry || typeof registry.register !== "function") throw new Error("AlgorithmKernelRegistryが必要です");
  for (const kind of LEARNED_EXPERIMENTAL_ALGORITHM_KINDS) registry.register(LEARNED_EXPERIMENTAL_ALGORITHM_DEFINITIONS[kind], EXECUTORS[kind]);
  return registry;
}

export function createLearnedExperimentalAlgorithmKernelRegistry() {
  return registerLearnedExperimentalAlgorithmKernels(createAlgorithmKernelRegistry()).freeze();
}

export const createE10AlgorithmKernelRegistry = createLearnedExperimentalAlgorithmKernelRegistry;

export function executeLearnedExperimentalAlgorithm(kind, inputs, options = {}) {
  if (!E10_KIND_SET.has(kind)) throw new Error(`E10で未登録のAlgorithm kindです: ${String(kind)}`);
  const registry = options.registry || createLearnedExperimentalAlgorithmKernelRegistry();
  return executeAlgorithmKernel(kind, inputs, { ...options, registry });
}

export const executeE10Algorithm = executeLearnedExperimentalAlgorithm;

export function learnedExperimentalAlgorithmDefinition(kind) {
  if (!E10_KIND_SET.has(kind)) throw new Error(`E10で未登録のAlgorithm kindです: ${String(kind)}`);
  return LEARNED_EXPERIMENTAL_ALGORITHM_DEFINITIONS[kind];
}

export function learnedExperimentalAlgorithmKindCount() {
  return LEARNED_EXPERIMENTAL_ALGORITHM_KINDS.length;
}

export function learnedExperimentalAlgorithmCatalogSubset() {
  return Object.freeze(LEARNED_EXPERIMENTAL_ALGORITHM_KINDS.map(kind => ({ kind, definition: LEARNED_EXPERIMENTAL_ALGORITHM_DEFINITIONS[kind] })));
}

if (!LEARNED_EXPERIMENTAL_ALGORITHM_KINDS.every(kind => WORLDGEN45_ALGORITHM_KINDS.includes(kind))) {
  throw new Error("E10 Algorithm kindがWorldGen 4.5 catalogにありません");
}
