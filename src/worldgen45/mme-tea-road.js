// W02 interprets the genuine Sidewinder access raster as transverse working
// lanes between cultivated hillside ribbons, while retaining formal G17 land,
// water and protected owners. Destinations never carve a prescribed itinerary.
import { canonicalMMESerialize, mmeSha256Hex } from './mme-contract.js';
import { k1FinalMapSHA } from './mme-k1-execution.js';
import { palette, paint, hash, field, writable, open, biomeOwners, distances, terrainFingerprint } from './mme-nature-fields.js';
const digest=v=>mmeSha256Hex(canonicalMMESerialize(v));
const produced=new WeakMap();
const fail=message=>{const e=Error(message);e.code='E_JAPANESE_CONTENT';throw e;};
const adjacent=i=>[i%64?i-1:-1,i%64<63?i+1:-1,i>=64?i-64:-1,i<4032?i+64:-1].filter(i=>i>=0);
const around=(i,r)=>{const out=[];for(let y=Math.max(0,(i>>6)-r);y<=Math.min(63,(i>>6)+r);y++)for(let x=Math.max(0,i%64-r);x<=Math.min(63,i%64+r);x++)out.push(y*64+x);return out;};
const ground=(f,i)=>f.floorBindings[f.floorMaterialMap[i]]?.material;
const wall=(f,i)=>f.wallMask[i]?f.wallBindings[f.wallMaterialMap[i]]?.material:null;
const rawHash=raw=>digest({type:raw.type,bounds:raw.value.bounds,width:raw.value.width,height:raw.value.height,data:Array.from(raw.value.data)});
function canBlock(f,i){
  const ns=adjacent(i).filter(j=>open(f,j)),domain=new Set(around(i,2)),q=ns.slice(0,1),seen=new Set(q);
  for(let h=0;h<q.length;h++)for(const j of adjacent(q[h]))if(j!==i&&domain.has(j)&&open(f,j)&&!seen.has(j)){seen.add(j);q.push(j);}
  return ns.every(j=>seen.has(j));
}
export function teaGeometry(f,i){
  const a=around(i,5);
  return {tea:a.filter(j=>open(f,j)&&ground(f,j)==='surface-forest-floor').length,
    road:a.filter(j=>open(f,j)&&ground(f,j)==='surface-dirt').length,
    yard:a.filter(j=>open(f,j)&&ground(f,j)==='surface-sand').length,
    hedges:a.filter(j=>wall(f,j)==='surface-dense-forest-as-wall').length,
    scarp:a.filter(j=>wall(f,j)==='wall-earth-bank').length,
    wood:a.filter(j=>wall(f,j)==='wall-wood').length};
}
export function produceTeaRoad(f,o){
  const {profile,seed:s,floor}=o,w=o.typedSource,raw=w?.executed?.outputs?.map;
  if(f.bounds.width!==64||f.bounds.height!==64||![1,2,3].includes(floor)||o.landMask?.length!==4096||o.semanticMask?.length!==4096
    ||w?.binding?.bindingId!==profile.source.bindingId||w.binding.sourceRef!==profile.source.resourceRef
    ||raw?.type!=='tile-map'||raw.value.width!==64||raw.value.height!==64||raw.value.data.length!==4096
    ||Array.from(raw.value.data).some(v=>v!==0&&v!==1)||w.executed.nodeOrder.join(',')!=='maze'
    ||w.executed.trace.some(n=>n.mode!=='raw'))fail('W02 requires the actual bounded Raw PL48 Sidewinder source');
  const elevationEntry=Object.entries(o.view.fields).find(([id,row])=>row.fieldKind==='elevation'||row.kind==='elevation'||id.endsWith('-elevation'));
  const elevation=elevationEntry?.[1]?.snapshot?.value?.data;
  if(elevation?.length!==4096||Array.from(elevation).some(v=>!Number.isFinite(v)))fail('W02 requires the actual G17 elevation field');
  const rawData=Uint8Array.from(raw.value.data),p=palette(f),road=p.ground('surface-dirt'),tea=p.ground('surface-forest-floor'),
    yard=p.ground('surface-sand'),bank=p.ground('surface-grass'),hedge=p.wall('surface-dense-forest-as-wall'),scarp=p.wall('wall-earth-bank'),wood=p.wall('wall-wood'),
    owners=biomeOwners(f,['cultivated-slope','village-yard','riparian-bank']);
  const cells=Array.from({length:4096},(_,i)=>i).filter(i=>writable(f,o,i));
  if(cells.length<600)fail('tea hillside has insufficient unreserved formal land');
  const height=Float32Array.from(elevation,(v,i)=>v*.88+field(i%64,i>>6,s^1021,15)*.12);
  // A whole-basin farthest entry often starts at its outer water edge. Use
  // real land distance to enter the interior tea shelf instead; keep all
  // formal water visible and leave its access for discovery.
  const landDistance=new Int16Array(4096).fill(127),waterFront=[];
  for(let i=0;i<4096;i++)if(!o.landMask[i]||i%64===0||i%64===63||i<64||i>=4032){landDistance[i]=0;waterFront.push(i);}
  for(let h=0;h<waterFront.length;h++)for(const j of adjacent(waterFront[h]))if(landDistance[j]>landDistance[waterFront[h]]+1){landDistance[j]=landDistance[waterFront[h]]+1;waterFront.push(j);}
  const ranked=cells.slice().sort((a,b)=>height[a]-height[b]||a-b),yardDomain=new Set(ranked.slice(0,Math.floor(cells.length*(.24-(floor-1)*.025)))),
    edgeDomain=new Set(ranked.slice(-Math.floor(cells.length*.20)));
  const access=[],teaCells=[],yards=[],hedgeCandidates=[],scarpCandidates=[];
  let horizontalEdges=0,verticalEdges=0;
  for(let i=0;i<4096;i++)if(rawData[i]){if(i%64<63&&rawData[i+1])horizontalEdges++;if(i<4032&&rawData[i+64])verticalEdges++;}
  if(horizontalEdges<=verticalEdges||verticalEdges<10)fail('Raw PL48 lost its horizontal runs and north crossovers');
  for(const i of cells){
    const isRoad=rawData[i]===1,kind=yardDomain.has(i)?'yard':edgeDomain.has(i)?'edge':'tea',mat=isRoad?road:kind==='tea'?tea:kind==='yard'?yard:bank;
    paint(f,i,mat,0,0);f.biomeMap[i]=owners[kind==='tea'?'cultivated-slope':kind==='yard'?'village-yard':'riparian-bank'];
    if(isRoad)access.push(i);else if(kind==='tea')teaCells.push(i);else if(kind==='yard')yards.push(i);
    if(!isRoad&&kind==='tea'&&adjacent(i).some(j=>rawData[j])&&hash(i,1107,s)<(.28+(floor-1)*.14))hedgeCandidates.push(i);
    if(!isRoad&&kind!=='yard'&&adjacent(i).some(j=>elevation[i]-elevation[j]>.025)&&hash(i,1109,s)<.52)scarpCandidates.push(i);
  }
  const hedges=[],scarps=[];
  // These are genuine row edges; local alternate access decides which become
  // blocking hedges. A missing alternate remains a walkable work gap.
  for(const i of hedgeCandidates.sort((a,b)=>hash(a,1111,s)-hash(b,1111,s)))if(canBlock(f,i)){paint(f,i,tea,hedge);hedges.push(i);}
  for(const i of scarpCandidates.sort((a,b)=>hash(a,1113,s)-hash(b,1113,s)))if(!f.wallMask[i]&&canBlock(f,i)){paint(f,i,bank,scarp);scarps.push(i);}
  // Quiet grass shelves and drying/rest huts occur only where terrain and
  // working access admit them. Their count is not a World quota.
  const huts=[];
  for(const i of yards){
    if(hash(i,1121,s)>.003||huts.some(j=>around(j,9).includes(i))||!adjacent(i).some(j=>rawData[j]))continue;
    const site=around(i,2).filter(j=>writable(f,o,j)&&yardDomain.has(j)&&!rawData[j]);
    if(site.length<8)continue;huts.push(i);
    for(const j of site)if(Math.max(Math.abs(j%64-i%64),Math.abs((j>>6)-(i>>6)))===2&&canBlock(f,j))paint(f,j,yard,wood);
  }
  const components=[],seen=new Uint8Array(4096);
  for(let i=0;i<4096;i++)if(open(f,i)&&!seen[i]){const q=[i];seen[i]=1;for(let h=0;h<q.length;h++)for(const j of adjacent(q[h]))if(open(f,j)&&!seen[j]){seen[j]=1;q.push(j);}components.push(q);}
  const major=components.sort((a,b)=>b.length-a.length)[0]||[],safe=major.filter(i=>writable(f,o,i)&&adjacent(i).every(j=>open(f,j)));
  const entries=safe.filter(i=>landDistance[i]>=12&&!yardDomain.has(i));
  if(!entries.length)fail('tea road has no safe interior hillside entry');
  const probeStart=entries.slice().sort((a,b)=>hash(a,1131,s)-hash(b,1131,s))[0],probe=distances(f,probeStart),
    spawnIndex=entries.slice().sort((a,b)=>probe[b]-probe[a]||a-b)[0],d=distances(f,spawnIndex),cache=new Map();
  const geometry=i=>{let g=cache.get(i);if(!g){g=teaGeometry(f,i);cache.set(i,g);}return g;};
  const choose=(score,used,min=0,eligible=()=>true)=>safe.filter(i=>eligible(i)&&d[i]>=min&&[...used].every(j=>Math.abs(i%64-j%64)+Math.abs((i>>6)-(j>>6))>=8)).map(i=>({i,v:score(i)})).sort((a,b)=>b.v-a.v||a.i-b.i)[0]?.i;
  const primary=choose(i=>geometry(i).tea+geometry(i).road*.25+geometry(i).yard*.8,new Set([spawnIndex]),28,i=>geometry(i).tea>=8&&geometry(i).road>=8),used=new Set([spawnIndex,primary]);
  const pass=choose(i=>geometry(i).hedges+geometry(i).scarp*2+geometry(i).road*.2+height[i]*8,used,0,i=>geometry(i).road>=8);used.add(pass);
  const rest=choose(i=>geometry(i).yard+geometry(i).road*.2,used,0,i=>geometry(i).yard>=8);
  if([primary,pass,rest].some(i=>i===undefined)||hedges.length<20||access.length<100||teaCells.filter(i=>open(f,i)).length<80
    ||geometry(primary).tea<8||geometry(primary).road<8||geometry(rest).yard<8)fail('tea collection, hillside access or resting yard did not materialize');
  const landmarkIndices={'tea-collection':primary,'pass-verge':pass,'resting-yard':rest};
  for(const i of [spawnIndex,...Object.values(landmarkIndices)])f.decorationMap[i]=0;
  const receipt={schemaVersion:profile.schemaVersion,world:'W02',floor,chapter:profile.chapters[floor-1],spawnIndex,destinationIndex:primary,
    destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices,terrainSeal:terrainFingerprint(f),sourceSha256:digest(profile.source),
    rawSource:{pipelineId:'PL48',resourceRef:w.binding.sourceRef,bindingId:w.binding.bindingId,sourceSeed:w.sourceSeed,outputHash:rawHash(raw),bounds:raw.value.bounds,nodeOrder:w.executed.nodeOrder,work:w.executed.budget.usage},
    rawRows:Array.from({length:64},(_,y)=>Array.from(rawData.slice(y*64,y*64+64)).join('')),access,teaCells,yards,hedges,scarps,huts,
    entry:{landDistance:landDistance[spawnIndex],elevation:elevation[spawnIndex],candidateCount:entries.length},
    relief:{formalElevationResource:elevationEntry[0],formalElevationSamples:elevation.length,formalElevationHash:digest(Array.from(elevation)),heightHash:digest(Array.from(height)),minimum:Math.min(...elevation),maximum:Math.max(...elevation)},
    sourceTopology:{horizontalEdges,verticalEdges},authority:'unreserved G17 terraces; genuine PL48 transverse access and north gaps; endpoint selection after terrain'};
  f.compatibility={...f.compatibility,japaneseContent:receipt};produced.set(f,digest(receipt));return receipt;
}
export function verifyTeaRoad(f,profile,goal,landmarks){
  const r=f.compatibility?.japaneseContent;
  if(!r||r.world!=='W02'||produced.get(f)!==digest(r)||r.sourceSha256!==digest(profile.source)||r.terrainSeal!==terrainFingerprint(f)
    ||goal?.status!=='POSTWRITE_VERIFIED'||k1FinalMapSHA(f)!==goal.finalMapSHA||goal.spawn.y*64+goal.spawn.x!==r.spawnIndex||goal.target.y*64+goal.target.x!==r.destinationIndex)fail('tea source, terrain or final objective parent changed');
  if(!Array.isArray(r.rawRows)||r.rawRows.length!==64||r.rawRows.some(v=>typeof v!=='string'||v.length!==64||!/^[01]+$/.test(v)))fail('tea Raw witness invalid');
  const raw={type:'tile-map',value:{bounds:r.rawSource.bounds,width:64,height:64,data:Uint8Array.from(r.rawRows.join(''),Number)}};
  if(rawHash(raw)!==r.rawSource.outputHash||r.rawSource.nodeOrder.join(',')!=='maze')fail('tea Raw witness changed');
  for(const i of r.access)if(r.rawRows[i>>6][i%64]!=='1'||!open(f,i)||ground(f,i)!=='surface-dirt')fail('actual PL48 access segment erased');
  for(const i of r.hedges)if(r.rawRows[i>>6][i%64]!=='0'||wall(f,i)!=='surface-dense-forest-as-wall')fail('source-derived tea row erased');
  for(const i of r.scarps)if(wall(f,i)!=='wall-earth-bank')fail('physical G17 scarp edge erased');
  const d=distances(f,r.spawnIndex),counts={},biomes=new Map();
  for(let i=0;i<4096;i++)if(open(f,i)){const material=ground(f,i);counts[material]=(counts[material]||0)+1;biomes.set(f.biomeMap[i],(biomes.get(f.biomeMap[i])||0)+1);}
  const total=[...biomes.values()].reduce((a,b)=>a+b,0);
  if(biomes.size<3||[...biomes.values()].some(n=>n/total<.03)||(counts['surface-forest-floor']||0)<80||(counts['surface-dirt']||0)<100||(counts['surface-sand']||0)<30||r.hedges.length<20)fail('tea land-use/access extent missing');
  const places=profile.places.map(place=>{const i=r.landmarkIndices[place.id],asset=f.objectBindings[f.objectMap[i]]?.asset,record=landmarks?.landmarks?.find(p=>p.id===place.id),geometry=teaGeometry(f,i);
    if(!Number.isSafeInteger(i)||!open(f,i)||d[i]<0||asset!==place.asset||!record?.reachable)fail('tea context missing/unreachable: '+place.id);
    if(place.id==='tea-collection'&&(geometry.tea<8||geometry.road<8)||place.id==='resting-yard'&&geometry.yard<8||place.id==='pass-verge'&&geometry.road<8)fail('tea context lost its actual land use: '+place.id);
    return{id:place.id,nameJa:place.nameJa,index:i,distance:d[i],asset,geometry};});
  return{status:'POSTWRITE_VERIFIED',world:r.world,floor:r.floor,chapter:r.chapter,terrainSeal:r.terrainSeal,sourceSha256:r.sourceSha256,finalMapSha256:goal.finalMapSHA,
    places,grounds:counts,biomeCount:biomes.size,biomeShares:Object.fromEntries([...biomes].map(([id,n])=>[id,n/total])),roadCells:r.access.length,teaHedgeCells:r.hedges.length,scarpCells:r.scarps.length,hutCount:r.huts.length,rawSource:r.rawSource,sourceTopology:r.sourceTopology,relief:r.relief,entry:r.entry};
}
