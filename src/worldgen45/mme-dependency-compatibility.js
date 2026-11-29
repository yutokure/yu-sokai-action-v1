import { currentPlayableArtifactAdmission, currentPlayableError } from './mme-current-playable.js';
import { artifactIsAuthorized, artifactProvenanceHash, dependencyHistoryFor, historyRecordMatchesRetainedArtifactProof, trustedCompiledArtifactsForWorld } from './mme-dependency-authority.js';
import { stableStringify } from '../mods3/hash.js';
import { assertMod3PackCount, assertMod3PackKeys } from '../mods3/pack-identity.js';
import { resolvedModSetIdentity } from '../mods3/resolved-set-identity.js';
import { canonicalMMESerialize, mmeSha256Hex } from './mme-contract.js';
import { mmePackageSha256 } from '../run-lineage.js';
import { digest, featureEffect, foundationError, foundationResourceSnapshot, foundationExecutionResourceHash, verifyFoundationIdentity } from './mme-foundation-identity.js';
import { WORLDGEN45_RESOURCE_TYPES } from '../mods3/constants.js';
import { EXECUTION_HISTORY_RECORD, ADDITIVE_EXECUTION_FEATURE, validExecutionHistoryRecord } from './mme-history-execution-policy.js';

const equal = (a, b) => stableStringify(a) === stableStringify(b);
const loaded = runtime => runtime.resolved?.order || [];
const resourceHash = (runtime, row) => {
  const resource = runtime.resource(row.resourceType, row.resourceId);
  return resource ? digest(foundationResourceSnapshot(resource, row.resourceType)) : null;
};

