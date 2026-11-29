// T15's explicit product seam. Unregistered Worlds cannot opt into a preview.
import { CORE_VISUAL_LIBRARY } from '../core-visuals/catalog.js';
import { produceMarsh, verifyMarsh } from './mme-weather-marsh.js';
import { produceRidge, verifyRidge } from './mme-weather-ridge.js';
import { produceAsh, verifyAsh } from './mme-weather-ash.js';
import {produceWhiteNight,verifyWhiteNight} from './mme-weather-white-night.js';
import {producePetal,verifyPetal} from './mme-weather-petal.js';
import {produceSnow,verifySnow} from './mme-weather-snow.js';
import {validateSnowSource} from './mme-weather-snow-source.js';
import { validateAshSource } from './mme-weather-ash-source.js';
export const WEATHER_CONTENT_SCHEMA='t15-weather-content-v1';
export function weatherFail(message){const e=new TypeError(`T15 weather: ${message}`);e.code='E_WEATHER_CONTENT';throw e;}
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
export function requireWeatherFoundation(v){if(v?.schemaVersion!=='mme-foundation-v1'||v.generationVersion!=='mme-generation-v2')weatherFail('explicit generation-v2 foundation required');}
export function validateWeatherContent(p,id=null){
 if(!exact(p,['schemaVersion','world','geographyPreset','chapters','destinationLandmarkId','landmarkAsset','places','source'])||p.schemaVersion!==WEATHER_CONTENT_SCHEMA||!['W01','W02','W03','W04','W05','W06'].includes(p.world)||p.geographyPreset!==({W01:'G22',W02:'G16',W03:'G05',W04:'G20',W05:'G19',W06:'G32'}[p.world])||id&&id!==`mme-15-${p.world.slice(1)}`)weatherFail('invalid implemented World/Geography identity');
 if(!Array.isArray(p.chapters)||p.chapters.length!==3||p.chapters.some(v=>typeof v!=='string'||!v.trim()||v.length>80))weatherFail('three meaningful chapters required');
 if(p.world==='W04'){
  if(p.destinationLandmarkId!=='lee-waiting-bench'||p.landmarkAsset!=='core:obstacle-bench'||p.places?.length!==1||!exact(p.places[0],['id','nameJa','asset'])||p.places[0].id!==p.destinationLandmarkId||p.places[0].nameJa!=='風待ちのベンチ'||p.places[0].asset!==p.landmarkAsset)weatherFail('actual W04 lee waiting bench identity differs');
  validateSnowSource(p.source);return p;
 }
 if(p.world==='W03'){
  if(p.destinationLandmarkId!=='ash-well-approach'||p.landmarkAsset!=='core:obstacle-low-table'||p.places?.length!==1||!exact(p.places[0],['id','nameJa','asset'])||p.places[0].id!==p.destinationLandmarkId||p.places[0].nameJa!=='灰井戸の汲み台'||p.places[0].asset!==p.landmarkAsset)weatherFail('actual W03 well drawing platform identity differs');
  validateAshSource(p.source);return p;
 }
 if(p.world==='W06'){
  if(p.destinationLandmarkId!=='far-harbour-signal'||p.landmarkAsset!=='core:obstacle-signal-tower'||!Array.isArray(p.places)||p.places.length!==2||p.places.some((v,i)=>!exact(v,['id','nameJa','asset'])||Object.entries([{id:'far-harbour-signal',nameJa:'対岸港の白夜信号塔',asset:'core:obstacle-signal-tower'},{id:'near-harbour-mooring',nameJa:'出発港の繋留場',asset:'core:obstacle-barrel-stack'}][i]).some(([k,x])=>v[k]!==x)))weatherFail('actual W06 opposing ports differ');
  const s=p.source;if(!exact(s,['pipelineId','bindingId','resourceRef','projectionRevision','file','fileSha256'])||s.pipelineId!=='PL02'||s.bindingId!=='w06-white-night-dunes'||s.resourceRef!=='mega-mega-expansion-t15:pl02-white-night-dunes'||s.projectionRevision!=='pl02-white-night-shore-v1'||s.file!=='authoring/mme/pipelines/pipeline-library.v1.json'||!/^[0-9a-f]{64}$/.test(s.fileSha256))weatherFail('actual W06 PL02 source identity differs');return p;
 }
 const spec=p.world==='W01'?['fog-signal','core:obstacle-stone-lantern','PL16','w01-marsh-web','pl16-marsh-web','pl16-marsh-web-v1']:p.world==='W05'?['petal-wind-arch','core:obstacle-broken-arch','PL04','w05-petal-patches','pl04-petal-patches','pl04-petal-groves-v1']:['storm-refuge','core:obstacle-standing-stone','PL03','w02-storm-drainage','pl03-storm-drainage','pl03-storm-drainage-v1'];
 if(p.destinationLandmarkId!==spec[0]||p.landmarkAsset!==spec[1]||p.places?.length!==1||p.places.some(r=>!exact(r,['id','nameJa','asset'])||r.id!==p.destinationLandmarkId||typeof r.nameJa!=='string'||!r.nameJa||r.nameJa.length>80||r.asset!==p.landmarkAsset||CORE_VISUAL_LIBRARY.asset(r.asset).kind!=='object'))weatherFail('physical weather landmark identity missing');
 const s=p.source;if(!exact(s,['pipelineId','bindingId','resourceRef','projectionRevision','file','fileSha256'])||s.pipelineId!==spec[2]||s.bindingId!==spec[3]||s.resourceRef!==`mega-mega-expansion-t15:${spec[4]}`||s.projectionRevision!==spec[5]||s.file!=='authoring/mme/pipelines/pipeline-library.v1.json'||!/^[0-9a-f]{64}$/.test(s.fileSha256))weatherFail('genuine weather library identity missing');return p;
}
export function produceWeatherContent(f,o){validateWeatherContent(o.profile);return ({W01:produceMarsh,W02:produceRidge,W03:produceAsh,W04:produceSnow,W05:producePetal,W06:produceWhiteNight}[o.profile.world])(f,o);}
export function verifyWeatherContent(f,p,g,l,w,floor,view){validateWeatherContent(p);if(p.world==='W06')return verifyWhiteNight(f,p,g,l,w,view,floor);if(p.world==='W05')return verifyPetal(f,p,g,l,w,view,floor);if(p.world==='W04')return verifySnow(f,p,g,l,view,floor);if(p.world==='W03')return verifyAsh(f,p,g,l,view,floor);return (p.world==='W01'?verifyMarsh:verifyRidge)(f,p,g,l,w,floor);}
