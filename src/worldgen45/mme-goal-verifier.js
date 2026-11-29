import { compiledDescriptorSha256 } from './mme-contract.js';
import { createObjectiveWorkMeter, k1FinalMapSHA } from './mme-k1-execution.js';
import { objectiveRouteProof, shortestObjectivePath } from './mme-objective-handoff.js';
import { REGION_INTERIOR_TEMPLATES, rotatePatchPoint, rectCells, roomRingCells, goalProducerWorkLimit } from './mme-goal-template.js';
import { selectFungalExitCell, assertW05FinalMapParent } from './mme-fungal-producer.js';
import { MME_LANDMARK_APPROACH_MINIMUM_ROUTE_EDGES } from './mme-objective-contract.js';

const parents = new WeakMap();
function fail(code,message){const error=new Error(message);error.code=code;throw error;}
const manhattan=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);

// Exact two-unit vertex-capacitated maxflow, confined to the actual 16x16
// produced footprint. Cell-splitting prevents shared internal bottlenecks.
function twoPathFlow(grid, bounds, split, rejoin) {
  const n=bounds.width*bounds.height, nodes=n*2, heads=new Int32Array(nodes).fill(-1);
  const to=new Int32Array(n*12), next=new Int32Array(n*12), cap=new Uint8Array(n*12); let used=0,visits=0;
  const edge=(a,b,c)=>{ if(used+2>to.length) fail('E_BRANCH_DISJOINT','flow graph budget exceeded'); to[used]=b;cap[used]=c;next[used]=heads[a];heads[a]=used++;to[used]=a;cap[used]=0;next[used]=heads[b];heads[b]=used++; };
  const x0=bounds.x,y0=bounds.y;
  const idx=p=>(p.y-y0)*bounds.width+p.x-x0;
  const s=idx(split),t=idx(rejoin);
  if(s<0||s>=n||t<0||t>=n||s===t) fail('E_BRANCH_DISJOINT','invalid split/rejoin');
  for(let y=0;y<bounds.height;y++) for(let x=0;x<bounds.width;x++) {
    visits++; const i=y*bounds.width+x; if(grid[y0+y]?.[x0+x]!==0)continue;
    edge(i*2,i*2+1,i===s||i===t?2:1);
    for(const [dx,dy] of [[0,-1],[1,0],[0,1],[-1,0]]) {
      visits++;const nx=x+dx,ny=y+dy;
      if(nx>=0&&ny>=0&&nx<bounds.width&&ny<bounds.height&&grid[y0+ny]?.[x0+nx]===0)edge(i*2+1,(ny*bounds.width+nx)*2,2);
    }
  }
  let flow=0; const queue=new Int32Array(nodes), parent=new Int32Array(nodes);
  while(flow<2) {
    parent.fill(-1);let first=0,last=0;queue[last++]=s*2+1;parent[s*2+1]=-2;
    while(first<last && parent[t*2]<0) {
      const v=queue[first++];visits++;
      for(let e=heads[v];e>=0;e=next[e]) {visits++;if(cap[e]&&parent[to[e]]===-1){parent[to[e]]=e;queue[last++]=to[e];if(to[e]===t*2)break;}}
    }
    if(parent[t*2]<0)break;
    for(let v=t*2;v!==s*2+1;){const e=parent[v];cap[e]--;cap[e^1]++;v=to[e^1];}
    flow++;
  }
  return {flow,visits,scratchBytes:heads.byteLength+to.byteLength+next.byteLength+cap.byteLength+queue.byteLength+parent.byteLength};
}

