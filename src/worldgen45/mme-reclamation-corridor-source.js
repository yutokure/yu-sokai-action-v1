// T24 World06 independent readback of genuine PL16 endpoints.
import {canonicalMMESerialize,mmeSha256Hex} from './mme-contract.js';
export const corridorPlain=v=>ArrayBuffer.isView(v)?Array.from(v):Array.isArray(v)?v.map(corridorPlain):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,corridorPlain(x)])):v;
export const corridorDigest=v=>mmeSha256Hex(canonicalMMESerialize(corridorPlain(v)));
const digest=corridorDigest;
const fail=m=>{const e=TypeError('T24 corridor source: '+m);e.code='E_RECLAMATION_CONTENT';throw e;};
export const CORRIDOR_LIMITS=Object.freeze({candidates:3072,cells:4756,evaluations:433200,nodes:4});
export function validateCorridorRaw(raw){
 if(!raw||Object.keys(raw).sort().join(',')!=='mask,paths,points,rng'||raw.points?.type!=='point-set'||raw.rng?.type!=='graph'||raw.paths?.type!=='path-set'||raw.mask?.type!=='binary-mask'||raw.mask.value.data?.length!==4096)fail('PL16 typed endpoints missing');
 const ps=raw.points.value,g=raw.rng.value,paths=raw.paths.value,b=raw.mask.value.bounds,n=ps.items.length,ordered=ps.items.slice().sort((a,b)=>a.x-b.x||a.y-b.y||a.id.localeCompare(b.id));
 if(digest(b)!==digest({x:-32,y:-32,width:64,height:64})||digest(ps.bounds)!==digest(b)||digest(g.bounds)!==digest(b)||ps.algorithm!=='poisson-disk'||n<2||n>96||ps.count!==n||digest(ps.items)!==digest(ps.items.slice().sort((a,b)=>a.y-b.y||a.x-b.x))||digest(ordered)!==digest(g.points)||g.algorithm!=='relative-neighborhood-graph'||g.graphRule!=='empty-lune-max-distance'||paths.items.length!==g.edges.length||paths.count!==g.edges.length)fail('PL16 original Poisson/RNG identity differs');
 const sq=(a,b)=>(a.x-b.x)**2+(a.y-b.y)**2,expected=[];for(let i=0;i<n;i++){const p=ps.items[i];if(!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<b.x||p.y<b.y||p.x>=b.x+64||p.y>=b.y+64||typeof p.id!=='string')fail('Poisson site outside original bounds');for(let j=0;j<i;j++)if(sq(p,ps.items[j])<36-1e-9)fail('Poisson minimum separation6 lost');}let evaluations=0,blocked=0;
 for(let a=0;a<n;a++)for(let z=a+1;z<n;z++){
  const d=sq(g.points[a],g.points[z]);evaluations++;let obstruction=false;
  for(let k=0;k<n;k++)if(k!==a&&k!==z){evaluations++;if(Math.max(sq(g.points[a],g.points[k]),sq(g.points[z],g.points[k]))<d-1e-12){obstruction=true;break;}}
  if(obstruction)blocked++;else expected.push({id:`edge-${expected.length+1}`,from:a,to:z,weight:Math.sqrt(d)});
 }
 if(digest(expected)!==digest(g.edges)||g.evaluationCount!==evaluations||g.blockedPairCount!==blocked||g.candidatePairCount!==n*(n-1)/2||g.acceptedEdgeCount!==expected.length||g.worstCaseEvaluationCount!==n*(n-1)/2*(n-1)||g.memoryEstimateBytes>1048576||ps.memoryEstimateBytes>1048576)fail('PL16 graph violates true empty-lune rule/counters');
 const raster=new Uint8Array(4096),mark=(x,y)=>{if(x>=b.x&&x<b.x+64&&y>=b.y&&y<b.y+64)raster[(y-b.y)*64+x-b.x]=1;};
 for(let k=0;k<expected.length;k++){
  const e=expected[k],a=g.points[e.from],z=g.points[e.to];if(paths.items[k].id!==e.id||digest(paths.items[k].points)!==digest([a,z]))fail('PL16 path lost actual graph endpoints');
  let [x0,y0,x1,y1]=[Math.round(a.x),Math.round(a.y),Math.round(z.x),Math.round(z.y)];if(x1<x0||x1===x0&&y1<y0)[x0,y0,x1,y1]=[x1,y1,x0,y0];
  const majorX=Math.abs(x1-x0)>=Math.abs(y1-y0),flip=!majorX&&y0>y1,[ax,ay,bx,by]=flip?[x1,y1,x0,y0]:[x0,y0,x1,y1],length=majorX?bx-ax:by-ay,start=majorX?ax:ay,end=majorX?bx:by;let prior=null;
  for(let t=start;t<=end;t++){const offset=t-start,minor=(majorX?ay:ax)+(length?Math.floor((2*offset*(majorX?by-ay:bx-ax)+length)/(2*length)):0);if(majorX){mark(t,minor);if(prior!==null&&minor!==prior)mark(t,prior);}else{mark(minor,t);if(prior!==null&&minor!==prior)mark(prior,t);}prior=minor;}
 }
 if(Array.from(raster).some((v,i)=>v!==raw.mask.value.data[i]))fail('PL16 mask differs from full genuine edge raster');
 const seen=new Set([0]),q=[0];for(let h=0;h<q.length;h++)for(const e of expected){const j=e.from===q[h]?e.to:e.to===q[h]?e.from:-1;if(j>=0&&!seen.has(j)){seen.add(j);q.push(j);}}if(seen.size!==n)fail('PL16 genuine graph disconnected');return raw;
}
export function validateCorridorExecution(e){
 if(e?.nodeOrder?.join(',')!=='poisson,rng,paths,mask'||e.trace?.length!==4||e.trace.some(r=>r.mode!=='raw')||digest(e.budget?.limits)!==digest(CORRIDOR_LIMITS)||Object.entries(CORRIDOR_LIMITS).some(([k,v])=>!Number.isSafeInteger(e.budget?.usage?.[k])||e.budget.usage[k]<0||e.budget.usage[k]>v)||e.budget.usage.nodes!==4||Object.entries(e.budget.usage).some(([k,v])=>!Number.isSafeInteger(v)||v<0||v>0&&(!Object.hasOwn(CORRIDOR_LIMITS,k)||v>CORRIDOR_LIMITS[k])))fail('actual four-node Raw/context/finite-work proof differs');
 const raw=validateCorridorRaw(e.outputs);if(e.budget.usage.evaluations!==raw.rng.value.evaluationCount)fail('actual empty-lune evaluation accounting differs');return raw;
}
