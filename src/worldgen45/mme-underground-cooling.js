// G19's valley and notched rims remain upstream owners. The genuine PL08 walk
// and its dilation are different geological bands, not a goal-directed tunnel.
import {canonicalMMESerialize,mmeSha256Hex} from './mme-contract.js';
import {k1FinalMapSHA} from './mme-k1-execution.js';
import {palette,paint,open,hash,field,biomeOwners,distances,terrainFingerprint} from './mme-nature-fields.js';
const digest=v=>mmeSha256Hex(canonicalMMESerialize(v));
const plain=v=>JSON.parse(JSON.stringify(v,(_,x)=>ArrayBuffer.isView(x)?Array.from(x):x));
const fail=m=>{const e=Error('T12 cooling: '+m);e.code='E_UNDERGROUND_CONTENT';throw e;};
const exact=(v,ks)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===ks.length&&ks.every(k=>Object.hasOwn(v,k));
export const coolingNeighbours=i=>[i%64?i-1:-1,i%64<63?i+1:-1,i>=64?i-64:-1,i<4032?i+64:-1].filter(j=>j>=0);
const around=(i,r)=>{const a=[];for(let y=Math.max(0,(i>>6)-r);y<=Math.min(63,(i>>6)+r);y++)for(let x=Math.max(0,i%64-r);x<=Math.min(63,i%64+r);x++)a.push(y*64+x);return a;};
export const coolingWritable=(f,o,i)=>i%64>0&&i%64<63&&(i>>6)>0&&(i>>6)<63&&o.landMask[i]&&!o.semanticMask[i]&&!f.protectedRouteMask[i];
const snapshot=(f,i)=>[f.floorMask[i],f.wallMask[i],f.objectCollisionMask[i],f.floorMaterialMap[i],f.wallMaterialMap[i],f.biomeMap[i]];
const material=(f,i)=>f.floorBindings[f.floorMaterialMap[i]]?.material;
export function validateUndergroundCooling(p,id=null){
 if(!exact(p,['schemaVersion','world','geographyPreset','chapters','destinationLandmarkId','landmarkAsset','places','source'])||p.schemaVersion!=='t12-underground-content-v1'||p.world!=='W05'||p.geographyPreset!=='G19'||id&&id!=='mme-12-05')fail('official World/G19 identity differs');
 if(!Array.isArray(p.chapters)||p.chapters.length!==3||p.chapters.some(v=>typeof v!=='string'||!v||v.length>80))fail('three finite Depth chapters required');
 if(p.destinationLandmarkId!=='cooling-monolith'||p.landmarkAsset!=='core:obstacle-standing-stone'||!Array.isArray(p.places)||p.places.length!==1||!exact(p.places[0],['id','nameJa','asset'])||p.places[0].id!==p.destinationLandmarkId||p.places[0].asset!==p.landmarkAsset||typeof p.places[0].nameJa!=='string'||!p.places[0].nameJa)fail('physical cooling monolith required');
 const s=p.source;if(!exact(s,['pipelineId','file','fileSha256','bindingId','resourceRef','projectionRevision'])||s.pipelineId!=='PL08'||s.file!=='authoring/mme/pipelines/pipeline-library.v1.json'||!/^[a-f0-9]{64}$/.test(s.fileSha256)||s.bindingId!=='w05-cooling-trail'||s.resourceRef!=='mega-mega-expansion-t12:pl08-cooling-trail'||s.projectionRevision!=='pl08-cooling-rind-v2')fail('genuine PL08 source identity required');return p;
}
export function coolingDistance(mask){const d=new Int16Array(4096).fill(127),q=[];for(let i=0;i<4096;i++)if(mask[i]){d[i]=0;q.push(i);}for(let h=0;h<q.length;h++)for(const j of coolingNeighbours(q[h]))if(d[j]>d[q[h]]+1){d[j]=d[q[h]]+1;q.push(j);}return d;}
export function coolingComponents(f){const seen=new Uint8Array(4096),out=[];for(let i=0;i<4096;i++)if(open(f,i)&&!seen[i]){const q=[i];seen[i]=1;for(let h=0;h<q.length;h++)for(const j of coolingNeighbours(q[h]))if(open(f,j)&&!seen[j]){seen[j]=1;q.push(j);}out.push(q);}return out;}
function actualSource(p,w){
 if(w?.binding?.bindingId!==p.source.bindingId||w.binding.sourceRef!==p.source.resourceRef||Object.keys(w.binding.scope).length||Object.keys(w.binding.patchPolicy).length||w.binding.executionContract?.purpose!=='preserve-raw'||w.executed?.mode!=='raw'||w.executed.context?.generationIdentityVersion!=='mme-generation-v2')fail('actual empty-scope Raw PL08 source missing');
 if(w.executed.context.bounds?.width!==64||w.executed.context.bounds?.height!==64)fail('actual PL08 bounds differ');
 const out=w.executed.outputs;for(const key of ['mask','walk'])if(out[key]?.type!=='binary-mask'||out[key].value.width!==64||out[key].value.height!==64||out[key].value.data.length!==4096||out[key].value.data.some(v=>v!==0&&v!==1))fail('actual PL08 binary readouts missing');
 if(['mask','walk'].some(key=>digest(out[key].value.bounds)!==digest(w.executed.context.bounds)))fail('actual PL08 bounds differ');
 if(w.executed.nodeOrder.join(',')!=='walk,grow')fail('actual PL08 graph differs');
 for(let i=0;i<4096;i++)if(out.mask.value.data[i]!==Number(around(i,1).some(j=>out.walk.value.data[j])))fail('actual PL08 Moore dilation relation differs');
 return w;
}
const rawReceipt=w=>({pipelineId:'PL08',bindingId:w.binding.bindingId,resourceRef:w.binding.sourceRef,sourceSeed:w.sourceSeed,nodeOrder:w.executed.nodeOrder,trace:plain(w.executed.trace),work:plain(w.executed.budget.usage),context:plain(w.executed.context),outputsSha256:digest(plain(w.executed.outputs))});
export function coolingPlaceGeometry(f,i,rawMask,rawWalk){const near=around(i,4);return {erodedCoreCells:near.filter(j=>rawWalk[j]&&open(f,j)&&material(f,j)==='surface-ash').length,cooledRindCells:near.filter(j=>rawMask[j]&&!rawWalk[j]&&open(f,j)&&material(f,j)==='surface-polished-stone').length,volcanicWallCells:near.filter(j=>f.wallMask[j]&&f.wallBindings[f.wallMaterialMap[j]]?.material==='wall-volcanic').length};}
export function produceUndergroundCooling(f,o){
 const {profile,seed,floor}=o;validateUndergroundCooling(profile);if(f.bounds.width!==64||f.bounds.height!==64||![1,2,3].includes(floor))fail('finite64-cell three-Floor cooling cave required');
 const w=actualSource(profile,o.typedSource),rawMask=Array.from(w.executed.outputs.mask.value.data),rawWalk=Array.from(w.executed.outputs.walk.value.data),sourceDistance=Array.from(coolingDistance(rawMask));
 const entry=Object.entries(o.view.fieldSnapshots).find(([id,v])=>/driver$/.test(id)||(v.value??v).field==='driver'),driver=Array.from((entry?.[1].value??entry?.[1])?.data??[]);
 if(driver.length!==4096||driver.some(v=>!Number.isFinite(v)))fail('actual G19 structural driver missing');
 const cells=Array.from({length:4096},(_,i)=>i).filter(i=>coolingWritable(f,o,i)),owned=Array.from({length:4096},(_,i)=>i).filter(i=>!coolingWritable(f,o,i)),ownershipWitness=owned.map(i=>[i,...snapshot(f,i)]);
 if(cells.length<500||!owned.some(i=>o.semanticMask[i]))fail('actual G19 canyon ownership missing');
 const p=palette(f),ash=p.ground('surface-ash'),rind=p.ground('surface-polished-stone'),scree=p.ground('surface-rough-rock'),volcanic=p.wall('wall-volcanic'),rock=p.wall('wall-cave-rock'),pebbles=p.decor('pebble-cluster'),rubble=p.decor('rubble'),owners=biomeOwners(f,['clinker-trace','basalt-crust','oxidized-scree']);
 const original=coolingComponents(f),originalLargest=Math.max(...original.map(c=>c.length)),originalTotal=original.reduce((n,c)=>n+c.length,0);
 for(const i of cells)paint(f,i,rawWalk[i]?ash:rawMask[i]?rind:scree);
 const banks=coolingComponents(f),initialMajor=banks.reduce((a,b)=>a.length>=b.length?a:b,[]),remainingMajor=initialMajor.length,remainingTotal=banks.reduce((n,c)=>n+c.length,0);
 const initial=originalLargest*remainingTotal>remainingMajor*originalTotal?{largest:originalLargest,total:originalTotal}:{largest:remainingMajor,total:remainingTotal},dominanceBasis=initial.largest*100>initial.total*35?{largest:35,total:100}:initial;
 // The outer cooling shelf retreats with depth. The genuine grown trail is
 // never closed. Ordinary exterior cells have no all-neighbour connectivity
 // obligation: keeping them would create arbitrary straight skeletons.
 const radius=4-floor,wallIndices=[],hotWallIndices=[];
 const candidates=cells.filter(i=>!rawMask[i]&&sourceDistance[i]>radius);
 for(const i of candidates){const hot=sourceDistance[i]<=radius+3&&field(i%64,i>>6,seed^12517,10)>.48-.08*(floor-1);paint(f,i,scree,hot?volcanic:rock);wallIndices.push(i);if(hot)hotWallIndices.push(i);}
 const finalBanks=coolingComponents(f),major=finalBanks.reduce((a,b)=>a.length>=b.length?a:b,[]),totalOpen=finalBanks.reduce((n,c)=>n+c.length,0),habitatThresholds=[];
 if(major.length*dominanceBasis.total<dominanceBasis.largest*totalOpen)fail('exact exterior shell cannot preserve actual broad-bank share');
 // Explicit World-only Biomes: a geological source-distance ranking determines
 // cool crust vs oxidized talus; the raw eroded core remains an ash trace.
 for(const bank of finalBanks){const editable=bank.filter(i=>coolingWritable(f,o,i)),rank=editable.slice().sort((a,b)=>sourceDistance[a]-sourceDistance[b]||driver[a]-driver[b]||a-b),core=new Set(editable.filter(i=>rawWalk[i]));
  const nonCore=rank.filter(i=>!core.has(i)),crust=new Set(nonCore.slice(0,Math.floor(nonCore.length*.54)));
  // Connected components can miss the source; geological ash pockets in those
  // banks use a local driver quantile rather than adding fake source cells.
  const ashHabitat=new Set(core.size>=editable.length*.12?core:editable.slice().sort((a,b)=>driver[a]-driver[b]||a-b).slice(0,Math.floor(editable.length*.22)));
  for(const i of editable)f.biomeMap[i]=owners[ashHabitat.has(i)?'clinker-trace':crust.has(i)?'basalt-crust':'oxidized-scree'];
  habitatThresholds.push({cells:bank.length,editable:editable.length,core:core.size,ashHabitat:ashHabitat.size,crust:crust.size});
 }
 let journey;const geometry=new Map(),geo=i=>{if(!geometry.has(i))geometry.set(i,coolingPlaceGeometry(f,i,rawMask,rawWalk));return geometry.get(i);};
 for(const bank of finalBanks.slice().sort((a,b)=>b.length-a.length||a[0]-b[0])){if(bank.length<246)continue;const xs=bank.map(i=>i%64),ys=bank.map(i=>i>>6);if(Math.max(...xs)-Math.min(...xs)<19||Math.max(...ys)-Math.min(...ys)<19)continue;
  const safe=bank.filter(i=>coolingWritable(f,o,i)&&coolingNeighbours(i).length===4&&coolingNeighbours(i).every(j=>open(f,j)));
  const focus=safe.filter(i=>rawMask[i]&&geo(i).erodedCoreCells>=6&&geo(i).cooledRindCells>=3&&geo(i).volcanicWallCells>=2).sort((a,b)=>geo(b).volcanicWallCells-geo(a).volcanicWallCells||hash(a,12523,seed)-hash(b,12523,seed));
  for(const destinationIndex of focus){const d=distances(f,destinationIndex),entries=safe.slice().sort((a,b)=>d[b]-d[a]||a-b);if(d[entries[0]]>=40){journey={spawnIndex:entries[0],destinationIndex,journeyComponentCells:bank.length};break;}}if(journey)break;
 }
 if(!journey)fail('no completed-terrain cooling contact '+JSON.stringify({walls:wallIndices.length,hot:hotWallIndices.length,components:finalBanks.map(c=>c.length)}));
 const reserved=new Set([journey.spawnIndex,journey.destinationIndex]),detailIndices=[];
 for(const i of cells)if(open(f,i)&&!reserved.has(i)){const edge=coolingNeighbours(i).some(j=>f.wallMask[j]);if(hash(i,12529,seed)<(edge?.11:rawWalk[i]?.015:.035)){f.decorationMap[i]=rawWalk[i]?rubble:pebbles;detailIndices.push(i);}}
 for(const i of reserved)f.decorationMap[i]=0;
 const r={schemaVersion:profile.schemaVersion,world:'W05',floor,chapter:profile.chapters[floor-1],...journey,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices:{[profile.destinationLandmarkId]:journey.destinationIndex},terrainSeal:terrainFingerprint(f),sourceSha256:digest(profile.source),rawSource:rawReceipt(w),rawMask,rawWalk,sourceDistance,driver,driverSha256:digest(driver),ownershipWitness,wallIndices,hotWallIndices,habitatThresholds,dominantBankIndices:major,dominanceBasis,detailIndices,projectionSeed:seed,radius,semantics:'Real G19 valley/rim ownership and notches retained. Genuine PL08 walker core is an ash erosion trace, its dilation-only band is cooled stone rind; exterior shells physically close as the cooling shelf retreats with depth. Residual heat is blocked volcanic rock, not damage, lava fluid or temperature simulation. Endpoints selected after terrain; no source reroll or goal-directed dig.'};f.compatibility={...f.compatibility,undergroundContent:r};return r;
}
export function verifyUndergroundCooling(f,p,goal,landmarks,typedSource){
 validateUndergroundCooling(p);const r=f.compatibility?.undergroundContent;if(!r||r.world!=='W05'||r.terrainSeal!==terrainFingerprint(f)||r.sourceSha256!==digest(p.source)||goal?.status!=='POSTWRITE_VERIFIED'||goal.finalMapSHA!==k1FinalMapSHA(f)||goal.spawn.y*64+goal.spawn.x!==r.spawnIndex||goal.target.y*64+goal.target.x!==r.destinationIndex)fail('final cooling terrain/source/Goal seal differs');
 const w=actualSource(p,typedSource);if(digest(rawReceipt(w))!==digest(r.rawSource)||digest(Array.from(w.executed.outputs.mask.value.data))!==digest(r.rawMask)||digest(Array.from(w.executed.outputs.walk.value.data))!==digest(r.rawWalk))fail('captured actual PL08 output/trace/work/context changed');
 if(digest(Array.from(coolingDistance(r.rawMask)))!==digest(r.sourceDistance)||r.radius!==4-r.floor||digest(r.driver)!==r.driverSha256)fail('source distance/actual G19 driver/Depth witness differs');
 if(!r.ownershipWitness?.length||r.ownershipWitness.some(([i,...v])=>JSON.stringify(snapshot(f,i))!==JSON.stringify(v)))fail('protected G19 valley/rim ownership changed');
 const owned=new Set(r.ownershipWitness.map(v=>v[0])),walls=new Set(r.wallIndices),hot=new Set(r.hotWallIndices),core=[],rind=[];
 if(!r.wallIndices.length||!r.hotWallIndices.length||r.wallIndices.some(i=>owned.has(i)||r.rawMask[i]||r.sourceDistance[i]<=r.radius||!f.wallMask[i]||f.wallBindings[f.wallMaterialMap[i]]?.material!==(hot.has(i)?'wall-volcanic':'wall-cave-rock'))||r.hotWallIndices.some(i=>!walls.has(i)))fail('actual cooled shell/residual-heat walls missing');
 const exactExterior=Array.from({length:4096},(_,i)=>i).filter(i=>!owned.has(i)&&!r.rawMask[i]&&r.sourceDistance[i]>r.radius);if(digest(exactExterior)!==digest(r.wallIndices))fail('exact source-exterior shell or convenience-ligament partition differs');
 for(let i=0;i<4096;i++)if(!owned.has(i)&&r.rawMask[i]){if(!open(f,i)||material(f,i)!==(r.rawWalk[i]?'surface-ash':'surface-polished-stone'))fail('physical PL08 core/rind readout missing');(r.rawWalk[i]?core:rind).push(i);}
 const d=distances(f,r.spawnIndex),reachable=Array.from({length:4096},(_,i)=>i).filter(i=>d[i]>=0),biomes=new Map();for(const i of reachable)biomes.set(f.biomeMap[i],(biomes.get(f.biomeMap[i])??0)+1);
 const xs=reachable.map(i=>i%64),ys=reachable.map(i=>i>>6),span={x:Math.max(...xs)-Math.min(...xs),y:Math.max(...ys)-Math.min(...ys)},geo=coolingPlaceGeometry(f,r.destinationIndex,r.rawMask,r.rawWalk),record=landmarks?.landmarks?.find(row=>row.id===p.destinationLandmarkId),asset=f.objectBindings[f.objectMap[r.destinationIndex]]?.asset;
 if(reachable.length!==r.journeyComponentCells||reachable.length<246||span.x<19||span.y<19||d[r.destinationIndex]<40||[...biomes.values()].filter(n=>n/reachable.length>=.03).length<3||!record?.reachable||asset!==p.landmarkAsset||geo.erodedCoreCells<6||geo.cooledRindCells<3||geo.volcanicWallCells<2)fail('broad reachable cooling contact/three meaningful habitats missing');
 let walkable=0;for(let i=0;i<4096;i++)walkable+=Number(open(f,i));const dominantOpen=r.dominantBankIndices.filter(i=>open(f,i)).length;if(dominantOpen*r.dominanceBasis.total<r.dominanceBasis.largest*walkable)fail('cooling shell eroded formal broad-bank share');
 return {status:'POSTWRITE_VERIFIED',world:'W05',floor:r.floor,chapter:r.chapter,sourceSha256:r.sourceSha256,rawSource:r.rawSource,wallCells:r.wallIndices.length,sourceExteriorResidualFloorCells:0,hotWallCells:r.hotWallIndices.length,erodedCoreCells:core.length,cooledRindCells:rind.length,ownershipWitnessCells:r.ownershipWitness.length,walkable,dominantOpen,dominanceBasis:r.dominanceBasis,journeyComponentCells:reachable.length,journeySpan:span,journeyDiameterLowerBound:Math.max(...d),biomeCount:biomes.size,biomeShares:Object.fromEntries([...biomes].map(([id,n])=>[id,n/reachable.length])),detailCells:r.detailIndices.length,places:[{...p.places[0],index:r.destinationIndex,distance:d[r.destinationIndex],asset,geometry:geo}],terrainSeal:r.terrainSeal,finalMapSHA:goal.finalMapSHA};
}
