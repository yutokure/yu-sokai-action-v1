import { clamp } from "./math.js";

export function createRng(seed = 1) {
  let state = (Number(seed) || 1) >>> 0;
  return () => {
    state += 0x6D2B79F5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const makeGrid = (width, height, value = 1) =>
  Array.from({ length: height }, () => Array(width).fill(value));

function carveRoom(grid, x, y, width, height) {
  for (let yy = y; yy < y + height; yy++) {
    for (let xx = x; xx < x + width; xx++) {
      if (grid[yy]?.[xx] !== undefined) grid[yy][xx] = 0;
    }
  }
}

function carveLine(grid, from, to) {
  let x = from.x;
  let y = from.y;
  while (x !== to.x) {
    grid[y][x] = 0;
    x += Math.sign(to.x - x);
  }
  while (y !== to.y) {
    grid[y][x] = 0;
    y += Math.sign(to.y - y);
  }
  grid[y][x] = 0;
}

function generateRooms(width, height, rng) {
  const grid = makeGrid(width, height, 1);
  const rooms = [];
  const target = clamp(Math.floor((width * height) / 120), 4, 18);
  for (let attempt = 0; attempt < target * 20 && rooms.length < target; attempt++) {
    const roomWidth = 4 + Math.floor(rng() * Math.max(3, Math.min(9, width / 5)));
    const roomHeight = 4 + Math.floor(rng() * Math.max(3, Math.min(8, height / 5)));
    const x = 1 + Math.floor(rng() * Math.max(1, width - roomWidth - 2));
    const y = 1 + Math.floor(rng() * Math.max(1, height - roomHeight - 2));
    const overlaps = rooms.some(room =>
      x < room.x + room.w + 2 && x + roomWidth + 2 > room.x &&
      y < room.y + room.h + 2 && y + roomHeight + 2 > room.y
    );
    if (overlaps) continue;
    carveRoom(grid, x, y, roomWidth, roomHeight);
    const room = { x, y, w: roomWidth, h: roomHeight, cx: x + Math.floor(roomWidth / 2), cy: y + Math.floor(roomHeight / 2) };
    if (rooms.length) {
      const previous = rooms[rooms.length - 1];
      if (rng() < 0.5) {
        carveLine(grid, { x: previous.cx, y: previous.cy }, { x: room.cx, y: previous.cy });
        carveLine(grid, { x: room.cx, y: previous.cy }, { x: room.cx, y: room.cy });
      } else {
        carveLine(grid, { x: previous.cx, y: previous.cy }, { x: previous.cx, y: room.cy });
        carveLine(grid, { x: previous.cx, y: room.cy }, { x: room.cx, y: room.cy });
      }
    }
    rooms.push(room);
  }
  if (!rooms.length) carveRoom(grid, 2, 2, width - 4, height - 4);
  return grid;
}

function generateCave(width, height, rng) {
  let grid = makeGrid(width, height, 1);
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) grid[y][x] = rng() < 0.46 ? 1 : 0;
  }
  for (let iteration = 0; iteration < 5; iteration++) {
    const next = makeGrid(width, height, 1);
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        let walls = 0;
        for (let yy = -1; yy <= 1; yy++) {
          for (let xx = -1; xx <= 1; xx++) if (grid[y + yy][x + xx]) walls++;
        }
        next[y][x] = walls >= 5 ? 1 : 0;
      }
    }
    grid = next;
  }
  const center = { x: Math.floor(width / 2), y: Math.floor(height / 2) };
  carveRoom(grid, center.x - 2, center.y - 2, 5, 5);
  keepLargestFloorRegion(grid, center);
  return grid;
}

function generateField(width, height, rng) {
  const grid = makeGrid(width, height, 1);
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) grid[y][x] = rng() < 0.08 ? 1 : 0;
  }
  carveRoom(grid, Math.floor(width / 2) - 2, Math.floor(height / 2) - 2, 5, 5);
  return grid;
}

export function generateMaze(width, height, rng) {
  const grid = makeGrid(width, height, 1);
  const start = { x: 1, y: 1 };
  const stack = [start];
  grid[1][1] = 0;
  const directions = [[2, 0], [-2, 0], [0, 2], [0, -2]];
  while (stack.length) {
    const current = stack[stack.length - 1];
    const choices = directions
      .map(([dx, dy]) => ({ x: current.x + dx, y: current.y + dy, dx, dy }))
      .filter(next => next.x > 0 && next.x < width - 1 && next.y > 0 && next.y < height - 1 && grid[next.y][next.x] === 1);
    if (!choices.length) {
      stack.pop();
      continue;
    }
    const next = choices[Math.floor(rng() * choices.length)];
    grid[current.y + next.dy / 2][current.x + next.dx / 2] = 0;
    grid[next.y][next.x] = 0;
    stack.push(next);
  }
  return grid;
}

