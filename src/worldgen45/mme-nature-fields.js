// Pure, bounded environmental fields for the opt-in G01 stochastic successor.
// No shared RNG, retries, seed filtering or changes to Geography water ownership.
import { normalizeBinding } from "../core-visuals/bindings.js";
export const hash = (x, y, s) => {
  let n = Math.imul(x + 137, 374761393) ^ Math.imul(y + 271, 668265263) ^ s;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
const smooth = (t) => t * t * (3 - 2 * t),
  lerp = (a, b, t) => a + (b - a) * t;
export function field(x, y, s, scale = 16) {
  const u = x / scale,
    v = y / scale,
    a = Math.floor(u),
    b = Math.floor(v),
    tx = smooth(u - a),
    ty = smooth(v - b);
  return lerp(
    lerp(hash(a, b, s), hash(a + 1, b, s), tx),
    lerp(hash(a, b + 1, s), hash(a + 1, b + 1, s), tx),
    ty,
  );
}
export const relief = (x, y, s) =>
  0.68 * field(x, y, s, 23) +
  0.24 * field(x, y, s ^ 7349, 10) +
  0.08 * field(x, y, s ^ 9031, 4);
export function random(seed) {
  let k = 0;
  return () => hash(k++, 71, seed);
}
export function palette(f) {
  const add = (kind, raw) => {
    const a = f[`${kind}Bindings`],
      v = normalizeBinding(kind, raw);
    if (!a.length) a.push(null);
    let i = a.findIndex(
      (r, i) => i > 0 && JSON.stringify(r) === JSON.stringify(v),
    );
    if (i < 0) {
      if (a.length >= 256) throw Error("nature binding budget");
      i = a.length;
      a.push(v);
    }
    return i;
  };
  return {
    floorAsset: (id) => add("floor", { asset: id }),
    ground: (id) =>
      add("floor", {
        materialSet: "yu-standard-tiles:standard-materials",
        material: id,
      }),
    wall: (id) =>
      add("wall", {
        materialSet: "yu-standard-tiles:standard-materials",
        material: id,
      }),
    decor: (id) => add("decoration", { asset: `core:decor-${id}` }),
  };
}
export function writable(f, o, i) {
  const x = i % 64,
    y = i >> 6;
  return (
    x > 1 &&
    x < 62 &&
    y > 1 &&
    y < 62 &&
    o.landMask[i] &&
    !o.semanticMask[i] &&
    !f.protectedRouteMask[i]
  );
}
export function paint(f, i, ground, wall = 0, decor = 0) {
  f.floorMask[i] = Number(!wall);
  f.wallMask[i] = Number(!!wall);
  f.objectCollisionMask[i] = 0;
  f.objectMap[i] = 0;
  f.floorMaterialMap[i] = ground;
  f.wallMaterialMap[i] = wall;
  f.decorationMap[i] = decor;
}
// Candidate attempts are bounded opportunities, never a quota. Conditional
// acceptance can leave zero sites of any kind. Shapes overlap and can merge.
export function sites(seed, kinds, attempts = 14) {
  const r = random(seed),
    out = [];
  for (let n = 0; n < attempts; n++) {
    if (r() < 0.43) continue;
    out.push({
      kind: kinds[Math.floor(r() * kinds.length)],
      x: 6 + r() * 51,
      y: 6 + r() * 51,
      rx: 2 + r() * 7,
      ry: 2 + r() * 6,
      angle: r() * Math.PI,
    });
  }
  return out;
}
export function oval(x, y, p) {
  const c = Math.cos(p.angle),
    s = Math.sin(p.angle),
    dx = x - p.x,
    dy = y - p.y;
  return ((dx * c + dy * s) / p.rx) ** 2 + ((dy * c - dx * s) / p.ry) ** 2;
}
export const open = (f, i) =>
  !!(f.floorMask[i] && !f.wallMask[i] && !f.objectCollisionMask[i]);
export function distances(f, start) {
  const d = new Int32Array(4096).fill(-1),
    q = [start];
  if (!open(f, start)) return d;
  d[start] = 0;
  for (let h = 0; h < q.length; h++) {
    const i = q[h],
      x = i % 64,
      y = i >> 6;
    for (const j of [
      x > 0 ? i - 1 : -1,
      x < 63 ? i + 1 : -1,
      y > 0 ? i - 64 : -1,
      y < 63 ? i + 64 : -1,
    ])
      if (j >= 0 && d[j] < 0 && open(f, j)) {
        d[j] = d[i] + 1;
        q.push(j);
      }
  }
  return d;
}
// Select endpoints from the terrain's largest connected component, then from
// distant reachable clear ground. This does not carve a diagonal/canonical path.
export function selectJourney(f, o, score = () => 0, minDistance = 48) {
  const seen = new Uint8Array(4096);
  let largest = [];
  for (let i = 0; i < 4096; i++) {
    if (seen[i] || !open(f, i)) continue;
    const q = [i];
    seen[i] = 1;
    for (let h = 0; h < q.length; h++) {
      const j = q[h],
        x = j % 64,
        y = j >> 6;
      for (const k of [
        x > 0 ? j - 1 : -1,
        x < 63 ? j + 1 : -1,
        y > 0 ? j - 64 : -1,
        y < 63 ? j + 64 : -1,
      ])
        if (k >= 0 && !seen[k] && open(f, k)) {
          seen[k] = 1;
          q.push(k);
        }
    }
    if (q.length > largest.length) largest = q;
  }
  const candidates = largest.filter(
    (i) =>
      writable(f, o, i) &&
      [i - 1, i + 1, i - 64, i + 64].every((j) => open(f, j)),
  );
  candidates.sort((a, b) => hash(a, 13, o.seed) - hash(b, 13, o.seed));
  const spawn = candidates[0];
  if (spawn === undefined) throw Error("nature has no safe entry");
  const d = distances(f, spawn);
  let target = -1,
    best = -Infinity;
  for (const i of candidates) {
    if (d[i] < minDistance) continue;
    const s = score(i) + hash(i, 93, o.seed) * 0.28;
    if (s > best) {
      target = i;
      best = s;
    }
  }
  if (target < 0) throw Error("nature lacks a distant reachable destination");
  return { spawnIndex: spawn, destinationIndex: target };
}
export function receipt(f, o, data) {
  const r = {
    schemaVersion: o.profile.schemaVersion,
    world: o.profile.world,
    floor: o.floor,
    chapter: o.profile.chapters[o.floor - 1],
    destinationLandmarkId: o.profile.destinationLandmarkId,
    landmarkAsset: o.profile.landmarkAsset,
    authority: "unreserved-formal-land-only; stochastic-v2",
    terrainSeal: terrainFingerprint(f),
    ...data,
  };
  f.compatibility = { ...f.compatibility, natureContent: r };
  if (r.spawnIndex !== undefined) f.decorationMap[r.spawnIndex] = 0;
  if (r.destinationIndex !== undefined) f.decorationMap[r.destinationIndex] = 0;
  return r;
}
// A final reader checks terrain channels, not producer counters. Object/decoration
// placement remains owned by later landmark writers and is intentionally separate.
export function terrainFingerprint(f) {
  let h = 2166136261;
  for (let i = 0; i < 4096; i++)
    for (const a of [
      f.floorMask,
      f.wallMask,
      f.floorMaterialMap,
      f.wallMaterialMap,
      f.biomeMap,
    ])
      h = Math.imul(h ^ a[i], 16777619);
  return (h >>> 0).toString(16);
}
export function verifyTerrainSeal(f, code = "E_NATURE_CONTENT") {
  const r = f.compatibility?.natureContent;
  if (r?.schemaVersion !== "t01-nature-content-v2") return;
  if (r.terrainSeal !== terrainFingerprint(f)) {
    const e = Error("stochastic terrain changed after its authorized writer");
    e.code = code;
    throw e;
  }
}

export function biomeOwners(
  f,
  names,
  projection = f.compatibility?.worldgen45?.semanticProjection,
) {
  const rows = projection?.biomeCategoryLedger?.categories ?? [];
  return Object.fromEntries(
    names.map((name) => {
      const id = rows.find(
        (r) => r.categoryId === name || r.categoryId.endsWith("-" + name),
      )?.categoryIndex;
      if (!Number.isSafeInteger(id))
        throw Error("nature formal biome category missing: " + name);
      return [name, id];
    }),
  );
}

// Local coordinate frames orient a generated graph; the graph itself is sampled
// independently (knot counts, bends, branches and rooms are not a fixed template).
export function landscapeFrame(seed) {
  const turn = Math.floor(hash(29, 31, seed) * 4),
    mirror = hash(41, 43, seed) > 0.5;
  const rotate = (x, y, n) =>
    n === 0
      ? [x, y]
      : n === 1
        ? [63 - y, x]
        : n === 2
          ? [63 - x, 63 - y]
          : [y, 63 - x];
  return {
    turn,
    mirror,
    at: (p) => {
      let [x, y] = p;
      if (mirror) x = 63 - x;
      const [a, b] = rotate(x, y, turn);
      return { x: a, y: b };
    },
    local: (x, y) => {
      let [a, b] = rotate(x, y, (4 - turn) % 4);
      if (mirror) a = 63 - a;
      return [a, b];
    },
  };
}
export function cardinalPath(points) {
  const out = [];
  for (let n = 1; n < points.length; n++) {
    let [x, y] = points[n - 1];
    const [tx, ty] = points[n],
      dx = Math.abs(tx - x),
      dy = Math.abs(ty - y);
    let nx = 0,
      ny = 0;
    if (!out.length) out.push({ x, y });
    while (x !== tx || y !== ty) {
      if (
        x !== tx &&
        (y === ty ||
          (nx + 0.5) / Math.max(1, dx) < (ny + 0.5) / Math.max(1, dy))
      ) {
        x += Math.sign(tx - x);
        nx++;
      } else {
        y += Math.sign(ty - y);
        ny++;
      }
      out.push({ x, y });
    }
  }
  return out;
}
export function pathCells(path, radius = 1.3) {
  const cells = new Set();
  for (const p of path)
    for (let dy = -2; dy <= 2; dy++)
      for (let dx = -2; dx <= 2; dx++) {
        const x = p.x + dx,
          y = p.y + dy;
        if (
          x > 1 &&
          x < 62 &&
          y > 1 &&
          y < 62 &&
          dx * dx + dy * dy <= radius * radius
        )
          cells.add(y * 64 + x);
      }
  return cells;
}
