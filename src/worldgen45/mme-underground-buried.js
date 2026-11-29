// An opt-in T12 writer: genuine packed paving survives across a coherent burial
// front. The front removes separating masonry, rather than furnishing rooms.
import {canonicalMMESerialize,mmeSha256Hex} from './mme-contract.js';
import {k1FinalMapSHA} from './mme-k1-execution.js';
import {palette,paint,open,hash,field,biomeOwners,distances,terrainFingerprint} from './mme-nature-fields.js';
const plain=v=>JSON.parse(JSON.stringify(v,(_,x)=>ArrayBuffer.isView(x)?Array.from(x):x));
const digest=v=>mmeSha256Hex(canonicalMMESerialize(plain(v)));
const fail=m=>{const e=Error('T12 buried: '+m);e.code='E_UNDERGROUND_CONTENT';throw e;};
const exact=(v,ks)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===ks.length&&ks.every(k=>Object.hasOwn(v,k));
export const buriedNeighbours=i=>[i%64?i-1:-1,i%64<63?i+1:-1,i>=64?i-64:-1,i<4032?i+64:-1].filter(j=>j>=0);
const around=(i,r)=>{const a=[];for(let y=Math.max(0,(i>>6)-r);y<=Math.min(63,(i>>6)+r);y++)for(let x=Math.max(0,i%64-r);x<=Math.min(63,i%64+r);x++)a.push(y*64+x);return a;};
export const buriedWritable=(f,o,i)=>i%64>0&&i%64<63&&(i>>6)>0&&(i>>6)<63&&o.landMask[i]&&!o.semanticMask[i]&&!f.protectedRouteMask[i];
const snapshot=(f,i)=>[f.floorMask[i],f.wallMask[i],f.objectCollisionMask[i],f.floorMaterialMap[i],f.wallMaterialMap[i],f.biomeMap[i]];
const material=(f,i)=>f.floorBindings[f.floorMaterialMap[i]]?.material;
export function validateUndergroundBuried(p,id=null){
 if(!exact(p,['schemaVersion','world','geographyPreset','chapters','destinationLandmarkId','landmarkAsset','places','source'])||p.schemaVersion!=='t12-underground-content-v1'||p.world!=='W06'||p.geographyPreset!=='G29'||id&&id!=='mme-12-06')fail('official World/G29 identity differs');
 if(!Array.isArray(p.chapters)||p.chapters.length!==3||p.chapters.some(v=>typeof v!=='string'||!v||v.length>80))fail('three finite Depth chapters required');
 if(p.destinationLandmarkId!=='strata-column'||p.landmarkAsset!=='core:obstacle-ruined-column'||!Array.isArray(p.places)||p.places.length!==1||!exact(p.places[0],['id','nameJa','asset'])||p.places[0].id!==p.destinationLandmarkId||p.places[0].asset!==p.landmarkAsset||typeof p.places[0].nameJa!=='string'||!p.places[0].nameJa)fail('physical stratal ruined column required');
 const s=p.source;if(!exact(s,['pipelineId','file','fileSha256','bindingId','resourceRef','projectionRevision'])||s.pipelineId!=='PL13'||s.file!=='authoring/mme/pipelines/pipeline-library.v1.json'||!/^[a-f0-9]{64}$/.test(s.fileSha256)||s.bindingId!=='w06-buried-streets'||s.resourceRef!=='mega-mega-expansion-t12:pl13-buried-streets'||s.projectionRevision!=='pl13-buried-boundary-v1')fail('genuine PL13 source identity required');return p;
}
function actualSource(p,w){
 if(w?.binding?.bindingId!==p.source.bindingId||w.binding.sourceRef!==p.source.resourceRef||Object.keys(w.binding.scope).length||Object.keys(w.binding.patchPolicy).length||w.binding.executionContract?.purpose!=='preserve-raw'||w.executed?.mode!=='raw'||w.executed.context?.generationIdentityVersion!=='mme-generation-v2')fail('actual empty-scope Raw PL13 source missing');
 const out=w.executed.outputs,map=out?.map,rooms=out?.rooms;
 if(w.executed.context.bounds?.width!==64||w.executed.context.bounds?.height!==64||map?.type!=='tile-map'||map.value.width!==64||map.value.height!==64||map.value.data.length!==4096||map.value.data.some(v=>v!==0&&v!==1)||digest(map.value.bounds)!==digest(w.executed.context.bounds)||rooms?.type!=='room-set'||!Array.isArray(rooms.value.items)||!rooms.value.items.length||w.executed.nodeOrder.join(',')!=='packing,corridor')fail('actual PL13 map/rooms/bounds/graph differ');
 for(const room of rooms.value.items)if(!Number.isSafeInteger(room.bounds.x)||!Number.isSafeInteger(room.bounds.y)||room.bounds.width<3||room.bounds.width>6||room.bounds.height<3||room.bounds.height>5)fail('actual packed room dimensions differ');return w;
}
const rawReceipt=w=>({pipelineId:'PL13',bindingId:w.binding.bindingId,resourceRef:w.binding.sourceRef,sourceSeed:w.sourceSeed,nodeOrder:w.executed.nodeOrder,trace:plain(w.executed.trace),work:plain(w.executed.budget.usage),context:plain(w.executed.context),outputsSha256:digest(w.executed.outputs)});
export function buriedComponents(f){const seen=new Uint8Array(4096),out=[];for(let i=0;i<4096;i++)if(open(f,i)&&!seen[i]){const q=[i];seen[i]=1;for(let h=0;h<q.length;h++)for(const j of buriedNeighbours(q[h]))if(open(f,j)&&!seen[j]){seen[j]=1;q.push(j);}out.push(q);}return out;}
export function buriedSourceDistance(mask){const d=new Int16Array(4096).fill(127),q=[];for(let i=0;i<4096;i++)if(mask[i]){d[i]=0;q.push(i);}for(let h=0;h<q.length;h++)for(const j of buriedNeighbours(q[h]))if(d[j]>d[q[h]]+1){d[j]=d[q[h]]+1;q.push(j);}return Array.from(d);}
export function registerBuriedSource(rawMap,rooms,bounds,landMask){
 const land=Array.from({length:4096},(_,i)=>i).filter(i=>landMask[i]),xs=land.map(i=>i%64),ys=land.map(i=>i>>6),rx=rooms.map(r=>[r.bounds.x-bounds.x,r.bounds.x-bounds.x+r.bounds.width-1]).flat(),ry=rooms.map(r=>[r.bounds.y-bounds.y,r.bounds.y-bounds.y+r.bounds.height-1]).flat();
 const offset={x:Math.round((Math.min(...xs)+Math.max(...xs)-Math.min(...rx)-Math.max(...rx))/2),y:Math.round((Math.min(...ys)+Math.max(...ys)-Math.min(...ry)-Math.max(...ry))/2)},map=new Uint8Array(4096),roomMask=new Uint8Array(4096),sourceIndex=new Int16Array(4096).fill(-1);
 for(let i=0;i<4096;i++){const x=i%64-offset.x,y=(i>>6)-offset.y;if(x>=0&&x<64&&y>=0&&y<64){sourceIndex[i]=y*64+x;map[i]=rawMap[y*64+x];}}
 const projectedRooms=rooms.map(room=>({...room,bounds:{...room.bounds,x:room.bounds.x+offset.x,y:room.bounds.y+offset.y}}));
 for(const {bounds:room} of projectedRooms)for(let y=room.y-bounds.y;y<room.y-bounds.y+room.height;y++)for(let x=room.x-bounds.x;x<room.x-bounds.x+room.width;x++)if(x>=0&&x<64&&y>=0&&y<64)roomMask[y*64+x]=1;
 return{offset,map:Array.from(map),roomMask:Array.from(roomMask),sourceIndex:Array.from(sourceIndex),projectedRooms,rule:'Single integer translation: actual packed-room bbox center aligned to actual formal-land bbox center. No candidate search, rotation, scale, retry or goal input. Clip outside64 bounds; formal owners remain read-only.'};
}
export function buriedFields(view,seed){
 const read=name=>{const entry=Object.entries(view.fieldSnapshots).find(([id])=>id.endsWith('-x-'+name)||id.endsWith(':'+name)||id.endsWith('-'+name));const a=Array.from((entry?.[1].value??entry?.[1])?.data??[]);if(a.length!==4096||a.some(v=>!Number.isFinite(v)))fail('actual G29 '+name+' field missing');return a;};
 const continentality=read('continentality'),shellOuter=read('shell-outer'),shellInner=read('shell-inner'),gate=read('gate'),facility=read('facility');
 const burial=continentality.map((v,i)=>.60*field(i%64,i>>6,seed^12613,23)+.25*field(i%64,i>>6,seed^12619,8)+.15*v);
 return {continentality,shellOuter,shellInner,gate,facility,burial};
}
export function buriedPlaceGeometry(f,i,rawMap,streetMask,caveMask){const near=around(i,4);return {pavedCells:near.filter(j=>streetMask[j]&&open(f,j)&&material(f,j)==='surface-cobblestone').length,cavernCells:near.filter(j=>caveMask[j]&&open(f,j)&&material(f,j)==='surface-rough-rock').length,masonryCells:near.filter(j=>f.wallMask[j]&&f.wallBindings[f.wallMaterialMap[j]]?.material==='wall-brick').length,actualPackedCells:near.filter(j=>rawMap[j]).length};}
export function produceUndergroundBuried(f,o){
 const {profile,seed,floor}=o;validateUndergroundBuried(profile);if(f.bounds.width!==64||f.bounds.height!==64||![1,2,3].includes(floor))fail('finite64-cell three-Floor buried city required');
 const w=actualSource(profile,o.typedSource),rawMap=Array.from(w.executed.outputs.map.value.data),rooms=plain(w.executed.outputs.rooms.value.items),fields=buriedFields(o.view,seed),burial=fields.burial,registration=registerBuriedSource(rawMap,rooms,f.bounds,o.landMask),registeredMap=registration.map,sourceDistance=buriedSourceDistance(registeredMap);
 const cells=Array.from({length:4096},(_,i)=>i).filter(i=>buriedWritable(f,o,i)),owned=Array.from({length:4096},(_,i)=>i).filter(i=>!buriedWritable(f,o,i)),ownershipWitness=owned.map(i=>[i,...snapshot(f,i)]);
 if(cells.length<500||!owned.some(i=>o.semanticMask[i]))fail('actual G29 nested-shell ownership missing');
 const sorted=cells.filter(i=>registeredMap[i]).sort((a,b)=>burial[a]-burial[b]||a-b);if(sorted.length<100)fail('registered packed floor has insufficient actual land overlap');const front=burial[sorted[Math.floor(sorted.length*(.73-.12*(floor-1)))]],siltStart=burial[sorted[Math.floor(sorted.length*(.55-.11*(floor-1)))]];
 const p=palette(f),paving=p.ground('surface-cobblestone'),silt=p.ground('surface-sand'),cave=p.ground('surface-rough-rock'),brick=p.wall('wall-brick'),rock=p.wall('wall-cave-rock'),rubble=p.decor('rubble'),pebbles=p.decor('pebble-cluster'),owners=biomeOwners(f,['exposed-paving','silt-apron','cavern-cut']);
 const roomMask=registration.roomMask;
 const streetMask=new Uint8Array(4096),caveMask=new Uint8Array(4096),masonryIndices=[],rockIndices=[],openedPartitionIndices=[];
 // Every genuine PL13 floor survives. Only unowned separating wall cells are
 // transformed: exposed brick, silt-cut open ground or organic cavern rock.
 for(const i of cells){
  const exposed=burial[i]<siltStart,buried=burial[i]>=front;
  if(!registeredMap[i]&&exposed&&sourceDistance[i]<=1&&registration.sourceIndex[i]>=0){paint(f,i,paving,brick);masonryIndices.push(i);}
  else if(!registeredMap[i]&&(exposed||buried&&field(i%64,i>>6,seed^12623,6)>.76)){paint(f,i,cave,rock);rockIndices.push(i);}
  else{paint(f,i,exposed?paving:buried?cave:silt);if(exposed)streetMask[i]=1;if(buried)caveMask[i]=1;if(!registeredMap[i])openedPartitionIndices.push(i);}
 }
 const banks=buriedComponents(f),major=banks.reduce((a,b)=>a.length>=b.length?a:b,[]),walkable=banks.reduce((n,c)=>n+c.length,0);
 // These World-only Biomes follow the physical exposure front. Their floor
 // materials remain directly inspectable; formal G29 owners stay untouched.
 const habitatThresholds=[];for(const bank of banks){const editable=bank.filter(i=>buriedWritable(f,o,i)),counts={paving:0,silt:0,cavern:0};for(const i of editable){const kind=burial[i]<siltStart?'exposed-paving':burial[i]>=front?'cavern-cut':'silt-apron';f.biomeMap[i]=owners[kind];counts[kind==='exposed-paving'?'paving':kind==='cavern-cut'?'cavern':'silt']++;}habitatThresholds.push({cells:bank.length,editable:editable.length,siltStart,front,counts});}
 let journey;const geometry=new Map(),geo=i=>{if(!geometry.has(i))geometry.set(i,buriedPlaceGeometry(f,i,registeredMap,streetMask,caveMask));return geometry.get(i);};
 for(const bank of banks.slice().sort((a,b)=>b.length-a.length||a[0]-b[0])){if(bank.length<246)continue;const safe=bank.filter(i=>buriedWritable(f,o,i)&&buriedNeighbours(i).length===4&&buriedNeighbours(i).every(j=>open(f,j))),focus=safe.filter(i=>geo(i).pavedCells>=3&&geo(i).cavernCells>=3&&geo(i).masonryCells>=1).sort((a,b)=>Math.abs(burial[a]-front)-Math.abs(burial[b]-front)||hash(a,12629,seed)-hash(b,12629,seed));
  for(const destinationIndex of focus){const d=distances(f,destinationIndex),entries=safe.slice().sort((a,b)=>d[b]-d[a]||a-b);if(d[entries[0]]>=40){journey={spawnIndex:entries[0],destinationIndex,journeyComponentCells:bank.length};break;}}if(journey)break;
 }
 if(!journey)fail('no completed-terrain street/cavern contact '+JSON.stringify({front,masonry:masonryIndices.length,street:streetMask.reduce((a,b)=>a+b,0),cave:caveMask.reduce((a,b)=>a+b,0),components:banks.map(c=>c.length)}));
 const reserved=new Set([journey.spawnIndex,journey.destinationIndex]),detailIndices=[];
 for(const i of cells)if(open(f,i)&&!reserved.has(i)){const cut=buriedNeighbours(i).some(j=>f.wallMask[j]);if(hash(i,12631,seed)<(cut?.12:roomMask[i]?.008:.025)){f.decorationMap[i]=burial[i]<front?rubble:pebbles;detailIndices.push(i);}}
 for(const i of reserved)f.decorationMap[i]=0;
 const r={schemaVersion:profile.schemaVersion,world:'W06',floor,chapter:profile.chapters[floor-1],...journey,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices:{[profile.destinationLandmarkId]:journey.destinationIndex},terrainSeal:terrainFingerprint(f),sourceSha256:digest(profile.source),rawSource:rawReceipt(w),rawMap,registeredMap,registration,landMask:Array.from(o.landMask),sourceDistance,rooms,roomMask:Array.from(roomMask),streetMask:Array.from(streetMask),caveMask:Array.from(caveMask),fields,fieldsSha256:digest(fields),ownershipWitness,masonryIndices,rockIndices,openedPartitionIndices,habitatThresholds,dominantBankIndices:major,detailIndices,projectionSeed:seed,front,siltStart,semantics:'G29 real continentality shells, K1 ridge, gates, nested zoning and settlement access stay upstream. Actual PL13 packed paving is registered by a single source/land bbox translation and survives; a coherent burial field physically opens separating masonry into silt and cavern ground. Depth advances that front. Empty former courts are intentional quiet spaces, without furniture or landmark quotas. Endpoints are chosen after terrain, without source retry or route carving.'};f.compatibility={...f.compatibility,undergroundContent:r};return r;
}
export function verifyUndergroundBuried(f,p,goal,landmarks,typedSource){
 validateUndergroundBuried(p);const r=f.compatibility?.undergroundContent;if(!r||r.world!=='W06'||r.terrainSeal!==terrainFingerprint(f)||r.sourceSha256!==digest(p.source)||goal?.status!=='POSTWRITE_VERIFIED'||goal.finalMapSHA!==k1FinalMapSHA(f)||goal.spawn.y*64+goal.spawn.x!==r.spawnIndex||goal.target.y*64+goal.target.x!==r.destinationIndex)fail('final buried terrain/source/Goal seal differs');
 const w=actualSource(p,typedSource);if(digest(rawReceipt(w))!==digest(r.rawSource)||digest(w.executed.outputs.map.value.data)!==digest(r.rawMap)||digest(w.executed.outputs.rooms.value.items)!==digest(r.rooms))fail('captured actual PL13 outputs/trace/work/context changed');
 if(digest(registerBuriedSource(r.rawMap,r.rooms,f.bounds,r.landMask))!==digest(r.registration)||digest(r.registeredMap)!==digest(r.registration.map)||digest(r.roomMask)!==digest(r.registration.roomMask))fail('actual registered source transform differs');
 if(digest(buriedSourceDistance(r.registeredMap))!==digest(r.sourceDistance))fail('actual packed-footprint distance differs');
 if(digest(r.fields)!==r.fieldsSha256||r.front<=r.siltStart||r.floor<1||r.floor>3)fail('G29/burial field witness differs');
 if(!r.ownershipWitness?.length||r.ownershipWitness.some(([i,...v])=>JSON.stringify(snapshot(f,i))!==JSON.stringify(v)))fail('protected G29 shell/gate ownership changed');
 const owned=new Set(r.ownershipWitness.map(v=>v[0])),masonry=[],rocks=[],opened=[],street=[],cave=[];
 for(let i=0;i<4096;i++)if(!owned.has(i)){const exposed=r.fields.burial[i]<r.siltStart,buried=r.fields.burial[i]>=r.front,rock=!r.registeredMap[i]&&(exposed&&(r.sourceDistance[i]>1||r.registration.sourceIndex[i]<0)||buried&&field(i%64,i>>6,r.projectionSeed^12623,6)>.76);
  if(!r.registeredMap[i]&&exposed&&r.sourceDistance[i]<=1&&r.registration.sourceIndex[i]>=0){masonry.push(i);if(!f.wallMask[i]||f.wallBindings[f.wallMaterialMap[i]]?.material!=='wall-brick')fail('actual exposed masonry missing');}
  else if(rock){rocks.push(i);if(!f.wallMask[i]||f.wallBindings[f.wallMaterialMap[i]]?.material!=='wall-cave-rock')fail('actual cavern rock missing');}
  else{if(!open(f,i)||material(f,i)!==(exposed?'surface-cobblestone':buried?'surface-rough-rock':'surface-sand'))fail('actual packed paving/burial/cavern floor missing');if(exposed)street.push(i);if(buried)cave.push(i);if(!r.registeredMap[i])opened.push(i);}
 }
 if(!masonry.length||!street.length||!cave.length||digest(masonry)!==digest(r.masonryIndices)||digest(rocks)!==digest(r.rockIndices)||digest(opened)!==digest(r.openedPartitionIndices)||digest(street)!==digest(r.streetMask.flatMap((v,i)=>v?[i]:[]))||digest(cave)!==digest(r.caveMask.flatMap((v,i)=>v?[i]:[])))fail('exact physical street/cavern partition differs');
 const d=distances(f,r.spawnIndex),reachable=Array.from({length:4096},(_,i)=>i).filter(i=>d[i]>=0),biomes=new Map();for(const i of reachable)biomes.set(f.biomeMap[i],(biomes.get(f.biomeMap[i])??0)+1);
 const xs=reachable.map(i=>i%64),ys=reachable.map(i=>i>>6),span={x:Math.max(...xs)-Math.min(...xs),y:Math.max(...ys)-Math.min(...ys)},geo=buriedPlaceGeometry(f,r.destinationIndex,r.registeredMap,r.streetMask,r.caveMask),record=landmarks?.landmarks?.find(row=>row.id===p.destinationLandmarkId),asset=f.objectBindings[f.objectMap[r.destinationIndex]]?.asset;
 if(reachable.length!==r.journeyComponentCells||reachable.length<246||span.x<19||span.y<19||d[r.destinationIndex]<40||[...biomes.values()].filter(n=>n/reachable.length>=.03).length<3||!record?.reachable||asset!==p.landmarkAsset||geo.pavedCells<3||geo.cavernCells<3||geo.masonryCells<1)fail('broad reachable stratal contact/three meaningful habitats missing');
 const edges=[];for(const i of reachable)if(r.streetMask[i])for(const j of buriedNeighbours(i))if(r.caveMask[j]&&d[j]>=0)edges.push([i,j]);
 // The transitional silt apron can separate pure paving and pure cavern cells;
 // actual walkable boundary includes paving→silt and silt→cavern contacts.
 const boundary=[];for(const i of reachable)if(r.streetMask[i])for(const j of buriedNeighbours(i))if(!owned.has(j)&&d[j]>=0&&!r.streetMask[j])boundary.push([i,j]);
 if(!boundary.length)fail('no actual reachable street/burial boundary');
 return {status:'POSTWRITE_VERIFIED',world:'W06',floor:r.floor,chapter:r.chapter,sourceSha256:r.sourceSha256,rawSource:r.rawSource,packedRooms:r.rooms.length,masonryCells:masonry.length,cavernRockCells:rocks.length,openedPartitionCells:opened.length,pavedCells:street.length,cavernCells:cave.length,reachableBoundaryEdges:boundary.length,directStreetCavernEdges:edges.length,ownershipWitnessCells:r.ownershipWitness.length,walkable:buriedComponents(f).reduce((n,c)=>n+c.length,0),dominantOpen:r.dominantBankIndices.filter(i=>open(f,i)).length,journeyComponentCells:reachable.length,journeySpan:span,journeyDiameterLowerBound:Math.max(...d),biomeCount:biomes.size,biomeShares:Object.fromEntries([...biomes].map(([id,n])=>[id,n/reachable.length])),detailCells:r.detailIndices.length,places:[{...p.places[0],index:r.destinationIndex,distance:d[r.destinationIndex],asset,geometry:geo}],terrainSeal:r.terrainSeal,finalMapSHA:goal.finalMapSHA};
}
