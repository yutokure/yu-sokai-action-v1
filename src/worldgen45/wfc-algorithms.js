import { MOD3_LIMITS, WORLDGEN45_ALGORITHM_KINDS } from "../mods3/constants.js";
import {
  createAlgorithmKernelRegistry
} from "./algorithm-kernel-registry.js";
import { executeAlgorithmKernel } from "./algorithm-kernel-runtime.js";
import { normalizeWorldgen45Bounds } from "./canonical-window.js";
import { createTypedValue } from "./types.js";
import { WFC_OVERLAPPING_STRICT_ABI } from "./algorithm-successor-params.js";
export { WFC_OVERLAPPING_STRICT_ABI } from "./algorithm-successor-params.js";
import {
  FOUNDATIONAL_ALGORITHM_DEFINITIONS,
  runFoundationalWfcSimpleTiled
} from "./foundational-algorithms.js";
import {
  safeAdd,
  safeMultiply,
  weightedCandidateOrderingUpperBound,
  weightedShannonEntropy
} from "./wfc-accounting.js";

const WFC_KINDS = Object.freeze([
  "wfc-simple-tiled",
  "wfc-overlapping",
  "wfc-nested",
  "wfc-boundary-conditioned"
]);
const WFC_KIND_SET = new Set(WFC_KINDS);
const WFC_DIRECTIONS = Object.freeze([
  Object.freeze({ name: "north", dx: 0, dy: -1, opposite: "south" }),
  Object.freeze({ name: "east", dx: 1, dy: 0, opposite: "west" }),
  Object.freeze({ name: "south", dx: 0, dy: 1, opposite: "north" }),
  Object.freeze({ name: "west", dx: -1, dy: 0, opposite: "east" })
]);
const DIRECTION_ALIASES = Object.freeze({
  north: Object.freeze(["north", "up"]),
  east: Object.freeze(["east", "right"]),
  south: Object.freeze(["south", "down"]),
  west: Object.freeze(["west", "left"])
});
const MAX_TILES = 8;
const MAX_PATTERN_SIZE = 4;
const MAX_PATTERNS = 4_096;
// WFC is deliberately given a smaller cell envelope than the framework-wide
// one-million-cell limit.  A finite solver may need one decision per cell and
// its worst-case trail/queue bound must be rejected before allocation rather
// than failing halfway through a search.
const MAX_WFC_OUTPUT_CELLS = 65_536;
const MAX_TRAIL_ENTRIES = 8_000_000;
const MAX_DECISIONS = MAX_WFC_OUTPUT_CELLS;
const MAX_QUEUE_ENTRIES = 8_000_000;
const MAX_MEMORY_BYTES = 64 * 1024 * 1024;
const MAX_OUTPUT_CELLS = MAX_WFC_OUTPUT_CELLS;
const SOLVER_METADATA_BYTES = 16_384;
const DECISION_FRAME_BASE_BYTES = 64;
const DECISION_CANDIDATE_BYTES = 8;
const WFC_BUDGET = Object.freeze({
  steps: 1_000_000,
  backtracks: 100_000,
  nodes: 1_000_000,
  evaluations: 1_000_000
});
const OVERLAPPING_PARAM_NAMES = Object.freeze([
  "tiles", "adjacency", "weights", "patternSize", "symmetry", "periodicInput", "maxPatterns", "conditionOutput", "completionABI"
]);
function strictOverlappingCompletion(params) {
  if (params.completionABI === undefined) return false;
  if (params.completionABI !== WFC_OVERLAPPING_STRICT_ABI) throw new Error("wfc-overlapping.completionABIが未対応です");
  return true;
}
const NESTED_PARAM_NAMES = Object.freeze([
  "tiles", "adjacency", "weights", "nestSize", "nestingDepth", "preserveInput",
  "innerTiles", "innerAdjacency", "innerWeights", "children", "nestedChildren", "childrenByLevel", "outerData"
]);
const BOUNDARY_PARAM_NAMES = Object.freeze([
  "tiles", "adjacency", "weights", "boundary", "boundaryMode", "preserveBoundaryData"
]);

