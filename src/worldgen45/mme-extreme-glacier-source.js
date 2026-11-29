import{GLACIER_SOURCE_SHA256,GLACIER_POOL_SHA256,GLACIER_POOL_ID,GLACIER_TEMPLATES}from'./mme-extreme-glacier-library.generated.js';
import{glacierDigest,checkGlacierRaw}from'./mme-extreme-glacier-codec.js';
export {glacierDigest,glacierPlain}from'./mme-extreme-glacier-codec.js';
const fail=m=>{const e=Error('T14 glacier source: '+m);e.code='E_EXTREME_CONTENT';throw e;};
const keys=['kind','pipelineId','file','fileSha256','projectionRevision','poolId','poolSha256'];let checked=false;
export function validateGlacierSource(s){if(!s||Object.keys(s).length!==keys.length||keys.some(k=>!Object.hasOwn(s,k))||s.kind!=='sealed-build-time'||s.pipelineId!=='PL39'||s.file!=='authoring/mme/content/sources/t14-glacier-pl39.v1.json'||s.fileSha256!==GLACIER_SOURCE_SHA256||s.poolId!==GLACIER_POOL_ID||s.poolSha256!==GLACIER_POOL_SHA256||s.projectionRevision!=='pl39-ice-margin-v3')fail('immutable complete PL39 source pins differ');
 if(!checked){if(GLACIER_TEMPLATES.length!==4||glacierDigest(GLACIER_TEMPLATES)!==GLACIER_POOL_SHA256)fail('actual finite pool differs');for(const t of GLACIER_TEMPLATES){checkGlacierRaw(t.rawOutputs);if(glacierDigest(t.rawOutputs)!==t.receipt.outputsSha256||t.receipt.nodeOrder.join(',')!=='terrain,thermal,threshold'||t.receipt.trace[1].budget.usage.iterations!==16||t.receipt.heavyKernelCalls!==1)fail('genuine PL39 output/16-pass receipt differs');}checked=true;}return s;}
export function glacierTemplates(s){validateGlacierSource(s);return GLACIER_TEMPLATES;}