function verifyFungalAssemblyExitGoal({fragment,candidate,profile,landmarkEvidence,fungalReceipt,fungalSelection,floor,mode,attempt,upstream}) {
  const descriptor=profile?.descriptor, binding=descriptor?.bindings?.goalBinding, contract=descriptor?.bindings?.fungalContract;
  const region=descriptor?.bindings?.goalRegions?.find(row=>row.id===binding?.target?.regionId);
  if (!contract || !fungalReceipt || fungalReceipt.status!=='W05_F_FINAL_MAP_VERIFIED'
    || fungalReceipt.assemblyId!==candidate.assemblyId || fungalReceipt.floor!==floor
    || !fungalSelection || fungalSelection.assemblyId!==candidate.assemblyId
    || candidate.source!=='mme-fungal-assembly-exit-v1' || candidate.kind!=='refuge' || candidate.landmarkId!==null
    || binding?.target?.kind!=='refuge' || binding.target.landmarkId!==null
    || region?.kind!=='assembly-exit-approach' || region.sourceBindingId!==fungalSelection.bindingId
    || region.outsideTissue!==true || region.minimumCycleClearanceCells!==2
    || region.selection!=='nearest-final-passable-cell-then-y-x' || region.requiresReachableFromCoreApproach!==true
    || candidate.regionId!==region.id || candidate.floorIndex!==floor
    || !['exploration','combat'].includes(mode) || attempt?.attempt!==0
    || attempt?.playerSeed!==profile.selectionPlan.seed || attempt?.generationSeed!==profile.selectionPlan.seed
    || profile.artifact.provenance.compiledDescriptorSha256!==compiledDescriptorSha256(descriptor)
    || !regionsStart(descriptor.bindings.goalRegions,binding.entry.regionId)) fail('E_GOAL_REGION','W05 assembly-exit identity differs from its final fungal parent');
  assertW05FinalMapParent(fungalReceipt,fragment,fungalSelection);
  const composite=landmarkEvidence?.compositeIntegration?.recipes?.find(row=>row.recipeId===contract.nucleusRecipeId);
  if (landmarkEvidence?.pass!==true || landmarkEvidence.compositeIntegration?.pass!==true || !composite?.pass) fail('E_GOAL_REGION','W05 nucleus Composite did not survive final-map verification');
  const selected=selectFungalExitCell(fragment,{selection:fungalSelection,sidecar:descriptor.bindings.fungalAssembly,composite,
    minimumCycleClearanceCells:region.minimumCycleClearanceCells,excludeWorldTissue:descriptor.bindings.natureContent?.world==='W05'});
  if (candidate.target?.x!==selected.point.x || candidate.target?.y!==selected.point.y
    || candidate.cycleClearance!==selected.clearance || candidate.selectorDistance!==selected.distance
    || candidate.coreApproach?.x!==selected.coreApproach.x || candidate.coreApproach?.y!==selected.coreApproach.y
    || candidate.targetIndex!==(candidate.target.y-fragment.bounds.y)*fragment.bounds.width+candidate.target.x-fragment.bounds.x
    || candidate.compositeRecipeId!==contract.nucleusRecipeId) fail('E_GOAL_REGION','W05 exit cell differs from deterministic final-map selection');
  const {width,height}=fragment.bounds, area=width*height;
  if (area>4096 || candidate.bounds?.x!==fungalSelection.patchBounds.x || candidate.bounds?.y!==fungalSelection.patchBounds.y
    || candidate.bounds?.width!==fungalSelection.patchBounds.width || candidate.bounds?.height!==fungalSelection.patchBounds.height) fail('E_GOAL_REGION','W05 exit evidence is detached from the selected fungal source scope');
  const grid=Array.from({length:height},(_,y)=>Array.from({length:width},(_,x)=>{
    const i=y*width+x;return fragment.floorMask[i]&&!fragment.wallMask[i]&&!fragment.objectCollisionMask[i]?0:1;
  }));
  const local=p=>({x:p.x-fragment.bounds.x,y:p.y-fragment.bounds.y});
  const spawnCell=landmarkEvidence.spawnCell;
  if (!spawnCell || candidate.entry?.x!==spawnCell.x || candidate.entry?.y!==spawnCell.y) fail('E_SPAWN_BINDING','W05 exit evidence does not use the actual final-map spawn');
  const entry=local(spawnCell), target=local(candidate.target);
  const stairsChoices=[[0,-1],[-1,0],[1,0],[0,1]].map(([x,y])=>({x:target.x+x,y:target.y+y}))
    .filter(p=>grid[p.y]?.[p.x]===0).sort((a,b)=>a.y-b.y||a.x-b.x);
  if (!stairsChoices.length) fail('E_STAIRS_BINDING','W05 selected exit has no passable cardinal stair cell');
  const stairs=stairsChoices[0], meter=createObjectiveWorkMeter(upstream??null);
  meter.charge(area*4,area*8);
  const route=shortestObjectivePath(grid,entry,stairs);
  meter.charge(route.visits,area*8+route.scratchBytes);
  const finalMapSHA=k1FinalMapSHA(fragment,meter), readSet=[], covered=new Set();
  if(finalMapSHA!==fungalReceipt.finalMapSha256) fail('E_GOAL_REGION','W05 objective and fungal receipts do not share one FinalMap');
  const patch=candidate.bounds;
  for(let y=patch.y;y<patch.y+patch.height;y++)for(let x=patch.x;x<patch.x+patch.width;x++) {
    const i=(y-fragment.bounds.y)*width+x-fragment.bounds.x;covered.add(i);
    readSet.push([i,fragment.floorMask[i],fragment.wallMask[i],fragment.objectCollisionMask[i],fragment.floorMaterialMap[i],fragment.wallMaterialMap[i],fragment.objectMap[i]]);
  }
  for(const p of route.path){const i=p.y*width+p.x;if(!covered.has(i)){covered.add(i);readSet.push([i,fragment.floorMask[i],fragment.wallMask[i],fragment.objectCollisionMask[i],fragment.floorMaterialMap[i],fragment.wallMaterialMap[i],fragment.objectMap[i]]);}}
  meter.charge(readSet.length*6,readSet.length*7*8);
  const certificate=Object.freeze({schemaVersion:'mme-goal-final-certificate-v1',status:'POSTWRITE_VERIFIED',
    descriptorSha256:profile.artifact.provenance.compiledDescriptorSha256,selectionKey:profile.selectionPlan.selectionKey,
    regionId:candidate.regionId,landmarkId:null,kind:'refuge',floor,mode,seed:attempt.playerSeed,finalMapSHA,
    bounds:Object.freeze({...patch}),source:candidate.source,spawn:Object.freeze(entry),stairs:Object.freeze(stairs),playerBfs4Distance:route.distance,
    route:Object.freeze(route.path.map(Object.freeze)),routeProof:objectiveRouteProof(route.path,route.distance),roomCells:0,
    split:null,rejoin:null,assemblyId:candidate.assemblyId,compositeRecipeId:candidate.compositeRecipeId,
    coreApproach:Object.freeze(local(selected.coreApproach)),exitCell:Object.freeze(target),cycleClearance:selected.clearance,
    selector:region.selection,cycleCells:selected.cycleCells,budgets:meter.snapshot()});
  parents.set(certificate,{fragment,grid,meter,readSet,gridHandoff:null});
  return certificate;
}

