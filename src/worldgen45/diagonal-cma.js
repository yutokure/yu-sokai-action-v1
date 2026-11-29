import { safeAdd, safeMultiply } from "./wfc-accounting.js";

const MIN_POSITIVE = Number.MIN_VALUE;
const DEFAULT_BYTES_PER_GENE = 8;

function integerValue(value, fallback, minimum, path) {
  const candidate = value === undefined ? fallback : Number(value);
  if (!Number.isSafeInteger(candidate) || candidate < minimum) {
    throw new Error(`${path}は${minimum}以上のsafe integerが必要です`);
  }
  return candidate;
}

function finiteValue(value, path) {
  const candidate = Number(value);
  if (!Number.isFinite(candidate)) throw new Error(`${path}には有限の数値が必要です`);
  return candidate;
}

function vectorValue(value, dimension, path, defaultValue = undefined) {
  if (value === undefined && defaultValue !== undefined) {
    return Array.from({ length: dimension }, () => defaultValue);
  }
  if (!value || typeof value.length !== "number" || value.length !== dimension) {
    throw new Error(`${path}は${dimension}次元の数値配列が必要です`);
  }
  return Array.from(value, (entry, index) => finiteValue(entry, `${path}[${index}]`));
}

function clamp(value, minimum, maximum) {
  return Math.max(minimum, Math.min(maximum, value));
}

function gaussianSample(random) {
  let first = random();
  if (!(first > 0)) first = MIN_POSITIVE;
  const second = random();
  return Math.sqrt(-2 * Math.log(first)) * Math.cos(2 * Math.PI * second);
}

function assertState(state) {
  if (!state || typeof state !== "object") throw new Error("diagonal CMA stateが必要です");
  const dimension = state.mean?.length;
  if (!Number.isInteger(dimension) || dimension < 1) throw new Error("diagonal CMA stateのdimensionが不正です");
  if (state.diagC?.length !== dimension || state.pC?.length !== dimension || state.pSigma?.length !== dimension) {
    throw new Error("diagonal CMA stateのvector長が一致しません");
  }
  if (!Number.isFinite(state.sigma) || state.sigma <= 0) throw new Error("diagonal CMA sigmaが不正です");
  return dimension;
}

function defaultWeights(mu) {
  const weights = [];
  let total = 0;
  for (let rank = 0; rank < mu; rank++) {
    const weight = Math.log(mu + 0.5) - Math.log(rank + 1);
    weights.push(weight);
    total += weight;
  }
  return weights.map(weight => weight / total);
}

function accountWork(onWork, field, amount) {
  if (onWork !== undefined && typeof onWork !== "function") throw new Error("diagonal CMA work callbackが不正です");
  onWork?.(field, amount);
}

export function createDiagonalCmaState({
  mean,
  sigma,
  diagC,
  pC,
  pSigma,
  populationSize = 4,
  mu = undefined,
  weights = undefined,
  generation = 0
} = {}) {
  if (!mean || typeof mean.length !== "number" || mean.length < 1) {
    throw new Error("diagonal CMA meanは1次元以上の数値配列が必要です");
  }
  const dimension = mean.length;
  const normalizedPopulationSize = integerValue(populationSize, 4, 2, "diagonal CMA populationSize");
  const normalizedMu = integerValue(mu, Math.max(1, Math.floor(normalizedPopulationSize / 2)), 1, "diagonal CMA mu");
  if (normalizedMu > normalizedPopulationSize) throw new Error("diagonal CMA muはpopulationSize以下が必要です");
  const normalizedGeneration = integerValue(generation, 0, 0, "diagonal CMA generation");
  const normalizedMean = vectorValue(mean, dimension, "diagonal CMA mean");
  const normalizedSigma = finiteValue(sigma ?? 1, "diagonal CMA sigma");
  if (!(normalizedSigma > 0)) throw new Error("diagonal CMA sigmaは0より大きい値が必要です");
  const normalizedDiagC = Float64Array.from(vectorValue(diagC, dimension, "diagonal CMA diagC", 1));
  if (!normalizedDiagC.every(value => value > 0)) throw new Error("diagonal CMA diagCは正の値が必要です");
  const normalizedPC = Float64Array.from(vectorValue(pC, dimension, "diagonal CMA pC", 0));
  const normalizedPSigma = Float64Array.from(vectorValue(pSigma, dimension, "diagonal CMA pSigma", 0));
  const normalizedWeights = weights === undefined
    ? defaultWeights(normalizedMu)
    : vectorValue(weights, normalizedMu, "diagonal CMA weights");
  const weightTotal = normalizedWeights.reduce((sum, value) => sum + value, 0);
  if (!(weightTotal > 0) || normalizedWeights.some(value => value < 0)) {
    throw new Error("diagonal CMA weightsは正の重みの数値配列が必要です");
  }
  const recombinationWeights = normalizedWeights.map(value => value / weightTotal);
  const effectiveMu = 1 / recombinationWeights.reduce((sum, value) => sum + value * value, 0);
  const cSigma = Math.min(1, (effectiveMu + 2) / (dimension + effectiveMu + 5));
  const dSigma = 1 + 2 * Math.max(
    0,
    Math.sqrt((effectiveMu - 1) / Math.max(1, dimension + 1)) - 1
  ) + cSigma;
  const cC = (4 + effectiveMu / dimension) / (dimension + 4 + 2 * effectiveMu / dimension);
  const c1 = 2 / (Math.pow(dimension + Math.SQRT2, 2) + effectiveMu);
  const cMu = Math.min(
    1 - c1,
    (2 * (effectiveMu - 2 + 1 / effectiveMu)) / (Math.pow(dimension + 2, 2) + effectiveMu)
  );
  return {
    mean: normalizedMean,
    sigma: normalizedSigma,
    diagC: normalizedDiagC,
    pC: normalizedPC,
    pSigma: normalizedPSigma,
    populationSize: normalizedPopulationSize,
    mu: normalizedMu,
    weights: recombinationWeights,
    effectiveMu,
    cC,
    c1,
    cMu,
    cSigma,
    dSigma,
    generation: normalizedGeneration
  };
}

