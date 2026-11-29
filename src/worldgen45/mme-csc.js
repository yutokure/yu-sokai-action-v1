// MEX-11.6 Static Structural Semantics (mme-csc-v1). One finite, data-only
// kind registry is shared by the Category Builder (Generator lowering), the
// strict Compiler and the Gameplay Bridge (role witnesses and post-write
// verification). The Builder emits ordinary Generation Graph resources; the
// Runtime never executes recipe code and re-derives every role from the same
// pinned contract and patch bounds. MEX-11.7 adds the PSC structure source:
// a genuinely built materialized stamp (stampBuilds) whose room, walls and
// typed entrances are re-derived from its artifact and Raw door sidecar.
import { canonicalMMESerialize, mmeSha256Hex } from './mme-contract.js';
import { createMapFragment } from '../worldgen3/map-fragment.js';
import { PSC_PROVENANCE_VERSION, pscFail, pscSha256, pscStructureLayout, validatePSCBuildReceipt } from './mme-psc-structure.js';
import { materializedStampContentHash, materializedStampSourceRef } from './pipeline-stamp-consumer.js';

export const CSC_VERSION = 'mme-csc-v1';
export const CSC_LIMITS = Object.freeze({ mapCells: 4096, structures: 8, rooms: 8, doors: 16, corridors: 8, corridorMaxLength: 32,
  minimumInteriorCells: 16, maxDoorWidth: 3, polylinePoints: 64, corridorSearchVisits: 1000000 });
const STANDARD = 'yu-standard-tiles:standard-materials';
const material = id => Object.freeze({ materialSet: STANDARD, material: id });
// Finite explicit kind -> shape/floor/wall/corridor recipe. Unknown kinds fail.
export const CSC_KINDS = Object.freeze({
  'cave-chamber': Object.freeze({ shape: 'chamfered', floor: material('surface-rough-rock'), wall: material('wall-cave-rock'), corridor: material('surface-gravel') }),
  'service-chamber': Object.freeze({ shape: 'rectangle', floor: material('surface-metal-floor'), wall: material('wall-concrete'), corridor: material('surface-concrete') }),
  'organic-sanctum': Object.freeze({ shape: 'ellipse', floor: Object.freeze({ asset: 'core:floor-mycelial-web' }), wall: Object.freeze({ asset: 'core:wall-mycelial-wall' }), corridor: material('surface-moss') })
});
// MEX-11.7: kinds a genuinely built PSC structure may carry, with the finite
// build recipes that produce that kind (a walled facility with entrances).
export const CSC_PSC_RECIPES = Object.freeze({ 'service-chamber': Object.freeze(['pl31-boundary-conditioned-wfc-v1']) });
export const CSC_PURPOSES = Object.freeze(['interior-goal', 'terminal', 'refuge', 'service', 'sanctum', 'storage']);
export const CSC_NORMALS = Object.freeze({ north: [0, -1], east: [1, 0], south: [0, 1], west: [-1, 0] });
const ID = /^[a-z0-9][a-z0-9_-]{0,63}$/;
const QUALIFIED = /^([a-z0-9][a-z0-9-]*):([a-z0-9][a-z0-9_-]*)$/;

export function cscFail(code, message, details = null) {
  const error = new TypeError(`MME CSC: ${message}`); error.code = code;
  if (details) error.details = details;
  throw error;
}
function object(value, keys, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) cscFail('E_FIELD_TYPE', `${label} must be an object`);
  for (const key of Object.keys(value)) if (!keys.includes(key)) cscFail('E_UNKNOWN_FIELD', `${label}.${key} is unknown`);
  for (const key of keys) if (!Object.hasOwn(value, key)) cscFail('E_REQUIRED_FIELD', `${label}.${key} is required`);
}
function list(value, max, label, code) {
  if (!Array.isArray(value)) cscFail('E_FIELD_TYPE', `${label} must be an array`);
  if (value.length > max) cscFail(code, `${label} exceeds ${max}`);
  return value;
}
function id(value, label, code = 'E_FIELD_TYPE') { if (typeof value !== 'string' || !ID.test(value)) cscFail(code, `${label} must be an identifier`); }
function unique(rows, label, code) {
  const seen = new Set();
  for (const row of rows) { if (seen.has(row.id)) cscFail(code, `duplicate ${label} ${row.id}`); seen.add(row.id); }
  return seen;
}

// Category patches and authoring/compiled localSourceBindings share one view.
// `stamp` is the materializedStamp pin (compiled form: with the embedded
// artifact, Raw door sidecar and build receipt); Category patches carry none.
function patchView(patches) {
  return new Map((patches || []).map(p => p.bindingId !== undefined
    ? [p.bindingId, { id: p.bindingId, bounds: p.scope?.bounds, sourceType: p.sourceType, sourceRef: p.sourceRef, editMask: p.patchPolicy?.editMask, stamp: p.materializedStamp ?? null }]
    : [p.id, { id: p.id, bounds: p.bounds, sourceType: p.source?.type, sourceRef: p.source?.ref, editMask: p.editMask, stamp: null }]));
}

// The artifact id a materializedStamp patch binds (Category: source.ref;
// authoring/compiled: the pin).
const patchArtifactId = patch => patch.stamp ? patch.stamp.artifactId : patch.sourceRef;
const isPSC = structure => structure?.sourceKind === 'materializedStamp';

