// MEX-11.6 bounded-fungal-v2 W05 Producer (signed design: MEX-11.2
// w05-producer.json). Finite data-only geometry shared by the Category Builder
// (six ordinary Generator resources + mme-fungal-assembly-v1 sidecar + lowered
// explicit Composite) and the Gameplay assembly/verifier. The Runtime never
// reads the design file or executes recipe code; it recomputes every role from
// these constants and checks the pinned sidecar. Final W05-F metrics, native
// circulation and the post-write cohort remain owned by 11.9/11.11.
import { combineSeed } from '../mods3/hash.js';
import { createMapFragment } from '../worldgen3/map-fragment.js';
import { canonicalMMESerialize, mmeSha256Hex } from './mme-contract.js';
import { k1FinalMapSHA } from './mme-k1-execution.js';
import { memberRoleGroups } from './mme-composite-consumer-placement.js';

export const FUNGAL_RECIPE_ID = 'bounded-fungal-v2';
export const FUNGAL_PRODUCER_VERSION = 'mme-fungal-producer-v1';
export const FUNGAL_ASSEMBLY_VERSION = 'mme-fungal-assembly-v1';
// MEX-11.6 AMEND-v2 (ADOPTED-DESIGN-CONTRACT-v2 section 3): opt-in successor
// versions. v1 bytes, lowering and Runtime behaviour are unchanged; v2 adds the
// finite mme-fungal-site-selection-v1 declaration and nothing else.
export const FUNGAL_PRODUCER_VERSION_V2 = 'mme-fungal-producer-v2';
export const FUNGAL_ASSEMBLY_VERSION_V2 = 'mme-fungal-assembly-v2';
export const FUNGAL_PRODUCER_VERSION_V3 = 'mme-fungal-producer-v3';
export const FUNGAL_ASSEMBLY_VERSION_V3 = 'mme-fungal-assembly-v3';
export const FUNGAL_PRODUCER_VERSION_V4 = 'mme-fungal-producer-v4';
export const FUNGAL_ASSEMBLY_VERSION_V4 = 'mme-fungal-assembly-v4';
export const FUNGAL_SITE_SELECTION = Object.freeze({
  schemaVersion: 'mme-fungal-site-selection-v1',
  searchDomain: Object.freeze({ xMin: -32, xMax: 16, yMin: -32, yMax: 16 }),
  order: 'manhattan-to-reference-then-y-then-x',
  memberBiomePolicy: 'strict-region-authority-every-member',
  decorationReservation: 'exact-recipe-members-before-projection',
  maxExecutedCandidates: 8
});
const STANDARD = 'yu-standard-tiles:standard-materials';
export const FUNGAL_SPEC = Object.freeze({
  width: 16, height: 16, guard: 1, bodyRect: Object.freeze([4, 4, 11, 11]), compositeOrigin: Object.freeze([8, 9]),
  holeBandsByFloor: Object.freeze({ 1: [[5, 5], [9, 9]], 2: [[5, 8], [9, 7]], 3: [[5, 6], [9, 8]] }), holeSize: Object.freeze([2, 2]),
  perimeter: Object.freeze([24, 56]), maxRectangles: 8281, maxCellVisits: 131072, alternatives: 8, maxGraphNodes: 64,
  tissue: Object.freeze({ asset: 'core:floor-mycelial-web' }), nonfungal: Object.freeze({ materialSet: STANDARD, material: 'surface-forest-floor' }),
  decoration: 'core:decor-small-mushroom', templateRecipeKind: 'mycelium-heart'
});
const FUNGAL_FORMAL_T01_BIOMES = Object.freeze([
  'mega-mega-expansion-t01:t01-burn-scar-badlands', 'mega-mega-expansion-t01:t01-canopy-forest',
  'mega-mega-expansion-t01:t01-lichen-rock-heath', 'mega-mega-expansion-t01:t01-spring-wetland',
  'mega-mega-expansion-t01:t01-wind-prairie'
].sort());
const FUNGAL_V3_ROLE_GROUPS = Object.freeze({
  core: FUNGAL_FORMAL_T01_BIOMES,
  terrainFloor: FUNGAL_FORMAL_T01_BIOMES,
  terrainWall: FUNGAL_FORMAL_T01_BIOMES,
  object: FUNGAL_FORMAL_T01_BIOMES,
  decoration: FUNGAL_FORMAL_T01_BIOMES,
  access: FUNGAL_FORMAL_T01_BIOMES
});
export const FUNGAL_SITE_SELECTION_V2 = Object.freeze({
  schemaVersion: 'mme-fungal-site-selection-v2',
  searchDomain: FUNGAL_SITE_SELECTION.searchDomain,
  order: FUNGAL_SITE_SELECTION.order,
  memberBiomePolicy: Object.freeze({ kind: 'role-allowlist-v1', groups: FUNGAL_V3_ROLE_GROUPS }),
  organismBiomePolicy: Object.freeze({ kind: 'primary-biome-min-share-v1', primaryBiome: 'mega-mega-expansion-t01:t01-canopy-forest',
    allowedBiomes: FUNGAL_FORMAL_T01_BIOMES,
    minimumPrimaryShare: Object.freeze({ numerator: 1, denominator: 2 }) }),
  decorationReservation: FUNGAL_SITE_SELECTION.decorationReservation,
  maxExecutedCandidates: FUNGAL_SITE_SELECTION.maxExecutedCandidates
});
export const FUNGAL_SITE_SELECTION_V3 = Object.freeze({
  schemaVersion: 'mme-fungal-site-selection-v3',
  searchDomain: FUNGAL_SITE_SELECTION.searchDomain,
  order: FUNGAL_SITE_SELECTION.order,
  memberBiomePolicy: Object.freeze({ kind: 'role-allowlist-v1', groups: FUNGAL_V3_ROLE_GROUPS }),
  organismBiomePolicy: Object.freeze({ kind: 'formal-biome-composition-v1', allowedBiomes: FUNGAL_FORMAL_T01_BIOMES }),
  decorationReservation: FUNGAL_SITE_SELECTION.decorationReservation,
  maxExecutedCandidates: FUNGAL_SITE_SELECTION.maxExecutedCandidates
});
const ARMS = Object.freeze({
  west: Object.freeze([[1, 7], [2, 7], [3, 7]]), east: Object.freeze([[12, 7], [13, 7], [14, 7]]),
  north: Object.freeze([[8, 1], [8, 2], [8, 3]]), south: Object.freeze([[8, 12], [8, 13], [8, 14]])
});
const key = (x, y) => `${x},${y}`;
const sha = value => mmeSha256Hex(canonicalMMESerialize(value));
const sortCells = cells => [...cells].map(k => k.split(',').map(Number)).sort((a, b) => a[1] - b[1] || a[0] - b[0]);

export function fungalFail(code, message, details = null) {
  const error = new TypeError(`MME fungal: ${message}`); error.code = code;
  if (details) error.details = details;
  throw error;
}

// MEX-11.9 official full-fixture contract. W05-B remains a scoped Producer
// fixture and does not carry this field. The full W05-F Category input binds
// the already approved 11.2 organism/role/nucleus/verification identities;
// this exact schema prevents the Builder or Compiler from silently dropping
// the 11.9 Consumer obligation.
export const FUNGAL_FINAL_CONTRACT = Object.freeze({
  schemaVersion: 'mme-fungal-contract-v2', producerRef: FUNGAL_RECIPE_ID, organismId: 'selected-colony',
  bodyRole: 'fungal-body', branchRole: 'fungal-arm', gapRole: 'nonfungal-hole', nucleusRecipeId: 'mycelium-heart',
  cycleEvidence: 'mme-fungal-cycle-candidates-v1', verificationProfile: 'mex112-metrics-v1/W05', nativeTraceRequired: true
});

export function validateFungalContract(contract, { producer = null } = {}) {
  if (!contract || typeof contract !== 'object' || Array.isArray(contract)) fungalFail('E_FIELD_TYPE', 'fungalContract must be an object');
  for (const k of Object.keys(contract)) if (!Object.hasOwn(FUNGAL_FINAL_CONTRACT, k)) fungalFail('E_UNKNOWN_FIELD', `fungalContract.${k} is unknown`);
  for (const k of Object.keys(FUNGAL_FINAL_CONTRACT)) if (!Object.hasOwn(contract, k)) fungalFail('E_REQUIRED_FIELD', `fungalContract.${k} is required`);
  if (canonicalMMESerialize(contract) !== canonicalMMESerialize(FUNGAL_FINAL_CONTRACT)) fungalFail('E_CONTRACT', 'fungalContract differs from the adopted MEX-11.2 W05-F contract');
  if (producer && (![FUNGAL_PRODUCER_VERSION_V2, FUNGAL_PRODUCER_VERSION_V3, FUNGAL_PRODUCER_VERSION_V4].includes(producer.schemaVersion) || producer.localProofClass !== 'full-finalmap-native' || producer.recipeId !== contract.producerRef
    || producer.compositeRecipeId !== contract.nucleusRecipeId)) fungalFail('E_CONTRACT', 'fungalContract is not bound to the full fungal Producer and nucleus');
  return Object.freeze(structuredClone(contract));
}

// Signed-design pin: the Builder checks these constants against the exact
// contract bytes the Category pins (contractSha256) before emitting anything.
export function assertFungalDesignContract(contract) {
  const want = {
    algorithmId: FUNGAL_RECIPE_ID, producerGate: '11.6', bounds: { width: 16, height: 16, guard: 1 }, bodyRect: [...FUNGAL_SPEC.bodyRect],
    compositeOrigin: [...FUNGAL_SPEC.compositeOrigin], holeBandsByFloor: FUNGAL_SPEC.holeBandsByFloor, holeSize: [...FUNGAL_SPEC.holeSize],
    nonfungalBinding: FUNGAL_SPEC.nonfungal, tissueBinding: FUNGAL_SPEC.tissue, spatialDecorationBinding: { asset: FUNGAL_SPEC.decoration },
    templateSourceRecipeKind: FUNGAL_SPEC.templateRecipeKind
  };
  const got = { algorithmId: contract?.algorithmId, producerGate: contract?.producerGate, bounds: contract?.bounds, bodyRect: contract?.bodyRect,
    compositeOrigin: contract?.compositeOrigin, holeBandsByFloor: contract?.holeBandsByFloor, holeSize: contract?.holeSize,
    nonfungalBinding: contract?.nonfungalBinding, tissueBinding: contract?.tissueBinding, spatialDecorationBinding: contract?.spatialDecorationBinding,
    templateSourceRecipeKind: contract?.templateSource?.recipeKind };
  for (const name of Object.keys(want)) if (canonicalMMESerialize(got[name]) !== canonicalMMESerialize(want[name])) fungalFail('E_FUNGAL_SHAPE', `signed design ${name} differs from the bounded-fungal-v2 implementation`);
}

export const fungalVariant = (rootSeed, floor) => combineSeed(rootSeed >>> 0, floor, FUNGAL_RECIPE_ID) & 1;

// Patch-local role geometry of one Floor/variant.
export function fungalGeometry(floor, variant) {
  if (![1, 2, 3].includes(floor) || ![0, 1].includes(variant)) fungalFail('E_FUNGAL_SHAPE', 'Floor must be 1..3 and variant 0..1');
  const [bx0, by0, bx1, by1] = FUNGAL_SPEC.bodyRect, body = new Set(), holes = new Set(), envelope = new Set();
  for (let y = by0; y <= by1; y++) for (let x = bx0; x <= bx1; x++) { body.add(key(x, y)); envelope.add(key(x, y)); }
  for (const arm of Object.values(ARMS)) for (const [x, y] of arm) envelope.add(key(x, y));
  for (const [hx, hy] of FUNGAL_SPEC.holeBandsByFloor[floor]) for (let dy = 0; dy < FUNGAL_SPEC.holeSize[1]; dy++) for (let dx = 0; dx < FUNGAL_SPEC.holeSize[0]; dx++) holes.add(key(hx + dx, hy + dy));
  const selected = variant ? 'south' : 'north', unselected = variant ? 'north' : 'south';
  const branches = new Map(['west', 'east', selected].map(name => [name, ARMS[name].map(([x, y]) => key(x, y))]));
  const tissue = new Set([...body].filter(k => !holes.has(k)));
  for (const cells of branches.values()) for (const k of cells) tissue.add(k);
  return Object.freeze({ floor, variant, envelope, body, holes, tissue, branches, unselectedArm: ARMS[unselected].map(([x, y]) => key(x, y)), selectedArm: selected });
}

// Deterministic primary circuit (signed cycleCandidatePolicy). Every perimeter
// cell must be planned passable organism tissue; the whole nucleus is strictly
// inside. Rank (perimeter, top, left, bottom, right); <=8 alternatives kept.
export function fungalCycles(geometry, nucleus, blocked = new Set()) {
  const lo = FUNGAL_SPEC.guard, hi = FUNGAL_SPEC.width - 1 - FUNGAL_SPEC.guard, nucleusCells = sortCells(nucleus);
  const nx0 = Math.min(...nucleusCells.map(c => c[0])), nx1 = Math.max(...nucleusCells.map(c => c[0])), ny0 = Math.min(...nucleusCells.map(c => c[1])), ny1 = Math.max(...nucleusCells.map(c => c[1]));
  const candidates = [];
  let rectangles = 0, visits = 0;
  for (let y0 = lo; y0 <= hi; y0++) for (let y1 = y0 + 1; y1 <= hi; y1++) for (let x0 = lo; x0 <= hi; x0++) for (let x1 = x0 + 1; x1 <= hi; x1++) {
    rectangles++;
    const perimeter = 2 * (x1 - x0 + y1 - y0);
    if (perimeter < FUNGAL_SPEC.perimeter[0] || perimeter > FUNGAL_SPEC.perimeter[1] || !(x0 < nx0 && x1 > nx1 && y0 < ny0 && y1 > ny1)) continue;
    const cells = [];
    for (let x = x0; x <= x1; x++) cells.push([x, y0]);
    for (let y = y0 + 1; y <= y1; y++) cells.push([x1, y]);
    for (let x = x1 - 1; x >= x0; x--) cells.push([x, y1]);
    for (let y = y1 - 1; y > y0; y--) cells.push([x0, y]);
    let ok = true;
    for (const [x, y] of cells) { visits++; if (!geometry.tissue.has(key(x, y)) || blocked.has(key(x, y)) || nucleus.has(key(x, y))) { ok = false; break; } }
    if (visits > FUNGAL_SPEC.maxCellVisits) fungalFail('E_FUNGAL_CYCLE', 'cycle candidate budget exhausted (STOP)');
    if (ok) candidates.push({ perimeter, top: y0, left: x0, bottom: y1, right: x1, cells });
  }
  if (rectangles > FUNGAL_SPEC.maxRectangles * 4) fungalFail('E_FUNGAL_CYCLE', 'rectangle enumeration exceeds its bound');
  candidates.sort((a, b) => a.perimeter - b.perimeter || a.top - b.top || a.left - b.left || a.bottom - b.bottom || a.right - b.right);
  if (!candidates.length) fungalFail('E_FUNGAL_CYCLE', `Floor ${geometry.floor} variant ${geometry.variant} has no enclosing walkable circuit`);
  return { primary: candidates[0], alternatives: candidates.slice(1, 1 + FUNGAL_SPEC.alternatives), rectangles, visits };
}

