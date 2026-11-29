import { normalizeNoiseABI } from './procedural-noise.js';
import { validateKernelSuccessorParams } from './algorithm-successor-params.js';
import { MOD3_LIMITS, WORLDGEN45_ALGORITHM_KINDS } from "../mods3/constants.js";
import { mergeExecutionBudgets, normalizeExecutionBudget } from "./execution-context.js";
import { normalizePortMap, normalizeSearchContract, requiresSearchContract, snapshotValue } from "./types.js";

const KERNEL_KIND_SET = new Set(WORLDGEN45_ALGORITHM_KINDS);
const COST_CLASSES = new Set(["light", "medium", "heavy", "experimental"]);
const MEMORY_POLICIES = new Set(["bounded", "owned-snapshot", "change-trail"]);
const CANONICAL_STRATEGIES = new Set(["canonical-window", "finite-single-window", "global-coordinate"]);
const REQUIRED_HALO_POLICY_KINDS = new Set(["parameter-ceil", "parameter-integer"]);
const SAFE_PARAM_NAME = /^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/;

function plainParameterObject(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null ? value : {};
}

const KERNEL_PARAM_ALIASES = Object.freeze({
  "reaction-diffusion": Object.freeze({
    feedRate: "feed",
    killRate: "kill",
    dt: "timeStep"
  }),
  "morphological-growth": Object.freeze({
    mode: "operation"
  })
});

export function canonicalizeKernelParams(kind, params = {}) {
  const canonical = { ...plainParameterObject(params) };
  for (const [alias, canonicalName] of Object.entries(KERNEL_PARAM_ALIASES[kind] || {})) {
    if (canonical[canonicalName] === undefined && canonical[alias] !== undefined) canonical[canonicalName] = canonical[alias];
    delete canonical[alias];
  }
  for (const [key, value] of Object.entries(canonical)) if (value === undefined) delete canonical[key];
  validateKernelSuccessorParams(kind, canonical);
  return canonical;
}

export function mergeKernelParams(base = {}, overrides = {}) {
  const merged = { ...plainParameterObject(base), ...plainParameterObject(overrides) };
  for (const [key, value] of Object.entries(merged)) if (value === undefined) delete merged[key];
  return merged;
}

export function normalizeKernelIntegerParameter(value, fallback, minimum, maximum, path) {
  if (value === undefined) return fallback;
  const number = Number(value);
  if (!Number.isInteger(number) || number < minimum || number > maximum) {
    throw new Error(`${path}は${minimum}〜${maximum}の整数が必要です`);
  }
  return number;
}

export function normalizeKernelFiniteParameter(value, fallback, minimum, maximum, path) {
  if (value === undefined) return fallback;
  const number = Number(value);
  if (!Number.isFinite(number) || number < minimum || number > maximum) {
    throw new Error(`${path}は${minimum}〜${maximum}の有限値が必要です`);
  }
  return number;
}

function assertKernelKind(kind, path = "$kernel.kind") {
  if (typeof kind !== "string" || !KERNEL_KIND_SET.has(kind)) throw new Error(`${path}は登録済みAlgorithm kindが必要です: ${String(kind)}`);
  return kind;
}

function normalizeLimit(value, maximum, path, fallback) {
  if (value === undefined) return fallback;
  if (!Number.isInteger(value) || value < 1 || value > maximum) throw new Error(`${path}は1〜${maximum}の整数が必要です`);
  return value;
}

function normalizeRequiredHalo(value, path) {
  if (value === undefined) return 0;
  if (!Number.isInteger(value) || value < 0 || value > MOD3_LIMITS.worldgen45.boundsDimension) {
    throw new Error(`${path}は0〜${MOD3_LIMITS.worldgen45.boundsDimension}の整数が必要です`);
  }
  return value;
}