function isPlainObject(value) {
  if (!value || typeof value !== "object") return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function integerParam(params, name, fallback, minimum, maximum, path) {
  const value = params?.[name];
  if (value === undefined) return fallback;
  const number = Number(value);
  if (!Number.isInteger(number) || number < minimum || number > maximum) {
    throw new Error(`${path}.${name}は${minimum}〜${maximum}の整数が必要です`);
  }
  return number;
}

function booleanParam(params, name, fallback, path) {
  const value = params?.[name];
  if (value === undefined) return fallback;
  if (typeof value !== "boolean") throw new Error(`${path}.${name}はbooleanが必要です`);
  return value;
}

function assertAllowedParams(params, allowed, path) {
  if (params !== undefined && !isPlainObject(params)) throw new Error(`${path}はparam objectが必要です`);
  for (const key of Object.keys(params || {})) {
    if (!allowed.includes(key)) throw new Error(`${path}.${key}は未対応のparamです`);
  }
}

function normalizeWeights(values, count, path) {
  if (values === undefined) return Float64Array.from({ length: count }, () => 1);
  if (!Array.isArray(values) && !ArrayBuffer.isView(values)) throw new Error(`${path}はweight配列が必要です`);
  if (values.length !== count) throw new Error(`${path}の要素数が候補数と一致しません`);
  const weights = new Float64Array(count);
  for (let index = 0; index < count; index++) {
    const number = Number(values[index]);
    if (!Number.isFinite(number) || number <= 0 || number > 1_000_000) {
      throw new Error(`${path}[${index}]は0より大きい有限値が必要です`);
    }
    weights[index] = number;
  }
  return weights;
}

function normalizeTiles(payload, params, path) {
  const values = params?.tiles ?? payload?.tiles ?? [0, 1];
  if ((!Array.isArray(values) && !ArrayBuffer.isView(values)) || values.length < 1 || values.length > MAX_TILES) {
    throw new Error(`${path}.tilesは1〜${MAX_TILES}件必要です`);
  }
  const tiles = Array.from(values, (value, index) => {
    const tile = Number(value);
    if (!Number.isInteger(tile) || tile < 0 || tile > 255) throw new Error(`${path}.tiles[${index}]が不正です`);
    return tile;
  });
  if (new Set(tiles).size !== tiles.length) throw new Error(`${path}.tilesが重複しています`);
  return Object.freeze(tiles);
}

function normalizeGridDomain(value, path, maxOutputCells) {
  if (!value || value.type !== "tile-domain" || !isPlainObject(value.value)) {
    throw new Error(`${path}にはtile-domainが必要です`);
  }
  const payload = value.value;
  const bounds = normalizeWorldgen45Bounds(payload.bounds, `${path}.bounds`);
  const width = payload.width === undefined ? bounds.width : Number(payload.width);
  const height = payload.height === undefined ? bounds.height : Number(payload.height);
  if (!Number.isInteger(width) || !Number.isInteger(height) || width !== bounds.width || height !== bounds.height) {
    throw new Error(`${path}.width/heightがboundsと一致しません`);
  }
  const cells = width * height;
  if (cells > maxOutputCells) throw new Error(`${path}のcell数が上限を超えています: ${cells} > ${maxOutputCells}`);
  if (payload.data !== undefined && (!payload.data || typeof payload.data.length !== "number" || payload.data.length !== cells)) {
    throw new Error(`${path}.dataがboundsと一致しません`);
  }
  return Object.freeze({ value, payload, bounds, width, height, cells, data: payload.data });
}

function validateDomainData(source, tiles, path) {
  if (source.data === undefined) return;
  for (let index = 0; index < source.data.length; index++) {
    tileIndex(Number(source.data[index]), tiles, `${path}.data[${index}]`, { allowUnknown: true });
  }
}

function directionValue(source, name) {
  for (const alias of DIRECTION_ALIASES[name]) if (source?.[alias] !== undefined) return source[alias];
  return undefined;
}

function tileIndex(value, tiles, path, { allowUnknown = false } = {}) {
  const number = Number(value);
  if (allowUnknown && number === -1) return -1;
  if (!Number.isInteger(number)) throw new Error(`${path}は整数tile値が必要です`);
  const index = tiles.indexOf(number);
  if (index < 0) throw new Error(`${path}がtilesにありません: ${String(value)}`);
  return index;
}

function valuesMask(values, tiles, all, path, { allowEmpty = false } = {}) {
  if (values === undefined) return all;
  const list = Array.isArray(values) || ArrayBuffer.isView(values) ? Array.from(values) : [values];
  if (!list.length) {
    if (allowEmpty) return 0;
    throw new Error(`${path}は1件以上のtile値が必要です`);
  }
  let mask = 0;
  for (const [index, value] of list.entries()) mask |= 1 << tileIndex(value, tiles, `${path}[${index}]`);
  return mask >>> 0;
}

function normalizeAdjacency(payload, params, tiles, path) {
  const source = params?.adjacency ?? payload?.adjacency;
  const all = (1 << tiles.length) - 1;
  const topLevelDirectional = isPlainObject(source)
    && WFC_DIRECTIONS.some(direction => directionValue(source, direction.name) !== undefined);
  const masks = new Uint16Array(tiles.length * WFC_DIRECTIONS.length);
  for (let tile = 0; tile < tiles.length; tile++) {
    const tileSource = topLevelDirectional
      ? undefined
      : source?.[String(tiles[tile])] ?? source?.[String(tile)];
    if (tileSource !== undefined && !Array.isArray(tileSource) && !ArrayBuffer.isView(tileSource) && !isPlainObject(tileSource)) {
      throw new Error(`${path}[${tiles[tile]}]が不正です`);
    }
    const directionalKeys = isPlainObject(tileSource)
      ? WFC_DIRECTIONS.flatMap(direction => DIRECTION_ALIASES[direction.name]).filter(alias => tileSource[alias] !== undefined)
      : [];
    const legacyRightObject = directionalKeys.length === 1
      && directionalKeys[0] === "right"
      && (Array.isArray(tileSource?.right) || ArrayBuffer.isView(tileSource?.right));
    const hasDirectionalKeys = directionalKeys.length > 0 && !legacyRightObject;
    for (let directionIndex = 0; directionIndex < WFC_DIRECTIONS.length; directionIndex++) {
      const direction = WFC_DIRECTIONS[directionIndex];
      let values;
      if (topLevelDirectional) {
        const directionalSource = directionValue(source, direction.name);
        if (directionalSource !== undefined && isPlainObject(directionalSource)) {
          values = directionalSource[String(tiles[tile])] ?? directionalSource[String(tile)];
        } else {
          values = directionalSource;
        }
      } else if (Array.isArray(tileSource) || ArrayBuffer.isView(tileSource)) {
        values = tileSource;
      } else if (tileSource === undefined) {
        values = undefined;
      } else if (legacyRightObject) {
        values = tileSource.right;
      } else {
        values = directionValue(tileSource, direction.name);
        if (values === undefined && !hasDirectionalKeys && tileSource.right !== undefined) values = tileSource.right;
      }
      masks[tile * WFC_DIRECTIONS.length + directionIndex] = valuesMask(
        values,
        tiles,
        all,
        `${path}[${tiles[tile]}].${direction.name}`,
        { allowEmpty: true }
      );
    }
  }
  for (let tile = 0; tile < tiles.length; tile++) {
    for (let directionIndex = 0; directionIndex < WFC_DIRECTIONS.length; directionIndex++) {
      const allowed = masks[tile * WFC_DIRECTIONS.length + directionIndex];
      const oppositeIndex = WFC_DIRECTIONS.findIndex(direction => direction.name === WFC_DIRECTIONS[directionIndex].opposite);
      for (let neighbor = 0; neighbor < tiles.length; neighbor++) if (allowed & (1 << neighbor)) {
        const reciprocal = masks[neighbor * WFC_DIRECTIONS.length + oppositeIndex];
        if (!(reciprocal & (1 << tile))) {
          throw new Error(`${path}が非reciprocalです: ${tiles[tile]} ${WFC_DIRECTIONS[directionIndex].name} ${tiles[neighbor]}`);
        }
      }
    }
  }
  return masks;
}

function adjacencyMetadata(tiles, masks) {
  return Object.fromEntries(tiles.map((tile, tileIndexValue) => [
    String(tile), Object.fromEntries(WFC_DIRECTIONS.map((direction, directionIndex) => [
      direction.name,
      tiles.filter((_, neighbor) => masks[tileIndexValue * WFC_DIRECTIONS.length + directionIndex] & (1 << neighbor))
    ]))
  ]));
}

function bitWords(count) {
  return Math.ceil(count / 32);
}

function compatibilityByteLength(candidateCount, label = "WFC compatibility") {
  return safeMultiply(
    `${label} bytes`,
    WFC_DIRECTIONS.length,
    candidateCount,
    bitWords(candidateCount),
    Uint32Array.BYTES_PER_ELEMENT
  );
}

function allWordMask(count, wordIndex, words) {
  if (wordIndex !== words - 1 || count % 32 === 0) return 0xFFFFFFFF;
  return (2 ** (count % 32) - 1) >>> 0;
}

function setBit(buffer, offset, index) {
  buffer[offset + (index >>> 5)] |= (1 << (index & 31)) >>> 0;
}

function bitIsSet(buffer, offset, index) {
  return (buffer[offset + (index >>> 5)] & ((1 << (index & 31)) >>> 0)) !== 0;
}

function popCount32(value) {
  let count = 0;
  let remaining = value >>> 0;
  while (remaining) {
    remaining = (remaining & (remaining - 1)) >>> 0;
    count += 1;
  }
  return count;
}

function firstBit(buffer, offset, words, candidateCount) {
  for (let word = 0; word < words; word++) {
    let value = buffer[offset + word] >>> 0;
    if (word === words - 1 && candidateCount % 32 !== 0) value &= allWordMask(candidateCount, word, words);
    if (value) {
      let bit = 0;
      while ((value & 1) === 0) {
        value >>>= 1;
        bit += 1;
      }
      return (word << 5) + bit;
    }
  }
  return -1;
}

function domainEntropy(domains, offset, words, candidateCount, weights) {
  let count = 0;
  let totalWeight = 0;
  let sumWeightLogWeight = 0;
  for (let word = 0; word < words; word++) {
    let remaining = domains[offset + word] >>> 0;
    if (word === words - 1 && candidateCount % 32 !== 0) remaining &= allWordMask(candidateCount, word, words);
    while (remaining) {
      const bit = remaining & -remaining;
      const bitIndex = 31 - Math.clz32(bit);
      const candidate = (word << 5) + bitIndex;
      const weight = weights[candidate];
      totalWeight += weight;
      sumWeightLogWeight += weight * Math.log(weight);
      count += 1;
      remaining = (remaining ^ bit) >>> 0;
    }
  }
  return Object.freeze({
    count,
    entropy: weightedShannonEntropy(count, totalWeight, sumWeightLogWeight),
    wordEvaluations: words,
    candidateEvaluations: count,
    evaluations: safeAdd("generic WFC entropy evaluations", words, count)
  });
}

function weightedCandidateOrder(domains, offset, words, candidateCount, weights, random, budget, onEvaluations) {
  const remaining = [];
  for (let word = 0; word < words; word++) {
    let bits = domains[offset + word] >>> 0;
    if (word === words - 1 && candidateCount % 32 !== 0) bits &= allWordMask(candidateCount, word, words);
    while (bits) {
      const bit = bits & -bits;
      remaining.push((word << 5) + (31 - Math.clz32(bit)));
      bits = (bits ^ bit) >>> 0;
    }
  }
  const ordered = [];
  let weightScans = 0;
  let selectionScans = 0;
  let removalMoves = 0;
  while (remaining.length) {
    let total = 0;
    for (const candidate of remaining) total += weights[candidate];
    let cursor = (random?.() ?? 0) * total;
    let selectedIndex = remaining.length - 1;
    for (let index = 0; index < remaining.length; index++) {
      cursor -= weights[remaining[index]];
      if (cursor <= 0) {
        selectedIndex = index;
        break;
      }
    }
    ordered.push(remaining[selectedIndex]);
    const oldRemainingLength = remaining.length;
    const selectionVisited = selectedIndex + 1;
    const removalShiftCost = oldRemainingLength - selectedIndex - 1;
    weightScans = safeAdd("generic WFC candidate ordering weight scans", weightScans, oldRemainingLength);
    selectionScans = safeAdd("generic WFC candidate ordering selection scans", selectionScans, selectionVisited);
    removalMoves = safeAdd("generic WFC candidate ordering removal moves", removalMoves, removalShiftCost);
    remaining.splice(selectedIndex, 1);
  }
  const weightedEvaluations = safeAdd(
    "generic WFC candidate ordering evaluations",
    weightScans,
    selectionScans,
    removalMoves
  );
  const accounting = Object.freeze({
    domainWordEvaluations: words,
    weightScans,
    selectionScans,
    removalMoves,
    weightedEvaluations,
    evaluations: safeAdd("generic WFC candidate ordering total evaluations", words, weightedEvaluations)
  });
  budget?.consume("evaluations", accounting.evaluations);
  onEvaluations?.(accounting);
  return ordered;
}

function tileCompatibility(tileCount, masks) {
  const words = bitWords(tileCount);
  const compatibility = new Uint32Array(compatibilityByteLength(tileCount) / Uint32Array.BYTES_PER_ELEMENT);
  for (let tile = 0; tile < tileCount; tile++) for (let direction = 0; direction < WFC_DIRECTIONS.length; direction++) {
    const offset = (direction * tileCount + tile) * words;
    const mask = masks[tile * WFC_DIRECTIONS.length + direction];
    for (let neighbor = 0; neighbor < tileCount; neighbor++) if (mask & (1 << neighbor)) setBit(compatibility, offset, neighbor);
  }
  return Object.freeze({ compatibility, words });
}

function compactPatternCompatibility(model) {
  // Keep a compact, directly auditable bitset only for small models.  Large
  // models retain the typed solver table internally without duplicating it in
  // the public metadata payload.
  if (model.patterns.length > 64) return {};
  return {
    patternCompatibilityWords: model.words,
    patternCompatibility: Array.from(model.compatibility)
  };
}

function initialWaveDomains(cells, candidateCount) {
  const words = bitWords(candidateCount);
  const domains = new Uint32Array(cells * words);
  for (let cell = 0; cell < cells; cell++) for (let word = 0; word < words; word++) {
    domains[cell * words + word] = allWordMask(candidateCount, word, words);
  }
  return Object.freeze({ domains, words });
}

function restrictWaveDomain(domains, words, candidateCount, cell, candidates, path) {
  const offset = cell * words;
  const allowed = new Uint32Array(words);
  const list = Array.isArray(candidates) || ArrayBuffer.isView(candidates) ? Array.from(candidates) : [candidates];
  if (!list.length) throw new Error(`${path}は1件以上の候補が必要です`);
  for (const [index, candidate] of list.entries()) {
    if (!Number.isInteger(candidate) || candidate < 0 || candidate >= candidateCount) {
      throw new Error(`${path}[${index}]が候補範囲外です`);
    }
    setBit(allowed, 0, candidate);
  }
  let nonempty = false;
  for (let word = 0; word < words; word++) {
    domains[offset + word] &= allowed[word];
    nonempty ||= domains[offset + word] !== 0;
  }
  if (!nonempty) throw new Error(`${path}が空domainになります`);
}

function restrictWaveMask(domains, words, candidateCount, cell, mask, path) {
  const normalizedMask = Number(mask) >>> 0;
  if (!normalizedMask) throw new Error(`${path}が空domainになります`);
  const offset = cell * words;
  let nonempty = false;
  for (let word = 0; word < words; word++) {
    const allowed = word === 0 ? normalizedMask : 0;
    domains[offset + word] &= allowed;
    nonempty ||= domains[offset + word] !== 0;
  }
  if (!nonempty) throw new Error(`${path}が空domainになります`);
  void candidateCount;
}

function waveMemoryPlan({ cells, candidateCount, compatibility, initialDomainBytes = 0, weightBytes = 0, label }) {
  const words = bitWords(candidateCount);
  const theoreticalTrailEntries = safeMultiply(`${label} change-trail theoretical entries`, cells, words, candidateCount);
  if (theoreticalTrailEntries > MAX_TRAIL_ENTRIES) {
    throw new Error(`${label}のchange-trail理論上限が大きすぎます: ${theoreticalTrailEntries} > ${MAX_TRAIL_ENTRIES}`);
  }
  const maxTrail = Math.max(64, theoreticalTrailEntries);
  const theoreticalQueueEntries = safeAdd(`${label} propagation queue theoretical entries`, maxTrail, cells, 1);
  if (theoreticalQueueEntries > MAX_QUEUE_ENTRIES) {
    throw new Error(`${label}のpropagation queue理論上限が大きすぎます: ${theoreticalQueueEntries} > ${MAX_QUEUE_ENTRIES}`);
  }
  const maxDecisions = Math.max(1, Math.min(MAX_DECISIONS, cells));
  const memoryBreakdown = {
    domainBytes: safeMultiply(`${label} domain bytes`, cells, words, Uint32Array.BYTES_PER_ELEMENT),
    compatibilityBytes: compatibility.byteLength,
    initialDomainBytes,
    weightBytes,
    trailBytes: safeMultiply(`${label} trail bytes`, maxTrail, Int32Array.BYTES_PER_ELEMENT * 2 + Uint32Array.BYTES_PER_ELEMENT),
    queueBytes: safeMultiply(`${label} queue bytes`, theoreticalQueueEntries, Int32Array.BYTES_PER_ELEMENT),
    initialQueueBytes: safeMultiply(`${label} initial queue bytes`, cells, Int32Array.BYTES_PER_ELEMENT),
    workingMaskBytes: safeMultiply(`${label} working mask bytes`, words, Uint32Array.BYTES_PER_ELEMENT),
    entropyCacheBytes: safeMultiply(
      `${label} entropy cache bytes`,
      cells,
      Int32Array.BYTES_PER_ELEMENT + Float64Array.BYTES_PER_ELEMENT + Uint8Array.BYTES_PER_ELEMENT
    ),
    decisionBytes: safeMultiply(`${label} decision bytes`, maxDecisions, DECISION_FRAME_BASE_BYTES + candidateCount * DECISION_CANDIDATE_BYTES),
    outputBytes: safeMultiply(`${label} output bytes`, cells, Uint32Array.BYTES_PER_ELEMENT),
    metadataBytes: SOLVER_METADATA_BYTES
  };
  return Object.freeze({
    words,
    maxTrail,
    maxDecisions,
    maxQueue: theoreticalQueueEntries,
    memoryBreakdown: Object.freeze(memoryBreakdown),
    estimatedMemoryBytes: Object.values(memoryBreakdown).reduce(
      (sum, value) => safeAdd(`${label} memory estimate`, sum, value),
      0
    )
  });
}

function solveWave({
  width,
  height,
  candidateCount,
  compatibility,
  compatibilityWords,
  weights,
  initialDomains,
  random,
  budget,
  maxMemoryBytes,
  maxOutputCells,
  label
}) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) {
    throw new Error(`${label}のwidth/heightが不正です`);
  }
  const cells = width * height;
  if (cells > maxOutputCells) throw new Error(`${label}のcell数が上限を超えています: ${cells} > ${maxOutputCells}`);
  if (!Number.isInteger(candidateCount) || candidateCount < 1 || candidateCount > MAX_PATTERNS) {
    throw new Error(`${label}の候補数が範囲外です`);
  }
  const words = bitWords(candidateCount);
  if (compatibilityWords !== words || !compatibility || compatibility.length !== WFC_DIRECTIONS.length * candidateCount * words) {
    throw new Error(`${label}のcompatibility shapeが不正です`);
  }
  if (!weights || weights.length !== candidateCount) throw new Error(`${label}のweightsが候補数と一致しません`);
  if (initialDomains !== undefined
    && (!ArrayBuffer.isView(initialDomains) || initialDomains.length !== cells * words)) {
    throw new Error(`${label}のinitial domain shapeが不正です`);
  }
  // At least one complete entropy scan is unavoidable.  One word visit and
  // one active-candidate visit per cell are reserved before solver state is
  // allocated; actual scans consume their exact candidate counts below.
  const entropyPreflightEvaluations = safeMultiply(`${label} entropy preflight`, cells, words + 1);
  budget.assertWithin("evaluations", entropyPreflightEvaluations);
  const memoryPlan = waveMemoryPlan({
    cells,
    candidateCount,
    compatibility,
    initialDomainBytes: initialDomains?.byteLength ?? 0,
    weightBytes: weights?.byteLength ?? 0,
    label
  });
  if (memoryPlan.estimatedMemoryBytes > maxMemoryBytes) {
    throw new Error(`${label}のbounded memory予算を満たせません: ${memoryPlan.estimatedMemoryBytes} > ${maxMemoryBytes}`);
  }
  const { maxTrail, maxDecisions, maxQueue } = memoryPlan;
  const domains = new Uint32Array(cells * words);
  for (let cell = 0; cell < cells; cell++) for (let word = 0; word < words; word++) {
    const all = allWordMask(candidateCount, word, words);
    const restricted = initialDomains ? initialDomains[cell * words + word] : all;
    domains[cell * words + word] = all & restricted;
  }
  const trailCells = new Int32Array(maxTrail);
  const trailWords = new Int32Array(maxTrail);
  const trailValues = new Uint32Array(maxTrail);
  let trailLength = 0;
  let maxTrailLength = 0;
  const decisionStack = [];
  let maxDecisionDepth = 0;
  let propagationSteps = 0;
  let entropyEvaluations = 0;
  let entropyWordEvaluations = 0;
  let entropyCandidateEvaluations = 0;
  let candidateOrderingEvaluations = 0;
  let candidateOrderingWeightScans = 0;
  let candidateOrderingSelectionScans = 0;
  let candidateOrderingRemovalMoves = 0;
  let candidateOrderingDomainEvaluations = 0;
  let compatibilityEvaluations = 0;
  let firstDecisionIndex = null;
  const entropyCounts = new Int32Array(cells);
  const entropyValues = new Float64Array(cells);
  const entropyDirty = new Uint8Array(cells);
  const indexAt = (x, y) => y * width + x;
  const setWord = (cell, word, next) => {
    const offset = cell * words + word;
    const current = domains[offset] >>> 0;
    const normalized = next >>> 0;
    if (current === normalized) return false;
    if (trailLength >= maxTrail) throw new Error(`${label}のchange-trail上限を超えました: ${trailLength + 1} > ${maxTrail}`);
    trailCells[trailLength] = cell;
    trailWords[trailLength] = word;
    trailValues[trailLength] = current;
    trailLength += 1;
    maxTrailLength = Math.max(maxTrailLength, trailLength);
    domains[offset] = normalized;
    entropyDirty[cell] = 1;
    return true;
  };
  const setSingleton = (cell, candidate) => {
    for (let word = 0; word < words; word++) {
      const expected = word === (candidate >>> 5) ? ((1 << (candidate & 31)) >>> 0) : 0;
      setWord(cell, word, expected);
    }
  };
  const rollback = trailStart => {
    while (trailLength > trailStart) {
      trailLength -= 1;
      const cell = trailCells[trailLength];
      const word = trailWords[trailLength];
      domains[cell * words + word] = trailValues[trailLength];
      entropyDirty[cell] = 1;
    }
  };
  const enqueue = (queue, queueLength, cell) => {
    if (queueLength >= queue.length) throw new Error(`${label}のpropagation queue上限を超えました`);
    queue[queueLength] = cell;
    return queueLength + 1;
  };
  const queue = new Int32Array(maxQueue);
  const allowed = new Uint32Array(words);
  const propagate = (seedCells, seedCount = seedCells.length) => {
    let queueLength = 0;
    for (let index = 0; index < seedCount; index++) queueLength = enqueue(queue, queueLength, seedCells[index]);
    for (let cursor = 0; cursor < queueLength; cursor++) {
      budget.consume("steps");
      propagationSteps = safeAdd(`${label} propagation steps`, propagationSteps, 1);
      const cell = queue[cursor];
      const x = cell % width;
      const y = Math.floor(cell / width);
      for (let directionIndex = 0; directionIndex < WFC_DIRECTIONS.length; directionIndex++) {
        const direction = WFC_DIRECTIONS[directionIndex];
        const nx = x + direction.dx;
        const ny = y + direction.dy;
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        allowed.fill(0);
        const sourceOffset = cell * words;
        for (let word = 0; word < words; word++) {
          let candidates = domains[sourceOffset + word] >>> 0;
          if (word === words - 1 && candidateCount % 32 !== 0) candidates &= allWordMask(candidateCount, word, words);
          while (candidates) {
            const bit = candidates & -candidates;
            const candidate = (word << 5) + (31 - Math.clz32(bit));
            const compatibilityOffset = (directionIndex * candidateCount + candidate) * words;
            budget.consume("evaluations", words);
            compatibilityEvaluations = safeAdd(`${label} compatibility evaluations`, compatibilityEvaluations, words);
            for (let compatibleWord = 0; compatibleWord < words; compatibleWord++) {
              allowed[compatibleWord] |= compatibility[compatibilityOffset + compatibleWord];
            }
            candidates = (candidates ^ bit) >>> 0;
          }
        }
        const neighbor = indexAt(nx, ny);
        const neighborOffset = neighbor * words;
        let nonempty = false;
        let changed = false;
        budget.consume("evaluations", words);
        compatibilityEvaluations = safeAdd(`${label} compatibility evaluations`, compatibilityEvaluations, words);
        for (let word = 0; word < words; word++) {
          const next = (domains[neighborOffset + word] & allowed[word]) >>> 0;
          nonempty ||= next !== 0;
          changed ||= setWord(neighbor, word, next);
        }
        if (!nonempty) return false;
        if (changed) queueLength = enqueue(queue, queueLength, neighbor);
      }
    }
    return true;
  };
  const initialQueue = new Int32Array(cells);
  let initialQueueLength = 0;
  const evaluateEntropy = cell => {
    const state = domainEntropy(domains, cell * words, words, candidateCount, weights);
    budget.consume("evaluations", state.evaluations);
    entropyEvaluations = safeAdd(`${label} entropy evaluations`, entropyEvaluations, state.evaluations);
    entropyWordEvaluations = safeAdd(`${label} entropy word evaluations`, entropyWordEvaluations, state.wordEvaluations);
    entropyCandidateEvaluations = safeAdd(`${label} entropy candidate evaluations`, entropyCandidateEvaluations, state.candidateEvaluations);
    entropyCounts[cell] = state.count;
    entropyValues[cell] = state.entropy;
    entropyDirty[cell] = 0;
    return state;
  };
  const refreshEntropyStates = () => {
    for (let cell = 0; cell < cells; cell++) if (entropyDirty[cell]) evaluateEntropy(cell);
  };
  for (let cell = 0; cell < cells; cell++) {
    const state = evaluateEntropy(cell);
    if (state.count === 0) throw new Error(`${label}の初期制約が空domainになります`);
    if (state.count === 1) initialQueue[initialQueueLength++] = cell;
  }
  if (!propagate(initialQueue, initialQueueLength)) throw new Error(`${label}の初期制約が矛盾しています`);
  refreshEntropyStates();
  // Initial propagation is the immutable input baseline.  Only decisions and
  // their consequences occupy the rollback trail.
  trailLength = 0;
  while (true) {
    refreshEntropyStates();
    let selected = -1;
    let selectedEntropy = Number.POSITIVE_INFINITY;
    for (let cell = 0; cell < cells; cell++) {
      const count = entropyCounts[cell];
      if (count === 0) throw new Error(`${label}のdomainが空になりました`);
      if (count > 1 && entropyValues[cell] < selectedEntropy) {
        selected = cell;
        selectedEntropy = entropyValues[cell];
      }
    }
    if (selected < 0) break;
    if (firstDecisionIndex === null) firstDecisionIndex = selected;
    if (decisionStack.length >= maxDecisions) throw new Error(`${label}のdecision stack上限を超えました: ${decisionStack.length + 1} > ${maxDecisions}`);
    const choices = weightedCandidateOrder(
      domains,
      selected * words,
      words,
      candidateCount,
      weights,
      random,
      budget,
      accounting => {
        candidateOrderingEvaluations = safeAdd(`${label} candidate ordering evaluations`, candidateOrderingEvaluations, accounting.weightedEvaluations);
        candidateOrderingWeightScans = safeAdd(`${label} candidate ordering weight scans`, candidateOrderingWeightScans, accounting.weightScans);
        candidateOrderingSelectionScans = safeAdd(`${label} candidate ordering selection scans`, candidateOrderingSelectionScans, accounting.selectionScans);
        candidateOrderingRemovalMoves = safeAdd(`${label} candidate ordering removal moves`, candidateOrderingRemovalMoves, accounting.removalMoves);
        candidateOrderingDomainEvaluations = safeAdd(`${label} candidate ordering domain evaluations`, candidateOrderingDomainEvaluations, accounting.domainWordEvaluations);
      }
    );
    if (!choices.length) throw new Error(`${label}のcollapse候補がありません`);
    const frame = { trailStart: trailLength, cell: selected, choices, nextChoice: 0 };
    decisionStack.push(frame);
    maxDecisionDepth = Math.max(maxDecisionDepth, decisionStack.length);
    budget.consume("nodes");
    setSingleton(selected, frame.choices[frame.nextChoice++]);
    if (propagate([selected])) continue;
    let recovered = false;
    while (decisionStack.length && !recovered) {
      const current = decisionStack[decisionStack.length - 1];
      while (current.nextChoice < current.choices.length && !recovered) {
        // Every alternative starts from the same frame baseline.  A failed
        // propagation may have changed many words, so rollback once per retry
        // is required; rolling back only when the frame is first entered lets
        // failed choice B contaminate choice C.
        rollback(current.trailStart);
        budget.consume("backtracks");
        budget.consume("nodes");
        setSingleton(current.cell, current.choices[current.nextChoice++]);
        recovered = propagate([current.cell]);
      }
      if (!recovered) {
        rollback(current.trailStart);
        decisionStack.pop();
      }
    }
    if (!recovered) throw new Error(`${label}の有限backtrackingで解を発見できません`);
  }
  const assignments = new Uint32Array(cells);
  for (let cell = 0; cell < cells; cell++) {
    const assignment = firstBit(domains, cell * words, words, candidateCount);
    if (assignment < 0) throw new Error(`${label}の最終domainが空です`);
    assignments[cell] = assignment;
  }
  return Object.freeze({
    assignments,
    cells,
    candidateCount,
    memoryEstimateBytes: memoryPlan.estimatedMemoryBytes,
    memoryBreakdown: memoryPlan.memoryBreakdown,
    propagationSteps,
    entropyEvaluations,
    candidateOrderingEvaluations,
    compatibilityEvaluations,
    evaluationCount: safeAdd(
      `${label} evaluation count`,
      entropyEvaluations,
      candidateOrderingEvaluations,
      candidateOrderingDomainEvaluations,
      compatibilityEvaluations
    ),
    entropyWordEvaluations,
    entropyCandidateEvaluations,
    candidateOrderingWeightScans,
    candidateOrderingSelectionScans,
    candidateOrderingRemovalMoves,
    candidateOrderingDomainEvaluations,
    firstDecisionIndex,
    maxTrailLength,
    maxDecisionDepth,
    trailLimit: maxTrail,
    decisionLimit: maxDecisions
  });
}

