import {
  hash,
  field,
  random,
  palette,
  writable,
  paint,
  receipt,
  biomeOwners,
  landscapeFrame,
  cardinalPath,
  pathCells,
} from "./mme-nature-fields.js";
export function produceValleyV2(f, o) {
  const r = random(o.seed ^ Math.imul(o.floor, 1709)),
    frame = landscapeFrame(o.seed ^ 6011),
    p = palette(f),
    cliff = p.wall("wall-cave-rock"),
    root = p.wall("wall-root"),
    forest = p.ground("surface-forest-floor"),
    moss = p.ground("surface-moss"),
    gravel = p.ground("surface-gravel"),
    dec = [
      "fern",
      "sapling",
      "pebble-cluster",
      "moss-patch",
      "leaf-litter",
    ].map(p.decor),
    owners = biomeOwners(f, ["damp-valley", "seed-woodland", "valley-ridge"]);
  const spawn = [7, 48 + Math.floor(r() * 5)],
    split = [25 + Math.floor(r() * 5), 34 + Math.floor(r() * 6)],
    target = [50 + Math.floor(r() * 5), 17 + Math.floor(r() * 22)],
    join = [target[0] - 12 - Math.floor(r() * 3), 24 + Math.floor(r() * 8)],
    rx = Math.min(5.3 + o.floor * 0.5 + r() * 2, 60 - target[0]),
    ry = 4.8 + o.floor * 0.4 + r() * 2,
    count = 2 + Math.floor(r() * 3),
    up = [split],
    down = [split];
  for (let n = 1; n <= count; n++) {
    const x = Math.round(split[0] + ((join[0] - split[0]) * n) / (count + 1));
    up.push([x, 12 + Math.floor(r() * 9)]);
    down.push([x, 44 + Math.floor(r() * 9)]);
  }
  up.push(join);
  down.push(join);
  const upper = cardinalPath(up),
    lower = cardinalPath(down),
    entry = cardinalPath([spawn, [18, 46 + Math.floor(r() * 5)], split]),
    inside = cardinalPath([join, [49, join[1]], target]),
    paths = [...upper, ...lower, ...entry, ...inside],
    corridor = pathCells(paths, 1.45),
    wetPath = pathCells(lower, 1.45),
    pockets = [];
  for (const [path, sign] of [
    [upper, -1],
    [lower, 1],
  ])
    for (let n = 0; n < 4; n++) {
      if (r() < 0.58) continue;
      const a = path[Math.floor(path.length * (0.3 + r() * 0.4))],
        cy = Math.max(5, Math.min(58, a.y + sign * (3 + r() * 3)));
      if (Math.hypot(a.x - join[0], cy - join[1]) < 10) continue;
      pockets.push({ x: a.x, y: cy, rx: 2 + r() * 2, ry: 2 + r() * 2 });
      for (const i of pathCells(
        cardinalPath([
          [a.x, a.y],
          [a.x, Math.round(cy)],
        ]),
        1.1,
      ))
        corridor.add(i);
    }
  const ridge = {
    front: 19 + r() * 11,
    north: 3 + r() * 5,
    south: 55 + r() * 5,
  };
  const hiddenCells = [];
  for (let i = 0; i < 4096; i++) {
    if (!writable(f, o, i)) continue;
    const wx = i % 64,
      wy = i >> 6,
      [x, y] = frame.local(wx, wy),
      j = y * 64 + x,
      n = hash(x, y, o.seed),
      mass =
        x > ridge.front + 3 * (field(x, y, o.seed ^ 409, 11) - 0.5) &&
        y > ridge.north &&
        y < ridge.south,
      basin = ((x - target[0]) / rx) ** 2 + ((y - target[1]) / ry) ** 2 < 1,
      side = pockets.some(
        (a) => ((x - a.x) / a.rx) ** 2 + ((y - a.y) / a.ry) ** 2 < 1,
      ),
      path = corridor.has(j),
      blocked = mass
        ? !basin && !side && !path
        : !path && n < 0.11 && field(x, y, o.seed ^ 101, 14) > 0.4,
      wet = basin || side || wetPath.has(j);
    paint(
      f,
      i,
      mass ? (wet ? moss : gravel) : forest,
      blocked ? (mass ? cliff : root) : 0,
      !blocked && n > 0.83
        ? basin
          ? dec[1]
          : side
            ? dec[3]
            : mass
              ? dec[2]
              : dec[4]
        : 0,
    );
    f.biomeMap[i] =
      owners[
        basin
          ? "seed-woodland"
          : mass
            ? wet
              ? "damp-valley"
              : "valley-ridge"
            : "seed-woodland"
      ];
    if (basin) hiddenCells.push(i);
  }
  const a = frame.at(spawn),
    b = frame.at(target);
  return receipt(f, o, {
    spawnIndex: a.y * 64 + a.x,
    destinationIndex: b.y * 64 + b.x,
    split: frame.at(split),
    join: frame.at(join),
    branchPaths: [
      upper.map((a) => frame.at([a.x, a.y])),
      lower.map((a) => frame.at([a.x, a.y])),
    ],
    hiddenCells,
    basinRadius: Math.min(rx, ry),
    basinAxes: [rx, ry],
    ridge,
    pockets: pockets.map((a) => ({
      ...frame.at([a.x, a.y]),
      rx: a.rx,
      ry: a.ry,
    })),
    orientation: { turn: frame.turn, mirror: frame.mirror },
  });
}
