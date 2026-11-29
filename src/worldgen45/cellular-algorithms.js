import { MOD3_LIMITS } from "../mods3/constants.js";
import { combineSeed } from "../mods3/hash.js";
import {
  createAlgorithmKernelRegistry,
  normalizeKernelFiniteParameter as finiteParameter,
  normalizeKernelIntegerParameter as integerParameter
} from "./algorithm-kernel-registry.js";
import { executeAlgorithmKernel } from "./algorithm-kernel-runtime.js";
import { normalizeWorldgen45Bounds } from "./canonical-window.js";
import { clamp01, hashUnit } from "./procedural-noise.js";
import {
  FOUNDATIONAL_ALGORITHM_DEFINITIONS,
  runFoundationalCaveCellularAutomata
} from "./foundational-algorithms.js";
import { createTypedValue } from "./types.js";

const MAX_MEMORY_BYTES = 64 * 1024 * 1024;
const MAX_OUTPUT_CELLS = MOD3_LIMITS.worldgen45.maxOutputCells;
const METADATA_SNAPSHOT_BYTES = 32_768;

export const CELLULAR_ALGORITHM_KINDS = Object.freeze([
  "cave-cellular-automata",
  "multi-state-cellular-automata",
  "majority-cellular-automata",
  "morphological-growth",
  "diffusion-limited-aggregation",
  "reaction-diffusion"
]);
export const E3_ALGORITHM_KINDS = CELLULAR_ALGORITHM_KINDS;
const CELLULAR_KIND_SET = new Set(CELLULAR_ALGORITHM_KINDS);

const CELLULAR_EXECUTORS = Object.freeze({
  "cave-cellular-automata": runFoundationalCaveCellularAutomata,
  "multi-state-cellular-automata": runMultiStateCellularAutomata,
  "majority-cellular-automata": runMajorityCellularAutomata,
  "morphological-growth": runMorphologicalGrowth,
  "diffusion-limited-aggregation": runDiffusionLimitedAggregation,
  "reaction-diffusion": runReactionDiffusion
});

export const CELLULAR_ALGORITHM_DEFINITIONS = Object.freeze({
  "cave-cellular-automata": FOUNDATIONAL_ALGORITHM_DEFINITIONS["cave-cellular-automata"],
  "multi-state-cellular-automata": Object.freeze({
    kind: "multi-state-cellular-automata",
    inputs: { domain: "tile-domain" },
    outputs: { field: "categorical-field" },
    raw: true,
    playable: false,
    costClass: "heavy",
    budget: { iterations: 256 },
    params: { states: 4, iterations: 6, transitionThreshold: 1 },
    requiredHalo: 6,
    requiredHaloPolicy: { kind: "parameter-integer", param: "iterations", minimum: 1, maximum: 256 },
    canonicalStrategy: "canonical-window",
    memoryPolicy: "bounded",
    maxMemoryBytes: MAX_MEMORY_BYTES,
    maxOutputCells: MAX_OUTPUT_CELLS
  }),
  "majority-cellular-automata": Object.freeze({
    kind: "majority-cellular-automata",
    inputs: { domain: "tile-domain" },
    outputs: { mask: "binary-mask" },
    raw: true,
    playable: false,
    costClass: "light",
    budget: { iterations: 256 },
    params: { iterations: 3, wallChance: 0.5 },
    requiredHalo: 3,
    requiredHaloPolicy: { kind: "parameter-integer", param: "iterations", minimum: 1, maximum: 256 },
    canonicalStrategy: "canonical-window",
    memoryPolicy: "bounded",
    maxMemoryBytes: MAX_MEMORY_BYTES,
    maxOutputCells: MAX_OUTPUT_CELLS
  }),
  "morphological-growth": Object.freeze({
    kind: "morphological-growth",
    inputs: { mask: "binary-mask" },
    outputs: { mask: "binary-mask" },
    raw: true,
    playable: false,
    costClass: "light",
    budget: { iterations: 256 },
    params: { operation: "dilate", iterations: 2 },
    requiredHalo: 2,
    requiredHaloPolicy: { kind: "parameter-integer", param: "iterations", minimum: 1, maximum: 256 },
    canonicalStrategy: "canonical-window",
    memoryPolicy: "bounded",
    maxMemoryBytes: MAX_MEMORY_BYTES,
    maxOutputCells: MAX_OUTPUT_CELLS
  }),
  "diffusion-limited-aggregation": Object.freeze({
    kind: "diffusion-limited-aggregation",
    inputs: { bounds: "region-bounds" },
    outputs: { mask: "binary-mask" },
    raw: true,
    playable: false,
    costClass: "heavy",
    budget: { steps: 1_000_000 },
    requiredHalo: 0,
    params: { stickNeighbors: 8 },
    canonicalStrategy: "finite-single-window",
    memoryPolicy: "bounded",
    maxMemoryBytes: MAX_MEMORY_BYTES,
    maxOutputCells: MAX_OUTPUT_CELLS
  }),
  "reaction-diffusion": Object.freeze({
    kind: "reaction-diffusion",
    inputs: { bounds: "region-bounds" },
    outputs: { field: "categorical-field" },
    raw: true,
    playable: false,
    costClass: "heavy",
    budget: { steps: 256 },
    params: { steps: 12, feed: 0.055, kill: 0.062, diffusionU: 1, diffusionV: 0.5, timeStep: 1, seedThreshold: 0.96 },
    requiredHalo: 12,
    requiredHaloPolicy: { kind: "parameter-integer", param: "steps", minimum: 1, maximum: 256 },
    canonicalStrategy: "canonical-window",
    memoryPolicy: "bounded",
    maxMemoryBytes: MAX_MEMORY_BYTES,
    maxOutputCells: MAX_OUTPUT_CELLS
  })
});
export const E3_ALGORITHM_DEFINITIONS = CELLULAR_ALGORITHM_DEFINITIONS;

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

