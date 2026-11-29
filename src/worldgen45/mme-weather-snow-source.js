// World-owned sealed PL39 consumer. No gameplay thermal kernel is invoked.
import {SNOW_POOL_ID,SNOW_SOURCE_FILE_SHA256,SNOW_POOL_SHA256,SNOW_TEMPLATES} from './mme-weather-snow-library.generated.js';
import {canonicalMMESerialize,mmeSha256Hex} from './mme-contract.js';
import {hash} from './mme-nature-fields.js';
const fail=m=>{const e=Error(`T15 snow source: ${m}`);e.code='E_WEATHER_CONTENT';throw e;};
const exact=(v,k)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
const plain=v=>ArrayBuffer.isView(v)?Array.from(v):Array.isArray(v)?v.map(plain):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,plain(x)])):v;
export const snowDigest=v=>mmeSha256Hex(canonicalMMESerialize(plain(v)));
export const SNOW_SOURCE_FILE='authoring/mme/content/sources/t15-snow-pl39.v1.json.gz';
let checked=false;
function fieldBase64(data){const a=new Uint8Array(data.length*8),v=new DataView(a.buffer);data.forEach((n,i)=>v.setFloat64(i*8,n,true));return btoa(String.fromCharCode(...a));}
export function compactSnowTemplate(t){
 return{id:t.id,seed:t.receipt.seed,thermal:fieldBase64(t.rawOutputs.thermal.value.data),thermalMeta:Object.fromEntries(Object.entries(t.rawOutputs.thermal.value).filter(([k])=>k!=='data')),mask:btoa(String.fromCharCode(...t.rawOutputs.mask.value.data)),maskMeta:Object.fromEntries(Object.entries(t.rawOutputs.mask.value).filter(([k])=>k!=='data')),receipt:t.receipt};
}
export function validateSnowSource(s){
 if(!exact(s,['kind','pipelineId','file','fileSha256','projectionRevision','poolId','poolSha256'])||s.kind!=='sealed-build-time'||s.pipelineId!=='PL39'||s.file!==SNOW_SOURCE_FILE||s.fileSha256!==SNOW_SOURCE_FILE_SHA256||s.projectionRevision!=='pl39-snow-fields-v1'||s.poolId!==SNOW_POOL_ID||s.poolSha256!==SNOW_POOL_SHA256)fail('exact authentic build source identity required');
 if(!checked){
  if(SNOW_TEMPLATES.length!==16||snowDigest(SNOW_TEMPLATES)!==SNOW_POOL_SHA256)fail('immutable pool digest differs');
  for(const[i,t]of SNOW_TEMPLATES.entries()){
   if(t.seed!==0x15040000+i*7919||t.id!==`snow-pl39-${t.seed}`||t.receipt.execution!=='build-time'||t.receipt.runtimeExecution!==false||t.receipt.sourceGeneration!=='original-legacy-unopted'||t.receipt.nodeOrder.join(',')!=='terrain,thermal,threshold'||t.receipt.trace.map(r=>r.kind).join(',')!=='midpoint-displacement,thermal-erosion,field-threshold'||t.receipt.trace.some(r=>r.mode!=='raw'))fail('original PL39 trace/seed law differs');
   if(snowDigest(t.receipt.budget.limits)!==snowDigest({cells:343040,iterations:10112,nodes:3})||Object.entries(t.receipt.budget.usage).some(([k,n])=>n&&(t.receipt.budget.limits[k]===undefined||n>t.receipt.budget.limits[k])))fail('actual original source work exceeds limits');
  }
  checked=true;
 }
 return s;
}
export function expandSnowTemplate(t){
 const a=Uint8Array.from(atob(t.thermal),c=>c.charCodeAt(0)),m=Uint8Array.from(atob(t.mask),c=>c.charCodeAt(0));
 if(a.length!==4096*8||m.length!==4096)fail('bounded source dimensions differ');
 const dv=new DataView(a.buffer),values=Array.from({length:4096},(_,i)=>dv.getFloat64(i*8,true)),data=t.receipt.thermalArrayType==='Float32Array'?Float32Array.from(values):null;
 if(!data||values.some(n=>!Number.isFinite(n)||n<0||n>1)||m.some((n,i)=>n!==Number(data[i]>=.50)))fail('actual thermal/threshold relation differs');
 const thermal={type:'scalar-field',value:{...t.thermalMeta,data}},mask={type:'binary-mask',value:{...t.maskMeta,data:m}};
 if(snowDigest(thermal)!==t.receipt.thermalSha256||snowDigest(mask)!==t.receipt.originalMaskSha256)fail('lossless admitted outputs differ from original build');
 return{id:t.id,seed:t.seed,thermal,mask,receipt:t.receipt};
}
export function selectSnowSource(s,consumerSeed){
 validateSnowSource(s);if(!Number.isSafeInteger(consumerSeed))fail('finite consumer seed required');
 const index=Math.floor(hash(consumerSeed,707,0x1504)*SNOW_TEMPLATES.length),t=expandSnowTemplate(SNOW_TEMPLATES[index]);
 return{...t,index,consumerSeed,execution:'sealed-build-time-readout',runtimeExecution:false,poolId:SNOW_POOL_ID,poolSha256:SNOW_POOL_SHA256};
}
export function snowPool(){return SNOW_TEMPLATES;}
