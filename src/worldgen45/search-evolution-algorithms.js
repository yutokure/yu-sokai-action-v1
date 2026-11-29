import { WORLDGEN45_ALGORITHM_KINDS } from "../mods3/constants.js";
import {
  createAlgorithmKernelRegistry,
  normalizeKernelFiniteParameter as finiteParameter,
  normalizeKernelIntegerParameter as integerParameter
} from "./algorithm-kernel-registry.js";
import { executeAlgorithmKernel } from "./algorithm-kernel-runtime.js";
import { normalizeWorldgen45Bounds } from "./canonical-window.js";
import { createExecutionRng } from "./execution-context.js";
import {
  createDiagonalCmaState,
  estimateDiagonalCmaMemory,
  estimateDiagonalCmaWork,
  sampleDiagonalCmaCandidate,
  updateDiagonalCmaState
} from "./diagonal-cma.js";
import {
  estimateWfcSimpleTiledMemory,
  runFoundationalWfcSimpleTiled
} from "./foundational-algorithms.js";
import { createTypedValue } from "./types.js";
import { safeAdd, safeMultiply } from "./wfc-accounting.js";

// Gate E8 — Search / Evolution (9 kinds).
//
// Implementation table (short decision record for this Gate):
//
// kind                    | input -> output            | core principle
// ------------------------+----------------------------+------------------------------------------------------
// hill-climbing           | feature-set -> feature-set | steepest sampled single-gene neighborhood, elitist
// simulated-annealing     | feature-set -> feature-set | geometric cooling + Metropolis acceptance, best-ever
// tabu-search             | feature-set -> feature-set | tenure tabu list on (item,gene) moves + aspiration
// genetic-algorithm       | feature-set -> feature-set | tournament selection + uniform crossover + mutation
// differential-evolution  | feature-set -> feature-set | DE/rand/1 donor + binomial crossover
// cma-es                  | feature-set -> feature-set | diagonal covariance CMA-ES
// monte-carlo-tree-search | feature-set -> feature-set | mean-reward UCT + bounded rollout
// evolutionary-wfc        | tile-domain -> tile-map    | WFC parameter evolution + E7 phenotype
// behavior-tree-pcg       | feature-set -> feature-set | SUCCESS/FAILURE selector/sequence traversal
//
// Shared genome model: every feature-set item carries a finite numeric gene
// vector (`values`, length = genomeLength, clamped to [geneMin, geneMax]).
// The single Raw objective is the weighted-sum-compatible total gene value
// (maximize). All 9 executors are elitist (the returned layout is never worse
// than the input layout) and stop on fixed budgets only — never wall-clock.
// Canonical strategy for all 9 rows is `finite-single-window` with
// `requiredHalo = 0` and `memoryPolicy = bounded`, matching the catalog.

export const SEARCH_EVOLUTION_ALGORITHM_KINDS = Object.freeze([
  "hill-climbing",
  "simulated-annealing",
  "tabu-search",
  "genetic-algorithm",
  "differential-evolution",
  "cma-es",
  "monte-carlo-tree-search",
  "evolutionary-wfc",
  "behavior-tree-pcg"
]);
export const E8_ALGORITHM_KINDS = SEARCH_EVOLUTION_ALGORITHM_KINDS;
const SEARCH_EVOLUTION_KIND_SET = new Set(SEARCH_EVOLUTION_ALGORITHM_KINDS);

const MAX_MEMORY_BYTES = 64 * 1024 * 1024;
const MAX_FEATURE_ITEMS = 1_024;
const MAX_GENOME_LENGTH = 16;
const MAX_EVO_CELLS = 4_096;
const MAX_EVO_TILES = 8;
const FEATURE_OUTPUT_CELLS = 4_096;
const TILE_DIRECTIONS = Object.freeze([
  Object.freeze({ name: "north", dx: 0, dy: -1 }),
  Object.freeze({ name: "east", dx: 1, dy: 0 }),
  Object.freeze({ name: "south", dx: 0, dy: 1 }),
  Object.freeze({ name: "west", dx: -1, dy: 0 })
]);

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

function rateValue(value, fallback, path) {
  const number = finiteParameter(value, fallback, 0, 1, path);
  return number;
}

function clampGene(value, minimum, maximum) {
  if (value < minimum) return minimum;
  if (value > maximum) return maximum;
  return value;
}

