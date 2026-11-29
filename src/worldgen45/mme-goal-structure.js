import { CORE_VISUAL_LIBRARY } from '../core-visuals/catalog.js';
import { normalizeBinding, rotatedObjectFootprint } from '../core-visuals/bindings.js';
import { REGION_INTERIOR_TEMPLATES, rotatePatchPoint, rectCells, goalProducerWorkLimit } from './mme-goal-template.js';
import { findMMELandmarkSpawn } from './mme-landmark-route.js';
import { selectFungalExitCell } from './mme-fungal-producer.js';

// Bounded 11.4-owned physical goal candidate. This writer is called only by
// the Gameplay bridge on an opted-in Stage; final verification remains separate.
function fail(code, message) { const error = new Error(message); error.code=code; throw error; }

export { goalProducerWorkLimit };

// W01's target is an already-authored landmark in the final map. Certify its
// real reachable approach and bind active stairs there without writing a ninth
// rectangle into a World that already uses all eight signed patch slots.
export function produceLandmarkRouteGoal(fragment, { bindings, landmarkEvidence, floorIndex }) {
  const goal = bindings?.goalBinding, target = goal?.target;
  const landmark = landmarkEvidence?.landmarks?.find(row => row.id === target?.landmarkId);
  const spawn = landmarkEvidence?.playerSpawn, cell = landmark?.landmarkCell, approach = landmark?.approachCell;
  const { width, height, x, y } = fragment?.bounds || {};
  const inBounds = p => Number.isSafeInteger(p?.x) && Number.isSafeInteger(p?.y)
    && p.x >= x && p.y >= y && p.x < x + width && p.y < y + height;
  if (target?.kind !== 'landmark-approach' || goal.entry?.kind !== 'region-cell'
    || !landmark?.reachable || !inBounds(spawn) || !inBounds(cell) || !inBounds(approach)
    || !Number.isSafeInteger(floorIndex) || floorIndex < 1 || floorIndex > 3) {
    fail('E_GOAL_REGION', 'landmark-approach Goal requires the named reachable final-map landmark, its real approach, and authored spawn');
  }
  const cardinal = Math.abs(cell.x - approach.x) + Math.abs(cell.y - approach.y);
  if (cardinal !== 1) fail('E_STAIRS_BINDING', 'named landmark approach is not cardinal-adjacent');
  const targetIndex = (cell.y - y) * width + cell.x - x;
  if (!Number.isSafeInteger(targetIndex) || targetIndex < 0 || targetIndex >= width * height) {
    fail('E_GOAL_REGION', 'named landmark target index is outside the FinalMap');
  }
  return Object.freeze({ schemaVersion: 'mme-goal-structure-candidate-v1', kind: 'landmark-approach',
    regionId: target.regionId, landmarkId: target.landmarkId, source: 'mme-goal-landmark-approach-v1',
    floorIndex, template: 'authored-landmark-approach-v1', rotation: 0,
    bounds: Object.freeze({ x, y, width, height }), entry: Object.freeze({ ...spawn }),
    target: Object.freeze({ ...cell }), stairs: Object.freeze({ ...approach }), targetIndex,
    roomIndices: Object.freeze([]), changedCells: 0, patchCells: 0, candidateVisits: 0 });
}

// Refuge keeps its 11.4 geometry (16x13, unrotated). Region-interior uses the
// shared templates: 16x16 first, then the 12x12 successor fallback (D-13).
function refugeLayout(bindings) {
  const open=new Set(), add=(x,y)=>open.add(y*16+x);
  const line=(x1,y1,x2,y2)=>{ const dx=Math.sign(x2-x1),dy=Math.sign(y2-y1); for(let x=x1,y=y1;;x+=dx,y+=dy){add(x,y);if(x===x2&&y===y2)break;} };
  line(0,7,2,7); line(2,7,2,3); line(2,3,8,3); line(8,3,8,7);
  line(2,7,2,11); line(2,11,8,11); line(8,11,8,7); line(8,7,10,7);
  // The network fixture needs a real transverse road/data crossing.  Add a
  // bounded connector inside this same patch; do not invent a crossing at
  // the branch split where both paths arrive from the same direction.
  if (Array.isArray(bindings.linearNetworks) && bindings.linearNetworks.length) {
    line(2,3,2,2); line(2,2,5,2); line(5,2,5,11);
  }
  const room=[];
  for(let y=5;y<=10;y++) for(let x=11;x<=14;x++){add(x,y);room.push({x,y});}
  return { side:16, height:13, open, entryY:7, rotations:1, entry:{x:-3,y:7}, target:{x:14,y:10}, split:{x:2,y:7}, rejoin:{x:8,y:7}, room, label:'refuge-16x13' };
}

