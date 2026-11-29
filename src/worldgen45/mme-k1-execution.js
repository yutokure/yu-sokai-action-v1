import { canonicalMMESerialize, mmeSha256Hex } from './mme-contract.js';
import { canonicalRiverRecords, selectCanonicalRiver, downstreamBankCandidate, canonicalWindow,
  consumeMMEK1TerminalBinding } from './mme-k1-terminal.js';
import { createMapFragment } from '../worldgen3/map-fragment.js';
import { CORE_VISUAL_LIBRARY } from '../core-visuals/catalog.js';
import { normalizeBinding, rotatedObjectFootprint } from '../core-visuals/bindings.js';
import { K1_SOURCE_CLOSURE } from './mme-k1-source-closure.js';
import { k1BindingForDescriptor } from './mme-objective-contract.js';

const hash = v => mmeSha256Hex(canonicalMMESerialize(v));
const equal = (a,b) => canonicalMMESerialize(a) === canonicalMMESerialize(b);
const immutable = value => {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.values(value).forEach(immutable); Object.freeze(value);
  }
  return value;
};
const fail = (code, message, details = null) => { const e = new Error(message); e.code=code; e.details=details; throw e; };
const inside = (b,p) => p.x>=b.x && p.y>=b.y && p.x<b.x+b.width && p.y<b.y+b.height;
const indexAt = (b,p) => (p.y-b.y)*b.width+p.x-b.x;
const fields = ['floorMask','wallMask','objectCollisionMask','floorMaterialMap','wallMaterialMap','objectMap','protectedRouteMask'];
const layers = [['floorMaterialMap','floorBindings'],['wallMaterialMap','wallBindings'],['objectMap','objectBindings']];
const parents = new WeakMap();
const K1_SCRATCH_LIMIT = 1048576;

// Deterministic payload accounting, using the existing verifier cell-visit and
// scratch units. Hash byte work is additionally charged to the frozen composite
// generation limit; this is not a measurement of the browser's entire JS heap.
function resourceMeter(upstream=null) {
  let visits=0,hashBytes=0,producerWork=0,peakScratch=0,retainedScratch=0;
  const enforce=()=>{
    if(upstream && (upstream.workUpperBound+visits+hashBytes+producerWork>upstream.limits.maxWork
      || upstream.memoryUpperBound+peakScratch>upstream.limits.maxMemoryBytes)) {
      fail('E_K1_RESOURCE','K1 verifier exceeds remaining frozen composite generation budget');
    }
  };
  const charge=(cells=0,scratch=0)=>{
    visits+=cells;peakScratch=Math.max(peakScratch,scratch);
    if(visits>131072 || peakScratch>K1_SCRATCH_LIMIT) fail('E_K1_RESOURCE','K1 verifier resource bound exhausted',{visits,peakScratch});
    enforce();
  };
  const hashScratch = bytes => retainedScratch + bytes * 6 + 4096;
  return {charge,
    // Live set of a later step (objective route): the retained reservation plus
    // that step's own buffers. A transient certification peak is not alive then.
    chargeLive(cells,scratch){charge(cells,retainedScratch+scratch);},
    chargeProducerWork(work,scratch=0){producerWork+=work;charge(0,scratch);},retain(bytes){retainedScratch=bytes;charge(0,bytes);},
    canFitHash(bytes){return hashScratch(bytes)<=K1_SCRATCH_LIMIT;},
    reserveHashBytes(bytes){hashBytes+=bytes;charge(0,hashScratch(bytes));},
    hash(value,ownedScratch=0){
      const serialized=canonicalMMESerialize(value);
      const bytes=new TextEncoder().encode(serialized).length;
      hashBytes+=bytes;
      // UTF16 source + UTF8/padded SHA buffers, SHA word schedule and bounded
      // temporary container payload. Channel arrays are chunked below.
      charge(0,hashScratch(bytes)+ownedScratch);
      return mmeSha256Hex(serialized);
    },
    snapshot(){return {primitiveCellVisits:visits,hashByteWork:hashBytes,...(producerWork?{producerWork}:{}),scratchPayloadUpperBoundBytes:peakScratch,
      ...(upstream?{compositeWorkUpperBound:upstream.workUpperBound+visits+hashBytes+producerWork,
        compositeMemoryUpperBound:upstream.memoryUpperBound+peakScratch,limits:upstream.limits}:{})};}
  };
}