function memoryPlan(maxMemoryBytes, path, breakdown) {
  const normalized = {};
  let total = 0;
  for (const [key, value] of Object.entries(breakdown)) {
    if (!Number.isInteger(value) || value < 0) throw new Error(`${path}.${key}のmemory estimateが不正です`);
    normalized[key] = value;
    total = safeAdd(`${path}.total`, total, value);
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

function outputMetadata(kind, plan, metadata = {}) {
  return {
    algorithm: kind,
    canonicalStrategy: "finite-single-window",
    requiredHalo: 0,
    memoryEstimateBytes: plan.total,
    memoryBreakdown: plan.breakdown,
    ...metadata
  };
}

function pointInBounds(x, y, bounds) {
  return x >= bounds.x && y >= bounds.y && x < bounds.x + bounds.width && y < bounds.y + bounds.height;
}

function boundsWithin(inner, outer) {
  return inner.x >= outer.x && inner.y >= outer.y
    && inner.x + inner.width <= outer.x + outer.width
    && inner.y + inner.height <= outer.y + outer.height;
}

function assertFeatureGeometry(item, path, bounds) {
  const boundsValue = item?.bounds ?? item?.geometry?.bounds;
  if (boundsValue !== undefined) {
    const parsed = normalizeWorldgen45Bounds(boundsValue, `${path}.bounds`);
    if (!boundsWithin(parsed, bounds)) throw new Error(`${path}.boundsがfeature-set boundsの範囲外です`);
    return;
  }
  const pointsValue = item?.points ?? item?.geometry?.points;
  if (Array.isArray(pointsValue)) {
    if (pointsValue.length < 1) throw new Error(`${path}.pointsが不正です`);
    for (const [pointIndex, point] of pointsValue.entries()) {
      const source = Array.isArray(point) ? { x: point[0], y: point[1] } : (point?.point ?? point);
      const x = Number(source?.x), y = Number(source?.y);
      if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error(`${path}.points[${pointIndex}]には有限座標が必要です`);
      if (!pointInBounds(x, y, bounds)) throw new Error(`${path}.points[${pointIndex}]がfeature-set boundsの範囲外です`);
    }
    return;
  }
  const point = item?.point ?? item;
  const x = Number(point?.x), y = Number(point?.y);
  if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error(`${path}にはrectangle、points、またはx/yが必要です`);
  if (!pointInBounds(x, y, bounds)) throw new Error(`${path}の座標がfeature-set boundsの範囲外です`);
}

function normalizeGeneVector(raw, genome, path, random) {
  const { length, min, max } = genome;
  if (raw === undefined) {
    const genes = [];
    for (let index = 0; index < length; index++) genes.push(min + random() * (max - min));
    return { genes, initialized: true };
  }
  if (!Array.isArray(raw) || raw.length < 1 || raw.length > MAX_GENOME_LENGTH) {
    throw new Error(`${path}は1〜${MAX_GENOME_LENGTH}件の有限数値配列が必要です`);
  }
  const genes = [];
  for (let index = 0; index < length; index++) {
    const entry = raw[index];
    if (entry === undefined) {
      genes.push(min);
      continue;
    }
    const number = Number(entry);
    if (!Number.isFinite(number)) throw new Error(`${path}[${index}]には有限の数値が必要です`);
    genes.push(clampGene(number, min, max));
  }
  return { genes, initialized: false };
}

function parseFeatureInput(value, path, fallbackBounds, genome, random, maxFeatures) {
  if (!value || value.type !== "feature-set" || !isPlainObject(value.value)) {
    throw new Error(`${path}にはfeature-set typed inputが必要です`);
  }
  const payload = value.value;
  const bounds = normalizeWorldgen45Bounds(payload.bounds ?? fallbackBounds, `${path}.bounds`);
  const rawItems = payload.items;
  if (!Array.isArray(rawItems) || rawItems.length < 1 || rawItems.length > MAX_FEATURE_ITEMS) {
    throw new Error(`${path}.itemsは1〜${MAX_FEATURE_ITEMS}件の配列が必要です`);
  }
  if (rawItems.length > maxFeatures) throw new Error(`${path}のitem数がmaxFeaturesを超えています: ${rawItems.length} > ${maxFeatures}`);
  if (payload.count !== undefined && payload.count !== rawItems.length) {
    throw new Error(`${path}.countがitemsと一致しません`);
  }
  const ids = new Set();
  let initializedGenes = 0;
  const items = rawItems.map((item, index) => {
    const itemPath = `${path}.items[${index}]`;
    if (!isPlainObject(item)) throw new Error(`${itemPath}はobjectが必要です`);
    const id = item.id === undefined ? `candidate-${index + 1}` : String(item.id);
    if (id.length < 1 || id.length > 128) throw new Error(`${itemPath}.idが不正です`);
    if (ids.has(id)) throw new Error(`${path}.itemsのIDが重複しています: ${id}`);
    ids.add(id);
    assertFeatureGeometry(item, itemPath, bounds);
    const { genes, initialized } = normalizeGeneVector(item.values, genome, `${itemPath}.values`, random);
    if (initialized) initializedGenes += 1;
    return { id, item, genes };
  });
  return { bounds, items, initializedGenes };
}

function genomeRangeParams(kind, params) {
  const genomeLength = integerValue(params.genomeLength, 4, 1, MAX_GENOME_LENGTH, `${kind}.params.genomeLength`);
  const geneMin = finiteValue(params.geneMin, -10, -1_000_000, 1_000_000, `${kind}.params.geneMin`);
  const geneMax = finiteValue(params.geneMax, 10, -1_000_000, 1_000_000, `${kind}.params.geneMax`);
  if (!(geneMax > geneMin)) throw new Error(`${kind}.params.geneMaxはgeneMinより大きい値が必要です`);
  const maxFeatures = integerValue(params.maxFeatures, MAX_FEATURE_ITEMS, 1, MAX_FEATURE_ITEMS, `${kind}.params.maxFeatures`);
  return { genomeLength, geneMin, geneMax, maxFeatures };
}

function stepParam(kind, params, geneMin, geneMax) {
  const range = geneMax - geneMin;
  const fallback = Math.min(2, range / 4) || range / 4;
  const stepSize = finiteValue(params.stepSize, fallback, Number.MIN_VALUE, range, `${kind}.params.stepSize`);
  if (!(stepSize > 0) || !(stepSize <= range)) throw new Error(`${kind}.params.stepSizeは0より大きくgene範囲以下が必要です`);
  return stepSize;
}

function normalizeObjectiveWeights(kind, params, genomeLength) {
  const raw = params.objectiveWeights;
  if (raw !== undefined && !Array.isArray(raw) && !ArrayBuffer.isView(raw)) {
    throw new Error(`${kind}.params.objectiveWeightsには数値配列が必要です`);
  }
  const weights = raw === undefined
    ? Array.from({ length: genomeLength }, () => 1)
    : Array.from(raw, (value, index) => {
      const number = Number(value);
      if (!Number.isFinite(number) || Math.abs(number) > 1_000_000) {
        throw new Error(`${kind}.params.objectiveWeights[${index}]には範囲内の有限の数値が必要です`);
      }
      return number;
    });
  if (weights.length !== genomeLength) {
    throw new Error(`${kind}.params.objectiveWeightsはgenomeLength (${genomeLength})件必要です`);
  }
  return Object.freeze(weights);
}

function objectiveIdFor(weights) {
  return weights.every(weight => weight === 1) ? "total-gene-value" : "weighted-gene-sum";
}

function totalGeneFitness(matrix, objectiveWeights = undefined) {
  let sum = 0;
  for (const genes of matrix) {
    for (let geneIndex = 0; geneIndex < genes.length; geneIndex++) {
      sum += genes[geneIndex] * (objectiveWeights?.[geneIndex] ?? 1);
    }
  }
  return sum;
}

function createFeatureEvaluationMetrics() {
  return { fitnessEvaluations: 0, fitnessGeneVisits: 0, candidateEvaluations: 0 };
}

function evaluateFeatureFitness(matrix, objectiveWeights, budget, metrics) {
  const geneCount = matrix.reduce((total, genes) => total + genes.length, 0);
  const fitness = totalGeneFitness(matrix, objectiveWeights);
  budget.consume("evaluations", geneCount);
  metrics.fitnessEvaluations += 1;
  metrics.candidateEvaluations += 1;
  metrics.fitnessGeneVisits += geneCount;
  return fitness;
}

function featureEvaluationMetadata(metrics) {
  return {
    fitnessEvaluations: metrics.fitnessEvaluations,
    fitnessGeneVisits: metrics.fitnessGeneVisits,
    candidateEvaluations: metrics.candidateEvaluations,
    evaluationCount: metrics.fitnessGeneVisits
  };
}

function copyMatrix(matrix) {
  return matrix.map(genes => [...genes]);
}

function perturbGene(value, random, stepSize, geneMin, geneMax) {
  return clampGene(value + (random() * 2 - 1) * stepSize, geneMin, geneMax);
}

function mutateSingleGene(matrix, random, stepSize, geneMin, geneMax) {
  const next = copyMatrix(matrix);
  const itemIndex = Math.floor(random() * next.length);
  const geneIndex = Math.floor(random() * next[itemIndex].length);
  next[itemIndex][geneIndex] = perturbGene(next[itemIndex][geneIndex], random, stepSize, geneMin, geneMax);
  return { matrix: next, itemIndex, geneIndex };
}

export const BEHAVIOR_TREE_STATUS = Object.freeze({ SUCCESS: "SUCCESS", FAILURE: "FAILURE" });

export function tickBehaviorTreeNode(node, action, { resolveChild = child => child, onVisit, onStatus } = {}) {
  if (!node || !["action", "sequence", "selector"].includes(node.type) || !Array.isArray(node.children)) {
    throw new Error("Behavior Tree nodeが不正です");
  }
  if (typeof action !== "function") throw new Error("Behavior Tree action callbackが必要です");
  onVisit?.(node);
  const finish = status => {
    if (status !== BEHAVIOR_TREE_STATUS.SUCCESS && status !== BEHAVIOR_TREE_STATUS.FAILURE) {
      throw new Error(`Behavior Tree statusが不正です: ${String(status)}`);
    }
    onStatus?.(status, node);
    return status;
  };
  if (node.type === "action") return finish(action(node));
  if (node.type === "sequence") {
    for (const child of node.children) {
      if (tickBehaviorTreeNode(resolveChild(child), action, { resolveChild, onVisit, onStatus }) === BEHAVIOR_TREE_STATUS.FAILURE) {
        return finish(BEHAVIOR_TREE_STATUS.FAILURE);
      }
    }
    return finish(BEHAVIOR_TREE_STATUS.SUCCESS);
  }
  for (const child of node.children) {
    if (tickBehaviorTreeNode(resolveChild(child), action, { resolveChild, onVisit, onStatus }) === BEHAVIOR_TREE_STATUS.SUCCESS) {
      return finish(BEHAVIOR_TREE_STATUS.SUCCESS);
    }
  }
  return finish(BEHAVIOR_TREE_STATUS.FAILURE);
}

function featureOutput(kind, source, bestMatrix, plan, metadata = {}) {
  const items = source.items.map((entry, index) => ({ ...entry.item, id: entry.id, values: [...bestMatrix[index]] }));
  return createTypedValue("feature-set", {
    ...outputMetadata(kind, plan, metadata),
    bounds: source.bounds,
    items,
    count: items.length,
    cropPolicy: "full-item-containment"
  });
}

function tournamentIndex(fitnesses, size, random) {
  let selected = Math.floor(random() * fitnesses.length);
  for (let pick = 1; pick < size; pick++) {
    const candidate = Math.floor(random() * fitnesses.length);
    if (fitnesses[candidate] > fitnesses[selected]
      || (fitnesses[candidate] === fitnesses[selected] && candidate < selected)) {
      selected = candidate;
    }
  }
  return selected;
}

function runHillClimbing({ inputs, params, budget, context, random, maxMemoryBytes }) {
  const kind = "hill-climbing";
  assertAllowedParams(params, ["iterations", "neighbors", "stepSize", "genomeLength", "geneMin", "geneMax", "maxFeatures", "objectiveWeights"], `${kind}.params`);
  const iterations = integerValue(params.iterations, 32, 0, 1_024, `${kind}.params.iterations`);
  const neighbors = integerValue(params.neighbors, 4, 1, 16, `${kind}.params.neighbors`);
  const { genomeLength, geneMin, geneMax, maxFeatures } = genomeRangeParams(kind, params);
  const objectiveWeights = normalizeObjectiveWeights(kind, params, genomeLength);
  const objectiveId = objectiveIdFor(objectiveWeights);
  const stepSize = stepParam(kind, params, geneMin, geneMax);
  const source = parseFeatureInput(inputs.candidates, `${kind}.candidates`, context.bounds,
    { length: genomeLength, min: geneMin, max: geneMax }, random, maxFeatures);
  const geneCount = source.items.length * genomeLength;
  const metrics = createFeatureEvaluationMetrics();
  budget.assertWithin("iterations", iterations);
  budget.assertWithin("evaluations", safeMultiply(`${kind}.evaluation upper bound`, geneCount, safeAdd(`${kind}.candidate upper bound`, 1, safeMultiply(`${kind}.iteration candidate upper bound`, iterations, neighbors))));
  const plan = memoryPlan(Math.min(maxMemoryBytes, MAX_MEMORY_BYTES), `${kind}.memory`, {
    inputGenes: geneCount * 8,
    bestGenes: geneCount * 8,
    candidateGenes: geneCount * 8,
    arrayOverhead: source.items.length * 96 + 4_096,
    metadataSnapshot: 4_096
  });
  let current = source.items.map(entry => [...entry.genes]);
  let currentFitness = evaluateFeatureFitness(current, objectiveWeights, budget, metrics);
  let best = copyMatrix(current);
  let bestFitness = currentFitness;
  const fitnessTrajectory = [bestFitness];
  const currentTrajectory = [currentFitness];
  let improvementCount = 0;
  let neighborEvaluations = 0;
  for (let iteration = 0; iteration < iterations; iteration++) {
    budget.consume("iterations");
    let iterationBest = null;
    let iterationBestFitness = -Infinity;
    for (let sample = 0; sample < neighbors; sample++) {
      const { matrix } = mutateSingleGene(current, random, stepSize, geneMin, geneMax);
      const fitness = evaluateFeatureFitness(matrix, objectiveWeights, budget, metrics);
      neighborEvaluations += 1;
      if (fitness > iterationBestFitness) {
        iterationBestFitness = fitness;
        iterationBest = matrix;
      }
    }
    if (iterationBestFitness >= currentFitness) {
      current = iterationBest;
      currentFitness = iterationBestFitness;
    }
    if (currentFitness > bestFitness) {
      best = copyMatrix(current);
      bestFitness = currentFitness;
      improvementCount += 1;
    }
    fitnessTrajectory.push(bestFitness);
    currentTrajectory.push(currentFitness);
  }
  return {
    candidates: featureOutput(kind, source, best, plan, {
      searchRule: "steepest-sampled-single-gene-neighborhood",
      objectiveId,
      objectiveWeights,
      objectiveDirection: "maximize",
      iterations,
      neighbors,
      stepSize,
      genomeLength,
      geneMin,
      geneMax,
      initialFitness: fitnessTrajectory[0],
      bestFitness,
      improvementCount,
      neighborEvaluations,
      fitnessTrajectory,
      currentTrajectory,
      ...featureEvaluationMetadata(metrics)
    })
  };
}

function runSimulatedAnnealing({ inputs, params, budget, context, random, maxMemoryBytes }) {
  const kind = "simulated-annealing";
  assertAllowedParams(params, ["iterations", "initialTemperature", "coolingRate", "stepSize", "genomeLength", "geneMin", "geneMax", "maxFeatures", "objectiveWeights"], `${kind}.params`);
  const iterations = integerValue(params.iterations, 32, 0, 1_024, `${kind}.params.iterations`);
  const initialTemperature = finiteValue(params.initialTemperature, 4, 0.001, 1_024, `${kind}.params.initialTemperature`);
  const coolingRate = finiteValue(params.coolingRate, 0.95, 0.5, 0.999, `${kind}.params.coolingRate`);
  const { genomeLength, geneMin, geneMax, maxFeatures } = genomeRangeParams(kind, params);
  const objectiveWeights = normalizeObjectiveWeights(kind, params, genomeLength);
  const objectiveId = objectiveIdFor(objectiveWeights);
  const stepSize = stepParam(kind, params, geneMin, geneMax);
  const source = parseFeatureInput(inputs.candidates, `${kind}.candidates`, context.bounds,
    { length: genomeLength, min: geneMin, max: geneMax }, random, maxFeatures);
  const geneCount = source.items.length * genomeLength;
  const metrics = createFeatureEvaluationMetrics();
  budget.assertWithin("iterations", iterations);
  budget.assertWithin("evaluations", safeMultiply(`${kind}.evaluation upper bound`, geneCount, safeAdd(`${kind}.candidate upper bound`, 1, iterations)));
  const plan = memoryPlan(Math.min(maxMemoryBytes, MAX_MEMORY_BYTES), `${kind}.memory`, {
    inputGenes: geneCount * 8,
    bestGenes: geneCount * 8,
    candidateGenes: geneCount * 8,
    temperatureSchedule: (iterations + 1) * 8,
    arrayOverhead: source.items.length * 96 + 4_096,
    metadataSnapshot: 4_096
  });
  let current = source.items.map(entry => [...entry.genes]);
  let currentFitness = evaluateFeatureFitness(current, objectiveWeights, budget, metrics);
  let best = copyMatrix(current);
  let bestFitness = currentFitness;
  const temperatureTrajectory = [initialTemperature];
  const fitnessTrajectory = [bestFitness];
  const currentTrajectory = [currentFitness];
  let acceptedCount = 0;
  let acceptedWorseCount = 0;
  for (let iteration = 0; iteration < iterations; iteration++) {
    budget.consume("iterations");
    const temperature = initialTemperature * Math.pow(coolingRate, iteration);
    const { matrix } = mutateSingleGene(current, random, stepSize, geneMin, geneMax);
    const fitness = evaluateFeatureFitness(matrix, objectiveWeights, budget, metrics);
    const delta = fitness - currentFitness;
    let accepted = false;
    if (delta >= 0) {
      accepted = true;
    } else {
      const probability = Math.exp(delta / temperature);
      if (random() < probability) {
        accepted = true;
        acceptedWorseCount += 1;
      }
    }
    if (accepted) {
      current = matrix;
      currentFitness = fitness;
      acceptedCount += 1;
    }
    if (currentFitness > bestFitness) {
      best = copyMatrix(current);
      bestFitness = currentFitness;
    }
    temperatureTrajectory.push(initialTemperature * Math.pow(coolingRate, iteration + 1));
    fitnessTrajectory.push(bestFitness);
    currentTrajectory.push(currentFitness);
  }
  return {
    candidates: featureOutput(kind, source, best, plan, {
      searchRule: "geometric-cooling-metropolis-acceptance",
      objectiveId,
      objectiveWeights,
      objectiveDirection: "maximize",
      iterations,
      initialTemperature,
      coolingRate,
      stepSize,
      genomeLength,
      geneMin,
      geneMax,
      initialFitness: fitnessTrajectory[0],
      bestFitness,
      acceptedCount,
      acceptedWorseCount,
      temperatureTrajectory,
      fitnessTrajectory,
      currentTrajectory,
      ...featureEvaluationMetadata(metrics)
    })
  };
}

function runTabuSearch({ inputs, params, budget, context, random, maxMemoryBytes }) {
  const kind = "tabu-search";
  assertAllowedParams(params, ["iterations", "neighbors", "tabuTenure", "stepSize", "genomeLength", "geneMin", "geneMax", "maxFeatures", "objectiveWeights"], `${kind}.params`);
  const iterations = integerValue(params.iterations, 32, 0, 1_024, `${kind}.params.iterations`);
  const neighbors = integerValue(params.neighbors, 4, 1, 16, `${kind}.params.neighbors`);
  const tabuTenure = integerValue(params.tabuTenure, 8, 1, 256, `${kind}.params.tabuTenure`);
  const { genomeLength, geneMin, geneMax, maxFeatures } = genomeRangeParams(kind, params);
  const objectiveWeights = normalizeObjectiveWeights(kind, params, genomeLength);
  const objectiveId = objectiveIdFor(objectiveWeights);
  const stepSize = stepParam(kind, params, geneMin, geneMax);
  const source = parseFeatureInput(inputs.candidates, `${kind}.candidates`, context.bounds,
    { length: genomeLength, min: geneMin, max: geneMax }, random, maxFeatures);
  const geneCount = source.items.length * genomeLength;
  const metrics = createFeatureEvaluationMetrics();
  budget.assertWithin("iterations", iterations);
  budget.assertWithin("evaluations", safeMultiply(`${kind}.evaluation upper bound`, geneCount, safeAdd(`${kind}.candidate upper bound`, 1, safeMultiply(`${kind}.iteration candidate upper bound`, iterations, safeAdd(`${kind}.neighbor fallback upper bound`, neighbors, 1)))));
  const plan = memoryPlan(Math.min(maxMemoryBytes, MAX_MEMORY_BYTES), `${kind}.memory`, {
    inputGenes: geneCount * 8,
    bestGenes: geneCount * 8,
    candidateGenes: geneCount * 8,
    tabuList: tabuTenure * 64,
    arrayOverhead: source.items.length * 96 + 4_096,
    metadataSnapshot: 4_096
  });
  let current = source.items.map(entry => [...entry.genes]);
  let currentFitness = evaluateFeatureFitness(current, objectiveWeights, budget, metrics);
  let best = copyMatrix(current);
  let bestFitness = currentFitness;
  const tabu = new Map();
  const fitnessTrajectory = [bestFitness];
  let tabuHits = 0;
  let forcedCount = 0;
  let aspirationCount = 0;
  let maxTabuSize = 0;
  for (let iteration = 0; iteration < iterations; iteration++) {
    budget.consume("iterations");
    for (const [signature, expiry] of [...tabu]) if (expiry <= iteration) tabu.delete(signature);
    const proposals = [];
    for (let sample = 0; sample < neighbors; sample++) {
      const { matrix, itemIndex, geneIndex } = mutateSingleGene(current, random, stepSize, geneMin, geneMax);
      const signature = `${itemIndex}:${geneIndex}`;
      const fitness = evaluateFeatureFitness(matrix, objectiveWeights, budget, metrics);
      const tabuActive = (tabu.get(signature) ?? -1) > iteration;
      const aspirated = tabuActive && fitness > bestFitness;
      if (aspirated) aspirationCount += 1;
      if (tabuActive && !aspirated) {
        tabuHits += 1;
        continue;
      }
      proposals.push({ matrix, signature, fitness });
    }
    let selected = null;
    for (const proposal of proposals) {
      if (!selected || proposal.fitness > selected.fitness) selected = proposal;
    }
    if (!selected) {
      const { matrix, itemIndex, geneIndex } = mutateSingleGene(current, random, stepSize, geneMin, geneMax);
      const fitness = evaluateFeatureFitness(matrix, objectiveWeights, budget, metrics);
      selected = { matrix, signature: `${itemIndex}:${geneIndex}`, fitness, forced: true };
      forcedCount += 1;
    }
    current = selected.matrix;
    currentFitness = selected.fitness;
    tabu.set(selected.signature, iteration + tabuTenure);
    maxTabuSize = Math.max(maxTabuSize, tabu.size);
    if (currentFitness > bestFitness) {
      best = copyMatrix(current);
      bestFitness = currentFitness;
    }
    fitnessTrajectory.push(bestFitness);
  }
  return {
    candidates: featureOutput(kind, source, best, plan, {
      searchRule: "tenure-tabu-list-with-aspiration",
      objectiveId,
      objectiveWeights,
      objectiveDirection: "maximize",
      iterations,
      neighbors,
      tabuTenure,
      stepSize,
      genomeLength,
      geneMin,
      geneMax,
      initialFitness: fitnessTrajectory[0],
      bestFitness,
      tabuHits,
      forcedCount,
      aspirationCount,
      maxTabuSize,
      fitnessTrajectory,
      ...featureEvaluationMetadata(metrics)
    })
  };
}

function randomizePopulationGenes(source, populationSize, genome, random) {
  const population = [];
  for (let member = 0; member < populationSize; member++) {
    if (member === 0) {
      population.push(source.items.map(entry => [...entry.genes]));
      continue;
    }
    population.push(source.items.map(() => {
      const genes = [];
      for (let index = 0; index < genome.length; index++) {
        genes.push(genome.min + random() * (genome.max - genome.min));
      }
      return genes;
    }));
  }
  return population;
}

function evaluatePopulationMatrices(population, objectiveWeights, budget, metrics) {
  return population.map(matrix => {
    return evaluateFeatureFitness(matrix, objectiveWeights, budget, metrics);
  });
}

function runGeneticAlgorithm({ inputs, params, budget, context, random, maxMemoryBytes }) {
  const kind = "genetic-algorithm";
  assertAllowedParams(params, ["populationSize", "generations", "crossoverRate", "mutationRate", "tournamentSize", "eliteCount", "stepSize", "genomeLength", "geneMin", "geneMax", "maxFeatures", "objectiveWeights"], `${kind}.params`);
  const populationSize = integerValue(params.populationSize, 8, 2, 64, `${kind}.params.populationSize`);
  const generations = integerValue(params.generations, 12, 0, 512, `${kind}.params.generations`);
  const crossoverRate = rateValue(params.crossoverRate, 0.85, `${kind}.params.crossoverRate`);
  const mutationRate = rateValue(params.mutationRate, 0.25, `${kind}.params.mutationRate`);
  const tournamentSize = integerValue(params.tournamentSize, 2, 2, 8, `${kind}.params.tournamentSize`);
  if (tournamentSize > populationSize) throw new Error(`${kind}.params.tournamentSizeはpopulationSize以下が必要です`);
  const eliteCount = integerValue(params.eliteCount, 1, 0, 4, `${kind}.params.eliteCount`);
  if (eliteCount >= populationSize) throw new Error(`${kind}.params.eliteCountはpopulationSize未満が必要です`);
  const { genomeLength, geneMin, geneMax, maxFeatures } = genomeRangeParams(kind, params);
  const objectiveWeights = normalizeObjectiveWeights(kind, params, genomeLength);
  const objectiveId = objectiveIdFor(objectiveWeights);
  const stepSize = stepParam(kind, params, geneMin, geneMax);
  const source = parseFeatureInput(inputs.candidates, `${kind}.candidates`, context.bounds,
    { length: genomeLength, min: geneMin, max: geneMax }, random, maxFeatures);
  const geneCount = source.items.length * genomeLength;
  const offspringPerGeneration = populationSize - eliteCount;
  const metrics = createFeatureEvaluationMetrics();
  budget.assertWithin("generations", generations);
  const candidateUpperBound = safeAdd(`${kind}.candidate upper bound`, populationSize, safeMultiply(`${kind}.offspring upper bound`, generations, offspringPerGeneration));
  budget.assertWithin("candidates", candidateUpperBound);
  budget.assertWithin("evaluations", safeMultiply(`${kind}.evaluation upper bound`, candidateUpperBound, geneCount));
  const plan = memoryPlan(Math.min(maxMemoryBytes, MAX_MEMORY_BYTES), `${kind}.memory`, {
    populationGenes: populationSize * geneCount * 8,
    offspringGenes: offspringPerGeneration * geneCount * 8,
    bestGenes: geneCount * 8,
    arrayOverhead: populationSize * (source.items.length * 96 + 128) + 4_096,
    metadataSnapshot: 4_096
  });
  let population = randomizePopulationGenes(source, populationSize, { length: genomeLength, min: geneMin, max: geneMax }, random);
  budget.consume("candidates", populationSize);
  let fitnesses = evaluatePopulationMatrices(population, objectiveWeights, budget, metrics);
  const orderBest = () => population
    .map((matrix, index) => ({ matrix, fitness: fitnesses[index], index }))
    .sort((left, right) => right.fitness - left.fitness || left.index - right.index);
  let ranked = orderBest();
  let best = copyMatrix(ranked[0].matrix);
  let bestFitness = ranked[0].fitness;
  const initialBestFitness = bestFitness;
  const fitnessTrajectory = [bestFitness];
  let crossoverCount = 0;
  let mutationCount = 0;
  for (let generation = 0; generation < generations; generation++) {
    budget.consume("generations");
    ranked = orderBest();
    const elites = ranked.slice(0, eliteCount).map(entry => copyMatrix(entry.matrix));
    const offspring = [];
    while (offspring.length < offspringPerGeneration) {
      const parentA = population[tournamentIndex(fitnesses, tournamentSize, random)];
      const parentB = population[tournamentIndex(fitnesses, tournamentSize, random)];
      const crossoverEvent = random() < crossoverRate;
      const crossed = crossoverEvent
        ? parentA.map((genes, itemIndex) => genes.map((gene, geneIndex) => (
          random() < 0.5 ? gene : parentB[itemIndex][geneIndex]
        )))
        : copyMatrix(parentA);
      if (crossoverEvent) crossoverCount += 1;
      const child = crossed.map(genes => genes.map(gene => {
        if (random() < mutationRate) {
          mutationCount += 1;
          return perturbGene(gene, random, stepSize, geneMin, geneMax);
        }
        return gene;
      }));
      offspring.push(child);
    }
    budget.consume("candidates", offspring.length);
    population = [...elites, ...offspring];
    fitnesses = [
      ...ranked.slice(0, eliteCount).map(entry => entry.fitness),
      ...evaluatePopulationMatrices(offspring, objectiveWeights, budget, metrics)
    ];
    ranked = orderBest();
    if (ranked[0].fitness > bestFitness) {
      best = copyMatrix(ranked[0].matrix);
      bestFitness = ranked[0].fitness;
    }
    fitnessTrajectory.push(bestFitness);
  }
  return {
    candidates: featureOutput(kind, source, best, plan, {
      searchRule: "tournament-selection-uniform-crossover-per-gene-mutation",
      objectiveId,
      objectiveWeights,
      objectiveDirection: "maximize",
      populationSize,
      generations,
      crossoverRate,
      mutationRate,
      tournamentSize,
      eliteCount,
      stepSize,
      genomeLength,
      geneMin,
      geneMax,
      initialFitness: initialBestFitness,
      initialBestFitness,
      bestFitness,
      crossoverCount,
      mutationCount,
      fitnessTrajectory,
      ...featureEvaluationMetadata(metrics)
    })
  };
}

function runDifferentialEvolution({ inputs, params, budget, context, random, maxMemoryBytes }) {
  const kind = "differential-evolution";
  assertAllowedParams(params, ["populationSize", "generations", "differentialWeight", "crossoverRate", "genomeLength", "geneMin", "geneMax", "maxFeatures", "objectiveWeights"], `${kind}.params`);
  const populationSize = integerValue(params.populationSize, 8, 4, 64, `${kind}.params.populationSize`);
  const generations = integerValue(params.generations, 12, 0, 512, `${kind}.params.generations`);
  const differentialWeight = finiteValue(params.differentialWeight, 0.7, 0, 2, `${kind}.params.differentialWeight`);
  const crossoverRate = rateValue(params.crossoverRate, 0.9, `${kind}.params.crossoverRate`);
  const { genomeLength, geneMin, geneMax, maxFeatures } = genomeRangeParams(kind, params);
  const objectiveWeights = normalizeObjectiveWeights(kind, params, genomeLength);
  const objectiveId = objectiveIdFor(objectiveWeights);
  const source = parseFeatureInput(inputs.candidates, `${kind}.candidates`, context.bounds,
    { length: genomeLength, min: geneMin, max: geneMax }, random, maxFeatures);
  const geneCount = source.items.length * genomeLength;
  const metrics = createFeatureEvaluationMetrics();
  budget.assertWithin("generations", generations);
  const candidateUpperBound = safeAdd(`${kind}.candidate upper bound`, populationSize, safeMultiply(`${kind}.trial upper bound`, generations, populationSize));
  budget.assertWithin("candidates", candidateUpperBound);
  budget.assertWithin("evaluations", safeMultiply(`${kind}.evaluation upper bound`, candidateUpperBound, geneCount));
  const plan = memoryPlan(Math.min(maxMemoryBytes, MAX_MEMORY_BYTES), `${kind}.memory`, {
    populationGenes: populationSize * geneCount * 8,
    donorGenes: geneCount * 8,
    bestGenes: geneCount * 8,
    arrayOverhead: populationSize * (source.items.length * 96 + 128) + 4_096,
    metadataSnapshot: 4_096
  });
  let population = randomizePopulationGenes(source, populationSize, { length: genomeLength, min: geneMin, max: geneMax }, random);
  budget.consume("candidates", populationSize);
  let fitnesses = evaluatePopulationMatrices(population, objectiveWeights, budget, metrics);
  let bestIndex = 0;
  for (let index = 1; index < fitnesses.length; index++) if (fitnesses[index] > fitnesses[bestIndex]) bestIndex = index;
  let best = copyMatrix(population[bestIndex]);
  let bestFitness = fitnesses[bestIndex];
  const initialBestFitness = bestFitness;
  const fitnessTrajectory = [bestFitness];
  let trialWins = 0;
  let donorComputations = 0;
  const flatLength = geneCount;
  const flatten = matrix => matrix.flat();
  const unflatten = flat => source.items.map((entry, itemIndex) => flat.slice(itemIndex * genomeLength, (itemIndex + 1) * genomeLength));
  let flatPopulation = population.map(flatten);
  for (let generation = 0; generation < generations; generation++) {
    budget.consume("generations");
    const nextPopulation = [];
    const nextFitnesses = [];
    for (let target = 0; target < populationSize; target++) {
      const picks = new Set([target]);
      while (picks.size < 4) picks.add(Math.floor(random() * populationSize));
      picks.delete(target);
      const [a, b, c] = [...picks];
      const donor = flatPopulation[a].map((gene, geneIndex) => clampGene(
        gene + differentialWeight * (flatPopulation[b][geneIndex] - flatPopulation[c][geneIndex]),
        geneMin, geneMax
      ));
      donorComputations += 1;
      const rotate = Math.floor(random() * flatLength);
      const trial = flatPopulation[target].map((gene, geneIndex) => {
        if (geneIndex === rotate || random() < crossoverRate) return donor[geneIndex];
        return gene;
      });
      const trialFitness = evaluateFeatureFitness(unflatten(trial), objectiveWeights, budget, metrics);
      budget.consume("candidates");
      if (trialFitness >= fitnesses[target]) {
        nextPopulation.push(trial);
        nextFitnesses.push(trialFitness);
        trialWins += 1;
      } else {
        nextPopulation.push(flatPopulation[target]);
        nextFitnesses.push(fitnesses[target]);
      }
    }
    flatPopulation = nextPopulation;
    fitnesses = nextFitnesses;
    population = flatPopulation.map(unflatten);
    for (let index = 0; index < fitnesses.length; index++) {
      if (fitnesses[index] > bestFitness) {
        bestFitness = fitnesses[index];
        best = copyMatrix(population[index]);
      }
    }
    fitnessTrajectory.push(bestFitness);
  }
  return {
    candidates: featureOutput(kind, source, best, plan, {
      searchRule: "de-rand-1-binomial-crossover",
      objectiveId,
      objectiveWeights,
      objectiveDirection: "maximize",
      populationSize,
      generations,
      differentialWeight,
      crossoverRate,
      genomeLength,
      geneMin,
      geneMax,
      initialFitness: initialBestFitness,
      initialBestFitness,
      bestFitness,
      trialWins,
      donorComputations,
      fitnessTrajectory,
      donorFormula: "a + F * (b - c)",
      donorIndicesDistinct: true,
      forcedDonorDimension: true,
      ...featureEvaluationMetadata(metrics)
    })
  };
}

function runCmaEs({ inputs, params, budget, context, random, maxMemoryBytes }) {
  const kind = "cma-es";
  assertAllowedParams(params, ["populationSize", "generations", "initialStepSize", "genomeLength", "geneMin", "geneMax", "maxFeatures", "objectiveWeights"], `${kind}.params`);
  const populationSize = integerValue(params.populationSize, 8, 4, 64, `${kind}.params.populationSize`);
  const generations = integerValue(params.generations, 12, 0, 512, `${kind}.params.generations`);
  const initialStepSize = finiteValue(params.initialStepSize, 1, 1e-6, 1_000_000, `${kind}.params.initialStepSize`);
  const { genomeLength, geneMin, geneMax, maxFeatures } = genomeRangeParams(kind, params);
  const objectiveWeights = normalizeObjectiveWeights(kind, params, genomeLength);
  const objectiveId = objectiveIdFor(objectiveWeights);
  const geneRange = geneMax - geneMin;
  if (!(initialStepSize > 0) || !(initialStepSize <= geneRange * 4)) {
    throw new Error(`${kind}.params.initialStepSizeは0より大きくgene範囲の4倍以下が必要です`);
  }
  const source = parseFeatureInput(inputs.candidates, `${kind}.candidates`, context.bounds,
    { length: genomeLength, min: geneMin, max: geneMax }, random, maxFeatures);
  const geneCount = source.items.length * genomeLength;
  const metrics = createFeatureEvaluationMetrics();
  const mu = Math.max(1, Math.floor(populationSize / 2));
  const dimension = geneCount;
  const state = createDiagonalCmaState({
    mean: source.items.map(entry => [...entry.genes]).flat(),
    sigma: initialStepSize,
    populationSize,
    mu
  });
  const cmaWork = {
    samplingGeneVisits: 0,
    distributionMomentGeneVisits: 0,
    meanRecombinationGeneVisits: 0,
    recombinationGeneVisits: 0,
    pathUpdateGeneVisits: 0,
    covarianceGeneVisits: 0,
    cmaWorkUnits: 0,
    hSigmaTrueCount: 0,
    hSigmaFalseCount: 0,
    hSigmaCorrectionMagnitude: 0
  };
  const meterCmaWork = (field, amount) => {
    budget.consume("evaluations", amount);
    cmaWork[field] = safeAdd(`${kind}.${field}`, cmaWork[field], amount);
    cmaWork.cmaWorkUnits = safeAdd(`${kind}.cmaWorkUnits`, cmaWork.cmaWorkUnits, amount);
  };
  const meterRecombinationPass = (field, amount) => {
    meterCmaWork(field, amount);
    cmaWork.recombinationGeneVisits = safeAdd(
      `${kind}.recombinationGeneVisits`,
      cmaWork.recombinationGeneVisits,
      amount
    );
  };
  const meterCmaUpdateWork = (field, amount) => {
    if (field === "distributionMomentGeneVisits" || field === "meanRecombinationGeneVisits") {
      meterRecombinationPass(field, amount);
      return;
    }
    meterCmaWork(field, amount);
  };
  const cmaWorkEstimate = estimateDiagonalCmaWork({ generations, populationSize, mu, dimension });
  budget.assertWithin("generations", generations);
  const candidateUpperBound = safeAdd(`${kind}.candidate upper bound`, 1, safeMultiply(`${kind}.offspring upper bound`, generations, populationSize));
  budget.assertWithin("candidates", candidateUpperBound);
  const fitnessGeneUpperBound = safeMultiply(`${kind}.fitness gene upper bound`, candidateUpperBound, geneCount);
  const evaluationUpperBound = safeAdd(
    `${kind}.evaluation upper bound`,
    fitnessGeneUpperBound,
    cmaWorkEstimate.cmaWorkUnits
  );
  budget.assertWithin("evaluations", evaluationUpperBound);
  const historyLength = safeAdd(`${kind}.history length`, generations, 1);
  const bytesPerGene = 8;
  const cmaMemory = estimateDiagonalCmaMemory({
    dimension,
    populationSize,
    historyLength,
    bytesPerGene,
    retainPopulationSamples: true
  });
  const plan = memoryPlan(Math.min(maxMemoryBytes, MAX_MEMORY_BYTES), `${kind}.memory`, {
    meanBytes: cmaMemory.meanBytes,
    diagCBytes: cmaMemory.diagCBytes,
    pCBytes: cmaMemory.pCBytes,
    pSigmaBytes: cmaMemory.pSigmaBytes,
    offspringSamplesBytes: cmaMemory.offspringSamplesBytes,
    zBytes: cmaMemory.zBytes,
    yBytes: cmaMemory.yBytes,
    fitnessListBytes: safeMultiply(`${kind}.fitness list bytes`, populationSize, 8),
    bestBytes: safeMultiply(`${kind}.best bytes`, dimension, bytesPerGene),
    historyBytes: cmaMemory.historyBytes,
    rankMuVarianceBytes: cmaMemory.rankMuVarianceBytes,
    weightedZBytes: cmaMemory.weightedZBytes,
    weightedYBytes: cmaMemory.weightedYBytes,
    nextMeanBytes: cmaMemory.nextMeanBytes,
    arrayOverhead: safeAdd(
      `${kind}.array overhead`,
      safeMultiply(`${kind}.offspring array overhead`, populationSize, 3, 64),
      safeMultiply(`${kind}.history array overhead`, 8, 64),
      4_096
    ),
    metadataBytes: 8_192
  });
  const unflatten = flat => source.items.map((entry, itemIndex) => flat.slice(itemIndex * genomeLength, (itemIndex + 1) * genomeLength));
  let meanFitness = evaluateFeatureFitness(unflatten(state.mean), objectiveWeights, budget, metrics);
  budget.consume("candidates");
  let best = [...state.mean];
  let bestFitness = meanFitness;
  const initialBestFitness = bestFitness;
  const sigmaHistory = [state.sigma];
  const covarianceTraceHistory = [dimension];
  const meanFitnessTrajectory = [meanFitness];
  const fitnessTrajectory = [bestFitness];
  const pCNormHistory = [];
  const pSigmaNormHistory = [];
  const hSigmaHistory = [];
  const hSigmaCorrectionMagnitudeHistory = [];
  for (let generation = 0; generation < generations; generation++) {
    budget.consume("generations");
    const offspring = [];
    for (let member = 0; member < populationSize; member++) {
      const sample = sampleDiagonalCmaCandidate(state, random, {
        minimum: geneMin,
        maximum: geneMax,
        onWork: meterCmaWork
      });
      offspring.push({ ...sample, index: member });
    }
    budget.consume("candidates", offspring.length);
    const scored = offspring.map(entry => ({
      ...entry,
      fitness: evaluateFeatureFitness(unflatten(entry.sample), objectiveWeights, budget, metrics)
    })).sort((left, right) => right.fitness - left.fitness || left.index - right.index);
    const transition = updateDiagonalCmaState(state, scored.slice(0, mu), {
      minimum: geneMin,
      maximum: geneMax,
      sigmaMinimum: 1e-9,
      sigmaMaximum: geneRange * 4,
      onWork: meterCmaUpdateWork
    });
    if (transition.hSigma) cmaWork.hSigmaTrueCount += 1;
    else cmaWork.hSigmaFalseCount += 1;
    cmaWork.hSigmaCorrectionMagnitude += transition.generationCorrectionMagnitude;
    hSigmaHistory.push(transition.hSigma);
    hSigmaCorrectionMagnitudeHistory.push(transition.generationCorrectionMagnitude);
    const nextMeanFitness = scored.slice(0, mu).reduce((sum, entry, rank) => sum + state.weights[rank] * entry.fitness, 0);
    meanFitness = nextMeanFitness;
    sigmaHistory.push(state.sigma);
    covarianceTraceHistory.push(state.diagC.reduce((sum, value) => sum + value, 0));
    meanFitnessTrajectory.push(meanFitness);
    pCNormHistory.push(Math.sqrt(state.pC.reduce((sum, value) => sum + value * value, 0)));
    pSigmaNormHistory.push(transition.pSigmaNorm);
    for (const entry of scored) {
      if (entry.fitness > bestFitness) {
        bestFitness = entry.fitness;
        best = [...entry.sample];
      }
    }
    if (meanFitness > bestFitness) {
      bestFitness = meanFitness;
      best = [...state.mean];
    }
    fitnessTrajectory.push(bestFitness);
  }
  const cmaEvaluationCount = safeAdd(
    `${kind}.evaluation category sum`,
    metrics.fitnessGeneVisits,
    cmaWork.cmaWorkUnits
  );
  const cmaBudgetSum = safeAdd(
    `${kind}.budget sum`,
    metrics.fitnessGeneVisits,
    cmaWork.samplingGeneVisits,
    cmaWork.recombinationGeneVisits,
    cmaWork.pathUpdateGeneVisits,
    cmaWork.covarianceGeneVisits
  );
  return {
    candidates: featureOutput(kind, source, unflatten(best), plan, {
      searchRule: "diagonal-cma-es",
      variant: "diagonal-cma-es",
      cmaUpdateCore: "shared-diagonal-cma",
      rankOne: true,
      rankMu: true,
      csa: true,
      objectiveId,
      objectiveWeights,
      objectiveDirection: "maximize",
      populationSize,
      generations,
      mu,
      dimension,
      parentWeights: [...state.weights],
      initialStepSize,
      sigma: state.sigma,
      finalStepSize: state.sigma,
      covarianceModel: "diagonal",
      mean: [...state.mean],
      diagCovariance: [...state.diagC],
      pC: [...state.pC],
      pSigma: [...state.pSigma],
      covarianceUpdate: "rank-one-plus-rank-mu-diagonal",
      stepSizeUpdate: "cumulative-step-size-adaptation",
      cSigma: state.cSigma,
      dSigma: state.dSigma,
      cC: state.cC,
      c1: state.c1,
      cMu: state.cMu,
      initialFitness: initialBestFitness,
      initialBestFitness,
      bestFitness,
      sigmaHistory,
      covarianceTraceHistory,
      meanFitnessTrajectory,
      bestFitnessTrajectory: fitnessTrajectory,
      fitnessTrajectory,
      pCNormHistory,
      pSigmaNormHistory,
      hSigmaHistory,
      hSigmaTrueCount: cmaWork.hSigmaTrueCount,
      hSigmaFalseCount: cmaWork.hSigmaFalseCount,
      hSigmaCorrection: "(1 - hSigma) * cC * (2 - cC) * oldC",
      hSigmaCorrectionMagnitude: cmaWork.hSigmaCorrectionMagnitude,
      hSigmaCorrectionMagnitudeHistory,
      samplingGeneVisits: cmaWork.samplingGeneVisits,
      distributionMomentGeneVisits: cmaWork.distributionMomentGeneVisits,
      meanRecombinationGeneVisits: cmaWork.meanRecombinationGeneVisits,
      recombinationGeneVisits: cmaWork.recombinationGeneVisits,
      pathUpdateGeneVisits: cmaWork.pathUpdateGeneVisits,
      covarianceGeneVisits: cmaWork.covarianceGeneVisits,
      cmaWorkUnits: cmaWork.cmaWorkUnits,
      evaluationCategorySum: cmaEvaluationCount,
      budgetSumEquality: cmaEvaluationCount === cmaBudgetSum,
      covariancePositive: state.diagC.every(value => Number.isFinite(value) && value > 0),
      ...featureEvaluationMetadata(metrics),
      evaluationCount: cmaEvaluationCount
    })
  };
}

export function monteCarloTreeUctScore({ rewardSum, visits, parentVisits, explorationConstant }) {
  if (!Number.isFinite(rewardSum) || !Number.isInteger(visits) || visits < 0
    || !Number.isInteger(parentVisits) || parentVisits < 0
    || !Number.isFinite(explorationConstant) || explorationConstant < 0) {
    throw new Error("MCTS UCT stateが不正です");
  }
  if (visits === 0) return Infinity;
  return rewardSum / visits
    + explorationConstant * Math.sqrt(Math.log(Math.max(1, parentVisits)) / visits);
}

function runMonteCarloTreeSearch({ inputs, params, budget, context, random, maxMemoryBytes }) {
  const kind = "monte-carlo-tree-search";
  assertAllowedParams(params, ["iterations", "rolloutDepth", "explorationConstant", "branchingFactor", "maxNodes", "stepSize", "genomeLength", "geneMin", "geneMax", "maxFeatures", "objectiveWeights"], `${kind}.params`);
  const iterations = integerValue(params.iterations, 48, 1, 1_024, `${kind}.params.iterations`);
  const rolloutDepth = integerValue(params.rolloutDepth, 4, 0, 16, `${kind}.params.rolloutDepth`);
  const explorationConstant = finiteValue(params.explorationConstant, 1.4142135623730951, 0.000001, 8, `${kind}.params.explorationConstant`);
  const branchingFactor = integerValue(params.branchingFactor, 8, 1, 32, `${kind}.params.branchingFactor`);
  const maxNodes = integerValue(params.maxNodes, 256, 8, 4_096, `${kind}.params.maxNodes`);
  const { genomeLength, geneMin, geneMax, maxFeatures } = genomeRangeParams(kind, params);
  const objectiveWeights = normalizeObjectiveWeights(kind, params, genomeLength);
  const objectiveId = objectiveIdFor(objectiveWeights);
  const stepSize = stepParam(kind, params, geneMin, geneMax);
  const source = parseFeatureInput(inputs.candidates, `${kind}.candidates`, context.bounds,
    { length: genomeLength, min: geneMin, max: geneMax }, random, maxFeatures);
  const geneCount = source.items.length * genomeLength;
  const metrics = createFeatureEvaluationMetrics();
  budget.assertWithin("iterations", iterations);
  budget.assertWithin("nodes", Math.min(maxNodes, 1 + iterations));
  const candidateUpperBound = safeAdd(`${kind}.candidate upper bound`, 1, safeMultiply(`${kind}.iteration candidate upper bound`, iterations, safeAdd(`${kind}.rollout candidate upper bound`, 1, rolloutDepth)));
  budget.assertWithin("evaluations", safeMultiply(`${kind}.evaluation upper bound`, geneCount, candidateUpperBound));
  const plan = memoryPlan(Math.min(maxMemoryBytes, MAX_MEMORY_BYTES), `${kind}.memory`, {
    treeGenes: Math.min(maxNodes, 1 + iterations) * geneCount * 8,
    treeNodeState: Math.min(maxNodes, 1 + iterations) * 64,
    rolloutGenes: geneCount * 8,
    bestGenes: geneCount * 8,
    arrayOverhead: Math.min(maxNodes, 1 + iterations) * 96,
    metadataSnapshot: 8_192
  });
  const unflatten = flat => source.items.map((entry, itemIndex) => flat.slice(itemIndex * genomeLength, (itemIndex + 1) * genomeLength));
  const rootGenes = source.items.map(entry => [...entry.genes]).flat();
  const rootFitness = evaluateFeatureFitness(unflatten(rootGenes), objectiveWeights, budget, metrics);
  budget.consume("nodes");
  const nodes = [{ genes: rootGenes, fitness: rootFitness, visits: 0, rewardSum: 0, maxReward: -Infinity, children: [], depth: 0 }];
  let best = [...rootGenes];
  let bestFitness = rootFitness;
  const initialBestFitness = bestFitness;
  const fitnessTrajectory = [bestFitness];
  let truncatedExpansions = 0;
  const expandChild = parentIndex => {
    if (nodes.length >= maxNodes) {
      truncatedExpansions += 1;
      return -1;
    }
    const parent = nodes[parentIndex];
    const child = [...parent.genes];
    const geneIndex = Math.floor(random() * geneCount);
    child[geneIndex] = clampGene(child[geneIndex] + (random() * 2 - 1) * stepSize, geneMin, geneMax);
    const fitness = evaluateFeatureFitness(unflatten(child), objectiveWeights, budget, metrics);
    budget.consume("nodes");
    nodes.push({ genes: child, fitness, visits: 0, rewardSum: 0, maxReward: -Infinity, children: [], depth: parent.depth + 1 });
    parent.children.push(nodes.length - 1);
    if (fitness > bestFitness) {
      bestFitness = fitness;
      best = [...child];
    }
    return nodes.length - 1;
  };
  const uctScore = (childIndex, parentVisits) => {
    const child = nodes[childIndex];
    return monteCarloTreeUctScore({
      rewardSum: child.rewardSum,
      visits: child.visits,
      parentVisits,
      explorationConstant
    });
  };
  for (let iteration = 0; iteration < iterations; iteration++) {
    budget.consume("iterations");
    let cursor = 0;
    const path = [0];
    while (true) {
      const node = nodes[cursor];
      if (node.children.length < branchingFactor) {
        const created = expandChild(cursor);
        if (created >= 0) {
          cursor = created;
          path.push(cursor);
        }
        break;
      }
      let selected = node.children[0];
      let selectedScore = uctScore(selected, node.visits + 1);
      for (let childPosition = 1; childPosition < node.children.length; childPosition++) {
        const score = uctScore(node.children[childPosition], node.visits + 1);
        if (score > selectedScore) {
          selectedScore = score;
          selected = node.children[childPosition];
        }
      }
      cursor = selected;
      path.push(cursor);
    }
    let rollout = [...nodes[cursor].genes];
    let result = nodes[cursor].fitness;
    for (let depth = 0; depth < rolloutDepth; depth++) {
      const geneIndex = Math.floor(random() * geneCount);
      rollout[geneIndex] = clampGene(rollout[geneIndex] + (random() * 2 - 1) * stepSize, geneMin, geneMax);
      result = evaluateFeatureFitness(unflatten(rollout), objectiveWeights, budget, metrics);
      if (result > bestFitness) {
        bestFitness = result;
        best = [...rollout];
      }
    }
    for (const nodeIndex of path) {
      nodes[nodeIndex].visits += 1;
      nodes[nodeIndex].rewardSum += result;
      nodes[nodeIndex].maxReward = Math.max(nodes[nodeIndex].maxReward, result);
    }
    fitnessTrajectory.push(bestFitness);
  }
  let maxDepth = 0;
  for (const node of nodes) maxDepth = Math.max(maxDepth, node.depth);
  const rootChildVisits = nodes[0].children.reduce((sum, childIndex) => sum + nodes[childIndex].visits, 0);
  const rootRewardSum = nodes[0].rewardSum;
  const rootMeanReward = nodes[0].visits > 0 ? rootRewardSum / nodes[0].visits : rootFitness;
  let maxObservedReward = rootFitness;
  for (const node of nodes) maxObservedReward = Math.max(maxObservedReward, node.maxReward);
  return {
    candidates: featureOutput(kind, source, unflatten(best), plan, {
      searchRule: "uct-selection-expansion-bounded-rollout-mean-backup",
      objectiveId,
      objectiveWeights,
      objectiveDirection: "maximize",
      iterations,
      rolloutDepth,
      explorationConstant,
      branchingFactor,
      maxNodes,
      stepSize,
      genomeLength,
      geneMin,
      geneMax,
      initialFitness: initialBestFitness,
      initialBestFitness,
      bestFitness,
      nodeCount: nodes.length,
      maxDepth,
      rootRewardSum,
      rootMeanReward,
      maxObservedReward,
      rootVisits: nodes[0].visits,
      rootChildVisits,
      truncatedExpansions,
      fitnessTrajectory,
      rewardBackup: "sum-and-mean-uct-with-separate-max",
      ...featureEvaluationMetadata(metrics)
    })
  };
}

const TILE_DELTA = Object.freeze({
  north: Object.freeze({ dx: 0, dy: -1 }),
  east: Object.freeze({ dx: 1, dy: 0 }),
  south: Object.freeze({ dx: 0, dy: 1 }),
  west: Object.freeze({ dx: -1, dy: 0 })
});

function parseTileDomain(value, path, maxCells) {
  if (!value || value.type !== "tile-domain" || !isPlainObject(value.value)) {
    throw new Error(`${path}にはtile-domain typed inputが必要です`);
  }
  const payload = value.value;
  const bounds = normalizeWorldgen45Bounds(payload.bounds, `${path}.bounds`);
  const width = payload.width === undefined ? bounds.width : Number(payload.width);
  const height = payload.height === undefined ? bounds.height : Number(payload.height);
  if (!Number.isInteger(width) || !Number.isInteger(height) || width !== bounds.width || height !== bounds.height) {
    throw new Error(`${path}.width/heightがboundsと一致しません`);
  }
  const cells = width * height;
  if (cells < 1 || cells > maxCells) throw new Error(`${path}のcell数が1〜${maxCells}の範囲外です`);
  const rawTiles = payload.tiles;
  if (!Array.isArray(rawTiles) || rawTiles.length < 1 || rawTiles.length > MAX_EVO_TILES) {
    throw new Error(`${path}.tilesは1〜${MAX_EVO_TILES}件の配列が必要です`);
  }
  const tiles = rawTiles.map((tile, index) => {
    const number = Number(tile);
    if (!Number.isInteger(number) || number < 0 || number > 255) throw new Error(`${path}.tiles[${index}]が不正です`);
    return number;
  });
  if (new Set(tiles).size !== tiles.length) throw new Error(`${path}.tilesが重複しています`);
  const tileSet = new Set(tiles);
  const adjacency = payload.adjacency;
  if (!isPlainObject(adjacency)) throw new Error(`${path}.adjacencyはdirection objectが必要です`);
  const allowed = {};
  for (const direction of TILE_DIRECTIONS) {
    const entry = adjacency[direction.name];
    if (!isPlainObject(entry)) throw new Error(`${path}.adjacency.${direction.name}が必要です`);
    allowed[direction.name] = {};
    for (const tile of tiles) {
      const raw = entry[tile] ?? entry[String(tile)];
      if (!Array.isArray(raw) || raw.length < 1) throw new Error(`${path}.adjacency.${direction.name}[${tile}]が必要です`);
      const list = raw.map((candidate, candidateIndex) => {
        const number = Number(candidate);
        if (!Number.isInteger(number) || !tileSet.has(number)) {
          throw new Error(`${path}.adjacency.${direction.name}[${tile}][${candidateIndex}]がtilesにありません`);
        }
        return number;
      });
      allowed[direction.name][tile] = Object.freeze([...new Set(list)].sort((left, right) => left - right));
    }
  }
  const rawWeights = payload.weights;
  if (rawWeights !== undefined && (!Array.isArray(rawWeights) && !ArrayBuffer.isView(rawWeights))) {
    throw new Error(`${path}.weightsにはweight配列が必要です`);
  }
  if (rawWeights !== undefined && rawWeights.length !== tiles.length) {
    throw new Error(`${path}.weightsの要素数がtilesと一致しません`);
  }
  const weights = Float64Array.from(rawWeights ?? tiles.map(() => 1), (value, index) => {
    const number = Number(value);
    if (!Number.isFinite(number) || number <= 0 || number > 1_000_000) {
      throw new Error(`${path}.weights[${index}]は0より大きい有限値が必要です`);
    }
    return number;
  });
  let seedData = null;
  if (payload.data !== undefined) {
    const data = Array.from(payload.data);
    if (data.length !== cells) throw new Error(`${path}.dataがboundsと一致しません`);
    seedData = data.map((tile, index) => {
      const number = Number(tile);
      if (!Number.isInteger(number) || !tileSet.has(number)) throw new Error(`${path}.data[${index}]がtilesにありません`);
      return number;
    });
  }
  return {
    bounds, width, height, cells,
    tiles: Object.freeze(tiles),
    allowed: Object.freeze(allowed),
    weights,
    seedData
  };
}

function verifyTileMapAdjacency(cells, source, budget, metrics) {
  const { width, height, allowed, tiles, weights } = source;
  const cellCount = width * height;
  let violations = 0;
  const counts = new Map(tiles.map(tile => [tile, 0]));
  let adjacencyVisits = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const current = cells[y * width + x];
      counts.set(current, (counts.get(current) ?? 0) + 1);
      budget.consume("cells");
      metrics.cellVisits += 1;
      for (const direction of TILE_DIRECTIONS) {
        const nx = x + TILE_DELTA[direction.name].dx;
        const ny = y + TILE_DELTA[direction.name].dy;
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        const neighbor = cells[ny * width + nx];
        budget.consume("evaluations");
        adjacencyVisits += 1;
        if (!allowed[direction.name][current].includes(neighbor)) violations += 1;
      }
    }
  }
  metrics.adjacencyVisits += adjacencyVisits;
  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
  const targetFrequencyScore = tiles.reduce((sum, tile, index) => {
    return sum + ((counts.get(tile) ?? 0) / cellCount) * (weights[index] / totalWeight);
  }, 0);
  const diversity = [...counts.values()].filter(count => count > 0).length;
  return { violations, diversity, targetFrequencyScore };
}