function snapshotOfTemplate(identity, worldSeed = identity.worldSeed) {
  const template = { ...identity, worldSeed };
  return { schemaVersion: 'mme-loaded-identity-v1', worldSeed, generatorVersion: identity.generatorVersion,
    archives: identity.packs.map(pack => ({ ...pack })), baseHash: mmeSha256Hex(stableStringify(template)) };
}
export function captureLoadedIdentity(runtime) {
  return snapshotOfTemplate(resolvedModSetIdentity(loaded(runtime), runtime.resolved.worldSeed));
}
export function validLoadedIdentity(value) {
  try {
    if (!(value?.schemaVersion === 'mme-loaded-identity-v1' && Number.isSafeInteger(value.worldSeed)
      && value.worldSeed >= 0 && value.worldSeed <= 0xffffffff && typeof value.generatorVersion === 'string'
      && /^[a-f0-9]{64}$/.test(value.baseHash) && Array.isArray(value.archives))) return false;
    const path = '$mmeLoadedIdentity.archives';
    assertMod3PackCount(value.archives.length, path);
    if (!value.archives.every(pack => typeof pack?.id === 'string' && typeof pack.version === 'string'
      && typeof pack.integrity === 'string' && /^[a-f0-9]{64}$/.test(pack.integrity))) return false;
    assertMod3PackKeys(value.archives.map(pack => `${pack.id}@${pack.version}`), path);
    return true;
  } catch { return false; }
}
export function authenticateLoadedIdentity(runtime, snapshot) {
  if (!validLoadedIdentity(snapshot)) return false;
  const templates = [resolvedModSetIdentity(loaded(runtime), runtime.resolved.worldSeed), ...dependencyHistoryFor(runtime).map(record => record.setTemplate)];
  return templates.some(template => equal(snapshotOfTemplate(template, snapshot.worldSeed), snapshot));
}
function matchesPolicy(before, after, allowExecutionDeclaration = false) {
  if (!after || before.id !== after.id) return false;
  for (const key of ['usePolicy', 'minimumRuntime', 'defaultVisualScene', 'defaultAudioScene']) if ((before[key] ?? null) !== (after[key] ?? null)) return false;
  const oldFeatures = before.features || [], newFeatures = after.features || [];
  if (oldFeatures.some(feature => !newFeatures.includes(feature))) return false;
  if (newFeatures.some(feature => !oldFeatures.includes(feature) && featureEffect(feature) !== 'presentation'
    && !(allowExecutionDeclaration && feature === ADDITIVE_EXECUTION_FEATURE && featureEffect(feature) === 'execution'))) return false;
  for (const old of before.imports || []) {
    const current = (after.imports || []).find(row => row.pack === old.pack);
    if (!current || !equal({ ...old, allow: [] }, { ...current, allow: [] }) || (old.allow || []).some(ref => !(current.allow || []).includes(ref))) return false;
  }
  for (const [type, ids] of Object.entries(before.exports || {})) if (ids.some(id => !(after.exports?.[type] || []).includes(id))) return false;
  return true;
}
export function verifyDependencyHistoryRecord(runtime, record) {
  const executionScope = record?.schemaVersion === EXECUTION_HISTORY_RECORD;
  if (executionScope ? !validExecutionHistoryRecord(record) : record?.schemaVersion !== 'mme-dependency-history-record-v1') return false;
  const owners = new Set(executionScope ? record.executionPolicy.owners.map(owner => owner.id) : []);
  const current = new Map(loaded(runtime).map(pack => [pack.id, pack]));
  for (const before of record.packages) {
    const pack = current.get(before.id);
    if (!pack || !matchesPolicy(before.manifest, pack.manifest, executionScope && owners.has(before.id))) return false;
  }
  if (record.resources.some(row => resourceHash(runtime, row) !== row.canonicalSha256)) return false;
  if (executionScope && record.resources.some(row => WORLDGEN45_RESOURCE_TYPES.includes(row.resourceType)
    && foundationExecutionResourceHash(runtime, row.resourceType, row.resourceId) !== row.executionSha256)) return false;
  for (const row of record.assets) if (current.get(row.packId)?.assetHashes?.[row.path] !== row.sha256) return false;
  for (const pack of current.values()) if (!record.packages.some(before => before.id === pack.id)) {
    for (const feature of pack.manifest.features || []) featureEffect(feature);
    if (pack.manifest.usePolicy === 'all-enabled' || pack.manifest.defaultVisualScene || pack.manifest.defaultAudioScene) return false;
  }
  return record.setTemplate.generatorVersion === runtime.resolved.generatorVersion;
}
function historicalArtifact(runtime, artifact) {
  const hash = artifact?.provenance?.compiledDescriptorSha256;
  // A trusted current catalog can contain the same descriptor with new build
  // provenance (for example a new Core version). Exact loaded dependencies use
  // ordinary hydration; this does not authenticate an altered old save.
  if (artifactIsAuthorized(runtime, artifact) && artifact.provenance.dependencyVersions.every(dependency =>
    loaded(runtime).some(pack => pack.id === dependency.packId && pack.version === dependency.version && pack.integrity === dependency.integrity))) {
    if (artifact.serializedDescriptor !== canonicalMMESerialize(artifact.descriptor) || mmeSha256Hex(artifact.serializedDescriptor) !== hash) foundationError('Trusted current artifact bytes changed');
    return null;
  }
  const records = dependencyHistoryFor(runtime).filter(record => record.artifacts.some(pin => pin.compiledDescriptorSha256 === hash));
  if (!records.length) return null;
  const provenanceHash = artifactProvenanceHash(artifact);
  if (!records.some(record => record.artifacts.some(pin => pin.compiledDescriptorSha256 === hash && pin.provenanceSha256 === provenanceHash))) foundationError('Authenticated historical provenance changed');
  if (artifact.serializedDescriptor !== canonicalMMESerialize(artifact.descriptor) || mmeSha256Hex(artifact.serializedDescriptor) !== hash) foundationError('Historical artifact bytes changed');
  const record = records.find(record => verifyDependencyHistoryRecord(runtime, record));
  if (!record) {
    // Explain the existing whole-distribution contract; do not reinterpret an
    // old artifact/save as a new closure or claim extra packs alone repair it.
    const ids = new Set(loaded(runtime).map(pack => pack.id));
    const missing = records.filter(row => row.artifacts.some(pin => pin.compiledDescriptorSha256 === hash
      && pin.provenanceSha256 === provenanceHash))
      .map(row => row.packages.filter(pack => !ids.has(pack.id)).map(pack => pack.id).sort())
      .sort((a, b) => a.length - b.length || a.join(',').localeCompare(b.join(',')))[0] || [];
    foundationError('Authenticated historical resource, asset, policy or dependency is missing or changed. '
      + '旧配布全体の履歴文脈を検証できません（宣言された依存packの有効化とは別の検証です）。'
      + (missing.length ? `履歴文脈の不足例: ${missing.join(', ')}。` : '')
      + '資源・版・policyの一致も必要です。保存データと旧hashは変更しません。');
  }
  return record;
}

