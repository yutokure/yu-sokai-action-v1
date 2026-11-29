// MEX-11.4 objective lifecycle trace (owner mex112.goal.v1).
// Each Host fixed update records the actual axis-separated movement from the
// previous position to the resulting position. The verifier replays those
// intervals against the same final collision grid and the Host's square
// corner probes; it never infers movement from cell changes.

import { compiledDescriptorSha256 } from './mme-contract.js';
import { k1FinalMapSHA } from './mme-k1-execution.js';
import { objectiveRouteProof, shortestK1Path, shortestObjectivePath } from './mme-objective-handoff.js';

export const OBJECTIVE_TRACE_SCHEMA = 'mme-objective-trace-v1';
export const OBJECTIVE_TRACE_MAX_EVENTS = 65536;
// Conservative retained-memory ceiling: 256 bytes per event (including JS
// object/array overhead) plus 64 KiB for trace metadata and the live roster.
export const OBJECTIVE_TRACE_MAX_MEMORY_BYTES = OBJECTIVE_TRACE_MAX_EVENTS * 256 + 65536;
const CONTACT_RADIUS = 0.75, PLAYER_RADIUS = 0.31, MAX_ROSTER = 4096;
const MAX_FIXED_STEP_DISTANCE = 5 * 2.5 / 60 + 1e-9;
const machines = new WeakMap();

function fail(code, message) { const error = new Error(message); error.code = code; throw error; }
const finite = value => typeof value === 'number' && Number.isFinite(value);
const samePoint = (x, y, p) => finite(x) && finite(y) && x === p?.x && y === p?.y;
const cellOf = (x, y) => ({ x: Math.floor(x), y: Math.floor(y) });

function createMachine(handoff, grid, mode) {
  if (!handoff?.spawn || !handoff?.stairs || !Array.isArray(grid) || !grid.length) fail('E_GOAL_IDENTITY', 'objective trace requires its authenticated handoff and final grid');
  if (mode !== 'exploration' && mode !== 'combat') fail('E_STAIRS_MODE', 'objective trace mode is unsupported');
  return { handoff, grid, exploration: mode === 'exploration', phase: 'START', alive: null,
    roster: null, defeated: new Set(), lastPosition: null, tick: 0, contact: null,
    advances: 0, transitionContacts: 0, defeats: 0, events: 0 };
}

const blocked = (grid, x, y) => grid[Math.floor(y)]?.[Math.floor(x)] !== 0;
function checkPosition(machine, x, y) {
  if (!finite(x) || !finite(y)) fail('E_OBJECTIVE_TRACE', 'trace position is not finite');
  const r = PLAYER_RADIUS, g = machine.grid;
  if (blocked(g, x, y) || blocked(g, x - r, y - r) || blocked(g, x + r, y - r)
    || blocked(g, x - r, y + r) || blocked(g, x + r, y + r)) {
    fail('E_OBJECTIVE_TRACE', 'trace position intersects final collision');
  }
}

function sweepHorizontal(machine, fromX, toX, y) {
  const row = Math.floor(y), lo = Math.floor(Math.min(fromX, toX)), hi = Math.floor(Math.max(fromX, toX));
  for (let x = lo; x <= hi; x++) if (machine.grid[row]?.[x] !== 0) fail('E_OBJECTIVE_TRACE', 'swept player corner crosses final collision');
}
function sweepVertical(machine, x, fromY, toY) {
  const column = Math.floor(x), lo = Math.floor(Math.min(fromY, toY)), hi = Math.floor(Math.max(fromY, toY));
  for (let y = lo; y <= hi; y++) if (machine.grid[y]?.[column] !== 0) fail('E_OBJECTIVE_TRACE', 'swept player corner crosses final collision');
}

