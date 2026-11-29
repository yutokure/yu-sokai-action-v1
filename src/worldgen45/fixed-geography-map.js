import {
  boundsContains,
  createCanonicalWindowCache,
  materializeCanonicalRequest,
  normalizeWorldgen45Bounds,
  cropTypedValue,
  sameBounds,
  valueAtTypedGrid,
  requireCanonicalPolicy
} from "./canonical-window.js";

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

function requireBounds(value) {
  return normalizeWorldgen45Bounds(value ?? { x: 0, y: 0, width: 1, height: 1 }, "$bounds");
}

function requireGenerator(generate) {
  if (typeof generate !== "function") throw new Error("Fixed Geography backendには同期generate関数が必要です");
}

export class FixedGeographyMap {
  constructor(options = {}) {
    const bounds = requireBounds(options.bounds ?? options.regionBounds);
    const generate = options.generate ?? options.generator;
    requireGenerator(generate);
    this.mode = "fixed";
    this.bounds = bounds;
    this.regionBounds = requireBounds(options.regionBounds ?? bounds);
    if (!boundsContains(this.regionBounds, bounds)) throw new Error("fixed boundsがregionBoundsの範囲外です");
    this._config = configFrom(options, generate, this.regionBounds);
    this.canonicalStrategy = this._config.canonicalStrategy ?? null;
    requireCanonicalPolicy(this._config);
    this._cache = options.cache || createCanonicalWindowCache(options.cacheLimit ?? Infinity);
    this._materialization = materializeCanonicalRequest({
      ...this._config,
      requestedBounds: bounds,
      backend: "fixed",
      cache: this._cache
    });
    this.value = this._materialization.value;
  }

  get(requestedBounds = this.bounds) {
    const target = normalizeWorldgen45Bounds(requestedBounds, "$requestedBounds");
    if (!boundsContains(this.bounds, target)) throw new Error("fixed mapのrequested boundsが範囲外です");
    return typeof this._config.cropValue === "function"
      ? this._config.cropValue(this.value, target, { path: "$fixed.get" })
      : cropTypedValue(this.value, target, { path: "$fixed.get" });
  }

  getValue(requestedBounds = this.bounds) {
    return this.get(requestedBounds);
  }

  ensureRegion(requestedBounds = this.bounds) {
    return this.get(requestedBounds);
  }

  valueAt(x, y) {
    return valueAtTypedGrid(this.value, x, y, { path: "$fixed.valueAt" });
  }

  sample(x, y) {
    return this.valueAt(x, y);
  }

  windowKeys() {
    return Object.freeze(this._materialization.windows.map(window => window.key).sort());
  }

  cacheStats() {
    return this._cache.snapshot();
  }

  get generationCount() {
    return this._materialization.generatedWindowCount;
  }

  get cache() {
    return this._cache;
  }

  clearCanonicalWindowCache() {
    this._cache.clear();
  }

  clearGeneratedWindows() {
    return this.clearCanonicalWindowCache();
  }

  clearCache() {
    return this.clearCanonicalWindowCache();
  }
}

export function createFixedGeographyMap(options = {}) {
  return new FixedGeographyMap(options);
}
