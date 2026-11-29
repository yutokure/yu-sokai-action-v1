// FM-12 content-only browser evidence. --static-preview explicitly records the
// baseline release-server blocker; it never patches or regenerates shared files.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {startServer} from '../../../server.mjs';
import {derivedCollision} from '../../../tools/fixed-map-200/layout-compiler.mjs';
import {analyzeReview,shortestPath} from '../../../tools/fixed-map-200/map-qa.mjs';
import {packages,head,sha} from './qa.mjs';
import {ROOT,OUTPUT,REPORT,json} from './build.mjs';
import {PACK,designs} from './design.mjs';
const {chromium}=await import(process.env.FM12_PLAYWRIGHT||'playwright');
const out=path.join(ROOT,REPORT),port=4192;
const staticPreview=process.argv.includes('--static-preview');
let server,officialServerError=null;
try{server=await startServer({root:ROOT,port});}catch(e){officialServerError=String(e);if(!staticPreview)throw e;}
if(!server){
 const types={'.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.html':'text/html','.png':'image/png','.svg':'image/svg+xml','.wav':'audio/wav','.ogg':'audio/ogg'};
 server=createServer(async(req,res)=>{try{const p=decodeURIComponent(new URL(req.url,`http://localhost:${port}`).pathname);const f=path.resolve(ROOT,`.${p==='/'?'/index.html':p}`);if(!f.startsWith(ROOT))throw Error('outside root');const bytes=await readFile(f);res.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream','Cache-Control':'no-store'});res.end(bytes);}catch{res.writeHead(404);res.end('Not found');}});
 await new Promise(r=>server.listen(port,'127.0.0.1',r));
}
const browser=await chromium.launch({executablePath:process.env.FM12_BROWSER||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']});
const context=await browser.newContext({viewport:{width:1280,height:720},serviceWorkers:'block'}),page=await context.newPage();
page.setDefaultTimeout(120000);const errors={pageErrors:[],consoleErrors:[]};page.on('pageerror',e=>errors.pageErrors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.consoleErrors.push(m.text());});
const summary={captureSourceCommit:head(),applicationSourceCommit:'8c2cbf4ac9faef7cb53a66b8402d04b10ab48c0f',officialServerError,evidenceClass:officialServerError?'SUPPLEMENTAL_STATIC_SERVER_GAMEPLAY':'OFFICIAL_SERVER_GAMEPLAY',physicalAndroid:false,hardwareCertification:false,rendererClass:'SOFTWARE (SwiftShader; not hardware certification)',viewport:{width:1280,height:720,dpr:1},archives:[],errors,maps:[]};
const shots=[];
async function pose(x,y,zoom){await page.evaluate(({x,y,zoom})=>{const s=window.__yuDebug.state;s.enemies=[];if(s.stairs)s.stairs.active=false;s.player.x=x;s.player.y=y;s.camera.x=x;s.camera.y=y;s.camera.zoom=zoom;window.advanceTime(500);},{x,y,zoom});}
try{
 await page.goto(`http://127.0.0.1:${port}/`,{waitUntil:'networkidle'});await page.waitForFunction(()=>window.__yuDebug?.state?.modulesReady===true);await page.mouse.click(640,360);await page.evaluate(()=>{window.confirm=()=>true;});
 summary.browser=await browser.version();summary.gpu=await page.evaluate(()=>{const g=document.createElement('canvas').getContext('webgl');const d=g?.getExtension('WEBGL_debug_renderer_info');return d?g.getParameter(d.UNMASKED_RENDERER_WEBGL):null;});
 for(const p of await packages()){
  summary.archives.push({directory:p.directory,sha256:p.sha256,bytes:p.bytes.length});
  const result=await page.evaluate(async({b64,name})=>{const b=Uint8Array.from(atob(b64),x=>x.charCodeAt(0));return window.__yuDebug.importModFile(new File([b],name),{confirmLarge:true});},{b64:p.bytes.toString('base64'),name:p.file.name});console.log('import',p.file.name,JSON.stringify(result).slice(0,300));
 }
 for(const source of designs()){
  const q=`${PACK}:${source.id}`,dir=path.join(out,source.id);await mkdir(dir,{recursive:true});
  await page.evaluate(()=>window.__yuDebug.returnToTitle());
  const index=await page.evaluate(q=>window.__yuDebug.selectGenerationType('fixed-map',q),q);assert.ok(index>=0,q);
  await page.evaluate(()=>window.__yuDebug.start({seed:12}));await page.waitForFunction(()=>window.__yuDebug.state.screen==='playing'&&window.__yuDebug.state.map?.worldMap);await page.waitForFunction(()=>JSON.parse(window.render_game_to_text()).map?.mod3VisualReady===true);
  const spawn=await page.evaluate(()=>({x:window.__yuDebug.state.player.x,y:window.__yuDebug.state.player.y}));
  await pose(spawn.x,spawn.y,1);await page.locator('#game').screenshot({path:path.join(dir,'spawn.png')});
  const entry=source.review.anchors.entry;await pose(entry.x+.5,entry.y+.5,1);await page.locator('#game').screenshot({path:path.join(dir,'entry.png')});
  const shot=source.review.capture;await pose(shot.x,shot.y,shot.zoom);await page.locator('#game').screenshot({path:path.join(dir,'representative.png')});shots.push({id:source.canonicalId,name:source.name,path:path.join(dir,'representative.png')});
  const snapshot=await page.evaluate(()=>{const s=window.__yuDebug.state,w=s.map.worldMap,{width,height}=s.map;const collision=[],terrain=[];for(let y=0;y<height;y++)for(let x=0;x<width;x++){collision.push(w.collisionAt(x,y)?1:0);terrain.push(w.tileAt(x,y).terrainKind);}return {width,height,collision,terrain,visualReady:JSON.parse(window.render_game_to_text()).map?.mod3VisualReady,diagnostics:s.map.visualResolver?.diagnosticsSnapshot?.(),audioScene:s.map.mod3?.audioScene,audioRuntime:JSON.parse(window.render_game_to_text()).map?.mod3Audio,runtimeBuildId:window.__yuDebug.runtimeBuildId};});
  const d=derivedCollision(JSON.parse(await readFile(path.join(ROOT,`generated/fixed-map-200/${PACK}/maps/${source.id}.json`),'utf8')));
  assert.deepEqual(snapshot.collision,Array.from(d.blocked));assert.ok(snapshot.terrain.every((v,n)=>v===(source.legend.wall[source.terrain[Math.floor(n/snapshot.width)][n%snapshot.width]]?'wall':'floor')));assert.equal(snapshot.diagnostics.atlasFailedFallbacks,0);assert.ok(snapshot.diagnostics.renderPathCounts.atlas>0);
  const blocked=(x,y)=>Boolean(snapshot.collision[y*snapshot.width+x]);const analysis=analyzeReview(snapshot.width,snapshot.height,blocked,source.review);assert.equal(analysis.pass,true);
  // Actual keyboard movement over a collision-valid >=10-tile route. Posing is
  // only used before the measured route and for explicitly framed screenshots.
  const route=shortestPath(snapshot.width,snapshot.height,blocked,entry,source.review.anchors.primaryLandmarkAccess);
  const movement=[];await pose(entry.x+.5,entry.y+.5,1);
  for(let n=1;n<Math.min(route.length,14);n++){
   const [tx,ty]=route[n];let before=await page.evaluate(()=>({x:window.__yuDebug.state.player.x,y:window.__yuDebug.state.player.y}));
   const dx=tx+.5-before.x,dy=ty+.5-before.y;const key=Math.abs(dx)>Math.abs(dy)?(dx>0?'ArrowRight':'ArrowLeft'):(dy>0?'ArrowDown':'ArrowUp');
   await page.keyboard.down(key);await page.evaluate(()=>window.advanceTime(120));await page.keyboard.up(key);
   const after=await page.evaluate(()=>({x:window.__yuDebug.state.player.x,y:window.__yuDebug.state.player.y}));movement.push({target:[tx,ty],key,before,after});
  }
  const movementDistance=Math.hypot(movement.at(-1).after.x-movement[0].before.x,movement.at(-1).after.y-movement[0].before.y);
  assert.ok(movementDistance>=5,`${source.id}: measured keyboard displacement must be >=5 tiles`);
  // Full-map native Sandbox MOD Preview and its native collision overlay.
  await page.evaluate(()=>window.__yuDebug.openSandbox());
  const target=await page.evaluate(async({pack,q})=>{const d=window.__yuDebug,s=d.state;s.sandbox.modManagerIndex=d.getMod3Packages().packages.findIndex(p=>p.id===pack);for(let i=0;i<32;i++){s.sandbox.modPreviewIndex=i;await d.previewSelectedMod3();const t=d.getMod3PreviewState().target;if(t?.type==='fixedMap'&&t.id===q)return t;}return null;},{pack:PACK,q});assert.ok(target);await page.waitForFunction(()=>window.__yuDebug.getMod3PreviewState().visualReady);
  await page.evaluate(()=>{const s=window.__yuDebug.state.sandbox;s.modManagerOpen=false;s.enemies=[];s.stairs=null;s.showCollision=false;window.advanceTime(500);});await page.locator('#game').screenshot({path:path.join(dir,'overview.png')});
  await page.evaluate(()=>{window.__yuDebug.state.sandbox.showCollision=true;window.advanceTime(300);});await page.locator('#game').screenshot({path:path.join(dir,'runtime-collision.png')});
  const {collision,terrain,...diagnostics}=snapshot;
  const files={};for(const name of ['spawn','entry','representative','overview','runtime-collision','collision-overlay']){const bytes=await readFile(path.join(dir,`${name}.png`));files[name]={file:`${REPORT}/${source.id}/${name}.png`,sha256:sha(bytes)};}
  const row={id:source.id,captureSourceCommit:summary.captureSourceCommit,mapSha256:sha(await readFile(path.join(ROOT,OUTPUT,'maps',`${source.id}.json`))),spawn,dimensions:{width:snapshot.width,height:snapshot.height},collisionMismatches:0,terrainMismatches:0,diagnostics,analysis,movement:{method:'keyboard + advanceTime; no teleport during route',plannedRoute:route.slice(0,14),samples:movement,observedNetDisplacement:movementDistance},files};
  await writeFile(path.join(dir,'browser.json'),json(row));summary.maps.push({id:source.id,spawn,visualReady:snapshot.visualReady,atlasFailedFallbacks:snapshot.diagnostics.atlasFailedFallbacks,movementDistance});console.log('captured',source.id,'movement',movementDistance);
 }
 const sheet=await context.newPage();await sheet.setViewportSize({width:1600,height:2370});
 for(const [name,view] of [['contact-sheet','representative'],['layout-contact-sheet','overview']]){
  const imgs=await Promise.all(shots.map(async s=>({...s,data:(await readFile(path.join(path.dirname(s.path),`${view}.png`))).toString('base64')})));
  await sheet.setContent(`<body style="margin:0;background:#10141c;color:#ddd;font:18px sans-serif;display:grid;grid-template-columns:repeat(2,800px)">${imgs.map(s=>`<div style="height:474px"><div style="height:24px;padding-left:14px">${s.id} — ${s.name}</div><img style="width:800px;height:450px" src="data:image/png;base64,${s.data}"></div>`).join('')}</body>`);await sheet.screenshot({path:path.join(out,`${name}.png`)});
 }
}finally{await writeFile(path.join(out,'browser-summary.json'),json(summary));await browser.close();await new Promise(r=>server.close(r));}
