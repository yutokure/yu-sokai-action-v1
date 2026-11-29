import{validateQuarryProfile,produceQuarryTerraces,verifyQuarryTerraces,validateQuarryProductBinding}from'./mme-quarry-terraces.js';
import{validatePipeProfile,producePipeAggregation,verifyPipeAggregation,validatePipeProductBinding}from'./mme-pipe-aggregation.js';
import {validateSubstationProfile,produceSubstation,verifySubstation,validateSubstationProductBinding} from './mme-substation.js';
import {validateMarshallingProfile,produceMarshallingYard,verifyMarshallingYard} from './mme-marshalling-yard.js';
// T10 is an explicit opt-in. Historical Worlds never enter this producer.
import { CORE_VISUAL_LIBRARY } from '../core-visuals/catalog.js';
import { produceCisternColonnade, verifyCisternColonnade } from './mme-cistern-colonnade.js';
import { produceDamIntake, verifyDamIntake } from './mme-dam-intake.js';

export const INFRASTRUCTURE_CONTENT_SCHEMA = 't10-infrastructure-content-v1';
export function infrastructureError(message) { const e = new TypeError(message); e.code = 'E_INFRASTRUCTURE_CONTENT'; throw e; }
const exact = (v, keys) => v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length === keys.length && keys.every(k => Object.hasOwn(v, k));
export function validateInfrastructureContent(p, logicalWorldId = null) {
  if(p?.world==='W06')return validateQuarryProfile(p,logicalWorldId);
  if(p?.world==='W05')return validatePipeProfile(p,logicalWorldId);
  if(p?.world==='W04')return validateSubstationProfile(p,logicalWorldId);
  if(p?.world==='W03')return validateMarshallingProfile(p,logicalWorldId);
  if (!exact(p, ['schemaVersion','world','chapters','destinationLandmarkId','landmarkAsset','places','source',...(p?.world==='W02'?['supportAsset']:[])])
    || p.schemaVersion !== INFRASTRUCTURE_CONTENT_SCHEMA || !['W01','W02'].includes(p.world)
    || logicalWorldId && logicalWorldId !== `mme-10-${p.world.slice(1)}`
    || !Array.isArray(p.chapters) || p.chapters.length !== 3 || p.chapters.some(v => typeof v !== 'string' || !v || v.length > 80)) infrastructureError('invalid implemented T10 World identity or chapters');
  if (!Array.isArray(p.places) || p.places.map(v => v.id).join(',') !== (p.world==='W01'?'intake-control,distribution-apron,headwater-bank':'waterline-meter,crossing-gallery,cave-listening-niche')) infrastructureError('T10 required hydraulic contexts differ');
  for (const place of p.places) if (!exact(place, ['id','nameJa','asset']) || !place.nameJa || CORE_VISUAL_LIBRARY.asset(place.asset).kind !== 'object') infrastructureError('invalid T10 context asset');
  if (p.destinationLandmarkId !== p.places[0].id || p.landmarkAsset !== p.places[0].asset) infrastructureError('T10 intake destination differs');
  if (p.world==='W02' && (p.supportAsset!=='core:obstacle-stone-column' || CORE_VISUAL_LIBRARY.asset(p.supportAsset).kind!=='object')) infrastructureError('real cistern column asset required');
  const s = p.source;
  if (!exact(s, ['pipelineId','file','fileSha256','bindingId','resourceRef','projectionRevision']) || s.pipelineId !== (p.world==='W01'?'PL19':'PL10')
    || s.file !== 'authoring/mme/pipelines/pipeline-library.v1.json' || !/^[a-f0-9]{64}$/.test(s.fileSha256)
    || s.bindingId !== (p.world==='W01'?'w01-intake-network':'w02-cistern-spans') || s.resourceRef !== (p.world==='W01'?'mega-mega-expansion-t10:pl19-intake-network':'mega-mega-expansion-t10:pl10-cistern-spans')
    || s.projectionRevision !== (p.world==='W01'?'pl19-dam-intake-v1':'pl10-cistern-colonnade-v2')) infrastructureError('genuine bounded G13/PL19 intake source required');
  return p;
}
export function produceInfrastructureContent(fragment, options) {
  validateInfrastructureContent(options.profile);
  if(options.profile.world==='W06')return produceQuarryTerraces(fragment,options);
  if(options.profile.world==='W05')return producePipeAggregation(fragment,options);
  if(options.profile.world==='W04')return produceSubstation(fragment,options);
  if(options.profile.world==='W03')return produceMarshallingYard(fragment,options);
  return options.profile.world==='W02'?produceCisternColonnade(fragment,options):produceDamIntake(fragment, options);
}
export function verifyInfrastructureContent(fragment, profile, goal, landmarks) {
  validateInfrastructureContent(profile);
  if(profile.world==='W06')return verifyQuarryTerraces(fragment,profile,goal,landmarks);
  if(profile.world==='W05')return verifyPipeAggregation(fragment,profile,goal,landmarks);
  if(profile.world==='W04')return verifySubstation(fragment,profile,goal,landmarks);
  if(profile.world==='W03')return verifyMarshallingYard(fragment,profile,goal,landmarks);
  return profile.world==='W02'?verifyCisternColonnade(fragment,profile,goal,landmarks):verifyDamIntake(fragment, profile, goal, landmarks);
}
export function validateInfrastructureProductBinding(bindings,ref){validateSubstationProductBinding(bindings,ref);validatePipeProductBinding(bindings,ref);return validateQuarryProductBinding(bindings,ref);}