function normalizeRequiredHaloPolicy(value, path) {
  if (value === undefined) return undefined;
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error(`${path}はpolicy objectが必要です`);
  const keys = Object.keys(value);
  for (const key of keys) if (!["kind", "param", "minimum", "maximum"].includes(key)) throw new Error(`${path}.${key}は未対応フィールドです`);
  if (!REQUIRED_HALO_POLICY_KINDS.has(value.kind)) throw new Error(`${path}.kindが不正です`);
  if (typeof value.param !== "string" || !SAFE_PARAM_NAME.test(value.param)) throw new Error(`${path}.paramは安全なparam名が必要です`);
  const minimum = value.minimum === undefined ? undefined : normalizeRequiredHalo(value.minimum, `${path}.minimum`);
  const maximum = value.maximum === undefined ? undefined : normalizeRequiredHalo(value.maximum, `${path}.maximum`);
  if (minimum !== undefined && maximum !== undefined && minimum > maximum) throw new Error(`${path}.minimumはmaximum以下が必要です`);
  return Object.freeze({
    kind: value.kind,
    param: value.param,
    ...(minimum === undefined ? {} : { minimum }),
    ...(maximum === undefined ? {} : { maximum })
  });
}

function normalizeCanonicalStrategy(value, path) {
  if (value === undefined) return undefined;
  const strategy = String(value);
  if (!CANONICAL_STRATEGIES.has(strategy)) throw new Error(`${path}が不正です: ${strategy}`);
  return strategy;
}

export function effectiveKernelRequiredHalo(definition, params = {}) {
  const base = normalizeRequiredHalo(definition?.requiredHalo, "$kernel.requiredHalo");
  const policy = definition?.requiredHaloPolicy;
  const effectiveParams = mergeKernelParams(definition?.params, params);
  if (!policy || effectiveParams[policy.param] === undefined) return base;
  const value = effectiveParams[policy.param];
  const minimum = policy.minimum ?? 0;
  const maximum = policy.maximum ?? MOD3_LIMITS.worldgen45.boundsDimension;
  const number = policy.kind === "parameter-integer"
    ? normalizeKernelIntegerParameter(value, base, minimum, maximum, `$kernel.params.${policy.param}`)
    : normalizeKernelFiniteParameter(value, base, minimum, maximum, `$kernel.params.${policy.param}`);
  const candidate = policy.kind === "parameter-ceil" ? Math.ceil(number) : number;
  return Math.max(0, Math.min(MOD3_LIMITS.worldgen45.boundsDimension, candidate));
}

export function normalizeKernelDefinition(definition, { path = "$kernel" } = {}) {
  if (!definition || typeof definition !== "object" || Array.isArray(definition)) throw new Error(`${path}はkernel definitionが必要です`);
  const kind = assertKernelKind(definition.kind, `${path}.kind`);
  validateKernelSuccessorParams(kind, definition.params);
  const noiseABI = normalizeNoiseABI(definition.noiseABI);
  if (noiseABI && !['value-noise', 'worley-noise'].includes(kind)) throw new TypeError('noiseABI is supported only by value-noise and worley-noise kernels');
  const inputs = normalizePortMap(definition.inputs, { requiredDefault: true, required: true, path: `${path}.inputs` });
  const outputs = normalizePortMap(definition.outputs, { requiredDefault: true, required: true, path: `${path}.outputs` });
  if (definition.raw !== true) throw new Error(`${path}.rawはtrueが必要です`);
  if (definition.playable !== undefined && typeof definition.playable !== "boolean") throw new Error(`${path}.playableはbooleanが必要です`);
  const playable = definition.playable === true;
  if (definition.costClass !== undefined && !COST_CLASSES.has(String(definition.costClass))) throw new Error(`${path}.costClassが不正です: ${String(definition.costClass)}`);
  if (definition.budget === undefined) throw new Error(`${path}.budgetは必須です`);
  if (requiresSearchContract(kind) && definition.searchContract === undefined) throw new Error(`${path}.searchContractはSearch/QD kindに必須です`);
  if (definition.memoryPolicy !== undefined && !MEMORY_POLICIES.has(String(definition.memoryPolicy))) {
    throw new Error(`${path}.memoryPolicyが不正です: ${String(definition.memoryPolicy)}`);
  }
  const canonicalStrategy = normalizeCanonicalStrategy(definition.canonicalStrategy, `${path}.canonicalStrategy`);
  return Object.freeze({
    ...(definition.id ? { id: String(definition.id) } : {}),
    kind,
    ...(noiseABI === undefined ? {} : { noiseABI }),
    inputs,
    outputs,
    raw: true,
    playable,
    costClass: definition.costClass === undefined ? "medium" : String(definition.costClass),
    budget: normalizeExecutionBudget(definition.budget, `${path}.budget`),
    requiredHalo: normalizeRequiredHalo(definition.requiredHalo, `${path}.requiredHalo`),
    ...(definition.requiredHaloPolicy === undefined ? {} : { requiredHaloPolicy: normalizeRequiredHaloPolicy(definition.requiredHaloPolicy, `${path}.requiredHaloPolicy`) }),
    ...(canonicalStrategy === undefined ? {} : { canonicalStrategy }),
    memoryPolicy: definition.memoryPolicy === undefined ? "bounded" : String(definition.memoryPolicy),
    ...(definition.searchContract === undefined ? {} : { searchContract: normalizeSearchContract(definition.searchContract, `${path}.searchContract`) }),
    ...(definition.params === undefined ? {} : { params: snapshotValue(definition.params, `${path}.params`) }),
    maxMemoryBytes: normalizeLimit(definition.maxMemoryBytes, MOD3_LIMITS.worldgen45.maxMemoryBytes, `${path}.maxMemoryBytes`, MOD3_LIMITS.worldgen45.maxMemoryBytes),
    maxOutputCells: normalizeLimit(definition.maxOutputCells, MOD3_LIMITS.worldgen45.maxOutputCells, `${path}.maxOutputCells`, MOD3_LIMITS.worldgen45.maxOutputCells)
  });
}

