// MEX-09: finite optional MME assembly, outside frozen Host/MapFragment contracts.
import { CORE_VISUAL_LIBRARY } from '../core-visuals/catalog.js';
import { normalizeBinding, rotatedObjectFootprint, BINDING_LIMITS } from '../core-visuals/bindings.js';
import { createMapFragment } from '../worldgen3/map-fragment.js';
import { canonicalResourceDefinition, stableStringify } from '../mods3/hash.js';
import { canonicalMMESerialize, mmeSha256Hex } from './mme-contract.js';
import { memberRoleGroups } from './mme-composite-consumer-placement.js';

export const COMPOSITE_VERSION = 'mme-composite-recipes-v1';
export const COMPOSITE_LIMITS = Object.freeze({ recipes: 2, cells: 81, objects: 8, decorations: 12, attempts: 32 });
const equal = (a,b) => canonicalMMESerialize(a ?? null) === canonicalMMESerialize(b ?? null);
const fail = message => { const e = new TypeError(`MME composite: ${message}`); e.category='contract-violation'; e.stage='mme-composite-contract'; e.retryable=false; throw e; };
const exact = (x,keys,label) => { if (!x || typeof x!=='object' || Array.isArray(x) || Object.keys(x).length!==keys.length || keys.some(k=>!Object.hasOwn(x,k))) fail(`${label}: unknown/missing fields`); };
const int = (x,lo,hi,label) => { if (!Number.isSafeInteger(x) || x<lo || x>hi) fail(`invalid ${label}`); };
const id = x => { if (typeof x!=='string' || !/^[a-z][a-z0-9-]{0,63}$/.test(x)) fail('invalid ID'); };
const point = p => { exact(p,['x','y'],'point'); int(p.x,-8,8,'x'); int(p.y,-8,8,'y'); };
const key = p => `${p.x},${p.y}`;
const role = r => { if (!['primary','secondary','minor'].includes(r)) fail('invalid visual role'); };
const compare = (a,b) => a<b?-1:a>b?1:0;
const within = (b,p,guard=0) => p.x>=b.x+guard && p.y>=b.y+guard && p.x<b.x+b.width-guard && p.y<b.y+b.height-guard;
const coord = (f,i) => ({x:f.bounds.x+i%f.bounds.width,y:f.bounds.y+Math.floor(i/f.bounds.width)});
const index = (f,p) => within(f.bounds,p)?(p.y-f.bounds.y)*f.bounds.width+p.x-f.bounds.x:-1;
const at = (origin,p) => ({x:origin.x+p.x,y:origin.y+p.y});

function binding(kind,b) {
  if (kind==='object') exact(b,['asset','collision'],'object binding');
  else if (b?.asset) exact(b,['asset'],`${kind} binding`);
  else exact(b,['materialSet','material'],`${kind} binding`);
  let normalized;
  try { normalized=normalizeBinding(kind,b); } catch(e) { fail(e.message); }
  if (kind==='object') {
    const a=CORE_VISUAL_LIBRARY.asset(b.asset);
    if (!equal(a.footprint,[[0,0]])) fail('new objects require canonical one-cell footprint');
    if (b.collision!==a.recommendedCollision) fail('object collision must match catalog recommendedCollision');
  }
  return normalized;
}

export function compositeResourceRefs(contract) {
  const refs=new Set();
  for (const r of contract.recipes) for (const t of r.terrainEdits) if (t.binding.materialSet) refs.add(t.binding.materialSet);
  return [...refs].sort().map(resourceId=>({resourceType:'materialSet',resourceId}));
}

