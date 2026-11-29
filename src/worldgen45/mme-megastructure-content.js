// Explicit completed T18 World dispatch. Unknown slots never fall through.
import {produceRingHabitat,verifyRingHabitat} from './mme-ring-habitat.js';
import {produceGenerationShip,verifyGenerationShip} from './mme-generation-ship.js';
import {produceStoppedMachine,verifyStoppedMachine} from './mme-stopped-machine.js';
import {produceLayerGarden,verifyLayerGarden} from './mme-layer-garden.js';
import {produceOrbitalCourts,verifyOrbitalCourts} from './mme-orbital-courts.js';
import {validateOrbitalSource} from './mme-orbital-source.js';
import {produceSeaEmbankment,verifySeaEmbankment} from './mme-sea-embankment.js';
import {validateSeawallSource} from './mme-seawall-source.js';
import {validateGreenhouseSource} from './mme-greenhouse-source.js';
import {validateRingSource} from './mme-ring-source.js';
export function megastructureError(message){const e=new TypeError('T18: '+message);e.code='E_MEGASTRUCTURE_CONTENT';throw e;}
const exact=(v,k)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
export function validateMegastructureContent(p,id=null){
 const known={W01:['mme-18-01','G28','habitat-pressure-hub','core:obstacle-bulkhead-console'],W02:['mme-18-02','G26','ship-life-support','core:obstacle-life-support-unit'],W03:['mme-18-03','G31','stopped-machine-core','core:obstacle-reactor-core'],W04:['mme-18-04','G29','greenhouse-growth-control','core:obstacle-life-support-unit'],W05:['mme-18-05','G07','sea-pressure-control','core:obstacle-valve-station'],W06:['mme-18-06','G25','orbital-telemetry-control','core:obstacle-bulkhead-console']},k=known[p?.world];
 if(!exact(p,['schemaVersion','world','geographyPreset','chapters','destinationLandmarkId','landmarkAsset','places','source'])||p.schemaVersion!=='t18-megastructure-content-v1'||!k||p.geographyPreset!==k[1]||id&&id!==k[0]||p.chapters?.length!==3||p.chapters.some(c=>typeof c!=='string'||!c||c.length>80))megastructureError('only completed own World/Geography and three chapters are admitted');
 if(p.destinationLandmarkId!==k[2]||p.landmarkAsset!==k[3]||p.places?.length!==1||!exact(p.places[0],['id','nameJa','asset'])||p.places[0].id!==k[2]||p.places[0].asset!==k[3]||!p.places[0].nameJa)megastructureError('genuine own required equipment landmark required');
 if(p.world==='W01')validateRingSource(p.source);
 else if(p.world==='W04')validateGreenhouseSource(p.source);
 else if(p.world==='W05')validateSeawallSource(p.source);
 else if(p.world==='W06')validateOrbitalSource(p.source);
 else {const s=p.source,expected=p.world==='W02'?['PL11','w02-ship-wards','mega-mega-expansion-t18:pl11-ship-wards','pl11-generation-ship-v2']:['PL19','w03-stopped-machine','mega-mega-expansion-t18:pl19-stopped-machine','pl19-stopped-machine-v2'];if(!exact(s,['kind','pipelineId','file','fileSha256','bindingId','resourceRef','projectionRevision'])||s.kind!=='runtime-preserve-raw'||s.pipelineId!==expected[0]||s.file!=='authoring/mme/pipelines/pipeline-library.v1.json'||s.fileSha256!=='a53146167f22e43f02cbaec630f5a0c6d9314f10cb944473a8bd1231817bfc4c'||s.bindingId!==expected[1]||s.resourceRef!==expected[2]||s.projectionRevision!==expected[3])megastructureError('exact own Runtime Pipeline source required');}
 return p;
}
export function requireMegastructureFoundation(c){if(c?.schemaVersion!=='mme-foundation-v1'||c.generationVersion!=='mme-generation-v2')megastructureError('explicit new generation-v2 contract required');}
export function produceMegastructureContent(f,o){validateMegastructureContent(o.profile);return o.profile.world==='W01'?produceRingHabitat(f,o):o.profile.world==='W02'?produceGenerationShip(f,o):o.profile.world==='W03'?produceStoppedMachine(f,o):o.profile.world==='W04'?produceLayerGarden(f,o):o.profile.world==='W05'?produceSeaEmbankment(f,o):produceOrbitalCourts(f,o);}
export function verifyMegastructureContent(f,p,g,l){validateMegastructureContent(p);return p.world==='W01'?verifyRingHabitat(f,p,g,l):p.world==='W02'?verifyGenerationShip(f,p,g,l):p.world==='W03'?verifyStoppedMachine(f,p,g,l):p.world==='W04'?verifyLayerGarden(f,p,g,l):p.world==='W05'?verifySeaEmbankment(f,p,g,l):verifyOrbitalCourts(f,p,g,l);}