function tileMap(source, data, metadata) {
  return createTypedValue("tile-map", {
    ...metadata,
    algorithm: metadata.algorithm,
    bounds: source.bounds,
    width: source.width,
    height: source.height,
    data
  });
}

function assertOverlappingAdjacency(source, data, tiles, masks, budget, phase) {
  for (let y = 0; y < source.height; y++) for (let x = 0; x < source.width; x++) {
    const index = y * source.width + x;
    const tile = tiles.indexOf(data[index]);
    for (const directionIndex of [1, 2]) {
      const direction = WFC_DIRECTIONS[directionIndex];
      const nx = x + direction.dx, ny = y + direction.dy;
      if (nx >= source.width || ny >= source.height) continue;
      budget.consume("evaluations");
      const neighbor = tiles.indexOf(data[ny * source.width + nx]);
      if (tile < 0 || neighbor < 0 || !(masks[tile * WFC_DIRECTIONS.length + directionIndex] & (1 << neighbor))) {
        throw new Error(`wfc-overlapping ${phase} adjacency contradiction at (${x},${y}) ${direction.name}`);
      }
    }
  }
}

function completeSample(source, tiles, masks, weights, random, budget, metrics, strict = false) {
  const sample = new Uint8Array(source.cells);
  for (let index = 0; index < source.cells; index++) {
    const raw = source.data === undefined ? -1 : Number(source.data[index]);
    const indexValue = tileIndex(raw, tiles, `wfc-overlapping.domain.data[${index}]`, { allowUnknown: true });
    sample[index] = indexValue < 0 ? 255 : tiles[indexValue];
  }
  const all = (1 << tiles.length) - 1;
  for (let y = 0; y < source.height; y++) for (let x = 0; x < source.width; x++) {
    const index = y * source.width + x;
    if (source.data !== undefined && Number(source.data[index]) !== -1) continue;
    let allowed = all;
    if (x > 0) {
      const left = tiles.indexOf(sample[index - 1]);
      if (left >= 0) allowed &= masks[left * WFC_DIRECTIONS.length + 1];
    }
    if (y > 0) {
      const above = tiles.indexOf(sample[index - source.width]);
      if (above >= 0) allowed &= masks[above * WFC_DIRECTIONS.length + 2];
    }
    if (!allowed) {
      if (strict) throw new Error(`wfc-overlapping completion empty allowed set at (${x},${y})`);
      allowed = all;
    }
    const candidateMask = new Uint16Array(1);
    candidateMask[0] = allowed;
    const choice = weightedCandidateOrder(
      candidateMask,
      0,
      1,
      tiles.length,
      weights,
      random,
      budget,
      accounting => {
        metrics.weightScans = safeAdd("wfc-overlapping completion weight scans", metrics.weightScans, accounting.weightScans);
        metrics.selectionScans = safeAdd("wfc-overlapping completion selection scans", metrics.selectionScans, accounting.selectionScans);
        metrics.removalMoves = safeAdd("wfc-overlapping completion removal moves", metrics.removalMoves, accounting.removalMoves);
        metrics.domainWordEvaluations = safeAdd("wfc-overlapping completion domain evaluations", metrics.domainWordEvaluations, accounting.domainWordEvaluations);
        metrics.weightedEvaluations = safeAdd("wfc-overlapping completion candidate ordering evaluations", metrics.weightedEvaluations, accounting.weightedEvaluations);
        metrics.evaluations = safeAdd("wfc-overlapping completion evaluations", metrics.evaluations, accounting.evaluations);
      }
    )[0];
    sample[index] = tiles[choice];
  }
  if (strict) assertOverlappingAdjacency(source, sample, tiles, masks, budget, "training sample");
  return sample;
}