export function validateComposites(contract, bindings) {
  exact(contract,['schemaVersion','coreCatalogSha256','recipes'],'contract');
  if (contract.schemaVersion!==COMPOSITE_VERSION || contract.coreCatalogSha256!==CORE_VISUAL_LIBRARY.sha256) fail('unsupported version or Core catalog identity');
  if (bindings.landmarkPolicy?.schemaVersion!=='mme-landmark-policy-v2' || bindings.spatialIntent?.schemaVersion!=='mme-spatial-intent-v2') fail('explicit Landmark/Spatial v2 required');
  if (!Array.isArray(contract.recipes) || contract.recipes.length<1 || contract.recipes.length>2) fail('recipe count budget');
  const markerAssets=bindings.landmarkPolicy.landmarks.map(l=>l.asset.binding.asset);
  if(new Set(markerAssets).size!==markerAssets.length)fail('composite profiles require unique landmark resources for FinalMap identity');
  const ids=new Set(), landmarks=new Set();
  let area=0;
  for (const r of contract.recipes) {
    exact(r,['recipeId','version','kind','landmarkId','anchorId','bounds','direction','terrain','ownership','approach','terrainEdits','objects','decorations','accessCells','dependencies','budget','fx'],'recipe');
    id(r.recipeId); if(ids.has(r.recipeId)) fail('duplicate recipe'); ids.add(r.recipeId);
    if (r.version!==1 || !['mycelium-heart','facility-gate'].includes(r.kind) || r.recipeId!==r.kind) fail('unknown recipe/version/kind');
    const lm=bindings.landmarkPolicy.landmarks.find(l=>l.id===r.landmarkId);
    const anchor=bindings.spatialIntent.anchors.find(a=>a.id===r.anchorId);
    if (!lm || landmarks.has(r.landmarkId) || !anchor || anchor.kind!=='region-v1' || anchor.regionId!==lm.constraints.regionId) fail('invalid/duplicate landmark or Region anchor reference');
    if (!equal(CORE_VISUAL_LIBRARY.asset(lm.asset.binding.asset).footprint,[[0,0]])) fail('composite landmark must be one-cell');
    landmarks.add(r.landmarkId);
    if (r.direction!=='south' || r.terrain!=='formal-land-v1' || r.ownership!=='exclusive-four-channel-v1' || r.fx!==null) fail('unsupported direction/terrain/ownership/FX');
    exact(r.bounds,['x','y','width','height'],'bounds');
    int(r.bounds.x,-8,0,'bounds x');int(r.bounds.y,-8,0,'bounds y');int(r.bounds.width,3,9,'width');int(r.bounds.height,3,9,'height');
    const n=r.bounds.width*r.bounds.height; if(n>81 || !within(r.bounds,{x:0,y:0},1)) fail('bounds budget/origin'); area+=n;
    point(r.approach); if(!equal(r.approach,{x:0,y:1})) fail('south cardinal approach required');
    exact(r.budget,['maxCells','maxObjects','maxDecorations'],'budget');
    int(r.budget.maxCells,n,81,'cell budget');int(r.budget.maxObjects,1,8,'object budget');int(r.budget.maxDecorations,1,12,'decoration budget');
    for(const [name,limit] of [['terrainEdits',81],['objects',r.budget.maxObjects],['decorations',r.budget.maxDecorations],['accessCells',81]]) if(!Array.isArray(r[name]) || !r[name].length || r[name].length>limit) fail(`${name} budget`);
    const surfaces=new Map(),props=new Set(),decor=new Set(),access=new Set(),itemIds=new Set(),roles=new Set();
    const checkPoint=p=>{point(p);if(!within(r.bounds,p,1)) fail('component exceeds bounds/seam guard');};
    for (const t of r.terrainEdits) {
      exact(t,['x','y','terrain','role','binding'],'terrain edit');checkPoint({x:t.x,y:t.y});role(t.role);roles.add(t.role);
      if (!['floor','wall'].includes(t.terrain)) fail('invalid terrain operation');
      if(surfaces.has(key(t))) fail('duplicate terrain reservation');surfaces.set(key(t),t.terrain);binding(t.terrain,t.binding);
    }
    for(const [name,kind,set] of [['objects','object',props],['decorations','decoration',decor]]) for(const p of r[name]) {
      exact(p,['id','x','y','role','binding'],kind);id(p.id);if(itemIds.has(p.id)) fail('duplicate component ID');itemIds.add(p.id);
      checkPoint({x:p.x,y:p.y});role(p.role);roles.add(p.role);binding(kind,p.binding);
      if(kind==='object' && markerAssets.includes(p.binding.asset)) fail('component cannot duplicate a landmark resource');
      if(set.has(key(p)) || key(p)==='0,0' || surfaces.get(key(p))==='wall') fail(`duplicate/illegal ${kind} reservation`);set.add(key(p));
    }
    if([...props].some(k=>decor.has(k))) fail('object/decoration stacking forbidden');
    for(const p of r.accessCells) {checkPoint(p);if(access.has(key(p)) || props.has(key(p)) || decor.has(key(p)) || surfaces.get(key(p))==='wall' || key(p)==='0,0') fail('duplicate/blocked access reservation');access.add(key(p));}
    if(!access.has(key(r.approach)) || !['primary','secondary','minor'].every(x=>roles.has(x))) fail('approach or visual hierarchy missing');
    if(!Array.isArray(r.dependencies)) fail('resource dependencies required');
    const expected=compositeResourceRefs({recipes:[r]});
    if(!equal([...r.dependencies].sort((a,b)=>compare(a.resourceId,b.resourceId)),expected)) fail('missing/duplicate/unexpected resource dependency');
  }
  const sources=bindings.localSourceBindings ?? bindings.localSources;
  const patches=sources.filter(s=>s.scope?.bounds);
  if(patches.length+contract.recipes.length>8 || patches.reduce((n,s)=>n+s.scope.bounds.width*s.scope.bounds.height,area)>2048) fail('shared patch/rectangle budget exceeded');
  return contract;
}

