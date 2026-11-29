// R1's explicit selectors are separate from legacy meta/UI Random and special.
// This module never calls an ambient RNG or synthesizes a World.
import releaseCatalog from './mme-release-candidates.generated.json' with { type: 'json' };
import { canonicalMMESerialize, mmeSha256Hex } from './worldgen45/mme-contract.js';

export const MME_SELECTOR_VERSION = 'mme-selector-v1';
export const MME_ENTRY_POINTS = Object.freeze([
  Object.freeze({ id: 'mega-discovery', name: 'Mega Discovery' }),
  Object.freeze({ id: 'theme-random', name: 'Theme Random' }),
  Object.freeze({ id: 'geography-random', name: 'Geography Random' }),
  Object.freeze({ id: 'mega-chaos', name: 'Mega Chaos' })
]);
const entryIds = new Set(MME_ENTRY_POINTS.map(entry => entry.id));
const HASH = /^[a-f0-9]{64}$/;
const DEFAULT_COSTS = Object.freeze(['light', 'medium']);
const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const text = value => typeof value === 'string' && value.length > 0;
const clone = value => JSON.parse(canonicalMMESerialize(value));
function freeze(value) {
  if (value && typeof value === 'object') {
    for (const item of Object.values(value)) freeze(item);
    Object.freeze(value);
  }
  return value;
}
function ordered(candidates) {
  return [...candidates].sort((a, b) => compare(String(a?.logicalWorldId), String(b?.logicalWorldId))
    || compare(canonicalMMESerialize(a), canonicalMMESerialize(b)));
}

// R0 emits rows in this canonical order already, so this digest equals its
// documented hash. Reordering a presentation array does not change its identity.
export function hashMMESelectorCatalog(catalog) {
  const { catalogHash, ...document } = catalog;
  return mmeSha256Hex(canonicalMMESerialize({ ...document, worlds: ordered(document.worlds) }));
}
export function hashWorldCandidates(candidates) {
  return mmeSha256Hex(canonicalMMESerialize({ schemaVersion: 'mme-r1-explicit-candidates-v1', candidates: ordered(candidates) }));
}
export const MME_RELEASE_CATALOG = freeze(releaseCatalog);
const releaseHash = hashMMESelectorCatalog(MME_RELEASE_CATALOG);
if (releaseHash !== MME_RELEASE_CATALOG.catalogHash) throw new TypeError('R1 release candidate catalog hash mismatch');

function response(identity, code, reason, extra = {}) {
  return freeze({ ...identity, ok: code === 'SELECTED', code, reason, selected: null, ...extra });
}
function candidateProblem(candidate) {
  if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)
    || !text(candidate.logicalWorldId) || !text(candidate.category) || !text(candidate.geographyFamily)) return 'Candidate needs logical World, category and geography identity';
  if (!text(candidate.costTier) || !Number.isSafeInteger(candidate.rarityWeight) || candidate.rarityWeight < 1) return 'Candidate needs an explicit cost tier and positive safe integer rarity weight';
  if (!Array.isArray(candidate.requiredPackIds) || candidate.requiredPackIds.some(id => !text(id))) return 'Candidate needs an explicit required pack ID list';
  const lifecycle = candidate.runLifecycle;
  if (!lifecycle || lifecycle.firstFloor !== 1 || !Number.isSafeInteger(lifecycle.lastFloor) || lifecycle.lastFloor < 1
    || lifecycle.onTerminal !== 'existing-clear-behavior' || lifecycle.unsupportedFloor !== 'reject') return 'Candidate needs a finite World-specific Floor contract';
  return null;
}
function logicalSignature(candidate) {
  // Fixed/Chunked copies are presentation variants, never extra draw tickets.
  const { representation, catalogRepresentation, ...identity } = candidate;
  return canonicalMMESerialize(identity);
}
function unit(identity, stage) {
  const digest = mmeSha256Hex(canonicalMMESerialize({ ...identity, stage }));
  return parseInt(digest.slice(0, 13), 16) / 0x10000000000000;
}
function selectUniform(items, identity, stage) {
  return items[Math.floor(unit(identity, stage) * items.length)];
}

