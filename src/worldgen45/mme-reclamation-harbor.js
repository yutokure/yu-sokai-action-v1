// T24 W03: the former port is an open coast-facing workplace. Shelter groves
// inhabit relaxed-site territories; the full mesh is a source for wind gaps,
// never a compulsory pavement network or a route carved toward a goal.
import { CORE_VISUAL_LIBRARY } from '../core-visuals/catalog.js';
import { normalizeBinding } from '../core-visuals/bindings.js';
import { palette, paint, hash, field, writable, open, biomeOwners, distances, terrainFingerprint } from './mme-nature-fields.js';
import { k1FinalMapSHA } from './mme-k1-execution.js';
import { shelterDigest as digest, harborPlain as plain, validateShelterRaw, validateShelterExecution, SHELTER_LIMITS } from './mme-reclamation-harbor-source.js';
const fail=m=>{const e=TypeError('T24 harbor shelter: '+m);e.code='E_RECLAMATION_CONTENT';throw e;};
const exact=(v,k)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===k.length&&k.every(k=>Object.hasOwn(v,k));
export function validateHarborShelter(p,id=null){
 if(!exact(p,['schemaVersion','world','geographyPreset','chapters','destinationLandmarkId','landmarkAsset','places','source'])||p.schemaVersion!=='t24-reclamation-content-v1'||p.world!=='W03'||p.geographyPreset!=='G32'||id&&id!=='mme-24-03'||p.chapters?.length!==3||p.chapters.some(s=>typeof s!=='string'||!s||s.length>80)||p.destinationLandmarkId!=='harbor-signal'||p.landmarkAsset!=='core:obstacle-temple-bell'||p.places?.length!==1||!exact(p.places[0],['id','nameJa','asset'])||p.places[0].id!==p.destinationLandmarkId||p.places[0].asset!==p.landmarkAsset||p.places[0].nameJa!=='林際の旧港鐘')fail('closed original harbor identity missing');
 const s=p.source;if(!exact(s,['pipelineId','bindingId','resourceRef','projectionRevision','file','fileSha256'])||s.pipelineId!=='PL17'||s.bindingId!=='w03-harbor-groves'||s.resourceRef!=='mega-mega-expansion-t24:pl17-harbor-groves'||s.projectionRevision!=='pl17-harbor-shelter-v1'||s.file!=='authoring/mme/pipelines/pipeline-library.v1.json'||s.fileSha256!=='a53146167f22e43f02cbaec630f5a0c6d9314f10cb944473a8bd1231817bfc4c')fail('original PL17 source identity missing');
 if(CORE_VISUAL_LIBRARY.asset(p.landmarkAsset)?.kind!=='object'||p.places.some(place=>CORE_VISUAL_LIBRARY.asset(place.asset)?.kind!=='object'))fail('actual Core object assets required');
 return p;
}
const all=()=>Array.from({length:4096},(_,i)=>i),adj=i=>[i%64?i-1:-1,i%64<63?i+1:-1,i>=64?i-64:-1,i<4032?i+64:-1].filter(i=>i>=0);
const square=(i,r)=>{const cells=[];for(let y=Math.max(0,(i>>6)-r);y<=Math.min(63,(i>>6)+r);y++)for(let x=Math.max(0,i%64-r);x<=Math.min(63,i%64+r);x++)cells.push(y*64+x);return cells;};
const taxi=(a,b)=>Math.abs(a%64-b%64)+Math.abs((a>>6)-(b>>6));
const channels=['floorMask','wallMask','objectCollisionMask','biomeMap','floorMaterialMap','wallMaterialMap','objectMap','decorationMap','protectedRouteMask'];
const state=(f,indices)=>digest(indices.map(i=>[i,...channels.map(k=>f[k][i])]));
const proofs=new WeakMap(),views=new WeakMap();
function distanceFrom(cells){const d=new Int16Array(4096).fill(127),q=[...cells];for(const i of q)d[i]=0;for(let h=0;h<q.length;h++)for(const j of adj(q[h]))if(d[j]>d[q[h]]+1){d[j]=d[q[h]]+1;q.push(j);}return d;}
function canBlock(f,cells){const block=new Set(cells),ring=[...new Set(cells.flatMap(adj).filter(i=>!block.has(i)&&open(f,i)))];if(!ring.length)return false;const seen=new Uint8Array(4096),q=[ring[0]];seen[q[0]]=1;for(let h=0;h<q.length;h++)for(const j of adj(q[h]))if(!block.has(j)&&!seen[j]&&open(f,j)){seen[j]=1;q.push(j);}return ring.every(i=>seen[i]);}
function binding(f,asset,collision='blocking'){const v=normalizeBinding('object',{asset,collision});if(!f.objectBindings.length)f.objectBindings.push(null);let i=f.objectBindings.findIndex((v2,n)=>n>0&&digest(v2)===digest(v));if(i<0){if(f.objectBindings.length>=256)fail('object binding budget');i=f.objectBindings.length;f.objectBindings.push(v);}return i;}
function geography(view,landMask){
 const macro=view?.landmassSnapshot,land=macro?.value?.data,coast=macro?.value?.coastDistances,natural=Object.entries(view?.primaryNaturalFeatures??{}),coastRow=natural.find(([id])=>id.endsWith('-k1-coast')),riverRow=natural.find(([id])=>id.endsWith('-k1-river')),roadRow=Object.entries(view?.secondaryFeatures??{}).find(([id])=>id.endsWith('-k2-road')),road=roadRow?.[1]?.value;
 if(macro?.type!=='binary-mask'||macro.value.kind!=='inland-sea'||land?.length!==4096||coast?.length!==4096||landMask?.length!==4096||Array.from(land).some((v,i)=>v!==landMask[i])||Array.from(coast).some(v=>!Number.isFinite(v)||v<0)||coastRow?.[1]?.value?.coastMask?.length!==4096||Array.from(coast).some((v,i)=>v!==coastRow[1].value.distanceToCoast[i])||riverRow?.[1]?.value?.distanceToRiver?.length!==4096||road?.raster?.data?.length!==4096||!road.count||!road.raster.data.some(Boolean)||road.repair.repairCount!==0)fail('formal G32 sea/coast/river/engineering authority missing');
 const fields={};for(const suffix of ['-elevation','-moisture','-x-delta-surface','-x-meander-n']){const row=Object.entries(view.fields??{}).find(([id])=>id.endsWith(suffix)),data=row?.[1]?.snapshot?.value?.data;if(data?.length!==4096||Array.from(data).some(v=>!Number.isFinite(v)))fail('formal field missing '+suffix);fields[suffix]={resource:row[0],data:Array.from(data)};}
 return{land:Array.from(land),coast:Array.from(coast),coastRecord:plain(coastRow),riverRecord:plain(riverRow),roadRecord:plain(roadRow),fields,formalAnchors:plain(view.settlementIntent?.anchors??[]),worldGeography:plain(view.worldGeography),ecologyStrategy:view.biomeArchitecture?.strategy};
}
export function shelterProjection(raw){
 const points=raw.graph.value.points,b=raw.mask.value.bounds,owner=new Int16Array(4096),siteDistance=new Float32Array(4096),edgeDistance=distanceFrom(all().filter(i=>raw.mask.value.data[i]));
 for(const i of all()){let chosen=0,best=Infinity;for(let k=0;k<points.length;k++){const p=points[k],d=(i%64+b.x-p.x)**2+((i>>6)+b.y-p.y)**2;if(d<best){best=d;chosen=k;}}owner[i]=chosen;siteDistance[i]=Math.sqrt(best);}
 return{owner,siteDistance,edgeDistance};
}
export function produceHarborShelter(f,o){
 const{profile,seed,floor,typedSource:w}=o;validateHarborShelter(profile);
 if(digest(f.bounds)!==digest({x:-32,y:-32,width:64,height:64})||![1,2,3].includes(floor)||w?.binding?.bindingId!==profile.source.bindingId||w.binding.sourceRef!==profile.source.resourceRef||w.binding.executionContract?.purpose!=='preserve-raw'||Object.keys(w.binding.scope).length||w.executed.nodeOrder.join(',')!=='poisson,lloyd,delaunay,paths,mask'||w.executed.trace.some(v=>v.mode!=='raw')||digest(w.executed.budget.limits)!==digest(SHELTER_LIMITS)||Object.entries(SHELTER_LIMITS).some(([k,v])=>w.executed.budget.usage[k]>v))fail('genuine bounded raw five-node PL17 required');
 validateShelterExecution(w.executed);const raw=plain(w.executed.outputs);const geo=geography(o.view,o.landMask),projection=shelterProjection(raw),initialOpen=all().filter(i=>open(f,i)),root=initialOpen.find(i=>f.protectedRouteMask[i])??initialOpen[0],connected=distances(f,root);
 const owned=Uint8Array.from(all(),i=>Number(writable(f,o,i)&&open(f,i)&&connected[i]>=0)),cells=all().filter(i=>owned[i]),readonly=all().filter(i=>!owned[i]),readonlyHash=state(f,readonly);
 const p=palette(f),sand=p.ground('surface-sand'),soil=p.ground('surface-dirt'),grass=p.ground('surface-grass'),moss=p.ground('surface-moss'),concrete=p.ground('surface-concrete'),metal=p.ground('surface-metal-floor'),bank=p.wall('wall-earth-bank'),fern=p.decor('fern'),pebble=p.decor('pebble-cluster'),crack=p.decor('vine-runner'),owners=biomeOwners(f,['mineral-shore','harbor-ground','shelter-forest']);
 const sites=raw.graph.value.points.map((v,n)=>({n,x:v.x+32,y:v.y+32,cells:cells.filter(i=>projection.owner[i]===n)}));
 const harbors=[];for(const site of sites){const near=site.cells.filter(i=>geo.coast[i]<=5&&geo.formalAnchors.some(a=>Math.hypot(i%64-(a.x+32),(i>>6)-(a.y+32))<=16));if(near.length<12)continue;const center=near.slice().sort((a,b)=>projection.siteDistance[a]-projection.siteDistance[b]||a-b)[0],ax=Math.abs(geo.coast[Math.min(4095,center+1)]-geo.coast[Math.max(0,center-1)])>=Math.abs(geo.coast[Math.min(4095,center+64)]-geo.coast[Math.max(0,center-64)])?'y':'x';const width=3+Math.floor(hash(site.n,24031,seed)*3),depth=3+Math.floor(hash(site.n,24032,seed)*3);
  const apron=site.cells.filter(i=>geo.coast[i]<=8&&Math.abs((ax==='x'?i%64:(i>>6))-(ax==='x'?center%64:(center>>6)))<=width&&Math.abs((ax==='x'?(i>>6):i%64)-(ax==='x'?(center>>6):center%64))<=depth);
  if(apron.length<12)continue;if(harbors.length&&hash(site.n,24033,seed)>.55)continue;harbors.push({site:site.n,center,axis:ax,width,depth,cells:apron});
 }
 if(!harbors.length)fail('actual sea-facing former work apron absent');
 const apronSet=new Set(harbors.flatMap(v=>v.cells)),shelterScore=i=>Math.min(geo.coast[i],16)*.12+geo.fields['-moisture'].data[i]*.8-projection.siteDistance[i]*.11+field(i%64,i>>6,seed^2403,17)*.9;
 const forestCells=cells.filter(i=>!apronSet.has(i)&&geo.coast[i]>2).sort((a,b)=>shelterScore(b)-shelterScore(a)||a-b).slice(0,Math.floor(cells.length*(.32+(floor-1)*.065))),forest=new Set(forestCells);
 const shoreCells=cells.filter(i=>!forest.has(i)&&!apronSet.has(i)).sort((a,b)=>geo.coast[a]-geo.coast[b]||projection.siteDistance[a]-projection.siteDistance[b]||a-b).slice(0,Math.floor(cells.length*.23)),shore=new Set(shoreCells),zones=new Int8Array(4096).fill(-1);
 const oldPaving=[],recoveringPaving=[],loadingSeams=[];
 for(const i of cells){const zone=forest.has(i)?2:shore.has(i)?0:1;zones[i]=zone;f.biomeMap[i]=owners[['mineral-shore','harbor-ground','shelter-forest'][zone]];let ground=zone===2?moss:zone===0?sand:grass;
  if(apronSet.has(i)){const h=harbors.find(h=>h.cells.includes(i)),along=h.axis==='x'?i%64:(i>>6),cross=h.axis==='x'?(i>>6):i%64,centerAlong=h.axis==='x'?h.center%64:(h.center>>6),centerCross=h.axis==='x'?(h.center>>6):h.center%64;
   const seam=Math.abs(cross-centerCross)===1&&Math.abs(along-centerAlong)<=h.width-1;
   const reclaimed=!seam&&geo.coast[i]>=3&&hash(i,24034,seed)<(floor-1)*.25;ground=seam?metal:reclaimed?soil:concrete;(reclaimed?recoveringPaving:oldPaving).push(i);if(seam)loadingSeams.push(i);
  }
  paint(f,i,ground,0,hash(i,24035,seed)<(zone===2?.15:zone===0?.035:.02)?zone===2?fern:zone===0?pebble:crack:0);
 }
 // Every complete source edge remains a provenance relation; only land-side
 // gaps are sampled as wind clearances. These do not become generic roads.
 const gapCells=cells.filter(i=>raw.mask.value.data[i]&&projection.siteDistance[i]>=3&&!apronSet.has(i)),gaps=new Set(gapCells),props=[],trees=[],rootBanks=[],rejections=[];
 const prop=(i,asset,record)=>{const footprint=CORE_VISUAL_LIBRARY.asset(asset).footprint.map(([x,y])=>({x:i%64+x,y:(i>>6)+y})).map(v=>v.x<64&&v.y<64?v.y*64+v.x:-1);if(footprint.some(j=>j<0||!owned[j]||!open(f,j)||f.objectMap[j]||record===trees&&gaps.has(j))||!canBlock(f,footprint))return false;f.objectMap[i]=binding(f,asset);for(const j of footprint){f.objectCollisionMask[j]=1;f.decorationMap[j]=0;}record.push({anchor:i,asset,cells:footprint});return true;};
 // Crane foundations are physical harbor structures separate from the bell
 // goal. At least one actual former work site must support one; no phantom
 // harbor is certified solely from metadata or from the required goal prop.
 for(const h of harbors){const candidates=h.cells.filter(i=>geo.coast[i]<=6&&square(i,1).every(j=>owned[j]&&apronSet.has(j))).sort((a,b)=>projection.siteDistance[a]-projection.siteDistance[b]||a-b);for(const i of candidates)if(prop(i,'core:obstacle-crane-base',props)){h.crane=i;break;}}
 if(!props.length)fail('old harbor lacks physical crane foundation on real land');
 for(const h of harbors)for(const i of h.cells)if(open(f,i)&&!loadingSeams.includes(i)&&adj(i).some(j=>!apronSet.has(j))&&hash(i,24036,seed)<.018)prop(i,'core:obstacle-barrel-stack',props);
 // Root banks grow around the true relaxed-site centre, leaving real graph
 // apertures and former work floors. Test the entire multi-cell obstruction
 // at once; physical disconnection is rejected without carving any repair.
 for(const site of sites){const rows=site.cells.filter(i=>forest.has(i)&&!gaps.has(i)&&!apronSet.has(i)&&open(f,i)&&projection.siteDistance[i]>=2.5&&projection.siteDistance[i]<3.4+(floor-1)*.7&&hash(i,24037,seed)<.30+(floor-1)*.17);if(rows.length<2)continue;if(!canBlock(f,rows)){rejections.push({site:site.n,reason:'root-bank-disconnect'});continue;}for(const i of rows)paint(f,i,moss,bank);rootBanks.push({site:site.n,cells:rows});}
 for(const i of forestCells)if(open(f,i)&&!gaps.has(i)&&!apronSet.has(i)&&projection.edgeDistance[i]>=1&&hash(i,24038,seed)<.05+floor*.018&&trees.every(t=>taxi(t.anchor,i)>=4))prop(i,'core:obstacle-conifer-tree',trees);
 if(trees.length<2||rootBanks.length<1)fail('genuine shelter forest absent');
 const safe=cells.filter(i=>open(f,i)&&!f.objectMap[i]&&square(i,1).length===9&&square(i,1).every(j=>owned[j]&&open(f,j))),treeDistance=distanceFrom(trees.flatMap(t=>t.cells)),apronDistance=distanceFrom(apronSet);
 const goals=safe.filter(i=>apronDistance[i]<=2&&treeDistance[i]<=8).sort((a,b)=>treeDistance[a]-treeDistance[b]||hash(a,24039,seed)-hash(b,24039,seed));
 let spawnIndex,destinationIndex;for(const target of goals){const d=distances(f,target),entry=safe.filter(i=>d[i]>=48&&geo.coast[i]<=8).sort((a,b)=>d[b]-d[a]||a-b)[0];if(entry!==undefined){destinationIndex=target;spawnIndex=entry;break;}}
 if(spawnIndex===undefined)fail('old harbor bell has no separated real coastal approach '+JSON.stringify({safe:safe.length,goals:goals.length,trees:trees.length,harbors:harbors.length}));
 const plinth=square(destinationIndex,1);for(const i of plinth){f.floorMaterialMap[i]=concrete;f.decorationMap[i]=0;}f.decorationMap[spawnIndex]=0;
 if(state(f,readonly)!==readonlyHash)fail('formal G32 readonly sea/K1/K2 changed');
 const layout={owned:Array.from(owned),readonly,readonlyHash,geography:geo,harbors,sites:sites.map(s=>({n:s.n,x:s.x,y:s.y})),zones:Array.from(zones),oldPaving,recoveringPaving,loadingSeams,forestCells,shoreCells,gapCells,props,trees,rootBanks,rejections,plinth,projection:plain(projection),finite:{maximumSiteCellTests:48*4096,maximumObjectCandidates:4096,maximumConnectivityVisits:4096*(8192+48),repairAttempts:0}};
 const rawSource={pipelineId:'PL17',resourceRef:w.binding.sourceRef,bindingId:w.binding.bindingId,sourceSeed:w.sourceSeed,nodeOrder:w.executed.nodeOrder,trace:plain(w.executed.trace),work:plain(w.executed.budget.usage),limits:SHELTER_LIMITS,outputsSha256:digest(raw),projectionRevision:profile.source.projectionRevision};
 const receipt={schemaVersion:profile.schemaVersion,world:'W03',seed,floor,chapter:profile.chapters[floor-1],spawnIndex,destinationIndex,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices:{[profile.destinationLandmarkId]:destinationIndex},terrainSeal:terrainFingerprint(f),sourceSha256:digest(profile.source),rawSource,rawOutputs:raw,layout,layoutHash:digest(layout),authority:'G32 original sea/coast/river/engineering remains readonly. Relaxed PL17 Voronoi territories carry distinct groves and coast-facing work aprons; true graph gaps stay open. Former work floors, loading seams and crane bases survive separately from the bell goal. Static spatial succession, no biology/time/tide simulation.'};
 const proof={receiptSha256:digest(receipt),layoutHash:receipt.layoutHash};proofs.set(f,proof);views.set(o.view,proof);f.compatibility={...f.compatibility,reclamationContent:receipt};return receipt;
}
export function verifyHarborShelter(f,p,goal,landmarks,w,floor,view){
 const r=f.compatibility?.reclamationContent,s=r?.layout,proof=proofs.get(f)??views.get(view);if(!r||!s||!proof||r.world!=='W03'||r.floor!==floor||r.chapter!==p.chapters[floor-1]||proof.receiptSha256!==digest(r)||digest(s)!==proof.layoutHash||r.sourceSha256!==digest(p.source)||r.terrainSeal!==terrainFingerprint(f)||goal?.status!=='POSTWRITE_VERIFIED'||k1FinalMapSHA(f)!==goal.finalMapSHA||goal.spawn.y*64+goal.spawn.x!==r.spawnIndex||goal.target.y*64+goal.target.x!==r.destinationIndex||!w||digest(plain(w.executed.outputs))!==r.rawSource.outputsSha256)fail('original source/Floor/terrain/goal parent differs');
 if(state(f,s.readonly)!==s.readonlyHash)fail('formal G32 authority overwritten');
 const raw=validateShelterRaw(r.rawOutputs),projection=shelterProjection(raw);if(digest(plain(projection))!==digest(s.projection)||digest(raw)!==r.rawSource.outputsSha256)fail('actual site/edge projection changed');
 for(const h of s.harbors)if(h.cells.some(i=>!s.owned[i]||projection.owner[i]!==h.site||s.geography.coast[i]>8)||h.crane!==undefined&&!s.props.some(v=>v.anchor===h.crane&&v.asset==='core:obstacle-crane-base'))fail('physical old harbor detached from original site or coast');
 for(const row of [...s.props,...s.trees])if(f.objectBindings[f.objectMap[row.anchor]]?.asset!==row.asset||row.cells.some(i=>!f.objectCollisionMask[i]))fail('real structure/tree footprint erased');
 for(const b of s.rootBanks)if(b.cells.some(i=>projection.owner[i]!==b.site||!f.wallMask[i]||f.wallBindings[f.wallMaterialMap[i]]?.material!=='wall-earth-bank'))fail('real shelter roots erased');
 if(s.gapCells.some(i=>!open(f,i)))fail('genuine graph wind gap blocked');
 const d=distances(f,r.spawnIndex),biomes=new Map();for(const i of all()){if(!s.geography.land[i]&&open(f,i))fail('original sea filled');if(open(f,i)&&d[i]>=0)biomes.set(f.biomeMap[i],(biomes.get(f.biomeMap[i])??0)+1);}
 const total=[...biomes.values()].reduce((a,b)=>a+b,0),landmark=landmarks?.landmarks?.find(v=>v.id===p.destinationLandmarkId);if(d[r.destinationIndex]<48||!landmark?.reachable||f.objectBindings[f.objectMap[r.destinationIndex]]?.asset!==p.landmarkAsset||[...biomes.values()].filter(v=>v/total>=.03).length<3||s.trees.length<2||!s.props.some(v=>v.asset==='core:obstacle-crane-base')||s.loadingSeams.length<8||s.plinth.some(i=>!open(f,i)))fail('required real harbor/forest/goal/three biomes missing');
 return{status:'POSTWRITE_VERIFIED',world:'W03',floor,chapter:r.chapter,terrainSeal:r.terrainSeal,sourceSha256:r.sourceSha256,finalMapSha256:goal.finalMapSHA,rawSource:r.rawSource,layoutHash:r.layoutHash,geographyHash:digest(s.geography),harborCount:s.harbors.length,apronCells:s.harbors.reduce((n,h)=>n+h.cells.length,0),oldPavingCells:s.oldPaving.length,recoveringPavingCells:s.recoveringPaving.length,loadingSeamCells:s.loadingSeams.length,forestFloorCells:s.forestCells.length,treeCount:s.trees.length,rootCollisionCells:s.rootBanks.reduce((n,v)=>n+v.cells.length,0),propCount:s.props.length,craneCount:s.props.filter(v=>v.asset==='core:obstacle-crane-base').length,windGapCells:s.gapCells.length,biomeCount:biomes.size,biomeShares:Object.fromEntries([...biomes].map(([id,n])=>[id,n/total])),places:[{id:p.destinationLandmarkId,index:r.destinationIndex,distance:d[r.destinationIndex],asset:p.landmarkAsset}],finite:s.finite,noTerrainRepair:true,noTimeSimulation:true};
}
