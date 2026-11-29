import { validateClockContent, produceClockContent, verifyClockContent } from './mme-clockwork-grove.js';
import { validateOrchardContent, produceOrchardContent, verifyOrchardContent } from './mme-orchard-castle.js';
import { validatePaperContent, producePaperContent, verifyPaperContent } from './mme-paper-islands.js';
import { validateToyCanalContent, produceToyCanalContent, verifyToyCanalContent } from './mme-toy-canals.js';
import { validateGlassContent, produceGlassContent, verifyGlassContent } from './mme-glass-gardens.js';
// T04 opt-in producers. No legacy category enters this path. World01 uses the
// actual PL46 Raw tree as its maze substrate; optional melting is selected from
// that tree, never from a prescribed journey or a fixed destination itinerary.
import { CORE_VISUAL_LIBRARY } from '../core-visuals/catalog.js';
import { normalizeBinding } from '../core-visuals/bindings.js';
import { canonicalMMESerialize, mmeSha256Hex } from './mme-contract.js';
import { k1FinalMapSHA } from './mme-k1-execution.js';
import { palette, paint, hash, field, open, biomeOwners, distances, terrainFingerprint } from './mme-nature-fields.js';

export const FAIRY_TALE_SCHEMA = 't04-fairy-tale-content-v1';
const fail = message => { const error = Error(message); error.code = 'E_FAIRY_TALE_CONTENT'; throw error; };
const exact = (value, keys) => value && typeof value === 'object' && !Array.isArray(value)
  && Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
export const fairyPlain = value => ArrayBuffer.isView(value) ? Array.from(value) : Array.isArray(value) ? value.map(fairyPlain)
  : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([key, child]) => [key, fairyPlain(child)])) : value;
export const fairyDigest = value => mmeSha256Hex(canonicalMMESerialize(fairyPlain(value)));
const adj = i => [i % 64 ? i - 1 : -1, i % 64 < 63 ? i + 1 : -1, i >= 64 ? i - 64 : -1, i < 4032 ? i + 64 : -1].filter(j => j >= 0);
const around = (i, radius) => { const out = []; for (let y = Math.max(0, (i >> 6) - radius); y <= Math.min(63, (i >> 6) + radius); y++)
  for (let x = Math.max(0, i % 64 - radius); x <= Math.min(63, i % 64 + radius); x++) out.push(y * 64 + x); return out; };
const separation = (a, b) => Math.hypot(a % 64 - b % 64, (a >> 6) - (b >> 6));
const material = (f, i) => f.floorBindings[f.floorMaterialMap[i]]?.material;
const sugaryWall = (f, i) => !!(f.wallMask[i] && f.wallBindings[f.wallMaterialMap[i]]?.material === 'wall-root');

export function validateFairyTaleContent(profile, logicalWorldId = null) {
  if (profile?.world === 'W06') return validateClockContent(profile, logicalWorldId);
  if (profile?.world === 'W05') return validateOrchardContent(profile, logicalWorldId);
  if (profile?.world === 'W04') return validatePaperContent(profile, logicalWorldId);
  if (profile?.world === 'W03') return validateToyCanalContent(profile, logicalWorldId);
  if (profile?.world === 'W02') return validateGlassContent(profile, logicalWorldId);
  if (!exact(profile, ['schemaVersion', 'world', 'chapters', 'destinationLandmarkId', 'landmarkAsset', 'source'])
    || profile.schemaVersion !== FAIRY_TALE_SCHEMA || profile.world !== 'W01'
    || logicalWorldId && logicalWorldId !== 'mme-04-01'
    || !Array.isArray(profile.chapters) || profile.chapters.length !== 3
    || profile.chapters.some(value => typeof value !== 'string' || !value || value.length > 80)
    || profile.destinationLandmarkId !== 'candy-mother'
    || profile.landmarkAsset !== 'core:obstacle-broadleaf-tree'
    || CORE_VISUAL_LIBRARY.asset(profile.landmarkAsset).kind !== 'object') fail('invalid T04 World01 identity/chapters/physical candy tree');
  const source = profile.source;
  if (!exact(source, ['pipelineId', 'bindingId', 'resourceRef', 'file', 'fileSha256', 'projectionRevision'])
    || source.pipelineId !== 'PL46' || source.bindingId !== 'w01-sugar-maze'
    || source.resourceRef !== 'mega-mega-expansion-t04:pl46-sugar-maze'
    || source.file !== 'authoring/mme/pipelines/pipeline-library.v1.json'
    || !/^[a-f0-9]{64}$/.test(source.fileSha256) || source.projectionRevision !== 'pl46-melting-wood-v1') fail('T04 W01 requires its genuine typed PL46 source');
  return profile;
}

