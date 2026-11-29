import { createIncrementalHash32, hashText32, stableStringify } from "../mods3/hash.js";
import { boundsContains, normalizeWorldgen45Bounds } from "./canonical-window.js";
import { normalizeSettlementIntent } from "./settlement-intent.js";
import { isTypedValue, snapshotValue } from "./types.js";
import { normalizeCoastMaterialPolicy } from './coast-material-policy.js';
import { validateK2SemanticInputIdentityVersion } from './k2-semantic-input.js';

export const WORLD_GEOGRAPHY_PLAN_VERSION = "worldgen45-gate-l-v1";

// This is the only execution topology owned by the formal GeographyPlan.
// Resource declaration order is never used as an execution order.
export const WORLD_GEOGRAPHY_STAGE_ORDER = Object.freeze([
  "macro-landmass",
  "environmental-fields",
  "world-architecture",
  "region",
  "k1-primary-natural-features",
  "settlement-intent",
  "biome-architecture",
  "ecotone-plan",
  "k2-secondary-features",
  "connector-plan"
]);

export const WORLD_GEOGRAPHY_STAGE_LABELS = Object.freeze([
  "Macro Landmass",
  "Environmental Fields",
  "World Architecture",
  "Region",
  "K1 Primary Natural Features",
  "Settlement Intent snapshot",
  "Biome Architecture",
  "Ecotone Plan",
  "K2 Secondary Features",
  "Connector Plan"
]);

export const WORLD_GEOGRAPHY_DEPENDENCY_TOPOLOGY = Object.freeze({
  direction: "upstream-to-downstream",
  cyclePolicy: "strict-acyclic-stage-order",
  stageOrder: WORLD_GEOGRAPHY_STAGE_ORDER
});

const PLAN_MATERIALIZERS = new WeakMap();
const SAFE_ID = /^[A-Za-z0-9_.:-]{1,256}$/;
const SAFE_ROLE = /^[A-Za-z0-9_.:-]{1,256}$/;
const FORBIDDEN_KEYS = new Set([
  "__proto__", "prototype", "constructor", "callback", "function", "script", "wasm", "shader",
  "worker", "filesystem", "externalurl", "gameplayscript"
]);
const HASH_EXCLUDED_KEYS = new Set([
  "cache", "_cache", "queryStats", "_queryStats", "visitOrder", "chunkVisitOrder", "workerScheduling",
  "wallClock", "timestamp", "createdAt", "updatedAt"
]);
const BIOME_K1_REQUIRED_PRODUCERS = Object.freeze({
  watershedIds: "watershed",
  distanceToCoast: "coast",
  distanceToRiver: "river",
  distanceToRidge: "ridge",
  distanceToValley: "valley"
});
const BIOME_ARCHITECTURE_K1_FIELDS = Object.freeze({
  "watershed-mosaic": Object.freeze(["watershedIds"]),
  "coast-gradient": Object.freeze(["distanceToCoast"]),
  "river-corridor": Object.freeze(["distanceToRiver"]),
  "ridge-valley": Object.freeze(["distanceToRidge", "distanceToValley"])
});

function biomeArchitectureK1Fields(strategy) {
  return BIOME_ARCHITECTURE_K1_FIELDS[strategy] || [];
}

function isPlainObject(value) {
  if (!value || typeof value !== "object") return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function fail(path, message) {
  throw new Error(`${path}: ${message}`);
}

function finiteNumber(value, path) {
  const number = Number(value);
  if (!Number.isFinite(number)) fail(path, "有限の数値が必要です");
  return number;
}

function integer(value, path) {
  const number = Number(value);
  if (!Number.isInteger(number)) fail(path, "整数が必要です");
  return number;
}

function seedValue(value, path = "$worldSeed") {
  const number = integer(value, path);
  if (number < 0 || number > 0xffffffff) fail(path, "uint32範囲の整数が必要です");
  return number >>> 0;
}

function hashLabel(label, value) {
  return `${label}-${hashText32(stableStringify(value)).toString(16).padStart(8, "0")}`;
}

function cloneData(value, path = "$data", seen = new WeakSet()) {
  if (value === null || typeof value === "boolean" || typeof value === "string") {
    if (typeof value === "string" && /^(?:javascript|vbscript|data|blob|file|https?|ftp|mailto|tel):/i.test(value)) {
      fail(path, "外部URLまたは実行URLは許可されません");
    }
    return value;
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) fail(path, "有限の数値が必要です");
    return value;
  }
  if (value === undefined || typeof value === "function" || typeof value === "symbol" || typeof value === "bigint") {
    fail(path, "JSON data-only値が必要です");
  }
  if (ArrayBuffer.isView(value) || value instanceof ArrayBuffer || value instanceof Date || value instanceof Map || value instanceof Set) {
    fail(path, "mutable runtime objectまたはTypedArrayはplan definitionへ格納できません");
  }
  if (seen.has(value)) fail(path, "循環参照は許可されません");
  if (Array.isArray(value)) {
    seen.add(value);
    const result = Object.freeze(value.map((entry, index) => cloneData(entry, `${path}[${index}]`, seen)));
    seen.delete(value);
    return result;
  }
  if (!isPlainObject(value)) fail(path, "plain data objectが必要です");
  seen.add(value);
  const result = {};
  for (const key of Object.keys(value).sort()) {
    const normalizedKey = key.toLowerCase();
    if (FORBIDDEN_KEYS.has(normalizedKey)) fail(`${path}.${key}`, "実行可能または外部接続の項目は許可されません");
    result[key] = cloneData(value[key], `${path}.${key}`, seen);
  }
  seen.delete(value);
  return Object.freeze(result);
}

function freezeData(value) {
  if (value === null || typeof value !== "object") return value;
  if (ArrayBuffer.isView(value)) return value;
  if (Array.isArray(value)) return Object.freeze(value.map(freezeData));
  if (!isPlainObject(value)) return value;
  return Object.freeze(Object.fromEntries(Object.entries(value).map(([key, child]) => [key, freezeData(child)])));
}

function sameBounds(left, right) {
  return Boolean(left && right)
    && ["x", "y", "width", "height"].every(key => Number(left[key]) === Number(right[key]));
}

function referenceId(value, path) {
  const reference = typeof value === "string" ? value : value?.resource;
  if (typeof reference !== "string" || !reference.length || !SAFE_ID.test(reference)) {
    fail(path, "exact resource identityが必要です");
  }
  return reference;
}

function typedReference(value, path, expectedTypes = null) {
  if (!isPlainObject(value)) fail(path, "typed resource referenceが必要です");
  const type = String(value.type || "");
  if (expectedTypes && !expectedTypes.includes(type)) fail(`${path}.type`, `許可されないresource typeです: ${type}`);
  const resource = referenceId(value, `${path}.resource`);
  const result = { type, resource };
  if (value.stage !== undefined) result.stage = String(value.stage);
  return Object.freeze(result);
}

function listValue(value, path, { required = false } = {}) {
  if (!Array.isArray(value) || (required && value.length < 1)) {
    fail(path, required ? "1件以上の配列が必要です" : "配列が必要です");
  }
  return value;
}

function resourceList(value, path) {
  if (value === undefined || value === null) return [];
  if (Array.isArray(value)) return value;
  if (isPlainObject(value)) return Object.values(value);
  fail(path, "resource definition arrayまたはobject mapが必要です");
}

function resourceId(definition, fallback, path) {
  const value = definition?.resourceIdentity ?? definition?.id ?? definition?.resourceId ?? fallback;
  if (typeof value !== "string" || !value.length || !SAFE_ID.test(value)) fail(path, "resource identityが必要です");
  return value;
}

function canonicalResourceDefinition(definition, type, fallbackId, path) {
  if (!isPlainObject(definition)) fail(path, "resolved resource definitionが必要です");
  const source = {};
  for (const [key, value] of Object.entries(definition)) {
    if (["localId", "packId", "resourceType", "packFeatures", "minimumRuntime", "definitionHash", "canonicalDefinition"].includes(key)) continue;
    if (HASH_EXCLUDED_KEYS.has(key)) continue;
    if (value !== undefined) source[key] = value;
  }
  if (source.id === undefined) source.id = fallbackId;
  return cloneData({ type, ...source }, path);
}

function findExact(definitions, id, type, path) {
  const matches = resourceList(definitions, `$resources.${type}`).filter(definition => resourceId(definition, "", `${path}.resource`) === id);
  if (matches.length > 1) fail(path, `exact resourceが重複しています: ${id}`);
  if (matches.length !== 1) fail(path, `exact resourceがありません: ${type}:${id}`);
  return matches[0];
}