// Serpentine polyline over row runs; connectors only meet lattice points at
// their ends, so the 0.001 band of a scale-8 spline-distance is exact.
function polyline(cells, origin) {
  const rows = new Map();
  for (const [x, y] of cells) rows.set(y, [...(rows.get(y) || []), x]);
  const points = [];
  [...rows.entries()].sort((a, b) => a[0] - b[0]).forEach(([y, xs], index) => {
    const x0 = Math.min(...xs) + origin.x, x1 = Math.max(...xs) + origin.x, wy = y + origin.y;
    if (xs.length !== Math.max(...xs) - Math.min(...xs) + 1) fungalFail('E_FUNGAL_SHAPE', 'polyline row is not one run');
    points.push(...(index % 2 ? [[x1, wy], [x0, wy]] : [[x0, wy], [x1, wy]]));
  });
  if (points.length > 64) fungalFail('E_FUNGAL_SHAPE', 'polyline exceeds 64 points');
  return points;
}

// Ordinary Generation Graph: floor = whole envelope U (76 cells), no walls,
// tissue material on T, explicit non-fungal floor on holes/unselected arm,
// zero decoration with the canonical Region decoration binding in slot 1.
export function fungalGeneratorDefinition(id, geometry, origin, { envelopeOnly = false } = {}) {
  const nodes = [], node = (nid, type, inputs = {}, params = {}) => { nodes.push({ id: nid, type, inputs, params }); return nid; }, ref = r => ({ ref: r });
  const envelope = node('envelope', 'spline-distance', {}, { points: polyline(sortCells(geometry.envelope), origin), scale: 8 });
  const u = node('organism-envelope', 'range', { source: ref(envelope) }, { min: 0, max: 0.001 });
  const empty = node('none', 'difference', { a: ref(u), b: ref(u) });
  let tissue = empty;
  if (!envelopeOnly) {
    const excluded = [];
    for (const [hx, hy] of FUNGAL_SPEC.holeBandsByFloor[geometry.floor]) {
      const cells = []; for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) cells.push([hx + dx, hy + dy]);
      excluded.push(node(`gap-${excluded.length}`, 'spline-distance', {}, { points: polyline(cells, origin), scale: 8 }));
    }
    const arm = sortCells(geometry.unselectedArm);
    excluded.push(node('unselected-arm', 'spline-distance', {}, { points: [[arm[0][0] + origin.x, arm[0][1] + origin.y], [arm.at(-1)[0] + origin.x, arm.at(-1)[1] + origin.y]], scale: 8 }));
    let union = excluded[0];
    for (let i = 1; i < excluded.length; i++) union = node(`nonfungal-${i}`, 'min', { a: ref(union), b: ref(excluded[i]) });
    const nonfungal = node('nonfungal', 'range', { source: ref(union) }, { min: 0, max: 0.001 });
    tissue = node('tissue', 'difference', { a: ref(u), b: ref(nonfungal) });
  }
  if (nodes.length > FUNGAL_SPEC.maxGraphNodes) fungalFail('E_FUNGAL_SHAPE', 'fungal graph exceeds the bounded node budget');
  return {
    id, name: envelopeOnly ? 'W05 bounded fungal envelope' : `W05 bounded fungal F${geometry.floor} v${geometry.variant}`,
    description: envelopeOnly ? 'bounded-fungal-v2 declared source: Floor-independent 76-cell envelope; the assembly executes the pinned Floor/variant Generator.'
      : `bounded-fungal-v2 Floor ${geometry.floor} variant ${geometry.variant}: body, ${geometry.selectedArm}/west/east branches, two Floor gaps.`,
    class: 'region', role: 'preset', roleBasis: 'parameter-specialization', family: 'organic',
    capabilities: ['region'], profile: { regionSafe: true, metaEligible: false }, params: { decoration: FUNGAL_SPEC.decoration },
    graph: { nodes, collision: 'host-derived', outputs: {
      floorMask: { node: u, encoding: 'normalized' }, wallMask: { node: empty, encoding: 'normalized' },
      floorMaterialMap: { node: tissue, encoding: 'index', bindings: { 0: structuredClone(FUNGAL_SPEC.nonfungal), 1: structuredClone(FUNGAL_SPEC.tissue) } },
      decorationMap: { node: empty, encoding: 'index', bindings: { 1: { asset: FUNGAL_SPEC.decoration } } }
    } }
  };
}

const local = (origin, p) => key(FUNGAL_SPEC.compositeOrigin[0] + p.x, FUNGAL_SPEC.compositeOrigin[1] + p.y);
export function fungalNucleus(recipe) {
  return new Set(recipe.terrainEdits.filter(t => t.terrain === 'wall').map(t => local(null, t)));
}

// Signed compositeLowering, one explicit recipe per Floor (its two variants
// share body gaps and primary circuit): keep the six nucleus walls, anchor,
// direction, bounds, approach and dependencies; drop non-nucleus floor edits on
// that Floor's gaps or circuit; move objects/decorations off nucleus, gaps,
// circuit, access, origin and approach into free cells of the 9x9 inner guard.
export function lowerFungalComposite(recipe, plans) {
  if (recipe.kind !== FUNGAL_SPEC.templateRecipeKind) fungalFail('E_FUNGAL_SHAPE', 'source Composite is not the mycelium-heart template');
  const nucleus = fungalNucleus(recipe);
  if (nucleus.size !== 6) fungalFail('E_FUNGAL_NUCLEUS', 'source recipe does not carry the six-cell nucleus');
  const gaps = new Set(plans.flatMap(p => [...p.geometry.holes])), rings = new Set(plans.flatMap(p => p.cycle.primary.cells.map(([x, y]) => key(x, y))));
  const toOffset = k => { const [x, y] = k.split(',').map(Number); return { x: x - FUNGAL_SPEC.compositeOrigin[0], y: y - FUNGAL_SPEC.compositeOrigin[1] }; };
  const access = new Set(recipe.accessCells.map(p => local(null, p)));
  const origin = key(...FUNGAL_SPEC.compositeOrigin), approach = local(null, recipe.approach);
  const forbidden = new Set([...nucleus, ...gaps, ...rings, ...access, origin, approach]);
  const terrainEdits = recipe.terrainEdits.filter(t => t.terrain === 'wall' || !(gaps.has(local(null, t)) || rings.has(local(null, t)))).map(t => structuredClone(t)).sort((a, b) => a.y - b.y || a.x - b.x);
  const occupied = new Set();
  const free = [];
  for (let y = 5; y <= 11; y++) for (let x = 5; x <= 11; x++) if (!forbidden.has(key(x, y))) free.push(key(x, y));
  const place = item => {
    const at = local(null, item);
    let target = !forbidden.has(at) && !occupied.has(at) ? at : free.find(k => !occupied.has(k));
    if (!target) fungalFail('E_FUNGAL_ACCESS', `no free interior cell for Composite member ${item.id}`);
    occupied.add(target);
    return { ...structuredClone(item), ...toOffset(target) };
  };
  const sorted = list => [...list].sort((a, b) => a.y - b.y || a.x - b.x || a.id.localeCompare(b.id));
  const objects = sorted(recipe.objects).map(place), decorations = sorted(recipe.decorations).map(place);
  return { ...normalizedFungalRecipe(recipe), terrainEdits, objects, decorations };
}
// Order-independent view of a Composite recipe (Category input vs compiled).
export function normalizedFungalRecipe(recipe) {
  const value = structuredClone(recipe), byCell = (a, b) => a.y - b.y || a.x - b.x || String(a.id ?? '').localeCompare(String(b.id ?? ''));
  for (const k of ['terrainEdits', 'objects', 'decorations', 'accessCells']) value[k].sort(byCell);
  value.dependencies.sort((a, b) => a.resourceId.localeCompare(b.resourceId));
  return value;
}

// Builder plan for all six physical variants (Floor 1..3 x 2).
export function fungalPlans(recipe) {
  const nucleus = fungalNucleus(recipe), plans = [];
  for (const floor of [1, 2, 3]) for (const variant of [0, 1]) {
    const geometry = fungalGeometry(floor, variant);
    for (const k of nucleus) if (!geometry.body.has(k) || geometry.holes.has(k)) fungalFail('E_FUNGAL_NUCLEUS', `nucleus ${k} is not inside colonized body on Floor ${floor}`);
    plans.push({ floor, variant, geometry, cycle: fungalCycles(geometry, nucleus) });
  }
  return plans;
}

// Planned passability check of one variant against the lowered Composite:
// approach, every access cell and the whole primary circuit share one
// component of the organism envelope (without nucleus walls / blocking objects).
export function assertFungalPlanAccess(plan, lowered) {
  const blocked = new Set([...fungalNucleus(lowered), ...lowered.objects.filter(o => o.binding.collision === 'blocking').map(o => local(null, o))]);
  const open = new Set([...plan.geometry.envelope].filter(k => !blocked.has(k)));
  const start = local(null, lowered.approach), seen = new Set([start]), stack = [start];
  if (!open.has(start)) fungalFail('E_FUNGAL_ACCESS', 'Composite approach is not open organism floor');
  while (stack.length) {
    const [x, y] = stack.pop().split(',').map(Number);
    for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) { const k = key(x + dx, y + dy); if (open.has(k) && !seen.has(k)) { seen.add(k); stack.push(k); } }
  }
  for (const k of [...lowered.accessCells.map(p => local(null, p)), ...plan.cycle.primary.cells.map(([x, y]) => key(x, y))]) {
    if (!seen.has(k)) fungalFail('E_FUNGAL_ACCESS', `Floor ${plan.floor} variant ${plan.variant}: ${k} is not reachable from the approach`);
  }
}

export const fungalGeneratorId = (floor, variant) => `m112-fungal-v2-f${floor}-v${variant}`;
export const fungalAssemblyHash = sha;

// Role table of one variant in world coordinates (patch origin + local).
export function fungalRoleTable(plan, patchOrigin, lowered) {
  const nucleus = fungalNucleus(lowered), ring = new Set(plan.cycle.primary.cells.map(([x, y]) => key(x, y))), rows = [];
  for (const k of sortCells(plan.geometry.envelope).map(([x, y]) => key(x, y))) {
    const [x, y] = k.split(',').map(Number);
    let role = plan.geometry.holes.has(k) ? 'gap' : plan.geometry.unselectedArm.includes(k) ? 'nonfungal-arm'
      : [...plan.geometry.branches.entries()].find(([, cells]) => cells.includes(k))?.[0] ? 'branch' : 'body';
    if (nucleus.has(k)) role = 'nucleus';
    const branch = [...plan.geometry.branches.entries()].find(([, cells]) => cells.includes(k))?.[0] ?? null;
    rows.push({ x: patchOrigin.x + x, y: patchOrigin.y + y, role, branch, circuit: ring.has(k) });
  }
  return rows;
}

// ------------------------------------------------------------- Builder

