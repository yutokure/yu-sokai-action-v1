// G19 is a geological canyon, not a river. Genuine PL12 scattered rooms and
// tunnelling paths organize sparse bathing courts and open-front post inns.
// Endpoints are selected after this landscape; no itinerary is carved for them.
import { normalizeBinding } from '../core-visuals/bindings.js';
import { canonicalMMESerialize, mmeSha256Hex } from './mme-contract.js';
import { k1FinalMapSHA } from './mme-k1-execution.js';
import { palette, paint, hash, field, writable, open, biomeOwners, distances, terrainFingerprint } from './mme-nature-fields.js';

const digest = value => mmeSha256Hex(canonicalMMESerialize(value));
const produced = new WeakMap();
const fail = message => { const error = Error(message); error.code = 'E_JAPANESE_CONTENT'; throw error; };
const adjacent = i => [i % 64 ? i - 1 : -1, i % 64 < 63 ? i + 1 : -1, i >= 64 ? i - 64 : -1, i < 4032 ? i + 64 : -1].filter(i => i >= 0);
const around = (i, radius) => { const cells = []; for (let y = Math.max(0, (i >> 6) - radius); y <= Math.min(63, (i >> 6) + radius); y++) for (let x = Math.max(0, i % 64 - radius); x <= Math.min(63, i % 64 + radius); x++) cells.push(y * 64 + x); return cells; };
const cellsOf = b => { const cells = []; for (let y = b.y; y < b.y + b.height; y++) for (let x = b.x; x < b.x + b.width; x++) cells.push(y * 64 + x); return cells; };
const perimeter = b => cellsOf(b).filter(i => i % 64 === b.x || i % 64 === b.x + b.width - 1 || (i >> 6) === b.y || (i >> 6) === b.y + b.height - 1);
const ground = (f, i) => f.floorBindings[f.floorMaterialMap[i]]?.material;
const wall = (f, i) => f.wallMask[i] ? f.wallBindings[f.wallMaterialMap[i]]?.material : null;
const rawHash = r => digest({ type: r.type, bounds: r.value.bounds, width: r.value.width, height: r.value.height, data: Array.from(r.value.data) });
function verifySourceGraph(mask, rooms, paths) {
  if (rooms.value.algorithm !== 'room-scatter' || paths.value.algorithm !== 'tunneling' || rooms.value.items.length < 2
    || paths.value.items.length !== rooms.value.items.length - 1 || paths.value.connectedRoomCount !== rooms.value.items.length) fail('PL12 must expose its actual connected scattered-room graph');
  const raster = new Uint8Array(4096), bounds = mask.value.bounds;
  for (const path of paths.value.items) {
    const from = rooms.value.items.find(room => room.id === path.fromRoom), to = rooms.value.items.find(room => room.id === path.toRoom);
    if (!from || !to || digest(path.points[0]) !== digest(from.center) || digest(path.points.at(-1)) !== digest(to.center)) fail('PL12 tunnel lost its actual room endpoints');
    for (let n = 1; n < path.points.length; n++) {
      let { x, y } = path.points[n - 1]; const target = path.points[n];
      if (!Number.isSafeInteger(x) || !Number.isSafeInteger(y) || !Number.isSafeInteger(target.x) || !Number.isSafeInteger(target.y)
        || x !== target.x && y !== target.y || Math.abs(x - target.x) + Math.abs(y - target.y) > 126) fail('PL12 orthogonal tunnel shape is invalid');
      for (;;) {
        const localX = x - bounds.x, localY = y - bounds.y;
        if (localX < 0 || localY < 0 || localX >= 64 || localY >= 64) fail('PL12 tunnel escapes actual bounds');
        raster[localY * 64 + localX] = 1;
        if (x === target.x && y === target.y) break;
        x += Math.sign(target.x - x); y += Math.sign(target.y - y);
      }
    }
  }
  if (raster.some((value, i) => value !== mask.value.data[i])) fail('PL12 Raw mask does not equal its real one-cell orthogonal paths');
}
function components(f) {
  const all = [], seen = new Uint8Array(4096);
  for (let i = 0; i < 4096; i++) if (open(f, i) && !seen[i]) { const q = [i]; seen[i] = 1; for (let h = 0; h < q.length; h++) for (const j of adjacent(q[h])) if (open(f, j) && !seen[j]) { seen[j] = 1; q.push(j); } all.push(q); }
  return all.sort((a, b) => b.length - a.length || a[0] - b[0]);
}
function sameComponent(f, domain) { const remaining = domain.filter(i => open(f, i)); if (!remaining.length) return false; const d = distances(f, remaining[0]); return remaining.every(i => d[i] >= 0); }
function formalWaterDistance(land) {
  const distances = new Int16Array(4096).fill(127), queue = [];
  for (let i = 0; i < 4096; i++) if (!land[i]) { distances[i] = 0; queue.push(i); }
  for (let h = 0; h < queue.length; h++) for (const j of adjacent(queue[h])) if (distances[j] > distances[queue[h]] + 1) { distances[j] = distances[queue[h]] + 1; queue.push(j); }
  return distances;
}
function objectIndex(f, asset) {
  const binding = normalizeBinding('object', { asset, collision: 'blocking' }); if (!f.objectBindings.length) f.objectBindings.push(null);
  let index = f.objectBindings.findIndex((v, i) => i && JSON.stringify(v) === JSON.stringify(binding));
  if (index < 0) { if (f.objectBindings.length >= 256) fail('onsen object binding limit'); index = f.objectBindings.length; f.objectBindings.push(binding); } return index;
}
export function onsenGeometry(f, i, sidecar) {
  const cells = around(i, 6), domain = new Set(cells);
  return { water: cells.filter(j => wall(f, j) === 'surface-shallow-water-as-wall').length,
    mineral: cells.filter(j => open(f, j) && ground(f, j) === 'surface-polished-stone').length,
    paths: cells.filter(j => open(f, j) && ground(f, j) === 'surface-cobblestone').length,
    timber: cells.filter(j => wall(f, j) === 'wall-wood').length,
    cliffs: cells.filter(j => wall(f, j) === 'wall-cliff-rock').length,
    valley: sidecar.valleyCells.filter(j => domain.has(j)).length,
    baths: sidecar.baths.filter(b => b.rimCells.some(j => domain.has(j))).length,
    inns: sidecar.inns.filter(b => b.interiorCells.some(j => domain.has(j))).length };
}

