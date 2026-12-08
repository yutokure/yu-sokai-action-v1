import { getMmeDistributionSource } from './mme-distribution-source.js';
import { buildMMELogicalWorldCatalog, resolveMMELogicalWorldSelection } from './mme-catalog.js';
import { hydrateMMEArtifact, hydrateCurrentMMEArtifact } from './worldgen45/gameplay-bridge.js';
import { authorizeCompiledArtifact, setTrustedDependencyHistory } from './worldgen45/mme-dependency-authority.js';
import { currentPlayableError, verifyCurrentPlayableArtifact } from './worldgen45/mme-current-playable.js';

// Category-neutral product entry point. The generated input is the coherent
// collection Builder's catalog; tests substitute this input only in their
// isolated HTTP server, never in the shipped catalog.
export function buildDistributionCatalog(runtime, source = getMmeDistributionSource()) {
  setTrustedDependencyHistory(runtime, source.dependencyHistory || []);
  const packs = new Map([...runtime.packs.values()].map(pack => [pack.id, pack]));
  const worlds = source.worlds;
  for (const row of worlds) {
    if (packs.get(row.profile.packageId)?.version === source.packageVersions[row.profile.packageId]) authorizeCompiledArtifact(runtime, row.artifact);
  }
  return buildMMELogicalWorldCatalog({ authoringCatalog: { worlds: worlds.map(world => world.profile) }, runtime, enabled: true,
    compileWorld: profile => {
      const row = worlds.find(row => row.profile.logicalWorldId === profile.logicalWorldId);
      const expected = source.packageVersions[profile.packageId], actual = packs.get(profile.packageId)?.version;
      if (actual !== expected) throw new Error(`E_MME_PACK_VERSION: ${profile.packageId} expected ${expected}, active ${actual || 'missing/disabled'}`);
      const entry = runtime.gameplayGenerationCatalog().find(entry => entry.resourceId === profile.worldGeographyRef);
      if (!row || !entry) throw new TypeError('Distribution catalog resource is unavailable');
      return hydrateMMEArtifact(runtime, entry, structuredClone(row.artifact));
    } });
}
export function distributionContains(id, source = getMmeDistributionSource()) { return source.worlds.some(row => row.profile.logicalWorldId === id); }
export function resolveDistributionSelection(catalog, id, source = getMmeDistributionSource()) {
  const row = source.worlds.find(row => row.profile.logicalWorldId === id);
  if (!row) throw new TypeError('Logical World is absent from this distribution');
  return resolveMMELogicalWorldSelection(catalog, id, row.selectionPlan);
}

// New-run selection reads the Runtime-sealed distribution, without giving its
// compiled artifact authority in the historical-save path.
const currentArtifacts = new WeakMap();
const stableArtifactRejections = new Set([
  'UNSUPPORTED_WORLD', 'MISSING_DEPENDENCY', 'MISSING_RESOURCE', 'INCOMPATIBLE_RUNTIME', 'NO_COMPATIBLE_COMPILED_ARTIFACT'
]);

function currentDistributionSelection(runtime, id) {
  let cache = currentArtifacts.get(runtime);
  if (!cache || cache.generation !== runtime.loadGeneration || cache.resolved !== runtime.resolved) {
    cache = { generation: runtime.loadGeneration, resolved: runtime.resolved, worlds: new Map() };
    currentArtifacts.set(runtime, cache);
  }
  if (!cache.worlds.has(id)) {
    try { cache.worlds.set(id, { selection: resolveCurrentDistributionArtifact(runtime, id) }); }
    catch (error) {
      if (!stableArtifactRejections.has(error?.code)) throw error;
      cache.worlds.set(id, { code: error.code, message: error.message });
    }
  }
  const { selection, code, message } = cache.worlds.get(id);
  if (!selection) throw currentPlayableError(code || 'NO_COMPATIBLE_COMPILED_ARTIFACT', message);
  return selection;
}

export function checkCurrentDistributionSelection(runtime, id) {
  const { generationType } = currentDistributionSelection(runtime, id);
  return { generationType: { ...generationType } };
}

export function resolveCurrentDistributionSelection(runtime, id) {
  let selection;
  try { selection = currentDistributionSelection(runtime, id); }
  catch (error) {
    if (error?.code) throw error;
    throw currentPlayableError('NO_COMPATIBLE_COMPILED_ARTIFACT', error?.message);
  }
  return Object.freeze({ ...selection, mmeProfile: structuredClone(selection.mmeProfile) });
}

function resolveCurrentDistributionArtifact(runtime, id) {
  const row = getMmeDistributionSource().worlds.find(item => item.profile.logicalWorldId === id);
  if (!row) throw currentPlayableError('UNSUPPORTED_WORLD', `Logical World ${id} is absent from this distribution`);
  const { artifact, profile, selectionPlan, pin, scope } = verifyCurrentPlayableArtifact(runtime, id,
    (raw, entry, foundation) => hydrateCurrentMMEArtifact(runtime, entry, raw, foundation));
  const catalog = buildMMELogicalWorldCatalog({
    authoringCatalog: { worlds: [profile] },
    runtime,
    enabled: true,
    compileWorld: () => artifact
  });
  const selection = resolveMMELogicalWorldSelection(catalog, id, selectionPlan);
  const { descriptor, serializedDescriptor, provenance } = selection.mmeProfile.artifact;
  const mmeProfile = { artifact: { descriptor, serializedDescriptor, provenance }, selectionPlan: selection.mmeProfile.selectionPlan };
  return Object.freeze({ ...selection, mmeProfile, currentPlayablePin: pin, currentPlayableAdmission: scope });
}

export { buildCurrentDistributionPreflight } from './worldgen45/mme-current-playable.js';