const RECIPE_FIELDS = ['schemaVersion', 'recipeId', 'sourceBindingId', 'placementRegionId', 'compositeRecipeId', 'contractRef', 'contractSha256', 'localProofClass'];
export function validateFungalProducer(world, { packageId = null } = {}) {
  const p = world.fungalProducer;
  if (!p || typeof p !== 'object' || Array.isArray(p)) fungalFail('E_FIELD_TYPE', 'fungalProducer must be an object');
  const v2 = p.schemaVersion === FUNGAL_PRODUCER_VERSION_V2, v3 = p.schemaVersion === FUNGAL_PRODUCER_VERSION_V3,
    v4 = p.schemaVersion === FUNGAL_PRODUCER_VERSION_V4;
  const movable = v2 || v3 || v4, fields = movable ? [...RECIPE_FIELDS, 'siteSelection'] : RECIPE_FIELDS;
  for (const k of Object.keys(p)) if (!fields.includes(k)) fungalFail('E_UNKNOWN_FIELD', `fungalProducer.${k} is unknown`);
  for (const k of fields) if (!Object.hasOwn(p, k)) fungalFail('E_REQUIRED_FIELD', `fungalProducer.${k} is required`);
  const proofClassValid = p.localProofClass === 'physical-structure-only'
    || (p.localProofClass === 'full-finalmap-native' && movable && world.fungalContract !== undefined);
  if ((p.schemaVersion !== FUNGAL_PRODUCER_VERSION && !movable) || p.recipeId !== FUNGAL_RECIPE_ID || p.contractRef !== 'w05-producer.json' || !proofClassValid
    || !/^[a-f0-9]{64}$/.test(p.contractSha256)) fungalFail('E_CONTRACT', 'fungalProducer must pin the signed bounded-fungal-v2 design contract');
  if (world.fungalContract !== undefined) validateFungalContract(world.fungalContract, { producer: p });
  const patch = world.patches.find(row => row.id === p.sourceBindingId);
  if (!patch || patch.source.type !== 'generator' || !patch.editMask) fungalFail('E_UNBOUND', 'fungalProducer source must be a sparse Generator patch');
  if (packageId && !patch.source.ref.startsWith(`${packageId}:`)) fungalFail('E_UNBOUND', 'fungal source Generator must be category-owned');
  if (patch.bounds.width !== FUNGAL_SPEC.width || patch.bounds.height !== FUNGAL_SPEC.height) fungalFail('E_FUNGAL_SHAPE', 'fungal source patch must be 16x16');
  if (movable) {
    // The patch bounds are the authored reference scope; the declaration is
    // the exact finite selector (no free parameters, no Biome relaxation).
    const siteDefinition = v4 ? FUNGAL_SITE_SELECTION_V3 : v3 ? FUNGAL_SITE_SELECTION_V2 : FUNGAL_SITE_SELECTION;
    if (canonicalMMESerialize(p.siteSelection) !== canonicalMMESerialize(siteDefinition)) fungalFail('E_CONTRACT', `fungalProducer.siteSelection must be the finite ${siteDefinition.schemaVersion} declaration`);
    const d = FUNGAL_SITE_SELECTION.searchDomain, w = world.window;
    if (patch.bounds.x < d.xMin || patch.bounds.x > d.xMax || patch.bounds.y < d.yMin || patch.bounds.y > d.yMax) fungalFail('E_CONTRACT', 'fungal reference scope is outside the declared site domain');
    if (w && (d.xMin < w.x || d.yMin < w.y || d.xMax + FUNGAL_SPEC.width > w.x + w.width || d.yMax + FUNGAL_SPEC.height > w.y + w.height)) fungalFail('E_CONTRACT', 'fungal site domain leaves the world window');
  }
  const envelope = fungalGeometry(1, 0).envelope;
  for (let i = 0; i < 256; i++) {
    const inU = envelope.has(key(i % 16, Math.floor(i / 16)));
    if (patch.editMask.collision[i] !== +inU || patch.editMask.material[i] !== +inU || patch.editMask.object[i] || patch.editMask.decoration[i]) fungalFail('E_EDIT_MASK', 'fungal editMask must be exactly the 76-cell collision/material envelope');
  }
  const region = world.spatialIntent?.regions?.find(r => r.id === p.placementRegionId);
  if (!region || region.consumer.bindingId !== p.sourceBindingId) fungalFail('E_UNBOUND', 'fungal placement Region must be consumed by the source binding');
  const recipe = world.compositeRecipes?.recipes?.find(r => r.recipeId === p.compositeRecipeId);
  if (!recipe || recipe.kind !== FUNGAL_SPEC.templateRecipeKind) fungalFail('E_UNBOUND', 'fungal Composite recipe must be the mycelium-heart template');
  if (recipe.bounds.x !== -4 || recipe.bounds.y !== -5 || recipe.bounds.width !== 9 || recipe.bounds.height !== 9) fungalFail('E_FUNGAL_SHAPE', 'fungal Composite bounds must be the signed 9x9 compound');
  const landmark = world.landmarkPolicyV2?.landmarks?.find(l => l.id === recipe.landmarkId);
  if (!landmark || landmark.constraints.regionId !== p.placementRegionId) fungalFail('E_UNBOUND', 'fungal Composite landmark must use the placement Region');
  if ((v3 || v4) && (region.authority?.kind !== 'biome-v1' || landmark.constraints.biomeRef !== null
    || !p.siteSelection.memberBiomePolicy.groups.core.includes(region.authority.ref))) {
    fungalFail('E_CONTRACT', 'W05-F v3+ requires a strict Biome Region witness and a finite role policy for the geometric core');
  }
  return { patch, recipe, region, landmark };
}

export function fungalBuilderOutputs(world, { packageId, contractBytesSha256, contract }) {
  const { patch, recipe } = validateFungalProducer(world, { packageId });
  const finalContract = world.fungalContract === undefined ? null : validateFungalContract(world.fungalContract, { producer: world.fungalProducer });
  if (contractBytesSha256 !== world.fungalProducer.contractSha256) fungalFail('E_CONTRACT', 'fungal design contract bytes differ from the pinned contractSha256');
  assertFungalDesignContract(contract);
  const origin = { x: patch.bounds.x, y: patch.bounds.y }, plans = fungalPlans(recipe);
  const lowered = {};
  for (const floor of [1, 2, 3]) {
    const recipeForFloor = lowerFungalComposite(recipe, plans.filter(plan => plan.floor === floor));
    for (const plan of plans.filter(row => row.floor === floor)) assertFungalPlanAccess(plan, recipeForFloor);
    lowered[floor] = recipeForFloor;
  }
  const [pack] = patch.source.ref.split(':');
  const source = fungalGeneratorDefinition(patch.source.ref.split(':')[1], fungalGeometry(1, 0), origin, { envelopeOnly: true });
  const generators = [source], variants = [];
  for (const plan of plans) {
    const id = fungalGeneratorId(plan.floor, plan.variant), definition = fungalGeneratorDefinition(id, plan.geometry, origin);
    generators.push(definition);
    const circuit = plan.cycle.primary.cells.map(([x, y]) => ({ x: origin.x + x, y: origin.y + y }));
    variants.push({ floor: plan.floor, variant: plan.variant, generatorRef: `${pack}:${id}`, definitionSha256: sha(definition), selectedArm: plan.geometry.selectedArm,
      circuit: { perimeter: plan.cycle.primary.perimeter, rect: [plan.cycle.primary.left, plan.cycle.primary.top, plan.cycle.primary.right, plan.cycle.primary.bottom],
        cells: circuit, cellsSha256: sha(circuit), alternatives: plan.cycle.alternatives.length, candidateVisits: plan.cycle.visits },
      roleTableSha256: sha(fungalRoleTable(plan, origin, lowered[plan.floor])) });
  }
  // v2: Generators, circuits and role tables stay at the authored reference
  // scope; the Runtime executes them there and translates the authenticated
  // raster to the executed scope (exact translation, as CSC CF-02).
  const v2 = world.fungalProducer.schemaVersion === FUNGAL_PRODUCER_VERSION_V2, v3 = world.fungalProducer.schemaVersion === FUNGAL_PRODUCER_VERSION_V3,
    v4 = world.fungalProducer.schemaVersion === FUNGAL_PRODUCER_VERSION_V4;
  const movable = v2 || v3 || v4, siteDefinition = v4 ? FUNGAL_SITE_SELECTION_V3 : v3 ? FUNGAL_SITE_SELECTION_V2 : FUNGAL_SITE_SELECTION;
  const site = movable ? { siteSelection: { ...structuredClone(siteDefinition), referenceScope: { ...patch.bounds },
    domainSites: (siteDefinition.searchDomain.xMax - siteDefinition.searchDomain.xMin + 1) * (siteDefinition.searchDomain.yMax - siteDefinition.searchDomain.yMin + 1) } } : {};
  const sidecar = {
    schemaVersion: v4 ? FUNGAL_ASSEMBLY_VERSION_V4 : v3 ? FUNGAL_ASSEMBLY_VERSION_V3 : v2 ? FUNGAL_ASSEMBLY_VERSION_V2 : FUNGAL_ASSEMBLY_VERSION, recipeId: FUNGAL_RECIPE_ID, assemblyId: `${world.logicalWorldId}:${FUNGAL_RECIPE_ID}`,
    sourceBindingId: world.fungalProducer.sourceBindingId, placementRegionId: world.fungalProducer.placementRegionId, compositeRecipeId: recipe.recipeId,
    landmarkId: recipe.landmarkId, contractRef: world.fungalProducer.contractRef, contractSha256: world.fungalProducer.contractSha256,
    sourceRef: patch.source.ref, sourceDefinitionSha256: sha(source), patchOrigin: origin, coreOffset: [...FUNGAL_SPEC.compositeOrigin],
    selectionPolicy: 'combineSeed(rootSeed,Floor,bounded-fungal-v2)&1', materialBindings: { tissue: FUNGAL_SPEC.tissue, nonfungal: FUNGAL_SPEC.nonfungal },
    ...(finalContract ? { finalContractSha256: sha(finalContract) } : {}),
    sourceCompositeDeclarationSha256: sha(normalizedFungalRecipe(recipe)),
    compositesByFloor: Object.fromEntries([1, 2, 3].map(floor => [floor, { declarationSha256: sha(lowered[floor]), recipe: lowered[floor] }])),
    variants, ...site
  };
  return { generators, sidecar };
}

// Strict Compiler / Runtime admission: the sidecar must be exactly the
// deterministic lowering of the compiled source bindings (no free fields).
export function expectedFungalAssembly(bindings, logicalWorldId) {
  const sidecar = bindings.fungalAssembly;
  if (!sidecar || ![FUNGAL_ASSEMBLY_VERSION, FUNGAL_ASSEMBLY_VERSION_V2, FUNGAL_ASSEMBLY_VERSION_V3, FUNGAL_ASSEMBLY_VERSION_V4].includes(sidecar.schemaVersion)) fungalFail('E_CONTRACT', 'fungalAssembly sidecar is missing or unversioned');
  const v2 = sidecar.schemaVersion === FUNGAL_ASSEMBLY_VERSION_V2, v3 = sidecar.schemaVersion === FUNGAL_ASSEMBLY_VERSION_V3,
    v4 = sidecar.schemaVersion === FUNGAL_ASSEMBLY_VERSION_V4, movable = v2 || v3 || v4;
  const finalContract = bindings.fungalContract === undefined ? null : validateFungalContract(bindings.fungalContract);
  if (Boolean(sidecar.finalContractSha256) !== Boolean(finalContract)
    || (finalContract && sidecar.finalContractSha256 !== sha(finalContract))) fungalFail('E_CONTRACT', 'fungalContract is missing or differs from its Builder binding');
  const binding = bindings.localSources.find(b => b.bindingId === sidecar.sourceBindingId), recipe = bindings.compositeRecipes?.recipes?.find(r => r.recipeId === sidecar.compositeRecipeId);
  if (!binding || !recipe) fungalFail('E_UNBOUND', 'fungalAssembly source or Composite binding is missing');
  const world = { logicalWorldId, patches: [{ id: binding.bindingId, source: { type: binding.sourceType, ref: binding.sourceRef }, bounds: binding.scope.bounds, editMask: binding.patchPolicy.editMask }],
    spatialIntent: bindings.spatialIntent, compositeRecipes: bindings.compositeRecipes, landmarkPolicyV2: bindings.landmarkPolicy,
    fungalProducer: { schemaVersion: v4 ? FUNGAL_PRODUCER_VERSION_V4 : v3 ? FUNGAL_PRODUCER_VERSION_V3 : v2 ? FUNGAL_PRODUCER_VERSION_V2 : FUNGAL_PRODUCER_VERSION, recipeId: sidecar.recipeId, sourceBindingId: sidecar.sourceBindingId, placementRegionId: sidecar.placementRegionId,
      compositeRecipeId: sidecar.compositeRecipeId, contractRef: sidecar.contractRef, contractSha256: sidecar.contractSha256,
      localProofClass: finalContract ? 'full-finalmap-native' : 'physical-structure-only', ...(movable ? { siteSelection: v4 ? FUNGAL_SITE_SELECTION_V3 : v3 ? FUNGAL_SITE_SELECTION_V2 : FUNGAL_SITE_SELECTION } : {}) },
    ...(finalContract ? { fungalContract: finalContract } : {}) };
  // The design pin was verified by the Builder against the exact bytes; the
  // Runtime re-derives the same lowering from the compiled source fields.
  const expected = fungalBuilderOutputs(world, { packageId: binding.sourceRef.split(':')[0], contractBytesSha256: sidecar.contractSha256, contract: FUNGAL_DESIGN_VIEW });
  if (canonicalMMESerialize(expected.sidecar) !== canonicalMMESerialize(sidecar)) fungalFail('E_CONTRACT', 'fungalAssembly sidecar differs from its deterministic lowering');
  return expected;
}
const FUNGAL_DESIGN_VIEW = Object.freeze({ algorithmId: FUNGAL_RECIPE_ID, producerGate: '11.6', bounds: { width: 16, height: 16, guard: 1 }, bodyRect: [...FUNGAL_SPEC.bodyRect],
  compositeOrigin: [...FUNGAL_SPEC.compositeOrigin], holeBandsByFloor: FUNGAL_SPEC.holeBandsByFloor, holeSize: [...FUNGAL_SPEC.holeSize], nonfungalBinding: FUNGAL_SPEC.nonfungal,
  tissueBinding: FUNGAL_SPEC.tissue, spatialDecorationBinding: { asset: FUNGAL_SPEC.decoration }, templateSource: { recipeKind: FUNGAL_SPEC.templateRecipeKind } });

// ------------------------------------------------------------- Runtime

const assemblies = new WeakMap();
const finalMaps = new WeakMap();
const idx = (f, x, y) => { const lx = x - f.bounds.x, ly = y - f.bounds.y; return lx < 0 || ly < 0 || lx >= f.bounds.width || ly >= f.bounds.height ? -1 : ly * f.bounds.width + lx; };
function generatorMatches(resource, ref, definition) {
  const { id, localId, packId, resourceType, packFeatures, minimumRuntime, definitionHash, ...actual } = resource || {};
  const { id: wantedId, ...wanted } = definition;
  return Boolean(resource) && id === ref && localId === wantedId
    && Object.keys(actual).every(k => Object.hasOwn(wanted, k) || actual[k] === null || actual[k] === undefined)
    && Object.keys(wanted).every(k => canonicalMMESerialize(actual[k]) === canonicalMMESerialize(wanted[k]));
}

// Admission: exact deterministic sidecar and exact Builder Generators.
export function admitFungalAssembly(descriptor, runtime) {
  const expected = expectedFungalAssembly(descriptor.bindings, descriptor.logicalWorldId), sidecar = descriptor.bindings.fungalAssembly;
  const byId = new Map(expected.generators.map(g => [g.id, g]));
  const [pack, sourceId] = sidecar.sourceRef.split(':');
  if (!generatorMatches(runtime.resource('generator', sidecar.sourceRef), sidecar.sourceRef, byId.get(sourceId))) fungalFail('E_FUNGAL_SHAPE', 'declared fungal source Generator is not the Builder envelope');
  for (const v of sidecar.variants) {
    const definition = byId.get(v.generatorRef.split(':')[1]);
    if (!v.generatorRef.startsWith(`${pack}:`) || sha(definition) !== v.definitionSha256 || !generatorMatches(runtime.resource('generator', v.generatorRef), v.generatorRef, definition)) {
      fungalFail('E_FUNGAL_SHAPE', `fungal Generator ${v.generatorRef} is not its pinned lowering`);
    }
  }
  return sidecar;
}

