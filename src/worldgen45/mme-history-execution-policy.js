// Explicit successor for one resource-scoped capability declaration. V1 history
// remains conservative. This module validates proof shape, never grants archive
// authority or relaxes an actual resource/execution comparison.
import { RESOURCE_TYPES, WORLDGEN45_RESOURCE_TYPES } from '../mods3/constants.js';
import { assertMod3PackKeys, MAX_ACTIVE_MOD3_PACKS } from '../mods3/pack-identity.js';
export const EXECUTION_HISTORY_RECORD = 'mme-dependency-history-record-v2';
export const EXECUTION_HISTORY_CONTRACT = 'mme-history-resource-execution-v1';
export const ADDITIVE_EXECUTION_FEATURE = 'pipeline-runtime-envelope-v1';
const hash = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const identifier = value => typeof value === 'string' && /^[a-z0-9][a-z0-9_-]{0,63}$/.test(value);
const exact = (value, keys) => value && typeof value === 'object' && !Array.isArray(value)
  && Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
const unique = (rows, key) => Array.isArray(rows) && new Set(rows.map(key)).size === rows.length;
const tuple = value => ({ id: value.id, version: value.version, integrity: value.integrity });
const tupleKey = value => JSON.stringify(tuple(value));
export function validExecutionHistoryRecord(record) {
  try {
    if (!exact(record, ['schemaVersion','source','packages','resources','assets','pipelines','artifacts','setTemplate','executionPolicy'])
      || record.schemaVersion !== EXECUTION_HISTORY_RECORD || !record.source || typeof record.source !== 'object'
      || !Array.isArray(record.packages) || !record.packages.length || record.packages.length > MAX_ACTIVE_MOD3_PACKS
      || !unique(record.packages, row => row.id)
      || record.packages.some(row => !identifier(row.id) || !row.version || typeof row.version !== 'string' || !hash(row.integrity)
        || row.manifest?.id !== row.id || row.manifest?.version !== row.version)
      || !unique(record.setTemplate?.packs, row => row.id)
      || record.setTemplate.packs.length !== record.packages.length
      || record.packages.some(row => !record.setTemplate.packs.some(pack => tupleKey(pack) === tupleKey(row)))) return false;
    assertMod3PackKeys(record.packages.map(pack => `${pack.id}@${pack.version}`), '$history.packages');
    const policy = record.executionPolicy;
    if (!exact(policy, ['schemaVersion','feature','owners']) || policy.schemaVersion !== EXECUTION_HISTORY_CONTRACT
      || policy.feature !== ADDITIVE_EXECUTION_FEATURE || !Array.isArray(policy.owners) || !policy.owners.length
      || !unique(policy.owners, row => row.id)
      || policy.owners.some(owner => !exact(owner, ['id','version','integrity'])
        || !record.packages.some(pack => tupleKey(pack) === tupleKey(owner) && pack.manifest.usePolicy !== 'all-enabled'
          && Array.isArray(pack.manifest.features) && !pack.manifest.features.includes(ADDITIVE_EXECUTION_FEATURE)))) return false;
    if (!Array.isArray(record.artifacts) || !record.artifacts.length || record.artifacts.length > 4096
      || !unique(record.artifacts, pin => pin.compiledDescriptorSha256 + ':' + pin.provenanceSha256)
      || record.artifacts.some(pin => !exact(pin, ['logicalWorldId','compiledDescriptorSha256','provenanceSha256','packageId','generationVersion'])
        || !/^mme-(?:0[1-9]|1[0-9]|2[0-4])-0[1-6]$/.test(pin.logicalWorldId)
        || !hash(pin.compiledDescriptorSha256) || !hash(pin.provenanceSha256)
        || pin.generationVersion !== 'mme-generation-v2' || !policy.owners.some(owner => owner.id === pin.packageId))
      || policy.owners.some(owner => !record.artifacts.some(pin => pin.packageId === owner.id))) return false;
    if (!Array.isArray(record.resources) || !record.resources.length
      || !unique(record.resources, row => row.resourceType + '\0' + row.resourceId)
      || record.resources.some(row => {
        const execution = WORLDGEN45_RESOURCE_TYPES.includes(row.resourceType);
        return !exact(row, ['resourceType','resourceId','canonicalSha256', ...(execution ? ['executionSha256'] : [])])
          || !RESOURCE_TYPES.includes(row.resourceType) || typeof row.resourceId !== 'string' || !row.resourceId.includes(':')
          || !hash(row.canonicalSha256) || execution && !hash(row.executionSha256);
      }) || !record.resources.some(row => WORLDGEN45_RESOURCE_TYPES.includes(row.resourceType))
      || !Array.isArray(record.assets) || !unique(record.assets, row => row.packId + '\0' + row.path)
      || record.assets.some(row => !exact(row, ['packId','path','sha256']) || !hash(row.sha256)
        || !record.packages.some(pack => pack.id === row.packId) || typeof row.path !== 'string'
        || row.path.startsWith('/') || row.path.includes('\\') || row.path.split('/').includes('..'))
      || !Array.isArray(record.pipelines) || !unique(record.pipelines, row => row.resourceId)
      || record.pipelines.some(row => !exact(row, ['resourceId','materializedWithoutFeaturesSha256','definitionHash','recordedArchive'])
        || typeof row.resourceId !== 'string' || !row.resourceId.includes(':')
        || !hash(row.materializedWithoutFeaturesSha256) || !hash(row.recordedArchive)
        || typeof row.definitionHash !== 'string' || !row.definitionHash)) return false;
    return true;
  } catch { return false; }
}