function outputGridBounds(value, path) {
  const payload = value?.value;
  if (!payload || typeof payload !== "object") throw new Error(`${path}にはgrid payloadが必要です`);
  const bounds = normalizeWorldgen45Bounds(payload.bounds, `${path}.bounds`);
  const width = payload.width === undefined ? bounds.width : Number(payload.width);
  const height = payload.height === undefined ? bounds.height : Number(payload.height);
  if (!Number.isInteger(width) || !Number.isInteger(height)
    || width !== bounds.width || height !== bounds.height) {
    throw new Error(`${path}.width/heightがboundsと一致しません`);
  }
  return Object.freeze({ bounds, width, height, cells: width * height });
}

function gridInput(value, path, expectedType, { maxOutputCells, allowMissingData = false } = {}) {
  if (!value || value.type !== expectedType) throw new Error(`${path}には${expectedType}のtyped valueが必要です`);
  const grid = outputGridBounds(value, path);
  if (grid.cells > maxOutputCells) throw new Error(`${path}のcell数が上限を超えています: ${grid.cells} > ${maxOutputCells}`);
  const rawData = value.value.data;
  if (rawData === undefined && !allowMissingData) throw new Error(`${path}.dataが必要です`);
  if (rawData !== undefined && (!rawData || typeof rawData.length !== "number" || rawData.length !== grid.cells)) {
    throw new Error(`${path}.dataがboundsと一致しません`);
  }
  return Object.freeze({ ...grid, data: rawData });
}

function boundsInput(inputs, path = "cellular.bounds") {
  const value = inputs?.bounds;
  if (!value || value.type !== "region-bounds") throw new Error(`${path}にはregion-boundsのtyped valueが必要です`);
  return normalizeWorldgen45Bounds(value.value, `$${path}`);
}

function executionLimits(invocation, bounds, memoryBreakdown, path) {
  const outputCells = bounds.width * bounds.height;
  const maxOutputCells = Number(invocation.maxOutputCells ?? MAX_OUTPUT_CELLS);
  const maxMemoryBytes = Number(invocation.maxMemoryBytes ?? MAX_MEMORY_BYTES);
  if (!Number.isInteger(maxOutputCells) || maxOutputCells < 1) throw new Error(`${path}.maxOutputCellsが不正です`);
  if (!Number.isInteger(maxMemoryBytes) || maxMemoryBytes < 1) throw new Error(`${path}.maxMemoryBytesが不正です`);
  if (outputCells > maxOutputCells) throw new Error(`${path}の出力セル数が上限を超えています: ${outputCells} > ${maxOutputCells}`);
  const normalizedBreakdown = {};
  for (const [key, value] of Object.entries(memoryBreakdown)) {
    if (!Number.isInteger(value) || value < 0) throw new Error(`${path}.memoryBreakdown.${key}が不正です`);
    normalizedBreakdown[key] = value;
  }
  const memoryEstimateBytes = Object.values(normalizedBreakdown).reduce((sum, value) => sum + value, 0);
  if (memoryEstimateBytes > maxMemoryBytes) {
    throw new Error(`${path}の内部memoryがmaxMemoryBytesを超えています: ${memoryEstimateBytes} > ${maxMemoryBytes}`);
  }
  return Object.freeze({
    outputCells,
    maxOutputCells,
    maxMemoryBytes,
    memoryEstimateBytes,
    memoryBreakdown: Object.freeze(normalizedBreakdown)
  });
}

