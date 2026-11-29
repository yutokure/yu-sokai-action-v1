import { MOD3_LIMITS } from "../mods3/constants.js";
import { normalizePipelineRuntimeEnvelope, effectivePipelineRuntimeEnvelope, retainedPipelineRasterBytes } from './pipeline-runtime-envelope.js';
import { verifyPipelineExecutionPlan } from './pipeline-execution-contract.js';
import { derivePipelineWorkPlan, validatePipelineWorkBounds, validatePipelineWorkInputs, validatePipelineWorkOutputs } from './pipeline-work-contract.js';
import { BUDGET_KEYS, createBudgetTracker, createExecutionContext, deriveNodeExecutionContext, mergeExecutionBudgets, resolveExecutionGenerationIdentityVersion } from "./execution-context.js";
import { executeAlgorithmAdapter, createDefaultAlgorithmAdapterRegistry } from "./algorithm-adapters.js";
import { executeAlgorithmKernel } from "./algorithm-kernel-runtime.js";
import { canonicalizeKernelParams, effectiveKernelRequiredHalo, mergeKernelParams, resolveAndMergeKernelDefinition } from "./algorithm-kernel-registry.js";
import {
  assertCompatibleValueTypes,
  assertTypedValue,
  cloneTypedValue,
  estimateValueItems,
  isTypedValue,
  normalizePortDefinition,
  normalizePortMap,
  snapshotValue
} from "./types.js";