function transformPattern(pattern, patternSize, transform) {
  const result = new Uint8Array(pattern.length);
  const reflect = transform >= 4;
  const rotation = transform % 4;
  for (let y = 0; y < patternSize; y++) for (let x = 0; x < patternSize; x++) {
    let sx = reflect ? patternSize - 1 - x : x;
    let sy = y;
    for (let turn = 0; turn < rotation; turn++) {
      const nextX = patternSize - 1 - sy;
      sy = sx;
      sx = nextX;
    }
    result[y * patternSize + x] = pattern[sy * patternSize + sx];
  }
  return result;
}

function patternAt(sample, width, height, x, y, patternSize, periodic) {
  const pattern = new Uint8Array(patternSize * patternSize);
  for (let py = 0; py < patternSize; py++) for (let px = 0; px < patternSize; px++) {
    let sx = x + px;
    let sy = y + py;
    if (periodic) {
      sx = ((sx % width) + width) % width;
      sy = ((sy % height) + height) % height;
    }
    pattern[py * patternSize + px] = sample[sy * width + sx];
  }
  return pattern;
}

function overlappingMemoryPreflight(source, tiles, params, maxMemoryBytes) {
  const patternSize = integerParam(params, "patternSize", 2, 1, MAX_PATTERN_SIZE, "wfc-overlapping");
  const symmetry = integerParam(params, "symmetry", 8, 1, 8, "wfc-overlapping");
  if (![1, 2, 4, 8].includes(symmetry)) throw new Error("wfc-overlapping.symmetryは1、2、4、8のいずれかが必要です");
  const periodicInput = booleanParam(params, "periodicInput", false, "wfc-overlapping");
  const maxPatterns = integerParam(params, "maxPatterns", 256, 1, MAX_PATTERNS, "wfc-overlapping");
  if (!periodicInput && (source.width < patternSize || source.height < patternSize)) {
    throw new Error("wfc-overlapping.patternSizeがtraining sampleのboundsを超えています");
  }
  const scanWidth = periodicInput ? source.width : source.width - patternSize + 1;
  const scanHeight = periodicInput ? source.height : source.height - patternSize + 1;
  const scanPositions = safeMultiply("wfc-overlapping pattern scan positions", scanWidth, scanHeight);
  const patternArea = safeMultiply("wfc-overlapping pattern area", patternSize, patternSize);
  const effectivePatternCap = Math.min(maxPatterns, safeMultiply(
    "wfc-overlapping theoretical pattern extraction maximum",
    scanPositions,
    symmetry
  ));
  const patternWords = bitWords(effectivePatternCap);
  const maximumModelBreakdown = {
    sampleBytes: source.cells,
    patternStorageBytes: safeMultiply("wfc-overlapping maximum pattern storage bytes", effectivePatternCap, patternArea),
    tileWeightsBytes: safeMultiply("wfc-overlapping tile weight bytes", tiles.length, Float64Array.BYTES_PER_ELEMENT),
    patternWeightsBytes: safeMultiply("wfc-overlapping maximum pattern weight bytes", effectivePatternCap, Float64Array.BYTES_PER_ELEMENT),
    patternKeyEstimateBytes: safeMultiply("wfc-overlapping maximum pattern key estimate bytes", effectivePatternCap, 32 + patternArea * 4),
    patternMapEntryEstimateBytes: safeMultiply("wfc-overlapping maximum pattern map bytes", effectivePatternCap, 32)
  };
  const maximumModelBytes = Object.values(maximumModelBreakdown).reduce(
    (sum, value) => safeAdd("wfc-overlapping maximum model memory", sum, value),
    0
  );
  const maximumSolverPlan = waveMemoryPlan({
    cells: source.cells,
    candidateCount: effectivePatternCap,
    compatibility: { byteLength: compatibilityByteLength(effectivePatternCap, "wfc-overlapping maximum compatibility") },
    initialDomainBytes: safeMultiply("wfc-overlapping maximum initial wave bytes", source.cells, patternWords, Uint32Array.BYTES_PER_ELEMENT),
    weightBytes: safeMultiply("wfc-overlapping maximum solver weight bytes", effectivePatternCap, Float64Array.BYTES_PER_ELEMENT),
    label: "wfc-overlapping preflight"
  });
  const finalExtraBytes = safeAdd(
    "wfc-overlapping final extra bytes",
    safeMultiply("wfc-overlapping final output bytes", source.cells, Uint8Array.BYTES_PER_ELEMENT),
    SOLVER_METADATA_BYTES
  );
  const plannedMemoryBytes = safeAdd("wfc-overlapping preflight memory", maximumModelBytes, maximumSolverPlan.estimatedMemoryBytes, finalExtraBytes);
  if (plannedMemoryBytes > maxMemoryBytes) {
    throw new Error(`wfc-overlapping memory preflightを満たせません: ${plannedMemoryBytes} > ${maxMemoryBytes}`);
  }
  return Object.freeze({
    patternSize,
    symmetry,
    periodicInput,
    maxPatterns,
    scanWidth,
    scanHeight,
    scanPositions,
    patternArea,
    patternCap: effectivePatternCap,
    maximumModelBreakdown: Object.freeze(maximumModelBreakdown),
    maximumSolverPlan,
    finalExtraBytes,
    plannedMemoryBytes,
    beforeAllocation: true
  });
}

function extractPatterns(source, tiles, masks, params, random, path, budget) {
  const strict = strictOverlappingCompletion(params);
  const patternSize = integerParam(params, "patternSize", 2, 1, MAX_PATTERN_SIZE, path);
  const symmetry = integerParam(params, "symmetry", 8, 1, 8, path);
  if (![1, 2, 4, 8].includes(symmetry)) throw new Error(`${path}.symmetryは1、2、4、8のいずれかが必要です`);
  const periodicInput = booleanParam(params, "periodicInput", false, path);
  const maxPatterns = integerParam(params, "maxPatterns", 256, 1, MAX_PATTERNS, path);
  if (!periodicInput && (source.width < patternSize || source.height < patternSize)) {
    throw new Error(`${path}.patternSizeがtraining sampleのboundsを超えています`);
  }
  const tileWeights = normalizeWeights(params.weights ?? source.payload.weights, tiles.length, `${path}.weights`);
  const unknownCellCount = source.data === undefined
    ? source.cells
    : Array.from(source.data).filter(value => Number(value) === -1).length;
  const completionUpperBound = weightedCandidateOrderingUpperBound(tiles.length, 1);
  const completionEvaluationUpperBound = safeMultiply(
    `${path} completion evaluation upper bound`,
    unknownCellCount,
    completionUpperBound.evaluations
  );
  const scanWidth = periodicInput ? source.width : source.width - patternSize + 1;
  const scanHeight = periodicInput ? source.height : source.height - patternSize + 1;
  const patternArea = safeMultiply(`${path} pattern area`, patternSize, patternSize);
  const strictAdjacencyEvaluations = strict ? 2 * (source.height * (source.width - 1) + source.width * (source.height - 1)) : 0;
  const patternExtractionEvaluationUpperBound = safeMultiply(
    `${path} pattern extraction evaluation upper bound`,
    scanWidth,
    scanHeight,
    symmetry,
    patternArea,
    4
  );
  budget.assertWithin(
    "evaluations",
    safeAdd(`${path} extraction preflight evaluations`, completionEvaluationUpperBound, patternExtractionEvaluationUpperBound, strictAdjacencyEvaluations)
  );
  // completeSample uses the same weighted-without-replacement implementation
  // as collapse ordering, but its bounded upper cost is accounted for before
  // the sample is allocated.
  const completionMetrics = {
    weightScans: 0,
    selectionScans: 0,
    removalMoves: 0,
    domainWordEvaluations: 0,
    weightedEvaluations: 0,
    evaluations: 0
  };
  const sample = completeSample(source, tiles, masks, tileWeights, random, budget, completionMetrics, strict);
  const patterns = [];
  const patternWeights = [];
  const patternMap = new Map();
  const patternExtractionEvaluations = safeMultiply(
    `${path} pattern extraction evaluations`,
    scanWidth,
    scanHeight,
    symmetry,
    patternArea,
    4
  );
  // patternAt, transformPattern, and key materialization each visit the
  // pattern bytes; the factor four covers source reads, transform reads and
  // writes, and key reads without undercounting the declared dominant work.
  budget.consume("evaluations", patternExtractionEvaluations);
  for (let y = 0; y < scanHeight; y++) for (let x = 0; x < scanWidth; x++) {
    const base = patternAt(sample, source.width, source.height, x, y, patternSize, periodicInput);
    for (let transform = 0; transform < symmetry; transform++) {
      const pattern = transformPattern(base, patternSize, transform);
      const key = Array.from(pattern).join(",");
      const existing = patternMap.get(key);
      if (existing === undefined) {
        if (patterns.length >= maxPatterns) throw new Error(`${path}.maxPatternsを超えました: ${patterns.length + 1} > ${maxPatterns}`);
        patternMap.set(key, patterns.length);
        patterns.push(pattern);
        patternWeights.push(1);
      } else {
        patternWeights[existing] += 1;
      }
    }
  }
  if (!patterns.length) throw new Error(`${path}からoverlapping patternを抽出できません`);
  const candidateCount = patterns.length;
  const words = bitWords(candidateCount);
  const compatibilityEvaluations = safeMultiply(
    `${path} pattern compatibility evaluations`,
    candidateCount,
    candidateCount,
    WFC_DIRECTIONS.length,
    patternArea
  );
  budget.assertWithin("evaluations", compatibilityEvaluations);
  const compatibility = new Uint32Array(compatibilityByteLength(candidateCount, `${path} compatibility`) / Uint32Array.BYTES_PER_ELEMENT);
  budget.consume("evaluations", compatibilityEvaluations);
  for (let first = 0; first < candidateCount; first++) for (let second = 0; second < candidateCount; second++) {
    let compatible;
    for (let direction = 0; direction < WFC_DIRECTIONS.length; direction++) {
      const dx = WFC_DIRECTIONS[direction].dx;
      const dy = WFC_DIRECTIONS[direction].dy;
      compatible = true;
      for (let y = 0; y < patternSize && compatible; y++) for (let x = 0; x < patternSize; x++) {
        const px = x + Math.max(dx, 0);
        const py = y + Math.max(dy, 0);
        const qx = x + Math.max(-dx, 0);
        const qy = y + Math.max(-dy, 0);
        if (px >= patternSize || py >= patternSize || qx >= patternSize || qy >= patternSize) continue;
        if (patterns[first][py * patternSize + px] !== patterns[second][qy * patternSize + qx]) {
          compatible = false;
          break;
        }
      }
      if (compatible) setBit(compatibility, (direction * candidateCount + first) * words, second);
    }
  }
  return Object.freeze({
    patternSize,
    symmetry,
    periodicInput,
    sample,
    patterns: Object.freeze(patterns),
    patternWeights: Float64Array.from(patternWeights),
    compatibility,
    words,
    tileWeights,
    completionEvaluations: completionMetrics.evaluations,
    completionEvaluationUpperBound,
    completionWeightScans: completionMetrics.weightScans,
    completionSelectionScans: completionMetrics.selectionScans,
    completionRemovalMoves: completionMetrics.removalMoves,
    completionDomainWordEvaluations: completionMetrics.domainWordEvaluations,
    completionCandidateOrderingEvaluations: completionMetrics.weightedEvaluations,
    patternExtractionEvaluations,
    patternExtractionEvaluationUpperBound,
    compatibilityEvaluations
  });
}