export function sampleDiagonalCmaCandidate(state, random, {
  minimum = -Infinity,
  maximum = Infinity,
  onWork = undefined
} = {}) {
  const dimension = assertState(state);
  if (typeof random !== "function") throw new Error("diagonal CMA random callbackが必要です");
  if (!(maximum >= minimum)) throw new Error("diagonal CMA sampling boundsが不正です");
  accountWork(onWork, "samplingGeneVisits", dimension);
  const z = new Array(dimension);
  const y = new Array(dimension);
  const sample = new Array(dimension);
  for (let geneIndex = 0; geneIndex < dimension; geneIndex++) {
    z[geneIndex] = gaussianSample(random);
    y[geneIndex] = Math.sqrt(state.diagC[geneIndex]) * z[geneIndex];
    sample[geneIndex] = clamp(state.mean[geneIndex] + state.sigma * y[geneIndex], minimum, maximum);
  }
  return Object.freeze({ sample, z, y });
}

function selectedVector(entry) {
  const vector = entry?.sample ?? entry?.flat;
  if (!vector || typeof vector.length !== "number") throw new Error("diagonal CMA selected sampleが不正です");
  return vector;
}

function selectedPath(entry, vector, state, geneIndex, oldSigma, oldDiagC) {
  const providedY = entry?.y?.[geneIndex];
  const providedZ = entry?.z?.[geneIndex];
  if (Number.isFinite(providedY) && Number.isFinite(providedZ)) {
    return { y: providedY, z: providedZ };
  }
  const y = (Number(vector[geneIndex]) - state.mean[geneIndex]) / Math.max(oldSigma, MIN_POSITIVE);
  return { y, z: y / Math.sqrt(oldDiagC) };
}