// 11.4 extends the same bounded map-family accounting for non-K1 goals.
export function createObjectiveWorkMeter(upstream = null) { return resourceMeter(upstream); }

// Closed source-audited adapter set. New writers must extend the review and this
// registry; a caller cannot register an arbitrary actor or bypass the ordering.
export const K1_WRITER_REGISTRY = immutable([
  ['base-projection',0,['terrain','collision','material','object'],'prepareK1Geography'],
  ['local-patches',10,['terrain','collision','material','object','decoration'],'applyMMELocalSourcePatches'],
  ['sparse-patches',20,['terrain','collision','material','object','decoration'],'applyMMESparseLocalPatches'],
  ['floor-bindings',30,['material'],'fixedPlayableWorld/ensureWorldgen45FloorBindings'],
  ['connectivity-repair',31,['terrain','collision','material','object'],'fixedPlayableWorld/repairFragmentConnectivity'],
  ['repaired-bindings',32,['material'],'fixedPlayableWorld/ensureWorldgen45FloorBindings'],
  ['fixed-border',33,['terrain','collision','material','object'],'fixedPlayableWorld/FixedWorldMap'],
  ['quality-repair',40,['terrain','collision','material','object'],'resultFromFragment/qualityRepairForFragment'],
  ['quality-bindings',41,['material'],'resultFromFragment/ensureWorldgen45FloorBindings'],
  ['refresh-projection',42,['terrain','collision','material','object','decoration'],'resultFromFragment/refreshSemanticProjection'],
  ['landmark-spatial',50,['terrain','collision','material','object','decoration'],'buildGeographyGameplay/postRepairHook'],
  ['final-readers',60,[],'buildGeographyGameplay/finalizeSpatialRegions/finalizeMMERouteComposition'],
  ['grid-materialization',70,[],'main.generateGameMap/toGrid'],
  ['floor-handoff',80,[],'main.createFloor/prepublish']
].map(([id,order,channels,callsite])=>({id,order,channels,callsite})));

function semanticCell(f,i) {
  return [f.floorMask[i],f.wallMask[i],f.objectCollisionMask[i],
    ...layers.map(([m,b])=>f[b][f[m][i]] || null), f.protectedRouteMask[i]];
}

export function k1FinalMapSHA(fragment,meter=resourceMeter(),captureCollision=null) {
  const {width,height} = fragment.bounds;
  if (width>64 || height>64 || width*height>4096) fail('E_GOAL_WINDOW','K1 map exceeds signed 64x64 bounds');
  for (const key of fields) if (!ArrayBuffer.isView(fragment[key]) || fragment[key].length!==width*height) {
    fail('E_GOAL_IDENTITY',`K1 final channel is missing: ${key}`);
  }
  const channels=fields.map(k=>{
    const chunks=[];
    for(let i=0;i<fragment[k].length;i+=256){
      const length=Math.min(256,fragment[k].length-i);
      meter.charge(length*2,length*8);
      chunks.push(meter.hash(Array.from(fragment[k].subarray(i,i+length),(value,j)=>{
        // Fold the immutable collision read-set into these existing channel
        // reads; no second global scan or producer invocation is necessary.
        if(captureCollision && k==='floorMask') captureCollision[i+j]=value?0:1;
        else if(captureCollision && (k==='wallMask'||k==='objectCollisionMask') && value) captureCollision[i+j]=1;
        return value;
      }),length*8));
    }
    return [k,chunks];
  });
  return meter.hash({bounds:fragment.bounds,channels,
    bindings:layers.map(([,b])=>Array.from(fragment[b],v=>v??null))});
}

function footprintCoverage(fragment, protectedIndices,meter) {
  const b=fragment.bounds;
  const coverage=[];
  meter.charge(fragment.objectMap.length);
  for (let i=0;i<fragment.objectMap.length;i++) {
    if (!fragment.objectMap[i]) continue;
    const binding=fragment.objectBindings[fragment.objectMap[i]];
    if (!binding) fail('E_GOAL_IDENTITY','K1 object slot has no binding');
    const normalized=normalizeBinding('object',binding);
    const asset=CORE_VISUAL_LIBRARY.asset(normalized.asset);
    for (const [dx,dy] of rotatedObjectFootprint(asset.footprint,normalized.orientation)) {
      meter.charge(1);
      const p={x:b.x+i%b.width+dx,y:b.y+Math.floor(i/b.width)+dy};
      if (inside(b,p) && protectedIndices.has(indexAt(b,p))) coverage.push([i,indexAt(b,p),binding]);
    }
  }
  return coverage;
}

