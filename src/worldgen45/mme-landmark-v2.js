// Optional MEX-05 MME contract. No Host collision/interaction/RNG semantics.
import { CORE_VISUAL_LIBRARY } from "../core-visuals/catalog.js";
import { BINDING_LIMITS } from "../core-visuals/bindings.js";
import { canonicalMMESerialize } from "./mme-contract.js";
import { createMapFragment } from '../worldgen3/map-fragment.js';
import { validateComposites, preflightComposite, commitCompositeFragment, finalizeComposites, compositePlacementFailure, COMPOSITE_LIMITS } from './mme-composite.js';
import { consumerPlacementRuntime } from './mme-composite-consumer-placement.js';
export const LANDMARK_V2 = "mme-landmark-policy-v2";
const fail = m => { const e = new TypeError(`MME landmark v2: ${m}`); e.category = "contract-violation"; e.stage = "mme-landmark-v2"; e.retryable = false; throw e; };
const exact = (x, keys, label) => {
  if (!x || typeof x !== "object" || Array.isArray(x)
    || Object.keys(x).length !== keys.length || keys.some(k => !Object.hasOwn(x,k))) fail(`${label}: unknown/missing fields`);
};
const integer = (x,lo,hi,label) => { if (!Number.isSafeInteger(x) || x<lo || x>hi) fail(`invalid ${label}`); };
const band = (x,label) => { exact(x,["min","max"],label); integer(x.min,0,4096,label); integer(x.max,x.min,4096,label); };
const compare = (a,b) => a < b ? -1 : a > b ? 1 : 0;
export function landmarkAsset(row) {
  exact(row.asset,["kind","binding"],"asset");
  if (row.asset.kind !== "core-object-binding-v1") fail("unsupported asset/composite authority");
  exact(row.asset.binding,["asset","collision"],"object binding");
  if (row.asset.binding.collision !== "passable") fail("only existing passable marker semantics supported");
  const asset = CORE_VISUAL_LIBRARY.asset(row.asset.binding.asset);
  if (asset.kind !== "object" || !asset.footprint?.length || asset.footprint.length > 9
    || !asset.footprint.some(([x,y])=>x===0 && y===0)) fail("unsupported object footprint");
  return asset;
}
export function validateLandmarksV2(policy, spatialIntent) {
  exact(policy,["schemaVersion","landmarks"],"policy");
  if (policy.schemaVersion !== LANDMARK_V2 || !Array.isArray(policy.landmarks)
    || policy.landmarks.length < 1 || policy.landmarks.length > 16) fail("invalid policy/landmark budget");
  if (spatialIntent?.schemaVersion !== "mme-spatial-intent-v2") fail("explicit spatial v2 required");
  for (const row of policy.landmarks) {
    exact(row,["id","class","requiredness","candidatePolicy","placementPolicy","approachCellRule",
      "collisionExclusion","minimumRouteRelation","evidenceIdentity","asset","constraints"],"landmark");
    if (row.candidatePolicy !== "stable-geographic") fail("unsupported candidate policy; no nearest fallback");
    landmarkAsset(row);
    const c = row.constraints;
    exact(c,["regionId","biomeRef","spawnDistance","protectedRouteDistance","spacing","terrain","footprint","approach","ownership"],"constraints");
    if (c.regionId !== null && !spatialIntent.regions.some(r=>r.id===c.regionId)) fail("unknown Region reference");
    if (c.biomeRef !== null && (typeof c.biomeRef !== "string" || !/^[a-z0-9-]+:[a-z0-9-]+$/.test(c.biomeRef))) fail("invalid Biome reference");
    band(c.spawnDistance,"spawn walking distance"); band(c.spacing,"approach walking spacing");
    if (c.protectedRouteDistance !== null) band(c.protectedRouteDistance,"protected route walking proximity");
    if (c.terrain !== "walkable-floor-v1" || c.footprint !== "asset-footprint-v1"
      || c.approach !== "clear-cardinal-v1" || c.ownership !== "unowned-or-region-source-v1") fail("unsupported terrain/footprint/approach/ownership authority");
  }
  return policy;
}
export function normalizeLandmarksV2(policy) {
  const p = structuredClone(policy);
  p.landmarks.sort((a,b)=>compare(a.id,b.id));
  for (const r of p.landmarks) r.collisionExclusion.semanticOwners.sort(compare);
  return p;
}
// Execution priority is independent of ID-sorted authoring/descriptor normalization.
function placementOrder(bindings, floorIndex) {
  const required = new Set([
    ...bindings.explorationProfile.requiredLandmarkIds,
    ...bindings.depthProfile.floorProgression[floorIndex - 1].requiredLandmarkIds,
    ...bindings.landmarkPolicy.landmarks.filter(r => r.requiredness === "required").map(r => r.id),
  ]);
  const priority = row => required.has(row.id) ? (row.class === "primary" ? 0 : 1)
    : row.class === "secondary" ? 2 : 3;
  return { required, rows: [...bindings.landmarkPolicy.landmarks].sort((a,b) =>
    priority(a) - priority(b) || compare(a.id,b.id)) };
}
const inside = (f,i) => i>=0 && i<f.floorMask.length && i%f.bounds.width>0
  && i%f.bounds.width<f.bounds.width-1 && Math.floor(i/f.bounds.width)>0 && Math.floor(i/f.bounds.width)<f.bounds.height-1;