function regionsStart(regions,id) { return regions.some(row=>row.id===id&&row.kind==='route-end'&&row.end==='start'); }

function verifyLandmarkApproachGoal({fragment,candidate,profile,landmarkEvidence,floor,mode,attempt,upstream}) {
  const descriptor=profile?.descriptor, binding=descriptor?.bindings?.goalBinding;
  const regions=descriptor?.bindings?.goalRegions, region=regions?.find(row=>row.id===binding?.target?.regionId);
  const landmark=landmarkEvidence?.landmarks?.find(row=>row.id===binding?.target?.landmarkId);
  const b=fragment?.bounds, {width,height}=b||{}, area=width*height;
  const identityFailures=[];
  if (!fragment) identityFailures.push('FinalMap missing');
  if (!candidate) identityFailures.push('candidate missing');
  if (!binding || binding.target?.kind!=='landmark-approach') identityFailures.push('binding kind mismatch');
  if (candidate?.source!=='mme-goal-landmark-approach-v1' || candidate?.kind!=='landmark-approach') identityFailures.push('producer identity mismatch');
  if (candidate?.regionId!==binding?.target?.regionId || candidate?.landmarkId!==binding?.target?.landmarkId) identityFailures.push('bound target identity mismatch');
  if (region?.kind!=='route-end' || region.end!=='goal' || region.interiorRequired!==false) identityFailures.push('goal Region must be non-interior');
  if (candidate?.floorIndex!==floor || !['exploration','combat'].includes(mode)) identityFailures.push('Floor/mode mismatch');
  if (attempt?.attempt!==0 || attempt?.playerSeed!==profile?.selectionPlan?.seed || attempt?.generationSeed!==profile?.selectionPlan?.seed) identityFailures.push('Stage seed/attempt mismatch');
  if (!descriptor || profile?.artifact?.provenance?.compiledDescriptorSha256!==compiledDescriptorSha256(descriptor)) identityFailures.push('compiled descriptor mismatch');
  if (!regionsStart(regions,binding?.entry?.regionId)) identityFailures.push('entry Region missing');
  if (!landmark?.reachable) identityFailures.push('named Landmark is not reachable');
  if (!Number.isSafeInteger(area) || area>4096) identityFailures.push('FinalMap exceeds Goal bounds');
  if (candidate?.bounds?.x!==b?.x || candidate?.bounds?.y!==b?.y
    || candidate?.bounds?.width!==width || candidate?.bounds?.height!==height) identityFailures.push('FinalMap bounds mismatch');
  if (candidate?.patchCells!==0 || candidate?.changedCells!==0 || candidate?.candidateVisits!==0) identityFailures.push('Goal must be zero-write');
  if (identityFailures.length) fail('E_GOAL_REGION',`landmark-approach identity or zero-write Goal contract mismatch: ${identityFailures.join(', ')}`);
  const worldCell=p=>Number.isSafeInteger(p?.x)&&Number.isSafeInteger(p?.y)
    &&p.x>=b.x&&p.y>=b.y&&p.x<b.x+width&&p.y<b.y+height;
  const spawnWorld=landmarkEvidence.playerSpawn, targetWorld=landmark.landmarkCell, approachWorld=landmark.approachCell;
  if (!worldCell(spawnWorld)||!worldCell(targetWorld)||!worldCell(approachWorld)
    ||candidate.entry?.x!==spawnWorld.x||candidate.entry?.y!==spawnWorld.y
    ||candidate.target?.x!==targetWorld.x||candidate.target?.y!==targetWorld.y
    ||candidate.stairs?.x!==approachWorld.x||candidate.stairs?.y!==approachWorld.y
    ||Math.abs(targetWorld.x-approachWorld.x)+Math.abs(targetWorld.y-approachWorld.y)!==1) {
    fail('E_STAIRS_BINDING','named landmark and authored approach do not match the final Goal');
  }
  const grid=Array.from({length:height},(_,y)=>Array.from({length:width},(_,x)=>{
    const i=y*width+x;return fragment.floorMask[i]&&!fragment.wallMask[i]&&!fragment.objectCollisionMask[i]?0:1;
  }));
  const local=p=>({x:p.x-b.x,y:p.y-b.y});
  const entry=local(spawnWorld),target=local(targetWorld),stairs=local(approachWorld);
  const index=p=>p.y*width+p.x;
  const targetIndex=index(target), stairsIndex=index(stairs);
  const object=fragment.objectBindings?.[fragment.objectMap?.[targetIndex]];
  if (candidate.targetIndex!==targetIndex || grid[target.y]?.[target.x]!==0 || grid[stairs.y]?.[stairs.x]!==0
    || !object || object.collision!=='passable' || object.asset!==landmark.landmarkObjectAsset
    || landmark.landmarkObjectCollision!=='passable') {
    fail('E_GOAL_REGION','named landmark object or its physical approach is not present in FinalMap');
  }
  const meter=createObjectiveWorkMeter(upstream??null);
  meter.charge(area*4,area*8);
  const route=shortestObjectivePath(grid,entry,stairs);
  meter.charge(route.visits,area*8+route.scratchBytes);
  // W01's signed player approach minimum is nine real cardinal edges. The
  // camera's 9–12-cell viewing band is measured separately in native Gameplay.
  if(route.distance<MME_LANDMARK_APPROACH_MINIMUM_ROUTE_EDGES)fail('E_GOAL_ROUTE','authored landmark approach is fewer than nine physical route edges');
  const finalMapSHA=k1FinalMapSHA(fragment,meter), readSet=[], seen=new Set();
  for(const p of [...route.path,target,stairs]) {
    const i=index(p);if(seen.has(i))continue;seen.add(i);
    readSet.push([i,fragment.floorMask[i],fragment.wallMask[i],fragment.objectCollisionMask[i],
      fragment.floorMaterialMap[i],fragment.wallMaterialMap[i],fragment.objectMap[i]]);
  }
  meter.charge(readSet.length*6,readSet.length*7*8);
  const certificate=Object.freeze({schemaVersion:'mme-goal-final-certificate-v1',status:'POSTWRITE_VERIFIED',
    descriptorSha256:profile.artifact.provenance.compiledDescriptorSha256,selectionKey:profile.selectionPlan.selectionKey,
    regionId:candidate.regionId,landmarkId:candidate.landmarkId,kind:candidate.kind,floor,mode,seed:attempt.playerSeed,
    finalMapSHA,bounds:Object.freeze({...b}),source:candidate.source,spawn:Object.freeze(entry),stairs:Object.freeze(stairs),
    playerBfs4Distance:route.distance,route:Object.freeze(route.path.map(Object.freeze)),
    routeProof:objectiveRouteProof(route.path,route.distance),roomCells:0,split:null,rejoin:null,
    target:Object.freeze(target),targetWorld:Object.freeze({...targetWorld}),budgets:meter.snapshot()});
  parents.set(certificate,{fragment,grid,meter,readSet,gridHandoff:null});
  return certificate;
}

