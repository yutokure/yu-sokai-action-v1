import {validateSandCorridor,produceSandCorridor,verifySandCorridor} from './mme-reclamation-corridor.js';
import {validateGlassMachine,produceGlassMachine,verifyGlassMachine} from './mme-reclamation-glass-machine.js';
import {produceReclamationSemantic,verifyReclamationSemantic} from './mme-reclamation-semantic.js';
// T24 is opt-in content on the existing MME product path. Only completed
// Worlds are admitted; this is neither a preview hook nor a new Host mode.
import { CORE_VISUAL_LIBRARY } from '../core-visuals/catalog.js';
import { producePolder, verifyPolder } from './mme-reclamation-polder.js';
import { produceQuarryGarden, verifyQuarryGarden } from './mme-reclamation-garden.js';
import { produceHarborShelter, verifyHarborShelter, validateHarborShelter } from './mme-reclamation-harbor.js';
import { validateGardenSource } from './mme-reclamation-garden-source.js';
import {validateReusedCanals,produceReusedCanals,verifyReusedCanals} from './mme-reclamation-canals.js';
export const RECLAMATION_CONTENT_SCHEMA='t24-reclamation-content-v1';
export function reclamationFail(message){const e=new TypeError(`T24 reclamation: ${message}`);e.code='E_RECLAMATION_CONTENT';throw e;}
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
export function requireReclamationFoundation(v){if(v?.schemaVersion!=='mme-foundation-v1'||v.generationVersion!=='mme-generation-v2')reclamationFail('explicit generation-v2 foundation required');}
export function validateReclamationContent(p,id=null){
 if(p?.world==='W06')return validateSandCorridor(p,id);
 if(p?.world==='W05')return validateGlassMachine(p,id);
 if(p?.world==='W04')return validateReusedCanals(p,id);
 if(p?.world==='W03')return validateHarborShelter(p,id);
 if(p?.world==='W02'){
  if(!exact(p,['schemaVersion','world','geographyPreset','chapters','destinationLandmarkId','landmarkAsset','places','source'])||p.schemaVersion!==RECLAMATION_CONTENT_SCHEMA||p.geographyPreset!=='G17'||id&&id!=='mme-24-02'||p.chapters?.length!==3||p.chapters.some(s=>typeof s!=='string'||!s.trim()||s.length>80))reclamationFail('invalid W02 quarry garden identity/chapters');
  if(p.destinationLandmarkId!=='garden-monolith'||p.landmarkAsset!=='core:obstacle-standing-stone'||p.places?.length!==1||!exact(p.places[0],['id','nameJa','asset'])||p.places[0].id!==p.destinationLandmarkId||p.places[0].nameJa!=='切り残しの置き庭'||p.places[0].asset!==p.landmarkAsset)reclamationFail('physical repurposed stone garden required');
  validateGardenSource(p.source);return p;
 }
 if(!exact(p,['schemaVersion','world','geographyPreset','chapters','destinationLandmarkId','landmarkAsset','places','source'])||p.schemaVersion!==RECLAMATION_CONTENT_SCHEMA||p.world!=='W01'||p.geographyPreset!=='G22'||id&&id!=='mme-24-01')reclamationFail('invalid implemented World/Geography identity');
 if(!Array.isArray(p.chapters)||p.chapters.length!==3||p.chapters.some(s=>typeof s!=='string'||!s.trim()||s.length>80))reclamationFail('three meaningful chapters required');
 if(p.destinationLandmarkId!=='polder-sluice'||p.landmarkAsset!=='core:obstacle-steam-pump'||p.places?.length!==1||!exact(p.places[0],['id','nameJa','asset'])||p.places[0].id!==p.destinationLandmarkId||p.places[0].nameJa!=='旧排水門の揚水台'||p.places[0].asset!==p.landmarkAsset||CORE_VISUAL_LIBRARY.asset(p.landmarkAsset)?.kind!=='object')reclamationFail('physical old pump identity missing');
 const s=p.source;if(!exact(s,['pipelineId','bindingId','resourceRef','projectionRevision','file','fileSha256'])||s.pipelineId!=='PL15'||s.bindingId!=='w01-polder-levees'||s.resourceRef!=='mega-mega-expansion-t24:pl15-polder-levees'||s.projectionRevision!=='pl15-polder-levees-v1'||s.file!=='authoring/mme/pipelines/pipeline-library.v1.json'||!/^[0-9a-f]{64}$/.test(s.fileSha256))reclamationFail('actual PL15 source identity missing');return p;
}
export function produceReclamationContent(f,o){validateReclamationContent(o.profile);const raw=o.profile.world==='W06'?produceSandCorridor(f,o):o.profile.world==='W05'?produceGlassMachine(f,o):o.profile.world==='W04'?produceReusedCanals(f,o):o.profile.world==='W03'?produceHarborShelter(f,o):o.profile.world==='W02'?produceQuarryGarden(f,o):producePolder(f,o);produceReclamationSemantic(f,o,raw);return raw;}
export function verifyReclamationContent(f,p,g,l,w,floor,view){validateReclamationContent(p);const raw=p.world==='W06'?verifySandCorridor(f,p,g,l,w,floor,view):p.world==='W05'?verifyGlassMachine(f,p,g,l,w,floor,view):p.world==='W04'?verifyReusedCanals(f,p,g,l,w,floor,view):p.world==='W03'?verifyHarborShelter(f,p,g,l,w,floor,view):p.world==='W02'?verifyQuarryGarden(f,p,g,l,w,floor,view):verifyPolder(f,p,g,l,w,floor,view);verifyReclamationSemantic(f,p,g,floor,view);return raw;}