export function normalizeComposites(c,b) {
  validateComposites(c,b);const x=structuredClone(c);
  x.recipes.sort((a,b)=>compare(a.recipeId,b.recipeId));
  for(const r of x.recipes) {
    for(const k of ['terrainEdits','objects','decorations','accessCells']) r[k].sort((a,b)=>a.y-b.y || a.x-b.x);
    r.dependencies.sort((a,b)=>compare(a.resourceId,b.resourceId));
  }
  return x;
}

// Both JSON hydration and resolved fast path call this. A resealed descriptor
// cannot donate a different/missing/unexported material or change provenance.
export function validateCompositeResources(c,bindings,runtime,artifact=null) {
  validateComposites(c,bindings);
  if(artifact && artifact.provenance?.compositeDeclarationSha256!==mmeSha256Hex(canonicalMMESerialize(normalizeComposites(c,bindings)))) fail('declaration provenance mismatch');
  const packs=[...(runtime.packs?.values() || [])];
  const owner=packs.find(p=>p.id===artifact?.descriptor?.packageId) ?? packs.find(p=>p.id===bindings.packageId);
  if(!owner) fail('resource owner unavailable');
  const reached=new Map([[owner.id,owner]]),pending=[owner];
  while(pending.length) for(const dep of pending.pop().manifest.imports || []) {
    const p=packs.find(p=>p.id===dep.pack);if(p && !reached.has(p.id)){reached.set(p.id,p);pending.push(p);}
  }
  for(const ref of compositeResourceRefs(c)) {
    const [packId,localId]=ref.resourceId.split(':'),pack=reached.get(packId),resource=runtime.resource(ref.resourceType,ref.resourceId);
    if(!pack || !resource || resource.id!==ref.resourceId || resource.packId!==packId) fail('material dependency missing or substituted');
    if(!(pack.manifest.exports?.materialSet || []).includes(localId)) fail('material dependency missing export');
    const policy=owner.manifest.usePolicy || 'allow-list';
    if(packId!==owner.id && (policy==='self-only' || policy==='allow-list' && !(owner.manifest.imports.find(d=>d.pack===packId)?.allow || []).includes(`materialSet:${localId}`))) fail('material dependency outside use policy');
    const raw=pack.resources?.get('materialSet')?.get(ref.resourceId);
    if(!raw || !equal(resource,raw)) fail('material resource substitution');
    if(artifact) {
      for(const required of [owner,pack]) {
        const deps=artifact.provenance.dependencyVersions.filter(p=>p.packId===required.id);
        if(deps.length!==1 || deps[0].version!==required.version || deps[0].integrity!==(required.integrity || null)) fail('material dependency provenance missing/substituted');
      }
      const matches=artifact.provenance.resources.filter(p=>p.resourceType===ref.resourceType && p.resourceId===ref.resourceId);
      const hash=mmeSha256Hex(stableStringify(canonicalResourceDefinition(raw,'materialSet')));
      if(matches.length!==1 || matches[0].canonicalSha256!==hash || matches[0].packId!==packId || matches[0].packVersion!==pack.version) fail('material resource provenance mismatch');
    }
  }
  for(const r of c.recipes) for(const t of r.terrainEdits) if(t.binding.materialSet) {
    const set=runtime.resource('materialSet',t.binding.materialSet);
    if(!set?.[t.terrain==='floor'?'floors':'walls']?.some(m=>m.id===t.binding.material)) fail('unknown material surface/member');
  }
}

