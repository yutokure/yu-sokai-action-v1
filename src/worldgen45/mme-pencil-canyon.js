// T21 W05: a real dry G19 crossing, scored by the genuine PL03 ridge/valley
// field. A pencil rib is a narrow contour, not a filled ink silhouette.
import {canonicalMMESerialize,mmeSha256Hex} from './mme-contract.js';
import {palette,paint,hash,field,writable,open,distances,biomeOwners,terrainFingerprint,sites,oval} from './mme-nature-fields.js';
import {k1FinalMapSHA} from './mme-k1-execution.js';

export const pencilPlain=v=>ArrayBuffer.isView(v)?Array.from(v):Array.isArray(v)?v.map(pencilPlain):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,pencilPlain(x)])):v;
export const pencilDigest=v=>mmeSha256Hex(canonicalMMESerialize(pencilPlain(v)));
const fail=message=>{const e=new TypeError(`T21 pencil canyon: ${message}`);e.code='E_ART_MEDIUM_CONTENT';throw e;};
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
export const pencilNeighbours=i=>[i%64?i-1:-1,i%64<63?i+1:-1,i>=64?i-64:-1,i<4032?i+64:-1].filter(j=>j>=0);
const nearby=(i,r)=>{const a=[];for(let y=Math.max(0,(i>>6)-r);y<=Math.min(63,(i>>6)+r);y++)for(let x=Math.max(0,i%64-r);x<=Math.min(63,i%64+r);x++)a.push(y*64+x);return a;};
const channels=['floorMask','wallMask','floorMaterialMap','wallMaterialMap','biomeMap','protectedRouteMask'];
const parents=new WeakMap();

export function validatePencilContent(p,id=null){
 if(!exact(p,['schemaVersion','world','geographyPreset','chapters','destinationLandmarkId','landmarkAsset','places','source'])||p.schemaVersion!=='t21-art-medium-content-v1'||p.world!=='W05'||p.geographyPreset!=='G19'||id!==null&&id!=='mme-21-05')fail('exact implemented W05/G19 identity required');
 if(!Array.isArray(p.chapters)||p.chapters.length!==3||p.chapters.some(x=>typeof x!=='string'||!x.trim()||x.length>80))fail('three pencil pressure chapters required');
 if(p.destinationLandmarkId!=='broken-graphite-needle'||p.landmarkAsset!=='core:obstacle-standing-stone'||!Array.isArray(p.places)||p.places.length!==1||!exact(p.places[0],['id','nameJa','asset'])||p.places[0].id!==p.destinationLandmarkId||p.places[0].asset!==p.landmarkAsset||p.places[0].nameJa!=='対岸の折れた芯柱')fail('actual opposite-bank graphite needle differs');
 const s=p.source;
 if(!exact(s,['pipelineId','bindingId','resourceRef','projectionRevision','file','fileSha256'])||s.pipelineId!=='PL03'||s.bindingId!=='w05-graphite-relief'||s.resourceRef!=='mega-mega-expansion-t21:pl03-graphite-relief'||s.projectionRevision!=='pl03-scored-gullies-v1'||s.file!=='authoring/mme/pipelines/pipeline-library.v1.json'||!/^[a-f0-9]{64}$/.test(s.fileSha256))fail('genuine PL03 source contract differs');
 return p;
}

export function readPencilRaw(w,p){
 const b=w?.binding,e=w?.executed,o=e?.outputs;
 if(b?.bindingId!==p.source.bindingId||b.sourceRef!==p.source.resourceRef||!exact(b.scope,[])||!exact(b.patchPolicy,[])||b.executionContract?.purpose!=='preserve-raw'||e?.mode!=='raw'||e.nodeOrder?.join(',')!=='ridged,threshold,invert'||e.trace?.some(n=>n.mode!=='raw')||e.context?.generationIdentityVersion!=='mme-generation-v2')fail('genuine bounded preserve-raw PL03 execution required');
 for(const [key,type]of [['field','scalar-field'],['ridges','binary-mask'],['mask','binary-mask']]){const v=o?.[key];if(v?.type!==type||v.value?.width!==64||v.value.height!==64||v.value.data?.length!==4096)fail('real PL03 field/threshold/inversion readouts required');}
 for(let i=0;i<4096;i++){const v=o.field.value.data[i],ridge=o.ridges.value.data[i];if(!Number.isFinite(v)||ridge!==Number(v>=.7)||o.mask.value.data[i]!==1-ridge)fail('actual .7 ridge threshold or inverse valley differs');}
 for(const[k,n]of Object.entries(e.budget.usage))if(e.budget.limits[k]!==undefined&&n>e.budget.limits[k])fail('PL03 work exceeds original admitted envelope');
 return pencilPlain(o);
}

