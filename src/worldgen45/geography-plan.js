import { hashText32, stableStringify } from "../mods3/hash.js";
import { createDefaultAlgorithmAdapterRegistry } from "./algorithm-adapters.js";
import { createFoundationalAlgorithmKernelRegistry } from "./foundational-algorithms.js";
import { compileAlgorithmPipeline, executeAlgorithmPipeline } from "./algorithm-pipeline.js";
import { createExecutionContext } from "./execution-context.js";
import { cropTypedValue, expandBounds, normalizeWorldgen45Bounds } from "./canonical-window.js";
import { createChunkedGeographyMap } from "./chunked-geography-map.js";
import { createFixedGeographyMap } from "./fixed-geography-map.js";
import { createFoundationalEnvironmentalFields } from "./environmental-fields.js";
import { createFoundationalBiomeArchitecture } from "./biome-architecture.js";
import { createContinentalLandmass } from "./macro-landmass.js";
import { createTypedValue } from "./types.js";

export const FOUNDATIONAL_GEOGRAPHY_ID = "e0-foundational-geography";
export const FOUNDATIONAL_GEOGRAPHY_STAGE_ORDER = Object.freeze([
  "macro-landmass",
  "environmental-fields",
  "biome-architecture",
  "algorithm-pipeline",
  "fixed-or-chunked-crop"
]);

const E0_PIPELINE_SPECS = Object.freeze([
  Object.freeze({
    id: "e0-bsp-pipeline",
    kind: "bsp",
    inputs: { bounds: "region-bounds" },
    output: "rooms",
    nodes: [{ id: "bsp", kernel: "bsp" }]
  }),
  Object.freeze({
    id: "e0-cave-pipeline",
    kind: "cave-cellular-automata",
    inputs: { domain: "tile-domain" },
    output: "mask",
    nodes: [{ id: "cave", kernel: "cave-cellular-automata" }]
  }),
  Object.freeze({
    id: "e0-poisson-pipeline",
    kind: "poisson-disk",
    inputs: { bounds: "region-bounds" },
    output: "points",
    nodes: [{ id: "poisson", kernel: "poisson-disk" }]
  }),
  Object.freeze({
    id: "e0-delaunay-pipeline",
    kind: "delaunay",
    inputs: { points: "point-set" },
    output: "graph",
    nodes: [{ id: "delaunay", kernel: "delaunay" }]
  }),
  Object.freeze({
    id: "e0-mst-pipeline",
    kind: "minimum-spanning-tree",
    inputs: { graph: "graph" },
    output: "graph",
    nodes: [{ id: "mst", kernel: "minimum-spanning-tree" }]
  }),
  Object.freeze({
    id: "e0-fbm-pipeline",
    kind: "fractal-brownian-motion",
    inputs: { bounds: "region-bounds" },
    output: "field",
    nodes: [{ id: "fbm", kernel: "fractal-brownian-motion" }]
  }),
  Object.freeze({
    id: "e0-domain-warp-pipeline",
    kind: "domain-warp",
    inputs: { field: "scalar-field" },
    output: "field",
    nodes: [{ id: "warp", kernel: "domain-warp" }]
  }),
  Object.freeze({
    id: "e0-wfc-pipeline",
    kind: "wfc-simple-tiled",
    inputs: { domain: "tile-domain" },
    output: "map",
    nodes: [{ id: "wfc", kernel: "wfc-simple-tiled" }]
  })
]);

function uint32(value) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.floor(number) >>> 0 : 0;
}

function normalizeFoundationalWindowSize(value) {
  const source = typeof value === "number" ? { width: value, height: value } : value;
  const normalized = normalizeWorldgen45Bounds({
    x: 0,
    y: 0,
    width: Number(source?.width),
    height: Number(source?.height)
  }, "$geography.windowSize");
  return Object.freeze({ width: normalized.width, height: normalized.height });
}

