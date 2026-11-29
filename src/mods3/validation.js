import { normalizeCoastMaterialPolicy } from '../worldgen45/coast-material-policy.js';
import { normalizeNoiseABI } from '../worldgen45/procedural-noise.js';
import { validateKernelSuccessorParams } from '../worldgen45/algorithm-successor-params.js';
import { MOD3_PACK_ID_PATTERN as SLUG, MOD3_PACK_VERSION_PATTERN as VERSION } from "./pack-identity.js";
import {
  COMPOSITION_MODES,
  BIOME_ARCHITECTURE_STRATEGIES,
  ECOTONE_BOUNDARY_NOISE_KINDS,
  FORBIDDEN_FIELDS,
  FRAGMENT_OPERATIONS,
  GENERATOR_COST_CLASSES,
  GENERATOR_ELIGIBILITY,
  GENERATOR_FAMILY_TYPES,
  GENERATOR_PLAY_STYLES,
  GENERATOR_ROLES,
  GENERATION_NODE_TYPES,
  ENVIRONMENTAL_FIELD_BUILTIN_DEPENDENCY_CONTRACTS,
  ENVIRONMENTAL_FIELD_DEFAULT_SCALES,
  ENVIRONMENTAL_FIELD_KINDS,
  ENVIRONMENTAL_FIELD_OPERATOR_KINDS,
  ENVIRONMENTAL_FIELD_SAMPLER_KINDS,
  MOD3_API,
  MOD3_FEATURES,
  MOD3_KIND,
  MOD3_LIMITS,
  MOD3_RUNTIME_VERSION,
  RESOURCE_COLLECTIONS,
  RESOURCE_TYPES,
  TERRAIN_MODIFIER_EFFECT_KERNELS,
  TERRAIN_MODIFIER_TYPES,
  TERRAIN_NODE_TYPES,
  WORLD_ARCHITECTURE_COST_CLASSES,
  WORLD_ARCHITECTURE_TYPES,
  WORLDGEN45_FEATURES,
  WORLDGEN45_ALGORITHM_KINDS,
  MACRO_LANDMASS_KINDS,
  MACRO_LANDMASS_PARAM_SPECS,
  MACRO_LANDMASS_SEED_POLICIES,
  PRIMARY_NATURAL_ALLOWED_SOURCE_TYPES,
  PRIMARY_NATURAL_CONSTRAINT_KEYS,
  PRIMARY_NATURAL_DEPENDENCY_CONTRACT,
  PRIMARY_NATURAL_FEATURE_KINDS,
  SECONDARY_ALLOWED_SOURCE_TYPES,
  SECONDARY_CONSTRAINT_KEYS,
  SECONDARY_DEPENDENCY_CONTRACT,
  SECONDARY_SOURCE_CARDINALITY,
  SECONDARY_FEATURE_KINDS,
  WORLDGEN45_RESOURCE_TYPES,
  WORLDGEN45_RUNTIME_VERSION,
  WORLDGEN45_VALUE_TYPES
} from "./constants.js";
import { BINDING_LIMITS, normalizeBinding, normalizeBindingTable, stableBindingKey } from "../core-visuals/bindings.js";
import { CORE_VISUAL_LIBRARY } from "../core-visuals/catalog.js";
import { knownScenePaletteRole } from "../core-visuals/palette-contract.js";
import {
  GENERATION_GRAPH_CHANNELS,
  GRAPH_BINDING_CHANNELS,
  GRAPH_COLLISION_POLICIES,
  INDEX_ENCODING_CHANNELS
} from "../worldgen3/generation-graph.js";
import { TOPOLOGY_POLICY_IDS } from "../worldgen4/macro-topology.js";
import { architectureParamKeys, isStructuralKind } from "../worldgen4/architecture-semantics.js";
import { modifierPhase } from "../worldgen3/terrain-modifiers.js";
import { normalizePipelineGameplayProjection } from "../worldgen45/pipeline-gameplay-projection.js";
import { normalizePipelineRuntimeEnvelope } from '../worldgen45/pipeline-runtime-envelope.js';
import {
  PALETTE_SLOT_ROLES,
  REUSE_SCOPES,
  SEMANTIC_ROLES,
  SEMANTIC_TRAITS,
  SEMANTIC_USAGE,
  SHARE_GROUPS
} from "./semantic-vocabulary.js";

const EXTERNAL_VALUE = /(?:^[a-z][a-z0-9+.-]*:\/\/|^(?:https?|ftp|file|mailto|tel|javascript|vbscript|data|blob)\s*:|<\s*(?:script|iframe|style|html))/i;
const DANGEROUS_KEYS = new Set(["__proto__", "prototype", "constructor"]);

export class Mod3ValidationError extends Error {
  constructor(message, path = "$") {
    super(`${path}: ${message}`);
    this.name = "Mod3ValidationError";
    this.path = path;
  }
}

function fail(message, path) {
  throw new Mod3ValidationError(message, path);
}

function canonicalResourceIdentity(reference, ownerPackId = null) {
  const value = String(reference || "");
  if (value.includes(":") || ownerPackId === null || ownerPackId === undefined) return value;
  return `${ownerPackId}:${value}`;
}

function plainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value)
    && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
}

function normalizedFieldName(key) {
  return String(key).toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function assertSafeDeclarative(value, path = "$", state = { depth: 0, values: 0 }) {
  state.values += 1;
  if (state.values > 1_000_000) fail("宣言データが大きすぎます", path);
  if (state.depth > MOD3_LIMITS.graphDepth) fail("宣言データの入れ子が深すぎます", path);
  if (value === null || typeof value === "boolean") return value;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) fail("有限の数値が必要です", path);
    return value;
  }
  if (typeof value === "string") {
    if (value.length > 32_768) fail("文字列が長すぎます", path);
    if (EXTERNAL_VALUE.test(value)) fail("外部URL・実行URL・HTMLは使用できません", path);
    return value;
  }
  if (typeof value === "function" || typeof value === "symbol" || typeof value === "bigint" || value === undefined) {
    fail("JSONで表現できない値です", path);
  }
  const next = { depth: state.depth + 1, values: state.values };
  if (Array.isArray(value)) {
    if (value.length > 65_536) fail("配列が大きすぎます", path);
    for (let index = 0; index < value.length; index++) assertSafeDeclarative(value[index], `${path}[${index}]`, next);
    state.values = next.values;
    return value;
  }
  if (!plainObject(value)) fail("通常のJSONオブジェクトが必要です", path);
  for (const [key, child] of Object.entries(value)) {
    const childPath = `${path}.${key}`;
    const normalized = normalizedFieldName(key);
    if (DANGEROUS_KEYS.has(String(key).toLowerCase())) fail("危険なオブジェクトキーです", childPath);
    if (FORBIDDEN_FIELDS.has(normalized)) fail("ゲームルールに関する禁止フィールドです", childPath);
    assertSafeDeclarative(child, childPath, next);
  }
  state.values = next.values;
  return value;
}

function assertObject(value, path) {
  if (!plainObject(value)) fail("オブジェクトが必要です", path);
  return value;
}

function assertArray(value, path, maximum = 4096) {
  if (!Array.isArray(value)) fail("配列が必要です", path);
  if (value.length > maximum) fail(`要素数は${maximum}以下にしてください`, path);
  return value;
}

function assertAllowedKeys(value, allowed, path) {
  for (const key of Object.keys(value)) if (!allowed.has(key)) fail(`未対応フィールド「${key}」です`, `${path}.${key}`);
}

function assertSlug(value, path) {
  if (typeof value !== "string" || !SLUG.test(value)) fail("小文字英数字・_・-による1〜64文字のIDが必要です", path);
  return value;
}

function assertString(value, path, maximum = 240, required = true) {
  if ((!required && value === undefined) || (typeof value === "string" && value.length <= maximum)) return value;
  fail(`${maximum}文字以下の文字列が必要です`, path);
}

function assertNumber(value, path, minimum = -Infinity, maximum = Infinity, { integer = false, required = true, exclusiveMinimum = false } = {}) {
  if (!required && value === undefined) return value;
  if (typeof value !== "number" || !Number.isFinite(value) || (integer && !Number.isInteger(value))
    || (exclusiveMinimum ? value <= minimum : value < minimum) || value > maximum) {
    fail(`${minimum}${exclusiveMinimum ? "より大きく" : "以上"}${maximum < Infinity ? `・${maximum}以下` : ""}の${integer ? "整数" : "数値"}が必要です`, path);
  }
  return value;
}

function assertBoolean(value, path, required = false) {
  if (!required && value === undefined) return value;
  if (typeof value !== "boolean") fail("真偽値が必要です", path);
  return value;
}

function assertEnum(value, values, path, required = false) {
  if (!required && value === undefined) return value;
  if (!values.includes(value)) fail(`${values.join("・")}のいずれかが必要です`, path);
  return value;
}

function assertReference(value, path, required = false) {
  if (!required && value === undefined) return value;
  const parts = typeof value === "string" ? value.split(":") : [];
  if (!parts.length || parts.length > 2 || parts.some(part => !SLUG.test(part))) fail("idまたはpack:id形式の参照が必要です", path);
  return value;
}

function assertAssetPath(value, path, kinds = "(?:png|webp|jpg|jpeg|ogg|webm|mp3|wav)") {
  if (typeof value !== "string" || !new RegExp(`^assets/[A-Za-z0-9_./-]+\\.${kinds}$`, "i").test(value) || value.includes("..")) fail("安全なassets/以下のファイル参照が必要です", path);
  return value;
}

function assertColor(value, path, required = false) {
  if (!required && value === undefined) return value;
  if (typeof value !== "string" || !/^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/i.test(value)) fail("#RRGGBBまたは#RRGGBBAA形式の色が必要です", path);
  return value;
}

function assertNonEmptyArray(value, path, maximum) {
  const array = assertArray(value, path, maximum);
  if (!array.length) fail("1件以上必要です", path);
  return array;
}

function assertReferenceArray(value, path, maximum) {
  for (const [index, reference] of assertArray(value, path, maximum).entries()) assertReference(reference, `${path}[${index}]`, true);
}

function validateLiteral(value, path, nestedPoints = false) {
  if (["number", "boolean", "string"].includes(typeof value)) {
    if (typeof value === "number" && !Number.isFinite(value)) fail("有限の数値が必要です", path);
    if (typeof value === "string" && value.length > 240) fail("240文字以下にしてください", path);
    return;
  }
  const array = assertArray(value, path, 64);
  for (const [index, item] of array.entries()) {
    if (nestedPoints && Array.isArray(item)) {
      if (item.length !== 2) fail("座標は2要素です", `${path}[${index}]`);
      item.forEach((number, component) => assertNumber(number, `${path}[${index}][${component}]`));
    } else if (!["number", "boolean", "string"].includes(typeof item)) fail("安全なscalar配列が必要です", `${path}[${index}]`);
  }
}

export function parseSemver(value, { partial = false } = {}) {
  const text = String(value || "").trim();
  const parts = text.match(partial
    ? /^(0|[1-9]\d*)(?:\.(0|[1-9]\d*))?(?:\.(0|[1-9]\d*))?(?:-([0-9A-Za-z.-]+))?$/
    : VERSION);
  if (!parts) return null;
  return {
    major: Number(parts[1]),
    minor: Number(parts[2] || 0),
    patch: Number(parts[3] || 0),
    prerelease: parts[4] || "",
    text
  };
}

export function compareSemver(left, right) {
  for (const key of ["major", "minor", "patch"]) if (left[key] !== right[key]) return left[key] - right[key];
  if (left.prerelease === right.prerelease) return 0;
  if (!left.prerelease) return 1;
  if (!right.prerelease) return -1;
  return left.prerelease.localeCompare(right.prerelease);
}

export function satisfiesSemver(version, range = "*") {
  const actual = parseSemver(version);
  const text = String(range || "*").trim();
  if (!actual) return false;
  if (!text || text === "*" || /^x(?:\.x){0,2}$/i.test(text)) return true;
  if (text.startsWith("^")) {
    const base = parseSemver(text.slice(1), { partial: true });
    if (!base || compareSemver(actual, base) < 0) return false;
    const upper = base.major > 0
      ? { ...base, major: base.major + 1, minor: 0, patch: 0, prerelease: "" }
      : base.minor > 0
        ? { ...base, minor: base.minor + 1, patch: 0, prerelease: "" }
        : { ...base, patch: base.patch + 1, prerelease: "" };
    return compareSemver(actual, upper) < 0;
  }
  if (text.startsWith("~")) {
    const base = parseSemver(text.slice(1), { partial: true });
    if (!base || compareSemver(actual, base) < 0) return false;
    return compareSemver(actual, { ...base, minor: base.minor + 1, patch: 0, prerelease: "" }) < 0;
  }
  if (/^(?:[<>]=?|=)/.test(text) || text.includes(" ")) {
    return text.split(/\s+/).filter(Boolean).every(part => {
      const match = part.match(/^(>=|<=|>|<|=)?(.+)$/);
      const expected = parseSemver(match?.[2], { partial: true });
      if (!expected) return false;
      const result = compareSemver(actual, expected);
      return ({ ">": result > 0, ">=": result >= 0, "<": result < 0, "<=": result <= 0, "=": result === 0 })[match[1] || "="];
    });
  }
  const expected = parseSemver(text, { partial: true });
  return Boolean(expected) && actual.major === expected.major && actual.minor === expected.minor && actual.patch === expected.patch;
}

function validSemverRange(value) {
  const text = String(value || "*").trim();
  if (!text || text === "*" || /^x(?:\.x){0,2}$/i.test(text)) return true;
  if (text.startsWith("^") || text.startsWith("~")) return Boolean(parseSemver(text.slice(1), { partial: true }));
  if (/^(?:[<>]=?|=)/.test(text) || text.includes(" ")) return text.split(/\s+/).filter(Boolean).every(part => {
    const match = part.match(/^(?:>=|<=|>|<|=)?(.+)$/);
    return Boolean(parseSemver(match?.[1], { partial: true }));
  });
  return Boolean(parseSemver(text, { partial: true }));
}

function validateSpace(space, path) {
  assertObject(space, path);
  if (space.mode === "fixed") {
    assertAllowedKeys(space, new Set(["mode", "width", "height"]), path);
    if (!Number.isInteger(space.width) || space.width < 3 || space.width > 1024) fail("fixed幅は3〜1024の整数が必要です", `${path}.width`);
    if (!Number.isInteger(space.height) || space.height < 3 || space.height > 1024) fail("fixed高さは3〜1024の整数が必要です", `${path}.height`);
  } else if (space.mode === "chunked") {
    assertAllowedKeys(space, new Set(["mode", "chunkSize"]), path);
    if (!MOD3_LIMITS.chunkSizes.includes(space.chunkSize ?? MOD3_LIMITS.defaultChunkSize)) fail("chunkSizeは16・32・64のいずれかです", `${path}.chunkSize`);
  } else {
    fail("space.modeはfixedまたはchunkedです", `${path}.mode`);
  }
}

function validateComposition(composition, path) {
  assertObject(composition, path);
  if (!COMPOSITION_MODES.includes(composition.mode)) fail("未対応のcomposition.modeです", `${path}.mode`);
  const allowed = new Set(["mode", "generator", "entries", "biomes", "passes", "fallback", "regionSize"]);
  assertAllowedKeys(composition, allowed, path);
  if (composition.mode === "single") {
    assertReference(composition.generator, `${path}.generator`, true);
    if (composition.fallback !== undefined) assertReference(composition.fallback, `${path}.fallback`, true);
  }
  if (composition.mode === "selection") {
    for (const [index, entry] of assertNonEmptyArray(composition.entries, `${path}.entries`, 256).entries()) {
      const entryPath = `${path}.entries[${index}]`;
      assertObject(entry, entryPath);
      assertAllowedKeys(entry, new Set(["generator", "weight", "fallback"]), entryPath);
      assertReference(entry.generator, `${entryPath}.generator`, true);
      assertNumber(entry.weight, `${entryPath}.weight`, 0, Infinity, { exclusiveMinimum: true });
      if (entry.fallback !== undefined) assertReference(entry.fallback, `${entryPath}.fallback`, true);
    }
  }
  if (composition.mode === "biome-mix") {
    assertNumber(composition.regionSize, `${path}.regionSize`, 8, 128, { integer: true, required: false });
    for (const [index, entry] of assertNonEmptyArray(composition.biomes, `${path}.biomes`, 256).entries()) {
      const entryPath = `${path}.biomes[${index}]`;
      assertObject(entry, entryPath);
      assertAllowedKeys(entry, new Set(["id", "weight", "fallback"]), entryPath);
      assertReference(entry.id, `${entryPath}.id`, true);
      assertNumber(entry.weight, `${entryPath}.weight`, 0, Infinity, { exclusiveMinimum: true });
      if (entry.fallback !== undefined) assertReference(entry.fallback, `${entryPath}.fallback`, true);
    }
  }
  if (composition.mode === "pipeline") {
    assertNonEmptyArray(composition.passes, `${path}.passes`, MOD3_LIMITS.pipelinePasses);
    for (const [index, pass] of composition.passes.entries()) {
      assertObject(pass, `${path}.passes[${index}]`);
      assertAllowedKeys(pass, new Set(["generator", "modifier", "operation", "fallback"]), `${path}.passes[${index}]`);
      if (!FRAGMENT_OPERATIONS.includes(pass.operation)) fail("未対応の合成操作です", `${path}.passes[${index}].operation`);
      if (pass.operation === "modify") {
        assertReference(pass.modifier, `${path}.passes[${index}].modifier`, true);
        if (pass.generator !== undefined) fail("modify passではgeneratorを指定できません", `${path}.passes[${index}].generator`);
      } else {
        assertReference(pass.generator, `${path}.passes[${index}].generator`, true);
        if (pass.modifier !== undefined) fail("modifierはmodify passだけで使用できます", `${path}.passes[${index}].modifier`);
      }
      if (pass.fallback !== undefined) assertReference(pass.fallback, `${path}.passes[${index}].fallback`, true);
    }
  }
}

// Gate N-1: inputs distinguish node references from literals in the canonical
// representation.  Legacy primitive values must be normalized by
// migrateLegacyGenerationGraph() before validation.
function validateGraphInputShape(value, path) {
  assertObject(value, path);
  assertAllowedKeys(value, new Set(["ref", "literal"]), path);
  const hasRef = Object.prototype.hasOwnProperty.call(value, "ref");
  const hasLiteral = Object.prototype.hasOwnProperty.call(value, "literal");
  if (hasRef === hasLiteral) fail("refまたはliteralを1つだけ指定してください", path);
  if (hasRef) assertSlug(value.ref, `${path}.ref`);
  else validateLiteral(value.literal, `${path}.literal`);
}

function graphInputReferenceId(value) {
  return plainObject(value) && Object.prototype.hasOwnProperty.call(value, "ref") ? value.ref : null;
}