function globalAlgorithmSeed(context, kind) {
  return combineSeed(
    context?.worldSeed ?? 0,
    context?.regionSeed ?? 0,
    context?.pipelineSeed ?? 0,
    context?.definitionHash ?? "",
    context?.nodeId ?? "",
    kind
  );
}

function gridIndex(grid, x, y) {
  return (y - grid.bounds.y) * grid.width + x - grid.bounds.x;
}

function inGrid(grid, x, y) {
  return x >= grid.bounds.x && y >= grid.bounds.y
    && x < grid.bounds.x + grid.width && y < grid.bounds.y + grid.height;
}

function neighborCount(grid, data, x, y, predicate) {
  let count = 0;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (dx === 0 && dy === 0) continue;
    const nx = x + dx;
    const ny = y + dy;
    if (inGrid(grid, nx, ny) && predicate(data[gridIndex(grid, nx, ny)])) count += 1;
  }
  return count;
}

function binaryInitialData(grid, rawData, seed, salt, threshold = 0.5, path = "grid") {
  const data = new Uint8Array(grid.cells);
  for (let index = 0; index < grid.cells; index++) {
    const value = rawData?.[index];
    if (value === undefined || Number(value) < 0) {
      const x = grid.bounds.x + index % grid.width;
      const y = grid.bounds.y + Math.floor(index / grid.width);
      data[index] = hashUnit(seed, x, y, salt) >= threshold ? 1 : 0;
    } else if (Number(value) === 0 || Number(value) === 1) {
      data[index] = Number(value);
    } else {
      throw new Error(`${path}.dataは0・1または負のunknown値が必要です`);
    }
  }
  return data;
}

function multiStateInitialData(grid, rawData, states, seed, path = "multi-state-cellular-automata.domain") {
  const data = new Uint8Array(grid.cells);
  for (let index = 0; index < grid.cells; index++) {
    const value = rawData?.[index];
    if (value === undefined || Number(value) < 0) {
      const x = grid.bounds.x + index % grid.width;
      const y = grid.bounds.y + Math.floor(index / grid.width);
      data[index] = Math.min(states - 1, Math.floor(hashUnit(seed, x, y, "multi-state-initial") * states));
    } else if (Number.isInteger(Number(value)) && Number(value) >= 0 && Number(value) < states) {
      data[index] = Number(value);
    } else {
      throw new Error(`${path}.dataは0〜${states - 1}の状態または負のunknown値が必要です`);
    }
  }
  return data;
}

function gridValue(type, grid, data, metadata = {}) {
  return createTypedValue(type, {
    canonicalStrategy: "canonical-window",
    ...metadata,
    bounds: grid.bounds,
    width: grid.width,
    height: grid.height,
    data
  });
}

function cellularMemory(cells, auxiliaryBytes = 0) {
  return {
    currentStateBytes: cells,
    nextStateBytes: cells,
    outputSnapshotBytes: cells,
    auxiliaryStateBytes: auxiliaryBytes,
    metadataSnapshotBytes: METADATA_SNAPSHOT_BYTES
  };
}

