import {
  ENVIRONMENTAL_FIELD_KINDS,
  ENVIRONMENTAL_FIELD_BUILTIN_DEPENDENCY_CONTRACTS,
  ENVIRONMENTAL_FIELD_BUILTIN_SPATIAL_CONTRACTS,
  ENVIRONMENTAL_FIELD_BUILTIN_SPATIAL_CHANNEL_OCTAVES,
  ENVIRONMENTAL_FIELD_DEFAULT_SCALES,
  ENVIRONMENTAL_FIELD_OPERATOR_KINDS,
  ENVIRONMENTAL_FIELD_SAMPLER_KINDS,
  MOD3_LIMITS
} from "../mods3/constants.js";
import { combineSeed, hashText32, stableStringify } from "../mods3/hash.js";
import {
  boundsContains,
  normalizeWorldgen45Bounds,
  sameBounds
} from "./canonical-window.js";
import { createChunkedGeographyMap } from "./chunked-geography-map.js";
import { createFixedGeographyMap } from "./fixed-geography-map.js";
import { createMacroLandmass } from "./macro-landmass.js";
import { clamp01, fractalNoise2d, valueNoise2d, noiseFunctions, normalizeNoiseABI, createLegacyFractalRasterSampler } from "./procedural-noise.js";
import { createTypedValue } from "./types.js";

export {
  ENVIRONMENTAL_FIELD_KINDS,
  ENVIRONMENTAL_FIELD_BUILTIN_DEPENDENCY_CONTRACTS,
  ENVIRONMENTAL_FIELD_BUILTIN_SPATIAL_CONTRACTS,
  ENVIRONMENTAL_FIELD_OPERATOR_KINDS,
  ENVIRONMENTAL_FIELD_SAMPLER_KINDS
};

const DEFAULT_BOUNDS = Object.freeze({ x: -64, y: -64, width: 128, height: 128 });
const FIELD_ID = /^(?:[a-z0-9][a-z0-9_-]{0,63}:)?[a-z0-9][a-z0-9_-]{0,63}$/;
const RESOURCE_ID = /^(?:[a-z0-9][a-z0-9_-]{0,63}:)?[a-z0-9][a-z0-9_-]{0,63}$/;
const SCALAR_TYPES = Object.freeze(["environmentalField"]);
const EXTERNAL_TYPES = Object.freeze(["environmentalField", "macroLandmass"]);
const COMMUTATIVE_OPERATORS = new Set(["builtin", "add", "multiply", "min", "max"]);
const BUILTIN_MACRO_KINDS = new Set(["elevation", "continentality", "moisture", "water-table"]);
const SCALE_AWARE_OPERATORS = new Set(["builtin", "noise"]);
const SCALE_RATIO_MIN = 0.0625;
const SCALE_RATIO_MAX = 64;
const EFFECTIVE_FREQUENCY_MIN = 0.0001;
const EFFECTIVE_FREQUENCY_MAX = 1;
const BUILTIN_SPATIAL_FREQUENCIES = Object.freeze({ broad: 0.009, detail: 0.07 });

function finite(value, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function finite01(value, fallback = 0.5) {
  const number = Number(value);
  return Number.isFinite(number) ? clamp01(number) : fallback;
}

function integerCoordinate(value, path) {
  const number = Number(value);
  if (!Number.isFinite(number)) throw new Error(`${path}は有限の座標が必要です`);
  return Math.floor(number);
}

function uint32(value) {
  return Math.floor(finite(value, 0)) >>> 0;
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value)
    && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
}

function hasOwn(value, key) {
  return Object.prototype.hasOwnProperty.call(value, key);
}

function cloneLiteral(value, path) {
  if (["number", "boolean", "string"].includes(typeof value)) {
    if (typeof value === "number" && !Number.isFinite(value)) throw new Error(`${path}は有限の数値が必要です`);
    if (typeof value === "string" && value.length > 240) throw new Error(`${path}は240文字以下にしてください`);
    return value;
  }
  if (!Array.isArray(value) || value.length > 64) throw new Error(`${path}は安全なscalar値が必要です`);
  return Object.freeze(value.map((item, index) => cloneLiteral(item, `${path}[${index}]`)));
}

function normalizeSafeParams(value, path) {
  if (value === undefined) return Object.freeze({});
  if (!isPlainObject(value) || Object.keys(value).length > 64) throw new Error(`${path}は64件以下の安全なparams objectが必要です`);
  return Object.freeze(Object.fromEntries(Object.keys(value).sort().map(key => [key, cloneLiteral(value[key], `${path}.${key}`)])));
}

function normalizeId(value, path, expression = FIELD_ID) {
  const id = String(value ?? "");
  if (!expression.test(id)) throw new Error(`${path}は安全なresource idが必要です: ${id}`);
  return id;
}

function localId(value) {
  return String(value).split(":").pop();
}

function hashValue(prefix, value) {
  return `${prefix}-${hashText32(stableStringify(value)).toString(16).padStart(8, "0")}`;
}

function normalizedBounds(value, fallback, path = "$bounds") {
  return normalizeWorldgen45Bounds(value ?? fallback, path);
}

function normalizeInput(value, path, defaultType = "environmentalField") {
  if (typeof value === "string") {
    return Object.freeze({ type: defaultType, resource: normalizeId(value, `${path}.resource`, RESOURCE_ID) });
  }
  if (!isPlainObject(value)) throw new Error(`${path}にはtyped resource参照が必要です`);
  const type = String(value.type ?? "");
  if (!EXTERNAL_TYPES.includes(type)) throw new Error(`${path}.typeはenvironmentalFieldまたはmacroLandmassである必要があります`);
  return Object.freeze({
    type,
    resource: normalizeId(value.resource, `${path}.resource`, RESOURCE_ID)
  });
}

function normalizeInputs(value, path) {
  if (value === undefined) return Object.freeze([]);
  if (!Array.isArray(value) || value.length > MOD3_LIMITS.worldgen45.references) throw new Error(`${path}は${MOD3_LIMITS.worldgen45.references}件以下の配列が必要です`);
  return Object.freeze(value.map((entry, index) => normalizeInput(entry, `${path}[${index}]`)));
}

function canonicalOperator(value, path) {
  const kind = String(value ?? "");
  if (!ENVIRONMENTAL_FIELD_SAMPLER_KINDS.includes(kind)) throw new Error(`${path}は安全なenvironmental field samplerではありません: ${kind}`);
  if (kind === "global-coordinate" || kind === "derived") return "builtin";
  return kind;
}

function operatorParams(operator, value, path) {
  const params = normalizeSafeParams(value, path);
  const allowed = {
    builtin: [],
    constant: ["value"],
    noise: ["frequency", "octaves", "lacunarity", "gain", "salt"],
    add: [],
    subtract: [],
    multiply: [],
    min: [],
    max: [],
    blend: ["weight"],
    remap: ["inMin", "inMax", "outMin", "outMax"],
    clamp: ["min", "max"],
    invert: []
  }[operator];
  if (!allowed) throw new Error(`未対応のenvironmental field operatorです: ${operator}`);
  for (const key of Object.keys(params)) if (!allowed.includes(key)) throw new Error(`${path}.${key}は${operator} operatorでは使用できません`);
  const result = { ...params };
  if (operator === "constant") {
    if (result.value === undefined) throw new Error(`${path}.valueが必要です`);
    if (!Number.isFinite(Number(result.value)) || Number(result.value) < 0 || Number(result.value) > 1) throw new Error(`${path}.valueは0〜1の有限値が必要です`);
    result.value = Number(result.value);
  }
  if (operator === "noise") {
    if (result.frequency !== undefined && (!(Number(result.frequency) > 0) || Number(result.frequency) > 1)) throw new Error(`${path}.frequencyが範囲外です`);
    if (result.octaves !== undefined && (!Number.isInteger(Number(result.octaves)) || Number(result.octaves) < 1 || Number(result.octaves) > 8)) throw new Error(`${path}.octavesが範囲外です`);
    if (result.lacunarity !== undefined && (!(Number(result.lacunarity) > 1) || Number(result.lacunarity) > 8)) throw new Error(`${path}.lacunarityが範囲外です`);
    if (result.gain !== undefined && (Number(result.gain) < 0 || Number(result.gain) > 1)) throw new Error(`${path}.gainが範囲外です`);
    result.frequency = result.frequency === undefined ? 0.035 : Number(result.frequency);
    result.octaves = result.octaves === undefined ? 4 : Number(result.octaves);
    result.lacunarity = result.lacunarity === undefined ? 2 : Number(result.lacunarity);
    result.gain = result.gain === undefined ? 0.5 : Number(result.gain);
    result.salt = result.salt === undefined ? "environmental-field" : String(result.salt);
  }
  if (operator === "blend") {
    if (result.weight !== undefined && (Number(result.weight) < 0 || Number(result.weight) > 1)) throw new Error(`${path}.weightが範囲外です`);
    result.weight = result.weight === undefined ? 0.5 : Number(result.weight);
  }
  if (operator === "remap") {
    result.inMin = result.inMin === undefined ? 0 : Number(result.inMin);
    result.inMax = result.inMax === undefined ? 1 : Number(result.inMax);
    result.outMin = result.outMin === undefined ? 0 : Number(result.outMin);
    result.outMax = result.outMax === undefined ? 1 : Number(result.outMax);
    if (![result.inMin, result.inMax, result.outMin, result.outMax].every(number => Number.isFinite(number))) throw new Error(`${path}のremap paramsは有限値が必要です`);
    if (result.inMax <= result.inMin) throw new Error(`${path}.inMaxはinMinより大きい値が必要です`);
    if (result.outMax < result.outMin) throw new Error(`${path}.outMaxはoutMin以上が必要です`);
  }
  if (operator === "clamp") {
    result.min = result.min === undefined ? 0 : Number(result.min);
    result.max = result.max === undefined ? 1 : Number(result.max);
    if (![result.min, result.max].every(number => Number.isFinite(number))) throw new Error(`${path}のclamp paramsは有限値が必要です`);
    if (result.max < result.min) throw new Error(`${path}.maxはmin以上の値が必要です`);
  }
  return Object.freeze(Object.fromEntries(Object.keys(result).sort().map(key => [key, result[key]])));
}

