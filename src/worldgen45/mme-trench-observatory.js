// Formal G19 canyon/water/valley/ridge/notches remain owned by Geography.
// Whole build-time PL31 shells are translated onto the open submarine shelf.
// Survey fingers follow actual rim proximity; the coast gradient is not depth.
import {normalizeBinding} from '../core-visuals/bindings.js';
import {canonicalMMESerialize,mmeSha256Hex} from './mme-contract.js';
import {validatePSCDoorSidecar,validatePSCBuildReceipt} from './mme-psc-structure.js';
import {preflightMaterializedStamp} from './pipeline-stamp-consumer.js';
import {typedTileMapOutputHash} from './mme-typed-output-hash.js';
import {k1FinalMapSHA} from './mme-k1-execution.js';
import {palette,paint,hash,field,open} from './mme-nature-fields.js';
const W=58,N=W*W;
const digest=v=>mmeSha256Hex(canonicalMMESerialize(v)),parents=new WeakMap();
const fail=m=>{const e=Error(`T11 trench observatory: ${m}`);e.code='E_OCEAN_CONTENT';throw e;};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const ns=i=>[i%W?i-1:-1,i%W<(W-1)?i+1:-1,i>=W?i-W:-1,i<(N-W)?i+W:-1].filter(j=>j>=0);
const rect=(x,y,w,h)=>Array.from({length:w*h},(_,n)=>(y+Math.floor(n/w))*W+x+n%w);
const normal={north:-W,south:W,west:-1,east:1};
const ground=(f,i)=>f.floorBindings[f.floorMaterialMap[i]]?.material;
export function trenchTerrainFingerprint(f){let h=2166136261;for(let i=0;i<f.bounds.width*f.bounds.height;i++)for(const a of [f.floorMask,f.wallMask,f.floorMaterialMap,f.wallMaterialMap,f.biomeMap])h=Math.imul(h^a[i],16777619);return(h>>>0).toString(16);}
const readonlyKeys=['floorMask','wallMask','floorMaterialMap','wallMaterialMap','biomeMap','objectCollisionMask','objectMap'];
export function compactTrenchTemplate(t){
 preflightMaterializedStamp(t.artifact);validatePSCDoorSidecar(t.semanticSidecar,t.artifact);validatePSCBuildReceipt(t.buildReceipt,{artifact:t.artifact,sidecar:t.semanticSidecar});
 const a=t.artifact,s=t.semanticSidecar,r=t.buildReceipt;
 return{id:a.artifactId,width:a.width,height:a.height,rows:s.rawCells,rawOutputHash:r.rawOutputHash,artifactContentHash:a.contentHash,doorSidecarSha256:digest(s),buildReceiptSha256:digest(r),buildSeed:r.buildSeed,definitionHash:r.sourcePipelineDefinitionHash,work:r.budgetUsage};
}
export function trenchDoors(t){const a=[];for(let y=0;y<t.height;y++)for(let x=0;x<t.width;x++){const v=Number(t.rows[y][x]),side=v===2&&y===0?'north':v===3&&y===t.height-1?'south':v===4&&x===0?'west':v===5&&x===t.width-1?'east':null;if(side)a.push({x,y,normal:side,rawValue:v});}return a;}
export function trenchComponents(t){const out=[],seen=new Set();for(let n=0;n<t.width*t.height;n++)if(t.rows[Math.floor(n/t.width)][n%t.width]!=='0'&&!seen.has(n)){const q=[n];seen.add(n);for(let h=0;h<q.length;h++){const i=q[h],x=i%t.width,y=Math.floor(i/t.width);for(const [dx,dy]of [[1,0],[-1,0],[0,1],[0,-1]])if(x+dx>=0&&x+dx<t.width&&y+dy>=0&&y+dy<t.height){const j=i+dx+dy*t.width;if(t.rows[y+dy][x+dx]!=='0'&&!seen.has(j)){seen.add(j);q.push(j);}}}out.push({cells:q,doors:trenchDoors(t).filter(d=>q.includes(d.y*t.width+d.x))});}return out;}
export function validateTrenchObservatory(p,id=null){
 if(!exact(p,['schemaVersion','world','geographyPreset','chapters','destinationLandmarkId','landmarkAsset','places','source'])||p.schemaVersion!=='t11-ocean-content-v1'||p.world!=='W05'||p.geographyPreset!=='G19'||id&&id!=='mme-11-05')fail('implemented W05/G19 identity required');
 if(!Array.isArray(p.chapters)||p.chapters.length!==3||p.chapters.some(x=>typeof x!=='string'||!x||x.length>80)||p.destinationLandmarkId!=='trench-recorder'||p.landmarkAsset!=='core:obstacle-navigation-console'||!Array.isArray(p.places)||p.places.length!==1||p.places.some(x=>!exact(x,['id','nameJa','asset'])||x.id!==p.destinationLandmarkId||x.asset!==p.landmarkAsset||!x.nameJa))fail('physical three-Floor observation purpose required');
 const s=p.source;if(!exact(s,['pipelineId','file','fileSha256','projectionRevision','templates'])||s.pipelineId!=='PL31'||s.file!=='authoring/mme/content/sources/t11-trench-pl31.v1.json'||!/^[a-f0-9]{64}$/.test(s.fileSha256)||s.projectionRevision!=='pl31-trench-observatory-v1'||!Array.isArray(s.templates)||s.templates.length!==8)fail('whole build-time PL31 library required');
 for(const [n,t]of s.templates.entries()){
  if(!exact(t,['id','width','height','rows','rawOutputHash','artifactContentHash','doorSidecarSha256','buildReceiptSha256','buildSeed','definitionHash','work'])||t.id!==`t11-trench-${n+1}`||![6,8,10,12,14].includes(t.width)||![6,8,10,12,14].includes(t.height)||!Array.isArray(t.rows)||t.rows.length!==t.height||t.rows.some(r=>typeof r!=='string'||r.length!==t.width||!/^[0-5]+$/.test(r))||['rawOutputHash','artifactContentHash','doorSidecarSha256','buildReceiptSha256','definitionHash'].some(k=>!/^[a-f0-9]{64}$/.test(t[k])))fail('bounded genuine PL31 compact template differs');
  if(typedTileMapOutputHash({type:'tile-map',value:{bounds:{x:0,y:0,width:t.width,height:t.height},width:t.width,height:t.height,data:t.rows.flatMap(r=>[...r].map(Number))}})!==t.rawOutputHash)fail('typed PL31 Raw hash differs');
 }
 return p;
}
function canBlock(f,i){const ring=ns(i).filter(j=>open(f,j)),x=i%W,y=Math.floor(i/W),q=ring.slice(0,1),seen=new Set(q);for(let h=0;h<q.length;h++)for(const j of ns(q[h]))if(j!==i&&Math.abs(j%W-x)<=2&&Math.abs(Math.floor(j/W)-y)<=2&&open(f,j)&&!seen.has(j)){seen.add(j);q.push(j);}return ring.length>0&&ring.every(j=>seen.has(j));}
function distances(f,start){const d=new Int32Array(N).fill(-1),q=[start];if(!open(f,start))return d;d[start]=0;for(let h=0;h<q.length;h++)for(const j of ns(q[h]))if(d[j]<0&&open(f,j)){d[j]=d[q[h]]+1;q.push(j);}return d;}
function put(f,i,asset){let id=f.objectBindings.findIndex(x=>x?.asset===asset&&x?.collision==='passable');if(id<0){id=f.objectBindings.length;f.objectBindings.push(normalizeBinding('object',{asset,collision:'passable'}));}f.objectMap[i]=id;f.objectCollisionMask[i]=0;f.decorationMap[i]=0;}
export function produceTrenchObservatory(f,o){
 const{profile,seed,floor}=o;
 if(f.bounds.width!==W||f.bounds.height!==W||![1,2,3].includes(floor)||o.landMask?.length!==N||o.semanticMask?.length!==N)fail('finite G19 shelf required');
 const driver=Object.entries(o.view.fieldSnapshots).find(([id])=>id.endsWith('-x-driver'))?.[1].value.data,rim=Object.entries(o.view.fieldSnapshots).find(([id])=>id.endsWith('-x-rims-gapped'))?.[1].value.data,coast=Object.entries(o.view.primaryNaturalFeatures).find(([id])=>id.endsWith('-k1-coast'))?.[1].value;
 const ridge=Object.entries(o.view.primaryNaturalFeatures).find(([id])=>id.endsWith('-k1-ridge'))?.[1].value,valley=Object.entries(o.view.primaryNaturalFeatures).find(([id])=>id.endsWith('-k1-valley'))?.[1].value;
 if(!driver||!rim||!ridge||!valley||!coast||coast.coastDistanceSource!=='macro-landmass.coastDistance-reused'||Array.from(coast.distanceToCoast).some((v,i)=>v!==o.view.landmassSnapshot.value.coastDistances[i]))fail('actual G19 structural fields and separate exact coast gradient required');
 const free=Uint8Array.from({length:N},(_,i)=>Number((i%W>1&&i%W<W-2&&Math.floor(i/W)>1&&Math.floor(i/W)<W-2&&o.landMask[i]&&!o.semanticMask[i]&&!f.protectedRouteMask[i]))),readonly=Array.from({length:N},(_,i)=>i).filter(i=>!free[i]).map(i=>[i,...readonlyKeys.map(k=>f[k][i])]),coastBiomes=Array.from({length:N},(_,i)=>[i,f.biomeMap[i]]),p=palette(f),sand=p.ground('surface-sand'),silt=p.ground('surface-gravel'),stone=p.ground('surface-rough-rock'),deck=p.ground('surface-metal-floor'),cable=p.floorAsset('core:floor-cable-tray'),inside=p.floorAsset('core:floor-pressure-deck'),wall=f.wallBindings.length;
 f.wallBindings.push(normalizeBinding('wall',{asset:'core:wall-pressure-bulkhead',appearance:{palette:{base:'#54717a',secondary:'#89a7ae',line:'#293f48',outline:'#20323b'}}}));
 const shell=p.decor('seashell-scatter'),weed=p.decor('seaweed'),cableDecor=p.decor('floor-cable'),gauge=p.decor('pressure-gauge');
 const owners=[...new Set(coastBiomes.filter(([i])=>free[i]).map(([,b])=>b))].sort((a,b)=>a-b),substrate=i=>owners.indexOf(f.biomeMap[i])===0?sand:owners.indexOf(f.biomeMap[i])===1?silt:stone;
 for(let i=0;i<N;i++)if(free[i])paint(f,i,substrate(i));
 const cliffs=[],cliffThreshold=[.34,.25,.45][floor-1],cliff=p.wall('wall-cliff-rock');
 for(const i of Array.from({length:N},(_,i)=>i).filter(i=>free[i]&&rim[i]>=cliffThreshold).sort((a,b)=>rim[b]-rim[a]||a-b))if(canBlock(f,i)){paint(f,i,substrate(i),cliff);cliffs.push(i);}
 const templates=profile.source.templates.filter(t=>trenchComponents(t).every(c=>c.doors.length>0)),admission=profile.source.templates.map(t=>({id:t.id,accepted:templates.includes(t),components:trenchComponents(t).map(c=>({cells:c.cells.length,doors:c.doors.length}))})),reserved=new Uint8Array(N),occupied=new Uint8Array(N),units=[];
 const candidates=Array.from({length:(W-10)*(W-10)},(_,n)=>(5+Math.floor(n/(W-10)))*W+5+n%(W-10)).sort((a,b)=>hash(a,5101,seed^floor*433)-hash(b,5101,seed^floor*433)||a-b);
 const ridgeDistance=ridge.distanceToRidge,probability=[.003,.007,.0015][floor-1];
 for(const i of candidates){const activity=field(i%W,Math.floor(i/W),seed^5107,19);if(activity<.27||units.length>=2&&hash(i,5102,seed^floor)>probability)continue;const x=i%W,y=Math.floor(i/W),fit=templates.filter(t=>x+t.width<W-3&&y+t.height<W-3&&rect(x-1,y-1,t.width+2,t.height+2).every(j=>free[j]&&!reserved[j]&&open(f,j)));if(!fit.length)continue;
  const t=fit[Math.floor(hash(i,5103,seed^floor)*fit.length)],cells=rect(x,y,t.width,t.height),nearRim=cells.reduce((n,j)=>n+Number(ridgeDistance[j]<=12),0);if(nearRim<cells.length*.15)continue;
  const halo=rect(x-1,y-1,t.width+2,t.height+2).filter(j=>!cells.includes(j)),u={id:`station-${i}`,templateId:t.id,x,y,width:t.width,height:t.height,rotation:0,cells,halo,use:hash(i,5104,seed)<.36?'maintenance':'observation'};
  for(const j of [...cells,...halo])reserved[j]=1;for(const j of cells)occupied[j]=units.length+1;units.push(u);
 }
 if(units.length<2)fail('observation and maintenance shells cannot fit '+JSON.stringify({units:units.length,free:free.reduce((a,b)=>a+b),admission}));
 units.sort((a,b)=>Math.min(...a.cells.map(i=>ridgeDistance[i]))-Math.min(...b.cells.map(i=>ridgeDistance[i]))||a.id.localeCompare(b.id));units[0].use='observation';units[units.length-1].use='maintenance';
 const sourceCells=[],doorCells=new Set(),furniture=[];
 for(const u of units){const t=templates.find(t=>t.id===u.templateId);u.doors=trenchDoors(t).map(d=>{const threshold=(u.y+d.y)*W+u.x+d.x,delta=normal[d.normal];return{...d,threshold,inside:threshold-delta,approach:threshold+delta};});for(const d of u.doors)for(const j of[d.threshold,d.inside,d.approach])doorCells.add(j);
  for(const [n,i]of u.cells.entries()){const v=Number(t.rows[Math.floor(n/u.width)][n%u.width]);paint(f,i,u.use==='observation'?inside:cable,v===0?wall:0);sourceCells.push([i,v,u.id,n]);}
  for(const i of u.halo)paint(f,i,deck);
 }
 // The approach graph is obtained from the existing open shelf. It never cuts
 // a ridge, protected route, water cell, source shell or preselected tour.
 const spurs=[],platforms=[],deckCells=new Set(units.flatMap(u=>u.halo));
 for(const u of units){const starts=u.doors.map(d=>d.approach),q=[...starts],par=new Int32Array(N).fill(-1);for(const i of starts)par[i]=i;let end=-1;const maxSteps=[14,23,10][floor-1];
  for(let h=0;h<q.length;h++){const i=q[h];if(free[i]&&!occupied[i]&&ridgeDistance[i]<=[3,2,4][floor-1]&&Math.abs(driver[i]-.5)<.13){end=i;break;}for(const j of ns(i).sort((a,b)=>ridgeDistance[a]-ridgeDistance[b]||a-b))if(par[j]<0&&open(f,j)&&!occupied[j]&&Math.abs(j%W-u.x)+Math.abs((Math.floor(j/W))-u.y)<maxSteps){par[j]=i;q.push(j);}}
  if(end<0)continue;const path=[];for(let i=end;;i=par[i]){if(free[i]&&!occupied[i]){deckCells.add(i);path.push(i);}if(par[i]===i)break;}
  const apron=[end,...ns(end)].filter(i=>free[i]&&!occupied[i]&&open(f,i)&&ridgeDistance[i]<=6);for(const i of apron)deckCells.add(i);spurs.push({unitId:u.id,path,end,actualRidgeDistance:ridgeDistance[end],structuralCoordinate:driver[end]});platforms.push({unitId:u.id,center:end,cells:apron});
 }
 const calibrationPads=[];
 if(hash(0,5126,seed)>.38)for(const i of candidates){if(!free[i]||reserved[i]||!open(f,i)||ridgeDistance[i]>4||Math.abs(driver[i]-.5)>.16||field(i%W,Math.floor(i/W),seed^5127,17)<.5||hash(i,5128,seed)>[.003,.006,.002][floor-1]||calibrationPads.some(a=>Math.abs(a.center%W-i%W)+Math.abs(Math.floor(a.center/W)-Math.floor(i/W))<10))continue;const cells=[i,...ns(i)].filter(j=>free[j]&&!reserved[j]&&open(f,j));if(cells.length<4)continue;for(const j of cells)deckCells.add(j);calibrationPads.push({center:i,cells,actualRidgeDistance:ridgeDistance[i]});}
 for(const i of deckCells)if(free[i]&&!occupied[i]){paint(f,i,deck);if(floor===2&&hash(i,5114,seed)<.22)f.decorationMap[i]=cableDecor;}
 for(const u of units){const eligible=u.cells.filter(i=>open(f,i)&&!doorCells.has(i)&&ns(i).filter(j=>open(f,j)).length>=3).sort((a,b)=>hash(a,5115,seed^floor)-hash(b,5115,seed^floor)||a-b);for(const [n,i]of eligible.entries()){if(n>0&&(hash(i,5116,seed)>.045||u.use==='observation'&&floor===3))continue;const asset=u.use==='observation'?'core:obstacle-navigation-console':'core:obstacle-locker-bank';put(f,i,asset);furniture.push({index:i,asset,unitId:u.id,use:u.use});}for(const d of u.doors)f.decorationMap[d.inside]=gauge;}
 for(const pad of calibrationPads){put(f,pad.center,'core:obstacle-bulkhead-console');furniture.push({index:pad.center,asset:'core:obstacle-bulkhead-console',unitId:null,use:'calibration'});}
 const traces=[];for(let i=0;i<N;i++)if(free[i]&&!reserved[i]&&open(f,i)&&hash(i,5118,seed)<.025&&field(i%W,Math.floor(i/W),seed^5119,13)>.4){f.decorationMap[i]=coast.distanceToCoast[i]<8?weed:shell;traces.push(i);}
 const mainProbe=units.flatMap(u=>u.cells).find(i=>open(f,i)),d0=distances(f,mainProbe),safe=Array.from({length:N},(_,i)=>i).filter(i=>free[i]&&open(f,i)&&d0[i]>=0&&!f.objectMap[i]&&ns(i).every(j=>open(f,j))),focus=safe.filter(i=>units.some(u=>u.use==='observation'&&u.cells.includes(i))).sort((a,b)=>ridgeDistance[a]-ridgeDistance[b]||hash(a,5121,seed)-hash(b,5121,seed));let destination,spawn;
 for(const target of focus){const d=distances(f,target),entry=safe.filter(i=>!occupied[i]&&!deckCells.has(i)&&d[i]>=40).sort((a,b)=>Math.abs(d[a]-65)-Math.abs(d[b]-65)||hash(a,5122,seed)-hash(b,5122,seed))[0];if(entry!==undefined){destination=target;spawn=entry;break;}}
 if(destination===undefined||!spurs.length)fail('distant real observation room/rim survey route missing '+JSON.stringify({units:units.length,spurs:spurs.length,focus:focus.length,safe:safe.length}));
 for(const i of [spawn,destination])f.decorationMap[i]=0;
 const projection={cliffs,cliffThreshold,units,calibrationPads,sourceCells,admission,spurs,platforms,deckCells:[...deckCells],furniture,traces,readonly,coastBiomes,coastDistance:Array.from(coast.distanceToCoast),ridgeDistance:Array.from(ridgeDistance),driver:Array.from(driver),rim:Array.from(rim),depth:{placementProbability:probability,maximumSurveyReach:[14,23,10][floor-1],surveyRidgeDistance:[3,2,4][floor-1],sparseObservationFurniture:floor===3},attemptCount:candidates.length};
 const r={schemaVersion:profile.schemaVersion,world:'W05',seed,floor,chapter:profile.chapters[floor-1],spawnIndex:spawn,destinationIndex:destination,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices:{[profile.destinationLandmarkId]:destination},sourceSha256:digest(profile.source),terrainSeal:trenchTerrainFingerprint(f),rawSource:{pipelineId:'PL31',execution:'build-time',templateHashes:profile.source.templates.map(t=>({id:t.id,rawOutputHash:t.rawOutputHash,artifactContentHash:t.artifactContentHash,doorSidecarSha256:t.doorSidecarSha256,buildReceiptSha256:t.buildReceiptSha256,definitionHash:t.definitionHash,work:t.work}))},projection,projectionSha256:digest(projection),semantics:'Walkable submerged shelf with preserved formal G19 valley, two notched rims and macro water. Whole translated Boundary WFC observation and maintenance shells meet external metal survey fingers at actual ridge proximity. Coast distance measures the true macro shoreline, never trench depth. No diving, fixed visit sequence or runtime WFC.'};
 f.compatibility={...f.compatibility,oceanContent:r};parents.set(f,{seed,floor,sourceSha256:r.sourceSha256,rawSourceSha256:digest(r.rawSource),projectionSha256:r.projectionSha256});return r;
}
export function verifyTrenchObservatory(f,p,g,l){
 const r=f.compatibility?.oceanContent,parent=parents.get(f);if(!parent||r?.world!=='W05'||r.seed!==parent.seed||r.floor!==parent.floor||r.sourceSha256!==digest(p.source)||r.sourceSha256!==parent.sourceSha256||digest(r.rawSource)!==parent.rawSourceSha256||r.projectionSha256!==parent.projectionSha256||digest(r.projection)!==parent.projectionSha256||r.terrainSeal!==trenchTerrainFingerprint(f))fail('actual build-time source/projection parent changed');
 if(g?.status!=='POSTWRITE_VERIFIED'||g.finalMapSHA!==k1FinalMapSHA(f)||g.spawn.y*W+g.spawn.x!==r.spawnIndex||g.target.y*W+g.target.x!==r.destinationIndex)fail('actual observation Goal detached');
 for(const row of r.projection.readonly)if(readonlyKeys.some((k,n)=>f[k][row[0]]!==row[n+1]))fail('formal G19 water/ridge/valley/notch ownership changed');
 for(const [i,b]of r.projection.coastBiomes)if(f.biomeMap[i]!==b)fail('actual Host coast-gradient ownership changed');
 const d=distances(f,r.spawnIndex),doors=[];
 for(const u of r.projection.units){const t=p.source.templates.find(t=>t.id===u.templateId);if(!t||u.rotation!==0||u.cells.length!==t.width*t.height)fail('whole translated PL31 unit missing');for(const [n,i]of u.cells.entries()){const v=Number(t.rows[Math.floor(n/t.width)][n%t.width]);if(i!==(u.y+Math.floor(n/t.width))*W+u.x+n%t.width||Boolean(f.wallMask[i])!==(v===0)||Boolean(f.floorMask[i])!==(v!==0)||v===0&&f.wallBindings[f.wallMaterialMap[i]]?.asset!=='core:wall-pressure-bulkhead'||v!==0&&f.floorBindings[f.floorMaterialMap[i]]?.asset!==(u.use==='observation'?'core:floor-pressure-deck':'core:floor-cable-tray'))fail('actual whole PL31 wall/floor projection lost');}
  for(const e of u.doors){if(t.rows[e.y][e.x]!==String(e.rawValue)||!open(f,e.threshold)||!open(f,e.inside)||!open(f,e.approach)||d[e.inside]<0||d[e.threshold]<0||d[e.approach]<0)fail('directional PL31 threshold or entrance approach inaccessible');doors.push(e);}
 }
 for(const i of r.projection.cliffs)if(!f.wallMask[i]||f.floorMask[i]||f.wallBindings[f.wallMaterialMap[i]]?.material!=='wall-cliff-rock'||r.projection.rim[i]<r.projection.cliffThreshold)fail('actual G19 source-derived gapped rim cliff missing');
 for(const i of r.projection.deckCells)if(ground(f,i)!=='surface-metal-floor'||!open(f,i))fail('actual external observation/maintenance decking missing');
 for(const v of r.projection.furniture)if(f.objectBindings[f.objectMap[v.index]]?.asset!==v.asset||f.objectCollisionMask[v.index])fail('physical observation or maintenance equipment missing');
 for(const s of r.projection.spurs)if(d[s.end]<0||r.projection.ridgeDistance[s.end]>r.projection.depth.surveyRidgeDistance||!s.path.length||s.path.some(i=>!open(f,i)||d[i]<0))fail('actual rim observation route missing');
 const proof=l?.landmarks?.find(x=>x.id===p.destinationLandmarkId),biomes=new Map();let water=0;for(let i=0;i<N;i++){if(d[i]>=0)biomes.set(f.biomeMap[i],(biomes.get(f.biomeMap[i])??0)+1);if(f.wallMask[i]&&f.wallBindings[f.wallMaterialMap[i]]?.material==='surface-deep-water-as-wall')water++;}
 const total=[...biomes.values()].reduce((a,b)=>a+b,0);if(!proof?.reachable||f.objectBindings[f.objectMap[r.destinationIndex]]?.asset!==p.landmarkAsset||d[r.destinationIndex]<40||r.projection.units.length<2||!r.projection.units.some(u=>u.use==='maintenance')||!r.projection.spurs.length||[...biomes.values()].filter(n=>n/total>.03).length<3)fail('physical observation/maintenance/rim route/three biomes missing '+JSON.stringify({distance:d[r.destinationIndex],biomes:[...biomes]}));
 return{status:'POSTWRITE_VERIFIED',world:'W05',floor:r.floor,chapter:r.chapter,sourceSha256:r.sourceSha256,projectionSha256:r.projectionSha256,rawSource:r.rawSource,rimCliffCells:r.projection.cliffs.length,units:r.projection.units.length,observationUnits:r.projection.units.filter(u=>u.use==='observation').length,maintenanceUnits:r.projection.units.filter(u=>u.use==='maintenance').length,sourceCells:r.projection.sourceCells.length,doors:doors.length,surveySpurs:r.projection.spurs.length,deckCells:r.projection.deckCells.length,optionalCalibrationPads:r.projection.calibrationPads.length,optionalTraces:r.projection.traces.length,readonlyCarrierCells:r.projection.readonly.length,preservedCoastBiomeCells:r.projection.coastBiomes.length,waterCells:water,biomeCount:biomes.size,biomeShares:Object.fromEntries([...biomes].map(([id,n])=>[id,n/total])),places:[{id:p.destinationLandmarkId,index:r.destinationIndex,distance:d[r.destinationIndex],asset:p.landmarkAsset}],finalMapSha256:g.finalMapSHA};
}
