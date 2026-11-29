import {validateSpringContent,produceSpring,verifySpring} from './mme-extreme-spring.js';
import {validateCalderaContent,produceCaldera,verifyCaldera} from './mme-extreme-caldera.js';
// T14 owns an explicit, bounded geological projection. G19's real land,
// valley, ridge and route owners remain authoritative; no river is invented.
import {validateGlacierContent,produceGlacier,verifyGlacier} from './mme-extreme-glacier.js';
import { canonicalMMESerialize, mmeSha256Hex } from './mme-contract.js';
import { k1FinalMapSHA } from './mme-k1-execution.js';
import { palette, paint, hash, field, writable, open, distances, biomeOwners, terrainFingerprint, sites, oval } from './mme-nature-fields.js';

export const EXTREME_CONTENT_SCHEMA = 't14-extreme-content-v1';
export const extremePlain = v => ArrayBuffer.isView(v) ? Array.from(v) : Array.isArray(v) ? v.map(extremePlain) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k,x]) => [k,extremePlain(x)])) : v;
export const extremeDigest = v => mmeSha256Hex(canonicalMMESerialize(extremePlain(v)));
const fail = message => { const error = new TypeError(`T14 extreme terrain: ${message}`); error.code = 'E_EXTREME_CONTENT'; throw error; };
const exact = (v,keys) => v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length === keys.length && keys.every(k => Object.hasOwn(v,k));
const adj = i => [i%64?i-1:-1,i%64<63?i+1:-1,i>=64?i-64:-1,i<4032?i+64:-1].filter(j=>j>=0);
const nearby = (i,r) => { const out=[]; for(let y=Math.max(0,(i>>6)-r);y<=Math.min(63,(i>>6)+r);y++) for(let x=Math.max(0,i%64-r);x<=Math.min(63,i%64+r);x++) out.push(y*64+x); return out; };
const material = (f,i) => f.wallMask[i] ? f.wallBindings[f.wallMaterialMap[i]]?.material : f.floorBindings[f.floorMaterialMap[i]]?.material;
const witness = (f,i) => [i,f.floorMask[i],f.wallMask[i],f.floorMaterialMap[i],f.wallMaterialMap[i],f.biomeMap[i],f.protectedRouteMask[i]];
const parents = new WeakMap();

export function requireExtremeFoundation(c) {
  if(!exact(c,['schemaVersion','generationVersion']) || c.schemaVersion!=='mme-foundation-v1' || c.generationVersion!=='mme-generation-v2') fail('explicit mme-generation-v2 foundation required');
  return c;
}
export function validateExtremeContent(p,id) {
  if(p?.world==='W06')return validateSpringContent(p,id);
  if(p?.world==='W05')return validateCalderaContent(p,id);
  if(p?.world==='W04')return validateGlacierContent(p,id);
  if(!exact(p,['schemaVersion','world','geographyPreset','chapters','destinationLandmarkId','landmarkAsset','places','source']) || p.schemaVersion!==EXTREME_CONTENT_SCHEMA || !['W01','W02','W03'].includes(p.world) || p.geographyPreset!==({W01:'G19',W02:'G10',W03:'G18'}[p.world]) || id!==undefined&&id!==`mme-14-${p.world.slice(1)}`) fail('implemented World/Geography identity or closed fields differ');
  if(!Array.isArray(p.chapters)||p.chapters.length!==3||p.chapters.some(x=>typeof x!=='string'||!x.trim()||x.length>100))fail('three bounded geological Depth chapters required');
  if(p.destinationLandmarkId!==({W01:'far-bench-cairn',W02:'island-lee-cairn',W03:'doline-bottom-cairn'}[p.world])||p.landmarkAsset!=='core:obstacle-standing-stone'||!Array.isArray(p.places)||p.places.length!==1||p.places.some(x=>!exact(x,['id','nameJa','asset'])||x.id!==p.destinationLandmarkId||x.asset!==p.landmarkAsset||typeof x.nameJa!=='string'||!x.nameJa.trim()||x.nameJa.length>100))fail('physical far-bank cairn declaration differs');
  const s=p.source;
  if(!exact(s,['pipelineId','file','fileSha256','bindingId','resourceRef','projectionRevision'])||s.pipelineId!==({W01:'PL22',W02:'PL41',W03:'PL07'}[p.world])||s.file!=='authoring/mme/pipelines/pipeline-library.v1.json'||!/^[a-f0-9]{64}$/.test(s.fileSha256)||s.bindingId!==({W01:'w01-strata-field',W02:'w02-crystal-nuclei',W03:'w03-doline-breaches'}[p.world])||s.resourceRef!==({W01:'mega-mega-expansion-t14:pl22-canyon-strata',W02:'mega-mega-expansion-t14:pl41-salt-island-nuclei',W03:'mega-mega-expansion-t14:pl07-doline-breaches'}[p.world])||s.projectionRevision!==({W01:'pl22-canyon-strata-v1',W02:'pl41-salt-residual-islands-v1',W03:'pl07-karst-closed-dolines-v2'}[p.world]))fail('genuine PL22 geological source identity differs');
  return p;
}
function canBlock(f,i) {
  const ns=adj(i).filter(j=>open(f,j)),domain=new Set(nearby(i,2)),q=ns.slice(0,1),seen=new Set(q);
  for(let h=0;h<q.length;h++)for(const j of adj(q[h]))if(j!==i&&domain.has(j)&&open(f,j)&&!seen.has(j)){seen.add(j);q.push(j);}
  return ns.every(j=>seen.has(j));
}
function components(mask) {
  const all=[],seen=new Uint8Array(4096);
  for(let i=0;i<4096;i++)if(mask[i]&&!seen[i]){const q=[i];seen[i]=1;for(let h=0;h<q.length;h++)for(const j of adj(q[h]))if(mask[j]&&!seen[j]){seen[j]=1;q.push(j);}all.push(q);}
  return all.sort((a,b)=>b.length-a.length||a[0]-b[0]);
}
function shortestPath(f,start,target) {
  const previous=new Int32Array(4096).fill(-1),q=[start];previous[start]=start;
  for(let h=0;h<q.length&&previous[target]<0;h++)for(const j of adj(q[h]))if(previous[j]<0&&open(f,j)){previous[j]=q[h];q.push(j);}
  if(previous[target]<0)fail('opposite bank has no actual four-connected crossing');
  const path=[target];while(path.at(-1)!==start)path.push(previous[path.at(-1)]);return path.reverse();
}
function distanceField(mask) {
  const d=new Int16Array(4096).fill(127),q=[];for(let i=0;i<4096;i++)if(mask[i]){d[i]=0;q.push(i);}
  for(let h=0;h<q.length;h++)for(const j of adj(q[h]))if(d[j]>d[q[h]]+1){d[j]=d[q[h]]+1;q.push(j);}return d;
}
function geologyFields(view) {
  const entry=name=>Object.entries(view.fieldSnapshots??{}).find(([id])=>id.endsWith('-'+name));
  const driver=entry('driver'),notch=entry('notch');
  const data=row=>Array.from((row?.[1]?.value??row?.[1])?.data??[]);
  const d=data(driver),n=data(notch);
  if(d.length!==4096||n.length!==4096||d.some(x=>!Number.isFinite(x))||n.some(x=>!Number.isFinite(x)))fail('actual G19 structural driver/notch Fields missing');
  return {driver:d,notch:n,fieldIds:{driver:driver[0],notch:notch[0]}};
}
function validateRaw(w,profile) {
  const outputs=w?.executed?.outputs,mask=outputs?.mask,warped=outputs?.field;
  if(w?.binding?.bindingId!==profile.source.bindingId||w.binding.sourceRef!==profile.source.resourceRef||Object.keys(w.binding.scope??{}).length||w.binding.executionContract?.purpose!=='preserve-raw'||w.executed?.mode!=='raw'||w.executed.nodeOrder?.join(',')!=='ridged,warp,threshold'||w.executed.trace?.some(n=>n.mode!=='raw')||mask?.type!=='binary-mask'||warped?.type!=='scalar-field'||mask.value?.width!==64||mask.value.height!==64||mask.value.data.length!==4096||warped.value?.data.length!==4096||Array.from(warped.value.data).some((v,i)=>!Number.isFinite(v)||mask.value.data[i]!==Number(v>=.45)))fail('genuine finite preserve-raw PL22 mask/warped field required');
  return extremePlain(outputs);
}
function crossings(f,driver,level) {
  const edges=[],candidates=[],blocked=[];
  for(let i=0;i<4096;i++)for(const j of [i%64<63?i+1:-1,i<4032?i+64:-1])if(j>=0&&(driver[i]<level)!==(driver[j]<level)){
    candidates.push([i,j]);
    if(open(f,i)&&open(f,j))edges.push([i,j]);
    else blocked.push({edge:[i,j],wall:!!(f.wallMask[i]||f.wallMask[j]),void:!(f.floorMask[i]&&f.floorMask[j])});
  }
  const touching=new Set(edges.flat()),groups=components(Uint8Array.from({length:4096},(_,i)=>touching.has(i)));
  return {level,candidates,blocked,edges,groups};
}