// ------------------------------------------------- site selection (v2 only)

const unique = points => [...new Map(points.map(p => [key(p.x, p.y), p])).values()].sort((a, b) => a.y - b.y || a.x - b.x);
// Deduplicated pinned recipe members (terrain, objects, decorations, access,
// core) of one Floor lowering, as offsets from the Composite core.
export function fungalMemberOffsets(recipe) {
  return unique([...recipe.terrainEdits, ...recipe.objects, ...recipe.decorations, ...recipe.accessCells, { x: 0, y: 0 }].map(p => ({ x: p.x, y: p.y })));
}

function fungalBiomeComposition(values, allowedBiomes) {
  const counts = new Map(allowedBiomes.map(biome => [biome, 0]));
  for (const biome of values) {
    if (!counts.has(biome)) return null;
    counts.set(biome, counts.get(biome) + 1);
  }
  return Object.freeze(allowedBiomes.map(biome => Object.freeze({ biome, cells: counts.get(biome) })));
}

// Finite deterministic origin order of mme-fungal-site-selection-v1: Manhattan
// distance to the authored reference origin, then y, then x. No RNG.
export function fungalSiteOrder(sidecar) {
  const { searchDomain: d, referenceScope: r } = sidecar.siteSelection, out = [];
  for (let y = d.yMin; y <= d.yMax; y++) for (let x = d.xMin; x <= d.xMax; x++) out.push({ x, y });
  return out.sort((a, b) => Math.abs(a.x - r.x) + Math.abs(a.y - r.y) - Math.abs(b.x - r.x) - Math.abs(b.y - r.y) || a.y - b.y || a.x - b.x);
}

// Pure candidate screen on the canonical pre-reservation map (no write, no
// claim). A site is admissible only if its whole 16x16 scope clears map and
// canonical seams and every other local source scope; every envelope cell and
// every pinned Composite member is formal land without K1/K2, protected route
// or object; every member has the exact strict Region/Landmark Biome; and a
// preliminary one-cell Region witness exists outside the 9x9 compound. This is
// NOT the Composite preflight: the real Consumer preflight runs on the real
// map after projection and the sparse writer.
export function screenFungalSites(f, { sidecar, floor, variant = 0, formalLandMask, semanticOwnershipMask, protectedRouteMask, canonicalBounds, otherScopes, biomeOf, regionBiome, landmarkBiome }) {
  const v2 = sidecar?.schemaVersion === FUNGAL_ASSEMBLY_VERSION_V2, v3 = sidecar?.schemaVersion === FUNGAL_ASSEMBLY_VERSION_V3,
    v4 = sidecar?.schemaVersion === FUNGAL_ASSEMBLY_VERSION_V4;
  if (!v2 && !v3 && !v4) fungalFail('E_CONTRACT', 'site screen requires a movable fungal assembly');
  const policy = sidecar.siteSelection.memberBiomePolicy, organismPolicy = v3 || v4 ? sidecar.siteSelection.organismBiomePolicy : null;
  const envelope = sortCells(fungalGeometry(1, 0).envelope), recipe = sidecar.compositesByFloor[floor].recipe, members = fungalMemberOffsets(recipe);
  const [cx, cy] = FUNGAL_SPEC.compositeOrigin, W = FUNGAL_SPEC.width, H = FUNGAL_SPEC.height, b = f.bounds, cb = canonicalBounds;
  const inside = (r, x, y, guard) => x >= r.x + guard && y >= r.y + guard && x < r.x + r.width - guard && y < r.y + r.height - guard;
  const clearReason = i => i < 0 ? 'outside-map' : !formalLandMask[i] ? 'non-land'
    : semanticOwnershipMask[i] ? 'semantic-owner' : protectedRouteMask[i] ? 'materialized-protected-route'
      : f.protectedRouteMask[i] ? 'source-protected-route' : f.objectMap[i] ? 'object' : f.objectCollisionMask[i] ? 'object-collision' : null;
  const clearCell = i => clearReason(i) === null;
  const order = fungalSiteOrder(sidecar), rejections = {}, candidates = [];
  const reject = reason => { rejections[reason] = (rejections[reason] || 0) + 1; };
  const biomeCoverage = { formalLand: Object.create(null), unclaimedLand: Object.create(null) };
  for (let i = 0; i < formalLandMask.length; i++) if (formalLandMask[i]) {
    const biome = biomeOf(i) ?? 'null';
    biomeCoverage.formalLand[biome] = (biomeCoverage.formalLand[biome] || 0) + 1;
    if (clearCell(i)) biomeCoverage.unclaimedLand[biome] = (biomeCoverage.unclaimedLand[biome] || 0) + 1;
  }
  for (const site of order) {
    let organismBiomeEvidence = null, memberBiomeEvidence = null;
    const scope = { x: site.x, y: site.y, width: W, height: H };
    if (![[0, 0], [W - 1, H - 1]].every(([dx, dy]) => inside(b, site.x + dx, site.y + dy, 1) && inside(cb, site.x + dx, site.y + dy, 1))) { reject('scope-outside-map-or-seam'); continue; }
    if (otherScopes.some(o => site.x < o.x + o.width && o.x < site.x + W && site.y < o.y + o.height && o.y < site.y + H)) { reject('scope-overlaps-other-local-source'); continue; }
    const blockedEnvelopeCell = envelope.map(([x, y]) => clearReason(idx(f, site.x + x, site.y + y))).find(Boolean);
    if (blockedEnvelopeCell) { reject(`envelope-${blockedEnvelopeCell}`); continue; }
    const core = { x: site.x + cx, y: site.y + cy };
    const blockedMemberCell = members.map(p => clearReason(idx(f, core.x + p.x, core.y + p.y))).find(Boolean);
    if (blockedMemberCell) { reject(`member-${blockedMemberCell}`); continue; }
    if (v3 || v4) {
      const groups = memberRoleGroups(recipe);
      const mismatch = members.map(p => {
        const biome = biomeOf(idx(f, core.x + p.x, core.y + p.y));
        const roles = groups.get(key(p.x, p.y));
        const role = [...roles].sort().find(group => !policy.groups[group]?.includes(biome));
        return role ? `${role}:${biome ?? 'null'}` : null;
      }).find(Boolean);
      if (mismatch !== undefined) { reject(`member-biome-role-${mismatch}`); continue; }
      const memberRows = members.map(p => Object.freeze({ offset: Object.freeze({ x: p.x, y: p.y }),
        roles: Object.freeze([...groups.get(key(p.x, p.y))].sort()), biome: biomeOf(idx(f, core.x + p.x, core.y + p.y)) }));
      memberBiomeEvidence = Object.freeze({ schemaVersion: 'mme-fungal-member-biome-evidence-v1', rows: Object.freeze(memberRows), rowsSha256: sha(memberRows) });
      const tissue = sortCells(fungalGeometry(floor, variant).tissue);
      const tissueBiomes = tissue.map(([x, y]) => biomeOf(idx(f, site.x + x, site.y + y)));
      const allowedBiomes = new Set(organismPolicy.allowedBiomes);
      if (tissueBiomes.some(biome => !allowedBiomes.has(biome))) { reject('organism-biome-outside-policy'); continue; }
      if (v3) {
        const primaryCount = tissueBiomes.filter(biome => biome === organismPolicy.primaryBiome).length;
        if (primaryCount * organismPolicy.minimumPrimaryShare.denominator < tissueBiomes.length * organismPolicy.minimumPrimaryShare.numerator) { reject('organism-primary-biome-share'); continue; }
        organismBiomeEvidence = Object.freeze({ schemaVersion: organismPolicy.kind, footprint: 'selected-fungal-tissue', tissueCells: tissueBiomes.length,
          primaryBiome: organismPolicy.primaryBiome, primaryBiomeCells: primaryCount, minimumPrimaryShare: organismPolicy.minimumPrimaryShare,
          observedShare: { numerator: primaryCount, denominator: tissueBiomes.length }, allowedBiomes: organismPolicy.allowedBiomes });
      } else {
        const composition = fungalBiomeComposition(tissueBiomes, organismPolicy.allowedBiomes);
        if (!composition) { reject('organism-biome-outside-policy'); continue; }
        organismBiomeEvidence = Object.freeze({ schemaVersion: organismPolicy.kind, footprint: 'selected-fungal-tissue', tissueCells: tissueBiomes.length,
          composition });
      }
    } else {
      const mismatchedBiome = members.map(p => biomeOf(idx(f, core.x + p.x, core.y + p.y))).find(biome => biome !== regionBiome || (landmarkBiome !== null && biome !== landmarkBiome));
      if (mismatchedBiome !== undefined) { reject(`member-biome-${mismatchedBiome ?? 'null'}`); continue; }
    }
    const box = { x: core.x + recipe.bounds.x, y: core.y + recipe.bounds.y, width: recipe.bounds.width, height: recipe.bounds.height };
    let witnesses = 0;
    for (let y = site.y + 1; y < site.y + H - 1; y++) for (let x = site.x + 1; x < site.x + W - 1; x++) {
      const i = idx(f, x, y);
      if (inside(box, x, y, 0) || !clearCell(i) || !f.floorMask[i] || f.wallMask[i] || biomeOf(i) !== regionBiome) continue;
      witnesses++;
    }
    if (!witnesses) { reject('no-preliminary-region-witness'); continue; }
    candidates.push(Object.freeze({ origin: Object.freeze({ ...site }), scope: Object.freeze(scope), coreOrigin: Object.freeze(core), preliminaryWitnessCells: witnesses,
      ...(organismBiomeEvidence ? { organismBiomeEvidence } : {}), ...(memberBiomeEvidence ? { memberBiomeEvidence } : {}) }));
  }
  return Object.freeze({ schemaVersion: v4 ? 'mme-fungal-site-screen-v3' : v3 ? 'mme-fungal-site-screen-v2' : 'mme-fungal-site-screen-v1', order: sidecar.siteSelection.order, domainSites: order.length, orderSha256: sha(order),
    referenceScope: sidecar.siteSelection.referenceScope, memberCells: members.length, rejections: Object.freeze(rejections),
    biomeCoverage: Object.freeze({ formalLand: Object.freeze(biomeCoverage.formalLand), unclaimedLand: Object.freeze(biomeCoverage.unclaimedLand) }), candidates: Object.freeze(candidates) });
}

// Exact pre-projection decoration reservation of the 30 deduplicated pinned
// member cells at the executed core. A projection exclusion only: it confers
// no collision/material/object/decoration authority on anybody.
export function fungalDecorationReservation(f, { selection, sidecar }) {
  const recipe = sidecar.compositesByFloor[selection.floor].recipe, [cx, cy] = FUNGAL_SPEC.compositeOrigin;
  const core = { x: selection.patchBounds.x + cx, y: selection.patchBounds.y + cy }, mask = new Uint8Array(f.floorMask.length);
  const cells = fungalMemberOffsets(recipe).map(p => ({ x: core.x + p.x, y: core.y + p.y }));
  for (const p of cells) { const i = idx(f, p.x, p.y); if (i < 0) fungalFail('E_FUNGAL_PLACEMENT', `reservation cell ${p.x},${p.y} is outside the map`); mask[i] = 1; }
  return Object.freeze({ schemaVersion: 'mme-fungal-decoration-reservation-v1', policy: sidecar.siteSelection.decorationReservation, mask, cells: Object.freeze(cells), cellsSha256: sha(cells),
    grantsAuthority: Object.freeze({ collision: 0, material: 0, object: 0, decoration: 0 }) });
}

