import {
  ECOTONE_BOUNDARY_NOISE_KINDS,
  MOD3_LIMITS
} from "../mods3/constants.js";
import {
  combineSeed,
  createIncrementalHash32,
  hashText32,
  stableStringify
} from "../mods3/hash.js";
import {
  boundsContains,
  normalizeWorldgen45Bounds,
  sameBounds
} from "./canonical-window.js";
import {
  createTypedValue,
  isTypedValue
} from "./types.js";
import { createChunkedGeographyMap } from "./chunked-geography-map.js";
import { createFixedGeographyMap } from "./fixed-geography-map.js";

const NEIGHBORS_4 = Object.freeze([
  Object.freeze([-1, 0]),
  Object.freeze([0, -1]),
  Object.freeze([1, 0]),
  Object.freeze([0, 1])
]);
const CURVES = Object.freeze(["linear", "smooth", "ease-in", "ease-out"]);
const DENSITY_CURVES = Object.freeze(["linear", "smooth", "step"]);
const SEED_POLICIES = Object.freeze(["world", "world-definition", "world-region", "pipeline", "definition"]);
const SAFE_REFERENCE = /^[A-Za-z0-9_.:-]{1,256}$/;
const FORBIDDEN_INPUTS = new Set([
  "k2", "k2Output", "secondaryFeatures", "road", "roads", "roadNetwork", "route", "routes", "routeNetwork",
  "infrastructure", "infrastructurePlan", "connectorPlan", "gameplay", "gameplayState", "gameplayEffects",
  "enemy", "enemySpawn", "spawn", "damage", "movement", "movementSpeed", "movementCost", "status", "statusEffect",
  "loot", "ai", "combat", "ability", "progression", "experience"
]);
const PROFILE_METADATA_KEYS = new Set([
  "id", "profileResourceId", "resourceId", "name", "description", "tags", "packId", "localId", "resourceType",
  "packFeatures", "minimumRuntime", "canonicalDefinition", "definitionHash", "profileDefinitionHash", "semanticRoles",
  "traits", "usage", "reuseScope", "realm", "shareGroup", "biomes", "resolvedBiomes", "canonicalBiomePair",
  "width", "curve", "material", "decoration", "density", "densityPolicy", "boundaryNoise", "effectiveBoundaryNoise",
  "boundaryNoiseSeed"
]);