function normalizeSampler(value, path) {
  if (typeof value === "string") {
    const operator = canonicalOperator(value, path);
    return Object.freeze({ declaredKind: value, operator, inputs: Object.freeze([]), params: operatorParams(operator, {}, `${path}.params`) });
  }
  if (value === undefined) return Object.freeze({ declaredKind: "builtin", operator: "builtin", inputs: Object.freeze([]), params: Object.freeze({}) });
  if (!isPlainObject(value)) throw new Error(`${path}にはsampler objectが必要です`);
  const declaredKind = String(value.kind ?? "");
  const operator = canonicalOperator(declaredKind, `${path}.kind`);
  return Object.freeze({
    declaredKind,
    operator,
    inputs: normalizeInputs(value.inputs, `${path}.inputs`),
    params: operatorParams(operator, value.params, `${path}.params`)
  });
}

function canonicalScaleOperator(value) {
  const operator = String(value ?? "");
  return operator === "global-coordinate" || operator === "derived" ? "builtin" : operator;
}

function boundedEffectiveFrequency(baseFrequency, effectiveScaleRatio) {
  return Math.max(
    EFFECTIVE_FREQUENCY_MIN,
    Math.min(EFFECTIVE_FREQUENCY_MAX, Number(baseFrequency) * effectiveScaleRatio)
  );
}

export function canonicalEnvironmentalFieldScale(kindValue, operatorValue, declaredScaleValue, params = {}) {
  const kind = String(kindValue ?? "");
  if (!ENVIRONMENTAL_FIELD_KINDS.includes(kind)) throw new Error(`正式environmental field kindではありません: ${kind}`);
  const operator = canonicalScaleOperator(operatorValue);
  if (!ENVIRONMENTAL_FIELD_OPERATOR_KINDS.includes(operator)) throw new Error(`未対応のenvironmental field operatorです: ${operator}`);
  const referenceScale = ENVIRONMENTAL_FIELD_DEFAULT_SCALES[kind];
  const declaredScale = Number(declaredScaleValue);
  if (!Number.isFinite(declaredScale) || declaredScale <= 0) throw new Error("declared scaleは正の有限値が必要です");
  const effectiveScaleRatio = Math.max(SCALE_RATIO_MIN, Math.min(SCALE_RATIO_MAX, declaredScale / referenceScale));
  const noiseFrequency = Number(params?.frequency ?? 0.035);
  if (operator === "noise" && (!Number.isFinite(noiseFrequency) || noiseFrequency <= 0 || noiseFrequency > 1)) {
    throw new Error("noise frequencyは0より大きく1以下の有限値が必要です");
  }
  const effectiveSpatialParameters = operator === "builtin"
    ? Object.freeze(Object.fromEntries(
      ENVIRONMENTAL_FIELD_BUILTIN_SPATIAL_CONTRACTS[kind].usedSpatialChannels.map(channel => [
        `${channel}Frequency`,
        boundedEffectiveFrequency(BUILTIN_SPATIAL_FREQUENCIES[channel], effectiveScaleRatio)
      ])
    ))
    : operator === "noise"
      ? Object.freeze({
        frequency: boundedEffectiveFrequency(noiseFrequency, effectiveScaleRatio)
      })
      : Object.freeze({});
  return Object.freeze({
    kind,
    operator,
    declaredScale,
    effectiveScale: referenceScale * effectiveScaleRatio,
    effectiveScaleRatio,
    effectiveSpatialParameters
  });
}

function canonicalInputReferences(operator, references) {
  const normalized = references.map(reference => ({ type: reference.type, resource: reference.resource }));
  if (!COMMUTATIVE_OPERATORS.has(operator)) return Object.freeze(normalized);
  return Object.freeze(normalized.sort((left, right) => `${left.type}:${left.resource}`.localeCompare(`${right.type}:${right.resource}`)));
}

function typedReference(type, resource) {
  return Object.freeze({ type, resource });
}

function defaultDefinitions(bounds, landmassResource) {
  const field = kind => typedReference("environmentalField", kind);
  const macro = typedReference("macroLandmass", landmassResource);
  const inputs = (...values) => Object.freeze(values);
  const definition = (kind, dependencies = [], external = false) => ({
    id: kind,
    kind,
    bounds,
    scale: kind === "temperature" ? 0.002 : 0.018,
    sampler: {
      kind: "builtin",
      inputs: inputs(...dependencies, ...(external ? [macro] : []))
    }
  });
  return Object.freeze([
    definition("elevation", [], true),
    definition("temperature", [field("elevation")]),
    definition("moisture", [field("elevation"), field("temperature"), field("continentality")], true),
    definition("rainfall", [field("moisture"), field("temperature"), field("elevation"), field("continentality")]),
    definition("continentality", [], true),
    definition("roughness", [field("elevation")]),
    definition("geology", [field("elevation"), field("continentality")]),
    definition("fertility", [field("temperature"), field("moisture"), field("rainfall"), field("water-table"), field("geology"), field("roughness"), field("disturbance")]),
    definition("water-table", [field("moisture"), field("rainfall"), field("continentality")], true),
    definition("disturbance", [field("roughness"), field("geology"), field("moisture"), field("temperature")])
  ]);
}

function definitionEntries(value) {
  if (value instanceof Map) return [...value.entries()].map(([id, definition]) => ({ ...(definition || {}), id: definition?.id ?? id }));
  if (Array.isArray(value)) return value;
  if (isPlainObject(value)) {
    if (value.kind !== undefined || value.bounds !== undefined || value.sampler !== undefined || value.id !== undefined) return [value];
    return Object.entries(value).map(([id, definition]) => ({ ...(definition || {}), id: definition?.id ?? id }));
  }
  return [];
}

function normalizeDefinition(source, fallbackBounds, index) {
  if (!isPlainObject(source)) throw new Error(`definitions[${index}]にはobjectが必要です`);
  const id = normalizeId(source.id ?? source.kind, `definitions[${index}].id`);
  const kind = String(source.kind ?? "");
  if (!ENVIRONMENTAL_FIELD_KINDS.includes(kind)) throw new Error(`definitions[${index}].kindは正式10種のいずれかが必要です: ${kind}`);
  if (hasOwn(source, "params")) throw new Error(`definitions[${index}].paramsはformal environmental fieldでは使用できません。sampler.paramsを使用してください`);
  const bounds = normalizedBounds(source.bounds, fallbackBounds, `definitions[${index}].bounds`);
  const hasRootInputs = hasOwn(source, "inputs");
  const sampler = normalizeSampler(source.sampler, `definitions[${index}].sampler`);
  const hasSamplerInputs = isPlainObject(source.sampler) && hasOwn(source.sampler, "inputs");
  if (hasRootInputs && hasSamplerInputs) {
    throw new Error(`definitions[${index}]ではresource.inputsとsampler.inputsを同時に指定できません`);
  }
  const rootInputs = hasRootInputs ? normalizeInputs(source.inputs, `definitions[${index}].inputs`) : Object.freeze([]);
  const inputRefs = hasSamplerInputs ? sampler.inputs : rootInputs;
  const effectiveInputs = canonicalInputReferences(sampler.operator, inputRefs);
  const defaultScale = ENVIRONMENTAL_FIELD_DEFAULT_SCALES[kind];
  const scale = Number(source.scale ?? defaultScale);
  if (!Number.isFinite(scale) || scale <= 0) throw new Error(`definitions[${index}].scaleは正の有限値が必要です`);
  if (!SCALE_AWARE_OPERATORS.has(sampler.operator) && scale !== defaultScale) {
    throw new Error(`definitions[${index}].scaleは${sampler.operator} operatorではkind=${kind}の既定値${defaultScale}から変更できません`);
  }
  const scaleSemantics = canonicalEnvironmentalFieldScale(kind, sampler.operator, scale, sampler.params);
  const effectiveOperatorParams = sampler.operator === "noise"
    ? Object.freeze({ ...sampler.params, frequency: scaleSemantics.effectiveSpatialParameters.frequency })
    : sampler.params;
  const noiseABI = normalizeNoiseABI(source.noiseABI);
  const definitionIdentity = {
    ...(noiseABI === undefined ? {} : { noiseABI }),
    resourceIdentity: String(source.resourceIdentity ?? id),
    kind,
    bounds,
    operator: sampler.operator,
    operatorParams: effectiveOperatorParams,
    effectiveSpatialParameters: scaleSemantics.effectiveSpatialParameters,
    effectiveInputReferences: effectiveInputs,
    boundsSemantics: "global-coordinate"
  };
  const fieldDefinitionHash = hashValue("field-definition", definitionIdentity);
  return Object.freeze({
    resourceIdentity: definitionIdentity.resourceIdentity,
    ...(noiseABI === undefined ? {} : { noiseABI }),
    kind,
    bounds,
    scale,
    declaredScale: scale,
    effectiveScale: scaleSemantics.effectiveScale,
    effectiveScaleRatio: scaleSemantics.effectiveScaleRatio,
    effectiveSpatialParameters: scaleSemantics.effectiveSpatialParameters,
    operator: sampler.operator,
    operatorParams: sampler.params,
    effectiveOperatorParams,
    effectiveInputReferences: effectiveInputs,
    boundsSemantics: "global-coordinate",
    id,
    localId: String(source.localId ?? localId(id)),
    sampler: Object.freeze({
      declaredKind: sampler.declaredKind,
      operator: sampler.operator,
      inputs: sampler.inputs,
      params: sampler.params
    }),
    rootInputs,
    inputRefs,
    effectiveInputReferences: effectiveInputs,
    packId: source.packId ?? null,
    packFeatures: Object.freeze([...(source.packFeatures || [])]),
    resourceDefinitionHash: source.definitionHash ?? null,
    fieldDefinitionHash
  });
}

function coordinateBounds(bounds, x, y) {
  return x >= bounds.x && y >= bounds.y && x < bounds.x + bounds.width && y < bounds.y + bounds.height;
}

function pointInBounds(bounds, x, y) {
  return coordinateBounds(bounds, x, y);
}

function clampCoordinate(bounds, x, y) {
  return {
    x: Math.max(bounds.x, Math.min(bounds.x + bounds.width - 1, x)),
    y: Math.max(bounds.y, Math.min(bounds.y + bounds.height - 1, y))
  };
}

function firstExternal(samples) {
  const external = samples.find(sample => sample);
  if (!external) throw new Error("builtin environmental fieldにrequired macroLandmass dependencyがありません");
  return external;
}

