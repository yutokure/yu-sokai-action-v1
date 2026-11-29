// Actual app rendering and keyboard smoke. No performance/device certification.
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {startBoundSourceServer,sourceIdentityFor} from '../../../work/browser-runtime/vtr-g-source-server.mjs';
import {leaveMapToTitle} from '../../../tools/fixed-map-200/fm07-browser-navigation.mjs';
import {compileLayout,derivedCollision} from '../../../tools/fixed-map-200/layout-compiler.mjs';
import {analyzeReview,shortestPath} from '../../../tools/fixed-map-200/map-qa.mjs';
import {ROOT,OUT,REPORT,json} from './build.mjs';
import {designs} from './design.mjs';
import {archive,sha} from './qa.mjs';
const {chromium}=await import(process.env.FM19_PLAYWRIGHT_MODULE||'playwright');
const captureCommit=execFileSync('git',['rev-parse','HEAD'],{cwd:ROOT,encoding:'utf8'}).trim();
const captureTree=execFileSync('git',['rev-parse','HEAD^{tree}'],{cwd:ROOT,encoding:'utf8'}).trim();
const server=await startBoundSourceServer({root:ROOT,port:4199,identity:sourceIdentityFor({sourceCommit:captureCommit,sourceTree:captureTree})});
const browser=await chromium.launch({executablePath:process.env.FM19_CHROMIUM||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--autoplay-policy=no-user-gesture-required']});
const context=await browser.newContext({viewport:{width:1280,height:720},deviceScaleFactor:1,serviceWorkers:'block'});
const page=await context.newPage();page.setDefaultTimeout(120000);
const summary={gate:'FM-19',capturedAt:new Date().toISOString(),captureSourceCommit:execFileSync('git',['rev-parse','HEAD'],{cwd:ROOT,encoding:'utf8'}).trim(),captureHarnessSha256:sha(await readFile(new URL(import.meta.url))),viewport:{width:1280,height:720,dpr:1},os:'Linux managed cloud',classification:'SOFTWARE_RENDERER_CONTENT_SMOKE_ONLY',physicalAndroid:false,performanceCertification:false,serverMode:'Existing read-only bound source server; normal server blocked by baseline stale release artifacts; no runtime patches or regenerated shared metadata.',enemyIsolation:'Enemies removed for map traversal/composition, not combat certification.',cameraPolicy:'Camera/player placed on collision-valid cells before views and before keyboard segment; no teleport during movement segment.',maps:[],errors:[],httpErrors:[],imports:[]};
page.on('response',r=>{if(r.status()>=400)summary.httpErrors.push({status:r.status(),url:r.url()});});
page.on('pageerror',e=>summary.errors.push({type:'pageerror',message:String(e)}));page.on('console',m=>{if(m.type()==='error')summary.errors.push({type:'console',message:m.text()});});
async function locate(x,y,zoom){await page.evaluate(({x,y,zoom})=>{const s=window.__yuDebug.state;s.enemies=[];if(s.stairs)s.stairs.active=false;s.player.x=x+.5;s.player.y=y+.5;s.player.hp=s.player.maxHp;s.camera.x=x+.5;s.camera.y=y+.5;s.camera.zoom=zoom;window.advanceTime(500);},{x,y,zoom});}
async function shot(dir,name,x,y,zoom){await locate(x,y,zoom);await page.locator('#game').screenshot({path:path.join(dir,name+'.jpg'),type:'jpeg',quality:88});}
async function importPackage(name,bytes){const result=await page.evaluate(async({name,b64})=>window.__yuDebug.importModFile(new File([Uint8Array.from(atob(b64),x=>x.charCodeAt(0))],name),{confirmLarge:true}),{name,b64:bytes.toString('base64')});summary.imports.push({name,sha256:sha(bytes),bytes:bytes.length,result});}
try{
 await page.goto('http://127.0.0.1:4199/',{waitUntil:'networkidle'});await page.waitForFunction(()=>window.__yuDebug?.state?.modulesReady===true);await page.mouse.click(640,360);await page.evaluate(()=>{window.confirm=()=>true;});
 summary.environment=await page.evaluate(()=>{const c=document.createElement('canvas'),gl=c.getContext('webgl'),e=gl?.getExtension('WEBGL_debug_renderer_info');return {userAgent:navigator.userAgent,browserRenderer:e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):null,runtimeBuildId:window.__yuDebug.runtimeBuildId};});
 for(const [dir,name]of [[path.join(ROOT,'generated/yu-standard-tiles'),'yu-standard-tiles.yuactionmod'],[OUT,'fixed-map-200-fm19.yuactionmod']]){const a=await archive(dir,name);await importPackage(name,a.bytes);}
 for(const s of designs().filter(s=>!process.env.FM19_ONLY||process.env.FM19_ONLY.split(',').includes(s.id))){
  const id='fixed-map-200-fm19:'+s.id,dir=path.join(REPORT,s.id);await mkdir(dir,{recursive:true});
  assert.ok(await page.evaluate(id=>window.__yuDebug.selectGenerationType('fixed-map',id),id)>=0);
  await page.evaluate(()=>window.__yuDebug.start({seed:19}));await page.waitForFunction(()=>window.__yuDebug.state.screen==='playing'&&window.__yuDebug.state.map?.worldMap);await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).map?.mod3VisualReady===true);
  const snapshot=await page.evaluate(()=>{const s=window.__yuDebug.state,w=s.map.worldMap,collision=[],terrain=[];for(let y=0;y<s.map.height;y++)for(let x=0;x<s.map.width;x++){collision.push(w.collisionAt(x,y)?1:0);terrain.push(w.tileAt(x,y).terrainKind);}return {width:s.map.width,height:s.map.height,spawn:{x:s.player.x,y:s.player.y},id:s.map.generationType,collision,terrain,fixedTile:w.fixedTile};});
  const resource=compileLayout(s),derived=derivedCollision(resource),blockedAt=(x,y)=>Boolean(snapshot.collision[y*snapshot.width+x]);
  assert.equal(snapshot.fixedTile,true);assert.equal(snapshot.width,resource.space.width);assert.equal(snapshot.height,resource.space.height);assert.equal(blockedAt(Math.floor(snapshot.spawn.x),Math.floor(snapshot.spawn.y)),false);
  assert.deepEqual(snapshot.collision,[...derived.blocked]);for(let i=0;i<snapshot.terrain.length;i++)assert.equal(snapshot.terrain[i],resource.tileMap.terrain[i]===2?'wall':'floor');
  const analysis=analyzeReview(snapshot.width,snapshot.height,blockedAt,s.review);assert.equal(analysis.pass,true);
  const {entry,primaryLandmarkAccess:p}=s.review.anchors;
  await shot(dir,'entry',entry.x,entry.y,.72);await shot(dir,'representative',p.x,p.y,.65);
  // A full-map gameplay view; camera remains at a passable centre-near cell.
  const spawn={x:Math.floor(snapshot.spawn.x),y:Math.floor(snapshot.spawn.y)};
  await shot(dir,'overview',spawn.x,spawn.y,Math.min(22/snapshot.width,13/snapshot.height));
  // Actual control smoke along a straight, collision-valid portion >= 10 tiles.
  const route=shortestPath(snapshot.width,snapshot.height,blockedAt,entry,p),runs=[];
  let begin=0;for(let i=1;i<route.length;i++){if(i===route.length-1||(route[i+1][0]-route[i][0])!==(route[i][0]-route[i-1][0])||(route[i+1][1]-route[i][1])!==(route[i][1]-route[i-1][1])){runs.push([route[begin],route[i]]);begin=i;}}
  const segment=runs.sort((a,b)=>(Math.abs(b[1][0]-b[0][0])+Math.abs(b[1][1]-b[0][1]))-(Math.abs(a[1][0]-a[0][0])+Math.abs(a[1][1]-a[0][1])))[0];
  const [a,b]=segment,dx=Math.sign(b[0]-a[0]),dy=Math.sign(b[1]-a[1]),length=Math.abs(b[0]-a[0])+Math.abs(b[1]-a[1]);
  await locate(a[0],a[1],.72);const key=dx>0?'ArrowRight':dx<0?'ArrowLeft':dy>0?'ArrowDown':'ArrowUp';
  const before=await page.evaluate(()=>({x:window.__yuDebug.state.player.x,y:window.__yuDebug.state.player.y}));const movementStart=Date.now();await page.keyboard.down(key);try{await page.waitForFunction(({before,target})=>{const p=window.__yuDebug.state.player;return Math.hypot(p.x-before.x,p.y-before.y)>=target;},{before,target:Math.min(6,length-1)},{timeout:30000});}finally{await page.keyboard.up(key);}const elapsedMs=Date.now()-movementStart;
  const after=await page.evaluate(()=>({x:window.__yuDebug.state.player.x,y:window.__yuDebug.state.player.y}));const displacement=Math.hypot(after.x-before.x,after.y-before.y);assert.ok(displacement>=Math.min(5,length-1),s.id+' keyboard movement '+displacement);assert.equal(blockedAt(Math.floor(after.x),Math.floor(after.y)),false);
  await page.locator('#game').screenshot({path:path.join(dir,'traversal.jpg'),type:'jpeg',quality:85});
  const diagnostics=await page.evaluate(()=>{const s=window.__yuDebug.state,t=JSON.parse(window.render_game_to_text());return {visualReady:t.map?.mod3VisualReady,scene:t.map?.mod3VisualScene,activeScenes:t.map?.mod3ActiveScenes,resolver:s.map.visualResolver.diagnosticsSnapshot(),player:{x:s.player.x,y:s.player.y}};});assert.equal(diagnostics.visualReady,true);assert.ok(diagnostics.resolver.renderPathCounts.atlas>0);assert.equal(diagnostics.resolver.atlasFailedFallbacks,0);
  // Game-owned full-map preview/collision overlay, separate from authoring PNG.
  await leaveMapToTitle(page);await page.evaluate(()=>window.__yuDebug.openSandbox());
  const selected=await page.evaluate(async id=>{const d=window.__yuDebug,s=d.state;s.sandbox.modManagerIndex=d.getMod3Packages().packages.findIndex(p=>p.id==='fixed-map-200-fm19');s.sandbox.modPreviewIndex=10+Number(id.slice(-2))-1;await d.previewSelectedMod3();const t=d.getMod3PreviewState().target;return t?.type==='fixedMap'&&t.id===id;},id);assert.equal(selected,true);
  await page.waitForFunction(()=>window.__yuDebug.getMod3PreviewState().visualReady===true);
  await page.evaluate(()=>{const s=window.__yuDebug.state.sandbox;s.modManagerOpen=false;s.enemies=[];s.stairs=null;s.showCollision=false;window.advanceTime(400);});await page.locator('#game').screenshot({path:path.join(dir,'game-preview.jpg'),type:'jpeg',quality:88});
  await page.evaluate(()=>{window.__yuDebug.state.sandbox.showCollision=true;window.advanceTime(200);});await page.locator('#game').screenshot({path:path.join(dir,'game-collision.jpg'),type:'jpeg',quality:88});
  // Close sandbox into title using existing title transitions.
  await page.evaluate(()=>{window.__yuDebug.state.sandbox.showCollision=false;});
  await page.keyboard.press('Escape');await page.waitForFunction(()=>window.__yuDebug.state.screen==='title');
  const record={id,spawn:snapshot.spawn,analysis,collisionMismatches:0,terrainMismatches:0,diagnostics,traversal:{method:'Actual keyboard until >=6 tiles or segment end minus 1; bounded 30s; not FM-07 performance window',elapsedMs,plannedStraightSegment:{from:a,to:b,length},before,after,displacement},screenshots:{}};
  for(const name of ['entry','representative','overview','traversal','game-preview','game-collision'])record.screenshots[name]={file:s.id+'/'+name+'.jpg',sha256:sha(await readFile(path.join(dir,name+'.jpg')))};
  summary.maps.push(record);await writeFile(path.join(dir,'gameplay-diagnostics.json'),json(record));console.log(s.id+' atlas='+diagnostics.resolver.renderPathCounts.atlas+' fallback=0 moved='+displacement.toFixed(2));
 }
 const sheet=await context.newPage();await sheet.setViewportSize({width:1920,height:520});const cards=[];
 for(const s of designs().filter(s=>summary.maps.some(m=>m.id.endsWith(s.id)))){const b=await readFile(path.join(REPORT,s.id,'overview.jpg'));cards.push(`<div><div class="label">${s.canonicalId}　${s.name}</div><img src="data:image/jpeg;base64,${b.toString('base64')}"></div>`);}
 await sheet.setContent(`<html><style>body{margin:0;background:#111827;color:#fff;font:17px sans-serif;display:grid;grid-template-columns:repeat(5,384px)}img{width:384px;height:216px;object-fit:contain;object-position:center} .label{height:44px;padding:8px;box-sizing:border-box;background:#25354c}</style><body>${cards.join('')}</body></html>`);await sheet.screenshot({path:path.join(REPORT,'contact-sheet.jpg'),type:'jpeg',quality:90});await sheet.close();
 assert.equal(summary.errors.filter(e=>e.type==='pageerror').length,0,json(summary.errors));summary.status=summary.errors.length?'CONTENT_RENDER_COLLISION_SMOKE_PASS_WITH_BASELINE_CONSOLE_ERRORS':'CONTENT_BROWSER_SMOKE_PASS';
}finally{await writeFile(path.join(REPORT,'browser-summary.json'),json(summary));await browser.close();await server.close();}