function runMultiStateCellularAutomata({ inputs, params, budget, context, maxMemoryBytes, maxOutputCells }) {
  assertAllowedParams(params, ["states", "iterations", "transitionThreshold"], "multi-state-cellular-automata.params");
  const source = gridInput(inputs.domain, "multi-state-cellular-automata.domain", "tile-domain", {
    maxOutputCells,
    allowMissingData: true
  });
  const states = integerParameter(params?.states, 4, 2, 16, "multi-state-cellular-automata.params.states");
  const iterations = integerParameter(params?.iterations, 6, 1, 256, "multi-state-cellular-automata.params.iterations");
  const transitionThreshold = integerParameter(
    params?.transitionThreshold,
    1,
    1,
    8,
    "multi-state-cellular-automata.params.transitionThreshold"
  );
  const limits = executionLimits(
    { maxMemoryBytes, maxOutputCells },
    source,
    cellularMemory(source.cells, states * Uint32Array.BYTES_PER_ELEMENT),
    "multi-state-cellular-automata"
  );
  let data = multiStateInitialData(
    source,
    source.data,
    states,
    globalAlgorithmSeed(context, "multi-state-cellular-automata")
  );
  let transitionCount = 0;
  for (let step = 0; step < iterations; step++) {
    budget.consume("iterations");
    budget.consume("cells", source.cells);
    const next = new Uint8Array(source.cells);
    for (let y = source.bounds.y; y < source.bounds.y + source.height; y++) {
      for (let x = source.bounds.x; x < source.bounds.x + source.width; x++) {
        const index = gridIndex(source, x, y);
        const current = data[index];
        const successor = (current + 1) % states;
        const matchingNeighbors = neighborCount(source, data, x, y, value => value === successor);
        next[index] = matchingNeighbors >= transitionThreshold ? successor : current;
        if (next[index] !== current) transitionCount += 1;
      }
    }
    data = next;
  }
  const stateCounts = Array.from({ length: states }, () => 0);
  for (const value of data) stateCounts[value] += 1;
  return {
    field: gridValue("categorical-field", source, data, {
      algorithm: "multi-state-cellular-automata",
      transitionRule: "cyclic-successor-neighbor-threshold",
      states,
      iterations,
      transitionThreshold,
      transitionCount,
      stateCounts,
      memoryEstimateBytes: limits.memoryEstimateBytes,
      memoryBreakdown: limits.memoryBreakdown
    })
  };
}

function runMajorityCellularAutomata({ inputs, params, budget, context, maxMemoryBytes, maxOutputCells }) {
  assertAllowedParams(params, ["iterations", "wallChance"], "majority-cellular-automata.params");
  const source = gridInput(inputs.domain, "majority-cellular-automata.domain", "tile-domain", {
    maxOutputCells,
    allowMissingData: true
  });
  const iterations = integerParameter(params?.iterations, 3, 1, 256, "majority-cellular-automata.params.iterations");
  const wallChance = finiteParameter(params?.wallChance, 0.5, 0, 1, "majority-cellular-automata.params.wallChance");
  const limits = executionLimits(
    { maxMemoryBytes, maxOutputCells },
    source,
    cellularMemory(source.cells),
    "majority-cellular-automata"
  );
  let data = binaryInitialData(
    source,
    source.data,
    globalAlgorithmSeed(context, "majority-cellular-automata"),
    "majority-initial",
    wallChance,
    "majority-cellular-automata.domain"
  );
  let tieCount = 0;
  let flipCount = 0;
  for (let step = 0; step < iterations; step++) {
    budget.consume("iterations");
    budget.consume("cells", source.cells);
    const next = new Uint8Array(source.cells);
    for (let y = source.bounds.y; y < source.bounds.y + source.height; y++) {
      for (let x = source.bounds.x; x < source.bounds.x + source.width; x++) {
        const index = gridIndex(source, x, y);
        const current = data[index];
        const ones = neighborCount(source, data, x, y, value => value === 1);
        next[index] = ones > 4 ? 1 : ones < 4 ? 0 : current;
        if (ones === 4) tieCount += 1;
        if (next[index] !== current) flipCount += 1;
      }
    }
    data = next;
  }
  return {
    mask: gridValue("binary-mask", source, data, {
      algorithm: "majority-cellular-automata",
      transitionRule: "strict-moore-majority-with-tie-retention",
      iterations,
      wallChance,
      tieCount,
      flipCount,
      memoryEstimateBytes: limits.memoryEstimateBytes,
      memoryBreakdown: limits.memoryBreakdown
    })
  };
}

