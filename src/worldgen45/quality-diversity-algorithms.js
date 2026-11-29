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
import { createTypedValue } from "./types.js";
import { safeAdd, safeMultiply } from "./wfc-accounting.js";

// Gate E9 — Quality Diversity (4 kinds).
//
// kind                    | input -> output            | core principle
// ------------------------+----------------------------+-----------------------------------------------
// novelty-search          | feature-set -> feature-set | descriptor-distance archive + novelty selection
// map-elites              | feature-set -> feature-set | one fitness elite per behavior cell
// constrained-map-elites  | feature-set -> feature-set | feasible-first constrained cell replacement
// cma-me                  | feature-set -> feature-set | shared diagonal CMA adaptation + archive-improvement emitter
//
// The four executors share typed feature/genome, descriptor accounting, and
// the pure diagonal CMA distribution helper where applicable.  Their search
// state, acceptance rule, and archive update rule are separate.  All four are Raw-only resources.  Their
// finite-single-window output is a structured full-item-containment subset so a
// canonical run can evaluate a global feature set once and crop it safely.

export const QUALITY_DIVERSITY_ALGORITHM_KINDS = Object.freeze([
  "novelty-search",
  "map-elites",
  "constrained-map-elites",
  "cma-me"
]);
export const E9_ALGORITHM_KINDS = QUALITY_DIVERSITY_ALGORITHM_KINDS;
const QUALITY_DIVERSITY_KIND_SET = new Set(QUALITY_DIVERSITY_ALGORITHM_KINDS);

const MAX_MEMORY_BYTES = 64 * 1024 * 1024;
const MAX_FEATURE_ITEMS = 1_024;
const MAX_GENOME_LENGTH = 16;
const MAX_DESCRIPTOR_BINS = 8;
const MAX_ARCHIVE_ENTRIES = 128;
const FEATURE_OUTPUT_CELLS = 4_096;
const ITEM_OVERHEAD_BYTES = 256;
const ARCHIVE_ENTRY_OVERHEAD_BYTES = 192;
const METADATA_BASE_BYTES = 4_096;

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
  return finiteValue(value, fallback, 0, 1, path);
}

function clamp(value, minimum, maximum) {
  return Math.max(minimum, Math.min(maximum, value));
}

function clampGene(value, minimum, maximum) {
  return clamp(value, minimum, maximum);
}

function memoryPlan(maxMemoryBytes, path, breakdown) {
  const normalized = {};
  let total = 0;
  for (const [key, value] of Object.entries(breakdown)) {
    if (!Number.isSafeInteger(value) || value < 0) throw new Error(`${path}.${key}のmemory estimateが不正です`);
    normalized[key] = value;
    total = safeAdd(`${path}.total`, total, value);
  }
  if (total > maxMemoryBytes) throw new Error(`${path}のbounded memory予算を満たせません: ${total} > ${maxMemoryBytes}`);
  return Object.freeze({ total, breakdown: Object.freeze(normalized) });
}

