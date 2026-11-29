// The school consumes actual BSP room leaves. Formal nested walls and gates
// remain authoritative; additional room partitions occupy only free land.
import { canonicalMMESerialize, mmeSha256Hex } from './mme-contract.js';
import { k1FinalMapSHA } from './mme-k1-execution.js';
import { palette, paint, hash, writable, open, biomeOwners, distances, terrainFingerprint } from './mme-nature-fields.js';
const digest=v=>mmeSha256Hex(canonicalMMESerialize(v)),produced=new WeakMap();
const fail=m=>{const e=new Error(m);e.code='E_FACILITY_CONTENT';throw e;};
const adjacent=i=>[i%64?i-1:-1,i%64<63?i+1:-1,i>=64?i-64:-1,i<4032?i+64:-1].filter(i=>i>=0);
const nearby=(i,r)=>{const a=[];for(let y=Math.max(0,(i>>6)-r);y<=Math.min(63,(i>>6)+r);y++)for(let x=Math.max(0,i%64-r);x<=Math.min(63,i%64+r);x++)a.push(y*64+x);return a;};
const ground=(f,i)=>f.floorBindings[f.floorMaterialMap[i]]?.material;
const rawHash=r=>digest({type:r.type,bounds:r.value.bounds,width:r.value.width,height:r.value.height,data:Array.from(r.value.data)});
function canBlock(f,i){const ns=adjacent(i).filter(j=>open(f,j)),domain=new Set(nearby(i,2)),q=ns.slice(0,1),seen=new Set(q);for(let h=0;h<q.length;h++)for(const j of adjacent(q[h]))if(j!==i&&domain.has(j)&&open(f,j)&&!seen.has(j)){seen.add(j);q.push(j);}return ns.every(j=>seen.has(j));}
function object(f,i,asset){let n=f.objectBindings.findIndex(v=>v?.asset===asset);if(n<0){n=f.objectBindings.length;f.objectBindings.push({asset});}f.objectMap[i]=n;f.objectCollisionMask[i]=1;f.decorationMap[i]=0;}
export function schoolGeometry(f,i){const a=nearby(i,5);return{teaching:a.filter(j=>open(f,j)&&ground(f,j)==='surface-wood-floor').length,court:a.filter(j=>open(f,j)&&ground(f,j)==='surface-grass').length,public:a.filter(j=>open(f,j)&&ground(f,j)==='surface-polished-stone').length,partitions:a.filter(j=>f.wallMask[j]&&f.wallBindings[f.wallMaterialMap[j]]?.material==='wall-wood').length};}
export function produceCourtyardSchool(f,o){
 const {profile,seed:s,floor}=o,w=o.typedSource,raw=w?.executed?.outputs?.map,roomSource=w?.executed?.outputs?.rooms;
 if(f.bounds.width!==64||f.bounds.height!==64||![1,2,3].includes(floor)||o.landMask?.length!==4096||o.semanticMask?.length!==4096||w?.binding?.bindingId!==profile.source.bindingId||w.binding.sourceRef!==profile.source.resourceRef||raw?.type!=='tile-map'||raw.value.width!==64||raw.value.height!==64||raw.value.data.length!==4096||Array.from(raw.value.data).some(v=>v!==0&&v!==1)||roomSource?.type!=='room-set'||!Array.isArray(roomSource.value.items)||w.executed.nodeOrder.join(',')!=='bsp,corridor'||w.executed.trace.some(n=>n.mode!=='raw'))fail('school requires genuine bounded Raw PL10 BSP rooms and corridor map');
 const originalWalls=Array.from(f.wallMask),originalFloors=Array.from(f.floorMask),rawData=Uint8Array.from(raw.value.data),rooms=roomSource.value.items,p=palette(f),wood=p.ground('surface-wood-floor'),publicMat=p.ground('surface-polished-stone'),grass=p.ground('surface-grass'),wall=p.wall('wall-wood'),concrete=p.wall('wall-concrete'),owners=biomeOwners(f,['teaching-room','public-concourse','courtyard']);
 const formalGates=Array.from({length:4096},(_,i)=>i).filter(i=>open(f,i)&&((i%64>0&&i%64<63&&originalWalls[i-1]&&originalWalls[i+1])||(i>=64&&i<4032&&originalWalls[i-64]&&originalWalls[i+64]))),gateSet=new Set(formalGates);
 const free=i=>writable(f,o,i)&&!originalWalls[i]&&originalFloors[i],cells=Array.from({length:4096},(_,i)=>i).filter(free);
 if(cells.length<400||!originalWalls.some(Boolean))fail('school formal nested carrier missing');
 // Surface finish changes no formal floor/wall/collision ownership. Water
 // retains its genuine carrier; only land-side built walls get school finish.
 const finishedWalls=[];for(let i=0;i<4096;i++)if(originalWalls[i]&&o.landMask[i]){f.wallMaterialMap[i]=concrete;finishedWalls.push(i);}
 const roomAt=new Int16Array(4096).fill(-1);
 for(const [k,r]of rooms.entries()){const b=r.bounds;if(!b||!Number.isInteger(b.width)||!Number.isInteger(b.height))fail('BSP room bounds invalid');for(let y=Math.max(0,b.y-f.bounds.y);y<Math.min(64,b.y+b.height-f.bounds.y);y++)for(let x=Math.max(0,b.x-f.bounds.x);x<Math.min(64,b.x+b.width-f.bounds.x);x++)roomAt[y*64+x]=k;}
 const cx=30+Math.floor(hash(11,1,s)*5),cy=30+Math.floor(hash(12,1,s)*5),rx=7+Math.floor(hash(13,1,s)*4)+(floor-1),ry=6+Math.floor(hash(14,1,s)*4)+(floor===3?1:0),courtyard=[],teaching=[],publicCells=[],partitionCandidates=[];
 const bayLayouts=rooms.map((r,k)=>({room:k,pitchX:10+Math.floor(hash(k,131,s)*6),pitchY:10+Math.floor(hash(k,133,s)*6),large:r.bounds.width>24||r.bounds.height>24}));
 for(const i of cells){const x=i%64,y=i>>6,isCourt=((x-cx)/rx)**2+((y-cy)/ry)**2<=1,room=roomAt[i],b=room>=0?rooms[room].bounds:null,lx=b?x-(b.x-f.bounds.x):0,ly=b?y-(b.y-f.bounds.y):0,depth=b?Math.min(lx,ly,b.width-1-lx,b.height-1-ly):-1,wingMargin=floor===1?2:floor===2?3:4,nearCourt=((x-cx)/(rx+2))**2+((y-cy)/(ry+2))**2<=1,bay=room>=0?bayLayouts[room]:null,bx=bay?((lx-wingMargin)%bay.pitchX+bay.pitchX)%bay.pitchX:0,by=bay?((ly-wingMargin)%bay.pitchY+bay.pitchY)%bay.pitchY:0,seam=bay?.large&&(bx<=1||by<=1),isTeaching=!nearCourt&&room>=0&&rawData[i]===1&&depth>wingMargin&&!seam;
  paint(f,i,isCourt?grass:isTeaching?wood:publicMat);f.biomeMap[i]=owners[isCourt?'courtyard':isTeaching?'teaching-room':'public-concourse'];
  (isCourt?courtyard:isTeaching?teaching:publicCells).push(i);
  // Large genuine BSP leaves become flexible teaching halls with school-use
  // bays. Bay pitch comes from leaf dimensions and seed; these are explicitly
  // projection partitions, never reported as extra BSP leaves.
  const perimeter=(room<0&&rawData[i]===0&&adjacent(i).some(j=>roomAt[j]>=0))||(room>=0&&depth===wingMargin),bayWall=bay?.large&&depth>wingMargin&&((bx===1&&by>2)||(by===1&&bx>2));
  if(!nearCourt&&(perimeter||bayWall))partitionCandidates.push(i);
 }
 const partitions=[];
 for(const i of partitionCandidates)if(!gateSet.has(i)&&canBlock(f,i)){paint(f,i,publicMat,wall);partitions.push(i);}
 // When BSP returns one open-plan leaf, the actual formal G29 nested shells
 // still separate school wings. Never discard that seed or invent BSP rooms.
 const doorwayCandidates=partitions.filter(i=>(i%64>0&&i%64<63&&f.wallMask[i-1]&&f.wallMask[i+1]&&open(f,i-64)&&open(f,i+64))||(i>=64&&i<4032&&f.wallMask[i-64]&&f.wallMask[i+64]&&open(f,i-1)&&open(f,i+1))),carvedDoors=[];
 // A use room needs a real threshold through its partition. Choose from
 // already generated wall spans with walkable space on both sides; opening
 // them cannot disconnect terrain and never touches a formal shell.
 for(const room of rooms.keys()){
  const choices=doorwayCandidates.filter(i=>roomAt[i]===room).sort((a,b)=>hash(a,147,s)-hash(b,147,s));
  for(const i of choices){if(carvedDoors.some(j=>roomAt[j]===room&&Math.abs(i%64-j%64)+Math.abs((i>>6)-(j>>6))<12))continue;paint(f,i,publicMat);carvedDoors.push(i);if(hash(i,149,s)<.65)break;}
 }
 for(const i of carvedDoors)partitions.splice(partitions.indexOf(i),1);
 const partitionSet=new Set(partitions),doors=cells.filter(i=>open(f,i)&&rawData[i]===1&&((i%64>0&&i%64<63&&partitionSet.has(i-1)&&partitionSet.has(i+1))||(i>=64&&i<4032&&partitionSet.has(i-64)&&partitionSet.has(i+64))));
 const furniture=[];
 for(const i of teaching){const r=rooms[roomAt[i]],x=i%64,y=i>>6,b=r.bounds,lx=x-(b.x-f.bounds.x),ly=y-(b.y-f.bounds.y),spacing=floor===1?5:floor===2?3:4;
  if(gateSet.has(i)||doors.includes(i)||lx%spacing!==1||ly%spacing!==1||hash(i,151,s)>(floor===2?.8:.56)||!adjacent(i).every(j=>open(f,j))||!canBlock(f,i))continue;
  const asset=floor===3?'core:obstacle-bookshelf':floor===2&&hash(roomAt[i],157,s)<.4?'core:obstacle-lab-bench':'core:obstacle-office-desk';object(f,i,asset);furniture.push({index:i,asset,room:roomAt[i]});
  const chair=i+64;if(floor!==3&&chair<4096&&teaching.includes(chair)&&!gateSet.has(chair)&&!doors.includes(chair)&&open(f,chair)&&canBlock(f,chair)&&hash(i,153,s)<.72){object(f,chair,'core:obstacle-chair');furniture.push({index:chair,asset:'core:obstacle-chair',room:roomAt[chair]});}
 }
 const seen=new Uint8Array(4096),components=[];for(let i=0;i<4096;i++)if(open(f,i)&&!seen[i]){const q=[i];seen[i]=1;for(let h=0;h<q.length;h++)for(const j of adjacent(q[h]))if(open(f,j)&&!seen[j]){seen[j]=1;q.push(j);}components.push(q);}
 const major=components.sort((a,b)=>b.length-a.length)[0]||[],safe=major.filter(i=>free(i)&&adjacent(i).every(j=>open(f,j))),entryX=Math.round(31.5+.72*32),entryY=Math.round(31.5+.08*32);
 const landDistance=new Int16Array(4096).fill(127),front=[];for(let i=0;i<4096;i++)if(!o.landMask[i]||i%64===0||i%64===63||i<64||i>=4032){landDistance[i]=0;front.push(i);}for(let h=0;h<front.length;h++)for(const j of adjacent(front[h]))if(landDistance[j]>landDistance[front[h]]+1){landDistance[j]=landDistance[front[h]]+1;front.push(j);}
 const entries=safe.filter(i=>!courtyard.includes(i)&&landDistance[i]>=7),spawnIndex=entries.sort((a,b)=>(Math.abs(a%64-entryX)+Math.abs((a>>6)-entryY))-(Math.abs(b%64-entryX)+Math.abs((b>>6)-entryY))||a-b)[0],d=distances(f,spawnIndex),used=[spawnIndex];
 // Selection only reads the finished walls/floors/furniture. Cache each local
 // geometry in this immutable phase; discard the cache before later writers
 // and keep the postwrite verifier's independent live-map measurements.
 const geometryCache=new Map();
 const geometryAt=i=>{
  let geometry=geometryCache.get(i);
  if(!geometry){geometry=schoolGeometry(f,i);geometryCache.set(i,geometry);}
  return geometry;
 };
 const pick=(eligible,score,min=0)=>{const n=safe.filter(i=>d[i]>=min&&eligible(i)&&used.every(j=>Math.abs(i%64-j%64)+Math.abs((i>>6)-(j>>6))>=8)).sort((a,b)=>score(b)-score(a)||a-b)[0];if(n===undefined)fail('school use context has no reachable safe place');used.push(n);return n;};
 const primary=pick(i=>geometryAt(i).teaching>=8,i=>d[i]+geometryAt(i).teaching*.2,24),court=pick(i=>courtyard.includes(i),i=>geometryAt(i).court),service=pick(i=>!courtyard.includes(i),i=>geometryAt(i).public+geometryAt(i).partitions);
 const landmarkIndices={'library-table':primary,'courtyard-bench':court,'service-lockers':service};for(const i of used)f.decorationMap[i]=0;
 const formalWalls=originalWalls.flatMap((v,i)=>v?[i]:[]);
 const receipt={schemaVersion:profile.schemaVersion,world:'W01',floor,chapter:profile.chapters[floor-1],spawnIndex,destinationIndex:primary,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices,sourceSha256:digest(profile.source),terrainSeal:terrainFingerprint(f),rawSource:{pipelineId:'PL10',resourceRef:w.binding.sourceRef,bindingId:w.binding.bindingId,sourceSeed:w.sourceSeed,outputHash:rawHash(raw),roomsHash:digest(roomSource.value),bounds:raw.value.bounds,nodeOrder:w.executed.nodeOrder,work:w.executed.budget.usage},rawRows:Array.from({length:64},(_,y)=>Array.from(rawData.slice(y*64,y*64+64)).join('')),rawRooms:structuredClone(roomSource.value),bayLayouts,carvedDoors,finishedWalls,entry:{landDistance:landDistance[spawnIndex],candidateCount:entries.length},formalWalls,formalGates,courtyard,teaching,publicCells,partitions,doors,furniture,roomCount:rooms.length,court:{cx,cy,rx,ry},authority:'formal G29 shells/gates retained; actual Raw PL10 leaves/perimeters/corridor consumed; purpose and endpoints follow generated space'};
 f.compatibility={...f.compatibility,facilityContent:receipt};produced.set(f,digest(receipt));return receipt;
}
export function verifyCourtyardSchool(f,p,g,l){
 const r=f.compatibility?.facilityContent;
 if(!r||produced.get(f)!==digest(r)||r.sourceSha256!==digest(p.source)||r.terrainSeal!==terrainFingerprint(f)||g?.status!=='POSTWRITE_VERIFIED'||k1FinalMapSHA(f)!==g.finalMapSHA||g.spawn.y*64+g.spawn.x!==r.spawnIndex||g.target.y*64+g.target.x!==r.destinationIndex)fail('school source, physical terrain or objective parent changed');
 const raw={type:'tile-map',value:{bounds:r.rawSource.bounds,width:64,height:64,data:Uint8Array.from(r.rawRows.join(''),Number)}};
 if(rawHash(raw)!==r.rawSource.outputHash||digest(r.rawRooms)!==r.rawSource.roomsHash)fail('school Raw map/rooms changed');
 for(const i of r.formalWalls)if(!f.wallMask[i])fail('formal nested wall erased');
 for(const i of r.finishedWalls)if(f.wallBindings[f.wallMaterialMap[i]]?.material!=='wall-concrete')fail('school built wall finish erased');
 for(const i of r.formalGates)if(!open(f,i))fail('formal school gate closed');
 for(const i of r.partitions)if(!f.wallMask[i]||f.wallBindings[f.wallMaterialMap[i]]?.material!=='wall-wood')fail('actual room boundary erased');
 for(const i of r.doors)if(!open(f,i))fail('actual school room door closed');
 for(const i of r.courtyard)if(!open(f,i)||ground(f,i)!=='surface-grass')fail('school courtyard erased');
 const d=distances(f,r.spawnIndex),biomes=new Map();for(let i=0;i<4096;i++)if(open(f,i))biomes.set(f.biomeMap[i],(biomes.get(f.biomeMap[i])||0)+1);const total=[...biomes.values()].reduce((a,b)=>a+b,0);
 if(biomes.size<3||[...biomes.values()].some(n=>n/total<.03)||r.courtyard.length<40||r.teaching.length<80||r.publicCells.length<40||r.partitions.length<8||r.doors.length<1)fail('school use distribution missing '+JSON.stringify({biomes:[...biomes],court:r.courtyard.length,teaching:r.teaching.length,public:r.publicCells.length,parts:r.partitions.length,doors:r.doors.length}));
 const places=p.places.map(p=>{const i=r.landmarkIndices[p.id],record=l?.landmarks?.find(q=>q.id===p.id),asset=f.objectBindings[f.objectMap[i]]?.asset;if(!open(f,i)||d[i]<0||!record?.reachable||asset!==p.asset)fail('school place missing/unreachable '+p.id);return{id:p.id,index:i,distance:d[i],asset,geometry:schoolGeometry(f,i)};});
 return{status:'POSTWRITE_VERIFIED',world:r.world,floor:r.floor,chapter:r.chapter,terrainSeal:r.terrainSeal,sourceSha256:r.sourceSha256,finalMapSha256:g.finalMapSHA,places,biomeCount:biomes.size,biomeShares:Object.fromEntries([...biomes].map(([id,n])=>[id,n/total])),roomCount:r.roomCount,court:r.court,entry:r.entry,finishedWallCount:r.finishedWalls.length,courtyardCells:r.courtyard.length,teachingCells:r.teaching.length,publicCells:r.publicCells.length,formalWallCount:r.formalWalls.length,formalGateCount:r.formalGates.length,partitionCount:r.partitions.length,doorCount:r.doors.length,furnitureCount:r.furniture.length,rawSource:r.rawSource};
}
