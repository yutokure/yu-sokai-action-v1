// A quiet annular sanctuary: actual G28 water/medial walls remain upstream
// owned, while real PL44 braided-maze tiles partition the concourses.
import { hash, field, palette, writable, paint, open, distances, selectJourney, terrainFingerprint, biomeOwners, sites, oval } from './mme-nature-fields.js';
import { canonicalMMESerialize, mmeSha256Hex } from './mme-contract.js';
import { k1FinalMapSHA } from './mme-k1-execution.js';
const fail=message=>{const e=Error(`T03 starwatch ring: ${message}`);e.code='E_MYTH_CONTENT';throw e;};
const digest=v=>mmeSha256Hex(canonicalMMESerialize(v));
const adjacent=i=>[i%64?i-1:-1,i%64<63?i+1:-1,i>=64?i-64:-1,i<4032?i+64:-1].filter(i=>i>=0);
const around=(i,r)=>{const a=[];for(let y=Math.max(0,(i>>6)-r);y<=Math.min(63,(i>>6)+r);y++)for(let x=Math.max(0,i%64-r);x<=Math.min(63,i%64+r);x++)a.push(y*64+x);return a;};
const angle=i=>Math.atan2((i>>6)-31.5,i%64-31.5),radius=i=>Math.hypot((i>>6)-31.5,i%64-31.5);
const angleGap=(a,b)=>Math.abs(Math.atan2(Math.sin(angle(a)-angle(b)),Math.cos(angle(a)-angle(b))));
const snapshotCell=(f,i)=>[f.floorMask[i],f.wallMask[i],f.floorMaterialMap[i],f.wallMaterialMap[i],f.biomeMap[i]];
const wallAt=(f,i)=>!!f.wallMask[i]&&f.wallBindings[f.wallMaterialMap[i]]?.material==='wall-ruin';
const waterAt=(f,i)=>!!f.wallMask[i]&&/water/.test(f.wallBindings[f.wallMaterialMap[i]]?.material??'');
const rawDigest=r=>digest({type:r.type,bounds:r.value.bounds,width:r.value.width,height:r.value.height,data:Array.from(r.value.data)});
function acceptBlock(f,index){const ns=adjacent(index).filter(i=>open(f,i)),domain=new Set(around(index,2)),seen=new Set(ns.slice(0,1)),q=[...seen];for(let h=0;h<q.length;h++)for(const j of adjacent(q[h]))if(j!==index&&domain.has(j)&&open(f,j)&&!seen.has(j)){seen.add(j);q.push(j);}return ns.every(i=>seen.has(i));}
function edgeWinding(a,b){const d=angle(b)-angle(a);return d>Math.PI?-1:d< -Math.PI?1:0;}
// Search the actual walk graph lifted across the angular cut. Returning to a
// vertex on another sheet proves a loop around the inner water, not merely a
// tiny 2x2 raster cycle. No cell is carved and no goal enters this selection.
export function windingCycle(f){
 const seen=new Uint8Array(4096);let largest=[];for(let i=0;i<4096;i++){if(seen[i]||!open(f,i))continue;const q=[i];seen[i]=1;for(let h=0;h<q.length;h++)for(const j of adjacent(q[h]))if(open(f,j)&&!seen[j]){seen[j]=1;q.push(j);}if(q.length>largest.length)largest=q;}
 const choices=largest.filter(i=>i%64>31&&Math.abs((i>>6)-31.5)<2).sort((a,b)=>Math.abs(radius(a)-21)-Math.abs(radius(b)-21)||a-b);
 const start=choices[0];if(start===undefined)fail('no actual annular deck at angular cut');
 const initial=4096+start,parent=new Int32Array(12288).fill(-1),q=[initial];parent[initial]=initial;let end=-1;
 for(let h=0;h<q.length&&end<0;h++){const state=q[h],i=state%4096,k=Math.floor(state/4096)-1;
  for(const j of adjacent(i)){if(!open(f,j))continue;const nextK=k+edgeWinding(i,j);if(Math.abs(nextK)>1)continue;const next=(nextK+1)*4096+j;if(parent[next]>=0)continue;parent[next]=state;q.push(next);if(j===start&&nextK!==0){end=next;break;}}
 }
 if(end<0)fail('actual annular winding cycle missing');
 const path=[];for(let state=end;;state=parent[state]){path.push(state%4096);if(state===initial)break;}path.reverse();return path;
}
export function verifyWindingPath(f,path){
 if(!Array.isArray(path)||path.length<80||path[0]!==path.at(-1)||path.some(i=>!Number.isInteger(i)||i<0||i>=4096||!open(f,i)))fail('actual winding walk is blocked or missing');
 let winding=0;for(let n=1;n<path.length;n++){if(!adjacent(path[n-1]).includes(path[n]))fail('winding walk jumps across cells');winding+=edgeWinding(path[n-1],path[n]);}
 if(Math.abs(winding)!==1)fail('walk does not wind around inner water');return {edges:path.length-1,winding};
}
export function validateRingContent(p,id,exact,reject){
 if(p.world!=='W03'||p.geographyPreset!=='G28'||id&&id!=='mme-03-03'||p.destinationLandmarkId!=='starwatch-astrolabe'||p.landmarkAsset!=='core:obstacle-astrolabe')reject('invalid W03 annulus/astrolabe identity');
 if(!Array.isArray(p.places)||p.places.length!==1||!exact(p.places[0],['id','nameJa','asset'])||p.places[0].id!==p.destinationLandmarkId||p.places[0].asset!==p.landmarkAsset||typeof p.places[0].nameJa!=='string'||!p.places[0].nameJa||p.places[0].nameJa.length>80)reject('W03 physical astrolabe declaration differs');
 const s=p.source;if(!exact(s,['pipelineId','bindingId','resourceRef','projectionRevision'])||s.pipelineId!=='PL44'||s.bindingId!=='w03-braided-concourse'||s.resourceRef!=='mega-mega-expansion-t03:pl44-starwatch-ring'||s.projectionRevision!=='pl44-annular-braids-v1')reject('W03 genuine PL44 source required');return p;
}
export function produceRing(f,o){
 const {profile,seed,floor}=o,w=o.typedSource,raw=w?.executed?.outputs?.map;
 if(f.bounds.width!==64||f.bounds.height!==64||![1,2,3].includes(floor)||w?.binding?.bindingId!==profile.source.bindingId||w.binding.sourceRef!==profile.source.resourceRef||raw?.type!=='tile-map'||raw.value.data.length!==4096||w.executed.nodeOrder.join(',')!=='maze'||raw.value.maze?.algorithm!=='braided-maze'||raw.value.maze.variant!=='raw'||raw.value.maze.cycleCount<1)fail('genuine Raw PL44 braided maze missing');
 const tiles=Uint8Array.from(raw.value.data);if(tiles.some(n=>n!==0&&n!==1))fail('unknown maze tile');
 const semanticWitness=Array.from({length:4096},(_,i)=>i).filter(i=>o.semanticMask[i]).map(i=>[i,...snapshotCell(f,i)]);
 const upstreamWater=Array.from({length:4096},(_,i)=>i).filter(i=>waterAt(f,i));
 if(!upstreamWater.some(i=>radius(i)<8)||!upstreamWater.some(i=>radius(i)>29))fail('formal inner and outer waters missing');
 const cycle=windingCycle(f),protectedCycle=new Set(cycle),cells=Array.from({length:4096},(_,i)=>i).filter(i=>writable(f,o,i));
 if(cells.length<250)fail('insufficient unreserved annular deck');
 const p=palette(f),stone=p.ground('surface-polished-stone'),heath=p.ground('surface-grass'),moss=p.ground('surface-moss'),paving=p.ground('surface-cobblestone'),wall=p.wall('wall-ruin'),dust=p.decor('stardust'),fern=p.decor('fern'),lichen=p.decor('clover-patch'),rubble=p.decor('rubble');
 const owners=biomeOwners(f,['moon-deck','outer-heath','inner-moss']);
 const innerScore=i=>-radius(i)+field(i%64,i>>6,seed^381,11)*5,inner=new Set(cells.slice().sort((a,b)=>innerScore(b)-innerScore(a)||a-b).slice(0,Math.floor(cells.length*(.27+(floor-1)*.04))));
 const exterior=cells.filter(i=>!inner.has(i)),outerScore=i=>radius(i)+field(i%64,i>>6,seed^386,12)*6,outer=new Set(exterior.slice().sort((a,b)=>outerScore(b)-outerScore(a)||a-b).slice(0,Math.floor(cells.length*.29)));
 for(const i of cells){const kind=inner.has(i)?'inner-moss':outer.has(i)?'outer-heath':'moon-deck';paint(f,i,kind==='inner-moss'?moss:kind==='outer-heath'?heath:stone,0,hash(i,733,seed)<(kind==='moon-deck'?.025:.06)?kind==='inner-moss'?fern:kind==='outer-heath'?lichen:dust:0);f.biomeMap[i]=owners[kind];}
 const courts=[],courtCells=new Set();
 for(const site of sites(seed^7741,['sky-court'],12)){
  const center=Math.round(site.y)*64+Math.round(site.x);if(!writable(f,o,center)||!tiles[center]||field(site.x,site.y,seed^7717,10)<.44)continue;
  const shape={...site,rx:site.rx*.75,ry:site.ry*.75},inside=around(center,8).filter(i=>writable(f,o,i)&&oval(i%64,i>>6,shape)<1);
  if(inside.length<14)continue;for(const i of inside){courtCells.add(i);f.floorMaterialMap[i]=paving;f.decorationMap[i]=hash(i,921,seed)<.025?dust:0;}courts.push({...shape,cells:inside});
 }
 const sourceWallIndices=[],candidates=cells.filter(i=>tiles[i]===0&&!protectedCycle.has(i)&&!courtCells.has(i)&&hash(i,189,seed)<.52+(floor-1)*.23).sort((a,b)=>hash(a,193,seed)-hash(b,193,seed));
 for(const i of candidates)if(acceptBlock(f,i)){paint(f,i,stone,wall,hash(i,718,seed)<.08?rubble:0);sourceWallIndices.push(i);}
 const initial=selectJourney(f,o,()=>0,0),probe=distances(f,initial.spawnIndex),safe=cells.filter(i=>open(f,i)&&probe[i]>=0&&adjacent(i).every(j=>open(f,j)));
 const spawnIndex=safe.slice().sort((a,b)=>probe[b]-probe[a]||a-b)[0],d=distances(f,spawnIndex);
 const target=safe.filter(i=>!protectedCycle.has(i)&&d[i]>=48&&angleGap(i,spawnIndex)>=1.7).map(i=>({i,score:Math.min(d[i],130)*.035-Math.abs(radius(i)-19)*.12+field(i%64,i>>6,seed^711,7)})).sort((a,b)=>b.score-a.score||a.i-b.i)[0]?.i;
 if(target===undefined||sourceWallIndices.length<20)fail('no distant starwatch or true maze partition');
 const skyMarks=around(target,2).filter(i=>i!==target&&writable(f,o,i)&&open(f,i)).sort((a,b)=>hash(a,972,seed)-hash(b,972,seed)).slice(0,3);for(const i of skyMarks)f.decorationMap[i]=dust;
 f.decorationMap[spawnIndex]=0;f.decorationMap[target]=0;
 const sourceOpenIndices=cells.filter(i=>tiles[i]===1&&i!==target);
 const receipt={schemaVersion:profile.schemaVersion,world:'W03',floor,chapter:profile.chapters[floor-1],spawnIndex,destinationIndex:target,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices:{[profile.destinationLandmarkId]:target},sourceSha256:digest(profile.source),terrainSeal:terrainFingerprint(f),rawSource:{pipelineId:'PL44',bindingId:w.binding.bindingId,resourceRef:w.binding.sourceRef,sourceSeed:w.sourceSeed,outputHash:rawDigest(raw),rawBounds:raw.value.bounds,nodeOrder:w.executed.nodeOrder,work:w.executed.budget.usage,maze:structuredClone(raw.value.maze)},mazeRows:Array.from({length:64},(_,y)=>Array.from(tiles.slice(y*64,y*64+64)).join('')),semanticWitness,upstreamWater,cycle,sourceWallIndices,sourceOpenIndices,courts,skyMarks,semantics:'G28 inner/outer waters and medial walls/gates retained; real braided-maze tiles make annular stone screens; actual winding walk preserved, conditional sky courts and inward moss, distant physical astrolabe'};
 f.compatibility={...f.compatibility,mythContent:receipt};return receipt;
}
export function verifyRing(f,profile,goal,landmarks){
 const r=f.compatibility?.mythContent;if(!r||r.world!=='W03'||r.terrainSeal!==terrainFingerprint(f)||r.sourceSha256!==digest(profile.source))fail('final terrain/source seal differs');
 if(goal?.status!=='POSTWRITE_VERIFIED'||k1FinalMapSHA(f)!==goal.finalMapSHA||goal.spawn.y*64+goal.spawn.x!==r.spawnIndex||goal.target.y*64+goal.target.x!==r.destinationIndex||goal.playerBfs4Distance<47)fail('starwatch objective detached or too near');
 if(!Array.isArray(r.mazeRows)||r.mazeRows.length!==64||r.mazeRows.some(x=>typeof x!=='string'||x.length!==64||!/^[01]+$/.test(x))||r.rawSource?.nodeOrder?.join(',')!=='maze'||r.rawSource.maze?.algorithm!=='braided-maze'||r.rawSource.maze.variant!=='raw'||r.rawSource.maze.cycleCount<1)fail('Raw braided maze witness missing');
 const raw={type:'tile-map',value:{bounds:r.rawSource.rawBounds,width:64,height:64,data:Uint8Array.from(r.mazeRows.join(''),Number)}};if(rawDigest(raw)!==r.rawSource.outputHash)fail('PL44 source raster changed');
 if(!Array.isArray(r.semanticWitness)||!r.semanticWitness.length||r.semanticWitness.some(([i,...v])=>JSON.stringify(snapshotCell(f,i))!==JSON.stringify(v)))fail('G28 semantic walls/coasts changed');
 if(!Array.isArray(r.upstreamWater)||!r.upstreamWater.some(i=>radius(i)<8)||!r.upstreamWater.some(i=>radius(i)>29)||r.upstreamWater.some(i=>!waterAt(f,i)))fail('formal inner/outer water changed');
 const winding=verifyWindingPath(f,r.cycle),upstream=new Set(r.semanticWitness.map(row=>row[0]));
 if(!Array.isArray(r.sourceWallIndices)||r.sourceWallIndices.length<20||new Set(r.sourceWallIndices).size!==r.sourceWallIndices.length||r.sourceWallIndices.some(i=>!Number.isInteger(i)||i<0||i>=4096||upstream.has(i)||r.mazeRows[i>>6][i%64]!=='0'||!wallAt(f,i)))fail('actual maze wall contribution missing');
 if(!Array.isArray(r.sourceOpenIndices)||r.sourceOpenIndices.length<20||new Set(r.sourceOpenIndices).size!==r.sourceOpenIndices.length||r.sourceOpenIndices.some(i=>!Number.isInteger(i)||i<0||i>=4096||upstream.has(i)||r.mazeRows[i>>6][i%64]!=='1'||!open(f,i)))fail('actual maze corridor contribution blocked');
 const d=distances(f,r.spawnIndex);if(r.cycle.some(i=>d[i]<0))fail('winding walk disconnected from actual spawn');
 const record=landmarks?.landmarks?.find(x=>x.id===profile.destinationLandmarkId),asset=f.objectBindings[f.objectMap[r.destinationIndex]]?.asset,biomes=new Map(),grounds={};
 for(let i=0;i<4096;i++)if(open(f,i)){const m=f.floorBindings[f.floorMaterialMap[i]]?.material;grounds[m]=(grounds[m]??0)+1;biomes.set(f.biomeMap[i],(biomes.get(f.biomeMap[i])??0)+1);}
 const total=[...biomes.values()].reduce((a,b)=>a+b,0),skyMarks=around(r.destinationIndex,2).filter(i=>f.decorationBindings[f.decorationMap[i]]?.asset==='core:decor-stardust');
 if(!record?.reachable||asset!==profile.landmarkAsset||d[r.destinationIndex]<48||angleGap(r.destinationIndex,r.spawnIndex)<1.7||[...biomes.values()].filter(n=>n/total>.03).length<3||!skyMarks.length)fail('final annular starwatch identity missing');
 return {status:'POSTWRITE_VERIFIED',world:'W03',floor:r.floor,chapter:r.chapter,terrainSeal:r.terrainSeal,rawSource:r.rawSource,sourceSha256:r.sourceSha256,sourceWallCells:r.sourceWallIndices.length,sourceOpenCells:r.sourceOpenIndices.length,semanticWitnessCells:r.semanticWitness.length,upstreamWaterCells:r.upstreamWater.length,winding:{...winding,reachableCycleCells:r.cycle.length},optionalCourtSites:r.courts.length,courtCells:new Set(r.courts.flatMap(c=>c.cells)).size,grounds,biomeCount:biomes.size,biomeShares:Object.fromEntries([...biomes].map(([id,n])=>[id,n/total])),places:[{id:profile.destinationLandmarkId,nameJa:profile.places[0].nameJa,index:r.destinationIndex,distance:d[r.destinationIndex],asset,skyMarks}],finalMapSha256:goal.finalMapSHA};
}