function pointInBounds(x, y, bounds) {
  return x >= bounds.x && y >= bounds.y
    && x < bounds.x + bounds.width && y < bounds.y + bounds.height;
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

function featureGeometryContained(item, bounds) {
  const boundsValue = item?.bounds ?? item?.geometry?.bounds;
  if (boundsValue !== undefined) return boundsWithin(normalizeWorldgen45Bounds(boundsValue, "$feature.bounds"), bounds);
  const pointsValue = item?.points ?? item?.geometry?.points;
  if (Array.isArray(pointsValue)) {
    return pointsValue.length > 0 && pointsValue.every(point => {
      const source = Array.isArray(point) ? { x: point[0], y: point[1] } : (point?.point ?? point);
      return pointInBounds(Number(source?.x), Number(source?.y), bounds);
    });
  }
  const point = item?.point ?? item;
  return pointInBounds(Number(point?.x), Number(point?.y), bounds);
}

function inspectFeatureInput(value, path, fallbackBounds, genome, maxFeatures) {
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
  if (payload.count !== undefined && payload.count !== rawItems.length) throw new Error(`${path}.countがitemsと一致しません`);
  const ids = new Set();
  for (const [index, item] of rawItems.entries()) {
    const itemPath = `${path}.items[${index}]`;
    if (!isPlainObject(item)) throw new Error(`${itemPath}はobjectが必要です`);
    const id = item.id === undefined ? `candidate-${index + 1}` : String(item.id);
    if (id.length < 1 || id.length > 128) throw new Error(`${itemPath}.idが不正です`);
    if (ids.has(id)) throw new Error(`${path}.itemsのIDが重複しています: ${id}`);
    ids.add(id);
    assertFeatureGeometry(item, itemPath, bounds);
    if (item.values === undefined) continue;
    if (!Array.isArray(item.values) || item.values.length < 1 || item.values.length > MAX_GENOME_LENGTH) {
      throw new Error(`${itemPath}.valuesは1〜${MAX_GENOME_LENGTH}件の有限数値配列が必要です`);
    }
    for (const [geneIndex, rawGene] of item.values.entries()) {
      if (rawGene === undefined) continue;
      if (!Number.isFinite(Number(rawGene))) throw new Error(`${itemPath}.values[${geneIndex}]には有限の数値が必要です`);
    }
  }
  return Object.freeze({ bounds, items: rawItems, itemCount: rawItems.length });
}

function materializeFeatureInput(info, genome, random) {
  let initializedGenes = 0;
  const items = info.items.map((item, index) => {
    const raw = item.values;
    const genes = [];
    if (raw === undefined) {
      initializedGenes += 1;
      for (let geneIndex = 0; geneIndex < genome.length; geneIndex++) {
        genes.push(genome.min + random() * (genome.max - genome.min));
      }
    } else {
      for (let geneIndex = 0; geneIndex < genome.length; geneIndex++) {
        const source = raw[geneIndex];
        genes.push(source === undefined ? genome.min : clampGene(Number(source), genome.min, genome.max));
      }
    }
    return { id: item.id === undefined ? `candidate-${index + 1}` : String(item.id), item, genes };
  });
  return { bounds: info.bounds, items, initializedGenes };
}

function normalizeGenome(kind, params) {
  const length = integerValue(params.genomeLength, 4, 1, MAX_GENOME_LENGTH, `${kind}.params.genomeLength`);
  const min = finiteValue(params.geneMin, -10, -1_000_000, 1_000_000, `${kind}.params.geneMin`);
  const max = finiteValue(params.geneMax, 10, -1_000_000, 1_000_000, `${kind}.params.geneMax`);
  if (!(max > min)) throw new Error(`${kind}.params.geneMaxはgeneMinより大きい値が必要です`);
  const maxFeatures = integerValue(params.maxFeatures, MAX_FEATURE_ITEMS, 1, MAX_FEATURE_ITEMS, `${kind}.params.maxFeatures`);
  return Object.freeze({ length, min, max, maxFeatures, range: max - min });
}

function normalizeObjectiveWeights(kind, params, length) {
  const raw = params.objectiveWeights;
  if (raw !== undefined && !Array.isArray(raw) && !ArrayBuffer.isView(raw)) {
    throw new Error(`${kind}.params.objectiveWeightsには数値配列が必要です`);
  }
  const weights = raw === undefined
    ? Array.from({ length }, () => 1)
    : Array.from(raw, (value, index) => {
      const number = Number(value);
      if (!Number.isFinite(number) || Math.abs(number) > 1_000_000) {
        throw new Error(`${kind}.params.objectiveWeights[${index}]には範囲内の有限の数値が必要です`);
      }
      return number;
    });
  if (weights.length !== length) throw new Error(`${kind}.params.objectiveWeightsはgenomeLength (${length})件必要です`);
  return Object.freeze(weights);
}

function normalizeDescriptorConfig(kind, params, genome) {
  const bins = integerValue(
    params.archiveBins ?? params.descriptorBins,
    MAX_DESCRIPTOR_BINS,
    2,
    MAX_DESCRIPTOR_BINS,
    `${kind}.params.descriptorBins`
  );
  const cells = safeMultiply(`${kind}.descriptorCells`, bins, bins);
  return Object.freeze({ bins, cells, dimensions: Object.freeze([
    Object.freeze({ id: "mean-gene", min: genome.min, max: genome.max, bins }),
    Object.freeze({ id: "gene-range", min: 0, max: genome.range, bins })
  ]) });
}

function normalizeStepSize(kind, params, genome) {
  const fallback = Math.min(2, genome.range / 4) || genome.range / 4;
  return finiteValue(params.stepSize, fallback, Number.MIN_VALUE, genome.range, `${kind}.params.stepSize`);
}

function normalizedDescriptor(value, minimum, maximum) {
  if (!(maximum > minimum)) return 0;
  return clamp((value - minimum) / (maximum - minimum), 0, 1);
}

function descriptorCell(vector, bins) {
  const x = Math.min(bins - 1, Math.floor(vector[0] * bins));
  const y = Math.min(bins - 1, Math.floor(vector[1] * bins));
  return x + y * bins;
}

function consumeEvaluations(budget, amount, metrics, category) {
  if (!Number.isSafeInteger(amount) || amount < 0) throw new Error(`evaluation amountが不正です: ${amount}`);
  budget.consume("evaluations", amount);
  metrics.evaluationCount += amount;
  if (category) metrics[category] = (metrics[category] || 0) + amount;
}

function evaluateCandidate(matrix, config, budget, metrics) {
  let rawSum = 0;
  let fitness = 0;
  let minimum = Infinity;
  let maximum = -Infinity;
  let geneCount = 0;
  for (const genes of matrix) {
    for (let index = 0; index < genes.length; index++) {
      const gene = genes[index];
      rawSum += gene;
      fitness += gene * config.objectiveWeights[index];
      minimum = Math.min(minimum, gene);
      maximum = Math.max(maximum, gene);
      geneCount += 1;
    }
  }
  consumeEvaluations(budget, geneCount, metrics, "fitnessGeneVisits");
  metrics.candidateEvaluations += 1;
  if (!Number.isFinite(fitness) || !Number.isFinite(rawSum)) throw new Error(`${config.kind}のcandidate scoreがfiniteではありません`);
  const mean = rawSum / geneCount;
  const range = maximum - minimum;
  const descriptor = Object.freeze([
    normalizedDescriptor(mean, config.genome.min, config.genome.max),
    normalizedDescriptor(range, 0, config.genome.range)
  ]);
  return Object.freeze({
    fitness,
    rawSum,
    mean,
    range,
    descriptor,
    cell: descriptorCell(descriptor, config.descriptor.bins),
    constraintViolation: config.constraintLimit === undefined ? 0 : Math.max(0, rawSum - config.constraintLimit),
    geneCount
  });
}

function descriptorDistance(left, right, budget, metrics) {
  const dx = left[0] - right[0];
  const dy = left[1] - right[1];
  consumeEvaluations(budget, 2, metrics, "descriptorDistanceEvaluations");
  return Math.sqrt(dx * dx + dy * dy);
}

function selectBoundedNearestDistances(descriptor, entries, k, budget, metrics) {
  const nearest = [];
  for (const entry of entries) {
    const distance = descriptorDistance(descriptor, entry.descriptor, budget, metrics);
    let insertionIndex = 0;
    while (insertionIndex < nearest.length) {
      consumeEvaluations(budget, 1, metrics, "noveltyNeighborComparisons");
      if (distance < nearest[insertionIndex]) break;
      insertionIndex += 1;
    }
    if (insertionIndex < k) {
      nearest.splice(insertionIndex, 0, distance);
      if (nearest.length > k) nearest.pop();
    }
  }
  return nearest;
}

export function selectBoundedNearestDescriptorDistances(descriptor, entries, k, budget, metrics) {
  if (!Array.isArray(descriptor) || descriptor.length !== 2) throw new Error("descriptorは2次元配列が必要です");
  if (!Array.isArray(entries)) throw new Error("archive entriesは配列が必要です");
  if (!Number.isInteger(k) || k < 1) throw new Error("kは1以上の整数が必要です");
  return selectBoundedNearestDistances(descriptor, entries, k, budget, metrics);
}

function copyMatrix(matrix) {
  return matrix.map(genes => [...genes]);
}

function perturb(value, random, stepSize, minimum, maximum) {
  return clampGene(value + (random() * 2 - 1) * stepSize, minimum, maximum);
}

function mutateMatrix(matrix, random, operationCount, stepSize, genome, metrics) {
  const next = copyMatrix(matrix);
  for (let operation = 0; operation < operationCount; operation++) {
    const itemIndex = Math.floor(random() * next.length);
    const geneIndex = Math.floor(random() * next[itemIndex].length);
    next[itemIndex][geneIndex] = perturb(next[itemIndex][geneIndex], random, stepSize, genome.min, genome.max);
    metrics.mutationEvents += 1;
  }
  return next;
}

function flattenMatrix(matrix) {
  const result = [];
  for (const genes of matrix) for (const gene of genes) result.push(gene);
  return result;
}

function unflattenMatrix(flat, itemCount, genomeLength) {
  return Array.from({ length: itemCount }, (_, itemIndex) => flat.slice(itemIndex * genomeLength, (itemIndex + 1) * genomeLength));
}

function preflightBudget(budget, projected, path) {
  for (const [key, amount] of Object.entries(projected)) budget.assertWithin(key, amount);
  if (projected.evaluations === undefined) throw new Error(`${path}.evaluationsのpreflightがありません`);
}

function createResourcePlan(kind, sourceInfo, config, operation) {
  const geneCount = safeMultiply(`${kind}.geneCount`, sourceInfo.itemCount, config.genome.length);
  const candidateAttempts = operation.candidateAttempts;
  const archiveEntryCount = operation.archiveEntryCount;
  const archiveMatrixBytes = safeMultiply(`${kind}.memory.archiveMatrixBytes`, archiveEntryCount, geneCount, Float64Array.BYTES_PER_ELEMENT);
  const inputBytes = safeAdd(
    `${kind}.memory.inputBytes`,
    safeMultiply(`${kind}.memory.inputItems`, sourceInfo.itemCount, ITEM_OVERHEAD_BYTES),
    safeMultiply(`${kind}.memory.inputGenes`, geneCount, Float64Array.BYTES_PER_ELEMENT)
  );
  const candidateMatrixBytes = safeMultiply(`${kind}.memory.candidateMatrixBytes`, geneCount, Float64Array.BYTES_PER_ELEMENT);
  const archiveEntryBytes = safeMultiply(`${kind}.memory.archiveEntryBytes`, archiveEntryCount, ARCHIVE_ENTRY_OVERHEAD_BYTES);
  const archiveCellBytes = safeMultiply(`${kind}.memory.archiveCellBytes`, config.descriptor.cells, 96);
  const descriptorBytes = safeMultiply(`${kind}.memory.descriptorBytes`, candidateAttempts, 64);
  const trajectoryBytes = safeMultiply(`${kind}.memory.trajectoryBytes`, operation.trajectoryLength, operation.trajectoryBytesPerEntry);
  const populationBytes = safeMultiply(`${kind}.memory.populationBytes`, operation.populationSlots, geneCount, Float64Array.BYTES_PER_ELEMENT);
  const cmaStateBytes = safeMultiply(`${kind}.memory.cmaStateBytes`, operation.cmaStateSlots, geneCount, Float64Array.BYTES_PER_ELEMENT);
  const outputBytes = safeAdd(
    `${kind}.memory.outputBytes`,
    safeMultiply(`${kind}.memory.outputGenes`, geneCount, Float64Array.BYTES_PER_ELEMENT),
    safeMultiply(`${kind}.memory.outputItems`, sourceInfo.itemCount, ITEM_OVERHEAD_BYTES)
  );
  const metadataBytes = safeAdd(
    `${kind}.memory.metadataBytes`,
    METADATA_BASE_BYTES,
    safeMultiply(`${kind}.memory.metadataHistory`, operation.trajectoryLength, 64),
    safeMultiply(`${kind}.memory.metadataArchive`, config.descriptor.cells, 128)
  );
  const plan = memoryPlan(operation.maxMemoryBytes, `${kind}.memory`, {
    inputBytes,
    candidateMatrixBytes,
    descriptorBytes,
    archiveMatrixBytes,
    archiveEntryBytes,
    archiveCellBytes,
    trajectoryBytes,
    populationBytes,
    cmaStateBytes,
    outputBytes,
    metadataBytes
  });
  return Object.freeze({ ...plan, geneCount, candidateAttempts, archiveEntryCount, evaluationUpperBound: operation.evaluationUpperBound });
}

function createCmaMeResourcePlan(kind, sourceInfo, config, operation) {
  const geneCount = safeMultiply(`${kind}.geneCount`, sourceInfo.itemCount, config.genome.length);
  const archiveEntryCount = operation.archiveEntryCount;
  const cmaMemory = estimateDiagonalCmaMemory({
    dimension: geneCount,
    populationSize: operation.populationSize,
    historyLength: operation.historyLength,
    bytesPerGene: Float64Array.BYTES_PER_ELEMENT,
    retainPopulationSamples: false
  });
  const inputBytes = safeAdd(
    `${kind}.memory.inputBytes`,
    safeMultiply(`${kind}.memory.inputItems`, sourceInfo.itemCount, ITEM_OVERHEAD_BYTES),
    safeMultiply(`${kind}.memory.inputGenes`, geneCount, Float64Array.BYTES_PER_ELEMENT)
  );
  const populationGenomeBytes = safeMultiply(
    `${kind}.memory.populationGenomeBytes`,
    operation.populationSize,
    geneCount,
    Float64Array.BYTES_PER_ELEMENT
  );
  const temporaryMatrixBytes = operation.temporaryCandidateMatrices === 0
    ? 0
    : safeMultiply(`${kind}.memory.temporaryMatrixBytes`, geneCount, Float64Array.BYTES_PER_ELEMENT);
  const archiveMatrixBytes = safeMultiply(
    `${kind}.memory.archiveMatrixBytes`,
    archiveEntryCount,
    geneCount,
    Float64Array.BYTES_PER_ELEMENT
  );
  const archiveEntryBytes = safeMultiply(`${kind}.memory.archiveEntryBytes`, archiveEntryCount, ARCHIVE_ENTRY_OVERHEAD_BYTES);
  const archiveCellBytes = safeMultiply(`${kind}.memory.archiveCellBytes`, config.descriptor.cells, 96);
  const descriptorBytes = safeMultiply(`${kind}.memory.descriptorBytes`, operation.candidateAttempts, 64);
  const trajectoryBytes = safeMultiply(`${kind}.memory.trajectoryBytes`, operation.trajectoryLength, operation.trajectoryBytesPerEntry);
  const outputBytes = safeAdd(
    `${kind}.memory.outputBytes`,
    safeMultiply(`${kind}.memory.outputGenes`, geneCount, Float64Array.BYTES_PER_ELEMENT),
    safeMultiply(`${kind}.memory.outputItems`, sourceInfo.itemCount, ITEM_OVERHEAD_BYTES)
  );
  const metadataBytes = safeAdd(
    `${kind}.memory.metadataBytes`,
    METADATA_BASE_BYTES,
    safeMultiply(`${kind}.memory.metadataArchive`, config.descriptor.cells, 128)
  );
  const plan = memoryPlan(operation.maxMemoryBytes, `${kind}.memory`, {
    inputBytes,
    populationGenomeBytes,
    populationMatrixBytes: 0,
    temporaryMatrixBytes,
    archiveMatrixBytes,
    archiveEntryBytes,
    archiveCellBytes,
    descriptorBytes,
    trajectoryBytes,
    cmaStateBytes: cmaMemory.cmaStateBytes,
    cmaScratchBytes: cmaMemory.cmaScratchBytes,
    cmaHistoryBytes: cmaMemory.historyBytes,
    outputBytes,
    metadataBytes
  });
  return Object.freeze({
    ...plan,
    geneCount,
    candidateAttempts: operation.candidateAttempts,
    archiveEntryCount,
    evaluationUpperBound: operation.evaluationUpperBound,
    cmaMemory
  });
}

function baseConfig(kind, params, sourceInfo, maxMemoryBytes) {
  const genome = normalizeGenome(kind, params);
  const objectiveWeights = normalizeObjectiveWeights(kind, params, genome.length);
  const descriptor = normalizeDescriptorConfig(kind, params, genome);
  return { kind, genome, objectiveWeights, descriptor, sourceInfo, maxMemoryBytes };
}

function makeEntry(id, matrix, evaluation, extra = {}) {
  return {
    id: String(id),
    matrix,
    fitness: evaluation.fitness,
    rawSum: evaluation.rawSum,
    descriptor: evaluation.descriptor,
    cell: evaluation.cell,
    constraintViolation: evaluation.constraintViolation,
    ...extra
  };
}

function compareFitness(left, right) {
  if (left.fitness !== right.fitness) return left.fitness > right.fitness ? 1 : -1;
  return left.id < right.id ? 1 : left.id > right.id ? -1 : 0;
}

export function compareFitnessDescending(left, right) {
  return -compareFitness(left, right);
}

function compareConstrained(left, right) {
  const leftFeasible = left.constraintViolation === 0;
  const rightFeasible = right.constraintViolation === 0;
  if (leftFeasible !== rightFeasible) return leftFeasible ? 1 : -1;
  if (left.constraintViolation !== right.constraintViolation) return left.constraintViolation < right.constraintViolation ? 1 : -1;
  return compareFitness(left, right);
}

export function createGridArchive(cells, capacity = cells) {
  if (!Number.isSafeInteger(cells) || cells < 1) throw new Error("archive cellsは1以上の整数が必要です");
  if (!Number.isSafeInteger(capacity) || capacity < 1 || capacity > cells) {
    throw new Error("archive capacityは1以上かつdescriptor cells以下の整数が必要です");
  }
  return {
    cells: Array.from({ length: cells }, () => null),
    capacity,
    occupancy: 0,
    insertAttempts: 0,
    accepted: 0,
    newCells: 0,
    replacements: 0
  };
}

export function insertGridArchive(archive, candidate, budget, comparator = compareFitness) {
  if (!archive || !Array.isArray(archive.cells) || !Number.isSafeInteger(archive.capacity)) {
    throw new Error("grid archiveが不正です");
  }
  if (!candidate || !Number.isInteger(candidate.cell) || candidate.cell < 0 || candidate.cell >= archive.cells.length) {
    throw new Error("archive candidateのcellが不正です");
  }
  if (typeof comparator !== "function") throw new Error("archive comparatorが必要です");
  budget.consume("archive");
  archive.insertAttempts += 1;
  const previous = archive.cells[candidate.cell];
  const isNewCell = previous === null;
  if (isNewCell && archive.occupancy >= archive.capacity) {
    return Object.freeze({
      accepted: false,
      archiveChanged: false,
      emitterSuccess: false,
      isNewCell: true,
      replaced: false,
      previousFitness: null,
      newFitness: candidate.fitness,
      improvement: 0,
      improvementType: "capacity-rejected"
    });
  }
  if (previous && comparator(candidate, previous) <= 0) {
    return Object.freeze({
      accepted: false,
      archiveChanged: false,
      emitterSuccess: false,
      isNewCell: false,
      replaced: false,
      previousFitness: previous.fitness,
      newFitness: candidate.fitness,
      improvement: 0,
      improvementType: "rejected"
    });
  }
  archive.cells[candidate.cell] = {
    ...candidate,
    matrix: copyMatrix(candidate.matrix)
  };
  archive.accepted += 1;
  if (previous) {
    archive.replacements += 1;
  } else {
    archive.newCells += 1;
    archive.occupancy += 1;
  }
  return Object.freeze({
    accepted: true,
    archiveChanged: true,
    emitterSuccess: isNewCell || candidate.fitness > (previous?.fitness ?? -Infinity),
    isNewCell,
    replaced: Boolean(previous),
    previousFitness: previous?.fitness ?? null,
    newFitness: candidate.fitness,
    improvement: previous ? candidate.fitness - previous.fitness : candidate.fitness,
    improvementType: previous ? "replacement" : "new-cell"
  });
}

function archiveResultFor(candidate) {
  const result = candidate?.archiveResult;
  if (result && typeof result === "object") {
    return {
      accepted: result.accepted === true,
      archiveChanged: result.archiveChanged ?? result.accepted === true,
      emitterSuccess: result.emitterSuccess ?? result.accepted === true,
      isNewCell: result.isNewCell === true,
      replaced: result.replaced === true,
      improvement: Number(result.improvement ?? 0)
    };
  }
  return {
    accepted: candidate?.accepted === true,
    archiveChanged: candidate?.accepted === true,
    emitterSuccess: candidate?.accepted === true,
    isNewCell: candidate?.isNewCell === true,
    replaced: candidate?.replaced === true,
    improvement: Number(candidate?.improvement ?? 0)
  };
}

function compareCmaArchiveImprovement(left, right) {
  const leftResult = archiveResultFor(left);
  const rightResult = archiveResultFor(right);
  if (leftResult.emitterSuccess !== rightResult.emitterSuccess) return leftResult.emitterSuccess ? 1 : -1;
  if (leftResult.isNewCell !== rightResult.isNewCell) return leftResult.isNewCell ? 1 : -1;
  if (leftResult.improvement !== rightResult.improvement) {
    return leftResult.improvement > rightResult.improvement ? 1 : -1;
  }
  return compareFitness(left, right);
}

export function rankCmaMeCandidates(candidates, mu) {
  if (!Array.isArray(candidates)) throw new Error("CMA-ME candidatesは配列が必要です");
  if (!Number.isInteger(mu) || mu < 1) throw new Error("CMA-ME muは1以上の整数が必要です");
  return candidates
    .filter(candidate => archiveResultFor(candidate).emitterSuccess)
    .slice()
    .sort((left, right) => -compareCmaArchiveImprovement(left, right))
    .slice(0, mu);
}

function gridArchiveSummary(archive) {
  return archive.cells.map((entry, cell) => entry ? {
    cell,
    id: entry.id,
    fitness: entry.fitness,
    rawSum: entry.rawSum,
    descriptor: [...entry.descriptor],
    constraintViolation: entry.constraintViolation
  } : null);
}

function gridArchiveEntries(archive) {
  return archive.cells.filter(Boolean);
}

function archiveMetadata(archive, config, extra = {}) {
  return {
    archiveKind: "behavior-grid",
    archiveCellCount: config.descriptor.cells,
    archiveCapacity: archive.capacity,
    archiveOccupancy: archive.occupancy,
    archiveLiveEntryCount: archive.occupancy,
    archiveInsertAttempts: archive.insertAttempts,
    archiveAcceptedEntries: archive.accepted,
    archiveChangeCount: archive.accepted,
    archiveReplacements: archive.replacements,
    archiveCells: gridArchiveSummary(archive),
    ...extra
  };
}

function noveltyArchiveSummary(archive, config) {
  const counts = Array.from({ length: config.descriptor.cells }, () => 0);
  for (const entry of archive.entries) counts[entry.cell] += 1;
  return counts.map((count, cell) => ({ cell, count }));
}

function featureOutput(kind, source, context, bestMatrix, plan, metadata) {
  const outputBounds = normalizeWorldgen45Bounds(context?.bounds ?? source.bounds, `${kind}.output.bounds`);
  const items = source.items
    .map((entry, index) => ({ ...entry.item, id: entry.id, values: [...bestMatrix[index]] }))
    .filter(item => featureGeometryContained(item, outputBounds));
  return createTypedValue("feature-set", {
    algorithm: kind,
    canonicalStrategy: "finite-single-window",
    requiredHalo: 0,
    memoryEstimateBytes: plan.total,
    memoryBreakdown: plan.breakdown,
    inputBounds: source.bounds,
    bounds: outputBounds,
    items,
    count: items.length,
    cropPolicy: "full-item-containment",
    ...metadata
  });
}

function evaluationMetadata(metrics, plan) {
  return {
    evaluationCount: metrics.evaluationCount,
    fitnessGeneVisits: metrics.fitnessGeneVisits || 0,
    candidateEvaluations: metrics.candidateEvaluations,
    descriptorDistanceEvaluations: metrics.descriptorDistanceEvaluations || 0,
    noveltyNeighborComparisons: metrics.noveltyNeighborComparisons || 0,
    mutationEvents: metrics.mutationEvents || 0,
    archiveMatrixBytes: plan.breakdown.archiveMatrixBytes,
    evaluationUpperBound: plan.evaluationUpperBound
  };
}

function runNoveltySearch({ inputs, params, budget, context, random, maxMemoryBytes }) {
  const kind = "novelty-search";
  assertAllowedParams(params, [
    "iterations", "neighbors", "populationSize", "noveltyK", "noveltyThreshold", "stepSize", "genomeLength",
    "geneMin", "geneMax", "maxFeatures", "archiveCapacity", "descriptorBins", "archiveBins", "objectiveWeights"
  ], `${kind}.params`);
  const iterations = integerValue(params.iterations, 32, 0, 1_024, `${kind}.params.iterations`);
  const neighbors = integerValue(params.populationSize ?? params.neighbors, 4, 1, 16, `${kind}.params.neighbors`);
  const genome = normalizeGenome(kind, params);
  const sourceInfo = inspectFeatureInput(inputs?.candidates, `${kind}.inputs.candidates`, context?.bounds, genome, genome.maxFeatures);
  const config = baseConfig(kind, params, sourceInfo, maxMemoryBytes);
  config.stepSize = normalizeStepSize(kind, params, genome);
  config.archiveCapacity = integerValue(params.archiveCapacity, 64, 1, MAX_ARCHIVE_ENTRIES, `${kind}.params.archiveCapacity`);
  config.noveltyK = Math.min(
    integerValue(params.noveltyK, 5, 1, MAX_ARCHIVE_ENTRIES, `${kind}.params.noveltyK`),
    config.archiveCapacity
  );
  config.noveltyThreshold = finiteValue(params.noveltyThreshold, 0, 0, 1_000_000, `${kind}.params.noveltyThreshold`);
  const candidateAttempts = safeAdd(`${kind}.candidateAttempts`, 1, safeMultiply(`${kind}.candidateAttempts.iterations`, iterations, neighbors));
  const maximumArchiveScanEntries = safeMultiply(`${kind}.archiveScanEntries`, candidateAttempts, config.archiveCapacity);
  const maximumDistanceEvaluations = safeMultiply(`${kind}.distanceEvaluations`, maximumArchiveScanEntries, 2);
  const maximumNeighborComparisons = safeMultiply(`${kind}.neighborComparisons`, maximumArchiveScanEntries, config.noveltyK);
  const evaluationUpperBound = safeAdd(
    `${kind}.evaluationUpperBound`,
    safeMultiply(`${kind}.candidateFitnessWork`, candidateAttempts, sourceInfo.itemCount, genome.length),
    maximumDistanceEvaluations,
    maximumNeighborComparisons
  );
  const plan = createResourcePlan(kind, sourceInfo, config, {
    maxMemoryBytes,
    candidateAttempts,
    archiveEntryCount: config.archiveCapacity,
    trajectoryLength: safeAdd(`${kind}.trajectoryLength`, 1, iterations),
    trajectoryBytesPerEntry: 16,
    populationSlots: 1,
    cmaStateSlots: 0,
    evaluationUpperBound
  });
  preflightBudget(budget, {
    iterations,
    candidates: candidateAttempts,
    archive: candidateAttempts,
    evaluations: evaluationUpperBound
  }, kind);
  const source = materializeFeatureInput(sourceInfo, genome, random);
  const matrix = source.items.map(entry => [...entry.genes]);
  const metrics = {
    evaluationCount: 0,
    fitnessGeneVisits: 0,
    candidateEvaluations: 0,
    descriptorDistanceEvaluations: 0,
    noveltyNeighborComparisons: 0,
    mutationEvents: 0
  };
  const archive = { entries: [], insertAttempts: 0, accepted: 0 };
  budget.consume("candidates");
  const baselineEvaluation = evaluateCandidate(matrix, config, budget, metrics);
  archive.entries.push(makeEntry("baseline", copyMatrix(matrix), baselineEvaluation, { novelty: 0 }));
  budget.consume("archive");
  archive.insertAttempts += 1;
  archive.accepted += 1;
  let current = copyMatrix(matrix);
  let best = makeEntry("baseline", current, baselineEvaluation, { novelty: 0 });
  const noveltyTrajectory = [0];
  const candidateNoveltyTrajectory = [];
  const descriptorHistory = [{ id: "baseline", descriptor: [...baselineEvaluation.descriptor], cell: baselineEvaluation.cell, novelty: 0 }];
  for (let iteration = 0; iteration < iterations; iteration++) {
    budget.consume("iterations");
    let iterationBest = null;
    for (let neighbor = 0; neighbor < neighbors; neighbor++) {
      budget.consume("candidates");
      const candidateMatrix = mutateMatrix(current, random, 1, config.stepSize, genome, metrics);
      const evaluation = evaluateCandidate(candidateMatrix, config, budget, metrics);
      const nearest = selectBoundedNearestDistances(evaluation.descriptor, archive.entries, config.noveltyK, budget, metrics);
      const novelty = nearest.length ? nearest.reduce((sum, value) => sum + value, 0) / nearest.length : 0;
      const candidate = makeEntry(`iteration-${iteration + 1}-neighbor-${neighbor + 1}`, candidateMatrix, evaluation, { novelty });
      candidateNoveltyTrajectory.push(novelty);
      descriptorHistory.push({ id: candidate.id, descriptor: [...evaluation.descriptor], cell: evaluation.cell, novelty });
      if (!iterationBest || novelty > iterationBest.novelty || (novelty === iterationBest.novelty && compareFitness(candidate, iterationBest) > 0)) {
        iterationBest = candidate;
      }
      budget.consume("archive");
      archive.insertAttempts += 1;
      if (novelty >= config.noveltyThreshold && archive.entries.length < config.archiveCapacity) {
        archive.entries.push({ ...candidate, matrix: copyMatrix(candidate.matrix) });
        archive.accepted += 1;
      }
    }
    if (iterationBest) {
      current = copyMatrix(iterationBest.matrix);
      if (iterationBest.novelty > best.novelty || (iterationBest.novelty === best.novelty && compareFitness(iterationBest, best) > 0)) best = iterationBest;
      noveltyTrajectory.push(best.novelty);
    }
  }
  const archiveCells = noveltyArchiveSummary(archive, config);
  return {
    candidates: featureOutput(kind, source, context, best.matrix, plan, {
      archiveKind: "novelty-threshold-list",
      archiveCellCount: config.descriptor.cells,
      archiveCapacity: config.archiveCapacity,
      archiveSize: archive.entries.length,
      archiveLiveEntryCount: archive.entries.length,
      archiveInsertAttempts: archive.insertAttempts,
      archiveAcceptedEntries: archive.accepted,
      archiveReplacements: 0,
      archiveOccupancy: archiveCells.filter(cell => cell.count > 0).length,
      archiveCells,
      noveltyArchive: archive.entries.map(entry => ({ id: entry.id, cell: entry.cell, descriptor: [...entry.descriptor], novelty: entry.novelty })),
      behaviorDescriptor: {
        dimensions: config.descriptor.dimensions,
        normalization: "min-max",
        values: descriptorHistory
      },
      searchRule: "descriptor-distance-archive-novelty-selection",
      objectiveDirection: "maximize",
      objectiveWeights: config.objectiveWeights,
      initialFitness: baselineEvaluation.fitness,
      bestFitness: best.fitness,
      initialNovelty: 0,
      bestNovelty: best.novelty,
      noveltyK: config.noveltyK,
      noveltyThreshold: config.noveltyThreshold,
      noveltyTrajectory,
      candidateNoveltyTrajectory,
      initializedGenes: source.initializedGenes,
      genomeLength: genome.length,
      geneMin: genome.min,
      geneMax: genome.max,
      ...evaluationMetadata(metrics, plan)
    })
  };
}

function runMapElitesCore({ inputs, params, budget, context, random, maxMemoryBytes }, kind, constrained) {
  const allowed = [
    "iterations", "batchSize", "populationSize", "mutationCount", "stepSize", "genomeLength", "geneMin", "geneMax",
    "maxFeatures", "archiveCapacity", "descriptorBins", "archiveBins", "objectiveWeights"
  ];
  if (constrained) allowed.push("maxGeneSum", "constraintLimit");
  assertAllowedParams(params, allowed, `${kind}.params`);
  const iterations = integerValue(params.iterations, 48, 0, 1_024, `${kind}.params.iterations`);
  const batchSize = integerValue(params.populationSize ?? params.batchSize, 4, 1, 16, `${kind}.params.batchSize`);
  const mutationCount = integerValue(params.mutationCount, 1, 1, MAX_GENOME_LENGTH, `${kind}.params.mutationCount`);
  const genome = normalizeGenome(kind, params);
  const sourceInfo = inspectFeatureInput(inputs?.candidates, `${kind}.inputs.candidates`, context?.bounds, genome, genome.maxFeatures);
  const config = baseConfig(kind, params, sourceInfo, maxMemoryBytes);
  config.stepSize = normalizeStepSize(kind, params, genome);
  config.archiveCapacity = integerValue(params.archiveCapacity, config.descriptor.cells, 1, MAX_ARCHIVE_ENTRIES, `${kind}.params.archiveCapacity`);
  config.archiveCapacity = Math.min(config.archiveCapacity, config.descriptor.cells);
  if (constrained) config.constraintLimit = finiteValue(params.constraintLimit ?? params.maxGeneSum, 12, -1_000_000_000, 1_000_000_000, `${kind}.params.maxGeneSum`);
  const candidateAttempts = safeAdd(`${kind}.candidateAttempts`, 1, safeMultiply(`${kind}.candidateAttempts.iterations`, iterations, batchSize));
  const evaluationUpperBound = safeMultiply(`${kind}.evaluationUpperBound`, candidateAttempts, sourceInfo.itemCount, genome.length);
  const plan = createResourcePlan(kind, sourceInfo, config, {
    maxMemoryBytes,
    candidateAttempts,
    archiveEntryCount: config.archiveCapacity,
    trajectoryLength: safeAdd(`${kind}.trajectoryLength`, 1, iterations),
    trajectoryBytesPerEntry: 16,
    populationSlots: batchSize,
    cmaStateSlots: 0,
    evaluationUpperBound
  });
  preflightBudget(budget, {
    iterations,
    candidates: candidateAttempts,
    archive: candidateAttempts,
    evaluations: evaluationUpperBound
  }, kind);
  const source = materializeFeatureInput(sourceInfo, genome, random);
  const baselineMatrix = source.items.map(entry => [...entry.genes]);
  const metrics = { evaluationCount: 0, fitnessGeneVisits: 0, candidateEvaluations: 0, mutationEvents: 0 };
  const archive = createGridArchive(config.descriptor.cells, config.archiveCapacity);
  budget.consume("candidates");
  const baselineEvaluation = evaluateCandidate(baselineMatrix, config, budget, metrics);
  const baseline = makeEntry("baseline", baselineMatrix, baselineEvaluation);
  const comparator = constrained ? compareConstrained : compareFitness;
  const baselineArchiveResult = insertGridArchive(archive, baseline, budget, comparator);
  const candidateHistory = [{
    id: "baseline",
    cell: baseline.cell,
    fitness: baseline.fitness,
    constraintViolation: baseline.constraintViolation,
    accepted: baselineArchiveResult.accepted,
    archiveChanged: baselineArchiveResult.archiveChanged,
    emitterSuccess: baselineArchiveResult.emitterSuccess,
    isNewCell: baselineArchiveResult.isNewCell,
    replaced: baselineArchiveResult.replaced,
    improvement: baselineArchiveResult.improvement,
    improvementType: baselineArchiveResult.improvementType
  }];
  const constraintViolationTrajectory = [baseline.constraintViolation];
  let mutationEvents = 0;
  for (let iteration = 0; iteration < iterations; iteration++) {
    budget.consume("iterations");
    const parents = gridArchiveEntries(archive);
    for (let candidateIndex = 0; candidateIndex < batchSize; candidateIndex++) {
      budget.consume("candidates");
      const parent = parents[Math.floor(random() * parents.length)] || baseline;
      const candidateMatrix = mutateMatrix(parent.matrix, random, mutationCount, config.stepSize, genome, metrics);
      const evaluation = evaluateCandidate(candidateMatrix, config, budget, metrics);
      const candidate = makeEntry(`iteration-${iteration + 1}-candidate-${candidateIndex + 1}`, candidateMatrix, evaluation);
      const archiveResult = insertGridArchive(archive, candidate, budget, comparator);
      candidateHistory.push({
        id: candidate.id,
        cell: candidate.cell,
        fitness: candidate.fitness,
        constraintViolation: candidate.constraintViolation,
        accepted: archiveResult.accepted,
        archiveChanged: archiveResult.archiveChanged,
        emitterSuccess: archiveResult.emitterSuccess,
        isNewCell: archiveResult.isNewCell,
        replaced: archiveResult.replaced,
        improvement: archiveResult.improvement,
        improvementType: archiveResult.improvementType
      });
      if (constrained) constraintViolationTrajectory.push(candidate.constraintViolation);
    }
  }
  const entries = gridArchiveEntries(archive);
  const best = entries.reduce((current, entry) => !current || (constrained ? compareConstrained(entry, current) : compareFitness(entry, current)) > 0 ? entry : current, null);
  const metadata = archiveMetadata(archive, config, {
    archiveCapacity: config.archiveCapacity,
    behaviorDescriptor: {
      dimensions: config.descriptor.dimensions,
      normalization: "min-max",
      values: entries.map(entry => ({ id: entry.id, descriptor: [...entry.descriptor], cell: entry.cell }))
    },
    searchRule: constrained ? "feasible-first-constrained-map-elites" : "fitness-elite-per-behavior-cell",
    objectiveDirection: "maximize",
    objectiveWeights: config.objectiveWeights,
    initialFitness: baselineEvaluation.fitness,
    bestFitness: best.fitness,
    candidateHistory,
    initializedGenes: source.initializedGenes,
    genomeLength: genome.length,
    geneMin: genome.min,
    geneMax: genome.max,
    mutationCount,
    ...evaluationMetadata(metrics, plan)
  });
  if (constrained) {
    metadata.constraintContract = {
      constraintId: "gene-sum-limit",
      kind: "hard",
      metric: "sum",
      limit: config.constraintLimit,
      feasibility: "feasible-first",
      repair: "none"
    };
    metadata.constraintLimit = config.constraintLimit;
    metadata.constraintChecks = metrics.candidateEvaluations;
    metadata.feasibleCandidateCount = candidateHistory.filter(entry => entry.constraintViolation === 0).length;
    metadata.infeasibleCandidateCount = candidateHistory.filter(entry => entry.constraintViolation > 0).length;
    metadata.feasibleArchiveCellCount = entries.filter(entry => entry.constraintViolation === 0).length;
    metadata.constraintViolationTrajectory = constraintViolationTrajectory;
    metadata.repairAttempts = 0;
  }
  return { candidates: featureOutput(kind, source, context, best.matrix, plan, metadata) };
}

function runMapElites(invocation) {
  return runMapElitesCore(invocation, "map-elites", false);
}

function runConstrainedMapElites(invocation) {
  return runMapElitesCore(invocation, "constrained-map-elites", true);
}

function runCmaMe({ inputs, params, budget, context, random, maxMemoryBytes }) {
  const kind = "cma-me";
  assertAllowedParams(params, [
    "generations", "iterations", "populationSize", "mu", "initialSigma", "stepSize", "learningRate", "targetSuccess",
    "genomeLength", "geneMin", "geneMax", "maxFeatures", "archiveCapacity", "descriptorBins", "archiveBins", "objectiveWeights"
  ], `${kind}.params`);
  const populationSize = integerValue(params.populationSize, 8, 2, 32, `${kind}.params.populationSize`);
  const generations = integerValue(params.iterations ?? params.generations, 12, 0, 256, `${kind}.params.generations`);
  const genome = normalizeGenome(kind, params);
  const sourceInfo = inspectFeatureInput(inputs?.candidates, `${kind}.inputs.candidates`, context?.bounds, genome, genome.maxFeatures);
  const config = baseConfig(kind, params, sourceInfo, maxMemoryBytes);
  config.archiveCapacity = integerValue(params.archiveCapacity, config.descriptor.cells, 1, MAX_ARCHIVE_ENTRIES, `${kind}.params.archiveCapacity`);
  config.archiveCapacity = Math.min(config.archiveCapacity, config.descriptor.cells);
  config.initialSigma = finiteValue(params.stepSize ?? params.initialSigma, Math.min(2, genome.range / 4), Number.MIN_VALUE, genome.range, `${kind}.params.initialSigma`);
  config.learningRate = finiteValue(params.learningRate, 0.25, 0.01, 1, `${kind}.params.learningRate`);
  config.targetSuccess = rateValue(params.targetSuccess, 0.2, `${kind}.params.targetSuccess`);
  const mu = integerValue(params.mu, Math.max(1, Math.floor(populationSize / 2)), 1, populationSize, `${kind}.params.mu`);
  const geneCount = safeMultiply(`${kind}.geneCount`, sourceInfo.itemCount, genome.length);
  const candidateAttempts = safeAdd(`${kind}.candidateAttempts`, 1, safeMultiply(`${kind}.candidateAttempts.generations`, generations, populationSize));
  const fitnessWork = safeMultiply(`${kind}.fitnessWork`, candidateAttempts, geneCount);
  const cmaWorkEstimate = estimateDiagonalCmaWork({ generations, populationSize, mu, dimension: geneCount });
  const evaluationUpperBound = safeAdd(`${kind}.evaluationUpperBound`, fitnessWork, cmaWorkEstimate.cmaWorkUnits);
  const historyLength = safeAdd(`${kind}.historyLength`, 1, generations);
  const plan = createCmaMeResourcePlan(kind, sourceInfo, config, {
    maxMemoryBytes,
    candidateAttempts,
    archiveEntryCount: config.archiveCapacity,
    trajectoryLength: historyLength,
    trajectoryBytesPerEntry: safeMultiply(`${kind}.trajectoryBytes`, geneCount, 16),
    populationSize,
    historyLength,
    temporaryCandidateMatrices: 1,
    evaluationUpperBound
  });
  preflightBudget(budget, {
    generations,
    candidates: candidateAttempts,
    archive: candidateAttempts,
    evaluations: evaluationUpperBound
  }, kind);
  const source = materializeFeatureInput(sourceInfo, genome, random);
  const baselineMatrix = source.items.map(entry => [...entry.genes]);
  const metrics = {
    evaluationCount: 0,
    fitnessGeneVisits: 0,
    candidateEvaluations: 0,
    cmaSamplingGeneVisits: 0,
    cmaMeanGeneVisits: 0,
    cmaCovarianceGeneVisits: 0,
    cmaPathGeneVisits: 0
  };
  const archive = createGridArchive(config.descriptor.cells, config.archiveCapacity);
  budget.consume("candidates");
  const baselineEvaluation = evaluateCandidate(baselineMatrix, config, budget, metrics);
  const baseline = makeEntry("baseline", baselineMatrix, baselineEvaluation);
  const baselineArchiveResult = insertGridArchive(archive, baseline, budget, compareFitness);
  const state = createDiagonalCmaState({
    mean: flattenMatrix(baselineMatrix),
    sigma: config.initialSigma,
    populationSize,
    mu
  });
  const sigmaHistory = [state.sigma];
  const meanHistory = [state.mean.slice()];
  const covarianceHistory = [Array.from(state.diagC)];
  const hSigmaHistory = [];
  const hSigmaCorrectionMagnitudeHistory = [];
  let hSigmaCorrectionMagnitude = 0;
  const generationHistory = [];
  const cmaWork = {
    samplingGeneVisits: 0,
    distributionMomentGeneVisits: 0,
    meanRecombinationGeneVisits: 0,
    recombinationGeneVisits: 0,
    pathUpdateGeneVisits: 0,
    covarianceGeneVisits: 0,
    cmaWorkUnits: 0
  };
  const meterCmaWork = (field, amount) => {
    budget.consume("evaluations", amount);
    metrics.evaluationCount += amount;
    cmaWork[field] = safeAdd(`${kind}.${field}`, cmaWork[field], amount);
    cmaWork.cmaWorkUnits = safeAdd(`${kind}.cmaWorkUnits`, cmaWork.cmaWorkUnits, amount);
    if (field === "distributionMomentGeneVisits" || field === "meanRecombinationGeneVisits") {
      cmaWork.recombinationGeneVisits = safeAdd(`${kind}.recombinationGeneVisits`, cmaWork.recombinationGeneVisits, amount);
    }
  };
  let archiveImprovementCount = 0;
  let newCellImprovementCount = 0;
  let replacementImprovementCount = 0;
  let archiveImprovementSum = 0;
  let archiveImprovementMax = 0;
  let fallbackGenerationCount = 0;
  const selectedEmitterCandidateIds = [];
  for (let generation = 0; generation < generations; generation++) {
    budget.consume("generations");
    const population = [];
    const successful = [];
    let generationNewCellCount = 0;
    let generationReplacementCount = 0;
    let generationArchiveChangeCount = 0;
    let generationImprovementSum = 0;
    let generationImprovementMax = 0;
    for (let member = 0; member < populationSize; member++) {
      budget.consume("candidates");
      const sampled = sampleDiagonalCmaCandidate(state, random, {
        minimum: genome.min,
        maximum: genome.max,
        onWork: meterCmaWork
      });
      const flat = sampled.sample;
      const candidateMatrix = unflattenMatrix(flat, sourceInfo.itemCount, genome.length);
      const evaluation = evaluateCandidate(candidateMatrix, config, budget, metrics);
      const candidate = makeEntry(`generation-${generation + 1}-member-${member + 1}`, candidateMatrix, evaluation);
      const archiveResult = insertGridArchive(archive, candidate, budget, compareFitness);
      const populationEntry = {
        id: candidate.id,
        flat,
        fitness: candidate.fitness,
        rawSum: candidate.rawSum,
        descriptor: candidate.descriptor,
        cell: candidate.cell,
        constraintViolation: candidate.constraintViolation,
        accepted: archiveResult.accepted,
        archiveResult
      };
      if (archiveResult.archiveChanged) generationArchiveChangeCount += 1;
      if (archiveResult.emitterSuccess) {
        successful.push(populationEntry);
        archiveImprovementCount += 1;
        archiveImprovementSum += archiveResult.improvement;
        archiveImprovementMax = Math.max(archiveImprovementMax, archiveResult.improvement);
        generationImprovementSum += archiveResult.improvement;
        generationImprovementMax = Math.max(generationImprovementMax, archiveResult.improvement);
        if (archiveResult.isNewCell) {
          newCellImprovementCount += 1;
          generationNewCellCount += 1;
        } else if (archiveResult.replaced) {
          replacementImprovementCount += 1;
          generationReplacementCount += 1;
        }
      }
      population.push(populationEntry);
      candidate.matrix = null;
    }
    const usingFallback = successful.length === 0;
    if (usingFallback) fallbackGenerationCount += 1;
    let ranked = usingFallback
      ? population.slice().sort(compareFitnessDescending).slice(0, mu)
      : rankCmaMeCandidates(successful, mu);
    if (ranked.length < mu) {
      const selectedIds = new Set(ranked.map(candidate => candidate.id));
      ranked = ranked.concat(
        population
          .filter(candidate => !selectedIds.has(candidate.id))
          .sort(compareFitnessDescending)
      ).slice(0, mu);
    }
    const transition = updateDiagonalCmaState(state, ranked, {
      minimum: genome.min,
      maximum: genome.max,
      sigmaMinimum: genome.range / 1_000_000,
      sigmaMaximum: genome.range,
      onWork: meterCmaWork
    });
    hSigmaHistory.push(transition.hSigma);
    hSigmaCorrectionMagnitude += transition.generationCorrectionMagnitude;
    hSigmaCorrectionMagnitudeHistory.push(transition.generationCorrectionMagnitude);
    const archiveSuccessRate = successful.length / populationSize;
    const meanImprovement = successful.length ? generationImprovementSum / successful.length : 0;
    const bestImprovement = successful.length ? generationImprovementMax : 0;
    const selectedCandidateIds = ranked.map(candidate => candidate.id);
    selectedEmitterCandidateIds.push(...selectedCandidateIds);
    generationHistory.push({
      generation: generation + 1,
      populationSize,
      successfulCount: successful.length,
      newCellCount: generationNewCellCount,
      replacementCount: generationReplacementCount,
      archiveChangedCount: generationArchiveChangeCount,
      archiveImprovementCount: successful.length,
      meanImprovement,
      bestImprovement,
      fallback: usingFallback,
      selectedCandidateIds,
      successRate: archiveSuccessRate,
      archiveSuccessRate,
      sigma: state.sigma,
      hSigma: transition.hSigma,
      meanShift: Math.sqrt(transition.nextMean.reduce((sum, value, index) => sum + ((value - transition.oldMean[index]) ** 2), 0))
    });
    sigmaHistory.push(state.sigma);
    meanHistory.push(state.mean.slice());
    covarianceHistory.push(Array.from(state.diagC));
  }
  const best = gridArchiveEntries(archive).reduce((current, entry) => !current || compareFitness(entry, current) > 0 ? entry : current, null);
  return {
    candidates: featureOutput(kind, source, context, best.matrix, plan, {
      ...archiveMetadata(archive, config, {
        archiveCapacity: config.archiveCapacity,
        behaviorDescriptor: {
          dimensions: config.descriptor.dimensions,
          normalization: "min-max",
          values: gridArchiveEntries(archive).map(entry => ({ id: entry.id, descriptor: [...entry.descriptor], cell: entry.cell }))
        },
        searchRule: "diagonal-cma-sampling-with-map-elites-archive-improvement",
        variant: "cma-me-diagonal",
        legacyVariant: "cma-me",
        cmaUpdateCore: "shared-diagonal-cma",
        objectiveDirection: "maximize",
        objectiveWeights: config.objectiveWeights,
        initialFitness: baselineEvaluation.fitness,
        bestFitness: best.fitness,
        populationSize,
        mu,
        generations,
        initialSigma: config.initialSigma,
        finalSigma: state.sigma,
        sigma: state.sigma,
        mean: state.mean.slice(),
        sigmaHistory,
        meanHistory,
        covarianceHistory,
        diagonalCovariance: Array.from(state.diagC),
        covarianceModel: "diagonal",
        diagC: Array.from(state.diagC),
        pSigma: Array.from(state.pSigma),
        pC: Array.from(state.pC),
        hSigmaHistory,
        hSigmaTrueCount: hSigmaHistory.filter(Boolean).length,
        hSigmaFalseCount: hSigmaHistory.filter(value => !value).length,
        hSigmaCorrection: "(1 - hSigma) * cC * (2 - cC) * oldC",
        hSigmaCorrectionMagnitude,
        hSigmaCorrectionMagnitudeHistory,
        rankOne: true,
        rankMu: true,
        csa: true,
        covarianceUpdate: "rank-one-plus-rank-mu-diagonal",
        sigmaAdaptation: "cumulative-step-size-adaptation",
        cSigma: state.cSigma,
        dSigma: state.dSigma,
        cC: state.cC,
        c1: state.c1,
        cMu: state.cMu,
        targetSuccess: config.targetSuccess,
        targetSuccessDrivesSigma: false,
        learningRate: config.learningRate,
        learningRateDrivesCovariance: false,
        generationHistory,
        archiveImprovements: archiveImprovementCount,
        archiveImprovementCount,
        archiveChangeCount: archive.accepted,
        newCellImprovementCount,
        replacementImprovementCount,
        archiveImprovementSum,
        archiveImprovementMax,
        fallbackGenerationCount,
        selectedEmitterCandidateIds,
        baselineArchiveAccepted: baselineArchiveResult.accepted,
        baselineArchiveChanged: baselineArchiveResult.archiveChanged,
        baselineEmitterSuccess: baselineArchiveResult.emitterSuccess,
        cmaWorkUnits: cmaWork.cmaWorkUnits,
        cmaSamplingGeneVisits: cmaWork.samplingGeneVisits,
        cmaDistributionMomentGeneVisits: cmaWork.distributionMomentGeneVisits,
        cmaMeanRecombinationGeneVisits: cmaWork.meanRecombinationGeneVisits,
        cmaMeanGeneVisits: cmaWork.meanRecombinationGeneVisits,
        cmaRecombinationGeneVisits: cmaWork.recombinationGeneVisits,
        cmaPathGeneVisits: cmaWork.pathUpdateGeneVisits,
        cmaCovarianceGeneVisits: cmaWork.covarianceGeneVisits,
        initializedGenes: source.initializedGenes,
        genomeLength: genome.length,
        geneMin: genome.min,
        geneMax: genome.max,
        populationFlatGenomesStored: populationSize,
        populationMatricesStored: 0,
        temporaryCandidateMatrices: 1,
        archiveMatricesStored: archive.occupancy,
        populationGenomeBytes: plan.breakdown.populationGenomeBytes,
        temporaryMatrixBytes: plan.breakdown.temporaryMatrixBytes,
        archiveMatrixBytes: plan.breakdown.archiveMatrixBytes,
        memoryAggregation: "peak-live-set",
        ...evaluationMetadata(metrics, plan),
      })
    })
  };
}

function featureSearchContract({ objectiveId, candidateBudget, evaluationBudget, constraintContract }) {
  return {
    optimizationDomain: {
      candidateType: "feature-set",
      dimensions: [{ id: "gene", min: -10, max: 10, bins: 256 }],
      mutation: { maxOperations: 4_096 },
      recombination: { maxOperations: 2_048 },
      candidateBudget
    },
    objectiveProfile: {
      objectives: [{ id: objectiveId, direction: "maximize", weight: 1 }],
      aggregation: "weighted-sum",
      tieBreak: "canonical",
      evaluationBudget
    },
    constraintContract,
    behaviorDescriptor: {
      dimensions: [
        { id: "mean-gene", min: -10, max: 10, bins: MAX_DESCRIPTOR_BINS },
        { id: "gene-range", min: 0, max: 20, bins: MAX_DESCRIPTOR_BINS }
      ],
      normalization: "min-max",
      archive: { kind: "grid", maxCells: MAX_DESCRIPTOR_BINS * MAX_DESCRIPTOR_BINS, semantics: "maximum" },
      tieBreak: "canonical"
    }
  };
}

const EMPTY_CONSTRAINT_CONTRACT = Object.freeze({ constraints: [], feasibility: "all-hard", maxRepairAttempts: 0 });
const SUM_CONSTRAINT_CONTRACT = Object.freeze({
  constraints: [Object.freeze({ id: "gene-sum-limit", kind: "hard", metric: "sum", repair: "none" })],
  feasibility: "all-hard",
  maxRepairAttempts: 0
});

const COMMON_FEATURE_PARAMS = Object.freeze({
  genomeLength: 4,
  geneMin: -10,
  geneMax: 10,
  maxFeatures: MAX_FEATURE_ITEMS,
  descriptorBins: MAX_DESCRIPTOR_BINS,
  archiveCapacity: 64
});

const DEFINITIONS = Object.freeze({
  "novelty-search": {
    inputs: { candidates: { type: "feature-set", maxItems: MAX_FEATURE_ITEMS } },
    outputs: { candidates: { type: "feature-set", maxItems: MAX_FEATURE_ITEMS } },
    raw: true, playable: false, costClass: "heavy",
    budget: { iterations: 1_024, evaluations: 100_000, candidates: 100_000, archive: 100_000 },
    requiredHalo: 0, canonicalStrategy: "finite-single-window", memoryPolicy: "bounded",
    searchContract: featureSearchContract({ objectiveId: "novelty-score", candidateBudget: 100_000, evaluationBudget: 100_000, constraintContract: EMPTY_CONSTRAINT_CONTRACT }),
    params: { ...COMMON_FEATURE_PARAMS, iterations: 32, neighbors: 4, noveltyK: 5, noveltyThreshold: 0, stepSize: 2 },
    maxMemoryBytes: MAX_MEMORY_BYTES, maxOutputCells: FEATURE_OUTPUT_CELLS
  },
  "map-elites": {
    inputs: { candidates: { type: "feature-set", maxItems: MAX_FEATURE_ITEMS } },
    outputs: { candidates: { type: "feature-set", maxItems: MAX_FEATURE_ITEMS } },
    raw: true, playable: false, costClass: "heavy",
    budget: { iterations: 1_024, evaluations: 100_000, candidates: 100_000, archive: 100_000 },
    requiredHalo: 0, canonicalStrategy: "finite-single-window", memoryPolicy: "bounded",
    searchContract: featureSearchContract({ objectiveId: "elite-fitness", candidateBudget: 100_000, evaluationBudget: 100_000, constraintContract: EMPTY_CONSTRAINT_CONTRACT }),
    params: { ...COMMON_FEATURE_PARAMS, iterations: 48, batchSize: 4, mutationCount: 1, stepSize: 2 },
    maxMemoryBytes: MAX_MEMORY_BYTES, maxOutputCells: FEATURE_OUTPUT_CELLS
  },
  "constrained-map-elites": {
    inputs: { candidates: { type: "feature-set", maxItems: MAX_FEATURE_ITEMS } },
    outputs: { candidates: { type: "feature-set", maxItems: MAX_FEATURE_ITEMS } },
    raw: true, playable: false, costClass: "heavy",
    budget: { iterations: 1_024, evaluations: 100_000, candidates: 100_000, archive: 100_000 },
    requiredHalo: 0, canonicalStrategy: "finite-single-window", memoryPolicy: "bounded",
    searchContract: featureSearchContract({ objectiveId: "feasible-elite-fitness", candidateBudget: 100_000, evaluationBudget: 100_000, constraintContract: SUM_CONSTRAINT_CONTRACT }),
    params: { ...COMMON_FEATURE_PARAMS, iterations: 48, batchSize: 4, mutationCount: 1, stepSize: 2, maxGeneSum: 12 },
    maxMemoryBytes: MAX_MEMORY_BYTES, maxOutputCells: FEATURE_OUTPUT_CELLS
  },
  "cma-me": {
    inputs: { candidates: { type: "feature-set", maxItems: MAX_FEATURE_ITEMS } },
    outputs: { candidates: { type: "feature-set", maxItems: MAX_FEATURE_ITEMS } },
    raw: true, playable: false, costClass: "experimental",
    budget: { generations: 4_096, evaluations: 100_000, candidates: 100_000, archive: 100_000 },
    requiredHalo: 0, canonicalStrategy: "finite-single-window", memoryPolicy: "bounded",
    searchContract: featureSearchContract({ objectiveId: "archive-improvement-fitness", candidateBudget: 100_000, evaluationBudget: 100_000, constraintContract: EMPTY_CONSTRAINT_CONTRACT }),
    params: { ...COMMON_FEATURE_PARAMS, generations: 12, populationSize: 8, initialSigma: 2, mu: 4, learningRate: 0.25, targetSuccess: 0.2 },
    maxMemoryBytes: MAX_MEMORY_BYTES, maxOutputCells: FEATURE_OUTPUT_CELLS
  }
});

export const QUALITY_DIVERSITY_ALGORITHM_DEFINITIONS = Object.freeze(Object.fromEntries(
  QUALITY_DIVERSITY_ALGORITHM_KINDS.map(kind => [kind, Object.freeze({ kind, ...DEFINITIONS[kind] })])
));
export const E9_ALGORITHM_DEFINITIONS = QUALITY_DIVERSITY_ALGORITHM_DEFINITIONS;

const EXECUTORS = Object.freeze({
  "novelty-search": runNoveltySearch,
  "map-elites": runMapElites,
  "constrained-map-elites": runConstrainedMapElites,
  "cma-me": runCmaMe
});

export function isQualityDiversityAlgorithmKind(kind) {
  return QUALITY_DIVERSITY_KIND_SET.has(kind);
}

export const isE9AlgorithmKind = isQualityDiversityAlgorithmKind;

export function registerQualityDiversityAlgorithmKernels(registry) {
  if (!registry || typeof registry.register !== "function") throw new Error("AlgorithmKernelRegistryが必要です");
  for (const kind of QUALITY_DIVERSITY_ALGORITHM_KINDS) registry.register(QUALITY_DIVERSITY_ALGORITHM_DEFINITIONS[kind], EXECUTORS[kind]);
  return registry;
}

export const registerE9AlgorithmKernels = registerQualityDiversityAlgorithmKernels;

export function createQualityDiversityAlgorithmKernelRegistry() {
  return registerQualityDiversityAlgorithmKernels(createAlgorithmKernelRegistry()).freeze();
}

export const createE9AlgorithmKernelRegistry = createQualityDiversityAlgorithmKernelRegistry;

export function executeQualityDiversityAlgorithm(kind, inputs, options = {}) {
  if (!QUALITY_DIVERSITY_KIND_SET.has(kind)) throw new Error(`E9で未登録のAlgorithm kindです: ${String(kind)}`);
  const registry = options.registry || createQualityDiversityAlgorithmKernelRegistry();
  return executeAlgorithmKernel(kind, inputs, { ...options, registry });
}

export const executeE9Algorithm = executeQualityDiversityAlgorithm;

export function qualityDiversityAlgorithmDefinition(kind) {
  if (!QUALITY_DIVERSITY_KIND_SET.has(kind)) throw new Error(`E9で未登録のAlgorithm kindです: ${String(kind)}`);
  return QUALITY_DIVERSITY_ALGORITHM_DEFINITIONS[kind];
}

export const e9AlgorithmDefinition = qualityDiversityAlgorithmDefinition;

export function qualityDiversityAlgorithmKindCount() {
  return QUALITY_DIVERSITY_ALGORITHM_KINDS.length;
}

export const e9AlgorithmKindCount = qualityDiversityAlgorithmKindCount;

export function qualityDiversityAlgorithmCatalogSubset() {
  return Object.freeze(QUALITY_DIVERSITY_ALGORITHM_KINDS.map(kind => ({
    kind,
    definition: QUALITY_DIVERSITY_ALGORITHM_DEFINITIONS[kind]
  })));
}

export const e9AlgorithmCatalogSubset = qualityDiversityAlgorithmCatalogSubset;

if (!QUALITY_DIVERSITY_ALGORITHM_KINDS.every(kind => WORLDGEN45_ALGORITHM_KINDS.includes(kind))) {
  throw new Error("E9 Algorithm kindがWorldGen 4.5 catalogにありません");
}