const walk = (f,i) => inside(f,i) && f.floorMask[i]===1 && !f.wallMask[i] && !f.objectCollisionMask[i];
const clear = (f,i) => walk(f,i) && !f.objectMap[i] && !f.decorationMap[i];
const inBand = (n,b) => n>=b.min && n<=b.max;
function footprint(f,index,asset) {
  const {width,height}=f.bounds, x=index%width,y=Math.floor(index/width);
  return asset.footprint.map(([dx,dy]) => x+dx<0 || y+dy<0 || x+dx>=width || y+dy>=height ? -1 : (y+dy)*width+x+dx);
}
function domain(f,row,context,h) {
  const c=row.constraints, region=c.regionId===null?null:context.regions.find(r=>r.id===c.regionId);
  if (c.regionId!==null && !region) fail("Runtime Region unavailable");
  const categories=context.view?.biomeAssignment?.value?.categories;
  if (!Array.isArray(categories)) fail("formal Biome authority unavailable");
  const table=new Map(categories.map((v,i)=>[v.index??i,v.biome??v.id]));
  if (c.biomeRef!==null && ![...table.values()].includes(c.biomeRef)) fail("Biome absent from formal Geography");
  const cells=region?new Set(region.candidateCells.map(p=>(p.y-f.bounds.y)*f.bounds.width+p.x-f.bounds.x)):null;
  const biome=i => c.biomeRef===null || table.get(f.biomeMap[i])===c.biomeRef;
  return { region, accepts:i => (!cells || cells.has(i)) && biome(i), biome };
}
function routeDistances(f,paths,h) {
  // Multi-source BFS over final collision, only reachable authored protected cells.
  const d=new Int32Array(f.floorMask.length); d.fill(-1);
  const queue=[];
  for(let i=0;i<d.length;i++) if(f.protectedRouteMask[i] && paths.distances[i]>=0) {d[i]=0;queue.push(i);}
  for(let head=0;head<queue.length;head++) h.forNeighbors(f.bounds,queue[head],n=>{
    if(d[n]<0 && walk(f,n)) {d[n]=d[queue[head]]+1;queue.push(n);}
  });
  return d;
}
function addBinding(f,binding) {
  if (!f.objectBindings.length) f.objectBindings.push(null);
  let slot=f.objectBindings.findIndex((b,i)=>i>0 && b && canonicalMMESerialize(b)===canonicalMMESerialize(binding));
  if(slot<0) {slot=f.objectBindings.length; if(slot>=BINDING_LIMITS.object) fail("object binding budget exceeded"); f.objectBindings.push(Object.freeze({...binding}));}
  return slot;
}
export function placeLandmarksV2(f,options,h) {
  if (!options.bindings.compositeRecipes) return placeLandmarkBatch(f,options,h);
  validateComposites(options.bindings.compositeRecipes,options.bindings);
  const trial=createMapFragment(f.bounds,f);
  const result=placeLandmarkBatch(trial,options,h);
  if(!finalizeLandmarksV2(trial,result,null,h).pass) throw compositePlacementFailure('batch-final-access',result.audits);
  commitCompositeFragment(f,trial);
  return result;
}
function placeLandmarkBatch(f,options,h) {
  const {bindings,selectionPlan,semanticOwnershipMask,spatialContext}=options;
  const policy=bindings.landmarkPolicy, area=f.floorMask.length;
  if(area>4096) fail("map budget exceeded");
  if(!spatialContext || !Array.isArray(spatialContext.regions) || spatialContext.ownerByCell?.length!==area
    || f.decorationMap?.length!==area) fail("canonical Runtime spatial context required");
  const spawn=h.findSpawn(f);let paths=h.shortestPaths(f,spawn);const route=h.routeStats(f,paths.distances);
  if(spawn<0 || !clear(f,spawn)) fail("spawn occupancy/Decoration invalid");
  let routeD=routeDistances(f,paths,h);
  const reservedDecoration=new Set(spatialContext.regions.flatMap(r=>r.cells.map(p=>(p.y-f.bounds.y)*f.bounds.width+p.x-f.bounds.x)));
  if(reservedDecoration.has(spawn)) fail("spatial Decoration allocation overlaps spawn");
  const occupied=new Set([spawn]), approaches=new Set([spawn]), placements=[], audits=[];
  const composites=[],compositeReserved=new Set();
  const before = Object.fromEntries(["floorMask","wallMask","objectCollisionMask","protectedRouteMask","decorationMap"].map(k=>[k,f[k].slice()]));
  const execution = placementOrder(bindings, options.floorIndex ?? 1);
  // MEX-11.6 AMEND-v2 writer execution receipt (v2 fungal assembly only).
  const observer=options.fixedComposite?.writerObserver ?? null;
  for(const row of execution.rows) {
    const recipe=bindings.compositeRecipes?.recipes.find(r=>r.landmarkId===row.id);
    const c=row.constraints, asset=landmarkAsset(row), membership=domain(f,row,spatialContext,h);
    const rejected={}, candidates=[], originRejections=[];
    const reject=r=>{rejected[r]=(rejected[r]||0)+1;};
    // MEX-11.6 W05 assembly hook (signed placementExtension): the Composite of
    // this landmark is anchored at the Producer's exact coreOffset instead of a
    // Region-ranked point. Biome and every later screen/preflight still apply;
    // the decorative Region witness is resolved separately outside the box.
    const fixed=options.fixedComposite?.landmarkId===row.id ? options.fixedComposite.originIndex : null;
    // MEX-11.6 AMEND-v2 opt-in Consumer placement: the Composite origin comes
    // from its declared finite domain (Landmark Biome still strict), not from
    // the decorative Region's candidate cells.
    const consumer=recipe && fixed===null && options.consumerPlacement?.recipeId===recipe.recipeId
      ? consumerPlacementRuntime(options.consumerPlacement,f,spatialContext.patches.find(p=>p.binding.bindingId===options.consumerPlacement.compositeOriginDomain.sourceBindingId).fragment.bounds) : null;
    const accepts=fixed!==null ? membership.biome : consumer ? j=>consumer.inOrigin(j) && membership.biome(j) : membership.accepts;
    for(let i=0;i<area;i++) {
      if(fixed!==null && i!==fixed) continue;
      const fp=footprint(f,i,asset);
      // Geographic/terrain -> reachability -> ownership/occupancy -> ranking.
      if(fp.some(j=>j<0 || !accepts(j))) {reject("outside-Region-or-Biome");continue;}
      // Opt-in Consumer placement: bounded per-origin record of the Landmark
      // screens after the Biome/domain screen (finite: at most the domain).
      const rejectAt=consumer ? r=>{reject(r);if(originRejections.length<1024)originRejections.push({origin:h.coordinates(f.bounds,i),reason:r});} : reject;
      if(fp.some(j=>!walk(f,j))) {rejectAt("terrain-or-collision");continue;}
      const possible=[];
      h.forNeighbors(f.bounds,i,a=>{if(paths.distances[a]>=0 && walk(f,a) && !fp.includes(a)) possible.push(a);});
      if(!possible.length) {rejectAt("unreachable-approach");continue;}
      if(fp.some(j=>semanticOwnershipMask[j] || f.protectedRouteMask[j]
        || spatialContext.ownerByCell[j] && spatialContext.ownerByCell[j]!==membership.region?.consumer.bindingId)) {rejectAt("protected-route-or-owner");continue;}
      if(fp.some(j=>!clear(f,j) || occupied.has(j) || approaches.has(j) || reservedDecoration.has(j))) {rejectAt("footprint-occupancy");continue;}
      const choices=possible.filter(a=>clear(f,a) && !occupied.has(a) && !reservedDecoration.has(a)
        && !compositeReserved.has(a)
        && (!recipe || a===i+f.bounds.width)
        && inBand(paths.distances[a],c.spawnDistance)
        && (c.protectedRouteDistance===null || inBand(routeD[a],c.protectedRouteDistance))
        && h.meetsRouteRelation(row.minimumRouteRelation,h.routeRelationship(f,i,a,paths.distances,route.reachableProtectedRouteCellCount),true)
        && placements.every(p=>inBand(p.spacingPaths[a],c.spacing) && inBand(p.spacingPaths[a],p.policy.constraints.spacing)));
      if(!choices.length) {rejectAt("approach-distance-route-spacing-or-occupancy");continue;}
      choices.sort((a,b)=>a-b);
      const point=h.coordinates(f.bounds,i);
      if(fp.some(j=>compositeReserved.has(j))) {rejectAt('composite-ownership');continue;}
      candidates.push({index:i,approach:choices[0],footprint:fp,point,rank:h.hashRank(selectionPlan.seed,selectionPlan.logicalWorldId,row.id,point)});
    }
    if(consumer) candidates.sort((a,b)=>consumer.priority(a.index)-consumer.priority(b.index) || a.point.y-b.point.y || a.point.x-b.point.x);
    else candidates.sort((a,b)=>a.rank-b.rank || a.point.y-b.point.y || a.point.x-b.point.x);
    const audit={id:row.id,candidateCount:candidates.length,rejected,selected:candidates[0]?.point??null,...(consumer ? {consumerPlacement:consumer.version,originDomain:consumer.originDomain,memberBiomePolicyStatus:consumer.decisionStatus,landmarkScreens:originRejections} : {})}; audits.push(audit);
    let chosen=candidates[0];
    if(recipe) {
      audit.compositeAttempts=[];chosen=null;
      const fixedRoleBiomes=options.fixedComposite?.landmarkId===row.id ? options.fixedComposite.roleBiomes : null;
      const trialOptions={...options,compositeReserved:new Set([...compositeReserved,...occupied,...approaches]),compositeMemberScope:consumer ? recipe.recipeId : null,
        compositeRoleBiomes:consumer?.roleBiomes ? {recipeId:recipe.recipeId,groups:consumer.roleBiomes}
          : fixedRoleBiomes ? {recipeId:recipe.recipeId,groups:fixedRoleBiomes} : null};
      const eligible=[];audit.compositeScreenRejections={};
      for(const candidate of candidates) {
        const screen=preflightComposite(f,recipe,candidate.index,{...trialOptions,compositeDryRun:true},h);
        if(screen.eligible){eligible.push(candidate);if(consumer && (audit.compositeScreens ??= []).length<512) audit.compositeScreens.push({origin:candidate.point,reason:'eligible'});}
        else {
          audit.compositeScreenRejections[screen.reason]=(audit.compositeScreenRejections[screen.reason] || 0)+1;
          // Opt-in Consumer placement keeps a bounded per-origin screen record.
          if(consumer && (audit.compositeScreens ??= []).length<512) audit.compositeScreens.push({origin:candidate.point,reason:screen.reason});
        }
      }
      audit.compositeEligibleCount=eligible.length;
      for(const candidate of eligible.slice(0,COMPOSITE_LIMITS.attempts)) {
        const attempt=preflightComposite(f,recipe,candidate.index,trialOptions,h);
        audit.compositeAttempts.push({origin:candidate.point,reason:attempt.reason || null});
        if(!attempt.trial) continue;
        // Check earlier objectives against the changed final collision, too.
        const pp=h.shortestPaths(attempt.trial,spawn),rd=routeDistances(attempt.trial,pp,h);
        const check=(p,a)=>inBand(pp.distances[a],p.constraints.spawnDistance) && (p.constraints.protectedRouteDistance===null || inBand(rd[a],p.constraints.protectedRouteDistance));
        if(!check(row,candidate.approach) || placements.some(p=>!check(p.policy,p.approach))) {audit.compositeAttempts.at(-1).reason='final-landmark-distance';continue;}
        if(placements.some(p=>{const d=h.shortestPaths(attempt.trial,p.approach).distances[candidate.approach];return !inBand(d,p.policy.constraints.spacing) || !inBand(d,row.constraints.spacing);})) {audit.compositeAttempts.at(-1).reason='final-spacing';continue;}
        observer?.begin(`mme-composite:${attempt.record.recipeId}@${attempt.record.origin.x},${attempt.record.origin.y}`,'composite-commit',f);
        commitCompositeFragment(f,attempt.trial);composites.push(attempt.record);for(const i of attempt.indices)compositeReserved.add(i);
        observer?.end(f,attempt.record.ownership);
        paths=pp;routeD=rd;chosen=candidate;break;
      }
      audit.selected=chosen?.point ?? null;
      if(!chosen) throw compositePlacementFailure(recipe.recipeId,audits);
    }
    if(!candidates.length) {
      const error=new Error(`MME landmark v2 ${row.id}: zero candidates; no nearest fallback`);
      error.category="contract-violation"; error.stage="mme-landmark-v2"; error.retryable=false; error.details={landmarkCandidates:audits}; throw error;
    }
    for(const i of chosen.footprint) occupied.add(i);
    approaches.add(chosen.approach);
    observer?.begin(`mme-landmark:${row.id}`,'landmark-marker',f);
    f.objectMap[chosen.index]=addBinding(f,row.asset.binding);
    observer?.end(f,{object:[chosen.index]});
    // MEX-11.6 fixed-core domain and MEX-11.9 v3 role-Biome domain. The latter
    // keeps the marker inside the authenticated source scope and delegates its
    // exact forest/wetland role to the real Composite member preflight.
    const fixedScope=fixed!==null && ['landmark-biome-in-source-scope-v1','role-biome-in-source-scope-v1'].includes(options.fixedComposite.coreDomain) ? options.fixedComposite.scope : null;
    const inFixedScope=i=>{const x=f.bounds.x+i%f.bounds.width,y=f.bounds.y+Math.floor(i/f.bounds.width);return x>=fixedScope.x && y>=fixedScope.y && x<fixedScope.x+fixedScope.width && y<fixedScope.y+fixedScope.height;};
    placements.push({...chosen,id:row.id,class:row.class,required:execution.required.has(row.id),policy:row,
      regionId:c.regionId,spacingPaths:h.shortestPaths(f,chosen.approach).distances,
      domainIndices:Array.from({length:area},(_,i)=>i).filter(fixedScope ? i=>membership.biome(i) && inFixedScope(i) : accepts)});
  }
  const channelFor={floorMask:'collision',wallMask:'collision',objectCollisionMask:'collision',decorationMap:'decoration'};
  for(const [k,mask] of Object.entries(before)) {
    const authorized=new Set(composites.flatMap(r=>r.ownership[channelFor[k]] || []));
    if(!mask.every((v,i)=>f[k][i]===v || authorized.has(i))) fail(`Host-owned ${k} changed outside composite authority`);
  }
  return {schemaVersion:LANDMARK_V2,profiles:bindings,selectionPlan,descriptorSha256:options.descriptorSha256,
    authoringDefinitionHash:options.authoringDefinitionHash,activeFloorIndex:options.floorIndex??1,
    protectedRouteMask:(options.expectedProtectedRouteMask||f.protectedRouteMask).slice(),
    semanticOwnershipMask:semanticOwnershipMask.slice(),placements,audits,spawn,
    spawnDecorationReservation:spatialContext.spawnDecorationReservation ?? null,
    ...(bindings.compositeRecipes ? {composites} : {}),
    floorBindingsSnapshot:canonicalMMESerialize(Array.from(f.floorBindings,x=>x??null)),
    terrainSnapshot:Object.fromEntries(["floorMask","wallMask","objectCollisionMask","biomeMap","floorMaterialMap"].map(k=>[k,f[k].slice()]))};
}
export function finalizeLandmarksV2(f,state,repairMetadata,h) {
  const compositeIntegration=state.composites ? finalizeComposites(f,state.composites,h) : null;
  const spawn=h.findSpawn(f),paths=h.shortestPaths(f,spawn),route=h.routeStats(f,paths.distances),routeD=routeDistances(f,paths,h);
  const protectedRouteMaskUnchanged=f.protectedRouteMask.every((v,i)=>v===state.protectedRouteMask[i]);
  const footprints=new Set(), approachSet=new Set(state.placements.map(p=>p.approach));
  const landmarks=state.placements.map(p=>{
    const row=p.policy,c=row.constraints,fp=footprint(f,p.index,landmarkAsset(row)), allowed=new Set(p.domainIndices),binding=f.objectBindings[f.objectMap[p.index]];
    const distance=paths.distances[p.approach];
    const relation=h.routeRelationship(f,p.index,p.approach,paths.distances,route.reachableProtectedRouteCellCount);
    const issues=[];
    if(canonicalMMESerialize(binding??null)!==canonicalMMESerialize(row.asset.binding)) issues.push("asset-binding-mismatch");
    if(!clear(f,p.approach) || !inBand(distance,c.spawnDistance) || !inBand(distance,{min:0,max:4096})) issues.push("approach-distance-or-occupancy");
    if(c.protectedRouteDistance!==null && !inBand(routeD[p.approach],c.protectedRouteDistance)) issues.push("route-proximity");
    if(!h.meetsRouteRelation(row.minimumRouteRelation,relation,distance>=0)) issues.push("route-relation");
    let adjacent=false; h.forNeighbors(f.bounds,p.index,i=>{if(i===p.approach) adjacent=true;});
    if(!adjacent || fp.includes(p.approach)) issues.push("invalid-approach-adjacency");
    for(const i of fp) {
      if(!walk(f,i) || !allowed.has(i) || state.semanticOwnershipMask[i] || f.protectedRouteMask[i]
        || f.decorationMap[i] || i!==p.index && f.objectMap[i] || footprints.has(i) || approachSet.has(i) || i===spawn) issues.push("footprint-domain-occupancy-or-protection");
      footprints.add(i);
    }
    const spacingPaths=h.shortestPaths(f,p.approach).distances;
    for(const q of state.placements) if(q.id!==p.id && !inBand(spacingPaths[q.approach],c.spacing)) issues.push("landmark-walking-spacing");
    return {id:p.id,class:p.class,required:p.required,evidenceIdentity:row.evidenceIdentity,
      runEvidenceIdentity:`${state.selectionPlan.logicalWorldId}:${state.descriptorSha256}:${state.selectionPlan.seed}:${row.evidenceIdentity}`,
      landmarkCell:h.coordinates(f.bounds,p.index),approachCell:h.coordinates(f.bounds,p.approach),
      footprintCells:fp.map(i=>h.coordinates(f.bounds,i)),regionId:c.regionId,biomeRef:c.biomeRef,
      shortestReachablePath:distance>=0?h.pathTo(p.approach,paths.parents,f.bounds):null,
      shortestReachablePathLength:distance>=0?distance:null,protectedRouteWalkingDistance:routeD[p.approach]>=0?routeD[p.approach]:null,
      landmarkObjectAsset:binding?.asset??null,landmarkObjectCollision:binding?.collision??null,
      protectedRouteRelationship:relation,candidateAudit:state.audits.find(a=>a.id===p.id),
      visibilityProxy:issues.length?"FAIL":"CLEAR_ADJACENT_CELL_AND_FOOTPRINT",screenshotVisibility:"NOT_RUN",
      unreachableReason:issues.join(",")||null,reachable:issues.length===0};
  });
  const requirements=state.profiles.explorationProfile.routeRequirements;
  const routePass=protectedRouteMaskUnchanged && route.reachableProtectedRouteCellCount>=requirements.minimumReachableProtectedRouteCells
    && route.reachableProtectedRouteComponentCount>=requirements.minimumProtectedRouteComponents
    && route.protectedRouteBranchPointCount>=requirements.minimumProtectedRouteBranchPoints;
  const terrainUnchanged=state.floorBindingsSnapshot===canonicalMMESerialize(Array.from(f.floorBindings,x=>x??null)) && Object.entries(state.terrainSnapshot).every(([k,mask])=>mask.every((v,i)=>f[k][i]===v));
  const pass=routePass && terrainUnchanged && landmarks.every(r=>r.reachable) && spawn===state.spawn && clear(f,spawn) && (!compositeIntegration || compositeIntegration.pass);
  const repair=h.repairEvidence(repairMetadata,f.floorMask.length);
  return {schemaVersion:"mme-landmark-route-evidence-v2",logicalWorldId:state.selectionPlan.logicalWorldId,
    ...(compositeIntegration ? {compositeIntegration} : {}),
    compiledDescriptorSha256:state.descriptorSha256,authoringDefinitionHash:state.authoringDefinitionHash,seed:state.selectionPlan.seed,
    requestedBounds:state.selectionPlan.bounds,selectedBounds:f.bounds,activeFloorIndex:state.activeFloorIndex,
    spawnDecorationReservation:state.spawnDecorationReservation,
    spawnCell:spawn>=0?h.coordinates(f.bounds,spawn):null,route:{...route,requirements,pass:routePass},protectedRouteMaskUnchanged,
    landmarks,terrainUnchanged,requiredLandmarkPass:landmarks.every(r=>!r.required||r.reachable),pass,
    ...repair,changedCellRatio:+(repair.changedCellCount/Math.max(1,f.floorMask.length)).toFixed(4),repairOperations:repair.operations,
    b4ProgressionMetadata:{profileId:state.profiles.depthProfile.profileId,modelId:state.profiles.depthProfile.modelId,...state.profiles.depthProfile.b4Metadata,floorProgression:state.profiles.depthProfile.floorProgression}};
}
