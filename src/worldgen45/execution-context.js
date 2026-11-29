import { MOD3_LIMITS } from "../mods3/constants.js";
import { combineSeed, createDeterministicRng, stableStringify } from "../mods3/hash.js";
import { snapshotValue } from "./types.js";

export const EXECUTION_MODES = Object.freeze(["raw", "playable"]);
export const BACKENDS = Object.freeze(["fixed", "chunked"]);
export function validateExecutionGenerationIdentityVersion(version) {
  if (version !== undefined && !['mme-generation-v1', 'mme-generation-v2'].includes(version)) throw new TypeError('Unsupported generationIdentityVersion');
  return version;
}

export function resolveExecutionGenerationIdentityVersion(options = {}) {
  const requested = validateExecutionGenerationIdentityVersion(options.generationIdentityVersion);
  const supplied = validateExecutionGenerationIdentityVersion(options.context?.generationIdentityVersion);
  if (options.context?.mode && requested !== undefined && (supplied ?? 'mme-generation-v1') !== requested) {
    throw new TypeError('Execution context and generation ABI disagree');
  }
  return options.context?.mode ? supplied ?? requested : requested;
}
export const BUDGET_KEYS = Object.freeze([
  "iterations", "steps", "nodes", "backtracks", "evaluations", "candidates", "decisions", "grounding", "generations", "archive", "cells"
]);

export const MAX_EXECUTION_COORDINATE = 1_000_000_000;
const MAX_BOUNDS_DIMENSION = MOD3_LIMITS.worldgen45.boundsDimension;

function finiteInteger(value, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.floor(number) : fallback;
}

function uint32(value, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) ? (Math.floor(number) >>> 0) : (fallback >>> 0);
}

export function normalizeExecutionBounds(bounds = { x: 0, y: 0, width: 1, height: 1 }, path = "$bounds") {
  const result = {
    x: finiteInteger(bounds?.x),
    y: finiteInteger(bounds?.y),
    width: finiteInteger(bounds?.width),
    height: finiteInteger(bounds?.height)
  };
  if (result.x < -MAX_EXECUTION_COORDINATE || result.x > MAX_EXECUTION_COORDINATE
      || result.y < -MAX_EXECUTION_COORDINATE || result.y > MAX_EXECUTION_COORDINATE) {
    throw new Error(`${path}の座標が範囲外です`);
  }
  if (result.width < 1 || result.height < 1 || result.width > MAX_BOUNDS_DIMENSION || result.height > MAX_BOUNDS_DIMENSION) {
    throw new Error(`${path}の幅・高さが範囲外です`);
  }
  if (result.width * result.height > MOD3_LIMITS.worldgen45.maxOutputCells) {
    throw new Error(`${path}は${MOD3_LIMITS.worldgen45.maxOutputCells}セル以下にしてください`);
  }
  return Object.freeze(result);
}

export function normalizeExecutionBudget(budget = {}, path = "$budget") {
  if (budget === undefined || budget === null) return Object.freeze({});
  if (!budget || typeof budget !== "object" || Array.isArray(budget)) throw new Error(`${path}はbudget objectが必要です`);
  const result = {};
  for (const key of Object.keys(budget).sort()) {
    if (!BUDGET_KEYS.includes(key)) throw new Error(`${path}.${key}は未対応のbudgetです`);
    const value = Number(budget[key]);
    if (!Number.isInteger(value) || value < 1 || value > MOD3_LIMITS.worldgen45.budgetValue) {
      throw new Error(`${path}.${key}は1〜${MOD3_LIMITS.worldgen45.budgetValue}の整数が必要です`);
    }
    result[key] = value;
  }
  return Object.freeze(result);
}

export function mergeExecutionBudgets(...budgets) {
  const merged = {};
  for (const budget of budgets) {
    const normalized = normalizeExecutionBudget(budget);
    for (const [key, value] of Object.entries(normalized)) {
      if (merged[key] === undefined) merged[key] = value;
      else merged[key] = Math.min(merged[key], value);
    }
  }
  return Object.freeze(merged);
}

function normalizeMode(options) {
  const candidate = options.algorithmMode ?? options.executionMode ?? (EXECUTION_MODES.includes(options.mode) ? options.mode : "raw");
  if (!EXECUTION_MODES.includes(candidate)) throw new Error(`execution modeが不正です: ${String(candidate)}`);
  return candidate;
}

function normalizeBackend(options) {
  const candidate = options.backend ?? options.backendMode ?? (BACKENDS.includes(options.mode) ? options.mode : "fixed");
  if (!BACKENDS.includes(candidate)) throw new Error(`backendが不正です: ${String(candidate)}`);
  return candidate;
}

