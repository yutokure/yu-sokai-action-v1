// MEX-11.8 (CONTRACT-DELTA D-13): the Goal structure geometry shared by the
// Goal producer (mme-goal-structure.js) and the Goal verifier
// (mme-goal-verifier.js). A region-interior Goal is a physical room behind one
// doorway, reached by a corridor that is at least 24 downstream steps long. The
// 16x16 template is the 11.4 geometry, unchanged. The 12x12 template is the
// successor fallback used only when no spawn-reachable 16x16 placement exists
// on the final map; it keeps the same semantics (entry, corridor with the
// detour, one doorway, a room of at least 16 cells, the target inside the room).
// The refuge geometry is unchanged and is not rotated.

// Template cells are patch-local, row-major with `side` columns.
export const REGION_INTERIOR_TEMPLATES = Object.freeze([
  Object.freeze({
    side: 16,
    entry: Object.freeze({ x: 1, y: 1 }),
    target: Object.freeze({ x: 5, y: 12 }),
    corridor: Object.freeze([[0, 1, 13, 1], [13, 1, 13, 5], [13, 5, 5, 5], [5, 5, 5, 9]]),
    room: Object.freeze({ x1: 3, x2: 8, y1: 10, y2: 13 }),
    door: Object.freeze({ x: 5, y: 9 })
  }),
  Object.freeze({
    side: 12,
    entry: Object.freeze({ x: 1, y: 1 }),
    target: Object.freeze({ x: 4, y: 8 }),
    corridor: Object.freeze([[0, 1, 10, 1], [10, 1, 10, 4], [10, 4, 1, 4], [1, 4, 1, 6]]),
    room: Object.freeze({ x1: 1, x2: 7, y1: 6, y2: 9 }),
    door: Object.freeze({ x: 1, y: 5 })
  })
]);

export function templateForSide(side) {
  const template = REGION_INTERIOR_TEMPLATES.find(row => row.side === side);
  if (!template) throw new RangeError(`no region-interior Goal template for side ${side}`);
  return template;
}

// Quarter-turn rotations of a square patch. Rotation 0 is the identity, so the
// first rotation tried is always the template as authored.
export function rotatePatchPoint(point, rotation, side) {
  let { x, y } = point;
  for (let turn = 0; turn < rotation; turn++) {
    const nextX = side - 1 - y;
    const nextY = x;
    x = nextX;
    y = nextY;
  }
  return { x, y };
}

export function rectCells(rect) {
  const cells = [];
  for (let y = rect.y1; y <= rect.y2; y++) for (let x = rect.x1; x <= rect.x2; x++) cells.push({ x, y });
  return cells;
}

// The one-cell ring around the room (corners included). Every ring cell is a
// wall except the doorway.
export function roomRingCells(rect) {
  const ring = [];
  for (let x = rect.x1 - 1; x <= rect.x2 + 1; x++) { ring.push({ x, y: rect.y1 - 1 }); ring.push({ x, y: rect.y2 + 1 }); }
  for (let y = rect.y1; y <= rect.y2; y++) { ring.push({ x: rect.x1 - 1, y }); ring.push({ x: rect.x2 + 1, y }); }
  return ring;
}

// Producer work bound (visits). A region-interior search visits each
// (template, rotation, position, patch cell) at most once.
export function goalProducerWorkLimit(kind, windowCells) {
  if (kind !== 'region-interior') return 1000000;
  return REGION_INTERIOR_TEMPLATES.reduce((sum, template) => sum + 4 * windowCells * template.side * template.side, 0);
}