function producerIdentity(view,plan,meter) {
  const records=canonicalRiverRecords(view,plan),selected=selectCanonicalRiver(records);
  meter.charge(records.reduce((n,r)=>n+r.river.points.length,0)*3+selected.payload.land.length*2);
  const landChunks=[];
  for(let i=0;i<selected.payload.land.length;i+=256) landChunks.push(meter.hash(Array.from(selected.payload.land.slice(i,i+256))));
  return meter.hash({resourceId:selected.resourceId,river:selected.river,landChunks,
    selection:records.map(r=>[r.resourceId,r.river.canonicalFeatureId,r.river.canonicalFeatureHash,r.river.points.length]),
    definitionHash:plan.definitionHash,dependencyHash:plan.dependencyHash,worldSeed:plan.worldSeed,canonicalBounds:plan.canonicalBounds});
}

function readSetFields(record, keys) {
  if (!record || typeof record !== 'object' || ![Object.prototype, null].includes(Object.getPrototypeOf(record))) {
    fail('E_K1_NEGATIVE_PARENT', 'K1 read-set snapshot must be a plain record');
  }
  const fields = Object.getOwnPropertyDescriptors(record);
  if (Reflect.ownKeys(fields).length !== keys.length
    || keys.some(key => !fields[key]?.enumerable || !Object.hasOwn(fields[key], 'value'))) {
    fail('E_K1_NEGATIVE_PARENT', 'K1 read-set snapshot fields differ');
  }
  return keys.map(key => fields[key].value);
}

function readSetProfile(snapshot) {
  const [artifact, selectionPlan] = readSetFields(snapshot, ['artifact', 'selectionPlan']);
  const [descriptor, serializedDescriptor, provenance] = readSetFields(artifact, ['descriptor', 'serializedDescriptor', 'provenance']);
  if (typeof serializedDescriptor !== 'string') fail('E_K1_NEGATIVE_PARENT', 'K1 read-set snapshot is missing descriptor bytes');
  return { descriptor, serializedDescriptor, provenance, selectionPlan };
}

function parentReadSet(result, meter, split = null) {
  const plan = { id: result.geographyPlan.id, definitionHash: result.geographyPlan.definitionHash,
    dependencyHash: result.geographyPlan.dependencyHash, worldSeed: result.geographyPlan.worldSeed,
    canonicalBounds: result.geographyPlan.canonicalBounds };
  const attempt = result.geographyAttempt;
  const root = readSetProfile(result.mmeProfile), admitted = readSetProfile(result.mmeAdmittedProfile);
  // A normalized profile stores the canonical descriptor both as an object
  // and as quoted JSON. UTF-8, string escaping and the other fields can only
  // add bytes to this lower bound. Preserve historical certificate accounting
  // when the original encoding can fit.
  const minBytes = (root.serializedDescriptor.length + admitted.serializedDescriptor.length) * 2;
  const useParts = split ?? !meter.canFitHash(minBytes);
  if (!useParts) {
    return { digest: meter.hash({ plan, attempt, rootProfile: result.mmeProfile, admittedProfile: result.mmeAdmittedProfile }), split: false };
  }
  // The private fork verifier compares this digest against the same complete
  // read set. Separate hash inputs reduce peak scratch while all hash work
  // stays charged and each descriptor representation remains authenticated.
  const hashProfile = profile => meter.hash(Object.fromEntries(
    Object.entries(profile).map(([key, value]) => [key, meter.hash(value)])
  ));
  return { digest: meter.hash({ schemaVersion: 'k1-parent-read-set-components-v1', plan, attempt,
    rootProfile: hashProfile(root), admittedProfile: hashProfile(admitted) }), split: true };
}