function candidateFitness(valid, violations, diversity, targetFrequencyScore) {
  if (!valid) return -1_000_000 - violations;
  return 1_000_000 + diversity * 1_000 + targetFrequencyScore;
}

function compareEvoCandidates(left, right) {
  if (left.valid !== right.valid) return left.valid ? -1 : 1;
  if (left.violations !== right.violations) return left.violations - right.violations;
  if (left.diversity !== right.diversity) return right.diversity - left.diversity;
  if (left.targetFrequencyScore !== right.targetFrequencyScore) return right.targetFrequencyScore - left.targetFrequencyScore;
  return left.index - right.index;
}

function cloneEvoIndividual(individual) {
  return {
    tileWeights: [...individual.tileWeights],
    seedSalt: individual.seedSalt
  };
}

function runEvolutionaryWfc({ inputs, params, budget, context, random, maxMemoryBytes }) {
  const kind = "evolutionary-wfc";
  assertAllowedParams(params, ["populationSize", "generations", "crossoverRate", "mutationRate", "tournamentSize", "eliteCount", "maxCells"], `${kind}.params`);
  const populationSize = integerValue(params.populationSize, 6, 2, 32, `${kind}.params.populationSize`);
  const generations = integerValue(params.generations, 8, 0, 256, `${kind}.params.generations`);
  const crossoverRate = rateValue(params.crossoverRate, 0.8, `${kind}.params.crossoverRate`);
  const mutationRate = rateValue(params.mutationRate, 0.05, `${kind}.params.mutationRate`);
  const tournamentSize = integerValue(params.tournamentSize, 2, 2, 8, `${kind}.params.tournamentSize`);
  if (tournamentSize > populationSize) throw new Error(`${kind}.params.tournamentSizeはpopulationSize以下が必要です`);
  const eliteCount = integerValue(params.eliteCount, 1, 0, 4, `${kind}.params.eliteCount`);
  if (eliteCount >= populationSize) throw new Error(`${kind}.params.eliteCountはpopulationSize未満が必要です`);
  const maxCells = integerValue(params.maxCells, MAX_EVO_CELLS, 1, MAX_EVO_CELLS, `${kind}.params.maxCells`);
  const source = parseTileDomain(inputs.domain, `${kind}.domain`, maxCells);
  const offspringPerGeneration = populationSize - eliteCount;
  const candidateUpperBound = safeAdd(`${kind}.candidate upper bound`, populationSize, safeMultiply(`${kind}.offspring upper bound`, generations, offspringPerGeneration));
  budget.assertWithin("generations", generations);
  budget.assertWithin("candidates", candidateUpperBound);
  const genomeBytes = safeAdd(
    `${kind}.genome bytes`,
    safeMultiply(`${kind}.tile weight bytes`, source.tiles.length, Float64Array.BYTES_PER_ELEMENT),
    8
  );
  const solverMemoryPlan = estimateWfcSimpleTiledMemory({
    cellCount: source.cells,
    tileCount: source.tiles.length,
    weightsBytes: safeMultiply(`${kind}.weights bytes`, source.tiles.length, Float64Array.BYTES_PER_ELEMENT)
  });
  const plan = memoryPlan(Math.min(maxMemoryBytes, MAX_MEMORY_BYTES), `${kind}.memory`, {
    populationGenomeBytes: safeMultiply(`${kind}.population genome bytes`, populationSize, genomeBytes),
    offspringGenomeBytes: safeMultiply(`${kind}.offspring genome bytes`, offspringPerGeneration, genomeBytes),
    populationScoreBytes: safeMultiply(`${kind}.population score bytes`, populationSize, 96),
    populationPhenotypeMapBytes: 0,
    activeWfcBytes: solverMemoryPlan.estimatedMemoryBytes,
    bestMapBytes: safeMultiply(`${kind}.best map bytes`, source.cells, Uint8Array.BYTES_PER_ELEMENT),
    finalOutputBytes: safeMultiply(`${kind}.final output bytes`, source.cells, Uint8Array.BYTES_PER_ELEMENT),
    bestGenomeBytes: genomeBytes,
    temporaryEvaluationBytes: safeAdd(
      `${kind}.temporary evaluation bytes`,
      safeMultiply(`${kind}.temporary quality state bytes`, source.cells, 4),
      safeMultiply(`${kind}.temporary tile state bytes`, source.tiles.length, 128),
      4_096
    ),
    metadataBytes: 16_384,
    arrayOverhead: safeAdd(
      `${kind}.array overhead`,
      safeMultiply(`${kind}.population array overhead`, populationSize, 256),
      safeMultiply(`${kind}.tile metadata overhead`, source.tiles.length, 256),
      8_192
    )
  });
  const memoryLimit = Math.min(maxMemoryBytes, MAX_MEMORY_BYTES);
  const memoryPreflight = Object.freeze({
    beforePopulationAllocation: true,
    beforeWfcAllocation: true,
    populationSize,
    offspringCount: offspringPerGeneration,
    tileCount: source.tiles.length,
    cellCount: source.cells,
    wfcCandidateCount: candidateUpperBound,
    bestMapBytes: plan.breakdown.bestMapBytes,
    finalOutputBytes: plan.breakdown.finalOutputBytes,
    plannedMemoryBytes: plan.total,
    maxMemoryBytes: memoryLimit
  });
  const randomIndividual = () => ({
    tileWeights: source.weights.map(weight => Math.max(Number.MIN_VALUE, Math.min(1_000_000, weight * (0.5 + random() * 1.5)))),
    seedSalt: Math.floor(random() * 0x1_0000_0000) >>> 0
  });
  const baselineIndividual = { tileWeights: [...source.weights], seedSalt: 0 };
  const metrics = {
    candidateEvaluations: 0,
    fitnessEvaluations: 0,
    cellVisits: 0,
    adjacencyVisits: 0,
    wfcExecutions: 0,
    validPhenotypeCount: 0,
    contradictionCount: 0,
    wfcEvaluationUsage: 0,
    wfcStepUsage: 0,
    wfcBacktrackUsage: 0,
    wfcNodeUsage: 0,
    budgetTruncationCount: 0
  };
  let bestEntry = null;
  let bestIndividual = null;
  let bestQuality = null;
  let bestMap = null;
  let bestFitness = -Infinity;
  const recordBest = (evaluation, index) => {
    const candidate = {
      individual: evaluation.individual,
      fitness: evaluation.fitness,
      valid: evaluation.valid,
      violations: evaluation.violations,
      diversity: evaluation.diversity,
      targetFrequencyScore: evaluation.targetFrequencyScore,
      index
    };
    if (bestEntry && compareEvoCandidates(candidate, bestEntry) >= 0) return;
    bestEntry = {
      ...candidate,
      individual: cloneEvoIndividual(candidate.individual)
    };
    bestIndividual = cloneEvoIndividual(candidate.individual);
    bestQuality = {
      valid: candidate.valid,
      violations: candidate.violations,
      diversity: candidate.diversity,
      targetFrequencyScore: candidate.targetFrequencyScore
    };
    bestFitness = candidate.fitness;
    bestMap = evaluation.map;
  };
  const evaluateIndividual = (individual, index) => {
    metrics.candidateEvaluations += 1;
    metrics.fitnessEvaluations += 1;
    metrics.wfcExecutions += 1;
    const before = budget.snapshot().usage;
    try {
      const result = runFoundationalWfcSimpleTiled({
        inputs: { domain: inputs.domain },
        params: { weights: individual.tileWeights },
        random: createExecutionRng(context, `${kind}:phenotype:${individual.seedSalt}`),
        budget,
        maxMemoryBytes,
        maxOutputCells: source.cells
      });
      const data = result.map.value.data;
      const after = budget.snapshot().usage;
      metrics.wfcEvaluationUsage += after.evaluations - before.evaluations;
      metrics.wfcStepUsage += after.steps - before.steps;
      metrics.wfcBacktrackUsage += after.backtracks - before.backtracks;
      metrics.wfcNodeUsage += after.nodes - before.nodes;
      const quality = verifyTileMapAdjacency(data, source, budget, metrics);
      if (quality.violations === 0) metrics.validPhenotypeCount += 1;
      const evaluation = {
        individual,
        map: result.map,
        valid: quality.violations === 0,
        ...quality,
        fitness: candidateFitness(quality.violations === 0, quality.violations, quality.diversity, quality.targetFrequencyScore)
      };
      recordBest(evaluation, index);
      return {
        individual,
        valid: evaluation.valid,
        violations: evaluation.violations,
        diversity: evaluation.diversity,
        targetFrequencyScore: evaluation.targetFrequencyScore,
        fitness: evaluation.fitness,
        index
      };
    } catch (error) {
      const message = error?.message || String(error);
      // A phenotype can consume a data-dependent amount of WFC work.  If the
      // hard evaluation budget is reached between two candidates, stop the
      // evolutionary search at the last complete generation and return its
      // already-owned best phenotype.  The tracker throws before an
      // over-budget increment is committed, so the returned result remains
      // inside the declared budget instead of turning a bounded run into a
      // failed run at the final cell.
      if (/budget\s+\w+\s+を超過しました/.test(message)) {
        metrics.budgetTruncationCount += 1;
        return { budgetExhausted: true, index };
      }
      if (!/矛盾|解を発見/.test(message)) throw error;
      metrics.contradictionCount += 1;
      const after = budget.snapshot().usage;
      metrics.wfcEvaluationUsage += after.evaluations - before.evaluations;
      metrics.wfcStepUsage += after.steps - before.steps;
      metrics.wfcBacktrackUsage += after.backtracks - before.backtracks;
      metrics.wfcNodeUsage += after.nodes - before.nodes;
      const evaluation = {
        individual,
        map: null,
        valid: false,
        violations: source.cells * 4,
        diversity: 0,
        targetFrequencyScore: 0,
        fitness: candidateFitness(false, source.cells * 4, 0, 0)
      };
      recordBest(evaluation, index);
      return {
        individual,
        valid: evaluation.valid,
        violations: evaluation.violations,
        diversity: evaluation.diversity,
        targetFrequencyScore: evaluation.targetFrequencyScore,
        fitness: evaluation.fitness,
        index
      };
    }
  };
  let population = [];
  for (let member = 0; member < populationSize; member++) population.push(member === 0 ? baselineIndividual : randomIndividual());
  budget.consume("candidates", populationSize);
  const initialScored = population.map((individual, index) => evaluateIndividual(individual, index));
  if (initialScored.some(entry => entry?.budgetExhausted)) {
    throw new Error(`${kind}の初期populationがevaluation budget内に収まりません`);
  }
  let scored = initialScored;
  const rankAll = entries => entries
    .map((entry, position) => ({ ...entry, index: entry.index ?? position, position }))
    .sort((left, right) => compareEvoCandidates(left, right));
  let ranked = rankAll(scored);
  if (!bestMap) throw new Error(`${kind}の初期populationにvalidなWFC phenotypeがありません`);
  let bestViolations = bestQuality.violations;
  let bestDiversity = bestQuality.diversity;
  let bestTargetFrequencyScore = bestQuality.targetFrequencyScore;
  const initialViolations = bestViolations;
  const initialDiversity = bestDiversity;
  const initialBestFitness = bestFitness;
  const violationTrajectory = [bestViolations];
  const diversityTrajectory = [bestDiversity];
  const fitnessTrajectory = [bestFitness];
  let crossoverCount = 0;
  let mutationCount = 0;
  let completedGenerations = 0;
  let budgetTruncated = false;
  generationLoop: for (let generation = 0; generation < generations; generation++) {
    budget.consume("generations");
    ranked = rankAll(scored);
    const elites = ranked.slice(0, eliteCount).map(entry => ({
      individual: cloneEvoIndividual(entry.individual),
      fitness: entry.fitness,
      valid: entry.valid,
      violations: entry.violations,
      diversity: entry.diversity,
      targetFrequencyScore: entry.targetFrequencyScore,
      index: entry.index
    }));
    const offspring = [];
    while (offspring.length < offspringPerGeneration) {
      const fitnesses = scored.map(entry => entry.fitness);
      const parentA = scored[tournamentIndex(fitnesses, tournamentSize, random)].individual;
      const parentB = scored[tournamentIndex(fitnesses, tournamentSize, random)].individual;
      const crossoverEvent = random() < crossoverRate;
      const childWeights = crossoverEvent
        ? parentA.tileWeights.map((weight, index) => random() < 0.5 ? weight : parentB.tileWeights[index])
        : [...parentA.tileWeights];
      if (crossoverEvent) crossoverCount += 1;
      let childSeedSalt = parentA.seedSalt;
      if (crossoverEvent && random() < 0.5) childSeedSalt = parentB.seedSalt;
      const child = {
        tileWeights: childWeights.map(weight => {
          if (random() < mutationRate) {
            mutationCount += 1;
            return Math.max(Number.MIN_VALUE, Math.min(1_000_000, weight * (0.75 + random() * 0.5)));
          }
          return weight;
        }),
        seedSalt: childSeedSalt
      };
      if (random() < mutationRate) {
          mutationCount += 1;
          child.seedSalt = Math.floor(random() * 0x1_0000_0000) >>> 0;
      }
      offspring.push(child);
    }
    budget.consume("candidates", offspring.length);
    const offspringScored = [];
    for (let index = 0; index < offspring.length; index++) {
      const evaluation = evaluateIndividual(offspring[index], elites.length + index);
      if (evaluation?.budgetExhausted) {
        budgetTruncated = true;
        break generationLoop;
      }
      offspringScored.push(evaluation);
    }
    scored = [
      ...elites.map((entry, index) => ({ ...entry, index })),
      ...offspringScored
    ];
    ranked = rankAll(scored);
    bestViolations = bestQuality.violations;
    bestDiversity = bestQuality.diversity;
    bestTargetFrequencyScore = bestQuality.targetFrequencyScore;
    violationTrajectory.push(bestViolations);
    diversityTrajectory.push(bestDiversity);
    fitnessTrajectory.push(bestFitness);
    completedGenerations += 1;
  }
  return {
    map: createTypedValue("tile-map", {
      ...outputMetadata(kind, plan, {
        searchRule: "evolve-wfc-parameters-with-e7-phenotype-generation",
        evolvedGenome: ["tileWeights", "seedSalt"],
        objectiveId: "wfc-validity-diversity-target-frequency",
        objectiveDirection: "maximize",
        populationSize,
        generations: completedGenerations,
        requestedGenerations: generations,
        budgetTruncated,
        crossoverRate,
        mutationRate,
        tournamentSize,
        eliteCount,
        initialViolations,
        bestViolations,
        bestDiversity,
        initialDiversity,
        initialBestFitness,
        bestTargetFrequencyScore,
        bestFitness,
        crossoverCount,
        mutationCount,
        violationTrajectory,
        diversityTrajectory,
        fitnessTrajectory,
        validPhenotypeCount: metrics.validPhenotypeCount,
        contradictionCount: metrics.contradictionCount,
        phenotypeValidity: bestQuality.valid,
        adjacencyViolations: bestViolations,
        wfcExecutorKind: "wfc-simple-tiled",
        wfcExecutorReused: true,
        wfcExecutions: metrics.wfcExecutions,
        wfcExecutionCount: metrics.wfcExecutions,
        wfcEvaluationUsage: metrics.wfcEvaluationUsage,
        wfcStepUsage: metrics.wfcStepUsage,
        wfcBacktrackUsage: metrics.wfcBacktrackUsage,
        wfcNodeUsage: metrics.wfcNodeUsage,
        budgetTruncationCount: metrics.budgetTruncationCount,
        cellVisits: metrics.cellVisits,
        adjacencyVisits: metrics.adjacencyVisits,
        fitnessEvaluations: metrics.fitnessEvaluations,
        candidateEvaluations: metrics.candidateEvaluations,
        evaluationCount: safeAdd(`${kind}.evaluation category sum`, metrics.wfcEvaluationUsage, metrics.adjacencyVisits),
        workUnitCount: metrics.cellVisits,
        baselineSource: source.seedData ? "seedData-phenotype" : "initial-population-best",
        bestIndividual: cloneEvoIndividual(bestIndividual),
        bestQuality: { ...bestQuality },
        populationEntryFields: [
          "individual",
          "fitness",
          "valid",
          "violations",
          "diversity",
          "targetFrequencyScore",
          "index"
        ],
        populationPhenotypeMapBytes: plan.breakdown.populationPhenotypeMapBytes,
        populationPhenotypeMapsStored: 0,
        bestMapBytes: plan.breakdown.bestMapBytes,
        finalOutputBytes: plan.breakdown.finalOutputBytes,
        finalizationTemporaryArrayBytes: 0,
        bestPhenotypeMapsStored: 1,
        activeWfcBytes: plan.breakdown.activeWfcBytes,
        activeWfcCountPolicy: "one-at-a-time",
        maxActiveWfcCount: 1,
        memoryPreflight,
        activeWfcMemoryBreakdown: solverMemoryPlan.memoryBreakdown,
        finalMapMatchesBestPhenotype: true,
        finalMapSource: "best-phenotype",
        memoryAggregationPolicy: "population-genomes-plus-population-scores-plus-one-active-wfc-plus-one-best-map-plus-one-final-output-snapshot-plus-temporary-candidate-state"
      }),
      bounds: source.bounds,
      width: source.width,
      height: source.height,
      data: bestMap.value.data
    })
  };
}