function interiorLayout(template) {
  const side=template.side, open=new Set(), add=(x,y)=>open.add(y*side+x);
  const line=(x1,y1,x2,y2)=>{ const dx=Math.sign(x2-x1),dy=Math.sign(y2-y1); for(let x=x1,y=y1;;x+=dx,y+=dy){add(x,y);if(x===x2&&y===y2)break;} };
  for (const [x1,y1,x2,y2] of template.corridor) line(x1,y1,x2,y2);
  const room=rectCells(template.room);
  for (const p of room) add(p.x,p.y);
  return { side, height:side, open, entryY:template.entry.y, rotations:4, entry:template.entry, target:template.target, split:null, rejoin:null, room, label:`region-interior-${side}x${side}` };
}

// Simulates the patch on copied collision masks and checks from the exact
// authored entry that the Host later publishes as the player's spawn.
function goalTargetReachableAfterPatch(fragment, origin, shape, side, height, width, targetLocal, entryLocal) {
  const floorMask=fragment.floorMask.slice(), wallMask=fragment.wallMask.slice();
  for (let y=0;y<height;y++) for (let x=0;x<side;x++) {
    const i=(origin.y+y)*width+origin.x+x, floor=shape.has(y*side+x);
    floorMask[i]=Number(floor); wallMask[i]=Number(!floor);
  }
  const startX=origin.x+entryLocal.x, startY=origin.y+entryLocal.y;
  const start=startY*width+startX, visited=new Uint8Array(floorMask.length), queue=new Int32Array(floorMask.length);
  const passable=i=>floorMask[i]===1 && wallMask[i]===0 && fragment.objectCollisionMask[i]===0;
  if(startX<0||startY<0||startX>=width||startY>=fragment.bounds.height||!passable(start)) return false;
  let head=0,tail=0;queue[tail++]=start;visited[start]=1;
  const tx=origin.x+targetLocal.x, ty=origin.y+targetLocal.y, t=ty*width+tx;
  if(tx<0||ty<0||tx>=width||ty>=fragment.bounds.height||!passable(t)) return false;
  while(head<tail) {
    const index=queue[head++];if(index===t)return true;
    const x=index%width,y=Math.floor(index/width);
    for(const [dx,dy] of [[0,-1],[1,0],[0,1],[-1,0]]) {
      const nx=x+dx,ny=y+dy;
      if(nx<0||ny<0||nx>=width||ny>=fragment.bounds.height)continue;
      const next=ny*width+nx;if(visited[next]||!passable(next))continue;
      visited[next]=1;queue[tail++]=next;
    }
  }
  return false;
}

