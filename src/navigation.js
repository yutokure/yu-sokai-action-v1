const CARDINAL_DIRECTIONS = Object.freeze([
  Object.freeze({ x: 0, y: -1, name: "up" }),
  Object.freeze({ x: 1, y: 0, name: "right" }),
  Object.freeze({ x: 0, y: 1, name: "down" }),
  Object.freeze({ x: -1, y: 0, name: "left" })
]);

function gridSize(grid) {
  const height = Array.isArray(grid) ? grid.length : 0;
  const width = height && grid[0]?.length ? grid[0].length : 0;
  return { width, height };
}

function pointCell(point, width, height) {
  if (!point || !width || !height) return null;
  const x = Math.max(0, Math.min(width - 1, Math.floor(Number(point.x))));
  const y = Math.max(0, Math.min(height - 1, Math.floor(Number(point.y))));
  return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
}

function floorAt(grid, x, y) {
  return grid[y]?.[x] === 0;
}

function centered(cell) {
  return { x: cell.x + 0.5, y: cell.y + 0.5 };
}

function makeDistanceRows(width, height) {
  return Array.from({ length: height }, () => new Int32Array(width).fill(-1));
}

export function computePathDistances(grid, start) {
  const { width, height } = gridSize(grid);
  const distances = makeDistanceRows(width, height);
  const origin = pointCell(start, width, height);
  if (!origin || !floorAt(grid, origin.x, origin.y)) return distances;
  const queueX = new Int32Array(width * height);
  const queueY = new Int32Array(width * height);
  let head = 0;
  let tail = 1;
  queueX[0] = origin.x;
  queueY[0] = origin.y;
  distances[origin.y][origin.x] = 0;
  while (head < tail) {
    const x = queueX[head];
    const y = queueY[head++];
    const nextDistance = distances[y][x] + 1;
    for (const direction of CARDINAL_DIRECTIONS) {
      const nx = x + direction.x;
      const ny = y + direction.y;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      if (!floorAt(grid, nx, ny) || distances[ny][nx] >= 0) continue;
      distances[ny][nx] = nextDistance;
      queueX[tail] = nx;
      queueY[tail++] = ny;
    }
  }
  return distances;
}

function stableTargetOrder(left, right) {
  const leftNumber = Number(left?.id);
  const rightNumber = Number(right?.id);
  if (Number.isFinite(leftNumber) && Number.isFinite(rightNumber) && leftNumber !== rightNumber) {
    return leftNumber - rightNumber;
  }
  const idOrder = String(left?.id ?? "").localeCompare(String(right?.id ?? ""), "en");
  if (idOrder) return idOrder;
  return (left?.__navigationIndex ?? 0) - (right?.__navigationIndex ?? 0);
}

export function selectTargetByPathDistance({ grid, start, targets = [] } = {}) {
  const { width, height } = gridSize(grid);
  if (!width || !height) return null;
  const distances = computePathDistances(grid, start);
  let best = null;
  for (let index = 0; index < targets.length; index++) {
    const target = targets[index];
    if (!target || target.alive === false) continue;
    const cell = pointCell(target, width, height);
    const distance = cell ? distances[cell.y][cell.x] : -1;
    if (distance < 0) continue;
    const candidate = { target, distance, cell, __navigationIndex: index };
    if (!best || distance < best.distance || distance === best.distance && stableTargetOrder(
      { ...target, __navigationIndex: index },
      { ...best.target, __navigationIndex: best.__navigationIndex }
    ) < 0) best = candidate;
  }
  if (!best) return null;
  delete best.__navigationIndex;
  return best;
}

export function isWithinAttackReach({ from, target, range, targetRadius = 0, hasLineOfSight = () => true } = {}) {
  if (!from || !target || !Number.isFinite(Number(range))) return false;
  const distance = Math.hypot(Number(target.x) - Number(from.x), Number(target.y) - Number(from.y));
  return distance <= Math.max(0, Number(range)) + Math.max(0, Number(targetRadius) || 0)
    && Boolean(hasLineOfSight(from, target));
}

function reconstructWaypoints(previous, startCell, goalCell) {
  const cells = [];
  let current = goalCell;
  while (current && (current.x !== startCell.x || current.y !== startCell.y)) {
    cells.push(current);
    const encoded = previous[current.y][current.x];
    if (encoded < 0) return [];
    current = { x: encoded & 0xffff, y: encoded >>> 16 };
  }
  cells.reverse();
  return cells.map(centered);
}

function directionTo(from, waypoint) {
  if (!waypoint) return null;
  const x = waypoint.x - from.x;
  const y = waypoint.y - from.y;
  const length = Math.hypot(x, y);
  if (length === 0) return null;
  return { x: x / length, y: y / length };
}

