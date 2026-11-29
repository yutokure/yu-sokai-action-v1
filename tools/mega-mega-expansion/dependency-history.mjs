import { buildContentClosure, digest, foundationResourceSnapshot, verifyFoundationIdentity } from '../../src/worldgen45/mme-foundation-identity.js';
import { WORLDGEN45_RESOURCE_TYPES } from '../../src/mods3/constants.js';
import { EXECUTION_HISTORY_RECORD, EXECUTION_HISTORY_CONTRACT, ADDITIVE_EXECUTION_FEATURE, validExecutionHistoryRecord } from '../../src/worldgen45/mme-history-execution-policy.js';
import { resolvedModSetIdentity } from '../../src/mods3/resolved-set-identity.js';
import { categoryAdditionPipelineExecutionIdentity } from '../../src/worldgen45/mme-category-compatibility.js';
import { artifactProvenanceHash } from '../../src/worldgen45/mme-dependency-authority.js';
import { dependencyPipelineExecutionIdentity } from '../../src/worldgen45/mme-dependency-compatibility.js';

export function artifactPins(artifacts, { executionScope = false } = {}) {
  const pins = new Map();
  const add = artifact => {
    pins.set(`${artifact.provenance.compiledDescriptorSha256}:${artifactProvenanceHash(artifact)}`, { logicalWorldId: artifact.descriptor.logicalWorldId,
      compiledDescriptorSha256: artifact.provenance.compiledDescriptorSha256, provenanceSha256: artifactProvenanceHash(artifact),
      ...(executionScope ? { packageId: artifact.descriptor.packageId, generationVersion: artifact.provenance.foundation?.generationBasis?.schemaVersion } : {}) });
    for (const row of artifact.descriptor.bindings.thematicStageProfile?.variants || []) add(row.artifact);
  };
  for (const artifact of artifacts) add(artifact);
  return [...pins.values()].sort((a, b) => a.compiledDescriptorSha256.localeCompare(b.compiledDescriptorSha256));
}

// Call only with the result of the strict archive inspector/resolver. No
// package-provided compatibility declarations or copied manifest digests enter
// the record. Authentication of a historical input belongs to the caller.
export function dependencyHistoryRecord(runtime, artifacts, source, { historyContract } = {}) {
  if (historyContract !== undefined && historyContract !== EXECUTION_HISTORY_CONTRACT) throw new Error('Unknown predecessor history contract');
  const executionScope = historyContract === EXECUTION_HISTORY_CONTRACT;
  const archives = rows => rows.map(({ id, version, integrity }) => ({ id, version, integrity })).sort((a,b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  if (executionScope) {
    const actual = archives(resolvedModSetIdentity(runtime.resolved.order, runtime.resolved.worldSeed).packs);
    const validate = artifact => {
      const f = artifact.provenance?.foundation;
      if (f?.generationBasis?.schemaVersion !== 'mme-generation-v2' || f.closure?.schemaVersion !== 'mme-content-closure-v2'
        || JSON.stringify(archives(f.archiveIntegrity || [])) !== JSON.stringify(actual)) throw new Error('Execution-scoped history requires genuine exact-distribution generation-v2 originals');
      verifyFoundationIdentity(runtime, artifact);
      for (const variant of artifact.descriptor.bindings?.thematicStageProfile?.variants || []) validate(variant.artifact);
    };
    for (const artifact of artifacts) validate(artifact);
  }
  const packages = [], resources = [], assets = [], pipelines = [];
  const closures = artifacts.map(artifact => buildContentClosure(runtime, artifact.descriptor, executionScope ? 'mme-generation-v2' : undefined));
  const originalResources = closures.flatMap(closure => closure.resources), executionPins = new Map();
  for (const row of originalResources) if (executionScope && row.executionSha256) {
    const key = `${row.resourceType}:${row.resourceId}`;
    if (executionPins.has(key) && executionPins.get(key) !== row.executionSha256) throw new Error('Contradictory original execution proofs');
    executionPins.set(key, row.executionSha256);
  }
  const required = new Set(originalResources.map(row => `${row.resourceType}:${row.resourceId}`));
  // Audio is pooled: preserve every previously exported Scene, including a
  // Scene belonging to a category absent from this particular saved World.
  for (const pack of runtime.resolved.order) for (const id of pack.resourceSummary.audioScene || []) required.add(`audioScene:${id}`);
  for (const pack of runtime.resolved.order) {
    packages.push({ id: pack.id, version: pack.version, integrity: pack.integrity, manifest: pack.manifest });
    for (const [type, ids] of Object.entries(pack.resourceSummary)) for (const id of ids) {
      if (!required.has(`${type}:${id}`)) continue;
      const resource = runtime.resource(type, id);
      if (!resource) throw new Error(`Historical live resource missing: ${type}:${id}`);
      resources.push({ resourceType: type, resourceId: id, canonicalSha256: digest(foundationResourceSnapshot(resource, type)),
        ...(executionScope && WORLDGEN45_RESOURCE_TYPES.includes(type) ? { executionSha256: executionPins.get(`${type}:${id}`) } : {}) });
      if (type === 'algorithmPipeline') {
        const materialized = runtime.materializeAlgorithmPipeline(id);
        const { packFeatures, canonicalDefinition, ...definition } = materialized;
        const legacy = dependencyPipelineExecutionIdentity(runtime, materialized) ?? categoryAdditionPipelineExecutionIdentity(runtime, materialized);
        pipelines.push({ resourceId: id, materializedWithoutFeaturesSha256: digest(definition),
          definitionHash: legacy?.definitionHash || canonicalDefinition,
          recordedArchive: legacy?.receipt.recordedArchive || pack.integrity });
      }
    }
    for (const [path, sha256] of Object.entries(pack.assetHashes)) assets.push({ packId: pack.id, path, sha256 });
  }
  const pins = artifactPins(artifacts, { executionScope });
  const owners = executionScope ? [...new Set(pins.map(pin => pin.packageId))].sort().map(id => {
    const pack = packages.find(pack => pack.id === id);
    if (!pack) throw new Error('Original artifact owner is absent from the strict distribution');
    return { id: pack.id, version: pack.version, integrity: pack.integrity };
  }) : [];
  const record = { schemaVersion: executionScope ? EXECUTION_HISTORY_RECORD : 'mme-dependency-history-record-v1', source,
    packages, resources, assets, pipelines, artifacts: pins, setTemplate: resolvedModSetIdentity(runtime.resolved.order, runtime.resolved.worldSeed),
    ...(executionScope ? { executionPolicy: { schemaVersion: EXECUTION_HISTORY_CONTRACT, feature: ADDITIVE_EXECUTION_FEATURE, owners } } : {}) };
  if (executionScope && !validExecutionHistoryRecord(record)) throw new Error('Invalid explicit resource execution history proof');
  return record;
}
