import { WORLDGEN45_ALGORITHM_KINDS } from "../mods3/constants.js";
import { createBudgetTracker, createExecutionContext, createExecutionRng, mergeExecutionBudgets, resolveExecutionGenerationIdentityVersion } from "./execution-context.js";
import { canonicalizeKernelParams, effectiveKernelRequiredHalo, mergeKernelParams, resolveAndMergeKernelDefinition } from "./algorithm-kernel-registry.js";
import {
  assertTypedValue,
  cloneTypedValue,
  estimateValueItems,
  isTypedValue,
  snapshotValue
} from "./types.js";

function isPlainObject(value) {
  if (!value || typeof value !== "object") return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function normalizeInputs(inputs, definition, path = "$inputs") {
  if (inputs === undefined) inputs = {};
  if (!isPlainObject(inputs)) throw new Error(`${path}はport mapが必要です`);
  const normalized = {};
  for (const key of Object.keys(inputs)) {
    if (!definition.inputs[key]) throw new Error(`${path}.${key}は未定義のinput portです`);
    normalized[key] = cloneTypedValue(inputs[key], { path: `${path}.${key}` });
  }
  for (const [key, port] of Object.entries(definition.inputs)) {
    if (normalized[key] === undefined && port.required) throw new Error(`${path}.${key}は必須inputです`);
    if (normalized[key] !== undefined) assertTypedValue(normalized[key], port.type, { path: `${path}.${key}`, maxItems: port.maxItems });
  }
  return Object.freeze(normalized);
}

function normalizeOutputs(rawOutputs, definition, { maxOutputCells, path = "$outputs" } = {}) {
  if (!isPlainObject(rawOutputs)) throw new Error(`${path}はport mapを返す必要があります`);
  const normalized = {};
  for (const key of Object.keys(rawOutputs)) {
    if (!definition.outputs[key]) throw new Error(`${path}.${key}は未定義のoutput portです`);
    const port = definition.outputs[key];
    const value = rawOutputs[key];
    if (!isTypedValue(value)) throw new Error(`${path}.${key}は{type,value}形式のtyped valueが必要です`);
    const copy = cloneTypedValue(value, { path: `${path}.${key}` });
    assertTypedValue(copy, port.type, { path: `${path}.${key}`, maxItems: port.maxItems });
    const cells = estimateValueItems(copy);
    if (cells > maxOutputCells) throw new Error(`${path}.${key}の出力セル数が上限を超えています: ${cells} > ${maxOutputCells}`);
    normalized[key] = copy;
  }
  for (const [key, port] of Object.entries(definition.outputs)) if (port.required && normalized[key] === undefined) {
    throw new Error(`${path}.${key}は必須outputです`);
  }
  return Object.freeze(normalized);
}

export function executeAlgorithmKernel(kernel, inputs = {}, options = {}) {
  resolveExecutionGenerationIdentityVersion(options);
  const registry = options.registry;
  const { definition, entry } = resolveAndMergeKernelDefinition(kernel, {
    registry,
    resolveKernel: options.resolveKernel,
    path: "$kernel"
  });
  if (!WORLDGEN45_ALGORITHM_KINDS.includes(definition.kind)) throw new Error(`未登録Algorithm kindです: ${definition.kind}`);
  const context = options.context && options.context.mode
    ? options.context
    : createExecutionContext({
      ...options,
      pipelineId: options.pipelineId || "",
      nodeId: options.nodeId || definition.id || definition.kind,
      definitionHash: options.definitionHash || "",
      budget: mergeExecutionBudgets(options.budget, definition.budget),
      maxOutputCells: Math.min(options.maxOutputCells || Number.MAX_SAFE_INTEGER, definition.maxOutputCells)
    });
  if (context.mode === "raw" && definition.raw !== true) throw new Error(`Algorithm kernel ${definition.kind}はRawを提供しません`);
  if (context.mode === "playable" && definition.playable !== true) throw new Error(`Algorithm kernel ${definition.kind}はPlayable variantを提供しません`);
  const normalizedInputs = normalizeInputs(inputs, definition);
  const literalInputs = options.literalInputs === undefined ? {} : snapshotValue(options.literalInputs, "$literalInputs");
  const callerParams = canonicalizeKernelParams(definition.kind, options.params);
  const params = snapshotValue(mergeKernelParams(definition.params, callerParams), "$params");
  const requiredHalo = effectiveKernelRequiredHalo(definition, params);
  const tracker = options.budgetTracker || createBudgetTracker(context.budget, definition.budget);
  const invocation = Object.freeze({
    definition,
    inputs: normalizedInputs,
    literalInputs,
    params,
    context,
    mode: context.mode,
    backend: context.backend,
    random: createExecutionRng(context, definition.id || definition.kind),
    budget: tracker,
    requiredHalo,
    maxMemoryBytes: Math.min(context.maxMemoryBytes, definition.maxMemoryBytes),
    maxOutputCells: Math.min(context.maxOutputCells, definition.maxOutputCells)
  });
  let rawOutputs;
  try {
    rawOutputs = entry.execute(invocation);
  } catch (error) {
    throw new Error(`Algorithm kernel ${definition.kind}の実行に失敗しました: ${error?.message || String(error)}`, { cause: error });
  }
  if (rawOutputs && typeof rawOutputs === "object" && typeof rawOutputs.then === "function") throw new Error("Algorithm kernelは同期実行だけを許可します");
  const outputs = normalizeOutputs(rawOutputs, definition, { maxOutputCells: invocation.maxOutputCells });
  for (const value of Object.values(outputs)) tracker.consume("cells", estimateValueItems(value));
  return Object.freeze({
    kind: definition.kind,
    id: definition.id || definition.kind,
    mode: context.mode,
    requiredHalo,
    outputs,
    budget: tracker.snapshot()
  });
}

export const runAlgorithmKernel = executeAlgorithmKernel;
export const executeKernel = executeAlgorithmKernel;