export function compositePlacementFailure(recipeId,audits) {
  const e=new Error(`MME composite ${recipeId}: bounded placement failure; no partial commit or fallback`);
  e.category='quality-failure';e.stage='mme-composite-placement';e.retryable=false;e.details={recipeId,compositeCandidates:audits};return e;
}

export function compositeOccupancy(f) {
  const occupied=new Set();
  for(let i=0;i<f.objectMap.length;i++) if(f.objectMap[i]) {
    const b=normalizeBinding('object',f.objectBindings[f.objectMap[i]]),asset=CORE_VISUAL_LIBRARY.asset(b.asset),origin=coord(f,i);
    for(const [x,y] of rotatedObjectFootprint(asset.footprint,b.orientation)) {const j=index(f,at(origin,{x,y}));if(j<0) fail('existing object footprint exceeds map');occupied.add(j);}
  }
  return occupied;
}
export function appendCompositeBinding(f,kind,b) {
  const normalized=normalizeBinding(kind,b),table=f[`${kind}Bindings`];
  let slot=table.findIndex(x=>x && equal(x,normalized));
  if(slot<0){if(!table.length)table.push(null);slot=table.length;if(slot>=BINDING_LIMITS[kind]) fail(`${kind} binding budget`);table.push(normalized);}
  return slot;
}
export const COMPOSITE_FIELDS = Object.freeze(['floorMask','wallMask','floorMaterialMap','wallMaterialMap','objectMap','objectCollisionMask','decorationMap','floorBindings','wallBindings','objectBindings','decorationBindings']);
export function commitCompositeFragment(target,source) {for(const k of COMPOSITE_FIELDS)target[k]=source[k];}

// Existing Geography projection already consumes these four independent masks.
// Reservations preserve clear access; they do not authorize additional writes.
export function compositeProjectionContext(f,records,base={},regions=[]) {
  const names={collision:'localCollisionOwnershipMask',material:'localMaterialOwnershipMask',object:'localObjectOwnershipMask',decoration:'localDecorationOwnershipMask'};
  const result={...base};
  for(const [channel,name] of Object.entries(names)) {
    const mask=base[name]?.slice() ?? new Uint8Array(f.floorMask.length);
    for(const r of records) {
      for(const i of r.ownership[channel]) mask[i]=1;
      if(channel==='object' || channel==='decoration') mask[index(f,r.origin)]=1;
      if(channel==='object' || channel==='collision' || channel==='decoration')for(const p of r.accessCells)mask[index(f,p)]=1;
    }
    if(channel==='decoration')for(const r of regions)for(const p of r.cells)mask[index(f,p)]=1;
    result[name]=mask;
  }
  return result;
}

