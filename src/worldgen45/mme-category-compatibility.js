import table from '../mme-category-compatibility.generated.json' with {type:'json'};
import {canonicalResourceDefinition,stableStringify} from '../mods3/hash.js';
import {resolvedModSetIdentity} from '../mods3/resolved-set-identity.js';
import {mmeSha256Hex,canonicalMMESerialize} from './mme-contract.js';
import {mmePackageSha256} from '../run-lineage.js';
import {coreAdditionCompatibility} from './mme-core-compatibility.js';

const equal=(a,b)=>stableStringify(a)===stableStringify(b);
const loadedOwner=(runtime,r)=>runtime.resolved?.order?.find(p=>p.id===r.successor.id&&p.version===r.successor.version&&p.integrity===r.successor.integrity);
const preserved=(runtime,r)=>r.resources.every(row=>{const resource=runtime.resource(row.resourceType,row.resourceId);
 return resource&&mmeSha256Hex(stableStringify(canonicalResourceDefinition(resource,row.resourceType)))===row.runtimeCanonicalSha256;});
const knownArtifact=(artifact,r)=>{
 if(artifact?.descriptor?.packageId!==r.predecessor.id||typeof artifact.serializedDescriptor!=='string')return false;
 const pin=r.permittedArtifacts.find(a=>a.worldId===artifact.descriptor.logicalWorldId
  &&a.compiledDescriptorSha256===artifact.provenance?.compiledDescriptorSha256&&a.authoringDefinitionSha256===artifact.provenance?.authoringDefinitionSha256);
 if(!pin||mmeSha256Hex(artifact.serializedDescriptor)!==pin.compiledDescriptorSha256)return false;
 try{return canonicalMMESerialize(artifact.descriptor)===artifact.serializedDescriptor;}catch{return false;}
};
const oldDependency=(artifact,r)=>artifact?.provenance?.dependencyVersions?.find(d=>d.packId===r.predecessor.id&&d.version===r.predecessor.version&&d.integrity===r.predecessor.integrity);