export function produceGoalStructure(fragment, { bindings, formalLandMask, semanticOwnershipMask, localCollisionOwnershipMask, floorIndex }) {
  const goal = bindings?.goalBinding;
  if (!goal || !['region-interior','refuge'].includes(goal.target?.kind)) fail('E_GOAL_REGION', 'unsupported structure target');
  const refuge = goal.target.kind === 'refuge';
  const patchArea = 16*(refuge?13:16);
  const patches=(bindings.localSources || []).filter(source => source.scope?.bounds);
  const patchCells=patches.reduce((n, source)=>n+source.scope.bounds.width*source.scope.bounds.height,0);
  if (patches.length+1>8 || patchCells+patchArea>2048) fail('E_GOAL_REGION','goal patch exceeds signed source/patch budget');
  const {width,height,x:originX,y:originY}=fragment.bounds, n=width*height;
  if (n>4096 || width<16+2 || height<16+2 || !Number.isSafeInteger(floorIndex) || floorIndex<1 || floorIndex>3) fail('E_GOAL_REGION','invalid bounded structure context');
  if (!(formalLandMask instanceof Uint8Array) || formalLandMask.length!==n || !(semanticOwnershipMask instanceof Uint8Array) || semanticOwnershipMask.length!==n) fail('E_GOAL_REGION','missing authentic land/semantic ownership');
  const layouts = refuge ? [refugeLayout(bindings)] : REGION_INTERIOR_TEMPLATES.map(interiorLayout);
  const objectFootprints=new Uint8Array(n);
  for(let i=0;i<n;i++) if(fragment.objectMap[i]) {
    const binding=fragment.objectBindings[fragment.objectMap[i]];
    if (!binding) fail('E_GOAL_REGION','object binding unavailable while reserving goal patch');
    const normalized=normalizeBinding('object',binding), asset=CORE_VISUAL_LIBRARY.asset(normalized.asset);
    for(const [dx,dy] of rotatedObjectFootprint(asset.footprint,normalized.orientation)) {
      const x=i%width+dx,y=Math.floor(i/width)+dy;
      if(x>=0 && y>=0 && x<width && y<height) objectFootprints[y*width+x]=1;
    }
  }
  let candidateVisits=0;
  const workLimit=goalProducerWorkLimit(goal.target.kind, n);
  const conflictsAt=(px,py,layout,shape)=>{
    let conflicts=0;
    for(let y=0;y<layout.height;y++)for(let x=0;x<layout.side;x++) {
      candidateVisits++;
      if(candidateVisits>workLimit)fail('E_GOAL_REGION','bounded goal candidate work exhausted');
      const i=(py+y)*width+px+x, wantFloor=shape.has(y*layout.side+x);
      const owned=semanticOwnershipMask[i] || localCollisionOwnershipMask?.[i] || fragment.protectedRouteMask[i];
      if(!formalLandMask[i] || objectFootprints[i] || fragment.objectCollisionMask[i]
        || (owned && (wantFloor || !fragment.wallMask[i] || fragment.floorMask[i]))) conflicts++;
    }
    return conflicts;
  };
  let found=null, chosen=null, chosenRotation=0, chosenShape=null, minimumOccupied=Infinity, approachCandidates=0;
  // Floor offset selects deterministic candidates without changing seed/window.
  const start=(floorIndex-1)*2;
  // Layout, then rotation, then position: every 16x16 rotation-0 placement is
  // tried before any fallback, so a patch the earlier rule accepted keeps its place.
  for (const layout of layouts) {
    const rows=height-layout.height-1;
    for (let rotation=0; rotation<layout.rotations && !found; rotation++) {
      const shape=new Set();
      for (const cell of layout.open) {
        const p=rotatePatchPoint({x:cell%layout.side,y:Math.floor(cell/layout.side)},rotation,layout.side);
        shape.add(p.y*layout.side+p.x);
      }
      for(let offset=0;offset<rows && !found;offset++) {
        const y=1+(start+offset)%rows;
        for(let x=refuge?4:1;x+layout.side<width && !found;x++) {
          const outward=rotatePatchPoint({x:-1,y:layout.entryY},rotation,layout.side);
          const outside=(y+outward.y)*width+x+outward.x;
          if (x+outward.x<0 || y+outward.y<0 || x+outward.x>=width || y+outward.y>=height) continue;
          let approachOpen=true;
          if (refuge) for(let dx=1;dx<=3;dx++) {
            const p=rotatePatchPoint({x:-dx,y:layout.entryY},rotation,layout.side);
            const i=(y+p.y)*width+x+p.x;
            if (!fragment.floorMask[i] || fragment.wallMask[i] || fragment.objectCollisionMask[i]) approachOpen=false;
          }
          if (approachOpen && fragment.floorMask[outside] && !fragment.wallMask[outside] && !fragment.objectCollisionMask[outside]) {
            approachCandidates++; const conflicts=conflictsAt(x,y,layout,shape); minimumOccupied=Math.min(minimumOccupied,conflicts);
            const targetLocal=rotatePatchPoint(layout.target,rotation,layout.side);
            const entryLocal=rotatePatchPoint(layout.entry,rotation,layout.side);
            // D-13 must use the same authored player spawn as the final Goal
            // certificate. Final acceptance recomputes exact BFS4 distance.
            if (!conflicts && goalTargetReachableAfterPatch(fragment,{x,y},shape,layout.side,layout.height,width,targetLocal,entryLocal)) {
              found={x,y}; chosen=layout; chosenRotation=rotation;
              chosenShape=shape;
            }
          }
        }
      }
    }
    if (found) break;
  }
  if (!found) fail('E_GOAL_REGION',`no legal ${refuge?'16x13':'16x16 or 12x12'} formal-land patch available (approaches=${approachCandidates}, minimum forbidden cells=${minimumOccupied})`);
  const rot=p=>rotatePatchPoint(p,chosenRotation,chosen.side);
  const local=p=>({x:found.x+p.x,y:found.y+p.y});
  const world=p=>({x:originX+found.x+p.x,y:originY+found.y+p.y});
  let changed=0;
  for(let y=0;y<chosen.height;y++) for(let x=0;x<chosen.side;x++) {
    const i=(found.y+y)*width+found.x+x, floor=chosenShape.has(y*chosen.side+x);
    if (fragment.floorMask[i]!==Number(floor) || fragment.wallMask[i]!==Number(!floor)) {
      changed++; fragment.floorMask[i]=Number(floor); fragment.wallMask[i]=Number(!floor);
    }
  }
  const entry=rot(chosen.entry), target=rot(chosen.target);
  const split=chosen.split ? rot(chosen.split) : null, rejoin=chosen.rejoin ? rot(chosen.rejoin) : null;
  const roomIndices=chosen.room.map(p=>{const q=local(rot(p));return q.y*width+q.x;});
  return Object.freeze({schemaVersion:'mme-goal-structure-candidate-v1',kind:goal.target.kind,regionId:goal.target.regionId,
    landmarkId:goal.target.landmarkId, source:'mme-goal-structure-producer-v1', floorIndex,
    template:chosen.label, rotation:chosenRotation,
    bounds:{x:originX+found.x,y:originY+found.y,width:chosen.side,height:chosen.height}, entry:world(entry),target:world(target),
    split:split?world(split):null,rejoin:rejoin?world(rejoin):null,roomIndices,
    targetIndex:local(target).y*width+local(target).x,changedCells:changed,patchCells:chosen.side*chosen.height,candidateVisits});
}

