import {validateUndergroundBuried,produceUndergroundBuried,verifyUndergroundBuried} from './mme-underground-buried.js';
import {validateUndergroundCooling,produceUndergroundCooling,verifyUndergroundCooling} from './mme-underground-cooling.js';
import {validateUndergroundAquifer,produceUndergroundAquifer,verifyUndergroundAquifer} from './mme-underground-aquifer.js';
// T12 explicit content ABI. Cave topology is read from the actual PL05 output;
// these bounded terrain writers never choose a route or reroll a source seed.
import {validateUndergroundOre,produceUndergroundOre,verifyUndergroundOre} from './mme-underground-ore.js';
import {validateUndergroundSea,produceUndergroundSea,verifyUndergroundSea} from './mme-underground-sea.js';
import {canonicalMMESerialize,mmeSha256Hex} from './mme-contract.js';
import {k1FinalMapSHA} from './mme-k1-execution.js';
import {palette,paint,writable,open,hash,field,biomeOwners,distances,terrainFingerprint} from './mme-nature-fields.js';
const digest=v=>mmeSha256Hex(canonicalMMESerialize(v));
const plain=v=>JSON.parse(JSON.stringify(v,(_,x)=>ArrayBuffer.isView(x)?Array.from(x):x));
const exact=(v,ks)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===ks.length&&ks.every(k=>Object.hasOwn(v,k));
export const undergroundFail=m=>{const e=Error(`T12 underground: ${m}`);e.code='E_UNDERGROUND_CONTENT';throw e;};
export function requireUndergroundFoundation(c){if(!exact(c,['schemaVersion','generationVersion'])||c.schemaVersion!=='mme-foundation-v1'||c.generationVersion!=='mme-generation-v2')undergroundFail('explicit mme-generation-v2 required');return c;}
export function validateUndergroundContent(p,id=null){
 if(p?.world==='W06')return validateUndergroundBuried(p,id);
 if(p?.world==='W05')return validateUndergroundCooling(p,id);
 if(p?.world==='W04')return validateUndergroundAquifer(p,id);
 if(p?.world==='W03')return validateUndergroundOre(p,id);
 if(p?.world==='W02')return validateUndergroundSea(p,id);
 if(!exact(p,['schemaVersion','world','geographyPreset','chapters','destinationLandmarkId','landmarkAsset','places','source'])||p.schemaVersion!=='t12-underground-content-v1'||p.world!=='W01'||p.geographyPreset!=='G18'||id&&id!=='mme-12-01')undergroundFail('World/G18/schema identity differs');
 if(!Array.isArray(p.chapters)||p.chapters.length!==3||p.chapters.some(x=>typeof x!=='string'||!x||x.length>80))undergroundFail('three finite Depth chapters required');
 if(p.destinationLandmarkId!=='calcite-organ'||p.landmarkAsset!=='core:obstacle-crystal-cluster'||!Array.isArray(p.places)||p.places.length!==1||!exact(p.places[0],['id','nameJa','asset'])||p.places[0].id!==p.destinationLandmarkId||p.places[0].asset!==p.landmarkAsset||typeof p.places[0].nameJa!=='string'||!p.places[0].nameJa)undergroundFail('physical calcite organ required');
 const s=p.source;if(!exact(s,['pipelineId','file','fileSha256','bindingId','resourceRef','projectionRevision'])||s.pipelineId!=='PL05'||s.file!=='authoring/mme/pipelines/pipeline-library.v1.json'||!(/^[a-f0-9]{64}$/).test(s.fileSha256)||s.bindingId!=='w01-cave-chambers'||s.resourceRef!=='mega-mega-expansion-t12:pl05-dripstone-chambers'||s.projectionRevision!=='pl05-dripstone-cavern-v1')undergroundFail('genuine PL05 source identity required');return p;
}
export const caveNeighbours=i=>[i%64?i-1:-1,i%64<63?i+1:-1,i>=64?i-64:-1,i<4032?i+64:-1].filter(x=>x>=0);
const around=(i,r)=>{const a=[];for(let y=Math.max(0,(i>>6)-r);y<=Math.min(63,(i>>6)+r);y++)for(let x=Math.max(0,i%64-r);x<=Math.min(63,i%64+r);x++)a.push(y*64+x);return a;};
// A closing cell must leave its open neighbours connected inside a small local
// neighbourhood. This leaves physical ledges at original G18 ownership cuts;
// it never excavates an endpoint-directed repair path.
function canBlock(f,i){const ns=caveNeighbours(i).filter(j=>open(f,j)),dom=new Set(around(i,2)),q=ns.slice(0,1),seen=new Set(q);for(let h=0;h<q.length;h++)for(const j of caveNeighbours(q[h]))if(j!==i&&dom.has(j)&&open(f,j)&&!seen.has(j)){seen.add(j);q.push(j);}return ns.length>0&&ns.every(j=>seen.has(j));}
const waterAt=(f,i)=>['surface-water','surface-deep-water','surface-river','surface-ocean','surface-lake'].includes(f.floorBindings[f.floorMaterialMap[i]]?.material);
const cellSnapshot=(f,i)=>[f.floorMask[i],f.wallMask[i],f.objectCollisionMask[i],f.floorMaterialMap[i],f.wallMaterialMap[i],f.biomeMap[i]];
export function caveSourceTopology(mask){
 if(mask.length!==4096||mask.some(x=>x!==0&&x!==1))undergroundFail('finite binary PL05 raster required');
 const d=new Int16Array(4096).fill(32767),q=[];for(let i=0;i<4096;i++)if(!mask[i]){d[i]=0;q.push(i);}for(let h=0;h<q.length;h++)for(const j of caveNeighbours(q[h]))if(d[j]>d[q[h]]+1){d[j]=d[q[h]]+1;q.push(j);}
 const seen=new Set(),components=[];for(let i=0;i<4096;i++)if(mask[i]&&!seen.has(i)){const c=[i];seen.add(i);for(let h=0;h<c.length;h++)for(const j of caveNeighbours(c[h]))if(mask[j]&&!seen.has(j)){seen.add(j);c.push(j);}components.push(c.length);}
 const wideSeen=new Set(),chambers=[];for(let i=0;i<4096;i++)if(d[i]>=3&&!wideSeen.has(i)){const c=[i];wideSeen.add(i);for(let h=0;h<c.length;h++)for(const j of caveNeighbours(c[h]))if(d[j]>=3&&!wideSeen.has(j)){wideSeen.add(j);c.push(j);}if(c.length>=9)chambers.push({cells:c.length,center:c[Math.floor(c.length/2)]});}
 return {wallDistance:Array.from(d),openCells:mask.reduce((a,b)=>a+b,0),components:components.sort((a,b)=>b-a),chambers};
}
// Choose endpoints from the completed cave. A broad source chamber is the
// geological focus; its most distant safe approach becomes the entrance.
// This reads topology and never writes a path or retries a source seed.
function caveJourney(f,o,mask,topology,wet){
 const seen=new Set();let largest=[];
 for(let i=0;i<4096;i++)if(open(f,i)&&!seen.has(i)){const q=[i];seen.add(i);for(let h=0;h<q.length;h++)for(const j of caveNeighbours(q[h]))if(open(f,j)&&!seen.has(j)){seen.add(j);q.push(j);}if(q.length>largest.length)largest=q;}
 const safe=largest.filter(i=>writable(f,o,i)&&caveNeighbours(i).length===4&&caveNeighbours(i).every(j=>open(f,j))),focus=safe.filter(i=>mask[i]&&around(i,3).filter(j=>mask[j]&&open(f,j)).length>=18);
 focus.sort((a,b)=>(topology.wallDistance[b]*2+wet(b)+hash(b,93,o.seed)*.28)-(topology.wallDistance[a]*2+wet(a)+hash(a,93,o.seed)*.28));
 if(!focus.length)undergroundFail('no broad physical chamber focus');
 const destinationIndex=focus[0],d=distances(f,destinationIndex);safe.sort((a,b)=>d[b]-d[a]||hash(a,13,o.seed)-hash(b,13,o.seed));
 if(!safe.length||d[safe[0]]<48)undergroundFail('cave diameter lacks a distant safe entrance');
 return {spawnIndex:safe[0],destinationIndex};
}
export function produceUndergroundContent(f,o){
 if(o.profile?.world==='W06')return produceUndergroundBuried(f,o);
 if(o.profile?.world==='W05')return produceUndergroundCooling(f,o);
 if(o.profile?.world==='W04')return produceUndergroundAquifer(f,o);
 if(o.profile?.world==='W03')return produceUndergroundOre(f,o);
 if(o.profile?.world==='W02')return produceUndergroundSea(f,o);
 validateUndergroundContent(o.profile);const {profile,seed,floor}=o,w=o.typedSource,raw=w?.executed?.outputs?.mask;
 if(f.bounds.width!==64||f.bounds.height!==64||![1,2,3].includes(floor)||w?.binding?.bindingId!==profile.source.bindingId||w.binding.sourceRef!==profile.source.resourceRef||Object.keys(w.binding.scope).length||Object.keys(w.binding.patchPolicy).length||w.binding.executionContract?.purpose!=='preserve-raw'||w.executed.mode!=='raw'||raw?.type!=='binary-mask'||w.executed.nodeOrder.join(',')!=='domain,cave,grow')undergroundFail('actual empty-scope Raw PL05 CA/erosion source missing');
 const mask=Array.from(raw.value.data),topology=caveSourceTopology(mask),cells=Array.from({length:4096},(_,i)=>i).filter(i=>writable(f,o,i)),owned=Array.from({length:4096},(_,i)=>i).filter(i=>!writable(f,o,i)),ownershipWitness=owned.map(i=>[i,...cellSnapshot(f,i)]),upstreamWater=owned.filter(i=>waterAt(f,i));
 if(cells.length<500||topology.openCells<100||topology.chambers.length===0)undergroundFail('actual G18 land and broad PL05 cave chamber missing');
 const p=palette(f),calcite=p.ground('surface-polished-stone'),clay=p.ground('surface-mud'),damp=p.ground('surface-gravel'),rock=p.wall('wall-cave-rock'),crystal=p.wall('wall-crystal'),decs=['small-crystal','pebble-cluster','small-mushroom','moss-patch'].map(p.decor),owners=biomeOwners(f,['calcite-hall','dripstone-garden','clay-pocket']);
 const wet=i=>field(i%64,i>>6,seed^12113,17)*.8+field(i%64,i>>6,seed^12199,7)*.2;
 const sorted=cells.slice().sort((a,b)=>wet(a)-wet(b)||a-b),low=wet(sorted[Math.floor(sorted.length*(.34-.025*(floor-1)))]),high=wet(sorted[Math.floor(sorted.length*(.69-.055*(floor-1)))]),kind=i=>wet(i)<low?'calcite-hall':wet(i)>high?'clay-pocket':'dripstone-garden',ground=i=>kind(i)==='calcite-hall'?calcite:kind(i)==='clay-pocket'?clay:damp;
 for(const i of cells){paint(f,i,ground(i));f.biomeMap[i]=owners[kind(i)];}
 const caveWallIndices=[],pillarIndices=[];
 for(const i of cells.filter(i=>!mask[i]).sort((a,b)=>topology.wallDistance[a]-topology.wallDistance[b]||hash(a,1201,seed)-hash(b,1201,seed)))if(canBlock(f,i)){paint(f,i,ground(i),wet(i)>.68?crystal:rock);caveWallIndices.push(i);}
 // Thick deposited columns favour damp chamber margins; quiet chamber centres
 // remain empty. Each candidate is optional, and accepted clusters can merge.
 for(const i of cells.filter(i=>mask[i]&&topology.wallDistance[i]>=2&&topology.wallDistance[i]<=4&&wet(i)>low&&field(i%64,i>>6,seed^12043,9)>.64-.12*(floor-1)&&hash(i,12017,seed)<.045+.10*(floor-1)).sort((a,b)=>a-b))if(canBlock(f,i)){paint(f,i,ground(i),crystal);pillarIndices.push(i);}
 const journey=caveJourney(f,o,mask,topology,wet);
 // Prefer a genuine broad source chamber at the destination; the ordinary
 // Landmark writer adds its visible traversable-approach calcite cluster.
 if(!mask[journey.destinationIndex]||around(journey.destinationIndex,3).filter(j=>mask[j]&&open(f,j)).length<18)undergroundFail('distant broad chamber context missing');
 const reserved=new Set([journey.spawnIndex,journey.destinationIndex]),details=[];
 for(const i of cells)if(open(f,i)&&!reserved.has(i)){
  const margin=topology.wallDistance[i]<=2,density=margin?.16:.035;
  if(hash(i,12129,seed)<density){const n=kind(i)==='clay-pocket'?2:kind(i)==='calcite-hall'?0:margin?1:3;f.decorationMap[i]=decs[n];details.push(i);}
 }
 for(const i of reserved)f.decorationMap[i]=0;
 const r={schemaVersion:profile.schemaVersion,world:'W01',floor,chapter:profile.chapters[floor-1],...journey,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices:{[profile.destinationLandmarkId]:journey.destinationIndex},terrainSeal:terrainFingerprint(f),sourceSha256:digest(profile.source),rawSource:{pipelineId:'PL05',bindingId:w.binding.bindingId,resourceRef:w.binding.sourceRef,sourceSeed:w.sourceSeed,nodeOrder:w.executed.nodeOrder,trace:w.executed.trace,work:w.executed.budget.usage,outputSha256:digest(plain(raw))},rawMask:mask,rawBounds:plain(raw.value.bounds),topology,ownershipWitness,upstreamWater,caveWallIndices,pillarIndices,detailIndices:details,wetThresholds:[low,high],projectionSeed:seed,semantics:'G18 closed doline water and ownership remain actual; PL05 cave CA/erosion controls chamber rock and necks. Conditional calcite deposition and moisture pockets vary without a prescribed itinerary.'};
 f.compatibility={...f.compatibility,undergroundContent:r};return r;
}
export function verifyUndergroundContent(f,p,goal,landmarks,typedSource){
 if(p?.world==='W06')return verifyUndergroundBuried(f,p,goal,landmarks,typedSource);
 if(p?.world==='W05')return verifyUndergroundCooling(f,p,goal,landmarks,typedSource);
 if(p?.world==='W04')return verifyUndergroundAquifer(f,p,goal,landmarks,typedSource);
 if(p?.world==='W03')return verifyUndergroundOre(f,p,goal,landmarks,typedSource);
 if(p?.world==='W02')return verifyUndergroundSea(f,p,goal,landmarks,typedSource);
 validateUndergroundContent(p);const r=f.compatibility?.undergroundContent;
 if(!r||r.world!=='W01'||r.terrainSeal!==terrainFingerprint(f)||r.sourceSha256!==digest(p.source)||goal?.status!=='POSTWRITE_VERIFIED'||goal.finalMapSHA!==k1FinalMapSHA(f)||goal.spawn.y*64+goal.spawn.x!==r.spawnIndex||goal.target.y*64+goal.target.x!==r.destinationIndex)undergroundFail('final terrain/source/Goal seal differs');
 const actual=typedSource?.executed?.outputs?.mask;
 if(!actual||digest(plain(actual))!==r.rawSource.outputSha256||digest(Array.from(actual.value.data))!==digest(r.rawMask)||typedSource.sourceSeed!==r.rawSource.sourceSeed||digest(plain(typedSource.executed.trace))!==digest(r.rawSource.trace)||digest(plain(typedSource.executed.budget.usage))!==digest(r.rawSource.work))undergroundFail('captured actual PL05 output/trace/work changed');
 const topology=caveSourceTopology(r.rawMask);if(digest(topology)!==digest(r.topology)||r.rawSource.pipelineId!=='PL05'||r.rawSource.bindingId!==p.source.bindingId||r.rawSource.resourceRef!==p.source.resourceRef||r.rawSource.nodeOrder.join(',')!=='domain,cave,grow')undergroundFail('actual PL05 cave topology changed');
 if(!Array.isArray(r.ownershipWitness)||!r.ownershipWitness.length||r.ownershipWitness.some(([i,...v])=>JSON.stringify(cellSnapshot(f,i))!==JSON.stringify(v)))undergroundFail('upstream G18 ownership changed');
 if(r.upstreamWater.some(i=>!waterAt(f,i)))undergroundFail('upstream doline water changed');
 const owned=new Set(r.ownershipWitness.map(a=>a[0]));
 if(r.caveWallIndices.length<40||r.caveWallIndices.some(i=>owned.has(i)||r.rawMask[i]||!f.wallMask[i]||!['wall-cave-rock','wall-crystal'].includes(f.wallBindings[f.wallMaterialMap[i]]?.material)))undergroundFail('physical PL05 chamber rock missing');
 if(r.pillarIndices.some(i=>owned.has(i)||!r.rawMask[i]||!f.wallMask[i]||f.wallBindings[f.wallMaterialMap[i]]?.material!=='wall-crystal'))undergroundFail('physical conditional dripstone pillar missing');
 const d=distances(f,r.spawnIndex),record=landmarks?.landmarks?.find(x=>x.id===p.destinationLandmarkId),asset=f.objectBindings[f.objectMap[r.destinationIndex]]?.asset,context=around(r.destinationIndex,3).filter(i=>r.rawMask[i]&&open(f,i)).length;
 if(!record?.reachable||asset!==p.landmarkAsset||d[r.destinationIndex]<48||context<17)undergroundFail('physical broad chamber/calcite organ or reachable approach missing');
 const biomes=new Map(),grounds={};let walkable=0,openCave=0;for(let i=0;i<4096;i++)if(open(f,i)){walkable++;biomes.set(f.biomeMap[i],(biomes.get(f.biomeMap[i])??0)+1);const m=f.floorBindings[f.floorMaterialMap[i]]?.material;grounds[m]=(grounds[m]??0)+1;if(r.rawMask[i])openCave++;}
 const shares=Object.fromEntries([...biomes].map(([k,v])=>[k,v/walkable]));if([...biomes.values()].filter(n=>n/walkable>=.03).length<3||openCave<200)undergroundFail('three meaningful cave environments missing');
 return {status:'POSTWRITE_VERIFIED',world:r.world,floor:r.floor,chapter:r.chapter,sourceSha256:r.sourceSha256,rawSource:r.rawSource,sourceTopology:{openCells:topology.openCells,components:topology.components,chambers:topology.chambers},caveWallCells:r.caveWallIndices.length,pillarCells:r.pillarIndices.length,detailCells:r.detailIndices.length,upstreamWaterCells:r.upstreamWater.length,ownershipWitnessCells:r.ownershipWitness.length,walkable,openCave,biomeCount:biomes.size,biomeShares:shares,grounds,places:[{id:p.destinationLandmarkId,nameJa:p.places[0].nameJa,index:r.destinationIndex,distance:d[r.destinationIndex],asset,sourceChamberCells:context}],terrainSeal:r.terrainSeal,finalMapSHA:goal.finalMapSHA};
}
