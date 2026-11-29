// Ship-owned ecological wards consume real PL11 bounds/corridors. The formal
// G26 journey, separated banks, coast and existing K1/K2 remain authoritative.
import {normalizeBinding} from '../core-visuals/bindings.js';
import {canonicalMMESerialize,mmeSha256Hex} from './mme-contract.js';
import {k1FinalMapSHA} from './mme-k1-execution.js';
import {palette,paint,hash,writable,open,biomeOwners,distances,terrainFingerprint} from './mme-nature-fields.js';
import {readMarketSource} from './mme-market-backyards.js';
const N=4096,W=64,all=()=>Array.from({length:N},(_,i)=>i),seals=new WeakMap();
const digest=v=>mmeSha256Hex(canonicalMMESerialize(JSON.parse(JSON.stringify(v,(_,x)=>ArrayBuffer.isView(x)?Array.from(x):x))));
const fail=m=>{const e=new TypeError('T18 generation ship: '+m);e.code='E_MEGASTRUCTURE_CONTENT';throw e;};
const ns=i=>[i%W?i-1:-1,i%W<63?i+1:-1,i>=W?i-W:-1,i<4032?i+W:-1].filter(i=>i>=0);
const channels=['floorMask','wallMask','objectCollisionMask','biomeMap','floorMaterialMap','wallMaterialMap','objectMap','decorationMap','protectedRouteMask'];
const md=(a,b)=>Math.abs(a%W-b%W)+Math.abs((a>>6)-(b>>6));
function binding(f,kind,v){v=normalizeBinding(kind,v);const a=f[kind+'Bindings'];if(!a.length)a.push(null);let n=a.findIndex((x,i)=>i&&digest(x)===digest(v));if(n<0){n=a.length;if(n>=256)fail('finite binding budget');a.push(v);}return n;}
function journeyBank(f){let best=[],weight=-1;const seen=new Uint8Array(N);for(let i=0;i<N;i++)if(open(f,i)&&!seen[i]){const q=[i];seen[i]=1;for(let h=0;h<q.length;h++)for(const j of ns(q[h]))if(open(f,j)&&!seen[j]){seen[j]=1;q.push(j);}const count=q.filter(j=>f.protectedRouteMask[j]).length;if(count>weight||count===weight&&q.length>best.length){best=q;weight=count;}}if(weight<2)fail('actual longitudinal G26 journey bank missing');return best;}
// Whole candidate bodies are accepted only if every former neighboring floor
// remains connected. This never carves a replacement route through G26.
function admissible(f,cells){const blocked=new Set(cells),edge=[...new Set(cells.flatMap(ns).filter(i=>!blocked.has(i)&&open(f,i)))];if(!edge.length)return false;const seen=new Uint8Array(N),q=[edge[0]];seen[q[0]]=1;for(let h=0;h<q.length;h++)for(const j of ns(q[h]))if(!seen[j]&&!blocked.has(j)&&open(f,j)){seen[j]=1;q.push(j);}return edge.every(i=>seen[i]);}
export function shipRawSource(w,p){
 if(w?.binding?.bindingId!==p.source.bindingId||w.binding.sourceRef!==p.source.resourceRef||w.binding.executionContract?.purpose!=='preserve-raw'||Object.keys(w.binding.scope).length||Object.keys(w.binding.patchPolicy??{}).length||w.executed.mode!=='raw'||w.executed.nodeOrder.join(',')!=='bsp,corridor')fail('actual empty-scope Raw PL11 execution required');
 const o=w.executed.outputs,read=readMarketSource(o.map,o.rooms);
 if(!read.corridorMask||o.map.value.algorithmVersion!=='room-corridor-v2')fail('real width-two room-corridor-v2 required');
 return{...read,raw:o.map,rooms:o.rooms,rawOutputs:o};
}
export function produceGenerationShip(f,o){
 const{profile,seed,floor}=o;if(f.bounds.x!==-32||f.bounds.y!==-32||f.bounds.width!==64||f.bounds.height!==64||![1,2,3].includes(floor))fail('finite64/three-floor contract');
 const source=shipRawSource(o.typedSource,profile),bank=journeyBank(f),domain=new Set(bank),originalOpen=Uint8Array.from(all(),i=>Number(open(f,i))),free=Uint8Array.from(all(),i=>Number(domain.has(i)&&originalOpen[i]&&writable(f,o,i))),owned=all().filter(i=>free[i]);
 const readonly=all().filter(i=>!free[i]).map(i=>[i,...channels.map(k=>f[k][i])]);
 const roomAt=new Int16Array(N).fill(-1),wards=source.rooms.value.items.map((room,k)=>{
  const b={...room.bounds,x:room.bounds.x-f.bounds.x,y:room.bounds.y-f.bounds.y},cells=[];
  for(let y=b.y;y<b.y+b.height;y++)for(let x=b.x;x<b.x+b.width;x++){const i=y*W+x;roomAt[i]=k;if(free[i])cells.push(i);}
  return{id:room.id,rawBounds:room.bounds,rawPartition:room.partition,bounds:b,cells,use:'maintenance'};
 });
 const eligible=wards.filter(r=>r.cells.length>=16).sort((a,b)=>b.cells.length-a.cells.length||a.id.localeCompare(b.id));
 if(owned.length<250||eligible.length<2)fail('actual ship bank cannot hold housing and cultivation wards');
 // Large source wards support agriculture, a second genuine ward supports
 // habitation; other assignments depend on width, proximity and seeded light.
 // These are required functional meanings, not a fixed count of scenic rooms.
 for(const ward of eligible){const b=ward.bounds,shape=Math.min(b.width,b.height)/Math.max(b.width,b.height),light=hash(b.x,b.y,seed^180201);ward.use=light<.35+shape*.35?'cultivation':light>.87?'maintenance':'habitation';}
 eligible[0].use='cultivation';eligible[1].use='habitation';
 const p=palette(f),habitation=p.floorAsset('core:floor-spaceship-panel'),maintenance=p.floorAsset('core:floor-service-trench'),cultivation=p.ground('surface-farmland'),owners=biomeOwners(f,['habitation','maintenance','cultivation']),roleAt=new Uint8Array(N),roleId={habitation:1,maintenance:2,cultivation:3};
 const corridors=owned.filter(i=>source.corridorMask[i]);
 for(const i of owned){const ward=wards[roomAt[i]],use=source.corridorMask[i]?'maintenance':ward?.use??'habitation';roleAt[i]=roleId[use];paint(f,i,use==='habitation'?habitation:use==='maintenance'?maintenance:cultivation);f.biomeMap[i]=owners[use];}
 const occupied=new Set(),beds=[],pods=[],screens=[],work={placementTrials:0,connectivityChecks:0,maximumTrials:2048};
 const planter=binding(f,'object',{asset:'core:obstacle-hydroponic-planter',collision:'blocking'}),pod=binding(f,'object',{asset:floor===3?'core:obstacle-stasis-pod':'core:obstacle-cryo-pod',collision:'blocking'}),screen=binding(f,'wall',{asset:floor===2?'core:wall-vent-array':'core:wall-observation-window'});
 const tryBody=cells=>{work.placementTrials++;if(work.placementTrials>work.maximumTrials)fail('finite placement work exhausted');if(!cells.length||cells.some(i=>!free[i]||!open(f,i)||source.corridorMask[i]||occupied.has(i)))return false;work.connectivityChecks++;return admissible(f,cells);};
 for(const ward of eligible.filter(r=>r.use==='cultivation')){
  const b=ward.bounds,vertical=b.height>=b.width,along=vertical?b.height:b.width,across=vertical?b.width:b.height;
  for(const thickness of(floor===2?[2,1]:[1]))for(let cross=1;cross+thickness<across;cross+=[4,4,5][floor-1]){
   const at=(v,u)=>{const x=b.x+(vertical?cross+u:v),y=b.y+(vertical?v:cross+u);return y*W+x;};
   // Exact source corridors can cross a narrow ward several times. Preserve
   // them and derive all surviving complete bed runs, rather than fitting a
   // predetermined rectangle or silently widening the source room.
   const runs=[];let run=[];
   for(let v=1;v<along;v++){
    const cells=Array.from({length:thickness},(_,u)=>at(v,u)),fit=v<along-1&&cells.every(i=>free[i]&&open(f,i)&&!source.corridorMask[i]&&!occupied.has(i)&&roomAt[i]===wards.indexOf(ward));
    if(fit)run.push(v);else if(run.length){runs.push(run);run=[];}
   }
   for(const segment of runs){if(segment.length<3||hash(cross,segment[0]+b.x+b.y*W,seed^180202)>.88)continue;
    const length=Math.min(segment.length,[8,14,10][floor-1]),start=segment[0]+Math.floor(hash(cross,segment[0],seed^180208)*(segment.length-length+1)),cells=[];
    for(let v=0;v<length;v++)for(let u=0;u<thickness;u++)cells.push(at(start+v,u));
    if(!tryBody(cells))continue;
    for(const i of cells){f.objectMap[i]=planter;f.objectCollisionMask[i]=1;occupied.add(i);}
    beds.push({roomId:ward.id,cells,vertical,thickness,length,sourceRun:{start:segment[0],length:segment.length,cross},rawBounds:ward.rawBounds});
   }
  }
 }
 for(const ward of eligible.filter(r=>r.use==='habitation')){
  const b=ward.bounds,pitch=[7,5,8][floor-1],candidates=ward.cells.filter(i=>!source.corridorMask[i]&&(i%W-b.x+(i>>6)-b.y)%pitch===1).sort((a,b)=>hash(a,180203,seed)-hash(b,180203,seed));
  for(const i of candidates){if(hash(i,180204,seed)>.63||occupied.has(i)||ns(i).some(j=>occupied.has(j))||!tryBody([i]))continue;f.objectMap[i]=pod;f.objectCollisionMask[i]=1;occupied.add(i);pods.push({roomId:ward.id,index:i,asset:floor===3?'core:obstacle-stasis-pod':'core:obstacle-cryo-pod'});}
 }
 // Short real source partition screens frame gardens instead of recreating
 // the airport's complete public/service/baggage wall subdivision.
 const partitionCandidates=owned.filter(i=>source.raw.value.data[i]===0&&ns(i).some(j=>roleAt[j]===3)).sort((a,b)=>hash(a,180205,seed)-hash(b,180205,seed));
 for(const i of partitionCandidates){if(hash(i,180206,seed)>[.13,.3,.18][floor-1]||screens.some(s=>md(s.cells[0],i)<4))continue;const cells=[i];for(let n=1;n<[2,4,3][floor-1];n++){const j=i+n;if(j%W!==i%W+n||!free[j]||source.raw.value.data[j]!==0||source.corridorMask[j])break;cells.push(j);}if(!tryBody(cells))continue;for(const j of cells){paint(f,j,maintenance,screen);occupied.add(j);}screens.push({cells,asset:floor===2?'core:wall-vent-array':'core:wall-observation-window',sourceValue:0});}
 if(!beds.length||!pods.length)fail('genuine living/cultivation equipment absent');
 const safe=owned.filter(i=>open(f,i)&&!f.objectMap[i]&&ns(i).every(j=>open(f,j))),targets=safe.filter(i=>roleAt[i]===2||roleAt[i]===3).sort((a,b)=>hash(a,180207,seed)-hash(b,180207,seed));let spawnIndex,destinationIndex;
 for(const target of targets){const d=distances(f,target),entry=safe.filter(i=>d[i]>=50).sort((a,b)=>d[b]-d[a]||a-b)[0];if(entry!==undefined){spawnIndex=entry;destinationIndex=target;break;}}
 if(spawnIndex===undefined)fail('longitudinal life-support approach unavailable');
 for(const i of[spawnIndex,destinationIndex]){f.objectMap[i]=0;f.objectCollisionMask[i]=0;f.decorationMap[i]=0;}
 const raw=JSON.parse(JSON.stringify(source.rawOutputs,(_,x)=>ArrayBuffer.isView(x)?Array.from(x):x)),w=o.typedSource;
 const r={schemaVersion:profile.schemaVersion,world:'W02',floor,chapter:profile.chapters[floor-1],seed,spawnIndex,destinationIndex,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices:{[profile.destinationLandmarkId]:destinationIndex},sourceSha256:digest(profile.source),rawOutputs:raw,rawSource:{pipelineId:'PL11',execution:'runtime',bindingId:w.binding.bindingId,resourceRef:w.binding.sourceRef,sourceSeed:w.sourceSeed,context:w.executed.context,nodeOrder:w.executed.nodeOrder,trace:w.executed.trace,work:w.executed.budget.usage,width:source.width,outputsSha256:digest(raw)},wards,corridors,beds,pods,screens,roleAt:Array.from(roleAt),originalOpen:Array.from(originalOpen),free:Array.from(free),readonly,landMask:Array.from(o.landMask),route:all().filter(i=>f.protectedRouteMask[i]),work,terrainSeal:terrainFingerprint(f),depth:{bedThicknessPreference:floor===2?[2,1]:[1],bedLengthCap:[8,14,10][floor-1],actualBedDimensions:beds.map(b=>({thickness:b.thickness,length:b.length})),habitatPitch:[7,5,8][floor-1],housingEquipment:floor===3?'stasis-reserve':'cryogenic-residence',screenUse:floor===2?'vented-growth-support':'observation'},authority:'Actual G26 longitudinal journey bank and coast preserved. Real PL11 unequal wards/corridors select agricultural bed bodies, sleeping-pod rooms and garden screens. Every whole blocking body is admitted against actual collision connectivity. No airport wall raster, flight, plant growth, fixed tour or terrain repair.'};
 f.compatibility={...f.compatibility,megastructureContent:r};seals.set(f,digest(r));return r;
}
export function readShipPhysical(f,r){
 const d=distances(f,r.spawnIndex),counts={};for(let i=0;i<N;i++)if(d[i]>=0)counts[f.biomeMap[i]]=(counts[f.biomeMap[i]]??0)+1;
 const total=Object.values(counts).reduce((a,b)=>a+b,0),shares=Object.fromEntries(Object.entries(counts).map(([k,n])=>[k,n/total]));if(Object.values(shares).filter(n=>n>=.03).length<3)fail('three genuinely reached functional Biomes required');
 for(const i of r.route)if(!f.protectedRouteMask[i]||!open(f,i)||d[i]<0)fail('formal ship journey severed');
 if(!r.beds.length||!r.pods.length)fail('actual cultivation and residence bodies required');
 for(const bed of r.beds){const a=bed.cells[0],expected=[];if(!Number.isInteger(bed.length)||bed.length<3||![1,2].includes(bed.thickness))fail('whole source bed dimensions');for(let v=0;v<bed.length;v++)for(let u=0;u<bed.thickness;u++)expected.push(a+(bed.vertical?v*W+u:v+u*W));if(digest(expected)!==digest(bed.cells))fail('whole source bed body required');}
 for(const bed of r.beds)for(const i of bed.cells)if(f.objectBindings[f.objectMap[i]]?.asset!=='core:obstacle-hydroponic-planter'||!f.objectCollisionMask[i]||!r.free[i]||r.rawOutputs.map.value.data[i]!==1||!r.rawOutputs.rooms.value.items.some(a=>a.id===bed.roomId&&i%W>=a.bounds.x-f.bounds.x&&i%W<a.bounds.x-f.bounds.x+a.bounds.width&&(i>>6)>=a.bounds.y-f.bounds.y&&(i>>6)<a.bounds.y-f.bounds.y+a.bounds.height))fail('actual source-derived hydroponic bed lost');
 for(const v of r.pods)if(f.objectBindings[f.objectMap[v.index]]?.asset!==v.asset||!f.objectCollisionMask[v.index])fail('actual residence pod lost');
 for(const s of r.screens)for(const i of s.cells)if(!f.wallMask[i]||f.wallBindings[f.wallMaterialMap[i]]?.asset!==s.asset||r.rawOutputs.map.value.data[i]!==0)fail('actual source partition screen lost');
 for(const i of r.corridors)if(!open(f,i)||d[i]<0||f.floorBindings[f.floorMaterialMap[i]]?.asset!=='core:floor-service-trench')fail('real source gallery lost');
 const detours=[];for(const b of r.beds){const a=b.cells[0],from=b.vertical?a-1:a-W,to=b.vertical?a+b.thickness:a+b.thickness*W;if(from<0||to>=N||!open(f,from)||!open(f,to))continue;const walk=distances(f,from)[to];if(walk>b.thickness+1)detours.push({roomId:b.roomId,from,to,body:b.cells,walkingDistance:walk,directDistance:b.thickness+1});}
 if(!detours.length)fail('beds do not actually shape walking');
 return{status:'LIVE_COLLISION_READBACK',biomeShares:shares,reachedBiomeCount:Object.keys(counts).length,bedBodies:r.beds.length,bedCells:r.beds.reduce((n,b)=>n+b.cells.length,0),habitationPods:r.pods.length,screens:r.screens.length,sourceGalleryCells:r.corridors.length,actualDetours:detours};
}
export function verifyGenerationShip(f,p,g,l){
 const r=f.compatibility?.megastructureContent;if(!r||r.world!=='W02'||seals.get(f)!==digest(r)||r.sourceSha256!==digest(p.source)||r.terrainSeal!==terrainFingerprint(f)||g?.status!=='POSTWRITE_VERIFIED'||g.finalMapSHA!==k1FinalMapSHA(f)||g.spawn.y*W+g.spawn.x!==r.spawnIndex||g.target.y*W+g.target.x!==r.destinationIndex)fail('actual source/FinalMap/goal parent changed');
 readMarketSource(r.rawOutputs.map,r.rawOutputs.rooms);if(digest(r.rawOutputs)!==r.rawSource.outputsSha256)fail('genuine PL11 outputs changed');
 for(const row of r.readonly)for(let n=0;n<channels.length;n++)if(f[channels[n]][row[0]]!==row[n+1])fail('unowned formal G26 channel changed');
 if(r.landMask.some((v,i)=>!v&&open(f,i)))fail('G26 nonland was filled');
 const physical=readShipPhysical(f,r),d=distances(f,r.spawnIndex),landmark=l?.landmarks?.find(x=>x.id===p.destinationLandmarkId);if(!landmark?.reachable||d[r.destinationIndex]<50||g.playerBfs4Distance<48||f.objectBindings[f.objectMap[r.destinationIndex]]?.asset!==p.landmarkAsset)fail('distant actual life-support target lost');
 if(r.work.placementTrials>r.work.maximumTrials||r.work.connectivityChecks>r.work.maximumTrials)fail('placement budget');
 return{status:'POSTWRITE_VERIFIED',world:'W02',floor:r.floor,chapter:r.chapter,sourceSha256:r.sourceSha256,terrainSeal:r.terrainSeal,finalMapSha256:g.finalMapSHA,rawSource:r.rawSource,wards:r.wards.map(w=>({id:w.id,cells:w.cells.length,bounds:w.rawBounds,use:w.use})),beds:r.beds,pods:r.pods,screens:r.screens,layoutHash:digest({wards:r.wards,beds:r.beds,pods:r.pods,screens:r.screens}),biomeShares:physical.biomeShares,depth:r.depth,physical,work:r.work,places:[{id:p.destinationLandmarkId,index:r.destinationIndex,distance:d[r.destinationIndex],asset:p.landmarkAsset}],runtimeGrammar:false,runtimePL11:true,noTerrainRepair:true};
}
