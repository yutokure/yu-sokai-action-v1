// G28 remains the physical annulus. PL29 owns only each whole small interior;
// the hotel owns enclosing shells, real thresholds and purpose distribution.
import {normalizeBinding} from '../core-visuals/bindings.js';
import {canonicalMMESerialize,mmeSha256Hex} from './mme-contract.js';
import {typedTileMapOutputHash} from './mme-typed-output-hash.js';
import {k1FinalMapSHA} from './mme-k1-execution.js';
import {palette,paint,hash,field,open,biomeOwners,distances,terrainFingerprint} from './mme-nature-fields.js';
import {windingCycle,verifyWindingPath} from './mme-myth-ring.js';
const digest=v=>mmeSha256Hex(canonicalMMESerialize(v)),parents=new WeakMap();
const fail=m=>{const e=Error('T09 hotel: '+m);e.code='E_FACILITY_CONTENT';throw e;};
const adj=i=>[i%64?i-1:-1,i%64<63?i+1:-1,i>=64?i-64:-1,i<4032?i+64:-1].filter(j=>j>=0);
const rect=(x,y,w,h)=>Array.from({length:w*h},(_,n)=>(y+Math.floor(n/w))*64+x+n%w);
const radius=i=>Math.hypot(i%64-31.5,(i>>6)-31.5);
const walk=v=>v===1||v===2;
export function hotelComponents(t){
 const seen=new Set(),out=[];
 for(let n=0;n<t.width*t.height;n++)if(walk(Number(t.rows[Math.floor(n/t.width)][n%t.width]))&&!seen.has(n)){
  const q=[n];seen.add(n);
  for(let h=0;h<q.length;h++){const i=q[h],x=i%t.width,y=Math.floor(i/t.width);for(const [dx,dy]of [[1,0],[-1,0],[0,1],[0,-1]])if(x+dx>=0&&x+dx<t.width&&y+dy>=0&&y+dy<t.height){const j=i+dx+dy*t.width;if(walk(Number(t.rows[y+dy][x+dx]))&&!seen.has(j)){seen.add(j);q.push(j);}}}
  const edges=q.flatMap(i=>{const x=i%t.width,y=Math.floor(i/t.width);return [[y===0,'north',-64],[y===t.height-1,'south',64],[x===0,'west',-1],[x===t.width-1,'east',1]].filter(a=>a[0]).map(([,normal,delta])=>({x,y,normal,delta}));});out.push({cells:q,edges});
 }return out;
}
export function validateHotelTemplates(s){
 if(!Array.isArray(s.templates)||s.templates.length!==12||digest(s.templates)!=='998d12965c4285516f32808f3b232206eeb7706d704a57a1d571eef259c9e5fd')fail('sealed actual PL29 library differs');
 const allowed={0:[0,1],1:[0,1,2,3],2:[1,2],3:[1]};
 for(const t of s.templates){if(t.rows.length!==t.height||t.rows.some(r=>r.length!==t.width||!/^[0-3]+$/.test(r)))fail('Raw extent differs');const data=t.rows.flatMap(r=>[...r].map(Number));
  if(typedTileMapOutputHash({type:'tile-map',value:{bounds:{x:0,y:0,width:t.width,height:t.height},width:t.width,height:t.height,data}})!==t.rawOutputHash)fail('actual typed PL29 hash differs');
  for(let y=0;y<t.height;y++)for(let x=0;x<t.width;x++)for(const [dx,dy]of [[1,0],[0,1]])if(x+dx<t.width&&y+dy<t.height){const a=data[y*t.width+x],b=data[(y+dy)*t.width+x+dx];if(!allowed[a].includes(b)||!allowed[b].includes(a))fail('PL29 adjacency violated');}
 }return s;
}
function put(f,i,asset){let n=f.objectBindings.findIndex(v=>v?.asset===asset);if(n<0){n=f.objectBindings.length;if(n>=512)fail('object budget');f.objectBindings.push({asset,collision:'passable'});}f.objectMap[i]=n;f.objectCollisionMask[i]=0;f.decorationMap[i]=0;}
export function produceHotelRing(f,o){
 const {profile,seed,floor}=o;
 if(f.bounds.width!==64||f.bounds.height!==64||![1,2,3].includes(floor)||o.landMask?.length!==4096||o.semanticMask?.length!==4096)fail('formal bounded G28 required');
 const p=palette(f),publicMat=p.ground('surface-polished-stone'),wood=p.ground('surface-wood-floor'),serviceMat=p.ground('surface-metal-floor'),rug=p.floorAsset('core:floor-checker'),wall=p.wall('wall-wood'),builtWall=p.wall('wall-concrete'),owners=biomeOwners(f,['public-concourse','guest-room','service-room']);
 f.wallBindings[builtWall]=normalizeBinding('wall',{materialSet:'yu-standard-tiles:standard-materials',material:'wall-concrete',appearance:{hsv:{saturation:0,value:1.65}}});
 // The retained water is a dark atrium/exterior pool. Its water material and
 // collision are unchanged; suppress ocean colour so rooms remain legible.
 const waterFinishes=[];for(let n=0;n<f.wallBindings.length;n++)if(/water/.test(f.wallBindings[n]?.material??'')){const old=f.wallBindings[n];f.wallBindings[n]=normalizeBinding('wall',{...old,appearance:{hsv:{saturation:0,value:.12}}});waterFinishes.push({binding:n,material:old.material});}
 const base=Uint8Array.from({length:4096},(_,i)=>Number(open(f,i))),cycle=windingCycle(f),cycleSet=new Set(cycle),upstreamDistance=distances(f,cycle[0]),free=Uint8Array.from(base,(v,i)=>Number(v&&upstreamDistance[i]>=0&&i%64>1&&i%64<62&&(i>>6)>1&&(i>>6)<62&&o.landMask[i]&&!o.semanticMask[i]&&!f.protectedRouteMask[i]));
 // Finish retained formal land as an interior, without changing any collision.
 const finishes=[];for(let i=0;i<4096;i++)if(o.landMask[i]){if(base[i])f.floorMaterialMap[i]=publicMat;else if(f.wallMask[i])f.wallMaterialMap[i]=builtWall;finishes.push(i);}
 const fields=['floorMask','wallMask','floorMaterialMap','wallMaterialMap','biomeMap','objectMap','objectCollisionMask','decorationMap'],readonly=Array.from({length:4096},(_,i)=>i).filter(i=>!free[i]).map(i=>[i,...fields.map(k=>f[k][i])]);
 const admission=profile.source.templates.map(t=>({id:t.id,accepted:hotelComponents(t).length>0&&hotelComponents(t).every(c=>c.edges.length>0),components:hotelComponents(t).map(c=>({cells:c.cells.length,boundaryExits:c.edges.length}))})),templates=profile.source.templates.filter(t=>admission.find(a=>a.id===t.id).accepted);
 const attempts=Array.from({length:56*56},(_,n)=>(4+Math.floor(n/56))*64+4+n%56).sort((a,b)=>hash(a,2901,seed)-hash(b,2901,seed)||a-b),reserved=new Uint8Array(4096),rooms=[];
 const placementProbability=[.28,.64,.43][floor-1];
 for(const i of attempts){if(hash(i,2902,seed)>placementProbability)continue;const x=i%64,y=i>>6,fit=templates.filter(t=>x+t.width+2<62&&y+t.height+2<62&&rect(x-1,y-1,t.width+4,t.height+4).every(j=>base[j]&&upstreamDistance[j]>=0&&!reserved[j])&&rect(x,y,t.width+2,t.height+2).every(j=>free[j]&&!cycleSet.has(j)));
  if(!fit.length)continue;const t=fit[Math.floor(hash(i,2903,seed)*fit.length)],width=t.width+2,height=t.height+2,cells=rect(x,y,width,height),halo=rect(x-1,y-1,width+2,height+2).filter(j=>!cells.includes(j)),rawCells=rect(x+1,y+1,t.width,t.height),shell=cells.filter(j=>!rawCells.includes(j)),use=floor===3&&hash(i,2904,seed)<.32?'service':'guest';
  const r={id:`room-${i}`,templateId:t.id,x,y,width,height,cells,rawCells,shell,halo,use,doors:[]};
  // One real shell exit per original Raw component; optional second exit can
  // cross the room, but no Raw cell is carved or substituted to obtain it.
  for(const [component,c]of hotelComponents(t).entries()){
   const ranked=c.edges.map(e=>({...e,inside:(y+1+e.y)*64+x+1+e.x})).sort((a,b)=>hash(a.inside,2905,seed)-hash(b.inside,2905,seed));
   const selected=[ranked[0]];if(ranked.length>3&&hash(i,2906,seed)>(floor===3?.25:.7)){const other=ranked.find(e=>e.normal!==selected[0].normal);if(other)selected.push(other);}
   for(const e of selected){const threshold=e.inside+e.delta,approach=threshold+e.delta;r.doors.push({...e,component,threshold,approach});}
  }
  for(const j of [...cells,...halo])reserved[j]=1;rooms.push(r);
 }
 if(rooms.length<2)fail('insufficient room-shell fit '+JSON.stringify({rooms:rooms.length,free:free.reduce((a,b)=>a+b),admission}));rooms[0].use='guest';
 const roomCells=new Set(rooms.flatMap(r=>r.cells)),serviceWidth=[.17,.22,.34][floor-1],available=Array.from({length:4096},(_,i)=>i).filter(i=>free[i]&&!roomCells.has(i)),serviceBand=new Set(available.slice().sort((a,b)=>(radius(a)+field(a%64,a>>6,seed^2910,9)*4)-(radius(b)+field(b%64,b>>6,seed^2910,9)*4)||a-b).slice(0,Math.floor(available.length*serviceWidth))),publicCells=[],serviceCells=[],guestLandings=new Set(rooms.filter(r=>r.use==='guest').flatMap(r=>r.halo));
 for(const i of available){const service=serviceBand.has(i),guest=guestLandings.has(i);paint(f,i,guest?wood:service?serviceMat:publicMat);f.biomeMap[i]=owners[guest?'guest-room':service?'service-room':'public-concourse'];if(!guest)(service?serviceCells:publicCells).push(i);}
 const sourceCells=[],shellCells=[],furniture=[];
 for(const r of rooms){const t=templates.find(t=>t.id===r.templateId),mat=r.use==='guest'?wood:serviceMat,owner=owners[r.use==='guest'?'guest-room':'service-room'];
  for(const i of r.shell){paint(f,i,mat,wall);f.biomeMap[i]=owner;shellCells.push(i);}
  for(let n=0;n<r.rawCells.length;n++){const i=r.rawCells[n],v=Number(t.rows[Math.floor(n/t.width)][n%t.width]);paint(f,i,v===2?rug:mat,walk(v)?0:wall);f.biomeMap[i]=owner;sourceCells.push([i,v,r.id]);}
  for(const d of r.doors){paint(f,d.threshold,publicMat);f.biomeMap[d.threshold]=owners['public-concourse'];}
  const entrances=new Set(r.doors.map(d=>d.inside)),eligible=r.rawCells.filter(i=>open(f,i)&&!entrances.has(i)).sort((a,b)=>hash(a,2912,seed)-hash(b,2912,seed)||a-b),anchor=eligible[0];
  if(anchor===undefined)fail('no furniture cell in whole room');const asset=r.use==='guest'?'core:obstacle-bed':'core:obstacle-wardrobe';put(f,anchor,asset);furniture.push({index:anchor,asset,roomId:r.id,use:r.use});
  for(const i of eligible.slice(1))if(hash(i,2913,seed)<[.09,.21,.025][floor-1]){const asset=hash(i,2914,seed)<.4?'core:obstacle-chair':'core:obstacle-wardrobe';put(f,i,asset);furniture.push({index:i,asset,roomId:r.id,use:r.use});}
 }
 // A roomy arrival landing faces actual rooms, away from the ocean edge.
 const safe=Array.from({length:4096},(_,i)=>i).filter(i=>free[i]&&open(f,i)&&!f.objectMap[i]&&adj(i).every(j=>open(f,j))),entry=safe.filter(i=>!roomCells.has(i)&&!serviceBand.has(i)),spawnIndex=entry.sort((a,b)=>(Math.abs(a%64-49)+Math.abs((a>>6)-31))-(Math.abs(b%64-49)+Math.abs((b>>6)-31))||a-b)[0],d=distances(f,spawnIndex);
 const guest=safe.filter(i=>rooms.some(r=>r.use==='guest'&&r.rawCells.includes(i))&&d[i]>=40).sort((a,b)=>d[b]-d[a]||a-b)[0],lounge=entry.filter(i=>d[i]>=4&&d[i]<=30&&!cycleSet.has(i)).sort((a,b)=>hash(a,2917,seed)-hash(b,2917,seed)||a-b)[0],linen=safe.filter(i=>serviceBand.has(i)&&d[i]>=0&&!cycleSet.has(i)).sort((a,b)=>d[b]-d[a]||a-b)[0];
 // Raw can be tight. A passable bed is still a genuine usable landing; the
 // landmark writer replaces the same bed at this original reachable cell.
 const destinationIndex=guest??furniture.filter(v=>v.use==='guest'&&d[v.index]>=40&&adj(v.index).some(j=>open(f,j))).sort((a,b)=>d[b.index]-d[a.index])[0]?.index;
 if([spawnIndex,destinationIndex,lounge,linen].some(i=>i===undefined))fail('required hotel places unavailable '+JSON.stringify({safe:safe.length,rooms:rooms.length,max:Math.max(...d)}));
 const landmarkIndices={'guest-bed':destinationIndex,'ring-lounge':lounge,'linen-wardrobe':linen};
 for(const i of [spawnIndex,...Object.values(landmarkIndices)])f.decorationMap[i]=0;
 const receipt={schemaVersion:profile.schemaVersion,world:'W03',floor,chapter:profile.chapters[floor-1],spawnIndex,destinationIndex,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices,sourceSha256:digest(profile.source),terrainSeal:terrainFingerprint(f),rooms,admission,cycle,waterFinishes,sourceCells,shellCells,publicCells,serviceCells,furniture,readonly,readonlyFields:fields,finishes,depth:{placementProbability,serviceWidth,furnitureProbability:[.09,.21,.025][floor-1]},rawSource:{pipelineId:'PL29',execution:'build-time',boundary:'unconstrained Raw; dedicated shell thresholds outside Raw domain',templateHashes:profile.source.templates.map(t=>({id:t.id,rawOutputHash:t.rawOutputHash,definitionHash:t.definitionHash,work:t.work}))},authority:'actual G28 inner/outer water, medial wall gates and protected K2 retained; winding loop preserved; whole PL29 interiors inside generated hotel shells; no fixed tour'};
 f.compatibility={...f.compatibility,facilityContent:receipt};parents.set(f,digest(receipt));return receipt;
}
export function verifyHotelRing(f,p,g,l){
 const r=f.compatibility?.facilityContent;
 if(!r||r.world!=='W03'||parents.get(f)!==digest(r)||r.sourceSha256!==digest(p.source)||r.terrainSeal!==terrainFingerprint(f)||g?.status!=='POSTWRITE_VERIFIED'||g.finalMapSHA!==k1FinalMapSHA(f)||g.spawn.y*64+g.spawn.x!==r.spawnIndex||g.target.y*64+g.target.x!==r.destinationIndex)fail('source/terrain/goal parent changed');
 for(const row of r.readonly)for(let k=0;k<r.readonlyFields.length;k++)if(f[r.readonlyFields[k]][row[0]]!==row[k+1])fail('formal G28/protected/water cell changed');
 const d=distances(f,r.spawnIndex),winding=verifyWindingPath(f,r.cycle),doors=[];
 if(r.cycle.some(i=>d[i]<0))fail('ring disconnected from spawn');
 for(const room of r.rooms){const t=p.source.templates.find(t=>t.id===room.templateId);
  if(!t||room.rawCells.join(',')!==rect(room.x+1,room.y+1,t.width,t.height).join(',')||room.cells.join(',')!==rect(room.x,room.y,t.width+2,t.height+2).join(','))fail('whole source footprint detached');
  for(let n=0;n<room.rawCells.length;n++){const i=room.rawCells[n],v=Number(t.rows[Math.floor(n/t.width)][n%t.width]);if(walk(v)?!open(f,i)||d[i]<0:!f.wallMask[i]||f.wallBindings[f.wallMaterialMap[i]]?.material!=='wall-wood')fail('original PL29 wall/pillar/floor lost');if(v===2&&f.floorBindings[f.floorMaterialMap[i]]?.asset!=='core:floor-checker')fail('original PL29 rug lost');}
  for(const i of room.shell)if(!room.doors.some(q=>q.threshold===i)&&!f.wallMask[i])fail('room shell boundary erased');
  for(const e of room.doors){if([e.inside,e.threshold,e.approach].some(i=>!open(f,i)||d[i]<0)||e.threshold!==e.inside+e.delta||e.approach!==e.threshold+e.delta||!room.shell.includes(e.threshold)||room.rawCells.includes(e.threshold))fail('actual whole-room shell threshold lost');doors.push({roomId:room.id,...e});}
  if(!r.furniture.some(v=>v.roomId===room.id&&(room.use==='guest'?v.asset==='core:obstacle-bed':v.asset==='core:obstacle-wardrobe')))fail('real guest/service room use missing');
 }
 for(const v of r.furniture)if(f.objectBindings[f.objectMap[v.index]]?.asset!==v.asset||f.objectCollisionMask[v.index])fail('real hotel furniture missing');
 for(const [indices,material]of [[r.publicCells,'surface-polished-stone'],[r.serviceCells,'surface-metal-floor']])for(const i of indices)if(!open(f,i)||d[i]<0||f.floorBindings[f.floorMaterialMap[i]]?.material!==material)fail('actual circulation lost '+JSON.stringify({i,distance:d[i],open:open(f,i),actual:f.floorBindings[f.floorMaterialMap[i]],expected:material,baseRegion:r.rooms.filter(q=>q.halo.includes(i)).map(q=>q.id)}));
 const byBiome=new Map();for(let i=0;i<4096;i++)if(open(f,i)&&d[i]>=0)byBiome.set(f.biomeMap[i],(byBiome.get(f.biomeMap[i])||0)+1);const total=[...byBiome.values()].reduce((a,b)=>a+b,0);
 if([...byBiome.values()].filter(n=>n/total>=.03).length<3||r.rooms.length<2||d[r.destinationIndex]<40)fail('hotel use scale missing '+JSON.stringify({byBiome:[...byBiome],total,rooms:r.rooms.length}));
 const places=p.places.map(place=>{const i=r.landmarkIndices[place.id],asset=f.objectBindings[f.objectMap[i]]?.asset;if(!open(f,i)||d[i]<0||!l?.landmarks?.find(q=>q.id===place.id)?.reachable||asset!==place.asset)fail('real hotel place missing '+place.id);return{id:place.id,index:i,distance:d[i],asset};});
 return{status:'POSTWRITE_VERIFIED',world:'W03',floor:r.floor,chapter:r.chapter,terrainSeal:r.terrainSeal,sourceSha256:r.sourceSha256,finalMapSha256:g.finalMapSHA,places,biomeCount:byBiome.size,biomeShares:Object.fromEntries([...byBiome].map(([i,n])=>[i,n/total])),roomCount:r.rooms.length,roomUses:r.rooms.map(q=>({id:q.id,use:q.use,templateId:q.templateId,cells:q.cells.length})),doorCount:doors.length,physicalDoors:doors,winding,publicCells:r.publicCells.length,serviceCells:r.serviceCells.length,readonlyCells:r.readonly.length,furnitureCount:r.furniture.length,depth:r.depth,admission:r.admission,rawSource:r.rawSource};
}
