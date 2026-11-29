// Bounded T14-W04 source builder. Called by the ordinary Category Builder.
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {verifySourceReplay} from './source-replay-adoption.mjs';
import {loadPipelineLibrary,loadPipelineLab,compiledLabPipeline,executeLabPipeline} from '../mega-mega-expansion/pipeline-library.mjs';
import {glacierPlain,glacierDigest,checkGlacierRaw} from '../../src/worldgen45/mme-extreme-glacier-codec.js';
export const GLACIER_SOURCE_FILE='authoring/mme/content/sources/t14-glacier-pl39.v1.json';
export const GLACIER_POOL_ID='t14-w04-pl39-source-pool-v1';
export const GLACIER_BAKE_SEEDS=Object.freeze([0x14040000,0x14040000+7919,0x14040000+15838,0x14040000+23757]);
export const GLACIER_IMPLEMENTATIONS=Object.freeze(['authoring/mme/pipelines/pipeline-library.v1.json','src/worldgen45/field-terrain-algorithms.js','src/worldgen45/algorithm-pipeline.js','src/worldgen45/algorithm-adapters.js','src/worldgen45/algorithm-kernel-registry.js','src/worldgen45/algorithm-kernel-runtime.js','src/worldgen45/procedural-noise.js','src/worldgen45/types.js','src/worldgen45/mme-heavy-kernel-observer.js','src/worldgen45/research-algorithm-pack.js','src/mods3/runtime.js','tools/mega-mega-expansion/pipeline-library.mjs','tools/mme-g14/glacier-bake.mjs']);
const sha=b=>createHash('sha256').update(b).digest('hex');
import {observeHeavyKernels} from '../../src/worldgen45/mme-heavy-kernel-observer.js';
export {observeHeavyKernels} from '../../src/worldgen45/mme-heavy-kernel-observer.js';
export async function bakeGlacierSource(){
 const library=await loadPipelineLibrary({contractVersion:'mme-pipeline-library-v2'}),original=library.pipelines.find(x=>x.id==='PL39'),entry=structuredClone(original);
 assert.equal(entry.executionClass,'build-time');assert.deepEqual(entry.nodes.map(n=>n.id),['terrain','thermal','threshold']);assert.equal(entry.nodes[1].params.iterations,16);
 entry.additionalOutputs={height:{node:'terrain',port:'field',type:'scalar-field'},eroded:{node:'thermal',port:'field',type:'scalar-field'}};
 const inputs={};for(const p of GLACIER_IMPLEMENTATIONS)inputs[p]=sha(await fs.readFile(p));
 const lab=await loadPipelineLab([entry]),observer=observeHeavyKernels(lab.runtime),templates=[];
 try{const prepared=compiledLabPipeline(lab.runtime,entry);for(const seed of GLACIER_BAKE_SEEDS){const n=observer.total,{result:r}=executeLabPipeline(lab.runtime,entry,{bounds:{x:-32,y:-32,width:64,height:64},seed},prepared),rawOutputs=checkGlacierRaw(glacierPlain(r.outputs)),typedStorage=Object.fromEntries(Object.entries(r.outputs).map(([k,v])=>[k,{arrayType:v.value.data.constructor.name,cells:v.value.data.length,bytes:v.value.data.byteLength??v.value.data.length}]));assert.equal(Object.keys(rawOutputs).length,3);assert.ok(Object.values(typedStorage).every(v=>v.cells===4096));assert.ok(Object.values(typedStorage).reduce((n,v)=>n+v.bytes,0)<=entry.budget.maxMemoryBytes);for(const [key,limit]of Object.entries(r.budget.limits))assert.ok((r.budget.usage[key]??0)<=limit);assert.ok(observer.total>n,'genuine build must execute heavy kernels');assert.equal(r.nodeOrder.join(','),'terrain,thermal,threshold');
 templates.push({id:`glacier-pl39-${seed}`,seed,rawOutputs,receipt:{execution:'build-time',sourceGeneration:r.context?.generationIdentityVersion??'legacy',consumerGeneration:'mme-generation-v2',definitionHash:r.context.definitionHash,nodeOrder:r.nodeOrder,trace:glacierPlain(r.trace),context:glacierPlain(r.context),typedStorage,work:glacierPlain(r.budget.usage),limits:glacierPlain(r.budget.limits),outputsSha256:glacierDigest(rawOutputs),heavyKernelCalls:observer.total-n}});}
 return {schemaVersion:'t14-glacier-baked-source-v1',poolId:GLACIER_POOL_ID,pipelineId:'PL39',libraryContract:'mme-pipeline-library-v2',originalEntrySha256:glacierDigest(original),additionalOutputContract:'t14-pl39-all-raw-exports-v1; unchanged nodes/edges/params; mask plus height and eroded',materializedPipeline:glacierPlain(prepared.materialized),inputHashes:inputs,bakeBounds:{x:-32,y:-32,width:64,height:64},bakeSeeds:GLACIER_BAKE_SEEDS,buildHeavyCalls:{...observer.counts},templates};
 }finally{observer.restore();lab.dispose();}
}
export async function materializeGlacierSource(doc){if(!doc.worlds?.some(w=>w.extremeContent?.source?.kind==='sealed-build-time'&&w.extremeContent.world==='W04'))return null;const actual=await bakeGlacierSource(),bytes=await fs.readFile(GLACIER_SOURCE_FILE),stored=JSON.parse(bytes);await verifySourceReplay(actual,stored,'W04');const p=doc.worlds.find(w=>w.extremeContent?.world==='W04').extremeContent.source;assert.equal(sha(bytes),p.fileSha256);assert.equal(glacierDigest(stored.templates),p.poolSha256);return {sourceSha256:sha(bytes),poolSha256:p.poolSha256,buildHeavyCalls:actual.buildHeavyCalls};}
