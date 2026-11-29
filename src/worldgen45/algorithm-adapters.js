import { MOD3_LIMITS } from "../mods3/constants.js";
import { createBudgetTracker, createExecutionContext, createExecutionRng, normalizeExecutionBudget } from "./execution-context.js";
import {
  assertTypedValue,
  cloneTypedValue,
  createTypedValue,
  estimateValueItems,
  normalizePortMap,
  snapshotValue
} from "./types.js";

const ADAPTER_KIND_SET = new Set([
  "field-threshold", "field-remap", "mask-invert", "mask-union", "mask-intersection", "mask-difference",
  "mask-to-regions", "regions-to-centroids", "rooms-to-centroids", "graph-to-paths", "paths-to-mask", "crop",
  "bounded-window", "scale-transform", "connector-inject", "connectivity-repair", "bounds-to-tile-domain",
  "paths-to-mask-v2"
]);
const CANONICAL_STRATEGIES = new Set(["canonical-window", "finite-single-window", "global-coordinate"]);

function isPlainObject(value) {
  if (!value || typeof value !== "object") return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function finiteNumber(value, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function integer(value, fallback = 0) {
  return Math.floor(finiteNumber(value, fallback));
}

function normalizeBoundsPayload(value, path) {
  const payload = value?.value ?? value;
  const bounds = payload?.bounds || payload;
  const result = { x: integer(bounds?.x), y: integer(bounds?.y), width: integer(bounds?.width), height: integer(bounds?.height) };
  if (result.width < 1 || result.height < 1 || result.width * result.height > MOD3_LIMITS.worldgen45.maxOutputCells) throw new Error(`${path}のboundsが不正です`);
  return result;
}

function fieldPayload(value, path) {
  const payload = value?.value;
  const bounds = normalizeBoundsPayload({ value: payload?.bounds || payload }, `${path}.bounds`);
  const width = integer(payload?.width, bounds.width);
  const height = integer(payload?.height, bounds.height);
  const data = payload?.data ?? payload;
  if (!data || typeof data.length !== "number" || width * height !== data.length) throw new Error(`${path}はboundsと同じ長さのdataが必要です`);
  return { bounds, width, height, data };
}

function createFieldValue(type, source, data) {
  return createTypedValue(type, { bounds: source.bounds, width: source.width, height: source.height, data });
}

function sameBounds(left, right) {
  return ["x", "y", "width", "height"].every(key => left[key] === right[key]);
}

function binaryData(value, path) {
  const field = fieldPayload(value, path);
  return { ...field, data: field.data };
}

function parameters(params, defaults = {}) {
  return { ...defaults, ...(params || {}) };
}

function fieldThreshold({ inputs, params }) {
  const source = fieldPayload(inputs.field, "field-threshold.field");
  const threshold = finiteNumber(params?.threshold, .5);
  return { mask: createFieldValue("binary-mask", source, Uint8Array.from(source.data, value => Number(value) >= threshold ? 1 : 0)) };
}

function fieldRemap({ inputs, params }) {
  const source = fieldPayload(inputs.field, "field-remap.field");
  const values = parameters(params, { fromMin: 0, fromMax: 1, toMin: 0, toMax: 1 });
  const fromMin = finiteNumber(values.fromMin), fromMax = finiteNumber(values.fromMax, 1);
  const toMin = finiteNumber(values.toMin), toMax = finiteNumber(values.toMax, 1);
  if (fromMax <= fromMin) throw new Error("field-remapのfromMaxはfromMinより大きい必要があります");
  const scale = (toMax - toMin) / (fromMax - fromMin);
  const data = Float32Array.from(source.data, value => Math.max(toMin, Math.min(toMax, toMin + (Number(value) - fromMin) * scale)));
  return { field: createFieldValue("scalar-field", source, data) };
}

function binaryOperation(kind, { inputs }) {
  const left = binaryData(inputs.left, `${kind}.left`);
  const right = binaryData(inputs.right, `${kind}.right`);
  if (!sameBounds(left.bounds, right.bounds)) throw new Error(`${kind}のboundsが一致しません`);
  const data = Uint8Array.from(left.data, (value, index) => {
    const l = Number(value) >= .5, r = Number(right.data[index]) >= .5;
    return kind === "mask-union" ? (l || r ? 1 : 0) : kind === "mask-intersection" ? (l && r ? 1 : 0) : (l && !r ? 1 : 0);
  });
  return { mask: createFieldValue("binary-mask", left, data) };
}

function maskInvert({ inputs }) {
  const source = binaryData(inputs.mask, "mask-invert.mask");
  return { mask: createFieldValue("binary-mask", source, Uint8Array.from(source.data, value => Number(value) >= .5 ? 0 : 1)) };
}

function maskToRegions({ inputs, budget }) {
  const source = binaryData(inputs.mask, "mask-to-regions.mask");
  const visited = new Uint8Array(source.data.length);
  const items = [];
  const neighbors = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  const indexAt = (x, y) => (y - source.bounds.y) * source.width + (x - source.bounds.x);
  for (let y = source.bounds.y; y < source.bounds.y + source.height; y++) for (let x = source.bounds.x; x < source.bounds.x + source.width; x++) {
    const start = indexAt(x, y);
    if (visited[start] || !source.data[start]) continue;
    budget.consume("nodes");
    const queue = [[x, y]];
    visited[start] = 1;
    const cells = [];
    for (let cursor = 0; cursor < queue.length; cursor++) {
      const [currentX, currentY] = queue[cursor];
      cells.push([currentX, currentY]);
      for (const [dx, dy] of neighbors) {
        const nextX = currentX + dx, nextY = currentY + dy;
        if (nextX < source.bounds.x || nextY < source.bounds.y || nextX >= source.bounds.x + source.width || nextY >= source.bounds.y + source.height) continue;
        const nextIndex = indexAt(nextX, nextY);
        if (!visited[nextIndex] && source.data[nextIndex]) {
          visited[nextIndex] = 1;
          queue.push([nextX, nextY]);
        }
      }
    }
    let minX = cells[0][0], maxX = cells[0][0], minY = cells[0][1], maxY = cells[0][1];
    for (const [cellX, cellY] of cells) {
      minX = Math.min(minX, cellX);
      maxX = Math.max(maxX, cellX);
      minY = Math.min(minY, cellY);
      maxY = Math.max(maxY, cellY);
    }
    items.push({
      id: `region-${items.length + 1}`,
      bounds: { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 },
      area: cells.length
    });
  }
  return { regions: createTypedValue("region-set", { items, count: items.length }) };
}

function regionsToCentroids(kind, { inputs }) {
  const source = inputs.regions || inputs.rooms;
  const payload = source?.value;
  const items = Array.isArray(payload?.items) ? payload.items : Array.isArray(payload) ? payload : [];
  const points = items.map((item, index) => {
    const bounds = normalizeBoundsPayload({ value: item.bounds || item }, `${kind}.items[${index}].bounds`);
    return { id: String(item.id || `${kind}-${index + 1}`), x: bounds.x + (bounds.width - 1) / 2, y: bounds.y + (bounds.height - 1) / 2 };
  });
  return { points: createTypedValue("point-set", { items: points, count: points.length }) };
}

function graphToPaths({ inputs }) {
  const payload = inputs.graph?.value;
  const edges = Array.isArray(payload?.edges) ? payload.edges : [];
  const points = Array.isArray(payload?.points) ? payload.points : [];
  const paths = edges.map((edge, index) => {
    const from = points[edge.from] || edge.fromPoint || edge.from;
    const to = points[edge.to] || edge.toPoint || edge.to;
    return { id: String(edge.id || `path-${index + 1}`), points: [from, to] };
  });
  return { paths: createTypedValue("path-set", { items: paths, count: paths.length }) };
}

function pathPoint(point, path) {
  const x = Math.round(Number(Array.isArray(point) ? point[0] : point?.x));
  const y = Math.round(Number(Array.isArray(point) ? point[1] : point?.y));
  if (!Number.isSafeInteger(x) || !Number.isSafeInteger(y)) throw new Error(`${path}には有限の座標が必要です`);
  return [x, y];
}

// Rounded division with ties toward +infinity; integer-only so the result is
// identical on every platform.
function roundedQuotient(numerator, denominator) {
  return Math.floor((2 * numerator + denominator) / (2 * denominator));
}

export const WORLDGEN45_PATHS_TO_MASK_V2_VERSION = "worldgen45-paths-to-mask-v2";

// Adapter "paths-to-mask-v2" (WG45-PGI): every consecutive point pair is rasterised as an
// integer grid segment.  The major axis is stepped one cell at a time and the
// minor coordinate is the rounded line value; when the minor coordinate
// changes, the cell that keeps the previous minor coordinate is also marked so
// the segment stays 4-connected (the host collision/connectivity semantics).
// Endpoints are put in canonical order first, so a reversed segment marks the
// same cells.  Only the part of the major axis that overlaps the bounds is
// visited, so work is bounded by the patch size, not by the segment length.
function rasterizeSegment(from, to, bounds, mark) {
  let [x0, y0] = from, [x1, y1] = to;
  if (x1 < x0 || (x1 === x0 && y1 < y0)) [x0, y0, x1, y1] = [x1, y1, x0, y0];
  const dx = x1 - x0, dy = y1 - y0;
  const xMajor = Math.abs(dx) >= Math.abs(dy);
  const majorStart = xMajor ? x0 : Math.min(y0, y1);
  const majorEnd = xMajor ? x1 : Math.max(y0, y1);
  const length = xMajor ? dx : Math.abs(dy);
  const boundsMajorMin = xMajor ? bounds.x : bounds.y;
  const boundsMajorMax = boundsMajorMin + (xMajor ? bounds.width : bounds.height) - 1;
  const first = Math.max(majorStart, boundsMajorMin - 1);
  const last = Math.min(majorEnd, boundsMajorMax);
  // For a y-major segment the walk always runs with increasing y.
  const [ax, ay, bx, by] = xMajor || y0 <= y1 ? [x0, y0, x1, y1] : [x1, y1, x0, y0];
  const minorAt = major => length === 0
    ? (xMajor ? ay : ax)
    : xMajor
      ? ay + roundedQuotient((major - ax) * (by - ay), length)
      : ax + roundedQuotient((major - ay) * (bx - ax), length);
  let previousMinor = null;
  for (let major = first; major <= last; major++) {
    const minor = minorAt(major);
    if (major >= majorStart) {
      if (xMajor) mark(major, minor); else mark(minor, major);
      if (previousMinor !== null && previousMinor !== minor) {
        if (xMajor) mark(major, previousMinor); else mark(previousMinor, major);
      }
    }
    previousMinor = minor;
  }
}

// DEPRECATED / LEGACY — adapter "paths-to-mask".  This is the exact pre-WG45-PGI
// (59f1c55) implementation, kept byte-for-byte so that any existing Pipeline
// declaring `adapter: "paths-to-mask"` keeps generating the same output under
// runtime 4.5.0.  It has known defects that are intentionally NOT fixed here:
// only rounded path vertices are marked (segments are not rasterised) and the
// x index is not made bounds-local (`+ px` instead of `+ (px - bounds.x)`), so
// non-zero bounds.x misplaces or drops cells.  New Pipelines must opt into
// "paths-to-mask-v2" explicitly by adapter ID.
function pathsToMask({ inputs }) {
  const source = inputs.paths?.value;
  const bounds = normalizeBoundsPayload(inputs.bounds, "paths-to-mask.bounds");
  const data = new Uint8Array(bounds.width * bounds.height);
  const items = Array.isArray(source?.items) ? source.items : [];
  const mark = (x, y) => {
    const px = Math.round(Number(x)), py = Math.round(Number(y));
    if (px >= bounds.x && py >= bounds.y && px < bounds.x + bounds.width && py < bounds.y + bounds.height) data[(py - bounds.y) * bounds.width + px] = 1;
  };
  for (const path of items) for (const point of path.points || []) if (Array.isArray(point)) mark(point[0], point[1]); else mark(point?.x, point?.y);
  return { mask: createFieldValue("binary-mask", { bounds, width: bounds.width, height: bounds.height }, data) };
}

function pathsToMaskV2({ inputs, budget }) {
  const source = inputs.paths?.value;
  const bounds = normalizeBoundsPayload(inputs.bounds, "paths-to-mask-v2.bounds");
  const data = new Uint8Array(bounds.width * bounds.height);
  const items = Array.isArray(source?.items) ? source.items : [];
  const mark = (x, y) => {
    if (x >= bounds.x && y >= bounds.y && x < bounds.x + bounds.width && y < bounds.y + bounds.height) {
      data[(y - bounds.y) * bounds.width + (x - bounds.x)] = 1;
    }
  };
  for (const [pathIndex, path] of items.entries()) {
    const points = (Array.isArray(path?.points) ? path.points : []).map((point, index) => pathPoint(point, `paths-to-mask-v2.paths[${pathIndex}].points[${index}]`));
    if (points.length === 1) {
      budget.consume("nodes");
      mark(points[0][0], points[0][1]);
    }
    for (let index = 1; index < points.length; index++) {
      budget.consume("nodes");
      rasterizeSegment(points[index - 1], points[index], bounds, mark);
    }
  }
  return { mask: createFieldValue("binary-mask", { bounds, width: bounds.width, height: bounds.height }, data) };
}

export const WORLDGEN45_TILE_DOMAIN_SOURCE_VERSION = "worldgen45-bounds-to-tile-domain-v1";
const TILE_DOMAIN_MIN_TILES = 2;
const TILE_DOMAIN_MAX_TILES = 8;
const TILE_DOMAIN_MAX_TILE_VALUE = 127;

function tileDomainTiles(value) {
  const tiles = value === undefined ? [0, 1] : value;
  if (!Array.isArray(tiles) || tiles.length < TILE_DOMAIN_MIN_TILES || tiles.length > TILE_DOMAIN_MAX_TILES) {
    throw new Error(`bounds-to-tile-domain.params.tilesは${TILE_DOMAIN_MIN_TILES}〜${TILE_DOMAIN_MAX_TILES}件の配列が必要です`);
  }
  for (const tile of tiles) {
    if (!Number.isInteger(tile) || tile < 0 || tile > TILE_DOMAIN_MAX_TILE_VALUE) {
      throw new Error(`bounds-to-tile-domain.params.tilesは0〜${TILE_DOMAIN_MAX_TILE_VALUE}の整数だけを使用できます`);
    }
  }
  if (new Set(tiles).size !== tiles.length) throw new Error("bounds-to-tile-domain.params.tilesが重複しています");
  return [...tiles].sort((left, right) => left - right);
}

// WG45-PGI tile-domain source: an unconstrained domain over exactly the given
// region-bounds.  Every cell is -1 ("undecided"), which tile-domain consumers
// already define as "free cell; the consuming Algorithm decides it from its
// own execution seed".  The adapter itself draws no randomness, reads no clock
// and owns a fresh buffer, so the value depends only on bounds and params.
function boundsToTileDomain({ inputs, params, budget }) {
  for (const key of Object.keys(params || {})) if (key !== "tiles") throw new Error(`bounds-to-tile-domain.params.${key}は未対応です`);
  const bounds = normalizeBoundsPayload(inputs.bounds, "bounds-to-tile-domain.bounds");
  const tiles = tileDomainTiles(params?.tiles);
  const cells = bounds.width * bounds.height;
  budget.consume("nodes");
  const data = new Int8Array(cells).fill(-1);
  return {
    domain: createTypedValue("tile-domain", {
      bounds: { ...bounds },
      width: bounds.width,
      height: bounds.height,
      data,
      tiles,
      source: WORLDGEN45_TILE_DOMAIN_SOURCE_VERSION
    })
  };
}

function cropField({ inputs }) {
  const source = fieldPayload(inputs.field, "crop.field");
  const target = normalizeBoundsPayload(inputs.bounds, "crop.bounds");
  if (target.x < source.bounds.x || target.y < source.bounds.y || target.x + target.width > source.bounds.x + source.width || target.y + target.height > source.bounds.y + source.height) throw new Error("crop boundsが入力fieldの範囲外です");
  const data = new source.data.constructor(target.width * target.height);
  for (let y = 0; y < target.height; y++) for (let x = 0; x < target.width; x++) {
    const sourceIndex = (target.y + y - source.bounds.y) * source.width + (target.x + x - source.bounds.x);
    data[y * target.width + x] = source.data[sourceIndex];
  }
  return { field: createFieldValue("scalar-field", { bounds: target, width: target.width, height: target.height }, data) };
}

function boundedWindow({ inputs, params }) {
  const source = normalizeBoundsPayload(inputs.bounds, "bounded-window.bounds");
  const padding = Math.max(0, Math.min(MOD3_LIMITS.worldgen45.boundsDimension, integer(params?.padding, 0)));
  return { bounds: createTypedValue("region-bounds", { x: source.x - padding, y: source.y - padding, width: source.width + padding * 2, height: source.height + padding * 2 }) };
}

function scaleTransform({ inputs, params }) {
  const source = normalizeBoundsPayload(inputs.bounds, "scale-transform.bounds");
  const scale = finiteNumber(params?.scale, 1);
  if (scale <= 0 || scale > MOD3_LIMITS.worldgen45.boundsDimension) throw new Error("scale-transformのscaleが範囲外です");
  return { bounds: createTypedValue("region-bounds", { x: source.x, y: source.y, width: Math.max(1, Math.round(source.width * scale)), height: Math.max(1, Math.round(source.height * scale)) }) };
}

function connectorInject({ inputs }) {
  const paths = inputs.paths?.value;
  const connectors = inputs.connectors?.value;
  const items = [...(paths?.items || [])];
  for (const connector of connectors?.items || connectors || []) {
    if (!Array.isArray(connector.points) || connector.points.length < 2) continue;
    items.push({ id: String(connector.id || `connector-${items.length + 1}`), points: connector.points.map(point => Array.isArray(point) ? [...point] : { ...point }) });
  }
  return { paths: createTypedValue("path-set", { items, count: items.length }) };
}

function connectivityRepair({ inputs, budget }) {
  const source = binaryData(inputs.mask, "connectivity-repair.mask");
  const data = Uint8Array.from(source.data);
  const start = data.findIndex(Boolean);
  if (start < 0) return { mask: createFieldValue("binary-mask", source, data) };
  const visited = new Uint8Array(data.length), queue = [start];
  visited[start] = 1;
  const neighbors = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  const indexAt = (x, y) => (y - source.bounds.y) * source.width + (x - source.bounds.x);
  for (let cursor = 0; cursor < queue.length; cursor++) {
    budget.consume("nodes");
    const index = queue[cursor], x = source.bounds.x + index % source.width, y = source.bounds.y + Math.floor(index / source.width);
    for (const [dx, dy] of neighbors) {
      const nx = x + dx, ny = y + dy;
      if (nx < source.bounds.x || ny < source.bounds.y || nx >= source.bounds.x + source.width || ny >= source.bounds.y + source.height) continue;
      const next = indexAt(nx, ny);
      if (!visited[next] && data[next]) { visited[next] = 1; queue.push(next); }
    }
  }
  for (let index = 0; index < data.length; index++) if (data[index] && !visited[index]) data[index] = 0;
  return { mask: createFieldValue("binary-mask", source, data) };
}

const ADAPTER_SPECS = Object.freeze([
  ["field-threshold", { inputs: { field: "scalar-field" }, outputs: { mask: "binary-mask" }, execute: fieldThreshold, canonicalStrategy: "canonical-window" }],
  ["field-remap", { inputs: { field: "scalar-field" }, outputs: { field: "scalar-field" }, execute: fieldRemap, canonicalStrategy: "canonical-window" }],
  ["mask-invert", { inputs: { mask: "binary-mask" }, outputs: { mask: "binary-mask" }, execute: maskInvert, canonicalStrategy: "canonical-window" }],
  ["mask-union", { inputs: { left: "binary-mask", right: "binary-mask" }, outputs: { mask: "binary-mask" }, execute: invocation => binaryOperation("mask-union", invocation), canonicalStrategy: "canonical-window" }],
  ["mask-intersection", { inputs: { left: "binary-mask", right: "binary-mask" }, outputs: { mask: "binary-mask" }, execute: invocation => binaryOperation("mask-intersection", invocation), canonicalStrategy: "canonical-window" }],
  ["mask-difference", { inputs: { left: "binary-mask", right: "binary-mask" }, outputs: { mask: "binary-mask" }, execute: invocation => binaryOperation("mask-difference", invocation), canonicalStrategy: "canonical-window" }],
  ["mask-to-regions", { inputs: { mask: "binary-mask" }, outputs: { regions: "region-set" }, execute: maskToRegions, canonicalStrategy: "finite-single-window" }],
  ["regions-to-centroids", { inputs: { regions: "region-set" }, outputs: { points: "point-set" }, execute: ({ inputs }) => regionsToCentroids("regions-to-centroids", { inputs }), canonicalStrategy: "finite-single-window" }],
  ["rooms-to-centroids", { inputs: { rooms: "room-set" }, outputs: { points: "point-set" }, execute: ({ inputs }) => regionsToCentroids("rooms-to-centroids", { inputs }), canonicalStrategy: "finite-single-window" }],
  ["graph-to-paths", { inputs: { graph: "graph" }, outputs: { paths: "path-set" }, execute: graphToPaths, canonicalStrategy: "finite-single-window" }],
  ["paths-to-mask", { inputs: { paths: "path-set", bounds: "region-bounds" }, outputs: { mask: "binary-mask" }, execute: pathsToMask, canonicalStrategy: "finite-single-window" }],
  ["crop", { inputs: { field: "scalar-field", bounds: "region-bounds" }, outputs: { field: "scalar-field" }, execute: cropField, canonicalStrategy: "canonical-window" }],
  ["bounded-window", { inputs: { bounds: "region-bounds" }, outputs: { bounds: "region-bounds" }, execute: boundedWindow, canonicalStrategy: "finite-single-window" }],
  ["scale-transform", { inputs: { bounds: "region-bounds" }, outputs: { bounds: "region-bounds" }, execute: scaleTransform, canonicalStrategy: "finite-single-window" }],
  ["connector-inject", { inputs: { paths: "path-set", connectors: "feature-set" }, outputs: { paths: "path-set" }, execute: connectorInject, canonicalStrategy: "finite-single-window" }],
  ["connectivity-repair", { inputs: { mask: "binary-mask" }, outputs: { mask: "binary-mask" }, execute: connectivityRepair, playableOnly: true, canonicalStrategy: "finite-single-window" }],
  ["bounds-to-tile-domain", { inputs: { bounds: "region-bounds" }, outputs: { domain: "tile-domain" }, execute: boundsToTileDomain, canonicalStrategy: "canonical-window" }],
  ["paths-to-mask-v2", { inputs: { paths: "path-set", bounds: "region-bounds" }, outputs: { mask: "binary-mask" }, execute: pathsToMaskV2, canonicalStrategy: "finite-single-window" }]
]);

export const WORLDGEN45_ADAPTER_KINDS = Object.freeze([...ADAPTER_KIND_SET].sort());

export function normalizeAdapterDefinition(definition, { path = "$adapter" } = {}) {
  if (!definition || typeof definition !== "object") throw new Error(`${path}はadapter definitionが必要です`);
  if (!ADAPTER_KIND_SET.has(definition.kind)) throw new Error(`${path}.kindが未登録です: ${String(definition.kind)}`);
  if (definition.requiredHalo !== undefined
    && (!Number.isInteger(definition.requiredHalo) || definition.requiredHalo < 0 || definition.requiredHalo > MOD3_LIMITS.worldgen45.boundsDimension)) {
    throw new Error(`${path}.requiredHaloは0〜${MOD3_LIMITS.worldgen45.boundsDimension}の整数が必要です`);
  }
  const canonicalStrategy = definition.canonicalStrategy === undefined || definition.canonicalStrategy === null
    ? undefined
    : String(definition.canonicalStrategy);
  if (canonicalStrategy !== undefined && !CANONICAL_STRATEGIES.has(canonicalStrategy)) {
    throw new Error(`${path}.canonicalStrategyが不正です: ${canonicalStrategy}`);
  }
  return Object.freeze({
    kind: definition.kind,
    inputs: normalizePortMap(definition.inputs, { requiredDefault: true, required: true, path: `${path}.inputs` }),
    outputs: normalizePortMap(definition.outputs, { requiredDefault: true, required: true, path: `${path}.outputs` }),
    budget: normalizeExecutionBudget(definition.budget || { nodes: MOD3_LIMITS.worldgen45.maxOutputCells }, `${path}.budget`),
    playableOnly: definition.playableOnly === true,
    requiredHalo: definition.requiredHalo === undefined ? 0 : definition.requiredHalo,
    ...(canonicalStrategy === undefined ? {} : { canonicalStrategy })
  });
}

function implementationFunction(implementation, path) {
  const execute = typeof implementation === "function" ? implementation : implementation?.execute;
  if (typeof execute !== "function") throw new Error(`${path}にはhost-side execute functionが必要です`);
  return execute;
}

export class AlgorithmAdapterRegistry {
  constructor(entries = []) {
    this._entries = new Map();
    this._frozen = false;
    for (const entry of entries) this.register(entry.definition || entry, entry.execute || entry.implementation);
  }

  register(definition, implementation) {
    if (this._frozen) throw new Error("AlgorithmAdapterRegistryはfreeze済みです");
    const normalized = normalizeAdapterDefinition(definition);
    const execute = implementationFunction(implementation, `$adapter[${normalized.kind}]`);
    if (this._entries.has(normalized.kind)) throw new Error(`Adapter kindが重複しています: ${normalized.kind}`);
    this._entries.set(normalized.kind, Object.freeze({ definition: normalized, execute, kind: normalized.kind }));
    return this;
  }

  resolve(kind, { required = true } = {}) {
    const entry = this._entries.get(typeof kind === "string" ? kind : kind?.kind);
    if (!entry && required) throw new Error(`Adapter実装がregistryにありません: ${String(kind)}`);
    return entry || null;
  }

  get(kind, options = {}) {
    return this.resolve(kind, options);
  }

  list() {
    return Object.freeze([...this._entries.values()].map(entry => Object.freeze({ ...entry.definition })).sort((a, b) => a.kind.localeCompare(b.kind)));
  }

  freeze() {
    this._frozen = true;
    return this;
  }
}

export function createDefaultAlgorithmAdapterRegistry() {
  const registry = new AlgorithmAdapterRegistry();
  for (const [kind, spec] of ADAPTER_SPECS) registry.register({ kind, ...spec }, spec.execute);
  return registry.freeze();
}

function normalizeAdapterInputs(inputs, definition) {
  if (!isPlainObject(inputs)) throw new Error("adapter inputはport mapが必要です");
  const normalized = {};
  for (const [key, value] of Object.entries(inputs)) {
    if (!definition.inputs[key]) throw new Error(`adapter input portが未定義です: ${key}`);
    normalized[key] = cloneTypedValue(value, { path: `$adapter.inputs.${key}` });
  }
  for (const [key, port] of Object.entries(definition.inputs)) {
    if (normalized[key] === undefined && port.required) throw new Error(`adapter inputが不足しています: ${key}`);
    if (normalized[key] !== undefined) assertTypedValue(normalized[key], port.type, { path: `$adapter.inputs.${key}`, maxItems: port.maxItems });
  }
  return Object.freeze(normalized);
}

export function executeAlgorithmAdapter(adapter, inputs = {}, options = {}) {
  const registry = options.adapterRegistry || options.registry || createDefaultAlgorithmAdapterRegistry();
  const entry = registry.resolve(typeof adapter === "string" ? adapter : adapter?.kind, { required: true });
  const definition = normalizeAdapterDefinition(typeof adapter === "string" ? entry.definition : adapter);
  if (definition.playableOnly && (options.mode || options.context?.mode || "raw") !== "playable") throw new Error(`Adapter ${definition.kind}はPlayable modeだけで実行できます`);
  const context = options.context?.mode
    ? options.context
    : createExecutionContext({ ...options, algorithmMode: options.mode || "raw", nodeId: options.nodeId || definition.kind, budget: definition.budget });
  const normalizedInputs = normalizeAdapterInputs(inputs, definition);
  const params = snapshotValue(options.params || {}, "$adapter.params");
  const budget = options.budgetTracker || createBudgetTracker(context.budget, definition.budget);
  const invocation = Object.freeze({
    definition,
    inputs: normalizedInputs,
    params,
    context,
    mode: context.mode,
    backend: context.backend,
    random: createExecutionRng(context, definition.kind),
    budget,
    requiredHalo: definition.requiredHalo
  });
  const rawOutputs = entry.execute(invocation);
  if (!isPlainObject(rawOutputs) || (rawOutputs && typeof rawOutputs.then === "function")) throw new Error(`Adapter ${definition.kind}は同期的なoutput mapを返す必要があります`);
  const outputs = {};
  for (const [key, value] of Object.entries(rawOutputs)) {
    const port = definition.outputs[key];
    if (!port) throw new Error(`adapter output portが未定義です: ${key}`);
    const copy = cloneTypedValue(value, { path: `$adapter.outputs.${key}` });
    assertTypedValue(copy, port.type, { path: `$adapter.outputs.${key}`, maxItems: port.maxItems });
    outputs[key] = copy;
    budget.consume("cells", estimateValueItems(copy));
  }
  for (const [key, port] of Object.entries(definition.outputs)) if (port.required && !outputs[key]) throw new Error(`adapter outputが不足しています: ${key}`);
  return Object.freeze({ kind: definition.kind, requiredHalo: definition.requiredHalo, outputs: Object.freeze(outputs), budget: budget.snapshot() });
}
