// G34 is the district/valley/public-road authority. Raw PL13 packed parcels
// produce detached solid houses, open setbacks and exterior alley choices.
// Unlike T05's cove, the discovery space is the public/private outdoor edge.
import { normalizeBinding } from '../core-visuals/bindings.js';
import { canonicalMMESerialize, mmeSha256Hex } from './mme-contract.js';
import { k1FinalMapSHA } from './mme-k1-execution.js';
import { palette, paint, hash, field, writable, open, biomeOwners, distances, terrainFingerprint } from './mme-nature-fields.js';
const digest=v=>mmeSha256Hex(canonicalMMESerialize(v)),produced=new WeakMap();
const fail=m=>{const e=Error(m);e.code='E_URBAN_CONTENT';throw e;};
const adjacent=i=>[i%64?i-1:-1,i%64<63?i+1:-1,i>=64?i-64:-1,i<4032?i+64:-1].filter(i=>i>=0);
const cells=b=>{const out=[];for(let y=b.y;y<b.y+b.height;y++)for(let x=b.x;x<b.x+b.width;x++)out.push(y*64+x);return out;};
const around=(i,r)=>{const out=[];for(let y=Math.max(0,(i>>6)-r);y<=Math.min(63,(i>>6)+r);y++)for(let x=Math.max(0,i%64-r);x<=Math.min(63,i%64+r);x++)out.push(y*64+x);return out;};
const ground=(f,i)=>f.floorBindings[f.floorMaterialMap[i]]?.material;
const rawHash=r=>digest({type:r.type,bounds:r.value.bounds,width:r.value.width,height:r.value.height,data:Array.from(r.value.data)});
function largest(f){const seen=new Uint8Array(4096);let best=[];for(let i=0;i<4096;i++)if(open(f,i)&&!seen[i]){const q=[i];seen[i]=1;for(let h=0;h<q.length;h++)for(const j of adjacent(q[h]))if(open(f,j)&&!seen[j]){seen[j]=1;q.push(j);}if(q.length>best.length)best=q;}return best;}
function objectIndex(f,asset){const v=normalizeBinding('object',{asset,collision:'blocking'});if(!f.objectBindings.length)f.objectBindings.push(null);let n=f.objectBindings.findIndex((x,i)=>i&&JSON.stringify(x)===JSON.stringify(v));if(n<0){if(f.objectBindings.length>=256)fail('residential object budget');n=f.objectBindings.length;f.objectBindings.push(v);}return n;}
function roadDistance(mask){const d=new Int16Array(4096).fill(127),q=[];for(let i=0;i<4096;i++)if(mask[i]){d[i]=0;q.push(i);}for(let h=0;h<q.length;h++)for(const j of adjacent(q[h]))if(d[j]>d[q[h]]+1){d[j]=d[q[h]]+1;q.push(j);}return d;}
export function residentialGeometry(f,i,sc){const a=around(i,6),set=new Set(a);return{houses:sc.houses.filter(h=>h.wallCells.some(j=>set.has(j))).length,lanes:sc.corridorCells.filter(j=>set.has(j)).length,gardens:a.filter(j=>open(f,j)&&ground(f,j)==='surface-grass').length,pavement:a.filter(j=>open(f,j)&&ground(f,j)==='surface-stone-floor').length,publicRoad:sc.publicRoadCells.filter(j=>set.has(j)).length};}
export function produceResidentialLanes(f,o){
 const {profile,seed:s,floor}=o,w=o.typedSource,raw=w?.executed?.outputs?.map,packed=w?.executed?.outputs?.rooms;
 if(f.bounds.width!==64||f.bounds.height!==64||![1,2,3].includes(floor)||w?.binding?.bindingId!==profile.source.bindingId||w.binding.sourceRef!==profile.source.resourceRef||raw?.type!=='tile-map'||packed?.type!=='room-set'||raw.value.data.length!==4096||raw.value.width!==64||raw.value.height!==64||w.executed.nodeOrder.join(',')!=='packing,corridor'||packed.value.items.length>96||packed.value.margin!==1||raw.value.corridorWidth!==1)fail('W01 requires actual Raw PL13 packing and corridor');
 const p=palette(f),asphalt=p.ground('surface-paved-road'),paving=p.ground('surface-stone-floor'),grass=p.ground('surface-grass'),concrete=p.wall('wall-concrete'),owners=biomeOwners(f,['residential-parcel','public-pavement','garden-green']),originalDistrict=Array.from(f.biomeMap),publicRoadCells=Array.from({length:4096},(_,i)=>i).filter(i=>f.protectedRouteMask[i]&&open(f,i)),road=roadDistance(f.protectedRouteMask);
 const intent=o.plan?.settlementIntent,entrance=intent?.anchors?.find(a=>a.id==='entrance'),core=intent?.anchors?.find(a=>a.id==='core');if(!entrance||!core||![entrance.x,entrance.y,core.x,core.y].every(Number.isFinite))fail('actual G34 settlement anchors missing');const entranceLocal={x:entrance.x-f.bounds.x,y:entrance.y-f.bounds.y},carrier={entrance,core,intentHash:intent.computedIntentHash,entranceLocal};
 if(publicRoadCells.length<24)fail('actual G34 public road missing');
 const owned=Array.from({length:4096},(_,i)=>i).filter(i=>writable(f,o,i));
 // Correlated district fields govern the open ground; the original formal
 // biome distribution remains an input, rather than a new replacement map.
 for(const i of owned){const x=i%64,y=i>>6,green=field(x,y,s^8021,13)+hash(originalDistrict[i],1,s)*.20,kind=road[i]<=2?'public-pavement':green>(.61-.07*(floor-1))?'garden-green':'residential-parcel';paint(f,i,kind==='garden-green'?grass:kind==='public-pavement'?paving:asphalt);f.biomeMap[i]=owners[kind];}
 const domain=largest(f),domainSet=new Set(domain),origin=raw.value.bounds,membership=new Uint8Array(4096),rooms=packed.value.items.map((r,n)=>{const bounds={x:r.bounds.x-origin.x,y:r.bounds.y-origin.y,width:r.bounds.width,height:r.bounds.height};for(const i of cells(bounds))membership[i]=n+1;return{id:r.id,rawBounds:r.bounds,bounds,sourceIndex:n};});
 const corridorCells=owned.filter(i=>raw.value.data[i]&&!membership[i]);for(const i of corridorCells){paint(f,i,paving);f.biomeMap[i]=owners['public-pavement'];}
 if(corridorCells.length<24)fail('actual PL13 exterior corridor missing');
 const legal=rooms.filter(r=>cells(r.bounds).every(i=>writable(f,o,i)&&domainSet.has(i)));
 // The mandatory park is a real source parcel, not an invented marker. Its
 // location varies with packing, districts and the G34 public-road network.
 const initialEntry=domain.slice().sort((a,b)=>Math.hypot(a%64-entranceLocal.x,(a>>6)-entranceLocal.y)-Math.hypot(b%64-entranceLocal.x,(b>>6)-entranceLocal.y)||a-b)[0],entryDistances=distances(f,initialEntry);
 const parkWeight=r=>{const a=cells(r.bounds),center=a[Math.floor(a.length/2)],roadDistance=Math.min(...a.map(i=>road[i])),districtGreen=.6+hash(originalDistrict[center],8023,s);return Math.sqrt(a.length)*districtGreen/(1+roadDistance*.18);};
 const parkCandidates=legal.filter(r=>r.bounds.width>=3&&r.bounds.height>=3&&cells(r.bounds).every(i=>entryDistances[i]>=30)&&cells(r.bounds).some(i=>adjacent(i).some(j=>corridorCells.includes(j)||f.protectedRouteMask[j]))).sort((a,b)=>-Math.log(Math.max(1e-9,hash(a.sourceIndex,8024,s)))/parkWeight(a)+Math.log(Math.max(1e-9,hash(b.sourceIndex,8024,s)))/parkWeight(b));
 if(!parkCandidates.length)fail('no legal public pocket-park parcel');
 const park=parkCandidates[0],parkCells=cells(park.bounds),parkHalo=new Set(parkCells.flatMap(i=>around(i,1)).filter(i=>writable(f,o,i)&&!corridorCells.includes(i)));for(const i of parkHalo){paint(f,i,grass);f.biomeMap[i]=owners['garden-green'];}
 const houses=[],setbacks=[],rejected=[];
 for(const r of legal){if(r.id===park.id)continue;const a=cells(r.bounds),center=a[Math.floor(a.length/2)],district=hash(originalDistrict[center],8025,s),density=floor===1?.70:floor===2?.94:.56;
  if(hash(r.sourceIndex,8027,s)>density*(.68+district*.32))continue;
  // Frontage faces the nearest real public road, otherwise the Raw corridor.
  const b=r.bounds,edges=[{side:'north',line:a.filter(i=>(i>>6)===b.y)},{side:'south',line:a.filter(i=>(i>>6)===b.y+b.height-1)},{side:'west',line:a.filter(i=>i%64===b.x)},{side:'east',line:a.filter(i=>i%64===b.x+b.width-1)}];
  edges.sort((a,b)=>Math.min(...a.line.map(i=>road[i]))-Math.min(...b.line.map(i=>road[i]))||hash(a.line[0],8029,s)-hash(b.line[0],8029,s));const frontage=edges[0],depth=floor===2?1:(b.width>=5&&b.height>=4?2:1),footprint={...b};
  if(frontage.side==='north'){footprint.y+=depth;footprint.height-=depth;}else if(frontage.side==='south')footprint.height-=depth;else if(frontage.side==='west'){footprint.x+=depth;footprint.width-=depth;}else footprint.width-=depth;
  if(footprint.width<2||footprint.height<2)continue;const wallCells=cells(footprint),wallSet=new Set(wallCells),garden=a.filter(i=>!wallSet.has(i));
  for(const i of wallCells){paint(f,i,asphalt,concrete);f.biomeMap[i]=owners['residential-parcel'];}
  const d=distances(f,domain.find(i=>open(f,i)));if(domain.some(i=>open(f,i)&&d[i]<0)){for(const i of wallCells){paint(f,i,asphalt);f.biomeMap[i]=owners['residential-parcel'];}rejected.push(r.id);continue;}
  for(const i of garden){paint(f,i,grass);f.biomeMap[i]=owners['garden-green'];}
  houses.push({...r,footprint,wallCells,frontage:frontage.side});setbacks.push({roomId:r.id,cells:garden,frontage:frontage.side});
 }
 const sc={schemaVersion:'t08-residential-parcels-v1',houses,setbacks,corridorCells,publicRoadCells,park:{roomId:park.id,bounds:park.bounds,cells:parkCells,halo:[...parkHalo]},trees:[],admission:{sourceRooms:rooms.length,legalRooms:legal.length,houses:houses.length,disconnectionRejected:rejected.length},rawCorridorEdges:raw.value.corridorEdges};
 if(houses.length<2)fail('no residential house cluster survived G34 ownership');
 // Optional planting occurs only in green ground away from the Raw lanes,
 // public road and park approach. Each actual blocking tree gets a BFS guard.
 const laneSet=new Set(corridorCells),tree=objectIndex(f,'core:obstacle-broadleaf-tree'),planter=p.decor('planter-box');
 for(const i of owned){if(!open(f,i)||laneSet.has(i)||parkHalo.has(i)||road[i]<4||ground(f,i)!=='surface-grass')continue;const near=around(i,2),edges=near.filter(j=>f.wallMask[j]).length;if(edges<2||hash(i,8031,s)>.025*(floor===3?2:1))continue;
  f.objectMap[i]=tree;f.objectCollisionMask[i]=1;const d=distances(f,domain.find(j=>open(f,j)));if(domain.some(j=>open(f,j)&&d[j]<0)){f.objectMap[i]=0;f.objectCollisionMask[i]=0;continue;}sc.trees.push({index:i,asset:'core:obstacle-broadleaf-tree'});
 }
 for(const setback of setbacks)for(const i of setback.cells)if(!laneSet.has(i)&&hash(i,8033,s)<.09)f.decorationMap[i]=planter;
 const reachable=distances(f,domain.find(i=>open(f,i))),safe=owned.filter(i=>open(f,i)&&reachable[i]>=0&&adjacent(i).every(j=>open(f,j))),geometryCache=new Map(),geometry=i=>{let g=geometryCache.get(i);if(!g){g=residentialGeometry(f,i,sc);geometryCache.set(i,g);}return g;};
 const entries=safe.filter(i=>geometry(i).houses>0&&geometry(i).lanes>0).sort((a,b)=>Math.hypot(a%64-entranceLocal.x,(a>>6)-entranceLocal.y)-Math.hypot(b%64-entranceLocal.x,(b>>6)-entranceLocal.y)||a-b);
 if(!entries.length)fail('no safe residential entry');const spawnIndex=entries[0],d=distances(f,spawnIndex);
 // Park placement does not prescribe exploration order; spawn and all three
 // places are selected from the generated connected outdoor component.
 const parkSafe=safe.filter(i=>parkHalo.has(i));parkSafe.sort((a,b)=>d[b]-d[a]||a-b);const destinationIndex=parkSafe[0];
 const choose=(accept,score,used)=>safe.filter(i=>accept(geometry(i))&&used.every(j=>Math.abs(i%64-j%64)+Math.abs((i>>6)-(j>>6))>=7)).sort((a,b)=>score(geometry(b),b)-score(geometry(a),a)||a-b)[0];
 const corner=choose(g=>g.houses>=2&&g.lanes>=6,g=>g.houses*5+g.lanes,[spawnIndex,destinationIndex]),gate=choose(g=>g.houses>=1&&g.gardens>=14,(g,i)=>g.gardens+road[i],[spawnIndex,destinationIndex,corner].filter(Number.isInteger));
 if([destinationIndex,corner,gate].some(i=>!Number.isInteger(i))||d[destinationIndex]<24)fail('residential park/alley/garden contexts missing or collapsed '+JSON.stringify({houses:houses.length,parkSafe:parkSafe.length,distance:d[destinationIndex],corner,gate,spawnIndex}));
 const landmarkIndices={'pocket-park':destinationIndex,'lane-corner':corner,'garden-gate':gate};for(const i of [spawnIndex,...Object.values(landmarkIndices)])f.decorationMap[i]=0;
 const receipt={schemaVersion:profile.schemaVersion,world:'W01',floor,chapter:profile.chapters[floor-1],spawnIndex,destinationIndex,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices,terrainSeal:terrainFingerprint(f),sourceSha256:digest(profile.source),rawSource:{pipelineId:'PL13',bindingId:w.binding.bindingId,resourceRef:w.binding.sourceRef,sourceSeed:w.sourceSeed,outputHash:rawHash(raw),roomsHash:digest(packed),nodeOrder:w.executed.nodeOrder,work:w.executed.budget.usage,bounds:origin},rawRows:Array.from({length:64},(_,y)=>Array.from(raw.value.data.slice(y*64,y*64+64)).join('')),packedRooms:packed,landRows:Array.from({length:64},(_,y)=>Array.from(o.landMask.slice(y*64,y*64+64)).join('')),carrier,districtHash:digest(originalDistrict),publicRoadHash:digest(publicRoadCells),sidecar:sc,sidecarHash:digest(sc),authority:'formal G34 Voronoi/K1/public roads; identity projection of actual PL13 parcels/corridor; solid houses, open setbacks; no sea fill or itinerary carving'};
 f.compatibility={...f.compatibility,urbanContent:receipt};produced.set(f,digest(receipt));return receipt;
}
export function verifyResidentialLanes(f,p,goal,landmarks){
 const r=f.compatibility?.urbanContent;if(!r||produced.get(f)!==digest(r)||r.sourceSha256!==digest(p.source)||r.terrainSeal!==terrainFingerprint(f)||goal?.status!=='POSTWRITE_VERIFIED'||k1FinalMapSHA(f)!==goal.finalMapSHA||goal.spawn.y*64+goal.spawn.x!==r.spawnIndex||goal.target.y*64+goal.target.x!==r.destinationIndex)fail('residential source/terrain/goal parent changed');
 const sc=r.sidecar;if(!sc||digest(sc)!==r.sidecarHash||digest(sc.publicRoadCells)!==r.publicRoadHash||sc.houses.length<2)fail('residential sidecar changed');
 if(r.rawRows.length!==64||r.landRows.length!==64||[...r.rawRows,...r.landRows].some(v=>typeof v!=='string'||!/^[01]{64}$/.test(v)))fail('Raw/land witness shape changed');const data=Uint8Array.from(r.rawRows.join(''),Number),land=Uint8Array.from(r.landRows.join(''),Number);
 if(rawHash({type:'tile-map',value:{bounds:r.rawSource.bounds,width:64,height:64,data}})!==r.rawSource.outputHash||digest(r.packedRooms)!==r.rawSource.roomsHash)fail('Raw packing/corridor witness changed');
 const d=distances(f,r.spawnIndex),counts={},biomes=new Map();for(let i=0;i<4096;i++){if(!land[i]&&open(f,i))fail('G34 water ownership erased');if(open(f,i)){const m=ground(f,i);counts[m]=(counts[m]||0)+1;biomes.set(f.biomeMap[i],(biomes.get(f.biomeMap[i])||0)+1);}}
 for(const h of sc.houses){const source=r.packedRooms.value.items.find(v=>v.id===h.id);if(!source||digest(source.bounds)!==digest(h.rawBounds)||h.wallCells.some(i=>!cells(h.bounds).includes(i)||!data[i]||!f.wallMask[i]||f.wallBindings[f.wallMaterialMap[i]]?.material!=='wall-concrete'))fail('actual packed residential footprint erased');}
 for(const setback of sc.setbacks)if(!sc.houses.some(h=>h.id===setback.roomId)||setback.cells.some(i=>!f.floorMask[i]||f.wallMask[i]||(open(f,i)?d[i]<0:!sc.trees.some(t=>t.index===i))||ground(f,i)!=='surface-grass'))fail('real open residential setback erased');
 for(const i of sc.corridorCells)if(!data[i]||!open(f,i)||ground(f,i)!=='surface-stone-floor')fail('actual PL13 exterior alley erased');
 for(const i of sc.publicRoadCells)if(!f.protectedRouteMask[i]||!open(f,i))fail('actual G34 public road erased');
 for(const i of sc.park.halo)if(!open(f,i)||ground(f,i)!=='surface-grass'||d[i]<0)fail('actual pocket park erased');
 for(const t of sc.trees)if(f.objectBindings[f.objectMap[t.index]]?.asset!==t.asset||!f.objectCollisionMask[t.index])fail('real garden tree erased');
 const road=roadDistance(f.protectedRouteMask);
 const total=[...biomes.values()].reduce((a,b)=>a+b,0);if(biomes.size<3||Object.values(counts).filter(n=>n>=total*.03).length<3)fail('residential land uses lost extent');
 const places=p.places.map(place=>{const i=r.landmarkIndices[place.id],record=landmarks?.landmarks?.find(v=>v.id===place.id),geometry=residentialGeometry(f,i,sc);if(!Number.isInteger(i)||!open(f,i)||d[i]<0||f.objectBindings[f.objectMap[i]]?.asset!==place.asset||!record?.reachable)fail('real residential place missing: '+place.id);if(place.id==='pocket-park'&&!sc.park.halo.includes(i)||place.id==='lane-corner'&&(geometry.houses<2||geometry.lanes<6)||place.id==='garden-gate'&&(geometry.houses<1||geometry.gardens<14))fail('residential place detached from geometry');return{id:place.id,index:i,distance:d[i],asset:place.asset,geometry};});
 return{status:'POSTWRITE_VERIFIED',world:'W01',floor:r.floor,chapter:r.chapter,terrainSeal:r.terrainSeal,finalMapSha256:goal.finalMapSHA,sourceSha256:r.sourceSha256,places,grounds:counts,biomeCount:biomes.size,biomeShares:Object.fromEntries([...biomes].map(([id,n])=>[id,n/total])),houseCount:sc.houses.length,setbackCells:sc.setbacks.reduce((n,g)=>n+g.cells.length,0),laneCells:sc.corridorCells.length,publicRoadCells:sc.publicRoadCells.length,parkCells:sc.park.halo.length,parkBounds:sc.park.bounds,carrier:r.carrier,parkPublicRoadDistance:Math.min(...sc.park.halo.map(i=>road[i])),treeCount:sc.trees.length,admission:sc.admission,rawSource:r.rawSource,districtHash:r.districtHash,publicRoadHash:r.publicRoadHash,sidecarHash:r.sidecarHash};
}