function validateGraph(graph, path) {
  assertObject(graph, path);
  assertAllowedKeys(graph, new Set(["nodes", "outputs", "collision"]), path);
  assertEnum(graph.collision, GRAPH_COLLISION_POLICIES, `${path}.collision`, true);
  const nodes = assertArray(graph.nodes, `${path}.nodes`, MOD3_LIMITS.graphNodes);
  assertObject(graph.outputs, `${path}.outputs`);
  const ids = new Set();
  for (const [index, node] of nodes.entries()) {
    const nodePath = `${path}.nodes[${index}]`;
    assertObject(node, nodePath);
    assertAllowedKeys(node, new Set(["id", "type", "inputs", "params"]), nodePath);
    assertSlug(node.id, `${nodePath}.id`);
    if (ids.has(node.id)) fail("node IDが重複しています", `${nodePath}.id`);
    ids.add(node.id);
    if (!GENERATION_NODE_TYPES.includes(node.type)) fail("未対応の安全生成ノードです", `${nodePath}.type`);
    if (node.inputs !== undefined) {
      assertObject(node.inputs, `${nodePath}.inputs`);
      if (Object.keys(node.inputs).length > 32) fail("inputsは32件以下です", `${nodePath}.inputs`);
      for (const [key, value] of Object.entries(node.inputs)) validateGraphInputShape(value, `${nodePath}.inputs.${key}`);
    }
    if (node.params !== undefined) {
      assertObject(node.params, `${nodePath}.params`);
      if (Object.keys(node.params).length > 64) fail("paramsは64件以下です", `${nodePath}.params`);
      for (const [key, value] of Object.entries(node.params)) validateLiteral(value, `${nodePath}.params.${key}`, true);
    }
  }
  if (!Object.keys(graph.outputs).length) fail("graph出力が1件以上必要です", `${path}.outputs`);
  for (const [output, reference] of Object.entries(graph.outputs)) {
    if (!GENERATION_GRAPH_CHANNELS.includes(output)) {
      fail("未対応のgraph出力です", `${path}.outputs.${output}`);
    }
    assertObject(reference, `${path}.outputs.${output}`);
    assertAllowedKeys(reference, new Set(["node", "encoding", "bindings"]), `${path}.outputs.${output}`);
    if (!Object.prototype.hasOwnProperty.call(reference, "node") || !Object.prototype.hasOwnProperty.call(reference, "encoding")) {
      fail("出力にはnodeとencodingが必要です", `${path}.outputs.${output}`);
    }
    assertSlug(reference.node, `${path}.outputs.${output}.node`);
    if (!ids.has(reference.node)) fail("存在するnode IDを参照してください", `${path}.outputs.${output}.node`);
    if (INDEX_ENCODING_CHANNELS.includes(output)) {
      assertEnum(reference.encoding, ["normalized", "index"], `${path}.outputs.${output}.encoding`, true);
    } else if (reference.encoding !== "normalized") {
      fail("index encodingはbiome/material mapだけで使用できます", `${path}.outputs.${output}.encoding`);
    }
    if (reference.bindings !== undefined) {
      const kind = ({ floorMaterialMap: "floor", wallMaterialMap: "wall", objectMap: "object", decorationMap: "decoration" })[output];
      if (!GRAPH_BINDING_CHANNELS.includes(output)) fail("bindingsはmaterial/object/decoration mapだけで使用できます", `${path}.outputs.${output}.bindings`);
      if (!plainObject(reference.bindings)) fail("graph output bindingsはオブジェクトで指定してください", `${path}.outputs.${output}.bindings`);
      try { normalizeBindingTable(kind, reference.bindings); } catch (error) { fail(error?.message || String(error), `${path}.outputs.${output}.bindings`); }
    }
  }
  const byId = new Map(nodes.map(node => [node.id, node]));
  const visiting = new Set();
  const visited = new Set();
  for (const [index, node] of nodes.entries()) {
    for (const [key, value] of Object.entries(node.inputs || {})) {
      const target = graphInputReferenceId(value);
      if (target === null) continue;
      if (!ids.has(target)) fail("存在するnode IDを参照してください", `${path}.nodes[${index}].inputs.${key}`);
    }
  }
  const hasExplicitMask = Object.prototype.hasOwnProperty.call(graph.outputs, "objectCollisionMask");
  if (graph.collision === "explicit" && !hasExplicitMask) fail("collision=explicitにはobjectCollisionMask出力が必要です", `${path}.collision`);
  if (graph.collision === "host-derived" && hasExplicitMask) fail("collision=host-derivedではobjectCollisionMask出力を指定できません", `${path}.collision`);
  const visit = (id, depth = 0) => {
    if (depth > MOD3_LIMITS.graphDepth) fail("生成グラフが深すぎます", `${path}.nodes`);
    if (visiting.has(id)) fail(`生成グラフが循環しています: ${[...visiting, id].join(" -> ")}`, `${path}.nodes`);
    if (visited.has(id)) return;
    visiting.add(id);
    for (const reference of Object.values(byId.get(id)?.inputs || {})) {
      const target = graphInputReferenceId(reference);
      if (target !== null && byId.has(target)) visit(target, depth + 1);
    }
    visiting.delete(id);
    visited.add(id);
  };
  for (const id of ids) visit(id);
}

const SEMANTIC_RESOURCE_FIELDS = Object.freeze(["semanticRoles", "traits", "usage", "reuseScope", "realm", "shareGroup"]);

const RESOURCE_FIELDS = Object.freeze({
  generator: new Set(["id", "name", "description", "tags", ...SEMANTIC_RESOURCE_FIELDS, "class", "capabilities", "space", "composition", "graph", "kind", "layout", "visualScene", "audioScene", "fallback", "biomeTable", "atmosphere", "ambientCycle", "role", "roleBasis", "family", "params", "profile", "semanticFeatures"]),
  modifier: new Set(["id", "name", "description", "tags", ...SEMANTIC_RESOURCE_FIELDS, "family", "kind", "effectKernel", "params", "appliesToFamilies", "excludesFamilies", "requiredSemantics", "changesCollision", "changesWalkability", "maxCoverage", "stage", "eligibleFor", "effectMetric"]),
  biome: new Set(["id", "name", "description", "tags", ...SEMANTIC_RESOURCE_FIELDS, "weight", "generator", "visualScene", "audioScene", "mask", "fallback"]),
  materialSet: new Set(["id", "name", "description", "tags", ...SEMANTIC_RESOURCE_FIELDS, "atlas", "floors", "walls", "minimap", "proceduralOverlay"]),
  imageAtlas: new Set(["id", "name", "description", "tags", ...SEMANTIC_RESOURCE_FIELDS, "pages"]),
  visualScene: new Set(["id", "name", "description", "tags", ...SEMANTIC_RESOURCE_FIELDS, "backgrounds", "fixedMap", "materialSet", "surfaceTreatmentSets", "decorationSets", "animations", "particleEmitters", "lighting", "fog", "colorGrading", "screenOverlay", "foreground", "audioScene", "bgm", "coreStyle"]),
  decorationSet: new Set(["id", "name", "description", "tags", ...SEMANTIC_RESOURCE_FIELDS, "selectionMode", "entries", "placement", "filters", "criticalCellExclusion"]),
  surfaceTreatmentSet: new Set(["id", "name", "description", "tags", ...SEMANTIC_RESOURCE_FIELDS, "selectionMode", "target", "entries", "placement", "filters", "criticalCellExclusion", "decorationDensity"]),
  animation: new Set(["id", "name", "description", "tags", ...SEMANTIC_RESOURCE_FIELDS, "sprite", "frames", "frameCount", "fps", "mode", "randomStart", "light", "particleEmitter", "renderLayer"]),
  particleEmitter: new Set(["id", "name", "description", "tags", ...SEMANTIC_RESOURCE_FIELDS, "texture", "space", "rate", "maxAlive", "lifetime", "size", "velocity", "opacity", "blendMode", "placement", "biomes", "materials", "props"]),
  audioScene: new Set(["id", "name", "description", "tags", ...SEMANTIC_RESOURCE_FIELDS, "bgm", "bgmPolicy", "ambientLoops", "biomeLoops", "intermittent", "positional"]),
  fixedMap: new Set(["id", "name", "description", "tags", ...SEMANTIC_RESOURCE_FIELDS, "kind", "space", "imageMap", "collision", "tileMap", "spawn", "visualScene", "audioScene", "biomeTable", "atmosphere", "ambientCycle"]),
  realmProfile: new Set(["id", "name", "description", "tags", ...SEMANTIC_RESOURCE_FIELDS, "laws", "grammar", "environment", "palette", "visualScenes", "audioScenes"]),
  palette: new Set(["id", "name", "description", "tags", ...SEMANTIC_RESOURCE_FIELDS, "slots", "fallback"]),
  assetCollection: new Set(["id", "name", "description", "tags", ...SEMANTIC_RESOURCE_FIELDS, "members"]),
  generatorTemplate: new Set(["id", "name", "description", "tags", ...SEMANTIC_RESOURCE_FIELDS, "family", "kind", "defaults", "requiredSlots", "bindingSlots", "profile"]),
  catalogRecipe: new Set(["id", "name", "description", "tags", ...SEMANTIC_RESOURCE_FIELDS, "tier", "generator", "template", "params", "modifiers", "allowDuplicateModifiers", "palette", "secondaryPalette", "secondarySlots", "kernel", "slotBindings"]),
  objectSet: new Set(["id", "name", "description", "tags", ...SEMANTIC_RESOURCE_FIELDS, "entries"]),
  audioAsset: new Set(["id", "name", "description", "tags", ...SEMANTIC_RESOURCE_FIELDS, "asset", "category", "volume", "loop", "loopStart", "loopEnd", "fadeIn", "fadeOut"]),
  worldArchitecture: new Set(["id", "name", "description", "tags", ...SEMANTIC_RESOURCE_FIELDS, "kind", "minimumArchetypes", "maximumArchetypes", "costClass", "params", "topology"]),
  worldComposition: new Set(["id", "name", "description", "tags", ...SEMANTIC_RESOURCE_FIELDS, "architecture", "regions", "macroScale", "biomeScale"]),
  algorithmKernel: new Set(["noiseABI", "id", "name", "description", "tags", ...SEMANTIC_RESOURCE_FIELDS, "kind", "inputs", "outputs", "params", "raw", "playable", "costClass", "budget", "requiredHalo", "memoryPolicy", "maxMemoryBytes", "maxOutputCells"]),
  algorithmPipeline: new Set(["id", "name", "description", "tags", ...SEMANTIC_RESOURCE_FIELDS, "inputs", "outputs", "nodes", "edges", "budget", "gameplayProjection", "runtimeEnvelope"]),
  macroLandmass: new Set(["noiseABI", "id", "name", "description", "tags", ...SEMANTIC_RESOURCE_FIELDS, "kind", "bounds", "seedPolicy", "params"]),
  environmentalField: new Set(["noiseABI", "id", "name", "description", "tags", ...SEMANTIC_RESOURCE_FIELDS, "kind", "bounds", "sampler", "scale", "inputs"]),
  macroFeatureNetwork: new Set(["id", "name", "description", "tags", ...SEMANTIC_RESOURCE_FIELDS, "stage", "kind", "sources", "algorithm", "constraints", "protectedConnectors"]),
  biomeArchitecture: new Set(["id", "name", "description", "tags", ...SEMANTIC_RESOURCE_FIELDS, "strategy", "fields", "archetypes", "budget"]),
  ecotoneProfile: new Set(["id", "name", "description", "tags", ...SEMANTIC_RESOURCE_FIELDS, "biomes", "width", "curve", "material", "decoration", "density", "boundaryNoise"]),
  worldGeography: new Set(["coastMaterialPolicy", "id", "name", "description", "tags", ...SEMANTIC_RESOURCE_FIELDS, "landmass", "fields", "architecture", "biomeArchitecture", "networks", "ecotones", "backend", "settlementIntent"])
});

const ROLE_BASIS = Object.freeze({
  independent: "novel-kernel",
  preset: "parameter-specialization",
  composition: "multi-system-composition",
  meta: "catalog-orchestration"
});

function validateSemanticMetadata(resource, path) {
  if (resource.semanticRoles !== undefined) for (const [index, value] of assertArray(resource.semanticRoles, `${path}.semanticRoles`, 32).entries()) assertEnum(value, SEMANTIC_ROLES, `${path}.semanticRoles[${index}]`, true);
  if (resource.traits !== undefined) for (const [index, value] of assertArray(resource.traits, `${path}.traits`, 32).entries()) assertEnum(value, SEMANTIC_TRAITS, `${path}.traits[${index}]`, true);
  if (resource.usage !== undefined) {
    assertObject(resource.usage, `${path}.usage`);
    assertAllowedKeys(resource.usage, new Set(SEMANTIC_USAGE), `${path}.usage`);
    for (const key of SEMANTIC_USAGE) assertBoolean(resource.usage[key], `${path}.usage.${key}`);
  }
  assertEnum(resource.reuseScope, REUSE_SCOPES, `${path}.reuseScope`);
  if (resource.realm !== undefined) assertSlug(resource.realm, `${path}.realm`);
  if (resource.shareGroup !== undefined) assertEnum(resource.shareGroup, SHARE_GROUPS, `${path}.shareGroup`, true);
  if (resource.reuseScope === "thematic-shared" && resource.shareGroup === undefined) fail("thematic-sharedには正式shareGroupが必要です", `${path}.shareGroup`);
  if (resource.reuseScope !== undefined && resource.reuseScope !== "thematic-shared" && resource.shareGroup !== undefined) fail("shareGroupはthematic-shared専用です", `${path}.shareGroup`);
}

function validateMemberReference(value, path) {
  assertObject(value, path);
  assertAllowedKeys(value, new Set(["type", "resource", "member"]), path);
  assertEnum(value.type, RESOURCE_TYPES, `${path}.type`, true);
  assertReference(value.resource, `${path}.resource`, true);
  if (value.member !== undefined) assertSlug(value.member, `${path}.member`);
}

function validateModifierEffectMetric(value, path) {
  assertObject(value, path);
  assertAllowedKeys(value, new Set(["minimumScore", "maximumScore", "channels"]), path);
  assertNumber(value.minimumScore, `${path}.minimumScore`, 0, 1, { required: true });
  assertNumber(value.maximumScore, `${path}.maximumScore`, 0, 1, { required: false });
  if (value.maximumScore !== undefined && value.maximumScore < value.minimumScore) fail("maximumScoreはminimumScore以上が必要です", `${path}.maximumScore`);
  if (value.channels !== undefined) for (const [index, channel] of assertNonEmptyArray(value.channels, `${path}.channels`, 8).entries()) assertEnum(channel, ["collision", "walkability", "materials", "objects", "decorations", "topology", "visual"], `${path}.channels[${index}]`, true);
}

function validateSafeParams(params, path) {
  assertObject(params, path);
  if (Object.keys(params).length > 64) fail("paramsは64件以下です", path);
  for (const [key, value] of Object.entries(params)) validateLiteral(value, `${path}.${key}`);
}

function validateBindingSlots(value, path) {
  assertObject(value, path);
  assertAllowedKeys(value, new Set(["floor", "wall", "object", "decoration"]), path);
  for (const [channel, bindings] of Object.entries(value)) {
    assertObject(bindings, `${path}.${channel}`);
    if (!Object.keys(bindings).length) fail("bindingSlotsのchannelには1件以上必要です", `${path}.${channel}`);
    if (Object.keys(bindings).length > 256) fail("bindingSlotsのchannelは256件以下です", `${path}.${channel}`);
    for (const [index, slot] of Object.entries(bindings)) {
      if (!/^[1-9]\d{0,2}$/.test(index) || Number(index) > 256) fail("binding indexは1〜256の整数文字列です", `${path}.${channel}.${index}`);
      assertEnum(slot, PALETTE_SLOT_ROLES, `${path}.${channel}.${index}`, true);
    }
  }
}

function validatePaletteSelection(value, path) {
  if (value.palette !== undefined) assertReference(value.palette, `${path}.palette`, true);
  if (value.secondaryPalette !== undefined) assertReference(value.secondaryPalette, `${path}.secondaryPalette`, true);
  if (value.secondarySlots !== undefined) {
    const slots = assertNonEmptyArray(value.secondarySlots, `${path}.secondarySlots`, PALETTE_SLOT_ROLES.length);
    const seen = new Set();
    for (const [index, slot] of slots.entries()) {
      assertEnum(slot, PALETTE_SLOT_ROLES, `${path}.secondarySlots[${index}]`, true);
      if (seen.has(slot)) fail("secondarySlotsが重複しています", `${path}.secondarySlots[${index}]`);
      seen.add(slot);
    }
  }
  if (value.secondaryPalette !== undefined && value.palette === undefined) fail("secondaryPaletteにはprimary paletteが必要です", `${path}.palette`);
  if (value.secondaryPalette !== undefined && value.secondarySlots === undefined) fail("secondaryPaletteにはsecondarySlotsが必要です", `${path}.secondarySlots`);
  if (value.secondarySlots !== undefined && value.secondaryPalette === undefined) fail("secondarySlotsにはsecondaryPaletteが必要です", `${path}.secondaryPalette`);
  if (value.slotBindings !== undefined) {
    assertObject(value.slotBindings, `${path}.slotBindings`);
    assertAllowedKeys(value.slotBindings, new Set(PALETTE_SLOT_ROLES), `${path}.slotBindings`);
    for (const [slot, member] of Object.entries(value.slotBindings)) validateMemberReference(member, `${path}.slotBindings.${slot}`);
  }
}

function validateInlineBiome(value, path) {
  assertObject(value, path);
  assertAllowedKeys(value, new Set(["recipe", "generator", "template", "params", "modifiers", "allowDuplicateModifiers", "palette", "secondaryPalette", "secondarySlots", "slotBindings", "weight"]), path);
  if (Boolean(value.recipe) === Boolean(value.generator)) fail("recipeまたはgeneratorの片方だけが必要です", path);
  if (value.recipe !== undefined) {
    assertReference(value.recipe, `${path}.recipe`, true);
    for (const key of ["template", "params", "modifiers", "palette", "secondaryPalette", "secondarySlots", "slotBindings"]) {
      if (value[key] !== undefined) fail("recipe参照とinline設定は併用できません", `${path}.${key}`);
    }
  } else {
    assertReference(value.generator, `${path}.generator`, true);
    if (value.template !== undefined) assertReference(value.template, `${path}.template`, true);
    if (value.params !== undefined) validateSafeParams(value.params, `${path}.params`);
    if (value.modifiers !== undefined) assertReferenceArray(value.modifiers, `${path}.modifiers`, 2);
    assertBoolean(value.allowDuplicateModifiers, `${path}.allowDuplicateModifiers`);
    validatePaletteSelection(value, path);
  }
  // WG4-WEIGHT-01: an explicit 0 disables the biome; only negative,
  // infinite, and non-numeric weights fail here.
  assertNumber(value.weight, `${path}.weight`, 0, Infinity, { required: false });
}

// Gate G (Finding 72): worldArchitecture params are a closed set per kind,
// mirroring the runtime contract in architecture-samplers.js. Unknown keys
// (typos, stale keys) fail at load; Region ID existence is checked at sampler
// construction, where the composition regions are visible.
function validateWorldArchitectureParams(kind, params, path) {
  const allowed = architectureParamKeys(kind);
  // A known-but-inapplicable key gets its own diagnostic before the generic
  // unknown-key check, mirroring the sampler-level contract.
  if (params.regionOrder !== undefined && !isStructuralKind(kind)) fail(`params.regionOrderは${kind}では未対応です (順序依存のstructural種別でのみ利用可能です)`, `${path}.regionOrder`);
  for (const key of Object.keys(params)) {
    if (!allowed.includes(key)) fail(`未対応のWorld Architecture paramsです: ${kind}.${key} (利用可能: ${allowed.join(", ")})`, `${path}.${key}`);
  }
  if (params.scale !== undefined && (typeof params.scale !== "number" || !Number.isFinite(params.scale))) {
    fail("params.scaleは有限の数値が必要です", `${path}.scale`);
  }
  if (params.regionOrder !== undefined) {
    if (!Array.isArray(params.regionOrder)) fail("params.regionOrderはRegion IDの配列が必要です", `${path}.regionOrder`);
    if (params.regionOrder.length < 2 || params.regionOrder.length > 8) fail("params.regionOrderは2〜8件のRegion IDが必要です", `${path}.regionOrder`);
    const seen = [];
    for (const [index, id] of params.regionOrder.entries()) {
      assertSlug(id, `${path}.regionOrder[${index}]`);
      if (seen.includes(id)) fail(`params.regionOrderが重複しています: ${id}`, `${path}.regionOrder[${index}]`);
      seen.push(id);
    }
  }
}

