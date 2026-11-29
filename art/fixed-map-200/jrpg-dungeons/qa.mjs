import assert from 'node:assert/strict';
import {readFile,readdir,stat,mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {PNG} from 'pngjs';
import {storedZip} from '../../../tests/mod3-test-helpers.mjs';
import {inspectYuActionMod3} from '../../../src/mods3/package-loader.js';
import {resolveMod3Set} from '../../../src/mods3/dependency-resolver.js';
import {Mod3Runtime} from '../../../src/mods3/runtime.js';
import {CORE_VISUAL_LIBRARY} from '../../../src/core-visuals/catalog.js';
import {findNearestFloor,reachableCells} from '../../../src/generator.js';
import {derivedCollision} from '../../../tools/fixed-map-200/layout-compiler.mjs';
import {analyzeReview,collisionOverlayPng} from '../../../tools/fixed-map-200/map-qa.mjs';
import {build,ROOT,SOURCE,OUTPUT,REPORT,json} from './build.mjs';
import {PACK} from './design.mjs';
export const sha=b=>createHash('sha256').update(b).digest('hex');
export const head=()=>execFileSync('git',['rev-parse','HEAD'],{cwd:ROOT,encoding:'utf8'}).trim();
export async function list(dir,rel=''){const out=[];for(const n of (await readdir(path.join(dir,rel))).sort()){const f=rel?`${rel}/${n}`:n;if((await stat(path.join(dir,f))).isDirectory())out.push(...await list(dir,f));else out.push(f);}return out;}
export async function archive(relative){const dir=path.join(ROOT,relative);const entries=await Promise.all((await list(dir)).map(async f=>[f,new Uint8Array(await readFile(path.join(dir,f)))]));const file=storedZip(entries,`${path.basename(dir)}.yuactionmod`);return {file,bytes:Buffer.from(await file.arrayBuffer()),extractedBytes:entries.reduce((s,[,b])=>s+b.length,0)};}
export const DEP_DIRS=['generated/yu-standard-tiles','generated/fantasy-realms/fantasy-realms-core','generated/fantasy-realms/fantasy-shadow'];
export async function packages(){const dirs=[...DEP_DIRS,OUTPUT],out=[];for(const dir of dirs){const a=await archive(dir);out.push({directory:dir,...a,sha256:sha(a.bytes)});}return out;}
export async function run(){
 const sources=await build(true);assert.equal(sources.length,10);const pkg=await packages();const oldDoc=globalThis.document,oldBitmap=globalThis.createImageBitmap;
 globalThis.createImageBitmap=async blob=>{const p=PNG.sync.read(Buffer.from(await blob.arrayBuffer()));return {...p,close(){}};};globalThis.document={createElement(){const ctx={drawImage(b){this.b=b;},getImageData(){return{data:this.b.data};}};return{getContext(){return ctx;}};}};
 const inspected=[];let runtime;
 try{
  for(const p of pkg)inspected.push(await inspectYuActionMod3(p.file,{allowLarge:true,deviceSupportsLargeImages:true}));
  const resolved=await resolveMod3Set(inspected,12);runtime=new Mod3Runtime();runtime.load(resolved);
  const catalog=runtime.gameplayGenerationCatalog();const maps=[];
  for(const s of sources){
   const q=`${PACK}:${s.id}`,def=runtime.resource('fixedMap',q);assert.ok(def);assert.equal(catalog.filter(r=>r.id===q).length,1);
   const started=runtime.createFixedWorld(q,{seed:12,validate:true}),{world}=started;assert.equal(world.fixedTile,true);
   const {width:w,height:h}=def.space;const d=derivedCollision(def);let cm=0,tm=0;
   for(const k of ['terrain','floor','wall','object','decoration'])assert.equal(def.tileMap[k].length,w*h);
   const refs=[];const resolver=runtime.createVisualResourceResolver();
   for(const kind of ['floor','wall'])for(const [index,b] of def.tileMap.bindings[kind].entries())if(index){const r=resolver.resolveBinding(world.fragment[`${kind}Bindings`][index],{kind});assert.equal(r.source,'atlas');refs.push({kind,index,materialSet:b.materialSet,material:b.material,source:r.source});}
   for(const kind of ['object','decoration'])for(const b of def.tileMap.bindings[kind].slice(1)){assert.equal(CORE_VISUAL_LIBRARY.asset(b.asset).kind,kind);refs.push({kind,asset:b.asset});}
   assert.ok(runtime.resource('visualScene',`${PACK}:${s.visualScene}`));assert.ok(runtime.resource('audioScene',s.audioScene));
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){const n=y*w+x;if(Boolean(world.collisionAt(x,y))!==Boolean(d.blocked[n]))cm++;if(world.tileAt(x,y).terrainKind!==(def.tileMap.terrain[n]===2?'wall':'floor'))tm++;}assert.equal(cm,0);assert.equal(tm,0);
   const analysis=analyzeReview(w,h,(x,y)=>Boolean(world.collisionAt(x,y)),s.review);assert.deepEqual(analysis.findings,[]);assert.equal(analysis.components,1);
   const grid=world.toGrid(world.objectiveBounds),spawn=findNearestFloor(grid,w/2,h/2);assert.equal(reachableCells(grid,spawn).length,analysis.largestComponentSize);
   const gameplay=runtime.createGameplayWorld({kind:'fixed-map',id:q},{seed:12});assert.equal(gameplay.world.fixedTile,true);
   const f=await readFile(path.join(ROOT,OUTPUT,'maps',`${s.id}.json`));assert.ok(f.length<=2*1024*1024);
   const directory=path.join(ROOT,REPORT,s.id);await mkdir(directory,{recursive:true});
   await writeFile(path.join(directory,'collision-overlay.png'),collisionOverlayPng({width:w,height:h,blockedAt:(x,y)=>Boolean(world.collisionAt(x,y)),terrainAt:(x,y)=>world.tileAt(x,y).terrainKind,objectAt:(x,y)=>d.objectKind[y*w+x],decorationAt:(x,y)=>def.tileMap.decoration[y*w+x]>0},s.review));
   const sourceBytes=await readFile(path.join(ROOT,SOURCE,`${s.id}.layout.json`));
   const row={canonicalId:s.canonicalId,name:s.name,qualifiedId:q,width:w,height:h,sizeTier:s.review.sizeTier,structure:s.review.spatialStructure,density:s.review.densityClass,landmark:s.review.primaryLandmark,mapBytes:f.length,mapSha256:sha(f),sourceSha256:sha(sourceBytes),spawn,collisionMismatches:cm,terrainMismatches:tm,analysis,references:refs,mechanicalM01toM10:'PASS (visual half of M10 additionally requires browser inspection)'};
   await writeFile(path.join(directory,'mechanical.json'),json(row));maps.push(row);console.log(`${q}: M01-M10 arithmetic PASS; runtime spawn ${spawn.x},${spawn.y}`);
  }
  assert.equal(new Set(maps.map(m=>m.qualifiedId)).size,10);assert.ok(new Set(maps.map(m=>m.sizeTier)).size>=2);assert.ok(new Set(maps.map(m=>m.structure)).size>=3);
  const own=pkg.at(-1);await writeFile(path.join(ROOT,REPORT,`${PACK}.yuactionmod`),own.bytes);
  const summary={gate:'FM-12',auditedSourceCommit:head(),applicationSourceCommit:'8c2cbf4ac9faef7cb53a66b8402d04b10ab48c0f',thresholdCommit:'6852d8be6c66c7a4af77969de87a0f35d9d85e25',maps,archives:pkg.map(p=>({directory:p.directory,sha256:p.sha256,archiveBytes:p.bytes.length,extractedBytes:p.extractedBytes,compression:'STORE (actual import archive)'})),firstInstallBytes:pkg.reduce((s,p)=>s+p.bytes.length,0),dependencyReuseIncrementalBytes:own.bytes.length,mapCount:maps.length,brokenReferences:0,unintendedEntrapments:0,requiredPrimaryLandmarks:10,mechanicalSelfQa:'PASS',physicalAndroid:null,certification:'BLOCKED: FM-07 / physical Android evidence absent',independentReview:'PENDING'};
  await writeFile(path.join(ROOT,REPORT,'mechanical-summary.json'),json(summary));return summary;
 }finally{globalThis.document=oldDoc;globalThis.createImageBitmap=oldBitmap;for(const p of inspected){p.assetRegistry.dispose();p.archive.dispose();}}
}
if(process.argv[1]===fileURLToPath(import.meta.url))await run();