// No producer skip rules: every required member either succeeds together or
// leaves the caller's fragment untouched. Domain is checked against real formal
// land/Biome, not a synthetic Region name or authored Anchor coordinate.
export function preflightComposite(f,r,originIndex,options,h) {
  const {spatialContext:ctx,semanticOwnershipMask,compositeContext}=options,origin=coord(f,originIndex);
  const region=ctx.regions.find(x=>x.id===options.bindings.landmarkPolicy.landmarks.find(l=>l.id===r.landmarkId).constraints.regionId);
  const patch=ctx.patches.find(p=>p.binding.bindingId===region.consumer.bindingId);
  const cb=compositeContext?.canonicalBounds,land=compositeContext?.formalLandMask;
  if(!patch || !cb || land?.length!==f.floorMask.length) fail('canonical composite runtime context missing');
  const bounds={...r.bounds,x:origin.x+r.bounds.x,y:origin.y+r.bounds.y};
  // MEX-11.6 AMEND-v2 opt-in member scope: the pinned recipe bbox itself, under
  // the Composite's own exclusive-four-channel authority (never the source
  // patch's editMask); otherwise the MEX-09 source-patch containment applies.
  const scoped=options.compositeMemberScope===r.recipeId,scope=scoped?f.bounds:patch.fragment.bounds;
  if(!within(f.bounds,{x:bounds.x,y:bounds.y},1) || !within(f.bounds,{x:bounds.x+bounds.width-1,y:bounds.y+bounds.height-1},1)
    || !within(cb,{x:bounds.x,y:bounds.y},1) || !within(cb,{x:bounds.x+bounds.width-1,y:bounds.y+bounds.height-1},1)
    || !scoped && (!within(patch.fragment.bounds,{x:bounds.x,y:bounds.y}) || !within(patch.fragment.bounds,{x:bounds.x+bounds.width-1,y:bounds.y+bounds.height-1}))) return {reason:'bounds-or-seam'};
  const occupied=compositeOccupancy(f),reserved=new Set(ctx.regions.flatMap(x=>x.cells.map(p=>index(f,p))));
  for(const i of options.compositeReserved || []) reserved.add(i);
  const lm=options.bindings.landmarkPolicy.landmarks.find(l=>l.id===r.landmarkId),categories=new Map(ctx.view.biomeAssignment.value.categories.map((x,i)=>[x.index??i,x.biome??x.id]));
  const allowed=new Set(region.candidateCells.map(p=>index(f,p)));
  const points=[...r.terrainEdits,...r.objects,...r.decorations,...r.accessCells,{x:0,y:0}],indices=new Set();
  const spawn=h.findSpawn(f);
  // AMEND-v2 DECISION_REQUIRED candidate (opt-in): role-group Biome allowlist.
  const roleBiomes=options.compositeRoleBiomes?.recipeId===r.recipeId ? options.compositeRoleBiomes.groups : null,roles=roleBiomes ? memberRoleGroups(r) : null;
  const biomeOk=(p,i)=>roleBiomes ? [...roles.get(`${p.x},${p.y}`)].every(g=>roleBiomes[g].has(categories.get(f.biomeMap[i])))
    : !(lm.constraints.biomeRef!==null && categories.get(f.biomeMap[i])!==lm.constraints.biomeRef || region.authority?.kind==='biome-v1' && categories.get(f.biomeMap[i])!==region.authority.ref);
  for(const p of points) {
    const i=index(f,at(origin,p));indices.add(i);
    if(i<0 || !within(scope,at(origin,p),1) || !land[i]) return {reason:'nonland-or-patch-seam'};
    if(f.protectedRouteMask[i] || semanticOwnershipMask[i]) return {reason:'protected-route-or-semantic-owner'};
    if(ctx.ownerByCell[i] && ctx.ownerByCell[i]!==region.consumer.bindingId) return {reason:'local-owner'};
    if(!biomeOk(p,i)) return {reason:'Biome'};
    if(region.authority?.kind==='local-structure-room-floor-v1' && !allowed.has(i)) return {reason:'retained-room-domain'};
    if(occupied.has(i) || f.objectCollisionMask[i] || f.decorationMap[i] || reserved.has(i) || i===spawn) return {reason:'existing-occupancy-or-reservation'};
  }
  // The guard is not editable, but the complete place cannot overlap an earlier
  // destination or spawn. Cheap screens do not consume a trial-copy/BFS budget.
  for(let y=bounds.y;y<bounds.y+bounds.height;y++)for(let x=bounds.x;x<bounds.x+bounds.width;x++) {
    const i=index(f,{x,y});if((options.compositeReserved || new Set()).has(i)) return {reason:'composite-bounds-reservation'};indices.add(i);
  }
  if(options.compositeDryRun) return {eligible:true};
  for(const kind of ['floor','wall','object','decoration']) {
    const table=f[`${kind}Bindings`],needed=new Set();
    const candidates=kind==='object'?r.objects:kind==='decoration'?r.decorations:r.terrainEdits.filter(t=>t.terrain===kind);
    for(const c of candidates){const b=normalizeBinding(kind,c.binding);if(!table.some(x=>x&&equal(x,b)))needed.add(canonicalMMESerialize(b));}
    if(kind==='object' && !table.some(x=>x&&equal(x,lm.asset.binding)))needed.add(canonicalMMESerialize(lm.asset.binding));
    if(Math.max(1,table.length)+needed.size>BINDING_LIMITS[kind])return {reason:'binding-capacity'};
  }
  const trial=createMapFragment(f.bounds,f),ownership=Object.fromEntries(['collision','material','object','decoration'].map(k=>[k,[]]));
  for(const t of r.terrainEdits) {
    const i=index(f,at(origin,t)),wall=t.terrain==='wall';trial.floorMask[i]=wall?0:1;trial.wallMask[i]=wall?1:0;
    trial[`${t.terrain}MaterialMap`][i]=appendCompositeBinding(trial,t.terrain,t.binding);
    // Frozen finalizer clears the inactive material layer too.
    trial[`${wall?'floor':'wall'}MaterialMap`][i]=0;ownership.collision.push(i);ownership.material.push(i);
  }
  for(const [name,kind] of [['objects','object'],['decorations','decoration']]) for(const p of r[name]) {
    const i=index(f,at(origin,p));if(!trial.floorMask[i] || trial.wallMask[i]) return {reason:'component-surface'};
    trial[`${kind}Map`][i]=appendCompositeBinding(trial,kind,p.binding);ownership[kind].push(i);
    if(kind==='object' && p.binding.collision==='blocking'){trial.objectCollisionMask[i]=1;ownership.collision.push(i);}
  }
  const paths=h.shortestPaths(trial,spawn);
  // Do not cut off any previously reachable floor, apart from explicitly
  // occupied wall/object cells. This protects route branches and other places.
  const before=h.shortestPaths(f,spawn);
  for(let i=0;i<before.distances.length;i++) if(before.distances[i]>=0 && trial.floorMask[i] && !trial.wallMask[i] && !trial.objectCollisionMask[i] && paths.distances[i]<0) return {reason:'disconnected-existing-floor'};
  for(const p of r.accessCells) {const i=index(f,at(origin,p));if(paths.distances[i]<0 || trial.objectMap[i] || trial.decorationMap[i]) return {reason:'blocked-access'};}
  if(paths.distances[originIndex]<0) return {reason:'unreachable-landmark'};
  const approach=index(f,at(origin,r.approach));
  if(paths.distances[approach]<lm.constraints.spawnDistance.min || paths.distances[approach]>lm.constraints.spawnDistance.max) return {reason:'final-approach-distance'};
  // Reserve the whole finite place (including its untouched guard) against
  // later landmarks/composites, without granting terrain authority to the guard.
  return {trial,indices:[...indices],record:{recipeId:r.recipeId,version:r.version,kind:r.kind,landmarkId:r.landmarkId,anchorId:r.anchorId,origin,bounds,direction:r.direction,approachCell:coord(f,approach),ownership,
    terrainEdits:r.terrainEdits.map(t=>({...t,...at(origin,t)})),objects:r.objects.map(p=>({...p,...at(origin,p),footprintCells:[at(origin,p)]})),decorations:r.decorations.map(p=>({...p,...at(origin,p)})),accessCells:r.accessCells.map(p=>at(origin,p))}};
}

