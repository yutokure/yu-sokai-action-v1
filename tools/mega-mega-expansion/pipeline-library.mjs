// MME E Track Hybrid Pipeline Library: authoring loader, static validator,
// host compiler and finite-patch executor.
//
// Authoring entries (authoring/mme/pipelines/pipeline-library.v1.json) are
// data only. Every node is an existing WorldGen 4.5 Algorithm kind (resolved to
// the host research pack kernel resource) or an existing host Algorithm
// Adapter. The tool never adds an operator, a cast or a projection: it checks
// the authoring graph, emits a MOD API 3.0 algorithmPipeline resource and runs
// it through the host typed Algorithm Pipeline contract (Mod3Runtime ->
// executeAlgorithmPipeline). Later E Gates extend the same library file.
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { inspectYuActionMod3 } from "../../src/mods3/package-loader.js";
import { resolveMod3Set } from "../../src/mods3/dependency-resolver.js";
import { MOD3_LIMITS, WORLDGEN45_ALGORITHM_KINDS } from "../../src/mods3/constants.js";
import { compileAlgorithmPipeline } from "../../src/worldgen45/algorithm-pipeline.js";
import { createDefaultAlgorithmAdapterRegistry, executeAlgorithmAdapter } from "../../src/worldgen45/algorithm-adapters.js";
import { RESEARCH_ALGORITHM_DEFINITIONS, createResearchAlgorithmKernelRegistry } from "../../src/worldgen45/research-algorithm-pack.js";
import { worldgen45GameplayPipelineInputContract, worldgen45GameplayPipelineInputValues } from "../../src/worldgen45/gameplay-bridge.js";
import { MME_EXECUTION_LIMITS } from "../../src/worldgen45/mme-contract.js";
import { typedTileMapOutputHash } from "../../src/worldgen45/mme-typed-output-hash.js";
import { WORLDGEN45_PIPELINE_GAMEPLAY_PROJECTION_KINDS, normalizePipelineGameplayProjection, projectPipelineGameplayOutput } from "../../src/worldgen45/pipeline-gameplay-projection.js";
import { createTypedValue } from "../../src/worldgen45/types.js";
import { deterministicStoredZip } from "../fantasy-realms/build-packages.mjs";
import { loadGateNRuntime } from "../worldgen45-gate-n-fixture.mjs";
import { hash } from "./metric-utils.mjs";
import { buildAuthoredInput, validateAuthoredInput, validateInterpretation as validateGrammarInterpretation } from "./grammar-converter.mjs";
import { CATEGORICAL_RAW_METRIC_KEYS, categoricalMetrics, isCategoricalConverter, validateCategoricalInterpretation } from "./categorical-converter.mjs";
import { normalizePipelineRuntimeEnvelope, PIPELINE_RUNTIME_ENVELOPE } from '../../src/worldgen45/pipeline-runtime-envelope.js';

// Authoring interpretation dispatch: the E2 grammar / solver converter
// (grammar-converter.mjs) or the E3 categorical projection converter
// (categorical-converter.mjs). Both are closed tables; nothing else is accepted.
export function validateInterpretation(interpretation, outputType) {
  if (interpretation && typeof interpretation === "object" && isCategoricalConverter(interpretation.converter)) return validateCategoricalInterpretation(interpretation, outputType);
  return validateGrammarInterpretation(interpretation, outputType);
}

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
export const PIPELINE_LIBRARY_PATH = "authoring/mme/pipelines/pipeline-library.v1.json";
export const PIPELINE_LIBRARY_SCHEMA = "mme-pipeline-library-v1";
export const PIPELINE_LIBRARY_SUCCESSOR = 'mme-pipeline-library-v2';
export const HOST_KERNEL_PACK = "worldgen-research-algorithms";
export const PIPELINE_LAB_PACK_ID = "mme-etrack-pipeline-lab";
// Classification has two independent axes (E-REVIEW-FIX):
//  * structureClass — computed from the real graph only (classifyPipeline);
//  * executionClass — runtime | build-time, computed with its executionReasons
//    from contract facts and closed Master Plan policy tables
//    (executionProfile). Host costClass is an input to Gate T, never by
//    itself a runtime ban.
// "authoring-pipeline" is not a structure class. It survives only as a
// derived compatibility alias for reading pre-E-REVIEW-FIX evidence
// (legacyClassificationAlias); no library entry stores it.
export const STRUCTURE_CLASSES = Object.freeze(["connected-hybrid", "single-kernel", "comparison-only"]);
export const EXECUTION_CLASSES = Object.freeze(["runtime", "build-time"]);
const COST_ORDER = Object.freeze(["light", "medium", "heavy", "experimental"]);
const NODE_ID = /^[a-z0-9][a-z0-9_-]{0,63}$/;
const ENDPOINT = /^([a-z0-9][a-z0-9_-]{0,63})\.([a-z0-9][a-z0-9_-]{0,63})$/;

// Explicit external input bindings. Each binding names exactly one value type;
// no binding converts between types.
//  - bridge-region-bounds: the Gate R bridge value (worldgen45GameplayPipelineInputValues)
//    supplied for the execution patch bounds. It is the only external binding:
//    every other port (e.g. a CA tile-domain, fed by the WG45-PGI
//    bounds-to-tile-domain adapter) is produced inside the graph. The first E0
//    attempt's "external-tile-domain" binding is retired (Gate R cannot supply it).
export const INPUT_BINDINGS = Object.freeze({
  "bridge-region-bounds": "region-bounds"
});

// Host adapters that keep a deprecated, legacy-compatible meaning. A library
// Pipeline must name the versioned replacement explicitly.
export const DEPRECATED_ADAPTERS = Object.freeze({
  "paths-to-mask": "paths-to-mask-v2"
});

const ADAPTERS = createDefaultAlgorithmAdapterRegistry();
const ADAPTER_KINDS = new Set(ADAPTERS.list().map(entry => entry.kind));

function fail(code, message) {
  const error = new Error(`${code}: ${message}`);
  error.code = code;
  throw error;
}

const portType = port => (typeof port === "string" ? port : port?.type);
const portRequired = port => (typeof port === "object" ? port.required !== false : true);

function exactKeys(value, required, optional, label) {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail("schema", `${label} must be an object`);
  for (const key of required) if (!Object.hasOwn(value, key)) fail("schema", `${label}.${key} is required`);
  for (const key of Object.keys(value)) if (!required.includes(key) && !optional.includes(key)) fail("schema", `${label}.${key} is not a known field`);
}

export function nodeContract(node) {
  if (node.kernel !== undefined) {
    const definition = RESEARCH_ALGORITHM_DEFINITIONS[node.kernel];
    if (!definition) fail("unknown-kind", `${node.id}: ${node.kernel} is not a WorldGen 4.5 Algorithm kind`);
    return { kind: node.kernel, nodeType: "kernel", inputs: definition.inputs, outputs: definition.outputs, costClass: definition.costClass, playable: definition.playable === true };
  }
  const entry = ADAPTERS.resolve(node.adapter, { required: false });
  if (!entry) fail("unknown-kind", `${node.id}: ${node.adapter} is not a host Algorithm Adapter`);
  return { kind: node.adapter, nodeType: "adapter", inputs: entry.definition.inputs, outputs: entry.definition.outputs, costClass: null, playable: false, playableOnly: entry.definition.playableOnly };
}

function parseEndpoint(text, label) {
  const match = ENDPOINT.exec(String(text));
  if (!match) fail("schema", `${label} must be node.port`);
  return { node: match[1], port: match[2] };
}

// Static validation of one authoring entry. It rejects (by code) cycles,
// exact type mismatches, unresolved required inputs, dangling bindings,
// playable-only adapters in Raw graphs and budget violations, before the host
// compiler runs its own checks.
export function validatePipelineEntry(entry) {
  exactKeys(entry, ["id", "gate", "planComposition", "useCase", "intent", "structureClass", "executionClass", "executionReasons", "nodes", "edges", "externalInputs", "output", "outputSemantics", "replacements", "budget"], ["gameplayProjection", "projectionRationale", "useCaseSignature", "graphBudget", "buildStamp", "authoredInputs", "runtimeEnvelope"], `pipeline ${entry?.id}`);
  if (entry.runtimeEnvelope !== undefined) normalizePipelineRuntimeEnvelope(entry.runtimeEnvelope);
  if (!/^PL\d{2}$/.test(entry.id)) fail("schema", `${entry.id}: id must be PLnn`);
  if (!STRUCTURE_CLASSES.includes(entry.structureClass)) fail("schema", `${entry.id}: unknown structureClass ${entry.structureClass}`);
  if (!EXECUTION_CLASSES.includes(entry.executionClass)) fail("schema", `${entry.id}: unknown executionClass ${entry.executionClass}`);
  if (Array.isArray(entry.executionReasons) && entry.executionReasons.some(code => Object.hasOwn(RETIRED_EXECUTION_REASONS, code))) fail("execution-class", `${entry.id}: executionReasons lists a retired reason (${entry.executionReasons.filter(code => Object.hasOwn(RETIRED_EXECUTION_REASONS, code)).join(", ")})`);
  if (!Array.isArray(entry.executionReasons) || entry.executionReasons.some(code => !Object.hasOwn(EXECUTION_REASONS, code))) fail("schema", `${entry.id}: executionReasons must list known reason codes`);
  if (!Array.isArray(entry.nodes) || entry.nodes.length < 1 || entry.nodes.length > MOD3_LIMITS.worldgen45.pipelineNodes) fail("schema", `${entry.id}: node count`);
  const contracts = new Map();
  for (const node of entry.nodes) {
    exactKeys(node, ["id"], ["kernel", "adapter", "params"], `${entry.id}.node`);
    if (!NODE_ID.test(node.id)) fail("schema", `${entry.id}: unsafe node id ${node.id}`);
    if (contracts.has(node.id)) fail("schema", `${entry.id}: duplicate node ${node.id}`);
    if ((node.kernel === undefined) === (node.adapter === undefined)) fail("schema", `${entry.id}.${node.id}: exactly one of kernel/adapter`);
    const contract = nodeContract(node);
    if (DEPRECATED_ADAPTERS[node.adapter]) fail("deprecated-adapter", `${entry.id}.${node.id}: ${node.adapter} is deprecated (legacy-compatible only); name ${DEPRECATED_ADAPTERS[node.adapter]} explicitly`);
    if (contract.playableOnly) fail("playable-only-adapter", `${entry.id}.${node.id}: ${contract.kind} is a Playable repair adapter and cannot appear in a Raw library graph`);
    contracts.set(node.id, contract);
  }
  const wired = new Set();
  const outgoing = new Map(entry.nodes.map(node => [node.id, []]));
  const indegree = new Map(entry.nodes.map(node => [node.id, 0]));
  for (const edge of entry.edges) {
    exactKeys(edge, ["from", "to"], [], `${entry.id}.edge`);
    const from = parseEndpoint(edge.from, `${entry.id}.edge.from`);
    const to = parseEndpoint(edge.to, `${entry.id}.edge.to`);
    const source = contracts.get(from.node), target = contracts.get(to.node);
    if (!source || !target) fail("dangling-edge", `${entry.id}: ${edge.from} -> ${edge.to}`);
    const sourcePort = source.outputs[from.port], targetPort = target.inputs[to.port];
    if (!sourcePort || !targetPort) fail("unknown-port", `${entry.id}: ${edge.from} -> ${edge.to}`);
    if (portType(sourcePort) !== portType(targetPort)) {
      fail("type-mismatch", `${entry.id}: ${edge.from} (${portType(sourcePort)}) -> ${edge.to} (${portType(targetPort)}); implicit casts are not allowed`);
    }
    const key = `${to.node}.${to.port}`;
    if (wired.has(key)) fail("duplicate-input", `${entry.id}: ${key} has two producers`);
    wired.add(key);
    outgoing.get(from.node).push(to.node);
    indegree.set(to.node, indegree.get(to.node) + 1);
  }
  const ready = [...indegree].filter(([, count]) => count === 0).map(([id]) => id).sort();
  const order = [];
  while (ready.length) {
    const id = ready.shift();
    order.push(id);
    for (const next of outgoing.get(id)) {
      indegree.set(next, indegree.get(next) - 1);
      if (indegree.get(next) === 0) { ready.push(next); ready.sort(); }
    }
  }
  if (order.length !== entry.nodes.length) fail("cycle", `${entry.id}: the graph contains a cycle`);
  const bound = new Set();
  for (const binding of entry.externalInputs) {
    exactKeys(binding, ["target", "type", "binding"], [], `${entry.id}.externalInput`);
    const target = parseEndpoint(binding.target, `${entry.id}.externalInput.target`);
    const contract = contracts.get(target.node);
    const port = contract?.inputs[target.port];
    if (!port) fail("unknown-port", `${entry.id}: external input ${binding.target}`);
    if (wired.has(binding.target)) fail("duplicate-input", `${entry.id}: ${binding.target} is wired and externally bound`);
    if (bound.has(binding.target)) fail("duplicate-input", `${entry.id}: ${binding.target} bound twice`);
    if (INPUT_BINDINGS[binding.binding] === undefined) fail("unknown-binding", `${entry.id}: ${binding.binding}`);
    if (binding.type !== portType(port) || INPUT_BINDINGS[binding.binding] !== binding.type) {
      fail("type-mismatch", `${entry.id}: external input ${binding.target} binds ${binding.binding}/${binding.type} to ${portType(port)}`);
    }
    bound.add(binding.target);
  }
  for (const binding of validateAuthoredInputs(entry, contracts, wired, bound)) bound.add(binding);
  for (const node of entry.nodes) {
    for (const [name, port] of Object.entries(contracts.get(node.id).inputs)) {
      const key = `${node.id}.${name}`;
      if (portRequired(port) && !wired.has(key) && !bound.has(key)) fail("unresolved-required-input", `${entry.id}: ${key} (${portType(port)}) has no edge and no explicit binding`);
    }
  }
  exactKeys(entry.output, ["name", "node", "port", "type"], [], `${entry.id}.output`);
  const outputPort = contracts.get(entry.output.node)?.outputs[entry.output.port];
  if (!outputPort) fail("unknown-port", `${entry.id}: output ${entry.output.node}.${entry.output.port}`);
  if (portType(outputPort) !== entry.output.type) fail("type-mismatch", `${entry.id}: output declares ${entry.output.type}, port is ${portType(outputPort)}`);
  validateGameplayProjection(entry);
  validateUseCaseSignature(entry);
  validateBudget(entry);
  validateGraphBudget(entry, order);
  validateBuildStamp(entry);
  validateClassificationAxes(entry);
  return { contracts, order };
}