export function createK1Reservation({view,plan,fragment,profile,seed,floor,mode='exploration',producerCounts=null}) {
  const meter=resourceMeter(view.preflight || null);
  const hash=value=>meter.hash(value);
  const binding=k1BindingForDescriptor(profile.descriptor);
  const canonicalBounds=plan.canonicalBounds;
  if (!equal(fragment.bounds,profile.selectionPlan.bounds) || fragment.bounds.width>64 || fragment.bounds.height>64
    || canonicalBounds.width*canonicalBounds.height>4096) fail('E_GOAL_WINDOW','K1 bounded canonical/window closure unavailable');
  const records=canonicalRiverRecords(view,plan), selected=selectCanonicalRiver(records);
  const candidate=downstreamBankCandidate(selected,fragment,canonicalBounds,binding.entryMinimumDownstreamPathEdges);
  if (!equal(canonicalWindow(selected.river.source,candidate.bank,canonicalBounds,binding.maxWindowCells),fragment.bounds)) {
    fail('E_GOAL_WINDOW','K1 fixed selected Window does not enclose its canonical source/Bank');
  }
  const indices=new Set(), prefix=[];
  const points=selected.river.points, riverCells=new Set(points.map(p=>`${p.x},${p.y}`));
  let units=0;
  for (let i=0;i<=candidate.pointIndex;i++) {
    if (i) units+=Math.abs(points[i].x-points[i-1].x)+Math.abs(points[i].y-points[i-1].y);
    if (units<24) continue;
    for (const [dx,dy] of [[0,-1],[-1,0],[1,0],[0,1]]) {
      const bank={x:points[i].x+dx,y:points[i].y+dy};
      // Canonically outside cells and same-river cells are immutable geometry,
      // never unmeasured final terrain. An unknown in-canonical off-window cell
      // is a pre-admission failure; it cannot silently disappear from prefix.
      if (!inside(canonicalBounds,bank) || riverCells.has(`${bank.x},${bank.y}`)) {
        prefix.push({pointIndex:i,bank,coverage:'IMMUTABLE_GEOMETRY',reason:!inside(canonicalBounds,bank)?'outside-canonical':'river-cell'}); continue;
      }
      if (!inside(fragment.bounds,bank)) fail('BLOCKED_WINDOW_FEASIBILITY','earlier K1 Bank has no measured/guarded Window coverage');
      const index=indexAt(fragment.bounds,bank); indices.add(index);
      prefix.push({pointIndex:i,arc4:units,bank,index,coverage:'FINAL_MEASURED_REQUIRED',initial:semanticCell(fragment,index)});
    }
  }
  const source=selected.river.source;
  if (!inside(fragment.bounds,source) || !inside(fragment.bounds,candidate.entry)) fail('E_GOAL_WINDOW','K1 source/Entry outside Window');
  for (const point of points.slice(0,candidate.pointIndex+1)) {
    if (!inside(fragment.bounds,point)) fail('BLOCKED_WINDOW_FEASIBILITY','K1 real river prefix lacks Window closure');
    indices.add(indexAt(fragment.bounds,point));
  }
  const producerSHA=producerIdentity(view,plan,meter);
  if ((plan.worldSeed>>>0)!==(seed>>>0) || (selected.payload.provenance?.worldSeed>>>0)!==(seed>>>0)) fail('E_GOAL_IDENTITY','K1 Producer seed drift');
  const reservation=immutable({schemaVersion:'mme-prefix-reservation-plan-v1',metric:'K1-ARC4',
    canonicalFeatureId:selected.river.canonicalFeatureId,canonicalFeatureHash:selected.river.canonicalFeatureHash,
    source:{...source},entry:{...candidate.entry},bank:{...candidate.bank},arc4:candidate.pathEdges,
    producerSHA,producerResourceId:selected.resourceId,points:points.map(p=>({...p})),canonicalBounds:{...canonicalBounds},
    window:{...fragment.bounds},prefix,writerRegistrySHA:hash(K1_WRITER_REGISTRY)});
  const retryPolicy=immutable({authorityKind:'SIGNED_K1_NO_ALTERNATE',authority:'mex112-architecture-v2#/goals/K1',
    amendmentBlob:'71082e5dc269b5f31de62050b37846a511eb1600',allowedAttemptIds:[0],allowedPostAdmissionReruns:0,ceiling:1,exhaustionRule:'FAIL_STOP'});
  const attempt=immutable({schemaVersion:'mme-attempt-execution-plan-v1',attemptId:0,playerSeed:seed>>>0,generationSeed:seed>>>0,
    floor,mode,descriptorSHA:profile.artifact.provenance.compiledDescriptorSha256,selectionKey:profile.selectionPlan.selectionKey,
    geographyRef:profile.descriptor.worldGeographyRef,producerSHA,window:{...fragment.bounds},
    prefixReservationSHA:hash(reservation),retryPolicy,retryPolicySHA:hash(retryPolicy)});
  const baseline=new Map([...indices].map(i=>[i,semanticCell(fragment,i)]));
  const mask=new Uint8Array(fragment.floorMask.length); for (const i of indices) mask[i]=1;
  const journal=[]; let lastOrder=-1, sealed=false, admittedStage=null;
  const scratchBytes=fragment.floorMask.length*18+new TextEncoder().encode(canonicalMMESerialize(reservation)).length*4;
  if (scratchBytes>K1_SCRATCH_LIMIT) fail('E_K1_RESOURCE','K1 reservation exceeds scratch budget');
  meter.charge(points.length*4+prefix.length*7,scratchBytes);
  meter.retain(scratchBytes);
  const initialFootprints=footprintCoverage(fragment,indices,meter);
  const checkpoint=(id,current,{skipped=false,evidence=null}={})=>{
    const writer=K1_WRITER_REGISTRY.find(w=>w.id===id);
    if (!writer || writer.order<=lastOrder || sealed || writer.id!==K1_WRITER_REGISTRY[journal.length]?.id) fail('E_K1_WRITER','unknown, missing, repeated, out-of-order or post-seal K1 writer',{id,lastOrder});
    if (writer.order>0 && !admittedStage) fail('E_GOAL_IDENTITY','K1 writer ran before Stage A1 admission and seal');
    lastOrder=writer.order;
    meter.charge(indices.size*7,scratchBytes);
    if (!equal(current.bounds,reservation.window)) fail('E_GOAL_WINDOW','K1 writer changed Window');
    for (const [i,initial] of baseline) if (!equal(semanticCell(current,i),initial)) {
      fail('E_K1_WRITE_GUARD','K1 writer changed a reserved prefix channel',{writer:id,index:i,initial,actual:semanticCell(current,i)});
    }
    if(!skipped && writer.channels.includes('object') && !equal(footprintCoverage(current,indices,meter),initialFootprints)) {
      fail('E_K1_WRITE_GUARD','K1 writer changed an outside-anchor protected object footprint',{writer:id});
    }
    journal.push(immutable({ordinal:journal.length,writer:id,callsite:writer.callsite,
      channels:writer.channels,status:skipped?'SKIPPED':'EXECUTED',protectedChanges:0,
      protectedSHA:hash([...baseline]),evidence}));
  };
  return {reservation,attempt,mask,journal,checkpoint,indices,meter,producerCounts,initialFootprints,
    assertPrefix(current,budget=meter){
      for(const [i,initial] of baseline){budget.charge(7);
        if(!equal(semanticCell(current,i),initial)) fail('E_K1_WRITE_GUARD','post-certificate protected channel changed',{index:i});}
    },
    admit(admittedProfile,rootProfile=admittedProfile) {
      if (admittedStage || admittedProfile.artifact.provenance.compiledDescriptorSha256!==attempt.descriptorSHA
        || admittedProfile.selectionPlan.selectionKey!==attempt.selectionKey) fail('E_GOAL_IDENTITY','K1 Stage admission does not match reservation');
      admittedStage=immutable({schemaVersion:'mme-admitted-stage-receipt-v1',floor:attempt.floor,mode:attempt.mode,
        rootDescriptorSHA:rootProfile.artifact.provenance.compiledDescriptorSha256,descriptorSHA:attempt.descriptorSHA,
        selectionKey:attempt.selectionKey,producerSHA:attempt.producerSHA,attemptExecutionPlanSHA:hash(attempt),prefixReservationSHA:hash(reservation)});
      return admittedStage;
    },
    get stage(){return admittedStage;},
    get budget(){return {...meter.snapshot(),auditPrimitiveVisits:meter.snapshot().primitiveCellVisits,
      scratchBytes:meter.snapshot().scratchPayloadUpperBoundBytes,producerInvocations:producerCounts?.planCalls ?? null,producerCounts};},
    seal(){
      if(journal.length!==K1_WRITER_REGISTRY.filter(w=>w.order<70).length) fail('E_K1_WRITER','incomplete K1 WriterLedger cannot seal');
      sealed=true;return immutable(structuredClone(journal));}};
}

