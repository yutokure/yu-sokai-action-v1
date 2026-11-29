import {validateDrownedCity,produceDrownedCity,verifyDrownedCity} from './mme-drowned-city.js';
import {validateTrenchObservatory,produceTrenchObservatory,verifyTrenchObservatory} from './mme-trench-observatory.js';
import {validateThermalGarden,produceThermalGarden,verifyThermalGarden} from './mme-thermal-garden.js';
import {validateWreckGraveyard,produceWreckGraveyard,verifyWreckGraveyard} from './mme-wreck-graveyard.js';
// T11 owns finite, walkable sea-floor content. No diving, swimming, new
// traversal mode or migration of an existing World is implied by this opt-in.
import { CORE_VISUAL_LIBRARY } from '../core-visuals/catalog.js';
import { produceCoralAtoll, verifyCoralAtoll } from './mme-coral-atoll.js';
import { validateKelpForest, produceKelpForest, verifyKelpForest } from './mme-kelp-forest.js';
export const OCEAN_CONTENT_SCHEMA='t11-ocean-content-v1';
export function oceanError(message){const e=new TypeError(`T11 ocean: ${message}`);e.code='E_OCEAN_CONTENT';throw e;}
const exact=(p,keys)=>p&&typeof p==='object'&&!Array.isArray(p)&&Object.keys(p).length===keys.length&&keys.every(k=>Object.hasOwn(p,k));
export function validateOceanContent(p,id=null){
 if(p?.world==='W06')return validateDrownedCity(p,id);
 if(p?.world==='W05')return validateTrenchObservatory(p,id);
 if(p?.world==='W04')return validateThermalGarden(p,id);
 if(p?.world==='W03')return validateWreckGraveyard(p,id);
 if(p?.world==='W02')return validateKelpForest(p,id);
 if(!exact(p,['schemaVersion','world','geographyPreset','chapters','destinationLandmarkId','landmarkAsset','places','source'])||p.schemaVersion!==OCEAN_CONTENT_SCHEMA||p.world!=='W01'||p.geographyPreset!=='G06'||id&&id!=='mme-11-01')oceanError('implemented World01/G06 identity required');
 if(!Array.isArray(p.chapters)||p.chapters.length!==3||p.chapters.some(x=>typeof x!=='string'||!x||x.length>80))oceanError('three named Floor distributions required');
 if(p.destinationLandmarkId!=='lagoon-reef'||p.landmarkAsset!=='core:obstacle-coral-column'||!Array.isArray(p.places)||p.places.length!==1)oceanError('required lagoon reef focus differs');
 for(const r of p.places)if(!exact(r,['id','nameJa','asset'])||r.id!==p.destinationLandmarkId||!r.nameJa||r.nameJa.length>80||r.asset!==p.landmarkAsset||CORE_VISUAL_LIBRARY.asset(r.asset).kind!=='object')oceanError('invalid physical reef focus');
 const s=p.source;
 if(!exact(s,['pipelineId','file','fileSha256','projectionRevision','stamps'])||s.pipelineId!=='PL20'||s.file!=='authoring/mme/pipelines/stamps/pl20.stamps.json'||!/^[a-f0-9]{64}$/.test(s.fileSha256)||s.projectionRevision!=='pl20-coral-atoll-v2'||!Array.isArray(s.stamps)||s.stamps.length!==2||s.stamps.map(x=>x.id).join(',')!=='a,b')oceanError('genuine bounded build-time PL20 source required');
 for(const r of s.stamps)if(!exact(r,['id','width','height','outputHash','rows'])||![48,64].includes(r.width)||r.height!==r.width||!/^[a-f0-9]{64}$/.test(r.outputHash)||!Array.isArray(r.rows)||r.rows.length!==r.height||r.rows.some(x=>typeof x!=='string'||x.length!==r.width||!/^[01]+$/.test(x)))oceanError('invalid DLA raster');
 return p;
}
export function produceOceanContent(f,o){validateOceanContent(o.profile);return o.profile.world==='W06'?produceDrownedCity(f,o):o.profile.world==='W05'?produceTrenchObservatory(f,o):o.profile.world==='W04'?produceThermalGarden(f,o):o.profile.world==='W03'?produceWreckGraveyard(f,o):o.profile.world==='W02'?produceKelpForest(f,o):produceCoralAtoll(f,o);}
export function verifyOceanContent(f,p,g,l){validateOceanContent(p);return p.world==='W06'?verifyDrownedCity(f,p,g,l):p.world==='W05'?verifyTrenchObservatory(f,p,g,l):p.world==='W04'?verifyThermalGarden(f,p,g,l):p.world==='W03'?verifyWreckGraveyard(f,p,g,l):p.world==='W02'?verifyKelpForest(f,p,g,l):verifyCoralAtoll(f,p,g,l);}
