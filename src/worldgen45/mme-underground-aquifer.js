// W04: actual multi-walker galleries, dry exclusion plugs and shallow seepage.
// No source reroll, endpoint-directed excavation or artificial inner-border lane.
import { canonicalMMESerialize, mmeSha256Hex } from './mme-contract.js';
import { k1FinalMapSHA } from './mme-k1-execution.js';
import { palette, paint, open, hash, field, biomeOwners, distances, terrainFingerprint } from './mme-nature-fields.js';

const digest = value => mmeSha256Hex(canonicalMMESerialize(value));
const plain = value => JSON.parse(JSON.stringify(value, (_, child) => ArrayBuffer.isView(child) ? Array.from(child) : child));
const exact = (value, keys) => value && typeof value === 'object' && !Array.isArray(value)
  && Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
const fail = message => { const error = Error(`T12 aquifer: ${message}`); error.code = 'E_UNDERGROUND_CONTENT'; throw error; };
export const aquiferNeighbours = index => [index % 64 ? index - 1 : -1, index % 64 < 63 ? index + 1 : -1,
  index >= 64 ? index - 64 : -1, index < 4032 ? index + 64 : -1].filter(index => index >= 0);
const around = (index, radius) => {
  const cells = [];
  for (let y = Math.max(0, (index >> 6) - radius); y <= Math.min(63, (index >> 6) + radius); y++)
    for (let x = Math.max(0, index % 64 - radius); x <= Math.min(63, index % 64 + radius); x++) cells.push(y * 64 + x);
  return cells;
};
export const aquiferWritable = (fragment, options, index) => index % 64 > 0 && index % 64 < 63
  && (index >> 6) > 0 && (index >> 6) < 63 && options.landMask[index]
  && !options.semanticMask[index] && !fragment.protectedRouteMask[index];
const snapshot = (fragment, index) => [fragment.floorMask[index], fragment.wallMask[index], fragment.objectCollisionMask[index],
  fragment.floorMaterialMap[index], fragment.wallMaterialMap[index], fragment.biomeMap[index]];
const material = (fragment, index) => fragment.floorBindings[fragment.floorMaterialMap[index]]?.material;

export function validateUndergroundAquifer(profile, logicalWorldId = null) {
  if (!exact(profile, ['schemaVersion', 'world', 'geographyPreset', 'chapters', 'destinationLandmarkId', 'landmarkAsset', 'places', 'source'])
    || profile.schemaVersion !== 't12-underground-content-v1' || profile.world !== 'W04' || profile.geographyPreset !== 'G13'
    || logicalWorldId && logicalWorldId !== 'mme-12-04') fail('official World/G13 identity differs');
  if (!Array.isArray(profile.chapters) || profile.chapters.length !== 3
    || profile.chapters.some(value => typeof value !== 'string' || !value || value.length > 80)) fail('three finite Depth chapters required');
  if (profile.destinationLandmarkId !== 'seepage-well' || profile.landmarkAsset !== 'core:obstacle-well'
    || !Array.isArray(profile.places) || profile.places.length !== 1
    || !exact(profile.places[0], ['id', 'nameJa', 'asset']) || profile.places[0].id !== 'seepage-well'
    || profile.places[0].asset !== profile.landmarkAsset || typeof profile.places[0].nameJa !== 'string' || !profile.places[0].nameJa)
    fail('actual reachable seepage well required');
  const source = profile.source;
  if (!exact(source, ['pipelineId', 'file', 'fileSha256', 'bindingId', 'resourceRef', 'projectionRevision'])
    || source.pipelineId !== 'PL09' || source.file !== 'authoring/mme/pipelines/pipeline-library.v1.json'
    || !/^[a-f0-9]{64}$/.test(source.fileSha256) || source.bindingId !== 'w04-aquifer-branches'
    || source.resourceRef !== 'mega-mega-expansion-t12:pl09-aquifer-branches' || source.projectionRevision !== 'pl09-seeping-branches-v1')
    fail('genuine PL09 source identity required');
  return profile;
}

