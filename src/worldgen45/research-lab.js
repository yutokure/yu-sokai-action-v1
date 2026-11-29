import { sha256Hex, stableStringify } from "../mods3/hash.js";
import {
  createExecutionContext,
  normalizeExecutionBounds
} from "./execution-context.js";
import {
  executeAlgorithmKernel
} from "./algorithm-kernel-runtime.js";
import {
  compileAlgorithmPipeline,
  executeAlgorithmPipeline
} from "./algorithm-pipeline.js";
import {
  cloneTypedValue,
  createTypedValue,
  isTypedValue,
  snapshotValue
} from "./types.js";
import {
  RESEARCH_ALGORITHM_FAMILIES,
  researchAlgorithmFamily
} from "./research-algorithm-pack.js";

export const RESEARCH_LAB_VIEWS = Object.freeze([
  "algorithm",
  "comparison",
  "pipeline",
  "geography"
]);

export const RESEARCH_LAB_GEOGRAPHY_LAYERS = Object.freeze([
  Object.freeze({ id: "macro-landmass", label: "Macro Landmass" }),
  Object.freeze({ id: "environmental-fields", label: "Environmental Fields" }),
  Object.freeze({ id: "k1-primary-natural-features", label: "K1 Primary Natural Features" }),
  Object.freeze({ id: "biome-architecture", label: "Biome Architecture" }),
  Object.freeze({ id: "biome-ecotone", label: "Biome / Ecotone" }),
  Object.freeze({ id: "k2-secondary-features", label: "K2 Secondary Features" })
]);

export const DEFAULT_RESEARCH_LAB_BOUNDS = Object.freeze({
  x: 0,
  y: 0,
  width: 8,
  height: 8
});

export const DEFAULT_RESEARCH_LAB_SEED = 4511;
export const RESEARCH_LAB_MAX_CELLS = 4096;

const DEFAULT_REGION_IDENTITY = "research-lab-region";
const DEFAULT_PIPELINE_ID = "research-lab";
const DEFAULT_NODE_ID = "research-lab";
const DEFAULT_DEFINITION_HASH = "worldgen45-research-lab-context-v1";
const GEOGRAPHY_PAIR = Object.freeze([
  "worldgen45-showcase:world-01-climate-grid",
  "worldgen45-showcase:world-17-climate-grid-chunked"
]);

