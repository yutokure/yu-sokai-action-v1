export const COAST_MATERIAL_POLICY_VERSION='mme-coast-material-v2';
export function normalizeCoastMaterialPolicy(value) {
 if(value===undefined)return undefined;
 if(!value || typeof value!=='object' || Array.isArray(value) || Object.keys(value).sort().join(',')!=='environment,schemaVersion'
  || value.schemaVersion!==COAST_MATERIAL_POLICY_VERSION || !['marine','inland'].includes(value.environment)) throw new TypeError('Invalid explicit coast material policy');
 return Object.freeze({schemaVersion:COAST_MATERIAL_POLICY_VERSION,environment:value.environment});
}
export function coastPresentation(policy) {
 const normalized=normalizeCoastMaterialPolicy(policy);
 return normalized?.environment==='inland'
  ? {wall:'surface-deep-water-as-wall',decoration:'core:decor-pebble-cluster'}
  : {wall:'wall-coral',decoration:'core:decor-seaweed'};
}
