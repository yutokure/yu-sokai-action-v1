import fs from'node:fs/promises';import{createHash}from'node:crypto';
export const GRAIN_ATLAS_SHA256='b4869d09c936fcd6a9be189e3b6d3f06febef0813d68d3985676cbeeb65218b3';
export const GRAIN_ATLAS_V2_SHA256='9770d9b89b57925d83985ee415d571059f38597e2a750b78a891517016c9de9d';
export async function materializeGrainVisualAssets(doc,model,{readFile=fs.readFile}={}){
 for(const[version,frames,expected]of[['v1',4,GRAIN_ATLAS_SHA256],['v2',7,GRAIN_ATLAS_V2_SHA256]]){
  const scenes=doc.categoryVisuals?.visualScenes?.filter(s=>s.id==='t22-w04-grain-boundaries-'+version||version==='v2'&&s.id==='t22-w04-grain-boundaries-v3')??[];if(!scenes.length)continue;const fail=m=>{const e=Error('T22 grain atlas: '+m);e.code='E_MICROSCOPIC_ASSET';throw e;};
  if(doc.categoryId!=='T22'||!doc.worlds.some(w=>w.logicalWorldId==='mme-22-04'&&w.microscopicContent?.world==='W04'))fail('exact World04 owner required');
  for(const scene of scenes){
  const source=`authoring/mme/content/assets/t22-world04/grain-surfaces-${version}.png`,packagePath=`assets/mme/t22/grain-surfaces-${version}.png`,sprites=doc.categoryVisuals.surfaceTreatmentSets.filter(s=>scene.surfaceTreatmentSets.includes(s.id)).flatMap(s=>s.entries.filter(e=>e.sprite).map(e=>e.sprite));
  if(sprites.length!==frames||sprites.some(s=>s.asset!==packagePath||s.frameWidth!==64||s.frameHeight!==64||!Number.isInteger(s.frame)||s.frame<0||s.frame>=frames)||new Set(sprites.map(s=>s.frame)).size!==frames)fail('exact bounded source frames required');
  }
  const source=`authoring/mme/content/assets/t22-world04/grain-surfaces-${version}.png`,packagePath=`assets/mme/t22/grain-surfaces-${version}.png`;
  const bytes=await readFile(source),sha=createHash('sha256').update(bytes).digest('hex'),meta=JSON.parse(await readFile(`authoring/mme/content/assets/t22-world04/atlas-${version}.json`,'utf8'));if(sha!==expected||bytes.length>32768||bytes.subarray(0,8).toString('hex')!=='89504e470d0a1a0a'||bytes.readUInt32BE(16)!==frames*64||bytes.readUInt32BE(20)!==64||meta.sha256!==sha||meta.source!==source||meta.packagePath!==packagePath||meta.frameCount!==frames)fail('source SHA/dimensions/provenance differ');
  if(model.files.some(([p])=>p===packagePath))fail('path collision');model.manifest.description+=' Original World04 grain atlas '+version+' '+sha+'; '+meta.license+'.';model.files.find(([p])=>p==='manifest.json')[1]=JSON.stringify(model.manifest,null,2)+'\n';model.files.push([packagePath,bytes]);model.files.sort((a,b)=>a[0].localeCompare(b[0]));(model.grainAtlases??=[]).push({source,path:packagePath,sha256:sha,bytes:bytes.length,frameCount:frames});
 }
}
