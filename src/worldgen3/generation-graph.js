import { MOD3_LIMITS } from "../mods3/constants.js";
import { combineSeed } from "../mods3/hash.js";
import { applyObjectCollisionMask } from "../core-visuals/bindings.js";
import { createMapFragment, setFragmentBindings } from "./map-fragment.js";
import { CORE_NODE_REGISTRY, evaluateGenerationNode } from "./node-registry.js";

// Gate E: explicit generation-graph contracts.
export const GENERATION_GRAPH_CHANNELS = Object.freeze([
  "floorMask", "wallMask", "biomeMap", "floorMaterialMap", "wallMaterialMap",
  "objectMap", "decorationMap", "objectCollisionMask", "protectedRouteMask",
  "decorationCandidates", "backgroundHints", "visualTags"
]);

// Channels whose values are material/biome/object identities. A bare string
// output for these channels is rejected: the encoding must be explicit.
export const INDEX_ENCODING_CHANNELS = Object.freeze([
  "biomeMap", "floorMaterialMap", "wallMaterialMap", "objectMap", "decorationMap"
]);

// These are the only channels whose output may carry a binding table.
export const GRAPH_BINDING_CHANNELS = Object.freeze([
  "floorMaterialMap", "wallMaterialMap", "objectMap", "decorationMap"
]);

// Canonical object-collision ownership.  A graph either owns the mask through
// an explicit objectCollisionMask output or the host owns it and derives it
// from object bindings.  Legacy auto/none declarations are handled only by
// migrateLegacyGenerationGraph().
export const GRAPH_COLLISION_POLICIES = Object.freeze(["explicit", "host-derived"]);
export const GRAPH_COLLISION_OWNERS = GRAPH_COLLISION_POLICIES;

const GRAPH_NODE_ID = /^[a-z0-9][a-z0-9_-]{0,63}$/;
const UNSAFE_LITERAL = /(?:^[A-Za-z][A-Za-z0-9+.-]*:|:\/\/|<)/;

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function hasOwn(value, key) {
  return Object.prototype.hasOwnProperty.call(value, key);
}

function assertCanonicalLiteral(value, port) {
  if (typeof value === "number") {
    if (Number.isFinite(value)) return;
  } else if (typeof value === "boolean") {
    return;
  } else if (typeof value === "string") {
    if (value.length <= 240 && !UNSAFE_LITERAL.test(value)) return;
  } else if (Array.isArray(value) && value.length <= 64 && value.every(item => ["number", "boolean", "string"].includes(typeof item) && (typeof item !== "number" || Number.isFinite(item)))) {
    return;
  }
  throw new Error("生成グラフのliteralが不正です: " + port);
}

// Gate N-1: the executor only accepts canonical input references.  Legacy
// primitive inputs are normalized by migrateLegacyGenerationGraph() before
// they reach this path.
function resolveGraphInputReference(reference, nodes, port) {
  if (!isPlainObject(reference)) {
    throw new Error("生成グラフの入力は{ ref: nodeId }または{ literal: value }で指定してください: " + port);
  }
  const keys = Object.keys(reference);
  if (keys.length !== 1 || (!hasOwn(reference, "ref") && !hasOwn(reference, "literal"))) {
    throw new Error("生成グラフの入力指定が不正です: " + port + " (refまたはliteralを1つだけ指定してください)");
  }
  if (hasOwn(reference, "ref")) {
    const id = reference.ref;
    if (typeof id !== "string" || !GRAPH_NODE_ID.test(id)) {
      throw new Error("生成グラフのrefは有効なnode IDで指定してください: " + port);
    }
    if (!nodes.has(id)) throw new Error("参照先ノードがありません: " + id + " (" + port + ")");
    return { kind: "ref", id };
  }
  assertCanonicalLiteral(reference.literal, port);
  return { kind: "literal", value: reference.literal };
}

function migrateLegacyInput(value, nodeIds) {
  if (isPlainObject(value) && (hasOwn(value, "ref") || hasOwn(value, "literal"))) return { ...value };
  if (typeof value === "string" && nodeIds.has(value)) return { ref: value };
  return { literal: value };
}