export function verifyGoalStructure({fragment, candidate, profile, landmarkEvidence, floor, mode, attempt, upstream}) {
  if (candidate?.source==='mme-fungal-assembly-exit-v1') return verifyFungalAssemblyExitGoal(arguments[0]);
  if (candidate?.source==='mme-goal-landmark-approach-v1') return verifyLandmarkApproachGoal(arguments[0]);
  const descriptor=profile?.descriptor, binding=descriptor?.bindings?.goalBinding;
  const regions=descriptor?.bindings?.goalRegions;
  if (!candidate || !binding || !Array.isArray(regions) || candidate.kind!==binding.target.kind
    || candidate.regionId!==binding.target.regionId || candidate.landmarkId!==binding.target.landmarkId
    || !regions.some(region=>region.id===candidate.regionId && region.end==='goal')
    || candidate.floorIndex!==floor || !['exploration','combat'].includes(mode)
    || attempt?.attempt!==0 || attempt?.playerSeed!==profile.selectionPlan.seed || attempt?.generationSeed!==profile.selectionPlan.seed
    || profile.artifact.provenance.compiledDescriptorSha256!==compiledDescriptorSha256(descriptor)) fail('E_GOAL_REGION','goal Region/Stage identity mismatch');
  if (!regions.some(region=>region.id===binding.entry.regionId && region.end==='start')) fail('E_GOAL_REGION','entry Region is missing');
  const landmark=landmarkEvidence?.landmarks?.find(row=>row.id===candidate.landmarkId);
  if (!landmark?.reachable || landmark.landmarkCell?.x!==candidate.target.x || landmark.landmarkCell?.y!==candidate.target.y) fail('E_GOAL_REGION','named landmark does not survive inside its Region');
  const b=fragment.bounds, width=b.width, height=b.height, patch=candidate.bounds;
  // Region-interior Goals use the shared templates (16x16, or the 12x12 fallback);
  // the refuge keeps its 16x13 footprint. The recorded rotation is re-derived below (D-13).
  const regionTemplate=candidate.kind==='region-interior'?REGION_INTERIOR_TEMPLATES.find(row=>row.side===patch.width):null;
  if(width*height>4096 || (candidate.kind==='region-interior' ? !regionTemplate || patch.height!==patch.width : patch.width!==16 || patch.height!==13))fail('E_GOAL_REGION','goal footprint exceeds signed bounds');
  const rotation=Number.isInteger(candidate.rotation)?candidate.rotation:0;
  if(candidate.kind==='refuge' && rotation!==0)fail('E_GOAL_REGION','refuge Goal is not rotated');
  if(!Number.isInteger(rotation)||rotation<0||rotation>3)fail('E_GOAL_REGION','goal rotation is out of range');
  const meter=createObjectiveWorkMeter(upstream??null);
  if (!Number.isSafeInteger(candidate.candidateVisits) || candidate.candidateVisits>goalProducerWorkLimit(candidate.kind, width*height))fail('E_GOAL_REGION','producer work budget exceeded');
  meter.chargeProducerWork(candidate.candidateVisits+width*height*2+candidate.patchCells,width*height*4);
  const grid=Array.from({length:height},(_,y)=>Array.from({length:width},(_,x)=>{
    const i=y*width+x;return fragment.floorMask[i]&&!fragment.wallMask[i]&&!fragment.objectCollisionMask[i]?0:1;
  }));
  meter.charge(width*height*4,width*height*8);
  const local=p=>({x:p.x-b.x,y:p.y-b.y});
  const base=local(patch), entry=local(candidate.entry), target=local(candidate.target);
  // Rotated template geometry (entry, target, room, one doorway, wall ring).
  const turned=p=>rotatePatchPoint(p,rotation,patch.width);
  const expectedEntry=candidate.kind==='region-interior'?turned(regionTemplate.entry):{x:-3,y:7};
  const expectedTarget=candidate.kind==='region-interior'?turned(regionTemplate.target):{x:14,y:10};
  const localTarget={x:target.x-base.x,y:target.y-base.y};
  if (candidate.kind==='region-interior') {
    if (manhattan({x:entry.x-base.x,y:entry.y-base.y},expectedEntry)!==0 || manhattan({x:target.x-base.x,y:target.y-base.y},expectedTarget)!==0) fail('E_GOAL_REGION','goal cells differ from the physical producer');
  } else if (manhattan(entry,{x:base.x-3,y:base.y+7})!==0 || manhattan(target,{x:base.x+14,y:base.y+10})!==0) {
    fail('E_GOAL_REGION','goal cells differ from the physical producer');
  }
  const room=candidate.kind==='region-interior'?regionTemplate.room:{x1:11,x2:14,y1:5,y2:10};
  let roomCells=0;
  const roomPoints=candidate.kind==='region-interior'?rectCells(regionTemplate.room).map(turned):[];
  if(candidate.kind==='region-interior') {
    for(const p of roomPoints){meter.charge(1);if(grid[base.y+p.y]?.[base.x+p.x]!==0)fail('E_GOAL_REGION','enclosed room collision was overwritten');roomCells++;}
  } else for(let y=room.y1;y<=room.y2;y++)for(let x=room.x1;x<=room.x2;x++){meter.charge(1);if(grid[base.y+y]?.[base.x+x]!==0)fail('E_GOAL_REGION','enclosed room collision was overwritten');roomCells++;}
  const targetInRoom=candidate.kind==='region-interior'
    ? roomPoints.some(p=>p.x===localTarget.x && p.y===localTarget.y)
    : target.x>=base.x+room.x1 && target.x<=base.x+room.x2 && target.y>=base.y+room.y1 && target.y<=base.y+room.y2;
  if(roomCells<16 || !targetInRoom || candidate.targetIndex!==target.y*width+target.x)fail('E_GOAL_REGION','target is outside the physical room');
  const wall=(x,y)=>grid[base.y+y]?.[base.x+x]===1;
  // The one doorway opens from the actual corridor into the enclosed room.
  if(candidate.kind==='region-interior') {
    const door=turned(regionTemplate.door);
    for(const p of roomRingCells(regionTemplate.room).map(turned)){
      meter.charge(2);
      const isDoor=p.x===door.x && p.y===door.y;
      if(!isDoor && !wall(p.x,p.y))fail('E_GOAL_REGION','interior perimeter overwritten');
    }
    if(grid[base.y+door.y]?.[base.x+door.x]!==0)fail('E_GOAL_REGION','interior door sealed');
  } else {
    for(let x=10;x<=15;x++){meter.charge(2);if(!wall(x,4)||!wall(x,11))fail('E_GOAL_REGION','refuge perimeter overwritten');}
    for(let y=5;y<=10;y++){meter.charge(2);if((y!==7&&!wall(10,y))||!wall(15,y))fail('E_GOAL_REGION','refuge side opened');}
    if(grid[base.y+7]?.[base.x+10]!==0)fail('E_GOAL_REGION','refuge door sealed');
  }
  const stairsChoices=[[0,-1],[-1,0],[1,0],[0,1]].map(([x,y])=>({x:target.x+x,y:target.y+y}))
    .filter(p=>grid[p.y]?.[p.x]===0).sort((a,b)=>a.y-b.y||a.x-b.x);
  if(!stairsChoices.length)fail('E_STAIRS_BINDING','goal has no cardinal passable stair approach');
  const stairs=stairsChoices[0], route=shortestObjectivePath(grid,entry,stairs);
  meter.charge(route.visits, width*height*8+route.scratchBytes);
  if(route.distance<24)fail('E_INTERIOR_DISTANCE','actual shortest goal route is too short');
  if(candidate.kind==='region-interior') {
    const direct=manhattan(entry,stairs);
    if(!direct || route.distance/direct<1.25 || route.distance-direct<4)fail('E_INTERIOR_DISTANCE','actual corridor lacks the signed detour');
  } else {
    if(Math.max(Math.abs(entry.x-target.x),Math.abs(entry.y-target.y))<16)fail('E_GOAL_REGION','refuge is too near its entry');
    const split=local(candidate.split), rejoin=local(candidate.rejoin);
    if(manhattan(split,{x:base.x+2,y:base.y+7}) || manhattan(rejoin,{x:base.x+8,y:base.y+7})) fail('E_BRANCH_DISJOINT','branch endpoints differ from physical producer');
    const flow=twoPathFlow(grid,{...base,width:patch.width,height:patch.height},split,rejoin);meter.charge(flow.visits,width*height*8+flow.scratchBytes);
    if(flow.flow!==2)fail('E_BRANCH_DISJOINT','actual branch graph has a shared bottleneck');
    // Check both physical 14-edge branches and 2-cell separation directly on
    // final collision. They meet only at split and rejoin.
    for(const yy of [3,11]) {
      let steps=0;
      for(let y=Math.min(7,yy);y<=Math.max(7,yy);y++){meter.charge(2);if(grid[base.y+y]?.[base.x+2]!==0||grid[base.y+y]?.[base.x+8]!==0)fail('E_BRANCH_DISJOINT','branch end blocked');steps+=2;}
      for(let x=3;x<8;x++){meter.charge(1);if(grid[base.y+yy]?.[base.x+x]!==0)fail('E_BRANCH_DISJOINT','branch corridor blocked');steps++;}
      if(steps<12)fail('E_BRANCH_DISJOINT','branch lacks exclusive internal cells');
    }
  }
  const finalMapSHA=k1FinalMapSHA(fragment,meter);
  const readSet=[], covered=new Set();
  for(let y=0;y<patch.height;y++)for(let x=0;x<patch.width;x++){
    const i=(base.y+y)*width+base.x+x; covered.add(i); readSet.push([i,fragment.floorMask[i],fragment.wallMask[i],fragment.objectCollisionMask[i],fragment.floorMaterialMap[i],fragment.wallMaterialMap[i],fragment.objectMap[i]]);
  }
  for(const p of route.path){const i=p.y*width+p.x;if(!covered.has(i)){covered.add(i);readSet.push([i,fragment.floorMask[i],fragment.wallMask[i],fragment.objectCollisionMask[i],fragment.floorMaterialMap[i],fragment.wallMaterialMap[i],fragment.objectMap[i]]);}}
  meter.charge(readSet.length*6,readSet.length*7*8);
  const certificate=Object.freeze({schemaVersion:'mme-goal-final-certificate-v1',status:'POSTWRITE_VERIFIED',
    descriptorSha256:profile.artifact.provenance.compiledDescriptorSha256,selectionKey:profile.selectionPlan.selectionKey,
    regionId:candidate.regionId,landmarkId:candidate.landmarkId,kind:candidate.kind,floor,mode,seed:attempt.playerSeed,finalMapSHA,
    bounds:Object.freeze({...patch}),source:candidate.source,spawn:Object.freeze(entry),stairs:Object.freeze(stairs),playerBfs4Distance:route.distance,
    route:Object.freeze(route.path.map(Object.freeze)),routeProof:objectiveRouteProof(route.path,route.distance),roomCells,split:candidate.split?Object.freeze({...candidate.split}):null,
    rejoin:candidate.rejoin?Object.freeze({...candidate.rejoin}):null,budgets:meter.snapshot()});
  parents.set(certificate,{fragment,grid,meter,readSet,gridHandoff:null});
  return certificate;
}