export function produceExtremeContent(f,o) {
  if(o.profile?.world==='W06')return produceSpring(f,o);
  if(o.profile?.world==='W05')return produceCaldera(f,o);
  if(o.profile?.world==='W04')return produceGlacier(f,o);
  const {profile,seed:s,floor}=o;validateExtremeContent(profile);
  if(f.bounds.width!==64||f.bounds.height!==64||![1,2,3].includes(floor))fail('bounded 64² geological Floor required');
  if(profile.world==='W03')return produceKarstDolines(f,o);
  if(profile.world==='W02')return produceSaltIslands(f,o);
  const raw=validateRaw(o.typedSource,profile),warp=raw.field.value.data,crest=raw.mask.value.data,{driver,notch,fieldIds}=geologyFields(o.view),p=palette(f),rock=p.wall('wall-cliff-rock'),gravel=p.ground('surface-gravel'),sand=p.ground('surface-sand'),stone=p.ground('surface-rough-rock'),barren=p.ground('surface-barren-ground'),pebbles=p.decor('pebble-cluster'),grass=p.decor('desert-grass'),owners=biomeOwners(f,['scree','bench','canyon-floor']);
  const originalWalls=Array.from(f.wallMask),originalOpen=Uint8Array.from({length:4096},(_,i)=>open(f,i)),readonly=[];
  for(let i=0;i<4096;i++)if(!writable(f,o,i))readonly.push(witness(f,i));
  const cells=Array.from({length:4096},(_,i)=>i).filter(i=>writable(f,o,i)),initialMain=new Set(components(originalOpen)[0]??[]),formalDistance=distanceField(originalWalls),roles=[];
  if(cells.length<500||readonly.length<30)fail('substantial genuine G19 country and semantic ownership required');
  const scarpWidth=[.018,.032,.047][floor-1],strata=[],scree=[],benches=[],wash=[];
  // The actual structural coordinate defines opposing banks and the dry wash.
  // The Raw warped scalar field changes scarp width and bedding, not its name.
  for(const i of cells){const offset=Math.abs(driver[i]-.5),nearRim=Math.min(Math.abs(driver[i]-.44),Math.abs(driver[i]-.56)),habitat=offset<.055?'canyon-floor':offset<.145||formalDistance[i]<5?'scree':'bench',ground=habitat==='canyon-floor'?sand:habitat==='scree'?gravel:warp[i]>.52?stone:barren;paint(f,i,ground);f.biomeMap[i]=owners[habitat];roles.push({index:i,habitat});(habitat==='canyon-floor'?wash:habitat==='scree'?scree:benches).push(i);if(nearRim<scarpWidth*(.7+warp[i]*.8)&&crest[i]&&notch[i]>.12)strata.push(i);}
  // Incremental local connectivity checks retain every upstream passage.
  // Full cliff cells exist only in their actual geology/source-supported band.
  const cliffs=[];
  for(const i of strata.sort((a,b)=>warp[b]-warp[a]||a-b))if(canBlock(f,i)){paint(f,i,stone,rock);cliffs.push(i);}
  const hollows=[],fans=[],claimed=new Set();
  for(const opportunity of sites(s^0x3719,['fan','hollow'],19)){
    const center=Math.round(opportunity.y)*64+Math.round(opportunity.x),offset=Math.abs(driver[center]-.5);
    if(!writable(f,o,center)||formalDistance[center]>9||offset>.17||hash(center,631,s)<.28)continue;
    const shape={...opportunity,rx:opportunity.rx*(.65+.13*floor),ry:opportunity.ry*.65},inside=nearby(center,12).filter(i=>!claimed.has(i)&&writable(f,o,i)&&open(f,i)&&oval(i%64,i>>6,shape)<1&&Math.abs(driver[i]-.5)<.18);
    if(inside.length<4)continue;
    const sheltered=inside.filter(i=>nearby(i,2).some(j=>f.wallMask[j]));
    if(opportunity.kind==='hollow'&&sheltered.length>2){for(const i of sheltered){claimed.add(i);f.floorMaterialMap[i]=sand;if(hash(i,634,s)<.14)f.decorationMap[i]=grass;}hollows.push({center,shape,cells:sheltered});}
    else if(opportunity.kind==='fan'){for(const i of inside){claimed.add(i);f.floorMaterialMap[i]=gravel;if(hash(i,637,s)<.11)f.decorationMap[i]=pebbles;}fans.push({center,shape,cells:inside});}
  }
  // Endpoints read the finished country. They do not carve a route or prescribe
  // a notch count, bearing, visiting order or optional landscape quota.
  const allComponents=components(Uint8Array.from({length:4096},(_,i)=>open(f,i))),country=allComponents.find(c=>c.some(i=>driver[i]<.36)&&c.some(i=>driver[i]>.64)),available=(country??[]).filter(i=>writable(f,o,i)&&initialMain.has(i)&&adj(i).every(j=>open(f,j))),insideStart=hash(991,17,s)<.5;
  const entryCandidates=available.filter(i=>insideStart?driver[i]>.64:driver[i]<.36),spawn=entryCandidates.sort((a,b)=>hash(a,641,s)-hash(b,641,s)||a-b)[0];
  if(spawn===undefined)fail('G19 lacks a safe entry on a real opposing bank');
  const d=distances(f,spawn),destinations=available.filter(i=>d[i]>=40&&(insideStart?driver[i]<.36:driver[i]>.64)),target=destinations.sort((a,b)=>d[b]-d[a]||hash(a,643,s)-hash(b,643,s)||a-b)[0];
  if(target===undefined||cliffs.length<8)fail('finished geology lacks a distant bank or actual scarps');
  const path=shortestPath(f,spawn,target),bands=[crossings(f,driver,.44),crossings(f,driver,.56)];
  if(bands.some(b=>!b.edges.length)||!path.some(i=>Math.abs(driver[i]-.5)<.055))fail('actual objective does not cross the dry canyon');
  const details=[];
  for(const i of cells)if(open(f,i)&&i!==spawn&&i!==target&&!f.decorationMap[i]){const lee=adj(i).some(j=>f.wallMask[j]),chance=hash(i,647,s);if(lee&&chance<.12&&field(i%64,i>>6,s^371,13)>.45){f.decorationMap[i]=grass;details.push({index:i,kind:'lee-grass'});}else if(!lee&&chance<.024){f.decorationMap[i]=pebbles;details.push({index:i,kind:'gravel-trace'});}}
  const w=o.typedSource,r={schemaVersion:profile.schemaVersion,world:'W01',seed:s,floor,chapter:profile.chapters[floor-1],spawnIndex:spawn,destinationIndex:target,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices:{[profile.destinationLandmarkId]:target},terrainSeal:terrainFingerprint(f),sourceSha256:extremeDigest(profile.source),rawSource:{pipelineId:'PL22',bindingId:w.binding.bindingId,resourceRef:w.binding.sourceRef,sourceSeed:w.sourceSeed,nodeOrder:w.executed.nodeOrder,trace:extremePlain(w.executed.trace),work:extremePlain(w.executed.budget.usage),limits:extremePlain(w.executed.budget.limits),outputsSha256:extremeDigest(raw)},rawOutputs:raw,geology:{driver,notch,fieldIds},readonly,sourceProjection:{scarpWidth,strata,cliffs,roles,scree,benches,wash,hollows,fans,details,path,bands,insideStart},authority:'Genuine G19 valley/ridge/land/water/route cells are unchanged. Actual PL22 warped strata shape additional land-side scarps; only real open gaps permit crossing. Endpoints select opposite banks after terrain exists; no river, vertical physics or canonical itinerary.'};
  f.decorationMap[spawn]=0;f.decorationMap[target]=0;f.compatibility={...f.compatibility,extremeContent:r};parents.set(f,extremeDigest(r));return r;
}

