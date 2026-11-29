// World-owned projection of genuine PL11 onto the complete formal G28 carrier.
// This module has no World01 branch, shared RNG, terrain repair or fake Raw data.
import {normalizeBinding} from '../core-visuals/bindings.js';
import {CORE_VISUAL_LIBRARY} from '../core-visuals/catalog.js';
import {canonicalMMESerialize,mmeSha256Hex} from './mme-contract.js';
import {k1FinalMapSHA} from './mme-k1-execution.js';
import {palette,paint,hash,field,writable,open,biomeOwners,distances,terrainFingerprint} from './mme-nature-fields.js';
const digest=v=>mmeSha256Hex(canonicalMMESerialize(v)),plain=v=>JSON.parse(JSON.stringify(v,(k,x)=>ArrayBuffer.isView(x)?Array.from(x):x));
const fail=m=>{const e=Error(m);e.code='E_HISTORY_CONTENT';throw e;};
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const ns=i=>[i%64?i-1:-1,i%64<63?i+1:-1,i>=64?i-64:-1,i<4032?i+64:-1].filter(j=>j>=0);
const area=(i,r)=>{const out=[];for(let y=Math.max(0,(i>>6)-r);y<=Math.min(63,(i>>6)+r);y++)for(let x=Math.max(0,i%64-r);x<=Math.min(63,i%64+r);x++)out.push(y*64+x);return out;};
const md=(i,j)=>Math.abs(i%64-j%64)+Math.abs((i>>6)-(j>>6));
const mat=(f,i)=>f.floorBindings[f.floorMaterialMap[i]]?.material;
export function validateWalledFarmland(p,id=null){
 if(!exact(p,['schemaVersion','world','chapters','destinationLandmarkId','landmarkAsset','places','source'])||p.schemaVersion!=='t07-history-content-v1'||p.world!=='W02'||id&&id!=='mme-07-02')fail('T07 W02 identity/schema differs');
 if(!Array.isArray(p.chapters)||p.chapters.length!==3||p.chapters.some(c=>typeof c!=='string'||!c||c.length>80))fail('W02 three bounded chapters required');
 if(p.destinationLandmarkId!=='inner-court'||p.landmarkAsset!=='core:obstacle-standing-stone'||p.places?.map(x=>x.id).join(',')!=='outer-gate,inner-court,field-yard')fail('W02 physical gate/court/field places differ');
 for(const a of p.places)if(!exact(a,['id','nameJa','asset'])||typeof a.nameJa!=='string'||!a.nameJa||CORE_VISUAL_LIBRARY.asset(a.asset)?.kind!=='object')fail('W02 actual place asset required');
 const s=p.source;if(!exact(s,['pipelineId','file','fileSha256','bindingId','resourceRef','projectionRevision'])||s.pipelineId!=='PL11'||s.file!=='authoring/mme/pipelines/pipeline-library.v1.json'||!(/^[a-f0-9]{64}$/).test(s.fileSha256)||s.bindingId!=='w02-use-partitions'||s.resourceRef!=='mega-mega-expansion-t07:pl11-walled-farmland'||s.projectionRevision!=='pl11-enclosed-farmland-v1')fail('W02 genuine PL11 source declaration required');
 return p;
}
function corridorRaster(map,bounds){const mask=new Uint8Array(4096);for(const e of map.corridorEdges)for(let n=1;n<e.points.length;n++){const a=e.points[n-1],b=e.points[n],steps=Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y));for(let k=0;k<=steps;k++){const x=a.x+Math.sign(b.x-a.x)*k-bounds.x,y=a.y+Math.sign(b.y-a.y)*k-bounds.y;for(let dy=0;dy<=1;dy++)for(let dx=0;dx<=1;dx++)if(x+dx>=0&&x+dx<64&&y+dy>=0&&y+dy<64)mask[(y+dy)*64+x+dx]=1;}}return mask;}
function canBlock(f,i){const a=ns(i).filter(j=>open(f,j)),domain=new Set(area(i,2)),q=a.slice(0,1),seen=new Set(q);for(let h=0;h<q.length;h++)for(const j of ns(q[h]))if(j!==i&&domain.has(j)&&open(f,j)&&!seen.has(j)){seen.add(j);q.push(j);}return a.every(j=>seen.has(j));}
// All crossing apertures are explicit. Sealing these apertures in the reader
// must disconnect the nested domains; masonry cannot be substituted by labels.
function enclosure(f,o,domain,corridor,rawFloor,salt,wall,ground){
 const boundary=[];for(let i=0;i<4096;i++)if(domain[i]&&open(f,i)&&ns(i).some(j=>!domain[j]&&open(f,j)))boundary.push(i);
 const forced=boundary.filter(i=>!writable(f,o,i));
 const primary=boundary.filter(i=>corridor[i]),eligible=primary.length?primary:boundary.filter(i=>rawFloor[i]);
 eligible.sort((a,b)=>hash(a,salt,o.seed)-hash(b,salt,o.seed));
 const selected=[];for(const i of eligible)if(selected.every(j=>md(i,j)>8)){selected.push(i);if(selected.length>=2+Math.floor(hash(salt,9,o.seed)*2))break;}
 if(!selected.length)fail('W02 no actual PL11 floor crossing for enclosure');
 const gateSet=new Set(forced);for(const i of selected)for(const j of boundary)if(md(i,j)<=1)gateSet.add(j);
 const wallCells=[];for(const i of boundary)if(!gateSet.has(i)){paint(f,i,ground,wall);wallCells.push(i);}
 return {boundary,gateCells:[...gateSet],selectedSourceGates:selected,sourceGateKinds:selected.map(i=>corridor[i]?'corridor':'room-floor'),wallCells};
}
export function produceWalledFarmland(f,o){
 validateWalledFarmland(o.profile);const {profile,seed:s,floor}=o,w=o.typedSource,outputs=w?.executed?.outputs,rooms=outputs?.rooms,map=outputs?.map;
 if(f.bounds.width!==64||f.bounds.height!==64||![1,2,3].includes(floor)||w?.binding?.bindingId!==profile.source.bindingId||w.binding.sourceRef!==profile.source.resourceRef||w.binding.executionContract?.purpose!=='preserve-raw'||Object.keys(w.binding.scope).length||w.executed.mode!=='raw'||w.executed.nodeOrder.join(',')!=='bsp,corridor'||rooms?.type!=='room-set'||rooms.value.algorithm!=='weighted-bsp'||map?.type!=='tile-map'||map.value.algorithmVersion!=='room-corridor-v2'||map.value.corridorWidth!==2||map.value.corridorOffsets.lower!==0||map.value.corridorOffsets.upper!==1||map.value.data.length!==4096)fail('W02 actual weighted-BSP and exact-width-2 room-corridor-v2 required');
 const p=palette(f),grass=p.ground('surface-grass'),soil=p.ground('surface-dirt'),trail=p.ground('surface-trail'),road=p.ground('surface-gravel'),court=p.ground('surface-polished-stone'),wood=p.ground('surface-wood-floor'),wall=p.wall(floor===1?'wall-wood':'wall-stone'),granaryWall=p.wall(floor===3?'wall-brick':'wall-wood'),decor=['grass-tuft','tall-grass','potted-herb','leaf-litter','hanging-lantern'].map(p.decor),owners=biomeOwners(f,['field-margin','courtyard','abandoned-yard']);
 const cells=Array.from({length:4096},(_,i)=>i).filter(i=>writable(f,o,i));for(const i of cells)paint(f,i,grass);
 const corridor=corridorRaster(map.value,f.bounds),membership=new Uint8Array(4096),quarters=rooms.value.items.map((r,n)=>{const b={...r.bounds,x:r.bounds.x-f.bounds.x,y:r.bounds.y-f.bounds.y};for(let y=b.y;y<b.y+b.height;y++)for(let x=b.x;x<b.x+b.width;x++)if(x>=0&&x<64&&y>=0&&y<64)membership[y*64+x]=n+1;return {id:r.id,bounds:b,center:r.center};});
 const candidates=cells.filter(i=>area(i,2).every(j=>writable(f,o,j))&&corridor[i]);
 if(!candidates.length)fail('W02 no safe civic precinct on real G28');
 // A genuine weighted room selects the district. Distances are measured on
 // the real annulus with its inherited ridge doors, never through the lake.
 const ranked=quarters.slice().sort((a,b)=>hash(a.center.x,a.center.y,s)-hash(b.center.x,b.center.y,s));
 const chosen=ranked[0],roomCenter=(chosen.center.y-f.bounds.y)*64+chosen.center.x-f.bounds.x;
 const innerCenter=candidates.slice().sort((a,b)=>md(a,roomCenter)-md(b,roomCenter)||a-b)[0],di=distances(f,innerCenter);
 const outerCenter=candidates.filter(i=>di[i]>=7&&di[i]<=12).sort((a,b)=>hash(a,1203,s)-hash(b,1203,s))[0]??innerCenter,doo=distances(f,outerCenter);
 const outerRadius=35+Math.floor(hash(1,1204,s)*10),innerRadius=9+Math.floor(hash(2,1204,s)*4)+(floor===2?1:0);
 const outer=Array.from(doo,d=>Number(d>=0&&d<=outerRadius)),inner=Array.from(di,(d,i)=>Number(d>=0&&d<=innerRadius&&doo[i]<=outerRadius-4));
 const reservedCourt=area(innerCenter,2);for(const i of reservedCourt)if(!inner[i])fail('W02 civic square outside inner curtilage');
 const fields=[],plots=quarters.map((q,n)=>{const axis=q.bounds.width>=q.bounds.height?'horizontal':'vertical',active=hash(n,1205,s)>(floor===3?.42:.12),phase=Math.floor(hash(n,floor+1206,s)*4);return {...q,axis,active,phase,cells:[]};});
 for(const i of cells){const q=plots[membership[i]-1],inside=inner[i],farm=outer[i]&&!inside;let ground=inside?court:farm?grass:grass;
  if(farm&&q){q.cells.push(i);const row=q.axis==='horizontal'?(i>>6)-q.bounds.y:i%64-q.bounds.x;if(q.active&&(row+q.phase)%4<2){ground=soil;fields.push(i);}}
  if(corridor[i])ground=inside?court:road;else if(!membership[i]&&!inside)ground=trail;
  paint(f,i,ground);f.biomeMap[i]=owners[inside?'courtyard':farm?'field-margin':'abandoned-yard'];
  if(farm&&ground===soil&&hash(i,1208,s)<(floor===1?.22:floor===2?.68:.09))f.decorationMap[i]=decor[floor===2?1:0];else if(!outer[i]&&hash(i,1209,s)<.10&&field(i%64,i>>6,s,11)>.3)f.decorationMap[i]=decor[3];
 }
 for(const i of reservedCourt)paint(f,i,court);
 const outerWall=enclosure(f,o,outer,corridor,map.value.data,1211,wall,road),innerWall=enclosure(f,o,inner,corridor,map.value.data,1212,wall,court);
 const d=distances(f,innerCenter),safe=cells.filter(i=>open(f,i)&&d[i]>=0&&ns(i).every(j=>open(f,j)));
 const spawn=safe.filter(i=>!outer[i]&&d[i]>=25).sort((a,b)=>d[b]-d[a]||hash(a,1213,s)-hash(b,1213,s))[0];
 const gate=safe.filter(i=>outer[i]&&!inner[i]&&outerWall.selectedSourceGates.some(j=>md(i,j)<=4)).sort((a,b)=>Math.min(...outerWall.selectedSourceGates.map(j=>md(a,j)))-Math.min(...outerWall.selectedSourceGates.map(j=>md(b,j)))||a-b)[0];
 const yard=safe.filter(i=>outer[i]&&!inner[i]&&md(i,gate)>=8&&area(i,3).filter(j=>open(f,j)&&mat(f,j)==='surface-dirt').length>=3).sort((a,b)=>hash(a,1214,s)-hash(b,1214,s))[0];
 if([spawn,gate,yard].some(i=>i===undefined)||outerWall.wallCells.length<8||innerWall.wallCells.length<8||fields.length<24)fail('W02 real outside/gate/farm/inner context missing '+JSON.stringify({spawn,gate,yard,outerWalls:outerWall.wallCells.length,innerWalls:innerWall.wallCells.length,fields:fields.length}));
 const landmarks={'outer-gate':gate,'inner-court':innerCenter,'field-yard':yard},reserved=new Set([spawn,...reservedCourt,...Object.values(landmarks)]),furniture=[],granaries=[];
 const object=id=>{const v=normalizeBinding('object',{asset:id,collision:'blocking'});let n=f.objectBindings.findIndex((x,n)=>n&&JSON.stringify(x)===JSON.stringify(v));if(n<0){if(!f.objectBindings.length)f.objectBindings.push(null);n=f.objectBindings.length;f.objectBindings.push(v);}return n;};
 const barrel=object('core:obstacle-barrel-stack'),tree=object('core:obstacle-broadleaf-tree');
 // Optional grain stores adopt actual room edges inside the civic curtilage;
 // rejected/absent rooms remain yards. No fixed building or furnishing count.
 for(const [n,q]of plots.entries())if(hash(n,1215,s)<(floor===1?.23:floor===2?.65:.45)){
  const b=q.bounds,wallCells=[];for(const i of q.cells)void i;
  for(const i of cells)if(open(f,i)&&inner[i]&&membership[i]===n+1&&!corridor[i]&&!reservedCourt.includes(i)&&((i%64===b.x||i%64===b.x+b.width-1)||(i>>6)===b.y||(i>>6)===b.y+b.height-1)&&!area(i,2).some(j=>reserved.has(j))&&canBlock(f,i)){paint(f,i,wood,granaryWall);wallCells.push(i);}if(wallCells.length)granaries.push({roomId:q.id,wallCells});
 }
 for(const i of cells){if(!open(f,i)||[...reserved].some(j=>md(i,j)<3)||corridor[i]||!canBlock(f,i))continue;const a=hash(i,1216,s);if(outer[i]&&!inner[i]&&mat(f,i)!=='surface-dirt'&&a<.012||!outer[i]&&field(i%64,i>>6,s,10)>.55&&a<.018){const id=outer[i]?barrel:tree;f.objectMap[i]=id;f.objectCollisionMask[i]=1;furniture.push({index:i,asset:f.objectBindings[id].asset});}}
 for(const i of reserved)f.decorationMap[i]=0;
 const sc={schemaVersion:'t07-pl11-enclosed-farmland-v1',chosenRoomId:chosen.id,quarters,plots,innerCenter,outerCenter,innerRadius,outerRadius,innerDomain:inner,outerDomain:outer,outerWall,innerWall,corridorMask:Array.from(corridor),fields,reservedCourt,granaries};
 f.compatibility={...f.compatibility,historyContent:{schemaVersion:profile.schemaVersion,world:'W02',floor,chapter:profile.chapters[floor-1],spawnIndex:spawn,destinationIndex:innerCenter,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices:landmarks,terrainSeal:terrainFingerprint(f),sourceSha256:digest(profile.source),rawSource:{pipelineId:'PL11',bindingId:w.binding.bindingId,resourceRef:w.binding.sourceRef,sourceSeed:w.sourceSeed,nodeOrder:w.executed.nodeOrder,trace:w.executed.trace,work:w.executed.budget.usage,outputsSha256:digest(plain(outputs))},rawOutputs:plain(outputs),farmlandSidecar:sc,farmlandSidecarHash:digest(sc),furniture,semantics:'Complete formal G28 annulus/ridge/shore K2 preserved. Actual PL11 room/corridor source drives offset geodesic curtilages, real gate apertures and cultivated room-oriented strips. No fixed visit order.'}};
 return f.compatibility.historyContent;
}
function verifyEnclosure(f,domain,r,sourceCorridor,rawFloor){
 if(r.wallCells.length<8||!r.selectedSourceGates.length||r.selectedSourceGates.some((i,n)=>!rawFloor[i]||r.sourceGateKinds[n]!== (sourceCorridor[i]?'corridor':'room-floor')||!r.gateCells.includes(i)||!open(f,i)))fail('W02 real source gates absent');
 for(const i of r.wallCells)if(!f.wallMask[i]||!['wall-stone','wall-wood'].includes(f.wallBindings[f.wallMaterialMap[i]]?.material))fail('W02 physical enclosure wall lost');
 const gates=new Set(r.gateCells);for(const i of r.boundary)if(open(f,i)&&ns(i).some(j=>!domain[j]&&open(f,j))&&!gates.has(i))fail('W02 unrecorded enclosure breach');
 // An independent actual collision flood with every declared gate sealed.
 const start=domain.findIndex((v,i)=>v&&open(f,i)&&!gates.has(i)),seen=new Set([start]),q=[start];for(let h=0;h<q.length;h++)for(const j of ns(q[h]))if(open(f,j)&&!gates.has(j)&&!seen.has(j)){seen.add(j);q.push(j);}
 if(start<0||q.some(i=>!domain[i]))fail('W02 enclosure does not enclose actual space');
 return {wallCells:r.wallCells.length,gateCells:r.gateCells.length,sourceGates:r.selectedSourceGates.length,corridorGates:r.sourceGateKinds.filter(k=>k==='corridor').length,roomFloorGates:r.sourceGateKinds.filter(k=>k==='room-floor').length,sealedReachable:q.length,sealedEscapes:0};
}
export function verifyWalledFarmland(f,p,g,l){
 const r=f.compatibility?.historyContent,sc=r?.farmlandSidecar;
 if(!r||r.world!=='W02'||r.terrainSeal!==terrainFingerprint(f)||r.sourceSha256!==digest(p.source)||g?.status!=='POSTWRITE_VERIFIED'||g.finalMapSHA!==k1FinalMapSHA(f)||g.spawn.y*64+g.spawn.x!==r.spawnIndex||g.target.y*64+g.target.x!==r.destinationIndex)fail('W02 terrain/objective/source/final seal differs');
 if(!sc||digest(sc)!==r.farmlandSidecarHash||digest(r.rawOutputs)!==r.rawSource.outputsSha256||r.rawSource.nodeOrder.join(',')!=='bsp,corridor'||r.rawOutputs.rooms.value.algorithm!=='weighted-bsp'||r.rawOutputs.map.value.algorithmVersion!=='room-corridor-v2')fail('W02 genuine PL11 sidecar changed');
 const expected=corridorRaster(r.rawOutputs.map.value,f.bounds);if(expected.some((v,i)=>v!==sc.corridorMask[i]||v&&!r.rawOutputs.map.value.data[i]))fail('W02 corridor detached or double-widened');
 for(const q of sc.quarters){const raw=r.rawOutputs.rooms.value.items.find(x=>x.id===q.id);if(!raw||q.bounds.x!==raw.bounds.x-f.bounds.x||q.bounds.y!==raw.bounds.y-f.bounds.y||q.bounds.width!==raw.bounds.width||q.bounds.height!==raw.bounds.height)fail('W02 fields detached from weighted BSP');}
 const outer=verifyEnclosure(f,sc.outerDomain,sc.outerWall,expected,r.rawOutputs.map.value.data),inner=verifyEnclosure(f,sc.innerDomain,sc.innerWall,expected,r.rawOutputs.map.value.data),d=distances(f,r.spawnIndex),biomes=new Map(),grounds={};let projectedCorridor=0;
 for(let i=0;i<4096;i++)if(open(f,i)){const m=mat(f,i);grounds[m]=(grounds[m]||0)+1;biomes.set(f.biomeMap[i],(biomes.get(f.biomeMap[i])||0)+1);if(expected[i]&&['surface-gravel','surface-polished-stone'].includes(m))projectedCorridor++;}
 const total=[...biomes.values()].reduce((a,b)=>a+b,0),shares=Object.fromEntries([...biomes].map(([id,n])=>[id,n/total]));if(biomes.size<3||[...biomes.values()].some(n=>n/total<.03)||sc.fields.filter(i=>mat(f,i)==='surface-dirt'&&open(f,i)).length<24||projectedCorridor<8||sc.innerDomain.some((v,i)=>v&&!sc.outerDomain[i]))fail('W02 substantial agricultural/nested Biomes missing '+JSON.stringify(shares));
 for(const i of sc.reservedCourt)if(!open(f,i)||mat(f,i)!=='surface-polished-stone')fail('W02 actual civic square missing');
 for(const a of r.furniture)if(f.objectBindings[f.objectMap[a.index]]?.asset!==a.asset||!f.objectCollisionMask[a.index])fail('W02 actual furniture lost');
 const places=p.places.map(a=>{const i=r.landmarkIndices[a.id],rec=l?.landmarks?.find(x=>x.id===a.id),farm=area(i,3).filter(j=>open(f,j)&&mat(f,j)==='surface-dirt').length;if(d[i]<0||!open(f,i)||f.objectBindings[f.objectMap[i]]?.asset!==a.asset||!rec?.reachable||a.id==='inner-court'&&!sc.innerDomain[i]||a.id==='field-yard'&&(sc.innerDomain[i]||!sc.outerDomain[i]||farm<3)||a.id==='outer-gate'&&!sc.outerWall.selectedSourceGates.some(j=>md(i,j)<=4))fail('W02 required physical place detached: '+a.id);return {...a,index:i,distance:d[i],fieldFloorNearby:farm};});
 if(sc.outerDomain[r.spawnIndex]||!sc.innerDomain[r.destinationIndex])fail('W02 outside/inner journey collapsed');
 return {status:'POSTWRITE_VERIFIED',world:'W02',floor:r.floor,chapter:r.chapter,terrainSeal:r.terrainSeal,sourceSha256:r.sourceSha256,rawSource:r.rawSource,farmlandSidecarHash:r.farmlandSidecarHash,biomeCount:biomes.size,biomeShares:shares,grounds,places,outerEnclosure:outer,innerEnclosure:inner,quarterCount:sc.quarters.length,fieldCells:grounds['surface-dirt'],projectedCorridor,publicCourtCells:sc.reservedCourt.length,granaryCount:sc.granaries.length,furnitureCount:r.furniture.length,finalMapSha256:g.finalMapSHA};
}
