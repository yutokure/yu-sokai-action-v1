// W02 owns an explicit outdoor interpretation of genuine build-time PL27
// leaves. Each rectangle remains one parcel; grammar siblings share pedestrian
// edges. The E2 room-wall/door raster is provenance only, never a claimed road.
import { normalizeBinding } from '../core-visuals/bindings.js';
import { canonicalMMESerialize, mmeSha256Hex } from './mme-contract.js';
import { k1FinalMapSHA } from './mme-k1-execution.js';
import { palette, paint, hash, writable, open, biomeOwners, distances, terrainFingerprint } from './mme-nature-fields.js';
const digest = v => mmeSha256Hex(canonicalMMESerialize(v));
const produced = new WeakMap();
const fail = m => { const e = Error(m); e.code = 'E_URBAN_CONTENT'; throw e; };
const neighbors = i => [i%64?i-1:-1,i%64<63?i+1:-1,i>=64?i-64:-1,i<4032?i+64:-1].filter(i=>i>=0);
const rectCells = b => {const a=[];for(let y=b.y;y<b.y+b.height;y++)for(let x=b.x;x<b.x+b.width;x++)if(x>=0&&x<64&&y>=0&&y<64)a.push(y*64+x);return a;};
const around = (i,r) => rectCells({x:Math.max(0,i%64-r),y:Math.max(0,(i>>6)-r),width:Math.min(63,i%64+r)-Math.max(0,i%64-r)+1,height:Math.min(63,(i>>6)+r)-Math.max(0,(i>>6)-r)+1});
const material = (f,i) => f.floorBindings[f.floorMaterialMap[i]]?.material;
function objectBinding(f,asset){const value=normalizeBinding('object',{asset,collision:'blocking'});if(!f.objectBindings.length)f.objectBindings.push(null);let i=f.objectBindings.findIndex((v,n)=>n&&JSON.stringify(v)===JSON.stringify(value));if(i<0){if(f.objectBindings.length>=256)fail('estate object budget');i=f.objectBindings.length;f.objectBindings.push(value);}return i;}
function distanceFrom(mask){const d=new Int16Array(4096).fill(127),q=[];for(let i=0;i<4096;i++)if(mask[i]){d[i]=0;q.push(i);}for(let h=0;h<q.length;h++)for(const j of neighbors(q[h]))if(d[j]>d[q[h]]+1){d[j]=d[q[h]]+1;q.push(j);}return d;}
function component(f){const seen=new Uint8Array(4096);let best=[];for(let i=0;i<4096;i++)if(open(f,i)&&!seen[i]){const q=[i];seen[i]=1;for(let h=0;h<q.length;h++)for(const j of neighbors(q[h]))if(open(f,j)&&!seen[j]){seen[j]=1;q.push(j);}if(q.length>best.length)best=q;}return best;}
export function validateEstateSource(s){
 if(!s||Object.keys(s).sort().join(',')!=='converter,file,fileSha256,librarySha256,pipelineId,projectionRevision,stamps'||s.pipelineId!=='PL27'||s.file!=='authoring/mme/pipelines/stamps/pl27.stamps.json'||s.projectionRevision!=='pl27-estate-outdoor-v1'||s.stamps?.length!==2)fail('W02 requires genuine finite build-time PL27 feature source');
 // The closed revision pins the complete typed source, work counters, actual
 // feature lineage, E2 converter and interpretation. Builder checks the file,
 // and audit independently re-executes the actual Host kernel and converter.
 if(digest(s)!=='c03e2630008a0957d5aaeaedf52967e614a188ceb9f9809dc36e0e695f9eb942')fail('W02 build-time PL27 source/provenance differs');
 return s;
}
export function estateProjection(source,seed,carrier){
 validateEstateSource(source);
 const stamp=source.stamps[Math.floor(hash(82,27,seed)*source.stamps.length)],raw=stamp.raw.data;
 const minX=Math.min(...raw.map(r=>r.bounds.x)),maxX=Math.max(...raw.map(r=>r.bounds.x+r.bounds.width)),minY=Math.min(...raw.map(r=>r.bounds.y)),maxY=Math.max(...raw.map(r=>r.bounds.y+r.bounds.height));
 // Grid alignment is retained. Source leaves, including shared boundaries and
 // siblings, are transformed together; no freely scattered substitute rooms.
 const transform={stampId:stamp.id,mirror:hash(83,27,seed)>.5,turn:Math.floor(hash(84,27,seed)*4),width:48+Math.floor(hash(85,27,seed)*7),height:46+Math.floor(hash(86,27,seed)*9),centerX:carrier.core.x+2+Math.floor(hash(87,27,seed)*5),centerY:carrier.core.y+2+Math.floor(hash(88,27,seed)*5)};
 const point=(x,y)=>{let u=(x-minX)/(maxX-minX)-.5,v=(y-minY)/(maxY-minY)-.5;if(transform.mirror)u=-u;for(let t=0;t<transform.turn;t++)[u,v]=[-v,u];return{x:Math.round(transform.centerX+u*transform.width),y:Math.round(transform.centerY+v*transform.height)};};
 const parcels=raw.map((r,n)=>{const corners=[point(r.bounds.x,r.bounds.y),point(r.bounds.x+r.bounds.width,r.bounds.y+r.bounds.height)],x=Math.min(...corners.map(p=>p.x)),y=Math.min(...corners.map(p=>p.y)),width=Math.abs(corners[1].x-corners[0].x),height=Math.abs(corners[1].y-corners[0].y);return{id:r.id,parent:r.grammarParent,sourceIndex:n,rawBounds:r.bounds,bounds:{x,y,width,height}};});
 const edges=[];for(let a=0;a<parcels.length;a++)for(let b=a+1;b<parcels.length;b++){const x=parcels[a].bounds,y=parcels[b].bounds;if((x.x+x.width===y.x||y.x+y.width===x.x)&&Math.min(x.y+x.height,y.y+y.height)>Math.max(x.y,y.y)||(x.y+x.height===y.y||y.y+y.height===x.y)&&Math.min(x.x+x.width,y.x+y.width)>Math.max(x.x,y.x))edges.push({a:parcels[a].id,b:parcels[b].id,siblings:parcels[a].parent===parcels[b].parent});}
 return{stamp,transform,parcels,edges};
}
export function estateGeometry(f,i,sc){const set=new Set(around(i,6));return{slabs:sc.slabs.filter(s=>s.wallCells.some(j=>set.has(j))).length,walkCells:sc.walkCells.filter(j=>set.has(j)).length,gardenCells:sc.gardenCells.filter(j=>set.has(j)).length,roadCells:sc.vehicleCells.filter(j=>set.has(j)).length,bufferCells:sc.buffers.filter(b=>set.has(b.index)).length,serviceCells:sc.serviceCells.filter(j=>set.has(j)).length};}
// One generation owns these finite spatial summaries. Prefix sums count
// exactly the same radius-six neighborhoods as estateGeometry, avoiding a
// full array rescan for each safe candidate and each sort comparison.
function geometryReader(sc){
 const prefix=indices=>{const a=new Uint16Array(65*65);for(const i of indices)a[(1+(i>>6))*65+1+i%64]++;for(let y=1;y<=64;y++)for(let x=1;x<=64;x++)a[y*65+x]+=a[y*65+x-1]+a[(y-1)*65+x]-a[(y-1)*65+x-1];return a;};
 const sums=Object.fromEntries([['walkCells',sc.walkCells],['gardenCells',sc.gardenCells],['roadCells',sc.vehicleCells],['bufferCells',sc.buffers.map(b=>b.index)],['serviceCells',sc.serviceCells]].map(([k,a])=>[k,prefix(a)])),slabs=new Uint8Array(4096);
 for(const slab of sc.slabs){const influence=new Set();for(const i of slab.wallCells)for(const j of around(i,6))influence.add(j);for(const i of influence)slabs[i]++;}
 return i=>{const x0=Math.max(0,i%64-6),x1=Math.min(63,i%64+6)+1,y0=Math.max(0,(i>>6)-6),y1=Math.min(63,(i>>6)+6)+1,g={slabs:slabs[i]};for(const [key,a]of Object.entries(sums))g[key]=a[y1*65+x1]-a[y1*65+x0]-a[y0*65+x1]+a[y0*65+x0];return g;};
}
export function produceHousingEstate(f,o){
 const {profile,seed,floor}=o;validateEstateSource(profile.source);
 if(f.bounds.width!==64||f.bounds.height!==64||![1,2,3].includes(floor)||o.landMask?.length!==4096||o.semanticMask?.length!==4096)fail('W02 bounded formal context missing');
 const intent=o.plan?.settlementIntent,entrance=intent?.anchors?.find(a=>a.id==='entrance'),core=intent?.anchors?.find(a=>a.id==='core');if(!entrance||!core)fail('W02 actual G33 entrance/core authority missing');
 const carrier={entrance:{x:entrance.x-f.bounds.x,y:entrance.y-f.bounds.y},core:{x:core.x-f.bounds.x,y:core.y-f.bounds.y},intentHash:intent.computedIntentHash,architecture:o.plan?.regionAssignment?.architectureId??o.plan?.architecture?.resourceId??null};
 const {stamp,transform,parcels,edges}=estateProjection(profile.source,seed,carrier),p=palette(f),asphalt=p.ground('surface-paved-road'),paving=p.ground('surface-stone-floor'),grass=p.ground('surface-grass'),concrete=p.wall('wall-concrete'),owners=biomeOwners(f,['residential-parcel','public-pavement','garden-green']);
 const originalDistrict=Array.from(f.biomeMap),publicRoadCells=Array.from({length:4096},(_,i)=>i).filter(i=>f.protectedRouteMask[i]&&open(f,i)),roadDistance=distanceFrom(f.protectedRouteMask),owned=Array.from({length:4096},(_,i)=>i).filter(i=>writable(f,o,i));
 if(publicRoadCells.length<24)fail('W02 formal G33 arterial missing');
 for(const i of publicRoadCells){f.floorMaterialMap[i]=asphalt;f.biomeMap[i]=owners['public-pavement'];}
 const parcelAt=new Int8Array(4096).fill(-1),walkSet=new Set(),gardenSet=new Set(),vehicleSet=new Set(publicRoadCells),serviceSet=new Set(),slabs=[],rejections=[];
 for(const parcel of parcels)for(const i of rectCells(parcel.bounds))parcelAt[i]=parcel.sourceIndex;
 // Every source leaf has a shared pedestrian edge and a common interior. The
 // actual G33 arterial remains asphalt, with service ground on its land side.
 for(const i of owned){const n=parcelAt[i],b=parcels[n]?.bounds,x=i%64,y=i>>6,edge=b&&Math.min(x-b.x,b.x+b.width-1-x,y-b.y,b.y+b.height-1-y),isVehicle=roadDistance[i]<=1,isWalk=b&&edge<1,isGarden=b&&!isWalk&&!isVehicle;
  paint(f,i,isVehicle?asphalt:isWalk?paving:isGarden?grass:paving);f.biomeMap[i]=owners[isGarden?'garden-green':isVehicle?'residential-parcel':'public-pavement'];if(isVehicle)vehicleSet.add(i);else if(isWalk)walkSet.add(i);else if(isGarden)gardenSet.add(i);
 }
 const domain=component(f),domainSet=new Set(domain);
 for(const parcel of parcels){const b=parcel.bounds;if(b.width<6||b.height<6)continue;const center=(b.y+Math.floor(b.height/2))*64+b.x+Math.floor(b.width/2),district=originalDistrict[center];if(hash(parcel.sourceIndex,90,seed)>.67+hash(district,91,seed)*.28)continue;
  const horizontal=b.width>=b.height,side=hash(parcel.sourceIndex,92,seed)>.5,thickness=floor===3?2:3;
  const bar=horizontal?{x:b.x+2,y:side?b.y+b.height-2-thickness:b.y+2,width:b.width-4,height:thickness}:{x:side?b.x+b.width-2-thickness:b.x+2,y:b.y+2,width:thickness,height:b.height-4};
  const footprint=new Set(rectCells(bar));
  // Floor2 adds a real return wing. Floor3 removes that elbow and gives its
  // garden side to grove pockets; this is geometry, not palette metadata.
  if(floor===2){const wing=horizontal?{x:side?bar.x+bar.width-2:bar.x,y:side?bar.y-2:bar.y+bar.height,width:2,height:2}:{x:side?bar.x-2:bar.x+bar.width,y:side?bar.y+bar.height-2:bar.y,width:2,height:2};for(const i of rectCells(wing))if(rectCells(b).includes(i))footprint.add(i);}
  const wallCells=[...footprint];if(wallCells.length<6||wallCells.some(i=>!writable(f,o,i)||!domainSet.has(i)||walkSet.has(i)||roadDistance[i]<=2)){rejections.push({id:parcel.id,reason:'formal-land-road-or-shared-edge'});continue;}
  const backup=wallCells.map(i=>({i,floor:f.floorMask[i],wall:f.wallMask[i],fm:f.floorMaterialMap[i],wm:f.wallMaterialMap[i]}));for(const i of wallCells)paint(f,i,grass,concrete);
  const d=distances(f,domain.find(i=>open(f,i)));if(domain.some(i=>open(f,i)&&d[i]<0)){for(const v of backup){f.floorMask[v.i]=v.floor;f.wallMask[v.i]=v.wall;f.floorMaterialMap[v.i]=v.fm;f.wallMaterialMap[v.i]=v.wm;}rejections.push({id:parcel.id,reason:'whole-component-connectivity'});continue;}
  slabs.push({id:parcel.id,parent:parcel.parent,rawBounds:parcel.rawBounds,parcelBounds:b,bar,wallCells,horizontal,side,form:floor===2?'elbow':'slab'});
  for(const i of wallCells){gardenSet.delete(i);f.biomeMap[i]=owners['residential-parcel'];}
  // An actual rear service apron faces the nearest road; its width depends on
  // the Floor's use. It never consumes the shared pedestrian parcel boundary.
  const apronCandidates=rectCells(b).filter(i=>writable(f,o,i)&&open(f,i)&&!walkSet.has(i)&&around(i,2).some(j=>footprint.has(j))),apronRoad=Math.min(...apronCandidates.map(i=>roadDistance[i]));
  const apron=apronCandidates.filter(i=>roadDistance[i]<=apronRoad+(floor===2?2:1));
  for(const i of apron){paint(f,i,asphalt);gardenSet.delete(i);serviceSet.add(i);f.biomeMap[i]=owners['residential-parcel'];}
 }
 if(slabs.length<2)fail('W02 no admitted genuine PL27 residential slabs '+JSON.stringify({slabs:slabs.length,rejections}));
 // Vegetated road filters and optional grove pockets. All blocking admissions
 // preserve the entire connected walking component. Counts may be zero.
 const buffers=[],tree=objectBinding(f,'core:obstacle-broadleaf-tree'),grove=[];
 const candidates=owned.filter(i=>open(f,i)&&!walkSet.has(i)&&roadDistance[i]===(floor===1?3:2)&&hash(i,94,seed)<(floor===1?.18:.48));
 if(floor===3)candidates.push(...owned.filter(i=>gardenSet.has(i)&&open(f,i)&&hash(i,95,seed)<.055));
 for(const i of [...new Set(candidates)]){if(!gardenSet.has(i)||neighbors(i).some(j=>!open(f,j)))continue;f.objectMap[i]=tree;f.objectCollisionMask[i]=1;const d=distances(f,domain.find(j=>open(f,j)));if(domain.some(j=>open(f,j)&&d[j]<0)){f.objectMap[i]=0;f.objectCollisionMask[i]=0;continue;}const item={index:i,asset:'core:obstacle-broadleaf-tree',role:roadDistance[i]<=3?'road-filter':'court-grove'};buffers.push(item);if(item.role==='court-grove')grove.push(i);}
 const greenFilterCells=owned.filter(i=>gardenSet.has(i)&&roadDistance[i]===2);
 const edgeWalks=edges.map(e=>{const a=parcels.find(p=>p.id===e.a).sourceIndex,b=parcels.find(p=>p.id===e.b).sourceIndex;return{...e,cells:[...walkSet].filter(i=>parcelAt[i]===a&&neighbors(i).some(j=>parcelAt[j]===b)||parcelAt[i]===b&&neighbors(i).some(j=>parcelAt[j]===a))};});
 const sc={parcels,edges,edgeWalks,greenFilterCells,slabs,walkCells:[...walkSet].filter(i=>open(f,i)),gardenCells:[...gardenSet],vehicleCells:[...vehicleSet],serviceCells:[...serviceSet],publicRoadCells,buffers,grove,rejections};
 const safe=owned.filter(i=>open(f,i)&&neighbors(i).every(j=>open(f,j))),readGeometry=geometryReader(sc),memo=new Map(),geometry=i=>{if(!memo.has(i))memo.set(i,readGeometry(i));return memo.get(i);};
 const entryCandidates=safe.filter(i=>geometry(i).slabs>=1&&geometry(i).walkCells>=8),spawnIndex=entryCandidates.sort((a,b)=>Math.hypot(a%64-carrier.entrance.x,(a>>6)-carrier.entrance.y)-Math.hypot(b%64-carrier.entrance.x,(b>>6)-carrier.entrance.y)||a-b)[0];
 if(!Number.isInteger(spawnIndex))fail('W02 no formal entrance approach');const d=distances(f,spawnIndex);
 const courts=safe.filter(i=>gardenSet.has(i)&&d[i]>=24&&geometry(i).slabs>=1&&geometry(i).walkCells>=8).map(i=>({i,weight:(1+geometry(i).slabs)*(.5+hash(originalDistrict[i],96,seed))}));
 courts.sort((a,b)=>-Math.log(Math.max(1e-9,hash(a.i,97,seed)))/a.weight+Math.log(Math.max(1e-9,hash(b.i,97,seed)))/b.weight||a.i-b.i);const destinationIndex=courts[0]?.i;
 const choose=(predicate,used)=>safe.filter(i=>d[i]>=0&&used.every(j=>Math.abs(i%64-j%64)+Math.abs((i>>6)-(j>>6))>=7)&&predicate(geometry(i),i)).sort((a,b)=>hash(a,98,seed)-hash(b,98,seed)||a-b)[0];
 const gate=choose((g,i)=>g.walkCells>=10&&g.roadCells>=6&&g.gardenCells>=8,[spawnIndex,destinationIndex].filter(Number.isInteger)),service=choose(g=>g.slabs>=1&&g.serviceCells>=4,[spawnIndex,destinationIndex,gate].filter(Number.isInteger));
 if([destinationIndex,gate,service].some(i=>!Number.isInteger(i)))fail('W02 actual common/gate/service contexts missing '+JSON.stringify({slabs:slabs.length,courts:courts.length,spawnIndex,destinationIndex,gate,service}));
 const landmarkIndices={'shared-court':destinationIndex,'pedestrian-gate':gate,'service-edge':service};for(const i of [spawnIndex,...Object.values(landmarkIndices)])f.decorationMap[i]=0;
 const receipt={schemaVersion:profile.schemaVersion,world:'W02',floor,chapter:profile.chapters[floor-1],spawnIndex,destinationIndex,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices,terrainSeal:terrainFingerprint(f),sourceSha256:digest(profile.source),gameplaySeed:seed,carrier,transform,districtHash:digest(originalDistrict),landRows:Array.from({length:64},(_,y)=>Array.from(o.landMask.slice(y*64,y*64+64)).join('')),rawSource:{pipelineId:'PL27',execution:'build-time',stampId:stamp.id,sourceSeed:stamp.sourceSeed,outputHash:stamp.raw.outputHash,featuresHash:digest(stamp.raw.data),nodeOrder:stamp.nodeOrder,work:stamp.budgetUsage,converter:profile.source.converter,interpretationHash:stamp.interpretation.outputHash,projectionRevision:profile.source.projectionRevision},sidecar:sc,sidecarHash:digest(sc),authority:'formal G33 grid/coast/arterial and entrance/core; transformed actual PL27 leaf partitions become residential slabs, common gardens and shared pedestrian edges; E2 indoor door raster is not used'};
 f.compatibility={...f.compatibility,urbanContent:receipt};produced.set(f,digest(receipt));return receipt;
}
export function verifyHousingEstate(f,p,goal,landmarks){
 validateEstateSource(p.source);const r=f.compatibility?.urbanContent;
 if(!r||produced.get(f)!==digest(r)||r.sourceSha256!==digest(p.source)||r.terrainSeal!==terrainFingerprint(f)||goal?.status!=='POSTWRITE_VERIFIED'||k1FinalMapSHA(f)!==goal.finalMapSHA||goal.spawn.y*64+goal.spawn.x!==r.spawnIndex||goal.target.y*64+goal.target.x!==r.destinationIndex)fail('W02 source/terrain/goal parent differs');
 const source=estateProjection(p.source,r.gameplaySeed,r.carrier),sc=r.sidecar;if(digest(source.transform)!==digest(r.transform)||digest(source.parcels)!==digest(sc.parcels)||digest(source.edges)!==digest(sc.edges)||digest(sc)!==r.sidecarHash||sc.slabs.length<2)fail('W02 actual feature projection/lineage differs');
 const d=distances(f,r.spawnIndex),land=r.landRows.join('');for(let i=0;i<4096;i++)if(land[i]==='0'&&open(f,i))fail('W02 formal coast erased');
 for(const slab of sc.slabs)if(!sc.parcels.some(p=>p.id===slab.id&&p.parent===slab.parent&&digest(p.bounds)===digest(slab.parcelBounds))||slab.wallCells.some(i=>!f.wallMask[i]||f.wallBindings[f.wallMaterialMap[i]]?.material!=='wall-concrete'||!rectCells(slab.parcelBounds).includes(i)))fail('W02 actual source residential slab erased');
 for(const i of sc.walkCells)if(!open(f,i)||d[i]<0||material(f,i)!=='surface-stone-floor')fail('W02 shared pedestrian edge erased');
 for(const i of sc.vehicleCells)if(!open(f,i)||material(f,i)!=='surface-paved-road')fail('W02 actual vehicle ground erased');
 for(const i of sc.publicRoadCells)if(!open(f,i)||!f.protectedRouteMask[i])fail('W02 G33 arterial erased');
 for(const e of sc.edgeWalks)for(const i of e.cells)if(!sc.walkCells.includes(i)||!open(f,i))fail('W02 physical grammar-edge pedestrian connection erased');
 for(const i of sc.gardenCells)if(material(f,i)!=='surface-grass'||!f.floorMask[i]||f.wallMask[i]||open(f,i)&&d[i]<0)fail('W02 actual shared garden erased');
 for(const b of sc.buffers)if(f.objectBindings[f.objectMap[b.index]]?.asset!==b.asset||!f.objectCollisionMask[b.index])fail('W02 actual green filter erased');
 const biomes=new Map(),grounds={};for(let i=0;i<4096;i++)if(open(f,i)){biomes.set(f.biomeMap[i],(biomes.get(f.biomeMap[i])||0)+1);grounds[material(f,i)]=(grounds[material(f,i)]||0)+1;}const total=[...biomes.values()].reduce((a,b)=>a+b,0);if(biomes.size<3||[...biomes.values()].some(n=>n/total<.03))fail('W02 three formal land-use Biomes lost extent');
 const places=p.places.map(place=>{const i=r.landmarkIndices[place.id],g=estateGeometry(f,i,sc),record=landmarks?.landmarks?.find(v=>v.id===place.id);if(!open(f,i)||d[i]<0||f.objectBindings[f.objectMap[i]]?.asset!==place.asset||!record?.reachable)fail('W02 physical place absent '+place.id);if(place.id==='shared-court'&&(!sc.gardenCells.includes(i)||g.slabs<1||g.walkCells<8)||place.id==='pedestrian-gate'&&(g.walkCells<10||g.roadCells<6||g.gardenCells<8)||place.id==='service-edge'&&(g.slabs<1||g.serviceCells<4))fail('W02 physical place detached '+place.id);return{id:place.id,index:i,distance:d[i],asset:place.asset,geometry:g};});
 return{status:'POSTWRITE_VERIFIED',world:'W02',floor:r.floor,chapter:r.chapter,terrainSeal:r.terrainSeal,finalMapSha256:goal.finalMapSHA,sourceSha256:r.sourceSha256,places,grounds,biomeCount:biomes.size,biomeShares:Object.fromEntries([...biomes].map(([id,n])=>[id,n/total])),slabCount:sc.slabs.length,slabCells:sc.slabs.reduce((n,s)=>n+s.wallCells.length,0),walkCells:sc.walkCells.length,gardenCells:sc.gardenCells.length,vehicleCells:sc.vehicleCells.length,publicRoadCells:sc.publicRoadCells.length,greenFilterCells:sc.greenFilterCells.length,connectedSourceEdges:sc.edgeWalks.filter(e=>e.cells.length>0).length,connectedSiblingEdges:sc.edgeWalks.filter(e=>e.siblings&&e.cells.length>0).length,bufferCount:sc.buffers.length,groveCount:sc.grove.length,serviceCells:sc.serviceCells.length,rawSource:r.rawSource,carrier:r.carrier,transform:r.transform,districtHash:r.districtHash,sidecarHash:r.sidecarHash,sourceEdgeCount:sc.edges.length,siblingEdges:sc.edges.filter(e=>e.siblings).length,rejections:sc.rejections};
}
