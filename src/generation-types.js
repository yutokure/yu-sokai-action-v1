import { isMMELogicalWorldEntry } from "./mme-catalog-marker.js";

export const GAMEPLAY_GENERATION_KINDS = Object.freeze([
  "generator",
  "fixed-map",
  "catalog-recipe",
  "world-composition"
]);

export const GAMEPLAY_GENERATION_KIND_LABELS = Object.freeze({
  generator: "Generator",
  "fixed-map": "Fixed",
  "catalog-recipe": "Recipe",
  "world-composition": "World"
});

export const RANDOM_GAMEPLAY_GENERATION_WEIGHTS = Object.freeze({
  generator: 80,
  recipe: 15,
  world: 5
});

const KIND_SET = new Set(GAMEPLAY_GENERATION_KINDS);
const MME_LOCAL_PACKAGE_ID = /^mega-mega-expansion-(?:core|t(?:0[1-9]|1[0-9]|2[0-4]))$/;

function ownDataValue(object, key) {
  if (!object || typeof object !== "object") return undefined;
  const descriptor = Object.getOwnPropertyDescriptor(object, key);
  return descriptor && Object.hasOwn(descriptor, "value") ? descriptor.value : undefined;
}

function hasOwnPropertyDescriptor(object, key) {
  return Boolean(object && typeof object === "object" && Object.getOwnPropertyDescriptor(object, key));
}

function normalizedPackageId(value) {
  return typeof value === "string" ? value.normalize("NFKC").trim().toLowerCase() : "";
}

function entryOwnerPackageId(entry) {
  const sourcePackId = normalizedPackageId(ownDataValue(entry, "sourcePackId"));
  if (sourcePackId) return sourcePackId;
  const id = ownDataValue(entry, "id");
  if (typeof id !== "string") return "";
  const separator = id.indexOf(":");
  return separator > 0 ? normalizedPackageId(id.slice(0, separator)) : "";
}

function isMMELocalPackageEntry(entry) {
  return MME_LOCAL_PACKAGE_ID.test(entryOwnerPackageId(entry));
}

function isGeneratorCatalogEntry(entry, catalogKind) {
  const kindDescriptor = entry && typeof entry === "object"
    ? Object.getOwnPropertyDescriptor(entry, "kind")
    : undefined;
  if (kindDescriptor) {
    if (!Object.hasOwn(kindDescriptor, "value")) return false;
    return kindDescriptor.value === "generator";
  }
  if (catalogKind === "legacy-generator") return !hasOwnPropertyDescriptor(entry, "fixedImage");
  if (catalogKind === "mod3-legacy") {
    // Mod3Runtime.catalog() emits Generator rows with a `profile` property and
    // FixedMap rows with `fixedImage`; neither row carries `kind`.
    return hasOwnPropertyDescriptor(entry, "profile") && !hasOwnPropertyDescriptor(entry, "fixedImage");
  }
  return false;
}