function resourceIdentity(definition, type, fallbackId, path) {
  const id = resourceId(definition, fallbackId, `${path}.id`);
  const canonical = canonicalResourceDefinition(definition, type, id, path);
  const computedDefinitionHash = hashLabel("worldgen45-resource", canonical);
  const declaredDefinitionHash = typeof definition.definitionHash === "string" && definition.definitionHash
    ? definition.definitionHash
    : computedDefinitionHash;
  return Object.freeze({
    type,
    id,
    resourceId: id,
    definitionHash: declaredDefinitionHash,
    computedDefinitionHash
  });
}

function networkHashIdentity(record) {
  const { constraints: _constraints, ...identity } = record;
  return identity;
}

function normalizeBackend(value, path = "$backend") {
  if (!isPlainObject(value)) fail(path, "backend policy objectが必要です");
  const allowed = new Set(["mode", "chunkSize", "cacheLimit"]);
  for (const key of Object.keys(value)) if (!allowed.has(key)) fail(`${path}.${key}`, "未対応backend policyです");
  if (!["fixed", "chunked"].includes(value.mode)) fail(`${path}.mode`, "fixedまたはchunkedが必要です");
  if (value.mode === "fixed" && value.chunkSize !== undefined) fail(`${path}.chunkSize`, "fixedではchunkSizeを指定できません");
  const result = {
    mode: value.mode,
    canonicalStrategy: "finite-single-window",
    windowPolicy: "one-canonical-window-crop"
  };
  if (value.mode === "chunked") result.chunkSize = value.chunkSize === undefined ? 32 : integer(value.chunkSize, `${path}.chunkSize`);
  if (![undefined, 16, 32, 64].includes(result.chunkSize)) fail(`${path}.chunkSize`, "16・32・64のいずれかが必要です");
  if (value.cacheLimit !== undefined) {
    const cacheLimit = integer(value.cacheLimit, `${path}.cacheLimit`);
    if (cacheLimit < 1 || cacheLimit > 4096) fail(`${path}.cacheLimit`, "1〜4096の整数が必要です");
    result.cacheLimit = cacheLimit;
  }
  return Object.freeze(result);
}

function normalizeRegionAssignment(value, bounds, architecture, path = "$regionAssignment") {
  if (!isPlainObject(value)) fail(path, "explicit immutable region assignmentが必要です");
  const raw = cloneData(value, path);
  const identity = value.identity ?? value.regionIdentity ?? value.id;
  if (typeof identity !== "string" || !identity.length || !SAFE_ID.test(identity)) fail(`${path}.identity`, "stable region identityが必要です");
  const sourceBounds = value.bounds === undefined ? bounds : normalizeWorldgen45Bounds(value.bounds, `${path}.bounds`);
  if (!boundsContains(sourceBounds, bounds)) fail(`${path}.bounds`, "plan canonical boundsを包含する必要があります");
  const architectureId = referenceId(value.architectureId, `${path}.architectureId`);
  if (architectureId !== architecture.resourceId) {
    fail(`${path}.architectureId`, `selected World Architecture exact identityと一致しません: ${architectureId} !== ${architecture.resourceId}`);
  }
  const selectedArchitectureDefinitionHash = architecture.definitionHash || architecture.computedDefinitionHash;
  if (typeof selectedArchitectureDefinitionHash !== "string" || !selectedArchitectureDefinitionHash.length) {
    fail(`${path}.architectureDefinitionHash`, "selected World Architecture definition hashが必要です");
  }
  if (value.architectureDefinitionHash !== undefined
    && (typeof value.architectureDefinitionHash !== "string" || !value.architectureDefinitionHash.length)) {
    fail(`${path}.architectureDefinitionHash`, "architecture definition hashが必要です");
  }
  if (value.architectureDefinitionHash !== undefined
    && value.architectureDefinitionHash !== selectedArchitectureDefinitionHash) {
    fail(`${path}.architectureDefinitionHash`, "selected World Architecture definition hashと一致しません");
  }
  const assignment = cloneData({
    ...raw,
    architectureId,
    architectureDefinitionHash: selectedArchitectureDefinitionHash
  }, path);
  const computedDefinitionHash = hashLabel("worldgen45-region-assignment", {
    assignment,
    architecture: {
      resourceId: architecture.resourceId,
      definitionHash: selectedArchitectureDefinitionHash
    }
  });
  const declaredDefinitionHash = typeof value.definitionHash === "string" && value.definitionHash
    ? value.definitionHash
    : computedDefinitionHash;
  return Object.freeze({
    identity,
    regionIdentity: identity,
    bounds: sourceBounds,
    assignment,
    architectureId,
    architectureDefinitionHash: selectedArchitectureDefinitionHash,
    definitionHash: declaredDefinitionHash,
    computedDefinitionHash,
    identityHash: computedDefinitionHash
  });
}

function declaredFieldInputs(definition, path) {
  const rootDeclared = Object.prototype.hasOwnProperty.call(definition, "inputs");
  const sampler = definition.sampler && typeof definition.sampler === "object" ? definition.sampler : null;
  const samplerDeclared = Boolean(sampler && Object.prototype.hasOwnProperty.call(sampler, "inputs"));
  if (rootDeclared && samplerDeclared) fail(path, "inputsとsampler.inputsは同時に指定できません");
  const source = rootDeclared ? definition.inputs : samplerDeclared ? sampler.inputs : [];
  if (!Array.isArray(source)) fail(`${path}.inputs`, "typed dependency arrayが必要です");
  return source.map((entry, index) => typedReference(entry, `${path}.inputs[${index}]`, ["environmentalField", "macroLandmass"]));
}

function sourceIdentity(ref, definitionsByType, path) {
  const type = String(ref.type || "");
  const id = referenceId(ref, `${path}.resource`);
  const definition = definitionsByType.get(type)?.get(id);
  if (!definition) fail(path, `source resourceがselected closure内にありません: ${type}:${id}`);
  return Object.freeze({ type, resource: id, definitionHash: definition.definitionHash });
}

function networkSourceList(definition, path) {
  if (!Array.isArray(definition.sources)) fail(`${path}.sources`, "source arrayが必要です");
  return definition.sources.map((source, index) => typedReference(source, `${path}.sources[${index}]`, [
    "macroLandmass", "environmentalField", "worldArchitecture", "biomeArchitecture", "ecotoneProfile", "macroFeatureNetwork"
  ]));
}

function pipelineRecords({ biomeDefinition, networkDefinitions, pipelineDefinitions, biomeId }) {
  const rows = [];
  const add = (reference, consumer) => {
    if (!reference || reference.type !== "algorithmPipeline") return;
    const id = referenceId(reference, `$pipelineRefs.${consumer}.resource`);
    const definition = findExact(pipelineDefinitions, id, "algorithmPipeline", `$pipelineRefs.${consumer}`);
    const identity = resourceIdentity(definition, "algorithmPipeline", id, `$pipelineRefs.${consumer}`);
    rows.push({
      ...identity,
      consumer,
      requiredHalo: Number.isInteger(definition.requiredHalo) ? definition.requiredHalo : 0,
      canonicalStrategy: definition.canonicalStrategy || "finite-single-window"
    });
  };
  for (const archetype of biomeDefinition.archetypes || []) add(archetype.pipeline, `biomeArchitecture:${biomeId}/archetype:${archetype.id}`);
  for (const definition of networkDefinitions) add(definition.algorithm, `${definition.stage}:${definition.id}`);
  return Object.freeze(rows
    .sort((left, right) => `${left.resourceId}:${left.consumer}`.localeCompare(`${right.resourceId}:${right.consumer}`))
    .map(row => Object.freeze(row)));
}

function stageNodeId(stage, id) {
  return `${stage}:${id}`;
}

