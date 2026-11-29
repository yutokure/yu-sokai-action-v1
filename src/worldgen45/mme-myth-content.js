// T03 owns its physical content and final reader. This explicit opt-in leaves
// accepted nature/tree profiles, seeds and saved generations on their old path.
import { CORE_VISUAL_LIBRARY } from '../core-visuals/catalog.js';
import { produceFjord, verifyFjord } from './mme-myth-fjord.js';
import { validateRingContent, produceRing, verifyRing } from './mme-myth-ring.js';
import { validatePassContent, producePass, verifyPass } from './mme-myth-pass.js';
import { validateGroveContent, produceGrove, verifyGrove } from './mme-myth-grove.js';
import {validateDivideContent,produceDivide,verifyDivide} from './mme-myth-divide.js';
import {validateUnderworldContent,produceUnderworld,verifyUnderworld} from './mme-myth-underworld.js';
export const MYTH_CONTENT_SCHEMA = 't03-myth-content-v1';
const exact=(p,keys)=>p&&typeof p==='object'&&!Array.isArray(p)&&Object.keys(p).length===keys.length&&keys.every(k=>Object.hasOwn(p,k));
export function mythFail(message){const e=new TypeError(`T03 myth: ${message}`);e.code='E_MYTH_CONTENT';throw e;}
export function validateMythContent(p,id=null){
 if(!exact(p,['schemaVersion','world','geographyPreset','chapters','destinationLandmarkId','landmarkAsset','places','source'])||p.schemaVersion!==MYTH_CONTENT_SCHEMA||!['W01','W02','W03','W04','W05','W06'].includes(p.world))mythFail('invalid World/Geography identity');
 if(!Array.isArray(p.chapters)||p.chapters.length!==3||p.chapters.some(x=>typeof x!=='string'||!x||x.length>80))mythFail('three named Depth chapters required');
 if(p.world==='W06')return validateUnderworldContent(p,id,exact,mythFail);
 if(p.world==='W03')return validateRingContent(p,id,exact,mythFail);
 if(p.world==='W05')return validateDivideContent(p,id,exact,mythFail);
 if(p.world==='W04')return validateGroveContent(p,id,exact,mythFail);
 if(p.world==='W02')return validatePassContent(p,id,exact,mythFail);
 if(p.geographyPreset!=='G15'||id&&id!=='mme-03-01')mythFail('invalid W01 Geography identity');
 if(!Array.isArray(p.places)||p.places.length!==1||p.destinationLandmarkId!=='rune-waystone'||p.landmarkAsset!=='core:obstacle-standing-stone')mythFail('required rune waystone missing');
 for(const r of p.places)if(!exact(r,['id','nameJa','asset'])||r.id!==p.destinationLandmarkId||!r.nameJa||r.nameJa.length>80||r.asset!==p.landmarkAsset||CORE_VISUAL_LIBRARY.asset(r.asset).kind!=='object')mythFail('invalid physical place');
 const s=p.source;
 if(!exact(s,['pipelineId','bindingId','resourceRef','projectionRevision'])||s.pipelineId!=='PL16'||s.bindingId!=='w01-pilgrim-web'||s.resourceRef!=='mega-mega-expansion-t03:pl16-fjord-trails'||s.projectionRevision!=='pl16-fjord-shore-v1')mythFail('genuine PL16 source identity required');
 return p;
}
export function produceMythContent(f,o){validateMythContent(o.profile);return o.profile.world==='W06'?produceUnderworld(f,o):o.profile.world==='W05'?produceDivide(f,o):o.profile.world==='W04'?produceGrove(f,o):o.profile.world==='W03'?produceRing(f,o):o.profile.world==='W02'?producePass(f,o):produceFjord(f,o);}
export function verifyMythContent(f,p,g,l){validateMythContent(p);return p.world==='W06'?verifyUnderworld(f,p,g,l):p.world==='W05'?verifyDivide(f,p,g,l):p.world==='W04'?verifyGrove(f,p,g,l):p.world==='W03'?verifyRing(f,p,g,l):p.world==='W02'?verifyPass(f,p,g,l):verifyFjord(f,p,g,l);}