// Host moveWithCollision tries X first, then Y from the accepted X position.
// Its four radius-offset corner probes therefore sweep over these two axis
// segments. Exact cell-boundary contact follows mapCollisionAt's floor rule.
export function verifyObjectiveSweptPath(grid, { fromX, fromY, viaX, viaY, x, y }) {
  if (![fromX, fromY, viaX, viaY, x, y].every(finite)) fail('E_OBJECTIVE_TRACE', 'fixed-step movement coordinates are malformed');
  if (viaX !== x || viaY !== fromY) fail('E_OBJECTIVE_TRACE', 'fixed-step axis order differs from the Host');
  const machine = { grid };
  const r = PLAYER_RADIUS;
  for (const oy of [-r, r]) sweepHorizontal(machine, fromX - r, viaX - r, fromY + oy), sweepHorizontal(machine, fromX + r, viaX + r, fromY + oy);
  for (const ox of [-r, r]) sweepVertical(machine, viaX + ox, viaY - r, y - r), sweepVertical(machine, viaX + ox, viaY + r, y + r);
  checkPosition(machine, x, y);
  return true;
}

function verifySweptStep(machine, event) {
  const { fromX, fromY, x, y } = event;
  if (!samePoint(fromX, fromY, machine.lastPosition)) fail('E_OBJECTIVE_TRACE', 'fixed-step movement does not continue from the prior observation');
  if (Math.hypot(x - fromX, y - fromY) > MAX_FIXED_STEP_DISTANCE) fail('E_OBJECTIVE_TRACE', 'fixed-step displacement exceeds Host movement speed');
  verifyObjectiveSweptPath(machine.grid, event);
  machine.lastPosition = { x, y };
}

function expectedActive(machine, alive) { return machine.exploration || alive === 0; }
function checkMode(machine, active, alive) {
  if (Boolean(active) !== expectedActive(machine, alive)) fail('E_STAIRS_MODE', 'stair activation disagrees with the actual mode/enemies');
}
function checkAlive(machine, alive) {
  if (alive !== machine.alive) fail('E_STAIRS_MODE', 'live enemy count changed without a genuine defeat');
}
function checkEventTick(machine, event, { pending = false } = {}) {
  const expected = machine.tick + (pending ? 1 : 0);
  if (!Number.isSafeInteger(event.tick) || event.tick !== expected) fail('E_OBJECTIVE_TRACE', 'objective event is not bound to its fixed-update sequence');
}