// `stamps` (Builder): Map artifactId -> artifact with `.pscBuilds` (artifactId
// -> { artifact, semanticSidecar, buildReceipt }). Without it, a Category or
// authoring-row PSC structure is checked declaratively and its layout waits
// for the build (`allowUnresolvedPSC`).
export function validateStructuralContract(contract, { patches, packageId = null, stamps = null, builtArtifacts = null } = {}) {
  object(contract, ['schemaVersion', 'structures', 'rooms', 'doors', 'corridors'], 'structuralContract');
  if (contract.schemaVersion !== CSC_VERSION) cscFail('E_CONTRACT', `structuralContract.schemaVersion must be ${CSC_VERSION}`);
  const structures = list(contract.structures, CSC_LIMITS.structures, 'structures', 'E_CSC_ROOM');
  const rooms = list(contract.rooms, CSC_LIMITS.rooms, 'rooms', 'E_CSC_ROOM');
  const doors = list(contract.doors, CSC_LIMITS.doors, 'doors', 'E_CSC_DOOR');
  const corridors = list(contract.corridors, CSC_LIMITS.corridors, 'corridors', 'E_CSC_CORRIDOR');
  if (!structures.length || !rooms.length || !doors.length) cscFail('E_CSC_ROOM', 'a structural contract needs a structure, room and door');
  const view = patchView(patches), usedPatches = new Set();
  for (const s of structures) {
    // Shape first, then the closed kind vocabulary, then source admission.
    if (!s || typeof s !== 'object' || Array.isArray(s)) cscFail('E_FIELD_TYPE', 'structures[] must be objects');
    if (!Object.hasOwn(CSC_KINDS, s.kind)) cscFail('E_CSC_KIND', `unknown structure kind ${String(s.kind)}`);
    if (isPSC(s)) {
      // MEX-11.7: a PSC structure is a genuinely built stamp in its own patch.
      const patch = view.get(s.patchId);
      if (!patch || patch.sourceType !== 'materializedStamp') cscFail('E_SOURCE_KIND', `structure ${s.id} patch ${String(s.patchId)} is not a materializedStamp local source`);
      object(s, ['id', 'kind', 'sourceKind', 'artifactId', 'patchId'], 'structures[]');
      id(s.id, 'structures[].id'); id(s.patchId, 'structures[].patchId');
      if (!CSC_PSC_RECIPES[s.kind]) cscFail('E_CSC_KIND', `structure ${s.id} kind ${s.kind} has no PSC build recipe`);
      if (patchArtifactId(patch) !== s.artifactId) cscFail('E_SOURCE_KIND', `structure ${s.id} artifact ${String(s.artifactId)} is not the stamp of patch ${s.patchId}`);
      const built = patch.stamp ? Object.hasOwn(patch.stamp, 'semanticSidecarSha256') : builtArtifacts ? builtArtifacts.has(s.artifactId) : true;
      if (!built) cscFail('E_SOURCE_KIND', `structure ${s.id} stamp ${s.artifactId} is not a genuine stampBuilds output (a cropped stamp is not a structure)`);
      if (patch.editMask !== undefined) cscFail('E_SOURCE_KIND', `structure ${s.id} patch must use whole local-source authority, not a sparse editMask`);
      if (usedPatches.has(s.patchId)) cscFail('E_CSC_ROOM', `patch ${s.patchId} carries two structures`);
      usedPatches.add(s.patchId);
      continue;
    }
    if (s.sourceKind !== 'generator') cscFail('E_SOURCE_KIND', `structure ${s.id} sourceKind ${String(s.sourceKind)} is not a Generator or materializedStamp source`);
    object(s, ['id', 'kind', 'sourceKind', 'patchId'], 'structures[]');
    id(s.id, 'structures[].id'); id(s.patchId, 'structures[].patchId');
    const patch = view.get(s.patchId);
    if (!patch || patch.sourceType !== 'generator') cscFail('E_SOURCE_KIND', `structure ${s.id} patch ${s.patchId} is not a Generator local source`);
    const match = QUALIFIED.exec(patch.sourceRef || '');
    if (!match || (packageId && match[1] !== packageId)) cscFail('E_SOURCE_KIND', `structure ${s.id} Generator must be owned by the category package`);
    if (patch.editMask !== undefined) cscFail('E_SOURCE_KIND', `structure ${s.id} patch must use whole local-source authority, not a sparse editMask`);
    if (usedPatches.has(s.patchId)) cscFail('E_CSC_ROOM', `patch ${s.patchId} carries two structures`);
    usedPatches.add(s.patchId);
  }
  const structureIds = unique(structures, 'structure', 'E_CSC_ROOM');
  const roomsByStructure = new Map();
  for (const r of rooms) {
    object(r, ['id', 'structureId', 'purpose', 'minimumInteriorCells'], 'rooms[]');
    id(r.id, 'rooms[].id'); id(r.structureId, 'rooms[].structureId');
    if (!structureIds.has(r.structureId)) cscFail('E_CSC_ROOM', `room ${r.id} references a missing structure`);
    if (roomsByStructure.has(r.structureId)) cscFail('E_CSC_ROOM', `structure ${r.structureId} declares more than one mme-csc-v1 room`);
    roomsByStructure.set(r.structureId, r);
    if (!CSC_PURPOSES.includes(r.purpose)) cscFail('E_CSC_ROOM', `room ${r.id} purpose ${String(r.purpose)} is outside the finite vocabulary`);
    if (!Number.isSafeInteger(r.minimumInteriorCells) || r.minimumInteriorCells < CSC_LIMITS.minimumInteriorCells || r.minimumInteriorCells > 256) cscFail('E_CSC_ROOM', `room ${r.id} minimumInteriorCells must be 16..256`);
  }
  if (roomsByStructure.size !== structures.length) cscFail('E_CSC_ROOM', 'every structure needs exactly one room');
  const roomIds = unique(rooms, 'room', 'E_CSC_ROOM'), doorsByRoom = new Map();
  for (const d of doors) {
    object(d, ['id', 'roomId', 'widthCells', 'state', 'normal'], 'doors[]');
    id(d.id, 'doors[].id'); id(d.roomId, 'doors[].roomId');
    if (!roomIds.has(d.roomId)) cscFail('E_CSC_DOOR', `door ${d.id} references a missing room`);
    if (!Number.isSafeInteger(d.widthCells) || d.widthCells < 1 || d.widthCells > CSC_LIMITS.maxDoorWidth) cscFail('E_CSC_DOOR', `door ${d.id} width must be 1..${CSC_LIMITS.maxDoorWidth}`);
    if (d.state !== 'static-open') cscFail('E_CSC_DOOR', `door ${d.id} must be a static-open aperture`);
    if (!Object.hasOwn(CSC_NORMALS, d.normal)) cscFail('E_CSC_DOOR', `door ${d.id} normal must be cardinal`);
    doorsByRoom.set(d.roomId, [...(doorsByRoom.get(d.roomId) || []), d]);
  }
  for (const r of rooms) if (!doorsByRoom.has(r.id)) cscFail('E_CSC_DOOR', `room ${r.id} has no entrance`);
  const doorIds = unique(doors, 'door', 'E_CSC_DOOR'), doorRoom = new Map(doors.map(d => [d.id, d.roomId]));
  for (const c of corridors) {
    object(c, ['id', 'fromDoor', 'toDoor', 'widthCells', 'maxLengthCells'], 'corridors[]');
    id(c.id, 'corridors[].id');
    if (!doorIds.has(c.fromDoor) || !doorIds.has(c.toDoor) || c.fromDoor === c.toDoor || doorRoom.get(c.fromDoor) === doorRoom.get(c.toDoor)) cscFail('E_CSC_CORRIDOR', `corridor ${c.id} must join two doors of different rooms`);
    if (c.widthCells !== 1) cscFail('E_CSC_CORRIDOR', `corridor ${c.id}: mme-csc-v1 corridors are one cell wide`);
    if (!Number.isSafeInteger(c.maxLengthCells) || c.maxLengthCells < 1 || c.maxLengthCells > CSC_LIMITS.corridorMaxLength) cscFail('E_CSC_CORRIDOR', `corridor ${c.id} maxLengthCells must be 1..32`);
  }
  unique(corridors, 'corridor', 'E_CSC_CORRIDOR');
  // Every layout must be representable before any Builder/Runtime use.
  cscLayouts(contract, patches, null, { stamps, allowUnresolvedPSC: !stamps });
  return contract;
}

// ---------------------------------------------------------------- layout

const keyOf = p => `${p.x},${p.y}`;
const order = (a, b) => a.y - b.y || a.x - b.x;
function shapeCells(kind, w, h) {
  const cells = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const ex = Math.min(x, w - 1 - x), ey = Math.min(y, h - 1 - y);
    if (kind.shape === 'chamfered' && ex + ey < 1) continue;
    if (kind.shape === 'ellipse') {
      const u = (x - (w - 1) / 2) / (w / 2), v = (y - (h - 1) / 2) / (h / 2);
      if (u * u + v * v > 1) continue;
    }
    cells.push({ x, y });
  }
  return cells;
}

// Finite template relative to the interior's top-left: the smallest square
// interior of the kind's shape that meets the signed minimum and a 4x4 box,
// its eight-neighbour wall ring, and each static-open door as threshold (in
// the ring), outside approach and inside cell along the outward normal.
export function cscTemplate(structure, room, doors, slides = new Map()) {
  const kind = CSC_KINDS[structure.kind];
  if (!kind) cscFail('E_CSC_KIND', `unknown structure kind ${String(structure.kind)}`);
  let side = 4, interior = shapeCells(kind, side, side);
  while (interior.length < room.minimumInteriorCells && side < 14) interior = shapeCells(kind, ++side, side);
  if (interior.length < room.minimumInteriorCells) cscFail('E_CSC_ROOM', `room ${room.id} minimum exceeds the bounded mme-csc-v1 template`);
  const inside = new Set(interior.map(keyOf)), thresholds = new Set(), doorRows = [], bySide = new Map();
  for (const d of [...doors].sort((a, b) => a.id.localeCompare(b.id))) bySide.set(d.normal, [...(bySide.get(d.normal) || []), d]);
  for (const [normal, sideDoors] of bySide) {
    const [nx, ny] = CSC_NORMALS[normal], horizontal = ny !== 0;
    const line = normal === 'north' ? -1 : normal === 'south' ? side : normal === 'west' ? -1 : side;
    sideDoors.forEach((d, index) => {
      // A lone door on a side slides toward its corridor peer (contract-only
      // geometry, independent of seed/geography); otherwise doors are spaced.
      const slide = sideDoors.length === 1 ? slides.get(d.id) ?? 0 : 0;
      const run = interior.filter(p => (horizontal ? p.y : p.x) === (line < 0 ? 0 : side - 1)).map(p => horizontal ? p.x : p.y);
      const center = slide > 0 ? Math.max(...run) - (d.widthCells - 1) : slide < 0 ? Math.min(...run) + Math.floor((d.widthCells - 1) / 2)
        : Math.floor((side - 1) * (index + 1) / (sideDoors.length + 1) + 0.5);
      const start = slide > 0 ? center : center - Math.floor((d.widthCells - 1) / 2), cells = { threshold: [], approach: [], inside: [] };
      for (let k = 0; k < d.widthCells; k++) {
        const along = start + k, t = horizontal ? { x: along, y: line } : { x: line, y: along };
        const a = { x: t.x + nx, y: t.y + ny }, i = { x: t.x - nx, y: t.y - ny };
        if (along < 0 || along >= side || !inside.has(keyOf(i)) || thresholds.has(keyOf(t))) cscFail('E_CSC_DOOR', `door ${d.id} does not open the wall of room ${room.id}`);
        thresholds.add(keyOf(t)); cells.threshold.push(t); cells.approach.push(a); cells.inside.push(i);
      }
      doorRows.push({ id: d.id, roomId: room.id, normal, widthCells: d.widthCells, ...cells });
    });
  }
  const walls = [], seen = new Set();
  for (const p of interior) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const q = { x: p.x + dx, y: p.y + dy }, k = keyOf(q);
    if (inside.has(k) || thresholds.has(k) || seen.has(k)) continue;
    seen.add(k); walls.push(q);
  }
  walls.sort(order); doorRows.sort((a, b) => a.id.localeCompare(b.id));
  const all = [...interior, ...walls, ...doorRows.flatMap(d => [...d.threshold, ...d.approach])];
  const box = { minX: Math.min(...all.map(p => p.x)), maxX: Math.max(...all.map(p => p.x)), minY: Math.min(...all.map(p => p.y)), maxY: Math.max(...all.map(p => p.y)) };
  return Object.freeze({ kind: structure.kind, side, interior, walls, doors: doorRows, box });
}

