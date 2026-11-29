// T02 W03: the genuine PL13 packing.rooms and corridor.map are the source
// authority. A bounded physical sidecar records only rooms and doors surviving
// formal G29 ownership. It is deliberately separate from the static CSC schema,
// whose eight authored rooms cannot represent a runtime 96-room packing.
import {normalizeBinding} from '../core-visuals/bindings.js';
import {k1FinalMapSHA} from './mme-k1-execution.js';
import {mmeSha256Hex, canonicalMMESerialize} from './mme-contract.js';
import {palette, paint, hash, field, writable, open, biomeOwners, distances, terrainFingerprint} from './mme-nature-fields.js';

const fail = m => { const e=Error(m); e.code='E_WORLD_TREE_CONTENT'; throw e; };
const digest = v => mmeSha256Hex(canonicalMMESerialize(v));
const adjacent = i => [i%64?i-1:-1,i%64<63?i+1:-1,i>=64?i-64:-1,i<4032?i+64:-1].filter(x=>x>=0);
const around = (i,r) => {const a=[];for(let y=Math.max(0,(i>>6)-r);y<=Math.min(63,(i>>6)+r);y++)for(let x=Math.max(0,i%64-r);x<=Math.min(63,i%64+r);x++)a.push(y*64+x);return a;};
const rootAt = (f,i) => !!(f.wallMask[i]&&f.wallBindings[f.wallMaterialMap[i]]?.material==='wall-root');
const sapAt = (f,i) => !!(f.wallMask[i]&&f.wallBindings[f.wallMaterialMap[i]]?.material==='surface-shallow-water-as-wall');
export const sapRawHash = raw => digest({type:raw.type,bounds:raw.value.bounds,width:raw.value.width,height:raw.value.height,data:Array.from(raw.value.data)});
const visibleRoomCells = b => {const a=[];for(let y=Math.max(0,b.y);y<Math.min(64,b.y+b.height);y++)for(let x=Math.max(0,b.x);x<Math.min(64,b.x+b.width);x++)a.push(y*64+x);return a;};
const roomCells = b => {const a=[];for(let y=b.y;y<b.y+b.height;y++)for(let x=b.x;x<b.x+b.width;x++)a.push(y*64+x);return a;};
function canBlock(f,i) {
  const ns=adjacent(i).filter(j=>open(f,j)),domain=new Set(around(i,2)),q=ns.slice(0,1),seen=new Set(q);
  for(let h=0;h<q.length;h++)for(const j of adjacent(q[h]))if(j!==i&&domain.has(j)&&open(f,j)&&!seen.has(j)){seen.add(j);q.push(j);}
  return ns.every(j=>seen.has(j));
}
// A door is a real one-cell corridor aperture outside a packed room. Its
// inside/threshold/approach are traversable, and both jambs are actual walls.
export function physicalRoomDoors(f, room, membership) {
  const cells=roomCells(room.bounds),own=new Set(cells),out=[],seen=new Set();
  for(const inside of cells)for(const threshold of adjacent(inside)) {
    if(own.has(threshold)||membership[threshold]||seen.has(threshold)||!open(f,inside)||!open(f,threshold))continue;
    const delta=threshold-inside,approach=threshold+delta;
    if(approach<0||approach>=4096||!adjacent(threshold).includes(approach)||!open(f,approach))continue;
    const flanks=Math.abs(delta)===1?[threshold-64,threshold+64]:[threshold-1,threshold+1];
    if(flanks.some(j=>j<0||j>=4096||!adjacent(threshold).includes(j)||!f.wallMask[j]))continue;
    seen.add(threshold);out.push({inside,threshold,approach,jambs:flanks,normal:delta===1?'east':delta===-1?'west':delta===64?'south':'north'});
  }
  return out;
}
export function hollowGeometry(f,index,sidecar) {
  const cells=around(index,6),domain=new Set(cells),rooms=sidecar.rooms.filter(r=>roomCells(r.bounds).some(i=>domain.has(i)));
  return {rootWalls:cells.filter(i=>rootAt(f,i)).length,sapCells:cells.filter(i=>sapAt(f,i)).length,
    sapFloor:cells.filter(i=>open(f,i)&&f.floorBindings[f.floorMaterialMap[i]]?.material==='surface-sand').length,
    townFloor:cells.filter(i=>open(f,i)&&f.floorBindings[f.floorMaterialMap[i]]?.material==='surface-wood-floor').length,
    rooms:rooms.length,doors:sidecar.doors.filter(d=>domain.has(d.threshold)).length,
    furniture:sidecar.furniture.filter(x=>domain.has(x.index)&&f.objectMap[x.index]&&f.objectCollisionMask[x.index]).length};
}
export function produceSapHollow(f,o) {
  const {profile,seed:s,floor}=o,w=o.typedSource,raw=w?.executed?.outputs?.map,packed=w?.executed?.outputs?.rooms;
  if(f.bounds.width!==64||f.bounds.height!==64||![1,2,3].includes(floor)||w?.binding?.bindingId!==profile.source.bindingId||w.binding.sourceRef!==profile.source.resourceRef
    ||raw?.type!=='tile-map'||packed?.type!=='room-set'||raw.value.data.length!==4096||w.executed.nodeOrder.join(',')!=='packing,corridor'
    ||packed.value.items.length>96||packed.value.margin!==1||raw.value.corridorWidth!==1)fail('W03 genuine PL13 room/corridor source missing');
  const p=palette(f),bark=p.ground('surface-dirt'),sap=p.ground('surface-sand'),town=p.ground('surface-wood-floor'),passage=p.ground('surface-gravel'),root=p.wall('wall-root');
  // Sap identity belongs to the atlas binding, not to density-scaled Scene
  // decorations (standard=.6/light=.25 can legitimately omit a tint recipe).
  const sapBinding=normalizeBinding('wall',{materialSet:'yu-standard-tiles:standard-materials',material:'surface-shallow-water-as-wall',appearance:{hsv:{hue:235,saturation:1.6,value:1.2}}});
  let pool=f.wallBindings.findIndex(x=>x&&JSON.stringify(x)===JSON.stringify(sapBinding));
  if(pool<0){if(f.wallBindings.length>=256)fail('W03 sap binding budget');pool=f.wallBindings.length;f.wallBindings.push(sapBinding);}
  const lantern=p.decor('hanging-lantern'),litter=p.decor('leaf-litter'),owners=biomeOwners(f,['root-bark','sap-gallery','hollow-town']);
  const projectionOffset={dx:(floor-1)*2,dy:floor-1};
  const inMap=b=>b.x>=0&&b.y>=0&&b.x+b.width<=64&&b.y+b.height<=64;
  const rawIndex=i=>{const x=i%64-projectionOffset.dx,y=(i>>6)-projectionOffset.dy;return x>=0&&x<64&&y>=0&&y<64?y*64+x:-1;};
  const membership=new Uint8Array(4096),rawRooms=packed.value.items.map((r,n)=>{
    const bounds={x:r.bounds.x-raw.value.bounds.x+projectionOffset.dx,y:r.bounds.y-raw.value.bounds.y+projectionOffset.dy,width:r.bounds.width,height:r.bounds.height};
    for(const i of visibleRoomCells(bounds))membership[i]=n+1;
    return {id:r.id,bounds,rawBounds:r.bounds,center:(bounds.y+Math.floor((bounds.height-1)/2))*64+bounds.x+Math.floor((bounds.width-1)/2)};
  });
  // Uses follow two seed-selected supply/civic foci, not a visit itinerary.
  // The same raw packing survives all Floors; sap storage spreads with Depth.
  const sapFocus={x:8+hash(701,11,s)*47,y:8+hash(702,11,s)*47},civicFocus={x:8+hash(703,11,s)*47,y:8+hash(704,11,s)*47};
  const score=r=>Math.hypot(r.center%64-sapFocus.x,(r.center>>6)-sapFocus.y)-Math.hypot(r.center%64-civicFocus.x,(r.center>>6)-civicFocus.y)+field(r.center%64,r.center>>6,s^763,11)*7;
  const eligibleRoom=r=>{if(!inMap(r.bounds))return false;const a=roomCells(r.bounds);return a.every(i=>writable(f,o,i)||o.landMask[i]&&open(f,i))&&a.filter(i=>writable(f,o,i)).length>=a.length*.6;};
  const ranked=rawRooms.filter(eligibleRoom).sort((a,b)=>score(a)-score(b)||a.id.localeCompare(b.id));
  const sapIds=new Set(ranked.slice(0,Math.floor(ranked.length*(.33+.025*(floor-1)))).map(r=>r.id)),townIds=new Set(ranked.slice(Math.floor(ranked.length*.63)).map(r=>r.id));
  for(const r of rawRooms)r.purpose=sapIds.has(r.id)?'sap-store':townIds.has(r.id)?'dwelling':'heartwood';
  const cells=Array.from({length:4096},(_,i)=>i).filter(i=>writable(f,o,i));
  for(const i of cells) {
    const room=membership[i]?rawRooms[membership[i]-1]:null,kind=room?.purpose==='sap-store'?'sap-gallery':room?.purpose==='dwelling'?'hollow-town':'root-bark';
    const ground=kind==='sap-gallery'?sap:kind==='hollow-town'?town:bark;
    const sourceFloor=rawIndex(i)>=0&&raw.value.data[rawIndex(i)]===1;
    paint(f,i,sourceFloor?room?ground:passage:ground,0,0);f.biomeMap[i]=owners[kind];
  }
  // Keep the G29 connected interior intact while growing the Raw zero-valued
  // partitions. A wall whose closure disconnects local open neighbours remains
  // an organic aperture; source-floor cells are never turned into partitions.
  const partitions=cells.filter(i=>rawIndex(i)<0||!raw.value.data[rawIndex(i)]).sort((a,b)=>hash(a,912,s)-hash(b,912,s));
  let partitionWalls=0;
  for(const i of partitions)if(canBlock(f,i)){paint(f,i,bark,root,0);partitionWalls++;}
  // Full room footprints and clear centers must survive the formal shell and
  // coastline. Clipped Raw rooms remain source evidence but are not certified.
  let rooms=rawRooms.filter(r=>eligibleRoom(r)&&roomCells(r.bounds).every(i=>open(f,i))).map(r=>({...r,projectedInteriorCells:roomCells(r.bounds).filter(i=>writable(f,o,i)).length}));
  const connectedQuarters=[],quarterSeen=new Uint8Array(4096);
  for(let i=0;i<4096;i++)if(open(f,i)&&!quarterSeen[i]){const q=[i],set=new Set(q);quarterSeen[i]=1;for(let h=0;h<q.length;h++)for(const j of adjacent(q[h]))if(open(f,j)&&!quarterSeen[j]){quarterSeen[j]=1;set.add(j);q.push(j);}connectedQuarters.push({set,size:q.length,rooms:rooms.filter(r=>set.has(r.center)),start:i});}
  const inhabited=connectedQuarters.sort((a,b)=>b.rooms.length-a.rooms.length||b.size-a.size||a.start-b.start)[0];
  const livedRank=inhabited.rooms.slice().sort((a,b)=>score(a)-score(b)||a.id.localeCompare(b.id)),sapQuarter=new Set(livedRank.slice(0,Math.max(1,Math.floor(livedRank.length*(.33+.025*(floor-1))))).map(r=>r.id)),townQuarter=new Set(livedRank.slice(Math.floor(livedRank.length*.63)).map(r=>r.id));
  for(const r of inhabited.rooms){r.purpose=sapQuarter.has(r.id)?'sap-store':townQuarter.has(r.id)?'dwelling':'heartwood';const kind=r.purpose==='sap-store'?'sap-gallery':r.purpose==='dwelling'?'hollow-town':'root-bark';for(const i of roomCells(r.bounds))if(writable(f,o,i)){f.floorMaterialMap[i]=kind==='sap-gallery'?sap:kind==='hollow-town'?town:bark;f.biomeMap[i]=owners[kind];}}
  let doors=rooms.flatMap(r=>physicalRoomDoors(f,r,membership).map(d=>({...d,roomId:r.id})));
  const thresholds=new Set(doors.flatMap(d=>[d.inside,d.threshold,d.approach,...d.jambs])),furniture=[];
  const object=id=>{const v=normalizeBinding('object',{asset:id,collision:'blocking'});let i=f.objectBindings.findIndex((x,n)=>n&&JSON.stringify(x)===JSON.stringify(v));if(i<0){if(!f.objectBindings.length)f.objectBindings.push(null);i=f.objectBindings.length;f.objectBindings.push(v);}return i;};
  const table=object('core:obstacle-low-table'),barrel=object('core:obstacle-barrel-stack');
  for(const r of rooms) {
    const corners=roomCells(r.bounds).filter(i=>writable(f,o,i)&&i!==r.center&&!thresholds.has(i)&&adjacent(i).some(j=>rootAt(f,j))).sort((a,b)=>hash(a,915,s)-hash(b,915,s));
    for(const i of corners){
      if(!open(f,i)||!canBlock(f,i))continue;
      if(r.purpose==='sap-store'&&hash(i,916,s)<.20+.19*floor){paint(f,i,sap,pool,0);break;}
      if(r.purpose==='dwelling'&&hash(i,917,s)<.67){const id=hash(i,918,s)<.5?table:barrel;f.objectMap[i]=id;f.objectCollisionMask[i]=1;furniture.push({roomId:r.id,index:i,asset:f.objectBindings[id].asset});break;}
    }
    const lamp=roomCells(r.bounds).filter(i=>open(f,i)&&!thresholds.has(i)&&i!==r.center).sort((a,b)=>hash(a,919,s)-hash(b,919,s))[0];
    if(lamp!==undefined&&r.purpose==='dwelling'&&hash(lamp,920,s)<.8)f.decorationMap[lamp]=lantern;
    if(r.purpose==='heartwood')for(const i of roomCells(r.bounds))if(open(f,i)&&hash(i,921,s)<.055)f.decorationMap[i]=litter;
  }
  doors=rooms.flatMap(r=>physicalRoomDoors(f,r,membership).map(d=>({...d,roomId:r.id})));
  for(const d of doors){f.floorMaterialMap[d.threshold]=passage;f.decorationMap[d.threshold]=0;}
  const corridorCells=cells.filter(i=>rawIndex(i)>=0&&raw.value.data[rawIndex(i)]===1&&!membership[i]&&open(f,i));
  const sidecar={schemaVersion:'t02-pl13-physical-rooms-v1',projectionOffset,rooms,doors,furniture,corridorCells,corridorEdges:raw.value.corridorEdges};
  // Enter the connected quarter with the most actual packed-room centers.
  // G29 can also have a larger sparse coast apron; area alone would select
  // that exterior instead of the interior city. No goal is used to choose it.
  const components=[],seen=new Uint8Array(4096);
  for(let i=0;i<4096;i++)if(open(f,i)&&!seen[i]){const q=[i],set=new Set(q);seen[i]=1;for(let h=0;h<q.length;h++)for(const j of adjacent(q[h]))if(open(f,j)&&!seen[j]){seen[j]=1;set.add(j);q.push(j);}components.push({set,size:q.length,rooms:rooms.filter(r=>set.has(r.center)).length,start:i});}
  const quarter=components.sort((a,b)=>b.rooms-a.rooms||b.size-a.size||a.start-b.start)[0],probe=distances(f,quarter.start),safe=cells.filter(i=>open(f,i)&&probe[i]>=0&&adjacent(i).every(j=>open(f,j)));
  const interiorCells=new Set(rooms.flatMap(r=>roomCells(r.bounds)));
  const centerCandidates=safe.filter(i=>interiorCells.has(i));
  const extremities=[i=>i%64,i=>-(i%64),i=>i>>6,i=>-(i>>6),i=>i%64+(i>>6),i=>-i%64-(i>>6),i=>i%64-(i>>6),i=>-i%64+(i>>6)].map(score=>safe.slice().sort((a,b)=>score(b)-score(a)||a-b)[0]);
  const entries=[...new Set(extremities)].map(i=>{const distance=distances(f,i);return{i,distance,reach:Math.max(...centerCandidates.map(j=>distance[j]))};}).sort((a,b)=>b.reach-a.reach||a.i-b.i);
  const spawnIndex=entries[0].i,d=entries[0].distance,centers=centerCandidates.filter(i=>d[i]>=0);
  const choose=(score,used,min=0,accept=()=>true)=>centers.filter(i=>accept(hollowGeometry(f,i,sidecar))&&d[i]>=min&&[...used].every(j=>Math.abs(i%64-j%64)+Math.abs((i>>6)-(j>>6))>=7)).sort((a,b)=>score(b)-score(a)||a-b)[0];
  const core=choose(i=>hollowGeometry(f,i,sidecar).rootWalls-Math.hypot(i%64-32,(i>>6)-32)*.15,new Set([spawnIndex]),25,g=>g.rootWalls>=5),used=new Set([spawnIndex,core]);
  const sapSite=choose(i=>{const g=hollowGeometry(f,i,sidecar);return g.sapCells*6+g.sapFloor;},used,0,g=>g.sapCells>=1&&g.sapFloor>=6);used.add(sapSite);
  const city=choose(i=>{const g=hollowGeometry(f,i,sidecar);return g.furniture*9+g.townFloor+g.doors*2;},used,0,g=>g.rooms>=3&&g.doors>=1&&g.furniture>=1&&g.townFloor>=6);
  if([spawnIndex,core,sapSite,city].some(i=>i===undefined)||rooms.length<8||doors.length<6||hollowGeometry(f,sapSite,sidecar).sapCells<1||hollowGeometry(f,city,sidecar).furniture<1)fail('W03 required room uses did not physically materialize '+JSON.stringify({rooms:rooms.length,doors:doors.length,spawnIndex,core,sapSite,city,sap:hollowGeometry(f,sapSite,sidecar),town:hollowGeometry(f,city,sidecar),furniture:furniture.length,uses:rooms.map(r=>({id:r.id,purpose:r.purpose,center:r.center,distance:d[r.center],geometry:hollowGeometry(f,r.center,sidecar)})),reachableCells:Array.from(d).filter(x=>x>=0).length}));
  const landmarkIndices={'sap-cave':sapSite,'trunk-interior':core,'hollow-city':city};
  for(const i of [...Object.values(landmarkIndices),spawnIndex])f.decorationMap[i]=0;
  f.compatibility={...f.compatibility,worldTreeContent:{schemaVersion:profile.schemaVersion,world:'W03',floor,chapter:profile.chapters[floor-1],spawnIndex,destinationIndex:core,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices,
    terrainSeal:terrainFingerprint(f),sourceSha256:digest(profile.source),rawSource:{pipelineId:'PL13',resourceRef:w.binding.sourceRef,bindingId:w.binding.bindingId,sourceSeed:w.sourceSeed,outputHash:sapRawHash(raw),roomsHash:digest(packed),nodeOrder:w.executed.nodeOrder,trace:w.executed.trace,work:w.executed.budget.usage,rawBounds:raw.value.bounds},
    rawRows:Array.from({length:64},(_,y)=>Array.from(raw.value.data.slice(y*64,y*64+64)).join('')),packedRooms:packed,roomSidecar:sidecar,roomSidecarHash:digest(sidecar),partitionWalls,partitionApertures:partitions.length-partitionWalls,
    semantics:'PL13 small packed rooms and width-one door/corridor apertures in formal nested G29 heartwood; spatial sap stores and furnished dwellings; no scripted visit order'}};
  return f.compatibility.worldTreeContent;
}

