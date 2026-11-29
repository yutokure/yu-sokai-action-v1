import {produceDeadSeed,verifyDeadSeed} from './mme-dead-seed.js';
// T02 opt-in content contract. DLA is sealed build-time data; no heavy kernel
// or global RNG runs in the Gameplay path. Every required place is read back
// from physical FinalMap channels after landmark placement.
import { produceRootAquifer, verifyRootAquifer } from './mme-root-aquifer.js';
import { produceSapHollow, verifySapHollow } from './mme-sap-hollow.js';
import { produceBranchWatershed, verifyBranchWatershed, validateBranchSource } from './mme-branch-watershed.js';
import { produceCrownCloud, verifyCrownCloud } from './mme-crown-cloud.js';
import { CORE_VISUAL_LIBRARY } from '../core-visuals/catalog.js';
import { mmeSha256Hex, canonicalMMESerialize } from './mme-contract.js';
import { palette, paint, hash, field, writable, open, selectJourney, biomeOwners, distances, terrainFingerprint } from './mme-nature-fields.js';

export const WORLD_TREE_SCHEMA = 't02-world-tree-content-v1';
const fail = message => { const e = new Error(message); e.code='E_WORLD_TREE_CONTENT'; throw e; };
const exact = (p, keys) => p && typeof p==='object' && !Array.isArray(p) && Object.keys(p).length===keys.length && keys.every(k=>Object.hasOwn(p,k));
export function validateWorldTreeContent(p,id=null) {
  if (!exact(p,['schemaVersion','world','chapters','destinationLandmarkId','landmarkAsset','places','source'])
    || p.schemaVersion!==WORLD_TREE_SCHEMA || !['W01','W02','W03','W04','W05','W06'].includes(p.world)
    || !Array.isArray(p.chapters)||p.chapters.length!==3||p.chapters.some(x=>typeof x!=='string'||!x||x.length>80)
    || id && id!==`mme-02-${p.world.slice(1)}`) fail('invalid T02 World identity/chapters');
  if(p.world==='W06'){
    if(!Array.isArray(p.places)||p.places.length!==3||p.places.map(x=>x.id+':'+x.nameJa).join(',')!=='dead-layer:枯死層,seed-sanctuary:種子聖域,sacred-core:神聖中枢')fail('W06 requires its three formal physical places');
    for(const row of p.places)if(!exact(row,['id','nameJa','asset'])||CORE_VISUAL_LIBRARY.asset(row.asset).kind!=='object')fail('invalid seed place');
    if(p.destinationLandmarkId!=='sacred-core'||p.landmarkAsset!==p.places[2].asset)fail('seed core destination differs');
    const s=p.source;
    if(!exact(s,['pipelineId','file','fileSha256','bindingId','resourceRef','projectionRevision'])||s.projectionRevision!=='pl47-dead-seed-v1'||s.pipelineId!=='PL47'||s.file!=='authoring/mme/pipelines/pipeline-library.v1.json'||s.fileSha256!=='a53146167f22e43f02cbaec630f5a0c6d9314f10cb944473a8bd1231817bfc4c'||s.bindingId!=='w06-seed-veins'||s.resourceRef!=='mega-mega-expansion-t02:pl47-seed-veins')fail('W06 requires its genuine PL47 typed tree source');
    return p;
  }
  if(p.world==='W05'){
    if(!Array.isArray(p.places)||p.places.length!==3||p.places.map(x=>x.id+':'+x.nameJa).join(',')!=='flower-crown:花冠層,spore-layer:胞子層,cloud-crown:雲上樹冠')fail('W05 requires its three formal physical places');
    for(const row of p.places)if(!exact(row,['id','nameJa','asset'])||CORE_VISUAL_LIBRARY.asset(row.asset).kind!=='object')fail('invalid crown place');
    if(p.destinationLandmarkId!=='cloud-crown'||p.landmarkAsset!==p.places[2].asset)fail('crown destination differs');
    const s=p.source;
    if(!exact(s,['pipelineId','file','fileSha256','bindingId','resourceRef','projectionRevision'])||s.projectionRevision!=='pl14-crown-pads-v1'||s.pipelineId!=='PL14'||s.file!=='authoring/mme/pipelines/pipeline-library.v1.json'||s.fileSha256!=='a53146167f22e43f02cbaec630f5a0c6d9314f10cb944473a8bd1231817bfc4c'||s.bindingId!=='w05-crown-network'||s.resourceRef!=='mega-mega-expansion-t02:pl14-crown-network')fail('W05 requires its genuine PL14 typed network source');
    return p;
  }
  if(p.world==='W04'){
    if(!Array.isArray(p.places)||p.places.length!==2||p.places.map(x=>x.id+':'+x.nameJa).join(',')!=='giant-branch:巨大枝回廊,treetop-lake:樹上湖')fail('W04 requires its two formal physical places');
    for(const row of p.places)if(!exact(row,['id','nameJa','asset'])||CORE_VISUAL_LIBRARY.asset(row.asset).kind!=='object')fail('invalid branch place');
    if(p.destinationLandmarkId!=='giant-branch'||p.landmarkAsset!==p.places[0].asset)fail('branch destination differs');
    validateBranchSource(p.source);return p;
  }
  if(p.world==='W03'){
    if(!Array.isArray(p.places)||p.places.length!==3||p.places.map(x=>x.id+':'+x.nameJa).join(',')!=='sap-cave:樹液洞,trunk-interior:巨大幹内部,hollow-city:樹洞都市')fail('W03 requires its three formal physical places');
    for(const row of p.places)if(!exact(row,['id','nameJa','asset'])||CORE_VISUAL_LIBRARY.asset(row.asset).kind!=='object')fail('invalid hollow place');
    if(p.destinationLandmarkId!==p.places[1].id||p.landmarkAsset!==p.places[1].asset)fail('hollow destination must bind its inner trunk place');
    const s=p.source;
    if(!exact(s,['pipelineId','file','fileSha256','bindingId','resourceRef','roomSidecarRevision'])||s.roomSidecarRevision!=='pl13-physical-rooms-v1'||s.pipelineId!=='PL13'||s.file!=='authoring/mme/pipelines/pipeline-library.v1.json'||!/^([a-f0-9]{64})$/.test(s.fileSha256)||s.bindingId!=='w03-packed-chambers'||s.resourceRef!=='mega-mega-expansion-t02:pl13-sap-city')fail('W03 requires its genuine PL13 typed room/corridor source');
    return p;
  }
  if(p.world==='W02'){
    if(!Array.isArray(p.places)||p.places.length!==3||p.places.map(x=>x.id+':'+x.nameJa).join(',')!=='underground-root:地下根界,mycelial-layer:菌糸層,underground-water:地下水脈')fail('W02 requires its three formal physical places');
    for(const row of p.places)if(!exact(row,['id','nameJa','asset'])||CORE_VISUAL_LIBRARY.asset(row.asset).kind!=='object')fail('invalid aquifer place');
    if(p.destinationLandmarkId!==p.places[0].id||p.landmarkAsset!==p.places[0].asset)fail('aquifer destination must bind its root place');
    const s=p.source;
    if(!exact(s,['pipelineId','file','fileSha256','bindingId','resourceRef','budgetRevision'])||s.budgetRevision!=='pl07-w02-bounded-v1'||s.pipelineId!=='PL07'||s.file!=='authoring/mme/pipelines/pipeline-library.v1.json'||!/^([a-f0-9]{64})$/.test(s.fileSha256)||s.bindingId!=='w02-cave-network'||s.resourceRef!=='mega-mega-expansion-t02:pl07-root-aquifer')fail('W02 requires its genuine PL07 typed source');
    return p;
  }
  if(!Array.isArray(p.places)||p.places.length!==3||p.places.map(x=>x.id).join(',')!=='tree-surround,root-plain,root-maze')fail('W01 requires its three named places');
  for(const row of p.places)if(!exact(row,['id','nameJa','asset'])||!row.nameJa||CORE_VISUAL_LIBRARY.asset(row.asset).kind!=='object')fail('invalid T02 physical place asset');
  if(p.destinationLandmarkId!==p.places[0].id||p.landmarkAsset!==p.places[0].asset)fail('destination must bind the trunk place');
  const s=p.source;
  if(!exact(s,['pipelineId','file','fileSha256','stamps'])||s.pipelineId!=='PL20'||s.file!=='authoring/mme/pipelines/stamps/pl20.stamps.json'||!/^[a-f0-9]{64}$/.test(s.fileSha256)||!Array.isArray(s.stamps)||s.stamps.length!==2)fail('sealed PL20 source required');
  for(const r of s.stamps)if(!exact(r,['id','width','height','outputHash','rows'])||r.width<8||r.width>64||r.height<8||r.height>64
    ||!Array.isArray(r.rows)||r.rows.length!==r.height||r.rows.some(x=>typeof x!=='string'||x.length!==r.width||!/^[01]+$/.test(x))||!/^[a-f0-9]{64}$/.test(r.outputHash))fail('invalid bounded DLA raster');
  return p;
}

