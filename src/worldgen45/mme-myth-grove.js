// G10's real closed-basin water is upstream-owned. Genuine PL12 scattered
// rooms and tunnel raster make clearing opportunities and paths through actual
// blocking trees. The objective is selected after this landscape exists.
import {normalizeBinding} from '../core-visuals/bindings.js';
import {hash,field,palette,writable,paint,open,distances,selectJourney,terrainFingerprint,biomeOwners} from './mme-nature-fields.js';
import {canonicalMMESerialize,mmeSha256Hex} from './mme-contract.js';
import {k1FinalMapSHA} from './mme-k1-execution.js';
const fail=m=>{const e=Error(`T03 boundary grove: ${m}`);e.code='E_MYTH_CONTENT';throw e;};
const digest=v=>mmeSha256Hex(canonicalMMESerialize(v));
const adjacent=i=>[i%64?i-1:-1,i%64<63?i+1:-1,i>=64?i-64:-1,i<4032?i+64:-1].filter(i=>i>=0);
const around=(i,r)=>{const a=[];for(let y=Math.max(0,(i>>6)-r);y<=Math.min(63,(i>>6)+r);y++)for(let x=Math.max(0,i%64-r);x<=Math.min(63,i%64+r);x++)a.push(y*64+x);return a;};
const waterAt=(f,i)=>!!(f.wallMask[i]&&/water/.test(f.wallBindings[f.wallMaterialMap[i]]?.material??''));
const treeAt=(f,i)=>!!(f.floorMask[i]&&!f.wallMask[i]&&f.objectCollisionMask[i]&&['core:obstacle-broadleaf-tree','core:obstacle-willow-tree'].includes(f.objectBindings[f.objectMap[i]]?.asset));
const snapshot=(f,i)=>[f.floorMask[i],f.wallMask[i],f.floorMaterialMap[i],f.wallMaterialMap[i],f.biomeMap[i]];
const rawDigest=r=>digest({type:r.type,bounds:r.value.bounds,width:r.value.width,height:r.value.height,data:Array.from(r.value.data)});
function mirrorPool(mask){const seen=new Uint8Array(4096);let largest=[];for(let i=0;i<4096;i++)if(mask[i]&&!seen[i]){const q=[i];seen[i]=1;for(let h=0;h<q.length;h++)for(const j of adjacent(q[h]))if(mask[j]&&!seen[j]){seen[j]=1;q.push(j);}if(q.every(j=>j%64>0&&j%64<63&&(j>>6)>0&&(j>>6)<63)&&q.length>largest.length)largest=q;}return largest;}
function distanceField(mask){const d=new Int16Array(4096).fill(127),q=[];for(let i=0;i<4096;i++)if(mask[i]){d[i]=0;q.push(i);}for(let h=0;h<q.length;h++)for(const j of adjacent(q[h]))if(d[j]>d[q[h]]+1){d[j]=d[q[h]]+1;q.push(j);}return d;}
function canBlock(f,i){const ns=adjacent(i).filter(j=>open(f,j)),domain=new Set(around(i,2)),q=ns.slice(0,1),seen=new Set(q);for(let h=0;h<q.length;h++)for(const j of adjacent(q[h]))if(j!==i&&domain.has(j)&&open(f,j)&&!seen.has(j)){seen.add(j);q.push(j);}return ns.every(j=>seen.has(j));}
function object(f,asset){const b=normalizeBinding('object',{asset,collision:'blocking'});if(!f.objectBindings.length)f.objectBindings.push(null);let i=f.objectBindings.findIndex((b2,n)=>n>0&&JSON.stringify(b2)===JSON.stringify(b));if(i<0){if(f.objectBindings.length>=256)fail('tree binding budget');i=f.objectBindings.length;f.objectBindings.push(b);}return i;}
function rows(mask){return Array.from({length:64},(_,y)=>Array.from(mask.slice(y*64,y*64+64)).join(''));}
function raster(a,label){if(!Array.isArray(a)||a.length!==64||a.some(s=>typeof s!=='string'||s.length!==64||!/^[01]+$/.test(s)))fail(`${label} raster witness missing`);return Uint8Array.from(a.join(''),Number);}
export function validateGroveContent(p,id,exact,fail){
 if(p.world!=='W04'||p.geographyPreset!=='G10'||id&&id!=='mme-03-04'||p.destinationLandmarkId!=='pool-threshold'||p.landmarkAsset!=='core:obstacle-torii')fail('invalid W04 grove/pool/threshold identity');
 if(!Array.isArray(p.places)||p.places.length!==1||!exact(p.places[0],['id','nameJa','asset'])||p.places[0].id!==p.destinationLandmarkId||p.places[0].asset!==p.landmarkAsset||typeof p.places[0].nameJa!=='string'||!p.places[0].nameJa||p.places[0].nameJa.length>80)fail('W04 physical threshold declaration differs');
 const s=p.source;if(!exact(s,['pipelineId','bindingId','resourceRef','projectionRevision'])||s.pipelineId!=='PL12'||s.bindingId!=='w04-clearing-paths'||s.resourceRef!=='mega-mega-expansion-t03:pl12-boundary-grove'||s.projectionRevision!=='pl12-basin-grove-v1')fail('W04 genuine PL12 source required');return p;
}
export function produceGrove(f,o){
 const {profile,seed,floor}=o,w=o.typedSource,raw=w?.executed?.outputs?.mask,rooms=w?.executed?.outputs?.rooms;
 if(f.bounds.width!==64||f.bounds.height!==64||![1,2,3].includes(floor)||w?.binding?.bindingId!==profile.source.bindingId||w.binding.sourceRef!==profile.source.resourceRef||raw?.type!=='binary-mask'||raw.value.data.length!==4096||rooms?.type!=='room-set'||rooms.value.algorithm!=='room-scatter'||w.executed.nodeOrder.join(',')!=='scatter,tunnel,mask')fail('genuine PL12 Raw mask/rooms source missing');
 const network=Uint8Array.from(raw.value.data),netDistance=distanceField(network),water=Uint8Array.from({length:4096},(_,i)=>waterAt(f,i)),mirrorWater=mirrorPool(water),mirrorMask=new Uint8Array(4096);for(const i of mirrorWater)mirrorMask[i]=1;const waterDistance=distanceField(mirrorMask);
 const upstreamWater=Array.from({length:4096},(_,i)=>i).filter(i=>water[i]),semanticWitness=Array.from({length:4096},(_,i)=>i).filter(i=>o.semanticMask[i]).map(i=>[i,...snapshot(f,i)]);
 if(mirrorWater.length<8)fail('genuine G10 mirror pool missing');
 const cells=Array.from({length:4096},(_,i)=>i).filter(i=>writable(f,o,i));if(cells.length<300)fail('insufficient unreserved basin land');
 const p=palette(f),grass=p.ground('surface-grass'),wood=p.ground('surface-forest-floor'),moss=p.ground('surface-moss'),trail=p.ground('surface-trail'),sand=p.ground('surface-gravel'),shallow=p.wall('surface-shallow-water-as-wall');
 const fern=p.decor('fern'),litter=p.decor('leaf-litter'),reeds=p.decor('reed-clump'),mushroom=p.decor('small-mushroom'),owners=biomeOwners(f,['outer-heath','threshold-wood','mirror-bank']);
 const bankScore=i=>waterDistance[i]+field(i%64,i>>6,seed^6191,11)*4;
 const bank=new Set(cells.slice().sort((a,b)=>bankScore(a)-bankScore(b)||a-b).slice(0,Math.floor(cells.length*(.18+(floor-1)*.025))));
 const woodScore=i=>field(i%64,i>>6,seed^1947,17)-waterDistance[i]*.006+netDistance[i]*.016;
 const grove=new Set(cells.filter(i=>!bank.has(i)).sort((a,b)=>woodScore(b)-woodScore(a)||a-b).slice(0,Math.floor(cells.length*(.40+(floor-1)*.025))));
 const clearingMask=new Uint8Array(4096),clearings=[];
 for(const room of rooms.value.items){
  const b={...room.bounds,x:room.bounds.x-raw.value.bounds.x,y:room.bounds.y-raw.value.bounds.y},center=(b.y+Math.floor(b.height/2))*64+b.x+Math.floor(b.width/2),footprint=[];
  for(let y=Math.max(2,b.y);y<Math.min(62,b.y+b.height);y++)for(let x=Math.max(2,b.x);x<Math.min(62,b.x+b.width);x++)footprint.push(y*64+x);
  // Only dry, shaded rooms become clearings. These are bounded opportunities,
  // not28 promised landmarks; zero, one or several can survive the conditions.
  if(center<0||center>=4096||!grove.has(center)||waterDistance[center]<5||hash(center,631,seed)<.45||!footprint.length||footprint.some(i=>!writable(f,o,i)))continue;
  for(const i of footprint)clearingMask[i]=1;clearings.push({id:room.id,bounds:b,cells:footprint});
 }
 const sourceTrailIndices=[];
 for(const i of cells){const kind=bank.has(i)?'mirror-bank':grove.has(i)?'threshold-wood':'outer-heath',isPath=!!network[i],clear=!!clearingMask[i];
  paint(f,i,isPath?trail:clear?grass:kind==='mirror-bank'?(waterDistance[i]<=2?sand:moss):kind==='threshold-wood'?wood:grass,0,hash(i,681,seed)<.07?(kind==='mirror-bank'?reeds:kind==='threshold-wood'?fern:litter):0);f.biomeMap[i]=owners[kind];if(isPath)sourceTrailIndices.push(i);
 }
 // Wet lobes grow from the actual terminal pool, never as disconnected quota
 // ponds. Source paths and clearings remain dry; local connectivity is retained.
 const inundatedBank=[];for(const i of cells.filter(i=>bank.has(i)&&waterDistance[i]<=3&&!network[i]&&!clearingMask[i]&&field(i%64,i>>6,seed^1739,5)>.52-(floor-1)*.045).sort((a,b)=>waterDistance[a]-waterDistance[b]||a-b))if(adjacent(i).some(j=>waterAt(f,j))&&canBlock(f,i)){paint(f,i,sand,shallow,0);inundatedBank.push(i);}
 const broadleaf=object(f,'core:obstacle-broadleaf-tree'),willow=object(f,'core:obstacle-willow-tree'),trees=[];
 const treeCandidates=cells.filter(i=>open(f,i)&&!network[i]&&netDistance[i]>1&&!clearingMask[i]&&(grove.has(i)||bank.has(i))&&waterDistance[i]>1&&field(i%64,i>>6,seed^7133,7)>.24&&hash(i,641,seed)<.36+(floor-1)*.095).sort((a,b)=>hash(a,642,seed)-hash(b,642,seed));
 for(const i of treeCandidates)if(canBlock(f,i)){const binding=bank.has(i)?willow:broadleaf;f.objectMap[i]=binding;f.objectCollisionMask[i]=1;f.decorationMap[i]=0;trees.push({index:i,asset:f.objectBindings[binding].asset});}
 const quietTraces=[];for(const c of clearings)if(hash(c.cells[0],661,seed)>.66)for(const i of c.cells)if(open(f,i)&&hash(i,662,seed)<.09){f.decorationMap[i]=mushroom;quietTraces.push(i);}
 const initial=selectJourney(f,o,()=>0,0),probe=distances(f,initial.spawnIndex),safe=cells.filter(i=>open(f,i)&&probe[i]>=0&&adjacent(i).every(j=>open(f,j)));
 const spawnIndex=safe.slice().sort((a,b)=>waterDistance[b]-waterDistance[a]||probe[b]-probe[a]||a-b)[0],d=distances(f,spawnIndex);
 const destinationIndex=safe.filter(i=>d[i]>=40&&waterDistance[i]<=5&&around(i,8).filter(j=>treeAt(f,j)).length>=8).sort((a,b)=>waterDistance[a]-waterDistance[b]||d[b]-d[a]||hash(a,651,seed)-hash(b,651,seed))[0];
 if(destinationIndex===undefined||trees.length<40||sourceTrailIndices.length<20)fail('no distant genuine wooded mirror-pool threshold '+JSON.stringify({trees:trees.length,trails:sourceTrailIndices.length,water:upstreamWater.length,safe:safe.length,near:safe.filter(i=>waterDistance[i]<=5).length}));
 const coreDistances=distances(f,destinationIndex),roadAnchorIndex=sourceTrailIndices.filter(i=>open(f,i)&&waterDistance[i]>=10&&coreDistances[i]>=16&&d[i]>=0).sort((a,b)=>d[a]-d[b]||a-b)[0];
 if(roadAnchorIndex===undefined)fail('actual PL12 outer road anchor missing');
 f.decorationMap[spawnIndex]=0;f.decorationMap[destinationIndex]=0;
 const receipt={schemaVersion:profile.schemaVersion,world:'W04',floor,chapter:profile.chapters[floor-1],spawnIndex,destinationIndex,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices:{[profile.destinationLandmarkId]:destinationIndex},sourceSha256:digest(profile.source),terrainSeal:terrainFingerprint(f),rawSource:{pipelineId:'PL12',bindingId:w.binding.bindingId,resourceRef:w.binding.sourceRef,sourceSeed:w.sourceSeed,outputHash:rawDigest(raw),roomsHash:digest(rooms),rawBounds:raw.value.bounds,nodeOrder:w.executed.nodeOrder,work:w.executed.budget.usage},networkRows:rows(network),scatteredRooms:rooms,upstreamWater,mirrorWater,inundatedBank,semanticWitness,sourceTrailIndices,trees,clearings,quietTraces,roadAnchorIndex,coreWaterDistance:waterDistance[destinationIndex],boundaryReason:'Closed-basin water retention leaves an open mirror pool; a moist wooded margin meets open basin heath. Actual tree trunks, clearings and PL12 paths express the sacred boundary; no simulated reflection or teleport.'};
 f.compatibility={...f.compatibility,mythContent:receipt};return receipt;
}
export function verifyGrove(f,profile,goal,landmarks){
 const r=f.compatibility?.mythContent;if(!r||r.world!=='W04'||r.terrainSeal!==terrainFingerprint(f)||r.sourceSha256!==digest(profile.source))fail('final terrain/source seal differs');
 if(goal?.status!=='POSTWRITE_VERIFIED'||k1FinalMapSHA(f)!==goal.finalMapSHA||goal.spawn.y*64+goal.spawn.x!==r.spawnIndex||goal.target.y*64+goal.target.x!==r.destinationIndex||goal.playerBfs4Distance<39)fail('final grove objective detached or too near');
 const network=raster(r.networkRows,'PL12'),raw={type:'binary-mask',value:{bounds:r.rawSource.rawBounds,width:64,height:64,data:network}};
 if(r.rawSource.nodeOrder?.join(',')!=='scatter,tunnel,mask'||rawDigest(raw)!==r.rawSource.outputHash||digest(r.scatteredRooms)!==r.rawSource.roomsHash||r.scatteredRooms?.value?.algorithm!=='room-scatter')fail('PL12 source raster/rooms changed');
 if(!Array.isArray(r.upstreamWater)||r.upstreamWater.length<8||r.upstreamWater.some(i=>!waterAt(f,i)))fail('upstream G10 mirror water changed');
 if(!Array.isArray(r.semanticWitness)||r.semanticWitness.some(([i,...v])=>JSON.stringify(snapshot(f,i))!==JSON.stringify(v)))fail('upstream G10 semantic cells changed');
 if(!Array.isArray(r.sourceTrailIndices)||r.sourceTrailIndices.length<20||r.sourceTrailIndices.some(i=>!network[i]||!open(f,i)||f.floorBindings[f.floorMaterialMap[i]]?.material!=='surface-trail'))fail('PL12 actual trail contribution missing');
 if(!Array.isArray(r.trees)||r.trees.length<40||r.trees.some(t=>!treeAt(f,t.index)||f.objectBindings[f.objectMap[t.index]]?.asset!==t.asset))fail('physical grove trees missing');
 for(const c of r.clearings){const rawRoom=r.scatteredRooms.value.items.find(x=>x.id===c.id);if(!rawRoom||c.cells.some(i=>!open(f,i)||!((i%64)>=rawRoom.bounds.x-r.rawSource.rawBounds.x&&(i%64)<rawRoom.bounds.x-r.rawSource.rawBounds.x+rawRoom.bounds.width&&(i>>6)>=rawRoom.bounds.y-r.rawSource.rawBounds.y&&(i>>6)<rawRoom.bounds.y-r.rawSource.rawBounds.y+rawRoom.bounds.height)))fail('source clearing footprint missing');}
 const actualPool=mirrorPool(Uint8Array.from({length:4096},(_,i)=>waterAt(f,i)));if(!Array.isArray(r.mirrorWater)||r.mirrorWater.length<8||!Array.isArray(r.inundatedBank)||r.inundatedBank.some(i=>!waterAt(f,i))||JSON.stringify(actualPool.slice().sort((a,b)=>a-b))!==JSON.stringify([...r.mirrorWater,...r.inundatedBank].sort((a,b)=>a-b)))fail('enclosed G10 mirror pool changed');
 const poolMask=new Uint8Array(4096);for(const i of actualPool)poolMask[i]=1;
 const d=distances(f,r.spawnIndex),coreDistances=distances(f,r.destinationIndex),waterDistance=distanceField(poolMask),record=landmarks?.landmarks?.find(x=>x.id===profile.destinationLandmarkId),asset=f.objectBindings[f.objectMap[r.destinationIndex]]?.asset;
 const nearbyTreeCells=around(r.destinationIndex,8).filter(i=>treeAt(f,i)).length,roadToCoreDistance=coreDistances[r.roadAnchorIndex];
 const biomes=new Map(),grounds={};let boundaryEdges=0;for(let i=0;i<4096;i++)if(open(f,i)){biomes.set(f.biomeMap[i],(biomes.get(f.biomeMap[i])??0)+1);const g=f.floorBindings[f.floorMaterialMap[i]]?.material;grounds[g]=(grounds[g]??0)+1;for(const j of adjacent(i))if(open(f,j)&&f.biomeMap[i]!==f.biomeMap[j])boundaryEdges++;}
 const total=[...biomes.values()].reduce((a,b)=>a+b,0);
 if(!record?.reachable||asset!==profile.landmarkAsset||d[r.destinationIndex]<40||waterDistance[r.destinationIndex]>5||nearbyTreeCells<8||!network[r.roadAnchorIndex]||f.floorBindings[f.floorMaterialMap[r.roadAnchorIndex]]?.material!=='surface-trail'||waterDistance[r.roadAnchorIndex]<10||roadToCoreDistance<16||[...biomes.values()].filter(n=>n/total>.03).length<3||boundaryEdges<20)fail('final grove/pool/road boundary missing '+JSON.stringify({asset,distance:d[r.destinationIndex],roadToCoreDistance,nearbyTreeCells,waterDistance:waterDistance[r.destinationIndex],biomes:[...biomes]}));
 return {status:'POSTWRITE_VERIFIED',world:'W04',floor:r.floor,chapter:r.chapter,terrainSeal:r.terrainSeal,rawSource:r.rawSource,sourceSha256:r.sourceSha256,treeCells:r.trees.length,nearbyTreeCells,waterCells:r.upstreamWater.length,mirrorPoolCells:actualPool.length,upstreamMirrorPoolCells:r.mirrorWater.length,inundatedBankCells:r.inundatedBank.length,semanticWitnessCells:r.semanticWitness.length,sourceTrailCells:r.sourceTrailIndices.length,optionalClearingCount:r.clearings.length,clearingCells:r.clearings.reduce((n,c)=>n+c.cells.length,0),optionalTraceCells:r.quietTraces.length,road:{index:r.roadAnchorIndex,source:'genuine PL12 tunnel raster',waterDistance:waterDistance[r.roadAnchorIndex],coreIndex:r.destinationIndex,coreWaterDistance:waterDistance[r.destinationIndex],bfs4Distance:roadToCoreDistance},boundaryEdges:boundaryEdges/2,boundaryReason:r.boundaryReason,grounds,biomeCount:biomes.size,biomeShares:Object.fromEntries([...biomes].map(([id,n])=>[id,n/total])),places:[{id:profile.destinationLandmarkId,nameJa:profile.places[0].nameJa,index:r.destinationIndex,distance:d[r.destinationIndex],asset}],finalMapSha256:goal.finalMapSHA};
}
