// G34 remains the land/district/valley/road carrier. Genuine PL41 feature nuclei
// seed irregular, permeable membrane chambers. Interiors, rather than merely
// the negative space between solid crystal bodies, form the discovery space.
import { normalizeBinding } from '../core-visuals/bindings.js';
import { canonicalMMESerialize, mmeSha256Hex } from './mme-contract.js';
import { k1FinalMapSHA } from './mme-k1-execution.js';
import { hash, field, palette, writable, open, paint, distances, terrainFingerprint, biomeOwners } from './mme-nature-fields.js';
const digest = v => mmeSha256Hex(canonicalMMESerialize(v));
const plain = v => JSON.parse(JSON.stringify(v, (_, x) => ArrayBuffer.isView(x) ? Array.from(x) : x));
const parents = new WeakMap(), LIMITS = { iterations:16, evaluations:128000, cells:20480, nodes:3 };
const fail = m => { const e = new Error(`T22 membrane: ${m}`); e.code='E_MICROSCOPIC_CONTENT'; throw e; };
const adjacent = i => [i%64 ? i-1 : -1, i%64<63 ? i+1 : -1, i>=64 ? i-64 : -1, i<4032 ? i+64 : -1].filter(j=>j>=0);
const around = (i, r) => { const out=[]; for(let y=Math.max(0,(i>>6)-r);y<=Math.min(63,(i>>6)+r);y++)for(let x=Math.max(0,i%64-r);x<=Math.min(63,i%64+r);x++)out.push(y*64+x);return out; };
const READONLY = ['floorMask','wallMask','floorMaterialMap','wallMaterialMap','biomeMap'];
function components(mask) { const seen=new Uint8Array(4096),out=[]; for(let i=0;i<4096;i++)if(mask[i]&&!seen[i]){const q=[i];seen[i]=1;for(let h=0;h<q.length;h++)for(const j of adjacent(q[h]))if(mask[j]&&!seen[j]){seen[j]=1;q.push(j);}out.push(q);}return out; }
function largest(f) { return components(Uint8Array.from({length:4096},(_,i)=>Number(open(f,i)))).sort((a,b)=>b.length-a.length||a[0]-b[0])[0]??[]; }
function canBlock(f,i) { const ring=adjacent(i).filter(j=>open(f,j)); if(ring.length<2)return false; const domain=new Set(around(i,2)),seen=new Set([ring[0]]),q=[ring[0]];for(let h=0;h<q.length;h++)for(const j of adjacent(q[h]))if(j!==i&&domain.has(j)&&open(f,j)&&!seen.has(j)){seen.add(j);q.push(j);}return ring.every(j=>seen.has(j)); }
function binding(f, kind, material, tint) { const v=normalizeBinding(kind,{materialSet:'yu-standard-tiles:standard-materials',material,appearance:{tint}}),table=f[`${kind}Bindings`];if(!table.length)table.push(null);let i=table.findIndex(x=>JSON.stringify(x)===JSON.stringify(v));if(i<0){if(table.length>=256)fail('material binding budget');i=table.length;table.push(v);}return i; }
export function validateCellRaw(outputs) {
 const z=outputs;
 if(z?.field?.type!=='scalar-field'||z?.seeds?.type!=='binary-mask'||z?.mask?.type!=='binary-mask'||[z.field,z.seeds,z.mask].some(t=>t.value.bounds.width!==64||t.value.bounds.height!==64||t.value.data.length!==4096)||z.field.value.algorithm!=='worley-noise'||z.field.value.frequency!==.1||z.field.value.jitter!==1||z.mask.value.algorithm!=='morphological-growth'||z.mask.value.iterations!==1||z.mask.value.operation!=='dilate')fail('original Worley/threshold/dilate outputs differ');
 for(let i=0;i<4096;i++){if(z.seeds.value.data[i]!==Number(z.field.value.data[i]>=.78))fail('strict nuclei detached from original Worley field');if(z.mask.value.data[i]!==Number(around(i,1).some(j=>z.seeds.value.data[j])))fail('grown body detached from original nuclei');}return z;
}
// Candidate ownership is only a domain hint. Physical enclosure, openings,
// connected interior and wall-chain continuity are independently read back from
// the actual collision grid. Labels alone cannot manufacture a chamber.
export function measureMembraneChamber(f,owner,site) {
 const region=[];for(let i=0;i<4096;i++)if(owner[i]===site)region.push(i);
 let perimeterEdges=0,closedEdges=0,openEdges=0;const core=[],rim=new Set();
 for(const i of region){const ns=adjacent(i);if(open(f,i)&&ns.every(j=>owner[j]===site&&open(f,j)))core.push(i);for(const j of ns)if(owner[j]!==site){perimeterEdges++;if(!open(f,i)||!open(f,j))closedEdges++;else openEdges++;for(const k of [i,j,...adjacent(i),...adjacent(j)])if(f.wallMask[k]&&f.wallBindings[f.wallMaterialMap[k]]?.material==='wall-root')rim.add(k);}}
 const seen=new Set();let longestMembraneChain=0;for(const i of rim)if(!seen.has(i)){const q=[i];seen.add(i);for(let h=0;h<q.length;h++)for(const j of adjacent(q[h]))if(rim.has(j)&&!seen.has(j)){seen.add(j);q.push(j);}longestMembraneChain=Math.max(longestMembraneChain,q.length);}
 const floorMask=Uint8Array.from({length:4096},(_,i)=>Number(owner[i]===site&&open(f,i))),interiors=components(floorMask),largestInteriorCells=Math.max(0,...interiors.map(a=>a.length));
 return{site,regionCells:region.length,largestInteriorCells,clearInteriorCells:core.length,perimeterEdges,closedEdges,openEdges,closedBoundaryRatio:perimeterEdges?closedEdges/perimeterEdges:0,longestMembraneChain,physical:largestInteriorCells>=12&&core.length>=4&&perimeterEdges>0&&closedEdges/perimeterEdges>=.5&&openEdges>0&&longestMembraneChain>=4};
}
export function produceCellMembranes(f,o) {
 const {profile,seed:s,floor}=o,w=o.typedSource;
 if(f.bounds.width!==64||f.bounds.height!==64||![1,2,3].includes(floor)||w?.binding?.bindingId!==profile.source.bindingId||w.binding.sourceRef!==profile.source.resourceRef||w.binding.executionContract?.purpose!=='preserve-raw'||Object.keys(w.binding.scope).length||Object.keys(w.binding.patchPolicy).length||w.executed.mode!=='raw'||w.executed.nodeOrder.join(',')!=='worley,threshold,grow'||w.executed.trace.some(x=>x.mode!=='raw')||digest(w.executed.budget.limits)!==digest(LIMITS)||Object.entries(w.executed.budget.usage).some(([k,v])=>v>w.executed.budget.limits[k]))fail('actual empty-scope bounded Raw PL41 invocation required');
 const outputs=validateCellRaw(w.executed.outputs),raw=plain(outputs),carrier=plain(o.plan?.settlementIntent),entrance=carrier?.anchors?.find(a=>a.id==='entrance');
 if(!entrance||!carrier.anchors.some(a=>a.id==='core')||!f.protectedRouteMask.some(Boolean))fail('formal G34 entrance/core/road carrier missing');
 const originalDistrict=Array.from(f.biomeMap),domain=largest(f),main=new Set(domain),owned=domain.filter(i=>writable(f,o,i)&&open(f,i)),allowed=new Set(owned),readonly=Array.from({length:4096},(_,i)=>allowed.has(i)?null:[i,...READONLY.map(k=>f[k][i])]).filter(Boolean);
 if(owned.length<500)fail('insufficient actual G34 writable chamber floor');
 const nuclei=components(outputs.seeds.value.data),sites=[];
 // Feature count and position come from the actual stochastic source. Closely
 // touching nuclei coalesce; there is no target room or object count.
 for(const group of nuclei){const center=group.slice().sort((a,b)=>outputs.field.value.data[b]-outputs.field.value.data[a]||a-b)[0];if(!main.has(center)||!o.landMask[center])continue;if(sites.some(p=>Math.hypot(p.center%64-center%64,(p.center>>6)-(center>>6))<4))continue;sites.push({center,seedCells:group,district:originalDistrict[center]});}
 if(sites.length<3)fail('source lacks spatially distinct G34 chamber nuclei');
 const owner=new Int16Array(4096).fill(-1),secondGap=new Float64Array(4096),wet=i=>field(f.bounds.x+i%64,f.bounds.y+(i>>6),s^22011,17);
 for(const i of domain){let first=Infinity,next=Infinity,id=-1;for(let n=0;n<sites.length;n++){const p=sites[n].center,d=Math.hypot(i%64-p%64,(i>>6)-(p>>6))+(originalDistrict[i]===sites[n].district?0:1.3);if(d<first){next=first;first=d;id=n;}else if(d<next)next=d;}owner[i]=id;secondGap[i]=next-first;}
 const p=palette(f),cytoplasm=binding(f,'floor','surface-polished-stone','#dba99e'),membraneFloor=binding(f,'floor','surface-moss','#ac657d'),nucleoplasm=binding(f,'floor','surface-sand','#efd5ac'),membraneWall=binding(f,'wall','wall-root','#743d64'),organelleWall=binding(f,'wall','wall-coral','#9e506b'),owners=biomeOwners(f,['cytoplasm','membrane','nucleoplasm']);
 // Host Voronoi biome membership remains an input and the actual owner is
 // retained: cells do not become a replacement uniform recoloured map.
 for(const i of owned)paint(f,i,originalDistrict[i]===owners.nucleoplasm?nucleoplasm:originalDistrict[i]===owners.membrane?membraneFloor:cytoplasm);
 const membraneCells=[],organelleCells=[],rejected=[],pores=[],boundary=new Set(owned.filter(i=>adjacent(i).some(j=>main.has(j)&&owner[j]!==owner[i])));
 const aperture=[.25,.1,.42][floor-1],thickness=[.68,1.4,.85][floor-1],membraneCandidates=owned.filter(i=>(boundary.has(i)||secondGap[i]<thickness)&&wet(i)*.6+outputs.field.value.data[i]*.4>aperture).sort((a,b)=>secondGap[a]-secondGap[b]||hash(a,22013,s)-hash(b,22013,s));
 // Each wall admission preserves all neighboring open connections locally.
 // Rejection leaves a pore; no post-hoc canonical route is carved.
 for(const i of membraneCandidates){if(f.protectedRouteMask[i]||adjacent(i).some(j=>f.protectedRouteMask[j])){pores.push(i);continue;}if(!canBlock(f,i)){pores.push(i);rejected.push(i);continue;}paint(f,i,membraneFloor,membraneWall);membraneCells.push(i);}
 const organelleCut=[.84,.59,.73][floor-1];
 for(const i of owned.slice().sort((a,b)=>outputs.field.value.data[b]-outputs.field.value.data[a]||a-b))if(open(f,i)&&outputs.mask.value.data[i]&&outputs.field.value.data[i]>organelleCut&&wet(i)>.25&&!adjacent(i).some(j=>f.protectedRouteMask[j])&&canBlock(f,i)){paint(f,i,cytoplasm,organelleWall);organelleCells.push(i);}
 // The formal G34 Voronoi assignment remains immutable in the Geography
 // view. The explicit T22 FinalMap projection gives its three habitats actual
 // spatial meaning: boundary sheath, nucleus-side lumen and outer cytoplasm.
 // No minimum cell quota or arbitrary relabelling repair is applied.
 const finalBiome=[];
 for(const i of owned){const habitat=secondGap[i]<2.3?'membrane':outputs.field.value.data[i]>.47?'nucleoplasm':'cytoplasm';f.biomeMap[i]=owners[habitat];finalBiome.push([i,owners[habitat]]);if(open(f,i))f.floorMaterialMap[i]=habitat==='membrane'?membraneFloor:habitat==='nucleoplasm'?nucleoplasm:cytoplasm;}
 const dmain=distances(f,domain.find(i=>open(f,i))),safe=owned.filter(i=>open(f,i)&&dmain[i]>=0&&adjacent(i).every(j=>open(f,j))),entryLocal={x:entrance.x-f.bounds.x,y:entrance.y-f.bounds.y};
 const entries=safe.slice().sort((a,b)=>Math.hypot(a%64-entryLocal.x,(a>>6)-entryLocal.y)-Math.hypot(b%64-entryLocal.x,(b>>6)-entryLocal.y)||a-b);
 if(!entries.length)fail('no clear formal entrance approach');const spawnIndex=entries[0],d=distances(f,spawnIndex),membraneSet=new Set(membraneCells),organelles=new Set(organelleCells),roomCounts=new Map();
 for(const i of owned)if(open(f,i)&&d[i]>=0)roomCounts.set(owner[i],(roomCounts.get(owner[i])??0)+1);
 const chamberGeometry=sites.map((_,site)=>measureMembraneChamber(f,owner,site));
 const context=i=>{const a=around(i,5);return{membranes:a.filter(j=>membraneSet.has(j)).length,organelles:a.filter(j=>organelles.has(j)).length,roomCells:roomCounts.get(owner[i])??0};};
 const targets=safe.filter(i=>d[i]>=44&&chamberGeometry[owner[i]].physical&&context(i).roomCells>=12&&context(i).membranes>=4).sort((a,b)=>{const ca=context(a),cb=context(b);return (cb.organelles*2+Math.min(cb.membranes,18)+wet(b)*8+hash(owner[b],22015,s)*4)-(ca.organelles*2+Math.min(ca.membranes,18)+wet(a)*8+hash(owner[a],22015,s)*4)||a-b;});
 const destinationIndex=targets[0];if(destinationIndex===undefined||membraneCells.length<16||organelleCells.length<8)fail('missing physical membrane chamber or distant nucleus vestibule '+JSON.stringify({safe:safe.length,targets:targets.length,membrane:membraneCells.length,organelle:organelleCells.length}));
 const nucleusOwner=owner[destinationIndex],nucleusRoom=owned.filter(i=>owner[i]===nucleusOwner&&open(f,i)&&d[i]>=0);
 const optionalPockets=[];for(let n=0;n<sites.length;n++){if(n===nucleusOwner)continue;const a=owned.filter(i=>owner[i]===n&&open(f,i)&&d[i]>=0);if(a.length<10||wet(sites[n].center)<.48||hash(n,22017,s)>.26)continue;optionalPockets.push({site:n,cells:a});}
 const film=p.decor('membrane-film'),cocoon=p.decor('small-cocoon'),tendril=p.decor('vein-tendril');
 for(const i of owned)if(open(f,i)&&i!==spawnIndex&&i!==destinationIndex){const near=adjacent(i).some(j=>membraneSet.has(j));if(near&&hash(i,22019,s)<.11)f.decorationMap[i]=film;else if(outputs.field.value.data[i]>.65&&wet(i)>.55&&hash(i,22021,s)<.035)f.decorationMap[i]=cocoon;else if(secondGap[i]<2&&hash(i,22023,s)<.025)f.decorationMap[i]=tendril;}
 for(const i of [spawnIndex,destinationIndex,...adjacent(destinationIndex)])f.decorationMap[i]=0;
 const projection={revision:profile.source.projectionRevision,carrier,originalDistrict,finalBiome,sites,chamberGeometry,owner:Array.from(owner),membraneCells,organelleCells,pores,readonly,aperture,thickness,organelleCut,nucleusOwner,nucleusRoom,optionalPockets,admission:{candidateMembraneCells:membraneCandidates.length,connectivityPores:rejected.length},semantics:'Actual PL41 nuclei produce cell-site partitioning; original G34 districts bias the partition. Permeable boundaries and source-grown organelles create chambers without carving a prescribed itinerary.'};
 const source={pipelineId:'PL41',bindingId:w.binding.bindingId,resourceRef:w.binding.sourceRef,sourceSeed:w.sourceSeed,nodeOrder:plain(w.executed.nodeOrder),trace:plain(w.executed.trace),work:plain(w.executed.budget.usage),limits:plain(w.executed.budget.limits),outputsSha256:digest(raw)};
 const r={schemaVersion:profile.schemaVersion,world:'W01',seed:s,floor,chapter:profile.chapters[floor-1],spawnIndex,destinationIndex,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices:{[profile.destinationLandmarkId]:destinationIndex},sourceSha256:digest(profile.source),rawSource:source,rawOutputs:raw,projection,projectionSha256:digest(projection),terrainSeal:terrainFingerprint(f)};
 f.compatibility={...f.compatibility,microscopicContent:r};parents.set(f,{seed:s,floor,profile:digest(profile),source:digest(source),raw:digest(raw),projection:r.projectionSha256});return r;
}
export function verifyCellMembranes(f,p,g,l) {
 const r=f.compatibility?.microscopicContent,parent=parents.get(f);
 if(!parent||r?.world!=='W01'||r.seed!==parent.seed||r.floor!==parent.floor||digest(p)!==parent.profile||r.sourceSha256!==digest(p.source)||digest(r.rawSource)!==parent.source||digest(r.rawOutputs)!==parent.raw||r.rawSource.outputsSha256!==parent.raw||digest(r.projection)!==parent.projection||r.projectionSha256!==parent.projection||r.terrainSeal!==terrainFingerprint(f))fail('original producer/source/projection/final terrain witness differs');validateCellRaw(r.rawOutputs);
 if(g?.status!=='POSTWRITE_VERIFIED'||k1FinalMapSHA(f)!==g.finalMapSHA||g.spawn.y*64+g.spawn.x!==r.spawnIndex||g.target.y*64+g.target.x!==r.destinationIndex)fail('actual Goal detached from membrane chambers');
 const object=f.objectBindings[f.objectMap[r.destinationIndex]]?.asset,proof=l?.landmarks?.find(x=>x.id===p.destinationLandmarkId);
 if(!proof?.reachable||object!==p.landmarkAsset)fail('physical nucleus focus or approach absent');
 for(const row of r.projection.readonly)if(READONLY.some((k,n)=>f[k][row[0]]!==row[n+1]))fail('formal G34 land/water/road carrier rewritten');
 for(const [i,owner]of r.projection.finalBiome)if(f.biomeMap[i]!==owner)fail('source-conditioned habitat owner changed');
 for(const i of r.projection.membraneCells)if(!f.wallMask[i]||f.floorMask[i]||f.wallBindings[f.wallMaterialMap[i]]?.material!=='wall-root')fail('physical membrane erased');
 for(const i of r.projection.organelleCells)if(!f.wallMask[i]||!r.rawOutputs.mask.value.data[i]||r.rawOutputs.field.value.data[i]<=r.projection.organelleCut||f.wallBindings[f.wallMaterialMap[i]]?.material!=='wall-coral')fail('source-grown physical organelle erased');
 const d=distances(f,r.spawnIndex),counts=new Map();let reachable=0;for(let i=0;i<4096;i++)if(open(f,i)&&d[i]>=0){reachable++;counts.set(f.biomeMap[i],(counts.get(f.biomeMap[i])??0)+1);}
 const chamber=measureMembraneChamber(f,r.projection.owner,r.projection.nucleusOwner);if(!chamber.physical)fail('FinalMap nucleus chamber has no enclosing membrane/opening/continuous wall/interior '+JSON.stringify(chamber));
 const roomCells=r.projection.nucleusRoom.filter(i=>i===r.destinationIndex||open(f,i)&&d[i]>=0),approaches=adjacent(r.destinationIndex).filter(i=>open(f,i)&&d[i]>=0);
 if(roomCells.length<12||approaches.length<2||g.playerBfs4Distance<40||r.projection.membraneCells.length<16||r.projection.organelleCells.length<8||[...counts.values()].filter(n=>n/reachable>=.03).length<3)fail('chamber/pores/distant approach/three significant Biomes absent '+JSON.stringify({roomCells:roomCells.length,approaches:approaches.length,biomes:[...counts],distance:g.playerBfs4Distance}));
 return{status:'POSTWRITE_VERIFIED',world:'W01',floor:r.floor,chapter:r.chapter,terrainSeal:r.terrainSeal,sourceSha256:r.sourceSha256,rawSource:r.rawSource,projectionSha256:r.projectionSha256,chamberSites:r.projection.sites.length,membraneCells:r.projection.membraneCells.length,organelleCells:r.projection.organelleCells.length,pores:r.projection.pores.length,nucleusRoomCells:roomCells.length,nucleusChamber:chamber,physicalChambers:r.projection.sites.map((_,site)=>measureMembraneChamber(f,r.projection.owner,site)).filter(c=>c.physical),optionalPockets:r.projection.optionalPockets.length,readonlyCarrierCells:r.projection.readonly.length,formalVoronoiInputCells:4096,finalBiomeProjectionCells:r.projection.finalBiome.length,biomeShares:Object.fromEntries([...counts].map(([id,n])=>[id,n/reachable])),biomeCount:counts.size,places:[{id:p.destinationLandmarkId,nameJa:p.places[0].nameJa,index:r.destinationIndex,reachable:true,distance:g.playerBfs4Distance}],biologicalSimulation:false};
}
