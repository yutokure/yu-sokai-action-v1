import { generationTypeKey, legacyRandomGameplayCandidates } from './generation-types.js';
import { MME_RELEASE_CATALOG } from './mme-selector.js';
import { canonicalMMESerialize, mmeSha256Hex } from './worldgen45/mme-contract.js';

export const LEGACY_POOL_SELECTOR_VERSION = 'mugen-integrated-selector-v1';
export const CURRENT_POOL_SELECTOR_VERSION = 'mugen-family-selector-v2';
export const MUGEN_SELECTION_FAMILIES = Object.freeze(['generator', 'legacy', 'biome', 'recipe', 'fantasy-realms', 'wg45', 'mme']);
const sourceGroups = ['LEGACY', 'WG45', 'MME'];
const fantasyPacks = new Set(['fantasy-realms-core', 'fantasy-realms-golden-recipes', 'fantasy-realms-worldgen-compositions',
  'fantasy-sylvan', 'fantasy-crown', 'fantasy-arcane', 'fantasy-celestial', 'fantasy-sunlands', 'fantasy-jade',
  'fantasy-frost', 'fantasy-deepforge', 'fantasy-tidemire', 'fantasy-ruins', 'fantasy-shadow', 'fantasy-infernal']);
const worldgen45Kinds = new Set(['worldGeography', 'algorithmKernel', 'algorithmPipeline']);
const mmePack = /^mega-mega-expansion-(?:core|t\d\d)$/;
const declaredFamilyTag = 'mugen-family-';
const ordinaryFamilies = MUGEN_SELECTION_FAMILIES.filter(family => family !== 'mme');
const legacySources = ['legacy', 'legacy-addon', 'legacy-v1'];
const recipeKinds = ['catalog-recipe', 'world-composition'];
const singleFloor = Object.freeze({
  firstFloor: 1, lastFloor: 1, onTerminal: 'existing-clear-behavior', unsupportedFloor: 'reject'
});
const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const hash = value => mmeSha256Hex(canonicalMMESerialize(value));
const present = value => typeof value === 'string' && value.length > 0;

export function isPlayableVisitLifecycle(lifecycle) {
  if (lifecycle?.firstFloor !== 1 || !Number.isSafeInteger(lifecycle.lastFloor) || lifecycle.lastFloor < 1
    || lifecycle.onTerminal !== 'existing-clear-behavior' || lifecycle.unsupportedFloor !== 'reject') return false;
  const stages = lifecycle.availableFloors;
  if (stages !== undefined) {
    if (!Array.isArray(stages) || !stages.length || stages.at(-1) !== lifecycle.lastFloor) return false;
    let previous = 0;
    for (const floor of stages) {
      if (!Number.isSafeInteger(floor) || floor <= previous) return false;
      previous = floor;
    }
  }
  if (lifecycle.authoredFloorSizes !== undefined) {
    if (!lifecycle.authoredFloorSizes || typeof lifecycle.authoredFloorSizes !== 'object' || Array.isArray(lifecycle.authoredFloorSizes)) return false;
    const sizes = Object.entries(lifecycle.authoredFloorSizes);
    if (sizes.length !== (stages?.length ?? lifecycle.lastFloor)) return false;
    for (const [key, size] of sizes) {
      const floor = Number(key);
      if (String(floor) !== key || !Number.isSafeInteger(floor) || floor < 1 || floor > lifecycle.lastFloor
        || stages && !stages.includes(floor) || !Number.isSafeInteger(size?.width) || size.width < 15
        || !Number.isSafeInteger(size?.height) || size.height < 15) return false;
    }
  }
  return true;
}

export function isPlayableVisitFloor(lifecycle, floor) {
  return isPlayableVisitLifecycle(lifecycle) && Number.isSafeInteger(floor) && floor >= lifecycle.firstFloor
    && floor <= lifecycle.lastFloor && (lifecycle.availableFloors?.includes(floor) ?? true);
}

export function playableVisitLegacySize(lifecycle, floor) {
  const size = lifecycle?.authoredFloorSizes?.[floor] ?? null;
  if (size && (size.width > 160 || size.height > 160)) {
    throw new RangeError('Authored legacy floor exceeds the compatible map size');
  }
  return size;
}

function catalogProvider(entry) {
  return entry.sourcePackId ?? entry.compatibilityProvider ?? entry.source ?? 'builtin';
}