export function verifyExtremeContent(f,profile,goal,landmarks) {
  if(profile?.world==='W06')return verifySpring(f,profile,goal,landmarks);
  if(profile?.world==='W05')return verifyCaldera(f,profile,goal,landmarks);
  if(profile?.world==='W04')return verifyGlacier(f,profile,goal,landmarks);
  validateExtremeContent(profile);const r=f.compatibility?.extremeContent,sc=r?.sourceProjection;
  if(!r||parents.get(f)!==extremeDigest(r)||r.terrainSeal!==terrainFingerprint(f)||r.sourceSha256!==extremeDigest(profile.source)||goal?.status!=='POSTWRITE_VERIFIED'||goal.finalMapSHA!==k1FinalMapSHA(f)||goal.spawn.y*64+goal.spawn.x!==r.spawnIndex||goal.target.y*64+goal.target.x!==r.destinationIndex)fail('physical geology, private producer parent, source or goal differs');
  if(profile.world==='W03')return verifyKarstDolines(f,profile,goal,landmarks,r);
  if(profile.world==='W02')return verifySaltIslands(f,profile,goal,landmarks,r);
  if(extremeDigest(r.rawOutputs)!==r.rawSource.outputsSha256||r.rawSource.nodeOrder.join(',')!=='ridged,warp,threshold'||!sc||sc.scarpWidth!==[.018,.032,.047][r.floor-1]||r.chapter!==profile.chapters[r.floor-1])fail('genuine Raw source or geological Floor changed');
  for(const row of r.readonly)if(extremeDigest(witness(f,row[0]))!==extremeDigest(row))fail('upstream G19 owner changed');
  const {driver,notch}=r.geology,warp=r.rawOutputs.field.value.data,crest=r.rawOutputs.mask.value.data;
  for(const i of sc.cliffs)if(!f.wallMask[i]||material(f,i)!=='wall-cliff-rock'||!crest[i]||notch[i]<=.12||Math.min(Math.abs(driver[i]-.44),Math.abs(driver[i]-.56))>=sc.scarpWidth*(.7+warp[i]*.8)||!sc.strata.includes(i))fail('actual source-supported scarp disappeared');
  for(const h of sc.hollows)if(h.cells.some(i=>!open(f,i)||material(f,i)!=='surface-sand'||oval(i%64,i>>6,h.shape)>=1))fail('conditional wind hollow changed');
  for(const h of sc.fans)if(h.cells.some(i=>!open(f,i)||material(f,i)!=='surface-gravel'||oval(i%64,i>>6,h.shape)>=1))fail('conditional talus fan changed');
  const d=distances(f,r.spawnIndex),path=shortestPath(f,r.spawnIndex,r.destinationIndex),bands=[crossings(f,driver,.44),crossings(f,driver,.56)],counts=new Map();let branchCells=0,openCells=0;
  for(let i=0;i<4096;i++)if(d[i]>=0){openCells++;counts.set(f.biomeMap[i],(counts.get(f.biomeMap[i])??0)+1);if(adj(i).filter(j=>open(f,j)).length>=3)branchCells++;}
  const total=[...counts.values()].reduce((a,b)=>a+b,0),record=landmarks?.landmarks?.find(x=>x.id===profile.destinationLandmarkId);
  if((driver[r.spawnIndex]<.36)===(driver[r.destinationIndex]<.36)||d[r.destinationIndex]<40||!path.some(i=>Math.abs(driver[i]-.5)<.055)||bands.some(b=>!b.edges.length)||extremeDigest(bands)!==extremeDigest(sc.bands)||!record?.reachable||f.objectBindings[f.objectMap[r.destinationIndex]]?.asset!==profile.landmarkAsset)fail('far bank cairn or real limited cliff crossings lost');
  if(counts.size<3||[...counts.values()].filter(n=>n/total>=.03).length<3)fail('three meaningful spawn-connected T14 habitats missing');
  return {status:'POSTWRITE_VERIFIED',world:r.world,floor:r.floor,chapter:r.chapter,terrainSeal:r.terrainSeal,sourceSha256:r.sourceSha256,rawSource:r.rawSource,geologyFieldSha256:extremeDigest(r.geology),upstreamOwnerCells:r.readonly.length,cliffCells:sc.cliffs.length,scarpWidth:sc.scarpWidth,connectedCells:openCells,branchCells,crossingBands:bands.map(b=>({level:b.level,candidateEdges:b.candidates.length,closedEdges:b.blocked.length,wallClosedEdges:b.blocked.filter(e=>e.wall).length,voidClosedEdges:b.blocked.filter(e=>e.void).length,openEdges:b.edges.length,openShare:b.edges.length/b.candidates.length,openingComponents:b.groups.length,openingCells:b.groups.reduce((n,g)=>n+g.length,0),openingBounds:b.groups.map(g=>({x:Math.min(...g.map(i=>i%64)),y:Math.min(...g.map(i=>i>>6)),width:Math.max(...g.map(i=>i%64))-Math.min(...g.map(i=>i%64))+1,height:Math.max(...g.map(i=>i>>6))-Math.min(...g.map(i=>i>>6))+1,cells:g.length}))})),crossingPathCells:path.length,crossingPathSha256:extremeDigest(path),entryDriver:driver[r.spawnIndex],destinationDriver:driver[r.destinationIndex],optionalFanCount:sc.fans.length,optionalHollowCount:sc.hollows.length,conditionalDetailCount:sc.details.length,biomeCount:counts.size,biomeShares:Object.fromEntries([...counts].map(([id,n])=>[id,n/total])),places:[{id:profile.destinationLandmarkId,index:r.destinationIndex,distance:d[r.destinationIndex],asset:profile.landmarkAsset}],finalMapSha256:goal.finalMapSHA,authority:r.authority};
}