function runMorphologicalGrowth({ inputs, params, budget, context: _context, maxMemoryBytes, maxOutputCells }) {
  assertAllowedParams(params, ["operation", "iterations"], "morphological-growth.params");
  const source = gridInput(inputs.mask, "morphological-growth.mask", "binary-mask", {
    maxOutputCells,
    allowMissingData: false
  });
  const rawOperation = params?.operation ?? "dilate";
  const operationAliases = {
    dilate: "dilate",
    dilation: "dilate",
    erode: "erode",
    erosion: "erode"
  };
  const operation = operationAliases[String(rawOperation)];
  if (!operation) throw new Error("morphological-growth.params.operationはdilateまたはerodeが必要です");
  const iterations = integerParameter(params?.iterations, 2, 1, 256, "morphological-growth.params.iterations");
  const limits = executionLimits(
    { maxMemoryBytes, maxOutputCells },
    source,
    cellularMemory(source.cells),
    "morphological-growth"
  );
  let data = binaryInitialData(source, source.data, 0, "morphological-input", 1, "morphological-growth.mask");
  let changedCells = 0;
  for (let step = 0; step < iterations; step++) {
    budget.consume("iterations");
    budget.consume("cells", source.cells);
    const next = new Uint8Array(source.cells);
    for (let y = source.bounds.y; y < source.bounds.y + source.height; y++) {
      for (let x = source.bounds.x; x < source.bounds.x + source.width; x++) {
        const index = gridIndex(source, x, y);
        let value = operation === "erode" ? 1 : 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          const active = inGrid(source, nx, ny) && data[gridIndex(source, nx, ny)] === 1;
          if (operation === "erode") value = value && active ? 1 : 0;
          else value = value || active ? 1 : 0;
        }
        next[index] = value;
        if (next[index] !== data[index]) changedCells += 1;
      }
    }
    data = next;
  }
  const activeCells = data.reduce((sum, value) => sum + value, 0);
  return {
    mask: gridValue("binary-mask", source, data, {
      algorithm: "morphological-growth",
      transitionRule: operation === "dilate" ? "moore-dilation" : "moore-erosion",
      operation,
      iterations,
      changedCells,
      activeCells,
      memoryEstimateBytes: limits.memoryEstimateBytes,
      memoryBreakdown: limits.memoryBreakdown
    })
  };
}

const CARDINAL_DIRECTIONS = Object.freeze([
  Object.freeze({ dx: 1, dy: 0 }),
  Object.freeze({ dx: -1, dy: 0 }),
  Object.freeze({ dx: 0, dy: 1 }),
  Object.freeze({ dx: 0, dy: -1 })
]);
const MOORE_DIRECTIONS = Object.freeze([
  ...CARDINAL_DIRECTIONS,
  Object.freeze({ dx: 1, dy: 1 }),
  Object.freeze({ dx: 1, dy: -1 }),
  Object.freeze({ dx: -1, dy: 1 }),
  Object.freeze({ dx: -1, dy: -1 })
]);
const DIAGONAL_DIRECTIONS = Object.freeze(MOORE_DIRECTIONS.slice(4));

function boundaryIndices(bounds) {
  const count = bounds.width === 1
    ? bounds.height
    : bounds.height === 1
      ? bounds.width
      : bounds.width * 2 + (bounds.height - 2) * 2;
  const values = new Uint32Array(count);
  let cursor = 0;
  for (let y = bounds.y; y < bounds.y + bounds.height; y++) {
    for (let x = bounds.x; x < bounds.x + bounds.width; x++) {
      if (x === bounds.x || y === bounds.y || x === bounds.x + bounds.width - 1 || y === bounds.y + bounds.height - 1) {
        values[cursor++] = (y - bounds.y) * bounds.width + x - bounds.x;
      }
    }
  }
  return values;
}

function hasAggregateNeighbor(aggregate, bounds, width, x, y, directions) {
  for (const direction of directions) {
    const nx = x + direction.dx;
    const ny = y + direction.dy;
    if (nx < bounds.x || ny < bounds.y || nx >= bounds.x + bounds.width || ny >= bounds.y + bounds.height) continue;
    if (aggregate[(ny - bounds.y) * width + nx - bounds.x]) return true;
  }
  return false;
}

function chooseDirection(random, directions) {
  return directions[Math.min(directions.length - 1, Math.floor(random() * directions.length))];
}

