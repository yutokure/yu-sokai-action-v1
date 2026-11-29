import assert from 'node:assert/strict';
import { readFile,writeFile,mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { designs, PACK } from './design.mjs';
import { buildMap } from '../../../tools/fixed-map-200/build-fm06.mjs';
export const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../..');
export const ART=path.join(ROOT,'art/fixed-map-200/modern-global-city');
export const OUT=path.join(ROOT,'generated/fixed-map-200/fixed-map-200-fm19');
export const REPORT=path.join(ROOT,'reports/fixed-map-200/fm19');
export const json=v=>JSON.stringify(v,null,2)+'\n';
export const hashText=s=>s.replaceAll('\r\n','\n');
function mapJson(resource){
 const width=resource.space.width;
 return json(resource).replace(/"(terrain|floor|wall|object|decoration)": \[\n([\s\S]*?)\n\s*\]/g,(match,key,body)=>{
  if(!/^\s*\d+,?$/.test(body.split('\n')[0]))return match;
  const values=body.split(',').map(v=>v.trim()).filter(Boolean),rows=[];
  for(let i=0;i<values.length;i+=width)rows.push('      '+values.slice(i,i+width).join(','));
  return '"'+key+'": [\n'+rows.join(',\n')+'\n    ]';
 });
}
export function expectedFiles(){
 const sources=designs();assert.equal(sources.length,10);
 const {imports,features,...identity}=PACK;
 const manifest={api:'3.0',kind:'map-visual',...identity,mediaProfile:'normal',features,usePolicy:'allow-list',imports,content:{fixedMaps:sources.map(s=>'maps/'+s.id+'.json'),visualScenes:'visuals/scenes.json'},exports:{fixedMap:sources.map(s=>s.id),visualScene:sources.map(s=>s.scene.id)}};
 const files=new Map([[path.join(OUT,'manifest.json'),json(manifest)],[path.join(OUT,'visuals/scenes.json'),json(sources.map(s=>s.scene))]]);
 for(const source of sources){const {resource}=buildMap(source);files.set(path.join(ART,source.canonicalId,'layout.json'),json(source));files.set(path.join(OUT,'maps',source.id+'.json'),mapJson(resource));}
 return {sources,files};
}
export async function build(check=false){const {files,sources}=expectedFiles();for(const [file,text]of files){if(check){assert.equal(hashText(await readFile(file,'utf8')),hashText(text),path.relative(ROOT,file)+' stale');}else{await mkdir(path.dirname(file),{recursive:true});await writeFile(file,text);}}return sources;}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){await build(process.argv.includes('--check'));console.log('FM-19: ten authored maps validated; package '+(process.argv.includes('--check')?'current':'written'));}