function requiredFieldValue(node, values, kind) {
  const matches = node.dependencies.filter(dependency => dependency.kind === kind);
  if (matches.length !== 1) throw new Error(`builtin ${node.kind}にrequired ${kind} dependencyがありません`);
  const value = values.get(matches[0].id);
  if (!Number.isFinite(Number(value))) throw new Error(`builtin ${node.kind}の${kind} dependency valueが不正です`);
  return finite01(value);
}

// Each field samples the same namespace at thousands of coordinates. Bind only
// the invariant seed derivation; every coordinate/octave/parameter is still
// evaluated and counted normally. Weak keys retain no graph or raster.
const fieldNoiseSeeds = new WeakMap();
function fieldNoiseSeed(seed, node) {
  let cached = fieldNoiseSeeds.get(node);
  if (!cached || cached.worldSeed !== seed || cached.kind !== node.kind || cached.id !== node.id || cached.noiseABI !== node.noiseABI) {
    cached = { worldSeed: seed, kind: node.kind, id: node.id, noiseABI: node.noiseABI,
      value: combineSeed(seed, node.kind, node.id), fractal: noiseFunctions(node.noiseABI).fractalNoise2d };
    fieldNoiseSeeds.set(node, cached);
  }
  return cached;
}

function noise(seed, node, x, y, salt, params = {}, evaluator) {
  const rasterNoise = node.noiseABI === undefined ? evaluator.rasterNoise : null;
  let byChannel = rasterNoise?.get(node);
  const cached = byChannel?.get(salt);
  if (cached) return finite01(cached(x, y));
  const baseFrequency = params.frequency ?? 0.018;
  const namespace = fieldNoiseSeed(seed, node);
  const options = {
    octaves: params.octaves ?? 3,
    frequency: baseFrequency,
    lacunarity: params.lacunarity ?? 2,
    gain: params.gain ?? 0.55,
    salt: `${salt}:${params.salt ?? "formal"}`
  };
  if (rasterNoise) {
    if (!byChannel) {
      byChannel = new Map();
      rasterNoise.set(node, byChannel);
    }
    const sample = createLegacyFractalRasterSampler(namespace.value, options);
    byChannel.set(salt, sample);
    return finite01(sample(x, y));
  }
  return finite01(namespace.fractal(namespace.value, x, y, options));
}

function builtinNoise(seed, node, x, y, channel, evaluator) {
  const usedChannels = ENVIRONMENTAL_FIELD_BUILTIN_SPATIAL_CONTRACTS[node.kind].usedSpatialChannels;
  if (!usedChannels.includes(channel)) return 0;
  const frequency = node.effectiveSpatialParameters[`${channel}Frequency`];
  if (!Number.isFinite(frequency)) throw new Error(`builtin ${node.kind}の${channel} frequencyが解決できません`);
  return noise(seed, node, x, y, `builtin-${channel}`, {
    frequency,
    octaves: ENVIRONMENTAL_FIELD_BUILTIN_SPATIAL_CHANNEL_OCTAVES[channel],
    gain: channel === "broad" ? 0.55 : 0.5
  }, evaluator);
}

function evaluateBuiltin(graph, node, values, externalSamples, x, y, evaluator) {
  const external = BUILTIN_MACRO_KINDS.has(node.kind) ? firstExternal(externalSamples) : null;
  const land = external ? Boolean(external.land ?? (external.water !== undefined ? !external.water : true)) : true;
  const coastDistance = external ? finite(external.coastDistance, 0) : 0;
  const interiorDistance = external ? finite(external.interiorDistance, 0) : 0;
  const macroElevation = external ? finite01(external.elevationBasis, 0.5) : 0.5;
  const broadNoise = builtinNoise(graph.worldSeed, node, x, y, "broad", evaluator);
  const detailNoise = builtinNoise(graph.worldSeed, node, x, y, "detail", evaluator);
  const distanceScale = Math.max(4, Math.max(node.bounds.width, node.bounds.height) * 0.2);
  const coastProximity = land ? finite01(1 - interiorDistance / distanceScale, 0.5) : 1;
  const temperatureLatitude = finite01(0.5 - y / 512);

  if (node.kind === "elevation") return finite01(land ? 0.14 + macroElevation * 0.64 + detailNoise * 0.22 : macroElevation * 0.08 + detailNoise * 0.12);
  if (node.kind === "temperature") {
    const elevation = requiredFieldValue(node, values, "elevation");
    return finite01(temperatureLatitude * 0.82 + (1 - elevation) * 0.08 + broadNoise * 0.1);
  }
  if (node.kind === "continentality") return finite01(land ? 0.1 + interiorDistance / distanceScale * 0.84 + broadNoise * 0.06 : coastDistance / distanceScale * 0.03);
  if (node.kind === "roughness") {
    const elevation = requiredFieldValue(node, values, "elevation");
    const elevationDependency = node.dependencies.find(dependency => dependency.kind === "elevation");
    const neighbors = [-1, 1].flatMap(offset => [
      evaluator.sampleDependency(node, elevationDependency, x + offset, y),
      evaluator.sampleDependency(node, elevationDependency, x, y + offset)
    ]);
    const gradient = neighbors.reduce((sum, value) => sum + Math.abs(elevation - finite01(value, elevation)), 0) / Math.max(1, neighbors.length);
    return finite01(gradient * 3.8 * 0.82 + detailNoise * 0.18);
  }
  if (node.kind === "geology") {
    const elevation = requiredFieldValue(node, values, "elevation");
    const continentality = requiredFieldValue(node, values, "continentality");
    return finite01(broadNoise * 0.52 + continentality * 0.2 + elevation * 0.16 + detailNoise * 0.12);
  }
  if (node.kind === "moisture") {
    const elevation = requiredFieldValue(node, values, "elevation");
    const temperature = requiredFieldValue(node, values, "temperature");
    const continentality = requiredFieldValue(node, values, "continentality");
    return finite01(0.04 + (1 - continentality) * 0.2 + (1 - elevation) * 0.08 + finite01(1 - Math.abs(temperature - 0.55) * 1.6) * 0.08 + coastProximity * 0.27 + (land ? 0 : 0.28) + broadNoise * 0.05 + detailNoise * 0.08);
  }
  if (node.kind === "rainfall") {
    const moisture = requiredFieldValue(node, values, "moisture");
    const temperature = requiredFieldValue(node, values, "temperature");
    const elevation = requiredFieldValue(node, values, "elevation");
    const continentality = requiredFieldValue(node, values, "continentality");
    return finite01(0.04 + moisture * 0.54 + temperature * 0.1 + (1 - elevation) * 0.08 + (1 - continentality) * 0.08 + broadNoise * 0.08 + detailNoise * 0.08);
  }
  if (node.kind === "water-table") {
    const moisture = requiredFieldValue(node, values, "moisture");
    const rainfall = requiredFieldValue(node, values, "rainfall");
    const continentality = requiredFieldValue(node, values, "continentality");
    // The formal water-table contract does not read an elevation dependency;
    // retain the original neutral substrate term without making it an
    // undeclared execution dependency.
    const elevation = 0.5;
    return finite01(0.05 + moisture * 0.25 + rainfall * 0.3 + (1 - elevation) * 0.14 + (1 - continentality) * 0.12 + coastProximity * 0.09 + (land ? 0 : 0.06) + detailNoise * 0.04);
  }
  if (node.kind === "fertility") {
    const temperature = requiredFieldValue(node, values, "temperature");
    const moisture = requiredFieldValue(node, values, "moisture");
    const rainfall = requiredFieldValue(node, values, "rainfall");
    const waterTable = requiredFieldValue(node, values, "water-table");
    const geology = requiredFieldValue(node, values, "geology");
    const roughness = requiredFieldValue(node, values, "roughness");
    const disturbance = requiredFieldValue(node, values, "disturbance");
    const temperatureSuitability = finite01(1 - Math.abs(temperature - 0.56) / 0.56);
    const moistureSuitability = finite01(1 - Math.abs(moisture - 0.62) / 0.62);
    return finite01(temperatureSuitability * 0.2 + moistureSuitability * 0.18 + rainfall * 0.17 + waterTable * 0.16 + geology * 0.1 + (1 - roughness) * 0.07 + (1 - disturbance) * 0.12);
  }
  if (node.kind === "disturbance") {
    const roughness = requiredFieldValue(node, values, "roughness");
    const geology = requiredFieldValue(node, values, "geology");
    const moisture = requiredFieldValue(node, values, "moisture");
    const temperature = requiredFieldValue(node, values, "temperature");
    const temperatureExtreme = finite01(Math.abs(temperature - 0.5) * 2);
    const moistureExtreme = finite01(Math.abs(moisture - 0.5) * 2);
    return finite01(roughness * 0.28 + temperatureExtreme * 0.2 + moistureExtreme * 0.18 + geology * 0.16 + broadNoise * 0.1 + detailNoise * 0.08);
  }
  throw new Error(`未対応のformal builtin environmental fieldです: ${node.kind}`);
}

function contractFor(operator) {
  return {
    builtin: { min: 0, max: 64, types: EXTERNAL_TYPES },
    constant: { min: 0, max: 0, types: [] },
    noise: { min: 0, max: 0, types: [] },
    add: { min: 2, max: 64, types: SCALAR_TYPES },
    subtract: { min: 2, max: 2, types: SCALAR_TYPES },
    multiply: { min: 2, max: 64, types: SCALAR_TYPES },
    min: { min: 2, max: 64, types: SCALAR_TYPES },
    max: { min: 2, max: 64, types: SCALAR_TYPES },
    blend: { min: 2, max: 2, types: SCALAR_TYPES },
    remap: { min: 1, max: 1, types: SCALAR_TYPES },
    clamp: { min: 1, max: 1, types: SCALAR_TYPES },
    invert: { min: 1, max: 1, types: SCALAR_TYPES }
  }[operator];
}

