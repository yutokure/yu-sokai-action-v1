import { encodeCollisionBinary } from "./collision-codec.js";

function cellKey(x, y) {
  return `${x},${y}`;
}

export class CollisionGridEditor3 {
  constructor(width, height, { maximum = 1024, historyLimit = 100 } = {}) {
    this.maximum = maximum;
    this.historyLimit = Math.max(1, Math.floor(historyLimit));
    this.undoStack = [];
    this.redoStack = [];
    this.resize(width, height, { snapshot: false });
  }

  resize(width, height, { snapshot = true } = {}) {
    const w = Math.floor(Number(width) || 0);
    const h = Math.floor(Number(height) || 0);
    if (w < 3 || h < 3 || w > this.maximum || h > this.maximum) throw new Error(`編集グリッドは3〜${this.maximum}セルです`);
    if (snapshot && this.grid) this.snapshot();
    const previous = this.grid;
    const previousWidth = this.width || 0;
    const previousHeight = this.height || 0;
    this.width = w;
    this.height = h;
    this.grid = new Uint8Array(w * h);
    this.grid.fill(1);
    if (previous) {
      for (let y = 0; y < Math.min(h, previousHeight); y++) for (let x = 0; x < Math.min(w, previousWidth); x++) this.grid[y * w + x] = previous[y * previousWidth + x];
    }
    this.forceBorder();
  }

  index(x, y) {
    const tx = Math.floor(Number(x));
    const ty = Math.floor(Number(y));
    return tx < 0 || ty < 0 || tx >= this.width || ty >= this.height ? -1 : ty * this.width + tx;
  }

  value(x, y) {
    const index = this.index(x, y);
    return index < 0 ? 1 : this.grid[index];
  }

  snapshot() {
    this.undoStack.push({ width: this.width, height: this.height, grid: this.grid.slice() });
    while (this.undoStack.length > this.historyLimit) this.undoStack.shift();
    this.redoStack.length = 0;
  }

  restore(state) {
    this.width = state.width;
    this.height = state.height;
    this.grid = state.grid.slice();
  }

  undo() {
    const previous = this.undoStack.pop();
    if (!previous) return false;
    this.redoStack.push({ width: this.width, height: this.height, grid: this.grid.slice() });
    this.restore(previous);
    return true;
  }

  redo() {
    const next = this.redoStack.pop();
    if (!next) return false;
    this.undoStack.push({ width: this.width, height: this.height, grid: this.grid.slice() });
    this.restore(next);
    return true;
  }

  forceBorder() {
    for (let x = 0; x < this.width; x++) this.grid[x] = this.grid[(this.height - 1) * this.width + x] = 1;
    for (let y = 0; y < this.height; y++) this.grid[y * this.width] = this.grid[y * this.width + this.width - 1] = 1;
  }

  paint(x, y, collision, brushSize = 1, { snapshot = true } = {}) {
    if (snapshot) this.snapshot();
    const radius = Math.max(0, Math.floor((Math.max(1, Number(brushSize) || 1) - 1) / 2));
    for (let offsetY = -radius; offsetY <= radius; offsetY++) {
      for (let offsetX = -radius; offsetX <= radius; offsetX++) {
        const tx = Math.floor(x) + offsetX;
        const ty = Math.floor(y) + offsetY;
        const index = this.index(tx, ty);
        if (index >= 0 && tx > 0 && ty > 0 && tx < this.width - 1 && ty < this.height - 1) this.grid[index] = collision ? 1 : 0;
      }
    }
    this.forceBorder();
  }

  line(from, to, collision, brushSize = 1) {
    this.snapshot();
    const distance = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) * 2));
    for (let step = 0; step <= distance; step++) this.paint(from.x + (to.x - from.x) * step / distance, from.y + (to.y - from.y) * step / distance, collision, brushSize, { snapshot: false });
  }

  rectangle(from, to, collision, { filled = true } = {}) {
    this.snapshot();
    const minX = Math.floor(Math.min(from.x, to.x));
    const maxX = Math.floor(Math.max(from.x, to.x));
    const minY = Math.floor(Math.min(from.y, to.y));
    const maxY = Math.floor(Math.max(from.y, to.y));
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) if (filled || x === minX || x === maxX || y === minY || y === maxY) this.paint(x, y, collision, 1, { snapshot: false });
    }
  }

  floodFill(x, y, collision) {
    const start = this.index(x, y);
    if (start < 0 || this.grid[start] === (collision ? 1 : 0)) return false;
    this.snapshot();
    const target = this.grid[start];
    const queue = [{ x: Math.floor(x), y: Math.floor(y) }];
    const seen = new Set([cellKey(queue[0].x, queue[0].y)]);
    for (let head = 0; head < queue.length; head++) {
      const cell = queue[head];
      const index = this.index(cell.x, cell.y);
      if (index < 0 || this.grid[index] !== target) continue;
      if (cell.x > 0 && cell.y > 0 && cell.x < this.width - 1 && cell.y < this.height - 1) this.grid[index] = collision ? 1 : 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cell.x + dx;
        const ny = cell.y + dy;
        const key = cellKey(nx, ny);
        if (!seen.has(key) && this.index(nx, ny) >= 0) {
          seen.add(key);
          queue.push({ x: nx, y: ny });
        }
      }
    }
    this.forceBorder();
    return true;
  }

  invert() {
    this.snapshot();
    for (let index = 0; index < this.grid.length; index++) this.grid[index] = this.grid[index] ? 0 : 1;
    this.forceBorder();
  }

  importGrid({ width, height, grid }) {
    this.snapshot();
    this.width = width;
    this.height = height;
    this.grid = Uint8Array.from(grid, value => value ? 1 : 0);
    if (this.grid.length !== width * height) throw new Error("読込グリッドのサイズが一致しません");
    this.forceBorder();
  }

  binary() {
    return encodeCollisionBinary({ width: this.width, height: this.height, grid: this.grid });
  }

  playtestMap() {
    return { width: this.width, height: this.height, grid: Array.from({ length: this.height }, (_, y) => [...this.grid.slice(y * this.width, (y + 1) * this.width)]) };
  }
}
