import { hashText32, stableStringify } from "../mods3/hash.js";
import { normalizeWorldgen45Bounds } from "./canonical-window.js";
import { clamp01, fractalNoise2d } from "./procedural-noise.js";
import { createTypedValue } from "./types.js";

export const FOUNDATIONAL_ENVIRONMENTAL_FIELD_KINDS = Object.freeze([
  "elevation",
  "temperature",
  "moisture"
]);
export const E0_ENVIRONMENTAL_FIELD_KINDS = FOUNDATIONAL_ENVIRONMENTAL_FIELD_KINDS;

function uint32(value) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.floor(number) >>> 0 : 0;
}

function coordinate(value, path) {
  const number = Number(value);
  if (!Number.isFinite(number)) throw new Error(`${path}は有限の座標が必要です`);
  return Math.floor(number);
}

function fieldHash(definitions) {
  return `e0-${hashText32(stableStringify(definitions)).toString(16).padStart(8, "0")}`;
}

function fieldNoise(seed, name, x, y) {
  return fractalNoise2d(seed, x, y, {
    octaves: 3,
    frequency: 0.018,
    lacunarity: 2,
    gain: 0.55,
    salt: `e0-field-${name}`
  });
}

export class FoundationalEnvironmentalFields {
  constructor({ worldSeed = 0, landmass, bounds } = {}) {
    if (!landmass || typeof landmass.isLand !== "function") throw new Error("Foundational Environmental Fieldsにはlandmassが必要です");
    this.worldSeed = uint32(worldSeed);
    this.landmass = landmass;
    this.bounds = bounds === undefined ? null : normalizeWorldgen45Bounds(bounds, "$fields.bounds");
    this.names = FOUNDATIONAL_ENVIRONMENTAL_FIELD_KINDS;
    this.definitions = Object.freeze(Object.fromEntries(this.names.map(name => [name, Object.freeze({
      id: name,
      kind: name,
      sampler: "global-coordinate",
      scale: name === "temperature" ? 0.002 : 0.018,
      ...(this.bounds ? { bounds: this.bounds } : {})
    })])));
    this.definitionHash = fieldHash(this.definitions);
    Object.freeze(this);
  }

  has(name) {
    return this.names.includes(name);
  }

  sample(name, xValue, yValue) {
    if (!this.has(name)) throw new Error(`未登録のenvironmental fieldです: ${String(name)}`);
    const x = coordinate(xValue, "$x");
    const y = coordinate(yValue, "$y");
    const land = this.landmass.isLand(x, y);
    if (name === "elevation") {
      const noise = fieldNoise(this.worldSeed, name, x, y);
      return land ? clamp01(0.22 + noise * 0.78) : clamp01(noise * 0.16);
    }
    if (name === "temperature") {
      const latitude = 0.5 - Math.max(-0.42, Math.min(0.42, y / 512));
      return clamp01(latitude + (fieldNoise(this.worldSeed, name, x, y) - 0.5) * 0.3);
    }
    const elevation = this.sample("elevation", x, y);
    const waterBonus = land ? 0 : 0.22;
    return clamp01(0.18 + fieldNoise(this.worldSeed, name, x, y) * 0.62 + waterBonus - elevation * 0.12);
  }

  sampleAll(x, y) {
    return Object.freeze(Object.fromEntries(this.names.map(name => [name, this.sample(name, x, y)])));
  }

  materialize(name, boundsValue = this.bounds) {
    if (!this.has(name)) throw new Error(`未登録のenvironmental fieldです: ${String(name)}`);
    const bounds = normalizeWorldgen45Bounds(boundsValue, `$fields.${name}.bounds`);
    const data = new Float32Array(bounds.width * bounds.height);
    for (let y = 0; y < bounds.height; y++) for (let x = 0; x < bounds.width; x++) {
      data[y * bounds.width + x] = this.sample(name, bounds.x + x, bounds.y + y);
    }
    return createTypedValue("scalar-field", {
      bounds,
      width: bounds.width,
      height: bounds.height,
      data,
      field: name,
      sampler: "global-coordinate"
    });
  }

  generate(name, invocation = {}) {
    return this.materialize(name, invocation.generationBounds || invocation.bounds || this.bounds);
  }
}

export function createFoundationalEnvironmentalFields(options = {}) {
  return new FoundationalEnvironmentalFields(options);
}

export const createEnvironmentalFields = createFoundationalEnvironmentalFields;

export * from "./environmental-field-operators.js";
