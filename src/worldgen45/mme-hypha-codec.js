// Lossless finite Raw raster encoding, independent of Gameplay terrain.
import {canonicalMMESerialize,mmeSha256Hex} from './mme-contract.js';
export const hyphaPlain=v=>JSON.parse(JSON.stringify(v,(_,x)=>ArrayBuffer.isView(x)?Array.from(x):x));
export const hyphaDigest=v=>mmeSha256Hex(canonicalMMESerialize(hyphaPlain(v)));
const fail=m=>{const e=Error('T22 hypha source: '+m);e.code='E_MICROSCOPIC_CONTENT';throw e;};
export function packHyphaMask(mask){
 if(mask?.type!=='binary-mask'||mask.value.width!==64||mask.value.height!==64||mask.value.data.length!==4096||Array.from(mask.value.data).some(n=>n!==0&&n!==1))fail('original finite binary mask required');
 const b=new Uint8Array(512);for(let i=0;i<4096;i++)b[i>>3]|=mask.value.data[i]<<(i&7);return btoa(String.fromCharCode(...b));
}
export function unpackHyphaMask(text,metadata={}){
 const b=Uint8Array.from(atob(text),c=>c.charCodeAt(0));if(b.length!==512||btoa(String.fromCharCode(...b))!==text)fail('packed raster length/encoding differs');
 return {type:'binary-mask',value:{bounds:{x:-32,y:-32,width:64,height:64},width:64,height:64,...metadata,data:Array.from({length:4096},(_,i)=>(b[i>>3]>>(i&7))&1)}};
}
export function compactHyphaTemplate(t){
 const {receipt:r,rawOutputs:o}=t;
 if(r.execution!=='build-time'||r.nodeOrder.join(',')!=='dla,grow'||hyphaDigest(o)!==r.rawSha256||hyphaDigest(o.mask)!==r.originalMaskSha256)fail('authentic PL20 receipt/output differs');
 const metadata=v=>Object.fromEntries(Object.entries(v.value).filter(([k])=>k!=='data'));
 const c={id:t.id,seed:r.seed,dla:packHyphaMask(o.dla),grow:packHyphaMask(o.mask),metadata:{dla:metadata(o.dla),mask:metadata(o.mask)},receipt:{definitionHash:r.definitionHash,nodeOrder:r.nodeOrder,trace:r.trace,work:r.budget.usage,limits:r.budget.limits,contextSha256:hyphaDigest(r.context),outputsSha256:r.rawSha256,originalMaskSha256:r.originalMaskSha256}};
 if(hyphaDigest({mask:unpackHyphaMask(c.grow,c.metadata.mask),dla:unpackHyphaMask(c.dla,c.metadata.dla)})!==r.rawSha256)fail('lossless two-mask readback differs');return c;
}
// Structural readback of the actual raw two-stage source. Whole-file and pool
// pins establish origin; this separately rejects a detached dilation body.
export function validateHyphaRaw(o){
 if(o?.dla?.type!=='binary-mask'||o?.mask?.type!=='binary-mask'||o.dla.value.algorithm!=='diffusion-limited-aggregation'||o.dla.value.requestedParticles!==256||o.dla.value.maxWalkSteps!==2048||o.dla.value.stickNeighbors!==8||o.mask.value.algorithm!=='morphological-growth'||o.mask.value.iterations!==1||o.mask.value.operation!=='dilate'||[o.dla,o.mask].some(v=>v.value.data.length!==4096||v.value.width!==64||v.value.height!==64))fail('genuine original bounded DLA/dilation metadata required');
 for(let i=0;i<4096;i++){let active=0;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const x=i%64+dx,y=(i>>6)+dy;if(x>=0&&x<64&&y>=0&&y<64)active|=o.dla.value.data[y*64+x];}if(o.mask.value.data[i]!==active)fail('dilation is detached from genuine original DLA');}
 return o;
}
