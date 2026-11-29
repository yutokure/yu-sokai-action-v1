// W02 alone admits this genuine BUILD-TIME PL20 pool. No heavy Runtime call.
import {HYPHA_POOL_ID,HYPHA_SOURCE_SHA256,HYPHA_POOL_SHA256,HYPHA_TEMPLATES} from './mme-hypha-library.generated.js';
import {hyphaDigest,unpackHyphaMask,validateHyphaRaw} from './mme-hypha-codec.js';
export {compactHyphaTemplate,hyphaDigest,hyphaPlain} from './mme-hypha-codec.js';
const fail=m=>{const e=Error('T22 hypha source: '+m);e.code='E_MICROSCOPIC_CONTENT';throw e;};
const exact=(v,ks)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===ks.length&&ks.every(k=>Object.hasOwn(v,k));
export const HYPHA_SOURCE_FILE='authoring/mme/content/sources/t22-hypha-pl20.v1.json';
let checked=false;
export function validateHyphaSource(s){
 if(!exact(s,['kind','pipelineId','file','fileSha256','projectionRevision','poolId','poolSha256'])||s.kind!=='sealed-build-time'||s.pipelineId!=='PL20'||s.file!==HYPHA_SOURCE_FILE||s.fileSha256!==HYPHA_SOURCE_SHA256||s.projectionRevision!=='pl20-radial-hyphal-web-v1'||s.poolId!==HYPHA_POOL_ID||s.poolSha256!==HYPHA_POOL_SHA256)fail('exact W02 immutable source/pool pins required');
 if(!checked){if(HYPHA_TEMPLATES.length!==16||hyphaDigest(HYPHA_TEMPLATES)!==HYPHA_POOL_SHA256||HYPHA_TEMPLATES.some((t,i)=>t.seed!==0x22020000+i*7919||t.id!==`hypha-pl20-${t.seed}`))fail('fixed genuine sixteen-build pool differs');checked=true;}return s;
}
export function hyphaTemplates(s){validateHyphaSource(s);return HYPHA_TEMPLATES;}
const expanded=new Map();
export function expandHyphaTemplate(t){
 if(!HYPHA_TEMPLATES.includes(t))fail('template is outside the immutable pool');
 if(!expanded.has(t.id)){
  const outputs=validateHyphaRaw({mask:unpackHyphaMask(t.grow,t.metadata.mask),dla:unpackHyphaMask(t.dla,t.metadata.dla)});
  if(hyphaDigest(outputs)!==t.receipt.outputsSha256||hyphaDigest(outputs.mask)!==t.receipt.originalMaskSha256)fail('complete original typed outputs differ');const freeze=v=>{if(v&&typeof v==='object'){for(const x of Object.values(v))freeze(x);Object.freeze(v);}return v;};expanded.set(t.id,freeze(outputs));
 }
 return expanded.get(t.id);
}
export function hyphaSourceReceipt(t){
 expandHyphaTemplate(t);return {pipelineId:'PL20',execution:'build-time',runtimeExecution:false,sourceGeneration:'original-legacy-unopted',consumerGeneration:'mme-generation-v2',templateId:t.id,sourceSeed:t.seed,admittedFormat:'pl20-bit-raster-metadata-v1',...t.receipt};
}