export function verifySapHollow(f,profile,goal,landmarks) {
  const r=f.compatibility?.worldTreeContent,sc=r?.roomSidecar;
  if(!r||r.world!=='W03'||r.terrainSeal!==terrainFingerprint(f)||r.sourceSha256!==digest(profile.source)||k1FinalMapSHA(f)!==goal?.finalMapSHA)fail('hollow terrain/source/final map seal differs');
  if(goal?.status!=='POSTWRITE_VERIFIED'||goal.spawn.y*64+goal.spawn.x!==r.spawnIndex||goal.target.y*64+goal.target.x!==r.destinationIndex)fail('hollow objective detached from physical map');
  if(!Array.isArray(r.rawRows)||r.rawRows.length!==64||r.rawRows.some(x=>typeof x!=='string'||x.length!==64||!/^[01]+$/.test(x))
    ||sapRawHash({type:'tile-map',value:{bounds:r.rawSource.rawBounds,width:64,height:64,data:Uint8Array.from(r.rawRows.join(''),Number)}})!==r.rawSource.outputHash||digest(r.packedRooms)!==r.rawSource.roomsHash||r.rawSource.nodeOrder.join(',')!=='packing,corridor')fail('hollow genuine Raw room/corridor witness changed');
  if(!sc||sc.projectionOffset?.dx!==(r.floor-1)*2||sc.projectionOffset?.dy!==r.floor-1||sc.schemaVersion!=='t02-pl13-physical-rooms-v1'||digest(sc)!==r.roomSidecarHash||sc.rooms.length<8||sc.rooms.length>96||sc.doors.length<6||sc.doors.length>2112||sc.furniture.length>96||sc.corridorCells.length<10||sc.corridorCells.length>4096)fail('hollow room sidecar missing/changed');
  const membership=new Uint8Array(4096);
  for(const [n,raw]of r.packedRooms.value.items.entries()){const b={...raw.bounds,x:raw.bounds.x-r.rawSource.rawBounds.x+sc.projectionOffset.dx,y:raw.bounds.y-r.rawSource.rawBounds.y+sc.projectionOffset.dy};for(const i of visibleRoomCells(b))membership[i]=n+1;}
  const d=distances(f,r.spawnIndex),counts={},biomes=new Map();let rootCells=0,sapCells=0,reachableRooms=0;
  for(let i=0;i<4096;i++){rootCells+=Number(rootAt(f,i));sapCells+=Number(sapAt(f,i));if(open(f,i)){const m=f.floorBindings[f.floorMaterialMap[i]]?.material;counts[m]=(counts[m]||0)+1;biomes.set(f.biomeMap[i],(biomes.get(f.biomeMap[i])||0)+1);}}
  for(const room of sc.rooms){const raw=r.packedRooms.value.items.find(x=>x.id===room.id),b=room.bounds,cells=roomCells(b);
    if(!raw||b.x!==raw.bounds.x-r.rawSource.rawBounds.x+sc.projectionOffset.dx||b.y!==raw.bounds.y-r.rawSource.rawBounds.y+sc.projectionOffset.dy||b.width!==raw.bounds.width||b.height!==raw.bounds.height||room.projectedInteriorCells<cells.length*.6||cells.some(i=>r.rawRows[(i>>6)-sc.projectionOffset.dy]?.[i%64-sc.projectionOffset.dx]!=='1')||cells.filter(i=>open(f,i)).length<cells.length*.6)fail('hollow room detached from genuine packing/physical interior');
    if(d[room.center]>=0)reachableRooms++;
  }
  for(const door of sc.doors){const room=sc.rooms.find(x=>x.id===door.roomId);if(!room||!physicalRoomDoors(f,room,membership).some(x=>digest(x)===digest(Object.fromEntries(Object.entries(door).filter(([k])=>k!=='roomId')))))fail('hollow physical door/jamb/approach changed');}
  for(const i of sc.corridorCells){const x=i%64-sc.projectionOffset.dx,y=(i>>6)-sc.projectionOffset.dy;if(x<0||y<0||x>=64||y>=64||r.rawRows[y][x]!=='1'||membership[i]||!open(f,i)||f.floorBindings[f.floorMaterialMap[i]]?.material!=='surface-gravel')fail('hollow physical Raw corridor changed');}
  for(const x of sc.furniture)if(f.objectBindings[f.objectMap[x.index]]?.asset!==x.asset||!f.objectCollisionMask[x.index])fail('hollow furnished room lost actual furniture');
  const total=[...biomes.values()].reduce((a,b)=>a+b,0);
  if(rootCells<30||sapCells<1||biomes.size<3||[...biomes.values()].some(n=>n/total<.03)||reachableRooms<8)fail('hollow physical ecology/room reachability missing '+JSON.stringify({rootCells,sapCells,biomes:[...biomes],reachableRooms}));
  const places=profile.places.map(place=>{const i=r.landmarkIndices[place.id],asset=f.objectBindings[f.objectMap[i]]?.asset,g=hollowGeometry(f,i,sc),record=landmarks?.landmarks?.find(x=>x.id===place.id);
    if(!Number.isSafeInteger(i)||!sc.rooms.some(room=>roomCells(room.bounds).includes(i))||!open(f,i)||d[i]<0||asset!==place.asset||!record?.reachable)fail('required hollow place missing/unreachable: '+place.id);
    if(place.id==='sap-cave'&&(g.sapCells<1||g.sapFloor<6)||place.id==='trunk-interior'&&g.rootWalls<5||place.id==='hollow-city'&&(g.rooms<3||g.doors<1||g.furniture<1||g.townFloor<6))fail('hollow place lost real room-use context: '+place.id);
    return{id:place.id,nameJa:place.nameJa,index:i,distance:d[i],geometry:g,asset};});
  return{status:'POSTWRITE_VERIFIED',world:'W03',floor:r.floor,chapter:r.chapter,terrainSeal:r.terrainSeal,grounds:counts,biomeCount:biomes.size,biomeShares:Object.fromEntries([...biomes].map(([id,n])=>[id,n/total])),places,rootCells,sapCells,roomCount:sc.rooms.length,reachableRooms,doorCount:sc.doors.length,corridorCellCount:sc.corridorCells.length,furnitureCount:sc.furniture.length,rawSource:r.rawSource,roomSidecarHash:r.roomSidecarHash,sourceSha256:r.sourceSha256,finalMapSha256:goal.finalMapSHA};
}
