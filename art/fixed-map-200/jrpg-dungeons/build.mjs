import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {designs,PACK,IMPORTS} from './design.mjs';
import {compileLayout,derivedCollision} from '../../../tools/fixed-map-200/layout-compiler.mjs';
import {analyzeReview} from '../../../tools/fixed-map-200/map-qa.mjs';
import {validateResource3} from '../../../src/mods3/validation.js';
import {compileFixedTileDescriptor} from '../../../src/mods3/fixed-tile-compiler.js';
export const ROOT=fileURLToPath(new URL('../../../',import.meta.url));
export const SOURCE='art/fixed-map-200/jrpg-dungeons';
export const OUTPUT=`generated/fixed-map-200/${PACK}`;
export const REPORT='reports/fixed-map-200/fm12';
export const json=x=>JSON.stringify(x,null,2)+'\n';
export async function build(check=false){
 const sources=designs();const files=new Map();
 const manifest={api:'3.0',kind:'map-visual',id:PACK,name:'Fixed Map 200 — JRPG Dungeons',version:'1.0.0',author:'Yu Sokai Action',description:'FM-12: ten authored hostile interiors. Content review / FM-07 certification pending.',mediaProfile:'normal',features:['core-procedural-assets-v1','semantic-material-bindings-v1'],usePolicy:'allow-list',imports:IMPORTS,content:{fixedMaps:sources.map(s=>`maps/${s.id}.json`),visualScenes:'visuals/scenes.json'},exports:{fixedMap:sources.map(s=>s.id),visualScene:sources.map(s=>s.scene.id)}};
 files.set(`${OUTPUT}/manifest.json`,json(manifest));files.set(`${OUTPUT}/visuals/scenes.json`,json(sources.map(s=>s.scene)));
 for(const s of sources){
  const resource=compileLayout(s);validateResource3('fixedMap',structuredClone(resource),s.id,{ownerPackId:PACK});validateResource3('visualScene',structuredClone(s.scene),s.scene.id,{ownerPackId:PACK});compileFixedTileDescriptor(structuredClone(resource),{ownerPackId:PACK});
  const d=derivedCollision(resource);const qa=analyzeReview(d.width,d.height,(x,y)=>Boolean(d.blocked[y*d.width+x]),s.review);
  if(!qa.pass)throw Error(`${s.id}: ${qa.findings.join('; ')}`);
  files.set(`${SOURCE}/${s.id}.layout.json`,json(s));
  // One numeric row per terrain row keeps dense arrays reviewable.
  let text=json(resource);text=text.replace(/"(terrain|floor|wall|object|decoration)": \[\n([\s\S]*?)\n\s*\]/g,(match,key,body)=>{if(!/^\s*\d+,?\s*$/.test(body.split('\n')[0]))return match;const values=body.split(',').map(x=>x.trim()).filter(Boolean),rows=[];for(let n=0;n<values.length;n+=d.width)rows.push('      '+values.slice(n,n+d.width).join(','));return `"${key}": [\n${rows.join(',\n')}\n    ]`;});
  files.set(`${OUTPUT}/maps/${s.id}.json`,text);console.log(`${s.id}: ${d.width}x${d.height}; component=${qa.largestComponentSize}; routes=${qa.routes.map(r=>r.cells).join('/')}`);
 }
 for(const [f,text] of files){const target=path.join(ROOT,f);if(check){if((await readFile(target,'utf8')).replaceAll('\r\n','\n')!==text)throw Error(`stale: ${f}`);}else{await mkdir(path.dirname(target),{recursive:true});await writeFile(target,text);}}
 return sources;
}
if(process.argv[1]===fileURLToPath(import.meta.url))await build(process.argv.includes('--check'));
