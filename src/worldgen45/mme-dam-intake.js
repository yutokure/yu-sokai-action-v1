// G13 remains the authority for the endorheic lake and its real K1 catchment.
// PL19's executed parcels and Gabriel paths become the hydraulic works. Neither
// the objective nor a preview supplies a route; no water fill or terrain repair
// is permitted here. Bridge apertures keep pre-existing land access connected.
import { normalizeBinding } from '../core-visuals/bindings.js';
import { canonicalMMESerialize, mmeSha256Hex } from './mme-contract.js';
import { executeAlgorithmAdapter } from './algorithm-adapters.js';
import { k1FinalMapSHA } from './mme-k1-execution.js';
import { palette, paint, hash, writable, open, biomeOwners, distances, terrainFingerprint } from './mme-nature-fields.js';

const digest = value => mmeSha256Hex(canonicalMMESerialize(JSON.parse(JSON.stringify(value, (_,v) => ArrayBuffer.isView(v) ? Array.from(v) : v))));
const seals = new WeakMap();
const fail = message => { const e = Error(message); e.code = 'E_INFRASTRUCTURE_CONTENT'; throw e; };
const neighbors = i => [i%64 ? i-1 : -1, i%64<63 ? i+1 : -1, i>=64 ? i-64 : -1, i<4032 ? i+64 : -1].filter(i=>i>=0);
const area = (i,r) => { const out=[]; for(let y=Math.max(0,(i>>6)-r);y<=Math.min(63,(i>>6)+r);y++) for(let x=Math.max(0,i%64-r);x<=Math.min(63,i%64+r);x++) out.push(y*64+x); return out; };
const ground = (f,i) => f.floorBindings[f.floorMaterialMap[i]]?.material;
const wall = (f,i) => f.wallMask[i] ? f.wallBindings[f.wallMaterialMap[i]]?.material : null;
const state = (f,indices) => digest(indices.map(i=>[i,f.floorMask[i],f.wallMask[i],f.floorMaterialMap[i],f.wallMaterialMap[i],f.objectMap[i],f.objectCollisionMask[i]]));
const rawHash = r => digest({type:r.type,bounds:r.value.bounds,width:r.value.width,height:r.value.height,data:Array.from(r.value.data)});
function components(cells) { const left=new Set(cells),out=[]; while(left.size) { const q=[left.values().next().value]; left.delete(q[0]); for(let n=0;n<q.length;n++) for(const j of neighbors(q[n])) if(left.delete(j)) q.push(j); out.push(q); } return out.sort((a,b)=>b.length-a.length||a[0]-b[0]); }
function distanceFrom(cells) { const d=new Int16Array(4096).fill(-1),q=[...cells]; for(const i of q)d[i]=0; for(let n=0;n<q.length;n++)for(const j of neighbors(q[n]))if(d[j]<0){d[j]=d[q[n]]+1;q.push(j);} return d; }
function joined(f,domain) { const cells=domain.filter(i=>open(f,i)); if(!cells.length)return false; const d=distances(f,cells[0]); return cells.every(i=>d[i]>=0); }
function objectIndex(f,asset) { const binding=normalizeBinding('object',{asset,collision:'blocking'}); if(!f.objectBindings.length)f.objectBindings.push(null); let n=f.objectBindings.findIndex((v,i)=>i&&JSON.stringify(v)===JSON.stringify(binding)); if(n<0){if(f.objectBindings.length>=256)fail('finite hydraulic object binding budget');n=f.objectBindings.length;f.objectBindings.push(binding);}return n; }