function normalizeFoundationalHalo(value, path = "$geography.halo") {
  const number = Number(value);
  if (!Number.isInteger(number) || number < 0) throw new Error(`${path}は0以上の整数が必要です`);
  return number;
}

function pipelineDefinition(spec) {
  return {
    id: spec.id,
    definitionHash: `e0-${spec.id}-v1`,
    inputs: spec.inputs,
    outputs: { [spec.output]: { node: spec.nodes[0].id, port: spec.output } },
    nodes: spec.nodes,
    edges: []
  };
}

function climatePipelineDefinition() {
  return {
    id: "e0-climate-pipeline",
    definitionHash: "e0-elevation-climate-pipeline-v1",
    inputs: { bounds: "region-bounds" },
    outputs: { field: { node: "warp", port: "field", type: "scalar-field" } },
    nodes: [
      {
        id: "fbm",
        kernel: "fractal-brownian-motion",
        params: { octaves: 4, frequency: 0.045, lacunarity: 2, gain: 0.5 }
      },
      {
        id: "warp",
        kernel: "domain-warp",
        params: { amplitude: 2.5, frequency: 0.08, iterations: 1 }
      }
    ],
    edges: [{ from: { node: "fbm", port: "field" }, to: { node: "warp", port: "field" } }],
    budget: { iterations: 16 }
  };
}

function definitionHash(definition) {
  return `e0-${hashText32(stableStringify(definition)).toString(16).padStart(8, "0")}`;
}

function tileDomain(boundsValue, { tiles = [0, 1], adjacency, data } = {}) {
  const bounds = normalizeWorldgen45Bounds(boundsValue, "$tileDomain.bounds");
  const cells = bounds.width * bounds.height;
  return createTypedValue("tile-domain", {
    bounds,
    width: bounds.width,
    height: bounds.height,
    data: data === undefined ? Array.from({ length: cells }, () => -1) : data,
    tiles,
    ...(adjacency === undefined ? {} : { adjacency })
  });
}

function cropPipelineResult(result, bounds, path) {
  if (!result) return null;
  const outputs = Object.fromEntries(Object.entries(result.outputs || {}).map(([name, value]) => {
    const hasGridBounds = value?.type === "region-bounds" || value?.value?.bounds;
    return [name, hasGridBounds ? cropTypedValue(value, bounds, { path: `${path}.${name}` }) : value];
  }));
  return Object.freeze({ ...result, outputs: Object.freeze(outputs) });
}

export function createFoundationalTileDomain(bounds, options = {}) {
  return tileDomain(bounds, options);
}

export function foundationalPipelineDefinitions() {
  return Object.freeze([
    ...E0_PIPELINE_SPECS.map(pipelineDefinition),
    climatePipelineDefinition()
  ].map(definition => Object.freeze(definition)));
}

export const FOUNDATIONAL_ALGORITHM_PIPELINE_DEFINITIONS = foundationalPipelineDefinitions();

