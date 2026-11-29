import { MOD3_LIMITS, WORLDGEN45_ALGORITHM_KINDS } from "../mods3/constants.js";
import { combineSeed } from "../mods3/hash.js";
import {
  createAlgorithmKernelRegistry,
  normalizeKernelFiniteParameter as finiteParameter,
  normalizeKernelIntegerParameter as integerParameter
} from "./algorithm-kernel-registry.js";
import { executeAlgorithmKernel } from "./algorithm-kernel-runtime.js";
import { normalizeWorldgen45Bounds } from "./canonical-window.js";
import { clamp01, hashUnit, valueNoise2d, noiseFunctions } from "./procedural-noise.js";
import {
  FOUNDATIONAL_ALGORITHM_DEFINITIONS,
  runFoundationalDomainWarp,
  runFoundationalFractalBrownianMotion
} from "./foundational-algorithms.js";
import { createTypedValue } from "./types.js";

const MAX_MEMORY_BYTES = 64 * 1024 * 1024;
const MAX_OUTPUT_CELLS = MOD3_LIMITS.worldgen45.maxOutputCells;
const METADATA_SNAPSHOT_BYTES = 32_768;
const MAX_TERRAIN_SIDE = 1_025;
const MAX_NOISE_OCTAVES = 12;
const SIMPLEX_F2 = 0.5 * (Math.sqrt(3) - 1);
const SIMPLEX_G2 = (3 - Math.sqrt(3)) / 6;
const SIMPLEX_ATTENUATION_RADIUS_SQUARED = 0.5;
const SIMPLEX_OUTPUT_SCALE = 70;
const WORLEY_MAX_JITTER = 1;
const WORLEY_SAFE_CANDIDATE_RADIUS = 2;

const CARDINAL_DIRECTIONS = Object.freeze([
  Object.freeze({ dx: 1, dy: 0 }),
  Object.freeze({ dx: -1, dy: 0 }),
  Object.freeze({ dx: 0, dy: 1 }),
  Object.freeze({ dx: 0, dy: -1 })
]);

export const FIELD_TERRAIN_ALGORITHM_KINDS = Object.freeze([
  "value-noise",
  "gradient-noise",
  "simplex-noise",
  "worley-noise",
  "fractal-brownian-motion",
  "ridged-multifractal",
  "domain-warp",
  "diamond-square",
  "midpoint-displacement",
  "fault-formation",
  "thermal-erosion",
  "hydraulic-erosion"
]);
export const E5_ALGORITHM_KINDS = FIELD_TERRAIN_ALGORITHM_KINDS;
const FIELD_TERRAIN_KIND_SET = new Set(FIELD_TERRAIN_ALGORITHM_KINDS);