// The declared axes are checked against the computed ones and never trusted:
// a hand label cannot change a count.
export function validateClassificationAxes(entry) {
  const computed = classifyPipeline(entry);
  if (entry.structureClass !== computed.structureClass) fail("classification", `${entry.id}: declared structureClass ${entry.structureClass} != graph ${computed.structureClass}`);
  if (entry.executionClass !== computed.executionClass) fail("execution-class", `${entry.id}: declared executionClass ${entry.executionClass} != computed ${computed.executionClass} (${computed.executionReasons.join(", ") || "no build-time reason"})`);
  if (JSON.stringify(entry.executionReasons) !== JSON.stringify(computed.executionReasons)) fail("execution-class", `${entry.id}: declared executionReasons ${JSON.stringify(entry.executionReasons)} != computed ${JSON.stringify(computed.executionReasons)}`);
  return computed;
}

// ---------- E2: authored typed inputs (build-time authoring only) ----------
//
// Grammar, solver and WFC kernels need a typed axiom / model
// (symbol-sequence, feature-set, constraint-domain, or a tile-domain carrying
// its adjacency rules) that no host kernel or adapter produces from
// region-bounds and that the Gate R bridge cannot supply. MOD3 resource node
// params admit only scalars / scalar arrays, so object rule tables (L-system
// productions, WFC adjacency / boundary / nested tables) can reach the host
// kernels only inside their typed input payload. An E2 entry
// may name such an input explicitly: `authoredInputs: [{ target, type,
// constructor, spec }]`, built by a closed constructor table
// (grammar-converter.mjs) from the spec and the execution bounds — never a
// fixed production raster. A Pipeline with an authored input is never a
// runtime gameplay source (reason runtime-input-not-host-suppliable; see
// executionProfile), and the
// constructor never converts one typed value into another.
export const AUTHORED_INPUT_TYPES = Object.freeze(["symbol-sequence", "feature-set", "constraint-domain", "tile-domain"]);

function validateAuthoredInputs(entry, contracts, wired, bound) {
  if (entry.authoredInputs === undefined) return [];
  if (["E0", "E1"].includes(entry.gate)) fail("schema", `${entry.id}: authoredInputs are an E2 contract`);
  if (!Array.isArray(entry.authoredInputs) || entry.authoredInputs.length < 1 || entry.authoredInputs.length > 4) fail("schema", `${entry.id}: authoredInputs must list 1..4 inputs`);
  const targets = [];
  for (const binding of entry.authoredInputs) {
    exactKeys(binding, ["target", "type", "constructor", "spec"], [], `${entry.id}.authoredInput`);
    const target = parseEndpoint(binding.target, `${entry.id}.authoredInput.target`);
    const port = contracts.get(target.node)?.inputs[target.port];
    if (!port) fail("unknown-port", `${entry.id}: authored input ${binding.target}`);
    if (wired.has(binding.target) || bound.has(binding.target) || targets.includes(binding.target)) fail("duplicate-input", `${entry.id}: ${binding.target} has another producer`);
    if (!AUTHORED_INPUT_TYPES.includes(binding.type)) fail("authored-input", `${entry.id}: ${binding.type} cannot be an authored input (only ${AUTHORED_INPUT_TYPES.join(", ")})`);
    if (binding.type !== portType(port)) fail("type-mismatch", `${entry.id}: authored input ${binding.target} is ${binding.type}, port is ${portType(port)}`);
    try { validateAuthoredInput(binding); } catch (error) { fail(error.code || "authored-input", `${entry.id}: ${error.message}`); }
    targets.push(binding.target);
  }
  return targets;
}

