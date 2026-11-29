import document from '../mme-dependency-history.generated.json' with { type: 'json' };
import { EXECUTION_HISTORY_RECORD, validExecutionHistoryRecord } from './mme-history-execution-policy.js';
import { canonicalMMESerialize, mmeSha256Hex } from './mme-contract.js';
const authorities = new WeakMap();
const currentArtifacts = new WeakMap();
export function clearDependencyAuthority(runtime) { authorities.delete(runtime); currentArtifacts.delete(runtime); }
export const artifactProvenanceHash = artifact => mmeSha256Hex(canonicalMMESerialize(artifact.provenance));
export function dependencyHistoryFor(runtime) { return authorities.get(runtime) || document.records; }

// A strict distribution may recompile the same definition when its archives
// change. Compare every definition field, expanding only the proven archive
// provenance and its derived root/closure digests, including nested Stages.
function retainedDefinition(artifact) {
  const p = artifact.provenance, f = p.foundation;
  if (f?.generationBasis?.schemaVersion !== 'mme-generation-v2' || f.closure?.schemaVersion !== 'mme-content-closure-v2'
    || artifact.serializedDescriptor !== canonicalMMESerialize(artifact.descriptor)
    || mmeSha256Hex(artifact.serializedDescriptor) !== p.compiledDescriptorSha256) return null;
  const descriptor = { ...artifact.descriptor }, thematic = descriptor.bindings?.thematicStageProfile;
  if (thematic) {
    const variants = thematic.variants.map(row => {
      const child = retainedDefinition(row.artifact);
      if (!child) throw new TypeError('Unrecognized retained Stage definition');
      return { ...row, artifact: child };
    });
    descriptor.bindings = { ...descriptor.bindings, thematicStageProfile: { ...thematic, variants } };
  }
  // These are archive provenance fields, or digests which include the archive
  // provenance of embedded Stage artifacts. Compare all their underlying
  // descriptors/GEN/resources/assets/execution/policies recursively instead.
  const { compiledDescriptorSha256, ...provenance } = p;
  provenance.dependencyVersions = p.dependencyVersions.map(({ version, integrity, ...pin }) => pin);
  provenance.resources = p.resources.map(({ packVersion, ...pin }) => pin);
  const { archiveIntegrity, contentClosureDigest, presentationIdentity, ...foundation } = f;
  const { rootDescriptorSha256, ...closure } = f.closure;
  provenance.foundation = { ...foundation, closure };
  const { descriptor: rawDescriptor, serializedDescriptor, provenance: rawProvenance, ...other } = artifact;
  return { ...other, descriptor, provenance };
}
// Definition equality is not admission: both actual artifacts must be admitted
// independently, and the context artifact must have an exact pin in the very
// record which authenticates the saved archive set.
export function retainedArtifactDefinitionsMatch(original, candidate) {
  try {
    const before = retainedDefinition(original), after = retainedDefinition(candidate);
    return !!before && !!after && canonicalMMESerialize(before) === canonicalMMESerialize(after);
  } catch { return false; }
}

