// W06: real PL47 tree raster survives as cambial veins; its closed cells form
// locally connected deadwood ribs. Source-supported seed chambers open within
// that husk before any spawn, objective or visit order is selected.
import {normalizeBinding} from '../core-visuals/bindings.js';
import {mmeSha256Hex,canonicalMMESerialize} from './mme-contract.js';
import {k1FinalMapSHA} from './mme-k1-execution.js';
import {palette,paint,hash,writable,open,biomeOwners,distances,terrainFingerprint} from './mme-nature-fields.js';
const fail=m=>{const e=Error(m);e.code='E_WORLD_TREE_CONTENT';throw e;};
export const seedPlain=v=>ArrayBuffer.isView(v)?Array.from(v):Array.isArray(v)?v.map(seedPlain):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).map(([k,a])=>[k,seedPlain(a)])):v;
export const seedDigest=v=>mmeSha256Hex(canonicalMMESerialize(seedPlain(v)));
const adj=i=>[i%64?i-1:-1,i%64<63?i+1:-1,i>=64?i-64:-1,i<4032?i+64:-1].filter(j=>j>=0);
const around=(i,r)=>{const a=[];for(let y=Math.max(0,(i>>6)-r);y<=Math.min(63,(i>>6)+r);y++)for(let x=Math.max(0,i%64-r);x<=Math.min(63,i%64+r);x++)a.push(y*64+x);return a;};
const ground=(f,i)=>f.floorBindings[f.floorMaterialMap[i]]?.material;
const husk=(f,i)=>!!(f.wallMask[i]&&f.wallBindings[f.wallMaterialMap[i]]?.material==='wall-root');
const separation=(a,b)=>Math.hypot(a%64-b%64,(a>>6)-(b>>6));
function canBlock(f,i){const ns=adj(i).filter(j=>open(f,j)),q=ns.slice(0,1),seen=new Set(q),domain=new Set(around(i,2));for(let h=0;h<q.length;h++)for(const j of adj(q[h]))if(j!==i&&domain.has(j)&&open(f,j)&&!seen.has(j)){q.push(j);seen.add(j);}return ns.every(j=>seen.has(j));}
function components(f){const seen=new Uint8Array(4096),out=[];for(let i=0;i<4096;i++)if(open(f,i)&&!seen[i]){const q=[i];seen[i]=1;for(let h=0;h<q.length;h++)for(const j of adj(q[h]))if(open(f,j)&&!seen[j]){seen[j]=1;q.push(j);}out.push(q);}return out.sort((a,b)=>b.length-a.length||a[0]-b[0]);}
export function validateSeedRaw(outputs){
 const map=outputs?.map,v=map?.value,m=v?.maze;
 if(Object.keys(outputs??{}).join(',')!=='map'||map.type!=='tile-map'||v.bounds?.width!==64||v.bounds?.height!==64||v.data?.length!==4096||v.tiles?.join(',')!=='0,1'||seedDigest(v.bounds)!==seedDigest(m?.canonicalBounds)||m?.memoryEstimateBytes>1048576||v.data.some(x=>x!==0&&x!==1)||m?.algorithm!=='growing-tree'||m.selection!=='random'||m.variant!=='raw'||m.boundaryEntrances?.length)fail('W06 original raw Growing Tree raster required');
 let first=-1,cells=0,edges=0;for(let i=0;i<4096;i++)if(v.data[i]){cells++;if(first<0)first=i;edges+=adj(i).filter(j=>j>i&&v.data[j]).length;}
 const seen=new Set([first]),q=[first];for(let h=0;h<q.length;h++)for(const j of adj(q[h]))if(v.data[j]&&!seen.has(j)){seen.add(j);q.push(j);}
 if(cells<500||edges!==cells-1||q.length!==cells)fail('W06 raw raster lost its connected acyclic tree');return outputs;
}
export function seedChamberCells(center,radius,seed){return around(center,Math.ceil(radius+1)).filter(i=>{const dx=i%64-center%64,dy=(i>>6)-(center>>6),angle=Math.atan2(dy,dx),r=radius*(.91+.08*Math.sin(angle*3+hash(center,401,seed)*6));return Math.hypot(dx,dy*1.08)<=r;});}
export function seedGeometry(f,index){const cells=around(index,5);return{huskWalls:cells.filter(i=>husk(f,i)).length,veinFloor:cells.filter(i=>open(f,i)&&ground(f,i)==='surface-dirt').length,deadFloor:cells.filter(i=>open(f,i)&&ground(f,i)==='surface-forest-floor').length,seedFloor:cells.filter(i=>open(f,i)&&ground(f,i)==='surface-sand').length};}
export function produceDeadSeed(f,o){
 const {profile,seed:s,floor}=o,w=o.typedSource;
 if(f.bounds.width!==64||f.bounds.height!==64||![1,2,3].includes(floor)||w?.binding?.bindingId!==profile.source.bindingId||w.binding.sourceRef!==profile.source.resourceRef||(w.executed?.nodeOrder?.join(',')!=='maze'||w.executed.trace.some(n=>n.mode!=='raw')))fail('W06 genuine bounded PL47 source missing');
 const rawOutputs=seedPlain(validateSeedRaw(w.executed.outputs)),raw=rawOutputs.map.value.data,work=w.executed.budget.usage;
 if(work.steps>2416||work.cells>5120||work.nodes!==1)fail('W06 original PL47 finite work exceeded');
 const p=palette(f),dead=p.ground('surface-forest-floor'),vein=p.ground('surface-dirt'),seedGround=p.ground('surface-sand'),rib=p.wall('wall-root'),owners=biomeOwners(f,['dead-husk','root-bark','seed-sanctum']);
 f.floorBindings[dead]=normalizeBinding('floor',{...f.floorBindings[dead],appearance:{hsv:{hue:0,saturation:.12,value:.85}}});
 f.floorBindings[vein]=normalizeBinding('floor',{...f.floorBindings[vein],appearance:{hsv:{hue:8,saturation:.65,value:1.15}}});
 f.floorBindings[seedGround]=normalizeBinding('floor',{...f.floorBindings[seedGround],appearance:{hsv:{hue:0,saturation:.7,value:1.25}}});
 f.wallBindings[rib]=normalizeBinding('wall',{...f.wallBindings[rib],appearance:{hsv:{hue:0,saturation:.08,value:.65}}});
 const cells=Array.from({length:4096},(_,i)=>i).filter(i=>writable(f,o,i)),eligible=new Set(cells);
 for(const i of cells){paint(f,i,raw[i]?vein:dead);f.biomeMap[i]=owners[raw[i]?'root-bark':'dead-husk'];}
 const main=new Set(components(f)[0]),candidates=cells.filter(i=>main.has(i)&&raw[i]&&i%2===1&&(i>>6)%2===1&&adj(i).every(j=>eligible.has(j))&&around(i,3).filter(j=>eligible.has(j)).length>=38).map(i=>({index:i,degree:adj(i).filter(j=>raw[j]).length,compact:around(i,5).filter(j=>eligible.has(j)).length}));
 if(candidates.length<2)fail('W06 source tree has no legitimate seed chambers');
 const core=candidates.filter(a=>a.degree>=3).sort((a,b)=>(b.compact+b.degree*5+hash(b.index,402,s)*13)-(a.compact+a.degree*5+hash(a.index,402,s)*13)||a.index-b.index)[0];
 if(!core)fail('W06 source has no surviving junction-supported core');
 const sanctuary=candidates.filter(a=>a.degree<=2&&separation(a.index,core.index)>=15).sort((a,b)=>(b.compact+separation(b.index,core.index)*2+hash(b.index,403,s)*15)-(a.compact+separation(a.index,core.index)*2+hash(a.index,403,s)*15)||a.index-b.index)[0];
 if(!sanctuary)fail('W06 source tree has no separate sanctuary');
 const chambers=[{index:core.index,degree:core.degree,radius:4.2+(floor-1)*.5,primary:true},{index:sanctuary.index,degree:sanctuary.degree,radius:4.6-(floor-1)*.25,primary:false}];
 // Extra dry capsules can be absent, single or plural; only legal tree tips
 // with sufficient unreserved wood and separation may hold them.
 for(const a of candidates.filter(a=>a.degree===1).sort((a,b)=>hash(a.index,405,s)-hash(b.index,405,s))){if(hash(a.index,406,s)>.1||chambers.some(c=>separation(a.index,c.index)<13))continue;chambers.push({index:a.index,degree:a.degree,radius:1.8+hash(a.index,407,s)*1.1,primary:false,optional:true});if(chambers.length>=5)break;}
 const chamberSet=new Set();for(const c of chambers){c.cells=seedChamberCells(c.index,c.radius,s).filter(i=>eligible.has(i));for(const i of c.cells){paint(f,i,seedGround);f.biomeMap[i]=owners['seed-sanctum'];chamberSet.add(i);}}
 const huskCells=[];
 for(const i of cells.filter(i=>!raw[i]&&!chamberSet.has(i)).sort((a,b)=>hash(a,408,s)-hash(b,408,s)))if(hash(i,409,s)<.48+floor*.14&&canBlock(f,i)){paint(f,i,dead,rib);huskCells.push(i);}
 const coreCells=chambers[0].cells,sanctuaryCells=chambers[1].cells;
 const primary=coreCells.filter(i=>adj(i).every(j=>open(f,j))).sort((a,b)=>separation(a,core.index)-separation(b,core.index)||a-b)[0];
 if(primary===undefined)fail('W06 core has no safe actual approach');
 const probe=distances(f,primary),safe=cells.filter(i=>probe[i]>=0&&open(f,i)&&adj(i).every(j=>open(f,j))),spawnIndex=safe.slice().sort((a,b)=>probe[b]-probe[a]||a-b)[0],d=distances(f,spawnIndex);
 if(d[primary]<25)fail('W06 actual chamber/stair approach is too short');
 const sanctuaryIndex=sanctuaryCells.filter(i=>open(f,i)&&d[i]>=0&&separation(i,primary)>=8&&i!==spawnIndex).sort((a,b)=>separation(a,sanctuary.index)-separation(b,sanctuary.index)||a-b)[0];
 const deadIndex=cells.filter(i=>open(f,i)&&d[i]>=0&&ground(f,i)==='surface-forest-floor'&&separation(i,primary)>=8&&separation(i,sanctuaryIndex)>=8&&i!==spawnIndex).sort((a,b)=>seedGeometry(f,b).huskWalls-seedGeometry(f,a).huskWalls||hash(a,410,s)-hash(b,410,s))[0];
 if(sanctuaryIndex===undefined||deadIndex===undefined||seedGeometry(f,deadIndex).huskWalls<8)fail('W06 dead layer/sanctuary did not materialize');
 const landmarkIndices={'dead-layer':deadIndex,'seed-sanctuary':sanctuaryIndex,'sacred-core':primary},veinCells=cells.filter(i=>raw[i]&&open(f,i)&&ground(f,i)==='surface-dirt'),deadCells=cells.filter(i=>!raw[i]&&open(f,i)&&ground(f,i)==='surface-forest-floor');
 const rawSource={pipelineId:'PL47',resourceRef:w.binding.sourceRef,bindingId:w.binding.bindingId,sourceSeed:w.sourceSeed,nodeOrder:w.executed.nodeOrder,trace:seedPlain(w.executed.trace),work:seedPlain(work),limits:seedPlain(w.executed.budget.limits),rawBounds:rawOutputs.map.value.bounds,outputsHash:seedDigest(rawOutputs),tree:seedPlain(rawOutputs.map.value.maze)};
 const projection={chambers,huskCells,veinCells,deadCells};
 f.compatibility={...f.compatibility,worldTreeContent:{schemaVersion:profile.schemaVersion,world:'W06',floor,gameplaySeed:s,chapter:profile.chapters[floor-1],spawnIndex,destinationIndex:primary,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices,rawSource,rawSourceHash:seedDigest(rawSource),rawOutputs,sourceProjection:projection,sourceProjectionHash:seedDigest(projection),sourceSha256:seedDigest(profile.source),terrainSeal:terrainFingerprint(f),semantics:'PL47 tree veins between deadwood ribs; source-derived seed chambers survive the tightening husk; no fixed visitation order'}};
 for(const i of [spawnIndex,...Object.values(landmarkIndices)])f.decorationMap[i]=0;return f.compatibility.worldTreeContent;
}
export function verifyDeadSeed(f,profile,goal,landmarks){
 const r=f.compatibility?.worldTreeContent;
 if(!r||r.world!=='W06'||r.terrainSeal!==terrainFingerprint(f)||r.sourceSha256!==seedDigest(profile.source)||k1FinalMapSHA(f)!==goal?.finalMapSHA||goal.status!=='POSTWRITE_VERIFIED'||goal.spawn.y*64+goal.spawn.x!==r.spawnIndex||goal.target.y*64+goal.target.x!==r.destinationIndex)fail('W06 physical terrain/source/goal seal differs');
 validateSeedRaw(r.rawOutputs);
 if(seedDigest(r.rawSource)!==r.rawSourceHash||seedDigest(r.rawOutputs)!==r.rawSource.outputsHash||r.rawSource.resourceRef!==profile.source.resourceRef||r.rawSource.bindingId!==profile.source.bindingId||r.rawSource.nodeOrder.join(',')!=='maze'||r.rawSource.trace.some(n=>n.mode!=='raw')||seedDigest(r.rawSource.limits)!==seedDigest({steps:2416,cells:5120,nodes:1})||!Number.isSafeInteger(r.rawSource.sourceSeed)||seedDigest(r.sourceProjection)!==r.sourceProjectionHash)fail('W06 Raw tree/projection witness changed');
 const raw=r.rawOutputs.map.value.data,sc=r.sourceProjection,owners=biomeOwners(f,['dead-husk','root-bark','seed-sanctum']);
 if(sc.huskCells.length<60||sc.veinCells.length<100||sc.deadCells.length<20||sc.chambers.length<2)fail('W06 source extent disappeared');
 for(const i of sc.huskCells)if(raw[i]||!husk(f,i))fail('physical source-zero husk rib changed');
 for(const i of sc.veinCells)if(!raw[i]||!open(f,i)||ground(f,i)!=='surface-dirt'||f.biomeMap[i]!==owners['root-bark'])fail('physical Growing Tree vein changed');
 for(const i of sc.deadCells)if(raw[i]||!open(f,i)||ground(f,i)!=='surface-forest-floor'||f.biomeMap[i]!==owners['dead-husk'])fail('physical dead layer floor changed');
 if(sc.chambers[0].radius!==4.2+(r.floor-1)*.5||sc.chambers[1].radius!==4.6-(r.floor-1)*.25||!sc.chambers[0].primary||sc.chambers[0].degree<3||sc.chambers[1].degree>2||sc.chambers[1].primary||separation(sc.chambers[0].index,sc.chambers[1].index)<15)fail('W06 chamber Depth/source relation changed');
 for(const c of sc.chambers){if(c.optional&&(c.degree!==1||c.radius!==1.8+hash(c.index,407,r.gameplaySeed)*1.1||hash(c.index,406,r.gameplaySeed)>.1))fail('W06 optional source-tip capsule changed');if(!raw[c.index]||c.index%2!==1||(c.index>>6)%2!==1||c.degree!==adj(c.index).filter(j=>raw[j]).length||c.cells.length<(c.optional?1:20)||c.cells.some(i=>!seedChamberCells(c.index,c.radius,r.gameplaySeed).includes(i)||!open(f,i)||ground(f,i)!=='surface-sand'||f.biomeMap[i]!==owners['seed-sanctum']))fail('physical source-supported seed chamber changed');}
 const d=distances(f,r.spawnIndex),biomes=new Map(),reachableBiomes=new Map(),counts={};for(let i=0;i<4096;i++)if(open(f,i)){counts[ground(f,i)]=(counts[ground(f,i)]??0)+1;biomes.set(f.biomeMap[i],(biomes.get(f.biomeMap[i])??0)+1);if(d[i]>=0)reachableBiomes.set(f.biomeMap[i],(reachableBiomes.get(f.biomeMap[i])??0)+1);}
 const total=[...biomes.values()].reduce((a,b)=>a+b,0),reachable=[...reachableBiomes.values()].reduce((a,b)=>a+b,0);
 if(biomes.size<3||reachableBiomes.size<3||[...biomes.values()].some(n=>n/total<.03)||[...reachableBiomes.values()].some(n=>n/reachable<.03))fail('W06 three reachable actual Biomes missing');
 const places=profile.places.map(place=>{const i=r.landmarkIndices[place.id],geometry=seedGeometry(f,i),a=f.objectBindings[f.objectMap[i]],record=landmarks?.landmarks?.find(x=>x.id===place.id);if(!Number.isSafeInteger(i)||!open(f,i)||d[i]<0||a?.asset!==place.asset||!record?.reachable)fail('required physical seed place missing: '+place.id);if(place.id==='dead-layer'&&(geometry.huskWalls<8||geometry.deadFloor<4)||place.id!=='dead-layer'&&geometry.seedFloor<20)fail('seed place lost its real physical context');return{id:place.id,nameJa:place.nameJa,index:i,distance:d[i],asset:a.asset,geometry};});
 return{status:'POSTWRITE_VERIFIED',world:'W06',floor:r.floor,chapter:r.chapter,terrainSeal:r.terrainSeal,sourceSha256:r.sourceSha256,rawSource:r.rawSource,places,grounds:counts,biomeCount:biomes.size,biomeShares:Object.fromEntries([...biomes].map(([id,n])=>[id,n/total])),reachableBiomeShares:Object.fromEntries([...reachableBiomes].map(([id,n])=>[id,n/reachable])),huskCells:sc.huskCells.length,veinCells:sc.veinCells.length,deadCells:sc.deadCells.length,chambers:sc.chambers.map(({cells,...a})=>({...a,cells:cells.length})),sourceProjectionHash:r.sourceProjectionHash,finalMapSha256:goal.finalMapSHA};
}