// W02's dry basin is deliberately open country. The genuine PL41 nuclei are
// residual-rock supports, never a replacement maze or a set of prop markers.
function saltRaw(w,profile) {
  const out=w?.executed?.outputs,field=out?.field,nuclei=out?.nuclei,mask=out?.mask;
  if(w?.binding?.bindingId!==profile.source.bindingId||w.binding.sourceRef!==profile.source.resourceRef||Object.keys(w.binding.scope??{}).length||w.binding.executionContract?.purpose!=='preserve-raw'||w.executed?.mode!=='raw'||w.executed.nodeOrder?.join(',')!=='worley,threshold,grow'||w.executed.trace?.some(n=>n.mode!=='raw'))fail('genuine preserve-raw PL41 execution required');
  for(const [value,type] of [[field,'scalar-field'],[nuclei,'binary-mask'],[mask,'binary-mask']])if(value?.type!==type||value.value?.width!==64||value.value.height!==64||value.value.data?.length!==4096)fail('real finite PL41 field/nuclei/growth outputs required');
  for(let i=0;i<4096;i++){
    if(!Number.isFinite(field.value.data[i])||nuclei.value.data[i]!==Number(field.value.data[i]>=.78))fail('actual Worley threshold differs');
    if(mask.value.data[i]!==Number(nearby(i,1).some(j=>nuclei.value.data[j])))fail('actual PL41 Moore dilation differs');
  }
  return extremePlain(out);
}
function islandShape(component,radius,s) {
  const distance=distanceField(Uint8Array.from({length:4096},(_,i)=>component.includes(i)));
  return {distance,cells:Array.from({length:4096},(_,i)=>i).filter(i=>distance[i]<=radius+field(i%64,i>>6,s^0x5179,9)*1.4)};
}
function produceSaltIslands(f,o) {
  const {profile,seed:s,floor}=o,raw=saltRaw(o.typedSource,profile),p=palette(f),stone=p.ground('surface-rough-rock'),gravel=p.ground('surface-gravel'),sand=p.ground('surface-sand'),wall=p.wall('wall-cliff-rock'),saltCrystal=p.decor('salt-crystals'),pebbles=p.decor('pebble-cluster'),owners=biomeOwners(f,['salt-flat','rock-apron','basin-margin']);
  // A material binding uses the existing sand atlas with explicit desaturation;
  // it remains dry salt ground when every environmental effect is disabled.
  const saltIndex=f.floorBindings.length;
  f.floorBindings.push(Object.freeze({...f.floorBindings[sand],appearance:Object.freeze({...f.floorBindings[sand].appearance,hsv:Object.freeze({hue:0,saturation:.12,value:1.45,alpha:1}),tint:'#fff8ec'})}));
  const readonly=[],writableMask=Uint8Array.from({length:4096},(_,i)=>Number(writable(f,o,i))),cells=[],originalWalls=Array.from(f.wallMask),upstreamDistance=distanceField(Uint8Array.from({length:4096},(_,i)=>!writableMask[i]));
  for(let i=0;i<4096;i++)if(writableMask[i])cells.push(i);else readonly.push(witness(f,i));
  if(cells.length<500||readonly.length<30)fail('genuine G10 dry basin and semantic owners required');
  // Choose supports in open basin country. Their complete maximum rock body
  // and two-cell dry moat fit inside the unchanged upstream domain.
  const nuclei=components(raw.nuclei.value.data).map(nucleus=>[...new Set(nucleus.flatMap(i=>nearby(i,1)))].filter(i=>raw.mask.value.data[i])),radius=[2,3,4][floor-1],maximum=4,candidates=[];
  for(const nucleus of nuclei){
    if(nucleus.length<4)continue;
    const center=nucleus.slice().sort((a,b)=>raw.field.value.data[b]-raw.field.value.data[a]||a-b)[0],maxShape=islandShape(nucleus,maximum,s);
    if(maxShape.cells.length<40||maxShape.cells.length>350||maxShape.cells.some(i=>upstreamDistance[i]<3))continue;
    candidates.push({center,nucleus,maxCells:maxShape.cells,score:hash(center,741,s)});
  }
  candidates.sort((a,b)=>a.score-b.score||a.center-b.center);
  if(!candidates.length)fail(`G10 has no authentic isolated PL41 residual-rock opportunity (${cells.length} dry cells, ${nuclei.length} nuclei)`);
  const selected=[candidates[0]];
  for(const candidate of candidates.slice(1))if(hash(candidate.center,743,s)<.29&&selected.every(other=>Math.hypot(candidate.center%64-other.center%64,(candidate.center>>6)-(other.center>>6))>18))selected.push(candidate);
  // First restore only the owned dry basin floor. Terminal water, rim, ridges
  // and upstream formal routes are immutable and witnessed below.
  for(const i of cells)paint(f,i,saltIndex);
  const islands=[],cliffs=[];
  for(const support of selected){
    const shape=islandShape(support.nucleus,radius,s),body=[];
    for(const i of shape.cells.sort((a,b)=>shape.distance[a]-shape.distance[b]||a-b))if(canBlock(f,i)){paint(f,i,stone,wall);body.push(i);cliffs.push(i);}
    if(body.length<30||components(Uint8Array.from({length:4096},(_,i)=>body.includes(i))).length!==1)fail('residual island is not a substantial connected rock body');
    islands.push({center:support.center,nucleus:support.nucleus,body,maxBody:support.maxCells});
  }
  const rockDistance=distanceField(Uint8Array.from({length:4096},(_,i)=>cliffs.includes(i))),waterMask=Uint8Array.from({length:4096},(_,i)=>!o.landMask[i]),waterDistance=distanceField(waterMask),mineralWidth=[1,2,3][floor-1],roles=[],aprons=[],flat=[],margin=[],mineralTongues=[];
  for(const i of cells)if(open(f,i)){
    const habitat=rockDistance[i]<=5?'rock-apron':upstreamDistance[i]<=4?'basin-margin':'salt-flat';
    f.biomeMap[i]=owners[habitat];roles.push({index:i,habitat});
    if(habitat==='rock-apron'){paint(f,i,rockDistance[i]<=2?stone:gravel);aprons.push(i);}
    else if(habitat==='basin-margin'){paint(f,i,gravel);margin.push(i);}
    else flat.push(i);
    // Coherent source-supported fingers follow the basin's remaining water
    // and the island foot. They widen with Depth without becoming a route.
    if((waterDistance[i]<9||rockDistance[i]<9)&&raw.field.value.data[i]>.38&&raw.field.value.data[i]<.38+.035*mineralWidth){f.floorMaterialMap[i]=sand;mineralTongues.push(i);}
  }
  const saltLenses=[],claimed=new Set();
  for(const opportunity of sites(s^0x7142,['crust'],16)){
    const center=Math.round(opportunity.y)*64+Math.round(opportunity.x);
    if(!writableMask[center]||waterDistance[center]>10||rockDistance[center]<3||raw.field.value.data[center]<.35||hash(center,747,s)<.38)continue;
    const shape={...opportunity,rx:opportunity.rx*.7,ry:opportunity.ry*(.4+.12*floor)},inside=nearby(center,12).filter(i=>!claimed.has(i)&&writableMask[i]&&open(f,i)&&oval(i%64,i>>6,shape)<1&&rockDistance[i]>2);
    if(inside.length<4)continue;
    for(const i of inside){claimed.add(i);f.floorMaterialMap[i]=saltIndex;if(hash(i,749,s)<.16)f.decorationMap[i]=saltCrystal;}
    saltLenses.push({center,shape,cells:inside});
  }
  const country=components(Uint8Array.from({length:4096},(_,i)=>open(f,i)))[0],mainDistance=distanceField(Uint8Array.from({length:4096},(_,i)=>islands[0].body.includes(i))),safe=country.filter(i=>writableMask[i]&&adj(i).every(j=>open(f,j))),entries=safe.filter(i=>mainDistance[i]>=22),spawn=entries.sort((a,b)=>hash(a,751,s)-hash(b,751,s)||a-b)[0];
  if(spawn===undefined)fail('salt basin lacks distant safe flat-country entry');
  const d=distances(f,spawn),targets=safe.filter(i=>mainDistance[i]>=2&&mainDistance[i]<=4&&d[i]>=32),target=targets.sort((a,b)=>d[b]-d[a]||hash(a,753,s)-hash(b,753,s)||a-b)[0];
  if(target===undefined)fail('real island foot lacks a distant reachable cairn approach');
  const details=[];
  for(const i of cells)if(open(f,i)&&!f.decorationMap[i]&&i!==spawn&&i!==target){const chance=hash(i,757,s);if(waterDistance[i]<7&&raw.field.value.data[i]>.55&&chance<.075){f.decorationMap[i]=saltCrystal;details.push({index:i,kind:'evaporite'});}else if(rockDistance[i]<5&&chance<.04){f.decorationMap[i]=pebbles;details.push({index:i,kind:'rock-scree'});}}
  const w=o.typedSource,r={schemaVersion:profile.schemaVersion,world:'W02',seed:s,floor,chapter:profile.chapters[floor-1],spawnIndex:spawn,destinationIndex:target,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices:{[profile.destinationLandmarkId]:target},terrainSeal:terrainFingerprint(f),sourceSha256:extremeDigest(profile.source),rawSource:{pipelineId:'PL41',bindingId:w.binding.bindingId,resourceRef:w.binding.sourceRef,sourceSeed:w.sourceSeed,nodeOrder:w.executed.nodeOrder,trace:extremePlain(w.executed.trace),work:extremePlain(w.executed.budget.usage),limits:extremePlain(w.executed.budget.limits),outputsSha256:extremeDigest(raw)},rawOutputs:raw,geology:{formalLand:Array.from(o.landMask),semanticMask:Array.from(o.semanticMask),landmass:extremePlain(o.view.landmassSnapshot)},readonly,sourceProjection:{radius,mineralWidth,islands,cliffs,aprons,flat,margin,roles,mineralTongues,saltLenses,details,path:shortestPath(f,spawn,target),saltIndex,originalWalls},authority:'Actual G10 closed basin, terminal water, rim and upstream routes retain ownership. Genuine PL41 Worley/threshold/dilation supports substantial continuous isolated residual-rock walls, surrounded by dry walkable salt country. Objectives select a real rock foot after terrain exists. No vertical climbing, flooding, moving mirage or fixed island itinerary.'};
  f.decorationMap[spawn]=0;f.decorationMap[target]=0;f.compatibility={...f.compatibility,extremeContent:r};parents.set(f,extremeDigest(r));return r;
}
function verifySaltIslands(f,profile,goal,landmarks,r) {
  const sc=r.sourceProjection;
  if(extremeDigest(r.rawOutputs)!==r.rawSource.outputsSha256||r.rawSource.nodeOrder.join(',')!=='worley,threshold,grow'||sc.radius!==[2,3,4][r.floor-1]||sc.mineralWidth!==r.floor||r.chapter!==profile.chapters[r.floor-1])fail('actual PL41 Raw or salt Depth changed');
  for(const row of r.readonly)if(extremeDigest(witness(f,row[0]))!==extremeDigest(row))fail('upstream G10 owner changed');
  const union=new Set(sc.cliffs),moats=[];
  for(const island of sc.islands){
    if(island.body.length<30||!island.nucleus.length||island.nucleus.some(i=>!r.rawOutputs.mask.value.data[i])||island.body.some(i=>!f.wallMask[i]||material(f,i)!=='wall-cliff-rock')||components(Uint8Array.from({length:4096},(_,i)=>island.body.includes(i))).length!==1)fail('real source-supported isolated rock body lost');
    const shape=islandShape(island.nucleus,sc.radius,r.seed),body=new Set(island.body),edge=[...new Set(island.body.flatMap(i=>adj(i)).filter(i=>!body.has(i)))];
    if(island.body.some(i=>!shape.cells.includes(i))||edge.some(i=>union.has(i)||!open(f,i)))fail('rock body not source supported or lacks its complete dry moat');
    moats.push({cells:edge.length,bounds:{x:Math.min(...island.body.map(i=>i%64)),y:Math.min(...island.body.map(i=>i>>6)),width:Math.max(...island.body.map(i=>i%64))-Math.min(...island.body.map(i=>i%64))+1,height:Math.max(...island.body.map(i=>i>>6))-Math.min(...island.body.map(i=>i>>6))+1}});
  }
  const d=distances(f,r.spawnIndex),counts=new Map();let connectedCells=0,branchCells=0;
  for(let i=0;i<4096;i++)if(d[i]>=0){connectedCells++;counts.set(f.biomeMap[i],(counts.get(f.biomeMap[i])??0)+1);if(adj(i).filter(j=>open(f,j)).length>=3)branchCells++;}
  const total=[...counts.values()].reduce((a,b)=>a+b,0),primaryDistance=distanceField(Uint8Array.from({length:4096},(_,i)=>sc.islands[0].body.includes(i))),landmark=landmarks?.landmarks?.find(x=>x.id===profile.destinationLandmarkId);
  if(d[r.destinationIndex]<32||primaryDistance[r.destinationIndex]<2||primaryDistance[r.destinationIndex]>4||!landmark?.reachable||f.objectBindings[f.objectMap[r.destinationIndex]]?.asset!==profile.landmarkAsset)fail('island foot cairn lacks a real distant approach');
  if([...counts.values()].filter(n=>n/total>=.03).length<3)fail('three meaningful salt basin habitats missing');
  return {status:'POSTWRITE_VERIFIED',world:r.world,floor:r.floor,chapter:r.chapter,terrainSeal:r.terrainSeal,sourceSha256:r.sourceSha256,rawSource:r.rawSource,geologyFieldSha256:extremeDigest(r.geology),upstreamOwnerCells:r.readonly.length,cliffCells:sc.cliffs.length,rockRadius:sc.radius,mineralWidth:sc.mineralWidth,islandCount:sc.islands.length,islands:sc.islands.map((island,n)=>({center:island.center,nucleusCells:island.nucleus.length,rockCells:island.body.length,moat:moats[n]})),connectedCells,branchCells,flatCells:sc.flat.length,rockApronCells:sc.aprons.length,marginCells:sc.margin.length,mineralTongueCells:sc.mineralTongues.length,optionalSaltLensCount:sc.saltLenses.length,conditionalDetailCount:sc.details.length,crossingPathCells:sc.path.length,crossingPathSha256:extremeDigest(sc.path),biomeCount:counts.size,biomeShares:Object.fromEntries([...counts].map(([id,n])=>[id,n/total])),places:[{id:profile.destinationLandmarkId,index:r.destinationIndex,distance:d[r.destinationIndex],asset:profile.landmarkAsset}],finalMapSha256:goal.finalMapSHA,authority:r.authority};
}

