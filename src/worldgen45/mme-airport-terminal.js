// Airport-owned PL11 projection. G26 coast, rift and protected journey remain
// physical authority. Actual weighted-BSP leaves and width-two corridors drive
// unequal terminal wings; public, maintenance and baggage have real thresholds.
import {normalizeBinding} from '../core-visuals/bindings.js';
import {canonicalMMESerialize,mmeSha256Hex} from './mme-contract.js';
import {k1FinalMapSHA} from './mme-k1-execution.js';
import {palette,paint,hash,writable,open,biomeOwners,distances,terrainFingerprint} from './mme-nature-fields.js';
import {readMarketSource} from './mme-market-backyards.js';
const digest=v=>mmeSha256Hex(canonicalMMESerialize(v)),plain=v=>JSON.parse(JSON.stringify(v,(k,x)=>ArrayBuffer.isView(x)?Array.from(x):x)),seals=new WeakMap();
const fail=m=>{const e=Error('T09 airport: '+m);e.code='E_FACILITY_CONTENT';throw e;};
const ns=i=>[i%64?i-1:-1,i%64<63?i+1:-1,i>=64?i-64:-1,i<4032?i+64:-1].filter(j=>j>=0);
const md=(a,b)=>Math.abs(a%64-b%64)+Math.abs((a>>6)-(b>>6));
const material=(f,i)=>f.floorBindings[f.floorMaterialMap[i]]?.material;
function canBlock(f,i){const neighbors=ns(i).filter(j=>open(f,j)),q=neighbors.slice(0,1),seen=new Set(q);for(let h=0;h<q.length;h++)for(const j of ns(q[h]))if(j!==i&&Math.abs(j%64-i%64)<=2&&Math.abs((j>>6)-(i>>6))<=2&&open(f,j)&&!seen.has(j)){seen.add(j);q.push(j);}return neighbors.every(j=>seen.has(j));}
function put(f,i,asset){const desk=asset==='core:obstacle-office-desk',bench=asset==='core:obstacle-bench',cargo=/conveyor-machine|cargo-crate/.test(asset),b=normalizeBinding('object',{asset,collision:'blocking',appearance:{palette:cargo?{metal:'#7c929b',secondary:'#536c7a',panel:'#dce5e8',warning:'#d7a942'}:{body:'#7c929b',surface:'#dce5e8',trim:'#536c7a',metal:'#b9c9cc',...(bench?{fabric:'#355f78'}:{})}},...(desk?{attachments:[{slot:'surface',asset:'core:decor-monitor-screen',appearance:{hsv:{saturation:.35}}}]}:{})});let n=f.objectBindings.findIndex((v,n)=>n&&JSON.stringify(v)===JSON.stringify(b));if(n<0){if(!f.objectBindings.length)f.objectBindings.push(null);n=f.objectBindings.length;if(n>=256)fail('furniture budget');f.objectBindings.push(b);}f.objectMap[i]=n;f.objectCollisionMask[i]=1;f.decorationMap[i]=0;}
function journeyBank(f){let best=[],bestRoutes=-1,seen=new Uint8Array(4096);for(let i=0;i<4096;i++)if(open(f,i)&&!seen[i]){let q=[i];seen[i]=1;for(let n=0;n<q.length;n++)for(const j of ns(q[n]))if(open(f,j)&&!seen[j]){seen[j]=1;q.push(j);}const routes=q.filter(j=>f.protectedRouteMask[j]).length;if(routes>bestRoutes||routes===bestRoutes&&q.length>best.length){best=q;bestRoutes=routes;}}if(bestRoutes<1)fail('actual G26 journey bank missing');return best;}
export function produceAirportTerminal(f,o){
 const {profile,seed,floor}=o,w=o.typedSource,raw=w?.executed?.outputs?.map,rooms=w?.executed?.outputs?.rooms;
 if(f.bounds.width!==64||f.bounds.height!==64||![1,2,3].includes(floor)||w?.binding?.bindingId!==profile.source.bindingId||w.binding.sourceRef!==profile.source.resourceRef||w.binding.executionContract?.purpose!=='preserve-raw'||Object.keys(w.binding.scope).length||Object.keys(w.binding.patchPolicy??{}).length||w.executed.mode!=='raw'||w.executed.nodeOrder.join(',')!=='bsp,corridor')fail('actual empty-scope Raw PL11 execution required');
 const source=readMarketSource(raw,rooms);if(!source.corridorMask)fail('actual room-corridor-v2 width two required');
 const p=palette(f),publicMat=p.ground('surface-polished-stone'),serviceMat=p.ground('surface-metal-floor'),cargoMat=p.ground('surface-concrete'),belt=p.floorAsset('core:floor-conveyor-bed'),wall=p.wall('wall-concrete'),owners=biomeOwners(f,['public-concourse','service-room','baggage-handling']);
 f.wallBindings[wall]=normalizeBinding('wall',{materialSet:'yu-standard-tiles:standard-materials',material:'wall-concrete',appearance:{hsv:{saturation:0,value:1.6}}});
 const base=Uint8Array.from({length:4096},(_,i)=>Number(open(f,i))),main=journeyBank(f),mainSet=new Set(main),free=Uint8Array.from({length:4096},(_,i)=>Number(writable(f,o,i)&&base[i]&&mainSet.has(i))),owned=main.filter(i=>free[i]),readonlyFields=['floorMask','wallMask','biomeMap','objectMap','objectCollisionMask','decorationMap'],readonly=Array.from({length:4096},(_,i)=>i).filter(i=>!free[i]).map(i=>[i,...readonlyFields.map(k=>f[k][i])]);
 const finishes=[];for(let i=0;i<4096;i++)if(o.landMask[i]){if(base[i])f.floorMaterialMap[i]=publicMat;else if(f.wallMask[i])f.wallMaterialMap[i]=wall;finishes.push(i);}
 // A dark exterior water boundary keeps genuine G26 water/collision readable
 // without presenting the terminal interior as a tropical coastline.
 const waterFinishes=[];for(let n=0;n<f.wallBindings.length;n++)if(/water/.test(f.wallBindings[n]?.material??'')){const old=f.wallBindings[n];f.wallBindings[n]=normalizeBinding('wall',{...old,appearance:{hsv:{saturation:0,value:.16}}});waterFinishes.push({binding:n,material:old.material});}
 const roomAt=new Int16Array(4096).fill(-1),wings=rooms.value.items.map((r,k)=>{const b=r.bounds,cells=[];for(let y=b.y-f.bounds.y;y<b.y-f.bounds.y+b.height;y++)for(let x=b.x-f.bounds.x;x<b.x-f.bounds.x+b.width;x++)if(x>=0&&x<64&&y>=0&&y<64){const i=y*64+x;roomAt[i]=k;if(free[i])cells.push(i);}return{roomId:r.id,rawBounds:r.bounds,rawPartition:r.partition,cells,width:b.width,height:b.height,use:'public'};});
 const eligible=wings.filter(r=>r.cells.length>=12).sort((a,b)=>a.rawBounds.x-b.rawBounds.x||a.rawBounds.y-b.rawBounds.y),ordered=eligible.slice().sort((a,b)=>(a.cells.length/Math.max(a.width,a.height))-(b.cells.length/Math.max(b.width,b.height))||a.rawBounds.x-b.rawBounds.x);
 if(eligible.length<3)fail('insufficient actual BSP terminal wings');
 // Narrow long source wings tend toward maintenance; other rear wings hold
 // baggage. Public corridors remain common distributors instead of a tour.
 for(const [n,r]of ordered.entries())r.use=n%3===0?'service':n%3===1?'baggage':'public';
 const partitions=[],junctions=[];
 for(const i of owned){if(raw.value.data[i]===0&&canBlock(f,i)){paint(f,i,publicMat,wall);partitions.push(i);}else if(raw.value.data[i]===0)junctions.push(i);}
 // Transverse transfer bays cut through actual source-derived double walls.
 // The public-arrival Floor opens public-facing bays; the late support Floor
 // opens cargo-facing bays. The middle Floor retains the divided PL11 wings.
 // Neither these architectural edits nor safety apertures are claimed as Raw.
 const partitionSet=new Set(partitions),transferBays=[];
 for(const i of partitions)for(const step of [1,64]){const across=step===1?64:1,back=i-step,front=i+2*step,body=[i,i+step,i+across,i+step+across];
  if(back<0||front>=4096||!body.every(j=>partitionSet.has(j))||!open(f,back)||!open(f,front)||step===1&&Math.floor(back/64)!==Math.floor(front/64))continue;
  const a=wings[roomAt[back]]?.use??'public',b=wings[roomAt[front]]?.use??'public',eligible=floor===1?(a==='public'||b==='public'):floor===3?(a==='baggage'||b==='baggage'):false;
  if(!eligible||hash(i,1110+floor,seed)>.16||transferBays.some(t=>t.cells.some(j=>md(j,i)<5)))continue;
  for(const j of body){paint(f,j,publicMat);partitionSet.delete(j);junctions.push(j);}transferBays.push({cells:body,from:back,to:front,uses:[a,b],floor});
 }
 partitions.splice(0,partitions.length,...partitions.filter(i=>partitionSet.has(i)));
 const panel=normalizeBinding('wall',{asset:'core:wall-observation-window',appearance:{palette:{base:'#b8c9d0',secondary:'#ccdde2',line:'#738d9a',accent:'#9cb2bc'},hsv:{saturation:.5}}});let panelIndex=f.wallBindings.findIndex(v=>JSON.stringify(v)===JSON.stringify(panel));if(panelIndex<0){panelIndex=f.wallBindings.length;f.wallBindings.push(panel);}for(const i of partitions)f.wallMaterialMap[i]=panelIndex;
 const circulation={public:[],service:[],baggage:[]},roleAt=new Uint8Array(4096),furniture=[],belts=[];
 const roleId={public:1,service:2,baggage:3};
 for(const i of owned){if(!open(f,i))continue;const wing=wings[roomAt[i]],use=wing?.use??'public';roleAt[i]=roleId[use];circulation[use].push(i);f.floorMaterialMap[i]=use==='public'?publicMat:use==='service'?serviceMat:cargoMat;f.biomeMap[i]=owners[use==='public'?'public-concourse':use==='service'?'service-room':'baggage-handling'];}
 // The source wings define belt orientation and run length. This is a real
 // conveyor floor in a traversable cargo hall, with distinct machines/crates.
 for(const wing of wings.filter(r=>r.use==='baggage')){const vertical=wing.height>=wing.width,b=wing.rawBounds,center=vertical?b.x-f.bounds.x+Math.floor(b.width/2):b.y-f.bounds.y+Math.floor(b.height/2),cells=wing.cells.filter(i=>roleAt[i]===3&&(vertical?i%64:i>>6)===center&&open(f,i));for(const i of cells){f.floorMaterialMap[i]=belt;belts.push(i);}wing.beltCells=cells;}
 const thresholds=[];for(const i of owned)if(open(f,i)&&roleAt[i]===1)for(const j of ns(i))if(roleAt[j]===2||roleAt[j]===3)thresholds.push({public:i,inside:j,use:roleAt[j]===2?'service':'baggage',roomId:wings[roomAt[j]]?.roomId});
 // Actual waiting rows and check-in counters use the source wing width. A
 // narrow service wing receives work desks/lockers rather than public seats.
 const reserved=new Set(thresholds.flatMap(t=>[t.public,t.inside,...ns(t.inside)]));
 for(const wing of wings){const vertical=wing.height>=wing.width,b=wing.rawBounds;
  for(const i of wing.cells){if(!open(f,i)||reserved.has(i)||!canBlock(f,i))continue;const x=i%64-(b.x-f.bounds.x),y=(i>>6)-(b.y-f.bounds.y),along=vertical?y:x,across=vertical?x:y,pitch=floor===1?6:floor===2?4:7;
   if(along%pitch!==1||across%3!==1||hash(i,1104,seed)>(wing.use==='public'?[.62,.84,.30][floor-1]:.68))continue;
   const asset=wing.use==='public'?(hash(i,1105,seed)<.25?'core:obstacle-office-desk':'core:obstacle-bench'):wing.use==='service'?(hash(i,1105,seed)<.5?'core:obstacle-locker-bank':'core:obstacle-improvised-workbench'):(hash(i,1105,seed)<.4?'core:obstacle-conveyor-machine':'core:obstacle-cargo-crate');put(f,i,asset);furniture.push({index:i,asset,roomId:wing.roomId,use:wing.use});
  }
 }
 const safe=owned.filter(i=>open(f,i)&&ns(i).every(j=>open(f,j))),publicSafe=safe.filter(i=>roleAt[i]===1),spawnIndex=publicSafe.sort((a,b)=>(md(a,30*64+10))-(md(b,30*64+10))||a-b)[0],d=distances(f,spawnIndex),pick=(use,min=0)=>safe.filter(i=>roleAt[i]===roleId[use]&&d[i]>=min).sort((a,b)=>d[b]-d[a]||a-b)[0];
 const destinationIndex=pick('public',30),maintenance=pick('service'),baggage=pick('baggage');if([spawnIndex,destinationIndex,maintenance,baggage].some(i=>i===undefined))fail('reachable terminal places unavailable '+JSON.stringify({safe:safe.length,circulation:Object.fromEntries(Object.entries(circulation).map(([k,a])=>[k,a.length])),max:Math.max(...d)}));
 const landmarkIndices={'departure-lounge':destinationIndex,'maintenance-desk':maintenance,'baggage-transfer':baggage};for(const i of [spawnIndex,...Object.values(landmarkIndices)])f.decorationMap[i]=0;
 const r={schemaVersion:profile.schemaVersion,world:'W04',floor,chapter:profile.chapters[floor-1],spawnIndex,destinationIndex,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices,sourceSha256:digest(profile.source),terrainSeal:terrainFingerprint(f),rawSource:{pipelineId:'PL11',bindingId:w.binding.bindingId,resourceRef:w.binding.sourceRef,sourceSeed:w.sourceSeed,nodeOrder:w.executed.nodeOrder,trace:w.executed.trace,work:w.executed.budget.usage,width:source.width,outputsSha256:digest(plain(w.executed.outputs))},rawOutputs:plain(w.executed.outputs),wings,partitions,junctions,transferBays,circulation,thresholds,roleAt:Array.from(roleAt),belts,furniture,readonlyFields,readonly,finishes,waterFinishes,depth:{waitingPitch:floor===1?6:floor===2?4:7,publicSeatProbability:[.62,.84,.30][floor-1],transferUse:floor===1?'public-arrival':floor===2?'divided-terminal':'cargo-support'},authority:'Actual PL11 weighted-BSP room bounds and exact width-two corridor footprint; G26 rift/coast/K2 untouched; walls admitted only when local collision connectivity remains; physical public/service/baggage thresholds; no flight or vehicle simulation'};
 f.compatibility={...f.compatibility,facilityContent:r};seals.set(f,digest(r));return r;
}
export function verifyAirportTerminal(f,p,g,l){
 const r=f.compatibility?.facilityContent;if(!r||r.world!=='W04'||seals.get(f)!==digest(r)||r.sourceSha256!==digest(p.source)||r.terrainSeal!==terrainFingerprint(f)||g?.status!=='POSTWRITE_VERIFIED'||g.finalMapSHA!==k1FinalMapSHA(f)||g.spawn.y*64+g.spawn.x!==r.spawnIndex||g.target.y*64+g.target.x!==r.destinationIndex)fail('source/terrain/objective parent changed');
 const raw=r.rawOutputs.map,rooms=r.rawOutputs.rooms;readMarketSource(raw,rooms);if(digest(r.rawOutputs)!==r.rawSource.outputsSha256)fail('actual Raw changed');
 for(const row of r.readonly)for(let k=0;k<r.readonlyFields.length;k++)if(f[r.readonlyFields[k]][row[0]]!==row[k+1])fail('formal carrier/protected route changed');
 for(const i of r.partitions)if(!f.wallMask[i]||f.wallBindings[f.wallMaterialMap[i]]?.asset!=='core:wall-observation-window'||raw.value.data[i]!==0)fail('source-derived terminal wall lost');
 const d=distances(f,r.spawnIndex),biomes=new Map();for(let i=0;i<4096;i++)if(open(f,i)&&d[i]>=0)biomes.set(f.biomeMap[i],(biomes.get(f.biomeMap[i])||0)+1);const total=[...biomes.values()].reduce((a,b)=>a+b,0),shares=Object.fromEntries([...biomes].map(([i,n])=>[i,n/total]));
 if(biomes.size<3||[...biomes.values()].some(n=>n/total<.03)||r.partitions.length<8||r.thresholds.length<2)fail('terminal scale/real-use distribution missing '+JSON.stringify({shares,partitions:r.partitions.length,thresholds:r.thresholds.length}));
 for(const [use,cells]of Object.entries(r.circulation))for(const i of cells)if(!f.floorMask[i]||f.wallMask[i]||(!f.objectCollisionMask[i]&&d[i]<0)||r.roleAt[i]!==({public:1,service:2,baggage:3})[use])fail('physical circulation lost');
 for(const t of r.thresholds)if(!open(f,t.public)||!open(f,t.inside)||!ns(t.public).includes(t.inside)||!rooms.value.items.some(a=>a.id===t.roomId))fail('real terminal threshold lost');
 for(const bay of r.transferBays)if(bay.cells.length!==4||bay.cells.some(i=>!open(f,i)||raw.value.data[i]!==0)||!open(f,bay.from)||!open(f,bay.to))fail('actual transverse transfer bay lost');
 for(const i of r.belts)if(f.floorBindings[f.floorMaterialMap[i]]?.asset!=='core:floor-conveyor-bed')fail('actual baggage belt lost');
 for(const v of r.furniture)if(f.objectBindings[f.objectMap[v.index]]?.asset!==v.asset||!f.objectCollisionMask[v.index])fail('actual terminal furniture lost');
 const circulationReadback=readAirportCirculation(f,r);
 const places=p.places.map(a=>{const i=r.landmarkIndices[a.id];if(!open(f,i)||d[i]<0||f.objectBindings[f.objectMap[i]]?.asset!==a.asset||!l?.landmarks?.find(x=>x.id===a.id)?.reachable)fail('required terminal place missing '+a.id);return{id:a.id,index:i,distance:d[i],asset:a.asset};});
 return{status:'POSTWRITE_VERIFIED',world:'W04',floor:r.floor,chapter:r.chapter,terrainSeal:r.terrainSeal,sourceSha256:r.sourceSha256,finalMapSha256:g.finalMapSHA,places,biomeCount:biomes.size,biomeShares:shares,sourceRoomCount:r.wings.length,wingCount:r.wings.filter(a=>a.cells.length>=12).length,wingUses:r.wings.filter(a=>a.cells.length).map(a=>({roomId:a.roomId,width:a.width,height:a.height,cells:a.cells.length,use:a.use})),partitionCount:r.partitions.length,junctionCount:r.junctions.length,transferBays:r.transferBays,thresholdCount:r.thresholds.length,circulation:Object.fromEntries(Object.entries(r.circulation).map(([k,a])=>[k,a.length])),circulationReadback,beltCells:r.belts.length,furnitureCount:r.furniture.length,readonlyCells:r.readonly.length,depth:r.depth,rawSource:r.rawSource};
}
// This readback intentionally has no producer WeakMap, goal certificate or
// terrain hash. It inspects actual collision/material/objects, and can reject a
// physically erased wall, threshold or belt even with all metadata untouched.
export function readAirportCirculation(f,r){
 const d=distances(f,r.spawnIndex),routeCells=[];for(let i=0;i<4096;i++)if(f.protectedRouteMask[i]){if(!open(f,i)||d[i]<0)fail('actual G26 journey route unreachable');routeCells.push(i);}
 if(!routeCells.length)fail('missing G26 journey route');
 for(const [use,cells]of Object.entries(r.circulation)){let reachable=0;for(const i of cells){if(!f.floorMask[i]||f.wallMask[i])fail('actual use floor erased');if(!f.objectCollisionMask[i]){if(d[i]<0)fail('actual use floor unreachable');reachable++;}const m=material(f,i),asset=f.floorBindings[f.floorMaterialMap[i]]?.asset;if(use==='public'&&m!=='surface-polished-stone'||use==='service'&&m!=='surface-metal-floor'||use==='baggage'&&m!=='surface-concrete'&&asset!=='core:floor-conveyor-bed')fail('actual use finish erased');}if(reachable<12)fail('real use space too small');}
 for(const i of r.partitions)if(!f.wallMask[i]||!f.wallBindings[f.wallMaterialMap[i]]?.asset?.includes('observation-window'))fail('actual separating wall erased');
 for(const t of r.thresholds)if(!open(f,t.public)||!open(f,t.inside)||d[t.public]<0||d[t.inside]<0||!ns(t.public).includes(t.inside))fail('actual use threshold blocked');
 for(const i of r.belts)if(f.floorBindings[f.floorMaterialMap[i]]?.asset!=='core:floor-conveyor-bed')fail('real conveyor floor erased');
 const separators=[],types=new Set();for(const i of r.partitions)for(const step of [1,64]){const from=i-step;if(from<0||!open(f,from)||!r.roleAt[from])continue;let to=i,span=[];while(to<4096&&f.wallMask[to]&&span.length<4){span.push(to);to+=step;}if(to>=4096||!span.length||!open(f,to)||!r.roleAt[to]||r.roleAt[from]===r.roleAt[to]||step===1&&Math.floor(from/64)!==Math.floor(to/64))continue;const type=[r.roleAt[from],r.roleAt[to]].sort().join('-');if(types.has(type))continue;const detour=distances(f,from)[to];if(detour<=span.length+1)continue;types.add(type);separators.push({from,to,wallCells:span,uses:[r.roleAt[from],r.roleAt[to]],directBlocked:true,actualWalkingDistance:detour});}
 if(!types.has('1-2')||!types.has('1-3'))fail('public/service/baggage are not physically separated '+JSON.stringify({types:[...types]}));
 return{status:'LIVE_COLLISION_READBACK',protectedJourneyCells:routeCells.length,allProtectedJourneyReachable:true,separators,thresholds:r.thresholds.length,conveyorFloorCells:r.belts.length};
}
