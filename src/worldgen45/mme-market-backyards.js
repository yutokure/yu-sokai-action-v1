// Organic G34 districts with actual PL11 public spines, open shop wings and
// back-door gardens. No endpoint-directed street or source replacement.
import { normalizeBinding } from '../core-visuals/bindings.js';
import { canonicalMMESerialize, mmeSha256Hex } from './mme-contract.js';
import { k1FinalMapSHA } from './mme-k1-execution.js';
import { palette, paint, hash, writable, open, biomeOwners, distances, terrainFingerprint } from './mme-nature-fields.js';

const digest = value => mmeSha256Hex(canonicalMMESerialize(value));
const seals = new WeakMap();
const fail = message => { const e = Error(message); e.code = 'E_JAPANESE_CONTENT'; throw e; };
const adjacent = i => [i % 64 ? i - 1 : -1, i % 64 < 63 ? i + 1 : -1, i >= 64 ? i - 64 : -1, i < 4032 ? i + 64 : -1].filter(i => i >= 0);
const cellsOf = b => { const a = []; for (let y = b.y; y < b.y + b.height; y++) for (let x = b.x; x < b.x + b.width; x++) a.push(y * 64 + x); return a; };
const around = (i, radius) => cellsOf({ x: Math.max(0, i % 64 - radius), y: Math.max(0, (i >> 6) - radius), width: Math.min(63, i % 64 + radius) - Math.max(0, i % 64 - radius) + 1, height: Math.min(63, (i >> 6) + radius) - Math.max(0, (i >> 6) - radius) + 1 });
const material = (f, i) => f.floorBindings[f.floorMaterialMap[i]]?.material;
const wall = (f, i) => f.wallMask[i] ? f.wallBindings[f.wallMaterialMap[i]]?.material : null;
const rawHash = r => digest({ type: r.type, bounds: r.value.bounds, width: r.value.width, height: r.value.height, data: Array.from(r.value.data) });
const contains = (b, x, y) => x >= b.x && y >= b.y && x < b.x + b.width && y < b.y + b.height;
function components(f) {
  const seen = new Uint8Array(4096), out = [];
  for (let i = 0; i < 4096; i++) if (open(f, i) && !seen[i]) { const q = [i]; seen[i] = 1; for (let n = 0; n < q.length; n++) for (const j of adjacent(q[n])) if (open(f, j) && !seen[j]) { seen[j] = 1; q.push(j); } out.push(q); }
  return out.sort((a, b) => b.length - a.length || a[0] - b[0]);
}
function connected(f, domain) { const left = domain.filter(i => open(f, i)); if (!left.length) return false; const d = distances(f, left[0]); return left.every(i => d[i] >= 0); }
function coastDistance(land) { const d = new Int16Array(4096).fill(128), q = []; for (let i = 0; i < 4096; i++) if (!land[i]) { d[i] = 0; q.push(i); } for (let n = 0; n < q.length; n++) for (const j of adjacent(q[n])) if (d[j] > d[q[n]] + 1) { d[j] = d[q[n]] + 1; q.push(j); } return d; }
function objectIndex(f, asset) { const binding = normalizeBinding('object', { asset, collision: 'blocking' }); if (!f.objectBindings.length) f.objectBindings.push(null); let i = f.objectBindings.findIndex((v, n) => n && JSON.stringify(v) === JSON.stringify(binding)); if (i < 0) { if (f.objectBindings.length >= 256) fail('market object binding budget'); i = f.objectBindings.length; f.objectBindings.push(binding); } return i; }