function providerFamily(entry) {
  const provider = catalogProvider(entry);
  if (fantasyPacks.has(provider)) return 'fantasy-realms';
  if (provider === 'worldgen-biomes') return !entry.biomeRef && !worldgen45Kinds.has(entry.resourceKind)
    && recipeKinds.includes(entry.kind) ? 'recipe' : 'biome';
  if (legacySources.includes(entry.source) || entry.addonId) return 'legacy';
  return null;
}

function formatFamily(entry, sourceGroup) {
  if (entry.biomeRef) return 'biome';
  if (worldgen45Kinds.has(entry.resourceKind) || sourceGroup === 'WG45') return 'wg45';
  if (recipeKinds.includes(entry.kind)) return 'recipe';
  if (entry.kind === 'fixed-map') return 'legacy';
  return 'generator';
}

function classifyGameplayEntry(entry, sourceGroup) {
  const tags = (entry.tags ?? []).filter(tag => typeof tag === 'string' && tag.startsWith(declaredFamilyTag));
  const claims = new Set(tags.map(tag => tag.slice(declaredFamilyTag.length)));
  if (entry.selectionFamily != null) claims.add(entry.selectionFamily);
  if (claims.size === 1) {
    const [selectionFamily] = claims;
    if (ordinaryFamilies.includes(selectionFamily)) return { selectionFamily, classificationSource: 'declared' };
  }
  const declaredError = claims.size ? 'ムゲンジゲンの体験系列指定が無効または競合しています' : null;
  const known = providerFamily(entry);
  return { selectionFamily: known ?? formatFamily(entry, sourceGroup), classificationSource: known ? 'provider' : 'format',
    ...(declaredError ? { unavailableReason: declaredError } : {}) };
}

function unpublishedWorldgenEntry(row) {
  const { resourceKind } = row;
  const kind = resourceKind === 'worldGeography' ? 'world-composition' : 'generator';
  const typeId = `worldgen45:${resourceKind}:${row.id}`;
  return { ...row, id: typeId, kind, sourceSystem: 'worldgen45', resourceId: row.id, playable: false };
}

export function currentMugenPublicationDiagnostics(runtime, gameplayCatalog) {
  // The bridge only publishes runnable rows. Keep unpublished raw resources
  // visible here while leaving normal catalog consumers and selectors alone.
  const diagnostics = runtime.gameplayGenerationCatalogDiagnostics();
  const diagnosed = new Set(diagnostics.filter(row => row.resourceKind).map(row => `${row.resourceKind}:${row.id}`));
  const published = new Set(gameplayCatalog.filter(row => row.sourceSystem === 'worldgen45')
    .map(row => `${row.resourceKind}:${row.resourceId}`));
  const unpublished = [];
  for (const resourceKind of worldgen45Kinds) {
    for (const definition of runtime.resourcesOfType(resourceKind)?.values() ?? []) {
      const key = `${resourceKind}:${definition.id}`;
      if (published.has(key) || diagnosed.has(key) || mmePack.test(definition.packId || '')) continue;
      unpublished.push({ id: definition.id, resourceKind, sourcePackId: definition.packId, tags: definition.tags,
        code: 'not-published-for-gameplay', message: 'ゲームプレイ用に公開されていません' });
    }
  }
  return [...diagnostics, ...unpublished];
}