export function aquiferDistance(mask) {
  const distance = new Int16Array(4096).fill(127), queue = [];
  for (let index = 0; index < 4096; index++) if (mask[index]) { distance[index] = 0; queue.push(index); }
  for (let head = 0; head < queue.length; head++) for (const next of aquiferNeighbours(queue[head]))
    if (distance[next] > distance[queue[head]] + 1) { distance[next] = distance[queue[head]] + 1; queue.push(next); }
  return distance;
}
export function aquiferComponents(fragment) {
  const seen = new Uint8Array(4096), components = [];
  for (let index = 0; index < 4096; index++) if (open(fragment, index) && !seen[index]) {
    const queue = [index]; seen[index] = 1;
    for (let head = 0; head < queue.length; head++) for (const next of aquiferNeighbours(queue[head]))
      if (open(fragment, next) && !seen[next]) { seen[next] = 1; queue.push(next); }
    components.push(queue);
  }
  return components;
}
function canClose(fragment, index) {
  const neighbours = aquiferNeighbours(index).filter(next => open(fragment, next));
  if (neighbours.length <= 1) return true;
  const domain = new Set(around(index, 2)), queue = [neighbours[0]], seen = new Set(queue);
  for (let head = 0; head < queue.length; head++) for (const next of aquiferNeighbours(queue[head]))
    if (next !== index && domain.has(next) && open(fragment, next) && !seen.has(next)) { seen.add(next); queue.push(next); }
  return neighbours.every(next => seen.has(next));
}
function actualSource(profile, witness) {
  if (witness?.binding?.bindingId !== profile.source.bindingId || witness.binding.sourceRef !== profile.source.resourceRef
    || Object.keys(witness.binding.scope).length || Object.keys(witness.binding.patchPolicy).length
    || witness.binding.executionContract?.purpose !== 'preserve-raw' || witness.executed?.mode !== 'raw'
    || witness.executed.context?.generationIdentityVersion !== 'mme-generation-v2') fail('actual empty-scope Raw PL09 source missing');
  const outputs = witness.executed.outputs;
  for (const name of ['mask', 'walkers', 'exclusion']) if (outputs[name]?.type !== 'binary-mask'
    || outputs[name].value.data.length !== 4096 || outputs[name].value.data.some(value => value !== 0 && value !== 1)) fail(`actual PL09 ${name} missing`);
  if (outputs.band?.type !== 'scalar-field' || outputs.band.value.data.length !== 4096
    || witness.executed.nodeOrder.length !== 4
    || [...witness.executed.nodeOrder].sort().join(',') !== 'band,difference,exclusion,walkers') fail('actual PL09 graph/readout differs');
  for (let index = 0; index < 4096; index++) {
    if (!Number.isFinite(outputs.band.value.data[index])
      || outputs.exclusion.value.data[index] !== Number(outputs.band.value.data[index] >= .72)) fail('actual thresholded dry exclusion differs');
    if (outputs.mask.value.data[index] !== Number(outputs.walkers.value.data[index] && !outputs.exclusion.value.data[index]))
      fail('actual mask-difference relation differs');
  }
  return witness;
}
export function aquiferPlaceGeometry(fragment, index, wetIndices) {
  const wet = wetIndices instanceof Set ? wetIndices : new Set(wetIndices), cells = around(index, 4);
  return { shallowSourceWaterCells: cells.filter(cell => wet.has(cell) && open(fragment, cell) && material(fragment, cell) === 'surface-river').length,
    caveRockCells: cells.filter(cell => fragment.wallMask[cell] && fragment.wallBindings[fragment.wallMaterialMap[cell]]?.material === 'wall-cave-rock').length,
    openCells: cells.filter(cell => open(fragment, cell)).length };
}
function rawReceipt(witness) {
  return {pipelineId: 'PL09', bindingId: witness.binding.bindingId, resourceRef: witness.binding.sourceRef, sourceSeed: witness.sourceSeed,
    nodeOrder: witness.executed.nodeOrder, trace: plain(witness.executed.trace), work: plain(witness.executed.budget.usage),
    context: plain(witness.executed.context), outputsSha256: digest(plain(witness.executed.outputs))};
}
export function aquiferPhysicalGeometry(fragment, rawMask, exclusion, wetIndices, rockIndices) {
  const wet = new Set(wetIndices), rocks = new Set(rockIndices);
  const gallery = Array.from({length: 4096}, (_, index) => Number(rawMask[index] && open(fragment, index)));
  const water = Array.from({length: 4096}, (_, index) => Number(wet.has(index) && rawMask[index] && open(fragment, index)
    && material(fragment, index) === 'surface-river'));
  const measure = mask => {
    const seen = new Uint8Array(4096), regions = []; let branchCells = 0, tips = 0;
    for (let index = 0; index < 4096; index++) if (mask[index]) {
      const degree = aquiferNeighbours(index).filter(next => mask[next]).length;
      branchCells += Number(degree >= 3); tips += Number(degree === 1);
      if (!seen[index]) { const queue = [index]; seen[index] = 1;
        for (let head = 0; head < queue.length; head++) for (const next of aquiferNeighbours(queue[head]))
          if (mask[next] && !seen[next]) { seen[next] = 1; queue.push(next); }
        regions.push(queue.length);
      }
    }
    return { cells: mask.reduce((sum, value) => sum + value, 0), regions: regions.sort((a, b) => b - a), branchCells, tips };
  };
  return { sourceGallery: measure(gallery), shallowSourceWater: measure(water),
    exclusionRockCells: exclusion.reduce((sum, value, index) => sum + Number(value && rocks.has(index) && fragment.wallMask[index]), 0),
    scope: 'Actual source-indexed floor/wall/material intersections. Branch cells describe a broad raster, not skeleton vertices or simulated water flow.' };
}