// Replace the declared envelope source with the pinned Floor/variant Generator
// execution (actual SourcePatchFragment), after checking its exact raster.
// v2: the raster is executed and authenticated at the authored reference scope,
// then translated exactly to the selected executed scope; the executed binding
// copy carries that scope so every later reader binds it.
export function selectFungalSource(patches, { descriptor, runtime, rootSeed, floor, maxFloor, site = null }) {
  const sidecar = admitFungalAssembly(descriptor, runtime), variant = fungalVariant(rootSeed, floor);
  const v2 = sidecar.schemaVersion === FUNGAL_ASSEMBLY_VERSION_V2, v3 = sidecar.schemaVersion === FUNGAL_ASSEMBLY_VERSION_V3,
    v4 = sidecar.schemaVersion === FUNGAL_ASSEMBLY_VERSION_V4, movable = v2 || v3 || v4;
  if (movable !== Boolean(site)) fungalFail('E_CONTRACT', movable ? 'movable fungal assembly requires a selected site' : 'v1 fungal assembly cannot move its signed patch');
  if (movable) {
    const d = sidecar.siteSelection.searchDomain;
    if (!Number.isSafeInteger(site.x) || !Number.isSafeInteger(site.y) || site.x < d.xMin || site.x > d.xMax || site.y < d.yMin || site.y > d.yMax) fungalFail('E_CONTRACT', 'selected fungal site is outside the declared domain');
  }
  const pinned = sidecar.variants.find(v => v.floor === floor && v.variant === variant);
  if (!pinned) fungalFail('E_FUNGAL_SHAPE', `no pinned fungal Generator for Floor ${floor}`);
  const geometry = fungalGeometry(floor, variant), origin = sidecar.patchOrigin;
  let selection = null;
  const out = patches.map(entry => {
    if (entry.binding.bindingId !== sidecar.sourceBindingId) return entry;
    if (entry.binding.sourceRef !== sidecar.sourceRef) fungalFail('E_UNBOUND', 'fungal source binding differs from its sidecar');
    const b = entry.fragment.bounds;
    const fragment = runtime.generateFragment(pinned.generatorRef, { bounds: b, seed: entry.sourceSeed, worldSeed: entry.sourceSeed, generatorId: pinned.generatorRef, floor, maxFloor: maxFloor ?? 3 });
    for (let i = 0; i < b.width * b.height; i++) {
      const k = key(i % b.width + b.x - origin.x, Math.floor(i / b.width) + b.y - origin.y), inU = geometry.envelope.has(k);
      if (fragment.floorMask[i] !== +inU || fragment.wallMask[i] || fragment.objectMap[i] || fragment.objectCollisionMask[i] || fragment.decorationMap[i]
        || (inU && fragment.floorMaterialMap[i] !== +geometry.tissue.has(k))) fungalFail('E_FUNGAL_SHAPE', `executed fungal Generator differs from its role geometry at ${k}`);
    }
    const [nonfungal, tissue] = fragment.floorBindings;
    if (nonfungal?.materialSet !== FUNGAL_SPEC.nonfungal.materialSet || nonfungal?.material !== FUNGAL_SPEC.nonfungal.material || tissue?.asset !== FUNGAL_SPEC.tissue.asset
      || fragment.decorationBindings?.[1]?.asset !== FUNGAL_SPEC.decoration) fungalFail('E_FUNGAL_SHAPE', 'fungal Generator bindings are not canonical');
    if (!movable) {
      selection = Object.freeze({ assemblyId: sidecar.assemblyId, rootSeed: rootSeed >>> 0, floor, variant, sourceRef: sidecar.sourceRef, generatorRef: pinned.generatorRef,
        definitionSha256: pinned.definitionSha256, sourceSeed: entry.sourceSeed, bindingId: sidecar.sourceBindingId, patchBounds: { ...b },
        circuit: pinned.circuit, selectedArm: pinned.selectedArm, compositeDeclarationSha256: sidecar.compositesByFloor[floor].declarationSha256 });
      return Object.freeze({ ...entry, fragment, fungalSelection: selection });
    }
    const reference = sidecar.siteSelection.referenceScope;
    if (b.x !== reference.x || b.y !== reference.y || b.width !== reference.width || b.height !== reference.height) fungalFail('E_FUNGAL_SHAPE', 'fungal Generator was not executed at its authored reference scope');
    const executed = Object.freeze({ x: site.x, y: site.y, width: b.width, height: b.height }), dx = site.x - b.x, dy = site.y - b.y;
    const cells = pinned.circuit.cells.map(p => ({ x: p.x + dx, y: p.y + dy }));
    selection = Object.freeze({ assemblyId: sidecar.assemblyId, rootSeed: rootSeed >>> 0, floor, variant, sourceRef: sidecar.sourceRef, generatorRef: pinned.generatorRef,
      definitionSha256: pinned.definitionSha256, sourceSeed: entry.sourceSeed,
      sourceSeedDerivation: 'mme-local-source-v1 over the authored reference scope; the executed Generator graph is seed-independent and its raster is authenticated before translation',
      bindingId: sidecar.sourceBindingId, referenceBounds: Object.freeze({ ...b }), patchBounds: executed, siteOffset: Object.freeze({ dx, dy }),
      circuit: Object.freeze({ ...pinned.circuit, cells: Object.freeze(cells), cellsSha256: sha(cells), referenceCellsSha256: pinned.circuit.cellsSha256 }),
      selectedArm: pinned.selectedArm, compositeDeclarationSha256: sidecar.compositesByFloor[floor].declarationSha256, siteScreen: site.screen ?? null });
    const binding = Object.freeze({ ...entry.binding, scope: Object.freeze({ ...entry.binding.scope, bounds: executed }) });
    return Object.freeze({ ...entry, binding, referenceBinding: entry.binding, fragment: createMapFragment(executed, fragment), fungalSelection: selection });
  });
  if (!selection) fungalFail('E_UNBOUND', 'fungal source binding was not executed');
  return { patches: out, selection, sidecar };
}

// Whole-assembly transaction check right after sparse composition: every
// envelope cell carries its exact collision/material write and owner. Any
// skipped required cell rejects the Stage (no partial commit).
export function assertFungalComposition(f, { selection, ownership, ownerByCell, skipped = null }) {
  const geometry = fungalGeometry(selection.floor, selection.variant), o = selection.patchBounds;
  for (const k of geometry.envelope) {
    const [x, y] = k.split(',').map(Number), i = idx(f, o.x + x, o.y + y);
    const want = geometry.tissue.has(k) ? FUNGAL_SPEC.tissue : FUNGAL_SPEC.nonfungal, binding = f.floorBindings[f.floorMaterialMap[i]];
    if (i < 0 || f.floorMask[i] !== 1 || f.wallMask[i] || !ownership.collision[i] || !ownership.material[i] || ownerByCell[i] !== selection.bindingId
      || (want.asset ? binding?.asset !== want.asset : binding?.materialSet !== want.materialSet || binding?.material !== want.material)) {
      fungalFail('E_FUNGAL_PLACEMENT', `required fungal envelope cell ${o.x + x},${o.y + y} was not composed (skipped ${JSON.stringify(skipped)})`, {
        fungalSiteFailure: 'CANDIDATE_LOCAL', skipped
      });
    }
  }
}

// Composite context for the fixed core: lowered recipe of this Floor, exact
// origin, and the full 9x9 compound reserved from the decorative Region.
export function fungalCompositeContext(f, { selection, sidecar, bindings }) {
  const recipe = sidecar.compositesByFloor[selection.floor].recipe, [cx, cy] = FUNGAL_SPEC.compositeOrigin;
  const origin = { x: selection.patchBounds.x + cx, y: selection.patchBounds.y + cy }, originIndex = idx(f, origin.x, origin.y), reserved = new Set();
  for (let y = recipe.bounds.y; y < recipe.bounds.y + recipe.bounds.height; y++) for (let x = recipe.bounds.x; x < recipe.bounds.x + recipe.bounds.width; x++) reserved.add(idx(f, origin.x + x, origin.y + y));
  // v2 only (ADOPTED-DESIGN-CONTRACT-v2 section 3 domain correction): the fixed
  // core is validated against its signed Landmark Biome inside the executed
  // source scope, not against the decorative Region's candidate cells (the
  // compound is reserved from that Region, so the two domains are disjoint).
  const movable = [FUNGAL_ASSEMBLY_VERSION_V2, FUNGAL_ASSEMBLY_VERSION_V3, FUNGAL_ASSEMBLY_VERSION_V4].includes(sidecar.schemaVersion),
    v3 = sidecar.schemaVersion === FUNGAL_ASSEMBLY_VERSION_V3, v4 = sidecar.schemaVersion === FUNGAL_ASSEMBLY_VERSION_V4;
  const coreDomain = movable ? { coreDomain: v3 || v4 ? 'role-biome-in-source-scope-v1' : 'landmark-biome-in-source-scope-v1', scope: { ...selection.patchBounds } } : {};
  const roleBiomes = v3 || v4 ? Object.fromEntries(Object.entries(sidecar.siteSelection.memberBiomePolicy.groups).map(([group, ids]) => [group, new Set(ids)])) : null;
  return { origin, originIndex, reserved, bindings: { ...bindings, compositeRecipes: { ...bindings.compositeRecipes, recipes: [recipe] } },
    fixedComposite: { landmarkId: sidecar.landmarkId, originIndex, ...(roleBiomes ? { roleBiomes } : {}), ...coreDomain } };
}

const bindingMatches = (f, kind, i, want) => {
  const map = kind === 'floor' || kind === 'wall' ? `${kind}MaterialMap` : `${kind}Map`, have = f[`${kind}Bindings`]?.[f[map][i]];
  if (!have || !want) return false;
  if (want.asset ? have.asset !== want.asset : have.materialSet !== want.materialSet || have.material !== want.material) return false;
  return kind !== 'object' || have.collision === want.collision;
};
const generatorOwner = s => `mme-local-source:${s.bindingId}`;
const compositeOwner = (recipe, origin) => `mme-composite:${recipe.recipeId}@${origin.x},${origin.y}`;

// Expected per-cell/per-channel ownership after the Generator -> Composite
// transfer of one assembly; landmark marker owns only its object channel.
function expectedFungalOwners(f, selection, recipe, origin, landmarkId) {
  const geometry = fungalGeometry(selection.floor, selection.variant), o = selection.patchBounds, owners = new Map();
  const set = (i, channel, owner) => owners.set(`${i}:${channel}`, owner);
  for (const k of geometry.envelope) { const [x, y] = k.split(',').map(Number), i = idx(f, o.x + x, o.y + y); set(i, 'collision', generatorOwner(selection)); set(i, 'material', generatorOwner(selection)); }
  const composite = compositeOwner(recipe, origin);
  for (const t of recipe.terrainEdits) { const i = idx(f, origin.x + t.x, origin.y + t.y); set(i, 'collision', composite); set(i, 'material', composite); }
  for (const p of recipe.objects) { const i = idx(f, origin.x + p.x, origin.y + p.y); set(i, 'object', composite); if (p.binding.collision === 'blocking') set(i, 'collision', composite); }
  for (const p of recipe.decorations) set(idx(f, origin.x + p.x, origin.y + p.y), 'decoration', composite);
  set(idx(f, origin.x, origin.y), 'object', `mme-landmark:${landmarkId}`);
  return owners;
}

// Producer-side ledger recorded once the assembly writers committed (sparse
// Generator write, then Composite + landmark marker). Each claim names the
// writer and the structure; the transfer list records Generator -> Composite.
export function recordFungalLedger(f, { selection, sidecar, composite }) {
  const recipe = sidecar.compositesByFloor[selection.floor].recipe, origin = composite.origin;
  if (composite.recipeId !== recipe.recipeId || canonicalMMESerialize(composite.terrainEdits.map(t => [t.x - origin.x, t.y - origin.y, t.terrain]))
    !== canonicalMMESerialize(recipe.terrainEdits.map(t => [t.x, t.y, t.terrain]))) fungalFail('E_W05_BINDING_UNUSED', 'placed Composite is not the pinned Floor lowering');
  const owners = expectedFungalOwners(f, selection, recipe, origin, sidecar.landmarkId), geometry = fungalGeometry(selection.floor, selection.variant), o = selection.patchBounds;
  const roleAt = new Map(), nucleus = new Set([...fungalNucleus(recipe)]);
  for (const k of geometry.envelope) {
    const [x, y] = k.split(',').map(Number), branch = [...geometry.branches.entries()].find(([, cells]) => cells.includes(k))?.[0] ?? null;
    roleAt.set(idx(f, o.x + x, o.y + y), nucleus.has(k) ? 'nucleus' : geometry.holes.has(k) ? 'gap' : geometry.unselectedArm.includes(k) ? 'nonfungal-arm' : branch ? 'branch' : 'body');
  }
  const ledger = [...owners.entries()].map(([slot, owner]) => {
    const [i, channel] = slot.split(':'), index = Number(i);
    return Object.freeze({ index, x: f.bounds.x + index % f.bounds.width, y: f.bounds.y + Math.floor(index / f.bounds.width), channel, owner,
      structureId: selection.assemblyId, role: roleAt.get(index) ?? 'compound' });
  }).sort((a, b) => a.y - b.y || a.x - b.x || a.channel.localeCompare(b.channel));
  const transfers = ledger.filter(e => e.owner.startsWith('mme-composite:') && roleAt.has(e.index) && ['collision', 'material'].includes(e.channel))
    .map(e => Object.freeze({ x: e.x, y: e.y, channel: e.channel, before: generatorOwner(selection), after: e.owner }));
  return Object.freeze({ ledger: Object.freeze(ledger), transfers: Object.freeze(transfers) });
}

function component(cells, f, passable) {
  const pending = [...cells].filter(passable), seen = new Set(pending.slice(0, 1)), stack = pending.slice(0, 1);
  while (stack.length) {
    const i = stack.pop(), x = i % f.bounds.width, y = Math.floor(i / f.bounds.width);
    for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) { const j = (y + dy) * f.bounds.width + x + dx; if (cells.has(j) && !seen.has(j) && passable(j)) { seen.add(j); stack.push(j); } }
  }
  return seen;
}

