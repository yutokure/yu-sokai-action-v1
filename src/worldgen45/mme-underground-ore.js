// T12 W03: a mineral body and its partial extraction are different geometries.
import {oreTemplates,expandOreTemplate,oreSourceReceipt,validateOreSource,oreDigest} from './mme-underground-ore-source.js';
import {k1FinalMapSHA} from './mme-k1-execution.js';
import {palette,paint,open,hash,field,biomeOwners,distances,terrainFingerprint} from './mme-nature-fields.js';
const fail=m=>{const e=Error('T12 ore: '+m);e.code='E_UNDERGROUND_CONTENT';throw e;};
const exact=(v,ks)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===ks.length&&ks.every(k=>Object.hasOwn(v,k));
export function validateUndergroundOre(p,id=null){
 if(!exact(p,['schemaVersion','world','geographyPreset','chapters','destinationLandmarkId','landmarkAsset','places','source'])||p.schemaVersion!=='t12-underground-content-v1'||p.world!=='W03'||p.geographyPreset!=='G09'||id&&id!=='mme-12-03')fail('official World/G09 identity differs');
 if(!Array.isArray(p.chapters)||p.chapters.length!==3||p.chapters.some(x=>typeof x!=='string'||!x||x.length>80))fail('three finite Depth chapters required');
 if(p.destinationLandmarkId!=='ore-face'||p.landmarkAsset!=='core:obstacle-crystal-cluster'||!Array.isArray(p.places)||p.places.length!==2||p.places.some((v,i)=>!exact(v,['id','nameJa','asset'])||v.id!==['ore-face','abandoned-heading'][i]||v.asset!==['core:obstacle-crystal-cluster','core:obstacle-handcart'][i]||typeof v.nameJa!=='string'||!v.nameJa))fail('actual ore face and abandoned heading required');
 validateOreSource(p.source);return p;
}
export const oreNeighbours=i=>[i%64?i-1:-1,i%64<63?i+1:-1,i>=64?i-64:-1,i<4032?i+64:-1].filter(j=>j>=0);
const around=(i,r)=>{const a=[];for(let y=Math.max(0,(i>>6)-r);y<=Math.min(63,(i>>6)+r);y++)for(let x=Math.max(0,i%64-r);x<=Math.min(63,i%64+r);x++)a.push(y*64+x);return a;};
// Unlike the general nature writer, ore rock may close the non-owned inner
// ring. Only the genuine outer Fixed closure and formal owners are excluded.
const oreWritable=(f,o,i)=>i%64>0&&i%64<63&&(i>>6)>0&&(i>>6)<63&&o.landMask[i]&&!o.semanticMask[i]&&!f.protectedRouteMask[i];
const snapshot=(f,i)=>[f.floorMask[i],f.wallMask[i],f.objectCollisionMask[i],f.floorMaterialMap[i],f.wallMaterialMap[i],f.biomeMap[i]];
function distanceFrom(mask){const d=new Int16Array(4096).fill(127),q=[];for(let i=0;i<4096;i++)if(mask[i]){d[i]=0;q.push(i);}for(let h=0;h<q.length;h++)for(const j of oreNeighbours(q[h]))if(d[j]>d[q[h]]+1){d[j]=d[q[h]]+1;q.push(j);}return d;}
function components(f){const seen=new Uint8Array(4096),out=[];for(let i=0;i<4096;i++)if(open(f,i)&&!seen[i]){const q=[i];seen[i]=1;for(let h=0;h<q.length;h++)for(const j of oreNeighbours(q[h]))if(open(f,j)&&!seen[j]){seen[j]=1;q.push(j);}out.push(q);}return out;}
function canBlock(f,i){const ns=oreNeighbours(i).filter(j=>open(f,j)),dom=new Set(around(i,2)),q=ns.slice(0,1),seen=new Set(q);for(let h=0;h<q.length;h++)for(const j of oreNeighbours(q[h]))if(j!==i&&dom.has(j)&&open(f,j)&&!seen.has(j)){seen.add(j);q.push(j);}return ns.length>0&&ns.every(j=>seen.has(j));}
export function projectOreSource(s,seed,floor){
 const pool=oreTemplates(s),template=pool[Math.floor(hash(31,1203,seed)*pool.length)],raw=expandOreTemplate(template),points=raw.dla.value.data.map((v,i)=>v?i:-1).filter(i=>i>=0),xs=points.map(i=>i%64),ys=points.map(i=>i>>6),minX=Math.max(0,Math.min(...xs)-2),minY=Math.max(0,Math.min(...ys)-2),width=Math.min(64,Math.max(...xs)+3)-minX,height=Math.min(64,Math.max(...ys)+3)-minY;
 const transform={quarterTurns:Math.floor(hash(32,1203,seed)*4),mirror:hash(33,1203,seed)<.5,centerX:29+hash(34,1203,seed)*6,centerY:29+hash(35,1203,seed)*6,width:48+hash(36,1203,seed)*9+(floor-1)*3,height:47+hash(37,1203,seed)*10+(floor-1)*3,sourceBounds:{minX,minY,width,height}},oreMask=[],grownMask=[];
 for(let i=0;i<4096;i++){
  let u=(i%64-transform.centerX)/transform.width,v=((i>>6)-transform.centerY)/transform.height;
  for(let n=0;n<transform.quarterTurns;n++){const a=u;u=-v;v=a;}if(transform.mirror)u=-u;
  const sx=Math.floor(minX+(u+.5)*width),sy=Math.floor(minY+(v+.5)*height),inRange=sx>=0&&sx<64&&sy>=0&&sy<64;
  oreMask.push(Number(inRange&&!!raw.dla.value.data[sy*64+sx]));grownMask.push(Number(inRange&&!!raw.mask.value.data[sy*64+sx]));
 }
 return {template,transform,oreMask,grownMask,oreDistance:distanceFrom(oreMask),networkDistance:distanceFrom(grownMask)};
}
export function orePlaceGeometry(f,index){
 const a=around(index,4);return {crystalWalls:a.filter(i=>f.wallMask[i]&&f.wallBindings[f.wallMaterialMap[i]]?.material==='wall-crystal').length,rockWalls:a.filter(i=>f.wallMask[i]&&f.wallBindings[f.wallMaterialMap[i]]?.material==='wall-cave-rock').length,workedCells:a.filter(i=>open(f,i)&&f.floorBindings[f.floorMaterialMap[i]]?.material==='surface-trail').length,openCells:a.filter(i=>open(f,i)).length};
}
export function mineExplorationGeometry(f,workedIndices,mineralIndices){
 const workedSet=new Set(workedIndices),mineralSet=new Set(mineralIndices),worked=Array.from({length:4096},(_,i)=>Number(workedSet.has(i)&&open(f,i)&&f.floorBindings[f.floorMaterialMap[i]]?.material==='surface-trail')),mineral=Array.from({length:4096},(_,i)=>Number(mineralSet.has(i)&&f.wallMask[i]&&f.wallBindings[f.wallMaterialMap[i]]?.material==='wall-crystal'));
 const measure=mask=>{const seen=new Uint8Array(4096),sizes=[];let branches=0,tips=0;for(let i=0;i<4096;i++)if(mask[i]){const degree=oreNeighbours(i).filter(j=>mask[j]).length;branches+=Number(degree>=3);tips+=Number(degree===1);if(!seen[i]){const q=[i];seen[i]=1;for(let h=0;h<q.length;h++)for(const j of oreNeighbours(q[h]))if(mask[j]&&!seen[j]){seen[j]=1;q.push(j);}sizes.push(q.length);}}return {cells:mask.reduce((n,v)=>n+v,0),components:sizes.sort((a,b)=>b-a),branchCells:branches,tipCells:tips};};
 return {sourceWorkedDrive:measure(worked),sourceIntactMineral:measure(mineral),allTrailMaterialCells:Array.from({length:4096},(_,i)=>i).filter(i=>open(f,i)&&f.floorBindings[f.floorMaterialMap[i]]?.material==='surface-trail').length,workedCellsBesideMineral:worked.reduce((n,v,i)=>n+Number(v&&around(i,2).some(j=>mineral[j])),0),scope:'Source-verified indices intersect actual material/collision. The separate all-trail count may include Geography/K2 trails. Broad branch cells are not graph-skeleton vertices.'};
}
export function produceUndergroundOre(f,o){
 validateUndergroundOre(o.profile);const {profile,seed,floor}=o;
 if(f.bounds.width!==64||f.bounds.height!==64||![1,2,3].includes(floor)||o.typedSource)fail('finite sealed-build-time source required; no Runtime PL20 witness');
 const projection=projectOreSource(profile.source,seed,floor),{template,oreMask,grownMask,oreDistance,networkDistance}=projection,cells=Array.from({length:4096},(_,i)=>i).filter(i=>oreWritable(f,o,i)),owned=Array.from({length:4096},(_,i)=>i).filter(i=>!oreWritable(f,o,i)),ownershipWitness=owned.map(i=>[i,...snapshot(f,i)]);
 if(cells.length<500)fail('actual G09 land missing');
 const p=palette(f),stone=p.ground('surface-gravel'),work=p.ground('surface-trail'),clay=p.ground('surface-mud'),calcite=p.ground('surface-polished-stone'),rock=p.wall('wall-cave-rock'),crystal=p.wall('wall-crystal'),decs=['pebble-cluster','firewood','hanging-lantern','small-crystal'].map(p.decor),owners=biomeOwners(f,['mineral-seam','calcite-hall','clay-pocket']);
 const original=components(f),initialLargest=Math.max(...original.map(a=>a.length)),initialTotal=original.reduce((n,a)=>n+a.length,0);
 for(const i of cells)paint(f,i,stone);
 const banks=components(f),major=banks.reduce((a,b)=>a.length>=b.length?a:b,[]),majorSet=new Set(major);
 let remainingMajor=major.length,remainingTotal=banks.reduce((n,a)=>n+a.length,0);const initialBasis=initialLargest*remainingTotal>remainingMajor*initialTotal?{largest:initialLargest,total:initialTotal}:{largest:remainingMajor,total:remainingTotal},dominanceBasis=initialBasis.largest*100>initialBasis.total*35?{largest:35,total:100}:initialBasis;
 const rockIndices=[],oreWallIndices=[],workedIndices=[],mineralRichness=i=>field(i%64,i>>6,seed^12371,8),mappedOre=cells.filter(i=>oreMask[i]).sort((a,b)=>mineralRichness(a)-mineralRichness(b)||a-b),intactThreshold=mappedOre.length?mineralRichness(mappedOre[Math.floor((mappedOre.length-1)*(.55-.12*(floor-1)))]):1;
 // Rock closes around the dendritic mining envelope. A local no-cut rule,
 // broad-bank share preserve existing circulation, without an inner border
 // buffer or an artificial every-row/every-column outline;
 // no endpoint exists yet and no route is excavated towards one.
 const candidates=cells.filter(i=>networkDistance[i]>2-.5*(floor-1)||oreMask[i]&&mineralRichness(i)>=intactThreshold);
 candidates.sort((a,b)=>networkDistance[b]-networkDistance[a]||hash(a,12373,seed)-hash(b,12373,seed));
 for(const i of candidates){const dominant=majorSet.has(i);if(dominant&&((remainingMajor-1)*dominanceBasis.total<dominanceBasis.largest*(remainingTotal-1)))continue;if(canBlock(f,i)){const ore=oreMask[i];paint(f,i,stone,ore?crystal:rock);(ore?oreWallIndices:rockIndices).push(i);remainingTotal--;if(dominant){remainingMajor--;}}}
 // Worked branch shelves are a subset of genuine mineral geometry. Some
 // branches remain intact; extracted mineral cells expose rough working
 // tracks, with occasional narrow shoulders. No broad parquet floor is used.
 for(const i of cells)if(open(f,i)&&grownMask[i]&&(oreMask[i]||oreDistance[i]===1&&oreNeighbours(i).some(j=>oreMask[j]&&open(f,j))&&field(i%64,i>>6,seed^12379,9)>.60)){paint(f,i,work);workedIndices.push(i);}
 const finalBanks=components(f);
 for(const bank of finalBanks){const editable=bank.filter(i=>oreWritable(f,o,i));const mineral=editable.slice().sort((a,b)=>(oreDistance[a]+field(a%64,a>>6,seed^12383,11)*3)-(oreDistance[b]+field(b%64,b>>6,seed^12383,11)*3)||a-b),seam=new Set(mineral.slice(0,Math.floor(editable.length*.32))),wet=editable.filter(i=>!seam.has(i)).sort((a,b)=>field(b%64,b>>6,seed^12389,13)-field(a%64,a>>6,seed^12389,13)||a-b),mud=new Set(wet.slice(0,Math.floor(editable.length*(.22+.04*(floor-1)))));
  for(const i of editable){f.biomeMap[i]=owners[seam.has(i)?'mineral-seam':mud.has(i)?'clay-pocket':'calcite-hall'];if(f.floorMaterialMap[i]!==work)f.floorMaterialMap[i]=mud.has(i)?clay:seam.has(i)?stone:calcite;}
 }
 let journey;
 for(const bank of finalBanks.slice().sort((a,b)=>b.length-a.length||a[0]-b[0])){
  if(bank.length<246)continue;const xs=bank.map(i=>i%64),ys=bank.map(i=>i>>6);if(Math.max(...xs)-Math.min(...xs)<19||Math.max(...ys)-Math.min(...ys)<19)continue;
  const safe=bank.filter(i=>oreWritable(f,o,i)&&oreNeighbours(i).length===4&&oreNeighbours(i).every(j=>open(f,j))),faces=safe.filter(i=>orePlaceGeometry(f,i).crystalWalls>=2&&orePlaceGeometry(f,i).workedCells>=3);faces.sort((a,b)=>orePlaceGeometry(f,b).crystalWalls-orePlaceGeometry(f,a).crystalWalls||hash(a,12401,seed)-hash(b,12401,seed));
  for(const destinationIndex of faces){const d=distances(f,destinationIndex),entries=safe.slice().sort((a,b)=>d[b]-d[a]||a-b);if(d[entries[0]]<32)continue;const entryDistances=distances(f,entries[0]),heads=safe.filter(i=>d[i]>=12&&entryDistances[i]>=8&&orePlaceGeometry(f,i).workedCells>=3&&orePlaceGeometry(f,i).rockWalls>=2);heads.sort((a,b)=>d[b]-d[a]||hash(a,12403,seed)-hash(b,12403,seed));if(!heads.length)continue;journey={spawnIndex:entries[0],destinationIndex,headingIndex:heads[0],journeyComponentCells:bank.length};break;}
  if(journey)break;
 }
 if(!journey)fail('completed mine lacks broad distant ore face and distinct worked heading '+JSON.stringify({oreWalls:oreWallIndices.length,rocks:rockIndices.length,worked:workedIndices.length,components:finalBanks.map(a=>a.length)}));
 const reserved=new Set([journey.spawnIndex,journey.destinationIndex,journey.headingIndex]),detailIndices=[];
 for(const i of cells)if(open(f,i)&&!reserved.has(i)){const worked=f.floorMaterialMap[i]===work,margin=oreNeighbours(i).some(j=>f.wallMask[j]);if(hash(i,12409,seed)<(worked?.13:margin?.10:.015)){f.decorationMap[i]=decs[worked?(hash(i,12413,seed)<.2?2:1):oreDistance[i]<3?3:0];detailIndices.push(i);}}
 for(const i of reserved)f.decorationMap[i]=0;
 const r={schemaVersion:profile.schemaVersion,world:'W03',floor,chapter:profile.chapters[floor-1],...journey,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices:{'ore-face':journey.destinationIndex,'abandoned-heading':journey.headingIndex},terrainSeal:terrainFingerprint(f),sourceSha256:oreDigest(profile.source),rawSource:oreSourceReceipt(template),projectionSeed:seed,intactThreshold,transform:projection.transform,oreMask,grownMask,ownershipWitness,dominantBankIndices:major,dominanceBasis,rockIndices,oreWallIndices,workedIndices,detailIndices,semantics:'G09 formal rift and owners preserved. Genuine sealed PL20 body conditions mineral walls and partially stripped branch drives. No Runtime heavy execution, endpoint carve or source retry.'};f.compatibility={...f.compatibility,undergroundContent:r};return r;
}
export function verifyUndergroundOre(f,p,goal,landmarks,typedSource){
 validateUndergroundOre(p);const r=f.compatibility?.undergroundContent;
 if(!r||r.world!=='W03'||typedSource||r.terrainSeal!==terrainFingerprint(f)||r.sourceSha256!==oreDigest(p.source)||goal?.status!=='POSTWRITE_VERIFIED'||goal.finalMapSHA!==k1FinalMapSHA(f)||goal.spawn.y*64+goal.spawn.x!==r.spawnIndex||goal.target.y*64+goal.target.x!==r.destinationIndex)fail('final terrain/source/Goal seal differs');
 const projection=projectOreSource(p.source,r.projectionSeed,r.floor);if(oreDigest(oreSourceReceipt(projection.template))!==oreDigest(r.rawSource)||oreDigest(projection.transform)!==oreDigest(r.transform)||oreDigest(projection.oreMask)!==oreDigest(r.oreMask)||oreDigest(projection.grownMask)!==oreDigest(r.grownMask))fail('immutable authentic PL20 source/projection differs');
 if(!Array.isArray(r.ownershipWitness)||!r.ownershipWitness.length||r.ownershipWitness.some(([i,...v])=>JSON.stringify(snapshot(f,i))!==JSON.stringify(v)))fail('protected G09 ownership changed');
 const owned=new Set(r.ownershipWitness.map(a=>a[0])),richness=i=>field(i%64,i>>6,r.projectionSeed^12371,8),mappedOre=r.oreMask.map((v,i)=>v&&!owned.has(i)?i:-1).filter(i=>i>=0).sort((a,b)=>richness(a)-richness(b)||a-b),expectedIntactThreshold=mappedOre.length?richness(mappedOre[Math.floor((mappedOre.length-1)*(.55-.12*(r.floor-1)))]):1;
 if(r.intactThreshold!==expectedIntactThreshold)fail('source-related intact mineral threshold differs');
 if(r.oreWallIndices.length<5||r.oreWallIndices.some(i=>owned.has(i)||!r.oreMask[i]||richness(i)<expectedIntactThreshold||!f.wallMask[i]||f.wallBindings[f.wallMaterialMap[i]]?.material!=='wall-crystal'))fail('genuine physical mineral seam missing');
 if(r.rockIndices.some(i=>owned.has(i)||r.oreMask[i]||projection.networkDistance[i]<=2-.5*(r.floor-1)||!f.wallMask[i]||f.wallBindings[f.wallMaterialMap[i]]?.material!=='wall-cave-rock')||r.workedIndices.length<12||r.workedIndices.some(i=>!r.grownMask[i]||!open(f,i)||f.floorBindings[f.floorMaterialMap[i]]?.material!=='surface-trail'))fail('source-related physical rock/partial excavation missing');
 const d=distances(f,r.spawnIndex),reachable=Array.from({length:4096},(_,i)=>i).filter(i=>d[i]>=0),biomes=new Map();for(const i of reachable)biomes.set(f.biomeMap[i],(biomes.get(f.biomeMap[i])??0)+1);const xs=reachable.map(i=>i%64),ys=reachable.map(i=>i>>6),span={x:Math.max(...xs)-Math.min(...xs),y:Math.max(...ys)-Math.min(...ys)};
 if(reachable.length!==r.journeyComponentCells||reachable.length<246||span.x<19||span.y<19||[...biomes.values()].filter(n=>n/reachable.length>=.03).length<3||d[r.destinationIndex]<32)fail('broad reachable mine/three meaningful habitats missing');
 const places=p.places.map(x=>{const index=r.landmarkIndices[x.id],record=landmarks?.landmarks?.find(a=>a.id===x.id),asset=f.objectBindings[f.objectMap[index]]?.asset,geometry=orePlaceGeometry(f,index);if(!record?.reachable||asset!==x.asset||d[index]<0||geometry.workedCells<3||(x.id==='ore-face'?geometry.crystalWalls<2:geometry.rockWalls<2))fail('actual ore face/abandoned heading context missing');return {...x,index,distance:d[index],geometry};});
 if(distances(f,r.destinationIndex)[r.headingIndex]<12)fail('two required mine places overlap');
 let walkable=0;for(let i=0;i<4096;i++)walkable+=Number(open(f,i));const dominantOpen=r.dominantBankIndices.filter(i=>open(f,i)).length;if(dominantOpen*r.dominanceBasis.total<r.dominanceBasis.largest*walkable)fail('optional rock eroded formal broad-bank share');
 return {status:'POSTWRITE_VERIFIED',world:'W03',floor:r.floor,chapter:r.chapter,sourceSha256:r.sourceSha256,rawSource:r.rawSource,oreCells:r.oreMask.reduce((n,v)=>n+v,0),mineralWallCells:r.oreWallIndices.length,rockCells:r.rockIndices.length,workedCells:r.workedIndices.length,detailCells:r.detailIndices.length,mineGeometry:mineExplorationGeometry(f,r.workedIndices,r.oreWallIndices),ownershipWitnessCells:r.ownershipWitness.length,walkable,dominantOpen,dominanceBasis:r.dominanceBasis,journeyComponentCells:reachable.length,journeySpan:span,journeyDiameterLowerBound:Math.max(...d),biomeCount:biomes.size,biomeShares:Object.fromEntries([...biomes].map(([id,n])=>[id,n/reachable.length])),places,terrainSeal:r.terrainSeal,finalMapSHA:goal.finalMapSHA};
}