function runDiffusionLimitedAggregation({ inputs, params, random, budget, maxMemoryBytes, maxOutputCells }) {
  assertAllowedParams(params, ["particles", "maxParticles", "maxWalkSteps", "seedX", "seedY", "stickNeighbors"], "diffusion-limited-aggregation.params");
  const bounds = boundsInput(inputs, "diffusion-limited-aggregation.bounds");
  const cells = bounds.width * bounds.height;
  const requestedParticles = params?.particles ?? params?.maxParticles;
  const particles = integerParameter(
    requestedParticles,
    Math.min(96, Math.max(1, cells - 1)),
    1,
    Math.min(4096, cells),
    "diffusion-limited-aggregation.params.particles"
  );
  const maxWalkSteps = integerParameter(
    params?.maxWalkSteps,
    Math.max(16, Math.min(4096, cells * 4)),
    1,
    100_000,
    "diffusion-limited-aggregation.params.maxWalkSteps"
  );
  const stickNeighbors = integerParameter(
    params?.stickNeighbors,
    8,
    4,
    8,
    "diffusion-limited-aggregation.params.stickNeighbors"
  );
  if (stickNeighbors !== 4 && stickNeighbors !== 8) throw new Error("diffusion-limited-aggregation.params.stickNeighborsは4または8が必要です");
  const seedX = integerParameter(
    params?.seedX,
    bounds.x + Math.floor((bounds.width - 1) / 2),
    bounds.x,
    bounds.x + bounds.width - 1,
    "diffusion-limited-aggregation.params.seedX"
  );
  const seedY = integerParameter(
    params?.seedY,
    bounds.y + Math.floor((bounds.height - 1) / 2),
    bounds.y,
    bounds.y + bounds.height - 1,
    "diffusion-limited-aggregation.params.seedY"
  );
  const perimeter = boundaryIndices(bounds);
  const limits = executionLimits(
    { maxMemoryBytes, maxOutputCells },
    bounds,
    {
      aggregateBytes: cells,
      boundaryIndexBytes: perimeter.byteLength,
      outputSnapshotBytes: cells,
      particleStateBytes: particles * 16,
      metadataSnapshotBytes: METADATA_SNAPSHOT_BYTES
    },
    "diffusion-limited-aggregation"
  );
  const aggregate = new Uint8Array(cells);
  const seedIndex = (seedY - bounds.y) * bounds.width + seedX - bounds.x;
  aggregate[seedIndex] = 1;
  const directions = stickNeighbors === 4 ? CARDINAL_DIRECTIONS : MOORE_DIRECTIONS;
  let attachedParticles = 0;
  let rejectedParticles = 0;
  let launchProbes = 0;
  let totalWalkSteps = 0;
  let maxObservedWalk = 0;
  let boundaryBounces = 0;
  for (let particle = 0; particle < particles; particle++) {
    const start = Math.min(perimeter.length - 1, Math.floor(random() * perimeter.length));
    let launchIndex = -1;
    for (let offset = 0; offset < perimeter.length; offset++) {
      budget.consume("steps");
      launchProbes += 1;
      const candidate = perimeter[(start + offset) % perimeter.length];
      if (!aggregate[candidate]) {
        launchIndex = candidate;
        break;
      }
    }
    if (launchIndex < 0) {
      rejectedParticles += particles - particle;
      break;
    }
    let x = bounds.x + launchIndex % bounds.width;
    let y = bounds.y + Math.floor(launchIndex / bounds.width);
    let attached = false;
    let walkSteps = 0;
    for (; walkSteps < maxWalkSteps; walkSteps++) {
      if (hasAggregateNeighbor(aggregate, bounds, bounds.width, x, y, directions)) {
        aggregate[(y - bounds.y) * bounds.width + x - bounds.x] = 1;
        attached = true;
        break;
      }
      budget.consume("steps");
      totalWalkSteps += 1;
      const direction = chooseDirection(random, CARDINAL_DIRECTIONS);
      const nextX = x + direction.dx;
      const nextY = y + direction.dy;
      if (nextX < bounds.x || nextY < bounds.y || nextX >= bounds.x + bounds.width || nextY >= bounds.y + bounds.height) {
        boundaryBounces += 1;
        continue;
      }
      const nextIndex = (nextY - bounds.y) * bounds.width + nextX - bounds.x;
      if (!aggregate[nextIndex]) {
        x = nextX;
        y = nextY;
      }
    }
    if (!attached && hasAggregateNeighbor(aggregate, bounds, bounds.width, x, y, directions)) {
      aggregate[(y - bounds.y) * bounds.width + x - bounds.x] = 1;
      attached = true;
    }
    maxObservedWalk = Math.max(maxObservedWalk, walkSteps);
    if (attached) attachedParticles += 1;
    else rejectedParticles += 1;
  }
  return {
    mask: gridValue("binary-mask", { bounds, width: bounds.width, height: bounds.height }, aggregate, {
      algorithm: "diffusion-limited-aggregation",
      canonicalStrategy: "finite-single-window",
      transitionRule: "boundary-launched-random-walk-sticks-to-aggregate",
      seed: { x: seedX, y: seedY },
      requestedParticles: particles,
      attachedParticles,
      rejectedParticles,
      activeCells: 1 + attachedParticles,
      launchProbes,
      maxWalkSteps,
      totalWalkSteps,
      maxObservedWalk,
      boundaryBounces,
      stickNeighbors,
      memoryEstimateBytes: limits.memoryEstimateBytes,
      memoryBreakdown: limits.memoryBreakdown
    })
  };
}