function validateWorldRegion(value, path) {
  assertObject(value, path);
  assertAllowedKeys(value, new Set(["id", "name", "weight", "biomes", "modifiers", "allowDuplicateModifiers", "palette", "secondaryPalette", "secondarySlots", "slotBindings"]), path);
  assertSlug(value.id, `${path}.id`);
  if (value.name !== undefined) assertString(value.name, `${path}.name`, 120, false);
  // WG4-WEIGHT-01: an explicit 0 disables the region; only negative,
  // infinite, and non-numeric weights fail here.
  assertNumber(value.weight, `${path}.weight`, 0, Infinity, { required: false });
  for (const [index, biome] of assertNonEmptyArray(value.biomes, `${path}.biomes`, MOD3_LIMITS.worldRegionBiomes).entries()) validateInlineBiome(biome, `${path}.biomes[${index}]`);
  if (value.modifiers !== undefined) assertReferenceArray(value.modifiers, `${path}.modifiers`, 2);
  assertBoolean(value.allowDuplicateModifiers, `${path}.allowDuplicateModifiers`);
  validatePaletteSelection(value, path);
}

function validateGeneratorProfile(profile, path) {
  assertObject(profile, path);
  assertAllowedKeys(profile, new Set(["topologyTags", "playStyle", "eligibleFor", "regionSafe", "modifierSafe", "metaEligible", "requiredSemantics", "providedMasks", "costClass"]), path);
  for (const key of ["topologyTags", "providedMasks"]) if (profile[key] !== undefined) {
    for (const [index, value] of assertArray(profile[key], `${path}.${key}`, 64).entries()) assertSlug(value, `${path}.${key}[${index}]`);
  }
  if (profile.playStyle !== undefined) for (const [index, value] of assertArray(profile.playStyle, `${path}.playStyle`, 16).entries()) assertEnum(value, GENERATOR_PLAY_STYLES, `${path}.playStyle[${index}]`, true);
  if (profile.eligibleFor !== undefined) for (const [index, value] of assertArray(profile.eligibleFor, `${path}.eligibleFor`, 4).entries()) assertEnum(value, GENERATOR_ELIGIBILITY, `${path}.eligibleFor[${index}]`, true);
  assertBoolean(profile.regionSafe, `${path}.regionSafe`);
  assertBoolean(profile.modifierSafe, `${path}.modifierSafe`);
  assertBoolean(profile.metaEligible, `${path}.metaEligible`);
  if (profile.requiredSemantics !== undefined) for (const [index, value] of assertArray(profile.requiredSemantics, `${path}.requiredSemantics`, 64).entries()) {
    if (typeof value !== "string" || !/^[a-z0-9][a-z0-9._-]{0,79}$/.test(value)) fail("semantic runtime IDが必要です", `${path}.requiredSemantics[${index}]`);
  }
  assertEnum(profile.costClass, GENERATOR_COST_CLASSES, `${path}.costClass`);
}

function validateAtmosphere(atmosphere, path) {
  assertObject(atmosphere, path);
  assertAllowedKeys(atmosphere, new Set(["sampleRadius", "updateInterval", "fadeSeconds", "hysteresis", "maxBlendedScenes"]), path);
  assertNumber(atmosphere.sampleRadius, `${path}.sampleRadius`, 1, 16, { integer: true, required: false });
  assertNumber(atmosphere.updateInterval, `${path}.updateInterval`, .05, 5, { required: false });
  assertNumber(atmosphere.fadeSeconds, `${path}.fadeSeconds`, .1, 30, { required: false });
  assertNumber(atmosphere.hysteresis, `${path}.hysteresis`, 0, .5, { required: false });
  assertNumber(atmosphere.maxBlendedScenes, `${path}.maxBlendedScenes`, 1, 2, { integer: true, required: false });
}

function validateAmbientCycle(cycle, path) {
  assertObject(cycle, path);
  assertAllowedKeys(cycle, new Set(["seconds", "volumeVariance", "particleRateVariance", "fogVariance", "ambientLightVariance", "affectsGameplay"]), path);
  assertNumber(cycle.seconds, `${path}.seconds`, 90, 180, { required: true });
  assertNumber(cycle.volumeVariance, `${path}.volumeVariance`, 0, .25, { required: false });
  assertNumber(cycle.particleRateVariance, `${path}.particleRateVariance`, 0, .4, { required: false });
  assertNumber(cycle.fogVariance, `${path}.fogVariance`, 0, .2, { required: false });
  assertNumber(cycle.ambientLightVariance, `${path}.ambientLightVariance`, 0, .2, { required: false });
  if (cycle.affectsGameplay !== undefined && cycle.affectsGameplay !== false) fail("ambientCycleはゲームプレイへ影響できません", `${path}.affectsGameplay`);
}

function validateBiomeTable(table, path) {
  const entries = assertArray(table, path, 64);
  if (!entries.length) fail("biomeTableは1件以上必要です", path);
  for (const [index, reference] of entries.entries()) assertReference(reference, `${path}[${index}]`, true);
}

function validateDecorationFilters(filters, path) {
  assertObject(filters, path);
  const keys = ["includeBiomes", "excludeBiomes", "floorMaterials", "wallMaterials", "candidateSources", "semanticTags"];
  assertAllowedKeys(filters, new Set(keys), path);
  for (const key of ["includeBiomes", "excludeBiomes", "floorMaterials", "wallMaterials", "candidateSources"]) {
    if (filters[key] !== undefined) assertReferenceArray(filters[key], `${path}.${key}`, 64);
  }
  if (filters.semanticTags !== undefined) for (const [index, value] of assertArray(filters.semanticTags, `${path}.semanticTags`, 64).entries()) assertSlug(value, `${path}.semanticTags[${index}]`);
}

function validateCriticalCellExclusion(value, path) {
  if (value === undefined) return;
  if (typeof value === "boolean") return;
  assertObject(value, path);
  assertAllowedKeys(value, new Set(["collision", "objects", "spawn", "stairs", "protectedRoute"]), path);
  for (const key of ["collision", "objects", "spawn", "stairs", "protectedRoute"]) assertBoolean(value[key], `${path}.${key}`);
}

function validateSurfaceTreatmentEntry(entry, path) {
  assertObject(entry, path);
  assertAllowedKeys(entry, new Set(["id", "sprite", "proceduralAsset", "semanticTags", "tint", "opacity", "blend", "blendMode", "minimumQuality", "placement"]), path);
  assertSlug(entry.id, `${path}.id`);
  const sources = [entry.sprite !== undefined, entry.proceduralAsset !== undefined, entry.tint !== undefined].filter(Boolean).length;
  if (sources !== 1) fail("surface treatmentにはsprite・proceduralAsset・tintのいずれか1つが必要です", path);
  if (entry.sprite) validateSprite(entry.sprite, `${path}.sprite`);
  if (entry.proceduralAsset !== undefined && !/^core:(?:floor|wall|decor)-[a-z0-9-]+$/.test(entry.proceduralAsset)) fail("proceduralAssetは公開Core visual IDです", `${path}.proceduralAsset`);
  if (entry.semanticTags !== undefined) for (const [index, value] of assertArray(entry.semanticTags, `${path}.semanticTags`, 32).entries()) assertSlug(value, `${path}.semanticTags[${index}]`);
  if (entry.tint !== undefined) assertColor(entry.tint, `${path}.tint`, true);
  assertNumber(entry.opacity, `${path}.opacity`, 0, 1, { required: false });
  assertEnum(entry.blend || entry.blendMode, ["source-over", "multiply", "screen", "overlay", "lighter"], `${path}.blend`, false);
  assertEnum(entry.minimumQuality, ["off", "light", "standard", "high"], `${path}.minimumQuality`);
  if (entry.placement !== undefined) validatePlacement(entry.placement, `${path}.placement`);
}

function validateTileReference(tile, path) {
  assertObject(tile, path);
  assertAllowedKeys(tile, new Set(["page", "x", "y", "width", "height"]), path);
  assertReference(tile.page, `${path}.page`, true);
  for (const key of ["x", "y"]) assertNumber(tile[key], `${path}.${key}`, 0, 8192, { integer: true });
  for (const key of ["width", "height"]) assertNumber(tile[key], `${path}.${key}`, 1, 8192, { integer: true });
}

function validateFrameRectangle(frame, path) {
  assertObject(frame, path);
  assertAllowedKeys(frame, new Set(["x", "y", "width", "height"]), path);
  for (const key of ["x", "y"]) assertNumber(frame[key], `${path}.${key}`, 0, 8192, { integer: true });
  for (const key of ["width", "height"]) assertNumber(frame[key], `${path}.${key}`, 1, 8192, { integer: true });
}

function validateSprite(sprite, path) {
  assertObject(sprite, path);
  assertAllowedKeys(sprite, new Set(["asset", "frameWidth", "frameHeight", "frame", "anchor"]), path);
  assertAssetPath(sprite.asset, `${path}.asset`, "(?:png|webp|jpg|jpeg)");
  assertNumber(sprite.frameWidth, `${path}.frameWidth`, 1, 8192, { integer: true });
  assertNumber(sprite.frameHeight, `${path}.frameHeight`, 1, 8192, { integer: true });
  assertNumber(sprite.frame, `${path}.frame`, 0, 255, { integer: true, required: false });
  if (sprite.anchor !== undefined) {
    assertObject(sprite.anchor, `${path}.anchor`);
    assertAllowedKeys(sprite.anchor, new Set(["x", "y"]), `${path}.anchor`);
    assertNumber(sprite.anchor.x, `${path}.anchor.x`);
    assertNumber(sprite.anchor.y, `${path}.anchor.y`);
  }
}

function validateLight(light, path) {
  assertObject(light, path);
  assertAllowedKeys(light, new Set(["x", "y", "radius", "color", "intensity", "falloff", "flicker"]), path);
  assertNumber(light.x, `${path}.x`, -1_000_000, 1_000_000, { required: false });
  assertNumber(light.y, `${path}.y`, -1_000_000, 1_000_000, { required: false });
  assertNumber(light.radius, `${path}.radius`, 0, 16, { required: false });
  assertColor(light.color, `${path}.color`);
  assertNumber(light.intensity, `${path}.intensity`, 0, 1, { required: false });
  assertEnum(light.falloff, ["linear", "smooth", "inverse"], `${path}.falloff`);
  assertNumber(light.flicker, `${path}.flicker`, 0, .15, { required: false });
}

function validatePlacement(placement, path) {
  assertObject(placement, path);
  assertAllowedKeys(placement, new Set(["mode", "density", "clusterRadius", "minSpacing", "points", "axis", "period", "width"]), path);
  assertEnum(placement.mode, ["random", "clustered", "jittered-grid", "poisson", "wall-edge", "floor-edge", "biome-interior", "biome-border", "corridor-side", "room-center", "room-edge", "grid", "line", "spline", "landmark", "sparse", "candidate", "repeated-line"], `${path}.mode`, true);
  if (placement.mode === "repeated-line") {
    assertEnum(placement.axis, ["x", "y"], `${path}.axis`, true);
    assertNumber(placement.period, `${path}.period`, 2, 64, { integer: true });
    assertNumber(placement.width, `${path}.width`, 1, Math.min(4, placement.period - 1), { integer: true, required: false });
    assertNumber(placement.minSpacing, `${path}.minSpacing`, 1, 64, { integer: true, required: false });
  } else if (["axis", "period", "width"].some(key => placement[key] !== undefined)) {
    fail("axis/period/width require repeated-line placement", path);
  }
  assertNumber(placement.density, `${path}.density`, 0, 1, { required: false });
  assertNumber(placement.clusterRadius, `${path}.clusterRadius`, 0, 64, { required: false });
  assertNumber(placement.minSpacing, `${path}.minSpacing`, 0, 64, { required: false });
  if (placement.points !== undefined) {
    for (const [index, point] of assertArray(placement.points, `${path}.points`, 64).entries()) {
      if (!Array.isArray(point) || point.length !== 2) fail("pointは[x,y]です", `${path}.points[${index}]`);
      assertNumber(point[0], `${path}.points[${index}][0]`);
      assertNumber(point[1], `${path}.points[${index}][1]`);
    }
  }
}

function validateAudioAsset(asset, path, extraKeys = []) {
  assertObject(asset, path);
  assertAllowedKeys(asset, new Set(["asset", "volume", "loop", "loopStart", "loopEnd", "fadeIn", "fadeOut", ...extraKeys]), path);
  assertAssetPath(asset.asset, `${path}.asset`, "(?:ogg|webm|mp3|wav)");
  if (!(extraKeys.includes("interval") && asset.volume && typeof asset.volume === "object")) assertNumber(asset.volume, `${path}.volume`, 0, 1, { required: false });
  assertBoolean(asset.loop, `${path}.loop`);
  assertNumber(asset.loopStart, `${path}.loopStart`, 0, Infinity, { required: false });
  assertNumber(asset.loopEnd, `${path}.loopEnd`, 0, Infinity, { required: false });
  assertNumber(asset.fadeIn, `${path}.fadeIn`, 0, 30, { required: false });
  assertNumber(asset.fadeOut, `${path}.fadeOut`, 0, 30, { required: false });
}

function validateRange(range, path, minimum, maximum) {
  if (Array.isArray(range)) {
    if (range.length !== 2) fail("rangeは2要素です", path);
    assertNumber(range[0], `${path}[0]`, minimum, maximum);
    assertNumber(range[1], `${path}[1]`, minimum, maximum);
    return;
  }
  assertObject(range, path);
  assertAllowedKeys(range, new Set(["min", "max"]), path);
  assertNumber(range.min, `${path}.min`, minimum, maximum);
  assertNumber(range.max, `${path}.max`, minimum, maximum);
}

const WORLDGEN45_COST_CLASSES = Object.freeze(["light", "medium", "heavy", "experimental"]);
const WORLDGEN45_SEED_POLICIES = Object.freeze(["world", "world-definition", "world-region", "pipeline", "definition"]);
const WORLDGEN45_SAMPLER_KINDS = ENVIRONMENTAL_FIELD_SAMPLER_KINDS;

const ENVIRONMENTAL_FIELD_OPERATOR_INPUTS = Object.freeze({
  builtin: Object.freeze({ min: 0, max: 64, types: Object.freeze(["environmentalField", "macroLandmass"]) }),
  constant: Object.freeze({ min: 0, max: 0, types: Object.freeze([]) }),
  noise: Object.freeze({ min: 0, max: 0, types: Object.freeze([]) }),
  add: Object.freeze({ min: 2, max: 64, types: Object.freeze(["environmentalField"]) }),
  subtract: Object.freeze({ min: 2, max: 2, types: Object.freeze(["environmentalField"]) }),
  multiply: Object.freeze({ min: 2, max: 64, types: Object.freeze(["environmentalField"]) }),
  min: Object.freeze({ min: 2, max: 64, types: Object.freeze(["environmentalField"]) }),
  max: Object.freeze({ min: 2, max: 64, types: Object.freeze(["environmentalField"]) }),
  blend: Object.freeze({ min: 2, max: 2, types: Object.freeze(["environmentalField"]) }),
  remap: Object.freeze({ min: 1, max: 1, types: Object.freeze(["environmentalField"]) }),
  clamp: Object.freeze({ min: 1, max: 1, types: Object.freeze(["environmentalField"]) }),
  invert: Object.freeze({ min: 1, max: 1, types: Object.freeze(["environmentalField"]) })
});

function validateEnvironmentalFieldBuiltinInputs(kind, inputs, path) {
  const contract = ENVIRONMENTAL_FIELD_BUILTIN_DEPENDENCY_CONTRACTS[kind];
  if (!contract) fail(`builtin dependency contractがありません: ${kind}`, path);
  const references = inputs || [];
  const keys = references.map(reference => `${reference.type}:${reference.resource}`);
  if (new Set(keys).size !== keys.length) fail("builtin dependencyは重複できません", path);
  const fieldCount = references.filter(reference => reference.type === "environmentalField").length;
  const macroCount = references.filter(reference => reference.type === "macroLandmass").length;
  if (fieldCount !== contract.requiredFieldDependencies.length) {
    fail(`builtin ${kind}にはrequired field dependencyが${contract.requiredFieldDependencies.length}件必要です`, path);
  }
  if (macroCount !== contract.requiredMacroInputs) {
    fail(`builtin ${kind}にはrequired macroLandmass dependencyが${contract.requiredMacroInputs}件必要です`, path);
  }
}

function validateEnvironmentalFieldOperatorParams(kind, params, path) {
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
  }[kind];
  if (!allowed) return;
  assertAllowedKeys(params, new Set(allowed), path);
  if (kind === "constant") assertNumber(params.value, `${path}.value`, 0, 1, { required: true });
  if (kind === "noise") {
    assertNumber(params.frequency, `${path}.frequency`, 0, 1, { required: false, exclusiveMinimum: true });
    assertNumber(params.octaves, `${path}.octaves`, 1, 8, { integer: true, required: false });
    assertNumber(params.lacunarity, `${path}.lacunarity`, 1, 8, { required: false, exclusiveMinimum: true });
    assertNumber(params.gain, `${path}.gain`, 0, 1, { required: false });
    if (params.salt !== undefined) assertString(params.salt, `${path}.salt`, 120);
  }
  if (kind === "blend") assertNumber(params.weight, `${path}.weight`, 0, 1, { required: false });
  if (kind === "remap" || kind === "clamp") {
    const keys = kind === "remap" ? ["inMin", "inMax", "outMin", "outMax"] : ["min", "max"];
    for (const key of keys) assertNumber(params[key], `${path}.${key}`, -1_000_000, 1_000_000, { required: false });
    if (kind === "remap" && params.inMin !== undefined && params.inMax !== undefined && params.inMax <= params.inMin) {
      fail("remapのinMaxはinMinより大きい値が必要です", `${path}.inMax`);
    }
    if (kind === "remap" && params.outMin !== undefined && params.outMax !== undefined && params.outMax < params.outMin) {
      fail("remapのoutMaxはoutMin以上が必要です", `${path}.outMax`);
    }
    if (kind === "clamp" && params.min !== undefined && params.max !== undefined && params.max < params.min) {
      fail("clampのmaxはmin以上が必要です", `${path}.max`);
    }
  }
}

function validateWorldgen45Bounds(bounds, path) {
  assertObject(bounds, path);
  assertAllowedKeys(bounds, new Set(["x", "y", "width", "height"]), path);
  assertNumber(bounds.x, `${path}.x`, -1_000_000_000, 1_000_000_000, { integer: true, required: true });
  assertNumber(bounds.y, `${path}.y`, -1_000_000_000, 1_000_000_000, { integer: true, required: true });
  assertNumber(bounds.width, `${path}.width`, 1, MOD3_LIMITS.worldgen45.boundsDimension, { integer: true, required: true });
  assertNumber(bounds.height, `${path}.height`, 1, MOD3_LIMITS.worldgen45.boundsDimension, { integer: true, required: true });
}

