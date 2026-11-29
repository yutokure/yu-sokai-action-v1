// W02: finite arid irrigation gardens. Original BSP rooms and their actual MST
// determine compartments and maintenance paths. A one-room BSP is a valid quiet
// garden, not a reason to invent a graph edge or search for a different seed.
import { mmeSha256Hex, canonicalMMESerialize } from './mme-contract.js';
import { k1FinalMapSHA } from './mme-k1-execution.js';
import { palette, paint, hash, field, writable, open, distances, biomeOwners, terrainFingerprint } from './mme-nature-fields.js';
const parents = new WeakMap();
const fail = message => { const e = Error(message); e.code='E_REGIONAL_CONTENT'; throw e; };
const plain = v => ArrayBuffer.isView(v)?Array.from(v):Array.isArray(v)?v.map(plain):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).map(([k,a])=>[k,plain(a)])):v;
const digest = v => mmeSha256Hex(canonicalMMESerialize(plain(v)));
const adjacent = i => [i%64?i-1:-1,i%64<63?i+1:-1,i>=64?i-64:-1,i<4032?i+64:-1].filter(j=>j>=0);
const rect = (x,y,w,h) => { const a=[];for(let yy=Math.max(0,y);yy<Math.min(64,y+h);yy++)for(let xx=Math.max(0,x);xx<Math.min(64,x+w);xx++)a.push(yy*64+xx);return a; };
const material = (f,i) => f.wallMask[i]?f.wallBindings[f.wallMaterialMap[i]]?.material:f.floorBindings[f.floorMaterialMap[i]]?.material;
// Every optional barrier preserves the existing local four-connected walk.
function canBlock(f,i) { const ns=adjacent(i).filter(j=>open(f,j)),domain=new Set(rect(i%64-2,(i>>6)-2,5,5)),q=ns.slice(0,1),seen=new Set(q);for(let h=0;h<q.length;h++)for(const j of adjacent(q[h]))if(j!==i&&domain.has(j)&&open(f,j)&&!seen.has(j)){seen.add(j);q.push(j);}return ns.every(j=>seen.has(j)); }
export function validateGardenContent(p,id) {
 const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
 if(!exact(p,['schemaVersion','world','chapters','destinationLandmarkId','landmarkAsset','places','source'])||!exact(p.source,['pipelineId','file','fileSha256','bindingId','resourceRef','projectionRevision'])||p.places?.some(v=>!exact(v,['id','nameJa','asset'])))fail('Garden content has unknown or missing fields');
 if(p.schemaVersion!=='t06-regional-content-v1'||p.world!=='W02'||id!=='mme-06-02'||p.chapters?.length!==3||p.chapters.some(v=>typeof v!=='string'||!v.trim())||p.destinationLandmarkId!=='shared-water-court'||p.landmarkAsset!=='core:obstacle-well'||p.places?.length!==1||p.places[0].id!==p.destinationLandmarkId||p.places[0].asset!==p.landmarkAsset||p.source.pipelineId!=='PL18'||p.source.bindingId!=='w02-garden-compartments'||p.source.resourceRef!=='mega-mega-expansion-t06:pl18-irrigation-gardens'||p.source.projectionRevision!=='pl18-irrigation-gardens-v1')fail('Invalid T06 W02 garden identity');
 return p;
}
export function validateGardenRaw(outputs) {
 if(!outputs||Object.keys(outputs).sort().join(',')!=='delaunay,mask,paths,points,rooms,tree'||outputs.rooms?.type!=='room-set'||outputs.points?.type!=='point-set'||outputs.delaunay?.type!=='graph'||outputs.tree?.type!=='graph'||outputs.paths?.type!=='path-set'||outputs.mask?.type!=='binary-mask'||outputs.mask.value.data.length!==4096)fail('PL18 typed endpoints missing');
 const rooms=outputs.rooms.value.items,points=outputs.points.value.items,del=outputs.delaunay.value,tree=outputs.tree.value,paths=outputs.paths.value.items,n=rooms.length;
 if(n<1||n>96||points.length!==n||outputs.rooms.value.algorithm!=='bsp'||del.algorithm!=='delaunay'||del.algorithmVersion!=='delaunay-v2'||tree.algorithm!=='minimum-spanning-tree'||tree.edges.length!==n-1||paths.length!==n-1||digest(tree.points)!==digest(del.points))fail('PL18 original room/tree identity differs');
 for(let k=0;k<n;k++)if(points[k].x!==rooms[k].bounds.x+(rooms[k].bounds.width-1)/2||points[k].y!==rooms[k].bounds.y+(rooms[k].bounds.height-1)/2)fail('PL18 centroids detached from genuine BSP rooms');
 const parent=Array.from({length:n},(_,i)=>i),find=i=>parent[i]===i?i:parent[i]=find(parent[i]),edges=new Set(del.edges.map(e=>`${e.from}:${e.to}`));
 for(let k=0;k<tree.edges.length;k++){const e=tree.edges[k],a=find(e.from),b=find(e.to);if(a===b||!edges.has(`${e.from}:${e.to}`)||digest(paths[k].points)!==digest([tree.points[e.from],tree.points[e.to]]))fail('PL18 paths are not its connected Delaunay MST');parent[a]=b;}
 for(const p of points)if(n>1&&!outputs.mask.value.data[(Math.round(p.y)-outputs.mask.value.bounds.y)*64+Math.round(p.x)-outputs.mask.value.bounds.x])fail('PL18 mask lost genuine path endpoint');
 if(n===1&&outputs.mask.value.data.some(Boolean))fail('Single-room PL18 fabricated a graph path');
 return outputs;
}
export function produceGardenContent(f,o) {
 const {profile,seed:s,floor}=o,w=o.typedSource;validateGardenContent(profile,'mme-06-02');
 if(f.bounds.width!==64||f.bounds.height!==64||![1,2,3].includes(floor)||w?.binding?.bindingId!==profile.source.bindingId||w.binding.sourceRef!==profile.source.resourceRef||w.executed?.nodeOrder.join(',')!=='bsp,centroids,delaunay,mst,paths,mask')fail('Bounded genuine PL18 witness missing');
 const raw=plain(validateGardenRaw(w.executed.outputs)),work=w.executed.budget.usage,limits=w.executed.budget.limits,bounds=raw.mask.value.bounds,mask=raw.mask.value.data;
 if(work.nodes!==6||Object.keys(work).some(k=>work[k]>limits[k]))fail('Actual PL18 work exceeds declared bounded budget');
 const rooms=raw.rooms.value.items.map(r=>({...r,bounds:{...r.bounds,x:r.bounds.x-bounds.x,y:r.bounds.y-bounds.y},center:{x:r.center.x-bounds.x,y:r.center.y-bounds.y}})),cells=Array.from({length:4096},(_,i)=>i).filter(i=>writable(f,o,i)),p=palette(f),sand=p.ground('surface-sand'),earth=p.ground('surface-dirt'),stone=p.ground('surface-cobblestone'),grass=p.ground('surface-grass'),wall=p.wall('surface-brick-as-wall'),water=p.wall('surface-deep-water-as-wall'),fern=p.decor('fern'),herb=p.decor('potted-herb'),owners=biomeOwners(f,['dry-court','waterbank','garden-soil']);
 for(const i of cells){paint(f,i,sand);f.biomeMap[i]=owners['dry-court'];}
 // These are the actual PL18 path cells, used as public maintenance paths.
 const links=cells.filter(i=>mask[i]);for(const i of links){paint(f,i,stone);f.biomeMap[i]=owners.waterbank;}
 const fields=Object.entries(o.view?.fieldSnapshots??{}).map(([id,t])=>({id,value:t.value??t}));
 const sample=(name,i)=>{const v=fields.find(v=>v.id.includes(name))?.value,b=v?.bounds??f.bounds,a=v?.data;const x=f.bounds.x+i%64-b.x,y=f.bounds.y+(i>>6)-b.y;return a&&x>=0&&y>=0&&x<b.width&&y<b.height?Number(a[y*b.width+x]):.5;};
 const fieldHashes=Object.fromEntries(fields.map(v=>[v.id,digest(v.value)]));
 const pathSet=new Set(links),gardens=[];
 // A source room defines a bounded enclosed garden opportunity. Room size,
 // terrain availability and moisture-like field govern useful planted space.
 for(const room of rooms){
  const r=room.bounds,center=room.center.y*64+room.center.x,candidates=rect(room.center.x-5,room.center.y-5,11,11).filter(i=>i%64>=r.x&&i%64<r.x+r.width&&(i>>6)>=r.y&&(i>>6)<r.y+r.height&&writable(f,o,i)&&open(f,i)&&adjacent(i).every(j=>writable(f,o,j)&&open(f,j))).sort((a,b)=>Math.hypot(a%64-room.center.x,(a>>6)-room.center.y)-Math.hypot(b%64-room.center.x,(b>>6)-room.center.y));
  if(!candidates.length)continue;
  // A nearest centre can sit on a thin remnant beside a protected G21 river.
  // Compare true usable room area within the same bounded source neighborhood.
  const horizontal=r.width>=r.height,roomHalfX=Math.max(2,Math.min(horizontal?13:8,Math.floor(r.width/2)-2)),roomHalfY=Math.max(2,Math.min(horizontal?8:13,Math.floor(r.height/2)-2));
  const usable=i=>rect(i%64-roomHalfX,(i>>6)-roomHalfY,roomHalfX*2+1,roomHalfY*2+1).filter(j=>j%64>=r.x&&j%64<r.x+r.width&&(j>>6)>=r.y&&(j>>6)<r.y+r.height&&writable(f,o,j)&&open(f,j)).length;
  const scored=candidates.map(i=>({i,score:usable(i)})).sort((a,b)=>b.score-a.score||Math.hypot(a.i%64-room.center.x,(a.i>>6)-room.center.y)-Math.hypot(b.i%64-room.center.x,(b.i>>6)-room.center.y)),c=scored[0].i,along=horizontal?1:64,across=horizontal?64:1;
  const halfLong=Math.max(2,Math.min(13,Math.floor((horizontal?r.width:r.height)/2)-2)),halfWide=Math.max(2,Math.min(8,Math.floor((horizontal?r.height:r.width)/2)-2)),area=rect(c%64-(horizontal?halfLong:halfWide),(c>>6)-(horizontal?halfWide:halfLong),(horizontal?halfLong:halfWide)*2+1,(horizontal?halfWide:halfLong)*2+1).filter(i=>i%64>=r.x&&i%64<r.x+r.width&&(i>>6)>=r.y&&(i>>6)<r.y+r.height&&writable(f,o,i)&&open(f,i));
  const waterCells=[],bankCells=[],bedCells=[],walls=[],gates=[],plants=[],extent=Math.min(halfLong-1,3+floor*2);
  // The well/pavilion approach stays dry. Water starts beside it, fed by the
  // fictional local storage well; no simulated qanat or false G21 river claim.
  for(const offset of [2,...(floor>=2?[-2]:[]),...(floor>=3?[4]:[])])for(let k=-extent;k<=extent;k++){const i=c+k*along+offset*across;if(area.includes(i)&&!pathSet.has(i)&&i!==c&&open(f,i)&&canBlock(f,i)){paint(f,i,stone,water);waterCells.push(i);}}
  if(waterCells.length<2){for(const i of waterCells)paint(f,i,sand);continue;}
  const wet=new Int16Array(4096).fill(127),q=[...waterCells];for(const i of q)wet[i]=0;for(let h=0;h<q.length;h++)if(wet[q[h]]<6)for(const j of adjacent(q[h]))if(wet[j]>wet[q[h]]+1){wet[j]=wet[q[h]]+1;q.push(j);}
  for(const i of area){if(!open(f,i)||i===c||pathSet.has(i))continue;const dx=i%64-c%64,dy=(i>>6)-(c>>6),long=horizontal?dx:dy,wide=horizontal?dy:dx,edge=Math.abs(long)===halfLong||Math.abs(wide)===halfWide;
   // Opposed open ends and several genuine path intersections admit detours.
   if(edge&&Math.abs(long)<halfLong-1&&Math.abs(wide)===halfWide&&!adjacent(i).some(j=>pathSet.has(j))&&hash(room.center.x,room.center.y,s)<.85&&canBlock(f,i)){paint(f,i,earth,wall);walls.push(i);continue;}
   if(edge){gates.push(i);continue;}
   if(wet[i]<=1){paint(f,i,stone);f.biomeMap[i]=owners.waterbank;bankCells.push(i);}
   else if(wet[i]<=4&&Math.abs(long)<=extent+1&&field(i%64,i>>6,s^1802,8)<.73+sample('moisture',i)*.18){const planted=(long+halfLong)%3!==0;paint(f,i,planted?earth:grass,0,planted&&hash(i,181,s)<(.08+floor*.04+sample('moisture',i)*.12-sample('elevation',i)*.025)?fern:0);f.biomeMap[i]=owners['garden-soil'];bedCells.push(i);if(f.decorationMap[i])plants.push(i);}
  }
  paint(f,c,stone);f.biomeMap[c]=owners.waterbank;
  // Shade pots are optional along the actual watered bed, never uniform scatter.
  for(const i of bedCells)if(hash(i,184,s)<.045&&adjacent(i).some(j=>walls.includes(j))){f.decorationMap[i]=herb;plants.push(i);}
  gardens.push({roomId:room.id,sourceCenter:room.center,center:c,horizontal,halfLong,halfWide,extent,area,waterCells,bankCells,bedCells,walls,gates,plants});
 }
 if(!gardens.length)fail('No genuine BSP room supports a reachable irrigation garden');
 const primary=gardens.slice().sort((a,b)=>b.waterCells.length+b.bedCells.length-a.waterCells.length-a.bedCells.length||hash(a.center,187,s)-hash(b.center,187,s))[0],destinationIndex=primary.center,d=distances(f,destinationIndex),spawnIndex=cells.filter(i=>d[i]>=24&&open(f,i)&&adjacent(i).every(j=>open(f,j))).sort((a,b)=>d[b]-d[a]||hash(a,188,s)-hash(b,188,s))[0];
 if(spawnIndex===undefined)fail('Garden reservoir has no distant reachable entry');
 // Three resident functions arise from actual water use, not a receipt-only map.
 const count=id=>cells.filter(i=>open(f,i)&&f.biomeMap[i]===owners[id]).length;if(count('garden-soil')<8||count('waterbank')<8||count('dry-court')<8)fail('Real dry/bank/cultivated resident ground missing');
 const sourceProjection={rooms,links,gardens,fieldHashes,primaryRoomId:primary.roomId},rawSource={pipelineId:'PL18',resourceRef:w.binding.sourceRef,bindingId:w.binding.bindingId,sourceSeed:w.sourceSeed,nodeOrder:w.executed.nodeOrder,work:plain(work),limits:plain(limits),outputsHash:digest(raw),endpointHashes:Object.fromEntries(Object.entries(raw).map(([k,v])=>[k,digest(v)])),roomCount:rooms.length,pointCount:raw.points.value.items.length,treeEdgeCount:raw.tree.value.edges.length,rawBounds:bounds};
 f.compatibility={...f.compatibility,regionalContent:{schemaVersion:profile.schemaVersion,world:profile.world,seed:s,floor,chapter:profile.chapters[floor-1],spawnIndex,destinationIndex,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices:{[profile.destinationLandmarkId]:destinationIndex},rawSource,rawOutputs:raw,sourceProjection,rawSourceHash:digest(rawSource),sourceProjectionHash:digest(sourceProjection),sourceSha256:digest(profile.source),terrainSeal:terrainFingerprint(f)}};
 parents.set(f,{rawHash:digest(raw),projectionHash:digest(sourceProjection),seed:s,floor});f.decorationMap[spawnIndex]=0;f.decorationMap[destinationIndex]=0;return f.compatibility.regionalContent;
}
export function verifyGardenContent(f,profile,goal,landmarks) {
 validateGardenContent(profile,'mme-06-02');const r=f.compatibility?.regionalContent,parent=parents.get(f);
 if(!parent||r?.floor!==parent.floor||r?.seed!==parent.seed||digest(r.rawOutputs)!==parent.rawHash||digest(r.sourceProjection)!==parent.projectionHash)fail('Garden final receipt detached from actual producer source/Floor');
 if(r.terrainSeal!==terrainFingerprint(f)||r.sourceSha256!==digest(profile.source)||k1FinalMapSHA(f)!==goal?.finalMapSHA||goal?.status!=='POSTWRITE_VERIFIED'||goal.spawn.y*64+goal.spawn.x!==r.spawnIndex||goal.target.y*64+goal.target.x!==r.destinationIndex||r.chapter!==profile.chapters[parent.floor-1])fail('Garden final terrain/objective/source seal differs');
 const raw=validateGardenRaw(r.rawOutputs),sc=r.sourceProjection,mask=raw.mask.value.data;if(digest(raw)!==r.rawSource.outputsHash||digest(r.rawSource)!==r.rawSourceHash||digest(sc)!==r.sourceProjectionHash||Object.entries(raw).some(([k,v])=>digest(v)!==r.rawSource.endpointHashes[k])||r.rawSource.bindingId!==profile.source.bindingId||r.rawSource.resourceRef!==profile.source.resourceRef)fail('Garden Raw source changed');
 for(const i of sc.links)if(!mask[i]||!open(f,i)||material(f,i)!=='surface-cobblestone')fail('Actual MST maintenance path lost');
 const d=distances(f,r.spawnIndex),primary=sc.gardens.find(g=>g.roomId===sc.primaryRoomId),landmark=landmarks?.landmarks?.find(v=>v.id===profile.destinationLandmarkId);
 for(const g of sc.gardens){if(!sc.rooms.some(v=>v.id===g.roomId&&digest(v.center)===digest(g.sourceCenter))||Math.hypot(g.center%64-g.sourceCenter.x,(g.center>>6)-g.sourceCenter.y)>8||g.extent!==Math.min(g.halfLong-1,3+parent.floor*2)||!open(f,g.center)||g.waterCells.length<2)fail('Irrigation garden detached from BSP room');
  for(const i of g.waterCells)if(!f.wallMask[i]||material(f,i)!=='surface-deep-water-as-wall'||!adjacent(i).some(j=>open(f,j)))fail('Irrigation trough lost blocked water and accessible bank');
  for(const i of g.bankCells)if(!open(f,i)||material(f,i)!=='surface-cobblestone'||!adjacent(i).some(j=>g.waterCells.includes(j)))fail('Irrigation bank lost water relation');
  if(g.walls.some(i=>!f.wallMask[i]||material(f,i)!=='surface-brick-as-wall')||g.gates.some(i=>!open(f,i))||g.bedCells.some(i=>!open(f,i)||!['surface-dirt','surface-grass'].includes(material(f,i))))fail('Garden enclosure/cultivated beds lost physical use');
 }
 const biomes=new Map(),grounds={};for(let i=0;i<4096;i++)if(open(f,i)){biomes.set(f.biomeMap[i],(biomes.get(f.biomeMap[i])??0)+1);grounds[material(f,i)]=(grounds[material(f,i)]??0)+1;}
 if(!primary||primary.center!==r.destinationIndex||!landmark?.reachable||f.objectBindings[f.objectMap[r.destinationIndex]]?.asset!==profile.landmarkAsset||d[r.destinationIndex]<24||biomes.size<3||primary.bankCells.every(i=>d[i]<0))fail('Garden actual shared reservoir/progression/biomes missing');
 return {status:'POSTWRITE_VERIFIED',world:r.world,floor:r.floor,chapter:r.chapter,terrainSeal:r.terrainSeal,sourceSha256:r.sourceSha256,sourceProjectionHash:r.sourceProjectionHash,rawSource:r.rawSource,gardens:sc.gardens.length,waterCells:sc.gardens.reduce((n,g)=>n+g.waterCells.length,0),bedCells:sc.gardens.reduce((n,g)=>n+g.bedCells.length,0),walls:sc.gardens.reduce((n,g)=>n+g.walls.length,0),linkCells:sc.links.length,biomeCount:biomes.size,biomeCells:Object.fromEntries(biomes),grounds,spawnIndex:r.spawnIndex,destinationIndex:r.destinationIndex,goalDistance:d[r.destinationIndex],finalMapSha256:goal.finalMapSHA};
}