// One validated lifecycle transition. Errors use the registry predicates.
function apply(machine, event) {
  machine.events++;
  const h = machine.handoff;
  switch (event?.kind) {
    case 'GENERATING':
      if (machine.phase !== 'START') fail('E_STAIRS_MODE', 'GENERATING must open the lifecycle');
      if (event.stairsActive !== false || event.stairs !== null) fail('E_STAIRS_MODE', 'stairs active before the READY commit');
      machine.phase = 'GENERATING';
      return;
    case 'READY': {
      if (machine.phase !== 'GENERATING' || event.tick !== 0) fail('E_STAIRS_MODE', 'READY must begin the fixed-update lifecycle');
      if (!event.player || event.player.x !== h.spawn.x + 0.5 || event.player.y !== h.spawn.y + 0.5) fail('E_SPAWN_BINDING', 'live player is not at the authored entry');
      if (!event.stairs || event.stairs.x !== h.stairs.x + 0.5 || event.stairs.y !== h.stairs.y + 0.5 || machine.grid[h.stairs.y]?.[h.stairs.x] !== 0) fail('E_STAIRS_BINDING', 'live stairs are not at the authored goal approach');
      const roster = event.enemyIds;
      if (!Array.isArray(roster) || roster.length > MAX_ROSTER || new Set(roster).size !== roster.length || !Number.isSafeInteger(event.alive) || event.alive !== roster.length) fail('E_STAIRS_MODE', 'READY enemy roster is not the live roster');
      if (machine.exploration && roster.length) fail('E_STAIRS_MODE', 'exploration READY has live enemies');
      checkMode(machine, event.stairs.active, event.alive);
      machine.roster = new Set(roster); machine.alive = event.alive;
      checkPosition(machine, event.player.x, event.player.y);
      machine.lastPosition = { x: event.player.x, y: event.player.y };
      machine.phase = event.alive === 0 && !machine.exploration ? 'OPEN' : 'READY';
      return;
    }
    case 'STEP':
      if (machine.phase !== 'READY' && machine.phase !== 'OPEN') fail('E_OBJECTIVE_TRACE', 'fixed-step sample outside the playable lifecycle');
      checkEventTick(machine, event, { pending: true });
      checkAlive(machine, event.alive);
      checkMode(machine, event.active, event.alive);
      verifySweptStep(machine, event);
      machine.tick = event.tick;
      return;
    case 'DEFEAT':
      if (machine.phase !== 'READY' || machine.exploration) fail('E_STAIRS_MODE', 'defeat is not a genuine combat kill');
      checkEventTick(machine, event, { pending: true });
      if (!machine.roster.has(event.enemyId) || machine.defeated.has(event.enemyId) || event.alive !== machine.alive - 1) fail('E_STAIRS_MODE', 'defeat is not a genuine kill of a live enemy');
      machine.defeated.add(event.enemyId); machine.alive = event.alive; machine.defeats++;
      checkMode(machine, event.active, event.alive);
      if (event.alive === 0) machine.phase = 'OPEN';
      return;
    case 'CONTACT': {
      if (!['READY', 'OPEN', 'TRANSITION'].includes(machine.phase)) fail('E_STAIRS_CONTACT', 'contact outside the playable lifecycle');
      checkEventTick(machine, event);
      if (!samePoint(event.x, event.y, machine.lastPosition)
        || Math.hypot(h.stairs.x + 0.5 - event.x, h.stairs.y + 0.5 - event.y) >= CONTACT_RADIUS) fail('E_STAIRS_CONTACT', 'recorded contact is not the current player position at live stairs');
      if (machine.phase === 'TRANSITION') {
        if (event.latched !== true || event.advance !== false) fail('E_STAIRS_CONTACT', 'advance recorded on a latched (inactive) stair interaction');
        machine.transitionContacts++;
        return;
      }
      if (event.latched !== false) fail('E_STAIRS_CONTACT', 'stair interaction latched before an advance');
      if (event.advance && !event.active) fail('E_STAIRS_CONTACT', 'advance recorded on an inactive stair contact');
      checkAlive(machine, event.alive);
      checkMode(machine, event.active, event.alive);
      if (event.advance === true) { machine.advances++; machine.phase = 'TRANSITION'; }
      else if (event.advance !== false) fail('E_STAIRS_CONTACT', 'contact advance flag is malformed');
      return;
    }
    default:
      fail('E_OBJECTIVE_TRACE', 'unknown objective trace event');
  }
}

function record(trace, event) {
  const machine = machines.get(trace);
  if (!machine) fail('E_GOAL_IDENTITY', 'objective trace has no Host lifecycle');
  apply(machine, event);
  if (trace.events.length < OBJECTIVE_TRACE_MAX_EVENTS) trace.events.push(Object.freeze(event));
  else trace.overflow = true;
}

export function createObjectiveTrace(handoff, { grid, floor, seed, mode }) {
  if (handoff.floor !== floor || handoff.mode !== mode) fail('E_GOAL_IDENTITY', 'objective trace Stage identity mismatch');
  if (handoff.seed !== undefined && handoff.seed !== seed) fail('E_GOAL_IDENTITY', 'objective trace Stage seed mismatch');
  const trace = { schemaVersion: OBJECTIVE_TRACE_SCHEMA, descriptorSha256: handoff.descriptorSha256, selectionKey: handoff.selectionKey,
    floor, seed, mode, spawn: { ...handoff.spawn }, stairs: { ...handoff.stairs }, events: [], overflow: false };
  machines.set(trace, createMachine(handoff, grid, mode));
  record(trace, { kind: 'GENERATING', stairs: null, stairsActive: false });
  return trace;
}

