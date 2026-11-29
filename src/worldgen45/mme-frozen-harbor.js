import {canonicalMMESerialize,mmeSha256Hex} from './mme-contract.js';
import {k1FinalMapSHA} from './mme-k1-execution.js';
import {normalizeBinding} from '../core-visuals/bindings.js';
import {CORE_VISUAL_LIBRARY} from '../core-visuals/catalog.js';
import {validateBayRaw,validateBayGeography} from './mme-bay-underpass.js';
import {palette,paint,hash,field,writable,open,biomeOwners,terrainFingerprint} from './mme-nature-fields.js';
export const harborDigest=v=>mmeSha256Hex(canonicalMMESerialize(JSON.parse(JSON.stringify(v,(_,x)=>ArrayBuffer.isView(x)?Array.from(x):x))));
const fail=m=>{const e=Error('T16 frozen harbor: '+m);e.code='E_DECAY_CONTENT';throw e;};
const exact=(o,ks)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===ks.length&&ks.every(k=>Object.hasOwn(o,k));
export function validateFrozenHarbor(p,id=null){
 if(!exact(p,['schemaVersion','world','chapters','destinationLandmarkId','landmarkAsset','places','source'])||p.schemaVersion!=='t16-decay-content-v1'||p.world!=='W04'||id&&id!=='mme-16-04'||p.chapters?.length!==3||p.chapters.some(s=>typeof s!=='string'||!s||s.length>80)||p.destinationLandmarkId!=='stranded-cargo-depot'||p.landmarkAsset!=='core:obstacle-cargo-crate'||p.places?.length!==1||!exact(p.places[0],['id','nameJa','asset'])||p.places[0].id!==p.destinationLandmarkId||p.places[0].asset!==p.landmarkAsset||!p.places[0].nameJa)fail('closed W04 identity differs');
 const s=p.source;if(!exact(s,['pipelineId','file','fileSha256','bindingId','resourceRef','projectionRevision'])||s.pipelineId!=='PL19'||s.file!=='authoring/mme/pipelines/pipeline-library.v1.json'||s.fileSha256!=='a53146167f22e43f02cbaec630f5a0c6d9314f10cb944473a8bd1231817bfc4c'||s.bindingId!=='w04-harbor-links'||s.resourceRef!=='mega-mega-expansion-t16:pl19-frozen-harbor-links'||s.projectionRevision!=='pl19-frozen-harbor-v5')fail('genuine runtime PL19 source differs');return p;
}
const seals=new WeakMap(),all=()=>Array.from({length:4096},(_,i)=>i);
export const harborNeighbors=i=>[i%64?i-1:-1,i%64<63?i+1:-1,i>=64?i-64:-1,i<4032?i+64:-1].filter(j=>j>=0);
export function harborArea(i,r=4){const a=[];for(let y=Math.max(0,(i>>6)-r);y<=Math.min(63,(i>>6)+r);y++)for(let x=Math.max(0,i%64-r);x<=Math.min(63,i%64+r);x++)a.push(y*64+x);return a;}
const ground=(f,i)=>f.floorBindings[f.floorMaterialMap[i]]?.material;
export function readHarborSource(outputs){try{return validateBayRaw(outputs);}catch(e){fail('original PL19 endpoints: '+e.message);}}
// This is a shortest-path reader, not a route carver. It can read either the
// original collision snapshot or the final physical map.
export function harborSearch(mask,start,end=null,work=null){
 const d=new Int16Array(4096).fill(-1),parent=new Int16Array(4096).fill(-1),q=[];
 if(work)work.globalSearches=(work.globalSearches??0)+1;if(!mask[start])return{distance:d,path:[],reached:q};d[start]=0;q.push(start);
 for(let h=0;h<q.length;h++){if(work)work.globalVisits++;const i=q[h];if(i===end)break;for(const j of harborNeighbors(i))if(mask[j]&&d[j]<0){d[j]=d[i]+1;parent[j]=i;q.push(j);}}
 const path=[];if(end!==null&&d[end]>=0){for(let i=end;i>=0;i=parent[i])path.push(i);path.reverse();}return{distance:d,path,reached:q};
}
const openMask=f=>Uint8Array.from(all(),i=>Number(open(f,i)));
// Causal reader: all other ice, cargo and warehouse collision stays in place.
// Only the named curtain is reopened in this counterfactual collision grid.
export function harborRuptureEffect(mask,breach,work=null){
 const counterfactual=Uint8Array.from(mask);for(const i of breach.cells)counterfactual[i]=1;
 const before=harborSearch(counterfactual,breach.from,breach.to,work),after=harborSearch(mask,breach.from,breach.to,work);
 return{beforeDistance:before.distance[breach.to],beforePath:before.path,afterDistance:after.distance[breach.to],afterPath:after.path,extra:after.distance[breach.to]-before.distance[breach.to]};
}
function admitMaskClosure(input,cells,work){
 work.globalChecks++;const blocked=new Set(cells),mask=Uint8Array.from(input);for(const i of cells)mask[i]=0;
 const boundary=[...new Set(cells.flatMap(harborNeighbors).filter(i=>!blocked.has(i)&&mask[i]))];if(boundary.length<2)return false;
 const read=harborSearch(mask,boundary[0],null,work);return boundary.every(i=>read.distance[i]>=0);
}
const admitClosure=(f,cells,work)=>admitMaskClosure(openMask(f),cells,work);
export function harborProjection(raw){
 readHarborSource(raw);const bounds=raw.mask.value.bounds,roomOwner=new Int16Array(4096).fill(-1),edgeDistance=new Int16Array(4096).fill(128),queue=[];
 for(const [n,room] of raw.rooms.value.items.entries()){const b=room.bounds;for(let y=b.y;y<b.y+b.height;y++)for(let x=b.x;x<b.x+b.width;x++)roomOwner[(y-bounds.y)*64+x-bounds.x]=n;}
 for(let i=0;i<4096;i++)if(raw.mask.value.data[i]){edgeDistance[i]=0;queue.push(i);}for(let h=0;h<queue.length;h++)for(const j of harborNeighbors(queue[h]))if(edgeDistance[j]>edgeDistance[queue[h]]+1){edgeDistance[j]=edgeDistance[queue[h]]+1;queue.push(j);}
 return{roomOwner,edgeDistance};
}
export function harborGeometry(f,index,receipt){const a=harborArea(index,5),ice=new Set(receipt.breaches.flatMap(b=>b.cells));return{oldLogisticsCells:a.filter(i=>open(f,i)&&receipt.sourceDistance[i]<=2&&ground(f,i)==='surface-concrete').length,pressureIceCells:a.filter(i=>ice.has(i)&&f.wallMask[i]&&f.wallBindings[f.wallMaterialMap[i]]?.material==='wall-ice').length,snowCells:a.filter(i=>open(f,i)&&ground(f,i)==='surface-snow').length,frozenSurfaceCells:a.filter(i=>open(f,i)&&['surface-snow','surface-ice'].includes(ground(f,i))).length,cargoStructures:receipt.props.filter(p=>Math.max(Math.abs(p.index%64-index%64),Math.abs((p.index>>6)-(index>>6)))<=6&&f.objectBindings[f.objectMap[p.index]]?.asset===p.asset).length,coastDistance:receipt.coast[index]};}
function hasHarborContext(f,mask,breaches,props,sourceDistance,free,apron=[]){
 const ice=new Set(breaches.flatMap(b=>b.cells)),painted=new Set(apron),candidates=new Set(props.flatMap(p=>harborArea(p.index,6)));
 for(const i of candidates)if(free[i]&&mask[i]&&harborNeighbors(i).every(j=>mask[j])){let old=0,pressure=0,cold=0;for(const j of harborArea(i,5)){if(ice.has(j))pressure++;if(mask[j]){const material=painted.has(j)?'surface-concrete':ground(f,j);if(sourceDistance[j]<=2&&material==='surface-concrete')old++;if(material==='surface-snow'||material==='surface-ice')cold++;}}if(old>=4&&pressure>=4&&cold>=3)return i;}
 return null;
}
export function produceFrozenHarbor(f,o){
 const{profile,seed,floor,typedSource:w}=o;validateFrozenHarbor(profile);
 if(f.bounds.width!==64||f.bounds.height!==64||![1,2,3].includes(floor)||w?.binding?.bindingId!==profile.source.bindingId||w.binding.sourceRef!==profile.source.resourceRef||w.binding.executionContract?.purpose!=='preserve-raw'||Object.keys(w.binding.scope).length||w.executed.nodeOrder.join(',')!=='wbsp,centroids,gabriel,paths,mask'||w.executed.trace.some(v=>v.mode!=='raw'))fail('genuine bounded preserve-raw PL19 required');
 const raw=JSON.parse(JSON.stringify(w.executed.outputs,(_,v)=>ArrayBuffer.isView(v)?Array.from(v):v));readHarborSource(raw);const geo=validateBayGeography(o.view,o.landMask),projection=harborProjection(raw),bounds=raw.mask.value.bounds;
 if(harborDigest(bounds)!==harborDigest(f.bounds))fail('original PL19 source frame differs');
 const limits={cells:4468,evaluations:53016,iterations:96,nodes:5};if(harborDigest(w.executed.budget.limits)!==harborDigest(limits)||Object.entries(limits).some(([k,v])=>w.executed.budget.usage[k]>v))fail('original finite PL19 work exceeded');
 const work={sourceCells:4096,physicalCells:0,globalChecks:0,globalSearches:0,globalVisits:0,breachCandidates:0,endpointChecks:0,propCandidateCells:0,propChecks:0,propFootprintTests:0,jointContextChecks:0};
 const originalOpen=openMask(f),originalProtectedRoute=Array.from(f.protectedRouteMask),root=originalProtectedRoute.findIndex(Boolean),connected=harborSearch(originalOpen,root,null,work).distance,free=Uint8Array.from(all(),i=>Number(originalOpen[i]&&connected[i]>=0&&writable(f,o,i)));
 const readonlyFields=['floorMask','wallMask','objectCollisionMask','biomeMap','floorMaterialMap','wallMaterialMap','objectMap','decorationMap'],readonly=all().filter(i=>!free[i]).map(i=>[i,...readonlyFields.map(k=>f[k][i])]);
 const p=palette(f),concrete=p.ground('surface-concrete'),snow=p.ground('surface-snow'),ice=p.ground('surface-ice'),warehouse=p.wall('wall-concrete'),pressureIce=p.wall('wall-ice'),label=p.decor('cargo-label'),owners=biomeOwners(f,['old-hardscape','exposed-substrate','waterlogged-margin']);
 const logistics=[],snowCells=[],iceGround=[];
 for(const i of all())if(free[i]){work.physicalCells++;const near=geo.coast[i]<=7,wet=field(i%64,i>>6,seed^16403,12)<.32+(floor-1)*.045,source=!!raw.mask.value.data[i]||(projection.roomOwner[i]>=0&&hash(projection.roomOwner[i],16401,seed)<.12);
  if(source){paint(f,i,concrete);f.biomeMap[i]=owners['old-hardscape'];logistics.push(i);}
  else if(near||wet){paint(f,i,ice);f.biomeMap[i]=owners['waterlogged-margin'];iceGround.push(i);}
  else{paint(f,i,snow);f.biomeMap[i]=owners['exposed-substrate'];snowCells.push(i);}
 }
 const warehouses=[];
 // Real weighted parcels determine the former warehouse mass. The full body
 // is admitted at once with global boundary connectivity, never radius3.
 for(const[n,room]of raw.rooms.value.items.entries()){
  const b=room.bounds;if(b.width<5||b.height<5||hash(n,16405,seed)>.62)continue;const cells=[];
  const inset=1+(floor===3?1:0);for(let y=b.y+inset;y<b.y+b.height-inset;y++)for(let x=b.x+inset;x<b.x+b.width-inset;x++){const i=(y-bounds.y)*64+x-bounds.x;if(free[i]&&projection.edgeDistance[i]>=1)cells.push(i);}
  if(cells.length<12||!admitClosure(f,cells,work))continue;for(const i of cells){paint(f,i,concrete,warehouse);f.biomeMap[i]=owners['old-hardscape'];}warehouses.push({room:n,roomId:room.id,cells});
 }
 const props=[],aprons=[],cargoDiagnostic={footprintRejected:0,apronRejected:0,contextRejected:0,closureRejected:0,causalRejected:0,spatiallyUnrelated:0,footprintAdmissionBudgetExhausted:0,contextBudgetExhausted:0},cargoSourceSites=[];
 for(const i of all()){work.propCandidateCells++;if(free[i]&&projection.roomOwner[i]>=0&&projection.edgeDistance[i]>=1&&projection.edgeDistance[i]<=3&&geo.coast[i]<=10)cargoSourceSites.push(i);}
 cargoSourceSites.sort((a,b)=>hash(a,16419,seed)-hash(b,16419,seed)||a-b);
 function planCargoAt(index,mask,iceBands){
  if(work.propChecks>=64){cargoDiagnostic.footprintAdmissionBudgetExhausted++;return null;}if(work.jointContextChecks>=2048){cargoDiagnostic.contextBudgetExhausted++;return null;}if(!mask[index])return null;
  if(!props.length&&!iceBands.some(b=>b.cells.some(i=>Math.max(Math.abs(i%64-index%64),Math.abs((i>>6)-(index>>6)))<=11))){cargoDiagnostic.spatiallyUnrelated++;return null;}const n=projection.roomOwner[index],room=raw.rooms.value.items[n],reserved=new Set(iceBands.flatMap(b=>[b.from,b.to])),preferCrane=geo.coast[index]<=5&&hash(n,16421,seed)<.35,assets=preferCrane?['core:obstacle-crane-base','core:obstacle-cargo-container']:['core:obstacle-cargo-container'];
  for(const asset of assets){if(work.propChecks>=64){cargoDiagnostic.footprintAdmissionBudgetExhausted++;return null;}if(work.jointContextChecks>=2048){cargoDiagnostic.contextBudgetExhausted++;return null;}work.propFootprintTests++;const cells=CORE_VISUAL_LIBRARY.asset(asset).footprint.map(([x,y])=>index+y*64+x);if(cells.some(i=>i<0||i>=4096||!free[i]||!mask[i]||projection.roomOwner[i]!==n||reserved.has(i))){cargoDiagnostic.footprintRejected++;continue;}
   const apron=harborArea(index,2).filter(i=>free[i]&&mask[i]&&projection.roomOwner[i]===n&&!f.objectMap[i]&&ground(f,i)!=='surface-snow');if(apron.length<9){cargoDiagnostic.apronRejected++;continue;}
   const plan={index,asset,cells,room:n,roomId:room.id,sourceCell:index,sourceDistance:projection.edgeDistance[index],coastDistance:geo.coast[index],apron},test=Uint8Array.from(mask);for(const i of cells)test[i]=0;work.jointContextChecks++;
   if(hasHarborContext(f,test,iceBands,[...props,plan],projection.edgeDistance,free,apron)===null){cargoDiagnostic.contextRejected++;continue;}
   work.propChecks++;if(!admitMaskClosure(mask,cells,work)){cargoDiagnostic.closureRejected++;continue;}if(iceBands.some(b=>harborRuptureEffect(test,b,work).extra<8)){cargoDiagnostic.causalRejected++;continue;}return plan;
  }return null;
 }
 function applyCargo(plan){
  for(const i of plan.apron){paint(f,i,concrete);f.biomeMap[i]=owners['old-hardscape'];}const binding=normalizeBinding('object',{asset:plan.asset,collision:'blocking'});if(!f.objectBindings.length)f.objectBindings.push(null);let slot=f.objectBindings.findIndex((v,i)=>i>0&&harborDigest(v)===harborDigest(binding));if(slot<0){if(f.objectBindings.length>=256)fail('cargo binding cap');slot=f.objectBindings.length;f.objectBindings.push(binding);}f.objectMap[plan.index]=slot;for(const i of plan.cells){f.objectCollisionMask[i]=1;f.decorationMap[i]=0;}const{apron,...prop}=plan;props.push(prop);aprons.push({room:plan.room,anchor:plan.index,cells:apron});
 }
 const baselineOpen=Array.from(openMask(f)),candidates=[];
 for(const[n,path]of raw.paths.value.items.entries()){
  const[a,b]=path.points,dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);if(len<8)continue;
  for(const fraction of [.25,.5,.75]){const x=Math.round(a.x+dx*fraction-bounds.x),y=Math.round(a.y+dy*fraction-bounds.y);if(x<6||x>57||y<6||y>57)continue;candidates.push({path:n,pathId:path.id,x,y,dx,dy,len,fraction,order:hash(n,Math.round(fraction*100)+16407,seed)});}
 }
 candidates.sort((a,b)=>a.order-b.order||a.path-b.path||a.fraction-b.fraction);const breaches=[];
 for(const c of candidates){
  if(breaches.length>=3)break;if(breaches.length&&c.order>.62)continue;work.breachCandidates++;
  const horizontal=Math.abs(c.dx)>=Math.abs(c.dy),radius=8+floor*2+Math.floor(hash(c.path,16409,seed)*3),thickness=1+floor,cells=[];
  for(let along=-radius;along<=radius;along++)for(let across=0;across<thickness;across++){const x=c.x+(horizontal?across:along),y=c.y+(horizontal?along:across),i=y*64+x;if(x>1&&x<62&&y>1&&y<62&&free[i]&&open(f,i))cells.push(i);}
  if(cells.length<16||!cells.some(i=>raw.mask.value.data[i])||breaches.some(b=>b.cells.some(i=>Math.max(Math.abs(i%64-c.x),Math.abs((i>>6)-c.y))<radius+3)))continue;
  const delta=(thickness+2)/c.len,at=t=>Math.round(c.y+c.dy*t)*64+Math.round(c.x+c.dx*t),from=at(-delta),to=at(delta);if(!free[from]||!free[to]||cells.includes(from)||cells.includes(to)||!open(f,from)||!open(f,to))continue;
  const original=harborSearch(baselineOpen,from,to,work),before=harborSearch(openMask(f),from,to,work);if(before.distance[to]<0||!original.path.some(i=>cells.includes(i)))continue;
  if(!admitClosure(f,cells,work))continue;const test=openMask(f);for(const i of cells)test[i]=0;const after=harborSearch(test,from,to,work),span=Math.max(...cells.map(i=>horizontal?i>>6:i%64))-Math.min(...cells.map(i=>horizontal?i>>6:i%64))+1;
  if(after.distance[to]<before.distance[to]+8||span<10||!after.path.some(i=>Math.max(Math.abs(i%64-c.x),Math.abs((i>>6)-c.y))>=6))continue;
  if(breaches.some(b=>harborRuptureEffect(test,b,work).extra<8))continue;
  const proposed={...c,radius,thickness,cells,from,to,originalDistance:original.distance[to],originalPath:original.path,beforeDistance:before.distance[to],beforePath:before.path,afterDistance:after.distance[to],afterPath:after.path,span};let cargoPlan;
  if(!props.length){for(const index of cargoSourceSites){cargoPlan=planCargoAt(index,test,[...breaches,proposed]);if(cargoPlan)break;}if(!cargoPlan)continue;}
  else if(hasHarborContext(f,test,[...breaches,proposed],props,projection.edgeDistance,free)===null)continue;
  for(const i of cells){paint(f,i,ice,pressureIce);f.biomeMap[i]=owners['waterlogged-margin'];}breaches.push(proposed);if(cargoPlan)applyCargo(cargoPlan);
 }
 if(!breaches.length)fail('no real large source-link rupture and backshore bypass '+JSON.stringify({candidates:candidates.length,free:free.filter(Boolean).length,warehouses:warehouses.length,work,cargoDiagnostic}));
 for(const[n]of [...raw.rooms.value.items.entries()].sort((a,b)=>hash(a[0],16417,seed)-hash(b[0],16417,seed)||a[0]-b[0])){
  if(props.length>=12||work.propChecks>=64||work.jointContextChecks>=2048)break;if(props.some(p=>p.room===n)||hash(n,16417,seed)>.18)continue;
  for(const index of cargoSourceSites)if(projection.roomOwner[index]===n){const plan=planCargoAt(index,openMask(f),breaches);if(plan){applyCargo(plan);break;}}
 }
 if(!props.length)fail('joint source-backed depot admission failed '+JSON.stringify({cargoDiagnostic,work}));
 const r={schemaVersion:profile.schemaVersion,world:'W04',floor,chapter:profile.chapters[floor-1],destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,sourceSha256:harborDigest(profile.source),rawOutputs:raw,rawSource:{pipelineId:'PL19',bindingId:w.binding.bindingId,resourceRef:w.binding.sourceRef,sourceSeed:w.sourceSeed,nodeOrder:w.executed.nodeOrder,work:w.executed.budget.usage,limits,outputsHash:harborDigest(raw)},sourceDistance:Array.from(projection.edgeDistance),sourceRoomOwner:Array.from(projection.roomOwner),coast:geo.coast,geographySha256:harborDigest(geo),gameplaySeed:seed,breaches,warehouses,props,aprons,baselineOpen,originalOpen:Array.from(originalOpen),landMask:Array.from(o.landMask),originalProtectedRoute,readonlyFields,readonly,work,admissionDiagnostics:cargoDiagnostic,details:[]};
 for(const b of breaches){const effect=harborRuptureEffect(openMask(f),b,work);if(effect.beforeDistance<0||effect.extra<8)fail('final causal ice-pressure detour lost');Object.assign(b,effect);}
 const safe=all().filter(i=>free[i]&&open(f,i)&&harborNeighbors(i).every(j=>open(f,j))),targets=safe.filter(i=>{const g=harborGeometry(f,i,r);return g.oldLogisticsCells>=4&&g.pressureIceCells>=4&&g.frozenSurfaceCells>=3&&g.cargoStructures>=1;}).sort((a,b)=>hash(a,16411,seed)-hash(b,16411,seed)||a-b);
 for(const target of targets.slice(0,64)){work.endpointChecks++;const d=harborSearch(openMask(f),target,null,work).distance;if(originalProtectedRoute.some((v,i)=>v&&d[i]<0))continue;const spawn=safe.filter(i=>d[i]>=32).sort((a,b)=>d[b]-d[a]||a-b)[0];if(spawn!==undefined){r.spawnIndex=spawn;r.destinationIndex=target;break;}}
 if(r.spawnIndex===undefined)fail('distant source-backed frozen cargo site absent '+JSON.stringify({targets:targets.length,safe:safe.length}));
 r.landmarkIndices={[profile.destinationLandmarkId]:r.destinationIndex};
 for(const i of logistics)if(open(f,i)&&i!==r.spawnIndex&&i!==r.destinationIndex&&harborNeighbors(i).some(j=>!open(f,j))&&hash(i,16413,seed)<.07){f.decorationMap[i]=label;r.details.push(i);}
 for(const i of[r.spawnIndex,r.destinationIndex])f.decorationMap[i]=0;
 r.terrainSeal=terrainFingerprint(f);r.authority='Original formal G32 coast/sea/settlement road retained. Complete real PL19 weighted partitions/Gabriel paths supply obsolete freight yards. Multi-cell ice-pressure barriers close actual former links; global shortest paths prove backshore bypass and reunion. Snow/ice are static original-land surfaces, not sea traversal or slippery physics.';
 if(work.globalChecks>526||work.globalSearches>4096||work.globalVisits>4096*4096||work.physicalCells>4096||work.endpointChecks>64||work.propCandidateCells>4096||work.propChecks>64||work.propFootprintTests>3399680||work.jointContextChecks>2048)fail('finite World-owned work exceeded');
 f.compatibility={...f.compatibility,decayContent:r};seals.set(f,harborDigest(r));return r;
}
export function verifyFrozenHarbor(f,p,goal,landmarks){
 validateFrozenHarbor(p);const r=f.compatibility?.decayContent;if(!r||r.world!=='W04'||seals.get(f)!==harborDigest(r)||r.sourceSha256!==harborDigest(p.source)||r.terrainSeal!==terrainFingerprint(f)||goal?.status!=='POSTWRITE_VERIFIED'||goal.finalMapSHA!==k1FinalMapSHA(f)||goal.spawn.y*64+goal.spawn.x!==r.spawnIndex||goal.target.y*64+goal.target.x!==r.destinationIndex)fail('sealed source/terrain/goal changed');
 const projection=harborProjection(r.rawOutputs);if(harborDigest(Array.from(projection.edgeDistance))!==harborDigest(r.sourceDistance)||harborDigest(Array.from(projection.roomOwner))!==harborDigest(r.sourceRoomOwner)||r.rawSource.outputsHash!==harborDigest(r.rawOutputs))fail('original weighted parcel/path projection changed');
 for(const row of r.readonly)for(let k=0;k<r.readonlyFields.length;k++)if(f[r.readonlyFields[k]][row[0]]!==row[k+1])fail('readonly G32 carrier changed');
 const mask=openMask(f),d=harborSearch(mask,r.spawnIndex).distance,counts={},grounds={};let reached=0;
 for(const i of all()){if(!r.landMask[i]&&open(f,i)&&!r.originalOpen[i])fail('new sea floor');if(r.originalProtectedRoute[i]&&(!f.protectedRouteMask[i]||!open(f,i)||d[i]<0))fail('required coastal route lost');if(d[i]>=0){reached++;counts[f.biomeMap[i]]=(counts[f.biomeMap[i]]??0)+1;grounds[ground(f,i)]=(grounds[ground(f,i)]??0)+1;}}
 const shares=Object.fromEntries(Object.entries(counts).map(([k,n])=>[k,n/reached]));if(Object.values(shares).filter(v=>v>=.03).length<3)fail('three substantial reached Biomes lost');
 for(const b of r.breaches){const original=harborSearch(r.baselineOpen,b.from,b.to),effect=harborRuptureEffect(mask,b);if(original.distance[b.to]!==b.originalDistance||!original.path.some(i=>b.cells.includes(i))||effect.beforeDistance!==b.beforeDistance||effect.afterDistance!==b.afterDistance||effect.beforeDistance<0||effect.extra<8||b.span<10||b.cells.length<16||!effect.beforePath.some(i=>b.cells.includes(i))||!effect.afterPath.some(i=>Math.max(Math.abs(i%64-b.x),Math.abs((i>>6)-b.y))>=6))fail('physical causal ice-pressure rupture/bypass/reunion lost');for(const i of b.cells)if(!f.wallMask[i]||f.wallBindings[f.wallMaterialMap[i]]?.material!=='wall-ice'||!r.originalOpen[i]||f.protectedRouteMask[i]||f.objectCollisionMask[i]||f.objectMap[i])fail('source-linked pressure ice lost');}
 for(const w of r.warehouses)for(const i of w.cells)if(r.sourceRoomOwner[i]!==w.room||!f.wallMask[i]||f.wallBindings[f.wallMaterialMap[i]]?.material!=='wall-concrete')fail('source parcel warehouse lost');
 for(const prop of r.props){if(f.objectBindings[f.objectMap[prop.index]]?.asset!==prop.asset||f.objectBindings[f.objectMap[prop.index]]?.collision!=='blocking'||prop.cells.some(i=>!f.objectCollisionMask[i]||r.sourceRoomOwner[i]!==prop.room)||r.sourceDistance[prop.index]<1||r.sourceDistance[prop.index]>3||r.coast[prop.index]>10)fail('physical source/coast-supported cargo footprint lost');}
 for(const apron of r.aprons)for(const i of apron.cells)if(r.sourceRoomOwner[i]!==apron.room||ground(f,i)!=='surface-concrete')fail('source parcel loading apron lost');
 const g=harborGeometry(f,r.destinationIndex,r),record=landmarks?.landmarks?.find(v=>v.id===p.destinationLandmarkId);if(!record?.reachable||!open(f,r.destinationIndex)||d[r.destinationIndex]<32||f.objectBindings[f.objectMap[r.destinationIndex]]?.asset!==p.landmarkAsset||g.oldLogisticsCells<4||g.pressureIceCells<4||g.frozenSurfaceCells<3||g.cargoStructures<1)fail('cargo detached from physical abandoned-use/frost context');
 return{status:'POSTWRITE_VERIFIED',world:'W04',floor:r.floor,chapter:r.chapter,terrainSeal:r.terrainSeal,finalMapSha256:goal.finalMapSHA,sourceSha256:r.sourceSha256,places:[{id:p.destinationLandmarkId,index:r.destinationIndex,distance:d[r.destinationIndex],geometry:g}],biomeCount:Object.keys(counts).length,biomeShares:shares,grounds,formalRoadCells:r.originalProtectedRoute.filter(Boolean).length,warehouseCount:r.warehouses.length,warehouseCells:r.warehouses.reduce((n,w)=>n+w.cells.length,0),cargoStructures:r.props.map(p=>({index:p.index,asset:p.asset,footprintCells:p.cells.length,sourceRoom:p.roomId,coastDistance:p.coastDistance})),loadingApronCells:new Set(r.aprons.flatMap(a=>a.cells)).size,pressureIceCells:r.breaches.reduce((n,b)=>n+b.cells.length,0),detours:r.breaches.map(b=>({sourcePath:b.pathId,from:b.from,to:b.to,counterfactual:'final-grid-with-only-this-curtain-open',originalLinkDistance:b.originalDistance,beforeDistance:b.beforeDistance,distance:b.afterDistance,extra:b.afterDistance-b.beforeDistance,span:b.span,cells:b.cells.length,backshorePath:b.afterPath})),detailCount:r.details.length,readonlyCells:r.readonly.length,source:r.rawSource,work:r.work,admissionDiagnostics:r.admissionDiagnostics,geographySha256:r.geographySha256};
}
