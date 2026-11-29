// G31's real catchment/K2 and the immutable actual PL26/v2 branching source.
import {CORE_VISUAL_LIBRARY} from '../core-visuals/catalog.js';
import {normalizeBinding} from '../core-visuals/bindings.js';
import {k1FinalMapSHA} from './mme-k1-execution.js';
import {palette,paint,hash,writable,open,biomeOwners,distances,terrainFingerprint} from './mme-nature-fields.js';
import {yardDigest,validateYardSource,validateYardTemplate,yardTemplates,yardPathCells,yardSourceReceipt} from './mme-marshalling-source.js';
const fail=m=>{const e=new TypeError(m);e.code='E_INFRASTRUCTURE_CONTENT';throw e;};
const exact=(v,k)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
const all=()=>Array.from({length:4096},(_,i)=>i),adj=i=>[i%64?i-1:-1,i%64<63?i+1:-1,i>=64?i-64:-1,i<4032?i+64:-1].filter(i=>i>=0);
const md=(a,b)=>Math.abs(a%64-b%64)+Math.abs((a>>6)-(b>>6));
const near=(i,r)=>all().filter(j=>Math.max(Math.abs(i%64-j%64),Math.abs((i>>6)-(j>>6)))<=r);
const index=p=>{const x=Math.round(p.x)+32,y=Math.round(p.y)+32;return x>=0&&x<64&&y>=0&&y<64?y*64+x:-1;};
const readFields=['floorMask','wallMask','floorMaterialMap','wallMaterialMap','biomeMap','objectCollisionMask','objectMap','decorationMap','protectedRouteMask'];
const state=(f,cells)=>yardDigest(cells.map(i=>[i,...readFields.map(k=>f[k][i])]));
const seals=new WeakMap(),contexts=new WeakMap();
export function validateMarshallingProfile(p,logicalWorldId=null){
  if(!exact(p,['schemaVersion','world','chapters','destinationLandmarkId','landmarkAsset','places','source','railAsset','cargoAsset','signalAsset'])
    ||p.schemaVersion!=='t10-infrastructure-content-v1'||p.world!=='W03'||logicalWorldId&&logicalWorldId!=='mme-10-03'
    ||!Array.isArray(p.chapters)||p.chapters.length!==3||p.chapters.some(x=>typeof x!=='string'||!x||x.length>80))fail('invalid World03 marshalling identity/chapters');
  if(p.destinationLandmarkId!=='dispatch-fan'||p.places?.map(x=>x.id).join(',')!=='dispatch-fan,freight-berth,inspection-siding'||p.landmarkAsset!==p.places[0].asset)fail('World03 required functional contexts differ');
  for(const x of p.places)if(!exact(x,['id','nameJa','asset'])||!x.nameJa||CORE_VISUAL_LIBRARY.asset(x.asset).kind!=='object')fail('World03 context asset unresolved');
  if(p.railAsset!=='core:floor-cargo-rail'||p.cargoAsset!=='core:obstacle-cargo-container'||p.signalAsset!=='core:obstacle-signal-tower')fail('World03 actual rail/freight/signal assets required');
  validateYardSource(p.source);return p;
}
function binding(f,kind,data){const b=normalizeBinding(kind,data),rows=f[kind+'Bindings'];if(!rows.length)rows.push(null);let n=rows.findIndex((v,i)=>i&&yardDigest(v)===yardDigest(b));if(n<0){if(rows.length>=256)fail('finite marshalling binding budget');n=rows.length;rows.push(b);}return n;}
function canBlock(f,cells){const blocked=new Set(cells),ring=[...new Set(cells.flatMap(adj).filter(j=>!blocked.has(j)&&open(f,j)))];if(!ring.length)return false;
  const seen=new Uint8Array(4096),q=[ring[0]];seen[q[0]]=1;for(let h=0;h<q.length;h++)for(const j of adj(q[h]))if(!seen[j]&&!blocked.has(j)&&open(f,j)){seen[j]=1;q.push(j);}return ring.every(j=>seen[j]);}
