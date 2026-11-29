// Lossless complete typed PL40 Raw exports. Finite asset, never a terrain kernel.
import {canonicalMMESerialize,mmeSha256Hex} from './mme-contract.js';
export const calderaPlain=v=>ArrayBuffer.isView(v)?Array.from(v):Array.isArray(v)?v.map(calderaPlain):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,calderaPlain(x)])):v;
export const calderaDigest=v=>mmeSha256Hex(canonicalMMESerialize(calderaPlain(v)));
export function checkCalderaRaw(o){
 for(const [name,type]of Object.entries({mask:'binary-mask',height:'scalar-field',eroded:'scalar-field'}))if(o?.[name]?.type!==type||o[name].value.width!==64||o[name].value.height!==64||o[name].value.data.length!==4096||o[name].value.data.some(x=>!Number.isFinite(x)))throw Error('finite complete PL40 Raw required: '+name);
 for(let i=0;i<4096;i++)if(o.mask.value.data[i]!==Number(o.eroded.value.data[i]>=.45))throw Error('PL40 original threshold differs');return o;
}
