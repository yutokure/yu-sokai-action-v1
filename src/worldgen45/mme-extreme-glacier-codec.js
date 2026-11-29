// Lossless complete typed PL39 Raw exports. Finite asset, never a terrain kernel.
import {canonicalMMESerialize,mmeSha256Hex} from './mme-contract.js';
export const glacierPlain=v=>ArrayBuffer.isView(v)?Array.from(v):Array.isArray(v)?v.map(glacierPlain):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,glacierPlain(x)])):v;
export const glacierDigest=v=>mmeSha256Hex(canonicalMMESerialize(glacierPlain(v)));
export function checkGlacierRaw(o){
 for(const [name,type]of Object.entries({mask:'binary-mask',height:'scalar-field',eroded:'scalar-field'}))if(o?.[name]?.type!==type||o[name].value.width!==64||o[name].value.height!==64||o[name].value.data.length!==4096||o[name].value.data.some(x=>!Number.isFinite(x)))throw Error('finite complete PL39 Raw required: '+name);
 for(let i=0;i<4096;i++)if(o.mask.value.data[i]!==Number(o.eroded.value.data[i]>=.5))throw Error('PL39 original threshold differs');return o;
}