// One admission covers owner/category and Core at once. It is not a chain of
// exceptions or a transitive A→B→C assertion: each saved dependency set is
// checked directly against the current actual strict-loaded resources.
export function dependencyAdmission(runtime, artifact) {
  if (artifact == null) return null;
  if (!artifact.provenance) foundationError('MME compiled artifact provenance is missing');
  const foundation = verifyFoundationIdentity(runtime, artifact);
  if (foundation) return { schemaVersion: 'mme-dependency-admission-v1', kind: 'closure', foundation,
    recordedArchives: foundation.archiveIntegrity, loadedArchives: loaded(runtime).map(pack => ({ id: pack.id, version: pack.version, integrity: pack.integrity })) };
  const record = historicalArtifact(runtime, artifact);
  return record ? { schemaVersion: 'mme-dependency-admission-v1', kind: 'authenticated-history', record,
    recordedArchives: record.packages.map(({ id, version, integrity }) => ({ id, version, integrity })),
    loadedArchives: loaded(runtime).map(pack => ({ id: pack.id, version: pack.version, integrity: pack.integrity })) } : null;
}

function historicalLoadedIdentity(runtime, admission) {
  return admission?.record ? snapshotOfTemplate(admission.record.setTemplate, runtime.resolved.worldSeed) : null;
}
function baseForSeed(snapshot, seed) {
  return snapshot.baseHash + ((Number(seed) >>> 0) === (Number(snapshot.worldSeed) >>> 0) ? '' : `.${(Number(seed) >>> 0).toString(16).padStart(8, '0')}`);
}
function savedArtifactArchiveContext(runtime, artifact, snapshot, admission) {
  if (!snapshot || !authenticateLoadedIdentity(runtime, snapshot)) return null;
  const current = resolvedModSetIdentity(loaded(runtime), runtime.resolved.worldSeed);
  if (equal(snapshotOfTemplate(current, snapshot.worldSeed), snapshot)) return snapshot.archives;
  const archives = rows => [...rows].map(({ id, version, integrity }) => ({ id, version, integrity }))
    .sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  // Original artifact authority was already established by admission. A save
  // made in that exact distribution retains the existing one-hop path.
  if (equal(archives(snapshot.archives), archives(admission.recordedArchives))) return snapshot.archives;
  // An intermediate re-save needs a direct, same-World proof in the very
  // record which authenticates its complete loaded snapshot. No newest-record
  // heuristic or combination of pins from unrelated records is permitted.
  const matched = dependencyHistoryFor(runtime).some(record => {
    if (!equal(snapshotOfTemplate(record.setTemplate, snapshot.worldSeed), snapshot)) return false;
    const direct = historyRecordMatchesRetainedArtifactProof(record, artifact);
    const recompiled = !direct && trustedCompiledArtifactsForWorld(runtime, artifact.descriptor.logicalWorldId).some(candidate =>
      historyRecordMatchesRetainedArtifactProof(record, artifact, candidate)
      && !!dependencyAdmission(runtime, candidate)?.foundation);
    return (direct || recompiled) && verifyDependencyHistoryRecord(runtime, record);
  });
  return matched ? snapshot.archives : null;
}
function context(runtime, profile, seed, savedLoadedIdentity = null) {
  const admission = dependencyAdmission(runtime, profile?.artifact);
  if (!admission) return null;
  if (savedLoadedIdentity && !(admission.foundation
    ? savedArtifactArchiveContext(runtime, profile.artifact, savedLoadedIdentity, admission)
    : authenticateLoadedIdentity(runtime, savedLoadedIdentity))) return null;
  const snapshot = savedLoadedIdentity || historicalLoadedIdentity(runtime, admission);
  if (!snapshot) return null;
  const keys = snapshot.archives.map(pack => `${pack.id}@${pack.version}`);
  return { schemaVersion: 'mme-dependency-context-v1', admission, recordedPackKeys: [...keys].sort(), recordedPackageOrder: keys,
    virtualBase: baseForSeed(snapshot, seed), actualBase: runtime.modSetHashForSeed(seed), recordedLoadedIdentity: snapshot };
}
export function checkpointLoadedIdentityMatches(runtime, checkpoint) {
  const snapshot = checkpoint?.mmeLoadedIdentity;
  if (!snapshot) return true;
  if (!Array.isArray(checkpoint.mod3PackKeys) || !authenticateLoadedIdentity(runtime, snapshot)) return false;
  const base = baseForSeed(snapshot, checkpoint.seed);
  return checkpoint.worldGeography?.modSetHash === base
    && checkpoint.modSetHash?.startsWith(base) && equal([...checkpoint.mod3PackKeys].sort(), snapshot.archives.map(pack => `${pack.id}@${pack.version}`).sort());
}
export function dependencyCheckpointCompatibility(runtime, checkpoint, definition) {
  if (!checkpoint?.mmeProfile?.artifact || !Array.isArray(checkpoint.mod3PackKeys)
    || !Array.isArray(checkpoint.worldGeography?.mod3PackKeys)) return null;
  const c = context(runtime, checkpoint?.mmeProfile, checkpoint?.seed, checkpoint?.mmeLoadedIdentity);
  if (!c || !equal([...checkpoint.mod3PackKeys].sort(), c.recordedPackKeys)
    || !equal([...checkpoint.worldGeography.mod3PackKeys].sort(), c.recordedPackKeys)) return null;
  const actualVisual = runtime.visualModSetHashForDefinition(definition, checkpoint.seed);
  if (!actualVisual.startsWith(c.actualBase) || checkpoint.modSetHash !== c.virtualBase + actualVisual.slice(c.actualBase.length)
    || checkpoint.worldGeography.modSetHash !== c.virtualBase) return null;
  return c;
}