export function calculateBehaviorTreeNodeCount(branchingFactor, treeDepth) {
  if (!Number.isSafeInteger(branchingFactor) || branchingFactor < 1) {
    throw new Error("Behavior Tree branchingFactorは1以上のsafe integerが必要です");
  }
  if (!Number.isSafeInteger(treeDepth) || treeDepth < 0) {
    throw new Error("Behavior Tree treeDepthは0以上のsafe integerが必要です");
  }
  if (branchingFactor === 1) return safeAdd("behavior-tree theoretical node count", treeDepth, 1);
  let levelNodes = 1;
  let totalNodes = 1;
  for (let level = 0; level < treeDepth; level++) {
    levelNodes = safeMultiply("behavior-tree theoretical level nodes", levelNodes, branchingFactor);
    totalNodes = safeAdd("behavior-tree theoretical node count", totalNodes, levelNodes);
  }
  return totalNodes;
}

function runBehaviorTreePcg({ inputs, params, budget, context, random, maxMemoryBytes }) {
  const kind = "behavior-tree-pcg";
  assertAllowedParams(params, ["candidates", "treeDepth", "branchingFactor", "genomeLength", "geneMin", "geneMax", "maxFeatures", "objectiveWeights"], `${kind}.params`);
  const candidateCount = integerValue(params.candidates, 8, 1, 256, `${kind}.params.candidates`);
  const treeDepth = integerValue(params.treeDepth, 3, 1, 6, `${kind}.params.treeDepth`);
  const branchingFactor = integerValue(params.branchingFactor, 2, 1, 4, `${kind}.params.branchingFactor`);
  const theoreticalNodeCount = calculateBehaviorTreeNodeCount(branchingFactor, treeDepth);
  const { genomeLength, geneMin, geneMax, maxFeatures } = genomeRangeParams(kind, params);
  const objectiveWeights = normalizeObjectiveWeights(kind, params, genomeLength);
  const objectiveId = objectiveIdFor(objectiveWeights);
  const source = parseFeatureInput(inputs.candidates, `${kind}.candidates`, context.bounds,
    { length: genomeLength, min: geneMin, max: geneMax }, random, maxFeatures);
  const geneCount = source.items.length * genomeLength;
  const traversalsPerCandidate = Math.max(1, geneCount);
  const upperBoundVisits = safeMultiply(`${kind}.node visit upper bound`, candidateCount, theoreticalNodeCount, traversalsPerCandidate);
  const candidateUpperBound = safeAdd(`${kind}.candidate upper bound`, candidateCount, 1);
  budget.assertWithin("candidates", candidateUpperBound);
  budget.assertWithin("nodes", upperBoundVisits);
  budget.assertWithin("evaluations", safeMultiply(`${kind}.evaluation upper bound`, candidateUpperBound, geneCount));
  const plan = memoryPlan(Math.min(maxMemoryBytes, MAX_MEMORY_BYTES), `${kind}.memory`, {
    behaviorTreeBytes: safeMultiply(`${kind}.behavior tree bytes`, theoreticalNodeCount, 64),
    candidateStreamBytes: safeMultiply(`${kind}.candidate stream bytes`, Math.max(geneCount, theoreticalNodeCount), 8),
    bestGenesBytes: safeMultiply(`${kind}.best genes bytes`, geneCount, 8),
    arrayOverhead: safeAdd(
      `${kind}.array overhead`,
      safeMultiply(`${kind}.tree array overhead`, theoreticalNodeCount, 32),
      4_096
    ),
    metadataBytes: 8_192
  });
  const memoryPreflight = Object.freeze({
    beforeTreeAllocation: true,
    theoreticalNodeCount,
    branchingFactor,
    treeDepth,
    plannedMemoryBytes: plan.total,
    maxMemoryBytes: Math.min(maxMemoryBytes, MAX_MEMORY_BYTES)
  });
  const treeNodes = [];
  const buildLevel = (depth, type) => {
    const index = treeNodes.length;
    if (depth >= treeDepth) {
      treeNodes.push({ type: "action", children: [] });
      return index;
    }
    treeNodes.push({ type, children: [] });
    for (let branch = 0; branch < branchingFactor; branch++) {
      treeNodes[index].children.push(buildLevel(depth + 1, type === "selector" ? "sequence" : "selector"));
    }
    return index;
  };
  buildLevel(0, "selector");
  if (treeNodes.length !== theoreticalNodeCount) {
    throw new Error(`${kind}のtheoretical node countとtree allocationが一致しません`);
  }
  let selectorCount = 0;
  let sequenceCount = 0;
  let actionCount = 0;
  for (const node of treeNodes) {
    if (node.type === "selector") selectorCount += 1;
    else if (node.type === "sequence") sequenceCount += 1;
    else actionCount += 1;
  }
  const unflatten = flat => source.items.map((entry, itemIndex) => flat.slice(itemIndex * genomeLength, (itemIndex + 1) * genomeLength));
  const statusCounts = { SUCCESS: 0, FAILURE: 0 };
  const rootStatusCounts = { SUCCESS: 0, FAILURE: 0 };
  const actionStatusCounts = { SUCCESS: 0, FAILURE: 0 };
  const recordStatus = status => {
    statusCounts[status] += 1;
    return status;
  };
  const traverse = (nodeIndex, stream, visitCounter) => {
    return tickBehaviorTreeNode(treeNodes[nodeIndex], node => {
      const gene = geneMin + random() * (geneMax - geneMin);
      stream.push(gene);
      const status = gene >= (geneMin + geneMax) / 2
        ? BEHAVIOR_TREE_STATUS.SUCCESS
        : BEHAVIOR_TREE_STATUS.FAILURE;
      actionStatusCounts[status] += 1;
      return status;
    }, {
      resolveChild: childIndex => treeNodes[childIndex],
      onVisit: () => { visitCounter.count += 1; },
      onStatus: status => recordStatus(status)
    });
  };
  const metrics = createFeatureEvaluationMetrics();
  let best = null;
  let bestFitness = -Infinity;
  let bestCandidateIndex = -1;
  const candidateFitnesses = [];
  let nodeVisits = 0;
  const baselineFlat = source.items.map(entry => [...entry.genes]).flat();
  const baselineFitness = evaluateFeatureFitness(unflatten(baselineFlat), objectiveWeights, budget, metrics);
  budget.consume("candidates");
  candidateFitnesses.push(baselineFitness);
  best = [...baselineFlat];
  bestFitness = baselineFitness;
  bestCandidateIndex = 0;
  for (let candidate = 0; candidate < candidateCount; candidate++) {
    budget.consume("candidates");
    const stream = [];
    const visitCounter = { count: 0 };
    let rootStatus = "FAILURE";
    for (let traversal = 0; traversal < traversalsPerCandidate; traversal++) {
      rootStatus = traverse(0, stream, visitCounter);
      if (stream.length >= geneCount) break;
    }
    rootStatusCounts[rootStatus] += 1;
    nodeVisits += visitCounter.count;
    const flat = stream.slice(0, geneCount).map(gene => clampGene(gene, geneMin, geneMax));
    while (flat.length < geneCount) flat.push(geneMin);
    const fitness = evaluateFeatureFitness(unflatten(flat), objectiveWeights, budget, metrics);
    candidateFitnesses.push(fitness);
    if (fitness > bestFitness) {
      bestFitness = fitness;
      best = flat;
      bestCandidateIndex = candidate + 1;
    }
  }
  budget.consume("nodes", nodeVisits);
  const initialBaseline = baselineFitness;
  return {
    candidates: featureOutput(kind, source, unflatten(best), plan, {
      searchRule: "standard-selector-sequence-status-traversal",
      objectiveId,
      objectiveWeights,
      objectiveDirection: "maximize",
      candidates: candidateCount,
      treeDepth,
      branchingFactor,
      theoreticalNodeCount,
      treeNodeCount: theoreticalNodeCount,
      selectorCount,
      sequenceCount,
      actionCount,
      baselineIsCandidateZero: true,
      candidatesEvaluated: candidateFitnesses.length,
      bestCandidateIndex,
      candidateFitnesses,
      nodeVisits,
      genomeLength,
      geneMin,
      geneMax,
      initialFitness: initialBaseline,
      bestFitness,
      behaviorTreeSemantics: "standard-selector-sequence",
      successStatusCount: statusCounts.SUCCESS,
      failureStatusCount: statusCounts.FAILURE,
      rootSuccessCount: rootStatusCounts.SUCCESS,
      rootFailureCount: rootStatusCounts.FAILURE,
      actionSuccessCount: actionStatusCounts.SUCCESS,
      actionFailureCount: actionStatusCounts.FAILURE,
      actionSuccessThreshold: (geneMin + geneMax) / 2,
      shortCircuit: "sequence-on-failure-selector-on-success",
      memoryPreflight,
      memoryPreflightBeforeBuild: true,
      ...featureEvaluationMetadata(metrics)
    })
  };
}