function migrateLegacyOutput(value) {
  if (typeof value === "string") return { node: value, encoding: "normalized" };
  if (isPlainObject(value) && hasOwn(value, "node") && !hasOwn(value, "encoding")) {
    return { ...value, encoding: "normalized" };
  }
  return isPlainObject(value) ? { ...value } : value;
}

// Compatibility adapter for the pre-Gate-N graph contract.  This is the only
// place where legacy primitive input/output syntax is interpreted.  The
// executor, validator, and schema all consume the resulting canonical shape.
export function migrateLegacyGenerationGraph(graph) {
  const base = isPlainObject(graph) ? graph : {};
  const rawNodes = Array.isArray(base.nodes) ? base.nodes : base.nodes;
  const nodeIds = new Set(Array.isArray(rawNodes) ? rawNodes.map(node => node?.id).filter(id => typeof id === "string") : []);
  const nodes = Array.isArray(rawNodes)
    ? rawNodes.map(node => {
      if (!isPlainObject(node) || node.inputs === undefined) return node;
      return {
        ...node,
        inputs: Object.fromEntries(Object.entries(node.inputs || {}).map(([name, value]) => [name, migrateLegacyInput(value, nodeIds)]))
      };
    })
    : rawNodes;
  const outputs = Object.fromEntries(Object.entries(base.outputs || {}).map(([channel, value]) => [channel, migrateLegacyOutput(value)]));
  const hasExplicitMask = hasOwn(outputs, "objectCollisionMask");
  let collision = base.collision;
  if (collision === undefined) collision = hasExplicitMask ? "explicit" : "host-derived";
  else if (collision === "auto") collision = hasExplicitMask ? "explicit" : "host-derived";
  else if (collision === "none") collision = "host-derived";
  return { ...base, nodes, outputs, collision };
}

function normalizeCollisionPolicy(graph) {
  const policy = graph?.collision;
  if (!GRAPH_COLLISION_POLICIES.includes(policy)) {
    throw new Error("collision ownershipはexplicitまたはhost-derivedで指定してください");
  }
  return policy;
}

function normalizedBounds(bounds) {
  const result = {
    x: Math.floor(Number(bounds?.x) || 0),
    y: Math.floor(Number(bounds?.y) || 0),
    width: Math.floor(Number(bounds?.width) || 0),
    height: Math.floor(Number(bounds?.height) || 0)
  };
  if (result.width < 1 || result.height < 1 || result.width * result.height > 1_048_576) throw new Error("生成領域が範囲外です");
  return result;
}

function graphOrder(graph) {
  if (!Array.isArray(graph?.nodes) || graph.nodes.length > MOD3_LIMITS.graphNodes) throw new Error(`生成ノードは${MOD3_LIMITS.graphNodes}件以下です`);
  for (const node of graph.nodes) {
    if (!isPlainObject(node) || typeof node.id !== "string" || !GRAPH_NODE_ID.test(node.id)) {
      throw new Error("生成ノードIDが不正です");
    }
  }
  const nodes = new Map(graph.nodes.map(node => [node.id, node]));
  if (nodes.size !== graph.nodes.length) throw new Error("生成ノードIDが重複しています");
  const visiting = new Set();
  const visited = new Set();
  const order = [];
  const visit = (id, depth = 0) => {
    if (depth > MOD3_LIMITS.graphDepth) throw new Error("生成グラフが深すぎます");
    if (visiting.has(id)) throw new Error(`生成グラフが循環しています: ${[...visiting, id].join(" -> ")}`);
    if (visited.has(id)) return;
    const node = nodes.get(id);
    if (!node) throw new Error(`参照先ノードがありません: ${id}`);
    visiting.add(id);
    for (const [port, reference] of Object.entries(node.inputs || {})) {
      const resolved = resolveGraphInputReference(reference, nodes, id + ".inputs." + port);
      if (resolved.kind === "ref") visit(resolved.id, depth + 1);
    }
    visiting.delete(id);
    visited.add(id);
    order.push(node);
  };
  for (const id of nodes.keys()) visit(id);
  return { order, nodes };
}

function expandedBounds(bounds, padding) {
  return { x: bounds.x - padding, y: bounds.y - padding, width: bounds.width + padding * 2, height: bounds.height + padding * 2 };
}

