// Immutable genuine PL35 SAT source plus an independent clause/slot verifier.
import{SWITCHYARD_POOL_ID,SWITCHYARD_SOURCE_SHA256,SWITCHYARD_POOL_SHA256,SWITCHYARD_TEMPLATES}from'./mme-switchyard-library.generated.js';
import{canonicalMMESerialize,mmeSha256Hex}from'./mme-contract.js';
import{digest as semanticDigest}from'./mme-foundation-identity.js';
export const SWITCHYARD_SOURCE_FILE='authoring/mme/content/sources/t10-switchyard-pl35.v2.json';
export const switchyardDigest=v=>mmeSha256Hex(canonicalMMESerialize(JSON.parse(JSON.stringify(v,(_,x)=>ArrayBuffer.isView(x)?Array.from(x):x))));
const fail=m=>{const e=new TypeError(m);e.code='E_INFRASTRUCTURE_CONTENT';throw e;};
const exact=(v,k)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
let verifiedPool=false;const verified=new WeakSet();
export function validateSwitchyardSource(s){
 if(!exact(s,['kind','pipelineId','file','fileSha256','projectionRevision','poolId','poolSha256'])||s.kind!=='sealed-build-time'||s.pipelineId!=='PL35'||s.file!==SWITCHYARD_SOURCE_FILE||s.fileSha256!==SWITCHYARD_SOURCE_SHA256||s.projectionRevision!=='pl35-substation-v2'||s.poolId!==SWITCHYARD_POOL_ID||s.poolSha256!==SWITCHYARD_POOL_SHA256)fail('World04 exact PL35/v2 build source required');
 if(!verifiedPool){validateSwitchyardPool(SWITCHYARD_TEMPLATES);verifiedPool=true;}return s;
}
export function validateSwitchyardPool(pool){if(pool?.length!==16||switchyardDigest(pool)!==SWITCHYARD_POOL_SHA256)fail('immutable sixteen actual PL35 sources differ');for(let i=0;i<16;i++)if(pool[i].seed!==168034304+i*7919||pool[i].id!==`switchyard-pl35-${pool[i].seed}`)fail('fixed PL35 source seeds/order differ');return pool;}
const bkey={x:-32,y:-32,width:64,height:64};
export function validateSwitchyardTemplate(t){
 if(verified.has(t))return t;const input=t?.inputDomain,raw=t?.rawOutput,v=input?.value,o=raw?.value,r=t?.receipt,slots=t?.slots;
 if(input?.type!=='constraint-domain'||raw?.type!=='constraint-domain'||r?.execution!=='build-time'||r.generationIdentityVersion!=='mme-generation-v2'||r.context?.generationIdentityVersion!=='mme-generation-v2'||r.context.mode!=='raw'||r.context.worldSeed!==t.seed||switchyardDigest(r.bounds)!==switchyardDigest(bkey)||switchyardDigest(v?.bounds)!==switchyardDigest(bkey)||switchyardDigest(o?.bounds)!==switchyardDigest(bkey)||r.nodeOrder.join(',')!=='sat'||r.trace.length!==1||r.trace[0].kind!=='sat-style-constraint'||r.trace[0].mode!=='raw'||switchyardDigest(input)!==r.inputSha256||switchyardDigest(raw)!==r.rawSha256)fail('actual PL35 input/output/context/trace differs');
 if(slots?.length!==49||v.variables?.length!==49||o.assignments?.length!==49||o.algorithm!=='sat-style-constraint'||o.solveRule!=='dpll-unit-propagation'||o.solved!==true||o.canonicalStrategy!=='finite-single-window')fail('bounded genuine SAT solution required');
 const node=r.actualNode;if(!node||r.readoutExactlyEqual!==true||node.context?.nodeId!=='sat'||node.context.worldSeed!==t.seed||node.context.generationIdentityVersion!=='mme-generation-v2'||node.context.mode!=='raw'||node.params.preferredValue!==true||node.inputSha256!==r.inputSha256||node.context.definitionHash!==semanticDigest({schemaVersion:'mme-generation-v2',pipelineIdentity:r.context.definitionHash,nodeId:'sat',definition:node.semanticDefinition}))fail('actual SAT node context/semantic salt/input readout differs');
 const names=new Map(),variables=new Map(v.variables.map(x=>[x.id,x])),assignments=new Map(o.assignments.map(x=>[x.id,x.value]));if(variables.size!==49||assignments.size!==49)fail('SAT variable/assignment identity duplicates');
 const labels=Array.from({length:49},(_,i)=>i);let state=t.seed>>>0;for(let i=48;i>0;i--){state^=state<<13;state^=state>>>17;state^=state<<5;state>>>=0;const j=Math.floor(state/4294967296*(i+1));[labels[i],labels[j]]=[labels[j],labels[i]];}
 for(let i=0;i<49;i++){
  const s=slots[i],row=Math.floor(i/7),col=i%7,x=-30+col*8,y=-30+row*8,id=`s${row}x${col}`,name=`v${String(labels[i]).padStart(2,'0')}`,iv=variables.get(name);
  if(s.id!==id||s.row!==row||s.col!==col||s.variableId!==name||switchyardDigest(s.rect)!==switchyardDigest({x,y,width:6,height:6})||switchyardDigest(s.anchor)!==switchyardDigest({x:x+3,y:y+3})||!iv||iv.x!==x+3||iv.y!==y+3||switchyardDigest(iv.domain)!==switchyardDigest([false,true])||typeof assignments.get(name)!=='boolean')fail('exact bijective original slot-domain relation differs');
  names.set(id,name);
 }
 const expected=[],lit=(r,c,value)=>({variable:names.get(`s${r}x${c}`),value});
 for(let row=0;row<7;row++)for(let col=0;col<6;col++)expected.push({literals:[lit(row,col,false),lit(row,col+1,false)]});
 for(let row=0;row<7;row++)expected.push({literals:Array.from({length:7},(_,col)=>lit(row,col,true))});
 for(let col=0;col<7;col++)expected.push({literals:Array.from({length:7},(_,row)=>lit(row,col,false))});
 for(const [row,col]of[[0,0],[0,6],[6,0],[6,6]])expected.push({literals:[lit(row,col,false)]});
 if(switchyardDigest(v.clauses)!==switchyardDigest(expected)||o.clauseCount!==expected.length||v.clauses.some(c=>!c.literals.some(l=>assignments.get(l.variable)===l.value)))fail('original PL35 four clause families not satisfied');
 if(o.variables.length!==49||o.constraints.length!==expected.length||o.constraints.some((c,i)=>c.type!=='clause'||switchyardDigest(c.literals)!==switchyardDigest(expected[i].literals)))fail('actual SAT normalized constraints differ');
 for(const x of o.variables)if(!variables.has(x.id)||switchyardDigest(x.domain)!==switchyardDigest([false,true])||x.value!==assignments.get(x.id))fail('actual solved domain differs from assignment');
 const work=r.budget?.usage,limits=r.budget?.limits;if(!work||work.nodes!==1||work.cells!==49||work.decisions!==o.decisionCount||work.decisions>100000||work.backtracks!==0||limits.nodes!==1||limits.cells!==128||limits.decisions!==100000)fail('original finite SAT work budget differs');
 if(Object.isFrozen(t))verified.add(t);return t;
}
export function switchyardTemplates(s){validateSwitchyardSource(s);return SWITCHYARD_TEMPLATES;}
export function switchyardSourceReceipt(t,index){validateSwitchyardTemplate(t);return{pipelineId:'PL35',execution:'build-time',runtimeExecution:false,generationIdentityVersion:'mme-generation-v2',domainRevision:'pl35-slot-bijection-v1',poolId:SWITCHYARD_POOL_ID,poolSha256:SWITCHYARD_POOL_SHA256,templateIndex:index,templateId:t.id,sourceSeed:t.seed,inputSha256:t.receipt.inputSha256,rawSha256:t.receipt.rawSha256,contextSha256:switchyardDigest(t.receipt.context),compiledDefinitionHash:t.receipt.definitionHash,pipelineSemanticHash:t.receipt.context.definitionHash,nodeSemanticSalt:t.receipt.actualNode.context.definitionHash,nodeContextSha256:switchyardDigest(t.receipt.actualNode.context),nodeOrder:t.receipt.nodeOrder,trace:t.receipt.trace,work:t.receipt.budget.usage,limits:t.receipt.budget.limits,variables:49,clauses:t.inputDomain.value.clauses.length,builtSlots:t.rawOutput.value.assignments.filter(x=>x.value).length};}
