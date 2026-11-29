// G20 glacier fractures remain Geography-owned. Actual baked PL39 eroded
// uplands surround lee-side snow pockets; no water filling or route carving.
import {hash,field,palette,writable,paint,open,distances,selectJourney,terrainFingerprint,biomeOwners,sites,oval} from './mme-nature-fields.js';
import {normalizeBinding} from '../core-visuals/bindings.js';
import {k1FinalMapSHA} from './mme-k1-execution.js';
import {snowDigest,selectSnowSource} from './mme-weather-snow-source.js';
const fail=m=>{const e=Error(`T15 glacier lee: ${m}`);e.code='E_WEATHER_CONTENT';throw e;};
const proofs=new WeakMap();
const adj=i=>[i%64?i-1:-1,i%64<63?i+1:-1,i>=64?i-64:-1,i<4032?i+64:-1].filter(j=>j>=0);
const around=(i,r)=>{const a=[];for(let y=Math.max(0,(i>>6)-r);y<=Math.min(63,(i>>6)+r);y++)for(let x=Math.max(0,i%64-r);x<=Math.min(63,i%64+r);x++)a.push(y*64+x);return a;};
const snapshot=(f,i)=>[f.floorMask[i],f.wallMask[i],f.objectCollisionMask[i],f.floorMaterialMap[i],f.wallMaterialMap[i],f.biomeMap[i]];
const mat=(f,i)=>f.wallMask[i]?f.wallBindings[f.wallMaterialMap[i]]?.material:f.floorBindings[f.floorMaterialMap[i]]?.material;
function canBlock(f,i){const ns=adj(i).filter(j=>open(f,j)),domain=new Set(around(i,2)),q=ns.slice(0,1),seen=new Set(q);for(let h=0;h<q.length;h++)for(const j of adj(q[h]))if(j!==i&&domain.has(j)&&open(f,j)&&!seen.has(j)){seen.add(j);q.push(j);}return ns.every(j=>seen.has(j));}
function object(f,id){const binding=normalizeBinding('object',{asset:id,collision:'blocking'});if(!f.objectBindings.length)f.objectBindings.push(null);let n=f.objectBindings.findIndex((b,i)=>i&&JSON.stringify(b)===JSON.stringify(binding));if(n<0){n=f.objectBindings.length;f.objectBindings.push(binding);}return n;}
function fields(view,bounds){const rows=Object.entries(view.fieldSnapshots??{}).map(([id,t])=>({id,v:t.value??t}));return Object.fromEntries(['elevation','moisture','temperature'].map(kind=>{const row=rows.find(r=>r.v.fieldKind===kind),v=row?.v,b=v?.bounds??bounds;if(!v?.data)fail(`actual G20 ${kind} Field absent`);const data=Array.from({length:4096},(_,i)=>{const x=bounds.x+i%64-b.x,y=bounds.y+(i>>6)-b.y;if(x<0||y<0||x>=b.width||y>=b.height)fail('Geography crop differs');return Number(v.data[y*b.width+x]);});return[kind,{id:row.id,data,sha256:snowDigest(data)}];}));}
export function produceSnow(f,o){
 const{profile,seed,floor,view}=o;if(f.bounds.width!==64||f.bounds.height!==64||![1,2,3].includes(floor)||o.typedSource)fail('finite G20 / build-time source required');
 const source=selectSnowSource(profile.source,seed),thermal=source.thermal.value.data,mask=source.mask.value.data,geo=fields(view,f.bounds);
 const upstream=Array.from({length:4096},(_,i)=>i).filter(i=>!o.landMask[i]||o.semanticMask[i]||f.protectedRouteMask[i]).map(i=>[i,...snapshot(f,i)]);
 if(upstream.some(([i])=>!o.landMask[i]&&open(f,i)))fail('upstream repair invented land across glacier fracture');
 const cells=Array.from({length:4096},(_,i)=>i).filter(i=>writable(f,o,i));if(cells.length<180)fail('insufficient actual glacier land');
 const p=palette(f),snow=p.ground('surface-snow'),ice=p.ground('surface-ice'),gravel=p.ground('surface-gravel'),frozen=p.wall('wall-ice'),crystal=p.decor('ice-crystals'),pebbles=p.decor('pebble-cluster');
 const owners=biomeOwners(f,['cold-shelter','wind-polished-ice','moraine-shelf']),wind=hash(seed,15,4004)<.5?1:-1;
 const upwind=i=>(i>>6)*64+Math.max(0,Math.min(63,i%64-wind*4));
 const lee=i=>(thermal[upwind(i)]-thermal[i])*1.8+(geo.elevation.data[upwind(i)]-geo.elevation.data[i])*.6+geo.moisture.data[i]*.12;
 // Relief is produced before habitats. Snow shelter is classified from
 // the real admitted ice walls, rather than an unrelated prior ranking.
 for(const i of cells)paint(f,i,ice);
 // Keep the real glacier plates' spatial capacity while admitting optional
 // relief. The official thresholds remain derived from the original formal
 // topology by the Host, never from these added walls.
 const labels=new Int16Array(4096).fill(-1),components=[];
 for(let i=0;i<4096;i++)if(open(f,i)&&labels[i]<0){const cells=[i],id=components.length;labels[i]=id;for(let h=0;h<cells.length;h++)for(const j of adj(cells[h]))if(open(f,j)&&labels[j]<0){labels[j]=id;cells.push(j);}components.push(cells);}
 const primaryId=components.reduce((a,c,i)=>c.length>components[a].length?i:a,0),primary=components[primaryId],initialTotal=components.reduce((n,c)=>n+c.length,0),initialPrimary=primary.length,formal=o.sourceAdmissionQuality;
 if(!formal||!Number.isFinite(formal.minimumLargestRegionRatio))fail('original formal quality limits required for ice admission');
 const capacityRatio=Math.max(initialPrimary/initialTotal,formal.minimumLargestRegionRatio),remaining=components.map(c=>c.length);let remainingTotal=initialTotal,capacitySkips=0;
 const extreme=score=>primary.reduce((a,i)=>score(i)>score(a)?i:a,primary[0]),far=start=>{const d=distances(f,start);return extreme(i=>d[i]);},endA=far(primary[0]),endB=far(endA),spatial=new Set([endA,endB,extreme(i=>i%64),extreme(i=>-i%64),extreme(i=>i>>6),extreme(i=>-(i>>6))]);
 const admit=i=>{const id=labels[i];if(id<0||remainingTotal<=246)return false;if(id===primaryId){const after=remaining[id]-1,other=Math.max(...remaining.filter((_,k)=>k!==primaryId),0);if(spatial.has(i)||after<246||after<=other||after/(remainingTotal-1)<capacityRatio){capacitySkips++;return false;}}return true;};
 const debit=i=>{remaining[labels[i]]--;remainingTotal--;};
 // Chosen portions of PL39 1=eroded upland become impassable ice. Depth concentrates
 // increasing portions of the actual highland, without closing local loops.
 const depthExposureWeight=[.05,.24,.72][floor-1],upland=cells.filter(i=>mask[i]).sort((a,b)=>(thermal[b]-lee(b)*depthExposureWeight)-(thermal[a]-lee(a)*depthExposureWeight)||a-b),iceRibs=[],limit=Math.floor(cells.length*[.075,.155,.245][floor-1]);
 for(let pass=0;pass<3&&iceRibs.length<limit;pass++)for(const i of upland){if(iceRibs.length>=limit)break;if(open(f,i)&&admit(i)&&canBlock(f,i)){paint(f,i,ice,frozen);iceRibs.push(i);debit(i);}}
 const windBreak=i=>{for(let n=2;n<=7;n++){const x=i%64-wind*n;if(x<0||x>=64)break;const j=(i>>6)*64+x;if(f.wallMask[j]&&!/water|ocean|river/.test(mat(f,j)??''))return j;}return undefined;};
 const walkable=cells.filter(i=>open(f,i)),cold=new Set(walkable.slice().sort((a,b)=>(Number(windBreak(b)!==undefined)*2+lee(b)-thermal[b]*.4)-(Number(windBreak(a)!==undefined)*2+lee(a)-thermal[a]*.4)||a-b).slice(0,Math.floor(walkable.length*[.28,.40,.51][floor-1])));
 const moraine=new Set(walkable.filter(i=>!cold.has(i)).sort((a,b)=>(geo.elevation.data[b]-geo.moisture.data[b]*.6+field(b%64,b>>6,seed^0x9404,12)*.2)-(geo.elevation.data[a]-geo.moisture.data[a]*.6+field(a%64,a>>6,seed^0x9404,12)*.2)||a-b).slice(0,Math.floor(walkable.length*[.32,.26,.19][floor-1])));
 for(const i of walkable){const kind=cold.has(i)?'cold-shelter':moraine.has(i)?'moraine-shelf':'wind-polished-ice';f.floorMaterialMap[i]=kind==='cold-shelter'?snow:kind==='moraine-shelf'?gravel:ice;f.decorationMap[i]=hash(i,42,seed)<.025?(kind==='moraine-shelf'?pebbles:crystal):0;f.biomeMap[i]=owners[kind];}
 // Wind-aligned scallops can merge or be absent. They are material hollows,
 // not promises of a fixed site count or a hidden carved route.
 const hollows=[];
 for(const site of sites(seed^0x1540,['lee-scallop'],17)){
  const center=Math.round(site.y)*64+Math.round(site.x);if(!cold.has(center)||!open(f,center)||mask[center]||lee(center)<-.03||windBreak(center)===undefined)continue;
  const shape={...site,angle:wind===1?0:Math.PI,rx:site.rx*1.25,ry:site.ry*.55},inside=around(center,10).filter(i=>writable(f,o,i)&&open(f,i)&&!mask[i]&&oval(i%64,i>>6,shape)<1&&lee(i)>-.05);
  if(inside.length<5)continue;for(const i of inside){f.floorMaterialMap[i]=snow;f.biomeMap[i]=owners['cold-shelter'];f.decorationMap[i]=0;}hollows.push({...shape,center,cells:inside});
 }
 const erratics=[],boulder=object(f,'core:obstacle-glacier-boulder');
 for(const i of cells)if(open(f,i)&&mask[i]&&!cold.has(i)&&hash(i,913,seed)<.008&&admit(i)&&canBlock(f,i)){f.objectMap[i]=boulder;f.objectCollisionMask[i]=1;f.decorationMap[i]=0;erratics.push(i);debit(i);}
 // Pick the shelter first, then a genuinely distant entry in its actual
 // connected space. The previous independent endpoint choice could place
 // every physical shelter within40cells even though a valid pair existed.
 const initial=selectJourney(f,o,()=>0,0),first=distances(f,initial.spawnIndex),safe=cells.filter(i=>open(f,i)&&adj(i).every(j=>open(f,j))),safeSet=new Set(safe);
 const benches=safe.filter(i=>windBreak(i)!==undefined).sort((a,b)=>(Number(first[b]>=0)*4+Number(cold.has(b))*.5+lee(b)+hash(b,42,seed)*.1)-(Number(first[a]>=0)*4+Number(cold.has(a))*.5+lee(a)+hash(a,42,seed)*.1)||a-b);
 let destinationIndex,spawnIndex;
 for(const bench of benches){const d=distances(f,bench),counts=new Map();let connected=0,entry;for(let i=0;i<4096;i++)if(d[i]>=0){connected++;counts.set(f.biomeMap[i],(counts.get(f.biomeMap[i])??0)+1);if(safeSet.has(i)&&d[i]>=40&&(entry===undefined||d[i]>d[entry]))entry=i;}if(entry!==undefined&&[...counts.values()].filter(n=>n/connected>=.03).length>=3){destinationIndex=bench;spawnIndex=entry;break;}}
 if(destinationIndex===undefined||iceRibs.length<8)fail('no genuine distant sheltered bench/entry pair with three habitats '+JSON.stringify({iceRibs:iceRibs.length,safe:safe.length,physicalBenchCandidates:benches.length}));
 f.floorMaterialMap[destinationIndex]=snow;f.biomeMap[destinationIndex]=owners['cold-shelter'];f.decorationMap[destinationIndex]=0;f.decorationMap[spawnIndex]=0;
 const leeBreakIndex=windBreak(destinationIndex),reliefAdmission={initialOpenCells:initialTotal,initialPrimaryCells:initialPrimary,initialPrimaryRatio:initialPrimary/initialTotal,formalLimits:formal,minimumRetainedPrimaryRatio:capacityRatio,primaryId,remainingComponentCells:remaining,remainingOpenCells:remainingTotal,retainedPrimaryCells:remaining[primaryId],retainedPrimaryRatio:remaining[primaryId]/remainingTotal,spatialAnchors:[...spatial],diameterEndpoints:[endA,endB],capacitySkips,maximumCandidatePasses:3,depthExposureWeight};
 const geography=Object.fromEntries(Object.entries(geo).map(([k,v])=>[k,{id:v.id,sha256:v.sha256}]));
 const rawSource={pipelineId:'PL39',execution:'build-time',runtimeExecution:false,admittedFormat:'pl39-snow-fields-v1',poolId:source.poolId,poolSha256:source.poolSha256,templateId:source.id,templateIndex:source.index,sourceSeed:source.seed,consumerSeed:seed,sourceGeneration:source.receipt.sourceGeneration,rawBounds:source.receipt.bounds,outputHash:source.receipt.originalMaskSha256,thermalSha256:source.receipt.thermalSha256,rawOutputsSha256:source.receipt.rawSha256,nodeOrder:source.receipt.nodeOrder,trace:source.receipt.trace,work:source.receipt.budget.usage,limits:source.receipt.budget.limits};
 const r={schemaVersion:profile.schemaVersion,world:'W04',floor,chapter:profile.chapters[floor-1],spawnIndex,destinationIndex,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices:{[profile.destinationLandmarkId]:destinationIndex},sourceSha256:snowDigest(profile.source),terrainSeal:terrainFingerprint(f),rawSource,geography,upstreamWitness:upstream,reliefAdmission,leeBreakIndex,iceRibs,hollows,erratics,wind,semantics:'canonical G20 Glacier and Crevasses; actual PL39 midpoint/thermal16 source uplands enclose lee snow pockets; major water fractures and short K1 crevasses/bridges unmodified; no fixed itinerary'};
 const freeze=v=>{if(v&&typeof v==='object'){for(const x of Object.values(v))freeze(x);Object.freeze(v);}return v;};freeze(r.hollows);
 proofs.set(view,{seed,floor,rawSource:structuredClone(rawSource),geography:structuredClone(geography),upstream:structuredClone(upstream),iceRibs:iceRibs.slice(),hollows:structuredClone(hollows),erratics:erratics.slice(),wind,leeBreakIndex,destinationIndex,spawnIndex,reliefAdmission:structuredClone(reliefAdmission)});
 f.compatibility={...f.compatibility,weatherContent:r};return r;
}
export function verifySnow(f,p,g,l,view,expectedFloor){
 const r=f.compatibility?.weatherContent,w=proofs.get(view);if(!r||!w||r.world!=='W04'||r.floor!==expectedFloor||w.floor!==expectedFloor||r.chapter!==p.chapters[expectedFloor-1]||r.sourceSha256!==snowDigest(p.source)||r.terrainSeal!==terrainFingerprint(f))fail('actual producer/view/Floor/source seal missing');
 const source=selectSnowSource(p.source,w.seed);
 if(snowDigest(r.rawSource)!==snowDigest(w.rawSource)||r.rawSource.templateIndex!==source.index||r.rawSource.sourceSeed!==source.seed||r.rawSource.consumerSeed!==w.seed||r.rawSource.runtimeExecution!==false)fail('actual build source selection/readout differs');
 if(snowDigest(r.geography)!==snowDigest(w.geography)||snowDigest(r.upstreamWitness)!==snowDigest(w.upstream)||r.upstreamWitness.some(([i,...s])=>JSON.stringify(snapshot(f,i))!==JSON.stringify(s)))fail('actual G20 fractures/crevasses/bridges/Field authority changed');
 if(snowDigest(r.iceRibs)!==snowDigest(w.iceRibs)||r.iceRibs.some(i=>source.mask.value.data[i]!==1||!f.wallMask[i]||mat(f,i)!=='wall-ice'))fail('actual eroded ice upland erased');
 if(snowDigest(r.hollows)!==snowDigest(w.hollows)||r.hollows.some(h=>h.cells.some(i=>!open(f,i)||mat(f,i)!=='surface-snow')))fail('actual lee snow hollow erased');
 if(snowDigest(r.erratics)!==snowDigest(w.erratics)||r.erratics.some(i=>source.mask.value.data[i]!==1||f.objectBindings[f.objectMap[i]]?.asset!=='core:obstacle-glacier-boulder'||f.objectCollisionMask[i]!==1)||r.wind!==w.wind)fail('actual source-high erratic/wind changed');
 if(snowDigest(r.reliefAdmission)!==snowDigest(w.reliefAdmission)||r.reliefAdmission.spatialAnchors.some(i=>!open(f,i)))fail('actual macro ice-plate capacity / anchors changed');
 if(r.leeBreakIndex!==w.leeBreakIndex||r.destinationIndex!==w.destinationIndex||r.spawnIndex!==w.spawnIndex||!f.wallMask[r.leeBreakIndex]||/water|ocean|river/.test(mat(f,r.leeBreakIndex)??'')||Math.floor(r.leeBreakIndex/64)!==Math.floor(r.destinationIndex/64)||(r.destinationIndex%64-r.leeBreakIndex%64)*r.wind<2||(r.destinationIndex%64-r.leeBreakIndex%64)*r.wind>7)fail('actual upwind ice windbreak / lee bench relation changed');
 const record=l?.landmarks?.find(x=>x.id===p.destinationLandmarkId),d=distances(f,r.spawnIndex),counts=new Map();let reachable=0,allOpen=0;for(let i=0;i<4096;i++)if(open(f,i)){allOpen++;if(d[i]>=0){reachable++;counts.set(f.biomeMap[i],(counts.get(f.biomeMap[i])??0)+1);}}
 const primaryDistances=distances(f,r.reliefAdmission.spatialAnchors[0]),actualPrimaryCells=Array.from(primaryDistances).filter(n=>n>=0).length;if(allOpen!==r.reliefAdmission.remainingOpenCells||actualPrimaryCells!==r.reliefAdmission.retainedPrimaryCells||actualPrimaryCells/allOpen<r.reliefAdmission.minimumRetainedPrimaryRatio)fail('actual final ice-plate capacity differs from admitted terrain');
 if(g?.status!=='POSTWRITE_VERIFIED'||g.finalMapSHA!==k1FinalMapSHA(f)||g.spawn.y*64+g.spawn.x!==r.spawnIndex||g.target.y*64+g.target.x!==r.destinationIndex||d[r.destinationIndex]<40||!record?.reachable||f.objectBindings[f.objectMap[r.destinationIndex]]?.asset!==p.landmarkAsset||[...counts.values()].filter(n=>n/reachable>=.03).length<3)fail('actual bench goal / three reachable habitats missing');
 return{status:'POSTWRITE_VERIFIED',world:'W04',floor:r.floor,chapter:r.chapter,terrainSeal:r.terrainSeal,sourceSha256:r.sourceSha256,rawSource:r.rawSource,geography:r.geography,reliefAdmission:r.reliefAdmission,leeBreakIndex:r.leeBreakIndex,iceRibCells:r.iceRibs.length,optionalHollowCount:r.hollows.length,hollowCells:new Set(r.hollows.flatMap(h=>h.cells)).size,erratics:r.erratics.length,wind:r.wind,upstreamWitnessCells:r.upstreamWitness.length,openCells:allOpen,reachableCells:reachable,biomeCount:counts.size,biomeShares:Object.fromEntries([...counts].map(([id,n])=>[id,n/reachable])),places:[{id:p.destinationLandmarkId,nameJa:p.places[0].nameJa,index:r.destinationIndex,distance:d[r.destinationIndex],asset:p.landmarkAsset}],finalMapSha256:g.finalMapSHA};
}
