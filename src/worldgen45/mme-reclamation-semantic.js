// T24-owned additive semantic receipt. Original Raw receipts and observations
// remain intact and authenticated; this never changes generation or budgets.
import {canonicalMMESerialize,mmeSha256Hex} from './mme-contract.js';
import {k1FinalMapSHA} from './mme-k1-execution.js';
const fail=m=>{const e=TypeError('T24 semantic receipt: '+m);e.code='E_RECLAMATION_SEMANTIC';throw e;};
export const RECLAMATION_SEMANTIC_VERSION='t24-reclamation-semantic-receipt-v2';
export const SEMANTIC_METADATA_LIMITS=Object.freeze({nodesPerHash:262144,typedBytesPerHash:2097152,utf8BytesPerHash:8388608});
const proofs=new WeakMap(),views=new WeakMap();
export function reclamationDataIdentity(value){
 let nodes=0,typedBytes=0;const active=new Set();
 const encode=v=>{if(++nodes>SEMANTIC_METADATA_LIMITS.nodesPerHash)fail('metadata node bound');if(ArrayBuffer.isView(v)){typedBytes+=v.byteLength;if(typedBytes>SEMANTIC_METADATA_LIMITS.typedBytesPerHash||v instanceof DataView)fail('typed metadata bound/type');const bytes=new Uint8Array(v.buffer,v.byteOffset,v.byteLength);let hex='';for(const n of bytes)hex+=n.toString(16).padStart(2,'0');return['typed-array',v.constructor.name,v.length,v.byteLength,hex];}if(v&&typeof v==='object'){if(active.has(v))fail('cyclic metadata');if(!Array.isArray(v)&&![Object.prototype,null].includes(Object.getPrototypeOf(v)))fail('plain metadata required');active.add(v);const r=Array.isArray(v)?['array',v.map(encode)]:['object',Object.keys(v).sort().map(k=>[k,encode(v[k])])];active.delete(v);return r;}if(['undefined','function','symbol','bigint'].includes(typeof v))fail('data-only metadata required');return v;};
 const text=canonicalMMESerialize(encode(value)),bytes=new TextEncoder().encode(text).length;if(bytes>SEMANTIC_METADATA_LIMITS.utf8BytesPerHash)fail('metadata byte bound');return{sha256:mmeSha256Hex(text),nodes,typedBytes,utf8Bytes:bytes};
}
const hash=v=>reclamationDataIdentity(v).sha256;
export function projectReclamationWork(record){
 const value=record?.value,work=value?.work;if(!work?.observed)return record;
 const observed=work.observed,upper=work.upperBound;if(!observed||typeof observed!=='object'||!upper)fail('observed work model missing');let total=0;
 for(const [key,n]of Object.entries(observed)){if(!Number.isSafeInteger(n)||n<0||!Number.isSafeInteger(upper[key])||n>upper[key])fail('actual work violates unchanged upper bound');if(key!=='total')total+=n;}
 const actualTotal=Object.hasOwn(observed,'total')?observed.total:work.observedTotal;if(!Number.isSafeInteger(total)||!Number.isSafeInteger(upper.total)||total!==actualTotal||total>upper.total||(Object.hasOwn(work,'upperBoundTotal')&&work.upperBoundTotal!==upper.total))fail('actual work total/model mismatch');
 const projected={...work};delete projected.observed;delete projected.observedTotal;
 return{...record,value:{...value,work:projected}};
}
export function projectReclamationSecondary(record){
 if(!record?.value?.raster||!record.value.provenance?.dependencies?.k1)fail('actual K2 raster/K1 dependency required');
 const r=projectReclamationWork(record),v={...r.value},raster={...v.raster},provenance={...v.provenance},dependencies={...provenance.dependencies},k1={...dependencies.k1};
 if(['canonicalRasterHash','dependencyHash','materializedPlanHash','rasterHash'].some(k=>typeof v[k]!=='string')||typeof raster.rasterHash!=='string'||typeof k1.semanticPayloadHash!=='string')fail('actual K2 derived identity required');
 // These six identities transitively include K1 actual observations (#238).
 // Full original values stay in the Raw receipt and its private proof.
 for(const key of ['canonicalRasterHash','dependencyHash','materializedPlanHash','rasterHash'])delete v[key];delete raster.rasterHash;delete k1.semanticPayloadHash;
 dependencies.k1=k1;provenance.dependencies=dependencies;v.provenance=provenance;v.raster=raster;return{...r,value:v};
}
export function projectReclamationSemanticContent(raw,view){
 if(!['W01','W02','W03','W04','W05','W06'].includes(raw?.world))fail('unimplemented World semantic protocol');
 const primary=raw.world==='W01'?{}:Object.fromEntries(Object.entries(view.primaryNaturalFeatures).map(([id,r])=>[id,hash(projectReclamationWork(r))]));
 let content=raw;
 if(raw.world==='W02'){
  const geography={...raw.geography,semanticIdentityVersion:'t24-k1-content-with-execution-separation-v1',semanticPrimaryFeatureHashes:primary};delete geography.primaryFeatureHashes;content={...raw,geography};
 }
 if(raw.world==='W03'){
  const geo=raw.layout.geography,byId=view.primaryNaturalFeatures,roadId=geo.roadRecord[0],road=view.secondaryFeatures[roadId];if(!road)fail('real K2 carrier missing');
  const geography={...geo,semanticIdentityVersion:'t24-k1-k2-physical-content-v1',coastRecord:[geo.coastRecord[0],projectReclamationWork(byId[geo.coastRecord[0]])],riverRecord:[geo.riverRecord[0],projectReclamationWork(byId[geo.riverRecord[0]])],roadRecord:[roadId,projectReclamationSecondary(road)]};
  // Distance analyses stay in the original receipt; actual ownership, all
  // produced cells/structures and final source geometry are bound here.
  const layout={...raw.layout,geography,projection:{owner:raw.layout.projection.owner}};
  const source={...raw.rawSource,trace:raw.rawSource.trace.map(row=>{const budget={...row.budget};delete budget.usage;return{...row,budget};})};delete source.work;delete source.outputsSha256;
  const outputs=raw.rawOutputs,points={...outputs.points.value};delete points.averageDisplacement;
  const sourceGeometry={schemaVersion:'t24-pl17-projection-terminals-v1',endpointNames:Object.keys(outputs).sort(),poissonModel:{...outputs.sites.value,items:outputs.sites.value.items.map(p=>({id:p.id}))},relaxedPointSet:{type:outputs.points.type,value:points},graphTopology:{...outputs.graph,value:{...outputs.graph.value,edges:outputs.graph.value.edges.map(({weight,...edge})=>edge)}},paths:outputs.paths,mask:outputs.mask};
  content={...raw,layout,layoutHash:hash(layout),sourceProjectionBinding:source,projectedSourceGeometry:sourceGeometry};delete content.rawSource;delete content.rawOutputs;
 }
 if(raw.world==='W04'){
  const geo=raw.layout.geography,geography={...geo,semanticIdentityVersion:'t24-g13-reused-canal-content-v2',primaryRecords:geo.primaryRecords.map(([id])=>[id,projectReclamationWork(view.primaryNaturalFeatures[id])]),secondaryRecords:geo.secondaryRecords.map(([id])=>{const r=view.secondaryFeatures[id];return[id,r.value?.provenance?.dependencies?.k1?projectReclamationSecondary(r):projectReclamationWork(r)];})};
  const layout={...raw.layout,geography},source={...raw.rawSource,trace:raw.rawSource.trace.map(row=>{const budget={...row.budget};delete budget.usage;return{...row,budget};})};delete source.work;delete source.outputsSha256;
  const geometry=Object.fromEntries(Object.entries(raw.rawOutputs).map(([id,r])=>[id,['delaunay','tree'].includes(id)?{...r,value:{...r.value,edges:r.value.edges.map(({weight,...edge})=>edge)}}:r]));
  content={...raw,layout,layoutHash:hash(layout),sourceProjectionBinding:source,projectedSourceGeometry:{schemaVersion:'t24-pl18-source-terminals-v1',outputs:geometry}};delete content.rawSource;delete content.rawOutputs;
 }

 if(raw.world==='W05'){
  const geo=raw.layout.geography,geography={...geo,semanticIdentityVersion:'t24-g29-glass-machine-content-v3',primaryRecords:geo.primaryRecords.map(([id])=>[id,projectReclamationWork(view.primaryNaturalFeatures[id])]),secondaryRecords:geo.secondaryRecords.map(([id])=>[id,projectReclamationSecondary(view.secondaryFeatures[id])])};
  const layout={...raw.layout,geography};content={...raw,layout,layoutHash:hash(layout)};
 }
 if(raw.world==='W06'){
  const geo=raw.layout.geography,geography={...geo,semanticIdentityVersion:'t24-g21-integer-corridor-content-v2',primaryRecords:geo.primaryRecords.map(([id])=>[id,projectReclamationWork(view.primaryNaturalFeatures[id])]),secondaryRecords:geo.secondaryRecords.map(([id])=>{const r=view.secondaryFeatures[id];return[id,r.value?.provenance?.dependencies?.k1?projectReclamationSecondary(r):projectReclamationWork(r)];})};
  const layout={...raw.layout,geography},source={...raw.rawSource,trace:raw.rawSource.trace.map(row=>{const budget={...row.budget};delete budget.usage;return{...row,budget};})};delete source.work;delete source.outputsSha256;
  // This World consumes only the declared integer site/end-point projection,
  // graph topology and exact raster. Original floating Poisson coordinates and
  // edge lengths remain fully authenticated in Raw and execution observation.
  const outputs=raw.rawOutputs,quantize=p=>({...p,x:Math.round(p.x),y:Math.round(p.y)}),points={...outputs.points,value:{...outputs.points.value,items:outputs.points.value.items.map(quantize)}},graph={...outputs.rng,value:{...outputs.rng.value,points:outputs.rng.value.points.map(quantize),edges:outputs.rng.value.edges.map(({weight,...e})=>e)}},paths={...outputs.paths,value:{...outputs.paths.value,items:outputs.paths.value.items.map(p=>({...p,points:p.points.map(quantize)}))}};
  content={...raw,layout,layoutHash:hash(layout),sourceProjectionBinding:source,projectedSourceGeometry:{schemaVersion:'t24-pl16-integer-terminals-v1',points,graph,paths,mask:outputs.mask}};delete content.rawSource;delete content.rawOutputs;delete content.originalExecution;delete content.originalExecutionIdentity;
 }
 return{schemaVersion:RECLAMATION_SEMANTIC_VERSION,rawReceiptSchemaVersion:raw.schemaVersion,world:raw.world,floor:raw.floor,contentSha256:hash(content),primarySemanticIdentities:primary,limits:SEMANTIC_METADATA_LIMITS};
}
export function produceReclamationSemantic(f,o,raw){
 const semantic={...projectReclamationSemanticContent(raw,o.view),logicalWorldId:`mme-24-${raw.world.slice(1)}`,seed:o.seed};
 const primaryRaw=o.profile.world==='W01'?{}:Object.fromEntries(Object.entries(o.view.primaryNaturalFeatures).map(([id,r])=>[id,hash(r)]));
 const secondaryRaw=['W03','W04','W05','W06'].includes(o.profile.world)?Object.fromEntries(Object.entries(o.view.secondaryFeatures).map(([id,r])=>[id,hash(r)])):{};
 const rawHash=hash(raw),observation={schemaVersion:'t24-reclamation-execution-observation-v1',world:raw.world,floor:raw.floor,rawProducerSha256:rawHash,primaryRawIdentities:primaryRaw,secondaryRawIdentities:secondaryRaw,actualPrimaryWork:o.profile.world==='W01'?{}:Object.fromEntries(Object.entries(o.view.primaryNaturalFeatures).map(([id,r])=>[id,r.value.work])),actualSecondaryWork:['W03','W04','W05','W06'].includes(o.profile.world)?Object.fromEntries(Object.entries(o.view.secondaryFeatures).map(([id,r])=>[id,r.value.work])):{},sourceRawOutputsSha256:raw.rawSource.outputsSha256??raw.rawSource.outputHash??null,...(raw.world==='W06'?{sourceOriginalExecutionIdentity:raw.originalExecutionIdentity}:{})};
 const token={rawHash,primaryRaw,secondaryRaw,semanticHash:hash(semantic),observationHash:hash(observation),finalGoalHash:null};proofs.set(f,token);views.set(o.view,token);f.compatibility={...f.compatibility,reclamationSemanticContent:semantic,reclamationExecutionObservation:observation};return semantic;
}
export function verifyReclamationSemantic(f,p,goal,floor,view){
 const token=proofs.get(f)??views.get(view),raw=f.compatibility?.reclamationContent,semantic=f.compatibility?.reclamationSemanticContent,observation=f.compatibility?.reclamationExecutionObservation;
 if(!token||raw?.world!==p.world||raw.floor!==floor||hash(raw)!==token.rawHash||hash(semantic)!==token.semanticHash||hash(observation)!==token.observationHash||goal?.status!=='POSTWRITE_VERIFIED'||k1FinalMapSHA(f)!==goal.finalMapSHA)fail('actual raw/semantic/observation/final-map parent differs');
 if(p.world!=='W01')for(const [id,r]of Object.entries(view.primaryNaturalFeatures)){projectReclamationWork(r);if(hash(r)!==token.primaryRaw[id])fail('actual upstream K1 changed');}
 if(['W03','W04','W05','W06'].includes(p.world))for(const [id,r]of Object.entries(view.secondaryFeatures)){if(p.world==='W03'||r.value?.provenance?.dependencies?.k1)projectReclamationSecondary(r);else projectReclamationWork(r);if(hash(r)!==token.secondaryRaw[id])fail('actual upstream K2 changed');}
 const goalHash=hash(goal);if(token.finalGoalHash&&token.finalGoalHash!==goalHash)fail('final goal changed');
 const final=Object.freeze({...semantic,status:'POSTWRITE_VERIFIED',finalMapSha256:goal.finalMapSHA,completeGoalSha256:goalHash});f.compatibility.reclamationSemanticContent=final;token.semanticHash=hash(final);token.finalGoalHash=goalHash;return final;
}