// Placement range: the whole template must sit inside the patch excluding the
// one-cell local-composition seam. Canonical = centred; offsets are bounded.
export function cscPlacementRange(template, bounds) {
  const w = template.box.maxX - template.box.minX + 1, h = template.box.maxY - template.box.minY + 1;
  const freeX = bounds.width - 2 - w, freeY = bounds.height - 2 - h;
  if (freeX < 0 || freeY < 0) cscFail('E_CSC_ROOM', `room template ${w}x${h} does not fit inside patch ${bounds.width}x${bounds.height} without its seam`);
  const canonical = { x: bounds.x + 1 + Math.floor(freeX / 2) - template.box.minX, y: bounds.y + 1 + Math.floor(freeY / 2) - template.box.minY };
  return { canonical, minDx: -Math.floor(freeX / 2), maxDx: freeX - Math.floor(freeX / 2), minDy: -Math.floor(freeY / 2), maxDy: freeY - Math.floor(freeY / 2) };
}

export function cscStructureLayout(structure, room, doors, bounds, offset = { dx: 0, dy: 0 }, slides = new Map()) {
  if (!bounds || !Number.isSafeInteger(bounds.width) || !Number.isSafeInteger(bounds.height)) cscFail('E_CSC_ROOM', `structure ${structure.id} has no patch bounds`);
  const template = cscTemplate(structure, room, doors, slides), range = cscPlacementRange(template, bounds);
  if (!Number.isSafeInteger(offset?.dx) || !Number.isSafeInteger(offset?.dy) || offset.dx < range.minDx || offset.dx > range.maxDx || offset.dy < range.minDy || offset.dy > range.maxDy) {
    cscFail('E_CSC_ROOM', `structure ${structure.id} placement offset leaves its patch`);
  }
  const bx = range.canonical.x + offset.dx, by = range.canonical.y + offset.dy, at = p => ({ x: bx + p.x, y: by + p.y });
  const interior = template.interior.map(at), rows = new Map();
  for (const p of interior) rows.set(p.y, [...(rows.get(p.y) || []), p.x]);
  if (rows.size * 2 > CSC_LIMITS.polylinePoints) cscFail('E_CSC_ROOM', `room ${room.id} exceeds the bounded Generator polyline`);
  return Object.freeze({ structureId: structure.id, roomId: room.id, kind: structure.kind, purpose: room.purpose, patchId: structure.patchId,
    bounds: { ...bounds }, offset: { dx: offset.dx, dy: offset.dy }, interior, walls: template.walls.map(at),
    doors: template.doors.map(d => ({ ...d, threshold: d.threshold.map(at), approach: d.approach.map(at), inside: d.inside.map(at) })),
    rows: [...rows.entries()].sort((a, b) => a[0] - b[0]).map(([y, x]) => ({ y, x0: Math.min(...x), x1: Math.max(...x) })) });
}

// Serpentine polyline over consecutive row runs. Connectors between rows only
// touch lattice points at their endpoints, so the 0.001 band of a scale-8
// spline-distance field is exactly the listed cells.
function serpentine(rows) {
  const points = [];
  rows.forEach((row, index) => {
    const pair = index % 2 ? [[row.x1, row.y], [row.x0, row.y]] : [[row.x0, row.y], [row.x1, row.y]];
    points.push(...pair);
  });
  return points;
}

// The Generator draws the canonical (centred) template. Outside its wall ring
// every cell is transparent, so the bounded Runtime translation inside the
// signed patch is exact (cf. PSC translate-v1) and never invents geometry.
export function cscGeneratorDefinition(generatorId, layout) {
  const kind = CSC_KINDS[layout.kind], nodes = [];
  const node = (id, type, inputs = {}, params = {}) => { nodes.push({ id, type, inputs, params }); return id; };
  const ref = value => ({ ref: value });
  const interior = node('interior', 'spline-distance', {}, { points: serpentine(layout.rows), scale: 8 });
  let open = interior;
  layout.doors.forEach((door, index) => {
    const cells = [...door.threshold, ...door.approach];
    const ys = [...new Set(cells.map(p => p.y))].sort((a, b) => a - b);
    const rows = ys.map(y => { const x = cells.filter(p => p.y === y).map(p => p.x); return { y, x0: Math.min(...x), x1: Math.max(...x) }; });
    const aperture = node(`door-${index}`, 'spline-distance', {}, { points: serpentine(rows), scale: 8 });
    open = node(`open-${index}`, 'min', { a: ref(open), b: ref(aperture) });
  });
  const floor = node('floor', 'range', { source: ref(open) }, { min: 0, max: 0.001 });
  const fringe = node('fringe', 'range', { source: ref(interior) }, { min: 0, max: 0.18 });
  const wall = node('wall', 'difference', { a: ref(fringe), b: ref(floor) });
  if (nodes.length > 64) cscFail('E_CSC_ROOM', `${generatorId}: structure graph exceeds the existing node budget`);
  return {
    id: generatorId, name: `CSC ${layout.kind} ${layout.roomId}`,
    description: `mme-csc-v1 ${layout.kind} room ${layout.roomId} (${layout.purpose}) with ${layout.doors.length} static-open door(s); transparent outside the wall ring.`,
    class: 'region', role: 'preset', roleBasis: 'parameter-specialization', family: 'structure',
    capabilities: ['region'], profile: { regionSafe: true, metaEligible: false },
    graph: { nodes, collision: 'host-derived', outputs: {
      floorMask: { node: floor, encoding: 'normalized' }, wallMask: { node: wall, encoding: 'normalized' },
      floorMaterialMap: { node: floor, encoding: 'index', bindings: { 1: structuredClone(kind.floor) } },
      wallMaterialMap: { node: wall, encoding: 'index', bindings: { 1: structuredClone(kind.wall) } }
    } }
  };
}

