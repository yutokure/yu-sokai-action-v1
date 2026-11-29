// T02 W05: genuine PL14 sites / Euclidean MST / cardinal raster form rounded
// crown pads and their narrow links. G27 retains all formal islands and bridges.
// Only unreserved formal land is written. No objective exists during growth.
import {normalizeBinding} from '../core-visuals/bindings.js';
import {k1FinalMapSHA} from './mme-k1-execution.js';
import {mmeSha256Hex,canonicalMMESerialize} from './mme-contract.js';
import {palette,paint,hash,field,writable,open,selectJourney,biomeOwners,distances,terrainFingerprint} from './mme-nature-fields.js';
const fail=m=>{const e=Error(m);e.code='E_WORLD_TREE_CONTENT';throw e;};
export const crownPlain=v=>ArrayBuffer.isView(v)?Array.from(v):Array.isArray(v)?v.map(crownPlain):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).map(([k,a])=>[k,crownPlain(a)])):v;
export const crownDigest=v=>mmeSha256Hex(canonicalMMESerialize(crownPlain(v)));
const adj=i=>[i%64?i-1:-1,i%64<63?i+1:-1,i>=64?i-64:-1,i<4032?i+64:-1].filter(i=>i>=0);
const around=(i,r)=>{const a=[];for(let y=Math.max(0,(i>>6)-r);y<=Math.min(63,(i>>6)+r);y++)for(let x=Math.max(0,i%64-r);x<=Math.min(63,i%64+r);x++)a.push(y*64+x);return a;};
const material=(f,i)=>f.wallMask[i]?f.wallBindings[f.wallMaterialMap[i]]?.material:f.floorBindings[f.floorMaterialMap[i]]?.material;
const blueWater=(f,i)=>!!(f.wallMask[i]&&material(f,i)==='surface-deep-water-as-wall'&&f.wallBindings[f.wallMaterialMap[i]]?.appearance?.hsv?.saturation!==0);
function canBlock(f,i){const ns=adj(i).filter(j=>open(f,j)),q=ns.slice(0,1),seen=new Set(q),domain=new Set(around(i,2));for(let h=0;h<q.length;h++)for(const j of adj(q[h]))if(j!==i&&domain.has(j)&&open(f,j)&&!seen.has(j)){q.push(j);seen.add(j);}return ns.every(j=>seen.has(j));}
function distanceField(mask){const d=new Int16Array(4096).fill(127),q=[];for(let i=0;i<4096;i++)if(mask[i]){d[i]=0;q.push(i);}for(let h=0;h<q.length;h++)for(const j of adj(q[h]))if(d[j]>d[q[h]]+1){d[j]=d[q[h]]+1;q.push(j);}return d;}
// Exact source-relative positions; Floor changes pad radius / moisture / cover,
// never substitutes a new authored network or changes a compiler source seed.
export function crownProjection(outputs,seed,floor){
 const bounds=outputs.mask.value.bounds,degree=new Uint8Array(outputs.points.value.items.length);
 const pointIndex=new Map(outputs.points.value.items.map((p,i)=>[p.id,i]));
 for(const e of outputs.tree.value.edges)for(const n of [e.from,e.to])degree[pointIndex.get(outputs.tree.value.points[n].id)]++;
 const sites=outputs.points.value.items.map((p,i)=>({id:p.id,x:p.x-bounds.x,y:p.y-bounds.y,degree:degree[i],radius:3.7+hash(i,881,seed)*2.2-(floor-1)*.45,moisture:field(p.x-bounds.x,p.y-bounds.y,seed^7331,19)+degree[i]*.035}));
 const mask=Uint8Array.from(outputs.mask.value.data),distance=distanceField(mask),nearest=new Uint8Array(4096),pad=new Uint8Array(4096),ribbon=new Uint8Array(4096);
 for(let i=0;i<4096;i++){let best=Infinity,n=0;for(let j=0;j<sites.length;j++){const p=sites[j],d=Math.hypot(i%64-p.x,(i>>6)-p.y);if(d<best){best=d;n=j;}}nearest[i]=n;pad[i]=Number(best<=sites[n].radius);ribbon[i]=Number(distance[i]<=1+(floor===1?1:0));}
 return {sites,nearest,pad,ribbon,mask};
}
export function validateCrownRaw(outputs){
 if(!outputs||Object.keys(outputs).sort().join(',')!=='delaunay,mask,paths,points,tree'||outputs.mask?.type!=='binary-mask'||outputs.mask.value.data.length!==4096||outputs.points?.type!=='point-set'||outputs.delaunay?.type!=='graph'||outputs.tree?.type!=='graph'||outputs.paths?.type!=='path-set')fail('W05 genuine PL14 typed endpoints missing');
 const pts=outputs.points.value.items,del=outputs.delaunay.value,tree=outputs.tree.value,paths=outputs.paths.value.items,n=pts.length;
 if(n<2||n>64||tree.edges.length!==n-1||paths.length!==n-1||del.algorithm!=='delaunay'||tree.algorithm!=='minimum-spanning-tree'||outputs.points.value.algorithm!=='poisson-disk'||crownDigest(tree.points)!==crownDigest(del.points))fail('W05 PL14 tree/point graph differs');
 const parent=Array.from({length:n},(_,i)=>i),find=i=>parent[i]===i?i:parent[i]=find(parent[i]),edgeSet=new Set(del.edges.map(e=>`${e.from}:${e.to}`));
 for(let k=0;k<tree.edges.length;k++){const e=tree.edges[k],a=find(e.from),b=find(e.to);if(a===b||!edgeSet.has(`${e.from}:${e.to}`)||crownDigest(paths[k].points)!==crownDigest([tree.points[e.from],tree.points[e.to]]))fail('W05 PL14 tree/path is not a connected subset');parent[a]=b;}
 return outputs;
}
export function crownGeometry(f,index){const cells=around(index,5);return {bloomCells:cells.filter(i=>open(f,i)&&material(f,i)==='surface-grass').length,sporeCells:cells.filter(i=>open(f,i)&&material(f,i)==='surface-swamp').length,waterCells:cells.filter(i=>blueWater(f,i)).length,cloudCells:cells.filter(i=>f.wallMask[i]&&(material(f,i)==='surface-snow-as-wall'||f.wallBindings[f.wallMaterialMap[i]]?.appearance?.hsv?.saturation===0)).length,linkCells:cells.filter(i=>open(f,i)&&material(f,i)==='surface-wood-floor').length};}
export function produceCrownCloud(f,o){
 const {profile,seed:s,floor}=o,w=o.typedSource;
 if(f.bounds.width!==64||f.bounds.height!==64||![1,2,3].includes(floor)||w?.binding?.bindingId!==profile.source.bindingId||w.binding.sourceRef!==profile.source.resourceRef||w.executed?.nodeOrder?.join(',')!=='poisson,delaunay,mst,paths,mask')fail('W05 genuine bounded PL14 source missing');
 const outputs=crownPlain(validateCrownRaw(w.executed.outputs)),work=w.executed.budget.usage;
 if(work.candidates>2048||work.cells>4473||work.evaluations>4282||work.iterations>64||work.nodes!==5)fail('W05 original PL14 finite budget exceeded');
 const projection=crownProjection(outputs,s,floor),{sites,nearest,pad,ribbon,mask}=projection,cells=Array.from({length:4096},(_,i)=>i).filter(i=>writable(f,o,i));
 // G27's blocked void remains semantically water, now rendered as a pale
 // cloud sea. Its role, coastline, owners and protected bridges are untouched.
 for(let i=1;i<f.wallBindings.length;i++)if(/water/.test(f.wallBindings[i]?.material??''))f.wallBindings[i]=normalizeBinding('wall',{...f.wallBindings[i],appearance:{hsv:{hue:0,saturation:0,value:2}}});
 const p=palette(f),bloom=p.ground('surface-grass'),spore=p.ground('surface-swamp'),shore=p.ground('surface-sand'),link=p.ground('surface-wood-floor'),cloud=p.wall('surface-snow-as-wall'),pool=p.wall('surface-deep-water-as-wall');
 f.floorBindings[bloom]=normalizeBinding('floor',{...f.floorBindings[bloom],appearance:{hsv:{hue:240,saturation:.65,value:1.35}}});
 f.floorBindings[spore]=normalizeBinding('floor',{...f.floorBindings[spore],appearance:{hsv:{hue:205,saturation:.45,value:1.6}}});
 const flower=p.decor('wildflower-cluster'),mushroom=p.decor('small-mushroom'),sporeCloud=p.decor('spore-cloud'),pollen=p.decor('pollen-sac'),owners=biomeOwners(f,['crown-bloom','spore-veil','lake-rim']);
 const wet=cells.slice().sort((a,b)=>sites[nearest[b]].moisture-sites[nearest[a]].moisture||field(b%64,b>>6,s^534,9)-field(a%64,a>>6,s^534,9)),spores=new Set(),seen=new Uint8Array(4096);
 // Relative humidity is evaluated within each existing land component, so the
 // connected crowns and the detached vista islands each retain wet/dry edges.
 for(let i=0;i<4096;i++)if(!seen[i]&&(open(f,i)||writable(f,o,i))){const q=[i];seen[i]=1;for(let h=0;h<q.length;h++)for(const j of adj(q[h]))if(!seen[j]&&(open(f,j)||writable(f,o,j))){seen[j]=1;q.push(j);}const own=new Set(q),ranked=wet.filter(j=>own.has(j));for(const j of ranked.slice(0,Math.floor(ranked.length*(.38+(floor-1)*.035))))spores.add(j);}
 for(const i of cells){const kind=spores.has(i)?'spore-veil':'crown-bloom',ground=kind==='spore-veil'?spore:bloom;paint(f,i,mask[i]||ribbon[i]&&!pad[i]?link:ground,0,pad[i]&&hash(i%64,i>>6,s^401)<(kind==='spore-veil'?.19:.23)?kind==='spore-veil'?hash(i,904,s)<.2?sporeCloud:mushroom:hash(i,905,s)<.12?pollen:flower:0);f.biomeMap[i]=owners[kind];}
 // Condensing cloud cover erodes the spaces between true Raw routes and pads.
 // Local acceptance preserves the existing G27 connected components. It does
 // not carve an authored itinerary, connect detached islands or read endpoints.
 const initial=selectJourney(f,o,()=>0,0),reachable=distances(f,initial.spawnIndex),safe=cells.filter(i=>open(f,i)&&reachable[i]>=0&&adj(i).every(j=>open(f,j)));
 // Inland lens lakes condense at genuine Poisson pads. The mandatory lake is
 // selected from physical candidates; optional degree-one bowls require local
 // moisture and may be absent. No later destination drives the basin position.
 const candidates=safe.map(i=>{const n=nearest[i],site=sites[n];return{siteId:site.id,siteIndex:n,center:i,error:Math.hypot(i%64-site.x,(i>>6)-site.y),moisture:site.moisture,degree:site.degree};}).filter(c=>c.error<=sites[c.siteIndex].radius-1).sort((a,b)=>b.moisture-a.moisture||a.error-b.error||a.center-b.center);
 const basins=[];
 for(const c of candidates){if(basins.length&&(c.degree!==1||c.moisture<.67||hash(c.siteIndex,448,s)>.42||basins.some(b=>Math.hypot(c.center%64-b.center%64,(c.center>>6)-(b.center>>6))<12)))continue;const radius=basins.length?1.5:1.8+(floor-1)*.3;
  const water=around(c.center,Math.ceil(radius)).filter(i=>Math.hypot(i%64-c.center%64,(i>>6)-(c.center>>6))<=radius&&writable(f,o,i)&&open(f,i)&&around(i,1).every(j=>open(f,j)));
  if(water.length<5)continue;
  for(const i of water.sort((a,b)=>hash(a,441,s)-hash(b,441,s)))if(canBlock(f,i))paint(f,i,shore,pool);
  const kept=water.filter(i=>blueWater(f,i));if(kept.length<5){for(const i of kept)paint(f,i,spores.has(i)?spore:bloom);continue;}
  const rim=cells.filter(i=>open(f,i)&&kept.some(j=>Math.hypot(i%64-j%64,(i>>6)-(j>>6))<=2.5));
  for(const i of rim){paint(f,i,shore);f.biomeMap[i]=owners['lake-rim'];}
  basins.push({...c,radius,waterCells:kept,shoreCells:rim});if(basins.length>=4)break;
 }
 if(!basins.length)fail('W05 no genuine Poisson crown can retain a physical lake');
 // Reused lake-rim ecology extends into mineral leeward fringes. Its 20%
 // extent is an ecological quantile, not a guaranteed number of optional bowls.
 const waterDistance=distanceField(Uint8Array.from({length:4096},(_,i)=>blueWater(f,i))),rimCandidates=cells.filter(i=>open(f,i)&&!basins.some(b=>b.shoreCells.includes(i))).sort((a,b)=>Number(spores.has(a))-Number(spores.has(b))||waterDistance[a]-waterDistance[b]||sites[nearest[a]].moisture-sites[nearest[b]].moisture||a-b);
 const shoreSet=new Set(basins.flatMap(b=>b.shoreCells));for(const i of rimCandidates.slice(0,Math.max(0,Math.floor(cells.filter(i=>open(f,i)).length*.20)-shoreSet.size))){f.biomeMap[i]=owners['lake-rim'];paint(f,i,shore,0,0);shoreSet.add(i);}
 const cover=cells.filter(i=>!pad[i]&&!ribbon[i]&&!shoreSet.has(i)&&!blueWater(f,i)&&adj(i).every(j=>o.landMask[j])).sort((a,b)=>hash(a,553,s)-hash(b,553,s)),cloudCells=[];
 for(const i of cover)if(canBlock(f,i)){paint(f,i,bloom,cloud);cloudCells.push(i);}
 const probe=distances(f,basins[0].shoreCells[0]),clear=cells.filter(i=>open(f,i)&&probe[i]>=0&&adj(i).every(j=>open(f,j))),spawnIndex=clear.slice().sort((a,b)=>probe[b]-probe[a]||a-b)[0],d=distances(f,spawnIndex);
 const choose=(score,used,min=0)=>clear.filter(i=>d[i]>=min&&[...used].every(j=>Math.abs(i%64-j%64)+Math.abs((i>>6)-(j>>6))>=7)).sort((a,b)=>score(b)-score(a)||a-b)[0];
 // A landmark center is one edge beyond the stair approach; reserve that
 // edge so the actual player-to-stairs distance remains at least 24.
 const primary=choose(i=>crownGeometry(f,i).waterCells*5+crownGeometry(f,i).cloudCells*.15-waterDistance[i]*4,new Set([spawnIndex]),25),used=new Set([spawnIndex,primary]);
 const flowerPlace=choose(i=>crownGeometry(f,i).bloomCells*10+pad[i],used);used.add(flowerPlace);const sporePlace=choose(i=>crownGeometry(f,i).sporeCells*10+pad[i],used);
 if([primary,flowerPlace,sporePlace].some(i=>i===undefined)||crownGeometry(f,primary).waterCells<5||crownGeometry(f,primary).cloudCells<5||crownGeometry(f,flowerPlace).bloomCells<12||crownGeometry(f,sporePlace).sporeCells<12)fail('W05 crown/spore/cloud lake context did not physically materialize '+JSON.stringify({primary,flowerPlace,sporePlace,spawnIndex,clear:clear.length,reachableSpores:cells.filter(i=>d[i]>=0&&material(f,i)==='surface-swamp').length,basins:basins.map(b=>({center:b.center,water:b.waterCells.length})),g:[primary,flowerPlace,sporePlace].map(i=>i===undefined?null:crownGeometry(f,i))}));
 const landmarkIndices={'flower-crown':flowerPlace,'spore-layer':sporePlace,'cloud-crown':primary},linkCells=cells.filter(i=>open(f,i)&&mask[i]&&material(f,i)==='surface-wood-floor'),padCells=cells.filter(i=>open(f,i)&&pad[i]&&['surface-grass','surface-swamp'].includes(material(f,i)));
 const sourceProjection={sites,linkCells,padCells,cloudCells,basins,shoreCells:[...shoreSet]},rawSource={pipelineId:'PL14',resourceRef:w.binding.sourceRef,bindingId:w.binding.bindingId,sourceSeed:w.sourceSeed,nodeOrder:w.executed.nodeOrder,trace:crownPlain(w.executed.trace),work:crownPlain(work),limits:crownPlain(w.executed.budget.limits),outputsHash:crownDigest(outputs),endpointHashes:Object.fromEntries(Object.entries(outputs).map(([k,v])=>[k,crownDigest(v)])),pointCount:sites.length,treeEdgeCount:outputs.tree.value.edges.length,rawBounds:outputs.mask.value.bounds};
 f.compatibility={...f.compatibility,worldTreeContent:{schemaVersion:profile.schemaVersion,world:'W05',seed:s,floor,chapter:profile.chapters[floor-1],spawnIndex,destinationIndex:primary,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices,terrainSeal:terrainFingerprint(f),sourceSha256:crownDigest(profile.source),rawSource,rawOutputs:outputs,sourceProjection,sourceProjectionHash:crownDigest(sourceProjection),rawSourceHash:crownDigest(rawSource),semantics:'G27 formal islands and bridges; genuine PL14 rounded crown pads and sparse links; moist spore hollows, blocked cloud gaps and blue retained lens lake'}};
 for(const i of [...Object.values(landmarkIndices),spawnIndex])f.decorationMap[i]=0;
 return f.compatibility.worldTreeContent;
}
export function verifyCrownCloud(f,profile,goal,landmarks){
 const r=f.compatibility?.worldTreeContent;
 if(!r||r.world!=='W05'||r.terrainSeal!==terrainFingerprint(f)||r.sourceSha256!==crownDigest(profile.source)||k1FinalMapSHA(f)!==goal?.finalMapSHA)fail('crown terrain/source seal differs from final channels');
 if(goal.status!=='POSTWRITE_VERIFIED'||goal.spawn.y*64+goal.spawn.x!==r.spawnIndex||goal.target.y*64+goal.target.x!==r.destinationIndex)fail('crown objective detached from FinalMap');
 validateCrownRaw(r.rawOutputs);
 if(crownDigest(r.rawSource)!==r.rawSourceHash||r.rawSource.resourceRef!==profile.source.resourceRef||r.rawSource.bindingId!==profile.source.bindingId||!Number.isSafeInteger(r.rawSource.sourceSeed)||crownDigest(r.rawSource.limits)!==crownDigest({candidates:2048,cells:4473,evaluations:4282,iterations:64,nodes:5})||crownDigest(r.rawOutputs)!==r.rawSource.outputsHash||Object.entries(r.rawOutputs).some(([k,v])=>crownDigest(v)!==r.rawSource.endpointHashes[k])||crownDigest(r.sourceProjection)!==r.sourceProjectionHash||r.rawSource.nodeOrder.join(',')!=='poisson,delaunay,mst,paths,mask')fail('crown Raw network/projection witness changed');
 const projected=crownProjection(r.rawOutputs,r.seed,r.floor),sc=r.sourceProjection;
 if(crownDigest(projected.sites)!==crownDigest(sc.sites))fail('crown source-relative sites changed');
 if(sc.linkCells.length<10||sc.padCells.length<30||sc.cloudCells.length<8)fail('crown physical source extent missing '+JSON.stringify({link:sc.linkCells.length,pad:sc.padCells.length,cloud:sc.cloudCells.length}));
 for(const i of sc.linkCells)if(!open(f,i)||!projected.mask[i]||material(f,i)!=='surface-wood-floor')fail('physical Raw MST link changed');
 for(const i of sc.padCells)if(!open(f,i)||!projected.pad[i]||!['surface-grass','surface-swamp'].includes(material(f,i)))fail('physical Poisson crown pad changed');
 for(const i of sc.cloudCells)if(!f.wallMask[i]||material(f,i)!=='surface-snow-as-wall'||projected.pad[i]||projected.ribbon[i])fail('physical cloud aperture changed');
 for(const b of sc.basins)if(!projected.sites.some(p=>p.id===b.siteId&&Math.hypot(b.center%64-p.x,(b.center>>6)-p.y)<=p.radius-1)||b.waterCells.length<5||b.waterCells.some(i=>!blueWater(f,i))||b.shoreCells.some(i=>!open(f,i)||material(f,i)!=='surface-sand'))fail('physical Poisson lens lake/shore changed');
 const d=distances(f,r.spawnIndex),counts={},biomes=new Map();let cloudCells=0,waterCells=0;
 for(let i=0;i<4096;i++){waterCells+=Number(blueWater(f,i));cloudCells+=Number(f.wallMask[i]&&material(f,i)==='surface-snow-as-wall');if(open(f,i)){const m=material(f,i);counts[m]=(counts[m]||0)+1;biomes.set(f.biomeMap[i],(biomes.get(f.biomeMap[i])||0)+1);}}
 const total=[...biomes.values()].reduce((a,b)=>a+b,0);if(biomes.size<3||[...biomes.values()].some(n=>n/total<.03)||cloudCells<8||waterCells<5)fail('crown physical ecology missing');
 const places=profile.places.map(place=>{const i=r.landmarkIndices[place.id],a=f.objectBindings[f.objectMap[i]],record=landmarks?.landmarks?.find(x=>x.id===place.id),geometry=crownGeometry(f,i);if(!Number.isSafeInteger(i)||!open(f,i)||d[i]<0||a?.asset!==place.asset||!record?.reachable)fail('required physical crown place missing: '+place.id);if(place.id==='flower-crown'&&geometry.bloomCells<12||place.id==='spore-layer'&&geometry.sporeCells<12||place.id==='cloud-crown'&&(geometry.waterCells<5||geometry.cloudCells<5))fail('crown place lost physical context: '+place.id);return{id:place.id,nameJa:place.nameJa,index:i,distance:d[i],geometry,asset:a.asset};});
 return{status:'POSTWRITE_VERIFIED',world:'W05',floor:r.floor,chapter:r.chapter,terrainSeal:r.terrainSeal,grounds:counts,biomeCount:biomes.size,biomeShares:Object.fromEntries([...biomes].map(([id,n])=>[id,n/total])),places,rawSource:r.rawSource,linkCells:sc.linkCells.length,padCells:sc.padCells.length,cloudCells,retainedWaterCells:waterCells,basins:sc.basins.map(({waterCells,shoreCells,...b})=>({...b,waterCells:waterCells.length,shoreCells:shoreCells.length})),sourceProjectionHash:r.sourceProjectionHash,sourceSha256:r.sourceSha256,finalMapSha256:goal.finalMapSHA};
}
