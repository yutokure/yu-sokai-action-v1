// Explicit W02 content: genuine Raw Eller walls/passages on the native G33
// city plinth. Source-derived service openings are separately witnessed.
import {canonicalMMESerialize,mmeSha256Hex} from './mme-contract.js';
import {normalizeBinding} from '../core-visuals/bindings.js';
import {hash,field,palette,paint,writable,open,biomeOwners,terrainFingerprint} from './mme-nature-fields.js';
import {readEllerRaster} from './mme-myth-underworld.js';
import {k1FinalMapSHA} from './mme-k1-execution.js';
const digest=v=>mmeSha256Hex(canonicalMMESerialize(v)),fail=m=>{const e=Error('T19 circuit: '+m);e.code='E_DIGITAL_CONTENT';throw e;};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
export function validateCircuitContent(p,id=null){
 if(!exact(p,['schemaVersion','world','geographyPreset','chapters','destinationLandmarkId','landmarkAsset','places','source'])||p.schemaVersion!=='t19-digital-content-v1'||p.world!=='W02'||p.geographyPreset!=='G33'||id&&id!=='mme-19-02'||p.destinationLandmarkId!=='maintenance-socket'||p.landmarkAsset!=='core:obstacle-data-pillar'||p.chapters?.length!==3||p.chapters.some(x=>typeof x!=='string'||!x||x.length>80)||p.places?.length!==1||!exact(p.places[0],['id','nameJa','asset'])||p.places[0].id!==p.destinationLandmarkId||p.places[0].asset!==p.landmarkAsset||!p.places[0].nameJa)fail('completed W02/G33 socket identity required');
 const s=p.source;if(!exact(s,['pipelineId','bindingId','resourceRef','projectionRevision'])||s.pipelineId!=='PL45'||s.bindingId!=='w02-maintenance-traces'||s.resourceRef!=='mega-mega-expansion-t19:pl45-maintenance-traces'||s.projectionRevision!=='pl45-circuit-service-v1')fail('genuine runtime PL45 binding required');return p;
}
const all=()=>Array.from({length:4096},(_,i)=>i),adj=i=>[i%64?i-1:-1,i%64<63?i+1:-1,i>=64?i-64:-1,i<4032?i+64:-1].filter(i=>i>=0),around=(i,r=1)=>{const a=[];for(let y=Math.max(0,(i>>6)-r);y<=Math.min(63,(i>>6)+r);y++)for(let x=Math.max(0,i%64-r);x<=Math.min(63,i%64+r);x++)a.push(y*64+x);return a;};
export function circuitSearch(mask,start){const d=new Int16Array(4096).fill(-1),q=[];if(!mask[start])return{distance:d,reached:q};q.push(start);d[start]=0;for(let h=0;h<q.length;h++)for(const j of adj(q[h]))if(mask[j]&&d[j]<0){d[j]=d[q[h]]+1;q.push(j);}return{distance:d,reached:q};}
const mask=f=>Uint8Array.from(all(),i=>Number(open(f,i))),channels=['floorMask','wallMask','floorMaterialMap','wallMaterialMap','biomeMap','objectCollisionMask','objectMap','decorationMap','protectedRouteMask'];
const proofs=new WeakMap();
function wallBinding(f){const b=normalizeBinding('wall',{asset:'core:wall-server-array'});if(!f.wallBindings.length)f.wallBindings.push(null);let i=f.wallBindings.findIndex((x,i)=>i&&digest(x)===digest(b));if(i<0){i=f.wallBindings.length;if(i>=256)fail('binding limit');f.wallBindings.push(b);}return i;}
const rawHash=raw=>digest({type:raw.type,bounds:raw.value.bounds,width:raw.value.width,height:raw.value.height,data:Array.from(raw.value.data)});
export function readCircuitRaw(tiles,maze){try{return readEllerRaster(tiles,maze);}catch(e){fail('actual Raw Eller spanning tree rejected: '+e.message);}}
const rows=a=>Array.from({length:64},(_,y)=>Array.from(a.slice(y*64,y*64+64)).join(''));
export function produceCircuitContent(f,o){
 const {profile,seed,floor}=o,w=o.typedSource,raw=w?.executed?.outputs?.map;
 validateCircuitContent(profile);if(f.bounds.x!==-32||f.bounds.y!==-32||f.bounds.width!==64||f.bounds.height!==64||![1,2,3].includes(floor)||w?.binding?.bindingId!==profile.source.bindingId||w.binding.sourceRef!==profile.source.resourceRef||raw?.type!=='tile-map'||raw.value.data.length!==4096||w.executed.nodeOrder.join(',')!=='maze')fail('finite genuine runtime PL45 witness required');
 const tiles=Uint8Array.from(raw.value.data),sourceTopology=readCircuitRaw(tiles,raw.value.maze),free=Uint8Array.from(all(),i=>Number(writable(f,o,i))),readonly=all().filter(i=>!free[i]).map(i=>[i,...channels.map(k=>f[k][i])]),nativeRoad=all().filter(i=>f.protectedRouteMask[i]&&open(f,i));
 if(nativeRoad.length<20||o.view.landmassSnapshot.value.kind!=='supercontinent')fail('real G33 native arterial road/plinth missing');
 const p=palette(f),board=p.floorAsset('core:floor-circuit-grid'),trace=p.floorAsset('core:floor-packet-lane'),socket=p.floorAsset('core:floor-neon-grid'),wall=wallBinding(f),owners=biomeOwners(f,['switching-yard','archive-bank','invalid-page']);
 const busDist=new Int16Array(4096).fill(-1),q=nativeRoad.slice();for(const i of q)busDist[i]=0;for(let h=0;h<q.length;h++)for(const j of adj(q[h]))if(busDist[j]<0){busDist[j]=busDist[q[h]]+1;q.push(j);}
 const freeCells=all().filter(i=>free[i]);
 // Plate addresses are a G33 world-origin twelve-cell grid; proximity to the
 // true arterial bus and source rows determines resident computational zones.
 const coordinate=i=>busDist[i]+field(i%64,i>>6,seed^190211,12)*12,rank=freeCells.slice().sort((a,b)=>coordinate(a)-coordinate(b)||a-b),lo=coordinate(rank[Math.floor(rank.length*.31)]),hi=coordinate(rank[Math.floor(rank.length*.67)]),kind=i=>coordinate(i)<lo?'switching-yard':coordinate(i)>hi?'invalid-page':'archive-bank';
 for(const i of freeCells){paint(f,i,tiles[i]?trace:board,tiles[i]?0:wall);f.biomeMap[i]=owners[kind(i)];}
 // Open only actual wall0 separators. A corridor connection needs two real
 // opposite Raw passage cells; coherent board plate selection governs density.
 const addressLoads=new Map(),busLoaded=(i)=>{const x=i%64,y=i>>6;let admitted=false;
  for(const vertical of[true,false]){const axis=vertical?x:y,along=vertical?y:x;if((axis-32)%12!==0)continue;const start=Math.floor((along-32)/12)*12+32,key=`${vertical?'v':'h'}:${axis}:${start}`;let pins=addressLoads.get(key);if(pins===undefined){pins=0;for(let n=Math.max(0,start);n<Math.min(64,start+12);n++)pins+=tiles[vertical?n*64+axis:axis*64+n];addressLoads.set(key,pins);}if(pins>=2)admitted=true;}return admitted;};
 const addressBuses=freeCells.filter(busLoaded);for(const i of addressBuses)paint(f,i,socket);
 const addressSet=new Set(addressBuses),opened=[],jumpers=[],courts=[];
 for(const i of freeCells){if(tiles[i]||addressSet.has(i))continue;const x=i%64,y=i>>6,opposite=(x>0&&x<63&&tiles[i-1]&&tiles[i+1])||(y>0&&y<63&&tiles[i-64]&&tiles[i+64]);const plate=hash(Math.floor((x-32)/12),Math.floor((y-32)/12),seed^190223);
  const jumper=floor>=2&&opposite&&hash(i,190227,seed)<(floor===2?.11:.23)&&plate>.18;
  const court=floor===3&&field(x,y,seed^190229,9)>.64&&adj(i).some(j=>tiles[j]);
  if(jumper||court){paint(f,i,socket);opened.push(i);if(jumper)jumpers.push(i);else courts.push(i);}
 }
 let physical=mask(f);const seen=new Uint8Array(4096);let largest=[];for(const i of all())if(physical[i]&&!seen[i]){const r=circuitSearch(physical,i).reached;for(const j of r)seen[j]=1;if(r.length>largest.length)largest=r;}const inMain=new Set(largest);
 const centres=freeCells.filter(i=>(i%64)%2===1&&(i>>6)%2===1&&tiles[i]&&inMain.has(i)&&around(i).every(j=>free[j]));
 const degree=i=>adj(i).filter(j=>tiles[j]).length,leaves=centres.filter(i=>degree(i)===1),candidates=(leaves.length>=2?leaves:centres).slice().sort((a,b)=>hash(a,190233,seed)-hash(b,190233,seed));
 let destinationIndex,spawnIndex,best=-1;
 for(const target of candidates.slice(0,24)){const d=circuitSearch(physical,target).distance;for(const entry of centres)if(Math.abs(entry%64-target%64)+Math.abs((entry>>6)-(target>>6))>=40&&d[entry]>best){best=d[entry];destinationIndex=target;spawnIndex=entry;}}
 if(best<48)fail('no distant source-supported repair socket '+JSON.stringify({centres:centres.length,leaves:leaves.length,best,main:largest.length}));
 const padCells=[...new Set([spawnIndex,destinationIndex].flatMap(i=>around(i)))];for(const i of padCells)paint(f,i,socket);physical=mask(f);
 const d=circuitSearch(physical,spawnIndex).distance;if(d[destinationIndex]<36)fail('service pads collapsed traversal distance');
 const details=[],bits=p.decor('data-sheet'),packets=p.decor('data-packets');for(const i of freeCells)if(open(f,i)&&!padCells.includes(i)&&hash(i,190237,seed)<.025&&adj(i).some(j=>f.wallMask[j])){f.decorationMap[i]=kind(i)==='invalid-page'?bits:packets;details.push(i);}for(const i of padCells)f.decorationMap[i]=0;
 const bodyWalls=freeCells.filter(i=>f.wallMask[i]),sourcePassages=freeCells.filter(i=>tiles[i]&&open(f,i)),r={schemaVersion:profile.schemaVersion,world:'W02',floor,chapter:profile.chapters[floor-1],spawnIndex,destinationIndex,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices:{[profile.destinationLandmarkId]:destinationIndex},sourceSha256:digest(profile.source),rawSource:{pipelineId:'PL45',bindingId:w.binding.bindingId,resourceRef:w.binding.sourceRef,sourceSeed:w.sourceSeed,outputHash:rawHash(raw),rawBounds:raw.value.bounds,nodeOrder:w.executed.nodeOrder,work:w.executed.budget.usage,maze:structuredClone(raw.value.maze)},mazeRows:rows(tiles),sourceTopology,readonly,readonlyFields:channels,free:Array.from(free),landMask:Array.from(o.landMask),nativeRoad,addressBuses,addressLoads:[...addressLoads.entries()],bodyWalls,sourcePassages,opened,jumpers,courts,padCells,details,sourceLeaf:degree(destinationIndex),projectionSeed:seed,coordinateThresholds:[lo,hi],busDistances:Array.from(busDist),terrainSeal:terrainFingerprint(f),geography:{kind:o.view.landmassSnapshot.value.kind,landSha256:digest(Array.from(o.view.landmassSnapshot.value.data)),fields:Object.keys(o.view.fields),architecture:o.view.biomeArchitecture.strategy},work:{cells:4096,maxEndpointCandidates:24,maxEndpointCellVisits:24*4096,sourceNodes:1,sourceCells:4096},authority:'Native G33 arterial road, coast and protected cells remain readonly. Twelve-cell world-origin G33 address lines become explicit World-owned maintenance buses, not falsely attributed native K2 roads. Actual PL45 wall0 blocks traversal and passage1 carries traces. Only witnessed actual zero separators form test jumpers/service courts, plus two source-supported entry/repair pads. No synthetic maze or electricity simulation.'};
 f.compatibility={...f.compatibility,digitalContent:r};proofs.set(f,digest(r));return r;
}
export function verifyCircuitContent(f,p,g,l){
 validateCircuitContent(p);const r=f.compatibility?.digitalContent;if(!r||r.world!=='W02'||proofs.get(f)!==digest(r)||r.sourceSha256!==digest(p.source)||r.terrainSeal!==terrainFingerprint(f)||g?.status!=='POSTWRITE_VERIFIED'||g.finalMapSHA!==k1FinalMapSHA(f)||g.spawn.y*64+g.spawn.x!==r.spawnIndex||g.target.y*64+g.target.x!==r.destinationIndex)fail('actual parent/source/final Goal seal differs');
 const tiles=Uint8Array.from(r.mazeRows.join(''),Number),topology=readCircuitRaw(tiles,r.rawSource.maze),raw={type:'tile-map',value:{bounds:r.rawSource.rawBounds,width:64,height:64,data:tiles}};
 if(rawHash(raw)!==r.rawSource.outputHash||r.rawSource.bindingId!==p.source.bindingId||r.rawSource.resourceRef!==p.source.resourceRef||r.rawSource.nodeOrder.join(',')!=='maze')fail('runtime PL45 original raster differs');
 for(const row of r.readonly)for(let k=0;k<channels.length;k++)if(f[channels[k]][row[0]]!==row[k+1])fail('native G33 readonly cell changed');
 const allowed=new Set([...r.addressBuses,...r.opened,...r.padCells]);for(let i=0;i<4096;i++)if(r.free[i]){if(tiles[i]&&!open(f,i))fail('actual Eller trace blocked');if(!tiles[i]&&!allowed.has(i)&&(!f.wallMask[i]||f.wallBindings[f.wallMaterialMap[i]]?.asset!=='core:wall-server-array'))fail('actual Eller wall contribution erased');}
 for(const i of r.opened)if(tiles[i]||!r.free[i]||!open(f,i))fail('service opening not supported by true wall0');
 if(r.addressBuses.some(i=>!r.free[i]||((i%64-32)%12!==0&&((i>>6)-32)%12!==0)||!open(f,i)))fail('world-origin G33 address bus changed');
 if(r.nativeRoad.some(i=>!f.protectedRouteMask[i]||!open(f,i)))fail('real G33 arterial bus erased');
 const d=circuitSearch(mask(f),r.spawnIndex).distance,counts={};for(let i=0;i<4096;i++)if(d[i]>=0)counts[f.biomeMap[i]]=(counts[f.biomeMap[i]]??0)+1;const total=Object.values(counts).reduce((a,b)=>a+b,0),shares=Object.fromEntries(Object.entries(counts).map(([k,v])=>[k,v/total]));
 const marker=l?.landmarks?.find(x=>x.id===p.destinationLandmarkId);if(!marker?.reachable||f.objectBindings[f.objectMap[r.destinationIndex]]?.asset!==p.landmarkAsset||!tiles[r.destinationIndex]||d[r.destinationIndex]<35||Object.values(shares).filter(v=>v>=.03).length<3||r.bodyWalls.length<100||r.sourcePassages.length<100)fail('real repair socket/traces/three substantial Biomes missing '+JSON.stringify({distance:d[r.destinationIndex],shares,walls:r.bodyWalls.length}));
 return{status:'POSTWRITE_VERIFIED',world:'W02',floor:r.floor,chapter:r.chapter,terrainSeal:r.terrainSeal,finalMapSha256:g.finalMapSHA,sourceSha256:r.sourceSha256,rawSource:r.rawSource,sourceTopology:topology,sourceWallCells:r.bodyWalls.length,sourcePassageCells:r.sourcePassages.length,openedCells:r.opened.length,jumperCells:r.jumpers.length,serviceCourtCells:r.courts.length,sourceLeafDegree:r.sourceLeaf,nativeArterialCells:r.nativeRoad.length,addressBusCells:r.addressBuses.length,activeAddressSegments:r.addressLoads.filter(([,pins])=>pins>=2).length,readonlyCells:r.readonly.length,biomeCount:Object.keys(counts).length,biomeShares:shares,details:r.details.length,geography:r.geography,work:r.work,places:[{id:p.destinationLandmarkId,index:r.destinationIndex,asset:p.landmarkAsset,distance:d[r.destinationIndex]}],runtimeEllerExecuted:true};
}
