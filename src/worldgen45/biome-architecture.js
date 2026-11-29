import { hashText32, stableStringify } from "../mods3/hash.js";
import { normalizeWorldgen45Bounds } from "./canonical-window.js";
import { createTypedValue } from "./types.js";

export const FOUNDATIONAL_BIOME_ARCHITECTURE_STRATEGY = "climate-grid";
export const E0_BIOME_ARCHITECTURE_STRATEGY = FOUNDATIONAL_BIOME_ARCHITECTURE_STRATEGY;
export const FOUNDATIONAL_BIOME_IDS = Object.freeze(["water", "temperate", "arid"]);

function definitionHash(definition) {
  return `e0-${hashText32(stableStringify(definition)).toString(16).padStart(8, "0")}`;
}

function pipelineReference(value, path) {
  if (value === undefined || value === null) return null;
  const resource = typeof value === "string" ? value : value?.resource;
  if (typeof resource !== "string" || !resource.length) throw new Error(`${path}にはalgorithmPipeline resourceが必要です`);
  return Object.freeze({ type: "algorithmPipeline", resource });
}

export class FoundationalBiomeArchitecture {
  constructor({ landmass, fields, pipelineId = "e0-climate-pipeline", pipelineReferences = {}, id = "climate-grid" } = {}) {
    if (!landmass || typeof landmass.isLand !== "function") throw new Error("Biome Architectureにはlandmassが必要です");
    if (!fields || typeof fields.sample !== "function") throw new Error("Biome Architectureにはenvironmental fieldsが必要です");
    this.id = String(id);
    this.strategy = FOUNDATIONAL_BIOME_ARCHITECTURE_STRATEGY;
    this.pipelineId = pipelineId === null ? null : String(pipelineId);
    this.landmass = landmass;
    this.fields = fields;
    const defaultReference = pipelineReference(this.pipelineId, "$biomeArchitecture.pipelineId");
    const references = {
      water: null,
      temperate: pipelineReferences?.temperate === undefined ? defaultReference : pipelineReferences.temperate,
      arid: pipelineReferences?.arid === undefined ? defaultReference : pipelineReferences.arid
    };
    this.pipelineReferences = Object.freeze(Object.fromEntries(
      Object.entries(references).map(([biomeId, reference]) => [biomeId, pipelineReference(reference, `$biomeArchitecture.pipelineReferences.${biomeId}`)])
    ));
    this.archetypes = Object.freeze([
      Object.freeze({ id: "water", index: 0, biome: "water", pipeline: this.pipelineReferences.water, priority: 100 }),
      Object.freeze({ id: "temperate", index: 1, biome: "temperate", pipeline: this.pipelineReferences.temperate, priority: 10 }),
      Object.freeze({ id: "arid", index: 2, biome: "arid", pipeline: this.pipelineReferences.arid, priority: 5 })
    ]);
    this.definition = Object.freeze({
      id: this.id,
      strategy: this.strategy,
      fields: Object.freeze([
        Object.freeze({ type: "environmentalField", resource: "elevation" }),
        Object.freeze({ type: "environmentalField", resource: "temperature" }),
        Object.freeze({ type: "environmentalField", resource: "moisture" })
      ]),
      archetypes: this.archetypes
    });
    this.definitionHash = definitionHash(this.definition);
    Object.freeze(this);
  }

  pipelineForBiome(value) {
    const id = typeof value === "string" ? value : value?.id || value?.biome;
    const archetype = this.archetypes.find(candidate => candidate.id === id || candidate.biome === id);
    if (!archetype) throw new Error(`未登録のBiome archetypeです: ${String(id)}`);
    return archetype.pipeline;
  }

  assign(x, y) {
    if (!this.landmass.isLand(x, y)) {
      const pipeline = this.pipelineForBiome("water");
      return Object.freeze({ id: "water", index: 0, biome: "water", pipelineId: pipeline?.resource ?? null, pipelineReference: pipeline, pipeline });
    }
    const temperature = this.fields.sample("temperature", x, y);
    const moisture = this.fields.sample("moisture", x, y);
    const elevation = this.fields.sample("elevation", x, y);
    if (moisture < 0.31 || (temperature > 0.73 && moisture < 0.46)) {
      const pipeline = this.pipelineForBiome("arid");
      return Object.freeze({ id: "arid", index: 2, biome: "arid", pipelineId: pipeline?.resource ?? null, pipelineReference: pipeline, pipeline, elevation, temperature, moisture });
    }
    const pipeline = this.pipelineForBiome("temperate");
    return Object.freeze({ id: "temperate", index: 1, biome: "temperate", pipelineId: pipeline?.resource ?? null, pipelineReference: pipeline, pipeline, elevation, temperature, moisture });
  }

  materialize(boundsValue) {
    const bounds = normalizeWorldgen45Bounds(boundsValue, "$biomeArchitecture.bounds");
    const data = new Uint8Array(bounds.width * bounds.height);
    for (let y = 0; y < bounds.height; y++) for (let x = 0; x < bounds.width; x++) {
      data[y * bounds.width + x] = this.assign(bounds.x + x, bounds.y + y).index;
    }
    return createTypedValue("categorical-field", {
      bounds,
      width: bounds.width,
      height: bounds.height,
      data,
      strategy: this.strategy,
      biomeIds: FOUNDATIONAL_BIOME_IDS
    });
  }

  generate(invocation = {}) {
    return this.materialize(invocation.generationBounds || invocation.bounds);
  }
}

export function createFoundationalBiomeArchitecture(options = {}) {
  return new FoundationalBiomeArchitecture(options);
}

export const createBiomeArchitecture = createFoundationalBiomeArchitecture;

// The historical E0 exports above remain the compatibility surface. Gate I's
// formal execution layer is intentionally re-exported under explicit names so
// raw E0 architecture and executable formal architecture cannot be confused.
export * from "./biome-architecture-gate-i.js";