export function produceUndergroundAquifer(fragment, options) {
  const {profile, seed, floor} = options; validateUndergroundAquifer(profile);
  if (fragment.bounds.width !== 64 || fragment.bounds.height !== 64 || ![1, 2, 3].includes(floor)) fail('finite 64-cell three-Floor aquifer required');
  const witness = actualSource(profile, options.typedSource), outputs = witness.executed.outputs;
  const rawMask = Array.from(outputs.mask.value.data), rawWalkers = Array.from(outputs.walkers.value.data), exclusion = Array.from(outputs.exclusion.value.data);
  const sourceDistance = aquiferDistance(rawMask), insideDistance = aquiferDistance(rawMask.map(value => 1 - value));
  const cells = Array.from({length: 4096}, (_, index) => index).filter(index => aquiferWritable(fragment, options, index));
  const owned = Array.from({length: 4096}, (_, index) => index).filter(index => !aquiferWritable(fragment, options, index));
  const ownershipWitness = owned.map(index => [index, ...snapshot(fragment, index)]);
  if (cells.length < 500 || rawMask.reduce((sum, value) => sum + value, 0) < 100) fail('actual G13 land and PL09 gallery missing');
  const p = palette(fragment), gravel = p.ground('surface-gravel'), mud = p.ground('surface-mud'), calcite = p.ground('surface-polished-stone'),
    river = p.ground('surface-river'), rock = p.wall('wall-cave-rock'), details = ['pebble-cluster', 'moss-patch', 'small-mushroom', 'hanging-lantern'].map(p.decor),
    owners = biomeOwners(fragment, ['shore-silt', 'clay-pocket', 'calcite-hall']);
  const original = aquiferComponents(fragment), originalLargest = Math.max(...original.map(region => region.length)), originalTotal = original.reduce((sum, region) => sum + region.length, 0);
  for (const index of cells) paint(fragment, index, gravel);
  const banks = aquiferComponents(fragment), major = banks.reduce((left, right) => left.length >= right.length ? left : right, []), majorSet = new Set(major);
  let remainingMajor = major.length, remainingTotal = banks.reduce((sum, region) => sum + region.length, 0);
  const initial = originalLargest * remainingTotal > remainingMajor * originalTotal ? {largest: originalLargest, total: originalTotal} : {largest: remainingMajor, total: remainingTotal};
  const dominanceBasis = initial.largest * 100 > initial.total * 35 ? {largest: 35, total: 100} : initial;
  const rockIndices = [], radius = 4 - floor;
  const candidates = cells.filter(index => !rawMask[index] && (sourceDistance[index] > radius || exclusion[index]));
  candidates.sort((left, right) => sourceDistance[right] - sourceDistance[left] || hash(left, 12431, seed) - hash(right, 12431, seed));
  for (const index of candidates) {
    const dominant = majorSet.has(index);
    if (dominant && (remainingMajor - 1) * dominanceBasis.total < dominanceBasis.largest * (remainingTotal - 1)) continue;
    if (canClose(fragment, index)) { paint(fragment, index, gravel, rock); rockIndices.push(index); remainingTotal--; if (dominant) remainingMajor--; }
  }
  const finalBanks = aquiferComponents(fragment), wetIndices = [], habitatThresholds = [];
  // Seepage follows the actual multi-source gallery after dry exclusion. Its
  // broadest interiors saturate first; rising depth wets narrower gallery arms.
  for (const bank of finalBanks) {
    const editable = bank.filter(index => aquiferWritable(fragment, options, index));
    const sourceCells = editable.filter(index => rawMask[index]);
    const seepScore = index => insideDistance[index] + field(index % 64, index >> 6, seed ^ 12437, 9) * 1.4;
    sourceCells.sort((left, right) => seepScore(right) - seepScore(left) || left - right);
    const threshold = sourceCells.length ? seepScore(sourceCells[Math.min(sourceCells.length - 1, Math.floor(sourceCells.length * (.34 + .16 * (floor - 1))))]) : Infinity;
    const saturated = new Set(sourceCells.filter(index => seepScore(index) >= threshold));
    const near = editable.slice().sort((left, right) => sourceDistance[left] - sourceDistance[right]
      || seepScore(right) - seepScore(left) || left - right);
    const silt = new Set(near.slice(0, Math.floor(editable.length * .34)));
    const wet = editable.filter(index => !silt.has(index)).sort((left, right) =>
      field(right % 64, right >> 6, seed ^ 12439, 13) - field(left % 64, left >> 6, seed ^ 12439, 13) || left - right);
    const clay = new Set(wet.slice(0, Math.floor(editable.length * (.24 + .035 * (floor - 1)))));
    habitatThresholds.push({cells: bank.length, editable: editable.length, sourceCells: sourceCells.length, saturationThreshold: Number.isFinite(threshold) ? threshold : null});
    for (const index of editable) {
      fragment.biomeMap[index] = owners[silt.has(index) ? 'shore-silt' : clay.has(index) ? 'clay-pocket' : 'calcite-hall'];
      fragment.floorMaterialMap[index] = saturated.has(index) ? river : clay.has(index) ? mud : silt.has(index) ? gravel : calcite;
      if (saturated.has(index)) wetIndices.push(index);
    }
  }
  let journey; const wetSet = new Set(wetIndices), geometryCache = new Map();
  const placeGeometry = index => {
    if (!geometryCache.has(index)) geometryCache.set(index, aquiferPlaceGeometry(fragment, index, wetSet));
    return geometryCache.get(index);
  };
  for (const bank of finalBanks.slice().sort((left, right) => right.length - left.length || left[0] - right[0])) {
    if (bank.length < 246) continue;
    const xs = bank.map(index => index % 64), ys = bank.map(index => index >> 6);
    if (Math.max(...xs) - Math.min(...xs) < 19 || Math.max(...ys) - Math.min(...ys) < 19) continue;
    const safe = bank.filter(index => aquiferWritable(fragment, options, index) && aquiferNeighbours(index).length === 4
      && aquiferNeighbours(index).every(next => open(fragment, next)));
    const focus = safe.filter(index => material(fragment, index) !== 'surface-river' && sourceDistance[index] <= 2
      && placeGeometry(index).shallowSourceWaterCells >= 6
      && placeGeometry(index).caveRockCells >= 2);
    focus.sort((left, right) => placeGeometry(right).shallowSourceWaterCells
      - placeGeometry(left).shallowSourceWaterCells || hash(left, 12443, seed) - hash(right, 12443, seed));
    for (const destinationIndex of focus) {
      const probe = distances(fragment, destinationIndex), entries = safe.slice().sort((left, right) => probe[right] - probe[left] || left - right);
      if (probe[entries[0]] >= 32) { journey = {spawnIndex: entries[0], destinationIndex, journeyComponentCells: bank.length}; break; }
    }
    if (journey) break;
  }
  if (!journey) fail(`no broad source-water seepage approach in completed cave ${JSON.stringify({rocks: rockIndices.length, wet: wetIndices.length, components: finalBanks.map(region => region.length)})}`);
  const reserved = new Set([journey.spawnIndex, journey.destinationIndex]), detailIndices = [];
  for (const index of cells) if (open(fragment, index) && !reserved.has(index)) {
    const wet = material(fragment, index) === 'surface-river', margin = aquiferNeighbours(index).some(next => fragment.wallMask[next]);
    if (!wet && hash(index, 12451, seed) < (margin ? .12 : .018)) {
      fragment.decorationMap[index] = details[sourceDistance[index] <= 1 ? 1 : margin ? (hash(index, 12453, seed) < .12 ? 3 : 0) : 2]; detailIndices.push(index);
    }
  }
  for (const index of reserved) fragment.decorationMap[index] = 0;
  const receipt = {schemaVersion: profile.schemaVersion, world: 'W04', floor, chapter: profile.chapters[floor - 1], ...journey,
    destinationLandmarkId: profile.destinationLandmarkId, landmarkAsset: profile.landmarkAsset,
    landmarkIndices: {'seepage-well': journey.destinationIndex}, terrainSeal: terrainFingerprint(fragment), sourceSha256: digest(profile.source),
    rawSource: rawReceipt(witness),
    rawMask, rawWalkers, exclusion, sourceDistance: Array.from(sourceDistance), insideDistance: Array.from(insideDistance),
    ownershipWitness, rockIndices, wetIndices, habitatThresholds, dominantBankIndices: major, dominanceBasis, detailIndices,
    projectionSeed: seed, radius,
    semantics: 'Actual G13 lake/river/watershed ownership preserved. Genuine PL09 multi-walker minus exclusion governs branch galleries; rising shallow seepage occupies actual source interiors. Dry plugs and retreating banks change collision with Depth. No simulated current, swimming, source reroll or goal-directed dig.'};
  fragment.compatibility = {...fragment.compatibility, undergroundContent: receipt}; return receipt;
}