function implementationFunction(implementation, path) {
  const execute = typeof implementation === "function" ? implementation : implementation?.execute;
  if (typeof execute !== "function") throw new Error(`${path}にはhost-side execute functionが必要です`);
  return execute;
}

const hasOwn = (value, key) => Object.prototype.hasOwnProperty.call(value || {}, key);

function assertPortContract(hostPorts, resourcePorts, path) {
  const hostNames = Object.keys(hostPorts).sort();
  const resourceNames = Object.keys(resourcePorts).sort();
  if (JSON.stringify(hostNames) !== JSON.stringify(resourceNames)) {
    throw new Error(`${path}のport contractが一致しません: host=${hostNames.join(",")} resource=${resourceNames.join(",")}`);
  }
  for (const name of hostNames) {
    const host = hostPorts[name];
    const resource = resourcePorts[name];
    for (const key of ["type", "required", "maxItems"]) {
      if (host[key] !== resource[key]) throw new Error(`${path}.${name}.${key}のcontractが一致しません`);
    }
  }
}

export function assertKernelContractCompatibility(hostDefinition, resourceDefinition, { path = "$kernel" } = {}) {
  const host = normalizeKernelDefinition(hostDefinition, { path: `${path}.host` });
  const resource = normalizeKernelDefinition(resourceDefinition, { path: `${path}.resource` });
  if (host.kind !== resource.kind) throw new Error(`${path}.kindのcontractが一致しません: host=${host.kind} resource=${resource.kind}`);
  assertPortContract(host.inputs, resource.inputs, `${path}.inputs`);
  assertPortContract(host.outputs, resource.outputs, `${path}.outputs`);
  if (host.raw !== resource.raw) throw new Error(`${path}.raw capabilityのcontractが一致しません`);
  if (host.playable !== resource.playable) throw new Error(`${path}.playable capabilityのcontractが一致しません`);
  if (hasOwn(resourceDefinition, "costClass") && String(resourceDefinition.costClass) !== host.costClass) {
    throw new Error(`${path}.costClassのcontractが一致しません: host=${host.costClass} resource=${resourceDefinition.costClass}`);
  }
  if (host.searchContract && resource.searchContract && JSON.stringify(host.searchContract) !== JSON.stringify(resource.searchContract)) {
    throw new Error(`${path}.searchContractのcontractが一致しません`);
  }
  if (hasOwn(resourceDefinition, "requiredHalo") && host.requiredHalo !== resource.requiredHalo) {
    throw new Error(`${path}.requiredHaloのcontractが一致しません: host=${host.requiredHalo} resource=${resource.requiredHalo}`);
  }
  if (hasOwn(resourceDefinition, "memoryPolicy") && host.memoryPolicy !== resource.memoryPolicy) {
    throw new Error(`${path}.memoryPolicyのcontractが一致しません: host=${host.memoryPolicy} resource=${resource.memoryPolicy}`);
  }
  if (hasOwn(resourceDefinition, "requiredHaloPolicy")
    && JSON.stringify(host.requiredHaloPolicy || null) !== JSON.stringify(resource.requiredHaloPolicy || null)) {
    throw new Error(`${path}.requiredHaloPolicyのcontractが一致しません`);
  }
  if (hasOwn(resourceDefinition, "canonicalStrategy") && host.canonicalStrategy !== resource.canonicalStrategy) {
    throw new Error(`${path}.canonicalStrategyのcontractが一致しません: host=${host.canonicalStrategy} resource=${resource.canonicalStrategy}`);
  }
  return Object.freeze({ host, resource });
}

