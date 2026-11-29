// Sand-buried City: source-supported urban strata meet a coherent wind/sand
// surface. A buried parapet becomes traversable sand; no vertical ability is
// invented. All writes stay inside unreserved originally walkable G21 land.
import {canonicalMMESerialize,mmeSha256Hex} from './mme-contract.js';
import {k1FinalMapSHA} from './mme-k1-execution.js';
import {palette,paint,hash,field,writable,open,biomeOwners,distances,terrainFingerprint} from './mme-nature-fields.js';
const digest=v=>mmeSha256Hex(canonicalMMESerialize(v)),parents=new WeakMap();
const fail=m=>{const e=Error('T16 sand city: '+m);e.code='E_DECAY_CONTENT';throw e;};
const exact=(v,ks)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===ks.length&&ks.every(k=>Object.hasOwn(v,k));
export function validateSandCity(p,id=null){
 if(!exact(p,['schemaVersion','world','chapters','destinationLandmarkId','landmarkAsset','places','source'])||p.schemaVersion!=='t16-decay-content-v1'||p.world!=='W02'||id&&id!=='mme-16-02'||p.chapters?.length!==3||p.chapters.some(s=>typeof s!=='string'||!s||s.length>80)||p.destinationLandmarkId!=='buried-civic-threshold'||p.landmarkAsset!=='core:obstacle-ruined-column'||p.places?.length!==1||!exact(p.places[0],['id','nameJa','asset'])||p.places[0].id!==p.destinationLandmarkId||p.places[0].asset!==p.landmarkAsset||!p.places[0].nameJa)fail('closed World02 identity differs');
 const s=p.source;if(!exact(s,['pipelineId','file','fileSha256','projectionRevision','stamps'])||s.pipelineId!=='PL27'||s.file!=='authoring/mme/pipelines/stamps/pl27.stamps.json'||s.fileSha256!=='a91f731936397443a599f9e2a52f0e414a8d309ebf3b350fc6e47c163dc29b02'||s.projectionRevision!=='pl27-wind-burial-v1'||digest(s.stamps)!=='be4ed4031bff38ed1ed081977031bb004d35121939d378606d1d03e13b53c545')fail('complete original PL27 Raw/converter/work source differs');
 return p;
}
export const sandNeighbors=i=>[i%64?i-1:-1,i%64<63?i+1:-1,i>=64?i-64:-1,i<4032?i+64:-1].filter(i=>i>=0);
export function sandAround(i,r=1){const a=[];for(let y=Math.max(0,(i>>6)-r);y<=Math.min(63,(i>>6)+r);y++)for(let x=Math.max(0,i%64-r);x<=Math.min(63,i%64+r);x++)a.push(y*64+x);return a;}
const material=(f,i)=>f.floorBindings[f.floorMaterialMap[i]]?.material;
// The complete converter raster is registered once, including its original
// doors, exterior yard and every leaf. No synthetic replacement partition.
export function sandCityProjection(source,seed,floor){
 const t=source.stamps[Math.floor(hash(2,16201,seed)*source.stamps.length)],rotation=Math.floor(hash(3,16201,seed)*4),width=44+Math.floor(hash(4,16201,seed)*12),height=42+Math.floor(hash(5,16201,seed)*14),x=3+Math.floor(hash(6,16201,seed)*(58-width)),y=3+Math.floor(hash(7,16201,seed)*(58-height));
 const registration={stampId:t.id,sourceSeed:t.sourceSeed,rawHash:t.raw.outputHash,convertedHash:t.interpretation.outputHash,x,y,width,height,rotation};
 const values=new Int8Array(4096).fill(-1),support=new Int32Array(4096).fill(-1),feature=new Int16Array(4096).fill(-1),burial=new Float64Array(4096);
 const angle=hash(8,16201,seed)*Math.PI*2,c=Math.cos(angle),s=Math.sin(angle),wavelength=14+hash(9,16201,seed)*14,phase=hash(10,16201,seed)*Math.PI*2;
 const wind={angle,wavelength,phase,floorOffset:(floor-1)*.115},work={projectionCells:0,featureContainmentTests:0};
 for(let i=0;i<4096;i++){
  work.projectionCells++;const px=i%64,py=i>>6,u=(px-x+.5)/width,v=(py-y+.5)/height;
  const along=px*c+py*s,cross=-px*s+py*c,meander=(field(px,py,seed^16203,19)-.5)*7;
  burial[i]=.48+.23*Math.sin((along+meander)/wavelength*Math.PI*2+phase)+.16*(field(along,cross,seed^16205,10)-.5)+(floor-1)*.115;
  if(u<0||v<0||u>=1||v>=1)continue;
  const a=rotation===0?u:rotation===1?v:rotation===2?1-u:1-v,b=rotation===0?v:rotation===1?1-u:rotation===2?1-v:u,sx=Math.min(t.bounds.width-1,Math.floor(a*t.bounds.width)),sy=Math.min(t.bounds.height-1,Math.floor(b*t.bounds.height));
  support[i]=sy*t.bounds.width+sx;values[i]=Number.parseInt(t.interpretation.data[sy][sx],16);
  feature[i]=t.raw.data.findIndex(q=>{work.featureContainmentTests++;return sx+t.bounds.x>=q.bounds.x&&sx+t.bounds.x<q.bounds.x+q.bounds.width&&sy+t.bounds.y>=q.bounds.y&&sy+t.bounds.y<q.bounds.y+q.bounds.height;});
 }
 return{registration,wind,values,support,feature,burial,work};
}
function joinsWithout(f,index,work){
 work.connectivityChecks++;
 const ns=sandNeighbors(index).filter(i=>open(f,i));if(ns.length<2)return false;
 const domain=new Set(sandAround(index,3)),seen=new Set([ns[0]]),q=[ns[0]];
 for(let h=0;h<q.length;h++){work.connectivityVisits++;for(const j of sandNeighbors(q[h]))if(j!==index&&domain.has(j)&&open(f,j)&&!seen.has(j)){seen.add(j);q.push(j);}}
 return ns.every(i=>seen.has(i));
}
export function sandCityGeometry(f,i){const ns=sandAround(i,4);return{exposedMasonryCells:ns.filter(j=>f.wallMask[j]&&f.wallBindings[f.wallMaterialMap[j]]?.material==='wall-ruin').length,oldFloorCells:ns.filter(j=>open(f,j)&&material(f,j)==='surface-brick').length,sandCells:ns.filter(j=>open(f,j)&&material(f,j)==='surface-sand').length,substrateCells:ns.filter(j=>open(f,j)&&material(f,j)==='surface-dirt').length};}
export function produceSandCity(f,o){
 const{profile,seed,floor}=o;validateSandCity(profile);if(f.bounds.width!==64||f.bounds.height!==64||![1,2,3].includes(floor)||o.landMask?.length!==4096||o.semanticMask?.length!==4096)fail('actual bounded formal G21 required');
 const intent=o.plan?.settlementIntent,entrance=intent?.anchors?.find(a=>a.id==='entrance'),core=intent?.anchors?.find(a=>a.id==='core');if(!entrance||!core)fail('formal entrance/core missing');
 const fields=Object.entries(o.view.fieldSnapshots??{}).map(([id,v])=>({id,...(v.value??v)})),moisture=fields.find(v=>v.fieldKind==='moisture'),elevation=fields.find(v=>v.fieldKind==='elevation');if(!moisture?.data||!elevation?.data)fail('actual G21 arid/elevation Fields missing');
 const sample=(v,i)=>v.data[((i>>6)+f.bounds.y-v.bounds.y)*v.bounds.width+i%64+f.bounds.x-v.bounds.x];
 const p=palette(f),sand=p.ground('surface-sand'),brick=p.ground('surface-brick'),earth=p.ground('surface-dirt'),ruin=p.wall('wall-ruin'),rubble=p.decor('rubble');
 const owners=biomeOwners(f,['old-hardscape','exposed-substrate','sediment-drift']),originalOpen=Uint8Array.from({length:4096},(_,i)=>Number(open(f,i))),start=originalOpen.findIndex(Boolean),connected=distances(f,start),free=Uint8Array.from({length:4096},(_,i)=>Number(originalOpen[i]&&connected[i]>=0&&writable(f,o,i)));
 const readonlyFields=['floorMask','wallMask','objectCollisionMask','biomeMap','floorMaterialMap','wallMaterialMap','objectMap','decorationMap'],readonly=Array.from({length:4096},(_,i)=>i).filter(i=>!free[i]).map(i=>[i,...readonlyFields.map(k=>f[k][i])]);
 const projection=sandCityProjection(profile.source,seed,floor),{values,support,feature,burial}=projection,walls=[],buriedEdges=[],exposedFloors=[],thresholds=[],groundKinds=new Int8Array(4096).fill(-1),work={...projection.work,physicalCells:0,fieldReads:0,connectivityChecks:0,connectivityVisits:0};
 for(let i=0;i<4096;i++)if(free[i]){
  work.physicalCells++;work.fieldReads+=2;
  // Real G21 relief/moisture modulates the World-owned wind deposition. Former
  // interiors shelter lee silt; scoured patches expose masonry and old floors.
  const h=burial[i]+(sample(elevation,i)-.4)*.35+(sample(moisture,i)-.12)*.2;
  burial[i]=h;const urban=values[i]>0,kind=urban&&h<.49?'old-hardscape':h<.39||urban&&h<.61?'exposed-substrate':'sediment-drift';groundKinds[i]=kind==='old-hardscape'?0:kind==='exposed-substrate'?1:2;
  paint(f,i,kind==='old-hardscape'?brick:kind==='exposed-substrate'?earth:sand);f.biomeMap[i]=owners[kind];
  if(values[i]===1&&kind==='old-hardscape')exposedFloors.push(i);
  if(values[i]===2&&h>=.56){paint(f,i,sand);f.biomeMap[i]=owners['sediment-drift'];groundKinds[i]=2;buriedEdges.push(i);}
  if(values[i]===3&&h<.61)thresholds.push(i);
 }
 const candidates=Array.from({length:4096},(_,i)=>i).filter(i=>free[i]&&values[i]===2&&burial[i]<.56).sort((a,b)=>burial[a]-burial[b]||a-b);
 for(const i of candidates)if(joinsWithout(f,i,work)){paint(f,i,brick,ruin);f.biomeMap[i]=owners['old-hardscape'];walls.push(i);}
 if(walls.length<16||buriedEdges.length<8||exposedFloors.length<24)fail('source-supported exposed/buried old city absent');
 const wallSet=new Set(walls),details=[];for(let i=0;i<4096;i++)if(free[i]&&open(f,i)&&material(f,i)!=='surface-sand'&&sandNeighbors(i).some(j=>wallSet.has(j))&&hash(i,16209,seed)<.14){f.decorationMap[i]=rubble;details.push(i);}
 const safe=Array.from({length:4096},(_,i)=>i).filter(i=>free[i]&&open(f,i)&&sandNeighbors(i).every(j=>open(f,j))),geometries=new Map(),geometry=i=>{if(!geometries.has(i))geometries.set(i,sandCityGeometry(f,i));return geometries.get(i);};
 const primary=safe.filter(i=>{const g=geometry(i);return feature[i]>=0&&g.exposedMasonryCells>=3&&g.oldFloorCells>=4&&g.sandCells>=4&&g.substrateCells>=3;});if(!primary.length)fail('buried civic threshold lacks actual exposed/sand context');
 const entry={x:entrance.x-f.bounds.x,y:entrance.y-f.bounds.y};let spawnIndex=safe.slice().sort((a,b)=>Math.hypot(a%64-entry.x,(a>>6)-entry.y)-Math.hypot(b%64-entry.x,(b>>6)-entry.y)||a-b)[0],d=distances(f,spawnIndex),choices=primary.filter(i=>d[i]>=24);
 if(!choices.length){const dd=distances(f,primary[0]);spawnIndex=safe.slice().sort((a,b)=>dd[b]-dd[a]||a-b)[0];d=distances(f,spawnIndex);choices=primary.filter(i=>d[i]>=24);}
 const destinationIndex=choices.sort((a,b)=>d[b]-d[a]||hash(a,16211,seed)-hash(b,16211,seed)||a-b)[0];if(!Number.isInteger(destinationIndex))fail('distant primary absent');
 const detours=[];for(const i of walls){const ns=sandNeighbors(i).filter(j=>open(f,j));if(ns.length<2)continue;const dd=distances(f,ns[0]);for(const j of ns.slice(1)){const direct=Math.abs(ns[0]%64-j%64)+Math.abs((ns[0]>>6)-(j>>6));if(dd[j]>direct){detours.push({wall:i,from:ns[0],to:j,direct,distance:dd[j]});break;}}if(detours.length>=8)break;}
 if(!detours.length)fail('urban walls do not alter walking');
 for(const i of[spawnIndex,destinationIndex])f.decorationMap[i]=0;
 const r={schemaVersion:profile.schemaVersion,world:'W02',floor,chapter:profile.chapters[floor-1],spawnIndex,destinationIndex,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices:{[profile.destinationLandmarkId]:destinationIndex},sourceSha256:digest(profile.source),terrainSeal:terrainFingerprint(f),gameplaySeed:seed,registration:projection.registration,wind:projection.wind,sourceValues:Array.from(values),sourceSupport:Array.from(support),sourceFeature:Array.from(feature),burial:Array.from(burial),groundKinds:Array.from(groundKinds),walls,buriedEdges,exposedFloors,thresholds,details,detours,landMask:Array.from(o.landMask),originalOpen:Array.from(originalOpen),work,readonlyFields,readonly,originalProtectedRoute:Array.from(f.protectedRouteMask),carrier:{preset:'G21',entrance,core,intentHash:intent.computedIntentHash,fields:fields.map(v=>({id:v.id,kind:v.fieldKind,sha256:digest(Array.from(v.data))}))},authority:'Original G21 dry supercontinent, basin/K1/K2/entrance/core remain readonly. Complete build-time PL27 grammar/converter raster is registered once; wind and real G21 Fields select exposed masonry or traversable buried edges. Roof-level sand is one collision plane, not vertical travel. Optional rubble depends on exposed structural shelter; no occurrence quota.'};
 if(work.projectionCells!==4096||work.featureContainmentTests>65536||work.physicalCells>4096||work.fieldReads>8192||work.connectivityChecks>4096||work.connectivityVisits>4096*49)fail('bounded World-owned work exceeded');
 f.compatibility={...f.compatibility,decayContent:r};parents.set(f,digest(r));return r;
}
export function verifySandCity(f,p,goal,landmarks){
 validateSandCity(p);const r=f.compatibility?.decayContent;if(!r||parents.get(f)!==digest(r)||r.world!=='W02'||r.sourceSha256!==digest(p.source)||r.terrainSeal!==terrainFingerprint(f)||goal?.status!=='POSTWRITE_VERIFIED'||goal.finalMapSHA!==k1FinalMapSHA(f)||goal.spawn.y*64+goal.spawn.x!==r.spawnIndex||goal.target.y*64+goal.target.x!==r.destinationIndex)fail('source/terrain/goal parent changed');
 const projection=sandCityProjection(p.source,r.gameplaySeed,r.floor);if(digest(projection.registration)!==digest(r.registration)||digest(projection.wind)!==digest(r.wind)||digest(Array.from(projection.values))!==digest(r.sourceValues)||digest(Array.from(projection.support))!==digest(r.sourceSupport)||digest(Array.from(projection.feature))!==digest(r.sourceFeature))fail('complete original source registration/support differs');
 for(const row of r.readonly)for(let k=0;k<r.readonlyFields.length;k++)if(f[r.readonlyFields[k]][row[0]]!==row[k+1])fail('readonly original geography changed');
 const d=distances(f,r.spawnIndex),counts=new Map(),grounds={};let walkable=0;for(let i=0;i<4096;i++){if(!r.landMask[i]&&open(f,i)&&!r.originalOpen[i])fail('newly walkable formal sea');if(r.originalProtectedRoute[i]&&(!f.protectedRouteMask[i]||!open(f,i)||d[i]<0))fail('formal arterial erased');if(open(f,i)){walkable++;counts.set(f.biomeMap[i],(counts.get(f.biomeMap[i])??0)+1);grounds[material(f,i)]=(grounds[material(f,i)]??0)+1;}}
 for(const i of r.walls)if(r.sourceValues[i]!==2||r.sourceSupport[i]<0||!f.wallMask[i]||f.wallBindings[f.wallMaterialMap[i]]?.material!=='wall-ruin')fail('source-supported exposed masonry erased');
 for(const i of r.buriedEdges)if(r.sourceValues[i]!==2||!open(f,i)||material(f,i)!=='surface-sand')fail('genuine traversable buried parapet erased');
 for(const i of r.exposedFloors)if(r.sourceValues[i]!==1||!open(f,i)||material(f,i)!=='surface-brick')fail('actual exposed former room floor erased');
 for(const row of r.detours){const dd=distances(f,row.from);if(!r.walls.includes(row.wall)||dd[row.to]!==row.distance||row.distance<=row.direct)fail('physical detour lost');}
 const shares=Object.fromEntries([...counts].map(([id,n])=>[id,n/walkable]));if(Object.values(shares).filter(n=>n>=.03).length<3)fail('three meaningful Biome extents lost');
 const i=r.destinationIndex,g=sandCityGeometry(f,i),record=landmarks?.landmarks?.find(v=>v.id===p.destinationLandmarkId);if(!record?.reachable||!open(f,i)||d[i]<24||f.objectBindings[f.objectMap[i]]?.asset!==p.landmarkAsset||r.sourceFeature[i]<0||g.exposedMasonryCells<3||g.oldFloorCells<4||g.sandCells<4||g.substrateCells<3)fail('primary detached from actual buried/exposed city');
 return{status:'POSTWRITE_VERIFIED',world:'W02',floor:r.floor,chapter:r.chapter,terrainSeal:r.terrainSeal,finalMapSha256:goal.finalMapSHA,sourceSha256:r.sourceSha256,places:[{id:p.destinationLandmarkId,index:i,distance:d[i],geometry:g}],biomeCount:counts.size,biomeShares:shares,grounds,exposedMasonryCells:r.walls.length,buriedTraversableEdges:r.buriedEdges.length,exposedRoomFloorCells:r.exposedFloors.length,exposedThresholds:r.thresholds.length,detailCount:r.details.length,detours:r.detours,readonlyCells:r.readonly.length,formalRoadCells:r.originalProtectedRoute.filter(Boolean).length,carrier:r.carrier,work:r.work,source:{pipelineId:'PL27',execution:'build-time',runtimeGrammar:false,registration:r.registration,wind:r.wind,stamps:p.source.stamps.map(t=>({id:t.id,sourceSeed:t.sourceSeed,bounds:t.bounds,rawHash:t.raw.outputHash,convertedHash:t.interpretation.outputHash,nodeOrder:t.nodeOrder,work:t.budgetUsage}))}};
}
