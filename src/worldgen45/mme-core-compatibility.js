import table from '../mme-core-compatibility.generated.json' with {type:'json'};
import { canonicalResourceDefinition, stableStringify } from '../mods3/hash.js';
import { mmeSha256Hex } from './mme-contract.js';
import { resolvedModSetIdentity } from '../mods3/resolved-set-identity.js';

// Explicit, versioned exception for the proven T01 -> T01+T02 Core addition.
// Other dependency mismatches still fail closed. The old artifact/descriptor,
// selection key, save identity and recorded dependency integrity stay intact.
export function coreAdditionCompatibility(runtime,artifact,dependency,pack) {
  const descriptor=artifact?.descriptor;
  if(!['mme-core-additions-v1','mme-core-additions-v2'].includes(table.schemaVersion)||dependency?.packId!=='mega-mega-expansion-core')return null;
  for(const record of table.records) {
    const a=record.predecessor,b=record.successor;
    if(a.id!==dependency.packId||a.version!==dependency.version||a.integrity!==dependency.integrity
      ||b.id!==pack?.id||b.version!==pack.version||b.integrity!==pack.integrity
      ||record.permittedPackageId!==descriptor?.packageId||!record.permittedWorldIds.includes(descriptor.logicalWorldId)
      ||descriptor.bindings?.audioSceneRef!==record.audioSceneRef)continue;
    const coreResources=(artifact.provenance?.resources??[]).filter(r=>r.packId===a.id);
    if(!coreResources.length||coreResources.some(r=>!record.resources.some(p=>p.resourceType===r.resourceType
      &&p.resourceId===r.resourceId&&p.canonicalSha256===r.canonicalSha256)))continue;
    const identical=record.resources.every(row=>{
      const resource=runtime.resource(row.resourceType,row.resourceId);
      return resource&&mmeSha256Hex(stableStringify(canonicalResourceDefinition(resource,row.resourceType)))===row.canonicalSha256;
    });
    if(!identical)continue;
    return Object.freeze({schemaVersion:'mme-core-addition-admission-v1',packageId:a.id,
      recordedIntegrity:a.integrity,loadedIntegrity:b.integrity,retainedDescriptorSha256:artifact.provenance.compiledDescriptorSha256,
      proof:table.schemaVersion==='mme-core-additions-v2'?'reports/mme/g02-series/core-compatibility-proof-v2.json':'reports/mme/g02-series/core-compatibility-proof.json'});
  }
  return null;
}

// Reconstruct the independently checkable, recorded package-set identity from
// the loaded packages and the one proven Core predecessor. No Runtime package,
// checkpoint or artifact is mutated. Unknown extra packages remain a rejection.
export function coreAdditionContext(runtime,profile,recordedPackKeys,seed) {
  if(!profile?.artifact||!Array.isArray(recordedPackKeys)||!runtime.resolved?.order)return null;
  const artifact=profile.artifact,dependency=artifact.provenance?.dependencyVersions?.find(d=>d.packId==='mega-mega-expansion-core'),
    core=runtime.resolved.order.find(p=>p.id==='mega-mega-expansion-core'),admission=coreAdditionCompatibility(runtime,artifact,dependency,core);
  if(!admission)return null;
  const record=table.records.find(r=>r.predecessor.integrity===admission.recordedIntegrity&&r.successor.integrity===admission.loadedIntegrity),
    wanted=new Set(recordedPackKeys),loaded=runtime.resolved.order;
  if(wanted.size!==recordedPackKeys.length||recordedPackKeys.some(key=>!loaded.some(p=>p.key===key)))return null;
  const extras=loaded.filter(p=>!wanted.has(p.key));
  if(extras.some(p=>!(record.permittedExtraPackages??[]).some(e=>e.id===p.id&&e.version===p.version&&e.integrity===p.integrity)))return null;
  const order=loaded.filter(p=>wanted.has(p.key)).map(p=>p!==core?p:{...p,integrity:record.predecessor.integrity,
    manifest:{...p.manifest,exports:{audioScene:record.resources.map(r=>r.resourceId.split(':')[1])}},
    resourceSummary:{...p.resourceSummary,audioScene:record.resources.map(r=>r.resourceId)}});
  const identity=resolvedModSetIdentity(order,runtime.resolved.worldSeed);
  if(identity.generatorVersion!==runtime.resolved.generatorVersion)return null;
  const digest=mmeSha256Hex(stableStringify(identity)),actualBase=runtime.modSetHashForSeed(seed);
  if(typeof actualBase!=='string'||!actualBase.startsWith(runtime.resolved.modSetHash))return null;
  return Object.freeze({...admission,schemaVersion:'mme-core-addition-context-v2',
    recordedPackKeys:Object.freeze([...wanted].sort()),recordedPackageOrder:Object.freeze(order.map(p=>p.key)),
    virtualBase:digest+actualBase.slice(runtime.resolved.modSetHash.length),actualBase,
    omittedAdditionalPackages:Object.freeze(extras.map(p=>({id:p.id,version:p.version,integrity:p.integrity})))});
}

export function coreAdditionRunContext(runtime,profile,seed) {
  const artifact=profile?.artifact,dependency=artifact?.provenance?.dependencyVersions?.find(d=>d.packId==='mega-mega-expansion-core'),
    core=runtime.resolved?.order?.find(p=>p.id==='mega-mega-expansion-core'),admission=coreAdditionCompatibility(runtime,artifact,dependency,core);
  if(!admission)return null;
  const record=table.records.find(r=>r.predecessor.integrity===admission.recordedIntegrity&&r.successor.integrity===admission.loadedIntegrity);
  const keys=runtime.resolved.order.filter(p=>!(record.permittedExtraPackages??[]).some(e=>e.id===p.id&&e.version===p.version&&e.integrity===p.integrity)).map(p=>p.key);
  return coreAdditionContext(runtime,profile,keys,seed);
}

export function coreAdditionCheckpointCompatibility(runtime,checkpoint,definition) {
  const context=coreAdditionContext(runtime,checkpoint?.mmeProfile,checkpoint?.mod3PackKeys,checkpoint?.seed);
  if(!context||!Array.isArray(checkpoint.worldGeography?.mod3PackKeys))return null;
  const visual=runtime.visualModSetHashForDefinition(definition,checkpoint.seed);
  if(typeof visual!=='string'||!visual.startsWith(context.actualBase)||checkpoint.modSetHash!==context.virtualBase+visual.slice(context.actualBase.length)
    ||checkpoint.worldGeography.modSetHash!==context.virtualBase
    ||stableStringify([...checkpoint.worldGeography.mod3PackKeys].sort())!==stableStringify(context.recordedPackKeys))return null;
  return context;
}

export function coreAdditionGeographyClosureCompatibility(runtime,profile,recorded,current) {
  const context=coreAdditionContext(runtime,profile,recorded?.mod3PackKeys,recorded?.worldSeed);
  if(!context||recorded.modSetHash!==context.virtualBase||current?.modSetHash!==context.actualBase)return null;
  return context;
}
export function coreAdditionGeographyCompatibility(runtime,profile,recorded,current) {
  const context=coreAdditionGeographyClosureCompatibility(runtime,profile,recorded,current);
  if(!context)return null;
  const closure={mod3PackKeys:context.recordedPackKeys,modSetHash:context.virtualBase};
  const matches=runtime.worldGeographyContinuationCompatible
    ?runtime.worldGeographyContinuationCompatible(recorded,current,closure)
    :stableStringify({...current,...closure})===stableStringify(recorded);
  return matches?context:null;
}