// MEX-11.6 physical W05 Producer verifier (mex112.csc.v1 owner layer + the
// local physical role checks). Order: identity/pin/owner -> structure IDs ->
// binding consumption -> nucleus -> components/branches/gaps -> circuit ->
// access. This is producer output proof, never the 11.9 W05-F metric PASS.
export function verifyFungalAssembly({ fragment: f, descriptor, selection, ledger, composite, spatialIntegration, spawn = null, biomeOf = null }) {
  const sidecar = descriptor?.bindings?.fungalAssembly;
  if (!sidecar || !selection || selection.assemblyId !== sidecar.assemblyId || selection.variant !== fungalVariant(selection.rootSeed, selection.floor)) fungalFail('E_FUNGAL_STRUCTURE_ID', 'assembly identity/selection mismatch');
  const pinned = sidecar.variants.find(v => v.floor === selection.floor && v.variant === selection.variant);
  // v2: the executed scope must be the declared domain site and the executed
  // circuit the exact translation of the pinned reference circuit.
  const movable = [FUNGAL_ASSEMBLY_VERSION_V2, FUNGAL_ASSEMBLY_VERSION_V3, FUNGAL_ASSEMBLY_VERSION_V4].includes(sidecar.schemaVersion), offset = movable ? selection.siteOffset : { dx: 0, dy: 0 };
  if (movable) {
    const r = sidecar.siteSelection.referenceScope, d = sidecar.siteSelection.searchDomain, b = selection.patchBounds;
    if (!offset || b.x - r.x !== offset.dx || b.y - r.y !== offset.dy || b.width !== r.width || b.height !== r.height
      || b.x < d.xMin || b.x > d.xMax || b.y < d.yMin || b.y > d.yMax) fungalFail('E_FUNGAL_STRUCTURE_ID', 'executed scope is not a declared site of the reference scope');
  }
  const referenceCircuit = selection.circuit.cells.map(p => ({ x: p.x - offset.dx, y: p.y - offset.dy }));
  if (!pinned || pinned.generatorRef !== selection.generatorRef || pinned.definitionSha256 !== selection.definitionSha256 || pinned.circuit.cellsSha256 !== sha(referenceCircuit)
    || (movable && selection.circuit.cellsSha256 !== sha(selection.circuit.cells))) fungalFail('E_FUNGAL_STRUCTURE_ID', 'assembly source pin mismatch');
  const recipe = sidecar.compositesByFloor[selection.floor].recipe, [cx, cy] = FUNGAL_SPEC.compositeOrigin;
  const origin = { x: selection.patchBounds.x + cx, y: selection.patchBounds.y + cy };
  const owners = expectedFungalOwners(f, selection, recipe, origin, sidecar.landmarkId);
  // owner layer: exact claim set and writer identity
  if (!Array.isArray(ledger) || ledger.length !== owners.size) fungalFail('E_FINAL_OWNER', 'assembly ownership ledger is incomplete or has extra claims');
  for (const e of ledger) if (owners.get(`${e?.index}:${e?.channel}`) !== e.owner) fungalFail('E_FINAL_OWNER', `final ${e?.channel} owner of ${e?.x},${e?.y} is not the assembly writer`);
  // structure identity: every claim belongs to this one assembly
  for (const e of ledger) if (e.structureId !== selection.assemblyId) fungalFail('E_FUNGAL_STRUCTURE_ID', `${e.role} cell ${e.x},${e.y} names foreign structure ${e.structureId}`);
  // binding consumption: lowered Composite, landmark marker, Region witness
  if (!composite || composite.origin.x !== origin.x || composite.origin.y !== origin.y) fungalFail('E_W05_BINDING_UNUSED', 'Composite was not consumed at the Producer core');
  for (const t of recipe.terrainEdits) {
    const i = idx(f, origin.x + t.x, origin.y + t.y), wall = t.terrain === 'wall';
    if (f.floorMask[i] !== +!wall || f.wallMask[i] !== +wall || !bindingMatches(f, t.terrain, i, t.binding)) fungalFail('E_W05_BINDING_UNUSED', `Composite terrain member at ${origin.x + t.x},${origin.y + t.y} was not consumed`);
  }
  for (const [list, kind] of [[recipe.objects, 'object'], [recipe.decorations, 'decoration']]) for (const p of list) {
    const i = idx(f, origin.x + p.x, origin.y + p.y);
    if (!bindingMatches(f, kind, i, p.binding) || (kind === 'object' && f.objectCollisionMask[i] !== +(p.binding.collision === 'blocking'))) fungalFail('E_W05_BINDING_UNUSED', `Composite ${kind} ${p.id} was not consumed`);
  }
  const markerIndex = idx(f, origin.x, origin.y), marker = descriptor.bindings.landmarkPolicy.landmarks.find(l => l.id === sidecar.landmarkId);
  if (!bindingMatches(f, 'object', markerIndex, marker.asset.binding)) fungalFail('E_W05_BINDING_UNUSED', 'landmark marker is not at the Producer core');
  const region = spatialIntegration?.regions?.find(r => r.id === sidecar.placementRegionId);
  const inCompound = p => p.x >= origin.x + recipe.bounds.x && p.x < origin.x + recipe.bounds.x + recipe.bounds.width && p.y >= origin.y + recipe.bounds.y && p.y < origin.y + recipe.bounds.y + recipe.bounds.height;
  if (!region?.cells?.length || region.cells.some(p => { const i = idx(f, p.x, p.y); return i < 0 || !bindingMatches(f, 'decoration', i, region.consumer.binding) || inCompound(p); })) {
    fungalFail('E_W05_BINDING_UNUSED', 'decorative Region witness was not consumed outside the compound');
  }
  // nucleus
  const geometry = fungalGeometry(selection.floor, selection.variant), o = selection.patchBounds, at = k => { const [x, y] = k.split(',').map(Number); return idx(f, o.x + x, o.y + y); };
  const nucleus = fungalNucleus(recipe);
  for (const k of nucleus) { const i = at(k); if (!f.wallMask[i] || f.floorMask[i]) fungalFail('E_FUNGAL_NUCLEUS', `nucleus wall ${k} is missing`); }
  // organism components, branches and gaps on final collision/material
  const floor = i => f.floorMask[i] === 1 && !f.wallMask[i];
  const tissue = new Set([...geometry.tissue].filter(k => !nucleus.has(k)).map(at));
  const passableTissue = new Set([...tissue].filter(floor));
  if (component(tissue, f, floor).size !== passableTissue.size) fungalFail('E_FUNGAL_COMPONENT', 'surviving organism tissue is not one connected body');
  // Check branch shape before the general tissue-material sweep. Otherwise a
  // shortened branch is reported as a generic component/material failure and
  // the signed E_FUNGAL_BRANCH invariant becomes unreachable for branch cuts.
  for (const [name, cells] of geometry.branches) for (const k of cells) { const i = at(k); if (!floor(i) || !bindingMatches(f, 'floor', i, FUNGAL_SPEC.tissue)) fungalFail('E_FUNGAL_BRANCH', `branch ${name} is cut at ${k}`); }
  const terrainCells = new Set(recipe.terrainEdits.map(t => idx(f, origin.x + t.x, origin.y + t.y)));
  for (const k of geometry.tissue) { const i = at(k); if (!nucleus.has(k) && !terrainCells.has(i) && !bindingMatches(f, 'floor', i, FUNGAL_SPEC.tissue)) fungalFail('E_FUNGAL_COMPONENT', `tissue role at ${k} lost its tissue material`); }
  for (const k of [...geometry.holes, ...geometry.unselectedArm]) { const i = at(k); if (!floor(i) || bindingMatches(f, 'floor', i, FUNGAL_SPEC.tissue)) fungalFail('E_FUNGAL_GAP', `uncolonized gap ${k} was filled or blocked`); }
  // pinned primary circuit, fixed before later writers
  const circuit = selection.circuit.cells, passable = i => floor(i) && !f.objectCollisionMask[i];
  circuit.forEach((p, n) => {
    const q = circuit[(n + 1) % circuit.length], i = idx(f, p.x, p.y), k = key(p.x - o.x, p.y - o.y);
    if (Math.abs(p.x - q.x) + Math.abs(p.y - q.y) !== 1 || !passable(i) || !geometry.tissue.has(k) || nucleus.has(k)) fungalFail('E_FUNGAL_CYCLE', `primary circuit is broken at ${p.x},${p.y}`);
  });
  if (descriptor.bindings.fungalContract) {
    if (circuit.length < FUNGAL_SPEC.perimeter[0] || circuit.length > FUNGAL_SPEC.perimeter[1]
      || new Set(circuit.map(p => key(p.x, p.y))).size !== circuit.length) fungalFail('E_FUNGAL_CYCLE', 'primary circuit repeats cells or lies outside the signed perimeter');
    const left=Math.min(...circuit.map(p=>p.x)), right=Math.max(...circuit.map(p=>p.x));
    const top=Math.min(...circuit.map(p=>p.y)), bottom=Math.max(...circuit.map(p=>p.y));
    const boundary=new Set();
    for(let x=left;x<=right;x++){boundary.add(key(x,top));boundary.add(key(x,bottom));}
    for(let y=top+1;y<bottom;y++){boundary.add(key(left,y));boundary.add(key(right,y));}
    if (boundary.size!==circuit.length || circuit.some(p=>!boundary.has(key(p.x,p.y)))
      || circuit.length!==2*(right-left+bottom-top)) fungalFail('E_FUNGAL_CYCLE', 'primary circuit is not one complete four-neighbour enclosing boundary');
    for(const k of nucleus){const [x,y]=k.split(',').map(Number);if(!(x>left-o.x&&x<right-o.x&&y>top-o.y&&y<bottom-o.y)) fungalFail('E_FUNGAL_CYCLE','the complete six-cell nucleus is not strictly enclosed by the primary circuit');}
  }
  if (spawn) {
    const seen = new Uint8Array(f.floorMask.length), queue = [idx(f, spawn.x, spawn.y)];
    seen[queue[0]] = 1;
    for (let n = 0; n < queue.length; n++) { const i = queue[n], x = i % f.bounds.width, y = Math.floor(i / f.bounds.width);
      for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) { const nx = x + dx, ny = y + dy, j = ny * f.bounds.width + nx; if (nx >= 0 && ny >= 0 && nx < f.bounds.width && ny < f.bounds.height && !seen[j] && passable(j)) { seen[j] = 1; queue.push(j); } } }
    if (!seen[idx(f, circuit[0].x, circuit[0].y)] || !seen[idx(f, composite.approachCell.x, composite.approachCell.y)]) fungalFail('E_FUNGAL_ACCESS', 'circuit or nucleus approach is unreachable from the player spawn');
  }
  const v3 = sidecar.schemaVersion === FUNGAL_ASSEMBLY_VERSION_V3, v4 = sidecar.schemaVersion === FUNGAL_ASSEMBLY_VERSION_V4;
  if (v3) {
    const selected = selection.siteScreen?.selectedCandidate, site = selection.patchBounds, evidence = selected?.organismBiomeEvidence;
    const expectedMembers = fungalMemberOffsets(recipe), roles = memberRoleGroups(recipe), memberEvidence = selected?.memberBiomeEvidence;
    const policy = sidecar.siteSelection, primary = policy.organismBiomePolicy, allowed = new Set(primary.allowedBiomes);
    if (typeof biomeOf !== 'function' || !region?.cells?.length || region.cells.some(p => biomeOf(idx(f,p.x,p.y)) !== primary.primaryBiome)
      || !selected || selected.origin.x !== site.x || selected.origin.y !== site.y || selected.preliminaryWitnessCells < 1
      || !evidence || evidence.schemaVersion !== primary.kind || evidence.footprint !== 'selected-fungal-tissue'
      || evidence.tissueCells !== geometry.tissue.size || evidence.observedShare?.denominator !== geometry.tissue.size
      || evidence.primaryBiome !== primary.primaryBiome || evidence.minimumPrimaryShare?.numerator !== primary.minimumPrimaryShare.numerator
      || evidence.minimumPrimaryShare?.denominator !== primary.minimumPrimaryShare.denominator
      || evidence.primaryBiomeCells !== evidence.observedShare?.numerator
      || evidence.primaryBiomeCells * primary.minimumPrimaryShare.denominator < geometry.tissue.size * primary.minimumPrimaryShare.numerator
      || typeof biomeOf !== 'function' || !memberEvidence || memberEvidence.schemaVersion !== 'mme-fungal-member-biome-evidence-v1'
      || memberEvidence.rows.length !== expectedMembers.length || memberEvidence.rowsSha256 !== sha(memberEvidence.rows)) {
      fungalFail('E_FUNGAL_BIOME', 'v3 fungal Region, organism-share, or Composite-member Biome evidence is incomplete or invalid');
    }
    for (const [n, p] of expectedMembers.entries()) {
      const row = memberEvidence.rows[n], roleSet = roles.get(key(p.x, p.y));
      // `origin` is already the world-space Composite origin (patch origin +
      // compositeOrigin). Member offsets are relative to that origin, matching
      // the site screen, Composite writer, and FinalMap verifier.
      const memberIndex=idx(f,origin.x+p.x,origin.y+p.y), actualBiome=biomeOf(memberIndex);
      if (row.offset.x !== p.x || row.offset.y !== p.y || canonicalMMESerialize(row.roles) !== canonicalMMESerialize([...roleSet].sort())
        || !row.roles.every(group => policy.memberBiomePolicy.groups[group]?.includes(row.biome))) {
        fungalFail('E_FUNGAL_BIOME', `Composite member Biome evidence violates the compiled role policy at ${p.x},${p.y}`);
      }
      if (actualBiome !== row.biome) fungalFail('E_FUNGAL_BIOME', `Composite member Biome changed at ${p.x},${p.y}: screen=${row.biome}, final=${actualBiome}, index=${f.biomeMap[memberIndex]}`);
    }
    if (!Array.isArray(evidence.allowedBiomes) || !evidence.allowedBiomes.length
      || canonicalMMESerialize(evidence.allowedBiomes) !== canonicalMMESerialize(primary.allowedBiomes)
      || !allowed.has(primary.primaryBiome)) fungalFail('E_FUNGAL_BIOME', 'organism Biome evidence differs from its compiled finite policy');
    const actualTissueBiomes = sortCells(geometry.tissue).map(([x,y]) => biomeOf(idx(f, selection.patchBounds.x + x, selection.patchBounds.y + y)));
    const actualPrimaryCount = actualTissueBiomes.filter(biome => biome === primary.primaryBiome).length;
    if (actualTissueBiomes.some(biome => !allowed.has(biome)) || actualPrimaryCount !== evidence.primaryBiomeCells
      || actualPrimaryCount * primary.minimumPrimaryShare.denominator < actualTissueBiomes.length * primary.minimumPrimaryShare.numerator) {
      fungalFail('E_FUNGAL_BIOME', 'final fungal tissue does not meet its primary-biome share');
    }
  }
  if (v4) {
    const selected = selection.siteScreen?.selectedCandidate, site = selection.patchBounds, evidence = selected?.organismBiomeEvidence;
    const expectedMembers = fungalMemberOffsets(recipe), roles = memberRoleGroups(recipe), memberEvidence = selected?.memberBiomeEvidence;
    const policy = sidecar.siteSelection, organismPolicy = policy.organismBiomePolicy, allowed = new Set(organismPolicy.allowedBiomes);
    const regionPolicy = descriptor.bindings.spatialIntent.regions.find(row => row.id === sidecar.placementRegionId);
    const regionBiome = regionPolicy?.authority?.ref;
    if (typeof biomeOf !== 'function' || !regionBiome || !allowed.has(regionBiome) || !region?.cells?.length
      || region.cells.some(p => biomeOf(idx(f,p.x,p.y)) !== regionBiome)
      || !selected || selected.origin.x !== site.x || selected.origin.y !== site.y || selected.preliminaryWitnessCells < 1
      || !evidence || evidence.schemaVersion !== organismPolicy.kind || evidence.footprint !== 'selected-fungal-tissue'
      || evidence.tissueCells !== geometry.tissue.size
      || !Array.isArray(evidence.composition) || !Array.isArray(memberEvidence?.rows)
      || memberEvidence.schemaVersion !== 'mme-fungal-member-biome-evidence-v1'
      || memberEvidence.rows.length !== expectedMembers.length || memberEvidence.rowsSha256 !== sha(memberEvidence.rows)) {
      fungalFail('E_FUNGAL_BIOME', 'v4 fungal Region, composition, or Composite-member Biome evidence is incomplete or invalid');
    }
    for (const [n, p] of expectedMembers.entries()) {
      const row = memberEvidence.rows[n], roleSet = roles.get(key(p.x, p.y));
      const memberIndex = idx(f, origin.x + p.x, origin.y + p.y), actualBiome = biomeOf(memberIndex);
      if (row.offset.x !== p.x || row.offset.y !== p.y || canonicalMMESerialize(row.roles) !== canonicalMMESerialize([...roleSet].sort())
        || !allowed.has(row.biome) || !row.roles.every(group => policy.memberBiomePolicy.groups[group]?.includes(row.biome))) {
        fungalFail('E_FUNGAL_BIOME', `Composite member Biome evidence violates the compiled role policy at ${p.x},${p.y}`);
      }
      if (actualBiome !== row.biome) fungalFail('E_FUNGAL_BIOME', `Composite member Biome changed at ${p.x},${p.y}: screen=${row.biome}, final=${actualBiome}, index=${f.biomeMap[memberIndex]}`);
    }
    const actualTissueBiomes = sortCells(geometry.tissue).map(([x,y]) => biomeOf(idx(f, selection.patchBounds.x + x, selection.patchBounds.y + y)));
    const actualComposition = fungalBiomeComposition(actualTissueBiomes, organismPolicy.allowedBiomes);
    if (!actualComposition || actualComposition.length !== evidence.composition.length
      || canonicalMMESerialize(actualComposition) !== canonicalMMESerialize(evidence.composition)) {
      fungalFail('E_FUNGAL_BIOME', 'final fungal tissue Biome composition differs from its formal-category screen');
    }
  }
  const biomeReadSet = v3 || v4;
  const readSet = [...new Set(ledger.map(e => e.index))].sort((a, b) => a - b).map(i => [i, f.floorMask[i], f.wallMask[i], f.objectCollisionMask[i], f.floorMaterialMap[i], f.wallMaterialMap[i], f.objectMap[i], f.decorationMap[i], ...(biomeReadSet ? [f.biomeMap[i]] : [])]);
  const receipt = Object.freeze({ schemaVersion: v4 ? 'mme-fungal-assembly-receipt-v3' : v3 ? 'mme-fungal-assembly-receipt-v2' : 'mme-fungal-assembly-receipt-v1', status: 'PRODUCER_POSTWRITE_VERIFIED', verifierId: v4 ? 'mex112.csc.v1+mme-fungal-producer-v3' : v3 ? 'mex112.csc.v1+mme-fungal-producer-v2' : 'mex112.csc.v1+mme-fungal-producer-v1',
    assemblyId: selection.assemblyId, rootSeed: selection.rootSeed, floor: selection.floor, variant: selection.variant, selectedArm: selection.selectedArm,
    sourceRef: selection.sourceRef, generatorRef: selection.generatorRef, definitionSha256: selection.definitionSha256, sourceSeed: selection.sourceSeed,
    patchBounds: selection.patchBounds, coreOrigin: origin,
    ...(movable ? { siteSelection: Object.freeze({ schemaVersion: sidecar.siteSelection.schemaVersion, referenceScope: selection.referenceBounds, executedScope: selection.patchBounds,
      siteOffset: selection.siteOffset, sourceSeedDerivation: selection.sourceSeedDerivation, screen: selection.siteScreen }) } : {}), compositeInstanceId: compositeOwner(recipe, origin), compositeDeclarationSha256: sha(recipe),
    circuit: Object.freeze({ cells: circuit, cellsSha256: selection.circuit.cellsSha256, perimeter: selection.circuit.perimeter }),
    roles: Object.freeze({ envelope: geometry.envelope.size, tissue: geometry.tissue.size, gaps: geometry.holes.size, nucleus: nucleus.size, branches: [...geometry.branches.keys()] }),
    ledgerSha256: sha(ledger), claims: ledger.length, readSetSha256: sha(readSet), regionWitness: region.cells, spawnChecked: Boolean(spawn),
    w05F: 'NOT_DUE_11.9', nativeCirculation: 'NOT_DUE_11.9' });
  assemblies.set(receipt, { fragment: f, readSet });
  return receipt;
}