function validateWorldgen45TypedReference(value, path, expectedTypes = null, { allowPrimaryMacroStage = false } = {}) {
  assertObject(value, path);
  const allowedKeys = allowPrimaryMacroStage && value.type === "macroFeatureNetwork"
    ? new Set(["type", "resource", "stage"])
    : new Set(["type", "resource"]);
  assertAllowedKeys(value, allowedKeys, path);
  assertEnum(value.type, RESOURCE_TYPES, `${path}.type`, true);
  if (expectedTypes && !expectedTypes.includes(value.type)) fail(`${expectedTypes.join("・")}のresource参照が必要です`, `${path}.type`);
  assertReference(value.resource, `${path}.resource`, true);
  if (allowPrimaryMacroStage && value.type === "macroFeatureNetwork") {
    assertEnum(value.stage, ["primary"], `${path}.stage`, true);
  }
}

function validateWorldgen45TypedReferences(value, path, maximum, expectedTypes = null, required = false, referenceOptions = {}) {
  const entries = required ? assertNonEmptyArray(value, path, maximum) : assertArray(value, path, maximum);
  for (const [index, entry] of entries.entries()) validateWorldgen45TypedReference(entry, `${path}[${index}]`, expectedTypes, referenceOptions);
  return entries;
}

function validateWorldgen45SecondarySourceCardinality(sources, path) {
  for (const [type, contract] of Object.entries(SECONDARY_SOURCE_CARDINALITY)) {
    const count = sources.filter(source => source.type === type).length;
    if (count < contract.min || count > contract.max) {
      const expected = contract.min === contract.max ? `exactly ${contract.min}` : `${contract.min}〜${contract.max}`;
      fail(`${type} sourceは${expected}件が必要です（actual: ${count}）`, path);
    }
  }
}

function validateWorldgen45Port(value, path) {
  if (typeof value === "string") {
    assertEnum(value, WORLDGEN45_VALUE_TYPES, path, true);
    return;
  }
  assertObject(value, path);
  assertAllowedKeys(value, new Set(["type", "required", "maxItems"]), path);
  assertEnum(value.type, WORLDGEN45_VALUE_TYPES, `${path}.type`, true);
  assertBoolean(value.required, `${path}.required`);
  assertNumber(value.maxItems, `${path}.maxItems`, 1, MOD3_LIMITS.worldgen45.maxOutputCells, { integer: true, required: false });
}

function validateWorldgen45TypedLiteral(value, path) {
  assertObject(value, path);
  if (!Object.prototype.hasOwnProperty.call(value, "type") || !Object.prototype.hasOwnProperty.call(value, "value")) {
    fail("{type,value}形式のtyped valueが必要です", path);
  }
  assertAllowedKeys(value, new Set(["type", "value"]), path);
  assertEnum(value.type, WORLDGEN45_VALUE_TYPES, `${path}.type`, true);
  assertSafeDeclarative(value.value, `${path}.value`);
  if (value.type === "region-bounds") validateWorldgen45Bounds(value.value, `${path}.value`);
}

function validateWorldgen45Ports(value, path, { required = false, maximum = MOD3_LIMITS.worldgen45.ports } = {}) {
  assertObject(value, path);
  const keys = Object.keys(value);
  if (keys.length > maximum) fail(`portは${maximum}件以下です`, path);
  if (required && !keys.length) fail("portが1件以上必要です", path);
  for (const [name, port] of Object.entries(value)) {
    assertSlug(name, `${path}.${name}`);
    validateWorldgen45Port(port, `${path}.${name}`);
  }
}

function validateWorldgen45Budget(value, path) {
  assertObject(value, path);
  const allowed = new Set(["iterations", "steps", "nodes", "backtracks", "evaluations", "candidates", "decisions", "grounding", "generations", "archive", "cells"]);
  assertAllowedKeys(value, allowed, path);
  const entries = Object.entries(value);
  if (!entries.length) fail("budgetには1件以上必要です", path);
  if (entries.length > MOD3_LIMITS.worldgen45.budgetEntries) fail(`budgetは${MOD3_LIMITS.worldgen45.budgetEntries}件以下です`, path);
  for (const [key, budget] of entries) assertNumber(budget, `${path}.${key}`, 1, MOD3_LIMITS.worldgen45.budgetValue, { integer: true, required: true });
}

function validateWorldgen45Endpoint(value, path) {
  assertObject(value, path);
  assertAllowedKeys(value, new Set(["node", "port"]), path);
  assertSlug(value.node, `${path}.node`);
  assertSlug(value.port, `${path}.port`);
}

function validateWorldgen45PipelineOutputs(value, path) {
  assertObject(value, path);
  if (Object.keys(value).length > MOD3_LIMITS.worldgen45.pipelineOutputs) fail(`pipeline outputは${MOD3_LIMITS.worldgen45.pipelineOutputs}件以下です`, path);
  if (!Object.keys(value).length) fail("pipeline outputが1件以上必要です", path);
  for (const [name, output] of Object.entries(value)) {
    assertSlug(name, `${path}.${name}`);
    if (!plainObject(output)) fail("pipeline outputには実行endpointが必要です", `${path}.${name}`);
    const keys = new Set(["node", "port", "type", "maxItems"]);
    assertAllowedKeys(output, keys, `${path}.${name}`);
    validateWorldgen45Endpoint({ node: output.node, port: output.port }, `${path}.${name}`);
    if (Object.prototype.hasOwnProperty.call(output, "type")) {
      assertEnum(output.type, WORLDGEN45_VALUE_TYPES, `${path}.${name}.type`, true);
      assertNumber(output.maxItems, `${path}.${name}.maxItems`, 1, MOD3_LIMITS.worldgen45.maxOutputCells, { integer: true, required: false });
    } else if (Object.prototype.hasOwnProperty.call(output, "maxItems")) {
      fail("pipeline outputのmaxItemsにはtypeが必要です", `${path}.${name}.type`);
    }
  }
}

function validateWorldgen45PredicateValue(value, path) {
  if (plainObject(value)) {
    assertAllowedKeys(value, new Set(["min", "max"]), path);
    assertNumber(value.min, `${path}.min`, -1_000_000, 1_000_000, { required: true });
    assertNumber(value.max, `${path}.max`, -1_000_000, 1_000_000, { required: true });
    if (value.max < value.min) fail("predicateのmaxはmin以上が必要です", `${path}.max`);
    return;
  }
  validateLiteral(value, path);
}

function validateWorldgen45FieldPredicate(value, path) {
  assertObject(value, path);
  assertAllowedKeys(value, new Set(["field", "operator", "value"]), path);
  validateWorldgen45TypedReference(value.field, `${path}.field`, ["environmentalField"]);
  assertEnum(value.operator, ["lt", "lte", "eq", "gte", "gt", "in", "between"], `${path}.operator`, true);
  validateWorldgen45PredicateValue(value.value, `${path}.value`);
}

function validateWorldgen45Sampler(value, path) {
  if (typeof value === "string") {
    assertEnum(value, WORLDGEN45_SAMPLER_KINDS, path, true);
    return;
  }
  assertObject(value, path);
  assertAllowedKeys(value, new Set(["kind", "inputs", "params"]), path);
  assertEnum(value.kind, WORLDGEN45_SAMPLER_KINDS, `${path}.kind`, true);
  const kind = value.kind === "global-coordinate" ? "builtin" : value.kind === "derived" ? "builtin" : value.kind;
  const contract = ENVIRONMENTAL_FIELD_OPERATOR_INPUTS[kind] || ENVIRONMENTAL_FIELD_OPERATOR_INPUTS.builtin;
  const inputs = value.inputs === undefined ? [] : validateWorldgen45TypedReferences(value.inputs, `${path}.inputs`, 64, contract.types);
  if (inputs.length < contract.min || inputs.length > contract.max) {
    fail(`${kind} operatorの入力数は${contract.min}〜${contract.max}件です`, `${path}.inputs`);
  }
  if (value.params !== undefined) {
    validateSafeParams(value.params, `${path}.params`);
    validateEnvironmentalFieldOperatorParams(kind, value.params, `${path}.params`);
  } else if (kind === "constant") {
    fail("constant operatorにはparams.valueが必要です", `${path}.params`);
  }
}

function validateWorldgen45NetworkConstraints(value, path, stage = "primary") {
  assertObject(value, path);
  if (stage === "secondary") {
    assertAllowedKeys(value, new Set(SECONDARY_CONSTRAINT_KEYS), path);
    assertNumber(value.maxAnchors, `${path}.maxAnchors`, 0, MOD3_LIMITS.worldgen45.secondaryFeatureAnchors, { integer: true, required: false });
    assertNumber(value.maxCandidateEdges, `${path}.maxCandidateEdges`, 1, MOD3_LIMITS.worldgen45.secondaryCandidateEdges, { integer: true, required: false });
    assertNumber(value.maxExtraEdges, `${path}.maxExtraEdges`, 0, MOD3_LIMITS.worldgen45.secondaryExtraEdges, { integer: true, required: false });
    assertNumber(value.maxFeatures, `${path}.maxFeatures`, 1, MOD3_LIMITS.worldgen45.maxOutputCells, { integer: true, required: false });
    assertNumber(value.maxPathLength, `${path}.maxPathLength`, 1, MOD3_LIMITS.worldgen45.secondaryPathLength, { integer: true, required: false });
    assertNumber(value.maxRepairAttempts, `${path}.maxRepairAttempts`, 0, MOD3_LIMITS.worldgen45.secondaryRepairAttempts, { integer: true, required: false });
    assertNumber(value.maxMemoryBytes, `${path}.maxMemoryBytes`, 1, MOD3_LIMITS.worldgen45.maxMemoryBytes, { integer: true, required: false });
    assertNumber(value.maxOutputCells, `${path}.maxOutputCells`, 1, MOD3_LIMITS.worldgen45.maxOutputCells, { integer: true, required: false });
    assertNumber(value.maxWork, `${path}.maxWork`, 1, MOD3_LIMITS.worldgen45.budgetValue, { integer: true, required: false });
    assertNumber(value.extraEdgeRatio, `${path}.extraEdgeRatio`, 0, 1, { required: false });
    if (value.landWater !== undefined && value.landWater !== "land-only") fail("K2 landWaterは省略またはland-onlyだけを受け付けます", `${path}.landWater`);
    if (value.regionBoundary !== undefined && value.regionBoundary !== "allow") fail("K2 regionBoundaryは省略またはallowだけを受け付けます", `${path}.regionBoundary`);
    return;
  }
  assertAllowedKeys(value, new Set(PRIMARY_NATURAL_CONSTRAINT_KEYS), path);
  assertNumber(value.maxFeatures, `${path}.maxFeatures`, 1, MOD3_LIMITS.worldgen45.maxOutputCells, { integer: true, required: false });
  assertNumber(value.maxMemoryBytes, `${path}.maxMemoryBytes`, 1, MOD3_LIMITS.worldgen45.maxMemoryBytes, { integer: true, required: false });
  assertNumber(value.maxOutputCells, `${path}.maxOutputCells`, 1, MOD3_LIMITS.worldgen45.maxOutputCells, { integer: true, required: false });
  assertNumber(value.maxWork, `${path}.maxWork`, 1, MOD3_LIMITS.worldgen45.budgetValue, { integer: true, required: false });
  assertNumber(value.maxRiverSources, `${path}.maxRiverSources`, 1, MOD3_LIMITS.worldgen45.maxOutputCells, { integer: true, required: false });
  assertNumber(value.maxPathLength, `${path}.maxPathLength`, 1, MOD3_LIMITS.worldgen45.boundsDimension, { integer: true, required: false });
  assertNumber(value.riverSourceThreshold, `${path}.riverSourceThreshold`, 1, MOD3_LIMITS.worldgen45.maxOutputCells, { integer: true, required: false });
  assertNumber(value.minRiverLength, `${path}.minRiverLength`, 1, MOD3_LIMITS.worldgen45.boundsDimension, { integer: true, required: false });
  assertNumber(value.ridgeThreshold, `${path}.ridgeThreshold`, 0, 1, { required: false });
  assertNumber(value.valleyConcavityThreshold, `${path}.valleyConcavityThreshold`, 0, 1, { required: false });
  if (value.landWater !== undefined && value.landWater !== "land-only") fail("K1 landWaterは省略またはland-onlyだけを受け付けます", `${path}.landWater`);
  if (value.regionBoundary !== undefined && value.regionBoundary !== "allow") fail("K1 regionBoundaryは省略またはallowだけを受け付けます", `${path}.regionBoundary`);
}

function validateWorldgen45Connector(value, path) {
  assertObject(value, path);
  assertAllowedKeys(value, new Set(["id", "points"]), path);
  assertSlug(value.id, `${path}.id`);
  if (value.points !== undefined) {
    for (const [index, point] of assertArray(value.points, `${path}.points`, MOD3_LIMITS.worldgen45.connectorPoints).entries()) {
      if (!Array.isArray(point) || point.length !== 2) fail("connector pointは[x,y]です", `${path}.points[${index}]`);
      assertNumber(point[0], `${path}.points[${index}][0]`, -1_000_000_000, 1_000_000_000, { integer: true });
      assertNumber(point[1], `${path}.points[${index}][1]`, -1_000_000_000, 1_000_000_000, { integer: true });
    }
  }
}

function validateWorldgen45SettlementIntent(value, path) {
  assertObject(value, path);
  assertAllowedKeys(value, new Set(["type", "bounds", "anchors", "definitionHash", "settlementIntentHash"]), path);
  if (value.type !== "settlement-intent") fail("typeはsettlement-intentである必要があります", `${path}.type`);
  validateWorldgen45Bounds(value.bounds, `${path}.bounds`);
  const anchors = assertArray(value.anchors, `${path}.anchors`, MOD3_LIMITS.worldgen45.connectorPoints);
  const ids = new Set();
  for (const [index, anchor] of anchors.entries()) {
    const anchorPath = `${path}.anchors[${index}]`;
    assertObject(anchor, anchorPath);
    assertAllowedKeys(anchor, new Set(["id", "x", "y", "role", "weight"]), anchorPath);
    assertSlug(anchor.id, `${anchorPath}.id`);
    if (ids.has(anchor.id)) fail("Settlement Intent anchor IDが重複しています", `${anchorPath}.id`);
    ids.add(anchor.id);
    assertNumber(anchor.x, `${anchorPath}.x`, -1_000_000_000, 1_000_000_000, { required: true });
    assertNumber(anchor.y, `${anchorPath}.y`, -1_000_000_000, 1_000_000_000, { required: true });
    assertString(anchor.role, `${anchorPath}.role`, 64, false);
    assertNumber(anchor.weight, `${anchorPath}.weight`, 0, Infinity, { required: false, exclusiveMinimum: true });
  }
  assertString(value.definitionHash, `${path}.definitionHash`, 256, false);
  assertString(value.settlementIntentHash, `${path}.settlementIntentHash`, 256, false);
}

function validateWorldgen45Density(value, path) {
  if (typeof value === "number") {
    assertNumber(value, path, 0, 1, { required: true });
    return;
  }
  assertObject(value, path);
  assertAllowedKeys(value, new Set(["min", "max", "curve"]), path);
  assertNumber(value.min, `${path}.min`, 0, 1, { required: true });
  assertNumber(value.max, `${path}.max`, 0, 1, { required: true });
  if (value.max < value.min) fail("densityのmaxはmin以上が必要です", `${path}.max`);
  assertEnum(value.curve, ["linear", "smooth", "step"], `${path}.curve`);
}

function validateWorldgen45BoundaryNoise(value, path) {
  assertObject(value, path);
  assertAllowedKeys(value, new Set(["kind", "scale", "amplitude", "seedPolicy"]), path);
  assertEnum(value.kind, ECOTONE_BOUNDARY_NOISE_KINDS, `${path}.kind`, true);
  assertNumber(value.scale, `${path}.scale`, 0, MOD3_LIMITS.worldgen45.boundsDimension, { required: true, exclusiveMinimum: true });
  assertNumber(value.amplitude, `${path}.amplitude`, 0, 1, { required: true });
  assertEnum(value.seedPolicy, WORLDGEN45_SEED_POLICIES, `${path}.seedPolicy`);
}

function validateWorldgen45Backend(value, path) {
  assertObject(value, path);
  assertAllowedKeys(value, new Set(["mode", "chunkSize", "cacheLimit"]), path);
  assertEnum(value.mode, ["fixed", "chunked"], `${path}.mode`, true);
  if (value.chunkSize !== undefined) assertEnum(value.chunkSize, [16, 32, 64], `${path}.chunkSize`, true);
  assertNumber(value.cacheLimit, `${path}.cacheLimit`, 1, 4096, { integer: true, required: false });
  if (value.mode === "fixed" && value.chunkSize !== undefined) fail("fixed backendではchunkSizeを指定できません", `${path}.chunkSize`);
}

export const MATERIAL3_ALLOWED_KEYS = Object.freeze([
  "id", "runtimeId", "name", "category", "color", "representativeColor", "tile", "variations",
  "connectGroup", "transitionPriority", "proceduralOverlay", "autotileKeyFormat", "autotile",
  "proceduralAsset", "role", "semanticTags", "traits", "topology", "minimapRole", "walkability",
  "wallTextureTransform"
]);
const MATERIAL3_ALLOWED_KEY_SET = new Set(MATERIAL3_ALLOWED_KEYS);

export const MATERIAL3_ENUMS = Object.freeze({
  autotileKeyFormat: Object.freeze(["raw-mask", "blob47-index"]),
  wallTextureTransform: Object.freeze(["grid-mirror"]),
  role: Object.freeze(["surface", "barrier"]),
  topology: Object.freeze(["fill", "region", "network", "wall"]),
  walkability: Object.freeze(["walkable", "blocked", "unspecified"])
});

function validateMaterial(material, path, kind) {
  assertObject(material, path);
  assertAllowedKeys(material, MATERIAL3_ALLOWED_KEY_SET, path);
  assertSlug(material.id, `${path}.id`);
  if (material.name !== undefined) assertString(material.name, `${path}.name`, 120, false);
  if (material.runtimeId !== undefined) assertString(material.runtimeId, `${path}.runtimeId`, 160, true);
  if (material.category !== undefined) assertSlug(material.category, `${path}.category`);
  assertColor(material.color, `${path}.color`);
  assertColor(material.representativeColor, `${path}.representativeColor`);
  if (material.tile !== undefined) validateTileReference(material.tile, `${path}.tile`);
  if (material.variations !== undefined) for (const [index, tile] of assertArray(material.variations, `${path}.variations`, 32).entries()) validateTileReference(tile, `${path}.variations[${index}]`);
  if (material.connectGroup !== undefined) assertSlug(material.connectGroup, `${path}.connectGroup`);
  assertNumber(material.transitionPriority, `${path}.transitionPriority`, -1000, 1000, { integer: true, required: false });
  assertBoolean(material.proceduralOverlay, `${path}.proceduralOverlay`);
  if (material.proceduralAsset !== undefined) {
    if (!/^core:(?:floor|wall)-[a-z0-9-]+$/.test(material.proceduralAsset)) fail("proceduralAssetは公開core floor/wall IDです", `${path}.proceduralAsset`);
    if (material.tile !== undefined || material.variations !== undefined || material.autotile !== undefined) fail("proceduralAssetとsprite tileは排他的です", path);
  }
  if (material.role !== undefined) assertEnum(material.role, MATERIAL3_ENUMS.role, `${path}.role`);
  if (material.topology !== undefined) assertEnum(material.topology, MATERIAL3_ENUMS.topology, `${path}.topology`);
  if (material.minimapRole !== undefined) assertSlug(material.minimapRole, `${path}.minimapRole`);
  if (material.walkability !== undefined) assertEnum(material.walkability, MATERIAL3_ENUMS.walkability, `${path}.walkability`);
  if (material.autotileKeyFormat !== undefined) assertEnum(material.autotileKeyFormat, MATERIAL3_ENUMS.autotileKeyFormat, `${path}.autotileKeyFormat`);
  if (material.wallTextureTransform !== undefined) {
    if (kind !== "wall") fail("wallTextureTransformは壁専用です", `${path}.wallTextureTransform`);
    assertEnum(material.wallTextureTransform, MATERIAL3_ENUMS.wallTextureTransform, `${path}.wallTextureTransform`);
  }
  for (const key of ["semanticTags", "traits"]) if (material[key] !== undefined) for (const [index, value] of assertArray(material[key], `${path}.${key}`, 32).entries()) assertSlug(value, `${path}.${key}[${index}]`);
  if (material.autotile !== undefined) {
    assertObject(material.autotile, `${path}.autotile`);
    if (Object.keys(material.autotile).length > 47) fail("autotileは47件以下です", `${path}.autotile`);
    for (const [mask, tile] of Object.entries(material.autotile)) validateTileReference(tile, `${path}.autotile.${mask}`);
  }
}

