import { MOD3_LIMITS, WORLDGEN45_ALGORITHM_KINDS } from "../mods3/constants.js";
import {
  createAlgorithmKernelRegistry,
  normalizeKernelFiniteParameter,
  normalizeKernelIntegerParameter
} from "./algorithm-kernel-registry.js";
import { executeAlgorithmKernel } from "./algorithm-kernel-runtime.js";
import { normalizeWorldgen45Bounds } from "./canonical-window.js";
import { combineSeed } from "../mods3/hash.js";
import { clamp01, fractalNoise2d, hashUnit } from "./procedural-noise.js";
import { createTypedValue } from "./types.js";
import { normalizePoissonNumericalABI, poissonDirectionV2 } from "./poisson-numeric-v2.js";
import { safeAdd, safeMultiply, weightedMaskEntropy } from "./wfc-accounting.js";
import { runDelaunayV2 } from "./delaunay-v2.js";

const E0_KINDS = Object.freeze([
  "bsp",
  "cave-cellular-automata",
  "poisson-disk",
  "delaunay",
  "minimum-spanning-tree",
  "fractal-brownian-motion",
  "domain-warp",
  "wfc-simple-tiled"
]);

const E0_KIND_SET = new Set(E0_KINDS);
const DELAUNAY_MAX_POINTS = 1024;
const POISSON_MAX_POINTS = 4096;
const METADATA_SNAPSHOT_BYTES = 32_768;
const WFC_MAX_OUTPUT_CELLS = 65_536;
const WFC_MAX_TRAIL_ENTRIES = 8_000_000;
const WFC_MAX_QUEUE_ENTRIES = 8_000_000;
const WFC_SOLVER_METADATA_BYTES = 16_384;
const WFC_DECISION_FRAME_BASE_BYTES = 64;
const WFC_DECISION_CANDIDATE_BYTES = 8;
const WFC_BUDGET = Object.freeze({
  steps: 1_000_000,
  backtracks: 100_000,
  nodes: 1_000_000,
  evaluations: 1_000_000
});

function integer(value, fallback, minimum, maximum) {
  const number = Number(value);
  const normalized = Number.isFinite(number) ? Math.floor(number) : fallback;
  return Math.max(minimum, Math.min(maximum, normalized));
}

function finite(value, fallback, minimum, maximum) {
  const number = Number(value);
  const normalized = Number.isFinite(number) ? number : fallback;
  return Math.max(minimum, Math.min(maximum, normalized));
}

function assertAllowedParams(params, allowed, path) {
  if (params !== undefined && !isPlainObject(params)) throw new Error(path + "はparam objectが必要です");
  for (const key of Object.keys(params || {})) {
    if (!allowed.includes(key)) throw new Error(path + "." + key + "は未対応のparamです");
  }
}

function inputBounds(invocation, name = "bounds") {
  const value = invocation.inputs?.[name];
  const raw = value?.type === "region-bounds"
    ? value.value
    : value?.value?.bounds || invocation.context?.bounds || invocation.bounds;
  return normalizeWorldgen45Bounds(raw, `$${name}`);
}

function gridInput(value, path, { maxOutputCells } = {}) {
  const payload = value?.value;
  const rawBounds = payload?.bounds;
  const bounds = normalizeWorldgen45Bounds(rawBounds, `${path}.bounds`);
  const width = payload.width === undefined ? bounds.width : Number(payload.width);
  const height = payload.height === undefined ? bounds.height : Number(payload.height);
  if (!Number.isInteger(width) || !Number.isInteger(height) || width !== bounds.width || height !== bounds.height) {
    throw new Error(`${path}のwidth/heightがboundsと一致しません`);
  }
  if (payload.data !== undefined && (!payload.data || typeof payload.data.length !== "number" || payload.data.length !== width * height)) {
    throw new Error(`${path}.dataがboundsと一致しません`);
  }
  if (maxOutputCells !== undefined && width * height > maxOutputCells) {
    throw new Error(`${path}のcell数が上限を超えています: ${width * height} > ${maxOutputCells}`);
  }
  return Object.freeze({ bounds, width, height, data: payload.data });
}

function gridValue(type, grid, data, metadata = {}) {
  return createTypedValue(type, {
    ...metadata,
    bounds: grid.bounds,
    width: grid.width,
    height: grid.height,
    data
  });
}

function seedOf(invocation) {
  return invocation.context?.seed ?? invocation.seed ?? invocation.context?.worldSeed ?? invocation.worldSeed ?? 0;
}

function roomFromPartition(bounds, index) {
  const insetX = Math.min(1, Math.floor((bounds.width - 1) / 4));
  const insetY = Math.min(1, Math.floor((bounds.height - 1) / 4));
  const width = Math.max(1, bounds.width - insetX * 2);
  const height = Math.max(1, bounds.height - insetY * 2);
  return {
    id: `room-${index + 1}`,
    bounds: { x: bounds.x + insetX, y: bounds.y + insetY, width, height },
    center: {
      x: bounds.x + insetX + Math.floor((width - 1) / 2),
      y: bounds.y + insetY + Math.floor((height - 1) / 2)
    }
  };
}

export function runFoundationalBsp({ inputs, params, random, budget, maxMemoryBytes, maxOutputCells }) {
  const bounds = inputBounds({ inputs });
  const minimum = integer(params?.minRoomSize, 4, 2, Math.max(2, Math.min(bounds.width, bounds.height)));
  const maxRooms = integer(params?.maxRooms, 32, 1, 256);
  const outputCells = bounds.width * bounds.height;
  const memoryBreakdown = {
    outputRegionBytes: outputCells,
    pendingPartitionsBytes: maxRooms * 96,
    roomSnapshotBytes: maxRooms * 384,
    metadataBytes: 32_768
  };
  const estimatedMemoryBytes = Object.values(memoryBreakdown).reduce((sum, value) => sum + value, 0);
  if (outputCells > Number(maxOutputCells ?? MOD3_LIMITS.worldgen45.maxOutputCells)) {
    throw new Error(`bspの出力セル数が上限を超えています: ${outputCells}`);
  }
  if (estimatedMemoryBytes > Number(maxMemoryBytes ?? MOD3_LIMITS.worldgen45.maxMemoryBytes)) {
    throw new Error(`bspの内部memoryがmaxMemoryBytesを超えています: ${estimatedMemoryBytes}`);
  }
  const pending = [bounds];
  const rooms = [];
  let cursor = 0;
  while (cursor < pending.length && rooms.length < maxRooms) {
    const current = pending[cursor++];
    budget.consume("iterations");
    const canSplitWidth = current.width >= minimum * 2 + 2;
    const canSplitHeight = current.height >= minimum * 2 + 2;
    const splitWidth = canSplitWidth && (!canSplitHeight || current.width >= current.height);
    const splitHeight = canSplitHeight && !splitWidth;
    const shouldSplit = (splitWidth || splitHeight) && random() >= 0.35 && rooms.length + (pending.length - cursor) + 1 < maxRooms;
    if (!shouldSplit) {
      rooms.push(roomFromPartition(current, rooms.length));
      continue;
    }
    if (splitWidth) {
      const low = minimum + 1;
      const high = current.width - minimum - 1;
      const cut = low + Math.floor(random() * Math.max(1, high - low + 1));
      pending.push(
        { x: current.x, y: current.y, width: cut, height: current.height },
        { x: current.x + cut, y: current.y, width: current.width - cut, height: current.height }
      );
    } else if (splitHeight) {
      const low = minimum + 1;
      const high = current.height - minimum - 1;
      const cut = low + Math.floor(random() * Math.max(1, high - low + 1));
      pending.push(
        { x: current.x, y: current.y, width: current.width, height: cut },
        { x: current.x, y: current.y + cut, width: current.width, height: current.height - cut }
      );
    }
  }
  while (cursor < pending.length && rooms.length < maxRooms) {
    budget.consume("iterations");
    rooms.push(roomFromPartition(pending[cursor++], rooms.length));
  }
  if (!rooms.length) rooms.push(roomFromPartition(bounds, 0));
  return { rooms: createTypedValue("room-set", {
    bounds,
    items: rooms,
    count: rooms.length,
    algorithm: "bsp",
    canonicalStrategy: "finite-single-window",
    cropPolicy: "full-item-containment",
    memoryEstimateBytes: estimatedMemoryBytes,
    memoryBreakdown
  }) };
}