export function categoryAdditionCompatibility(runtime,artifact,dependency,pack){
 if(table.schemaVersion!=='mme-category-additions-v3')return null;
 for(const r of table.records){
  if(!knownArtifact(artifact,r)||!oldDependency(artifact,r)||!equal(dependency,{packId:r.predecessor.id,version:r.predecessor.version,integrity:r.predecessor.integrity})
   ||pack?.id!==r.successor.id||pack.version!==r.successor.version||pack.integrity!==r.successor.integrity||!preserved(runtime,r))continue;
  return Object.freeze({schemaVersion:'mme-category-addition-admission-v3',packageId:r.predecessor.id,recordedIntegrity:r.predecessor.integrity,
   loadedIntegrity:r.successor.integrity,permittedFeatureAdditions:r.permittedFeatureAdditions,retainedDescriptorSha256:artifact.provenance.compiledDescriptorSha256,proof:'reports/mme/g02-series/category-compatibility-proof.json'});
 }
 return null;
}
function contextRecord(runtime,profile){
 const artifact=profile?.artifact;if(!artifact||table.schemaVersion!=='mme-category-additions-v3')return null;
 for(const r of table.records){const owner=loadedOwner(runtime,r);if(!owner)continue;
  if(categoryAdditionCompatibility(runtime,artifact,oldDependency(artifact,r),owner))return r;
  // An old T01 checkpoint may truthfully include T02A in its installed set.
  // This admits only the set projection; T01 artifact dependency validation is
  // still exact (with the existing, separate certified Core exception).
  const d=artifact.descriptor,dependencies=artifact.provenance?.dependencyVersions;
  if(d?.packageId!==r.permittedUnaffectedPackageId||!r.permittedUnaffectedWorldIds.includes(d.logicalWorldId)||!Array.isArray(dependencies))continue;
  if(!dependencies.some(dep=>dep.packId===d.packageId))continue;
  const valid=dependencies.every(dep=>{const p=runtime.resolved.order.find(p=>p.id===dep.packId);
   return p&&(p.version===dep.version&&p.integrity===dep.integrity||coreAdditionCompatibility(runtime,artifact,dep,p));});
  if(valid&&preserved(runtime,r))return r;
 }
 return null;
}
export function categoryAdditionContext(runtime,profile,recordedPackKeys,seed){
 const r=contextRecord(runtime,profile);if(!r||!Array.isArray(recordedPackKeys))return null;
 const wanted=new Set(recordedPackKeys),loaded=runtime.resolved.order,owner=loadedOwner(runtime,r);
 if(wanted.size!==recordedPackKeys.length||!wanted.has(owner.key)||recordedPackKeys.some(key=>!loaded.some(p=>p.key===key)))return null;
 const extras=loaded.filter(p=>!wanted.has(p.key));
 if(extras.some(p=>!r.permittedExtraPackages.some(e=>e.id===p.id&&e.version===p.version&&e.integrity===p.integrity)))return null;
 const order=loaded.filter(p=>wanted.has(p.key)).map(p=>p!==owner?p:{...p,integrity:r.predecessor.integrity,
  manifest:r.predecessorIdentity.manifest,resourceSummary:r.predecessorIdentity.resourceSummary,canonicalResourceDefinitions:r.predecessorIdentity.canonicalResourceDefinitions});
 const identity=resolvedModSetIdentity(order,runtime.resolved.worldSeed);
 if(identity.generatorVersion!==runtime.resolved.generatorVersion)return null;
 const actualBase=runtime.modSetHashForSeed(seed);if(typeof actualBase!=='string'||!actualBase.startsWith(runtime.resolved.modSetHash))return null;
 return Object.freeze({schemaVersion:'mme-category-addition-context-v3',packageId:r.predecessor.id,recordedIntegrity:r.predecessor.integrity,
  loadedIntegrity:r.successor.integrity,recordedPackKeys:Object.freeze([...wanted].sort()),recordedPackageOrder:Object.freeze(order.map(p=>p.key)),
  actualBase,virtualBase:mmeSha256Hex(stableStringify(identity))+actualBase.slice(runtime.resolved.modSetHash.length),
  omittedAdditionalPackages:Object.freeze(extras.map(p=>({id:p.id,version:p.version,integrity:p.integrity}))),proof:'reports/mme/g02-series/category-compatibility-proof.json'});
}
export function categoryAdditionCheckpointCompatibility(runtime,checkpoint,definition){
 const c=categoryAdditionContext(runtime,checkpoint?.mmeProfile,checkpoint?.mod3PackKeys,checkpoint?.seed),visual=c&&runtime.visualModSetHashForDefinition(definition,checkpoint.seed);
 if(!c||typeof visual!=='string'||!visual.startsWith(c.actualBase)||checkpoint.modSetHash!==c.virtualBase+visual.slice(c.actualBase.length)
  ||checkpoint.worldGeography?.modSetHash!==c.virtualBase||!Array.isArray(checkpoint.worldGeography.mod3PackKeys)
  ||!equal([...checkpoint.worldGeography.mod3PackKeys].sort(),c.recordedPackKeys))return null;
 return c;
}
export function categoryAdditionGeographyClosureCompatibility(runtime,profile,recorded,current){
 const c=categoryAdditionContext(runtime,profile,recorded?.mod3PackKeys,recorded?.worldSeed);
 if(!c||recorded.modSetHash!==c.virtualBase||current?.modSetHash!==c.actualBase)return null;
 return c;
}
export function categoryAdditionGeographyCompatibility(runtime,profile,recorded,current){
 const c=categoryAdditionGeographyClosureCompatibility(runtime,profile,recorded,current);
 if(!c)return null;
 const closure={mod3PackKeys:c.recordedPackKeys,modSetHash:c.virtualBase};
 const matches=runtime.worldGeographyContinuationCompatible?runtime.worldGeographyContinuationCompatible(recorded,current,closure):equal({...current,...closure},recorded);
 return matches?c:null;
}
export function categoryAdditionRunContext(runtime,profile,seed,{expectedPackageSha256=null,actualModSetHash=null}={}){
 const artifact=profile?.artifact,r=table.records.find(r=>knownArtifact(artifact,r)&&oldDependency(artifact,r)&&loadedOwner(runtime,r));
 if(!r)return null;
 const loaded=runtime.resolved.order,optional=loaded.filter(p=>r.permittedExtraPackages.some(e=>e.id===p.id&&e.version===p.version&&e.integrity===p.integrity));
 // Finite certified views cover a prior A set with or without the explicitly
 // pinned optional T01 package. Match a saved logical run hash independently;
 // never assume an optional package was absent from the original run.
 const candidates=[];
 for(let mask=0;mask<2**optional.length;mask++){
  const omit=new Set(optional.filter((p,i)=>mask&(1<<i)).map(p=>p.key)),keys=loaded.filter(p=>!omit.has(p.key)).map(p=>p.key),c=categoryAdditionContext(runtime,profile,keys,seed);
  if(!c)continue;const actual=actualModSetHash??c.actualBase;if(!actual.startsWith(c.actualBase))continue;
  const packageSha256=mmePackageSha256({packKeys:c.recordedPackageOrder,modSetHash:c.virtualBase+actual.slice(c.actualBase.length)});
  candidates.push(Object.freeze({...c,packageSha256}));
 }
 const selected=expectedPackageSha256?candidates.find(c=>c.packageSha256===expectedPackageSha256):candidates[0];
 if(!selected){const error=new Error('Legacy A run has no certified logical package identity');error.code='E_CATEGORY_ADDITION_RUN_IDENTITY';throw error;}
 return selected;
}

