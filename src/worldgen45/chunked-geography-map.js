import { MOD3_LIMITS } from "../mods3/constants.js";
import {
  boundsContains,
  createCanonicalWindowCache,
  cropTypedValue,
  intersectBounds,
  materializeCanonicalRequest,
  mergeCroppedTypedValues,
  normalizeWorldgen45Bounds,
  sameBounds,
  valueAtTypedGrid,
  requireCanonicalPolicy
} from "./canonical-window.js";

const STRUCTURED_SET_TYPES = new Set(["room-set", "path-set", "point-set", "segment-set", "feature-set", "graph"]);
const NON_SPATIAL_TYPES = new Set(["symbol-sequence", "constraint-domain"]);

function integer(value, path) {
  const number = Number(value);
  if (!Number.isFinite(number) || !Number.isInteger(number)) throw new Error(`${path}は整数が必要です`);
  return number;
}

function floorDivide(value, divisor) {
  return Math.floor(value / divisor);
}

function normalizeChunkSize(value) {
  const chunkSize = integer(value ?? MOD3_LIMITS.defaultChunkSize, "$chunkSize");
  if (!MOD3_LIMITS.chunkSizes.includes(chunkSize)) throw new Error("chunkSizeは16・32・64です");
  return chunkSize;
}

function configFrom(options, generate, regionBounds) {
  const canonicalStrategy = options.canonicalStrategy;
  const canonicalBounds = options.canonicalBounds
    ?? (canonicalStrategy === "finite-single-window" ? regionBounds : undefined);
  if (canonicalStrategy === "finite-single-window" && !sameBounds(canonicalBounds, regionBounds)) {
    throw new Error("finite-single-windowのcanonicalBoundsはregionBoundsと一致する必要があります");
  }
  return {
    worldSeed: options.worldSeed ?? options.seed ?? 0,
    regionId: options.regionId ?? options.regionIdentity ?? "worldgen45-region",
    regionIdentityHash: options.regionIdentityHash ?? options.regionDefinitionHash,
    regionSeed: options.regionSeed,
    pipelineId: options.pipelineId ?? options.pipelineIdentity ?? "worldgen45-pipeline",
    pipelineIdentityHash: options.pipelineIdentityHash ?? options.pipelineDefinitionHash,
    pipelineSeed: options.pipelineSeed,
    definitionHash: options.definitionHash ?? "",
    nodeId: options.nodeId,
    nodeSeed: options.nodeSeed,
    windowSize: options.windowSize ?? options.canonicalWindowSize,
    anchor: options.anchor ?? options.windowAnchor,
    canonicalBounds,
    canonicalStrategy,
    canonicalCoordinates: options.canonicalCoordinates ?? options.coordinates,
    halo: options.halo ?? 0,
    algorithmMode: options.algorithmMode ?? options.mode ?? "raw",
    valueType: options.valueType,
    generate,
    budget: options.budget,
    maxMemoryBytes: options.maxMemoryBytes,
    maxOutputCells: options.maxOutputCells,
    scale: options.scale,
    protectedConnectors: options.protectedConnectors,
    protectedConnectorsHash: options.protectedConnectorsHash ?? options.protectedConnectorHash,
    environmentalFieldSamplers: options.environmentalFieldSamplers,
    environmentalFieldHash: options.environmentalFieldHash,
    fieldDefinitionHash: options.fieldDefinitionHash ?? options.environmentalFieldDefinitionHash,
    params: options.params ?? options.algorithmParams,
    generatorInputs: options.generatorInputs ?? options.declarativeInputs,
    cropValue: options.cropValue
  };
}

function requireGenerator(generate) {
  if (typeof generate !== "function") throw new Error("Chunked Geography backendには同期generate関数が必要です");
}

export function chunkCoordinate(value, chunkSize = MOD3_LIMITS.defaultChunkSize) {
  const size = normalizeChunkSize(chunkSize);
  const coordinate = integer(value, "$coordinate");
  const chunk = floorDivide(coordinate, size);
  return Object.freeze({ chunk, local: coordinate - chunk * size });
}