function nearest(i,cells){let at=-1,d=Infinity;for(const j of cells){const n=md(i,j);if(n<d||n===d&&j<at){at=j;d=n;}}return{index:at,distance:d};}
export function produceMarshallingYard(f,o){
  const {profile,seed,floor}=o;validateMarshallingProfile(profile);if(o.typedSource!=null)fail('PL26 build asset cannot claim Runtime execution');
  if(f.bounds.x!==-32||f.bounds.y!==-32||f.bounds.width!==64||f.bounds.height!==64||![1,2,3].includes(floor))fail('World03 finite64/three-Floor contract');
  const pool=yardTemplates(profile.source),slot=Math.floor(hash(2631,7103,seed)*pool.length),template=validateYardTemplate(pool[slot]),raw=template.rawOutputs;
  const macro=o.view.landmassSnapshot,land=macro?.value?.data;
  if(macro?.value?.kind!=='basin-world'||land?.length!==4096||land.some((v,i)=>v!==o.landMask[i]))fail('real G31/G13 catchment land required');
  const field=suffix=>{const x=Object.entries(o.view.fields||{}).find(([id])=>id.endsWith('-'+suffix)),data=x?.[1]?.snapshot?.value?.data;
    if(data?.length!==4096||Array.from(data).some(v=>!Number.isFinite(v)))fail('actual G31 field missing '+suffix);return{id:x[0],data,sha256:yardDigest(data)};};
  const elevation=field('elevation'),roughness=field('roughness');
  const features=Object.entries(o.view.primaryNaturalFeatures||{}),river=features.find(([id])=>id.endsWith('-k1-river')),watershed=features.find(([id])=>id.endsWith('-k1-watershed'));
  if(!river||!watershed||river[1].value.distanceToRiver?.length!==4096||watershed[1].value.watershedIds?.length!==4096||river[1].value.flowNext?.length!==4096)fail('actual G31 river/watershed/flow carriers required');
  const formalRoute=all().filter(i=>f.protectedRouteMask[i]);if(formalRoute.length<2||formalRoute.some(i=>!open(f,i)))fail('actual formal G31 K2 route required');
  const owned=Uint8Array.from({length:4096},(_,i)=>Number(writable(f,o,i))),cells=all().filter(i=>owned[i]),protectedCells=all().filter(i=>!owned[i]),protectedStateHash=state(f,protectedCells);
  const p=palette(f),gravel=p.ground('surface-gravel'),concrete=p.ground('surface-concrete'),service=p.ground('surface-asphalt'),owners=biomeOwners(f,['sorting-ballast','waterside-transfer','service-ground']);
  for(const i of cells)paint(f,i,f.biomeMap[i]===owners['sorting-ballast']?gravel:f.biomeMap[i]===owners['waterside-transfer']?concrete:service);
  const railIds=[0,90].map(orientation=>binding(f,'floor',{asset:profile.railAsset,orientation,appearance:{palette:{base:'#8a8171',secondary:'#494c4e',line:'#d0c8b0',accent:'#ae8254',emissive:'#b6aa90',outline:'#292b2b'}}}));
  const cargoId=binding(f,'object',{asset:profile.cargoAsset,collision:'blocking',appearance:{palette:{body:'#a8643e',surface:'#bf7c4f',trim:'#505652',metal:'#737c77',emissive:'#bcaa72',outline:'#282e2c'}}});
  const signalId=binding(f,'object',{asset:profile.signalAsset,collision:'blocking',appearance:{palette:{metal:'#5e6d63',secondary:'#9aa18a',panel:'#3c4746',light:'#dbc372',warning:'#c79c4e',emissive:'#dac889',outline:'#28302d'}}});
  const graph=raw.graph.value,grammar=raw.grammar.value,degree=new Map(graph.points.map(x=>[x.id,0])),incident=new Map(graph.points.map(x=>[x.id,[]]));
  for(const e of graph.edges)for(const id of [graph.points[e.from].id,graph.points[e.to].id]){degree.set(id,degree.get(id)+1);incident.get(id).push(e.id);}
  const originalById=new Map(graph.edges.map(e=>[e.id,e])),rail=new Map(),byOriginal=new Map(graph.edges.map(e=>[e.id,new Set()]));
  for(const path of raw.paths.value.items){const parent=path.id.replace(/-(?:a|b)-1-(?:a|b)-2$/,''),a=path.points[0],b=path.points[1],vertical=Math.abs(b.y-a.y)>Math.abs(b.x-a.x);
    if(!originalById.has(parent))fail('source rewritten segment lost original edge');
    for(const i of yardPathCells(path.points))if(owned[i]){let row=rail.get(i);if(!row){row={index:i,vertical,segments:[],originalEdges:[]};rail.set(i,row);}row.segments.push(path.id);if(!row.originalEdges.includes(parent))row.originalEdges.push(parent);byOriginal.get(parent).add(i);}}
  if(rail.size<80)fail('actual PL26 rail coverage insufficient');
  const shoulders=new Set();for(const i of rail.keys())for(const j of adj(i))if(owned[j]&&!rail.has(j))shoulders.add(j);
  for(const i of shoulders)f.floorMaterialMap[i]=gravel;
  for(const row of rail.values())f.floorMaterialMap[row.index]=railIds[Number(row.vertical)];
  const railCells=[...rail.keys()],reserved=new Set([...railCells,...shoulders]),cargoCandidates=[];
  // True grammar quarter-nodes delimit berths; they are degree2, not turnouts.
  for(const e of graph.edges){const a=graph.points[e.from],b=graph.points[e.to],vertical=Math.abs(b.y-a.y)>Math.abs(b.x-a.x),dx=vertical?0:1,dy=vertical?1:0;
    for(const suffix of ['-a-1-mid-2','-b-1-mid-2']){const qp=grammar.points.find(x=>x.id===e.id+suffix),at=index(qp);if(at<0||!rail.has(at))continue;
      for(const side of [-1,1]){const x=at%64+(vertical?side*2:0),y=(at>>6)+(vertical?0:side*2),row=[];
        for(let k=0;k<3;k++){const xx=x+dx*k,yy=y+dy*k;row.push(xx>=0&&xx<64&&yy>=0&&yy<64?yy*64+xx:-1);}
        if(row.some(i=>i<0||!owned[i]||reserved.has(i)||!open(f,i))||roughness.data[row[0]]>.88)continue;
        cargoCandidates.push({quarterNode:qp.id,sourceEdge:e.id,sourceIndex:at,cells:row,vertical,side,activity:hash(at,side+731,seed),roughness:roughness.data[row[0]]});}}
  }
  // Functional use-zones occupy only owned dry ground. The actual formal
  // watershed-mosaic carrier and every protected carrier cell remain unchanged.
  // Reserve significant continuous-use cores independent of cargo activity/Floor;
  // no endpoint, retry or retrospective Biome top-up influences these ranks.
  const formalBiomeMap=Array.from(f.biomeMap),formalBiomeHash=yardDigest(formalBiomeMap),possibleCargo=new Set(cargoCandidates.flatMap(c=>c.cells)),zonePool=cells.filter(i=>open(f,i)&&!possibleCargo.has(i)),zoneUsed=new Set(),zoneSize=Math.ceil(all().filter(i=>open(f,i)).length*.10);
  const quarters=[...new Set(cargoCandidates.map(c=>c.sourceIndex))],railDistance=new Map(zonePool.map(i=>[i,nearest(i,railCells).distance])),quarterDistance=new Map(zonePool.map(i=>[i,nearest(i,quarters).distance]));
  const useZone=(name,compare)=>{const available=new Set(zonePool.filter(i=>!zoneUsed.has(i))),components=[];
    while(available.size){const start=available.values().next().value,q=[start];available.delete(start);for(let h=0;h<q.length;h++)for(const j of adj(q[h]))if(available.delete(j))q.push(j);components.push(q);}
    const component=components.sort((a,b)=>b.length-a.length||a[0]-b[0])[0];if(!component||component.length<zoneSize)fail('finite connected functional Biome area unavailable');
    const eligible=new Set(component),start=[...component].sort(compare)[0],frontier=[start],seen=new Set([start]),selected=[];
    while(frontier.length&&selected.length<zoneSize){frontier.sort(compare);const i=frontier.shift();selected.push(i);for(const j of adj(i))if(eligible.has(j)&&!seen.has(j)){seen.add(j);frontier.push(j);}}
    for(const i of selected){zoneUsed.add(i);f.biomeMap[i]=owners[name];paint(f,i,name==='sorting-ballast'?gravel:name==='waterside-transfer'?concrete:service);}return selected;};
  const biomeUseZones={formalBiomeMap,formalBiomeHash,strategy:'watershed-mosaic plus owned railway use-cores',minimumUseCoreShare:.10,
    sorting:useZone('sorting-ballast',(a,b)=>railDistance.get(a)-railDistance.get(b)||roughness.data[a]-roughness.data[b]||a-b),
    transfer:useZone('waterside-transfer',(a,b)=>quarterDistance.get(a)-quarterDistance.get(b)||river[1].value.distanceToRiver[a]-river[1].value.distanceToRiver[b]||a-b),
    service:useZone('service-ground',(a,b)=>railDistance.get(b)-railDistance.get(a)||elevation.data[b]-elevation.data[a]||a-b)};
  // Source floor bindings remain authoritative where the sorting use-core crosses rail.
  for(const row of rail.values())f.floorMaterialMap[row.index]=railIds[Number(row.vertical)];
  cargoCandidates.sort((a,b)=>a.activity-b.activity||a.sourceIndex-b.sourceIndex||a.side-b.side);
  const cargo=[],occupied=new Set(),threshold=[.22,.55,.88][floor-1];let connectivityInspections=0;
  for(const candidate of cargoCandidates){if(cargo.length&&candidate.activity>threshold)continue;const footprint=candidate.cells.slice(0,floor);
    if(footprint.some(i=>occupied.has(i)))continue;connectivityInspections++;if(!canBlock(f,footprint))continue;
    for(const i of footprint){f.objectMap[i]=cargoId;f.objectCollisionMask[i]=1;occupied.add(i);f.floorMaterialMap[i]=concrete;}
    cargo.push({...candidate,activeCells:footprint});}
  if(!cargo.length)fail('actual source-related freight berth missing');
  const signals=[];
  for(const node of graph.points){const at=index(node);if(at<0||degree.get(node.id)<3||hash(at,733,seed)>.48)continue;
    const candidate=near(at,3).filter(i=>owned[i]&&open(f,i)&&!reserved.has(i)&&!occupied.has(i)&&md(i,at)>=2&&md(i,at)<=3).sort((a,b)=>elevation.data[a]-elevation.data[b]||a-b)[0];
    if(candidate===undefined)continue;connectivityInspections++;if(!canBlock(f,[candidate]))continue;f.objectMap[candidate]=signalId;f.objectCollisionMask[candidate]=1;occupied.add(candidate);signals.push({index:candidate,sourceNode:node.id,degree:degree.get(node.id)});}
  const safe=cells.filter(i=>open(f,i)&&!f.objectMap[i]&&adj(i).every(j=>open(f,j)));
  const fans=graph.points.filter(node=>degree.get(node.id)>=3).map(node=>{const at=index(node);return{node:node.id,index:at,degree:degree.get(node.id),
    arms:incident.get(node.id).filter(id=>[...byOriginal.get(id)].filter(i=>md(i,at)<=5).length>=3)};}).filter(x=>x.index>=0&&x.arms.length>=3&&owned[x.index]&&open(f,x.index));
  const fanCandidates=fans.flatMap(fan=>safe.filter(i=>md(i,fan.index)<=2).map(i=>({index:i,fan}))).sort((a,b)=>elevation.data[a.index]-elevation.data[b.index]||river[1].value.distanceToRiver[a.index]-river[1].value.distanceToRiver[b.index]||a.index-b.index);
  let destinationIndex,spawnIndex,berthIndex,sidingIndex,chosenFan,berthRow,chosenQuarter,endpointInspections=0;
  for(const c of fanCandidates){const d=distances(f,c.index);endpointInspections++;const entry=safe.filter(i=>d[i]>=49).sort((a,b)=>d[b]-d[a]||a-b)[0];if(entry===undefined)continue;
    const separated=i=>md(i,c.index)>=8&&md(i,entry)>=8;
    const b=cargo.flatMap(row=>safe.filter(i=>d[i]>=0&&separated(i)&&nearest(i,row.activeCells).distance>=1&&nearest(i,row.activeCells).distance<=2&&nearest(i,railCells).distance<=3).map(index=>({index,row}))).sort((a,b)=>md(a.index,c.index)-md(b.index,c.index)||a.index-b.index)[0];if(!b)continue;
    const q=grammar.points.filter(x=>x.grammarParent&&/-mid-2$/.test(x.id)).map(node=>({node,index:index(node)})).filter(x=>x.index>=0&&rail.has(x.index));
    const side=q.flatMap(q=>safe.filter(i=>d[i]>=0&&separated(i)&&md(i,b.index)>=8&&md(i,q.index)<=2).map(index=>({index,quarter:q.node.id}))).sort((a,b)=>md(b.index,c.index)-md(a.index,c.index)||a.index-b.index)[0];if(!side)continue;
    destinationIndex=c.index;spawnIndex=entry;berthIndex=b.index;sidingIndex=side.index;chosenFan=c.fan;berthRow=b.row;chosenQuarter=side.quarter;break;
  }
  if(spawnIndex===undefined)fail('actual branching/berth/siding do not admit a distant joint journey '+JSON.stringify({rail:rail.size,cargo:cargo.length,safe:safe.length,fans:fans.length,candidates:fanCandidates.length}));
  const landmarkIndices={'dispatch-fan':destinationIndex,'freight-berth':berthIndex,'inspection-siding':sidingIndex};
  for(const i of [spawnIndex,...Object.values(landmarkIndices)])f.decorationMap[i]=0;
  if(state(f,protectedCells)!==protectedStateHash)fail('formal G31 river/lake/K2 ownership changed');
  const layout={slot,biomeUseZones,railCells:[...rail.values()],shoulders:[...shoulders],cargo,signals,chosenFan,berthRow,chosenQuarter,formalRoute,
    protectedCells,protectedStateHash,owned:Array.from(owned),landRows:Array.from({length:64},(_,y)=>Array.from(land.slice(y*64,y*64+64)).join('')),connectivityInspections,maximumConnectivityInspections:graph.edges.length*4+graph.points.length,
    endpointInspections,maximumEndpointInspections:4096};
  const receipt={schemaVersion:profile.schemaVersion,world:'W03',floor,gameplaySeed:seed,chapter:profile.chapters[floor-1],spawnIndex,destinationIndex,destinationLandmarkId:profile.destinationLandmarkId,
    landmarkAsset:profile.landmarkAsset,landmarkIndices,terrainSeal:terrainFingerprint(f),sourceSha256:yardDigest(profile.source),rawSource:yardSourceReceipt(template,slot),layout,layoutHash:yardDigest(layout),
    geography:{kind:macro.value.kind,landHash:yardDigest(land),riverResource:river[0],watershedResource:watershed[0],riverHash:yardDigest(river[1]),watershedHash:yardDigest(watershed[1]),formalK2Cells:formalRoute.length,ecologyStrategy:o.view.biomeArchitecture.strategy},
    relief:{elevation:{resource:elevation.id,hash:elevation.sha256},roughness:{resource:roughness.id,hash:roughness.sha256}},
    authority:'Actual formal G31 catchment and K2 remain intact. True PL26 branch points govern fans; degree2 quarter-nodes govern freight/inspection intervals. No Runtime PL26, water fill, target carve or maze repair.'};
  f.compatibility={...f.compatibility,infrastructureContent:receipt};seals.set(f,yardDigest(receipt));contexts.set(f,{elevation:elevation.data,roughness:roughness.data,riverDistance:river[1].value.distanceToRiver});return receipt;
}
export function verifyMarshallingYard(f,profile,goal,landmarks){
  validateMarshallingProfile(profile);const r=f.compatibility?.infrastructureContent;
  if(!r||r.world!=='W03'||seals.get(f)!==yardDigest(r)||r.terrainSeal!==terrainFingerprint(f)||r.sourceSha256!==yardDigest(profile.source)||goal?.status!=='POSTWRITE_VERIFIED'||k1FinalMapSHA(f)!==goal.finalMapSHA
    ||goal.spawn.y*64+goal.spawn.x!==r.spawnIndex||goal.target.y*64+goal.target.x!==r.destinationIndex)fail('marshalling terrain/source/goal seal changed');
  const l=r.layout,t=validateYardTemplate(yardTemplates(profile.source)[l.slot]),rail=new Set(l.railCells.map(x=>x.index)),land=Uint8Array.from(l.landRows.join(''),Number),d=distances(f,r.spawnIndex);
  if(yardDigest(l)!==r.layoutHash||state(f,l.protectedCells)!==l.protectedStateHash||yardDigest(land)!==r.geography.landHash||yardDigest(yardSourceReceipt(t,l.slot))!==yardDigest(r.rawSource))fail('marshalling actual source/formal ownership changed');
  const zones=l.biomeUseZones,owners=biomeOwners(f,['sorting-ballast','waterside-transfer','service-ground']),allZone=new Set([...zones.sorting,...zones.transfer,...zones.service]),context=contexts.get(f);
  if(!context||yardDigest(zones.formalBiomeMap)!==zones.formalBiomeHash||yardDigest(context.elevation)!==r.relief.elevation.hash||yardDigest(context.roughness)!==r.relief.roughness.hash)fail('real functional zoning context lost');
  for(const[name,key]of[['sorting-ballast','sorting'],['waterside-transfer','transfer'],['service-ground','service']]){const cells=zones[key],set=new Set(cells),q=[cells[0]],seen=new Set(q);for(let h=0;h<q.length;h++)for(const j of adj(q[h]))if(set.has(j)&&!seen.has(j)){seen.add(j);q.push(j);}if(seen.size!==cells.length||cells.some(i=>!l.owned[i]||f.biomeMap[i]!==owners[name]))fail('continuous actual railway-use Biome lost');}
  for(let i=0;i<4096;i++)if(!allZone.has(i)&&f.biomeMap[i]!==zones.formalBiomeMap[i])fail('formal mosaic outside permitted functional overlay changed');
  const expectedRail=new Map(),graph=t.rawOutputs.graph.value,grammar=t.rawOutputs.grammar.value,expectedEdges=new Map(graph.edges.map(e=>[e.id,new Set()]));
  for(const path of t.rawOutputs.paths.value.items){const parent=path.id.replace(/-(?:a|b)-1-(?:a|b)-2$/,''),a=path.points[0],b=path.points[1],vertical=Math.abs(b.y-a.y)>Math.abs(b.x-a.x);
    for(const i of yardPathCells(path.points))if(l.owned[i]){let row=expectedRail.get(i);if(!row){row={index:i,vertical,segments:[],originalEdges:[]};expectedRail.set(i,row);}row.segments.push(path.id);if(!row.originalEdges.includes(parent))row.originalEdges.push(parent);expectedEdges.get(parent).add(i);}}
  if(rail.size!==l.railCells.length||yardDigest([...expectedRail.values()])!==yardDigest(l.railCells))fail('laid rail lacks exact source segment membership');
  for(const c of l.railCells)if(!l.owned[c.index]||!open(f,c.index)||!t.rawOutputs.mask.value.data[c.index]||f.floorBindings[f.floorMaterialMap[c.index]]?.asset!==profile.railAsset||f.floorBindings[f.floorMaterialMap[c.index]].appearance.orientation!==(c.vertical?90:0))fail('actual source rail erased/substituted');
  for(const row of l.cargo){const q=grammar.points.find(p=>p.id===row.quarterNode),edge=graph.edges.find(e=>e.id===row.sourceEdge);if(!q||!edge||q.id!==edge.id+'-a-1-mid-2'&&q.id!==edge.id+'-b-1-mid-2'||index(q)!==row.sourceIndex||![-1,1].includes(row.side)||row.activeCells.length!==r.floor||yardDigest(row.activeCells)!==yardDigest(row.cells.slice(0,r.floor)))fail('freight berth lacks actual quarter-node interval');
    const a=graph.points[edge.from],b=graph.points[edge.to],vertical=Math.abs(b.y-a.y)>Math.abs(b.x-a.x),x=row.sourceIndex%64+(vertical?row.side*2:0),y=(row.sourceIndex>>6)+(vertical?0:row.side*2);
    const expected=Array.from({length:3},(_,k)=>(y+(vertical?k:0))*64+x+(vertical?0:k));if(yardDigest(expected)!==yardDigest(row.cells)||vertical!==row.vertical)fail('source-oriented freight footprint differs');
    for(const i of row.activeCells)if(!l.owned[i]||rail.has(i)||!f.objectCollisionMask[i]||f.objectBindings[f.objectMap[i]]?.asset!==profile.cargoAsset)fail('actual source-related freight erased');}
  for(const x of l.signals)if(!f.objectCollisionMask[x.index]||f.objectBindings[f.objectMap[x.index]]?.asset!==profile.signalAsset)fail('actual branching signal erased');
  const fanNode=graph.points.find(p=>p.id===l.chosenFan.node),fanIndex=fanNode?index(fanNode):-1,incident=graph.edges.filter(e=>graph.points[e.from].id===fanNode?.id||graph.points[e.to].id===fanNode?.id),arms=incident.filter(e=>[...expectedEdges.get(e.id)].filter(i=>md(i,fanIndex)<=5).length>=3).map(e=>e.id);
  if(fanIndex!==l.chosenFan.index||incident.length!==l.chosenFan.degree||yardDigest(arms)!==yardDigest(l.chosenFan.arms)||arms.length<3||md(r.destinationIndex,fanIndex)>2||l.connectivityInspections>l.maximumConnectivityInspections||l.endpointInspections>4096||l.formalRoute.some(i=>!f.protectedRouteMask[i]||!open(f,i)))fail('genuine branch or finite/formal route condition lost');
  if(!l.cargo.some(row=>yardDigest(row)===yardDigest(l.berthRow))||nearest(r.landmarkIndices['freight-berth'],l.berthRow.activeCells).distance>2||nearest(r.landmarkIndices['freight-berth'],[...rail]).distance>3)fail('required berth marker lacks real freight and rail');
  const quarter=grammar.points.find(p=>p.id===l.chosenQuarter);if(!quarter?.grammarParent||!/-mid-2$/.test(quarter.id)||md(r.landmarkIndices['inspection-siding'],index(quarter))>2)fail('inspection siding lacks real rewritten interval');
  const biomes=new Map();for(let i=0;i<4096;i++){if(!land[i]&&open(f,i))fail('actual G31 water filled');if(open(f,i))biomes.set(f.biomeMap[i],(biomes.get(f.biomeMap[i])||0)+1);}const total=[...biomes.values()].reduce((a,b)=>a+b,0);
  if(biomes.size!==3||[...biomes.values()].some(n=>n/total<.03))fail('three substantial yard Biomes lost');
  const places=profile.places.map(place=>{const i=r.landmarkIndices[place.id],record=landmarks?.landmarks?.find(x=>x.id===place.id);if(!open(f,i)||d[i]<0||f.objectBindings[f.objectMap[i]]?.asset!==place.asset||!record?.reachable)fail('actual required yard place lost');return{id:place.id,index:i,distance:d[i],asset:place.asset};});
  return{status:'POSTWRITE_VERIFIED',world:r.world,floor:r.floor,chapter:r.chapter,terrainSeal:r.terrainSeal,sourceSha256:r.sourceSha256,finalMapSha256:goal.finalMapSHA,places,
    biomeCount:biomes.size,biomeShares:Object.fromEntries([...biomes].map(([id,n])=>[id,n/total])),rawSource:r.rawSource,geography:r.geography,relief:r.relief,
    biomeUseOverlay:{mode:'World03 connected functional use-cores; formal carrier unchanged',formalBiomeHash:zones.formalBiomeHash,ownedOverlayCells:allZone.size,outsideOverlayCells:4096-allZone.size,sharesDesignValue:.10,gateMinimumShare:.03,connected:true,nonOwnedAndOutsideUnchanged:true,
      cores:{sorting:{cells:zones.sorting.length,start:zones.sorting[0],railDistance:nearest(zones.sorting[0],[...rail]).distance,roughness:context.roughness[zones.sorting[0]]},transfer:{cells:zones.transfer.length,start:zones.transfer[0],quarterDistance:nearest(zones.transfer[0],[...new Set(l.cargo.map(c=>c.sourceIndex))]).distance,riverDistance:context.riverDistance[zones.transfer[0]]},service:{cells:zones.service.length,start:zones.service[0],railDistance:nearest(zones.service[0],[...rail]).distance,elevation:context.elevation[zones.service[0]]}},prioritySemantics:'source distance/river/relief rank connected growth; transfer is not a guaranteed riverbank'},
    railCells:rail.size,cargoRows:l.cargo.length,cargoCells:l.cargo.reduce((n,x)=>n+x.activeCells.length,0),signals:l.signals.length,branchArms:l.chosenFan.arms.length,layoutHash:r.layoutHash,
    connectivityInspections:l.connectivityInspections,maximumConnectivityInspections:l.maximumConnectivityInspections,noTerrainRepair:true,noFormalWaterFill:true};
}
