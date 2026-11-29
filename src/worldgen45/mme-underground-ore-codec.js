// Lossless finite Raw raster encoding, independent of Gameplay terrain.
import {canonicalMMESerialize,mmeSha256Hex} from './mme-contract.js';
export const orePlain=v=>JSON.parse(JSON.stringify(v,(_,x)=>ArrayBuffer.isView(x)?Array.from(x):x));
export const oreDigest=v=>mmeSha256Hex(canonicalMMESerialize(orePlain(v)));
const fail=m=>{const e=Error('T12 ore source: '+m);e.code='E_UNDERGROUND_CONTENT';throw e;};
export function packOreMask(mask){
 if(mask?.type!=='binary-mask'||mask.value.width!==64||mask.value.height!==64||mask.value.data.length!==4096||Array.from(mask.value.data).some(n=>n!==0&&n!==1))fail('original finite binary mask required');
 const b=new Uint8Array(512);for(let i=0;i<4096;i++)b[i>>3]|=mask.value.data[i]<<(i&7);return btoa(String.fromCharCode(...b));
}
export function unpackOreMask(text,metadata={}){
 const b=Uint8Array.from(atob(text),c=>c.charCodeAt(0));if(b.length!==512||btoa(String.fromCharCode(...b))!==text)fail('packed raster length/encoding differs');
 return {type:'binary-mask',value:{bounds:{x:-32,y:-32,width:64,height:64},width:64,height:64,...metadata,data:Array.from({length:4096},(_,i)=>(b[i>>3]>>(i&7))&1)}};
}
export function compactOreTemplate(t){
 const {receipt:r,rawOutputs:o}=t;
 if(r.execution!=='build-time'||r.nodeOrder.join(',')!=='dla,grow'||oreDigest(o)!==r.rawSha256||oreDigest(o.mask)!==r.originalMaskSha256)fail('authentic PL20 receipt/output differs');
 const metadata=v=>Object.fromEntries(Object.entries(v.value).filter(([k])=>k!=='data'));
 const c={id:t.id,seed:r.seed,dla:packOreMask(o.dla),grow:packOreMask(o.mask),metadata:{dla:metadata(o.dla),mask:metadata(o.mask)},receipt:{definitionHash:r.definitionHash,nodeOrder:r.nodeOrder,trace:r.trace,work:r.budget.usage,limits:r.budget.limits,contextSha256:oreDigest(r.context),outputsSha256:r.rawSha256,originalMaskSha256:r.originalMaskSha256}};
 if(oreDigest({mask:unpackOreMask(c.grow,c.metadata.mask),dla:unpackOreMask(c.dla,c.metadata.dla)})!==r.rawSha256)fail('lossless two-mask readback differs');return c;
}