// Issue144: materialization includes packFeatures in its execution salt although
// canonical resource provenance excludes that metadata. Preserve the actual A
// execution identity only for the two exactly proven unchanged local sources.
// Actual loaded archive/resource metadata remains untouched.
export function categoryAdditionPipelineExecutionIdentity(runtime,pipeline){
 if(table.schemaVersion!=='mme-category-additions-v3')return null;
 for(const record of table.records){
  if(!loadedOwner(runtime,record))continue;
  const pin=record.pipelineExecutionIdentities.find(row=>row.resourceId===pipeline?.id);
  if(!pin)continue;
  const dependenciesMatch=pin.dependencyVersions.every(dependency=>runtime.resolved.order.some(pack=>
   pack.id===dependency.packId&&pack.version===dependency.version&&pack.integrity===dependency.integrity));
  const valid=dependenciesMatch&&preserved(runtime,record)&&pipeline.packId===record.predecessor.id
   &&pipeline.canonicalDefinition===pin.successorCanonicalDefinition
   &&mmeSha256Hex(pipeline.canonicalDefinition)===pin.successorCanonicalSha256
   &&mmeSha256Hex(pin.predecessorCanonicalDefinition)===pin.predecessorCanonicalSha256;
  if(!valid){const error=Error('certified category Pipeline execution content changed');error.code='E_CATEGORY_PIPELINE_EXECUTION_IDENTITY';throw error;}
  if(pin.predecessorCanonicalDefinition===pin.successorCanonicalDefinition)return null;
  return Object.freeze({definitionHash:pin.predecessorCanonicalDefinition,receipt:Object.freeze({
   schemaVersion:'mme-category-pipeline-execution-v1',resourceId:pin.resourceId,worldId:pin.worldId,
   recordedArchive:record.predecessor.integrity,loadedArchive:record.successor.integrity,
   recordedCanonicalSha256:pin.predecessorCanonicalSha256,actualCanonicalSha256:pin.successorCanonicalSha256,
   source:'actual submitted A materialization; Pipeline, Gameplay seed and compiler sourceSeed unchanged',
   proof:'reports/mme/g02-series/category-compatibility-proof.json',issue:144})});
 }
 return null;
}