function geometry(view){
 const get=name=>{const row=Object.entries(view.fieldSnapshots??{}).find(([id])=>id.endsWith('-'+name)),v=row?.[1]?.value??row?.[1];if(v?.data?.length!==4096)fail(`actual G19 ${name} field missing`);return{id:row[0],data:Array.from(v.data)};};
 return{driver:get('driver'),notch:get('notch')};
}
function distanceField(mask){
 const d=new Int16Array(4096).fill(127),q=[];for(let i=0;i<4096;i++)if(mask[i]){d[i]=0;q.push(i);}
 for(let h=0;h<q.length;h++)for(const j of pencilNeighbours(q[h]))if(d[j]>d[q[h]]+1){d[j]=d[q[h]]+1;q.push(j);}return d;
}
// Closing a cell only when its open neighbours remain locally connected
// preserves the original country. No target or replacement route is carved.
function canScore(f,i){const ns=pencilNeighbours(i).filter(j=>open(f,j)),domain=new Set(nearby(i,2)),q=ns.slice(0,1),seen=new Set(q);for(let h=0;h<q.length;h++)for(const j of pencilNeighbours(q[h]))if(j!==i&&domain.has(j)&&open(f,j)&&!seen.has(j)){seen.add(j);q.push(j);}return ns.every(j=>seen.has(j));}
function connectedCountries(f){const all=[],seen=new Uint8Array(4096);for(let i=0;i<4096;i++)if(open(f,i)&&!seen[i]){const q=[i];seen[i]=1;for(let h=0;h<q.length;h++)for(const j of pencilNeighbours(q[h]))if(open(f,j)&&!seen[j]){seen[j]=1;q.push(j);}all.push(q);}return all.sort((a,b)=>b.length-a.length||a[0]-b[0]);}
function shortest(f,a,b){const prev=new Int32Array(4096).fill(-1),q=[a];prev[a]=a;for(let h=0;h<q.length&&prev[b]<0;h++)for(const j of pencilNeighbours(q[h]))if(prev[j]<0&&open(f,j)){prev[j]=q[h];q.push(j);}if(prev[b]<0)fail('actual opposite bank is unreachable');const path=[b];while(path.at(-1)!==a)path.push(prev[path.at(-1)]);return path.reverse();}
const phaseDistance=(driver,height,seed)=>{const count=8+Math.floor(hash(seed,21501,99)*5),v=driver*count+height*.36+hash(seed,21503,101);return Math.abs(v-Math.round(v));};
function crossingEdges(f,driver,level){const a=[];for(let i=0;i<4096;i++)for(const j of[i%64<63?i+1:-1,i<4032?i+64:-1])if(j>=0&&(driver[i]<level)!==(driver[j]<level)&&open(f,i)&&open(f,j))a.push([i,j]);return a;}

