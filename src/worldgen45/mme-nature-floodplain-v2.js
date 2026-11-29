import { captureRequiredRegion, verifyRequiredRegion } from "./required-region.js";
import { fungalGeometry } from "./mme-fungal-producer.js";
import {
  hash,
  field,
  random,
  palette,
  writable,
  paint,
  biomeOwners,
  open,
} from "./mme-nature-fields.js";
// Connected stochastic growth starts at the authentic signed organism. Every
// added cell has a cardinal parent; the signed envelope/compound is never owned.
export function produceFloodplainV2(f, o) {
  const { selection, profile, seed, floor } = o,
    p = palette(f),
    web = p.floorAsset("core:floor-mycelial-web");
  const mud = p.ground("surface-mud"),
    dry = p.ground("surface-forest-floor"),
    moss = p.ground("surface-moss"),
    gravel = p.ground("surface-gravel"),
    root = p.wall("wall-root"),
    dec = [
      "small-mushroom",
      "reed-clump",
      "moss-patch",
      "leaf-litter",
      "pebble-cluster",
    ].map(p.decor),
    geometry = fungalGeometry(floor, selection.variant),
    px = selection.patchBounds.x - f.bounds.x,
    py = selection.patchBounds.y - f.bounds.y,
    cx = px + 8,
    cy = py + 9,
    ownership = new Uint8Array(4096),
    habitats = new Uint8Array(4096),
    grown = new Uint8Array(4096),
    seen = new Uint8Array(4096),
    queue = [];
  for (let i = 0; i < 4096; i++) {
    const lx = (i % 64) - px,
      ly = (i >> 6) - py;
    if (
      writable(f, o, i) &&
      !geometry.envelope.has(`${lx},${ly}`) &&
      !(lx >= 3 && lx <= 13 && ly >= 3 && ly <= 14)
    )
      ownership[i] = 1;
  }
  for (const k of geometry.tissue) {
    const [x, y] = k.split(",").map(Number),
      i = (py + y) * 64 + px + x;
    if (i >= 0 && i < 4096) {
      seen[i] = 1;
      queue.push(i);
    }
  }
  const r = random(seed ^ Math.imul(floor, 1301)),
    outbreak = r() > 0.13,
    radius = 14 + r() * 13 + floor * 1.2;
  let written = 0;
  if (outbreak)
    for (let h = 0; h < queue.length; h++) {
      const i = queue[h],
        x = i % 64,
        y = i >> 6,
        neighbors = [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ].sort(
          (a, b) =>
            hash(x + a[0], y + a[1], seed ^ 199) -
            hash(x + b[0], y + b[1], seed ^ 199),
        );
      for (const [dx, dy] of neighbors) {
        const nx = x + dx,
          ny = y + dy,
          j = ny * 64 + nx;
        if (nx < 2 || ny < 2 || nx > 61 || ny > 61 || seen[j] || !ownership[j])
          continue;
        seen[j] = 1;
        const d = Math.hypot(nx - cx, ny - cy),
          humidity = field(nx, ny, seed ^ 881, 13),
          edge = radius * (0.74 + 0.5 * field(nx, ny, seed ^ 991, 17));
        if (d > edge || hash(nx, ny, seed ^ 844) > 0.6 + humidity * 0.34)
          continue;
        grown[j] = 1;
        queue.push(j);
        written++;
      }
    }
  for (let i = 0; i < 4096; i++) {
    if (!ownership[i]) continue;
    const x = i % 64,
      y = i >> 6,
      n = hash(x, y, seed ^ Math.imul(floor, 119)),
      wet = field(x, y, seed ^ 881, 13),
      eroded = field(x, y, seed ^ 223, 12) > 0.68 - floor * 0.025,
      blocked =
        !grown[i] &&
        Math.hypot(x - cx, y - cy) > 18 &&
        wet < 0.5 &&
        field(x, y, seed ^ 223, 12) > 0.42 &&
        n < 0.16;
    paint(
      f,
      i,
      grown[i]
        ? web
        : eroded
          ? gravel
          : wet > 0.57
            ? moss
            : wet < 0.35
              ? dry
              : mud,
      blocked ? root : 0,
      !blocked && n > 0.81
        ? dec[grown[i] ? 0 : eroded ? 4 : wet > 0.57 ? 1 : wet < 0.35 ? 3 : 2]
        : 0,
    );
    habitats[i] = grown[i] ? 1 : eroded ? 3 : wet < 0.35 ? 2 : 0;
  }
  const candidates = [];
  for (let i = 0; i < 4096; i++) {
    if (
      !ownership[i] ||
      grown[i] ||
      !open(f, i) ||
      ![i - 1, i + 1, i - 64, i + 64].every((j) => open(f, j))
    )
      continue;
    const d = Math.hypot((i % 64) - cx, (i >> 6) - cy);
    if (d >= 36 && d <= 48) candidates.push(i);
  }
  candidates.sort((a, b) => hash(a, 333, seed) - hash(b, 333, seed));
  const spawnIndex = candidates[0];
  if (spawnIndex === undefined)
    throw Error("fungal floodplain has no genuine outside approach");
  const receipt = {
    schemaVersion: profile.schemaVersion,
    world: "W05",
    floor,
    chapter: profile.chapters[floor - 1],
    spawnIndex,
    nucleusCentre: { x: cx, y: cy },
    worldTissueWritten: written,
    outbreak,
    growthRadius: radius,
    growthAttempts: seen.reduce((a, b) => a + b, 0),
    authority:
      "connected growth on unreserved formal land; signed v4 envelope/compound unchanged",
  };
  f.decorationMap[spawnIndex] = 0;
  f.compatibility = { ...f.compatibility, natureContent: receipt };
  return {
    receipt,
    ownership,
    biomeIntent: {
      ownership,
      habitats,
      sourceBounds: { x: px, y: py, width: 16, height: 16 },
    },
  };
}

export function applyFloodplainBiomes(f, projection, intent) {
  const names = ["flood", "fungal-wood", "levee", "scar"],
    owners = biomeOwners(f, names, projection);
  const hasOwnedForest = intent.ownership.some((owned, index) => owned && f.biomeMap[index] === owners['fungal-wood']);
  const requiredForest = hasOwnedForest ? captureRequiredRegion(f, {
    id: 'upstream-canopy', minimumCandidates: 1, channels: ['biomeMap'], allowedChanges: ['decorationMap'],
    select: index => intent.ownership[index] && f.biomeMap[index] === owners['fungal-wood']
  }) : null;
  let retainedForestCells = 0,
    regionClearanceCells = 0;
  for (let i = 0; i < 4096; i++) {
    if (!intent.ownership[i]) continue;
    // The existing core Region is a real upstream canopy-biome consumer.
    // Preserve that authority instead of inventing a replacement forest cell.
    const originalForest = requiredForest?.contains(i) || false;
    if (originalForest) {
      retainedForestCells++;
      const x = (i % 64) - intent.sourceBounds.x,
        y = (i >> 6) - intent.sourceBounds.y;
      // Cosmetic clearance for its genuine in-patch candidate pool; the signed
      // envelope/compound is excluded by ownership and never modified here.
      if (
        x > 0 &&
        y > 0 &&
        x < intent.sourceBounds.width - 1 &&
        y < intent.sourceBounds.height - 1
      ) {
        f.decorationMap[i] = 0;
        regionClearanceCells++;
      }
    } else f.biomeMap[i] = owners[names[intent.habitats[i]]];
  }
  Object.assign(f.compatibility.natureContent, {
    retainedForestCells,
    regionClearanceCells,
  });
  if (requiredForest) verifyRequiredRegion(f, requiredForest);
}
