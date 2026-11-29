// FM-19 mechanical QA, actual committed package -> inspector -> resolver -> runtime.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,readdir,stat,mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {inspectYuActionMod3} from '../../../src/mods3/package-loader.js';
import {resolveMod3Set} from '../../../src/mods3/dependency-resolver.js';
import {Mod3Runtime} from '../../../src/mods3/runtime.js';
import {CORE_VISUAL_LIBRARY} from '../../../src/core-visuals/catalog.js';
import {findNearestFloor,reachableCells} from '../../../src/generator.js';
import {storedZip} from '../../../tests/mod3-test-helpers.mjs';
import {derivedCollision} from '../../../tools/fixed-map-200/layout-compiler.mjs';
import {analyzeReview,collisionOverlayPng} from '../../../tools/fixed-map-200/map-qa.mjs';
import {ROOT,ART,OUT,REPORT,build,json} from './build.mjs';
export const sha=b=>createHash('sha256').update(b).digest('hex');
export async function entries(dir,prefix=''){const rows=[];for(const n of(await readdir(path.join(dir,prefix))).sort()){const r=prefix?prefix+'/'+n:n;if((await stat(path.join(dir,r))).isDirectory())rows.push(...await entries(dir,r));else rows.push([r,new Uint8Array(await readFile(path.join(dir,r)))]);}return rows;}
export async function archive(dir,name){const files=await entries(dir),file=storedZip(files,name);return {files,file,bytes:Buffer.from(await file.arrayBuffer())};}
export async function qa(){
 const sources=await build(true);await mkdir(REPORT,{recursive:true});
 const content=await archive(OUT,'fixed-map-200-fm19.yuactionmod'),dependency=await archive(path.join(ROOT,'generated/yu-standard-tiles'),'yu-standard-tiles.yuactionmod');
 const opts={allowLarge:true,deviceSupportsLargeImages:true};
 const dep=await inspectYuActionMod3(dependency.file,opts),pack=await inspectYuActionMod3(content.file);
 const result={gate:'FM-19',baselineCommit:'8c2cbf4ac9faef7cb53a66b8402d04b10ab48c0f',auditedSourceCommit:execFileSync('git',['rev-parse','HEAD'],{cwd:ROOT,encoding:'utf8'}).trim(),sourceState:'File SHA256 identifies exact content, including any uncommitted FM-19 candidate.',captureSourceCommit:null,sourceHashes:{},archive:{method:'STORE (actual conservative archive, not DEFLATE)',contentSha256:sha(content.bytes),contentZipBytes:content.bytes.length,contentExtractedBytes:content.files.reduce((s,[,b])=>s+b.length,0),entryCount:content.files.length},dependencies:[{id:dep.id,version:dep.manifest.version,archiveSha256:sha(dependency.bytes),archiveBytes:dependency.bytes.length,extractedBytes:dependency.files.reduce((s,[,b])=>s+b.length,0),transitiveDependencies:[],mediaProfile:dep.mediaProfile}],maps:[],mechanicalSelfQa:'PENDING',productionCertification:'BLOCKED',android:{physicalDevice:false,measurements:null,reason:'Physical Android device/build is unavailable in this managed Linux environment.'}};
 try{
  assert.equal(pack.mediaProfile,'normal');assert.equal(pack.compiledFixedMaps.size,10);assert.ok([...pack.compiledFixedMaps.values()].every(d=>d.fragment===undefined));
  const resolved=await resolveMod3Set([pack,dep],19),runtime=new Mod3Runtime(),catalog=runtime.load(resolved);
  assert.equal(runtime.fixedTileFragmentCache.size,0);
  for(const source of sources){
   const id=pack.id+':'+source.id,resource=runtime.resource('fixedMap',id);assert.ok(resource,id);
   const cat=(await readFile(path.join(ROOT,'docs/FIXED_MAP_200_CONTENT_CATALOG.md'),'utf8'));assert.ok(cat.includes('**'+source.canonicalId+'** — '+source.name));
   assert.equal(catalog.filter(x=>x.id===id).length,1);assert.equal(runtime.gameplayGenerationCatalog().filter(x=>x.key==='fixed-map:'+id).length,1);
   const {world,accessibleCells}=runtime.createFixedWorld(id,{seed:19,validate:true});assert.equal(world.fixedTile,true);assert.equal(world.mode,'fixed');
   const {width:w,height:h}=resource.space;assert.equal(w,source.terrain[0].length);assert.equal(h,source.terrain.length);assert.ok(w*h<=65536&&w<=512&&h<=512);
   for(const k of ['terrain','floor','wall','object','decoration'])assert.equal(resource.tileMap[k].length,w*h);
   const actualSource=await readFile(path.join(ART,source.canonicalId,'layout.json')),mapBytes=await readFile(path.join(OUT,'maps',source.id+'.json'));assert.ok(mapBytes.length<=2097152);
   result.sourceHashes[path.relative(ROOT,path.join(ART,source.canonicalId,'layout.json'))]=sha(actualSource);result.sourceHashes[path.relative(ROOT,path.join(OUT,'maps',source.id+'.json'))]=sha(mapBytes);
   const collision=derivedCollision(resource),blockedAt=(x,y)=>Boolean(world.collisionAt(x,y)),resolver=runtime.createVisualResourceResolver(),fragment=world.fragment;
   let bindingCount=0;
   for(const kind of ['floor','wall'])for(const [i,b]of resource.tileMap.bindings[kind].entries()){if(!i)continue;assert.equal(b.materialSet,'yu-standard-tiles:standard-materials');const v=resolver.resolveBinding(fragment[kind+'Bindings'][i],{kind});assert.equal(v.source,'atlas');bindingCount++;}
   for(const kind of ['object','decoration'])for(const b of resource.tileMap.bindings[kind].slice(1)){const a=CORE_VISUAL_LIBRARY.asset(b.asset);assert.equal(a.kind,kind);if(kind==='object')assert.equal(b.collision,a.recommendedCollision);bindingCount++;}
   const scene=runtime.resource('visualScene',pack.id+':'+source.scene.id);assert.ok(scene);assert.ok(CORE_VISUAL_LIBRARY.theme(scene.coreStyle.theme));
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;assert.equal(blockedAt(x,y),Boolean(collision.blocked[i]),source.id+' collision '+[x,y]);assert.equal(world.tileAt(x,y).terrainKind,resource.tileMap.terrain[i]===2?'wall':'floor');}
   const review=analyzeReview(w,h,blockedAt,source.review);assert.equal(review.pass,true,json(review.findings));assert.equal(review.components,1);assert.equal(review.unintendedEnclosedCells.length,0);assert.equal(accessibleCells.length,review.largestComponentSize);
   const grid=world.toGrid(world.objectiveBounds),spawn=findNearestFloor(grid,w/2,h/2);assert.equal(reachableCells(grid,spawn).length,accessibleCells.length);
   const gameplay=runtime.createGameplayWorld({kind:'fixed-map',id},{seed:19});assert.equal(gameplay.world.fixedTile,true);assert.ok(String(gameplay.visualScene).endsWith(source.scene.id));assert.ok(runtime.fixedTileFragmentCache.size<=2);
   const bounds=source.review.primaryLandmarkBounds;assert.ok(source.review.anchors.primaryLandmarkAccess.x>=bounds[0]-4&&source.review.anchors.primaryLandmarkAccess.x<=bounds[2]+4);
   const record={canonicalId:source.canonicalId,displayName:source.name,qualifiedRuntimeId:id,dimensions:{width:w,height:h,area:w*h},jsonBytes:mapBytes.length,sourceSha256:sha(actualSource),mapSha256:sha(mapBytes),resolvedBindingCount:bindingCount,spawn,accessibleCells:accessibleCells.length,collisionMismatches:0,terrainMismatches:0,analysis:review,checks:Object.fromEntries(Array.from({length:10},(_,i)=>['M'+String(i+1).padStart(2,'0'),'PASS'])),intent:source.review,visualReview:'PENDING_ACTUAL_GAMEPLAY_CAPTURE',independentReview:'PENDING'};
   const dir=path.join(REPORT,source.id);await mkdir(dir,{recursive:true});await writeFile(path.join(dir,'review.json'),json(record));await writeFile(path.join(dir,'collision-overlay.png'),collisionOverlayPng({width:w,height:h,blockedAt,terrainAt:(x,y)=>world.tileAt(x,y).terrainKind,objectAt:(x,y)=>collision.objectKind[y*w+x],decorationAt:(x,y)=>resource.tileMap.decoration[y*w+x]>0},source.review));result.maps.push(record);
  }
  assert.equal(new Set(sources.map(x=>x.id)).size,10);assert.equal(new Set(sources.map(x=>x.review.sizeTier)).size,2);assert.ok(new Set(sources.flatMap(x=>x.review.spatialStructure)).size>=3);assert.equal(new Set(sources.map(x=>x.review.primaryLandmark)).size,10);assert.equal(new Set(sources.map(x=>x.review.densityClass)).size,3);
  assert.ok(result.archive.contentZipBytes<=25165824&&result.archive.contentExtractedBytes<=33554432);result.archive.firstInstallZipBytes=content.bytes.length+dependency.bytes.length;result.archive.firstInstallExtractedBytes=result.archive.contentExtractedBytes+result.dependencies[0].extractedBytes;result.archive.dependencyReuseIncrementalBytes=content.bytes.length;result.archive.duplicatedDependencyMediaBytes=0;assert.ok(result.archive.firstInstallZipBytes<=268435456&&result.archive.firstInstallExtractedBytes<=536870912);
  result.mechanicalSelfQa='PASS';result.counts={MapCount:10,BrokenReferenceCount:0,UnintendedEntrapmentCount:0,RequiredPrimaryLandmarkCount:10};result.cacheMaximum=2;result.packVariety={sizeTiers:['M','L'],structures:[...new Set(sources.flatMap(x=>x.review.spatialStructure))],densities:['low','medium','high']};
  // Verify missing dependency cannot silently enable a fallback pack.
  await assert.rejects(()=>resolveMod3Set([pack],19),/必須依存/);result.missingDependencyNegativeCheck='PASS';
  for(const [name,bytes]of content.files)result.sourceHashes[path.relative(ROOT,path.join(OUT,name))]=sha(bytes);
  await writeFile(path.join(REPORT,'pack-review.json'),json(result));await writeFile(path.join(REPORT,'fixed-map-200-fm19.yuactionmod'),content.bytes);
  console.log(json({mechanicalSelfQa:result.mechanicalSelfQa,counts:result.counts,archive:result.archive,packVariety:result.packVariety}));
  return {result,sources};
 }finally{for(const p of [pack,dep]){p.assetRegistry.dispose();p.archive.dispose();}}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await qa();