function featureSearchContract({ evaluationBudget, candidateBudget, geneMin, geneMax, candidateType = "feature-set" }) {
  return {
    optimizationDomain: {
      candidateType,
      dimensions: [{ id: "gene", min: geneMin, max: geneMax, bins: 256 }],
      mutation: { maxOperations: 4_096 },
      recombination: { maxOperations: 2_048 },
      candidateBudget
    },
    objectiveProfile: {
      objectives: [{ id: "weighted-gene-sum", direction: "maximize", weight: 1 }],
      aggregation: "weighted-sum",
      tieBreak: "canonical",
      evaluationBudget
    },
    constraintContract: { constraints: [], feasibility: "all-hard", maxRepairAttempts: 0 },
    behaviorDescriptor: {
      dimensions: [
        { id: "mean-gene", min: geneMin, max: geneMax, bins: 32 },
        { id: "gene-range", min: 0, max: geneMax - geneMin, bins: 32 }
      ],
      normalization: "min-max",
      archive: { kind: "grid", cells: 64 },
      tieBreak: "canonical"
    }
  };
}

function tileSearchContract({ evaluationBudget, candidateBudget }) {
  return {
    optimizationDomain: {
      candidateType: "tile-domain",
      dimensions: [{ id: "tile", min: 0, max: MAX_EVO_TILES - 1, bins: MAX_EVO_TILES }],
      mutation: { maxOperations: 4_096 },
      recombination: { maxOperations: 2_048 },
      candidateBudget
    },
    objectiveProfile: {
      objectives: [{ id: "wfc-validity-diversity-target-frequency", direction: "maximize", weight: 1 }],
      aggregation: "lexicographic",
      tieBreak: "canonical",
      evaluationBudget
    },
    constraintContract: {
      constraints: [{ id: "wfc-adjacency", kind: "hard", metric: "count", repair: "none" }],
      feasibility: "all-hard",
      maxRepairAttempts: 0
    },
    behaviorDescriptor: {
      dimensions: [{ id: "tile-diversity", min: 1, max: MAX_EVO_TILES, bins: MAX_EVO_TILES }],
      normalization: "min-max",
      archive: { kind: "grid", cells: 64 },
      tieBreak: "canonical"
    }
  };
}