export function producePencilContent(f,o){
 const{profile,seed,floor}=o;validatePencilContent(profile);
 if(f.bounds.width!==64||f.bounds.height!==64||![1,2,3].includes(floor))fail('finite64-square three-Floor canyon required');
 const raw=readPencilRaw(o.typedSource,profile),geo=geometry(o.view),driver=geo.driver.data,notch=geo.notch.data,height=raw.field.value.data,ridges=raw.ridges.value.data,nearestRidge=distanceField(ridges),free=Array.from({length:4096},(_,i)=>Number(writable(f,o,i))),cells=free.map((v,i)=>v?i:-1).filter(i=>i>=0),readonly=[];
 for(let i=0;i<4096;i++)if(!free[i])readonly.push([i,...channels.map(c=>f[c][i])]);
 if(cells.length<500||readonly.length<30)fail('substantial genuine G19 banks and readonly canyon required');
 const pal=palette(f),paper=pal.ground('surface-ash'),rubbed=pal.ground('surface-sand'),hatch=pal.ground('surface-gravel'),graphite=pal.wall('wall-cliff-rock'),crumb=pal.decor('pebble-cluster'),note=pal.decor('scroll'),owners=biomeOwners(f,['blank-paper','pale-wash','dry-brush']),roles=[];
 for(const i of cells){const offset=Math.abs(driver[i]-.5),role=offset<.10?'pale-wash':offset<.25?'dry-brush':'blank-paper';roles.push([i,role]);paint(f,i,role==='pale-wash'?rubbed:role==='dry-brush'?hatch:paper);f.biomeMap[i]=owners[role];}
 const pressure=[.12,.24,.36][floor-1],spread=[1,2,3][floor-1],candidates=cells.filter(i=>nearestRidge[i]<=spread&&phaseDistance(driver[i],height[i],seed)<pressure&&notch[i]>.06);
 candidates.sort((a,b)=>phaseDistance(driver[a],height[a],seed)-phaseDistance(driver[b],height[b],seed)||height[b]-height[a]||a-b);
 const ribs=[];for(const i of candidates)if(canScore(f,i)){paint(f,i,hatch,graphite);ribs.push(i);}
 if(ribs.length<8)fail('actual PL03 does not support sufficient pencil ribs');
 const erasures=[],crumbs=[],notes=[],claimed=new Set();
 for(const s of sites(seed^21507,['eraser-smear'],11)){
  const c=Math.round(s.y)*64+Math.round(s.x);if(!free[c]||!open(f,c)||nearestRidge[c]>6||Math.abs(driver[c]-.5)>.33||hash(c,21509,seed)>.58)continue;
  const shape={...s,rx:s.rx*.58,ry:s.ry*.24},inside=nearby(c,9).filter(i=>!claimed.has(i)&&free[i]&&open(f,i)&&oval(i%64,i>>6,shape)<1&&nearestRidge[i]<=7);
  if(inside.length<5)continue;for(const i of inside){claimed.add(i);f.floorMaterialMap[i]=paper;f.decorationMap[i]=0;}erasures.push({center:c,shape,cells:inside});
 }
 const useCrumbs=hash(seed,21511,199)<.7,useNotes=hash(seed,21513,197)<.52;
 for(const i of cells)if(open(f,i)&&!f.decorationMap[i]&&!claimed.has(i)){const wallNeighbours=pencilNeighbours(i).filter(j=>f.wallMask[j]).length,n=hash(i,21515,seed);if(useCrumbs&&wallNeighbours>0&&nearestRidge[i]<=4&&n<.025){f.decorationMap[i]=crumb;crumbs.push(i);}else if(useNotes&&wallNeighbours===0&&nearestRidge[i]>2&&nearestRidge[i]<7&&n<.006){f.decorationMap[i]=note;notes.push(i);}}
 // A coast may leave a small disconnected outer ledge. Select the existing
 // country that actually contains both banks, never an isolated scenic ledge.
 const country=connectedCountries(f).find(c=>c.some(i=>free[i]&&driver[i]<.42)&&c.some(i=>free[i]&&driver[i]>.58)),inCountry=new Set(country??[]);
 const safe=cells.filter(i=>inCountry.has(i)&&open(f,i)&&pencilNeighbours(i).length===4&&pencilNeighbours(i).every(j=>open(f,j))),side=hash(seed,21517,193)<.5,entries=safe.filter(i=>side?driver[i]<.42:driver[i]>.58).sort((a,b)=>hash(a,21519,seed)-hash(b,21519,seed)||a-b);
 if(!entries.length)fail('real G19 bank has no safe entry');
 // A seed-selected entry near a notch may be too close to the far bank.
 // Evaluate a finite set of existing entries, preferring the farthest actual
 // country after the first probe. This changes placement, never the terrain.
 const firstProbe=distances(f,entries[0]),ordered=[entries[0],...entries.slice(1).sort((a,b)=>firstProbe[b]-firstProbe[a]||hash(a,21523,seed)-hash(b,21523,seed)||a-b)].slice(0,16);
 let spawnIndex,destinationIndex,endpointTrials=0;const endpointSearch=[];
 for(const entry of ordered){endpointTrials++;const d=entry===ordered[0]?firstProbe:distances(f,entry),opposite=safe.filter(i=>d[i]>=0&&(side?driver[i]>.58:driver[i]<.42)),destinations=opposite.filter(i=>d[i]>=40).sort((a,b)=>d[b]-d[a]||hash(a,21521,seed)-hash(b,21521,seed)||a-b);endpointSearch.push({entryIndex:entry,oppositeCandidates:opposite.length,farthestOppositeDistance:Math.max(-1,...opposite.map(i=>d[i])),visitedCells:d.reduce((n,v)=>n+Number(v>=0),0),selectedTarget:destinations[0]??null});if(destinations.length){spawnIndex=entry;destinationIndex=destinations[0];break;}}
 if(destinationIndex===undefined)fail('no remote graphite needle after finite16 existing-bank placement probes');
 const path=shortest(f,spawnIndex,destinationIndex),crossings=[crossingEdges(f,driver,.44),crossingEdges(f,driver,.56)];
 if(crossings.some(v=>!v.length)||!path.some(i=>Math.abs(driver[i]-.5)<.03))fail('real G19 canyon crossing is absent');
 for(const i of[spawnIndex,destinationIndex])f.decorationMap[i]=0;
 const w=o.typedSource,r={schemaVersion:profile.schemaVersion,world:'W05',seed,floor,chapter:profile.chapters[floor-1],spawnIndex,destinationIndex,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices:{[profile.destinationLandmarkId]:destinationIndex},sourceSha256:pencilDigest(profile.source),rawSource:{pipelineId:'PL03',bindingId:w.binding.bindingId,resourceRef:w.binding.sourceRef,sourceSeed:w.sourceSeed,nodeOrder:pencilPlain(w.executed.nodeOrder),work:pencilPlain(w.executed.budget.usage),limits:pencilPlain(w.executed.budget.limits),rawSha256:pencilDigest(w.executed.outputs)},raw,geo,free,readonly,formalLand:Array.from(o.landMask),semanticMask:Array.from(o.semanticMask),roles,ribs,pressure,spread,erasures,crumbs:crumbs.filter(i=>f.decorationMap[i]===crumb),notes:notes.filter(i=>f.decorationMap[i]===note),path,crossings,endpointSearch,endpointTrials,endpointProbeLimit:16,terrainSeal:terrainFingerprint(f)};
 f.compatibility={...f.compatibility,artMediumContent:r};parents.set(f,{receipt:pencilDigest(r),rawHash:r.rawSource.rawSha256});return r;
}