function narrowedBudget(host, resource, path) {
  for (const [key, value] of Object.entries(resource.budget)) {
    if (host.budget[key] !== undefined && value > host.budget[key]) {
      throw new Error(`${path}.budget.${key}はhost上限を拡張できません: ${value} > ${host.budget[key]}`);
    }
  }
  return mergeExecutionBudgets(host.budget, resource.budget);
}

function narrowedLimit(hostValue, resourceDefinition, key, path) {
  const requested = hasOwn(resourceDefinition, key) && resourceDefinition[key] !== undefined
    ? resourceDefinition[key]
    : hostValue;
  if (requested > hostValue) throw new Error(`${path}.${key}はhost上限を拡張できません: ${requested} > ${hostValue}`);
  return Math.min(hostValue, requested);
}

export function mergeKernelDefinition(hostDefinition, resourceDefinition, { path = "$kernel" } = {}) {
  const { host, resource } = assertKernelContractCompatibility(hostDefinition, resourceDefinition, { path });
  const params = resource.params === undefined
    ? host.params
    : snapshotValue(mergeKernelParams(host.params, resource.params));
  return normalizeKernelDefinition({
    ...(host.id ? { id: resource.id || host.id } : resource.id ? { id: resource.id } : {}),
    kind: host.kind,
    ...(resource.noiseABI === undefined ? {} : { noiseABI: resource.noiseABI }),
    inputs: host.inputs,
    outputs: host.outputs,
    raw: host.raw,
    playable: host.playable,
    costClass: host.costClass,
    budget: narrowedBudget(host, resource, path),
    requiredHalo: host.requiredHalo,
    ...(host.requiredHaloPolicy === undefined ? {} : { requiredHaloPolicy: host.requiredHaloPolicy }),
    ...(host.canonicalStrategy === undefined ? {} : { canonicalStrategy: host.canonicalStrategy }),
    memoryPolicy: host.memoryPolicy,
    ...(host.searchContract ? { searchContract: host.searchContract } : resource.searchContract ? { searchContract: resource.searchContract } : {}),
    ...(params === undefined ? {} : { params }),
    maxMemoryBytes: narrowedLimit(host.maxMemoryBytes, resourceDefinition, "maxMemoryBytes", path),
    maxOutputCells: narrowedLimit(host.maxOutputCells, resourceDefinition, "maxOutputCells", path)
  }, { path: `${path}.effective` });
}

export function resolveKernelImplementation(registry, definition, { required = true } = {}) {
  const id = typeof definition === "string" ? definition : definition?.id;
  const kind = typeof definition === "object" ? definition?.kind : undefined;
  const exact = id ? registry?.resolve(id, { required: false }) : null;
  const fallback = kind ? registry?.resolve(kind, { required: false }) : (typeof definition === "string" ? registry?.resolve(definition, { required: false }) : null);
  const entry = exact || fallback;
  if (!entry && required) throw new Error(`Algorithm kernel実装がregistryにありません: ${String(id || kind || definition)}`);
  return entry || null;
}

