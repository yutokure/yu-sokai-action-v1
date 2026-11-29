// PL37's three genuine levels settle into a real G10 moisture/elevation
// landscape. No growth simulation, path carving or enclosing-core itinerary.
import {normalizeBinding} from '../core-visuals/bindings.js';
import {k1FinalMapSHA} from './mme-k1-execution.js';
import {paint,hash,field,open,distances,terrainFingerprint,biomeOwners} from './mme-nature-fields.js';
import {FUNGAL_SOURCE_SHA256,FUNGAL_POOL_SHA256,FUNGAL_POOL_ID,FUNGAL_TEMPLATES} from './mme-fungal-basin-library.generated.js';
import {calderaDigest} from './mme-extreme-caldera-codec.js';
export const fungalBasinDigest=calderaDigest;
const W=64,N=4096,parents=new WeakMap(),fail=m=>{const e=Error('T17 fungal basin: '+m);e.code='E_PLANET_CONTENT';throw e;};
const keys=(v,ks)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===ks.length&&ks.every(k=>Object.hasOwn(v,k));
export const fungalBasinNeighbors=i=>[i%W?i-1:-1,i%W<63?i+1:-1,i>=W?i-W:-1,i<N-W?i+W:-1].filter(j=>j>=0);
const ns=fungalBasinNeighbors,taxi=(a,b)=>Math.abs(a%64-b%64)+Math.abs((a>>6)-(b>>6));
const components=mask=>{const seen=new Uint8Array(N),out=[];for(let i=0;i<N;i++)if(mask[i]&&!seen[i]){const q=[i];seen[i]=1;for(let n=0;n<q.length;n++)for(const j of ns(q[n]))if(mask[j]&&!seen[j]){seen[j]=1;q.push(j);}out.push(q);}return out.sort((a,b)=>b.length-a.length||a[0]-b[0]);};
function canBlock(f,i){const adjacent=ns(i).filter(j=>open(f,j));if(!adjacent.length)return false;const q=[adjacent[0]],seen=new Set(q);for(let n=0;n<q.length;n++)for(const j of ns(q[n]))if(j!==i&&Math.abs(j%64-i%64)<=2&&Math.abs((j>>6)-(i>>6))<=2&&open(f,j)&&!seen.has(j)){seen.add(j);q.push(j);}return adjacent.every(j=>seen.has(j));}
function bind(f,kind,raw){const v=normalizeBinding(kind,raw),a=f[`${kind}Bindings`];if(!a.length)a.push(null);let n=a.findIndex(x=>JSON.stringify(x)===JSON.stringify(v));if(n<0){if(a.length>=256)fail('binding budget');n=a.length;a.push(v);}return n;}
const readonlyKeys=['floorMask','wallMask','objectCollisionMask','biomeMap','floorMaterialMap','wallMaterialMap','objectMap','decorationMap'];
let sourceChecked=false;
export function validateFungalBasinContent(p,id){
 if(!keys(p,['schemaVersion','world','geographyPreset','chapters','destinationLandmarkId','landmarkAsset','places','source'])||p.schemaVersion!=='t17-planet-content-v1'||p.world!=='W03'||p.geographyPreset!=='G10'||id!==undefined&&id!==null&&id!=='mme-17-03')fail('closed W03/G10 identity required');
 if(!Array.isArray(p.chapters)||p.chapters.length!==3||p.chapters.some(s=>typeof s!=='string'||!s||s.length>80)||p.destinationLandmarkId!=='basin-fruiting-tower'||p.landmarkAsset!=='core:obstacle-spore-tower'||!Array.isArray(p.places)||p.places.length!==1||!keys(p.places[0],['id','nameJa','asset'])||p.places[0].id!==p.destinationLandmarkId||p.places[0].asset!==p.landmarkAsset||!p.places[0].nameJa)fail('source-grown fruiting landmark and three Depth chapters required');
 const s=p.source;
 if(!keys(s,['kind','pipelineId','file','fileSha256','projectionRevision','poolId','poolSha256'])||s.kind!=='sealed-build-time'||s.pipelineId!=='PL37'||s.file!=='authoring/mme/content/sources/t17-fungal-pl37.v1.json'||s.fileSha256!==FUNGAL_SOURCE_SHA256||s.poolId!==FUNGAL_POOL_ID||s.poolSha256!==FUNGAL_POOL_SHA256||!['pl37-basin-ecological-fronts-v1','pl37-basin-ecological-fronts-v2'].includes(s.projectionRevision))fail('immutable genuine three-level PL37 source differs');
 if(!sourceChecked){if(FUNGAL_TEMPLATES.length!==6||fungalBasinDigest(FUNGAL_TEMPLATES)!==FUNGAL_POOL_SHA256)fail('complete source pool differs');for(const t of FUNGAL_TEMPLATES){const raw=t.raw;if(raw.type!=='categorical-field'||raw.value.data.length!==N||raw.value.data.some(v=>![0,1,2].includes(v))||JSON.stringify(raw.value.levels)!=='[0,1,2]'||fungalBasinDigest(raw)!==t.receipt.outputSha256||t.receipt.nodeOrder.join(',')!=='rd'||t.receipt.trace[0].budget.usage.steps!==200||t.receipt.heavyKernelCalls!==1)fail('actual RD field/converter/200-step receipt differs');}sourceChecked=true;}
 return p;
}
export function projectFungalBasinSource(p,seed){validateFungalBasinContent(p);const template=FUNGAL_TEMPLATES[Math.floor(hash(1703,21,seed)*FUNGAL_TEMPLATES.length)],turn=Math.floor(hash(1703,23,seed)*4),flip=hash(1703,25,seed)<.5,sourceIndex=[];for(let i=0;i<N;i++){let x=i%64,y=i>>6;if(flip)x=63-x;for(let n=0;n<turn;n++)[x,y]=[63-y,x];sourceIndex.push(y*64+x);}return{template,sourceIndex,transform:{turn,flip}};}
function fields(view){const out={};for(const key of['elevation','moisture']){const row=Object.entries(view.fieldSnapshots??{}).find(([id])=>id.endsWith('-'+key)),v=row?.[1]?.value??row?.[1];if(v?.data?.length!==N||Array.from(v.data).some(x=>!Number.isFinite(x)))fail('actual basin '+key+' absent');out[key]=Array.from(v.data);}return out;}
export function produceFungalBasin(f,o){
 const{profile,seed,floor}=o;validateFungalBasinContent(profile);
 if(f.bounds.width!==64||f.bounds.height!==64||![1,2,3].includes(floor)||o.landMask?.length!==N||o.semanticMask?.length!==N)fail('finite full64 G10 carrier required');
 const v2=profile.source.projectionRevision==='pl37-basin-ecological-fronts-v2',projection=projectFungalBasinSource(profile,seed),{template,sourceIndex}=projection,basin=fields(o.view),land=Array.from(o.landMask),originalOpen=Array.from({length:N},(_,i)=>Number(open(f,i))),protectedRoute=Array.from(f.protectedRouteMask);
 const free=Uint8Array.from({length:N},(_,i)=>Number(i%64>1&&i%64<62&&(i>>6)>1&&(i>>6)<62&&land[i]&&!o.semanticMask[i]&&!protectedRoute[i]&&originalOpen[i])),cells=Array.from({length:N},(_,i)=>i).filter(i=>free[i]);if(cells.length<700)fail('substantial original basin floor required');
 const readonly=Array.from({length:N},(_,i)=>i).filter(i=>!free[i]).map(i=>[i,...readonlyKeys.map(k=>f[k][i])]);
 const ground=(material,tint)=>bind(f,'floor',{materialSet:'yu-standard-tiles:standard-materials',material,appearance:{tint}}),dry=ground('surface-ash','#9b9a99'),silt=ground('surface-swamp','#616b7c'),mat=bind(f,'floor',{asset:'core:floor-mycelial-web',appearance:{palette:{tissue:'#566d76',membrane:'#93b2aa',fluid:'#31535b',outline:'#213c48',eye:'#c19ad0',bioluminescent:'#b8e4d6',vein:'#86b9bd'}}}),core=bind(f,'wall',{asset:'core:wall-mycelial-wall',appearance:{palette:{tissue:'#435568',membrane:'#8e85ae',fluid:'#294453',outline:'#142c39',eye:'#c2a0d3',bioluminescent:'#afe4d9',vein:'#87c9be'}}});
 const spore=bind(f,'decoration',{asset:'core:decor-spore-cloud'}),pebble=bind(f,'decoration',{asset:'core:decor-pebble-cluster',appearance:{tint:'#9e9ca6'}}),young=bind(f,'decoration',{asset:'core:decor-small-mushroom',appearance:{tint:'#b6a0c9'}}),owners=biomeOwners(f,['regolith-flat','sheltered-deposit','alien-growth']);
 const suitability=cells.map(i=>[i,(1-basin.elevation[i])*.46+basin.moisture[i]*.38+field(i%64,i>>6,seed^170301,17)*.16]),score=new Map(suitability),sorted=suitability.map(r=>r[1]).sort((a,b)=>a-b),cut=sorted[Math.floor(sorted.length*[.60,.46,.30][floor-1])],wetCut=sorted[Math.floor(sorted.length*[.43,.38,.33][floor-1])],roles=[];
 for(const i of cells){const wet=score.get(i)>=wetCut;paint(f,i,wet?silt:dry);f.biomeMap[i]=owners[wet?'sheltered-deposit':'regolith-flat'];roles.push([i,wet?'sheltered-deposit':'regolith-flat']);}
 const levels=sourceIndex.map(i=>template.raw.value.data[i]),eligible=cells.filter(i=>score.get(i)>=cut),settled=[],excludedCore=[],fringe=[];
 // Settlement is conditioned by the real basin and protected ownership. A
 // rejected core never becomes a counterfeit fringe. Every settled level2 is
 // physically blocking; every admitted level1 remains a walkable mat.
 for(const i of eligible.filter(i=>levels[i]===2).sort((a,b)=>score.get(b)-score.get(a)||hash(a,17031,seed)-hash(b,17031,seed))){if(canBlock(f,i)){paint(f,i,mat,core);f.biomeMap[i]=owners['alien-growth'];settled.push(i);}else excludedCore.push(i);}
 for(const i of eligible)if(levels[i]===1&&open(f,i)){paint(f,i,mat);f.biomeMap[i]=owners['alien-growth'];fringe.push(i);}
 const coreMask=Uint8Array.from({length:N},(_,i)=>Number(settled.includes(i))),bodies=components(coreMask),bodyCells=new Set(bodies.filter(b=>b.length>=3).flat());
 if(settled.length<12||!bodies.some(b=>b.length>=3)||fringe.length<24)fail('true source-grown core/fringe front absent');
 const countries=components(Uint8Array.from({length:N},(_,i)=>Number(open(f,i)))),contacts=[];
 for(const country of countries){const countrySet=new Set(country),safe=country.filter(i=>free[i]&&open(f,i)&&ns(i).every(j=>open(f,j))),goals=fringe.filter(i=>countrySet.has(i)&&ns(i).some(j=>bodyCells.has(j))&&ns(i).filter(j=>open(f,j)).length>=2).sort((a,b)=>hash(a,17035,seed)-hash(b,17035,seed));
  if(v2)goals.sort((a,b)=>Number(bodyCells.has(b-64)&&open(f,b-1)&&open(f,b+1)&&open(f,b+64))-Number(bodyCells.has(a-64)&&open(f,a-1)&&open(f,a+1)&&open(f,a+64)));
  for(const target of goals){const d=distances(f,target),starts=safe.filter(i=>d[i]>=45).sort((a,b)=>Math.abs(d[a]-64)-Math.abs(d[b]-64)||hash(a,17037,seed)-hash(b,17037,seed));if(starts.length){contacts.push({target,spawn:starts[0],distance:d[starts[0]]});break;}}
 }
 if(!contacts.length)fail('source-fringe fruiting approach with distant natural entry absent');
 const chosen=contacts[Math.floor(hash(1703,39,seed)*contacts.length)],spawnIndex=chosen.spawn,destinationIndex=chosen.target,network=distances(f,spawnIndex),sporulation=[],youngGrowth=[],rocks=[];
 const moistureMean=cells.reduce((n,i)=>n+basin.moisture[i],0)/cells.length,sporeThreshold=[.54,.50,.46][floor-1],sporeActive=moistureMean>=sporeThreshold;
 for(const i of cells){if(i===spawnIndex||i===destinationIndex||!open(f,i)||network[i]<0)continue;
  if(sporeActive&&levels[i]===1&&score.get(i)>=cut&&hash(i,17041,seed)<[.04,.08,.12][floor-1]){f.decorationMap[i]=spore;sporulation.push(i);}
  else if(levels[i]===1&&score.get(i)>=cut&&hash(i,17043,seed)<.07){f.decorationMap[i]=young;youngGrowth.push(i);}
  else if(score.get(i)<wetCut&&hash(i,17045,seed)<.018){f.decorationMap[i]=pebble;rocks.push(i);}
 }
 for(const i of[spawnIndex,destinationIndex]){f.objectMap[i]=0;f.objectCollisionMask[i]=0;f.decorationMap[i]=0;}
 const r={schemaVersion:profile.schemaVersion,world:'W03',floor,seed,chapter:profile.chapters[floor-1],spawnIndex,destinationIndex,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices:{[profile.destinationLandmarkId]:destinationIndex},terrainSeal:terrainFingerprint(f),sourceSha256:fungalBasinDigest(profile.source),sourceProjection:{templateId:template.id,transform:projection.transform,sourceIndex,cut,wetCut},rawSource:template.receipt,basin:{...basin,land,originalOpen,protectedRoute},readonly,roles,eligible,settled,excludedCore,fringe,bodies:bodies.map(b=>b.length),sporulation,youngGrowth,rocks,sporulationCondition:{moistureMean,threshold:sporeThreshold,active:sporeActive},authority:'Real G10 moisture/elevation condition a complete genuinely baked PL37 three-level field. Only admitted core2 blocks; fringe1 is a passable mat, bare0 and inadmissible cells remain substrate. No dynamic biology, target-carved route or T01 core/arm/cycle contract.'};
 if(v2)r.placementRule=bodyCells.has(destinationIndex-64)&&open(f,destinationIndex-1)&&open(f,destinationIndex+1)&&open(f,destinationIndex+64)?'north-backed-fruiting-front':'source-fringe-fallback';
 f.compatibility={...f.compatibility,planetContent:r};parents.set(f,fungalBasinDigest(r));return r;
}
export function verifyFungalBasin(f,p,goal,landmarks){
 const r=f.compatibility?.planetContent;
 if(!r||r.world!=='W03'||parents.get(f)!==fungalBasinDigest(r)||r.terrainSeal!==terrainFingerprint(f)||r.sourceSha256!==fungalBasinDigest(p.source)||goal?.status!=='POSTWRITE_VERIFIED'||goal.finalMapSHA!==k1FinalMapSHA(f)||goal.spawn.y*64+goal.spawn.x!==r.spawnIndex||goal.target.y*64+goal.target.x!==r.destinationIndex)fail('private source/terrain/Goal parent changed');
 for(const row of r.readonly)for(let n=0;n<readonlyKeys.length;n++)if(f[readonlyKeys[n]][row[0]]!==row[n+1])fail('original unowned basin carrier changed');
 const projection=projectFungalBasinSource(p,r.seed),levels=projection.sourceIndex.map(i=>projection.template.raw.value.data[i]),d=distances(f,r.spawnIndex),counts={},materials={};
 for(const i of r.settled)if(levels[i]!==2||!f.wallMask[i]||f.floorMask[i]||f.wallBindings[f.wallMaterialMap[i]]?.asset!=='core:wall-mycelial-wall'||!r.basin.originalOpen[i]||!r.basin.land[i]||r.basin.protectedRoute[i])fail('genuine blocking core2 lost');
 for(const i of r.fringe)if(levels[i]!==1||!open(f,i)||f.floorBindings[f.floorMaterialMap[i]]?.asset!=='core:floor-mycelial-web')fail('walkable source fringe1 lost');
 const bodyCells=new Set(components(Uint8Array.from({length:N},(_,i)=>Number(r.settled.includes(i)))).filter(b=>b.length>=3).flat());
 if(!r.fringe.includes(r.destinationIndex)||!ns(r.destinationIndex).some(i=>bodyCells.has(i)))fail('fruiting site disconnected from source organism');
 for(let i=0;i<N;i++){if(r.basin.protectedRoute[i]&&(!open(f,i)||!f.protectedRouteMask[i]))fail('protected upstream route lost');if(!r.basin.land[i]&&open(f,i)&&!r.basin.originalOpen[i])fail('original basin liquid exclusion was filled');if(open(f,i)&&d[i]>=0){counts[f.biomeMap[i]]=(counts[f.biomeMap[i]]??0)+1;const m=f.floorBindings[f.floorMaterialMap[i]]?.material??f.floorBindings[f.floorMaterialMap[i]]?.asset;materials[m]=(materials[m]??0)+1;}}
 const total=Object.values(counts).reduce((a,b)=>a+b,0),shares=Object.fromEntries(Object.entries(counts).map(([k,n])=>[k,n/total])),landmark=landmarks?.landmarks?.find(x=>x.id===p.destinationLandmarkId);
 if(d[r.destinationIndex]<45||!landmark?.reachable||f.objectBindings[f.objectMap[r.destinationIndex]]?.asset!==p.landmarkAsset||Object.values(shares).filter(n=>n>=.03).length<3)fail('genuine distant fruiting landmark or substantial three habitats lost');
 return{status:'POSTWRITE_VERIFIED',...(r.placementRule?{placementRule:r.placementRule}:{}),world:r.world,floor:r.floor,chapter:r.chapter,terrainSeal:r.terrainSeal,sourceSha256:r.sourceSha256,rawSource:r.rawSource,templateId:projection.template.id,sourceProjection:r.sourceProjection,sourceCoreCells:r.settled.length,sourceFringeCells:r.fringe.length,excludedCoreCells:r.excludedCore.length,bodySizes:r.bodies,biomeShares:shares,materials,sporulationSites:r.sporulation.length,sporulationCondition:r.sporulationCondition,youngGrowthSites:r.youngGrowth.length,exposedRockDetails:r.rocks.length,wetnessThreshold:r.sourceProjection.cut,basinFieldsSha256:fungalBasinDigest({elevation:r.basin.elevation,moisture:r.basin.moisture}),preservedCarrierCells:r.readonly.length,places:[{id:p.destinationLandmarkId,index:r.destinationIndex,distance:d[r.destinationIndex],asset:p.landmarkAsset}],finalMapSha256:goal.finalMapSHA,runtimeHeavyExecuted:false,authority:r.authority};
}