export function readIntakeSource(outputs) {
  const {mask,rooms,points,graph,paths}=outputs||{};
  if(mask?.type!=='binary-mask'||mask.value.data?.length!==4096||mask.value.width!==64||mask.value.height!==64
    ||rooms?.type!=='room-set'||rooms.value.algorithm!=='weighted-bsp'||rooms.value.items.length<2||rooms.value.items.length>48
    ||points?.type!=='point-set'||graph?.type!=='graph'||graph.value.algorithm!=='gabriel-graph'||graph.value.graphRule!=='empty-open-diameter-circle'
    ||paths?.type!=='path-set'||graph.value.edges.length>138)fail('actual bounded PL19 mask/rooms/centroids/Gabriel/paths required');
  const rs=rooms.value.items,ps=points.value.items,gs=graph.value.points,es=graph.value.edges,links=paths.value.items;
  if(rs.length!==ps.length||rs.length!==gs.length||es.length!==links.length)fail('actual PL19 cardinality differs');
  for(const room of rs) { const b=room.bounds,p=room.partition,c=ps.find(v=>v.id===room.id); if(!p||b.x!==p.x+1||b.y!==p.y+1||b.width!==p.width-2||b.height!==p.height-2||!c||c.x!==b.x+(b.width-1)/2||c.y!==b.y+(b.height-1)/2||!gs.some(v=>v.id===c.id&&v.x===c.x&&v.y===c.y))fail('actual BSP partition/centroid relation changed'); }
  const seen=new Set(); for(let n=0;n<es.length;n++) { const e=es[n],a=gs[e.from],b=gs[e.to],p=links[n]; if(!a||!b||e.from===e.to||seen.has(`${e.from},${e.to}`)||p.id!==e.id||digest(p.points)!==digest([a,b]))fail('actual Gabriel/path relationship changed'); seen.add(`${e.from},${e.to}`);
    if(gs.some(c=>c!==a&&c!==b&&(c.x-a.x)*(c.x-b.x)+(c.y-a.y)*(c.y-b.y)<-1e-10))fail('actual Gabriel empty diameter circle violated'); }
  let replay;try{replay=executeAlgorithmAdapter('paths-to-mask-v2',{paths,bounds:{type:'region-bounds',value:mask.value.bounds}}).outputs.mask;}catch(e){fail('actual PL19 path raster unavailable: '+e.message);}
  if(replay.value.data.some((v,i)=>v!==mask.value.data[i]))fail('actual PL19 mask/path raster differs');
  return {mask,rooms,points,graph,paths};
}

export function intakeGeometry(f,i,layout,land) {
  const close=new Set(area(i,5));
  return {lake:layout.lakeCells.filter(j=>close.has(j)).length,dam:layout.damCells.filter(j=>close.has(j)).length,
    crest:layout.crestCells.filter(j=>close.has(j)).length,canal:layout.canalCells.filter(j=>close.has(j)).length,
    decks:layout.deckCells.filter(j=>close.has(j)).length,apron:layout.apronCells.filter(j=>close.has(j)).length,
    baffles:layout.baffles.filter(v=>close.has(v.index)).length,river:layout.riverBankCells.filter(j=>close.has(j)).length,
    water:area(i,5).filter(j=>!land[j]||wall(f,j)==='surface-shallow-water-as-wall').length};
}