export class FoundationalGeographyPlan {
  constructor({
    worldSeed = 0,
    bounds = { x: -32, y: -24, width: 64, height: 48 },
    id = FOUNDATIONAL_GEOGRAPHY_ID,
    regionId = "e0-region",
    windowSize = { width: 16, height: 16 },
    halo = 1,
    algorithmMode = "raw",
    pipelineDefinitions = {},
    biomePipelineReferences,
    pipelineReferences
  } = {}) {
    this.id = String(id);
    this.kind = "worldGeography";
    this.worldSeed = uint32(worldSeed);
    this.bounds = normalizeWorldgen45Bounds(bounds, "$geography.bounds");
    this.regionId = String(regionId);
    this.windowSize = normalizeFoundationalWindowSize(windowSize);
    this.configuredHalo = normalizeFoundationalHalo(halo);
    this.halo = this.configuredHalo;
    this.algorithmMode = algorithmMode;
    this.stageOrder = FOUNDATIONAL_GEOGRAPHY_STAGE_ORDER;
    this.landmass = createContinentalLandmass({ worldSeed: this.worldSeed, bounds: this.bounds });
    this.fields = createFoundationalEnvironmentalFields({ worldSeed: this.worldSeed, landmass: this.landmass, bounds: this.bounds });
    this.registry = createFoundationalAlgorithmKernelRegistry();
    this.adapterRegistry = createDefaultAlgorithmAdapterRegistry();
    const additionalDefinitions = Array.isArray(pipelineDefinitions)
      ? pipelineDefinitions
      : Object.values(pipelineDefinitions || {});
    const allDefinitions = [...foundationalPipelineDefinitions(), ...additionalDefinitions];
    const definitionEntries = allDefinitions.map(definition => {
      if (!definition || typeof definition !== "object" || typeof definition.id !== "string") {
        throw new Error("Foundational Geographyのpipeline definitionにはidが必要です");
      }
      return [definition.id, Object.freeze(definition)];
    });
    if (new Set(definitionEntries.map(([id]) => id)).size !== definitionEntries.length) {
      throw new Error("Foundational Geographyのpipeline IDが重複しています");
    }
    this.pipelineDefinitions = Object.freeze(Object.fromEntries(definitionEntries));
    this.pipelines = Object.freeze(Object.fromEntries(
      Object.entries(this.pipelineDefinitions).map(([pipelineId, definition]) => [
        pipelineId,
        compileAlgorithmPipeline(definition, { registry: this.registry, adapterRegistry: this.adapterRegistry })
      ])
    ));
    this.pipeline = this.pipelines["e0-climate-pipeline"];
    this.biomeArchitecture = createFoundationalBiomeArchitecture({
      landmass: this.landmass,
      fields: this.fields,
      pipelineId: this.pipeline.id,
      pipelineReferences: biomePipelineReferences ?? pipelineReferences ?? {}
    });
    const biomeBindings = this.biomeArchitecture.archetypes.map(archetype => Object.freeze({
      biome: archetype.id,
      pipeline: archetype.pipeline?.resource ?? null
    }));
    this.biomePipelineBindings = Object.freeze(biomeBindings);
    const activePipelineIds = [...new Set(biomeBindings.map(binding => binding.pipeline).filter(Boolean))].sort();
    for (const pipelineId of activePipelineIds) if (!this.pipelines[pipelineId]) {
      throw new Error(`Biome Architectureのpipeline referenceを解決できません: ${pipelineId}`);
    }
    this.pipelineRequiredHalo = activePipelineIds.reduce(
      (maximum, pipelineId) => Math.max(maximum, this.pipelines[pipelineId].requiredHalo || 0),
      0
    );
    this.requiredHalo = this.pipelineRequiredHalo;
    this.effectiveHalo = Math.max(this.configuredHalo, this.requiredHalo);
    this.definition = Object.freeze({
      id: this.id,
      kind: this.kind,
      landmass: this.landmass.id,
      fields: Object.freeze(this.fields.names.map(name => Object.freeze({ type: "environmentalField", resource: name }))),
      biomeArchitecture: this.biomeArchitecture.id,
      algorithmPipeline: this.pipeline.id,
      algorithmPipelines: Object.freeze(Object.entries(this.pipelineDefinitions).map(([pipelineId, definition]) => Object.freeze({
        id: pipelineId,
        definitionHash: definition.definitionHash || "",
        requiredHalo: this.pipelines[pipelineId].requiredHalo || 0,
        canonicalStrategy: this.pipelines[pipelineId].canonicalStrategy ?? null
      }))),
      biomePipelineBindings: this.biomePipelineBindings,
      backend: Object.freeze({
        mode: "fixed-or-chunked",
        windowSize: this.windowSize,
        configuredHalo: this.configuredHalo,
        requiredHalo: this.requiredHalo,
        effectiveHalo: this.effectiveHalo
      }),
      stageOrder: FOUNDATIONAL_GEOGRAPHY_STAGE_ORDER
    });
    this.definitionHash = definitionHash(this.definition);
    Object.freeze(this);
  }

