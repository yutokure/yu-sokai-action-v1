// Root-split Boulevard: complete build-time DLA shapes invade a surviving
// world-origin city grid. The root is a collision body, never just a marker.
import { canonicalMMESerialize, mmeSha256Hex } from './mme-contract.js';
import { k1FinalMapSHA } from './mme-k1-execution.js';
import { palette, paint, hash, field, writable, open, biomeOwners, distances, terrainFingerprint } from './mme-nature-fields.js';
const digest=v=>mmeSha256Hex(canonicalMMESerialize(v)),parents=new WeakMap();
const fail=m=>{const e=Error('T16 boulevard: '+m);e.code='E_DECAY_CONTENT';throw e;};
export const boulevardNeighbors=i=>[i%64?i-1:-1,i%64<63?i+1:-1,i>=64?i-64:-1,i<4032?i+64:-1].filter(i=>i>=0);
export function boulevardAround(i,r=1){const a=[];for(let y=Math.max(0,(i>>6)-r);y<=Math.min(63,(i>>6)+r);y++)for(let x=Math.max(0,i%64-r);x<=Math.min(63,i%64+r);x++)a.push(y*64+x);return a;}
const mod=(v,n)=>(v%n+n)%n,material=(f,i)=>f.floorBindings[f.floorMaterialMap[i]]?.material;
export function boulevardRootProjection(source,seed,floor,centres){
 const transforms=[],body=new Uint8Array(4096),support=new Int16Array(4096).fill(-1);
 // A mandatory invasion plus conditional additional assemblies. There is no
 // trunk, fixed orientation, route order or optional-object quota.
 const attempts=1+Math.floor(hash(61,1601,seed)*3);
 for(let n=0;n<attempts;n++){
  const stamp=source.stamps[Math.floor(hash(n,1602,seed)*source.stamps.length)],points=[];
  for(let y=0;y<stamp.bounds.height;y++)for(let x=0;x<stamp.bounds.width;x++)if(stamp.data[y][x]==='1')points.push([x,y]);
  const minX=Math.min(...points.map(p=>p[0])),maxX=Math.max(...points.map(p=>p[0])),minY=Math.min(...points.map(p=>p[1])),maxY=Math.max(...points.map(p=>p[1]));
  const centre=centres[Math.floor(hash(n,1603,seed)*centres.length)],angle=hash(n,1604,seed)*Math.PI*2;
  const t={stampId:stamp.id,sourceSeed:stamp.sourceSeed,outputHash:stamp.outputHash,x:centre%64+(hash(n,1605,seed)-.5)*5,y:(centre>>6)+(hash(n,1606,seed)-.5)*5,width:25+hash(n,1607,seed)*20+(floor-1)*3,height:24+hash(n,1608,seed)*18+(floor-1)*2,angle,shear:(hash(n,1609,seed)-.5)*.5,sourceBounds:{minX,maxX,minY,maxY}};
  transforms.push(t);const c=Math.cos(angle),s=Math.sin(angle);
  for(let i=0;i<4096;i++){const dx=i%64-t.x,dy=(i>>6)-t.y,u=(dx*c+dy*s)/t.width+.5,v=(-dx*s+dy*c)/t.height+.5,sx=Math.floor(minX+(u+t.shear*(v-.5))*(maxX-minX+1)),sy=Math.floor(minY+v*(maxY-minY+1));if(sx>=0&&sy>=0&&sx<stamp.bounds.width&&sy<stamp.bounds.height&&stamp.data[sy][sx]==='1'){body[i]=1;support[i]=n;}}
 }
 return{transforms,body,support};
}
function localJoinWithout(f,index){
 const adjacent=boulevardNeighbors(index).filter(i=>open(f,i));if(adjacent.length<2)return false;
 const domain=new Set(boulevardAround(index,3)),seen=new Set([adjacent[0]]),q=[adjacent[0]];
 for(let h=0;h<q.length;h++)for(const j of boulevardNeighbors(q[h]))if(j!==index&&domain.has(j)&&open(f,j)&&!seen.has(j)){seen.add(j);q.push(j);}
 return adjacent.every(i=>seen.has(i));
}
export function boulevardGeometry(f,i){
 const near=boulevardAround(i,4),root=near.filter(j=>f.wallMask[j]&&f.wallBindings[f.wallMaterialMap[j]]?.material==='wall-root'),paving=near.filter(j=>open(f,j)&&material(f,j)==='surface-asphalt');
 return{rootWallCells:root.length,oldPavingCells:paving.length,soilCells:near.filter(j=>open(f,j)&&material(f,j)==='surface-dirt').length,greenCells:near.filter(j=>open(f,j)&&material(f,j)==='surface-grass').length};
}
export function produceRootBoulevard(f,o){
 const{profile,seed,floor}=o;if(f.bounds.width!==64||f.bounds.height!==64||![1,2,3].includes(floor)||o.landMask?.length!==4096||o.semanticMask?.length!==4096)fail('bounded formal G33 required');
 const intent=o.plan?.settlementIntent,entrance=intent?.anchors?.find(a=>a.id==='entrance'),core=intent?.anchors?.find(a=>a.id==='core');if(!entrance||!core)fail('actual formal entrance/core absent');
 const p=palette(f),asphalt=p.ground('surface-asphalt'),soil=p.ground('surface-dirt'),grass=p.ground('surface-grass'),root=p.wall('wall-root'),ruin=p.wall('wall-ruin'),rubble=p.decor('rubble'),leaves=p.decor('leaf-litter');
 const owners=biomeOwners(f,['old-hardscape','exposed-substrate','invasive-cover']),originalDistrict=Array.from(f.biomeMap),originalOpen=Uint8Array.from({length:4096},(_,i)=>Number(open(f,i))),start=originalOpen.findIndex(Boolean),connected=distances(f,start),free=Uint8Array.from({length:4096},(_,i)=>Number(originalOpen[i]&&connected[i]>=0&&writable(f,o,i)));
 const readonlyFields=['floorMask','wallMask','objectCollisionMask','biomeMap','floorMaterialMap','wallMaterialMap','objectMap','decorationMap'],readonly=Array.from({length:4096},(_,i)=>i).filter(i=>!free[i]).map(i=>[i,...readonlyFields.map(k=>f[k][i])]);
 const roadCells=Array.from({length:4096},(_,i)=>i).filter(i=>f.protectedRouteMask[i]&&open(f,i));if(!roadCells.length)fail('actual formal arterial absent');
 const oldRoad=Uint8Array.from({length:4096},(_,i)=>Number(mod(i%64+f.bounds.x,12)<3||mod((i>>6)+f.bounds.y,12)<3));
 const centres=Array.from({length:4096},(_,i)=>i).filter(i=>free[i]&&i%64>10&&i%64<54&&(i>>6)>10&&(i>>6)<54&&mod(i%64+f.bounds.x,12)===1&&mod((i>>6)+f.bounds.y,12)===1);
 if(!centres.length)fail('formal city has no legal source registration');
 const projection=boulevardRootProjection(profile.source,seed,floor,centres),body=projection.body,rootCandidates=[];
 for(let i=0;i<4096;i++)if(free[i]){
  const nearRoot=boulevardAround(i,2).some(j=>body[j]),green=!oldRoad[i]&&(nearRoot||field(i%64,i>>6,seed^16011,13)>.51-.05*(floor-1)),kind=body[i]||!oldRoad[i]&&nearRoot&&field(i%64,i>>6,seed^16013,9)>.5?'exposed-substrate':green?'invasive-cover':'old-hardscape';
  paint(f,i,kind==='old-hardscape'?asphalt:kind==='invasive-cover'?grass:soil);f.biomeMap[i]=owners[kind];
  if(body[i]&&boulevardNeighbors(i).filter(j=>body[j]).length>=2)rootCandidates.push(i);
 }
 // Whole-cell additions are accepted only if local remaining passages stay
 // joined. This changes detours while preserving the original component.
 const roots=[];
 for(const i of rootCandidates.sort((a,b)=>hash(a,16015,seed)-hash(b,16015,seed)||a-b))if(localJoinWithout(f,i)){paint(f,i,soil,root);f.biomeMap[i]=owners['exposed-substrate'];roots.push(i);}
 if(roots.length<12)fail('genuine DLA invasion lacks a physical blocking body');
 // Optional broken building corners occur inside old grid lots, away from
 // roots and the surviving streets. They can be absent and are not objectives.
 const ruins=[];
 for(let y=3;y<61;y++)for(let x=3;x<61;x++){const i=y*64+x,ax=mod(x+f.bounds.x,12),ay=mod(y+f.bounds.y,12);if(ax!==5||ay!==5||hash(i,16017,seed)>.6||!free[i])continue;const cells=[i,i+1,i+2,i+64,i+128].filter(j=>free[j]&&!body[j]&&!oldRoad[j]&&open(f,j));if(cells.length<4)continue;const accepted=[];for(const j of cells)if(localJoinWithout(f,j)){paint(f,j,asphalt,ruin);f.biomeMap[j]=owners['old-hardscape'];accepted.push(j);}if(accepted.length)ruins.push({sourceGrid:{x:Math.floor((x+f.bounds.x)/12),y:Math.floor((y+f.bounds.y)/12)},cells:accepted});}
 for(let i=0;i<4096;i++)if(free[i]&&open(f,i)&&hash(i,16019,seed)<.05&&boulevardNeighbors(i).some(j=>f.wallMask[j]))f.decorationMap[i]=material(f,i)==='surface-grass'?leaves:rubble;
 const safe=Array.from({length:4096},(_,i)=>i).filter(i=>free[i]&&open(f,i)&&boulevardNeighbors(i).every(j=>open(f,j))),geometry=new Map(),geom=i=>{if(!geometry.has(i))geometry.set(i,boulevardGeometry(f,i));return geometry.get(i);};
 const primary=safe.filter(i=>geom(i).rootWallCells>=3&&geom(i).oldPavingCells>=6&&geom(i).soilCells>=3);
 if(!primary.length)fail('no real root/paving crossing approach');
 const entry={x:entrance.x-f.bounds.x,y:entrance.y-f.bounds.y},entries=safe.slice().sort((a,b)=>Math.hypot(a%64-entry.x,(a>>6)-entry.y)-Math.hypot(b%64-entry.x,(b>>6)-entry.y)||a-b);let spawnIndex=entries[0],d=distances(f,spawnIndex),choices=primary.filter(i=>d[i]>=24);
 if(!choices.length){const target=primary[0],from=distances(f,target);spawnIndex=safe.slice().sort((a,b)=>from[b]-from[a]||a-b)[0];d=distances(f,spawnIndex);choices=primary.filter(i=>d[i]>=24);}
 const destinationIndex=choices.sort((a,b)=>d[b]-d[a]||hash(a,16021,seed)-hash(b,16021,seed)||a-b)[0];if(!Number.isInteger(destinationIndex))fail('root crossing collapsed near spawn');
 const contact=roots.filter(i=>oldRoad[i]||boulevardNeighbors(i).some(j=>oldRoad[j]&&open(f,j)));
 const detours=[];for(const i of contact){const ns=boulevardNeighbors(i).filter(j=>open(f,j));if(ns.length<2)continue;const dd=distances(f,ns[0]);for(const j of ns.slice(1)){const direct=Math.abs(ns[0]%64-j%64)+Math.abs((ns[0]>>6)-(j>>6));if(dd[j]>direct){detours.push({root:i,from:ns[0],to:j,direct,distance:dd[j]});break;}}if(detours.length>=8)break;}
 if(!contact.length||!detours.length)fail('source roots never interrupt the old street network');
 for(const i of[spawnIndex,destinationIndex])f.decorationMap[i]=0;
 const r={schemaVersion:profile.schemaVersion,world:'W01',floor,chapter:profile.chapters[floor-1],spawnIndex,destinationIndex,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices:{'upheaved-crossing':destinationIndex},sourceSha256:digest(profile.source),terrainSeal:terrainFingerprint(f),gameplaySeed:seed,carrier:{entrance,core,intentHash:intent.computedIntentHash,gridPeriod:12,gridOrigin:{x:0,y:0},districtSha256:digest(originalDistrict)},registrationCentres:centres,transforms:projection.transforms,sourceSupport:Array.from(projection.support),rootBody:Array.from(body),rootCells:roots,rootStreetContacts:contact,rootDetours:detours,ruins,oldRoad:Array.from(oldRoad),landMask:Array.from(o.landMask),readonlyFields,readonly,originalProtectedRoute:Array.from(f.protectedRouteMask),authority:'Formal full64 G33 original grid/patch-mosaic/coast/K2/entrance/core retained. Actual complete build-time PL20 DLA/growth shapes support root collision bodies and soil shoulders. Optional broken corners and grass obey old street/root shelter. Runtime executes no DLA.'};
 f.compatibility={...f.compatibility,decayContent:r};parents.set(f,digest(r));return r;
}
export function verifyRootBoulevard(f,p,goal,landmarks){
 const r=f.compatibility?.decayContent;if(!r||parents.get(f)!==digest(r)||r.sourceSha256!==digest(p.source)||r.terrainSeal!==terrainFingerprint(f)||goal?.status!=='POSTWRITE_VERIFIED'||goal.finalMapSHA!==k1FinalMapSHA(f)||goal.spawn.y*64+goal.spawn.x!==r.spawnIndex||goal.target.y*64+goal.target.x!==r.destinationIndex)fail('source/terrain/goal parent changed');
 const replay=boulevardRootProjection(p.source,r.gameplaySeed,r.floor,r.registrationCentres);if(digest(replay.transforms)!==digest(r.transforms)||digest(Array.from(replay.body))!==digest(r.rootBody)||digest(Array.from(replay.support))!==digest(r.sourceSupport))fail('complete DLA registration/support differs');
 for(const row of r.readonly)for(let k=0;k<r.readonlyFields.length;k++)if(f[r.readonlyFields[k]][row[0]]!==row[k+1])fail('formal/outer/previously blocked ownership changed: '+r.readonlyFields[k]+'/'+row[0]);
 const d=distances(f,r.spawnIndex),biomes=new Map(),grounds={};let walkable=0;
 for(let i=0;i<4096;i++){
  if(!r.landMask[i]&&open(f,i))fail('formal sea became walkable');if(r.originalProtectedRoute[i]&&(!f.protectedRouteMask[i]||!open(f,i)||d[i]<0))fail('formal arterial was erased');
  if(open(f,i)){walkable++;biomes.set(f.biomeMap[i],(biomes.get(f.biomeMap[i])??0)+1);grounds[material(f,i)]=(grounds[material(f,i)]??0)+1;}
 }
 for(const i of r.rootCells)if(!r.rootBody[i]||r.sourceSupport[i]<0||!f.wallMask[i]||f.wallBindings[f.wallMaterialMap[i]]?.material!=='wall-root')fail('actual DLA-supported root body erased');
 for(const ruin of r.ruins)for(const i of ruin.cells)if(!f.wallMask[i]||f.wallBindings[f.wallMaterialMap[i]]?.material!=='wall-ruin')fail('actual old ruin erased');
 for(const row of r.rootDetours){const dd=distances(f,row.from);if(!r.rootCells.includes(row.root)||dd[row.to]!==row.distance||row.distance<=row.direct)fail('physical root detour lost');}
 const shares=Object.fromEntries([...biomes].map(([id,n])=>[id,n/walkable]));if(Object.values(shares).filter(n=>n>=.03).length<3)fail('three meaningful Biome extents lost');
 const i=r.destinationIndex,g=rolGeometry(f,i),record=landmarks?.landmarks?.find(v=>v.id===p.destinationLandmarkId);if(!record?.reachable||!open(f,i)||d[i]<24||f.objectBindings[f.objectMap[i]]?.asset!==p.landmarkAsset||g.rootWallCells<3||g.oldPavingCells<6||g.soilCells<3)fail('required root crossing detached from its physical old pavement/root body');
 return{status:'POSTWRITE_VERIFIED',world:'W01',floor:r.floor,chapter:r.chapter,terrainSeal:r.terrainSeal,finalMapSha256:goal.finalMapSHA,sourceSha256:r.sourceSha256,places:[{id:p.destinationLandmarkId,index:i,distance:d[i],geometry:g}],biomeCount:biomes.size,biomeShares:shares,grounds,rootCells:r.rootCells.length,rootStreetContacts:r.rootStreetContacts.length,rootDetours:r.rootDetours,ruinCount:r.ruins.length,oldGridStreetCells:r.oldRoad.filter((v,i)=>v&&open(f,i)).length,formalRoadCells:r.originalProtectedRoute.filter(Boolean).length,readonlyCells:r.readonly.length,carrier:r.carrier,source:{pipelineId:'PL20',execution:'build-time',runtimeDLA:false,stamps:p.source.stamps.map(s=>({id:s.id,sourceSeed:s.sourceSeed,outputHash:s.outputHash,bounds:s.bounds,nodeOrder:s.nodeOrder,work:s.budgetUsage})),transforms:r.transforms}};
}
const rolGeometry=boulevardGeometry;
