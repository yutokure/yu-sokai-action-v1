// G08's actual macro coast is the shore authority. PL13 packed rooms become
// discrete houses in an outdoor village; its actual corridors remain lanes.
// No sea fill, prescribed itinerary, or generic interior-city replacement.
import { normalizeBinding } from '../core-visuals/bindings.js';
import { canonicalMMESerialize, mmeSha256Hex } from './mme-contract.js';
import { k1FinalMapSHA } from './mme-k1-execution.js';
import { palette, paint, hash, field, writable, open, biomeOwners, distances, terrainFingerprint } from './mme-nature-fields.js';

const digest=v=>mmeSha256Hex(canonicalMMESerialize(v)), produced=new WeakMap();
const fail=message=>{const e=Error(message);e.code='E_JAPANESE_CONTENT';throw e;};
const adjacent=i=>[i%64?i-1:-1,i%64<63?i+1:-1,i>=64?i-64:-1,i<4032?i+64:-1].filter(i=>i>=0);
const around=(i,r)=>{const out=[];for(let y=Math.max(0,(i>>6)-r);y<=Math.min(63,(i>>6)+r);y++)for(let x=Math.max(0,i%64-r);x<=Math.min(63,i%64+r);x++)out.push(y*64+x);return out;};
const cellsOf=b=>{const out=[];for(let y=b.y;y<b.y+b.height;y++)for(let x=b.x;x<b.x+b.width;x++)out.push(y*64+x);return out;};
const perimeter=b=>cellsOf(b).filter(i=>i%64===b.x||i%64===b.x+b.width-1||(i>>6)===b.y||(i>>6)===b.y+b.height-1);
const ground=(f,i)=>f.floorBindings[f.floorMaterialMap[i]]?.material;
const rawHash=r=>digest({type:r.type,bounds:r.value.bounds,width:r.value.width,height:r.value.height,data:Array.from(r.value.data)});
function point(x,y,t){if(t>=4)x=63-x;for(let n=0;n<t%4;n++)[x,y]=[63-y,x];return{x,y};}
function transformedBounds(b,origin,t){const x=b.x-origin.x,y=b.y-origin.y,ps=[point(x,y,t),point(x+b.width-1,y,t),point(x,y+b.height-1,t),point(x+b.width-1,y+b.height-1,t)];
  const xs=ps.map(p=>p.x),ys=ps.map(p=>p.y);return{x:Math.min(...xs),y:Math.min(...ys),width:Math.max(...xs)-Math.min(...xs)+1,height:Math.max(...ys)-Math.min(...ys)+1};}
function components(f){const out=[],seen=new Uint8Array(4096);for(let i=0;i<4096;i++)if(open(f,i)&&!seen[i]){const q=[i];seen[i]=1;for(let h=0;h<q.length;h++)for(const j of adjacent(q[h]))if(open(f,j)&&!seen[j]){seen[j]=1;q.push(j);}out.push(q);}return out.sort((a,b)=>b.length-a.length||a[0]-b[0]);}
function sameComponent(f,domain){const remaining=domain.filter(i=>open(f,i));if(!remaining.length)return false;const d=distances(f,remaining[0]);return remaining.every(i=>d[i]>=0);}
function objectIndex(f,asset){const v=normalizeBinding('object',{asset,collision:'blocking'});if(!f.objectBindings.length)f.objectBindings.push(null);let n=f.objectBindings.findIndex((x,i)=>i&&JSON.stringify(x)===JSON.stringify(v));if(n<0){if(f.objectBindings.length>=256)fail('cove object binding budget');n=f.objectBindings.length;f.objectBindings.push(v);}return n;}
export function coveGeometry(f,i,sidecar,land){const a=around(i,6),set=new Set(a);return{
  water:a.filter(j=>!land[j]&&!open(f,j)).length,quay:a.filter(j=>open(f,j)&&ground(f,j)==='surface-gravel').length,
  yard:a.filter(j=>open(f,j)&&ground(f,j)==='surface-sand').length,green:a.filter(j=>open(f,j)&&ground(f,j)==='surface-grass').length,
  houses:sidecar.houses.filter(h=>cellsOf(h.bounds).some(j=>set.has(j))).length,
  doors:sidecar.doors.filter(d=>set.has(d.index)).length,lanes:sidecar.corridorCells.filter(j=>set.has(j)).length,
  timber:a.filter(j=>f.wallMask[j]&&f.wallBindings[f.wallMaterialMap[j]]?.material==='wall-wood').length};}