function runWfcOverlapping({ inputs, params, random, budget, maxMemoryBytes, maxOutputCells }) {
  assertAllowedParams(params, OVERLAPPING_PARAM_NAMES, "wfc-overlapping.params");
  const strict = strictOverlappingCompletion(params);
  const source = normalizeGridDomain(inputs.domain, "wfc-overlapping.domain", maxOutputCells);
  const tiles = normalizeTiles(source.payload, params, "wfc-overlapping");
  validateDomainData(source, tiles, "wfc-overlapping.domain");
  const masks = normalizeAdjacency(source.payload, params, tiles, "wfc-overlapping.adjacency");
  const memoryPreflight = overlappingMemoryPreflight(source, tiles, params, maxMemoryBytes);
  const model = extractPatterns(source, tiles, masks, params, random, "wfc-overlapping", budget);
  const conditionOutput = booleanParam(params, "conditionOutput", false, "wfc-overlapping");
  let conditionEvaluations = 0;
  if (conditionOutput && source.data !== undefined) {
    const constrainedCells = Array.from(source.data).filter(value => Number(value) !== -1).length;
    conditionEvaluations = safeMultiply("wfc-overlapping condition evaluations", constrainedCells, model.patterns.length);
    budget.assertWithin("evaluations", conditionEvaluations);
    budget.consume("evaluations", conditionEvaluations);
  }
  const modelMemoryBreakdown = {
    sampleBytes: model.sample.byteLength,
    patternStorageBytes: model.patterns.reduce((sum, pattern) => sum + pattern.byteLength, 0),
    tileWeightsBytes: model.tileWeights.byteLength,
    patternWeightsBytes: model.patternWeights.byteLength,
    patternKeyEstimateBytes: safeMultiply(
      "wfc-overlapping pattern key estimate bytes",
      model.patterns.length,
      32 + safeMultiply("wfc-overlapping pattern area", model.patternSize, model.patternSize) * 4
    ),
    patternMapEntryEstimateBytes: safeMultiply("wfc-overlapping pattern map bytes", model.patterns.length, 32)
  };
  const modelMemoryBytes = Object.values(modelMemoryBreakdown).reduce(
    (sum, value) => safeAdd("wfc-overlapping model memory", sum, value),
    0
  );
  const finalExtraBytes = safeAdd(
    "wfc-overlapping final extra bytes",
    safeMultiply("wfc-overlapping final output bytes", source.cells, Uint8Array.BYTES_PER_ELEMENT),
    SOLVER_METADATA_BYTES
  );
  const initialDomainBytes = safeMultiply("wfc-overlapping initial domain bytes", source.cells, model.words, Uint32Array.BYTES_PER_ELEMENT);
  const solvePlan = waveMemoryPlan({
    cells: source.cells,
    candidateCount: model.patterns.length,
    compatibility: model.compatibility,
    initialDomainBytes,
    weightBytes: model.patternWeights.byteLength,
    label: "wfc-overlapping"
  });
  const plannedMemoryBytes = safeAdd("wfc-overlapping phase memory", modelMemoryBytes, solvePlan.estimatedMemoryBytes, finalExtraBytes);
  if (plannedMemoryBytes > maxMemoryBytes) {
    throw new Error(`wfc-overlappingのphase live memory予算を満たせません: ${plannedMemoryBytes} > ${maxMemoryBytes}`);
  }
  const initial = initialWaveDomains(source.cells, model.patterns.length).domains;
  if (conditionOutput && source.data !== undefined) {
    for (let index = 0; index < source.cells; index++) {
      const value = tileIndex(Number(source.data[index]), tiles, `wfc-overlapping.domain.data[${index}]`, { allowUnknown: true });
      if (value >= 0) {
        const candidates = [];
        for (let pattern = 0; pattern < model.patterns.length; pattern++) if (model.patterns[pattern][0] === tiles[value]) candidates.push(pattern);
        restrictWaveDomain(initial, model.words, model.patterns.length, index, candidates, `wfc-overlapping.conditionOutput[${index}]`);
      }
    }
  }
  const solved = solveWave({
    width: source.width,
    height: source.height,
    candidateCount: model.patterns.length,
    compatibility: model.compatibility,
    compatibilityWords: model.words,
    weights: model.patternWeights,
    initialDomains: initial,
    random,
    budget,
    maxMemoryBytes: maxMemoryBytes - modelMemoryBytes - finalExtraBytes,
    maxOutputCells,
    label: "wfc-overlapping"
  });
  const data = Uint8Array.from(solved.assignments, assignment => model.patterns[assignment][0]);
  if (strict) assertOverlappingAdjacency(source, data, tiles, masks, budget, "output");
  const memoryBreakdown = Object.freeze({
    ...modelMemoryBreakdown,
    ...solved.memoryBreakdown,
    finalOutputBytes: data.byteLength,
    resultMetadataBytes: SOLVER_METADATA_BYTES
  });
  const memoryEstimateBytes = Object.values(memoryBreakdown).reduce(
    (sum, value) => safeAdd("wfc-overlapping memory estimate", sum, value),
    0
  );
  const candidateOrderingWeightScans = safeAdd(
    "wfc-overlapping candidate ordering weight scans",
    model.completionWeightScans,
    solved.candidateOrderingWeightScans
  );
  const candidateOrderingSelectionScans = safeAdd(
    "wfc-overlapping candidate ordering selection scans",
    model.completionSelectionScans,
    solved.candidateOrderingSelectionScans
  );
  const candidateOrderingRemovalMoves = safeAdd(
    "wfc-overlapping candidate ordering removal moves",
    model.completionRemovalMoves,
    solved.candidateOrderingRemovalMoves
  );
  const candidateOrderingEvaluations = safeAdd(
    "wfc-overlapping candidate ordering evaluations",
    model.completionCandidateOrderingEvaluations,
    solved.candidateOrderingEvaluations
  );
  const candidateOrderingDomainEvaluations = safeAdd(
    "wfc-overlapping candidate ordering domain evaluations",
    model.completionDomainWordEvaluations,
    solved.candidateOrderingDomainEvaluations
  );
  const evaluationCount = safeAdd(
    "wfc-overlapping evaluation count",
    model.completionEvaluations,
    solved.entropyEvaluations,
    candidateOrderingEvaluations,
    candidateOrderingDomainEvaluations,
    solved.compatibilityEvaluations,
    model.patternExtractionEvaluations,
    model.compatibilityEvaluations,
    conditionEvaluations,
    strict ? 2 * (source.height * (source.width - 1) + source.width * (source.height - 1)) : 0
  );
  return {
    map: tileMap(source, data, {
      algorithm: "wfc-overlapping",
      ...(strict ? { completionABI: WFC_OVERLAPPING_STRICT_ABI } : {}),
      canonicalStrategy: "finite-single-window",
      requiredHalo: 0,
      tiles,
      adjacency: adjacencyMetadata(tiles, masks),
      patternSize: model.patternSize,
      symmetry: model.symmetry,
      periodicInput: model.periodicInput,
      patternCount: model.patterns.length,
      patterns: model.patterns.map(pattern => Array.from(pattern)),
      patternWeights: Array.from(model.patternWeights),
      ...compactPatternCompatibility(model),
      conditionOutput,
      memoryPolicy: "change-trail",
      memoryAggregation: "additive-live-set",
      memoryEstimateBytes,
      memoryBreakdown,
      memoryPreflight: {
        family: "overlapping",
        patternCap: memoryPreflight.patternCap,
        patternSize: memoryPreflight.patternSize,
        symmetry: memoryPreflight.symmetry,
        plannedMemoryBytes: memoryPreflight.plannedMemoryBytes,
        beforeAllocation: memoryPreflight.beforeAllocation
      },
      wfcMemory: {
        domainCount: solved.cells,
        candidateCount: solved.candidateCount,
        propagationSteps: solved.propagationSteps,
        entropyEvaluations: solved.entropyEvaluations,
        entropyWordEvaluations: solved.entropyWordEvaluations,
        entropyCandidateEvaluations: solved.entropyCandidateEvaluations,
        candidateOrderingEvaluations,
        candidateOrderingWeightScans,
        candidateOrderingSelectionScans,
        candidateOrderingRemovalMoves,
        candidateOrderingDomainEvaluations,
        compatibilityEvaluations: solved.compatibilityEvaluations,
        firstDecisionIndex: solved.firstDecisionIndex,
        completionEvaluations: model.completionEvaluations,
        completionEvaluationUpperBound: model.completionEvaluationUpperBound,
        completionWeightScans: model.completionWeightScans,
        completionSelectionScans: model.completionSelectionScans,
        completionRemovalMoves: model.completionRemovalMoves,
        completionDomainWordEvaluations: model.completionDomainWordEvaluations,
        patternExtractionEvaluations: model.patternExtractionEvaluations,
        patternExtractionEvaluationUpperBound: model.patternExtractionEvaluationUpperBound,
        patternCompatibilityEvaluations: model.compatibilityEvaluations,
        conditionEvaluations,
        ...(strict ? { strictAdjacencyEvaluations: 2 * (source.height * (source.width - 1) + source.width * (source.height - 1)) } : {}),
        evaluationCount,
        evaluationCategorySum: evaluationCount,
        trailCount: solved.maxTrailLength,
        decisionCount: solved.maxDecisionDepth,
        trailLimit: solved.trailLimit,
        decisionLimit: solved.decisionLimit
      }
    })
  };
}

function childTableFor(params, payload, level) {
  const byLevel = params?.childrenByLevel ?? payload?.childrenByLevel;
  if (Array.isArray(byLevel)) {
    if (level >= byLevel.length) return undefined;
    return byLevel[level];
  }
  return params?.children ?? params?.nestedChildren ?? payload?.children ?? payload?.nestedChildren;
}