export function buildCurrentPoolCandidates({ gameplayCatalog, biomeEntries = [], gameplayDiagnostics = [], mmeCatalog = MME_RELEASE_CATALOG.worlds }) {
  const ordinary = legacyRandomGameplayCandidates(gameplayCatalog);
  const unsupported = gameplayCatalog.filter(entry => entry?.id && entry.sourceSystem !== 'worldgen45'
    && !mmePack.test(entry.sourcePackId || '') && entry.kind && !['generator', 'fixed-map', 'catalog-recipe', 'world-composition'].includes(entry.kind))
    .map(entry => ({ ...entry, unavailableReason: `未対応の生成形式: ${entry.kind}` }));
  const legacy = [...ordinary, ...biomeEntries, ...unsupported]
    .map(entry => gameplayCandidate(entry, 'LEGACY'));
  const worldgen45 = gameplayCatalog
    .filter(entry => entry?.sourceSystem === 'worldgen45' && !mmePack.test(entry.sourcePackId || ''))
    .map(entry => gameplayCandidate(entry, 'WG45'));
  const diagnosed = gameplayDiagnostics.filter(row => row.id && !mmePack.test(row.sourcePackId || ''))
    .map(row => {
      const executionGroup = worldgen45Kinds.has(row.resourceKind) ? 'WG45' : 'LEGACY';
      const entry = executionGroup === 'WG45' ? unpublishedWorldgenEntry(row) : row;
      return gameplayCandidate({ ...entry, unavailableReason: row.message, unavailableCode: row.code }, executionGroup);
    });
  const mme = mmeCatalog.map(world => ({
    sourceGroup: 'MME', selectionFamily: 'mme', classificationSource: 'logical-world',
    provider: world.packageId ?? world.worldGeographyRef?.split(':')[0] ?? null,
    candidateId: `mme:${world.logicalWorldId}`,
    executionIdentity: {
      host: 'mme', logicalWorldId: world.logicalWorldId,
      worldGeographyRef: world.worldGeographyRef ?? null, runLifecycle: world.runLifecycle
    },
    category: world.category,
    geographyFamily: world.geographyFamily,
    costTier: world.costTier,
    rarityWeight: world.rarityWeight,
    runLifecycle: world.runLifecycle
  }));
  return [...legacy, ...worldgen45, ...diagnosed, ...mme];
}

function gameplayCandidate(entry, sourceGroup) {
  const generationType = entry.generationType ?? { kind: entry.kind || 'generator', id: entry.id };
  const classification = classifyGameplayEntry(entry, sourceGroup);
  const provider = catalogProvider(entry);
  const legacyBounds = sourceGroup === 'LEGACY' && generationType.kind === 'generator' && !entry.biomeRef
    && provider !== 'worldgen-biomes' && !fantasyPacks.has(provider);
  const unavailableReason = entry.unavailableReason ?? classification.unavailableReason
    ?? (sourceGroup === 'WG45' && (!worldgen45Kinds.has(entry.resourceKind) || entry.playable !== true)
      ? 'Gameplay publication unavailable' : null);
  return {
    sourceGroup, selectionFamily: classification.selectionFamily, classificationSource: classification.classificationSource,
    provider, legacyBounds,
    ...(unavailableReason ? { unavailableReason, unavailableCode: entry.unavailableCode ?? 'E_POOL_UNSUPPORTED' } : {}),
    candidateId: entry.key || generationTypeKey(generationType) || generationType.kind + ":" + generationType.id,
    executionIdentity: {
      host: sourceGroup === 'WG45' ? 'worldgen45' : 'ordinary', generationType,
      packageId: entry.sourcePackId ?? null, resourceKind: entry.resourceKind ?? null,
      resourceId: entry.resourceId ?? null, definitionHash: entry.definitionHash ?? null,
      ...(entry.parameters ? { parameters: entry.parameters } : {}),
      ...(entry.biomeRef ? { biomeRef: entry.biomeRef } : {})
    },
    category: entry.category || sourceGroup,
    geographyFamily: entry.family || sourceGroup,
    costTier: entry.costTier || 'light',
    rarityWeight: entry.rarityWeight ?? 1,
    runLifecycle: entry.runLifecycle ?? singleFloor
  };
}

function normalizeCandidate(candidate) {
  const { candidateId, sourceGroup, executionIdentity, category = sourceGroup, geographyFamily = sourceGroup,
    costTier = 'light', rarityWeight = 1, runLifecycle = singleFloor } = candidate;
  if (!sourceGroups.includes(sourceGroup) || !present(candidateId) || !executionIdentity
    || !present(category) || !present(geographyFamily) || !present(costTier)
    || !Number.isSafeInteger(rarityWeight) || rarityWeight < 1 || !isPlayableVisitLifecycle(runLifecycle)) {
    throw new TypeError(`Invalid playable candidate: ${candidateId ?? 'unknown'}`);
  }
  const family = candidate.selectionFamily ?? (sourceGroup === 'MME' ? 'mme' : formatFamily({}, sourceGroup));
  if (!MUGEN_SELECTION_FAMILIES.includes(family) || (sourceGroup === 'MME') !== (family === 'mme')) {
    throw new TypeError(`Invalid selection family: ${family}`);
  }
  return { candidateId, sourceGroup, selectionFamily: family, provider: candidate.provider ?? null, executionIdentity,
    classificationSource: candidate.classificationSource ?? null, legacyBounds: candidate.legacyBounds ?? null,
    category, geographyFamily, costTier, rarityWeight, runLifecycle,
    unavailableReason: candidate.unavailableReason ?? null, unavailableCode: candidate.unavailableCode ?? null };
}