const runBsp = runFoundationalBsp;

export function runFoundationalCaveCellularAutomata({ inputs, params, budget, context, maxMemoryBytes, maxOutputCells }) {
  assertAllowedParams(params, ["wallChance", "iterations", "neighborThreshold", "birthThreshold", "survivalThreshold", "maxCellUpdates"], "cave-cellular-automata.params");
  const source = gridInput(inputs.domain, "cave-cellular-automata.domain", { maxOutputCells });
  const cells = source.width * source.height;
  const wallChance = normalizeKernelFiniteParameter(params?.wallChance, 0.46, 0, 1, "cave-cellular-automata.params.wallChance");
  const iterations = normalizeKernelIntegerParameter(
    params?.iterations,
    4,
    1,
    32,
    "cave-cellular-automata.params.iterations"
  );
  const neighborThreshold = normalizeKernelIntegerParameter(params?.neighborThreshold, 4, 0, 8, "cave-cellular-automata.params.neighborThreshold");
  const birthThreshold = normalizeKernelIntegerParameter(params?.birthThreshold, neighborThreshold, 0, 8, "cave-cellular-automata.params.birthThreshold");
  const survivalThreshold = normalizeKernelIntegerParameter(params?.survivalThreshold, neighborThreshold, 0, 8, "cave-cellular-automata.params.survivalThreshold");
  const maxCellUpdates = normalizeKernelIntegerParameter(params?.maxCellUpdates, 4_000_000, 1, 4_000_000, "cave-cellular-automata.params.maxCellUpdates");
  const memoryBreakdown = Object.freeze({
    currentStateBytes: cells,
    nextStateBytes: cells,
    outputSnapshotBytes: cells,
    metadataSnapshotBytes: 32_768
  });
  const estimatedMemoryBytes = Object.values(memoryBreakdown).reduce((sum, value) => sum + value, 0);
  if (estimatedMemoryBytes > maxMemoryBytes) throw new Error(`cave-cellular-automataの内部gridがmaxMemoryBytesを超えています: ${estimatedMemoryBytes} > ${maxMemoryBytes}`);
  if (cells * iterations > maxCellUpdates) {
    throw new Error(`cave-cellular-automataのcell update数が上限を超えています: ${cells * iterations} > ${maxCellUpdates}`);
  }
  const caveSeed = combineSeed(
    context?.worldSeed ?? 0,
    context?.regionSeed ?? 0,
    context?.pipelineSeed ?? 0,
    context?.definitionHash ?? "",
    context?.nodeId ?? "",
    "cave-cellular-automata"
  );
  const initialValue = index => {
    const x = source.bounds.x + index % source.width;
    const y = source.bounds.y + Math.floor(index / source.width);
    return hashUnit(caveSeed, x, y, "cave-initial") >= wallChance ? 1 : 0;
  };
  let data = source.data
    ? Uint8Array.from(source.data, (value, index) => Number(value) < 0 ? initialValue(index) : Number(value) > 0 ? 1 : 0)
    : Uint8Array.from({ length: cells }, (_, index) => initialValue(index));
  const indexAt = (x, y) => (y - source.bounds.y) * source.width + (x - source.bounds.x);
  for (let step = 0; step < iterations; step++) {
    budget.consume("iterations");
    budget.consume("cells", cells);
    const next = new Uint8Array(cells);
    for (let y = source.bounds.y; y < source.bounds.y + source.height; y++) {
      for (let x = source.bounds.x; x < source.bounds.x + source.width; x++) {
        let passableNeighbors = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nx = x + dx, ny = y + dy;
          if (nx >= source.bounds.x && ny >= source.bounds.y && nx < source.bounds.x + source.width && ny < source.bounds.y + source.height) {
            passableNeighbors += data[indexAt(nx, ny)] ? 1 : 0;
          }
        }
        const current = data[indexAt(x, y)] ? 1 : 0;
        next[indexAt(x, y)] = current
          ? (passableNeighbors >= survivalThreshold ? 1 : 0)
          : (passableNeighbors >= birthThreshold ? 1 : 0);
      }
    }
    data = next;
  }
  return { mask: gridValue("binary-mask", source, data, {
    algorithm: "cave-cellular-automata",
    canonicalStrategy: "canonical-window",
    transitionRule: "moore-birth-death-passable",
    wallChance,
    iterations,
    birthThreshold,
    survivalThreshold,
    memoryEstimateBytes: estimatedMemoryBytes,
    memoryBreakdown
  }) };
}

const caveCellularAutomata = runFoundationalCaveCellularAutomata;

function pointItem(item, index, path) {
  const x = Array.isArray(item) ? Number(item[0]) : Number(item?.x);
  const y = Array.isArray(item) ? Number(item[1]) : Number(item?.y);
  if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error(`${path}には有限のx/yが必要です`);
  return { id: String(item?.id || `point-${index + 1}`), x, y };
}

export function runFoundationalPoissonDisk({ inputs, params, random, budget, maxMemoryBytes }) {
  const numericalABI = normalizePoissonNumericalABI(params?.numericalABI);
  const bounds = inputBounds({ inputs });
  const radius = finite(params?.minDistance, 5, 0.5, Math.max(0.5, Math.max(bounds.width, bounds.height)));
  const attempts = integer(params?.attempts, 16, 1, 64);
  const maxPoints = integer(params?.maxPoints, POISSON_MAX_POINTS, 1, POISSON_MAX_POINTS);
  const cellSize = radius / Math.SQRT2;
  const gridWidth = Math.max(1, Math.ceil(bounds.width / cellSize));
  const gridHeight = Math.max(1, Math.ceil(bounds.height / cellSize));
  const memoryBreakdown = {
    candidateGridBytes: gridWidth * gridHeight * Int32Array.BYTES_PER_ELEMENT,
    pointStateBytes: maxPoints * 64,
    metadataSnapshotBytes: 32_768
  };
  const estimatedMemoryBytes = Object.values(memoryBreakdown).reduce((sum, value) => sum + value, 0);
  if (estimatedMemoryBytes > maxMemoryBytes) throw new Error(`poisson-diskの内部gridがmaxMemoryBytesを超えています: ${estimatedMemoryBytes} > ${maxMemoryBytes}`);
  const grid = new Int32Array(gridWidth * gridHeight);
  grid.fill(-1);
  const points = [];
  const active = [];
  const xLimit = bounds.width > 1 ? bounds.x + bounds.width - 1e-6 : bounds.x;
  const yLimit = bounds.height > 1 ? bounds.y + bounds.height - 1e-6 : bounds.y;
  const cellIndex = (x, y) => {
    const gx = Math.max(0, Math.min(gridWidth - 1, Math.floor((x - bounds.x) / cellSize)));
    const gy = Math.max(0, Math.min(gridHeight - 1, Math.floor((y - bounds.y) / cellSize)));
    return { gx, gy, index: gy * gridWidth + gx };
  };
  const valid = candidate => {
    const cell = cellIndex(candidate.x, candidate.y);
    const reach = 2;
    for (let gy = Math.max(0, cell.gy - reach); gy <= Math.min(gridHeight - 1, cell.gy + reach); gy++) {
      for (let gx = Math.max(0, cell.gx - reach); gx <= Math.min(gridWidth - 1, cell.gx + reach); gx++) {
        const pointIndex = grid[gy * gridWidth + gx];
        if (pointIndex < 0) continue;
        const other = points[pointIndex];
        const dx = other.x - candidate.x, dy = other.y - candidate.y;
        if (dx * dx + dy * dy < radius * radius) return false;
      }
    }
    return true;
  };
  const add = candidate => {
    const index = points.length;
    points.push(candidate);
    active.push(index);
    grid[cellIndex(candidate.x, candidate.y).index] = index;
  };
  add({ x: bounds.x + (bounds.width > 1 ? random() * (bounds.width - 1) : 0), y: bounds.y + (bounds.height > 1 ? random() * (bounds.height - 1) : 0) });
  while (active.length && points.length < maxPoints) {
    const activeIndex = Math.floor(random() * active.length);
    const pointIndex = active[activeIndex];
    const origin = points[pointIndex];
    let accepted = false;
    for (let attempt = 0; attempt < attempts; attempt++) {
      budget.consume("candidates");
      const angle = random() * Math.PI * 2;
      const distance = radius * (1 + random());
      const direction = numericalABI ? poissonDirectionV2(angle) : null;
      const candidate = direction
        ? { x: origin.x + direction.x * distance, y: origin.y + direction.y * distance }
        : { x: origin.x + Math.cos(angle) * distance, y: origin.y + Math.sin(angle) * distance };
      if (candidate.x < bounds.x || candidate.y < bounds.y || candidate.x >= xLimit || candidate.y >= yLimit || !valid(candidate)) continue;
      if (points.length >= maxPoints) break;
      add(candidate);
      accepted = true;
      break;
    }
    if (!accepted) active.splice(activeIndex, 1);
  }
  const sorted = points.slice().sort((left, right) => left.y - right.y || left.x - right.x).map((point, index) => ({
    id: `point-${index + 1}`,
    x: point.x,
    y: point.y
  }));
  return { points: createTypedValue("point-set", {
    bounds,
    items: sorted,
    count: sorted.length,
    algorithm: "poisson-disk",
    ...(numericalABI ? { numericalABI } : {}),
    canonicalStrategy: "finite-single-window",
    cropPolicy: "point-in-bounds",
    memoryEstimateBytes: estimatedMemoryBytes,
    memoryBreakdown
  }) };
}