function isPlainObject(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function fail(path, message) {
  throw new Error(`${path}: ${message}`);
}

function finiteNumber(value, path) {
  const number = Number(value);
  if (!Number.isFinite(number)) fail(path, "有限値が必要です");
  return number;
}

function uint32(value, path) {
  return Math.floor(finiteNumber(value, path)) >>> 0;
}

function safeReference(value, path) {
  if (typeof value !== "string" || !SAFE_REFERENCE.test(value)) fail(path, "安全なresource referenceが必要です");
  return value;
}

function qualifiedReference(value, packId, path) {
  const reference = safeReference(String(value), path);
  return packId && !reference.includes(":") ? `${packId}:${reference}` : reference;
}

function canonicalLexicalCompare(left, right) {
  return left < right ? -1 : left > right ? 1 : 0;
}

function canonicalBiomePair(left, right, path = "$biomes") {
  const first = safeReference(String(left), `${path}[0]`);
  const second = safeReference(String(right), `${path}[1]`);
  if (first === second) fail(path, "同じsemantic Biomeを2件指定できません");
  return Object.freeze(canonicalLexicalCompare(first, second) <= 0 ? [first, second] : [second, first]);
}

function pairKey(pair) {
  return `${pair[0]}\u0000${pair[1]}`;
}

function clamp01(value) {
  return Math.max(0, Math.min(1, finiteNumber(value, "$ecotone.value")));
}

function smoothstep(value) {
  const t = clamp01(value);
  return t * t * (3 - 2 * t);
}

function blendCurve(curve, value, path = "$curve") {
  const t = clamp01(value);
  if (curve === "linear") return t;
  if (curve === "smooth") return smoothstep(t);
  if (curve === "ease-in") return t * t;
  if (curve === "ease-out") return 1 - (1 - t) * (1 - t);
  fail(path, `未対応のblend curveです: ${String(curve)}`);
}

function densityCurve(curve, value, path = "$density.curve") {
  const t = clamp01(value);
  if (curve === "linear") return t;
  if (curve === "smooth") return smoothstep(t);
  if (curve === "step") return t >= 0.5 ? 1 : 0;
  fail(path, `未対応のdensity curveです: ${String(curve)}`);
}

function normalizeDensity(value, path) {
  if (value === undefined || value === null) return Object.freeze({ kind: "none", value: -1, policy: null });
  if (typeof value === "number") {
    const constant = finiteNumber(value, path);
    if (constant < 0 || constant > 1) fail(path, "densityは0〜1の範囲が必要です");
    return Object.freeze({ kind: "constant", value: constant, policy: constant });
  }
  if (!isPlainObject(value)) fail(path, "densityはnumberまたは{min,max,curve}が必要です");
  const keys = Object.keys(value);
  if (keys.some(key => !["min", "max", "curve"].includes(key))) fail(path, "densityに未対応フィールドがあります");
  const min = finiteNumber(value.min, `${path}.min`);
  const max = finiteNumber(value.max, `${path}.max`);
  if (min < 0 || min > 1 || max < 0 || max > 1 || max < min) fail(path, "densityのmin/maxが不正です");
  const curve = value.curve === undefined ? "linear" : String(value.curve);
  if (!DENSITY_CURVES.includes(curve)) fail(`${path}.curve`, `density curveが不正です: ${curve}`);
  const policy = Object.freeze({ min, max, curve });
  return Object.freeze({ kind: "range", min, max, curve, policy });
}

function normalizeBoundaryNoise(value, path) {
  if (value === undefined || value === null) return null;
  if (!isPlainObject(value)) fail(path, "boundaryNoise objectが必要です");
  const keys = Object.keys(value);
  if (keys.some(key => !["kind", "scale", "amplitude", "seedPolicy"].includes(key))) fail(path, "boundaryNoiseに未対応フィールドがあります");
  const kind = String(value.kind);
  if (!ECOTONE_BOUNDARY_NOISE_KINDS.includes(kind)) fail(`${path}.kind`, `未知のboundaryNoise kindです: ${kind}`);
  const scale = finiteNumber(value.scale, `${path}.scale`);
  const amplitude = finiteNumber(value.amplitude, `${path}.amplitude`);
  if (!(scale > 0) || scale > MOD3_LIMITS.worldgen45.boundsDimension) fail(`${path}.scale`, "0より大きくbounds dimension以下の値が必要です");
  if (amplitude < 0 || amplitude > 1) fail(`${path}.amplitude`, "0〜1の範囲が必要です");
  const seedPolicy = value.seedPolicy === undefined ? "world" : String(value.seedPolicy);
  if (!SEED_POLICIES.includes(seedPolicy)) fail(`${path}.seedPolicy`, `seed policyが不正です: ${seedPolicy}`);
  // amplitude=0 is a semantic no-op.  Canonicalize it before any identity or
  // seed derivation so it is exactly equivalent to an omitted noise object.
  if (amplitude === 0) return null;
  return Object.freeze({ kind, scale, amplitude, seedPolicy });
}

function resourceIdOf(resource) {
  return resource?.id ?? resource?.resourceIdentity ?? resource?.resourceId ?? resource?.localId ?? null;
}

function resourceLocalIdOf(resource) {
  return resource?.localId ?? (typeof resourceIdOf(resource) === "string" ? resourceIdOf(resource).split(":").at(-1) : null);
}

function lookupResource(resolver, type, id) {
  if (!resolver) return null;
  if (typeof resolver === "function") return resolver(type, id) || null;
  if (typeof resolver.resource === "function") return resolver.resource(type, id) || null;
  if (resolver instanceof Map) {
    const collection = resolver.get(type);
    if (collection instanceof Map) return collection.get(id) || null;
    return resolver.get(id) || resolver.get(`${type}:${id}`) || null;
  }
  const collection = resolver[type];
  if (collection instanceof Map) return collection.get(id) || null;
  if (collection && typeof collection === "object") return collection[id] || null;
  if (Object.prototype.hasOwnProperty.call(resolver, id)) return resolver[id];
  return null;
}

function referenceDescriptor(value, type, path) {
  if (typeof value === "string") return Object.freeze({ reference: safeReference(value, path), definitionHash: null });
  if (!isPlainObject(value)) fail(path, `${type} referenceが必要です`);
  if (value.type !== undefined && value.type !== type) fail(`${path}.type`, `${type}が必要です`);
  const reference = value.resource ?? value.resourceId;
  if (reference === undefined) fail(path, `${type} resource referenceが必要です`);
  const definitionHash = value.definitionHash ?? value.resourceDefinitionHash ?? null;
  if (definitionHash !== null) safeReference(String(definitionHash), `${path}.definitionHash`);
  const allowed = new Set(["type", "resource", "resourceId", "definitionHash", "resourceDefinitionHash"]);
  if (Object.keys(value).some(key => !allowed.has(key))) fail(path, `${type} referenceに未対応フィールドがあります`);
  return Object.freeze({
    reference: safeReference(String(reference), `${path}.resource`),
    definitionHash: definitionHash === null ? null : String(definitionHash)
  });
}

function canonicalResourceDefinition(resource) {
  if (!resource || typeof resource !== "object") return resource;
  const result = {};
  for (const key of Object.keys(resource).sort()) {
    if (["id", "localId", "packId", "resourceType", "packFeatures", "minimumRuntime", "canonicalDefinition"].includes(key)) continue;
    result[key] = resource[key];
  }
  return result;
}

function resolvedDefinitionHash(type, resource, requestedId, suppliedHash = null) {
  const resourceId = String(resourceIdOf(resource) ?? requestedId);
  const declared = suppliedHash ?? resource?.definitionHash ?? resource?.resourceDefinitionHash ?? null;
  return `ecotone-${type}-definition-${hashText32(stableStringify({
    type,
    resourceId,
    declaredDefinitionHash: declared,
    definition: canonicalResourceDefinition(resource)
  })).toString(16).padStart(8, "0")}`;
}

function resolveExactResource(value, type, { packId, resolver }, path, { allowUnresolvedBiome = false } = {}) {
  const descriptor = referenceDescriptor(value, type, path);
  const requestedId = qualifiedReference(descriptor.reference, packId, `${path}.resource`);
  const resolved = lookupResource(resolver, type, requestedId);
  if (resolved) {
    const resolvedId = resourceIdOf(resolved);
    const localId = resourceLocalIdOf(resolved);
    const exact = String(resolvedId) === requestedId
      || (!requestedId.includes(":") && String(resolvedId) === requestedId)
      || (!requestedId.includes(":") && String(localId) === requestedId && !packId);
    if (!exact) fail(path, `exact resourceが一致しません: requested=${requestedId}, resolved=${String(resolvedId)}`);
    return Object.freeze({
      resourceId: requestedId,
      definitionHash: resolvedDefinitionHash(type, resolved, requestedId, descriptor.definitionHash),
      resource: resolved
    });
  }
  if (descriptor.definitionHash && type !== "biome") {
    return Object.freeze({ resourceId: requestedId, definitionHash: descriptor.definitionHash, resource: null });
  }
  if (type === "biome" && allowUnresolvedBiome && !resolver) {
    return Object.freeze({ resourceId: requestedId, definitionHash: null, resource: null });
  }
  fail(path, `exact ${type} resourceがありません: ${requestedId}`);
}

function profileIdentity(profile) {
  return {
    profileResourceId: profile.profileResourceId,
    canonicalBiomePair: profile.canonicalBiomePair,
    width: profile.width,
    curve: profile.curve,
    material: profile.material,
    decoration: profile.decoration,
    densityPolicy: profile.densityPolicy,
    effectiveBoundaryNoise: profile.effectiveBoundaryNoise ?? profile.boundaryNoise
  };
}

function normalizeProfile(source, index, options) {
  if (!isPlainObject(source)) fail(`$profiles[${index}]`, "resolved ecotoneProfile objectが必要です");
  for (const key of Object.keys(source)) {
    if (!PROFILE_METADATA_KEYS.has(key)) fail(`$profiles[${index}].${key}`, "Gate J profileに未対応フィールドがあります");
  }
  const path = `$profiles[${index}]`;
  const packId = source.packId === undefined ? "" : safeReference(String(source.packId), `${path}.packId`);
  const rawId = source.profileResourceId ?? source.resourceId ?? source.id;
  if (rawId === undefined) fail(`${path}.id`, "profile resource identityが必要です");
  const profileResourceId = qualifiedReference(rawId, packId, `${path}.id`);

  const rawBiomes = source.biomes ?? source.resolvedBiomes ?? source.canonicalBiomePair;
  if (!Array.isArray(rawBiomes) || rawBiomes.length !== 2) fail(`${path}.biomes`, "exactly 2 Biome referencesが必要です");
  const resolvedBiomes = rawBiomes.map((value, biomeIndex) => resolveExactResource(value, "biome", {
    packId,
    resolver: options.resourceResolver || options.biomeResolver || options.biomeResources
  }, `${path}.biomes[${biomeIndex}]`, { allowUnresolvedBiome: true }));
  const pair = canonicalBiomePair(resolvedBiomes[0].resourceId, resolvedBiomes[1].resourceId, `${path}.biomes`);
  if (source.canonicalBiomePair !== undefined) {
    if (!Array.isArray(source.canonicalBiomePair) || source.canonicalBiomePair.length !== 2) fail(`${path}.canonicalBiomePair`, "2件のpairが必要です");
    const declaredPair = canonicalBiomePair(
      qualifiedReference(source.canonicalBiomePair[0], packId, `${path}.canonicalBiomePair[0]`),
      qualifiedReference(source.canonicalBiomePair[1], packId, `${path}.canonicalBiomePair[1]`),
      `${path}.canonicalBiomePair`
    );
    if (declaredPair[0] !== pair[0] || declaredPair[1] !== pair[1]) fail(`${path}.canonicalBiomePair`, "resolved Biome pairと一致しません");
  }
  const width = finiteNumber(source.width, `${path}.width`);
  if (!(width > 0) || width > 64) fail(`${path}.width`, "0より大きく64以下の値が必要です");
  const curve = String(source.curve);
  if (!CURVES.includes(curve)) fail(`${path}.curve`, `curveが不正です: ${curve}`);
  const materialValue = source.material;
  const decorationValue = source.decoration;
  const material = materialValue === undefined
    ? null
    : resolveExactResource(materialValue, "materialSet", {
      packId,
      resolver: options.resourceResolver || options.materialResources
    }, `${path}.material`);
  const decoration = decorationValue === undefined
    ? null
    : resolveExactResource(decorationValue, "decorationSet", {
      packId,
      resolver: options.resourceResolver || options.decorationResources
    }, `${path}.decoration`);
  const density = normalizeDensity(source.density ?? source.densityPolicy, `${path}.density`);
  const boundaryNoiseSource = Object.prototype.hasOwnProperty.call(source, "effectiveBoundaryNoise")
    ? source.effectiveBoundaryNoise
    : source.boundaryNoise;
  const boundaryNoise = normalizeBoundaryNoise(boundaryNoiseSource, `${path}.boundaryNoise`);
  const normalized = {
    profileResourceId,
    canonicalBiomePair: pair,
    canonicalPairKey: pairKey(pair),
    width,
    curve,
    material: material ? Object.freeze({ resourceId: material.resourceId, definitionHash: material.definitionHash }) : null,
    decoration: decoration ? Object.freeze({ resourceId: decoration.resourceId, definitionHash: decoration.definitionHash }) : null,
    densityPolicy: density.policy,
    density,
    boundaryNoise,
    effectiveBoundaryNoise: boundaryNoise,
    declaredProfileDefinitionHash: source.profileDefinitionHash ?? source.definitionHash ?? null
  };
  const profileDefinitionHash = `ecotone-profile-definition-${hashText32(stableStringify(profileIdentity(normalized))).toString(16).padStart(8, "0")}`;
  const boundaryNoiseSeed = boundaryNoise
    ? deriveBoundaryNoiseSeed({
      worldSeed: options.worldSeed,
      regionIdentityHash: options.regionIdentityHash,
      profileResourceId,
      profileDefinitionHash,
      seedPolicy: boundaryNoise.seedPolicy
    })
    : null;
  return Object.freeze({ ...normalized, boundaryNoiseSeed, profileDefinitionHash });
}

function deriveBoundaryNoiseSeed({ worldSeed, regionIdentityHash, profileResourceId, profileDefinitionHash, seedPolicy }) {
  const namespace = "worldgen45-gate-j-boundary-noise";
  const profileIdentity = String(profileResourceId);
  const definitionHash = profileDefinitionHash || "profile-definition";
  if (seedPolicy === "definition") return combineSeed(namespace, profileIdentity, definitionHash);
  if (seedPolicy === "world-definition") return combineSeed(namespace, uint32(worldSeed, "$worldSeed"), profileIdentity, definitionHash);
  if (seedPolicy === "world-region") return combineSeed(namespace, uint32(worldSeed, "$worldSeed"), regionIdentityHash || "region", profileIdentity);
  if (seedPolicy === "pipeline") return combineSeed(namespace, uint32(worldSeed, "$worldSeed"), regionIdentityHash || "region", "ecotone-gate-j", profileIdentity);
  return combineSeed(namespace, uint32(worldSeed, "$worldSeed"), profileIdentity);
}

function profileList(value, path = "$profiles") {
  const values = typeof value === "string" ? [value] : value;
  if (!Array.isArray(values) || values.length < 1 || values.length > MOD3_LIMITS.worldgen45.references) {
    fail(path, "formal Gate Jでは1〜64 profilesが必要です");
  }
  return values;
}

function normalizeBudget(value, path = "$budget") {
  if (value === undefined || value === null) return Object.freeze({});
  if (!isPlainObject(value)) fail(path, "budget objectが必要です");
  if (Object.keys(value).some(key => !["maxWork", "maxMemoryBytes", "maxOutputCells"].includes(key))) fail(path, "未対応のbudget項目があります");
  return Object.freeze({ ...value });
}

function estimateExecutionAccounting(canonicalBounds, profiles) {
  const cells = canonicalBounds.width * canonicalBounds.height;
  const profileIdentityBytes = stableStringify(profiles.map(profileIdentity)).length * 2;
  // The materialized category table carries a little more than the internal
  // profile identity (category index/id plus the metadata wrapper). Count an
  // all-declared-profile table here so the preflight remains conservative even
  // when every profile is effective.
  const profileCategoryBytes = stableStringify([
    { index: 0, id: "none" },
    ...profiles.map((profile, index) => ({ index: index + 1, id: profile.profileResourceId, ...metadataProfile(profile) }))
  ]).length * 2;
  const profileBytes = Math.max(profileIdentityBytes, profileCategoryBytes);
  const P = profiles.length;
  const work = Object.freeze({
    boundaryEdgeChecks: cells * 4,
    semanticBiomePairChecks: cells * 4,
    profileBoundarySeedChecks: P * cells * 4,
    distanceQueuePushes: P * cells,
    distanceQueuePops: P * cells,
    distanceNeighborChecks: P * cells * 4,
    noiseEvaluations: P * cells,
    curveEvaluations: P * cells,
    densityEvaluations: P * cells,
    candidateComparisons: P * cells,
    hashUnits: cells * 28 + profileBytes * 4 + 8192
  });
  const workUpperBound = Object.values(work).reduce((sum, value) => sum + value, 0);
  const memoryBreakdown = Object.freeze({
    outputCategoryRasterBytes: cells,
    transitionStrengthBytes: cells * Float32Array.BYTES_PER_ELEMENT,
    distanceToBoundaryBytes: cells * Float32Array.BYTES_PER_ELEMENT,
    sideBytes: cells,
    densityBytes: cells * Float32Array.BYTES_PER_ELEMENT,
    distanceScratchBytes: cells * Int32Array.BYTES_PER_ELEMENT,
    queueScratchBytes: cells * Int32Array.BYTES_PER_ELEMENT,
    winnerDistanceScratchBytes: cells * Float32Array.BYTES_PER_ELEMENT,
    winnerProfileScratchBytes: cells,
    profileMetadataBytes: profileBytes,
    hashScratchBytes: 4096,
    canonicalCloneBytes: cells * 14,
    cropOwnershipBytes: cells * 28,
    upstreamSnapshotBytes: 0
  });
  const memoryUpperBound = Object.values(memoryBreakdown).reduce((sum, value) => sum + value, 0);
  return Object.freeze({ cells, work, workUpperBound, memory: memoryBreakdown, memoryUpperBound });
}

function normalizeExecutionOptions(options, canonicalBounds, profiles) {
  const budget = normalizeBudget(options.budget);
  const maxWork = options.maxWork ?? budget.maxWork ?? MOD3_LIMITS.worldgen45.budgetValue;
  const maxMemoryBytes = options.maxMemoryBytes ?? budget.maxMemoryBytes ?? MOD3_LIMITS.worldgen45.maxMemoryBytes;
  const maxOutputCells = options.maxOutputCells ?? budget.maxOutputCells ?? MOD3_LIMITS.worldgen45.maxOutputCells;
  for (const [name, value, maximum] of [
    ["maxWork", maxWork, MOD3_LIMITS.worldgen45.budgetValue],
    ["maxMemoryBytes", maxMemoryBytes, MOD3_LIMITS.worldgen45.maxMemoryBytes],
    ["maxOutputCells", maxOutputCells, MOD3_LIMITS.worldgen45.maxOutputCells]
  ]) {
    if (!Number.isInteger(value) || value < 1 || value > maximum) fail(`$options.${name}`, "有効な整数limitが必要です");
  }
  const cells = canonicalBounds.width * canonicalBounds.height;
  if (cells > maxOutputCells) fail("$ecotone.preflight", `output cell数が上限を超えています: ${cells} > ${maxOutputCells}`);
  const accounting = estimateExecutionAccounting(canonicalBounds, profiles);
  const { work, workUpperBound, memory: memoryBreakdown, memoryUpperBound } = accounting;
  if (memoryUpperBound > maxMemoryBytes) fail("$ecotone.preflight", `memory upper boundが上限を超えています: ${memoryUpperBound} > ${maxMemoryBytes}`);
  if (workUpperBound > maxWork) fail("$ecotone.preflight", `work upper boundが上限を超えています: ${workUpperBound} > ${maxWork}`);
  return Object.freeze({
    cells,
    maxWork,
    maxMemoryBytes,
    maxOutputCells,
    work,
    workUpperBound,
    memory: memoryBreakdown,
    memoryUpperBound
  });
}

function normalizedProfileForEstimator(profile, index, options) {
  if (isPlainObject(profile) && profile.profileDefinitionHash && profile.profileResourceId && profile.canonicalPairKey && profile.density) {
    return profile;
  }
  return normalizeProfile(profile, index, options);
}

export function estimateEcotonePlanWorkUpperBound({
  bounds,
  profiles,
  resourceResolver,
  worldSeed = 0,
  regionIdentityHash = "gate-j-estimator-region"
} = {}) {
  const canonicalBounds = normalizeWorldgen45Bounds(bounds, "$ecotone.bounds");
  if (profiles === undefined || profiles === null || (Array.isArray(profiles) && profiles.length === 0)) {
    const accounting = estimateExecutionAccounting(canonicalBounds, []);
    return Object.freeze({ ...accounting, bounds: canonicalBounds, profiles: Object.freeze([]), breakdown: accounting.work });
  }
  const resolver = resourceResolver || ((type, id) => ({
    id,
    resourceIdentity: id,
    definitionHash: `estimator-${type}-${id}`
  }));
  const rawProfiles = profileList(profiles, "$profiles");
  const normalizedProfiles = rawProfiles.map((profile, index) => normalizedProfileForEstimator(profile, index, {
    resourceResolver: resolver,
    worldSeed: uint32(worldSeed, "$worldSeed"),
    regionIdentityHash: String(regionIdentityHash)
  }));
  const sortedProfiles = Object.freeze([...normalizedProfiles].sort((left, right) => {
    const pairOrder = canonicalLexicalCompare(left.canonicalPairKey, right.canonicalPairKey);
    return pairOrder || canonicalLexicalCompare(left.profileResourceId, right.profileResourceId);
  }));
  const accounting = estimateExecutionAccounting(canonicalBounds, sortedProfiles);
  return Object.freeze({ ...accounting, bounds: canonicalBounds, profiles: sortedProfiles, breakdown: accounting.work });
}

export const estimateEcotoneWorkUpperBound = estimateEcotonePlanWorkUpperBound;

function sourceCandidateMetadata(candidate) {
  const host = candidate?.set || candidate;
  const typed = isTypedValue(candidate) ? candidate : null;
  const payload = typed?.value || (candidate?.type === "categorical-field" ? candidate.value : null);
  const provenance = payload?.provenance || candidate?.provenance || null;
  return { host, typed, payload, provenance };
}

function canonicalBoundsHint(options, candidate) {
  const meta = sourceCandidateMetadata(candidate);
  const source = options.canonicalBounds
    ?? meta.provenance?.canonicalBounds
    ?? meta.host?.canonicalBounds
    ?? meta.host?.bounds
    // `bounds` is retained only as the legacy canonical-bounds alias. It is
    // deliberately checked after Gate I provenance/host bounds so a caller's
    // crop-shaped legacy value cannot override an authoritative source.
    ?? options.bounds;
  if (!source) fail("$biomeArchitecture.bounds", "Gate J canonical boundsが必要です");
  return normalizeWorldgen45Bounds(source, "$ecotone.canonicalBounds");
}

function materializeBiomeArchitectureInput(candidate, bounds, path = "$biomeArchitecture") {
  let value;
  if (isTypedValue(candidate)) value = candidate;
  else if (candidate?.type === "categorical-field" && candidate.value) value = candidate;
  else if (typeof candidate?.get === "function") value = candidate.get(bounds);
  else if (typeof candidate?.materialize === "function") value = candidate.materialize(bounds);
  else if (isTypedValue(candidate?.value)) value = candidate.value;
  else fail(path, "Gate I categorical assignmentまたはmaterialize可能なSet/Mapが必要です");
  if (value && typeof value.then === "function") fail(path, "非同期Biome Architectureは許可されません");
  if (!isTypedValue(value) || value.type !== "categorical-field") fail(path, "Gate I inputはcategorical-field typed valueが必要です");
  return value;
}

function categoryBiomeIdentity(category, path) {
  const value = category?.biome ?? category?.biomeResourceId;
  if (typeof value === "string") return safeReference(value, `${path}.biome`);
  if (isPlainObject(value) && value.type === "biome") return safeReference(String(value.resource), `${path}.biome.resource`);
  fail(`${path}.biome`, "semantic Biome resource identityが必要です");
}

function indexAt(bounds, x, y) {
  return (y - bounds.y) * bounds.width + (x - bounds.x);
}

function readGridIndex(payload, sourceBounds, data, x, y, path) {
  if (x < sourceBounds.x || y < sourceBounds.y || x >= sourceBounds.x + sourceBounds.width || y >= sourceBounds.y + sourceBounds.height) {
    fail(path, "source raster bounds外です");
  }
  const value = Number(data[indexAt(sourceBounds, x, y)]);
  if (!Number.isInteger(value) || value < 0) fail(path, "categorical data indexが不正です");
  return value;
}

function inspectBiomeAssignment(value, canonicalBounds, path = "$biomeArchitecture") {
  const payload = value.value;
  if (!isPlainObject(payload)) fail(path, "categorical-field payloadが必要です");
  if (!payload.bounds || !boundsContains(payload.bounds, canonicalBounds)) fail(`${path}.bounds`, "input rasterがcanonical boundsを包含していません");
  const sourceBounds = normalizeWorldgen45Bounds(payload.bounds, `${path}.bounds`);
  const cells = sourceBounds.width * sourceBounds.height;
  const data = payload.data;
  const boundaryMask = payload.boundaryMask;
  if (!data || typeof data.length !== "number" || data.length !== cells || data instanceof DataView) fail(`${path}.data`, "categorical raster dataがboundsと一致しません");
  if (!boundaryMask || typeof boundaryMask.length !== "number" || boundaryMask.length !== cells || boundaryMask instanceof DataView) fail(`${path}.boundaryMask`, "boundaryMask.length == data.lengthが必要です");
  if (payload.boundaryRule !== "4-neighbor-canonical") fail(`${path}.boundaryRule`, "4-neighbor-canonicalが必要です");
  if (payload.boundaryMetadataScope !== "canonical-assignment") fail(`${path}.boundaryMetadataScope`, "canonical-assignmentが必要です");
  if (typeof payload.biomeArchitectureHash !== "string" || !payload.biomeArchitectureHash) fail(`${path}.biomeArchitectureHash`, "source hashが必要です");
  if (typeof payload.rasterHash !== "string" || !payload.rasterHash) fail(`${path}.rasterHash`, "source raster hashが必要です");
  const categories = payload.categories ?? payload.categoryTable ?? payload.archetypeTable;
  if (!Array.isArray(categories) || categories.length < 1 || categories.length > MOD3_LIMITS.worldgen45.archetypes) fail(`${path}.categories`, "Gate I category tableが必要です");
  const categoryBiomes = new Array(categories.length);
  const categoryIndexes = new Set();
  for (const [index, category] of categories.entries()) {
    if (!isPlainObject(category)) fail(`${path}.categories[${index}]`, "category objectが必要です");
    const categoryIndex = category.index === undefined ? index : Number(category.index);
    if (!Number.isInteger(categoryIndex) || categoryIndex < 0 || categoryIndex >= categories.length || categoryIndexes.has(categoryIndex)) fail(`${path}.categories[${index}].index`, "category indexが不正です");
    categoryIndexes.add(categoryIndex);
    categoryBiomes[categoryIndex] = categoryBiomeIdentity(category, `${path}.categories[${index}]`);
  }
  for (let index = 0; index < categoryBiomes.length; index++) if (!categoryBiomes[index]) fail(`${path}.categories`, `category index ${index}がありません`);
  const canonicalData = (x, y) => readGridIndex(payload, sourceBounds, data, x, y, `${path}.data`);
  const canonicalMask = (x, y) => {
    const mask = Number(boundaryMask[indexAt(sourceBounds, x, y)]);
    if (!Number.isFinite(mask) || (mask !== 0 && mask !== 1)) fail(`${path}.boundaryMask`, "boundaryMaskは0/1のfinite値が必要です");
    return mask;
  };
  const effectivePairs = new Set();
  const work = { boundaryEdgeChecks: 0, semanticBiomePairChecks: 0 };
  for (let y = canonicalBounds.y; y < canonicalBounds.y + canonicalBounds.height; y++) for (let x = canonicalBounds.x; x < canonicalBounds.x + canonicalBounds.width; x++) {
    const currentIndex = canonicalData(x, y);
    if (currentIndex >= categoryBiomes.length) fail(`${path}.data`, `category indexがtable外です: ${currentIndex}`);
    for (const [offsetX, offsetY] of NEIGHBORS_4) {
      work.boundaryEdgeChecks += 1;
      const neighborX = x + offsetX;
      const neighborY = y + offsetY;
      if (neighborX < canonicalBounds.x || neighborY < canonicalBounds.y || neighborX >= canonicalBounds.x + canonicalBounds.width || neighborY >= canonicalBounds.y + canonicalBounds.height) continue;
      const neighborIndex = canonicalData(neighborX, neighborY);
      if (neighborIndex >= categoryBiomes.length) fail(`${path}.data`, `category indexがtable外です: ${neighborIndex}`);
      if (currentIndex === neighborIndex) continue;
      work.semanticBiomePairChecks += 1;
      if (canonicalMask(x, y) === 0 || canonicalMask(neighborX, neighborY) === 0) fail(`${path}.boundaryMask`, "invalid canonical Biome boundary metadata");
      const leftBiome = categoryBiomes[currentIndex];
      const rightBiome = categoryBiomes[neighborIndex];
      if (leftBiome !== rightBiome) effectivePairs.add(pairKey(canonicalBiomePair(leftBiome, rightBiome)));
    }
  }
  return Object.freeze({
    value,
    payload,
    sourceBounds,
    data,
    boundaryMask,
    categories,
    categoryBiomes: Object.freeze(categoryBiomes),
    effectivePairs,
    inspectionWork: Object.freeze(work)
  });
}

function valueNoiseCorner(seed, x, y) {
  return hashText32(`${x},${y}`, seed) / 0x100000000 * 2 - 1;
}

function valueNoise2d(seed, x, y) {
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const tx = x - x0, ty = y - y0;
  const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
  const top = valueNoiseCorner(seed, x0, y0) * (1 - sx) + valueNoiseCorner(seed, x0 + 1, y0) * sx;
  const bottom = valueNoiseCorner(seed, x0, y0 + 1) * (1 - sx) + valueNoiseCorner(seed, x0 + 1, y0 + 1) * sx;
  return bottom * sy + top * (1 - sy);
}

function enqueue(distance, queue, index, work) {
  if (distance[index] !== -1) return;
  distance[index] = 0;
  queue[work.tail++] = index;
  work.distanceQueuePushes += 1;
}

function incrementTypedHash(hasher, value, work) {
  const descriptor = `typed:${value.constructor.name}:${value.length}:${value.byteLength}|`;
  work.hashUnits += descriptor.length + value.byteLength;
  hasher.updateTypedArray(value);
}

function incrementTextHash(hasher, value, work) {
  const text = String(value);
  work.hashUnits += text.length;
  hasher.updateText(text);
}

function outputHash(sourceRasterHash, data, transitionStrength, distanceToBoundary, side, density, profiles, work) {
  const rasterHasher = createIncrementalHash32();
  incrementTextHash(rasterHasher, `gate-j-raster|${sourceRasterHash}|` , work);
  incrementTypedHash(rasterHasher, data, work);
  const rasterHash = `ecotone-raster-${rasterHasher.digest().toString(16).padStart(8, "0")}`;
  const planHasher = createIncrementalHash32();
  incrementTextHash(planHasher, "gate-j-plan|", work);
  incrementTextHash(planHasher, sourceRasterHash, work);
  incrementTextHash(planHasher, stableStringify(profiles.map(profileIdentity)), work);
  incrementTypedHash(planHasher, data, work);
  incrementTypedHash(planHasher, transitionStrength, work);
  incrementTypedHash(planHasher, distanceToBoundary, work);
  incrementTypedHash(planHasher, side, work);
  incrementTypedHash(planHasher, density, work);
  return Object.freeze({
    rasterHash,
    planHash: `ecotone-plan-${planHasher.digest().toString(16).padStart(8, "0")}`
  });
}

function outputMemoryBreakdown(cells, categories) {
  const outputBytes = cells * 14;
  const profileMetadataBytes = stableStringify(categories).length * 2;
  return Object.freeze({
    outputCategoryRasterBytes: cells,
    transitionStrengthBytes: cells * Float32Array.BYTES_PER_ELEMENT,
    distanceToBoundaryBytes: cells * Float32Array.BYTES_PER_ELEMENT,
    sideBytes: cells,
    densityBytes: cells * Float32Array.BYTES_PER_ELEMENT,
    distanceScratchBytes: cells * Int32Array.BYTES_PER_ELEMENT,
    queueScratchBytes: cells * Int32Array.BYTES_PER_ELEMENT,
    winnerDistanceScratchBytes: cells * Float32Array.BYTES_PER_ELEMENT,
    winnerProfileScratchBytes: cells,
    profileMetadataBytes,
    hashScratchBytes: 4096,
    canonicalCloneBytes: outputBytes,
    cropOwnershipBytes: outputBytes * 2,
    upstreamSnapshotBytes: 0
  });
}

function sumValues(value) {
  return Object.values(value).reduce((sum, entry) => sum + entry, 0);
}

function metadataProfile(profile) {
  return Object.freeze({
    profileResourceId: profile.profileResourceId,
    canonicalBiomePair: profile.canonicalBiomePair,
    width: profile.width,
    curve: profile.curve,
    material: profile.material,
    decoration: profile.decoration,
    densityPolicy: profile.densityPolicy,
    boundaryNoise: profile.boundaryNoise,
    effectiveBoundaryNoise: profile.effectiveBoundaryNoise,
    ...(profile.boundaryNoise ? { boundaryNoiseSeed: profile.boundaryNoiseSeed } : {}),
    profileDefinitionHash: profile.profileDefinitionHash
  });
}

export class EcotonePlanSet {
  constructor(options = {}) {
    for (const key of Object.keys(options)) if (FORBIDDEN_INPUTS.has(key)) fail(`$options.${key}`, "Gate JはK2/gameplay/downstream inputを受け付けません");
    const biomeArchitecture = options.biomeArchitecture ?? options.biomeAssignment;
    if (!biomeArchitecture) fail("$biomeArchitecture", "Gate I inputが必要です");
    const canonicalBounds = canonicalBoundsHint(options, biomeArchitecture);
    const worldSeed = uint32(options.worldSeed ?? options.seed ?? biomeArchitecture?.worldSeed ?? biomeArchitecture?.set?.worldSeed ?? 0, "$worldSeed");
    const regionIdentity = String(options.regionIdentity ?? options.regionId ?? biomeArchitecture?.regionIdentity ?? biomeArchitecture?.set?.regionIdentity ?? "worldgen45-region");
    const regionIdentityHash = String(options.regionIdentityHash ?? biomeArchitecture?.regionIdentityHash ?? biomeArchitecture?.set?.regionIdentityHash ?? `gate-j-region-${hashText32(stableStringify({ regionIdentity, canonicalBounds })).toString(16).padStart(8, "0")}`);
    const rawProfiles = profileList(options.profiles, "$profiles");
    const normalizedOptions = Object.freeze({
      ...options,
      worldSeed,
      regionIdentity,
      regionIdentityHash
    });
    const profiles = rawProfiles.map((profile, index) => normalizeProfile(profile, index, normalizedOptions));
    const profileIds = new Set();
    const pairOwners = new Map();
    for (const profile of profiles) {
      if (profileIds.has(profile.profileResourceId)) fail("$profiles", `profile resource IDが重複しています: ${profile.profileResourceId}`);
      profileIds.add(profile.profileResourceId);
      const previous = pairOwners.get(profile.canonicalPairKey);
      if (previous) fail("$profiles", `ambiguous ecotone pair: ${previous} / ${profile.profileResourceId}`);
      pairOwners.set(profile.canonicalPairKey, profile.profileResourceId);
    }
    const sortedProfiles = Object.freeze([...profiles].sort((left, right) => {
      const pairOrder = canonicalLexicalCompare(left.canonicalPairKey, right.canonicalPairKey);
      return pairOrder || canonicalLexicalCompare(left.profileResourceId, right.profileResourceId);
    }));
    // This is intentionally the first heavy boundary operation. All Gate J
    // limits above are checked before a Set/Map materializes a Gate I source.
    const preflight = normalizeExecutionOptions(normalizedOptions, canonicalBounds, sortedProfiles);
    const assignment = inspectBiomeAssignment(materializeBiomeArchitectureInput(biomeArchitecture, canonicalBounds), canonicalBounds);
    const effectiveProfiles = Object.freeze(sortedProfiles.filter(profile => assignment.effectivePairs.has(profile.canonicalPairKey)));
    const categories = Object.freeze([
      Object.freeze({ index: 0, id: "none" }),
      ...effectiveProfiles.map((profile, index) => Object.freeze({ index: index + 1, id: profile.profileResourceId, ...metadataProfile(profile) }))
    ]);
    const sourceBiomeArchitectureHash = String(assignment.payload.biomeArchitectureHash);
    const sourceBiomeRasterHash = String(assignment.payload.rasterHash);
    const profileSetDefinitionHash = `ecotone-profile-set-definition-${hashText32(stableStringify(sortedProfiles.map(profileIdentity))).toString(16).padStart(8, "0")}`;
    const ecotoneDefinitionHash = `ecotone-definition-${hashText32(stableStringify({
      version: "worldgen45-gate-j-v1",
      sourceBiomeArchitectureHash,
      sourceBiomeRasterHash,
      canonicalBounds,
      worldSeed,
      regionIdentity,
      regionIdentityHash,
      profileSetDefinitionHash,
      profiles: sortedProfiles.map(profileIdentity)
    })).toString(16).padStart(8, "0")}`;
    this.biomeArchitecture = biomeArchitecture;
    this.assignment = assignment;
    this.profiles = sortedProfiles;
    this.effectiveProfiles = effectiveProfiles;
    this.categories = categories;
    this.bounds = canonicalBounds;
    this.canonicalBounds = canonicalBounds;
    this.regionBounds = canonicalBounds;
    this.canonicalStrategy = "finite-single-window";
    this.worldSeed = worldSeed;
    this.regionIdentity = regionIdentity;
    this.regionIdentityHash = regionIdentityHash;
    this.sourceBiomeArchitectureHash = sourceBiomeArchitectureHash;
    this.sourceBiomeRasterHash = sourceBiomeRasterHash;
    this.profileSetDefinitionHash = profileSetDefinitionHash;
    this.ecotoneDefinitionHash = ecotoneDefinitionHash;
    this.definitionHash = ecotoneDefinitionHash;
    this.preflight = preflight;
    this.maxWork = preflight.maxWork;
    this.maxMemoryBytes = preflight.maxMemoryBytes;
    this.maxOutputCells = preflight.maxOutputCells;
    Object.freeze(this);
  }

  _generate(boundsValue = this.bounds) {
    const generationBounds = normalizeWorldgen45Bounds(boundsValue, "$ecotone.generationBounds");
    if (!sameBounds(generationBounds, this.bounds)) fail("$ecotone.generationBounds", "finite-single-windowではcanonical bounds全体を生成します");
    const cells = generationBounds.width * generationBounds.height;
    const data = new Uint8Array(cells);
    const transitionStrength = new Float32Array(cells);
    const distanceToBoundary = new Float32Array(cells);
    distanceToBoundary.fill(-1);
    const side = new Uint8Array(cells);
    const density = new Float32Array(cells);
    density.fill(-1);
    const distance = new Int32Array(cells);
    const queue = new Int32Array(cells);
    const winnerDistance = new Float32Array(cells);
    winnerDistance.fill(-1);
    const winnerProfile = new Uint8Array(cells);
    winnerProfile.fill(255);
    const work = {
      boundaryEdgeChecks: this.assignment.inspectionWork.boundaryEdgeChecks,
      semanticBiomePairChecks: this.assignment.inspectionWork.semanticBiomePairChecks,
      profileBoundarySeedChecks: 0,
      distanceQueuePushes: 0,
      distanceQueuePops: 0,
      distanceNeighborChecks: 0,
      noiseEvaluations: 0,
      curveEvaluations: 0,
      densityEvaluations: 0,
      candidateComparisons: 0,
      hashUnits: 0
    };
    const semanticAt = index => {
      const x = generationBounds.x + (index % generationBounds.width);
      const y = generationBounds.y + Math.floor(index / generationBounds.width);
      const sourceIndex = indexAt(this.assignment.sourceBounds, x, y);
      return this.assignment.categoryBiomes[Number(this.assignment.data[sourceIndex])];
    };
    const cellIndex = (x, y) => indexAt(generationBounds, x, y);
    for (const [profileIndex, profile] of this.effectiveProfiles.entries()) {
      distance.fill(-1);
      const seedWork = { tail: 0, distanceQueuePushes: 0 };
      const pair = profile.canonicalBiomePair;
      const maxReach = Math.ceil(profile.width * (1 + (profile.boundaryNoise?.amplitude ?? 0)));
      for (let y = generationBounds.y; y < generationBounds.y + generationBounds.height; y++) for (let x = generationBounds.x; x < generationBounds.x + generationBounds.width; x++) {
        const current = cellIndex(x, y);
        const currentBiome = semanticAt(current);
        for (const [offsetX, offsetY] of NEIGHBORS_4) {
          work.profileBoundarySeedChecks += 1;
          const neighborX = x + offsetX;
          const neighborY = y + offsetY;
          if (neighborX < generationBounds.x || neighborY < generationBounds.y || neighborX >= generationBounds.x + generationBounds.width || neighborY >= generationBounds.y + generationBounds.height) continue;
          const neighbor = cellIndex(neighborX, neighborY);
          const neighborBiome = semanticAt(neighbor);
          if (currentBiome === neighborBiome) continue;
          if (pairKey(canonicalBiomePair(currentBiome, neighborBiome)) !== profile.canonicalPairKey) continue;
          enqueue(distance, queue, current, seedWork);
          enqueue(distance, queue, neighbor, seedWork);
        }
      }
      work.distanceQueuePushes += seedWork.distanceQueuePushes;
      let head = 0;
      while (head < seedWork.tail) {
        const current = queue[head++];
        work.distanceQueuePops += 1;
        const x = generationBounds.x + (current % generationBounds.width);
        const y = generationBounds.y + Math.floor(current / generationBounds.width);
        const currentDistance = distance[current];
        for (const [offsetX, offsetY] of NEIGHBORS_4) {
          work.distanceNeighborChecks += 1;
          const neighborX = x + offsetX;
          const neighborY = y + offsetY;
          if (neighborX < generationBounds.x || neighborY < generationBounds.y || neighborX >= generationBounds.x + generationBounds.width || neighborY >= generationBounds.y + generationBounds.height) continue;
          const neighbor = cellIndex(neighborX, neighborY);
          const biome = semanticAt(neighbor);
          if (biome !== pair[0] && biome !== pair[1]) continue;
          if (currentDistance + 1 > maxReach) continue;
          if (distance[neighbor] !== -1) continue;
          distance[neighbor] = currentDistance + 1;
          queue[seedWork.tail++] = neighbor;
          work.distanceQueuePushes += 1;
        }
      }
      const noise = profile.boundaryNoise;
      for (let y = generationBounds.y; y < generationBounds.y + generationBounds.height; y++) for (let x = generationBounds.x; x < generationBounds.x + generationBounds.width; x++) {
        const current = cellIndex(x, y);
        const rawDistance = distance[current];
        if (rawDistance < 0) continue;
        let effectiveDistance = rawDistance;
        if (!noise && rawDistance >= profile.width) continue;
        if (noise) {
          work.noiseEvaluations += 1;
          const noiseValue = valueNoise2d(noiseSeedFor(profile), x * noise.scale, y * noise.scale);
          effectiveDistance = Math.max(0, rawDistance - noiseValue * noise.amplitude * profile.width);
        }
        const rawStrength = clamp01(1 - effectiveDistance / profile.width);
        if (!(rawStrength > 0)) continue;
        work.curveEvaluations += 1;
        const strength = Math.fround(blendCurve(profile.curve, rawStrength));
        if (!(strength > 0)) continue;
        work.candidateComparisons += 1;
        const effectiveDistanceRounded = Math.fround(effectiveDistance);
        const hasWinner = data[current] !== 0;
        const currentProfile = winnerProfile[current];
        const wins = !hasWinner
          || strength > transitionStrength[current]
          || (strength === transitionStrength[current] && (
            effectiveDistanceRounded < winnerDistance[current]
            || (effectiveDistanceRounded === winnerDistance[current] && profileIndex < currentProfile)
          ));
        if (!wins) continue;
        transitionStrength[current] = strength;
        winnerDistance[current] = effectiveDistanceRounded;
        winnerProfile[current] = profileIndex;
        data[current] = profileIndex + 1;
        distanceToBoundary[current] = rawDistance;
        const biome = semanticAt(current);
        side[current] = biome === profile.canonicalBiomePair[0] ? 1 : biome === profile.canonicalBiomePair[1] ? 2 : 0;
        if (profile.density.kind === "constant") density[current] = Math.fround(profile.density.value);
        else if (profile.density.kind === "range") {
          work.densityEvaluations += 1;
          const densityT = densityCurve(profile.density.curve, rawStrength);
          density[current] = Math.fround(profile.density.min + (profile.density.max - profile.density.min) * densityT);
        } else density[current] = -1;
      }
    }
    // A profile without a density policy has no override.  Keep the sentinel
    // finite and distinguish it from a real zero-density policy.
    for (let index = 0; index < cells; index++) if (data[index] !== 0 && density[index] === 0 && this.effectiveProfiles[data[index] - 1].density.kind === "none") density[index] = -1;
    const hashes = outputHash(this.sourceBiomeRasterHash, data, transitionStrength, distanceToBoundary, side, density, this.effectiveProfiles, work);
    const observed = Object.freeze({ ...work });
    const observedTotal = sumValues(observed);
    for (const [key, value] of Object.entries(observed)) if (value > this.preflight.work[key]) fail("$ecotone.work", `${key}がupper boundを超えました: ${value} > ${this.preflight.work[key]}`);
    if (observedTotal > this.preflight.workUpperBound) fail("$ecotone.work", `observed workがupper boundを超えました: ${observedTotal} > ${this.preflight.workUpperBound}`);
    const memoryBreakdown = outputMemoryBreakdown(cells, this.categories);
    const memoryEstimateBytes = sumValues(memoryBreakdown);
    if (memoryEstimateBytes > this.preflight.memoryUpperBound) fail("$ecotone.memory", `memory estimateがpreflight upper boundを超えました: ${memoryEstimateBytes} > ${this.preflight.memoryUpperBound}`);
    const provenance = Object.freeze({
      gate: "J",
      layer: "ecotone",
      version: "worldgen45-gate-j-v1",
      canonicalBounds: this.bounds,
      worldSeed: this.worldSeed,
      regionIdentity: this.regionIdentity,
      sourceBiomeArchitectureHash: this.sourceBiomeArchitectureHash,
      sourceBiomeRasterHash: this.sourceBiomeRasterHash,
      declaredProfiles: Object.freeze(this.profiles.map(profile => profile.profileResourceId)),
      effectiveProfiles: Object.freeze(this.effectiveProfiles.map(profile => profile.profileResourceId)),
      boundaryRule: "4-neighbor-canonical",
      boundaryMetadataSource: "Gate I canonical assignment",
      gameplayEffects: false,
      forbiddenInputs: Object.freeze(["K2", "road", "route", "infrastructure", "gameplay"])
    });
    const payload = {
      bounds: this.bounds,
      width: this.bounds.width,
      height: this.bounds.height,
      data,
      categories: this.categories,
      categoryTable: this.categories,
      cellMetadataKeys: Object.freeze(["transitionStrength", "distanceToBoundary", "side", "density"]),
      transitionStrength,
      distanceToBoundary,
      side,
      density,
      profileSetDefinitionHash: this.profileSetDefinitionHash,
      ecotoneDefinitionHash: this.ecotoneDefinitionHash,
      definitionHash: this.ecotoneDefinitionHash,
      ecotonePlanHash: hashes.planHash,
      rasterHash: hashes.rasterHash,
      sourceBiomeArchitectureHash: this.sourceBiomeArchitectureHash,
      sourceBiomeRasterHash: this.sourceBiomeRasterHash,
      boundaryRule: "4-neighbor-canonical",
      provenance,
      work: Object.freeze({ observed, upperBound: this.preflight.work, observedTotal, upperBoundTotal: this.preflight.workUpperBound }),
      workUpperBound: this.preflight.workUpperBound,
      memoryEstimateBytes,
      memoryUpperBound: this.preflight.memoryUpperBound,
      memoryBreakdown,
      preflight: Object.freeze({
        cells: this.preflight.cells,
        workUpperBound: this.preflight.workUpperBound,
        memoryUpperBound: this.preflight.memoryUpperBound,
        memoryBreakdown: this.preflight.memory
      })
    };
    return createTypedValue("categorical-field", payload, { path: "$ecotone.materialize" });
  }

  materialize(boundsValue = this.bounds) {
    const target = normalizeWorldgen45Bounds(boundsValue, "$ecotone.materialize.bounds");
    if (!boundsContains(this.bounds, target)) fail("$ecotone.materialize.bounds", "canonical bounds外です");
    return this.createFixedMap({ cacheLimit: Infinity }).get(target);
  }

  createFixedMap(options = {}) {
    return new EcotonePlanMap(this, "fixed", options);
  }

  createChunkedMap(options = {}) {
    return new EcotonePlanMap(this, "chunked", options);
  }

  createFixed(options = {}) {
    return this.createFixedMap(options);
  }

  createChunked(options = {}) {
    return this.createChunkedMap(options);
  }
}

function noiseSeedFor(profile) {
  return profile.boundaryNoiseSeed;
}

export class EcotonePlanMap {
  constructor(set, backend, options = {}) {
    if (!(set instanceof EcotonePlanSet)) fail("$ecotone.map", "EcotonePlanSetが必要です");
    if (![`fixed`, `chunked`].includes(backend)) fail("$ecotone.map.backend", "fixedまたはchunkedが必要です");
    this.set = set;
    this.mode = backend;
    this.backend = backend;
    this.bounds = set.bounds;
    this.regionBounds = set.bounds;
    const mapOptions = {
      ...options,
      bounds: set.bounds,
      regionBounds: set.bounds,
      canonicalBounds: set.bounds,
      canonicalStrategy: "finite-single-window",
      valueType: "categorical-field",
      worldSeed: set.worldSeed,
      regionId: set.regionIdentity,
      regionIdentityHash: set.regionIdentityHash,
      pipelineId: "ecotone-gate-j",
      pipelineIdentityHash: set.ecotoneDefinitionHash,
      definitionHash: set.ecotoneDefinitionHash,
      nodeId: "ecotone-plan",
      maxMemoryBytes: options.maxMemoryBytes ?? set.maxMemoryBytes,
      maxOutputCells: options.maxOutputCells ?? set.maxOutputCells,
      generate: invocation => set._generate(invocation.generationBounds || invocation.bounds || set.bounds)
    };
    this._map = backend === "fixed"
      ? createFixedGeographyMap(mapOptions)
      : createChunkedGeographyMap({ ...mapOptions, chunkSize: options.chunkSize, cacheLimit: options.cacheLimit });
  }

  get(requestedBounds = this.bounds) {
    return this._map.get(requestedBounds);
  }

  getValue(requestedBounds = this.bounds) {
    return this.get(requestedBounds);
  }

  getChunk(chunkX, chunkY) {
    if (this.mode !== "chunked") fail("$ecotone.map", "fixed mapにはchunk取得がありません");
    return this._map.getChunk(chunkX, chunkY);
  }

  ensureRegion(requestedBounds = this.bounds) {
    return this.get(requestedBounds);
  }

  valueAt(x, y) {
    return this._map.valueAt(x, y);
  }

  sample(x, y) {
    return this.valueAt(x, y);
  }

  windowKeys() {
    return this._map.windowKeys();
  }

  cacheStats() {
    return this._map.cacheStats();
  }

  clearCanonicalWindowCache() {
    return this._map.clearCanonicalWindowCache();
  }

  clearGeneratedWindows() {
    return this._map.clearGeneratedWindows?.() ?? this.clearCanonicalWindowCache();
  }

  clearCache() {
    return this._map.clearCache();
  }

  get generationCount() {
    return this._map.generationCount;
  }

  get generatedWindowCount() {
    return this._map.generatedWindowCount;
  }

  get totalGeneratedWindowCount() {
    return this._map.totalGeneratedWindowCount;
  }

  get chunkCacheSize() {
    return this._map.chunkCacheSize;
  }
}

export function createEcotonePlanSet(options = {}) {
  return new EcotonePlanSet(options);
}

export const createFormalEcotonePlan = createEcotonePlanSet;
export const createEcotonePlan = createEcotonePlanSet;

export function materializeEcotonePlan(options = {}) {
  const set = createEcotonePlanSet(options);
  return set.materialize(options.requestedBounds ?? set.bounds);
}