const ENVIRONMENTAL_FIELD_OPERATOR_METADATA = Object.freeze({
  builtin: Object.freeze({
    parameterKeys: Object.freeze([]),
    parameterRanges: Object.freeze({}),
    workCost: Object.freeze({ base: 1, perInput: 1, perOctave: 1, noiseOctaves: 5, globalProbeUpperBound: 4, globalProbeCost: 1 })
  }),
  constant: Object.freeze({
    parameterKeys: Object.freeze(["value"]),
    parameterRanges: Object.freeze({ value: Object.freeze({ min: 0, max: 1 }) }),
    workCost: Object.freeze({ base: 1, perInput: 0, perOctave: 0, globalProbeUpperBound: 0, globalProbeCost: 0 })
  }),
  noise: Object.freeze({
    parameterKeys: Object.freeze(["frequency", "octaves", "lacunarity", "gain", "salt"]),
    parameterRanges: Object.freeze({
      frequency: Object.freeze({ exclusiveMin: 0, max: 1 }),
      octaves: Object.freeze({ min: 1, max: 8, integer: true }),
      lacunarity: Object.freeze({ exclusiveMin: 1, max: 8 }),
      gain: Object.freeze({ min: 0, max: 1 }),
      salt: Object.freeze({ type: "string", maxLength: 120 })
    }),
    workCost: Object.freeze({ base: 1, perInput: 0, perOctave: 1, globalProbeUpperBound: 0, globalProbeCost: 0 })
  }),
  add: Object.freeze({ parameterKeys: Object.freeze([]), parameterRanges: Object.freeze({}), workCost: Object.freeze({ base: 1, perInput: 1, perOctave: 0, globalProbeUpperBound: 0, globalProbeCost: 0 }) }),
  subtract: Object.freeze({ parameterKeys: Object.freeze([]), parameterRanges: Object.freeze({}), workCost: Object.freeze({ base: 1, perInput: 1, perOctave: 0, globalProbeUpperBound: 0, globalProbeCost: 0 }) }),
  multiply: Object.freeze({ parameterKeys: Object.freeze([]), parameterRanges: Object.freeze({}), workCost: Object.freeze({ base: 1, perInput: 1, perOctave: 0, globalProbeUpperBound: 0, globalProbeCost: 0 }) }),
  min: Object.freeze({ parameterKeys: Object.freeze([]), parameterRanges: Object.freeze({}), workCost: Object.freeze({ base: 1, perInput: 1, perOctave: 0, globalProbeUpperBound: 0, globalProbeCost: 0 }) }),
  max: Object.freeze({ parameterKeys: Object.freeze([]), parameterRanges: Object.freeze({}), workCost: Object.freeze({ base: 1, perInput: 1, perOctave: 0, globalProbeUpperBound: 0, globalProbeCost: 0 }) }),
  blend: Object.freeze({
    parameterKeys: Object.freeze(["weight"]),
    parameterRanges: Object.freeze({ weight: Object.freeze({ min: 0, max: 1 }) }),
    workCost: Object.freeze({ base: 1, perInput: 1, perOctave: 0, globalProbeUpperBound: 0, globalProbeCost: 0 })
  }),
  remap: Object.freeze({
    parameterKeys: Object.freeze(["inMin", "inMax", "outMin", "outMax"]),
    parameterRanges: Object.freeze({
      inMin: Object.freeze({ finite: true }),
      inMax: Object.freeze({ finite: true, greaterThan: "inMin" }),
      outMin: Object.freeze({ finite: true }),
      outMax: Object.freeze({ finite: true, greaterThanOrEqual: "outMin" })
    }),
    workCost: Object.freeze({ base: 1, perInput: 1, perOctave: 0, globalProbeUpperBound: 0, globalProbeCost: 0 })
  }),
  clamp: Object.freeze({
    parameterKeys: Object.freeze(["min", "max"]),
    parameterRanges: Object.freeze({
      min: Object.freeze({ finite: true }),
      max: Object.freeze({ finite: true, greaterThanOrEqual: "min" })
    }),
    workCost: Object.freeze({ base: 1, perInput: 1, perOctave: 0, globalProbeUpperBound: 0, globalProbeCost: 0 })
  }),
  invert: Object.freeze({ parameterKeys: Object.freeze([]), parameterRanges: Object.freeze({}), workCost: Object.freeze({ base: 1, perInput: 1, perOctave: 0, globalProbeUpperBound: 0, globalProbeCost: 0 }) })
});

function builtinNoiseOctaves(kind) {
  return ENVIRONMENTAL_FIELD_BUILTIN_SPATIAL_CONTRACTS[kind].usedSpatialChannels
    .reduce((sum, channel) => sum + ENVIRONMENTAL_FIELD_BUILTIN_SPATIAL_CHANNEL_OCTAVES[channel], 0);
}

function builtinWorkCost(kind, base, perInput, globalProbeUpperBound = 0) {
  return Object.freeze({
    base,
    perInput,
    perOctave: 1,
    noiseOctaves: builtinNoiseOctaves(kind),
    globalProbeUpperBound,
    globalProbeCost: 1
  });
}

export const ENVIRONMENTAL_FIELD_BUILTIN_WORK_COSTS = Object.freeze({
  elevation: builtinWorkCost("elevation", 4, 1),
  temperature: builtinWorkCost("temperature", 5, 1),
  continentality: builtinWorkCost("continentality", 5, 1),
  roughness: builtinWorkCost("roughness", 6, 1, 4),
  geology: builtinWorkCost("geology", 6, 1),
  moisture: builtinWorkCost("moisture", 8, 1),
  rainfall: builtinWorkCost("rainfall", 7, 1),
  "water-table": builtinWorkCost("water-table", 7, 1),
  disturbance: builtinWorkCost("disturbance", 7, 1),
  fertility: builtinWorkCost("fertility", 10, 1)
});

function workCostForNode(node) {
  if (node.operator === "builtin") return ENVIRONMENTAL_FIELD_BUILTIN_WORK_COSTS[node.kind];
  return ENVIRONMENTAL_FIELD_OPERATOR_METADATA[node.operator]?.workCost || ENVIRONMENTAL_FIELD_OPERATOR_METADATA.builtin.workCost;
}

function operatorPrimitiveWork(node, globalProbes = 0) {
  const cost = workCostForNode(node);
  const inputCount = node.dependencies.length + node.externalInputs.length;
  const octaveCount = node.operator === "noise" ? node.operatorParams.octaves : (cost.noiseOctaves || 0);
  return cost.base
    + (cost.perInput || 0) * inputCount
    + (cost.perOctave || 0) * octaveCount
    + (cost.globalProbeCost || 0) * globalProbes;
}

function operatorPrimitiveWorkUpperBound(node) {
  const cost = workCostForNode(node);
  return operatorPrimitiveWork(node, cost.globalProbeUpperBound || 0);
}

function validateBuiltinDependencyContract(node) {
  if (node.operator !== "builtin") return;
  const contract = ENVIRONMENTAL_FIELD_BUILTIN_DEPENDENCY_CONTRACTS[node.kind];
  if (!contract) throw new Error(`builtin dependency contractがありません: ${node.kind}`);
  const seen = new Set();
  for (const dependency of node.dependencies) {
    const key = `environmentalField:${dependency.id}`;
    if (seen.has(key)) throw new Error(`builtin ${node.kind}のdependencyが重複しています: ${dependency.id}`);
    seen.add(key);
  }
  for (const reference of node.externalInputs) {
    const key = `${reference.type}:${reference.resource}`;
    if (seen.has(key)) throw new Error(`builtin ${node.kind}のexternal dependencyが重複しています: ${reference.resource}`);
    seen.add(key);
  }
  const fieldKinds = node.dependencies.map(dependency => dependency.kind);
  const requiredFields = contract.requiredFieldDependencies;
  const missingFields = requiredFields.filter(kind => !fieldKinds.includes(kind));
  const extraFields = fieldKinds.filter(kind => !contract.allowedFieldDependencies.includes(kind));
  if (missingFields.length) throw new Error(`builtin ${node.kind}のrequired dependencyがありません: ${missingFields.join(", ")}`);
  if (extraFields.length || fieldKinds.length !== requiredFields.length) {
    throw new Error(`builtin ${node.kind}のfield dependency contractが不正です`);
  }
  const macroInputs = node.externalInputs.filter(reference => reference.type === "macroLandmass");
  if (macroInputs.length < contract.requiredMacroInputs) {
    throw new Error(`builtin ${node.kind}のrequired macroLandmass dependencyがありません`);
  }
  if (macroInputs.length > contract.allowedMacroInputs || node.externalInputs.some(reference => reference.type !== "macroLandmass")) {
    throw new Error(`builtin ${node.kind}のmacroLandmass dependency contractが不正です`);
  }
}

function evaluateOperator(graph, node, values, externalSamples, x, y, evaluator) {
  if (node.operator === "builtin") return evaluateBuiltin(graph, node, values, externalSamples, x, y, evaluator);
  if (node.operator === "constant") return finite01(node.operatorParams.value);
  if (node.operator === "noise") return noise(graph.worldSeed, node, x, y, "operator-noise", node.effectiveOperatorParams, evaluator);
  const inputs = node.dependencies.map(dependency => finite01(values.get(dependency.id)));
  if (node.operator === "add") return finite01(inputs.reduce((sum, value) => sum + value, 0) / Math.max(1, inputs.length));
  if (node.operator === "subtract") return finite01(inputs[0] - inputs.slice(1).reduce((sum, value) => sum + value, 0));
  if (node.operator === "multiply") return finite01(inputs.reduce((product, value) => product * value, 1));
  if (node.operator === "min") return finite01(Math.min(...inputs));
  if (node.operator === "max") return finite01(Math.max(...inputs));
  if (node.operator === "blend") return finite01(inputs[0] * (1 - node.operatorParams.weight) + inputs[1] * node.operatorParams.weight);
  if (node.operator === "remap") {
    const { inMin, inMax, outMin, outMax } = node.operatorParams;
    const amount = (inputs[0] - inMin) / (inMax - inMin);
    return finite01(outMin + amount * (outMax - outMin));
  }
  if (node.operator === "clamp") return finite01(Math.max(node.operatorParams.min, Math.min(node.operatorParams.max, inputs[0])));
  if (node.operator === "invert") return finite01(1 - inputs[0]);
  throw new Error(`未対応のenvironmental field operatorです: ${node.operator}`);
}

function externalDefinitionHash(value, resource) {
  return String(value?.definitionHash || value?.computedDefinitionHash || value?.resourceIdentity || resource);
}

function normalizeLimit(value, fallback, path, maximum) {
  if (value === undefined) return fallback;
  const number = Number(value);
  if (!Number.isInteger(number) || number < 1) throw new Error(`${path}は1以上の整数が必要です`);
  return Math.min(number, maximum);
}

