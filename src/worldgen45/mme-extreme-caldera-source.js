import {CALDERA_SOURCE_SHA256,CALDERA_POOL_SHA256,CALDERA_POOL_ID,CALDERA_TEMPLATES} from './mme-extreme-caldera-library.generated.js';
import {calderaDigest,checkCalderaRaw} from './mme-extreme-caldera-codec.js';
export {calderaDigest,calderaPlain} from './mme-extreme-caldera-codec.js';
const fail=m=>{const e=Error('T14 caldera source: '+m);e.code='E_EXTREME_CONTENT';throw e;};
const keys=['kind','pipelineId','file','fileSha256','projectionRevision','poolId','poolSha256'];let checked=false;
export function validateCalderaSource(s){
  if(!s||Object.keys(s).length!==keys.length||keys.some(k=>!Object.hasOwn(s,k))||s.kind!=='sealed-build-time'||s.pipelineId!=='PL40'||s.file!=='authoring/mme/content/sources/t14-caldera-pl40.v1.json'||s.fileSha256!==CALDERA_SOURCE_SHA256||s.poolId!==CALDERA_POOL_ID||s.poolSha256!==CALDERA_POOL_SHA256||s.projectionRevision!=='pl40-glass-faults-v2')fail('immutable complete PL40 source pins differ');
  if(!checked){
    if(CALDERA_TEMPLATES.length!==5||calderaDigest(CALDERA_TEMPLATES)!==CALDERA_POOL_SHA256)fail('actual finite source pool differs');
    for(const t of CALDERA_TEMPLATES){checkCalderaRaw(t.rawOutputs);if(calderaDigest(t.rawOutputs)!==t.receipt.outputsSha256||t.receipt.nodeOrder.join(',')!=='faults,hydraulic,threshold'||t.receipt.trace[0].budget.usage.iterations!==32||t.receipt.trace[1].budget.usage.steps!==12||t.receipt.heavyKernelCalls!==1)fail('genuine PL40 32-fault/12-hydraulic receipt differs');}
    checked=true;
  }
  return s;
}
export function calderaTemplates(s){validateCalderaSource(s);return CALDERA_TEMPLATES;}