export function updateDiagonalCmaState(state, selected, {
  minimum = -Infinity,
  maximum = Infinity,
  sigmaMinimum = MIN_POSITIVE,
  sigmaMaximum = Infinity,
  exponentMinimum = -50,
  exponentMaximum = 50,
  onWork = undefined
} = {}) {
  const dimension = assertState(state);
  if (!Array.isArray(selected) || selected.length < state.mu) {
    throw new Error(`diagonal CMAには少なくとも${state.mu}個のselected sampleが必要です`);
  }
  if (!(maximum >= minimum) || !(sigmaMaximum >= sigmaMinimum) || sigmaMinimum <= 0) {
    throw new Error("diagonal CMA update boundsが不正です");
  }
  const oldMean = state.mean.slice();
  const oldDiagC = Float64Array.from(state.diagC);
  const oldSigma = state.sigma;
  const weightedZ = new Float64Array(dimension);
  const weightedY = new Float64Array(dimension);
  const rankMuVariance = new Float64Array(dimension);
  for (let rank = 0; rank < state.mu; rank++) {
    const entry = selected[rank];
    const vector = selectedVector(entry);
    if (vector.length !== dimension) throw new Error("diagonal CMA selected sampleのdimensionが不一致です");
    const weight = state.weights[rank];
    for (let geneIndex = 0; geneIndex < dimension; geneIndex++) {
      const path = selectedPath(entry, vector, state, geneIndex, oldSigma, oldDiagC[geneIndex]);
      weightedZ[geneIndex] += weight * path.z;
      weightedY[geneIndex] += weight * path.y;
      rankMuVariance[geneIndex] += weight * path.y * path.y;
    }
  }
  accountWork(onWork, "distributionMomentGeneVisits", state.mu * dimension);
  const nextMean = new Array(dimension);
  for (let geneIndex = 0; geneIndex < dimension; geneIndex++) {
    let value = 0;
    for (let rank = 0; rank < state.mu; rank++) {
      value += state.weights[rank] * Number(selectedVector(selected[rank])[geneIndex]);
    }
    nextMean[geneIndex] = clamp(value, minimum, maximum);
    state.pSigma[geneIndex] = (1 - state.cSigma) * state.pSigma[geneIndex]
      + Math.sqrt(state.cSigma * (2 - state.cSigma) * state.effectiveMu) * weightedZ[geneIndex];
  }
  accountWork(onWork, "meanRecombinationGeneVisits", state.mu * dimension);
  const pSigmaNorm = Math.sqrt(state.pSigma.reduce((sum, value) => sum + value * value, 0));
  const expectedNorm = Math.sqrt(dimension)
    * (1 - 1 / (4 * dimension) + 1 / (21 * dimension * dimension));
  const normalizedPathNorm = pSigmaNorm
    / Math.sqrt(Math.max(MIN_POSITIVE, 1 - Math.pow(1 - state.cSigma, 2 * (state.generation + 1))));
  const hSigma = normalizedPathNorm / expectedNorm < 1.4 + 2 / (dimension + 1);
  accountWork(onWork, "pathUpdateGeneVisits", dimension * 2);
  let generationCorrectionMagnitude = 0;
  for (let geneIndex = 0; geneIndex < dimension; geneIndex++) {
    const oldC = oldDiagC[geneIndex];
    state.pC[geneIndex] = (1 - state.cC) * state.pC[geneIndex]
      + (hSigma ? 1 : 0) * Math.sqrt(state.cC * (2 - state.cC) * state.effectiveMu) * weightedY[geneIndex];
    const correction = hSigma ? 0 : state.cC * (2 - state.cC) * oldC;
    const adapted = (1 - state.c1 - state.cMu) * oldC
      + state.c1 * (state.pC[geneIndex] * state.pC[geneIndex] + correction)
      + state.cMu * rankMuVariance[geneIndex];
    state.diagC[geneIndex] = Math.max(1e-12, Math.min(1e12, adapted));
    generationCorrectionMagnitude += correction;
  }
  accountWork(onWork, "covarianceGeneVisits", dimension);
  const sigmaExponent = (state.cSigma / state.dSigma) * (pSigmaNorm / expectedNorm - 1);
  const boundedSigmaExponent = clamp(sigmaExponent, exponentMinimum, exponentMaximum);
  const nextSigma = clamp(oldSigma * Math.exp(boundedSigmaExponent), sigmaMinimum, sigmaMaximum);
  state.mean = nextMean;
  state.sigma = nextSigma;
  state.generation += 1;
  const work = Object.freeze({
    distributionMomentGeneVisits: state.mu * dimension,
    meanRecombinationGeneVisits: state.mu * dimension,
    recombinationGeneVisits: state.mu * dimension * 2,
    pathUpdateGeneVisits: dimension * 2,
    covarianceGeneVisits: dimension,
    cmaWorkUnits: state.mu * dimension * 2 + dimension * 2 + dimension
  });
  return Object.freeze({
    oldMean,
    oldDiagC,
    oldSigma,
    weightedZ,
    weightedY,
    rankMuVariance,
    nextMean,
    pSigmaNorm,
    expectedNorm,
    normalizedPathNorm,
    hSigma,
    generationCorrectionMagnitude,
    sigmaExponent: boundedSigmaExponent,
    sigma: nextSigma,
    generation: state.generation,
    work
  });
}

