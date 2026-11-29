import { canonicalMMESerialize, compiledDescriptorSha256, mmeSha256Hex } from './mme-contract.js';
import { k1BindingForDescriptor } from './mme-objective-contract.js';
import { assertK1ObjectiveGrid } from './mme-k1-execution.js';

function fail(code, message) { const error = new Error(message); error.code = code; throw error; }

export function objectiveRouteProof(path, distance = path.length - 1) {
  return Object.freeze({ schemaVersion: 'mme-objective-route-proof-v1', algorithm: 'bounded-four-neighbor-canonical-v1',
    distance, cellCount: path.length, sha256: mmeSha256Hex(canonicalMMESerialize(path)) });
}

// Shortest four-neighbour path on the actual immutable Host collision grid.
// Each expanded cell and examined neighbour is charged to the shared C-core
// meter by the caller, including unsuccessful work.
export function shortestObjectivePath(grid, start, target) {
  const height = grid.length, width = grid[0]?.length ?? 0, count = width * height;
  if (!width || count > 4096 || grid.some(row => row.length !== width)) fail('E_GOAL_WINDOW', 'objective grid is not bounded');
  const index = p => p.y * width + p.x;
  const valid = p => Number.isSafeInteger(p?.x) && Number.isSafeInteger(p?.y) && p.x >= 0 && p.y >= 0 && p.x < width && p.y < height && grid[p.y][p.x] === 0;
  if (!valid(start) || !valid(target)) fail('E_GOAL_REGION', 'objective endpoint is not passable');
  const begin = index(start), end = index(target);
  const distA = new Int32Array(count).fill(-1), distB = new Int32Array(count).fill(-1);
  const parentA = new Int32Array(count).fill(-1), parentB = new Int32Array(count).fill(-1);
  distA[begin] = 0; distB[end] = 0;
  let frontA = [begin], frontB = [end], visits = 0, meeting = begin === end ? begin : -1;
  const directions = [[0,-1],[1,0],[0,1],[-1,0]];
  while (meeting < 0 && frontA.length && frontB.length) {
    const expandA = frontA.length <= frontB.length;
    const frontier = expandA ? frontA : frontB;
    const own = expandA ? distA : distB, other = expandA ? distB : distA, parent = expandA ? parentA : parentB;
    const next = []; let best = Infinity;
    for (const current of frontier) {
      visits++;
      const x = current % width, y = Math.floor(current / width);
      for (const [dx,dy] of directions) {
        visits++;
        const nx=x+dx, ny=y+dy;
        if (nx<0 || ny<0 || nx>=width || ny>=height || grid[ny][nx]!==0) continue;
        const n=ny*width+nx;
        if (own[n]<0) { own[n]=own[current]+1; parent[n]=current; next.push(n); }
        if (other[n]>=0 && own[n]+other[n]<best) { best=own[n]+other[n]; meeting=n; }
      }
    }
    if (expandA) frontA=next; else frontB=next;
  }
  if (meeting<0) fail('E_GOAL_REGION', 'authored spawn cannot reach source approach');
  const left=[]; for(let i=meeting;i!==-1;i=parentA[i]) left.push(i); left.reverse();
  const path=left; for(let i=parentB[meeting];i!==-1;i=parentB[i]) path.push(i);
  // Include bounds-row validation, path reconstruction and output traversal.
  visits += height + path.length * 2 + 4;
  return { path:path.map(i=>({x:i%width,y:Math.floor(i/width)})), distance:path.length-1, visits, scratchBytes:count*96 };
}

// A passable cardinal path of Manhattan length is provably shortest on a
// four-neighbour grid: every path must cover at least that many axis steps.
// Check both deterministic L paths on the real authenticated collision grid;
// if neither works, retain the full BFS and charge both attempted scans too.
export function shortestK1Path(grid,start,target) {
  let visits=0,allocatedPoints=0;
  for(const horizontalFirst of [true,false]) {
    let x=start.x,y=start.y;const path=[];
    const visit=()=>{visits++;if(grid[y]?.[x]!==0)return false;path.push({x,y});allocatedPoints++;return true;};
    if(!visit())break;
    let open=true;
    for(const axis of horizontalFirst?['x','y']:['y','x']) {
      const end=axis==='x'?target.x:target.y;
      while((axis==='x'?x:y)!==end) {
        if(axis==='x')x+=Math.sign(end-x);else y+=Math.sign(end-y);
        if(!visit()){open=false;break;}
      }
      if(!open)break;
    }
    if(open) {
      visits+=path.length*2+4;
      return {path,distance:path.length-1,visits,scratchBytes:allocatedPoints*64+1024,proof:'manhattan-lower-bound'};
    }
  }
  const result=shortestObjectivePath(grid,start,target);
  return {...result,visits:result.visits+visits,scratchBytes:result.scratchBytes+allocatedPoints*64+1024,proof:'bfs4'};
}