export function readMarketSource(raw, packed) {
  if (raw?.type !== 'tile-map' || packed?.type !== 'room-set' || raw.value.data.length !== 4096 || raw.value.width !== 64 || raw.value.height !== 64
    || packed.value.algorithm !== 'weighted-bsp' || packed.value.items.length < 2 || packed.value.items.length > 24 || raw.value.algorithm !== 'room-corridor'
    || raw.value.corridorWidth !== 2 || raw.value.corridorEdges.length < packed.value.items.length - 1) fail('actual bounded weighted-BSP/room-corridor source required');
  const exactWidth = raw.value.algorithmVersion === 'room-corridor-v2';
  if (raw.value.algorithmVersion !== undefined && !exactWidth || exactWidth && (raw.value.corridorAlignment !== 'positive-axis-square-caps' || raw.value.corridorOffsets?.lower !== 0 || raw.value.corridorOffsets?.upper !== 1)) fail('unsupported market corridor ABI/alignment');
  const corridorMask = exactWidth ? new Uint8Array(4096) : null;
  const bounds = raw.value.bounds, roomMask = new Uint8Array(4096), spine = new Uint8Array(4096), reconstructed = new Uint8Array(4096), byId = new Map(packed.value.items.map(r => [r.id, r]));
  for (const room of packed.value.items) {
    const b = room.bounds, p = room.partition;
    if (!p || b.x !== p.x + 1 || b.y !== p.y + 1 || b.width !== p.width - 2 || b.height !== p.height - 2) fail('actual weighted-BSP inset/partition relationship changed');
    for (let y = b.y; y < b.y + b.height; y++) for (let x = b.x; x < b.x + b.width; x++) { if (!contains(bounds, x, y)) fail('source room outside actual bounds'); reconstructed[(y - bounds.y) * 64 + x - bounds.x] = roomMask[(y - bounds.y) * 64 + x - bounds.x] = 1; }
  }
  const markExact = (x, y) => { if (contains(bounds, x, y)) { const i = (y - bounds.y) * 64 + x - bounds.x; reconstructed[i] = corridorMask[i] = 1; } };
  for (const edge of raw.value.corridorEdges) {
    if (!byId.has(edge.fromRoom) || !byId.has(edge.toRoom) || digest(edge.points[0]) !== digest(byId.get(edge.fromRoom).center) || digest(edge.points.at(-1)) !== digest(byId.get(edge.toRoom).center)) fail('real corridor endpoints changed');
    for (let n = 1; n < edge.points.length; n++) {
      let { x, y } = edge.points[n - 1]; const to = edge.points[n];
      if (![x, y, to.x, to.y].every(Number.isSafeInteger) || x !== to.x && y !== to.y || Math.abs(x - to.x) + Math.abs(y - to.y) > 126) fail('source corridor is not a bounded orthogonal segment');
      for (;;) { if (!contains(bounds, x, y)) fail('source corridor escapes bounds'); const i = (y - bounds.y) * 64 + x - bounds.x; reconstructed[i] = spine[i] = 1; if (exactWidth) { markExact(x, y); markExact(x + Number(edge.points[n - 1].x === to.x), y + Number(edge.points[n - 1].y === to.y)); } if (x === to.x && y === to.y) break; x += Math.sign(to.x - x); y += Math.sign(to.y - y); }
    }
    if (exactWidth) for (const point of edge.points) for (let dy = 0; dy <= 1; dy++) for (let dx = 0; dx <= 1; dx++) markExact(point.x + dx, point.y + dy);
  }
  if (reconstructed.some((v, i) => v !== raw.value.data[i])) fail(exactWidth ? 'actual room raster and exact width-two corridor union disagree' : 'actual room raster and one-cell corridor union disagree');
  const probes = [];
  for (let i = 65; i < 4031; i++) if (spine[i] && !roomMask[i] && i % 64 > 0 && i % 64 < 63) {
    if (spine[i - 64] && spine[i + 64] && !raw.value.data[i - 1] && !raw.value.data[i + 1]) probes.push({ index: i, axis: 'vertical', observedWidth: 1 });
    else if (spine[i - 1] && spine[i + 1] && !raw.value.data[i - 64] && !raw.value.data[i + 64]) probes.push({ index: i, axis: 'horizontal', observedWidth: 1 });
  }
  if (exactWidth) return { spine, roomMask, corridorMask, width: { requestedMetadataWidth: 2, observedReconstructedWidth: 2, reconstructionHash: digest(Array.from(reconstructed)), explanation: 'room-corridor-v2 actual width-two footprint; legacy public-shoulder correction is disabled' } };
  if (!probes.length) fail('actual external one-cell corridor witness missing');
  return { spine, roomMask, width: { requestedMetadataWidth: 2, observedReconstructedWidth: 1, isolatedProbes: probes.slice(0, 32), allIsolatedProbeCount: probes.length, reconstructionHash: digest(Array.from(reconstructed)), explanation: 'Known #157; final public shoulder is a separate World projection, not Raw width2' } };
}

export function marketGeometry(f, i, sc) {
  const area = new Set(around(i, 6));
  return { street: sc.streetCells.filter(j => area.has(j)).length, shops: sc.shops.filter(b => b.frontCells.some(j => area.has(j))).length,
    fronts: sc.shops.reduce((n, b) => n + b.frontCells.filter(j => area.has(j)).length, 0), gardens: sc.gardenCells.filter(j => area.has(j) && open(f, j)).length,
    rearDoors: sc.shops.filter(b => area.has(b.rearDoor)).length, terrace: sc.terraceCells.filter(j => area.has(j)).length };
}

