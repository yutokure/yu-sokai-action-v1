import {RAIL_POOL_ID,RAIL_POOL_SOURCE_SHA256,RAIL_POOL_DIGEST,RAIL_TEMPLATES} from './mme-history-rail-library.generated.js';
// W05's sealed BUILD-TIME PL25. The gameplay ABI is v2; these original
// Poisson/legacy-Delaunay/grammar Raw builds retain their own invocation law.
import {compactClockTemplate,expandClockTemplate,validateClockTemplate,clockRaster,clockDigest,CLOCK_LIMITS} from './mme-clockwork-grove.js';
const fail=m=>{const e=Error(m);e.code='E_HISTORY_CONTENT';throw e;};
const exact=(v,k)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
const USAGE=['iterations','steps','nodes','backtracks','evaluations','candidates','decisions','grounding','generations','archive','cells'];
const NODES=[['sites','poisson-disk','candidates',100000],['mesh','delaunay','evaluations',100000],['grammar','graph-grammar','steps',16],['tree','minimum-spanning-tree','evaluations',100000],['paths','graph-to-paths','nodes',1000000],['mask','paths-to-mask-v2','nodes',1000000]];
export const RAIL_SOURCE_FILE='authoring/mme/content/sources/t07-rail-pl25.v1.json';
// Assigned from all sixteen genuine predeclared executions, never per seed.
export const RAIL_TEMPLATE_SHA=RAIL_POOL_DIGEST;
export const railDigest=clockDigest;
export function compactRailTemplate(t){
 const c=compactClockTemplate(t),originalBytes=Uint8Array.from(atob(c.z),c=>c.charCodeAt(0));c.z=btoa(String.fromCharCode(...originalBytes.subarray(0,-512)));c.r.m=t.receipt.originalMaskSha256;if(t.receipt.trace.length!==6)fail('PL25 original six-node trace absent');
 c.r.t=t.receipt.trace.map((r,i)=>{const [id,kind,key,limit]=NODES[i];if(r.id!==id||r.kind!==kind||r.mode!=='raw'||r.requiredHalo!==0||clockDigest(r.budget.limits)!==clockDigest({[key]:limit})||Object.keys(r.budget.usage).length!==USAGE.length)fail('PL25 original Raw trace shape changed');return USAGE.map(k=>r.budget.usage[k]);});
 if(clockDigest(expandRailTemplate(c).receipt.trace)!==clockDigest(t.receipt.trace))fail('lossless trace compact readback differs');return c;
}
export function expandRailTemplate(t){
 if(!exact(t,['id','seed','z','r'])||!exact(t.r,['raw','w','m','t'])||!Array.isArray(t.r.t)||t.r.t.length!==6||t.r.t.some(a=>!Array.isArray(a)||a.length!==USAGE.length||a.some(n=>!Number.isSafeInteger(n)||n<0)))fail('W05 compact Raw source shape differs');
 const bytes=Uint8Array.from(atob(t.z),c=>c.charCodeAt(0));if(bytes.length!==3+bytes[0]*17+bytes[1]*3+bytes[2])fail('W05 compact graph length differs');const full=new Uint8Array(bytes.length+512);full.set(bytes);const x=expandClockTemplate({...t,z:btoa(String.fromCharCode(...full))}),raster=clockRaster(x);x.rows=Array.from({length:64},(_,y)=>Array.from(raster.subarray(y*64,y*64+64)).join(''));x.receipt.originalMaskSha256=clockDigest({type:'binary-mask',value:{bounds:{x:-32,y:-32,width:64,height:64},width:64,height:64,data:Array.from(raster)}});if(x.receipt.originalMaskSha256!==t.r.m)fail('W05 original Raw mask reconstructed from graph differs');x.receipt.trace=NODES.map(([id,kind,key,limit],i)=>({id,kind,mode:'raw',requiredHalo:0,budget:{limits:{[key]:limit},usage:Object.fromEntries(USAGE.map((k,j)=>[k,t.r.t[i][j]]))}}));
 validateClockTemplate(x);return x;
}
export function validateRailPool(pool){
 if(pool?.length!==16||clockDigest(pool)!==RAIL_TEMPLATE_SHA)fail('W05 immutable source pool digest differs');
 for(let i=0;i<16;i++)if(pool[i].seed!==0x07050000+i*7919||pool[i].id!==`rail-pl25-${pool[i].seed}`)fail('W05 frozen source seeds/order differ');return pool;
}
export function validateRailSource(s){
 if(!exact(s,['kind','pipelineId','file','fileSha256','projectionRevision','poolId','poolSha256'])||s.kind!=='sealed-build-time'||s.pipelineId!=='PL25'||s.file!==RAIL_SOURCE_FILE||s.fileSha256!==RAIL_POOL_SOURCE_SHA256||s.projectionRevision!=='pl25-rail-brick-v1'||s.poolId!==RAIL_POOL_ID||s.poolSha256!==RAIL_TEMPLATE_SHA)fail('W05 exact sealed pool/source-file identity required');validateRailPool(RAIL_TEMPLATES);return s;
}
export function railTemplates(s){validateRailSource(s);return RAIL_TEMPLATES;}
// The original complete-tree graph contains full site-to-site trunks and one
// half-edge stub for every other Delaunay edge. These are observed source data.
export function railGraph(t){
 t=expandRailTemplate(t);const points=new Map(t.points.map(([id,x,y])=>[id,{id,x,y}])),tree=new Set(t.tree),trunks=[],stubs=[];
 for(const[id,a,b,w]of t.edges){const aa=tree.has(id+'-a-1'),bb=tree.has(id+'-b-1');if(aa&&bb)trunks.push({id,a,b,w});else{const from=aa?a:b,at=points.get(a),bt=points.get(b);stubs.push({id:aa?id+'-a-1':id+'-b-1',a:from,b:id+'-mid-1',w:w/2});points.set(id+'-mid-1',{id:id+'-mid-1',x:(at.x+bt.x)/2,y:(at.y+bt.y)/2});}}
 return{points,trunks,stubs,template:t};
}
export function railSourceReceipt(t){
 const x=expandRailTemplate(t);return{pipelineId:'PL25',execution:'build-time',runtimeExecution:false,admittedFormat:'pl25-rail-graph-trace-v1',templateId:x.id,sourceSeed:x.seed,sourceGeneration:'original-legacy-unopted',definitionHash:x.receipt.definitionHash,nodeOrder:x.receipt.nodeOrder,trace:x.receipt.trace,work:x.receipt.work,limits:CLOCK_LIMITS,outputsSha256:x.receipt.rawSha256,originalMaskSha256:x.receipt.originalMaskSha256,admittedGraphSha256:clockDigest({points:x.points,edges:x.edges,tree:x.tree,rows:x.rows})};
}