function buildDependencyGraph({ rootId, landmass, fields, architecture, region, primaryNetworks, settlementIntent, biomeArchitecture, ecotones, secondaryNetworks, connectors, biomeUsesK1 }) {
  const nodes = new Map();
  const edges = new Map();
  const addNode = (id, stage) => {
    if (!nodes.has(id)) nodes.set(id, { id, stage, dependencies: [] });
    return id;
  };
  const addEdge = (from, to, reason) => {
    const key = `${from}\u0000${to}\u0000${reason}`;
    if (!edges.has(key)) edges.set(key, { from, to, reason });
  };
  const rootNode = addNode(`worldGeography:${rootId}`, "root");
  const landmassNode = addNode(stageNodeId("macro-landmass", landmass.resourceId), "macro-landmass");
  const architectureNode = addNode(stageNodeId("world-architecture", architecture.resourceId), "world-architecture");
  const regionNode = addNode(stageNodeId("region", region.identity), "region");
  addEdge(rootNode, landmassNode, "root-selection");
  addEdge(rootNode, architectureNode, "root-selection");
  addEdge(rootNode, regionNode, "explicit-region-assignment");
  addEdge(architectureNode, regionNode, "architecture-provenance");
  const fieldNodes = fields.map(field => addNode(stageNodeId("environmental-field", field.resourceId), "environmental-fields"));
  for (const field of fields) {
    const target = stageNodeId("environmental-field", field.resourceId);
    addEdge(rootNode, target, "root-selection");
    addEdge(landmassNode, target, "landmass-input");
    for (const dependency of field.dependencies || []) {
      if (dependency.type === "environmentalField") addEdge(stageNodeId("environmental-field", dependency.resource), target, "field-dag");
      else if (dependency.type === "macroLandmass") addEdge(landmassNode, target, "landmass-input");
    }
  }
  const k1Nodes = primaryNetworks.map(network => addNode(stageNodeId("k1", network.resourceId), "k1-primary-natural-features"));
  for (const network of primaryNetworks) {
    const target = stageNodeId("k1", network.resourceId);
    addEdge(rootNode, target, "root-selection");
    addEdge(landmassNode, target, "declared-source");
    addEdge(architectureNode, target, "declared-source");
    addEdge(regionNode, target, "canonical-region");
    for (const source of network.sources || []) if (source.type === "environmentalField") addEdge(stageNodeId("environmental-field", source.resource), target, "declared-source");
  }
  const settlementNode = addNode(stageNodeId("settlement-intent", settlementIntent?.computedIntentHash || "none"), "settlement-intent");
  if (k1Nodes.length) for (const k1Node of k1Nodes) addEdge(k1Node, settlementNode, "ordered-stage");
  else addEdge(regionNode, settlementNode, "explicit-stage-input");
  const biomeNode = addNode(stageNodeId("biome-architecture", biomeArchitecture.resourceId), "biome-architecture");
  addEdge(rootNode, biomeNode, "root-selection");
  addEdge(regionNode, biomeNode, "canonical-region");
  addEdge(settlementNode, biomeNode, "read-only-input");
  for (const field of fields) if (biomeArchitecture.fieldResourceIds.includes(field.resourceId)) addEdge(stageNodeId("environmental-field", field.resourceId), biomeNode, "declared-field");
  if (biomeUsesK1) for (const k1Node of k1Nodes) addEdge(k1Node, biomeNode, "read-only-input");
  const ecotoneNodes = ecotones.map(ecotone => addNode(stageNodeId("ecotone", ecotone.resourceId), "ecotone-plan"));
  for (const ecotone of ecotones) {
    const target = stageNodeId("ecotone", ecotone.resourceId);
    addEdge(rootNode, target, "root-selection");
    addEdge(regionNode, target, "canonical-region");
    addEdge(biomeNode, target, "read-only-input");
  }
  const k2Nodes = secondaryNetworks.map(network => addNode(stageNodeId("k2", network.resourceId), "k2-secondary-features"));
  for (const network of secondaryNetworks) {
    const target = stageNodeId("k2", network.resourceId);
    addEdge(rootNode, target, "root-selection");
    addEdge(regionNode, target, "canonical-region");
    addEdge(settlementNode, target, "read-only-input");
    addEdge(biomeNode, target, "declared-source");
    for (const source of network.sources || []) {
      if (source.type === "ecotoneProfile") addEdge(stageNodeId("ecotone", source.resource), target, "declared-source");
      if (source.type === "macroFeatureNetwork") addEdge(stageNodeId("k1", source.resource), target, "declared-source");
    }
  }
  const connectorNode = addNode(stageNodeId("connector-plan", connectors.identityHash), "connector-plan");
  addEdge(rootNode, connectorNode, "root-selection");
  addEdge(regionNode, connectorNode, "boundary-identity");
  for (const k1Node of k1Nodes) addEdge(k1Node, connectorNode, "natural-connector-evidence");
  for (const k2Node of k2Nodes) addEdge(k2Node, connectorNode, "protected-connector-evidence");

  const stageIndex = new Map(WORLD_GEOGRAPHY_STAGE_ORDER.map((stage, index) => [stage, index]));
  for (const edge of edges.values()) {
    const fromStage = nodes.get(edge.from)?.stage;
    const toStage = nodes.get(edge.to)?.stage;
    if (!fromStage || !toStage) fail("$dependencyGraph", "graph edge nodeがありません");
    if (fromStage !== "root" && toStage !== "root" && stageIndex.get(fromStage) > stageIndex.get(toStage)) {
      fail("$dependencyGraph", `stage direction violation: ${fromStage} -> ${toStage}`);
    }
    nodes.get(edge.to).dependencies.push(edge.from);
  }
  const frozenNodes = [...nodes.values()].sort((left, right) => left.id.localeCompare(right.id)).map(node => Object.freeze({
    ...node,
    dependencies: Object.freeze([...new Set(node.dependencies)].sort())
  }));
  const frozenEdges = [...edges.values()].sort((left, right) => `${left.from}:${left.to}:${left.reason}`.localeCompare(`${right.from}:${right.to}:${right.reason}`)).map(edge => Object.freeze(edge));
  return Object.freeze({
    root: rootNode,
    direction: "upstream-to-downstream",
    cyclePolicy: "strict-acyclic-stage-order",
    nodes: Object.freeze(frozenNodes),
    edges: Object.freeze(frozenEdges)
  });
}

function outputPayload(value) {
  if (isTypedValue(value)) return value.value;
  if (isPlainObject(value) && isPlainObject(value.value)) return value.value;
  return isPlainObject(value) ? value : null;
}

const FORMAL_STAGE_CONTRACTS = Object.freeze({
  landmass: Object.freeze({
    type: "binary-mask",
    requiredPayloadKeys: Object.freeze(["data", "landmassIds", "coastDistances", "interiorDistances"])
  }),
  field: Object.freeze({
    type: "scalar-field",
    requiredPayloadKeys: Object.freeze(["data"])
  }),
  primaryNaturalFeatures: Object.freeze({
    type: "scalar-field",
    requiredPayloadKeys: Object.freeze(["data", "networkHash", "primaryNaturalFeatureHash"])
  }),
  biomeAssignment: Object.freeze({
    type: "categorical-field",
    requiredPayloadKeys: Object.freeze(["data", "categories", "biomeArchitectureHash", "rasterHash"])
  }),
  ecotone: Object.freeze({
    type: "categorical-field",
    requiredPayloadKeys: Object.freeze(["data", "categories", "ecotonePlanHash", "rasterHash"])
  }),
  secondaryFeatures: Object.freeze({
    type: "feature-set",
    requiredPayloadKeys: Object.freeze(["items", "count", "featureKind", "raster"]),
    rasterKey: "raster"
  })
});

function assertFormalStageValue(value, contract, bounds, path) {
  if (!isTypedValue(value) || value.type !== contract.type) {
    fail(path, `formal ${contract.type} TypedValue snapshotが必要です`);
  }
  const payload = value.value;
  if (!isPlainObject(payload)) fail(`${path}.value`, "formal stage payload objectが必要です");
  if (!payload.bounds || !sameBounds(payload.bounds, bounds)) {
    fail(`${path}.value.bounds`, "formal planはcanonical bounds全体のsnapshotを必要とします");
  }
  if (Number(payload.width) !== bounds.width || Number(payload.height) !== bounds.height) {
    fail(`${path}.value`, "formal stage width/heightがcanonical boundsと一致しません");
  }
  for (const key of contract.requiredPayloadKeys) {
    if (!Object.prototype.hasOwnProperty.call(payload, key) || payload[key] === undefined || payload[key] === null) {
      fail(`${path}.value.${key}`, "既知のformal stage outputが必要です");
    }
  }
  const cells = bounds.width * bounds.height;
  if (contract.rasterKey) {
    const raster = payload[contract.rasterKey];
    if (!isPlainObject(raster) || !raster.bounds || !sameBounds(raster.bounds, bounds)
      || Number(raster.width) !== bounds.width || Number(raster.height) !== bounds.height
      || !ArrayBuffer.isView(raster.data) || raster.data.length !== cells) {
      fail(`${path}.value.${contract.rasterKey}`, "formal canonical rasterがcanonical boundsと一致しません");
    }
    if (!Array.isArray(payload.items) || !Number.isInteger(payload.count) || payload.count !== payload.items.length) {
      fail(`${path}.value.items`, "formal feature-set items/countが必要です");
    }
  } else if (!ArrayBuffer.isView(payload.data) || payload.data.length !== cells) {
    fail(`${path}.value.data`, "formal raster dataがcanonical boundsと一致しません");
  }
  return value;
}

function cloneStageValue(value, path) {
  if (value === undefined || value === null) return null;
  if (isTypedValue(value)) return snapshotValue(value, path);
  return cloneData(value, path);
}

