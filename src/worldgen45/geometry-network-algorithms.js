import { MOD3_LIMITS, WORLDGEN45_ALGORITHM_KINDS } from "../mods3/constants.js";
import { combineSeed } from "../mods3/hash.js";
import {
  createAlgorithmKernelRegistry,
  normalizeKernelFiniteParameter,
  normalizeKernelIntegerParameter
} from "./algorithm-kernel-registry.js";
import { executeAlgorithmKernel } from "./algorithm-kernel-runtime.js";
import { normalizeWorldgen45Bounds } from "./canonical-window.js";
import {
  FOUNDATIONAL_ALGORITHM_DEFINITIONS,
  runFoundationalDelaunay,
  runFoundationalMinimumSpanningTree,
  runFoundationalPoissonDisk
} from "./foundational-algorithms.js";
import { hashUnit } from "./procedural-noise.js";
import { createTypedValue } from "./types.js";

const MAX_MEMORY_BYTES = 64 * 1024 * 1024;
const MAX_OUTPUT_CELLS = MOD3_LIMITS.worldgen45.maxOutputCells;
const METADATA_SNAPSHOT_BYTES = 32_768;
const MAX_LLOYD_POINTS = 1_024;
const MAX_PROXIMITY_POINTS = 96;
const MAX_VORONOI_CANDIDATE_RADIUS_CELLS = 2;
const VORONOI_SITE_SCRATCH_VALUES = 3;
const VORONOI_DEFAULT_SITE_SPACING = 8;
export const MAX_VORONOI_SITE_SPACING = MOD3_LIMITS.worldgen45.boundsDimension;