function cropData(field, bounds, Type, convert = value => value) {
  const result = new Type(bounds.width * bounds.height);
  for (let y = 0; y < bounds.height; y++) {
    for (let x = 0; x < bounds.width; x++) {
      const sourceX = bounds.x + x - field.bounds.x;
      const sourceY = bounds.y + y - field.bounds.y;
      result[y * bounds.width + x] = convert(field.data[sourceY * field.width + sourceX]);
    }
  }
  return result;
}

function maskValue(value) {
  return Number(value) >= .5 ? 1 : 0;
}

function unsigned16(value) {
  return Math.max(0, Math.min(65_535, Math.round(Number(value) <= 1 ? Number(value) * 65_535 : Number(value) || 0)));
}

function index16(value) {
  return Math.max(0, Math.min(65_535, Math.round(Number(value) || 0)));
}

function assertOutputKeys(value, channel) {
  const allowed = new Set(["node", "encoding", "bindings"]);
  for (const key of Object.keys(value)) if (!allowed.has(key)) {
    throw new Error("出力定義に未対応のキーがあります: outputs." + channel + "." + key);
  }
}

// Gate N-3/N-4: every canonical output is an object with an explicit encoding.
// Index identity channels share this exact declaration with schema and MOD3
// validation; bindings are only meaningful on material/object/decoration maps.
function outputDefinition(channel, value) {
  if (!isPlainObject(value)) {
    throw new Error("出力encodingを明示してください: outputs." + channel + " は { node, encoding } が必要です");
  }
  assertOutputKeys(value, channel);
  if (!hasOwn(value, "node") || !hasOwn(value, "encoding")) {
    throw new Error("出力encodingを明示してください: outputs." + channel + " は node と encoding が必要です");
  }
  if (typeof value.node !== "string" || !GRAPH_NODE_ID.test(value.node)) {
    throw new Error("出力ノードIDが不正です: outputs." + channel);
  }
  const encoding = value.encoding;
  if (INDEX_ENCODING_CHANNELS.includes(channel)) {
    if (encoding !== "normalized" && encoding !== "index") {
      throw new Error("出力encodingを明示してください: outputs." + channel + " は encoding が必要です");
    }
  } else if (encoding !== "normalized") {
    throw new Error("index encodingはbiome/material mapだけで使用できます: outputs." + channel);
  }
  if (hasOwn(value, "bindings")) {
    if (!GRAPH_BINDING_CHANNELS.includes(channel)) {
      throw new Error("bindingsはmaterial/object/decoration mapだけで使用できます: outputs." + channel);
    }
    if (!isPlainObject(value.bindings)) {
      throw new Error("graph output bindingsはオブジェクトで指定してください: outputs." + channel);
    }
  }
  return { node: value.node, encoding, bindings: value.bindings };
}

function canonicalOutputDefinitions(graph) {
  if (!isPlainObject(graph?.outputs)) throw new Error("graph outputsはオブジェクトで指定してください");
  const entries = Object.entries(graph.outputs);
  if (!entries.length) throw new Error("graph出力が1件以上必要です");
  const definitions = new Map();
  for (const [channel, value] of entries) {
    if (!GENERATION_GRAPH_CHANNELS.includes(channel)) throw new Error("未対応のgraph出力です: " + channel);
    definitions.set(channel, outputDefinition(channel, value));
  }
  return definitions;
}