const DEFINITIONS = Object.freeze({
  "hill-climbing": {
    inputs: { candidates: { type: "feature-set", maxItems: MAX_FEATURE_ITEMS } },
    outputs: { candidates: { type: "feature-set", maxItems: MAX_FEATURE_ITEMS } },
    raw: true, playable: false, costClass: "medium",
    budget: { iterations: 1_024, evaluations: 100_000 },
    requiredHalo: 0, canonicalStrategy: "finite-single-window", memoryPolicy: "bounded",
    searchContract: featureSearchContract({ evaluationBudget: 100_000, candidateBudget: 16_385, geneMin: -10, geneMax: 10 }),
    params: { iterations: 32, neighbors: 4, stepSize: 2, genomeLength: 4, geneMin: -10, geneMax: 10, maxFeatures: MAX_FEATURE_ITEMS },
    maxMemoryBytes: MAX_MEMORY_BYTES, maxOutputCells: FEATURE_OUTPUT_CELLS
  },
  "simulated-annealing": {
    inputs: { candidates: { type: "feature-set", maxItems: MAX_FEATURE_ITEMS } },
    outputs: { candidates: { type: "feature-set", maxItems: MAX_FEATURE_ITEMS } },
    raw: true, playable: false, costClass: "medium",
    budget: { iterations: 1_024, evaluations: 100_000 },
    requiredHalo: 0, canonicalStrategy: "finite-single-window", memoryPolicy: "bounded",
    searchContract: featureSearchContract({ evaluationBudget: 100_000, candidateBudget: 1_025, geneMin: -10, geneMax: 10 }),
    params: { iterations: 32, initialTemperature: 4, coolingRate: 0.95, stepSize: 2, genomeLength: 4, geneMin: -10, geneMax: 10, maxFeatures: MAX_FEATURE_ITEMS },
    maxMemoryBytes: MAX_MEMORY_BYTES, maxOutputCells: FEATURE_OUTPUT_CELLS
  },
  "tabu-search": {
    inputs: { candidates: { type: "feature-set", maxItems: MAX_FEATURE_ITEMS } },
    outputs: { candidates: { type: "feature-set", maxItems: MAX_FEATURE_ITEMS } },
    raw: true, playable: false, costClass: "medium",
    budget: { iterations: 1_024, evaluations: 100_000 },
    requiredHalo: 0, canonicalStrategy: "finite-single-window", memoryPolicy: "bounded",
    searchContract: featureSearchContract({ evaluationBudget: 100_000, candidateBudget: 17_409, geneMin: -10, geneMax: 10 }),
    params: { iterations: 32, neighbors: 4, tabuTenure: 8, stepSize: 2, genomeLength: 4, geneMin: -10, geneMax: 10, maxFeatures: MAX_FEATURE_ITEMS },
    maxMemoryBytes: MAX_MEMORY_BYTES, maxOutputCells: FEATURE_OUTPUT_CELLS
  },
  "genetic-algorithm": {
    inputs: { candidates: { type: "feature-set", maxItems: MAX_FEATURE_ITEMS } },
    outputs: { candidates: { type: "feature-set", maxItems: MAX_FEATURE_ITEMS } },
    raw: true, playable: false, costClass: "heavy",
    budget: { generations: 4_096, evaluations: 100_000, candidates: 100_000 },
    requiredHalo: 0, canonicalStrategy: "finite-single-window", memoryPolicy: "bounded",
    searchContract: featureSearchContract({ evaluationBudget: 100_000, candidateBudget: 32_832, geneMin: -10, geneMax: 10 }),
    params: { populationSize: 8, generations: 12, crossoverRate: 0.85, mutationRate: 0.25, tournamentSize: 2, eliteCount: 1, stepSize: 2, genomeLength: 4, geneMin: -10, geneMax: 10, maxFeatures: MAX_FEATURE_ITEMS },
    maxMemoryBytes: MAX_MEMORY_BYTES, maxOutputCells: FEATURE_OUTPUT_CELLS
  },
  "differential-evolution": {
    inputs: { candidates: { type: "feature-set", maxItems: MAX_FEATURE_ITEMS } },
    outputs: { candidates: { type: "feature-set", maxItems: MAX_FEATURE_ITEMS } },
    raw: true, playable: false, costClass: "heavy",
    budget: { generations: 4_096, evaluations: 100_000, candidates: 100_000 },
    requiredHalo: 0, canonicalStrategy: "finite-single-window", memoryPolicy: "bounded",
    searchContract: featureSearchContract({ evaluationBudget: 100_000, candidateBudget: 32_832, geneMin: -10, geneMax: 10 }),
    params: { populationSize: 8, generations: 12, differentialWeight: 0.7, crossoverRate: 0.9, genomeLength: 4, geneMin: -10, geneMax: 10, maxFeatures: MAX_FEATURE_ITEMS },
    maxMemoryBytes: MAX_MEMORY_BYTES, maxOutputCells: FEATURE_OUTPUT_CELLS
  },
  "cma-es": {
    inputs: { candidates: { type: "feature-set", maxItems: MAX_FEATURE_ITEMS } },
    outputs: { candidates: { type: "feature-set", maxItems: MAX_FEATURE_ITEMS } },
    raw: true, playable: false, costClass: "heavy",
    budget: { generations: 4_096, evaluations: 100_000, candidates: 100_000 },
    requiredHalo: 0, canonicalStrategy: "finite-single-window", memoryPolicy: "bounded",
    searchContract: featureSearchContract({ evaluationBudget: 100_000, candidateBudget: 32_833, geneMin: -10, geneMax: 10 }),
    params: { populationSize: 8, generations: 12, initialStepSize: 1, genomeLength: 4, geneMin: -10, geneMax: 10, maxFeatures: MAX_FEATURE_ITEMS },
    maxMemoryBytes: MAX_MEMORY_BYTES, maxOutputCells: FEATURE_OUTPUT_CELLS
  },
  "monte-carlo-tree-search": {
    inputs: { candidates: { type: "feature-set", maxItems: MAX_FEATURE_ITEMS } },
    outputs: { candidates: { type: "feature-set", maxItems: MAX_FEATURE_ITEMS } },
    raw: true, playable: false, costClass: "heavy",
    budget: { iterations: 4_096, nodes: 65_536, evaluations: 100_000 },
    requiredHalo: 0, canonicalStrategy: "finite-single-window", memoryPolicy: "bounded",
    searchContract: featureSearchContract({ evaluationBudget: 100_000, candidateBudget: 17_409, geneMin: -10, geneMax: 10 }),
    params: { iterations: 48, rolloutDepth: 4, explorationConstant: 1.4142135623730951, branchingFactor: 8, maxNodes: 256, stepSize: 2, genomeLength: 4, geneMin: -10, geneMax: 10, maxFeatures: MAX_FEATURE_ITEMS },
    maxMemoryBytes: MAX_MEMORY_BYTES, maxOutputCells: FEATURE_OUTPUT_CELLS
  },
  "evolutionary-wfc": {
    inputs: { domain: { type: "tile-domain", maxItems: MAX_EVO_CELLS } },
    outputs: { map: { type: "tile-map", maxItems: MAX_EVO_CELLS } },
    raw: true, playable: false, costClass: "experimental",
    budget: { generations: 4_096, evaluations: 100_000, candidates: 100_000, steps: 1_000_000, backtracks: 100_000, nodes: 1_000_000 },
    requiredHalo: 0, canonicalStrategy: "finite-single-window", memoryPolicy: "bounded",
    searchContract: tileSearchContract({ evaluationBudget: 100_000, candidateBudget: 8_256 }),
    params: { populationSize: 6, generations: 8, crossoverRate: 0.8, mutationRate: 0.05, tournamentSize: 2, eliteCount: 1, maxCells: MAX_EVO_CELLS },
    maxMemoryBytes: MAX_MEMORY_BYTES, maxOutputCells: MAX_EVO_CELLS
  },
  "behavior-tree-pcg": {
    inputs: { candidates: { type: "feature-set", maxItems: MAX_FEATURE_ITEMS } },
    outputs: { candidates: { type: "feature-set", maxItems: MAX_FEATURE_ITEMS } },
    raw: true, playable: false, costClass: "heavy",
    budget: { nodes: 100_000, evaluations: 100_000, candidates: 100_000 },
    requiredHalo: 0, canonicalStrategy: "finite-single-window", memoryPolicy: "bounded",
    searchContract: featureSearchContract({ evaluationBudget: 100_000, candidateBudget: 257, geneMin: -10, geneMax: 10 }),
    params: { candidates: 8, treeDepth: 3, branchingFactor: 2, genomeLength: 4, geneMin: -10, geneMax: 10, maxFeatures: MAX_FEATURE_ITEMS },
    maxMemoryBytes: MAX_MEMORY_BYTES, maxOutputCells: FEATURE_OUTPUT_CELLS
  }
});
export const SEARCH_EVOLUTION_ALGORITHM_DEFINITIONS = Object.freeze(Object.fromEntries(
  SEARCH_EVOLUTION_ALGORITHM_KINDS.map(kind => [kind, Object.freeze({ kind, ...DEFINITIONS[kind] })])
));
export const E8_ALGORITHM_DEFINITIONS = SEARCH_EVOLUTION_ALGORITHM_DEFINITIONS;

