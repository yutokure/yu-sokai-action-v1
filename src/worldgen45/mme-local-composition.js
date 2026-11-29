// MEX-08: bounded permissions outside the frozen MapFragment algebra.
import { MME_LOCAL_EDIT_CHANNELS as CHANNELS, validateMMELocalEditContracts } from './mme-contract.js';
import { normalizeBinding, rotatedObjectFootprint, BINDING_LIMITS } from '../core-visuals/bindings.js';
import { geographyTerrainFallbackBinding } from './geography-visual-projection.js';
import { CORE_VISUAL_LIBRARY } from '../core-visuals/catalog.js';
import { canonicalMMESerialize } from './mme-contract.js';
const key = value => canonicalMMESerialize(value ?? null);
const bindingAt = (f, kind, i) => f[`${kind}Bindings`]?.[f[`${kind === 'floor' || kind === 'wall' ? kind + 'Material' : kind}Map`][i]] || null;

function validateSource(source, mask, runtime) {
  const size = source.bounds.width * source.bounds.height;
  for (let i = 0; i < size; i++) {
    if (mask.collision[i] || mask.material[i]) {
      if (source.floorMask[i] + source.wallMask[i] !== 1) throw new TypeError('MME sparse terrain operation requires explicit floor or wall; transparent is not floor');
    }
    if (mask.material[i]) {
      const kind = source.floorMask[i] ? 'floor' : 'wall';
      const binding = bindingAt(source, kind, i);
      if (!binding) throw new TypeError('MME sparse material references missing binding (including slot zero)');
      normalizeBinding(kind, binding);
      if (!binding.asset) {
        const set = runtime.resource('materialSet', binding.materialSet);
        if (!set?.[kind === 'floor' ? 'floors' : 'walls']?.some(m => m.id === binding.material)) throw new TypeError('MME sparse material is not a legal surface member');
      }
    }
    for (const kind of ['object', 'decoration']) if (mask[kind][i] && source[`${kind}Map`][i]) {
      const binding = bindingAt(source, kind, i);
      if (!binding) throw new TypeError(`MME sparse ${kind} binding missing`);
      normalizeBinding(kind, binding);
      if (kind === 'object') {
        const a = CORE_VISUAL_LIBRARY.asset(binding.asset);
        if (a.footprint.length !== 1 || a.footprint[0][0] !== 0 || a.footprint[0][1] !== 0) throw new TypeError('MME sparse object requires canonical one-cell footprint');
        const blocking = binding.collision === 'blocking';
        if (Boolean(source.objectCollisionMask[i]) !== blocking) throw new TypeError('MME sparse object collision disagrees with binding');
        if (blocking && !mask.collision[i]) throw new TypeError('MME sparse blocking object requires collision permission');
      }
    }
    if (mask.object[i] && !source.objectMap[i] && source.objectCollisionMask[i]) throw new TypeError('MME sparse empty object has collision');
  }
}

function append(target, source, kind, i) {
  return appendBinding(target, kind, bindingAt(source, kind, i));
}

function appendBinding(target, kind, binding) {
  const table = target[`${kind}Bindings`];
  if (!binding) throw new TypeError(`MME sparse ${kind} binding missing`);
  const signature = key(binding);
  let slot = table.findIndex(b => b && key(b) === signature);
  if (slot < 0) {
    if (!table.length) table.push(null);
    slot = table.length;
    if (slot >= BINDING_LIMITS[kind]) throw new RangeError(`MME sparse ${kind} binding capacity exceeded`);
    table.push(binding);
  }
  return slot;
}

// Occupancy includes passable footprints. Collision is a separate gameplay mask.
// One scan, <=9 official footprint cells per object in the current Core catalog.
// Do not revalidate/reject legal pre-existing overlaps or crop boundary mistakes.
function existingObjectOccupancy(fragment) {
  const { width, height, x: originX, y: originY } = fragment.bounds;
  const occupied = new Uint8Array(fragment.objectMap.length);
  let anchors = 0, footprintVisits = 0;
  for (let index = 0; index < fragment.objectMap.length; index++) {
    if (!fragment.objectMap[index]) continue;
    const binding = fragment.objectBindings[fragment.objectMap[index]];
    if (!binding) throw new TypeError('MME existing object binding missing');
    const normalized = normalizeBinding('object', binding);
    const asset = CORE_VISUAL_LIBRARY.asset(normalized.asset);
    anchors++;
    for (const [dx, dy] of rotatedObjectFootprint(asset.footprint, normalized.orientation)) {
      const x = index % width + dx, y = Math.floor(index / width) + dy;
      if (x < 0 || y < 0 || x >= width || y >= height) throw new RangeError(`MME existing ${asset.id} footprint leaves fragment at ${originX+x},${originY+y}`);
      occupied[y * width + x] = 1; footprintVisits++;
    }
  }
  return { occupied, anchors, footprintVisits, scannedCells: fragment.objectMap.length };
}