export function produceOnsenValley(f, o) {
  const { profile, seed: s, floor } = o, witness = o.typedSource,
    raw = witness?.executed?.outputs?.mask, sourceRooms = witness?.executed?.outputs?.rooms, sourcePaths = witness?.executed?.outputs?.paths;
  if (f.bounds.width !== 64 || f.bounds.height !== 64 || ![1, 2, 3].includes(floor)
    || witness?.binding?.bindingId !== profile.source.bindingId || witness.binding.sourceRef !== profile.source.resourceRef
    || raw?.type !== 'binary-mask' || raw.value.width !== 64 || raw.value.height !== 64 || raw.value.data.length !== 4096
    || sourceRooms?.type !== 'room-set' || sourcePaths?.type !== 'path-set' || sourceRooms.value.items.length > 28
    || witness.executed.nodeOrder.join(',') !== 'scatter,tunnel,mask') fail('W04 requires genuine bounded Raw PL12 rooms, tunnel paths and mask');
  verifySourceGraph(raw, sourceRooms, sourcePaths);
  const readField = suffix => {
    const entry = Object.entries(o.view.fields).find(([id]) => id.endsWith(suffix)), values = entry?.[1]?.snapshot?.value?.data;
    if (values?.length !== 4096 || Array.from(values).some(v => !Number.isFinite(v))) fail('W04 requires actual G19 field ' + suffix + '; found ' + Object.keys(o.view.fields).join(','));
    return { id: entry[0], values, hash: digest(Array.from(values)) };
  };
  const elevation = readField('-elevation'), driver = readField('-x-driver'), rims = readField('-x-rims-gapped');
  const waterDistance = formalWaterDistance(o.landMask);
  const boundaryDistance = i => Math.min(i % 64, 63 - i % 64, i >> 6, 63 - (i >> 6));
  const owned = Array.from({ length: 4096 }, (_, i) => i).filter(i => writable(f, o, i)); if (owned.length < 400) fail('G19 valley lacks unreserved inhabited land');
  const p = palette(f), moss = p.ground('surface-moss'), yard = p.ground('surface-grass'), rock = p.ground('surface-rough-rock'),
    path = p.ground('surface-cobblestone'), mineral = p.ground('surface-polished-stone'), timber = p.ground('surface-wood-floor'),
    water = p.wall('surface-shallow-water-as-wall'), wood = p.wall('wall-wood'), cliff = p.wall('wall-cliff-rock'),
    owners = biomeOwners(f, ['riparian-bank', 'village-yard', 'cultivated-slope']);
  // G19's actual cut and structural coordinate rank the valley floor and
  // inhabited shoulders. No substitute radial canyon or river is introduced.
  const rank = owned.slice().sort((a, b) => (elevation.values[a] * .65 + Math.abs(driver.values[a] - .5) * .35 + field(a % 64, a >> 6, s ^ 2411, 15) * .015)
    - (elevation.values[b] * .65 + Math.abs(driver.values[b] - .5) * .35 + field(b % 64, b >> 6, s ^ 2411, 15) * .015) || a - b);
  const lowCount = Math.floor(rank.length * (.30 + .03 * (floor - 1))), highStart = Math.floor(rank.length * (.71 + .02 * (floor - 1))),
    low = new Set(rank.slice(0, lowCount)), high = new Set(rank.slice(highStart)), valleyCells = rank.slice(0, lowCount);
  for (const i of owned) { paint(f, i, low.has(i) ? moss : high.has(i) ? rock : yard); f.biomeMap[i] = owners[low.has(i) ? 'riparian-bank' : high.has(i) ? 'cultivated-slope' : 'village-yard']; }
  const roomMembership = new Uint8Array(4096), origin = raw.value.bounds;
  const rooms = sourceRooms.value.items.map((room, index) => {
    const bounds = { ...room.bounds, x: room.bounds.x - origin.x, y: room.bounds.y - origin.y };
    for (const i of cellsOf(bounds)) roomMembership[i] = index + 1; return { id: room.id, sourceIndex: index, rawBounds: room.bounds, bounds };
  });
  const sourceLaneCells = owned.filter(i => raw.value.data[i] && !roomMembership[i]);
  for (const i of sourceLaneCells) { f.floorMaterialMap[i] = path; for (const j of adjacent(i)) if (writable(f, o, j) && !roomMembership[j]) f.floorMaterialMap[j] = path; }
  const major = components(f)[0] || [], majorSet = new Set(major), cliffCells = [];
  // Geological rim crests can become real scarps only where an alternate
  // local passage already exists. This is admission, never path repair.
  for (const i of owned) if (!raw.value.data[i] && !roomMembership[i] && rims.values[i] > .30 && hash(i, 2413, s) < .30 + (floor - 1) * .28) {
    const neighbors = adjacent(i).filter(j => open(f, j)), domain = new Set(around(i, 2)), q = neighbors.slice(0, 1), seen = new Set(q);
    for (let h = 0; h < q.length; h++) for (const j of adjacent(q[h])) if (j !== i && domain.has(j) && open(f, j) && !seen.has(j)) { seen.add(j); q.push(j); }
    if (neighbors.every(j => seen.has(j))) { paint(f, i, rock, cliff); cliffCells.push(i); }
  }
  const eligible = rooms.filter(room => cellsOf(room.bounds).every(i => writable(f, o, i) && majorSet.has(i) && open(f, i) && adjacent(i).every(j => o.landMask[j] && open(f, j))));
  eligible.sort((a, b) => {
    const mean = room => cellsOf(room.bounds).reduce((sum, i) => sum + elevation.values[i] * .65 + Math.abs(driver.values[i] - .5) * .35, 0) / (room.bounds.width * room.bounds.height);
    return mean(a) - mean(b) || a.sourceIndex - b.sourceIndex;
  });
  const baths = [], inns = [], usedRooms = new Set();
  const remember = cells => cells.map(i => ({ i, floor: f.floorMaterialMap[i], wall: f.wallMaterialMap[i], floorMask: f.floorMask[i], wallMask: f.wallMask[i], biome: f.biomeMap[i] }));
  const restore = saved => { for (const v of saved) { f.floorMaterialMap[v.i] = v.floor; f.wallMaterialMap[v.i] = v.wall; f.floorMask[v.i] = v.floorMask; f.wallMask[v.i] = v.wallMask; f.biomeMap[v.i] = v.biome; } };
  for (const room of eligible.slice(0, Math.ceil(eligible.length * .58))) {
    if (baths.length && hash(room.sourceIndex, 2417, s) > .18 + floor * .12) continue;
    const cells = cellsOf(room.bounds), rimCells = perimeter(room.bounds), rim = new Set(rimCells), waterCells = cells.filter(i => !rim.has(i));
    if (!waterCells.length) continue; const old = remember(cells);
    for (const i of cells) { paint(f, i, mineral, rim.has(i) ? 0 : water); f.biomeMap[i] = owners['riparian-bank']; }
    if (!sameComponent(f, major)) { restore(old); continue; }
    baths.push({ ...room, rimCells, waterCells }); usedRooms.add(room.id);
  }
  for (const room of eligible.slice().reverse()) {
    if (usedRooms.has(room.id) || inns.length && hash(room.sourceIndex, 2419, s) > .26 + floor * .13) continue;
    const cells = cellsOf(room.bounds), perim = perimeter(room.bounds), own = new Set(cells), entrances = [];
    for (const index of perim) for (const exterior of adjacent(index)) if (!own.has(exterior) && raw.value.data[exterior] && open(f, exterior)) entrances.push({ index, exterior });
    if (!entrances.length) continue; entrances.sort((a, b) => elevation.values[a.exterior] - elevation.values[b.exterior] || a.index - b.index);
    const entrance = entrances[0], b = room.bounds;
    // The whole side facing a genuine exterior tunnel is a veranda opening.
    const side = entrance.exterior < entrance.index - 1 ? 'north' : entrance.exterior > entrance.index + 1 ? 'south' : entrance.exterior < entrance.index ? 'west' : 'east';
    const doors = perim.filter(i => side === 'north' ? (i >> 6) === b.y : side === 'south' ? (i >> 6) === b.y + b.height - 1 : side === 'west' ? i % 64 === b.x : i % 64 === b.x + b.width - 1),
      doorSet = new Set(doors), wallCells = perim.filter(i => !doorSet.has(i)), old = remember(cells);
    for (const i of cells) { paint(f, i, timber, wallCells.includes(i) ? wood : 0); f.biomeMap[i] = owners['village-yard']; }
    if (!sameComponent(f, major)) { restore(old); continue; }
    inns.push({ ...room, wallCells, doors, entrance, side, interiorCells: cells.filter(i => !wallCells.includes(i)) }); usedRooms.add(room.id);
  }
  const props = [], bench = objectIndex(f, 'core:obstacle-bench'), screen = objectIndex(f, 'core:obstacle-bamboo-screen');
  for (const inn of inns) for (const i of inn.interiorCells) {
    if (inn.doors.includes(i) || raw.value.data[i] || hash(i, 2423, s) > .045 + floor * .015 || !adjacent(i).some(j => f.wallMask[j])) continue;
    f.objectMap[i] = hash(i, 2425, s) < .5 ? bench : screen; f.objectCollisionMask[i] = 1;
    if (!sameComponent(f, major)) { f.objectMap[i] = 0; f.objectCollisionMask[i] = 0; continue; }
    props.push({ index: i, roomId: inn.id, asset: f.objectBindings[f.objectMap[i]].asset });
  }
  const sidecar = { schemaVersion: 't05-pl12-onsen-layout-v1', baths, inns, props, valleyCells, cliffCells, sourceLaneCells: sourceLaneCells.filter(i => open(f, i)),
    sourceRoomCount: rooms.length, eligibleRoomCount: eligible.length, sourceCoordinateSystem: 'absolute Raw room/path bounds; admitted geometry uses bounds-local gameplay indices' };
  if (!baths.length || !inns.length || sidecar.sourceLaneCells.length < 30) fail('PL12 bathing courts, inns and exterior paths did not survive G19 ' + JSON.stringify({ baths: baths.length, inns: inns.length, eligible: eligible.length, lanes: sidecar.sourceLaneCells.length }));
  const safe = owned.filter(i => open(f, i) && majorSet.has(i) && adjacent(i).every(j => open(f, j))), cache = new Map();
  const geometry = i => { let value = cache.get(i); if (!value) { value = onsenGeometry(f, i, sidecar); cache.set(i, value); } return value; };
  const springCandidates = safe.filter(i => geometry(i).water >= 1 && geometry(i).mineral >= 4 && geometry(i).paths >= 3 && geometry(i).baths >= 1);
  if (!springCandidates.length) fail('no actual bathing-court approach');
  const probe = distances(f, springCandidates[0]), entries = safe.filter(i => i % 64 >= 6 && i % 64 <= 57 && (i >> 6) >= 6 && (i >> 6) <= 57
    && waterDistance[i] >= 12 && boundaryDistance(i) >= 12 && geometry(i).paths >= 3 && (geometry(i).valley >= 8 || geometry(i).inns >= 1 || geometry(i).baths >= 1));
  const contextualEntries = entries.filter(i => probe[i] >= 28 && (geometry(i).inns >= 1 || geometry(i).baths >= 1));
  const spawnIndex = (contextualEntries.length ? contextualEntries : entries).slice().sort((a, b) => probe[b] - probe[a] || a - b)[0], d = distances(f, spawnIndex);
  const choose = (candidates, score, used, min = 0) => candidates.filter(i => d[i] >= min && [...used].every(j => Math.abs(i % 64 - j % 64) + Math.abs((i >> 6) - (j >> 6)) >= 8)).sort((a, b) => score(b) - score(a) || a - b)[0];
  const spring = choose(springCandidates, i => geometry(i).water + geometry(i).mineral * .2, new Set([spawnIndex]), 28), used = new Set([spawnIndex, spring]);
  const post = choose(safe.filter(i => geometry(i).inns >= 1 && geometry(i).timber >= 3 && geometry(i).paths >= 3), i => geometry(i).inns * 5 + geometry(i).paths, used); used.add(post);
  const verge = choose(safe.filter(i => geometry(i).valley >= 5 && geometry(i).paths >= 3 && geometry(i).cliffs >= 2), i => geometry(i).cliffs * 2 + geometry(i).valley * .15, used);
  if ([spawnIndex, spring, post, verge].some(i => i === undefined)) fail('onsen entry/bathing/post/valley contexts missing ' + JSON.stringify({ safe: safe.length, entries: entries.length, springs: springCandidates.length, baths: baths.length, inns: inns.length, spawnIndex, spring, post, verge }));
  const landmarkIndices = { 'spring-court': spring, 'post-yard': post, 'valley-verge': verge };
  for (const i of [spawnIndex, ...Object.values(landmarkIndices)]) f.decorationMap[i] = 0;
  const receipt = { schemaVersion: profile.schemaVersion, world: 'W04', floor, chapter: profile.chapters[floor - 1], spawnIndex, destinationIndex: spring,
    destinationLandmarkId: profile.destinationLandmarkId, landmarkAsset: profile.landmarkAsset, landmarkIndices, terrainSeal: terrainFingerprint(f), sourceSha256: digest(profile.source),
    rawSource: { pipelineId: 'PL12', resourceRef: witness.binding.sourceRef, bindingId: witness.binding.bindingId, sourceSeed: witness.sourceSeed, outputHash: rawHash(raw), roomsHash: digest(sourceRooms), pathsHash: digest(sourcePaths), nodeOrder: witness.executed.nodeOrder, work: witness.executed.budget.usage, bounds: origin },
    rawRows: Array.from({ length: 64 }, (_, y) => Array.from(raw.value.data.slice(y * 64, y * 64 + 64)).join('')), sourceRooms, sourcePaths,
    landRows: Array.from({ length: 64 }, (_, y) => Array.from(o.landMask.slice(y * 64, y * 64 + 64)).join('')),
    entry: { minimumFormalWaterDistance: 12, formalWaterDistance: waterDistance[spawnIndex], minimumFiniteBoundaryDistance: 12, finiteBoundaryDistance: boundaryDistance(spawnIndex), nearStructurePreferred: contextualEntries.length > 0, geometry: geometry(spawnIndex), rule: 'real inland PL12 path; separate macro-water and finite-boundary clearance; prefer an actual distant inn/bath context when eligible' },
    relief: { elevation: { resource: elevation.id, samples: 4096, hash: elevation.hash }, driver: { resource: driver.id, samples: 4096, hash: driver.hash }, rims: { resource: rims.id, samples: 4096, hash: rims.hash }, land: { samples: 4096, hash: digest(Array.from(o.landMask)) }, lowCount, highStart },
    sidecar, sidecarHash: digest(sidecar), authority: 'actual G19 cut/rims and PL12 source courtyards/paths; no river, sea fill, endpoint carving or repair' };
  f.compatibility = { ...f.compatibility, japaneseContent: receipt }; produced.set(f, digest(receipt)); return receipt;
}