export function checkpointGenerationIdentityMatchesRecordedDistribution(checkpoint, identity) {
  if (!checkpoint?.mmeProfile?.artifact) return true;
  const packages = checkpoint.mmeLoadedIdentity?.archives
    || checkpoint.mmeProfile.artifact.provenance?.dependencyVersions?.map(row => ({ id: row.packId, version: row.version }));
  const owner = packages?.find(pack => pack.id === identity?.sourcePackId);
  // These pins are authenticated by loaded-identity/dependency admission before
  // the comparison is used. Editing only a save's version fields must not turn
  // an original-distribution checkpoint into a currently-loaded one.
  return !!owner && identity.sourcePackVersion === owner.version && identity.packVersion === owner.version;
}

// Reconstruct only the provenance fields of an authenticated saved Geography
// entry for the ordinary strict WG45 comparison. Never copy fields from the
// checkpoint identity itself, and never weaken the general WG45 comparator.
export function dependencyCheckpointGenerationEntry(runtime, checkpoint, entry) {
  const artifact = checkpoint?.mmeProfile?.artifact;
  if (!artifact || entry?.resourceKind !== 'worldGeography'
    || artifact.descriptor?.worldGeographyRef !== entry.resourceId
    || artifact.provenance?.worldGeographyDefinitionHash !== entry.definitionHash
    || !checkpointLoadedIdentityMatches(runtime, checkpoint)) return null;
  const admission = dependencyAdmission(runtime, artifact);
  if (!admission) return null;
  const archives = admission.foundation && checkpoint.mmeLoadedIdentity
    ? savedArtifactArchiveContext(runtime, artifact, checkpoint.mmeLoadedIdentity, admission)
    : admission.recordedArchives;
  const original = archives?.find(pack => pack.id === entry.sourcePackId);
  const resource = runtime.resource('worldGeography', entry.resourceId);
  if (!original || !resource || resource.packId !== original.id) return null;
  // Explicit resource versions are part of the checked resource definition;
  // absent versions inherit the actual predecessor package's version.
  return { ...entry, sourcePackKey: `${original.id}@${original.version}`,
    sourcePackVersion: original.version, resourceVersion: resource.version || original.version };
}
export function dependencyGeographyClosureCompatibility(runtime, profile, recorded, current, savedLoadedIdentity = null) {
  const c = context(runtime, profile, recorded?.worldSeed, savedLoadedIdentity);
  if (!c || recorded.modSetHash !== c.virtualBase || current?.modSetHash !== c.actualBase
    || !equal([...recorded.mod3PackKeys].sort(), c.recordedPackKeys)) return null;
  return c;
}
export function dependencyGeographyCompatibility(runtime, profile, recorded, current, savedLoadedIdentity = null) {
  const c = dependencyGeographyClosureCompatibility(runtime, profile, recorded, current, savedLoadedIdentity);
  if (!c) return null;
  const closure = { mod3PackKeys: recorded.mod3PackKeys, modSetHash: c.virtualBase };
  const matches = runtime.worldGeographyContinuationCompatible
    ? runtime.worldGeographyContinuationCompatible(recorded, current, closure)
    : equal({ ...current, ...closure }, recorded);
  return matches ? c : null;
}
export function dependencyRunContext(runtime, profile, seed, { expectedPackageSha256 = null, actualModSetHash = null, rootSeed = seed } = {}) {
  const admission = dependencyAdmission(runtime, profile?.artifact);
  if (!admission) return null;
  let packageSha256;
  if (admission.foundation) packageSha256 = digest({ schemaVersion: 'mme-run-identity-v1',
    logicalWorldId: profile.artifact.descriptor.logicalWorldId, generationIdentity: admission.foundation.generationIdentity,
    contentClosureDigest: admission.foundation.contentClosureDigest, rootSeed: Number(rootSeed) >>> 0 });
  else {
    const c = context(runtime, profile, seed), actual = actualModSetHash || c.actualBase;
    if (!actual.startsWith(c.actualBase)) foundationError('Actual run identity is inconsistent');
    packageSha256 = mmePackageSha256({ packKeys: c.recordedPackageOrder, modSetHash: c.virtualBase + actual.slice(c.actualBase.length) });
  }
  if (expectedPackageSha256 && packageSha256 !== expectedPackageSha256) foundationError('Saved logical run identity changed');
  return { schemaVersion: 'mme-run-identity-v1', packageSha256, admission,
    actualLoadedIdentity: captureLoadedIdentity(runtime), generationIdentity: admission.foundation?.generationIdentity || null };
}