export function currentMugenExecutionKey({ executionIdentity }) {
  const { generationType, parameters, ...resource } = executionIdentity;
  const identifiedResource = resource.resourceKind && resource.resourceId;
  return canonicalMMESerialize({ ...resource,
    ...(!identifiedResource && generationType ? { generationType } : {}),
    ...(parameters && Object.keys(parameters).length ? { parameters } : {}) });
}

function canonicalRepresentation({ candidateId, sourceGroup, executionIdentity }) {
  const { generationType, resourceId, resourceKind } = executionIdentity;
  if (!generationType || candidateId !== generationTypeKey(generationType)) return false;
  return !resourceId || (sourceGroup === 'WG45'
    ? generationType.id === `worldgen45:${resourceKind}:${resourceId}` : generationType.id === resourceId);
}

function compareRepresentations(left, right) {
  const priority = { declared: 3, provider: 2, format: 1 };
  return (priority[right.classificationSource] ?? 0) - (priority[left.classificationSource] ?? 0)
    || Number(canonicalRepresentation(right)) - Number(canonicalRepresentation(left))
    || compare(left.candidateId, right.candidateId);
}

function stablePacks(snapshot) {
  if (!Array.isArray(snapshot?.packs)) throw new TypeError('An active pack snapshot is required');
  return snapshot.packs.map(({ id, version, integrity }) => {
    if (![id, version, integrity].every(present)) throw new TypeError('Active packs require ID, version and integrity');
    return { id, version, integrity };
  }).sort((a, b) => compare(a.id, b.id) || compare(a.version, b.version) || compare(a.integrity, b.integrity));
}

function entropy(draw, stage, key = null) {
  return hash({ ...draw, stage, key });
}

const stableEligibilityRejections = new Set([
  'E_PLAYABLE_UNAVAILABLE', 'E_PLAYABLE_MME', 'UNSUPPORTED_WORLD', 'MISSING_DEPENDENCY',
  'MISSING_RESOURCE', 'INCOMPATIBLE_RUNTIME', 'NO_COMPATIBLE_COMPILED_ARTIFACT'
]);

// A proof of eligibility outlives a draw seed. A prepared Host selection does
// not: its seed, profile and credential are issued for the chosen ticket only.
export function createCurrentPlayableEligibilityCache() {
  let current;
  return ({ snapshot, catalog, mmeCatalog, resolved, probe }) => {
    const identity = canonicalMMESerialize(snapshot);
    if (current?.identity !== identity || current.catalog !== catalog
      || current.mmeCatalog !== mmeCatalog || current.resolved !== resolved) {
      current = { identity, catalog, mmeCatalog, resolved, outcomes: new Map() };
    }
    const scope = current;
    return async (candidate, expectedSnapshot) => {
      if (scope !== current || expectedSnapshot !== snapshot) {
        throw Object.assign(new Error('候補の確認中にRuntimeが変わりました'), { code: 'E_PLAYABLE_STALE' });
      }
      const key = `${candidate.sourceGroup}:${candidate.candidateId}`;
      if (scope.outcomes.has(key)) return scope.outcomes.get(key);
      let outcome = true;
      try {
        assertResolution(await probe(candidate, expectedSnapshot));
      } catch (error) {
        if (!stableEligibilityRejections.has(error?.code)) throw error;
        outcome = Object.freeze({ ok: false, code: error.code, reason: String(error.message || error) });
      }
      scope.outcomes.set(key, outcome);
      return outcome;
    };
  };
}

function assertResolution(result, intent = null) {
  if (result?.ok === false) throw Object.assign(new Error(result.reason), { code: result.code });
  if (intent && (result?.candidateId !== intent.candidateId || result.sourceGroup !== intent.sourceGroup
    || result.seed !== intent.seed)) {
    throw Object.assign(new Error('Resolver did not return the requested playable selection'), { code: 'E_POOL_RESOLUTION_IDENTITY' });
  }
  return result;
}

function runtimeChanged(error) {
  return error?.code === 'E_PLAYABLE_STALE' || error?.code === 'E_PLAYABLE_RUNTIME';
}

export function retryCurrentPlayableDraft(draw, excludedCandidates, error, candidateCount) {
  if (!draw?.ok || runtimeChanged(error) || excludedCandidates.size >= candidateCount - 1) return null;
  excludedCandidates.set(draw.selected.candidateId, String(error?.message || error));
  return { retryGroup: draw.selectionFamily, groupRetry: draw.trace.groupRetry };
}

