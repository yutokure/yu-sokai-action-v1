// Bounded T14-W06 source builder. Called by the ordinary Category Builder.
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {verifySourceReplay} from './source-replay-adoption.mjs';
import {loadPipelineLibrary,loadPipelineLab,compiledLabPipeline,executeLabPipeline} from '../mega-mega-expansion/pipeline-library.mjs';
import {springPlain,springDigest,checkSpringRaw,springBasins} from '../../src/worldgen45/mme-extreme-spring-codec.js';
export const SPRING_SOURCE_FILE='authoring/mme/content/sources/t14-spring-pl24.v1.json';
export const SPRING_POOL_ID='t14-w06-pl24-source-pool-v2';
export const SPRING_BAKE_SEEDS=Object.freeze([335945455,336111754,336119673,336349324]);
export const SPRING_IMPLEMENTATIONS=Object.freeze(['authoring/mme/pipelines/pipeline-library.v1.json','src/worldgen45/field-terrain-algorithms.js','src/worldgen45/algorithm-pipeline.js','src/worldgen45/algorithm-adapters.js','src/worldgen45/algorithm-kernel-registry.js','src/worldgen45/algorithm-kernel-runtime.js','src/worldgen45/procedural-noise.js','src/worldgen45/types.js','src/worldgen45/mme-heavy-kernel-observer.js','src/worldgen45/research-algorithm-pack.js','src/mods3/runtime.js','tools/mega-mega-expansion/pipeline-library.mjs','tools/mme-g14/spring-bake.mjs','src/worldgen45/mme-extreme-spring-codec.js']);
const sha=b=>createHash('sha256').update(b).digest('hex');
import {observeHeavyKernels} from '../../src/worldgen45/mme-heavy-kernel-observer.js';
export {observeHeavyKernels} from '../../src/worldgen45/mme-heavy-kernel-observer.js';
export async function bakeSpringSource(){
 const library=await loadPipelineLibrary({contractVersion:'mme-pipeline-library-v2'}),original=library.pipelines.find(x=>x.id==='PL24'),entry=structuredClone(original);
 assert.equal(entry.executionClass,'build-time');assert.deepEqual(entry.nodes.map(n=>n.id),['terrain','hydraulic','threshold']);assert.equal(entry.nodes[0].params.roughness,.55);assert.equal(entry.nodes[0].params.displacement,.5);assert.equal(entry.nodes[1].params.steps,24);
 entry.additionalOutputs={height:{node:'terrain',port:'field',type:'scalar-field'},eroded:{node:'hydraulic',port:'field',type:'scalar-field'}};
 const inputs={};for(const p of SPRING_IMPLEMENTATIONS)inputs[p]=sha(await fs.readFile(p));
 const lab=await loadPipelineLab([entry]),observer=observeHeavyKernels(lab.runtime),templates=[];
 try{const prepared=compiledLabPipeline(lab.runtime,entry);for(const seed of SPRING_BAKE_SEEDS){const n=observer.total,{result:r}=executeLabPipeline(lab.runtime,entry,{bounds:{x:-32,y:-32,width:64,height:64},seed},prepared),rawOutputs=checkSpringRaw(springPlain(r.outputs)),typedStorage=Object.fromEntries(Object.entries(r.outputs).map(([k,v])=>[k,{arrayType:v.value.data.constructor.name,cells:v.value.data.length,bytes:v.value.data.byteLength??v.value.data.length}]));assert.equal(Object.keys(rawOutputs).length,3);assert.ok(Object.values(typedStorage).every(v=>v.cells===4096));assert.ok(Object.values(typedStorage).reduce((n,v)=>n+v.bytes,0)<=entry.budget.maxMemoryBytes);for(const [key,limit]of Object.entries(r.budget.limits))assert.ok((r.budget.usage[key]??0)<=limit);assert.ok(observer.total>n,'genuine build must execute heavy kernels');assert.equal(r.nodeOrder.join(','),'terrain,hydraulic,threshold');
 templates.push({id:`spring-pl24-${seed}`,seed,rawOutputs,basins:springBasins(rawOutputs),receipt:{execution:'build-time',sourceGeneration:r.context?.generationIdentityVersion??'legacy',consumerGeneration:'mme-generation-v2',definitionHash:r.context.definitionHash,nodeOrder:r.nodeOrder,trace:springPlain(r.trace),context:springPlain(r.context),typedStorage,work:springPlain(r.budget.usage),limits:springPlain(r.budget.limits),outputsSha256:springDigest(rawOutputs),heavyKernelCalls:observer.total-n}});}
 return {schemaVersion:'t14-spring-baked-source-v1',poolId:SPRING_POOL_ID,pipelineId:'PL24',libraryContract:'mme-pipeline-library-v2',originalEntrySha256:springDigest(original),additionalOutputContract:'t14-pl24-all-raw-exports-v1; unchanged nodes/edges/params; mask plus height and eroded',materializedPipeline:springPlain(prepared.materialized),inputHashes:inputs,bakeBounds:{x:-32,y:-32,width:64,height:64},bakeSeeds:SPRING_BAKE_SEEDS,buildHeavyCalls:{...observer.counts},templates};
 }finally{observer.restore();lab.dispose();}
}
export async function materializeSpringSource(doc){if(!doc.worlds?.some(w=>w.extremeContent?.source?.kind==='sealed-build-time'&&w.extremeContent.world==='W06'))return null;const actual=await bakeSpringSource(),bytes=await fs.readFile(SPRING_SOURCE_FILE),stored=JSON.parse(bytes);await verifySourceReplay(actual,stored,'W06');const p=doc.worlds.find(w=>w.extremeContent?.world==='W06').extremeContent.source;assert.equal(sha(bytes),p.fileSha256);assert.equal(springDigest(stored.templates),p.poolSha256);return {sourceSha256:sha(bytes),poolSha256:p.poolSha256,buildHeavyCalls:actual.buildHeavyCalls};}
