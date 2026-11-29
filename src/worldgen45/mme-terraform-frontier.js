// A climate-governed trial landscape on genuine G01, using original PL42 seams.
import {normalizeBinding} from '../core-visuals/bindings.js';
import {hash,paint,open,distances,terrainFingerprint,biomeOwners} from './mme-nature-fields.js';
import {k1FinalMapSHA} from './mme-k1-execution.js';
import {glacierDigest as digest} from './mme-extreme-glacier-codec.js';
import {TERRAFORM_SOURCE_SHA256,TERRAFORM_POOL_SHA256,TERRAFORM_POOL_ID,TERRAFORM_TEMPLATES} from './mme-terraform-library.generated.js';

export const terraformDigest=digest;
const N=4096,W=64,parents=new WeakMap();
const channels=['floorMask','wallMask','objectCollisionMask','biomeMap','floorMaterialMap','wallMaterialMap','objectMap','decorationMap'];
const fail=m=>{const e=new TypeError('T17 terraform: '+m);e.code='E_PLANET_CONTENT';throw e;};
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
export const terraformNeighbours=i=>[i%W?i-1:-1,i%W<63?i+1:-1,i>=W?i-W:-1,i<N-W?i+W:-1].filter(j=>j>=0);
const near=(i,r)=>{const out=[];for(let y=Math.max(0,(i>>6)-r);y<=Math.min(63,(i>>6)+r);y++)for(let x=Math.max(0,i%64-r);x<=Math.min(63,i%64+r);x++)out.push(y*64+x);return out;};
export function terraformComponents(mask){const seen=new Uint8Array(N),out=[];for(let i=0;i<N;i++)if(mask[i]&&!seen[i]){const q=[i];seen[i]=1;for(let n=0;n<q.length;n++)for(const j of terraformNeighbours(q[n]))if(mask[j]&&!seen[j]){seen[j]=1;q.push(j);}out.push(q);}return out.sort((a,b)=>b.length-a.length||a[0]-b[0]);}
function bind(f,kind,raw){const v=normalizeBinding(kind,raw),a=f[`${kind}Bindings`];if(!a.length)a.push(null);let n=a.findIndex(x=>JSON.stringify(x)===JSON.stringify(v));if(n<0){if(a.length>=256)fail('binding ceiling');n=a.length;a.push(v);}return n;}
function actualFields(view){const out={};for(const key of ['elevation','moisture','temperature']){const row=Object.entries(view.fieldSnapshots??{}).find(([id])=>id.endsWith('-'+key)),v=row?.[1]?.value??row?.[1];if(v?.data?.length!==N||Array.from(v.data).some(n=>!Number.isFinite(n)))fail('actual G01 '+key+' absent');out[key]=Array.from(v.data);}return out;}
function fieldDistance(mask){const d=new Int16Array(N).fill(127),q=[];for(let i=0;i<N;i++)if(mask[i]){d[i]=0;q.push(i);}for(let n=0;n<q.length;n++)for(const j of terraformNeighbours(q[n]))if(d[j]>d[q[n]]+1){d[j]=d[q[n]]+1;q.push(j);}return d;}
let checked=false;
export function validateTerraformContent(p,id){
  if(!exact(p,['schemaVersion','world','geographyPreset','chapters','destinationLandmarkId','landmarkAsset','places','source'])||p.schemaVersion!=='t17-planet-content-v1'||p.world!=='W06'||p.geographyPreset!=='G01'||id!==undefined&&id!==null&&id!=='mme-17-06')fail('closed W06/G01 identity required');
  if(!Array.isArray(p.chapters)||p.chapters.length!==3||p.chapters.some(s=>typeof s!=='string'||!s||s.length>80)||p.destinationLandmarkId!=='frontier-atmosphere-reactor'||p.landmarkAsset!=='core:obstacle-experiment-reactor'||!Array.isArray(p.places)||p.places.length!==1||!exact(p.places[0],['id','nameJa','asset'])||p.places[0].id!==p.destinationLandmarkId||p.places[0].asset!==p.landmarkAsset||!p.places[0].nameJa)fail('three chapters and real frontier reactor required');
  const s=p.source;if(!exact(s,['kind','pipelineId','file','fileSha256','projectionRevision','poolId','poolSha256'])||s.kind!=='sealed-build-time'||s.pipelineId!=='PL42'||s.file!=='authoring/mme/content/sources/t17-terraform-pl42.v1.json'||s.fileSha256!==TERRAFORM_SOURCE_SHA256||!['pl42-climate-trial-districts-v1','pl42-climate-trial-districts-v2'].includes(s.projectionRevision)||s.poolId!==TERRAFORM_POOL_ID||s.poolSha256!==TERRAFORM_POOL_SHA256)fail('complete original PL42 source identity differs');
  if(!checked){if(TERRAFORM_TEMPLATES.length!==6||digest(TERRAFORM_TEMPLATES)!==TERRAFORM_POOL_SHA256)fail('original source pool changed');for(const t of TERRAFORM_TEMPLATES){const raw=t.raw,converted=t.interpreted;if(raw?.type!=='categorical-field'||raw.value.data.length!==N||converted?.type!=='tile-map'||converted.value.data.length!==N||digest(raw)!==t.receipt.rawSha256||digest(converted)!==t.receipt.interpretedSha256||t.receipt.nodeOrder.join(',')!=='partition'||t.receipt.work.evaluations>128000||t.receipt.work.cells>5120||t.receipt.work.nodes!==1)fail('genuine original execution receipt differs');for(let i=0;i<N;i++){const value=raw.value.data[i];if(!Number.isInteger(value)||value<0||value>4294967295||converted.value.data[i]!==Number(terraformNeighbours(i).some(j=>raw.value.data[j]!==value)))fail('opaque label equality/converter changed');}}checked=true;}return p;
}
export function projectTerraformSource(p,seed,floor=1){
  validateTerraformContent(p);if(![1,2,3].includes(floor))fail('unsupported source Floor');
  const base=Math.floor(hash(1706,11,seed)*6),template=TERRAFORM_TEMPLATES[(base+(floor-1)*2)%6],turn=Math.floor(hash(1706,13,seed)*4),flip=hash(1706,17,seed)<.5,sourceIndex=[];
  for(let i=0;i<N;i++){let x=i%64,y=i>>6;if(flip)x=63-x;for(let n=0;n<turn;n++)[x,y]=[63-y,x];sourceIndex.push(y*64+x);}
  return{template,sourceIndex,labels:sourceIndex.map(i=>template.raw.value.data[i]),seams:sourceIndex.map(i=>template.interpreted.value.data[i]),transform:{base,turn,flip,depthTemplatePhase:(floor-1)*2}};
}
export function deriveTerraformDistricts(labels,seams,free,fields,floor,seed){
  const byLabel=new Map();for(let i=0;i<N;i++)if(free[i]){const key=labels[i];if(!byLabel.has(key))byLabel.set(key,[]);byLabel.get(key).push(i);}
  const districts=[...byLabel].map(([label,cells])=>{const mean=key=>cells.reduce((n,i)=>n+fields[key][i],0)/cells.length;const elevation=mean('elevation'),moisture=mean('moisture'),temperature=mean('temperature'),score=moisture*.5+(1-elevation)*.3+(1-Math.abs(temperature-.55))*.2;return{label,cells,interior:cells.filter(i=>!seams[i]),score,elevation,moisture,temperature,centroid:{x:cells.reduce((n,i)=>n+i%64,0)/cells.length,y:cells.reduce((n,i)=>n+(i>>6),0)/cells.length}};}).sort((a,b)=>a.score-b.score||a.centroid.y-b.centroid.y||a.centroid.x-b.centroid.x);
  const scores=districts.flatMap(d=>d.cells.map(()=>d.score)).sort((a,b)=>a-b);if(!scores.length)fail('no original G01 trial land');const bareCut=scores[Math.floor(scores.length*.35)],liveCut=scores[Math.floor(scores.length*[.78,.62,.46][floor-1])];
  for(const d of districts){d.kind=d.score<bareCut?0:d.score<liveCut?1:2;d.bedCandidate=d.kind===2&&d.interior.length>=6&&hash(Math.round(d.centroid.x),Math.round(d.centroid.y),seed^170625)<.8;}
  return{districts,bareCut,liveCut,authority:'Opaque label equality groups space only. Real G01 moisture/elevation/temperature determine treatment suitability; no numeric site-label role table.'};
}
export function canAdmitTerraformBed(f,cells,budget){
  const excluded=new Set(cells),edges=[...new Set(cells.flatMap(terraformNeighbours).filter(i=>!excluded.has(i)&&open(f,i)))];if(edges.length<2)return false;
  const remaining=new Set(edges.slice(1)),seen=new Uint8Array(N),q=[edges[0]];seen[edges[0]]=1;budget.attempts++;
  for(let n=0;n<q.length&&remaining.size;n++){if(budget.visits>=budget.maximumVisits){budget.exhausted=true;return false;}budget.visits++;for(const j of terraformNeighbours(q[n]))if(!seen[j]&&!excluded.has(j)&&open(f,j)){seen[j]=1;q.push(j);remaining.delete(j);}}
  return !remaining.size;
}
export function terraformNativeEnvelope(originalOpen){
  return terraformComponents(Uint8Array.from(originalOpen)).map(cells=>({cells,area:cells.length,first:Math.min(...cells),minX:Math.min(...cells.map(i=>i%64)),maxX:Math.max(...cells.map(i=>i%64)),minY:Math.min(...cells.map(i=>i>>6)),maxY:Math.max(...cells.map(i=>i>>6))}));
}
export function canAdmitTerraformEnvelope(f,cells,envelope,budget=null){
  const excluded=new Set(cells),survivors=[];
  for(const original of envelope){
    const current={count:0,first:N,minX:64,maxX:-1,minY:64,maxY:-1};
    for(const i of original.cells){if(budget&&++budget.extentVisits>budget.maximumExtentVisits)fail('native-envelope work budget exhausted');if(!excluded.has(i)&&open(f,i)){const x=i%64,y=i>>6;current.count++;current.first=Math.min(current.first,i);current.minX=Math.min(current.minX,x);current.maxX=Math.max(current.maxX,x);current.minY=Math.min(current.minY,y);current.maxY=Math.max(current.maxY,y);}}
    if(!current.count||['minX','maxX','minY','maxY'].some(k=>current[k]!==original[k]))return false;
    survivors.push(current);
  }
  const total=survivors.reduce((n,r)=>n+r.count,0),main=survivors[0];
  return Boolean(main&&main.count/total>=.35&&survivors.every(r=>r===main||r.count<main.count||r.count===main.count&&main.first<r.first));
}
export function produceTerraformFrontier(f,o){
  const {profile,seed,floor}=o;validateTerraformContent(profile);if(f.bounds.width!==64||f.bounds.height!==64||o.landMask?.length!==N||o.semanticMask?.length!==N||![1,2,3].includes(floor)||o.typedSource)fail('real full64 G01 and sealed original PL42 required');
  const source=projectTerraformSource(profile,seed,floor),fields=actualFields(o.view),land=Array.from(o.landMask),originalOpen=Array.from({length:N},(_,i)=>Number(open(f,i))),protectedRoute=Array.from(f.protectedRouteMask),free=Uint8Array.from({length:N},(_,i)=>Number(i%64>1&&i%64<62&&(i>>6)>1&&(i>>6)<62&&land[i]&&!o.semanticMask[i]&&!protectedRoute[i]&&originalOpen[i])),readonly=Array.from({length:N},(_,i)=>i).filter(i=>!free[i]).map(i=>[i,...channels.map(k=>f[k][i])]);
  const trial=deriveTerraformDistricts(source.labels,source.seams,free,fields,floor,seed),ground=(material)=>bind(f,'floor',{materialSet:'yu-standard-tiles:standard-materials',material}),bare=ground('surface-barren-ground'),soil=ground('surface-mud'),live=ground('surface-moss'),trail=ground('surface-trail'),bedWall=bind(f,'wall',{asset:'core:wall-biotech-wall'}),lab=bind(f,'floor',{asset:'core:floor-laboratory-tile'}),seedling=bind(f,'decoration',{asset:'core:decor-seedling'}),canister=bind(f,'decoration',{asset:'core:decor-oxygen-canister'}),owners=biomeOwners(f,['regolith-flat','sheltered-deposit','alien-growth','artificial-surface']),roles=new Int8Array(N).fill(-1),ownedSeams=[];
  for(const d of trial.districts)for(const i of d.cells){roles[i]=d.kind;paint(f,i,[bare,soil,live][d.kind]);f.biomeMap[i]=owners[['regolith-flat','sheltered-deposit','alien-growth'][d.kind]];if(source.seams[i]){f.floorMaterialMap[i]=trail;f.biomeMap[i]=owners['artificial-surface'];ownedSeams.push(i);}}
  const v2=profile.source.projectionRevision==='pl42-climate-trial-districts-v2',envelope=v2?terraformNativeEnvelope(originalOpen):null;
  const beds=[],rejectedBeds=[],budget={attempts:0,visits:0,maximumVisits:2000000,exhausted:false};
  if(v2)Object.assign(budget,{extentVisits:0,maximumExtentVisits:N*128});
  for(const d of trial.districts.filter(d=>d.bedCandidate).sort((a,b)=>b.score-a.score||a.centroid.y-b.centroid.y)){
    // A whole locally owned source interior is adopted atomically. Protected
    // or foreign owner holes are never converted into counterfeit plot cells.
    const originalInterior=Array.from({length:N},(_,i)=>i).filter(i=>source.labels[i]===d.label&&!source.seams[i]&&land[i]&&originalOpen[i]);
    if(originalInterior.some(i=>!free[i])){rejectedBeds.push({label:d.label,reason:'foreign-interior-owner'});continue;}
    if(v2&&!canAdmitTerraformEnvelope(f,d.interior,envelope,budget)){rejectedBeds.push({label:d.label,reason:'original-native-envelope'});continue;}
    if(!canAdmitTerraformBed(f,d.interior,budget)){rejectedBeds.push({label:d.label,reason:'native-connectivity'});continue;}
    for(const i of d.interior){paint(f,i,live,bedWall);f.biomeMap[i]=owners['alien-growth'];}beds.push({label:d.label,cells:d.interior,score:d.score});
  }
  if(!beds.length||budget.exhausted)fail('actual adopted living trial bed absent or budget exhausted');
  const bedCells=beds.flatMap(b=>b.cells),bedMask=Uint8Array.from({length:N},(_,i)=>Number(bedCells.includes(i))),bedDistance=fieldDistance(bedMask),seedlings=[],canisters=[];
  for(const d of trial.districts)for(const i of d.cells)if(open(f,i)){if(!source.seams[i]&&d.kind===2&&bedDistance[i]<=4&&hash(i,170631,seed)<.08){f.decorationMap[i]=seedling;seedlings.push(i);}else if(source.seams[i]&&bedDistance[i]<=2&&hash(i,170633,seed)<.012){f.decorationMap[i]=canister;canisters.push(i);}}
  let chosen;const diagnostics=[];
  for(const country of terraformComponents(Uint8Array.from({length:N},(_,i)=>Number(open(f,i))))){
    const candidates=country.filter(i=>free[i]&&source.seams[i]&&bedDistance[i]<=2&&terraformNeighbours(i).filter(j=>open(f,j)).length>=3&&near(i,3).some(j=>free[j]&&roles[j]>=0&&roles[j]<2&&source.labels[j]!==source.labels[i]&&open(f,j))).sort((a,b)=>hash(a,170637,seed)-hash(b,170637,seed));
    for(const target of candidates){const distance=distances(f,target),starts=country.filter(i=>free[i]&&distance[i]>=32&&terraformNeighbours(i).filter(j=>open(f,j)).length>=2).sort((a,b)=>distance[b]-distance[a]||a-b);if(starts.length){chosen={target,spawn:starts[0]};break;}}diagnostics.push({openCells:country.length,frontierCandidates:candidates.length});if(chosen)break;
  }
  if(!chosen)fail('actual climate frontier/remote entry absent '+JSON.stringify({beds:beds.length,diagnostics}));
  const destinationIndex=chosen.target,spawnIndex=chosen.spawn,apron=near(destinationIndex,1).filter(i=>free[i]&&source.seams[i]&&open(f,i));for(const i of apron){f.floorMaterialMap[i]=lab;f.biomeMap[i]=owners['artificial-surface'];}
  for(const i of [spawnIndex,destinationIndex]){f.objectMap[i]=0;f.objectCollisionMask[i]=0;f.decorationMap[i]=0;}
  const r={schemaVersion:profile.schemaVersion,world:'W06',seed,floor,chapter:profile.chapters[floor-1],spawnIndex,destinationIndex,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices:{[profile.destinationLandmarkId]:destinationIndex},terrainSeal:terrainFingerprint(f),sourceSha256:digest(profile.source),rawSource:source.template.receipt,sourceProjection:{templateId:source.template.id,transform:source.transform,sourceIndex:source.sourceIndex},labels:source.labels,seams:source.seams,geography:{land,originalOpen,semanticMask:Array.from(o.semanticMask),protectedRoute,fields},free:Array.from(free),readonly,roles:Array.from(roles),trial,beds,bedCells,ownedSeams,rejectedBeds,seedlings,canisters,apron,admission:budget,authority:'Real finite G01 land/water and upstream ownership stay exact. Genuine original PL42 equality seams remain open; climate-selected whole owned interiors are adopted as physically blocking living trial beds after connectivity proof. Other districts are untreated or conditioning open ground. No label number is a role, no target-carved path, moving ecological simulation or R1 capability.'};
  if(v2){r.nativeEnvelope=envelope.map(({cells,...value})=>value);r.authority+=' Successor-v2 also preserves every native open component x/y extent and original major-component identity with the unchanged .35 share floor.';}
  f.compatibility={...f.compatibility,planetContent:r};parents.set(f,digest(r));return r;
}
export function verifyTerraformFrontier(f,p,goal,landmarks){
  validateTerraformContent(p);const r=f.compatibility?.planetContent;if(!r||r.world!=='W06'||parents.get(f)!==digest(r)||r.terrainSeal!==terrainFingerprint(f)||r.sourceSha256!==digest(p.source)||goal?.status!=='POSTWRITE_VERIFIED'||goal.finalMapSHA!==k1FinalMapSHA(f)||goal.spawn.y*64+goal.spawn.x!==r.spawnIndex||goal.target.y*64+goal.target.x!==r.destinationIndex)fail('private geography/source/Goal parent changed');
  const source=projectTerraformSource(p,r.seed,r.floor);if(digest(source.labels)!==digest(r.labels)||digest(source.seams)!==digest(r.seams)||digest(source.sourceIndex)!==digest(r.sourceProjection.sourceIndex)||source.template.id!==r.sourceProjection.templateId)fail('actual opaque partition/converter changed');
  const derived=deriveTerraformDistricts(source.labels,source.seams,Uint8Array.from(r.free),r.geography.fields,r.floor,r.seed);if(digest(derived)!==digest(r.trial))fail('actual G01 climate adoption differs');
  if(p.source.projectionRevision==='pl42-climate-trial-districts-v2'){const envelope=terraformNativeEnvelope(r.geography.originalOpen);if(digest(envelope.map(({cells,...value})=>value))!==digest(r.nativeEnvelope)||!canAdmitTerraformEnvelope(f,[],envelope)||r.admission.maximumExtentVisits!==N*128||r.admission.extentVisits>r.admission.maximumExtentVisits)fail('original native extent/major component changed');}
  for(const row of r.readonly)for(const[n,k]of channels.entries())if(f[k][row[0]]!==row[n+1])fail('original unowned geography/carrier altered');
  if(!r.beds.length||!r.bedCells.length||r.beds.some(b=>b.cells.length<6))fail('real climate-selected beds absent');
  for(const b of r.beds){const d=r.trial.districts.find(x=>x.label===b.label);if(!d?.bedCandidate||digest(d.interior)!==digest(b.cells))fail('opaque label assigned a counterfeit role');for(const i of b.cells)if(!r.free[i]||r.seams[i]||!f.wallMask[i]||f.floorMask[i]||f.wallBindings[f.wallMaterialMap[i]]?.asset!=='core:wall-biotech-wall')fail('actual adopted source interior erased');}
  for(const i of r.ownedSeams)if(!r.seams[i]||!open(f,i)||!['surface-trail','core:floor-laboratory-tile'].includes(f.floorBindings[f.floorMaterialMap[i]]?.material??f.floorBindings[f.floorMaterialMap[i]]?.asset))fail('original equality seam is not a real open trail');
  const bedDistance=fieldDistance(Uint8Array.from({length:N},(_,i)=>Number(r.bedCells.includes(i))));if(!r.seams[r.destinationIndex]||bedDistance[r.destinationIndex]>2||!near(r.destinationIndex,3).some(i=>r.free[i]&&r.roles[i]>=0&&r.roles[i]<2&&r.labels[i]!==r.labels[r.destinationIndex]&&open(f,i)))fail('reactor detached from true living/untreated frontier');
  for(const i of r.apron)if(!r.seams[i]||!open(f,i)||f.floorBindings[f.floorMaterialMap[i]]?.asset!=='core:floor-laboratory-tile')fail('real seam-supported reactor apron absent');
  const d=distances(f,r.spawnIndex),counts={};for(let i=0;i<N;i++){if(r.geography.protectedRoute[i]&&(!open(f,i)||!f.protectedRouteMask[i]))fail('upstream protected route lost');if(!r.geography.land[i]&&Boolean(open(f,i))!==Boolean(r.geography.originalOpen[i]))fail('invented path in original water');if(d[i]>=0)counts[f.biomeMap[i]]=(counts[f.biomeMap[i]]??0)+1;}
  const total=Object.values(counts).reduce((a,b)=>a+b,0),shares=Object.fromEntries(Object.entries(counts).map(([k,n])=>[k,n/total])),landmark=landmarks?.landmarks?.find(x=>x.id===p.destinationLandmarkId);
  if(d[r.destinationIndex]<32||!landmark?.reachable||f.objectBindings[f.objectMap[r.destinationIndex]]?.asset!==p.landmarkAsset||Object.values(shares).filter(x=>x>=.03).length<3)fail('remote actual reactor/three substantial habitats absent');
  if(r.admission.maximumVisits!==2000000||r.admission.visits>2000000||r.admission.exhausted)fail('bed admission budget differs');
  return{status:'POSTWRITE_VERIFIED',world:r.world,floor:r.floor,chapter:r.chapter,terrainSeal:r.terrainSeal,sourceSha256:r.sourceSha256,rawSource:r.rawSource,sourceProjection:r.sourceProjection,g01FieldsSha256:digest(r.geography.fields),climateThresholds:{bare:r.trial.bareCut,live:r.trial.liveCut},districts:r.trial.districts.map(d=>({label:d.label,kind:d.kind,area:d.cells.length,interior:d.interior.length,score:d.score})),adoptedBeds:r.beds.map(b=>({label:b.label,area:b.cells.length})),bedCells:r.bedCells.length,originalOpenSeamCells:r.ownedSeams.length,conditionalSeedlings:r.seedlings.length,conditionalCanisters:r.canisters.length,apronCells:r.apron.length,biomeShares:shares,preservedCarrierCells:r.readonly.length,admission:r.admission,places:[{id:p.destinationLandmarkId,index:r.destinationIndex,distance:d[r.destinationIndex],asset:p.landmarkAsset,seam:r.seams[r.destinationIndex],bedDistance:bedDistance[r.destinationIndex]}],runtimeHeavyExecuted:false,finalMapSha256:goal.finalMapSHA,authority:r.authority};
}