export function executeGenerationGraph(graph, {
  bounds: requestedBounds,
  seed = 1,
  worldSeed = seed,
  generatorId = "graph",
  generationPass = 0,
  globalFieldSeeding = false,
  padding = 8,
  registry = CORE_NODE_REGISTRY
} = {}) {
  const bounds = normalizedBounds(requestedBounds);
  const safePadding = Math.max(0, Math.min(8, Math.floor(Number(padding) || 0)));
  const evaluationBounds = expandedBounds(bounds, safePadding);
  if (evaluationBounds.width * evaluationBounds.height > 1_048_576) throw new Error("周辺余白を含む生成領域が大きすぎます");
  const outputDefinitions = canonicalOutputDefinitions(graph);
  const collisionPolicy = normalizeCollisionPolicy(graph);
  const { order, nodes } = graphOrder(graph);
  const values = new Map();
  const sharedSeed = combineSeed(Number(worldSeed) >>> 0, String(generatorId || "graph"), Number(generationPass) || 0);
  for (const node of order) {
    const inputs = {};
    for (const [name, reference] of Object.entries(node.inputs || {})) {
      const resolved = resolveGraphInputReference(reference, nodes, node.id + ".inputs." + name);
      inputs[name] = resolved.kind === "ref" ? values.get(resolved.id) : resolved.value;
    }
    values.set(node.id, evaluateGenerationNode(node.type, {
      bounds: evaluationBounds,
      seed: globalFieldSeeding ? sharedSeed : combineSeed(seed, node.id),
      nodeId: node.id
    }, inputs, node.params || {}, registry));
  }
  const fragment = createMapFragment(bounds);
  for (const [channel, { node: nodeId, encoding, bindings }] of outputDefinitions) {
    const field = values.get(nodeId);
    if (!field?.data) throw new Error(`出力ノードが未解決です: ${nodeId}`);
    if (channel === "floorMask") fragment.floorMask = cropData(field, bounds, Uint8Array, maskValue);
    else if (channel === "wallMask") fragment.wallMask = cropData(field, bounds, Uint8Array, maskValue);
    else if (channel === "biomeMap") fragment.biomeMap = cropData(field, bounds, Uint16Array, encoding === "index" ? index16 : unsigned16);
    else if (channel === "floorMaterialMap") fragment.floorMaterialMap = cropData(field, bounds, Uint16Array, encoding === "index" ? index16 : unsigned16);
    else if (channel === "wallMaterialMap") fragment.wallMaterialMap = cropData(field, bounds, Uint16Array, encoding === "index" ? index16 : unsigned16);
    else if (channel === "objectMap") fragment.objectMap = cropData(field, bounds, Uint16Array, encoding === "index" ? index16 : unsigned16);
    else if (channel === "decorationMap") fragment.decorationMap = cropData(field, bounds, Uint16Array, encoding === "index" ? index16 : unsigned16);
    else if (channel === "objectCollisionMask") fragment.objectCollisionMask = cropData(field, bounds, Uint8Array, maskValue);
    else if (channel === "protectedRouteMask") fragment.protectedRouteMask = cropData(field, bounds, Uint8Array, maskValue);
    else if (channel === "decorationCandidates") {
      const mask = cropData(field, bounds, Uint8Array, maskValue);
      for (let index = 0; index < mask.length; index++) if (mask[index]) fragment.decorationCandidates.push({
        x: bounds.x + index % bounds.width,
        y: bounds.y + Math.floor(index / bounds.width),
        source: nodeId
      });
    } else if (channel === "backgroundHints") {
      fragment.backgroundHints.push(...((nodes.get(nodeId)?.params?.values || nodes.get(nodeId)?.params?.hints || []).map(String)));
    } else if (channel === "visualTags") {
      for (const tag of nodes.get(nodeId)?.params?.values || nodes.get(nodeId)?.params?.tags || []) fragment.visualTags.add(String(tag));
    }
    if (bindings && channel === "floorMaterialMap") setFragmentBindings(fragment, "floor", bindings);
    else if (bindings && channel === "wallMaterialMap") setFragmentBindings(fragment, "wall", bindings);
    else if (bindings && channel === "objectMap") setFragmentBindings(fragment, "object", bindings);
    else if (bindings && channel === "decorationMap") setFragmentBindings(fragment, "decoration", bindings);
  }
  // Gate N-5: collision ownership is canonical and mutually exclusive.  A
  // host-derived graph cannot smuggle in an explicit mask, and an explicit
  // graph cannot omit its mask.  Legacy none is migrated to host-derived.
  const hasExplicitMask = outputDefinitions.has("objectCollisionMask");
  if (collisionPolicy === "explicit" && !hasExplicitMask) {
    throw new Error("collision policy explicitにはobjectCollisionMask出力が必要です");
  }
  if (collisionPolicy === "host-derived" && hasExplicitMask) {
    throw new Error("collision policy host-derivedではobjectCollisionMask出力を指定できません");
  }
  let collisionSource = collisionPolicy;
  if (hasExplicitMask) {
    collisionSource = "explicit";
  } else if (collisionPolicy === "host-derived" && fragment.objectBindings.some(Boolean)) {
    applyObjectCollisionMask(fragment);
  }
  fragment.compatibility = { ...(fragment.compatibility || {}), collisionSource };
  return fragment;
}
