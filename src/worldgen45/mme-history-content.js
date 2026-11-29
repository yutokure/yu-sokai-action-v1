import {validateTradeContent,produceTradeContent,verifyTradeContent} from './mme-history-trade.js';
import {validateRailContent,produceRailContent,verifyRailContent} from './mme-history-rail.js';
import {validateCanalIndustry,produceCanalIndustry,verifyCanalIndustry} from './mme-history-industry.js';
import {validatePilgrimRoad,producePilgrimRoad,verifyPilgrimRoad} from './mme-history-pilgrim.js';
import {validateWalledFarmland,produceWalledFarmland,verifyWalledFarmland} from './mme-history-farmland.js';
// T07 opt-in content. New historical Worlds leave all accepted generation paths unchanged.
import { normalizeBinding } from '../core-visuals/bindings.js';
import { canonicalRiverRecords, selectCanonicalRiver } from './mme-k1-terminal.js';
import { CORE_VISUAL_LIBRARY } from '../core-visuals/catalog.js';
import { canonicalMMESerialize, mmeSha256Hex } from './mme-contract.js';
import { k1FinalMapSHA } from './mme-k1-execution.js';
import { palette, paint, hash, field, writable, open, biomeOwners, distances, terrainFingerprint } from './mme-nature-fields.js';
const digest = v => mmeSha256Hex(canonicalMMESerialize(v));
const plainSource = v => JSON.parse(JSON.stringify(v,(key,value)=>ArrayBuffer.isView(value)?Array.from(value):value));
const fail = message => {const error = Error(message); error.code = 'E_HISTORY_CONTENT'; throw error;};
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
export function requireHistoryFoundation(contract) {
 if(!exact(contract,['schemaVersion','generationVersion'])||contract.schemaVersion!=='mme-foundation-v1'||contract.generationVersion!=='mme-generation-v2')fail('historyContent requires explicit mme-generation-v2');
 return contract;
}
export function validateHistoryContent(p,id=null) {
 if(p?.world==='W06')return validateTradeContent(p,id);
 if(p?.world==='W05')return validateRailContent(p,id);
 if(p?.world==='W04')return validateCanalIndustry(p,id);
 if(p?.world==='W03')return validatePilgrimRoad(p,id);
 if(p?.world==='W02')return validateWalledFarmland(p,id);
 if(!exact(p,['schemaVersion','world','chapters','destinationLandmarkId','landmarkAsset','places','source'])||p.schemaVersion!=='t07-history-content-v1'||p.world!=='W01'||id&&id!=='mme-07-01')fail('T07 World identity/schema differs');
 if(!Array.isArray(p.chapters)||p.chapters.length!==3||p.chapters.some(x=>typeof x!=='string'||!x||x.length>80))fail('T07 needs three bounded chapters');
 if(!Array.isArray(p.places)||p.places.length!==3||p.places.map(x=>x.id).join(',')!=='river-quay,civic-court,market-cross'||p.destinationLandmarkId!=='civic-court'||p.landmarkAsset!=='core:obstacle-standing-stone')fail('T07 W01 physical places differ');
 for(const place of p.places)if(!exact(place,['id','nameJa','asset'])||typeof place.nameJa!=='string'||!place.nameJa||CORE_VISUAL_LIBRARY.asset(place.asset)?.kind!=='object')fail('T07 physical place asset invalid');
 const s=p.source;if(!exact(s,['pipelineId','file','fileSha256','bindingId','resourceRef','projectionRevision'])||s.pipelineId!=='PL18'||s.file!=='authoring/mme/pipelines/pipeline-library.v1.json'||!(/^[a-f0-9]{64}$/).test(s.fileSha256)||s.bindingId!=='w01-city-skeleton'||s.resourceRef!=='mega-mega-expansion-t07:pl18-old-city'||s.projectionRevision!=='pl18-river-city-v1')fail('T07 W01 genuine PL18 source required');
 return p;
}
const adjacent=i=>[i%64?i-1:-1,i%64<63?i+1:-1,i>=64?i-64:-1,i<4032?i+64:-1].filter(x=>x>=0);
const around=(i,r)=>{const a=[];for(let y=Math.max(0,(i>>6)-r);y<=Math.min(63,(i>>6)+r);y++)for(let x=Math.max(0,i%64-r);x<=Math.min(63,i%64+r);x++)a.push(y*64+x);return a;};
const rect=b=>{const a=[];for(let y=Math.max(0,b.y);y<Math.min(64,b.y+b.height);y++)for(let x=Math.max(0,b.x);x<Math.min(64,b.x+b.width);x++)a.push(y*64+x);return a;};
// Closing a cell may not cut any local open neighbour away. This preserves the
// connected apron without carving an artificial route through a finished city.
function canBlock(f,i){const ns=adjacent(i).filter(j=>open(f,j)),domain=new Set(around(i,2)),q=ns.slice(0,1),seen=new Set(q);for(let h=0;h<q.length;h++)for(const j of adjacent(q[h]))if(j!==i&&domain.has(j)&&open(f,j)&&!seen.has(j)){seen.add(j);q.push(j);}return ns.every(j=>seen.has(j));}
const manhattan=(i,j)=>Math.abs(i%64-j%64)+Math.abs((i>>6)-(j>>6));
const material=(f,i)=>f.floorBindings[f.floorMaterialMap[i]]?.material;
function sourceProof(w){return {pipelineId:'PL18',bindingId:w.binding.bindingId,resourceRef:w.binding.sourceRef,sourceSeed:w.sourceSeed,nodeOrder:w.executed.nodeOrder,trace:w.executed.trace,work:w.executed.budget.usage,outputsSha256:digest(plainSource(w.executed.outputs))};}
export function cityGeometry(f,i,sidecar){const a=around(i,5);return {riverDistance:sidecar.riverDistance[i],mainStreet:a.filter(j=>sidecar.streetMask[j]&&open(f,j)).length,marketFloor:a.filter(j=>open(f,j)&&['surface-cobblestone','surface-trail'].includes(material(f,j))).length,publicFloor:a.filter(j=>open(f,j)&&material(f,j)==='surface-polished-stone').length,gardenFloor:a.filter(j=>open(f,j)&&material(f,j)==='surface-grass').length,buildingWalls:a.filter(j=>f.wallMask[j]&&['wall-stone','wall-brick','wall-wood'].includes(f.wallBindings[f.wallMaterialMap[j]]?.material)).length,quayFloor:a.filter(j=>open(f,j)&&material(f,j)==='surface-gravel').length,riverWater:a.filter(j=>material(f,j)==='surface-river').length};}
export function produceHistoryContent(f,o){
 if(o.profile?.world==='W06')return produceTradeContent(f,o);
 if(o.profile?.world==='W05')return produceRailContent(f,o);
 if(o.profile?.world==='W04')return produceCanalIndustry(f,o);
 if(o.profile?.world==='W03')return producePilgrimRoad(f,o);
 if(o.profile?.world==='W02')return produceWalledFarmland(f,o);
 validateHistoryContent(o.profile);const {profile,seed:s,floor}=o,w=o.typedSource,outputs=w?.executed?.outputs,raw=outputs?.mask,rooms=outputs?.rooms,points=outputs?.points,tree=outputs?.tree,paths=outputs?.paths;
 if(f.bounds.width!==64||f.bounds.height!==64||![1,2,3].includes(floor)||w?.binding?.bindingId!==profile.source.bindingId||w.binding.sourceRef!==profile.source.resourceRef||w.binding.executionContract?.purpose!=='preserve-raw'||Object.keys(w.binding.scope).length||w.executed.mode!=='raw'||raw?.type!=='binary-mask'||raw.value.data.length!==4096||rooms?.type!=='room-set'||rooms.value.algorithm!=='bsp'||points?.type!=='point-set'||tree?.type!=='graph'||tree.value.algorithm!=='minimum-spanning-tree'||paths?.type!=='path-set'||w.executed.nodeOrder.join(',')!=='bsp,centroids,delaunay,mst,paths,mask'||tree.value.edges.length!==rooms.value.items.length-1)fail('W01 genuine finite PL18 BSP/Delaunay/MST source required');
 const p=palette(f),grass=p.ground('surface-grass'),quay=p.ground('surface-gravel'),street=p.ground('surface-cobblestone'),lane=p.ground('surface-trail'),court=p.ground('surface-polished-stone'),inside=p.ground('surface-wood-floor'),walls=[p.wall('wall-wood'),p.wall('wall-brick'),p.wall('wall-stone')],decs=['reed-clump','potted-herb','leaf-litter','hanging-lantern'].map(p.decor),owners=biomeOwners(f,['river-bank','old-street','courtyard']);
 const selected=selectCanonicalRiver(canonicalRiverRecords(o.view,o.plan)),river=selected.river,riverDistance=Array.from({length:4096},(_,i)=>Math.min(...river.points.map(a=>Math.hypot(i%64+f.bounds.x-a.x,(i>>6)+f.bounds.y-a.y))));
 const streetMask=new Uint8Array(4096),plotMembership=new Uint16Array(4096),quarterMembership=new Uint8Array(4096),cells=Array.from({length:4096},(_,i)=>i).filter(i=>writable(f,o,i));
 // The broad axis follows the actual triangulated MST. BSP seams and small
 // parcel offsets form the quieter service lanes, rather than a second graph.
 for(let i=0;i<4096;i++)if(raw.value.data[i])for(const j of around(i,1))if(Math.abs(j%64-i%64)+Math.abs((j>>6)-(i>>6))<=1)streetMask[j]=1;
 const quarters=rooms.value.items.map((r,n)=>{const b={...r.bounds,x:r.bounds.x-f.bounds.x,y:r.bounds.y-f.bounds.y};for(const i of rect(b))quarterMembership[i]=n+1;return {id:r.id,bounds:b};});
 // A BSP may lawfully stop at one room: its MST has zero edges. Preserve
 // that result rather than rerolling it. Its actual centroid still locates the
 // public precinct; the smaller streets follow that quarter's parcel seams.
 const civicCandidates=cells.filter(i=>around(i,2).every(j=>writable(f,o,j))&&riverDistance[i]>8);
 const centerDistance=i=>Math.min(...points.value.items.map(a=>Math.hypot(i%64+f.bounds.x-a.x,(i>>6)+f.bounds.y-a.y)));
 const civicSeed=civicCandidates.sort((a,b)=>centerDistance(a)-centerDistance(b)||hash(a,807,s)-hash(b,807,s))[0];
 if(civicSeed===undefined)fail('W01 has no dry public precinct inside formal G13 land');
 const civicCourtCells=around(civicSeed,2),civicMask=new Set(civicCourtCells),parcelSeed=s^Math.imul(floor-1,1013);
 const parcels=[];
 for(const [q,quarter]of quarters.entries()){
  const b=quarter.bounds;let row=0;
  for(let y=b.y+1;y<b.y+b.height-2;){const height=3+Math.floor(hash(q,row+801,parcelSeed)*5);let col=0;
   for(let x=b.x+1;x<b.x+b.width-2;){const width=3+Math.floor(hash(q*91+col,row+802,parcelSeed)*6),bounds={x,y,width:Math.min(width,b.x+b.width-1-x),height:Math.min(height,b.y+b.height-1-y)};
    if(bounds.width>=3&&bounds.height>=3){const n=parcels.length,footprint=rect(bounds),mid=footprint[Math.floor(footprint.length/2)],nearRiver=riverDistance[mid]<8;
     const use=nearRiver?'quay-garden':hash(n,810,s)<(.35+.09*(floor-1))?'courtyard':'dwelling';
     const built=hash(n,811,s)<(.52+.12*(floor-1))&&!nearRiver&&footprint.filter(i=>writable(f,o,i)&&!streetMask[i]).length>footprint.length*.75;
     parcels.push({id:`${quarter.id}/parcel-${row}-${col}`,quarterId:quarter.id,bounds,use,built,wallCells:[],doorCells:[]});for(const i of footprint)plotMembership[i]=n+1;
    }x+=width+1;col++;
   }y+=height+1;row++;
  }
 }
 for(const i of cells){const parcel=parcels[plotMembership[i]-1],bank=riverDistance[i]<7+field(i%64,i>>6,s^1101,12)*3,isStreet=streetMask[i],isLane=!plotMembership[i]&&!!quarterMembership[i];let ground=civicMask.has(i)?court:bank?quay:isStreet?street:isLane?lane:parcel?.built?parcel.use==='courtyard'?court:inside:grass;
  paint(f,i,ground,0,0);f.biomeMap[i]=owners[bank?'river-bank':isStreet||isLane||parcel?.built&&parcel.use==='dwelling'?'old-street':'courtyard'];
 }
 // Larger dry plots retain a hollow yard; narrow dwellings have solid cores.
 // A seeded gap faces the nearest real PL18 road. canBlock leaves additional
 // organic apertures at ownership intersections and narrow floodplain joins.
 for(const [n,parcel]of parcels.entries())if(parcel.built){const b=parcel.bounds,perimeter=rect(b).filter(i=>i%64===b.x||i%64===b.x+b.width-1||(i>>6)===b.y||(i>>6)===b.y+b.height-1),streetCells=Array.from(streetMask, (v,i)=>v?i:-1).filter(i=>i>=0),door=perimeter.slice().sort((a,b)=>Math.min(...streetCells.map(j=>manhattan(a,j)))-Math.min(...streetCells.map(j=>manhattan(b,j)))||hash(a,821,s)-hash(b,821,s))[0];
  for(const i of perimeter){if(i===door||civicMask.has(i)||!writable(f,o,i)||streetMask[i]||riverDistance[i]<7||!canBlock(f,i))continue;paint(f,i,parcel.use==='courtyard'?court:inside,walls[floor-1],0);parcel.wallCells.push(i);}
  parcel.doorCells=perimeter.filter(i=>open(f,i)&&adjacent(i).some(j=>parcel.wallCells.includes(j)));
 }
 const sidecar={schemaVersion:'t07-pl18-river-city-v1',civicCourtCells,civicCenter:civicSeed,quarters,parcels,streetMask:Array.from(streetMask),riverDistance,canonicalFeatureId:river.canonicalFeatureId,riverPoints:river.points};
 const seen=new Uint8Array(4096),components=[];
 for(let i=0;i<4096;i++)if(!seen[i]&&open(f,i)){const q=[i];seen[i]=1;for(let h=0;h<q.length;h++)for(const j of adjacent(q[h]))if(!seen[j]&&open(f,j)){seen[j]=1;q.push(j);}components.push(q);}
 const largest=components.sort((a,b)=>b.filter(i=>streetMask[i]).length-a.filter(i=>streetMask[i]).length||b.length-a.length||a[0]-b[0])[0],safe=largest.filter(i=>writable(f,o,i)&&adjacent(i).every(j=>open(f,j)));
 const choose=(score,used=[],accept=()=>true)=>safe.filter(i=>used.every(j=>manhattan(i,j)>=8)&&accept(i)).sort((a,b)=>score(b)-score(a)||a-b)[0];
 const civic=civicSeed;
 const fromCourt=distances(f,civic),spawn=choose(i=>fromCourt[i]+hash(i,831,s),[civic],i=>fromCourt[i]>=25),quaySite=choose(i=>-riverDistance[i]*5+cityGeometry(f,i,sidecar).quayFloor*.1+hash(i,832,s),[civic,spawn],i=>riverDistance[i]<6.5),market=choose(i=>{const g=cityGeometry(f,i,sidecar);return g.marketFloor*.8+g.buildingWalls*.7+hash(i,833,s);},[civic,spawn,quaySite],i=>{const g=cityGeometry(f,i,sidecar);return g.marketFloor>=4&&g.buildingWalls>=4;});
 if([civic,spawn,quaySite,market].some(i=>i===undefined)||parcels.filter(x=>x.wallCells.length).length<1)fail('W01 physical river/civic/street context missing '+JSON.stringify({civic,spawn,quaySite,market,parcels:parcels.length,walls:parcels.reduce((a,b)=>a+b.wallCells.length,0),safe:safe.length}));
 const landmarkIndices={'river-quay':quaySite,'civic-court':civic,'market-cross':market},reserved=new Set([spawn,...Object.values(landmarkIndices),...civicCourtCells]),furniture=[];
 const object=id=>{const v=normalizeBinding('object',{asset:id,collision:'blocking'});let n=f.objectBindings.findIndex((x,n)=>n&&JSON.stringify(x)===JSON.stringify(v));if(n<0){if(!f.objectBindings.length)f.objectBindings.push(null);n=f.objectBindings.length;f.objectBindings.push(v);}return n;};
 const barrel=object('core:obstacle-barrel-stack'),table=object('core:obstacle-low-table'),treeObject=object('core:obstacle-broadleaf-tree');
 for(const i of cells){if(!open(f,i)||[...reserved].some(j=>manhattan(i,j)<3))continue;const parcel=parcels[plotMembership[i]-1],r=hash(i,840,s),g=material(f,i);
  if(parcel&&r<.025&&(g==='surface-wood-floor'||g==='surface-grass'||g==='surface-gravel')&&canBlock(f,i)){const id=g==='surface-grass'?treeObject:g==='surface-gravel'?barrel:table;f.objectMap[i]=id;f.objectCollisionMask[i]=1;furniture.push({index:i,asset:f.objectBindings[id].asset,parcelId:parcel.id});}
  else if(r>.95){f.decorationMap[i]=g==='surface-gravel'?decs[0]:g==='surface-polished-stone'?decs[1]:g==='surface-cobblestone'?decs[3]:decs[2];}
 }
 for(const i of reserved)f.decorationMap[i]=0;
 f.compatibility={...f.compatibility,historyContent:{schemaVersion:profile.schemaVersion,world:'W01',floor,chapter:profile.chapters[floor-1],spawnIndex:spawn,destinationIndex:civic,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices,terrainSeal:terrainFingerprint(f),sourceSha256:digest(profile.source),rawSource:sourceProof(w),rawOutputs:plainSource(outputs),citySidecar:sidecar,citySidecarHash:digest(sidecar),furniture,semantics:'G13 river ownership retained; real PL18 street axis and BSP quarters with conditional dry plots, service lanes, wet quays and open gardens; no prescribed visit order'}};
 return f.compatibility.historyContent;
}
export function verifyHistoryContent(f,profile,goal,landmarks){
 if(profile?.world==='W06')return verifyTradeContent(f,profile,goal,landmarks);
 if(profile?.world==='W05')return verifyRailContent(f,profile,goal,landmarks);
 if(profile?.world==='W04')return verifyCanalIndustry(f,profile,goal,landmarks);
 if(profile?.world==='W03')return verifyPilgrimRoad(f,profile,goal,landmarks);
 if(profile?.world==='W02')return verifyWalledFarmland(f,profile,goal,landmarks);
 const r=f.compatibility?.historyContent,sc=r?.citySidecar;
 if(!r||r.world!=='W01'||r.terrainSeal!==terrainFingerprint(f)||r.sourceSha256!==digest(profile.source)||k1FinalMapSHA(f)!==goal?.finalMapSHA||goal?.status!=='POSTWRITE_VERIFIED'||goal.spawn.y*64+goal.spawn.x!==r.spawnIndex||goal.target.y*64+goal.target.x!==r.destinationIndex)fail('city terrain/objective/source/final map seal differs');
 if(!sc||digest(sc)!==r.citySidecarHash||digest(r.rawOutputs)!==r.rawSource.outputsSha256||r.rawSource.nodeOrder.join(',')!=='bsp,centroids,delaunay,mst,paths,mask'||sc.quarters.length!==r.rawOutputs.rooms.value.items.length||sc.parcels.length>1024||sc.streetMask.length!==4096||sc.riverDistance.length!==4096)fail('city genuine PL18/river sidecar changed');
 const expectedStreet=new Uint8Array(4096);
 for(let i=0;i<4096;i++)if(r.rawOutputs.mask.value.data[i])for(const j of around(i,1))if(manhattan(i,j)<=1)expectedStreet[j]=1;
 if(sc.streetMask.some((v,i)=>v!==expectedStreet[i])||r.rawOutputs.tree.value.edges.length!==sc.quarters.length-1)fail('city street projection detached from genuine PL18');
 for(const q of sc.quarters){const raw=r.rawOutputs.rooms.value.items.find(x=>x.id===q.id);if(!raw||q.bounds.x!==raw.bounds.x-f.bounds.x||q.bounds.y!==raw.bounds.y-f.bounds.y||q.bounds.width!==raw.bounds.width||q.bounds.height!==raw.bounds.height)fail('city quarter detached from genuine BSP');}
 const d=distances(f,r.spawnIndex),biomes=new Map(),counts={};let buildingWalls=0,projectedStreet=0;
 for(let i=0;i<4096;i++){if(open(f,i)){const m=material(f,i);counts[m]=(counts[m]||0)+1;biomes.set(f.biomeMap[i],(biomes.get(f.biomeMap[i])||0)+1);if(sc.streetMask[i]&&m==='surface-cobblestone')projectedStreet++;}if(f.wallMask[i]&&['wall-stone','wall-brick','wall-wood'].includes(f.wallBindings[f.wallMaterialMap[i]]?.material))buildingWalls++;}
 for(const parcel of sc.parcels)for(const i of parcel.wallCells)if(!f.wallMask[i]||sc.streetMask[i]||sc.riverDistance[i]<7||!['wall-stone','wall-brick','wall-wood'].includes(f.wallBindings[f.wallMaterialMap[i]]?.material))fail('city physical parcel wall changed');
 for(const item of r.furniture)if(f.objectBindings[f.objectMap[item.index]]?.asset!==item.asset||!f.objectCollisionMask[item.index])fail('city actual furniture lost');
 const total=[...biomes.values()].reduce((a,b)=>a+b,0),shares=Object.fromEntries([...biomes].map(([id,n])=>[id,n/total]));
 if(buildingWalls<4||(r.rawOutputs.tree.value.edges.length>0&&projectedStreet<4)||biomes.size<3||[...biomes.values()].some(n=>n/total<.03))fail('city physical biome/quarter/street missing '+JSON.stringify({buildingWalls,projectedStreet,shares}));
 const places=profile.places.map(place=>{const i=r.landmarkIndices[place.id],g=cityGeometry(f,i,sc),record=landmarks?.landmarks?.find(x=>x.id===place.id),asset=f.objectBindings[f.objectMap[i]]?.asset;
  if(!Number.isSafeInteger(i)||!open(f,i)||d[i]<0||asset!==place.asset||!record?.reachable||place.id==='river-quay'&&(g.riverDistance>=6.5||g.quayFloor<6||g.riverWater<1)||place.id==='civic-court'&&(i!==sc.civicCenter||sc.civicCourtCells.length<25||sc.civicCourtCells.some(j=>!open(f,j)||material(f,j)!=='surface-polished-stone'))||place.id==='market-cross'&&(g.marketFloor<4||g.buildingWalls<4))fail('city required physical place missing/detached: '+place.id);return{id:place.id,nameJa:place.nameJa,index:i,distance:d[i],geometry:g,asset};});
 return {status:'POSTWRITE_VERIFIED',world:'W01',floor:r.floor,chapter:r.chapter,terrainSeal:r.terrainSeal,grounds:counts,biomeCount:biomes.size,biomeShares:shares,places,buildingWalls,projectedStreet,emptyTree:r.rawOutputs.tree.value.edges.length===0,publicCourtCells:sc.civicCourtCells.length,quarterCount:sc.quarters.length,parcelCount:sc.parcels.length,builtParcels:sc.parcels.filter(p=>p.wallCells.length).length,furnitureCount:r.furniture.length,rawSource:r.rawSource,citySidecarHash:r.citySidecarHash,sourceSha256:r.sourceSha256,finalMapSha256:goal.finalMapSHA};
}