function intersectBounds(left, right) {
  const x = Math.max(left.x, right.x);
  const y = Math.max(left.y, right.y);
  const rightEdge = Math.min(left.x + left.width, right.x + right.width);
  const bottomEdge = Math.min(left.y + left.height, right.y + right.height);
  if (rightEdge <= x || bottomEdge <= y) return null;
  return Object.freeze({ x, y, width: rightEdge - x, height: bottomEdge - y });
}

function expandBounds(bounds, radius) {
  if (!radius) return bounds;
  return { x: bounds.x - radius, y: bounds.y - radius, width: bounds.width + radius * 2, height: bounds.height + radius * 2 };
}

function rasterPlans(reachableNodes, targetBounds) {
  const haloNodes = new Set();
  const markAncestors = node => {
    if (!node || haloNodes.has(node)) return;
    haloNodes.add(node);
    for (const dependency of node.dependencies) markAncestors(dependency);
  };
  for (const node of reachableNodes) {
    if (node.kind !== "roughness") continue;
    markAncestors(node.dependencies.find(dependency => dependency.kind === "elevation"));
  }
  return Object.freeze(reachableNodes.map(node => {
    const radius = haloNodes.has(node) ? 1 : 0;
    const bounds = intersectBounds(node.bounds, expandBounds(targetBounds, radius));
    if (!bounds) throw new Error(`environmental field raster boundsが空です: ${node.id}`);
    const cells = bounds.width * bounds.height;
    return Object.freeze({
      node,
      bounds,
      cells,
      halo: radius,
      baseCells: targetBounds.width * targetBounds.height,
      haloCells: Math.max(0, cells - targetBounds.width * targetBounds.height)
    });
  }));
}

function memoryAccounting(plans, targetCells) {
  const reachableRasterBytes = plans
    .reduce((sum, plan) => sum + (plan.cells - plan.haloCells) * Float32Array.BYTES_PER_ELEMENT, 0);
  const roughnessHaloBytes = plans.reduce((sum, plan) => sum + plan.haloCells * Float32Array.BYTES_PER_ELEMENT, 0);
  const memoryBreakdown = Object.freeze({
    targetRasterBytes: targetCells * Float32Array.BYTES_PER_ELEMENT,
    reachableRasterBytes,
    roughnessHaloBytes,
    temporaryOperatorBuffersBytes: 0,
    memoizationBytes: 0,
    typedValueSnapshotBytes: targetCells * Float32Array.BYTES_PER_ELEMENT,
    cropOutputBytes: 0
  });
  const peakBytes = Object.values(memoryBreakdown).reduce((sum, value) => sum + value, 0);
  return Object.freeze({ peakBytes, memoryBreakdown, plans });
}

function graphWorkEstimate(graph, node, bounds) {
  const reachableNodes = graph.reachableNodes(node);
  const plans = rasterPlans(reachableNodes, bounds);
  const rasterCells = plans.reduce((sum, plan) => sum + plan.cells, 0);
  const operatorEvaluationUpperBound = plans.reduce((sum, plan) => sum + plan.cells, 0);
  const globalProbeUpperBound = plans.reduce((sum, plan) => sum + plan.cells * (workCostForNode(plan.node).globalProbeUpperBound || 0), 0);
  const primitiveWorkUpperBound = plans.reduce((sum, plan) => sum + plan.cells * operatorPrimitiveWorkUpperBound(plan.node), 0);
  const workBound = Object.freeze({
    cells: bounds.width * bounds.height,
    rasterCells,
    reachableNodeCount: reachableNodes.length,
    operatorEvaluationUpperBound,
    globalProbeUpperBound,
    totalEvaluationUpperBound: operatorEvaluationUpperBound + globalProbeUpperBound,
    operatorPrimitiveWorkUpperBound: primitiveWorkUpperBound,
    primitiveWorkUpperBound
  });
  return Object.freeze({
    plans,
    workBound,
    workUpperBound: primitiveWorkUpperBound
  });
}

export const ENVIRONMENTAL_FIELD_OPERATOR_CONTRACTS = Object.freeze(Object.fromEntries(
  ENVIRONMENTAL_FIELD_OPERATOR_KINDS.map(operator => {
    const contract = contractFor(operator) || { min: 0, max: 0, types: [] };
    const metadata = ENVIRONMENTAL_FIELD_OPERATOR_METADATA[operator] || ENVIRONMENTAL_FIELD_OPERATOR_METADATA.builtin;
    return [operator, Object.freeze({
      operator,
      inputCount: Object.freeze({ min: contract.min, max: contract.max }),
      allowedInputTypes: Object.freeze([...contract.types]),
      parameterKeys: metadata.parameterKeys,
      parameterRanges: metadata.parameterRanges,
      workCost: metadata.workCost,
      outputType: "scalar-field",
      bounded: true,
      deterministic: true,
      globalCoordinate: true
    })];
  })
));

class EnvironmentalFieldEvaluator {
  constructor(graph) {
    this.graph = graph;
    this.memo = new Map();
    this.evaluationCount = 0;
    this.operatorEvaluationCount = 0;
    this.globalProbeCount = 0;
    this.maxObservedDepth = 0;
    this.primitiveWork = 0;
  }

  coordinateKey(x, y) {
    return `${x},${y}`;
  }

  sampleDependency(parent, dependency, x, y) {
    if (!dependency) throw new Error(`builtin ${parent.kind}にrequired elevation dependencyがありません`);
    this.globalProbeCount += 1;
    const point = clampCoordinate(dependency.bounds, x, y);
    return this.sampleNode(dependency, point.x, point.y, true);
  }

  sampleExternal(reference, x, y) {
    const external = this.graph.external(reference);
    const point = external.bounds ? clampCoordinate(external.bounds, x, y) : { x, y };
    if (typeof external.sample === "function") return external.sample(point.x, point.y);
    if (typeof external.isLand === "function") {
      const land = Boolean(external.isLand(point.x, point.y));
      return { land, water: !land, coastDistance: 0, interiorDistance: 0, elevationBasis: land ? 0.5 : 0 };
    }
    throw new Error(`macroLandmass external samplerが不正です: ${reference.resource}`);
  }

  sampleNode(node, xValue, yValue, dependencySample = false) {
    const x = integerCoordinate(xValue, "$x");
    const y = integerCoordinate(yValue, "$y");
    if (!dependencySample && !pointInBounds(node.bounds, x, y)) throw new Error(`environmental fieldのsample座標がboundsの範囲外です: ${node.id}`);
    if (dependencySample && !pointInBounds(node.bounds, x, y)) {
      const point = clampCoordinate(node.bounds, x, y);
      return this.sampleNode(node, point.x, point.y, false);
    }
    const key = this.coordinateKey(x, y);
    let coordinateMemo = this.memo.get(key);
    if (!coordinateMemo) {
      coordinateMemo = new Map();
      this.memo.set(key, coordinateMemo);
    }
    if (coordinateMemo.has(node)) return coordinateMemo.get(node);
    this.evaluationCount += 1;
    this.operatorEvaluationCount += 1;
    this.maxObservedDepth = Math.max(this.maxObservedDepth, node.depth);
    const values = new Map(node.dependencies.map(dependency => [dependency.id, this.sampleNode(dependency, x, y, true)]));
    const externalSamples = node.externalInputs.map(reference => this.sampleExternal(reference, x, y));
    const probesBefore = this.globalProbeCount;
    const result = Math.fround(finite01(evaluateOperator(this.graph, node, values, externalSamples, x, y, this)));
    this.primitiveWork += operatorPrimitiveWork(node, this.globalProbeCount - probesBefore);
    coordinateMemo.set(node, result);
    return result;
  }
}

class EnvironmentalFieldRasterEvaluator {
  constructor(graph, plans, sharedRasters = null) {
    this.graph = graph;
    this.plans = plans;
    this.sharedRasters = sharedRasters;
    this.rasterNoise = sharedRasters ? new Map() : null;
    this.rasters = new Map();
    this.evaluationCount = 0;
    this.operatorEvaluationCount = 0;
    this.globalProbeCount = 0;
    this.primitiveWork = 0;
    this.maxObservedDepth = 0;
  }

  rasterFor(node) {
    const raster = this.rasters.get(node);
    if (!raster) throw new Error(`environmental field rasterが解決できません: ${node.id}`);
    return raster;
  }

  sampleRaster(node, xValue, yValue) {
    const x = integerCoordinate(xValue, "$x");
    const y = integerCoordinate(yValue, "$y");
    const raster = this.rasterFor(node);
    if (!pointInBounds(raster.bounds, x, y)) {
      throw new Error(`environmental field rasterがglobal probeを包含していません: ${node.id} @ ${x},${y}`);
    }
    return raster.data[(y - raster.bounds.y) * raster.bounds.width + x - raster.bounds.x];
  }

  sampleDependency(parent, dependency, x, y) {
    if (!dependency) throw new Error(`builtin ${parent.kind}にrequired elevation dependencyがありません`);
    this.globalProbeCount += 1;
    const point = clampCoordinate(dependency.bounds, x, y);
    return this.sampleRaster(dependency, point.x, point.y);
  }

  sampleExternal(reference, x, y) {
    const external = this.graph.external(reference);
    const point = external.bounds ? clampCoordinate(external.bounds, x, y) : { x, y };
    if (typeof external.sample === "function") return external.sample(point.x, point.y);
    if (typeof external.isLand === "function") {
      const land = Boolean(external.isLand(point.x, point.y));
      return { land, water: !land, coastDistance: 0, interiorDistance: 0, elevationBasis: land ? 0.5 : 0 };
    }
    throw new Error(`macroLandmass external samplerが不正です: ${reference.resource}`);
  }