const FIXED_TILE_KINDS = Object.freeze(["floor", "wall", "object", "decoration"]);
const FIXED_TILE_APPEARANCE_KEYS = new Set(["palette", "state", "variant", "orientation", "hsv", "tint"]);
const FIXED_TILE_MATERIAL_APPEARANCE_KEYS = new Set(["hsv", "tint"]);
const FIXED_TILE_CORE_TERRAIN_APPEARANCE_KEYS = new Set([...FIXED_TILE_APPEARANCE_KEYS, "solidSurface"]);

function validateFixedTileAppearance(value, path, { material = false, coreTerrain = false } = {}) {
  assertObject(value, path);
  const keys = material ? FIXED_TILE_MATERIAL_APPEARANCE_KEYS
    : coreTerrain ? FIXED_TILE_CORE_TERRAIN_APPEARANCE_KEYS : FIXED_TILE_APPEARANCE_KEYS;
  assertAllowedKeys(value, keys, path);
  if (value.solidSurface !== undefined && typeof value.solidSurface !== "boolean") fail("solidSurfaceは真偽値で指定してください", `${path}.solidSurface`);
  if (value.palette !== undefined) assertObject(value.palette, `${path}.palette`);
  if (value.state !== undefined) assertString(value.state, `${path}.state`, 40);
  if (value.variant !== undefined) assertNumber(value.variant, `${path}.variant`, 0, 15, { integer: true });
  if (value.orientation !== undefined) assertEnum(value.orientation, [0, 90, 180, 270], `${path}.orientation`, true);
  if (value.hsv !== undefined) {
    assertObject(value.hsv, `${path}.hsv`);
    assertAllowedKeys(value.hsv, new Set(["hue", "saturation", "value", "alpha"]), `${path}.hsv`);
    if (value.hsv.hue !== undefined) assertNumber(value.hsv.hue, `${path}.hsv.hue`);
    if (value.hsv.saturation !== undefined) assertNumber(value.hsv.saturation, `${path}.hsv.saturation`, 0, 2);
    if (value.hsv.value !== undefined) assertNumber(value.hsv.value, `${path}.hsv.value`, 0, 2);
    if (value.hsv.alpha !== undefined) assertNumber(value.hsv.alpha, `${path}.hsv.alpha`, 0, 1);
  }
  if (value.tint !== undefined) assertString(value.tint, `${path}.tint`, 16);
}

function validateFixedTileBinding(kind, raw, path) {
  assertObject(raw, path);
  const allowed = kind === "object"
    ? new Set(["asset", "collision", "orientation", "appearance", "attachments"])
    : kind === "decoration"
      ? new Set(["asset", "appearance"])
      : new Set(["asset", "materialSet", "material", "appearance"]);
  assertAllowedKeys(raw, allowed, path);
  const hasAsset = raw.asset !== undefined;
  const hasMaterialSet = raw.materialSet !== undefined;
  const hasMaterial = raw.material !== undefined;
  if (["floor", "wall"].includes(kind)) {
    if (hasAsset === (hasMaterialSet || hasMaterial) || hasMaterialSet !== hasMaterial) {
      fail(`${kind} bindingにはCore assetまたはmaterialSetとmaterialの組が必要です`, path);
    }
    if (hasAsset) {
      assertReference(raw.asset, `${path}.asset`, true);
      if (raw.asset.split(":")[0] !== "core") fail("floor/wall assetはCore assetである必要があります", `${path}.asset`);
    } else {
      assertReference(raw.materialSet, `${path}.materialSet`, true);
      if (!raw.materialSet.includes(":")) fail("materialSetはfully-qualifiedなpack:idが必要です", `${path}.materialSet`);
      assertSlug(raw.material, `${path}.material`);
    }
    if (raw.appearance !== undefined) validateFixedTileAppearance(raw.appearance, `${path}.appearance`, { material: hasMaterialSet, coreTerrain: hasAsset });
  } else {
    if (!hasAsset) fail(`${kind} bindingにはCore assetが必要です`, `${path}.asset`);
    assertReference(raw.asset, `${path}.asset`, true);
    if (raw.asset.split(":")[0] !== "core") fail(`${kind} bindingはCore assetだけを受け付けます`, `${path}.asset`);
    if (raw.appearance !== undefined) validateFixedTileAppearance(raw.appearance, `${path}.appearance`);
    if (kind === "object") {
      assertEnum(raw.collision, ["blocking", "passable"], `${path}.collision`, true);
      if (raw.orientation !== undefined) assertEnum(raw.orientation, [0, 90, 180, 270], `${path}.orientation`, true);
      const asset = CORE_VISUAL_LIBRARY.asset(raw.asset);
      if (asset.recommendedCollision !== raw.collision) {
        fail(`${raw.asset} collision must match recommendedCollision=${asset.recommendedCollision}`, `${path}.collision`);
      }
      if (raw.attachments !== undefined) {
        for (const [index, attachment] of assertArray(raw.attachments, `${path}.attachments`, 4).entries()) {
          const attachmentPath = `${path}.attachments[${index}]`;
          assertObject(attachment, attachmentPath);
          assertAllowedKeys(attachment, new Set(["slot", "asset", "appearance"]), attachmentPath);
          assertSlug(attachment.slot, `${attachmentPath}.slot`);
          assertReference(attachment.asset, `${attachmentPath}.asset`, true);
          if (attachment.appearance !== undefined) validateFixedTileAppearance(attachment.appearance, `${attachmentPath}.appearance`);
        }
      }
    } else if (raw.collision !== undefined) {
      fail("decorations are always non-colliding", `${path}.collision`);
    }
  }
  if (raw.appearance?.orientation !== undefined && raw.orientation !== undefined
    && raw.appearance.orientation !== raw.orientation) {
    fail("orientation and appearance.orientation must agree", `${path}.orientation`);
  }
  try {
    return normalizeBinding(kind, raw);
  } catch (error) {
    fail(error?.message || "binding appearance is invalid", path);
  }
}

function validateFixedTileResource(resource, path) {
  assertAllowedKeys(resource, new Set([
    "id", "name", "description", "tags", ...SEMANTIC_RESOURCE_FIELDS,
    "kind", "space", "tileMap", "spawn", "visualScene", "audioScene"
  ]), path);
  if (!resource.space || resource.space.mode !== "fixed") fail("fixed-tileにはspace.mode=fixedが必要です", `${path}.space`);
  const { width, height } = resource.space;
  const cellCount = width * height;
  if (!Number.isSafeInteger(cellCount) || cellCount > 65_536) fail("fixed-tileは最大65,536セルです", `${path}.space`);

  const tileMap = assertObject(resource.tileMap, `${path}.tileMap`);
  assertAllowedKeys(tileMap, new Set(["format", "bindings", "terrain", "floor", "wall", "object", "decoration"]), `${path}.tileMap`);
  if (tileMap.format !== "dense-v1") fail("tileMap.formatはdense-v1が必要です", `${path}.tileMap.format`);
  const rawTables = assertObject(tileMap.bindings, `${path}.tileMap.bindings`);
  assertAllowedKeys(rawTables, new Set(FIXED_TILE_KINDS), `${path}.tileMap.bindings`);
  const tables = {};
  const keys = Object.fromEntries(FIXED_TILE_KINDS.map(kind => [kind, new Set()]));
  for (const kind of FIXED_TILE_KINDS) {
    const tablePath = `${path}.tileMap.bindings.${kind}`;
    const table = assertArray(rawTables[kind], tablePath, BINDING_LIMITS[kind]);
    if (table.length < 1 || table[0] !== null) fail("binding index 0 must be literal null", `${tablePath}[0]`);
    tables[kind] = table;
    for (let index = 1; index < table.length; index++) {
      if (!(index in table) || table[index] === null) fail("non-null binding indices must be contiguous", `${tablePath}[${index}]`);
      const normalized = validateFixedTileBinding(kind, table[index], `${tablePath}[${index}]`);
      const key = stableBindingKey(kind, normalized);
      if (keys[kind].has(key)) fail("duplicate binding definition", `${tablePath}[${index}]`);
      keys[kind].add(key);
    }
  }

  const arrays = {};
  for (const key of ["terrain", "floor", "wall", "object", "decoration"]) {
    const value = assertArray(tileMap[key], `${path}.tileMap.${key}`, 65_536);
    if (value.length !== cellCount) fail(`配列長は${cellCount}が必要です`, `${path}.tileMap.${key}`);
    arrays[key] = value;
  }
  const used = Object.fromEntries(FIXED_TILE_KINDS.map(kind => [kind, new Set()]));
  for (let index = 0; index < cellCount; index++) {
    const terrain = arrays.terrain[index];
    if (terrain !== 1 && terrain !== 2) fail("terrainは1(floor)または2(wall)が必要です", `${path}.tileMap.terrain[${index}]`);
    for (const kind of FIXED_TILE_KINDS) {
      const value = assertNumber(arrays[kind][index], `${path}.tileMap.${kind}[${index}]`, 0, tables[kind].length - 1, { integer: true });
      if (value > 0) {
        if (!tables[kind][value]) fail(`${kind} binding ${value} is missing`, `${path}.tileMap.${kind}[${index}]`);
        used[kind].add(value);
      }
    }
    if (terrain === 1) {
      if (arrays.floor[index] < 1 || arrays.wall[index] !== 0) fail("floor terrain requires floor binding and wall=0", `${path}.tileMap[${index}]`);
    } else if (arrays.wall[index] < 1 || arrays.floor[index] !== 0 || arrays.object[index] !== 0 || arrays.decoration[index] !== 0) {
      fail("wall terrain requires wall binding and zero floor/object/decoration", `${path}.tileMap[${index}]`);
    }
    const x = index % width, y = Math.floor(index / width);
    const border = x === 0 || y === 0 || x === width - 1 || y === height - 1;
    if (border && terrain !== 2) fail("outer border must be explicitly authored as wall", `${path}.tileMap.terrain[${index}]`);
  }
  for (const kind of FIXED_TILE_KINDS) {
    for (let index = 1; index < tables[kind].length; index++) {
      if (!used[kind].has(index)) fail(`unused ${kind} binding ${index}`, `${path}.tileMap.bindings.${kind}[${index}]`);
    }
  }
  if (resource.spawn !== undefined) validateFixedTileSpawn(resource.spawn, arrays.terrain, width, height, `${path}.spawn`);
  for (const key of ["visualScene", "audioScene"]) if (resource[key] !== undefined) assertReference(resource[key], `${path}.${key}`, true);
}

// Fixed-tile v1.1 additive amendment: an optional authored start cell. The
// blocking-object and connectivity rules need the binding tables and are
// enforced by compileFixedTileDescriptor; this pass rejects everything that is
// decidable from the resource alone, and never repairs a bad value.
function validateFixedTileSpawn(spawn, terrain, width, height, path) {
  assertObject(spawn, path);
  assertAllowedKeys(spawn, new Set(["x", "y"]), path);
  assertNumber(spawn.x, `${path}.x`, 1, width - 2, { integer: true });
  assertNumber(spawn.y, `${path}.y`, 1, height - 2, { integer: true });
  if (terrain[spawn.y * width + spawn.x] !== 1) fail("spawnは床(terrain=1)のセルである必要があります", path);
}


function validateSemanticFeatures(value, path) {
  const closed = (v, keys, p) => { assertObject(v, p); assertAllowedKeys(v, new Set(keys), p); };
  closed(value, ['layout','radius','layers','relations','terrain','application'], path);
  assertEnum(value.application, ['root','all'], `${path}.application`);
  closed(value.layout, ['spacing','offsetX','offsetY','jitter'], `${path}.layout`);
  assertNumber(value.layout.spacing, `${path}.layout.spacing`, 16, 128);
  for (const k of ['offsetX','offsetY']) assertNumber(value.layout[k], `${path}.layout.${k}`, -128, 128, { required: false });
  assertNumber(value.layout.jitter, `${path}.layout.jitter`, 0, 8, { required: false });
  assertNumber(value.radius, `${path}.radius`, 1, 64);
  const color = (v,p) => { if (typeof v !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(v)) fail('six-digit color required',p); };
  for (const [i, layer] of assertArray(value.layers, `${path}.layers`, 64).entries()) {
    const p = `${path}.layers[${i}]`;
    closed(layer, ['shape','x','y','rx','ry','points','width','color','opacity','terrain'], p);
    assertEnum(layer.shape, ['ellipse','polygon','path'], `${p}.shape`, true);
    color(layer.color, `${p}.color`);
    assertNumber(layer.opacity, `${p}.opacity`, 0, 1, { required: false });
    assertEnum(layer.terrain, ['any','floor','wall'], `${p}.terrain`);
    for (const k of ['x','y']) assertNumber(layer[k], `${p}.${k}`, -value.radius, value.radius, { required: false });
    if (layer.shape === 'ellipse') {
      for (const k of ['rx','ry']) assertNumber(layer[k], `${p}.${k}`, .05, value.radius);
      if (Math.abs(layer.x || 0) + layer.rx > value.radius || Math.abs(layer.y || 0) + layer.ry > value.radius) fail('layer exceeds footprint', p);
      if (layer.points !== undefined || layer.width !== undefined) fail('ellipse cannot have path fields', p);
    } else {
      const points = assertArray(layer.points, `${p}.points`, 32);
      if (points.length < (layer.shape === 'polygon' ? 3 : 2)) fail('insufficient vertices', p);
      for (const [j, point] of points.entries()) {
        assertArray(point, `${p}.points[${j}]`, 2);
        if (point.length !== 2) fail('coordinate pair required', p);
        for (const c of point) assertNumber(c, p, -value.radius, value.radius);
      }
      if (layer.shape === 'path') assertNumber(layer.width, `${p}.width`, .05, 8);
      if (layer.rx !== undefined || layer.ry !== undefined || layer.x !== undefined || layer.y !== undefined) fail('path/polygon cannot have ellipse fields', p);
    }
  }
  if (value.relations !== undefined) {
    const p = `${path}.relations`, r = value.relations;
    closed(r, ['kind','width','color','opacity'], p);
    assertEnum(r.kind, ['grid-neighbors'], `${p}.kind`, true);
    assertNumber(r.width, `${p}.width`, .05, 8); color(r.color, `${p}.color`);
    assertNumber(r.opacity, `${p}.opacity`, 0, 1, { required: false });
  }
  if (value.terrain !== undefined) {
    const p = `${path}.terrain`, t = value.terrain;
    closed(t, ['morphology','outerRadius','innerRadius','shorelineWidth','breakWidth','routeCrossingPolicy','waterMaterial','shallowMaterial','landMaterial','shoreMaterial','bridgeMaterial'], p);
    assertEnum(t.morphology, ['lake','ring','broken-ring'], `${p}.morphology`, true);
    assertEnum(t.routeCrossingPolicy, ['grid-bridge'], `${p}.routeCrossingPolicy`, true);
    assertNumber(t.outerRadius, `${p}.outerRadius`, 2, 48);
    assertNumber(t.innerRadius, `${p}.innerRadius`, 1, 47);
    assertNumber(t.shorelineWidth, `${p}.shorelineWidth`, .1, 8);
    assertNumber(t.breakWidth, `${p}.breakWidth`, 0, 1, { required: t.morphology === 'broken-ring' });
    if (t.innerRadius >= t.outerRadius || t.outerRadius + t.shorelineWidth > value.layout.spacing / 2 || t.outerRadius > value.radius) fail('nonoverlapping bounded morphology required', p);
    for (const k of ['waterMaterial','shallowMaterial','landMaterial','shoreMaterial','bridgeMaterial']) assertSlug(t[k], `${p}.${k}`);
  }
}