export function produceMarketBackyards(f, o) {
  const { profile, floor, seed } = o, w = o.typedSource, raw = w?.executed?.outputs?.map, packed = w?.executed?.outputs?.rooms;
  const boundedRearPlot = profile.source.projectionRevision === 'pl11-market-backyards-v2';
  if (f.bounds.width !== 64 || f.bounds.height !== 64 || ![1, 2, 3].includes(floor) || w?.binding?.bindingId !== profile.source.bindingId || w.binding.sourceRef !== profile.source.resourceRef || w.executed.nodeOrder.join(',') !== 'bsp,corridor') fail('W05 real PL11 binding/order required');
  const source = readMarketSource(raw, packed), read = suffix => { const row = Object.entries(o.view.fields).find(([id]) => id.endsWith(suffix)), data = row?.[1]?.snapshot?.value?.data; if (data?.length !== 4096 || Array.from(data).some(v => !Number.isFinite(v))) fail('actual G34 field missing: ' + suffix); return { resource: row[0], data, samples: 4096, hash: digest(Array.from(data)) }; };
  if (boundedRearPlot && !source.corridorMask) fail('successor market projection requires actual width-two Raw');
  const elevation = read('-elevation'), moisture = read('-moisture'), driver = read('-x-driver'), stairs = read('-x-stairs');
  const initialBiomes = Uint16Array.from(f.biomeMap), owned = Array.from({ length: 4096 }, (_, i) => i).filter(i => writable(f, o, i));
  const p = palette(f), street = p.ground('surface-cobblestone'), timber = p.ground('surface-wood-floor'), garden = p.ground('surface-moss'), dirt = p.ground('surface-dirt'), grass = p.ground('surface-grass'), rock = p.ground('surface-rough-rock'), wood = p.wall('wall-wood'), hedge = p.wall('surface-dense-forest-as-wall'), bank = p.wall('wall-earth-bank');
  const owners = biomeOwners(f, ['village-yard', 'cultivated-slope', 'riparian-bank']);
  for (const i of owned) paint(f, i, initialBiomes[i] === owners['village-yard'] ? dirt : initialBiomes[i] === owners['cultivated-slope'] ? grass : rock);
  const major = components(f)[0] || [], domain = new Set(major), publicMask = new Uint8Array(4096);
  for (const i of owned) if ((source.corridorMask || source.spine)[i] && domain.has(i)) publicMask[i] = 1;
  for (const i of owned) if (publicMask[i]) { f.floorMaterialMap[i] = street; f.biomeMap[i] = owners['village-yard']; }
  const shops = [], gardenCells = [], used = new Set(), origin = raw.value.bounds, maxLength = 8, length = 2 + floor * 2;
  const save = cells => cells.map(i => ({ i, fm: f.floorMaterialMap[i], wm: f.wallMaterialMap[i], floor: f.floorMask[i], wall: f.wallMask[i], biome: f.biomeMap[i] }));
  const restore = rows => { for (const r of rows) { f.floorMaterialMap[r.i] = r.fm; f.wallMaterialMap[r.i] = r.wm; f.floorMask[r.i] = r.floor; f.wallMask[r.i] = r.wall; f.biomeMap[r.i] = r.biome; } };
  let evaluatedCandidates = 0, rearPlotTests = 0;
  for (const room of packed.value.items) {
    const b = { ...room.bounds, x: room.bounds.x - origin.x, y: room.bounds.y - origin.y }, partition = { ...room.partition, x: room.partition.x - origin.x, y: room.partition.y - origin.y }, candidates = [];
    for (const axis of ['vertical', 'horizontal']) {
      const fixedStart = axis === 'vertical' ? b.x : b.y, fixedEnd = fixedStart + (axis === 'vertical' ? b.width : b.height), from = axis === 'vertical' ? b.y : b.x, end = from + (axis === 'vertical' ? b.height : b.width);
      for (let fixed = fixedStart; fixed < fixedEnd; fixed++) for (let start = from; start + maxLength <= end; start++) {
        const index = n => axis === 'vertical' ? n * 64 + fixed : fixed * 64 + n;
        if (!Array.from({ length: maxLength }, (_, n) => index(start + n)).every(i => source.spine[i])) continue;
        for (const sign of [-1, 1]) {
         for (const span of boundedRearPlot ? [8, 7, 6, 5, 4] : [maxLength]) for (let shift = 0; shift <= maxLength - span; shift++) {
          const segmentStart = start + shift;
          const front = fixed + (source.corridorMask && sign > 0 ? 2 : sign), rearEdge = sign > 0 ? Math.min(60, (axis === 'vertical' ? partition.x + partition.width : partition.y + partition.height) - 1) : Math.max(3, axis === 'vertical' ? partition.x : partition.y), total = (rearEdge - front) * sign + 1, depth = Math.min(4, total - 1);
          if (depth < 2) continue;
          const perpendicular = sign > 0 ? front : front - depth + 1, gardenStart = sign > 0 ? front + depth : rearEdge, gardenWidth = total - depth;
          const box = axis === 'vertical' ? { x: perpendicular, y: segmentStart, width: depth, height: span } : { x: segmentStart, y: perpendicular, width: span, height: depth };
          let yard = axis === 'vertical' ? { x: gardenStart, y: segmentStart, width: gardenWidth, height: span } : { x: segmentStart, y: gardenStart, width: span, height: gardenWidth };
          let admittedRearEdge = rearEdge, admittedGardenWidth = gardenWidth;
          evaluatedCandidates++;
          if (boundedRearPlot) {
            // A genuine width-two corridor/cap can cross the far edge of a BSP
            // ward. The genuine eight-cell source run remains the authority;
            // its shop frontage and contiguous rear garden stop at real public
            // or Host ownership boundaries. A wing has at least four cells of
            // frontage and grows only inside that lawful source-derived parcel.
            let admitted = false;
            for (let width = gardenWidth; width >= 1; width--) {
              rearPlotTests++;
              const edge = front + sign * (depth + width - 1), from = sign > 0 ? front + depth : edge;
              const candidate = axis === 'vertical' ? { x: from, y: segmentStart, width, height: span } : { x: segmentStart, y: from, width: span, height: width };
              if (![...cellsOf(box), ...cellsOf(candidate)].every(i => writable(f, o, i) && domain.has(i) && open(f, i) && !publicMask[i] && !used.has(i))) continue;
              yard = candidate; admittedRearEdge = edge; admittedGardenWidth = width; admitted = true; break;
            }
            if (!admitted) continue;
          }
          const all = [...cellsOf(box), ...cellsOf(yard)];
          if (!all.every(i => writable(f, o, i) && domain.has(i) && open(f, i) && !publicMask[i] && !used.has(i))) continue;
          const centerIndex = index(start + 4), score = depth * 2 + admittedGardenWidth + moisture.data[centerIndex] * 2 + initialBiomes[centerIndex] * .05 + hash(start + fixed * 64, room.area, seed) * 2 - Math.abs(driver.data[centerIndex] - .5) + (boundedRearPlot ? span : 0);
          candidates.push({ roomId: room.id, rawBounds: room.bounds, rawPartition: room.partition, axis, sign, front, rearEdge: admittedRearEdge, depth, maxBox: box, maxYard: yard, sourceLine: { fixed, start, length: maxLength }, ...(boundedRearPlot ? { admittedSpan: { start: segmentStart, length: span } } : {}), score });
         }
        }
      }
    }
    candidates.sort((a, b) => b.score - a.score || a.sourceLine.start - b.sourceLine.start || a.front - b.front);
    for (const c of candidates) {
      const span = c.admittedSpan?.length || maxLength, wingLength = Math.min(length, span), offset = Math.floor((span - wingLength) / 2), box = { ...c.maxBox }, yard = { ...c.maxYard };
      if (c.axis === 'vertical') { box.y += offset; yard.y += offset; box.height = yard.height = wingLength; } else { box.x += offset; yard.x += offset; box.width = yard.width = wingLength; }
      const shopCells = cellsOf(box), yards = cellsOf(yard), all = [...shopCells, ...yards], old = save(all), frontCells = shopCells.filter(i => (c.axis === 'vertical' ? i % 64 : i >> 6) === c.front), back = c.front + c.sign * (c.depth - 1), rearDoor = c.axis === 'vertical' ? (box.y + Math.floor(wingLength / 2)) * 64 + back : back * 64 + box.x + Math.floor(wingLength / 2), walls = shopCells.filter(i => !frontCells.includes(i) && i !== rearDoor && ((c.axis === 'vertical' ? i % 64 : i >> 6) === back || (c.axis === 'vertical' ? i >> 6 : i % 64) === (c.axis === 'vertical' ? box.y : box.x) || (c.axis === 'vertical' ? i >> 6 : i % 64) === (c.axis === 'vertical' ? box.y + box.height - 1 : box.x + box.width - 1))), gardenWidth = c.axis === 'vertical' ? yard.width : yard.height,
        fences = yards.filter(i => gardenWidth > 1 ? (c.axis === 'vertical' ? i % 64 : i >> 6) === c.rearEdge
          : (c.axis === 'vertical' ? i >> 6 : i % 64) === (c.axis === 'vertical' ? yard.y : yard.x) || (c.axis === 'vertical' ? i >> 6 : i % 64) === (c.axis === 'vertical' ? yard.y + yard.height - 1 : yard.x + yard.width - 1));
      for (const i of shopCells) { paint(f, i, timber, walls.includes(i) ? wood : 0); f.biomeMap[i] = owners['village-yard']; }
      for (const i of yards) { paint(f, i, garden, fences.includes(i) ? hedge : 0); f.biomeMap[i] = owners['cultivated-slope']; }
      if (!connected(f, major)) { restore(old); continue; }
      const exteriorCells = frontCells.map(i => c.axis === 'vertical' ? i - c.sign : i - c.sign * 64);
      if (!exteriorCells.every(i => publicMask[i] && open(f, i))) { restore(old); continue; }
      const rearExterior = c.axis === 'vertical' ? rearDoor + c.sign : rearDoor + c.sign * 64;
      if (!open(f, rearExterior)) { restore(old); continue; }
      shops.push({ ...c, box, yard, shopCells, frontCells, walls, fences, rearDoor, rearExterior, exteriorCells, gardenCells: yards.filter(i => !fences.includes(i)) });
      gardenCells.push(...yards.filter(i => !fences.includes(i))); for (const i of [...cellsOf(c.maxBox), ...cellsOf(c.maxYard)]) used.add(i); break;
    }
  }
  // A rear garden is the real remaining rear half of a BSP ward, rather than
  // a tiny ornamental stamp. Thin parcels naturally produce long garden strips.
  for (const shop of shops) {
    const partition = { ...shop.rawPartition, x: shop.rawPartition.x - origin.x, y: shop.rawPartition.y - origin.y }, back = shop.front + shop.sign * (shop.depth - 1);
    shop.rearPlotCells = cellsOf(partition).filter(i => writable(f, o, i) && domain.has(i) && open(f, i) && !publicMask[i] && !shop.shopCells.includes(i) && ((shop.axis === 'vertical' ? i % 64 : i >> 6) - back) * shop.sign > 0);
    for (const i of shop.rearPlotCells) { f.floorMaterialMap[i] = garden; f.biomeMap[i] = owners['cultivated-slope']; used.add(i); if (!gardenCells.includes(i)) gardenCells.push(i); }
  }
  // Wider courts are admitted only after real narrow wards retain their fronts
  // and rear strips; the actual Raw spine remains one cell wide (#157).
  if (!source.corridorMask) for (const i of owned) if (source.spine[i] && domain.has(i)) for (const j of adjacent(i)) if (writable(f, o, j) && domain.has(j) && !used.has(j) && open(f, j)) { publicMask[j] = 1; f.floorMaterialMap[j] = street; f.biomeMap[j] = owners['village-yard']; }
  const terraceCells = [];
  for (const i of owned) if (!publicMask[i] && !used.has(i) && Math.max(...adjacent(i).map(j => Math.abs(stairs.data[i] - stairs.data[j]))) > .12 && hash(i, 5107, seed) < [.12, .42, .82][floor - 1]) {
    const neighbors = adjacent(i).filter(j => open(f, j)), area = new Set(around(i, 2)), seen = new Set(neighbors.slice(0, 1)), q = [...seen];
    for (let n = 0; n < q.length; n++) for (const j of adjacent(q[n])) if (j !== i && area.has(j) && open(f, j) && !seen.has(j)) { seen.add(j); q.push(j); }
    if (neighbors.every(j => seen.has(j))) { paint(f, i, rock, bank); terraceCells.push(i); }
  }
  const stalls = [], stallBinding = objectIndex(f, 'core:obstacle-market-stall');
  for (const shop of shops) for (const i of [shop.frontCells[0], shop.frontCells.at(-1)]) {
    if (!open(f, i) || i === shop.rearDoor) continue;
    f.objectMap[i] = stallBinding; f.objectCollisionMask[i] = 1;
    if (!connected(f, major)) { f.objectMap[i] = 0; f.objectCollisionMask[i] = 0; continue; }
    shop.stallIndex = i; stalls.push({ index: i, roomId: shop.roomId, asset: 'core:obstacle-market-stall' }); break;
  }
  const props = [], crates = objectIndex(f, 'core:obstacle-crate-stack'), screen = objectIndex(f, 'core:obstacle-bamboo-screen');
  for (const i of gardenCells) {
    if (!open(f, i) || hash(i, 5117, seed) > .012 + floor * .006 || shops.some(shop => around(shop.rearDoor, 2).includes(i)) || !adjacent(i).some(j => f.wallMask[j])) continue;
    f.objectMap[i] = hash(i, 5119, seed) < .5 ? crates : screen; f.objectCollisionMask[i] = 1;
    if (!connected(f, major)) { f.objectMap[i] = 0; f.objectCollisionMask[i] = 0; continue; }
    props.push({ index: i, asset: f.objectBindings[f.objectMap[i]].asset });
  }
  const streetCells = owned.filter(i => publicMask[i] && open(f, i)), sc = { schemaVersion: 't05-pl11-market-layout-v1', shops, streetCells, gardenCells, terraceCells, stalls, props, evaluatedCandidates, sourceRoomCount: packed.value.items.length, landAdmittedRooms: shops.length,
    ...(boundedRearPlot ? { projection: { revision: profile.source.projectionRevision, sourceRunLength: maxLength, minimumFrontage: 4, candidateSpans: [8, 7, 6, 5, 4], rearPlotTests } } : {}) };
  if (shops.length < 2 || stalls.length < 2 || streetCells.length < 80 || gardenCells.length < 8) fail('real PL11 shops/street/rear gardens insufficient ' + JSON.stringify({ shops: shops.length, stalls: stalls.length, street: streetCells.length, garden: gardenCells.length, candidates: evaluatedCandidates }));
  const waterDistance = coastDistance(o.landMask), boundary = i => Math.min(i % 64, 63 - i % 64, i >> 6, 63 - (i >> 6)), safe = major.filter(i => open(f, i) && writable(f, o, i) && adjacent(i).every(j => open(f, j))), cache = new Map(), geometry = i => { if (!cache.has(i)) cache.set(i, marketGeometry(f, i, sc)); return cache.get(i); };
  const entries = safe.filter(i => publicMask[i] && waterDistance[i] >= 12 && boundary(i) >= 12 && geometry(i).street >= 5 && geometry(i).shops >= 1);
  if (!entries.length) fail('market needs actual inland shop-front entry');
  const spawnIndex = entries.slice().sort((a, b) => hash(a, 5111, seed) - hash(b, 5111, seed) || a - b)[0], d = distances(f, spawnIndex);
  const choose = (values, score, used, minimum = 0) => values.filter(i => d[i] >= minimum && [...used].every(j => Math.abs(i % 64 - j % 64) + Math.abs((i >> 6) - (j >> 6)) >= 8)).sort((a, b) => score(b) - score(a) || a - b)[0];
  const primary = choose(safe.filter(i => geometry(i).street >= 5 && geometry(i).shops >= 1), i => geometry(i).fronts + geometry(i).street * .1, new Set([spawnIndex]), 28), usedPlaces = new Set([spawnIndex, primary]);
  const rear = choose(safe.filter(i => geometry(i).gardens >= 3 && geometry(i).rearDoors >= 1), i => geometry(i).gardens + geometry(i).rearDoors * 3, usedPlaces); usedPlaces.add(rear);
  const verge = choose(safe.filter(i => geometry(i).street >= 3 && (geometry(i).terrace >= 1 || elevation.data[i] > .45)), i => geometry(i).terrace * 2 + elevation.data[i] * 8 + geometry(i).street * .05, usedPlaces);
  if ([primary, rear, verge].some(i => i === undefined)) fail('market street/rear garden/terrace context unreachable');
  const landmarkIndices = { 'market-court': primary, 'rear-garden': rear, 'terrace-alley': verge }; for (const i of [spawnIndex, ...Object.values(landmarkIndices)]) f.decorationMap[i] = 0;
  const receipt = { schemaVersion: profile.schemaVersion, world: 'W05', floor, chapter: profile.chapters[floor - 1], spawnIndex, destinationIndex: primary, destinationLandmarkId: profile.destinationLandmarkId, landmarkAsset: profile.landmarkAsset, landmarkIndices,
    terrainSeal: terrainFingerprint(f), sourceSha256: digest(profile.source), rawSource: { pipelineId: 'PL11', resourceRef: w.binding.sourceRef, bindingId: w.binding.bindingId, sourceSeed: w.sourceSeed, outputHash: rawHash(raw), roomsHash: digest(packed), bounds: origin, nodeOrder: w.executed.nodeOrder, work: w.executed.budget.usage, corridorWidth: source.width, ...(raw.value.algorithmVersion ? { algorithmVersion: raw.value.algorithmVersion, corridorAlignment: raw.value.corridorAlignment, corridorOffsets: raw.value.corridorOffsets } : {}) },
    rawRows: Array.from({ length: 64 }, (_, y) => Array.from(raw.value.data.slice(y * 64, y * 64 + 64)).join('')), sourceRooms: packed, sourceEdges: raw.value.corridorEdges,
    landRows: Array.from({ length: 64 }, (_, y) => Array.from(o.landMask.slice(y * 64, y * 64 + 64), Number).join('')),
    relief: Object.fromEntries([['elevation', elevation], ['moisture', moisture], ['driver', driver], ['stairs', stairs]].map(([key, v]) => [key, { resource: v.resource, samples: v.samples, hash: v.hash }])),
    formalDistricts: { initialBiomeHash: digest(Array.from(initialBiomes)), counts: Object.fromEntries([...new Set(initialBiomes)].map(id => [id, Array.from(initialBiomes).filter(v => v === id).length])) }, sidecar: sc, sidecarHash: digest(sc),
    entry: { formalWaterDistance: waterDistance[spawnIndex], finiteBoundaryDistance: boundary(spawnIndex), geometry: geometry(spawnIndex) }, authority: source.corridorMask ? 'Actual G34 Voronoi/terrace inputs and genuine width-two room-corridor-v2 source; public corridor footprint reused without legacy shoulder widening' : 'Actual G34 Voronoi/terrace inputs and genuine weighted-BSP/corridor source; authored one-to-three-cell public projection, no sea fill or endpoint repair' };
  f.compatibility = { ...f.compatibility, japaneseContent: receipt }; seals.set(f, digest(receipt)); return receipt;
}