function verifyFinalPrefixCore({runtime,result,profile,execution,meter,projectionOverride=null}) {
  const view=result.geographyBackend.get(result.geographyPlan.canonicalBounds);
  // Canonical scan / D8 distance / candidate and projection checks are bounded
  // against their real input sizes, in addition to the explicit channel scans.
  const producerRows=result.geographyPlan.primaryNetworks.filter(p=>p.kind==='river');
  const pointCount=producerRows.reduce((n,p)=>n+(view.primaryNaturalFeatures[p.resourceId]?.value?.riverItems||[])
    .reduce((m,r)=>m+r.points.length,0),0);
  meter.charge(pointCount*3+execution.reservation.points.length*8+execution.reservation.prefix.length*4);
  const consumed=consumeMMEK1TerminalBinding({runtime,result,artifact:profile.artifact,descriptor:profile.descriptor,
    selectionPlan:profile.selectionPlan,binding:k1BindingForDescriptor(profile.descriptor),
    expectedSeed:execution.attempt.playerSeed,projectionOverride});
  if(!equal(consumed.bank,execution.reservation.bank)||!equal(consumed.entry,execution.reservation.entry)) fail('E_GOAL_BANK','final first K1 Bank differs from reservation');
  const coverage=footprintCoverage(result.world.fragment,execution.indices,meter);
  if(!equal(coverage,execution.initialFootprints)) fail('E_K1_WRITE_GUARD','final object footprint changed protected K1 prefix');
  if(coverage.some(([,i,b])=>i===indexAt(execution.attempt.window,execution.reservation.bank)&&b.collision==='blocking')) fail('E_GOAL_BANK','K1 final Bank blocked by footprint');
  for(const row of execution.reservation.prefix.filter(p=>p.coverage==='FINAL_MEASURED_REQUIRED')){
    meter.charge(7);
    if(!equal(semanticCell(result.world.fragment,row.index),row.initial)) fail('E_K1_WRITE_GUARD','final K1 prefix channel changed');
  }
  const actualProducer=producerIdentity(view,result.geographyPlan,meter);
  if(actualProducer!==execution.attempt.producerSHA) fail('E_GOAL_IDENTITY','K1 canonical Producer changed after reservation');
  return consumed;
}

