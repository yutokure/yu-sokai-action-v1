// A labelled Core asset preview ONLY. Never bypass the standard server freshness
// guard to obtain purported gameplay screenshots from this blocked baseline.
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { ROOT, sources, json } from './build.mjs';
import { ROOTS, PACK } from './design.mjs';
import { hash } from './qa.mjs';

async function main() {
  const server=createServer(async(req,res)=>{
    try {
      const relative=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\/+/,''),target=path.resolve(ROOT,relative);
      if(!target.startsWith(ROOT+path.sep)||!(relative.startsWith('src/')||relative.startsWith(ROOTS.source+'/')))throw Error('outside preview read-set');
      const bytes=await readFile(target);res.writeHead(200,{'Content-Type':target.endsWith('.html')?'text/html; charset=utf-8':'text/javascript; charset=utf-8'});res.end(bytes);
    }catch{res.writeHead(404);res.end();}
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const browser=await chromium.launch({headless:true,executablePath:process.env.FULL_MAP_BROWSER||'/usr/bin/chromium',args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader']});
  const errors=[],context=await browser.newContext({viewport:{width:1440,height:1400},deviceScaleFactor:1,serviceWorkers:'block'}),page=await context.newPage();
  page.on('pageerror',e=>errors.push(String(e)));
  try {
    await page.goto(`http://127.0.0.1:${server.address().port}/${ROOTS.source}/preview.html`);
    await page.waitForFunction(()=>window.previewReady===true);
    const environment=await page.evaluate(()=>{const gl=document.createElement('canvas').getContext('webgl'),extension=gl?.getExtension('WEBGL_debug_renderer_info');return{userAgent:navigator.userAgent,renderer:extension?gl.getParameter(extension.UNMASKED_RENDERER_WEBGL):null};});
    const rows=[];
    for(const source of await sources()) {
      const directory=path.join(ROOT,ROOTS.report,source.id);await mkdir(directory,{recursive:true});
      const resource=JSON.parse(await readFile(path.join(ROOT,ROOTS.pack,'maps',`${source.id}.json`),'utf8'));
      const shots=[];
      for(const view of ['overview','landmark','entry']) {
        const metadata=await page.evaluate(({source,resource,view})=>window.drawFm20(source,resource,view),{source,resource,view});
        const file=path.join(directory,`asset-preview-${view}.png`);
        await page.locator('#preview').screenshot({path:file});
        shots.push({view,file:path.relative(ROOT,file),sha256:hash(await readFile(file)),...metadata});
      }
      rows.push({id:source.id,name:source.name,authoringSha256:hash(await readFile(path.join(ROOT,ROOTS.source,source.id,'layout.json'))),mapSha256:hash(await readFile(path.join(ROOT,ROOTS.pack,'maps',`${source.id}.json`))),shots});console.log(`${source.id} labelled asset previews captured`);
    }
    const sheet=await context.newPage();await sheet.setViewportSize({width:1200,height:1900});
    const panels=await Promise.all(rows.map(async row=>{
      const bytes=await readFile(path.join(ROOT,row.shots[0].file));
      return `<div><strong>${row.id.toUpperCase()} · ${row.name}</strong><img src="data:image/png;base64,${bytes.toString('base64')}"></div>`;
    }));
    await sheet.setContent(`<style>*{box-sizing:border-box}body{margin:0;background:#111e28;color:#e7e7dd;font:18px sans-serif}h1{margin:18px;font-size:24px}p{margin:18px;color:#efb394}main{display:grid;grid-template-columns:1fr 1fr;gap:12px;padding:12px}div{height:344px;background:#1e303a;border:1px solid #4e6873;padding:8px}strong{display:block;height:26px}img{width:100%;height:294px;object-fit:contain}</style><h1>FM-20 · Industrial & Infrastructure · NON-SHIPPING DRAFT</h1><p>CORE ASSET PREVIEWS — NOT GAMEPLAY / Lighting and game renderer remain unverified.</p><main>${panels.join('')}</main>`);
    await sheet.screenshot({path:path.join(ROOT,ROOTS.report,'asset-preview-contact-sheet.png'),fullPage:true});
    if(errors.length)throw Error(errors.join('\n'));
    const captureSourceCommit=execFileSync('git',['rev-parse','HEAD'],{cwd:ROOT,encoding:'utf8'}).trim();
    const record={type:'CORE_ASSET_PREVIEW_ONLY',gameplay:false,certification:false,lightingApplied:false,captureSourceCommit,captureHarnessSha256:hash(await readFile(fileURLToPath(import.meta.url))),capturedAt:new Date().toISOString(),browserVersion:browser.version(),os:{platform:os.platform(),release:os.release(),arch:os.arch()},viewport:{width:1440,height:1400,dpr:1},environment,softwareRenderer:true,productionAppServer:'BLOCKED_RUNTIME_RELEASE_METADATA',pageErrors:errors,maps:rows};
    await writeFile(path.join(ROOT,ROOTS.report,'preview-evidence.json'),json(record));
  }finally{await context.close();await browser.close();await new Promise(resolve=>server.close(resolve));}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await main();