export function resolveK1Objective({ grid, fragment, descriptor, integration }) {
  if (!descriptor?.bindings?.goalBinding || !k1BindingForDescriptor(descriptor)
    || !integration?.finalPrefixCertificate || integration.finalPrefixCertificate.status !== 'POSTWRITE_VERIFIED'
    || integration.bindingId !== 'goalBinding'
    || integration.descriptorSha256 !== compiledDescriptorSha256(descriptor)) fail('E_GOAL_IDENTITY', 'objective requires its authenticated Stage-effective K1 certificate');
  assertK1ObjectiveGrid(integration, fragment, grid);
  const bounds = integration.window;
  if (!bounds || grid.length !== bounds.height || grid[0]?.length !== bounds.width) fail('E_GOAL_WINDOW', 'objective window mismatch');
  const local = p => ({x:p.x-bounds.x,y:p.y-bounds.y});
  const spawn = local(integration.bank), source = local(integration.source);
  const candidates = [[0,-1],[-1,0],[1,0],[0,1]].map(([x,y])=>({x:source.x+x,y:source.y+y}))
    .filter(p=>p.y>=0 && p.x>=0 && p.y<grid.length && p.x<grid[p.y].length && grid[p.y][p.x]===0)
    .sort((a,b)=>a.y-b.y || a.x-b.x);
  if (!candidates.length) fail('E_STAIRS_BINDING', 'canonical source has no passable cardinal approach');
  const stairs = candidates[0];
  const route = shortestK1Path(grid, spawn, stairs);
  return Object.freeze({ schemaVersion:'mme-objective-handoff-v1', kind:'k1-source',
    descriptorSha256:integration.descriptorSha256, selectionKey:integration.selectionKey,
    floor:integration.executionFloor, mode:integration.executionMode,
    canonicalFeatureId:integration.canonicalFeatureId, source:integration.source, window:Object.freeze({...bounds}),
    spawn:Object.freeze(spawn), stairs:Object.freeze(stairs),
    playerBfs4Distance:route.distance, pathProof:route.proof, route:Object.freeze(route.path.map(Object.freeze)),
    routeProof:objectiveRouteProof(route.path,route.distance),
    visits:route.visits, scratchBytes:route.scratchBytes });
}

// Verify live Host values immediately after spawn/enemy/stair initialization.
// Contact and later enemy defeats remain governed by the existing Host loop.
export function verifyObjectiveLiveState(handoff, { grid, player, stairs, enemies, explorationMode }) {
  if (!handoff || !player || player.x !== handoff.spawn.x + 0.5 || player.y !== handoff.spawn.y + 0.5) {
    fail('E_SPAWN_BINDING', 'live player is not at the authored entry');
  }
  return verifyObjectiveRuntimeState(handoff,{grid,stairs,enemies,explorationMode});
}

// The same Host-owned stair state is checked again after the last genuine
// defeat and before an advancing contact.  The contact check comes first so a
// forged advance on inactive stairs has its prescribed error.
export function verifyObjectiveRuntimeState(handoff, {grid,stairs,enemies,explorationMode,player=null,advancing=false}) {
  if(advancing && (!stairs?.active || !player || Math.hypot(stairs.x-player.x,stairs.y-player.y)>=0.75)) {
    fail('E_STAIRS_CONTACT','advancing contact is inactive or outside the live stairs');
  }
  if (!handoff || !stairs || stairs.x !== handoff.stairs.x + 0.5 || stairs.y !== handoff.stairs.y + 0.5
    || grid[handoff.stairs.y]?.[handoff.stairs.x] !== 0) fail('E_STAIRS_BINDING', 'live stairs are not at the authored goal approach');
  if (!Array.isArray(enemies) || Boolean(stairs.active) !== (Boolean(explorationMode) || !enemies.some(enemy => enemy.alive))) {
    fail('E_STAIRS_MODE', 'live stair activation disagrees with the actual mode/enemies');
  }
  return true;
}
export const verifyK1ObjectiveLiveState = verifyObjectiveLiveState;