export function certifyK1Result({runtime,result,profile,execution}) {
  const hash=value=>execution.meter.hash(value);
  const {reservation,attempt}=execution;
  if(execution.producerCounts?.planCalls!==1 || execution.producerCounts?.mapCalls!==1) fail('E_K1_RESOURCE','K1 Producer invocation receipt is not exactly one');
  const a=result.geographyAttempt;
  if (a?.attempt!==0 || a.generationSeed!==attempt.generationSeed || a.playerSeed!==attempt.playerSeed
    || !equal(a.requestedBounds,attempt.window) || result.definition!==runtime.resource('worldGeography',attempt.geographyRef)) {
    fail('E_GOAL_IDENTITY','official K1 execution drifted from its sealed AttemptExecutionPlan');
  }
  execution.checkpoint('final-readers',result.world.fragment);
  const consumed=verifyFinalPrefixCore({runtime,result,profile,execution,meter:execution.meter});
  const ledger=execution.seal();
  const stage=execution.stage;
  if (!stage) fail('E_GOAL_IDENTITY','K1 final certificate requires actual sealed A1 Stage');
  const collisionReadSet=new Uint8Array(result.world.fragment.floorMask.length);
  execution.meter.charge(0,execution.budget.scratchBytes+collisionReadSet.byteLength);
  const mapSHA=k1FinalMapSHA(result.world.fragment,execution.meter,collisionReadSet);
  const readSet=parentReadSet(result,execution.meter);
  // Receipt digest serialization is reserved before freezing the budget it
  // signs. The margin covers budget numeric fields and final wrapper fields.
  const receiptHashBound=new TextEncoder().encode(canonicalMMESerialize({ledger,stage,reservationSHA:hash(reservation),mapSHA})).length+8192;
  execution.meter.reserveHashBytes(receiptHashBound);
  const certificate=immutable({schemaVersion:'mme-final-prefix-certificate-v1',status:'POSTWRITE_VERIFIED',
    stage,stageSHA:hash(stage),attemptExecutionPlanSHA:hash(attempt),prefixReservationSHA:hash(reservation),
    writerRegistrySHA:hash(K1_WRITER_REGISTRY),writerLedger:ledger,writerLedgerSHA:hash(ledger),
    lastRelevantWriter:ledger.filter(w=>w.status==='EXECUTED' && w.channels.length).at(-1)?.writer,
    finalMapSHA:mapSHA,canonicalFeatureId:consumed.canonicalFeatureId,source:consumed.source,entry:consumed.entry,
    bank:consumed.bank,arc4:consumed.downstreamPathEdges,window:consumed.window,
    noLaterWriterProof:'WG45-A/B source-inventory + main fixed-grid materialization prepublish guard; native goal/lifecycle extensions NOT_DUE',
    sourceClosureSHA:hash(K1_SOURCE_CLOSURE),
    budgets:{...execution.budget,scope:'C_PREFIX_PHASE; complete map-family budget is in grid handoff'}});
  const certificateSHA=mmeSha256Hex(canonicalMMESerialize(certificate));
  parents.set(certificate,{runtime,profile,result,execution,readSet,collisionReadSet,gridHandoff:null});
  return {integration:immutable({...consumed,executionFloor:attempt.floor,executionMode:attempt.mode,
    attemptExecutionPlan:attempt,prefixReservationPlan:reservation,finalPrefixCertificate:certificate,
    finalPrefixCertificateSHA:certificateSHA}),certificate};
}