// ---------- execution class (E-REVIEW-FIX; reasons revised at the E Track Phase A closure) ----------
//
// Where a Pipeline runs is computed, never declared: a Pipeline is build-time
// iff at least one reason below holds, each derived from the entry's contract
// or graph, or from a closed table that cites the Master Plan. Host costClass
// is not a reason (it is the Gate T input; a heavy kernel without a reason
// may be runtime). Reasons are reported in this canonical order.
export const EXECUTION_REASONS = Object.freeze({
  "runtime-performance-contract": "Master Plan v1.0 D15 (DLA・erosion・RD・探索系はbuild-time主体: bounded runtime and operability first) and v1.1 §9.2 (重いbuild-time Algorithmをruntimeへ移してMME R3を通そうとしない)",
  "master-plan-build-time-use": "Master Plan v1.0 §9.1 MME use of the kind is B (authoring／build-time主体), or authoring主体 for WFC kinds",
  "no-player-facing-projection": "the output type has no WG45-PGI gameplayProjection kind (only binary-mask / tile-map are projectable) and no host adapter converts it, so it has no player-facing runtime route",
  "runtime-input-not-host-suppliable": "an authored typed input (axiom / model / rule-carrying domain) is required; the Gate R bridge supplies only region-bounds and MOD3 node params are scalar-only, so the runtime route cannot supply it",
  "authoring-only-converter": "gameplay meaning needs the E2 authoring converter (tools/mega-mega-expansion/grammar-converter.mjs), which is authoring tooling and not part of the host runtime",
  "authoring-only-categorical-converter": "gameplay meaning of a categorical-field needs the E3 authoring categorical projection converter (tools/mega-mega-expansion/categorical-converter.mjs; Master Plan §26.3: no host categorical-field → binary-mask / tile-map adapter, B1 Task 3: explicit categorical mapping), which is authoring tooling and not part of the host runtime",
  "raster-neutral-graph-grammar": "the graph grammar applies a geometry-preserving rule and its output reaches the raster only through geometric rasterisation adapters, so it changes graph topology (junctions) but not the player-visible raster (E2.1 §2.8 ablation: open cells ±2); a runtime route would run the grammar for no gameplay-raster effect, so its value is authoring-side (typed junction topology in the stamp)",
  "runtime-promotion-pending": "runtime-eligible candidate: no contract or semantic reason keeps it at build-time, but it uses a Grammar / Constraint / WFC kind and no independent runtime promotion decision is recorded (RUNTIME_PROMOTION_DECISIONS). Promotion is a separate reviewed step that must author a WG45-PGI gameplayProjection and re-verify Gate W, B1 / B2, Gate S / T / U and C0 / C1-equivalent evidence; until then the Pipeline stays build-time"
});
// What kind of fact each reason is. "contract" and "semantic" reasons are
// permanent execution semantics of the entry as authored (they change only
// when the graph, its output or a Master Plan table changes). A
// "pending-decision" reason is a decision state, not an execution property:
// it is lifted only by an explicit, reviewed promotion decision for that
// Pipeline, never by a cleanup or a gate transition.
export const EXECUTION_REASON_KINDS = Object.freeze({
  "runtime-performance-contract": "contract",
  "master-plan-build-time-use": "contract",
  "no-player-facing-projection": "contract",
  "runtime-input-not-host-suppliable": "contract",
  "authoring-only-converter": "contract",
  "authoring-only-categorical-converter": "contract",
  "raster-neutral-graph-grammar": "semantic",
  "runtime-promotion-pending": "pending-decision"
});
// Reason codes added after the E Track Phase A closure (E3). Phase A records
// (audit-e-track-closure.mjs) enumerate the reason set as it was at Phase A,
// so they leave these codes out; no E0–E2 entry can carry them.
export const E3_ADDED_EXECUTION_REASONS = Object.freeze(["authoring-only-categorical-converter"]);
// Reasons that are no longer computed. A retired code is rejected in the
// library; it survives only for reading earlier evidence
// (withPreClosureExecutionReasons).
export const RETIRED_EXECUTION_REASONS = Object.freeze({
  "master-plan-formal-use-after-e2.1": Object.freeze({
    contract: "Master Plan v1.0 E2.1 Handoff (WFC／Grammarの正式content利用解禁): Grammar / Constraint and WFC kinds are not formal runtime content before E2.1 hands off; E2.1 / E3 must revisit this reason",
    kind: "temporary gate state (E2.1 handoff)",
    retiredBy: "E Track Phase A closure (2026-10-06): E2.1 is CLOSED after external review PASS, so the E2.1 Handoff it waited for has happened",
    replacedBy: "PL25: runtime-promotion-pending (pending decision; no promotion); PL26: raster-neutral-graph-grammar (semantic); PL27–PL36: their remaining contract reasons only (each already had at least one)"
  })
});
// Master Plan v1.0 §9.1, MME use column: kinds marked B (authoring／build-time
// 主体) and the WFC kinds marked authoring主体. B/F, R/F, F and X kinds are not
// listed (B/F admits finite runtime use: lloyd-relaxation, diamond-square, …).
export const MASTER_PLAN_BUILD_TIME_KINDS = Object.freeze({
  wilson: "§9.1 Maze B：均質性を比較する迷宮選抜",
  "aldous-broder": "§9.1 Maze B：研究比較・選抜",
  "multi-state-cellular-automata": "§9.1 Cellular B：多状態生態模様",
  "diffusion-limited-aggregation": "§9.1 Cellular B：根・珊瑚・鉱脈stamp",
  "reaction-diffusion": "§9.1 Cellular B：異星模様、菌糸、境界模様",
  "fault-formation": "§9.1 Field / terrain B：断層地形",
  "thermal-erosion": "§9.1 Field / terrain B：地形選抜",
  "hydraulic-erosion": "§9.1 Field / terrain B：流域地形選抜",
  "l-system": "§9.1 Grammar / Constraint B：枝・配管の記号生成",
  "stochastic-l-system": "§9.1 Grammar / Constraint B：変種のある枝・配管",
  "shape-grammar": "§9.1 Grammar / Constraint B：建築区画",
  "constraint-satisfaction": "§9.1 Grammar / Constraint B：有限配置条件",
  "sat-style-constraint": "§9.1 Grammar / Constraint B：二値配置条件",
  "asp-style-constraint": "§9.1 Grammar / Constraint B：有限ルールの配置",
  "mixed-integer-repair": "§9.1 Grammar / Constraint B：限定された配置修復",
  "wfc-overlapping": "§9.1 WFC：authoring主体の建築模様",
  "wfc-nested": "§9.1 WFC：authoring主体。製品分類はexperimental側を維持",
  "hill-climbing": "§9.1 Search / Evolution B：parameter候補生成",
  "simulated-annealing": "§9.1 Search / Evolution B：局所最適からの探索",
  "tabu-search": "§9.1 Search / Evolution B：再訪抑制付き探索",
  "genetic-algorithm": "§9.1 Search / Evolution B：parameter組合せ",
  "differential-evolution": "§9.1 Search / Evolution B：連続parameter",
  "cma-es": "§9.1 Search / Evolution B：現行diagonal方式による探索",
  "monte-carlo-tree-search": "§9.1 Search / Evolution B：有限候補の探索",
  "evolutionary-wfc": "§9.1 Search / Evolution B：小型WFC候補選抜",
  "behavior-tree-pcg": "§9.1 Search / Evolution B：有限生成手順の候補"
});
// Master Plan v1.0 D15: DLA, erosion, RD and the search family are
// build-time primary for bounded runtime (MME performance policy).
export const RUNTIME_PERFORMANCE_KINDS = Object.freeze([
  "diffusion-limited-aggregation", "thermal-erosion", "hydraulic-erosion", "reaction-diffusion",
  "hill-climbing", "simulated-annealing", "tabu-search", "genetic-algorithm", "differential-evolution", "cma-es", "monte-carlo-tree-search", "evolutionary-wfc", "behavior-tree-pcg"
]);
// Master Plan v1.0 §9.1 Grammar / Constraint (9) and WFC (4) kinds. Their
// formal content use was gated by the E2.1 Handoff (released: E2.1 CLOSED).
// A Pipeline using one becomes runtime only through an explicit promotion
// decision (runtime-promotion-pending).
export const E2_1_GATED_KINDS = Object.freeze([
  "l-system", "stochastic-l-system", "graph-grammar", "shape-grammar", "constraint-satisfaction", "sat-style-constraint", "asp-style-constraint", "model-synthesis", "mixed-integer-repair",
  "wfc-simple-tiled", "wfc-overlapping", "wfc-nested", "wfc-boundary-conditioned"
]);
for (const kind of [...Object.keys(MASTER_PLAN_BUILD_TIME_KINDS), ...RUNTIME_PERFORMANCE_KINDS, ...E2_1_GATED_KINDS]) {
  if (!RESEARCH_ALGORITHM_DEFINITIONS[kind]) throw new Error(`execution policy table names ${kind}, which is not a WorldGen 4.5 Algorithm kind`);
}
// Independent runtime promotion decisions, keyed by Pipeline id. A row is
// added only by a reviewed promotion step (with its gameplayProjection and
// Gate W / B1 / B2 / S / T / U / C0 / C1-equivalent evidence). None exists:
// no E2 Pipeline has been promoted.
export const RUNTIME_PROMOTION_DECISIONS = Object.freeze({});
// Host graph-grammar rules that keep segment geometry (subdivide-edges only
// inserts junction nodes on existing edges), and the adapters that rasterise
// a graph segment by segment.
export const GEOMETRY_PRESERVING_GRAPH_RULES = Object.freeze(["subdivide-edges"]);
export const GEOMETRIC_RASTER_ADAPTERS = Object.freeze(["graph-to-paths", "paths-to-mask-v2"]);

// Graph-grammar nodes whose rewrite cannot reach the raster: the rule keeps
// geometry and every node downstream of the grammar (up to the output) is a
// geometric raster adapter, so no topology-dependent step (e.g. a spanning
// tree) turns the new junctions into different cells.
export function rasterNeutralGrammarNodes(entry) {
  const children = new Map(entry.nodes.map(node => [node.id, []]));
  for (const edge of entry.edges || []) children.get(edge.from.split(".")[0])?.push(edge.to.split(".")[0]);
  const byId = new Map(entry.nodes.map(node => [node.id, node]));
  return entry.nodes.filter(node => node.kernel === "graph-grammar" && GEOMETRY_PRESERVING_GRAPH_RULES.includes(node.params?.rule)).filter(node => {
    const downstream = new Set();
    const stack = [...children.get(node.id)];
    while (stack.length) {
      const id = stack.pop();
      if (downstream.has(id)) continue;
      downstream.add(id);
      stack.push(...children.get(id));
    }
    return downstream.size > 0 && downstream.has(entry.output?.node) && [...downstream].some(id => byId.get(id).adapter === "graph-to-paths")
      && [...downstream].every(id => GEOMETRIC_RASTER_ADAPTERS.includes(byId.get(id).adapter));
  }).map(node => node.id);
}

// Computes executionClass and its reasons; `basis` states, per reason, the
// concrete fact of this entry that triggers it.
export function executionProfile(entry) {
  const kinds = [...new Set(entry.nodes.filter(node => node.kernel).map(node => node.kernel))].sort();
  const basis = {};
  const performance = kinds.filter(kind => RUNTIME_PERFORMANCE_KINDS.includes(kind));
  if (performance.length) basis["runtime-performance-contract"] = `${performance.join(", ")}: Master Plan D15 / v1.1 §9.2`;
  const planned = kinds.filter(kind => MASTER_PLAN_BUILD_TIME_KINDS[kind]);
  if (planned.length) basis["master-plan-build-time-use"] = planned.map(kind => `${kind} (${MASTER_PLAN_BUILD_TIME_KINDS[kind]})`).join("; ");
  if (!WORLDGEN45_PIPELINE_GAMEPLAY_PROJECTION_KINDS.includes(entry.output.type)) basis["no-player-facing-projection"] = `output ${entry.output.type}; WG45-PGI projects only ${WORLDGEN45_PIPELINE_GAMEPLAY_PROJECTION_KINDS.join(" / ")}`;
  if (entry.authoredInputs?.length) basis["runtime-input-not-host-suppliable"] = entry.authoredInputs.map(binding => `${binding.type} at ${binding.target} (${binding.constructor})`).join("; ");
  if (entry.buildStamp?.interpretation) {
    const code = isCategoricalConverter(entry.buildStamp.interpretation.converter) ? "authoring-only-categorical-converter" : "authoring-only-converter";
    basis[code] = `${entry.buildStamp.interpretation.converter} interprets the ${entry.output.type} output`;
  }
  const neutral = rasterNeutralGrammarNodes(entry);
  if (neutral.length) basis["raster-neutral-graph-grammar"] = neutral.map(id => `${id}: graph-grammar ${entry.nodes.find(node => node.id === id).params.rule} → ${GEOMETRIC_RASTER_ADAPTERS.join(" → ")} only`).join("; ");
  const gated = kinds.filter(kind => E2_1_GATED_KINDS.includes(kind));
  if (!Object.keys(basis).length && gated.length && !RUNTIME_PROMOTION_DECISIONS[entry.id]) {
    basis["runtime-promotion-pending"] = `${gated.join(", ")}: runtime-eligible (output ${entry.output.type} projectable, Gate R region-bounds inputs only, no contract or semantic reason); no independent runtime promotion decision recorded`;
  }
  const executionReasons = Object.keys(EXECUTION_REASONS).filter(code => basis[code]);
  return { executionClass: executionReasons.length ? "build-time" : "runtime", executionReasons, basis };
}

// Reasons as computed before the Phase A closure retired
// master-plan-formal-use-after-e2.1 (canonical order of that time). The view
// maps a current entry back to its pre-closure executionReasons /
// executionClass: it drops the two reasons added by the closure and re-adds
// the retired one wherever an E2.1-gated kind is used. It throws on any other
// reason, so a historical comparison through it proves that the closure
// changed nothing but these reason codes (and promoted no Pipeline).
export const PRE_CLOSURE_REASON_ORDER = Object.freeze([
  "runtime-performance-contract", "master-plan-build-time-use", "master-plan-formal-use-after-e2.1", "no-player-facing-projection", "runtime-input-not-host-suppliable", "authoring-only-converter"
]);
export const CLOSURE_ADDED_REASONS = Object.freeze(["raster-neutral-graph-grammar", "runtime-promotion-pending"]);
export function withPreClosureExecutionReasons(entry) {
  if (!Array.isArray(entry.executionReasons)) return entry;
  const kept = entry.executionReasons.filter(code => !CLOSURE_ADDED_REASONS.includes(code));
  const unknown = kept.filter(code => !PRE_CLOSURE_REASON_ORDER.includes(code) || RETIRED_EXECUTION_REASONS[code]);
  if (unknown.length) fail("execution-class", `${entry.id}: ${unknown.join(", ")} is not a current pre-closure reason`);
  const gated = entry.nodes.some(node => node.kernel && E2_1_GATED_KINDS.includes(node.kernel));
  const executionReasons = PRE_CLOSURE_REASON_ORDER.filter(code => kept.includes(code) || (gated && code === "master-plan-formal-use-after-e2.1"));
  return { ...entry, executionClass: executionReasons.length ? "build-time" : "runtime", executionReasons };
}

// Derived compatibility alias of the retired single-axis label (E0–E2
// evidence before E-REVIEW-FIX): build-time non-comparison Pipelines were
// labelled "authoring-pipeline", every other Pipeline its structure class.
// Used only to read and verify that older evidence; never stored.
export function legacyClassificationAlias({ structureClass, executionClass }) {
  return executionClass === "build-time" && structureClass !== "comparison-only" ? "authoring-pipeline" : structureClass;
}
export const CLASSIFICATION_AXIS_KEYS = Object.freeze(["structureClass", "executionClass", "executionReasons"]);
// An entry without its classification fields (old or new), for comparing
// library entries across the E-REVIEW-FIX migration. Key order is kept.
export function withoutClassificationAxes(entry) {
  const copy = { ...entry };
  for (const key of ["classificationDeclared", ...CLASSIFICATION_AXIS_KEYS]) delete copy[key];
  return copy;
}