export function estimateDiagonalCmaWork({ generations, populationSize, mu, dimension } = {}) {
  const normalizedGenerations = integerValue(generations, 0, 0, "diagonal CMA generations");
  const normalizedPopulationSize = integerValue(populationSize, 4, 2, "diagonal CMA populationSize");
  const normalizedDimension = integerValue(dimension, 1, 1, "diagonal CMA dimension");
  const normalizedMu = integerValue(mu, Math.max(1, Math.floor(normalizedPopulationSize / 2)), 1, "diagonal CMA mu");
  if (normalizedMu > normalizedPopulationSize) throw new Error("diagonal CMA muはpopulationSize以下が必要です");
  const samplingGeneVisits = safeMultiply(
    "diagonal CMA samplingGeneVisits",
    normalizedGenerations,
    normalizedPopulationSize,
    normalizedDimension
  );
  const distributionMomentGeneVisits = safeMultiply(
    "diagonal CMA distributionMomentGeneVisits",
    normalizedGenerations,
    normalizedMu,
    normalizedDimension
  );
  const meanRecombinationGeneVisits = safeMultiply(
    "diagonal CMA meanRecombinationGeneVisits",
    normalizedGenerations,
    normalizedMu,
    normalizedDimension
  );
  const recombinationGeneVisits = safeAdd(
    "diagonal CMA recombinationGeneVisits",
    distributionMomentGeneVisits,
    meanRecombinationGeneVisits
  );
  const pathUpdateGeneVisits = safeMultiply(
    "diagonal CMA pathUpdateGeneVisits",
    normalizedGenerations,
    normalizedDimension,
    2
  );
  const covarianceGeneVisits = safeMultiply(
    "diagonal CMA covarianceGeneVisits",
    normalizedGenerations,
    normalizedDimension
  );
  const cmaWorkUnits = safeAdd(
    "diagonal CMA cmaWorkUnits",
    samplingGeneVisits,
    recombinationGeneVisits,
    pathUpdateGeneVisits,
    covarianceGeneVisits
  );
  return Object.freeze({
    generations: normalizedGenerations,
    populationSize: normalizedPopulationSize,
    mu: normalizedMu,
    dimension: normalizedDimension,
    samplingGeneVisits,
    distributionMomentGeneVisits,
    meanRecombinationGeneVisits,
    recombinationGeneVisits,
    pathUpdateGeneVisits,
    covarianceGeneVisits,
    cmaWorkUnits
  });
}

export function estimateDiagonalCmaMemory({
  dimension,
  populationSize = 4,
  historyLength = 1,
  bytesPerGene = DEFAULT_BYTES_PER_GENE,
  retainPopulationSamples = true
} = {}) {
  const normalizedDimension = integerValue(dimension, 1, 1, "diagonal CMA dimension");
  const normalizedPopulationSize = integerValue(populationSize, 4, 2, "diagonal CMA populationSize");
  const normalizedHistoryLength = integerValue(historyLength, 1, 1, "diagonal CMA historyLength");
  const normalizedBytesPerGene = integerValue(bytesPerGene, DEFAULT_BYTES_PER_GENE, 1, "diagonal CMA bytesPerGene");
  const vectorBytes = safeMultiply("diagonal CMA vector bytes", normalizedDimension, normalizedBytesPerGene);
  const meanBytes = vectorBytes;
  const diagCBytes = vectorBytes;
  const pCBytes = vectorBytes;
  const pSigmaBytes = vectorBytes;
  const offspringSamplesBytes = retainPopulationSamples
    ? safeMultiply("diagonal CMA offspringSamplesBytes", normalizedPopulationSize, vectorBytes)
    : 0;
  const zBytes = retainPopulationSamples
    ? safeMultiply("diagonal CMA zBytes", normalizedPopulationSize, vectorBytes)
    : 0;
  const yBytes = retainPopulationSamples
    ? safeMultiply("diagonal CMA yBytes", normalizedPopulationSize, vectorBytes)
    : 0;
  const rankMuVarianceBytes = vectorBytes;
  const weightedZBytes = vectorBytes;
  const weightedYBytes = vectorBytes;
  const nextMeanBytes = vectorBytes;
  const historyBytes = safeMultiply(
    "diagonal CMA historyBytes",
    normalizedHistoryLength,
    8,
    normalizedBytesPerGene
  );
  const cmaStateBytes = safeAdd(
    "diagonal CMA cmaStateBytes",
    meanBytes,
    diagCBytes,
    pCBytes,
    pSigmaBytes
  );
  const cmaScratchBytes = safeAdd(
    "diagonal CMA cmaScratchBytes",
    rankMuVarianceBytes,
    weightedZBytes,
    weightedYBytes,
    nextMeanBytes
  );
  return Object.freeze({
    dimension: normalizedDimension,
    populationSize: normalizedPopulationSize,
    historyLength: normalizedHistoryLength,
    bytesPerGene: normalizedBytesPerGene,
    meanBytes,
    diagCBytes,
    pCBytes,
    pSigmaBytes,
    offspringSamplesBytes,
    zBytes,
    yBytes,
    rankMuVarianceBytes,
    weightedZBytes,
    weightedYBytes,
    nextMeanBytes,
    historyBytes,
    cmaStateBytes,
    cmaScratchBytes
  });
}