function keepLargestFloorRegion(grid, preferred) {
  const height = grid.length;
  const width = grid[0].length;
  const seen = new Set();
  const regions = [];
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const key = `${x},${y}`;
      if (grid[y][x] || seen.has(key)) continue;
      const queue = [{ x, y }];
      const region = [];
      seen.add(key);
      while (queue.length) {
        const cell = queue.shift();
        region.push(cell);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = cell.x + dx;
          const ny = cell.y + dy;
          const nextKey = `${nx},${ny}`;
          if (nx <= 0 || ny <= 0 || nx >= width - 1 || ny >= height - 1 || grid[ny][nx] || seen.has(nextKey)) continue;
          seen.add(nextKey);
          queue.push({ x: nx, y: ny });
        }
      }
      regions.push(region);
    }
  }
  regions.sort((a, b) => b.length - a.length);
  let keep = regions[0] || [];
  const preferredRegion = regions.find(region => region.some(cell => cell.x === preferred.x && cell.y === preferred.y));
  if (preferredRegion && preferredRegion.length >= keep.length * 0.65) keep = preferredRegion;
  const keepSet = new Set(keep.map(cell => `${cell.x},${cell.y}`));
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) if (!grid[y][x] && !keepSet.has(`${x},${y}`)) grid[y][x] = 1;
  }
}

export const GENERATOR_TYPES = Object.freeze(["rooms", "cave", "field", "maze"]);

export function generateMap({ width, height, seed, type = "rooms" }) {
  const safeWidth = clamp(Math.floor(width), 15, 160);
  const safeHeight = clamp(Math.floor(height), 15, 160);
  const rng = createRng(seed);
  let grid;
  if (type === "cave") grid = generateCave(safeWidth, safeHeight, rng);
  else if (type === "field") grid = generateField(safeWidth, safeHeight, rng);
  else if (type === "maze") grid = generateMaze(safeWidth, safeHeight, rng);
  else grid = generateRooms(safeWidth, safeHeight, rng);
  for (let x = 0; x < safeWidth; x++) grid[0][x] = grid[safeHeight - 1][x] = 1;
  for (let y = 0; y < safeHeight; y++) grid[y][0] = grid[y][safeWidth - 1] = 1;
  return { grid, width: safeWidth, height: safeHeight, type, seed };
}

export function reachableCellCoverage(grid, start) {
  const height = grid.length;
  const width = grid[0]?.length ?? 0;
  const cells = [];
  const mask = new Uint8Array(width * height);
  const visit = (x, y) => {
    if (x < 0 || y < 0 || x >= width || y >= height || grid[y][x]) return;
    const index = y * width + x;
    if (mask[index]) return;
    mask[index] = 1;
    cells.push({ x, y });
  };
  const x = Math.floor(start.x), y = Math.floor(start.y);
  if (Number.isFinite(x) && Number.isFinite(y)) visit(x, y);
  for (let head = 0; head < cells.length; head++) {
    const { x, y } = cells[head];
    visit(x + 1, y);
    visit(x - 1, y);
    visit(x, y + 1);
    visit(x, y - 1);
  }
  return { cells, mask };
}

export function reachableCells(grid, start) {
  return reachableCellCoverage(grid, start).cells;
}

export function findNearestFloor(grid, x, y) {
  const height = grid.length;
  const width = grid[0].length;
  const queue = [{ x: clamp(Math.floor(x), 0, width - 1), y: clamp(Math.floor(y), 0, height - 1) }];
  const seen = new Set();
  while (queue.length) {
    const cell = queue.shift();
    const key = `${cell.x},${cell.y}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (!grid[cell.y]?.[cell.x]) return { x: cell.x + 0.5, y: cell.y + 0.5 };
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cell.x + dx;
      const ny = cell.y + dy;
      if (nx >= 0 && ny >= 0 && nx < width && ny < height) queue.push({ x: nx, y: ny });
    }
  }
  return { x: 1.5, y: 1.5 };
}

export function hasLineOfSight(grid, from, to) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const distance = Math.hypot(dx, dy);
  const steps = Math.max(1, Math.ceil(distance * 5));
  for (let i = 1; i < steps; i++) {
    const x = Math.floor(from.x + dx * i / steps);
    const y = Math.floor(from.y + dy * i / steps);
    if (grid[y]?.[x]) return false;
  }
  return true;
}

export function computeFlowField(grid, target) {
  const height = grid.length;
  const width = grid[0].length;
  const distances = Array.from({ length: height }, () => new Int32Array(width).fill(-1));
  const tx = clamp(Math.floor(target.x), 0, width - 1);
  const ty = clamp(Math.floor(target.y), 0, height - 1);
  if (grid[ty][tx]) return distances;
  const queue = [{ x: tx, y: ty }];
  distances[ty][tx] = 0;
  let head = 0;
  while (head < queue.length) {
    const cell = queue[head++];
    const nextDistance = distances[cell.y][cell.x] + 1;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cell.x + dx;
      const ny = cell.y + dy;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height || grid[ny][nx] || distances[ny][nx] >= 0) continue;
      distances[ny][nx] = nextDistance;
      queue.push({ x: nx, y: ny });
    }
  }
  return distances;
}
