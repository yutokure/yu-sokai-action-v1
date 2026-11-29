import {validatePaperTownContent,producePaperTownContent,verifyPaperTownContent} from './mme-paper-town.js';
import {validatePencilContent,producePencilContent,verifyPencilContent} from './mme-pencil-canyon.js';
import {validateBlueprintContent,produceBlueprintContent,verifyBlueprintContent} from './mme-blueprint-corridors.js';
import {validateGlassContent,produceGlassContent,verifyGlassContent} from './mme-stained-glass-garden.js';
// T21's authored medium is physical space. Only completed Worlds may opt in.
import {validateCutPaperContent,produceCutPaperContent,verifyCutPaperContent} from './mme-cut-paper-islands.js';
import {canonicalMMESerialize,mmeSha256Hex} from './mme-contract.js';
import {hash,field,palette,writable,paint,open,distances,selectJourney,terrainFingerprint,biomeOwners,sites,oval} from './mme-nature-fields.js';
import {k1FinalMapSHA} from './mme-k1-execution.js';
const plain=v=>ArrayBuffer.isView(v)?Array.from(v):Array.isArray(v)?v.map(plain):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,plain(x)])):v;
export const artMediumDigest=v=>mmeSha256Hex(canonicalMMESerialize(plain(v)));
export function artMediumFail(message){const e=new TypeError(`T21 art medium: ${message}`);e.code='E_ART_MEDIUM_CONTENT';throw e;}
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
export function requireArtMediumFoundation(c){if(c?.schemaVersion!=='mme-foundation-v1'||c.generationVersion!=='mme-generation-v2')artMediumFail('explicit generation-v2 foundation required');}
export function validateArtMediumContent(p,id=null){
 if(p?.world==='W06')return validatePaperTownContent(p,id);
 if(p?.world==='W05')return validatePencilContent(p,id);
 if(p?.world==='W04')return validateBlueprintContent(p,id);
 if(p?.world==='W03')return validateGlassContent(p,id);
 if(p?.world==='W02')return validateCutPaperContent(p,id);
 if(!exact(p,['schemaVersion','world','geographyPreset','chapters','destinationLandmarkId','landmarkAsset','places','source'])||p.schemaVersion!=='t21-art-medium-content-v1'||p.world!=='W01'||p.geographyPreset!=='G16'||id&&id!=='mme-21-01')artMediumFail('only implemented W01/G16 identity is supported');
 if(!Array.isArray(p.chapters)||p.chapters.length!==3||p.chapters.some(s=>typeof s!=='string'||!s.trim()||s.length>80))artMediumFail('three ink/blank-space chapters required');
 if(p.destinationLandmarkId!=='forgotten-inkstone'||p.landmarkAsset!=='core:obstacle-low-table'||!Array.isArray(p.places)||p.places.length!==1||!exact(p.places[0],['id','nameJa','asset'])||p.places[0].id!==p.destinationLandmarkId||p.places[0].asset!==p.landmarkAsset||p.places[0].nameJa!=='余白に残された硯台')artMediumFail('actual inkstone identity differs');
 const s=p.source;if(!exact(s,['pipelineId','bindingId','resourceRef','projectionRevision','file','fileSha256'])||s.pipelineId!=='PL22'||s.bindingId!=='w01-warped-ink'||s.resourceRef!=='mega-mega-expansion-t21:pl22-ink-wash'||s.projectionRevision!=='pl22-ink-margins-v1'||s.file!=='authoring/mme/pipelines/pipeline-library.v1.json'||!/^[a-f0-9]{64}$/.test(s.fileSha256))artMediumFail('genuine PL22 source identity differs');return p;
}
const adjacent=i=>[i%64?i-1:-1,i%64<63?i+1:-1,i>=64?i-64:-1,i<4032?i+64:-1].filter(i=>i>=0);
const near=(i,r)=>{const a=[];for(let y=Math.max(0,(i>>6)-r);y<=Math.min(63,(i>>6)+r);y++)for(let x=Math.max(0,i%64-r);x<=Math.min(63,i%64+r);x++)a.push(y*64+x);return a;};
const snapshot=(f,i)=>[f.floorMask[i],f.wallMask[i],f.floorMaterialMap[i],f.wallMaterialMap[i],f.biomeMap[i]];
const parents=new WeakMap();
function distanceTo(mask){const d=new Int16Array(4096).fill(127),q=[];for(let i=0;i<4096;i++)if(mask[i]){d[i]=0;q.push(i);}for(let h=0;h<q.length;h++)for(const j of adjacent(q[h]))if(d[j]>d[q[h]]+1){d[j]=d[q[h]]+1;q.push(j);}return d;}
// Retaining the connections among a cell's already open neighbours proves
// that adding a brush mass cannot sever the walkable component. No goal path
// is drawn or repaired; rejected strokes leave small dry-brush openings.
function canDarken(f,i){const ns=adjacent(i).filter(j=>open(f,j)),domain=new Set(near(i,2)),q=ns.slice(0,1),seen=new Set(q);for(let h=0;h<q.length;h++)for(const j of adjacent(q[h]))if(j!==i&&domain.has(j)&&open(f,j)&&!seen.has(j)){seen.add(j);q.push(j);}return ns.every(j=>seen.has(j));}
function fields(view,bounds){const rows=Object.entries(view.fieldSnapshots??{}).map(([id,t])=>({id,v:t.value??t}));const get=kind=>{const row=rows.find(r=>r.v.fieldKind===kind),v=row?.v,b=v?.bounds;if(!v?.data||!b)artMediumFail(`actual G16 ${kind} field missing`);return{id:row.id,data:Array.from({length:4096},(_,i)=>{const x=bounds.x+i%64-b.x,y=bounds.y+(i>>6)-b.y;if(x<0||y<0||x>=b.width||y>=b.height)artMediumFail('field bounds do not cover actual window');return Number(v.data[y*b.width+x]);})};};return{elevation:get('elevation'),moisture:get('moisture')};}
export function produceArtMediumContent(f,o){
 if(o.profile?.world==='W06')return producePaperTownContent(f,o);
 if(o.profile?.world==='W05')return producePencilContent(f,o);
 if(o.profile?.world==='W04')return produceBlueprintContent(f,o);
 if(o.profile?.world==='W03')return produceGlassContent(f,o);
 if(o.profile?.world==='W02')return produceCutPaperContent(f,o);
 validateArtMediumContent(o.profile);const{profile,seed,floor}=o,w=o.typedSource,raw=w?.executed?.outputs?.mask;
 if(f.bounds.width!==64||f.bounds.height!==64||![1,2,3].includes(floor)||w?.binding?.bindingId!==profile.source.bindingId||w.binding.sourceRef!==profile.source.resourceRef||raw?.type!=='binary-mask'||raw.value.data.length!==4096||w.executed.nodeOrder.join(',')!=='ridged,warp,threshold')artMediumFail('genuine bounded PL22 execution missing');
 const work=w.executed.budget.usage,limits=w.executed.budget.limits;if(Object.keys(work).some(k=>work[k]>limits[k]))artMediumFail('PL22 work exceeded admitted budget');
 const geo=fields(o.view,f.bounds),crest=Uint8Array.from(raw.value.data),inset=distanceTo(Uint8Array.from(crest,n=>1-n)),edge=distanceTo(crest),semanticWitness=Array.from({length:4096},(_,i)=>i).filter(i=>o.semanticMask[i]).map(i=>[i,...snapshot(f,i)]);
 if(!semanticWitness.length)artMediumFail('actual G16 ridge/pass/river authority missing');
 const p=palette(f),paper=p.ground('surface-ash'),wash=p.ground('surface-gravel'),dry=p.ground('surface-rough-rock'),ink=p.wall('wall-cliff-rock'),splash=p.decor('ink-splash'),pine=p.decor('tiered-conifer'),scroll=p.decor('scroll');
 const owners=biomeOwners(f,['blank-paper','pale-wash','dry-brush']),cells=Array.from({length:4096},(_,i)=>i).filter(i=>writable(f,o,i));if(cells.length<400)artMediumFail('insufficient unreserved sheet');
 const wet=i=>geo.moisture.data[i]*.42+geo.elevation.data[i]*.18+field(i%64,i>>6,seed^3317,14)*.4;
 const washOrder=cells.slice().sort((a,b)=>wet(b)-wet(a)||a-b),washCells=new Set(washOrder.slice(0,Math.floor(cells.length*[.27,.33,.39][floor-1])));
 const dryOrder=cells.filter(i=>!washCells.has(i)).sort((a,b)=>(crest[b]*.5+geo.elevation.data[b]+field(b%64,b>>6,seed^137,9)*.2)-(crest[a]*.5+geo.elevation.data[a]+field(a%64,a>>6,seed^137,9)*.2)||a-b),dryCells=new Set(dryOrder.slice(0,Math.floor(cells.length*.23)));
 for(const i of cells){const biome=washCells.has(i)?'pale-wash':dryCells.has(i)?'dry-brush':'blank-paper';paint(f,i,biome==='pale-wash'?wash:biome==='dry-brush'?dry:paper);f.biomeMap[i]=owners[biome];}
 // The full authentic warped crest raster is the shape authority. Higher
 // pressure widens the deposited ink into lower-inset crest cells; local
 // moisture and the real mountain shoulder condition each stroke's gaps.
 const candidates=cells.filter(i=>crest[i]&&inset[i]>=[3,2,1][floor-1]&&field(i%64,i>>6,seed^2183,12)+geo.elevation.data[i]*.32>=[.52,.42,.32][floor-1]);
 candidates.sort((a,b)=>inset[b]-inset[a]||hash(a,739,seed)-hash(b,739,seed));
 const inkCells=[];for(const i of candidates)if(canDarken(f,i)){paint(f,i,dry,ink);f.biomeMap[i]=owners['dry-brush'];inkCells.push(i);}
 if(inkCells.length<12)artMediumFail('actual PL22 leaves no substantial ink body');
 const inkDistance=distanceTo(Uint8Array.from({length:4096},(_,i)=>Number(f.wallMask[i]))),bleeds=[],pines=[],fragments=[];
 for(const i of cells){if(!open(f,i))continue;const n=hash(i,977,seed),distance=inkDistance[i];if(distance<=2&&wet(i)>.38&&n<.09){f.decorationMap[i]=splash;bleeds.push(i);}else if(distance>=1&&distance<=3&&geo.elevation.data[i]>.3&&hash(seed,181,991)<.62&&n<.018){f.decorationMap[i]=pine;pines.push(i);}}
 // A page tear/forgotten note is a conditional, not a recurring shrine.
 for(const s of sites(seed^9917,['unwritten-fold'],7)){const c=Math.round(s.y)*64+Math.round(s.x);if(!writable(f,o,c)||!open(f,c)||edge[c]<2||wet(c)>.5)continue;const inside=near(c,4).filter(i=>writable(f,o,i)&&open(f,i)&&oval(i%64,i>>6,{...s,rx:s.rx*.5,ry:s.ry*.3})<1);if(inside.length<4)continue;for(const i of inside){f.floorMaterialMap[i]=paper;f.biomeMap[i]=owners['blank-paper'];f.decorationMap[i]=0;}if(hash(c,551,seed)<.6){f.decorationMap[c]=scroll;fragments.push(c);}}
 const first=selectJourney(f,o,()=>0,0),probe=distances(f,first.spawnIndex),safe=cells.filter(i=>open(f,i)&&probe[i]>=0&&adjacent(i).every(j=>open(f,j))),spawnIndex=safe.slice().sort((a,b)=>probe[b]-probe[a]||a-b)[0],d=distances(f,spawnIndex);
 const destinations=safe.filter(i=>d[i]>=48&&inkDistance[i]>=2&&inkDistance[i]<=5).sort((a,b)=>(Math.min(d[b],110)*.025+wet(b)-Math.abs(inkDistance[b]-3)*.1)-(Math.min(d[a],110)*.025+wet(a)-Math.abs(inkDistance[a]-3)*.1)||a-b),destinationIndex=destinations[0];
 if(destinationIndex===undefined)artMediumFail('no distant reachable inkstone margin');
 f.decorationMap[spawnIndex]=0;f.decorationMap[destinationIndex]=0;
 // Ink drops around the genuine low inkstone table make its use legible.
 const inkstoneDrops=near(destinationIndex,2).filter(i=>i!==destinationIndex&&writable(f,o,i)&&open(f,i)&&hash(i,1927,seed)<.32);for(const i of inkstoneDrops)f.decorationMap[i]=splash;
 const r={schemaVersion:profile.schemaVersion,world:'W01',floor,chapter:profile.chapters[floor-1],spawnIndex,destinationIndex,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices:{[profile.destinationLandmarkId]:destinationIndex},sourceSha256:artMediumDigest(profile.source),terrainSeal:terrainFingerprint(f),rawSource:{pipelineId:'PL22',bindingId:w.binding.bindingId,resourceRef:w.binding.sourceRef,sourceSeed:w.sourceSeed,outputHash:artMediumDigest(raw),rawBounds:raw.value.bounds,nodeOrder:w.executed.nodeOrder,work,limits},crestRows:Array.from({length:64},(_,y)=>Array.from(crest.slice(y*64,y*64+64)).join('')),semanticWitness,inkCells,bleeds,pines,fragments,inkstoneDrops,geography:{elevationId:geo.elevation.id,moistureId:geo.moisture.id,elevationHash:artMediumDigest(geo.elevation.data),moistureHash:artMediumDigest(geo.moisture.data)},semantics:'G16 mountain spine/pass/river retained; PL22 genuine warped crests deposit variable blocking brush masses; passable paper is the complement, not a painted prescribed route; source inset and wetness vary physical ink pressure by Depth'};
 const witness={receipt:artMediumDigest(r),rawHash:artMediumDigest(raw)};parents.set(f,witness);f.compatibility={...f.compatibility,artMediumContent:r};return r;
}
export function verifyArtMediumContent(f,p,goal,landmarks,typedSource,expectedFloor){
 if(p?.world==='W06')return verifyPaperTownContent(f,p,goal,landmarks,typedSource,expectedFloor);
 if(p?.world==='W05')return verifyPencilContent(f,p,goal,landmarks,typedSource,expectedFloor);
 if(p?.world==='W04')return verifyBlueprintContent(f,p,goal,landmarks,typedSource,expectedFloor);
 if(p?.world==='W03')return verifyGlassContent(f,p,goal,landmarks,typedSource,expectedFloor);
 if(p?.world==='W02')return verifyCutPaperContent(f,p,goal,landmarks,typedSource,expectedFloor);
 validateArtMediumContent(p);const r=f.compatibility?.artMediumContent,parent=parents.get(f);if(!r||!parent||parent.receipt!==artMediumDigest(r)||r.world!=='W01'||r.floor!==expectedFloor||r.chapter!==p.chapters[expectedFloor-1]||r.sourceSha256!==artMediumDigest(p.source)||r.terrainSeal!==terrainFingerprint(f))artMediumFail('private physical medium/source/Floor parent differs');
 const actual=typedSource?.executed?.outputs?.mask;if(!actual||artMediumDigest(actual)!==parent.rawHash||parent.rawHash!==r.rawSource.outputHash||actual.value.data.some((v,i)=>String(v)!==r.crestRows[i>>6][i%64]))artMediumFail('authentic PL22 source raster missing or altered');
 if(r.semanticWitness.some(([i,...v])=>JSON.stringify(snapshot(f,i))!==JSON.stringify(v)))artMediumFail('G16 semantic ridge/pass/river cells changed');
 if(r.inkCells.length<12||r.inkCells.some(i=>!f.wallMask[i]||r.crestRows[i>>6][i%64]!=='1'||f.wallBindings[f.wallMaterialMap[i]]?.material!=='wall-cliff-rock'))artMediumFail('real source-derived ink mass absent');
 if(goal?.status!=='POSTWRITE_VERIFIED'||goal.finalMapSHA!==k1FinalMapSHA(f)||goal.spawn.y*64+goal.spawn.x!==r.spawnIndex||goal.target.y*64+goal.target.x!==r.destinationIndex||goal.playerBfs4Distance<47)artMediumFail('actual Goal detached from medium');
 const asset=f.objectBindings[f.objectMap[r.destinationIndex]]?.asset,record=landmarks?.landmarks?.find(l=>l.id===p.destinationLandmarkId),d=distances(f,r.spawnIndex);if(asset!==p.landmarkAsset||!record?.reachable||d[r.destinationIndex]<48)artMediumFail('physical inkstone not reachable');
 const counts=new Map(),grounds={},reachable=[];for(let i=0;i<4096;i++)if(open(f,i)&&d[i]>=0){reachable.push(i);counts.set(f.biomeMap[i],(counts.get(f.biomeMap[i])??0)+1);const m=f.floorBindings[f.floorMaterialMap[i]]?.material;grounds[m]=(grounds[m]??0)+1;}
 if([...counts.values()].filter(n=>n/reachable.length>.03).length<3)artMediumFail('three substantial actual paper/wash/dry-brush Biomes absent');
 return{status:'POSTWRITE_VERIFIED',world:'W01',floor:r.floor,chapter:r.chapter,terrainSeal:r.terrainSeal,sourceSha256:r.sourceSha256,rawSource:r.rawSource,geography:r.geography,semanticWitnessCells:r.semanticWitness.length,inkCells:r.inkCells.length,blankMarginShare:(grounds['surface-ash']??0)/reachable.length,washShare:(grounds['surface-gravel']??0)/reachable.length,reachableCells:reachable.length,biomeCount:counts.size,biomeShares:Object.fromEntries([...counts].map(([id,n])=>[id,n/reachable.length])),grounds,optionalPines:r.pines.filter(i=>f.decorationBindings[f.decorationMap[i]]?.asset==='core:decor-tiered-conifer').length,optionalBleeds:r.bleeds.filter(i=>f.decorationBindings[f.decorationMap[i]]?.asset==='core:decor-ink-splash').length,optionalFragments:r.fragments.filter(i=>f.decorationBindings[f.decorationMap[i]]?.asset==='core:decor-scroll').length,places:[{id:p.destinationLandmarkId,nameJa:p.places[0].nameJa,index:r.destinationIndex,distance:d[r.destinationIndex],asset}],finalMapSha256:goal.finalMapSHA};
}