export function produceDamIntake(f,o) {
  const {profile,seed,floor}=o,w=o.typedSource;
  if(f.bounds.width!==64||f.bounds.height!==64||![1,2,3].includes(floor)||w?.binding?.bindingId!==profile.source.bindingId||w.binding.sourceRef!==profile.source.resourceRef
    ||w.binding.executionContract?.purpose!=='preserve-raw'||w.executed.nodeOrder.join(',')!=='wbsp,centroids,gabriel,paths,mask')fail('actual preserve-raw PL19 execution/order required');
  const source=readIntakeSource(w.executed.outputs),raw=source.mask.value.data,origin=source.mask.value.bounds;
  const macro=o.view.landmassSnapshot,land=macro?.value?.data;
  if(macro?.type!=='binary-mask'||macro.value.kind!=='basin-world'||land?.length!==4096||Array.from(land).some((v,i)=>v!==o.landMask[i]))fail('actual G13 basin-world land required');
  const field=suffix=>{const row=Object.entries(o.view.fields||{}).find(([id])=>id.endsWith(suffix)),data=row?.[1]?.snapshot?.value?.data;if(data?.length!==4096||Array.from(data).some(v=>!Number.isFinite(v)))fail('actual G13 field missing: '+suffix);return{resource:row[0],data,hash:digest(Array.from(data))};};
  const elevation=field('-elevation'),roughness=field('-roughness');
  const naturals=Object.entries(o.view.primaryNaturalFeatures||{}),riverRow=naturals.find(([id])=>id.endsWith('-k1-river')),watershedRow=naturals.find(([id])=>id.endsWith('-k1-watershed'));
  const rivers=riverRow?.[1]?.value,watershed=watershedRow?.[1]?.value;
  if(rivers?.distanceToRiver?.length!==4096||!Array.isArray(rivers.riverItems)||rivers.riverItems.length<1||watershed?.watershedIds?.length!==4096||!watershed.watershedItems?.length
    ||watershed.flowNext?.length!==4096||!Array.from(rivers.distanceToRiver).every(Number.isFinite))fail('actual G13 river and watershed required');
  for(const [,row] of naturals){const v=row.value;
    if(v.coastMask?.length!==4096||v.distanceToRiver?.length!==4096||v.ridgeMask?.length!==4096||v.flowNext?.length!==4096)fail('actual K1 shore/river/ridge carriers required');
    for(let i=0;i<4096;i++){
      const coastal=land[i]&&(neighbors(i).some(j=>!land[j])||i%64===0||i%64===63||(i>>6)===0||(i>>6)===63);
      if(Boolean(v.coastMask[i])!==Boolean(coastal))fail('K1 coast mask cannot authorize a foreign shore interface');
      if(!Number.isInteger(v.flowNext[i])||v.flowNext[i]<-1||v.flowNext[i]>=4096)fail('actual finite K1 flow pointer required');
    }
  }
  const lakes=components(Array.from({length:4096},(_,i)=>i).filter(i=>!land[i])).filter(c=>c.every(i=>i%64!==0&&i%64!==63&&(i>>6)!==0&&(i>>6)!==63));
  const lakeCells=lakes[0]||[],lake=new Set(lakeCells),lakeDistance=distanceFrom(lakeCells);
  if(lakeCells.length<64)fail('actual enclosed terminal lake insufficient');
  const lakeOutlets=watershed.watershedItems.filter(v=>{const p=v.outlet;return p&&lake.has((p.y-f.bounds.y)*64+p.x-f.bounds.x);});
  // Outlet coordinates are world coordinates. Prove actual flow reaches the
  // same enclosed macro-water component, independent of metadata names.
  const draining=Array.from({length:4096},(_,i)=>i).filter(i=>land[i]).filter(start=>{let i=start;for(let n=0;n<4096;n++){const next=watershed.flowNext[i];if(next<0||next===i)return lake.has(i);if(lake.has(next))return true;i=next;}fail('finite G13 flow chain cycle');});
  if(draining.length<100)fail('actual G13 catchment does not drain to terminal lake');
  // Narrow T10 shore interface: only dry land touching this enclosed lake.
  // K1 river/ridge, intent and protected routes retain their earlier owner.
  const ownerOptions={...o,semanticMask:Uint8Array.from(o.semanticMask)},shoreInterface=[];
  const intent=o.view.settlementIntent?.value??o.view.settlementIntent;
  const anchors=intent?.anchors||[];
  for(let i=0;i<4096;i++)if(land[i]&&lakeDistance[i]===1&&o.semanticMask[i]&&!f.protectedRouteMask[i]
    &&naturals.every(([,v])=>v.value.coastMask[i]&&v.value.distanceToRiver[i]>0&&!v.value.ridgeMask[i])
    &&anchors.every(p=>Math.abs(p.x-f.bounds.x-i%64)+Math.abs(p.y-f.bounds.y-(i>>6))>2)){
      ownerOptions.semanticMask[i]=0;shoreInterface.push(i);
    }
  const initialBiomes=Uint16Array.from(f.biomeMap),owners=biomeOwners(f,['canal','levee','works-yard']),p=palette(f),concrete=p.ground('surface-concrete'),gravel=p.ground('surface-gravel'),bank=p.ground('surface-riverbank'),metal=p.ground('surface-metal-floor'),waterFloor=p.ground('surface-shallow-water'),waterWall=p.wall('surface-shallow-water-as-wall'),solid=p.wall('wall-concrete');
  const protectedCells=Array.from({length:4096},(_,i)=>i).filter(i=>!writable(f,ownerOptions,i)),protectedStateHash=state(f,protectedCells),owned=Array.from({length:4096},(_,i)=>i).filter(i=>writable(f,ownerOptions,i));
  for(const i of owned)paint(f,i,initialBiomes[i]===owners.canal?bank:initialBiomes[i]===owners.levee?concrete:gravel);
  const major=components(Array.from({length:4096},(_,i)=>i).filter(i=>open(f,i)))[0]||[],domain=new Set(major),legal=i=>domain.has(i)&&writable(f,ownerOptions,i);
  const sourceCells=owned.filter(i=>domain.has(i)&&raw[i]),sourceWaterCells=lakeCells.filter(i=>raw[i]);
  const intakeContacts=Array.from({length:4096},(_,i)=>i).filter(i=>land[i]&&raw[i]&&neighbors(i).some(j=>lake.has(j)&&raw[j]));
  if(sourceCells.length<50||!sourceWaterCells.length||!intakeContacts.length)fail('actual PL19 paths must meet the preserved terminal lake '+JSON.stringify({source:sourceCells.length,water:sourceWaterCells.length,intakes:intakeContacts.length}));
  const center={x:lakeCells.reduce((n,i)=>n+i%64,0)/lakeCells.length,y:lakeCells.reduce((n,i)=>n+(i>>6),0)/lakeCells.length};
  const foundations=owned.filter(i=>domain.has(i)&&lakeDistance[i]===1&&!raw[i]);
  const direction=contact=>{const x=contact%64-center.x,y=(contact>>6)-center.y,length=Math.hypot(x,y)||1;return{x:x/length,y:y/length};};
  const facingAxis=(i,axis)=>{const x=i%64-center.x,y=(i>>6)-center.y;return(x*axis.x+y*axis.y)/Math.max(1,Math.hypot(x,y))>.12;};
  // Site the dam at a genuine source/lake contact with the broadest legal dry
  // foundation. This compares terrain opportunities, never alternative seeds.
  const intake=intakeContacts.slice().sort((a,b)=>foundations.filter(i=>facingAxis(i,direction(b))).length-foundations.filter(i=>facingAxis(i,direction(a))).length||elevation.data[a]-elevation.data[b]||hash(a,10011,seed)-hash(b,10011,seed))[0],axis=direction(intake);
  const facing=i=>facingAxis(i,axis);
  const damCandidates=owned.filter(i=>domain.has(i)&&lakeDistance[i]===1&&facing(i)&&!raw[i]);
  const damCells=[];let connectivityInspections=0;
  const block=(i,material)=>{if(!legal(i)||!open(f,i))return false;const old={fl:f.floorMask[i],wa:f.wallMask[i],fm:f.floorMaterialMap[i],wm:f.wallMaterialMap[i]};paint(f,i,material===waterWall?waterFloor:concrete,material);connectivityInspections++;if(!joined(f,major)){f.floorMask[i]=old.fl;f.wallMask[i]=old.wa;f.floorMaterialMap[i]=old.fm;f.wallMaterialMap[i]=old.wm;return false;}return true;};
  for(const i of damCandidates)if(block(i,solid))damCells.push(i);
  if(damCells.length<4)fail('actual lake-facing dam body missing '+JSON.stringify({lake:lakeCells.length,shoreInterface:shoreInterface.length,candidates:damCandidates.length,accepted:damCells.length,ownedShore:owned.filter(i=>lakeDistance[i]===1).length}));
  const crestCells=owned.filter(i=>domain.has(i)&&open(f,i)&&lakeDistance[i]>=2&&lakeDistance[i]<=4&&facing(i));
  for(const i of crestCells)f.floorMaterialMap[i]=concrete;
  const crest=new Set(crestCells),dam=new Set(damCells),bed=new Set(sourceCells),apronCells=[],basins=[];
  // A bounded opportunity in each real parcel: low, wet, lake-connected rooms
  // can become settling water. Zero optional pools is a legitimate landscape.
  for(const room of source.rooms.value.items){const b={...room.bounds,x:room.bounds.x-origin.x,y:room.bounds.y-origin.y},cx=b.x+(b.width-1)/2,cy=b.y+(b.height-1)/2,ci=Math.round(cy)*64+Math.round(cx);
    if(!legal(ci)||elevation.data[ci]>.6||rivers.distanceToRiver[ci]>5||lakeDistance[ci]>20||hash(ci,10023,seed)<.52)continue;
    const cells=[];for(let y=b.y;y<b.y+b.height;y++)for(let x=b.x;x<b.x+b.width;x++){const i=y*64+x;if(legal(i)&&!crest.has(i)&&!dam.has(i)&&((x-cx)/Math.max(1,b.width*.32))**2+((y-cy)/Math.max(1,b.height*.32))**2<=1){bed.add(i);cells.push(i);}}
    if(cells.length)basins.push({roomId:room.id,bounds:room.bounds,cells});
  }
  const canalCells=[],deckCells=[];
  // The sequence follows the actual mask and then optional actual-room pools.
  // A rejected closure becomes a physical deck over that channel bed; it never
  // digs a route through a chosen spawn/goal or fills formal lake/K1 water.
  for(const i of [...bed].sort((a,b)=>Number(raw[b])-Number(raw[a])||a-b)){if(dam.has(i))continue;if(crest.has(i)||!block(i,waterWall)){if(open(f,i)){f.floorMaterialMap[i]=metal;deckCells.push(i);}}else canalCells.push(i);}
  for(const i of owned)if(domain.has(i)&&open(f,i)&&!crest.has(i)&&!bed.has(i)&&neighbors(i).some(j=>bed.has(j))){f.floorMaterialMap[i]=concrete;apronCells.push(i);}
  const apron=new Set(apronCells),baffles=[],machines=[];
  // Depth is hydraulic structure: parcel-aligned flow baffles, then turbines
  // and cross-ribs. The actual graph apertures and the dam crest remain clear.
  if(floor>=2)for(const room of source.rooms.value.items){const b={...room.partition,x:room.partition.x-origin.x,y:room.partition.y-origin.y};for(let y=b.y+1;y<b.y+b.height-1;y++)for(let x=b.x+1;x<b.x+b.width-1;x++){
    const i=y*64+x,side=x===b.x+1||floor>=3&&y===b.y+1;if(!side||!legal(i)||!open(f,i)||bed.has(i)||crest.has(i)||dam.has(i)||lakeDistance[i]<3||!neighbors(i).some(j=>bed.has(j)||apron.has(j)))continue;
    if(block(i,solid))baffles.push({index:i,roomId:room.id,partition:room.partition,kind:x===b.x+1?'longitudinal-baffle':'cross-rib'});
  }}
  if(floor>=2){const asset=floor===2?'core:obstacle-valve-station':'core:obstacle-turbine',binding=objectIndex(f,asset);
    for(const room of source.rooms.value.items){const b={...room.bounds,x:room.bounds.x-origin.x,y:room.bounds.y-origin.y},candidates=[];for(let y=b.y;y<b.y+b.height;y++)for(let x=b.x;x<b.x+b.width;x++){const i=y*64+x;if(legal(i)&&open(f,i)&&!bed.has(i)&&!crest.has(i)&&!dam.has(i)&&lakeDistance[i]>4&&neighbors(i).some(j=>apron.has(j)))candidates.push(i);}
      if(hash(room.id.length,b.x+10039,seed)<.25)continue;for(const i of candidates.sort((a,b)=>roughness.data[a]-roughness.data[b]||a-b)){f.objectMap[i]=binding;f.objectCollisionMask[i]=1;connectivityInspections++;if(!joined(f,major)){f.objectMap[i]=0;f.objectCollisionMask[i]=0;continue;}machines.push({index:i,roomId:room.id,asset});break;}}
  }
  const riverBankCells=owned.filter(i=>domain.has(i)&&open(f,i)&&!bed.has(i)&&!crest.has(i)&&rivers.distanceToRiver[i]<=2);for(const i of riverBankCells)if(!apron.has(i))f.floorMaterialMap[i]=bank;
  if(canalCells.length<30||crestCells.length<8||apronCells.length<30)fail('actual hydraulic canal/crest/apron extent missing');
  const layout={schemaVersion:'t10-pl19-dam-layout-v1',shoreInterface,lakeCells,damCells,crestCells,sourceCells,sourceWaterCells,intakeContacts,intake,axis,canalCells,deckCells,apronCells,riverBankCells,baffles,machines,basins,connectivityInspections,maximumConnectivityInspections:4096*3+48,sourceRooms:source.rooms.value.items.length,sourceEdges:source.graph.value.edges.length};
  const safe=major.filter(i=>legal(i)&&open(f,i)&&neighbors(i).every(j=>open(f,j))&&!f.objectMap[i]),cache=new Map(),geometry=i=>{if(!cache.has(i))cache.set(i,intakeGeometry(f,i,layout,land));return cache.get(i);};
  const controls=safe.filter(i=>geometry(i).lake>=2&&geometry(i).dam>=2&&geometry(i).crest>=4&&geometry(i).canal>=2).sort((a,b)=>Math.abs(a%64-intake%64)+Math.abs((a>>6)-(intake>>6))-Math.abs(b%64-intake%64)-Math.abs((b>>6)-(intake>>6))||a-b);
  const target=controls[0];if(target===undefined)fail('actual dam/intake control context missing');
  const fromTarget=distances(f,target),entries=safe.filter(i=>fromTarget[i]>=48&&rivers.distanceToRiver[i]<=4&&lakeDistance[i]>=15&&Math.min(i%64,63-i%64,i>>6,63-(i>>6))>=3);
  if(!entries.length)fail('headwater entry must retain a genuine 48-cell journey');const spawnIndex=entries.sort((a,b)=>fromTarget[b]-fromTarget[a]||hash(a,10051,seed)-hash(b,10051,seed))[0],d=distances(f,spawnIndex),selected=new Set([spawnIndex,target]);
  const separated=i=>[...selected].every(j=>Math.abs(i%64-j%64)+Math.abs((i>>6)-(j>>6))>=8);
  const distribution=safe.filter(i=>d[i]>=0&&separated(i)&&lakeDistance[i]>=6&&geometry(i).apron>=5&&geometry(i).canal>=3).sort((a,b)=>geometry(b).canal+geometry(b).apron-geometry(a).canal-geometry(a).apron||a-b)[0];
  if(distribution===undefined)fail('actual downstream distribution apron missing');selected.add(distribution);
  const headwater=safe.filter(i=>d[i]>=0&&separated(i)&&lakeDistance[i]>=12&&geometry(i).river>=4).sort((a,b)=>roughness.data[b]-roughness.data[a]||a-b)[0];
  if(headwater===undefined)fail('actual K1 headwater-bank context missing');
  const landmarkIndices={'intake-control':target,'distribution-apron':distribution,'headwater-bank':headwater};for(const i of [spawnIndex,...Object.values(landmarkIndices)])f.decorationMap[i]=0;
  if(state(f,protectedCells)!==protectedStateHash)fail('actual G13 water/K1/semantic/protected route changed');
  const receipt={schemaVersion:profile.schemaVersion,world:'W01',floor,chapter:profile.chapters[floor-1],spawnIndex,destinationIndex:target,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices,
    terrainSeal:terrainFingerprint(f),sourceSha256:digest(profile.source),sourceOutputs:source,landRows:Array.from({length:64},(_,y)=>Array.from(land.slice(y*64,y*64+64),Number).join('')),protectedCells,protectedStateHash,
    rawSource:{pipelineId:'PL19',resourceRef:w.binding.sourceRef,bindingId:w.binding.bindingId,sourceSeed:w.sourceSeed,outputHash:rawHash(source.mask),roomsHash:digest(source.rooms),pointsHash:digest(source.points),graphHash:digest(source.graph),pathsHash:digest(source.paths),nodeOrder:w.executed.nodeOrder,work:w.executed.budget.usage,bounds:origin},
    hydrology:{kind:macro.value.kind,landResource:o.view.landmass.resourceId,landHash:digest(Array.from(land)),lakeCells:lakeCells.length,lakeHash:digest(lakeCells),lakeComponents:lakes.map(c=>c.length),riverResource:riverRow[0],riverHash:digest(riverRow[1]),watershedResource:watershedRow[0],watershedHash:digest(watershedRow[1]),riverCount:rivers.riverItems.length,watershedCount:watershed.watershedItems.length,lakeOutletCount:lakeOutlets.length,actualLakeDrainageCells:draining.length,shoreInterfaceCells:shoreInterface.length,shoreInterfaceHash:digest(shoreInterface),drainageHash:digest(draining),ecologyStrategy:o.view.biomeArchitecture.strategy,formalGeography:o.view.worldGeography},
    relief:Object.fromEntries([['elevation',elevation],['roughness',roughness]].map(([k,v])=>[k,{resource:v.resource,samples:4096,hash:v.hash}])),formalBiomeHash:digest(Array.from(initialBiomes)),layout,layoutHash:digest(layout),
    authority:'Actual G13 terminal lake and K1 flow remain immutable. Actual PL19 weighted-BSP rooms and centroid/Gabriel paths supply intake/distribution beds; decks are explicit bounded connection-preserving covers, never K1 rivers or objective repair.'};
  f.compatibility={...f.compatibility,infrastructureContent:receipt};seals.set(f,digest(receipt));return receipt;
}