function nestedChildren(parentValue, parentIndex, innerTiles, params, payload, depth, path) {
  const hasLevelTables = Array.isArray(params?.childrenByLevel ?? payload?.childrenByLevel);
  const hasSharedTable = params?.children !== undefined
    || params?.nestedChildren !== undefined
    || payload?.children !== undefined
    || payload?.nestedChildren !== undefined;
  let currentValues = [parentValue];
  let resolvedHierarchyDepth = 0;
  for (let level = 0; level < depth; level++) {
    const table = childTableFor(params, payload, level);
    if (table === undefined) {
      // No hierarchy table means identity expansion.  A shared children
      // table is intentionally reusable at every level; childrenByLevel is
      // not, and a missing level is an invalid chain.
      if (hasLevelTables) throw new Error(`${path}.childrenByLevel level ${level}が未定義です`);
      continue;
    }
    if (!isPlainObject(table)) throw new Error(`${path}.childrenByLevel level ${level}はparent tileごとのobjectが必要です`);
    const nextValues = [];
    for (const value of currentValues) {
      let childValues = table[String(value)];
      // Only the outer parent may use the legacy index-key form.  An inner
      // value is always looked up by its tile value, never by its array index.
      if (childValues === undefined && level === 0 && value === parentValue) childValues = table[String(parentIndex)];
      if (childValues === undefined) {
        throw new Error(`${path}.childrenByLevel level ${level} tile value ${String(value)}が未定義です`);
      }
      if (!Array.isArray(childValues) && !ArrayBuffer.isView(childValues)) {
        throw new Error(`${path}.childrenByLevel level ${level} tile value ${String(value)}はtile配列が必要です`);
      }
      for (let index = 0; index < childValues.length; index++) {
        const child = Number(childValues[index]);
        const childIndex = tileIndex(child, innerTiles,
          `${path}.childrenByLevel level ${level} tile value ${String(value)}[${index}]`);
        const childValue = innerTiles[childIndex];
        if (!nextValues.includes(childValue)) nextValues.push(childValue);
      }
    }
    if (!nextValues.length) {
      throw new Error(`${path}.childrenByLevel level ${level} tile value ${String(parentValue)}が空のnested domainになります`);
    }
    currentValues = nextValues;
    resolvedHierarchyDepth = level + 1;
  }
  if (!hasLevelTables && !hasSharedTable) {
    const same = innerTiles.indexOf(parentValue);
    if (same >= 0) currentValues = [parentValue];
    else if (parentIndex < innerTiles.length) currentValues = [innerTiles[parentIndex]];
    else throw new Error(`${path}.childrenByLevel level 0 tile value ${String(parentValue)}がinnerTilesにありません`);
  }
  const indices = currentValues.map((value, index) => tileIndex(
    value,
    innerTiles,
    `${path}.childrenByLevel final tile value ${String(value)}[${index}]`
  ));
  return Object.freeze({ indices: Object.freeze(indices), resolvedHierarchyDepth });
}

function outerDataDomains(source, tiles, outerWidth, outerHeight, params) {
  const initial = initialWaveDomains(outerWidth * outerHeight, tiles.length).domains;
  const outerData = params?.outerData ?? source.payload.outerData;
  if (outerData !== undefined) {
    if ((!Array.isArray(outerData) && !ArrayBuffer.isView(outerData)) || outerData.length !== outerWidth * outerHeight) {
      throw new Error("wfc-nested.outerDataの要素数がouter boundsと一致しません");
    }
    for (let index = 0; index < outerData.length; index++) {
      const candidate = tileIndex(Number(outerData[index]), tiles, `wfc-nested.outerData[${index}]`, { allowUnknown: true });
      if (candidate >= 0) restrictWaveDomain(initial, 1, tiles.length, index, [candidate], `wfc-nested.outerData[${index}]`);
    }
    return initial;
  }
  if (source.data === undefined) return initial;
  for (let y = 0; y < outerHeight; y++) for (let x = 0; x < outerWidth; x++) {
    const sx = Math.min(source.width - 1, x * integerParam(params, "nestSize", 2, 1, 4, "wfc-nested"));
    const sy = Math.min(source.height - 1, y * integerParam(params, "nestSize", 2, 1, 4, "wfc-nested"));
    const candidate = tileIndex(Number(source.data[sy * source.width + sx]), tiles, `wfc-nested.domain.data[${sy * source.width + sx}]`, { allowUnknown: true });
    if (candidate >= 0) restrictWaveDomain(initial, 1, tiles.length, y * outerWidth + x, [candidate], `wfc-nested.outerData[${y * outerWidth + x}]`);
  }
  return initial;
}

function runWfcNested({ inputs, params, random, budget, maxMemoryBytes, maxOutputCells }) {
  assertAllowedParams(params, NESTED_PARAM_NAMES, "wfc-nested.params");
  const source = normalizeGridDomain(inputs.domain, "wfc-nested.domain", maxOutputCells);
  const tiles = normalizeTiles(source.payload, params, "wfc-nested");
  validateDomainData(source, tiles, "wfc-nested.domain");
  const masks = normalizeAdjacency(source.payload, params, tiles, "wfc-nested.adjacency");
  const nestSize = integerParam(params, "nestSize", 2, 1, 4, "wfc-nested");
  const nestingDepth = integerParam(params, "nestingDepth", 2, 1, 4, "wfc-nested");
  const outerWidth = Math.ceil(source.width / nestSize);
  const outerHeight = Math.ceil(source.height / nestSize);
  const outerCells = safeMultiply("wfc-nested outer cells", outerWidth, outerHeight);
  let outerWeights = normalizeWeights(params.weights ?? source.payload.weights, tiles.length, "wfc-nested.weights");
  const outerPlan = waveMemoryPlan({
    cells: outerCells,
    candidateCount: tiles.length,
    compatibility: { byteLength: compatibilityByteLength(tiles.length, "wfc-nested outer compatibility") },
    initialDomainBytes: safeMultiply("wfc-nested outer initial wave bytes", outerCells, bitWords(tiles.length), Uint32Array.BYTES_PER_ELEMENT),
    weightBytes: outerWeights.byteLength,
    label: "wfc-nested.outer preflight"
  });
  const innerTiles = normalizeTiles(
    { ...source.payload, tiles: params?.innerTiles ?? source.payload.innerTiles ?? tiles },
    params?.innerTiles === undefined ? {} : { tiles: params.innerTiles },
    "wfc-nested.inner"
  );
  const innerAdjacencySource = params?.innerAdjacency ?? source.payload.innerAdjacency ?? params?.adjacency ?? source.payload.adjacency;
  const innerPayload = { ...source.payload, tiles: innerTiles, adjacency: innerAdjacencySource };
  const innerMasks = normalizeAdjacency(innerPayload, { adjacency: innerAdjacencySource }, innerTiles, "wfc-nested.innerAdjacency");
  const innerCells = source.cells;
  const innerWords = bitWords(innerTiles.length);
  let innerWeights = normalizeWeights(
    params.innerWeights ?? source.payload.innerWeights ?? source.payload.weights,
    innerTiles.length,
    "wfc-nested.innerWeights"
  );
  const innerPlan = waveMemoryPlan({
    cells: innerCells,
    candidateCount: innerTiles.length,
    compatibility: { byteLength: compatibilityByteLength(innerTiles.length, "wfc-nested inner compatibility") },
    initialDomainBytes: safeMultiply("wfc-nested inner initial wave bytes", innerCells, innerWords, Uint32Array.BYTES_PER_ELEMENT),
    weightBytes: innerWeights.byteLength,
    label: "wfc-nested.inner preflight"
  });
  const persistentBytes = safeMultiply("wfc-nested outer persistent bytes", outerCells, Uint32Array.BYTES_PER_ELEMENT);
  const childDomainBytes = safeMultiply(
    "wfc-nested child cache bytes",
    tiles.length,
    Uint16Array.BYTES_PER_ELEMENT + Uint8Array.BYTES_PER_ELEMENT
  );
  const finalOutputBytes = safeMultiply("wfc-nested final output bytes", source.cells, Uint8Array.BYTES_PER_ELEMENT);
  const finalMetadataBytes = SOLVER_METADATA_BYTES;
  const phaseABytes = outerPlan.estimatedMemoryBytes;
  const phaseBBytes = safeAdd("wfc-nested inner phase memory", persistentBytes, childDomainBytes, innerPlan.estimatedMemoryBytes);
  const phaseCBytes = safeAdd(
    "wfc-nested final phase memory",
    persistentBytes,
    childDomainBytes,
    innerPlan.memoryBreakdown.outputBytes,
    innerPlan.memoryBreakdown.metadataBytes,
    finalOutputBytes,
    finalMetadataBytes
  );
  const memoryEstimateBytes = Math.max(phaseABytes, phaseBBytes, phaseCBytes);
  const memoryPreflight = Object.freeze({
    family: "nested",
    phase: "combined",
    persistentBytes,
    childDomainBytes,
    outerSolverBytes: phaseABytes,
    innerSolverBytes: innerPlan.estimatedMemoryBytes,
    finalOutputBytes,
    plannedMemoryBytes: memoryEstimateBytes,
    aggregation: "peak-live-set",
    beforeAllocation: true
  });
  if (memoryEstimateBytes > maxMemoryBytes) {
    throw new Error(`wfc-nested combined memory preflightを満たせません: ${memoryEstimateBytes} > ${maxMemoryBytes}`);
  }

  // The complete phase-A/phase-B/phase-C plan is checked before allocating
  // either solver's large wave state or the child cache.
  let outerCompatibility = tileCompatibility(tiles.length, masks);
  let outerInitial = outerDataDomains(source, tiles, outerWidth, outerHeight, params);
  const outerSolved = solveWave({
    width: outerWidth,
    height: outerHeight,
    candidateCount: tiles.length,
    compatibility: outerCompatibility.compatibility,
    compatibilityWords: outerCompatibility.words,
    weights: outerWeights,
    initialDomains: outerInitial,
    random,
    budget,
    maxMemoryBytes,
    maxOutputCells,
    label: "wfc-nested.outer"
  });
  // The outer solver has returned its persistent assignments.  Its copied
  // initial domains, compatibility table, and weights are no longer live
  // during inner setup; the phase-A estimate already covered them.
  outerInitial = null;
  outerCompatibility = null;
  outerWeights = null;
  let innerInitial = initialWaveDomains(source.cells, innerTiles.length).domains;
  // Child domains depend only on the parent tile value, not on the outer
  // cell.  Keep one typed mask/cache entry per parent kind instead of an
  // outer-cell Array<Array<number>> allocation.
  const resolvedChildMaskByParent = new Uint16Array(tiles.length);
  const resolvedChildMaskReady = new Uint8Array(tiles.length);
  let resolvedHierarchyDepth = 0;
  const resolveChildMask = parentIndex => {
    if (resolvedChildMaskReady[parentIndex]) return resolvedChildMaskByParent[parentIndex];
    const resolution = nestedChildren(
      tiles[parentIndex],
      parentIndex,
      innerTiles,
      params,
      source.payload,
      nestingDepth,
      "wfc-nested.children"
    );
    let mask = 0;
    for (const childIndex of resolution.indices) mask |= 1 << childIndex;
    if (!mask) throw new Error(`wfc-nested.childrenByLevel tile value ${String(tiles[parentIndex])}が空のnested domainになります`);
    resolvedChildMaskByParent[parentIndex] = mask;
    resolvedChildMaskReady[parentIndex] = 1;
    resolvedHierarchyDepth = Math.max(resolvedHierarchyDepth, resolution.resolvedHierarchyDepth);
    return mask;
  };
  for (let outerIndex = 0; outerIndex < outerSolved.assignments.length; outerIndex++) {
    resolveChildMask(outerSolved.assignments[outerIndex]);
  }
  for (let y = 0; y < source.height; y++) for (let x = 0; x < source.width; x++) {
    const outerIndex = Math.floor(y / nestSize) * outerWidth + Math.floor(x / nestSize);
    const parentIndex = outerSolved.assignments[outerIndex];
    restrictWaveMask(
      innerInitial,
      bitWords(innerTiles.length),
      innerTiles.length,
      y * source.width + x,
      resolveChildMask(parentIndex),
      `wfc-nested.innerDomain[${x},${y}]`
    );
  }
  if (booleanParam(params, "preserveInput", false, "wfc-nested") && source.data !== undefined) {
    for (let index = 0; index < source.cells; index++) {
      const candidate = tileIndex(Number(source.data[index]), innerTiles, `wfc-nested.domain.data[${index}]`, { allowUnknown: true });
      if (candidate >= 0) restrictWaveDomain(innerInitial, bitWords(innerTiles.length), innerTiles.length, index, [candidate], `wfc-nested.preserveInput[${index}]`);
    }
  }
  let innerCompatibility = tileCompatibility(innerTiles.length, innerMasks);
  let innerSolved = solveWave({
    width: source.width,
    height: source.height,
    candidateCount: innerTiles.length,
    compatibility: innerCompatibility.compatibility,
    compatibilityWords: innerCompatibility.words,
    weights: innerWeights,
    initialDomains: innerInitial,
    random,
    budget,
    maxMemoryBytes: maxMemoryBytes - persistentBytes - childDomainBytes,
    maxOutputCells,
    label: "wfc-nested.inner"
  });
  const data = Uint8Array.from(innerSolved.assignments, assignment => innerTiles[assignment]);
  const innerStats = {
    memoryEstimateBytes: innerSolved.memoryEstimateBytes,
    maxDecisionDepth: innerSolved.maxDecisionDepth,
    propagationSteps: innerSolved.propagationSteps,
    entropyEvaluations: innerSolved.entropyEvaluations,
    entropyWordEvaluations: innerSolved.entropyWordEvaluations,
    entropyCandidateEvaluations: innerSolved.entropyCandidateEvaluations,
    candidateOrderingEvaluations: innerSolved.candidateOrderingEvaluations,
    candidateOrderingWeightScans: innerSolved.candidateOrderingWeightScans,
    candidateOrderingSelectionScans: innerSolved.candidateOrderingSelectionScans,
    candidateOrderingRemovalMoves: innerSolved.candidateOrderingRemovalMoves,
    candidateOrderingDomainEvaluations: innerSolved.candidateOrderingDomainEvaluations,
    compatibilityEvaluations: innerSolved.compatibilityEvaluations,
    evaluationCount: innerSolved.evaluationCount,
    firstDecisionIndex: innerSolved.firstDecisionIndex,
    maxTrailLength: innerSolved.maxTrailLength,
    trailLimit: innerSolved.trailLimit,
    decisionLimit: innerSolved.decisionLimit
  };
  // Final output owns tile values, so release the solver-only typed state from
  // the logical live set before publishing the result metadata.
  innerInitial = null;
  innerCompatibility = null;
  innerSolved = null;
  const memoryBreakdown = Object.freeze({
    persistentBytes,
    outerSolverPeakBytes: outerSolved.memoryEstimateBytes,
    innerSolverPeakBytes: innerStats.memoryEstimateBytes,
    childDomainBytes,
    outputBytes: finalOutputBytes,
    metadataBytes: finalMetadataBytes
  });
  const nestedEvaluationCount = safeAdd("wfc-nested evaluation count", outerSolved.evaluationCount, innerStats.evaluationCount);
  const nestedEntropyEvaluations = safeAdd("wfc-nested entropy evaluations", outerSolved.entropyEvaluations, innerStats.entropyEvaluations);
  const nestedEntropyWordEvaluations = safeAdd("wfc-nested entropy word evaluations", outerSolved.entropyWordEvaluations, innerStats.entropyWordEvaluations);
  const nestedEntropyCandidateEvaluations = safeAdd("wfc-nested entropy candidate evaluations", outerSolved.entropyCandidateEvaluations, innerStats.entropyCandidateEvaluations);
  const nestedCandidateOrderingEvaluations = safeAdd("wfc-nested candidate ordering evaluations", outerSolved.candidateOrderingEvaluations, innerStats.candidateOrderingEvaluations);
  const nestedCandidateOrderingWeightScans = safeAdd("wfc-nested candidate ordering weight scans", outerSolved.candidateOrderingWeightScans, innerStats.candidateOrderingWeightScans);
  const nestedCandidateOrderingSelectionScans = safeAdd("wfc-nested candidate ordering selection scans", outerSolved.candidateOrderingSelectionScans, innerStats.candidateOrderingSelectionScans);
  const nestedCandidateOrderingRemovalMoves = safeAdd("wfc-nested candidate ordering removal moves", outerSolved.candidateOrderingRemovalMoves, innerStats.candidateOrderingRemovalMoves);
  const nestedCandidateOrderingDomainEvaluations = safeAdd("wfc-nested candidate ordering domain evaluations", outerSolved.candidateOrderingDomainEvaluations, innerStats.candidateOrderingDomainEvaluations);
  const nestedCompatibilityEvaluations = safeAdd("wfc-nested compatibility evaluations", outerSolved.compatibilityEvaluations, innerStats.compatibilityEvaluations);
  return {
    map: tileMap(source, data, {
      algorithm: "wfc-nested",
      canonicalStrategy: "finite-single-window",
      requiredHalo: 0,
      tiles: innerTiles,
      adjacency: adjacencyMetadata(innerTiles, innerMasks),
      parentTiles: tiles,
      nestSize,
      nestingDepth,
      outerBounds: { x: 0, y: 0, width: outerWidth, height: outerHeight },
      outerGridBounds: { x: 0, y: 0, width: outerWidth, height: outerHeight },
      nestOrigin: { x: source.bounds.x, y: source.bounds.y },
      resolvedHierarchyDepth,
      outerCandidateCount: tiles.length,
      innerCandidateCount: innerTiles.length,
      memoryPolicy: "change-trail",
      memoryAggregation: "peak-live-set",
      memoryEstimateBytes,
      memoryBreakdown,
      memoryPreflight,
      memoryPhases: {
        outerSolverBytes: phaseABytes,
        innerSetupAndSolverBytes: phaseBBytes,
        finalOutputBytes: phaseCBytes
      },
      wfcMemory: {
        domainCount: source.cells,
        outerDomainCount: outerSolved.cells,
        outerDecisionCount: outerSolved.maxDecisionDepth,
        innerDecisionCount: innerStats.maxDecisionDepth,
        propagationSteps: outerSolved.propagationSteps + innerStats.propagationSteps,
        entropyEvaluations: nestedEntropyEvaluations,
        entropyWordEvaluations: nestedEntropyWordEvaluations,
        entropyCandidateEvaluations: nestedEntropyCandidateEvaluations,
        candidateOrderingEvaluations: nestedCandidateOrderingEvaluations,
        candidateOrderingWeightScans: nestedCandidateOrderingWeightScans,
        candidateOrderingSelectionScans: nestedCandidateOrderingSelectionScans,
        candidateOrderingRemovalMoves: nestedCandidateOrderingRemovalMoves,
        candidateOrderingDomainEvaluations: nestedCandidateOrderingDomainEvaluations,
        compatibilityEvaluations: nestedCompatibilityEvaluations,
        evaluationCount: nestedEvaluationCount,
        evaluationCategorySum: nestedEvaluationCount,
        firstDecisionIndex: outerSolved.firstDecisionIndex ?? innerStats.firstDecisionIndex,
        resolvedChildMaskCount: resolvedChildMaskReady.reduce((sum, value) => sum + value, 0),
        trailCount: Math.max(outerSolved.maxTrailLength, innerStats.maxTrailLength),
        trailLimit: Math.max(outerSolved.trailLimit, innerStats.trailLimit),
        decisionLimit: Math.max(outerSolved.decisionLimit, innerStats.decisionLimit)
      }
    })
  };
}

