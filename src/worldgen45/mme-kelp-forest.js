// G23's actual sea-floor, abyss and K1 seamount ownership carry a PL04 kelp
// recruitment field. Mature patches come from the original threshold/grow;
// young canopy uses its continuous simplex field even when no peak reaches .8.
// Sandy negative space remains open between stands. No itinerary is carved.
import {normalizeBinding} from '../core-visuals/bindings.js';
import {canonicalMMESerialize,mmeSha256Hex} from './mme-contract.js';
import {k1FinalMapSHA} from './mme-k1-execution.js';
import {hash,field,palette,writable,paint,open,distances,selectJourney,terrainFingerprint,biomeOwners,sites,oval} from './mme-nature-fields.js';
const digest=v=>mmeSha256Hex(canonicalMMESerialize(v));
const plain=v=>JSON.parse(JSON.stringify(v,(k,x)=>ArrayBuffer.isView(x)?Array.from(x):x));
const fail=m=>{const e=Error(`T11 kelp forest: ${m}`);e.code='E_OCEAN_CONTENT';throw e;};
const exact=(p,k)=>p&&typeof p==='object'&&!Array.isArray(p)&&Object.keys(p).length===k.length&&k.every(x=>Object.hasOwn(p,x));
const parents=new WeakMap();
const ns=i=>[i%64?i-1:-1,i%64<63?i+1:-1,i>=64?i-64:-1,i<4032?i+64:-1].filter(j=>j>=0);
const around=(i,r)=>{const a=[];for(let y=Math.max(0,(i>>6)-r);y<=Math.min(63,(i>>6)+r);y++)for(let x=Math.max(0,i%64-r);x<=Math.min(63,i%64+r);x++)a.push(y*64+x);return a;};
const groundAt=(f,i)=>f.floorBindings[f.floorMaterialMap[i]]?.material;
const objectAt=(f,i)=>f.objectBindings[f.objectMap[i]]?.asset;
const readonlyKeys=['floorMask','wallMask','floorMaterialMap','wallMaterialMap','objectCollisionMask','objectMap'];
const limits={cells:30720,iterations:16,nodes:3};
export function validateKelpForest(p,id=null){
 if(!exact(p,['schemaVersion','world','geographyPreset','chapters','destinationLandmarkId','landmarkAsset','places','source'])||p.schemaVersion!=='t11-ocean-content-v1'||p.world!=='W02'||p.geographyPreset!=='G23'||id&&id!=='mme-11-02')fail('implemented W02/G23 identity required');
 if(!Array.isArray(p.chapters)||p.chapters.length!==3||p.chapters.some(x=>typeof x!=='string'||!x||x.length>80))fail('three bounded named distributions required');
 if(p.destinationLandmarkId!=='ancient-holdfast'||p.landmarkAsset!=='core:obstacle-kelp-trunk'||!Array.isArray(p.places)||p.places.length!==1||p.places.some(x=>!exact(x,['id','nameJa','asset'])||x.id!==p.destinationLandmarkId||x.asset!==p.landmarkAsset||typeof x.nameJa!=='string'||!x.nameJa||x.nameJa.length>80))fail('physical ancient holdfast focus required');
 const s=p.source;if(!exact(s,['pipelineId','file','fileSha256','bindingId','resourceRef','projectionRevision'])||s.pipelineId!=='PL04'||s.file!=='authoring/mme/pipelines/pipeline-library.v1.json'||!/^[a-f0-9]{64}$/.test(s.fileSha256)||s.bindingId!=='w02-kelp-recruitment'||s.resourceRef!=='mega-mega-expansion-t11:pl04-kelp-recruitment'||s.projectionRevision!=='pl04-kelp-canopy-v2')fail('genuine runtime PL04 recruitment source required');
 return p;
}
function distanceFrom(mask){const d=new Int16Array(4096).fill(127),q=[];for(let i=0;i<4096;i++)if(mask[i]){d[i]=0;q.push(i);}for(let h=0;h<q.length;h++)for(const j of ns(q[h]))if(d[j]>d[q[h]]+1){d[j]=d[q[h]]+1;q.push(j);}return d;}
function canBlock(f,i){const ring=ns(i).filter(j=>open(f,j)),domain=new Set(around(i,2)),q=ring.slice(0,1),seen=new Set(q);for(let h=0;h<q.length;h++)for(const j of ns(q[h]))if(j!==i&&domain.has(j)&&open(f,j)&&!seen.has(j)){seen.add(j);q.push(j);}return ring.length>0&&ring.every(j=>seen.has(j));}
function components(f){const ids=new Int16Array(4096).fill(-1),sizes=[];for(let i=0;i<4096;i++)if(ids[i]<0&&open(f,i)){const id=sizes.length,q=[i];ids[i]=id;for(let h=0;h<q.length;h++)for(const j of ns(q[h]))if(ids[j]<0&&open(f,j)){ids[j]=id;q.push(j);}sizes.push(q.length);}return{ids,sizes};}
function validateRaw(z){
 if(z?.field?.type!=='scalar-field'||z?.seeds?.type!=='binary-mask'||z?.mask?.type!=='binary-mask'||[z.field,z.seeds,z.mask].some(t=>t.value.bounds.width!==64||t.value.bounds.height!==64||t.value.data.length!==4096)||z.field.value.algorithm!=='simplex-noise'||z.field.value.frequency!==.12||z.mask.value.algorithm!=='morphological-growth'||z.mask.value.iterations!==1||z.mask.value.operation!=='dilate')fail('PL04 field/threshold/one-step-growth outputs differ');
 for(let i=0;i<4096;i++){
  if(z.seeds.value.data[i]!==Number(z.field.value.data[i]>=.8))fail('PL04 actual threshold is detached from simplex');
  const expected=around(i,1).some(j=>z.seeds.value.data[j]===1);if(z.mask.value.data[i]!==Number(expected))fail('PL04 actual Moore growth is detached from threshold');
 }
 return z;
}
function addGround(f,material,appearance){const b=normalizeBinding('floor',{materialSet:'yu-standard-tiles:standard-materials',material,appearance});let n=f.floorBindings.findIndex(x=>JSON.stringify(x)===JSON.stringify(b));if(n<0){n=f.floorBindings.length;f.floorBindings.push(b);}return n;}
function addKelp(f){const b=normalizeBinding('object',{asset:'core:obstacle-kelp-trunk',collision:'blocking'});if(!f.objectBindings.length)f.objectBindings.push(null);let n=f.objectBindings.findIndex(x=>JSON.stringify(x)===JSON.stringify(b));if(n<0){n=f.objectBindings.length;f.objectBindings.push(b);}return n;}
export function produceKelpForest(f,o){
 const {profile,seed:s,floor}=o,w=o.typedSource;
 if(f.bounds.width!==64||f.bounds.height!==64||![1,2,3].includes(floor)||w?.binding?.bindingId!==profile.source.bindingId||w.binding.sourceRef!==profile.source.resourceRef||w.binding.executionContract?.purpose!=='preserve-raw'||Object.keys(w.binding.scope).length||Object.keys(w.binding.patchPolicy).length||w.executed.mode!=='raw'||w.executed.nodeOrder.join(',')!=='simplex,threshold,grow'||w.executed.trace.some(x=>x.mode!=='raw')||digest(w.executed.budget.limits)!==digest(limits)||Object.entries(limits).some(([k,v])=>w.executed.budget.usage[k]>v))fail('actual empty-scope bounded Raw PL04 invocation required');
 const outputs=validateRaw(w.executed.outputs),raw=plain(outputs),cells=Array.from({length:4096},(_,i)=>i).filter(i=>writable(f,o,i)&&open(f,i)),owned=new Set(cells);
 if(cells.length<400)fail('G23 has insufficient unreserved sea floor');
 const readonly=Array.from({length:4096},(_,i)=>owned.has(i)?null:[i,...readonlyKeys.map(k=>f[k][i])]).filter(Boolean);
 const water=Uint8Array.from(o.landMask,x=>Number(!x)),abyssDistance=distanceFrom(water),matureDistance=distanceFrom(outputs.mask.value.data);
 const elevationEntry=Object.entries(o.view.fieldSnapshots).find(([id,x])=>id.endsWith('-elevation')||x.value.kind==='elevation'||x.value.fieldKind==='elevation')?.[1];
 // Geological depth is read from actual G23 elevation where exposed; distance
 // to its genuine abyss also modulates settlement, never replacement water.
 if(!elevationEntry||elevationEntry.value.data.length!==4096)fail('actual G23 elevation field required');
 const elevation=elevationEntry.value.data;
 const current=hash(120,71,s)*Math.PI*2,c=Math.cos(current),sn=Math.sin(current),phase=hash(121,71,s)*Math.PI*2;
 const suitability=i=>outputs.field.value.data[i]*.74+Math.min(7,matureDistance[i])*(-.013)+Math.min(12,abyssDistance[i])*.008+elevation[i]*.13;
 const ranked=cells.slice().sort((a,b)=>suitability(a)-suitability(b)||a-b),canopyThreshold=suitability(ranked[Math.floor(ranked.length*[.49,.35,.53][floor-1])]),meadowThreshold=suitability(ranked[Math.floor(ranked.length*.19)]);
 const p=palette(f),sand=addGround(f,'surface-sand',{hsv:{hue:7,saturation:.35,value:1.01},tint:'#b9d7d9'}),bed=addGround(f,'surface-moss',{hsv:{hue:64,saturation:.51,value:.66},tint:'#99cbc2'}),fringe=addGround(f,'surface-gravel',{hsv:{hue:18,saturation:.53,value:.83},tint:'#a7d4d3'}),kelp=addKelp(f),shell=p.decor('seashell-scatter'),weed=p.decor('seaweed'),pearl=p.decor('pearl-shell'),star=p.decor('starfish');
 const owners=biomeOwners(f,['kelp-meadow','lagoon-sand','mineral-bed']),canopy=new Uint8Array(4096),scour=new Uint8Array(4096),trunks=[];
 for(const i of cells){const x=i%64,y=i>>6,suit=suitability(i),cross=-x*sn+y*c,along=x*c+y*sn;
  // Sand tongues wander and split with the actual simplex recruitment field;
  // this is a spatial probability law, not a preselected passage itinerary.
  const wash=Math.abs(Math.sin(cross*.16+phase+Math.sin(along*.075)*.8+outputs.field.value.data[i]*1.5));
  scour[i]=Number(wash<[.18,.12,.29][floor-1]&&outputs.mask.value.data[i]===0);
  canopy[i]=Number(suit>=canopyThreshold&&!scour[i]);
  const kind=canopy[i]?'kelp-meadow':suit<meadowThreshold||abyssDistance[i]<3?'mineral-bed':'lagoon-sand';
  paint(f,i,canopy[i]?bed:kind==='mineral-bed'?fringe:sand,0,0);f.biomeMap[i]=owners[kind];
 }
 // Trunks are recognizable physical blockers, never phantom metadata walls.
 // Local accretion preserves paths already present around each new plant.
 const component=components(f),main=component.sizes.indexOf(Math.max(...component.sizes));let totalOpen=component.sizes.reduce((a,b)=>a+b,0);
 const minimumMainRegionShare=o.qualityThresholds?.minimumLargestRegionRatio;
 if(!Number.isFinite(minimumMainRegionShare)||minimumMainRegionShare<=0||minimumMainRegionShare>.35)fail('unchanged Host formal-topology quality threshold required');
 const growthMainRegionShare=minimumMainRegionShare+.001;
 const candidates=cells.filter(i=>canopy[i]&&ns(i).filter(j=>canopy[j]).length>=2&&hash(i,125,s)<[.32,.45,.24][floor-1]).sort((a,b)=>hash(a,124,s)-hash(b,124,s));
 for(let pass=0;pass<2;pass++)for(const i of candidates)if(!f.objectCollisionMask[i]&&canBlock(f,i)){
  // Use the unchanged Host threshold derived from actual formal topology.
  // Most shelves require .35; naturally split shelves retain their original
  // formal expectation. A fixed .35 assumption would forbid their real forest.
  if(component.ids[i]===main&&(component.sizes[main]-1)/(totalOpen-1)<growthMainRegionShare)continue;
  f.objectMap[i]=kelp;f.objectCollisionMask[i]=1;trunks.push(i);component.sizes[component.ids[i]]--;totalOpen--;
 }
 // Optional pale shell washouts occur on sandy gaps near canopy, while small
 // young shoots follow the forest edge. They may be absent, single or plural.
 const washouts=[];
 for(const a of sites(s^11871,['shell-washout'],9)){const center=Math.round(a.y)*64+Math.round(a.x);if(!owned.has(center)||canopy[center]||abyssDistance[center]<4||!around(center,5).some(i=>canopy[i])||hash(center,126,s)<.38)continue;
  const shape={...a,rx:a.rx*.6,ry:a.ry*.45,angle:current},drawn=[];
  for(const i of around(center,6))if(owned.has(i)&&open(f,i)&&!canopy[i]&&oval(i%64,i>>6,shape)<1){f.decorationMap[i]=hash(i,127,s)<.22?pearl:shell;drawn.push(i);}
  if(drawn.length)washouts.push({center,shape,cells:drawn});
 }
 for(const i of cells)if(open(f,i)&&!f.decorationMap[i]){const n=ns(i).filter(j=>canopy[j]).length;if(canopy[i]&&hash(i,128,s)<.25||!canopy[i]&&n&&hash(i,129,s)<.15)f.decorationMap[i]=weed;else if(!canopy[i]&&hash(i,130,s)<.025)f.decorationMap[i]=hash(i,131,s)<.4?star:shell;}
 const initial=selectJourney(f,o,()=>0,0),probe=distances(f,initial.spawnIndex),safe=cells.filter(i=>open(f,i)&&probe[i]>=0&&ns(i).every(j=>open(f,j)));
 const countNear=(i,r)=>around(i,r).filter(j=>f.objectCollisionMask[j]&&objectAt(f,j)==='core:obstacle-kelp-trunk').length;
 // Arrival at a generated forest margin reveals both canopy and pale sand.
 const entries=safe.filter(i=>!canopy[i]&&countNear(i,5)>=3),focus=safe.filter(i=>countNear(i,5)>=5).sort((a,b)=>suitability(b)-suitability(a)||a-b);
 let spawn,destination;
 // Select an actual feasible pair from the completed landscape. A one-sided
 // entry guess can otherwise discard a perfectly good far sanctuary.
 for(const target of focus){const d=distances(f,target),entry=entries.filter(i=>d[i]>=40).sort((a,b)=>Math.abs(d[a]-72)-Math.abs(d[b]-72)||hash(a,132,s)-hash(b,132,s))[0];if(entry!==undefined){spawn=entry;destination=target;break;}}
 if(spawn===undefined||destination===undefined||trunks.length<24)fail('no distant physical kelp entry/sanctuary pair '+JSON.stringify({trunks:trunks.length,mainTrunks:trunks.filter(i=>component.ids[i]===main).length,safe:safe.length,entries:entries.length,focus:focus.length,mainSize:component.sizes[main],totalOpen}));
 for(const i of[spawn,destination])f.decorationMap[i]=0;
 const projection={revision:profile.source.projectionRevision,current,phase,canopyThreshold,meadowThreshold,minimumMainRegionShare,growthMainRegionShare,canopy:Array.from(canopy),scour:Array.from(scour),matureDistance:Array.from(matureDistance),abyssDistance:Array.from(abyssDistance),trunks,washouts,readonly};
 const rawSource={pipelineId:'PL04',bindingId:w.binding.bindingId,resourceRef:w.binding.sourceRef,sourceSeed:w.sourceSeed,nodeOrder:plain(w.executed.nodeOrder),trace:plain(w.executed.trace),work:plain(w.executed.budget.usage),outputsSha256:digest(raw)};
 const r={schemaVersion:profile.schemaVersion,world:'W02',seed:s,floor,chapter:profile.chapters[floor-1],spawnIndex:spawn,destinationIndex:destination,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices:{[profile.destinationLandmarkId]:destination},sourceSha256:digest(profile.source),terrainSeal:terrainFingerprint(f),rawSource,rawOutputs:raw,projection,projectionSha256:digest(projection),semantics:'G23 sea-floor/abyss/K1 carrier retained; genuine PL04 sparse mature recruitment plus its continuous field for young canopy; conditional current-scoured sand negative space; generated kelp-edge entry and sanctuary, no fixed itinerary or diving'};
 f.compatibility={...f.compatibility,oceanContent:r};parents.set(f,{seed:s,floor,sourceSha256:r.sourceSha256,rawSourceSha256:digest(rawSource),rawOutputsSha256:rawSource.outputsSha256,projectionSha256:r.projectionSha256});return r;
}
export function verifyKelpForest(f,p,g,l){
 const r=f.compatibility?.oceanContent,parent=parents.get(f);
 if(!parent||r?.world!=='W02'||r.seed!==parent.seed||r.floor!==parent.floor||r.sourceSha256!==parent.sourceSha256||r.sourceSha256!==digest(p.source)||digest(r.rawSource)!==parent.rawSourceSha256||digest(r.rawOutputs)!==parent.rawOutputsSha256||r.rawSource.outputsSha256!==parent.rawOutputsSha256||r.projectionSha256!==parent.projectionSha256||digest(r.projection)!==parent.projectionSha256||r.terrainSeal!==terrainFingerprint(f))fail('actual Raw parent/source/projection/terrain witness differs');
 validateRaw(r.rawOutputs);
 if(g?.status!=='POSTWRITE_VERIFIED'||k1FinalMapSHA(f)!==g.finalMapSHA||g.spawn.y*64+g.spawn.x!==r.spawnIndex||g.target.y*64+g.target.x!==r.destinationIndex)fail('actual Goal detached from kelp landscape');
 for(const row of r.projection.readonly)if(readonlyKeys.some((k,n)=>f[k][row[0]]!==row[n+1]))fail('formal G23 water/K1 carrier was rewritten');
 for(const i of r.projection.trunks)if(!f.objectCollisionMask[i]||objectAt(f,i)!=='core:obstacle-kelp-trunk'||!r.projection.canopy[i])fail('actual source-conditioned kelp trunk lost');
 const d=distances(f,r.spawnIndex),owners=new Map(),grounds={};let kelp=0,sand=0,deep=0,sourceCanopy=0;
 for(let i=0;i<4096;i++){
  if(open(f,i)&&d[i]>=0){owners.set(f.biomeMap[i],(owners.get(f.biomeMap[i])??0)+1);const m=groundAt(f,i);grounds[m]=(grounds[m]??0)+1;sand+=Number(m==='surface-sand');}
  kelp+=Number(f.objectCollisionMask[i]&&objectAt(f,i)==='core:obstacle-kelp-trunk');deep+=Number(f.wallMask[i]&&f.wallBindings[f.wallMaterialMap[i]]?.material==='surface-deep-water-as-wall');sourceCanopy+=Number(r.projection.canopy[i]&&r.rawOutputs.mask.value.data[i]);
 }
 const total=[...owners.values()].reduce((a,b)=>a+b,0),proof=l?.landmarks?.find(x=>x.id===p.destinationLandmarkId),nearby=around(r.destinationIndex,5).filter(i=>f.objectCollisionMask[i]&&objectAt(f,i)==='core:obstacle-kelp-trunk').length;
 if(!proof?.reachable||objectAt(f,r.destinationIndex)!==p.landmarkAsset||d[r.destinationIndex]<40||nearby<5||kelp<24||sand<64||[...owners.values()].filter(n=>n/total>.03).length<3)fail('physical kelp/sand/biomes or ancient holdfast missing '+JSON.stringify({kelp,sand,deep,nearby,owners:[...owners],distance:d[r.destinationIndex]}));
 return{status:'POSTWRITE_VERIFIED',world:'W02',floor:r.floor,chapter:r.chapter,terrainSeal:r.terrainSeal,sourceSha256:r.sourceSha256,rawSource:r.rawSource,projectionSha256:r.projectionSha256,kelpTrunks:kelp,canopyCells:r.projection.canopy.reduce((a,b)=>a+b,0),scourCells:r.projection.scour.reduce((a,b)=>a+b,0),matureRecruitmentCells:r.rawOutputs.mask.value.data.reduce((a,b)=>a+b,0),sourceCanopyCells:sourceCanopy,abyssCells:deep,readonlyCarrierCells:r.projection.readonly.length,grounds,biomeCount:owners.size,biomeShares:Object.fromEntries([...owners].map(([id,n])=>[id,n/total])),optionalShellWashouts:r.projection.washouts.length,places:[{id:p.destinationLandmarkId,nameJa:p.places[0].nameJa,index:r.destinationIndex,distance:d[r.destinationIndex],asset:objectAt(f,r.destinationIndex),nearbyKelpTrunks:nearby}],finalMapSha256:g.finalMapSHA};
}
