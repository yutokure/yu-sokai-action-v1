// FM-19 review-only sheets composed from preserved, unmodified evidence images.
import {readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {REPORT,json} from './build.mjs';
import {designs} from './design.mjs';
import {sha} from './qa.mjs';
const {chromium}=await import(process.env.FM19_PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({executablePath:process.env.FM19_CHROMIUM||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-gpu']});
const page=await browser.newPage({viewport:{width:1920,height:520}}),metadata=[];
try{for(const [name,file,type]of [['representative-contact-sheet.jpg','representative.jpg','jpeg'],['collision-contact-sheet.jpg','collision-overlay.png','jpeg'],['game-collision-contact-sheet.jpg','game-collision.jpg','jpeg']]){
 const cards=[];for(const s of designs()){const b=await readFile(path.join(REPORT,s.id,file));cards.push(`<article><div>${s.canonicalId}　${s.name}</div><img src="data:image/${file.endsWith('.png')?'png':'jpeg'};base64,${b.toString('base64')}"></article>`);}
 await page.setContent(`<html><style>body{margin:0;background:#101827;color:white;font:16px sans-serif;display:grid;grid-template-columns:repeat(5,384px)}article div{height:44px;padding:8px;box-sizing:border-box;background:#25354c}img{width:384px;height:216px;object-fit:contain}</style><body>${cards.join('')}</body></html>`);await page.screenshot({path:path.join(REPORT,name),type,quality:90});metadata.push({file:name,sha256:sha(await readFile(path.join(REPORT,name))),sources:designs().map(s=>s.id+'/'+file)});
}await writeFile(path.join(REPORT,'review-sheets.json'),json(metadata));}finally{await browser.close();}