export function currentPlayableRunContext(runtime, profile, seed, scope, { rootSeed = seed, expectedPackageSha256 = null } = {}) {
  const admission = currentPlayableArtifactAdmission(runtime, profile.artifact, scope);
  const { generationIdentity, contentClosureDigest } = admission.foundation;
  const packageSha256 = digest({ schemaVersion: 'mme-run-identity-v1',
    logicalWorldId: profile.artifact.descriptor.logicalWorldId, generationIdentity,
    contentClosureDigest, rootSeed: Number(rootSeed) >>> 0 });
  if (expectedPackageSha256 && packageSha256 !== expectedPackageSha256) {
    throw currentPlayableError('SAVED_RUNTIME_INCOMPATIBLE', 'The saved World lineage does not match the current playable artifact');
  }
  return { schemaVersion: 'mme-run-identity-v1', packageSha256, admission,
    actualLoadedIdentity: captureLoadedIdentity(runtime), generationIdentity };
}

export function dependencyPipelineExecutionIdentity(runtime, pipeline) {
  const candidates = [];
  for (const record of dependencyHistoryFor(runtime)) {
    const pin = record.pipelines.find(row => row.resourceId === pipeline.id);
    if (!pin || !verifyDependencyHistoryRecord(runtime, record)) continue;
    const { packFeatures, canonicalDefinition, ...definition } = pipeline;
    if (digest(definition) !== pin.materializedWithoutFeaturesSha256) continue;
    candidates.push(pin);
  }
  if (!candidates.length) return null;
  if (new Set(candidates.map(pin => pin.definitionHash)).size !== 1) foundationError('Ambiguous authenticated legacy Pipeline generation identity');
  const pin = candidates[0];
  if (pin.definitionHash === pipeline.canonicalDefinition) return null;
  return { definitionHash: pin.definitionHash, receipt: { schemaVersion: 'mme-dependency-pipeline-identity-v1', resourceId: pipeline.id,
    recordedArchive: pin.recordedArchive, loadedArchive: loaded(runtime).find(pack => pack.id === pipeline.packId)?.integrity,
    actualCanonicalSha256: mmeSha256Hex(pipeline.canonicalDefinition), logicalCanonicalSha256: mmeSha256Hex(pin.definitionHash) } };
}