export function chunkBounds(chunkX, chunkY, chunkSize = MOD3_LIMITS.defaultChunkSize) {
  const size = normalizeChunkSize(chunkSize);
  const x = integer(chunkX, "$chunkX") * size;
  const y = integer(chunkY, "$chunkY") * size;
  return normalizeWorldgen45Bounds({ x, y, width: size, height: size }, "$chunkBounds");
}

export function chunkKey(chunkX, chunkY) {
  return `${integer(chunkX, "$chunkX")},${integer(chunkY, "$chunkY")}`;
}

function touchLru(map, key, value) {
  if (map.has(key)) map.delete(key);
  map.set(key, value);
}

export class ChunkedGeographyMap {
  constructor(options = {}) {
    const generate = options.generate ?? options.generator;
    requireGenerator(generate);
    this.mode = "chunked";
    this.chunkSize = normalizeChunkSize(options.chunkSize);
    this.regionBounds = options.regionBounds === undefined && options.bounds === undefined
      ? null
      : normalizeWorldgen45Bounds(options.regionBounds ?? options.bounds, "$regionBounds");
    this._config = configFrom(options, generate, this.regionBounds);
    this.canonicalStrategy = this._config.canonicalStrategy ?? null;
    requireCanonicalPolicy(this._config);
    if (this.regionBounds && this._config.canonicalBounds !== undefined && this._config.canonicalBounds !== null
      && !boundsContains(this._config.canonicalBounds, this.regionBounds)) {
      throw new Error("canonicalBoundsはregionBoundsを包含する必要があります");
    }
    this.cacheLimit = options.cacheLimit === Infinity ? Infinity : integer(options.cacheLimit ?? 96, "$cacheLimit");
    if (this.cacheLimit !== Infinity && this.cacheLimit < 1) throw new Error("cacheLimitは1以上の整数が必要です");
    this.chunks = new Map();
    this._chunkRecords = new Map();
    this._windowCache = options.cache || createCanonicalWindowCache(this.cacheLimit);
    this._directWindowKeys = new Set();
    this._totalGeneratedWindowCount = 0;
  }

  _requestBoundsForChunk(bounds) {
    if (!this.regionBounds) return bounds;
    const intersection = intersectBounds(bounds, this.regionBounds);
    if (!intersection) throw new Error("chunkがregionBoundsの範囲外です");
    return intersection;
  }

  getChunk(chunkXValue, chunkYValue) {
    const chunkX = integer(chunkXValue, "$chunkX");
    const chunkY = integer(chunkYValue, "$chunkY");
    const key = chunkKey(chunkX, chunkY);
    const cached = this.chunks.get(key);
    if (cached) {
      touchLru(this.chunks, key, cached);
      return this._cloneChunk(cached);
    }
    const bounds = chunkBounds(chunkX, chunkY, this.chunkSize);
    const requestedBounds = this._requestBoundsForChunk(bounds);
    const materialization = materializeCanonicalRequest({
      ...this._config,
      requestedBounds,
      backend: "chunked",
      cache: this._windowCache
    });
    const value = materialization.value;
    touchLru(this.chunks, key, value);
    this._totalGeneratedWindowCount += materialization.generatedWindowCount;
    touchLru(this._chunkRecords, key, Object.freeze({ bounds, requestedBounds, materialization }));
    while (this.cacheLimit !== Infinity && this.chunks.size > this.cacheLimit) {
      const evictedKey = this.chunks.keys().next().value;
      this.chunks.delete(evictedKey);
      this._chunkRecords.delete(evictedKey);
    }
    return this._cloneChunk(value);
  }

  _cloneChunk(value) {
    const bounds = value.value?.bounds || value.value;
    return typeof this._config.cropValue === "function"
      ? this._config.cropValue(value, bounds, { path: "$chunked.chunk" })
      : cropTypedValue(value, bounds, { path: "$chunked.chunk" });
  }