  evaluate() {
    for (const plan of this.plans) {
      const { node, bounds, cells } = plan;
      const previous = this.sharedRasters?.get(node);
      if (previous && sameBounds(previous.bounds, bounds)) {
        this.rasters.set(node, previous);
        this.evaluationCount += cells;
        this.operatorEvaluationCount += cells;
        this.globalProbeCount += previous.globalProbes;
        this.primitiveWork += previous.primitiveWork;
        this.maxObservedDepth = Math.max(this.maxObservedDepth, node.depth);
        continue;
      }
      const previousProbes = this.globalProbeCount;
      const previousWork = this.primitiveWork;
      const data = new Float32Array(cells);
      const raster = Object.freeze({ node, bounds, data });
      this.rasters.set(node, raster);
      for (let yOffset = 0; yOffset < bounds.height; yOffset++) for (let xOffset = 0; xOffset < bounds.width; xOffset++) {
        const x = bounds.x + xOffset;
        const y = bounds.y + yOffset;
        const values = new Map(node.dependencies.map(dependency => [dependency.id, this.sampleRaster(dependency, x, y)]));
        const externalSamples = node.externalInputs.map(reference => this.sampleExternal(reference, x, y));
        const probesBefore = this.globalProbeCount;
        const result = finite01(evaluateOperator(this.graph, node, values, externalSamples, x, y, this));
        this.evaluationCount += 1;
        this.operatorEvaluationCount += 1;
        this.maxObservedDepth = Math.max(this.maxObservedDepth, node.depth);
        this.primitiveWork += operatorPrimitiveWork(node, this.globalProbeCount - probesBefore);
        data[yOffset * bounds.width + xOffset] = result;
      }
      this.sharedRasters?.set(node, {
        ...raster,
        globalProbes: this.globalProbeCount - previousProbes,
        primitiveWork: this.primitiveWork - previousWork
      });
    }
    return this;
  }
}

function canonicalNodeInputEntries(node) {
  const references = [
    ...node.dependencies.map(dependency => ({ type: "environmentalField", resource: dependency.id })),
    ...node.externalInputs.map(reference => ({ type: reference.type, resource: reference.resource }))
  ];
  if (!COMMUTATIVE_OPERATORS.has(node.operator)) return references;
  return references.sort((left, right) => `${left.type}:${left.resource}`.localeCompare(`${right.type}:${right.resource}`));
}

export class EnvironmentalFieldGraph {
  constructor({
    definitions,
    bounds = DEFAULT_BOUNDS,
    worldSeed = 0,
    landmass = null,
    macroLandmass = null,
    landmasses = null,
    landmassResolver = null,
    maxMemoryBytes,
    maxOutputCells,
    rootIds = null
  } = {}) {
    this.worldSeed = uint32(worldSeed);
    this.bounds = normalizedBounds(bounds, DEFAULT_BOUNDS, "$bounds");
    this.maxMemoryBytes = normalizeLimit(maxMemoryBytes, MOD3_LIMITS.worldgen45.maxMemoryBytes, "$maxMemoryBytes", MOD3_LIMITS.worldgen45.maxMemoryBytes);
    this.maxOutputCells = normalizeLimit(maxOutputCells, MOD3_LIMITS.worldgen45.maxOutputCells, "$maxOutputCells", MOD3_LIMITS.worldgen45.maxOutputCells);
    const configuredDefinitions = definitionEntries(definitions);
    const usesImplicitDefaultDefinitions = configuredDefinitions.length === 0;
    const implicitMacroResource = this.externalResourceName(landmass || macroLandmass);
    const sourceDefinitions = usesImplicitDefaultDefinitions ? defaultDefinitions(this.bounds, implicitMacroResource) : configuredDefinitions;
    if (sourceDefinitions.length > MOD3_LIMITS.worldgen45.fieldDagNodes) throw new Error(`environmental field DAG node数が上限を超えています: ${sourceDefinitions.length}`);
    this.definitions = Object.freeze(sourceDefinitions.map((definition, index) => normalizeDefinition(definition, this.bounds, index)));
    this._nodes = new Map();
    this._byKind = new Map();
    for (const definition of this.definitions) {
      if (this._nodes.has(definition.id)) throw new Error(`environmental field DAG node IDが重複しています: ${definition.id}`);
      this._nodes.set(definition.id, {
        ...definition,
        dependencies: [],
        externalInputs: [],
        operator: definition.sampler.operator,
        operatorParams: definition.sampler.params,
        depth: 0,
        environmentalFieldHash: null
      });
      if (!this._byKind.has(definition.kind)) this._byKind.set(definition.kind, []);
      this._byKind.get(definition.kind).push(definition.id);
    }
    this._landmass = landmass || macroLandmass || null;
    this._landmasses = landmasses;
    this._landmassResolver = landmassResolver;
    this._usesImplicitDefaultDefinitions = usesImplicitDefaultDefinitions;
    this._implicitMacroResource = implicitMacroResource;
    this._externalCache = new Map();
    this._resolveGraph();
    const declaredRoots = rootIds === null
      ? [...this._nodes.keys()].sort((left, right) => left.localeCompare(right))
      : (Array.isArray(rootIds) ? rootIds : [rootIds]);
    this.rootIds = Object.freeze(declaredRoots.map((id, index) => this.resolveFieldId(id, `$rootIds[${index}]`)));
    this.nodeOrder = Object.freeze(this._topologicalOrder.map(node => node.id));
    this.resolvedGraphHash = hashValue("environmental-field-graph", {
      bounds: this.bounds,
      nodeOrder: this.nodeOrder,
      nodes: this.nodeOrder.map(id => {
        const node = this._nodes.get(id);
        return {
          id: node.id,
          kind: node.kind,
          fieldDefinitionHash: node.fieldDefinitionHash,
          operator: node.operator,
          operatorParams: node.effectiveOperatorParams,
          effectiveInputReferences: canonicalNodeInputEntries(node)
        };
      })
    });
    for (const node of this._topologicalOrder) {
      node.environmentalFieldHash = hashValue("environmental-field", {
        resourceIdentity: node.resourceIdentity,
        kind: node.kind,
        fieldDefinitionHash: node.fieldDefinitionHash,
        operator: node.operator,
        dependencies: canonicalNodeInputEntries(node).map(reference => reference.type === "environmentalField"
          ? { id: reference.resource, environmentalFieldHash: this._nodes.get(reference.resource).environmentalFieldHash }
          : {
            type: reference.type,
            resource: reference.resource,
            definitionHash: externalDefinitionHash(this.external(reference), reference.resource)
          })
      });
    }
    this.environmentalFieldHash = hashValue("environmental-field-graph", {
      resolvedGraphHash: this.resolvedGraphHash,
      roots: this.rootIds.map(id => this._nodes.get(id).environmentalFieldHash)
    });
  }

  externalResourceName(value) {
    return String(value?.resourceIdentity || value?.id || "default");
  }

  resolveFieldId(value, path = "$field") {
    const id = String(value?.resource ?? value ?? "");
    if (this._nodes.has(id)) return id;
    const localMatches = [...this._nodes.values()].filter(node => node.localId === id || localId(node.id) === id);
    if (localMatches.length === 1) return localMatches[0].id;
    const kindMatches = this._byKind.get(id) || [];
    if (kindMatches.length === 1) return kindMatches[0];
    if (localMatches.length > 1 || kindMatches.length > 1) throw new Error(`${path}のfield参照が曖昧です: ${id}`);
    throw new Error(`${path}のenvironmental fieldが解決できません: ${id}`);
  }

  _resolveExternalValue(reference) {
    if (reference.type === "environmentalField") return null;
    const requested = reference.resource;
    const accepts = value => {
      if (!value || (typeof value.sample !== "function" && typeof value.isLand !== "function")) return null;
      return this.externalResourceName(value) === requested ? value : null;
    };
    if (this._landmass) return accepts(this._landmass);
    if (this._landmasses instanceof Map && this._landmasses.has(requested)) return accepts(this._landmasses.get(requested));
    if (this._landmasses && hasOwn(this._landmasses, requested)) return accepts(this._landmasses[requested]);
    if (typeof this._landmassResolver === "function") return accepts(this._landmassResolver(reference));
    if (this._landmassResolver && typeof this._landmassResolver.resolve === "function") return accepts(this._landmassResolver.resolve(reference));
    if (this._usesImplicitDefaultDefinitions && requested === this._implicitMacroResource) {
      return createMacroLandmass({
        id: localId(requested),
        resourceIdentity: requested,
        kind: "continental",
        bounds: this.bounds,
        seedPolicy: "world"
      }, { worldSeed: this.worldSeed });
    }
    return null;
  }

  external(reference) {
    if (!reference || reference.type !== "macroLandmass") throw new Error(`external referenceがmacroLandmassではありません: ${String(reference?.type)}`);
    if (!this._externalCache.has(reference.resource)) {
      const value = this._resolveExternalValue(reference);
      if (!value || (typeof value.sample !== "function" && typeof value.isLand !== "function")) throw new Error(`macroLandmass external samplerが解決できません: ${reference.resource}`);
      this._externalCache.set(reference.resource, value);
    }
    return this._externalCache.get(reference.resource);
  }

  _resolveGraph() {
    for (const node of this._nodes.values()) {
      const contract = contractFor(node.operator);
      if (!contract) throw new Error(`未対応のenvironmental field operatorです: ${node.operator}`);
      const refs = node.inputRefs;
      if (refs.length < contract.min || refs.length > contract.max) throw new Error(`${node.operator} operatorの入力数が不正です: ${node.id}`);
      for (const reference of refs) {
        if (!contract.types.includes(reference.type)) throw new Error(`${node.operator} operatorの入力typeが不正です: ${node.id} -> ${reference.type}`);
        if (reference.type === "environmentalField") {
          const dependency = this._nodes.get(this.resolveFieldId(reference.resource, `${node.id}.inputs`));
          if (!dependency) throw new Error(`environmental field dependencyが解決できません: ${node.id} -> ${reference.resource}`);
          if (!boundsContains(dependency.bounds, node.bounds)) throw new Error(`global-coordinate dependencyのboundsが親fieldを包含していません: ${node.id} -> ${dependency.id}`);
          node.dependencies.push(dependency);
        } else {
          this.external(reference);
          node.externalInputs.push(reference);
        }
      }
      validateBuiltinDependencyContract(node);
    }
    const state = new Map();
    const depth = new Map();
    const visit = (node, stack = []) => {
      const status = state.get(node.id);
      if (status === "visiting") throw new Error(`environmental field DAG cycleが検出されました: ${[...stack, node.id].join(" -> ")}`);
      if (status === "visited") return depth.get(node.id);
      state.set(node.id, "visiting");
      let nodeDepth = 1;
      for (const dependency of node.dependencies) nodeDepth = Math.max(nodeDepth, visit(dependency, [...stack, node.id]) + 1);
      if (nodeDepth > MOD3_LIMITS.worldgen45.fieldDagDepth) throw new Error(`environmental field DAG depthが上限を超えています: ${node.id}`);
      depth.set(node.id, nodeDepth);
      node.depth = nodeDepth;
      state.set(node.id, "visited");
      return nodeDepth;
    };
    for (const node of [...this._nodes.values()].sort((left, right) => left.id.localeCompare(right.id))) visit(node);
    const indegree = new Map([...this._nodes.values()].map(node => [node.id, node.dependencies.length]));
    const ready = [...this._nodes.values()].filter(node => indegree.get(node.id) === 0).sort((left, right) => left.id.localeCompare(right.id));
    const order = [];
    while (ready.length) {
      const node = ready.shift();
      order.push(node);
      for (const consumer of this._nodes.values()) if (consumer.dependencies.includes(node)) {
        const dependencyCount = consumer.dependencies.filter(dependency => dependency === node).length;
        indegree.set(consumer.id, indegree.get(consumer.id) - dependencyCount);
        if (indegree.get(consumer.id) === 0) {
          ready.push(consumer);
          ready.sort((left, right) => left.id.localeCompare(right.id));
        }
      }
    }
    if (order.length !== this._nodes.size) throw new Error("environmental field DAGが循環しています");
    this._topologicalOrder = order;
  }

