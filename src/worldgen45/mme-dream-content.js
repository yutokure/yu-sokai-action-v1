import{validateDryPoolContent,produceDreamDryPool,verifyDreamDryPool}from'./mme-dream-dry-pool.js';
// Closed explicit T20 opt-in. Each completed World owns its own generator.
import {canonicalMMESerialize,mmeSha256Hex} from './mme-contract.js';
import {typedTileMapOutputHash} from './mme-typed-output-hash.js';
import {produceDreamHotel,verifyDreamHotel} from './mme-dream-hotel.js';
import {produceDreamSchool,verifyDreamSchool} from './mme-dream-school.js';
import {produceDreamGalleries,verifyDreamGalleries} from './mme-dream-galleries.js';
import {produceDreamWindowGarden,verifyDreamWindowGarden} from './mme-dream-window-garden.js';
import {produceDreamNeighborhood,verifyDreamNeighborhood} from './mme-dream-neighborhood.js';
export const dreamDigest=v=>mmeSha256Hex(canonicalMMESerialize(v));
export const dreamError=m=>{const e=new TypeError('T20: '+m);e.code='E_DREAM_CONTENT';throw e;};
const exact=(v,k)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
export function requireDreamFoundation(c){if(c?.schemaVersion!=='mme-foundation-v1'||c.generationVersion!=='mme-generation-v2')dreamError('explicit generation v2 required');}
export function validateDreamContent(p,id=null){
 if(p?.world==='W06')return validateDryPoolContent(p,id);
 if(p?.world==='W05'){
  if(!exact(p,['schemaVersion','world','geographyPreset','chapters','destinationLandmarkId','landmarkAsset','places','source'])||p.schemaVersion!=='t20-dream-content-v1'||p.geographyPreset!=='G36'||id&&id!=='mme-20-05'||!Array.isArray(p.chapters)||p.chapters.length!==3||p.chapters.some(x=>typeof x!=='string'||!x||x.length>80)||p.destinationLandmarkId!=='unreflected-garden-mirror'||p.landmarkAsset!=='core:obstacle-mirror-prism'||!Array.isArray(p.places)||p.places.length!==1||p.places.some(x=>!exact(x,['id','nameJa','asset'])||x.id!==p.destinationLandmarkId||x.asset!==p.landmarkAsset||!x.nameJa))dreamError('implemented nested window-garden identity/places/Floors required');
  const s=p.source;if(!exact(s,['pipelineId','file','fileSha256','projectionRevision','templates'])||s.pipelineId!=='PL30'||s.file!=='authoring/mme/content/sources/t20-window-garden-pl30.v1.json'||s.projectionRevision!=='pl30-nested-window-gardens-v2'||s.fileSha256!=='8d506a71c5be0a3cee1eade12ad622f7e28f4d1e09486cf5bdba77ee64bbf0b0'||!Array.isArray(s.templates)||s.templates.length!==11||dreamDigest(s.templates)!=='d65b2738e5dcf08d4427dc9140ecce5c84eea72e706aa5110b313fe44140d764')dreamError('immutable genuine PL30 source/provenance differs');
  const allowed={0:{N:[0,1],S:[0,1],E:[0,1,3],W:[0,1,3]},1:{N:[0,1,2],S:[0,1,2],E:[0,1,2],W:[0,1,2]},2:{N:[1,2],S:[1,2],E:[1,2],W:[1,2]},3:{N:[3],S:[3],E:[0],W:[0]}};
  for(const t of s.templates){
   if(!exact(t,['id','width','height','rows','rawOutputHash','buildSeed','definitionHash','work','fidelity','nodeOrder'])||!/^t20-window-(?:[1-6]|[8-9]|1[0-2])$/.test(t.id)||!Number.isInteger(t.width)||!Number.isInteger(t.height)||t.width<4||t.width>6||t.height<4||t.height>6||t.rows.length!==t.height||t.rows.some(r=>r.length!==t.width||!/^[0-3]+$/.test(r))||t.nodeOrder.join(',')!=='wfc'||!t.fidelity.faithful)dreamError('bounded whole overlapping WFC template required');
   const data=t.rows.flatMap(r=>[...r].map(Number));if(typedTileMapOutputHash({type:'tile-map',value:{bounds:{x:0,y:0,width:t.width,height:t.height},width:t.width,height:t.height,data}})!==t.rawOutputHash)dreamError('original PL30 Raw output changed');
   for(let y=0;y<t.height;y++)for(let x=0;x<t.width;x++)for(const[dx,dy,d,op]of[[1,0,'E','W'],[0,1,'S','N']])if(x+dx<t.width&&y+dy<t.height){const a=data[y*t.width+x],b=data[(y+dy)*t.width+x+dx];if(!allowed[a][d].includes(b)||!allowed[b][op].includes(a))dreamError('original directional PL30 adjacency changed');}
  }return p;
 }
 if(p?.world==='W04'){
  if(!exact(p,['schemaVersion','world','geographyPreset','chapters','destinationLandmarkId','landmarkAsset','places','source'])||p.schemaVersion!=='t20-dream-content-v1'||p.geographyPreset!=='G35'||id&&id!=='mme-20-04'||!Array.isArray(p.chapters)||p.chapters.length!==3||p.chapters.some(x=>typeof x!=='string'||!x||x.length>80)||p.destinationLandmarkId!=='remembered-wardrobe'||p.landmarkAsset!=='core:obstacle-wardrobe'||!Array.isArray(p.places)||p.places.length!==1||p.places.some(x=>!exact(x,['id','nameJa','asset'])||x.id!==p.destinationLandmarkId||x.asset!==p.landmarkAsset||!x.nameJa))dreamError('implemented memory-neighborhood identity/places/Floors required');
  const s=p.source;if(!exact(s,['pipelineId','file','fileSha256','bindingId','resourceRef','projectionRevision'])||s.pipelineId!=='PL13'||s.file!=='authoring/mme/pipelines/pipeline-library.v1.json'||!/^[a-f0-9]{64}$/.test(s.fileSha256)||s.bindingId!=='w04-packed-memories'||s.resourceRef!=='mme-g20-w04-source-v1:pl13-packed-memories'||s.projectionRevision!=='pl13-fractured-house-memories-v5')dreamError('genuine runtime PL13 neighborhood source required');return p;
 }
 if(p?.world==='W03'){
  if(!exact(p,['schemaVersion','world','geographyPreset','chapters','destinationLandmarkId','landmarkAsset','places','source'])||p.schemaVersion!=='t20-dream-content-v1'||p.geographyPreset!=='G26'||id&&id!=='mme-20-03'||!Array.isArray(p.chapters)||p.chapters.length!==3||p.chapters.some(x=>typeof x!=='string'||!x||x.length>80)||p.destinationLandmarkId!=='last-landing-seat'||p.landmarkAsset!=='core:obstacle-park-bench'||!Array.isArray(p.places)||p.places.length!==1||p.places.some(x=>!exact(x,['id','nameJa','asset'])||x.id!==p.destinationLandmarkId||x.asset!==p.landmarkAsset||!x.nameJa))dreamError('implemented gallery identity/places/Floors required');
  const s=p.source;if(!exact(s,['pipelineId','file','fileSha256','bindingId','resourceRef','projectionRevision'])||s.pipelineId!=='PL45'||s.file!=='authoring/mme/pipelines/pipeline-library.v1.json'||!/^[a-f0-9]{64}$/.test(s.fileSha256)||s.bindingId!=='w03-eller-galleries'||s.resourceRef!=='mega-mega-expansion-t20:pl45-connecting-galleries'||s.projectionRevision!=='pl45-one-bank-galleries-v5')dreamError('genuine runtime PL45 gallery source required');return p;
 }
 if(p?.world==='W02'){
  if(!exact(p,['schemaVersion','world','geographyPreset','chapters','destinationLandmarkId','landmarkAsset','places','source'])||p.schemaVersion!=='t20-dream-content-v1'||p.geographyPreset!=='G34'||id&&id!=='mme-20-02'||!Array.isArray(p.chapters)||p.chapters.length!==3||p.chapters.some(x=>typeof x!=='string'||!x||x.length>80)||p.destinationLandmarkId!=='unattended-court-bench'||p.landmarkAsset!=='core:obstacle-bench'||!Array.isArray(p.places)||p.places.length!==1||p.places.some(x=>!exact(x,['id','nameJa','asset'])||x.id!==p.destinationLandmarkId||x.asset!==p.landmarkAsset||!x.nameJa))dreamError('implemented school identity/places/Floors required');
  const s=p.source;if(!exact(s,['pipelineId','file','fileSha256','bindingId','resourceRef','projectionRevision'])||s.pipelineId!=='PL10'||s.file!=='authoring/mme/pipelines/pipeline-library.v1.json'||!/^[a-f0-9]{64}$/.test(s.fileSha256)||s.bindingId!=='w02-school-courts'||s.resourceRef!=='mega-mega-expansion-t20:pl10-school-courts'||s.projectionRevision!=='pl10-province-school-courts-v4')dreamError('genuine runtime PL10 school source required');return p;
 }

 if(!exact(p,['schemaVersion','world','geographyPreset','chapters','destinationLandmarkId','landmarkAsset','places','source'])||p.schemaVersion!=='t20-dream-content-v1'||p.world!=='W01'||p.geographyPreset!=='G29'||id&&id!=='mme-20-01'||!Array.isArray(p.chapters)||p.chapters.length!==3||p.chapters.some(x=>typeof x!=='string'||!x||x.length>80)||p.destinationLandmarkId!=='forgotten-reception'||p.landmarkAsset!=='core:obstacle-office-desk'||!Array.isArray(p.places)||p.places.length!==1||p.places.some(x=>!exact(x,['id','nameJa','asset'])||x.id!==p.destinationLandmarkId||x.asset!==p.landmarkAsset||!x.nameJa))dreamError('implemented hotel identity/places/Floors required');
 const s=p.source;
 if(!exact(s,['pipelineId','file','fileSha256','projectionRevision','templates'])||s.pipelineId!=='PL29'||s.file!=='authoring/mme/content/sources/t20-hotel-pl29.v1.json'||s.projectionRevision!=='pl29-nested-hotel-v5'||!Array.isArray(s.templates)||s.templates.length!==12||!/^[a-f0-9]{64}$/.test(s.fileSha256))dreamError('whole PL29 source required');
 const allowed={0:[0,1],1:[0,1,2,3],2:[1,2],3:[1]};
 for(const [n,t]of s.templates.entries()){
  if(!exact(t,['id','width','height','rows','rawOutputHash','buildSeed','definitionHash','work','fidelity','nodeOrder'])||t.id!==`t20-hotel-${n+1}`||!Number.isInteger(t.width)||!Number.isInteger(t.height)||t.width<3||t.width>5||t.height<3||t.height>5||t.rows.length!==t.height||t.rows.some(r=>r.length!==t.width||!/^[0-3]+$/.test(r))||t.nodeOrder.join(',')!=='wfc'||!t.fidelity.faithful)dreamError('bounded actual whole WFC template required');
  const data=t.rows.flatMap(r=>[...r].map(Number));
  if(typedTileMapOutputHash({type:'tile-map',value:{bounds:{x:0,y:0,width:t.width,height:t.height},width:t.width,height:t.height,data}})!==t.rawOutputHash)dreamError('original Raw output changed');
  for(let y=0;y<t.height;y++)for(let x=0;x<t.width;x++)for(const[dx,dy]of[[1,0],[0,1]])if(x+dx<t.width&&y+dy<t.height){const a=data[y*t.width+x],b=data[(y+dy)*t.width+x+dx];if(!allowed[a].includes(b)||!allowed[b].includes(a))dreamError('original PL29 adjacency changed');}
 }
 if(s.fileSha256!=='1d6fb17c1fe008ee146363358f15dfc57fcdd5f27664e22bd6e575d158c8d843'||dreamDigest(s.templates)!=='eeb4c707cf572ea257dea306bca95f3118762282b37dac8e96ce262ad7b3073e')dreamError('immutable actual source/provenance differs');
 return p;
}
export function produceDreamContent(f,o){validateDreamContent(o.profile);return o.profile.world==='W06'?produceDreamDryPool(f,o):o.profile.world==='W05'?produceDreamWindowGarden(f,o):o.profile.world==='W04'?produceDreamNeighborhood(f,o):o.profile.world==='W03'?produceDreamGalleries(f,o):o.profile.world==='W02'?produceDreamSchool(f,o):produceDreamHotel(f,o);}
export function verifyDreamContent(f,p,g,l){validateDreamContent(p);return p.world==='W06'?verifyDreamDryPool(f,p,g,l):p.world==='W05'?verifyDreamWindowGarden(f,p,g,l):p.world==='W04'?verifyDreamNeighborhood(f,p,g,l):p.world==='W03'?verifyDreamGalleries(f,p,g,l):p.world==='W02'?verifyDreamSchool(f,p,g,l):verifyDreamHotel(f,p,g,l);}