function historyRecordMatchesArtifactProof(record, artifact, retainedDistribution, contextArtifact = artifact, provenanceHash = null) {
  // History authenticates one artifact, not a union of assertions from
  // different records. An intermediate context never replaces original proof.
  const equal = (left, right) => canonicalMMESerialize(left) === canonicalMMESerialize(right);
  const unique = (rows, key) => {
    if (!Array.isArray(rows)) return null;
    const result = new Map();
    for (const row of rows) {
      const id = key(row);
      if (result.has(id)) return null;
      result.set(id, row);
    }
    return result;
  };
  const archives = rows => {
    const keyed = unique(rows, row => row.id);
    return keyed && [...keyed.values()].map(({ id, version, integrity }) => ({ id, version, integrity }))
      .sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  };
  try {
    const foundation = artifact.provenance.foundation, closure = foundation?.closure;
    const executionScope = record?.schemaVersion === EXECUTION_HISTORY_RECORD;
    if ((!executionScope && record?.schemaVersion !== 'mme-dependency-history-record-v1') || !closure || !Array.isArray(record.artifacts)) return false;
    // V2 execution records certify exact generation-v2 originals; this new
    // context role does not reinterpret their original-artifact contract.
    if (executionScope && retainedDistribution && contextArtifact !== artifact) return false;
    if (executionScope && (!validExecutionHistoryRecord(record)
      || foundation.generationBasis?.schemaVersion !== 'mme-generation-v2' || closure.schemaVersion !== 'mme-content-closure-v2')) return false;
    const pinned = retainedDistribution ? contextArtifact : artifact;
    const provenanceSha256 = provenanceHash ?? artifactProvenanceHash(pinned);
    if (retainedDistribution && !record.artifacts.some(pin => pin.logicalWorldId === artifact.descriptor.logicalWorldId
      && pin.compiledDescriptorSha256 === pinned.provenance.compiledDescriptorSha256 && pin.provenanceSha256 === provenanceSha256)) return false;
    if (retainedDistribution && contextArtifact !== artifact && !retainedArtifactDefinitionsMatch(artifact, contextArtifact)) return false;
    if (executionScope && !record.artifacts.some(pin => pin.compiledDescriptorSha256 === artifact.provenance.compiledDescriptorSha256
      && pin.provenanceSha256 === provenanceSha256 && pin.packageId === artifact.descriptor.packageId
      && pin.generationVersion === foundation.generationBasis.schemaVersion)) return false;
    if (!record.artifacts.some(pin => pin.compiledDescriptorSha256 === pinned.provenance.compiledDescriptorSha256 && pin.provenanceSha256 === provenanceSha256)) return false;
    const original = archives(foundation.archiveIntegrity), recorded = archives(record.packages), template = archives(record.setTemplate?.packs);
    if (!original?.length || !recorded?.length || !template || (!retainedDistribution && !equal(original, recorded)) || !equal(recorded, template)
      || closure.generatorVersion !== record.setTemplate.generatorVersion) return false;
    if (retainedDistribution && record.packages.some(pack => pack.manifest?.id !== pack.id || pack.manifest?.version !== pack.version)) return false;
    const resourceKey = row => `${row.resourceType}\u0000${row.resourceId}`, assetKey = row => `${row.packId}\u0000${row.path}`;
    const resources = unique(record.resources, resourceKey), assets = unique(record.assets, assetKey);
    const requiredResources = unique(closure.resources, resourceKey), requiredAssets = unique(closure.assets, assetKey);
    if (!resources || !assets || !requiredResources || !requiredAssets) return false;
    for (const [id, row] of requiredResources) {
      if (resources.get(id)?.canonicalSha256 !== row.canonicalSha256) return false;
      if (executionScope && row.executionSha256 !== undefined
        && resources.get(id)?.executionSha256 !== row.executionSha256) return false;
    }
    for (const [id, row] of requiredAssets) if (assets.get(id)?.sha256 !== row.sha256) return false;
    return true;
  } catch { return false; }
}
export function historyRecordMatchesRequiredArtifactProof(record, artifact) {
  return historyRecordMatchesArtifactProof(record, artifact, false);
}
// One synchronous search, one digest of the actual artifact. The digest never
// leaves this module or survives the call; each record must still supply its
// own complete proof. Public record matchers accept no precomputed facts.
export function hasRequiredArtifactHistoryProof(runtime, artifact) {
  try {
    const provenanceHash = artifactProvenanceHash(artifact);
    return dependencyHistoryFor(runtime).some(record =>
      historyRecordMatchesArtifactProof(record, artifact, false, artifact, provenanceHash));
  } catch { return false; }
}
// A genuine intermediate distribution may retain an older artifact verbatim
// or pin a separately admitted recompile of that exact definition. This binds
// its loaded-set context to that exact World and closed proof. It
// does not authenticate the artifact's original archives or grant admission;
// callers must independently admit the original and verify this record against
// the current strict Runtime. Never substitute it for original authority.
export function historyRecordMatchesRetainedArtifactProof(record, artifact, contextArtifact = artifact) {
  return historyRecordMatchesArtifactProof(record, artifact, true, contextArtifact);
}
// Host/collection-catalog authority only. The MOD inspector never reads
// compatibility records or invokes this API from package declarations.
export function setTrustedDependencyHistory(runtime, records) {
  authorities.set(runtime, [...document.records, ...records]);
}
export function authorizeCompiledArtifact(runtime, artifact) {
  let pins = currentArtifacts.get(runtime);
  if (!pins) { pins = new Map(); currentArtifacts.set(runtime, pins); }
  const hash = artifact.provenance.compiledDescriptorSha256;
  if (!pins.has(hash)) pins.set(hash, new Map());
  pins.get(hash).set(artifactProvenanceHash(artifact), artifact);
  if (pins.size > 4096) throw new RangeError('Compiled artifact authority exceeds finite limit');
  for (const row of artifact.descriptor.bindings.thematicStageProfile?.variants || []) authorizeCompiledArtifact(runtime, row.artifact);
}
export function trustedCompiledArtifactsForWorld(runtime, logicalWorldId) {
  return [...(currentArtifacts.get(runtime)?.values() || [])].flatMap(pins => [...pins.values()])
    .filter(artifact => artifact.descriptor.logicalWorldId === logicalWorldId);
}
export function artifactIsAuthorized(runtime, artifact) {
  const hash = artifact.provenance.compiledDescriptorSha256, provenanceHash = artifactProvenanceHash(artifact);
  return currentArtifacts.get(runtime)?.get(hash)?.has(provenanceHash)
    || dependencyHistoryFor(runtime).some(record => artifact.provenance.foundation
      ? historyRecordMatchesArtifactProof(record, artifact, false, artifact, provenanceHash)
      : record.artifacts.some(pin => pin.compiledDescriptorSha256 === hash && pin.provenanceSha256 === provenanceHash));
}