  compile() {
    return this;
  }

  resolve() {
    return this;
  }

  list() {
    return Object.freeze([...this._nodes.keys()]);
  }

  get(id) {
    return this._nodes.get(this.resolveFieldId(id));
  }

  field(id) {
    return new EnvironmentalFieldSampler(this, this.get(id));
  }

  definitionHash(id) {
    return this.get(id).fieldDefinitionHash;
  }

  fieldDefinitionHash(id) {
    return this.definitionHash(id);
  }

  environmentalFieldHashFor(id) {
    return this.get(id).environmentalFieldHash;
  }

  sample(id, x, y) {
    return Math.fround(this._sampleWithEvaluator(this.get(id), x, y, new EnvironmentalFieldEvaluator(this)));
  }

  _sampleWithEvaluator(node, x, y, evaluator) {
    return evaluator.sampleNode(node, x, y);
  }

  _workEstimate(id, boundsValue = null) {
    const node = this.get(id);
    const bounds = normalizedBounds(boundsValue, node.bounds, `$fields.${node.kind}.bounds`);
    if (!boundsContains(node.bounds, bounds)) throw new Error(`environmental field preflight boundsが範囲外です: ${node.id}`);
    const cells = bounds.width * bounds.height;
    if (cells > this.maxOutputCells) throw new Error(`environmental fieldの出力セル数が上限を超えています: ${cells} > ${this.maxOutputCells}`);
    return Object.freeze({ node, bounds, ...graphWorkEstimate(this, node, bounds) });
  }

  estimateWorkUpperBound(id, boundsValue = null) {
    const estimate = this._workEstimate(id, boundsValue);
    return Object.freeze({
      id: estimate.node.id,
      bounds: estimate.bounds,
      cells: estimate.workBound.cells,
      rasterCells: estimate.workBound.rasterCells,
      reachableNodeCount: estimate.workBound.reachableNodeCount,
      operatorEvaluationUpperBound: estimate.workBound.operatorEvaluationUpperBound,
      globalProbeUpperBound: estimate.workBound.globalProbeUpperBound,
      totalEvaluationUpperBound: estimate.workBound.totalEvaluationUpperBound,
      operatorPrimitiveWorkUpperBound: estimate.workBound.operatorPrimitiveWorkUpperBound,
      primitiveWorkUpperBound: estimate.workBound.primitiveWorkUpperBound,
      plans: Object.freeze(estimate.plans.map(plan => Object.freeze({
        id: plan.node.id,
        bounds: plan.bounds,
        cells: plan.cells,
        halo: plan.halo,
        haloCells: plan.haloCells
      }))),
      breakdown: estimate.workBound,
      workUpperBound: estimate.workUpperBound
    });
  }

  materialize(id, boundsValue = null, sharedRasters = null) {
    const node = this.get(id);
    const bounds = normalizedBounds(boundsValue, node.bounds, `$fields.${node.kind}.bounds`);
    if (!boundsContains(node.bounds, bounds)) throw new Error(`environmental field materialize boundsが範囲外です: ${node.id}`);
    const cells = bounds.width * bounds.height;
    if (cells > this.maxOutputCells) throw new Error(`environmental fieldの出力セル数が上限を超えています: ${cells} > ${this.maxOutputCells}`);
    const workEstimate = this._workEstimate(id, bounds);
    const plans = workEstimate.plans;
    const reachableNodeCount = workEstimate.workBound.reachableNodeCount;
    const memory = memoryAccounting(plans, cells);
    if (memory.peakBytes > this.maxMemoryBytes) throw new Error(`environmental fieldの推定peak memoryが上限を超えています: ${memory.peakBytes} > ${this.maxMemoryBytes}`);
    const evaluator = new EnvironmentalFieldRasterEvaluator(this, plans, sharedRasters).evaluate();
    const targetRaster = evaluator.rasterFor(node);
    const data = new Float32Array(cells);
    if (!sameBounds(targetRaster.bounds, bounds)) throw new Error(`target environmental field raster boundsが一致しません: ${node.id}`);
    data.set(targetRaster.data);
    const workBound = Object.freeze({
      ...workEstimate.workBound,
      operatorEvaluations: evaluator.operatorEvaluationCount,
      globalProbes: evaluator.globalProbeCount,
      evaluations: evaluator.evaluationCount,
      observedPrimitiveWork: evaluator.primitiveWork
    });
    return createTypedValue("scalar-field", {
      bounds,
      width: bounds.width,
      height: bounds.height,
      data,
      field: node.kind,
      fieldKind: node.kind,
      fieldId: node.id,
      sampler: "global-coordinate",
      samplerKind: node.operator,
      scale: node.scale,
      declaredScale: node.declaredScale,
      effectiveScale: node.effectiveScale,
      effectiveScaleRatio: node.effectiveScaleRatio,
      effectiveSpatialParameters: node.effectiveSpatialParameters,
      effectiveOperatorParams: node.effectiveOperatorParams,
      fieldDefinitionHash: node.fieldDefinitionHash,
      environmentalFieldHash: node.environmentalFieldHash,
      definitionHash: node.fieldDefinitionHash,
      dependencyIds: Object.freeze(node.dependencies.map(dependency => dependency.id)),
      dependencyCount: node.dependencies.length,
      reachableNodeCount,
      dagDepth: node.depth,
      graphHash: this.resolvedGraphHash,
      outputContract: "scalar-field",
      globalCoordinate: true,
      finiteNormalized: true,
      evaluationModel: "topological-raster-materialization",
      materializationStrategy: "reachable-node-float32-rasters",
      rasterBounds: Object.freeze(plans.map(plan => Object.freeze({
        id: plan.node.id,
        bounds: plan.bounds,
        cells: plan.cells,
        haloCells: plan.haloCells
      }))),
      evaluationCount: evaluator.evaluationCount,
      operatorEvaluationCount: evaluator.operatorEvaluationCount,
      globalProbeCount: evaluator.globalProbeCount,
      observedPrimitiveWork: evaluator.primitiveWork,
      workBound,
      workUpperBound: workEstimate.workUpperBound,
      memoryBreakdown: memory.memoryBreakdown,
      memoryEstimateBytes: memory.peakBytes,
      peakMemoryEstimateBytes: memory.peakBytes,
      memoryAggregation: "peak-live-set",
      memoryAccountingContract: "maxMemoryBytes is a conservative peak owned numeric raster memory upper bound for topological materialization; raster allocations and the createTypedValue snapshot are counted; direct graph materialization allocates no crop array (cropOutputBytes=0), while canonical Fixed/Chunked clone/crop ownership is enforced by canonical-window"
    }, { path: "$environmentalField.materialize" });
  }

  materializeShared(ids, bounds) {
    // Share only within this bounded materialization. Each envelope keeps the
    // same per-root validation, accounting and privately owned output bytes.
    const work = ids.map(id => [id, this._workEstimate(id, bounds)]);
    const largestPeak = Math.max(0, ...work.map(([, estimate]) =>
      memoryAccounting(estimate.plans, bounds.width * bounds.height).peakBytes));
    const maxSharedRasterBytes = work.reduce((total, [, estimate]) =>
      total + estimate.plans.reduce((size, plan) => size + plan.cells * Float32Array.BYTES_PER_ELEMENT, 0), 0);
    const rasters = largestPeak + maxSharedRasterBytes <= this.maxMemoryBytes ? new Map() : null;
    return Object.fromEntries(ids.map(id => [id, this.materialize(id, bounds, rasters)]));
  }

  reachableNodes(idOrNode) {
    const node = idOrNode?.id ? idOrNode : this.get(idOrNode);
    const seen = new Set();
    const visit = candidate => {
      if (!candidate || seen.has(candidate.id)) return;
      seen.add(candidate.id);
      for (const dependency of candidate.dependencies) visit(dependency);
    };
    visit(node);
    return Object.freeze(this._topologicalOrder.filter(candidate => seen.has(candidate.id)));
  }
}

function zeroEnvironmentalFieldWorkEstimate(bounds) {
  const work = Object.freeze({
    cells: bounds.width * bounds.height,
    rasterCells: 0,
    reachableNodeCount: 0,
    operatorEvaluationUpperBound: 0,
    globalProbeUpperBound: 0,
    totalEvaluationUpperBound: 0,
    operatorPrimitiveWorkUpperBound: 0,
    primitiveWorkUpperBound: 0
  });
  return Object.freeze({ bounds, work, breakdown: work, workUpperBound: 0, fields: Object.freeze({}) });
}