// ---------- E2.1: recorded authoring-data fixes ----------
//
// Every library change made by E2.1 (Grammar / WFC stabilization) is listed
// here with its reason; nothing else in an E0 / E1 / E2 entry may differ from
// the earlier commits. `withoutE21LibraryFixes` removes exactly these values
// (and throws if one is missing or different), so historical comparisons see
// the pre-E2.1 entry and any other change still fails them.
export const E2_1_LIBRARY_FIXES = Object.freeze([
  Object.freeze({
    id: "PL28",
    path: Object.freeze(["buildStamp", "interpretation", "spec", "commands", "X"]),
    value: "noop",
    reason: "turtle-v1 now fails closed on a symbol outside its closed command table (E2.1 §2.7); the PL28 grammar symbol X was an implicit no-op and is now an explicit one. The interpreted raster is unchanged."
  })
]);
export function withoutE21LibraryFixes(entry) {
  const fixes = E2_1_LIBRARY_FIXES.filter(fix => fix.id === entry.id);
  if (!fixes.length) return entry;
  const copy = structuredClone(entry);
  for (const fix of fixes) {
    const parent = fix.path.slice(0, -1).reduce((node, key) => node?.[key], copy);
    const key = fix.path[fix.path.length - 1];
    if (!parent || parent[key] !== fix.value) fail("e2.1-fix", `${entry.id}.${fix.path.join(".")} must be ${JSON.stringify(fix.value)}`);
    delete parent[key];
  }
  return copy;
}

// ---------- E1: fixed point / edge budgets of graph Pipelines ----------
//
// A graph Pipeline (a point-set → graph → graph-to-paths → paths-to-mask-v2
// chain) declares `graphBudget: { maxPoints, maxEdges }`. Both are derived
// from the host kernels, never measured:
//   * maxPoints is the point cap the host itself enforces: the producer's own
//     count parameter (poisson-disk maxPoints, bsp / weighted-bsp maxRooms)
//     and every downstream point-set port maxItems (gabriel / relative
//     neighbourhood 96, delaunay / lloyd 1024);
//   * maxEdges is the bound of the graph that reaches graph-to-paths: n − 1 for
//     a minimum spanning tree, 3n − 6 for Delaunay and its planar subgraphs
//     (Gabriel, relative neighbourhood). The host has no per-edge counter, so
//     the edge bound is carried by the host `cells` work counter (every typed
//     output contributes its item count: points, graph edges/triangles,
//     paths, mask cells) and the per-node host work counters below.
// The authored work budget must equal the derived worst case for the point
// budget (no measured headroom): exceeding it is a bounded host failure.
const POINT_SOURCES = Object.freeze({
  "poisson-disk": "maxPoints",
  bsp: "maxRooms",
  "weighted-bsp": "maxRooms"
});
const planarEdges = n => Math.max(0, n < 3 ? n - 1 : 3 * n - 6);

export function deriveGraphBudget(entry, order = null) {
  const byId = new Map(entry.nodes.map(node => [node.id, node]));
  const parentOf = new Map();
  for (const edge of entry.edges) parentOf.set(edge.to, edge.from.split(".")[0]);
  const ids = order || entry.nodes.map(node => node.id);
  const points = new Map(), edges = new Map();
  const work = { cells: 0, evaluations: 0, iterations: 0, candidates: 0, nodes: entry.nodes.length };
  const maxCells = entry.budget.maxOutputCells;
  let pointBudget = null, graphNode = null, maxEdges = null, pointSource = null;
  const inputPoints = (id, port) => points.get(parentOf.get(`${id}.${port}`));
  for (const id of ids) {
    const node = byId.get(id);
    const kind = node.kernel || node.adapter;
    const params = node.params || {};
    if (POINT_SOURCES[kind]) {
      const param = POINT_SOURCES[kind];
      const cap = params[param];
      if (!Number.isInteger(cap)) fail("graph-budget", `${entry.id}.${id}: ${kind}.${param} must be set explicitly (point budget)`);
      points.set(id, cap);
      pointSource = `${id}.${param}`;
      pointBudget = cap;
      work.cells += cap;
      if (kind === "poisson-disk") work.candidates += (params.attempts ?? 16) * 2 * cap;
      else work.iterations += 2 * cap;
    } else if (kind === "rooms-to-centroids") {
      const n = inputPoints(id, "rooms");
      points.set(id, n);
      work.cells += n;
    } else if (kind === "lloyd-relaxation") {
      const n = inputPoints(id, "points");
      const iterations = params.iterations ?? 2;
      points.set(id, n);
      work.evaluations += maxCells * n * iterations;
      work.iterations += iterations;
      work.cells += n;
    } else if (kind === "delaunay") {
      const n = inputPoints(id, "points");
      points.set(id, n); edges.set(id, planarEdges(n));
      work.iterations += n;
      work.evaluations += n * n;
      work.cells += Math.max(n, planarEdges(n));
    } else if (kind === "gabriel-graph" || kind === "relative-neighborhood-graph") {
      const n = inputPoints(id, "points");
      points.set(id, n); edges.set(id, planarEdges(n));
      work.evaluations += n * (n - 1) * Math.max(0, n - 1) / 2;
      work.cells += Math.max(n, planarEdges(n));
    } else if (kind === "graph-grammar") {
      // E2: host rule subdivide-edges doubles every edge per step and adds
      // one midpoint per split edge: E' = E·2^s, n' = n + E·(2^s − 1). The
      // host maxPoints / maxEdges params must be set to exactly this bound.
      const parent = parentOf.get(`${id}.graph`);
      const n = points.get(parent), e = edges.get(parent), steps = params.steps;
      if (!Number.isInteger(steps) || params.rule !== "subdivide-edges") fail("graph-budget", `${entry.id}.${id}: graph-grammar steps and rule must be set explicitly`);
      const factor = 2 ** steps;
      points.set(id, n + e * (factor - 1)); edges.set(id, e * factor);
      if (params.maxPoints !== points.get(id) || params.maxEdges !== edges.get(id)) fail("graph-budget", `${entry.id}.${id}: graph-grammar maxPoints / maxEdges must equal the derived bound ${points.get(id)} / ${edges.get(id)}`);
      work.steps = (work.steps || 0) + steps;
      work.cells += Math.max(points.get(id), edges.get(id));
    } else if (kind === "minimum-spanning-tree") {
      const parent = parentOf.get(`${id}.graph`);
      const n = points.get(parent);
      points.set(id, n); edges.set(id, Math.max(0, n - 1));
      work.evaluations += edges.get(parent);
      work.cells += n;
    } else if (kind === "graph-to-paths") {
      graphNode = parentOf.get(`${id}.graph`);
      maxEdges = edges.get(graphNode);
      work.cells += maxEdges;
    } else if (kind === "paths-to-mask-v2") {
      work.cells += maxCells;
    } else {
      return null;
    }
    if ([points.get(id), edges.get(id)].some(value => value !== undefined && !Number.isInteger(value))) return null;
  }
  if (pointBudget === null || graphNode === null || !Number.isInteger(maxEdges) || !Object.values(work).every(Number.isInteger)) return null;
  const graphKind = byId.get(graphNode).kernel;
  const edgeBound = graphKind === "minimum-spanning-tree" ? "spanning-tree n-1" : graphKind === "graph-grammar" ? "subdivided planar (3n-6)·2^s" : "planar 3n-6";
  return { maxPoints: pointBudget, maxEdges, pointSource, graphNode, graphKind, edgeBound, work };
}

export function validateGraphBudget(entry, order) {
  if (entry.graphBudget === undefined) {
    if (entry.nodes.some(node => node.adapter === "graph-to-paths") && entry.gate !== "E0") fail("graph-budget", `${entry.id}: a graph→paths Pipeline must declare graphBudget`);
    return null;
  }
  exactKeys(entry.graphBudget, ["maxPoints", "maxEdges"], [], `${entry.id}.graphBudget`);
  const derived = deriveGraphBudget(entry, order);
  if (!derived) fail("graph-budget", `${entry.id}: graphBudget is only defined for point-set → graph → graph-to-paths → paths-to-mask-v2 chains`);
  if (entry.graphBudget.maxPoints !== derived.maxPoints) fail("graph-budget", `${entry.id}: graphBudget.maxPoints ${entry.graphBudget.maxPoints} != host point cap ${derived.pointSource} = ${derived.maxPoints}`);
  if (entry.graphBudget.maxEdges !== derived.maxEdges) fail("graph-budget", `${entry.id}: graphBudget.maxEdges ${entry.graphBudget.maxEdges} != ${derived.edgeBound} bound ${derived.maxEdges}`);
  // Every downstream point-set port must admit the point budget (host maxItems).
  for (const node of entry.nodes.filter(item => item.kernel)) {
    const port = RESEARCH_ALGORITHM_DEFINITIONS[node.kernel].inputs.points;
    if (port && typeof port === "object" && port.maxItems < derived.maxPoints) fail("graph-budget", `${entry.id}.${node.id}: point budget ${derived.maxPoints} exceeds the host ${node.kernel} port limit ${port.maxItems}`);
  }
  for (const [key, value] of Object.entries(derived.work)) {
    if (value > 0 && entry.budget.work[key] !== value) fail("graph-budget", `${entry.id}: work.${key} ${entry.budget.work[key]} must equal the derived worst case ${value} for the point budget`);
  }
  return derived;
}

// ---------- E1: build-time Pipelines and their stamps ----------
//
// A Pipeline whose computed executionClass is build-time (executionProfile)
// must not declare a gameplayProjection (that would admit it to the Gate W
// runtime catalog) and must declare buildStamp: the committed deterministic
// stamp artifact, its fixed stamp specs (bounds, source seed), the intended
// consumer and its honest runtime use.
// v2 (E-REVIEW-FIX): pipeline.classification is removed (structureClass
// stays); execution.reason (a costClass sentence) is replaced by
// execution.reasons [{ code, basis, contract }] from executionProfile. Raw,
// interpretation and projection blocks are unchanged from v1.
export const STAMP_SCHEMA = "mme-pipeline-build-stamp-v2";
export const REGION_METRIC_KEYS = Object.freeze(["regionCount", "largestRegionShare", "meanRegionArea", "coveredShare"]);

