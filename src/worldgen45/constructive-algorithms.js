import { MOD3_LIMITS, WORLDGEN45_ALGORITHM_KINDS } from "../mods3/constants.js";
import { createAlgorithmKernelRegistry } from "./algorithm-kernel-registry.js";
import { executeAlgorithmKernel } from "./algorithm-kernel-runtime.js";
import { boundsContains, normalizeWorldgen45Bounds } from "./canonical-window.js";
import { createTypedValue } from "./types.js";
import { FOUNDATIONAL_ALGORITHM_DEFINITIONS, runFoundationalBsp } from "./foundational-algorithms.js";

const CONSTRUCTIVE_KINDS = Object.freeze([
  "bsp",
  "weighted-bsp",
  "room-scatter",
  "room-packing",
  "drunkards-walk",
  "multi-walker",
  "tunneling",
  "room-corridor"
]);
const CONSTRUCTIVE_KIND_SET = new Set(CONSTRUCTIVE_KINDS);
const CONSTRUCTIVE_CANONICAL_STRATEGY = "finite-single-window";
const MAX_ROOM_ITEMS = 256;
const MAX_PATH_ITEMS = 256;
export const TUNNELING_MAX_ROOM_ITEMS = 180;
const MAX_WALKERS = 64;
const MAX_CANDIDATES = 1_000_000;
const MAX_MEMORY_BYTES = 64 * 1024 * 1024;
const MAX_OUTPUT_CELLS = MOD3_LIMITS.worldgen45.maxOutputCells;
const DIRECTIONS = Object.freeze([
  Object.freeze({ dx: 1, dy: 0 }),
  Object.freeze({ dx: -1, dy: 0 }),
  Object.freeze({ dx: 0, dy: 1 }),
  Object.freeze({ dx: 0, dy: -1 })
]);