const neighbors=(i,r=1)=>{const a=[];for(let y=Math.max(0,(i>>6)-r);y<=Math.min(63,(i>>6)+r);y++)for(let x=Math.max(0,(i%64)-r);x<=Math.min(63,(i%64)+r);x++)a.push(y*64+x);return a;};
const rootAt=(f,i)=>f.wallMask[i]&&f.wallBindings[f.wallMaterialMap[i]]?.material==='wall-root';
const trunkDistance=(i,c)=>Math.hypot(i%64-c.x,(i>>6)-c.y);
export function rootMazeGeometry(f,index) {
  let turns=0,junctions=0,rootWalls=0,walkable=0;
  for(const i of neighbors(index,5)){
    rootWalls+=Number(rootAt(f,i));if(!open(f,i))continue;walkable++;
    const dirs=[[-1,0],[1,0],[0,-1],[0,1]].filter(([x,y])=>i%64+x>=0&&i%64+x<64&&(i>>6)+y>=0&&(i>>6)+y<64&&open(f,i+x+y*64));
    if(dirs.length===2&&dirs[0][0]!==dirs[1][0]&&dirs[0][1]!==dirs[1][1])turns++;
    if(dirs.length===3&&neighbors(i).some(j=>rootAt(f,j)))junctions++;
  }
  return {turns,junctions,rootWalls,walkable};
}
function motif(stamp) {
  const points=[];for(let y=0;y<stamp.height;y++)for(let x=0;x<stamp.width;x++)if(stamp.rows[y][x]==='1')points.push([x,y]);
  const xs=points.map(x=>x[0]),ys=points.map(x=>x[1]);
  return {stamp,minX:Math.min(...xs),minY:Math.min(...ys),w:Math.max(...xs)-Math.min(...xs)+1,h:Math.max(...ys)-Math.min(...ys)+1};
}
export function produceWorldTreeContent(f,o) {
  validateWorldTreeContent(o.profile);
  if(o.profile.world==='W06')return produceDeadSeed(f,o);
  if(o.profile.world==='W05')return produceCrownCloud(f,o);
  if(o.profile.world==='W04')return produceBranchWatershed(f,o);
  if(o.profile.world==='W03')return produceSapHollow(f,o);
  if(o.profile.world==='W02')return produceRootAquifer(f,o);
  if(f.bounds.width!==64||f.bounds.height!==64||o.landMask?.length!==4096||o.semanticMask?.length!==4096||![1,2,3].includes(o.floor))fail('bounded tree Geography context required');
  const s=o.seed, floor=o.floor,p=palette(f),root=p.wall('wall-root'),grass=p.ground('surface-grass'),bark=p.ground('surface-dirt'),shade=p.ground('surface-forest-floor');
  const decors=['fern','leaf-litter','small-mushroom','pebble-cluster','clover-patch'].map(p.decor);
  const owners=biomeOwners(f,['root-grass','root-bark','root-shade']);
  // Move the buttress within available formal land. It remains a single tree,
  // while motif count, scale, shear and rotation change the surrounding roots.
  const target={x:22+hash(11,3,s)*20,y:22+hash(12,3,s)*20};
  const core=Array.from({length:4096},(_,i)=>i).filter(i=>writable(f,o,i)).sort((a,b)=>trunkDistance(a,target)-trunkDistance(b,target))[0];
  if(core===undefined)fail('no formal land for the tree');
  const center={x:core%64,y:core>>6},radius=3.8+hash(13,3,s)*2.4+(floor-1)*.65;
  const roots=Array.from({length:1+Math.floor(hash(14,3,s)*3)},(_,n)=>{
    const m=motif(o.profile.source.stamps[Math.floor(hash(n,17,s)*2)]),angle=hash(n,18,s)*Math.PI*2;
    return {m,angle,c:Math.cos(angle),sn:Math.sin(angle),x:center.x+(hash(n,19,s)-.5)*13,y:center.y+(hash(n,20,s)-.5)*13,
      width:28+hash(n,21,s)*22+(floor-1)*2,height:24+hash(n,22,s)*22+(floor-1)*3,shear:(hash(n,23,s)-.5)*.6};
  });
  const body=new Uint8Array(4096),trunk=new Uint8Array(4096);
  for(let i=0;i<4096;i++) {
    const x=i%64,y=i>>6;
    trunk[i]=Number(Math.hypot(x-center.x,(y-center.y)*1.15)<radius);
    body[i]=trunk[i];
    for(const a of roots){const dx=x-a.x,dy=y-a.y,u=(dx*a.c+dy*a.sn)/a.width+.5,v=(-dx*a.sn+dy*a.c)/a.height+.5;
      const sx=Math.floor(a.m.minX+(u+a.shear*(v-.5))*a.m.w),sy=Math.floor(a.m.minY+v*a.m.h);
      if(sx>=0&&sy>=0&&sy<a.m.stamp.height&&sx<a.m.stamp.width&&a.m.stamp.rows[sy][sx]==='1')body[i]=1;
    }
  }
  let rootCells=0;const wallCandidates=[];
  for(let i=0;i<4096;i++) {
    if(!writable(f,o,i))continue;
    const x=i%64,y=i>>6,near=neighbors(i,2).some(j=>body[j]);
    const shadeField=field(x,y,s^881,12),dark=near&&shadeField>.43-(floor-1)*.08;
    // The outer shoulder of a root is walkable bark. Only its eroded core
    // blocks movement: thick roots have broad flanks, thin DLA tips become
    // paths. This preserves a root landscape without choking narrow arms.
    const solid=body[i]&&[i-1,i+1,i-64,i+64].every(j=>j>=0&&j<4096&&body[j]);
    const ground=body[i]?bark:dark?shade:grass,wall=solid?root:0;
    const d=!wall&&hash(x,y,s^111)<(dark?.22:.065)?decors[dark?hash(x,y,s^112)<.5?0:2:hash(x,y,s^113)<.4?3:4]:0;
    paint(f,i,ground,0,d);f.biomeMap[i]=owners[body[i]?'root-bark':dark?'root-shade':'root-grass'];if(solid)wallCandidates.push(i);
  }
  // Connectivity-preserving root growth: accept a blocking core cell only
  // while its open cardinal neighbours still join within a 5x5 neighbourhood.
  // This sufficient local test preserves existing land components and leaves
  // organic apertures where roots would otherwise seal a coastal neck. No
  // endpoint, route or traversal order is involved in this growth rule.
  for(const i of wallCandidates.sort((a,b)=>hash(a,197,s)-hash(b,197,s))){
    const adjacent=[i-1,i+1,i-64,i+64].filter(j=>j>=0&&j<4096&&open(f,j));
    const domain=new Set(neighbors(i,2)),seen=new Set(),q=adjacent.length?[adjacent[0]]:[];
    if(q.length)seen.add(q[0]);
    for(let h=0;h<q.length;h++)for(const j of [q[h]-1,q[h]+1,q[h]-64,q[h]+64])if(j!==i&&domain.has(j)&&open(f,j)&&!seen.has(j)){seen.add(j);q.push(j);}
    if(adjacent.every(j=>seen.has(j))){paint(f,i,bark,root,0);rootCells++;}
  }
  // A route is selected from the generated terrain, never carved as a script.
  const initial=selectJourney(f,o,i=>-trunkDistance(i,center)/25,0);
  // A diameter sweep avoids placing the entry in the middle of a long root
  // cleft. This changes endpoint selection, not the generated collision map.
  const probe=distances(f,initial.spawnIndex);
  const safe=Array.from({length:4096},(_,i)=>i).filter(i=>writable(f,o,i)&&probe[i]>=0&&[i-1,i+1,i-64,i+64].every(j=>j>=0&&j<4096&&open(f,j)));
  const spawnIndex=safe.slice().sort((a,b)=>probe[b]-probe[a]||a-b)[0],d=distances(f,spawnIndex);
  const destinationIndex=safe.filter(i=>d[i]>=24).sort((a,b)=>trunkDistance(a,center)-trunkDistance(b,center)||hash(a,93,s)-hash(b,93,s))[0];
  if(destinationIndex===undefined)fail('root terrain has no distant reachable trunk approach');
  const ends={spawnIndex,destinationIndex};
  const candidates=Array.from({length:4096},(_,i)=>i).filter(i=>writable(f,o,i)&&open(f,i)&&d[i]>=0&&neighbors(i).filter(j=>open(f,j)).length>=5);
  const choose=(score,excluded)=>candidates.filter(i=>!excluded.has(i)&&[...excluded].every(j=>Math.abs(i%64-j%64)+Math.abs((i>>6)-(j>>6))>=7)).map(i=>({i,score:score(i)})).sort((a,b)=>b.score-a.score||a.i-b.i)[0]?.i;
  const rootNear=i=>neighbors(i,4).filter(j=>rootAt(f,j)).length;
  // Primary approach to the buttress. Minimum distance was checked by the
  // zero-write existing goal contract as well as selectJourney.
  const primary=ends.destinationIndex,used=new Set([primary,ends.spawnIndex]);
  const plain=choose(i=>neighbors(i,3).filter(j=>open(f,j)&&f.floorMaterialMap[j]===grass).length+Math.min(d[i],25)*.1,used);used.add(plain);
  const maze=choose(i=>{const g=rootMazeGeometry(f,i);return rootNear(i)+g.turns*4+g.junctions*.5+Math.min(d[i],25)*.1-Math.max(0,radius+7-trunkDistance(i,center))*8;},used);
  if([primary,plain,maze].some(i=>i===undefined)||rootNear(maze)<5||rootCells<70)fail('root body/maze did not materialize');
  const places={'tree-surround':primary,'root-plain':plain,'root-maze':maze};
  f.compatibility={...f.compatibility,worldTreeContent:{schemaVersion:WORLD_TREE_SCHEMA,world:o.profile.world,floor,
    chapter:o.profile.chapters[floor-1],...ends,landmarkIndices:places,destinationLandmarkId:o.profile.destinationLandmarkId,landmarkAsset:o.profile.landmarkAsset,
    terrainSeal:terrainFingerprint(f),sourceSha256:mmeSha256Hex(canonicalMMESerialize(o.profile.source)),center,radius,rootCells,
    roots:roots.map(a=>({stampId:a.m.stamp.id,angle:a.angle,x:a.x,y:a.y,width:a.width,height:a.height,shear:a.shear})),
    semantics:'one tree; seed-conditioned DLA root bodies, connected approaches, root plain and root maze'}};
  for(const i of Object.values(places))f.decorationMap[i]=0;
  f.decorationMap[ends.spawnIndex]=0;
  return f.compatibility.worldTreeContent;
}