const EXECUTORS = Object.freeze({
  "hill-climbing": runHillClimbing,
  "simulated-annealing": runSimulatedAnnealing,
  "tabu-search": runTabuSearch,
  "genetic-algorithm": runGeneticAlgorithm,
  "differential-evolution": runDifferentialEvolution,
  "cma-es": runCmaEs,
  "monte-carlo-tree-search": runMonteCarloTreeSearch,
  "evolutionary-wfc": runEvolutionaryWfc,
  "behavior-tree-pcg": runBehaviorTreePcg
});

export function isSearchEvolutionAlgorithmKind(kind) {
  return SEARCH_EVOLUTION_KIND_SET.has(kind);
}

export function registerSearchEvolutionAlgorithmKernels(registry) {
  if (!registry || typeof registry.register !== "function") throw new Error("AlgorithmKernelRegistryが必要です");
  for (const kind of SEARCH_EVOLUTION_ALGORITHM_KINDS) registry.register(SEARCH_EVOLUTION_ALGORITHM_DEFINITIONS[kind], EXECUTORS[kind]);
  return registry;
}

export function createSearchEvolutionAlgorithmKernelRegistry() {
  return registerSearchEvolutionAlgorithmKernels(createAlgorithmKernelRegistry()).freeze();
}

export const createE8AlgorithmKernelRegistry = createSearchEvolutionAlgorithmKernelRegistry;
export const registerE8AlgorithmKernels = registerSearchEvolutionAlgorithmKernels;