function stageCollection(value, records, contract, bounds, path) {
  const source = value === undefined || value === null ? {} : value;
  if (!isPlainObject(source)) fail(path, "stage snapshotはimmutable object mapが必要です");
  const entries = Object.entries(source);
  const byId = new Map(entries.map(([key, child]) => [String(key), child]));
  const expected = records.map(record => record.resourceId);
  for (const id of expected) if (!byId.has(id)) fail(path, `selected stage snapshotがありません: ${id}`);
  for (const id of byId.keys()) if (!expected.includes(id)) fail(path, `unselected stage snapshotは許可されません: ${id}`);
  return Object.freeze(Object.fromEntries(records
    .slice()
    .sort((left, right) => left.resourceId.localeCompare(right.resourceId))
    .map(record => {
      const childPath = `${path}.${record.resourceId}`;
      assertFormalStageValue(byId.get(record.resourceId), contract, bounds, childPath);
      return [record.resourceId, cloneStageValue(byId.get(record.resourceId), childPath)];
    })));
}

function digestValue(value, label = "stage") {
  const hasher = createIncrementalHash32();
  const seen = new WeakSet();
  const visit = (entry, path) => {
    if (entry === null) {
      hasher.updateText("null|");
      return;
    }
    if (typeof entry === "string" || typeof entry === "boolean" || typeof entry === "number") {
      hasher.updateText(`${typeof entry}:${String(entry)}|`);
      return;
    }
    if (entry === undefined || typeof entry === "function" || typeof entry === "symbol" || typeof entry === "bigint") fail(path, "hash対象に非data値があります");
    if (ArrayBuffer.isView(entry)) {
      hasher.updateText(`typed:${entry.constructor.name}:${entry.length}:${entry.byteLength}|`);
      hasher.updateBytes(new Uint8Array(entry.buffer, entry.byteOffset, entry.byteLength));
      return;
    }
    if (seen.has(entry)) fail(path, "hash対象に循環参照があります");
    seen.add(entry);
    if (Array.isArray(entry)) {
      hasher.updateText(`array:${entry.length}|`);
      for (const [index, child] of entry.entries()) visit(child, `${path}[${index}]`);
    } else if (isPlainObject(entry)) {
      for (const key of Object.keys(entry).sort()) {
        if (HASH_EXCLUDED_KEYS.has(key)) continue;
        hasher.updateText(`key:${key}|`);
        visit(entry[key], `${path}.${key}`);
      }
    } else {
      fail(path, "plain dataまたはTypedArrayが必要です");
    }
    seen.delete(entry);
  };
  hasher.updateText(`${label}|`);
  visit(value, `$${label}`);
  return `${label}-${hasher.digest().toString(16).padStart(8, "0")}`;
}

function snapshotIdentity(value, label) {
  const payload = outputPayload(value);
  const known = payload && isPlainObject(payload)
    ? Object.fromEntries(Object.entries(payload).filter(([key]) => [
      "bounds", "seed", "definitionHash", "computedDefinitionHash", "networkHash", "semanticDependencyHash",
      "primaryNaturalFeatureHash", "biomeArchitectureHash", "rasterHash", "ecotoneDefinitionHash", "ecotonePlanHash",
      "materializedPlanHash", "dependencyHash", "repair", "protectedConnectors"
    ].includes(key)))
    : payload;
  return digestValue(known ?? value, label);
}

function collectionSnapshotIdentity(value, label) {
  return Object.freeze(Object.fromEntries(Object.entries(value || {}).sort(([left], [right]) => left.localeCompare(right)).map(([id, entry]) => [id, snapshotIdentity(entry, `${label}:${id}`)])));
}

function repairMetadataFromSnapshots(secondarySnapshots) {
  return Object.freeze(Object.fromEntries(Object.entries(secondarySnapshots).sort(([left], [right]) => left.localeCompare(right)).map(([id, snapshot]) => [
    id,
    cloneData(outputPayload(snapshot)?.repair || {
      repairCount: 0,
      repairAttemptCount: 0,
      repairs: []
    }, `$repairMetadata.k2.${id}`)
  ])));
}

function materializedSnapshot(plan, stageResult, options) {
  const hasStageResult = stageResult !== undefined && stageResult !== null;
  const source = hasStageResult ? stageResult : {};
  if (!isPlainObject(source)) fail("$materialization", "stage result objectが必要です");
  const landmassSnapshot = hasStageResult
    ? cloneStageValue(assertFormalStageValue(source.landmass, FORMAL_STAGE_CONTRACTS.landmass, plan.canonicalBounds, "$materialization.landmass"), "$materialization.landmass")
    : null;
  const fields = hasStageResult
    ? stageCollection(source.fields, plan.fields, FORMAL_STAGE_CONTRACTS.field, plan.canonicalBounds, "$materialization.fields")
    : Object.freeze({});
  const primaryNaturalFeatures = hasStageResult
    ? stageCollection(source.primaryNaturalFeatures ?? source.k1, plan.primaryNetworks, FORMAL_STAGE_CONTRACTS.primaryNaturalFeatures, plan.canonicalBounds, "$materialization.primaryNaturalFeatures")
    : Object.freeze({});
  const biomeAssignment = hasStageResult
    ? cloneStageValue(assertFormalStageValue(source.biomeAssignment, FORMAL_STAGE_CONTRACTS.biomeAssignment, plan.canonicalBounds, "$materialization.biomeAssignment"), "$materialization.biomeAssignment")
    : null;
  const ecotones = hasStageResult
    ? stageCollection(source.ecotones, plan.ecotones, FORMAL_STAGE_CONTRACTS.ecotone, plan.canonicalBounds, "$materialization.ecotones")
    : Object.freeze({});
  const secondaryFeatures = hasStageResult
    ? stageCollection(source.secondaryFeatures ?? source.k2, plan.secondaryNetworks, FORMAL_STAGE_CONTRACTS.secondaryFeatures, plan.canonicalBounds, "$materialization.secondaryFeatures")
    : Object.freeze({});
  const settlementIntent = plan.settlementIntent ? cloneData(plan.settlementIntent, "$materialization.settlementIntent") : null;
  if (source.settlementIntent !== undefined && source.settlementIntent !== null) {
    const providedIntent = normalizeSettlementIntent(source.settlementIntent, plan.canonicalBounds, {
      path: "$materialization.settlementIntent",
      allowNull: true,
      anchorIdPattern: SAFE_ID,
      rolePattern: SAFE_ROLE
    });
    if (providedIntent?.computedIntentHash !== plan.settlementIntent?.computedIntentHash) fail("$materialization.settlementIntent", "GeographyPlan owner snapshotと一致しません");
  }
  const repairMetadata = source.repairMetadata === undefined
    ? (hasStageResult ? repairMetadataFromSnapshots(secondaryFeatures) : cloneData(plan.repairMetadata || {}, "$materialization.repairMetadata"))
    : cloneData(source.repairMetadata, "$materialization.repairMetadata");
  const providedConnectorPlan = source.connectorPlan === undefined ? {} : cloneData(source.connectorPlan, "$materialization.connectorPlan");
  const connectorPlan = freezeData({
    ...plan.connectors,
    materializationEvidence: providedConnectorPlan,
    repairMetadata,
    status: "metadata-only"
  });
  const stageHashes = freezeData({
    landmass: landmassSnapshot ? snapshotIdentity(landmassSnapshot, "landmass") : null,
    fields: collectionSnapshotIdentity(fields, "field"),
    primaryNaturalFeatures: collectionSnapshotIdentity(primaryNaturalFeatures, "k1"),
    settlementIntent: settlementIntent ? hashLabel("settlement-intent-materialized", settlementIntent) : null,
    biomeAssignment: biomeAssignment ? snapshotIdentity(biomeAssignment, "biome-assignment") : null,
    ecotones: collectionSnapshotIdentity(ecotones, "ecotone"),
    secondaryFeatures: collectionSnapshotIdentity(secondaryFeatures, "k2"),
    connectorPlan: hashLabel("connector-plan-materialized", connectorPlan)
  });
  const worldSeed = seedValue(options.worldSeed ?? options.seed ?? plan.worldSeed, "$materialization.worldSeed");
  const materializedHash = hashLabel("world-geography-materialized", {
    version: WORLD_GEOGRAPHY_PLAN_VERSION,
    definitionHash: plan.definitionHash,
    dependencyHash: plan.dependencyHash,
    worldSeed,
    regionIdentity: plan.regionIdentity,
    regionIdentityHash: plan.regionIdentityHash,
    canonicalBounds: plan.canonicalBounds,
    stageHashes
  });
  const snapshot = {
    type: "world-geography-snapshot",
    ...(plan.generationIdentityVersion ? { generationIdentityVersion: plan.generationIdentityVersion } : {}),
    ...(plan.secondaryInputIdentityVersion ? { secondaryInputIdentityVersion: plan.secondaryInputIdentityVersion } : {}),
    version: WORLD_GEOGRAPHY_PLAN_VERSION,
    id: plan.id,
    planId: plan.id,
    status: hasStageResult ? "materialized" : "plan-only",
    worldSeed,
    worldIdentity: Object.freeze({ worldSeed, regionIdentity: plan.regionIdentity, regionIdentityHash: plan.regionIdentityHash }),
    canonicalBounds: plan.canonicalBounds,
    regionIdentity: plan.regionIdentity,
    regionIdentityHash: plan.regionIdentityHash,
    region: plan.region,
    regionAssignment: plan.regionAssignment,
    stageOrder: plan.stageOrder,
    stageLabels: plan.stageLabels,
    worldGeography: plan.worldGeography,
    landmass: Object.freeze({ ...plan.landmass, snapshot: landmassSnapshot }),
    landmassSnapshot,
    fields: Object.freeze(Object.fromEntries(plan.fields.map(record => [record.resourceId, Object.freeze({ ...record, snapshot: fields[record.resourceId] || null })]))),
    fieldSnapshots: fields,
    architecture: plan.architecture,
    primaryNetworks: Object.freeze(Object.fromEntries(plan.primaryNetworks.map(record => [record.resourceId, Object.freeze({ ...record, snapshot: primaryNaturalFeatures[record.resourceId] || null })]))),
    k1: Object.freeze(Object.fromEntries(plan.primaryNetworks.map(record => [record.resourceId, Object.freeze({ ...record, snapshot: primaryNaturalFeatures[record.resourceId] || null })]))),
    primaryNaturalFeatures,
    settlementIntent,
    biomeArchitecture: Object.freeze({ ...plan.biomeArchitecture, assignment: biomeAssignment }),
    biomeAssignment,
    ecotones: Object.freeze(Object.fromEntries(plan.ecotones.map(record => [record.resourceId, Object.freeze({ ...record, snapshot: ecotones[record.resourceId] || null })]))),
    ecotonePlans: ecotones,
    secondaryNetworks: Object.freeze(Object.fromEntries(plan.secondaryNetworks.map(record => [record.resourceId, Object.freeze({ ...record, snapshot: secondaryFeatures[record.resourceId] || null })]))),
    k2: Object.freeze(Object.fromEntries(plan.secondaryNetworks.map(record => [record.resourceId, Object.freeze({ ...record, snapshot: secondaryFeatures[record.resourceId] || null })]))),
    secondaryFeatures,
    connectors: connectorPlan,
    connectorPlan,
    repairMetadata,
    pipelineRefs: plan.pipelineRefs,
    backendPolicy: plan.backendPolicy,
    dependencyGraph: plan.dependencyGraph,
    definitionHash: plan.definitionHash,
    dependencyHash: plan.dependencyHash,
    materializedHash,
    hashes: Object.freeze({
      definitionHash: plan.definitionHash,
      dependencyHash: plan.dependencyHash,
      materializedHash,
      stageHashes
    }),
    provenance: Object.freeze({
      ...plan.provenance,
      status: hasStageResult ? "materialized" : "plan-only",
      materializedStageOutputs: Object.freeze([
        ...(landmassSnapshot ? ["macro-landmass"] : []),
        ...(Object.keys(fields).length ? ["environmental-fields"] : []),
        ...(Object.keys(primaryNaturalFeatures).length ? ["k1-primary-natural-features"] : []),
        ...(settlementIntent ? ["settlement-intent"] : []),
        ...(biomeAssignment ? ["biome-architecture"] : []),
        ...(Object.keys(ecotones).length ? ["ecotone-plan"] : []),
        ...(Object.keys(secondaryFeatures).length ? ["k2-secondary-features"] : []),
        "connector-plan"
      ])
    })
  };
  return freezeData(snapshot);
}

