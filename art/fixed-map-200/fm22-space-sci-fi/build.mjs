import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
import { designAll, PACK } from './design.mjs';
import { compileLayout, derivedCollision } from '../../../tools/fixed-map-200/layout-compiler.mjs';
import { analyzeReview } from '../../../tools/fixed-map-200/map-qa.mjs';
import { validateResource3, validateManifest3 } from '../../../src/mods3/validation.js';
import { compileFixedTileDescriptor } from '../../../src/mods3/fixed-tile-compiler.js';

export const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../..');
export const SOURCE=path.join(ROOT,'art/fixed-map-200/fm22-space-sci-fi');
export const OUTPUT=path.join(ROOT,`generated/fixed-map-200/${PACK}`);
export const REPORT=path.join(ROOT,'reports/fixed-map-200/fm22');
export const json=x=>JSON.stringify(x,null,2)+'\n';
export function mapJson(resource){
 const text=JSON.stringify(resource,null,2), width=resource.space.width;
 return text.replace(/"(terrain|floor|wall|object|decoration)": \[\n([\s\S]*?)\n\s*\]/g,(match,key,body)=>{
  const values=body.split(',').map(v=>v.trim()).filter(Boolean),rows=[];
  for(let i=0;i<values.length;i+=width) rows.push('      '+values.slice(i,i+width).join(','));
  return `"${key}": [\n${rows.join(',\n')}\n    ]`;
 })+'\n';
}
export function expectedFiles(){
 const sources=designAll();assert.equal(sources.length,10);
 const manifest={api:'3.0',kind:'map-visual',id:PACK,name:'Fixed Map 200 — FM-22 Space / Sci-Fi',version:'1.0.0',author:'Fixed Map 200',description:'Ten distinct authored space facilities, planetary outposts and alien technology spaces. Independent content review and upstream FM-07 certification pending.',mediaProfile:'normal',features:['core-procedural-assets-v1','semantic-material-bindings-v1'],usePolicy:'self-only',content:{fixedMaps:sources.map(s=>`maps/${s.id}.json`),visualScenes:'visuals/scenes.json',audioScenes:'audio/scenes.json'},exports:{fixedMap:sources.map(s=>s.id),visualScene:sources.map(s=>s.visualScene),audioScene:sources.map(s=>s.audioScene)}};
 validateManifest3(structuredClone(manifest));
 const files=new Map([['manifest.json',json(manifest)],['visuals/scenes.json',json(sources.map(s=>s.scene))],['audio/scenes.json',json(sources.map(s=>({id:s.audioScene,name:`${s.name} — quiet mix`,description:'No pack-owned music or ambience. This scene intentionally adds no loops; the existing game mixer retains its Core music and effects policy.',ambientLoops:[]})))]]);
 for(const s of sources){
  const r=compileLayout(s);
  validateResource3('fixedMap',structuredClone(r),`$${s.id}`,{ownerPackId:PACK});
  validateResource3('visualScene',structuredClone(s.scene),`$${s.visualScene}`,{ownerPackId:PACK});
  compileFixedTileDescriptor(structuredClone(r),{ownerPackId:PACK});
  const d=derivedCollision(r),a=analyzeReview(d.width,d.height,(x,y)=>!!d.blocked[y*d.width+x],s.review);
  assert.equal(a.pass,true,`${s.id}: ${a.findings.join('; ')}`);
  files.set(`maps/${s.id}.json`,mapJson(r));
 }
 return {sources,manifest,files};
}
export async function listFiles(directory,relative=''){
 const entries=await readdir(path.join(directory,relative),{withFileTypes:true});const result=[];
 for(const e of entries.sort((a,b)=>a.name.localeCompare(b.name))){const f=relative?`${relative}/${e.name}`:e.name;if(e.isDirectory())result.push(...await listFiles(directory,f));else result.push(f);}
 return result;
}
async function main(){
 const check=process.argv.includes('--check'),{sources,files}=expectedFiles();let changed=0;
 async function emit(file,content){
  const old=await readFile(file,'utf8').catch(()=>null);
  if(old?.replaceAll('\r\n','\n')===content)return;
  if(check)throw new Error(`stale: ${path.relative(ROOT,file)}`);
  await mkdir(path.dirname(file),{recursive:true});await writeFile(file,content);changed++;
 }
 for(const s of sources)await emit(path.join(SOURCE,s.id,'layout.json'),json(s));
 for(const [f,t] of files)await emit(path.join(OUTPUT,f),t);
 assert.deepEqual((await listFiles(OUTPUT)).sort(),[...files.keys()].sort(),'exact package file set');
 console.log(`FM-22: 10 layouts, ${files.size} package files; ${check?'freshness PASS':`${changed} writes`}`);
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await main();