export function normalizeGenerationType(value, { legacyKind = "generator" } = {}) {
  if (typeof value === "string") {
    const id = value.trim();
    return id && KIND_SET.has(legacyKind) ? Object.freeze({ kind: legacyKind, id }) : null;
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const kind = typeof value.kind === "string" ? value.kind : "";
  const id = typeof value.id === "string" ? value.id.trim() : "";
  return KIND_SET.has(kind) && id ? Object.freeze({ kind, id }) : null;
}

export function generationTypeKey(value) {
  const normalized = normalizeGenerationType(value);
  return normalized ? `${normalized.kind}:${normalized.id}` : "";
}

export function generationTypeFromCatalog(value, catalog, { legacyKind = "generator" } = {}) {
  const entries = Array.isArray(catalog) ? catalog : [];
  if (value && typeof value === "object") {
    const normalized = normalizeGenerationType(value, { legacyKind });
    if (!normalized) return null;
    const match = entries.find(entry => entry?.kind === normalized.kind && entry?.id === normalized.id);
    return match ? Object.freeze({ kind: match.kind, id: match.id }) : null;
  }
  if (typeof value !== "string" || !value.trim()) return null;
  const keyMatch = entries.find(entry => entry?.key === value);
  if (keyMatch) return Object.freeze({ kind: keyMatch.kind, id: keyMatch.id });
  const id = value.trim();
  // Legacy createWorld(id) resolved an ID collision to FixedMap first. Keep
  // that behavior while refusing to reinterpret an untyped old ID as a
  // Recipe/Composition.
  const preferred = entries.find(entry => entry?.kind === "fixed-map" && entry?.id === id)
    || entries.find(entry => entry?.kind === legacyKind && entry?.id === id);
  return preferred ? Object.freeze({ kind: preferred.kind, id: preferred.id }) : null;
}

export function generationCatalogEntry(value, catalog) {
  const normalized = generationTypeFromCatalog(value, catalog);
  return normalized
    ? (catalog || []).find(entry => entry?.kind === normalized.kind && entry?.id === normalized.id) || null
    : null;
}

export function pickWeightedGenerationType(pool, catalog, weights, rng) {
  const candidates = pool.map(value => {
    const entry = generationCatalogEntry(value, catalog);
    return entry ? { entry, weight: Math.max(0, Math.min(10, Number(weights?.[entry.key] ?? weights?.[entry.id]) || 0)) } : null;
  }).filter(candidate => candidate?.weight > 0);
  if (!candidates.length) return null;
  const total = candidates.reduce((sum, candidate) => sum + candidate.weight, 0);
  let roll = rng() * total;
  for (const candidate of candidates) {
    roll -= candidate.weight;
    if (roll <= 0) return Object.freeze({ kind: candidate.entry.kind, id: candidate.entry.id });
  }
  const selected = candidates.at(-1).entry;
  return Object.freeze({ kind: selected.kind, id: selected.id });
}

export function randomGenerationGroup(kind) {
  if (kind === "catalog-recipe") return "recipe";
  if (kind === "world-composition") return "world";
  return "generator";
}

export function legacyRandomGameplayCandidates(catalog, { includeWorldgen45 = false } = {}) {
  return (Array.isArray(catalog) ? catalog : []).filter(entry => {
    if (!entry || isMMELogicalWorldEntry(entry) || typeof entry.id !== "string" || !entry.id) return false;
    // Category-owned local resources are implementation details, not Random choices.
    if (isMMELocalPackageEntry(entry)) return false;
    if (!includeWorldgen45 && entry.sourceSystem === "worldgen45") return false;
    return KIND_SET.has(entry.kind || "generator");
  });
}

// Hide MME-local generators from app-facing catalogs without invoking lazy
// Geography getters owned by the host runtime.
export function withoutMMELocalGenerators(catalog, { catalogKind = "gameplay-generation" } = {}) {
  if (!Array.isArray(catalog)) return [];
  let changed = false;
  const descriptors = [];
  for (let index = 0; index < catalog.length; index++) {
    const descriptor = Object.getOwnPropertyDescriptor(catalog, String(index));
    if (!descriptor) continue;
    const entry = Object.hasOwn(descriptor, "value") ? descriptor.value : undefined;
    if (isGeneratorCatalogEntry(entry, catalogKind) && isMMELocalPackageEntry(entry)) changed = true;
    else descriptors.push(descriptor);
  }
  if (!changed) return catalog;
  const result = [];
  for (const descriptor of descriptors) Object.defineProperty(result, String(result.length), descriptor);
  return Object.isFrozen(catalog) ? Object.freeze(result) : result;
}

// Uses exactly one RNG sample. When only Generator/Fixed entries exist this is
// byte-for-byte equivalent to the former floor(rng() * entries.length) picker.
export function pickRandomGameplayGeneration(
  rng,
  catalog,
  weights = RANDOM_GAMEPLAY_GENERATION_WEIGHTS,
  { includeWorldgen45 = false } = {}
) {
  const entries = legacyRandomGameplayCandidates(catalog, { includeWorldgen45 });
  if (!entries.length) return null;
  const groups = ["generator", "recipe", "world"].map(group => ({
    group,
    weight: Math.max(0, Number(weights?.[group]) || 0),
    entries: entries.filter(entry => randomGenerationGroup(entry.kind || "generator") === group)
  })).filter(group => group.weight > 0 && group.entries.length);
  if (!groups.length) return null;
  const total = groups.reduce((sum, group) => sum + group.weight, 0);
  const sample = Math.max(0, Math.min(1 - Number.EPSILON, Number(rng?.()) || 0));
  const scaled = sample * total;
  let start = 0;
  for (const group of groups) {
    const end = start + group.weight;
    if (scaled < end) {
      const within = (scaled - start) / group.weight;
      return group.entries[Math.min(group.entries.length - 1, Math.floor(within * group.entries.length))];
    }
    start = end;
  }
  return groups.at(-1).entries.at(-1);
}