// A product grid is accepted only for the exact authenticated final fragment.
// Keep the postwriter read-set live through the Host's prepublication check.
export function verifyGoalGridMaterialization(certificate,fragment,grid) {
  const parent=parents.get(certificate);
  if(!parent || parent.fragment!==fragment)fail('E_GOAL_REGION','goal certificate is not the authentic producer parent');
  const {meter,readSet}=parent, {width,height}=fragment.bounds;
  meter.charge(readSet.length*6);
  for(const [i,f,w,o,fm,wm,obj] of readSet) {
    if(fragment.floorMask[i]!==f || fragment.wallMask[i]!==w || fragment.objectCollisionMask[i]!==o
      || fragment.floorMaterialMap[i]!==fm || fragment.wallMaterialMap[i]!==wm || fragment.objectMap[i]!==obj)fail('E_GOAL_REGION','goal writer overwrote the certified Region');
  }
  if(parent.gridHandoff) {
    if(parent.gridHandoff.grid!==grid)fail('E_GOAL_REGION','goal grid identity changed after materialization');
    return Object.freeze({...parent.gridHandoff.receipt,budgets:meter.snapshot()});
  }
  if(grid.length!==height || grid.some(row=>row.length!==width))fail('E_GOAL_REGION','goal grid dimensions changed');
  meter.charge(width*height);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++)if(grid[y][x]!==parent.grid[y][x])fail('E_GOAL_REGION','goal grid collision differs from final fragment');
  const gridSHA=meter.hash(grid);
  grid.forEach(Object.freeze);Object.freeze(grid);
  const receipt=Object.freeze({schemaVersion:'mme-goal-grid-handoff-v1',status:'VERIFIED_READER',finalMapSHA:certificate.finalMapSHA,gridSHA,budgets:meter.snapshot()});
  parent.gridHandoff={grid,receipt};
  return receipt;
}

export function chargeGoalNetworkWork(certificate,visits,scratchBytes,graph) {
  const parent=parents.get(certificate);
  if(!parent || !Number.isSafeInteger(visits) || visits<0 || !Number.isSafeInteger(scratchBytes) || scratchBytes<0)fail('E_NETWORK_GRAPH','network has no authenticated goal budget');
  parent.meter.charge(visits,parent.meter.snapshot().scratchPayloadUpperBoundBytes+scratchBytes);
  const graphSHA=parent.meter.hash(graph);
  return {graphSHA,budgets:parent.meter.snapshot()};
}

export function assertGoalNetworkParent(certificate,fragment) {
  const parent=parents.get(certificate);
  if(!parent || parent.fragment!==fragment)fail('E_NETWORK_GRAPH','typed graph is not bound to its authenticated final map');
}