function isPlainObject(value) {
  if (!value || typeof value !== "object") return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function integerParameter(value, fallback, minimum, maximum, path) {
  if (value === undefined) return fallback;
  const number = Number(value);
  if (!Number.isInteger(number) || number < minimum || number > maximum) {
    throw new Error(`${path}は${minimum}〜${maximum}の整数が必要です`);
  }
  return number;
}

function finiteParameter(value, fallback, minimum, maximum, path) {
  if (value === undefined) return fallback;
  const number = Number(value);
  if (!Number.isFinite(number) || number < minimum || number > maximum) {
    throw new Error(`${path}は${minimum}〜${maximum}の有限値が必要です`);
  }
  return number;
}

function inputBounds(invocation, path = "constructive.bounds") {
  const value = invocation.inputs?.bounds;
  if (!value || value.type !== "region-bounds") throw new Error(`${path}にはregion-boundsのbounds inputが必要です`);
  return normalizeWorldgen45Bounds(value.value, `$${path}`);
}

function executionLimits(invocation, bounds, breakdownOrExtraBytes, path) {
  const outputCells = bounds.width * bounds.height;
  const maxOutputCells = Number(invocation.maxOutputCells ?? MAX_OUTPUT_CELLS);
  const maxMemoryBytes = Number(invocation.maxMemoryBytes ?? MAX_MEMORY_BYTES);
  if (outputCells > maxOutputCells) throw new Error(`${path}の出力セル数が上限を超えています: ${outputCells} > ${maxOutputCells}`);
  const memoryBreakdown = typeof breakdownOrExtraBytes === "number"
    ? { outputRegionBytes: outputCells, algorithmWorkingBytes: breakdownOrExtraBytes }
    : { outputRegionBytes: outputCells, ...(breakdownOrExtraBytes || {}) };
  const memoryEstimateBytes = Object.values(memoryBreakdown).reduce((sum, value) => sum + Number(value), 0);
  if (memoryEstimateBytes > maxMemoryBytes) {
    throw new Error(`${path}の内部memoryがmaxMemoryBytesを超えています: ${memoryEstimateBytes} > ${maxMemoryBytes}`);
  }
  return Object.freeze({
    outputCells,
    maxOutputCells,
    maxMemoryBytes,
    memoryEstimateBytes,
    memoryBreakdown: Object.freeze({ ...memoryBreakdown })
  });
}

function roomDimensions(bounds, params, path) {
  const maximumWidth = Math.min(bounds.width, 128);
  const maximumHeight = Math.min(bounds.height, 128);
  const maxWidth = integerParameter(params?.maxRoomWidth, Math.min(12, maximumWidth), 1, maximumWidth, `${path}.maxRoomWidth`);
  const maxHeight = integerParameter(params?.maxRoomHeight, Math.min(10, maximumHeight), 1, maximumHeight, `${path}.maxRoomHeight`);
  const minWidth = integerParameter(params?.minRoomWidth, Math.min(4, maxWidth), 1, maxWidth, `${path}.minRoomWidth`);
  const minHeight = integerParameter(params?.minRoomHeight, Math.min(4, maxHeight), 1, maxHeight, `${path}.minRoomHeight`);
  return Object.freeze({ minWidth, maxWidth, minHeight, maxHeight });
}

function chooseInteger(random, minimum, maximum) {
  if (maximum <= minimum) return minimum;
  return minimum + Math.min(maximum - minimum, Math.floor(random() * (maximum - minimum + 1)));
}

function chooseIndex(random, length) {
  if (length < 1) throw new Error("Constructive Algorithmの候補が空です");
  return Math.min(length - 1, Math.floor(random() * length));
}

function roomBoundsWithin(outer, room) {
  return boundsContains(outer, room);
}

function roomCenter(bounds) {
  return Object.freeze({
    x: bounds.x + Math.floor((bounds.width - 1) / 2),
    y: bounds.y + Math.floor((bounds.height - 1) / 2)
  });
}

function makeRoom(id, bounds, index = 0, metadata = {}) {
  const normalized = normalizeWorldgen45Bounds(bounds, `$room[${index}].bounds`);
  return Object.freeze({
    id: String(id),
    bounds: normalized,
    center: roomCenter(normalized),
    area: normalized.width * normalized.height,
    ...metadata
  });
}

function roomSetValue(bounds, items, metadata = {}) {
  return createTypedValue("room-set", {
    bounds,
    items,
    count: items.length,
    canonicalStrategy: CONSTRUCTIVE_CANONICAL_STRATEGY,
    cropPolicy: "full-item-containment",
    ...metadata
  });
}

function pathSetValue(bounds, items, metadata = {}) {
  return createTypedValue("path-set", {
    bounds,
    items,
    count: items.length,
    canonicalStrategy: CONSTRUCTIVE_CANONICAL_STRATEGY,
    cropPolicy: "full-item-containment",
    ...metadata
  });
}

function gridValue(type, bounds, data, metadata = {}) {
  return createTypedValue(type, {
    bounds,
    width: bounds.width,
    height: bounds.height,
    data,
    tiles: [0, 1],
    canonicalStrategy: CONSTRUCTIVE_CANONICAL_STRATEGY,
    ...metadata
  });
}

function rectanglesOverlap(left, right, margin = 0) {
  return left.x < right.x + right.width + margin
    && right.x < left.x + left.width + margin
    && left.y < right.y + right.height + margin
    && right.y < left.y + left.height + margin;
}

function roomSetInput(value, path = "constructive.rooms", { maxItems = MAX_ROOM_ITEMS } = {}) {
  if (!value || value.type !== "room-set") throw new Error(`${path}にはroom-setのtyped inputが必要です`);
  const payload = value.value;
  if (!isPlainObject(payload) || !Array.isArray(payload.items) || payload.items.length < 1 || payload.items.length > maxItems) {
    throw new Error(`${path}.value.itemsが不正です`);
  }
  if (payload.count !== undefined && (!Number.isInteger(payload.count) || payload.count !== payload.items.length)) {
    throw new Error(`${path}.value.countがitemsと一致しません`);
  }
  const items = [];
  const ids = new Set();
  let inferred = null;
  for (const [index, source] of payload.items.entries()) {
    if (!isPlainObject(source)) throw new Error(`${path}.value.items[${index}]が不正です`);
    const bounds = normalizeWorldgen45Bounds(source.bounds, `${path}.value.items[${index}].bounds`);
    const id = String(source.id ?? `room-${index + 1}`);
    if (ids.has(id)) throw new Error(`${path}.value.itemsのroom IDが重複しています: ${id}`);
    ids.add(id);
    inferred = inferred
      ? {
        x: Math.min(inferred.x, bounds.x),
        y: Math.min(inferred.y, bounds.y),
        width: Math.max(inferred.x + inferred.width, bounds.x + bounds.width) - Math.min(inferred.x, bounds.x),
        height: Math.max(inferred.y + inferred.height, bounds.y + bounds.height) - Math.min(inferred.y, bounds.y)
      }
      : bounds;
    const sourceCenter = source.center && isPlainObject(source.center)
      && Number.isFinite(Number(source.center.x)) && Number.isFinite(Number(source.center.y))
      ? { sourceCenter: { x: Number(source.center.x), y: Number(source.center.y) } }
      : {};
    items.push(makeRoom(id, bounds, index, sourceCenter));
  }
  const declaredBounds = payload.bounds === undefined ? inferred : normalizeWorldgen45Bounds(payload.bounds, `${path}.value.bounds`);
  if (!items.every(room => roomSetBoundsContains(declaredBounds, room.bounds))) {
    throw new Error(`${path}.value.itemsのroomがset boundsの範囲外です`);
  }
  return Object.freeze({ bounds: declaredBounds, items: Object.freeze(items.sort((left, right) => left.id < right.id ? -1 : left.id > right.id ? 1 : 0)) });
}

function roomSetBoundsContains(outer, inner) {
  return inner.x >= outer.x && inner.y >= outer.y
    && inner.x + inner.width <= outer.x + outer.width
    && inner.y + inner.height <= outer.y + outer.height;
}

function orthogonalPoints(from, to, firstAxis) {
  const turn = firstAxis === "vertical"
    ? { x: from.x, y: to.y }
    : { x: to.x, y: from.y };
  const points = [from];
  if (turn.x !== from.x || turn.y !== from.y) points.push(turn);
  if (to.x !== turn.x || to.y !== turn.y) points.push(to);
  return Object.freeze(points.map(point => Object.freeze({ x: point.x, y: point.y })));
}

function manhattan(left, right) {
  return Math.abs(left.x - right.x) + Math.abs(left.y - right.y);
}

function segmentLength(points) {
  let length = 0;
  for (let index = 1; index < points.length; index++) length += manhattan(points[index - 1], points[index]);
  return length;
}

function carveRectangle(data, bounds, roomBounds, budget) {
  for (let y = roomBounds.y; y < roomBounds.y + roomBounds.height; y++) {
    for (let x = roomBounds.x; x < roomBounds.x + roomBounds.width; x++) {
      budget.consume("steps");
      data[(y - bounds.y) * bounds.width + x - bounds.x] = 1;
    }
  }
}

function carveSegment(data, bounds, from, to, width, budget, exactWidth = false) {
  const half = Math.max(0, Math.floor((width - 1) / 2));
  const upper = exactWidth ? width - half - 1 : half;
  const horizontal = from.y === to.y;
  const length = horizontal ? Math.abs(to.x - from.x) : Math.abs(to.y - from.y);
  const direction = horizontal ? Math.sign(to.x - from.x) || 1 : Math.sign(to.y - from.y) || 1;
  for (let offset = 0; offset <= length; offset++) {
    const centerX = horizontal ? from.x + offset * direction : from.x;
    const centerY = horizontal ? from.y : from.y + offset * direction;
    for (let cross = -half; cross <= upper; cross++) {
      const x = horizontal ? centerX : centerX + cross;
      const y = horizontal ? centerY + cross : centerY;
      if (x < bounds.x || y < bounds.y || x >= bounds.x + bounds.width || y >= bounds.y + bounds.height) continue;
      budget.consume("steps");
      data[(y - bounds.y) * bounds.width + x - bounds.x] = 1;
    }
  }
}

function carvePolyline(data, bounds, points, width, budget, exactWidth = false) {
  for (let index = 1; index < points.length; index++) carveSegment(data, bounds, points[index - 1], points[index], width, budget, exactWidth);
  if (exactWidth) {
    // Axis-independent square caps/joins keep the full footprint at every
    // elbow and room entrance. Even widths assign their extra cell to +x/+y,
    // regardless of traversal direction. Clipping counts only in-bounds work.
    const lower = -Math.floor((width - 1) / 2), upper = lower + width - 1;
    for (const point of points) for (let dy = lower; dy <= upper; dy++) for (let dx = lower; dx <= upper; dx++) {
      const x = point.x + dx, y = point.y + dy;
      if (x < bounds.x || y < bounds.y || x >= bounds.x + bounds.width || y >= bounds.y + bounds.height) continue;
      budget.consume('steps');
      data[(y - bounds.y) * bounds.width + x - bounds.x] = 1;
    }
  }
}

function runWeightedBsp({ inputs, params, random, budget, maxMemoryBytes, maxOutputCells }) {
  const bounds = inputBounds({ inputs }, "weighted-bsp.bounds");
  const minimum = integerParameter(params?.minRoomSize, 4, 2, Math.max(2, Math.min(bounds.width, bounds.height)), "weighted-bsp.minRoomSize");
  const maxRooms = integerParameter(params?.maxRooms, 32, 1, MAX_ROOM_ITEMS, "weighted-bsp.maxRooms");
  const orientationBias = finiteParameter(params?.orientationBias, 0.5, 0, 1, "weighted-bsp.orientationBias");
  const minSplitRatio = finiteParameter(params?.minSplitRatio, 0.25, 0.1, 0.49, "weighted-bsp.minSplitRatio");
  const maxSplitRatio = finiteParameter(params?.maxSplitRatio, 0.75, 0.51, 0.9, "weighted-bsp.maxSplitRatio");
  const limits = executionLimits({ maxMemoryBytes, maxOutputCells }, bounds, {
    pendingPartitionsBytes: maxRooms * 96,
    roomSnapshotBytes: maxRooms * 384,
    splitMetadataBytes: maxRooms * 64,
    metadataSnapshotBytes: 32_768
  }, "weighted-bsp");
  const pending = [bounds];
  const rooms = [];
  const orientationCounts = { width: 0, height: 0 };
  const splitRatios = [];
  let cursor = 0;
  while (cursor < pending.length && rooms.length < maxRooms) {
    const current = pending[cursor++];
    budget.consume("iterations");
    const canSplitWidth = current.width >= minimum * 2 + 2;
    const canSplitHeight = current.height >= minimum * 2 + 2;
    if (!canSplitWidth && !canSplitHeight) {
      rooms.push(makePartitionRoom(current, rooms.length, "weighted-bsp"));
      continue;
    }
    const widthWeight = Math.pow(current.width, 1 + orientationBias);
    const heightWeight = Math.pow(current.height, 1 + (1 - orientationBias));
    const splitWidth = canSplitWidth && (!canSplitHeight || random() < widthWeight / (widthWeight + heightWeight));
    const axis = splitWidth ? "width" : "height";
    const length = splitWidth ? current.width : current.height;
    const low = minimum + 1;
    const high = length - minimum - 1;
    if (low > high || rooms.length + (pending.length - cursor) + 1 >= maxRooms) {
      rooms.push(makePartitionRoom(current, rooms.length, "weighted-bsp"));
      continue;
    }
    const ratio = minSplitRatio + random() * (maxSplitRatio - minSplitRatio);
    const cut = Math.max(low, Math.min(high, Math.round(length * ratio)));
    splitRatios.push(ratio);
    orientationCounts[axis] += 1;
    if (splitWidth) {
      pending.push(
        { x: current.x, y: current.y, width: cut, height: current.height },
        { x: current.x + cut, y: current.y, width: current.width - cut, height: current.height }
      );
    } else {
      pending.push(
        { x: current.x, y: current.y, width: current.width, height: cut },
        { x: current.x, y: current.y + cut, width: current.width, height: current.height - cut }
      );
    }
  }
  while (cursor < pending.length && rooms.length < maxRooms) {
    budget.consume("iterations");
    rooms.push(makePartitionRoom(pending[cursor++], rooms.length, "weighted-bsp"));
  }
  if (!rooms.length) rooms.push(makePartitionRoom(bounds, 0, "weighted-bsp"));
  return {
    rooms: roomSetValue(bounds, rooms, {
      algorithm: "weighted-bsp",
      placementStrategy: "weighted-axis-and-ratio-partition",
      orientationBias,
      orientationCounts,
      splitRatios,
      splitCount: splitRatios.length,
      memoryEstimateBytes: limits.memoryEstimateBytes,
      memoryBreakdown: limits.memoryBreakdown
    })
  };
}

function makePartitionRoom(partition, index, algorithm) {
  const insetX = Math.min(1, Math.floor((partition.width - 1) / 4));
  const insetY = Math.min(1, Math.floor((partition.height - 1) / 4));
  const width = Math.max(1, partition.width - insetX * 2);
  const height = Math.max(1, partition.height - insetY * 2);
  return makeRoom(`room-${index + 1}`, {
    x: partition.x + insetX,
    y: partition.y + insetY,
    width,
    height
  }, index, { partition: partition, algorithm });
}

function runRoomScatter({ inputs, params, random, budget, maxMemoryBytes, maxOutputCells }) {
  const bounds = inputBounds({ inputs }, "room-scatter.bounds");
  const dimensions = roomDimensions(bounds, params, "room-scatter");
  const roomCount = integerParameter(params?.roomCount, 16, 1, MAX_ROOM_ITEMS, "room-scatter.roomCount");
  const maxCandidates = integerParameter(params?.maxCandidates, Math.min(MAX_CANDIDATES, roomCount * 24), 1, MAX_CANDIDATES, "room-scatter.maxCandidates");
  const margin = integerParameter(params?.margin, 1, 0, 32, "room-scatter.margin");
  const limits = executionLimits({ maxMemoryBytes, maxOutputCells }, bounds, {
    candidateRoomBytes: roomCount * 512,
    rejectionWorkingBytes: roomCount * 64,
    metadataSnapshotBytes: 32_768
  }, "room-scatter");
  const rooms = [];
  let candidateAttempts = 0;
  let rejectedOverlap = 0;
  while (candidateAttempts < maxCandidates && rooms.length < roomCount) {
    budget.consume("candidates");
    candidateAttempts += 1;
    const width = chooseInteger(random, dimensions.minWidth, dimensions.maxWidth);
    const height = chooseInteger(random, dimensions.minHeight, dimensions.maxHeight);
    const x = bounds.x + chooseInteger(random, 0, bounds.width - width);
    const y = bounds.y + chooseInteger(random, 0, bounds.height - height);
    const candidate = { x, y, width, height };
    if (rooms.some(room => rectanglesOverlap(room.bounds, candidate, margin))) {
      rejectedOverlap += 1;
      continue;
    }
    rooms.push(makeRoom(`room-${rooms.length + 1}`, candidate, rooms.length, { placementAttempt: candidateAttempts }));
  }
  if (!rooms.length) {
    const width = Math.min(dimensions.minWidth, bounds.width);
    const height = Math.min(dimensions.minHeight, bounds.height);
    rooms.push(makeRoom("room-1", {
      x: bounds.x + Math.floor((bounds.width - width) / 2),
      y: bounds.y + Math.floor((bounds.height - height) / 2),
      width,
      height
    }, 0, { placementAttempt: candidateAttempts }));
  }
  return {
    rooms: roomSetValue(bounds, rooms, {
      algorithm: "room-scatter",
      placementStrategy: "random-rejection-scatter",
      targetRoomCount: roomCount,
      candidateAttempts,
      rejectedOverlap,
      margin,
      memoryEstimateBytes: limits.memoryEstimateBytes,
      memoryBreakdown: limits.memoryBreakdown
    })
  };
}

function runRoomPacking({ inputs, params, random, budget, maxMemoryBytes, maxOutputCells }) {
  const bounds = inputBounds({ inputs }, "room-packing.bounds");
  const dimensions = roomDimensions(bounds, params, "room-packing");
  const roomCount = integerParameter(params?.roomCount, 16, 1, MAX_ROOM_ITEMS, "room-packing.roomCount");
  const maxCandidates = integerParameter(params?.maxCandidates, Math.min(MAX_CANDIDATES, roomCount * bounds.width * 2), 1, MAX_CANDIDATES, "room-packing.maxCandidates");
  const margin = integerParameter(params?.margin, 1, 0, 32, "room-packing.margin");
  const limits = executionLimits({ maxMemoryBytes, maxOutputCells }, bounds, {
    desiredRoomBytes: roomCount * 384,
    placedRoomBytes: roomCount * 768,
    candidateWorkingBytes: 4_096,
    metadataSnapshotBytes: 32_768
  }, "room-packing");
  const desired = [];
  for (let index = 0; index < roomCount; index++) {
    const width = chooseInteger(random, dimensions.minWidth, dimensions.maxWidth);
    const height = chooseInteger(random, dimensions.minHeight, dimensions.maxHeight);
    desired.push({
      id: `room-${index + 1}`,
      width,
      height,
      desiredX: bounds.x + chooseInteger(random, 0, bounds.width - width),
      desiredY: bounds.y + chooseInteger(random, 0, bounds.height - height)
    });
  }
  desired.sort((left, right) => {
    const areaDifference = right.width * right.height - left.width * left.height;
    if (areaDifference !== 0) return areaDifference;
    return left.id < right.id ? -1 : left.id > right.id ? 1 : 0;
  });
  const rooms = [];
  const placementOrder = [];
  let candidateEvaluations = 0;
  let rejectedNoSpace = 0;
  const hostCandidateBudget = budget.limits.candidates ?? Number.MAX_SAFE_INTEGER;
  const effectiveMaxCandidates = Math.min(maxCandidates, hostCandidateBudget);
  if (effectiveMaxCandidates < 1) throw new Error("room-packing.maxCandidatesの実効上限は1以上が必要です");
  for (const spec of desired) {
    let placed = null;
    for (let y = bounds.y; y <= bounds.y + bounds.height - spec.height && !placed && candidateEvaluations < effectiveMaxCandidates; y++) {
      for (let x = bounds.x; x <= bounds.x + bounds.width - spec.width && candidateEvaluations < effectiveMaxCandidates; x++) {
        budget.consume("candidates");
        candidateEvaluations += 1;
        const candidate = { x, y, width: spec.width, height: spec.height };
        if (rooms.some(room => rectanglesOverlap(room.bounds, candidate, margin))) continue;
        placed = candidate;
        break;
      }
    }
    if (!placed) {
      rejectedNoSpace += 1;
      continue;
    }
    const room = makeRoom(spec.id, placed, rooms.length, { desiredX: spec.desiredX, desiredY: spec.desiredY });
    rooms.push(room);
    placementOrder.push(room.id);
  }
  if (!rooms.length) throw new Error("room-packingが配置可能なroomを生成できませんでした");
  const candidateLimitReached = candidateEvaluations >= effectiveMaxCandidates && rooms.length < desired.length;
  return {
    rooms: roomSetValue(bounds, rooms, {
      algorithm: "room-packing",
      placementStrategy: "area-descending-bottom-left",
      placementOrder,
      candidateEvaluations,
      rejectedNoSpace,
      margin,
      packedRoomCount: rooms.length,
      candidateLimit: effectiveMaxCandidates,
      effectiveMaxCandidates,
      candidateLimitReached,
      termination: candidateLimitReached ? "candidate-limit" : "complete",
      memoryEstimateBytes: limits.memoryEstimateBytes,
      memoryBreakdown: limits.memoryBreakdown
    })
  };
}

function walkStart(bounds, params, path) {
  const x = integerParameter(params?.startX, bounds.x + Math.floor(bounds.width / 2), bounds.x, bounds.x + bounds.width - 1, `${path}.startX`);
  const y = integerParameter(params?.startY, bounds.y + Math.floor(bounds.height / 2), bounds.y, bounds.y + bounds.height - 1, `${path}.startY`);
  return Object.freeze({ x, y });
}

function runDrunkardsWalk({ inputs, params, random, budget, maxMemoryBytes, maxOutputCells }) {
  const bounds = inputBounds({ inputs }, "drunkards-walk.bounds");
  const cells = bounds.width * bounds.height;
  const fillRatio = finiteParameter(params?.fillRatio, 0.42, 0.01, 1, "drunkards-walk.fillRatio");
  const maxSteps = integerParameter(params?.maxSteps, Math.min(MAX_CANDIDATES, cells * 12), 1, MAX_CANDIDATES, "drunkards-walk.maxSteps");
  const limits = executionLimits({ maxMemoryBytes, maxOutputCells }, bounds, {
    walkDataBytes: cells,
    walkStateBytes: 4_096,
    metadataSnapshotBytes: 32_768
  }, "drunkards-walk");
  const data = new Uint8Array(cells);
  const start = walkStart(bounds, params, "drunkards-walk");
  let x = start.x;
  let y = start.y;
  let uniqueCells = 0;
  let boundaryBounces = 0;
  let walkSteps = 0;
  const mark = (nextX, nextY) => {
    const index = (nextY - bounds.y) * bounds.width + nextX - bounds.x;
    if (!data[index]) {
      data[index] = 1;
      uniqueCells += 1;
    }
  };
  mark(x, y);
  const targetCells = Math.max(1, Math.floor(cells * fillRatio));
  while (uniqueCells < targetCells && walkSteps < maxSteps) {
    budget.consume("steps");
    walkSteps += 1;
    const direction = DIRECTIONS[chooseIndex(random, DIRECTIONS.length)];
    const nextX = x + direction.dx;
    const nextY = y + direction.dy;
    if (nextX < bounds.x || nextY < bounds.y || nextX >= bounds.x + bounds.width || nextY >= bounds.y + bounds.height) {
      boundaryBounces += 1;
      continue;
    }
    x = nextX;
    y = nextY;
    mark(x, y);
  }
  return {
    mask: gridValue("binary-mask", bounds, data, {
      algorithm: "drunkards-walk",
      fillRatio,
      targetCells,
      uniqueCells,
      walkSteps,
      boundaryBounces,
      start,
      termination: uniqueCells >= targetCells ? "target-reached" : "step-limit",
      memoryEstimateBytes: limits.memoryEstimateBytes,
      memoryBreakdown: limits.memoryBreakdown
    })
  };
}

function walkerStart(bounds, index, count) {
  const fraction = count === 1 ? 0.5 : index / (count - 1);
  return {
    x: bounds.x + Math.floor((bounds.width - 1) * fraction),
    y: index % 2 === 0 ? bounds.y : bounds.y + bounds.height - 1
  };
}

function runMultiWalker({ inputs, params, random, budget, maxMemoryBytes, maxOutputCells }) {
  const bounds = inputBounds({ inputs }, "multi-walker.bounds");
  const cells = bounds.width * bounds.height;
  const walkerCount = integerParameter(params?.walkers, 4, 2, MAX_WALKERS, "multi-walker.walkers");
  const fillRatio = finiteParameter(params?.fillRatio, 0.5, 0.01, 1, "multi-walker.fillRatio");
  const maxSteps = integerParameter(params?.maxSteps, Math.min(MAX_CANDIDATES, cells * 10), 1, MAX_CANDIDATES, "multi-walker.maxSteps");
  const limits = executionLimits({ maxMemoryBytes, maxOutputCells }, bounds, {
    walkerDataBytes: cells,
    walkerStateBytes: walkerCount * 64,
    metadataSnapshotBytes: 32_768
  }, "multi-walker");
  const data = new Uint8Array(cells);
  const positions = Array.from({ length: walkerCount }, (_, index) => walkerStart(bounds, index, walkerCount));
  const walkerStepCounts = new Array(walkerCount).fill(0);
  const walkerStarts = positions.map(position => ({ ...position }));
  let uniqueCells = 0;
  const mark = (position) => {
    const index = (position.y - bounds.y) * bounds.width + position.x - bounds.x;
    if (!data[index]) {
      data[index] = 1;
      uniqueCells += 1;
    }
  };
  positions.forEach(mark);
  const targetCells = Math.max(1, Math.floor(cells * fillRatio));
  let totalSteps = 0;
  let boundaryBounces = 0;
  while (uniqueCells < targetCells && totalSteps < maxSteps) {
    budget.consume("steps");
    const walkerIndex = totalSteps % walkerCount;
    const position = positions[walkerIndex];
    const direction = DIRECTIONS[chooseIndex(random, DIRECTIONS.length)];
    const nextX = position.x + direction.dx;
    const nextY = position.y + direction.dy;
    if (nextX < bounds.x || nextY < bounds.y || nextX >= bounds.x + bounds.width || nextY >= bounds.y + bounds.height) {
      boundaryBounces += 1;
    } else {
      position.x = nextX;
      position.y = nextY;
      mark(position);
    }
    walkerStepCounts[walkerIndex] += 1;
    totalSteps += 1;
  }
  return {
    mask: gridValue("binary-mask", bounds, data, {
      algorithm: "multi-walker",
      walkerCount,
      walkerStarts,
      walkerStepCounts,
      roundRobin: true,
      fillRatio,
      targetCells,
      uniqueCells,
      totalSteps,
      boundaryBounces,
      termination: uniqueCells >= targetCells ? "target-reached" : "step-limit",
      memoryEstimateBytes: limits.memoryEstimateBytes,
      memoryBreakdown: limits.memoryBreakdown
    })
  };
}

function runTunneling({ inputs, params, random, budget, maxMemoryBytes, maxOutputCells }) {
  const source = roomSetInput(inputs.rooms, "tunneling.rooms", { maxItems: TUNNELING_MAX_ROOM_ITEMS });
  const maxPaths = integerParameter(params?.maxPaths, MAX_PATH_ITEMS, 1, MAX_PATH_ITEMS, "tunneling.maxPaths");
  const limits = executionLimits({ maxMemoryBytes, maxOutputCells }, source.bounds, {
    roomSnapshotBytes: source.items.length * 768,
    pairEvaluationWorkspaceBytes: source.items.length * 128,
    pathSnapshotBytes: maxPaths * 512,
    metadataSnapshotBytes: 32_768
  }, "tunneling");
  const connected = [source.items[0]];
  const remaining = source.items.slice(1);
  const paths = [];
  const graphEdges = [];
  let evaluations = 0;
  while (remaining.length && paths.length < maxPaths) {
    let best = null;
    for (const left of connected) {
      for (const right of remaining) {
        budget.consume("evaluations");
        evaluations += 1;
        const distance = manhattan(left.center, right.center);
        const candidate = { left, right, distance };
        if (!best || distance < best.distance
          || (distance === best.distance && `${left.id}:${right.id}` < `${best.left.id}:${best.right.id}`)) best = candidate;
      }
    }
    if (!best) break;
    const firstAxis = random() < 0.5 ? "horizontal" : "vertical";
    const points = orthogonalPoints(best.left.center, best.right.center, firstAxis);
    const path = Object.freeze({
      id: `tunnel-${paths.length + 1}`,
      fromRoom: best.left.id,
      toRoom: best.right.id,
      points,
      axisOrder: firstAxis,
      length: segmentLength(points)
    });
    paths.push(path);
    graphEdges.push(Object.freeze({ from: best.left.id, to: best.right.id, weight: best.distance }));
    connected.push(best.right);
    remaining.splice(remaining.indexOf(best.right), 1);
  }
  return {
    paths: pathSetValue(source.bounds, paths, {
      algorithm: "tunneling",
      roomCount: source.items.length,
      connectedRoomCount: connected.length,
      tunnelCount: paths.length,
      connectedRoomGraph: { nodes: connected.map(room => room.id), edges: graphEdges },
      evaluations,
      maxRoomItems: TUNNELING_MAX_ROOM_ITEMS,
      worstCaseEvaluations: Math.floor(source.items.length * (source.items.length - 1) * (source.items.length + 1) / 6),
      memoryEstimateBytes: limits.memoryEstimateBytes,
      memoryBreakdown: limits.memoryBreakdown
    })
  };
}

function runRoomCorridor({ inputs, params, random, budget, maxMemoryBytes, maxOutputCells, context }) {
  const source = roomSetInput(inputs.rooms, "room-corridor.rooms");
  const corridorWidth = integerParameter(params?.corridorWidth, 1, 1, 8, "room-corridor.corridorWidth");
  const exactWidth = context?.generationIdentityVersion === 'mme-generation-v2';
  const extraEdges = integerParameter(params?.extraEdges, 0, 0, Math.min(64, source.items.length * 2), "room-corridor.extraEdges");
  const candidatePairCount = Math.max(0, (source.items.length * (source.items.length - 1)) / 2 - Math.max(0, source.items.length - 1));
  const limits = executionLimits({ maxMemoryBytes, maxOutputCells }, source.bounds, {
    roomSnapshotBytes: source.items.length * 768,
    pairCandidateArrayBytes: candidatePairCount * 128,
    edgeWorkingBytes: Math.min(64, source.items.length * 2) * 512,
    metadataSnapshotBytes: 32_768
  }, "room-corridor");
  const data = new Uint8Array(limits.outputCells);
  for (const room of source.items) carveRectangle(data, source.bounds, room.bounds, budget);
  const corridorEdges = [];
  const addEdge = (left, right, edgeKind) => {
    const axis = random() < 0.5 ? "horizontal" : "vertical";
    const points = orthogonalPoints(left.center, right.center, axis);
    carvePolyline(data, source.bounds, points, corridorWidth, budget, exactWidth);
    corridorEdges.push(Object.freeze({ fromRoom: left.id, toRoom: right.id, kind: edgeKind, points, length: segmentLength(points) }));
  };
  for (let index = 1; index < source.items.length; index++) addEdge(source.items[index - 1], source.items[index], "backbone");
  const candidates = [];
  let candidatePairEvaluations = 0;
  for (let left = 0; left < source.items.length; left++) for (let right = left + 1; right < source.items.length; right++) {
    if (right === left + 1) continue;
    budget.consume("steps");
    candidatePairEvaluations += 1;
    candidates.push({ left: source.items[left], right: source.items[right], distance: manhattan(source.items[left].center, source.items[right].center) });
  }
  candidates.sort((left, right) => {
    if (left.distance !== right.distance) return left.distance - right.distance;
    const leftKey = `${left.left.id}:${left.right.id}`;
    const rightKey = `${right.left.id}:${right.right.id}`;
    return leftKey < rightKey ? -1 : leftKey > rightKey ? 1 : 0;
  });
  for (const candidate of candidates.slice(0, extraEdges)) addEdge(candidate.left, candidate.right, "extra");
  let passableCells = 0;
  for (const value of data) if (value) passableCells += 1;
  return {
    map: gridValue("tile-map", source.bounds, data, {
      algorithm: "room-corridor",
      roomCount: source.items.length,
      corridorCount: corridorEdges.length,
      corridorWidth,
      ...(exactWidth ? { algorithmVersion: 'room-corridor-v2', corridorAlignment: 'positive-axis-square-caps',
        corridorOffsets: { lower: -Math.floor((corridorWidth - 1) / 2), upper: Math.ceil((corridorWidth - 1) / 2) } } : {}),
      corridorEdges,
      candidatePairCount,
      candidatePairEvaluations,
      passableCells,
      memoryEstimateBytes: limits.memoryEstimateBytes,
      memoryBreakdown: limits.memoryBreakdown
    })
  };
}

const EXECUTORS = Object.freeze({
  bsp: runFoundationalBsp,
  "weighted-bsp": runWeightedBsp,
  "room-scatter": runRoomScatter,
  "room-packing": runRoomPacking,
  "drunkards-walk": runDrunkardsWalk,
  "multi-walker": runMultiWalker,
  tunneling: runTunneling,
  "room-corridor": runRoomCorridor
});

const DEFINITIONS = Object.freeze({
  bsp: FOUNDATIONAL_ALGORITHM_DEFINITIONS.bsp,
  "weighted-bsp": { inputs: { bounds: "region-bounds" }, outputs: { rooms: { type: "room-set", maxItems: MAX_ROOM_ITEMS } }, raw: true, playable: false, costClass: "medium", budget: { iterations: 100_000 }, requiredHalo: 0, canonicalStrategy: CONSTRUCTIVE_CANONICAL_STRATEGY, memoryPolicy: "bounded", maxMemoryBytes: MAX_MEMORY_BYTES, maxOutputCells: MAX_OUTPUT_CELLS },
  "room-scatter": { inputs: { bounds: "region-bounds" }, outputs: { rooms: { type: "room-set", maxItems: MAX_ROOM_ITEMS } }, raw: true, playable: false, costClass: "light", budget: { candidates: 100_000 }, requiredHalo: 0, canonicalStrategy: CONSTRUCTIVE_CANONICAL_STRATEGY, memoryPolicy: "bounded", maxMemoryBytes: MAX_MEMORY_BYTES, maxOutputCells: MAX_OUTPUT_CELLS },
  "room-packing": { inputs: { bounds: "region-bounds" }, outputs: { rooms: { type: "room-set", maxItems: MAX_ROOM_ITEMS } }, raw: true, playable: false, costClass: "medium", budget: { candidates: 200_000 }, requiredHalo: 0, canonicalStrategy: CONSTRUCTIVE_CANONICAL_STRATEGY, memoryPolicy: "bounded", maxMemoryBytes: MAX_MEMORY_BYTES, maxOutputCells: MAX_OUTPUT_CELLS },
  "drunkards-walk": { inputs: { bounds: "region-bounds" }, outputs: { mask: { type: "binary-mask", maxItems: MAX_OUTPUT_CELLS } }, raw: true, playable: false, costClass: "medium", budget: { steps: 1_000_000 }, requiredHalo: 0, canonicalStrategy: CONSTRUCTIVE_CANONICAL_STRATEGY, memoryPolicy: "bounded", maxMemoryBytes: MAX_MEMORY_BYTES, maxOutputCells: MAX_OUTPUT_CELLS },
  "multi-walker": { inputs: { bounds: "region-bounds" }, outputs: { mask: { type: "binary-mask", maxItems: MAX_OUTPUT_CELLS } }, raw: true, playable: false, costClass: "medium", budget: { steps: 1_000_000 }, requiredHalo: 0, canonicalStrategy: CONSTRUCTIVE_CANONICAL_STRATEGY, memoryPolicy: "bounded", maxMemoryBytes: MAX_MEMORY_BYTES, maxOutputCells: MAX_OUTPUT_CELLS },
  tunneling: { inputs: { rooms: { type: "room-set", maxItems: TUNNELING_MAX_ROOM_ITEMS } }, outputs: { paths: { type: "path-set", maxItems: MAX_PATH_ITEMS } }, raw: true, playable: false, costClass: "medium", budget: { evaluations: 1_000_000 }, requiredHalo: 0, canonicalStrategy: CONSTRUCTIVE_CANONICAL_STRATEGY, memoryPolicy: "bounded", maxMemoryBytes: MAX_MEMORY_BYTES, maxOutputCells: MAX_OUTPUT_CELLS },
  "room-corridor": { inputs: { rooms: { type: "room-set", maxItems: MAX_ROOM_ITEMS } }, outputs: { map: { type: "tile-map", maxItems: MAX_OUTPUT_CELLS } }, raw: true, playable: false, costClass: "medium", budget: { steps: 1_000_000 }, requiredHalo: 0, canonicalStrategy: CONSTRUCTIVE_CANONICAL_STRATEGY, memoryPolicy: "bounded", maxMemoryBytes: MAX_MEMORY_BYTES, maxOutputCells: MAX_OUTPUT_CELLS }
});

export const CONSTRUCTIVE_ALGORITHM_KINDS = CONSTRUCTIVE_KINDS;
export const E2_ALGORITHM_KINDS = CONSTRUCTIVE_KINDS;
export const CONSTRUCTIVE_ALGORITHM_DEFINITIONS = Object.freeze(Object.fromEntries(
  CONSTRUCTIVE_KINDS.map(kind => [kind, Object.freeze({ kind, ...DEFINITIONS[kind] })])
));
export const E2_CONSTRUCTIVE_ALGORITHM_DEFINITIONS = CONSTRUCTIVE_ALGORITHM_DEFINITIONS;

export function isConstructiveAlgorithmKind(kind) {
  return CONSTRUCTIVE_KIND_SET.has(kind);
}

export function registerConstructiveAlgorithmKernels(registry) {
  if (!registry || typeof registry.register !== "function") throw new Error("AlgorithmKernelRegistryが必要です");
  for (const kind of CONSTRUCTIVE_KINDS) registry.register(CONSTRUCTIVE_ALGORITHM_DEFINITIONS[kind], EXECUTORS[kind]);
  return registry;
}

export function createConstructiveAlgorithmKernelRegistry() {
  return registerConstructiveAlgorithmKernels(createAlgorithmKernelRegistry()).freeze();
}

export const createE2AlgorithmKernelRegistry = createConstructiveAlgorithmKernelRegistry;

export function executeConstructiveAlgorithm(kind, inputs, options = {}) {
  if (!CONSTRUCTIVE_KIND_SET.has(kind)) throw new Error(`E2で未登録のConstructive Algorithm kindです: ${String(kind)}`);
  const registry = options.registry || createConstructiveAlgorithmKernelRegistry();
  return executeAlgorithmKernel(kind, inputs, { ...options, registry });
}

export const executeE2ConstructiveAlgorithm = executeConstructiveAlgorithm;

export function constructiveAlgorithmDefinition(kind) {
  if (!CONSTRUCTIVE_KIND_SET.has(kind)) throw new Error(`E2で未登録のConstructive Algorithm kindです: ${String(kind)}`);
  return CONSTRUCTIVE_ALGORITHM_DEFINITIONS[kind];
}

export function constructiveAlgorithmKindCount() {
  return CONSTRUCTIVE_KINDS.length;
}

export function constructiveAlgorithmCatalogSubset() {
  return Object.freeze(CONSTRUCTIVE_KINDS.map(kind => ({ kind, definition: CONSTRUCTIVE_ALGORITHM_DEFINITIONS[kind] })));
}

if (!CONSTRUCTIVE_KINDS.every(kind => WORLDGEN45_ALGORITHM_KINDS.includes(kind))) {
  throw new Error("E2 Constructive Algorithm kindがWorldGen 4.5 catalogにありません");
}