export function estimateEnvironmentalFieldWorkUpperBound({ definitions, bounds, rootIds = null } = {}) {
  const canonicalBounds = normalizedBounds(bounds, DEFAULT_BOUNDS, "$environmentalFields.bounds");
  const entries = definitionEntries(definitions);
  if (!entries.length) return zeroEnvironmentalFieldWorkEstimate(canonicalBounds);
  const externalIds = new Set();
  for (const definition of entries) {
    const inputs = Object.prototype.hasOwnProperty.call(definition, "inputs")
      ? definition.inputs
      : definition.sampler?.inputs;
    for (const input of inputs || []) if (input?.type === "macroLandmass") externalIds.add(String(input.resource));
  }
  const landmasses = new Map([...externalIds].map(id => [id, {
    id,
    resourceIdentity: id,
    definitionHash: `estimator-macro-${id}`,
    sample: () => ({ landmassId: id, coastDistance: 0, interiorDistance: 0, land: true, water: false, elevationBasis: 0.5 })
  }]));
  const roots = rootIds === null ? entries.map(definition => definition.id ?? definition.kind) : (Array.isArray(rootIds) ? rootIds : [rootIds]);
  if (!roots.length) return zeroEnvironmentalFieldWorkEstimate(canonicalBounds);
  const graph = new EnvironmentalFieldGraph({
    definitions: entries,
    bounds: canonicalBounds,
    landmasses,
    rootIds: roots
  });
  const fields = Object.fromEntries(roots.map(root => {
    const estimate = graph.estimateWorkUpperBound(root, canonicalBounds);
    const requestedId = String(root?.resource ?? root);
    return [requestedId, estimate];
  }));
  const workUpperBound = Object.values(fields).reduce((sum, estimate) => sum + estimate.workUpperBound, 0);
  return Object.freeze({
    bounds: canonicalBounds,
    fields: Object.freeze(fields),
    fieldWorkUpperBounds: Object.freeze(fields),
    workUpperBound,
    breakdown: Object.freeze({ fields: Object.freeze(fields), total: workUpperBound })
  });
}

export const estimateEnvironmentalFieldPreflight = estimateEnvironmentalFieldWorkUpperBound;

export class EnvironmentalFieldSampler {
  constructor(graph, node) {
    if (!(graph instanceof EnvironmentalFieldGraph) || !node) throw new Error("EnvironmentalFieldSamplerには解決済みgraphとnodeが必要です");
    this.graph = graph;
    this.id = node.id;
    this.resourceIdentity = node.resourceIdentity;
    this.localId = node.localId;
    this.kind = node.kind;
    this.bounds = node.bounds;
    this.scale = node.scale;
    this.declaredScale = node.declaredScale;
    this.effectiveScale = node.effectiveScale;
    this.effectiveScaleRatio = node.effectiveScaleRatio;
    this.effectiveSpatialParameters = node.effectiveSpatialParameters;
    this.sampler = node.sampler.declaredKind;
    this.samplerKind = node.operator;
    this.operator = node.operator;
    this.operatorParams = node.operatorParams;
    this.effectiveOperatorParams = node.effectiveOperatorParams;
    this.dependencies = Object.freeze(node.dependencies.map(dependency => dependency.id));
    this.reachableNodeCount = graph.reachableNodes(node).length;
    this.externalInputs = node.externalInputs;
    this.dagDepth = node.depth;
    this.fieldDefinitionHash = node.fieldDefinitionHash;
    this.definitionHash = node.fieldDefinitionHash;
    this.environmentalFieldHash = node.environmentalFieldHash;
    this.graphHash = graph.resolvedGraphHash;
    this.worldSeed = graph.worldSeed;
    this.outputType = "scalar-field";
    this.globalCoordinate = true;
    Object.freeze(this);
  }

  sample(x, y) {
    return this.graph.sample(this.id, x, y);
  }

  sampleAll(x, y) {
    return Object.freeze(Object.fromEntries(this.graph.rootIds.map(id => [this.graph.get(id).kind, this.graph.sample(id, x, y)])));
  }

  materialize(boundsValue = this.bounds) {
    return this.graph.materialize(this.id, boundsValue);
  }

  generate(invocation = {}) {
    return this.materialize(invocation.generationBounds || invocation.bounds || this.bounds);
  }

  mapOptions(options = {}) {
    return {
      ...options,
      bounds: options.bounds ?? this.bounds,
      regionBounds: this.bounds,
      canonicalBounds: this.bounds,
      canonicalStrategy: "finite-single-window",
      valueType: "scalar-field",
      worldSeed: this.worldSeed,
      regionId: this.resourceIdentity,
      regionIdentityHash: this.environmentalFieldHash,
      pipelineId: `environmental-field:${this.id}`,
      pipelineIdentityHash: this.graphHash,
      definitionHash: this.fieldDefinitionHash,
      fieldDefinitionHash: this.fieldDefinitionHash,
      environmentalFieldHash: this.environmentalFieldHash,
      nodeId: `environmental-field-${this.id.replaceAll(":", "-")}`,
      maxMemoryBytes: options.maxMemoryBytes ?? this.graph.maxMemoryBytes,
      maxOutputCells: options.maxOutputCells ?? this.graph.maxOutputCells,
      generate: invocation => this.generate(invocation)
    };
  }

  createFixedMap(options = {}) {
    return createFixedGeographyMap(this.mapOptions(options));
  }

  createChunkedMap(options = {}) {
    return createChunkedGeographyMap(this.mapOptions(options));
  }

  createFixed(options = {}) {
    return this.createFixedMap(options);
  }

  createChunked(options = {}) {
    return this.createChunkedMap(options);
  }
}

export class EnvironmentalFieldSet {
  constructor(graph, registry = null) {
    if (!(graph instanceof EnvironmentalFieldGraph)) throw new Error("EnvironmentalFieldSetにはEnvironmentalFieldGraphが必要です");
    this.graph = graph;
    this.registry = registry;
    this.worldSeed = graph.worldSeed;
    this.bounds = graph.bounds;
    this.names = Object.freeze(ENVIRONMENTAL_FIELD_KINDS.filter(kind => (graph._byKind.get(kind) || []).length === 1));
    this.kinds = this.names;
    this.resolvedGraphHash = graph.resolvedGraphHash;
    this.graphHash = graph.resolvedGraphHash;
    this.graphEnvironmentalFieldHash = graph.environmentalFieldHash;
  }

  list() {
    if (this.names.length === ENVIRONMENTAL_FIELD_KINDS.length) return Object.freeze([...this.names]);
    return Object.freeze([...this.graph.rootIds]);
  }

  has(id) {
    try {
      this.graph.resolveFieldId(id);
      return true;
    } catch {
      return false;
    }
  }

  get(id) {
    return this.field(id);
  }

  field(id) {
    return this.graph.field(id);
  }

  sample(id, x, y) {
    return this.field(id).sample(x, y);
  }

  sampleAll(x, y) {
    const ids = this.names.length ? this.names : this.graph.rootIds.map(id => this.graph.get(id).kind);
    return Object.freeze(Object.fromEntries(ids.map(kind => [kind, this.sample(kind, x, y)])));
  }

  materialize(id, boundsValue = null) {
    return this.field(id).materialize(boundsValue ?? this.graph.get(id).bounds);
  }

  materializeField(id, boundsValue = null) {
    return this.materialize(id, boundsValue);
  }

  materializeAll(boundsValue = null) {
    const ids = this.names.length === ENVIRONMENTAL_FIELD_KINDS.length
      ? this.names
      : this.graph.rootIds.map(id => this.graph.get(id).kind);
    return Object.freeze(Object.fromEntries(ids.map(kind => [kind, this.materialize(kind, boundsValue)])));
  }

  definitionHashFor(id) {
    return this.definitionHash(id);
  }

  environmentalFieldHashFor(id) {
    return this.environmentalFieldHash(id);
  }

  definitionHash(id) {
    return this.graph.definitionHash(id);
  }

  environmentalFieldHash(id) {
    return this.graph.environmentalFieldHashFor(id);
  }

  createFixedMap(id, options = {}) {
    return this.field(id).createFixedMap(options);
  }

  createChunkedMap(id, options = {}) {
    return this.field(id).createChunkedMap(options);
  }
}

export class EnvironmentalFieldRegistry {
  constructor() {
    this._entries = new Map(ENVIRONMENTAL_FIELD_KINDS.map(kind => [kind, Object.freeze({
      namespace: "worldgen45.environmental-fields",
      kind,
      outputType: "scalar-field",
      sampler: "global-coordinate",
      operator: "builtin",
      operatorContract: ENVIRONMENTAL_FIELD_OPERATOR_CONTRACTS.builtin,
      deterministic: true,
      bounded: true
    })]));
    this.frozen = true;
  }

  list() {
    return Object.freeze([...this._entries.keys()]);
  }

  has(kind) {
    return this._entries.has(String(kind));
  }

  resolve(kind, { required = true } = {}) {
    const entry = this._entries.get(String(kind));
    if (!entry && required) throw new Error(`正式environmental field kindではありません: ${String(kind)}`);
    return entry || null;
  }

  compile(definitions, options = {}) {
    return new EnvironmentalFieldGraph({ ...options, definitions });
  }

  create(definitionOrKind, options = {}) {
    if (typeof definitionOrKind === "string") return createEnvironmentalField(definitionOrKind, options);
    return createEnvironmentalField(definitionOrKind, options);
  }
}

export function createEnvironmentalFieldRegistry() {
  return new EnvironmentalFieldRegistry();
}

export function createEnvironmentalFieldGraph(options = {}, legacyOptions = {}) {
  return new EnvironmentalFieldGraph(Array.isArray(options)
    ? { ...legacyOptions, definitions: options }
    : options);
}

export const compileEnvironmentalFieldGraph = createEnvironmentalFieldGraph;

export function createEnvironmentalFieldSet(options = {}) {
  const registry = options.registry || createEnvironmentalFieldRegistry();
  const graph = options.graph instanceof EnvironmentalFieldGraph
    ? options.graph
    : registry.compile(options.definitions, options);
  return new EnvironmentalFieldSet(graph, registry);
}

export const createFormalEnvironmentalFields = createEnvironmentalFieldSet;

export function createEnvironmentalField(definitionOrKind, options = {}) {
  const definitions = options.definitions || (typeof definitionOrKind === "string"
    ? undefined
    : [definitionOrKind]);
  const set = createEnvironmentalFieldSet({ ...options, definitions });
  const id = typeof definitionOrKind === "string" ? definitionOrKind : definitionOrKind?.id ?? definitionOrKind?.kind;
  return set.field(id || set.list()[0]);
}

export const createFormalEnvironmentalFieldSampler = createEnvironmentalField;

export function materializeFormalEnvironmentalField(definitionOrKind, options = {}) {
  return createEnvironmentalField(definitionOrKind, options).materialize(options.bounds);
}