export const GEOMETRY_ALGORITHM_KINDS = Object.freeze([
  "voronoi",
  "weighted-voronoi",
  "lloyd-relaxation",
  "poisson-disk",
  "delaunay",
  "minimum-spanning-tree",
  "gabriel-graph",
  "relative-neighborhood-graph"
]);
export const E4_ALGORITHM_KINDS = GEOMETRY_ALGORITHM_KINDS;
const GEOMETRY_KIND_SET = new Set(GEOMETRY_ALGORITHM_KINDS);
const GEOMETRY_PARAM_KEYS = Object.freeze({
  voronoi: Object.freeze(["siteSpacing", "jitter"]),
  "weighted-voronoi": Object.freeze(["siteSpacing", "jitter", "weightScale"]),
  "lloyd-relaxation": Object.freeze(["iterations", "relaxation"]),
  "poisson-disk": Object.freeze(["minDistance", "attempts", "maxPoints", "numericalABI"]),
  delaunay: Object.freeze([]),
  "minimum-spanning-tree": Object.freeze([]),
  "gabriel-graph": Object.freeze([]),
  "relative-neighborhood-graph": Object.freeze([])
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

function inputBoundsForLimit(inputs) {
  const source = inputs?.bounds || inputs?.points || inputs?.graph;
  const bounds = source?.type === "region-bounds" ? source.value : source?.value?.bounds;
  return bounds ? normalizeWorldgen45Bounds(bounds, "$inputs.bounds") : null;
}

function assertGeometryOutputLimit(kind, inputs, options = {}) {
  const bounds = inputBoundsForLimit(inputs);
  if (!bounds) return;
  const requestedLimit = options.maxOutputCells ?? options.context?.maxOutputCells ?? MAX_OUTPUT_CELLS;
  const maxOutputCells = Number(requestedLimit);
  if (!Number.isInteger(maxOutputCells) || maxOutputCells < 1) throw new Error(`${kind}.maxOutputCellsは正の整数が必要です`);
  const outputCells = bounds.width * bounds.height;
  if (outputCells > maxOutputCells) throw new Error(`${kind}の出力セル数がmaxOutputCellsを超えています: ${outputCells} > ${maxOutputCells}`);
}

function boundsInput(value, path) {
  if (!value || value.type !== "region-bounds") throw new Error(`${path}にはregion-boundsのtyped valueが必要です`);
  return normalizeWorldgen45Bounds(value.value, `${path}.value`);
}

function pointItem(item, index, path) {
  if (!isPlainObject(item)) throw new Error(`${path}はpoint objectが必要です`);
  const x = Number(item.x), y = Number(item.y);
  if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error(`${path}には有限のx/yが必要です`);
  const id = item.id === undefined ? `point-${index + 1}` : String(item.id);
  if (!id) throw new Error(`${path}.idは空にできません`);
  return { id, x, y };
}

function boundsFromPoints(points, path) {
  if (!points.length) throw new Error(`${path}には1件以上のpointが必要です`);
  const minX = Math.floor(Math.min(...points.map(point => point.x)));
  const minY = Math.floor(Math.min(...points.map(point => point.y)));
  const maxX = Math.floor(Math.max(...points.map(point => point.x)));
  const maxY = Math.floor(Math.max(...points.map(point => point.y)));
  return normalizeWorldgen45Bounds({
    x: minX,
    y: minY,
    width: Math.max(1, maxX - minX + 1),
    height: Math.max(1, maxY - minY + 1)
  }, `${path}.bounds`);
}

function pointSetInput(value, path, maximum, { rejectDuplicateCoordinates = true } = {}) {
  if (!value || value.type !== "point-set") throw new Error(`${path}にはpoint-setのtyped valueが必要です`);
  const payload = value.value;
  if (!isPlainObject(payload) || !Array.isArray(payload.items)) throw new Error(`${path}.value.itemsには配列が必要です`);
  if (payload.items.length < 1 || payload.items.length > maximum) {
    throw new Error(`${path}.value.itemsは1〜${maximum}件が必要です`);
  }
  if (payload.count !== undefined && payload.count !== payload.items.length) throw new Error(`${path}.value.countがitemsと一致しません`);
  const points = payload.items.map((item, index) => pointItem(item, index, `${path}.value.items[${index}]`))
    .sort((left, right) => left.x - right.x || left.y - right.y || left.id.localeCompare(right.id));
  const ids = new Set();
  const coordinates = new Set();
  for (const [index, point] of points.entries()) {
    if (ids.has(point.id)) throw new Error(`${path}.value.items[${index}].idが重複しています`);
    ids.add(point.id);
    const coordinateKey = `${point.x}:${point.y}`;
    if (rejectDuplicateCoordinates && coordinates.has(coordinateKey)) throw new Error(`${path}.value.items[${index}]の座標が重複しています`);
    coordinates.add(coordinateKey);
  }
  const bounds = payload.bounds === undefined
    ? boundsFromPoints(points, path)
    : normalizeWorldgen45Bounds(payload.bounds, `${path}.value.bounds`);
  for (const [index, point] of points.entries()) {
    if (point.x < bounds.x || point.y < bounds.y || point.x >= bounds.x + bounds.width || point.y >= bounds.y + bounds.height) {
      throw new Error(`${path}.value.items[${index}]がboundsの範囲外です`);
    }
  }
  return Object.freeze({ bounds, points: Object.freeze(points), payload });
}

function pointSetValue(bounds, points, metadata = {}) {
  return createTypedValue("point-set", {
    bounds,
    items: points,
    count: points.length,
    canonicalStrategy: "finite-single-window",
    cropPolicy: "point-in-bounds",
    ...metadata
  });
}

function graphValue(bounds, points, edges, metadata = {}) {
  return createTypedValue("graph", {
    bounds,
    points,
    edges,
    triangles: [],
    pointCount: points.length,
    edgeCount: edges.length,
    triangleCount: 0,
    canonicalStrategy: "finite-single-window",
    cropPolicy: "full-item-containment",
    ...metadata
  });
}

function executionLimits(bounds, memoryBreakdown, maxMemoryBytes, maxOutputCells, path) {
  const outputCells = bounds.width * bounds.height;
  const outputLimit = Number(maxOutputCells ?? MAX_OUTPUT_CELLS);
  const memoryLimit = Number(maxMemoryBytes ?? MAX_MEMORY_BYTES);
  if (!Number.isInteger(outputLimit) || outputLimit < 1) throw new Error(`${path}.maxOutputCellsが不正です`);
  if (!Number.isInteger(memoryLimit) || memoryLimit < 1) throw new Error(`${path}.maxMemoryBytesが不正です`);
  if (outputCells > outputLimit) throw new Error(`${path}の出力セル数が上限を超えています: ${outputCells} > ${outputLimit}`);
  const normalizedBreakdown = {};
  for (const [key, bytes] of Object.entries(memoryBreakdown)) {
    if (!Number.isInteger(bytes) || bytes < 0) throw new Error(`${path}.memoryBreakdown.${key}が不正です`);
    normalizedBreakdown[key] = bytes;
  }
  const memoryEstimateBytes = Object.values(normalizedBreakdown).reduce((sum, bytes) => sum + bytes, 0);
  if (memoryEstimateBytes > memoryLimit) throw new Error(`${path}の内部memoryがmaxMemoryBytesを超えています: ${memoryEstimateBytes} > ${memoryLimit}`);
  return Object.freeze({
    outputCells,
    maxOutputCells: outputLimit,
    maxMemoryBytes: memoryLimit,
    memoryEstimateBytes,
    memoryBreakdown: Object.freeze(normalizedBreakdown)
  });
}

export function geometrySeed(context, kind) {
  return combineSeed(
    context?.worldSeed ?? 0,
    context?.regionSeed ?? 0,
    context?.pipelineSeed ?? 0,
    context?.nodeSeed ?? 0,
    context?.definitionHash ?? "",
    context?.nodeId ?? "",
    kind
  );
}

function gridValue(type, bounds, data, metadata = {}) {
  return createTypedValue(type, {
    bounds,
    width: bounds.width,
    height: bounds.height,
    canonicalStrategy: "canonical-window",
    ...metadata,
    data
  });
}

export function deriveVoronoiCandidateRadius({ spacing, jitter, weightScale = 0, weighted = false } = {}) {
  const normalizedSpacing = Number(spacing);
  const normalizedJitter = Number(jitter);
  const normalizedWeightScale = Number(weightScale);
  if (!Number.isFinite(normalizedSpacing) || normalizedSpacing <= 0) throw new Error("Voronoi spacingは正の有限値が必要です");
  if (!Number.isFinite(normalizedJitter) || normalizedJitter < 0 || normalizedJitter > 0.49) {
    throw new Error("Voronoi jitterは0〜0.49の範囲が必要です");
  }
  if (!Number.isFinite(normalizedWeightScale) || normalizedWeightScale < 0) {
    throw new Error("Voronoi weightScaleは0以上の有限値が必要です");
  }
  const localDistanceUpperBound = 2 * (0.5 + normalizedJitter) ** 2;
  const weightAdvantage = weighted ? normalizedWeightScale / (normalizedSpacing * normalizedSpacing) : 0;
  const strictRadiusThreshold = Math.sqrt(localDistanceUpperBound + weightAdvantage) - 0.5 + normalizedJitter;
  const radius = Math.max(1, Math.floor(strictRadiusThreshold) + 1);
  if (radius > MAX_VORONOI_CANDIDATE_RADIUS_CELLS) {
    throw new Error(`Voronoi candidate radiusが理論上限を超えています: ${radius} > ${MAX_VORONOI_CANDIDATE_RADIUS_CELLS}`);
  }
  return radius;
}

export const voronoiCandidateRadiusCells = deriveVoronoiCandidateRadius;

function siteRanges(bounds, spacing, candidateRadius) {
  const minCellX = Math.floor(bounds.x / spacing) - candidateRadius;
  const maxCellX = Math.floor((bounds.x + bounds.width - 1) / spacing) + candidateRadius;
  const minCellY = Math.floor(bounds.y / spacing) - candidateRadius;
  const maxCellY = Math.floor((bounds.y + bounds.height - 1) / spacing) + candidateRadius;
  return Object.freeze({
    minCellX,
    maxCellX,
    minCellY,
    maxCellY,
    count: (maxCellX - minCellX + 1) * (maxCellY - minCellY + 1)
  });
}

function createLatticeSite(seed, cellX, cellY, spacing, jitter, weightScale, weighted) {
  const jitterX = (hashUnit(seed, cellX, cellY, "voronoi-jitter-x") * 2 - 1) * jitter;
  const jitterY = (hashUnit(seed, cellX, cellY, "voronoi-jitter-y") * 2 - 1) * jitter;
  return {
    key: `${cellX}:${cellY}`,
    label: (combineSeed(seed, "voronoi-site", cellX, cellY) >>> 0) || 1,
    x: (cellX + 0.5 + jitterX) * spacing,
    y: (cellY + 0.5 + jitterY) * spacing,
    weight: weighted ? hashUnit(seed, cellX, cellY, "voronoi-weight") * weightScale : 0
  };
}

function runVoronoi({ inputs, params, budget, context, maxMemoryBytes, maxOutputCells }, weighted) {
  const kind = weighted ? "weighted-voronoi" : "voronoi";
  const path = `${kind}.params`;
  assertAllowedParams(params, weighted ? ["siteSpacing", "jitter", "weightScale"] : ["siteSpacing", "jitter"], path);
  const bounds = boundsInput(inputs.bounds, `${kind}.bounds`);
  const spacing = normalizeKernelIntegerParameter(
    params?.siteSpacing,
    VORONOI_DEFAULT_SITE_SPACING,
    1,
    MAX_VORONOI_SITE_SPACING,
    `${path}.siteSpacing`
  );
  const jitter = normalizeKernelFiniteParameter(params?.jitter, 0.25, 0, 0.49, `${path}.jitter`);
  const weightScale = weighted
    ? normalizeKernelFiniteParameter(params?.weightScale, spacing * spacing * 0.45, 0, spacing * spacing * 2, `${path}.weightScale`)
    : 0;
  const candidateRadiusCells = deriveVoronoiCandidateRadius({ spacing, jitter, weightScale, weighted });
  const candidateCount = (2 * candidateRadiusCells + 1) ** 2;
  const estimatedEvaluationCount = bounds.width * bounds.height * candidateCount;
  budget.assertWithin("evaluations", estimatedEvaluationCount);
  const ranges = siteRanges(bounds, spacing, candidateRadiusCells);
  const cells = bounds.width * bounds.height;
  const memoryBreakdown = {
    outputDataBytes: cells * Uint32Array.BYTES_PER_ELEMENT,
    siteScratchBytes: VORONOI_SITE_SCRATCH_VALUES * Float64Array.BYTES_PER_ELEMENT,
    occupiedSiteTrackingBytes: ranges.count * Uint8Array.BYTES_PER_ELEMENT,
    candidateScratchBytes: candidateCount * Float64Array.BYTES_PER_ELEMENT,
    metadataSnapshotBytes: METADATA_SNAPSHOT_BYTES
  };
  const limits = executionLimits(bounds, memoryBreakdown, maxMemoryBytes, maxOutputCells, kind);
  const seed = geometrySeed(context, "voronoi-sites");
  const data = new Uint32Array(cells);
  const siteScratch = new Float64Array(VORONOI_SITE_SCRATCH_VALUES);
  const candidateScratch = new Float64Array(candidateCount);
  const occupiedSiteTracking = new Uint8Array(ranges.count);
  const siteWidth = ranges.maxCellX - ranges.minCellX + 1;
  let evaluationCount = 0;
  let occupiedSiteCount = 0;
  for (let localY = 0; localY < bounds.height; localY++) {
    const globalY = bounds.y + localY;
    const cellY = Math.floor(globalY / spacing);
    for (let localX = 0; localX < bounds.width; localX++) {
      const globalX = bounds.x + localX;
      const cellX = Math.floor(globalX / spacing);
      let best = null;
      let bestScore = Number.POSITIVE_INFINITY;
      let candidateIndex = 0;
      for (let candidateY = cellY - candidateRadiusCells; candidateY <= cellY + candidateRadiusCells; candidateY++) {
        for (let candidateX = cellX - candidateRadiusCells; candidateX <= cellX + candidateRadiusCells; candidateX++) {
          budget.consume("evaluations");
          evaluationCount += 1;
          const site = createLatticeSite(seed, candidateX, candidateY, spacing, jitter, weightScale, weighted);
          const dx = globalX - site.x, dy = globalY - site.y;
          const score = dx * dx + dy * dy - site.weight;
          siteScratch[0] = dx;
          siteScratch[1] = dy;
          siteScratch[2] = score;
          candidateScratch[candidateIndex] = score;
          candidateIndex += 1;
          if (best === null || score < bestScore - 1e-12 || (Math.abs(score - bestScore) <= 1e-12 && site.key < best.key)) {
            best = site;
            bestScore = score;
          }
        }
      }
      if (candidateIndex !== candidateCount) throw new Error(`${kind}のcandidate探索数が不一致です`);
      data[localY * bounds.width + localX] = best.label;
      const occupiedX = Math.floor(best.x / spacing);
      const occupiedY = Math.floor(best.y / spacing);
      const occupiedIndex = (occupiedY - ranges.minCellY) * siteWidth + (occupiedX - ranges.minCellX);
      if (occupiedIndex < 0 || occupiedIndex >= occupiedSiteTracking.length) throw new Error(`${kind}のoccupied site indexが範囲外です`);
      if (occupiedSiteTracking[occupiedIndex] === 0) {
        occupiedSiteTracking[occupiedIndex] = 1;
        occupiedSiteCount += 1;
      }
    }
  }
  return {
    field: gridValue("categorical-field", bounds, data, {
      algorithm: kind,
      partitionRule: weighted ? "power-distance-weighted-nearest-site" : "nearest-site-euclidean-distance",
      siteSpacing: spacing,
      jitter,
      ...(weighted ? { weightScale } : {}),
      siteCount: ranges.count,
      candidateRadiusCells,
      candidateCount,
      estimatedEvaluationCount,
      occupiedSiteCount,
      evaluationCount,
      memoryEstimateBytes: limits.memoryEstimateBytes,
      memoryBreakdown: limits.memoryBreakdown
    })
  };
}

function runLloydRelaxation({ inputs, params, budget, maxMemoryBytes, maxOutputCells }) {
  const kind = "lloyd-relaxation";
  assertAllowedParams(params, ["iterations", "relaxation"], `${kind}.params`);
  const source = pointSetInput(inputs.points, `${kind}.points`, MAX_LLOYD_POINTS);
  const bounds = source.bounds;
  const cells = bounds.width * bounds.height;
  const iterations = normalizeKernelIntegerParameter(params?.iterations, 2, 1, 32, `${kind}.params.iterations`);
  const relaxation = normalizeKernelFiniteParameter(params?.relaxation, 1, 0.0001, 1, `${kind}.params.relaxation`);
  const estimatedEvaluationCount = cells * source.points.length * iterations;
  budget.assertWithin("evaluations", estimatedEvaluationCount);
  const memoryBreakdown = {
    assignmentBytes: cells * Int32Array.BYTES_PER_ELEMENT,
    accumulatorBytes: source.points.length * (Float64Array.BYTES_PER_ELEMENT * 2 + Uint32Array.BYTES_PER_ELEMENT),
    pointStateBytes: source.points.length * 64,
    outputSnapshotBytes: source.points.length * 32,
    metadataSnapshotBytes: METADATA_SNAPSHOT_BYTES
  };
  const limits = executionLimits(bounds, memoryBreakdown, maxMemoryBytes, maxOutputCells, kind);
  let points = source.points.map(point => ({ ...point }));
  let movedPointCount = 0;
  let emptyCellCount = 0;
  let totalDisplacement = 0;
  let evaluationCount = 0;
  for (let iteration = 0; iteration < iterations; iteration++) {
    budget.consume("iterations");
    const sumX = new Float64Array(points.length);
    const sumY = new Float64Array(points.length);
    const assignmentCounts = new Uint32Array(points.length);
    for (let localY = 0; localY < bounds.height; localY++) {
      const globalY = bounds.y + localY;
      for (let localX = 0; localX < bounds.width; localX++) {
        const globalX = bounds.x + localX;
        let owner = 0;
        let bestDistance = Number.POSITIVE_INFINITY;
        for (let pointIndex = 0; pointIndex < points.length; pointIndex++) {
          budget.consume("evaluations");
          evaluationCount += 1;
          const point = points[pointIndex];
          const dx = globalX - point.x, dy = globalY - point.y;
          const distance = dx * dx + dy * dy;
          if (distance < bestDistance - 1e-12 || (Math.abs(distance - bestDistance) <= 1e-12 && pointIndex < owner)) {
            owner = pointIndex;
            bestDistance = distance;
          }
        }
        sumX[owner] += globalX;
        sumY[owner] += globalY;
        assignmentCounts[owner] += 1;
      }
    }
    for (let pointIndex = 0; pointIndex < points.length; pointIndex++) {
      const point = points[pointIndex];
      if (!assignmentCounts[pointIndex]) {
        emptyCellCount += 1;
        continue;
      }
      const targetX = sumX[pointIndex] / assignmentCounts[pointIndex];
      const targetY = sumY[pointIndex] / assignmentCounts[pointIndex];
      const nextX = point.x + (targetX - point.x) * relaxation;
      const nextY = point.y + (targetY - point.y) * relaxation;
      const displacement = Math.hypot(nextX - point.x, nextY - point.y);
      if (displacement > 1e-12) movedPointCount += 1;
      totalDisplacement += displacement;
      point.x = nextX;
      point.y = nextY;
    }
  }
  const averageDisplacement = totalDisplacement / Math.max(1, iterations * points.length);
  return {
    points: pointSetValue(bounds, points, {
      algorithm: kind,
      relaxationRule: "discrete-voronoi-cell-centroid",
      iterations,
      relaxation,
      siteCount: points.length,
      movedPointCount,
      emptyCellCount,
      estimatedEvaluationCount,
      evaluationCount,
      averageDisplacement,
      memoryEstimateBytes: limits.memoryEstimateBytes,
      memoryBreakdown: limits.memoryBreakdown
    })
  };
}

function distanceSquared(left, right) {
  const dx = left.x - right.x, dy = left.y - right.y;
  return dx * dx + dy * dy;
}

function runProximityGraph({ inputs, params, budget, maxMemoryBytes, maxOutputCells }, kind, isBlocked, graphRule) {
  assertAllowedParams(params, [], `${kind}.params`);
  const source = pointSetInput(inputs.points, `${kind}.points`, MAX_PROXIMITY_POINTS);
  const bounds = source.bounds;
  const pointCount = source.points.length;
  const candidatePairCount = pointCount * (pointCount - 1) / 2;
  const blockerEvaluationUpperBound = candidatePairCount * Math.max(0, pointCount - 2);
  const worstCaseEvaluationCount = candidatePairCount * Math.max(0, pointCount - 1);
  budget.assertWithin("evaluations", worstCaseEvaluationCount);
  const memoryBreakdown = {
    pointSnapshotBytes: pointCount * 32,
    candidatePairBytes: 0,
    edgeSnapshotBytes: candidatePairCount * 48,
    metadataSnapshotBytes: METADATA_SNAPSHOT_BYTES
  };
  const limits = executionLimits(bounds, memoryBreakdown, maxMemoryBytes, maxOutputCells, kind);
  const edges = [];
  let blockedPairCount = 0;
  let evaluationCount = 0;
  for (let leftIndex = 0; leftIndex < pointCount; leftIndex++) {
    for (let rightIndex = leftIndex + 1; rightIndex < pointCount; rightIndex++) {
      budget.consume("evaluations");
      evaluationCount += 1;
      const left = source.points[leftIndex], right = source.points[rightIndex];
      const pairDistance = distanceSquared(left, right);
      let blocked = false;
      for (let otherIndex = 0; otherIndex < pointCount; otherIndex++) {
        if (otherIndex === leftIndex || otherIndex === rightIndex) continue;
        budget.consume("evaluations");
        evaluationCount += 1;
        if (isBlocked(left, right, source.points[otherIndex], pairDistance)) {
          blocked = true;
          break;
        }
      }
      if (blocked) {
        blockedPairCount += 1;
        continue;
      }
      edges.push({
        id: `edge-${edges.length + 1}`,
        from: leftIndex,
        to: rightIndex,
        weight: Math.sqrt(pairDistance)
      });
    }
  }
  return {
    graph: graphValue(bounds, source.points, edges, {
      algorithm: kind,
      graphRule,
      pointCount,
      candidatePairCount,
      blockerEvaluationUpperBound,
      worstCaseEvaluationCount,
      acceptedEdgeCount: edges.length,
      blockedPairCount,
      evaluationCount,
      memoryEstimateBytes: limits.memoryEstimateBytes,
      memoryBreakdown: limits.memoryBreakdown
    })
  };
}

function runGabrielGraph(invocation) {
  return runProximityGraph(invocation, "gabriel-graph", (left, right, other, pairDistance) => {
    const center = { x: (left.x + right.x) / 2, y: (left.y + right.y) / 2 };
    const radiusSquared = pairDistance / 4;
    return distanceSquared(center, other) < radiusSquared - 1e-12;
  }, "empty-open-diameter-circle");
}

function runRelativeNeighborhoodGraph(invocation) {
  return runProximityGraph(invocation, "relative-neighborhood-graph", (left, right, other, pairDistance) => {
    return Math.max(distanceSquared(left, other), distanceSquared(right, other)) < pairDistance - 1e-12;
  }, "empty-lune-max-distance");
}

function reusedDefinition(kind) {
  return Object.freeze({
    ...FOUNDATIONAL_ALGORITHM_DEFINITIONS[kind],
    canonicalStrategy: "finite-single-window",
    requiredHalo: 0,
    memoryPolicy: "bounded",
    maxMemoryBytes: FOUNDATIONAL_ALGORITHM_DEFINITIONS[kind].maxMemoryBytes || MAX_MEMORY_BYTES,
    maxOutputCells: FOUNDATIONAL_ALGORITHM_DEFINITIONS[kind].maxOutputCells || MAX_OUTPUT_CELLS
  });
}

const REUSED_DEFINITIONS = Object.freeze({
  "poisson-disk": reusedDefinition("poisson-disk"),
  delaunay: reusedDefinition("delaunay"),
  "minimum-spanning-tree": reusedDefinition("minimum-spanning-tree")
});

export const GEOMETRY_ALGORITHM_DEFINITIONS = Object.freeze({
  voronoi: Object.freeze({
    kind: "voronoi",
    inputs: { bounds: "region-bounds" },
    outputs: { field: { type: "categorical-field", maxItems: MAX_OUTPUT_CELLS } },
    raw: true,
    playable: false,
    costClass: "medium",
    budget: { evaluations: 1_000_000 },
    params: { siteSpacing: VORONOI_DEFAULT_SITE_SPACING, jitter: 0.25 },
    requiredHalo: 0,
    canonicalStrategy: "canonical-window",
    memoryPolicy: "bounded",
    maxMemoryBytes: MAX_MEMORY_BYTES,
    maxOutputCells: MAX_OUTPUT_CELLS
  }),
  "weighted-voronoi": Object.freeze({
    kind: "weighted-voronoi",
    inputs: { bounds: "region-bounds" },
    outputs: { field: { type: "categorical-field", maxItems: MAX_OUTPUT_CELLS } },
    raw: true,
    playable: false,
    costClass: "medium",
    budget: { evaluations: 1_000_000 },
    params: { siteSpacing: VORONOI_DEFAULT_SITE_SPACING, jitter: 0.25 },
    requiredHalo: 0,
    canonicalStrategy: "canonical-window",
    memoryPolicy: "bounded",
    maxMemoryBytes: MAX_MEMORY_BYTES,
    maxOutputCells: MAX_OUTPUT_CELLS
  }),
  "lloyd-relaxation": Object.freeze({
    kind: "lloyd-relaxation",
    inputs: { points: { type: "point-set", maxItems: MAX_LLOYD_POINTS } },
    outputs: { points: { type: "point-set", maxItems: MAX_LLOYD_POINTS } },
    raw: true,
    playable: false,
    costClass: "medium",
    budget: { iterations: 32, evaluations: 1_000_000 },
    params: { iterations: 2, relaxation: 1 },
    requiredHalo: 0,
    canonicalStrategy: "finite-single-window",
    memoryPolicy: "bounded",
    maxMemoryBytes: MAX_MEMORY_BYTES,
    maxOutputCells: MAX_OUTPUT_CELLS
  }),
  "poisson-disk": REUSED_DEFINITIONS["poisson-disk"],
  delaunay: REUSED_DEFINITIONS.delaunay,
  "minimum-spanning-tree": REUSED_DEFINITIONS["minimum-spanning-tree"],
  "gabriel-graph": Object.freeze({
    kind: "gabriel-graph",
    inputs: { points: { type: "point-set", maxItems: MAX_PROXIMITY_POINTS } },
    outputs: { graph: "graph" },
    raw: true,
    playable: false,
    costClass: "medium",
    budget: { evaluations: 1_000_000 },
    requiredHalo: 0,
    canonicalStrategy: "finite-single-window",
    memoryPolicy: "bounded",
    maxMemoryBytes: MAX_MEMORY_BYTES,
    maxOutputCells: MAX_OUTPUT_CELLS
  }),
  "relative-neighborhood-graph": Object.freeze({
    kind: "relative-neighborhood-graph",
    inputs: { points: { type: "point-set", maxItems: MAX_PROXIMITY_POINTS } },
    outputs: { graph: "graph" },
    raw: true,
    playable: false,
    costClass: "medium",
    budget: { evaluations: 1_000_000 },
    requiredHalo: 0,
    canonicalStrategy: "finite-single-window",
    memoryPolicy: "bounded",
    maxMemoryBytes: MAX_MEMORY_BYTES,
    maxOutputCells: MAX_OUTPUT_CELLS
  })
});

const GEOMETRY_EXECUTORS = Object.freeze({
  voronoi: invocation => runVoronoi(invocation, false),
  "weighted-voronoi": invocation => runVoronoi(invocation, true),
  "lloyd-relaxation": runLloydRelaxation,
  "poisson-disk": runFoundationalPoissonDisk,
  delaunay: runFoundationalDelaunay,
  "minimum-spanning-tree": runFoundationalMinimumSpanningTree,
  "gabriel-graph": runGabrielGraph,
  "relative-neighborhood-graph": runRelativeNeighborhoodGraph
});

export function isGeometryAlgorithmKind(kind) {
  return GEOMETRY_KIND_SET.has(kind);
}

export function registerGeometryAlgorithmKernels(registry) {
  if (!registry || typeof registry.register !== "function") throw new Error("AlgorithmKernelRegistryが必要です");
  for (const kind of GEOMETRY_ALGORITHM_KINDS) registry.register(GEOMETRY_ALGORITHM_DEFINITIONS[kind], GEOMETRY_EXECUTORS[kind]);
  return registry;
}

export function createGeometryAlgorithmKernelRegistry() {
  return registerGeometryAlgorithmKernels(createAlgorithmKernelRegistry()).freeze();
}

export const createE4AlgorithmKernelRegistry = createGeometryAlgorithmKernelRegistry;
export const createE4GeometryAlgorithmKernelRegistry = createGeometryAlgorithmKernelRegistry;
export const registerE4AlgorithmKernels = registerGeometryAlgorithmKernels;

export function executeGeometryAlgorithm(kind, inputs, options = {}) {
  if (!GEOMETRY_KIND_SET.has(kind)) throw new Error(`E4で未登録のAlgorithm kindです: ${String(kind)}`);
  assertAllowedParams(options.params, GEOMETRY_PARAM_KEYS[kind], `${kind}.params`);
  assertGeometryOutputLimit(kind, inputs, options);
  const registry = options.registry || createGeometryAlgorithmKernelRegistry();
  return executeAlgorithmKernel(kind, inputs, { ...options, registry });
}

export const executeE4Algorithm = executeGeometryAlgorithm;
export const executeE4GeometryAlgorithm = executeGeometryAlgorithm;

export function geometryAlgorithmDefinition(kind) {
  if (!GEOMETRY_KIND_SET.has(kind)) throw new Error(`E4で未登録のAlgorithm kindです: ${String(kind)}`);
  return GEOMETRY_ALGORITHM_DEFINITIONS[kind];
}

export const e4AlgorithmDefinition = geometryAlgorithmDefinition;

export function geometryAlgorithmKindCount() {
  return GEOMETRY_ALGORITHM_KINDS.length;
}

export const e4AlgorithmKindCount = geometryAlgorithmKindCount;

if (!GEOMETRY_ALGORITHM_KINDS.every(kind => WORLDGEN45_ALGORITHM_KINDS.includes(kind))) {
  throw new Error("E4 Algorithm kindがWorldGen 4.5 catalogにありません");
}