  pipelineFor(kind) {
    const spec = E0_PIPELINE_SPECS.find(candidate => candidate.kind === kind);
    if (!spec) throw new Error(`E0 pipelineがありません: ${String(kind)}`);
    return this.pipelines[spec.id];
  }

  pipelineForReference(reference) {
    if (reference === undefined || reference === null) return null;
    const pipelineId = typeof reference === "string" ? reference : reference.resource || reference.id;
    if (typeof pipelineId !== "string" || !this.pipelines[pipelineId]) {
      throw new Error(`Biome Architectureのpipeline referenceを解決できません: ${String(pipelineId)}`);
    }
    return this.pipelines[pipelineId];
  }

  _context(bounds, overrides = {}) {
    return createExecutionContext({
      worldSeed: this.worldSeed,
      regionId: this.regionId,
      pipelineId: this.pipeline.id,
      definitionHash: this.definitionHash,
      bounds,
      canonicalCoordinates: bounds,
      algorithmMode: this.algorithmMode,
      halo: this.effectiveHalo,
      backend: "fixed",
      ...overrides
    });
  }

  _pipelineContext(bounds, pipeline, sourceContext) {
    const source = sourceContext && sourceContext.mode ? sourceContext : this._context(bounds);
    const samePipeline = source.pipelineId === pipeline.id;
    return createExecutionContext({
      worldSeed: source.worldSeed ?? this.worldSeed,
      regionId: this.regionId,
      regionSeed: source.regionSeed,
      ...(samePipeline && source.pipelineSeed !== undefined ? { pipelineSeed: source.pipelineSeed } : {}),
      pipelineId: pipeline.id,
      definitionHash: pipeline.definitionHash || this.definitionHash,
      nodeId: source.nodeId || "",
      bounds,
      canonicalCoordinates: source.canonicalCoordinates || bounds,
      scale: source.scale,
      halo: this.effectiveHalo,
      protectedConnectors: source.protectedConnectors,
      environmentalFieldSamplers: source.environmentalFieldSamplers,
      environmentalFieldHash: source.environmentalFieldHash,
      fieldDefinitionHash: source.fieldDefinitionHash,
      params: source.params,
      generatorInputs: source.generatorInputs,
      algorithmMode: source.mode || this.algorithmMode,
      backend: "fixed",
      budget: source.budget,
      maxMemoryBytes: source.maxMemoryBytes,
      maxOutputCells: source.maxOutputCells
    });
  }

  _runPipeline(pipeline, bounds, sourceContext = null) {
    const context = this._pipelineContext(bounds, pipeline, sourceContext);
    const inputValues = {};
    if (pipeline.inputs.bounds) inputValues.bounds = createTypedValue("region-bounds", bounds);
    return executeAlgorithmPipeline(pipeline, {
      registry: this.registry,
      adapterRegistry: this.adapterRegistry,
      context,
      inputValues
    });
  }