export function normalizeExecutionScale(scale) {
  const value = Number(scale ?? 1);
  if (!Number.isFinite(value) || value <= 0 || value > MAX_BOUNDS_DIMENSION) throw new Error("scaleは正の有限値が必要です");
  return value;
}

function normalizeHalo(halo) {
  const value = finiteInteger(halo, 0);
  if (value < 0 || value > MAX_BOUNDS_DIMENSION) throw new Error("haloが範囲外です");
  return value;
}

export function normalizeExecutionLimits({ maxMemoryBytes, maxOutputCells } = {}) {
  if (maxMemoryBytes !== undefined && (!Number.isInteger(maxMemoryBytes) || maxMemoryBytes < 1)) {
    throw new Error("maxMemoryBytesは正の整数が必要です");
  }
  if (maxOutputCells !== undefined && (!Number.isInteger(maxOutputCells) || maxOutputCells < 1)) {
    throw new Error("maxOutputCellsは正の整数が必要です");
  }
  return Object.freeze({
    maxMemoryBytes: Number.isInteger(maxMemoryBytes) && maxMemoryBytes > 0
      ? Math.min(maxMemoryBytes, MOD3_LIMITS.worldgen45.maxMemoryBytes)
      : MOD3_LIMITS.worldgen45.maxMemoryBytes,
    maxOutputCells: Number.isInteger(maxOutputCells) && maxOutputCells > 0
      ? Math.min(maxOutputCells, MOD3_LIMITS.worldgen45.maxOutputCells)
      : MOD3_LIMITS.worldgen45.maxOutputCells
  });
}

export function deriveExecutionSeed({ worldSeed = 0, regionSeed = 0, pipelineSeed = 0, nodeSeed = 0, definitionHash = "", nodeId = "" } = {}) {
  return combineSeed(uint32(worldSeed), uint32(regionSeed), uint32(pipelineSeed), uint32(nodeSeed), String(definitionHash), String(nodeId));
}

export function createExecutionContext(options = {}) {
  validateExecutionGenerationIdentityVersion(options.generationIdentityVersion);
  const mode = normalizeMode(options);
  const backend = normalizeBackend(options);
  const bounds = normalizeExecutionBounds(options.bounds, "$bounds");
  const canonicalCoordinates = normalizeExecutionBounds(options.canonicalCoordinates ?? options.coordinates ?? bounds, "$canonicalCoordinates");
  const worldSeed = uint32(options.worldSeed ?? options.seed ?? 0);
  const regionSeed = uint32(options.regionSeed ?? combineSeed(worldSeed, "region", options.regionId || ""));
  const pipelineSeed = uint32(options.pipelineSeed ?? combineSeed(regionSeed, "pipeline", options.pipelineId || ""));
  const nodeSeed = uint32(options.nodeSeed ?? combineSeed(pipelineSeed, "node", options.nodeId || ""));
  const definitionHash = String(options.definitionHash || "");
  const limits = normalizeExecutionLimits(options);
  const context = {
    ...(options.generationIdentityVersion === 'mme-generation-v2' ? { generationIdentityVersion: options.generationIdentityVersion } : {}),
    worldSeed,
    regionSeed,
    pipelineSeed,
    nodeSeed,
    seed: deriveExecutionSeed({ worldSeed, regionSeed, pipelineSeed, nodeSeed, definitionHash, nodeId: options.nodeId }),
    definitionHash,
    pipelineId: String(options.pipelineId || ""),
    nodeId: String(options.nodeId || ""),
    bounds,
    canonicalCoordinates,
    scale: normalizeExecutionScale(options.scale),
    halo: normalizeHalo(options.halo),
    protectedConnectors: snapshotValue(options.protectedConnectors || [], "$protectedConnectors"),
    environmentalFieldSamplers: snapshotValue(options.environmentalFieldSamplers || {}, "$environmentalFieldSamplers"),
    environmentalFieldHash: String(options.environmentalFieldHash || ""),
    fieldDefinitionHash: String(options.fieldDefinitionHash || ""),
    params: snapshotValue(options.params || {}, "$params"),
    generatorInputs: snapshotValue(options.generatorInputs || {}, "$generatorInputs"),
    mode,
    backend,
    budget: mergeExecutionBudgets(options.budget),
    maxMemoryBytes: limits.maxMemoryBytes,
    maxOutputCells: limits.maxOutputCells
  };
  context.canonicalIdentity = stableStringify({
    ...(context.generationIdentityVersion ? { generationIdentityVersion: context.generationIdentityVersion } : {}),
    worldSeed: context.worldSeed,
    regionSeed: context.regionSeed,
    pipelineSeed: context.pipelineSeed,
    nodeSeed: context.nodeSeed,
    definitionHash: context.definitionHash,
    pipelineId: context.pipelineId,
    nodeId: context.nodeId,
    bounds: context.bounds,
    canonicalCoordinates: context.canonicalCoordinates,
    scale: context.scale,
    halo: context.halo,
    mode: context.mode,
    backend: context.backend,
    budget: context.budget,
    protectedConnectors: context.protectedConnectors,
    environmentalFieldSamplers: context.environmentalFieldSamplers,
    environmentalFieldHash: context.environmentalFieldHash,
    fieldDefinitionHash: context.fieldDefinitionHash,
    params: context.params,
    generatorInputs: context.generatorInputs,
    maxMemoryBytes: context.maxMemoryBytes,
    maxOutputCells: context.maxOutputCells
  });
  return Object.freeze(context);
}

