import { snapshotRequiredCollision } from "./world-snapshot.js";
import { snapshotTileRequired } from "./world-map.js";
import { analysisSnapshot, normalizeSearchDomain, cellDegreeAt, cellClearanceAt } from "./connectivity-validator.js";

function key(x, y) {
  return `${x},${y}`;
}

// NOTE (C-SHARE-1): fragmentTopology below is a fragment-local mask predicate
// (unspecified cells count as passable) used only for modifier effect deltas.
// It is a deliberately different, documented notion — not the world-level
// traversability used for connectivity, placement and the metrics below.
function fragmentTopology(fragment) {
  const { width, height } = fragment.bounds;
  let floors = 0, deadEnds = 0, edges = 0;
  const passable = index => fragment.wallMask[index] === 0 && fragment.objectCollisionMask[index] === 0;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const index = y * width + x;
    if (!passable(index)) continue;
    floors += 1;
    let degree = 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < width && ny < height && passable(ny * width + nx)) degree += 1;
    }
    edges += degree;
    if (degree === 1) deadEnds += 1;
  }
  return { floorRatio: floors / (width * height), deadEndRatio: floors ? deadEnds / floors : 0, cycleDensity: floors ? Math.max(0, edges / 2 - floors + 1) / floors : 0 };
}

export function modifierEffectMetrics(base, modified) {
  if (!base?.bounds || !modified?.bounds || base.bounds.width !== modified.bounds.width || base.bounds.height !== modified.bounds.height) throw new Error("同じboundsのMapFragmentが必要です");
  const cells = base.bounds.width * base.bounds.height;
  let collision = 0, walkability = 0, materials = 0, objects = 0, decorations = 0;
  for (let index = 0; index < cells; index++) {
    const baseCollision = base.wallMask[index] || base.objectCollisionMask[index] ? 1 : 0;
    const modifiedCollision = modified.wallMask[index] || modified.objectCollisionMask[index] ? 1 : 0;
    if (baseCollision !== modifiedCollision) collision += 1;
    if ((baseCollision === 0) !== (modifiedCollision === 0)) walkability += 1;
    if (base.floorMaterialMap[index] !== modified.floorMaterialMap[index] || base.wallMaterialMap[index] !== modified.wallMaterialMap[index]) materials += 1;
    if (base.objectMap[index] !== modified.objectMap[index]) objects += 1;
    if (base.decorationMap[index] !== modified.decorationMap[index]) decorations += 1;
  }
  const before = fragmentTopology(base), after = fragmentTopology(modified);
  const topology = Math.min(1,
    Math.abs(before.floorRatio - after.floorRatio)
    + Math.abs(before.deadEndRatio - after.deadEndRatio) * 2
    + Math.abs(before.cycleDensity - after.cycleDensity)
  );
  const baseTags = new Set(base.visualTags || []), modifiedTags = new Set(modified.visualTags || []);
  const tagUnion = new Set([...baseTags, ...modifiedTags]);
  const changedTags = [...tagUnion].filter(tag => baseTags.has(tag) !== modifiedTags.has(tag)).length;
  const channels = Object.freeze({
    collision: collision / cells,
    walkability: walkability / cells,
    materials: materials / cells,
    objects: objects / cells,
    decorations: decorations / cells,
    topology,
    visual: tagUnion.size ? changedTags / tagUnion.size : 0
  });
  const effectScore = Math.min(1,
    channels.collision * .2 + channels.walkability * .1 + channels.materials * .25
    + channels.objects * .1 + channels.decorations * .1 + channels.topology * .2 + channels.visual * .05
  );
  return Object.freeze({ effectScore, channels, topology: Object.freeze({ before: Object.freeze(before), after: Object.freeze(after) }) });
}