export function finalizeComposites(f,records,h) {
  const paths=h.shortestPaths(f,h.findSpawn(f)),issues=[];
  const rows=records.map(r=>{
    const local=[];
    for(const t of r.terrainEdits) {const i=index(f,t),kind=t.terrain;if(i<0 || f.floorMask[i]!==+(kind==='floor') || f.wallMask[i]!==+(kind==='wall') || !equal(f[`${kind}Bindings`][f[`${kind}MaterialMap`][i]],normalizeBinding(kind,t.binding))) local.push('terrain-material');}
    for(const [name,kind] of [['objects','object'],['decorations','decoration']]) for(const p of r[name]) {const i=index(f,p);if(i<0 || !equal(f[`${kind}Bindings`][f[`${kind}Map`][i]],normalizeBinding(kind,p.binding)) || kind==='object' && f.objectCollisionMask[i]!==+(p.binding.collision==='blocking')) local.push(`${kind}-resource-collision`);}
    for(const p of r.accessCells) {const i=index(f,p);if(i<0 || paths.distances[i]<0 || f.objectMap[i] || f.decorationMap[i]) local.push('access');}
    issues.push(...local);return {...r,issues:local,pass:!local.length};
  });
  return {schemaVersion:'mme-composite-evidence-v1',recipes:rows,pass:!issues.length,visualReview:'NOT_RUN',humanTraversal:'NOT_RUN'};
}
