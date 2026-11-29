// Retain an unchanged compiled World from a strict actual predecessor. This
// keeps its original proof/archives and C20 table bytes, rather than expanding
// every Stage proof when unrelated packages are added to a collection.
import { stableStringify } from '../../src/mods3/hash.js';
import { historyRecordMatchesRequiredArtifactProof } from '../../src/worldgen45/mme-dependency-authority.js';
import { hydrateMMEArtifact } from '../../src/worldgen45/gameplay-bridge.js';
import { authoringHash, createLocalSourceSelectionPlan } from './compiler.mjs';
import { completeProvenance } from './g-gate-lib.mjs';

export function normalizeRetainedWorlds(rows = []) {
  if (!Array.isArray(rows) || rows.length > 144 || rows.some(row => !row || typeof row !== 'object'
    || Object.keys(row).length !== 2 || !/^mme-(?:0[1-9]|1[0-9]|2[0-4])-0[1-6]$/.test(row.logicalWorldId)
    || !/^[a-f0-9]{64}$/.test(row.predecessorReleaseId))
    || new Set(rows.map(row => row.logicalWorldId)).size !== rows.length) throw new Error('Invalid retained World selection');
  return rows.map(row => ({ ...row })).sort((a, b) => a.logicalWorldId.localeCompare(b.logicalWorldId));
}

export function retainCollectionWorld({ current, original, runtime, history, seed, bounds }) {
  if (!original || original.profile.logicalWorldId !== current.logicalWorldId
    || original.artifact.descriptor.logicalWorldId !== current.logicalWorldId) throw new Error('Retained World absent or inconsistent');
  const artifact = structuredClone(original.artifact);
  // Recompute the authored input hash from the current Builder row, including
  // current declared references and PSC receipts. Only the ordinary compiler's
  // existing nonsemantic fields are excluded by its own hash contract.
  const completed = completeProvenance(current, artifact);
  if (authoringHash(completed) !== artifact.provenance.authoringDefinitionSha256
    || authoringHash(original.profile) !== artifact.provenance.authoringDefinitionSha256)
    throw new Error(`Retained World authoring changed: ${current.logicalWorldId}`);
  if (!history.some(record => historyRecordMatchesRequiredArtifactProof(record, artifact)))
    throw new Error(`Retained World lacks authenticated actual predecessor proof: ${current.logicalWorldId}`);
  const entry = runtime.gameplayGenerationCatalog().find(row => row.resourceId === current.worldGeographyRef);
  if (!entry) throw new Error('Retained World resource missing');
  hydrateMMEArtifact(runtime, entry, artifact);
  for (const leaf of artifact.descriptor.bindings.thematicStageProfile?.variants || []) {
    const selected = runtime.gameplayGenerationCatalog().find(row => row.resourceId === leaf.artifact.descriptor.worldGeographyRef);
    if (!selected) throw new Error('Retained Stage resource missing');
    hydrateMMEArtifact(runtime, selected, structuredClone(leaf.artifact));
  }
  if (stableStringify(artifact) !== stableStringify(original.artifact)) throw new Error('Retained artifact bytes changed');
  return { profile: structuredClone(original.profile), artifact,
    selectionPlan: createLocalSourceSelectionPlan(artifact, { seed, bounds }) };
}
