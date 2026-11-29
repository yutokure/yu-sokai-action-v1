// PL28 executes at build time. Only its sealed finite turtle raster is sampled
// here; the Gameplay seed changes the actual bough footprint, not the grammar's
// recorded sourceSeed. There is no symbol execution in Gameplay.
import {mmeSha256Hex,canonicalMMESerialize} from './mme-contract.js';
import {k1FinalMapSHA} from './mme-k1-execution.js';
import {palette,paint,hash,field,writable,open,biomeOwners,distances,terrainFingerprint} from './mme-nature-fields.js';
const digest=v=>mmeSha256Hex(canonicalMMESerialize(v));
const fail=m=>{const e=Error(m);e.code='E_WORLD_TREE_CONTENT';throw e;};
const adjacent=i=>[i%64?i-1:-1,i%64<63?i+1:-1,i>=64?i-64:-1,i<4032?i+64:-1].filter(x=>x>=0);
const around=(i,r)=>{const out=[];for(let y=Math.max(0,(i>>6)-r);y<=Math.min(63,(i>>6)+r);y++)for(let x=Math.max(0,i%64-r);x<=Math.min(63,i%64+r);x++)out.push(y*64+x);return out;};
const waterAt=(f,i)=>!!(f.wallMask[i]&&f.wallBindings[f.wallMaterialMap[i]]?.material==='surface-deep-water-as-wall');
const groundAt=(f,i)=>f.floorBindings[f.floorMaterialMap[i]]?.material;
export function validateBranchSource(s){
 if(!s||Object.keys(s).sort().join(',')!=='converter,file,fileSha256,librarySha256,pipelineId,stamps'||s.pipelineId!=='PL28'||s.file!=='authoring/mme/pipelines/stamps/pl28.stamps.json'||!/^[a-f0-9]{64}$/.test(s.fileSha256)||s.librarySha256!=='a53146167f22e43f02cbaec630f5a0c6d9314f10cb944473a8bd1231817bfc4c'||s.converter?.version!=='mme-e2-authoring-converter-v2'||s.converter?.interpretation?.converter!=='turtle-v1'||s.stamps?.length!==2)fail('W04 genuine PL28 build-time turtle source required');
 for(const r of s.stamps)if(!['a','b'].includes(r.id)||r.nodeOrder?.join(',')!=='trunk,twigs'||r.raw?.encoding!=='symbols-v1'||!/^[ABX+\-[\]]{100,4096}$/.test(r.raw?.data)||r.interpretation?.encoding!=='rows-hex-v1'||r.interpretation.data.length!==r.bounds.height||r.interpretation.data.some(x=>x.length!==r.bounds.width||!/^[01]+$/.test(x))||r.interpretation.counts.steps>4096||r.budgetUsage.iterations!==5||r.budgetUsage.nodes!==2||r.budgetUsage.cells>20480)fail('W04 finite symbol/turtle lineage missing');
 return s;
}
function projectedSource(source,seed,floor){
 const stamp=source.stamps[Math.floor(hash(41,2,seed)*2)],rows=stamp.interpretation.data,pts=[];
 for(let y=0;y<stamp.bounds.height;y++)for(let x=0;x<stamp.bounds.width;x++)if(rows[y][x]==='1')pts.push({x,y,degree:[[1,0],[-1,0],[0,1],[0,-1]].filter(([dx,dy])=>rows[y+dy]?.[x+dx]==='1').length});
 const minX=Math.min(...pts.map(p=>p.x)),maxX=Math.max(...pts.map(p=>p.x)),minY=Math.min(...pts.map(p=>p.y)),maxY=Math.max(...pts.map(p=>p.y));
 const transform={stampId:stamp.id,turn:Math.floor(hash(42,2,seed)*4),mirror:hash(43,2,seed)>.5,width:38+hash(44,2,seed)*10,height:37+hash(45,2,seed)*11,dx:(hash(46,2,seed)-.5)*5+(floor-2)*1.3,dy:(hash(47,2,seed)-.5)*5-(floor-2)*1.1,radius:3.4-.4*(floor-1)+hash(48,2,seed)*.5};
 const points=pts.map(p=>{let x=((p.x-minX)/(maxX-minX)-.5)*transform.width,y=((p.y-minY)/(maxY-minY)-.5)*transform.height;if(transform.mirror)x=-x;for(let n=0;n<transform.turn;n++)[x,y]=[-y,x];return{x:31.5+x+transform.dx,y:31.5+y+transform.dy,sourceX:p.x,sourceY:p.y,degree:p.degree};});
 return {stamp,transform,points};
}
function canBlock(f,i){const ns=adjacent(i).filter(j=>open(f,j)),domain=new Set(around(i,2)),q=ns.slice(0,1),seen=new Set(q);for(let h=0;h<q.length;h++)for(const j of adjacent(q[h]))if(j!==i&&domain.has(j)&&open(f,j)&&!seen.has(j)){seen.add(j);q.push(j);}return ns.every(j=>seen.has(j));}
export function branchGeometry(f,index){const cells=around(index,5);return{branchFloor:cells.filter(i=>open(f,i)&&groundAt(f,i)==='surface-wood-floor').length,mossFloor:cells.filter(i=>open(f,i)&&groundAt(f,i)==='surface-forest-floor').length,shoreFloor:cells.filter(i=>open(f,i)&&groundAt(f,i)==='surface-sand').length,waterCells:cells.filter(i=>waterAt(f,i)).length,rootWalls:cells.filter(i=>f.wallMask[i]&&f.wallBindings[f.wallMaterialMap[i]]?.material==='wall-root').length};}
export function produceBranchWatershed(f,o){
 const {profile,seed,floor}=o;validateBranchSource(profile.source);
 if(f.bounds.width!==64||f.bounds.height!==64||![1,2,3].includes(floor)||o.landMask?.length!==4096||o.semanticMask?.length!==4096)fail('W04 bounded Geography context missing');
 const {stamp,transform,points}=projectedSource(profile.source,seed,floor),p=palette(f),bark=p.ground('surface-wood-floor'),moss=p.ground('surface-forest-floor'),sand=p.ground('surface-sand'),root=p.wall('wall-root'),water=p.wall('surface-deep-water-as-wall'),fern=p.decor('fern'),leaves=p.decor('leaf-litter'),owners=biomeOwners(f,['branch-bark','lake-rim','root-shade']);
 const cells=Array.from({length:4096},(_,i)=>i).filter(i=>writable(f,o,i)),distance=new Float32Array(4096).fill(999),nearest=new Int16Array(4096).fill(-1);
 let sampleVisits=0;
 for(const i of cells)for(const [n,a]of points.entries()){const d=Math.hypot(i%64-a.x,(i>>6)-a.y);sampleVisits++;if(d<distance[i]){distance[i]=d;nearest[i]=n;}}
 // Boughs are the walkable positive source. The remaining formal-land heartwood
 // is blocked. Formal K1/K2/shore ownership remains untouched.
 for(const i of cells){const isBranch=distance[i]<=transform.radius,shade=isBranch&&(distance[i]>transform.radius*.55||field(i%64,i>>6,seed^914,9)>.65),ground=shade?moss:bark;
  paint(f,i,isBranch?ground:moss,0,isBranch&&hash(i,85,seed)<.07?(shade?fern:leaves):0);f.biomeMap[i]=owners[!isBranch||shade?'root-shade':'branch-bark'];}
 let canopyWalls=0;for(const i of cells.filter(i=>distance[i]>transform.radius).sort((a,b)=>distance[b]-distance[a]||a-b))if(canBlock(f,i)){paint(f,i,moss,root,0);canopyWalls++;}
 // Select a basin from genuine branch junctions, favouring surviving formal
 // land. This is a physical source relation, never a hand-authored destination.
 const forks=points.filter(a=>a.degree>=3).map(a=>({a,i:Math.round(a.y)*64+Math.round(a.x)})).filter(({i})=>i>=0&&i<4096&&writable(f,o,i));
 const basin=forks.map(x=>({...x,score:around(x.i,7).filter(i=>writable(f,o,i)).length+hash(x.i,86,seed)*9})).sort((a,b)=>b.score-a.score||a.i-b.i)[0];
 if(!basin)fail('W04 source fork has no formal lake site');
 const basins=[{index:basin.i,sourceX:basin.a.sourceX,sourceY:basin.a.sourceY,radius:2.6+(floor-1)*.35+hash(50,2,seed)*.55,primary:true}];
 // Optional rain pockets occur only at source tips, may be absent or plural.
 for(const a of points.filter(a=>a.degree===1)){const i=Math.round(a.y)*64+Math.round(a.x);if(i<0||i>=4096||!writable(f,o,i)||hash(i,87,seed)>.28||basins.some(b=>Math.hypot(i%64-b.index%64,(i>>6)-(b.index>>6))<12))continue;basins.push({index:i,sourceX:a.sourceX,sourceY:a.sourceY,radius:1.2+hash(i,88,seed),primary:false});if(basins.length>=5)break;}
 const lakeCells=[],shoreCells=[];
 for(const b of basins)for(const i of around(b.index,8)){if(!writable(f,o,i))continue;const dx=i%64-b.index%64,dy=(i>>6)-(b.index>>6),r=Math.hypot(dx,dy*1.12),rim=b.radius+3.2;
  if(r>rim)continue;const wet=r<b.radius&&canBlock(f,i)&&field(i%64,i>>6,seed^517,6)>.15;
  paint(f,i,sand,wet?water:0,!wet&&hash(i,89,seed)<.035?fern:0);f.biomeMap[i]=owners['lake-rim'];if(b.primary)(wet?lakeCells:shoreCells).push(i);}
 // Entry and destination follow the resulting connected terrain. The stair
 // selects an existing distant fork/ribbon approach; no route is carved.
 const comps=[],seen=new Uint8Array(4096);for(let i=0;i<4096;i++)if(open(f,i)&&!seen[i]){const q=[i];seen[i]=1;for(let h=0;h<q.length;h++)for(const j of adjacent(q[h]))if(open(f,j)&&!seen[j]){seen[j]=1;q.push(j);}comps.push(q);}
 comps.sort((a,b)=>b.filter(i=>shoreCells.includes(i)).length-a.filter(i=>shoreCells.includes(i)).length||b.length-a.length||a[0]-b[0]);const component=comps[0],safe=component.filter(i=>writable(f,o,i)&&adjacent(i).every(j=>open(f,j)));
 if(!safe.length)fail('W04 no safe branch approach');
 const probe=distances(f,safe[0]),spawnIndex=safe.slice().sort((a,b)=>probe[b]-probe[a]||a-b)[0],d=distances(f,spawnIndex);
 const destinationIndex=safe.filter(i=>d[i]>=25&&branchGeometry(f,i).branchFloor>=22).sort((a,b)=>d[b]-d[a]||hash(a,90,seed)-hash(b,90,seed))[0];
 const lake=safe.filter(i=>shoreCells.includes(i)&&d[i]>=0&&Math.abs(i%64-destinationIndex%64)+Math.abs((i>>6)-(destinationIndex>>6))>=7&&i!==spawnIndex).map(i=>({i,g:branchGeometry(f,i)})).filter(x=>around(x.i,5).filter(j=>lakeCells.includes(j)).length>=5&&x.g.shoreFloor>=12).sort((a,b)=>b.g.waterCells-a.g.waterCells||b.g.shoreFloor-a.g.shoreFloor||a.i-b.i)[0]?.i;
 if(destinationIndex===undefined||lake===undefined)fail('W04 required branch/lake did not materialize '+JSON.stringify({destinationIndex,lake,components:comps.map(c=>c.length),basins,safe:safe.length}));
 const landmarkIndices={'giant-branch':destinationIndex,'treetop-lake':lake};for(const i of [spawnIndex,...Object.values(landmarkIndices)])f.decorationMap[i]=0;
 f.compatibility={...f.compatibility,worldTreeContent:{schemaVersion:profile.schemaVersion,world:'W04',floor,chapter:profile.chapters[floor-1],spawnIndex,destinationIndex,destinationLandmarkId:profile.destinationLandmarkId,landmarkAsset:profile.landmarkAsset,landmarkIndices,terrainSeal:terrainFingerprint(f),sourceSha256:digest(profile.source),gameplaySeed:seed,transform,basins,lakeCells,shoreCells,canopyWalls,sourceProjection:{points,hash:digest(points),sampleVisits,branchCells:cells.filter(i=>open(f,i)&&distance[i]<=transform.radius&&groundAt(f,i)!=='surface-sand')},rawSource:{pipelineId:'PL28',sourceSeed:stamp.sourceSeed,stampId:stamp.id,outputHash:stamp.raw.outputHash,symbolCount:stamp.raw.data.length,symbols:stamp.raw.data,nodeOrder:stamp.nodeOrder,work:stamp.budgetUsage,converter:profile.source.converter,interpretationHash:stamp.interpretation.outputHash,counts:stamp.interpretation.counts},semantics:'walk the positive PL28 turtle bough ribbons; source forks retain lakes; seed-conditioned physical footprints, moss shoulders and optional tip pockets; no scripted visit order'}};
 return f.compatibility.worldTreeContent;
}
export function verifyBranchWatershed(f,profile,goal,landmarks){
 validateBranchSource(profile.source);const r=f.compatibility?.worldTreeContent;
 if(!r||r.world!=='W04'||r.terrainSeal!==terrainFingerprint(f)||r.sourceSha256!==digest(profile.source)||k1FinalMapSHA(f)!==goal?.finalMapSHA)fail('W04 terrain/source/final map seal differs');
 if(goal.status!=='POSTWRITE_VERIFIED'||goal.spawn.y*64+goal.spawn.x!==r.spawnIndex||goal.target.y*64+goal.target.x!==r.destinationIndex)fail('W04 goal detached from physical branch');
 const {transform,points}=projectedSource(profile.source,r.gameplaySeed,r.floor);
 // Rebuild the exact seed-conditioned placement from the source raster; the
 // audit separately replays the genuine kernels and bounded authoring turtle.
 const source=profile.source.stamps.find(s=>s.id===r.rawSource.stampId);
 if(digest(transform)!==digest(r.transform)||digest(points)!==r.sourceProjection.hash||!source||r.rawSource.symbols!==source.raw.data||r.rawSource.outputHash!==source.raw.outputHash||r.rawSource.sourceSeed!==source.sourceSeed||r.rawSource.interpretationHash!==source.interpretation.outputHash||r.rawSource.nodeOrder.join(',')!=='trunk,twigs'||digest(r.sourceProjection.points)!==r.sourceProjection.hash||r.sourceProjection.sampleVisits>4096*4096)fail('W04 genuine symbol/turtle witness changed');
 if(!Array.isArray(r.lakeCells)||r.lakeCells.length<5||r.lakeCells.some(i=>!waterAt(f,i))||r.shoreCells.filter(i=>open(f,i)&&groundAt(f,i)==='surface-sand').length<20)fail('W04 retained lake water/shore missing');
 for(const i of r.sourceProjection.branchCells)if(!open(f,i)||!['surface-wood-floor','surface-forest-floor'].includes(groundAt(f,i))||!points.some(p=>Math.hypot(i%64-p.x,(i>>6)-p.y)<=transform.radius))fail('W04 walkable branch detached from turtle source');
 const d=distances(f,r.spawnIndex),counts={},biomes=new Map();let waterCells=0,branchCells=0;
 for(let i=0;i<4096;i++){waterCells+=Number(waterAt(f,i));if(open(f,i)){const m=groundAt(f,i);counts[m]=(counts[m]||0)+1;biomes.set(f.biomeMap[i],(biomes.get(f.biomeMap[i])||0)+1);if(m==='surface-wood-floor')branchCells++;}}
 const total=[...biomes.values()].reduce((a,b)=>a+b,0);if(waterCells<5||branchCells<60||biomes.size<3||[...biomes.values()].some(n=>n/total<.03)||!r.basins.some(b=>b.primary&&r.sourceProjection.points.some(p=>p.sourceX===b.sourceX&&p.sourceY===b.sourceY&&p.degree>=3)))fail('W04 physical bough/lake/biome extent missing '+JSON.stringify({waterCells,branchCells,biomes:[...biomes]}));
 const places=profile.places.map(place=>{const i=r.landmarkIndices[place.id],asset=f.objectBindings[f.objectMap[i]]?.asset,g=branchGeometry(f,i),record=landmarks?.landmarks?.find(x=>x.id===place.id);if(!Number.isSafeInteger(i)||!open(f,i)||d[i]<0||asset!==place.asset||!record?.reachable)fail('W04 required physical place missing: '+place.id);if(place.id==='giant-branch'&&g.branchFloor<22||place.id==='treetop-lake'&&(around(i,5).filter(j=>r.lakeCells.includes(j)&&waterAt(f,j)).length<5||g.shoreFloor<12))fail('W04 marker lost actual bough/lake geometry');return{id:place.id,nameJa:place.nameJa,index:i,distance:d[i],asset,geometry:g};});
 return {status:'POSTWRITE_VERIFIED',world:'W04',floor:r.floor,chapter:r.chapter,terrainSeal:r.terrainSeal,sourceSha256:r.sourceSha256,finalMapSha256:goal.finalMapSHA,places,waterCells,retainedWaterCells:r.lakeCells.length,branchCells,grounds:counts,biomeCount:biomes.size,biomeShares:Object.fromEntries([...biomes].map(([id,n])=>[id,n/total])),rawSource:r.rawSource,transform:r.transform,basins:r.basins,sourceProjectionHash:r.sourceProjection.hash,sampleVisits:r.sourceProjection.sampleVisits};
}
