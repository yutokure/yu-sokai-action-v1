// World-owned sealed PL23 consumer. No gameplay thermal kernel is invoked.
import {ASH_POOL_ID,ASH_SOURCE_FILE_SHA256,ASH_POOL_SHA256,ASH_TEMPLATES} from './mme-weather-ash-library.generated.js';
import {canonicalMMESerialize,mmeSha256Hex} from './mme-contract.js';
import {hash} from './mme-nature-fields.js';
const fail=m=>{const e=Error(`T15 ash source: ${m}`);e.code='E_WEATHER_CONTENT';throw e;};
const exact=(v,k)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
const plain=v=>ArrayBuffer.isView(v)?Array.from(v):Array.isArray(v)?v.map(plain):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,plain(x)])):v;
export const ashDigest=v=>mmeSha256Hex(canonicalMMESerialize(plain(v)));
export const ASH_SOURCE_FILE='authoring/mme/content/sources/t15-ash-pl23.v1.json.gz';
let checked=false;
function fieldBase64(data){const a=new Uint8Array(data.length*8),v=new DataView(a.buffer);data.forEach((n,i)=>v.setFloat64(i*8,n,true));return btoa(String.fromCharCode(...a));}
export function compactAshTemplate(t){
 return{id:t.id,seed:t.receipt.seed,thermal:fieldBase64(t.rawOutputs.thermal.value.data),thermalMeta:Object.fromEntries(Object.entries(t.rawOutputs.thermal.value).filter(([k])=>k!=='data')),mask:btoa(String.fromCharCode(...t.rawOutputs.mask.value.data)),maskMeta:Object.fromEntries(Object.entries(t.rawOutputs.mask.value).filter(([k])=>k!=='data')),receipt:t.receipt};
}
export function validateAshSource(s){
 if(!exact(s,['kind','pipelineId','file','fileSha256','projectionRevision','poolId','poolSha256'])||s.kind!=='sealed-build-time'||s.pipelineId!=='PL23'||s.file!==ASH_SOURCE_FILE||s.fileSha256!==ASH_SOURCE_FILE_SHA256||s.projectionRevision!=='pl23-ash-fields-v1'||s.poolId!==ASH_POOL_ID||s.poolSha256!==ASH_POOL_SHA256)fail('exact authentic build source identity required');
 if(!checked){
  if(ASH_TEMPLATES.length!==16||ashDigest(ASH_TEMPLATES)!==ASH_POOL_SHA256)fail('immutable pool digest differs');
  for(const[i,t]of ASH_TEMPLATES.entries()){
   if(t.seed!==0x15030000+i*7919||t.id!==`ash-pl23-${t.seed}`||t.receipt.execution!=='build-time'||t.receipt.runtimeExecution!==false||t.receipt.sourceGeneration!=='original-legacy-unopted'||t.receipt.nodeOrder.join(',')!=='simplex,thermal,threshold'||t.receipt.trace.map(r=>r.kind).join(',')!=='simplex-noise,thermal-erosion,field-threshold'||t.receipt.trace.some(r=>r.mode!=='raw'))fail('original PL23 trace/seed law differs');
   if(ashDigest(t.receipt.budget.limits)!==ashDigest({cells:348160,iterations:32,nodes:3})||Object.entries(t.receipt.budget.usage).some(([k,n])=>n&&(t.receipt.budget.limits[k]===undefined||n>t.receipt.budget.limits[k])))fail('actual original source work exceeds limits');
  }
  checked=true;
 }
 return s;
}
export function expandAshTemplate(t){
 const a=Uint8Array.from(atob(t.thermal),c=>c.charCodeAt(0)),m=Uint8Array.from(atob(t.mask),c=>c.charCodeAt(0));
 if(a.length!==4096*8||m.length!==4096)fail('bounded source dimensions differ');
 const dv=new DataView(a.buffer),values=Array.from({length:4096},(_,i)=>dv.getFloat64(i*8,true)),data=t.receipt.thermalArrayType==='Float32Array'?Float32Array.from(values):null;
 if(!data||values.some(n=>!Number.isFinite(n)||n<0||n>1)||m.some((n,i)=>n!==Number(data[i]>=.55)))fail('actual thermal/threshold relation differs');
 const thermal={type:'scalar-field',value:{...t.thermalMeta,data}},mask={type:'binary-mask',value:{...t.maskMeta,data:m}};
 if(ashDigest(thermal)!==t.receipt.thermalSha256||ashDigest(mask)!==t.receipt.originalMaskSha256)fail('lossless admitted outputs differ from original build');
 return{id:t.id,seed:t.seed,thermal,mask,receipt:t.receipt};
}
export function selectAshSource(s,consumerSeed){
 validateAshSource(s);if(!Number.isSafeInteger(consumerSeed))fail('finite consumer seed required');
 const index=Math.floor(hash(consumerSeed,707,0x1503)*ASH_TEMPLATES.length),t=expandAshTemplate(ASH_TEMPLATES[index]);
 return{...t,index,consumerSeed,execution:'sealed-build-time-readout',runtimeExecution:false,poolId:ASH_POOL_ID,poolSha256:ASH_POOL_SHA256};
}
export function ashPool(){return ASH_TEMPLATES;}