// Door slide toward the first (by corridor id) peer structure's patch centre.
export function cscDoorSlides(contract, patches) {
  const view = patchView(patches), slides = new Map();
  const centre = doorId => { const room = contract.rooms.find(r => r.id === contract.doors.find(d => d.id === doorId).roomId);
    const b = view.get(contract.structures.find(st => st.id === room.structureId).patchId).bounds; return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
  for (const c of [...contract.corridors].sort((a, b) => a.id.localeCompare(b.id))) for (const [own, peer] of [[c.fromDoor, c.toDoor], [c.toDoor, c.fromDoor]]) {
    if (slides.has(own)) continue;
    const door = contract.doors.find(d => d.id === own), horizontal = CSC_NORMALS[door.normal][1] !== 0, a = centre(own), b = centre(peer);
    const delta = horizontal ? b.x - a.x : b.y - a.y;
    slides.set(own, Math.sign(delta));
  }
  return slides;
}

// The resolved build of a PSC structure: embedded in the compiled binding, or
// supplied by the Builder's stampBuilds output. Missing => E_PSC_BINDING.
function pscSource(structure, patch, stamps) {
  const pin = patch.stamp;
  const built = pin?.artifact ? { artifact: pin.artifact, semanticSidecar: pin.semanticSidecar, buildReceipt: pin.buildReceipt } : stamps?.pscBuilds?.get(structure.artifactId) ?? null;
  if (!built?.artifact || !built.semanticSidecar || !built.buildReceipt) return null;
  const anchor = pin?.placement?.anchor ?? { x: patch.bounds.x + 1, y: patch.bounds.y + 1 };
  return { ...built, anchor, pin };
}

export function cscLayouts(contract, patches, offsets = null, { stamps = null, allowUnresolvedPSC = false } = {}) {
  const view = patchView(patches), byStructure = new Map(contract.rooms.map(r => [r.structureId, r])), slides = cscDoorSlides(contract, patches);
  const centreOf = structureId => { const b = view.get(contract.structures.find(st => st.id === structureId).patchId).bounds; return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
  const doorStructure = new Map(contract.doors.map(d => [d.id, contract.rooms.find(r => r.id === d.roomId)?.structureId]));
  const rows = [];
  for (const s of contract.structures) {
    const room = byStructure.get(s.id), patch = view.get(s.patchId), doors = contract.doors.filter(d => d.roomId === room.id);
    if (!isPSC(s)) {
      rows.push({ structure: s, patch, room, doors, slides, layout: cscStructureLayout(s, room, doors, patch.bounds, offsets?.get(s.id) ?? { dx: 0, dy: 0 }, slides),
        generatorId: QUALIFIED.exec(patch.sourceRef)[2], sourceRef: patch.sourceRef });
      continue;
    }
    const source = pscSource(s, patch, stamps);
    if (!source) {
      if (allowUnresolvedPSC) continue;
      cscFail('E_PSC_BINDING', `structure ${s.id} has no resolved artifact binding for ${s.artifactId}`);
    }
    if (source.artifact.width !== patch.bounds.width - 2 || source.artifact.height !== patch.bounds.height - 2
      || source.anchor.x !== patch.bounds.x + 1 || source.anchor.y !== patch.bounds.y + 1) cscFail('E_CSC_ROOM', `structure ${s.id} stamp must fill its patch interior exactly`);
    // Corridor peer of each door: the other structure of its first corridor.
    const corridor = [...contract.corridors].sort((a, b) => a.id.localeCompare(b.id)).find(c => doors.some(d => d.id === c.fromDoor || d.id === c.toDoor));
    const peer = corridor ? doorStructure.get(doors.some(d => d.id === corridor.fromDoor) ? corridor.toDoor : corridor.fromDoor) : null;
    const layout = pscStructureLayout({ structure: s, room, doors, bounds: patch.bounds, anchor: source.anchor, artifact: source.artifact, sidecar: source.semanticSidecar,
      peerCentre: peer ? centreOf(peer) : null });
    rows.push({ structure: s, patch, room, doors, slides, layout, generatorId: null, sourceRef: patch.sourceRef, psc: source });
  }
  return rows;
}

// Builder lowering: ordinary category-owned Generator resources only (a PSC
// structure is its built stamp, never a Generator).
export function cscGeneratorResources(contract, patches) {
  return cscLayouts(contract, patches, null, { allowUnresolvedPSC: true }).filter(row => !isPSC(row.structure)).map(row => cscGeneratorDefinition(row.generatorId, row.layout));
}
export const cscDefinitionSha256 = definition => mmeSha256Hex(canonicalMMESerialize(definition));

// ---------------------------------------------------------------- runtime

const CARDINAL = Object.freeze([[0, -1], [1, 0], [0, 1], [-1, 0]]);
const certificates = new WeakMap();
const sha = value => mmeSha256Hex(canonicalMMESerialize(value));
const cellIndex = (f, p) => {
  const x = p.x - f.bounds.x, y = p.y - f.bounds.y;
  return x < 0 || y < 0 || x >= f.bounds.width || y >= f.bounds.height ? -1 : y * f.bounds.width + x;
};
const passable = (f, i) => i >= 0 && f.floorMask[i] === 1 && !f.wallMask[i] && !f.objectCollisionMask[i];
const isWall = (f, i) => i >= 0 && f.wallMask[i] === 1 && !f.floorMask[i];
const localOwner = bindingId => `mme-local-source:${bindingId}`;
const corridorOwner = id => `mme-csc-corridor:${id}`;

const pscApproachOwner = doorId => `mme-csc-psc-approach:${doorId}`;
// Every role cell of a structure layout (PSC: also every typed entrance).
const structureRoleCells = layout => [...layout.interior, ...layout.walls, ...layout.doors.flatMap(d => [...d.threshold, ...d.approach]),
  ...(layout.auxiliaryEntrances || []).map(e => e.threshold)];

// MEX-11.7 identity layer of every PSC structure, in verifier order:
// resolved binding (E_PSC_BINDING) -> pinned digests (E_PSC_PIN) -> Raw door
// sidecar identity (E_CSC_DOOR_IDENTITY) -> genuine build receipt
// (E_PROVENANCE_PL). Reads only the descriptor, never producer state.
export function authenticatePSCStructures(descriptor) {
  const contract = descriptor?.bindings?.structuralContract, view = patchView(descriptor?.bindings?.localSources), out = new Map();
  for (const s of contract?.structures || []) {
    if (!isPSC(s)) continue;
    const patch = view.get(s.patchId), pin = patch?.stamp;
    if (!patch || patch.sourceType !== 'materializedStamp' || !pin?.artifact || !pin.semanticSidecar || !pin.buildReceipt) pscFail('E_PSC_BINDING', `structure ${s.id} has no resolved artifact binding`);
    const artifact = pin.artifact;
    if (pin.artifactId !== s.artifactId || artifact.artifactId !== s.artifactId || patch.sourceRef !== materializedStampSourceRef(s.artifactId)) pscFail('E_PSC_BINDING', `structure ${s.id} binding resolves another artifact`);
    if (materializedStampContentHash(artifact) !== artifact.contentHash || pin.contentHash !== artifact.contentHash
      || pin.sourcePipelineDefinitionHash !== artifact.sourcePipelineDefinitionHash || pin.buildReceiptSha256 !== pscSha256(pin.buildReceipt)) {
      pscFail('E_PSC_PIN', `structure ${s.id} pinned stamp digests do not match artifact ${s.artifactId}`);
    }
    if (pin.semanticSidecarSha256 !== pscSha256(pin.semanticSidecar)) pscFail('E_CSC_DOOR_IDENTITY', `structure ${s.id} semantic door sidecar is not the pinned one`);
    validatePSCBuildReceipt(pin.buildReceipt, { artifact, sidecar: pin.semanticSidecar });
    out.set(s.id, Object.freeze({ structureId: s.id, bindingId: patch.id, artifactId: s.artifactId, contentHash: artifact.contentHash,
      semanticSidecarSha256: pin.semanticSidecarSha256, buildReceiptSha256: pin.buildReceiptSha256, pipelineId: pin.buildReceipt.pipelineId,
      buildRecipe: pin.buildReceipt.buildRecipe, buildSeed: pin.buildReceipt.buildSeed, rawOutputHash: pin.buildReceipt.rawOutputHash }));
  }
  return out;
}

// What produced each structure, re-derived from the descriptor: the exact
// Generator lowering, or the genuine build-time Pipeline execution. A claim
// that labels any other source as a Pipeline execution is E_PROVENANCE_PL.
function expectedProvenance(structure, { psc = null, generatorDefinitionSha256 = null }) {
  return Object.freeze(isPSC(structure)
    ? { schemaVersion: PSC_PROVENANCE_VERSION, structureId: structure.id, sourceKind: 'materializedStamp', executedBy: 'build-time-pipeline', pipelineId: psc.pipelineId,
      buildRecipe: psc.buildRecipe, buildReceiptSha256: psc.buildReceiptSha256, artifactContentHash: psc.contentHash, generatorDefinitionSha256: null }
    : { schemaVersion: PSC_PROVENANCE_VERSION, structureId: structure.id, sourceKind: 'generator', executedBy: 'runtime-generator', pipelineId: null,
      buildRecipe: null, buildReceiptSha256: null, artifactContentHash: null, generatorDefinitionSha256 });
}

// The Runtime admits only the exact Builder lowering of each declared
// structure. A handwritten or altered Generator cannot impersonate a CSC kind.
export function validateCSCRuntimeContract(descriptor, runtime) {
  const contract = descriptor.bindings.structuralContract;
  validateStructuralContract(contract, { patches: descriptor.bindings.localSources, packageId: descriptor.packageId });
  const psc = authenticatePSCStructures(descriptor);
  return cscLayouts(contract, descriptor.bindings.localSources).map(row => {
    if (isPSC(row.structure)) return { ...row, definitionSha256: psc.get(row.structure.id).contentHash, pscIdentity: psc.get(row.structure.id) };
    const resource = runtime.resource('generator', row.sourceRef);
    const expected = cscGeneratorDefinition(row.generatorId, row.layout);
    const { id, localId, packId, resourceType, packFeatures, minimumRuntime, definitionHash, ...actual } = resource || {};
    const { id: expectedId, ...wanted } = expected;
    // Loader-normalized absent optional fields are null; any other extra field
    // or any changed definition field is a different Generator.
    const extra = Object.keys(actual).filter(k => !Object.hasOwn(wanted, k) && actual[k] !== null && actual[k] !== undefined);
    const same = Object.keys(wanted).every(k => canonicalMMESerialize(actual[k]) === canonicalMMESerialize(wanted[k]));
    if (!resource || localId !== expectedId || id !== row.sourceRef || extra.length || !same) {
      cscFail('E_CSC_KIND', `structure ${row.structure.id} Generator ${row.sourceRef} is not the mme-csc-v1 lowering of ${row.structure.kind}`);
    }
    return { ...row, definitionSha256: cscDefinitionSha256(expected) };
  });
}

function bfsCorridor(f, from, to, allowed, limit) {
  const n = f.floorMask.length, previous = new Int32Array(n).fill(-2), queue = new Int32Array(n);
  const start = cellIndex(f, from), goal = cellIndex(f, to);
  let head = 0, tail = 0, visits = 0;
  previous[start] = -1; queue[tail++] = start;
  while (head < tail && previous[goal] === -2) {
    const i = queue[head++], x = i % f.bounds.width, y = Math.floor(i / f.bounds.width);
    for (const [dx, dy] of CARDINAL) {
      visits++;
      if (visits > limit) cscFail('E_CSC_CORRIDOR', 'corridor search budget exhausted');
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= f.bounds.width || ny >= f.bounds.height) continue;
      const j = ny * f.bounds.width + nx;
      if (previous[j] !== -2 || !allowed(j)) continue;
      previous[j] = i; queue[tail++] = j;
    }
  }
  if (previous[goal] === -2) return { path: null, visits };
  const path = [];
  for (let i = goal; i >= 0; i = previous[i]) path.push({ x: f.bounds.x + i % f.bounds.width, y: f.bounds.y + Math.floor(i / f.bounds.width) });
  return { path: path.reverse(), visits };
}

const TRANSLATED = ['floorMask', 'wallMask', 'biomeMap', 'floorMaterialMap', 'wallMaterialMap', 'objectMap', 'decorationMap', 'objectCollisionMask', 'protectedRouteMask'];
// Before local composition: authenticate the executed Generator raster against
// the canonical template, then choose the first legal bounded offset inside the
// signed patch (order |dx|+|dy|, dy, dx). A legal offset composes every role
// cell on formal land without touching K1/K2 semantics, the protected route,
// objects or seams. No legal offset rejects the Stage; nothing is relocated
// outside the patch and no K1/K2 cell is overwritten.
export function placeCSCSources(patches, { descriptor, fragment: f, formalLandMask, semanticOwnershipMask, protectedRouteMask, canonicalBounds }) {
  const contract = descriptor.bindings.structuralContract, rows = cscLayouts(contract, descriptor.bindings.localSources);
  const byBinding = new Map(rows.map(row => [row.patch.id, row])), byStructure = new Map(rows.map(row => [row.structure.id, row]));
  const { width, height } = f.bounds;
  const seam = p => {
    const i = cellIndex(f, p);
    if (i < 0) return true;
    const x = i % width, y = Math.floor(i / width);
    return x === 0 || y === 0 || x === width - 1 || y === height - 1 || p.x === canonicalBounds.x || p.y === canonicalBounds.y
      || p.x === canonicalBounds.x + canonicalBounds.width - 1 || p.y === canonicalBounds.y + canonicalBounds.height - 1;
  };
  const composable = p => {
    if (seam(p)) return false;
    const i = cellIndex(f, p);
    return Boolean(formalLandMask[i]) && !semanticOwnershipMask[i] && !protectedRouteMask[i] && !f.objectMap[i] && !f.objectCollisionMask[i];
  };
  const roleCells = structureRoleCells;
  // 1. authenticate executed rasters and enumerate every legal bounded offset
  const legal = new Map();
  for (const entry of patches) {
    const row = byBinding.get(entry.binding.bindingId);
    if (!row) continue;
    const source = entry.fragment, b = source.bounds, canonical = row.layout;
    if (b.x !== row.patch.bounds.x || b.y !== row.patch.bounds.y || b.width !== row.patch.bounds.width || b.height !== row.patch.bounds.height) cscFail('E_CSC_KIND', `structure ${row.structure.id} source bounds differ from its patch`);
    if (isPSC(row.structure)) {
      // MEX-11.7: the placed stamp raster is exactly the pinned artifact at
      // its pinned anchor; the patch ring stays empty. The anchor is part of
      // the pin, so a PSC structure has exactly one candidate placement.
      const floors = new Set([...canonical.interior, ...canonical.doors.flatMap(d => d.threshold), ...canonical.auxiliaryEntrances.map(e => e.threshold)].map(keyOf));
      const walls = new Set(canonical.walls.map(keyOf));
      for (let i = 0; i < b.width * b.height; i++) {
        const k = `${b.x + i % b.width},${b.y + Math.floor(i / b.width)}`;
        if (source.floorMask[i] !== +floors.has(k) || source.wallMask[i] !== +walls.has(k) || source.objectMap[i] || source.objectCollisionMask[i] || source.decorationMap[i]) {
          pscFail('E_PSC_PIN', `structure ${row.structure.id} placed stamp raster differs from its pinned artifact at ${k}`);
        }
      }
      const ok = roleCells(canonical).every(composable) ? [{ dx: 0, dy: 0 }] : [];
      legal.set(row.structure.id, { candidates: 1, ok });
      if (!ok.length) cscFail('E_CSC_ROOM', `structure ${row.structure.id} has no legal placement in patch ${row.patch.id} (pinned anchor; K1/K2, water, route or object cells)`,
        { structureId: row.structure.id, candidates: 1, blockedCells: roleCells(canonical).filter(p => !composable(p)).map(p => ({ x: p.x, y: p.y })) });
      continue;
    }
    const floors = new Set([...canonical.interior, ...canonical.doors.flatMap(d => [...d.threshold, ...d.approach])].map(keyOf)), walls = new Set(canonical.walls.map(keyOf));
    for (let i = 0; i < b.width * b.height; i++) {
      const k = `${b.x + i % b.width},${b.y + Math.floor(i / b.width)}`, wantFloor = floors.has(k), wantWall = walls.has(k);
      if (source.floorMask[i] !== +wantFloor || source.wallMask[i] !== +wantWall || source.objectMap[i] || source.objectCollisionMask[i] || source.decorationMap[i]
        || (wantFloor && source.floorMaterialMap[i] !== 1) || (wantWall && source.wallMaterialMap[i] !== 1)) cscFail('E_CSC_KIND', `structure ${row.structure.id} executed Generator raster differs from its mme-csc-v1 template at ${k}`);
    }
    const range = cscPlacementRange(cscTemplate(row.structure, row.room, row.doors, row.slides), b), candidates = [];
    for (let dy = range.minDy; dy <= range.maxDy; dy++) for (let dx = range.minDx; dx <= range.maxDx; dx++) candidates.push({ dx, dy });
    candidates.sort((l, r) => Math.abs(l.dx) + Math.abs(l.dy) - Math.abs(r.dx) - Math.abs(r.dy) || l.dy - r.dy || l.dx - r.dx);
    const ok = candidates.filter(offset => roleCells(cscStructureLayout(row.structure, row.room, row.doors, b, offset, row.slides)).every(composable));
    legal.set(row.structure.id, { candidates: candidates.length, ok });
    if (!ok.length) cscFail('E_CSC_ROOM', `structure ${row.structure.id} has no legal placement in patch ${row.patch.id} (${candidates.length} bounded offsets; K1/K2, water, route or object cells)`,
      { structureId: row.structure.id, candidates: candidates.length });
  }
  // 2. joint corridor-feasible choice: candidate pairs in lower-bound order,
  // exact BFS with every placed room as an obstacle; first fit wins.
  const otherPatch = new Uint8Array(f.floorMask.length);
  for (const binding of descriptor.bindings.localSources) {
    if (byBinding.has(binding.bindingId) || !binding.scope?.bounds) continue;
    const r = binding.scope.bounds;
    for (let y = r.y; y < r.y + r.height; y++) for (let x = r.x; x < r.x + r.width; x++) { const i = cellIndex(f, { x, y }); if (i >= 0) otherPatch[i] = 1; }
  }
  const fixed = new Map(), searches = [];
  let visits = 0;
  const layoutOf = (id, offset) => { const row = byStructure.get(id); return isPSC(row.structure) ? row.layout : cscStructureLayout(row.structure, row.room, row.doors, row.patch.bounds, offset, row.slides); };
  const approachOf = (layout, doorId) => { const d = layout.doors.find(x => x.id === doorId); return d.approach[Math.floor((d.approach.length - 1) / 2)]; };
  const doorStructure = new Map(contract.doors.map(d => [d.id, contract.rooms.find(r => r.id === d.roomId).structureId]));
  for (const c of [...contract.corridors].sort((a, b) => a.id.localeCompare(b.id))) {
    const sa = doorStructure.get(c.fromDoor), sb = doorStructure.get(c.toDoor);
    const listA = fixed.has(sa) ? [fixed.get(sa)] : legal.get(sa).ok, listB = fixed.has(sb) ? [fixed.get(sb)] : legal.get(sb).ok;
    const pairs = [];
    listA.forEach((oa, ia) => listB.forEach((ob, ib) => {
      const a = approachOf(layoutOf(sa, oa), c.fromDoor), b = approachOf(layoutOf(sb, ob), c.toDoor), bound = Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
      if (bound <= c.maxLengthCells) pairs.push({ oa, ob, a, b, bound, rank: ia + ib });
    }));
    pairs.sort((l, r) => l.bound - r.bound || l.rank - r.rank);
    let found = null, tried = 0;
    for (const pair of pairs) {
      const blocked = new Set();
      for (const [id, offset] of [...fixed, [sa, pair.oa], [sb, pair.ob]]) for (const p of roleCells(layoutOf(id, offset))) blocked.add(cellIndex(f, p));
      const ends = new Set([cellIndex(f, pair.a), cellIndex(f, pair.b)]);
      const allowed = i => ends.has(i) || (!blocked.has(i) && !otherPatch[i] && !seam({ x: f.bounds.x + i % width, y: f.bounds.y + Math.floor(i / width) })
        && formalLandMask[i] && !semanticOwnershipMask[i] && !f.objectMap[i] && !f.objectCollisionMask[i]);
      const result = bfsCorridor(f, pair.a, pair.b, allowed, CSC_LIMITS.corridorSearchVisits - visits);
      visits += result.visits; tried++;
      if (result.path && result.path.length - 1 <= c.maxLengthCells) { found = { ...pair, length: result.path.length - 1 }; break; }
    }
    searches.push(Object.freeze({ corridorId: c.id, pairsWithinBound: pairs.length, bfsRuns: tried, selectedLength: found?.length ?? null }));
    if (!found) cscFail('E_CSC_CORRIDOR', `corridor ${c.id} has no legal placement pair within ${c.maxLengthCells} edges (${pairs.length} pairs, ${tried} exact searches)`, { searches });
    fixed.set(sa, found.oa); fixed.set(sb, found.ob);
  }
  const offsets = new Map(rows.map(row => [row.structure.id, fixed.get(row.structure.id) ?? legal.get(row.structure.id).ok[0]]));
  const audits = new Map(rows.map(row => [row.structure.id, Object.freeze({ candidates: legal.get(row.structure.id).candidates, legal: legal.get(row.structure.id).ok.length, selected: offsets.get(row.structure.id) })]));
  // 3. exact translation of the authenticated raster
  const out = patches.map(entry => {
    const row = byBinding.get(entry.binding.bindingId);
    if (!row) return entry;
    const chosen = offsets.get(row.structure.id), source = entry.fragment, b = source.bounds;
    if (!chosen.dx && !chosen.dy) return entry;
    const shifted = createMapFragment(b, source);
    for (const channel of TRANSLATED) {
      const target = shifted[channel];
      target.fill(0);
      for (let i = 0; i < b.width * b.height; i++) {
        const x = i % b.width + chosen.dx, y = Math.floor(i / b.width) + chosen.dy;
        if (source[channel][i] && (x < 0 || y < 0 || x >= b.width || y >= b.height)) cscFail('E_CSC_ROOM', 'translated structure leaves its patch');
        if (x >= 0 && y >= 0 && x < b.width && y < b.height) target[y * b.width + x] = source[channel][i];
      }
    }
    return Object.freeze({ ...entry, fragment: shifted });
  });
  return { patches: out, placement: Object.freeze({ contractSha256: sha(contract), offsets, audits, corridorSearches: Object.freeze(searches), searchVisits: visits }) };
}

// Called once, immediately after whole-patch local-source composition and
// before semantic projection/repair. It never repairs a structure: any role
// cell that the local source did not compose rejects the whole Stage.
export function produceCSCStructures(f, { descriptor, runtime, placement, ownerByCell, collisionOwnership, formalLandMask, semanticOwnershipMask, protectedRouteMask, canonicalBounds, appendFloorBinding, appendWallBinding = null }) {
  if (f.bounds.width * f.bounds.height > CSC_LIMITS.mapCells) cscFail('E_CSC_ROOM', 'map exceeds the CSC cell budget');
  if (!placement || placement.contractSha256 !== sha(descriptor.bindings.structuralContract)) cscFail('E_CSC_ROOM', 'structure placement record is missing');
  const validated = new Map(validateCSCRuntimeContract(descriptor, runtime).map(row => [row.structure.id, row]));
  const rows = cscLayouts(descriptor.bindings.structuralContract, descriptor.bindings.localSources, placement.offsets)
    .map(row => ({ ...row, definitionSha256: validated.get(row.structure.id).definitionSha256, pscIdentity: validated.get(row.structure.id).pscIdentity ?? null }));
  const claims = new Map(), roleCells = new Set();
  const claim = (p, owner, structureId, role) => {
    const i = cellIndex(f, p);
    if (i < 0) cscFail(role.startsWith('corridor') ? 'E_CSC_CORRIDOR' : role === 'wall' || role === 'interior' ? 'E_CSC_ROOM' : 'E_CSC_DOOR', `${structureId} ${role} cell leaves the Gameplay window`);
    if (claims.has(i)) cscFail('E_FINAL_OWNER', `${structureId} ${role} overlaps ${claims.get(i).structureId}`);
    claims.set(i, Object.freeze({ index: i, x: p.x, y: p.y, owner, structureId, role }));
    return i;
  };
  let pscMaterialWrites = 0, pscApproachCarved = 0;
  for (const { structure, patch, layout } of rows) {
    const owner = localOwner(patch.id), wrong = (i, wantFloor) => ownerByCell[i] !== patch.id || (wantFloor ? !passable(f, i) : !isWall(f, i));
    const by = isPSC(structure) ? 'materialized stamp' : 'Generator';
    for (const p of layout.interior) if (wrong(claim(p, owner, structure.id, 'interior'), true)) cscFail('E_CSC_ROOM', `room ${layout.roomId} interior at ${p.x},${p.y} was not composed by its ${by}`);
    for (const p of layout.walls) if (wrong(claim(p, owner, structure.id, 'wall'), false)) cscFail('E_CSC_ROOM', `room ${layout.roomId} wall at ${p.x},${p.y} was not composed by its ${by}`);
    if (!isPSC(structure)) {
      for (const door of layout.doors) for (const role of ['threshold', 'approach']) for (const p of door[role]) {
        if (wrong(claim(p, owner, structure.id, `door-${role}`), true)) cscFail('E_CSC_DOOR', `door ${door.id} ${role} at ${p.x},${p.y} was not composed by its Generator`);
      }
      continue;
    }
    // MEX-11.7 PSC: thresholds are stamp cells; every other typed entrance is
    // claimed too. The declared door's outside approach lies on the skipped
    // patch ring, so this producer claims (and, on legal land, opens) it.
    for (const door of layout.doors) for (const p of door.threshold) if (wrong(claim(p, owner, structure.id, 'door-threshold'), true)) cscFail('E_CSC_DOOR', `door ${door.id} threshold at ${p.x},${p.y} was not composed by its materialized stamp`);
    for (const entrance of layout.auxiliaryEntrances) if (wrong(claim(entrance.threshold, owner, structure.id, 'entrance'), true)) cscFail('E_CSC_DOOR', `entrance ${entrance.entranceId} at ${entrance.threshold.x},${entrance.threshold.y} was not composed by its materialized stamp`);
    for (const door of layout.doors) for (const p of door.approach) {
      const i = claim(p, pscApproachOwner(door.id), structure.id, 'door-approach');
      if (ownerByCell[i] || !formalLandMask[i] || semanticOwnershipMask[i] || f.objectMap[i] || f.objectCollisionMask[i]) cscFail('E_CSC_DOOR', `door ${door.id} approach at ${p.x},${p.y} is not legal open land`);
      if (!passable(f, i)) { f.floorMask[i] = 1; f.wallMask[i] = 0; f.wallMaterialMap[i] = 0; f.floorMaterialMap[i] = appendFloorBinding(CSC_KINDS[structure.kind].corridor); pscApproachCarved++; }
      collisionOwnership[i] = 1;
    }
    // The kind's material set makes the built facility read as its kind; the
    // stamp itself carries only floor/wall roles.
    const kind = CSC_KINDS[structure.kind];
    for (const p of [...layout.interior, ...layout.doors.flatMap(d => d.threshold), ...layout.auxiliaryEntrances.map(e => e.threshold)]) { f.floorMaterialMap[cellIndex(f, p)] = appendFloorBinding(kind.floor); pscMaterialWrites++; }
    if (appendWallBinding) for (const p of layout.walls) { f.wallMaterialMap[cellIndex(f, p)] = appendWallBinding(kind.wall); pscMaterialWrites++; }
  }
  for (const i of claims.keys()) roleCells.add(i);
  const doors = new Map(rows.flatMap(row => row.layout.doors.map(d => [d.id, { ...d, structureId: row.structure.id, kind: row.structure.kind }])));
  const corridors = [];
  let visits = 0;
  const { width, height } = f.bounds;
  for (const c of [...descriptor.bindings.structuralContract.corridors].sort((a, b) => a.id.localeCompare(b.id))) {
    const from = doors.get(c.fromDoor), to = doors.get(c.toDoor);
    const a = from.approach[Math.floor((from.approach.length - 1) / 2)], b = to.approach[Math.floor((to.approach.length - 1) / 2)];
    const endpoints = new Set([cellIndex(f, a), cellIndex(f, b)]);
    const allowed = i => {
      if (endpoints.has(i)) return true;
      const x = i % width, y = Math.floor(i / width), wx = f.bounds.x + x, wy = f.bounds.y + y;
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1 || wx === canonicalBounds.x || wy === canonicalBounds.y
        || wx === canonicalBounds.x + canonicalBounds.width - 1 || wy === canonicalBounds.y + canonicalBounds.height - 1) return false;
      return formalLandMask[i] && !semanticOwnershipMask[i] && !ownerByCell[i] && !roleCells.has(i) && !claims.has(i)
        && !f.objectMap[i] && !f.objectCollisionMask[i];
    };
    const found = bfsCorridor(f, a, b, allowed, CSC_LIMITS.corridorSearchVisits);
    visits += found.visits;
    if (!found.path || found.path.length - 1 > c.maxLengthCells) {
      cscFail('E_CSC_CORRIDOR', `corridor ${c.id} has no legal path of at most ${c.maxLengthCells} edges (${found.path ? found.path.length - 1 : 'none'})`);
    }
    const binding = CSC_KINDS[from.kind].corridor;
    let carved = 0;
    for (const p of found.path.slice(1, -1)) {
      const i = claim(p, corridorOwner(c.id), `corridor:${c.id}`, 'corridor');
      if (!passable(f, i)) { f.floorMask[i] = 1; f.wallMask[i] = 0; f.wallMaterialMap[i] = 0; f.floorMaterialMap[i] = appendFloorBinding(binding); carved++; }
      collisionOwnership[i] = 1;
    }
    corridors.push(Object.freeze({ id: c.id, fromDoor: c.fromDoor, toDoor: c.toDoor, maxLengthCells: c.maxLengthCells, lengthEdges: found.path.length - 1,
      carvedCells: carved, crossesProtectedRoute: found.path.some(p => protectedRouteMask?.[cellIndex(f, p)]), path: Object.freeze(found.path.map(Object.freeze)) }));
  }
  const ledger = [...claims.values()].sort((l, r) => l.index - r.index);
  return Object.freeze({ schemaVersion: 'mme-csc-producer-v1', contractSha256: sha(descriptor.bindings.structuralContract),
    structures: Object.freeze(rows.map(row => Object.freeze({ structureId: row.structure.id, kind: row.structure.kind, roomId: row.layout.roomId, purpose: row.layout.purpose,
      bindingId: row.patch.id, sourceRef: row.sourceRef, generatorDefinitionSha256: row.definitionSha256, interiorCells: row.layout.interior.length,
      offset: Object.freeze({ ...row.layout.offset }), placementCandidates: placement.audits.get(row.structure.id),
      ...(rows.some(r => isPSC(r.structure)) ? { provenance: expectedProvenance(row.structure, { psc: row.pscIdentity, generatorDefinitionSha256: isPSC(row.structure) ? null : row.definitionSha256 }) } : {}) }))),
    ...(rows.some(r => isPSC(r.structure)) ? { psc: Object.freeze({ materialWrites: pscMaterialWrites, approachCellsCarved: pscApproachCarved }) } : {}),
    offsets: placement.offsets,
    corridors: Object.freeze(corridors), ledger: Object.freeze(ledger), searchVisits: visits });
}

