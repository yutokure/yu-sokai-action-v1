// World-owned, immutable actual BUILD-TIME PL26/v2 data. Never a Runtime Pipeline.
import {HIGHWAY_POOL_ID,HIGHWAY_SOURCE_FILE_SHA256,HIGHWAY_POOL_SHA256,HIGHWAY_RAW_TEMPLATES} from './mme-highway-library.generated.js';
import {canonicalMMESerialize,mmeSha256Hex} from './mme-contract.js';
export const HIGHWAY_SOURCE_FILE='authoring/mme/content/sources/t16-highway-pl26.v1.json';
export const highwayDigest=v=>mmeSha256Hex(canonicalMMESerialize(JSON.parse(JSON.stringify(v,(_,x)=>ArrayBuffer.isView(x)?Array.from(x):x))));
const fail=m=>{const e=new TypeError(m);e.code='E_DECAY_CONTENT';throw e;};
const exact=(v,k)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
const near=(a,b)=>Math.abs(a-b)<1e-10;
const ds=(a,b)=>(a.x-b.x)**2+(a.y-b.y)**2;
let poolVerified=false;
const verifiedTemplates=new WeakSet();
export function validateHighwaySource(s){
  if(!exact(s,['kind','pipelineId','file','fileSha256','projectionRevision','poolId','poolSha256'])||s.kind!=='sealed-build-time'||s.pipelineId!=='PL26'
    ||s.file!==HIGHWAY_SOURCE_FILE||s.fileSha256!==HIGHWAY_SOURCE_FILE_SHA256||s.projectionRevision!=='pl26-ring-highway-v1'
    ||s.poolId!==HIGHWAY_POOL_ID||s.poolSha256!==HIGHWAY_POOL_SHA256)fail('World05 exact genuine PL26/v2 source asset required');
  if(!poolVerified){validateHighwayPool(HIGHWAY_RAW_TEMPLATES);poolVerified=true;}return s;
}
export function validateHighwayPool(pool){
  if(pool?.length!==16||highwayDigest(pool)!==HIGHWAY_POOL_SHA256)fail('immutable sixteen-source PL26 data differs');
  for(let i=0;i<pool.length;i++)if(pool[i].seed!==0x10050000+i*7919||pool[i].id!==`highway-pl26-${pool[i].seed}`)fail('predeclared source seeds/order differ');
  return pool;
}
// Independent finite line-mask readback, following the declared 4-connected
// major-axis law; this verifies the stored Raw rather than generating a source.
export function highwayPathCells(points){
  const marked=new Set(),mark=(x,y)=>{if(x>=-32&&x<32&&y>=-32&&y<32)marked.add((y+32)*64+x+32);};
  for(let k=1;k<points.length;k++){
    let a={x:Math.round(points[k-1].x),y:Math.round(points[k-1].y)},b={x:Math.round(points[k].x),y:Math.round(points[k].y)};
    if(a.x>b.x||a.x===b.x&&a.y>b.y)[a,b]=[b,a];
    const horizontal=Math.abs(b.x-a.x)>=Math.abs(b.y-a.y);
    if(!horizontal&&a.y>b.y)[a,b]=[b,a];
    const major=p=>horizontal?p.x:p.y,minor=p=>horizontal?p.y:p.x;
    const length=major(b)-major(a),put=(u,v)=>horizontal?mark(u,v):mark(v,u);let old=null;
    for(let u=major(a);u<=major(b);u++){
      const numerator=(u-major(a))*(minor(b)-minor(a));
      const v=minor(a)+(length?Math.floor((2*numerator+length)/(2*length)):0);
      put(u,v);if(old!==null&&v!==old)put(u,old);old=v;
    }
  }
  return [...marked];
}
export function validateHighwayTemplate(t){
  if(verifiedTemplates.has(t))return t;
  const o=t?.rawOutputs,r=t?.receipt,rooms=o?.rooms?.value,centres=o?.centres?.value,g=o?.graph?.value,q=o?.grammar?.value,paths=o?.paths?.value,mask=o?.mask?.value;
  if(!o||r?.execution!=='build-time'||r.generationIdentityVersion!=='mme-generation-v2'||r.context?.generationIdentityVersion!=='mme-generation-v2'
    ||r.context.mode!=='raw'||r.context.worldSeed!==t.seed||r.nodeOrder.join(',')!=='plots,centres,rng,grammar,paths,mask'
    ||r.trace.length!==6||r.trace.some(x=>x.mode!=='raw')||highwayDigest(o)!==r.rawSha256||highwayDigest(o.mask)!==r.originalMaskSha256)fail('actual PL26 Raw/context/trace proof differs');
  if(rooms?.algorithm!=='weighted-bsp'||rooms.items.length!==40||centres?.items.length!==40||g?.algorithm!=='relative-neighborhood-graph'
    ||q?.algorithm!=='graph-grammar'||q.steps!==2||q.rewriteRule!=='subdivide-edges'||q.edges.length!==g.edges.length*4||q.points.length!==g.points.length+g.edges.length*3
    ||mask?.width!==64||mask.height!==64||mask.data?.length!==4096||highwayDigest(mask.bounds)!==highwayDigest({x:-32,y:-32,width:64,height:64}))fail('actual bounded PL26 endpoint shapes differ');
  const c=new Map(centres.items.map(p=>[p.id,p])),p=new Map(g.points.map(p=>[p.id,p]));
  if(c.size!==40||p.size!==40)fail('actual source point identity duplicates');
  for(const room of rooms.items){const cc=c.get(room.id),gp=p.get(room.id),b=room.bounds;
    if(!cc||!gp||cc.x!==b.x+(b.width-1)/2||cc.y!==b.y+(b.height-1)/2||gp.x!==cc.x||gp.y!==cc.y)fail('true weighted-BSP centroid relation differs');}
  const edgeSet=new Set(g.edges.map(e=>[e.from,e.to].sort((a,b)=>a-b).join(',')));
  for(let a=0;a<g.points.length;a++)for(let b=a+1;b<g.points.length;b++){
    const d=ds(g.points[a],g.points[b]),blocked=g.points.some((other,k)=>k!==a&&k!==b&&Math.max(ds(g.points[a],other),ds(g.points[b],other))<d-1e-12);
    if(edgeSet.has(`${a},${b}`)===blocked)fail('actual relative-neighborhood lune membership differs');
  }
  const qp=new Map(q.points.map(v=>[v.id,v])),qe=new Map(q.edges.map(e=>[e.id,e]));
  for(const e of g.edges){const a=g.points[e.from],b=g.points[e.to],mid=qp.get(e.id+'-mid-1'),left=qp.get(e.id+'-a-1-mid-2'),right=qp.get(e.id+'-b-1-mid-2');
    for(const[v,u,parent]of[[mid,.5,e.id],[left,.25,e.id+'-a-1'],[right,.75,e.id+'-b-1']])
      if(!v||!near(v.x,a.x+(b.x-a.x)*u)||!near(v.y,a.y+(b.y-a.y)*u)||v.grammarParent!==parent)fail('actual quarter-point grammar lineage differs');
    const chain=[a,left,mid,right,b],ids=['-a-1-a-2','-a-1-b-2','-b-1-a-2','-b-1-b-2'];
    for(let j=0;j<4;j++){const child=qe.get(e.id+ids[j]);if(!child||q.points[child.from]?.id!==chain[j].id||q.points[child.to]?.id!==chain[j+1].id||!near(child.weight,e.weight/4))fail('actual four rewritten source segments differ');}
  }
  if(paths.items.length!==q.edges.length)fail('actual grammar path cardinality differs');
  const raster=new Uint8Array(4096);
  for(let n=0;n<q.edges.length;n++){const e=q.edges[n],x=paths.items[n];if(x.id!==e.id||highwayDigest(x.points)!==highwayDigest([q.points[e.from],q.points[e.to]]))fail('actual graph-to-paths endpoints differ');for(const i of highwayPathCells(x.points))raster[i]=1;}
  if(raster.some((v,i)=>v!==mask.data[i]))fail('actual PL26 mask differs from source paths');
  const work=r.budget?.usage,limits=r.budget?.limits;
  if(!work||work.nodes!==6||work.steps!==2||work.backtracks!==0||work.iterations>80||work.cells>5202||work.evaluations>30420
    ||limits.nodes!==6||limits.cells!==5202||limits.evaluations!==30420||limits.steps!==2)fail('actual finite PL26 budget differs');
  if(Object.isFrozen(t))verifiedTemplates.add(t);return t;
}
export function highwayTemplates(s){validateHighwaySource(s);return HIGHWAY_RAW_TEMPLATES;}
export function highwaySourceReceipt(t,index){validateHighwayTemplate(t);return{pipelineId:'PL26',execution:'build-time',runtimeExecution:false,
  generationIdentityVersion:'mme-generation-v2',poolId:HIGHWAY_POOL_ID,poolSha256:HIGHWAY_POOL_SHA256,templateIndex:index,templateId:t.id,sourceSeed:t.seed,
  definitionHash:t.receipt.definitionHash,contextSha256:highwayDigest(t.receipt.context),rawSha256:t.receipt.rawSha256,originalMaskSha256:t.receipt.originalMaskSha256,
  nodeOrder:t.receipt.nodeOrder,trace:t.receipt.trace,work:t.receipt.budget.usage,limits:t.receipt.budget.limits,rooms:t.rawOutputs.rooms.value.items.length,
  originalEdges:t.rawOutputs.graph.value.edges.length,quarterSegments:t.rawOutputs.grammar.value.edges.length};}
