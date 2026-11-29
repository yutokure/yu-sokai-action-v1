// Genuine PL13 house footprints fade across the actual G35 fractured carrier.
// The protected memory road is the only authority for crossing a rift.
import {normalizeBinding} from '../core-visuals/bindings.js';
import {canonicalMMESerialize,mmeSha256Hex} from './mme-contract.js';
import {k1FinalMapSHA} from './mme-k1-execution.js';
import {palette,paint,hash,field,open,writable,biomeOwners,distances,terrainFingerprint} from './mme-nature-fields.js';
const N=4096,parents=new WeakMap(),carriers=new WeakMap();
const keys=['floorMask','wallMask','objectCollisionMask','biomeMap','floorMaterialMap','wallMaterialMap','objectMap','decorationMap'];
const digest=v=>mmeSha256Hex(canonicalMMESerialize(v));
const ns=i=>[i%64?i-1:-1,i%64<63?i+1:-1,i>=64?i-64:-1,i<4032?i+64:-1].filter(j=>j>=0);
const cells=b=>Array.from({length:b.width*b.height},(_,n)=>(b.y+Math.floor(n/b.width))*64+b.x+n%b.width);
const fail=(message,details)=>{const e=Error('T20 memories: '+message);e.code='E_DREAM_CONTENT';if(details)e.details=details;throw e;};
const rawHash=r=>digest({type:r.type,bounds:r.value.bounds,width:r.value.width,height:r.value.height,data:Array.from(r.value.data)});
const boundary=(i,b)=>i%64===b.x||i%64===b.x+b.width-1||(i>>6)===b.y||(i>>6)===b.y+b.height-1;
function binding(f,kind,raw){const v=normalizeBinding(kind,raw),a=f[kind+'Bindings'];let i=a.findIndex(x=>JSON.stringify(x)===JSON.stringify(v));if(i<0){if(a.length>=256)fail('binding budget');i=a.length;a.push(v);}return i;}
function canBlock(f,i){const starts=ns(i).filter(j=>open(f,j)),q=starts.slice(0,1),seen=new Set(q);for(let h=0;h<q.length;h++)for(const j of ns(q[h]))if(j!==i&&Math.abs(j%64-i%64)<=2&&Math.abs((j>>6)-(i>>6))<=2&&open(f,j)&&!seen.has(j)){seen.add(j);q.push(j);}return starts.every(j=>seen.has(j));}
function riftDistance(land){const d=new Int16Array(N).fill(127),q=[];for(let i=0;i<N;i++)if(!land[i]){d[i]=0;q.push(i);}for(let h=0;h<q.length;h++)for(const j of ns(q[h]))if(d[j]>d[q[h]]+1){d[j]=d[q[h]]+1;q.push(j);}return d;}
function sourceRooms(raw,packed){
 const origin=raw.value.bounds,membership=new Uint8Array(N),rooms=[];
 for(const [n,r]of packed.value.items.entries()){
  const b={x:r.bounds.x-origin.x,y:r.bounds.y-origin.y,width:r.bounds.width,height:r.bounds.height};
  if(!Number.isInteger(b.x)||!Number.isInteger(b.y)||b.width<3||b.width>6||b.height<3||b.height>5||b.x<0||b.y<0||b.x+b.width>64||b.y+b.height>64)fail('actual PL13 room bounds changed');
  const a=cells(b);for(const i of a){if(membership[i]||raw.value.data[i]!==1)fail('actual PL13 room packing/raster changed');membership[i]=n+1;}
  rooms.push({id:r.id,sourceIndex:n,rawBounds:structuredClone(r.bounds),bounds:b,cells:a});
 }
 return{rooms,membership};
}
export function produceDreamNeighborhood(f,o){
 const {profile,seed,floor}=o,w=o.typedSource,raw=w?.executed?.outputs?.map,packed=w?.executed?.outputs?.rooms;
 if(f.bounds.width!==64||f.bounds.height!==64||![1,2,3].includes(floor)||w?.binding?.bindingId!==profile.source.bindingId||w.binding.sourceRef!==profile.source.resourceRef||raw?.type!=='tile-map'||packed?.type!=='room-set'||raw.value.width!==64||raw.value.height!==64||raw.value.data.length!==N||raw.value.bounds.x!==f.bounds.x||raw.value.bounds.y!==f.bounds.y||w.executed.nodeOrder?.join(',')!=='packing,corridor'||packed.value.items.length>96||packed.value.margin!==1||raw.value.corridorWidth!==1)fail('genuine finite Raw PL13 room packing/corridor required');
 const execution=w.executed;
 if(execution.mode!=='raw'||execution.context?.mode!=='raw'||execution.trace?.length!==2||execution.trace.some((t,n)=>t.id!==['packing','corridor'][n]||t.kind!==['room-packing','room-corridor'][n]||t.mode!=='raw')||execution.executionPlan?.purpose!=='preserve-raw'||execution.executionPlan.nodes?.length!==2||execution.executionPlan.nodes.some((n,k)=>n.id!==['packing','corridor'][k]||n.mode!=='raw'))fail('actual PL13 overall/context/kernel/plan Raw admission required');
 if(execution.context.maxOutputCells!==4096||execution.context.maxMemoryBytes!==1048576)fail('actual PL13 certified output/memory boundary required');
 const work=w.executed.budget?.usage;
 if(!work||work.nodes!==2||!Number.isSafeInteger(work.steps)||work.steps<1||work.steps>12208||work.cells>5248||(work.candidates??0)>196608)fail('actual PL13 bounded work required');
 const assignment=o.view?.biomeAssignment?.value??o.view?.biomeAssignment;
 if(o.plan?.architecture?.resourceId!=='worldgen-biomes:fractured'||assignment?.strategy!=='patch-mosaic'||assignment.data?.length!==N)fail('actual G35 fractured/patch-mosaic carrier required');
 const originalOpen=Uint8Array.from({length:N},(_,i)=>Number(open(f,i))),road=Uint8Array.from(f.protectedRouteMask),entry=road.findIndex(Boolean),originalDistances=distances(f,entry),reachable=Uint8Array.from(originalDistances,d=>Number(d>=0)),free=Uint8Array.from({length:N},(_,i)=>Number(originalOpen[i]&&reachable[i]&&writable(f,o,i))),readonly=Array.from({length:N},(_,i)=>i).filter(i=>!free[i]).map(i=>[i,...keys.map(k=>f[k][i])]);
 carriers.set(f,{fragment:{bounds:structuredClone(f.bounds),channels:Object.fromEntries([...keys,'protectedRouteMask'].map(k=>[k,Array.from(f[k])])),bindings:Object.fromEntries(['floor','wall','object','decoration'].map(k=>[k+'Bindings',structuredClone(f[k+'Bindings'])])),compatibility:structuredClone(f.compatibility)},landMask:Array.from(o.landMask),semanticMask:Array.from(o.semanticMask),plan:{architecture:structuredClone(o.plan.architecture),settlementIntent:structuredClone(o.plan.settlementIntent)},view:{biomeAssignment:structuredClone(o.view.biomeAssignment)},typedSource:structuredClone(w)});
 if(entry<0||free.filter(Boolean).length<300)fail('actual memory return/usable fragments missing',{originalCarrier:carriers.get(f)});
 const bindingParents=Object.fromEntries(['floor','wall','object','decoration'].map(k=>[k,{length:f[k+'Bindings'].length,sha256:digest(Array.from(f[k+'Bindings'],v=>v??null))}]));
 const {rooms,membership}=sourceRooms(raw,packed),rift=riftDistance(o.landMask),owners=biomeOwners(f,['remembered-room','erased-foundation','memory-lane','quiet-verge']),p=palette(f);
 const ground=(material,tint,saturation,value)=>binding(f,'floor',{materialSet:'yu-standard-tiles:standard-materials',material,appearance:{tint,hsv:{saturation,value}}});
 const wood=ground('surface-wood-floor','#b79c8b',.45,1.05),foundation=ground('surface-cobblestone','#bac4c5',.25,.95),lane=ground('surface-paved-road','#a2aaa9',.25,.95),verge=ground('surface-grass','#9ca793',.3,.85),wall=binding(f,'wall',{materialSet:'yu-standard-tiles:standard-materials',material:'wall-concrete',appearance:{tint:'#d6c8b3',hsv:{saturation:.35,value:1.1}}});
 const roles=new Uint8Array(N),owned=[];for(let i=0;i<N;i++)if(free[i]){paint(f,i,verge);f.biomeMap[i]=owners['quiet-verge'];roles[i]=4;owned.push(i);}
 const rawCorridors=owned.filter(i=>raw.value.data[i]===1&&!membership[i]),laneCells=new Set();
 for(const i of rawCorridors)for(const j of[i,...ns(i)])if(free[j]&&!membership[j]){paint(f,j,lane);f.biomeMap[j]=owners['memory-lane'];roles[j]=3;laneCells.add(j);}
 const footprints=[],legal=[];
 for(const r of rooms){
  const a=r.cells.filter(i=>free[i]);if(!a.length)continue;
  for(const i of a){paint(f,i,foundation);f.biomeMap[i]=owners['erased-foundation'];roles[i]=2;}
  const complete=a.length===r.cells.length,center=r.cells[Math.floor(r.cells.length/2)],coherence=.65*field(center%64,center>>6,seed^20401,19)+.35*Math.min(1,rift[center]/6);
  const perimeter=r.cells.filter(i=>boundary(i,r.bounds)),doors=perimeter.filter(i=>ns(i).some(j=>!r.cells.includes(j)&&raw.value.data[j]===1&&originalOpen[j]));
  const home={...r,coherence,complete,visibleCells:a,perimeter,doors,wallCells:[],state:'trace',interior:r.cells.filter(i=>!boundary(i,r.bounds))};footprints.push(home);
  if(complete&&doors.length&&home.interior.length)legal.push(home);
 }
 const entrance=o.plan.settlementIntent.anchors.find(a=>a.id==='entrance'),ex=entrance.x-f.bounds.x,ey=entrance.y-f.bounds.y,safeEntry=owned.filter(i=>open(f,i)&&!membership[i]&&ns(i).every(j=>open(f,j))).sort((a,b)=>Math.hypot(a%64-ex,(a>>6)-ey)-Math.hypot(b%64-ex,(b>>6)-ey)||a-b)[0],initialD=distances(f,safeEntry);
 // A real remaining home is mandatory identity, not an optional scenic count.
 // Its bounds/door/interior come from the same admitted Raw source as every lot.
 const anchors=legal.filter(r=>r.interior.some(i=>initialD[i]>=40)).sort((a,b)=>b.coherence-a.coherence||initialD[b.interior[Math.floor(b.interior.length/2)]]-initialD[a.interior[Math.floor(a.interior.length/2)]]||a.sourceIndex-b.sourceIndex),anchorAdmission=[];let anchor;
 for(const candidate of anchors){
  const walls=candidate.perimeter.filter(i=>!candidate.doors.includes(i));for(const i of walls)paint(f,i,foundation,wall);
  const reach=distances(f,safeEntry),stranded=owned.some(i=>open(f,i)&&reach[i]<0),approachable=candidate.interior.some(i=>reach[i]>=40&&ns(i).some(j=>open(f,j)));
  for(const i of walls)paint(f,i,foundation);
  anchorAdmission.push({room:candidate.id,sourceBounds:candidate.bounds,admitted:!stranded&&approachable,reason:stranded?'would-strand-original-ground':!approachable?'no-actual-cardinal-approach':'actual-source-room-and-approach'});
  if(!stranded&&approachable){anchor=candidate;break;}
 }
 if(!Number.isInteger(safeEntry)||!anchor)fail('distant genuine remembered home not admitted',{originalCarrier:carriers.get(f),footprints:footprints.length,legal:legal.length,sourceRoomSizes:rooms.map(r=>r.bounds)});
 const admission=[];
 for(const r of[anchor,...legal.filter(r=>r!==anchor)]){
  const full=r===anchor||r.coherence>[.43,.60,.74][floor-1],partial=!full&&r.coherence>[.22,.38,.52][floor-1],doorSet=new Set(r.doors),b=r.bounds;
  const walls=r.perimeter.filter(i=>!doorSet.has(i)&&(full||partial&&((i>>6)===b.y||i%64===b.x&&hash(r.sourceIndex,20403,seed)>.45)));
  if(!walls.length)continue;
  for(const i of r.cells){paint(f,i,wood);f.biomeMap[i]=owners['remembered-room'];roles[i]=1;}
  for(const i of walls)paint(f,i,wood,wall);
  const d=distances(f,safeEntry),stranded=owned.some(i=>open(f,i)&&d[i]<0);
  if(stranded){for(const i of r.cells){paint(f,i,foundation);f.biomeMap[i]=owners['erased-foundation'];roles[i]=2;}admission.push({room:r.id,state:'trace',reason:'enclosure-would-strand-original-ground'});if(r===anchor)fail('mandatory source home enclosure would strand ground',{originalCarrier:carriers.get(f),room:r});continue;}
  r.wallCells=walls;r.state=full?'shell':'exposed';admission.push({room:r.id,state:r.state});
 }
 const furniture=[],mailboxes=[],bed=binding(f,'object',{asset:'core:obstacle-bed',collision:floor===2?'blocking':'passable',appearance:{palette:{body:'#897a72',surface:'#c1b4a0',trim:'#d1c4b1',metal:'#6d7476',fabric:'#9f7d85',emissive:'#ddd8c7',outline:'#3e4248'}}}),mailbox=p.decor('mailbox');
 for(const r of legal){
  if(r===anchor||r.state==='trace')continue;
  if(hash(r.sourceIndex,20405,seed)<[.22,.55,.10][floor-1]){const i=r.interior.find(i=>open(f,i)&&canBlock(f,i));if(i!==undefined){f.objectMap[i]=bed;f.objectCollisionMask[i]=Number(floor===2);furniture.push({index:i,sourceRoom:r.id,asset:'core:obstacle-bed',blocking:floor===2});}}
  if(rift[r.cells[0]]>2&&hash(r.sourceIndex,20407,seed)<.3){const i=r.doors.flatMap(ns).find(i=>free[i]&&!membership[i]&&open(f,i)&&!laneCells.has(i)&&!f.decorationMap[i]);if(i!==undefined){f.decorationMap[i]=mailbox;mailboxes.push({index:i,sourceRoom:r.id});}}
 }
 const d=distances(f,safeEntry),targets=anchor.interior.filter(i=>open(f,i)&&!f.objectMap[i]&&d[i]>=40&&ns(i).some(j=>open(f,j))).sort((a,b)=>d[b]-d[a]||a-b),destinationIndex=targets[0];
 if(!Number.isInteger(destinationIndex)||footprints.length<3||rawCorridors.length<16||!anchor.wallCells.length)fail('actual neighborhood/source corridor/required home missing',{originalCarrier:carriers.get(f),anchor,footprints:footprints.length,corridors:rawCorridors.length,targets});
 for(const i of[safeEntry,destinationIndex])f.decorationMap[i]=0;
 // Receipt records unique surviving placements, after all endpoint clearance.
 for(let n=mailboxes.length-1;n>=0;n--)if(f.decorationMap[mailboxes[n].index]!==mailbox)mailboxes.splice(n,1);
 const receipt={schemaVersion:profile.schemaVersion,world:'W04',floor,seed,chapter:profile.chapters[floor-1],spawnIndex:safeEntry,destinationIndex,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices:{[profile.destinationLandmarkId]:destinationIndex},terrainSeal:terrainFingerprint(f),sourceSha256:digest(profile.source),rawSource:{pipelineId:'PL13',bindingId:w.binding.bindingId,resourceRef:w.binding.sourceRef,sourceSeed:w.sourceSeed,outputHash:rawHash(raw),roomsHash:digest(packed),nodeOrder:w.executed.nodeOrder,work,runtimeEnvelope:{maxOutputCells:execution.context.maxOutputCells,maxMemoryBytes:execution.context.maxMemoryBytes},bounds:raw.value.bounds},rawRows:Array.from({length:64},(_,y)=>Array.from(raw.value.data.slice(y*64,y*64+64)).join('')),packedRooms:structuredClone(packed),footprints,anchorRoom:anchor.id,rawCorridors,laneCells:[...laneCells],furniture,mailboxes,admission,anchorAdmission,roles:Array.from(roles),readonly,bindingParents,geography:{architecture:structuredClone(o.plan.architecture),assignmentHash:digest(Array.from(assignment.data)),land:Array.from(o.landMask),originalOpen:Array.from(originalOpen),road:Array.from(road),entrance,bridgeCells:road.reduce((n,v,i)=>n+Number(v&&!o.landMask[i]),0)},authority:'Genuine runtime PL13 packed room bounds and source corridor centers, clipped by actual formal G35 fractures and readonly memory road. Physical source home shells fade to exposed rooms and floor-plan traces according to correlated geographic coherence. Only the original memory road crosses rifts; no new bridge, teleportation, house-count filling or compulsory itinerary.'};
 f.compatibility={...f.compatibility,dreamContent:receipt};parents.set(f,digest(receipt));return receipt;
}
export function verifyDreamNeighborhood(f,p,g,l){try{
 const r=f.compatibility?.dreamContent;
 if(!r||r.world!=='W04'||parents.get(f)!==digest(r)||r.sourceSha256!==digest(p.source)||r.terrainSeal!==terrainFingerprint(f)||g?.status!=='POSTWRITE_VERIFIED'||k1FinalMapSHA(f)!==g.finalMapSHA||g.spawn.y*64+g.spawn.x!==r.spawnIndex||g.target.y*64+g.target.x!==r.destinationIndex)fail('private source/terrain/Goal parent changed');
 for(const row of r.readonly)for(let k=0;k<keys.length;k++)if(f[keys[k]][row[0]]!==row[k+1])fail('readonly fracture/route carrier changed');
 for(const[k,v]of Object.entries(r.bindingParents))if(digest(Array.from(f[k+'Bindings'].slice(0,v.length),v=>v??null))!==v.sha256)fail('original readonly binding prefix changed');
 const raw={type:'tile-map',value:{bounds:r.rawSource.bounds,width:64,height:64,data:Uint8Array.from(r.rawRows.join(''),Number)}};
 if(rawHash(raw)!==r.rawSource.outputHash||digest(r.packedRooms)!==r.rawSource.roomsHash)fail('genuine Raw source changed');
 const {rooms}=sourceRooms(raw,r.packedRooms),d=distances(f,r.spawnIndex),counts={};
 for(let i=0;i<N;i++){
  if(f.protectedRouteMask[i]!==r.geography.road[i])fail('memory route mask changed');
  if(r.geography.road[i]&&(!open(f,i)||!f.protectedRouteMask[i]||d[i]<0))fail('actual protected memory return lost');
  if(!r.geography.land[i]&&open(f,i)&&!r.geography.road[i])fail('new rift crossing invented');
  if(open(f,i)&&d[i]>=0)counts[f.biomeMap[i]]=(counts[f.biomeMap[i]]??0)+1;
 }
 for(const h of r.footprints){const source=rooms.find(x=>x.id===h.id);if(!source||digest(source.rawBounds)!==digest(h.rawBounds))fail('source house footprint invented');for(const i of h.wallCells)if(!h.perimeter.includes(i)||h.doors.includes(i)||!f.wallMask[i])fail('actual house facade erased');for(const i of h.doors)if(h.state!=='trace'&&(!open(f,i)||d[i]<0))fail('actual source doorway erased');}
 for(const i of r.rawCorridors)if(!raw.value.data[i]||!open(f,i)||d[i]<0)fail('actual source lane erased');
 for(const a of r.furniture)if(f.objectBindings[f.objectMap[a.index]]?.asset!==a.asset||f.objectCollisionMask[a.index]!==Number(a.blocking))fail('actual domestic furniture/collision changed');
 if(new Set(r.mailboxes.map(a=>a.index)).size!==r.mailboxes.length||r.mailboxes.some(a=>f.decorationBindings[f.decorationMap[a.index]]?.asset!=='core:decor-mailbox'))fail('actual unique mailbox scenery changed');
 const anchor=r.footprints.find(h=>h.id===r.anchorRoom),total=Object.values(counts).reduce((a,b)=>a+b,0),shares=Object.fromEntries(Object.entries(counts).map(([k,n])=>[k,n/total])),place=l?.landmarks?.find(x=>x.id===p.destinationLandmarkId);
 if(!anchor||anchor.state!=='shell'||!anchor.interior.includes(r.destinationIndex)||!anchor.wallCells.length||!anchor.doors.length||r.footprints.length<3||r.rawCorridors.length<16||Object.values(shares).filter(v=>v>=.03).length<3||d[r.destinationIndex]<40||!place?.reachable||f.objectBindings[f.objectMap[r.destinationIndex]]?.asset!==p.landmarkAsset)fail('required source home/wardrobe/habitats missing',{originalCarrier:carriers.get(f),receipt:r,shares});
 return{status:'POSTWRITE_VERIFIED',world:r.world,floor:r.floor,chapter:r.chapter,terrainSeal:r.terrainSeal,sourceSha256:r.sourceSha256,rawSource:r.rawSource,footprintCount:r.footprints.length,shellCount:r.footprints.filter(h=>h.state==='shell').length,exposedCount:r.footprints.filter(h=>h.state==='exposed').length,traceCount:r.footprints.filter(h=>h.state==='trace').length,wallCells:r.footprints.reduce((n,h)=>n+h.wallCells.length,0),sourceCorridorCells:r.rawCorridors.length,laneCells:r.laneCells.length,anchorRoom:r.anchorRoom,anchorBounds:anchor.bounds,furniture:r.furniture.length,blockingFurniture:r.furniture.filter(a=>a.blocking).length,mailboxes:r.mailboxes.length,biomeShares:shares,geography:{architecture:r.geography.architecture,assignmentHash:r.geography.assignmentHash,protectedReturnCells:r.geography.road.filter(Boolean).length,bridgeCells:r.geography.bridgeCells,readonlyCells:r.readonly.length},places:[{id:p.destinationLandmarkId,index:r.destinationIndex,distance:d[r.destinationIndex],asset:p.landmarkAsset}],layoutHash:digest(r.footprints.map(h=>({id:h.id,bounds:h.bounds,state:h.state,walls:h.wallCells,doors:h.doors}))),finalMapSha256:g.finalMapSHA,authority:r.authority};
}catch(e){e.details??={originalCarrier:carriers.get(f),receipt:f.compatibility?.dreamContent};throw e;}}
