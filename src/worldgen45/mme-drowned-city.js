// Full formal G33 city, with authentic PL18 backstreets and public ruins.
// Formal zoning stays patch-mosaic. Marine intrusion reads real K1 coast.
import {normalizeBinding} from '../core-visuals/bindings.js';
import {CORE_VISUAL_LIBRARY} from '../core-visuals/catalog.js';
import {canonicalMMESerialize,mmeSha256Hex} from './mme-contract.js';
import {k1FinalMapSHA} from './mme-k1-execution.js';
import {executeAlgorithmAdapter} from './algorithm-adapters.js';
import {palette,paint,hash,field,writable,open,distances,terrainFingerprint,biomeOwners} from './mme-nature-fields.js';
const plain=v=>JSON.parse(JSON.stringify(v,(_,x)=>ArrayBuffer.isView(x)?Array.from(x):x));
const digest=v=>mmeSha256Hex(canonicalMMESerialize(plain(v))),parents=new WeakMap();
const fail=m=>{const e=Error('T11 drowned city: '+m);e.code='E_OCEAN_CONTENT';throw e;};
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
export const DROWNED_CITY_LIMITS=Object.freeze({cells:4761,evaluations:65536,iterations:288,nodes:6});
const ns=i=>[i%64?i-1:-1,i%64<63?i+1:-1,i>=64?i-64:-1,i<4032?i+64:-1].filter(i=>i>=0);
const rect=(x,y,w,h)=>Array.from({length:w*h},(_,n)=>(y+Math.floor(n/w))*64+x+n%w);
const taxi=(a,b)=>Math.abs(a%64-b%64)+Math.abs((a>>6)-(b>>6));
const ground=(f,i)=>f.floorBindings[f.floorMaterialMap[i]]?.material;
const object=(f,i)=>f.objectBindings[f.objectMap[i]]?.asset;
const readOnlyKeys=['floorMask','wallMask','floorMaterialMap','wallMaterialMap','objectMap','objectCollisionMask','decorationMap'];
export function validateDrownedCity(p,id=null){
 if(!exact(p,['schemaVersion','world','geographyPreset','chapters','destinationLandmarkId','landmarkAsset','places','source'])||p.schemaVersion!=='t11-ocean-content-v1'||p.world!=='W06'||p.geographyPreset!=='G33'||id&&id!=='mme-11-06')fail('implemented W06/G33 identity required');
 if(!Array.isArray(p.chapters)||p.chapters.length!==3||p.chapters.some(v=>typeof v!=='string'||!v||v.length>80))fail('three physical city distributions required');
 if(p.destinationLandmarkId!=='civic-well'||p.landmarkAsset!=='core:obstacle-well'||!Array.isArray(p.places)||p.places.length!==1||p.places.some(v=>!exact(v,['id','nameJa','asset'])||v.id!==p.destinationLandmarkId||v.asset!==p.landmarkAsset||!v.nameJa||v.nameJa.length>80)||CORE_VISUAL_LIBRARY.asset(p.landmarkAsset).kind!=='object')fail('physical public well required');
 const s=p.source;if(!exact(s,['pipelineId','file','fileSha256','bindingId','resourceRef','projectionRevision'])||s.pipelineId!=='PL18'||s.file!=='authoring/mme/pipelines/pipeline-library.v1.json'||!/^[a-f0-9]{64}$/.test(s.fileSha256)||s.bindingId!=='w06-drowned-city'||s.resourceRef!=='mega-mega-expansion-t11:pl18-drowned-city'||s.projectionRevision!=='pl18-drowned-city-v2')fail('genuine runtime PL18 city source required');return p;
}
export function validateDrownedRaw(s){
 if(Object.keys(s??{}).sort().join(',')!=='delaunay,mask,paths,points,rooms,tree'||s.mask?.type!=='binary-mask'||s.rooms?.type!=='room-set'||s.points?.type!=='point-set'||s.delaunay?.type!=='graph'||s.tree?.type!=='graph'||s.paths?.type!=='path-set'||s.mask.value.data.length!==4096||s.mask.value.bounds.width!==64||s.mask.value.bounds.height!==64)fail('all genuine typed six-node PL18 outputs required');
 const {rooms,points,tree,delaunay:mesh,paths,mask}=Object.fromEntries(Object.entries(s).map(([k,v])=>[k,v.value])),n=rooms.items.length;
 if(rooms.algorithm!=='bsp'||mesh.algorithm!=='delaunay'||tree.algorithm!=='minimum-spanning-tree'||n<1||n>96||n!==points.items.length||tree.edges.length!==n-1||paths.items.length!==n-1||digest(tree.points)!==digest(mesh.points)||digest([...tree.points].sort((a,b)=>a.id.localeCompare(b.id)))!==digest([...points.items].sort((a,b)=>a.id.localeCompare(b.id))))fail('BSP/centroid/mesh/tree relation lost');
 for(let i=0;i<n;i++){const b=rooms.items[i].bounds,p=points.items[i];if(p.id!==rooms.items[i].id||b.width<1||b.height<1||p.x!==b.x+(b.width-1)/2||p.y!==b.y+(b.height-1)/2)fail('original room centroid relation lost');}
 const roots=Array.from({length:n},(_,i)=>i),root=i=>{while(roots[i]!==i)i=roots[i];return i;};
 for(const[k,e]of tree.edges.entries()){if(!Number.isInteger(e.from)||!Number.isInteger(e.to)||!tree.points[e.from]||!tree.points[e.to]||root(e.from)===root(e.to)||!mesh.edges.some(d=>d.from===e.from&&d.to===e.to&&d.weight===e.weight)||paths.items[k].id!==e.id||digest(paths.items[k].points)!==digest([tree.points[e.from],tree.points[e.to]]))fail('genuine Delaunay/MST/path relation lost');roots[root(e.to)]=root(e.from);}
 const replay=executeAlgorithmAdapter('paths-to-mask-v2',{paths:s.paths,bounds:{type:'region-bounds',value:mask.bounds}}).outputs.mask;
 if(replay.value.data.some((v,i)=>v!==mask.data[i]))fail('original thin path mask differs');return s;
}
function canBlock(f,i){const near=ns(i).filter(j=>open(f,j));if(!near.length)return false;const x=i%64,y=i>>6,q=[near[0]],seen=new Set(q);for(let h=0;h<q.length;h++)for(const j of ns(q[h]))if(j!==i&&Math.abs(j%64-x)<=2&&Math.abs((j>>6)-y)<=2&&open(f,j)&&!seen.has(j)){seen.add(j);q.push(j);}return near.every(j=>seen.has(j));}
function distance(mask){const d=new Int16Array(4096).fill(127),q=[];for(let i=0;i<4096;i++)if(mask[i]){d[i]=0;q.push(i);}for(let h=0;h<q.length;h++)for(const j of ns(q[h]))if(d[j]>d[q[h]]+1){d[j]=d[q[h]]+1;q.push(j);}return d;}
function binding(f,kind,material,appearance){const v=normalizeBinding(kind,{materialSet:'yu-standard-tiles:standard-materials',material,appearance});let i=f[kind+'Bindings'].findIndex(vv=>JSON.stringify(vv)===JSON.stringify(v));if(i<0){i=f[kind+'Bindings'].length;f[kind+'Bindings'].push(v);}return i;}
export function produceDrownedCity(f,o){
 const {profile,seed,floor,typedSource:w}=o;
 if(f.bounds.width!==64||f.bounds.height!==64||f.bounds.x!==-32||f.bounds.y!==-32||![1,2,3].includes(floor)||w?.binding?.bindingId!==profile.source.bindingId||w.binding.sourceRef!==profile.source.resourceRef||w.binding.executionContract?.purpose!=='preserve-raw'||Object.keys(w.binding.scope).length||Object.keys(w.binding.patchPolicy).length||w.executed.mode!=='raw'||w.executed.nodeOrder.join(',')!=='bsp,centroids,delaunay,mst,paths,mask'||w.executed.trace.some(t=>t.mode!=='raw')||digest(w.executed.budget.limits)!==digest(DROWNED_CITY_LIMITS)||Object.entries(w.executed.budget.usage).some(([k,v])=>v>DROWNED_CITY_LIMITS[k]))fail('full64 authentic bounded Raw PL18 required');
 if(w.executed.context?.generationIdentityVersion!=='mme-generation-v2'||w.executed.context.maxOutputCells!==4096||w.executed.context.maxMemoryBytes!==1048576||w.executed.context.worldSeed!==w.sourceSeed)fail('original World-scoped PL18 runtime output/memory/seed context required');
 const outputs=plain(validateDrownedRaw(w.executed.outputs)),raw=outputs.mask.value.data;
 const coastEntry=Object.entries(o.view.primaryNaturalFeatures).find(([id])=>id.endsWith('-k1-coast'))?.[1],coast=coastEntry?.value.distanceToCoast;
 if(coastEntry?.value.coastDistanceSource!=='macro-landmass.coastDistance-reused'||coast?.length!==4096||Array.from(coast).some((v,i)=>v!==o.view.landmassSnapshot.value.coastDistances[i]))fail('genuine original G33 coast required');
 const intent=o.plan?.settlementIntent,entrance=intent?.anchors?.find(a=>a.id==='entrance'),core=intent?.anchors?.find(a=>a.id==='core');
 if(!entrance||!core||o.plan.regionAssignment?.architectureId!=='worldgen-biomes:grid-provinces'||entrance.x!==-23||entrance.y!==-20||core.x!==0||core.y!==0)fail('formal G33 grid/entrance/core required');
 const roads=Array.from({length:4096},(_,i)=>i).filter(i=>f.protectedRouteMask[i]&&open(f,i)),roadDistance=distance(Uint8Array.from({length:4096},(_,i)=>Number(roads.includes(i))));
 if(roads.length<30||!Object.keys(o.view.secondaryFeatures).length)fail('genuine formal K2 public road required');
 const eligible=Array.from({length:4096},(_,i)=>i).filter(i=>writable(f,o,i)&&open(f,i)),owned=new Set(eligible),readonly=Array.from({length:4096},(_,i)=>owned.has(i)?null:[i,...readOnlyKeys.map(k=>f[k][i])]).filter(Boolean),formalOwners=Array.from(f.biomeMap);
 const owners=biomeOwners(f,['lagoon-sand','kelp-meadow','drowned-stone']);
 const p=palette(f),silt=binding(f,'floor','surface-mud',{hsv:{saturation:.36,value:.9},tint:'#628c83'}),stone=binding(f,'floor','surface-cobblestone',{hsv:{saturation:.22,value:.95},tint:'#a6b9b0'}),paving=binding(f,'floor','surface-polished-stone',{hsv:{saturation:.15,value:1.05},tint:'#b9c5bf'}),sand=binding(f,'floor','surface-sand',{hsv:{saturation:.25,value:.9},tint:'#b4c7b3'}),asphalt=p.ground('surface-paved-road'),masonry=binding(f,'wall','wall-stone',{hsv:{saturation:.2,value:.85},tint:'#819890'}),weed=p.decor('seaweed'),shell=p.decor('seashell-scatter');
 const grid=[],backstreet=[],sourceProjection={rawMarked:[],painted:[],protectedCarry:[],unavailable:[]};
 // Twelve-cell survey grid uses world origin, not a movable decoration frame.
 for(const i of eligible){const x=f.bounds.x+i%64,y=f.bounds.y+(i>>6),mod=v=>(v%12+12)%12,isGrid=mod(x)<=1||mod(y)<=1;paint(f,i,isGrid?asphalt:f.biomeMap[i]===owners['kelp-meadow']?silt:stone);if(isGrid)grid.push(i);}
 const gridSet=new Set(grid),network=new Set();for(let i=0;i<4096;i++)if(raw[i]){sourceProjection.rawMarked.push(i);sourceProjection[owned.has(i)?'painted':open(f,i)?'protectedCarry':'unavailable'].push(i);if(owned.has(i)){f.floorMaterialMap[i]=paving;backstreet.push(i);network.add(i);}}
 const reserved=new Set([...grid,...backstreet]),rooms=outputs.rooms.value.items,precincts=[];
 // BSP bounds limit each civic precinct. A source room never becomes a claim
 // that the thin mask itself contained architecture or a room floor.
 for(const r of rooms){const b=r.bounds;
  for(let gy=-36;gy<=24;gy+=12)for(let gx=-36;gx<=24;gx+=12){
   const x0=Math.max(3,b.x-f.bounds.x+1,gx-f.bounds.x+2),y0=Math.max(3,b.y-f.bounds.y+1,gy-f.bounds.y+2),x1=Math.min(61,b.x-f.bounds.x+b.width-1,gx-f.bounds.x+12),y1=Math.min(61,b.y-f.bounds.y+b.height-1,gy-f.bounds.y+12);if(x1-x0<5||y1-y0<5)continue;
   const choices=[];for(let y=y0;y<=y1-5;y++)for(let x=x0;x<=x1-5;x++){const ww=Math.min(5+Math.floor(hash(x,y,seed^6251)*5),x1-x),hh=Math.min(5+Math.floor(hash(x,y,seed^6252)*5),y1-y),cells=rect(x,y,ww,hh);if(cells.every(i=>owned.has(i)&&!reserved.has(i)))choices.push({x,y,width:ww,height:hh,cells});}
   choices.sort((a,b)=>hash(a.x,a.y,seed^6201)-hash(b.x,b.y,seed^6201));const c=choices[0];if(!c)continue;precincts.push({...c,id:r.id+':'+gx+':'+gy,sourceRoom:r.id,sourceBounds:plain(b),centroid:plain(outputs.points.value.items.find(p=>p.id===r.id)),gridBlock:{x:gx,y:gy}});
  }
 }
 // Each cell is considered once under the bounded BSP envelopes. The eventual
 // civic square is selected before ruin accretion, then stays an open court.
 const squareCandidates=eligible.filter(i=>!reserved.has(i)&&i%64>5&&i%64<58&&(i>>6)>5&&(i>>6)<58).filter(i=>rect(i%64-2,(i>>6)-2,5,5).every(j=>owned.has(j)));
 if(!squareCandidates.length)fail('no real public square fits formal city');
 const centroidDistance=i=>Math.min(...outputs.points.value.items.map(p=>Math.abs(f.bounds.x+i%64-p.x)+Math.abs(f.bounds.y+(i>>6)-p.y)));
 squareCandidates.sort((a,b)=>centroidDistance(a)-centroidDistance(b)||roadDistance[a]-roadDistance[b]||hash(a,6202,seed)-hash(b,6202,seed));
 const nearCentroid=squareCandidates.filter(i=>centroidDistance(i)<=centroidDistance(squareCandidates[0])+6&&roadDistance[i]<=9).sort((a,b)=>hash(a,6261,seed)-hash(b,6261,seed));
 const center=nearCentroid[0]??squareCandidates[0],square=rect(center%64-3,(center>>6)-3,7,7).filter(i=>owned.has(i));for(const i of square){reserved.add(i);paint(f,i,paving);}
 const mandatory=precincts.filter(c=>!c.cells.some(i=>square.includes(i))).sort((a,b)=>roadDistance[a.cells[0]]-roadDistance[b.cells[0]]||b.cells.length-a.cells.length)[0];
 const districtRetention=.25+.65*hash(100,6203,seed);
 const walls=[],breaches=[],ruins=[],courts=[];const survival=[.88,.58,.32][floor-1];
 for(const c of precincts){const {x,y,width:ww,height:hh}=c;if(c.cells.some(i=>square.includes(i)))continue;const condition=hash(x,y,seed^6203),districtUse=field(f.bounds.x+x,f.bounds.y+y,seed^6260,24),admission=districtRetention*(.65+.7*districtUse)*(.7+.3*Math.min(1,coast[c.cells[0]]/20))*(f.biomeMap[c.cells[0]]===owners['drowned-stone']?1.25:f.biomeMap[c.cells[0]]===owners['kelp-meadow']?.8:.65);if(c!==mandatory&&condition>admission)continue;const kind=c!==mandatory&&condition<admission*.3?'open-court':'broken-block',edge=i=>i%64===x||i%64===x+ww-1||(i>>6)===y||(i>>6)===y+hh-1,localWalls=[],localBreaches=[];
  for(const i of c.cells){if(kind==='open-court'){f.floorMaterialMap[i]=paving;continue;}if(!edge(i))continue;const aperture=i%64===x+Math.floor(ww/2)||(i>>6)===y+Math.floor(hh/2),corner=(i%64===x||i%64===x+ww-1)&&((i>>6)===y||(i>>6)===y+hh-1),remains=!aperture&&(corner||c===mandatory&&(i%64+(i>>6))%2===0||hash(i,6204,seed)<survival);if(remains&&canBlock(f,i)){paint(f,i,stone,masonry);walls.push(i);localWalls.push(i);}else{localBreaches.push(i);breaches.push(i);}}
  const result={...c,kind,walls:localWalls,breaches:localBreaches};(kind==='open-court'?courts:ruins).push(result);
 }
 // Coast-driven invasion crosses old cadastral blocks. Host's formal mosaic
 // owners remain exact; this physical coast ecology is a separate successor.
 const sandCells=[],growth=[],habitat=[],kelp=[],intrusionReach=[6,10,15][floor-1];
 for(const i of eligible){if(!open(f,i)||square.includes(i)||reserved.has(i))continue;const x=f.bounds.x+i%64,y=f.bounds.y+(i>>6),shelter=field(x,y,seed^6210,15),biomeShift=f.biomeMap[i]===owners['lagoon-sand']?5:f.biomeMap[i]===owners['drowned-stone']?-4:0,limit=intrusionReach+Math.floor(shelter*7)+biomeShift,invaded=coast[i]<=limit;if(invaded){f.floorMaterialMap[i]=sand;sandCells.push(i);if(coast[i]>2&&shelter>.38&&hash(i,6205,seed)<(f.biomeMap[i]===owners['kelp-meadow']?.36:.05)){f.decorationMap[i]=weed;growth.push(i);}}else if(hash(i,6206,seed)<.018)f.decorationMap[i]=shell;habitat.push([i,limit,Number(invaded),f.biomeMap[i]]);}
 // Sparse mature growth occupies actual collision-safe kelp habitat. It is
 // conditional (zero is valid), distinct from nonblocking seaweed decoration.
 const kb=normalizeBinding('object',{asset:'core:obstacle-kelp-trunk',collision:'blocking',appearance:{palette:{body:'#416c61',leaf:'#508d73',stem:'#315c56',outline:'#203b3c'}}});let ki=f.objectBindings.findIndex((x,n)=>n&&JSON.stringify(x)===JSON.stringify(kb));if(ki<0){ki=f.objectBindings.length;f.objectBindings.push(kb);}
 for(const [i,limit]of habitat)if(!breaches.includes(i)&&f.biomeMap[i]===owners['kelp-meadow']&&coast[i]<=limit+3&&hash(i,6270,seed)<[.006,.014,.05][floor-1]&&ns(i).every(j=>open(f,j))&&canBlock(f,i)){f.objectMap[i]=ki;f.objectCollisionMask[i]=1;f.decorationMap[i]=0;const n=growth.indexOf(i);if(n>=0)growth.splice(n,1);kelp.push(i);}
 const optionalGardens=[];for(const c of courts)if(hash(c.x,c.y,seed^6220)<.35&&c.cells.some(i=>sandCells.includes(i))){const cells=c.cells.filter(i=>open(f,i)&&!reserved.has(i)&&coast[i]<=intrusionReach+7);for(const i of cells)if(hash(i,6221,seed)<.4){f.decorationMap[i]=weed;if(!growth.includes(i))growth.push(i);}optionalGardens.push({precinctId:c.id,cells});}
 const ds=distances(f,center),entryCandidates=eligible.filter(i=>open(f,i)&&!f.objectMap[i]&&!square.includes(i)&&ns(i).every(j=>open(f,j))&&ds[i]>=40);entryCandidates.sort((a,b)=>Math.abs(ds[a]-74)-Math.abs(ds[b]-74)||roadDistance[a]-roadDistance[b]||a-b);const spawnIndex=entryCandidates[0];if(spawnIndex===undefined||walls.length<8)fail('distant city entrance or real ruined blocks missing '+JSON.stringify({rooms:rooms.length,precincts:precincts.length,walls:walls.length,maxDistance:Math.max(...ds)}));
 for(const i of [spawnIndex,center])f.decorationMap[i]=0;
 const rawSource={pipelineId:'PL18',context:plain(w.executed.context),bindingId:w.binding.bindingId,resourceRef:w.binding.sourceRef,sourceSeed:w.sourceSeed,nodeOrder:plain(w.executed.nodeOrder),trace:plain(w.executed.trace),work:plain(w.executed.budget.usage),limits:plain(w.executed.budget.limits),budget:plain(w.executed.budget),outputsSha256:digest(outputs)};
 const projection={revision:profile.source.projectionRevision,formalZoning:'patch-mosaic',carrier:{entrance:plain(entrance),core:plain(core),architecture:o.plan.regionAssignment.architectureId,k2Sha256:digest(o.view.secondaryFeatures)},sourceProjection,grid,backstreet,roads,readonly,biomeOwners:formalOwners,precincts,ruins,courts,walls,breaches,square:{center,cells:square},coastDistance:Array.from(coast),coastSourceSha256:digest(coastEntry),districtRetention,survival,intrusionReach,biomePhysicalRevision:'formal-patch-coast-intrusion-v2',owners,sandCells,growth,kelp,habitat,optionalGardens};
 const r={schemaVersion:profile.schemaVersion,world:'W06',seed,floor,chapter:profile.chapters[floor-1],spawnIndex,destinationIndex:center,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices:{[profile.destinationLandmarkId]:center},sourceSha256:digest(profile.source),terrainSeal:terrainFingerprint(f),rawSource,rawOutputs:outputs,projection,projectionSha256:digest(projection),semantics:'Full formal G33 city retained, physical coast intrusion over unchanged patch-mosaic ownership; original six-output Runtime PL18, thin network as backstreets and BSP-owned ruined precincts/public courts; no diving or prescribed tour'};
 f.compatibility={...f.compatibility,oceanContent:r};parents.set(f,{seed,floor,source:digest(profile.source),rawSource:digest(rawSource),raw:digest(outputs),projection:digest(projection)});return r;
}
export function verifyDrownedCity(f,p,g,l){
 const r=f.compatibility?.oceanContent,parent=parents.get(f),s=r?.projection;
 if(!parent||r?.world!=='W06'||r.seed!==parent.seed||r.floor!==parent.floor||r.sourceSha256!==parent.source||r.sourceSha256!==digest(p.source)||digest(r.rawSource)!==parent.rawSource||digest(r.rawOutputs)!==parent.raw||r.rawSource.outputsSha256!==parent.raw||r.projectionSha256!==parent.projection||digest(s)!==parent.projection||r.terrainSeal!==terrainFingerprint(f))fail('authentic Raw parent/source/projection/terrain differs');validateDrownedRaw(r.rawOutputs);
 if(g?.status!=='POSTWRITE_VERIFIED'||k1FinalMapSHA(f)!==g.finalMapSHA||g.spawn.y*64+g.spawn.x!==r.spawnIndex||g.target.y*64+g.target.x!==r.destinationIndex)fail('actual city Goal detached');
 for(const row of s.readonly)if(readOnlyKeys.some((k,n)=>f[k][row[0]]!==row[n+1]))fail('formal G33 water/K2 carrier changed');
 for(let i=0;i<4096;i++)if(f.biomeMap[i]!==s.biomeOwners[i])fail('formal patch-mosaic biome owner changed');
 for(const i of s.walls)if(!f.wallMask[i]||f.floorMask[i]||f.wallBindings[f.wallMaterialMap[i]]?.material!=='wall-stone')fail('real source-bounded masonry ruin erased');
 for(const i of s.breaches)if(!open(f,i))fail('real ruined-block breach blocked');
 for(const i of s.grid)if(!open(f,i)||!['surface-paved-road','surface-polished-stone'].includes(ground(f,i)))fail('world-origin twelve-cell street grid erased');
 for(const i of s.backstreet)if(!open(f,i)||ground(f,i)!=='surface-polished-stone')fail('genuine thin PL18 backstreet erased');
 for(const i of s.square.cells)if(!open(f,i)||ground(f,i)!=='surface-polished-stone')fail('open public civic square erased');
 for(const i of s.sandCells)if(ground(f,i)!=='surface-sand')fail('actual coast-driven sand intrusion erased');
 for(const i of s.kelp)if(!f.objectCollisionMask[i]||object(f,i)!=='core:obstacle-kelp-trunk')fail('actual mature marine kelp erased');
 for(const i of s.growth)if(f.decorationBindings[f.decorationMap[i]]?.asset!=='core:decor-seaweed')fail('actual marine growth erased');
 const d=distances(f,r.spawnIndex),biomes=new Map(),grounds={},coastBins={invaded:{cells:0,sum:0},retained:{cells:0,sum:0}};let water=0;
 for(let i=0;i<4096;i++){water+=Number(f.wallMask[i]&&f.wallBindings[f.wallMaterialMap[i]]?.material==='surface-deep-water-as-wall');if(open(f,i)&&d[i]>=0){biomes.set(f.biomeMap[i],(biomes.get(f.biomeMap[i])??0)+1);const m=ground(f,i);grounds[m]=(grounds[m]??0)+1;}}
 for(const[i,limit,invaded,owner]of s.habitat){if(Number(s.coastDistance[i]<=limit)!==invaded||f.biomeMap[i]!==owner||(ground(f,i)==='surface-sand')!==!!invaded)fail('true coast habitat law lost');const v=coastBins[invaded?'invaded':'retained'];v.cells++;v.sum+=s.coastDistance[i];}
 const physicalBiomes=Object.fromEntries(Object.entries(s.owners).map(([name,id])=>[name,{id,cells:0,walkable:0,grounds:{},seaweed:0,matureKelp:0,ruinWalls:0}]));for(let i=0;i<4096;i++){const b=Object.values(physicalBiomes).find(b=>b.id===f.biomeMap[i]);if(!b)continue;b.cells++;if(open(f,i)&&d[i]>=0){b.walkable++;const m=ground(f,i);b.grounds[m]=(b.grounds[m]??0)+1;}if(f.decorationBindings[f.decorationMap[i]]?.asset==='core:decor-seaweed')b.seaweed++;if(object(f,i)==='core:obstacle-kelp-trunk')b.matureKelp++;if(s.walls.includes(i))b.ruinWalls++;}
 const total=[...biomes.values()].reduce((a,b)=>a+b,0),proof=l?.landmarks?.find(x=>x.id===p.destinationLandmarkId);
 if(!proof?.reachable||object(f,r.destinationIndex)!==p.landmarkAsset||d[r.destinationIndex]<40||s.ruins.length<1||s.walls.length<8||s.backstreet.length!==s.sourceProjection.painted.length||s.grid.length<40||water<16||s.sandCells.length<16||[...biomes.values()].filter(n=>n/total>.03).length<3||s.roads.some(i=>!open(f,i)))fail('required public city/ruin/coast/three biomes missing '+JSON.stringify({distance:d[r.destinationIndex],water,biomes:[...biomes],ruins:s.ruins.length,sand:s.sandCells.length,rawMarked:s.sourceProjection.rawMarked.length,grid:s.grid.length,proof:proof?.reachable,asset:object(f,r.destinationIndex)}));
 return{status:'POSTWRITE_VERIFIED',world:'W06',floor:r.floor,chapter:r.chapter,terrainSeal:r.terrainSeal,sourceSha256:r.sourceSha256,rawSource:r.rawSource,projectionSha256:r.projectionSha256,sourceRooms:r.rawOutputs.rooms.value.items.length,sourceEdges:r.rawOutputs.tree.value.edges.length,rawMarked:s.sourceProjection.rawMarked.length,backstreetCells:s.backstreet.length,gridCells:s.grid.length,protectedK2Cells:s.roads.length,ruinedBlocks:s.ruins.length,openCourts:s.courts.length,masonryCells:s.walls.length,breachCells:s.breaches.length,sandCells:s.sandCells.length,marineGrowthCells:s.growth.length,matureKelp:s.kelp.length,optionalMarineGardens:s.optionalGardens.length,formalZoning:s.formalZoning,preservedFormalBiomeCells:4096,coastDistanceSource:'macro-landmass.coastDistance-reused',coastBins:Object.fromEntries(Object.entries(coastBins).map(([k,v])=>[k,{cells:v.cells,meanDistance:v.cells?v.sum/v.cells:null}])),waterCells:water,physicalBiomes,grounds,biomeCount:biomes.size,biomeShares:Object.fromEntries([...biomes].map(([id,n])=>[id,n/total])),places:[{id:p.destinationLandmarkId,index:r.destinationIndex,distance:d[r.destinationIndex],asset:object(f,r.destinationIndex),publicSquareCells:s.square.cells.length}],finalMapSha256:g.finalMapSHA};
}