function reactionStateAt(data, bounds, width, x, y) {
  const clampedX = Math.max(bounds.x, Math.min(bounds.x + bounds.width - 1, x));
  const clampedY = Math.max(bounds.y, Math.min(bounds.y + bounds.height - 1, y));
  return data[(clampedY - bounds.y) * width + clampedX - bounds.x];
}

function reactionLaplacian(data, bounds, width, x, y) {
  const center = reactionStateAt(data, bounds, width, x, y);
  const cardinal = CARDINAL_DIRECTIONS.reduce(
    (sum, direction) => sum + reactionStateAt(data, bounds, width, x + direction.dx, y + direction.dy),
    0
  );
  const diagonal = DIAGONAL_DIRECTIONS.reduce(
    (sum, direction) => sum + reactionStateAt(data, bounds, width, x + direction.dx, y + direction.dy),
    0
  );
  return -center + cardinal * 0.2 + diagonal * 0.05;
}

function runReactionDiffusion({ inputs, params, budget, context, maxMemoryBytes, maxOutputCells }) {
  assertAllowedParams(params, [
    "steps", "feed", "kill", "diffusionU", "diffusionV", "timeStep", "seedThreshold"
  ], "reaction-diffusion.params");
  const bounds = boundsInput(inputs, "reaction-diffusion.bounds");
  const cells = bounds.width * bounds.height;
  const steps = integerParameter(params?.steps, 12, 1, 256, "reaction-diffusion.params.steps");
  const feed = finiteParameter(params?.feed, 0.055, 0, 1, "reaction-diffusion.params.feed");
  const kill = finiteParameter(params?.kill, 0.062, 0, 1, "reaction-diffusion.params.kill");
  const diffusionU = finiteParameter(params?.diffusionU, 1, 0, 2, "reaction-diffusion.params.diffusionU");
  const diffusionV = finiteParameter(params?.diffusionV, 0.5, 0, 2, "reaction-diffusion.params.diffusionV");
  const timeStep = finiteParameter(params?.timeStep, 1, 0.001, 2, "reaction-diffusion.params.timeStep");
  const seedThreshold = finiteParameter(params?.seedThreshold, 0.96, 0, 1, "reaction-diffusion.params.seedThreshold");
  const limits = executionLimits(
    { maxMemoryBytes, maxOutputCells },
    bounds,
    {
      uStateBytes: cells * Float32Array.BYTES_PER_ELEMENT,
      vStateBytes: cells * Float32Array.BYTES_PER_ELEMENT,
      nextUStateBytes: cells * Float32Array.BYTES_PER_ELEMENT,
      nextVStateBytes: cells * Float32Array.BYTES_PER_ELEMENT,
      outputSnapshotBytes: cells,
      metadataSnapshotBytes: METADATA_SNAPSHOT_BYTES
    },
    "reaction-diffusion"
  );
  const seed = globalAlgorithmSeed(context, "reaction-diffusion");
  let u = new Float32Array(cells);
  let v = new Float32Array(cells);
  let initialSeedCells = 0;
  for (let index = 0; index < cells; index++) {
    const x = bounds.x + index % bounds.width;
    const y = bounds.y + Math.floor(index / bounds.width);
    const seeded = hashUnit(seed, x, y, "reaction-diffusion-initial") >= seedThreshold;
    u[index] = 1;
    v[index] = seeded ? 0.25 : 0;
    if (seeded) initialSeedCells += 1;
  }
  for (let step = 0; step < steps; step++) {
    budget.consume("steps");
    budget.consume("cells", cells);
    const nextU = new Float32Array(cells);
    const nextV = new Float32Array(cells);
    for (let y = bounds.y; y < bounds.y + bounds.height; y++) {
      for (let x = bounds.x; x < bounds.x + bounds.width; x++) {
        const index = (y - bounds.y) * bounds.width + x - bounds.x;
        const currentU = u[index];
        const currentV = v[index];
        const reaction = currentU * currentV * currentV;
        const lapU = reactionLaplacian(u, bounds, bounds.width, x, y);
        const lapV = reactionLaplacian(v, bounds, bounds.width, x, y);
        const nextUValue = clamp01(currentU + timeStep * (diffusionU * lapU - reaction + feed * (1 - currentU)));
        const nextVValue = clamp01(currentV + timeStep * (diffusionV * lapV + reaction - (kill + feed) * currentV));
        if (!Number.isFinite(nextUValue) || !Number.isFinite(nextVValue)) {
          throw new Error("reaction-diffusionの内部stateが有限値ではありません");
        }
        nextU[index] = nextUValue;
        nextV[index] = nextVValue;
      }
    }
    u = nextU;
    v = nextV;
  }
  const data = new Uint8Array(cells);
  const stateCounts = [0, 0, 0];
  let minimumV = 1;
  let maximumV = 0;
  for (let index = 0; index < cells; index++) {
    const value = v[index];
    if (!Number.isFinite(value) || value < 0 || value > 1) throw new Error("reaction-diffusionの出力stateが有限範囲外です");
    minimumV = Math.min(minimumV, value);
    maximumV = Math.max(maximumV, value);
    const state = value >= 0.16 ? 2 : value >= 0.05 ? 1 : 0;
    data[index] = state;
    stateCounts[state] += 1;
  }
  return {
    field: gridValue("categorical-field", { bounds, width: bounds.width, height: bounds.height }, data, {
      algorithm: "reaction-diffusion",
      transitionRule: "gray-scott-neumann-moore",
      steps,
      feed,
      kill,
      diffusionU,
      diffusionV,
      timeStep,
      seedThreshold,
      initialSeedCells,
      levels: [0, 1, 2],
      stateCounts,
      minimumV,
      maximumV,
      memoryEstimateBytes: limits.memoryEstimateBytes,
      memoryBreakdown: limits.memoryBreakdown
    })
  };
}