export class WorldGeographyPlan {
  constructor(data) {
    Object.assign(this, data);
    Object.freeze(this);
  }

  materialize(options = {}) {
    return materializeWorldGeographyPlan(this, options);
  }
}

export function isWorldGeographyPlan(value) {
  return value instanceof WorldGeographyPlan;
}

export function createWorldGeographyPlan(input = {}) {
  if (!isPlainObject(input)) fail("$plan", "plan input objectが必要です");
  if (input.generationIdentityVersion !== undefined && !['mme-generation-v1', 'mme-generation-v2'].includes(input.generationIdentityVersion)) fail('$plan.generationIdentityVersion', 'unsupported generation ABI');
  const geometryIdentity = input.generationIdentityVersion === 'mme-generation-v2' ? { generationIdentityVersion: 'mme-generation-v2' } : {};
  validateK2SemanticInputIdentityVersion(input.secondaryInputIdentityVersion);
  if (input.secondaryInputIdentityVersion && input.generationIdentityVersion !== 'mme-generation-v2') fail('$plan.secondaryInputIdentityVersion', 'K2 semantic input v2 requires explicit mme-generation-v2');
  if (input.secondaryInputIdentityVersion) geometryIdentity.secondaryInputIdentityVersion = input.secondaryInputIdentityVersion;
  const definition = input.definition || input.worldGeography || input.resourceDefinition;
  if (!isPlainObject(definition)) fail("$plan.definition", "resolved worldGeography definitionが必要です");
  const resources = isPlainObject(input.resources) ? input.resources : {};
  const rootId = resourceId(definition, input.id, "$plan.definition.id");
  const landmassId = referenceId(definition.landmass, "$plan.definition.landmass");
  const fieldReferences = listValue(definition.fields, "$plan.definition.fields", { required: true });
  const architectureId = referenceId(definition.architecture, "$plan.definition.architecture");
  const biomeArchitectureId = referenceId(definition.biomeArchitecture, "$plan.definition.biomeArchitecture");
  const networkReferences = definition.networks === undefined ? [] : listValue(definition.networks, "$plan.definition.networks");
  const ecotoneReferences = definition.ecotones === undefined ? [] : listValue(definition.ecotones, "$plan.definition.ecotones");
  const landmassDefinition = resources.landmass || input.landmassDefinition;
  const fieldDefinitions = resourceList(resources.fields || input.fieldDefinitions, "$resources.fields");
  const architectureDefinition = resources.architecture || input.architectureDefinition;
  const biomeDefinition = resources.biomeArchitecture || input.biomeArchitectureDefinition;
  const networkDefinitions = resourceList(resources.networks || input.networkDefinitions, "$resources.networks");
  const ecotoneDefinitions = resourceList(resources.ecotones || input.ecotoneDefinitions, "$resources.ecotones");
  const pipelineDefinitions = resourceList(resources.pipelines || input.pipelineDefinitions, "$resources.pipelines");
  const boundsSource = input.bounds || input.regionAssignment?.bounds || input.region?.bounds || landmassDefinition?.bounds;
  if (!boundsSource) fail("$plan.bounds", "canonical boundsまたはlandmass boundsが必要です");
  const canonicalBounds = normalizeWorldgen45Bounds(boundsSource, "$plan.canonicalBounds");
  const worldSeed = seedValue(input.worldSeed ?? input.seed ?? 0);
  const backendPolicy = normalizeBackend(input.backendPolicy || definition.backend);
  const coastMaterialPolicy=normalizeCoastMaterialPolicy(definition.coastMaterialPolicy);
  const rootIdentity = Object.freeze({...resourceIdentity(definition, "worldGeography", rootId, "$worldGeography"),
    ...(coastMaterialPolicy ? {coastMaterialPolicy} : {})});
  const landmassDefinitionResolved = findExact([landmassDefinition], landmassId, "macroLandmass", "$worldGeography.landmass");
  const landmass = resourceIdentity(landmassDefinitionResolved, "macroLandmass", landmassId, "$worldGeography.landmass");
  const architectureDefinitionResolved = findExact([architectureDefinition], architectureId, "worldArchitecture", "$worldGeography.architecture");
  const architecture = resourceIdentity(architectureDefinitionResolved, "worldArchitecture", architectureId, "$worldGeography.architecture");
  const region = normalizeRegionAssignment(input.regionAssignment || input.region, canonicalBounds, architecture);
  const fieldById = new Map();
  for (const definitionEntry of fieldDefinitions) {
    const id = resourceId(definitionEntry, "", "$resources.fields[].id");
    if (fieldById.has(id)) fail("$resources.fields", `field resourceが重複しています: ${id}`);
    fieldById.set(id, definitionEntry);
  }
  const selectedFieldIds = fieldReferences.map((reference, index) => referenceId(reference, `$worldGeography.fields[${index}].resource`));
  if (new Set(selectedFieldIds).size !== selectedFieldIds.length) fail("$worldGeography.fields", "exact field referenceが重複しています");
  const fieldRecords = selectedFieldIds.map(id => {
    const fieldDefinition = findExact(fieldDefinitions, id, "environmentalField", `$worldGeography.fields.${id}`);
    return { ...resourceIdentity(fieldDefinition, "environmentalField", id, `$worldGeography.fields.${id}`), dependencies: [] };
  });
  const fieldRecordById = new Map(fieldRecords.map(record => [record.resourceId, record]));
  const fieldState = new Map();
  const visitField = (id, stack = []) => {
    if (fieldState.get(id) === "done") return;
    if (fieldState.get(id) === "visiting") fail("$worldGeography.fields", `field dependency cycle: ${[...stack, id].join(" -> ")}`);
    const record = fieldRecordById.get(id);
    if (!record) fail("$worldGeography.fields", `selected field closure外のdependencyです: ${id}`);
    fieldState.set(id, "visiting");
    const fieldDefinition = fieldById.get(id);
    const dependencies = declaredFieldInputs(fieldDefinition, `$environmentalField.${id}`);
    for (const dependency of dependencies) {
      if (dependency.type === "environmentalField") {
        if (!fieldRecordById.has(dependency.resource)) fail(`$environmentalField.${id}`, `selected fields外のfield dependencyです: ${dependency.resource}`);
        visitField(dependency.resource, [...stack, id]);
      } else if (dependency.resource !== landmass.resourceId) {
        fail(`$environmentalField.${id}`, `selected landmassと異なるMacro Landmass dependencyです: ${dependency.resource}`);
      }
    }
    record.dependencies = dependencies;
    record.dependencyHash = hashLabel("worldgen45-field-dependency", {
      resourceId: id,
      definitionHash: record.definitionHash,
      dependencies: dependencies.slice().sort((left, right) => `${left.type}:${left.resource}`.localeCompare(`${right.type}:${right.resource}`))
    });
    fieldState.set(id, "done");
  };
  for (const record of fieldRecords) visitField(record.resourceId);
  const normalizedFields = Object.freeze(fieldRecords
    .sort((left, right) => left.resourceId.localeCompare(right.resourceId))
    .map(record => Object.freeze({ ...record, dependencies: Object.freeze(record.dependencies.slice().sort((left, right) => `${left.type}:${left.resource}`.localeCompare(`${right.type}:${right.resource}`))) })));
  const fieldsById = new Map(normalizedFields.map(record => [record.resourceId, record]));

  const biomeDefinitionResolved = findExact([biomeDefinition], biomeArchitectureId, "biomeArchitecture", "$worldGeography.biomeArchitecture");
  const biomeIdentity = resourceIdentity(biomeDefinitionResolved, "biomeArchitecture", biomeArchitectureId, "$worldGeography.biomeArchitecture");
  const biomeFieldReferences = listValue(biomeDefinitionResolved.fields, "$biomeArchitecture.fields", { required: true });
  const biomeFieldIds = biomeFieldReferences.map((reference, index) => typedReference(reference, `$biomeArchitecture.fields[${index}]`, ["environmentalField"]).resource);
  const predicateFieldIds = [];
  for (const archetype of biomeDefinitionResolved.archetypes || []) for (const [index, predicate] of (archetype.predicates || []).entries()) {
    predicateFieldIds.push(typedReference(predicate.field, `$biomeArchitecture.archetypes.${archetype.id}.predicates[${index}].field`, ["environmentalField"]).resource);
  }
  for (const fieldId of [...biomeFieldIds, ...predicateFieldIds]) if (!fieldsById.has(fieldId)) {
    fail("$worldGeography.fields", `Biome Architectureがselected worldGeography.fields外のfieldを参照しています: ${fieldId}`);
  }
  const biomeUsesK1 = ["watershed-mosaic", "coast-gradient", "river-corridor", "ridge-valley"].includes(biomeDefinitionResolved.strategy);
  const biomeArchitecture = {
    ...biomeIdentity,
    strategy: biomeDefinitionResolved.strategy,
    fieldResourceIds: Object.freeze([...new Set([...biomeFieldIds, ...predicateFieldIds])].sort()),
    usesK1: biomeUsesK1
  };

  const selectedNetworkIds = networkReferences.map((reference, index) => referenceId(reference, `$worldGeography.networks[${index}]`));
  if (new Set(selectedNetworkIds).size !== selectedNetworkIds.length) fail("$worldGeography.networks", "exact network referenceが重複しています");
  const selectedNetworkDefinitions = selectedNetworkIds.map(id => findExact(networkDefinitions, id, "macroFeatureNetwork", `$worldGeography.networks.${id}`));
  for (const [index, networkDefinition] of selectedNetworkDefinitions.entries()) {
    if (!["primary", "secondary"].includes(networkDefinition.stage)) fail(`$worldGeography.networks[${index}]`, "network stageはprimaryまたはsecondaryが必要です");
  }
  const definitionsByType = new Map([
    ["macroLandmass", new Map([[landmass.resourceId, landmass]])],
    ["environmentalField", new Map(normalizedFields.map(record => [record.resourceId, record]))],
    ["worldArchitecture", new Map([[architecture.resourceId, architecture]])],
    ["biomeArchitecture", new Map([[biomeIdentity.resourceId, biomeIdentity]])]
  ]);
  const primaryDefinitions = selectedNetworkDefinitions.filter(definitionEntry => definitionEntry.stage === "primary");
  const secondaryDefinitions = selectedNetworkDefinitions.filter(definitionEntry => definitionEntry.stage === "secondary");
  const primaryNetworks = primaryDefinitions.map((networkDefinition, index) => {
    const id = resourceId(networkDefinition, "", `$primaryNetworks[${index}].id`);
    const sources = networkSourceList(networkDefinition, `$primaryNetworks.${id}`);
    if (sources.some(source => !["macroLandmass", "environmentalField", "worldArchitecture"].includes(source.type))) {
      fail(`$primaryNetworks.${id}`, "K1 sourceはMacro Landmass・Environmental Field・World Architectureだけを受け付けます");
    }
    const sourceRows = sources.map((source, sourceIndex) => sourceIdentity(source, definitionsByType, `$primaryNetworks.${id}.sources[${sourceIndex}]`));
    for (const source of sources) {
      if (source.type === "macroLandmass" && source.resource !== landmass.resourceId) fail(`$primaryNetworks.${id}`, "K1 Macro Landmass sourceがselected landmassと一致しません");
      if (source.type === "environmentalField" && !fieldsById.has(source.resource)) fail(`$primaryNetworks.${id}`, `K1 field sourceがselected fields外です: ${source.resource}`);
      if (source.type === "worldArchitecture" && source.resource !== architecture.resourceId) fail(`$primaryNetworks.${id}`, "K1 World Architecture sourceがselected architectureと一致しません");
    }
    const identity = resourceIdentity(networkDefinition, "macroFeatureNetwork", id, `$primaryNetworks.${id}`);
    const sortedSourceRows = sourceRows.slice().sort((left, right) => `${left.type}:${left.resource}`.localeCompare(`${right.type}:${right.resource}`));
    return Object.freeze({
      ...identity,
      stage: "primary",
      kind: networkDefinition.kind,
      sources: Object.freeze(sortedSourceRows),
      constraints: cloneData(networkDefinition.constraints || {}, `$primaryNetworks.${id}.constraints`),
      protectedConnectors: cloneData(networkDefinition.protectedConnectors || [], `$primaryNetworks.${id}.protectedConnectors`),
      dependencyHash: hashLabel("worldgen45-k1-dependency", {
        definitionHash: identity.definitionHash,
        sources: sortedSourceRows,
        region: region.identityHash
      })
    });
  }).sort((left, right) => left.resourceId.localeCompare(right.resourceId));
  const primaryById = new Map(primaryNetworks.map(record => [record.resourceId, record]));
  definitionsByType.set("macroFeatureNetwork", primaryById);
  const ecotoneIds = ecotoneReferences.map((reference, index) => referenceId(reference, `$worldGeography.ecotones[${index}]`));
  if (new Set(ecotoneIds).size !== ecotoneIds.length) fail("$worldGeography.ecotones", "exact ecotone referenceが重複しています");
  const ecotoneDefinitionsSelected = ecotoneIds.map(id => findExact(ecotoneDefinitions, id, "ecotoneProfile", `$worldGeography.ecotones.${id}`));
  const biomeIds = new Set((biomeDefinitionResolved.archetypes || []).map(archetype => referenceId(archetype.biome, `$biomeArchitecture.archetypes.${archetype.id}.biome`)));
  const ecotones = ecotoneDefinitionsSelected.map((ecotoneDefinition, index) => {
    const id = resourceId(ecotoneDefinition, "", `$ecotones[${index}].id`);
    const biomes = listValue(ecotoneDefinition.biomes, `$ecotones.${id}.biomes`, { required: true }).map((reference, biomeIndex) => referenceId(reference, `$ecotones.${id}.biomes[${biomeIndex}]`));
    for (const biomeId of biomes) if (!biomeIds.has(biomeId)) fail(`$ecotones.${id}`, `selected Biome ArchitectureがBiomeを公開していません: ${biomeId}`);
    const identity = resourceIdentity(ecotoneDefinition, "ecotoneProfile", id, `$ecotones.${id}`);
    return Object.freeze({
      ...identity,
      biomes: Object.freeze([...biomes].sort()),
      dependencyHash: hashLabel("worldgen45-ecotone-dependency", { definitionHash: identity.definitionHash, biomeArchitecture: biomeIdentity.definitionHash, biomes: [...biomes].sort() })
    });
  }).sort((left, right) => left.resourceId.localeCompare(right.resourceId));
  const ecotoneById = new Map(ecotones.map(record => [record.resourceId, record]));
  definitionsByType.set("ecotoneProfile", ecotoneById);
  const settlementIntent = normalizeSettlementIntent(input.settlementIntent ?? definition.settlementIntent, canonicalBounds, {
    path: "$settlementIntent",
    allowNull: true,
    anchorIdPattern: SAFE_ID,
    rolePattern: SAFE_ROLE
  });
  const secondaryNetworks = secondaryDefinitions.map((networkDefinition, index) => {
    const id = resourceId(networkDefinition, "", `$secondaryNetworks[${index}].id`);
    const sources = networkSourceList(networkDefinition, `$secondaryNetworks.${id}`);
    const sourceKeys = new Set();
    for (const source of sources) {
      const key = `${source.type}:${source.resource}`;
      if (sourceKeys.has(key)) fail(`$secondaryNetworks.${id}`, `K2 sourceが重複しています: ${key}`);
      sourceKeys.add(key);
      if (!["biomeArchitecture", "ecotoneProfile", "macroFeatureNetwork"].includes(source.type)) {
        fail(`$secondaryNetworks.${id}`, "K2 sourceはBiome Architecture・Ecotone・primary K1だけを受け付けます");
      }
    }
    if (sources.filter(source => source.type === "ecotoneProfile").length > 1) {
      fail(`$secondaryNetworks.${id}`, "K2 ecotoneProfile sourceは0〜1件です");
    }
    if (sources.filter(source => source.type === "macroFeatureNetwork").length > 1) {
      fail(`$secondaryNetworks.${id}`, "K2 primary macroFeatureNetwork sourceは0〜1件です");
    }
    const sourceRows = sources.map((source, sourceIndex) => sourceIdentity(source, new Map([
      ["biomeArchitecture", new Map([[biomeIdentity.resourceId, biomeIdentity]])],
      ["ecotoneProfile", ecotoneById],
      ["macroFeatureNetwork", primaryById]
    ]), `$secondaryNetworks.${id}.sources[${sourceIndex}]`));
    const biomeSource = sources.filter(source => source.type === "biomeArchitecture");
    if (biomeSource.length !== 1 || biomeSource[0].resource !== biomeIdentity.resourceId) fail(`$secondaryNetworks.${id}`, "K2 biomeArchitecture sourceがselected Biome Architectureと一致しません");
    for (const source of sources) {
      if (source.type === "ecotoneProfile" && !ecotoneById.has(source.resource)) fail(`$secondaryNetworks.${id}`, `K2 ecotone sourceがselected ecotones外です: ${source.resource}`);
      if (source.type === "macroFeatureNetwork" && !primaryById.has(source.resource)) fail(`$secondaryNetworks.${id}`, `K2 K1 sourceがselected primary networks外です: ${source.resource}`);
      if (source.type === "macroFeatureNetwork" && source.stage !== undefined && source.stage !== "primary") fail(`$secondaryNetworks.${id}`, "K2 macroFeatureNetwork sourceはprimaryだけです");
    }
    const identity = resourceIdentity(networkDefinition, "macroFeatureNetwork", id, `$secondaryNetworks.${id}`);
    const sortedSourceRows = sourceRows.slice().sort((left, right) => `${left.type}:${left.resource}`.localeCompare(`${right.type}:${right.resource}`));
    return Object.freeze({
      ...identity,
      stage: "secondary",
      kind: networkDefinition.kind,
      sources: Object.freeze(sortedSourceRows),
      constraints: cloneData(networkDefinition.constraints || {}, `$secondaryNetworks.${id}.constraints`),
      protectedConnectors: cloneData(networkDefinition.protectedConnectors || [], `$secondaryNetworks.${id}.protectedConnectors`),
      dependencyHash: hashLabel("worldgen45-k2-dependency", {
        definitionHash: identity.definitionHash,
        sources: sortedSourceRows,
        settlementIntent: settlementIntent?.settlementIntentHash || null,
        region: region.identityHash
      })
    });
  }).sort((left, right) => left.resourceId.localeCompare(right.resourceId));
  if ((secondaryNetworks.length || biomeDefinitionResolved.strategy === "settlement-gradient") && !settlementIntent) {
    fail("$settlementIntent", "K2またはsettlement-gradientにはworldGeography/GeographyPlan ownerのsnapshotが必要です");
  }

  // Keep the data-only source definitions needed by the formal stage
  // estimators in the plan.  Runtime stage materializers still resolve and
  // execute their own resources; this section is only the immutable accounting
  // input that lets Gate M reuse the same G/H/I/J/K1/K2 formulas.
  const formalWorkInputs = {
    environmentalFields: normalizedFields.map(record => Object.freeze({
      resourceId: record.resourceId,
      definition: cloneData(findExact(fieldDefinitions, record.resourceId, "environmentalField", `$formalWorkInputs.environmentalFields.${record.resourceId}`), `$formalWorkInputs.environmentalFields.${record.resourceId}.definition`)
    })),
    primaryNaturalFeatures: primaryDefinitions.map((networkDefinition, index) => Object.freeze({
      resourceId: resourceId(networkDefinition, "", `$formalWorkInputs.primaryNaturalFeatures[${index}].id`),
      params: cloneData(networkDefinition.params || {}, `$formalWorkInputs.primaryNaturalFeatures[${index}].params`),
      constraints: cloneData(networkDefinition.constraints || {}, `$formalWorkInputs.primaryNaturalFeatures[${index}].constraints`)
    })),
    biomeArchitecture: Object.freeze({
      resourceId: biomeIdentity.resourceId,
      strategy: biomeDefinitionResolved.strategy,
      fieldResourceIds: Object.freeze([...biomeArchitecture.fieldResourceIds]),
      archetypeCount: (biomeDefinitionResolved.archetypes || []).length,
      predicateCount: (biomeDefinitionResolved.archetypes || []).reduce((sum, archetype) => sum + (archetype.predicates || []).length, 0),
      usesMacro: biomeDefinitionResolved.strategy === "island-zonation"
    }),
    ecotones: ecotoneDefinitionsSelected.map((ecotoneDefinition, index) => Object.freeze({
      resourceId: resourceId(ecotoneDefinition, "", `$formalWorkInputs.ecotones[${index}].id`),
      definition: cloneData(ecotoneDefinition, `$formalWorkInputs.ecotones[${index}].definition`)
    }))
  };
  const requiredK1Fields = BIOME_K1_REQUIRED_PRODUCERS;
  for (const fieldName of biomeArchitectureK1Fields(biomeDefinitionResolved.strategy)) {
    const producerKind = requiredK1Fields[fieldName];
    const producers = primaryNetworks.filter(network => network.kind === producerKind);
    if (producers.length !== 1) fail("$worldGeography.networks", `Biome Architecture ${biomeDefinitionResolved.strategy} の${fieldName}にはK1 ${producerKind} networkが一意に必要です`);
  }
  const pipelineRefs = pipelineRecords({
    biomeDefinition: biomeDefinitionResolved,
    networkDefinitions: [...primaryDefinitions, ...secondaryDefinitions],
    pipelineDefinitions,
    biomeId: biomeIdentity.resourceId
  });
  const connectorBoundary = {
    identity: String(region.assignment.connectorIdentity ?? region.assignment.regionBoundaryConnectorIdentity ?? `${region.identity}:boundary`),
    definitionHash: hashLabel("worldgen45-region-boundary-connector", region.assignment.connectorIdentity ?? region.assignment.regionBoundaryConnectorIdentity ?? `${region.identity}:boundary`)
  };
  const connectorPlan = {
    stage: "connector-plan",
    status: "metadata-only",
    enforcement: "deferred",
    regionBoundary: connectorBoundary,
    natural: Object.freeze(primaryNetworks.map(network => Object.freeze({
      networkId: network.resourceId,
      featureKind: network.kind,
      sourceStage: "k1",
      evidence: "canonical-natural-feature-output"
    }))),
    protectedK1: Object.freeze(primaryNetworks.flatMap(network => network.protectedConnectors.map(connector => Object.freeze({
      ...connector,
      sourceStage: "k1",
      networkId: network.resourceId
    })))),
    protectedK2: Object.freeze(secondaryNetworks.flatMap(network => network.protectedConnectors.map(connector => Object.freeze({
      ...connector,
      sourceStage: "k2",
      networkId: network.resourceId
    }))))
  };
  const repairMetadata = Object.freeze(Object.fromEntries(secondaryNetworks.map(network => [
    network.resourceId,
    Object.freeze({
      stage: "k2-secondary-features",
      networkId: network.resourceId,
      status: "pending-materialization",
      repairCount: 0,
      repairAttemptCount: 0,
      repairs: Object.freeze([])
    })
  ])));
  connectorPlan.repairMetadata = repairMetadata;
  connectorPlan.identityHash = hashLabel("worldgen45-connector-plan", connectorPlan);
  const frozenConnectorPlan = freezeData(connectorPlan);
  const canonicalRootSource = canonicalResourceDefinition(definition, "worldGeography", rootId, "$worldGeography");
  const canonicalRoot = cloneData({
    ...canonicalRootSource,
    fields: fieldReferences.map((reference, index) => typedReference(reference, `$worldGeography.fields[${index}]`, ["environmentalField"]).resource).sort(),
    networks: selectedNetworkIds.slice().sort(),
    ecotones: ecotoneIds.slice().sort(),
    backend: backendPolicy,
    ...(settlementIntent ? { settlementIntent } : {})
  }, "$worldGeography.canonicalDefinition");
  const definitionIdentity = {
    ...geometryIdentity,
    version: WORLD_GEOGRAPHY_PLAN_VERSION,
    root: canonicalRoot,
    stageTopology: WORLD_GEOGRAPHY_STAGE_ORDER,
    backendPolicy,
    resources: {
      landmass,
      fields: normalizedFields.map(field => ({ resourceId: field.resourceId, definitionHash: field.definitionHash })),
      architecture,
      biomeArchitecture: biomeIdentity,
      primaryNetworks: primaryNetworks.map(network => ({ resourceId: network.resourceId, definitionHash: network.definitionHash })),
      secondaryNetworks: secondaryNetworks.map(network => ({ resourceId: network.resourceId, definitionHash: network.definitionHash })),
      ecotones: ecotones.map(ecotone => ({ resourceId: ecotone.resourceId, definitionHash: ecotone.definitionHash })),
      pipelineRefs
    }
  };
  const dependencyIdentity = {
    ...geometryIdentity,
    version: WORLD_GEOGRAPHY_PLAN_VERSION,
    landmass,
    fields: normalizedFields.map(field => ({ resourceId: field.resourceId, definitionHash: field.definitionHash, dependencyHash: field.dependencyHash })),
    architecture,
    region: {
      identity: region.identity,
      identityHash: region.identityHash,
      definitionHash: region.definitionHash,
      architectureId: region.architectureId,
      architectureDefinitionHash: region.architectureDefinitionHash
    },
    primaryNetworks: primaryNetworks.map(networkHashIdentity),
    settlementIntent: settlementIntent ? {
      definitionHash: settlementIntent.definitionHash,
      settlementIntentHash: settlementIntent.settlementIntentHash,
      computedIntentHash: settlementIntent.computedIntentHash
    } : null,
    biomeArchitecture: {
      resourceId: biomeIdentity.resourceId,
      definitionHash: biomeIdentity.definitionHash,
      fieldResourceIds: biomeArchitecture.fieldResourceIds,
      usesK1: biomeUsesK1
    },
    ecotones,
    secondaryNetworks: secondaryNetworks.map(networkHashIdentity),
    pipelineRefs,
    connectorPlan: frozenConnectorPlan
  };
  const definitionHash = hashLabel("world-geography-plan-definition", definitionIdentity);
  const dependencyHash = hashLabel("world-geography-plan-dependency", dependencyIdentity);
  const dependencyGraph = buildDependencyGraph({
    rootId,
    landmass,
    fields: normalizedFields,
    architecture,
    region,
    primaryNetworks,
    settlementIntent,
    biomeArchitecture,
    ecotones,
    secondaryNetworks,
    connectors: frozenConnectorPlan,
    biomeUsesK1
  });
  const planData = {
    ...geometryIdentity,
    type: "world-geography-plan",
    version: WORLD_GEOGRAPHY_PLAN_VERSION,
    id: rootId,
    worldSeed,
    worldIdentity: Object.freeze({ defaultWorldSeed: worldSeed, resourceIdentity: rootId }),
    canonicalBounds,
    regionIdentity: region.identity,
    regionIdentityHash: region.identityHash,
    region: Object.freeze({
      identity: region.identity,
      definitionHash: region.definitionHash,
      identityHash: region.identityHash,
      architectureId: region.architectureId,
      architectureDefinitionHash: region.architectureDefinitionHash,
      bounds: region.bounds
    }),
    regionAssignment: region.assignment,
    stageOrder: WORLD_GEOGRAPHY_STAGE_ORDER,
    stageLabels: WORLD_GEOGRAPHY_STAGE_LABELS,
    worldGeography: rootIdentity,
    landmass,
    fields: normalizedFields,
    architecture,
    formalWorkInputs,
    primaryNetworks: Object.freeze(primaryNetworks),
    k1: Object.freeze(primaryNetworks),
    settlementIntent,
    biomeArchitecture: Object.freeze({ ...biomeArchitecture, definitionHash: biomeIdentity.definitionHash }),
    ecotones: Object.freeze(ecotones),
    secondaryNetworks: Object.freeze(secondaryNetworks),
    k2: Object.freeze(secondaryNetworks),
    connectors: frozenConnectorPlan,
    repairMetadata,
    pipelineRefs,
    backendPolicy,
    dependencyGraph,
    definitionHash,
    dependencyHash,
    materializedHash: null,
    hashes: Object.freeze({ definitionHash, dependencyHash, materializedHash: null }),
    provenance: Object.freeze({
      gate: "L",
      layer: "world-geography-plan",
      version: WORLD_GEOGRAPHY_PLAN_VERSION,
      purePlan: true,
      dataOnlyRoot: true,
      backendPolicyDataOnly: true,
      dependencyDirection: "upstream-to-downstream",
      settlementIntentOwner: "worldGeography/geography-plan",
      settlementIntentConsumers: Object.freeze(["biome-architecture", "k2-secondary-features"]),
      pipelineExecution: "metadata-only",
      connectorEnforcement: "deferred"
    })
  };
  const plan = new WorldGeographyPlan(freezeData(planData));
  if (input.stageMaterializer !== undefined) {
    if (typeof input.stageMaterializer !== "function") fail("$plan.stageMaterializer", "host stage adapterが必要です");
    PLAN_MATERIALIZERS.set(plan, input.stageMaterializer);
  }
  return plan;
}

