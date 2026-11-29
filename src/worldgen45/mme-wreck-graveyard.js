// Real PL12 holds and nearest-neighbour drift settle onto the original G23
// seabed. Hulls taper, rupture and bury; no tunnel raster is called a ship.
import {normalizeBinding} from '../core-visuals/bindings.js';
import {canonicalMMESerialize,mmeSha256Hex} from './mme-contract.js';
import {k1FinalMapSHA} from './mme-k1-execution.js';
import {hash,field,palette,writable,paint,open,distances,selectJourney,terrainFingerprint,biomeOwners} from './mme-nature-fields.js';
const digest=v=>mmeSha256Hex(canonicalMMESerialize(v));
const plain=v=>JSON.parse(JSON.stringify(v,(k,x)=>ArrayBuffer.isView(x)?Array.from(x):x));
const fail=m=>{const e=Error(`T11 wreck graveyard: ${m}`);e.code='E_OCEAN_CONTENT';throw e;};
const exact=(p,k)=>p&&typeof p==='object'&&!Array.isArray(p)&&Object.keys(p).length===k.length&&k.every(x=>Object.hasOwn(p,x));
const limits={candidates:1920,cells:6192,evaluations:4096,nodes:3};
const parents=new WeakMap(),ns=i=>[i%64?i-1:-1,i%64<63?i+1:-1,i>=64?i-64:-1,i<4032?i+64:-1].filter(j=>j>=0);
const around=(i,r)=>{const a=[];for(let y=Math.max(0,(i>>6)-r);y<=Math.min(63,(i>>6)+r);y++)for(let x=Math.max(0,i%64-r);x<=Math.min(63,i%64+r);x++)a.push(y*64+x);return a;};
const groundAt=(f,i)=>f.floorBindings[f.floorMaterialMap[i]]?.material,objectAt=(f,i)=>f.objectBindings[f.objectMap[i]]?.asset;
const readonlyKeys=['floorMask','wallMask','floorMaterialMap','wallMaterialMap','objectCollisionMask','objectMap'];
export function validateWreckGraveyard(p,id=null){
 if(!exact(p,['schemaVersion','world','geographyPreset','chapters','destinationLandmarkId','landmarkAsset','places','source'])||p.schemaVersion!=='t11-ocean-content-v1'||p.world!=='W03'||p.geographyPreset!=='G23'||id&&id!=='mme-11-03')fail('implemented W03/G23 identity required');
 if(!Array.isArray(p.chapters)||p.chapters.length!==3||p.chapters.some(x=>typeof x!=='string'||!x||x.length>80))fail('three bounded physical distributions required');
 if(p.destinationLandmarkId!=='silent-cargo-hold'||p.landmarkAsset!=='core:obstacle-barrel-stack'||!Array.isArray(p.places)||p.places.length!==1||p.places.some(x=>!exact(x,['id','nameJa','asset'])||x.id!==p.destinationLandmarkId||x.asset!==p.landmarkAsset||typeof x.nameJa!=='string'||!x.nameJa||x.nameJa.length>80))fail('physical cargo hold focus required');
 const s=p.source;if(!exact(s,['pipelineId','file','fileSha256','bindingId','resourceRef','projectionRevision'])||s.pipelineId!=='PL12'||s.file!=='authoring/mme/pipelines/pipeline-library.v1.json'||!/^[a-f0-9]{64}$/.test(s.fileSha256)||s.bindingId!=='w03-wreck-drift'||s.resourceRef!=='mega-mega-expansion-t11:pl12-wreck-drift'||s.projectionRevision!=='pl12-wreck-graveyard-v3')fail('genuine runtime PL12 wreck source required');return p;
}
function validateRaw(z){
 const {rooms,paths,mask}=z??{};
 if(rooms?.type!=='room-set'||rooms.value.algorithm!=='room-scatter'||rooms.value.targetRoomCount!==28||paths?.type!=='path-set'||paths.value.algorithm!=='tunneling'||paths.value.items.length!==rooms.value.items.length-1||paths.value.connectedRoomCount!==rooms.value.items.length||mask?.type!=='binary-mask'||mask.value.data.length!==4096)fail('actual PL12 scattered rooms/nearest tunnels/raster required');
 const raster=new Uint8Array(4096),b=mask.value.bounds;
 for(const path of paths.value.items){const from=rooms.value.items.find(x=>x.id===path.fromRoom),to=rooms.value.items.find(x=>x.id===path.toRoom);if(!from||!to||digest(path.points[0])!==digest(from.center)||digest(path.points.at(-1))!==digest(to.center))fail('actual PL12 room endpoints detached');
  for(let n=1;n<path.points.length;n++){let{x,y}=path.points[n-1];const t=path.points[n];if(x!==t.x&&y!==t.y)fail('PL12 orthogonal source required');for(;;){const a=x-b.x,c=y-b.y;if(a<0||a>=64||c<0||c>=64)fail('PL12 raster bounds');raster[c*64+a]=1;if(x===t.x&&y===t.y)break;x+=Math.sign(t.x-x);y+=Math.sign(t.y-y);}}
 }
 if(raster.some((v,i)=>v!==mask.value.data[i]))fail('actual PL12 mask detached from tunnels');return z;
}
function components(f){const ids=new Int16Array(4096).fill(-1),sizes=[];for(let i=0;i<4096;i++)if(ids[i]<0&&open(f,i)){const id=sizes.length,q=[i];ids[i]=id;for(let h=0;h<q.length;h++)for(const j of ns(q[h]))if(ids[j]<0&&open(f,j)){ids[j]=id;q.push(j);}sizes.push(q.length);}return{ids,sizes};}
function canBlock(f,i){const ring=ns(i).filter(j=>open(f,j)),domain=new Set(around(i,2)),q=ring.slice(0,1),seen=new Set(q);for(let h=0;h<q.length;h++)for(const j of ns(q[h]))if(j!==i&&domain.has(j)&&open(f,j)&&!seen.has(j)){seen.add(j);q.push(j);}return ring.length>0&&ring.every(j=>seen.has(j));}
function ground(f,material,appearance){const b=normalizeBinding('floor',{materialSet:'yu-standard-tiles:standard-materials',material,appearance});let i=f.floorBindings.findIndex(x=>JSON.stringify(x)===JSON.stringify(b));if(i<0){i=f.floorBindings.length;f.floorBindings.push(b);}return i;}
// A discrete longitudinal frame makes the pointed bow, broad hold and stern
// physically legible at tile scale, while the original graph sets its heading.
function footprint(center,length,beam,horizontal,reverse){const out=[];for(let u=-Math.floor(length/2);u<=Math.floor(length/2);u++){const prow=reverse?-u:u,half=Math.floor(beam/2)-(prow>length/2-3?Math.ceil(prow-(length/2-3)):0);if(half<0)continue;for(let v=-half;v<=half;v++){const x=center%64+(horizontal?u:v),y=(center>>6)+(horizontal?v:u);if(x>1&&x<62&&y>1&&y<62)out.push({i:y*64+x,u,v,edge:Math.abs(v)===half||u===-Math.floor(length/2),interior:Math.abs(v)<half&&Math.abs(u)<length/2-2});}}return out;}
export function produceWreckGraveyard(f,o){
 const{profile,seed:s,floor}=o,w=o.typedSource;
 if(f.bounds.width!==64||f.bounds.height!==64||![1,2,3].includes(floor)||w?.binding?.bindingId!==profile.source.bindingId||w.binding.sourceRef!==profile.source.resourceRef||w.binding.executionContract?.purpose!=='preserve-raw'||Object.keys(w.binding.scope).length||Object.keys(w.binding.patchPolicy).length||w.executed.mode!=='raw'||w.executed.nodeOrder.join(',')!=='scatter,tunnel,mask'||w.executed.trace.some(x=>x.mode!=='raw')||digest(w.executed.budget.limits)!==digest(limits)||Object.entries(w.executed.budget.usage).some(([k,v])=>v>w.executed.budget.limits[k]))fail('actual empty-scope bounded Raw PL12 invocation required');
 const outputs=validateRaw(w.executed.outputs),raw=plain(outputs),cells=Array.from({length:4096},(_,i)=>i).filter(i=>writable(f,o,i)&&open(f,i)),owned=new Set(cells),readonly=Array.from({length:4096},(_,i)=>owned.has(i)?null:[i,...readonlyKeys.map(k=>f[k][i])]).filter(Boolean);
 const p=palette(f),sand=ground(f,'surface-sand',{tint:'#b5c7c8'}),silt=ground(f,'surface-gravel',{tint:'#718f93'}),deck=ground(f,'surface-wood-floor',{hsv:{hue:8,saturation:.42,value:.69},tint:'#93aeb0'}),buried=ground(f,'surface-wood-floor',{hsv:{hue:12,saturation:.25,value:.88},tint:'#b4c7c4'}),hull=p.wall('wall-wood'),rope=p.decor('rope-coil'),shell=p.decor('seashell-scatter'),weed=p.decor('seaweed');
 const owners=biomeOwners(f,['lagoon-sand','drowned-stone','mineral-bed']),initial=components(f),main=initial.sizes.indexOf(Math.max(...initial.sizes)),minimumMainRegionShare=o.qualityThresholds?.minimumLargestRegionRatio;
 if(!Number.isFinite(minimumMainRegionShare)||minimumMainRegionShare<=0||minimumMainRegionShare>.35)fail('unchanged Host formal-topology quality threshold required');
 const sediment=cells.filter(i=>initial.ids[i]===main).sort((a,b)=>field(a%64,a>>6,s^7531,13)-field(b%64,b>>6,s^7531,13)||a-b),cut=field(sediment[Math.floor(sediment.length*.23)]%64,sediment[Math.floor(sediment.length*.23)]>>6,s^7531,13);
 for(const i of cells){const mineral=field(i%64,i>>6,s^7531,13)<=cut;paint(f,i,mineral?silt:sand);f.biomeMap[i]=owners[mineral?'mineral-bed':'lagoon-sand'];if(outputs.mask.value.data[i]&&hash(i,201,s)<[.62,.78,.3][floor-1])f.decorationMap[i]=rope;else if(hash(i,202,s)<.025)f.decorationMap[i]=shell;}
 const mainSafe=cells.filter(i=>initial.ids[i]===main&&ns(i).every(j=>open(f,j))),firstDistances=distances(f,mainSafe[0]),endA=mainSafe.slice().sort((a,b)=>firstDistances[b]-firstDistances[a]||a-b)[0],fromA=distances(f,endA),endB=mainSafe.slice().sort((a,b)=>fromA[b]-fromA[a]||a-b)[0],fromB=distances(f,endB),arrivalClearance=new Set([endA,endB,...ns(endA),...ns(endB)]);
 // Terrain extrema reserve only two possible clear arrivals, not a connecting
 // route. Holds remain original-room candidates, evaluated for actual distance.
 const originalSizes=initial.sizes.slice(),occupiedCounts=new Map();
 const occupied=new Set(),wrecks=[],rejected=[],rawBounds=outputs.rooms.value.bounds;
 const rooms=outputs.rooms.value.items.slice().sort((a,b)=>hash(a.order??Number(a.id.split('-')[1]),203,s)-hash(b.order??Number(b.id.split('-')[1]),203,s));
 // A required real hold is admitted before optional burial. Failed required
 // candidates remain available to the later optional pass; no room is cloned.
 for(const {room,required} of [...rooms.map(room=>({room,required:true})),...rooms.map(room=>({room,required:false}))]){if(required&&wrecks.some(w=>w.requiredHoldCandidate)||!required&&wrecks.some(w=>w.roomId===room.id))continue;const original=(room.center.y-rawBounds.y)*64+room.center.x-rawBounds.x,path=outputs.paths.value.items.find(x=>x.fromRoom===room.id||x.toRoom===room.id),other=path&&(path.fromRoom===room.id?path.points.at(-1):path.points[0]),dx=other?other.x-room.center.x:1,dy=other?other.y-room.center.y:0,horizontal=Math.abs(dx)>=Math.abs(dy),reverse=(horizontal?dx:dy)<0;
  const length=room.bounds.width+room.bounds.height+[3,5,2][floor-1],beam=Math.max(5,room.bounds.height+2),shapeAt=i=>footprint(i,length,beam,horizontal,reverse);
  const candidates=cells.filter(i=>Math.abs(i%64-original%64)+Math.abs((i>>6)-(original>>6))<=18&&(!required||initial.ids[i]===main)&&originalSizes[initial.ids[i]]>=160&&(occupiedCounts.get(initial.ids[i])??0)+length*beam<=originalSizes[initial.ids[i]]*.52&&!occupied.has(i)).sort((a,b)=>(Math.abs(a%64-original%64)+Math.abs((a>>6)-(original>>6)))-(Math.abs(b%64-original%64)+Math.abs((b>>6)-(original>>6)))||a-b);
  let chosen,shape;
  if(!required&&hash(original,204,s)<[.38,.2,.48][floor-1]){rejected.push({room:room.id,reason:'source-conditioned burial'});continue;}
  for(const i of candidates){const a=shapeAt(i);if(a.some(x=>arrivalClearance.has(x.i))||initial.ids[i]===main&&!a.some(x=>x.interior&&Math.max(fromA[x.i],fromB[x.i])>=40&&ns(x.i).every(j=>a.some(t=>t.i===j&&!t.edge))))continue;if(a.length<35||a.filter(x=>owned.has(x.i)&&!occupied.has(x.i)).length/a.length<1||a.filter(x=>x.interior&&owned.has(x.i)&&ns(x.i).every(j=>owned.has(j))).length<5)continue;chosen=i;shape=a;break;}
  if(chosen===undefined){rejected.push({room:room.id,reason:'no compatible unreserved sea-floor footprint within18'});continue;}
  const breach=Math.round((hash(original,205,s)-.5)*length*.45),floorCells=[],wallCells=[],buriedCells=[],interior=[];
  for(const a of shape)if(owned.has(a.i)&&!occupied.has(a.i)){occupied.add(a.i);const cover=floor===3&&field(a.i%64,a.i>>6,s^721,5)<.48;f.floorMaterialMap[a.i]=cover?buried:deck;f.biomeMap[a.i]=owners['drowned-stone'];f.decorationMap[a.i]=0;floorCells.push(a.i);if(cover)buriedCells.push(a.i);if(a.interior)interior.push(a.i);}
  for(const i of floorCells)if(open(f,i)&&hash(i,207,s)<.1)f.decorationMap[i]=rope;
  wrecks.push({requiredHoldCandidate:required,roomId:room.id,sourceRoomBounds:plain(room.bounds),sourcePathId:path?.id,originalCenter:original,center:chosen,length,beam,horizontal,reverse,breach,displacement:Math.abs(chosen%64-original%64)+Math.abs((chosen>>6)-(original>>6)),componentId:initial.ids[chosen],floorCells,wallCells,buriedCells,interior});occupiedCounts.set(initial.ids[chosen],(occupiedCounts.get(initial.ids[chosen])??0)+floorCells.length);
 }
 // Every shelf uses the same room/hold/bow/rupture grammar. Non-main hulls
 // settle first so genuine collapse there can admit valid main-shelf ribs;
 // a second finite pass revisits deferred ribs after settlement elsewhere.
 const ordered=wrecks.slice().sort((a,b)=>Number(a.componentId===main)-Number(b.componentId===main));
 for(let pass=0;pass<2;pass++)for(const wreck of ordered)for(const a of footprint(wreck.center,wreck.length,wreck.beam,wreck.horizontal,wreck.reverse))if(wreck.floorCells.includes(a.i)&&!f.wallMask[a.i]&&a.edge&&Math.abs(a.u-wreck.breach)>1&&Math.abs(a.u)>1&&(wreck.requiredHoldCandidate||hash(a.i,206,s)>[.2,.1,.58][floor-1])&&canBlock(f,a.i)){
  const id=initial.ids[a.i],total=initial.sizes.reduce((a,b)=>a+b,0);if(id===main&&(initial.sizes[main]-1)/(total-1)<minimumMainRegionShare)continue;
  f.wallMask[a.i]=1;f.floorMask[a.i]=0;f.wallMaterialMap[a.i]=hull;initial.sizes[id]--;wreck.wallCells.push(a.i);
 }
 // Marine growth settles along real deck edges without turning all nearby
 // sand/mineral ground into artificial biome by a large circular overlay.
 for(const i of cells)if(!occupied.has(i)&&ns(i).some(j=>occupied.has(j))&&hash(i,208,s)<.15)f.decorationMap[i]=weed;
 const possible=wrecks.filter(w=>w.componentId===main).flatMap(w=>w.interior.filter(i=>open(f,i)&&ns(i).every(j=>open(f,j))&&w.wallCells.length>=4).map(i=>({i,w}))),entries=cells.filter(i=>open(f,i)&&!occupied.has(i)&&ns(i).every(j=>open(f,j))&&initial.ids[i]===main);let spawn,destination,primary;
 for(const target of possible.sort((a,b)=>Number(b.w.requiredHoldCandidate)-Number(a.w.requiredHoldCandidate)||b.w.floorCells.length-a.w.floorCells.length||hash(a.i,209,s)-hash(b.i,209,s))){const d=distances(f,target.i),entry=entries.filter(i=>d[i]>=40).sort((a,b)=>Math.abs(d[a]-68)-Math.abs(d[b]-68)||a-b)[0];if(entry!==undefined){spawn=entry;destination=target.i;primary=target.w.roomId;break;}}
 if(spawn===undefined)fail('no reachable physical ship hold and distant seabed entry '+JSON.stringify({wrecks:wrecks.map(w=>({room:w.roomId,floors:w.floorCells.length,walls:w.wallCells.length})),possible:possible.length,entries:entries.length,main,originalSizes,remainingSizes:initial.sizes,minimumMainRegionShare}));
 for(const i of[spawn,destination])f.decorationMap[i]=0;
 const driftCells=cells.filter(i=>outputs.mask.value.data[i]&&f.decorationBindings[f.decorationMap[i]]?.asset==='core:decor-rope-coil');
 const projection={driftCells,revision:profile.source.projectionRevision,minimumMainRegionShare,possibleArrivalIndices:[endA,endB],mainComponentId:main,originalComponentSizes:originalSizes,remainingComponentSizes:initial.sizes,wrecks,rejected,primaryRoomId:primary,readonly,sedimentThreshold:cut};
 const rawSource={pipelineId:'PL12',bindingId:w.binding.bindingId,resourceRef:w.binding.sourceRef,sourceSeed:w.sourceSeed,nodeOrder:plain(w.executed.nodeOrder),trace:plain(w.executed.trace),work:plain(w.executed.budget.usage),limits:plain(w.executed.budget.limits),outputsSha256:digest(raw)};
 const r={schemaVersion:profile.schemaVersion,world:'W03',seed:s,floor,chapter:profile.chapters[floor-1],spawnIndex:spawn,destinationIndex:destination,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices:{[profile.destinationLandmarkId]:destination},sourceSha256:digest(profile.source),terrainSeal:terrainFingerprint(f),rawSource,rawOutputs:raw,projection,projectionSha256:digest(projection),semantics:'Real room-sized holds expanded to tapered ruptured timber hulls; original nearest-tunnel heading/drift and exact mask debris on untouched G23 seabed/abyss/K1; conditional burial and source-conditioned sediment; no diving or carved itinerary'};
 f.compatibility={...f.compatibility,oceanContent:r};parents.set(f,{seed:s,floor,sourceSha256:r.sourceSha256,rawSourceSha256:digest(rawSource),rawOutputsSha256:rawSource.outputsSha256,projectionSha256:r.projectionSha256});return r;
}
export function verifyWreckGraveyard(f,p,g,l){
 const r=f.compatibility?.oceanContent,parent=parents.get(f);
 if(!parent||r?.world!=='W03'||r.seed!==parent.seed||r.floor!==parent.floor||r.sourceSha256!==parent.sourceSha256||r.sourceSha256!==digest(p.source)||digest(r.rawSource)!==parent.rawSourceSha256||digest(r.rawOutputs)!==parent.rawOutputsSha256||r.rawSource.outputsSha256!==parent.rawOutputsSha256||r.projectionSha256!==parent.projectionSha256||digest(r.projection)!==parent.projectionSha256||r.terrainSeal!==terrainFingerprint(f))fail('actual Raw parent/source/projection/terrain witness differs');validateRaw(r.rawOutputs);
 if(g?.status!=='POSTWRITE_VERIFIED'||k1FinalMapSHA(f)!==g.finalMapSHA||g.spawn.y*64+g.spawn.x!==r.spawnIndex||g.target.y*64+g.target.x!==r.destinationIndex)fail('actual Goal detached from ship hold');
 for(const row of r.projection.readonly)if(readonlyKeys.some((k,n)=>f[k][row[0]]!==row[n+1]))fail('formal G23 water/K1 carrier was rewritten');
 for(const i of r.projection.driftCells)if(!r.rawOutputs.mask.value.data[i]||f.decorationBindings[f.decorationMap[i]]?.asset!=='core:decor-rope-coil')fail('actual tunnel-conditioned cargo drift lost');
 let hullWalls=0,deckCells=0;for(const w of r.projection.wrecks){for(const i of w.wallCells){if(!f.wallMask[i]||f.floorMask[i]||f.wallBindings[f.wallMaterialMap[i]]?.material!=='wall-wood')fail('actual source-derived hull wall lost');hullWalls++;}for(const i of w.floorCells){if(groundAt(f,i)!=='surface-wood-floor'||(!w.wallCells.includes(i)&&(!f.floorMask[i]||f.wallMask[i])))fail('actual source-derived ship deck lost');deckCells++;}}
 const primary=r.projection.wrecks.find(x=>x.roomId===r.projection.primaryRoomId),d=distances(f,r.spawnIndex),owners=new Map(),grounds={};let abyss=0;
 for(let i=0;i<4096;i++){if(open(f,i)&&d[i]>=0){owners.set(f.biomeMap[i],(owners.get(f.biomeMap[i])??0)+1);const m=groundAt(f,i);grounds[m]=(grounds[m]??0)+1;}abyss+=Number(f.wallMask[i]&&f.wallBindings[f.wallMaterialMap[i]]?.material==='surface-deep-water-as-wall');}
 const total=[...owners.values()].reduce((a,b)=>a+b,0),proof=l?.landmarks?.find(x=>x.id===p.destinationLandmarkId);
 if(!primary?.interior.includes(r.destinationIndex)||primary.wallCells.length<4||primary.floorCells.length<35||!proof?.reachable||objectAt(f,r.destinationIndex)!==p.landmarkAsset||d[r.destinationIndex]<40||[...owners.values()].filter(n=>n/total>.03).length<3)fail('physical cargo hold/ship hull/three biomes missing '+JSON.stringify({owners:[...owners],distance:d[r.destinationIndex],primary:primary?.roomId}));
 return{status:'POSTWRITE_VERIFIED',world:'W03',floor:r.floor,chapter:r.chapter,terrainSeal:r.terrainSeal,sourceSha256:r.sourceSha256,rawSource:r.rawSource,projectionSha256:r.projectionSha256,shipCount:r.projection.wrecks.length,reachableShipCount:r.projection.wrecks.filter(w=>w.floorCells.some(i=>open(f,i)&&d[i]>=0)).length,optionalNonmainShipCount:r.projection.wrecks.filter(w=>w.componentId!==r.projection.mainComponentId).length,shelfComposition:{mainComponentId:r.projection.mainComponentId,originalComponentSizes:r.projection.originalComponentSizes,remainingComponentSizes:r.projection.remainingComponentSizes,minimumLargestRegionRatio:r.projection.minimumMainRegionShare},sourceDriftCells:r.projection.driftCells.length,hullWalls,deckCells,buriedCells:r.projection.wrecks.reduce((n,w)=>n+w.buriedCells.length,0),abyssCells:abyss,readonlyCarrierCells:r.projection.readonly.length,grounds,biomeCount:owners.size,biomeShares:Object.fromEntries([...owners].map(([id,n])=>[id,n/total])),places:[{id:p.destinationLandmarkId,nameJa:p.places[0].nameJa,index:r.destinationIndex,distance:d[r.destinationIndex],asset:objectAt(f,r.destinationIndex),primaryRoomId:primary.roomId,holdDeckCells:primary.floorCells.length,physicalHullWalls:primary.wallCells.length}],finalMapSha256:g.finalMapSHA};
}
