// G16's upstream ridges remain immutable. PL03's actual valley mask, rather
// than an authored itinerary, grows the local talus and shapes discoverable
// lee hollows. Objectives are selected only after the mountain exists.
import { hash, field, palette, writable, paint, open, distances, selectJourney, terrainFingerprint, biomeOwners, sites, oval } from './mme-nature-fields.js';
import { canonicalMMESerialize, mmeSha256Hex } from './mme-contract.js';
import { k1FinalMapSHA } from './mme-k1-execution.js';
const fail=message=>{const e=Error(`T03 mountain pass: ${message}`);e.code='E_MYTH_CONTENT';throw e;};
const digest=v=>mmeSha256Hex(canonicalMMESerialize(v));
const adjacent=i=>[i%64?i-1:-1,i%64<63?i+1:-1,i>=64?i-64:-1,i<4032?i+64:-1].filter(i=>i>=0);
const around=(i,r)=>{const out=[];for(let y=Math.max(0,(i>>6)-r);y<=Math.min(63,(i>>6)+r);y++)for(let x=Math.max(0,i%64-r);x<=Math.min(63,i%64+r);x++)out.push(y*64+x);return out;};
const rockAt=(f,i)=>f.wallMask[i]&&f.wallBindings[f.wallMaterialMap[i]]?.material==='wall-cliff-rock';
const snapshotCell=(f,i)=>[f.floorMask[i],f.wallMask[i],f.floorMaterialMap[i],f.wallMaterialMap[i],f.biomeMap[i]];
const rawDigest=r=>digest({type:r.type,bounds:r.value.bounds,width:r.value.width,height:r.value.height,data:Array.from(r.value.data)});
function distanceField(mask){const d=new Int16Array(4096).fill(127),q=[];for(let i=0;i<4096;i++)if(mask[i]){d[i]=0;q.push(i);}for(let h=0;h<q.length;h++)for(const j of adjacent(q[h]))if(d[j]>d[q[h]]+1){d[j]=d[q[h]]+1;q.push(j);}return d;}
function acceptBlock(f,index){const neighbors=adjacent(index).filter(i=>open(f,i)),domain=new Set(around(index,2)),seen=new Set(neighbors.slice(0,1)),q=[...seen];for(let h=0;h<q.length;h++)for(const j of adjacent(q[h]))if(j!==index&&domain.has(j)&&open(f,j)&&!seen.has(j)){seen.add(j);q.push(j);}return neighbors.every(i=>seen.has(i));}
export function validatePassContent(p,id,exact,fail){
 if(p.world!=='W02'||p.geographyPreset!=='G16'||id&&id!=='mme-03-02'||p.destinationLandmarkId!=='giant-saddle-gate'||p.landmarkAsset!=='core:obstacle-broken-arch')fail('invalid W02 mountain/required gate identity');
 if(!Array.isArray(p.places)||p.places.length!==1||!exact(p.places[0],['id','nameJa','asset'])||p.places[0].id!==p.destinationLandmarkId||p.places[0].asset!==p.landmarkAsset||typeof p.places[0].nameJa!=='string'||!p.places[0].nameJa||p.places[0].nameJa.length>80)fail('W02 physical gate declaration differs');
 const s=p.source;if(!exact(s,['pipelineId','bindingId','resourceRef','projectionRevision'])||s.pipelineId!=='PL03'||s.bindingId!=='w02-valley-ridges'||s.resourceRef!=='mega-mega-expansion-t03:pl03-giant-pass'||s.projectionRevision!=='pl03-ridge-valley-v1')fail('W02 genuine PL03 source required');
 return p;
}
export function producePass(f,o){
 const {profile,seed,floor}=o,w=o.typedSource,raw=w?.executed?.outputs?.mask;
 if(f.bounds.width!==64||f.bounds.height!==64||![1,2,3].includes(floor)||w?.binding?.bindingId!==profile.source.bindingId||w.binding.sourceRef!==profile.source.resourceRef||raw?.type!=='binary-mask'||raw.value.data.length!==4096||w.executed.nodeOrder.join(',')!=='ridged,threshold,invert')fail('genuine PL03/64x64 source missing');
 const valley=Uint8Array.from(raw.value.data),ridge=Uint8Array.from(valley,n=>1-n),ridgeDistance=distanceField(ridge);
 const elevationEntry=Object.entries(o.view.fieldSnapshots).find(([id,v])=>/elevation$/.test(id)||(v.value??v).field==='elevation');
 const elevation=(elevationEntry?.[1].value??elevationEntry?.[1])?.data;
 if(elevation?.length!==4096||!Array.from(elevation).every(Number.isFinite))fail('actual G16 elevation field missing');
 const semanticWitness=Array.from({length:4096},(_,i)=>i).filter(i=>o.semanticMask[i]).map(i=>[i,...snapshotCell(f,i)]);
 if(!semanticWitness.length)fail('actual G16 ridge/river semantic witness missing');
 const cells=Array.from({length:4096},(_,i)=>i).filter(i=>writable(f,o,i));if(cells.length<300)fail('insufficient unreserved mountain land');
 const p=palette(f),stone=p.ground('surface-rough-rock'),heath=p.ground('surface-grass'),wood=p.ground('surface-forest-floor'),soil=p.ground('surface-dirt'),paving=p.ground('surface-cobblestone'),rock=p.wall('wall-cliff-rock');
 const scree=p.decor('pebble-cluster'),fern=p.decor('fern'),grass=p.decor('clover-patch'),rubble=p.decor('rubble');
 const owners=biomeOwners(f,['high-stone','saddle-heath','windshadow-wood']);
 const exposure=i=>Number(elevation[i])+.2*field(i%64,i>>6,seed^7311,12)-Math.min(ridgeDistance[i],7)*.018;
 const high=new Set(cells.slice().sort((a,b)=>exposure(b)-exposure(a)||a-b).slice(0,Math.floor(cells.length*(.28+(floor-1)*.04))));
 const leeScore=i=>field(i%64,i>>6,seed^1178,15)-Number(elevation[i])*.65+Math.min(ridgeDistance[i],5)*.028;
 const lee=new Set(cells.filter(i=>!high.has(i)).sort((a,b)=>leeScore(b)-leeScore(a)||a-b).slice(0,Math.floor(cells.length*(.28-(floor-1)*.035))));
 const ridgeCandidates=[];let pavedCells=0;
 for(const i of cells){const x=i%64,y=i>>6,biome=high.has(i)?'high-stone':lee.has(i)?'windshadow-wood':'saddle-heath';
  const oldPaving=valley[i]&&ridgeDistance[i]<=3&&field(x,y,seed^8713,8)>.63;
  paint(f,i,oldPaving?paving:biome==='high-stone'?stone:biome==='windshadow-wood'?wood:heath,0,hash(x,y,seed^195)<(biome==='windshadow-wood'?.13:.07)?biome==='windshadow-wood'?fern:biome==='high-stone'?scree:grass:0);
  f.biomeMap[i]=owners[biome];pavedCells+=Number(oldPaving);
  if(!valley[i]||ridgeDistance[i]<=floor-1&&hash(x,y,seed^739)<.18+(floor-1)*.07)ridgeCandidates.push(i);
 }
 // Large lee-side depressions are bounded candidate opportunities, not fixed
 // steps on a route. They can be absent, single or plural and can merge.
 const hollows=[];
 for(const site of sites(seed^6713,['giant-stride'],10)){
  const center=Math.round(site.y)*64+Math.round(site.x);if(!writable(f,o,center)||!valley[center]||ridgeDistance[center]<1||leeScore(center)<.12)continue;
  const shape={...site,rx:site.rx*(1+(floor-1)*.07),ry:site.ry*.65},inside=around(center,11).filter(i=>writable(f,o,i)&&open(f,i)&&valley[i]&&oval(i%64,i>>6,shape)<1);
  if(inside.length<12)continue;
  for(const i of inside){f.floorMaterialMap[i]=field(i%64,i>>6,seed^788,6)>.64?paving:soil;f.decorationMap[i]=hash(i,761,seed)<.045?rubble:0;}
  hollows.push({x:site.x,y:site.y,rx:shape.rx,ry:shape.ry,angle:shape.angle,cells:inside});
 }
 let sourceRidgeCells=0,shoulderCells=0;const sourceRidgeIndices=[];
 for(const i of ridgeCandidates.sort((a,b)=>valley[a]-valley[b]||hash(a,771,seed)-hash(b,771,seed)))if(acceptBlock(f,i)){paint(f,i,stone,rock,0);if(valley[i])shoulderCells++;else {sourceRidgeCells++;sourceRidgeIndices.push(i);}}
 const initial=selectJourney(f,o,()=>0,0),probe=distances(f,initial.spawnIndex),safe=cells.filter(i=>open(f,i)&&probe[i]>=0&&adjacent(i).every(j=>open(f,j)));
 const spawnIndex=safe.slice().sort((a,b)=>probe[b]-probe[a]||a-b)[0],d=distances(f,spawnIndex);
 const target=safe.filter(i=>d[i]>=40&&around(i,6).filter(j=>rockAt(f,j)).length>=8).map(i=>({i,score:Math.min(d[i],100)*.04+Number(elevation[i])*.7-Math.abs(ridgeDistance[i]-2)*.4+field(i%64,i>>6,seed^914,7)})).sort((a,b)=>b.score-a.score||a.i-b.i)[0]?.i;
 if(target===undefined||sourceRidgeCells<20)fail('no distant mountain gate amid genuine local PL03 ridges');
 // A few actual masonry chips give the broken arch a readable material cue.
 // Its surrounding natural cliff masses, not a newly drawn corridor, supply scale.
 const chips=around(target,2).filter(i=>i!==target&&writable(f,o,i)&&open(f,i)).sort((a,b)=>hash(a,641,seed)-hash(b,641,seed)).slice(0,2);
 for(const i of chips)f.decorationMap[i]=rubble;
 f.decorationMap[spawnIndex]=0;f.decorationMap[target]=0;
 const receipt={schemaVersion:profile.schemaVersion,world:'W02',floor,chapter:profile.chapters[floor-1],spawnIndex,destinationIndex:target,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices:{[profile.destinationLandmarkId]:target},sourceSha256:digest(profile.source),terrainSeal:terrainFingerprint(f),rawSource:{pipelineId:'PL03',bindingId:w.binding.bindingId,resourceRef:w.binding.sourceRef,sourceSeed:w.sourceSeed,outputHash:rawDigest(raw),rawBounds:raw.value.bounds,nodeOrder:w.executed.nodeOrder,work:w.executed.budget.usage},valleyRows:Array.from({length:64},(_,y)=>Array.from(valley.slice(y*64,y*64+64)).join('')),semanticWitness,elevationSha256:digest(Array.from(elevation)),elevationRange:[Math.min(...elevation),Math.max(...elevation)],hollows,chips,sourceRidgeIndices,sourceRidgeCells,shoulderCells,pavedCells,semantics:'G16 ridge/river cells retained; actual PL03 valleys between talus ribs; lee-side giant-scale hollows and eroded paving; remote broken saddle gate, no prescribed itinerary'};
 f.compatibility={...f.compatibility,mythContent:receipt};return receipt;
}
export function verifyPass(f,profile,goal,landmarks){
 const r=f.compatibility?.mythContent;if(!r||r.world!=='W02'||r.terrainSeal!==terrainFingerprint(f)||r.sourceSha256!==digest(profile.source))fail('final terrain/source seal differs');
 if(goal?.status!=='POSTWRITE_VERIFIED'||k1FinalMapSHA(f)!==goal.finalMapSHA||goal.spawn.y*64+goal.spawn.x!==r.spawnIndex||goal.target.y*64+goal.target.x!==r.destinationIndex||goal.playerBfs4Distance<39)fail('final mountain objective detached or too near');
 if(!Array.isArray(r.valleyRows)||r.valleyRows.length!==64||r.valleyRows.some(x=>typeof x!=='string'||x.length!==64||!/^[01]+$/.test(x))||r.rawSource?.nodeOrder?.join(',')!=='ridged,threshold,invert')fail('actual PL03 raster witness missing');
 const raw={type:'binary-mask',value:{bounds:r.rawSource.rawBounds,width:64,height:64,data:Uint8Array.from(r.valleyRows.join(''),Number)}};if(rawDigest(raw)!==r.rawSource.outputHash)fail('PL03 source raster changed');
 if(!Array.isArray(r.semanticWitness)||!r.semanticWitness.length||r.semanticWitness.some(([i,...v])=>JSON.stringify(snapshotCell(f,i))!==JSON.stringify(v)))fail('upstream G16 semantic ridge/river cells changed');
 const upstreamIndices=new Set(r.semanticWitness.map(row=>row[0]));
 if(!Array.isArray(r.sourceRidgeIndices)||r.sourceRidgeIndices.length<20||new Set(r.sourceRidgeIndices).size!==r.sourceRidgeIndices.length||r.sourceRidgeIndices.some(i=>!Number.isInteger(i)||i<0||i>=4096||upstreamIndices.has(i)||r.valleyRows[i>>6][i%64]!=='0'||!rockAt(f,i)))fail('local source ridge contribution missing');
 const d=distances(f,r.spawnIndex),record=landmarks?.landmarks?.find(x=>x.id===profile.destinationLandmarkId),asset=f.objectBindings[f.objectMap[r.destinationIndex]]?.asset;
 let sourceRidgeCells=0,rockCells=0,pavingCells=0;const biomes=new Map(),grounds={};
 for(let i=0;i<4096;i++){rockCells+=Number(rockAt(f,i));sourceRidgeCells+=Number(rockAt(f,i)&&r.valleyRows[i>>6][i%64]==='0');if(open(f,i)){const m=f.floorBindings[f.floorMaterialMap[i]]?.material;grounds[m]=(grounds[m]??0)+1;pavingCells+=Number(m==='surface-cobblestone');biomes.set(f.biomeMap[i],(biomes.get(f.biomeMap[i])??0)+1);}}
 const total=[...biomes.values()].reduce((a,b)=>a+b,0),flankRockCells=around(r.destinationIndex,6).filter(i=>rockAt(f,i)).length;
 if(!record?.reachable||asset!==profile.landmarkAsset||d[r.destinationIndex]<40||[...biomes.values()].filter(n=>n/total>.03).length<3||sourceRidgeCells<20||flankRockCells<8)fail('final mountain identity missing '+JSON.stringify({asset,distance:d[r.destinationIndex],biomes:[...biomes],sourceRidgeCells,flankRockCells}));
 return {status:'POSTWRITE_VERIFIED',world:'W02',floor:r.floor,chapter:r.chapter,terrainSeal:r.terrainSeal,rawSource:r.rawSource,sourceSha256:r.sourceSha256,sourceRidgeCells,rockCells,flankRockCells,semanticWitnessCells:r.semanticWitness.length,elevationRange:r.elevationRange,elevationSha256:r.elevationSha256,pavingCells,optionalHollowSites:r.hollows.length,hollowCells:r.hollows.reduce((n,v)=>n+v.cells.length,0),grounds,biomeCount:biomes.size,biomeShares:Object.fromEntries([...biomes].map(([id,n])=>[id,n/total])),places:[{id:profile.destinationLandmarkId,nameJa:profile.places[0].nameJa,index:r.destinationIndex,distance:d[r.destinationIndex],asset}],finalMapSha256:goal.finalMapSHA};
}