export function validateBuildStamp(entry) {
  const buildTime = executionProfile(entry).executionClass === "build-time";
  if (!buildTime) {
    if (entry.buildStamp !== undefined) fail("build-stamp", `${entry.id}: buildStamp is only for build-time Pipelines`);
    return null;
  }
  if (entry.gameplayProjection !== undefined) fail("build-stamp", `${entry.id}: a build-time Pipeline must not declare a gameplayProjection (it would become ordinary runtime gameplay work)`);
  if (entry.buildStamp === undefined) fail("build-stamp", `${entry.id}: a build-time Pipeline must declare buildStamp`);
  const stamp = entry.buildStamp;
  const e2Keys = ["E0", "E1"].includes(entry.gate) ? [] : ["interpretation", "projection", "projectedSignature"];
  exactKeys(stamp, ["artifact", "stamps", "intendedConsumer", "runtimeUse", "rawSignature"], e2Keys, `${entry.id}.buildStamp`);
  if (!/^authoring\/mme\/pipelines\/stamps\/[a-z0-9-]+\.stamps\.json$/.test(stamp.artifact)) fail("build-stamp", `${entry.id}: buildStamp.artifact path`);
  if (!Array.isArray(stamp.stamps) || stamp.stamps.length < 1 || stamp.stamps.length > 8) fail("build-stamp", `${entry.id}: 1..8 stamps`);
  const ids = new Set();
  for (const spec of stamp.stamps) {
    exactKeys(spec, ["id", "bounds", "seed"], [], `${entry.id}.buildStamp.stamps`);
    if (!/^[a-z0-9-]+$/.test(spec.id) || ids.has(spec.id)) fail("build-stamp", `${entry.id}: stamp id ${spec.id}`);
    ids.add(spec.id);
    exactKeys(spec.bounds, ["x", "y", "width", "height"], [], `${entry.id}.buildStamp.stamps.bounds`);
    if (!Object.values(spec.bounds).every(Number.isSafeInteger) || spec.bounds.width < 1 || spec.bounds.height < 1) fail("build-stamp", `${entry.id}: stamp bounds`);
    if (spec.bounds.width * spec.bounds.height > entry.budget.maxOutputCells) fail("budget", `${entry.id}: stamp ${spec.id} exceeds maxOutputCells`);
    if (!Number.isInteger(spec.seed) || spec.seed < 0 || spec.seed > 0xffffffff) fail("build-stamp", `${entry.id}: stamp seed must be uint32`);
  }
  for (const key of ["intendedConsumer", "runtimeUse"]) if (typeof stamp[key] !== "string" || stamp[key].trim().length < 20) fail("build-stamp", `${entry.id}: buildStamp.${key} must be stated`);
  const keys = entry.output.type === "region-set" ? REGION_METRIC_KEYS : entry.output.type === "categorical-field" ? CATEGORICAL_RAW_METRIC_KEYS : (E2_RAW_METRIC_KEYS[entry.output.type] || METRIC_KEYS);
  if (!stamp.rawSignature || typeof stamp.rawSignature !== "object" || !Object.keys(stamp.rawSignature).length) fail("build-stamp", `${entry.id}: rawSignature`);
  for (const [metric, band] of Object.entries(stamp.rawSignature)) {
    if (!keys.includes(metric)) fail("build-stamp", `${entry.id}: rawSignature.${metric} is not a ${entry.output.type} metric`);
    if (!Array.isArray(band) || band.length !== 2 || !band.every(Number.isFinite) || band[0] > band[1]) fail("build-stamp", `${entry.id}: rawSignature.${metric} must be [min, max]`);
  }
  validateStampProjection(entry, stamp);
  return stamp;
}

// E2: a build-time stamp may be interpreted by the authoring converter
// (closed command table) and projected by an explicit WG45-PGI table, both
// recorded as Playable projection evidence separate from Raw. The projection
// is validated by the host normaliser and applied by the host
// projectPipelineGameplayOutput; it names `interpreted` when a converter
// output is projected, otherwise the Pipeline output itself. A converter is
// required for every non-projectable output; nothing is cast.
export const INTERPRETED_OUTPUT_NAME = "interpreted";
function validateStampProjection(entry, stamp) {
  if (stamp.interpretation === undefined && stamp.projection === undefined && stamp.projectedSignature === undefined) return;
  let projectedType = entry.output.type, projectedName = entry.output.name;
  if (stamp.interpretation !== undefined) {
    try { validateInterpretation(stamp.interpretation, entry.output.type); } catch (error) { fail(error.code || "interpretation", `${entry.id}: ${error.message}`); }
    projectedType = "tile-map"; projectedName = INTERPRETED_OUTPUT_NAME;
  } else if (!WORLDGEN45_PIPELINE_GAMEPLAY_PROJECTION_KINDS.includes(entry.output.type)) fail("interpretation", `${entry.id}: a ${entry.output.type} stamp needs an explicit authoring interpretation before any projection`);
  if (stamp.projection === undefined) fail("gameplay-projection", `${entry.id}: an interpreted stamp needs an explicit projection table`);
  exactKeys(stamp.projection, ["policy", "rationale"], [], `${entry.id}.buildStamp.projection`);
  let policy;
  try { policy = normalizePipelineGameplayProjection(stamp.projection.policy, `${entry.id}.buildStamp.projection.policy`); } catch (error) { fail("gameplay-projection", error.message); }
  if (policy.output !== projectedName || policy.kind !== projectedType) fail("gameplay-projection", `${entry.id}: stamp projection must name ${projectedName} (${projectedType})`);
  if (typeof stamp.projection.rationale !== "string" || stamp.projection.rationale.trim().length < 20) fail("schema", `${entry.id}: stamp projection rationale`);
  if (stamp.projectedSignature !== undefined) {
    if (!stamp.projectedSignature || typeof stamp.projectedSignature !== "object" || !Object.keys(stamp.projectedSignature).length) fail("build-stamp", `${entry.id}: projectedSignature`);
    for (const [metric, band] of Object.entries(stamp.projectedSignature)) {
      if (!METRIC_KEYS.includes(metric)) fail("build-stamp", `${entry.id}: projectedSignature.${metric} is not a structure metric`);
      if (!Array.isArray(band) || band.length !== 2 || !band.every(Number.isFinite) || band[0] > band[1]) fail("build-stamp", `${entry.id}: projectedSignature.${metric} must be [min, max]`);
    }
  }
}

// WG45-PGI gameplayProjection: an explicit, complete value -> floor/wall table
// for the declared output, authored from that output's actual values. It is
// validated by the host normaliser (no MME-side projection semantics) and must
// name the entry's own output and exact type. Without it the Pipeline has no
// gameplay meaning; a rationale is required so the table is reviewable.
export function validateGameplayProjection(entry) {
  if (entry.gameplayProjection === undefined) {
    if (entry.projectionRationale !== undefined) fail("schema", `${entry.id}: projectionRationale without gameplayProjection`);
    return null;
  }
  let projection;
  try {
    projection = normalizePipelineGameplayProjection(entry.gameplayProjection, `${entry.id}.gameplayProjection`);
  } catch (error) {
    fail("gameplay-projection", error.message);
  }
  if (projection.output !== entry.output.name) fail("gameplay-projection", `${entry.id}: gameplayProjection.output ${projection.output} is not the declared output ${entry.output.name}`);
  if (projection.kind !== entry.output.type) fail("gameplay-projection", `${entry.id}: gameplayProjection.kind ${projection.kind} does not match output type ${entry.output.type}`);
  if (typeof entry.projectionRationale !== "string" || entry.projectionRationale.trim().length < 20) fail("schema", `${entry.id}: projectionRationale is required with gameplayProjection`);
  return projection;
}

// Use-case signature: intent-derived bands on the mean structure metrics of
// the Pipeline's gameplay floors (Gate W windows). It states what the use case
// means structurally (e.g. a trail is one thin component, a facility is one
// open component); it is checked against measured gameplay, never fitted.
export function validateUseCaseSignature(entry) {
  if (entry.useCaseSignature === undefined) return;
  if (!entry.gameplayProjection) fail("schema", `${entry.id}: useCaseSignature needs a gameplayProjection`);
  const signature = entry.useCaseSignature;
  if (!signature || typeof signature !== "object" || Array.isArray(signature) || !Object.keys(signature).length) fail("schema", `${entry.id}: useCaseSignature must be a non-empty object`);
  for (const [metric, band] of Object.entries(signature)) {
    if (!METRIC_KEYS.includes(metric)) fail("schema", `${entry.id}: useCaseSignature.${metric} is not a structure metric`);
    if (!Array.isArray(band) || band.length !== 2 || !band.every(Number.isFinite) || band[0] > band[1]) fail("schema", `${entry.id}: useCaseSignature.${metric} must be [min, max]`);
  }
}

export function validateBudget(entry) {
  const budget = entry.budget;
  exactKeys(budget, ["work", "maxOutputCells", "maxMemoryBytes"], [], `${entry.id}.budget`);
  if (!Number.isInteger(budget.maxOutputCells) || budget.maxOutputCells < 1 || budget.maxOutputCells > MME_EXECUTION_LIMITS.maxPipelineCells) {
    fail("budget", `${entry.id}: maxOutputCells must be 1..${MME_EXECUTION_LIMITS.maxPipelineCells} (MME maxPipelineCells)`);
  }
  if (!Number.isInteger(budget.maxMemoryBytes) || budget.maxMemoryBytes < 1 || budget.maxMemoryBytes > MOD3_LIMITS.worldgen45.maxMemoryBytes) fail("budget", `${entry.id}: maxMemoryBytes`);
  if (!budget.work || typeof budget.work !== "object" || !Object.keys(budget.work).length) fail("budget", `${entry.id}: work budget is required`);
  for (const [key, value] of Object.entries(budget.work)) {
    if (!Number.isInteger(value) || value < 1 || value > MOD3_LIMITS.worldgen45.budgetValue) fail("budget", `${entry.id}: work.${key}`);
  }
}

// Classification is derived from the graph, never from the declaration.
// structureClass:
//   connected-hybrid: at least two distinct kernel kinds, one weakly
//   connected DAG, and every node is an ancestor of (or is) the output;
//   single-kernel: one kernel kind, connected, every node contributes;
//   comparison-only: anything else (never a production Pipeline).
// executionClass / executionReasons come from executionProfile and are an
// independent axis: a build-time Pipeline keeps its graph structureClass.
export function classifyPipeline(entry) {
  const kernelKinds = new Set(entry.nodes.filter(node => node.kernel).map(node => node.kernel));
  const parents = new Map(entry.nodes.map(node => [node.id, []]));
  const neighbours = new Map(entry.nodes.map(node => [node.id, new Set()]));
  for (const edge of entry.edges) {
    const from = edge.from.split(".")[0], to = edge.to.split(".")[0];
    parents.get(to).push(from);
    neighbours.get(from).add(to);
    neighbours.get(to).add(from);
  }
  const reach = new Set();
  const stack = [entry.output.node];
  while (stack.length) {
    const id = stack.pop();
    if (reach.has(id)) continue;
    reach.add(id);
    stack.push(...parents.get(id));
  }
  const seen = new Set([entry.nodes[0].id]);
  const queue = [entry.nodes[0].id];
  while (queue.length) for (const next of neighbours.get(queue.shift())) if (!seen.has(next)) { seen.add(next); queue.push(next); }
  const connected = seen.size === entry.nodes.length;
  const allContribute = reach.size === entry.nodes.length;
  const structureClass = kernelKinds.size >= 2 && connected && allContribute ? "connected-hybrid"
    : kernelKinds.size === 1 && connected && allContribute ? "single-kernel" : "comparison-only";
  const { executionClass, executionReasons } = executionProfile(entry);
  return { structureClass, executionClass, executionReasons, production: structureClass !== "comparison-only", kernelKinds: [...kernelKinds].sort(), connected, allContribute };
}