// Use the planner's endpoint even inside the normal waypoint handoff radius.
// A final combat waypoint can be the first point with both reach and sight.
// Scale a short final step so the movement controller lands on it exactly.
export function navigationDirectionFromPlan({ plan, start, stepDistance = 0 } = {}) {
  if (!start || !plan?.waypoints?.length) return null;
  while (plan.waypoints.length > 1) {
    const waypoint = plan.waypoints[0];
    if (Math.hypot(waypoint.x - start.x, waypoint.y - start.y) >= 0.12) break;
    plan.waypoints.shift();
  }
  const waypoint = plan.waypoints[0];
  const x = waypoint.x - start.x;
  const y = waypoint.y - start.y;
  const length = Math.hypot(x, y);
  if (length === 0) return null;
  const divisor = Math.max(length, Math.max(0, Number(stepDistance) || 0));
  return { x: x / divisor, y: y / divisor };
}

export function planNavigation({
  grid,
  start,
  target,
  attackRange = null,
  targetRadius = 0,
  arrivalDistance = 0.16,
  hasLineOfSight = () => true
} = {}) {
  const { width, height } = gridSize(grid);
  const startCell = pointCell(start, width, height);
  const targetCell = pointCell(target, width, height);
  if (!startCell || !targetCell || !floorAt(grid, startCell.x, startCell.y)) {
    return { status: "unreachable", distance: -1, waypoints: [], direction: null };
  }
  const attackPlan = attackRange !== null && attackRange !== undefined && Number.isFinite(Number(attackRange));
  const reached = point => attackPlan
    ? isWithinAttackReach({ from: point, target, range: Number(attackRange), targetRadius, hasLineOfSight })
    : Math.hypot(target.x - point.x, target.y - point.y) <= Math.max(0, Number(arrivalDistance) || 0);
  if (reached(start)) return { status: "ready", distance: 0, waypoints: [], direction: null };
  if (!attackPlan && !floorAt(grid, targetCell.x, targetCell.y)) {
    return { status: "unreachable", distance: -1, waypoints: [], direction: null };
  }

  const distances = makeDistanceRows(width, height);
  const previous = Array.from({ length: height }, () => new Int32Array(width).fill(-1));
  const queueX = new Int32Array(width * height);
  const queueY = new Int32Array(width * height);
  let head = 0;
  let tail = 1;
  queueX[0] = startCell.x;
  queueY[0] = startCell.y;
  distances[startCell.y][startCell.x] = 0;
  let goal = null;
  while (head < tail) {
    const x = queueX[head];
    const y = queueY[head++];
    const candidatePoint = centered({ x, y });
    if (attackPlan ? reached(candidatePoint) : x === targetCell.x && y === targetCell.y) {
      goal = { x, y };
      break;
    }
    const nextDistance = distances[y][x] + 1;
    for (const direction of CARDINAL_DIRECTIONS) {
      const nx = x + direction.x;
      const ny = y + direction.y;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      if (!floorAt(grid, nx, ny) || distances[ny][nx] >= 0) continue;
      distances[ny][nx] = nextDistance;
      previous[ny][nx] = (y << 16) | x;
      queueX[tail] = nx;
      queueY[tail++] = ny;
    }
  }
  if (!goal) return { status: "unreachable", distance: -1, waypoints: [], direction: null };

  let waypoints = reconstructWaypoints(previous, startCell, goal);
  if (goal.x === startCell.x && goal.y === startCell.y) waypoints = [centered(startCell)];
  if (!attackPlan) {
    if (!waypoints.length) waypoints = [{ x: target.x, y: target.y }];
    else waypoints[waypoints.length - 1] = { x: target.x, y: target.y };
  }
  while (waypoints.length > 1 && Math.hypot(waypoints[0].x - start.x, waypoints[0].y - start.y) < 0.1) waypoints.shift();
  const direction = directionTo(start, waypoints[0]);
  return {
    status: direction ? "moving" : "ready",
    distance: distances[goal.y][goal.x],
    waypoints,
    direction
  };
}

export function nextNavigationDirection(options = {}) {
  return planNavigation(options).direction;
}

export function nearestReachableFloor(grid, start, requested) {
  const { width, height } = gridSize(grid);
  const origin = pointCell(start, width, height);
  if (!origin || !floorAt(grid, origin.x, origin.y) || !requested) return null;
  const distances = computePathDistances(grid, start);
  let best = null;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const pathDistance = distances[y][x];
      if (pathDistance < 0) continue;
      const center = centered({ x, y });
      const correctionDistance = (center.x - requested.x) ** 2 + (center.y - requested.y) ** 2;
      const candidate = { ...center, cellX: x, cellY: y, pathDistance, correctionDistance };
      if (!best
        || correctionDistance < best.correctionDistance
        || correctionDistance === best.correctionDistance && pathDistance < best.pathDistance
        || correctionDistance === best.correctionDistance && pathDistance === best.pathDistance && (y < best.cellY || y === best.cellY && x < best.cellX)) {
        best = candidate;
      }
    }
  }
  return best;
}

export { CARDINAL_DIRECTIONS };