export function verifyWorldTreeContent(f,profile,goal,landmarks) {
  if(profile.world==='W06')return verifyDeadSeed(f,profile,goal,landmarks);
  if(profile.world==='W05')return verifyCrownCloud(f,profile,goal,landmarks);
  if(profile.world==='W04')return verifyBranchWatershed(f,profile,goal,landmarks);
  if(profile.world==='W03')return verifySapHollow(f,profile,goal,landmarks);
  validateWorldTreeContent(profile);
  if(profile.world==='W02')return verifyRootAquifer(f,profile,goal,landmarks);
  const r=f.compatibility?.worldTreeContent;
  if(!r||r.world!==profile.world||r.terrainSeal!==terrainFingerprint(f)||r.sourceSha256!==mmeSha256Hex(canonicalMMESerialize(profile.source)))fail('tree terrain/source seal differs from final channels');
  if(goal?.status!=='POSTWRITE_VERIFIED'||goal.spawn.y*64+goal.spawn.x!==r.spawnIndex||goal.target.y*64+goal.target.x!==r.destinationIndex)fail('tree objective is detached from FinalMap');
  const d=distances(f,r.spawnIndex),counts={},biomes=new Map();let roots=0;
  for(let i=0;i<4096;i++){roots+=Number(rootAt(f,i));if(open(f,i)){const m=f.floorBindings[f.floorMaterialMap[i]]?.material;counts[m]=(counts[m]||0)+1;biomes.set(f.biomeMap[i],(biomes.get(f.biomeMap[i])||0)+1);}}
  const total=[...biomes.values()].reduce((a,b)=>a+b,0);
  if(roots<70||(counts['surface-grass']||0)<70||(counts['surface-forest-floor']||0)<20||biomes.size<3||[...biomes.values()].some(n=>n/total<.03))fail('physical tree/plain/shade or biome extent missing');
  const places=profile.places.map(place=>{
    const i=r.landmarkIndices[place.id],a=f.objectBindings[f.objectMap[i]],record=landmarks?.landmarks?.find(x=>x.id===place.id);
    if(!Number.isSafeInteger(i)||!open(f,i)||d[i]<0||a?.asset!==place.asset||!record?.reachable)fail('required tree place missing/unreachable: '+place.id);
    const rootsNearby=neighbors(i,4).filter(j=>rootAt(f,j)).length;
    const geometry=rootMazeGeometry(f,i);
    if(place.id==='root-maze'&&(rootsNearby<5||geometry.turns<1||geometry.junctions<2))fail('maze marker lost physical root turns/junctions');
    if(place.id==='tree-surround'&&rootsNearby<5)fail('trunk marker lost its physical buttress');
    if(place.id==='root-plain'&&neighbors(i,3).filter(j=>open(f,j)&&f.floorBindings[f.floorMaterialMap[j]]?.material==='surface-grass').length<15)fail('plain marker has no physical meadow');
    return {id:place.id,nameJa:place.nameJa,index:i,distance:d[i],rootsNearby,geometry,asset:a.asset};
  });
  return {status:'POSTWRITE_VERIFIED',world:r.world,floor:r.floor,chapter:r.chapter,terrainSeal:r.terrainSeal,rootCells:roots,
    grounds:counts,biomeCount:biomes.size,biomeShares:Object.fromEntries([...biomes].map(([id,n])=>[id,n/total])),places,rootMotifs:r.roots,finalMapSha256:goal.finalMapSHA,sourceSha256:r.sourceSha256};
}