function validateResourceDetails(type, resource, path, { ownerPackId = null } = {}) {
  if (type === "generator") {
    assertEnum(resource.class, ["whole-map", "region", "macro-region", "graph", "classic"], `${path}.class`);
    if (resource.capabilities !== undefined) for (const [index, capability] of assertArray(resource.capabilities, `${path}.capabilities`, 3).entries()) assertEnum(capability, ["fixed", "chunked", "region"], `${path}.capabilities[${index}]`, true);
    if (resource.layout !== undefined) for (const [index, row] of assertArray(resource.layout, `${path}.layout`, 1024).entries()) assertString(row, `${path}.layout[${index}]`, 1024);
    for (const key of ["visualScene", "audioScene", "fallback"]) if (resource[key] !== undefined) assertReference(resource[key], `${path}.${key}`, true);
    assertEnum(resource.role, GENERATOR_ROLES, `${path}.role`);
    if (resource.roleBasis !== undefined) {
      assertEnum(resource.roleBasis, Object.values(ROLE_BASIS), `${path}.roleBasis`, true);
      if (resource.role !== undefined && ROLE_BASIS[resource.role] !== resource.roleBasis) fail(`role=${resource.role}の意味分類は${ROLE_BASIS[resource.role]}です`, `${path}.roleBasis`);
    }
    if (resource.family !== undefined) assertSlug(resource.family, `${path}.family`);
    if (resource.params !== undefined) validateSafeParams(resource.params, `${path}.params`);
    if (resource.profile !== undefined) validateGeneratorProfile(resource.profile, `${path}.profile`);
    if (resource.semanticFeatures !== undefined) validateSemanticFeatures(resource.semanticFeatures, `${path}.semanticFeatures`);
  } else if (type === "modifier") {
    assertSlug(resource.kind, `${path}.kind`);
    if (!TERRAIN_MODIFIER_TYPES.includes(resource.kind) && resource.effectKernel === undefined) fail("拡張Modifier kindにはeffectKernelが必要です", `${path}.effectKernel`);
    assertEnum(resource.effectKernel, TERRAIN_MODIFIER_EFFECT_KERNELS, `${path}.effectKernel`);
    if (resource.family !== undefined) assertSlug(resource.family, `${path}.family`);
    if (resource.params !== undefined) validateSafeParams(resource.params, `${path}.params`);
    for (const key of ["appliesToFamilies", "excludesFamilies"]) if (resource[key] !== undefined) for (const [index, value] of assertArray(resource[key], `${path}.${key}`, 32).entries()) assertSlug(value, `${path}.${key}[${index}]`);
    if (resource.requiredSemantics !== undefined) for (const [index, value] of assertArray(resource.requiredSemantics, `${path}.requiredSemantics`, 64).entries()) {
      if (typeof value !== "string" || !/^[a-z0-9][a-z0-9._-]{0,79}$/.test(value)) fail("semantic runtime IDが必要です", `${path}.requiredSemantics[${index}]`);
    }
    assertBoolean(resource.changesCollision, `${path}.changesCollision`);
    assertBoolean(resource.changesWalkability, `${path}.changesWalkability`);
    assertNumber(resource.maxCoverage, `${path}.maxCoverage`, 0, 1, { required: false });
    assertEnum(resource.stage, ["topology", "surface", "objects", "visual"], `${path}.stage`);
    let phase;
    try {
      phase = modifierPhase(resource);
    } catch (error) {
      fail(error?.message || "Modifier phase contractが不整合です", `${path}.phase`);
    }
    if (phase === "structural") {
      assertEnum(resource.effectKernel, ["topology-parameter"], `${path}.effectKernel`, true);
      assertEnum(resource.stage, ["topology"], `${path}.stage`, true);
    }
    if (resource.effectMetric !== undefined) validateModifierEffectMetric(resource.effectMetric, `${path}.effectMetric`);
    if (resource.eligibleFor !== undefined) for (const [index, value] of assertArray(resource.eligibleFor, `${path}.eligibleFor`, 2).entries()) assertEnum(value, ["random-biome", "chaos-biome"], `${path}.eligibleFor[${index}]`, true);
  } else if (type === "biome") {
    assertReference(resource.generator, `${path}.generator`, true);
    assertNumber(resource.weight, `${path}.weight`, 0, Infinity, { required: false, exclusiveMinimum: true });
    for (const key of ["visualScene", "audioScene", "mask", "fallback"]) if (resource[key] !== undefined) assertReference(resource[key], `${path}.${key}`, true);
  } else if (type === "materialSet") {
    if (resource.atlas !== undefined) assertReference(resource.atlas, `${path}.atlas`, true);
    for (const [collection, kind] of [["floors", "floor"], ["walls", "wall"]]) {
      // The visual resolver registers every accepted set, including unused
      // sets. Match MaterialRegistry3's complete floor/wall contract here.
      for (const [index, material] of assertNonEmptyArray(resource[collection], `${path}.${collection}`, 256).entries()) {
        validateMaterial(material, `${path}.${collection}[${index}]`, kind);
      }
    }
    assertBoolean(resource.proceduralOverlay, `${path}.proceduralOverlay`);
    if (resource.minimap !== undefined) {
      assertObject(resource.minimap, `${path}.minimap`);
      if (Object.keys(resource.minimap).length > 64) fail("minimap色は64件以下です", `${path}.minimap`);
      for (const [key, color] of Object.entries(resource.minimap)) assertColor(color, `${path}.minimap.${key}`, true);
    }
  } else if (type === "imageAtlas") {
    for (const [index, page] of assertNonEmptyArray(resource.pages, `${path}.pages`, 32).entries()) {
      const pagePath = `${path}.pages[${index}]`;
      assertObject(page, pagePath);
      assertAllowedKeys(page, new Set(["id", "asset", "tileWidth", "tileHeight"]), pagePath);
      assertSlug(page.id, `${pagePath}.id`);
      assertAssetPath(page.asset, `${pagePath}.asset`, "(?:png|webp|jpg|jpeg)");
      assertNumber(page.tileWidth, `${pagePath}.tileWidth`, 1, 8192, { integer: true, required: false });
      assertNumber(page.tileHeight, `${pagePath}.tileHeight`, 1, 8192, { integer: true, required: false });
    }
  } else if (type === "visualScene") {
    if (resource.backgrounds !== undefined) for (const [index, background] of assertArray(resource.backgrounds, `${path}.backgrounds`, 16).entries()) {
      const backgroundPath = `${path}.backgrounds[${index}]`;
      assertObject(background, backgroundPath);
      assertAllowedKeys(background, new Set(["type", "color", "colors", "asset", "mode", "parallax", "opacity", "scale", "speed"]), backgroundPath);
      assertEnum(background.type, ["solid", "gradient", "image", "procedural-stars", "procedural-clouds", "procedural-noise"], `${backgroundPath}.type`, true);
      assertColor(background.color, `${backgroundPath}.color`);
      if (background.colors !== undefined) for (const [colorIndex, color] of assertArray(background.colors, `${backgroundPath}.colors`, 8).entries()) assertColor(color, `${backgroundPath}.colors[${colorIndex}]`, true);
      if (background.asset !== undefined) assertAssetPath(background.asset, `${backgroundPath}.asset`, "(?:png|webp|jpg|jpeg)");
      assertEnum(background.mode, ["tiled-image", "repeat-x", "repeat-y", "repeat", "cover", "contain"], `${backgroundPath}.mode`);
      assertNumber(background.parallax, `${backgroundPath}.parallax`, 0, 1, { required: false });
      assertNumber(background.opacity, `${backgroundPath}.opacity`, 0, 1, { required: false });
      assertNumber(background.scale, `${backgroundPath}.scale`, .01, 16, { required: false });
      assertNumber(background.speed, `${backgroundPath}.speed`, -1, 1, { required: false });
    }
    for (const key of ["fixedMap", "materialSet", "audioScene"]) if (resource[key] !== undefined) assertReference(resource[key], `${path}.${key}`, true);
    for (const [key, maximum] of [["surfaceTreatmentSets", 64], ["decorationSets", 64], ["animations", 64], ["particleEmitters", 32]]) if (resource[key] !== undefined) assertReferenceArray(resource[key], `${path}.${key}`, maximum);
    if (resource.lighting !== undefined) {
      assertObject(resource.lighting, `${path}.lighting`);
      assertAllowedKeys(resource.lighting, new Set(["ambientColor", "ambientIntensity", "lights"]), `${path}.lighting`);
      assertColor(resource.lighting.ambientColor, `${path}.lighting.ambientColor`);
      assertNumber(resource.lighting.ambientIntensity, `${path}.lighting.ambientIntensity`, .25, 1, { required: false });
      if (resource.lighting.lights !== undefined) for (const [index, light] of assertArray(resource.lighting.lights, `${path}.lighting.lights`, 256).entries()) validateLight(light, `${path}.lighting.lights[${index}]`);
    }
    if (resource.fog !== undefined) {
      assertObject(resource.fog, `${path}.fog`);
      assertAllowedKeys(resource.fog, new Set(["mode", "color", "asset", "opacity", "speed", "scale"]), `${path}.fog`);
      assertEnum(resource.fog.mode, ["flat", "tiled-image", "layered-noise", "drifting-bands", "low-ground", "vignette-fog"], `${path}.fog.mode`);
      assertColor(resource.fog.color, `${path}.fog.color`);
      if (resource.fog.asset !== undefined) assertAssetPath(resource.fog.asset, `${path}.fog.asset`, "(?:png|webp|jpg|jpeg)");
      assertNumber(resource.fog.opacity, `${path}.fog.opacity`, 0, .55, { required: false });
      assertNumber(resource.fog.speed, `${path}.fog.speed`, -1, 1, { required: false });
      assertNumber(resource.fog.scale, `${path}.fog.scale`, .01, 16, { required: false });
    }
    if (resource.colorGrading !== undefined) for (const [index, effect] of assertArray(resource.colorGrading, `${path}.colorGrading`, 8).entries()) {
      const effectPath = `${path}.colorGrading[${index}]`;
      assertObject(effect, effectPath);
      assertAllowedKeys(effect, new Set(["type", "strength", "color", "blur", "radius", "offset", "size"]), effectPath);
      assertEnum(effect.type, ["color-tint", "desaturation", "contrast", "vignette", "scanlines", "film-grain", "noise", "light-bloom", "chromatic-offset", "pixelation", "posterization", "palette-limit", "soft-blur"], `${effectPath}.type`, true);
      assertNumber(effect.strength, `${effectPath}.strength`, 0, 1, { required: false });
      assertColor(effect.color, `${effectPath}.color`);
      assertNumber(effect.blur, `${effectPath}.blur`, 0, 2, { required: false });
      assertNumber(effect.radius, `${effectPath}.radius`, 0, 2, { required: false });
      assertNumber(effect.offset, `${effectPath}.offset`, 0, 2, { required: false });
      assertNumber(effect.size, `${effectPath}.size`, .25, 16, { required: false });
    }
    if (resource.screenOverlay !== undefined) {
      assertObject(resource.screenOverlay, `${path}.screenOverlay`);
      assertAllowedKeys(resource.screenOverlay, new Set(["color", "opacity", "asset"]), `${path}.screenOverlay`);
      assertColor(resource.screenOverlay.color, `${path}.screenOverlay.color`);
      assertNumber(resource.screenOverlay.opacity, `${path}.screenOverlay.opacity`, 0, .55, { required: false });
      if (resource.screenOverlay.asset !== undefined) assertAssetPath(resource.screenOverlay.asset, `${path}.screenOverlay.asset`, "(?:png|webp|jpg|jpeg)");
    }
    if (resource.foreground !== undefined) {
      assertObject(resource.foreground, `${path}.foreground`);
      assertAllowedKeys(resource.foreground, new Set(["asset", "opacity", "actorOpacity"]), `${path}.foreground`);
      assertAssetPath(resource.foreground.asset, `${path}.foreground.asset`, "(?:png|webp|jpg|jpeg)");
      assertNumber(resource.foreground.opacity, `${path}.foreground.opacity`, 0, 1, { required: false });
      assertNumber(resource.foreground.actorOpacity, `${path}.foreground.actorOpacity`, 0, .35, { required: false });
    }
    if (resource.bgm !== undefined) validateAudioAsset(resource.bgm, `${path}.bgm`);
    if (resource.coreStyle !== undefined) {
      assertObject(resource.coreStyle, `${path}.coreStyle`);
      assertAllowedKeys(resource.coreStyle, new Set(["theme", "palette", "decorationDensity"]), `${path}.coreStyle`);
      if (!/^core:scene-[a-z0-9-]+$/.test(resource.coreStyle.theme || "")) fail("coreStyle.themeは公開core scene IDです", `${path}.coreStyle.theme`);
      if (resource.coreStyle.palette !== undefined) {
        assertObject(resource.coreStyle.palette, `${path}.coreStyle.palette`);
        if (Object.keys(resource.coreStyle.palette).length > 16) fail("coreStyle paletteは16色以下です", `${path}.coreStyle.palette`);
        for (const [slot, color] of Object.entries(resource.coreStyle.palette)) {
          if (!knownScenePaletteRole(slot)) fail(`unknown render palette slot ${slot}`, `${path}.coreStyle.palette.${slot}`);
          assertColor(color, `${path}.coreStyle.palette.${slot}`, true);
        }
      }
      assertNumber(resource.coreStyle.decorationDensity, `${path}.coreStyle.decorationDensity`, 0, 4, { required: false });
    }
  } else if (type === "decorationSet") {
    assertEnum(resource.selectionMode, ["all", "one-of"], `${path}.selectionMode`, false);
    for (const [index, entry] of assertNonEmptyArray(resource.entries, `${path}.entries`, 512).entries()) {
      const entryPath = `${path}.entries[${index}]`;
      assertObject(entry, entryPath);
      assertAllowedKeys(entry, new Set(["id", "sprite", "proceduralAsset", "animation", "renderLayer", "light", "particleEmitter", "semanticTags", "minimapRole", "collision", "objectCollision", "blocking", "passable", "visualFamily", "placementRole", "salience", "allowedLayers", "randomAmbientEligible", "ambientPlacement", "selectionWeight", "maximumPerCell", "placement"]), entryPath);
      assertSlug(entry.id, `${entryPath}.id`);
      if (Boolean(entry.sprite) === Boolean(entry.proceduralAsset)) fail("spriteまたはproceduralAssetの片方だけが必要です", entryPath);
      if (entry.sprite) validateSprite(entry.sprite, `${entryPath}.sprite`);
      if (entry.proceduralAsset !== undefined && !/^core:decor-[a-z0-9-]+$/.test(entry.proceduralAsset)) fail("proceduralAssetは公開core decoration IDです", `${entryPath}.proceduralAsset`);
      if (entry.animation !== undefined) assertReference(entry.animation, `${entryPath}.animation`, true);
      assertEnum(entry.renderLayer, ["lower-decoration", "upper-decoration"], `${entryPath}.renderLayer`);
      if (entry.light !== undefined) validateLight(entry.light, `${entryPath}.light`);
      if (entry.particleEmitter !== undefined) assertReference(entry.particleEmitter, `${entryPath}.particleEmitter`, true);
      if (entry.semanticTags !== undefined) for (const [tagIndex, tag] of assertArray(entry.semanticTags, `${entryPath}.semanticTags`, 32).entries()) assertSlug(tag, `${entryPath}.semanticTags[${tagIndex}]`);
      if (entry.minimapRole !== undefined) assertSlug(entry.minimapRole, `${entryPath}.minimapRole`);
      if (entry.visualFamily !== undefined) assertSlug(entry.visualFamily, `${entryPath}.visualFamily`);
      assertEnum(entry.placementRole, ["ground-scatter", "surface-detail", "ambient-detail", "contextual-detail", "accent/effect"], `${entryPath}.placementRole`);
      assertEnum(entry.salience, ["micro", "low", "medium", "high"], `${entryPath}.salience`);
      if (entry.allowedLayers !== undefined) for (const [layerIndex, layer] of assertArray(entry.allowedLayers, `${entryPath}.allowedLayers`, 4).entries()) assertEnum(layer, ["floor", "wall", "foreground"], `${entryPath}.allowedLayers[${layerIndex}]`, true);
      assertBoolean(entry.randomAmbientEligible, `${entryPath}.randomAmbientEligible`);
      if (entry.ambientPlacement !== undefined && entry.ambientPlacement !== null) validatePlacement(entry.ambientPlacement, `${entryPath}.ambientPlacement`);
      assertNumber(entry.selectionWeight, `${entryPath}.selectionWeight`, 0, 100, { required: false });
      assertNumber(entry.maximumPerCell, `${entryPath}.maximumPerCell`, 1, 16, { integer: true, required: false });
      if (entry.placement !== undefined) validatePlacement(entry.placement, `${entryPath}.placement`);
      // These legacy object-side hints are deliberately appearance-only in a
      // decoration set; collision remains owned by WorldMap object bindings.
      assertEnum(entry.collision, ["blocking", "passable"], `${entryPath}.collision`);
      assertEnum(entry.objectCollision, ["blocking", "passable"], `${entryPath}.objectCollision`);
      assertBoolean(entry.blocking, `${entryPath}.blocking`);
      assertBoolean(entry.passable, `${entryPath}.passable`);
    }
    if (resource.placement !== undefined) validatePlacement(resource.placement, `${path}.placement`);
    if (resource.filters !== undefined) validateDecorationFilters(resource.filters, `${path}.filters`);
    validateCriticalCellExclusion(resource.criticalCellExclusion, `${path}.criticalCellExclusion`);
  } else if (type === "surfaceTreatmentSet") {
    assertEnum(resource.selectionMode, ["all", "one-of"], `${path}.selectionMode`, false);
    assertEnum(resource.target, ["floor", "wall", "surface", "edge", "tile"], `${path}.target`, true);
    for (const [index, entry] of assertNonEmptyArray(resource.entries, `${path}.entries`, 512).entries()) validateSurfaceTreatmentEntry(entry, `${path}.entries[${index}]`);
    if (resource.placement !== undefined) validatePlacement(resource.placement, `${path}.placement`);
    if (resource.filters !== undefined) validateDecorationFilters(resource.filters, `${path}.filters`);
    validateCriticalCellExclusion(resource.criticalCellExclusion, `${path}.criticalCellExclusion`);
    assertNumber(resource.decorationDensity, `${path}.decorationDensity`, 0, 4, { required: false });
  } else if (type === "animation") {
    validateSprite(resource.sprite, `${path}.sprite`);
    if (resource.frames !== undefined) for (const [index, frame] of assertArray(resource.frames, `${path}.frames`, 256).entries()) validateFrameRectangle(frame, `${path}.frames[${index}]`);
    assertNumber(resource.frameCount, `${path}.frameCount`, 1, 256, { integer: true, required: false });
    assertNumber(resource.fps, `${path}.fps`, 0, 60, { exclusiveMinimum: true });
    assertEnum(resource.mode, ["loop", "ping-pong", "once", "random-frame", "irregular-loop"], `${path}.mode`, true);
    assertBoolean(resource.randomStart, `${path}.randomStart`);
    if (resource.light !== undefined) validateLight(resource.light, `${path}.light`);
    if (resource.particleEmitter !== undefined) assertReference(resource.particleEmitter, `${path}.particleEmitter`, true);
    assertEnum(resource.renderLayer, ["lower-decoration", "upper-decoration"], `${path}.renderLayer`);
  } else if (type === "particleEmitter") {
    assertEnum(resource.space, ["world", "screen", "background", "foreground", "edge", "tile", "biome", "prop"], `${path}.space`, true);
    assertNumber(resource.rate, `${path}.rate`, 0, 500);
    assertNumber(resource.maxAlive, `${path}.maxAlive`, 0, 500, { integer: true });
    if (resource.texture !== undefined) assertAssetPath(resource.texture, `${path}.texture`, "(?:png|webp|jpg|jpeg)");
    if (resource.lifetime !== undefined) validateRange(resource.lifetime, `${path}.lifetime`, 0, 120);
    if (resource.size !== undefined) validateRange(resource.size, `${path}.size`, 0, 256);
    if (resource.velocity !== undefined) {
      assertObject(resource.velocity, `${path}.velocity`);
      assertAllowedKeys(resource.velocity, new Set(["x", "y"]), `${path}.velocity`);
      if (resource.velocity.x !== undefined) validateRange(resource.velocity.x, `${path}.velocity.x`, -64, 64);
      if (resource.velocity.y !== undefined) validateRange(resource.velocity.y, `${path}.velocity.y`, -64, 64);
    }
    if (resource.opacity !== undefined) {
      assertObject(resource.opacity, `${path}.opacity`);
      assertAllowedKeys(resource.opacity, new Set(["start", "middle", "end"]), `${path}.opacity`);
      for (const key of ["start", "middle", "end"]) assertNumber(resource.opacity[key], `${path}.opacity.${key}`, 0, 1, { required: false });
    }
    assertEnum(resource.blendMode, ["source-over", "lighter", "multiply", "screen"], `${path}.blendMode`);
    if (resource.placement !== undefined) validatePlacement(resource.placement, `${path}.placement`);
    for (const key of ["biomes", "materials", "props"]) if (resource[key] !== undefined) assertReferenceArray(resource[key], `${path}.${key}`, 64);
  } else if (type === "audioScene") {
    if (resource.bgmPolicy !== undefined) {
      assertEnum(resource.bgmPolicy, ["core", "silent"], `${path}.bgmPolicy`);
      if (resource.bgm !== undefined) fail("bgm and bgmPolicy are mutually exclusive", `${path}.bgm`);
    }
    if (resource.bgm !== undefined) validateAudioAsset(resource.bgm, `${path}.bgm`);
    if (resource.ambientLoops !== undefined) for (const [index, asset] of assertArray(resource.ambientLoops, `${path}.ambientLoops`, 4).entries()) validateAudioAsset(asset, `${path}.ambientLoops[${index}]`);
    if (resource.biomeLoops !== undefined) for (const [index, asset] of assertArray(resource.biomeLoops, `${path}.biomeLoops`, 4).entries()) {
      const assetPath = `${path}.biomeLoops[${index}]`;
      validateAudioAsset(asset, assetPath, ["biome"]);
      assertReference(asset.biome, `${assetPath}.biome`, true);
    }
    if (resource.intermittent !== undefined) for (const [index, asset] of assertArray(resource.intermittent, `${path}.intermittent`, 64).entries()) {
      const assetPath = `${path}.intermittent[${index}]`;
      validateAudioAsset(asset, assetPath, ["interval", "pan"]);
      validateRange(asset.interval, `${assetPath}.interval`, .1, 3600);
      if (asset.pan !== undefined) validateRange(asset.pan, `${assetPath}.pan`, -1, 1);
      if (asset.volume !== undefined && typeof asset.volume === "object") validateRange(asset.volume, `${assetPath}.volume`, 0, 1);
    }
    if (resource.positional !== undefined) for (const [index, asset] of assertArray(resource.positional, `${path}.positional`, 8).entries()) {
      const assetPath = `${path}.positional[${index}]`;
      validateAudioAsset(asset, assetPath, ["source", "radius", "spatial"]);
      assertString(asset.source, `${assetPath}.source`, 160);
      assertNumber(asset.radius, `${assetPath}.radius`, 0, 128, { exclusiveMinimum: true });
      assertBoolean(asset.spatial, `${assetPath}.spatial`);
    }
  } else if (type === "fixedMap" && resource.kind === "fixed-image") {
    if (resource.tileMap !== undefined) fail("fixed-image cannot declare tileMap", `${path}.tileMap`);
    assertObject(resource.imageMap, `${path}.imageMap`);
    assertAllowedKeys(resource.imageMap, new Set(["base", "pixelsPerTile", "collision", "foreground", "regionMap"]), `${path}.imageMap`);
    assertAssetPath(resource.imageMap.base, `${path}.imageMap.base`, "(?:png|webp|jpg|jpeg)");
    assertNumber(resource.imageMap.pixelsPerTile, `${path}.imageMap.pixelsPerTile`, 1, 256, { integer: true });
    if (typeof resource.imageMap.collision !== "string" || !/^maps\/[A-Za-z0-9_./-]+\.(?:json|bin|png)$/i.test(resource.imageMap.collision) || resource.imageMap.collision.includes("..")) fail("maps/以下のcollision参照が必要です", `${path}.imageMap.collision`);
    if (resource.imageMap.foreground !== undefined) assertAssetPath(resource.imageMap.foreground, `${path}.imageMap.foreground`, "(?:png|webp|jpg|jpeg)");
    if (resource.imageMap.regionMap !== undefined && (typeof resource.imageMap.regionMap !== "string" || !/^maps\/[A-Za-z0-9_./-]+\.png$/i.test(resource.imageMap.regionMap) || resource.imageMap.regionMap.includes(".."))) {
      fail("maps/以下のregion map PNG参照が必要です", `${path}.imageMap.regionMap`);
    }
    for (const key of ["visualScene", "audioScene"]) if (resource[key] !== undefined) assertReference(resource[key], `${path}.${key}`, true);
  } else if (type === "realmProfile") {
    for (const key of ["laws", "grammar"]) if (resource[key] !== undefined) for (const [index, value] of assertArray(resource[key], `${path}.${key}`, 64).entries()) assertString(value, `${path}.${key}[${index}]`, 240);
    if (resource.environment !== undefined) validateSafeParams(resource.environment, `${path}.environment`);
    if (resource.palette !== undefined) assertReference(resource.palette, `${path}.palette`, true);
    for (const key of ["visualScenes", "audioScenes"]) if (resource[key] !== undefined) assertReferenceArray(resource[key], `${path}.${key}`, 64);
  } else if (type === "palette") {
    assertObject(resource.slots, `${path}.slots`);
    assertAllowedKeys(resource.slots, new Set(PALETTE_SLOT_ROLES), `${path}.slots`);
    if (!Object.keys(resource.slots).length) fail("paletteには1つ以上のslotが必要です", `${path}.slots`);
    for (const [slot, members] of Object.entries(resource.slots)) for (const [index, member] of assertNonEmptyArray(members, `${path}.slots.${slot}`, 256).entries()) validateMemberReference(member, `${path}.slots.${slot}[${index}]`);
    if (resource.fallback !== undefined) assertReference(resource.fallback, `${path}.fallback`, true);
  } else if (type === "assetCollection") {
    for (const [index, member] of assertNonEmptyArray(resource.members, `${path}.members`, 1024).entries()) validateMemberReference(member, `${path}.members[${index}]`);
  } else if (type === "generatorTemplate") {
    assertSlug(resource.family, `${path}.family`);
    assertEnum(resource.kind, GENERATOR_FAMILY_TYPES, `${path}.kind`, true);
    if (resource.defaults !== undefined) validateSafeParams(resource.defaults, `${path}.defaults`);
    if (resource.requiredSlots !== undefined) for (const [index, slot] of assertArray(resource.requiredSlots, `${path}.requiredSlots`, 32).entries()) assertEnum(slot, PALETTE_SLOT_ROLES, `${path}.requiredSlots[${index}]`, true);
    if (resource.bindingSlots !== undefined) validateBindingSlots(resource.bindingSlots, `${path}.bindingSlots`);
    if (resource.profile !== undefined) validateGeneratorProfile(resource.profile, `${path}.profile`);
  } else if (type === "catalogRecipe") {
    assertEnum(resource.tier, ["primitive", "derived", "curated"], `${path}.tier`, true);
    assertReference(resource.generator, `${path}.generator`, true);
    if (resource.template !== undefined) assertReference(resource.template, `${path}.template`, true);
    if (resource.params !== undefined) validateSafeParams(resource.params, `${path}.params`);
    if (resource.modifiers !== undefined) assertReferenceArray(resource.modifiers, `${path}.modifiers`, 2);
    if ((resource.modifiers || []).length > 2) fail("Catalog RecipeのModifierは最大2件です", `${path}.modifiers`);
    assertBoolean(resource.allowDuplicateModifiers, `${path}.allowDuplicateModifiers`);
    validatePaletteSelection(resource, path);
    assertEnum(resource.kernel, GENERATOR_FAMILY_TYPES.filter(kind => kind.endsWith("-family")), `${path}.kernel`);
  } else if (type === "objectSet") {
    for (const [index, entry] of assertNonEmptyArray(resource.entries, `${path}.entries`, 512).entries()) {
      const entryPath = `${path}.entries[${index}]`;
      assertObject(entry, entryPath);
      assertAllowedKeys(entry, new Set(["id", "sprite", "proceduralAsset", "blocking", "passable", "footprint", "semanticRoles", "traits"]), entryPath);
      assertSlug(entry.id, `${entryPath}.id`);
      if (Boolean(entry.sprite) === Boolean(entry.proceduralAsset)) fail("spriteまたはproceduralAssetの片方だけが必要です", entryPath);
      if (entry.sprite) validateSprite(entry.sprite, `${entryPath}.sprite`);
      if (entry.proceduralAsset !== undefined && !/^core:obstacle-[a-z0-9-]+$/.test(entry.proceduralAsset)) fail("proceduralAssetは公開core obstacle IDです", `${entryPath}.proceduralAsset`);
      assertBoolean(entry.blocking, `${entryPath}.blocking`);
      assertBoolean(entry.passable, `${entryPath}.passable`);
      if (entry.blocking === true && entry.passable === true) fail("blockingとpassableを同時にtrueにはできません", entryPath);
      if (entry.footprint !== undefined) {
        assertObject(entry.footprint, `${entryPath}.footprint`);
        assertAllowedKeys(entry.footprint, new Set(["width", "height"]), `${entryPath}.footprint`);
        assertNumber(entry.footprint.width, `${entryPath}.footprint.width`, 1, 3, { integer: true, required: true });
        assertNumber(entry.footprint.height, `${entryPath}.footprint.height`, 1, 3, { integer: true, required: true });
      }
      if (entry.semanticRoles !== undefined) for (const [roleIndex, role] of assertArray(entry.semanticRoles, `${entryPath}.semanticRoles`, 16).entries()) assertEnum(role, SEMANTIC_ROLES, `${entryPath}.semanticRoles[${roleIndex}]`, true);
      if (entry.traits !== undefined) for (const [traitIndex, trait] of assertArray(entry.traits, `${entryPath}.traits`, 16).entries()) assertEnum(trait, SEMANTIC_TRAITS, `${entryPath}.traits[${traitIndex}]`, true);
    }
  } else if (type === "audioAsset") {
    validateAudioAsset(resource, path, ["id", "name", "description", "tags", ...SEMANTIC_RESOURCE_FIELDS, "category"]);
    assertEnum(resource.category, ["bgm", "ambient", "positional", "intermittent"], `${path}.category`, true);
  } else if (type === "algorithmKernel") {
    normalizeNoiseABI(resource.noiseABI);
    if (resource.noiseABI && !["value-noise", "worley-noise"].includes(resource.kind)) fail("noiseABI is unsupported for this kernel", `${path}.noiseABI`);
    assertEnum(resource.kind, WORLDGEN45_ALGORITHM_KINDS, `${path}.kind`, true);
    validateWorldgen45Ports(resource.inputs, `${path}.inputs`, { required: true });
    validateWorldgen45Ports(resource.outputs, `${path}.outputs`, { required: true });
    assertBoolean(resource.raw, `${path}.raw`, true);
    if (resource.raw !== true) fail("algorithmKernelはRaw結果を必須とします", `${path}.raw`);
    assertBoolean(resource.playable, `${path}.playable`);
    assertEnum(resource.costClass, WORLDGEN45_COST_CLASSES, `${path}.costClass`, true);
    validateWorldgen45Budget(resource.budget, `${path}.budget`);
    assertNumber(resource.requiredHalo, `${path}.requiredHalo`, 0, MOD3_LIMITS.worldgen45.boundsDimension, { integer: true, required: false });
    assertEnum(resource.memoryPolicy, ["bounded", "owned-snapshot", "change-trail"], `${path}.memoryPolicy`);
    if (resource.params !== undefined) validateSafeParams(resource.params, `${path}.params`);
    validateKernelSuccessorParams(resource.kind, resource.params);
    assertNumber(resource.maxMemoryBytes, `${path}.maxMemoryBytes`, 1, MOD3_LIMITS.worldgen45.maxMemoryBytes, { integer: true, required: false });
    assertNumber(resource.maxOutputCells, `${path}.maxOutputCells`, 1, MOD3_LIMITS.worldgen45.maxOutputCells, { integer: true, required: false });
  } else if (type === "algorithmPipeline") {
    if (resource.runtimeEnvelope !== undefined) normalizePipelineRuntimeEnvelope(resource.runtimeEnvelope);
    if (resource.inputs !== undefined) validateWorldgen45Ports(resource.inputs, `${path}.inputs`);
    validateWorldgen45PipelineOutputs(resource.outputs, `${path}.outputs`);
    const nodes = assertNonEmptyArray(resource.nodes, `${path}.nodes`, MOD3_LIMITS.worldgen45.pipelineNodes);
    const nodeIds = new Set();
    for (const [index, node] of nodes.entries()) {
      const nodePath = `${path}.nodes[${index}]`;
      assertObject(node, nodePath);
      assertAllowedKeys(node, new Set(["id", "kernel", "adapter", "inputs", "params"]), nodePath);
      assertSlug(node.id, `${nodePath}.id`);
      if (nodeIds.has(node.id)) fail("algorithmPipeline node IDが重複しています", `${nodePath}.id`);
      nodeIds.add(node.id);
      if (Boolean(node.kernel) === Boolean(node.adapter)) fail("pipeline nodeにはkernelまたはadapterの片方が必要です", nodePath);
      if (node.kernel !== undefined) assertReference(node.kernel, `${nodePath}.kernel`, true);
      if (node.adapter !== undefined) assertSlug(node.adapter, `${nodePath}.adapter`);
      if (node.inputs !== undefined) {
        assertObject(node.inputs, `${nodePath}.inputs`);
        if (Object.keys(node.inputs).length > MOD3_LIMITS.worldgen45.ports) fail(`node inputsは${MOD3_LIMITS.worldgen45.ports}件以下です`, `${nodePath}.inputs`);
        for (const [port, literal] of Object.entries(node.inputs)) {
          assertSlug(port, `${nodePath}.inputs.${port}`);
          validateWorldgen45TypedLiteral(literal, `${nodePath}.inputs.${port}`);
        }
      }
      if (node.params !== undefined) validateSafeParams(node.params, `${nodePath}.params`);
    }
    const edges = resource.edges === undefined ? [] : assertArray(resource.edges, `${path}.edges`, MOD3_LIMITS.worldgen45.pipelineEdges);
    for (const [index, edge] of edges.entries()) {
      const edgePath = `${path}.edges[${index}]`;
      assertObject(edge, edgePath);
      assertAllowedKeys(edge, new Set(["from", "to"]), edgePath);
      validateWorldgen45Endpoint(edge.from, `${edgePath}.from`);
      validateWorldgen45Endpoint(edge.to, `${edgePath}.to`);
      if (!nodeIds.has(edge.from.node) || !nodeIds.has(edge.to.node)) fail("pipeline edgeは存在するnodeを参照してください", edgePath);
    }
    if (resource.budget !== undefined) validateWorldgen45Budget(resource.budget, `${path}.budget`);
    if (resource.gameplayProjection !== undefined) {
      let projection;
      try {
        projection = normalizePipelineGameplayProjection(resource.gameplayProjection, `${path}.gameplayProjection`);
      } catch (error) {
        fail(error.message, `${path}.gameplayProjection`);
      }
      if (!Object.hasOwn(resource.outputs, projection.output)) fail("gameplayProjection.outputはPipeline outputを参照してください", `${path}.gameplayProjection.output`);
    }
  } else if (type === "macroLandmass") {
    normalizeNoiseABI(resource.noiseABI);
    assertEnum(resource.kind, MACRO_LANDMASS_KINDS, `${path}.kind`, true);
    validateWorldgen45Bounds(resource.bounds, `${path}.bounds`);
    assertEnum(resource.seedPolicy, MACRO_LANDMASS_SEED_POLICIES, `${path}.seedPolicy`, true);
    if (resource.params !== undefined) {
      validateSafeParams(resource.params, `${path}.params`);
      const specification = MACRO_LANDMASS_PARAM_SPECS[resource.kind];
      for (const [key, value] of Object.entries(resource.params)) {
        const rule = specification[key];
        if (!rule) fail(`${resource.kind}では未対応のmacroLandmass parameterです`, `${path}.params.${key}`);
        assertNumber(value, `${path}.params.${key}`, rule.min, rule.max, { integer: rule.integer });
      }
    }
  } else if (type === "environmentalField") {
    normalizeNoiseABI(resource.noiseABI);
    assertEnum(resource.kind, ENVIRONMENTAL_FIELD_KINDS, `${path}.kind`, true);
    validateWorldgen45Bounds(resource.bounds, `${path}.bounds`);
    const rootInputsDeclared = Object.prototype.hasOwnProperty.call(resource, "inputs");
    const samplerObject = plainObject(resource.sampler) ? resource.sampler : null;
    const samplerInputsDeclared = Boolean(samplerObject && Object.prototype.hasOwnProperty.call(samplerObject, "inputs"));
    if (rootInputsDeclared && samplerInputsDeclared) {
      fail("resource.inputsとsampler.inputsは同時に指定できません", path);
    }
    validateWorldgen45Sampler(resource.sampler, `${path}.sampler`);
    assertNumber(resource.scale, `${path}.scale`, 0, MOD3_LIMITS.worldgen45.boundsDimension, { required: true, exclusiveMinimum: true });
    if (resource.inputs !== undefined) validateWorldgen45TypedReferences(resource.inputs, `${path}.inputs`, MOD3_LIMITS.worldgen45.references, ["environmentalField", "macroLandmass"]);
    const effectiveInputs = samplerInputsDeclared ? resource.sampler.inputs : rootInputsDeclared ? resource.inputs : [];
    const samplerKind = typeof resource.sampler === "string" ? resource.sampler : resource.sampler.kind;
    const canonicalSamplerKind = ["global-coordinate", "derived"].includes(samplerKind) ? "builtin" : samplerKind;
    if (!(canonicalSamplerKind === "builtin" || canonicalSamplerKind === "noise")
      && resource.scale !== ENVIRONMENTAL_FIELD_DEFAULT_SCALES[resource.kind]) {
      fail(`scaleは${canonicalSamplerKind} samplerではkind=${resource.kind}の既定値${ENVIRONMENTAL_FIELD_DEFAULT_SCALES[resource.kind]}から変更できません`, `${path}.scale`);
    }
    if (["global-coordinate", "derived", "builtin"].includes(samplerKind)) {
      validateEnvironmentalFieldBuiltinInputs(resource.kind, effectiveInputs, `${path}.${samplerInputsDeclared ? "sampler.inputs" : "inputs"}`);
    }
  } else if (type === "macroFeatureNetwork") {
    assertEnum(resource.stage, ["primary", "secondary"], `${path}.stage`, true);
    assertSlug(resource.kind, `${path}.kind`);
    const sourceTypes = resource.stage === "primary" ? PRIMARY_NATURAL_ALLOWED_SOURCE_TYPES : SECONDARY_ALLOWED_SOURCE_TYPES;
    const sources = validateWorldgen45TypedReferences(
      resource.sources,
      `${path}.sources`,
      MOD3_LIMITS.worldgen45.references,
      sourceTypes,
      true,
      resource.stage === "secondary" ? { allowPrimaryMacroStage: true } : {}
    );
    if (resource.stage === "primary") {
      if (!PRIMARY_NATURAL_FEATURE_KINDS.includes(resource.kind)) {
        fail(`primary macroFeatureNetwork.kindは${PRIMARY_NATURAL_FEATURE_KINDS.join(", ")}のいずれかが必要です`, `${path}.kind`);
      }
      const sourceSet = new Set(sources.map(source => source.type));
      if (!sourceSet.has(PRIMARY_NATURAL_DEPENDENCY_CONTRACT.requiredSources[0].type)) {
        fail("primary macroFeatureNetworkにはmacroLandmass sourceが必要です", `${path}.sources`);
      }
      const environmentalSources = sources.filter(source => source.type === "environmentalField");
      if (!environmentalSources.length) {
        fail("primary macroFeatureNetworkには少なくとも1件のenvironmentalField sourceが必要です。semantic kindはresolve時に検証します", `${path}.sources`);
      }
    } else {
      if (!SECONDARY_FEATURE_KINDS.includes(resource.kind)) {
        fail(`secondary macroFeatureNetwork.kindは${SECONDARY_FEATURE_KINDS.join(", ")}のいずれかが必要です`, `${path}.kind`);
      }
      const sourceKeys = new Set();
      for (const [index, source] of sources.entries()) {
        const key = `${source.type}:${source.resource}`;
        if (sourceKeys.has(key)) fail("secondary macroFeatureNetwork sourceが重複しています", `${path}.sources[${index}]`);
        sourceKeys.add(key);
      }
      validateWorldgen45SecondarySourceCardinality(sources, `${path}.sources`);
      if (!sources.some(source => source.type === SECONDARY_DEPENDENCY_CONTRACT.requiredSources[0].type)) {
        fail("secondary macroFeatureNetworkにはbiomeArchitecture sourceが必要です", `${path}.sources`);
      }
      const resourceIdentity = canonicalResourceIdentity(resource.id, ownerPackId);
      if (sources.some(source => source.type === "macroFeatureNetwork"
        && canonicalResourceIdentity(source.resource, ownerPackId) === resourceIdentity)) {
        fail("secondary macroFeatureNetworkは自分自身をsourceにできません", `${path}.sources`);
      }
    }
    validateWorldgen45TypedReference(resource.algorithm, `${path}.algorithm`, ["algorithmKernel", "algorithmPipeline"]);
    if (resource.constraints !== undefined) validateWorldgen45NetworkConstraints(resource.constraints, `${path}.constraints`, resource.stage);
    if (resource.protectedConnectors !== undefined) {
      for (const [index, connector] of assertArray(resource.protectedConnectors, `${path}.protectedConnectors`, MOD3_LIMITS.worldgen45.references).entries()) {
        validateWorldgen45Connector(connector, `${path}.protectedConnectors[${index}]`);
      }
    }
  } else if (type === "biomeArchitecture") {
    assertEnum(resource.strategy, BIOME_ARCHITECTURE_STRATEGIES, `${path}.strategy`, true);
    validateWorldgen45TypedReferences(resource.fields, `${path}.fields`, MOD3_LIMITS.worldgen45.references, ["environmentalField"], true);
    const archetypes = assertNonEmptyArray(resource.archetypes, `${path}.archetypes`, MOD3_LIMITS.worldgen45.archetypes);
    if (archetypes.length < 2) fail("biomeArchitectureには2件以上のarchetypeが必要です", `${path}.archetypes`);
    const archetypeIds = new Set();
    for (const [index, archetype] of archetypes.entries()) {
      const archetypePath = `${path}.archetypes[${index}]`;
      assertObject(archetype, archetypePath);
      assertAllowedKeys(archetype, new Set(["id", "biome", "predicates", "pipeline", "weight", "priority"]), archetypePath);
      assertSlug(archetype.id, `${archetypePath}.id`);
      if (archetypeIds.has(archetype.id)) fail("biomeArchitecture archetype IDが重複しています", `${archetypePath}.id`);
      archetypeIds.add(archetype.id);
      assertReference(archetype.biome, `${archetypePath}.biome`, true);
      if (archetype.predicates !== undefined) for (const [predicateIndex, predicate] of assertArray(archetype.predicates, `${archetypePath}.predicates`, MOD3_LIMITS.worldgen45.predicates).entries()) {
        validateWorldgen45FieldPredicate(predicate, `${archetypePath}.predicates[${predicateIndex}]`);
      }
      if (archetype.pipeline !== undefined) validateWorldgen45TypedReference(archetype.pipeline, `${archetypePath}.pipeline`, ["algorithmPipeline"]);
      assertNumber(archetype.weight, `${archetypePath}.weight`, 0, Infinity, { required: false, exclusiveMinimum: true });
      assertNumber(archetype.priority, `${archetypePath}.priority`, -1_000_000, 1_000_000, { integer: true, required: false });
    }
    if (resource.budget !== undefined) {
      assertObject(resource.budget, `${path}.budget`);
      assertAllowedKeys(resource.budget, new Set(["maxWork", "maxMemoryBytes", "maxOutputCells"]), `${path}.budget`);
      assertNumber(resource.budget.maxWork, `${path}.budget.maxWork`, 1, MOD3_LIMITS.worldgen45.budgetValue, { integer: true, required: false });
      assertNumber(resource.budget.maxMemoryBytes, `${path}.budget.maxMemoryBytes`, 1, MOD3_LIMITS.worldgen45.maxMemoryBytes, { integer: true, required: false });
      assertNumber(resource.budget.maxOutputCells, `${path}.budget.maxOutputCells`, 1, MOD3_LIMITS.worldgen45.maxOutputCells, { integer: true, required: false });
    }
  } else if (type === "ecotoneProfile") {
    const biomes = assertArray(resource.biomes, `${path}.biomes`, 2);
    if (biomes.length !== 2) fail("ecotoneProfileは2つのBiomeを必要とします", `${path}.biomes`);
    const biomeIds = new Set();
    for (const [index, biome] of biomes.entries()) {
      assertReference(biome, `${path}.biomes[${index}]`, true);
      if (biomeIds.has(biome)) fail("ecotoneProfileのBiomeが重複しています", `${path}.biomes[${index}]`);
      biomeIds.add(biome);
    }
    assertNumber(resource.width, `${path}.width`, 0, 64, { required: true, exclusiveMinimum: true });
    assertEnum(resource.curve, ["linear", "smooth", "ease-in", "ease-out"], `${path}.curve`, true);
    if (resource.material !== undefined) assertReference(resource.material, `${path}.material`, true);
    if (resource.decoration !== undefined) assertReference(resource.decoration, `${path}.decoration`, true);
    if (resource.density !== undefined) validateWorldgen45Density(resource.density, `${path}.density`);
    if (resource.boundaryNoise !== undefined) validateWorldgen45BoundaryNoise(resource.boundaryNoise, `${path}.boundaryNoise`);
  } else if (type === "worldGeography") {
    normalizeCoastMaterialPolicy(resource.coastMaterialPolicy);
    assertReference(resource.landmass, `${path}.landmass`, true);
    validateWorldgen45TypedReferences(resource.fields, `${path}.fields`, MOD3_LIMITS.worldgen45.references, ["environmentalField"], true);
    assertReference(resource.architecture, `${path}.architecture`, true);
    assertReference(resource.biomeArchitecture, `${path}.biomeArchitecture`, true);
    if (resource.networks !== undefined) for (const [index, network] of assertArray(resource.networks, `${path}.networks`, MOD3_LIMITS.worldgen45.references).entries()) assertReference(network, `${path}.networks[${index}]`, true);
    if (resource.ecotones !== undefined) for (const [index, ecotone] of assertArray(resource.ecotones, `${path}.ecotones`, MOD3_LIMITS.worldgen45.references).entries()) assertReference(ecotone, `${path}.ecotones[${index}]`, true);
    validateWorldgen45Backend(resource.backend, `${path}.backend`);
    if (resource.settlementIntent !== undefined) validateWorldgen45SettlementIntent(resource.settlementIntent, `${path}.settlementIntent`);
  } else if (type === "worldArchitecture") {
    assertEnum(resource.kind, WORLD_ARCHITECTURE_TYPES, `${path}.kind`, true);
    assertNumber(resource.minimumArchetypes, `${path}.minimumArchetypes`, 2, MOD3_LIMITS.worldRegionArchetypes, { integer: true, required: true });
    assertNumber(resource.maximumArchetypes, `${path}.maximumArchetypes`, 2, MOD3_LIMITS.worldRegionArchetypes, { integer: true, required: true });
    if (resource.maximumArchetypes < resource.minimumArchetypes) fail("maximumArchetypesはminimumArchetypes以上が必要です", `${path}.maximumArchetypes`);
    assertEnum(resource.costClass, WORLD_ARCHITECTURE_COST_CLASSES, `${path}.costClass`, true);
    if (resource.params !== undefined) {
      validateSafeParams(resource.params, `${path}.params`);
      validateWorldArchitectureParams(resource.kind, resource.params, `${path}.params`);
    }
    // WG4-CONN-01: optional per-architecture topology override. Absent
    // overrides fall back to the host-side kind default in macro-topology.js.
    if (resource.topology !== undefined) {
      assertObject(resource.topology, `${path}.topology`);
      assertAllowedKeys(resource.topology, new Set(["ew", "ns"]), `${path}.topology`);
      if (resource.topology.ew !== undefined) assertEnum(resource.topology.ew, TOPOLOGY_POLICY_IDS, `${path}.topology.ew`, true);
      if (resource.topology.ns !== undefined) assertEnum(resource.topology.ns, TOPOLOGY_POLICY_IDS, `${path}.topology.ns`, true);
    }
  } else if (type === "worldComposition") {
    assertReference(resource.architecture, `${path}.architecture`, true);
    const regions = assertNonEmptyArray(resource.regions, `${path}.regions`, MOD3_LIMITS.worldRegionArchetypes);
    if (regions.length < 2) fail("World Compositionには2件以上のRegion Archetypeが必要です", `${path}.regions`);
    const ids = new Set();
    for (const [index, region] of regions.entries()) {
      validateWorldRegion(region, `${path}.regions[${index}]`);
      if (ids.has(region.id)) fail("Region Archetype IDが重複しています", `${path}.regions[${index}].id`);
      ids.add(region.id);
    }
    assertNumber(resource.macroScale, `${path}.macroScale`, 16, 4096, { integer: true, required: false });
    assertNumber(resource.biomeScale, `${path}.biomeScale`, 4, 1024, { integer: true, required: false });
    if (resource.macroScale !== undefined && resource.biomeScale !== undefined && resource.biomeScale > resource.macroScale) fail("biomeScaleはmacroScale以下が必要です", `${path}.biomeScale`);
  }
}