/**
 * Shared bounded engine for an EXPLICIT candidate set. Hybrid may add ordinary
 * single-Floor sessions here; this does not modify any legacy/default catalog.
 * `catalogHash` identifies the caller's immutable candidate contract. Use
 * hashWorldCandidates() when constructing that contract, and save it with it.
 */
export function selectWorldCandidate({ candidates, catalogHash, selectorVersion = MME_SELECTOR_VERSION,
  entryPoint = 'mugen-hybrid', seed, drawIndex, availablePackIds = [],
  allowedCostTiers = DEFAULT_COSTS, themeCategory = null, geographyFamily = null } = {}) {
  const identity = { selectorVersion, catalogHash: catalogHash ?? null, entryPoint, seed: seed ?? null, drawIndex: drawIndex ?? null };
  if (selectorVersion !== MME_SELECTOR_VERSION) return response(identity, 'E_SELECTOR_VERSION', 'Unsupported selector version');
  if (!HASH.test(catalogHash || '')) return response(identity, 'E_CATALOG_HASH', 'A SHA-256 candidate catalog identity is required');
  if (!Number.isSafeInteger(seed) || seed < 0 || seed > 0xffffffff || !Number.isSafeInteger(drawIndex) || drawIndex < 0) {
    return response(identity, 'E_DRAW_IDENTITY', 'Seed must be uint32 and draw index a nonnegative safe integer');
  }
  if (!entryIds.has(entryPoint) && entryPoint !== 'mugen-hybrid') return response(identity, 'E_ENTRY_POINT', 'Unknown explicit selector entry point');
  if (entryPoint === 'theme-random' && !text(themeCategory)) return response(identity, 'E_THEME_REQUIRED', 'Theme Random requires an explicit theme category');
  if (entryPoint === 'geography-random' && !text(geographyFamily)) return response(identity, 'E_GEOGRAPHY_REQUIRED', 'Geography Random requires an explicit geography family');
  if (!Array.isArray(candidates) || !Array.isArray(availablePackIds) || availablePackIds.some(id => !text(id))
    || !Array.isArray(allowedCostTiers) || allowedCostTiers.some(tier => !text(tier))) return response(identity, 'E_SELECTOR_INPUT', 'Explicit candidate, pack ID and cost tier arrays are required');
  const packs = new Set(availablePackIds), costs = new Set(allowedCostTiers);
  const groups = new Map(), excluded = [];
  let duplicateRepresentations = 0;
  try {
    for (const raw of candidates) {
      const problem = candidateProblem(raw);
      if (problem) return response(identity, 'E_CANDIDATE', problem);
      const candidate = clone(raw), id = candidate.logicalWorldId;
      if (!groups.has(id)) groups.set(id, []);
      groups.get(id).push(candidate);
    }
    const eligible = [];
    for (const id of [...groups.keys()].sort(compare)) {
      const variants = groups.get(id).sort((a, b) => compare(canonicalMMESerialize(a), canonicalMMESerialize(b)));
      if (new Set(variants.map(logicalSignature)).size !== 1) {
        excluded.push({ logicalWorldId: id, code: 'LOGICAL_ID_CONFLICT', reason: 'Representations disagree on the logical World contract' });
        continue;
      }
      duplicateRepresentations += variants.length - 1;
      const candidate = variants[0];
      const missingPackIds = [...new Set(candidate.requiredPackIds.filter(pack => !packs.has(pack)))].sort(compare);
      if (missingPackIds.length) {
        excluded.push({ logicalWorldId: id, code: 'MISSING_PACK', reason: 'Required candidate pack is unavailable', missingPackIds });
      } else if (!costs.has(candidate.costTier)) {
        excluded.push({ logicalWorldId: id, code: 'COST_FILTER', reason: `Cost tier '${candidate.costTier}' is excluded` });
      } else if (themeCategory !== null && candidate.category !== themeCategory) {
        excluded.push({ logicalWorldId: id, code: 'THEME_FILTER', reason: 'Candidate is outside the requested theme' });
      } else if (geographyFamily !== null && candidate.geographyFamily !== geographyFamily) {
        excluded.push({ logicalWorldId: id, code: 'GEOGRAPHY_FILTER', reason: 'Candidate is outside the requested geography family' });
      } else eligible.push(candidate);
    }
    const trace = { inputCount: candidates.length, logicalCount: groups.size, eligibleCount: eligible.length,
      duplicateRepresentations, excluded, category: null, geographyFamily: null, worldWeight: null, totalWorldWeight: null };
    if (!eligible.length) return response(identity, 'E_NO_CANDIDATES', 'No World satisfies the pack, cost and requested category/geography filters', { trace });
    const entropy = { ...identity, themeCategory, geographyFamily, allowedCostTiers: [...costs].sort(compare) };
    const categories = [...new Set(eligible.map(candidate => candidate.category))].sort(compare);
    const category = selectUniform(categories, entropy, 'category');
    const inCategory = eligible.filter(candidate => candidate.category === category);
    const families = [...new Set(inCategory.map(candidate => candidate.geographyFamily))].sort(compare);
    const family = selectUniform(families, entropy, 'geography');
    const worlds = inCategory.filter(candidate => candidate.geographyFamily === family);
    const total = worlds.reduce((sum, candidate) => sum + candidate.rarityWeight, 0);
    if (!Number.isSafeInteger(total)) return response(identity, 'E_RARITY_TOTAL', 'World rarity weight total exceeds the safe integer budget', { trace });
    const ticket = Math.floor(unit(entropy, 'world') * total);
    let cumulative = 0, selected = worlds[worlds.length - 1];
    for (const candidate of worlds) {
      cumulative += candidate.rarityWeight;
      if (ticket < cumulative) { selected = candidate; break; }
    }
    return response(identity, 'SELECTED', 'Selected category, geography family and curated World', { selected,
      trace: { ...trace, category, geographyFamily: family, worldWeight: selected.rarityWeight, totalWorldWeight: total } });
  } catch (error) {
    return response(identity, 'E_CANDIDATE', `Candidate catalog cannot be represented as canonical JSON: ${error.message}`);
  }
}