// Door port cells used by the 11.4 typed graph for CSC terminals.
export function cscDoorPorts(layouts) {
  return new Map(layouts.flatMap(row => row.layout.doors.map(d => [d.id, Object.freeze({ doorId: d.id, structureId: row.structure.id,
    cell: d.threshold[Math.floor((d.threshold.length - 1) / 2)], approach: d.approach[Math.floor((d.approach.length - 1) / 2)] })])));
}

// mex112.csc.v1 post-write verifier. Order: identity -> owner ledger -> rooms
// -> doors -> corridors -> reachability. The producer state supplies only the
// selected corridor witness and the ledger; every role is re-derived.
export function verifyCSCStructures({ fragment: f, descriptor, producer, ledger = producer?.ledger, floor, mode, spawn = null }) {
  const contract = descriptor?.bindings?.structuralContract;
  if (!producer || producer.schemaVersion !== 'mme-csc-producer-v1' || !contract || producer.contractSha256 !== sha(contract)) cscFail('E_CSC_ROOM', 'structural producer identity mismatch');
  // MEX-11.7 identity layer first: PSC binding -> pin -> door sidecar ->
  // build receipt, then the production provenance of every structure.
  const psc = authenticatePSCStructures(descriptor), hasPSC = psc.size > 0;
  const rows = cscLayouts(contract, descriptor.bindings.localSources, producer.offsets);
  if (hasPSC) {
    const canonical = new Map(cscLayouts(contract, descriptor.bindings.localSources).map(row => [row.structure.id, row]));
    const claimed = new Map((producer.structures || []).map(row => [row.structureId, row.provenance]));
    if (claimed.size !== rows.length) pscFail('E_PROVENANCE_PL', 'structure provenance receipt is incomplete');
    for (const { structure } of rows) {
      const c = canonical.get(structure.id);
      const want = expectedProvenance(structure, { psc: psc.get(structure.id), generatorDefinitionSha256: isPSC(structure) ? null : cscDefinitionSha256(cscGeneratorDefinition(c.generatorId, c.layout)) });
      if (canonicalMMESerialize(claimed.get(structure.id) ?? null) !== canonicalMMESerialize(want)) {
        pscFail('E_PROVENANCE_PL', `structure ${structure.id} provenance claims ${claimed.get(structure.id)?.executedBy ?? 'nothing'} (${claimed.get(structure.id)?.pipelineId ?? 'no Pipeline'}), but its binding is a ${want.sourceKind} source`);
      }
    }
  }
  const expected = new Map();
  const want = (p, owner, structureId, role) => expected.set(cellIndex(f, p), { owner, structureId, role });
  for (const { structure, patch, layout } of rows) {
    for (const p of layout.interior) want(p, localOwner(patch.id), structure.id, 'interior');
    for (const p of layout.walls) want(p, localOwner(patch.id), structure.id, 'wall');
    if (isPSC(structure)) {
      for (const d of layout.doors) { for (const p of d.threshold) want(p, localOwner(patch.id), structure.id, 'door-threshold'); for (const p of d.approach) want(p, pscApproachOwner(d.id), structure.id, 'door-approach'); }
      for (const e of layout.auxiliaryEntrances) want(e.threshold, localOwner(patch.id), structure.id, 'entrance');
      continue;
    }
    for (const d of layout.doors) for (const role of ['threshold', 'approach']) for (const p of d[role]) want(p, localOwner(patch.id), structure.id, `door-${role}`);
  }
  const corridorById = new Map(producer.corridors.map(c => [c.id, c]));
  for (const c of contract.corridors) {
    const witness = corridorById.get(c.id);
    if (!witness) cscFail('E_CSC_CORRIDOR', `corridor ${c.id} witness is missing`);
    for (const p of witness.path.slice(1, -1)) want(p, corridorOwner(c.id), `corridor:${c.id}`, 'corridor');
  }
  // identity/owner layer: exact claim set, owner and structure identity
  if (!Array.isArray(ledger) || ledger.length !== expected.size) cscFail('E_FINAL_OWNER', 'structural claim ledger is incomplete or has extra claims');
  for (const entry of ledger) {
    const e = expected.get(entry?.index);
    if (!e || entry.owner !== e.owner || entry.role !== e.role) cscFail('E_FINAL_OWNER', `structural claim at ${entry?.x},${entry?.y} has a foreign owner`);
    if (entry.structureId !== e.structureId) cscFail('E_FINAL_OWNER', `structural claim at ${entry.x},${entry.y} names another structure`);
  }
  const rooms = [], doors = [], entrances = [];
  for (const { structure, layout } of rows) {
    const room = contract.rooms.find(r => r.id === layout.roomId), interior = new Set(layout.interior.map(p => cellIndex(f, p)));
    let open = 0;
    for (const i of interior) if (passable(f, i)) open++;
    for (const p of layout.walls) if (!isWall(f, cellIndex(f, p))) cscFail('E_CSC_ROOM', `room ${room.id} wall at ${p.x},${p.y} was opened`);
    // A PSC room's every typed entrance is an opening of its enclosure too.
    const thresholds = new Set([...layout.doors.flatMap(d => d.threshold), ...(layout.auxiliaryEntrances || []).map(e => e.threshold)].map(p => cellIndex(f, p)));
    // Final four-neighbor passable component of the interior; it must stay
    // inside the wall ring (doors are the only openings) and meet the minimum.
    const seed = [...interior].find(i => passable(f, i)), seen = new Set(seed === undefined ? [] : [seed]), stack = seed === undefined ? [] : [seed];
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    while (stack.length) {
      const i = stack.pop(), x = i % f.bounds.width, y = Math.floor(i / f.bounds.width);
      if (!interior.has(i)) cscFail('E_CSC_ROOM', `room ${room.id} interior leaks outside its enclosure`);
      minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
      for (const [dx, dy] of CARDINAL) {
        const nx = x + dx, ny = y + dy, j = ny * f.bounds.width + nx;
        if (nx < 0 || ny < 0 || nx >= f.bounds.width || ny >= f.bounds.height || seen.has(j) || thresholds.has(j) || !passable(f, j)) continue;
        seen.add(j); stack.push(j);
      }
    }
    if (open < room.minimumInteriorCells || seen.size !== open || seen.size < room.minimumInteriorCells || maxX - minX < 3 || maxY - minY < 3) {
      cscFail('E_CSC_ROOM', `room ${room.id} has ${seen.size}/${open} connected final interior cells (minimum ${room.minimumInteriorCells}, 4x4 box)`);
    }
    rooms.push({ roomId: room.id, structureId: structure.id, kind: structure.kind, purpose: room.purpose, interiorCells: seen.size, bbox: { width: maxX - minX + 1, height: maxY - minY + 1 },
      offset: { ...layout.offset }, interior: layout.interior.map(p => ({ x: p.x, y: p.y })) });
    for (const d of layout.doors) {
      const [nx, ny] = CSC_NORMALS[d.normal];
      d.threshold.forEach((t, k) => {
        const a = d.approach[k], inside = d.inside[k];
        if (a.x !== t.x + nx || a.y !== t.y + ny || inside.x !== t.x - nx || inside.y !== t.y - ny || !interior.has(cellIndex(f, inside))) cscFail('E_CSC_DOOR', `door ${d.id} orientation is not outside->threshold->inside`);
        // A radius-0.31 body moving along the cell-centre line stays inside this
        // column, so the three cardinal cells are the complete swept footprint.
        for (const p of [a, t, inside]) if (!passable(f, cellIndex(f, p))) cscFail('E_CSC_DOOR', `door ${d.id} is sealed at ${p.x},${p.y}`);
      });
      doors.push({ doorId: d.id, roomId: room.id, normal: d.normal, widthCells: d.widthCells, threshold: d.threshold, approach: d.approach, inside: d.inside, sweptRadius: 0.31,
        ...(isPSC(structure) ? { entranceId: d.entranceId, source: 'semantic-sidecar' } : {}) });
    }
    for (const e of layout.auxiliaryEntrances || []) {
      // Undeclared PL entrances keep their typed opening: open threshold and
      // inside cell; the exterior state is recorded, not invented.
      for (const p of [e.threshold, e.inside]) if (!passable(f, cellIndex(f, p))) cscFail('E_CSC_DOOR', `entrance ${e.entranceId} of room ${room.id} is sealed at ${p.x},${p.y}`);
      if (!interior.has(cellIndex(f, e.inside))) cscFail('E_CSC_DOOR', `entrance ${e.entranceId} does not open into room ${room.id}`);
      const outside = cellIndex(f, e.approach);
      entrances.push({ entranceId: e.entranceId, roomId: room.id, normal: e.normal, threshold: e.threshold, inside: e.inside, approach: e.approach,
        exterior: outside >= 0 && passable(f, outside) ? 'open' : 'terrain-closed' });
    }
  }
  const ports = cscDoorPorts(rows), corridors = [];
  for (const c of contract.corridors) {
    const witness = corridorById.get(c.id), path = witness.path, from = ports.get(c.fromDoor).approach, to = ports.get(c.toDoor).approach;
    if (path.length - 1 > c.maxLengthCells || path[0].x !== from.x || path[0].y !== from.y || path.at(-1).x !== to.x || path.at(-1).y !== to.y
      || new Set(path.map(keyOf)).size !== path.length) cscFail('E_CSC_CORRIDOR', `corridor ${c.id} witness does not join its door approaches within ${c.maxLengthCells} edges`);
    path.forEach((p, k) => {
      if (!passable(f, cellIndex(f, p)) || (k && Math.abs(p.x - path[k - 1].x) + Math.abs(p.y - path[k - 1].y) !== 1)) cscFail('E_CSC_CORRIDOR', `corridor ${c.id} is blocked or disconnected at ${p.x},${p.y}`);
    });
    corridors.push({ corridorId: c.id, fromDoor: c.fromDoor, toDoor: c.toDoor, lengthEdges: path.length - 1, maxLengthCells: c.maxLengthCells, path: path.map(p => ({ x: p.x, y: p.y })) });
  }
  // Player access: every entrance approach is reachable from the actual spawn.
  if (spawn) {
    const start = cellIndex(f, spawn), seen = new Uint8Array(f.floorMask.length), queue = [start];
    if (!passable(f, start)) cscFail('E_CSC_DOOR', 'player spawn is not passable');
    seen[start] = 1;
    for (let k = 0; k < queue.length; k++) {
      const i = queue[k], x = i % f.bounds.width, y = Math.floor(i / f.bounds.width);
      for (const [dx, dy] of CARDINAL) {
        const nx = x + dx, ny = y + dy, j = ny * f.bounds.width + nx;
        if (nx >= 0 && ny >= 0 && nx < f.bounds.width && ny < f.bounds.height && !seen[j] && passable(f, j)) { seen[j] = 1; queue.push(j); }
      }
    }
    for (const port of ports.values()) if (!seen[cellIndex(f, port.approach)]) cscFail('E_CSC_DOOR', `door ${port.doorId} is unreachable from the player spawn`);
  }
  const readSet = [...expected.keys()].sort((a, b) => a - b).map(i => [i, f.floorMask[i], f.wallMask[i], f.objectCollisionMask[i], f.floorMaterialMap[i], f.wallMaterialMap[i], f.objectMap[i]]);
  const certificate = Object.freeze({ schemaVersion: 'mme-csc-final-certificate-v1', status: 'POSTWRITE_VERIFIED', verifierId: 'mex112.csc.v1',
    contractSha256: producer.contractSha256, floor, mode, rooms: Object.freeze(rooms), doors: Object.freeze(doors), corridors: Object.freeze(corridors),
    ledgerSha256: sha(ledger), roleReadSetSha256: sha(readSet), claimedCells: ledger.length, spawnChecked: Boolean(spawn),
    ...(hasPSC ? { psc: Object.freeze({ schemaVersion: 'mme-psc-final-certificate-v1', structures: Object.freeze([...psc.values()]), entrances: Object.freeze(entrances),
      provenance: Object.freeze(producer.structures.map(row => row.provenance)) }) } : {}) });
  certificates.set(certificate, { fragment: f, readSet, ports, corridors: producer.corridors.map(c => ({ fromDoor: c.fromDoor, toDoor: c.toDoor, path: c.path })), gridHandoff: null });
  return certificate;
}

