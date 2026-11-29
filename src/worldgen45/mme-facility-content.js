// Explicit T09 opt-in. Each facility keeps its own physical producer.
import { CORE_VISUAL_LIBRARY } from '../core-visuals/catalog.js';
import { produceCourtyardSchool, verifyCourtyardSchool } from './mme-courtyard-school.js';
import {produceHospitalWards,verifyHospitalWards,validateWardTemplates} from './mme-hospital-wards.js';
import {produceHotelRing,verifyHotelRing,validateHotelTemplates} from './mme-hotel-ring.js';
import {produceAirportTerminal,verifyAirportTerminal} from './mme-airport-terminal.js';
import {produceColdLogistics,verifyColdLogistics} from './mme-cold-logistics.js';
import {produceResearchCampus,verifyResearchCampus,validateCampusTemplates} from './mme-research-campus.js';
export const FACILITY_CONTENT_SCHEMA='t09-facility-content-v1';
const fail=m=>{const e=new TypeError(m);e.code='E_FACILITY_CONTENT';throw e;};
const exact=(v,ks)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===ks.length&&ks.every(k=>Object.hasOwn(v,k));
export function validateFacilityContent(p,id=null){
 if(!exact(p,['schemaVersion','world','chapters','destinationLandmarkId','landmarkAsset','places','source'])||p.schemaVersion!==FACILITY_CONTENT_SCHEMA||!['W01','W02','W03','W04','W05','W06'].includes(p.world)||id&&id!==`mme-09-${p.world.slice(1)}`||!Array.isArray(p.chapters)||p.chapters.length!==3||p.chapters.some(v=>typeof v!=='string'||!v||v.length>80))fail('invalid T09 identity/chapters');
 if(!Array.isArray(p.places)||p.places.map(v=>v.id).join(',')!==(p.world==='W01'?'library-table,courtyard-bench,service-lockers':p.world==='W02'?'ward-bed,nurse-station,supply-locker':p.world==='W04'?'departure-lounge,maintenance-desk,baggage-transfer':p.world==='W05'?'research-bench,campus-commons,instrument-transfer':p.world==='W06'?'cold-storage,dispatch-reception,cooling-service':'guest-bed,ring-lounge,linen-wardrobe'))fail('facility required use contexts differ');
 for(const v of p.places)if(!exact(v,['id','nameJa','asset'])||!v.nameJa||CORE_VISUAL_LIBRARY.asset(v.asset).kind!=='object')fail('invalid facility place');
 if(p.destinationLandmarkId!==p.places[0].id||p.landmarkAsset!==p.places[0].asset)fail('school destination differs');
 const s=p.source;
 if(p.world==='W06'){if(!exact(s,['pipelineId','file','fileSha256','bindingId','resourceRef','projectionRevision'])||s.pipelineId!=='PL18'||s.file!=='authoring/mme/pipelines/pipeline-library.v1.json'||!/^[a-f0-9]{64}$/.test(s.fileSha256)||s.bindingId!=='w06-logistics-skeleton'||s.resourceRef!=='mega-mega-expansion-t09:pl18-logistics-skeleton'||s.projectionRevision!=='pl18-cold-logistics-v1')fail('genuine Runtime PL18 logistics source required');return p;}
 if(p.world==='W05'){if(!exact(s,['pipelineId','file','fileSha256','projectionRevision','templates'])||s.pipelineId!=='PL33'||s.file!=='authoring/mme/content/sources/t09-campus-pl33.v1.json'||!/^[a-f0-9]{64}$/.test(s.fileSha256)||s.projectionRevision!=='pl33-research-campus-v1')fail('genuine whole PL33 campus source required');validateCampusTemplates(s);return p;}
 if(p.world==='W04'){if(!exact(s,['pipelineId','file','fileSha256','bindingId','resourceRef','projectionRevision'])||s.pipelineId!=='PL11'||s.file!=='authoring/mme/pipelines/pipeline-library.v1.json'||!/^[a-f0-9]{64}$/.test(s.fileSha256)||s.bindingId!=='w04-terminal-wings'||s.resourceRef!=='mega-mega-expansion-t09:pl11-terminal-wings'||s.projectionRevision!=='pl11-airport-terminal-v1')fail('genuine PL11 terminal source required');return p;}
 if(p.world==='W03'){if(!exact(s,['pipelineId','file','fileSha256','projectionRevision','templates'])||s.pipelineId!=='PL29'||s.file!=='authoring/mme/content/sources/t09-hotel-pl29.v1.json'||!/^[a-f0-9]{64}$/.test(s.fileSha256)||s.projectionRevision!=='pl29-hotel-ring-v1')fail('whole PL29 hotel source required');validateHotelTemplates(s);return p;}
 if(p.world==='W02'){if(!exact(s,['pipelineId','file','fileSha256','projectionRevision','templates'])||s.pipelineId!=='PL31'||s.file!=='authoring/mme/content/sources/t09-ward-pl31.v1.json'||!/^[a-f0-9]{64}$/.test(s.fileSha256)||s.projectionRevision!=='pl31-hospital-distribution-v1')fail('genuine whole PL31 hospital source required');validateWardTemplates(s);return p;}
 if(!exact(s,['pipelineId','file','fileSha256','bindingId','resourceRef','projectionRevision'])||s.pipelineId!=='PL10'||s.file!=='authoring/mme/pipelines/pipeline-library.v1.json'||!/^[a-f0-9]{64}$/.test(s.fileSha256)||s.bindingId!=='w01-school-rooms'||s.resourceRef!=='mega-mega-expansion-t09:pl10-school-rooms'||s.projectionRevision!=='pl10-courtyard-school-v2')fail('genuine PL10 school source required');
 return p;
}
export function produceFacilityContent(f,o){validateFacilityContent(o.profile);return o.profile.world==='W06'?produceColdLogistics(f,o):o.profile.world==='W05'?produceResearchCampus(f,o):o.profile.world==='W04'?produceAirportTerminal(f,o):o.profile.world==='W03'?produceHotelRing(f,o):o.profile.world==='W02'?produceHospitalWards(f,o):produceCourtyardSchool(f,o);}
export function verifyFacilityContent(f,p,g,l){validateFacilityContent(p);return p.world==='W06'?verifyColdLogistics(f,p,g,l):p.world==='W05'?verifyResearchCampus(f,p,g,l):p.world==='W04'?verifyAirportTerminal(f,p,g,l):p.world==='W03'?verifyHotelRing(f,p,g,l):p.world==='W02'?verifyHospitalWards(f,p,g,l):verifyCourtyardSchool(f,p,g,l);}