export function createBackendNeutralExecutionContextView(context) {
  if (!context || typeof context !== "object") throw new Error("ExecutionContextが必要です");
  const { backend: _backend, canonicalIdentity: _canonicalIdentity, ...view } = context;
  return Object.freeze(view);
}

export function deriveNodeExecutionContext(parent, nodeId, options = {}) {
  if (!parent || typeof parent !== "object") throw new Error("親ExecutionContextが必要です");
  const node = String(nodeId || "");
  if (!node) throw new Error("nodeIdが必要です");
  return createExecutionContext({
    ...parent,
    ...options,
    nodeId: node,
    worldSeed: parent.worldSeed,
    regionSeed: parent.regionSeed,
    pipelineSeed: parent.pipelineSeed,
    nodeSeed: combineSeed(parent.pipelineSeed, "node", node, options.definitionHash ?? parent.definitionHash),
    definitionHash: options.definitionHash ?? parent.definitionHash,
    bounds: options.bounds ?? parent.bounds,
    canonicalCoordinates: options.canonicalCoordinates ?? parent.canonicalCoordinates,
    protectedConnectors: options.protectedConnectors ?? parent.protectedConnectors,
    environmentalFieldSamplers: options.environmentalFieldSamplers ?? parent.environmentalFieldSamplers,
    environmentalFieldHash: options.environmentalFieldHash ?? parent.environmentalFieldHash,
    fieldDefinitionHash: options.fieldDefinitionHash ?? parent.fieldDefinitionHash,
    params: options.params ?? parent.params,
    generatorInputs: options.generatorInputs ?? parent.generatorInputs,
    budget: options.budget ?? parent.budget,
    algorithmMode: options.algorithmMode ?? parent.mode,
    backend: options.backend ?? parent.backend
  });
}

export function createBudgetTracker(...budgets) {
  const limits = mergeExecutionBudgets(...budgets);
  const usage = Object.fromEntries(BUDGET_KEYS.map(key => [key, 0]));
  const consume = (key, amount = 1) => {
    if (!BUDGET_KEYS.includes(key)) throw new Error(`未対応のbudget counterです: ${String(key)}`);
    if (!Number.isInteger(amount) || amount < 0) throw new Error(`budget消費量が不正です: ${String(amount)}`);
    const next = usage[key] + amount;
    if (limits[key] !== undefined && next > limits[key]) throw new Error(`budget ${key} を超過しました: ${next} > ${limits[key]}`);
    usage[key] = next;
    return usage[key];
  };
  const assertWithin = (key, amount = 0) => {
    if (!BUDGET_KEYS.includes(key)) throw new Error(`未対応のbudget counterです: ${String(key)}`);
    if (!Number.isInteger(amount) || amount < 0) throw new Error(`budget確認値が不正です: ${String(amount)}`);
    const projected = usage[key] + amount;
    if (limits[key] !== undefined && projected > limits[key]) throw new Error(`budget ${key} を超過しました: ${projected} > ${limits[key]}`);
    return true;
  };
  const snapshot = () => Object.freeze({
    limits,
    usage: Object.freeze({ ...usage })
  });
  return Object.freeze({ limits, consume, assertWithin, snapshot });
}

export function createExecutionRng(context, salt = "") {
  if (!context || typeof context.seed !== "number") throw new Error("ExecutionContextが必要です");
  return createDeterministicRng(combineSeed(context.seed, String(salt)));
}