export function cscStructuralTerminals(certificate, fragment) {
  const parent = certificates.get(certificate);
  if (!parent || parent.fragment !== fragment) cscFail('E_NETWORK_TERMINAL', 'CSC terminal certificate is not bound to this final map');
  return Object.freeze({ ports: parent.ports, corridors: parent.corridors });
}

// Host prepublication: the static collision grid must still equal the
// certified final structure cells (no later writer, no grid drift).
export function verifyCSCGridMaterialization(certificate, fragment, grid) {
  const parent = certificates.get(certificate);
  if (!parent || parent.fragment !== fragment) cscFail('E_CSC_ROOM', 'CSC certificate is not the authentic final-map parent');
  for (const [i, floorValue, wall, object, floorMaterial, wallMaterial, objectId] of parent.readSet) {
    if (fragment.floorMask[i] !== floorValue || fragment.wallMask[i] !== wall || fragment.objectCollisionMask[i] !== object
      || fragment.floorMaterialMap[i] !== floorMaterial || fragment.wallMaterialMap[i] !== wallMaterial || fragment.objectMap[i] !== objectId) cscFail('E_FINAL_OWNER', 'a later writer changed a certified structure cell');
    const x = i % fragment.bounds.width, y = Math.floor(i / fragment.bounds.width);
    const blocked = !(floorValue === 1 && !wall && !object);
    if ((grid[y]?.[x] !== 0) !== blocked) cscFail('E_FINAL_OWNER', 'Host collision grid differs from the certified structure');
  }
  if (parent.gridHandoff && parent.gridHandoff.grid !== grid) cscFail('E_FINAL_OWNER', 'CSC grid identity changed after materialization');
  parent.gridHandoff ??= { grid };
  return Object.freeze({ schemaVersion: 'mme-csc-grid-handoff-v1', status: 'VERIFIED_READER', roleReadSetSha256: certificate.roleReadSetSha256, cells: parent.readSet.length });
}