const poissonDisk = runFoundationalPoissonDisk;

function pointSetItems(value, path) {
  const items = value?.value?.items || [];
  if (!Array.isArray(items)) throw new Error(`${path}.itemsには配列が必要です`);
  return items.map((item, index) => pointItem(item, index, `${path}.items[${index}]`));
}

function orientation(a, b, c) {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

function circumcircle(a, b, c) {
  const determinant = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
  if (Math.abs(determinant) < 1e-12) return null;
  const aa = a.x * a.x + a.y * a.y;
  const bb = b.x * b.x + b.y * b.y;
  const cc = c.x * c.x + c.y * c.y;
  const centerX = (aa * (b.y - c.y) + bb * (c.y - a.y) + cc * (a.y - b.y)) / determinant;
  const centerY = (aa * (c.x - b.x) + bb * (a.x - c.x) + cc * (b.x - a.x)) / determinant;
  const radiusSquared = (centerX - a.x) ** 2 + (centerY - a.y) ** 2;
  return { x: centerX, y: centerY, radiusSquared };
}

export function runFoundationalDelaunay(invocation) {
  return invocation.context?.generationIdentityVersion === 'mme-generation-v2'
    ? runDelaunayV2(invocation) : runLegacyFoundationalDelaunay(invocation);
}

function runLegacyFoundationalDelaunay({ inputs, budget, maxMemoryBytes }) {
  const points = pointSetItems(inputs.points, "delaunay.points")
    .sort((left, right) => left.x - right.x || left.y - right.y || left.id.localeCompare(right.id));
  if (!points.length) throw new Error("delaunayには1件以上のpointが必要です");
  const inputBoundsValue = inputs.points?.value?.bounds;
  const pointBounds = inputBoundsValue
    ? normalizeWorldgen45Bounds(inputBoundsValue, "delaunay.points.bounds")
    : normalizeWorldgen45Bounds({
      x: Math.floor(Math.min(...points.map(point => point.x))),
      y: Math.floor(Math.min(...points.map(point => point.y))),
      width: Math.max(1, Math.floor(Math.max(...points.map(point => point.x)) - Math.floor(Math.min(...points.map(point => point.x)))) + 1),
      height: Math.max(1, Math.floor(Math.max(...points.map(point => point.y)) - Math.floor(Math.min(...points.map(point => point.y)))) + 1)
    }, "delaunay.points.bounds");
  if (points.length > DELAUNAY_MAX_POINTS) {
    throw new Error(`delaunayのpoint数が上限を超えています: ${points.length} > ${DELAUNAY_MAX_POINTS}`);
  }
  const candidateWorkspaceBytes = Math.max(1, points.length + 3) * 128;
  const edgeWorkspaceBytes = Math.min(DELAUNAY_MAX_POINTS * DELAUNAY_MAX_POINTS, Math.max(1, points.length * points.length)) * 8;
  const memoryBreakdown = {
    pointSnapshotBytes: points.length * 32,
    triangleWorkspaceBytes: candidateWorkspaceBytes,
    edgeWorkspaceBytes,
    outputSnapshotBytes: Math.max(1, points.length) * 128,
    metadataSnapshotBytes: 32_768
  };
  const estimatedMemoryBytes = Object.values(memoryBreakdown).reduce((sum, value) => sum + value, 0);
  if (estimatedMemoryBytes > Number(maxMemoryBytes ?? MOD3_LIMITS.worldgen45.maxMemoryBytes)) {
    throw new Error(`delaunayの内部memoryがmaxMemoryBytesを超えています: ${estimatedMemoryBytes} > ${maxMemoryBytes}`);
  }
  const unique = [];
  const seen = new Set();
  for (const point of points) {
    const key = `${point.x}:${point.y}`;
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(point);
    }
  }
  if (unique.length < 3) {
    const edges = unique.slice(1).map((point, index) => ({ id: `edge-${index + 1}`, from: index, to: index + 1, weight: Math.hypot(point.x - unique[index].x, point.y - unique[index].y) }));
    return { graph: createTypedValue("graph", {
      bounds: pointBounds,
      points: unique,
      edges,
      triangles: [],
      algorithm: "delaunay",
      canonicalStrategy: "finite-single-window",
      memoryEstimateBytes: estimatedMemoryBytes,
      memoryBreakdown
    }) };
  }
  let minX = unique[0].x, maxX = unique[0].x, minY = unique[0].y, maxY = unique[0].y;
  for (const point of unique) {
    minX = Math.min(minX, point.x);
    maxX = Math.max(maxX, point.x);
    minY = Math.min(minY, point.y);
    maxY = Math.max(maxY, point.y);
  }
  const delta = Math.max(maxX - minX, maxY - minY, 1);
  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;
  const vertices = [
    ...unique,
    { id: "super-a", x: centerX - 20 * delta, y: centerY - delta },
    { id: "super-b", x: centerX, y: centerY + 20 * delta },
    { id: "super-c", x: centerX + 20 * delta, y: centerY - delta }
  ];
  const superStart = unique.length;
  let triangles = [[superStart, superStart + 1, superStart + 2]];
  const edgeKey = (from, to) => from < to ? `${from}:${to}` : `${to}:${from}`;
  for (let pointIndex = 0; pointIndex < unique.length; pointIndex++) {
    budget.consume("iterations");
    const point = vertices[pointIndex];
    const bad = [];
    for (const triangle of triangles) {
      budget.consume("evaluations");
      const circle = circumcircle(vertices[triangle[0]], vertices[triangle[1]], vertices[triangle[2]]);
      if (circle && (point.x - circle.x) ** 2 + (point.y - circle.y) ** 2 <= circle.radiusSquared + 1e-9) bad.push(triangle);
    }
    const boundary = new Map();
    for (const triangle of bad) {
      for (const [from, to] of [[triangle[0], triangle[1]], [triangle[1], triangle[2]], [triangle[2], triangle[0]]]) {
        const key = edgeKey(from, to);
        const record = boundary.get(key) || { from, to, count: 0 };
        record.count += 1;
        boundary.set(key, record);
      }
    }
    const badSet = new Set(bad);
    triangles = triangles.filter(triangle => !badSet.has(triangle));
    for (const edge of [...boundary.values()].filter(candidate => candidate.count === 1).sort((left, right) => edgeKey(left.from, left.to).localeCompare(edgeKey(right.from, right.to)))) {
      const triangle = [edge.from, edge.to, pointIndex];
      if (orientation(vertices[triangle[0]], vertices[triangle[1]], vertices[triangle[2]]) < 0) [triangle[0], triangle[1]] = [triangle[1], triangle[0]];
      triangles.push(triangle);
    }
  }
  const usableTriangles = triangles
    .filter(triangle => triangle.every(index => index < superStart))
    .map(triangle => [...triangle].sort((left, right) => left - right));
  const edgeMap = new Map();
  for (const triangle of usableTriangles) {
    for (const [from, to] of [[triangle[0], triangle[1]], [triangle[1], triangle[2]], [triangle[2], triangle[0]]]) {
      const low = Math.min(from, to), high = Math.max(from, to);
      const key = `${low}:${high}`;
      if (!edgeMap.has(key)) edgeMap.set(key, { id: `edge-${edgeMap.size + 1}`, from: low, to: high, weight: Math.hypot(unique[high].x - unique[low].x, unique[high].y - unique[low].y) });
    }
  }
  const edges = [...edgeMap.values()].sort((left, right) => left.from - right.from || left.to - right.to);
  if (!edges.length) {
    for (let index = 1; index < unique.length; index++) edges.push({
      id: `edge-${edges.length + 1}`,
      from: index - 1,
      to: index,
      weight: Math.hypot(unique[index].x - unique[index - 1].x, unique[index].y - unique[index - 1].y)
    });
  }
  return { graph: createTypedValue("graph", {
    bounds: pointBounds,
    points: unique,
    edges,
    triangles: usableTriangles,
    algorithm: "delaunay",
    canonicalStrategy: "finite-single-window",
    memoryEstimateBytes: estimatedMemoryBytes,
    memoryBreakdown
  }) };
}