export function verifyFungalGridMaterialization(receipt, fragment, grid) {
  const parent = assemblies.get(receipt);
  if (!parent || parent.fragment !== fragment) fungalFail('E_FINAL_OWNER', 'fungal receipt is not the authentic final-map parent');
  for (const [i, floorValue, wall, object, floorMaterial, wallMaterial, objectId, decoration, biomeMap] of parent.readSet) {
    if (fragment.floorMask[i] !== floorValue || fragment.wallMask[i] !== wall || fragment.objectCollisionMask[i] !== object || fragment.floorMaterialMap[i] !== floorMaterial
      || fragment.wallMaterialMap[i] !== wallMaterial || fragment.objectMap[i] !== objectId || fragment.decorationMap[i] !== decoration
      || (biomeMap !== undefined && fragment.biomeMap?.[i] !== biomeMap)) fungalFail('E_FINAL_OWNER', 'a later writer changed a certified assembly cell');
    const x = i % fragment.bounds.width, y = Math.floor(i / fragment.bounds.width);
    if ((grid[y]?.[x] !== 0) !== !(floorValue === 1 && !wall && !object)) fungalFail('E_FINAL_OWNER', 'Host collision grid differs from the certified assembly');
  }
  return Object.freeze({ schemaVersion: 'mme-fungal-grid-handoff-v1', status: 'VERIFIED_READER', readSetSha256: receipt.readSetSha256, cells: parent.readSet.length });
}

// Final W05-F consumer. Runs after the ordered Writer receipt has sealed the
// actual last write to the fungal scope; the earlier Producer receipt alone is
// deliberately insufficient for this status.
export function verifyW05FinalMap({ fragment, descriptor, selection, producerReceipt, writerReceipt, writerVerification,
  compiledDescriptorSha256 = null, stageDescriptorSha256 = descriptor?.provenance?.compiledDescriptorSha256 ?? null, mode = null, biomeOf = null }) {
  const contract=descriptor?.bindings?.fungalContract, producerParent=assemblies.get(producerReceipt);
  if (!contract || !producerParent || producerParent.fragment!==fragment || producerReceipt?.status!=='PRODUCER_POSTWRITE_VERIFIED'
    || producerReceipt.assemblyId!==selection?.assemblyId || ![FUNGAL_ASSEMBLY_VERSION_V2, FUNGAL_ASSEMBLY_VERSION_V3, FUNGAL_ASSEMBLY_VERSION_V4].includes(descriptor.bindings.fungalAssembly?.schemaVersion)
    || writerVerification?.schemaVersion!=='mme-writer-execution-verification-v1' || writerVerification.status!=='WRITER_EXECUTION_VERIFIED'
    || !/^[a-f0-9]{64}$/.test(writerVerification.receiptSha256||'') || !writerReceipt || sha(writerReceipt)!==writerVerification.receiptSha256) {
    fungalFail('E_FINAL_OWNER','W05-F requires the authentic Producer map and a passing sealed last-writer receipt');
  }
  validateFungalContract(contract);
  const sidecar=descriptor.bindings.fungalAssembly, geometry=fungalGeometry(selection.floor,selection.variant),
    v3=sidecar.schemaVersion===FUNGAL_ASSEMBLY_VERSION_V3, v4=sidecar.schemaVersion===FUNGAL_ASSEMBLY_VERSION_V4;
  const readSet=producerParent.readSet;
  for(const [i,floor,wall,object,floorMaterial,wallMaterial,objectId,decoration,biomeMap] of readSet) {
    if(fragment.floorMask[i]!==floor||fragment.wallMask[i]!==wall||fragment.objectCollisionMask[i]!==object
      ||fragment.floorMaterialMap[i]!==floorMaterial||fragment.wallMaterialMap[i]!==wallMaterial
      ||fragment.objectMap[i]!==objectId||fragment.decorationMap[i]!==decoration
      ||(biomeMap!==undefined&&fragment.biomeMap?.[i]!==biomeMap)) fungalFail('E_FINAL_OWNER','sealed W05-F Producer cells changed after final verification');
  }
  if(v3) {
    const chosen=selection.siteScreen?.selectedCandidate, policy=sidecar.siteSelection, primary=policy.organismBiomePolicy;
    const recipe=sidecar.compositesByFloor[selection.floor].recipe, roleGroups=memberRoleGroups(recipe);
    const memberRows=chosen?.memberBiomeEvidence?.rows, members=fungalMemberOffsets(recipe), allowed=new Set(primary.allowedBiomes);
    if(typeof biomeOf!=='function'||!chosen||chosen.origin.x!==selection.patchBounds.x||chosen.origin.y!==selection.patchBounds.y
      ||memberRows?.length!==members.length||chosen.memberBiomeEvidence.rowsSha256!==sha(memberRows)) fungalFail('E_FUNGAL_BIOME','final map lacks the authentic v3 Biome screen record');
    for(const [n,p] of members.entries()) {
      const row=memberRows[n], world={x:selection.patchBounds.x+FUNGAL_SPEC.compositeOrigin[0]+p.x,y:selection.patchBounds.y+FUNGAL_SPEC.compositeOrigin[1]+p.y};
      if(row.offset.x!==p.x||row.offset.y!==p.y||canonicalMMESerialize(row.roles)!==canonicalMMESerialize([...roleGroups.get(key(p.x,p.y))].sort())
        ||!row.roles.every(group=>policy.memberBiomePolicy.groups[group]?.includes(row.biome))||biomeOf(idx(fragment,world.x,world.y))!==row.biome) fungalFail('E_FUNGAL_BIOME','sealed FinalMap violates a Composite role Biome');
    }
    const tissue=sortCells(geometry.tissue).map(([x,y])=>biomeOf(idx(fragment,selection.patchBounds.x+x,selection.patchBounds.y+y)));
    const forestCells=tissue.filter(biome=>biome===primary.primaryBiome).length, evidence=chosen.organismBiomeEvidence;
    if(tissue.length!==geometry.tissue.size||tissue.some(biome=>!allowed.has(biome))||forestCells!==evidence?.primaryBiomeCells
      ||forestCells*primary.minimumPrimaryShare.denominator<tissue.length*primary.minimumPrimaryShare.numerator) fungalFail('E_FUNGAL_BIOME','sealed FinalMap tissue does not meet its Canopy Forest share');
  }
  if(v4) {
    const chosen=selection.siteScreen?.selectedCandidate, policy=sidecar.siteSelection, organismPolicy=policy.organismBiomePolicy;
    const recipe=sidecar.compositesByFloor[selection.floor].recipe, roleGroups=memberRoleGroups(recipe);
    const memberRows=chosen?.memberBiomeEvidence?.rows, members=fungalMemberOffsets(recipe), allowed=new Set(organismPolicy.allowedBiomes);
    if(typeof biomeOf!=='function'||!chosen||chosen.origin.x!==selection.patchBounds.x||chosen.origin.y!==selection.patchBounds.y
      ||memberRows?.length!==members.length||chosen.memberBiomeEvidence.rowsSha256!==sha(memberRows)) fungalFail('E_FUNGAL_BIOME','final map lacks the authentic v4 Biome screen record');
    for(const [n,p] of members.entries()) {
      const row=memberRows[n], world={x:selection.patchBounds.x+FUNGAL_SPEC.compositeOrigin[0]+p.x,y:selection.patchBounds.y+FUNGAL_SPEC.compositeOrigin[1]+p.y};
      if(row.offset.x!==p.x||row.offset.y!==p.y||canonicalMMESerialize(row.roles)!==canonicalMMESerialize([...roleGroups.get(key(p.x,p.y))].sort())
        ||!allowed.has(row.biome)||!row.roles.every(group=>policy.memberBiomePolicy.groups[group]?.includes(row.biome))
        ||biomeOf(idx(fragment,world.x,world.y))!==row.biome) fungalFail('E_FUNGAL_BIOME','sealed FinalMap violates a Composite role Biome');
    }
    const tissue=sortCells(geometry.tissue).map(([x,y])=>biomeOf(idx(fragment,selection.patchBounds.x+x,selection.patchBounds.y+y)));
    const composition=fungalBiomeComposition(tissue,organismPolicy.allowedBiomes), evidence=chosen.organismBiomeEvidence;
    if(tissue.length!==geometry.tissue.size||!composition||evidence?.schemaVersion!==organismPolicy.kind
      ||evidence.footprint!=='selected-fungal-tissue'||evidence.tissueCells!==geometry.tissue.size
      ||canonicalMMESerialize(composition)!==canonicalMMESerialize(evidence.composition)) fungalFail('E_FUNGAL_BIOME','sealed FinalMap tissue composition differs from the formal-category screen');
  }
  const circuit=selection.circuit.cells, nucleus=fungalNucleus(sidecar.compositesByFloor[selection.floor].recipe);
  const mapSha256=k1FinalMapSHA(fragment);
  const compiledDescriptorIdentity=compiledDescriptorSha256 ?? descriptor?.provenance?.compiledDescriptorSha256;
  if(!/^[a-f0-9]{64}$/.test(compiledDescriptorIdentity||'')||!/^[a-f0-9]{64}$/.test(stageDescriptorSha256||'')
    ||!['exploration','combat'].includes(mode)) fungalFail('E_FINAL_OWNER','W05-F compiled package, Stage descriptor or Gameplay mode identity is missing');
  const receipt=Object.freeze({schemaVersion:v4?'mme-w05-final-map-receipt-v3':v3?'mme-w05-final-map-receipt-v2':'mme-w05-final-map-receipt-v1',status:'W05_F_FINAL_MAP_VERIFIED',
    verifierId:'mex119.w05-finalmap.v1',assemblyId:selection.assemblyId,rootSeed:selection.rootSeed,floor:selection.floor,variant:selection.variant,
    compiledDescriptorSha256:compiledDescriptorIdentity,stageDescriptorSha256,mode,
    sourceRef:selection.sourceRef,generatorRef:selection.generatorRef,definitionSha256:selection.definitionSha256,sourceSeed:selection.sourceSeed,
    patchBounds:Object.freeze({...selection.patchBounds}),producerReceiptSha256:sha(producerReceipt),writerReceiptSha256:writerVerification.receiptSha256,
    finalMapSha256:mapSha256,readSetSha256:sha(readSet),readSetCells:readSet.length,
    contractSha256:sha(validateFungalContract(contract)),organism:{fourNeighborConnected:true,tissueCells:geometry.tissue.size,branches:geometry.branches.size,
      gaps:geometry.holes.size+geometry.unselectedArm.length,foreignStructureCells:0},
    nucleus:{recipeId:contract.nucleusRecipeId,cells:nucleus.size,strictlyEnclosed:true,spawnReachableApproach:producerReceipt.spawnChecked},
    cycle:{algorithm:contract.cycleEvidence,cells:circuit.length,perimeter:selection.circuit.perimeter,cellsSha256:selection.circuit.cellsSha256,
      passable:true,fourNeighborClosed:true,enclosesFullNucleus:true},
    ...(v3||v4?{siteSelection:producerReceipt.siteSelection}:{}),
    finalWriterSha256:writerVerification.receiptSha256});
  finalMaps.set(receipt,{fragment,producerReceipt,selection,writerVerification,readSet,mapSha256});
  return receipt;
}