export function produceCoveVillage(f,o){
  const {profile,seed:s,floor}=o,w=o.typedSource,raw=w?.executed?.outputs?.map,packed=w?.executed?.outputs?.rooms;
  const macro=o.view?.landmassSnapshot,coast=macro?.value?.coastDistances,interior=macro?.value?.interiorDistances,land=macro?.value?.data;
  if(f.bounds.width!==64||f.bounds.height!==64||![1,2,3].includes(floor)||w?.binding?.bindingId!==profile.source.bindingId||w.binding.sourceRef!==profile.source.resourceRef
    ||raw?.type!=='tile-map'||packed?.type!=='room-set'||raw.value.data.length!==4096||raw.value.width!==64||raw.value.height!==64
    ||w.executed.nodeOrder.join(',')!=='packing,corridor'||packed.value.items.length>96||packed.value.margin!==1||raw.value.corridorWidth!==1)fail('W03 requires the actual bounded Raw PL13 room/corridor output');
  if(macro?.type!=='binary-mask'||macro.value.kind!=='peninsula-world'||land?.length!==4096||coast?.length!==4096||interior?.length!==4096
    ||Array.from(coast).some(v=>!Number.isFinite(v)||v<0)||Array.from(interior).some(v=>!Number.isFinite(v)||v<0)||Array.from(land).some((v,i)=>v!==o.landMask[i]))fail('W03 requires actual G08 peninsula land and coast samples');
  const p=palette(f),quay=p.ground('surface-gravel'),yard=p.ground('surface-sand'),green=p.ground('surface-grass'),timber=p.ground('surface-wood-floor'),wood=p.wall('wall-wood'),
    owners=biomeOwners(f,['harbor-edge','village-yard','riparian-bank']);
  const owned=Array.from({length:4096},(_,i)=>i).filter(i=>writable(f,o,i));if(owned.length<400)fail('G08 cove has insufficient inhabited land');
  // Coast-distance rank produces a shore apron, working yards and inland
  // margins. Distribution changes with depth; actual water is never repainted.
  const rank=owned.slice().sort((a,b)=>(coast[a]+field(a%64,a>>6,s^2201,11)*1.2)-(coast[b]+field(b%64,b>>6,s^2201,11)*1.2)||a-b),
    shore=new Set(rank.slice(0,Math.floor(rank.length*(.32+.035*(floor-1))))),yards=new Set(rank.slice(Math.floor(rank.length*.32),Math.floor(rank.length*.73)));
  for(const i of owned){const kind=shore.has(i)?'harbor-edge':yards.has(i)?'village-yard':'riparian-bank';paint(f,i,kind==='harbor-edge'?quay:kind==='village-yard'?yard:green);f.biomeMap[i]=owners[kind];}
  const major=components(f)[0],majorSet=new Set(major),origin=raw.value.bounds;
  const project=t=>{const data=new Uint8Array(4096),membership=new Uint8Array(4096);for(let i=0;i<4096;i++){const q=point(i%64,i>>6,t);data[q.y*64+q.x]=raw.value.data[i];}
    const rooms=packed.value.items.map((r,n)=>{const bounds=transformedBounds(r.bounds,origin,t);for(const i of cellsOf(bounds))membership[i]=n+1;return{id:r.id,rawBounds:r.bounds,bounds,sourceIndex:n};});
    const eligible=rooms.filter(r=>{const a=cellsOf(r.bounds);return a.every(i=>writable(f,o,i)&&majorSet.has(i))&&a.every(i=>adjacent(i).every(j=>land[j]&&open(f,j)));});
    return{t,data,membership,rooms,eligible};};
  const projections=Array.from({length:8},(_,t)=>project(t));projections.sort((a,b)=>b.eligible.length-a.eligible.length||hash(a.t,2203,s)-hash(b.t,2203,s));
  const chosen=projections[0],sourceCells=owned.filter(i=>chosen.data[i]&&!chosen.membership[i]);
  for(const i of sourceCells)f.floorMaterialMap[i]=quay;
  const admissible=chosen.eligible.slice().sort((a,b)=>coast[cellsOf(a.bounds)[0]]-coast[cellsOf(b.bounds)[0]]||hash(a.sourceIndex,2205,s)-hash(b.sourceIndex,2205,s));
  const target=Math.floor(admissible.length*(.45+.20*(floor-1))),houses=[],doors=[];
  for(const r of admissible){
    if(houses.length>=target)break;const a=cellsOf(r.bounds),perim=perimeter(r.bounds),own=new Set(a),candidateDoors=[];
    for(const index of perim){const x=index%64,y=index>>6;if((x===r.bounds.x||x===r.bounds.x+r.bounds.width-1)&&(y===r.bounds.y||y===r.bounds.y+r.bounds.height-1))continue;
      for(const exterior of adjacent(index))if(!own.has(exterior)&&chosen.data[exterior]&&!chosen.membership[exterior]&&open(f,exterior))candidateDoors.push({index,exterior,roomId:r.id});}
    if(!candidateDoors.length)continue;candidateDoors.sort((a,b)=>coast[a.exterior]-coast[b.exterior]||hash(a.index,2207,s)-hash(b.index,2207,s));
    const door=candidateDoors[0],wallCells=perim.filter(i=>i!==door.index),old=a.map(i=>({i,floor:f.floorMaterialMap[i],wall:f.wallMaterialMap[i],floorMask:f.floorMask[i],wallMask:f.wallMask[i],biome:f.biomeMap[i]}));
    const center=(r.bounds.y+Math.floor(r.bounds.height/2))*64+r.bounds.x+Math.floor(r.bounds.width/2),purpose=coast[door.exterior]<=4?'fish-store':'dwelling';
    for(const i of a){paint(f,i,timber,wallCells.includes(i)?wood:0);f.biomeMap[i]=owners[purpose==='fish-store'?'harbor-edge':'village-yard'];}
    if(!sameComponent(f,major)){for(const v of old){f.floorMaterialMap[v.i]=v.floor;f.wallMaterialMap[v.i]=v.wall;f.floorMask[v.i]=v.floorMask;f.wallMask[v.i]=v.wallMask;f.biomeMap[v.i]=v.biome;}continue;}
    houses.push({...r,center,purpose,wallCells,interiorCells:a.filter(i=>!wallCells.includes(i))});doors.push(door);
    f.floorMaterialMap[door.exterior]=quay;
  }
  const corridorCells=sourceCells.filter(i=>open(f,i)),corridorSet=new Set(corridorCells),doorSet=new Set(doors.flatMap(d=>[d.index,d.exterior,...adjacent(d.index)])),cargo=[];
  const crate=objectIndex(f,'core:obstacle-crate-stack'),barrel=objectIndex(f,'core:obstacle-barrel-stack');
  // Goods are optional, near real store walls/working water margins and away
  // from source lanes/doors. Group admission keeps the outdoor component whole.
  for(const house of houses)for(const i of house.interiorCells){
    if(i===house.center||doorSet.has(i)||corridorSet.has(i)||hash(i,2211,s)>(.04+.04*floor)||!adjacent(i).some(j=>f.wallMask[j]))continue;
    f.objectMap[i]=house.purpose==='fish-store'?crate:barrel;f.objectCollisionMask[i]=1;
    if(!sameComponent(f,major)){f.objectMap[i]=0;f.objectCollisionMask[i]=0;continue;}
    cargo.push({index:i,roomId:house.id,asset:f.objectBindings[f.objectMap[i]].asset});
  }
  const sidecar={schemaVersion:'t05-pl13-cove-houses-v1',transform:chosen.t,houses,doors,corridorCells,sourceCorridorEdges:raw.value.corridorEdges,sourceCoordinateSystem:'absolute Raw bounds; these edges are provenance, not certified final lanes',admission:{sourceRooms:packed.value.items.length,legalRooms:admissible.length,admittedRooms:houses.length},cargo};
  if(houses.length<3||doors.length<3||corridorCells.length<30)fail('PL13 houses and lanes did not survive the actual G08 shore '+JSON.stringify({eligible:admissible.length,target,houses:houses.length,doors:doors.length,corridors:corridorCells.length,land:owned.length}));
  const graph=distances(f,major.find(i=>open(f,i))),safe=owned.filter(i=>open(f,i)&&graph[i]>=0&&adjacent(i).every(j=>open(f,j))),cache=new Map();
  const geometry=i=>{let g=cache.get(i);if(!g){g=coveGeometry(f,i,sidecar,land);cache.set(i,g);}return g;};
  const entries=safe.filter(i=>geometry(i).houses>=1&&geometry(i).lanes>=5&&coast[i]>=2);
  if(!entries.length)fail('cove village has no inhabited entry');const probeStart=entries.slice().sort((a,b)=>hash(a,2213,s)-hash(b,2213,s))[0],probe=distances(f,probeStart),
    spawnIndex=entries.slice().sort((a,b)=>probe[b]-probe[a]||a-b)[0],d=distances(f,spawnIndex);
  const choose=(score,used,min,accept)=>safe.filter(i=>d[i]>=min&&accept(geometry(i),i)&&[...used].every(j=>Math.abs(i%64-j%64)+Math.abs((i>>6)-(j>>6))>=8)).sort((a,b)=>score(b)-score(a)||a-b)[0];
  const landing=choose(i=>geometry(i).water+geometry(i).quay*.5,new Set([spawnIndex]),28,(g,i)=>coast[i]<=4&&g.water>=5&&g.quay>=8&&g.houses>=1&&g.lanes>=3),used=new Set([spawnIndex,landing]);
  const lane=choose(i=>geometry(i).houses*8+geometry(i).doors*3+geometry(i).lanes,used,0,g=>g.houses>=2&&g.lanes>=8);used.add(lane);
  const backyard=choose(i=>geometry(i).yard+geometry(i).green*.5+coast[i],used,0,g=>g.yard>=10&&g.houses>=1);
  if([landing,lane,backyard].some(i=>i===undefined))fail('cove landing/lane/backyard contexts missing '+JSON.stringify({houses:houses.length,safe:safe.length,landing,lane,backyard,spawnIndex,max:Math.max(...Array.from(d))}));
  const landmarkIndices={'landing-court':landing,'house-lane':lane,'back-yard':backyard};for(const i of [spawnIndex,...Object.values(landmarkIndices)])f.decorationMap[i]=0;
  const receipt={schemaVersion:profile.schemaVersion,world:'W03',floor,chapter:profile.chapters[floor-1],spawnIndex,destinationIndex:landing,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices,
    terrainSeal:terrainFingerprint(f),sourceSha256:digest(profile.source),rawSource:{pipelineId:'PL13',resourceRef:w.binding.sourceRef,bindingId:w.binding.bindingId,sourceSeed:w.sourceSeed,outputHash:rawHash(raw),roomsHash:digest(packed),nodeOrder:w.executed.nodeOrder,work:w.executed.budget.usage,bounds:origin},
    rawRows:Array.from({length:64},(_,y)=>Array.from(raw.value.data.slice(y*64,y*64+64)).join('')),packedRooms:packed,
    landRows:Array.from({length:64},(_,y)=>Array.from(land.slice(y*64,y*64+64)).join('')),coast:{resourceRef:o.view.landmass.resourceId,kind:macro.value.kind,samples:land.length,landHash:digest(Array.from(land)),coastHash:digest(Array.from(coast)),interiorHash:digest(Array.from(interior)),shoreCells:shore.size,landCells:owned.length},
    sidecar,sidecarHash:digest(sidecar),authority:'actual G08 macro shore; transformed genuine packed footprints and Raw external lanes; whole-component house admission; no sea fill or itinerary carving'};
  f.compatibility={...f.compatibility,japaneseContent:receipt};produced.set(f,digest(receipt));return receipt;
}

