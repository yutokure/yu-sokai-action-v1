// FM-22 content QA: real ZIP inspector -> dependency resolver -> runtime.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expectedFiles, ROOT, SOURCE, OUTPUT, REPORT, json, listFiles } from './build.mjs';
import { PACK } from './design.mjs';
import { storedZip } from '../../../tests/mod3-test-helpers.mjs';
import { inspectYuActionMod3 } from '../../../src/mods3/package-loader.js';
import { resolveMod3Set } from '../../../src/mods3/dependency-resolver.js';
import { Mod3Runtime } from '../../../src/mods3/runtime.js';
import { CORE_VISUAL_LIBRARY } from '../../../src/core-visuals/catalog.js';
import { FixedWorldMap } from '../../../src/worldgen3/world-map.js';
import { findNearestFloor, reachableCells } from '../../../src/generator.js';
import { derivedCollision } from '../../../tools/fixed-map-200/layout-compiler.mjs';
import { analyzeReview, routeCells, shortestPath } from '../../../tools/fixed-map-200/map-qa.mjs';
export const sha=x=>createHash('sha256').update(x).digest('hex');
export const head=()=>execFileSync('git',['rev-parse','HEAD'],{cwd:ROOT,encoding:'utf8'}).trim();
export async function archive(){
 const entries=await Promise.all((await listFiles(OUTPUT)).map(async f=>[f,new Uint8Array(await readFile(path.join(OUTPUT,f)))]));
 const zip=storedZip(entries,`${PACK}.yuactionmod`),bytes=Buffer.from(await zip.arrayBuffer());
 return {zip,bytes,entries};
}
export async function runQa(){
 const {sources,files,manifest}=expectedFiles();
 assert.deepEqual((await listFiles(OUTPUT)).sort(),[...files.keys()].sort());
 for(const [f,t] of files) assert.equal((await readFile(path.join(OUTPUT,f),'utf8')).replaceAll('\r\n','\n'),t,`stale ${f}`);
 for(const s of sources)assert.equal((await readFile(path.join(SOURCE,s.id,'layout.json'),'utf8')).replaceAll('\r\n','\n'),json(s),`stale ${s.id} layout`);
 const {zip,bytes,entries}=await archive();
 const inspected=await inspectYuActionMod3(zip);
 const resolved=await resolveMod3Set([inspected],22);
 const runtime=new Mod3Runtime(),catalog=runtime.load(resolved);
 assert.equal(inspected.compiledFixedMaps.size,10);
 assert.equal(runtime.fixedTileFragmentCache.size,0,'no eager materialization');
 const resolver=runtime.createVisualResourceResolver(), rows=[],allRefs=new Set();
 try{
  const canonical=await readFile(path.join(ROOT,'docs/FIXED_MAP_200_CONTENT_CATALOG.md'),'utf8');
  for(const s of sources){
   assert.ok(canonical.includes(`**${s.canonicalId}** — ${s.name}`),'canonical name');
   const q=`${PACK}:${s.id}`,definition=runtime.resource('fixedMap',q),{width,height}=definition.space;
   assert.equal(definition.packId,PACK);assert.equal(definition.name,s.name);
   assert.equal(catalog.filter(e=>e.id===q).length,1);
   assert.equal(runtime.gameplayGenerationCatalog().filter(e=>e.key===`fixed-map:${q}`).length,1);
   assert.equal(inspected.compiledFixedMaps.get(q).fragment,undefined);
   assert.equal(manifest.mediaProfile,'normal');assert.ok(width<=512&&height<=512&&width*height<=65536);
   assert.ok(Buffer.byteLength(files.get(`maps/${s.id}.json`))<=2097152);
   for(const kind of ['terrain','floor','wall','object','decoration'])assert.equal(definition.tileMap[kind].length,width*height);
   const started=runtime.createFixedWorld(q,{seed:22,validate:true});
   const {world,accessibleCells}=started;assert.ok(world instanceof FixedWorldMap);assert.equal(world.fixedTile,true);
   const gameplay=runtime.createGameplayWorld({kind:'fixed-map',id:q},{seed:22});
   assert.equal(gameplay.visualScene.split(':').at(-1),s.visualScene);assert.equal(gameplay.audioScene.split(':').at(-1),s.audioScene);
   const scene=runtime.resource('visualScene',`${PACK}:${s.visualScene}`),audio=runtime.resource('audioScene',`${PACK}:${s.audioScene}`);
   assert.equal(scene.coreStyle.decorationDensity,0);assert.deepEqual(audio.ambientLoops,[]);
   const refs=[];
   for(const kind of ['floor','wall','object','decoration']){
    for(const [i,binding] of definition.tileMap.bindings[kind].entries()){
     if(!i){assert.equal(binding,null);continue;}
     const asset=CORE_VISUAL_LIBRARY.asset(binding.asset);assert.equal(asset.kind,kind);refs.push(asset.id);allRefs.add(asset.id);
     const bound=world.fragment[`${kind}Bindings`][i],r=resolver.resolveBinding(bound,{kind});
     assert.equal(r.source,'core',`${asset.id}: actual builtin Core resolver`);
     if(kind==='object')assert.equal(binding.collision,asset.recommendedCollision);
    }
   }
   const derived=derivedCollision(definition),blocked=(x,y)=>world.collisionAt(x,y)!==0;
   const review=analyzeReview(width,height,blocked,s.review);assert.deepEqual(review.findings,[]);
   assert.equal(review.components,1);assert.equal(accessibleCells.length,review.largestComponentSize);
   let collisionMismatches=0,terrainMismatches=0;
   for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const i=y*width+x,t=world.tileAt(x,y);
    if(blocked(x,y)!==!!derived.blocked[i])collisionMismatches++;
    if(t.terrainKind!==(definition.tileMap.terrain[i]===2?'wall':'floor'))terrainMismatches++;
    if(!x||!y||x===width-1||y===height-1)assert.equal(blocked(x,y),true);
   }
   assert.equal(collisionMismatches,0);assert.equal(terrainMismatches,0);
   // Stronger than the shared minWidth check: both lateral neighbours are free.
   let routeWidthCells=0;
   for(const route of s.review.protectedRoutes) for(const cell of routeCells(route.waypoints)){
    const sides=cell.axis==='x'?[[0,-1],[0,1]]:[[-1,0],[1,0]];
    for(const [dx,dy] of sides)assert.equal(blocked(cell.x+dx,cell.y+dy),false,`${s.id} 3-cell route @${cell.x},${cell.y}`);
    routeWidthCells++;
   }
   const grid=world.toGrid(world.objectiveBounds),spawnPosition=findNearestFloor(grid,width/2,height/2),spawn={x:Math.floor(spawnPosition.x),y:Math.floor(spawnPosition.y)};
   assert.equal(reachableCells(grid,spawn).length,accessibleCells.length);
   // The authored entry IS the runtime spawn: the first screen is designed, not assumed.
   for(const [name,[x,y]] of Object.entries(s.review.shots))assert.equal(blocked(x,y),false,`${s.id}: composition shot ${name} must stand on a passable cell`);
   const entry=s.review.anchors.entry;
   assert.deepEqual(spawn,{x:entry.x,y:entry.y},`${s.id}: authored entry must equal the real runtime spawn`);
   assert.deepEqual(s.review.protectedRoutes[0].waypoints[0],[spawn.x,spawn.y],`${s.id}: main route starts at the real spawn`);
   const access=s.review.anchors.primaryLandmarkAccess,toAccess=shortestPath(width,height,blocked,spawn,access);
   assert.ok(toAccess);
   // First-screen geometry: the shipped camera shows 1280x720 at 48px tiles (26.7 x 15 cells) at default zoom.
   const halfX=1280/48/2,halfY=720/48/2,dx=access.x+.5-spawn.x-.5,dy=access.y+.5-spawn.y-.5;
   const firstScreen={viewportCells:[+(halfX*2).toFixed(1),+(halfY*2).toFixed(1)],spawn,landmarkAccess:{x:access.x,y:access.y},euclideanDistance:+Math.hypot(dx,dy).toFixed(1),walkingDistance:toAccess.length-1,accessInsideFirstScreen:Math.abs(dx)<=halfX&&Math.abs(dy)<=halfY};
   // Material mix: no single guidance-lane texture may dominate a map.
   // Counted per binding (asset + palette + state): the same texture in two palettes is two materials.
   const floorCounts=new Map(),laneCells=[];let floorCells=0;
   for(let i=0;i<width*height;i++){if(definition.tileMap.terrain[i]!==1)continue;floorCells++;const b=definition.tileMap.floor[i];floorCounts.set(b,(floorCounts.get(b)||0)+1);}
   const floorMix=[...floorCounts].map(([b,cells])=>{const binding=definition.tileMap.bindings.floor[b];return {asset:binding.asset,state:binding.appearance?.state||'normal',cells,share:+(cells/floorCells).toFixed(3)};}).sort((a,b)=>b.cells-a.cells);
   const gravityLaneShare=floorMix.filter(f=>f.asset==='core:floor-gravity-lane').reduce((n,f)=>n+f.cells,0)/floorCells;
   assert.ok(gravityLaneShare<=0.05,`${s.id}: gravity-lane share ${gravityLaneShare}`);
   assert.ok(floorMix[0].share<=0.7,`${s.id}: one floor material covers ${floorMix[0].share}`);
   assert.ok(runtime.fixedTileFragmentCache.size<=2);
   const resourceBytes=await readFile(path.join(OUTPUT,`maps/${s.id}.json`));
   rows.push({canonicalId:s.canonicalId,displayName:s.name,qualifiedId:q,dimensions:{width,height,area:width*height},jsonBytes:resourceBytes.length,sourceSha256:sha(await readFile(path.join(SOURCE,s.id,'layout.json'))),mapSha256:sha(resourceBytes),sourceCommit:head(),checks:Object.fromEntries(Array.from({length:10},(_,i)=>[`M${String(i+1).padStart(2,'0')}`,i===9?'RUNTIME_COLLISION_PASS_VISUAL_REVIEW_SEPARATE':'PASS'])),resolvedBuiltinCoreAssets:refs,spawn,entryEqualsRuntimeSpawn:true,firstScreen,floorMix,gravityLaneShare:+gravityLaneShare.toFixed(3),collisionMismatches,terrainMismatches,protectedRouteWidth:3,routeWidthCells,review});
   console.log(`${s.canonicalId}: M01–M09 PASS; M10 collision=${collisionMismatches}, terrain=${terrainMismatches}; ${accessibleCells.length} connected cells`);
  }
  assert.equal(new Set(rows.map(r=>r.qualifiedId)).size,10);assert.equal(new Set(sources.map(s=>s.review.sizeTier)).size,3);
  assert.ok(new Set(sources.flatMap(s=>s.review.spatialStructure)).size>=3);
  assert.equal(new Set(sources.map(s=>s.review.primaryLandmark.type)).size,10);
  assert.equal(new Set(sources.map(s=>s.review.densityClass)).size,3);
  assert.equal(new Set(rows.map(r=>r.mapSha256)).size,10);
  const extracted=entries.reduce((n,[,v])=>n+v.length,0);
  assert.ok(bytes.length<=25165824&&extracted<=33554432);
  const fingerprints=Object.fromEntries(await Promise.all(entries.map(async([f,b])=>[f,{bytes:b.length,sha256:sha(b)}])));
  const summary={gate:'FM-22',status:'MECHANICAL_SELF_QA_PASS',sourceCommit:head(),mapCount:10,brokenReferenceCount:0,unintendedEntrapmentCount:0,requiredPrimaryLandmarkCount:10,profile:'normal',archive:{file:`${PACK}.yuactionmod`,compression:'ZIP stored (method 0), actual deliverable bytes',bytes:bytes.length,extractedBytes:extracted,entries:entries.length,sha256:sha(bytes),firstInstallZipBytes:bytes.length,firstInstallExtractedBytes:extracted,dependencyReuseIncrementalBytes:bytes.length,duplicatedDependencyMediaBytes:0,thresholdCommit:'6852d8be6c66c7a4af77969de87a0f35d9d85e25',contentZipBudget:25165824,contentExtractedBudget:33554432},dependencies:{externalPackages:[],transitiveClosure:[],archiveHashes:[],builtinCoreAssets:[...allRefs].sort(),builtinCoreCatalogSha256:sha(await readFile(path.join(ROOT,'src/core-visuals/catalog.generated.js'))),note:'Core is bundled application content; no external atlas/material asset or media is embedded.'},fingerprints,cache:{eagerFragments:0,maxObservedLimit:2},variety:{sizeTiers:[...new Set(sources.map(s=>s.review.sizeTier))],spatialStructures:[...new Set(sources.flatMap(s=>s.review.spatialStructure))],landmarkTypes:sources.map(s=>s.review.primaryLandmark.type),densityClasses:[...new Set(sources.map(s=>s.review.densityClass))]},maps:rows,certification:{productionUnlock:false,physicalAndroid:null,desktopHardware:null,independentReview:'PENDING',upstreamBlocker:'FM-07 production certification is BLOCKED at baseline. No waiver inferred.'}};
  await mkdir(REPORT,{recursive:true});await writeFile(path.join(REPORT,`${PACK}.yuactionmod`),bytes);
  await writeFile(path.join(REPORT,'mechanical-qa.json'),json(summary));
  return summary;
 }finally{inspected.assetRegistry.dispose();inspected.archive.dispose();}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await runQa();