export function verifyUndergroundAquifer(fragment, profile, goal, landmarks, typedSource) {
  validateUndergroundAquifer(profile); const receipt = fragment.compatibility?.undergroundContent;
  if (!receipt || receipt.world !== 'W04' || receipt.terrainSeal !== terrainFingerprint(fragment) || receipt.sourceSha256 !== digest(profile.source)
    || goal?.status !== 'POSTWRITE_VERIFIED' || goal.finalMapSHA !== k1FinalMapSHA(fragment)
    || goal.spawn.y * 64 + goal.spawn.x !== receipt.spawnIndex || goal.target.y * 64 + goal.target.x !== receipt.destinationIndex)
    fail('final aquifer terrain/source/Goal seal differs');
  const witness = actualSource(profile, typedSource), outputs = witness.executed.outputs;
  if (digest(rawReceipt(witness)) !== digest(receipt.rawSource) || digest(Array.from(outputs.mask.value.data)) !== digest(receipt.rawMask)
    || digest(Array.from(outputs.walkers.value.data)) !== digest(receipt.rawWalkers) || digest(Array.from(outputs.exclusion.value.data)) !== digest(receipt.exclusion)
    || witness.sourceSeed !== receipt.rawSource.sourceSeed || digest(plain(witness.executed.trace)) !== digest(receipt.rawSource.trace)
    || digest(plain(witness.executed.budget.usage)) !== digest(receipt.rawSource.work) || digest(plain(witness.executed.context)) !== digest(receipt.rawSource.context)
    || receipt.rawSource.pipelineId !== 'PL09' || receipt.rawSource.resourceRef !== profile.source.resourceRef) fail('captured actual PL09 output/trace/work/context changed');
  if (digest(Array.from(aquiferDistance(receipt.rawMask))) !== digest(receipt.sourceDistance)
    || digest(Array.from(aquiferDistance(receipt.rawMask.map(value => 1 - value)))) !== digest(receipt.insideDistance)
    || receipt.radius !== 4 - receipt.floor) fail('source gallery distance/depth witness differs');
  if (!Array.isArray(receipt.ownershipWitness) || !receipt.ownershipWitness.length
    || receipt.ownershipWitness.some(([index, ...values]) => JSON.stringify(snapshot(fragment, index)) !== JSON.stringify(values))) fail('protected G13 river/lake/ownership changed');
  const owned = new Set(receipt.ownershipWitness.map(row => row[0]));
  if (receipt.rockIndices.some(index => owned.has(index) || receipt.rawMask[index]
    || !(receipt.sourceDistance[index] > receipt.radius || receipt.exclusion[index]) || !fragment.wallMask[index]
    || fragment.wallBindings[fragment.wallMaterialMap[index]]?.material !== 'wall-cave-rock')) fail('physical PL09 dry plug/gallery rock missing');
  if (receipt.wetIndices.length < 12 || receipt.wetIndices.some(index => owned.has(index) || !receipt.rawMask[index]
    || receipt.exclusion[index] || !open(fragment, index) || material(fragment, index) !== 'surface-river')) fail('actual shallow source-water branches missing');
  const expectedWet = [];
  for (const bank of aquiferComponents(fragment)) {
    const sourceCells = bank.filter(index => !owned.has(index) && receipt.rawMask[index]);
    const score = index => receipt.insideDistance[index] + field(index % 64, index >> 6, receipt.projectionSeed ^ 12437, 9) * 1.4;
    sourceCells.sort((left, right) => score(right) - score(left) || left - right);
    const threshold = sourceCells.length ? score(sourceCells[Math.min(sourceCells.length - 1,
      Math.floor(sourceCells.length * (.34 + .16 * (receipt.floor - 1))))]) : Infinity;
    expectedWet.push(...sourceCells.filter(index => score(index) >= threshold));
  }
  const actualWet = Array.from({length: 4096}, (_, index) => index).filter(index => !owned.has(index)
    && open(fragment, index) && material(fragment, index) === 'surface-river');
  const sorted = values => values.slice().sort((left, right) => left - right);
  if (digest(sorted(expectedWet)) !== digest(sorted(receipt.wetIndices)) || digest(sorted(actualWet)) !== digest(sorted(expectedWet)))
    fail('source saturation and actual shallow water raster differ');
  const distance = distances(fragment, receipt.spawnIndex), reachable = Array.from({length: 4096}, (_, index) => index).filter(index => distance[index] >= 0);
  const xs = reachable.map(index => index % 64), ys = reachable.map(index => index >> 6), span = {x: Math.max(...xs) - Math.min(...xs), y: Math.max(...ys) - Math.min(...ys)};
  const biomes = new Map(); for (const index of reachable) biomes.set(fragment.biomeMap[index], (biomes.get(fragment.biomeMap[index]) ?? 0) + 1);
  if (reachable.length !== receipt.journeyComponentCells || reachable.length < 246 || span.x < 19 || span.y < 19
    || distance[receipt.destinationIndex] < 32 || [...biomes.values()].filter(count => count / reachable.length >= .03).length < 3) fail('broad reachable aquifer/three meaningful habitats missing');
  const record = landmarks?.landmarks?.find(row => row.id === profile.destinationLandmarkId), asset = fragment.objectBindings[fragment.objectMap[receipt.destinationIndex]]?.asset,
    geometry = aquiferPlaceGeometry(fragment, receipt.destinationIndex, receipt.wetIndices);
  if (!record?.reachable || asset !== profile.landmarkAsset || geometry.shallowSourceWaterCells < 6 || geometry.caveRockCells < 2
    || material(fragment, receipt.destinationIndex) === 'surface-river') fail('actual dry seepage well/source-water/rock context missing');
  let walkable = 0; for (let index = 0; index < 4096; index++) walkable += Number(open(fragment, index));
  const dominantOpen = receipt.dominantBankIndices.filter(index => open(fragment, index)).length;
  if (dominantOpen * receipt.dominanceBasis.total < receipt.dominanceBasis.largest * walkable) fail('optional rock eroded formal broad-bank share');
  return {status: 'POSTWRITE_VERIFIED', world: 'W04', floor: receipt.floor, chapter: receipt.chapter, sourceSha256: receipt.sourceSha256,
    rawSource: receipt.rawSource, rockCells: receipt.rockIndices.length, shallowWaterCells: receipt.wetIndices.length,
    aquiferGeometry: aquiferPhysicalGeometry(fragment, receipt.rawMask, receipt.exclusion, receipt.wetIndices, receipt.rockIndices),
    ownershipWitnessCells: receipt.ownershipWitness.length, walkable, dominantOpen, dominanceBasis: receipt.dominanceBasis,
    journeyComponentCells: reachable.length, journeySpan: span, journeyDiameterLowerBound: Math.max(...distance), biomeCount: biomes.size,
    biomeShares: Object.fromEntries([...biomes].map(([id, count]) => [id, count / reachable.length])), detailCells: receipt.detailIndices.length,
    places: [{...profile.places[0], index: receipt.destinationIndex, distance: distance[receipt.destinationIndex], asset, geometry}],
    terrainSeal: receipt.terrainSeal, finalMapSHA: goal.finalMapSHA};
}
