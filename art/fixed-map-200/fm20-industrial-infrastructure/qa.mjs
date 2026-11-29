// FM-20 mechanical evidence through the actual production package/runtime path.
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { collectRuntimeFiles } from '../../../tools/runtime-release.mjs';
import { ROOT, sources, packageEntries, expectedFiles, json } from './build.mjs';
import { PACK, ROOTS, BASELINE } from './design.mjs';
import { storedZip } from '../../../tests/mod3-test-helpers.mjs';
import { inspectYuActionMod3 } from '../../../src/mods3/package-loader.js';
import { resolveMod3Set } from '../../../src/mods3/dependency-resolver.js';
import { Mod3Runtime } from '../../../src/mods3/runtime.js';
import { CORE_VISUAL_LIBRARY as library } from '../../../src/core-visuals/catalog.js';
import { findNearestFloor, reachableCells } from '../../../src/generator.js';
import { derivedCollision } from '../../../tools/fixed-map-200/layout-compiler.mjs';
import { analyzeReview, routeCells, collisionOverlayPng, COLLISION_OVERLAY_LEGEND } from '../../../tools/fixed-map-200/map-qa.mjs';

export const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const git=(...args)=>execFileSync('git',args,{cwd:ROOT,encoding:'utf8'}).trim();
export function ownershipAudit() {
  const tracked=git('diff','--name-only',BASELINE).split('\n').filter(Boolean);
  const untracked=git('ls-files','--others','--exclude-standard').split('\n').filter(Boolean);
  const paths=[...new Set([...tracked,...untracked])].sort();
  const allowed=Object.values(ROOTS).map(root=>root+'/');
  const violations=paths.filter(p=>!allowed.some(root=>p.startsWith(root)));
  assert.deepEqual(violations,[],'all changes must be inside the locked FM-20 write-set');
  return {baseline:BASELINE,paths,violations,coreMutations:0,otherPackMutations:0,sharedRegistryMutations:0,globalCatalogMutations:0,sharedFileWrites:0};
}
export async function runQa({write=true}={}) {
  const layouts=await sources(), entries=await packageEntries();
  const inputsDirty=Boolean(git('status','--porcelain','--',ROOTS.source,ROOTS.pack));
  const authoredSourceCommit=inputsDirty?null:git('log','-1','--format=%H','--',ROOTS.source,ROOTS.pack);
  const applicationSourceTreeHash=hash(json(await collectRuntimeFiles({root:ROOT})));
  // Generation is checked against actual files; QA never replaces tested input.
  for(const [relative,expected] of expectedFiles())assert.equal((await readFile(path.join(ROOT,relative),'utf8')).replaceAll('\r\n','\n'),expected,`${relative} stale`);
  assert.equal(entries.length,12,'manifest + ten maps + scenes, no embedded shared assets');
  const manifest=JSON.parse(await readFile(path.join(ROOT,ROOTS.pack,'manifest.json'),'utf8'));
  assert.equal(manifest.mediaProfile,'normal');assert.equal(manifest.id,PACK);
  assert.equal(manifest.content.fixedMaps.length,10);assert.equal(new Set(manifest.exports.fixedMap).size,10);
  assert.deepEqual(entries.map(([file])=>file).sort(),['manifest.json','visuals/scenes.json',...manifest.content.fixedMaps].sort());
  const zip=storedZip(entries,`${PACK}.yuactionmod`), archive=Buffer.from(await zip.arrayBuffer());
  assert.ok(archive.length<=25165824);
  const extracted=entries.reduce((sum,[,bytes])=>sum+bytes.length,0);assert.ok(extracted<=33554432);
  const inspected=await inspectYuActionMod3(zip);
  try {
    assert.equal(inspected.compiledFixedMaps.size,10);
    for(const descriptor of inspected.compiledFixedMaps.values())assert.equal(descriptor.fragment,undefined,'inspection stays lazy');
    const resolved=await resolveMod3Set([inspected],20), runtime=new Mod3Runtime();
    runtime.load(resolved);
    const catalog=runtime.gameplayGenerationCatalog().filter(row=>row.kind==='fixed-map'&&row.key.startsWith(`fixed-map:${PACK}:`));
    assert.equal(catalog.length,10);
    const resolver=runtime.createVisualResourceResolver({theme:'core:scene-industrial-factory'});
    const allAssets=new Set(), rows=[], terrainHashes=new Set();
    const catalogText=await readFile(path.join(ROOT,'docs/FIXED_MAP_200_CONTENT_CATALOG.md'),'utf8');
    for(const source of layouts) {
      const id=`${PACK}:${source.id}`, definition=runtime.resource('fixedMap',id);
      assert.equal(catalog.filter(row=>row.key===`fixed-map:${id}`).length,1);
      assert.ok(catalogText.includes(`**${source.canonicalId}** — ${source.name}`),'canonical name and ID match current catalog');
      assert.equal(definition.packId,PACK);
      const started=runtime.createFixedWorld(id,{seed:20,validate:true}), {world}=started;
      assert.equal(world.mode,'fixed');assert.equal(world.fixedTile,true);
      const {width,height}=definition.space, area=width*height;
      assert.ok(width<=512&&height<=512&&area<=65536);
      for(const key of ['terrain','floor','wall','object','decoration'])assert.equal(definition.tileMap[key].length,area);
      const mapBytes=await readFile(path.join(ROOT,ROOTS.pack,'maps',`${source.id}.json`));assert.ok(mapBytes.length<=2097152);
      const derived=derivedCollision(definition), blocked=(x,y)=>Boolean(world.collisionAt(x,y));
      let collisionMismatches=0,terrainMismatches=0;
      for(let y=0;y<height;y++)for(let x=0;x<width;x++) {
        const i=y*width+x;
        if(blocked(x,y)!==Boolean(derived.blocked[i]))collisionMismatches++;
        if(world.tileAt(x,y).terrainKind!==(definition.tileMap.terrain[i]===2?'wall':'floor'))terrainMismatches++;
      }
      assert.equal(collisionMismatches,0);assert.equal(terrainMismatches,0);
      const analysis=analyzeReview(width,height,blocked,source.review);
      assert.deepEqual(analysis.findings,[]);assert.equal(analysis.components,1);
      assert.equal(started.accessibleCells.length,analysis.largestComponentSize);
      const grid=world.toGrid(world.objectiveBounds), spawn=findNearestFloor(grid,width/2,height/2);
      assert.equal(Math.floor(spawn.x),source.review.anchors.entry.x);assert.equal(Math.floor(spawn.y),source.review.anchors.entry.y);
      assert.equal(reachableCells(grid,spawn).length,analysis.largestComponentSize);
      for(const route of source.review.protectedRoutes)for(const {x,y,axis} of routeCells(route.waypoints)) {
        assert.equal(blocked(x,y),false);
        // Unlike the generic helper's >=2-cell test, verify the full 3-cell lane.
        const sides=axis==='x'?[[0,-1],[0,1]]:[[-1,0],[1,0]];
        for(const [dx,dy] of sides)assert.equal(blocked(x+dx,y+dy),false,`${source.id} full protected route width at ${x},${y}`);
      }
      const assets=[];
      for(const kind of ['floor','wall','object','decoration'])for(const [index,binding] of definition.tileMap.bindings[kind].entries()) {
        if(!index){assert.equal(binding,null);continue;}
        const asset=library.asset(binding.asset);assert.equal(asset.kind,kind);
        const result=resolver.resolveBinding(world.fragment[`${kind}Bindings`][index],{kind});
        assert.equal(result.source,'core','real built-in Core resolution; neutral fallback forbidden');
        assert.equal(result.asset.id,binding.asset);assert.ok(!result.neutral);
        allAssets.add(binding.asset);assets.push({kind,id:binding.asset,footprint:asset.footprint||null,collision:binding.collision||null,source:result.source});
      }
      assert.ok(runtime.resource('visualScene',`${PACK}:${source.scene.id}`));
      const gameplay=runtime.createGameplayWorld({kind:'fixed-map',id},{seed:20});
      assert.ok(gameplay.visualScene.endsWith(source.scene.id));
      const terrainHash=hash(JSON.stringify(definition.tileMap.terrain));assert.ok(!terrainHashes.has(terrainHash),'distinct terrain compositions');terrainHashes.add(terrainHash);
      const directory=path.join(ROOT,ROOTS.report,source.id);
      const row={canonicalId:source.canonicalId,displayName:source.name,qualifiedId:id,width,height,area,arrayLengths:Object.fromEntries(['terrain','floor','wall','object','decoration'].map(k=>[k,definition.tileMap[k].length])),mapBytes:mapBytes.length,mapSha256:hash(mapBytes),authoringSha256:hash(await readFile(path.join(ROOT,ROOTS.source,source.id,'layout.json'))),sizeTier:source.review.sizeTier,spatialStructure:source.review.spatialStructure,densityClass:source.review.densityClass,landmark:source.review.primaryLandmark,spawn,scene:gameplay.visualScene,audioScene:gameplay.audioScene||null,assets,collisionMismatches,terrainMismatches,analysis,mechanicalM01toM09:'PASS',M10:{numericCollision:'PASS',productionGameplayVisualAgreement:'BLOCKED_RUNTIME_RELEASE_METADATA'},visualQa:'PENDING_ASSET_PREVIEW_AND_GAMEPLAY',independentReview:'PENDING',sourceCommit:authoredSourceCommit,captureSourceCommit:null};
      rows.push(row);
      if(write) {
        await mkdir(directory,{recursive:true});
        await writeFile(path.join(directory,'collision-overlay.png'),collisionOverlayPng({width,height,blockedAt:blocked,terrainAt:(x,y)=>world.tileAt(x,y).terrainKind,objectAt:(x,y)=>derived.objectKind[y*width+x],decorationAt:(x,y)=>Boolean(definition.tileMap.decoration[y*width+x])},source.review));
        await writeFile(path.join(directory,'mechanical.json'),json(row));
      }
    }
    const tiers=[...new Set(rows.map(r=>r.sizeTier))], structures=[...new Set(rows.flatMap(r=>r.spatialStructure))], densities=[...new Set(rows.map(r=>r.densityClass))];
    assert.ok(tiers.length>=2);assert.ok(structures.length>=3);assert.ok(densities.length>=3);
    const ownership=ownershipAudit();
    const summary={gate:'FM-20',status:'EXTERNAL_BLOCKER',contentState:'IMPLEMENTED_NON_SHIPPING_DRAFT',ProductionUnlock:false,independentReview:'PENDING',baseline:BASELINE,auditedSourceCommit:git('rev-parse','HEAD'),authoredSourceCommit,authoredInputsDirty:inputsDirty,applicationSourceCommit:BASELINE,applicationSourceTreeHash,packageTreeHash:hash(JSON.stringify(entries.map(([p,b])=>[p,hash(b)]))),package:{id:PACK,version:manifest.version,archiveMethod:'ZIP_STORED',archiveBytes:archive.length,extractedBytes:extracted,archiveSha256:hash(archive),entries:entries.map(([p,b])=>({path:p,bytes:b.length,sha256:hash(b)})),externalDependencies:[],transitiveClosure:[],uniqueCoreAssets:[...allAssets].sort(),coreCatalogSha256:library.sha256,incrementalDependencyBytes:0,firstInstallContentBytes:archive.length,reuseContentBytes:archive.length,applicationCoreBytes:'existing application; not charged per map',budgetCommit:'6852d8be6c66c7a4af77969de87a0f35d9d85e25',contentByteBudgets:'PASS'},checks:{M01toM09:'PASS',M10_numeric:'PASS',M10_gameplayVisual:'BLOCKED',mapCount:rows.length,brokenReferenceCount:0,unintendedEntrapmentCount:0,primaryLandmarkCount:rows.length,sizeTiers:tiers,structures,densities,uniqueTerrainHashes:terrainHashes.size,packVisualQa:'PENDING',physicalAndroid:'NOT_MEASURED'},ownership,overlayLegend:COLLISION_OVERLAY_LEGEND,maps:rows.map(({assets,analysis,...row})=>row),blockers:[{id:'FM07_CERTIFICATION',affectedMaps:'FM20-01..10',owner:'FM-07',symptom:'ProductionUnlock=false; desktop attribution/frame and physical Android evidence pending',contentLocalFixPossible:false},{id:'RUNTIME_RELEASE_METADATA_STALE',affectedMaps:'FM20-01..10',owner:'runtime distribution/release owner',reproduction:'node tools/runtime-release.mjs --check; node server.mjs',expected:'standard app server starts with matching current-source release identity',actual:'server refuses startup: stale sw.js, runtime-release.json, src/runtime-release.generated.js',contentLocalFixPossible:false,reason:'Those three shared integration/runtime files are outside FM-20 ownership. No freshness guard is bypassed for gameplay evidence.'}],physicalAndroid:{measurements:null,reason:'No physical Android device attached; no certification or emulation substitution'},gameplayEvidence:{screenshots:null,traversal:null,reason:'Official server is blocked before runtime import; do not treat Core asset previews as gameplay evidence.'}};
    if(write) {
      await mkdir(path.join(ROOT,ROOTS.report),{recursive:true});
      await writeFile(path.join(ROOT,ROOTS.report,`${PACK}.yuactionmod`),archive);
      await writeFile(path.join(ROOT,ROOTS.report,'mechanical-summary.json'),json(summary));
    }
    return summary;
  }finally{inspected.assetRegistry.dispose();inspected.archive.dispose();}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const summary=await runQa();console.log(`FM-20 mechanical M01–M09 PASS: ${summary.maps.length} maps; references=0 broken, collision mismatches=0, enclosures=0; ${summary.package.archiveBytes} archive bytes. Gameplay M10 and certification BLOCKED (see mechanical-summary.json).`);
}
