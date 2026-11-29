// Optional MME adapter. All terrain/route writes use existing K2 projection.
import {createSecondaryFeatureSet,estimateSecondaryFeaturePreflight} from './macro-feature-network.js';
import {createTypedValue} from './types.js';
import {canonicalMMESerialize,mmeSha256Hex} from './mme-contract.js';
import {normalizeMMERouteGraph} from './mme-route-graph.js';
import {findMMELandmarkSpawn} from './mme-landmark-route.js';
export const MME_ROUTE_VERSION='mme-route-composition-v1';
export const MME_ROUTE_LIMITS=Object.freeze({anchors:8,features:16,pathLength:64,mapCells:4096,graphCells:1024,targets:8,maxWork:1000000,maxMemoryBytes:67108864});
const hash=x=>mmeSha256Hex(canonicalMMESerialize(x));
const fail=m=>{throw new TypeError(`MME route: ${m}`);};
const plain=x=>x&&typeof x==='object'&&!Array.isArray(x)&&[Object.prototype,null].includes(Object.getPrototypeOf(x));
const id=x=>typeof x==='string'&&/^[a-z][a-z0-9-]{0,63}$/.test(x);
const exact=(x,keys,label)=>{if(!plain(x)||Object.keys(x).length!==keys.length||keys.some(k=>!Object.hasOwn(x,k)))fail(`${label}: unknown/missing field`);};
const integer=(x,a,b,label)=>{if(!Number.isSafeInteger(x)||x<a||x>b)fail(`${label}: finite integer ${a}..${b} required`);};
const point=(b,i)=>({x:b.x+i%b.width,y:b.y+Math.floor(i/b.width)});
const index=(b,p)=>p.x<b.x||p.y<b.y||p.x>=b.x+b.width||p.y>=b.y+b.height?-1:(p.y-b.y)*b.width+p.x-b.x;
const manhattan=(p,q)=>Math.abs(p.x-q.x)+Math.abs(p.y-q.y);
const compare=(a,b)=>a.id<b.id?-1:a.id>b.id?1:0;
export function routeK2Constraints(plan) {
  return {maxAnchors:8,maxCandidateEdges:28,maxExtraEdges:8,maxFeatures:16,maxPathLength:64,maxRepairAttempts:0,maxMemoryBytes:67108864,maxOutputCells:4096,maxWork:plan.maxWork,extraEdgeRatio:plan.kind==='road'?1:0,landWater:'land-only',regionBoundary:'allow'};
}
export function routeK2Definition(plan) {return {id:'mme-route-composition',stage:'secondary',kind:plan.kind,constraints:routeK2Constraints(plan),protectedConnectors:plan.alternates.map(a=>({id:a.id,points:a.points.map(p=>[p.x,p.y])}))};}
export function routePreflight(plan) {return estimateSecondaryFeaturePreflight({bounds:plan.bounds,anchors:plan.anchors,definition:routeK2Definition(plan)});}
export function validateRouteComposition(c,bindings) {
  exact(c,['schemaVersion','archetype','k1Ref','plan','entryAnchorId','maxSpawnAccessDistance','riverRelation','targets'],'contract');
  if(c.schemaVersion!==MME_ROUTE_VERSION)fail('unsupported version');
  if(!['OPEN','RIVER_FOLLOWING','REFUGE_CONNECTION','BRANCH_REJOIN'].includes(c.archetype))fail(`unsupported geographic authority/archetype ${c.archetype}`);
  if(!bindings.spatialIntent || bindings.landmarkPolicy?.schemaVersion!=='mme-landmark-policy-v2')fail('requires explicit MEX-04 and MEX-05 v2');
  integer(c.maxSpawnAccessDistance,0,4096,'spawn access distance');
  if(!Array.isArray(c.targets)||c.targets.length>8)fail('target cap');
  const targetIds=new Set();
  for(const t of c.targets){exact(t,['landmarkId','regionId','maxAccessDistance'],'target');
    const marker=bindings.landmarkPolicy.landmarks.find(l=>l.id===t.landmarkId);
    if(!marker||!bindings.spatialIntent.regions.some(r=>r.id===t.regionId)||marker.constraints.regionId!==t.regionId)fail('unresolved Region/Objective reference');
    if(targetIds.has(t.landmarkId))fail('duplicate Objective target');targetIds.add(t.landmarkId);integer(t.maxAccessDistance,0,4096,'Objective access distance');
  }
  if(c.archetype==='REFUGE_CONNECTION'&&!c.targets.length)fail('Region/Objective target required');
  if(c.plan===null){if(c.archetype!=='OPEN'||c.entryAnchorId!==null||c.k1Ref!==null||c.riverRelation!==null)fail('only OPEN may omit plan');return c;}
  if(typeof c.k1Ref!=='string'||!/^[-a-z0-9]+:[-a-z0-9]+$/.test(c.k1Ref))fail('formal K1 reference required');
  const p=c.plan;exact(p,['kind','bounds','anchors','alternates','maxWork'],'K2 plan');
  if(!['route','road','settlement-connection'].includes(p.kind))fail('walkable K2 kind required; infrastructure has no protected-route guarantee');
  exact(p.bounds,['x','y','width','height'],'bounds');integer(p.bounds.x,-1000000,1000000,'x');integer(p.bounds.y,-1000000,1000000,'y');integer(p.bounds.width,3,64,'width');integer(p.bounds.height,3,64,'height');
  if(p.bounds.width*p.bounds.height>4096)fail('map cell cap');integer(p.maxWork,1,1000000,'maxWork');
  if(!Array.isArray(p.anchors)||p.anchors.length<2||p.anchors.length>8)fail('anchor cap');
  const ids=new Set(),coords=new Set();
  for(const a of p.anchors){exact(a,['id','x','y','role','weight'],'anchor');if(!id(a.id)||!id(a.role)||ids.has(a.id))fail('invalid/duplicate anchor');ids.add(a.id);integer(a.x,-1000000,1000000,'anchor x');integer(a.y,-1000000,1000000,'anchor y');integer(a.weight,1,8,'weight');if(index(p.bounds,a)<0||coords.has(`${a.x},${a.y}`))fail('out-of-scope/duplicate anchor cell');coords.add(`${a.x},${a.y}`);}
  if(!ids.has(c.entryAnchorId))fail('unresolved entry anchor reference');
  if(!Array.isArray(p.alternates)||p.alternates.length>2)fail('alternate cap');const alternateIds=new Set();
  for(const a of p.alternates){exact(a,['id','points'],'alternate');if(!id(a.id)||alternateIds.has(a.id))fail('invalid/duplicate alternate');alternateIds.add(a.id);if(!Array.isArray(a.points)||a.points.length<2||a.points.length>8)fail('alternate points cap');for(const q of a.points){exact(q,['x','y'],'alternate cell');integer(q.x,-1000000,1000000,'x');integer(q.y,-1000000,1000000,'y');if(index(p.bounds,q)<0)fail('alternate outside scope');}}
  const estimate=routePreflight(p);if(estimate.workUpperBound>p.maxWork||estimate.memoryUpperBound>67108864||estimate.featureUpperBound>16)fail(`K2 preflight budget exceeded (${estimate.workUpperBound} > ${p.maxWork})`);
  if(c.archetype==='RIVER_FOLLOWING'){
    exact(c.riverRelation,['maxDistance','minimumCoverage','minimumRiverCells'],'river relation');integer(c.riverRelation.maxDistance,0,8,'river distance');integer(c.riverRelation.minimumRiverCells,3,64,'river span');
    if(typeof c.riverRelation.minimumCoverage!=='number'||c.riverRelation.minimumCoverage<0.5||c.riverRelation.minimumCoverage>1)fail('river coverage must be 0.5..1');
  }else if(c.riverRelation!==null)fail('river relation requires RIVER_FOLLOWING');
  return c;
}
export function normalizeRouteComposition(c,bindings){validateRouteComposition(c,bindings);const copy=structuredClone(c);copy.targets.sort((a,b)=>a.landmarkId<b.landmarkId?-1:a.landmarkId>b.landmarkId?1:0);if(copy.plan){copy.plan.anchors.sort(compare);copy.plan.alternates.sort(compare);}return copy;}
export function validateRouteResources(c,geography,runtime){
  if(!c?.plan)return;
  const n=runtime.resource('macroFeatureNetwork',c.k1Ref);if(!n||n.stage!=='primary')fail('unresolved formal K1 reference');
  const owner=geography.packId||geography.id.split(':')[0],qualified=r=>r.includes(':')?r:`${owner}:${r}`;
  if(!geography.networks.some(r=>qualified(r)===c.k1Ref))fail('K1 reference belongs to another World Geography');
  if(c.archetype==='RIVER_FOLLOWING'&&n.kind!=='river')fail('RIVER_FOLLOWING requires formal river K1');
}
export function composeMMERouteView(view,c,bounds,seed) {
  if(!c.plan)return {projectionView:view,graph:normalizeMMERouteGraph([]),snapshot:null,sourceK1:null,work:null};
  const p=c.plan,inside=(outer,inner)=>index(outer,inner)>=0&&index(outer,{x:inner.x+inner.width-1,y:inner.y+inner.height-1})>=0;
  if(!inside(bounds,p.bounds))fail('K2 scope outside Gameplay window');
  const k1=view.primaryNaturalFeatures[c.k1Ref],network=view.primaryNetworks[c.k1Ref];
  if(!k1||network?.stage!=='primary'||(c.archetype==='RIVER_FOLLOWING'&&network.kind!=='river'))fail('missing formal K1 authority in this World');
  const preflight=routePreflight(p),upstream=view.preflight;
  const originalK2=upstream?.childStageWorkUpperBounds?.secondaryFeatures?.workUpperBound;
  if(!Number.isSafeInteger(originalK2)||!Number.isSafeInteger(upstream?.workUpperBound)||!Number.isSafeInteger(upstream?.memoryUpperBound))fail('missing formal upstream budget accounting');
  const combinedK2=originalK2+preflight.workUpperBound;
  // Conservatively reserve both bounded adapter phases and their live output.
  // This is MME accounting; the original Host preflight is never rewritten.
  const combinedWork=upstream.workUpperBound+preflight.workUpperBound+2000000;
  const combinedMemory=upstream.memoryUpperBound+preflight.memoryUpperBound+bounds.width*bounds.height*96+1024*256+8*4096*16;
  if(combinedK2>1000000||combinedWork>upstream.limits.maxWork||combinedMemory>upstream.limits.maxMemoryBytes)fail('combined K2/Geography work or memory preflight exceeded');
  const set=createSecondaryFeatureSet({definition:routeK2Definition(p),bounds:p.bounds,settlementIntent:{type:'settlement-intent',bounds:p.bounds,anchors:p.anchors},biomeArchitecture:view.biomeAssignment,k1,worldSeed:seed,regionIdentity:view.regionIdentity,regionIdentityHash:view.regionIdentityHash});
  const snapshot=set.materialize(),pointCount=snapshot.features.reduce((n,f)=>n+f.points.length,0);
  const graphEstimate=pointCount*(pointCount+20)+100;
  if(graphEstimate>1000000)fail('graph work preflight exceeded');
  let graphObserved=0;
  const graph=normalizeMMERouteGraph(snapshot.features,()=>{if(++graphObserved>graphEstimate)fail('graph work estimate exceeded');});
  const typed=createTypedValue('feature-set',{bounds:p.bounds,items:snapshot.features,raster:snapshot.raster,featureKind:p.kind,secondaryFeatureKind:p.kind});
  for(const q of graph.cells){const i=index(bounds,q);if(i<0||q.x===bounds.x||q.y===bounds.y||q.x===bounds.x+bounds.width-1||q.y===bounds.y+bounds.height-1)fail('actual route crosses fixed border');}
  if(graph.components!==1)fail('authored route is disconnected');
  if(c.archetype==='BRANCH_REJOIN'&&!graph.witness)fail('branch/rejoin has no two distinct authored paths');
  // No mutation of the formal Geography snapshot/backend. Only this MME view
  // is consumed by existing projection/ownership/topology adapters.
  return {projectionView:{...view,secondaryFeatures:{...view.secondaryFeatures,'mme-route-composition':typed}},snapshot,graph,sourceK1:k1,work:snapshot.work,graphWork:{estimate:graphEstimate,observed:graphObserved,limit:1000000},combinedBudget:{originalK2,combinedK2,k2Limit:1000000,combinedWork,combinedMemory,limits:upstream.limits}};
}
const neighbors=(b,i)=>{const x=i%b.width,y=Math.floor(i/b.width);return [[x-1,y],[x,y-1],[x+1,y],[x,y+1]].filter(([x,y])=>x>=0&&y>=0&&x<b.width&&y<b.height).map(([x,y])=>y*b.width+x);};
const walk=(f,i)=>i>=0&&i%f.bounds.width>0&&i%f.bounds.width<f.bounds.width-1&&Math.floor(i/f.bounds.width)>0&&Math.floor(i/f.bounds.width)<f.bounds.height-1&&f.floorMask[i]===1&&!f.wallMask[i]&&!f.objectCollisionMask[i];
function distances(f,starts,consume){const d=new Int32Array(f.floorMask.length).fill(-1),previous=new Int32Array(d.length).fill(-1),q=[];for(const i of starts)if(walk(f,i)&&d[i]<0){d[i]=0;q.push(i);}for(let h=0;h<q.length;h++)for(const n of neighbors(f.bounds,q[h])){consume();if(d[n]<0&&walk(f,n)){d[n]=d[q[h]]+1;previous[n]=q[h];q.push(n);}}return {d,previous};}
const pathTo=(b,previous,end)=>{const p=[];for(let i=end;i>=0;i=previous[i])p.push(point(b,i));return p.reverse();};
export function measureMMERiverRelation(graph,k1,relation,consume=()=>{}) {
  const riverByCell=new Map();
  for(const f of k1.value.riverItems||[])for(const p of f.points)riverByCell.set(`${p.x},${p.y}`,p);
  const river=[...riverByCell.values()].sort((a,b)=>a.y-b.y||a.x-b.x);
  if(!river.length)fail('formal K1 has no river geometry');
  // Global counts use each normalized graph cell once. Cache distances so a
  // junction shared by several maximal segments cannot inflate global coverage.
  const hits=new Set(),distances=[];let near=0,maximumDistance=0;
  for(const p of graph.cells){
    consume();let closest=null,distance=Infinity;
    for(const r of river){consume();const d=manhattan(p,r);if(d<distance){distance=d;closest=r;}}
    distances.push(distance);maximumDistance=Math.max(maximumDistance,distance);
    if(distance<=relation.maxDistance){near++;hits.add(`${closest.x},${closest.y}`);}
  }
  const sections=[],segments=[];
  graph.segments.forEach((segment,segmentIndex)=>{
    // A closed segment repeats its first vertex; count it once locally too.
    // Shared endpoints belong to each incident segment, never to global totals twice.
    const vertices=[...new Set(segment.vertices)],parts=Math.min(3,vertices.length);
    const bins=Array.from({length:parts},()=>[]);
    vertices.forEach((v,i)=>{consume();bins[Math.floor(i*parts/vertices.length)].push(v);});
    let segmentNear=0,segmentMaximumDistance=0;
    for(let part=0;part<parts;part++){
      let count=0,maxDistance=0;
      for(const v of bins[part]){consume();const d=distances[v];maxDistance=Math.max(maxDistance,d);if(d<=relation.maxDistance)count++;}
      segmentNear+=count;segmentMaximumDistance=Math.max(segmentMaximumDistance,maxDistance);
      sections.push({segment:segmentIndex,segmentFrom:segment.from,segmentTo:segment.to,part,cells:bins[part].length,near:count,coverage:count/bins[part].length,maximumDistance:maxDistance});
    }
    segments.push({segment:segmentIndex,from:segment.from,to:segment.to,cells:vertices.length,near:segmentNear,coverage:segmentNear/vertices.length,maximumDistance:segmentMaximumDistance,parts});
  });
  const total=graph.cells.length,coverage=total?near/total:0;
  const pass=total>0&&coverage>=relation.minimumCoverage&&sections.length>=3&&sections.every(s=>s.coverage>=relation.minimumCoverage)&&hits.size>=relation.minimumRiverCells;
  return {status:pass?'PASS':'FAIL',measurementVersion:'mme-river-relation-v2',metric:'Manhattan-to-formal-K1-riverItems',segments,sections,total,near,coverage,maximumDistance,distinctRiverCells:hits.size};
}
export function finalizeMMERouteComposition(f,c,state,{landmarks,regions,expectedProtectedRouteMask}) {
  const area=f.floorMask.length,b=f.bounds;let observed=0;const consume=()=>{if(++observed>1000000)fail('adapter work budget exceeded');};
  if(area>4096)fail('final map cell cap');
  const riverPoints=c.riverRelation?new Set((state.sourceK1?.value.riverItems||[]).flatMap(r=>r.points.map(p=>`${p.x},${p.y}`))).size:0;
  const estimate=12*area+state.graph.cells.length*(riverPoints+1)+state.graph.segments.reduce((n,s)=>n+s.vertices.length,0)*4+c.targets.length*9*area+100;
  if(estimate>1000000)fail('adapter work preflight exceeded');
  const memoryUpperBound=area*96+1024*256+8*4096*16+(state.snapshot?.memoryUpperBound||0);
  if(memoryUpperBound>67108864)fail('adapter memory preflight exceeded');
  if(expectedProtectedRouteMask?.length!==area)fail('missing protected ownership snapshot');
  for(let i=0;i<area;i++){consume();if(f.protectedRouteMask[i]!==expectedProtectedRouteMask[i])fail('protected route internal mask changed');}
  const graph=state.graph,routeIndices=graph.cells.map(p=>index(b,p)),spawn=findMMELandmarkSpawn(f),fromSpawn=distances(f,[spawn],consume);
  for(const i of routeIndices){consume();if(!walk(f,i))fail('actual authored route collision broken');if(!f.protectedRouteMask[i])fail('actual authored route is not protected');if(fromSpawn.d[i]<0)fail('actual authored route disconnected from spawn');}
  if(c.plan){const a=c.plan.anchors.find(a=>a.id===c.entryAnchorId),i=index(b,a);if(!graph.cells.some(p=>manhattan(p,a)===0)||fromSpawn.d[i]<0||fromSpawn.d[i]>c.maxSpawnAccessDistance)fail('entry anchor access failed');}
  const access=distances(f,routeIndices.length?routeIndices:[spawn],consume),targets=[];
  for(const t of c.targets){const m=landmarks?.landmarks.find(l=>l.id===t.landmarkId),region=regions?.regions.find(r=>r.id===t.regionId);if(!m||!region)fail('unresolved final Region/Objective');
    const i=index(b,m.approachCell);if(fromSpawn.d[i]<0||access.d[i]<0||access.d[i]>t.maxAccessDistance)fail('Objective approach access failed');
    if(!m.footprintCells.every(p=>region.candidateCells.some(q=>{consume();return manhattan(p,q)===0;})))fail('Objective outside formal Region');
    targets.push({landmarkId:t.landmarkId,regionId:t.regionId,approachCell:m.approachCell,spawnDistance:fromSpawn.d[i],routeDistance:access.d[i],path:pathTo(b,access.previous,i)});
  }
  const riverRelation=c.riverRelation?measureMMERiverRelation(graph,state.sourceK1,c.riverRelation,consume):null;if(riverRelation?.status==='FAIL')fail('river relation mismatches formal K1 geography');
  if(c.archetype==='BRANCH_REJOIN'&&!graph.witness)fail('branch/rejoin absent');
  if(observed>estimate)fail('adapter work estimate exceeded');
  return {schemaVersion:'mme-route-composition-evidence-v1',status:'PASS',archetype:c.archetype,graph,graphSha256:hash(graph),sourceK1Ref:c.k1Ref,sourceK1Hash:state.sourceK1?.value.primaryNaturalFeatureHash||null,
    protectedRouteSha256:hash(Array.from(f.protectedRouteMask)),protectedRouteCells:Array.from(f.protectedRouteMask).filter(Boolean).length,routeCells:routeIndices.length,routeCoverage:routeIndices.length?routeIndices.filter(i=>walk(f,i)&&f.protectedRouteMask[i]).length/routeIndices.length:null,
    spawnCell:point(b,spawn),reachableFloorCells:Array.from(fromSpawn.d).filter(d=>d>=0).length,targets,riverRelation,
    k2Work:state.work,k2Preflight:state.snapshot?.preflight||null,k2MemoryBytes:state.snapshot?.memoryEstimateBytes||0,graphWork:state.graphWork||null,adapterWork:{estimate,observed,limit:1000000},adapterMemoryUpperBound:memoryUpperBound,combinedBudget:state.combinedBudget||null,runtimeCandidateCount:c.plan?1:0};
}
