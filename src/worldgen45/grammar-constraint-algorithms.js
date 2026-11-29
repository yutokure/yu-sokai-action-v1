import { MOD3_LIMITS, WORLDGEN45_ALGORITHM_KINDS } from "../mods3/constants.js";
import { stableStringify } from "../mods3/hash.js";
import {
  createAlgorithmKernelRegistry,
  normalizeKernelFiniteParameter as finiteParameter,
  normalizeKernelIntegerParameter as integerParameter
} from "./algorithm-kernel-registry.js";
import { executeAlgorithmKernel } from "./algorithm-kernel-runtime.js";
import { normalizeWorldgen45Bounds } from "./canonical-window.js";
import { createTypedValue } from "./types.js";

const MAX_MEMORY_BYTES = 64 * 1024 * 1024;
const MAX_OUTPUT_CELLS = MOD3_LIMITS.worldgen45.maxOutputCells;
const MAX_SYMBOLS = 65_536;
const MAX_GRAMMAR_RULES = 128;
const MAX_GRAPH_POINTS = 4_096;
const MAX_GRAPH_EDGES = 8_192;
const MAX_FEATURE_ITEMS = 4_096;
const MAX_VARIABLES = 128;
const MAX_DOMAIN_VALUES = 32;
const MAX_CONSTRAINTS = 256;
const MAX_TILE_VALUES = 16;
const MAX_MODEL_BACKTRACKS = 100_000;
const MAX_MODEL_NODES = 1_000_000;
const MAX_MIXED_NODES = 1_000_000;
const MAX_MIXED_CANDIDATES = 100_000;

export const GRAMMAR_CONSTRAINT_ALGORITHM_KINDS = Object.freeze([
  "l-system",
  "stochastic-l-system",
  "graph-grammar",
  "shape-grammar",
  "constraint-satisfaction",
  "sat-style-constraint",
  "asp-style-constraint",
  "model-synthesis",
  "mixed-integer-repair"
]);
export const E6_ALGORITHM_KINDS = GRAMMAR_CONSTRAINT_ALGORITHM_KINDS;
const GRAMMAR_CONSTRAINT_KIND_SET = new Set(GRAMMAR_CONSTRAINT_ALGORITHM_KINDS);

const DIRECTIONS = Object.freeze([
  Object.freeze({ name: "north", dx: 0, dy: -1, opposite: "south" }),
  Object.freeze({ name: "east", dx: 1, dy: 0, opposite: "west" }),
  Object.freeze({ name: "south", dx: 0, dy: 1, opposite: "north" }),
  Object.freeze({ name: "west", dx: -1, dy: 0, opposite: "east" })
]);

const DEFAULT_LSYSTEM_RULES = Object.freeze({ A: "AB", B: "A" });
const DEFAULT_STOCHASTIC_RULES = Object.freeze({
  A: Object.freeze([
    Object.freeze({ successor: "AB", weight: 3 }),
    Object.freeze({ successor: "A", weight: 1 })
  ]),
  B: Object.freeze([{ successor: "A", weight: 1 }])
});