  _finalValue(invocation = {}) {
    const source = invocation || {};
    const bounds = normalizeWorldgen45Bounds(source.generationBounds || source.bounds || this.bounds, "$geography.generationBounds");
    const context = source.mode && typeof source.seed === "number" ? source : this._context(bounds, source);
    const cells = bounds.width * bounds.height;
    const assignments = new Array(cells);
    const cellGroups = new Map();
    const data = new Uint8Array(bounds.width * bounds.height);
    for (let y = 0; y < bounds.height; y++) for (let x = 0; x < bounds.width; x++) {
      const globalX = bounds.x + x, globalY = bounds.y + y;
      const biome = this.biomeArchitecture.assign(globalX, globalY);
      const index = y * bounds.width + x;
      assignments[index] = biome;
      if (biome.pipelineId) {
        if (!cellGroups.has(biome.pipelineId)) cellGroups.set(biome.pipelineId, []);
        cellGroups.get(biome.pipelineId).push(index);
      }
    }
    const pipelineResults = {};
    const terrainData = new Float32Array(cells);
    const usage = {};
    for (const pipelineId of [...cellGroups.keys()].sort()) {
      const pipeline = this.pipelineForReference(pipelineId);
      const pipelineResult = this._runPipeline(pipeline, bounds, context);
      const output = pipelineResult.outputs.field || Object.values(pipelineResult.outputs)[0];
      if (!output || !["scalar-field", "binary-mask", "categorical-field", "tile-map"].includes(output.type)) {
        throw new Error(`Biome pipeline ${pipelineId}はfinal composition用のgrid outputを返す必要があります`);
      }
      const fieldData = output.value?.data;
      if (!fieldData || fieldData.length !== cells) throw new Error(`Biome pipeline ${pipelineId}のgrid boundsが一致しません`);
      for (const index of cellGroups.get(pipelineId)) terrainData[index] = Number(fieldData[index]);
      usage[pipelineId] = Object.freeze({
        cells: cellGroups.get(pipelineId).length,
        requiredHalo: pipeline.requiredHalo || 0,
        biomes: Object.freeze([...new Set(cellGroups.get(pipelineId).map(index => assignments[index].id))].sort())
      });
      pipelineResults[pipelineId] = pipelineResult;
    }
    for (let index = 0; index < cells; index++) {
      const biome = assignments[index];
      const terrainBand = terrainData[index] >= 0.5 ? 1 : 0;
      data[index] = biome.index === 0 ? 0 : biome.index * 2 + terrainBand;
    }
    const pipelineIds = Object.keys(pipelineResults).sort();
    const primaryPipelineId = pipelineIds.includes(this.pipeline.id) ? this.pipeline.id : pipelineIds[0] || null;
    const pipelineResult = primaryPipelineId ? pipelineResults[primaryPipelineId] : null;
    const trace = Object.freeze({
      stages: Object.freeze(FOUNDATIONAL_GEOGRAPHY_STAGE_ORDER.slice(0, 4)),
      pipelines: Object.freeze(Object.fromEntries(Object.entries(pipelineResults).map(([pipelineId, result]) => [
        pipelineId,
        result.trace
      ])))
    });
    const algorithm = createTypedValue("scalar-field", {
      bounds,
      width: bounds.width,
      height: bounds.height,
      data: terrainData,
      algorithmPipelines: pipelineIds,
      pipelineUsage: usage
    });
    return { value: createTypedValue("tile-map", {
      bounds,
      width: bounds.width,
      height: bounds.height,
      data,
      biomeIds: ["water", "temperate", "arid"],
      algorithmPipeline: primaryPipelineId,
      pipelineUsage: usage,
      strategy: this.biomeArchitecture.strategy
    }), algorithm, pipeline: pipelineResult, pipelines: Object.freeze(pipelineResults), pipelineUsage: Object.freeze(usage), trace };
  }