// Counts on both axes, kept apart (E-REVIEW-FIX):
//  * production = structureClass is not comparison-only;
//  * ConnectedHybridCount = production entries whose structureClass is
//    connected-hybrid, whatever their executionClass;
//  * build-time Pipeline count, stamp artifact file count (distinct
//    buildStamp.artifact files) and stamp instance count (individual stamp
//    specs inside those files) are three different numbers.
export function classificationSummary(entries) {
  const rows = entries.map(entry => ({ entry, ...classifyPipeline(entry) }));
  const production = rows.filter(row => row.production);
  const countBy = (list, key, names) => Object.fromEntries(names.map(name => [name, list.filter(row => row[key] === name).length]));
  const buildTime = production.filter(row => row.executionClass === "build-time");
  const artifacts = [...new Set(buildTime.map(row => row.entry.buildStamp?.artifact).filter(Boolean))].sort();
  const reasons = Object.fromEntries(Object.keys(EXECUTION_REASONS).map(code => [code, buildTime.filter(row => row.executionReasons.includes(code)).map(row => row.entry.id)]));
  return {
    pipelineCount: rows.length,
    productionPipelineCount: production.length,
    structureClassCounts: countBy(rows, "structureClass", STRUCTURE_CLASSES),
    executionClassCounts: countBy(production, "executionClass", EXECUTION_CLASSES),
    connectedHybridCount: production.filter(row => row.structureClass === "connected-hybrid").length,
    connectedHybridByExecutionClass: countBy(production.filter(row => row.structureClass === "connected-hybrid"), "executionClass", EXECUTION_CLASSES),
    buildTimePipelineCount: buildTime.length,
    stampArtifactFileCount: artifacts.length,
    stampInstanceCount: buildTime.reduce((sum, row) => sum + (row.entry.buildStamp?.stamps.length || 0), 0),
    stampArtifacts: artifacts,
    buildTimeByReason: reasons,
    comparisonOnly: rows.filter(row => !row.production).map(row => row.entry.id)
  };
}

// Graph signatures: `structure` ignores ids and params (kinds + typed topology);
// `full` adds params and budgets. Two Pipelines with equal structure
// signatures are the same graph under another name.
export function graphSignature(entry) {
  const kindOf = new Map(entry.nodes.map(node => [node.id, node.kernel ? `k:${node.kernel}` : `a:${node.adapter}`]));
  const edges = entry.edges.map(edge => {
    const [from, fromPort] = edge.from.split("."), [to, toPort] = edge.to.split(".");
    return `${kindOf.get(from)}.${fromPort}>${kindOf.get(to)}.${toPort}`;
  }).sort();
  const structure = { nodes: [...kindOf.values()].sort(), edges, output: `${kindOf.get(entry.output.node)}.${entry.output.port}:${entry.output.type}` };
  return {
    structure: hash(structure),
    full: hash({ structure, params: entry.nodes.map(node => [kindOf.get(node.id), node.params || {}]).sort((a, b) => a[0].localeCompare(b[0])), budget: entry.budget }),
    structureText: structure
  };
}

export function costProfile(entry) {
  const classes = entry.nodes.filter(node => node.kernel).map(node => RESEARCH_ALGORITHM_DEFINITIONS[node.kernel].costClass);
  const costTier = classes.reduce((worst, value) => (COST_ORDER.indexOf(value) > COST_ORDER.indexOf(worst) ? value : worst), "light");
  return { costTier, kernelCostClasses: classes };
}

export const localPipelineId = id => `${id.toLowerCase()}-pipeline`;
export const qualifiedPipelineId = id => `${PIPELINE_LAB_PACK_ID}:${localPipelineId(id)}`;
export const kernelResourceId = kind => `${HOST_KERNEL_PACK}:${kind}-kernel`;

// MOD API 3.0 algorithmPipeline resource. Pipeline-level inputs declare the
// externally bound ports by name; no literal input values are emitted.
export function toHostPipeline(entry) {
  const inputs = {};
  for (const binding of entry.externalInputs) {
    const port = binding.target.split(".")[1];
    if (inputs[port] && inputs[port] !== binding.type) fail("type-mismatch", `${entry.id}: shared input ${port}`);
    inputs[port] = binding.type;
  }
  for (const binding of entry.authoredInputs || []) {
    const port = binding.target.split(".")[1];
    if (inputs[port] && inputs[port] !== binding.type) fail("type-mismatch", `${entry.id}: shared input ${port}`);
    inputs[port] = binding.type;
  }
  return {
    id: localPipelineId(entry.id),
    name: `MME ${entry.id} ${entry.planComposition}`,
    description: `${entry.useCase}: ${entry.intent}`,
    inputs,
    outputs: { [entry.output.name]: { node: entry.output.node, port: entry.output.port, type: entry.output.type }, ...(entry.additionalOutputs || {}) },
    nodes: entry.nodes.map(node => ({
      id: node.id,
      ...(node.kernel ? { kernel: kernelResourceId(node.kernel) } : { adapter: node.adapter }),
      ...(node.params ? { params: node.params } : {})
    })),
    edges: entry.edges.map(edge => ({ from: parseEndpoint(edge.from, "edge.from"), to: parseEndpoint(edge.to, "edge.to") })),
    budget: entry.budget.work,
    ...(entry.runtimeEnvelope ? { runtimeEnvelope: structuredClone(entry.runtimeEnvelope) } : {}),
    ...(entry.gameplayProjection ? { gameplayProjection: structuredClone(entry.gameplayProjection) } : {})
  };
}

// A separate opt-in view. Original Library bytes and default exports never
// acquire new budgets/envelopes. Bounds are still capped at 4096 cells.
export function successorPipelineEntry(original) {
  validatePipelineEntry(original);
  const entry = structuredClone(original), area = entry.budget.maxOutputCells;
  const walkFamily = entry.nodes.some(node => node.kernel === 'drunkards-walk')
    && entry.nodes.every(node => ['drunkards-walk', 'morphological-growth'].includes(node.kernel));
  if (walkFamily) {
    // Every walk iteration consumes exactly one step. Revisits and boundary
    // bounces are included; the kernel stops after min(1e6,12*area), or its
    // explicit finite maxSteps. Growth consumes cells/iterations, no steps.
    const steps = entry.nodes.filter(node => node.kernel === 'drunkards-walk')
      .reduce((sum, node) => sum + (node.params?.maxSteps ?? Math.min(1_000_000, area * 12)), 0);
    entry.budget.work.steps = Math.max(entry.budget.work.steps || 0, steps);
  }
  entry.runtimeEnvelope = normalizePipelineRuntimeEnvelope({ schemaVersion: PIPELINE_RUNTIME_ENVELOPE,
    maxOutputCells: entry.budget.maxOutputCells, maxMemoryBytes: entry.budget.maxMemoryBytes });
  validatePipelineEntry(entry);
  return entry;
}

export async function loadPipelineLibrary({ file = PIPELINE_LIBRARY_PATH, gates, contractVersion = PIPELINE_LIBRARY_SCHEMA } = {}) {
  if (![PIPELINE_LIBRARY_SCHEMA, PIPELINE_LIBRARY_SUCCESSOR].includes(contractVersion)) fail('schema', 'Unknown Pipeline Library contract');
  const library = JSON.parse(await fs.readFile(path.join(ROOT, file), "utf8"));
  exactKeys(library, ["schemaVersion", "description", "hostKernelPack", "budgetPolicy", "evaluationFixtures", "pipelines"], [], "library");
  if (library.schemaVersion !== PIPELINE_LIBRARY_SCHEMA || library.hostKernelPack !== HOST_KERNEL_PACK) fail("schema", "library schema/pack");
  const ids = new Set();
  for (const entry of library.pipelines) {
    if (ids.has(entry.id)) fail("schema", `duplicate pipeline ${entry.id}`);
    ids.add(entry.id);
    validatePipelineEntry(entry);
  }
  for (const fixture of library.evaluationFixtures.fixtures) {
    const cells = fixture.bounds.width * fixture.bounds.height;
    if (cells > MME_EXECUTION_LIMITS.maxPipelineCells) fail("budget", `fixture ${fixture.id} exceeds maxPipelineCells`);
  }
  const selected = gates ? library.pipelines.filter(entry => gates.includes(entry.gate)) : library.pipelines;
  const pipelines = contractVersion === PIPELINE_LIBRARY_SUCCESSOR ? selected.map(successorPipelineEntry) : selected;
  return { library, pipelines, byId: new Map(pipelines.map(entry => [entry.id, entry])) };
}

// Host compile with the research kernel registry (no runtime required).
export function compileHostPipeline(entry, { registry = createResearchAlgorithmKernelRegistry() } = {}) {
  validatePipelineEntry(entry);
  const resource = toHostPipeline(entry);
  const definition = {
    ...resource,
    nodes: resource.nodes.map((node, index) => (node.kernel ? { ...node, kernel: { ...RESEARCH_ALGORITHM_DEFINITIONS[entry.nodes[index].kernel] } } : node))
  };
  return compileAlgorithmPipeline(definition, { registry, adapterRegistry: ADAPTERS });
}

// ---------- lab pack and runtime ----------

function memoryFile(name, bytes) {
  return { name, size: bytes.length, arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) };
}

export function buildPipelineLabPack(entries) {
  const resources = entries.map(toHostPipeline);
  const kernels = [...new Set(entries.flatMap(entry => entry.nodes.filter(node => node.kernel).map(node => `${node.kernel}-kernel`)))].sort();
  const manifest = {
    api: "3.0",
    kind: "map-visual",
    id: PIPELINE_LAB_PACK_ID,
    name: "MME E Track Pipeline Lab (non-release)",
    version: "1.0.0",
    author: "Yu Sokai Action",
    description: "Non-release in-memory evaluation pack for the MME Hybrid Pipeline Library.",
    minimumRuntime: "4.5.0",
    features: ["algorithm-kernels-v1", "algorithm-pipelines-v1", ...(resources.some(row => row.runtimeEnvelope) ? [PIPELINE_RUNTIME_ENVELOPE] : [])],
    usePolicy: "allow-list",
    imports: [{ pack: HOST_KERNEL_PACK, version: "^1.0.0", required: true, allow: kernels.map(id => `algorithmKernel:${id}`) }],
    content: { algorithmPipelines: "algorithms/pipelines/lab.json" },
    exports: { algorithmPipeline: resources.map(resource => resource.id) }
  };
  const files = [
    ["algorithms/pipelines/lab.json", Buffer.from(`${JSON.stringify(resources)}\n`)],
    ["manifest.json", Buffer.from(`${JSON.stringify(manifest)}\n`)]
  ];
  return { manifest, resources, bytes: deterministicStoredZip(files) };
}

// Loads the frozen Gate N host (standard tiles, biomes, research kernels,
// showcase Geographies), the MME core and T01 category packages (A1) and the
// non-release pipeline lab, through the real MOD3 inspector, resolver and
// Mod3Runtime. The in-memory category manifest additionally imports the lab
// so the B1 compiler can resolve lab Pipelines; the product manifests are not
// changed.
export async function loadPipelineLab(entries, { worldSeed = 240725 } = {}) {
  const host = await loadGateNRuntime({ worldSeed });
  const lab = buildPipelineLabPack(entries);
  const readManifest = async file => JSON.parse(await fs.readFile(path.join(ROOT, file), "utf8"));
  // The source manifest is an empty A1 template. Current B1 profiles need the
  // genuine exported F3 Audio Scene, just like the ordinary category builder
  // and the PGI lab. Do not substitute a fabricated audio resource.
  const { buildCoreModel, buildCoreZip } = await import("./core-pack.mjs");
  const core = await buildCoreZip(await buildCoreModel(["T01"]));
  const categoryManifest = await readManifest("mods/mega-mega-expansion/categories/t01/manifest.json");
  categoryManifest.imports = [
    ...categoryManifest.imports,
    { pack: PIPELINE_LAB_PACK_ID, version: "^1.0.0", required: true },
    { pack: "worldgen45-showcase", version: "^1.0.0", required: true },
    { pack: HOST_KERNEL_PACK, version: "^1.0.0", required: true },
    { pack: "worldgen-biomes", version: "^0.3.0", required: true }
  ];
  const zipManifest = manifest => memoryFile(`${manifest.id}.yuactionmod`, deterministicStoredZip([["manifest.json", Buffer.from(`${JSON.stringify(manifest)}\n`)]]));
  const extra = await Promise.all([
    inspectYuActionMod3(memoryFile("mme-etrack-core.yuactionmod", core.bytes)),
    inspectYuActionMod3(zipManifest(categoryManifest)),
    inspectYuActionMod3(memoryFile(`${PIPELINE_LAB_PACK_ID}.yuactionmod`, lab.bytes))
  ]);
  if (extra.at(-1).warnings?.length) throw new Error(`pipeline lab warnings: ${extra.at(-1).warnings.join("; ")}`);
  const packs = [...host.packs, ...extra];
  host.runtime.load(await resolveMod3Set(packs, worldSeed));
  return {
    runtime: host.runtime,
    lab,
    categoryPackageId: categoryManifest.id,
    dispose() {
      host.dispose();
      for (const pack of extra) { pack.assetRegistry?.dispose?.(); pack.archive?.dispose?.(); }
    }
  };
}