function isPlainObject(value) {
  if (!value || typeof value !== "object") return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function localIdOf(resource) {
  return String(resource?.localId || resource?.id || "").split(":").at(-1);
}

function resourceIdentity(resource) {
  return String(resource?.id || resource?.resourceId || "");
}

function errorCode(message, fallback = "research-lab-error") {
  const text = String(message || "");
  if (/未解決|解決できません|存在しません|ありません|unknown|missing/i.test(text)) return "unresolved-reference";
  if (/型|typed|port contract|input port/i.test(text)) return "incompatible-typed-port";
  if (/seed|worldSeed|有限|bounds|領域|context|backend/i.test(text)) return "invalid-context";
  if (/param|params/i.test(text)) return "invalid-params";
  return fallback;
}

function failure(error, fallbackCode = "research-lab-error", extra = {}) {
  const message = String(error?.message || error || "Research Lab operation failed");
  return Object.freeze({
    status: "error",
    code: error?.code || errorCode(message, fallbackCode),
    message,
    ...extra
  });
}

function validateSeed(value, path = "$seed") {
  const number = Number(value);
  if (!Number.isInteger(number) || number < 0 || number > 0xffffffff) {
    throw new Error(`${path}は0〜4294967295の整数が必要です`);
  }
  return number >>> 0;
}

function validateBounds(value, path = "$bounds") {
  if (!isPlainObject(value)) throw new Error(`${path}にはbounds objectが必要です`);
  for (const key of ["x", "y", "width", "height"]) {
    if (!Number.isInteger(value[key]) || !Number.isFinite(value[key])) {
      throw new Error(`${path}.${key}には有限の整数が必要です`);
    }
  }
  const normalized = normalizeExecutionBounds(value, path);
  if (normalized.width * normalized.height > RESEARCH_LAB_MAX_CELLS) {
    throw new Error(`${path}はResearch Labでは${RESEARCH_LAB_MAX_CELLS}セル以下にしてください`);
  }
  return normalized;
}

function validateIdentity(value, path = "$identity") {
  const identity = String(value || "");
  if (!identity || identity.length > 256 || !/^[A-Za-z0-9][A-Za-z0-9:_./-]*$/.test(identity)) {
    throw new Error(`${path}には安全なstable identityが必要です`);
  }
  return identity;
}

function cloneForCaller(value, path = "$value") {
  return snapshotValue(value, path);
}

function typedValueDigestInput(value, seen = new WeakSet()) {
  if (value === undefined) return { undefined: true };
  if (value === null || typeof value === "string" || typeof value === "boolean") return value;
  if (typeof value === "number") return Number.isFinite(value) ? value : { nonFinite: String(value) };
  if (typeof value === "bigint") return { bigint: String(value) };
  if (typeof value === "function" || typeof value === "symbol") return { executable: typeof value };
  if (ArrayBuffer.isView(value)) {
    return {
      typedArray: value.constructor?.name || "TypedArray",
      length: value.length,
      byteLength: value.byteLength,
      bytes: value
    };
  }
  if (value instanceof ArrayBuffer) return { arrayBuffer: value.byteLength, bytes: new Uint8Array(value) };
  if (seen.has(value)) return { cycle: true };
  seen.add(value);
  const result = Array.isArray(value)
    ? value.map(child => typedValueDigestInput(child, seen))
    : Object.fromEntries(Object.keys(value).sort().map(key => [key, typedValueDigestInput(value[key], seen)]));
  seen.delete(value);
  return result;
}

async function digestValue(value) {
  const digestable = typedValueDigestInput(value);
  const replaceBytes = async current => {
    if (current && typeof current === "object") {
      if (ArrayBuffer.isView(current)) return { byteHash: await sha256Hex(new Uint8Array(current.buffer, current.byteOffset, current.byteLength)), length: current.length };
      if (current instanceof ArrayBuffer) return { byteHash: await sha256Hex(new Uint8Array(current)) };
      if (Array.isArray(current)) return Promise.all(current.map(replaceBytes));
      const entries = await Promise.all(Object.entries(current).map(async ([key, child]) => [key, await replaceBytes(child)]));
      return Object.fromEntries(entries);
    }
    return current;
  };
  return replaceBytes(digestable);
}

async function valueHash(value) {
  return sha256Hex(stableStringify(await digestValue(value)));
}

function portSignature(ports = {}) {
  return Object.fromEntries(Object.entries(ports).sort(([left], [right]) => left.localeCompare(right)).map(([name, port]) => [name, {
    type: port.type,
    required: port.required !== false,
    ...(port.maxItems === undefined ? {} : { maxItems: port.maxItems })
  }]));
}

function contractSignature(definition) {
  return stableStringify({
    inputs: portSignature(definition?.inputs),
    outputs: portSignature(definition?.outputs)
  });
}

function inputGridPayload(bounds, data, metadata = {}) {
  return {
    bounds,
    width: bounds.width,
    height: bounds.height,
    data,
    ...metadata
  };
}

function pointItems(bounds) {
  const points = [
    { id: "north-west", x: bounds.x + 1, y: bounds.y + 1 },
    { id: "north-east", x: bounds.x + Math.max(1, bounds.width - 2), y: bounds.y + 1 },
    { id: "south-west", x: bounds.x + 1, y: bounds.y + Math.max(1, bounds.height - 2) },
    { id: "south-east", x: bounds.x + Math.max(1, bounds.width - 2), y: bounds.y + Math.max(1, bounds.height - 2) },
    { id: "center", x: bounds.x + Math.floor(bounds.width / 2), y: bounds.y + Math.floor(bounds.height / 2) }
  ];
  const seen = new Set();
  return points.filter(point => {
    const key = `${point.x}:${point.y}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function roomItems(bounds) {
  const width = Math.max(1, Math.min(3, bounds.width - 2));
  const height = Math.max(1, Math.min(3, bounds.height - 2));
  const maxX = bounds.x + Math.max(0, bounds.width - width);
  const maxY = bounds.y + Math.max(0, bounds.height - height);
  return [
    { id: "room-a", bounds: { x: bounds.x, y: bounds.y, width, height } },
    { id: "room-b", bounds: { x: maxX, y: maxY, width, height } },
    { id: "room-c", bounds: { x: bounds.x + Math.floor((bounds.width - width) / 2), y: bounds.y + Math.floor((bounds.height - height) / 2), width, height } }
  ].filter((room, index, rows) => rows.findIndex(candidate => stableStringify(candidate.bounds) === stableStringify(room.bounds)) === index);
}

function graphPayload(bounds) {
  const points = pointItems(bounds);
  const edges = points.slice(1).map((point, index) => ({
    id: `edge-${index + 1}`,
    from: index,
    to: index + 1,
    weight: Math.hypot(point.x - points[index].x, point.y - points[index].y)
  }));
  return { bounds, points, edges, triangles: [] };
}

function featurePayload(bounds) {
  const right = Math.max(bounds.x, bounds.x + bounds.width - 2);
  const bottom = Math.max(bounds.y, bounds.y + bounds.height - 2);
  return {
    bounds,
    items: [
      { id: "feature-a", shape: "rectangle", bounds: { x: bounds.x, y: bounds.y, width: Math.max(1, Math.min(2, bounds.width)), height: Math.max(1, Math.min(2, bounds.height)) }, values: [-2, 1, 3, 4] },
      { id: "feature-b", shape: "rectangle", bounds: { x: right, y: bottom, width: 1, height: 1 }, values: [2, -1, 0, 5] },
      { id: "feature-c", shape: "point", x: bounds.x + Math.floor(bounds.width / 2), y: bounds.y + Math.floor(bounds.height / 2), values: [1, 1, -2, 2] }
    ]
  };
}

function constraintPayload(bounds, kind) {
  const boolean = ["sat-style-constraint", "asp-style-constraint"].includes(kind);
  const domain = boolean ? [true, false] : [0, 1];
  const variables = boolean
    ? [{ id: "a", domain }, { id: "b", domain }]
    : [{ id: "a", domain }, { id: "b", domain }];
  const payload = {
    bounds,
    variables,
    constraints: boolean ? [] : [{ id: "different", type: "not-equal", variables: ["a", "b"] }]
  };
  if (kind === "sat-style-constraint") {
    payload.clauses = [[{ variable: "a", value: true }, { variable: "b", value: true }]];
  } else if (kind === "asp-style-constraint") {
    payload.facts = [{ variable: "a", value: true }];
    payload.rules = [{ id: "derive-b", head: { variable: "b", value: true }, body: [{ variable: "a", value: true }] }];
  } else if (kind === "mixed-integer-repair") {
    payload.variables = Array.from({ length: Math.min(4, bounds.width * bounds.height) }, (_, index) => ({
      id: `cell-${index}`,
      domain: [0, 1],
      index
    }));
    payload.constraints = payload.variables.length > 1
      ? [{ id: "different", type: "not-equal", variables: ["cell-0", "cell-1"] }]
      : [];
    payload.target = Array.from({ length: bounds.width * bounds.height }, () => 0);
  }
  return payload;
}

function tileDomainPayload(bounds, seed, kind) {
  const cells = bounds.width * bounds.height;
  const data = Int8Array.from({ length: cells }, (_, index) => ((index + seed) % 5 === 0 && kind !== "evolutionary-wfc" ? -1 : (index + seed) % 2));
  const adjacency = Object.fromEntries(["north", "east", "south", "west"].map(direction => [direction, {
    0: [0, 1],
    1: [0, 1]
  }]));
  return inputGridPayload(bounds, data, { tiles: [0, 1], adjacency });
}

function categoricalPayload(bounds, seed) {
  const cells = bounds.width * bounds.height;
  const data = Uint8Array.from({ length: cells }, (_, index) => (index + seed) % 2);
  return inputGridPayload(bounds, data, { states: [0, 1] });
}

function scalarPayload(bounds, seed) {
  const cells = bounds.width * bounds.height;
  const data = Float32Array.from({ length: cells }, (_, index) => ((index * 17 + seed) % 101) / 100);
  return inputGridPayload(bounds, data);
}

function makeInput(type, bounds, seed, kind) {
  if (type === "region-bounds") return createTypedValue(type, bounds);
  if (type === "tile-domain") return createTypedValue(type, tileDomainPayload(bounds, seed, kind));
  if (type === "binary-mask") {
    const cells = bounds.width * bounds.height;
    return createTypedValue(type, inputGridPayload(bounds, Uint8Array.from({ length: cells }, (_, index) => ((index + seed) % 3 === 0 ? 1 : 0))));
  }
  if (type === "categorical-field") return createTypedValue(type, categoricalPayload(bounds, seed));
  if (type === "scalar-field") return createTypedValue(type, scalarPayload(bounds, seed));
  if (type === "point-set") {
    const items = pointItems(bounds);
    return createTypedValue(type, { bounds, items, count: items.length });
  }
  if (type === "graph") return createTypedValue(type, graphPayload(bounds));
  if (type === "room-set") {
    const items = roomItems(bounds);
    return createTypedValue(type, { bounds, items, count: items.length });
  }
  if (type === "feature-set") {
    const payload = featurePayload(bounds);
    return createTypedValue(type, { ...payload, count: payload.items.length });
  }
  if (type === "symbol-sequence") {
    return createTypedValue(type, {
      bounds,
      symbols: ["A"],
      count: 1,
      rules: { A: "AB", B: "A" }
    });
  }
  if (type === "constraint-domain") return createTypedValue(type, constraintPayload(bounds, kind));
  throw new Error(`Research Labが未対応のinput typeです: ${type}`);
}

function defaultInputs(definition, bounds, seed) {
  const result = {};
  for (const [name, port] of Object.entries(definition?.inputs || {})) {
    if (!port.required) continue;
    result[name] = makeInput(port.type, bounds, seed, definition.kind);
  }
  return Object.freeze(result);
}

function outputTypeList(outputs = {}) {
  return Object.values(outputs).map(port => port.type);
}

function resourceRow(resource, type, definition = resource) {
  const localId = localIdOf(resource);
  const kind = type === "algorithmKernel" ? String(resource.kind || "") : null;
  const row = {
    resourceType: type,
    resourceIdentity: resourceIdentity(resource),
    localId,
    id: localId,
    name: String(resource.name || localId),
    description: String(resource.description || ""),
    kind,
    family: kind ? researchAlgorithmFamily(kind) : null,
    preset: type === "algorithmKernel" && localId.startsWith("preset-"),
    definitionHash: definition?.definitionHash || resource.definitionHash || null,
    inputTypes: Object.values(resource.inputs || {}).map(port => port.type),
    outputTypes: outputTypeList(resource.outputs),
    raw: definition?.raw === true || resource.raw === true,
    playable: definition?.playable === true || resource.playable === true,
    costClass: definition?.costClass || resource.costClass || null
  };
  if (type === "algorithmKernel") {
    const hasParams = definition?.params !== undefined;
    row.params = hasParams ? cloneForCaller(definition.params, `$algorithm.${localId}.params`) : null;
    row.parameterDefaults = hasParams ? cloneForCaller(definition.params, `$algorithm.${localId}.parameterDefaults`) : null;
    row.parameterConstraints = definition?.parameterConstraints === undefined
      ? null
      : cloneForCaller(definition.parameterConstraints, `$algorithm.${localId}.parameterConstraints`);
    row.budget = cloneForCaller(definition?.budget || {}, `$algorithm.${localId}.budget`);
  }
  return Object.freeze(row);
}

function stageTypedValue(value) {
  if (!isTypedValue(value)) return null;
  const payload = value.value && typeof value.value === "object" ? value.value : {};
  const rawData = payload.data;
  const data = rawData && typeof rawData.length === "number"
    ? Array.from(rawData).slice(0, RESEARCH_LAB_MAX_CELLS)
    : null;
  return {
    type: value.type,
    bounds: payload.bounds || null,
    width: payload.width || payload.bounds?.width || null,
    height: payload.height || payload.bounds?.height || null,
    count: Number.isInteger(payload.count) ? payload.count : (Array.isArray(payload.items) ? payload.items.length : null),
    data,
    rasterHash: payload.rasterHash || null,
    algorithm: payload.algorithm || null
  };
}

function geographyLayerSummary(view, root) {
  const fields = Object.entries(view.fieldSnapshots || {}).map(([id, value]) => ({
    id,
    label: id.split(":").at(-1),
    stage: "environmental-fields",
    resourceIdentity: id,
    value: stageTypedValue(value)
  }));
  const k1 = Object.entries(view.primaryNaturalFeatures || {}).map(([id, value]) => ({ id, label: id.split(":").at(-1), stage: "k1-primary-natural-features", resourceIdentity: id, value: stageTypedValue(value) }));
  const ecotones = Object.entries(view.ecotonePlans || {}).map(([id, value]) => ({ id, label: id.split(":").at(-1), stage: "biome-ecotone", resourceIdentity: id, value: stageTypedValue(value) }));
  const k2 = Object.entries(view.secondaryFeatures || {}).map(([id, value]) => ({ id, label: id.split(":").at(-1), stage: "k2-secondary-features", resourceIdentity: id, value: stageTypedValue(value) }));
  return [
    { id: "macro-landmass", label: "Macro Landmass", stage: "macro-landmass", resourceIdentity: root.landmass, value: stageTypedValue(view.landmassSnapshot) },
    ...fields,
    ...k1,
    { id: "biome-architecture", label: "Biome Architecture", stage: "biome-architecture", resourceIdentity: root.biomeArchitecture, value: stageTypedValue(view.biomeAssignment) },
    ...ecotones,
    ...k2
  ];
}

function contextSnapshot(context, identity) {
  return Object.freeze({
    worldSeed: context.worldSeed,
    seed: context.seed,
    bounds: context.bounds,
    canonicalCoordinates: context.canonicalCoordinates,
    regionIdentity: identity.regionIdentity,
    regionAssignmentIdentity: identity.regionAssignmentIdentity,
    algorithmMode: context.mode,
    backend: context.backend,
    pipelineId: context.pipelineId,
    nodeId: context.nodeId,
    definitionHash: context.definitionHash
  });
}

function identityOptions(options = {}, defaults = {}) {
  const regionIdentity = validateIdentity(options.regionIdentity ?? defaults.regionIdentity ?? DEFAULT_REGION_IDENTITY, "$regionIdentity");
  const regionAssignmentIdentity = validateIdentity(options.regionAssignmentIdentity ?? defaults.regionAssignmentIdentity ?? regionIdentity, "$regionAssignmentIdentity");
  return { regionIdentity, regionAssignmentIdentity };
}

export class ResearchLabService {
  constructor(runtime, { defaultSeed = DEFAULT_RESEARCH_LAB_SEED, defaultBounds = DEFAULT_RESEARCH_LAB_BOUNDS } = {}) {
    if (!runtime || typeof runtime.resource !== "function") throw new Error("ResearchLabServiceには専用のMod3Runtimeが必要です");
    this.runtime = runtime;
    this.defaultSeed = validateSeed(defaultSeed, "$defaultSeed");
    this.defaultBounds = validateBounds(defaultBounds, "$defaultBounds");
  }

  listAlgorithms({ search = "", family = "all", includePresets = true } = {}) {
    const query = String(search || "").trim().toLowerCase();
    if (family !== "all" && !RESEARCH_ALGORITHM_FAMILIES.includes(family)) throw new Error(`未知のAlgorithm familyです: ${family}`);
    return Object.freeze([...(this.runtime.resources.get("algorithmKernel")?.values() || [])]
      .map(resource => resourceRow(this.runtime.materializeAlgorithmKernel(resource.id), "algorithmKernel"))
      .filter(row => includePresets || !row.preset)
      .filter(row => family === "all" || row.family === family)
      .filter(row => !query || [row.id, row.resourceIdentity, row.kind, row.family, row.name, row.description].some(value => String(value || "").toLowerCase().includes(query)))
      .sort((left, right) => left.resourceIdentity.localeCompare(right.resourceIdentity)));
  }

  listPipelines({ search = "" } = {}) {
    const query = String(search || "").trim().toLowerCase();
    return Object.freeze([...(this.runtime.resources.get("algorithmPipeline")?.values() || [])]
      .map(resource => resourceRow(resource, "algorithmPipeline"))
      .filter(row => !query || [row.id, row.resourceIdentity, row.name, row.description].some(value => String(value || "").toLowerCase().includes(query)))
      .sort((left, right) => left.resourceIdentity.localeCompare(right.resourceIdentity)));
  }

  listGeographies({ search = "" } = {}) {
    const query = String(search || "").trim().toLowerCase();
    return Object.freeze([...(this.runtime.resources.get("worldGeography")?.values() || [])]
      .map(resource => resourceRow(resource, "worldGeography"))
      .map(row => {
        const root = this.runtime.materializeWorldGeography(row.resourceIdentity);
        return Object.freeze({
          ...row,
          backend: root.backend?.mode || "fixed",
          chunkSize: root.backend?.chunkSize || null,
          landmass: root.landmass,
          biomeArchitecture: root.biomeArchitecture,
          fieldCount: root.fields?.length || 0,
          primaryNetworkCount: root.networks?.length || 0,
          ecotoneCount: root.ecotones?.length || 0,
          bounds: root.settlementIntent?.bounds || null
        });
      })
      .filter(row => !query || [row.id, row.resourceIdentity, row.name, row.backend, row.landmass, row.biomeArchitecture].some(value => String(value || "").toLowerCase().includes(query)))
      .sort((left, right) => left.resourceIdentity.localeCompare(right.resourceIdentity)));
  }

  catalogSnapshot() {
    return Object.freeze({
      algorithms: this.listAlgorithms(),
      canonicalAlgorithmCount: this.listAlgorithms({ includePresets: false }).length,
      presetAlgorithmCount: this.listAlgorithms().filter(row => row.preset).length,
      pipelineCount: this.listPipelines().length,
      geographyCount: this.listGeographies().length,
      families: Object.freeze([...RESEARCH_ALGORITHM_FAMILIES])
    });
  }

  _kernel(id) {
    const requested = String(id || "");
    if (!requested) throw new Error("algorithmKernel resource identityが必要です");
    const resource = this.runtime.resource("algorithmKernel", requested);
    if (!resource) throw new Error(`algorithmKernel resourceがありません: ${requested}`);
    const definition = this.runtime.materializeAlgorithmKernel(requested);
    if (!definition?.raw || !this.runtime.algorithmKernelRegistry?.resolve(definition.kind, { required: false })) {
      throw new Error(`Algorithm kernel ${requested}はhost allowlistにありません`);
    }
    return { resource, definition };
  }

  _context(options = {}, overrides = {}) {
    const bounds = validateBounds(options.bounds ?? this.defaultBounds, "$bounds");
    const worldSeed = validateSeed(options.worldSeed ?? options.seed ?? this.defaultSeed, "$worldSeed");
    const identity = identityOptions(options, overrides);
    const mode = options.algorithmMode ?? options.executionMode ?? "raw";
    if (!["raw", "playable"].includes(mode)) throw new Error(`algorithmModeが不正です: ${String(mode)}`);
    const backend = options.backend ?? "fixed";
    if (!["fixed", "chunked"].includes(backend)) throw new Error(`backendが不正です: ${String(backend)}`);
    const context = createExecutionContext({
      worldSeed,
      regionId: identity.regionIdentity,
      pipelineId: options.pipelineId ?? overrides.pipelineId ?? DEFAULT_PIPELINE_ID,
      nodeId: options.nodeId ?? overrides.nodeId ?? DEFAULT_NODE_ID,
      algorithmMode: mode,
      backend,
      definitionHash: options.definitionHash ?? overrides.definitionHash ?? DEFAULT_DEFINITION_HASH,
      bounds,
      canonicalCoordinates: options.canonicalCoordinates ?? bounds,
      budget: options.budget,
      maxMemoryBytes: options.maxMemoryBytes,
      maxOutputCells: options.maxOutputCells
    });
    return { context, identity };
  }

  async _runKernel(id, options = {}, { compare = false } = {}) {
    const { resource, definition } = this._kernel(id);
    const { context, identity } = this._context(options, compare ? {
      regionIdentity: options.regionIdentity,
      regionAssignmentIdentity: options.regionAssignmentIdentity,
      pipelineId: "same-seed-comparison",
      nodeId: "same-seed-comparison",
      definitionHash: "worldgen45-research-lab-comparison-context-v1"
    } : {});
    if (context.mode === "playable" && !definition.playable) throw new Error(`Algorithm kernel ${id}はPlayable variantを提供しません`);
    const inputs = options.inputs === undefined
      ? defaultInputs(definition, context.bounds, context.worldSeed)
      : Object.freeze(Object.fromEntries(Object.entries(options.inputs).map(([name, value]) => [name, cloneTypedValue(value, { path: `$inputs.${name}` })])));
    const run = () => executeAlgorithmKernel(definition, inputs, {
      registry: this.runtime.algorithmKernelRegistry,
      context
    });
    const first = run();
    const second = run();
    const firstHash = await valueHash(first.outputs);
    const secondHash = await valueHash(second.outputs);
    const deterministicRerun = firstHash === secondHash;
    const outputEntries = await Promise.all(Object.entries(first.outputs).map(async ([name, value]) => [name, {
      type: value.type,
      hash: await valueHash(value),
      bounds: value.value?.bounds || null,
      width: value.value?.width || value.value?.bounds?.width || null,
      height: value.value?.height || value.value?.bounds?.height || null,
      count: Number.isInteger(value.value?.count) ? value.value.count : (Array.isArray(value.value?.items) ? value.value.items.length : null)
    }]));
    const result = {
      status: deterministicRerun ? "ready" : "error",
      ...(deterministicRerun ? {} : { code: "nondeterministic-rerun", message: "同一contextの再実行で出力hashが一致しません" }),
      resourceType: "algorithmKernel",
      resourceIdentity: resource.id,
      kind: definition.kind,
      family: researchAlgorithmFamily(definition.kind),
      definitionHash: resource.definitionHash || definition.definitionHash || null,
      outputType: Object.values(first.outputs)[0]?.type || null,
      outputTypes: Object.values(first.outputs).map(value => value.type),
      outputHash: firstHash,
      rerunOutputHash: secondHash,
      outputs: Object.fromEntries(outputEntries),
      context: contextSnapshot(context, identity),
      seed: context.worldSeed,
      bounds: context.bounds,
      inputContract: portSignature(definition.inputs),
      inputs: Object.fromEntries(Object.entries(inputs).map(([name, value]) => [name, { type: value.type, bounds: value.value?.bounds || null }])),
      requiredHalo: first.requiredHalo,
      budget: first.budget,
      deterministicRerun
    };
    return Object.freeze(result);
  }

  async runAlgorithm(id, options = {}) {
    try {
      return await this._runKernel(id, options);
    } catch (error) {
      return failure(error);
    }
  }

  async compareAlgorithms(leftId, rightId, options = {}) {
    try {
      const left = this._kernel(leftId);
      const right = this._kernel(rightId);
      const leftContract = contractSignature(left.definition);
      const rightContract = contractSignature(right.definition);
      const shared = this._context(options, {
        regionIdentity: options.regionIdentity,
        regionAssignmentIdentity: options.regionAssignmentIdentity,
        pipelineId: "same-seed-comparison",
        nodeId: "same-seed-comparison",
        definitionHash: "worldgen45-research-lab-comparison-context-v1"
      });
      const sharedContext = contextSnapshot(shared.context, shared.identity);
      if (leftContract !== rightContract) {
        return Object.freeze({
          status: "incompatible",
          code: "incompatible-typed-port",
          message: "選択したAlgorithmのtyped input/output contractが一致しないため実行しません",
          changedDimension: "algorithmKernel.resourceIdentity",
          context: sharedContext,
          left: { resourceIdentity: left.resource.id, inputContract: portSignature(left.definition.inputs), outputContract: portSignature(left.definition.outputs) },
          right: { resourceIdentity: right.resource.id, inputContract: portSignature(right.definition.inputs), outputContract: portSignature(right.definition.outputs) },
          contextParity: true,
          deterministicRerun: false
        });
      }
      const runOptions = {
        ...options,
        bounds: shared.context.bounds,
        worldSeed: shared.context.worldSeed,
        regionIdentity: shared.identity.regionIdentity,
        regionAssignmentIdentity: shared.identity.regionAssignmentIdentity,
        algorithmMode: shared.context.mode,
        backend: shared.context.backend,
        pipelineId: shared.context.pipelineId,
        nodeId: shared.context.nodeId,
        definitionHash: shared.context.definitionHash
      };
      const [leftRun, rightRun] = await Promise.all([
        this._runKernel(leftId, runOptions, { compare: true }),
        this._runKernel(rightId, runOptions, { compare: true })
      ]);
      const contextParity = stableStringify(leftRun.context) === stableStringify(rightRun.context);
      const deterministicRerun = leftRun.deterministicRerun && rightRun.deterministicRerun;
      if (!contextParity) return failure(new Error("Same Seed Comparisonのcontextが一致しません"), "comparison-context-mismatch", { left: leftRun, right: rightRun });
      return Object.freeze({
        status: "ready",
        changedDimension: "algorithmKernel.resourceIdentity",
        context: sharedContext,
        contextParity,
        deterministicRerun,
        outputTypeParity: leftRun.outputType === rightRun.outputType,
        left: leftRun,
        right: rightRun
      });
    } catch (error) {
      return failure(error);
    }
  }

  inspectPipeline(id) {
    try {
      const requested = String(id || "");
      const resource = this.runtime.resource("algorithmPipeline", requested);
      if (!resource) throw new Error(`algorithmPipeline resourceがありません: ${requested}`);
      const definition = this.runtime.materializeAlgorithmPipeline(requested);
      const compiled = compileAlgorithmPipeline(definition, {
        registry: this.runtime.algorithmKernelRegistry,
        adapterRegistry: this.runtime.algorithmAdapterRegistry,
        resolveKernel: reference => this.runtime.materializeAlgorithmKernel(reference)
      });
      return Object.freeze({
        status: "ready",
        resourceType: "algorithmPipeline",
        resourceIdentity: resource.id,
        name: resource.name || localIdOf(resource),
        description: resource.description || "",
        definitionHash: resource.definitionHash || definition.definitionHash || null,
        canonicalStrategy: compiled.canonicalStrategy,
        requiredHalo: compiled.requiredHalo,
        depth: compiled.depth,
        budget: compiled.budget,
        inputs: cloneForCaller(compiled.inputs, "$pipeline.inputs"),
        outputs: cloneForCaller(compiled.outputs, "$pipeline.outputs"),
        nodes: Object.freeze(compiled.nodes.map(node => Object.freeze({
          id: node.id,
          kind: node.kind,
          reference: cloneForCaller(node.reference, `$pipeline.nodes.${node.id}.reference`),
          kernelKind: node.kind === "kernel" ? node.definition.kind : null,
          kernelResourceIdentity: node.kind === "kernel" ? node.definition.id : null,
          adapterIdentity: node.kind === "adapter" ? node.reference || node.definition.kind : null,
          resourceIdentity: node.kind === "kernel" ? node.definition.id : node.reference || node.definition.kind,
          definitionHash: node.kind === "kernel"
            ? this.runtime.resource("algorithmKernel", node.definition.id)?.definitionHash || node.definition.definitionHash || null
            : node.definition.definitionHash || null,
          inputs: portSignature(node.definition.inputs),
          outputs: portSignature(node.definition.outputs),
          literalInputPorts: Object.keys(node.literalInputs),
          literalInputs: cloneForCaller(node.literalInputs, `$pipeline.nodes.${node.id}.literalInputs`),
          params: cloneForCaller(node.params, `$pipeline.nodes.${node.id}.params`),
          requiredHalo: node.requiredHalo
        }))),
        edges: cloneForCaller(compiled.edges, "$pipeline.edges").map(edge => Object.freeze({
          ...edge,
          label: `${edge.from.node}.${edge.from.port} → ${edge.to.node}.${edge.to.port}`
        })),
        nodeOrder: Object.freeze(compiled.order.map(node => node.id)),
        unresolvedReferences: Object.freeze([]),
        typeMismatches: Object.freeze([]),
        editor: "inspection-only"
      });
    } catch (error) {
      return failure(error, errorCode(error?.message, "pipeline-inspection-error"), { resourceType: "algorithmPipeline", resourceIdentity: String(id || "") });
    }
  }

  async runPipeline(id, options = {}) {
    try {
      const requested = String(id || "");
      const resource = this.runtime.resource("algorithmPipeline", requested);
      if (!resource) throw new Error(`algorithmPipeline resourceがありません: ${requested}`);
      const definition = this.runtime.materializeAlgorithmPipeline(requested);
      const { context, identity } = this._context({
        ...options,
        bounds: options.bounds || this.defaultBounds,
        pipelineId: options.pipelineId || requested,
        nodeId: options.nodeId || "pipeline-run"
      });
      const run = () => executeAlgorithmPipeline(definition, {
        registry: this.runtime.algorithmKernelRegistry,
        adapterRegistry: this.runtime.algorithmAdapterRegistry,
        resolveKernel: reference => this.runtime.materializeAlgorithmKernel(reference),
        context
      });
      const first = run();
      const second = run();
      const outputHash = await valueHash(first.outputs);
      const rerunOutputHash = await valueHash(second.outputs);
      const outputEntries = await Promise.all(Object.entries(first.outputs).map(async ([name, value]) => [name, {
        type: value.type,
        hash: await valueHash(value),
        bounds: value.value?.bounds || null,
        width: value.value?.width || value.value?.bounds?.width || null,
        height: value.value?.height || value.value?.bounds?.height || null,
        count: Number.isInteger(value.value?.count) ? value.value.count : (Array.isArray(value.value?.items) ? value.value.items.length : null)
      }]));
      return Object.freeze({
        status: outputHash === rerunOutputHash ? "ready" : "error",
        ...(outputHash === rerunOutputHash ? {} : { code: "nondeterministic-rerun", message: "Pipeline再実行の出力hashが一致しません" }),
        resourceType: "algorithmPipeline",
        resourceIdentity: resource.id,
        definitionHash: resource.definitionHash || definition.definitionHash || null,
        outputType: Object.values(first.outputs)[0]?.type || null,
        outputTypes: Object.values(first.outputs).map(value => value.type),
        outputHash,
        rerunOutputHash,
        outputs: Object.fromEntries(outputEntries),
        context: contextSnapshot(context, identity),
        nodeOrder: first.nodeOrder,
        trace: first.trace,
        canonicalStrategy: first.canonicalStrategy,
        budget: first.budget,
        deterministicRerun: outputHash === rerunOutputHash
      });
    } catch (error) {
      return failure(error);
    }
  }

  _geographyConfig(id, options = {}) {
    const requested = String(id || "");
    const resource = this.runtime.resource("worldGeography", requested);
    if (!resource) throw new Error(`worldGeography resourceがありません: ${requested}`);
    const root = this.runtime.materializeWorldGeography(requested);
    const bounds = validateBounds(options.bounds || root.settlementIntent?.bounds || this.defaultBounds, "$geography.bounds");
    const worldSeed = validateSeed(options.worldSeed ?? options.seed ?? this.defaultSeed, "$geography.worldSeed");
    const regionIdentity = validateIdentity(options.regionIdentity || `research-${localIdOf(resource)}`, "$geography.regionIdentity");
    const assignment = options.regionAssignment || {
      identity: regionIdentity,
      bounds,
      architectureId: root.architecture
    };
    if (!isPlainObject(assignment)) throw new Error("$geography.regionAssignmentにはobjectが必要です");
    return { resource, root, bounds, worldSeed, regionIdentity, assignment };
  }

  async materializeGeography(id, options = {}) {
    try {
      const config = this._geographyConfig(id, options);
      const plan = this.runtime.createWorldGeographyPlan(config.resource.id, {
        regionAssignment: config.assignment,
        bounds: config.bounds,
        worldSeed: config.worldSeed
      });
      const view = this.runtime.materializeWorldGeographyPlan(plan, { worldSeed: config.worldSeed });
      const layers = geographyLayerSummary(view, config.root);
      const stageHashes = {};
      for (const row of layers) stageHashes[row.id] = row.value ? await valueHash(row.value) : null;
      const selectedRaster = layers.find(row => row.value?.data && ["biome-architecture", "environmental-fields", "macro-landmass"].includes(row.stage)) || layers.find(row => row.value?.data);
      return Object.freeze({
        status: "ready",
        resourceType: "worldGeography",
        resourceIdentity: config.resource.id,
        name: config.resource.name || localIdOf(config.resource),
        definitionHash: config.resource.definitionHash || config.root.definitionHash || null,
        materializedHash: view.materializedHash,
        seed: config.worldSeed,
        backend: view.backendPolicy?.mode || config.root.backend?.mode || "fixed",
        chunkSize: view.backendPolicy?.chunkSize || config.root.backend?.chunkSize || null,
        bounds: view.canonicalBounds,
        regionIdentity: view.regionIdentity,
        regionAssignmentIdentity: view.regionAssignment?.identity || config.assignment.identity || config.regionIdentity,
        stageOrder: view.stageOrder,
        layers: Object.freeze(layers.map(row => Object.freeze({ ...row, value: row.value ? Object.freeze(row.value) : null }))),
        stageHashes: Object.freeze(stageHashes),
        preview: selectedRaster?.value ? Object.freeze({
          sourceLayer: selectedRaster.id,
          type: selectedRaster.value.type,
          bounds: selectedRaster.value.bounds,
          width: selectedRaster.value.width,
          height: selectedRaster.value.height,
          data: Object.freeze(selectedRaster.value.data || [])
        }) : null,
        viewStatus: view.status,
        provenance: "actual-runtime-materialization"
      });
    } catch (error) {
      return failure(error, "geography-preview-error", { resourceType: "worldGeography", resourceIdentity: String(id || "") });
    }
  }

  async compareGeographyBackends({ worldSeed = this.defaultSeed } = {}) {
    try {
      const [fixedId, chunkedId] = GEOGRAPHY_PAIR;
      const fixed = await this.materializeGeography(fixedId, { worldSeed, regionIdentity: "research-lab-region-01" });
      const chunked = await this.materializeGeography(chunkedId, { worldSeed, regionIdentity: "research-lab-region-01" });
      if (fixed.status !== "ready" || chunked.status !== "ready") return failure(new Error("Fixed/Chunked Geographyのmaterializationに失敗しました"), "geography-preview-error", { fixed, chunked });
      const stageParity = stableStringify(fixed.stageHashes) === stableStringify(chunked.stageHashes);
      const contextParity = fixed.seed === chunked.seed
        && stableStringify(fixed.bounds) === stableStringify(chunked.bounds)
        && fixed.regionIdentity === chunked.regionIdentity
        && fixed.regionAssignmentIdentity === chunked.regionAssignmentIdentity;
      return Object.freeze({
        status: stageParity && contextParity ? "ready" : "error",
        ...(stageParity && contextParity ? {} : { code: "geography-parity-mismatch", message: "Fixed/Chunked stage parityまたはcontext parityが一致しません" }),
        seed: fixed.seed,
        bounds: fixed.bounds,
        regionIdentity: fixed.regionIdentity,
        regionAssignmentIdentity: fixed.regionAssignmentIdentity,
        contextParity,
        stageParity,
        fixed,
        chunked
      });
    } catch (error) {
      return failure(error, "geography-preview-error");
    }
  }
}

export function createResearchLabService(runtime, options = {}) {
  return new ResearchLabService(runtime, options);
}