// A separate isolated clone of an authenticated, completed production parent.
// No callback is injected into production generation and no writer reruns.
export function verifyK1PostwriteFork(parent,{projectionOverride=null,canonicalViewOverride=null,fragmentOverride=null}={}) {
  const certificate=parent?.mmeK1TerminalIntegration?.finalPrefixCertificate;
  const authenticated=parents.get(certificate);
  const meter=resourceMeter();
  if (!authenticated || parent.world!==authenticated.result.world || parent.geographyBackend!==authenticated.result.geographyBackend
    || parent.definition!==authenticated.result.definition
    || parentReadSet(parent,meter,authenticated.readSet.split).digest!==authenticated.readSet.digest
    || k1FinalMapSHA(parent.world.fragment,meter)!==certificate.finalMapSHA
    || producerIdentity(parent.geographyBackend.get(parent.geographyPlan.canonicalBounds),parent.geographyPlan,meter)!==authenticated.execution.attempt.producerSHA) {
    fail('E_K1_NEGATIVE_PARENT','K1 fork requires the unchanged authentic postwrite parent');
  }
  const {runtime,profile}=authenticated;
  meter.charge(parent.world.fragment.floorMask.length*9,parent.world.fragment.floorMask.length*18);
  const fragment=createMapFragment(parent.world.fragment.bounds,fragmentOverride || parent.world.fragment);
  const result={...authenticated.result,world:{...parent.world,fragment},...(canonicalViewOverride?{geographyBackend:{get:()=>structuredClone(canonicalViewOverride)}}:{})};
  // The same production K1 verifier; error ownership precedes attestation join.
  const consumed=verifyFinalPrefixCore({runtime,result,profile,execution:authenticated.execution,meter,projectionOverride});
  // An override is a typed test mutation; the normal clone has no writer and
  // therefore needs no second global hash. Verify all protected cells directly.
  if(fragmentOverride) {
    for(const i of authenticated.execution.indices) {
      meter.charge(7);
      if(!equal(semanticCell(fragment,i),semanticCell(parent.world.fragment,i))) fail('E_K1_WRITE_GUARD','postwrite child changed protected final map');
    }
  }
  return consumed;
}

export function verifyK1GridMaterialization(integration,fragment,grid) {
  if (!integration) return null;
  const c=integration.finalPrefixCertificate;
  const authenticated=parents.get(c);
  if(!authenticated || fragment!==authenticated.result.world.fragment) fail('E_GOAL_IDENTITY','K1 map lost production certificate before materialization');
  const previous=authenticated.gridHandoff;
  if(previous?.grid===grid) {
    // The native prepublish call repeats no global solve: rows are immutable,
    // and every protected static channel is rechecked against the reservation.
    authenticated.execution.assertPrefix(fragment);
    for(const i of authenticated.execution.indices){
      authenticated.execution.meter.charge(2);
      const b=c.window,x=i%b.width,y=Math.floor(i/b.width);
      if(grid[y][x]!==authenticated.collisionReadSet[i]) fail('E_GOAL_BANK','K1 cached handoff collision changed');
    }
    return immutable({...previous.receipt,writer:'floor-handoff',budgets:{...authenticated.execution.meter.snapshot(),
      scope:'COMPLETE_K1_MAP_FAMILY_THROUGH_NATIVE_PREPUBLISH'}});
  }
  // First native materialization shares the original map-family meter. A
  // different grid argument is a separate explicit receipt-verification probe.
  const meter=previous?resourceMeter():authenticated.execution.meter;
  const b=c.window;
  if (grid.length!==b.height || grid.some(r=>r.length!==b.width)) fail('E_GOAL_WINDOW','K1 grid dimensions changed');
  for (let y=0;y<b.height;y++) for (let x=0;x<b.width;x++) {
    meter.charge(5);
    const i=y*b.width+x, collision=fragment.floorMask[i]&&!fragment.wallMask[i]&&!fragment.objectCollisionMask[i]?0:1;
    if (grid[y][x]!==collision || collision!==authenticated.collisionReadSet[i]) fail('E_GOAL_BANK','K1 Host grid materialization changed collision');
  }
  meter.charge(b.width*b.height);
  const gridSHA=meter.hash(grid);
  const receipt=immutable({schemaVersion:'mme-k1-grid-handoff-v1',finalPrefixCertificateSHA:integration.finalPrefixCertificateSHA,gridSHA,
    writer:'grid-materialization',status:'VERIFIED_READER',cells:b.width*b.height,
    budgets:{...meter.snapshot(),scope:previous?'EXPLICIT_RECEIPT_VERIFICATION':'COMPLETE_K1_MAP_FAMILY_THROUGH_GRID'}});
  if(!previous){grid.forEach(Object.freeze);Object.freeze(grid);authenticated.gridHandoff={grid,receipt};}
  return receipt;
}

