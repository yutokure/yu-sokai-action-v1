// The sole T22-W02 original atlas admission. No generic media capability.
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
const SOURCE='authoring/mme/content/assets/t22-world02/hyphal-surfaces-v1.png',PACKAGE='assets/mme/t22/hyphal-surfaces-v1.png',SHA='3672fe9476c6e475488f994e6e5fde48564687ed63f95d707e2199258afbd3f6';
const fail=m=>{const e=Error('T22-W02 atlas: '+m);e.code='E_MICROSCOPIC_ASSET';throw e;};
export async function materializeHyphalVisualAssets(doc,model,{readFile=fs.readFile}={}){
 const scene=doc.categoryVisuals?.visualScenes?.find(s=>s.id==='t22-w02-hyphal-web-v3');if(!scene)return;
 if(doc.categoryId!=='T22'||!doc.worlds.some(w=>w.logicalWorldId==='mme-22-02'&&w.microscopicContent?.world==='W02'))fail('exact World02 owner required');
 const sets=doc.categoryVisuals.surfaceTreatmentSets.filter(s=>scene.surfaceTreatmentSets.includes(s.id)),sprites=sets.flatMap(s=>s.entries.filter(e=>e.sprite).map(e=>e.sprite));
 if(sprites.length!==8||sprites.some(s=>s.asset!==PACKAGE||s.frameWidth!==64||s.frameHeight!==64||!Number.isInteger(s.frame)||s.frame<0||s.frame>7)||new Set(sprites.map(s=>s.frame)).size!==8)fail('exact owned atlas path/eight bounded frame references required');
 const bytes=await readFile(SOURCE),sha=createHash('sha256').update(bytes).digest('hex');if(sha!==SHA||bytes.length>65536||bytes.subarray(0,8).toString('hex')!=='89504e470d0a1a0a'||bytes.readUInt32BE(16)!==512||bytes.readUInt32BE(20)!==64)fail('source bytes/SHA/dimensions differ');
 if(model.files.some(([p])=>p===PACKAGE))fail('asset path collision');
 const manifest=JSON.parse(await readFile('authoring/mme/content/assets/t22-world02/atlas.json','utf8'));if(manifest.sha256!==SHA||manifest.source!==SOURCE||manifest.packagePath!==PACKAGE||manifest.frameCount!==8||manifest.width!==512||manifest.height!==64)fail('original artwork provenance pins differ');
 model.manifest.description+=' Original World02 surface atlas '+SHA+'; '+manifest.license+'; source tools/mme-g22/build-hyphal-surfaces.mjs and authoring/mme/content/assets/t22-world02/atlas.json (512x64, eight64px frames).';
 model.files.find(([p])=>p==='manifest.json')[1]=JSON.stringify(model.manifest,null,2)+'\n';
 model.files.push([PACKAGE,bytes]);model.files.sort((a,b)=>a[0].localeCompare(b[0]));model.hyphalAtlas={source:SOURCE,path:PACKAGE,sha256:sha,bytes:bytes.length,frameCount:8};
}