export function resolveAndMergeKernelDefinition(kernel, { registry, resolveKernel, path = "$kernel" } = {}) {
  let candidate = kernel;
  if (typeof kernel === "string") {
    const resolved = resolveKernel?.(kernel);
    if (resolved) candidate = resolved.definition || resolved;
    else {
      const entry = registry?.resolve(kernel, { required: false });
      if (!entry) throw new Error(`${path}のAlgorithm kernelを解決できません: ${kernel}`);
      candidate = entry.definition;
    }
  } else if (kernel?.definition && typeof kernel.definition === "object") {
    candidate = kernel.definition;
  }
  const entryCandidate = normalizeKernelDefinition(candidate, { path });
  const entry = resolveKernelImplementation(registry, entryCandidate, { required: true });
  const definition = mergeKernelDefinition(entry.definition, candidate, { path });
  return Object.freeze({ definition, entry, resourceDefinition: entryCandidate });
}

function contractSignature(definition) {
  return JSON.stringify({
    kind: definition.kind,
    inputs: definition.inputs,
    outputs: definition.outputs,
    raw: definition.raw,
    playable: definition.playable,
    requiredHalo: definition.requiredHalo,
    requiredHaloPolicy: definition.requiredHaloPolicy || null,
    canonicalStrategy: definition.canonicalStrategy || null,
    memoryPolicy: definition.memoryPolicy
  });
}

export class AlgorithmKernelRegistry {
  constructor(entries = []) {
    this._byKind = new Map();
    this._byId = new Map();
    this._frozen = false;
    for (const entry of entries) {
      if (Array.isArray(entry)) this.register(entry[0], entry[1]);
      else this.register(entry.definition || entry.kernel || entry, entry.execute || entry.implementation);
    }
  }

  register(definition, implementation) {
    if (this._frozen) throw new Error("AlgorithmKernelRegistryはfreeze済みです");
    const normalized = normalizeKernelDefinition(typeof definition === "string"
      ? {
        ...(implementation?.definition || implementation?.contract || (implementation && typeof implementation === "object" ? implementation : {})),
        kind: definition
      }
      : definition);
    const execute = implementationFunction(implementation, `$kernel[${normalized.kind}]`);
    const existing = this._byKind.get(normalized.kind);
    const existingId = normalized.id ? this._byId.get(normalized.id) : null;
    if (existingId) throw new Error(`Algorithm kernel IDが重複しています: ${normalized.id}`);
    if (existing && contractSignature(existing.definition) !== contractSignature(normalized)) {
      throw new Error(`Algorithm kindが重複または異なるcontractで登録されています: ${normalized.kind}`);
    }
    if (!normalized.id && existing && existing.execute !== execute) throw new Error(`Algorithm kindの実装が重複しています: ${normalized.kind}`);
    const entry = Object.freeze({
      definition: normalized,
      execute: normalized.id ? execute : (existing?.execute || execute),
      kind: normalized.kind,
      id: normalized.id || normalized.kind
    });
    if (!normalized.id) {
      if (!existing) this._byKind.set(normalized.kind, entry);
    } else if (!existing) {
      this._byKind.set(normalized.kind, entry);
    }
    if (normalized.id) {
      this._byId.set(normalized.id, entry);
    }
    return this;
  }

  registerBuiltin(definition, implementation) {
    return this.register(definition, implementation);
  }

  has(reference) {
    return Boolean(this.resolve(reference, { required: false }));
  }

  resolve(reference, { required = true } = {}) {
    const id = typeof reference === "string" ? reference : reference?.id;
    const kind = typeof reference === "object" ? reference?.kind : undefined;
    const entry = (id && this._byId.get(id)) || (kind && this._byKind.get(kind)) || (typeof reference === "string" && this._byKind.get(reference)) || null;
    if (!entry && required) throw new Error(`Algorithm kernel実装がregistryにありません: ${String(id || kind || reference)}`);
    return entry || null;
  }

  get(reference, options = {}) {
    return this.resolve(reference, options);
  }

  list() {
    return Object.freeze([...new Set([...this._byKind.values(), ...this._byId.values()])]
      .map(entry => Object.freeze({ ...entry.definition }))
      .sort((left, right) => `${left.kind}:${left.id || ""}`.localeCompare(`${right.kind}:${right.id || ""}`)));
  }

  freeze() {
    this._frozen = true;
    return this;
  }

  get frozen() {
    return this._frozen;
  }
}

export function createAlgorithmKernelRegistry(entries = []) {
  return new AlgorithmKernelRegistry(entries);
}

export function createDefaultAlgorithmKernelRegistry() {
  return new AlgorithmKernelRegistry();
}