// MEX-11.8 (CONTRACT-DELTA D-11): live enemy-list checks after a defeat, at a
// stair-state check and at the clear are not map primitives, so they are not
// charged to the K1 map-family visit cap (the 11.4 trace verifier is excluded
// for the same reason). Each one keeps its own bounded counter per map.
const LIVE_SCAN_LIMIT = 65536;
const liveScans = new WeakMap();
const liveScanRollback = new WeakMap();
export function chargeObjectiveLiveScan(integration, enemyVisits) {
  const authenticated = parents.get(integration?.finalPrefixCertificate);
  if (!authenticated || !Number.isSafeInteger(enemyVisits) || enemyVisits < 0) fail('E_K1_RESOURCE', 'invalid objective live-scan receipt');
  const previous = liveScans.get(authenticated) ?? { visits: 0, receipt: null };
  const total = previous.visits + enemyVisits;
  if (total > LIVE_SCAN_LIMIT) fail('E_K1_RESOURCE', 'objective live-scan bound exhausted', { total, limit: LIVE_SCAN_LIMIT });
  const receipt = immutable({ liveScanVisits: total, liveScanLimit: LIVE_SCAN_LIMIT, scope: 'OBJECTIVE_LIVE_ENEMY_SCAN' });
  // Keep rollback state private and bind it to this exact receipt. A stale
  // rollback cannot rewind a later live scan for the same authenticated map.
  liveScanRollback.set(receipt, { authenticated, previous, total });
  liveScans.set(authenticated, { visits: total, receipt });
  return receipt;
}

export function rollbackObjectiveLiveScan(integration, receipt) {
  const authenticated = parents.get(integration?.finalPrefixCertificate);
  const prior = receipt && liveScanRollback.get(receipt);
  if (!authenticated || !prior || prior.authenticated !== authenticated) return false;
  const current = liveScans.get(authenticated);
  if (current?.receipt !== receipt || current.visits !== prior.total) return false;
  liveScans.set(authenticated, prior.previous);
  liveScanRollback.delete(receipt);
  return true;
}

// All 11.4 objective path work shares the authenticated K1 map-family budget.
export function chargeK1ObjectiveWork(integration, visits, scratchBytes) {
  const authenticated = parents.get(integration?.finalPrefixCertificate);
  if (!authenticated || !Number.isSafeInteger(visits) || visits < 0
    || !Number.isSafeInteger(scratchBytes) || scratchBytes < 0) fail('E_K1_RESOURCE', 'invalid objective work receipt');
  const meter = authenticated.execution.meter;
  // MEX-11.8 correction (see CONTRACT-DELTA D-10): live set = retained + route,
  // not certification peak + route (the peak is a transient read-set hash).
  meter.chargeLive(visits, scratchBytes);
  return immutable({ ...meter.snapshot(), scope: 'COMPLETE_K1_MAP_FAMILY_WITH_OBJECTIVE' });
}

export function assertK1ObjectiveGrid(integration, fragment, grid) {
  const authenticated = parents.get(integration?.finalPrefixCertificate);
  if (!authenticated || authenticated.result.world.fragment !== fragment || authenticated.gridHandoff?.grid !== grid) {
    fail('E_GOAL_IDENTITY', 'objective grid is not the authenticated production K1 grid');
  }
}
