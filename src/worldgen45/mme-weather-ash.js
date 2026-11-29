// Ash on a real G05 volcanic island arc. PL23 is an authenticated baked Field,
// never a runtime thermal job. Optional cultivation follows the eroded contours.
import {hash,field,palette,writable,paint,open,distances,selectJourney,terrainFingerprint,biomeOwners,sites,oval} from './mme-nature-fields.js';
import {normalizeBinding} from '../core-visuals/bindings.js';
import {k1FinalMapSHA} from './mme-k1-execution.js';
import {ashDigest,selectAshSource} from './mme-weather-ash-source.js';
const fail=m=>{const e=Error(`T15 ash foothills: ${m}`);e.code='E_WEATHER_CONTENT';throw e;};
const proofs=new WeakMap();
const adj=i=>[i%64?i-1:-1,i%64<63?i+1:-1,i>=64?i-64:-1,i<4032?i+64:-1].filter(j=>j>=0);
const around=(i,r)=>{const a=[];for(let y=Math.max(0,(i>>6)-r);y<=Math.min(63,(i>>6)+r);y++)for(let x=Math.max(0,i%64-r);x<=Math.min(63,i%64+r);x++)a.push(y*64+x);return a;};
const snapshot=(f,i)=>[f.floorMask[i],f.wallMask[i],f.objectCollisionMask[i],f.floorMaterialMap[i],f.wallMaterialMap[i],f.biomeMap[i]];
const mat=(f,i)=>f.wallMask[i]?f.wallBindings[f.wallMaterialMap[i]]?.material:f.floorBindings[f.floorMaterialMap[i]]?.material;
function canBlock(f,i){const ns=adj(i).filter(j=>open(f,j)),domain=new Set(around(i,2)),q=ns.slice(0,1),seen=new Set(q);for(let h=0;h<q.length;h++)for(const j of adj(q[h]))if(j!==i&&domain.has(j)&&open(f,j)&&!seen.has(j)){seen.add(j);q.push(j);}return ns.every(j=>seen.has(j));}
function object(f,id){const binding=normalizeBinding('object',{asset:id,collision:'blocking'});if(!f.objectBindings.length)f.objectBindings.push(null);let n=f.objectBindings.findIndex((b,i)=>i&&JSON.stringify(b)===JSON.stringify(binding));if(n<0){n=f.objectBindings.length;f.objectBindings.push(binding);}return n;}
function fields(view,bounds){
 const rows=Object.entries(view.fieldSnapshots??{}).map(([id,t])=>({id,v:t.value??t}));
 return Object.fromEntries(['elevation','moisture','geology'].map(kind=>{
  const row=rows.find(r=>r.v.fieldKind===kind),v=row?.v,b=v?.bounds??bounds;if(!v?.data)fail(`actual G05 ${kind} Field absent`);
  const data=Array.from({length:4096},(_,i)=>{const x=bounds.x+i%64-b.x,y=bounds.y+(i>>6)-b.y;if(x<0||y<0||x>=b.width||y>=b.height)fail('actual Geography crop differs');return Number(v.data[y*b.width+x]);});
  return[kind,{id:row.id,data,sha256:ashDigest(data)}];
 }));
}
export function produceAsh(f,o){
 const{profile,seed,floor,view}=o;
 if(f.bounds.width!==64||f.bounds.height!==64||![1,2,3].includes(floor)||o.typedSource)fail('finite G05 / sealed build-time source contract differs');
 const source=selectAshSource(profile.source,seed),thermal=source.thermal.value.data,mask=source.mask.value.data,geo=fields(view,f.bounds);
 const upstream=Array.from({length:4096},(_,i)=>i).filter(i=>!o.landMask[i]||o.semanticMask[i]||f.protectedRouteMask[i]).map(i=>[i,...snapshot(f,i)]);
 if(upstream.some(([i])=>!o.landMask[i]&&open(f,i)))fail('upstream repair must not invent land across G05 sea');
 const cells=Array.from({length:4096},(_,i)=>i).filter(i=>writable(f,o,i));if(cells.length<180)fail('actual arc has insufficient unreserved foothill');
 const p=palette(f),ash=p.ground('surface-ash'),rock=p.ground('surface-rough-rock'),soil=p.ground('surface-dirt'),farm=p.ground('surface-farmland'),grass=p.ground('surface-grass');
 const basalt=p.wall('wall-volcanic'),tuff=p.wall('surface-ash-as-wall'),stone=p.wall('wall-stone'),crop=p.decor('crop-shoots'),pebbles=p.decor('pebble-cluster'),ashes=p.decor('ash-pile'),tuft=p.decor('grass-tuft');
 const owners=biomeOwners(f,['ash-apron','scoria-rib','buried-fallow']),wind=hash(seed,15,3003)<.5?1:-1;
 const upwind=i=>(i>>6)*64+Math.max(0,Math.min(63,i%64-wind*5));
 const slope=i=>Math.abs(thermal[Math.min(4095,i+1)]-thermal[Math.max(0,i-1)])+Math.abs(thermal[Math.min(4095,i+64)]-thermal[Math.max(0,i-64)]);
 const ashScore=i=>(1-thermal[i])*.5+(1-geo.elevation.data[i])*.22+(geo.elevation.data[upwind(i)]-geo.elevation.data[i])*.8+field(i%64,i>>6,seed^0x1503,17)*.23;
 const exposed=new Set(cells.slice().sort((a,b)=>(thermal[b]+geo.geology.data[b]*.2+slope(b))-(thermal[a]+geo.geology.data[a]*.2+slope(a))||a-b).slice(0,Math.floor(cells.length*.30)));
 const fallow=new Set(cells.filter(i=>!exposed.has(i)).sort((a,b)=>(geo.moisture.data[b]-.65*ashScore(b)-slope(b))-(geo.moisture.data[a]-.65*ashScore(a)-slope(a))||a-b).slice(0,Math.floor(cells.length*.31)));
 for(const i of cells){const kind=exposed.has(i)?'scoria-rib':fallow.has(i)?'buried-fallow':'ash-apron';paint(f,i,kind==='scoria-rib'?rock:kind==='buried-fallow'?soil:ash,0,hash(i,152,seed)<.04?kind==='scoria-rib'?pebbles:kind==='buried-fallow'?tuft:ashes:0);f.biomeMap[i]=owners[kind];}
 // Sparse hard remnants are invariant across Depth. Wind-loaded lowlands form
 // actual tuff banks as ash thickens; each admission preserves connectivity.
 const basaltIndices=[],bankIndices=[];
 const high=cells.filter(i=>mask[i]).sort((a,b)=>thermal[b]-thermal[a]||a-b),highLimit=Math.floor(cells.length*.055);
 for(const i of high){if(basaltIndices.length>=highLimit)break;if(canBlock(f,i)){paint(f,i,rock,basalt);basaltIndices.push(i);}}
 const low=cells.filter(i=>!mask[i]&&open(f,i)).sort((a,b)=>ashScore(b)-ashScore(a)||a-b),bankLimit=Math.floor(cells.length*[.025,.09,.18][floor-1]);
 for(const i of low){if(bankIndices.length>=bankLimit)break;if(canBlock(f,i)){paint(f,i,ash,tuff);bankIndices.push(i);}}
 // Contour-aligned plots are conditional historical traces, not mandatory
 // rectangular rooms. Thick ash erases crops and leaves interrupted stone lips.
 const plots=[],plotCells=new Set(),plotWalls=[],stumps=[],stump=object(f,'core:obstacle-giant-stump');
 for(const site of sites(seed^0x5321,['old-contour-plot'],19)){
  const center=Math.round(site.y)*64+Math.round(site.x);if(!writable(f,o,center)||!open(f,center)||!fallow.has(center)||ashScore(center)>.70-(floor-1)*.075||slope(center)>.14)continue;
  const dx=thermal[Math.min(4095,center+1)]-thermal[Math.max(0,center-1)],dy=thermal[Math.min(4095,center+64)]-thermal[Math.max(0,center-64)],angle=Math.atan2(dy,dx)+Math.PI/2;
  const shape={...site,angle,rx:site.rx*.85,ry:site.ry*.55},inside=around(center,9).filter(i=>writable(f,o,i)&&open(f,i)&&oval(i%64,i>>6,shape)<1&&ashScore(i)<.78-(floor-1)*.10);
  if(inside.length<7)continue;const rows=[],walls=[];
  for(const i of inside){const x=i%64-site.x,y=(i>>6)-site.y,row=Math.floor(-x*Math.sin(angle)+y*Math.cos(angle));plotCells.add(i);f.floorMaterialMap[i]=farm;f.biomeMap[i]=owners['buried-fallow'];f.decorationMap[i]=Math.abs(row)%3===0&&hash(i,331,seed)<.6-(floor-1)*.17?crop:0;rows.push([i,row]);
   if(oval(i%64,i>>6,shape)>.60&&hash(i,557,seed)<.12&&canBlock(f,i)){paint(f,i,soil,stone);walls.push(i);plotWalls.push(i);}
  }
  for(const i of inside)if(open(f,i)&&hash(i,753,seed)<.012&&canBlock(f,i)){f.objectMap[i]=stump;f.objectCollisionMask[i]=1;stumps.push(i);}
  plots.push({center,...shape,cells:inside,rows,wallCells:walls});
 }
 // The 1-cell solid well and its adjacent passable drawing platform are two
 // real objects. The existing Host certifies the platform as the approach.
 const initial=selectJourney(f,o,()=>0,0),first=distances(f,initial.spawnIndex),safe=cells.filter(i=>open(f,i)&&adj(i).every(j=>open(f,j))),spawnIndex=safe.slice().sort((a,b)=>first[b]-first[a]||a-b)[0];
 if(spawnIndex===undefined)fail('no actual safe entry');const d=distances(f,spawnIndex);
 const wells=safe.filter(i=>d[i]>=42&&canBlock(f,i)).sort((a,b)=>(Math.min(d[b],100)*.03+(plotCells.has(b)?2:0)+geo.moisture.data[b]-ashScore(b))-(Math.min(d[a],100)*.03+(plotCells.has(a)?2:0)+geo.moisture.data[a]-ashScore(a))||a-b);
 let wellIndex,destinationIndex;
 for(const i of wells){const lip=adj(i).filter(j=>open(f,j)&&writable(f,o,j)&&d[j]>=40&&!f.objectMap[j]).sort((a,b)=>d[b]-d[a]||a-b)[0];if(lip!==undefined){wellIndex=i;destinationIndex=lip;break;}}
 if(wellIndex===undefined||basaltIndices.length<5)fail('no meaningful actual well approach/eroded highland');
 f.objectMap[wellIndex]=object(f,'core:obstacle-well');f.objectCollisionMask[wellIndex]=1;f.decorationMap[wellIndex]=0;f.decorationMap[destinationIndex]=0;f.decorationMap[spawnIndex]=0;
 const geography=Object.fromEntries(Object.entries(geo).map(([k,v])=>[k,{id:v.id,sha256:v.sha256}]));
 const rawSource={pipelineId:'PL23',execution:'build-time',runtimeExecution:false,admittedFormat:'pl23-ash-fields-v1',poolId:source.poolId,poolSha256:source.poolSha256,templateId:source.id,templateIndex:source.index,sourceSeed:source.seed,consumerSeed:seed,sourceGeneration:source.receipt.sourceGeneration,rawBounds:source.receipt.bounds,outputHash:source.receipt.originalMaskSha256,thermalSha256:source.receipt.thermalSha256,rawOutputsSha256:source.receipt.rawSha256,nodeOrder:source.receipt.nodeOrder,trace:source.receipt.trace,work:source.receipt.budget.usage,limits:source.receipt.budget.limits};
 const r={schemaVersion:profile.schemaVersion,world:'W03',floor,chapter:profile.chapters[floor-1],spawnIndex,destinationIndex,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices:{[profile.destinationLandmarkId]:destinationIndex},sourceSha256:ashDigest(profile.source),terrainSeal:terrainFingerprint(f),rawSource,geography,upstreamWitness:upstream,basaltIndices,bankIndices,plots,plotWalls,stumps,wind,well:{index:wellIndex,asset:'core:obstacle-well',collision:1,approachIndex:destinationIndex,approachAsset:profile.landmarkAsset},semantics:'formal128G05 island arc / actualHost intent126 / gameplaycrop64; baked authenticPL23 eroded highs; wind-loaded ash banks interrupt conditional contour cultivation; a solid well and passable drawing platform'};
 const freeze=v=>{if(v&&typeof v==='object'){for(const x of Object.values(v))freeze(x);Object.freeze(v);}return v;};freeze(r.plots);
 proofs.set(view,{seed,floor,rawSource:structuredClone(rawSource),geography:structuredClone(geography),upstream:structuredClone(upstream),basaltIndices:basaltIndices.slice(),bankIndices:bankIndices.slice(),plotWalls:plotWalls.slice(),plots:structuredClone(r.plots),stumps:stumps.slice(),well:structuredClone(r.well),sourceMask:mask.slice()});
 f.compatibility={...f.compatibility,weatherContent:r};return r;
}
export function verifyAsh(f,p,g,l,view,expectedFloor){
 const r=f.compatibility?.weatherContent,w=proofs.get(view);if(!r||!w||r.world!=='W03'||r.floor!==expectedFloor||w.floor!==expectedFloor||r.chapter!==p.chapters[expectedFloor-1]||r.sourceSha256!==ashDigest(p.source)||r.terrainSeal!==terrainFingerprint(f))fail('actual producer/view/Floor/source seal missing');
 const source=selectAshSource(p.source,w.seed);
 if(ashDigest(r.rawSource)!==ashDigest(w.rawSource)||r.rawSource.templateIndex!==source.index||r.rawSource.sourceSeed!==source.seed||r.rawSource.consumerSeed!==w.seed||r.rawSource.outputHash!==source.receipt.originalMaskSha256||r.rawSource.thermalSha256!==source.receipt.thermalSha256||r.rawSource.runtimeExecution!==false)fail('actual sealed Raw selection/seed/readout differs');
 if(ashDigest(r.geography)!==ashDigest(w.geography)||ashDigest(r.upstreamWitness)!==ashDigest(w.upstream)||r.upstreamWitness.some(([i,...s])=>JSON.stringify(snapshot(f,i))!==JSON.stringify(s)))fail('actual G05 sea/neck/Field authority changed');
 for(const[key,material,value]of[['basaltIndices','wall-volcanic',1],['bankIndices','surface-ash-as-wall',0]])if(ashDigest(r[key])!==ashDigest(w[key])||r[key].some(i=>source.mask.value.data[i]!==value||!f.wallMask[i]||mat(f,i)!==material))fail('actual source highland/ash bank erased');
 if(ashDigest(r.plotWalls)!==ashDigest(w.plotWalls)||r.plotWalls.some(i=>!f.wallMask[i]||mat(f,i)!=='wall-stone'))fail('actual cultivation lip erased');
 if(ashDigest(r.plots)!==ashDigest(w.plots)||r.plots.some(p=>p.cells.some(i=>!w.plotWalls.includes(i)&&f.floorBindings[f.floorMaterialMap[i]]?.material!=='surface-farmland'))||ashDigest(r.stumps)!==ashDigest(w.stumps)||r.stumps.some(i=>f.objectBindings[f.objectMap[i]]?.asset!=='core:obstacle-giant-stump'||f.objectBindings[f.objectMap[i]]?.collision!=='blocking'||f.objectCollisionMask[i]!==1))fail('actual contour plot / stump differs');
 if(ashDigest(r.well)!==ashDigest(w.well)||f.objectBindings[f.objectMap[r.well.index]]?.asset!=='core:obstacle-well'||f.objectBindings[f.objectMap[r.well.index]]?.collision!=='blocking'||f.objectCollisionMask[r.well.index]!==1||!open(f,r.destinationIndex)||!adj(r.well.index).includes(r.destinationIndex)||r.well.approachIndex!==r.destinationIndex)fail('solid well / passable adjacent platform differs');
 const record=l?.landmarks?.find(x=>x.id===p.destinationLandmarkId),d=distances(f,r.spawnIndex),counts=new Map();let reachable=0,allOpen=0;for(let i=0;i<4096;i++)if(open(f,i)){allOpen++;if(d[i]>=0){reachable++;counts.set(f.biomeMap[i],(counts.get(f.biomeMap[i])??0)+1);}}
 if(g?.status!=='POSTWRITE_VERIFIED'||g.finalMapSHA!==k1FinalMapSHA(f)||g.spawn.y*64+g.spawn.x!==r.spawnIndex||g.target.y*64+g.target.x!==r.destinationIndex||d[r.destinationIndex]<40||!record?.reachable||f.objectBindings[f.objectMap[r.destinationIndex]]?.asset!==p.landmarkAsset||[...counts.values()].filter(n=>n/reachable>=.03).length<3)fail('actual well goal/reachable habitats missing');
 return{status:'POSTWRITE_VERIFIED',world:'W03',floor:r.floor,chapter:r.chapter,terrainSeal:r.terrainSeal,sourceSha256:r.sourceSha256,rawSource:r.rawSource,geography:r.geography,basaltCells:r.basaltIndices.length,ashBankCells:r.bankIndices.length,optionalPlotCount:r.plots.length,plotCells:new Set(r.plots.flatMap(p=>p.cells)).size,plotWallCells:r.plotWalls.length,stumps:r.stumps.length,wind:r.wind,well:r.well,upstreamWitnessCells:r.upstreamWitness.length,openCells:allOpen,reachableCells:reachable,biomeCount:counts.size,biomeShares:Object.fromEntries([...counts].map(([id,n])=>[id,n/reachable])),places:[{id:p.destinationLandmarkId,nameJa:p.places[0].nameJa,index:r.destinationIndex,wellIndex:r.well.index,distance:d[r.destinationIndex],asset:p.landmarkAsset}],finalMapSha256:g.finalMapSHA};
}