function isPlainObject(value) {
  if (!value || typeof value !== "object") return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function endpoint(value, path) {
  if (!isPlainObject(value) || typeof value.node !== "string" || typeof value.port !== "string") throw new Error(`${path}は{node,port}形式が必要です`);
  nodeId(value.node, `${path}.node`);
  if (!/^[a-z0-9][a-z0-9_-]{0,63}$/.test(value.port)) throw new Error(`${path}.portは安全なport名が必要です`);
  return Object.freeze({ node: value.node, port: value.port });
}

function nodeId(value, path) {
  if (typeof value !== "string" || !/^[a-z0-9][a-z0-9_-]{0,63}$/.test(value)) throw new Error(`${path}は安全なnode IDが必要です`);
  return value;
}

function resolveKernelDefinition(reference, { registry, resolveKernel }, path) {
  return resolveAndMergeKernelDefinition(reference, { registry, resolveKernel, path });
}

function resolveAdapterDefinition(kind, registry, path) {
  const entry = registry.resolve(kind, { required: true });
  return Object.freeze({ ...entry.definition });
}

function normalizeOutputDefinitions(outputs, path) {
  if (!isPlainObject(outputs) || !Object.keys(outputs).length) throw new Error(`${path}には1件以上のoutputが必要です`);
  const normalized = {};
  for (const name of Object.keys(outputs).sort()) {
    const value = outputs[name];
    if (!isPlainObject(value)) throw new Error(`${path}.${name}には実行endpointが必要です`);
    const allowed = new Set(["node", "port", "type", "maxItems"]);
    for (const key of Object.keys(value)) if (!allowed.has(key)) throw new Error(`${path}.${name}.${key}は未対応のoutputフィールドです`);
    const outputEndpoint = endpoint(value, `${path}.${name}`);
    if (!Object.prototype.hasOwnProperty.call(value, "type")) {
      // Gate B accepted endpoint-only output declarations.  The compiler
      // fills the expected type from the endpoint so that this legacy shape
      // remains executable and cannot reach the executor as a port-only form.
      normalized[name] = Object.freeze({ endpoint: outputEndpoint });
      continue;
    }
    const port = normalizePortDefinition({
      type: value.type,
      ...(value.maxItems === undefined ? {} : { maxItems: value.maxItems })
    }, { path: `${path}.${name}` });
    normalized[name] = Object.freeze({ endpoint: outputEndpoint, port });
  }
  return Object.freeze(normalized);
}

function normalizeNodeLiteralInputs(value, definition, path) {
  if (value === undefined) return Object.freeze({});
  if (!isPlainObject(value)) throw new Error(`${path}はobjectが必要です`);
  const normalized = {};
  for (const [inputName, literal] of Object.entries(value)) {
    const port = definition.inputs[inputName];
    if (!port) throw new Error(`${path}.${inputName}はcontractにないportです`);
    if (!isTypedValue(literal)) throw new Error(`${path}.${inputName}は{type,value}形式のtyped valueが必要です`);
    const copy = cloneTypedValue(literal, { path: `${path}.${inputName}` });
    assertTypedValue(copy, port.type, { path: `${path}.${inputName}`, maxItems: port.maxItems });
    normalized[inputName] = copy;
  }
  return Object.freeze(normalized);
}

function finalizeOutputDefinitions(outputDefinitions, nodeMap, path = "$pipeline.outputs") {
  const normalized = {};
  for (const [name, output] of Object.entries(outputDefinitions)) {
    const target = nodeMap.get(output.endpoint.node);
    if (!target) throw new Error(`${path}.${name}が存在しないnodeを参照しています: ${output.endpoint.node}`);
    const sourcePort = target.definition.outputs[output.endpoint.port];
    if (!sourcePort) throw new Error(`${path}.${name}のoutput portが未定義です: ${output.endpoint.node}.${output.endpoint.port}`);
    if (output.port) {
      assertCompatibleValueTypes(output.port.type, sourcePort.type, `${path}.${name}`);
      if (output.port.maxItems !== undefined && sourcePort.maxItems !== undefined && output.port.maxItems > sourcePort.maxItems) {
        throw new Error(`${path}.${name}.maxItemsはsource port上限を拡張できません`);
      }
    }
    const maxItems = output.port?.maxItems === undefined
      ? sourcePort.maxItems
      : sourcePort.maxItems === undefined ? output.port.maxItems : Math.min(output.port.maxItems, sourcePort.maxItems);
    normalized[name] = Object.freeze({
      endpoint: output.endpoint,
      port: normalizePortDefinition({ type: sourcePort.type, required: true, ...(maxItems === undefined ? {} : { maxItems: maxItems }) }, { path: `${path}.${name}` })
    });
  }
  return Object.freeze(normalized);
}

function longestPathDepth(nodes, edges) {
  const incoming = new Map(nodes.map(node => [node.id, []]));
  for (const edge of edges) incoming.get(edge.to.node).push(edge.from.node);
  const depth = new Map();
  const visit = nodeId => {
    if (depth.has(nodeId)) return depth.get(nodeId);
    const parents = incoming.get(nodeId) || [];
    const result = parents.length ? 1 + Math.max(...parents.slice().sort().map(visit)) : 1;
    depth.set(nodeId, result);
    return result;
  };
  return Math.max(...nodes.map(node => visit(node.id)));
}

function compileOrder(nodes, edges) {
  const nodeMap = new Map(nodes.map(node => [node.id, node]));
  const indegree = new Map(nodes.map(node => [node.id, 0]));
  const outgoing = new Map(nodes.map(node => [node.id, []]));
  const seenEdges = new Set();
  for (const edge of edges) {
    const key = `${edge.from.node}.${edge.from.port}->${edge.to.node}.${edge.to.port}`;
    if (seenEdges.has(key)) throw new Error(`pipeline edgeが重複しています: ${key}`);
    seenEdges.add(key);
    indegree.set(edge.to.node, indegree.get(edge.to.node) + 1);
    outgoing.get(edge.from.node).push(edge.to.node);
  }
  const ready = [...nodes.filter(node => indegree.get(node.id) === 0).map(node => node.id)].sort();
  const order = [];
  while (ready.length) {
    const id = ready.shift();
    order.push(nodeMap.get(id));
    for (const target of outgoing.get(id).slice().sort()) {
      indegree.set(target, indegree.get(target) - 1);
      if (indegree.get(target) === 0) {
        ready.push(target);
        ready.sort();
      }
    }
  }
  if (order.length !== nodes.length) throw new Error("algorithmPipelineにcycleがあります");
  return Object.freeze(order);
}

function composedRequiredHalo(nodes, edges, order) {
  const incoming = new Map(nodes.map(node => [node.id, []]));
  for (const edge of edges) incoming.get(edge.to.node).push(edge.from.node);
  const accumulated = new Map();
  for (const node of order) {
    const upstream = Math.max(0, ...(incoming.get(node.id) || []).map(parent => accumulated.get(parent) || 0));
    accumulated.set(node.id, upstream + (node.requiredHalo || 0));
  }
  return Math.max(0, ...accumulated.values());
}

export function composeCanonicalStrategy(nodes = []) {
  const strategies = nodes.map(node => node?.definition?.canonicalStrategy);
  if (!strategies.length) return "finite-single-window";
  if (strategies.some(strategy => (
    strategy === undefined
    || strategy === null
    || strategy === "finite-single-window"
    || strategy === "global-coordinate"
  ))) return "finite-single-window";
  if (strategies.every(strategy => strategy === "canonical-window")) return "canonical-window";
  // An unknown or future mixed strategy must not weaken materialization safety.
  return "finite-single-window";
}

export function compileAlgorithmPipeline(pipeline, options = {}) {
  if (!isPlainObject(pipeline)) throw new Error("algorithmPipeline definitionが必要です");
  const registry = options.registry;
  if (!registry) throw new Error("AlgorithmKernelRegistryが必要です");
  const adapterRegistry = options.adapterRegistry || createDefaultAlgorithmAdapterRegistry();
  const pipelineInputs = normalizePortMap(pipeline.inputs || {}, { path: "$pipeline.inputs" });
  const outputDefinitions = normalizeOutputDefinitions(pipeline.outputs, "$pipeline.outputs");
  if (!Array.isArray(pipeline.nodes) || pipeline.nodes.length < 1 || pipeline.nodes.length > MOD3_LIMITS.worldgen45.pipelineNodes) throw new Error(`pipeline nodeは1〜${MOD3_LIMITS.worldgen45.pipelineNodes}件です`);
  const ids = new Set();
  const nodes = [];
  for (const [index, rawNode] of pipeline.nodes.entries()) {
    const path = `$pipeline.nodes[${index}]`;
    if (!isPlainObject(rawNode)) throw new Error(`${path}はobjectが必要です`);
    const id = nodeId(rawNode.id, `${path}.id`);
    if (ids.has(id)) throw new Error(`pipeline node IDが重複しています: ${id}`);
    ids.add(id);
    const hasKernel = rawNode.kernel !== undefined;
    const hasAdapter = rawNode.adapter !== undefined;
    if (hasKernel === hasAdapter) throw new Error(`${path}にはkernelまたはadapterの片方が必要です`);
    const kind = hasKernel ? "kernel" : "adapter";
    const resolved = hasKernel
      ? resolveKernelDefinition(rawNode.kernel, { registry, resolveKernel: options.resolveKernel }, `${path}.kernel`)
      : resolveAdapterDefinition(rawNode.adapter, adapterRegistry, `${path}.adapter`);
    const definition = hasKernel ? resolved.definition : resolved;
    const literalInputs = normalizeNodeLiteralInputs(rawNode.inputs, definition, `${path}.inputs`);
    const rawParams = rawNode.params === undefined ? {} : snapshotValue(rawNode.params, `${path}.params`);
    const params = hasKernel
      ? snapshotValue(canonicalizeKernelParams(definition.kind, rawParams), `${path}.params`)
      : rawParams;
    const requiredHalo = hasKernel
      ? effectiveKernelRequiredHalo(definition, mergeKernelParams(definition.params, params))
      : Number.isInteger(definition.requiredHalo) ? definition.requiredHalo : 0;
    nodes.push(Object.freeze({ id, kind, reference: hasKernel ? rawNode.kernel : rawNode.adapter, definition, literalInputs, params, requiredHalo }));
  }
  const nodeMap = new Map(nodes.map(node => [node.id, node]));
  const incoming = new Map(nodes.map(node => [node.id, new Map()]));
  const edgeList = pipeline.edges === undefined ? [] : pipeline.edges;
  if (!Array.isArray(edgeList) || edgeList.length > MOD3_LIMITS.worldgen45.pipelineEdges) throw new Error(`pipeline edgeは${MOD3_LIMITS.worldgen45.pipelineEdges}件以下です`);
  const edges = [];
  for (const [index, rawEdge] of edgeList.entries()) {
    const from = endpoint(rawEdge?.from, `$pipeline.edges[${index}].from`);
    const to = endpoint(rawEdge?.to, `$pipeline.edges[${index}].to`);
    const sourceNode = nodeMap.get(from.node), targetNode = nodeMap.get(to.node);
    if (!sourceNode || !targetNode) throw new Error(`pipeline edgeが存在しないnodeを参照しています: ${from.node} -> ${to.node}`);
    const sourcePort = sourceNode.definition.outputs[from.port], targetPort = targetNode.definition.inputs[to.port];
    if (!sourcePort) throw new Error(`pipeline source portが未定義です: ${from.node}.${from.port}`);
    if (!targetPort) throw new Error(`pipeline target portが未定義です: ${to.node}.${to.port}`);
    assertCompatibleValueTypes(targetPort.type, sourcePort.type, `$pipeline.edges[${index}]`);
    if (incoming.get(to.node).has(to.port)) throw new Error(`pipeline input portへのedgeが重複しています: ${to.node}.${to.port}`);
    incoming.get(to.node).set(to.port, from);
    edges.push(Object.freeze({ from, to }));
  }
  for (const node of nodes) {
    for (const port of Object.keys(node.literalInputs)) {
      if (incoming.get(node.id).has(port)) throw new Error(`pipeline input portへのliteralとedgeが重複しています: ${node.id}.${port}`);
    }
  }
  const order = compileOrder(nodes, edges);
  if (Object.keys(outputDefinitions).length > MOD3_LIMITS.worldgen45.pipelineOutputs) {
    throw new Error(`algorithmPipeline outputは${MOD3_LIMITS.worldgen45.pipelineOutputs}件以下です`);
  }
  const finalizedOutputs = finalizeOutputDefinitions(outputDefinitions, nodeMap);
  const depth = longestPathDepth(nodes, edges);
  const requiredHalo = composedRequiredHalo(nodes, edges, order);
  const canonicalStrategy = composeCanonicalStrategy(nodes);
  if (depth > MOD3_LIMITS.worldgen45.pipelineDepth) {
    throw new Error(`algorithmPipeline depthが上限を超えています: ${depth} > ${MOD3_LIMITS.worldgen45.pipelineDepth}`);
  }
  const immutableIncoming = Object.freeze(Object.fromEntries([...incoming].map(([id, ports]) => [
    id,
    Object.freeze([...ports].map(([port, source]) => Object.freeze({ port, source })))
  ])));
  const compiled = {
    id: String(pipeline.id || "pipeline"),
    inputs: pipelineInputs,
    outputs: finalizedOutputs,
    nodes: Object.freeze(nodes),
    edges: Object.freeze(edges),
    incoming: immutableIncoming,
    order,
    depth,
    requiredHalo,
    canonicalStrategy,
    budget: mergeExecutionBudgets(pipeline.budget),
    ...(pipeline.runtimeEnvelope === undefined ? {} : { runtimeEnvelope: normalizePipelineRuntimeEnvelope(pipeline.runtimeEnvelope) }),
    definitionHash: String(pipeline.definitionHash || "")
  };
  return Object.freeze(compiled);
}

function resolveInputValues(compiled, node, produced, inputValues) {
  const inputs = {};
  const incoming = compiled.incoming[node.id] || [];
  for (const { port, source } of incoming) {
    const value = produced.get(source.node)?.[source.port];
    if (value === undefined) throw new Error(`node ${node.id}のinputがsource outputを待機しています: ${source.node}.${source.port}`);
    inputs[port] = value;
  }
  for (const [port, value] of Object.entries(node.literalInputs)) {
    if (inputValues[`${node.id}.${port}`] !== undefined || (compiled.inputs[port] && inputValues[port] !== undefined)) {
      throw new Error(`pipeline inputが重複しています: ${node.id}.${port}`);
    }
    inputs[port] = cloneTypedValue(value, { path: `$pipeline.nodes.${node.id}.inputs.${port}` });
  }
  for (const [port, definition] of Object.entries(node.definition.inputs)) {
    if (inputs[port] !== undefined) continue;
    const specific = inputValues[`${node.id}.${port}`];
    const shared = compiled.inputs[port] ? inputValues[port] : undefined;
    if (specific !== undefined) {
      inputs[port] = cloneTypedValue(specific, { path: `$inputValues.${node.id}.${port}` });
      assertTypedValue(inputs[port], definition.type, { path: `$inputValues.${node.id}.${port}`, maxItems: definition.maxItems });
    } else if (shared !== undefined) {
      inputs[port] = cloneTypedValue(shared, { path: `$inputValues.${port}` });
      assertTypedValue(inputs[port], definition.type, { path: `$inputValues.${port}`, maxItems: definition.maxItems });
    }
    else if (definition.required) throw new Error(`node ${node.id}の必須inputがありません: ${port}`);
  }
  return Object.freeze(inputs);
}

export function executeAlgorithmPipeline(pipeline, options = {}) {
  const generationIdentityVersion = resolveExecutionGenerationIdentityVersion(options);
  const adapterRegistry = options.adapterRegistry || createDefaultAlgorithmAdapterRegistry();
  const compiled = pipeline?.order && pipeline?.incoming ? pipeline : compileAlgorithmPipeline(pipeline, { ...options, adapterRegistry });
  const envelope = effectivePipelineRuntimeEnvelope(compiled.runtimeEnvelope, options);
  const inputValues = options.inputValues || {};
  const workPlan = options.workContract ? derivePipelineWorkPlan(compiled, options.workContract, { hostBudget: options.hostBudget,
    generationIdentityVersion }) : null;
  if (workPlan) validatePipelineWorkBounds(workPlan, options.context?.bounds ?? options.bounds);
  if (!isPlainObject(inputValues)) throw new Error("inputValuesはobjectが必要です");
  for (const [name, value] of Object.entries(inputValues)) {
    const pipelineName = name.includes(".") ? name.slice(name.indexOf(".") + 1) : name;
    if (!compiled.inputs[pipelineName] && !name.includes(".")) throw new Error(`未定義のpipeline inputです: ${name}`);
    if (name.includes(".")) {
      const [inputNode, inputPort] = name.split(".");
      const target = compiled.nodes.find(node => node.id === inputNode);
      if (!target || !target.definition.inputs[inputPort]) throw new Error(`未定義のnode inputです: ${name}`);
      if (!isTypedValue(value)) throw new Error(`node inputはtyped valueが必要です: ${name}`);
    }
  }
  const context = options.context?.mode
    ? options.context
    : createExecutionContext({
      ...options,
      ...(envelope || {}),
      pipelineId: compiled.id,
      definitionHash: options.definitionHash || compiled.definitionHash,
      budget: mergeExecutionBudgets(compiled.budget, options.budget),
      algorithmMode: options.algorithmMode || options.mode || "raw"
    });
  if (envelope) {
    if (options.context?.mode && context.canonicalIdentity !== createExecutionContext(context).canonicalIdentity) throw new TypeError('Pipeline supplied Context canonical identity is forged');
    if (context.maxMemoryBytes !== envelope.maxMemoryBytes || context.maxOutputCells !== envelope.maxOutputCells) throw new TypeError('Pipeline Context contradicts the requested effective envelope');
    if (context.bounds.width * context.bounds.height > context.maxOutputCells) throw new RangeError('Pipeline input area exceeds runtime envelope maxOutputCells');
  }
  const tracker = options.budgetTracker || createBudgetTracker(compiled.budget, context.budget);
  const executionPlan = options.executionPlan ? verifyPipelineExecutionPlan(compiled, options.executionPlan) : null;
  const produced = new Map();
  const trace = [];
  for (const node of compiled.order) {
    tracker.consume("nodes");
    const inputs = resolveInputValues(compiled, node, produced, inputValues);
    if (workPlan) validatePipelineWorkInputs(workPlan, inputs);
    const nodeContext = deriveNodeExecutionContext(context, node.id, {
      ...(envelope ? { maxMemoryBytes: context.maxMemoryBytes - retainedPipelineRasterBytes(produced.values()) } : {}),
      definitionHash: typeof options.nodeDefinitionHash === 'function' ? options.nodeDefinitionHash(node, context)
        : node.definition.definitionHash || context.definitionHash,
      budget: node.definition.budget,
      ...(executionPlan ? { algorithmMode: executionPlan.nodes.find(row => row.id === node.id).mode }
        : typeof options.nodeAlgorithmMode === "function"
        ? { algorithmMode: options.nodeAlgorithmMode(node, context) }
        : {})
    });
    const result = node.kind === "kernel"
      ? executeAlgorithmKernel(node.definition, inputs, {
        ...options,
        registry: options.registry,
        resolveKernel: options.resolveKernel,
        context: nodeContext,
        budgetTracker: createBudgetTracker(node.definition.budget),
        literalInputs: node.literalInputs,
        params: node.params,
        maxOutputCells: node.definition.maxOutputCells
      })
      : executeAlgorithmAdapter(node.definition, inputs, {
        ...options,
        adapterRegistry,
        context: nodeContext,
        budgetTracker: createBudgetTracker(node.definition.budget),
        params: node.params
      });
    if (workPlan) validatePipelineWorkOutputs(workPlan, node.id, result.outputs);
    for (const key of BUDGET_KEYS) if (key !== "nodes" && result.budget.usage[key] > 0) tracker.consume(key, result.budget.usage[key]);
    produced.set(node.id, result.outputs);
    if (envelope) {
      if (node.definition.kind === 'drunkards-walk' && result.outputs.mask?.value?.termination !== 'target-reached') throw new RangeError('Bounded Pipeline Raw walk did not reach its requested fill target');
      for (const value of Object.values(result.outputs)) {
        if (estimateValueItems(value) > context.maxOutputCells) throw new RangeError('Pipeline node output exceeds runtime envelope maxOutputCells');
      }
      if (retainedPipelineRasterBytes(produced.values()) > context.maxMemoryBytes) throw new RangeError('Pipeline retained raster memory exceeds runtime envelope');
    }
    trace.push(Object.freeze({ id: node.id, kind: node.kind === "kernel" ? node.definition.kind : node.definition.kind, mode: nodeContext.mode, requiredHalo: node.requiredHalo, budget: result.budget }));
  }
  const outputs = {};
  for (const [name, definition] of Object.entries(compiled.outputs)) {
    if (!definition.endpoint) throw new Error(`pipeline output ${name}には実行endpointが必要です`);
    const value = produced.get(definition.endpoint.node)?.[definition.endpoint.port];
    if (!value) throw new Error(`pipeline outputが生成されませんでした: ${name}`);
    if (definition.port) assertTypedValue(value, definition.port.type, { path: `$pipeline.outputs.${name}`, maxItems: definition.port.maxItems });
    outputs[name] = cloneTypedValue(value, { path: `$pipeline.outputs.${name}` });
  }
  if (envelope && retainedPipelineRasterBytes([...produced.values(), outputs]) > context.maxMemoryBytes) throw new RangeError('Pipeline retained outputs and final copy exceed runtime envelope');
  return Object.freeze({
    id: compiled.id,
    mode: context.mode,
    backend: context.backend,
    canonicalStrategy: compiled.canonicalStrategy,
    outputs: Object.freeze(outputs),
    nodeOrder: Object.freeze(compiled.order.map(node => node.id)),
    trace: Object.freeze(trace),
    ...(executionPlan ? { executionPlan } : {}),
    ...(workPlan ? { workPlan } : {}),
    budget: tracker.snapshot(),
    context
  });
}

export const validateAlgorithmPipeline = compileAlgorithmPipeline;
export const executePipeline = executeAlgorithmPipeline;