export function isCellularAlgorithmKind(kind) {
  return CELLULAR_KIND_SET.has(kind);
}

export function registerCellularAlgorithmKernels(registry) {
  if (!registry || typeof registry.register !== "function") throw new Error("AlgorithmKernelRegistryが必要です");
  for (const kind of CELLULAR_ALGORITHM_KINDS) registry.register(CELLULAR_ALGORITHM_DEFINITIONS[kind], CELLULAR_EXECUTORS[kind]);
  return registry;
}

export function createCellularAlgorithmKernelRegistry() {
  return registerCellularAlgorithmKernels(createAlgorithmKernelRegistry()).freeze();
}

export const createE3AlgorithmKernelRegistry = createCellularAlgorithmKernelRegistry;
export const createE3CellularAlgorithmKernelRegistry = createCellularAlgorithmKernelRegistry;
export const registerE3AlgorithmKernels = registerCellularAlgorithmKernels;

export function executeCellularAlgorithm(kind, inputs, options = {}) {
  if (!CELLULAR_KIND_SET.has(kind)) throw new Error(`E3で未登録のAlgorithm kindです: ${String(kind)}`);
  const registry = options.registry || createCellularAlgorithmKernelRegistry();
  return executeAlgorithmKernel(kind, inputs, { ...options, registry });
}

export const executeE3Algorithm = executeCellularAlgorithm;
export const executeE3CellularAlgorithm = executeCellularAlgorithm;

export function cellularAlgorithmDefinition(kind) {
  if (!CELLULAR_KIND_SET.has(kind)) throw new Error(`E3で未登録のAlgorithm kindです: ${String(kind)}`);
  return CELLULAR_ALGORITHM_DEFINITIONS[kind];
}

export const e3AlgorithmDefinition = cellularAlgorithmDefinition;

export function cellularAlgorithmKindCount() {
  return CELLULAR_ALGORITHM_KINDS.length;
}

export const e3AlgorithmKindCount = cellularAlgorithmKindCount;
