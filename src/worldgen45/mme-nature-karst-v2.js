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
  oval,
} from "./mme-nature-fields.js";
export function produceKarstV2(f, o) {
  const r = random(o.seed ^ Math.imul(o.floor, 709)),
    frame = landscapeFrame(o.seed ^ 4001),
    p = palette(f),
    rock = p.wall("wall-cave-rock"),
    root = p.wall("wall-root"),
    gravel = p.ground("surface-gravel"),
    forest = p.ground("surface-forest-floor"),
    moss = p.ground("surface-moss"),
    dec = ["fern", "pebble-cluster", "moss-patch", "small-mushroom"].map(
      p.decor,
    ),
    owners = biomeOwners(f, ["doline", "old-wood", "pavement"]);
  const spawn = [7, 20 + Math.floor(r() * 26)],
    target = [48 + Math.floor(r() * 4), 23 + Math.floor(r() * 18)],
    radius = 5 + o.floor * 0.55 + r() * 0.7,
    entry = [20 + Math.floor(r() * 4), 18 + Math.floor(r() * 29)],
    lastX = Math.floor(target[0] - radius - 5),
    count = 2 + Math.floor(r() * 4),
    knots = [spawn, entry];
  for (let n = 1; n <= count; n++)
    knots.push([
      Math.round(entry[0] + ((lastX - entry[0]) * n) / count),
      13 + Math.floor(r() * 38),
    ]);
  knots.push([lastX, target[1]], target);
  const route = cardinalPath(knots),
    corridor = pathCells(route, 1.35),
    rooms = [],
    sidePaths = [],
    body = {
      x: 36 + r() * 7,
      y: 27 + r() * 10,
      rx: 20 + r() * 9 + o.floor * 0.35,
      ry: 20 + r() * 8,
      angle: r() * Math.PI,
    };
  for (let n = 0; n < 7; n++) {
    if (r() < 0.54) continue;
    const room = {
      x: 24 + r() * Math.max(1, lastX - 29),
      y: 12 + r() * 39,
      rx: 2.3 + r() * 2,
      ry: 2.3 + r() * 2,
      angle: 0,
    };
    if (
      oval(room.x, room.y, body) > 0.7 ||
      Math.hypot(room.x - target[0], room.y - target[1]) < radius + 6
    )
      continue;
    const centre = [Math.round(room.x), Math.round(room.y)],
      a = route
        .filter((a) => a.x < lastX - 1)
        .sort(
          (a, b) =>
            Math.hypot(a.x - centre[0], a.y - centre[1]) -
            Math.hypot(b.x - centre[0], b.y - centre[1]),
        )[0];
    if (!a) continue;
    rooms.push(room);
    sidePaths.push(...cardinalPath([[a.x, a.y], centre]));
  }
  const side = pathCells(sidePaths, 1.25);
  let rockCells = 0;
  for (let i = 0; i < 4096; i++) {
    if (!writable(f, o, i)) continue;
    const wx = i % 64,
      wy = i >> 6,
      [x, y] = frame.local(wx, wy),
      j = y * 64 + x,
      n = hash(x, y, o.seed),
      mass =
        oval(x, y, body) < 0.9 + 0.25 * field(x, y, o.seed ^ 873, 9) ||
        Math.hypot(x - target[0], y - target[1]) < radius + 4;
    const chamber = Math.hypot(x - target[0], y - target[1]) < radius,
      doline = rooms.some(
        (a) => ((x - a.x) / a.rx) ** 2 + ((y - a.y) / a.ry) ** 2 < 1,
      ),
      damp = field(x, y, o.seed ^ 441, 14) > 0.54 - o.floor * 0.035,
      path = corridor.has(j) || side.has(j),
      blocked = mass
        ? !chamber && !doline && !path
        : !path && n < 0.11 && field(x, y, o.seed ^ 17, 12) > 0.4;
    paint(
      f,
      i,
      mass ? ((chamber || doline) && damp ? moss : gravel) : forest,
      blocked ? (mass ? rock : root) : 0,
      !blocked && n > 0.84
        ? mass
          ? doline && damp
            ? dec[2]
            : dec[1]
          : n > 0.96
            ? dec[3]
            : dec[0]
        : 0,
    );
    f.biomeMap[i] =
      owners[
        mass
          ? (chamber || doline) && damp
            ? "doline"
            : "pavement"
          : "old-wood"
      ];
    rockCells += Number(mass && blocked);
  }
  const a = frame.at(spawn),
    b = frame.at(target);
  return receipt(f, o, {
    spawnIndex: a.y * 64 + a.x,
    destinationIndex: b.y * 64 + b.x,
    chamberRadius: radius,
    limestoneBody: body,
    rockCells,
    dolines: rooms.map((a) => ({
      ...frame.at([a.x, a.y]),
      radius: Math.min(a.rx, a.ry),
    })),
    graphKnots: knots.map(frame.at),
    orientation: { turn: frame.turn, mirror: frame.mirror },
  });
}