export function verifyPencilContent(f,p,goal,landmarks,typedSource,expectedFloor){
 validatePencilContent(p);const r=f.compatibility?.artMediumContent,parent=parents.get(f);
 if(!r||!parent||r.world!=='W05'||r.floor!==expectedFloor||r.chapter!==p.chapters[expectedFloor-1]||pencilDigest(r)!==parent.receipt||r.terrainSeal!==terrainFingerprint(f)||r.sourceSha256!==pencilDigest(p.source))fail('private physical/source/Floor parent changed');
 if(!typedSource?.executed||pencilDigest(typedSource.executed.outputs)!==parent.rawHash||pencilDigest(readPencilRaw(typedSource,p))!==pencilDigest(r.raw))fail('actual PL03 authority changed');
 for(const row of r.readonly)for(let n=0;n<channels.length;n++)if(f[channels[n]][row[0]]!==row[n+1])fail('readonly G19 canyon/route changed');
 const driver=r.geo.driver.data,height=r.raw.field.value.data,nearestRidge=distanceField(r.raw.ridges.value.data);
 if(r.pressure!==[.12,.24,.36][r.floor-1]||r.spread!==[1,2,3][r.floor-1])fail('actual pressure/spread Depth changed');
 for(const i of r.ribs)if(!r.free[i]||!f.wallMask[i]||open(f,i)||f.wallBindings[f.wallMaterialMap[i]]?.material!=='wall-cliff-rock'||nearestRidge[i]>r.spread||phaseDistance(driver[i],height[i],r.seed)>=r.pressure||r.geo.notch.data[i]<=.06)fail('actual source-supported pencil rib erased');
 for(const erasure of r.erasures)if(erasure.cells.some(i=>!open(f,i)||f.floorBindings[f.floorMaterialMap[i]]?.material!=='surface-ash'||oval(i%64,i>>6,erasure.shape)>=1))fail('conditional rubbed paper changed');
 const d=distances(f,r.spawnIndex),counts={};for(let i=0;i<4096;i++)if(open(f,i)&&d[i]>=0)counts[f.biomeMap[i]]=(counts[f.biomeMap[i]]??0)+1;
 const total=Object.values(counts).reduce((a,b)=>a+b,0),shares=Object.fromEntries(Object.entries(counts).map(([k,n])=>[k,n/total])),record=landmarks?.landmarks?.find(x=>x.id===p.destinationLandmarkId),crossings=[crossingEdges(f,driver,.44),crossingEdges(f,driver,.56)],path=shortest(f,r.spawnIndex,r.destinationIndex);
 if(goal?.status!=='POSTWRITE_VERIFIED'||goal.finalMapSHA!==k1FinalMapSHA(f)||goal.spawn.y*64+goal.spawn.x!==r.spawnIndex||goal.target.y*64+goal.target.x!==r.destinationIndex||d[r.destinationIndex]<40||!((driver[r.spawnIndex]<.42&&driver[r.destinationIndex]>.58)||(driver[r.spawnIndex]>.58&&driver[r.destinationIndex]<.42))||!path.some(i=>Math.abs(driver[i]-.5)<.03)||pencilDigest(crossings)!==pencilDigest(r.crossings)||crossings.some(v=>!v.length)||!record?.reachable||f.objectBindings[f.objectMap[r.destinationIndex]]?.asset!==p.landmarkAsset)fail('opposite-bank physical needle detached from real crossing/Goal');
 if(r.endpointProbeLimit!==16||!Number.isInteger(r.endpointTrials)||r.endpointTrials<1||r.endpointTrials>16||r.endpointSearch.length!==r.endpointTrials||r.endpointSearch.at(-1).entryIndex!==r.spawnIndex||r.endpointSearch.at(-1).selectedTarget!==r.destinationIndex||r.endpointSearch.some(row=>row.visitedCells>4096))fail('finite existing-country placement bound changed');
 if(r.ribs.length<8||Object.values(shares).filter(n=>n>.03).length<3)fail('actual pencil relief or three reachable habitats missing');
 return{status:'POSTWRITE_VERIFIED',world:'W05',floor:r.floor,chapter:r.chapter,terrainSeal:r.terrainSeal,sourceSha256:r.sourceSha256,rawSource:r.rawSource,formalLandSha256:pencilDigest(r.formalLand),sourceReliefSha256:pencilDigest(r.raw),graphiteRibCells:r.ribs.length,pressure:r.pressure,spreadCells:r.spread,endpointTrials:r.endpointTrials,endpointProbeLimit:r.endpointProbeLimit,endpointSearch:r.endpointSearch,oppositeBankCrossingEdges:crossings.map(v=>v.length),readonlyCells:r.readonly.length,reachableCells:total,biomeShares:shares,biomeCount:Object.keys(shares).length,optionalErasures:r.erasures.length,optionalCrumbs:r.crumbs.length,optionalNotes:r.notes.length,places:[{id:p.destinationLandmarkId,nameJa:p.places[0].nameJa,index:r.destinationIndex,distance:d[r.destinationIndex],asset:p.landmarkAsset}],finalMapSha256:goal.finalMapSHA};
}