// Validate the original algorithm, raw variant, finite work and graph topology.
// A different maze/repaired endpoint cannot be relabelled as Recursive Backtracker.
export function validateCandyRaw(outputs) {
  const output = outputs?.map, value = output?.value, maze = value?.maze;
  if (Object.keys(outputs ?? {}).join(',') !== 'map' || output.type !== 'tile-map'
    || value.bounds?.width !== 64 || value.bounds?.height !== 64 || value.data?.length !== 4096
    || value.tiles?.join(',') !== '0,1' || value.data.some(cell => cell !== 0 && cell !== 1)
    || maze?.algorithm !== 'recursive-backtracker' || maze.variant !== 'raw' || maze.boundaryEntrances?.length
    || maze.memoryEstimateBytes > 1048576 || fairyDigest(value.bounds) !== fairyDigest(maze.canonicalBounds)) fail('original bounded PL46 Raw raster required');
  let first = -1, cells = 0, edges = 0;
  for (let i = 0; i < 4096; i++) if (value.data[i]) { cells++; if (first < 0) first = i; edges += adj(i).filter(j => j > i && value.data[j]).length; }
  const seen = new Set([first]), queue = [first];
  for (let head = 0; head < queue.length; head++) for (const j of adj(queue[head])) if (value.data[j] && !seen.has(j)) { seen.add(j); queue.push(j); }
  if (cells < 500 || edges !== cells - 1 || queue.length !== cells) fail('PL46 source lost its connected acyclic maze');
  return outputs;
}