const delaunay = runFoundationalDelaunay;

export function runFoundationalMinimumSpanningTree({ inputs, budget, maxMemoryBytes }) {
  const payload = inputs.graph?.value || {};
  const points = Array.isArray(payload.points) ? payload.points.map((point, index) => pointItem(point, index, "minimum-spanning-tree.graph.points")) : [];
  if (points.length < 1) throw new Error("minimum-spanning-treeには1件以上のpointが必要です");
  const sourceEdges = Array.isArray(payload.edges) ? payload.edges : [];
  const bounds = payload.bounds
    ? normalizeWorldgen45Bounds(payload.bounds, "minimum-spanning-tree.graph.bounds")
    : normalizeWorldgen45Bounds({
      x: Math.floor(Math.min(...points.map(point => point.x))),
      y: Math.floor(Math.min(...points.map(point => point.y))),
      width: Math.max(1, Math.floor(Math.max(...points.map(point => point.x)) - Math.floor(Math.min(...points.map(point => point.x)))) + 1),
      height: Math.max(1, Math.floor(Math.max(...points.map(point => point.y)) - Math.floor(Math.min(...points.map(point => point.y)))) + 1)
    }, "minimum-spanning-tree.graph.bounds");
  const memoryBreakdown = {
    pointSnapshotBytes: points.length * 32,
    candidateEdgeBytes: sourceEdges.length * 48,
    unionFindBytes: points.length * 8,
    outputSnapshotBytes: Math.max(1, points.length) * 96,
    metadataSnapshotBytes: 32_768
  };
  const estimatedMemoryBytes = Object.values(memoryBreakdown).reduce((sum, value) => sum + value, 0);
  if (estimatedMemoryBytes > Number(maxMemoryBytes ?? MOD3_LIMITS.worldgen45.maxMemoryBytes)) {
    throw new Error(`minimum-spanning-treeの内部memoryがmaxMemoryBytesを超えています: ${estimatedMemoryBytes} > ${maxMemoryBytes}`);
  }
  const candidates = sourceEdges.map((edge, index) => {
    const from = Number(edge.from), to = Number(edge.to);
    if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || to < 0 || from >= points.length || to >= points.length || from === to) return null;
    const weight = Number.isFinite(Number(edge.weight)) ? Number(edge.weight) : Math.hypot(points[to].x - points[from].x, points[to].y - points[from].y);
    return { id: String(edge.id || `edge-${index + 1}`), from: Math.min(from, to), to: Math.max(from, to), weight };
  }).filter(Boolean);
  candidates.sort((left, right) => left.weight - right.weight || left.from - right.from || left.to - right.to || left.id.localeCompare(right.id));
  const parent = points.map((_, index) => index);
  const find = value => {
    let root = value;
    while (parent[root] !== root) root = parent[root];
    while (parent[value] !== value) {
      const next = parent[value];
      parent[value] = root;
      value = next;
    }
    return root;
  };
  const selected = [];
  for (const edge of candidates) {
    budget.consume("evaluations");
    const left = find(edge.from), right = find(edge.to);
    if (left === right) continue;
    parent[left] = right;
    selected.push(edge);
    if (selected.length === Math.max(0, points.length - 1)) break;
  }
  if (selected.length !== points.length - 1) {
    throw new Error(`minimum-spanning-treeの入力graphが非連結です: ${selected.length} / ${points.length - 1} edges`);
  }
  selected.sort((left, right) => left.from - right.from || left.to - right.to || left.id.localeCompare(right.id));
  return { graph: createTypedValue("graph", {
    bounds,
    points,
    edges: selected,
    triangles: [],
    algorithm: "minimum-spanning-tree",
    canonicalStrategy: "finite-single-window",
    memoryEstimateBytes: estimatedMemoryBytes,
    memoryBreakdown
  }) };
}

const minimumSpanningTree = runFoundationalMinimumSpanningTree;

function fractalBrownianMotion({ inputs, params, budget, context, maxMemoryBytes, maxOutputCells }) {
  assertAllowedParams(params, ["octaves", "frequency", "lacunarity", "gain"], "fractal-brownian-motion.params");
  const bounds = inputBounds({ inputs });
  const grid = { bounds, width: bounds.width, height: bounds.height };
  const cells = bounds.width * bounds.height;
  const memoryBreakdown = {
    outputDataBytes: cells * Float32Array.BYTES_PER_ELEMENT,
    metadataSnapshotBytes: METADATA_SNAPSHOT_BYTES
  };
  const memoryEstimateBytes = Object.values(memoryBreakdown).reduce((sum, value) => sum + value, 0);
  if (memoryEstimateBytes > maxMemoryBytes) throw new Error("fractal-brownian-motionの内部fieldがmaxMemoryBytesを超えています: " + memoryEstimateBytes + " > " + maxMemoryBytes);
  if (cells > maxOutputCells) throw new Error(`fractal-brownian-motionのcell数が上限を超えています: ${cells} > ${maxOutputCells}`);
  if (cells * Float32Array.BYTES_PER_ELEMENT > maxMemoryBytes) throw new Error(`fractal-brownian-motionの内部fieldがmaxMemoryBytesを超えています: ${cells * Float32Array.BYTES_PER_ELEMENT} > ${maxMemoryBytes}`);
  const octaves = integer(params?.octaves, 4, 1, 8);
  budget.consume("iterations", octaves);
  const data = new Float32Array(bounds.width * bounds.height);
  for (let y = 0; y < bounds.height; y++) for (let x = 0; x < bounds.width; x++) {
    data[y * bounds.width + x] = fractalNoise2d(seedOf({ context }), bounds.x + x, bounds.y + y, {
      octaves,
      frequency: finite(params?.frequency, 0.045, 0.0001, 1),
      lacunarity: finite(params?.lacunarity, 2, 1.01, 8),
      gain: finite(params?.gain, 0.5, 0.01, 1),
      salt: "e0-fbm"
    });
  }
  return {
    field: gridValue("scalar-field", grid, data, {
      algorithm: "fractal-brownian-motion",
      canonicalStrategy: "canonical-window",
      samplingRule: "e0-fractal-value-noise-octaves",
      octaves,
      frequency: finite(params?.frequency, 0.045, 0.0001, 1),
      lacunarity: finite(params?.lacunarity, 2, 1.01, 8),
      gain: finite(params?.gain, 0.5, 0.01, 1),
      sampledCells: cells,
      memoryEstimateBytes,
      memoryBreakdown
    })
  };
}