function isPlainObject(value) {
  if (!value || typeof value !== "object") return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function assertAllowedParams(params, allowed, path) {
  if (params !== undefined && !isPlainObject(params)) throw new Error(`${path}はparam objectが必要です`);
  for (const key of Object.keys(params || {})) {
    if (!allowed.includes(key)) throw new Error(`${path}.${key}は未対応のparamです`);
  }
}

function integerValue(value, fallback, minimum, maximum, path) {
  return integerParameter(value, fallback, minimum, maximum, path);
}

function finiteValue(value, fallback, minimum, maximum, path) {
  return finiteParameter(value, fallback, minimum, maximum, path);
}

function safeText(value, path, maximum = 64) {
  if (typeof value !== "string" || value.length < 1 || value.length > maximum) {
    throw new Error(`${path}には1〜${maximum}文字の文字列が必要です`);
  }
  return value;
}

function primitiveValue(value, path) {
  if (value === null || typeof value === "boolean" || typeof value === "string") return value;
  if (typeof value === "number" && Number.isFinite(value)) return value;
  throw new Error(`${path}には有限のprimitive値が必要です`);
}

function primitiveKey(value) {
  return stableStringify(value);
}

function memoryPlan(maxMemoryBytes, path, breakdown) {
  const normalized = {};
  let total = 0;
  for (const [key, value] of Object.entries(breakdown)) {
    if (!Number.isInteger(value) || value < 0) throw new Error(`${path}.${key}のmemory estimateが不正です`);
    normalized[key] = value;
    total += value;
  }
  if (total > maxMemoryBytes) throw new Error(`${path}のbounded memory予算を満たせません: ${total} > ${maxMemoryBytes}`);
  return Object.freeze({ total, breakdown: Object.freeze(normalized) });
}

function contextBounds(invocation, payload, path) {
  return normalizeWorldgen45Bounds(
    payload?.bounds ?? invocation.context?.bounds ?? invocation.bounds ?? { x: 0, y: 0, width: 1, height: 1 },
    path
  );
}

function typedInput(value, type, path) {
  if (!value || value.type !== type) throw new Error(`${path}には${type} typed inputが必要です`);
  if (!isPlainObject(value.value)) throw new Error(`${path}.valueにはpayload objectが必要です`);
  return value.value;
}

function outputMetadata(kind, canonicalStrategy, plan, metadata = {}) {
  return {
    algorithm: kind,
    canonicalStrategy,
    memoryEstimateBytes: plan.total,
    memoryBreakdown: plan.breakdown,
    ...metadata
  };
}

function gridOutput(kind, bounds, data, plan, metadata = {}) {
  return createTypedValue("tile-map", {
    ...outputMetadata(kind, "finite-single-window", plan, metadata),
    bounds,
    width: bounds.width,
    height: bounds.height,
    data
  });
}

function normalizeSequencePayload(value, path, fallbackBounds) {
  const payload = typedInput(value, "symbol-sequence", path);
  const rawSymbols = payload.symbols ?? payload.items;
  if (!Array.isArray(rawSymbols) || rawSymbols.length < 1 || rawSymbols.length > MAX_SYMBOLS) {
    throw new Error(`${path}.symbolsは1〜${MAX_SYMBOLS}件の配列が必要です`);
  }
  const symbols = rawSymbols.map((symbol, index) => safeText(symbol, `${path}.symbols[${index}]`));
  if (payload.count !== undefined && payload.count !== symbols.length) throw new Error(`${path}.countがsymbolsと一致しません`);
  return Object.freeze({
    bounds: normalizeWorldgen45Bounds(payload.bounds ?? fallbackBounds, `${path}.bounds`),
    symbols: Object.freeze(symbols),
    rules: payload.rules
  });
}

function successorTokens(value, path) {
  if (typeof value === "string") return Object.freeze([...value].map((symbol, index) => safeText(symbol, `${path}[${index}]`)));
  if (!Array.isArray(value) || value.length > MAX_SYMBOLS) throw new Error(`${path}は文字列またはsymbol配列が必要です`);
  const tokens = [];
  for (const [index, token] of value.entries()) {
    if (typeof token !== "string") throw new Error(`${path}[${index}]は文字列が必要です`);
    tokens.push(...[...token].map((symbol, symbolIndex) => safeText(symbol, `${path}[${index}][${symbolIndex}]`)));
  }
  return Object.freeze(tokens);
}

function normalizeDeterministicRules(rawRules, path) {
  if (!isPlainObject(rawRules)) throw new Error(`${path}はrule objectが必要です`);
  const keys = Object.keys(rawRules).sort();
  if (keys.length > MAX_GRAMMAR_RULES) throw new Error(`${path}は${MAX_GRAMMAR_RULES}件以下です`);
  const rules = new Map();
  for (const key of keys) {
    const symbol = safeText(key, `${path}.${key}`, 32);
    const raw = rawRules[key];
    const successor = raw && isPlainObject(raw) && Object.prototype.hasOwnProperty.call(raw, "successor")
      ? raw.successor
      : raw;
    rules.set(symbol, successorTokens(successor, `${path}.${key}`));
  }
  return rules;
}

function normalizeStochasticRules(rawRules, path) {
  if (!isPlainObject(rawRules)) throw new Error(`${path}はweighted rule objectが必要です`);
  const keys = Object.keys(rawRules).sort();
  if (keys.length > MAX_GRAMMAR_RULES) throw new Error(`${path}は${MAX_GRAMMAR_RULES}件以下です`);
  const rules = new Map();
  for (const key of keys) {
    safeText(key, `${path}.${key}`, 32);
    const raw = rawRules[key];
    const entries = Array.isArray(raw) ? raw : [raw];
    if (!entries.length) throw new Error(`${path}.${key}には1件以上のproductionが必要です`);
    const choices = entries.map((entry, index) => {
      const source = typeof entry === "string" || Array.isArray(entry) ? { successor: entry, weight: 1 } : entry;
      if (!isPlainObject(source)) throw new Error(`${path}.${key}[${index}]はproduction objectが必要です`);
      const weight = finiteValue(source.weight, 1, Number.MIN_VALUE, 1_000_000, `${path}.${key}[${index}].weight`);
      return Object.freeze({ successor: successorTokens(source.successor, `${path}.${key}[${index}].successor`), weight });
    });
    rules.set(key, Object.freeze(choices));
  }
  return rules;
}

function grammarGrowthEstimate(symbolCount, rules, iterations, maxSymbols, path) {
  let estimate = symbolCount;
  let maximumBranch = 1;
  for (const successor of rules.values()) {
    if (Array.isArray(successor)) {
      const branch = successor.length && successor[0]?.successor
        ? Math.max(...successor.map(choice => choice.successor.length), 1)
        : successor.length;
      maximumBranch = Math.max(maximumBranch, branch);
    } else maximumBranch = Math.max(maximumBranch, successor.length);
  }
  for (let step = 0; step < iterations; step++) {
    if (estimate > Math.floor(maxSymbols / maximumBranch)) {
      throw new Error(`${path}の展開結果がmaxSymbolsを超えます`);
    }
    estimate *= maximumBranch;
  }
  return estimate;
}

function runLSystem({ inputs, params, budget, context, maxMemoryBytes }) {
  assertAllowedParams(params, ["iterations", "maxSymbols", "rules"], "l-system.params");
  const source = normalizeSequencePayload(inputs.sequence, "l-system.sequence", context.bounds);
  const iterations = integerValue(params.iterations, 3, 0, 32, "l-system.params.iterations");
  const maxSymbols = integerValue(params.maxSymbols, MAX_SYMBOLS, 1, MAX_SYMBOLS, "l-system.params.maxSymbols");
  const rules = normalizeDeterministicRules(params.rules ?? source.rules ?? DEFAULT_LSYSTEM_RULES, "l-system.params.rules");
  const estimated = grammarGrowthEstimate(source.symbols.length, rules, iterations, maxSymbols, "l-system");
  budget.assertWithin("iterations", iterations);
  const plan = memoryPlan(maxMemoryBytes, "l-system.memory", {
    inputSymbols: source.symbols.length * 8,
    workingSymbols: estimated * 8,
    ruleTable: Math.max(1, rules.size) * 96,
    metadataSnapshot: 1_024
  });
  let symbols = [...source.symbols];
  let symbolsExpanded = 0;
  for (let step = 0; step < iterations; step++) {
    budget.consume("iterations");
    const next = [];
    for (const symbol of symbols) {
      const replacement = rules.get(symbol) ?? [symbol];
      symbolsExpanded += 1;
      next.push(...replacement);
      if (next.length > maxSymbols) throw new Error("l-systemの展開結果がmaxSymbolsを超えます");
    }
    symbols = next;
  }
  return {
    sequence: createTypedValue("symbol-sequence", {
      ...outputMetadata("l-system", "finite-single-window", plan, {
        grammarRule: "parallel-deterministic-production",
        ruleCount: rules.size,
        iterations,
        symbolsExpanded,
        count: symbols.length
      }),
      bounds: source.bounds,
      symbols
    })
  };
}

function chooseWeighted(choices, random) {
  const total = choices.reduce((sum, choice) => sum + choice.weight, 0);
  let cursor = random() * total;
  for (const choice of choices) {
    cursor -= choice.weight;
    if (cursor < 0) return choice;
  }
  return choices[choices.length - 1];
}

function runStochasticLSystem({ inputs, params, budget, context, random, maxMemoryBytes }) {
  assertAllowedParams(params, ["iterations", "maxSymbols", "rules"], "stochastic-l-system.params");
  const source = normalizeSequencePayload(inputs.sequence, "stochastic-l-system.sequence", context.bounds);
  const iterations = integerValue(params.iterations, 3, 0, 32, "stochastic-l-system.params.iterations");
  const maxSymbols = integerValue(params.maxSymbols, MAX_SYMBOLS, 1, MAX_SYMBOLS, "stochastic-l-system.params.maxSymbols");
  const rules = normalizeStochasticRules(params.rules ?? source.rules ?? DEFAULT_STOCHASTIC_RULES, "stochastic-l-system.params.rules");
  const estimated = grammarGrowthEstimate(source.symbols.length, rules, iterations, maxSymbols, "stochastic-l-system");
  budget.assertWithin("iterations", iterations);
  const plan = memoryPlan(maxMemoryBytes, "stochastic-l-system.memory", {
    inputSymbols: source.symbols.length * 8,
    workingSymbols: estimated * 8,
    weightedRuleTable: Math.max(1, rules.size) * 128,
    metadataSnapshot: 1_280
  });
  let symbols = [...source.symbols];
  let symbolsExpanded = 0;
  let randomDraws = 0;
  for (let step = 0; step < iterations; step++) {
    budget.consume("iterations");
    const next = [];
    for (const symbol of symbols) {
      const choices = rules.get(symbol) ?? Object.freeze([{ successor: Object.freeze([symbol]), weight: 1 }]);
      const choice = chooseWeighted(choices, random);
      randomDraws += 1;
      symbolsExpanded += 1;
      next.push(...choice.successor);
      if (next.length > maxSymbols) throw new Error("stochastic-l-systemの展開結果がmaxSymbolsを超えます");
    }
    symbols = next;
  }
  return {
    sequence: createTypedValue("symbol-sequence", {
      ...outputMetadata("stochastic-l-system", "finite-single-window", plan, {
        grammarRule: "weighted-stochastic-production",
        ruleCount: rules.size,
        iterations,
        symbolsExpanded,
        randomDraws,
        count: symbols.length
      }),
      bounds: source.bounds,
      symbols
    })
  };
}

function graphInput(value, path, fallbackBounds) {
  const payload = typedInput(value, "graph", path);
  const bounds = normalizeWorldgen45Bounds(payload.bounds ?? fallbackBounds, `${path}.bounds`);
  const rawPoints = payload.points;
  const rawEdges = payload.edges;
  if (!Array.isArray(rawPoints) || rawPoints.length > MAX_GRAPH_POINTS) throw new Error(`${path}.pointsは${MAX_GRAPH_POINTS}件以下の配列が必要です`);
  if (!Array.isArray(rawEdges) || rawEdges.length > MAX_GRAPH_EDGES) throw new Error(`${path}.edgesは${MAX_GRAPH_EDGES}件以下の配列が必要です`);
  const ids = new Set();
  const points = rawPoints.map((point, index) => {
    if (!isPlainObject(point)) throw new Error(`${path}.points[${index}]はobjectが必要です`);
    const x = Number(point.x), y = Number(point.y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error(`${path}.points[${index}]には有限のx/yが必要です`);
    const id = point.id === undefined ? `point-${index + 1}` : safeText(String(point.id), `${path}.points[${index}].id`);
    if (ids.has(id)) throw new Error(`${path}.pointsのIDが重複しています: ${id}`);
    ids.add(id);
    return { ...point, id, x, y };
  });
  const edges = rawEdges.map((edge, index) => {
    if (!isPlainObject(edge)) throw new Error(`${path}.edges[${index}]はobjectが必要です`);
    const from = Number(edge.from), to = Number(edge.to);
    if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to < 0 || from >= points.length || to >= points.length || from === to) {
      throw new Error(`${path}.edges[${index}]のendpointが不正です`);
    }
    return { ...edge, from, to, ...(edge.id === undefined ? {} : { id: safeText(String(edge.id), `${path}.edges[${index}].id`) }) };
  });
  const edgeIds = edges.filter(edge => edge.id !== undefined).map(edge => edge.id);
  if (new Set(edgeIds).size !== edgeIds.length) throw new Error(`${path}.edgesのIDが重複しています`);
  const triangles = Array.isArray(payload.triangles) ? payload.triangles.map((triangle, index) => {
    if (!Array.isArray(triangle) || triangle.length !== 3 || triangle.some(vertex => !Number.isInteger(vertex) || vertex < 0 || vertex >= points.length)) {
      throw new Error(`${path}.triangles[${index}]が不正です`);
    }
    return [...triangle];
  }) : [];
  return Object.freeze({ bounds, points, edges, triangles });
}

function edgeSort(left, right) {
  return left.from - right.from
    || left.to - right.to
    || String(left.id ?? "").localeCompare(String(right.id ?? ""));
}

function uniqueGeneratedId(baseValue, usedIds) {
  const base = String(baseValue);
  let candidate = base;
  let suffix = 2;
  while (usedIds.has(candidate)) candidate = `${base}-${suffix++}`;
  usedIds.add(candidate);
  return candidate;
}

function canonicalGraphOrder(points, edges, triangles) {
  const order = points.map((point, index) => ({ point, index }))
    .sort((left, right) => Number(left.point.x) - Number(right.point.x)
      || Number(left.point.y) - Number(right.point.y)
      || String(left.point.id).localeCompare(String(right.point.id))
      || left.index - right.index);
  const remap = new Map(order.map((entry, index) => [entry.index, index]));
  return {
    points: order.map(entry => entry.point),
    edges: edges.map(edge => ({ ...edge, from: remap.get(edge.from), to: remap.get(edge.to) })).sort(edgeSort),
    triangles: triangles.map(triangle => triangle.map(index => remap.get(index)))
  };
}

function runGraphGrammar({ inputs, params, budget, context, maxMemoryBytes, maxOutputCells }) {
  assertAllowedParams(params, ["steps", "rule", "maxPoints", "maxEdges"], "graph-grammar.params");
  const source = graphInput(inputs.graph, "graph-grammar.graph", context.bounds);
  const steps = integerValue(params.steps, 1, 0, 16, "graph-grammar.params.steps");
  const maxPoints = integerValue(params.maxPoints, MAX_GRAPH_POINTS, 1, MAX_GRAPH_POINTS, "graph-grammar.params.maxPoints");
  const maxEdges = integerValue(params.maxEdges, MAX_GRAPH_EDGES, 1, MAX_GRAPH_EDGES, "graph-grammar.params.maxEdges");
  const rule = String(params.rule ?? "subdivide-edges");
  if (rule !== "subdivide-edges") throw new Error(`graph-grammar.params.ruleが不正です: ${rule}`);
  let estimatedEdges = source.edges.length;
  for (let step = 0; step < steps; step++) {
    if (estimatedEdges > Math.floor(maxEdges / 2)) throw new Error("graph-grammarのedge数が上限を超えます");
    estimatedEdges *= 2;
  }
  const estimatedPoints = source.points.length + Math.max(0, estimatedEdges - source.edges.length);
  if (estimatedPoints > maxPoints) throw new Error("graph-grammarのpoint数が上限を超えます");
  budget.assertWithin("steps", steps);
  const plan = memoryPlan(Math.min(maxMemoryBytes, MAX_MEMORY_BYTES), "graph-grammar.memory", {
    inputPoints: source.points.length * 48,
    inputEdges: source.edges.length * 40,
    workingPoints: estimatedPoints * 48,
    workingEdges: estimatedEdges * 40,
    metadataSnapshot: 2_048
  });
  let points = source.points.map(point => ({ ...point }));
  let edges = source.edges.map(edge => ({ ...edge }));
  const pointIds = new Set(points.map(point => String(point.id)));
  const edgeIds = new Set(edges.filter(edge => edge.id !== undefined).map(edge => String(edge.id)));
  const rewriteCounts = [];
  for (let step = 0; step < steps; step++) {
    budget.consume("steps");
    const nextEdges = [];
    let inserted = 0;
    for (const edge of edges.slice().sort(edgeSort)) {
      if (edge.from === edge.to) {
        nextEdges.push({ ...edge });
        continue;
      }
      const from = points[edge.from], to = points[edge.to];
      const baseId = String(edge.id ?? `edge-${edge.from}-${edge.to}`);
      const pointId = uniqueGeneratedId(`${baseId}-mid-${step + 1}`, pointIds);
      const midpointIndex = points.length;
      points.push({ id: pointId, x: (from.x + to.x) / 2, y: (from.y + to.y) / 2, grammarParent: baseId });
      const firstId = uniqueGeneratedId(`${baseId}-a-${step + 1}`, edgeIds);
      const secondId = uniqueGeneratedId(`${baseId}-b-${step + 1}`, edgeIds);
      nextEdges.push({ id: firstId, from: edge.from, to: midpointIndex, ...(edge.weight === undefined ? {} : { weight: Number(edge.weight) / 2 }) });
      nextEdges.push({ id: secondId, from: midpointIndex, to: edge.to, ...(edge.weight === undefined ? {} : { weight: Number(edge.weight) / 2 }) });
      inserted += 1;
      if (points.length > maxPoints || nextEdges.length > maxEdges) throw new Error("graph-grammarの出力上限を超えます");
    }
    edges = nextEdges;
    rewriteCounts.push(inserted);
  }
  if (points.length > maxOutputCells || edges.length > maxOutputCells) throw new Error("graph-grammarの出力セル数が上限を超えます");
  const ordered = canonicalGraphOrder(points, edges, source.triangles);
  return {
    graph: createTypedValue("graph", {
      ...outputMetadata("graph-grammar", "finite-single-window", plan, {
        rewriteRule: rule,
        steps,
        rewriteCounts,
        pointCount: points.length,
        edgeCount: edges.length,
        triangleCount: source.triangles.length,
        triangleSemantics: "original-vertex-faces-preserved-during-edge-subdivision",
        cropPolicy: "full-item-containment"
      }),
      bounds: source.bounds,
      points: ordered.points,
      edges: ordered.edges,
      triangles: ordered.triangles
    })
  };
}

function featureGeometry(item, path) {
  const boundsValue = item?.bounds ?? item?.geometry?.bounds;
  if (boundsValue) return { kind: "rectangle", bounds: normalizeWorldgen45Bounds(boundsValue, `${path}.bounds`) };
  const pointsValue = item?.points ?? item?.geometry?.points;
  if (Array.isArray(pointsValue) && pointsValue.length > 0) {
    const points = pointsValue.map((point, index) => {
      const source = Array.isArray(point) ? { x: point[0], y: point[1] } : point;
      const x = Number(source?.x), y = Number(source?.y);
      if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error(`${path}.points[${index}]には有限座標が必要です`);
      return { x, y };
    });
    return { kind: "polyline", points };
  }
  const point = item?.point ?? item;
  const x = Number(point?.x), y = Number(point?.y);
  if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error(`${path}にはrectangle、points、またはx/yが必要です`);
  return { kind: "point", points: [{ x, y }] };
}

function geometryBounds(geometry) {
  if (geometry.bounds) return geometry.bounds;
  const minX = Math.floor(Math.min(...geometry.points.map(point => point.x)));
  const minY = Math.floor(Math.min(...geometry.points.map(point => point.y)));
  const maxX = Math.ceil(Math.max(...geometry.points.map(point => point.x)));
  const maxY = Math.ceil(Math.max(...geometry.points.map(point => point.y)));
  return { x: minX, y: minY, width: Math.max(1, maxX - minX + 1), height: Math.max(1, maxY - minY + 1) };
}

function featureInput(value, path, fallbackBounds) {
  const payload = typedInput(value, "feature-set", path);
  const bounds = normalizeWorldgen45Bounds(payload.bounds ?? fallbackBounds, `${path}.bounds`);
  if (!Array.isArray(payload.items) || payload.items.length > MAX_FEATURE_ITEMS) throw new Error(`${path}.itemsは${MAX_FEATURE_ITEMS}件以下の配列が必要です`);
  const ids = new Set();
  const items = payload.items.map((item, index) => {
    if (!isPlainObject(item)) throw new Error(`${path}.items[${index}]はobjectが必要です`);
    const id = item.id === undefined ? `feature-${index + 1}` : safeText(String(item.id), `${path}.items[${index}].id`);
    if (ids.has(id)) throw new Error(`${path}.itemsのIDが重複しています: ${id}`);
    ids.add(id);
    const geometry = featureGeometry(item, `${path}.items[${index}]`);
    return Object.freeze({ item: { ...item, id }, geometry, bounds: geometryBounds(geometry) });
  });
  return Object.freeze({ bounds, items });
}

function runShapeGrammar({ inputs, params, budget, context, maxMemoryBytes }) {
  assertAllowedParams(params, ["steps", "rule", "splitRatio", "maxFeatures"], "shape-grammar.params");
  const source = featureInput(inputs.features, "shape-grammar.features", context.bounds);
  const steps = integerValue(params.steps, 1, 0, 12, "shape-grammar.params.steps");
  const splitRatio = finiteValue(params.splitRatio, 0.5, 0.1, 0.9, "shape-grammar.params.splitRatio");
  const maxFeatures = integerValue(params.maxFeatures, MAX_FEATURE_ITEMS, 1, MAX_FEATURE_ITEMS, "shape-grammar.params.maxFeatures");
  const rule = String(params.rule ?? "split-longest-rectangle");
  if (rule !== "split-longest-rectangle") throw new Error(`shape-grammar.params.ruleが不正です: ${rule}`);
  let estimated = source.items.length;
  for (let step = 0; step < steps; step++) {
    if (estimated > Math.floor(maxFeatures / 2)) throw new Error("shape-grammarのfeature数が上限を超えます");
    estimated *= 2;
  }
  budget.assertWithin("steps", steps);
  const plan = memoryPlan(maxMemoryBytes, "shape-grammar.memory", {
    inputFeatures: source.items.length * 96,
    workingFeatures: estimated * 112,
    rewriteStack: Math.max(1, steps) * 256,
    metadataSnapshot: 2_048
  });
  let items = source.items.map(entry => ({ ...entry.item }));
  const featureIds = new Set(items.map(item => String(item.id)));
  const rewriteCounts = [];
  for (let step = 0; step < steps; step++) {
    budget.consume("steps");
    const next = [];
    let splits = 0;
    for (const [index, item] of items.entries()) {
      const geometry = featureGeometry(item, `shape-grammar.items[${index}]`);
      const bounds = geometry.bounds;
      if (!bounds || (bounds.width < 2 && bounds.height < 2)) {
        next.push(item);
        continue;
      }
      const horizontal = bounds.width >= bounds.height;
      const size = horizontal ? bounds.width : bounds.height;
      const split = Math.max(1, Math.min(size - 1, Math.round(size * splitRatio)));
      const firstBounds = horizontal
        ? { x: bounds.x, y: bounds.y, width: split, height: bounds.height }
        : { x: bounds.x, y: bounds.y, width: bounds.width, height: split };
      const secondBounds = horizontal
        ? { x: bounds.x + split, y: bounds.y, width: bounds.width - split, height: bounds.height }
        : { x: bounds.x, y: bounds.y + split, width: bounds.width, height: bounds.height - split };
      const baseId = String(item.id ?? `feature-${index + 1}`);
      next.push({ ...item, id: uniqueGeneratedId(`${baseId}/0`, featureIds), shape: "rectangle", bounds: firstBounds, grammarParent: baseId, grammarStep: step + 1 });
      next.push({ ...item, id: uniqueGeneratedId(`${baseId}/1`, featureIds), shape: "rectangle", bounds: secondBounds, grammarParent: baseId, grammarStep: step + 1 });
      splits += 1;
    }
    if (next.length > maxFeatures) throw new Error("shape-grammarの出力feature数が上限を超えます");
    items = next;
    rewriteCounts.push(splits);
  }
  return {
    features: createTypedValue("feature-set", {
      ...outputMetadata("shape-grammar", "finite-single-window", plan, {
        rewriteRule: rule,
        steps,
        rewriteCounts,
        count: items.length,
        cropPolicy: "full-item-containment"
      }),
      bounds: source.bounds,
      items
    })
  };
}

const CONSTRAINT_TYPES = new Set([
  "not-equal", "equal", "all-different", "allowed", "not-allowed",
  "sum-equals", "sum-less-equal", "sum-greater-equal"
]);

function normalizeVariables(payload, path, { integerOnly = false } = {}) {
  if (!Array.isArray(payload?.variables) || payload.variables.length < 1 || payload.variables.length > MAX_VARIABLES) {
    throw new Error(`${path}.variablesは1〜${MAX_VARIABLES}件の配列が必要です`);
  }
  const ids = new Set();
  return payload.variables.map((variable, index) => {
    if (!isPlainObject(variable)) throw new Error(`${path}.variables[${index}]はobjectが必要です`);
    const id = safeText(String(variable.id ?? ""), `${path}.variables[${index}].id`);
    if (!/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(id)) throw new Error(`${path}.variables[${index}].idが不正です`);
    if (ids.has(id)) throw new Error(`${path}.variablesのIDが重複しています: ${id}`);
    ids.add(id);
    if (!Array.isArray(variable.domain) || variable.domain.length < 1 || variable.domain.length > MAX_DOMAIN_VALUES) {
      throw new Error(`${path}.variables[${index}].domainは1〜${MAX_DOMAIN_VALUES}件の配列が必要です`);
    }
    const domain = variable.domain.map((value, valueIndex) => {
      const normalized = primitiveValue(value, `${path}.variables[${index}].domain[${valueIndex}]`);
      if (integerOnly && (!Number.isInteger(normalized) || typeof normalized !== "number")) {
        throw new Error(`${path}.variables[${index}].domain[${valueIndex}]には整数が必要です`);
      }
      return normalized;
    });
    const domainKeys = new Set(domain.map(primitiveKey));
    if (domainKeys.size !== domain.length) throw new Error(`${path}.variables[${index}].domainに重複値があります`);
    const result = {
      id,
      domain: [...domain],
      ...(variable.value === undefined ? {} : { value: primitiveValue(variable.value, `${path}.variables[${index}].value`) }),
      ...(variable.index === undefined ? {} : { index: integerValue(variable.index, 0, 0, MAX_OUTPUT_CELLS - 1, `${path}.variables[${index}].index`) }),
      ...(variable.x === undefined ? {} : { x: integerValue(variable.x, 0, -1_000_000_000, 1_000_000_000, `${path}.variables[${index}].x`) }),
      ...(variable.y === undefined ? {} : { y: integerValue(variable.y, 0, -1_000_000_000, 1_000_000_000, `${path}.variables[${index}].y`) })
    };
    if (result.value !== undefined && !domainKeys.has(primitiveKey(result.value))) throw new Error(`${path}.variables[${index}].valueがdomainにありません`);
    return Object.freeze(result);
  });
}

function constraintVariables(raw, path) {
  const values = raw.variables ?? (raw.variable === undefined ? [] : [raw.variable]);
  if (!Array.isArray(values) || values.length < 1 || values.length > MAX_VARIABLES) throw new Error(`${path}.variablesが不正です`);
  return values.map((value, index) => safeText(String(value), `${path}.variables[${index}]`));
}

function assertConstraintArity(type, count, hasLiteralValue, path) {
  const expected = type === "equal" && hasLiteralValue
    ? "exactly 1 variable with a literal value"
    : type === "equal"
      ? "exactly 2 variables"
      : type === "not-equal"
        ? "exactly 2 variables"
        : type === "allowed" || type === "not-allowed"
          ? "exactly 1 variable"
          : type === "all-different"
            ? "at least 2 variables"
            : "at least 1 variable";
  const valid = type === "equal"
    ? (hasLiteralValue ? count === 1 : count === 2)
    : type === "not-equal"
      ? count === 2
      : type === "allowed" || type === "not-allowed"
        ? count === 1
        : type === "all-different"
          ? count >= 2
          : count >= 1;
  if (!valid) throw new Error(`${path}.variablesには${expected}が必要です`);
}

function normalizeConstraints(rawConstraints, variables, path) {
  if (!Array.isArray(rawConstraints) || rawConstraints.length > MAX_CONSTRAINTS) throw new Error(`${path}は${MAX_CONSTRAINTS}件以下の配列が必要です`);
  const ids = new Set();
  const variablesById = new Map(variables.map(variable => [variable.id, variable]));
  const variableSet = new Set(variablesById.keys());
  return rawConstraints.map((raw, index) => {
    if (!isPlainObject(raw)) throw new Error(`${path}[${index}]はobjectが必要です`);
    const constraintPath = `${path}[${index}]`;
    const type = String(raw.type ?? raw.kind ?? "");
    if (!CONSTRAINT_TYPES.has(type)) throw new Error(`${constraintPath}.typeが不正です: ${type}`);
    const id = raw.id === undefined ? `constraint-${index + 1}` : safeText(String(raw.id), `${constraintPath}.id`);
    if (ids.has(id)) throw new Error(`${path}のIDが重複しています: ${id}`);
    ids.add(id);
    const refs = constraintVariables(raw, constraintPath);
    if (refs.some(variable => !variableSet.has(variable))) throw new Error(`${constraintPath}が未定義variableを参照しています`);
    const hasLiteralValue = raw.value !== undefined;
    assertConstraintArity(type, refs.length, hasLiteralValue, constraintPath);
    const result = { id, type, variables: refs };
    if (["equal", "allowed", "not-allowed"].includes(type) && raw.value !== undefined) result.value = primitiveValue(raw.value, `${constraintPath}.value`);
    if (["allowed", "not-allowed"].includes(type)) {
      const values = raw.values ?? (raw.value === undefined ? undefined : [raw.value]);
      if (!Array.isArray(values) || values.length < 1 || values.length > MAX_DOMAIN_VALUES) throw new Error(`${constraintPath}.valuesが不正です`);
      result.values = values.map((value, valueIndex) => primitiveValue(value, `${constraintPath}.values[${valueIndex}]`));
    }
    if (["sum-equals", "sum-less-equal", "sum-greater-equal"].includes(type)) {
      if (typeof raw.target !== "number" || !Number.isFinite(raw.target)) {
        throw new Error(`${constraintPath}.targetには有限のnumberが必要です`);
      }
      for (const variableId of refs) {
        const variable = variablesById.get(variableId);
        if (variable.domain.some(value => typeof value !== "number" || !Number.isFinite(value))) {
          throw new Error(`${constraintPath}が参照する${variableId}のdomainには有限numberだけを指定してください`);
        }
        if (variable.value !== undefined && (typeof variable.value !== "number" || !Number.isFinite(variable.value))) {
          throw new Error(`${constraintPath}が参照する${variableId}.valueには有限numberが必要です`);
        }
      }
      result.target = raw.target;
    }
    return Object.freeze(result);
  });
}

function constraintDomainInput(value, path, fallbackBounds, { integerOnly = false } = {}) {
  const payload = typedInput(value, "constraint-domain", path);
  const variables = normalizeVariables(payload, path, { integerOnly });
  const constraints = normalizeConstraints(payload.constraints ?? [], variables, `${path}.constraints`);
  return Object.freeze({
    bounds: normalizeWorldgen45Bounds(payload.bounds ?? fallbackBounds, `${path}.bounds`),
    variables,
    constraints,
    payload
  });
}

function domainMap(variables) {
  return new Map(variables.map(variable => [
    variable.id,
    variable.value === undefined
      ? [...variable.domain]
      : variable.domain.filter(value => primitiveKey(value) === primitiveKey(variable.value))
  ]));
}

function sortedValues(values) {
  return values.slice().sort((left, right) => primitiveKey(left).localeCompare(primitiveKey(right)));
}

function assignmentMapFromDomains(domains) {
  const assignment = new Map();
  for (const [id, values] of domains) if (values.length === 1) assignment.set(id, values[0]);
  return assignment;
}

function domainMinMax(values) {
  const numbers = values.filter(value => typeof value === "number" && Number.isFinite(value));
  if (numbers.length !== values.length) return null;
  return { min: Math.min(...numbers), max: Math.max(...numbers) };
}

function constraintFeasible(constraint, domains, assignment) {
  const values = constraint.variables.map(variable => assignment.get(variable));
  if (constraint.type === "equal") {
    if (constraint.value !== undefined) return values[0] === undefined || primitiveKey(values[0]) === primitiveKey(constraint.value);
    if (values.every(value => value !== undefined)) return primitiveKey(values[0]) === primitiveKey(values[1]);
    if (constraint.variables.length === 2) {
      const [left, right] = constraint.variables.map(variable => domains.get(variable));
      if (left && right) return left.some(value => right.some(candidate => primitiveKey(value) === primitiveKey(candidate)));
    }
    return true;
  }
  if (constraint.type === "not-equal") {
    if (values.some(value => value === undefined)) return true;
    return new Set(values.map(primitiveKey)).size === values.length;
  }
  if (constraint.type === "all-different") {
    const assigned = values.filter(value => value !== undefined).map(primitiveKey);
    return new Set(assigned).size === assigned.length;
  }
  if (constraint.type === "allowed" || constraint.type === "not-allowed") {
    const allowed = new Set((constraint.values || []).map(primitiveKey));
    if (values[0] === undefined) return true;
    return constraint.type === "allowed" ? allowed.has(primitiveKey(values[0])) : !allowed.has(primitiveKey(values[0]));
  }
  const ranges = constraint.variables.map(variable => {
    const assignedValue = assignment.get(variable);
    if (assignedValue !== undefined) return { min: Number(assignedValue), max: Number(assignedValue) };
    return domainMinMax(domains.get(variable) || []);
  });
  if (ranges.some(range => !range || !Number.isFinite(range.min) || !Number.isFinite(range.max))) return false;
  const sumMin = ranges.reduce((sum, range) => sum + range.min, 0);
  const sumMax = ranges.reduce((sum, range) => sum + range.max, 0);
  if (constraint.type === "sum-equals") return constraint.target >= sumMin && constraint.target <= sumMax;
  if (constraint.type === "sum-less-equal") return sumMin <= constraint.target;
  if (constraint.type === "sum-greater-equal") return sumMax >= constraint.target;
  return true;
}

function allConstraintsFeasible(constraints, domains, assignment) {
  return constraints.every(constraint => constraintFeasible(constraint, domains, assignment));
}

function restrictDomain(domains, id, predicate) {
  const current = domains.get(id) || [];
  const next = current.filter(predicate);
  if (!next.length) return null;
  domains.set(id, next);
  return next.length !== current.length;
}

function propagateConstraintDomains(domains, variables, constraints) {
  let changed = true;
  let rounds = 0;
  while (changed) {
    changed = false;
    rounds += 1;
    if (rounds > MAX_VARIABLES + MAX_CONSTRAINTS) return { ok: false, rounds };
    if ([...domains.values()].some(values => values.length === 0)) return { ok: false, rounds };
    const assignment = assignmentMapFromDomains(domains);
    for (const constraint of constraints) {
      if (constraint.type === "equal" && constraint.value !== undefined) {
        const result = restrictDomain(domains, constraint.variables[0], value => primitiveKey(value) === primitiveKey(constraint.value));
        if (result === null) return { ok: false, rounds };
        changed ||= result;
      } else if (constraint.type === "equal" && constraint.variables.length === 2) {
        const [leftId, rightId] = constraint.variables;
        const rightKeys = new Set((domains.get(rightId) || []).map(primitiveKey));
        const leftKeys = new Set((domains.get(leftId) || []).map(primitiveKey));
        const leftChanged = restrictDomain(domains, leftId, value => rightKeys.has(primitiveKey(value)));
        const rightChanged = restrictDomain(domains, rightId, value => leftKeys.has(primitiveKey(value)));
        if (leftChanged === null || rightChanged === null) return { ok: false, rounds };
        changed ||= leftChanged || rightChanged;
      } else if (constraint.type === "allowed" || constraint.type === "not-allowed") {
        const allowed = new Set((constraint.values || []).map(primitiveKey));
        const result = restrictDomain(domains, constraint.variables[0], value => constraint.type === "allowed"
          ? allowed.has(primitiveKey(value))
          : !allowed.has(primitiveKey(value)));
        if (result === null) return { ok: false, rounds };
        changed ||= result;
      } else if (constraint.type === "all-different") {
        const singleton = new Set();
        for (const id of constraint.variables) {
          const values = domains.get(id) || [];
          if (values.length === 1) {
            const key = primitiveKey(values[0]);
            if (singleton.has(key)) return { ok: false, rounds };
            singleton.add(key);
          }
        }
        for (const id of constraint.variables) {
          const values = domains.get(id) || [];
          if (values.length > 1) {
            const result = restrictDomain(domains, id, value => !singleton.has(primitiveKey(value)));
            if (result === null) return { ok: false, rounds };
            changed ||= result;
          }
        }
      } else if (constraint.type === "sum-equals") {
        const unknown = constraint.variables.filter(id => !assignment.has(id));
        if (unknown.length === 1) {
          const knownSum = constraint.variables.filter(id => assignment.has(id)).reduce((sum, id) => sum + Number(assignment.get(id)), 0);
          const wanted = constraint.target - knownSum;
          const result = restrictDomain(domains, unknown[0], value => Number(value) === wanted);
          if (result === null) return { ok: false, rounds };
          changed ||= result;
        }
      }
      if (!allConstraintsFeasible(constraints, domains, assignmentMapFromDomains(domains))) return { ok: false, rounds };
    }
  }
  return { ok: allConstraintsFeasible(constraints, domains, assignmentMapFromDomains(domains)), rounds };
}

function solveConstraintDomain(variables, constraints, budget) {
  const search = domains => {
    const propagated = propagateConstraintDomains(domains, variables, constraints);
    if (!propagated.ok) return null;
    let selected = null;
    for (const variable of variables) {
      const values = domains.get(variable.id) || [];
      if (values.length > 1 && (!selected || values.length < selected.values.length || (values.length === selected.values.length && variable.id < selected.variable.id))) {
        selected = { variable, values };
      }
    }
    if (!selected) {
      const assignment = assignmentMapFromDomains(domains);
      return allConstraintsFeasible(constraints, domains, assignment) ? assignment : null;
    }
    for (const value of sortedValues(selected.values)) {
      budget.consume("backtracks");
      const next = new Map([...domains].map(([id, domain]) => [id, [...domain]]));
      next.set(selected.variable.id, [value]);
      const solved = search(next);
      if (solved) return solved;
    }
    return null;
  };
  return search(domainMap(variables));
}

function assignmentsPayload(variables, assignment) {
  return variables.map(variable => ({ id: variable.id, value: assignment.get(variable.id) }));
}

function constraintOutput(bounds, variables, constraints, assignments, metadata) {
  return createTypedValue("constraint-domain", {
    ...metadata,
    bounds,
    variables: variables.map(variable => ({
      id: variable.id,
      domain: variable.domain,
      value: assignments.find(assignment => assignment.id === variable.id)?.value
    })),
    constraints,
    assignments,
    count: variables.length
  });
}

function runConstraintSatisfaction({ inputs, params, budget, context, maxMemoryBytes }) {
  assertAllowedParams(params, ["maxVariables"], "constraint-satisfaction.params");
  const source = constraintDomainInput(inputs.domain, "constraint-satisfaction.domain", context.bounds);
  const maxVariables = integerValue(params.maxVariables, MAX_VARIABLES, 1, MAX_VARIABLES, "constraint-satisfaction.params.maxVariables");
  if (source.variables.length > maxVariables) throw new Error("constraint-satisfactionのvariable数が上限を超えています");
  const estimatedMemory = source.variables.reduce((sum, variable) => sum + variable.domain.length * 16, 0);
  const plan = memoryPlan(maxMemoryBytes, "constraint-satisfaction.memory", {
    domains: estimatedMemory,
    propagationState: source.constraints.length * 48,
    searchStack: source.variables.length * 64,
    metadataSnapshot: 2_048
  });
  budget.assertWithin("backtracks", 1);
  const assignment = solveConstraintDomain(source.variables, source.constraints, budget);
  if (!assignment) throw new Error("constraint-satisfactionの有限domainに解がありません");
  const assignments = assignmentsPayload(source.variables, assignment);
  return {
    domain: constraintOutput(source.bounds, source.variables, source.constraints, assignments, outputMetadata(
      "constraint-satisfaction",
      "finite-single-window",
      plan,
      {
        solveRule: "deterministic-domain-propagation-backtracking",
        solved: true,
        propagation: "singleton-equality-all-different",
        backtrackCount: budget.snapshot().usage.backtracks
      }
    ))
  };
}

function booleanDomainInput(value, path, fallbackBounds) {
  const payload = typedInput(value, "constraint-domain", path);
  const variables = normalizeVariables(payload, path);
  for (const variable of variables) {
    if (variable.domain.some(value => typeof value !== "boolean")) throw new Error(`${path}.${variable.id}はboolean domainが必要です`);
  }
  return Object.freeze({
    bounds: normalizeWorldgen45Bounds(payload.bounds ?? fallbackBounds, `${path}.bounds`),
    variables,
    payload
  });
}

function normalizeLiteral(raw, path, variableSet) {
  if (!isPlainObject(raw)) throw new Error(`${path}はliteral objectが必要です`);
  const variable = safeText(String(raw.variable ?? raw.id ?? ""), `${path}.variable`);
  if (!variableSet.has(variable)) throw new Error(`${path}.variableが未定義です: ${variable}`);
  const negated = raw.negated === true || raw.not === true;
  if (raw.value !== undefined && typeof raw.value !== "boolean") throw new Error(`${path}.valueにはbooleanが必要です`);
  const value = raw.value === undefined ? !negated : raw.value !== negated;
  return Object.freeze({ variable, value });
}

function normalizeClauses(payload, variables, path) {
  const rawClauses = payload.clauses ?? (Array.isArray(payload.constraints)
    ? payload.constraints.filter(constraint => constraint?.type === "clause" || constraint?.kind === "clause")
    : []);
  if (!Array.isArray(rawClauses) || rawClauses.length > MAX_CONSTRAINTS) throw new Error(`${path}は${MAX_CONSTRAINTS}件以下の配列が必要です`);
  const variableSet = new Set(variables.map(variable => variable.id));
  return rawClauses.map((raw, index) => {
    const literals = Array.isArray(raw) ? raw : raw?.literals;
    if (!Array.isArray(literals) || literals.length < 1 || literals.length > MAX_VARIABLES) throw new Error(`${path}[${index}].literalsが不正です`);
    return Object.freeze(literals.map((literal, literalIndex) => normalizeLiteral(literal, `${path}[${index}].literals[${literalIndex}]`, variableSet)));
  });
}

function clauseStatus(clause, assignment) {
  const unknown = [];
  for (const literal of clause) {
    const assigned = assignment.get(literal.variable);
    if (assigned === undefined) unknown.push(literal);
    else if (assigned === literal.value) return { satisfied: true, unknown: [] };
  }
  return { satisfied: false, unknown };
}

function solveSat(variables, clauses, budget, preferredValue) {
  const initial = new Map();
  for (const variable of variables) if (variable.value !== undefined) initial.set(variable.id, variable.value);
  const search = assignment => {
    let changed = true;
    let unitPropagations = 0;
    while (changed) {
      changed = false;
      for (const clause of clauses) {
        const status = clauseStatus(clause, assignment);
        if (status.satisfied) continue;
        if (status.unknown.length === 0) return null;
        if (status.unknown.length === 1) {
          const literal = status.unknown[0];
          const current = assignment.get(literal.variable);
          if (current !== undefined && current !== literal.value) return null;
          if (current === undefined) {
            assignment.set(literal.variable, literal.value);
            unitPropagations += 1;
            changed = true;
          }
        }
      }
    }
    const unsatisfied = clauses.filter(clause => !clauseStatus(clause, assignment).satisfied);
    if (!unsatisfied.length) {
      for (const variable of variables) {
        if (!assignment.has(variable.id)) assignment.set(variable.id, preferredValue ? true : false);
      }
      return { assignment, unitPropagations };
    }
    const occurrence = new Map(variables.map(variable => [variable.id, 0]));
    for (const clause of unsatisfied) for (const literal of clause) if (!assignment.has(literal.variable)) occurrence.set(literal.variable, occurrence.get(literal.variable) + 1);
    const candidates = variables.filter(variable => !assignment.has(variable.id)).sort((left, right) => occurrence.get(right.id) - occurrence.get(left.id) || left.id.localeCompare(right.id));
    const selected = candidates[0];
    if (!selected) return null;
    const choices = preferredValue ? [true, false] : [false, true];
    for (const choice of choices) {
      budget.consume("decisions");
      const next = new Map(assignment);
      next.set(selected.id, choice);
      const solved = search(next);
      if (solved) return solved;
    }
    return null;
  };
  return search(initial);
}

function runSatStyleConstraint({ inputs, params, budget, context, maxMemoryBytes }) {
  assertAllowedParams(params, ["maxVariables", "preferredValue"], "sat-style-constraint.params");
  const source = booleanDomainInput(inputs.domain, "sat-style-constraint.domain", context.bounds);
  const maxVariables = integerValue(params.maxVariables, MAX_VARIABLES, 1, MAX_VARIABLES, "sat-style-constraint.params.maxVariables");
  if (source.variables.length > maxVariables) throw new Error("sat-style-constraintのvariable数が上限を超えています");
  const clauses = normalizeClauses(source.payload, source.variables, "sat-style-constraint.domain.clauses");
  const plan = memoryPlan(maxMemoryBytes, "sat-style-constraint.memory", {
    booleanDomains: source.variables.length * 32,
    clauses: clauses.reduce((sum, clause) => sum + clause.length * 32, 0),
    decisionStack: source.variables.length * 64,
    metadataSnapshot: 2_048
  });
  budget.assertWithin("decisions", 1);
  const solved = solveSat(source.variables, clauses, budget, params.preferredValue !== false);
  if (!solved) throw new Error("sat-style-constraintのclause集合に解がありません");
  const assignments = source.variables.map(variable => ({ id: variable.id, value: solved.assignment.get(variable.id) }));
  return {
    domain: constraintOutput(source.bounds, source.variables, clauses.map((clause, index) => ({ id: `clause-${index + 1}`, type: "clause", literals: clause })), assignments, outputMetadata(
      "sat-style-constraint",
      "finite-single-window",
      plan,
      {
        solveRule: "dpll-unit-propagation",
        solved: true,
        clauseCount: clauses.length,
        unitPropagationCount: solved.unitPropagations,
        decisionCount: budget.snapshot().usage.decisions
      }
    ))
  };
}

function normalizeAspLiteral(raw, path, variableSet, { allowNegated = true } = {}) {
  if (!isPlainObject(raw)) throw new Error(`${path}はliteral objectが必要です`);
  const variable = safeText(String(raw.variable ?? raw.id ?? ""), `${path}.variable`);
  if (!variableSet.has(variable)) throw new Error(`${path}.variableが未定義です: ${variable}`);
  const value = primitiveValue(raw.value, `${path}.value`);
  const negated = raw.negated === true || raw.not === true;
  if (!allowNegated && negated) throw new Error(`${path}のheadはpositive literalだけを許可します`);
  return Object.freeze({ variable, value, negated });
}

function normalizeAspProgram(payload, variables, path) {
  const variableSet = new Set(variables.map(variable => variable.id));
  const rawFacts = Array.isArray(payload.facts) ? payload.facts : [];
  const facts = rawFacts.map((fact, index) => normalizeAspLiteral(fact, `${path}.facts[${index}]`, variableSet, { allowNegated: false }));
  const rawRules = Array.isArray(payload.rules) ? payload.rules : [];
  if (rawRules.length > MAX_CONSTRAINTS) throw new Error(`${path}.rulesは${MAX_CONSTRAINTS}件以下です`);
  const rules = rawRules.map((rule, index) => {
    if (!isPlainObject(rule)) throw new Error(`${path}.rules[${index}]はobjectが必要です`);
    const head = normalizeAspLiteral(rule.head, `${path}.rules[${index}].head`, variableSet, { allowNegated: false });
    const bodyRaw = rule.body ?? rule.literals ?? [];
    if (!Array.isArray(bodyRaw) || bodyRaw.length > MAX_VARIABLES) throw new Error(`${path}.rules[${index}].bodyが不正です`);
    const body = bodyRaw.map((literal, literalIndex) => normalizeAspLiteral(literal, `${path}.rules[${index}].body[${literalIndex}]`, variableSet));
    return Object.freeze({ id: String(rule.id ?? `rule-${index + 1}`), head, body });
  });
  const rawIntegrity = payload.integrityConstraints ?? (Array.isArray(payload.constraints)
    ? payload.constraints.filter(constraint => Array.isArray(constraint?.body) || Array.isArray(constraint?.literals))
    : []);
  if (!Array.isArray(rawIntegrity) || rawIntegrity.length > MAX_CONSTRAINTS) throw new Error(`${path}.integrityConstraintsが不正です`);
  const integrityConstraints = rawIntegrity.map((constraint, index) => {
    const bodyRaw = Array.isArray(constraint) ? constraint : constraint.body ?? constraint.literals;
    if (!Array.isArray(bodyRaw)) throw new Error(`${path}.integrityConstraints[${index}]が不正です`);
    return Object.freeze(bodyRaw.map((literal, literalIndex) => normalizeAspLiteral(literal, `${path}.integrityConstraints[${index}][${literalIndex}]`, variableSet)));
  });
  return Object.freeze({ facts, rules, integrityConstraints });
}

function assertAspProgramValues(variables, program, path) {
  const domains = new Map(variables.map(variable => [variable.id, new Set(variable.domain.map(primitiveKey))]));
  const check = (literal, literalPath) => {
    if (!domains.get(literal.variable)?.has(primitiveKey(literal.value))) {
      throw new Error(`${literalPath}.valueがvariable domainにありません`);
    }
  };
  program.facts.forEach((literal, index) => check(literal, `${path}.facts[${index}]`));
  program.rules.forEach((rule, index) => {
    check(rule.head, `${path}.rules[${index}].head`);
    rule.body.forEach((literal, literalIndex) => check(literal, `${path}.rules[${index}].body[${literalIndex}]`));
  });
  program.integrityConstraints.forEach((body, index) => body.forEach((literal, literalIndex) => {
    check(literal, `${path}.integrityConstraints[${index}][${literalIndex}]`);
  }));
}

function aspLiteralHolds(literal, assignment) {
  const value = assignment.get(literal.variable);
  if (value === undefined) return undefined;
  const equal = primitiveKey(value) === primitiveKey(literal.value);
  return literal.negated ? !equal : equal;
}

function aspBodyStatus(body, assignment) {
  let unknown = false;
  for (const literal of body) {
    const result = aspLiteralHolds(literal, assignment);
    if (result === false) return false;
    if (result === undefined) unknown = true;
  }
  return unknown ? undefined : true;
}

function solveAsp(variables, program, budget) {
  const search = assignment => {
    let changed = true;
    let rounds = 0;
    while (changed) {
      changed = false;
      rounds += 1;
      for (const fact of program.facts) {
        const current = assignment.get(fact.variable);
        if (current !== undefined && primitiveKey(current) !== primitiveKey(fact.value)) return null;
        if (current === undefined) {
          assignment.set(fact.variable, fact.value);
          changed = true;
        }
      }
      for (const rule of program.rules) {
        budget.consume("grounding");
        if (aspBodyStatus(rule.body, assignment) !== true) continue;
        const current = assignment.get(rule.head.variable);
        if (current !== undefined && primitiveKey(current) !== primitiveKey(rule.head.value)) return null;
        if (current === undefined) {
          assignment.set(rule.head.variable, rule.head.value);
          changed = true;
        }
      }
      if (rounds > variables.length + program.rules.length + 1) throw new Error("asp-style-constraintのrule closureが上限を超えました");
    }
    if (program.integrityConstraints.some(body => aspBodyStatus(body, assignment) === true)) return null;
    const selected = variables.find(variable => !assignment.has(variable.id));
    if (!selected) return assignment;
    for (const value of sortedValues(selected.domain)) {
      budget.consume("grounding");
      const next = new Map(assignment);
      next.set(selected.id, value);
      const solved = search(next);
      if (solved) return solved;
    }
    return null;
  };
  return search(new Map(variables
    .filter(variable => variable.value !== undefined)
    .map(variable => [variable.id, variable.value])));
}

function runAspStyleConstraint({ inputs, params, budget, context, maxMemoryBytes }) {
  assertAllowedParams(params, ["maxVariables"], "asp-style-constraint.params");
  const payload = typedInput(inputs.domain, "constraint-domain", "asp-style-constraint.domain");
  const variables = normalizeVariables(payload, "asp-style-constraint.domain");
  const maxVariables = integerValue(params.maxVariables, MAX_VARIABLES, 1, MAX_VARIABLES, "asp-style-constraint.params.maxVariables");
  if (variables.length > maxVariables) throw new Error("asp-style-constraintのvariable数が上限を超えています");
  const program = normalizeAspProgram(payload, variables, "asp-style-constraint.domain");
  assertAspProgramValues(variables, program, "asp-style-constraint.domain");
  const estimatedGroundings = Math.max(1, (program.rules.length + program.integrityConstraints.length + program.facts.length) * (variables.length + 1));
  budget.assertWithin("grounding", estimatedGroundings);
  const plan = memoryPlan(maxMemoryBytes, "asp-style-constraint.memory", {
    domains: variables.reduce((sum, variable) => sum + variable.domain.length * 16, 0),
    groundedRules: estimatedGroundings * 24,
    answerSetStack: variables.length * 64,
    metadataSnapshot: 2_048
  });
  const assignment = solveAsp(variables, program, budget);
  if (!assignment) throw new Error("asp-style-constraintのanswer setが見つかりません");
  const assignments = assignmentsPayload(variables, assignment);
  return {
    domain: constraintOutput(
      normalizeWorldgen45Bounds(payload.bounds ?? context.bounds, "asp-style-constraint.domain.bounds"),
      variables,
      [],
      assignments,
      outputMetadata("asp-style-constraint", "finite-single-window", plan, {
        solveRule: "finite-grounding-forward-closure",
        answerSetLike: true,
        aspStyleSubset: true,
        stableModelSemantics: false,
        semanticModel: "finite-forward-closure-with-integrity-constraints",
        negation: "explicit-finite-predicate-negation",
        factCount: program.facts.length,
        ruleCount: program.rules.length,
        integrityConstraintCount: program.integrityConstraints.length,
        groundingCount: budget.snapshot().usage.grounding
      })
    )
  };
}

function normalizeTileDomain(value, path, fallbackBounds, params) {
  const payload = typedInput(value, "tile-domain", path);
  const bounds = normalizeWorldgen45Bounds(payload.bounds ?? fallbackBounds, `${path}.bounds`);
  const cells = bounds.width * bounds.height;
  const rawTiles = params.tiles ?? payload.tiles ?? [0, 1];
  if (!Array.isArray(rawTiles) || rawTiles.length < 1 || rawTiles.length > MAX_TILE_VALUES) throw new Error(`${path}.tilesは1〜${MAX_TILE_VALUES}件の配列が必要です`);
  const tiles = rawTiles.map((tile, index) => {
    const number = Number(tile);
    if (!Number.isInteger(number) || number < 0 || number > 255) throw new Error(`${path}.tiles[${index}]が不正です`);
    return number;
  });
  if (new Set(tiles).size !== tiles.length) throw new Error(`${path}.tilesが重複しています`);
  const adjacencySource = params.adjacency ?? payload.adjacency ?? {};
  const directionKeys = ["north", "up", "east", "right", "south", "down", "west", "left"];
  const directional = isPlainObject(adjacencySource) && directionKeys.some(key => Object.prototype.hasOwnProperty.call(adjacencySource, key));
  const allowed = {};
  for (const direction of DIRECTIONS) {
    const directionSource = directional
      ? adjacencySource[direction.name] ?? adjacencySource[{ north: "up", east: "right", south: "down", west: "left" }[direction.name]] ?? {}
      : adjacencySource;
    allowed[direction.name] = new Map();
    for (const tile of tiles) {
      const raw = isPlainObject(directionSource) && directionSource[tile] !== undefined ? directionSource[tile] : tiles;
      if (!Array.isArray(raw)) throw new Error(`${path}.adjacency.${direction.name}.${tile}はtile配列が必要です`);
      const values = raw.map((candidate, index) => {
        const number = Number(candidate);
        if (!tiles.includes(number)) throw new Error(`${path}.adjacency.${direction.name}.${tile}[${index}]が未知tileです`);
        return number;
      });
      allowed[direction.name].set(tile, new Set(values));
    }
  }
  let initial = null;
  if (payload.data !== undefined) {
    if (!payload.data || typeof payload.data.length !== "number" || payload.data.length !== cells) throw new Error(`${path}.dataがboundsと一致しません`);
    initial = Array.from(payload.data, (tile, index) => {
      const number = Number(tile);
      if (!Number.isInteger(number) || (number !== -1 && !tiles.includes(number))) throw new Error(`${path}.data[${index}]が不正です`);
      return number;
    });
  }
  return Object.freeze({ bounds, cells, tiles, allowed, initial, payload });
}

function modelNeighborIndex(index, width, height, direction) {
  const x = index % width, y = Math.floor(index / width);
  const nextX = x + direction.dx, nextY = y + direction.dy;
  if (nextX < 0 || nextY < 0 || nextX >= width || nextY >= height) return -1;
  return nextY * width + nextX;
}

const MODEL_DIRECTION_INDEX = new Map(DIRECTIONS.map((direction, index) => [direction.name, index]));

function modelArcCount(model) {
  let count = 0;
  for (let index = 0; index < model.cells; index++) for (const direction of DIRECTIONS) {
    if (modelNeighborIndex(index, model.bounds.width, model.bounds.height, direction) >= 0) count += 1;
  }
  return count;
}

function modelSearchLimits(model) {
  const maxDomainChanges = model.cells * Math.max(0, model.tiles.length - 1);
  return Object.freeze({
    maxTrailEntries: Math.max(1, maxDomainChanges),
    maxQueueEntries: Math.max(1, modelArcCount(model) + maxDomainChanges * DIRECTIONS.length),
    searchDepthLimit: model.cells
  });
}

function setModelDomain(domains, index, next, trail, maxTrailEntries) {
  const previousDomain = domains[index];
  if (previousDomain.length === next.length) return false;
  if (trail.length >= maxTrailEntries) {
    throw new Error(`model-synthesisのchange-trail上限を超えました: ${trail.length + 1} > ${maxTrailEntries}`);
  }
  trail.push({ index, previousDomain });
  domains[index] = next;
  return true;
}

function rollbackModelTrail(domains, trail, checkpoint) {
  while (trail.length > checkpoint) {
    const change = trail.pop();
    domains[change.index] = change.previousDomain;
  }
}

function modelPropagate(domains, model, budget, trail, limits, startIndices = null) {
  const queueIndices = new Int32Array(limits.maxQueueEntries);
  const queueNeighbors = new Int32Array(limits.maxQueueEntries);
  const queueDirections = new Uint8Array(limits.maxQueueEntries);
  let queueLength = 0;
  let head = 0;
  let maxQueueLength = 0;
  const enqueue = (index, directionIndex) => {
    const direction = DIRECTIONS[directionIndex];
    const neighbor = modelNeighborIndex(index, model.bounds.width, model.bounds.height, direction);
    if (neighbor < 0) return;
    if (queueLength >= limits.maxQueueEntries) {
      throw new Error(`model-synthesisのpropagation queue上限を超えました: ${queueLength + 1} > ${limits.maxQueueEntries}`);
    }
    queueIndices[queueLength] = index;
    queueNeighbors[queueLength] = neighbor;
    queueDirections[queueLength] = directionIndex;
    queueLength += 1;
    maxQueueLength = Math.max(maxQueueLength, queueLength - head);
  };
  if (startIndices === null) {
    for (let index = 0; index < model.cells; index++) for (let directionIndex = 0; directionIndex < DIRECTIONS.length; directionIndex++) {
      enqueue(index, directionIndex);
    }
  } else {
    for (const index of startIndices) for (let directionIndex = 0; directionIndex < DIRECTIONS.length; directionIndex++) {
      enqueue(index, directionIndex);
    }
  }
  let rounds = 0;
  while (head < queueLength) {
    const index = queueIndices[head];
    const neighbor = queueNeighbors[head];
    const direction = DIRECTIONS[queueDirections[head]];
    head += 1;
    budget.consume("nodes");
    const source = domains[index];
    const target = domains[neighbor];
    const allowed = model.allowed[direction.name];
    const filtered = source.filter(tile => [...target].some(candidate => allowed.get(tile)?.has(candidate)));
    rounds += 1;
    if (!filtered.length) return { ok: false, rounds, maxQueueLength, trailLength: trail.length };
    if (filtered.length === source.length) continue;
    setModelDomain(domains, index, filtered, trail, limits.maxTrailEntries);
    for (let incomingIndex = 0; incomingIndex < DIRECTIONS.length; incomingIndex++) {
      const previous = modelNeighborIndex(index, model.bounds.width, model.bounds.height, DIRECTIONS[incomingIndex]);
      if (previous >= 0) enqueue(previous, MODEL_DIRECTION_INDEX.get(DIRECTIONS[incomingIndex].opposite));
    }
  }
  return { ok: true, rounds, maxQueueLength, trailLength: trail.length };
}

function solveModelSynthesis(model, budget, random, backtrackLimit, limits) {
  const domains = Array.from({ length: model.cells }, () => [...model.tiles]);
  if (model.initial) for (let index = 0; index < model.initial.length; index++) if (model.initial[index] >= 0) domains[index] = [model.initial[index]];
  const trail = [];
  let propagationRounds = 0;
  let backtrackCount = 0;
  let rollbackCount = 0;
  let maxTrailLength = 0;
  let maxQueueLength = 0;
  const initial = modelPropagate(domains, model, budget, trail, limits);
  propagationRounds += initial.rounds;
  maxTrailLength = Math.max(maxTrailLength, initial.trailLength);
  maxQueueLength = Math.max(maxQueueLength, initial.maxQueueLength);
  if (!initial.ok) return null;
  // Initial propagation is the immutable baseline. Only decision-path
  // changes remain in the rollback trail.
  trail.length = 0;

  const selectedCell = () => {
    let selected = -1;
    for (let index = 0; index < domains.length; index++) {
      if (domains[index].length > 1 && (selected < 0
        || domains[index].length < domains[selected].length
        || (domains[index].length === domains[selected].length && index < selected))) selected = index;
    }
    return selected;
  };
  const attempt = frame => {
    while (frame.nextChoice < frame.choices.length) {
      rollbackModelTrail(domains, trail, frame.checkpoint);
      const choice = frame.choices[frame.nextChoice++];
      backtrackCount += 1;
      if (backtrackCount > backtrackLimit) throw new Error("model-synthesisのbacktrack上限を超えました");
      budget.consume("backtracks");
      setModelDomain(domains, frame.cellIndex, [choice], trail, limits.maxTrailEntries);
      const propagated = modelPropagate(domains, model, budget, trail, limits, [frame.cellIndex]);
      propagationRounds += propagated.rounds;
      maxTrailLength = Math.max(maxTrailLength, propagated.trailLength);
      maxQueueLength = Math.max(maxQueueLength, propagated.maxQueueLength);
      if (propagated.ok) return true;
      rollbackCount += 1;
    }
    rollbackModelTrail(domains, trail, frame.checkpoint);
    return false;
  };

  const frames = [];
  while (true) {
    const selected = selectedCell();
    if (selected < 0) {
      return {
        data: Uint8Array.from(domains, domain => domain[0]),
        propagationRounds,
        backtrackCount,
        rollbackCount,
        maxTrailLength,
        maxQueueLength,
        maxDecisionDepth: frames.length
      };
    }
    if (frames.length >= limits.searchDepthLimit) {
      throw new Error(`model-synthesisのsearch depth上限を超えました: ${frames.length + 1} > ${limits.searchDepthLimit}`);
    }
    const choices = domains[selected].slice();
    const offset = Math.floor(random() * choices.length);
    const frame = {
      checkpoint: trail.length,
      cellIndex: selected,
      choices: choices.slice(offset).concat(choices.slice(0, offset)),
      nextChoice: 0
    };
    frames.push(frame);
    if (attempt(frame)) continue;
    frames.pop();
    let recovered = false;
    while (frames.length && !recovered) {
      const current = frames[frames.length - 1];
      recovered = attempt(current);
      if (!recovered) {
        rollbackModelTrail(domains, trail, current.checkpoint);
        frames.pop();
      }
    }
    if (!recovered) return null;
  }
}

function runModelSynthesis({ inputs, params, budget, random, context, maxMemoryBytes, maxOutputCells }) {
  assertAllowedParams(params, ["tiles", "adjacency", "backtrackLimit"], "model-synthesis.params");
  const model = normalizeTileDomain(inputs.domain, "model-synthesis.domain", context.bounds, params);
  if (model.cells > maxOutputCells) throw new Error("model-synthesisの出力セル数が上限を超えています");
  const backtrackLimit = integerValue(params.backtrackLimit, MAX_MODEL_BACKTRACKS, 1, MAX_MODEL_BACKTRACKS, "model-synthesis.params.backtrackLimit");
  const preflightNodeEstimate = Math.min(MAX_MODEL_NODES, model.cells * model.tiles.length * DIRECTIONS.length);
  budget.assertWithin("nodes", preflightNodeEstimate);
  budget.assertWithin("backtracks", backtrackLimit);
  const limits = modelSearchLimits(model);
  const plan = memoryPlan(maxMemoryBytes, "model-synthesis.memory", {
    domainSets: model.cells * model.tiles.length * 8,
    propagationQueue: limits.maxQueueEntries * 12,
    backtrackTrail: limits.maxTrailEntries * 24,
    decisionStack: Math.max(1, limits.searchDepthLimit) * 64,
    outputData: model.cells,
    metadataSnapshot: 2_048
  });
  const solved = solveModelSynthesis(model, budget, random, backtrackLimit, limits);
  if (!solved) throw new Error("model-synthesisのadjacency constraintに解がありません");
  return {
    map: gridOutput("model-synthesis", model.bounds, solved.data, plan, {
      synthesisRule: "pattern-adjacency-ac3-min-entropy",
      patternCount: model.tiles.length,
      propagationRounds: solved.propagationRounds,
      backtrackCount: solved.backtrackCount,
      rollbackCount: solved.rollbackCount,
      backtrackTrailEntries: solved.maxTrailLength,
      backtrackTrailLimit: limits.maxTrailEntries,
      propagationQueueEntries: solved.maxQueueLength,
      propagationQueueLimit: limits.maxQueueEntries,
      preflightNodeEstimate,
      searchImplementation: "iterative-decision-stack",
      searchDepthLimit: limits.searchDepthLimit,
      maxDecisionDepth: solved.maxDecisionDepth,
      memoryPolicy: "bounded-change-trail",
      tiles: model.tiles,
      adjacencyRule: "directional-support"
    })
  };
}

function targetGrid(payload, bounds, path) {
  const source = payload.target ?? payload.template?.data ?? payload.data;
  const cells = bounds.width * bounds.height;
  if (source === undefined) return new Int32Array(cells);
  if (!source || typeof source.length !== "number" || source.length !== cells) throw new Error(`${path}のtargetはboundsと一致する整数配列が必要です`);
  return Int32Array.from(source, (value, index) => {
    const number = Number(value);
    if (!Number.isInteger(number)) throw new Error(`${path}[${index}]には整数が必要です`);
    return number;
  });
}

function variablePosition(variable, index, bounds) {
  if (variable.index !== undefined) return variable.index;
  if (variable.x !== undefined && variable.y !== undefined) {
    const position = (variable.y - bounds.y) * bounds.width + variable.x - bounds.x;
    return position;
  }
  return index;
}

function boundedProduct(values, cap = Number.MAX_SAFE_INTEGER) {
  let product = 1;
  for (const value of values) {
    if (product > Math.floor(cap / value)) return cap;
    product *= value;
  }
  return product;
}

function mixedObjectiveLowerBound(variables, positions, target, domains, assignment) {
  return variables.reduce((sum, variable, index) => {
    const assigned = assignment.get(variable.id);
    if (assigned !== undefined) return sum + Math.abs(Number(assigned) - Number(target[positions[index]]));
    const values = domains.get(variable.id) || [];
    return sum + Math.min(...values.map(value => Math.abs(Number(value) - Number(target[positions[index]]))));
  }, 0);
}

function runMixedIntegerRepair({ inputs, params, budget, context, maxMemoryBytes, maxOutputCells }) {
  assertAllowedParams(params, ["maxCandidates", "objective"], "mixed-integer-repair.params");
  const source = constraintDomainInput(inputs.domain, "mixed-integer-repair.domain", context.bounds, { integerOnly: true });
  const bounds = source.bounds;
  const cells = bounds.width * bounds.height;
  if (cells > maxOutputCells) throw new Error("mixed-integer-repairの出力セル数が上限を超えています");
  const maxCandidates = integerValue(params.maxCandidates, MAX_MIXED_CANDIDATES, 1, MAX_MIXED_CANDIDATES, "mixed-integer-repair.params.maxCandidates");
  const positions = source.variables.map((variable, index) => variablePosition(variable, index, bounds));
  if (positions.some(position => position < 0 || position >= cells)) throw new Error("mixed-integer-repairのvariable位置がbounds外です");
  if (new Set(positions).size !== positions.length) throw new Error("mixed-integer-repairのvariable位置が重複しています");
  const target = targetGrid(source.payload, bounds, "mixed-integer-repair.domain.target");
  const effectiveDomains = new Map(source.variables.map(variable => [
    variable.id,
    variable.value === undefined ? [...variable.domain] : [variable.value]
  ]));
  const searchSpaceUpperBound = boundedProduct(source.variables.map(variable => effectiveDomains.get(variable.id).length));
  const plan = memoryPlan(maxMemoryBytes, "mixed-integer-repair.memory", {
    integerDomains: source.variables.reduce((sum, variable) => sum + variable.domain.length * 16, 0),
    searchStack: Math.max(1, source.variables.length) * 64,
    partialAssignment: Math.max(1, source.variables.length) * 32,
    objectiveBounds: Math.max(1, source.variables.length) * 16,
    targetGrid: cells * Int32Array.BYTES_PER_ELEMENT,
    bestCandidate: cells * Int32Array.BYTES_PER_ELEMENT,
    metadataSnapshot: 2_048
  });
  const orderedVariables = source.variables.slice();
  const searchVariables = orderedVariables.filter(variable => variable.value === undefined);
  const assignment = new Map(orderedVariables
    .filter(variable => variable.value !== undefined)
    .map(variable => [variable.id, variable.value]));
  let best = null;
  let candidateEvaluations = 0;
  let visitedNodes = 0;
  let prunedBranches = 0;
  let truncated = false;
  let candidateLimitReached = false;
  const objective = String(params.objective ?? "absolute-target-distance");
  if (objective !== "absolute-target-distance") throw new Error(`mixed-integer-repair.params.objectiveが不正です: ${objective}`);
  const consider = () => {
    if (!allConstraintsFeasible(source.constraints, effectiveDomains, assignment)) return;
    budget.consume("candidates");
    candidateEvaluations += 1;
    const score = orderedVariables.reduce((sum, variable, index) => {
      const position = positions[index];
      return sum + Math.abs(Number(assignment.get(variable.id)) - Number(target[position]));
    }, 0);
    const signature = stableStringify(orderedVariables.map(variable => assignment.get(variable.id)));
    if (!best || score < best.score || (score === best.score && signature < best.signature)) {
      best = { score, signature, assignment: new Map(assignment) };
    }
    if (candidateEvaluations >= maxCandidates) candidateLimitReached = true;
  };
  const search = index => {
    budget.consume("nodes");
    visitedNodes += 1;
    if (!allConstraintsFeasible(source.constraints, effectiveDomains, assignment)) return true;
    const lowerBound = mixedObjectiveLowerBound(orderedVariables, positions, target, effectiveDomains, assignment);
    if (best && lowerBound > best.score) {
      prunedBranches += 1;
      return true;
    }
    if (index >= searchVariables.length) {
      consider();
      return true;
    }
    const variable = searchVariables[index];
    const values = effectiveDomains.get(variable.id);
    for (const value of sortedValues(values)) {
      if (candidateLimitReached) {
        truncated = true;
        return false;
      }
      assignment.set(variable.id, value);
      const complete = search(index + 1);
      assignment.delete(variable.id);
      if (!complete) return false;
    }
    return true;
  };
  search(0);
  if (!best) throw new Error("mixed-integer-repairのhard constraintを満たす候補がありません");
  const data = Int32Array.from(target);
  for (const [index, variable] of orderedVariables.entries()) data[positions[index]] = Number(best.assignment.get(variable.id));
  const searchComplete = !truncated;
  return {
    map: gridOutput("mixed-integer-repair", bounds, data, plan, {
      repairRule: "branch-and-bound-absolute-integer-target-distance",
      searchRule: "depth-first-branch-and-bound",
      lowerBound: "assigned-absolute-distance-plus-minimum-remaining-distance",
      objective,
      visitedNodes,
      candidateEvaluations,
      prunedBranches,
      searchSpaceUpperBound,
      bestScore: best.score,
      searchComplete,
      optimal: searchComplete,
      truncated,
      solved: true
    })
  };
}

const EXECUTORS = Object.freeze({
  "l-system": runLSystem,
  "stochastic-l-system": runStochasticLSystem,
  "graph-grammar": runGraphGrammar,
  "shape-grammar": runShapeGrammar,
  "constraint-satisfaction": runConstraintSatisfaction,
  "sat-style-constraint": runSatStyleConstraint,
  "asp-style-constraint": runAspStyleConstraint,
  "model-synthesis": runModelSynthesis,
  "mixed-integer-repair": runMixedIntegerRepair
});

const DEFINITIONS = Object.freeze({
  "l-system": {
    inputs: { sequence: { type: "symbol-sequence", maxItems: MAX_SYMBOLS } },
    outputs: { sequence: { type: "symbol-sequence", maxItems: MAX_SYMBOLS } },
    raw: true, playable: false, costClass: "medium", budget: { iterations: 128 }, requiredHalo: 0,
    canonicalStrategy: "finite-single-window", memoryPolicy: "bounded", params: { iterations: 3, maxSymbols: MAX_SYMBOLS },
    maxMemoryBytes: MAX_MEMORY_BYTES, maxOutputCells: MAX_SYMBOLS
  },
  "stochastic-l-system": {
    inputs: { sequence: { type: "symbol-sequence", maxItems: MAX_SYMBOLS } },
    outputs: { sequence: { type: "symbol-sequence", maxItems: MAX_SYMBOLS } },
    raw: true, playable: false, costClass: "medium", budget: { iterations: 128 }, requiredHalo: 0,
    canonicalStrategy: "finite-single-window", memoryPolicy: "bounded", params: { iterations: 3, maxSymbols: MAX_SYMBOLS },
    maxMemoryBytes: MAX_MEMORY_BYTES, maxOutputCells: MAX_SYMBOLS
  },
  "graph-grammar": {
    inputs: { graph: { type: "graph", maxItems: MAX_GRAPH_EDGES } },
    outputs: { graph: { type: "graph", maxItems: MAX_GRAPH_EDGES } },
    raw: true, playable: false, costClass: "heavy", budget: { steps: 16 }, requiredHalo: 0,
    canonicalStrategy: "finite-single-window", memoryPolicy: "bounded", params: { steps: 1, rule: "subdivide-edges", maxPoints: MAX_GRAPH_POINTS, maxEdges: MAX_GRAPH_EDGES },
    maxMemoryBytes: MAX_MEMORY_BYTES, maxOutputCells: MAX_OUTPUT_CELLS
  },
  "shape-grammar": {
    inputs: { features: { type: "feature-set", maxItems: MAX_FEATURE_ITEMS } },
    outputs: { features: { type: "feature-set", maxItems: MAX_FEATURE_ITEMS } },
    raw: true, playable: false, costClass: "heavy", budget: { steps: 12 }, requiredHalo: 0,
    canonicalStrategy: "finite-single-window", memoryPolicy: "bounded", params: { steps: 1, rule: "split-longest-rectangle", splitRatio: 0.5, maxFeatures: MAX_FEATURE_ITEMS },
    maxMemoryBytes: MAX_MEMORY_BYTES, maxOutputCells: MAX_OUTPUT_CELLS
  },
  "constraint-satisfaction": {
    inputs: { domain: { type: "constraint-domain", maxItems: MAX_VARIABLES } },
    outputs: { domain: { type: "constraint-domain", maxItems: MAX_VARIABLES } },
    raw: true, playable: false, costClass: "medium", budget: { backtracks: 100_000 }, requiredHalo: 0,
    canonicalStrategy: "finite-single-window", memoryPolicy: "bounded", params: { maxVariables: MAX_VARIABLES },
    maxMemoryBytes: MAX_MEMORY_BYTES, maxOutputCells: MAX_VARIABLES
  },
  "sat-style-constraint": {
    inputs: { domain: { type: "constraint-domain", maxItems: MAX_VARIABLES } },
    outputs: { domain: { type: "constraint-domain", maxItems: MAX_VARIABLES } },
    raw: true, playable: false, costClass: "heavy", budget: { decisions: 100_000 }, requiredHalo: 0,
    canonicalStrategy: "finite-single-window", memoryPolicy: "bounded", params: { maxVariables: MAX_VARIABLES, preferredValue: true },
    maxMemoryBytes: MAX_MEMORY_BYTES, maxOutputCells: MAX_VARIABLES
  },
  "asp-style-constraint": {
    inputs: { domain: { type: "constraint-domain", maxItems: MAX_VARIABLES } },
    outputs: { domain: { type: "constraint-domain", maxItems: MAX_VARIABLES } },
    raw: true, playable: false, costClass: "heavy", budget: { grounding: 1_000_000 }, requiredHalo: 0,
    canonicalStrategy: "finite-single-window", memoryPolicy: "bounded", params: { maxVariables: MAX_VARIABLES },
    maxMemoryBytes: MAX_MEMORY_BYTES, maxOutputCells: MAX_VARIABLES
  },
  "model-synthesis": {
    inputs: { domain: { type: "tile-domain", maxItems: MAX_OUTPUT_CELLS } },
    outputs: { map: { type: "tile-map", maxItems: MAX_OUTPUT_CELLS } },
    raw: true, playable: false, costClass: "heavy", budget: { backtracks: MAX_MODEL_BACKTRACKS, nodes: MAX_MODEL_NODES }, requiredHalo: 0,
    canonicalStrategy: "finite-single-window", memoryPolicy: "bounded", params: { backtrackLimit: MAX_MODEL_BACKTRACKS },
    maxMemoryBytes: MAX_MEMORY_BYTES, maxOutputCells: MAX_OUTPUT_CELLS
  },
  "mixed-integer-repair": {
    inputs: { domain: { type: "constraint-domain", maxItems: MAX_VARIABLES } },
    outputs: { map: { type: "tile-map", maxItems: MAX_OUTPUT_CELLS } },
    raw: true, playable: false, costClass: "experimental", budget: { nodes: MAX_MIXED_NODES, candidates: MAX_MIXED_CANDIDATES }, requiredHalo: 0,
    canonicalStrategy: "finite-single-window", memoryPolicy: "bounded", params: { maxCandidates: MAX_MIXED_CANDIDATES, objective: "absolute-target-distance" },
    maxMemoryBytes: MAX_MEMORY_BYTES, maxOutputCells: MAX_OUTPUT_CELLS
  }
});

export const GRAMMAR_CONSTRAINT_ALGORITHM_DEFINITIONS = Object.freeze(Object.fromEntries(
  GRAMMAR_CONSTRAINT_ALGORITHM_KINDS.map(kind => [kind, Object.freeze({ kind, ...DEFINITIONS[kind] })])
));
export const E6_ALGORITHM_DEFINITIONS = GRAMMAR_CONSTRAINT_ALGORITHM_DEFINITIONS;

export function isGrammarConstraintAlgorithmKind(kind) {
  return GRAMMAR_CONSTRAINT_KIND_SET.has(kind);
}

export function registerGrammarConstraintAlgorithmKernels(registry) {
  if (!registry || typeof registry.register !== "function") throw new Error("AlgorithmKernelRegistryが必要です");
  for (const kind of GRAMMAR_CONSTRAINT_ALGORITHM_KINDS) registry.register(GRAMMAR_CONSTRAINT_ALGORITHM_DEFINITIONS[kind], EXECUTORS[kind]);
  return registry;
}

export function createGrammarConstraintAlgorithmKernelRegistry() {
  return registerGrammarConstraintAlgorithmKernels(createAlgorithmKernelRegistry()).freeze();
}

export const createE6AlgorithmKernelRegistry = createGrammarConstraintAlgorithmKernelRegistry;
export const createE6GrammarConstraintAlgorithmKernelRegistry = createGrammarConstraintAlgorithmKernelRegistry;
export const registerE6AlgorithmKernels = registerGrammarConstraintAlgorithmKernels;

export function executeGrammarConstraintAlgorithm(kind, inputs, options = {}) {
  if (!GRAMMAR_CONSTRAINT_KIND_SET.has(kind)) throw new Error(`E6で未登録のAlgorithm kindです: ${String(kind)}`);
  const registry = options.registry || createGrammarConstraintAlgorithmKernelRegistry();
  return executeAlgorithmKernel(kind, inputs, { ...options, registry });
}

export const executeE6Algorithm = executeGrammarConstraintAlgorithm;
export const executeE6GrammarConstraintAlgorithm = executeGrammarConstraintAlgorithm;

export function grammarConstraintAlgorithmDefinition(kind) {
  if (!GRAMMAR_CONSTRAINT_KIND_SET.has(kind)) throw new Error(`E6で未登録のAlgorithm kindです: ${String(kind)}`);
  return GRAMMAR_CONSTRAINT_ALGORITHM_DEFINITIONS[kind];
}

export const e6AlgorithmDefinition = grammarConstraintAlgorithmDefinition;

export function grammarConstraintAlgorithmKindCount() {
  return GRAMMAR_CONSTRAINT_ALGORITHM_KINDS.length;
}

export const e6AlgorithmKindCount = grammarConstraintAlgorithmKindCount;

export function grammarConstraintAlgorithmCatalogSubset() {
  return Object.freeze(GRAMMAR_CONSTRAINT_ALGORITHM_KINDS.map(kind => ({
    kind,
    definition: GRAMMAR_CONSTRAINT_ALGORITHM_DEFINITIONS[kind]
  })));
}

if (!GRAMMAR_CONSTRAINT_ALGORITHM_KINDS.every(kind => WORLDGEN45_ALGORITHM_KINDS.includes(kind))) {
  throw new Error("E6 Algorithm kindがWorldGen 4.5 catalogにありません");
}