export function verifyMarketBackyards(f, profile, goal, landmarks) {
  const r = f.compatibility?.japaneseContent;
  if (!r || r.world !== 'W05' || seals.get(f) !== digest(r) || r.terrainSeal !== terrainFingerprint(f) || r.sourceSha256 !== digest(profile.source) || goal?.status !== 'POSTWRITE_VERIFIED' || k1FinalMapSHA(f) !== goal.finalMapSHA || goal.spawn.y * 64 + goal.spawn.x !== r.spawnIndex || goal.target.y * 64 + goal.target.x !== r.destinationIndex) fail('market source/physical/objective parent changed');
  if (r.rawRows.length !== 64 || r.rawRows.some(row => !/^[01]{64}$/.test(row))) fail('market Raw witness shape');
  const data = Uint8Array.from(r.rawRows.join(''), Number), raw = { type: 'tile-map', value: { bounds: r.rawSource.bounds, width: 64, height: 64, data, algorithm: 'room-corridor', corridorWidth: 2, corridorEdges: r.sourceEdges, ...(r.rawSource.algorithmVersion ? { algorithmVersion: r.rawSource.algorithmVersion, corridorAlignment: r.rawSource.corridorAlignment, corridorOffsets: r.rawSource.corridorOffsets } : {}) } };
  const source = readMarketSource(raw, r.sourceRooms);
  if (rawHash(raw) !== r.rawSource.outputHash || digest(r.sourceRooms) !== r.rawSource.roomsHash || digest(r.sidecar) !== r.sidecarHash || digest(source.width) !== digest(r.rawSource.corridorWidth)) fail('actual market Raw/rooms/layout witness changed');
  const sc = r.sidecar, d = distances(f, r.spawnIndex), biomes = new Map(), grounds = {}, props = new Set(sc.props.map(p => p.index)), stalls = new Set(sc.stalls.map(p => p.index));
  if (sc.shops.length < 2 || sc.streetCells.length < 80 || sc.gardenCells.length < 8) fail('market actual land uses lost');
  for (const shop of sc.shops) {
    const room = r.sourceRooms.value.items.find(row => row.id === shop.roomId);
    if (!room || digest(room.bounds) !== digest(shop.rawBounds) || digest(room.partition) !== digest(shop.rawPartition)) fail('market wing lost actual BSP ward');
    if (profile.source.projectionRevision === 'pl11-market-backyards-v2') {
      const partition = { ...room.partition, x: room.partition.x - r.rawSource.bounds.x, y: room.partition.y - r.rawSource.bounds.y }, b = { ...room.bounds, x: room.bounds.x - r.rawSource.bounds.x, y: room.bounds.y - r.rawSource.bounds.y }, line = shop.sourceLine, span = shop.admittedSpan;
      const lineCells = Array.from({ length: 8 }, (_, n) => shop.axis === 'vertical' ? (line.start + n) * 64 + line.fixed : line.fixed * 64 + line.start + n);
      if (line.length !== 8 || !lineCells.every(i => source.spine[i] && contains(b, i % 64, i >> 6)) || !span || span.length < 4 || span.length > 8 || span.start < line.start || span.start + span.length > line.start + 8
        || [...cellsOf(shop.maxBox), ...cellsOf(shop.maxYard)].some(i => !contains(partition, i % 64, i >> 6))
        || (shop.axis === 'vertical' ? shop.box.height : shop.box.width) !== Math.min(2 + 2 * r.floor, span.length)) fail('successor market parcel lost its actual source run/ward capacity');
    }
    if (shop.walls.some(i => wall(f, i) !== 'wall-wood') || shop.fences.some(i => wall(f, i) !== 'surface-dense-forest-as-wall') || shop.frontCells.some(i => material(f, i) !== 'surface-wood-floor' || !stalls.has(i) && (!open(f, i) || d[i] < 0)) || shop.frontCells.filter(i => open(f, i)).length < 3 || !open(f, shop.rearDoor) || !open(f, shop.rearExterior) || d[shop.rearExterior] < 0) fail('actual shop front/back door/fence erased');
    if (shop.exteriorCells.some(i => !open(f, i) || material(f, i) !== 'surface-cobblestone') || shop.gardenCells.some(i => !props.has(i) && (!open(f, i) || material(f, i) !== 'surface-moss' || d[i] < 0))) fail('public/private access relation erased');
    if (shop.rearPlotCells.some(i => !contains({ ...room.partition, x: room.partition.x - r.rawSource.bounds.x, y: room.partition.y - r.rawSource.bounds.y }, i % 64, i >> 6) || material(f, i) !== 'surface-moss' || !props.has(i) && (!open(f, i) || d[i] < 0))) fail('actual rear plot lost its source ward');
  }
  for (const i of sc.streetCells) if (!open(f, i) || material(f, i) !== 'surface-cobblestone') fail('real public lane erased');
  for (const i of sc.terraceCells) if (wall(f, i) !== 'wall-earth-bank') fail('actual G34 terrace bank erased');
  for (const prop of sc.props) if (!f.objectCollisionMask[prop.index] || f.objectBindings[f.objectMap[prop.index]]?.asset !== prop.asset) fail('actual optional garden goods erased');
  if (sc.stalls.length < 2) fail('actual market trade fixtures missing');
  for (const stall of sc.stalls) if (!f.objectCollisionMask[stall.index] || f.objectBindings[f.objectMap[stall.index]]?.asset !== stall.asset) fail('actual market counter erased');
  for (let i = 0; i < 4096; i++) if (open(f, i)) { biomes.set(f.biomeMap[i], (biomes.get(f.biomeMap[i]) || 0) + 1); grounds[material(f, i)] = (grounds[material(f, i)] || 0) + 1; }
  const total = [...biomes.values()].reduce((a, b) => a + b, 0); if (biomes.size < 3 || [...biomes.values()].some(n => n / total < .03)) fail('actual market districts lost three-Biome extent ' + JSON.stringify({ final: Object.fromEntries(biomes), initial: r.formalDistricts.counts, total }));
  const places = profile.places.map(place => { const i = r.landmarkIndices[place.id], geometry = marketGeometry(f, i, sc), asset = f.objectBindings[f.objectMap[i]]?.asset, record = landmarks?.landmarks?.find(row => row.id === place.id);
    if (!Number.isSafeInteger(i) || !open(f, i) || d[i] < 0 || asset !== place.asset || !record?.reachable) fail('actual market place missing: ' + place.id);
    if (place.id === 'market-court' && (geometry.street < 5 || geometry.shops < 1) || place.id === 'rear-garden' && (geometry.gardens < 3 || geometry.rearDoors < 1) || place.id === 'terrace-alley' && geometry.street < 3) fail('market place lost land-use context');
    return { id: place.id, nameJa: place.nameJa, index: i, distance: d[i], asset, geometry }; });
  return { status: 'POSTWRITE_VERIFIED', world: r.world, floor: r.floor, chapter: r.chapter, terrainSeal: r.terrainSeal, sourceSha256: r.sourceSha256, finalMapSha256: goal.finalMapSHA, places, shopCount: sc.shops.length, marketStallCount: sc.stalls.length, gardenCells: sc.gardenCells.length, publicStreetCells: sc.streetCells.length, terraceCells: sc.terraceCells.length, optionalGoods: sc.props.length,
    biomeCount: biomes.size, biomeShares: Object.fromEntries([...biomes].map(([id, n]) => [id, n / total])), grounds, relief: r.relief, formalDistricts: r.formalDistricts, entry: r.entry, rawSource: r.rawSource };
}
