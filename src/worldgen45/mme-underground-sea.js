// T12 W02: a sea is an impassable, visible centre, not a painted floor.
// Genuine PL07 crosscuts keep backshore rock permeable; no goal-directed dig.
import {canonicalMMESerialize,mmeSha256Hex} from './mme-contract.js';
import {k1FinalMapSHA} from './mme-k1-execution.js';
import {palette,paint,writable,open,hash,field,biomeOwners,distances,terrainFingerprint} from './mme-nature-fields.js';
const fail=m=>{const e=Error(`T12 sea: ${m}`);e.code='E_UNDERGROUND_CONTENT';throw e;};
const digest=v=>mmeSha256Hex(canonicalMMESerialize(v));
const plain=v=>JSON.parse(JSON.stringify(v,(_,x)=>ArrayBuffer.isView(x)?Array.from(x):x));
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
export function validateUndergroundSea(p,id=null){
 if(!exact(p,['schemaVersion','world','geographyPreset','chapters','destinationLandmarkId','landmarkAsset','places','source'])||p.schemaVersion!=='t12-underground-content-v1'||p.world!=='W02'||p.geographyPreset!=='G24'||id&&id!=='mme-12-02')fail('World/G24/schema identity differs');
 if(!Array.isArray(p.chapters)||p.chapters.length!==3||p.chapters.some(x=>typeof x!=='string'||!x||x.length>80))fail('three finite Depth chapters required');
 if(p.destinationLandmarkId!=='shore-monolith'||p.landmarkAsset!=='core:obstacle-standing-stone'||!Array.isArray(p.places)||p.places.length!==1||!exact(p.places[0],['id','nameJa','asset'])||p.places[0].id!==p.destinationLandmarkId||p.places[0].asset!==p.landmarkAsset||typeof p.places[0].nameJa!=='string'||!p.places[0].nameJa)fail('physical shore monolith required');
 const s=p.source;if(!exact(s,['pipelineId','file','fileSha256','bindingId','resourceRef','projectionRevision'])||s.pipelineId!=='PL07'||s.file!=='authoring/mme/pipelines/pipeline-library.v1.json'||!(/^[a-f0-9]{64}$/).test(s.fileSha256)||s.bindingId!=='w02-shore-crosscuts'||s.resourceRef!=='mega-mega-expansion-t12:pl07-shore-crosscuts'||s.projectionRevision!=='pl07-sea-shore-v2')fail('genuine PL07 source identity required');return p;
}
const adjacent=i=>[i%64?i-1:-1,i%64<63?i+1:-1,i>=64?i-64:-1,i<4032?i+64:-1].filter(j=>j>=0);
const around=(i,r)=>{const out=[];for(let y=Math.max(0,(i>>6)-r);y<=Math.min(63,(i>>6)+r);y++)for(let x=Math.max(0,i%64-r);x<=Math.min(63,i%64+r);x++)out.push(y*64+x);return out;};
const waterAt=(f,i)=>['surface-water','surface-deep-water','surface-river','surface-ocean','surface-lake'].includes(f.floorBindings[f.floorMaterialMap[i]]?.material)||/water/.test(f.wallBindings[f.wallMaterialMap[i]]?.material??'');
const snapshot=(f,i)=>[f.floorMask[i],f.wallMask[i],f.objectCollisionMask[i],f.floorMaterialMap[i],f.wallMaterialMap[i],f.biomeMap[i]];
export function seaDistance(mask){const d=new Int16Array(4096).fill(127),q=[];for(let i=0;i<4096;i++)if(mask[i]){d[i]=0;q.push(i);}for(let h=0;h<q.length;h++)for(const j of adjacent(q[h]))if(d[j]>d[q[h]]+1){d[j]=d[q[h]]+1;q.push(j);}return d;}
function openRegions(f){const seen=new Set(),regions=[];for(let i=0;i<4096;i++)if(open(f,i)&&!seen.has(i)){const q=[i];seen.add(i);for(let h=0;h<q.length;h++)for(const j of adjacent(q[h]))if(open(f,j)&&!seen.has(j)){seen.add(j);q.push(j);}regions.push(q);}return regions;}
function canBlock(f,i){const ns=adjacent(i).filter(j=>open(f,j)),domain=new Set(around(i,2)),seen=new Set(ns.slice(0,1)),q=[...seen];for(let h=0;h<q.length;h++)for(const j of adjacent(q[h]))if(j!==i&&domain.has(j)&&open(f,j)&&!seen.has(j)){seen.add(j);q.push(j);}return ns.length>0&&ns.every(j=>seen.has(j));}
export function enclosedSea(mask){const seen=new Set(),bodies=[];for(let i=0;i<4096;i++)if(mask[i]&&!seen.has(i)){const q=[i];seen.add(i);for(let h=0;h<q.length;h++)for(const j of adjacent(q[h]))if(mask[j]&&!seen.has(j)){seen.add(j);q.push(j);}if(q.every(j=>j%64>0&&j%64<63&&(j>>6)>0&&(j>>6)<63))bodies.push(q);}bodies.sort((a,b)=>b.length-a.length||a[0]-b[0]);if(!bodies.length)fail('actual G24 enclosed inland sea missing');return bodies[0];}
export function shoreGeometry(f,index){const cells=around(index,5);return {waterCells:cells.filter(i=>waterAt(f,i)&&!open(f,i)).length,sandCells:cells.filter(i=>open(f,i)&&f.floorBindings[f.floorMaterialMap[i]]?.material==='surface-sand').length,rockCells:cells.filter(i=>f.wallMask[i]&&f.wallBindings[f.wallMaterialMap[i]]?.material==='wall-cave-rock').length,openCells:cells.filter(i=>open(f,i)).length};}
function source(o){const w=o.typedSource,raw=w?.executed?.outputs?.mask,p=o.profile;
 if(w?.binding?.bindingId!==p.source.bindingId||w.binding.sourceRef!==p.source.resourceRef||Object.keys(w.binding.scope).length||Object.keys(w.binding.patchPolicy).length||w.binding.executionContract?.purpose!=='preserve-raw'||w.executed.mode!=='raw'||w.executed.context?.generationIdentityVersion!=='mme-generation-v2'||raw?.type!=='binary-mask'||raw.value.data.length!==4096||w.executed.nodeOrder.join(',')!=='domain,cave,regions,centroids,delaunay,paths,mask')fail('actual empty-scope Raw PL07 v2 CA/region/Delaunay source missing');
 const contract=w.binding.workContract;if(!exact(contract,['schemaVersion','maxWidth','maxHeight','maxRegions'])||contract.schemaVersion!=='pipeline-work-contract-v1'||contract.maxWidth!==64||contract.maxHeight!==64||contract.maxRegions!==64||w.executed.workPlan?.accounting!=='pipeline-node-once; sum-child-counters-except-nodes; output-items-max-v1; exact-geometry-v2')fail('certified finite PL07 v2 work range missing');
 const outputs=w.executed.outputs;if(outputs.cave?.type!=='binary-mask'||outputs.centroids?.type!=='point-set'||outputs.graph?.type!=='graph'||outputs.paths?.type!=='path-set'||outputs.regions?.type!=='region-set')fail('genuine PL07 observation outputs missing');
 return w;
}
export function produceUndergroundSea(f,o){
 validateUndergroundSea(o.profile);const {profile,seed,floor}=o;
 if(f.bounds.width!==64||f.bounds.height!==64||![1,2,3].includes(floor))fail('finite 64-cell three-Floor shore required');
 const w=source(o),outputs=w.executed.outputs,network=Array.from(outputs.mask.value.data),cave=Array.from(outputs.cave.value.data),networkDistance=seaDistance(network),waterMask=Array.from({length:4096},(_,i)=>Number(!o.landMask[i]&&waterAt(f,i))),inlandSea=enclosedSea(waterMask),inlandSeaSet=new Set(inlandSea),waterDistance=seaDistance(Array.from({length:4096},(_,i)=>Number(inlandSeaSet.has(i))));
 const cells=Array.from({length:4096},(_,i)=>i).filter(i=>writable(f,o,i)),owned=Array.from({length:4096},(_,i)=>i).filter(i=>!writable(f,o,i)),ownershipWitness=owned.map(i=>[i,...snapshot(f,i)]),upstreamWater=owned.filter(i=>waterAt(f,i));
 if(cells.length<500||upstreamWater.length<100||network.reduce((a,b)=>a+b,0)<20)fail('actual G24 sea/land and PL07 crosscut network required '+JSON.stringify({cells:cells.length,upstreamWater:upstreamWater.length,network:network.reduce((a,b)=>a+b,0),materials:[...new Set(owned.map(i=>f.floorBindings[f.floorMaterialMap[i]]?.material))]}));
 const originalRegions=openRegions(f),originalLargest=Math.max(...originalRegions.map(q=>q.length)),originalTotal=originalRegions.reduce((n,q)=>n+q.length,0);
 const p=palette(f),sand=p.ground('surface-sand'),mud=p.ground('surface-mud'),stone=p.ground('surface-gravel'),rock=p.wall('wall-cave-rock'),pebbles=p.decor('pebble-cluster'),moss=p.decor('moss-patch'),crystal=p.decor('small-crystal'),owners=biomeOwners(f,['shore-silt','clay-pocket','calcite-hall']);
 // Sand shelves prefer the physical sea, wet clay favours sheltered coves.
 // Quantiles give the finite window meaningful habitat, not fixed rectangles.
 const shoreScore=i=>waterDistance[i]+field(i%64,i>>6,seed^12917,11)*3;
 const sandy=new Set(),clay=new Set();
 const coveScore=i=>field(i%64,i>>6,seed^12937,13)*13-waterDistance[i]*.35-networkDistance[i]*.12;
 const kind=i=>sandy.has(i)?'shore-silt':clay.has(i)?'clay-pocket':'calcite-hall',ground=i=>sandy.has(i)?sand:clay.has(i)?mud:stone;
 for(const i of cells)paint(f,i,stone);
 const component=new Int16Array(4096).fill(-1),components=[];for(let i=0;i<4096;i++)if(open(f,i)&&component[i]<0){const id=components.length,q=[i];component[i]=id;for(let h=0;h<q.length;h++)for(const j of adjacent(q[h]))if(open(f,j)&&component[j]<0){component[j]=id;q.push(j);}components.push(q.length);}
 // Environmental boundaries are evaluated within each physical bank. A dry
 // district on the far side of an impassable K1 wall cannot supply habitat
 // diversity to the player's separate shore district.
 for(let id=0;id<components.length;id++){
  const bank=cells.filter(i=>component[i]===id),near=bank.slice().sort((a,b)=>shoreScore(a)-shoreScore(b)||a-b),sandCount=Math.floor(bank.length*(.30-.025*(floor-1)));
  for(const i of near.slice(0,sandCount))sandy.add(i);
  const wet=bank.filter(i=>!sandy.has(i)).sort((a,b)=>coveScore(b)-coveScore(a)||a-b);for(const i of wet.slice(0,Math.floor(bank.length*(.25+.04*(floor-1)))))clay.add(i);
 }
 for(const i of cells){paint(f,i,ground(i));f.biomeMap[i]=owners[kind(i)];}
 const major=components.indexOf(Math.max(...components)),rockIndices=[],dominantBankIndices=Array.from({length:4096},(_,i)=>i).filter(i=>component[i]===major),columns=new Int16Array(64),rows=new Int16Array(64);for(const i of dominantBankIndices){columns[i%64]++;rows[i>>6]++;}let remainingMajor=components[major],remainingTotal=components.reduce((n,x)=>n+x,0);const expandedLargest=remainingMajor,expandedTotal=remainingTotal,rawDominance=originalLargest*expandedTotal>expandedLargest*originalTotal?{largest:originalLargest,total:originalTotal}:{largest:expandedLargest,total:expandedTotal},dominanceBasis=rawDominance.largest*100>rawDominance.total*35?{largest:35,total:100}:rawDominance;
 // A continuous near-water apron remains free. Backshore ribs are perforated
 // by actual PL07 passages; CA chambers and coves interrupt their extent.
 // The dominance guard preserves the frozen Host .35 ceiling (or a lower
 // original Geography ratio), not every original dry cell. This leaves room
 // for genuine Depth collision changes in a generous shore bank.
 const candidates=cells.filter(i=>waterDistance[i]>5-floor&&networkDistance[i]>5-floor&&!cave[i]&&field(i%64,i>>6,seed^12953,10)>(component[i]===major?.80-.055*(floor-1):.42-.07*(floor-1)));
 candidates.sort((a,b)=>networkDistance[b]-networkDistance[a]||hash(a,12959,seed)-hash(b,12959,seed));
 for(const i of candidates){const dominant=component[i]===major;if(dominant&&((remainingMajor-1)*dominanceBasis.total<dominanceBasis.largest*(remainingTotal-1)||columns[i%64]===1||rows[i>>6]===1))continue;if(canBlock(f,i)){paint(f,i,ground(i),rock);rockIndices.push(i);remainingTotal--;if(dominant){remainingMajor--;columns[i%64]--;rows[i>>6]--;}}}
 const seen=new Set(),regions=[];for(let i=0;i<4096;i++)if(open(f,i)&&!seen.has(i)){const q=[i];seen.add(i);for(let h=0;h<q.length;h++)for(const j of adjacent(q[h]))if(open(f,j)&&!seen.has(j)){seen.add(j);q.push(j);}const xs=q.map(j=>j%64),ys=q.map(j=>j>>6);if(q.length>=246&&Math.max(...xs)-Math.min(...xs)>=19&&Math.max(...ys)-Math.min(...ys)>=19)regions.push(q);}
 regions.sort((a,b)=>b.length-a.length||a[0]-b[0]);
 let destinationIndex,spawnIndex,journeyComponentCells;
 // The largest dry bank need not touch the enclosed sea. Choose the largest
 // broad, genuinely sea-facing bank; never carve across a protected ridge.
 for(const region of regions){
  const habitats=new Map();for(const i of region)habitats.set(f.biomeMap[i],(habitats.get(f.biomeMap[i])??0)+1);if([...habitats.values()].filter(n=>n/region.length>=.03).length<3)continue;
  const entrances=region.filter(i=>writable(f,o,i)&&adjacent(i).filter(j=>open(f,j)).length>=2),safe=region.filter(i=>writable(f,o,i)&&adjacent(i).length===4&&adjacent(i).every(j=>open(f,j))),focus=safe.filter(i=>waterDistance[i]<=4&&shoreGeometry(f,i).waterCells>=8);
  focus.sort((a,b)=>(shoreGeometry(f,b).waterCells+hash(b,12973,seed)*8)-(shoreGeometry(f,a).waterCells+hash(a,12973,seed)*8));
  for(const candidate of focus){const probe=distances(f,candidate),entries=entrances.slice().sort((a,b)=>probe[b]-probe[a]||a-b);if(probe[entries[0]]>=32){destinationIndex=candidate;spawnIndex=entries[0];journeyComponentCells=region.length;break;}}
  if(destinationIndex!==undefined)break;
 }
 if(destinationIndex===undefined)fail('no broad distant shoreline approach in completed terrain '+JSON.stringify(regions.map(region=>({cells:region.length,spanX:Math.max(...region.map(i=>i%64))-Math.min(...region.map(i=>i%64)),spanY:Math.max(...region.map(i=>i>>6))-Math.min(...region.map(i=>i>>6))}))));
 const reserved=new Set([spawnIndex,destinationIndex]),details=[];
 for(const i of cells)if(open(f,i)&&!reserved.has(i)){
  const nearRock=adjacent(i).some(j=>f.wallMask[j]),density=nearRock?.13:clay.has(i)?.035:sandy.has(i)?.018:.025;
  if(hash(i,12983,seed)<density){f.decorationMap[i]=nearRock?pebbles:clay.has(i)?moss:crystal;details.push(i);}
 }
 for(const i of reserved)f.decorationMap[i]=0;
 const r={schemaVersion:profile.schemaVersion,world:'W02',floor,chapter:profile.chapters[floor-1],spawnIndex,destinationIndex,journeyComponentCells,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices:{[profile.destinationLandmarkId]:destinationIndex},terrainSeal:terrainFingerprint(f),sourceSha256:digest(profile.source),rawSource:{pipelineId:'PL07',bindingId:w.binding.bindingId,resourceRef:w.binding.sourceRef,sourceSeed:w.sourceSeed,nodeOrder:w.executed.nodeOrder,trace:plain(w.executed.trace),work:plain(w.executed.budget.usage),context:plain(w.executed.context),outputsSha256:digest(plain(outputs)),workPlan:plain(w.executed.workPlan??null)},rawMask:network,rawCave:cave,waterDistance:Array.from(waterDistance),networkDistance:Array.from(networkDistance),ownershipWitness,upstreamWater,inlandSea,dominanceBasis,dominantBankIndices,formalWater:waterMask.map((v,i)=>v?i:-1).filter(i=>i>=0),rockIndices,detailIndices:details,projectionSeed:seed,semantics:'Actual G24 water and ownership preserved. Distance-conditioned shelves/coves and PL07 crosscut backshore ribs. No diving, boats, fixed optional objects, endpoint-directed carve or source retry.'};
 f.compatibility={...f.compatibility,undergroundContent:r};return r;
}
export function verifyUndergroundSea(f,p,goal,landmarks,typedSource){
 validateUndergroundSea(p);const r=f.compatibility?.undergroundContent;
 if(!r||r.world!=='W02'||r.terrainSeal!==terrainFingerprint(f)||r.sourceSha256!==digest(p.source)||goal?.status!=='POSTWRITE_VERIFIED'||goal.finalMapSHA!==k1FinalMapSHA(f)||goal.spawn.y*64+goal.spawn.x!==r.spawnIndex||goal.target.y*64+goal.target.x!==r.destinationIndex)fail('final shore terrain/source/Goal seal differs');
 const w=source({profile:p,typedSource}),outputs=w.executed.outputs;
 if(digest(plain(outputs))!==r.rawSource.outputsSha256||digest(Array.from(outputs.mask.value.data))!==digest(r.rawMask)||digest(Array.from(outputs.cave.value.data))!==digest(r.rawCave)||w.sourceSeed!==r.rawSource.sourceSeed||digest(plain(w.executed.trace))!==digest(r.rawSource.trace)||digest(plain(w.executed.budget.usage))!==digest(r.rawSource.work)||digest(plain(w.executed.context))!==digest(r.rawSource.context)||digest(plain(w.executed.workPlan))!==digest(r.rawSource.workPlan))fail('captured actual PL07 output/trace/work/context changed');
 if(r.rawSource.pipelineId!=='PL07'||r.rawSource.bindingId!==p.source.bindingId||r.rawSource.resourceRef!==p.source.resourceRef||r.rawSource.nodeOrder.join(',')!=='domain,cave,regions,centroids,delaunay,paths,mask')fail('PL07 source identity changed');
 if(!Array.isArray(r.ownershipWitness)||!r.ownershipWitness.length||r.ownershipWitness.some(([i,...v])=>JSON.stringify(snapshot(f,i))!==JSON.stringify(v))||r.upstreamWater.some(i=>!waterAt(f,i))||r.formalWater.some(i=>!waterAt(f,i)||open(f,i)))fail('upstream G24 water/ownership changed');
 const owned=new Set(r.ownershipWitness.map(a=>a[0]));
 if(r.rockIndices.some(i=>owned.has(i)||r.rawCave[i]||r.networkDistance[i]<=5-r.floor||!f.wallMask[i]||f.wallBindings[f.wallMaterialMap[i]]?.material!=='wall-cave-rock'))fail('physical PL07-perforated backshore rock missing');
 const formalWaterSet=new Set(r.formalWater),waterMask=Array.from({length:4096},(_,i)=>Number(formalWaterSet.has(i))),sea=enclosedSea(waterMask),seaSet=new Set(sea),wd=seaDistance(Array.from({length:4096},(_,i)=>Number(seaSet.has(i)))),nd=seaDistance(r.rawMask);if(digest(sea)!==digest(r.inlandSea))fail('genuine enclosed G24 sea witness changed');if(digest(Array.from(wd))!==digest(r.waterDistance)||digest(Array.from(nd))!==digest(r.networkDistance))fail('physical shore/network distance witness changed');
 const d=distances(f,r.spawnIndex),reachable=Array.from({length:4096},(_,i)=>i).filter(i=>d[i]>=0),reachableBiomes=new Map();for(const i of reachable)reachableBiomes.set(f.biomeMap[i],(reachableBiomes.get(f.biomeMap[i])??0)+1);const rx=reachable.map(i=>i%64),ry=reachable.map(i=>i>>6),journeySpan={x:Math.max(...rx)-Math.min(...rx),y:Math.max(...ry)-Math.min(...ry)};if(journeySpan.x<19||journeySpan.y<19)fail('actual journey component span too small');const reachableBiomeShares=Object.fromEntries([...reachableBiomes].map(([id,n])=>[id,n/reachable.length]));if([...reachableBiomes.values()].filter(n=>n/reachable.length>=.03).length<3)fail('three meaningful habitats missing from actual journey component');
 const geometry=shoreGeometry(f,r.destinationIndex),record=landmarks?.landmarks?.find(x=>x.id===p.destinationLandmarkId),asset=f.objectBindings[f.objectMap[r.destinationIndex]]?.asset;
 if(!record?.reachable||asset!==p.landmarkAsset||d.filter(x=>x>=0).length!==r.journeyComponentCells||r.journeyComponentCells<246||d[r.destinationIndex]<32||geometry.waterCells<8||wd[r.destinationIndex]>4)fail('physical waterside monolith/reachable shore missing');
 const biomes=new Map(),grounds={},ranges={near:0,middle:0,backshore:0};let walkable=0,networkOpen=0;
 for(let i=0;i<4096;i++)if(open(f,i)){walkable++;biomes.set(f.biomeMap[i],(biomes.get(f.biomeMap[i])??0)+1);const mat=f.floorBindings[f.floorMaterialMap[i]]?.material;grounds[mat]=(grounds[mat]??0)+1;if(r.rawMask[i])networkOpen++;ranges[wd[i]<=4?'near':wd[i]<=10?'middle':'backshore']++;}
 const dominantOpen=r.dominantBankIndices.filter(i=>open(f,i)).length;if(dominantOpen*r.dominanceBasis.total<r.dominanceBasis.largest*walkable)fail('dominant shore breadth eroded by optional rocks');
 const shares=Object.fromEntries([...biomes].map(([id,n])=>[id,n/walkable]));if([...biomes.values()].filter(n=>n/walkable>=.03).length<3||networkOpen<10||ranges.near<30||ranges.backshore<50)fail('three shore habitats and water-distance exploration missing');
 return {status:'POSTWRITE_VERIFIED',world:'W02',floor:r.floor,chapter:r.chapter,sourceSha256:r.sourceSha256,rawSource:r.rawSource,rockCells:r.rockIndices.length,detailCells:r.detailIndices.length,upstreamWaterCells:r.upstreamWater.length,enclosedSeaCells:sea.length,ownershipWitnessCells:r.ownershipWitness.length,walkable,dominantOpen,dominanceBasis:r.dominanceBasis,journeyComponentCells:r.journeyComponentCells,journeySpan,journeyDiameterLowerBound:Math.max(...d),journeyBiomeShares:reachableBiomeShares,networkOpen,shoreDistanceRanges:ranges,biomeCount:biomes.size,biomeShares:shares,grounds,places:[{id:p.destinationLandmarkId,nameJa:p.places[0].nameJa,index:r.destinationIndex,distance:d[r.destinationIndex],asset,geometry}],terrainSeal:r.terrainSeal,finalMapSHA:goal.finalMapSHA};
}