export function verifyCoveVillage(f,profile,goal,landmarks){
  const r=f.compatibility?.japaneseContent;if(!r||r.world!=='W03'||produced.get(f)!==digest(r)||r.sourceSha256!==digest(profile.source)||r.terrainSeal!==terrainFingerprint(f)
    ||goal?.status!=='POSTWRITE_VERIFIED'||k1FinalMapSHA(f)!==goal.finalMapSHA||goal.spawn.y*64+goal.spawn.x!==r.spawnIndex||goal.target.y*64+goal.target.x!==r.destinationIndex)fail('cove source/coast/terrain/goal parent changed');
  const sc=r.sidecar;if(!sc||digest(sc)!==r.sidecarHash||sc.houses.length<3||sc.doors.length<3||sc.corridorCells.length<30||r.coast.samples!==4096||r.coast.kind!=='peninsula-world')fail('cove physical sidecar or actual coast missing');
  const data=Uint8Array.from(r.rawRows.join(''),Number),land=Uint8Array.from(r.landRows.join(''),Number),raw={type:'tile-map',value:{bounds:r.rawSource.bounds,width:64,height:64,data}};
  if(r.rawRows.length!==64||r.landRows.length!==64||[...r.rawRows,...r.landRows].some(row=>typeof row!=='string'||!/^[01]{64}$/.test(row)))fail('cove Raw/coast witness shape changed');
  if(rawHash(raw)!==r.rawSource.outputHash||digest(r.packedRooms)!==r.rawSource.roomsHash||digest(Array.from(land))!==r.coast.landHash)fail('cove Raw/coast witness changed');
  for(let i=0;i<4096;i++)if(!land[i]&&open(f,i))fail('actual G08 sea was filled');
  const projected=new Uint8Array(4096);for(let i=0;i<4096;i++){const q=point(i%64,i>>6,sc.transform);projected[q.y*64+q.x]=data[i];}
  const d=distances(f,r.spawnIndex),counts={},biomes=new Map(),cargoCells=new Set(sc.cargo.map(c=>c.index));
  for(let i=0;i<4096;i++)if(open(f,i)){const m=ground(f,i);counts[m]=(counts[m]||0)+1;biomes.set(f.biomeMap[i],(biomes.get(f.biomeMap[i])||0)+1);}
  for(const h of sc.houses){const source=r.packedRooms.value.items.find(x=>x.id===h.id);if(!source||digest(transformedBounds(source.bounds,r.rawSource.bounds,sc.transform))!==digest(h.bounds)||h.interiorCells.some(i=>!projected[i]||!f.floorMask[i]||f.wallMask[i]||(!cargoCells.has(i)&&(!open(f,i)||d[i]<0)))||h.wallCells.some(i=>!f.wallMask[i]||f.wallBindings[f.wallMaterialMap[i]]?.material!=='wall-wood'))fail('packed house lost its real source/walls/interior');}
  for(const door of sc.doors)if(!sc.houses.some(h=>h.id===door.roomId&&h.interiorCells.includes(door.index))||!open(f,door.index)||!open(f,door.exterior)||!projected[door.exterior]||d[door.index]<0)fail('real house doorway erased');
  for(const i of sc.corridorCells)if(!projected[i]||!open(f,i)||ground(f,i)!=='surface-gravel')fail('actual PL13 lane erased');
  for(const c of sc.cargo)if(f.objectBindings[f.objectMap[c.index]]?.asset!==c.asset||!f.objectCollisionMask[c.index])fail('real working-store cargo erased');
  const total=[...biomes.values()].reduce((a,b)=>a+b,0);if(biomes.size<3||[...biomes.values()].some(n=>n/total<.03)||(counts['surface-gravel']||0)<40||(counts['surface-sand']||0)<40||(counts['surface-grass']||0)<40)fail('cove shore/village/inland land use lost extent');
  const places=profile.places.map(place=>{const i=r.landmarkIndices[place.id],asset=f.objectBindings[f.objectMap[i]]?.asset,record=landmarks?.landmarks?.find(x=>x.id===place.id),geometry=coveGeometry(f,i,sc,land);
    if(!Number.isSafeInteger(i)||!open(f,i)||d[i]<0||asset!==place.asset||!record?.reachable)fail('cove context missing/unreachable: '+place.id);
    if(place.id==='landing-court'&&(geometry.water<5||geometry.quay<8||geometry.houses<1||geometry.lanes<3)||place.id==='house-lane'&&(geometry.houses<2||geometry.lanes<8)||place.id==='back-yard'&&(geometry.yard<10||geometry.houses<1))fail('cove place detached from actual shore/house/lane: '+place.id);
    return{id:place.id,nameJa:place.nameJa,index:i,distance:d[i],asset,geometry};});
  return{status:'POSTWRITE_VERIFIED',world:r.world,floor:r.floor,chapter:r.chapter,terrainSeal:r.terrainSeal,sourceSha256:r.sourceSha256,finalMapSha256:goal.finalMapSHA,places,grounds:counts,biomeCount:biomes.size,
    biomeShares:Object.fromEntries([...biomes].map(([id,n])=>[id,n/total])),houseCount:sc.houses.length,doorCount:sc.doors.length,laneCells:sc.corridorCells.length,cargoCount:sc.cargo.length,admission:sc.admission,fishStoreCount:sc.houses.filter(h=>h.purpose==='fish-store').length,transform:sc.transform,sidecarHash:r.sidecarHash,coast:r.coast,rawSource:r.rawSource};
}
