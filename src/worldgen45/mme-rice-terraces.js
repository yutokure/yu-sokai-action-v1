// G13 drainage is retained. PL15's executed Gabriel mask supplies the farm
// access/irrigation skeleton; local relief supplies contour-shaped paddies.
// Endpoints are selected after terrain, never used to carve an itinerary.
import { canonicalMMESerialize, mmeSha256Hex } from './mme-contract.js';
import { k1FinalMapSHA } from './mme-k1-execution.js';
import { palette, paint, hash, field, writable, open, biomeOwners, distances, terrainFingerprint } from './mme-nature-fields.js';
// The receipt alone is not authority. This private digest binds the exact
// executed source and produced layout to the real fragment in this invocation.
const produced = new WeakMap();
const digest=v=>mmeSha256Hex(canonicalMMESerialize(v));
const fail=message=>{const e=Error(message);e.code='E_JAPANESE_CONTENT';throw e;};
const adjacent=i=>[i%64?i-1:-1,i%64<63?i+1:-1,i>=64?i-64:-1,i<4032?i+64:-1].filter(i=>i>=0);
const around=(i,r)=>{const out=[];for(let y=Math.max(0,(i>>6)-r);y<=Math.min(63,(i>>6)+r);y++)for(let x=Math.max(0,i%64-r);x<=Math.min(63,i%64+r);x++)out.push(y*64+x);return out;};
const ground=(f,i)=>f.floorBindings[f.floorMaterialMap[i]]?.material;
const wall=(f,i)=>f.wallMask[i]?f.wallBindings[f.wallMaterialMap[i]]?.material:null;
const rawHash=r=>digest({type:r.type,bounds:r.value.bounds,width:r.value.width,height:r.value.height,data:Array.from(r.value.data)});
function distanceField(mask) {
  const d=new Int16Array(4096).fill(127),q=[];
  for(let i=0;i<4096;i++)if(mask[i]){d[i]=0;q.push(i);}
  for(let h=0;h<q.length;h++)for(const j of adjacent(q[h]))if(d[j]>d[q[h]]+1){d[j]=d[q[h]]+1;q.push(j);}
  return d;
}
// Sufficient local condition for preserving pre-existing connectivity. Edges
// which would close a field access are gates/footbridges instead of walls.
function canBlock(f,i) {
  const ns=adjacent(i).filter(j=>open(f,j)),domain=new Set(around(i,2)),q=ns.slice(0,1),seen=new Set(q);
  for(let h=0;h<q.length;h++)for(const j of adjacent(q[h]))if(j!==i&&domain.has(j)&&open(f,j)&&!seen.has(j)){seen.add(j);q.push(j);}
  return ns.every(j=>seen.has(j));
}
export function riceGeometry(f,i) {
  const a=around(i,5);
  return {water:a.filter(j=>wall(f,j)==='surface-shallow-water-as-wall').length,
    terraces:a.filter(j=>wall(f,j)==='wall-stone').length,
    paddy:a.filter(j=>open(f,j)&&ground(f,j)==='surface-swamp').length,
    farmRoad:a.filter(j=>open(f,j)&&ground(f,j)==='surface-dirt').length,
    yard:a.filter(j=>open(f,j)&&ground(f,j)==='surface-sand').length,
    buildings:a.filter(j=>wall(f,j)==='wall-wood').length};
}
export function produceRiceTerraces(f,o) {
  const {profile,seed:s,floor}=o,w=o.typedSource,raw=w?.executed?.outputs?.mask;
  if(f.bounds.width!==64||f.bounds.height!==64||![1,2,3].includes(floor)||o.landMask?.length!==4096||o.semanticMask?.length!==4096
    ||w?.binding?.bindingId!==profile.source.bindingId||w.binding.sourceRef!==profile.source.resourceRef
    ||raw?.type!=='binary-mask'||raw.value.width!==64||raw.value.height!==64||raw.value.data.length!==4096
    ||w.executed.nodeOrder.join(',')!=='poisson,gabriel,paths,mask')fail('W01 genuine bounded PL15 source missing');
  const network=Uint8Array.from(raw.value.data),nd=distanceField(network),p=palette(f),dirt=p.ground('surface-dirt'),wet=p.ground('surface-swamp'),
    sand=p.ground('surface-sand'),grass=p.ground('surface-grass'),stone=p.wall('wall-stone'),water=p.wall('surface-shallow-water-as-wall'),wood=p.wall('wall-wood'),
    crop=p.decor('reed-clump'),weed=p.decor('clover-patch'),pebble=p.decor('pebble-cluster'),owners=biomeOwners(f,['wet-field','village-yard','riparian-bank']);
  const cells=Array.from({length:4096},(_,i)=>i).filter(i=>writable(f,o,i));
  if(cells.length<450)fail('rice basin has insufficient unreserved land');
  const elevationEntry=Object.entries(o.view.fields).find(([id,row])=>row.fieldKind==='elevation'||row.kind==='elevation'||id.includes('elevation'));
  const elevation=elevationEntry?.[1]?.snapshot?.value?.data;
  if(elevation?.length!==4096||Array.from(elevation).some(v=>!Number.isFinite(v)))fail('G13 requires its actual 4096-cell finite elevation raster');
  // A formal elevation field, when supplied by G13, is combined with fine
  // cultivated microrelief. No coastline, river or protected owner is changed.
  const heights=Float32Array.from({length:4096},(_,i)=>{
    const e=Number(elevation[i]);return e*.72+field(i%64,i>>6,s^713,17)*.28;
  });
  const bands=7+Math.floor(hash(11,17,s)*4)+(floor-1),phase=hash(13,17,s),terrace=Int16Array.from(heights,h=>Math.floor(h*bands+phase));
  const ranked=cells.slice().sort((a,b)=>(heights[a]+nd[a]*.035)-(heights[b]+nd[b]*.035)||a-b),
    wetDomain=new Set(ranked.slice(0,Math.floor(cells.length*(.66+(floor-1)*.03)))),
    dryDomain=new Set(ranked.slice(-Math.floor(cells.length*.19)));
  const canalCandidates=[],bermCandidates=[],roads=[];
  for(const i of cells) {
    const x=i%64,y=i>>6,isRoad=network[i]||(i>=64&&network[i-64]),kind=isRoad?'road':dryDomain.has(i)?'yard':wetDomain.has(i)?'paddy':'bank';
    const mat=kind==='road'?dirt:kind==='yard'?sand:kind==='paddy'?wet:grass;
    // Crop rows follow the contour band instead of a map-wide ambient scatter.
    const decor=kind==='paddy'&&((x+terrace[i])%3===0)&&hash(x,y,s^181)<(.42+(floor-1)*.10)?crop:
      !isRoad&&hash(x,y,s^183)<.07?(kind==='yard'?pebble:weed):0;
    paint(f,i,mat,0,decor);f.biomeMap[i]=owners[kind==='paddy'?'wet-field':kind==='yard'?'village-yard':'riparian-bank'];
    if(isRoad)roads.push(i);
    // The actual Gabriel edges carry ditches. Junctions and terrain bottlenecks
    // remain open crossings. Drainage length and crossings change with seed.
    if(network[i]&&field(x,y,s^919,8)>.23&&adjacent(i).filter(j=>network[j]).length<3)canalCandidates.push(i);
    else if(!isRoad&&!dryDomain.has(i)&&adjacent(i).some(j=>terrace[j]<terrace[i])&&hash(x,y,s^199)>.20)bermCandidates.push(i);
  }
  const canals=[],berms=[],bridges=[];
  for(const i of canalCandidates.sort((a,b)=>hash(a,37,s)-hash(b,37,s))) {
    if(canBlock(f,i)){paint(f,i,dirt,water,0);canals.push(i);}else bridges.push(i);
  }
  for(const i of bermCandidates.sort((a,b)=>hash(a,39,s)-hash(b,39,s)))if(canBlock(f,i)){paint(f,i,wet,stone,0);berms.push(i);}
  // Farmsteads are truly optional. Dry, road-adjacent flats may admit none,
  // one or several broken courtyard walls; no landmark quota fabricates one.
  const homesteads=[];
  for(const i of cells) {
    if(!dryDomain.has(i)||nd[i]<2||nd[i]>5||hash(i,49,s)>.0025||homesteads.some(j=>around(j,9).includes(i)))continue;
    const site=around(i,2).filter(j=>writable(f,o,j)&&dryDomain.has(j)&&!network[j]);
    if(site.length<14)continue;
    homesteads.push(i);
    for(const j of site)if(Math.max(Math.abs(j%64-i%64),Math.abs((j>>6)-(i>>6)))===2&&j!==i+128&&canBlock(f,j))paint(f,j,sand,wood,0);
  }
  const comps=[],seen=new Uint8Array(4096);
  for(let i=0;i<4096;i++)if(open(f,i)&&!seen[i]){const q=[i];seen[i]=1;for(let h=0;h<q.length;h++)for(const j of adjacent(q[h]))if(open(f,j)&&!seen[j]){seen[j]=1;q.push(j);}comps.push(q);}
  const major=comps.sort((a,b)=>b.length-a.length)[0]||[],safe=major.filter(i=>writable(f,o,i)&&adjacent(i).every(j=>open(f,j)));
  if(!safe.length)fail('no broad farm-lane entry');
  const entryProbe=safe.slice().sort((a,b)=>hash(a,83,s)-hash(b,83,s))[0],probe=distances(f,entryProbe),spawnIndex=safe.slice().sort((a,b)=>probe[b]-probe[a]||a-b)[0],d=distances(f,spawnIndex);
  const geometryCache=new Map(),geometryAt=i=>{let g=geometryCache.get(i);if(!g){g=riceGeometry(f,i);geometryCache.set(i,g);}return g;};
  const choose=(score,used,min=0)=>safe.filter(i=>d[i]>=min&&[...used].every(j=>Math.abs(i%64-j%64)+Math.abs((i>>6)-(j>>6))>=8)).map(i=>({i,v:score(i)})).sort((a,b)=>b.v-a.v||a.i-b.i)[0]?.i;
  const primary=choose(i=>geometryAt(i).water*2+geometryAt(i).paddy*.2+Math.min(d[i],64)*.07,new Set([spawnIndex]),28),used=new Set([spawnIndex,primary]);
  const terraceView=choose(i=>geometryAt(i).terraces*2+geometryAt(i).paddy*.2,used);used.add(terraceView);
  const lane=choose(i=>geometryAt(i).farmRoad+geometryAt(i).yard*.3,used);
  if([primary,terraceView,lane].some(i=>i===undefined)||canals.length<15||berms.length<15
    ||riceGeometry(f,primary).water<3||riceGeometry(f,terraceView).terraces<3)fail('intake/terrace/farm-lane contexts did not materialize '+JSON.stringify({primary,terraceView,lane,canals:canals.length,berms:berms.length,primaryGeometry:primary===undefined?null:riceGeometry(f,primary),terraceGeometry:terraceView===undefined?null:riceGeometry(f,terraceView)}));
  const landmarkIndices={'head-sluice':primary,'terrace-view':terraceView,'field-lane':lane};
  for(const i of [...Object.values(landmarkIndices),spawnIndex])f.decorationMap[i]=0;
  const receipt={schemaVersion:profile.schemaVersion,world:'W01',floor,chapter:profile.chapters[floor-1],spawnIndex,destinationIndex:primary,
    destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices,terrainSeal:terrainFingerprint(f),
    sourceSha256:digest(profile.source),rawSource:{pipelineId:'PL15',resourceRef:w.binding.sourceRef,bindingId:w.binding.bindingId,sourceSeed:w.sourceSeed,outputHash:rawHash(raw),bounds:raw.value.bounds,nodeOrder:w.executed.nodeOrder,work:w.executed.budget.usage},
    networkRows:Array.from({length:64},(_,y)=>Array.from(network.slice(y*64,y*64+64)).join('')),canals,berms,bridges,roads,homesteads,
    relief:{bands,phase,formalElevationResource:elevationEntry[0],formalElevationSamples:elevation.length,formalElevationHash:digest(Array.from(elevation)),heightsHash:digest(Array.from(heights))},
    authority:'unreserved-formal-land-only; PL15 access-and-irrigation; contour terraces; no endpoint-directed carving'};
  f.compatibility={...f.compatibility,japaneseContent:receipt};
  produced.set(f,digest(receipt));return receipt;
}
export function verifyRiceTerraces(f,profile,goal,landmarks) {
  const r=f.compatibility?.japaneseContent;
  if(!r||produced.get(f)!==digest(r))fail('rice source/layout receipt is not the authentic executed parent');
  if(!r||r.world!=='W01'||r.terrainSeal!==terrainFingerprint(f)||r.sourceSha256!==digest(profile.source)||k1FinalMapSHA(f)!==goal?.finalMapSHA)fail('rice source/terrain differs from certified FinalMap');
  if(goal?.status!=='POSTWRITE_VERIFIED'||goal.spawn.y*64+goal.spawn.x!==r.spawnIndex||goal.target.y*64+goal.target.x!==r.destinationIndex)fail('rice objective detached from FinalMap');
  if(!Array.isArray(r.networkRows)||r.networkRows.length!==64||r.networkRows.some(v=>typeof v!=='string'||v.length!==64||!/^[01]+$/.test(v)))fail('rice Raw rows invalid');
  const raw={type:'binary-mask',value:{bounds:r.rawSource?.bounds,width:64,height:64,data:Uint8Array.from(r.networkRows.join(''),Number)}};
  if(rawHash(raw)!==r.rawSource.outputHash||r.rawSource.nodeOrder.join(',')!=='poisson,gabriel,paths,mask')fail('rice Raw source witness changed');
  for(const i of r.canals)if(r.networkRows[i>>6][i%64]!=='1'||wall(f,i)!=='surface-shallow-water-as-wall')fail('a PL15 irrigation segment was erased or relabelled');
  for(const i of r.berms)if(wall(f,i)!=='wall-stone')fail('a terrace riser was erased');
  const d=distances(f,r.spawnIndex),counts={},biomes=new Map();
  for(let i=0;i<4096;i++)if(open(f,i)){const m=ground(f,i);counts[m]=(counts[m]||0)+1;biomes.set(f.biomeMap[i],(biomes.get(f.biomeMap[i])||0)+1);}
  const total=[...biomes.values()].reduce((a,b)=>a+b,0);
  if(r.canals.length<15||r.berms.length<15||(counts['surface-swamp']||0)<50||(counts['surface-dirt']||0)<50||(counts['surface-sand']||0)<30||biomes.size<3||[...biomes.values()].some(n=>n/total<.03))fail('rice ecology/irrigation/terraces/farm access lost extent');
  const places=profile.places.map(p=>{const i=r.landmarkIndices[p.id],asset=f.objectBindings[f.objectMap[i]]?.asset,record=landmarks?.landmarks?.find(l=>l.id===p.id),geometry=riceGeometry(f,i);
    if(!Number.isSafeInteger(i)||!open(f,i)||d[i]<0||asset!==p.asset||!record?.reachable)fail('rice place missing/unreachable: '+p.id);
    if(p.id==='head-sluice'&&geometry.water<3||p.id==='terrace-view'&&geometry.terraces<3||p.id==='field-lane'&&geometry.farmRoad<8)fail('rice place lost its physical context: '+p.id);
    return{id:p.id,nameJa:p.nameJa,index:i,distance:d[i],asset,geometry};});
  return{status:'POSTWRITE_VERIFIED',world:r.world,floor:r.floor,chapter:r.chapter,terrainSeal:r.terrainSeal,sourceSha256:r.sourceSha256,finalMapSha256:goal.finalMapSHA,
    places,grounds:counts,biomeCount:biomes.size,biomeShares:Object.fromEntries([...biomes].map(([id,n])=>[id,n/total])),canalCells:r.canals.length,terraceCells:r.berms.length,
    crossingCells:r.bridges.length,roadCells:r.roads.filter(i=>open(f,i)).length,homesteadCount:r.homesteads.length,relief:r.relief,rawSource:r.rawSource};
}
