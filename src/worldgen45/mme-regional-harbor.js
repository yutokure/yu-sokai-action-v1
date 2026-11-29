// T06 W04: genuine packed open work courts and porous hillside block fabric.
// Formal G08 sea/fields own the coast; original Raw1 remains open on writable land.
import { mmeSha256Hex, canonicalMMESerialize } from './mme-contract.js';
import { k1FinalMapSHA } from './mme-k1-execution.js';
import { palette, paint, hash, writable, open, distances, biomeOwners, terrainFingerprint } from './mme-nature-fields.js';
const parents = new WeakMap();
const plain = v => ArrayBuffer.isView(v) ? Array.from(v) : Array.isArray(v) ? v.map(plain) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k,a])=>[k,plain(a)])) : v;
const digest = v => mmeSha256Hex(canonicalMMESerialize(plain(v)));
const fail = message => { const e=Error(message);e.code='E_REGIONAL_CONTENT';throw e; };
const adjacent = i => [i%64?i-1:-1,i%64<63?i+1:-1,i>=64?i-64:-1,i<4032?i+64:-1].filter(j=>j>=0);
const around = (i,r) => {const a=[];for(let y=Math.max(0,(i>>6)-r);y<=Math.min(63,(i>>6)+r);y++)for(let x=Math.max(0,i%64-r);x<=Math.min(63,i%64+r);x++)a.push(y*64+x);return a;};
const cellsOf = b => {const a=[];for(let y=b.y;y<b.y+b.height;y++)for(let x=b.x;x<b.x+b.width;x++)a.push(y*64+x);return a;};
const material = (f,i) => f.wallMask[i] ? f.wallBindings[f.wallMaterialMap[i]]?.material : f.floorBindings[f.floorMaterialMap[i]]?.material;
const exact = (v,keys) => v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const quantile = (a,p) => a.slice().sort((a,b)=>a-b)[Math.floor((a.length-1)*p)];
function canBlock(f,i){const ns=adjacent(i).filter(j=>open(f,j)),seen=new Uint8Array(4096),q=ns.slice(0,1);if(q.length)seen[q[0]]=1;for(let h=0;h<q.length;h++)for(const j of adjacent(q[h]))if(j!==i&&!seen[j]&&open(f,j)){seen[j]=1;q.push(j);}return ns.every(j=>seen[j]);}
export function validateHarborContent(p,id){
  if(!exact(p,['schemaVersion','world','chapters','destinationLandmarkId','landmarkAsset','places','source'])||!exact(p.source,['pipelineId','file','fileSha256','bindingId','resourceRef','projectionRevision'])||p.places?.some(v=>!exact(v,['id','nameJa','asset'])))fail('Harbor content has unknown/missing fields');
  if(p.schemaVersion!=='t06-regional-content-v1'||p.world!=='W04'||id!=='mme-06-04'||p.chapters?.length!==3||p.chapters.some(v=>typeof v!=='string'||!v.trim())||p.destinationLandmarkId!=='loading-apron'||p.landmarkAsset!=='core:obstacle-crate-stack'||p.places?.length!==1||p.places[0].id!==p.destinationLandmarkId||p.places[0].asset!==p.landmarkAsset||p.source.pipelineId!=='PL13'||p.source.bindingId!=='w04-harbor-blocks'||p.source.resourceRef!=='mega-mega-expansion-t06:pl13-harbor-blocks'||p.source.projectionRevision!=='pl13-hillside-port-v3')fail('Invalid T06 W04 harbor identity');return p;
}
export function validateHarborRaw(raw){
  if(!raw||Object.keys(raw).sort().join(',')!=='map,rooms'||raw.rooms?.type!=='room-set'||raw.map?.type!=='tile-map'||raw.map.value.data?.length!==4096)fail('PL13 genuine typed rooms/map endpoints missing');
  const rooms=raw.rooms.value,map=raw.map.value,b=map.bounds,n=rooms.items?.length;
  if(b?.width!==64||b.height!==64||digest(b)!==digest(rooms.bounds)||map.width!==64||map.height!==64||rooms.algorithm!=='room-packing'||rooms.placementStrategy!=='area-descending-bottom-left'||rooms.margin!==1||n<2||n>96||rooms.packedRoomCount!==n||rooms.count!==n||map.roomCount!==n||map.corridorCount!==n-1||map.candidatePairCount!==(n-1)*(n-2)/2||map.candidatePairEvaluations!==map.candidatePairCount||digest(rooms.placementOrder)!==digest(rooms.items.map(r=>r.id))||map.algorithm!=='room-corridor'||map.algorithmVersion!=='room-corridor-v2'||map.corridorWidth!==1||map.corridorEdges?.length!==n-1)fail('PL13 original packing/corridor identity differs');
  const ids=new Set(),raster=new Uint8Array(4096),index=(x,y)=>(y-b.y)*64+x-b.x;
  for(const [k,r]of rooms.items.entries()){
    const q=r.bounds;if(!/^room-(?:[1-9]|[1-8][0-9]|9[0-6])$/.test(r.id)||ids.has(r.id)||![q.x,q.y,q.width,q.height].every(Number.isInteger)||q.width<3||q.width>6||q.height<3||q.height>5||q.x<b.x||q.y<b.y||q.x+q.width>b.x+64||q.y+q.height>b.y+64||r.center.x!==q.x+Math.floor((q.width-1)/2)||r.center.y!==q.y+Math.floor((q.height-1)/2))fail('PL13 original packed room changed');ids.add(r.id);
    for(const prior of rooms.items.slice(0,k)){const a=prior.bounds;if(q.x<a.x+a.width+1&&q.x+q.width+1>a.x&&q.y<a.y+a.height+1&&q.y+q.height+1>a.y)fail('PL13 packed margin lost');}
    for(let y=q.y;y<q.y+q.height;y++)for(let x=q.x;x<q.x+q.width;x++)raster[index(x,y)]=1;
  }
  // The real roomSetInput adapter uses ID order, not packing placement order.
  const ordered=rooms.items.slice().sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
  for(const [k,e]of map.corridorEdges.entries()){
    const a=ordered[k],z=ordered[k+1],ps=e.points;
    if(e.fromRoom!==a.id||e.toRoom!==z.id||e.kind!=='backbone'||!Array.isArray(ps)||ps.length<2||ps.length>3||digest(ps[0])!==digest(a.center)||digest(ps.at(-1))!==digest(z.center))fail('PL13 genuine ID-order corridor endpoints changed');
    let length=0;for(let j=1;j<ps.length;j++){const u=ps[j-1],v=ps[j];if(u.x!==v.x&&u.y!==v.y)fail('PL13 corridor lost axis alignment');const dx=Math.sign(v.x-u.x),dy=Math.sign(v.y-u.y),d=Math.abs(v.x-u.x)+Math.abs(v.y-u.y);length+=d;for(let t=0;t<=d;t++){const x=u.x+dx*t,y=u.y+dy*t;if(!Number.isInteger(x)||!Number.isInteger(y)||x<b.x||x>=b.x+64||y<b.y||y>=b.y+64)fail('PL13 corridor escaped original bounds');raster[index(x,y)]=1;}}
    if(length!==e.length)fail('PL13 corridor genuine length changed');
  }
  if(rooms.candidateEvaluations>rooms.candidateLimit||rooms.candidateLimit>196608||rooms.memoryEstimateBytes>1048576||map.memoryEstimateBytes>1048576||map.passableCells!==Array.from(raster).reduce((n,v)=>n+v,0))fail('PL13 native finite output/work metadata differs');
  if(Array.from(raster).some((v,i)=>v!==map.data[i]))fail('PL13 map differs from genuine room/corridor raster');return raw;
}
function geography(view,bounds,land){
  const fields=Object.entries(view.fieldSnapshots??{}).map(([id,t])=>({id,value:t.value??t})),e=fields.find(v=>v.value.fieldKind==='elevation'),m=fields.find(v=>v.value.fieldKind==='moisture'),macro=view.landmassSnapshot?.value;
  const sample=(v,i)=>{const b=v?.bounds??bounds,x=bounds.x+i%64-b.x,y=bounds.y+(i>>6)-b.y;return v?.data&&x>=0&&y>=0&&x<b.width&&y<b.height?Number(v.data[y*b.width+x]):null;};
  const elevation=Array.from({length:4096},(_,i)=>sample(e?.value,i)),moisture=Array.from({length:4096},(_,i)=>sample(m?.value,i));
  if(!e||!m||elevation.some(v=>!Number.isFinite(v))||moisture.some(v=>!Number.isFinite(v))||view.landmassSnapshot?.type!=='binary-mask'||macro?.kind!=='peninsula-world'||macro.data?.length!==4096||macro.coastDistances?.length!==4096||Array.from(macro.coastDistances).some(v=>!Number.isFinite(v)||v<0)||Array.from(macro.data).some((v,i)=>v!==land[i]))fail('Actual G08 peninsula/elevation/moisture missing');
  return{elevation,moisture,coastDistance:plain(macro.coastDistances),land:plain(macro.data),fieldIds:{elevation:e.id,moisture:m.id},fieldHashes:Object.fromEntries(fields.map(v=>[v.id,digest(v.value)])),macroHash:digest(macro)};
}
// The real semantic ledger uses World archetype IDs, while all three assets
// remain the existing category Biomes. Read those exact IDs rather than names.
function harborOwners(f){const row=biomeOwners(f,['harbor-bank','through-loggia','upper-court']);return{waterbank:row['harbor-bank'],'court-yard':row['through-loggia'],'dry-court':row['upper-court']};}
export function produceHarborContent(f,o){
  const {profile,seed:s,floor}=o,w=o.typedSource;validateHarborContent(profile,'mme-06-04');
  if(f.bounds.width!==64||f.bounds.height!==64||![1,2,3].includes(floor)||w?.binding?.bindingId!==profile.source.bindingId||w.binding.sourceRef!==profile.source.resourceRef||w.executed?.nodeOrder.join(',')!=='packing,corridor')fail('Bounded genuine PL13 witness missing');
  const raw=plain(validateHarborRaw(w.executed.outputs)),work=w.executed.budget.usage,limits=w.executed.budget.limits;if(work.nodes!==2||Object.entries(work).some(([k,v])=>v>0&&(!Number.isFinite(limits[k])||v>limits[k])))fail('PL13 actual declared budget exceeded');
  const nativeSteps=raw.rooms.value.items.reduce((n,r)=>n+r.area,0)+raw.map.value.corridorEdges.reduce((n,e)=>n+e.length+2*e.points.length-1,0)+raw.map.value.candidatePairEvaluations;if(work.steps!==nativeSteps||work.candidates!==raw.rooms.value.candidateEvaluations||work.cells!==4096+raw.rooms.value.items.length)fail('PL13 actual native counters differ from original bounded algorithm');
  const geo=geography(o.view,f.bounds,o.landMask),{elevation,moisture,coastDistance}=geo,cells=Array.from({length:4096},(_,i)=>i).filter(i=>writable(f,o,i)),allowed=new Set(cells),p=palette(f),stone=p.ground('surface-cobblestone'),pale=p.ground('surface-polished-stone'),brick=p.ground('surface-brick'),wood=p.ground('surface-wood-floor'),grass=p.ground('surface-grass'),soil=p.ground('surface-dirt'),gravel=p.ground('surface-gravel'),mass=p.wall('wall-stone'),bush=p.decor('small-bush'),sack=p.decor('sack'),rope=p.decor('rope-coil'),pottery=p.decor('pottery-set'),herb=p.decor('potted-herb'),owners=harborOwners(f);
  const origin=raw.map.value.bounds,membership=new Int16Array(4096).fill(-1),rooms=raw.rooms.value.items.map((r,k)=>{const bounds={...r.bounds,x:r.bounds.x-origin.x,y:r.bounds.y-origin.y},all=cellsOf(bounds),area=all.filter(i=>allowed.has(i));for(const i of all)membership[i]=k;return{id:r.id,bounds,area,height:area.length?area.reduce((n,i)=>n+elevation[i],0)/area.length:null,meanMoisture:area.length?area.reduce((n,i)=>n+moisture[i],0)/area.length:null,seaDistance:area.length?Math.min(...area.map(i=>coastDistance[i])):null};});
  const qCoast=[quantile(cells.map(i=>coastDistance[i]),.33),quantile(cells.map(i=>coastDistance[i]),.68)],qHeight=[quantile(cells.map(i=>elevation[i]),.30),quantile(cells.map(i=>elevation[i]),.58),quantile(cells.map(i=>elevation[i]),.90)],shoreSetback=Math.max(1,quantile(cells.map(i=>coastDistance[i]),[.20,.10,.05][floor-1])),publicMoisture=quantile(cells.map(i=>moisture[i]),[.70,.50,.30][floor-1]);
  // Unbuilt land stays recognizable ground. Paving belongs to actual room uses,
  // source streets and the required quay, rather than a continuous grey blanket.
  for(const i of cells){const biome=coastDistance[i]<=qCoast[0]?'waterbank':coastDistance[i]>qCoast[1]?'dry-court':'court-yard';paint(f,i,coastDistance[i]<=3?gravel:biome==='dry-court'&&moisture[i]>.4?grass:soil);f.biomeMap[i]=owners[biome];}
  const edgesOf=room=>{const b=room.bounds,edges=[{side:'north',cells:Array.from({length:b.width},(_,n)=>(b.y-1)*64+b.x+n)},{side:'south',cells:Array.from({length:b.width},(_,n)=>(b.y+b.height)*64+b.x+n)},{side:'west',cells:Array.from({length:b.height},(_,n)=>(b.y+n)*64+b.x-1)},{side:'east',cells:Array.from({length:b.height},(_,n)=>(b.y+n)*64+b.x+b.width)}];for(const e of edges){e.cells=e.cells.filter(i=>i>=0&&i<4096&&Math.abs(i%64-(b.x+b.width/2))<=b.width/2+1&&allowed.has(i));e.coast=e.cells.length?e.cells.reduce((n,i)=>n+coastDistance[i],0)/e.cells.length:Infinity;e.portals=e.cells.filter(i=>raw.map.value.data[i]&&membership[i]<0);}return edges;};
  // A truly interior room cell keeps its approach inside genuine Raw1 even when
  // the surrounding original-zero block fabric closes. The sea remains real.
  const possible=rooms.flatMap((room,k)=>room.area.filter(i=>adjacent(i).length===4&&adjacent(i).every(j=>allowed.has(j)&&membership[j]===k)&&around(i,6).some(j=>!geo.land[j])).map(center=>({roomId:room.id,center,coast:coastDistance[center],height:elevation[center]}))).sort((a,b)=>a.coast-b.coast||a.height-b.height||hash(a.center,841,s)-hash(b.center,841,s));
  if(!possible.length)fail('No genuine sea-linked room supports harbor loading apron');const primary=possible[0],fronts=[];
  for(const room of rooms){
    if(!room.area.length){room.use='unprojected-sea';room.ground=null;room.portalSides=[];continue;}
    const edges=edgesOf(room),portalSides=edges.filter(e=>e.portals.length).map(e=>e.side),through=portalSides.length>=2,upper=room.height>qHeight[1],quiet=room.height>qHeight[2],shared=through&&room.meanMoisture>=publicMoisture&&room.height>=qHeight[0]&&!quiet;
    room.portalSides=portalSides;room.use=room.id===primary.roomId?'loading-apron':room.seaDistance<=3?'loading-court':quiet?'upper-commons':upper&&floor===3?'garden-court':shared?'through-loggia':room.seaDistance<=qCoast[0]?'work-store':upper?'dwelling':'store';
    const green=['garden-court','upper-garden','upper-commons'].includes(room.use),ground=green?grass:['loading-apron','loading-court'].includes(room.use)?pale:room.use==='through-loggia'?brick:wood;room.ground=f.floorBindings[ground].material;
    for(const i of room.area)paint(f,i,ground,0,green&&moisture[i]>.35&&hash(i,840,s)<.09?bush:0);
    // Only actual public uses widen their seaward/source-linked opening. Other
    // rooms keep their genuine corridor doorways within the shared block mass.
    if(['loading-apron','loading-court','through-loggia','garden-court'].includes(room.use)){
      const candidate=room.use==='through-loggia'||room.use==='garden-court'?edges.filter(e=>e.portals.length):edges;
      candidate.sort((a,b)=>a.coast-b.coast||(a.side<b.side?-1:a.side>b.side?1:0));const e=candidate[0];if(e)fronts.push({roomId:room.id,side:e.side,cells:e.cells.filter(i=>!raw.map.value.data[i])});
    }
  }
  const corridors=cells.filter(i=>raw.map.value.data[i]&&membership[i]<0);for(const i of corridors)paint(f,i,brick);
  const frontSet=new Set(fronts.flatMap(v=>v.cells)),envelope=new Int16Array(4096).fill(-1),envelopeDistance=new Int8Array(4096).fill(127);
  // Entire permissible original-zero pockets within two cells of a real room
  // form shared fabric, including thicker joins. No source rectangle is scaled.
  for(const [k,room]of rooms.entries())if(room.area.length){const b=room.bounds;for(let y=Math.max(0,b.y-2);y<=Math.min(63,b.y+b.height+1);y++)for(let x=Math.max(0,b.x-2);x<=Math.min(63,b.x+b.width+1);x++){const i=y*64+x,dist=Math.max(b.x-x,0,x-b.x-b.width+1,b.y-y,0,y-b.y-b.height+1);if(dist<envelopeDistance[i]){envelopeDistance[i]=dist;envelope[i]=k;}}}
  const walls=[];for(const i of cells)if(!raw.map.value.data[i]&&envelope[i]>=0&&!frontSet.has(i)&&coastDistance[i]>shoreSetback&&elevation[i]<=qHeight[2]&&canBlock(f,i)){paint(f,i,stone,mass);walls.push({index:i,roomId:rooms[envelope[i]].id,sourceDistance:envelopeDistance[i]});}
  // Name and render a built use only after real wall/door geometry exists.
  // A candidate on open ground is an actual passage/work floor/commons, never
  // a metadata-only store, dwelling or sheltered loggia.
  const openingOpportunities=fronts.map(v=>({...v,cells:v.cells.slice()}));
  for(const room of rooms)if(room.area.length){
    const own=new Set(room.area);room.intendedUse=room.use;room.wallCells=walls.filter(w=>adjacent(w.index).some(j=>own.has(j))).map(w=>w.index);room.portalCells=[...new Set(edgesOf(room).flatMap(e=>e.portals).filter(i=>open(f,i)))];room.wallSides=edgesOf(room).filter(e=>e.cells.some(i=>room.wallCells.includes(i))).map(e=>e.side);
    const sheltered=room.wallCells.length>0&&room.portalCells.length>0;
    if(room.use==='through-loggia'&&!sheltered)room.use='open-passage';
    if(['work-store','store'].includes(room.use)&&!sheltered)room.use='open-workground';
    if(room.use==='dwelling'&&(!sheltered||room.wallSides.length<2))room.use=sheltered?'sheltered-court':'upper-commons';
    if(room.use==='garden-court'&&!sheltered)room.use='upper-garden';
    const green=['garden-court','upper-garden','upper-commons'].includes(room.use),ground=green?grass:['loading-apron','loading-court'].includes(room.use)?pale:['through-loggia','open-passage','sheltered-court'].includes(room.use)?brick:['store','work-store','dwelling'].includes(room.use)?wood:room.seaDistance<=3?gravel:soil;room.ground=f.floorBindings[ground].material;for(const i of room.area)paint(f,i,ground,0,green&&moisture[i]>.35&&hash(i,840,s)<.09?bush:0);
  }
  fronts.splice(0,fronts.length,...fronts.filter(front=>['loading-apron','loading-court','through-loggia','garden-court'].includes(rooms.find(room=>room.id===front.roomId).use)));
  const primaryRoom=rooms.find(room=>room.id===primary.roomId),apron=primaryRoom.area;for(const i of apron){paint(f,i,pale);f.biomeMap[i]=owners.waterbank;}
  const destinationIndex=primary.center,d=distances(f,destinationIndex),roomFloor=new Set(rooms.flatMap(room=>room.area)),spawnIndex=cells.filter(i=>roomFloor.has(i)&&open(f,i)&&d[i]>=24&&adjacent(i).every(j=>open(f,j))).sort((a,b)=>(d[b]+elevation[b]*8)-(d[a]+elevation[a]*8)||hash(a,842,s)-hash(b,842,s))[0];
  if(spawnIndex===undefined||!walls.length||!corridors.length)fail('Harbor lacks real block/passages/entry');for(const name of ['waterbank','court-yard','dry-court'])if(cells.filter(i=>open(f,i)&&d[i]>=0&&f.biomeMap[i]===owners[name]).length<8)fail('Harbor resident coastal land use missing');
  const wallSet=new Set(walls.map(c=>c.index)),props=[];for(const room of rooms)for(const i of room.area){if(Math.abs(i%64-spawnIndex%64)+Math.abs((i>>6)-(spawnIndex>>6))<3||Math.abs(i%64-destinationIndex%64)+Math.abs((i>>6)-(destinationIndex>>6))<3||(!adjacent(i).some(j=>wallSet.has(j))&&!(['loading-apron','loading-court'].includes(room.use)&&adjacent(i).some(j=>!room.area.includes(j))))||hash(i,843,s)>(['loading-apron','loading-court'].includes(room.use)?.25:.12))continue;const binding=['work-store','store','loading-court','loading-apron','open-workground'].includes(room.use)?(hash(i,844,s)<.5?sack:rope):['garden-court','upper-garden','upper-commons'].includes(room.use)?herb:pottery;f.decorationMap[i]=binding;props.push({index:i,roomId:room.id,asset:f.decorationBindings[binding].asset});}
  const sourceProjection={rooms,corridors,membership:plain(membership),walls,fronts,openingOpportunities,props,apron,primaryRoomId:primary.roomId,shoreSetback,publicMoisture,qHeight,qCoast,...geo},rawSource={pipelineId:'PL13',resourceRef:w.binding.sourceRef,bindingId:w.binding.bindingId,sourceSeed:w.sourceSeed,nodeOrder:w.executed.nodeOrder,work:plain(work),limits:plain(limits),outputsHash:digest(raw),endpointHashes:Object.fromEntries(Object.entries(raw).map(([k,v])=>[k,digest(v)])),roomCount:rooms.length,corridorCount:raw.map.value.corridorEdges.length,rawBounds:origin};
  f.compatibility={...f.compatibility,regionalContent:{schemaVersion:profile.schemaVersion,world:profile.world,seed:s,floor,chapter:profile.chapters[floor-1],spawnIndex,destinationIndex,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices:{[profile.destinationLandmarkId]:destinationIndex},rawSource,rawOutputs:raw,sourceProjection,rawSourceHash:digest(rawSource),sourceProjectionHash:digest(sourceProjection),sourceSha256:digest(profile.source),terrainSeal:terrainFingerprint(f)}};parents.set(f,{rawHash:digest(raw),projectionHash:digest(sourceProjection),seed:s,floor});f.decorationMap[spawnIndex]=0;f.decorationMap[destinationIndex]=0;return f.compatibility.regionalContent;
}
export function verifyHarborContent(f,profile,goal,landmarks){
  validateHarborContent(profile,'mme-06-04');const r=f.compatibility?.regionalContent,parent=parents.get(f);if(!parent||r?.floor!==parent.floor||r?.seed!==parent.seed||digest(r.rawOutputs)!==parent.rawHash||digest(r.sourceProjection)!==parent.projectionHash)fail('Harbor final receipt detached from actual source/Floor');
  if(r.terrainSeal!==terrainFingerprint(f)||r.sourceSha256!==digest(profile.source)||k1FinalMapSHA(f)!==goal?.finalMapSHA||goal?.status!=='POSTWRITE_VERIFIED'||goal.spawn.y*64+goal.spawn.x!==r.spawnIndex||goal.target.y*64+goal.target.x!==r.destinationIndex||r.chapter!==profile.chapters[parent.floor-1])fail('Harbor final terrain/objective/source seal differs');
  const raw=validateHarborRaw(r.rawOutputs),sc=r.sourceProjection;if(digest(raw)!==r.rawSource.outputsHash||digest(r.rawSource)!==r.rawSourceHash||digest(sc)!==r.sourceProjectionHash||Object.entries(raw).some(([k,v])=>digest(v)!==r.rawSource.endpointHashes[k]))fail('Harbor Raw source changed');
  for(const h of sc.rooms){const original=raw.rooms.value.items.find(v=>v.id===h.id),b=original?.bounds;if(!b||digest({...b,x:b.x-raw.map.value.bounds.x,y:b.y-raw.map.value.bounds.y})!==digest(h.bounds)||h.area.some(i=>!raw.map.value.data[i]||!open(f,i)||material(f,i)!==h.ground))fail('Genuine harbor room lost its full open footprint');}
  for(const room of sc.rooms)if(['work-store','store','through-loggia','dwelling','garden-court','sheltered-court'].includes(room.use)&&(!room.wallCells?.length||!room.portalCells?.length||room.wallCells.some(i=>!f.wallMask[i]||material(f,i)!=='wall-stone'||!adjacent(i).some(j=>room.area.includes(j)))||room.portalCells.some(i=>!raw.map.value.data[i]||!open(f,i))))fail('Harbor built use lacks actual source-room solid and doorway');
  for(const i of sc.corridors)if(!raw.map.value.data[i]||sc.membership[i]>=0||!open(f,i)||material(f,i)!=='surface-brick')fail('Actual PL13 slope passage lost physical floor');
  for(const wall of sc.walls)if(raw.map.value.data[wall.index]||!f.wallMask[wall.index]||material(f,wall.index)!=='wall-stone'||!sc.rooms.some(h=>h.id===wall.roomId&&h.area.length)||wall.sourceDistance>2||sc.coastDistance[wall.index]<=sc.shoreSetback||sc.elevation[wall.index]>sc.qHeight[2])fail('Actual harbor exterior block lost source wall');
  for(const front of sc.fronts)if(front.cells.some(i=>!open(f,i)))fail('Actual seaward open frontage was blocked');
  for(let i=0;i<4096;i++)if(!sc.land[i]&&open(f,i))fail('Actual G08 sea was filled');
  for(const prop of sc.props)if(!sc.rooms.some(h=>h.id===prop.roomId&&h.area.includes(prop.index))||f.decorationBindings[f.decorationMap[prop.index]]?.asset!==prop.asset)fail('Actual source-room goods lost their asset');
  const d=distances(f,r.spawnIndex),landmark=landmarks?.landmarks?.find(v=>v.id===profile.destinationLandmarkId),biomes=new Map(),grounds={};for(let i=0;i<4096;i++)if(open(f,i)){biomes.set(f.biomeMap[i],(biomes.get(f.biomeMap[i])??0)+1);grounds[material(f,i)]=(grounds[material(f,i)]??0)+1;}
  const requiredOwners=harborOwners(f);for(const [name,owner]of Object.entries(requiredOwners))if(Array.from(d).filter((distance,i)=>distance>=0&&open(f,i)&&f.biomeMap[i]===owner).length<8)fail('Harbor final resident category Biome lost: '+name);
  if(sc.apron.some(i=>!open(f,i)||material(f,i)!=='surface-polished-stone')||!sc.rooms.some(h=>h.id===sc.primaryRoomId&&h.area.includes(r.destinationIndex))||!around(r.destinationIndex,6).some(i=>!sc.land[i])||!landmark?.reachable||f.objectBindings[f.objectMap[r.destinationIndex]]?.asset!==profile.landmarkAsset||d[r.destinationIndex]<24||biomes.size<3)fail('Harbor real sea-linked loading/progression/land use missing');
  return{status:'POSTWRITE_VERIFIED',world:r.world,floor:r.floor,chapter:r.chapter,terrainSeal:r.terrainSeal,sourceSha256:r.sourceSha256,sourceProjectionHash:r.sourceProjectionHash,rawSource:r.rawSource,roomCount:sc.rooms.filter(h=>h.area.length).length,corridorCells:sc.corridors.length,wallCells:sc.walls.length,openFrontages:sc.fronts.filter(h=>h.cells.length).length,apronCells:sc.apron.length,optionalGoods:sc.props.length,roomUses:Object.fromEntries(['loading-apron','loading-court','work-store','store','through-loggia','dwelling','garden-court','upper-garden','upper-commons','open-workground','open-passage','sheltered-court'].map(use=>[use,sc.rooms.filter(h=>h.area.length&&h.use===use).length])),biomeCount:biomes.size,biomeCells:Object.fromEntries(biomes),grounds,spawnIndex:r.spawnIndex,destinationIndex:r.destinationIndex,goalDistance:d[r.destinationIndex],finalMapSha256:goal.finalMapSHA};
}
