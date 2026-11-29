// Actual G29 hierarchy and complete PL29 interiors. Corridors are preexisting
// reversible space; a room may never erase a formal gate or carve its Raw.
import {normalizeBinding} from '../core-visuals/bindings.js';
import {canonicalMMESerialize,mmeSha256Hex} from './mme-contract.js';
import {k1FinalMapSHA} from './mme-k1-execution.js';
import {palette,paint,hash,field,open,biomeOwners,distances,terrainFingerprint} from './mme-nature-fields.js';
import {hotelComponents} from './mme-hotel-ring.js';
const digest=v=>mmeSha256Hex(canonicalMMESerialize(v)),parents=new WeakMap(),N=4096;
const fail=m=>{const e=Error('T20 hotel: '+m);e.code='E_DREAM_CONTENT';throw e;};
const adj=i=>[i%64?i-1:-1,i%64<63?i+1:-1,i>=64?i-64:-1,i<4032?i+64:-1].filter(j=>j>=0);
const rect=(x,y,w,h)=>Array.from({length:w*h},(_,n)=>(y+Math.floor(n/w))*64+x+n%w);
const walk=v=>v===1||v===2;
function put(f,i,asset){const binding=normalizeBinding('object',{asset,collision:'passable',...(asset==='core:obstacle-dream-door'?{appearance:{palette:{body:'#6e4c30',trim:'#cfb064',metal:'#d8bf7a',surface:'#61432d',outline:'#211a13',emissive:'#d5ad60'}}}:{})});let n=f.objectBindings.findIndex(v=>JSON.stringify(v)===JSON.stringify(binding));if(n<0){n=f.objectBindings.length;f.objectBindings.push(binding);}f.objectMap[i]=n;f.objectCollisionMask[i]=0;f.decorationMap[i]=0;}
export function produceDreamHotel(f,o){
 const {profile,seed,floor}=o;
 if(f.bounds.width!==64||f.bounds.height!==64||![1,2,3].includes(floor)||o.landMask?.length!==N||o.semanticMask?.length!==N)fail('finite actual G29 required');
 const p=palette(f),carpet=p.ground('surface-polished-stone'),guestMat=p.ground('surface-wood-floor'),service=p.ground('surface-metal-floor'),rug=p.floorAsset('core:floor-checker'),wall=p.wall('wall-wood'),builtWall=p.wall('wall-concrete'),owners=biomeOwners(f,['carpet-hall','guest-room','linen-service']);
 f.floorBindings[carpet]=normalizeBinding('floor',{materialSet:'yu-standard-tiles:standard-materials',material:'surface-polished-stone',appearance:{tint:'#e5bf3f',hsv:{saturation:1.2,value:1.18}}});
 f.wallBindings[wall]=normalizeBinding('wall',{materialSet:'yu-standard-tiles:standard-materials',material:'wall-wood',appearance:{tint:'#5c9376',hsv:{saturation:1.2,value:1.15}}});
 f.wallBindings[builtWall]=normalizeBinding('wall',{materialSet:'yu-standard-tiles:standard-materials',material:'wall-concrete',appearance:{tint:'#789c82',hsv:{saturation:1.15,value:1.2}}});
 const base=Uint8Array.from({length:N},(_,i)=>Number(open(f,i))),formalWalls=Array.from(f.wallMask),protectedRoute=Array.from(f.protectedRouteMask),initial=base.findIndex(Boolean),baseDistance=distances(f,initial),finishes=[],waterFinishes=[];
 for(let n=0;n<f.wallBindings.length;n++)if(/water/.test(f.wallBindings[n]?.material??'')){const b=f.wallBindings[n];f.wallBindings[n]=normalizeBinding('wall',{...b,appearance:{hsv:{saturation:0,value:.08}}});waterFinishes.push(n);}
 for(let i=0;i<N;i++)if(o.landMask[i]){if(base[i])f.floorMaterialMap[i]=carpet;else if(formalWalls[i])f.wallMaterialMap[i]=builtWall;finishes.push(i);}
 const free=Uint8Array.from(base,(v,i)=>Number(v&&baseDistance[i]>=0&&i%64>1&&i%64<62&&(i>>6)>1&&(i>>6)<62&&o.landMask[i]&&!o.semanticMask[i]&&!protectedRoute[i]));
 const readonlyFields=['floorMask','wallMask','floorMaterialMap','wallMaterialMap','biomeMap','objectMap','objectCollisionMask','decorationMap'],readonly=Array.from({length:N},(_,i)=>i).filter(i=>!free[i]).map(i=>[i,...readonlyFields.map(k=>f[k][i])]);
 const admission=profile.source.templates.map(t=>({id:t.id,accepted:hotelComponents(t).length>0&&hotelComponents(t).every(c=>c.edges.length>0)})),templates=profile.source.templates.filter(t=>admission.find(a=>a.id===t.id).accepted),reserved=new Uint8Array(N),rooms=[],wings=[];
 const wingSize=17+Math.floor(hash(1,2001,seed)*9),pitchX=7+Math.floor(hash(2,2001,seed)*3),pitchY=7+Math.floor(hash(3,2001,seed)*3),phaseX=2+Math.floor(hash(4,2001,seed)*pitchX)+(floor-1)*2,phaseY=2+Math.floor(hash(5,2001,seed)*pitchY)+(floor-1)*3,probability=[.62,.93,.48][floor-1];
 const candidates=Array.from({length:56*56},(_,n)=>(4+Math.floor(n/56))*64+4+n%56).filter(i=>{
  const x=i%64,y=i>>6,wing=Math.floor(x/wingSize)+Math.floor(y/wingSize)*5,transpose=hash(wing,2003,seed)>.5;
  return (transpose?(x-phaseX)%pitchY===0&&(y-phaseY)%pitchX===0:(x-phaseX)%pitchX===0&&(y-phaseY)%pitchY===0);
 }).sort((a,b)=>hash(a,2005,seed)-hash(b,2005,seed)||a-b);
 // Double-loaded hotel wings occupy entire free rectangles. Their repeated
 // real doors face a common corridor; no formal boundary or Raw cell is carved.
 const wingTrials=Array.from({length:56*56},(_,n)=>(4+Math.floor(n/56))*64+4+n%56).sort((a,b)=>hash(a,2031,seed)-hash(b,2031,seed)||a-b);
 for(const origin of wingTrials){
  if(wings.length&&hash(origin,2033,seed)>.0008*[1,1.4,.65][floor-1])continue;
  const x=origin%64,y=origin>>6,vertical=hash(3,2035,seed)>.5,corridorWidth=[3,2,4][floor-1],options=[];
  for(const rw of[3,4])for(const rh of[3,4])for(const count of[1,2,3,4]){
   const possible=templates.filter(t=>t.width===rw&&t.height===rh&&hotelComponents(t).every(c=>c.edges.some(e=>e.normal===(vertical?'east':'south'))&&c.edges.some(e=>e.normal===(vertical?'west':'north'))));
   if(!possible.length)continue;
   const roomW=rw+2,roomH=rh+2,width=vertical?roomW*2+corridorWidth:roomW*count,height=vertical?roomH*count:roomH*2+corridorWidth;
   if(x+width>=61||y+height>=61)continue;
   const cells=rect(x,y,width,height),halo=rect(x-1,y-1,width+2,height+2).filter(i=>!cells.includes(i));
   if(!cells.every(i=>free[i]&&!reserved[i])||!halo.every(i=>base[i]&&baseDistance[i]>=0&&!reserved[i]))continue;
   options.push({rw,rh,count,roomW,roomH,width,height,cells,halo,possible,score:count+hash(origin,rw*71+rh*113+count*137,seed)*1.4});
  }
  if(!options.length)continue;const z=options.sort((a,b)=>b.score-a.score)[0],wing={id:`wing-${origin}`,x,y,vertical,corridorWidth,count:z.count,cells:z.cells,halo:z.halo,rooms:[],corridor:vertical?rect(x+z.roomW,y,corridorWidth,z.height):rect(x,y+z.roomH,z.width,corridorWidth)};
  for(let n=0;n<z.count;n++)for(let side=0;side<2;side++){
   const rx=vertical?x+side*(z.roomW+corridorWidth):x+n*z.roomW,ry=vertical?y+n*z.roomH:y+side*(z.roomH+corridorWidth),t=z.possible[Math.floor(hash(n+side*17,2037,seed^origin)*z.possible.length)],cells=rect(rx,ry,z.roomW,z.roomH),rawCells=rect(rx+1,ry+1,t.width,t.height),shell=cells.filter(i=>!rawCells.includes(i)),use=floor===3&&hash(n,2039,seed^origin)<.42?'service':'guest',r={id:`wing-room-${origin}-${n}-${side}`,wingId:wing.id,templateId:t.id,x:rx,y:ry,width:z.roomW,height:z.roomH,cells,rawCells,shell,halo:wing.corridor,use,doors:[]},normal=vertical?(side?'west':'east'):(side?'north':'south');
   for(const[component,c]of hotelComponents(t).entries()){
    const e=c.edges.filter(e=>e.normal===normal).sort((a,b)=>hash(a.x+a.y*11,2041,seed^origin)-hash(b.x+b.y*11,2041,seed^origin))[0],inside=(ry+1+e.y)*64+rx+1+e.x;
    r.doors.push({...e,inside,component,threshold:inside+e.delta,approach:inside+e.delta*2});
   }
   rooms.push(r);wing.rooms.push(r.id);
  }
  for(const i of[...z.cells,...z.halo])reserved[i]=1;wings.push(wing);
 }
 if(!wings.length)fail('no genuine complete double-loaded hotel wing fits G29');
 for(const origin of candidates){
  if(hash(origin,2007,seed)>probability)continue;
  const x=origin%64,y=origin>>6,fit=templates.filter(t=>x+t.width+3<62&&y+t.height+3<62&&rect(x-1,y-1,t.width+4,t.height+4).every(j=>base[j]&&baseDistance[j]>=0&&!reserved[j])&&rect(x,y,t.width+2,t.height+2).every(j=>free[j]));
  if(!fit.length)continue;const t=fit[Math.floor(hash(origin,2009,seed)*fit.length)],cells=rect(x,y,t.width+2,t.height+2),rawCells=rect(x+1,y+1,t.width,t.height),shell=cells.filter(i=>!rawCells.includes(i)),halo=rect(x-1,y-1,t.width+4,t.height+4).filter(i=>!cells.includes(i));
  const use=hash(origin,2011,seed)<[.12,.08,.43][floor-1]?'service':'guest',r={id:`room-${origin}`,templateId:t.id,x,y,width:t.width+2,height:t.height+2,cells,rawCells,shell,halo,use,doors:[]};
  for(const [component,c]of hotelComponents(t).entries()){
   const edges=c.edges.map(e=>({...e,inside:(y+1+e.y)*64+x+1+e.x})).sort((a,b)=>hash(a.inside,2013,seed)-hash(b.inside,2013,seed));
   const chosen=[edges[0]];if(edges.length>3&&hash(origin,2015,seed)<.22){const e=edges.find(e=>e.normal!==chosen[0].normal);if(e)chosen.push(e);}
   for(const e of chosen)r.doors.push({...e,component,threshold:e.inside+e.delta,approach:e.inside+e.delta*2});
  }
  for(const i of [...cells,...halo])reserved[i]=1;rooms.push(r);
 }
 if(!rooms.length)fail('no complete PL29 room admitted in actual nested G29 '+JSON.stringify({free:free.reduce((a,b)=>a+b),candidates:candidates.length}));
 rooms[0].use='guest';
 const sourceCells=[],furniture=[],roomSet=new Set(rooms.flatMap(r=>r.cells)),serviceCells=[],publicCells=[],landings=new Set(rooms.flatMap(r=>r.halo)),guestLandings=new Set(rooms.filter(r=>r.use==='guest').flatMap(r=>r.halo));
 // Service strips follow generated wing boundaries and local blank-bay space.
 // Their extent changes with Floor; no requested optional room count exists.
 for(const r of rooms){const t=templates.find(t=>t.id===r.templateId),mat=r.use==='guest'?guestMat:service,owner=owners[r.use==='guest'?'guest-room':'linen-service'];
  for(const i of r.shell){paint(f,i,mat,wall);f.biomeMap[i]=owner;}
  for(let n=0;n<r.rawCells.length;n++){const i=r.rawCells[n],v=Number(t.rows[Math.floor(n/t.width)][n%t.width]);paint(f,i,v===2?rug:mat,walk(v)?0:wall);f.biomeMap[i]=owner;sourceCells.push([i,v,r.id]);}
  for(const d of r.doors){paint(f,d.threshold,carpet);f.biomeMap[d.threshold]=owners['carpet-hall'];put(f,d.threshold,'core:obstacle-dream-door');}
  const inside=new Set(r.doors.map(d=>d.inside));
  const eligible=r.rawCells.filter(i=>open(f,i)&&!inside.has(i)).sort((a,b)=>hash(a,2017,seed)-hash(b,2017,seed));
  if(eligible.length&&hash(r.cells[0],2019,seed)<[.55,.26,.08][floor-1]){const i=eligible[0],asset=r.use==='service'?'core:obstacle-wardrobe':'core:obstacle-bed';put(f,i,asset);furniture.push({index:i,asset,roomId:r.id});}
 }
 // Quiet guest galleries are the reachable catchment of genuine guest doors,
 // not a relabelled random patch. Quantile chooses a semantic extent, not a
 // scenic object count; graph distance ties retain entire gallery fronts.
 const guestDistance=new Int16Array(N).fill(-1),front=[];
 for(const room of rooms.filter(r=>r.use==='guest'))for(const door of room.doors)if(guestDistance[door.approach]<0){guestDistance[door.approach]=0;front.push(door.approach);}
 for(let h=0;h<front.length;h++)for(const j of adj(front[h]))if(open(f,j)&&!roomSet.has(j)&&guestDistance[j]<0){guestDistance[j]=guestDistance[front[h]]+1;front.push(j);}
 const galleries=Array.from({length:N},(_,i)=>i).filter(i=>free[i]&&!roomSet.has(i)&&guestDistance[i]>=0),extent=galleries.map(i=>guestDistance[i]).sort((a,b)=>a-b),galleryRadius=extent[Math.floor(extent.length*[.19,.31,.15][floor-1])];
 guestLandings.clear();for(const i of galleries)if(guestDistance[i]<=galleryRadius)guestLandings.add(i);
 for(let i=0;i<N;i++)if(free[i]&&!roomSet.has(i)){
  const x=i%64,y=i>>6,v=field(x,y,seed^202003,13),guest=guestLandings.has(i),isService=!guest&&v<[.29,.23,.45][floor-1];paint(f,i,guest?guestMat:isService?service:carpet);f.biomeMap[i]=owners[guest?'guest-room':isService?'linen-service':'carpet-hall'];if(!guest)(isService?serviceCells:publicCells).push(i);
 }
 const safe=Array.from({length:N},(_,i)=>i).filter(i=>free[i]&&open(f,i)&&!f.objectMap[i]&&!roomSet.has(i)&&adj(i).every(j=>open(f,j))),entry=safe.filter(i=>!landings.has(i));
 const spawnIndex=entry.sort((a,b)=>(Math.abs(a%64-53)+Math.abs((a>>6)-33))-(Math.abs(b%64-53)+Math.abs((b>>6)-33))||a-b)[0];
 if(spawnIndex===undefined)fail('finite safe entry absent');
 const d=distances(f,spawnIndex),target=publicCells.filter(i=>safe.includes(i)&&d[i]>=40&&!protectedRoute[i]).sort((a,b)=>d[b]-d[a]||hash(a,2021,seed)-hash(b,2021,seed))[0];
 if(target===undefined)fail('substantial reachable reception absent '+JSON.stringify({max:Math.max(...d),safe:safe.length,rooms:rooms.length}));
 for(const i of[spawnIndex,target]){f.objectMap[i]=0;f.objectCollisionMask[i]=0;f.decorationMap[i]=0;}
 const receipt={schemaVersion:profile.schemaVersion,world:'W01',floor,chapter:profile.chapters[floor-1],seed,spawnIndex,destinationIndex:target,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices:{[profile.destinationLandmarkId]:target},sourceSha256:digest(profile.source),terrainSeal:terrainFingerprint(f),rooms,wings,sourceCells,furniture,serviceCells,publicCells,readonly,readonlyFields,formalWalls,protectedRoute,admission,finishes,waterFinishes,layout:{wingSize,pitchX,pitchY,phaseX,phaseY,candidateCount:candidates.length,probability,galleryRadius},depth:{roomProbability:probability,serviceThreshold:[.29,.23,.45][floor-1],furnitureProbability:[.55,.26,.08][floor-1]},authority:'Actual finite formal G29 nested walls/gates/axial return retained. Whole genuine PL29 rooms and independent shell thresholds. Conditional repeated wing bays and blank lobbies; no annulus, forced tour, source carving or infinite movement.'};
 f.compatibility={...f.compatibility,dreamContent:receipt};parents.set(f,digest(receipt));return receipt;
}
export function verifyDreamHotel(f,p,g,l){
 const r=f.compatibility?.dreamContent;
 if(!r||parents.get(f)!==digest(r)||r.sourceSha256!==digest(p.source)||r.terrainSeal!==terrainFingerprint(f)||g?.status!=='POSTWRITE_VERIFIED'||g.finalMapSHA!==k1FinalMapSHA(f)||g.spawn.y*64+g.spawn.x!==r.spawnIndex||g.target.y*64+g.target.x!==r.destinationIndex)fail('authenticated source/terrain/Goal parent changed');
 for(const row of r.readonly)for(let k=0;k<r.readonlyFields.length;k++)if(f[r.readonlyFields[k]][row[0]]!==row[k+1])fail('unowned formal carrier changed');
 const d=distances(f,r.spawnIndex),doors=[];
 for(let i=0;i<N;i++){if(r.formalWalls[i]&&!f.wallMask[i])fail('formal nested wall erased');if(r.protectedRoute[i]&&(!open(f,i)||!f.protectedRouteMask[i]||d[i]<0))fail('formal axial return closed');}
 for(const room of r.rooms){const t=p.source.templates.find(t=>t.id===room.templateId);
  if(!t||room.rawCells.join(',')!==rect(room.x+1,room.y+1,t.width,t.height).join(',')||room.cells.join(',')!==rect(room.x,room.y,t.width+2,t.height+2).join(','))fail('whole source footprint detached');
  for(let n=0;n<room.rawCells.length;n++){const i=room.rawCells[n],v=Number(t.rows[Math.floor(n/t.width)][n%t.width]);if(walk(v)?!open(f,i)||d[i]<0:!f.wallMask[i]||f.wallBindings[f.wallMaterialMap[i]]?.material!=='wall-wood')fail('original Raw collision changed');if(v===2&&f.floorBindings[f.floorMaterialMap[i]]?.asset!=='core:floor-checker')fail('original Raw rug lost');}
  for(const i of room.shell)if(!room.doors.some(q=>q.threshold===i)&&!f.wallMask[i])fail('generated shell missing');
  for(const e of room.doors){if(f.objectBindings[f.objectMap[e.threshold]]?.asset!=='core:obstacle-dream-door'||[e.inside,e.threshold,e.approach].some(i=>!open(f,i)||d[i]<0)||e.threshold!==e.inside+e.delta||e.approach!==e.threshold+e.delta||!room.shell.includes(e.threshold)||room.rawCells.includes(e.threshold))fail('actual complete source component door lost');doors.push({roomId:room.id,...e});}
 }
 for(const wing of r.wings)for(const i of wing.corridor)if(!open(f,i)||d[i]<0)fail('shared hotel wing corridor lost');
 for(const e of r.furniture)if(f.objectBindings[f.objectMap[e.index]]?.asset!==e.asset||f.objectCollisionMask[e.index])fail('optional actual furniture lost');
 const counts=new Map();for(let i=0;i<N;i++)if(open(f,i)&&d[i]>=0)counts.set(f.biomeMap[i],(counts.get(f.biomeMap[i])||0)+1);const total=[...counts.values()].reduce((a,b)=>a+b,0),shares=Object.fromEntries([...counts].map(([id,n])=>[id,n/total]));
 const proof=l?.landmarks?.find(x=>x.id===p.destinationLandmarkId),asset=f.objectBindings[f.objectMap[r.destinationIndex]]?.asset;
 if(!proof?.reachable||d[r.destinationIndex]<40||asset!==p.landmarkAsset||[...counts.values()].filter(n=>n/total>=.03).length<3)fail('actual substantial habitats or reception lost '+JSON.stringify({shares,distance:d[r.destinationIndex]}));
 return{status:'POSTWRITE_VERIFIED',world:'W01',floor:r.floor,chapter:r.chapter,sourceSha256:r.sourceSha256,terrainSeal:r.terrainSeal,finalMapSha256:g.finalMapSHA,places:[{id:p.destinationLandmarkId,index:r.destinationIndex,distance:d[r.destinationIndex],asset}],wingCount:r.wings.length,wings:r.wings.map(w=>({id:w.id,x:w.x,y:w.y,vertical:w.vertical,count:w.count,corridorWidth:w.corridorWidth,rooms:w.rooms,corridor:w.corridor})),roomCount:r.rooms.length,sourceCells:r.sourceCells.length,doorCount:doors.length,physicalDoors:doors,biomeShares:shares,roomUses:r.rooms.map(x=>({id:x.id,use:x.use,templateId:x.templateId,cells:x.cells.length})),publicCells:r.publicCells.length,serviceCells:r.serviceCells.length,layout:r.layout,depth:r.depth,readonlyCells:r.readonly.length,formalWalls:r.formalWalls.reduce((a,b)=>a+b),protectedReturnCells:r.protectedRoute.reduce((a,b)=>a+b),furniture:r.furniture.length,rawSource:{pipelineId:'PL29',execution:'build-time',originalWholeTemplates:p.source.templates.map(t=>({id:t.id,rawOutputHash:t.rawOutputHash,definitionHash:t.definitionHash,buildSeed:t.buildSeed,work:t.work}))}};
}
