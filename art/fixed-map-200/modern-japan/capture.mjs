// Actual application capture for FM-18; screenshot positioning is explicit.
// Keyboard traversal uses real controls. This is desktop content evidence,
// never FM-07 performance certification or physical Android evidence.
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { spawn as spawnProcess } from 'node:child_process';
import { build, ROOT, REPORT, SOURCE, json } from './build.mjs';
import { PACK } from './design.mjs';
import { makeArchives, sha256, gitHead } from './qa.mjs';
import { startServer } from '../../../server.mjs';
import { derivedCollision } from '../../../tools/fixed-map-200/layout-compiler.mjs';
import { compileLayout } from '../../../tools/fixed-map-200/layout-compiler.mjs';
import { analyzeReview, routeCells } from '../../../tools/fixed-map-200/map-qa.mjs';
const {chromium}=await import(process.env.FM18_PLAYWRIGHT || 'playwright');
const viewport={width:1280,height:720},out=REPORT;
const importBytes=(page,bytes,name)=>page.evaluate(async({b64,name})=>{
  const data=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
  return window.__yuDebug.importModFile(new File([data],name),{confirmLarge:true});
},{b64:bytes.toString('base64'),name});
async function position(page,x,y,zoom) {
  await page.evaluate(({x,y,zoom})=>{
    const s=window.__yuDebug.state;s.enemies=[];if(s.stairs)s.stairs.active=false;
    // An overview's optical centre may lie over a solid train/building. Keep
    // the actor on real floor, even when the camera frames a different centre.
    const w=s.map.worldMap,tx=Math.floor(x),ty=Math.floor(y);let floor=null;
    for(let r=0;r<Math.max(s.map.width,s.map.height)&&!floor;r++) {
      for(let dy=-r;dy<=r&&!floor;dy++)for(let dx=-r;dx<=r&&!floor;dx++) {
        if(Math.max(Math.abs(dx),Math.abs(dy))!==r)continue;
        const cx=tx+dx,cy=ty+dy;
        if(cx>0&&cy>0&&cx<s.map.width-1&&cy<s.map.height-1&&!w.collisionAt(cx,cy))floor={x:cx+.5,y:cy+.5};
      }
    }
    if(!floor)throw new Error('No screenshot floor');
    s.player.x=floor.x;s.player.y=floor.y;s.camera.x=x;s.camera.y=y;s.camera.zoom=zoom;
    window.advanceTime(800);
  },{x,y,zoom});
}
async function shot(page,file) {await page.locator('#game').screenshot({path:file,type:'jpeg',quality:88});}
const sources=await build(true),{pack,dependency}=await makeArchives();
// The baseline standard server currently rejects stale shared release metadata.
// An explicitly labelled read-only diagnostic server can still exercise actual
// game source, without regenerating/patching any shared runtime artifact.
const diagnostic=process.env.FM18_DIAGNOSTIC_STATIC==='1';
let staticProcess;
const server=diagnostic?await new Promise((resolve,reject)=>{
  staticProcess=spawnProcess('python3',['-u','-m','http.server','4198','--bind','127.0.0.1'],{cwd:ROOT,stdio:['ignore','pipe','ignore']});
  staticProcess.once('error',reject);staticProcess.stdout.once('data',()=>resolve(null));
}):await startServer({root:ROOT,port:4198});
const browser=await chromium.launch({headless:true,executablePath:process.env.FULL_MAP_BROWSER||'/usr/bin/chromium',
  args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--autoplay-policy=no-user-gesture-required']});
const context=await browser.newContext({viewport,deviceScaleFactor:1,serviceWorkers:'block'});
const page=await context.newPage();
const errors={pageErrors:[],consoleErrors:[],httpFailures:[]};
page.on('pageerror',e=>errors.pageErrors.push(String(e)));
page.on('console',m=>{if(m.type()==='error')errors.consoleErrors.push(m.text());});
page.on('response',r=>{if(r.status()>=400)errors.httpFailures.push({url:r.url(),status:r.status()});});
const summary={captureSourceCommit:gitHead(),capturedAt:new Date().toISOString(),environment:null,
  harnessSha256:sha256(await readFile(new URL(import.meta.url))),
  authoredInputs:await Promise.all(sources.map(async s=>({id:s.id,
    authoringSha256:sha256(await readFile(path.join(SOURCE,s.id,'layout.json'))),
    sceneSha256:sha256(json(s.scene))}))),
  serverMode:diagnostic?'READ_ONLY_STATIC_DIAGNOSTIC_STANDARD_STARTUP_BLOCKED':'STANDARD_SERVER',
  contentArchive:pack.record,dependencies:[dependency.record],maps:[],errors,
  limitations:['Linux software renderer: no desktop hardware/performance certification.','No physical Android device; all device performance/PSS measurements null.',
    'Enemies removed and stairs disabled to isolate map traversal; no combat certification.','Camera/player positioned for screenshots; traversal dispatches keyboard DOM events to normal game handlers and uses advanceTime fixed simulation steps after positioning, with real game collision. This is not real-time movement/performance evidence.']};
try {
  await page.goto('http://127.0.0.1:4198/',{waitUntil:'networkidle'});
  await page.waitForFunction(()=>window.__yuDebug?.state?.modulesReady===true);
  await page.mouse.click(640,360);await page.evaluate(()=>{window.confirm=()=>true;});
  summary.environment=await page.evaluate(()=>{
    const canvas=document.createElement('canvas'),gl=canvas.getContext('webgl'),ext=gl?.getExtension('WEBGL_debug_renderer_info');
    return {userAgent:navigator.userAgent,viewport:{width:innerWidth,height:innerHeight},dpr:devicePixelRatio,
      renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):null};
  });
  Object.assign(summary.environment,{os:`${os.type()} ${os.release()}`,browserVersion:browser.version(),classification:'SOFTWARE_RENDERER',hardwareCertificationEligible:false,viewport});
  const depImport=await importBytes(page,dependency.bytes,'yu-standard-tiles.yuactionmod');
  const contentImport=await importBytes(page,pack.bytes,`${PACK.id}.yuactionmod`);
  summary.importResults={dependency:depImport,content:contentImport};
  for(const source of sources) {
    const id=`${PACK.id}:${source.id}`,directory=path.join(out,source.id);await mkdir(directory,{recursive:true});
    await page.evaluate(()=>window.__yuDebug.returnToTitle());
    const index=await page.evaluate(id=>window.__yuDebug.selectGenerationType('fixed-map',id),id);assert.ok(index>=0,id);
    await page.evaluate(()=>window.__yuDebug.start({seed:18}));
    await page.waitForFunction(()=>window.__yuDebug.state.screen==='playing'&&window.__yuDebug.state.map?.worldMap);
    await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).map?.mod3VisualReady===true);
    const spawn=await page.evaluate(()=>({x:window.__yuDebug.state.player.x,y:window.__yuDebug.state.player.y}));
    const resource=compileLayout(source),derived=derivedCollision(resource),{width,height}=resource.space;
    const entry=source.review.anchors.entry,access=source.review.anchors.primaryLandmarkAccess;
    const shots=[];
    const configurations=[
      {name:'entry',x:entry.x+.5,y:entry.y+.5,zoom:.9},
      {name:'representative',x:access.x+.5,y:access.y+.5,zoom:source.id==='fm18-04'?.72:.8},
      {name:'dense',x:(source.review.anchors.secondaryLandmarks[0]?.x||access.x)+.5,y:(source.review.anchors.secondaryLandmarks[0]?.y||access.y)+.5,zoom:1},
      {name:'overview',x:width/2,y:height/2,zoom:Math.min(26/width,15/height)}
    ];
    for(const config of configurations) {
      await position(page,config.x,config.y,config.zoom);
      const file=path.join(directory,config.name+'.jpg');await shot(page,file);
      shots.push({...config,file:path.relative(ROOT,file),sha256:sha256(await readFile(file))});
    }
    // Walk the entire entry->landmark protected route via normal keyboard input.
    // Every segment is independently observed; no teleport occurs within this walk.
    await position(page,entry.x+.5,entry.y+.5,.9);
    const walk=await page.evaluate(waypoints=>{
      const s=window.__yuDebug.state,initial={x:s.player.x,y:s.player.y},samples=[];let furthest=0;
      for(const [x,y] of waypoints.slice(1)) {
        const target={x:x+.5,y:y+.5};
        for(let tries=0;tries<30;tries++) {
          const dx=target.x-s.player.x,dy=target.y-s.player.y;if(Math.hypot(dx,dy)<.28)break;
          const code=Math.abs(dx)>Math.abs(dy)?(dx>0?'ArrowRight':'ArrowLeft'):(dy>0?'ArrowDown':'ArrowUp');
          window.dispatchEvent(new KeyboardEvent('keydown',{code,key:code,bubbles:true}));
          window.advanceTime(100);
          window.dispatchEvent(new KeyboardEvent('keyup',{code,key:code,bubbles:true}));
        }
        const p={x:s.player.x,y:s.player.y};samples.push({target,observed:p});
        furthest=Math.max(furthest,Math.hypot(p.x-initial.x,p.y-initial.y));
        if(Math.hypot(p.x-target.x,p.y-target.y)>=.5)throw new Error(`keyboard traversal blocked to ${x},${y}; actual=${JSON.stringify(p)}`);
      }
      return {initial,waypoints,samples,furthest,end:{x:s.player.x,y:s.player.y}};
    },routeCells(source.review.protectedRoutes[0].waypoints).map(({x,y})=>[x,y]));
    const end=walk.end,furthest=walk.furthest;
    assert.ok(Math.hypot(end.x-access.x-.5,end.y-access.y-.5)<.5);
    const runtime=await page.evaluate(()=>{
      const s=window.__yuDebug.state,w=s.map.worldMap,collision=[],terrain=[];
      for(let y=0;y<s.map.height;y++)for(let x=0;x<s.map.width;x++) {collision.push(w.collisionAt(x,y)?1:0);terrain.push(w.tileAt(x,y).terrainKind);}
      return {collision,terrain,diagnostics:s.map.visualResolver?.diagnosticsSnapshot?.(),text:JSON.parse(window.render_game_to_text()).map};
    });
    let collisionMismatches=0,terrainMismatches=0;
    for(let i=0;i<width*height;i++){
      if(runtime.collision[i]!==derived.blocked[i])collisionMismatches++;
      if(runtime.terrain[i]!== (resource.tileMap.terrain[i]===2?'wall':'floor'))terrainMismatches++;
    }
    assert.equal(collisionMismatches,0);assert.equal(terrainMismatches,0);
    const analysis=analyzeReview(width,height,(x,y)=>runtime.collision[y*width+x]===1,source.review);assert.equal(analysis.pass,true);
    assert.equal(runtime.diagnostics.atlasFailedFallbacks,0);assert.ok(runtime.diagnostics.renderPathCounts.atlas>0);
    // Game's own full-map MOD preview and collision overlay, without renderer changes.
    await page.evaluate(()=>window.__yuDebug.openSandbox());
    const selected=await page.evaluate(async({id,pack})=>{
      const d=window.__yuDebug,s=d.state;
      s.sandbox.modManagerIndex=d.getMod3Packages().packages.findIndex(p=>p.id===pack);
      for(let i=0;i<64;i++){s.sandbox.modPreviewIndex=i;await d.previewSelectedMod3();
        const t=d.getMod3PreviewState().target;if(t?.type==='fixedMap'&&t.id===id)return t;}
      return null;
    },{id,pack:PACK.id});assert.ok(selected);
    await page.waitForFunction(()=>window.__yuDebug.getMod3PreviewState().visualReady===true);
    await page.evaluate(()=>{const s=window.__yuDebug.state.sandbox;s.modManagerOpen=false;s.enemies=[];s.stairs=null;s.showCollision=true;window.advanceTime(600);});
    const overlay=path.join(directory,'game-collision.jpg');await shot(page,overlay);
    const {collision,terrain,...diagnostics}=runtime;
    const row={canonicalId:source.canonicalId,name:source.name,qualifiedId:id,spawn,shots,
      traversal:{controls:'keyboard DOM events to normal game handlers',clock:'advanceTime fixed-step smoke, not real-time/performance evidence',plannedTiles:walk.waypoints.length-1,initial:walk.initial,end,furthestDisplacement:furthest,samples:walk.samples,arrived:true},
      collisionMismatches,terrainMismatches,analysis,diagnostics,
      collisionRows:Array.from({length:height},(_,y)=>collision.slice(y*width,(y+1)*width).join('')),
      collisionScreenshot:{file:path.relative(ROOT,overlay),sha256:sha256(await readFile(overlay))}};
    await writeFile(path.join(directory,'browser.json'),json(row));summary.maps.push(row);
    console.log(`${source.id}: real traversal ${walk.waypoints.length-1} tiles; rendered atlas + Core; screenshots saved`);
  }
  const sheet=await context.newPage();await sheet.setViewportSize({width:1600,height:1000});
  const images=await Promise.all(summary.maps.map(async m=>({id:m.canonicalId,name:m.name,
    uri:'data:image/jpeg;base64,'+(await readFile(path.join(out,m.qualifiedId.split(':')[1],'overview.jpg'))).toString('base64')})));
  await sheet.setContent('<html><style>body{margin:0;background:#111b22;color:#eee;font:18px sans-serif;display:grid;grid-template-columns:repeat(2,1fr)}figure{margin:5px;height:190px}img{width:325px;height:182px;object-fit:cover;float:left;margin-right:12px}figcaption{padding-top:40px}</style>'+images.map(i=>`<figure><img src="${i.uri}"><figcaption>${i.id}<br>${i.name}</figcaption></figure>`).join('')+'</html>');
  await sheet.locator('img').evaluateAll(imgs=>Promise.all(imgs.map(i=>i.decode())));
  await sheet.screenshot({path:path.join(out,'contact-sheet.jpg'),type:'jpeg',quality:90});
  assert.deepEqual(errors.pageErrors,[]);
  if(!diagnostic)assert.deepEqual(errors.consoleErrors,[]);
  summary.status=diagnostic?'DIAGNOSTIC_CONTENT_CAPTURE_COMPLETE_EXTERNAL_STARTUP_BLOCKER':'DESKTOP_CONTENT_CAPTURE_PASS';
} catch(error) {summary.status='CAPTURE_FAILED';summary.failure=String(error.stack||error);throw error;}
finally {await writeFile(path.join(out,'browser-summary.json'),json(summary));await context.close();await browser.close();if(server)await new Promise(r=>server.close(r));if(staticProcess)staticProcess.kill();}
