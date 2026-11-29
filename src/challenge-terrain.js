import { createRng, generateMaze } from "./generator.js";
import { carveLine, ensureConnectivity } from "./mods.js";

const directions = Object.freeze([[1, 0], [0, 1], [-1, 0], [0, -1]]);
const pick = (items, rng) => items[Math.floor(rng() * items.length)];
const integer = (min, max, rng) => min + Math.floor(rng() * (max - min + 1));
const wallGrid = (width, height) => Array.from({ length: height }, () => Array(width).fill(1));
const neighbors = (grid, x, y) => directions.reduce((count, [dx, dy]) => count + Number(grid[y + dy]?.[x + dx] === 0), 0);

function carveRect(grid, x, y, width, height) {
  for (let row = y; row < y + height; row++) grid[row].fill(0, x, x + width);
}

function carveCircle(grid, x, y, radius) {
  for (let dy = -radius; dy <= radius; dy++) {
    const span = Math.floor(Math.sqrt(radius ** 2 - dy ** 2));
    grid[y + dy].fill(0, x - span, x + span + 1);
  }
}

function field(width, height, rng) {
  const terrain = wallGrid(width, height);
  const density = Math.max(0.08, 0.15 / Math.sqrt(Math.min(width, height) / 20));
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) terrain[y][x] = Number(rng() < density);
  }
  ensureConnectivity(terrain);
  return terrain;
}

function cave(width, height, rng) {
  let terrain = wallGrid(width, height);
  const innerArea = (width - 2) * (height - 2);
  const target = Math.floor(innerArea * 0.42);
  const count = Math.max(2, Math.min(6, Math.floor(Math.min(width, height) / 10)));
  const inside = (x, y) => x > 0 && y > 0 && x < width - 1 && y < height - 1;
  const walkers = Array.from({ length: count }, () => ({ x: integer(1, width - 2, rng),
    y: integer(1, height - 2, rng), direction: integer(0, 3, rng) }));
  let opened = 0;
  const open = (x, y) => {
    if (!inside(x, y) || terrain[y][x] === 0) return;
    terrain[y][x] = 0;
    opened++;
  };
  for (let step = 0; step < innerArea * 4 && opened < target; step++) {
    for (const walker of walkers) {
      open(walker.x, walker.y);
      const [dx, dy] = directions[walker.direction];
      if (rng() < 0.15) {
        const side = rng() < 0.5 ? -1 : 1;
        open(walker.x - dy * side, walker.y + dx * side);
      }
      if (rng() < 0.28 || !inside(walker.x + dx, walker.y + dy)) {
        walker.direction = (walker.direction + pick([1, 2, 3], rng)) % directions.length;
        continue;
      }
      if (walkers.length < 6 && rng() < 0.03) {
        walkers.push({ x: walker.x, y: walker.y, direction: (walker.direction + 1) % directions.length });
      }
      walker.x += dx;
      walker.y += dy;
    }
  }
  const factor = Math.min(width, height) / 20;
  if (rng() < 0.8) {
    for (let i = 0; i < Math.max(2, Math.floor(factor * 0.8)); i++) {
      const radius = 3 + Math.floor(rng() * factor);
      carveCircle(terrain, integer(radius + 1, width - radius - 2, rng),
        integer(radius + 1, height - radius - 2, rng), radius);
    }
  }
  for (let pass = 0; pass < 2; pass++) {
    const smoothed = wallGrid(width, height);
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        let walls = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) walls += terrain[y + dy][x + dx];
        smoothed[y][x] = Number(walls >= 5);
      }
    }
    terrain = smoothed;
  }
  ensureConnectivity(terrain);
  return terrain;
}

function maze(width, height, rng, scale) {
  const raster = generateMaze(Math.floor((width - 1) / scale) + 1, Math.floor((height - 1) / scale) + 1, rng);
  const extraLinks = Math.floor(Math.min(width, height) / 10);
  for (let i = 0; i < extraLinks; i++) {
    const x = integer(1, raster[0].length - 2, rng);
    const y = integer(1, raster.length - 2, rng);
    if (raster[y][x] && neighbors(raster, x, y) === 2) raster[y][x] = 0;
  }
  if (scale === 1) return raster;
  const terrain = wallGrid(width, height);
  for (let y = 1; y < raster.length - 1; y++) {
    for (let x = 1; x < raster[0].length - 1; x++) {
      if (!raster[y][x]) carveRect(terrain, x * scale, y * scale, scale, scale);
    }
  }
  return terrain;
}

function poissonRoomCenters(width, height, radius, limit, rng) {
  const first = { x: integer(2, width - 3, rng), y: integer(2, height - 3, rng) };
  const centers = [first];
  const active = [first];
  while (active.length && centers.length < limit) {
    const index = integer(0, active.length - 1, rng);
    const anchor = active[index];
    let next;
    for (let attempt = 0; attempt < 30; attempt++) {
      const angle = rng() * Math.PI * 2;
      const distance = radius * (1 + rng());
      const x = Math.floor(anchor.x + Math.cos(angle) * distance);
      const y = Math.floor(anchor.y + Math.sin(angle) * distance);
      if (x < 2 || y < 2 || x > width - 3 || y > height - 3
        || centers.some(center => (center.x - x) ** 2 + (center.y - y) ** 2 < radius ** 2)) continue;
      next = { x, y };
      break;
    }
    if (!next) active.splice(index, 1);
    else {
      active.push(next);
      centers.push(next);
    }
  }
  return centers;
}