// W03 is surface karst: true G18 doline water owns the holes. Limestone lips
// stand around them; actual PL07 paths leave physical breaches through the lips.
function karstRaw(w,p) {
  const outputs=w?.executed?.outputs,types={mask:'binary-mask',cave:'binary-mask',regions:'region-set',centroids:'point-set',graph:'graph',paths:'path-set'};
  if(w?.binding?.bindingId!==p.source.bindingId||w.binding.sourceRef!==p.source.resourceRef||Object.keys(w.binding.scope??{}).length||Object.keys(w.binding.patchPolicy??{}).length||w.binding.executionContract?.purpose!=='preserve-raw'||w.executed?.mode!=='raw'||w.executed.context?.generationIdentityVersion!=='mme-generation-v2'||w.executed.nodeOrder?.join(',')!=='domain,cave,regions,centroids,delaunay,paths,mask'||w.executed.trace.some(n=>n.mode!=='raw'))fail('genuine preserve-raw PL07 v2 execution required');
  for(const [key,type]of Object.entries(types))if(outputs?.[key]?.type!==type)fail('actual PL07 '+key+' output required');
  for(const key of ['mask','cave'])if(outputs[key].value.width!==64||outputs[key].value.height!==64||outputs[key].value.data?.length!==4096||Array.from(outputs[key].value.data).some(x=>x!==0&&x!==1))fail('finite PL07 '+key+' raster required');
  const work=w.binding.workContract;
  if(!exact(work,['schemaVersion','maxWidth','maxHeight','maxRegions'])||work.schemaVersion!=='pipeline-work-contract-v1'||work.maxWidth!==64||work.maxHeight!==64||work.maxRegions!==64||w.executed.workPlan?.accounting!=='pipeline-node-once; sum-child-counters-except-nodes; output-items-max-v1; exact-geometry-v2')fail('explicit certified PL07 finite work contract required');
  return extremePlain(outputs);
}
const waterAt=(f,i)=>['surface-water','surface-deep-water','surface-river','surface-ocean','surface-lake'].includes(f.floorBindings[f.floorMaterialMap[i]]?.material)||/water/.test(f.wallBindings[f.wallMaterialMap[i]]?.material??'');
export function karstClosedWaterTopology(f) {
  const allWater=Uint8Array.from({length:4096},(_,i)=>Number(waterAt(f,i)&&!open(f,i))),closedHoles=components(allWater).filter(q=>q.every(i=>i%64>0&&i%64<63&&(i>>6)>0&&(i>>6)<63)),water=new Uint8Array(4096),owner=new Int16Array(4096).fill(-1),distance=new Int16Array(4096).fill(127),queue=[];
  for(let id=0;id<closedHoles.length;id++)for(const i of closedHoles[id]){water[i]=1;owner[i]=id;distance[i]=0;queue.push(i);}
  for(let h=0;h<queue.length;h++)for(const j of adj(queue[h]))if(distance[j]>distance[queue[h]]+1){distance[j]=distance[queue[h]]+1;owner[j]=owner[queue[h]];queue.push(j);}
  return {allWater,closedHoles,water,owner,distance};
}
// This geometry check has no producer-private receipt authority. Independent
// tests can prove that an open exterior shore does not qualify as a doline.
export function karstClosedDolineRelation(f,index,maxDistance=4) {
  const t=karstClosedWaterTopology(f),id=t.owner[index];
  if(!Number.isInteger(index)||!open(f,index)||id<0||t.distance[index]<1||t.distance[index]>maxDistance)fail('point is not a real closed-doline approach');
  return {closedDolineId:id,waterCells:t.closedHoles[id].length,distance:t.distance[index],closedWaterSha256:extremeDigest(t.closedHoles[id])};
}
function produceKarstDolines(f,o) {
  const {profile,seed:s,floor}=o,w=o.typedSource,raw=karstRaw(w,profile),p=palette(f),limestone=p.ground('surface-rough-rock'),gravel=p.ground('surface-gravel'),mud=p.ground('surface-mud'),wall=p.wall('wall-cliff-rock'),moss=p.decor('moss-patch'),pebbles=p.decor('pebble-cluster'),owners=biomeOwners(f,['limestone-pavement','collapse-rim','doline-bottom']);
  const chalk=f.floorBindings.length;f.floorBindings.push(Object.freeze({...f.floorBindings[limestone],appearance:Object.freeze({...f.floorBindings[limestone].appearance,hsv:Object.freeze({hue:0,saturation:.2,value:1.28,alpha:1}),tint:'#e1e4d7'})}));
  const readonly=[],writableMask=Uint8Array.from({length:4096},(_,i)=>Number(writable(f,o,i))),cells=[],topology=karstClosedWaterTopology(f),{water,closedHoles,owner:closedHoleOwner,distance:waterDistance,allWater}=topology,networkDistance=distanceField(raw.mask.value.data);
  for(let i=0;i<4096;i++)if(writableMask[i])cells.push(i);else readonly.push(witness(f,i));
  if(cells.length<500||water.reduce((n,v)=>n+v,0)<30||!closedHoles.length)fail('genuine G18 closed water holes and surface land required');
  for(const i of cells)paint(f,i,chalk);
  // Physical dry hollows are optional. A local CA wall-region pocket next to a
  // connection, well away from water, can retain gravel and a broken rock lip.
  const dryHollows=[],claimed=new Set();
  for(const opportunity of sites(s^0x7318,['dry-collapse'],14)){
    const center=Math.round(opportunity.y)*64+Math.round(opportunity.x);
    if(!writableMask[center]||waterDistance[center]<8||networkDistance[center]>4||!raw.cave.value.data[center]||hash(center,831,s)<.50)continue;
    const shape={...opportunity,rx:opportunity.rx*.55,ry:opportunity.ry*.5},inside=nearby(center,10).filter(i=>writableMask[i]&&!claimed.has(i)&&waterDistance[i]>5&&oval(i%64,i>>6,shape)<1);
    if(inside.length<9)continue;
    for(const i of inside)claimed.add(i);dryHollows.push({center,shape,cells:inside});
  }
  const hollowDistance=distanceField(Uint8Array.from({length:4096},(_,i)=>claimed.has(i))),lipRadius=[5,6,7][floor-1],breachWidth=[3,2,1][floor-1],rimCandidates=cells.filter(i=>(waterDistance[i]>=4&&waterDistance[i]<=lipRadius||hollowDistance[i]===1)&&raw.cave.value.data[i]&&networkDistance[i]>breachWidth),cliffs=[];
  for(const i of rimCandidates.sort((a,b)=>waterDistance[a]-waterDistance[b]||hash(a,833,s)-hash(b,833,s)||a-b))if(canBlock(f,i)){paint(f,i,limestone,wall);cliffs.push(i);}
  const regions=components(Uint8Array.from({length:4096},(_,i)=>open(f,i))),roles=[],bottom=[],rim=[],pavement=[],wetWidth=floor;
  // Quantiles follow water distance inside each real walking component. They
  // make shore/pavement habitats meaningful without painting fixed rectangles.
  for(const region of regions){const own=region.filter(i=>writableMask[i]),score=i=>waterDistance[i]+field(i%64,i>>6,s^0x7351,9)*1.8,sorted=own.slice().sort((a,b)=>score(a)-score(b)||a-b),low=score(sorted[Math.floor(sorted.length*.30)]??0),high=score(sorted[Math.floor(sorted.length*.64)]??0);
    for(const i of own){const habitat=score(i)<=low?'doline-bottom':score(i)<=high?'collapse-rim':'limestone-pavement',ground=habitat==='doline-bottom'?(raw.cave.value.data[i]||waterDistance[i]<=wetWidth+1?mud:gravel):habitat==='collapse-rim'?gravel:chalk;paint(f,i,ground);f.biomeMap[i]=owners[habitat];roles.push({index:i,habitat});(habitat==='doline-bottom'?bottom:habitat==='collapse-rim'?rim:pavement).push(i);}
  }
  // Damp tongues advance into the actual water-facing bottom with Depth;
  // collision lips and the separate ground distribution both change.
  const wetTongues=[];
  for(const i of bottom)if(waterDistance[i]<=2+wetWidth&&field(i%64,i>>6,s^0x7363,7)>.37){f.floorMaterialMap[i]=mud;wetTongues.push(i);}
  for(const h of dryHollows)for(const i of h.cells)if(open(f,i))f.floorMaterialMap[i]=gravel;
  const bottomSet=new Set(bottom);let spawn,target,targetDolineId,country,approachableDolineIds,best=-1;
  for(const region of regions){
    const safe=region.filter(i=>writableMask[i]&&adj(i).length===4&&adj(i).every(j=>open(f,j))),targets=safe.filter(i=>bottomSet.has(i)&&waterDistance[i]>=1&&waterDistance[i]<=3),ids=[...new Set(targets.map(i=>closedHoleOwner[i]))].filter(id=>id>=0);
    if(ids.length<2)continue;
    const ordered=targets.sort((a,b)=>closedHoles[closedHoleOwner[b]].length-closedHoles[closedHoleOwner[a]].length||hash(a,837,s)-hash(b,837,s)||a-b).slice(0,48);
    for(const candidate of ordered){const d=distances(f,candidate),entries=safe.filter(i=>d[i]>=40&&waterDistance[i]>=6).sort((a,b)=>d[b]-d[a]||hash(a,839,s)-hash(b,839,s)||a-b);if(entries.length&&d[entries[0]]>best){target=candidate;spawn=entries[0];targetDolineId=closedHoleOwner[candidate];country=region;approachableDolineIds=ids;best=d[spawn];}}
    if(spawn!==undefined)break;
  }
  if(spawn===undefined||cliffs.length<8)fail(`surface karst lacks a distant safe plateau/closed-bottom pair, multiple approachable dolines or real collapse lips (${cliffs.length} lips)`);
  const lipDistance=distanceField(Uint8Array.from({length:4096},(_,i)=>cliffs.includes(i))),observationCandidates=country.filter(i=>writableMask[i]&&open(f,i)&&bottomSet.has(i)&&waterDistance[i]>=1&&waterDistance[i]<=4&&lipDistance[i]>=1&&lipDistance[i]<=3&&Math.hypot(i%64-target%64,(i>>6)-(target>>6))>5),observationIndex=observationCandidates.sort((a,b)=>(closedHoleOwner[a]!==targetDolineId)-(closedHoleOwner[b]!==targetDolineId)||waterDistance[a]+lipDistance[a]-waterDistance[b]-lipDistance[b]||closedHoles[closedHoleOwner[b]].length-closedHoles[closedHoleOwner[a]].length||a-b)[0];
  if(observationIndex===undefined)fail('no genuine closed-doline bottom/lip observation relationship');
  const details=[];
  for(const i of cells)if(open(f,i)&&i!==spawn&&i!==target){const chance=hash(i,841,s);if(bottomSet.has(i)&&waterDistance[i]<=5&&chance<.10&&field(i%64,i>>6,s^0x7363,7)>.37){f.decorationMap[i]=moss;details.push({index:i,kind:'damp-moss'});}else if(adj(i).some(j=>f.wallMask[j])&&chance<.06){f.decorationMap[i]=pebbles;details.push({index:i,kind:'collapse-rubble'});}}
  const r={schemaVersion:profile.schemaVersion,world:'W03',seed:s,floor,chapter:profile.chapters[floor-1],spawnIndex:spawn,destinationIndex:target,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices:{[profile.destinationLandmarkId]:target},terrainSeal:terrainFingerprint(f),sourceSha256:extremeDigest(profile.source),rawSource:{pipelineId:'PL07',bindingId:w.binding.bindingId,resourceRef:w.binding.sourceRef,sourceSeed:w.sourceSeed,nodeOrder:w.executed.nodeOrder,trace:extremePlain(w.executed.trace),work:extremePlain(w.executed.budget.usage),limits:extremePlain(w.executed.budget.limits),context:extremePlain(w.executed.context),workPlan:extremePlain(w.executed.workPlan),outputsSha256:extremeDigest(raw)},rawOutputs:raw,geology:{formalLand:Array.from(o.landMask),semanticMask:Array.from(o.semanticMask),allPhysicalWater:Array.from(allWater),water:Array.from(water),closedHoleOwner:Array.from(closedHoleOwner),waterDistance:Array.from(waterDistance),networkDistance:Array.from(networkDistance),closedHoles},readonly,sourceProjection:{lipRadius,breachWidth,wetWidth,cliffs,rimCandidates,bottom,rim,pavement,roles,wetTongues,dryHollows,details,targetDolineId,approachableDolineIds,observationIndex,observedDolineId:closedHoleOwner[observationIndex],observationLipDistance:lipDistance[observationIndex],path:shortestPath(f,spawn,target)},authority:'Surface G18 karst: genuine closed doline water, streams, watersheds and upstream route owners are unchanged. Actual PL07 CA regions and Delaunay paths condition physical limestone collapse lips and traversable breaches. Dry pavement and wet open bottoms form a basin field, not underground cave rooms. No falling, climbing, hidden vertical level or fixed basin itinerary.'};
  f.decorationMap[spawn]=0;f.decorationMap[target]=0;f.compatibility={...f.compatibility,extremeContent:r};parents.set(f,extremeDigest(r));return r;
}
function verifyKarstDolines(f,p,goal,landmarks,r) {
  const sc=r.sourceProjection,g=r.geology;
  if(extremeDigest(r.rawOutputs)!==r.rawSource.outputsSha256||r.rawSource.nodeOrder.join(',')!=='domain,cave,regions,centroids,delaunay,paths,mask'||sc.lipRadius!==[5,6,7][r.floor-1]||sc.breachWidth!==[3,2,1][r.floor-1]||sc.wetWidth!==r.floor||r.chapter!==p.chapters[r.floor-1])fail('actual PL07 source or karst Depth differs');
  for(const row of r.readonly)if(extremeDigest(witness(f,row[0]))!==extremeDigest(row))fail('upstream G18 owner changed');
  for(let i=0;i<4096;i++)if(g.water[i]&&(!waterAt(f,i)||open(f,i)))fail('actual doline water hole disappeared');
  for(const i of sc.cliffs)if(!f.wallMask[i]||material(f,i)!=='wall-cliff-rock'||!r.rawOutputs.cave.value.data[i]||g.networkDistance[i]<=sc.breachWidth||!sc.rimCandidates.includes(i))fail('source-supported physical collapse lip disappeared');
  const d=distances(f,r.spawnIndex),counts=new Map();let connectedCells=0,branchCells=0;
  for(let i=0;i<4096;i++)if(d[i]>=0){connectedCells++;counts.set(f.biomeMap[i],(counts.get(f.biomeMap[i])??0)+1);if(adj(i).filter(j=>open(f,j)).length>=3)branchCells++;}
  const total=[...counts.values()].reduce((a,b)=>a+b,0),landmark=landmarks?.landmarks?.find(x=>x.id===p.destinationLandmarkId),closed=g.closedHoles;
  if(d[r.destinationIndex]<40||g.waterDistance[r.spawnIndex]<6||g.waterDistance[r.destinationIndex]>3||!sc.bottom.includes(r.destinationIndex)||!landmark?.reachable||f.objectBindings[f.objectMap[r.destinationIndex]]?.asset!==p.landmarkAsset)fail('doline-bottom cairn lacks its actual plateau approach');
  if([...counts.values()].filter(n=>n/total>=.03).length<3)fail('three meaningful spawn-connected karst habitats missing');
  const actual=karstClosedWaterTopology(f),targetRelation=karstClosedDolineRelation(f,r.destinationIndex,3),observationRelation=karstClosedDolineRelation(f,sc.observationIndex,4),lipDistance=distanceField(Uint8Array.from({length:4096},(_,i)=>sc.cliffs.includes(i)));
  if(extremeDigest(actual.closedHoles)!==extremeDigest(closed)||extremeDigest(Array.from(actual.water))!==extremeDigest(g.water)||extremeDigest(Array.from(actual.owner))!==extremeDigest(g.closedHoleOwner)||extremeDigest(Array.from(actual.distance))!==extremeDigest(g.waterDistance)||targetRelation.closedDolineId!==sc.targetDolineId||observationRelation.closedDolineId!==sc.observedDolineId||d[sc.observationIndex]<0||lipDistance[sc.observationIndex]>3||lipDistance[sc.observationIndex]!==sc.observationLipDistance||sc.approachableDolineIds.length<2||sc.approachableDolineIds.some(id=>!sc.bottom.some(i=>d[i]>=0&&g.closedHoleOwner[i]===id&&g.waterDistance[i]<=3)))fail('closed-doline target, approachable group or real bottom/lip observation lost');
  if(!closed.length||sc.cliffs.length<8)fail('actual closed holes or collision-bearing lips missing');
  return {status:'POSTWRITE_VERIFIED',world:r.world,floor:r.floor,chapter:r.chapter,terrainSeal:r.terrainSeal,sourceSha256:r.sourceSha256,rawSource:r.rawSource,geologyFieldSha256:extremeDigest(g),upstreamOwnerCells:r.readonly.length,cliffCells:sc.cliffs.length,closedDolineCount:closed.length,closedDolineCells:closed.reduce((n,q)=>n+q.length,0),closedDolines:closed.map(q=>({cells:q.length,center:q[Math.floor(q.length/2)]})),targetDoline:targetRelation,observedDoline:{...observationRelation,index:sc.observationIndex,lipDistance:sc.observationLipDistance},approachableDolineCount:sc.approachableDolineIds.length,lipRadius:sc.lipRadius,breachWidth:sc.breachWidth,wetWidth:sc.wetWidth,connectedCells,branchCells,bottomCells:sc.bottom.length,rimCells:sc.rim.length,pavementCells:sc.pavement.length,wetTongueCells:sc.wetTongues.length,optionalDryHollowCount:sc.dryHollows.length,conditionalDetailCount:sc.details.length,crossingPathCells:sc.path.length,crossingPathSha256:extremeDigest(sc.path),entryWaterDistance:g.waterDistance[r.spawnIndex],destinationWaterDistance:g.waterDistance[r.destinationIndex],biomeCount:counts.size,biomeShares:Object.fromEntries([...counts].map(([id,n])=>[id,n/total])),places:[{id:p.destinationLandmarkId,index:r.destinationIndex,distance:d[r.destinationIndex],asset:p.landmarkAsset}],finalMapSha256:goal.finalMapSHA,authority:r.authority};
}