export function compiledLabPipeline(runtime, entry) {
  const materialized = runtime.materializeAlgorithmPipeline(qualifiedPipelineId(entry.id));
  const compiled = compileAlgorithmPipeline(materialized, {
    registry: runtime.algorithmKernelRegistry,
    adapterRegistry: runtime.algorithmAdapterRegistry,
    resolveKernel: reference => runtime.materializeAlgorithmKernel(reference)
  });
  return { materialized, compiled };
}

// Execution input values: exactly the Gate R bridge values (the canonical
// gameplay route supplies nothing else). Every external binding must be one of
// them; nothing is synthesised here.
export function executionInputValues(entry, bounds, { materialized, compiled }) {
  const bridge = worldgen45GameplayPipelineInputValues(materialized, bounds, compiled);
  for (const binding of entry.externalInputs) {
    if (!bridge[binding.target]) fail("unresolved-required-input", `${entry.id}: Gate R bridge did not supply ${binding.target}`);
  }
  // E2 build-time only: authored typed inputs, built from the execution bounds.
  const authored = Object.fromEntries((entry.authoredInputs || []).map(binding => [binding.target, buildAuthoredInput(binding, bounds)]));
  for (const key of Object.keys(authored)) delete bridge[key];
  return { ...bridge, ...authored };
}

export function executeLabPipeline(runtime, entry, { bounds, seed }, prepared = compiledLabPipeline(runtime, entry)) {
  const cells = bounds.width * bounds.height;
  if (cells > entry.budget.maxOutputCells) fail("budget", `${entry.id}: patch ${cells} cells exceeds maxOutputCells ${entry.budget.maxOutputCells}`);
  const started = process.hrtime.bigint();
  const result = runtime.executeWorldgen45Pipeline(qualifiedPipelineId(entry.id), {
    bounds,
    seed,
    worldSeed: seed,
    algorithmMode: "raw",
    inputValues: executionInputValues(entry, bounds, prepared),
    maxOutputCells: entry.budget.maxOutputCells,
    maxMemoryBytes: entry.budget.maxMemoryBytes
  });
  const elapsedMs = Number(process.hrtime.bigint() - started) / 1e6;
  const output = result.outputs[entry.output.name];
  if (!output || output.type !== entry.output.type) fail("output", `${entry.id}: missing typed output`);
  const outputBytes = output.value.data ? output.value.data.byteLength ?? output.value.data.length : Buffer.byteLength(JSON.stringify(output.value.items || []));
  return { result, output, elapsedMs, outputBytes };
}

// ---------- Raw metrics ----------

export function rasterOf(output) {
  const { bounds, width, height, data } = output.value;
  return { bounds: { ...bounds }, width, height, data: Uint8Array.from(data, value => (Number(value) > 0 ? 1 : 0)) };
}

export const rasterHash = raster => hash({ bounds: raster.bounds, width: raster.width, height: raster.height, data: Array.from(raster.data) });
export const typedOutputHash = output => output.type === "tile-map"
  ? typedTileMapOutputHash(output)
  : (output.value.data
  ? hash({ type: output.type, bounds: output.value.bounds, width: output.value.width, height: output.value.height, data: Array.from(output.value.data) })
  : output.type === "region-set" ? hash({ type: output.type, count: output.value.count, items: output.value.items })
    : hash({ type: output.type, value: output.value }));

// E2 Raw metrics of non-raster outputs (symbol-sequence, feature-set,
// constraint-domain). They describe the typed Raw value itself; any gameplay
// reading comes only from an explicit interpretation + projection.
export const E2_RAW_METRIC_KEYS = Object.freeze({
  "symbol-sequence": ["symbolCount", "distinctSymbols", "maxBracketDepth", "drawShare"],
  "feature-set": ["featureCount", "meanFeatureArea", "coveredShare", "minFeatureSide"],
  "constraint-domain": ["variableCount", "assignedShare", "distinctValues"]
});
export function rawOutputMetrics(output, bounds) {
  const round = value => Number(Number(value).toFixed(4));
  // E3: a categorical-field is not a binary raster (labels / levels are
  // categories, never "open > 0"); its Raw metrics describe the partition.
  if (output.type === "categorical-field") return categoricalMetrics(output);
  if (output.value.data) return rasterMetrics(rasterOf(output));
  if (output.type === "region-set") return regionSetMetrics(output, bounds);
  if (output.type === "symbol-sequence") {
    const symbols = output.value.symbols || [];
    let depth = 0, maxDepth = 0;
    for (const symbol of symbols) { if (symbol === "[") maxDepth = Math.max(maxDepth, ++depth); else if (symbol === "]") depth--; }
    return { symbolCount: symbols.length, distinctSymbols: new Set(symbols).size, maxBracketDepth: maxDepth, drawShare: round(symbols.length ? symbols.filter(symbol => symbol === "F").length / symbols.length : 0) };
  }
  if (output.type === "feature-set") {
    const areas = (output.value.items || []).map(item => item.bounds.width * item.bounds.height);
    return { featureCount: areas.length, meanFeatureArea: round(areas.length ? areas.reduce((sum, value) => sum + value, 0) / areas.length : 0), coveredShare: round(areas.reduce((sum, value) => sum + value, 0) / (bounds.width * bounds.height)), minFeatureSide: Math.min(...(output.value.items || []).map(item => Math.min(item.bounds.width, item.bounds.height))) };
  }
  if (output.type === "constraint-domain") {
    const variables = output.value.variables || [];
    const assigned = (output.value.assignments || []).filter(row => row.value !== undefined);
    return { variableCount: variables.length, assignedShare: round(variables.length ? assigned.length / variables.length : 0), distinctValues: new Set(assigned.map(row => JSON.stringify(row.value))).size };
  }
  return {};
}

// Raw metrics of a region-set output (E1 PL21): regions are reported by the
// host mask-to-regions adapter with bounds and area; shares are relative to
// the execution patch.
export function regionSetMetrics(output, bounds) {
  const items = output.value.items || [];
  const cells = bounds.width * bounds.height;
  const areas = items.map(item => item.area);
  const total = areas.reduce((sum, value) => sum + value, 0);
  const round = value => Number(value.toFixed(4));
  return {
    cells,
    regionCount: items.length,
    largestRegionShare: round(total ? Math.max(...areas) / total : 0),
    meanRegionArea: round(items.length ? total / items.length : 0),
    coveredShare: round(total / cells)
  };
}

// Per-node counts read back from the host execution trace: the item count of
// every typed output (host `cells` usage of that node), e.g. point counts of a
// point producer and the edge count of the graph reaching graph-to-paths.
export function traceCounts(result) {
  return Object.fromEntries(result.trace.map(row => [row.id, { kind: row.kind, outputItems: row.budget.usage.cells, usage: Object.fromEntries(Object.entries(row.budget.usage).filter(([, value]) => value > 0)) }]));
}

// Open = positive cell, the same reading the host raster→MapFragment converter
// applies to tile-map and landmass binary-mask values. Metrics are Raw-only.
export function rasterMetrics(raster) {
  const { width, height, data } = raster;
  const cells = width * height;
  let open = 0, boundary = 0, horizontal = 0, vertical = 0, thin = 0, runs = 0, runCells = 0;
  const at = (x, y) => (x < 0 || y < 0 || x >= width || y >= height ? 0 : data[y * width + x]);
  for (let y = 0; y < height; y++) {
    let inRun = false;
    for (let x = 0; x < width; x++) {
      const value = at(x, y);
      if (value) {
        open++;
        const n = at(x + 1, y) + at(x - 1, y) + at(x, y + 1) + at(x, y - 1);
        if (n <= 2) thin++;
        if (!inRun) { runs++; inRun = true; }
        runCells++;
      } else inRun = false;
      if (x + 1 < width && value !== at(x + 1, y)) { boundary++; horizontal++; }
      if (y + 1 < height && value !== at(x, y + 1)) { boundary++; vertical++; }
    }
  }
  const label = new Int32Array(cells).fill(-1);
  const sizes = [];
  for (let start = 0; start < cells; start++) {
    if (!data[start] || label[start] >= 0) continue;
    const id = sizes.length;
    let size = 0;
    const queue = [start];
    label[start] = id;
    while (queue.length) {
      const index = queue.pop();
      size++;
      const x = index % width, y = Math.floor(index / width);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        const next = ny * width + nx;
        if (data[next] && label[next] < 0) { label[next] = id; queue.push(next); }
      }
    }
    sizes.push(size);
  }
  const round = value => Number(value.toFixed(4));
  return {
    cells,
    openCells: open,
    openRatio: round(open / cells),
    components: sizes.length,
    largestComponentShare: round(open ? Math.max(...sizes) / open : 0),
    boundaryDensity: round(boundary / Math.max(1, (width - 1) * height + width * (height - 1))),
    thinShare: round(open ? thin / open : 0),
    meanRunLength: round(runs ? runCells / runs : 0),
    edgeAnisotropy: round(boundary ? (horizontal - vertical) / boundary : 0)
  };
}

export const METRIC_KEYS = Object.freeze(["openRatio", "components", "largestComponentShare", "boundaryDensity", "thinShare", "meanRunLength", "edgeAnisotropy"]);

export function cellAgreement(left, right) {
  let same = 0, union = 0, intersection = 0;
  for (let index = 0; index < left.data.length; index++) {
    if (left.data[index] === right.data[index]) same++;
    if (left.data[index] || right.data[index]) union++;
    if (left.data[index] && right.data[index]) intersection++;
  }
  return { agreement: Number((same / left.data.length).toFixed(4)), jaccard: Number((union ? intersection / union : 1).toFixed(4)) };
}