export function worldDiversityMetrics(world, bounds = world?.objectiveBounds) {
  if (!world || !bounds) throw new Error("Worldとboundsが必要です");
  // Analysis phase: one ensure, then read-only resolution from the snapshot
  // (GB-ACCESS-2).  An unresolved cell fails explicitly instead of counting as
  // floor or wall.
  const snapshot = analysisSnapshot(world, bounds);
  const collisionAt = (x, y) => snapshotRequiredCollision(snapshot, x, y);
  const tileAt = (x, y) => snapshotTileRequired(snapshot, x, y);
  // One normalized domain for the whole metric (C-CONN-5) and one domain
  // enumeration into a traversable grid. Degree / clearance below come from
  // the shared authoritative definitions (C-SHARE-1), so placement scores
  // and reported metrics cannot diverge.
  const domain = normalizeSearchDomain(bounds);
  const gridWidth = domain.width, gridHeight = domain.height;
  const traversableGrid = new Uint8Array(gridWidth * gridHeight);
  for (let gy = 0; gy < gridHeight; gy++) for (let gx = 0; gx < gridWidth; gx++) {
    if (!snapshotRequiredCollision(snapshot, domain.x + gx, domain.y + gy)) traversableGrid[gy * gridWidth + gx] = 1;
  }
  const floors = [];
  const materials = new Map();
  let walls = 0, edges = 0, deadEnds = 0, junctions = 0, openness = 0, waterCells = 0, obstacleCells = 0;
  const chamberFloor = new Set();
  const withinBounds = (x, y) => x >= domain.x && y >= domain.y && x < domain.x + domain.width && y < domain.y + domain.height;
  for (let y = domain.y; y < domain.y + domain.height; y++) for (let x = domain.x; x < domain.x + domain.width; x++) {
    const tile = tileAt(x, y);
    if (collisionAt(x, y)) {
      walls += 1;
      if (tile.objectId) obstacleCells += 1;
      if (/water|river|canal|swamp/i.test(`${tile.floorMaterialId || ""} ${tile.wallMaterialId || ""}`)) waterCells += 1;
      continue;
    }
    floors.push({ x, y });
    const material = tile.floorMaterialId || "unbound";
    materials.set(material, (materials.get(material) || 0) + 1);
    if (tile.objectId) obstacleCells += 1;
    if (/water|river|canal|swamp/i.test(`${tile.floorMaterialId || ""} ${tile.wallMaterialId || ""}`)) waterCells += 1;
    const degree = cellDegreeAt(traversableGrid, gridWidth, gridHeight, x - domain.x, y - domain.y);
    edges += degree;
    if (degree === 1) deadEnds += 1;
    if (degree >= 3) junctions += 1;
    if (degree >= 3) chamberFloor.add(key(x, y));
    openness += cellClearanceAt(traversableGrid, gridWidth, gridHeight, x - domain.x, y - domain.y);
  }
  const floorSet = new Set(floors.map(cell => key(cell.x, cell.y)));
  const seen = new Set();
  let components = 0;
  for (const start of floors) {
    const startKey = key(start.x, start.y);
    if (seen.has(startKey)) continue;
    components += 1;
    const queue = [start];
    seen.add(startKey);
    for (let head = 0; head < queue.length; head++) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const next = { x: queue[head].x + dx, y: queue[head].y + dy }, nextKey = key(next.x, next.y);
      if (!floorSet.has(nextKey) || seen.has(nextKey)) continue;
      seen.add(nextKey);
      queue.push(next);
    }
  }
  const cells = bounds.width * bounds.height;
  const chamberSizes = [];
  const chamberSeen = new Set();
  for (const startKey of chamberFloor) {
    if (chamberSeen.has(startKey)) continue;
    let size = 0;
    const queue = [startKey];
    chamberSeen.add(startKey);
    for (let head = 0; head < queue.length; head++) {
      size += 1;
      const [x, y] = queue[head].split(",").map(Number);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const next = key(x + dx, y + dy);
        if (!chamberFloor.has(next) || chamberSeen.has(next)) continue;
        chamberSeen.add(next);
        queue.push(next);
      }
    }
    chamberSizes.push(size);
  }
  chamberSizes.sort((left, right) => left - right);
  const chamberDistribution = Object.freeze({
    count: chamberSizes.length,
    minimum: chamberSizes[0] || 0,
    maximum: chamberSizes.at(-1) || 0,
    average: chamberSizes.length ? chamberSizes.reduce((sum, value) => sum + value, 0) / chamberSizes.length : 0,
    median: chamberSizes.length ? chamberSizes[Math.floor((chamberSizes.length - 1) / 2)] : 0
  });
  const undirectedEdges = edges / 2;
  const cycleRank = Math.max(0, Math.round(undirectedEdges - floors.length + components));
  const materialEntropy = floors.length ? [...materials.values()].reduce((sum, count) => {
    const probability = count / floors.length;
    return sum - probability * Math.log2(probability);
  }, 0) : 0;
  return Object.freeze({
    cells,
    floorCount: floors.length,
    wallCount: walls,
    floorRatio: floors.length / cells,
    wallRatio: walls / cells,
    connectedComponents: components,
    deadEnds,
    junctions,
    cycleRank,
    averageOpenness: floors.length ? openness / floors.length : 0,
    waterRatio: waterCells / cells,
    obstacleRatio: obstacleCells / cells,
    chamberDistribution,
    materialEntropy,
    materialCounts: Object.freeze(Object.fromEntries([...materials].sort(([left], [right]) => left.localeCompare(right))))
  });
}
