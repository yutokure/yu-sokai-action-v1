// FM-18 production-path QA. No fake assets, resolver or world implementation.
import assert from 'node:assert/strict';
import { readFile, readdir, stat, mkdir, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, ROOT, OUTPUT, REPORT, SOURCE, json } from './build.mjs';
import { PACK } from './design.mjs';
import { inspectYuActionMod3 } from '../../../src/mods3/package-loader.js';
import { resolveMod3Set } from '../../../src/mods3/dependency-resolver.js';
import { Mod3Runtime } from '../../../src/mods3/runtime.js';
import { CORE_VISUAL_LIBRARY } from '../../../src/core-visuals/catalog.js';
import { findNearestFloor, reachableCells } from '../../../src/generator.js';
import { derivedCollision } from '../../../tools/fixed-map-200/layout-compiler.mjs';
import { analyzeReview, collisionOverlayPng } from '../../../tools/fixed-map-200/map-qa.mjs';
export const sha256=data=>createHash('sha256').update(data).digest('hex');
export const gitHead=()=>execFileSync('git',['rev-parse','HEAD'],{cwd:ROOT,encoding:'utf8'}).trim();
export async function filesIn(directory,relative='') {
  const out=[];
  for(const name of (await readdir(path.join(directory,relative))).sort()) {
    const file=path.join(relative,name);
    if((await stat(path.join(directory,file))).isDirectory())out.push(...await filesIn(directory,file));
    else out.push(file);
  }
  return out;
}
// Python's standard ZIP writer provides actual deterministic DEFLATE bytes.
export async function archive(directory,target) {
  const files=await filesIn(directory);
  execFileSync('python3',['-c',`import zipfile,sys,pathlib,json
root=pathlib.Path(sys.argv[1])
with zipfile.ZipFile(sys.argv[2],'w',compression=zipfile.ZIP_DEFLATED,compresslevel=9) as z:
 for p in json.loads(sys.argv[3]):
  info=zipfile.ZipInfo(p,(2026,1,1,0,0,0));info.compress_type=zipfile.ZIP_DEFLATED;info.external_attr=0o100644<<16
  z.writestr(info,(root/p).read_bytes(),compress_type=zipfile.ZIP_DEFLATED,compresslevel=9)
`,directory,target,JSON.stringify(files)]);
  const bytes=await readFile(target);
  return {bytes,record:{archive:path.relative(ROOT,target),zipMethod:'DEFLATE-9',sha256:sha256(bytes),archiveBytes:bytes.length,
    extractedBytes:(await Promise.all(files.map(async file=>(await stat(path.join(directory,file))).size))).reduce((a,b)=>a+b,0),
    files:await Promise.all(files.map(async file=>{const data=await readFile(path.join(directory,file));return {file,bytes:data.length,sha256:sha256(data)};}))}};
}
export async function makeArchives() {
  await mkdir(REPORT,{recursive:true});
  const pack=await archive(OUTPUT,path.join(REPORT,`${PACK.id}.yuactionmod`));
  const dependency=await archive(path.join(ROOT,'generated/yu-standard-tiles'),'/tmp/fm18-yu-standard-tiles.yuactionmod');
  dependency.record.archive='generated/yu-standard-tiles (repacked deterministically to /tmp/fm18-yu-standard-tiles.yuactionmod)';
  return {pack,dependency};
}
export async function mechanicalQA() {
  const sources=await build(true),{pack,dependency}=await makeArchives();
  const inspect=(data,name,large=false)=>inspectYuActionMod3(new File([data],name),{allowLarge:large,deviceSupportsLargeImages:large});
  const dependencies=await inspect(dependency.bytes,'yu-standard-tiles.yuactionmod',true);
  const content=await inspect(pack.bytes,`${PACK.id}.yuactionmod`);
  try {
    const resolved=await resolveMod3Set([dependencies,content],18),runtime=new Mod3Runtime();
    const catalog=runtime.load(resolved),rows=[];
    assert.equal(content.mediaProfile,'normal');assert.equal(content.compiledFixedMaps.size,10);
    assert.equal(runtime.fixedTileFragmentCache.size,0,'inspection must not materialize maps');
    assert.equal(content.manifest.content.fixedMaps.length,10);
    await assert.rejects(()=>resolveMod3Set([content],18),/yu-standard-tiles/,'missing required dependency must reject, never fall back');
    const resolver=runtime.createVisualResourceResolver(),assets=new Set();
    for(const source of sources) {
      const qualifiedId=`${PACK.id}:${source.id}`,definition=runtime.resource('fixedMap',qualifiedId);
      assert.equal(catalog.filter(x=>x.id===qualifiedId).length,1);
      assert.equal(runtime.gameplayGenerationCatalog().filter(x=>x.key===`fixed-map:${qualifiedId}`).length,1);
      assert.equal(definition.packId,PACK.id);assert.equal(definition.kind,'fixed-tile');
      const {world,accessibleCells}=runtime.createFixedWorld(qualifiedId,{seed:18,validate:true});
      const gameplay=runtime.createGameplayWorld({kind:'fixed-map',id:qualifiedId},{seed:18});
      assert.equal(gameplay.world.fixedTile,true);assert.ok(String(gameplay.visualScene).endsWith(source.scene.id));
      assert.ok(runtime.fixedTileFragmentCache.size<=2);
      const {width,height}=definition.space,area=width*height,derived=derivedCollision(definition);
      assert.ok(width<=512&&height<=512&&area<=65536);
      for(const key of ['terrain','floor','wall','object','decoration'])assert.equal(definition.tileMap[key].length,area);
      for(const kind of ['floor','wall'])for(const [index,binding] of definition.tileMap.bindings[kind].entries()) {
        if(!index)continue;
        const set=runtime.resource('materialSet',binding.materialSet);assert.ok(set);
        assert.ok(set[kind==='floor'?'floors':'walls'].some(x=>x.id.split(':').at(-1)===binding.material));
        assert.equal(resolver.resolveBinding(world.fragment[`${kind}Bindings`][index],{kind}).source,'atlas');
        assets.add(`${binding.materialSet}/${binding.material}`);
      }
      for(const kind of ['object','decoration'])for(const binding of definition.tileMap.bindings[kind].slice(1)) {
        const asset=CORE_VISUAL_LIBRARY.asset(binding.asset);assert.equal(asset.kind,kind);assets.add(asset.id);
        if(kind==='object')assert.equal(binding.collision,asset.recommendedCollision);
      }
      assert.ok(runtime.resource('visualScene',`${PACK.id}:${source.scene.id}`));
      assert.equal(source.scene.coreStyle.decorationDensity,0);
      let collisionMismatches=0,terrainMismatches=0;
      for(let y=0;y<height;y++)for(let x=0;x<width;x++) {
        const i=y*width+x;
        if(Boolean(world.collisionAt(x,y))!==Boolean(derived.blocked[i]))collisionMismatches++;
        if(world.tileAt(x,y).terrainKind!==(definition.tileMap.terrain[i]===2?'wall':'floor'))terrainMismatches++;
      }
      assert.equal(collisionMismatches,0);assert.equal(terrainMismatches,0);
      const analysis=analyzeReview(width,height,(x,y)=>Boolean(world.collisionAt(x,y)),source.review);
      assert.deepEqual(analysis.findings,[]);assert.equal(analysis.components,1);
      assert.equal(accessibleCells.length,analysis.largestComponentSize);
      const grid=world.toGrid(world.objectiveBounds),spawn=findNearestFloor(grid,width/2,height/2);
      assert.equal(reachableCells(grid,spawn).length,analysis.largestComponentSize);
      const mapBytes=(await stat(path.join(OUTPUT,'maps',source.id+'.json'))).size;assert.ok(mapBytes<=2097152);
      await mkdir(path.join(REPORT,source.id),{recursive:true});
      await writeFile(path.join(REPORT,source.id,'collision-overlay.png'),collisionOverlayPng({width,height,
        blockedAt:(x,y)=>Boolean(world.collisionAt(x,y)),terrainAt:(x,y)=>world.tileAt(x,y).terrainKind,
        objectAt:(x,y)=>derived.objectKind[y*width+x],decorationAt:(x,y)=>definition.tileMap.decoration[y*width+x]>0},source.review));
      const hashes={};for(const [key,file] of Object.entries({authoring:path.join(SOURCE,source.id,'layout.json'),map:path.join(OUTPUT,'maps',source.id+'.json')}))hashes[key]=sha256(await readFile(file));
      const row={canonicalId:source.canonicalId,name:source.name,qualifiedId,width,height,area,mapBytes,hashes,
        arrays:Object.fromEntries(['terrain','floor','wall','object','decoration'].map(k=>[k,definition.tileMap[k].length])),
        bindings:Object.fromEntries(Object.entries(definition.tileMap.bindings).map(([k,v])=>[k,v.length-1])),
        objects:definition.tileMap.object.filter(Boolean).length,decorations:definition.tileMap.decoration.filter(Boolean).length,
        accessibleCells:accessibleCells.length,gameplaySpawn:spawn,collisionMismatches,terrainMismatches,analysis,
        nodeMechanicalStatus:'PASS',visualStatus:'REQUIRES_BROWSER_CAPTURE_AND_REVIEW'};
      rows.push(row);await writeFile(path.join(REPORT,source.id,'mechanical.json'),json(row));
      console.log(`${source.canonicalId}: M01–M10 data/runtime PASS; ${width}x${height}, ${accessibleCells.length} accessible; collision/terrain differences=0`);
    }
    assert.ok(pack.record.archiveBytes<=25165824&&pack.record.extractedBytes<=33554432);
    assert.ok(pack.record.archiveBytes+dependency.record.archiveBytes<=268435456);
    assert.ok(pack.record.extractedBytes+dependency.record.extractedBytes<=536870912);
    const report={status:'NODE_MECHANICAL_PASS',auditedSourceCommit:gitHead(),maps:rows,
      package:pack.record,dependencies:[{id:dependencies.id,version:dependencies.version,transitiveDependencies:[],...dependency.record}],
      assets:[...assets].sort(),cacheLimit:2,missingDependencyCounterexample:'PASS',
      budgets:{contentZip:25165824,contentExtracted:33554432,firstInstallZip:268435456,firstInstallExtracted:536870912},
      firstInstall:{zipBytes:pack.record.archiveBytes+dependency.record.archiveBytes,extractedBytes:pack.record.extractedBytes+dependency.record.extractedBytes},
      dependencyReuseIncremental:{zipBytes:pack.record.archiveBytes,extractedBytes:pack.record.extractedBytes,duplicatedDependencyBytes:0},
      physicalAndroid:{status:'NOT_MEASURED',device:null,pss:null,reason:'No attached physical Android device; mandatory FM-07 and pack certification remain blocked.'}};
    await writeFile(path.join(REPORT,'mechanical-summary.json'),json(report));return report;
  } finally {for(const p of [content,dependencies]){p.assetRegistry.dispose();p.archive.dispose();}}
}
if(process.argv[1]===fileURLToPath(import.meta.url))await mechanicalQA();
