// A dry G09 rift has two shores, not a circular caldera. PL40 bench edges
// thicken toward that real rift; genuine erosion opens their low interruptions.
import {normalizeBinding} from '../core-visuals/bindings.js';
import {canonicalMMESerialize,mmeSha256Hex} from './mme-contract.js';
import {k1FinalMapSHA} from './mme-k1-execution.js';
import {paint,hash,field,open,distances,terrainFingerprint,biomeOwners} from './mme-nature-fields.js';
import {MARTIAN_SOURCE_SHA256,MARTIAN_POOL_SHA256,MARTIAN_POOL_ID,MARTIAN_TEMPLATES} from './mme-martian-library.generated.js';
import {checkCalderaRaw,calderaDigest} from './mme-extreme-caldera-codec.js';
export const martianDigest=calderaDigest;
const W=64,N=4096,parents=new WeakMap(),fail=m=>{const e=Error('T17 Martian plain: '+m);e.code='E_PLANET_CONTENT';throw e;};
const keys=(v,ks)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===ks.length&&ks.every(k=>Object.hasOwn(v,k));
const ns=i=>[i%W?i-1:-1,i%W<63?i+1:-1,i>=W?i-W:-1,i<N-W?i+W:-1].filter(j=>j>=0);
const taxi=(a,b)=>Math.abs(a%64-b%64)+Math.abs((a>>6)-(b>>6));
const component=mask=>{const seen=new Uint8Array(N),out=[];for(let i=0;i<N;i++)if(mask[i]&&!seen[i]){const q=[i];seen[i]=1;for(let n=0;n<q.length;n++)for(const j of ns(q[n]))if(mask[j]&&!seen[j]){seen[j]=1;q.push(j);}out.push(q);}return out.sort((a,b)=>b.length-a.length||a[0]-b[0]);};
function distance(mask){const d=new Int16Array(N).fill(127),q=[];for(let i=0;i<N;i++)if(mask[i]){d[i]=0;q.push(i);}for(let n=0;n<q.length;n++)for(const j of ns(q[n]))if(d[j]>d[q[n]]+1){d[j]=d[q[n]]+1;q.push(j);}return d;}
function canBlock(f,i){const adjacent=ns(i).filter(j=>open(f,j));if(!adjacent.length)return false;const q=[adjacent[0]],seen=new Set(q);for(let n=0;n<q.length;n++)for(const j of ns(q[n]))if(j!==i&&Math.abs(j%64-i%64)<=2&&Math.abs((j>>6)-(i>>6))<=2&&open(f,j)&&!seen.has(j)){seen.add(j);q.push(j);}return adjacent.every(j=>seen.has(j));}
function bind(f,kind,raw){const v=normalizeBinding(kind,raw),a=f[`${kind}Bindings`];if(!a.length)a.push(null);let n=a.findIndex(x=>JSON.stringify(x)===JSON.stringify(v));if(n<0){if(a.length>=256)fail('binding budget');n=a.length;a.push(v);}return n;}
const readonlyKeys=['floorMask','wallMask','objectCollisionMask','biomeMap','floorMaterialMap','wallMaterialMap','objectMap','decorationMap'];
let sourceChecked=false;
export function validateMartianContent(p,id){
 if(!keys(p,['schemaVersion','world','geographyPreset','chapters','destinationLandmarkId','landmarkAsset','places','source'])||p.schemaVersion!=='t17-planet-content-v1'||p.world!=='W02'||p.geographyPreset!=='G09'||id!==undefined&&id!==null&&id!=='mme-17-02')fail('closed W02/G09 identity required');
 if(!Array.isArray(p.chapters)||p.chapters.length!==3||p.chapters.some(s=>typeof s!=='string'||!s||s.length>80)||p.destinationLandmarkId!=='fault-survey-dish'||p.landmarkAsset!=='core:obstacle-satellite-dish'||!Array.isArray(p.places)||p.places.length!==1||!keys(p.places[0],['id','nameJa','asset'])||p.places[0].id!==p.destinationLandmarkId||p.places[0].asset!==p.landmarkAsset||!p.places[0].nameJa)fail('real fault-survey contact and three Depth chapters required');
 const s=p.source;
 if(!keys(s,['kind','pipelineId','file','fileSha256','projectionRevision','poolId','poolSha256'])||s.kind!=='sealed-build-time'||s.pipelineId!=='PL40'||s.file!=='authoring/mme/content/sources/t17-martian-pl40.v1.json'||s.fileSha256!==MARTIAN_SOURCE_SHA256||s.poolId!==MARTIAN_POOL_ID||s.poolSha256!==MARTIAN_POOL_SHA256||!['pl40-rift-bench-erosion-v1','pl40-rift-bench-erosion-v2'].includes(s.projectionRevision))fail('immutable complete PL40 source pins differ');
 if(!sourceChecked){if(MARTIAN_TEMPLATES.length!==6||martianDigest(MARTIAN_TEMPLATES)!==MARTIAN_POOL_SHA256)fail('source pool differs');for(const t of MARTIAN_TEMPLATES){checkCalderaRaw(t.rawOutputs);if(martianDigest(t.rawOutputs)!==t.receipt.outputsSha256||t.receipt.nodeOrder.join(',')!=='faults,hydraulic,threshold'||t.receipt.trace[0].budget.usage.iterations!==32||t.receipt.trace[1].budget.usage.steps!==12||t.receipt.heavyKernelCalls!==1)fail('actual PL40 fault/erosion receipt differs');}sourceChecked=true;}
 return p;
}
export function projectMartianSource(p,seed){validateMartianContent(p);const template=MARTIAN_TEMPLATES[Math.floor(hash(1702,21,seed)*MARTIAN_TEMPLATES.length)],turn=Math.floor(hash(1702,23,seed)*4),flip=hash(1702,25,seed)<.5,sourceIndex=[];for(let i=0;i<N;i++){let x=i%64,y=i>>6;if(flip)x=63-x;for(let n=0;n<turn;n++)[x,y]=[63-y,x];sourceIndex.push(y*64+x);}return{template,sourceIndex,transform:{turn,flip}};}
function fieldData(view){const out={};for(const key of['elevation']){const row=Object.entries(view.fieldSnapshots??{}).find(([id])=>id.endsWith('-'+key)),v=row?.[1]?.value??row?.[1];if(v?.data?.length!==N||Array.from(v.data).some(x=>!Number.isFinite(x)))fail('actual G09 '+key+' absent');out[key]=Array.from(v.data);}return out;}
export function produceMartianPlain(f,o){
 const{profile,seed,floor}=o;validateMartianContent(profile);
 if(f.bounds.width!==64||f.bounds.height!==64||![1,2,3].includes(floor)||o.landMask?.length!==N||o.semanticMask?.length!==N)fail('full finite64 G09 required');
 const projection=projectMartianSource(profile,seed),{template,sourceIndex}=projection,raw=template.rawOutputs,g09=fieldData(o.view),land=Array.from(o.landMask),riftDistance=distance(Uint8Array.from(land,x=>Number(!x))),originalOpen=Array.from({length:N},(_,i)=>Number(open(f,i))),protectedRoute=Array.from(f.protectedRouteMask);
 const free=Uint8Array.from({length:N},(_,i)=>Number(i%64>1&&i%64<62&&(i>>6)>1&&(i>>6)<62&&land[i]&&!o.semanticMask[i]&&!protectedRoute[i]&&originalOpen[i])),cells=Array.from({length:N},(_,i)=>i).filter(i=>free[i]);if(cells.length<500)fail('substantial original G09 banks required');
 const readonly=Array.from({length:N},(_,i)=>i).filter(i=>!free[i]).map(i=>[i,...readonlyKeys.map(k=>f[k][i])]);
 const ground=(material,tint)=>bind(f,'floor',{materialSet:'yu-standard-tiles:standard-materials',material,appearance:{tint}}),dust=ground('surface-sand','#ba7150'),gravel=ground('surface-gravel','#8b584c'),bedrock=ground('surface-rough-rock','#a34f36'),salt=ground('surface-ash','#e4bc93'),cliff=bind(f,'wall',{materialSet:'yu-standard-tiles:standard-materials',material:'wall-cliff-rock',appearance:{tint:'#853d30'}}),shadow=bind(f,'wall',{materialSet:'yu-standard-tiles:standard-materials',material:'wall-cliff-rock',appearance:{tint:'#2b1820'}});
 const pebble=bind(f,'decoration',{asset:'core:decor-pebble-cluster',appearance:{tint:'#c67b55'}}),antenna=bind(f,'decoration',{asset:'core:decor-small-antenna'}),owners=biomeOwners(f,['regolith-flat','exposed-bedrock','sheltered-deposit']),roles=[];
 const high=Uint8Array.from(sourceIndex,i=>raw.mask.value.data[i]),lowDistance=distance(Uint8Array.from(high,v=>1-v)),erosion=i=>raw.height.value.data[sourceIndex[i]]-raw.eroded.value.data[sourceIndex[i]],height=i=>raw.eroded.value.data[sourceIndex[i]],score=i=>height(i)*.62+g09.elevation[i]*.22+Math.min(riftDistance[i],20)/20*.16;
 const ranked=cells.slice().sort((a,b)=>score(a)-score(b)||a-b),low=score(ranked[Math.floor(ranked.length*[.36,.27,.43][floor-1])]),upper=score(ranked[Math.floor(ranked.length*[.72,.61,.79][floor-1])]);
 for(const i of cells){const role=score(i)<low?'sheltered-deposit':score(i)>upper?'exposed-bedrock':'regolith-flat';paint(f,i,role==='sheltered-deposit'?gravel:role==='exposed-bedrock'?bedrock:dust);f.biomeMap[i]=owners[role];roles.push([i,role]);}
 // High-side fault edges become bank shoulders. Their extent follows the real
 // G09 rift distance; low erosion breaks remain open, not repaired corridors.
 const edgeWidth=[1,2,3][floor-1],bankReach=[11,17,23][floor-1],erosionValues=cells.map(erosion).sort((a,b)=>a-b),erosionCut=erosionValues[Math.floor(erosionValues.length*[.82,.70,.57][floor-1])];
 const candidates=cells.filter(i=>high[i]&&lowDistance[i]<=edgeWidth&&riftDistance[i]<=bankReach&&erosion(i)<=erosionCut&&ns(i).length===4).sort((a,b)=>riftDistance[a]-riftDistance[b]||height(b)-height(a)||a-b),scarps=[];
 for(const i of candidates)if(canBlock(f,i)){paint(f,i,bedrock,cliff);f.biomeMap[i]=owners['exposed-bedrock'];scarps.push(i);}
 const scarpMask=Uint8Array.from({length:N},(_,i)=>Number(scarps.includes(i))),scarpDistance=distance(scarpMask),bodies=component(scarpMask),gullies=[];
 for(const i of cells)if(open(f,i)&&scarpDistance[i]<=3&&riftDistance[i]<=bankReach&&erosion(i)>erosionCut){paint(f,i,salt);f.biomeMap[i]=owners['sheltered-deposit'];gullies.push(i);}
 const finished=component(Uint8Array.from({length:N},(_,i)=>Number(open(f,i)))),preferNorth=profile.source.projectionRevision==='pl40-rift-bench-erosion-v2';
 const findContacts=northBacked=>{const entries=[];for(const country of finished){const safe=country.filter(i=>free[i]&&open(f,i)&&ns(i).every(j=>open(f,j))),potential=northBacked?country.filter(i=>free[i]&&open(f,i)&&i>=64&&scarpMask[i-64]&&ns(i).filter(j=>open(f,j)).length===3):safe;
  const goals=potential.filter(i=>scarpDistance[i]>=1&&scarpDistance[i]<=3&&riftDistance[i]>=2&&riftDistance[i]<=bankReach&&bodies.some(b=>b.length>=3&&b.some(j=>taxi(i,j)<=3))).sort((a,b)=>Math.abs(erosion(a)-erosionCut)-Math.abs(erosion(b)-erosionCut)||hash(a,17071,seed)-hash(b,17071,seed));
  for(const target of goals){const d=distances(f,target),starts=safe.filter(i=>d[i]>=45&&riftDistance[i]>=3).sort((a,b)=>Math.abs(d[a]-65)-Math.abs(d[b]-65)||hash(a,17073,seed)-hash(b,17073,seed));if(starts.length){entries.push({country,target,spawn:starts[0],distance:d[starts[0]],northBacked});break;}}
 }return entries;};
 let eligible=findContacts(preferNorth);if(preferNorth&&!eligible.length)eligible=findContacts(false);
 if(!eligible.length||scarps.length<8||!bodies.some(b=>b.length>=3))fail('real long bank-shoulder/fault-foot approach missing');
 const chosen=eligible[Math.floor(hash(1702,75,seed)*eligible.length)],spawnIndex=chosen.spawn,destinationIndex=chosen.target,network=distances(f,spawnIndex),equipment=[],deposits=[],details=[];
 for(const i of cells){if(i===spawnIndex||i===destinationIndex||!open(f,i)||network[i]<0)continue;
  if(scarpDistance[i]>=1&&scarpDistance[i]<=3&&riftDistance[i]<=bankReach&&erosion(i)>erosionCut&&hash(i,17077,seed)<.004){f.decorationMap[i]=antenna;equipment.push(i);}
  if(scarpDistance[i]<=5&&erosion(i)>erosionCut&&field(i%64,i>>6,seed^17079,9)>.62&&hash(i,17081,seed)<.07){f.decorationMap[i]=pebble;deposits.push(i);}
  else if(riftDistance[i]>10&&hash(i,17083,seed)<.014){f.decorationMap[i]=pebble;details.push(i);}
 }
 // Same formal nonland exclusion, dry rift presentation. No extra crossing,
 // gravity or traversal is invented. Actual preexisting connectors survive.
 const appearance=[];
 for(let i=0;i<N;i++)if(!free[i]){const row={index:i},wb=f.wallBindings[f.wallMaterialMap[i]],fb=f.floorBindings[f.floorMaterialMap[i]];
  if(f.wallMask[i]&&(wb?.material?.includes('water')||wb?.asset?.includes('coral'))){row.oldWall=f.wallMaterialMap[i];f.wallMaterialMap[i]=shadow;}
  if(open(f,i)&&fb?.material?.includes('water')){row.oldFloor=f.floorMaterialMap[i];f.floorMaterialMap[i]=dust;}
  const ob=f.objectBindings[f.objectMap[i]]?.asset,decor=f.decorationBindings[f.decorationMap[i]]?.asset;
  if(ob&&/coral|seaweed|kelp|seashell/.test(ob)){row.oldObject=f.objectMap[i];f.objectMap[i]=bind(f,'object',{asset:'core:obstacle-desert-rock-spire',collision:f.objectCollisionMask[i]?'blocking':'passable'});}
  if(decor&&/coral|seaweed|kelp|seashell/.test(decor)){row.oldDecoration=f.decorationMap[i];f.decorationMap[i]=0;}
  if(Object.keys(row).length>1)appearance.push(row);
 }
 for(const i of[spawnIndex,destinationIndex]){f.objectMap[i]=0;f.objectCollisionMask[i]=0;f.decorationMap[i]=0;}
 const r={schemaVersion:profile.schemaVersion,world:'W02',floor,seed,chapter:profile.chapters[floor-1],spawnIndex,destinationIndex,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices:{[profile.destinationLandmarkId]:destinationIndex},terrainSeal:terrainFingerprint(f),sourceSha256:martianDigest(profile.source),sourceProjection:{templateId:template.id,transform:projection.transform,sourceIndex,edgeWidth,bankReach,erosionCut,low,upper},rawSource:template.receipt,geology:{g09,land,riftDistance,originalOpen,protectedRoute},readonly:readonly.map(row=>[row[0],...readonlyKeys.map(k=>f[k][row[0]])]),originalReadonly:readonly,roles,candidates,scarps,gullies,equipment,deposits,details,appearance,bankComponents:component(Uint8Array.from(land)).map(c=>({cells:c.length,center:c[Math.floor(c.length/2)]})),reachableBanks:component(Uint8Array.from(land)).map(c=>c.filter(i=>network[i]>=0).length),authority:'G09 original two-bank dry rift regulates PL40 fault shoulder reach and erosion interruptions. Actual macro passability, semantic ownership and existing connectors stay unchanged. Seed chooses source fault terrain and available original bank; no prescribed crossing or target-directed repair.'};
 if(preferNorth){r.placementRule=chosen.northBacked?'north-backed-source-foot':'legacy-open-contact-fallback';r.preferredCandidateBanks=eligible.filter(x=>x.northBacked).length;}
 f.compatibility={...f.compatibility,planetContent:r};parents.set(f,martianDigest(r));return r;
}
export function verifyMartianPlain(f,p,goal,landmarks){
 validateMartianContent(p);const r=f.compatibility?.planetContent;
 if(!r||r.world!=='W02'||parents.get(f)!==martianDigest(r)||r.terrainSeal!==terrainFingerprint(f)||r.sourceSha256!==martianDigest(p.source)||goal?.status!=='POSTWRITE_VERIFIED'||goal.finalMapSHA!==k1FinalMapSHA(f)||goal.spawn.y*64+goal.spawn.x!==r.spawnIndex||goal.target.y*64+goal.target.x!==r.destinationIndex)fail('private original terrain/source/goal parent changed');
 const projection=projectMartianSource(p,r.seed);if(martianDigest(projection.sourceIndex)!==martianDigest(r.sourceProjection.sourceIndex)||projection.template.id!==r.sourceProjection.templateId||r.sourceProjection.edgeWidth!==r.floor||r.sourceProjection.bankReach!==[11,17,23][r.floor-1])fail('actual complete PL40 projection or Depth changed');
 for(const row of r.readonly)for(const[n,k]of readonlyKeys.entries())if(f[k][row[0]]!==row[n+1])fail('unowned upstream cell changed');
 for(const row of r.originalReadonly)for(const k of['floorMask','wallMask','objectCollisionMask','biomeMap'])if(f[k][row[0]]!==row[readonlyKeys.indexOf(k)+1])fail('dry rift appearance changed formal collision/ownership');
 if(p.source.projectionRevision==='pl40-rift-bench-erosion-v2'&&r.placementRule==='north-backed-source-foot'&&(!r.scarps.includes(r.destinationIndex-64)||ns(r.destinationIndex).filter(j=>open(f,j)).length!==3))fail('v2 real north-backed fault contact lost');
 const raw=projection.template.rawOutputs,candidates=new Set(r.candidates),scarpMask=new Uint8Array(N);
 for(const i of r.scarps){if(!f.wallMask[i]||f.wallBindings[f.wallMaterialMap[i]]?.material!=='wall-cliff-rock'||!raw.mask.value.data[projection.sourceIndex[i]]||!candidates.has(i)||r.geology.riftDistance[i]>r.sourceProjection.bankReach||!r.geology.originalOpen[i]||!r.geology.land[i]||r.geology.protectedRoute[i])fail('actual G09-supported raised PL40 bank scarp lost');scarpMask[i]=1;}
 const d=distances(f,r.spawnIndex),scarpDistance=distance(scarpMask),bodies=component(scarpMask),counts={},materials={};let reachable=0;
 for(let i=0;i<N;i++){
  if(r.geology.protectedRoute[i]&&(!open(f,i)||d[i]<0||!f.protectedRouteMask[i]))fail('original protected route unreachable');
  if(!r.geology.land[i]&&Boolean(open(f,i))!==Boolean(r.geology.originalOpen[i]))fail('invented passage over formal rift');
  if(d[i]>=0){reachable++;counts[f.biomeMap[i]]=(counts[f.biomeMap[i]]??0)+1;const m=f.floorBindings[f.floorMaterialMap[i]]?.material??f.floorBindings[f.floorMaterialMap[i]]?.asset;materials[m]=(materials[m]??0)+1;}
  if(/coral|seaweed|kelp|seashell/.test(f.objectBindings[f.objectMap[i]]?.asset??'')||/coral|seaweed|kelp|seashell/.test(f.decorationBindings[f.decorationMap[i]]?.asset??''))fail('marine asset leaked into dry planet');
 }
 const shares=Object.fromEntries(Object.entries(counts).map(([k,n])=>[k,n/reachable])),landmark=landmarks?.landmarks?.find(x=>x.id===p.destinationLandmarkId);
 if(d[r.destinationIndex]<45||scarpDistance[r.destinationIndex]<1||scarpDistance[r.destinationIndex]>3||!bodies.some(b=>b.length>=3&&b.some(i=>taxi(i,r.destinationIndex)<=3))||!landmark?.reachable||f.objectBindings[f.objectMap[r.destinationIndex]]?.asset!==p.landmarkAsset||Object.values(shares).filter(n=>n>=.03).length<3)fail('actual distant fault-contact survey or three substantial habitats missing');
 return{status:'POSTWRITE_VERIFIED',world:r.world,floor:r.floor,chapter:r.chapter,terrainSeal:r.terrainSeal,sourceSha256:r.sourceSha256,rawSource:r.rawSource,templateId:projection.template.id,sourceProjection:r.sourceProjection,...(p.source.projectionRevision==='pl40-rift-bench-erosion-v2'?{placementRule:r.placementRule,preferredCandidateBanks:r.preferredCandidateBanks}:{}),sourceFaultCells:r.scarps.length,faultBodies:bodies.map(b=>b.length),gullyCells:r.gullies.length,riftDistanceAtGoal:r.geology.riftDistance[r.destinationIndex],scarpDistanceAtGoal:scarpDistance[r.destinationIndex],bankComponents:r.bankComponents,reachableBanks:r.reachableBanks,biomeShares:shares,materials,optionalEquipment:r.equipment.length,optionalDepositCells:r.deposits.length,optionalDetailCells:r.details.length,airlessAppearanceCells:r.appearance.length,preservedCarrierCells:r.readonly.length,places:[{id:p.destinationLandmarkId,index:r.destinationIndex,distance:d[r.destinationIndex],asset:p.landmarkAsset}],finalMapSha256:goal.finalMapSHA,runtimeHeavyExecuted:false,authority:r.authority};
}