// Producer-time terminal table for the 11.4 typed graph: door ports and the
// selected corridor witnesses (world coordinates).
export function cscNetworkTerminals(descriptor, producer) {
  const ports = cscDoorPorts(cscLayouts(descriptor.bindings.structuralContract, descriptor.bindings.localSources, producer.offsets));
  return Object.freeze({ ports, corridors: producer.corridors.map(c => ({ fromDoor: c.fromDoor, toDoor: c.toDoor, path: c.path })) });
}

// Cross-field admission (Builder, strict Compiler, Runtime): a typed network
// that names a CSC door must use CSC doors for all its terminals, and every
// edge must follow a declared corridor between those two doors.
export function validateCSCNetworkTerminals(contract, networks) {
  if (!contract || !Array.isArray(networks)) return;
  const doors = new Set(contract.doors.map(d => d.id));
  for (const network of networks) {
    const terminals = network.nodes.map(node => node.terminal);
    if (!terminals.some(t => doors.has(t))) continue;
    if (!terminals.every(t => doors.has(t))) cscFail('E_NETWORK_TERMINAL', `network ${network.id} mixes CSC door and non-door terminals`);
    for (const edge of network.edges) {
      const a = network.nodes.find(n => n.id === edge.from)?.terminal, b = network.nodes.find(n => n.id === edge.to)?.terminal;
      if (!contract.corridors.some(c => (c.fromDoor === a && c.toDoor === b) || (c.fromDoor === b && c.toDoor === a))) cscFail('E_NETWORK_TERMINAL', `network ${network.id} edge ${edge.id} has no declared corridor between ${a} and ${b}`);
    }
  }
}
