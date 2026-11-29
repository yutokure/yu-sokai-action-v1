// W03 alone admits this genuine BUILD-TIME PL20 pool. No heavy Runtime call.
import {ORE_POOL_ID,ORE_SOURCE_SHA256,ORE_POOL_SHA256,ORE_TEMPLATES} from './mme-underground-ore-library.generated.js';
import {oreDigest,unpackOreMask} from './mme-underground-ore-codec.js';
export {compactOreTemplate,oreDigest,orePlain} from './mme-underground-ore-codec.js';
const fail=m=>{const e=Error('T12 ore source: '+m);e.code='E_UNDERGROUND_CONTENT';throw e;};
const exact=(v,ks)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===ks.length&&ks.every(k=>Object.hasOwn(v,k));
export const ORE_SOURCE_FILE='authoring/mme/content/sources/t12-ore-pl20.v1.json';
let checked=false;
export function validateOreSource(s){
 if(!exact(s,['kind','pipelineId','file','fileSha256','projectionRevision','poolId','poolSha256'])||s.kind!=='sealed-build-time'||s.pipelineId!=='PL20'||s.file!==ORE_SOURCE_FILE||s.fileSha256!==ORE_SOURCE_SHA256||s.projectionRevision!=='pl20-excavated-veins-v2'||s.poolId!==ORE_POOL_ID||s.poolSha256!==ORE_POOL_SHA256)fail('exact W03 immutable source/pool pins required');
 if(!checked){if(ORE_TEMPLATES.length!==16||oreDigest(ORE_TEMPLATES)!==ORE_POOL_SHA256||ORE_TEMPLATES.some((t,i)=>t.seed!==0x12030000+i*7919||t.id!==`ore-pl20-${t.seed}`))fail('fixed genuine sixteen-build pool differs');checked=true;}return s;
}
export function oreTemplates(s){validateOreSource(s);return ORE_TEMPLATES;}
const expanded=new Map();
export function expandOreTemplate(t){
 if(!ORE_TEMPLATES.includes(t))fail('template is outside the immutable pool');
 if(!expanded.has(t.id)){
  const outputs={mask:unpackOreMask(t.grow,t.metadata.mask),dla:unpackOreMask(t.dla,t.metadata.dla)};
  if(oreDigest(outputs)!==t.receipt.outputsSha256||oreDigest(outputs.mask)!==t.receipt.originalMaskSha256)fail('complete original typed outputs differ');const freeze=v=>{if(v&&typeof v==='object'){for(const x of Object.values(v))freeze(x);Object.freeze(v);}return v;};expanded.set(t.id,freeze(outputs));
 }
 return expanded.get(t.id);
}
export function oreSourceReceipt(t){
 expandOreTemplate(t);return {pipelineId:'PL20',execution:'build-time',runtimeExecution:false,sourceGeneration:'original-legacy-unopted',consumerGeneration:'mme-generation-v2',templateId:t.id,sourceSeed:t.seed,admittedFormat:'pl20-bit-raster-metadata-v1',...t.receipt};
}