function bilinear(grid, x, y) {
  const localX = Math.max(0, Math.min(grid.width - 1, x - grid.bounds.x));
  const localY = Math.max(0, Math.min(grid.height - 1, y - grid.bounds.y));
  const x0 = Math.floor(localX), y0 = Math.floor(localY);
  const x1 = Math.min(grid.width - 1, x0 + 1), y1 = Math.min(grid.height - 1, y0 + 1);
  const tx = localX - x0, ty = localY - y0;
  const at = (px, py) => Number(grid.data[py * grid.width + px]);
  const top = at(x0, y0) + (at(x1, y0) - at(x0, y0)) * tx;
  const bottom = at(x0, y1) + (at(x1, y1) - at(x0, y1)) * tx;
  return top + (bottom - top) * ty;
}

function domainWarp({ inputs, params, budget, context, maxMemoryBytes, maxOutputCells }) {
  assertAllowedParams(params, ["amplitude", "frequency", "iterations"], "domain-warp.params");
  const source = gridInput(inputs.field, "domain-warp.field", { maxOutputCells });
  if (!source.data) throw new Error("domain-warp.field.dataが必要です");
  const estimatedMemoryBytes = source.width * source.height * Float32Array.BYTES_PER_ELEMENT * 2;
  const memoryBreakdown = {
    sourceDataBytes: source.width * source.height * Float32Array.BYTES_PER_ELEMENT,
    outputDataBytes: source.width * source.height * Float32Array.BYTES_PER_ELEMENT,
    metadataSnapshotBytes: METADATA_SNAPSHOT_BYTES
  };
  const memoryEstimateBytes = Object.values(memoryBreakdown).reduce((sum, value) => sum + value, 0);
  if (memoryEstimateBytes > maxMemoryBytes) throw new Error("domain-warpの内部fieldがmaxMemoryBytesを超えています: " + memoryEstimateBytes + " > " + maxMemoryBytes);
  if (estimatedMemoryBytes > maxMemoryBytes) throw new Error(`domain-warpの内部fieldがmaxMemoryBytesを超えています: ${estimatedMemoryBytes} > ${maxMemoryBytes}`);
  const amplitude = finite(params?.amplitude, 2.5, 0, Math.max(source.width, source.height));
  const frequency = finite(params?.frequency, 0.08, 0.0001, 1);
  const iterations = integer(params?.iterations, 1, 1, 8);
  budget.consume("iterations", iterations);
  const seed = seedOf({ context });
  if (amplitude === 0) {
    return {
      field: gridValue("scalar-field", source, Float32Array.from(source.data), {
        algorithm: "domain-warp",
        canonicalStrategy: "canonical-window",
        amplitude,
        frequency,
        iterations,
        sampledCells: source.width * source.height,
        memoryEstimateBytes,
        memoryBreakdown
      })
    };
  }
  const data = new Float32Array(source.width * source.height);
  for (let y = 0; y < source.height; y++) for (let x = 0; x < source.width; x++) {
    const globalX = source.bounds.x + x, globalY = source.bounds.y + y;
    const dx = (hashUnit(seed, globalX * frequency, globalY * frequency, "warp-x") * 2 - 1) * amplitude;
    const dy = (hashUnit(seed, globalX * frequency, globalY * frequency, "warp-y") * 2 - 1) * amplitude;
    data[y * source.width + x] = clamp01(bilinear(source, globalX + dx, globalY + dy));
  }
  return {
    field: gridValue("scalar-field", source, data, {
      algorithm: "domain-warp",
      canonicalStrategy: "canonical-window",
      amplitude,
      frequency,
      iterations,
      sampledCells: source.width * source.height,
      memoryEstimateBytes,
      memoryBreakdown
    })
  };
}

// E5 re-evaluates these exact E0 executors instead of introducing wrapper
// implementations.  Exporting the function identities keeps registry reuse
// observable to the host-side audit.
export const runFoundationalFractalBrownianMotion = fractalBrownianMotion;
export const runFoundationalDomainWarp = domainWarp;
function tileValues(payload, params) {
  const candidates = params?.tiles ?? payload?.tiles ?? [0, 1];
  if ((!Array.isArray(candidates) && !ArrayBuffer.isView(candidates)) || candidates.length < 1 || candidates.length > 8) {
    throw new Error("wfc-simple-tiledのtilesは1〜8件必要です");
  }
  const tiles = Array.from(candidates, (value, index) => {
    const tile = Number(value);
    if (!Number.isInteger(tile) || tile < 0 || tile > 255) throw new Error(`wfc-simple-tiledのtile[${index}]が不正です`);
    return tile;
  });
  if (new Set(tiles).size !== tiles.length) throw new Error("wfc-simple-tiledのtilesが重複しています");
  return tiles;
}

const WFC_DIRECTIONS = Object.freeze([
  Object.freeze({ name: "north", aliases: Object.freeze(["north", "up"]), dx: 0, dy: -1, opposite: "south" }),
  Object.freeze({ name: "east", aliases: Object.freeze(["east", "right"]), dx: 1, dy: 0, opposite: "west" }),
  Object.freeze({ name: "south", aliases: Object.freeze(["south", "down"]), dx: 0, dy: 1, opposite: "north" }),
  Object.freeze({ name: "west", aliases: Object.freeze(["west", "left"]), dx: -1, dy: 0, opposite: "east" })
]);

