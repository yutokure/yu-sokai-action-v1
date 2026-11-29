// Broad stone faces and the quiet ground between them replace extraction's
// purpose. PL27 leaf areas become retained blocks, not roads or room walls.
import { CORE_VISUAL_LIBRARY } from '../core-visuals/catalog.js';
import { hash, field, palette, paint, writable, open, distances, terrainFingerprint, biomeOwners } from './mme-nature-fields.js';
import { k1FinalMapSHA } from './mme-k1-execution.js';
import { gardenDigest as digest, gardenTemplates, validateGardenTemplate, gardenSourceReceipt } from './mme-reclamation-garden-source.js';
const fail = message => { const e = new TypeError(`T24 quarry garden: ${message}`); e.code = 'E_RECLAMATION_CONTENT'; throw e; };
const all = () => Array.from({ length: 4096 }, (_, i) => i);
const adjacent = i => [i % 64 ? i - 1 : -1, i % 64 < 63 ? i + 1 : -1, i >= 64 ? i - 64 : -1, i < 4032 ? i + 64 : -1].filter(i => i >= 0);
const square = (i, r) => { const cells = []; for (let y = Math.max(0, (i >> 6) - r); y <= Math.min(63, (i >> 6) + r); y++) for (let x = Math.max(0, i % 64 - r); x <= Math.min(63, i % 64 + r); x++) cells.push(y * 64 + x); return cells; };
const channels = ['floorMask', 'wallMask', 'objectCollisionMask', 'biomeMap', 'floorMaterialMap', 'wallMaterialMap', 'objectMap', 'decorationMap', 'protectedRouteMask'];
const state = (f, indices) => digest(indices.map(i => [i, ...channels.map(k => f[k][i])]));
const proofs = new WeakMap(), views = new WeakMap();
export function gardenTransform(x, y, rotation, mirror) {
  let u = x + 32, v = y + 32;
  if (mirror) u = 63 - u;
  for (let n = 0; n < rotation; n++) [u, v] = [63 - v, u];
  return u >= 0 && u < 64 && v >= 0 && v < 64 ? v * 64 + u : -1;
}
function distanceTo(mask) {
  const d = new Int16Array(4096).fill(127), q = [];
  for (let i = 0; i < 4096; i++) if (mask[i]) { d[i] = 0; q.push(i); }
  for (let h = 0; h < q.length; h++) for (const j of adjacent(q[h])) if (d[j] > d[q[h]] + 1) { d[j] = d[q[h]] + 1; q.push(j); }
  return d;
}
function canBlock(f, cells) {
  const block = new Set(cells), ring = [...new Set(cells.flatMap(adjacent).filter(i => !block.has(i) && open(f, i)))];
  if (!ring.length) return false;
  const seen = new Uint8Array(4096), q = [ring[0]]; seen[q[0]] = 1;
  for (let h = 0; h < q.length; h++) for (const j of adjacent(q[h])) if (!block.has(j) && !seen[j] && open(f, j)) { seen[j] = 1; q.push(j); }
  return ring.every(i => seen[i]);
}
function fieldSnapshot(view, kind) {
  const row = Object.entries(view.fieldSnapshots ?? {}).find(([, value]) => (value.value ?? value).fieldKind === kind);
  const value = row?.[1]?.value ?? row?.[1];
  if (value?.data?.length !== 4096 || Array.from(value.data).some(v => !Number.isFinite(v))) fail(`actual G17 ${kind} field missing`);
  return { id: row[0], data: value.data, sha256: digest(value.data) };
}
function objectIndex(f, asset, collision) {
  let i = f.objectBindings.findIndex(b => b?.asset === asset && b.collision === collision);
  if (i < 0) { i = f.objectBindings.length; f.objectBindings.push({ asset, collision }); }
  return i;
}
function leafCells(feature, transform) {
  const b = feature.bounds, cells = [];
  for (let y = b.y + 1; y < b.y + b.height - 1; y++) for (let x = b.x + 1; x < b.x + b.width - 1; x++) {
    const i = transform(x, y), edge = Math.min(x - b.x - 1, y - b.y - 1, b.x + b.width - 2 - x, b.y + b.height - 2 - y);
    cells.push({ i, edge, x, y });
  }
  return cells;
}
export function produceQuarryGarden(f, o) {
  const { profile, seed, floor } = o;
  if (o.typedSource != null || digest(f.bounds) !== digest({ x: -32, y: -32, width: 64, height: 64 }) || ![1, 2, 3].includes(floor)) fail('finite64 sealed source and three Floors required');
  const pool = gardenTemplates(profile.source), slot = Math.floor(hash(2402, 1, seed) * pool.length), template = validateGardenTemplate(pool[slot]);
  const rotation = Math.floor(hash(2402, 2, seed) * 4), mirror = hash(2402, 3, seed) < .5, transform = (x, y) => gardenTransform(x, y, rotation, mirror);
  const elevation = fieldSnapshot(o.view, 'elevation'), moisture = fieldSnapshot(o.view, 'moisture');
  const primary = Object.entries(o.view.primaryNaturalFeatures ?? {});
  if (!primary.some(([id]) => id.endsWith('-k1-river')) || !primary.some(([id]) => id.endsWith('-k1-valley'))) fail('actual G17 river/valley ownership missing');
  const owned = Uint8Array.from(all(), i => Number(writable(f, o, i))), cells = all().filter(i => owned[i]), readonly = all().filter(i => !owned[i]);
  if (cells.length < 700) fail('insufficient dry formal G17 land');
  const readonlyHash = state(f, readonly), initialBiomeMap = Array.from(f.biomeMap), land = Array.from(o.landMask);
  const p = palette(f), rock = p.ground('surface-rough-rock'), gravel = p.ground('surface-gravel'), moss = p.ground('surface-moss'), soil = p.ground('surface-dirt'), cliff = p.wall('wall-cliff-rock');
  const fern = p.decor('fern'), flower = p.decor('wildflower-cluster'), pebble = p.decor('pebble-cluster'), vines = p.decor('vine-runner');
  for (const i of cells) paint(f, i, gravel);
  const blocks = [], maxStone = new Uint8Array(4096), activeStone = new Uint8Array(4096), rejected = [];
  const features = template.rawOutputs.features.value.items;
  for (let n = 0; n < features.length; n++) {
    const feature = features[n], candidates = leafCells(feature, transform);
    if (candidates.length < 12 || candidates.some(c => c.i < 0 || !owned[c.i])) { rejected.push({ id: feature.id, reason: 'formal-domain-or-small-leaf' }); continue; }
    const meanElevation = candidates.reduce((sum, c) => sum + elevation.data[c.i], 0) / candidates.length;
    // Elevated remnants tend to survive. A grammar leaf can remain an empty
    // worked court; its existence does not force a stone object into every slot.
    if (hash(n, 24020, seed) + meanElevation * .45 < .44) { rejected.push({ id: feature.id, reason: 'excavated-open-court' }); continue; }
    const maximum = candidates.map(c => c.i);
    if (!canBlock(f, maximum)) { rejected.push({ id: feature.id, reason: 'would-separate-ground' }); continue; }
    const active = candidates.filter(c => c.edge > 0 || hash(c.i, 24021, seed) < [1, .66, .31][floor - 1]).map(c => c.i);
    // Admit every Floor against the same maximum stone topology, so erosion
    // cannot silently change which original quarry blocks were selected.
    for (const i of maximum) { maxStone[i] = 1; paint(f, i, rock, cliff); }
    for (const i of active) activeStone[i] = 1;
    blocks.push({ featureId: feature.id, grammarParent: feature.grammarParent, sourceBounds: feature.bounds, meanElevation, maximum, active, sourceCells: candidates });
  }
  const maxCells = all().filter(i => maxStone[i]), activeCells = all().filter(i => activeStone[i]);
  if (activeCells.length < 32 || blocks.length < 2) fail('genuine retained quarry stone faces absent');
  for (const i of maxCells) if (!activeStone[i]) paint(f, i, gravel);
  const stoneDistance = distanceTo(maxStone), grounds = cells.filter(i => open(f, i));
  const shelter = i => moisture.data[i] * 4 - elevation.data[i] * 2 - stoneDistance[i] * .26 + field(i % 64, i >> 6, seed ^ 0x2402, 13);
  const grove = new Set(grounds.slice().sort((a, b) => shelter(b) - shelter(a) || a - b).slice(0, Math.floor(grounds.length * (.25 + (floor - 1) * .07))));
  const exposed = new Set(grounds.filter(i => !grove.has(i)).sort((a, b) => (elevation.data[b] + (stoneDistance[b] < 2 ? .35 : 0)) - (elevation.data[a] + (stoneDistance[a] < 2 ? .35 : 0)) || a - b).slice(0, Math.floor(grounds.length * .25)));
  const owners = biomeOwners(f, ['cut-rock', 'garden-floor', 'sheltered-grove']), zones = new Int8Array(4096).fill(-1);
  const flowerBeds = [], mossFloors = [];
  for (const i of cells) {
    const zone = activeStone[i] ? 0 : grove.has(i) ? 2 : exposed.has(i) ? 0 : 1;
    zones[i] = zone; f.biomeMap[i] = owners[['cut-rock', 'garden-floor', 'sheltered-grove'][zone]];
    if (!open(f, i)) continue;
    const material = zone === 0 ? gravel : zone === 2 ? moss : soil;
    const chance = zone === 2 ? .10 + floor * .015 : zone === 1 && stoneDistance[i] < 5 ? .16 : .025;
    const decoration = hash(i, 24022, seed) < chance ? zone === 2 ? fern : zone === 1 ? flower : pebble : 0;
    paint(f, i, material, 0, decoration);
    if (zone === 2) mossFloors.push(i);
    if (decoration === flower) flowerBeds.push(i);
  }
  // Broadleaf roots occupy their real footprint. Groves favour sheltered ground
  // beside stone islands; no per-seed tree count or fixed promenade is imposed.
  const treeAsset = 'core:obstacle-broadleaf-tree', treeBinding = objectIndex(f, treeAsset, 'blocking'), footprint = CORE_VISUAL_LIBRARY.asset(treeAsset).footprint, trees = [];
  for (const i of grounds) if (grove.has(i) && stoneDistance[i] > 1 && stoneDistance[i] < 8 && hash(i, 24023, seed) < .005 + floor * .002) {
    const indices = footprint.map(([dx, dy]) => { const x = i % 64 + dx, y = (i >> 6) + dy; return x >= 0 && x < 64 && y >= 0 && y < 64 ? y * 64 + x : -1; });
    if (indices.some(j => j < 0 || !owned[j] || maxStone[j] || !open(f, j)) || !canBlock(f, indices)) continue;
    f.objectMap[i] = treeBinding; for (const j of indices) { f.objectCollisionMask[j] = 1; f.decorationMap[j] = 0; }
    trees.push({ anchor: i, cells: indices });
  }
  const benches = [], bench = objectIndex(f, 'core:obstacle-park-bench', 'none');
  for (const i of grounds) if (open(f, i) && zones[i] === 1 && stoneDistance[i] === 2 && adjacent(i).every(j => open(f, j)) && hash(i, 24024, seed) < .017) { f.objectMap[i] = bench; f.decorationMap[i] = 0; benches.push(i); }
  // Some worked-out leaf courts have been deliberately planted. Their true
  // rectangular cut extent, soil and living borders distinguish a reused
  // garden from merely sprinkling flowers over an industrial quarry.
  const plantingBeds = [], bedBorder = p.decor('flowerbed-border'), retainedIds = new Set(blocks.map(b => b.featureId));
  for (let n = 0; n < features.length; n++) {
    const feature = features[n], q = feature.bounds;
    if (retainedIds.has(feature.id) || q.width < 7 || q.height < 7 || hash(n, 24026, seed) > .57) continue;
    const points = [];
    for (let y = q.y + 2; y < q.y + q.height - 2; y++) for (let x = q.x + 2; x < q.x + q.width - 2; x++) points.push({ x, y, i: transform(x, y), edge: x === q.x + 2 || y === q.y + 2 || x === q.x + q.width - 3 || y === q.y + q.height - 3 });
    if (points.length < 6 || points.some(v => v.i < 0 || !owned[v.i] || !open(f, v.i) || f.objectMap[v.i])) continue;
    const averageMoisture = points.reduce((sum, v) => sum + moisture.data[v.i], 0) / points.length;
    if (averageMoisture + hash(n, 24027, seed) < .48) continue;
    for (const v of points) { f.floorMaterialMap[v.i] = soil; f.decorationMap[v.i] = v.edge ? bedBorder : hash(v.i, 24028, seed) < .7 ? flower : 0; }
    plantingBeds.push({ featureId: feature.id, sourceBounds: q, points, averageMoisture });
  }
  // Reclaimed cuts retain short green seams along the now-weathered stone.
  const seams = maxCells.filter(i => !activeStone[i] && open(f, i)); for (const i of seams) if (hash(i, 24025, seed) < .19) f.decorationMap[i] = vines;
  const safe = grounds.filter(i => open(f, i) && !f.objectMap[i] && square(i, 1).length === 9 && square(i, 1).every(j => owned[j] && open(f, j)));
  const goalCandidates = safe.filter(i => stoneDistance[i] >= 2 && stoneDistance[i] <= 5 && zones[i] !== 0).sort((a, b) => shelter(b) - shelter(a) || a - b);
  let spawnIndex, destinationIndex;
  for (const target of goalCandidates) {
    const d = distances(f, target), entry = safe.filter(i => d[i] >= 48).sort((a, b) => d[b] - d[a] || a - b)[0];
    if (entry !== undefined) { spawnIndex = entry; destinationIndex = target; break; }
  }
  if (spawnIndex === undefined) fail('quiet stone garden has no distant real approach');
  const plinth = square(destinationIndex, 1); for (const i of plinth) { f.floorMaterialMap[i] = gravel; f.decorationMap[i] = 0; }
  f.decorationMap[spawnIndex] = 0;
  if (state(f, readonly) !== readonlyHash) fail('formal G17 water/semantic ownership overwritten');
  const layout = { slot, rotation, mirror, blocks, rejected, maxStone: maxCells, activeStone: activeCells, zones: Array.from(zones), trees, benches, flowerBeds, plantingBeds, mossFloors, seams, plinth, owned: Array.from(owned), readonly, readonlyHash, initialBiomeMap, land };
  const r = { schemaVersion: profile.schemaVersion, world: 'W02', seed, floor, chapter: profile.chapters[floor - 1], spawnIndex, destinationIndex,
    destinationLandmarkId: profile.destinationLandmarkId, landmarkAsset: profile.landmarkAsset, landmarkIndices: { [profile.destinationLandmarkId]: destinationIndex },
    terrainSeal: terrainFingerprint(f), sourceSha256: digest(profile.source), rawSource: gardenSourceReceipt(template, slot), layout,
    layoutHash: digest(layout), geography: { preset: 'G17', elevationId: elevation.id, elevationSha256: elevation.sha256, moistureId: moisture.id, moistureSha256: moisture.sha256, landSha256: digest(land), primaryFeatureHashes: Object.fromEntries(primary.map(([id, value]) => [id, digest(value)])) },
    semantics: 'Whole PL27 leaf faces become selected retained stone islands; damp garden floors and shelter groves inhabit the spaces between them. Later Floors weather stone edges and expand sheltered growth. No T10 loading/haul/gap network, vertical movement or time simulation.' };
  const proof = { receiptSha256: digest(r), layoutHash: r.layoutHash, sourceSha256: r.sourceSha256 };
  proofs.set(f, proof); views.set(o.view, proof); f.compatibility = { ...f.compatibility, reclamationContent: r }; return r;
}
export function verifyQuarryGarden(f, profile, goal, landmarks, typedSource, floor, view) {
  const r = f.compatibility?.reclamationContent, proof = proofs.get(f) ?? views.get(view), layout = r?.layout;
  if (!r || !proof || typedSource != null || r.world !== 'W02' || r.floor !== floor || r.chapter !== profile.chapters[floor - 1]
    || proof.receiptSha256 !== digest(r) || r.sourceSha256 !== digest(profile.source) || r.terrainSeal !== terrainFingerprint(f)
    || layout && digest(layout) !== proof.layoutHash || goal?.status !== 'POSTWRITE_VERIFIED' || k1FinalMapSHA(f) !== goal.finalMapSHA
    || goal.spawn.y * 64 + goal.spawn.x !== r.spawnIndex || goal.target.y * 64 + goal.target.x !== r.destinationIndex) fail('actual original source/Floor/terrain/goal proof differs');
  if (state(f, layout.readonly) !== layout.readonlyHash || digest(layout.land) !== r.geography.landSha256) fail('formal G17 authority changed');
  const template = validateGardenTemplate(gardenTemplates(profile.source)[layout.slot]), transform = (x, y) => gardenTransform(x, y, layout.rotation, layout.mirror);
  if (digest(gardenSourceReceipt(template, layout.slot)) !== digest(r.rawSource)) fail('genuine build-time source receipt differs');
  for (const block of layout.blocks) {
    const feature = template.rawOutputs.features.value.items.find(v => v.id === block.featureId), expected = leafCells(feature, transform);
    const active = expected.filter(c => c.edge > 0 || hash(c.i, 24021, r.seed) < [1, .66, .31][floor - 1]).map(c => c.i);
    if (digest(expected) !== digest(block.sourceCells) || feature.grammarParent !== block.grammarParent || digest(feature.bounds) !== digest(block.sourceBounds)
      || digest(expected.map(c => c.i)) !== digest(block.maximum) || digest(active) !== digest(block.active)) fail('retained stone is detached from actual PL27 leaf area/Floor');
    for (const i of block.active) if (!layout.owned[i] || !f.wallMask[i] || f.floorMask[i] || f.wallBindings[f.wallMaterialMap[i]]?.material !== 'wall-cliff-rock') fail('actual retained stone face erased');
  }
  for (const tree of layout.trees) if (f.objectBindings[f.objectMap[tree.anchor]]?.asset !== 'core:obstacle-broadleaf-tree' || tree.cells.some(i => !f.objectCollisionMask[i])) fail('actual shelter grove root footprint erased');
  for (const bed of layout.plantingBeds) {
    const feature = template.rawOutputs.features.value.items.find(v => v.id === bed.featureId);
    if (!feature || digest(feature.bounds) !== digest(bed.sourceBounds) || bed.points.some(v => transform(v.x, v.y) !== v.i || !open(f, v.i))) fail('planted court detached from true quarry leaf or blocked');
  }
  if (layout.plinth.some(i => !open(f, i) || f.floorBindings[f.floorMaterialMap[i]]?.material !== 'surface-gravel')) fail('reused stone garden plinth erased');
  const d = distances(f, r.spawnIndex), biomes = new Map();
  for (let i = 0; i < 4096; i++) {
    if (!layout.land[i] && open(f, i)) fail('formal water filled');
    if (open(f, i) && d[i] >= 0) biomes.set(f.biomeMap[i], (biomes.get(f.biomeMap[i]) ?? 0) + 1);
  }
  const total = [...biomes.values()].reduce((sum, count) => sum + count, 0), landmark = landmarks?.landmarks?.find(v => v.id === profile.destinationLandmarkId);
  if (d[r.destinationIndex] < 48 || !landmark?.reachable || f.objectBindings[f.objectMap[r.destinationIndex]]?.asset !== profile.landmarkAsset
    || [...biomes.values()].filter(n => n / total >= .03).length < 3 || layout.activeStone.length < 32) fail('actual accessible stone/garden/landmark meaning missing');
  return { status: 'POSTWRITE_VERIFIED', world: 'W02', floor, chapter: r.chapter, terrainSeal: r.terrainSeal, sourceSha256: r.sourceSha256,
    finalMapSha256: goal.finalMapSHA, rawSource: r.rawSource, geography: r.geography, layoutHash: r.layoutHash,
    stoneIslands: layout.blocks.length, retainedStoneCells: layout.activeStone.length, weatheredEdgeCells: layout.seams.length,
    gardenFloorCells: layout.zones.filter(v => v === 1).length, shelteredFloorCells: layout.mossFloors.length, broadleafGroves: layout.trees.length,
    rootCollisionCells: layout.trees.reduce((sum, t) => sum + t.cells.length, 0), benchCount: layout.benches.length, flowerCells: layout.flowerBeds.length, plantingBedCount: layout.plantingBeds.length,
    biomeCount: biomes.size, biomeShares: Object.fromEntries([...biomes].map(([id, count]) => [id, count / total])),
    places: [{ id: profile.destinationLandmarkId, index: r.destinationIndex, distance: d[r.destinationIndex], asset: profile.landmarkAsset }],
    noTerrainRepair: true, noRuntimePL27: true, noTimeSimulation: true };
}