function isPlainObject(value) {
  if (!value || typeof value !== "object") return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function assertAllowedParams(params, allowed, path) {
  if (params !== undefined && !isPlainObject(params)) throw new Error(path + "はparam objectが必要です");
  for (const key of Object.keys(params || {})) {
    if (!allowed.includes(key)) throw new Error(path + "." + key + "は未対応のparamです");
  }
}

function integerValue(value, fallback, minimum, maximum, path) {
  return integerParameter(value, fallback, minimum, maximum, path);
}

function finiteValue(value, fallback, minimum, maximum, path) {
  return finiteParameter(value, fallback, minimum, maximum, path);
}

function boundsInput(inputs, path) {
  const value = inputs?.bounds;
  if (!value || value.type !== "region-bounds") {
    throw new Error(path + "にはregion-bounds typed inputが必要です");
  }
  return normalizeWorldgen45Bounds(value.value, path + ".value");
}

function scalarFieldInput(value, path, { maxOutputCells } = {}) {
  if (!value || value.type !== "scalar-field") {
    throw new Error(path + "にはscalar-field typed inputが必要です");
  }
  const payload = value.value;
  if (!payload || typeof payload !== "object") throw new Error(path + ".valueにはfield payloadが必要です");
  const bounds = normalizeWorldgen45Bounds(payload.bounds, path + ".bounds");
  const width = payload.width === undefined ? bounds.width : Number(payload.width);
  const height = payload.height === undefined ? bounds.height : Number(payload.height);
  const cells = bounds.width * bounds.height;
  if (!Number.isInteger(width) || !Number.isInteger(height)
    || width !== bounds.width || height !== bounds.height) {
    throw new Error(path + ".width/heightがboundsと一致しません");
  }
  if (!payload.data || typeof payload.data.length !== "number" || payload.data.length !== cells) {
    throw new Error(path + ".dataがboundsと一致しません");
  }
  if (maxOutputCells !== undefined && cells > maxOutputCells) {
    throw new Error(path + "のcell数が上限を超えています: " + cells + " > " + maxOutputCells);
  }
  for (let index = 0; index < payload.data.length; index++) {
    if (!Number.isFinite(Number(payload.data[index]))) {
      throw new Error(path + ".data[" + index + "]には有限値が必要です");
    }
  }
  return Object.freeze({ bounds, width, height, cells, data: payload.data });
}

function memoryPlan(maxMemoryBytes, path, breakdown) {
  const normalized = {};
  let total = 0;
  for (const [key, value] of Object.entries(breakdown)) {
    if (!Number.isInteger(value) || value < 0) throw new Error(path + "." + key + "のmemory estimateが不正です");
    normalized[key] = value;
    total += value;
  }
  if (total > maxMemoryBytes) {
    throw new Error(path + "のbounded memory予算を満たせません: " + total + " > " + maxMemoryBytes);
  }
  return Object.freeze({
    total,
    breakdown: Object.freeze(normalized)
  });
}

function outputGrid(kind, bounds, data, plan, metadata = {}) {
  return createTypedValue("scalar-field", {
    algorithm: kind,
    ...metadata,
    memoryEstimateBytes: plan.total,
    memoryBreakdown: plan.breakdown,
    bounds,
    width: bounds.width,
    height: bounds.height,
    data
  });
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

function seedFor(context, kind) {
  return combineSeed(
    context?.seed ?? combineSeed(
      context?.worldSeed ?? 0,
      context?.regionSeed ?? 0,
      context?.pipelineSeed ?? 0,
      context?.nodeSeed ?? 0
    ),
    "worldgen45-e5",
    kind
  );
}

function consumeWork(budget, key, amount, path) {
  if (!Number.isInteger(amount) || amount < 0) throw new Error(path + "のwork countが不正です");
  budget.consume(key, amount);
}

function preflightWork(budget, key, amount, path) {
  if (!Number.isInteger(amount) || amount < 0) throw new Error(path + "のwork countが不正です");
  budget.assertWithin(key, amount);
}

function fade(value) {
  return value * value * (3 - 2 * value);
}

function gradientAt(seed, x, y, salt) {
  const angle = hashUnit(seed, x, y, salt) * Math.PI * 2;
  return { x: Math.cos(angle), y: Math.sin(angle) };
}

function gradientNoiseSigned(seed, x, y, frequency, salt) {
  const sampleX = x * frequency;
  const sampleY = y * frequency;
  const x0 = Math.floor(sampleX);
  const y0 = Math.floor(sampleY);
  const tx = sampleX - x0;
  const ty = sampleY - y0;
  const dot = (ix, iy) => {
    const gradient = gradientAt(seed, ix, iy, salt);
    return gradient.x * (sampleX - ix) + gradient.y * (sampleY - iy);
  };
  const top = dot(x0, y0) + (dot(x0 + 1, y0) - dot(x0, y0)) * fade(tx);
  const bottom = dot(x0, y0 + 1) + (dot(x0 + 1, y0 + 1) - dot(x0, y0 + 1)) * fade(tx);
  return clamp01(0.5 + 0.5 * ((top + (bottom - top) * fade(ty)) * 0.7071067811865476));
}

function simplexGradientDot(seed, latticeX, latticeY, dx, dy, salt) {
  const gradient = gradientAt(seed, latticeX, latticeY, salt);
  return gradient.x * dx + gradient.y * dy;
}

function simplexCornerContribution(seed, latticeX, latticeY, dx, dy, salt) {
  const attenuation = SIMPLEX_ATTENUATION_RADIUS_SQUARED - dx * dx - dy * dy;
  if (attenuation <= 0) return 0;
  const attenuationSquared = attenuation * attenuation;
  return attenuationSquared * attenuationSquared
    * simplexGradientDot(seed, latticeX, latticeY, dx, dy, salt);
}

function simplexNoiseSigned(seed, x, y, frequency, salt) {
  const sampleX = x * frequency;
  const sampleY = y * frequency;
  const skew = (sampleX + sampleY) * SIMPLEX_F2;
  const i = Math.floor(sampleX + skew);
  const j = Math.floor(sampleY + skew);
  const unskew = (i + j) * SIMPLEX_G2;
  const x0 = sampleX - (i - unskew);
  const y0 = sampleY - (j - unskew);
  const i1 = x0 > y0 ? 1 : 0;
  const j1 = x0 > y0 ? 0 : 1;
  const x1 = x0 - i1 + SIMPLEX_G2;
  const y1 = y0 - j1 + SIMPLEX_G2;
  const x2 = x0 - 1 + 2 * SIMPLEX_G2;
  const y2 = y0 - 1 + 2 * SIMPLEX_G2;
  return SIMPLEX_OUTPUT_SCALE * (
    simplexCornerContribution(seed, i, j, x0, y0, salt)
    + simplexCornerContribution(seed, i + i1, j + j1, x1, y1, salt)
    + simplexCornerContribution(seed, i + 1, j + 1, x2, y2, salt)
  );
}

function workPlanForField(cells, maxMemoryBytes, scratchBytes = 0) {
  return memoryPlan(maxMemoryBytes, "field", {
    outputDataBytes: cells * Float32Array.BYTES_PER_ELEMENT,
    scratchBytes,
    metadataSnapshotBytes: METADATA_SNAPSHOT_BYTES
  });
}

function runValueNoise({ definition, inputs, params, budget, context, maxMemoryBytes, maxOutputCells }) {
  const { valueNoise2d } = noiseFunctions(definition?.noiseABI);
  assertAllowedParams(params, ["frequency", "amplitude"], "value-noise.params");
  const bounds = boundsInput(inputs, "value-noise.bounds");
  const frequency = finiteValue(params?.frequency, 0.08, 0.0001, 1, "value-noise.params.frequency");
  const amplitude = finiteValue(params?.amplitude, 1, 0, 1, "value-noise.params.amplitude");
  const cells = bounds.width * bounds.height;
  if (cells > maxOutputCells) throw new Error("value-noiseのcell数が上限を超えています");
  const plan = workPlanForField(cells, maxMemoryBytes);
  preflightWork(budget, "cells", cells, "value-noise");
  consumeWork(budget, "cells", cells, "value-noise");
  const seed = seedFor(context, "value-noise");
  const data = new Float32Array(cells);
  for (let y = 0; y < bounds.height; y++) for (let x = 0; x < bounds.width; x++) {
    const value = valueNoise2d(seed, (bounds.x + x) * frequency, (bounds.y + y) * frequency, "e5-value");
    data[y * bounds.width + x] = clamp01(0.5 + (value - 0.5) * amplitude);
  }
  return { field: outputGrid("value-noise", bounds, data, plan, outputMetadata("value-noise", "global-coordinate", plan, {
    samplingRule: "smoothstep-value-lattice",
    frequency,
    amplitude,
    sampledCells: cells
  })) };
}

function runGradientNoise({ inputs, params, budget, context, maxMemoryBytes, maxOutputCells }) {
  assertAllowedParams(params, ["frequency", "amplitude"], "gradient-noise.params");
  const bounds = boundsInput(inputs, "gradient-noise.bounds");
  const frequency = finiteValue(params?.frequency, 0.08, 0.0001, 1, "gradient-noise.params.frequency");
  const amplitude = finiteValue(params?.amplitude, 1, 0, 1, "gradient-noise.params.amplitude");
  const cells = bounds.width * bounds.height;
  if (cells > maxOutputCells) throw new Error("gradient-noiseのcell数が上限を超えています");
  const plan = workPlanForField(cells, maxMemoryBytes, 4 * 8);
  preflightWork(budget, "cells", cells, "gradient-noise");
  consumeWork(budget, "cells", cells, "gradient-noise");
  const seed = seedFor(context, "gradient-noise");
  const data = new Float32Array(cells);
  for (let y = 0; y < bounds.height; y++) for (let x = 0; x < bounds.width; x++) {
    const value = gradientNoiseSigned(seed, bounds.x + x, bounds.y + y, frequency, "e5-gradient");
    data[y * bounds.width + x] = clamp01(0.5 + (value - 0.5) * amplitude);
  }
  return { field: outputGrid("gradient-noise", bounds, data, plan, outputMetadata("gradient-noise", "global-coordinate", plan, {
    samplingRule: "four-corner-gradient-dot",
    frequency,
    amplitude,
    sampledCells: cells
  })) };
}

function runSimplexNoise({ inputs, params, budget, context, maxMemoryBytes, maxOutputCells }) {
  assertAllowedParams(params, ["frequency", "amplitude"], "simplex-noise.params");
  const bounds = boundsInput(inputs, "simplex-noise.bounds");
  const frequency = finiteValue(params?.frequency, 0.08, 0.0001, 1, "simplex-noise.params.frequency");
  const amplitude = finiteValue(params?.amplitude, 1, 0, 1, "simplex-noise.params.amplitude");
  const cells = bounds.width * bounds.height;
  if (cells > maxOutputCells) throw new Error("simplex-noiseのcell数が上限を超えています");
  const plan = workPlanForField(cells, maxMemoryBytes, 3 * 8);
  preflightWork(budget, "cells", cells, "simplex-noise");
  consumeWork(budget, "cells", cells, "simplex-noise");
  const seed = seedFor(context, "simplex-noise");
  const data = new Float32Array(cells);
  for (let y = 0; y < bounds.height; y++) for (let x = 0; x < bounds.width; x++) {
    const value = simplexNoiseSigned(seed, bounds.x + x, bounds.y + y, frequency, "e5-simplex");
    data[y * bounds.width + x] = clamp01(0.5 + 0.5 * value * amplitude);
  }
  return { field: outputGrid("simplex-noise", bounds, data, plan, outputMetadata("simplex-noise", "global-coordinate", plan, {
    samplingRule: "two-dimensional-simplex-corners-displacement-dot-t4",
    noiseSemantic: "signed-internal-normalized-output",
    frequency,
    amplitude,
    sampledCells: cells
  })) };
}

function worleyFeature(seed, cellX, cellY, jitter, hash = hashUnit) {
  return {
    x: cellX + 0.5 + (hash(seed, cellX, cellY, "e5-worley-x") - 0.5) * jitter,
    y: cellY + 0.5 + (hash(seed, cellX, cellY, "e5-worley-y") - 0.5) * jitter
  };
}

export function deriveWorleyCandidateRadius(jitter) {
  if (!Number.isFinite(jitter) || jitter < 0 || jitter > WORLEY_MAX_JITTER) {
    throw new Error("worley-noiseのjitterは0〜1の有限値が必要です");
  }
  // With one feature per cell and jitter <= 1, every feature remains inside
  // its cell.  A cell at Chebyshev offset 3 is separated from the sample cell
  // by at least two units on one axis, while a corresponding offset-1 cell in
  // the 5x5 neighborhood is no farther than the outside candidate under the
  // worst orthogonal one-unit displacement.  Radius 2 is therefore safe for
  // the entire accepted jitter interval; radius 1 is not.
  return WORLEY_SAFE_CANDIDATE_RADIUS;
}

function runWorleyNoise({ definition, inputs, params, budget, context, maxMemoryBytes, maxOutputCells }) {
  const { hashUnit } = noiseFunctions(definition?.noiseABI);
  assertAllowedParams(params, ["frequency", "jitter"], "worley-noise.params");
  const bounds = boundsInput(inputs, "worley-noise.bounds");
  const frequency = finiteValue(params?.frequency, 0.08, 0.0001, 1, "worley-noise.params.frequency");
  const jitter = finiteValue(params?.jitter, 0.85, 0, 1, "worley-noise.params.jitter");
  const cells = bounds.width * bounds.height;
  const candidateRadiusCells = deriveWorleyCandidateRadius(jitter);
  const candidateCount = (candidateRadiusCells * 2 + 1) ** 2;
  const evaluations = cells * candidateCount;
  if (cells > maxOutputCells) throw new Error("worley-noiseのcell数が上限を超えています");
  const plan = workPlanForField(cells, maxMemoryBytes, candidateCount * 16);
  preflightWork(budget, "evaluations", evaluations, "worley-noise");
  consumeWork(budget, "evaluations", evaluations, "worley-noise");
  const seed = seedFor(context, "worley-noise");
  const data = new Float32Array(cells);
  for (let y = 0; y < bounds.height; y++) for (let x = 0; x < bounds.width; x++) {
    const sampleX = (bounds.x + x) * frequency;
    const sampleY = (bounds.y + y) * frequency;
    const cellX = Math.floor(sampleX);
    const cellY = Math.floor(sampleY);
    let nearest = Number.POSITIVE_INFINITY;
    for (let offsetY = -candidateRadiusCells; offsetY <= candidateRadiusCells; offsetY++) for (let offsetX = -candidateRadiusCells; offsetX <= candidateRadiusCells; offsetX++) {
      const feature = worleyFeature(seed, cellX + offsetX, cellY + offsetY, jitter, hashUnit);
      nearest = Math.min(nearest, Math.hypot(sampleX - feature.x, sampleY - feature.y));
    }
    data[y * bounds.width + x] = clamp01(1 - nearest / Math.SQRT2);
  }
  return { field: outputGrid("worley-noise", bounds, data, plan, outputMetadata("worley-noise", "global-coordinate", plan, {
    samplingRule: "euclidean-f1-safe-radius-cells",
    frequency,
    jitter,
    candidateRadiusCells,
    candidateCount,
    estimatedEvaluationCount: evaluations,
    evaluationCount: evaluations,
    sampledCells: cells
  })) };
}

function runRidgedMultifractal({ inputs, params, budget, context, maxMemoryBytes, maxOutputCells }) {
  assertAllowedParams(params, ["octaves", "frequency", "lacunarity", "gain", "offset", "sharpness"], "ridged-multifractal.params");
  const bounds = boundsInput(inputs, "ridged-multifractal.bounds");
  const octaves = integerValue(params?.octaves, 5, 1, MAX_NOISE_OCTAVES, "ridged-multifractal.params.octaves");
  const frequency = finiteValue(params?.frequency, 0.035, 0.0001, 1, "ridged-multifractal.params.frequency");
  const lacunarity = finiteValue(params?.lacunarity, 2, 1.01, 8, "ridged-multifractal.params.lacunarity");
  const gain = finiteValue(params?.gain, 0.5, 0.01, 1, "ridged-multifractal.params.gain");
  const offset = finiteValue(params?.offset, 1, 0.01, 2, "ridged-multifractal.params.offset");
  const sharpness = finiteValue(params?.sharpness, 2, 1, 8, "ridged-multifractal.params.sharpness");
  const cells = bounds.width * bounds.height;
  const evaluations = cells * octaves;
  if (cells > maxOutputCells) throw new Error("ridged-multifractalのcell数が上限を超えています");
  const plan = workPlanForField(cells, maxMemoryBytes, 2 * 8);
  preflightWork(budget, "evaluations", evaluations, "ridged-multifractal");
  preflightWork(budget, "iterations", octaves, "ridged-multifractal");
  consumeWork(budget, "evaluations", evaluations, "ridged-multifractal");
  consumeWork(budget, "iterations", octaves, "ridged-multifractal");
  const seed = seedFor(context, "ridged-multifractal");
  const data = new Float32Array(cells);
  let weightTotal = 0;
  let weight = 1;
  for (let octave = 0; octave < octaves; octave++) {
    weightTotal += weight;
    weight *= gain;
  }
  for (let y = 0; y < bounds.height; y++) for (let x = 0; x < bounds.width; x++) {
    let frequencyValue = frequency;
    let octaveWeight = 1;
    let total = 0;
    for (let octave = 0; octave < octaves; octave++) {
      const sample = simplexNoiseSigned(seed, bounds.x + x, bounds.y + y, frequencyValue, "e5-ridge-" + octave);
      const ridge = Math.pow(Math.max(0, offset - Math.abs(sample)), sharpness);
      total += ridge * octaveWeight;
      frequencyValue *= lacunarity;
      octaveWeight *= gain;
    }
    data[y * bounds.width + x] = clamp01(total / weightTotal);
  }
  return { field: outputGrid("ridged-multifractal", bounds, data, plan, outputMetadata("ridged-multifractal", "global-coordinate", plan, {
    samplingRule: "simplex-ridge-offset-absolute-power",
    octaves,
    frequency,
    lacunarity,
    gain,
    offset,
    sharpness,
    baseNoise: "simplex-signed",
    estimatedEvaluationCount: evaluations,
    evaluationCount: evaluations,
    sampledCells: cells
  })) };
}

function nextPowerOfTwo(value) {
  let result = 1;
  while (result < value) result *= 2;
  return result;
}

function squareGridSide(bounds, path) {
  const side = nextPowerOfTwo(Math.max(1, Math.max(bounds.width, bounds.height) - 1)) + 1;
  if (side > MAX_TERRAIN_SIDE) {
    throw new Error(path + "のterrain work gridが大きすぎます: " + side + " > " + MAX_TERRAIN_SIDE);
  }
  return side;
}

function diamondSquareOperationCount(side) {
  let step = side - 1;
  let operations = 0;
  while (step > 1) {
    const half = step / 2;
    for (let y = half; y < side; y += step) {
      for (let x = half; x < side; x += step) operations += 1;
    }
    for (let y = 0; y < side; y += half) {
      const offset = Math.floor(y / half) % 2 === 0 ? half : 0;
      for (let x = offset; x < side; x += step) operations += 1;
    }
    step = half;
  }
  return operations;
}

function normalizeFloatRange(values, output) {
  let minimum = Number.POSITIVE_INFINITY;
  let maximum = Number.NEGATIVE_INFINITY;
  for (const value of values) {
    minimum = Math.min(minimum, value);
    maximum = Math.max(maximum, value);
  }
  if (!Number.isFinite(minimum) || !Number.isFinite(maximum) || maximum - minimum < 1e-12) {
    output.fill(0.5);
    return { minimum: 0.5, maximum: 0.5 };
  }
  const scale = 1 / (maximum - minimum);
  for (let index = 0; index < values.length; index++) output[index] = clamp01((values[index] - minimum) * scale);
  return { minimum, maximum };
}

function gridCoordinate(bounds, side, gridX, gridY) {
  const xScale = Math.max(0, bounds.width - 1);
  const yScale = Math.max(0, bounds.height - 1);
  return {
    x: bounds.x + Math.round(gridX / (side - 1) * xScale),
    y: bounds.y + Math.round(gridY / (side - 1) * yScale)
  };
}

function sampleSquareGrid(square, side, bounds, x, y) {
  const scaledX = Math.round((x / Math.max(1, bounds.width - 1)) * (side - 1));
  const scaledY = Math.round((y / Math.max(1, bounds.height - 1)) * (side - 1));
  return square[Math.min(side - 1, scaledY) * side + Math.min(side - 1, scaledX)];
}

function runDiamondSquare({ inputs, params, budget, context, maxMemoryBytes, maxOutputCells }) {
  assertAllowedParams(params, ["roughness", "displacement"], "diamond-square.params");
  const bounds = boundsInput(inputs, "diamond-square.bounds");
  const roughness = finiteValue(params?.roughness, 0.55, 0.01, 1, "diamond-square.params.roughness");
  const initialDisplacement = finiteValue(params?.displacement, 0.5, 0, 1, "diamond-square.params.displacement");
  const cells = bounds.width * bounds.height;
  if (cells > maxOutputCells) throw new Error("diamond-squareのcell数が上限を超えています");
  const side = squareGridSide(bounds, "diamond-square");
  const operations = diamondSquareOperationCount(side);
  const workCells = side * side;
  const plan = memoryPlan(maxMemoryBytes, "diamond-square", {
    outputDataBytes: cells * Float32Array.BYTES_PER_ELEMENT,
    workGridBytes: workCells * Float64Array.BYTES_PER_ELEMENT,
    normalizedGridBytes: workCells * Float32Array.BYTES_PER_ELEMENT,
    metadataSnapshotBytes: METADATA_SNAPSHOT_BYTES
  });
  preflightWork(budget, "iterations", operations, "diamond-square");
  consumeWork(budget, "iterations", operations, "diamond-square");
  const seed = seedFor(context, "diamond-square");
  const square = new Float64Array(workCells);
  const corner = (gridX, gridY) => {
    const coordinate = gridCoordinate(bounds, side, gridX, gridY);
    return hashUnit(seed, coordinate.x, coordinate.y, "e5-diamond-corner");
  };
  square[0] = corner(0, 0);
  square[side - 1] = corner(side - 1, 0);
  square[(side - 1) * side] = corner(0, side - 1);
  square[workCells - 1] = corner(side - 1, side - 1);
  let step = side - 1;
  let displacement = initialDisplacement;
  while (step > 1) {
    const half = step / 2;
    for (let y = half; y < side; y += step) for (let x = half; x < side; x += step) {
      const average = (
        square[(y - half) * side + x - half]
        + square[(y - half) * side + x + half]
        + square[(y + half) * side + x - half]
        + square[(y + half) * side + x + half]
      ) / 4;
      const coordinate = gridCoordinate(bounds, side, x, y);
      square[y * side + x] = average + (hashUnit(seed, coordinate.x, coordinate.y, "e5-diamond-square-" + step) - 0.5) * displacement;
    }
    for (let y = 0; y < side; y += half) {
      const offset = Math.floor(y / half) % 2 === 0 ? half : 0;
      for (let x = offset; x < side; x += step) {
        let total = 0;
        let count = 0;
        if (x - half >= 0) { total += square[y * side + x - half]; count += 1; }
        if (x + half < side) { total += square[y * side + x + half]; count += 1; }
        if (y - half >= 0) { total += square[(y - half) * side + x]; count += 1; }
        if (y + half < side) { total += square[(y + half) * side + x]; count += 1; }
        const coordinate = gridCoordinate(bounds, side, x, y);
        square[y * side + x] = total / count + (hashUnit(seed, coordinate.x, coordinate.y, "e5-diamond-diamond-" + step) - 0.5) * displacement;
      }
    }
    step = half;
    displacement *= roughness;
  }
  const data = new Float32Array(cells);
  let minimum = Number.POSITIVE_INFINITY;
  let maximum = Number.NEGATIVE_INFINITY;
  for (const value of square) {
    minimum = Math.min(minimum, value);
    maximum = Math.max(maximum, value);
  }
  const range = { minimum, maximum };
  const outputSquare = new Float32Array(workCells);
  if (maximum - minimum < 1e-12) outputSquare.fill(0.5);
  else {
    const scale = 1 / (maximum - minimum);
    for (let index = 0; index < square.length; index++) outputSquare[index] = clamp01((square[index] - minimum) * scale);
  }
  for (let y = 0; y < bounds.height; y++) for (let x = 0; x < bounds.width; x++) {
    data[y * bounds.width + x] = sampleSquareGrid(outputSquare, side, bounds, x, y);
  }
  return { field: outputGrid("diamond-square", bounds, data, plan, outputMetadata("diamond-square", "finite-single-window", plan, {
    constructionRule: "recursive-diamond-and-boundary-diamond",
    gridSide: side,
    operationCount: operations,
    estimatedOperationCount: operations,
    roughness,
    displacement: initialDisplacement,
    range
  })) };
}

function midpointLine(seed, bounds, axis, fixed, side, roughness, displacement) {
  const line = new Float64Array(side);
  const coordinate = index => axis === "horizontal"
    ? { x: bounds.x + Math.round(index / (side - 1) * Math.max(0, bounds.width - 1)), y: fixed }
    : { x: fixed, y: bounds.y + Math.round(index / (side - 1) * Math.max(0, bounds.height - 1)) };
  const first = coordinate(0);
  const last = coordinate(side - 1);
  line[0] = hashUnit(seed, first.x, first.y, "e5-midpoint-endpoint");
  line[side - 1] = hashUnit(seed, last.x, last.y, "e5-midpoint-endpoint");
  let step = side - 1;
  let amount = displacement;
  while (step > 1) {
    const half = step / 2;
    for (let index = half; index < side; index += step) {
      const point = coordinate(index);
      line[index] = (line[index - half] + line[index + half]) / 2
        + (hashUnit(seed, point.x, point.y, "e5-midpoint-" + axis + "-" + step) - 0.5) * amount;
    }
    step = half;
    amount *= roughness;
  }
  return line;
}

function midpointOperationCount(side) {
  let step = side - 1;
  let count = 0;
  while (step > 1) {
    count += (side - 1) / step;
    step /= 2;
  }
  return count;
}

function runMidpointDisplacement({ inputs, params, budget, context, maxMemoryBytes, maxOutputCells }) {
  assertAllowedParams(params, ["roughness", "displacement"], "midpoint-displacement.params");
  const bounds = boundsInput(inputs, "midpoint-displacement.bounds");
  const roughness = finiteValue(params?.roughness, 0.6, 0.01, 1, "midpoint-displacement.params.roughness");
  const displacement = finiteValue(params?.displacement, 0.5, 0, 1, "midpoint-displacement.params.displacement");
  const cells = bounds.width * bounds.height;
  if (cells > maxOutputCells) throw new Error("midpoint-displacementのcell数が上限を超えています");
  const horizontalSide = nextPowerOfTwo(Math.max(1, bounds.width - 1)) + 1;
  const verticalSide = nextPowerOfTwo(Math.max(1, bounds.height - 1)) + 1;
  if (horizontalSide > MAX_TERRAIN_SIDE || verticalSide > MAX_TERRAIN_SIDE) {
    throw new Error("midpoint-displacementのterrain work gridが大きすぎます");
  }
  const horizontalOperations = bounds.height * midpointOperationCount(horizontalSide);
  const verticalOperations = bounds.width * midpointOperationCount(verticalSide);
  const operations = horizontalOperations + verticalOperations;
  const lineBytes = Math.max(horizontalSide, verticalSide) * Float64Array.BYTES_PER_ELEMENT;
  const plan = memoryPlan(maxMemoryBytes, "midpoint-displacement", {
    workingFieldBytes: cells * Float64Array.BYTES_PER_ELEMENT,
    outputDataBytes: cells * Float32Array.BYTES_PER_ELEMENT,
    lineScratchBytes: lineBytes,
    metadataSnapshotBytes: METADATA_SNAPSHOT_BYTES
  });
  preflightWork(budget, "iterations", operations, "midpoint-displacement");
  consumeWork(budget, "iterations", operations, "midpoint-displacement");
  const seed = seedFor(context, "midpoint-displacement");
  const data = new Float64Array(cells);
  for (let localY = 0; localY < bounds.height; localY++) {
    const line = midpointLine(seed, bounds, "horizontal", bounds.y + localY, horizontalSide, roughness, displacement);
    for (let localX = 0; localX < bounds.width; localX++) {
      const index = localY * bounds.width + localX;
      const lineIndex = Math.round(localX / Math.max(1, bounds.width - 1) * (horizontalSide - 1));
      data[index] = line[lineIndex];
    }
  }
  for (let localX = 0; localX < bounds.width; localX++) {
    const line = midpointLine(seed, bounds, "vertical", bounds.x + localX, verticalSide, roughness, displacement);
    for (let localY = 0; localY < bounds.height; localY++) {
      const lineIndex = Math.round(localY / Math.max(1, bounds.height - 1) * (verticalSide - 1));
      const index = localY * bounds.width + localX;
      data[index] = (data[index] + line[lineIndex]) / 2;
    }
  }
  const output = Float32Array.from(data, clamp01);
  return { field: outputGrid("midpoint-displacement", bounds, output, plan, outputMetadata("midpoint-displacement", "finite-single-window", plan, {
    constructionRule: "horizontal-vertical-midpoint-displacement",
    horizontalSide,
    verticalSide,
    operationCount: operations,
    estimatedOperationCount: operations,
    roughness,
    displacement
  })) };
}

function runFaultFormation({ inputs, params, budget, context, maxMemoryBytes, maxOutputCells }) {
  assertAllowedParams(params, ["iterations", "displacement", "decay"], "fault-formation.params");
  const bounds = boundsInput(inputs, "fault-formation.bounds");
  const iterations = integerValue(params?.iterations, 16, 1, 128, "fault-formation.params.iterations");
  const displacement = finiteValue(params?.displacement, 0.08, 0, 1, "fault-formation.params.displacement");
  const decay = finiteValue(params?.decay, 0.9, 0, 1, "fault-formation.params.decay");
  const cells = bounds.width * bounds.height;
  const evaluations = cells * iterations;
  if (cells > maxOutputCells) throw new Error("fault-formationのcell数が上限を超えています");
  const plan = memoryPlan(maxMemoryBytes, "fault-formation", {
    outputDataBytes: cells * Float32Array.BYTES_PER_ELEMENT,
    accumulationBytes: cells * Float64Array.BYTES_PER_ELEMENT,
    metadataSnapshotBytes: METADATA_SNAPSHOT_BYTES
  });
  preflightWork(budget, "evaluations", evaluations, "fault-formation");
  preflightWork(budget, "iterations", iterations, "fault-formation");
  consumeWork(budget, "evaluations", evaluations, "fault-formation");
  consumeWork(budget, "iterations", iterations, "fault-formation");
  const seed = seedFor(context, "fault-formation");
  const heights = new Float64Array(cells);
  heights.fill(0.5);
  for (let fault = 0; fault < iterations; fault++) {
    const angle = hashUnit(seed, fault, 0, "e5-fault-angle") * Math.PI * 2;
    const normalX = Math.cos(angle);
    const normalY = Math.sin(angle);
    const originX = bounds.x + hashUnit(seed, fault, 0, "e5-fault-origin-x") * Math.max(1, bounds.width - 1);
    const originY = bounds.y + hashUnit(seed, fault, 0, "e5-fault-origin-y") * Math.max(1, bounds.height - 1);
    const amount = displacement * Math.pow(decay, fault);
    for (let y = 0; y < bounds.height; y++) for (let x = 0; x < bounds.width; x++) {
      const globalX = bounds.x + x, globalY = bounds.y + y;
      const signedDistance = (globalX - originX) * normalX + (globalY - originY) * normalY;
      heights[y * bounds.width + x] += signedDistance >= 0 ? amount : -amount;
    }
  }
  const data = new Float32Array(cells);
  const range = normalizeFloatRange(heights, data);
  return { field: outputGrid("fault-formation", bounds, data, plan, outputMetadata("fault-formation", "finite-single-window", plan, {
    constructionRule: "deterministic-half-plane-fault-accumulation",
    iterations,
    displacement,
    decay,
    estimatedEvaluationCount: evaluations,
    evaluationCount: evaluations,
    range
  })) };
}

function runThermalErosion({ inputs, params, budget, maxMemoryBytes, maxOutputCells }) {
  assertAllowedParams(params, ["iterations", "talus", "rate"], "thermal-erosion.params");
  const source = scalarFieldInput(inputs.field, "thermal-erosion.field", { maxOutputCells });
  const iterations = integerValue(params?.iterations, 4, 1, 32, "thermal-erosion.params.iterations");
  const talus = finiteValue(params?.talus, 0.04, 0, 1, "thermal-erosion.params.talus");
  const rate = finiteValue(params?.rate, 0.35, 0, 1, "thermal-erosion.params.rate");
  const work = source.cells * iterations * CARDINAL_DIRECTIONS.length;
  preflightWork(budget, "cells", work, "thermal-erosion");
  preflightWork(budget, "iterations", iterations, "thermal-erosion");
  const plan = memoryPlan(maxMemoryBytes, "thermal-erosion", {
    inputSnapshotBytes: source.cells * Float64Array.BYTES_PER_ELEMENT,
    workingFieldBytes: source.cells * Float64Array.BYTES_PER_ELEMENT * 2,
    outputDataBytes: source.cells * Float32Array.BYTES_PER_ELEMENT,
    metadataSnapshotBytes: METADATA_SNAPSHOT_BYTES
  });
  consumeWork(budget, "cells", work, "thermal-erosion");
  consumeWork(budget, "iterations", iterations, "thermal-erosion");
  let current = Float64Array.from(source.data, Number);
  let next = new Float64Array(source.cells);
  let transferCount = 0;
  let totalTransfer = 0;
  for (let iteration = 0; iteration < iterations; iteration++) {
    next.set(current);
    for (let y = 0; y < source.height; y++) for (let x = 0; x < source.width; x++) {
      const index = y * source.width + x;
      let target = -1;
      let largestDrop = talus;
      for (const direction of CARDINAL_DIRECTIONS) {
        const neighborX = x + direction.dx, neighborY = y + direction.dy;
        if (neighborX < 0 || neighborY < 0 || neighborX >= source.width || neighborY >= source.height) continue;
        const neighborIndex = neighborY * source.width + neighborX;
        const drop = current[index] - current[neighborIndex];
        if (drop > largestDrop) {
          largestDrop = drop;
          target = neighborIndex;
        }
      }
      if (target >= 0) {
        const transfer = Math.min(largestDrop * rate, largestDrop - talus);
        next[index] -= transfer;
        next[target] += transfer;
        transferCount += 1;
        totalTransfer += transfer;
      }
    }
    const swap = current;
    current = next;
    next = swap;
  }
  const output = Float32Array.from(current, Number);
  return { field: outputGrid("thermal-erosion", source.bounds, output, plan, outputMetadata("thermal-erosion", "canonical-window", plan, {
    erosionRule: "synchronous-cardinal-talus-transfer",
    iterations,
    talus,
    rate,
    transferCount,
    totalTransfer,
    estimatedCellUpdates: work,
    neighborEvaluations: work
  })) };
}

function runHydraulicErosion({ inputs, params, budget, maxMemoryBytes, maxOutputCells }) {
  assertAllowedParams(params, ["steps", "rain", "evaporation", "erosionRate", "capacity", "flowRate", "depositRate"], "hydraulic-erosion.params");
  const source = scalarFieldInput(inputs.field, "hydraulic-erosion.field", { maxOutputCells });
  const steps = integerValue(params?.steps, 8, 1, 32, "hydraulic-erosion.params.steps");
  const rain = finiteValue(params?.rain, 0.02, 0, 1, "hydraulic-erosion.params.rain");
  const evaporation = finiteValue(params?.evaporation, 0.08, 0, 1, "hydraulic-erosion.params.evaporation");
  const erosionRate = finiteValue(params?.erosionRate, 0.08, 0, 1, "hydraulic-erosion.params.erosionRate");
  const capacityScale = finiteValue(params?.capacity, 0.5, 0, 4, "hydraulic-erosion.params.capacity");
  const flowRate = finiteValue(params?.flowRate, 0.25, 0, 1, "hydraulic-erosion.params.flowRate");
  const depositRate = finiteValue(params?.depositRate, 0.25, 0, 1, "hydraulic-erosion.params.depositRate");
  const work = source.cells * steps * CARDINAL_DIRECTIONS.length;
  preflightWork(budget, "cells", work, "hydraulic-erosion");
  preflightWork(budget, "steps", steps, "hydraulic-erosion");
  const plan = memoryPlan(maxMemoryBytes, "hydraulic-erosion", {
    inputSnapshotBytes: source.cells * Float64Array.BYTES_PER_ELEMENT,
    heightWorkingBytes: source.cells * Float64Array.BYTES_PER_ELEMENT * 2,
    waterWorkingBytes: source.cells * Float64Array.BYTES_PER_ELEMENT * 2,
    sedimentWorkingBytes: source.cells * Float64Array.BYTES_PER_ELEMENT * 2,
    neighborScratchBytes: CARDINAL_DIRECTIONS.length * 16,
    outputDataBytes: source.cells * Float32Array.BYTES_PER_ELEMENT,
    metadataSnapshotBytes: METADATA_SNAPSHOT_BYTES
  });
  consumeWork(budget, "cells", work, "hydraulic-erosion");
  consumeWork(budget, "steps", steps, "hydraulic-erosion");
  let height = Float64Array.from(source.data, Number);
  let nextHeight = new Float64Array(source.cells);
  let water = new Float64Array(source.cells);
  let nextWater = new Float64Array(source.cells);
  let sediment = new Float64Array(source.cells);
  let nextSediment = new Float64Array(source.cells);
  water.fill(rain);
  let flowEvents = 0;
  let erodedAmount = 0;
  let depositedAmount = 0;
  for (let step = 0; step < steps; step++) {
    nextHeight.set(height);
    nextWater.fill(0);
    nextSediment.fill(0);
    for (let y = 0; y < source.height; y++) for (let x = 0; x < source.width; x++) {
      const index = y * source.width + x;
      const oldWater = water[index];
      let localSediment = sediment[index];
      const capacity = oldWater * capacityScale;
      if (localSediment < capacity) {
        const erosion = Math.min(Math.max(0, height[index]), (capacity - localSediment) * erosionRate);
        nextHeight[index] -= erosion;
        localSediment += erosion;
        erodedAmount += erosion;
      } else if (localSediment > capacity) {
        const deposit = (localSediment - capacity) * depositRate;
        nextHeight[index] += deposit;
        localSediment -= deposit;
        depositedAmount += deposit;
      }
      const totalSurface = height[index] + oldWater;
      let totalDrop = 0;
      const lower = [];
      for (const direction of CARDINAL_DIRECTIONS) {
        const neighborX = x + direction.dx, neighborY = y + direction.dy;
        if (neighborX < 0 || neighborY < 0 || neighborX >= source.width || neighborY >= source.height) continue;
        const neighborIndex = neighborY * source.width + neighborX;
        const drop = totalSurface - (height[neighborIndex] + water[neighborIndex]);
        if (drop > 0) {
          totalDrop += drop;
          lower.push({ index: neighborIndex, drop });
        }
      }
      const flow = totalDrop > 0 ? Math.min(oldWater * flowRate, oldWater) : 0;
      const retainedWater = oldWater - flow;
      nextWater[index] += retainedWater;
      if (flow > 0) flowEvents += 1;
      let movedSediment = 0;
      for (const neighbor of lower) {
        const portion = flow * neighbor.drop / totalDrop;
        nextWater[neighbor.index] += portion;
        const sedimentPortion = oldWater > 0 ? localSediment * portion / oldWater : 0;
        nextSediment[neighbor.index] += sedimentPortion;
        movedSediment += sedimentPortion;
      }
      nextSediment[index] += localSediment - movedSediment;
    }
    for (let index = 0; index < source.cells; index++) nextWater[index] = nextWater[index] * (1 - evaporation) + rain;
    const heightSwap = height;
    height = nextHeight;
    nextHeight = heightSwap;
    const waterSwap = water;
    water = nextWater;
    nextWater = waterSwap;
    const sedimentSwap = sediment;
    sediment = nextSediment;
    nextSediment = sedimentSwap;
  }
  const output = Float32Array.from(height, Number);
  let finalWaterVolume = 0;
  let minimumWater = Number.POSITIVE_INFINITY;
  for (const value of water) {
    finalWaterVolume += value;
    if (value < minimumWater) minimumWater = value;
  }
  return { field: outputGrid("hydraulic-erosion", source.bounds, output, plan, outputMetadata("hydraulic-erosion", "canonical-window", plan, {
    erosionRule: "synchronous-cardinal-water-flow-capacity",
    steps,
    rain,
    evaporation,
    erosionRate,
    capacity: capacityScale,
    flowRate,
    depositRate,
    flowEvents,
    estimatedCellUpdates: work,
    neighborEvaluations: work,
    erodedAmount,
    depositedAmount,
    finalWaterVolume,
    minimumWater
  })) };
}

const FIELD_TERRAIN_EXECUTORS = Object.freeze({
  "value-noise": runValueNoise,
  "gradient-noise": runGradientNoise,
  "simplex-noise": runSimplexNoise,
  "worley-noise": runWorleyNoise,
  "fractal-brownian-motion": runFoundationalFractalBrownianMotion,
  "ridged-multifractal": runRidgedMultifractal,
  "domain-warp": runFoundationalDomainWarp,
  "diamond-square": runDiamondSquare,
  "midpoint-displacement": runMidpointDisplacement,
  "fault-formation": runFaultFormation,
  "thermal-erosion": runThermalErosion,
  "hydraulic-erosion": runHydraulicErosion
});

const GLOBAL_FIELD_BASE = {
  inputs: { bounds: "region-bounds" },
  outputs: { field: "scalar-field" },
  raw: true,
  playable: false,
  memoryPolicy: "bounded",
  maxMemoryBytes: MAX_MEMORY_BYTES,
  maxOutputCells: MAX_OUTPUT_CELLS
};

const FIELD_TERRAIN_DEFINITIONS = Object.freeze({
  "value-noise": Object.freeze({
    kind: "value-noise",
    ...GLOBAL_FIELD_BASE,
    costClass: "light",
    budget: { cells: MAX_OUTPUT_CELLS },
    params: { frequency: 0.08, amplitude: 1 },
    requiredHalo: 0,
    canonicalStrategy: "global-coordinate"
  }),
  "gradient-noise": Object.freeze({
    kind: "gradient-noise",
    ...GLOBAL_FIELD_BASE,
    costClass: "light",
    budget: { cells: MAX_OUTPUT_CELLS },
    params: { frequency: 0.08, amplitude: 1 },
    requiredHalo: 0,
    canonicalStrategy: "global-coordinate"
  }),
  "simplex-noise": Object.freeze({
    kind: "simplex-noise",
    ...GLOBAL_FIELD_BASE,
    costClass: "light",
    budget: { cells: MAX_OUTPUT_CELLS },
    params: { frequency: 0.08, amplitude: 1 },
    requiredHalo: 0,
    canonicalStrategy: "global-coordinate"
  }),
  "worley-noise": Object.freeze({
    kind: "worley-noise",
    ...GLOBAL_FIELD_BASE,
    costClass: "medium",
    budget: { evaluations: MAX_OUTPUT_CELLS },
    params: { frequency: 0.08, jitter: 0.85 },
    requiredHalo: 0,
    canonicalStrategy: "global-coordinate"
  }),
  "fractal-brownian-motion": Object.freeze({ ...FOUNDATIONAL_ALGORITHM_DEFINITIONS["fractal-brownian-motion"] }),
  "ridged-multifractal": Object.freeze({
    kind: "ridged-multifractal",
    ...GLOBAL_FIELD_BASE,
    costClass: "medium",
    budget: { evaluations: MAX_OUTPUT_CELLS, iterations: MAX_NOISE_OCTAVES },
    params: { octaves: 5, frequency: 0.035, lacunarity: 2, gain: 0.5, offset: 1, sharpness: 2 },
    requiredHalo: 0,
    canonicalStrategy: "global-coordinate"
  }),
  "domain-warp": Object.freeze({ ...FOUNDATIONAL_ALGORITHM_DEFINITIONS["domain-warp"] }),
  "diamond-square": Object.freeze({
    kind: "diamond-square",
    ...GLOBAL_FIELD_BASE,
    costClass: "medium",
    budget: { iterations: MAX_OUTPUT_CELLS },
    params: { roughness: 0.55, displacement: 0.5 },
    requiredHalo: 0,
    canonicalStrategy: "finite-single-window"
  }),
  "midpoint-displacement": Object.freeze({
    kind: "midpoint-displacement",
    ...GLOBAL_FIELD_BASE,
    costClass: "medium",
    budget: { iterations: MAX_OUTPUT_CELLS },
    params: { roughness: 0.6, displacement: 0.5 },
    requiredHalo: 0,
    canonicalStrategy: "finite-single-window"
  }),
  "fault-formation": Object.freeze({
    kind: "fault-formation",
    ...GLOBAL_FIELD_BASE,
    costClass: "medium",
    budget: { evaluations: MAX_OUTPUT_CELLS, iterations: 128 },
    params: { iterations: 16, displacement: 0.08, decay: 0.9 },
    requiredHalo: 0,
    canonicalStrategy: "finite-single-window"
  }),
  "thermal-erosion": Object.freeze({
    kind: "thermal-erosion",
    inputs: { field: "scalar-field" },
    outputs: { field: "scalar-field" },
    raw: true,
    playable: false,
    costClass: "heavy",
    budget: { cells: MAX_OUTPUT_CELLS, iterations: 32 },
    params: { iterations: 4, talus: 0.04, rate: 0.35 },
    requiredHalo: 4,
    requiredHaloPolicy: { kind: "parameter-integer", param: "iterations", minimum: 1, maximum: 32 },
    canonicalStrategy: "canonical-window",
    memoryPolicy: "bounded",
    maxMemoryBytes: MAX_MEMORY_BYTES,
    maxOutputCells: MAX_OUTPUT_CELLS
  }),
  "hydraulic-erosion": Object.freeze({
    kind: "hydraulic-erosion",
    inputs: { field: "scalar-field" },
    outputs: { field: "scalar-field" },
    raw: true,
    playable: false,
    costClass: "heavy",
    budget: { cells: MAX_OUTPUT_CELLS, steps: 32 },
    params: { steps: 8, rain: 0.02, evaporation: 0.08, erosionRate: 0.08, capacity: 0.5, flowRate: 0.25, depositRate: 0.25 },
    requiredHalo: 8,
    requiredHaloPolicy: { kind: "parameter-integer", param: "steps", minimum: 1, maximum: 32 },
    canonicalStrategy: "canonical-window",
    memoryPolicy: "bounded",
    maxMemoryBytes: MAX_MEMORY_BYTES,
    maxOutputCells: MAX_OUTPUT_CELLS
  })
});

export const FIELD_TERRAIN_ALGORITHM_DEFINITIONS = FIELD_TERRAIN_DEFINITIONS;
export const E5_ALGORITHM_DEFINITIONS = FIELD_TERRAIN_DEFINITIONS;

export function isFieldTerrainAlgorithmKind(kind) {
  return FIELD_TERRAIN_KIND_SET.has(kind);
}

export function registerFieldTerrainAlgorithmKernels(registry) {
  if (!registry || typeof registry.register !== "function") throw new Error("AlgorithmKernelRegistryが必要です");
  for (const kind of FIELD_TERRAIN_ALGORITHM_KINDS) {
    registry.register(FIELD_TERRAIN_ALGORITHM_DEFINITIONS[kind], FIELD_TERRAIN_EXECUTORS[kind]);
  }
  return registry;
}

export const registerE5AlgorithmKernels = registerFieldTerrainAlgorithmKernels;

export function createFieldTerrainAlgorithmKernelRegistry() {
  return registerFieldTerrainAlgorithmKernels(createAlgorithmKernelRegistry()).freeze();
}

export const createE5AlgorithmKernelRegistry = createFieldTerrainAlgorithmKernelRegistry;
export const createE5FieldTerrainAlgorithmKernelRegistry = createFieldTerrainAlgorithmKernelRegistry;

export function executeFieldTerrainAlgorithm(kind, inputs, options = {}) {
  if (!FIELD_TERRAIN_KIND_SET.has(kind)) throw new Error("E5で未登録のAlgorithm kindです: " + String(kind));
  const registry = options.registry || createFieldTerrainAlgorithmKernelRegistry();
  return executeAlgorithmKernel(kind, inputs, { ...options, registry });
}

export const executeE5Algorithm = executeFieldTerrainAlgorithm;
export const executeE5FieldTerrainAlgorithm = executeFieldTerrainAlgorithm;

export function fieldTerrainAlgorithmDefinition(kind) {
  if (!FIELD_TERRAIN_KIND_SET.has(kind)) throw new Error("E5で未登録のAlgorithm kindです: " + String(kind));
  return FIELD_TERRAIN_ALGORITHM_DEFINITIONS[kind];
}

export const e5AlgorithmDefinition = fieldTerrainAlgorithmDefinition;

export function fieldTerrainAlgorithmKindCount() {
  return FIELD_TERRAIN_ALGORITHM_KINDS.length;
}

export const e5AlgorithmKindCount = fieldTerrainAlgorithmKindCount;

export function fieldTerrainAlgorithmCatalogSubset() {
  return Object.freeze(FIELD_TERRAIN_ALGORITHM_KINDS.map(kind => ({
    kind,
    definition: FIELD_TERRAIN_ALGORITHM_DEFINITIONS[kind]
  })));
}

if (!FIELD_TERRAIN_ALGORITHM_KINDS.every(kind => WORLDGEN45_ALGORITHM_KINDS.includes(kind))) {
  throw new Error("E5 Algorithm kindがWorldGen 4.5 catalogにありません");
}