// Diagnostic only: the host Playable connectivity-repair adapter applied to a
// Raw mask outside any gameplay route. It is NOT a Playable PASS; it measures
// how much the host's own repair would remove (repair magnitude).
export function repairDiagnostic(output) {
  const mask = output.type === "binary-mask" ? output : createTypedValue("binary-mask", {
    bounds: output.value.bounds, width: output.value.width, height: output.value.height,
    data: Uint8Array.from(output.value.data, value => (Number(value) > 0 ? 1 : 0))
  });
  const before = rasterOf(mask);
  const repaired = executeAlgorithmAdapter("connectivity-repair", { mask }, { adapterRegistry: ADAPTERS, mode: "playable", seed: 1 });
  const after = rasterOf(repaired.outputs.mask);
  let removed = 0, added = 0;
  for (let index = 0; index < before.data.length; index++) {
    if (before.data[index] && !after.data[index]) removed++;
    if (!before.data[index] && after.data[index]) added++;
  }
  const openBefore = before.data.reduce((sum, value) => sum + value, 0);
  return {
    adapter: "connectivity-repair",
    scope: "diagnostic-standalone-adapter; not a Playable route result",
    beforeHash: rasterHash(before),
    afterHash: rasterHash(after),
    openBefore,
    openAfter: openBefore - removed + added,
    cellsRemoved: removed,
    cellsAdded: added,
    magnitude: Number((openBefore ? (removed + added) / openBefore : 0).toFixed(4))
  };
}

// Host types that can satisfy a tile-domain port from inside an MME graph.
export function hostProducersOf(type) {
  const kernels = Object.entries(RESEARCH_ALGORITHM_DEFINITIONS).filter(([, definition]) => Object.values(definition.outputs).some(port => portType(port) === type)).map(([kind]) => kind);
  const adapters = ADAPTERS.list().filter(entry => Object.values(entry.outputs).some(port => portType(port) === type)).map(entry => entry.kind);
  return { kernels: kernels.sort(), adapters: adapters.sort() };
}

// Gate R required-input contract of the compiled lab Pipeline.
export function gateRInputContract(compiled) {
  const contract = worldgen45GameplayPipelineInputContract(compiled);
  return {
    pass: contract.pass,
    bridgeInputs: contract.bridgeInputs.map(row => `${row.nodeId}.${row.name}:${row.type}`),
    missing: contract.missing.map(row => `${row.nodeId}.${row.name}:${row.type}`)
  };
}

export const hostKindCatalog = () => ({ algorithmKinds: WORLDGEN45_ALGORITHM_KINDS.length, adapterKinds: ADAPTER_KINDS.size });

// ---------- canonical route probe ----------

export const ROUTE_PROBE_GEOGRAPHY = "worldgen45-showcase:world-09-river-corridor";
export const ROUTE_PROBE_PATCH = Object.freeze({ x: -16, y: -16, width: 15, height: 15 });
export const ROUTE_PROBE_CONTROL_PIPELINE = `${HOST_KERNEL_PACK}:hybrid-maze-field-ensemble`;

export async function readRouteProbeBaseProfile() {
  const catalog = JSON.parse(await fs.readFile(path.join(ROOT, "authoring/mme/content-catalog.v1.json"), "utf8"));
  return catalog.worlds[0];
}

// One MME authoring row whose only local source is the given Pipeline in one
// bounded patch (the B1/B2 shape). Compiling it runs the real B1 compiler,
// which applies the host B0/Gate W rule for runtime Pipeline sources.
export function routeProbeProfile(baseProfile, pipelineRef) {
  return {
    ...structuredClone(baseProfile),
    status: "AUTHORED",
    worldGeographyRef: ROUTE_PROBE_GEOGRAPHY,
    localSourceBindings: [{
      bindingId: "pipeline-source",
      scope: { bounds: { ...ROUTE_PROBE_PATCH } },
      sourceType: "algorithmPipeline",
      sourceRef: pipelineRef,
      patchPolicy: { collisionAuthority: "geography", maxPatchCells: ROUTE_PROBE_PATCH.width * ROUTE_PROBE_PATCH.height }
    }],
    pipelineBindings: [],
    visualSceneRef: "worldgen-biomes:openland",
    provenance: { ...structuredClone(baseProfile.provenance), definitionHash: null, compiledResourceRefs: [], algorithmRefs: [] }
  };
}

// ---------- evaluation ----------

// Executes every entry on every evaluation fixture × seed through the lab
// runtime. A failed run is recorded as a bounded failure (no retry, no
// fallback Algorithm); it never becomes a pass.
export function evaluatePipelines(lab, library, entries, { order = "declared", fixtures: fixtureOverride = null, trace = false } = {}) {
  const fixtures = fixtureOverride || library.evaluationFixtures.fixtures;
  const seeds = library.evaluationFixtures.seeds;
  const list = order === "reversed" ? [...entries].reverse() : entries;
  const results = new Map();
  for (const entry of list) {
    const prepared = compiledLabPipeline(lab.runtime, entry);
    const runs = [];
    for (const fixture of order === "reversed" ? [...fixtures].reverse() : fixtures) {
      for (const seed of order === "reversed" ? [...seeds].reverse() : seeds) {
        try {
          const run = executeLabPipeline(lab.runtime, entry, { bounds: fixture.bounds, seed }, prepared);
          const raster = run.output.value.data && run.output.type !== "categorical-field" ? rasterOf(run.output) : null;
          runs.push({
            fixture: fixture.id, seed, status: "executed", outputType: run.output.type,
            outputBounds: run.output.value.bounds || { ...fixture.bounds }, rawHash: typedOutputHash(run.output), openHash: raster ? rasterHash(raster) : typedOutputHash(run.output),
            metrics: raster ? rasterMetrics(raster) : rawOutputMetrics(run.output, fixture.bounds), budgetUsage: Object.fromEntries(Object.entries(run.result.budget.usage).filter(([, value]) => value > 0)),
            elapsedMs: Number(run.elapsedMs.toFixed(2)), nodeOrder: run.result.nodeOrder, ...(trace ? { trace: traceCounts(run.result) } : {}), raster, output: run.output
          });
        } catch (error) {
          runs.push({ fixture: fixture.id, seed, status: "bounded-failure", error: String(error.message).slice(0, 240) });
        }
      }
    }
    runs.sort((left, right) => left.fixture.localeCompare(right.fixture) || left.seed - right.seed);
    results.set(entry.id, { entry, prepared, runs });
  }
  return results;
}

export function metricDistance(left, right, scales) {
  let sum = 0;
  for (const key of METRIC_KEYS) sum += ((left[key] - right[key]) / (scales[key] || 1)) ** 2;
  return Math.sqrt(sum / METRIC_KEYS.length);
}

// Pairwise similarity on one fixture: per seed cell agreement / Jaccard of the
// open sets and a scale-normalised Raw metric distance (scale = range of each
// metric across the compared Pipelines).
export function pairwiseSimilarity(results, { fixture, seeds }) {
  const ids = [...results.keys()].sort();
  const scales = {};
  for (const key of METRIC_KEYS) {
    const values = ids.flatMap(id => results.get(id).runs.filter(run => run.fixture === fixture && run.status === "executed").map(run => run.metrics[key]));
    scales[key] = Math.max(1e-9, Math.max(...values) - Math.min(...values));
  }
  const pairs = [];
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
    const perSeed = [];
    for (const seed of seeds) {
      const left = results.get(ids[i]).runs.find(run => run.fixture === fixture && run.seed === seed && run.status === "executed");
      const right = results.get(ids[j]).runs.find(run => run.fixture === fixture && run.seed === seed && run.status === "executed");
      if (!left || !right) { perSeed.push({ seed, status: "not-comparable" }); continue; }
      perSeed.push({ seed, sameRawHash: left.openHash === right.openHash, ...cellAgreement(left.raster, right.raster), metricDistance: Number(metricDistance(left.metrics, right.metrics, scales).toFixed(4)) });
    }
    const measured = perSeed.filter(row => row.status !== "not-comparable");
    const mean = key => Number((measured.reduce((sum, row) => sum + row[key], 0) / Math.max(1, measured.length)).toFixed(4));
    pairs.push({
      pair: `${ids[i]}/${ids[j]}`,
      sameStructureSignature: graphSignature(results.get(ids[i]).entry).structure === graphSignature(results.get(ids[j]).entry).structure,
      identicalOutputs: measured.filter(row => row.sameRawHash).length,
      meanAgreement: mean("agreement"), meanJaccard: mean("jaccard"), meanMetricDistance: mean("metricDistance"),
      minMetricDistance: Number(Math.min(...measured.map(row => row.metricDistance)).toFixed(4)),
      perSeed
    });
  }
  return { fixture, scales, pairs };
}

// Structure signatures of the host research pack's own pipelines, computed
// the same way, so a library entry that is an existing research pipeline is
// visible (those carry hard-coded 8x8 literal inputs and are not used).
export async function researchPipelineSignatures() {
  const catalog = JSON.parse(await fs.readFile(path.join(ROOT, "mods", HOST_KERNEL_PACK, "algorithms", "pipelines", "catalog.json"), "utf8"));
  const kernelKinds = new Map(JSON.parse(await fs.readFile(path.join(ROOT, "mods", HOST_KERNEL_PACK, "algorithms", "kernels", "catalog.json"), "utf8")).map(row => [row.id, row.kind]));
  const presets = JSON.parse(await fs.readFile(path.join(ROOT, "mods", HOST_KERNEL_PACK, "algorithms", "kernels", "presets.json"), "utf8"));
  for (const row of presets) kernelKinds.set(row.id, row.kind);
  return catalog.map(pipeline => {
    const [outputName, output] = Object.entries(pipeline.outputs)[0];
    const pseudo = {
      nodes: pipeline.nodes.map(node => (node.kernel ? { id: node.id, kernel: kernelKinds.get(node.kernel.split(":").at(-1)) } : { id: node.id, adapter: node.adapter })),
      edges: (pipeline.edges || []).map(edge => ({ from: `${edge.from.node}.${edge.from.port}`, to: `${edge.to.node}.${edge.to.port}` })),
      output: { name: outputName, node: output.node, port: output.port, type: output.type }
    };
    const literalInputs = pipeline.nodes.flatMap(node => Object.entries(node.inputs || {}).map(([port, value]) => ({ node: node.id, port, type: value.type, bounds: value.value?.bounds || value.value })));
    return { id: `${HOST_KERNEL_PACK}:${pipeline.id}`, structure: Object.keys(pipeline.outputs).length === 1 ? graphSignature(pseudo).structure : null, literalInputs };
  });
}

// Reproduces the host paths-to-mask behaviour on one straight 5-cell path
// from (x0+1, y0+1) to (x0+5, y0+1) inside a 8x4 patch at origin (x0, y0).
export function pathsToMaskProbe(origin) {
  const bounds = { x: origin.x, y: origin.y, width: 8, height: 4 };
  const from = { x: bounds.x + 1, y: bounds.y + 1 }, to = { x: bounds.x + 5, y: bounds.y + 1 };
  const result = executeAlgorithmAdapter("paths-to-mask", {
    paths: createTypedValue("path-set", { items: [{ id: "probe", points: [from, to] }], count: 1 }),
    bounds: createTypedValue("region-bounds", bounds)
  }, { adapterRegistry: ADAPTERS, seed: 1 });
  const data = Array.from(result.outputs.mask.value.data);
  const marked = data.flatMap((value, index) => (value ? [{ x: bounds.x + index % bounds.width, y: bounds.y + Math.floor(index / bounds.width) }] : []));
  const expectedSegment = Array.from({ length: 5 }, (_, step) => ({ x: from.x + step, y: from.y }));
  const key = point => `${point.x},${point.y}`;
  const markedKeys = new Set(marked.map(key));
  return {
    bounds,
    path: [from, to],
    markedCells: marked,
    expectedSegmentCells: expectedSegment.length,
    segmentCellsMarked: expectedSegment.filter(point => markedKeys.has(key(point))).length,
    endpointsMarkedAtWorldPosition: [from, to].filter(point => markedKeys.has(key(point))).length
  };
}