  materialize(boundsValue = this.bounds) {
    const bounds = normalizeWorldgen45Bounds(boundsValue, "$geography.materialize.bounds");
    const generationBounds = expandBounds(bounds, this.effectiveHalo);
    const context = this._context(generationBounds, { canonicalCoordinates: bounds });
    const invocation = Object.freeze({
      ...context,
      requestedBounds: bounds,
      cropBounds: bounds,
      canonicalBounds: bounds,
      generationBounds
    });
    const landmass = this.landmass.materialize(bounds);
    const fields = Object.freeze(Object.fromEntries(this.fields.names.map(name => [name, this.fields.materialize(name, bounds)])));
    const biome = this.biomeArchitecture.materialize(bounds);
    const generated = this._finalValue(invocation);
    const algorithm = cropTypedValue(generated.algorithm, bounds, { path: "$geography.algorithm.crop" });
    const value = cropTypedValue(generated.value, bounds, { path: "$geography.value.crop" });
    const pipelines = Object.freeze(Object.fromEntries(Object.entries(generated.pipelines).map(([pipelineId, result]) => [
      pipelineId,
      cropPipelineResult(result, bounds, `$geography.pipelines.${pipelineId}.crop`)
    ])));
    const pipeline = generated.pipeline ? pipelines[generated.pipeline.id] || cropPipelineResult(generated.pipeline, bounds, "$geography.pipeline.crop") : null;
    const trace = Object.freeze({
      ...generated.trace,
      stages: FOUNDATIONAL_GEOGRAPHY_STAGE_ORDER,
      pipelineUsage: generated.pipelineUsage
    });
    return Object.freeze({
      id: this.id,
      bounds,
      stageOrder: FOUNDATIONAL_GEOGRAPHY_STAGE_ORDER,
      landmass,
      fields,
      biome,
      algorithm,
      pipeline,
      pipelines,
      pipelineUsage: generated.pipelineUsage,
      trace,
      value
    });
  }

  generate(invocation = {}) {
    if (!invocation || Object.keys(invocation).length === 0) return this.materialize(this.bounds).value;
    return this._finalValue(invocation).value;
  }

  createFixedMap(options = {}) {
    const bounds = normalizeWorldgen45Bounds(options.bounds || this.bounds, "$fixedGeography.bounds");
    const regionBounds = normalizeWorldgen45Bounds(options.regionBounds || this.bounds, "$fixedGeography.regionBounds");
    return createFixedGeographyMap({
      ...options,
      bounds,
      regionBounds,
      worldSeed: this.worldSeed,
      regionId: this.regionId,
      pipelineId: this.pipeline.id,
      definitionHash: this.definitionHash,
      canonicalStrategy: options.canonicalStrategy ?? this.pipeline.canonicalStrategy,
      environmentalFieldHash: this.fields.definitionHash,
      windowSize: options.windowSize ?? this.windowSize,
      halo: Math.max(this.effectiveHalo, normalizeFoundationalHalo(options.halo ?? this.effectiveHalo, "$fixedGeography.halo")),
      algorithmMode: options.algorithmMode ?? this.algorithmMode,
      valueType: "tile-map",
      generate: invocation => this._finalValue(invocation).value
    });
  }

  createChunkedMap(options = {}) {
    const regionBounds = normalizeWorldgen45Bounds(options.regionBounds || options.bounds || this.bounds, "$chunkedGeography.regionBounds");
    return createChunkedGeographyMap({
      ...options,
      regionBounds,
      worldSeed: this.worldSeed,
      regionId: this.regionId,
      pipelineId: this.pipeline.id,
      definitionHash: this.definitionHash,
      canonicalStrategy: options.canonicalStrategy ?? this.pipeline.canonicalStrategy,
      environmentalFieldHash: this.fields.definitionHash,
      windowSize: options.windowSize ?? this.windowSize,
      halo: Math.max(this.effectiveHalo, normalizeFoundationalHalo(options.halo ?? this.effectiveHalo, "$chunkedGeography.halo")),
      algorithmMode: options.algorithmMode ?? this.algorithmMode,
      valueType: "tile-map",
      generate: invocation => this._finalValue(invocation).value
    });
  }

  createMap(mode, options = {}) {
    if (mode === "fixed") return this.createFixedMap(options);
    if (mode === "chunked") return this.createChunkedMap(options);
    throw new Error(`E0 geography backendが不正です: ${String(mode)}`);
  }

  getFixedMap(options = {}) {
    return this.createFixedMap(options);
  }

  getChunkedMap(options = {}) {
    return this.createChunkedMap(options);
  }
}

export function createFoundationalGeographyPlan(options = {}) {
  return new FoundationalGeographyPlan(options);
}

export const createE0GeographyPlan = createFoundationalGeographyPlan;
export const createWorldgen45FoundationalSlice = createFoundationalGeographyPlan;