  get(requestedBounds = this.regionBounds) {
    if (!requestedBounds) throw new Error("Chunked Geography backendにはrequested boundsが必要です");
    const target = normalizeWorldgen45Bounds(requestedBounds, "$requestedBounds");
    if (this.regionBounds && !boundsContains(this.regionBounds, target)) throw new Error("requested boundsがregionBoundsの範囲外です");
    if ((this._config.canonicalStrategy === "finite-single-window" || this._config.valueType === "graph"
      || NON_SPATIAL_TYPES.has(this._config.valueType))
      && (STRUCTURED_SET_TYPES.has(this._config.valueType) || NON_SPATIAL_TYPES.has(this._config.valueType))) {
      const materialization = materializeCanonicalRequest({
        ...this._config,
        requestedBounds: target,
        backend: "chunked",
        cache: this._windowCache
      });
      for (const window of materialization.windows) this._directWindowKeys.add(window.key);
      this._totalGeneratedWindowCount += materialization.generatedWindowCount;
      return materialization.value;
    }
    const minChunkX = floorDivide(target.x, this.chunkSize);
    const minChunkY = floorDivide(target.y, this.chunkSize);
    const maxChunkX = floorDivide(target.x + target.width - 1, this.chunkSize);
    const maxChunkY = floorDivide(target.y + target.height - 1, this.chunkSize);
    const pieces = [];
    for (let chunkY = minChunkY; chunkY <= maxChunkY; chunkY++) {
      for (let chunkX = minChunkX; chunkX <= maxChunkX; chunkX++) {
        const value = this.getChunk(chunkX, chunkY);
        const bounds = chunkBounds(chunkX, chunkY, this.chunkSize);
        const intersection = intersectBounds(bounds, target);
        if (intersection) pieces.push(typeof this._config.cropValue === "function"
          ? this._config.cropValue(value, intersection, { path: "$chunked.crop" })
          : cropTypedValue(value, intersection, { path: "$chunked.crop" }));
      }
    }
    return mergeCroppedTypedValues(pieces, target, { path: "$chunked.merge" });
  }

  getValue(requestedBounds) {
    return this.get(requestedBounds);
  }

  ensureRegion(requestedBounds) {
    return this.get(requestedBounds);
  }

  valueAt(x, y) {
    const positionX = integer(x, "$x"), positionY = integer(y, "$y");
    if (this.regionBounds && (positionX < this.regionBounds.x || positionY < this.regionBounds.y
      || positionX >= this.regionBounds.x + this.regionBounds.width
      || positionY >= this.regionBounds.y + this.regionBounds.height)) return undefined;
    const coordinateX = chunkCoordinate(positionX, this.chunkSize);
    const coordinateY = chunkCoordinate(positionY, this.chunkSize);
    return valueAtTypedGrid(this.getChunk(coordinateX.chunk, coordinateY.chunk), positionX, positionY, { path: "$chunked.valueAt" });
  }

  sample(x, y) {
    return this.valueAt(x, y);
  }

  clearGeneratedChunks() {
    this.chunks.clear();
    this._chunkRecords.clear();
    this._directWindowKeys.clear();
    this._windowCache.clear();
  }

  clearCanonicalWindowCache() {
    this._directWindowKeys.clear();
    this._windowCache.clear();
  }

  clearCache() {
    this.clearGeneratedChunks();
  }

  windowKeys() {
    const keys = new Set(this._directWindowKeys);
    for (const record of this._chunkRecords.values()) for (const window of record.materialization.windows) keys.add(window.key);
    return Object.freeze([...keys].sort());
  }

  cacheStats() {
    return this._windowCache.snapshot();
  }

  get chunkCacheSize() {
    return this.chunks.size;
  }

  get residentGeneratedWindowCount() {
    if (this._directWindowKeys.size > 0 && this._chunkRecords.size === 0) return this._directWindowKeys.size;
    let count = 0;
    for (const record of this._chunkRecords.values()) count += record.materialization.generatedWindowCount;
    return count;
  }

  get totalGeneratedWindowCount() {
    return this._totalGeneratedWindowCount;
  }

  get generatedWindowCount() {
    return this.residentGeneratedWindowCount;
  }
}

export function createChunkedGeographyMap(options = {}) {
  return new ChunkedGeographyMap(options);
}