function boundarySpecification(raw, edgeLength, tiles, params, path) {
  if (raw === undefined) return null;
  let mode = params?.boundaryMode ?? "allowed";
  if (mode !== "allowed" && mode !== "exact") throw new Error(`${path}.boundaryModeはallowedまたはexactが必要です`);
  if (isPlainObject(raw)) {
    if (raw.mode !== undefined) {
      if (raw.mode !== "allowed" && raw.mode !== "exact") throw new Error(`${path}.modeが不正です`);
      mode = raw.mode;
    }
    const localParams = { ...params, boundaryMode: mode };
    if (raw.sequence !== undefined) return boundarySpecification(raw.sequence, edgeLength, tiles, { ...params, boundaryMode: "exact" }, path);
    if (raw.exact !== undefined) return boundarySpecification(raw.exact, edgeLength, tiles, { ...params, boundaryMode: "exact" }, path);
    if (raw.allowed !== undefined) return boundarySpecification(raw.allowed, edgeLength, tiles, localParams, path);
    if (raw.tiles !== undefined) return boundarySpecification(raw.tiles, edgeLength, tiles, localParams, path);
    if (raw.values !== undefined) {
      const nested = boundarySpecification(raw.values, edgeLength, tiles, localParams, path);
      return Object.freeze({ ...nested, mode });
    }
    if (raw.tile !== undefined) return boundarySpecification([raw.tile], edgeLength, tiles, params, path);
    throw new Error(`${path}にはallowed/sequence/exact/tilesが必要です`);
  }
  const values = Array.isArray(raw) || ArrayBuffer.isView(raw) ? Array.from(raw) : [raw];
  if (!values.length) throw new Error(`${path}は空にできません`);
  const isSequence = mode === "exact";
  if (isSequence && values.length !== edgeLength) throw new Error(`${path}のexact sequence長がedge長と一致しません`);
  if (!isSequence) {
    const positionSets = values.length === edgeLength
      && values.some(value => Array.isArray(value) || ArrayBuffer.isView(value));
    if (positionSets) {
      const masks = values.map((value, index) => valuesMask(value, tiles, (1 << tiles.length) - 1, `${path}[${index}]`));
      return Object.freeze({ kind: "allowed", masks: Object.freeze(masks), constrainedCells: edgeLength });
    }
    const mask = valuesMask(values, tiles, (1 << tiles.length) - 1, path);
    return Object.freeze({ kind: "allowed", masks: Object.freeze(Array.from({ length: edgeLength }, () => mask)), constrainedCells: edgeLength });
  }
  const masks = values.map((value, index) => valuesMask(value, tiles, (1 << tiles.length) - 1, `${path}[${index}]`));
  return Object.freeze({ kind: "exact", masks: Object.freeze(masks), constrainedCells: edgeLength });
}

function boundarySource(payload, params, path) {
  const source = params?.boundary ?? payload?.boundary ?? payload?.boundaryConditions;
  if (source === undefined) return Object.freeze({});
  if (!isPlainObject(source)) throw new Error(`${path}はdirectionごとのobjectが必要です`);
  for (const key of Object.keys(source)) {
    if (!["north", "up", "east", "right", "south", "down", "west", "left"].includes(key)) {
      throw new Error(`${path}.${key}は未対応のboundary directionです`);
    }
  }
  return source;
}