export function recordObjectiveReady(trace, { player, stairs, enemies }) {
  const machine = machines.get(trace);
  const alive = enemies.filter(enemy => enemy.alive);
  record(trace, { kind: 'READY', tick: 0, player: { x: player.x, y: player.y },
    stairs: { x: stairs.x, y: stairs.y, active: Boolean(stairs.active) }, enemyIds: alive.map(enemy => enemy.id), alive: alive.length });
  if (!machine) fail('E_GOAL_IDENTITY', 'objective trace has no Host lifecycle');
}

export function recordObjectiveDefeat(trace, { enemy, enemies, stairs }) {
  const machine = machines.get(trace), alive = enemies.filter(other => other.alive).length;
  if (!machine) fail('E_GOAL_IDENTITY', 'objective trace has no Host lifecycle');
  record(trace, { kind: 'DEFEAT', tick: machine.tick + 1, enemyId: enemy.id, alive, active: Boolean(stairs.active) });
}

// Called once at the end of every Host fixed update while playing. `via` is
// the real accepted X-first intermediate from moveWithCollision; no frame
// polling or cell-change filtering is used. Latched sequence contact is
// represented by one CONTACT state change and does not create fake player
// movement samples.
export function recordObjectiveStep(trace, { player, stairs, enemies, movement = null, latched = false }) {
  const machine = machines.get(trace);
  if (!machine || machine.phase === 'START' || machine.phase === 'GENERATING') return;
  if (latched) {
    // updateSequence runs through fadeIn after the next Floor has committed.
    // Its previous-Floor latch callback must not become an event on the new
    // Floor's READY trace.
    if (machine.phase !== 'TRANSITION') return;
    const key = `${Boolean(stairs.active)}:true`;
    if (machine.contact === key) return;
    machine.contact = key;
    record(trace, { kind: 'CONTACT', tick: machine.tick, x: player.x, y: player.y, active: Boolean(stairs.active),
      latched: true, alive: enemies.filter(enemy => enemy.alive).length, advance: false });
    return;
  }
  if (machine.phase === 'TRANSITION') return;
  const alive = enemies.filter(enemy => enemy.alive).length, active = Boolean(stairs.active);
  if (!movement || movement.x !== player.x || movement.y !== player.y) fail('E_OBJECTIVE_TRACE', 'Host fixed update did not provide its actual movement result');
  const fromX = movement.fromX, fromY = movement.fromY, viaX = movement.viaX, viaY = movement.viaY;
  record(trace, { kind: 'STEP', tick: machine.tick + 1, fromX, fromY, viaX, viaY, x: player.x, y: player.y, active, alive });
  const inContact = Math.hypot(stairs.x - player.x, stairs.y - player.y) < CONTACT_RADIUS;
  const key = inContact ? `${active}:false` : null;
  if (inContact && key !== machine.contact) {
    machine.contact = key;
    record(trace, { kind: 'CONTACT', tick: machine.tick, x: player.x, y: player.y, active, latched: false, alive, advance: false });
  } else if (!inContact) machine.contact = null;
}

export function recordObjectiveAdvance(trace, { player, stairs, enemies }) {
  const machine = machines.get(trace);
  if (!machine) fail('E_GOAL_IDENTITY', 'objective trace has no Host lifecycle');
  record(trace, { kind: 'CONTACT', tick: machine.tick, x: player.x, y: player.y, active: Boolean(stairs.active), latched: false,
    alive: enemies.filter(enemy => enemy.alive).length, advance: true });
}

// A failed next-Floor generation restores the previous map. Its uncommitted
// stair advance and transition-latch observations must not remain as proof of
// a transition that never committed. The Host calls this only on that
// generation rollback; after replay, the player must leave the stair radius
// before a new advance can be recorded.
export function rollbackObjectiveAdvance(trace) {
  const machine = machines.get(trace);
  if (!machine || machine.phase !== 'TRANSITION' || machine.advances !== 1 || trace?.overflow !== false) return false;
  let index = trace.events.length - 1;
  while (index >= 0 && trace.events[index]?.kind === 'CONTACT' && trace.events[index]?.latched === true && trace.events[index]?.advance === false) index--;
  const advance = trace.events[index];
  if (advance?.kind !== 'CONTACT' || advance.latched !== false || advance.advance !== true) return false;
  const replayed = createMachine(machine.handoff, machine.grid, trace.mode);
  for (const event of trace.events.slice(0, index)) apply(replayed, event);
  trace.events.length = index;
  machines.set(trace, replayed);
  return true;
}