export function validateResource3(type, resource, path = `$resource.${type}`, { ownerPackId = null } = {}) {
  if (!RESOURCE_TYPES.includes(type)) fail("未対応のリソース型です", path);
  assertObject(resource, path);
  assertAllowedKeys(resource, RESOURCE_FIELDS[type], path);
  assertSlug(resource.id, `${path}.id`);
  if (resource.name !== undefined) assertString(resource.name, `${path}.name`, 120, false);
  if (resource.description !== undefined) assertString(resource.description, `${path}.description`, 2000, false);
  if (resource.tags !== undefined) assertArray(resource.tags, `${path}.tags`, 64);
  if (resource.tags !== undefined) {
    const unique = new Set();
    for (const [index, tag] of resource.tags.entries()) {
      assertSlug(tag, `${path}.tags[${index}]`);
      if (unique.has(tag)) fail("tagが重複しています", `${path}.tags[${index}]`);
      unique.add(tag);
    }
  }
  validateSemanticMetadata(resource, path);
  if (resource.space !== undefined && ["generator", "fixedMap"].includes(type)) validateSpace(resource.space, `${path}.space`);
  if (type === "particleEmitter" && resource.space !== undefined && !["world", "screen", "background", "foreground", "edge", "tile", "biome", "prop"].includes(resource.space)) {
    fail("particle emitter spaceが不正です", `${path}.space`);
  }
  if (resource.composition !== undefined) validateComposition(resource.composition, `${path}.composition`);
  if (resource.graph !== undefined) validateGraph(resource.graph, `${path}.graph`);
  if (resource.biomeTable !== undefined) validateBiomeTable(resource.biomeTable, `${path}.biomeTable`);
  if (resource.atmosphere !== undefined) validateAtmosphere(resource.atmosphere, `${path}.atmosphere`);
  if (resource.ambientCycle !== undefined) validateAmbientCycle(resource.ambientCycle, `${path}.ambientCycle`);
  if (type === "generator" && !resource.composition && !resource.graph && !resource.kind) fail("composition、graph、kindのいずれかが必要です", path);
  if (type === "generator" && resource.kind && resource.kind !== "fixed" && !TERRAIN_NODE_TYPES.includes(resource.kind) && !GENERATOR_FAMILY_TYPES.includes(resource.kind)) {
    fail("kindはfixed・地形生成ノード名・安全なGenerator Family名のいずれかです", `${path}.kind`);
  }
  if (type === "generator" && resource.kind === "fixed" && (!Array.isArray(resource.layout) || !resource.layout.length)) {
    fail("fixed generatorにはlayoutが必要です", `${path}.layout`);
  }
  if (type === "fixedMap") {
    if (!resource.space || resource.space.mode !== "fixed") fail("fixedMapにはfixed空間が必要です", `${path}.space`);
    if (resource.kind === "fixed-image") {
      if (resource.tileMap !== undefined) fail("fixed-image cannot declare tileMap", `${path}.tileMap`);
      if (resource.spawn !== undefined) fail("fixed-image cannot declare spawn", `${path}.spawn`);
    } else if (resource.kind === "fixed-tile") {
      validateFixedTileResource(resource, path);
    } else {
      fail("fixedMap.kindはfixed-imageまたはfixed-tileです", `${path}.kind`);
    }
  }
  validateResourceDetails(type, resource, path, { ownerPackId });
  assertSafeDeclarative(resource, path);
  return resource;
}