function runWfcBoundaryConditioned({ inputs, params, random, budget, maxMemoryBytes, maxOutputCells }) {
  assertAllowedParams(params, BOUNDARY_PARAM_NAMES, "wfc-boundary-conditioned.params");
  const source = normalizeGridDomain(inputs.domain, "wfc-boundary-conditioned.domain", maxOutputCells);
  const tiles = normalizeTiles(source.payload, params, "wfc-boundary-conditioned");
  validateDomainData(source, tiles, "wfc-boundary-conditioned.domain");
  const masks = normalizeAdjacency(source.payload, params, tiles, "wfc-boundary-conditioned.adjacency");
  const boundary = boundarySource(source.payload, params, "wfc-boundary-conditioned.boundary");
  const markerBytes = safeMultiply("wfc-boundary-conditioned marker bytes", source.cells, Uint8Array.BYTES_PER_ELEMENT);
  const finalExtraBytes = safeAdd(
    "wfc-boundary-conditioned final extra bytes",
    safeMultiply("wfc-boundary-conditioned final output bytes", source.cells, Uint8Array.BYTES_PER_ELEMENT),
    SOLVER_METADATA_BYTES
  );
  const boundaryWeights = normalizeWeights(
    params.weights ?? source.payload.weights,
    tiles.length,
    "wfc-boundary-conditioned.weights"
  );
  const solvePlan = waveMemoryPlan({
    cells: source.cells,
    candidateCount: tiles.length,
    compatibility: { byteLength: compatibilityByteLength(tiles.length, "wfc-boundary-conditioned compatibility") },
    initialDomainBytes: safeMultiply(
      "wfc-boundary-conditioned initial wave bytes",
      source.cells,
      bitWords(tiles.length),
      Uint32Array.BYTES_PER_ELEMENT
    ),
    weightBytes: boundaryWeights.byteLength,
    label: "wfc-boundary-conditioned preflight"
  });
  const plannedMemoryBytes = safeAdd(
    "wfc-boundary-conditioned preflight memory",
    markerBytes,
    solvePlan.estimatedMemoryBytes,
    finalExtraBytes
  );
  const memoryPreflight = Object.freeze({
    family: "boundary-conditioned",
    markerBytes,
    initialWaveBytes: solvePlan.memoryBreakdown.initialDomainBytes,
    solverBytes: solvePlan.estimatedMemoryBytes,
    finalExtraBytes,
    plannedMemoryBytes,
    beforeAllocation: true
  });
  if (plannedMemoryBytes > maxMemoryBytes) {
    throw new Error(`wfc-boundary-conditioned memory preflightを満たせません: ${plannedMemoryBytes} > ${maxMemoryBytes}`);
  }
  // The marker, initial wave, solver state, and final output plan is checked
  // before allocating any of those family-specific buffers.
  const compatibility = tileCompatibility(tiles.length, masks);
  const initial = initialWaveDomains(source.cells, tiles.length).domains;
  const boundaryMetadata = {};
  const conditionedCellMarker = new Uint8Array(source.cells);
  const markConditionedCell = index => { conditionedCellMarker[index] = 1; };
  const applyEdge = (directionIndex, edgeName, edgeLength, cellAt, raw) => {
    const specification = boundarySpecification(raw, edgeLength, tiles, params, `wfc-boundary-conditioned.boundary.${edgeName}`);
    if (!specification) return;
    boundaryMetadata[edgeName] = { kind: specification.kind, length: edgeLength };
    for (let offset = 0; offset < edgeLength; offset++) {
      const cell = cellAt(offset);
      restrictWaveMask(
        initial,
        compatibility.words,
        tiles.length,
        cell,
        specification.masks[offset],
        `wfc-boundary-conditioned.boundary.${edgeName}[${offset}]`
      );
      markConditionedCell(cell);
    }
    void directionIndex;
  };
  applyEdge(0, "north", source.width, offset => offset, directionValue(boundary, "north"));
  applyEdge(1, "east", source.height, offset => offset * source.width + source.width - 1, directionValue(boundary, "east"));
  applyEdge(2, "south", source.width, offset => (source.height - 1) * source.width + offset, directionValue(boundary, "south"));
  applyEdge(3, "west", source.height, offset => offset * source.width, directionValue(boundary, "west"));
  if (source.data !== undefined && booleanParam(params, "preserveBoundaryData", true, "wfc-boundary-conditioned")) {
    const edgeCell = index => {
      const candidate = tileIndex(Number(source.data[index]), tiles, `wfc-boundary-conditioned.domain.data[${index}]`, { allowUnknown: true });
      if (candidate >= 0 && conditionedCellMarker[index] === 0) {
        restrictWaveDomain(initial, compatibility.words, tiles.length, index, [candidate], `wfc-boundary-conditioned.dataBoundary[${index}]`);
        markConditionedCell(index);
      }
    };
    for (let x = 0; x < source.width; x++) edgeCell(x), edgeCell((source.height - 1) * source.width + x);
    for (let y = 0; y < source.height; y++) edgeCell(y * source.width), edgeCell(y * source.width + source.width - 1);
  }
  let conditionedCells = 0;
  for (const value of conditionedCellMarker) conditionedCells += value;
  const solved = solveWave({
    width: source.width,
    height: source.height,
    candidateCount: tiles.length,
    compatibility: compatibility.compatibility,
    compatibilityWords: compatibility.words,
    weights: boundaryWeights,
    initialDomains: initial,
    random,
    budget,
    maxMemoryBytes: maxMemoryBytes - markerBytes - finalExtraBytes,
    maxOutputCells,
    label: "wfc-boundary-conditioned"
  });
  const data = Uint8Array.from(solved.assignments, assignment => tiles[assignment]);
  const memoryBreakdown = Object.freeze({
    ...solved.memoryBreakdown,
    conditionedCellMarkerBytes: markerBytes,
    finalOutputBytes: data.byteLength,
    resultMetadataBytes: SOLVER_METADATA_BYTES
  });
  const memoryEstimateBytes = Object.values(memoryBreakdown).reduce(
    (sum, value) => safeAdd("wfc-boundary-conditioned memory estimate", sum, value),
    0
  );
  return {
    map: tileMap(source, data, {
      algorithm: "wfc-boundary-conditioned",
      canonicalStrategy: "finite-single-window",
      requiredHalo: 0,
      tiles,
      adjacency: adjacencyMetadata(tiles, masks),
      boundaryConditions: boundaryMetadata,
      conditionedCells,
      boundaryMode: params.boundaryMode ?? "allowed",
      memoryPolicy: "change-trail",
      memoryAggregation: "additive-live-set",
      memoryEstimateBytes,
      memoryBreakdown,
      memoryPreflight,
      wfcMemory: {
        domainCount: solved.cells,
        conditionedCells,
        propagationSteps: solved.propagationSteps,
        entropyEvaluations: solved.entropyEvaluations,
        entropyWordEvaluations: solved.entropyWordEvaluations,
        entropyCandidateEvaluations: solved.entropyCandidateEvaluations,
        candidateOrderingEvaluations: solved.candidateOrderingEvaluations,
        candidateOrderingWeightScans: solved.candidateOrderingWeightScans,
        candidateOrderingSelectionScans: solved.candidateOrderingSelectionScans,
        candidateOrderingRemovalMoves: solved.candidateOrderingRemovalMoves,
        candidateOrderingDomainEvaluations: solved.candidateOrderingDomainEvaluations,
        compatibilityEvaluations: solved.compatibilityEvaluations,
        evaluationCount: solved.evaluationCount,
        evaluationCategorySum: solved.evaluationCount,
        firstDecisionIndex: solved.firstDecisionIndex,
        trailCount: solved.maxTrailLength,
        decisionCount: solved.maxDecisionDepth,
        trailLimit: solved.trailLimit,
        decisionLimit: solved.decisionLimit
      }
    })
  };
}

const EXECUTORS = Object.freeze({
  "wfc-simple-tiled": runFoundationalWfcSimpleTiled,
  "wfc-overlapping": runWfcOverlapping,
  "wfc-nested": runWfcNested,
  "wfc-boundary-conditioned": runWfcBoundaryConditioned
});

const NEW_DEFINITIONS = Object.freeze({
  "wfc-overlapping": {
    inputs: { domain: { type: "tile-domain", maxItems: MAX_OUTPUT_CELLS } },
    outputs: { map: { type: "tile-map", maxItems: MAX_OUTPUT_CELLS } },
    raw: true, playable: false, costClass: "heavy", budget: WFC_BUDGET, requiredHalo: 0,
    canonicalStrategy: "finite-single-window", memoryPolicy: "change-trail",
    params: { patternSize: 2, symmetry: 8, periodicInput: false, maxPatterns: 256, conditionOutput: false },
    maxMemoryBytes: MAX_MEMORY_BYTES, maxOutputCells: MAX_OUTPUT_CELLS
  },
  "wfc-nested": {
    inputs: { domain: { type: "tile-domain", maxItems: MAX_OUTPUT_CELLS } },
    outputs: { map: { type: "tile-map", maxItems: MAX_OUTPUT_CELLS } },
    raw: true, playable: false, costClass: "heavy", budget: WFC_BUDGET, requiredHalo: 0,
    canonicalStrategy: "finite-single-window", memoryPolicy: "change-trail",
    params: { nestSize: 2, nestingDepth: 2, preserveInput: false },
    maxMemoryBytes: MAX_MEMORY_BYTES, maxOutputCells: MAX_OUTPUT_CELLS
  },
  "wfc-boundary-conditioned": {
    inputs: { domain: { type: "tile-domain", maxItems: MAX_OUTPUT_CELLS } },
    outputs: { map: { type: "tile-map", maxItems: MAX_OUTPUT_CELLS } },
    raw: true, playable: false, costClass: "heavy", budget: WFC_BUDGET, requiredHalo: 0,
    canonicalStrategy: "finite-single-window", memoryPolicy: "change-trail",
    params: { boundaryMode: "allowed", preserveBoundaryData: true },
    maxMemoryBytes: MAX_MEMORY_BYTES, maxOutputCells: MAX_OUTPUT_CELLS
  }
});

const DEFINITIONS = Object.freeze({
  "wfc-simple-tiled": FOUNDATIONAL_ALGORITHM_DEFINITIONS["wfc-simple-tiled"],
  ...NEW_DEFINITIONS
});

export const WFC_ALGORITHM_KINDS = WFC_KINDS;
export const WFC_FAMILY_ALGORITHM_KINDS = WFC_KINDS;
export const E7_ALGORITHM_KINDS = WFC_KINDS;
export const WFC_ALGORITHM_DEFINITIONS = Object.freeze(Object.fromEntries(
  WFC_KINDS.map(kind => [kind, Object.freeze({ kind, ...DEFINITIONS[kind] })])
));
export const E7_ALGORITHM_DEFINITIONS = WFC_ALGORITHM_DEFINITIONS;

export function isWfcAlgorithmKind(kind) {
  return WFC_KIND_SET.has(kind);
}

export const isWFCAlgorithmKind = isWfcAlgorithmKind;

export function registerWfcAlgorithmKernels(registry) {
  if (!registry || typeof registry.register !== "function") throw new Error("AlgorithmKernelRegistryが必要です");
  for (const kind of WFC_KINDS) registry.register(WFC_ALGORITHM_DEFINITIONS[kind], EXECUTORS[kind]);
  return registry;
}

export const registerWFCAlgorithmKernels = registerWfcAlgorithmKernels;
export const registerE7AlgorithmKernels = registerWfcAlgorithmKernels;

export function createWfcAlgorithmKernelRegistry() {
  return registerWfcAlgorithmKernels(createAlgorithmKernelRegistry()).freeze();
}

export const createWFCAlgorithmKernelRegistry = createWfcAlgorithmKernelRegistry;
export const createE7AlgorithmKernelRegistry = createWfcAlgorithmKernelRegistry;
export const createE7WfcAlgorithmKernelRegistry = createWfcAlgorithmKernelRegistry;

export function executeWfcAlgorithm(kind, inputs, options = {}) {
  if (!WFC_KIND_SET.has(kind)) throw new Error(`E7で未登録のAlgorithm kindです: ${String(kind)}`);
  const registry = options.registry || createWfcAlgorithmKernelRegistry();
  return executeAlgorithmKernel(kind, inputs, { ...options, registry });
}

export const executeWFCAlgorithm = executeWfcAlgorithm;
export const executeE7Algorithm = executeWfcAlgorithm;
export const executeE7WfcAlgorithm = executeWfcAlgorithm;

export function wfcAlgorithmDefinition(kind) {
  if (!WFC_KIND_SET.has(kind)) throw new Error(`E7で未登録のAlgorithm kindです: ${String(kind)}`);
  return WFC_ALGORITHM_DEFINITIONS[kind];
}

export const e7AlgorithmDefinition = wfcAlgorithmDefinition;

export function wfcAlgorithmKindCount() {
  return WFC_KINDS.length;
}

export const e7AlgorithmKindCount = wfcAlgorithmKindCount;

export function wfcAlgorithmCatalogSubset() {
  return Object.freeze(WFC_KINDS.map(kind => ({
    kind,
    definition: WFC_ALGORITHM_DEFINITIONS[kind]
  })));
}

if (!WFC_KINDS.every(kind => WORLDGEN45_ALGORITHM_KINDS.includes(kind))) {
  throw new Error("E7 WFC Algorithm kindがWorldGen 4.5 catalogにありません");
}
