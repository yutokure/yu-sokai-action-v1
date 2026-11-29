import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { designs, PACK } from './design.mjs';
import { buildMap, manifestFor, sameText } from '../../../tools/fixed-map-200/build-fm06.mjs';

export const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../..');
export const SOURCE=path.join(ROOT,'art/fixed-map-200/modern-japan');
export const OUTPUT=path.join(ROOT,'generated/fixed-map-200',PACK.id);
export const REPORT=path.join(ROOT,'reports/fixed-map-200/fm18');
export const json=v=>JSON.stringify(v,null,2)+'\n';
export async function build(check=false) {
  const sources=designs();
  assert.equal(sources.length,10);
  assert.equal(new Set(sources.map(s=>s.id)).size,10);
  const files=new Map();
  for(const s of sources) {
    const {resource}=buildMap(s);
    files.set(path.join(SOURCE,s.id,'layout.json'),json(s));
    // Dense arrays use one row per map row, keeping the generated data reviewable.
    const text=json(resource).replace(/"(terrain|floor|wall|object|decoration)": \[\n([\s\S]*?)\n\s*\]/g,(match,key,body)=>{
      if(!/^\s*-?\d+,?$/m.test(body.split('\n')[0]))return match;
      const values=body.split(',').map(v=>v.trim()).filter(Boolean),rows=[];
      for(let i=0;i<values.length;i+=resource.space.width)rows.push('      '+values.slice(i,i+resource.space.width).join(','));
      return `"${key}": [\n${rows.join(',\n')}\n    ]`;
    });
    files.set(path.join(OUTPUT,'maps',`${s.id}.json`),text);
  }
  const manifest=manifestFor(sources[0]);
  manifest.content.fixedMaps=sources.map(s=>`maps/${s.id}.json`);
  manifest.exports.fixedMap=sources.map(s=>s.id);
  manifest.exports.visualScene=sources.map(s=>s.scene.id);
  files.set(path.join(OUTPUT,'manifest.json'),json(manifest));
  files.set(path.join(OUTPUT,'visuals/scenes.json'),json(sources.map(s=>s.scene)));
  for(const [target,expected] of files){
    const actual=await readFile(target,'utf8').catch(()=>null);
    if(check)assert.ok(sameText(actual,expected),`stale: ${path.relative(ROOT,target)}`);
    else {await mkdir(path.dirname(target),{recursive:true});await writeFile(target,expected);}
  }
  return sources;
}
if(process.argv[1]===fileURLToPath(import.meta.url)) {
  const sources=await build(process.argv.includes('--check'));
  console.log(`${sources.length} FM-18 layouts/packages ${process.argv.includes('--check')?'verified':'built'}`);
}
