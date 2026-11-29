// Actual unmodified game renderer; FM-22-only evidence. No runtime repair.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir, stat } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import { startServer } from '../../../server.mjs';
import { generateRuntimeRelease } from '../../../tools/runtime-release.mjs';
import { derivedCollision } from '../../../tools/fixed-map-200/layout-compiler.mjs';
import { analyzeReview, collisionOverlayPng, COLLISION_OVERLAY_LEGEND } from '../../../tools/fixed-map-200/map-qa.mjs';
import { expectedFiles, ROOT, REPORT, json, listFiles } from './build.mjs';
import { archive, sha, head } from './qa.mjs';
import { PACK } from './design.mjs';

const PORT=4192, viewport={width:1280,height:720};
const diagnostic=process.argv.includes('--diagnostic-static-server');
const only=process.env.FM22_ONLY?.split(',');
async function diagnosticServer(){
 const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.ogg':'audio/ogg','.wav':'audio/wav','.svg':'image/svg+xml','.webp':'image/webp'};
 const server=createServer(async(req,res)=>{
  try{
   const url=new URL(req.url,`http://127.0.0.1:${PORT}`);
   if(url.pathname==='/__runtime'){
    res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});
    // Deliberately UNAVAILABLE, never falsely claim a current release build ID.
    res.end(JSON.stringify({schemaVersion:1,buildId:null,diagnosticOnly:true,reason:'Baseline release metadata stale; no shared output regenerated.'}));return;
   }
   const relative=decodeURIComponent(url.pathname).replace(/^\/+/,''),file=path.resolve(ROOT,relative||'index.html');
   if(!file.startsWith(ROOT+path.sep))throw new Error('outside root');
   const data=await readFile(file);res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});res.end(data);
  }catch{res.writeHead(404);res.end('Not found');}
 });
 await new Promise(r=>server.listen(PORT,'127.0.0.1',r));return server;
}
async function freezeScene(page,position){
 return page.evaluate(({x,y,zoom})=>{
  const s=window.__yuDebug.state,w=s.map.worldMap;
  if(w.collisionAt(Math.floor(x),Math.floor(y)))throw new Error(`capture position blocked ${x},${y}`);
  s.enemies=[];if(s.stairs)s.stairs.active=false;
  s.player.x=x;s.player.y=y;s.camera.x=x;s.camera.y=y;s.camera.zoom=zoom;
  window.advanceTime(300);
  return {x:s.player.x,y:s.player.y,zoom:s.camera.zoom};
 },position);
}
async function shot(page,file,position){await freezeScene(page,position);await page.locator('#game').screenshot({path:file,type:'jpeg',quality:88});}
async function snapshot(page){
 return page.evaluate(()=>{
  const s=window.__yuDebug.state,w=s.map.worldMap,{width,height}=s.map,collision=[],terrain=[];
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){collision.push(w.collisionAt(x,y)?1:0);terrain.push(w.tileAt(x,y).terrainKind);}
  const t=JSON.parse(window.render_game_to_text());
  return {dimensions:{width,height},fixedTile:w.fixedTile,generationType:s.map.generationType,player:{x:s.player.x,y:s.player.y},accessibleFloorCount:s.map.accessibleFloorCount,visualReady:t.map?.mod3VisualReady,visualScene:t.map?.mod3VisualScene,audioScene:s.map.mod3?.audioScene||null,audioRuntime:t.map?.mod3Audio||null,resolver:s.map.visualResolver?.diagnosticsSnapshot?.(),gridAgrees:s.map.grid.every((row,y)=>row.every((v,x)=>!!v===!!w.collisionAt(x,y))),collision,terrain};
 });
}
async function preview(page,q,dir){
 await page.evaluate(()=>window.__yuDebug.openSandbox());
 const target=await page.evaluate(async({pack,q})=>{
  const d=window.__yuDebug,s=d.state;s.sandbox.modManagerIndex=d.getMod3Packages().packages.findIndex(r=>r.id===pack);
  // This pack has 10 visual scenes then 10 audio scenes before its 10 maps.
  // Confirm the actual target after selecting it; never accept another resource.
  s.sandbox.modPreviewIndex=20+Number(q.split('-').at(-1))-1;
  await d.previewSelectedMod3();const target=d.getMod3PreviewState().target;
  return target?.type==='fixedMap'&&target.id===q?target:null;
 },{pack:PACK,q});assert.ok(target,`${q} preview target`);
 await page.waitForFunction(()=>window.__yuDebug.getMod3PreviewState().visualReady===true);
 await page.evaluate(()=>{let s=window.__yuDebug.state.sandbox;s.modManagerOpen=false;s.enemies=[];s.stairs=null;s.showCollision=false;window.advanceTime(300);});
 await page.locator('#game').screenshot({path:path.join(dir,'overview.jpg'),type:'jpeg',quality:88});
 await page.evaluate(()=>{window.__yuDebug.state.sandbox.showCollision=true;window.advanceTime(100);});
 await page.locator('#game').screenshot({path:path.join(dir,'game-collision-overlay.jpg'),type:'jpeg',quality:88});
 return page.evaluate(()=>window.__yuDebug.getMod3PreviewState());
}
async function traverse(page,source,dir){
 // Real player input from the real runtime spawn. No setup teleport precedes or interrupts the walk.
 const points=source.review.protectedRoutes[0].waypoints,total=points.slice(1).reduce((n,[x,y],i)=>n+Math.abs(x-points[i][0])+Math.abs(y-points[i][1]),0);
 const start=await page.evaluate(()=>({x:window.__yuDebug.state.player.x,y:window.__yuDebug.state.player.y}));
 assert.deepEqual([Math.floor(start.x),Math.floor(start.y)],points[0],`${source.id}: runtime spawn must equal the authored entry`);
 const samples=[],shots=[],marks=[['approach-1',.34],['approach-2',.68]];let travelled=0,last=start;
 const take=async(name,fraction)=>{
  const file=path.join(dir,`${name}.jpg`);await page.evaluate(()=>{const s=window.__yuDebug.state;s.enemies=[];if(s.stairs)s.stairs.active=false;window.advanceTime(250);});
  await page.locator('#game').screenshot({path:file,type:'jpeg',quality:88});
  const p=await page.evaluate(()=>({x:window.__yuDebug.state.player.x,y:window.__yuDebug.state.player.y,zoom:window.__yuDebug.state.camera.zoom}));
  shots.push({name,file:path.relative(REPORT,file),sha256:sha(await readFile(file)),player:{x:+p.x.toFixed(2),y:+p.y.toFixed(2)},zoom:p.zoom,routeFraction:fraction,method:'real keyboard walk from the real spawn; no teleport'});
 };
 for(let i=1;i<points.length;i++){
  const [px,py]=points[i-1],[tx,ty]=points[i],axis=px===tx?'y':'x',target=(axis==='x'?tx:ty)+.5;
  const sign=Math.sign(axis==='x'?tx-px:ty-py),key=axis==='x'?(sign>0?'ArrowRight':'ArrowLeft'):(sign>0?'ArrowDown':'ArrowUp');
  for(let step=0;step<500;step++){
   const p=await page.evaluate(()=>({x:window.__yuDebug.state.player.x,y:window.__yuDebug.state.player.y}));
   const remaining=(target-p[axis])*sign;if(remaining<.18)break;
   await page.keyboard.down(key);
   const result=await page.evaluate(ms=>{let s=window.__yuDebug.state;s.enemies=[];if(s.stairs)s.stairs.active=false;window.advanceTime(ms);let p=s.player;return {x:p.x,y:p.y,blocked:!!s.map.worldMap.collisionAt(Math.floor(p.x),Math.floor(p.y)),screen:s.screen};},Math.min(100,remaining/5*1000));
   await page.keyboard.up(key);assert.equal(result.blocked,false);assert.equal(result.screen,'playing');samples.push(result);
   travelled+=Math.hypot(result.x-last.x,result.y-last.y);last=result;
   if(marks.length&&travelled/total>=marks[0][1]){const [name,f]=marks.shift();await take(name,f);}
  }
  const p=await page.evaluate(()=>({x:window.__yuDebug.state.player.x,y:window.__yuDebug.state.player.y}));assert.ok(Math.abs(p[axis]-target)<.8,`${source.id} movement segment ${i}`);
 }
 await take('landmark',1);
 const end=await page.evaluate(()=>({x:window.__yuDebug.state.player.x,y:window.__yuDebug.state.player.y}));
 return {method:'Playwright keyboard arrows + deterministic advanceTime from the real runtime spawn; no setup teleport before or during the traversal',plannedRoute:points,start,end,samples:samples.length,allSampleCellsPassable:samples.every(p=>!p.blocked),observedDisplacement:Math.hypot(end.x-start.x,end.y-start.y),routeCells:total,shots,performanceCertification:false};
}
async function main(){
 await mkdir(REPORT,{recursive:true});
 const computed=await generateRuntimeRelease({root:ROOT}),tracked=JSON.parse(await readFile(path.join(ROOT,'runtime-release.json'),'utf8'));
 const releaseMismatch=computed.files.filter(f=>tracked.files[f.path]!==f.sha256).map(f=>f.path);
 const server=diagnostic?await diagnosticServer():await startServer({root:ROOT,port:PORT});
 const browser=await chromium.launch({headless:true,executablePath:process.env.FULL_MAP_BROWSER||'/usr/bin/chromium',args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--autoplay-policy=no-user-gesture-required']});
 const context=await browser.newContext({viewport,serviceWorkers:'block'}),page=await context.newPage();page.setDefaultTimeout(120000);
 const errors={page:[],console:[],failedResponses:[]};
 page.on('pageerror',e=>errors.page.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.console.push(m.text());});page.on('response',r=>{if(r.status()>=400)errors.failedResponses.push({url:r.url(),status:r.status()});});
 const {sources}=expectedFiles(),{bytes}=await archive();
 const applicationFiles=computed.files.map(f=>({path:f.path,bytes:f.bytes,sha256:f.sha256}));
 const summary={gate:'FM-22',capturedAt:new Date().toISOString(),captureSourceCommit:head(),applicationBaselineCommit:'8c2cbf4ac9faef7cb53a66b8402d04b10ab48c0f',sourceTreeHash:sha(JSON.stringify(applicationFiles)),runtimeFiles:applicationFiles,archiveSha256:sha(bytes),viewport,platform:{os:os.platform(),release:os.release(),arch:os.arch()},diagnosticStaticServer:diagnostic,productionServerCertified:false,releaseIdentity:{trackedBuildId:tracked.buildId,actualSourceBuildId:computed.buildId,staleFiles:releaseMismatch,repairPerformed:false},physicalAndroid:null,desktopHardwareCertification:null,maps:[],errors};
 try{
  await page.goto(`http://127.0.0.1:${PORT}/`,{waitUntil:'networkidle'});await page.waitForFunction(()=>window.__yuDebug?.state?.modulesReady===true);
  await page.mouse.click(640,360);await page.evaluate(()=>{window.confirm=()=>true;});
  summary.browser=await browser.version();summary.userAgent=await page.evaluate(()=>navigator.userAgent);
  summary.renderer=await page.evaluate(()=>{const c=document.createElement('canvas'),g=c.getContext('webgl');if(!g)return null;let e=g.getExtension('WEBGL_debug_renderer_info');return {vendor:e?g.getParameter(e.UNMASKED_VENDOR_WEBGL):null,renderer:e?g.getParameter(e.UNMASKED_RENDERER_WEBGL):null,classification:'software / SwiftShader; diagnostic content evidence only'};});
  await page.evaluate(async({b64,name})=>{const b=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));return window.__yuDebug.importModFile(new File([b],name));},{b64:bytes.toString('base64'),name:`${PACK}.yuactionmod`});
  summary.runtimeProvenance=await page.evaluate(()=>window.__yuDebug.getRuntimeBuildInfo());
  for(const source of sources.filter(s=>!only||only.includes(s.id))){
   const q=`${PACK}:${source.id}`,dir=path.join(REPORT,source.id);await mkdir(dir,{recursive:true});
   const selected=await page.evaluate(id=>window.__yuDebug.selectGenerationType('fixed-map',id),q);assert.ok(selected>=0);
   await page.evaluate(()=>window.__yuDebug.start({seed:22}));
   await page.waitForFunction(()=>window.__yuDebug.state.screen==='playing'&&window.__yuDebug.state.map?.worldMap);
   const spawn=await page.evaluate(()=>({x:window.__yuDebug.state.player.x,y:window.__yuDebug.state.player.y}));
   await page.evaluate(()=>{let s=window.__yuDebug.state;s.enemies=[];if(s.stairs)s.stairs.active=false;window.advanceTime(1500);});
   await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).map?.mod3VisualReady===true);
   // First screen exactly as the player sees it: no teleport, no camera override.
   const spawnFile=path.join(dir,'spawn.jpg');await page.locator('#game').screenshot({path:spawnFile,type:'jpeg',quality:88});
   const spawnShot={name:'spawn',file:path.relative(REPORT,spawnFile),sha256:sha(await readFile(spawnFile)),player:spawn,zoom:await page.evaluate(()=>window.__yuDebug.state.camera.zoom),method:'first frame after the real runtime spawn; no teleport, no camera change'};
   const traversal=await traverse(page,source,dir);assert.ok(traversal.observedDisplacement>=5);
   // Composition views use a setup teleport and are labelled as such; they never stand in for the walk above.
   const shots=[];
   for(const [name,[x,y,zoom]]of Object.entries(source.review.shots)){
    const file=path.join(dir,`${name}.jpg`);await shot(page,file,{x:x+.5,y:y+.5,zoom});shots.push({name,file:path.relative(REPORT,file),sha256:sha(await readFile(file)),playerSetup:{x:x+.5,y:y+.5},zoom,method:'composition view: setup teleport and camera zoom'});
   }
   const snap=await snapshot(page),resource=JSON.parse(await readFile(path.join(ROOT,`generated/fixed-map-200/${PACK}/maps/${source.id}.json`),'utf8')),derived=derivedCollision(resource),{width,height}=resource.space;
   const blocked=(x,y)=>!!snap.collision[y*width+x],review=analyzeReview(width,height,blocked,source.review);
   assert.equal(review.pass,true);assert.equal(snap.gridAgrees,true);assert.equal(snap.fixedTile,true);assert.equal(snap.visualReady,true);
   let mismatches=0;for(let i=0;i<width*height;i++){if(snap.collision[i]!==derived.blocked[i])mismatches++;if(snap.terrain[i]!== (resource.tileMap.terrain[i]===2?'wall':'floor'))mismatches++;}
   assert.equal(mismatches,0);assert.equal(snap.resolver.atlasFailedFallbacks,0);assert.equal(snap.resolver.unresolvedBindings,0);
   const overlay=collisionOverlayPng({width,height,blockedAt:blocked,terrainAt:(x,y)=>snap.terrain[y*width+x],objectAt:(x,y)=>derived.objectKind[y*width+x],decorationAt:(x,y)=>resource.tileMap.decoration[y*width+x]>0},source.review);
   await writeFile(path.join(dir,'collision-overlay.png'),overlay);
   const modPreview=await preview(page,q,dir);
   const {collision,terrain,...diagnostics}=snap;
   const record={canonicalId:source.canonicalId,displayName:source.name,qualifiedId:q,captureSourceCommit:head(),entryEqualsRuntimeSpawn:true,spawnShot,sourceSha256:sha(await readFile(path.join(ROOT,`art/fixed-map-200/fm22-space-sci-fi/${source.id}/layout.json`))),mapSha256:sha(await readFile(path.join(ROOT,`generated/fixed-map-200/${PACK}/maps/${source.id}.json`))),spawn,traversal,diagnostics,review,mismatches,shots,modPreview,collisionRows:Array.from({length:height},(_,y)=>collision.slice(y*width,(y+1)*width).join('')),collisionOverlayLegend:COLLISION_OVERLAY_LEGEND,certification:'Diagnostic actual-game content evidence; baseline release metadata stale; physical Android and hardware certification absent.'};
   await writeFile(path.join(dir,'gameplay-diagnostics.json'),json(record));summary.maps.push({id:source.id,canonicalId:source.canonicalId,displayName:source.name,dimensions:{width,height},spawn,spawnShot,traversal,diagnosticsFile:`${source.id}/gameplay-diagnostics.json`,mismatches,shots});
   console.log(`${source.canonicalId}: actual game, input traversal, renderer ready, collision PASS`);
   await page.evaluate(()=>window.__yuDebug.returnToTitle());
  }
  const sheet=await context.newPage();await sheet.setViewportSize({width:1600,height:1280});
  // Three pack sheets: Sandbox overviews, real first screens (spawn) and the real-walk landmark views.
  for(const [file,image,caption] of [['contact-sheet.jpg','overview.jpg','Sandbox overview'],['gameplay-contact-sheet.jpg','spawn.jpg','real spawn: first screen'],['landmark-contact-sheet.jpg','landmark.jpg','after a real keyboard walk to the landmark']]){
   const cards=await Promise.all(summary.maps.map(async m=>{const data=(await readFile(path.join(REPORT,m.id,image))).toString('base64');return `<article><header>${m.canonicalId} ${m.displayName} — ${caption}</header><img src="data:image/jpeg;base64,${data}"></article>`;}));
   await sheet.setContent(`<style>body{margin:0;background:#080e1b;color:#c7dfef;font:16px sans-serif;padding:12px;display:grid;grid-template-columns:1fr 1fr;gap:8px}article{margin:0;background:#17283a}header{padding:5px}img{width:100%;display:block}</style>${cards.join('')}`);
   await sheet.screenshot({path:path.join(REPORT,file),type:'jpeg',quality:90,fullPage:true});
  }
  await sheet.close();
 }finally{
  summary.evidenceFiles=Object.fromEntries(await Promise.all((await listFiles(REPORT)).filter(f=>/\.(jpg|png)$/.test(f)).map(async f=>[f,{bytes:(await stat(path.join(REPORT,f))).size,sha256:sha(await readFile(path.join(REPORT,f)))}])));
  await writeFile(path.join(REPORT,'capture-summary.json'),json(summary));
  await context.close();await browser.close();await new Promise(r=>server.close(r));
 }
 assert.deepEqual(errors.page,[]);assert.deepEqual(errors.console,[]);assert.deepEqual(errors.failedResponses,[]);
 console.log(`FM-22 captured ${summary.maps.length} maps; errors=0`);
}
await main();