// Resolve eligibility before drawing groups. Draft generation failures are
// scoped to this uncommitted draw, and saved selections never come through here.
export async function drawCurrentPlayable({ candidates, snapshot, rootSeed, drawIndex, resolveCurrentPlayable,
  allowedCostTiers = null, retryGroup = null, groupRetry = 0, excludedCandidates = null, eligibility = null, replacement = null }) {
  if (!Number.isSafeInteger(rootSeed) || rootSeed < 0 || rootSeed > 0xffffffff
    || !Number.isSafeInteger(drawIndex) || drawIndex < 0 || !Number.isSafeInteger(groupRetry) || groupRetry < 0) {
    throw new TypeError('Invalid playable draw seed or index');
  }
  const costs = allowedCostTiers ? [...new Set(allowedCostTiers)].sort(compare) : null;
  const ordered = candidates.map(normalizeCandidate).sort((a, b) => compare(a.candidateId, b.candidateId)
    || compare(canonicalMMESerialize(a), canonicalMMESerialize(b)));
  const unique = [...new Map(ordered.map(row => [canonicalMMESerialize(row), row])).values()];
  const packs = stablePacks(snapshot);
  const publishedCandidates = unique.filter(row => !row.unavailableReason);
  const poolHash = hash({ schemaVersion: CURRENT_POOL_SELECTOR_VERSION, candidates: publishedCandidates, packs, allowedCostTiers: costs });
  const draw = { selectorVersion: CURRENT_POOL_SELECTOR_VERSION, poolHash, rootSeed, drawIndex,
    ...(replacement ? { replacementEpoch: replacement.epoch } : {}) };
  const intentFor = ({ candidateId, sourceGroup }, executionKey) => {
    const generatedSeed = parseInt(entropy(draw, 'world-seed', executionKey).slice(0, 8), 16);
    const seed = generatedSeed === replacement?.worldSeed ? (generatedSeed + 1) >>> 0 : generatedSeed;
    return Object.freeze({ ...draw, candidateId, sourceGroup, seed });
  };
  const trace = { rejected: [], duplicates: [], duplicateRepresentations: ordered.length - unique.length,
    eligibleGroups: [], eligibleCounts: {}, eligibleFamilies: [], familyCounts: {}, inventory: [] };
  const eligible = new Map();
  const seenExecution = new Map();
  const idCounts = new Map();
  const byExecution = new Map();
  const failedExecution = new Map();
  for (const row of publishedCandidates) {
    const executionKey = currentMugenExecutionKey(row);
    const aliases = byExecution.get(executionKey) ?? [];
    aliases.push(row);
    byExecution.set(executionKey, aliases);
    idCounts.set(row.candidateId, (idCounts.get(row.candidateId) || 0) + 1);
    if (excludedCandidates?.has(row.candidateId)) failedExecution.set(executionKey, excludedCandidates.get(row.candidateId));
  }

  const admissionOrder = [...unique.filter(row => row.unavailableReason),
    ...[...byExecution.values()].flatMap(aliases => aliases.sort(compareRepresentations))];
  for (const row of admissionOrder) {
    const { candidateId, sourceGroup, executionIdentity, selectionFamily } = row;
    const inventory = { candidateId, sourceGroup, selectionFamily, provider: row.provider, classificationSource: row.classificationSource,
      executionIdentity, available: false };
    trace.inventory.push(inventory);
    if (row.unavailableReason) {
      inventory.reason = row.unavailableReason;
      trace.rejected.push({ sourceGroup, candidateId, code: row.unavailableCode ?? 'E_POOL_UNSUPPORTED', reason: inventory.reason });
      continue;
    }
    if (idCounts.get(candidateId) > 1) {
      inventory.reason = 'Playable candidate ID has conflicting contracts';
      trace.rejected.push({ sourceGroup, candidateId, code: 'E_POOL_ID_CONFLICT', reason: inventory.reason });
      continue;
    }
    if (costs && !costs.includes(row.costTier)) {
      inventory.reason = `Cost tier '${row.costTier}' is excluded`;
      trace.rejected.push({ sourceGroup, candidateId, code: 'COST_FILTER', reason: `Cost tier '${row.costTier}' is excluded` });
      continue;
    }
    const executionKey = currentMugenExecutionKey(row);
    if (seenExecution.has(executionKey)) {
      inventory.reason = `Same execution as ${seenExecution.get(executionKey)}`;
      trace.duplicates.push({ sourceGroup, candidateId, sameAs: seenExecution.get(executionKey) });
      continue;
    }
    if (eligibility?.beforeCandidate) await eligibility.beforeCandidate();
    try {
      if (failedExecution.has(executionKey)) {
        seenExecution.set(executionKey, candidateId);
        throw Object.assign(new Error(failedExecution.get(executionKey)), { code: 'E_MUGEN_DRAFT_GENERATION' });
      }
      let selection = null;
      if (eligibility?.probe) assertResolution(await eligibility.probe({ candidateId, sourceGroup }, snapshot));
      else {
        const intent = intentFor(row, executionKey);
        selection = assertResolution(await resolveCurrentPlayable(intent, snapshot), intent);
      }
      inventory.available = true;
      eligible.set(candidateId, { row, executionKey, selection });
      seenExecution.set(executionKey, candidateId);
    } catch (error) {
      // A Runtime change invalidates the whole draw, including earlier resolutions.
      if (runtimeChanged(error)) throw error;
      inventory.reason = String(error?.message || error);
      trace.rejected.push({ sourceGroup, candidateId, code: error?.code || 'E_POOL_INELIGIBLE',
        reason: String(error?.message || error) });
    }
  }
  trace.inventory.sort((a, b) => compare(a.candidateId, b.candidateId));

  for (const sourceGroup of sourceGroups) {
    const count = [...eligible.values()].filter(item => item.row.sourceGroup === sourceGroup).length;
    trace.eligibleCounts[sourceGroup] = count;
    if (count) trace.eligibleGroups.push(sourceGroup);
  }
  for (const family of MUGEN_SELECTION_FAMILIES) {
    const count = [...eligible.values()].filter(item => item.row.selectionFamily === family).length;
    trace.familyCounts[family] = count;
    if (count) trace.eligibleFamilies.push(family);
  }
  if (!eligible.size) return { ...draw, ok: false, code: 'E_POOL_EMPTY', reason: 'No playable World resolved', selected: null, trace };
  if (eligibility?.ready) await eligibility.ready();

  const familyRetry = retryGroup && !trace.eligibleFamilies.includes(retryGroup) ? groupRetry + 1 : groupRetry;
  const family = trace.eligibleFamilies.includes(retryGroup) ? retryGroup
    : ticket(trace.eligibleFamilies, entropy(draw, 'family', familyRetry));
  const options = [...eligible.values()].filter(item => item.row.selectionFamily === family)
    .sort((a, b) => compare(a.row.candidateId, b.row.candidateId));
  const winner = ticket(options, entropy(draw, 'candidate', family));
  trace.groupRetry = familyRetry;
  trace.selectionFamily = family;
  trace.sourceGroup = winner.row.sourceGroup;
  const intent = intentFor(winner.row, winner.executionKey);
  try {
    const selected = winner.selection ?? assertResolution(await resolveCurrentPlayable(intent, snapshot), intent);
    const runLifecycle = winner.row.runLifecycle;
    const { firstFloor, lastFloor, availableFloors } = runLifecycle;
    const stageIndex = ticketIndex(availableFloors?.length ?? lastFloor - firstFloor + 1,
      entropy(draw, 'stage', winner.executionKey));
    const innerFloor = availableFloors?.[stageIndex] ?? firstFloor + stageIndex;
    return { ...draw, ok: true, code: 'SELECTED', selected, selectionFamily: family,
      ...(winner.row.legacyBounds !== null ? { legacyBounds: winner.row.legacyBounds } : {}), innerFloor, runLifecycle, trace };
  } catch (error) {
    if (runtimeChanged(error)) throw error;
    const excluded = new Map(excludedCandidates);
    excluded.set(winner.row.candidateId, String(error?.message || error));
    return drawCurrentPlayable({ candidates, snapshot, rootSeed, drawIndex, resolveCurrentPlayable,
      allowedCostTiers, retryGroup: family, groupRetry: familyRetry, excludedCandidates: excluded, eligibility, replacement });
  }
}

function ticket(items, hashValue) {
  return items[ticketIndex(items.length, hashValue)];
}

function ticketIndex(length, hashValue) {
  const unit = parseInt(hashValue.slice(0, 13), 16) / 0x10000000000000;
  return Math.floor(unit * length);
}