export function verifyDamIntake(f,profile,goal,landmarks) {
  const r=f.compatibility?.infrastructureContent;if(!r||r.world!=='W01'||seals.get(f)!==digest(r)||r.terrainSeal!==terrainFingerprint(f)||r.sourceSha256!==digest(profile.source)||goal?.status!=='POSTWRITE_VERIFIED'||k1FinalMapSHA(f)!==goal.finalMapSHA||goal.spawn.y*64+goal.spawn.x!==r.spawnIndex||goal.target.y*64+goal.target.x!==r.destinationIndex)fail('dam source/terrain/objective parent changed');
  const source=readIntakeSource(r.sourceOutputs),layout=r.layout,land=Uint8Array.from(r.landRows.join(''),Number),d=distances(f,r.spawnIndex);
  if(rawHash(source.mask)!==r.rawSource.outputHash||digest(source.rooms)!==r.rawSource.roomsHash||digest(source.points)!==r.rawSource.pointsHash||digest(source.graph)!==r.rawSource.graphHash||digest(source.paths)!==r.rawSource.pathsHash||digest(layout)!==r.layoutHash||digest(Array.from(land))!==r.hydrology.landHash||state(f,r.protectedCells)!==r.protectedStateHash)fail('actual Raw/flow/layout witness changed');
  for(let i=0;i<4096;i++)if(!land[i]&&open(f,i))fail('actual basin lake or outer water filled');
  const bed=new Set([...layout.canalCells,...layout.deckCells]);
  if(layout.sourceCells.some(i=>!source.mask.value.data[i]||!bed.has(i))||layout.intakeContacts.some(i=>!source.mask.value.data[i]||!neighbors(i).some(j=>layout.lakeCells.includes(j)&&source.mask.value.data[j]))||!layout.intakeContacts.length)fail('actual source-to-lake intake contact erased');
  for(const i of layout.damCells)if(wall(f,i)!=='wall-concrete'||!neighbors(i).some(j=>layout.lakeCells.includes(j)))fail('actual lake-contact dam body erased');
  for(const i of layout.crestCells)if(!open(f,i)||d[i]<0||![ground(f,i)].every(v=>v==='surface-concrete'||v==='surface-metal-floor'))fail('actual dry dam crest erased');
  for(const i of layout.canalCells)if(wall(f,i)!=='surface-shallow-water-as-wall'||open(f,i))fail('actual hydraulic water channel erased');
  for(const i of layout.deckCells)if(!open(f,i)||d[i]<0||ground(f,i)!=='surface-metal-floor')fail('actual passable channel cover erased');
  for(const v of layout.baffles)if(wall(f,v.index)!=='wall-concrete'||!source.rooms.value.items.some(room=>room.id===v.roomId&&digest(room.partition)===digest(v.partition)))fail('actual room-aligned flow baffle erased');
  for(const v of layout.machines)if(!f.objectCollisionMask[v.index]||f.objectBindings[f.objectMap[v.index]]?.asset!==v.asset)fail('actual hydraulic machinery erased');
  if(layout.connectivityInspections>layout.maximumConnectivityInspections)fail('finite producer inspection budget exceeded');
  const biomes=new Map();for(let i=0;i<4096;i++)if(open(f,i))biomes.set(f.biomeMap[i],(biomes.get(f.biomeMap[i])||0)+1);const total=[...biomes.values()].reduce((a,b)=>a+b,0);
  if(biomes.size!==3||[...biomes.values()].some(n=>n/total<.03))fail('three meaningful resident Biomes lost extent '+JSON.stringify(Object.fromEntries(biomes)));
  const places=profile.places.map(place=>{const i=r.landmarkIndices[place.id],g=intakeGeometry(f,i,layout,land),asset=f.objectBindings[f.objectMap[i]]?.asset,record=landmarks?.landmarks?.find(v=>v.id===place.id);
    if(!open(f,i)||d[i]<0||asset!==place.asset||!record?.reachable||place.id==='intake-control'&&(g.lake<2||g.dam<2||g.crest<4||g.canal<2)||place.id==='distribution-apron'&&(g.apron<5||g.canal<3)||place.id==='headwater-bank'&&g.river<4)fail('actual hydraulic context missing: '+place.id);
    return{id:place.id,nameJa:place.nameJa,index:i,distance:d[i],asset,geometry:g};});
  return{status:'POSTWRITE_VERIFIED',world:r.world,floor:r.floor,chapter:r.chapter,terrainSeal:r.terrainSeal,sourceSha256:r.sourceSha256,finalMapSha256:goal.finalMapSHA,places,biomeCount:biomes.size,biomeShares:Object.fromEntries([...biomes].map(([id,n])=>[id,n/total])),hydrology:r.hydrology,relief:r.relief,formalBiomeHash:r.formalBiomeHash,rawSource:r.rawSource,
    damCells:layout.damCells.length,crestCells:layout.crestCells.length,canalCells:layout.canalCells.length,deckCells:layout.deckCells.length,apronCells:layout.apronCells.length,intakeContacts:layout.intakeContacts,basins:layout.basins.map(v=>({roomId:v.roomId,cells:v.cells.length})),baffles:layout.baffles.length,machines:layout.machines.length,layoutHash:r.layoutHash,connectivityInspections:layout.connectivityInspections,maximumConnectivityInspections:layout.maximumConnectivityInspections,noTerrainRepair:true,noFormalWaterFill:true};
}