export function executeSearchEvolutionAlgorithm(kind, inputs, options = {}) {
  if (!SEARCH_EVOLUTION_KIND_SET.has(kind)) throw new Error(`E8で未登録のAlgorithm kindです: ${String(kind)}`);
  const registry = options.registry || createSearchEvolutionAlgorithmKernelRegistry();
  return executeAlgorithmKernel(kind, inputs, { ...options, registry });
}

export const executeE8Algorithm = executeSearchEvolutionAlgorithm;

export function searchEvolutionAlgorithmDefinition(kind) {
  if (!SEARCH_EVOLUTION_KIND_SET.has(kind)) throw new Error(`E8で未登録のAlgorithm kindです: ${String(kind)}`);
  return SEARCH_EVOLUTION_ALGORITHM_DEFINITIONS[kind];
}

export const e8AlgorithmDefinition = searchEvolutionAlgorithmDefinition;

export function searchEvolutionAlgorithmKindCount() {
  return SEARCH_EVOLUTION_ALGORITHM_KINDS.length;
}

export const e8AlgorithmKindCount = searchEvolutionAlgorithmKindCount;

export function searchEvolutionAlgorithmCatalogSubset() {
  return Object.freeze(SEARCH_EVOLUTION_ALGORITHM_KINDS.map(kind => ({
    kind,
    definition: SEARCH_EVOLUTION_ALGORITHM_DEFINITIONS[kind]
  })));
}

if (!SEARCH_EVOLUTION_ALGORITHM_KINDS.every(kind => WORLDGEN45_ALGORITHM_KINDS.includes(kind))) {
  throw new Error("E8 Algorithm kindがWorldGen 4.5 catalogにありません");
}