// Replays an exported trace from scratch. All fixed-step positions, their
// sequence numbers and swept collision are checked before lifecycle contacts.
export function verifyObjectiveTrace(handoff, trace, { grid }) {
  if (!trace || trace.schemaVersion !== OBJECTIVE_TRACE_SCHEMA || trace.descriptorSha256 !== handoff?.descriptorSha256
    || trace.selectionKey !== handoff.selectionKey || (handoff.seed !== undefined && trace.seed !== handoff.seed)
    || trace.floor !== handoff.floor || trace.mode !== handoff.mode
    || trace.spawn?.x !== handoff.spawn.x || trace.spawn?.y !== handoff.spawn.y
    || trace.stairs?.x !== handoff.stairs.x || trace.stairs?.y !== handoff.stairs.y) fail('E_GOAL_IDENTITY', 'objective trace is not bound to this handoff');
  if (!Array.isArray(trace.events) || trace.events.length > OBJECTIVE_TRACE_MAX_EVENTS) fail('E_OBJECTIVE_TRACE', 'objective trace is unbounded');
  const machine = createMachine(handoff, grid, trace.mode);
  for (const event of trace.events) apply(machine, event);
  if (trace.overflow !== false) fail('E_OBJECTIVE_TRACE', 'objective trace was truncated');
  if (machine.advances !== 1) fail('E_STAIRS_CONTACT', 'objective trace has no genuine advancing stair contact');
  return Object.freeze({ schemaVersion: 'mme-objective-trace-receipt-v1', status: 'TRACE_VERIFIED', mode: trace.mode, floor: trace.floor,
    events: machine.events, fixedUpdates: machine.tick, defeats: machine.defeats,
    transitionContacts: machine.transitionContacts, finalPhase: machine.phase,
    estimatedMaxMemoryBytes: OBJECTIVE_TRACE_MAX_MEMORY_BYTES });
}

function samePath(left, right) {
  return Array.isArray(left) && Array.isArray(right) && left.length === right.length
    && left.every((p, i) => Number.isSafeInteger(p?.x) && Number.isSafeInteger(p?.y) && p.x === right[i].x && p.y === right[i].y);
}

function verifyOwnerRoute(owner, grid) {
  const { spawn, stairs, route } = owner;
  if (!Number.isSafeInteger(owner.playerBfs4Distance) || owner.playerBfs4Distance < 0
    || !Array.isArray(route) || !route.length || route.length !== owner.playerBfs4Distance + 1
    || !samePoint(route[0]?.x, route[0]?.y, spawn) || !samePoint(route.at(-1)?.x, route.at(-1)?.y, stairs)) {
    fail('E_GOAL_REGION', 'objective producer route endpoints or distance are inconsistent');
  }
  for (let i = 0; i < route.length; i++) {
    const p = route[i];
    if (!Number.isSafeInteger(p?.x) || !Number.isSafeInteger(p?.y) || grid[p.y]?.[p.x] !== 0) fail('E_GOAL_REGION', 'objective route contains a blocked or out-of-bounds cell');
    if (i && Math.abs(p.x - route[i - 1].x) + Math.abs(p.y - route[i - 1].y) !== 1) fail('E_GOAL_REGION', 'objective route has a broken cell adjacency');
  }
  const canonical = owner.kind === 'k1-source' ? shortestK1Path(grid, spawn, stairs) : shortestObjectivePath(grid, spawn, stairs);
  if (canonical.distance !== owner.playerBfs4Distance || !samePath(route, canonical.path)) fail('E_GOAL_REGION', 'objective route differs from the canonical producer proof');
  const expectedProof = objectiveRouteProof(canonical.path, canonical.distance);
  if (!owner.routeProof || owner.routeProof.schemaVersion !== expectedProof.schemaVersion
    || owner.routeProof.algorithm !== expectedProof.algorithm || owner.routeProof.distance !== expectedProof.distance
    || owner.routeProof.cellCount !== expectedProof.cellCount || owner.routeProof.sha256 !== expectedProof.sha256) {
    fail('E_GOAL_REGION', 'objective route proof does not match the canonical producer output');
  }
}