function largestLandDomain(indices) {
  const allowed = new Set(indices), seen = new Set(); let largest = [];
  for (const i of indices) if (!seen.has(i)) { const queue = [i]; seen.add(i);
    for (let head = 0; head < queue.length; head++) for (const j of adj(queue[head])) if (allowed.has(j) && !seen.has(j)) { seen.add(j); queue.push(j); }
    if (queue.length > largest.length) largest = queue;
  } return new Set(largest);
}
function largestComponent(f) {
  const seen = new Uint8Array(4096); let largest = [];
  for (let i = 0; i < 4096; i++) if (open(f, i) && !seen[i]) { const queue = [i]; seen[i] = 1;
    for (let head = 0; head < queue.length; head++) for (const j of adj(queue[head])) if (open(f, j) && !seen[j]) { seen[j] = 1; queue.push(j); }
    if (queue.length > largest.length) largest = queue;
  } return new Set(largest);
}
export function candyGladeCells(site, seed) {
  return around(site.index, Math.ceil(site.radius + 1)).filter(i => {
    const dx = i % 64 - site.index % 64, dy = (i >> 6) - (site.index >> 6), angle = Math.atan2(dy, dx);
    return Math.hypot(dx, dy * site.squash) <= site.radius * (.94 + .06 * Math.sin(angle * 3 + hash(site.index, 502, seed) * 6));
  });
}
export function produceFairyTaleContent(f, options) {
  validateFairyTaleContent(options.profile);
  if (options.profile.world === 'W06') return produceClockContent(f, options);
  if (options.profile.world === 'W05') return produceOrchardContent(f, options);
  if (options.profile.world === 'W04') return producePaperContent(f, options);
  if (options.profile.world === 'W03') return produceToyCanalContent(f, options);
  if (options.profile.world === 'W02') return produceGlassContent(f, options);
  const { profile, seed, floor, typedSource: witness } = options;
  if (f.bounds.width !== 64 || f.bounds.height !== 64 || ![1, 2, 3].includes(floor)
    || witness?.binding?.bindingId !== profile.source.bindingId || witness.binding.sourceRef !== profile.source.resourceRef
    || witness.executed?.nodeOrder?.join(',') !== 'maze' || witness.executed.trace.some(row => row.mode !== 'raw')) fail('genuine PL46 execution is missing');
  const outputs = fairyPlain(validateCandyRaw(witness.executed.outputs)), raw = outputs.map.value.data, work = witness.executed.budget.usage;
  if (work.steps > 2416 || work.cells > 5120 || work.nodes !== 1) fail('PL46 original finite budget exceeded');
  const p = palette(f), biscuit = p.ground('surface-sand'), ginger = p.ground('surface-forest-floor'), glaze = p.ground('surface-snow'), bark = p.wall('wall-root');
  for (const [index, hue, saturation, value] of [[biscuit, 6, .75, 1.2], [ginger, -22, .65, 1.1], [glaze, 320, .35, 1.35]])
    f.floorBindings[index] = normalizeBinding('floor', { ...f.floorBindings[index], appearance: { hsv: { hue, saturation, value } } });
  f.wallBindings[bark] = normalizeBinding('wall', { ...f.wallBindings[bark], appearance: { hsv: { hue: 300, saturation: .55, value: 1.25 } } });
  const owners = biomeOwners(f, ['biscuit-path', 'ginger-wood', 'sugar-meadow']);
  const allowedLand = Array.from({ length: 4096 }, (_, i) => i).filter(i => options.landMask[i] && !options.semanticMask[i] && !f.protectedRouteMask[i]);
  // Formal land is 8-connected; the player walks cardinally. Select the
  // mainland domain before generating attractions or choosing any endpoint.
  // Detached coast fragments become hard candy tissue, never unreachable
  // walkable attractions and never an implicit bridge across owned water.
  const domain = largestLandDomain(allowedLand), eligible = allowedLand.filter(i => domain.has(i));
  const offshoreTissue = allowedLand.filter(i => !domain.has(i));
  const readonlyFields = ['floorMask','wallMask','floorMaterialMap','wallMaterialMap','biomeMap','objectCollisionMask','objectMap','decorationMap'];
  const allowedSet = new Set(allowedLand), readonly = Array.from({ length: 4096 }, (_, i) => i).filter(i => !allowedSet.has(i))
    .map(i => [i, ...readonlyFields.map(key => f[key][i])]);
  for (const i of offshoreTissue) { paint(f, i, ginger, bark); f.biomeMap[i] = owners['ginger-wood']; }
  for (const i of eligible) { const shaded = !raw[i] || field(i % 64, i >> 6, seed ^ 17431, 13) < .37;
    paint(f, i, shaded ? ginger : biscuit); f.biomeMap[i] = owners[shaded ? 'ginger-wood' : 'biscuit-path']; }
  const main = largestComponent(f), nodes = eligible.filter(i => main.has(i) && raw[i] && i % 2 === 1 && (i >> 6) % 2 === 1
    && around(i, 3).filter(j => domain.has(j)).length >= 40).map(index => ({ index, degree: adj(index).filter(i => raw[i]).length }));
  const mother = nodes.filter(site => site.degree >= 2).sort((a, b) =>
    (around(b.index, 6).filter(i => domain.has(i)).length + hash(b.index, 501, seed) * 35)
    - (around(a.index, 6).filter(i => domain.has(i)).length + hash(a.index, 501, seed) * 35) || a.index - b.index)[0];
  if (!mother) fail('formal land has no source-supported mother-tree clearing');
  const glades = [{ ...mother, radius: 4.3 + hash(mother.index, 503, seed) * 1.8 + (floor - 1) * .35, squash: .82 + hash(mother.index, 504, seed) * .4, required: true }];
  // Melt is likelier at quiet dead ends than in through passages. Optional
  // pockets, benches and syrup rims may be absent, single or plural.
  for (const site of nodes.filter(site => site.degree === 1).sort((a, b) => hash(a.index, 505, seed) - hash(b.index, 505, seed))) {
    if (hash(site.index, 506, seed) > .13 || glades.some(glade => separation(site.index, glade.index) < 10)) continue;
    glades.push({ ...site, radius: 1.8 + hash(site.index, 507, seed) * 2.8 + (floor - 1) * .18, squash: .7 + hash(site.index, 508, seed) * .65, required: false });
  }
  const gladeSet = new Set();
  for (const site of glades) { site.cells = candyGladeCells(site, seed).filter(i => domain.has(i)); for (const i of site.cells) {
    paint(f, i, glaze); f.biomeMap[i] = owners['sugar-meadow']; gladeSet.add(i);
  } }
  const walls = [], meltedGates = [], gateProbability = .012 + (floor - 1) * .018;
  for (const i of eligible.filter(i => !raw[i] && !gladeSet.has(i))) {
    // Boundary walls belong to the same genuine source. Leaving a broad
    // unpainted map rim would turn the forest into a trivial outer bypass.
    const interior = i % 64 > 0 && i % 64 < 63 && (i >> 6) > 0 && (i >> 6) < 63;
    const gate = interior && adj(i).filter(j => raw[j] && domain.has(j)).length >= 2
      && hash(i, 510, seed) < gateProbability;
    if (gate) { paint(f, i, ginger); meltedGates.push(i); }
    else { paint(f, i, ginger, bark); walls.push(i); }
  }
  // A coastline can clip the source tree into several pieces. Open only a
  // source-zero divider whose actual open sides belong to different connected
  // components; this bounded coast melt adds no scripted spawn→goal route.
  const coastGates = [], parent = Int32Array.from({ length: 4096 }, (_, i) => i);
  const root = i => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  const join = (a, b) => { a = root(a); b = root(b); if (a !== b) parent[b] = a; };
  for (let i = 0; i < 4096; i++) if (open(f, i)) for (const j of adj(i)) if (open(f, j)) join(i, j);
  const dividers = walls.slice().sort((a, b) => hash(a, 519, seed) - hash(b, 519, seed));
  for (let pass = 0; pass < 2; pass++) for (const i of dividers) if (f.wallMask[i]) {
    const neighbors = adj(i).filter(j => open(f, j));
    if (new Set(neighbors.map(root)).size < 2) continue;
    if (coastGates.length >= 64) fail('coastline requires more than the bounded source-divider melt budget');
    paint(f, i, ginger); coastGates.push(i); for (const j of neighbors) join(i, j);
    walls.splice(walls.indexOf(i), 1);
  }
  const motherCells = glades[0].cells, safeMother = motherCells.filter(i => open(f, i) && adj(i).every(j => open(f, j)))
    .sort((a, b) => separation(a, mother.index) - separation(b, mother.index) || a - b), destinationIndex = safeMother[0];
  if (destinationIndex === undefined) fail('mother clearing has no physical cardinal approach');
  const fromMother = distances(f, destinationIndex);
  let spawnIndex = eligible.filter(i => open(f, i) && fromMother[i] >= 24 && adj(i).length === 4 && adj(i).every(j => open(f, j)))
    .sort((a, b) => fromMother[b] - fromMother[a] || hash(a, 511, seed) - hash(b, 511, seed))[0];
  let entryLanding = [];
  if (spawnIndex === undefined) {
    // The technical entry needs shoulder room even when optional glades are
    // absent. Select it from the existing maze, after the terrain is complete.
    spawnIndex = eligible.filter(i => raw[i] && fromMother[i] >= 24 && adj(i).length === 4 && adj(i).every(j => domain.has(j)))
      .sort((a, b) => fromMother[b] - fromMother[a] || a - b)[0];
    if (spawnIndex !== undefined) { entryLanding = [spawnIndex, ...adj(spawnIndex)]; for (const i of entryLanding) {
      paint(f, i, biscuit); f.biomeMap[i] = owners['biscuit-path']; const index = walls.indexOf(i); if (index >= 0) walls.splice(index, 1);
    } }
  }
  if (spawnIndex === undefined || walls.length < 100) fail(`sugar maze has no distant safe entry or genuine tree bodies (${JSON.stringify({eligible:eligible.length,walls:walls.length,spawnIndex,maxDistance:Math.max(...fromMother)})})`);
  const decorCandy = p.decor('candy-piece'), decorRose = p.decor('rose'), decorPetal = p.decor('daisy');
  const decorations = [];
  for (const i of eligible) if (open(f, i) && i !== destinationIndex && i !== spawnIndex) {
    const nearGrove = adj(i).some(j => sugaryWall(f, j));
    const sweetness = field(i % 64, i >> 6, seed ^ 2357, 11);
    if (hash(i, 512, seed) < (gladeSet.has(i) ? .14 : nearGrove ? .045 : .015) * (1 + floor * .16)) {
      const index = gladeSet.has(i) ? decorRose : sweetness > .6 ? decorCandy : decorPetal;
      f.decorationMap[i] = index; decorations.push(i);
    }
  }
  const source = { pipelineId: 'PL46', bindingId: witness.binding.bindingId, resourceRef: witness.binding.sourceRef,
    seed: witness.sourceSeed, nodeOrder: witness.executed.nodeOrder, trace: fairyPlain(witness.executed.trace), work: fairyPlain(work),
    limits: fairyPlain(witness.executed.budget.limits), outputsSha256: fairyDigest(outputs) };
  const projection = { allowedLand, mainlandCells: eligible, offshoreTissue, readonly, readonlyFields, glades, walls, meltedGates, coastGates, entryLanding, sourceFloor: eligible.filter(i => raw[i] && !gladeSet.has(i)),
    gingerFloor: eligible.filter(i => !raw[i] && !gladeSet.has(i) && !entryLanding.includes(i) && open(f, i)), decorations,
    meltRadiusBias: (floor - 1) * .35, gateProbability };
  f.compatibility = { ...f.compatibility, fairyTaleContent: { schemaVersion: FAIRY_TALE_SCHEMA, world: 'W01', floor, gameplaySeed: seed,
    chapter: profile.chapters[floor - 1], spawnIndex, destinationIndex, destinationLandmarkId: profile.destinationLandmarkId,
    landmarkAsset: profile.landmarkAsset, landmarkIndices: { [profile.destinationLandmarkId]: destinationIndex },
    rawOutputs: outputs, rawSource: source, rawSourceSha256: fairyDigest(source), sourceSha256: fairyDigest(profile.source),
    projection, projectionSha256: fairyDigest(projection), terrainSeal: terrainFingerprint(f),
    semantics: 'Recursive Backtracker paths through source-zero sugar groves; conditionally melted dead-end clearings; no authored visiting order' } };
  return f.compatibility.fairyTaleContent;
}