function isPlainObject(value) {
  if (!value || typeof value !== "object") return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function adjacencyMask(values, tiles, path, all) {
  if (values === undefined) return all;
  if (!Array.isArray(values) && !ArrayBuffer.isView(values)) throw new Error(`${path}にはtile配列が必要です`);
  let mask = 0;
  for (const [index, value] of values.entries()) {
    const tileIndex = tiles.indexOf(Number(value));
    if (tileIndex < 0) throw new Error(`${path}[${index}]がtilesにありません: ${String(value)}`);
    mask |= 1 << tileIndex;
  }
  return mask;
}

function directionValue(source, direction) {
  for (const alias of direction.aliases) if (source?.[alias] !== undefined) return source[alias];
  return undefined;
}

function adjacencyMasks(payload, params, tiles) {
  const source = params?.adjacency ?? payload?.adjacency;
  const all = (1 << tiles.length) - 1;
  const topLevelDirectional = isPlainObject(source)
    && WFC_DIRECTIONS.some(direction => directionValue(source, direction) !== undefined);
  const adjacency = tiles.map((tile, index) => {
    const tileSource = topLevelDirectional
      ? undefined
      : source?.[String(tile)] ?? source?.[String(index)];
    if (tileSource !== undefined && !Array.isArray(tileSource) && !ArrayBuffer.isView(tileSource) && !isPlainObject(tileSource)) {
      throw new Error(`wfc-simple-tiledのadjacency[${tile}]が不正です`);
    }
    const directionalKeys = isPlainObject(tileSource)
      ? WFC_DIRECTIONS.flatMap(direction => direction.aliases).filter(alias => tileSource[alias] !== undefined)
      : [];
    const legacyRightObject = directionalKeys.length === 1
      && directionalKeys[0] === "right"
      && (Array.isArray(tileSource?.right) || ArrayBuffer.isView(tileSource?.right));
    const tileHasDirectionalKeys = directionalKeys.length > 0 && !legacyRightObject;
    return Object.freeze(Object.fromEntries(WFC_DIRECTIONS.map(direction => {
      let values;
      if (topLevelDirectional) {
        const directionalSource = directionValue(source, direction);
        values = directionalSource?.[String(tile)] ?? directionalSource?.[String(index)];
      } else if (Array.isArray(tileSource) || ArrayBuffer.isView(tileSource)) {
        // Legacy E0 form: one neighbor list applies to all four directions.
        values = tileSource;
      } else if (tileSource === undefined) {
        values = undefined;
      } else if (legacyRightObject) {
        // Preserve the original E0 object form as a direction-agnostic rule.
        values = tileSource.right;
      } else {
        const directional = directionValue(tileSource, direction);
        if (directional !== undefined) values = directional;
        else if (!tileHasDirectionalKeys && (Array.isArray(tileSource.right) || ArrayBuffer.isView(tileSource.right))) values = tileSource.right;
      }
      return [direction.name, adjacencyMask(values, tiles, `wfc-simple-tiled.adjacency[${tile}].${direction.name}`, all)];
    })));
  });
  for (let tileIndex = 0; tileIndex < tiles.length; tileIndex++) {
    for (const direction of WFC_DIRECTIONS) {
      const allowed = adjacency[tileIndex][direction.name];
      for (let neighborIndex = 0; neighborIndex < tiles.length; neighborIndex++) if (allowed & (1 << neighborIndex)) {
        const reciprocal = adjacency[neighborIndex][direction.opposite];
        if (!(reciprocal & (1 << tileIndex))) {
          throw new Error(`wfc-simple-tiledのadjacencyが非reciprocalです: ${tiles[tileIndex]} ${direction.name} ${tiles[neighborIndex]}`);
        }
      }
    }
  }
  return Object.freeze(adjacency);
}

function normalizedWeights(values, count, path) {
  if (values === undefined) return Float64Array.from({ length: count }, () => 1);
  if (!Array.isArray(values) && !ArrayBuffer.isView(values)) throw new Error(`${path}にはweight配列が必要です`);
  if (values.length !== count) throw new Error(`${path}の要素数が候補数と一致しません`);
  return Float64Array.from(values, (value, index) => {
    const number = Number(value);
    if (!Number.isFinite(number) || number <= 0 || number > 1_000_000) {
      throw new Error(`${path}[${index}]は0より大きい有限値が必要です`);
    }
    return number;
  });
}

function wfcSimpleTiledMemoryPlan({ cells, tileCount, weightsBytes }) {
  if (!Number.isSafeInteger(cells) || cells < 1 || cells > WFC_MAX_OUTPUT_CELLS) {
    throw new Error("wfc-simple-tiledのcell数がmemory planの範囲外です");
  }
  if (!Number.isSafeInteger(tileCount) || tileCount < 1 || tileCount > 8) {
    throw new Error("wfc-simple-tiledのtile数がmemory planの範囲外です");
  }
  if (!Number.isSafeInteger(weightsBytes) || weightsBytes < 1) {
    throw new Error("wfc-simple-tiledのweights bytesが不正です");
  }
  const theoreticalTrailEntries = safeMultiply("wfc-simple-tiled change-trail theoretical entries", cells, tileCount);
  if (theoreticalTrailEntries > WFC_MAX_TRAIL_ENTRIES) {
    throw new Error(`wfc-simple-tiledのchange-trail理論上限が大きすぎます: ${theoreticalTrailEntries} > ${WFC_MAX_TRAIL_ENTRIES}`);
  }
  const maxTrailEntries = Math.max(64, theoreticalTrailEntries);
  const maxQueueEntries = safeAdd("wfc-simple-tiled propagation queue theoretical entries", maxTrailEntries, cells, 1);
  if (maxQueueEntries > WFC_MAX_QUEUE_ENTRIES) {
    throw new Error(`wfc-simple-tiledのpropagation queue理論上限が大きすぎます: ${maxQueueEntries} > ${WFC_MAX_QUEUE_ENTRIES}`);
  }
  const maxDecisions = Math.max(1, Math.min(WFC_MAX_OUTPUT_CELLS, cells));
  const memoryBreakdown = {
    domainBytes: safeMultiply("wfc-simple-tiled domain bytes", cells, Uint16Array.BYTES_PER_ELEMENT),
    trailBytes: safeMultiply("wfc-simple-tiled trail bytes", maxTrailEntries, Int32Array.BYTES_PER_ELEMENT + Uint16Array.BYTES_PER_ELEMENT),
    queueBytes: safeMultiply("wfc-simple-tiled queue bytes", maxQueueEntries, Int32Array.BYTES_PER_ELEMENT),
    initialQueueBytes: safeMultiply("wfc-simple-tiled initial queue bytes", cells, Int32Array.BYTES_PER_ELEMENT),
    workingMaskBytes: Uint16Array.BYTES_PER_ELEMENT,
    decisionBytes: safeMultiply("wfc-simple-tiled decision bytes", maxDecisions, WFC_DECISION_FRAME_BASE_BYTES + tileCount * WFC_DECISION_CANDIDATE_BYTES),
    outputBytes: safeMultiply("wfc-simple-tiled output bytes", cells, Uint8Array.BYTES_PER_ELEMENT),
    weightsBytes,
    compatibilityBytes: safeMultiply("wfc-simple-tiled compatibility bytes", tileCount, WFC_DIRECTIONS.length, Uint16Array.BYTES_PER_ELEMENT),
    adjacencyMetadataBytes: safeMultiply("wfc-simple-tiled adjacency metadata bytes", tileCount, WFC_DIRECTIONS.length, 32 + tileCount * 8),
    entropyCacheBytes: safeMultiply(
      "wfc-simple-tiled entropy cache bytes",
      cells,
      Int32Array.BYTES_PER_ELEMENT + Float64Array.BYTES_PER_ELEMENT + Uint8Array.BYTES_PER_ELEMENT
    ),
    metadataBytes: WFC_SOLVER_METADATA_BYTES
  };
  const estimatedMemoryBytes = Object.values(memoryBreakdown).reduce(
    (sum, value) => safeAdd("wfc-simple-tiled memory estimate", sum, value),
    0
  );
  return Object.freeze({
    theoreticalTrailEntries,
    maxTrailEntries,
    maxQueueEntries,
    maxDecisions,
    estimatedMemoryBytes,
    memoryBreakdown: Object.freeze(memoryBreakdown)
  });
}

export function estimateWfcSimpleTiledMemory({ cellCount, tileCount, weightsBytes } = {}) {
  const normalizedWeightsBytes = weightsBytes === undefined
    ? safeMultiply("wfc-simple-tiled default weights bytes", tileCount, Float64Array.BYTES_PER_ELEMENT)
    : weightsBytes;
  return wfcSimpleTiledMemoryPlan({
    cells: cellCount,
    tileCount,
    weightsBytes: normalizedWeightsBytes
  });
}

function weightedChoice(mask, tiles, weights, random, budget, metrics) {
  const entries = [];
  let total = 0;
  let weightScans = 0;
  let selectionScans = 0;
  for (let index = 0; index < tiles.length; index++) if (mask & (1 << index)) {
    const weight = weights?.[index] ?? 1;
    entries.push({ index, weight });
    total += weight;
    weightScans += 1;
  }
  let cursor = random() * total;
  let selected = entries[entries.length - 1]?.index ?? 0;
  for (const entry of entries) {
    selectionScans += 1;
    cursor -= entry.weight;
    if (cursor <= 0) {
      selected = entry.index;
      break;
    }
  }
  // Simple Tiled clears one bit rather than shifting an Array-backed list.
  // Its removal cost is therefore zero; the two actual candidate scans are
  // still charged individually.
  const evaluations = safeAdd("wfc-simple-tiled candidate ordering evaluations", weightScans, selectionScans);
  budget?.consume("evaluations", evaluations);
  if (metrics) {
    metrics.candidateOrderingWeightScans = safeAdd(
      "wfc-simple-tiled candidate ordering weight scans",
      metrics.candidateOrderingWeightScans,
      weightScans
    );
    metrics.candidateOrderingSelectionScans = safeAdd(
      "wfc-simple-tiled candidate ordering selection scans",
      metrics.candidateOrderingSelectionScans,
      selectionScans
    );
    metrics.candidateOrderingEvaluations = safeAdd(
      "wfc-simple-tiled candidate ordering evaluations",
      metrics.candidateOrderingEvaluations,
      evaluations
    );
  }
  return selected;
}

function wfcSimpleTiled({ inputs, params, random, budget, maxMemoryBytes, maxOutputCells }) {
  assertAllowedParams(params, ["tiles", "adjacency", "weights"], "wfc-simple-tiled.params");
  const source = gridInput(inputs.domain, "wfc-simple-tiled.domain", { maxOutputCells });
  const payload = inputs.domain.value || {};
  const tiles = tileValues(payload, params);
  const adjacency = adjacencyMasks(payload, params, tiles);
  const weights = normalizedWeights(params?.weights ?? payload.weights, tiles.length, "wfc-simple-tiled.weights");
  const all = (1 << tiles.length) - 1;
  const cells = source.width * source.height;
  if (cells > maxOutputCells) throw new Error(`wfc-simple-tiledのdomain countが上限を超えています: ${cells} > ${maxOutputCells}`);
  const solverMemoryPlan = wfcSimpleTiledMemoryPlan({
    cells,
    tileCount: tiles.length,
    weightsBytes: weights.byteLength
  });
  const {
    maxTrailEntries,
    maxQueueEntries,
    maxDecisions,
    estimatedMemoryBytes,
    memoryBreakdown
  } = solverMemoryPlan;
  // A complete first entropy scan is unavoidable.  Count one mask-word visit
  // plus at least one candidate visit per cell before allocating solver state.
  const entropyPreflightEvaluations = safeMultiply("wfc-simple-tiled entropy preflight", cells, 2);
  budget.assertWithin("evaluations", entropyPreflightEvaluations);
  if (estimatedMemoryBytes > maxMemoryBytes) {
    throw new Error(`wfc-simple-tiledのbounded memory予算を満たせません: ${estimatedMemoryBytes} > ${maxMemoryBytes}`);
  }
  const domains = new Uint16Array(cells);
  domains.fill(all);
  if (source.data) {
    for (let index = 0; index < source.data.length; index++) {
      const value = Number(source.data[index]);
      if (value === -1) continue;
      const tileIndex = tiles.indexOf(value);
      if (tileIndex < 0) throw new Error(`wfc-simple-tiled.domain.data[${index}]がtilesにありません: ${String(value)}`);
      domains[index] = 1 << tileIndex;
    }
  }
  const indexAt = (x, y) => y * source.width + x;
  const trailIndices = new Int32Array(maxTrailEntries);
  const trailMasks = new Uint16Array(maxTrailEntries);
  const entropyCounts = new Int32Array(cells);
  const entropyValues = new Float64Array(cells);
  const entropyDirty = new Uint8Array(cells);
  let trailLength = 0;
  let maxTrailLength = 0;
  const decisionStack = [];
  let maxDecisionDepth = 0;
  let entropyEvaluations = 0;
  let entropyWordEvaluations = 0;
  let entropyCandidateEvaluations = 0;
  let propagationEvaluations = 0;
  const metrics = {
    candidateOrderingEvaluations: 0,
    candidateOrderingWeightScans: 0,
    candidateOrderingSelectionScans: 0
  };
  let firstDecisionIndex = null;
  const setDomain = (index, next) => {
    if (next === domains[index]) return;
    if (trailLength >= maxTrailEntries) {
      throw new Error(`wfc-simple-tiledのchange-trail上限を超えました: ${trailLength + 1} > ${maxTrailEntries}`);
    }
    trailIndices[trailLength] = index;
    trailMasks[trailLength] = domains[index];
    trailLength += 1;
    maxTrailLength = Math.max(maxTrailLength, trailLength);
    domains[index] = next;
    entropyDirty[index] = 1;
  };
  const rollback = trailStart => {
    while (trailLength > trailStart) {
      trailLength -= 1;
      domains[trailIndices[trailLength]] = trailMasks[trailLength];
      entropyDirty[trailIndices[trailLength]] = 1;
    }
  };
  const queue = new Int32Array(maxQueueEntries);
  const enqueue = (length, index) => {
    if (length >= queue.length) throw new Error(`wfc-simple-tiledのpropagation queue上限を超えました`);
    queue[length] = index;
    return length + 1;
  };
  const propagate = (seedCells, seedCount = seedCells.length) => {
    let queueLength = 0;
    for (let index = 0; index < seedCount; index++) queueLength = enqueue(queueLength, seedCells[index]);
    for (let cursor = 0; cursor < queueLength; cursor++) {
      budget.consume("steps");
      const index = queue[cursor];
      const x = index % source.width, y = Math.floor(index / source.width);
      for (const direction of WFC_DIRECTIONS) {
        const nx = x + direction.dx, ny = y + direction.dy;
        if (nx < 0 || ny < 0 || nx >= source.width || ny >= source.height) continue;
        const neighbor = indexAt(nx, ny);
        let allowed = 0;
        for (let tileIndex = 0; tileIndex < tiles.length; tileIndex++) if (domains[index] & (1 << tileIndex)) {
          budget.consume("evaluations");
          propagationEvaluations = safeAdd("wfc-simple-tiled propagation evaluations", propagationEvaluations, 1);
          allowed |= adjacency[tileIndex][direction.name];
        }
        budget.consume("evaluations");
        propagationEvaluations = safeAdd("wfc-simple-tiled propagation evaluations", propagationEvaluations, 1);
        const next = domains[neighbor] & allowed;
        if (!next) return false;
        if (next !== domains[neighbor]) {
          setDomain(neighbor, next);
          queueLength = enqueue(queueLength, neighbor);
        }
      }
    }
    return true;
  };
  const initialQueue = new Int32Array(cells);
  let initialQueueLength = 0;
  const evaluateEntropy = index => {
    const state = weightedMaskEntropy(domains[index], weights);
    budget.consume("evaluations", state.evaluations);
    entropyEvaluations = safeAdd("wfc-simple-tiled entropy evaluations", entropyEvaluations, state.evaluations);
    entropyWordEvaluations = safeAdd("wfc-simple-tiled entropy word evaluations", entropyWordEvaluations, state.wordEvaluations);
    entropyCandidateEvaluations = safeAdd("wfc-simple-tiled entropy candidate evaluations", entropyCandidateEvaluations, state.candidateEvaluations);
    entropyCounts[index] = state.count;
    entropyValues[index] = state.entropy;
    entropyDirty[index] = 0;
    return state;
  };
  const refreshEntropyStates = () => {
    for (let index = 0; index < domains.length; index++) if (entropyDirty[index]) evaluateEntropy(index);
  };
  for (let index = 0; index < domains.length; index++) if (evaluateEntropy(index).count === 1) initialQueue[initialQueueLength++] = index;
  if (!propagate(initialQueue, initialQueueLength)) throw new Error("wfc-simple-tiledの初期制約が矛盾しています");
  refreshEntropyStates();
  // Initial propagation establishes the immutable baseline.  Only changes
  // made after a decision are kept in the rollback trail.
  trailLength = 0;
  while (true) {
    refreshEntropyStates();
    let selected = -1;
    let selectedEntropy = Number.POSITIVE_INFINITY;
    for (let index = 0; index < domains.length; index++) {
      if (entropyCounts[index] > 1 && entropyValues[index] < selectedEntropy) {
        selected = index;
        selectedEntropy = entropyValues[index];
      }
    }
    if (selected < 0) break;
    if (firstDecisionIndex === null) firstDecisionIndex = selected;
    const candidates = [];
    let remaining = domains[selected];
    while (remaining) {
      const choice = weightedChoice(remaining, tiles, weights, random, budget, metrics);
      candidates.push(choice);
      remaining &= ~(1 << choice);
    }
    if (decisionStack.length >= maxDecisions) {
      throw new Error(`wfc-simple-tiledのdecision stack上限を超えました: ${decisionStack.length + 1} > ${maxDecisions}`);
    }
    const frame = { trailStart: trailLength, cellIndex: selected, remainingChoices: candidates, nextChoice: 0 };
    decisionStack.push(frame);
    maxDecisionDepth = Math.max(maxDecisionDepth, decisionStack.length);
    budget.consume("nodes");
    setDomain(selected, 1 << frame.remainingChoices[frame.nextChoice++]);
    if (propagate([selected])) continue;
    let recovered = false;
    while (decisionStack.length && !recovered) {
      const current = decisionStack[decisionStack.length - 1];
      while (current.nextChoice < current.remainingChoices.length && !recovered) {
        rollback(current.trailStart);
        budget.consume("backtracks");
        budget.consume("nodes");
        const choice = current.remainingChoices[current.nextChoice++];
        setDomain(current.cellIndex, 1 << choice);
        recovered = propagate([current.cellIndex]);
      }
      if (!recovered) {
        rollback(current.trailStart);
        decisionStack.pop();
      }
    }
    if (!recovered) throw new Error("wfc-simple-tiledの有限backtrackingで解を発見できません");
  }
  const data = Uint8Array.from(domains, mask => tiles[weightedChoice(mask, tiles, weights, random, budget, metrics)]);
  const evaluationCount = safeAdd(
    "wfc-simple-tiled evaluation count",
    entropyEvaluations,
    metrics.candidateOrderingEvaluations,
    propagationEvaluations
  );
  return { map: gridValue("tile-map", source, data, {
    algorithm: "wfc-simple-tiled",
    canonicalStrategy: "finite-single-window",
    requiredHalo: 0,
    tiles,
    adjacency,
    memoryPolicy: "change-trail",
    memoryAggregation: "additive-live-set",
    memoryEstimateBytes: estimatedMemoryBytes,
    memoryBreakdown: Object.freeze(memoryBreakdown),
    memoryPreflight: {
      family: "simple-tiled",
      entropyPreflightEvaluations,
      plannedMemoryBytes: estimatedMemoryBytes,
      beforeAllocation: true
    },
    wfcMemory: {
      domainCount: cells,
      trailCount: maxTrailLength,
      decisionCount: maxDecisionDepth,
      trailLimit: maxTrailEntries,
      decisionLimit: maxDecisions,
      entropyEvaluations,
      entropyWordEvaluations,
      entropyCandidateEvaluations,
      candidateOrderingEvaluations: metrics.candidateOrderingEvaluations,
      candidateOrderingWeightScans: metrics.candidateOrderingWeightScans,
      candidateOrderingSelectionScans: metrics.candidateOrderingSelectionScans,
      candidateOrderingRemovalMoves: 0,
      propagationEvaluations,
      evaluationCount,
      evaluationCategorySum: safeAdd(
        "wfc-simple-tiled evaluation category sum",
        entropyEvaluations,
        metrics.candidateOrderingEvaluations,
        propagationEvaluations
      ),
      firstDecisionIndex
    }
  }) };
}

// Gate E7 reuses the original E0 WFC implementation verbatim.  Exporting the
// identity lets the family registry prove that this is reuse, not a wrapper.
export const runFoundationalWfcSimpleTiled = wfcSimpleTiled;

const EXECUTORS = Object.freeze({
  bsp: runFoundationalBsp,
  "cave-cellular-automata": caveCellularAutomata,
  "poisson-disk": poissonDisk,
  delaunay,
  "minimum-spanning-tree": minimumSpanningTree,
  "fractal-brownian-motion": fractalBrownianMotion,
  "domain-warp": domainWarp,
  "wfc-simple-tiled": wfcSimpleTiled
});

const DEFINITIONS = Object.freeze({
  bsp: { inputs: { bounds: "region-bounds" }, outputs: { rooms: { type: "room-set", maxItems: 256 } }, raw: true, playable: false, costClass: "medium", budget: { iterations: 4096 }, requiredHalo: 0, canonicalStrategy: "finite-single-window", memoryPolicy: "bounded", maxMemoryBytes: 64 * 1024 * 1024, maxOutputCells: MOD3_LIMITS.worldgen45.maxOutputCells },
  "cave-cellular-automata": {
    inputs: { domain: "tile-domain" }, outputs: { mask: "binary-mask" }, raw: true, playable: false, costClass: "medium", budget: { iterations: 32 },
    params: { wallChance: 0.46, iterations: 4, neighborThreshold: 4, maxCellUpdates: 4_000_000 },
    requiredHalo: 4, requiredHaloPolicy: { kind: "parameter-integer", param: "iterations", minimum: 1, maximum: 32 }, canonicalStrategy: "canonical-window", memoryPolicy: "bounded",
    maxMemoryBytes: 64 * 1024 * 1024, maxOutputCells: MOD3_LIMITS.worldgen45.maxOutputCells
  },
  "poisson-disk": { inputs: { bounds: "region-bounds" }, outputs: { points: { type: "point-set", maxItems: POISSON_MAX_POINTS } }, raw: true, playable: false, costClass: "medium", budget: { candidates: 100000 }, requiredHalo: 0, canonicalStrategy: "finite-single-window", memoryPolicy: "bounded" },
  delaunay: { inputs: { points: { type: "point-set", maxItems: DELAUNAY_MAX_POINTS } }, outputs: { graph: "graph" }, raw: true, playable: false, costClass: "medium", budget: { evaluations: 100000 }, requiredHalo: 0, canonicalStrategy: "finite-single-window", memoryPolicy: "bounded" },
  "minimum-spanning-tree": { inputs: { graph: "graph" }, outputs: { graph: "graph" }, raw: true, playable: false, costClass: "light", budget: { evaluations: 100000 }, requiredHalo: 0, canonicalStrategy: "finite-single-window", memoryPolicy: "bounded" },
  "fractal-brownian-motion": { inputs: { bounds: "region-bounds" }, outputs: { field: "scalar-field" }, raw: true, playable: false, costClass: "medium", budget: { iterations: 32 }, params: { octaves: 4, frequency: 0.045, lacunarity: 2, gain: 0.5 }, requiredHalo: 0, canonicalStrategy: "canonical-window", memoryPolicy: "bounded" },
  "domain-warp": {
    inputs: { field: "scalar-field" }, outputs: { field: "scalar-field" }, raw: true, playable: false, costClass: "medium", budget: { iterations: 8 },
    params: { amplitude: 2.5, frequency: 0.08, iterations: 1 },
    requiredHalo: 3, requiredHaloPolicy: { kind: "parameter-ceil", param: "amplitude" }, canonicalStrategy: "canonical-window", memoryPolicy: "bounded"
  },
  "wfc-simple-tiled": {
    inputs: { domain: { type: "tile-domain", maxItems: WFC_MAX_OUTPUT_CELLS } },
    outputs: { map: { type: "tile-map", maxItems: WFC_MAX_OUTPUT_CELLS } },
    raw: true,
    playable: false,
    costClass: "heavy",
    budget: WFC_BUDGET,
    requiredHalo: 0,
    canonicalStrategy: "finite-single-window",
    memoryPolicy: "change-trail",
    maxMemoryBytes: 64 * 1024 * 1024,
    maxOutputCells: WFC_MAX_OUTPUT_CELLS
  }
});

export const FOUNDATIONAL_ALGORITHM_KINDS = E0_KINDS;
export const E0_ALGORITHM_KINDS = E0_KINDS;
export const FOUNDATIONAL_ALGORITHM_DEFINITIONS = Object.freeze(Object.fromEntries(
  E0_KINDS.map(kind => [kind, Object.freeze({ kind, ...DEFINITIONS[kind] })])
));

export function isFoundationalAlgorithmKind(kind) {
  return E0_KIND_SET.has(kind);
}

export function registerFoundationalAlgorithmKernels(registry) {
  if (!registry || typeof registry.register !== "function") throw new Error("AlgorithmKernelRegistryが必要です");
  for (const kind of E0_KINDS) registry.register(FOUNDATIONAL_ALGORITHM_DEFINITIONS[kind], EXECUTORS[kind]);
  return registry;
}

export function createFoundationalAlgorithmKernelRegistry() {
  return registerFoundationalAlgorithmKernels(createAlgorithmKernelRegistry()).freeze();
}

export const createE0AlgorithmKernelRegistry = createFoundationalAlgorithmKernelRegistry;

export function executeFoundationalAlgorithm(kind, inputs, options = {}) {
  if (!E0_KIND_SET.has(kind)) throw new Error(`E0で未登録のAlgorithm kindです: ${String(kind)}`);
  const registry = options.registry || createFoundationalAlgorithmKernelRegistry();
  return executeAlgorithmKernel(kind, inputs, { ...options, registry });
}

export function foundationalAlgorithmDefinition(kind) {
  if (!E0_KIND_SET.has(kind)) throw new Error(`E0で未登録のAlgorithm kindです: ${String(kind)}`);
  return FOUNDATIONAL_ALGORITHM_DEFINITIONS[kind];
}

export function foundationalAlgorithmKindCount() {
  return E0_KINDS.length;
}

export function foundationalAlgorithmCatalogSubset() {
  return Object.freeze(E0_KINDS.map(kind => ({
    kind,
    definition: FOUNDATIONAL_ALGORITHM_DEFINITIONS[kind]
  })));
}

// Keep the E0 subset tied to the global catalog without changing the default registry.
if (!E0_KINDS.every(kind => WORLDGEN45_ALGORITHM_KINDS.includes(kind))) {
  throw new Error("E0 Algorithm kindがWorldGen 4.5 catalogにありません");
}