const MANIFEST_KEYS = new Set([
  "api", "kind", "id", "name", "version", "author", "description", "mediaProfile", "content",
  "imports", "exports", "usePolicy", "defaultVisualScene", "defaultAudioScene", "minimumRuntime", "features", ...Object.keys(RESOURCE_COLLECTIONS)
]);

export function validateManifest3(manifest) {
  assertObject(manifest, "$manifest");
  assertAllowedKeys(manifest, MANIFEST_KEYS, "$manifest");
  if (manifest.api !== MOD3_API) fail(`apiは${MOD3_API}です`, "$manifest.api");
  if (manifest.kind !== MOD3_KIND) fail(`kindは${MOD3_KIND}です`, "$manifest.kind");
  assertSlug(manifest.id, "$manifest.id");
  if (manifest.id === "core") fail("core namespace is reserved by the runtime", "$manifest.id");
  assertString(manifest.name, "$manifest.name", 120);
  if (!parseSemver(manifest.version)) fail("SemVer 2.0.0形式が必要です", "$manifest.version");
  assertString(manifest.author, "$manifest.author", 120);
  if (manifest.description !== undefined) assertString(manifest.description, "$manifest.description", 2000, false);
  const usesWorldgen45 = Array.isArray(manifest.features) && manifest.features.some(feature => WORLDGEN45_FEATURES.includes(feature));
  if (manifest.minimumRuntime !== undefined) {
    if (!parseSemver(manifest.minimumRuntime)) fail("minimumRuntimeはSemVer 2.0.0形式が必要です", "$manifest.minimumRuntime");
    const supportedRuntime = usesWorldgen45 ? WORLDGEN45_RUNTIME_VERSION : MOD3_RUNTIME_VERSION;
    if (!satisfiesSemver(supportedRuntime, `>=${manifest.minimumRuntime}`)) fail(`このMODにはruntime ${manifest.minimumRuntime}以上が必要です`, "$manifest.minimumRuntime");
  }
  if (usesWorldgen45 && (!manifest.minimumRuntime || !satisfiesSemver(manifest.minimumRuntime, `>=${WORLDGEN45_RUNTIME_VERSION}`))) {
    fail(`WorldGen 4.5 featureにはminimumRuntime ${WORLDGEN45_RUNTIME_VERSION}以上が必要です`, "$manifest.minimumRuntime");
  }
  if (manifest.features !== undefined) {
    const seen = new Set();
    for (const [index, feature] of assertArray(manifest.features, "$manifest.features", 32).entries()) {
      assertString(feature, `$manifest.features[${index}]`, 80);
      if (!MOD3_FEATURES.includes(feature)) fail("未対応のMOD 3.0機能です", `$manifest.features[${index}]`);
      if (seen.has(feature)) fail("featureが重複しています", `$manifest.features[${index}]`);
      seen.add(feature);
    }
  }
  if (manifest.mediaProfile !== undefined && !["normal", "large"].includes(manifest.mediaProfile)) fail("mediaProfileはnormalまたはlargeです", "$manifest.mediaProfile");
  if (manifest.usePolicy !== undefined && !["self-only", "dependencies", "allow-list", "tag-query", "all-enabled"].includes(manifest.usePolicy)) {
    fail("未対応の利用ポリシーです", "$manifest.usePolicy");
  }
  if (manifest.defaultVisualScene !== undefined) assertReference(manifest.defaultVisualScene, "$manifest.defaultVisualScene", true);
  if (manifest.defaultAudioScene !== undefined) assertReference(manifest.defaultAudioScene, "$manifest.defaultAudioScene", true);
  if (manifest.content !== undefined) {
    assertObject(manifest.content, "$manifest.content");
    assertAllowedKeys(manifest.content, new Set(Object.keys(RESOURCE_COLLECTIONS)), "$manifest.content");
    for (const [collection, paths] of Object.entries(manifest.content)) {
      const list = typeof paths === "string" ? [paths] : assertArray(paths, `$manifest.content.${collection}`, 256);
      for (const [index, path] of list.entries()) assertString(path, `$manifest.content.${collection}[${index}]`, 240);
    }
  }
  for (const [collection, type] of Object.entries(RESOURCE_COLLECTIONS)) {
    if (manifest[collection] === undefined) continue;
    for (const [index, resource] of assertArray(manifest[collection], `$manifest.${collection}`, 4096).entries()) {
      validateResource3(type, resource, `$manifest.${collection}[${index}]`, { ownerPackId: manifest.id });
    }
  }
  if (manifest.imports !== undefined) {
    for (const [index, dependency] of assertArray(manifest.imports, "$manifest.imports", MOD3_LIMITS.imports).entries()) {
      const path = `$manifest.imports[${index}]`;
      assertObject(dependency, path);
      assertAllowedKeys(dependency, new Set(["pack", "version", "required", "allow", "fallbacks"]), path);
      assertSlug(dependency.pack, `${path}.pack`);
      if (!validSemverRange(dependency.version || "*")) fail("SemVer範囲が必要です", `${path}.version`);
      if (dependency.required !== undefined && typeof dependency.required !== "boolean") fail("requiredは真偽値です", `${path}.required`);
      if (dependency.allow !== undefined) for (const [allowIndex, reference] of assertArray(dependency.allow, `${path}.allow`, 4096).entries()) {
        const [type, id, ...rest] = String(reference || "").split(":");
        if (rest.length || !RESOURCE_TYPES.includes(type) || !SLUG.test(id || "")) fail("allowはresourceType:id形式です", `${path}.allow[${allowIndex}]`);
      }
      if (dependency.fallbacks !== undefined) {
        assertObject(dependency.fallbacks, `${path}.fallbacks`);
        for (const [key, fallback] of Object.entries(dependency.fallbacks)) {
          const [type, id, ...rest] = String(key).split(":");
          if (rest.length || !RESOURCE_TYPES.includes(type) || !SLUG.test(id || "")) fail("fallback keyはresourceType:id形式です", `${path}.fallbacks.${key}`);
          assertReference(fallback, `${path}.fallbacks.${key}`, true);
        }
      }
    }
  }
  if (manifest.exports !== undefined) {
    assertObject(manifest.exports, "$manifest.exports");
    assertAllowedKeys(manifest.exports, new Set(RESOURCE_TYPES), "$manifest.exports");
    for (const [type, ids] of Object.entries(manifest.exports)) {
      const seen = new Set();
      for (const [index, id] of assertArray(ids, `$manifest.exports.${type}`, MOD3_LIMITS.exportedIdsPerType).entries()) {
        assertSlug(id, `$manifest.exports.${type}[${index}]`);
        if (seen.has(id)) fail("export ID is duplicated", `$manifest.exports.${type}[${index}]`);
        seen.add(id);
      }
    }
  }
  assertSafeDeclarative(manifest, "$manifest");
  return manifest;
}

export function qualifiedResourceId(packId, localId) {
  assertSlug(packId, "$packId");
  assertSlug(localId, "$localId");
  return `${packId}:${localId}`;
}

export function resourceReference(reference, currentPackId) {
  const text = String(reference || "");
  const parts = text.split(":");
  if (parts.length === 1) return qualifiedResourceId(currentPackId, text);
  if (parts.length !== 2) fail("リソース参照はidまたはpack:id形式です", "$reference");
  assertSlug(parts[0], "$reference.pack");
  assertSlug(parts[1], "$reference.id");
  return text;
}