export function verifyFairyTaleContent(f, profile, goal, landmarks) {
  validateFairyTaleContent(profile);
  if (profile.world === 'W06') return verifyClockContent(f, profile, goal, landmarks);
  if (profile.world === 'W05') return verifyOrchardContent(f, profile, goal, landmarks);
  if (profile.world === 'W04') return verifyPaperContent(f, profile, goal, landmarks);
  if (profile.world === 'W03') return verifyToyCanalContent(f, profile, goal, landmarks);
  if (profile.world === 'W02') return verifyGlassContent(f, profile, goal, landmarks);
  const r = f.compatibility?.fairyTaleContent;
  if (!r || r.world !== 'W01' || r.terrainSeal !== terrainFingerprint(f) || r.sourceSha256 !== fairyDigest(profile.source)
    || goal?.status !== 'POSTWRITE_VERIFIED' || goal.finalMapSHA !== k1FinalMapSHA(f)
    || goal.spawn.y * 64 + goal.spawn.x !== r.spawnIndex || goal.target.y * 64 + goal.target.x !== r.destinationIndex) fail('physical candy terrain/goal/source seal changed');
  validateCandyRaw(r.rawOutputs);
  if (fairyDigest(r.rawSource) !== r.rawSourceSha256 || fairyDigest(r.rawOutputs) !== r.rawSource.outputsSha256
    || r.rawSource.pipelineId !== 'PL46' || r.rawSource.resourceRef !== profile.source.resourceRef
    || r.rawSource.bindingId !== profile.source.bindingId || r.rawSource.nodeOrder.join(',') !== 'maze'
    || r.rawSource.trace.some(row => row.mode !== 'raw') || fairyDigest(r.rawSource.limits) !== fairyDigest({ steps: 2416, cells: 5120, nodes: 1 })
    || fairyDigest(r.projection) !== r.projectionSha256) fail('genuine Raw PL46 witness changed');
  const raw = r.rawOutputs.map.value.data, p = r.projection, owners = biomeOwners(f, ['biscuit-path', 'ginger-wood', 'sugar-meadow']);
  if (p.walls.length < 100 || p.sourceFloor.length < 100 || p.gingerFloor.length < 1 || !p.glades[0]?.required
    || p.meltRadiusBias !== (r.floor - 1) * .35 || p.gateProbability !== .012 + (r.floor - 1) * .018) fail('candy maze extent or physical Depth missing');
  const mainland = largestLandDomain(p.allowedLand);
  if (p.mainlandCells.length !== mainland.size || p.mainlandCells.some(i => !mainland.has(i))
    || p.offshoreTissue.length !== p.allowedLand.length - mainland.size || p.offshoreTissue.some(i => mainland.has(i) || !sugaryWall(f, i))) fail('cardinal mainland / hardened offshore tissue changed');
  for (const row of p.readonly) for (let n = 0; n < p.readonlyFields.length; n++) if (f[p.readonlyFields[n]][row[0]] !== row[n + 1]) fail('water, semantic or protected ownership was overwritten');
  for (const i of p.walls) if (raw[i] || !sugaryWall(f, i)) fail('source-zero sugar tree body disappeared');
  for (const i of p.meltedGates) if (raw[i] || !open(f, i) || hash(i, 510, r.gameplaySeed) >= p.gateProbability) fail('conditional melted gate changed');
  for (const i of p.coastGates) if (raw[i] || !open(f, i) || material(f, i) !== 'surface-forest-floor') fail('actual coastline source-divider melt changed');
  for (const i of p.sourceFloor) { const shaded = field(i % 64, i >> 6, r.gameplaySeed ^ 17431, 13) < .37 && !p.entryLanding.includes(i);
    if (!raw[i] || !open(f, i) || material(f, i) !== (shaded ? 'surface-forest-floor' : 'surface-sand') || f.biomeMap[i] !== owners[shaded ? 'ginger-wood' : 'biscuit-path']) fail('genuine PL46 biscuit/shaded passage disappeared'); }
  for (const i of p.gingerFloor) if (raw[i] || !open(f, i) || material(f, i) !== 'surface-forest-floor' || f.biomeMap[i] !== owners['ginger-wood']) fail('ginger grove shoulder disappeared');
  for (const site of p.glades) {
    if (!raw[site.index] || site.index % 2 !== 1 || (site.index >> 6) % 2 !== 1 || site.degree !== adj(site.index).filter(i => raw[i]).length
      || !site.required && (site.degree !== 1 || hash(site.index, 506, r.gameplaySeed) > .13)
      || site.cells.some(i => !candyGladeCells(site, r.gameplaySeed).includes(i) || !open(f, i)
        || material(f, i) !== 'surface-snow' || f.biomeMap[i] !== owners['sugar-meadow'])) fail('source-supported melted clearing disappeared');
  }
  const d = distances(f, r.spawnIndex), byBiome = new Map(), reachableBiomes = new Map();
  for (let i = 0; i < 4096; i++) if (open(f, i)) { byBiome.set(f.biomeMap[i], (byBiome.get(f.biomeMap[i]) ?? 0) + 1);
    if (d[i] >= 0) reachableBiomes.set(f.biomeMap[i], (reachableBiomes.get(f.biomeMap[i]) ?? 0) + 1); }
  if (reachableBiomes.size < 3) fail('three actual reachable candy Biomes required');
  const record = landmarks?.landmarks?.find(row => row.id === profile.destinationLandmarkId), binding = f.objectBindings[f.objectMap[r.destinationIndex]];
  if (!record?.reachable || binding?.asset !== profile.landmarkAsset || d[r.destinationIndex] < 24
    || around(r.destinationIndex, 3).filter(i => open(f, i) && material(f, i) === 'surface-snow').length < 20) fail('mother candy tree lost its real clearing and distant approach');
  return { status: 'POSTWRITE_VERIFIED', world: 'W01', floor: r.floor, chapter: r.chapter, terrainSeal: r.terrainSeal,
    sourceSha256: r.sourceSha256, rawSource: r.rawSource, finalMapSha256: goal.finalMapSHA, sourceFloorCells: p.sourceFloor.length,
    groveWallCells: p.walls.length, mainlandCells: p.mainlandCells.length, offshoreTissueCells: p.offshoreTissue.length, readonlyCells: p.readonly.length, meltedGateCells: p.meltedGates.length, coastlineGateCells: p.coastGates.length, gingerFloorCells: p.gingerFloor.length, biomeCount: reachableBiomes.size,
    reachableBiomeCells: Object.fromEntries(reachableBiomes), glades: p.glades.map(({ cells, ...site }) => ({ ...site, cells: cells.length })),
    destination: { index: r.destinationIndex, distance: d[r.destinationIndex], asset: binding.asset }, projectionSha256: r.projectionSha256 };
}