/** Four MME-only entry points. Admission is separate from strict Host startup. */
export function selectMMEWorld({ catalog = MME_RELEASE_CATALOG, runtimeCatalog = null, ...options } = {}) {
  const entryPoint = options.entryPoint ?? 'mega-discovery';
  const identity = { selectorVersion: options.selectorVersion ?? MME_SELECTOR_VERSION,
    catalogHash: catalog?.catalogHash ?? null, entryPoint, seed: options.seed ?? null, drawIndex: options.drawIndex ?? null };
  if (!entryIds.has(entryPoint)) return response(identity, 'E_ENTRY_POINT', 'Only the four explicit MME entry points are accepted');
  try {
    if (catalog?.schemaVersion !== 'mme-r0-release-candidates-v1' || !Array.isArray(catalog.worlds)
      || !HASH.test(catalog.catalogHash || '') || (catalog !== MME_RELEASE_CATALOG && hashMMESelectorCatalog(catalog) !== catalog.catalogHash)) {
      return response(identity, 'E_CATALOG_HASH', 'Release candidate catalog is absent, unsupported or its hash changed');
    }
    if (runtimeCatalog !== null && !Array.isArray(runtimeCatalog)) return response(identity, 'E_SELECTOR_INPUT', 'Strict runtime catalog must be an array');
    const runtime = runtimeCatalog === null ? null : new Map(runtimeCatalog.map(row => [row.logicalWorldId, row]));
    const rejected = [];
    const candidates = catalog.worlds.filter(candidate => {
      if (!runtime) return true;
      const row = runtime.get(candidate.logicalWorldId);
      const matches = row?.selectable === true && row.compiledDescriptor?.sha256 === candidate.compiledDescriptorSha256
        && row.geography?.worldGeographyRef === candidate.worldGeographyRef;
      if (!matches) rejected.push({ logicalWorldId: candidate.logicalWorldId, code: 'RUNTIME_CATALOG_UNAVAILABLE',
        reason: row?.disabledReason || 'Strict runtime catalog does not admit this exact World descriptor/resource' });
      return matches;
    });
    const result = selectWorldCandidate({ ...options, entryPoint, catalogHash: catalog.catalogHash, candidates });
    if (!rejected.length) return result;
    return freeze({ ...result, trace: { ...result.trace, runtimeRejected: rejected } });
  } catch (error) {
    return response(identity, 'E_CATALOG_HASH', `Release candidate catalog is invalid: ${error.message}`);
  }
}