export function assertW05FinalMapParent(receipt, fragment, selection) {
  const parent=finalMaps.get(receipt);
  if(!parent||parent.fragment!==fragment||parent.selection.assemblyId!==selection?.assemblyId||parent.selection.rootSeed!==selection?.rootSeed
    ||parent.selection.floor!==selection?.floor||k1FinalMapSHA(fragment)!==parent.mapSha256) fungalFail('E_FINAL_OWNER','W05-F final-map receipt has no authentic unchanged source parent');
  return parent;
}

// Create the only semantic-role reader admitted for the signed W05 adjacent-
// Floor predicate. Both source maps must be authentic post-writer W05-F
// parents from the same seed, mode and compiled descriptor. It recognizes the
// exact fungal tissue binding versus the exact approved nonfungal ground only
// inside the union of their 76-cell source envelopes. Other material, palette,
// decoration, FX or ID changes outside that physical source footprint count 0.
export function createW05AdjacentSemanticRoleReader(previous, next) {
  const fragmentOf = map => map?.worldMap?.fragment ?? map?.world?.fragment ?? map?.fragment ?? null;
  const previousFragment=fragmentOf(previous), nextFragment=fragmentOf(next);
  const previousReceipt=previous?.mmeW05FinalMap, nextReceipt=next?.mmeW05FinalMap;
  const previousSelection=previous?.mmeFungalSelection, nextSelection=next?.mmeFungalSelection;
  const previousGoal=previous?.mmeGoalIntegration, nextGoal=next?.mmeGoalIntegration;
  if(!previousFragment||!nextFragment||!previousGoal||!nextGoal
    ||previousReceipt?.status!=='W05_F_FINAL_MAP_VERIFIED'||nextReceipt?.status!=='W05_F_FINAL_MAP_VERIFIED'
    ||previousGoal.status!=='POSTWRITE_VERIFIED'||nextGoal.status!=='POSTWRITE_VERIFIED') fungalFail('E_FINAL_OWNER','W05 adjacent comparison requires two authentic W05-F FinalMap and goal parents');
  assertW05FinalMapParent(previousReceipt,previousFragment,previousSelection);
  assertW05FinalMapParent(nextReceipt,nextFragment,nextSelection);
  if(previousReceipt.rootSeed!==nextReceipt.rootSeed||previousGoal.seed!==nextGoal.seed
    ||previousReceipt.rootSeed!==previousGoal.seed||nextReceipt.rootSeed!==nextGoal.seed
    ||previousReceipt.floor+1!==nextReceipt.floor||previousGoal.floor+1!==nextGoal.floor
    ||previousReceipt.mode!==nextReceipt.mode||previousGoal.mode!==previousReceipt.mode||nextGoal.mode!==nextReceipt.mode
    ||previousGoal.floor!==previousReceipt.floor||nextGoal.floor!==nextReceipt.floor
    ||previousGoal.descriptorSha256!==previousReceipt.stageDescriptorSha256||nextGoal.descriptorSha256!==nextReceipt.stageDescriptorSha256
    ||previousGoal.assemblyId!==previousReceipt.assemblyId||nextGoal.assemblyId!==nextReceipt.assemblyId
    ||previousReceipt.compiledDescriptorSha256!==nextReceipt.compiledDescriptorSha256
    ||previousReceipt.contractSha256!==nextReceipt.contractSha256
    ||previousGoal.finalMapSHA!==previousReceipt.finalMapSha256||nextGoal.finalMapSHA!==nextReceipt.finalMapSha256
    ||canonicalMMESerialize(previousFragment.bounds)!==canonicalMMESerialize(nextFragment.bounds)) {
    fungalFail('E_FINAL_OWNER','W05 adjacent pair crosses a seed, mode, Floor, package, contract or FinalMap identity');
  }
  const envelope=new Set();
  for(const selection of [previousSelection,nextSelection]) for(const local of fungalGeometry(selection.floor,selection.variant).envelope){
    const [x,y]=local.split(',').map(Number);envelope.add(key(selection.patchBounds.x+x,selection.patchBounds.y+y));
  }
  const bounds=previousFragment.bounds;
  return (fragment,index)=>{
    if(!Number.isSafeInteger(index)||index<0||index>=fragment.floorMask.length) return null;
    const x=bounds.x+index%bounds.width,y=bounds.y+Math.floor(index/bounds.width);
    if(!envelope.has(key(x,y))) return null;
    const binding=fragment.floorBindings?.[fragment.floorMaterialMap[index]];
    if(binding?.asset===FUNGAL_SPEC.tissue.asset) return 'fungal-tissue';
    if(binding?.materialSet===FUNGAL_SPEC.nonfungal.materialSet&&binding?.material===FUNGAL_SPEC.nonfungal.material) return 'nonfungal-fungal-envelope';
    return null;
  };
}

export function verifyW05FinalMapGridMaterialization(receipt, fragment, grid) {
  const parent=finalMaps.get(receipt);
  if(!parent||parent.fragment!==fragment||k1FinalMapSHA(fragment)!==parent.mapSha256) fungalFail('E_FINAL_OWNER','Host grid is detached from the certified W05-F FinalMap');
  for(const [i,floor,wall,object] of parent.readSet){
    const x=i%fragment.bounds.width,y=Math.floor(i/fragment.bounds.width),open=floor===1&&wall===0&&object===0;
    if(grid?.[y]?.[x]!==Number(!open)) fungalFail('E_FINAL_OWNER','Host grid differs on a certified W05-F fungal cell');
  }
  return Object.freeze({schemaVersion:'mme-w05-finalmap-grid-handoff-v1',status:'VERIFIED_READER',finalMapSha256:parent.mapSha256,
    readSetCells:parent.readSet.length,readSetSha256:sha(parent.readSet)});
}

// MEX-11.2 W05-F's assembly-exit Region is selected from the actual final map.
// It must be passable, outside the organism and nucleus footprint, at least
// the signed two Manhattan cells from the pinned cycle, and reachable from
// the Composite's authored core approach. Ties use the declared y/x order.
export function selectFungalExitCell(fragment, { selection, sidecar, composite, minimumCycleClearanceCells = 2, excludeWorldTissue = false }) {
  const recipe = sidecar?.compositesByFloor?.[selection?.floor]?.recipe;
  if (!recipe || composite?.recipeId !== recipe.recipeId || !composite?.origin || !composite?.approachCell
    || minimumCycleClearanceCells !== 2 || !Array.isArray(selection?.circuit?.cells)) fungalFail('E_GOAL_REGION', 'assembly-exit selection is missing its pinned Floor, cycle or Composite');
  const core = { x: selection.patchBounds.x + FUNGAL_SPEC.compositeOrigin[0], y: selection.patchBounds.y + FUNGAL_SPEC.compositeOrigin[1] };
  const expectedOrigin = core, expectedApproach = { x: core.x + recipe.approach.x, y: core.y + recipe.approach.y };
  if (composite.origin.x !== expectedOrigin.x || composite.origin.y !== expectedOrigin.y
    || composite.approachCell.x !== expectedApproach.x || composite.approachCell.y !== expectedApproach.y) fungalFail('E_GOAL_REGION', 'Composite core approach differs from the pinned recipe');
  const width = fragment.bounds.width, height = fragment.bounds.height, area = width * height;
  if (area > 4096) fungalFail('E_GOAL_REGION', 'assembly-exit map exceeds the signed bound');
  const passable = i => i >= 0 && fragment.floorMask[i] === 1 && fragment.wallMask[i] === 0 && fragment.objectCollisionMask[i] === 0;
  const start = idx(fragment, expectedApproach.x, expectedApproach.y);
  if (!passable(start)) fungalFail('E_GOAL_REGION', 'Composite core approach is blocked on the final map');
  const distances = new Int32Array(area).fill(-1), queue = new Int32Array(area);
  let head = 0, tail = 0; queue[tail++] = start; distances[start] = 0;
  while (head < tail) {
    const i = queue[head++], x = i % width, y = Math.floor(i / width);
    for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      const j = ny * width + nx;
      if (distances[j] < 0 && passable(j)) { distances[j] = distances[i] + 1; queue[tail++] = j; }
    }
  }
  const geometry = fungalGeometry(selection.floor, selection.variant), tissue = new Set();
  for (const value of geometry.tissue) {
    const [x, y] = value.split(',').map(Number), i = idx(fragment, selection.patchBounds.x + x, selection.patchBounds.y + y);
    if (i >= 0) tissue.add(i);
  }
  const coreBox = recipe.bounds, coreCells = new Set();
  for (let y = coreBox.y; y < coreBox.y + coreBox.height; y++) for (let x = coreBox.x; x < coreBox.x + coreBox.width; x++) {
    const i = idx(fragment, core.x + x, core.y + y); if (i >= 0) coreCells.add(i);
  }
  const cycle = selection.circuit.cells.map(p => ({ x: p.x, y: p.y }));
  const rows = [];
  for (let i = 0; i < area; i++) {
    if (distances[i] < 0 || tissue.has(i) || coreCells.has(i) || !passable(i)
      || excludeWorldTissue && bindingMatches(fragment, 'floor', i, FUNGAL_SPEC.tissue)) continue;
    const point = { x: fragment.bounds.x + i % width, y: fragment.bounds.y + Math.floor(i / width) };
    let clearance = Infinity;
    for (const p of cycle) clearance = Math.min(clearance, Math.abs(point.x - p.x) + Math.abs(point.y - p.y));
    if (clearance >= minimumCycleClearanceCells) rows.push({ point, distance: distances[i], clearance });
  }
  rows.sort((a, b) => a.distance - b.distance || a.point.y - b.point.y || a.point.x - b.point.x);
  if (!rows.length) fungalFail('E_GOAL_REGION', 'no final passable assembly-exit cell satisfies tissue, cycle-clearance and core-reachability constraints');
  return Object.freeze({ ...rows[0], coreApproach: Object.freeze(expectedApproach), cycleCells: cycle.length,
    selector: 'nearest-final-passable-cell-then-y-x', tissueExcludedCells: tissue.size, coreExcludedCells: coreCells.size });
}

// W05-B Runtime consumption receipt (11.5 Builder seam -> 11.6 Consumer). The
// four v2 bindings must each leave their exact consumer effect on the final
// map: sparse editMask writes, resolved+decorated Region, placed landmark
// marker and every Composite member. Missing effect => E_W05_BINDING_UNUSED.
export function verifyW05BindingConsumption({ fragment: f, descriptor, composites, localAssembly, spatialIntegration, landmarkEvidence }) {
  const b = descriptor.bindings, unused = message => fungalFail('E_W05_BINDING_UNUSED', message);
  const consumed = {};
  for (const source of b.localSources.filter(s => s.patchPolicy?.editMask)) {
    const row = localAssembly?.patches?.find(r => r.bindingId === source.bindingId);
    if (!row?.accepted || !row.changedCells?.length) unused(`editMask binding ${source.bindingId} composed no cell`);
    consumed[`editMask:${source.bindingId}`] = row.changedCells.length;
  }
  for (const r of b.spatialIntent?.regions ?? []) {
    const row = spatialIntegration?.regions?.find(x => x.id === r.id);
    if (!row?.cells?.length || row.cells.some(p => !bindingMatches(f, 'decoration', idx(f, p.x, p.y), row.consumer.binding))) unused(`spatial Region ${r.id} has no consumed decoration witness`);
    consumed[`spatialIntent:${r.id}`] = row.cells.length;
  }
  for (const l of b.landmarkPolicy?.landmarks?.filter(x => x.requiredness === 'required') ?? []) {
    const p = landmarkEvidence?.landmarks?.find(x => x.id === l.id)?.landmarkCell, i = p ? idx(f, p.x, p.y) : -1;
    if (i < 0 || !bindingMatches(f, 'object', i, l.asset.binding)) unused(`required landmark ${l.id} marker is not on the final map`);
    consumed[`landmarkPolicyV2:${l.id}`] = 1;
  }
  for (const recipe of b.compositeRecipes?.recipes ?? []) {
    const record = composites?.find(r => r.recipeId === recipe.recipeId);
    if (!record) unused(`Composite ${recipe.recipeId} was not placed`);
    const members = [...record.terrainEdits.map(t => ['terrain', t]), ...record.objects.map(o => ['object', o]), ...record.decorations.map(d => ['decoration', d])]
      .sort((l, r) => l[1].y - r[1].y || l[1].x - r[1].x);
    for (const [kind, m] of members) {
      const i = idx(f, m.x, m.y);
      const ok = kind === 'terrain' ? f.floorMask[i] === +(m.terrain === 'floor') && f.wallMask[i] === +(m.terrain === 'wall') && bindingMatches(f, m.terrain, i, m.binding)
        : bindingMatches(f, kind, i, m.binding) && (kind !== 'object' || f.objectCollisionMask[i] === +(m.binding.collision === 'blocking'));
      if (!ok) unused(`Composite ${recipe.recipeId} ${kind} member at ${m.x},${m.y} was not consumed`);
    }
    consumed[`compositeRecipes:${recipe.recipeId}`] = members.length;
  }
  const finalContractSha256 = b.fungalAssembly?.finalContractSha256;
  if (finalContractSha256) {
    const finalContract = b.fungalContract;
    if (!finalContract || sha(validateFungalContract(finalContract)) !== finalContractSha256) unused('full W05-F fungalContract binding was not consumed by its pinned final verifier');
    consumed[`fungalContract:${finalContract.organismId}`] = 1;
  } else if (b.fungalContract) unused('fungalContract exists without a pinned full W05-F verifier binding');
  return Object.freeze({ schemaVersion: 'mme-w05-binding-consumption-v1', status: 'RUNTIME_CONSUMED', consumed: Object.freeze(consumed) });
}