function rooms(width, height, rng, circular = false) {
  const terrain = wallGrid(width, height);
  const factor = Math.min(width, height) / 20;
  const target = Math.floor(circular ? 3 + factor * 1.5 : 4 + factor * 2) + integer(0, 1, rng);
  const minSpan = Math.floor(circular ? 2 + factor * 0.3 : 3 + factor * 0.5);
  const maxSpan = Math.floor(circular ? 4 + factor * 0.5 : 6 + factor);
  const accepted = [];
  const candidates = circular ? Array(target * 50).fill(null)
    : poissonRoomCenters(width, height, Math.max(3, Math.floor((minSpan + maxSpan) * 0.3)), target * 3, rng);
  for (const center of candidates) {
    if (accepted.length === target) break;
    const span = integer(minSpan, maxSpan, rng);
    if (circular) {
      const x = integer(span + 2, width - span - 3, rng);
      const y = integer(span + 2, height - span - 3, rng);
      if (accepted.some(room => Math.hypot(room.x - x, room.y - y) < span + room.radius + 3)) continue;
      carveCircle(terrain, x, y, span);
      accepted.push({ x, y, radius: span });
    } else {
      const roomHeight = integer(minSpan, maxSpan, rng);
      const left = Math.max(1, Math.min(width - span - 1, center.x - Math.floor(span / 2)));
      const top = Math.max(1, Math.min(height - roomHeight - 1, center.y - Math.floor(roomHeight / 2)));
      if (accepted.some(room => left < room.right + 2 && left + span + 2 > room.left
        && top < room.bottom + 2 && top + roomHeight + 2 > room.top)) continue;
      carveRect(terrain, left, top, span, roomHeight);
      accepted.push({ x: left + Math.floor(span / 2), y: top + Math.floor(roomHeight / 2),
        left, right: left + span, top, bottom: top + roomHeight });
    }
  }
  const first = accepted[0];
  if (circular) {
    if (accepted.length === 1) {
      // A large centered room can exclude every random placement on 1F.
      // The furthest corner has space for a second, reachable chamber.
      const x = first.x < width / 2 ? width - 5 : 4;
      const y = first.y < height / 2 ? height - 5 : 4;
      carveCircle(terrain, x, y, 2);
      accepted.push({ x, y });
    }
    for (let i = 1; i < accepted.length; i++) carveLine(terrain, accepted[i - 1], accepted[i]);
    if (accepted.length > 2) carveLine(terrain, accepted.at(-1), first);
    return terrain;
  }
  // Join rectangular rooms by their minimum spanning tree rather than by
  // placement order, which otherwise sends long corridors across the map.
  const connected = [first];
  const pending = accepted.slice(1);
  while (pending.length) {
    let closest;
    for (const from of connected) for (const [index, to] of pending.entries()) {
      const distance = (from.x - to.x) ** 2 + (from.y - to.y) ** 2;
      if (!closest || distance < closest.distance) closest = { from, to, index, distance };
    }
    carveLine(terrain, closest.from, closest.to);
    connected.push(...pending.splice(closest.index, 1));
  }
  return terrain;
}

function room(width, height, circular) {
  const terrain = wallGrid(width, height);
  const factor = Math.min(width, height) / 20;
  if (circular) {
    carveCircle(terrain, Math.floor(width / 2), Math.floor(height / 2), Math.floor(6 + factor * 1.5));
  } else {
    const span = Math.floor(8 + factor * 2);
    carveRect(terrain, Math.floor((width - span) / 2), Math.floor((height - span) / 2), span, span);
  }
  return terrain;
}

function snake(width, height, rng) {
  const targetX = width - 3;
  const targetY = height - 3;
  for (let trial = 0; trial <= 8; trial++) {
    const terrain = wallGrid(width, height);
    let x = 2, y = 2;
    terrain[y][x] = 0;
    while (x !== targetX || y !== targetY) {
      // Keep exactly one orthogonal neighbor so the path never crosses or
      // branches. If a detour traps the head, retry the same topology.
      const valid = directions.map(([dx, dy]) => [x + dx, y + dy]).filter(([nx, ny]) =>
        nx >= 2 && ny >= 2 && nx <= targetX && ny <= targetY && terrain[ny][nx] === 1 && neighbors(terrain, nx, ny) === 1);
      const toward = valid.filter(([nx, ny]) => nx + ny > x + y);
      const options = trial === 8 || toward.length > 0 && rng() < 0.85 ? toward : valid;
      if (!options.length) break;
      [x, y] = pick(options, rng);
      terrain[y][x] = 0;
    }
    if (x === targetX && y === targetY) return terrain;
  }
  throw new Error("The monotone challenge route failed to reach its endpoint");
}

const layouts = new Map([
  ["field", field], ["cave", cave],
  ["narrow-maze", (width, height, rng) => maze(width, height, rng, 1)],
  ["rooms", rooms], ["circle", (width, height) => room(width, height, true)],
  ["snake", snake], ["wide-maze", (width, height, rng) => maze(width, height, rng, 3)],
  ["circle-rooms", (width, height, rng) => rooms(width, height, rng, true)],
  ["single-room", (width, height) => room(width, height, false)]
]);

export function generateChallengeTerrain({ width, height, seed, type }) {
  const layout = layouts.get(type);
  if (!layout || ![width, height].every(size => Number.isInteger(size) && size >= 20 && size <= 65)
    || !Number.isSafeInteger(seed) || seed < 0 || seed > 0xffffffff) {
    throw new RangeError("Invalid classic challenge terrain request");
  }
  const grid = layout(width, height, createRng(seed));
  return { grid, width, height, seed, type };
}