export function materializeWorldGeographyPlan(planOrInput, options = {}) {
  const plan = isWorldGeographyPlan(planOrInput) ? planOrInput : createWorldGeographyPlan(planOrInput);
  if (!isPlainObject(options)) fail("$materialization.options", "options objectが必要です");
  const requestedBounds = options.bounds;
  if (requestedBounds !== undefined && !sameBounds(normalizeWorldgen45Bounds(requestedBounds, "$materialization.options.bounds"), plan.canonicalBounds)) {
    fail("$materialization.options.bounds", "Gate L snapshotはplan canonical bounds全体を対象にします");
  }
  const worldSeed = seedValue(options.worldSeed ?? options.seed ?? plan.worldSeed, "$materialization.options.worldSeed");
  const materializer = PLAN_MATERIALIZERS.get(plan);
  let stageResult;
  if (materializer) {
    stageResult = materializer({ plan, options: { worldSeed, bounds: plan.canonicalBounds } });
    if (stageResult && typeof stageResult.then === "function") fail("$materialization", "非同期stage adapterは許可されません");
    if (stageResult === undefined || stageResult === null) fail("$materialization", "registered host materializerはformal stage resultを返す必要があります");
  }
  if (Object.prototype.hasOwnProperty.call(options, "stageResults")) {
    fail("$materialization.options.stageResults", "caller-supplied stageResultsはpublic GeographyPlan APIで許可されません");
  }
  return materializedSnapshot(plan, stageResult, { worldSeed });
}

export const createFormalWorldGeographyPlan = createWorldGeographyPlan;
export const materializeFormalWorldGeographyPlan = materializeWorldGeographyPlan;