export function verifyOnsenValley(f, profile, goal, landmarks) {
  const r = f.compatibility?.japaneseContent;
  if (!r || r.world !== 'W04' || produced.get(f) !== digest(r) || r.terrainSeal !== terrainFingerprint(f) || r.sourceSha256 !== digest(profile.source)
    || goal?.status !== 'POSTWRITE_VERIFIED' || k1FinalMapSHA(f) !== goal.finalMapSHA || goal.spawn.y * 64 + goal.spawn.x !== r.spawnIndex || goal.target.y * 64 + goal.target.x !== r.destinationIndex) fail('onsen source/relief/terrain/goal parent changed');
  if (r.rawRows.length !== 64 || r.rawRows.some(row => !/^[01]{64}$/.test(row))) fail('invalid PL12 Raw mask witness');
  const data = Uint8Array.from(r.rawRows.join(''), Number);
  if (r.landRows.length !== 64 || r.landRows.some(row => !/^[01]{64}$/.test(row))) fail('G19 entry land witness shape changed');
  const land = Uint8Array.from(r.landRows.join(''), Number);
  if (digest(Array.from(land)) !== r.relief.land.hash || formalWaterDistance(land)[r.spawnIndex] < 12 || Math.min(r.spawnIndex % 64, 63 - r.spawnIndex % 64, r.spawnIndex >> 6, 63 - (r.spawnIndex >> 6)) < 12 || r.entry.formalWaterDistance < 12 || r.entry.finiteBoundaryDistance < 12) fail('onsen entry left its real inland valley context');
  if (rawHash({ type: 'binary-mask', value: { bounds: r.rawSource.bounds, width: 64, height: 64, data } }) !== r.rawSource.outputHash
    || digest(r.sourceRooms) !== r.rawSource.roomsHash || digest(r.sourcePaths) !== r.rawSource.pathsHash || digest(r.sidecar) !== r.sidecarHash) fail('PL12 rooms/paths/layout witness changed');
  verifySourceGraph({ value: { bounds: r.rawSource.bounds, data } }, r.sourceRooms, r.sourcePaths);
  const sc = r.sidecar, d = distances(f, r.spawnIndex), props = new Set(sc.props.map(p => p.index)), counts = {}, biomes = new Map();
  if (!sc.baths.length || !sc.inns.length || sc.sourceLaneCells.length < 30 || Object.values(r.relief).filter(v => typeof v === 'object').some(v => v.samples !== 4096)) fail('onsen physical contexts or G19 samples missing');
  for (const site of [...sc.baths, ...sc.inns]) { const source = r.sourceRooms.value.items.find(room => room.id === site.id); if (!source || digest(source.bounds) !== digest(site.rawBounds) || site.bounds.x !== source.bounds.x - r.rawSource.bounds.x || site.bounds.y !== source.bounds.y - r.rawSource.bounds.y || site.bounds.width !== source.bounds.width || site.bounds.height !== source.bounds.height) fail('court lost genuine scattered footprint'); }
  for (const bath of sc.baths) { if (bath.waterCells.some(i => wall(f, i) !== 'surface-shallow-water-as-wall') || bath.rimCells.some(i => !open(f, i) || ground(f, i) !== 'surface-polished-stone' || d[i] < 0)) fail('actual bathing water or mineral rim erased'); }
  for (const inn of sc.inns) { if (!data[inn.entrance.exterior] || inn.wallCells.some(i => wall(f, i) !== 'wall-wood') || inn.interiorCells.some(i => !f.floorMask[i] || f.wallMask[i] || !props.has(i) && (!open(f, i) || d[i] < 0)) || inn.doors.some(i => !open(f, i))) fail('actual inn wall/veranda/path relation erased'); }
  for (const i of sc.sourceLaneCells) if (!data[i] || !open(f, i) || ground(f, i) !== 'surface-cobblestone') fail('real PL12 exterior footpath erased');
  for (const i of sc.cliffCells) if (wall(f, i) !== 'wall-cliff-rock') fail('G19 admitted geological scarp erased');
  for (const prop of sc.props) if (f.objectBindings[f.objectMap[prop.index]]?.asset !== prop.asset || !f.objectCollisionMask[prop.index]) fail('real optional inn furnishing erased');
  for (let i = 0; i < 4096; i++) if (open(f, i)) { const material = ground(f, i); counts[material] = (counts[material] || 0) + 1; biomes.set(f.biomeMap[i], (biomes.get(f.biomeMap[i]) || 0) + 1); }
  const total = [...biomes.values()].reduce((a, b) => a + b, 0); if (biomes.size < 3 || [...biomes.values()].some(n => n / total < .03)) fail('onsen valley/yard/slope Biomes lost extent');
  const places = profile.places.map(place => { const i = r.landmarkIndices[place.id], geometry = onsenGeometry(f, i, sc), asset = f.objectBindings[f.objectMap[i]]?.asset, record = landmarks?.landmarks?.find(row => row.id === place.id);
    if (!Number.isSafeInteger(i) || !open(f, i) || d[i] < 0 || asset !== place.asset || !record?.reachable) fail('onsen place missing/unreachable: ' + place.id);
    if (place.id === 'spring-court' && (geometry.water < 1 || geometry.mineral < 4 || geometry.paths < 3 || geometry.baths < 1)
      || place.id === 'post-yard' && (geometry.inns < 1 || geometry.timber < 3 || geometry.paths < 3)
      || place.id === 'valley-verge' && (geometry.valley < 5 || geometry.paths < 3 || geometry.cliffs < 2)) fail('onsen place detached from actual context: ' + place.id);
    return { id: place.id, nameJa: place.nameJa, index: i, distance: d[i], asset, geometry }; });
  return { status: 'POSTWRITE_VERIFIED', world: r.world, floor: r.floor, chapter: r.chapter, terrainSeal: r.terrainSeal, sourceSha256: r.sourceSha256, finalMapSha256: goal.finalMapSHA,
    places, grounds: counts, biomeCount: biomes.size, biomeShares: Object.fromEntries([...biomes].map(([id, n]) => [id, n / total])), bathCount: sc.baths.length, poolCells: sc.baths.reduce((n, b) => n + b.waterCells.length, 0), innCount: sc.inns.length, pathCells: sc.sourceLaneCells.length, cliffCells: sc.cliffCells.length, furnishingCount: sc.props.length, sourceRoomCount: sc.sourceRoomCount, eligibleRoomCount: sc.eligibleRoomCount, entry: r.entry, relief: r.relief, rawSource: r.rawSource };
}
