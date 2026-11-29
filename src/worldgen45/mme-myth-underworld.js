// G30's sparse-doored stone skeleton stays upstream-owned. Actual PL45 Eller
// tiles extend the old road into silent, irregularly open boundary ground.
// This writer adds no canonical circuit, acoustic simulation or death mechanics.
import {hash,field,palette,writable,paint,open,distances,selectJourney,terrainFingerprint,biomeOwners,sites,oval} from './mme-nature-fields.js';
import {canonicalMMESerialize,mmeSha256Hex} from './mme-contract.js';
import {k1FinalMapSHA} from './mme-k1-execution.js';
const fail=m=>{const e=Error(`T03 underworld road: ${m}`);e.code='E_MYTH_CONTENT';throw e;};
const digest=v=>mmeSha256Hex(canonicalMMESerialize(v));
const adjacent=i=>[i%64?i-1:-1,i%64<63?i+1:-1,i>=64?i-64:-1,i<4032?i+64:-1].filter(i=>i>=0);
const around=(i,r)=>{const a=[];for(let y=Math.max(0,(i>>6)-r);y<=Math.min(63,(i>>6)+r);y++)for(let x=Math.max(0,i%64-r);x<=Math.min(63,i%64+r);x++)a.push(y*64+x);return a;};
const snapshot=(f,i)=>[f.floorMask[i],f.wallMask[i],f.floorMaterialMap[i],f.wallMaterialMap[i],f.biomeMap[i]];
const wallAt=(f,i)=>!!f.wallMask[i]&&f.wallBindings[f.wallMaterialMap[i]]?.material==='wall-stone';
const waterAt=(f,i)=>!!f.wallMask[i]&&/water/.test(f.wallBindings[f.wallMaterialMap[i]]?.material??'');
const rawDigest=r=>digest({type:r.type,bounds:r.value.bounds,width:r.value.width,height:r.value.height,data:Array.from(r.value.data)});
const rows=m=>Array.from({length:64},(_,y)=>Array.from(m.slice(y*64,y*64+64)).join(''));
function raster(a){if(!Array.isArray(a)||a.length!==64||a.some(s=>typeof s!=='string'||s.length!==64||!/^[01]+$/.test(s)))fail('actual Eller raster witness missing');return Uint8Array.from(a.join(''),Number);}
function canBlock(f,i){const ns=adjacent(i).filter(j=>open(f,j)),domain=new Set(around(i,2)),q=ns.slice(0,1),seen=new Set(q);for(let h=0;h<q.length;h++)for(const j of adjacent(q[h]))if(j!==i&&domain.has(j)&&open(f,j)&&!seen.has(j)){seen.add(j);q.push(j);}return ns.every(j=>seen.has(j));}
// Independently read the raw raster's cell centres and connecting edges. The
// actual graph must be the 31x31 tree reported by Eller, not just an API label.
export function readEllerRaster(tiles,maze){
 if(maze?.algorithm!=='eller'||maze.variant!=='raw'||maze.encoding!=='cell-centers-and-passages'||maze.logicalWidth!==31||maze.logicalHeight!==31||maze.logicalCellCount!==961||maze.boundaryEntrances?.length!==0)fail('genuine Raw PL45 Eller witness missing');
 const edges=[],graph=Array.from({length:961},()=>[]);let east=0,south=0;
 for(let i=0;i<4096;i++){
  const x=i%64,y=i>>6,v=tiles[i];if(v!==0&&v!==1)fail('unknown Eller tile');
  if(x===0||y===0||x>=62||y>=62||x%2===0&&y%2===0){if(v)fail('Eller wall lattice changed');continue;}
  if(x%2&&y%2){if(!v)fail('Eller logical centre missing');continue;}
  if(!v)continue;
  const a=y%2?((y-1)/2)*31+(x-2)/2:((y-2)/2)*31+(x-1)/2,b=a+(y%2?1:31);graph[a].push(b);graph[b].push(a);edges.push([a,b]);if(y%2)east++;else south++;
 }
 const q=[0],seen=new Set(q);for(let h=0;h<q.length;h++)for(const j of graph[q[h]])if(!seen.has(j)){seen.add(j);q.push(j);}
 if(seen.size!==961||edges.length!==960||maze.componentCount!==1||maze.cycleCount!==0||maze.perfect!==true||maze.passageCount!==960||maze.horizontalMerges!==east||maze.verticalConnections!==south)fail('Eller raster is not the genuine reported spanning tree');
 return {logicalCells:961,passages:960,horizontalPassages:east,verticalPassages:south,components:1,cycles:0};
}
export function validateUnderworldContent(p,id,exact,reject){
 if(p.world!=='W06'||p.geographyPreset!=='G30'||id&&id!=='mme-03-06'||p.destinationLandmarkId!=='silent-bier'||p.landmarkAsset!=='core:obstacle-coffin')reject('invalid W06 underworld/spine/bier identity');
 if(!Array.isArray(p.places)||p.places.length!==1||!exact(p.places[0],['id','nameJa','asset'])||p.places[0].id!==p.destinationLandmarkId||p.places[0].asset!==p.landmarkAsset||typeof p.places[0].nameJa!=='string'||!p.places[0].nameJa||p.places[0].nameJa.length>80)reject('W06 physical bier declaration differs');
 const s=p.source;if(!exact(s,['pipelineId','bindingId','resourceRef','projectionRevision'])||s.pipelineId!=='PL45'||s.bindingId!=='w06-eller-old-road'||s.resourceRef!=='mega-mega-expansion-t03:pl45-underworld-road'||s.projectionRevision!=='pl45-silent-boundary-v1')reject('W06 genuine PL45 source required');return p;
}
export function produceUnderworld(f,o){
 const {profile,seed,floor}=o,w=o.typedSource,raw=w?.executed?.outputs?.map;
 if(f.bounds.width!==64||f.bounds.height!==64||![1,2,3].includes(floor)||w?.binding?.bindingId!==profile.source.bindingId||w.binding.sourceRef!==profile.source.resourceRef||raw?.type!=='tile-map'||raw.value.data.length!==4096||w.executed.nodeOrder.join(',')!=='maze')fail('genuine PL45 Raw tile-map source missing');
 const tiles=Uint8Array.from(raw.value.data);readEllerRaster(tiles,raw.value.maze);
 const entry=Object.entries(o.view.fieldSnapshots).find(([id,v])=>/continentality$/.test(id)||(v.value??v).field==='continentality'),continentality=Array.from((entry?.[1].value??entry?.[1])?.data??[]);
 if(continentality.length!==4096||continentality.some(v=>!Number.isFinite(v)))fail('actual G30 continentality structural coordinate missing');
 const semanticWitness=Array.from({length:4096},(_,i)=>i).filter(i=>o.semanticMask[i]).map(i=>[i,...snapshot(f,i)]),reservedWitness=Array.from({length:4096},(_,i)=>i).filter(i=>f.protectedRouteMask[i]||i%64<=1||i%64>=62||(i>>6)<=1||(i>>6)>=62).map(i=>[i,...snapshot(f,i)]),upstreamWater=Array.from({length:4096},(_,i)=>i).filter(i=>waterAt(f,i)),spineIndices=semanticWitness.filter(a=>a[2]&&!waterAt(f,a[0])).map(a=>a[0]);
 const cells=Array.from({length:4096},(_,i)=>i).filter(i=>writable(f,o,i));if(cells.length<300||spineIndices.length<20)fail('actual G30 sparse-doored spine missing');
 // The actual structural coordinate controls the transition. Coherent local
 // variation bends it; the three resident environments have no object quotas.
 const coordinate=i=>continentality[i]+(field(i%64,i>>6,seed^6111,16)-.5)*.12,rank=cells.slice().sort((a,b)=>coordinate(a)-coordinate(b)||a-b),lo=coordinate(rank[Math.floor(rank.length*.34)]),hi=coordinate(rank[Math.floor(rank.length*.67)]),kind=i=>coordinate(i)<lo?'silt-verge':coordinate(i)>hi?'forgetting-ground':'ashen-road';
 const p=palette(f),gravel=p.ground('surface-gravel'),ash=p.ground('surface-ash'),moss=p.ground('surface-moss'),paving=p.ground('surface-cobblestone'),stone=p.wall('wall-stone'),rubble=p.decor('rubble'),pebbles=p.decor('pebble-cluster'),owners=biomeOwners(f,['silt-verge','ashen-road','forgetting-ground']),sourceRoadIndices=[],sourceWallIndices=[],quietGroundIndices=[];
 const empty=i=>field(i%64,i>>6,seed^6127,13)<.42-(floor-1)*.035;
 for(const i of cells){const k=kind(i);paint(f,i,tiles[i]?paving:k==='silt-verge'?gravel:k==='forgetting-ground'?moss:ash);f.biomeMap[i]=owners[k];if(tiles[i])sourceRoadIndices.push(i);else if(empty(i))quietGroundIndices.push(i);}
 // Empty expanses are coherent generated regions, not one court at a fixed
 // coordinate. Outside them, real Eller wall0 grows physical stone baffles.
 for(const i of cells.filter(i=>!tiles[i]&&!empty(i)&&hash(i,6103,seed)<.43+(floor-1)*.20).sort((a,b)=>hash(a,6104,seed)-hash(b,6104,seed)))if(canBlock(f,i)){paint(f,i,f.floorMaterialMap[i],stone);sourceWallIndices.push(i);}
 // These are details inside already open wall-adjacent pockets, not excavated
 // chambers. Accepted oval sites can overlap, so counts are not components.
 const alcoves=[];
 for(const site of sites(seed^6197,['threshold-trace'],14)){
  const center=Math.round(site.y)*64+Math.round(site.x);if(!writable(f,o,center)||!open(f,center)||hash(center,6141,seed)<.50||around(center,4).filter(i=>wallAt(f,i)).length<5)continue;
  const shape={...site,rx:site.rx*.55,ry:site.ry*.55},inside=around(center,6).filter(i=>writable(f,o,i)&&!tiles[i]&&open(f,i)&&oval(i%64,i>>6,shape)<1);if(inside.length<3)continue;
  for(const i of inside)f.decorationMap[i]=hash(i,6151,seed)<.16?rubble:pebbles;alcoves.push({center,shape,cells:inside});
 }
 const initial=selectJourney(f,o,()=>0,0),probe=distances(f,initial.spawnIndex),safe=cells.filter(i=>open(f,i)&&probe[i]>=0&&adjacent(i).every(j=>open(f,j))),roads=safe.filter(i=>tiles[i]&&kind(i)==='silt-verge'),cores=safe.filter(i=>!tiles[i]&&kind(i)==='forgetting-ground');
 // Evaluate at most32 spatially varied actual core candidates against all safe
 // outer-road entries. This chooses endpoints on the existing graph; no new
 // route is excavated, no seed is substituted and the distance is unchanged.
 const coreCandidates=[...new Set([...cores.slice().sort((a,b)=>probe[b]-probe[a]||a-b).slice(0,16),...cores.slice().sort((a,b)=>hash(a,6163,seed)-hash(b,6163,seed)).slice(0,16)])];
 let spawnIndex,destinationIndex,best=-1;
 for(const core of coreCandidates){const cd=distances(f,core);for(const road of roads)if(cd[road]>best){best=cd[road];spawnIndex=road;destinationIndex=core;}}
 if(best<48||sourceWallIndices.length<40||sourceRoadIndices.length<100||quietGroundIndices.length<20)fail('no distant physical underworld core '+JSON.stringify({safe:safe.length,cores:cores.length,roads:roads.length,best,walls:sourceWallIndices.length,quiet:quietGroundIndices.length,spine:spineIndices.length}));
 const d=distances(f,spawnIndex);
 const coreDistances=distances(f,destinationIndex),roadAnchorIndex=sourceRoadIndices.filter(i=>d[i]>=0&&coreDistances[i]>=24&&kind(i)==='silt-verge').sort((a,b)=>d[a]-d[b]||a-b)[0];if(roadAnchorIndex===undefined)fail('separate remote actual PL45 road anchor missing');
 f.decorationMap[spawnIndex]=0;f.decorationMap[destinationIndex]=0;
 // Landmark writer may clear the centre detail. Preserve the optional physical
 // footprint while omitting this core from decoration assertions.
 const receipt={schemaVersion:profile.schemaVersion,world:'W06',floor,chapter:profile.chapters[floor-1],spawnIndex,destinationIndex,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices:{[profile.destinationLandmarkId]:destinationIndex},sourceSha256:digest(profile.source),terrainSeal:terrainFingerprint(f),rawSource:{pipelineId:'PL45',bindingId:w.binding.bindingId,resourceRef:w.binding.sourceRef,sourceSeed:w.sourceSeed,outputHash:rawDigest(raw),rawBounds:raw.value.bounds,nodeOrder:w.executed.nodeOrder,work:w.executed.budget.usage,maze:structuredClone(raw.value.maze)},mazeRows:rows(tiles),continentalityValues:continentality,continentalityHash:digest(continentality),transitionThresholds:[lo,hi],projectionSeed:seed,semanticWitness,reservedWitness,upstreamWater,spineIndices,sourceRoadIndices,sourceWallIndices,quietGroundIndices,alcoves,roadAnchorIndex,boundaryReason:'G30 sparse-doored structural stone walls separate the old processional paving from silt, ash and moss of the forgetting ground. Genuine Eller row-set partitions recur outside coherent empty expanses. The abrupt paving/ground threshold is the underworld boundary, without teleportation, acoustic simulation or death AI.'};
 f.compatibility={...f.compatibility,mythContent:receipt};return receipt;
}
export function verifyUnderworld(f,profile,goal,landmarks){
 const r=f.compatibility?.mythContent;if(!r||r.world!=='W06'||r.terrainSeal!==terrainFingerprint(f)||r.sourceSha256!==digest(profile.source))fail('final terrain/source seal differs');
 if(goal?.status!=='POSTWRITE_VERIFIED'||k1FinalMapSHA(f)!==goal.finalMapSHA||goal.spawn.y*64+goal.spawn.x!==r.spawnIndex||goal.target.y*64+goal.target.x!==r.destinationIndex||goal.playerBfs4Distance<47)fail('final underworld objective detached or too near');
 const tiles=raster(r.mazeRows),raw={type:'tile-map',value:{bounds:r.rawSource.rawBounds,width:64,height:64,data:tiles}},sourceTopology=readEllerRaster(tiles,r.rawSource.maze);
 if(r.rawSource.pipelineId!=='PL45'||r.rawSource.bindingId!==profile.source.bindingId||r.rawSource.resourceRef!==profile.source.resourceRef||r.rawSource.nodeOrder?.join(',')!=='maze'||rawDigest(raw)!==r.rawSource.outputHash)fail('PL45 actual source raster changed');
 if(!Array.isArray(r.continentalityValues)||r.continentalityValues.length!==4096||r.continentalityValues.some(v=>!Number.isFinite(v))||digest(r.continentalityValues)!==r.continentalityHash)fail('G30 continentality structural coordinate changed');
 for(const [name,witness] of [['semantic',r.semanticWitness],['reserved',r.reservedWitness]])if(!Array.isArray(witness)||!witness.length||witness.some(([i,...v])=>JSON.stringify(snapshot(f,i))!==JSON.stringify(v)))fail(`upstream G30 ${name} cells changed`);
 if(!Array.isArray(r.upstreamWater)||r.upstreamWater.some(i=>!waterAt(f,i)))fail('upstream water changed');
 const owned=new Set([...r.semanticWitness,...r.reservedWitness].map(a=>a[0])),coordinate=i=>r.continentalityValues[i]+(field(i%64,i>>6,r.projectionSeed^6111,16)-.5)*.12,[lo,hi]=r.transitionThresholds,kind=i=>coordinate(i)<lo?'silt-verge':coordinate(i)>hi?'forgetting-ground':'ashen-road',empty=i=>field(i%64,i>>6,r.projectionSeed^6127,13)<.42-(r.floor-1)*.035;
 const valid=i=>Number.isInteger(i)&&i>=0&&i<4096&&!owned.has(i),unique=a=>Array.isArray(a)&&new Set(a).size===a.length;
 if(!unique(r.spineIndices)||r.spineIndices.length<20||r.spineIndices.some(i=>!r.semanticWitness.some(a=>a[0]===i)||!f.wallMask[i]||waterAt(f,i)))fail('actual G30 structural spine missing');
 if(!unique(r.sourceRoadIndices)||r.sourceRoadIndices.length<100||r.sourceRoadIndices.some(i=>!valid(i)||!tiles[i]||!open(f,i)||f.floorBindings[f.floorMaterialMap[i]]?.material!=='surface-cobblestone'))fail('PL45 actual traversable old road missing');
 if(!unique(r.sourceWallIndices)||r.sourceWallIndices.length<40||r.sourceWallIndices.some(i=>!valid(i)||tiles[i]||empty(i)||!wallAt(f,i)))fail('PL45 physical stone partition contribution missing');
 if(!unique(r.quietGroundIndices)||r.quietGroundIndices.length<20||r.quietGroundIndices.some(i=>!valid(i)||tiles[i]||!empty(i)||!open(f,i)||f.floorBindings[f.floorMaterialMap[i]]?.material==='surface-cobblestone'))fail('coherent quiet ground changed');
 for(const site of r.alcoves)if(around(site.center,4).filter(i=>wallAt(f,i)).length<5||site.cells.length<3||site.cells.some(i=>!valid(i)||tiles[i]||oval(i%64,i>>6,site.shape)>=1||!open(f,i)||i!==r.destinationIndex&&!['core:decor-rubble','core:decor-pebble-cluster'].includes(f.decorationBindings[f.decorationMap[i]]?.asset)))fail('conditional open-pocket trace changed');
 const d=distances(f,r.spawnIndex),coreDistances=distances(f,r.destinationIndex),record=landmarks?.landmarks?.find(x=>x.id===profile.destinationLandmarkId),asset=f.objectBindings[f.objectMap[r.destinationIndex]]?.asset,roadToCoreDistance=coreDistances[r.roadAnchorIndex];
 const biomes=new Map(),grounds={};let boundaryEdges=0,reachableSourceRoadCells=0,reachableQuietGroundCells=0;for(let i=0;i<4096;i++)if(open(f,i)){biomes.set(f.biomeMap[i],(biomes.get(f.biomeMap[i])??0)+1);const g=f.floorBindings[f.floorMaterialMap[i]]?.material;grounds[g]=(grounds[g]??0)+1;for(const j of adjacent(i))if(open(f,j)&&f.biomeMap[i]!==f.biomeMap[j])boundaryEdges++;}for(const i of r.sourceRoadIndices)reachableSourceRoadCells+=Number(d[i]>=0);for(const i of r.quietGroundIndices)reachableQuietGroundCells+=Number(d[i]>=0);
 const total=[...biomes.values()].reduce((a,b)=>a+b,0);
 if(r.sourceRoadIndices.includes(r.roadAnchorIndex)&&roadToCoreDistance>=0&&roadToCoreDistance<24)fail('actual road-to-core distance too short');
 if(!record?.reachable||asset!==profile.landmarkAsset||d[r.destinationIndex]<48||tiles[r.destinationIndex]||kind(r.destinationIndex)!=='forgetting-ground'||!r.sourceRoadIndices.includes(r.roadAnchorIndex)||kind(r.roadAnchorIndex)!=='silt-verge'||roadToCoreDistance<24||reachableSourceRoadCells<100||reachableQuietGroundCells<20||[...biomes.values()].filter(n=>n/total>.03).length<3||boundaryEdges<20)fail('final underworld/road/bier boundary missing '+JSON.stringify({asset,distance:d[r.destinationIndex],roadToCoreDistance,kind:kind(r.destinationIndex),biomes:[...biomes]}));
 return {status:'POSTWRITE_VERIFIED',world:'W06',floor:r.floor,chapter:r.chapter,terrainSeal:r.terrainSeal,rawSource:r.rawSource,sourceSha256:r.sourceSha256,sourceTopology,continentalityHash:r.continentalityHash,continentalityRange:[Math.min(...r.continentalityValues),Math.max(...r.continentalityValues)],semanticWitnessCells:r.semanticWitness.length,reservedWitnessCells:r.reservedWitness.length,upstreamWaterCells:r.upstreamWater.length,spineCells:r.spineIndices.length,sourceRoadCells:r.sourceRoadIndices.length,reachableSourceRoadCells,sourceWallCells:r.sourceWallIndices.length,quietGroundCells:r.quietGroundIndices.length,reachableQuietGroundCells,optionalAlcoveSites:r.alcoves.length,alcoveFootprintCells:new Set(r.alcoves.flatMap(s=>s.cells)).size,road:{index:r.roadAnchorIndex,source:'genuine PL45 Eller tile1 cobblestone old road',coreIndex:r.destinationIndex,bfs4Distance:roadToCoreDistance},boundaryEdges:boundaryEdges/2,boundaryReason:r.boundaryReason,grounds,biomeCount:biomes.size,biomeShares:Object.fromEntries([...biomes].map(([id,n])=>[id,n/total])),places:[{id:profile.destinationLandmarkId,nameJa:profile.places[0].nameJa,index:r.destinationIndex,distance:d[r.destinationIndex],asset}],finalMapSha256:goal.finalMapSHA};
}
