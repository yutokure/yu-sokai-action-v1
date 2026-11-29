import { mkdir, readFile, writeFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { designs, PACK, ROOTS } from './design.mjs';
import { compileLayout, derivedCollision } from '../../../tools/fixed-map-200/layout-compiler.mjs';
import { analyzeReview } from '../../../tools/fixed-map-200/map-qa.mjs';
import { validateManifest3, validateResource3 } from '../../../src/mods3/validation.js';
import { compileFixedTileDescriptor } from '../../../src/mods3/fixed-tile-compiler.js';

export const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../..');
export const json=value=>JSON.stringify(value,null,2)+'\n';
export const mapText=value=>JSON.stringify(value)+'\n';
export async function sources() {
  const ids=Array.from({length:10},(_,i)=>`fm20-${String(i+1).padStart(2,'0')}`);
  return Promise.all(ids.map(id=>readFile(path.join(ROOT,ROOTS.source,id,'layout.json'),'utf8').then(JSON.parse)));
}
export function expectedFiles() {
  const layouts=designs(), ids=layouts.map(s=>s.id);
  const manifest={api:'3.0',kind:'map-visual',id:PACK,name:'FM-20 Industrial & Infrastructure — NON-SHIPPING DRAFT',version:'0.1.0',author:'Fixed Map 200 / FM-20',description:'Ten industrial facilities. Non-shipping draft; FM-07 certification and independent content review pending. ProductionUnlock=false.',mediaProfile:'normal',features:['core-procedural-assets-v1'],usePolicy:'self-only',content:{fixedMaps:ids.map(id=>`maps/${id}.json`),visualScenes:'visuals/scenes.json'},exports:{fixedMap:ids,visualScene:layouts.map(s=>s.scene.id)}};
  validateManifest3(structuredClone(manifest));
  const files=new Map([[`${ROOTS.pack}/manifest.json`,json(manifest)],[`${ROOTS.pack}/visuals/scenes.json`,json(layouts.map(s=>s.scene))]]);
  for(const source of layouts) {
    const resource=compileLayout(source);
    validateResource3('fixedMap',structuredClone(resource),`$${source.id}`,{ownerPackId:PACK});
    validateResource3('visualScene',structuredClone(source.scene),`$${source.scene.id}`,{ownerPackId:PACK});
    compileFixedTileDescriptor(structuredClone(resource),{ownerPackId:PACK});
    const collision=derivedCollision(resource);
    const analysis=analyzeReview(collision.width,collision.height,(x,y)=>Boolean(collision.blocked[y*collision.width+x]),source.review);
    if(!analysis.pass)throw Error(`${source.id}: ${analysis.findings.join('; ')}`);
    files.set(`${ROOTS.source}/${source.id}/layout.json`,json(source));
    files.set(`${ROOTS.pack}/maps/${source.id}.json`,mapText(resource));
  }
  return files;
}
export async function packageEntries() {
  const root=path.join(ROOT,ROOTS.pack), out=[];
  async function walk(rel='') {
    for(const entry of (await readdir(path.join(root,rel),{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name))) {
      const child=rel?`${rel}/${entry.name}`:entry.name;
      if(entry.isDirectory())await walk(child);
      else out.push([child,new Uint8Array(await readFile(path.join(root,child)))]);
    }
  }
  await walk();return out;
}
async function main() {
  const check=process.argv.includes('--check'), stale=[];
  for(const [relative,expected] of expectedFiles()) {
    const target=path.join(ROOT,relative),actual=await readFile(target,'utf8').catch(()=>null);
    if(actual?.replaceAll('\r\n','\n')===expected)continue;
    if(check)stale.push(relative);
    else {await mkdir(path.dirname(target),{recursive:true});await writeFile(target,expected);}
  }
  if(stale.length)throw Error(`FM-20 stale output: ${stale.join(', ')}`);
  console.log(check?'FM-20 deterministic source/package check PASS':'FM-20: wrote 10 layouts, 10 fixed-tile maps, manifest and scenes');
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await main();
