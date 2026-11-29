import {SPRING_SOURCE_SHA256,SPRING_POOL_SHA256,SPRING_POOL_ID,SPRING_TEMPLATES} from './mme-extreme-spring-library.generated.js';
import {springDigest,checkSpringRaw,springBasins} from './mme-extreme-spring-codec.js';
export {springDigest,springPlain} from './mme-extreme-spring-codec.js';
const fail=m=>{const e=Error('T14 rock spring source: '+m);e.code='E_EXTREME_CONTENT';throw e;};
const keys=['kind','pipelineId','file','fileSha256','projectionRevision','poolId','poolSha256'];let checked=false;
export function validateSpringSource(s){
 if(!s||Object.keys(s).length!==keys.length||keys.some(k=>!Object.hasOwn(s,k))||s.kind!=='sealed-build-time'||s.pipelineId!=='PL24'||s.file!=='authoring/mme/content/sources/t14-spring-pl24.v1.json'||s.fileSha256!==SPRING_SOURCE_SHA256||s.poolId!==SPRING_POOL_ID||s.poolSha256!==SPRING_POOL_SHA256||s.projectionRevision!=='pl24-rock-spring-v2')fail('immutable complete PL24 source pins differ');
 if(!checked){
  if(SPRING_TEMPLATES.length!==4||springDigest(SPRING_TEMPLATES)!==SPRING_POOL_SHA256)fail('finite source pool differs');
  for(const t of SPRING_TEMPLATES){checkSpringRaw(t.rawOutputs);if(springDigest(t.rawOutputs)!==t.receipt.outputsSha256||t.receipt.nodeOrder.join(',')!=='terrain,hydraulic,threshold'||t.receipt.trace[1].budget.usage.steps!==24||t.receipt.heavyKernelCalls!==1||!t.basins?.length||springDigest(springBasins(t.rawOutputs))!==springDigest(t.basins))fail('genuine PL24 24-step closed-basin source differs');}
  checked=true;
 }
 return s;
}
export function springTemplates(s){validateSpringSource(s);return SPRING_TEMPLATES;}