// W05-F reuses its real fungal Producer's final approach as the objective.
// It does not create a second, unrelated refuge room that can overwrite or
// detach the organism from its authored entrance.
export function produceFungalExitGoal(fragment, { bindings, selection, sidecar, composite, floorIndex }) {
  const goal = bindings?.goalBinding, region = bindings?.goalRegions?.find(row => row.id === goal?.target?.regionId);
  if (!bindings?.fungalContract || goal?.target?.kind !== 'refuge' || goal.target.landmarkId !== null
    || region?.kind !== 'assembly-exit-approach' || region.sourceBindingId !== selection?.bindingId
    || !region.outsideTissue || !region.requiresReachableFromCoreApproach
    || region.selection !== 'nearest-final-passable-cell-then-y-x' || floorIndex !== selection?.floor) {
    fail('E_GOAL_REGION', 'W05 assembly-exit goal is not bound to the authored fungal Producer');
  }
  const selected = selectFungalExitCell(fragment, { selection, sidecar, composite,
    minimumCycleClearanceCells: region.minimumCycleClearanceCells, excludeWorldTissue: bindings.natureContent?.world === 'W05' });
  const spawnIndex = findMMELandmarkSpawn(fragment), { width, x, y } = fragment.bounds;
  if (spawnIndex < 0) fail('E_SPAWN_BINDING', 'W05 assembly-exit goal has no real passable spawn');
  const entry = { x: x + spawnIndex % width, y: y + Math.floor(spawnIndex / width) };
  const bounds = Object.freeze({ ...selection.patchBounds }), target = Object.freeze({ ...selected.point });
  return Object.freeze({ schemaVersion: 'mme-goal-structure-candidate-v1', kind: 'refuge', regionId: region.id, landmarkId: null,
    source: 'mme-fungal-assembly-exit-v1', floorIndex, template: 'bounded-fungal-v2-exit', rotation: 0,
    bounds, entry: Object.freeze(entry), target, targetIndex: (target.y - y) * width + target.x - x,
    split: null, rejoin: null, roomIndices: Object.freeze([]), changedCells: 0, patchCells: bounds.width * bounds.height,
    candidateVisits: 0, coreApproach: selected.coreApproach, cycleClearance: selected.clearance,
    selectorDistance: selected.distance, cycleCells: selected.cycleCells, assemblyId: selection.assemblyId,
    compositeRecipeId: composite.recipeId });
}