function legalTerrainBinding(binding, kind, runtime) {
  try {
    normalizeBinding(kind, binding);
    return Boolean(binding.asset || runtime.resource('materialSet', binding.materialSet)?.[kind === 'floor' ? 'floors' : 'walls']?.some(m => m.id === binding.material));
  } catch { return false; }
}

// Formal projection must precede this adapter. All records/claims are bounded
// by the *rectangle* budgets, and collision/object/decor phases have fixed order.
export function applyMMESparseLocalPatches(fragment, patches, topology, semantic, canonicalBounds, runtime) {
  validateMMELocalEditContracts(patches.map(p => p.binding));
  const size = fragment.floorMask.length;
  const ownership = Object.fromEntries(CHANNELS.map(c => [c, new Uint8Array(size)]));
  const ownerByCell = new Array(size).fill(null);
  const rows = [], records = [];
  const occupancy = existingObjectOccupancy(fragment);
  for (const patch of [...patches].sort((a,b) => a.binding.bindingId < b.binding.bindingId ? -1 : 1)) {
    const { binding, fragment: source, sourceSeed } = patch, mask = binding.patchPolicy.editMask, b = source.bounds;
    validateSource(source, mask, runtime);
    const row = { bindingId: binding.bindingId, sourceRef: binding.sourceRef, sourceType: binding.sourceType, sourceSeed,
      bounds: b, collisionAuthority: binding.patchPolicy.collisionAuthority, editMaskVersion: mask.schemaVersion,
      executionCount: 1, executedCellCount: b.width * b.height,
      maskEntries: 4 * b.width * b.height, maskValidationVisits: 4 * b.width * b.height,
      authorityCells: Object.fromEntries(CHANNELS.map(c => [c, mask[c].reduce((a,b) => a+b, 0)])),
      actualChanges: Object.fromEntries(CHANNELS.map(c => [c, 0])),
      appliedOperations: Object.fromEntries(CHANNELS.map(c => [c, 0])), reconciledMaterialCells: 0,
      skipped: {}, changedCells: [], acceptedCellCount: 0, accepted: false };
    const changed = Object.fromEntries(CHANNELS.map(c => [c, new Set()]));
    rows.push(row);
    for (let i = 0; i < b.width * b.height; i++) {
      if (!CHANNELS.some(c => mask[c][i])) { row.skipped.transparent = (row.skipped.transparent || 0) + 1; continue; }
      const x = b.x + i % b.width, y = b.y + Math.floor(i / b.width), tx = x - fragment.bounds.x, ty = y - fragment.bounds.y;
      const t = ty * fragment.bounds.width + tx;
      let reason = null;
      if (tx < 0 || ty < 0 || tx >= fragment.bounds.width || ty >= fragment.bounds.height) reason = 'outsideWindow';
      else if (tx === 0 || ty === 0 || tx === fragment.bounds.width - 1 || ty === fragment.bounds.height - 1
        || x === canonicalBounds.x || y === canonicalBounds.y || x === canonicalBounds.x + canonicalBounds.width - 1 || y === canonicalBounds.y + canonicalBounds.height - 1) reason = 'seam';
      else if (!topology.formalLandMask[t]) reason = 'nonLand';
      else if (topology.materializedProtectedRouteMask[t] || fragment.protectedRouteMask[t]) reason = 'protectedRoute';
      else if (semantic[t]) reason = 'semanticOwner';
      if (reason) { row.skipped[reason] = (row.skipped[reason] || 0) + 1; continue; }
      records.push({ source, mask, i, t, row, changed, bindingId: binding.bindingId });
    }
    row._changed = changed;
  }
  for (const channel of CHANNELS) for (const r of records) {
    const { source: s, mask: m, i, t, row, changed } = r;
    if (!m[channel][i]) continue;
    let effect = false;
    const existingObject = occupancy.occupied[t] || fragment.objectMap[t] || fragment.objectCollisionMask[t];
    const floor = fragment.floorMask[t] && !fragment.wallMask[t];
    if (channel === 'collision') {
      if (existingObject) { row.skipped.existingObject = (row.skipped.existingObject || 0) + 1; continue; }
      if (s.wallMask[i] && fragment.decorationMap[t]) { row.skipped.existingDecoration = (row.skipped.existingDecoration || 0) + 1; continue; }
      effect = fragment.floorMask[t] !== s.floorMask[i] || fragment.wallMask[t] !== s.wallMask[i];
      fragment.floorMask[t] = s.floorMask[i]; fragment.wallMask[t] = s.wallMask[i];
      // Collision-only permission never donates source material or objects.
    } else if (channel === 'material') {
      const kind = s.floorMask[i] ? 'floor' : 'wall';
      if (Boolean(floor) !== Boolean(s.floorMask[i]) || (!floor && !fragment.wallMask[t])) {
        row.skipped.surface = (row.skipped.surface || 0) + 1; continue;
      }
      effect = key(bindingAt(fragment, kind, t)) !== key(bindingAt(s, kind, i));
      fragment[`${kind}MaterialMap`][t] = append(fragment, s, kind, i);
    } else if (channel === 'object') {
      // Empty Source object is no operation, not an implicit reservation.
      if (!s.objectMap[i]) continue;
      if (existingObject) { row.skipped.existingObject = (row.skipped.existingObject || 0) + 1; continue; }
      if (!floor) { row.skipped.surface = (row.skipped.surface || 0) + 1; continue; }
      if (s.objectCollisionMask[i] && fragment.decorationMap[t]) { row.skipped.existingDecoration = (row.skipped.existingDecoration || 0) + 1; continue; }
      if (s.objectMap[i]) {
        fragment.objectMap[t] = append(fragment, s, 'object', i); effect = true;
        if (s.objectCollisionMask[i]) { fragment.objectCollisionMask[t] = 1; changed.collision.add(t); ownership.collision[t] = 1; }
      }
    } else {
      if (!floor || fragment.objectCollisionMask[t]) { row.skipped.surface = (row.skipped.surface || 0) + 1; continue; }
      effect = key(bindingAt(fragment, 'decoration', t)) !== key(bindingAt(s, 'decoration', i));
      fragment.decorationMap[t] = s.decorationMap[i] ? append(fragment, s, 'decoration', i) : 0;
    }
    row.appliedOperations[channel]++;
    ownership[channel][t] = 1;
    ownerByCell[t] = r.bindingId;
    if (effect) changed[channel].add(t);
  }
  for (const r of records) {
    const { t, i, mask, row, changed } = r;
    if (!mask.collision[i] || !ownership.collision[t]) continue;
    const kind = fragment.wallMask[t] ? 'wall' : 'floor';
    if (legalTerrainBinding(bindingAt(fragment, kind, t), kind, runtime)) continue;
    fragment[`${kind}MaterialMap`][t] = appendBinding(fragment, kind, geographyTerrainFallbackBinding(kind));
    row.reconciledMaterialCells++; changed.material.add(t);
  }
  for (const row of rows) {
    const all = new Set();
    for (const c of CHANNELS) { row.actualChanges[c] = row._changed[c].size; for (const t of row._changed[c]) all.add(t); }
    delete row._changed;
    row.changedCells = [...all].sort((a,b) => a-b);
    row.acceptedCellCount = all.size; row.accepted = all.size > 0;
    row.unchangedCellCount = row.executedCellCount - all.size;
    row.skippedCellCount = row.unchangedCellCount;
    row.changedCollisionCells = row.actualChanges.collision;
    row.changedMaterialCells = row.actualChanges.material;
    row.placedObjectCells = row.actualChanges.object;
    row.placedDecorationCells = row.actualChanges.decoration;
  }
  return { ownership, ownerByCell, patches: rows, objectOccupancy: { scannedCells: occupancy.scannedCells, anchors: occupancy.anchors, footprintVisits: occupancy.footprintVisits }, maskEntries: rows.reduce((n,r) => n+r.maskEntries,0) };
}