export function verifyObjectiveRuntimeParent({ descriptor, owner, finalMap, finalMapSHA, grid, trace }) {
  const binding = descriptor?.bindings?.goalBinding, regions = descriptor?.bindings?.goalRegions;
  if (!binding || !owner || owner.descriptorSha256 !== compiledDescriptorSha256(descriptor)) fail('E_GOAL_IDENTITY', 'objective owner is not bound to the compiled descriptor');
  if (owner.kind === 'k1-source') {
    if (owner.schemaVersion !== 'mme-objective-handoff-v1' || binding.entry?.kind !== 'k1-bank-path-offset'
      || typeof owner.canonicalFeatureId !== 'string') fail('E_GOAL_IDENTITY', 'K1 objective owner identity mismatch');
  } else {
    const assemblyExit= binding.target?.kind==='refuge' && binding.target.landmarkId===null;
    const regionValid=Array.isArray(regions) && regions.some(region=>region.id===owner.regionId && (assemblyExit
      ? region.kind==='assembly-exit-approach' && region.outsideTissue===true && region.minimumCycleClearanceCells===2
        && region.selection==='nearest-final-passable-cell-then-y-x' && region.requiresReachableFromCoreApproach===true
      : region.end==='goal'));
    if (owner.schemaVersion !== 'mme-goal-final-certificate-v1' || owner.status !== 'POSTWRITE_VERIFIED'
      || owner.kind !== binding.target?.kind || owner.regionId !== binding.target.regionId || owner.landmarkId !== binding.target.landmarkId
      || !regionValid) fail('E_GOAL_REGION', 'final goal Region identity differs from the signed binding');
  }
  const computedMapSHA = k1FinalMapSHA(finalMap);
  if (typeof finalMapSHA !== 'string' || computedMapSHA !== finalMapSHA) fail('E_GOAL_REGION', 'runtime FinalMap SHA does not match its evidence');
  if (owner.kind !== 'k1-source' && owner.finalMapSHA !== computedMapSHA) fail('E_GOAL_REGION', 'final map is not the authenticated goal producer parent');
  const { width, height } = finalMap.bounds;
  if (!Array.isArray(grid) || grid.length !== height || grid.some(row => row.length !== width)) fail('E_GOAL_REGION', 'live grid dimensions differ from the final map');
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = y * width + x, open = finalMap.floorMask[i] && !finalMap.wallMask[i] && !finalMap.objectCollisionMask[i] ? 0 : 1;
    if (grid[y][x] !== open) fail('E_GOAL_REGION', 'live collision differs from the final map');
  }
  const target = owner.kind === 'k1-source' ? { x: owner.source.x - (owner.window?.x ?? 0), y: owner.source.y - (owner.window?.y ?? 0) } : null;
  const s = owner.stairs;
  if (grid[s?.y]?.[s?.x] !== 0 || (target && Math.abs(s.x - target.x) + Math.abs(s.y - target.y) !== 1)) fail('E_STAIRS_BINDING', 'owner stairs are not a passable goal approach');
  if (grid[owner.spawn?.y]?.[owner.spawn?.x] !== 0) fail('E_SPAWN_BINDING', 'owner spawn is not passable');
  verifyOwnerRoute(owner, grid);
  return verifyObjectiveTrace(owner, trace, { grid });
}
