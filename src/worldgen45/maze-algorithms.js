import { MOD3_LIMITS, WORLDGEN45_ALGORITHM_KINDS } from "../mods3/constants.js";
import { createAlgorithmKernelRegistry } from "./algorithm-kernel-registry.js";
import { executeAlgorithmKernel } from "./algorithm-kernel-runtime.js";
import { normalizeWorldgen45Bounds } from "./canonical-window.js";
import { createTypedValue } from "./types.js";

const MAZE_KINDS = Object.freeze([
  "recursive-backtracker",
  "randomized-prim",
  "randomized-kruskal",
  "eller",
  "wilson",
  "aldous-broder",
  "recursive-division",
  "growing-tree",
  "hunt-and-kill",
  "sidewinder",
  "binary-tree-maze",
  "braided-maze"
]);

const MAZE_KIND_SET = new Set(MAZE_KINDS);
const MAZE_MAX_LOGICAL_CELLS = 65_536;
const MAZE_MAX_MEMORY_BYTES = MOD3_LIMITS.worldgen45.maxMemoryBytes;
const MAZE_MAX_OUTPUT_CELLS = MOD3_LIMITS.worldgen45.maxOutputCells;
const DIRECTIONS = Object.freeze([
  Object.freeze({ name: "north", dx: 0, dy: -1 }),
  Object.freeze({ name: "east", dx: 1, dy: 0 }),
  Object.freeze({ name: "south", dx: 0, dy: 1 }),
  Object.freeze({ name: "west", dx: -1, dy: 0 })
]);

export const MAZE_CANONICAL_STRATEGY = "finite-single-window";

function integerParameter(value, fallback, minimum, maximum, path) {
  if (value === undefined) return fallback;
  const number = Number(value);
  if (!Number.isInteger(number) || number < minimum || number > maximum) {
    throw new Error(`${path}は${minimum}〜${maximum}の整数が必要です`);
  }
  return number;
}

function finiteParameter(value, fallback, minimum, maximum, path) {
  if (value === undefined) return fallback;
  const number = Number(value);
  if (!Number.isFinite(number) || number < minimum || number > maximum) {
    throw new Error(`${path}は${minimum}〜${maximum}の有限値が必要です`);
  }
  return number;
}

function chooseIndex(random, length) {
  if (length < 1) throw new Error("Mazeの候補が空です");
  return Math.min(length - 1, Math.floor(random() * length));
}

function removeAt(array, index) {
  const last = array.pop();
  if (index < array.length) array[index] = last;
}

function shuffle(array, random) {
  for (let index = array.length - 1; index > 0; index--) {
    const other = chooseIndex(random, index + 1);
    [array[index], array[other]] = [array[other], array[index]];
  }
  return array;
}

function inputBounds(invocation) {
  const value = invocation.inputs?.bounds;
  if (!value || value.type !== "region-bounds") throw new Error("Mazeにはregion-boundsのbounds inputが必要です");
  return normalizeWorldgen45Bounds(value.value, "$maze.bounds");
}

function logicalDimensions(bounds) {
  const logicalWidth = bounds.width < 3 ? 1 : Math.floor((bounds.width - 1) / 2);
  const logicalHeight = bounds.height < 3 ? 1 : Math.floor((bounds.height - 1) / 2);
  return Object.freeze({ logicalWidth, logicalHeight, logicalCells: logicalWidth * logicalHeight });
}

function mazeMemoryBreakdown(state, kind) {
  const breakdown = {
    visited: 0,
    stack: 0,
    frontier: 0,
    edges: 0,
    dsu: 0,
    rowSets: 0,
    activeQueue: 0,
    walkBuffers: 0,
    divisionWalls: 0,
    degrees: 0,
    passages: Math.max(1, state.potentialEdges) * 48,
    outputSnapshot: state.outputCells,
    metadata: 16_384
  };
  if (["recursive-backtracker", "braided-maze"].includes(kind)) {
    breakdown.visited = state.logicalCells;
    breakdown.stack = state.logicalCells * 4;
    if (kind === "braided-maze") breakdown.degrees = state.logicalCells;
  } else if (kind === "randomized-prim") {
    breakdown.visited = state.logicalCells;
    breakdown.frontier = Math.max(1, state.potentialEdges) * 16;
  } else if (kind === "randomized-kruskal") {
    breakdown.edges = Math.max(1, state.potentialEdges) * 24;
    breakdown.dsu = state.logicalCells * 5;
  } else if (kind === "eller") {
    breakdown.rowSets = state.logicalCells * 24 + state.logicalWidth * 16;
  } else if (kind === "wilson") {
    breakdown.walkBuffers = state.logicalCells * 12;
  } else if (kind === "aldous-broder") {
    breakdown.visited = state.logicalCells;
  } else if (kind === "recursive-division") {
    breakdown.divisionWalls = Math.max(1, state.potentialEdges) * 24;
  } else if (kind === "growing-tree") {
    breakdown.visited = state.logicalCells;
    breakdown.activeQueue = state.logicalCells * 4;
  } else if (kind === "hunt-and-kill") {
    breakdown.visited = state.logicalCells;
  } else if (kind === "sidewinder") {
    breakdown.activeQueue = state.logicalWidth * 4;
  }
  breakdown.totalBytes = Object.values(breakdown).reduce((total, value) => total + value, 0);
  return Object.freeze(breakdown);
}

function createMazeState(invocation, kind) {
  const bounds = inputBounds(invocation);
  const outputCells = bounds.width * bounds.height;
  const dimensions = logicalDimensions(bounds);
  const potentialEdges = dimensions.logicalWidth * Math.max(0, dimensions.logicalHeight - 1)
    + dimensions.logicalHeight * Math.max(0, dimensions.logicalWidth - 1);
  const maxOutputCells = Number(invocation.maxOutputCells ?? MAZE_MAX_OUTPUT_CELLS);
  const maxMemoryBytes = Number(invocation.maxMemoryBytes ?? MAZE_MAX_MEMORY_BYTES);
  if (outputCells > maxOutputCells) {
    throw new Error(`Maze ${kind}の出力セル数が上限を超えています: ${outputCells} > ${maxOutputCells}`);
  }
  if (dimensions.logicalCells > MAZE_MAX_LOGICAL_CELLS) {
    throw new Error(`Maze ${kind}のlogical cell数が上限を超えています: ${dimensions.logicalCells} > ${MAZE_MAX_LOGICAL_CELLS}`);
  }
  // Count the output snapshot and every algorithm-specific working structure
  // before allocating it.  In particular, Eller includes row-set membership
  // records and Wilson includes both walk pointer buffers.
  const memoryBreakdown = mazeMemoryBreakdown({
    outputCells,
    potentialEdges,
    logicalCells: dimensions.logicalCells,
    logicalWidth: dimensions.logicalWidth
  }, kind);
  const estimatedMemoryBytes = memoryBreakdown.totalBytes;
  if (estimatedMemoryBytes > maxMemoryBytes) {
    throw new Error(`Maze ${kind}の内部memoryがmaxMemoryBytesを超えています: ${estimatedMemoryBytes} > ${maxMemoryBytes}`);
  }
  const passages = new Map();
  return {
    kind,
    bounds,
    logicalWidth: dimensions.logicalWidth,
    logicalHeight: dimensions.logicalHeight,
    logicalCells: dimensions.logicalCells,
    outputCells,
    potentialEdges,
    passages,
    memoryBreakdown,
    memoryEstimateBytes: estimatedMemoryBytes,
    metrics: {}
  };
}

function cellIndex(state, column, row) {
  return row * state.logicalWidth + column;
}

function cellPosition(state, index) {
  return Object.freeze({
    column: index % state.logicalWidth,
    row: Math.floor(index / state.logicalWidth)
  });
}

function cellCenter(state, index) {
  const position = cellPosition(state, index);
  const x = state.logicalWidth === 1
    ? state.bounds.x + (state.bounds.width < 2 ? 0 : 1)
    : state.bounds.x + 1 + position.column * 2;
  const y = state.logicalHeight === 1
    ? state.bounds.y + (state.bounds.height < 2 ? 0 : 1)
    : state.bounds.y + 1 + position.row * 2;
  return Object.freeze({ x, y });
}

function directionBetween(state, from, to) {
  const left = cellPosition(state, from);
  const right = cellPosition(state, to);
  if (right.column === left.column && right.row === left.row - 1) return "north";
  if (right.column === left.column + 1 && right.row === left.row) return "east";
  if (right.column === left.column && right.row === left.row + 1) return "south";
  if (right.column === left.column - 1 && right.row === left.row) return "west";
  throw new Error(`Maze passageが隣接cellではありません: ${from} -> ${to}`);
}

function addPassage(state, from, to, direction = undefined) {
  if (from === to || from < 0 || to < 0 || from >= state.logicalCells || to >= state.logicalCells) {
    throw new Error("Maze passageのcell indexが範囲外です");
  }
  const low = Math.min(from, to);
  const high = Math.max(from, to);
  const key = `${low}:${high}`;
  if (state.passages.has(key)) return false;
  state.passages.set(key, Object.freeze({
    from: low,
    to: high,
    direction: direction || directionBetween(state, from, to)
  }));
  return true;
}

function passageExists(state, from, to) {
  const low = Math.min(from, to);
  const high = Math.max(from, to);
  return state.passages.has(`${low}:${high}`);
}

function neighbors(state, index, { unvisited } = {}) {
  const position = cellPosition(state, index);
  const result = [];
  for (const direction of DIRECTIONS) {
    const column = position.column + direction.dx;
    const row = position.row + direction.dy;
    if (column < 0 || row < 0 || column >= state.logicalWidth || row >= state.logicalHeight) continue;
    const next = cellIndex(state, column, row);
    if (unvisited && unvisited[next]) continue;
    result.push(Object.freeze({ index: next, direction: direction.name }));
  }
  return result;
}

function allEdges(state) {
  const edges = [];
  for (let row = 0; row < state.logicalHeight; row++) for (let column = 0; column < state.logicalWidth; column++) {
    const current = cellIndex(state, column, row);
    if (column + 1 < state.logicalWidth) edges.push(Object.freeze({
      from: current,
      to: cellIndex(state, column + 1, row),
      direction: "east"
    }));
    if (row + 1 < state.logicalHeight) edges.push(Object.freeze({
      from: current,
      to: cellIndex(state, column, row + 1),
      direction: "south"
    }));
  }
  return edges;
}

function unionFind(size) {
  const parent = Int32Array.from({ length: size }, (_, index) => index);
  const rank = new Uint8Array(size);
  const find = value => {
    let root = value;
    while (parent[root] !== root) root = parent[root];
    while (parent[value] !== value) {
      const next = parent[value];
      parent[value] = root;
      value = next;
    }
    return root;
  };
  const union = (leftValue, rightValue) => {
    let left = find(leftValue);
    let right = find(rightValue);
    if (left === right) return false;
    if (rank[left] < rank[right]) [left, right] = [right, left];
    parent[right] = left;
    if (rank[left] === rank[right]) rank[left] += 1;
    return true;
  };
  return { find, union };
}

function generateRecursiveBacktrackerPassages(state, { random, budget }) {
  const visited = new Uint8Array(state.logicalCells);
  const stack = [0];
  visited[0] = 1;
  let walkSteps = 0;
  let maxStackDepth = stack.length;
  while (stack.length) {
    budget.consume("steps");
    walkSteps += 1;
    const current = stack[stack.length - 1];
    const candidates = neighbors(state, current, { unvisited: visited });
    if (!candidates.length) {
      stack.pop();
      continue;
    }
    const choice = candidates[chooseIndex(random, candidates.length)];
    addPassage(state, current, choice.index, choice.direction);
    visited[choice.index] = 1;
    stack.push(choice.index);
    maxStackDepth = Math.max(maxStackDepth, stack.length);
  }
  return { walkSteps, maxStackDepth, stackDepth: maxStackDepth };
}

function generateRandomizedPrim(state, { random, budget }) {
  const visited = new Uint8Array(state.logicalCells);
  const start = chooseIndex(random, state.logicalCells);
  const frontier = [];
  const addFrontier = index => {
    for (const candidate of neighbors(state, index, { unvisited: visited })) frontier.push({ from: index, ...candidate });
  };
  visited[start] = 1;
  addFrontier(start);
  let candidateEvaluations = 0;
  while (frontier.length) {
    budget.consume("candidates");
    candidateEvaluations += 1;
    const frontierIndex = chooseIndex(random, frontier.length);
    const edge = frontier[frontierIndex];
    const last = frontier.pop();
    if (frontierIndex < frontier.length) frontier[frontierIndex] = last;
    if (visited[edge.index]) continue;
    addPassage(state, edge.from, edge.index, edge.direction);
    visited[edge.index] = 1;
    addFrontier(edge.index);
  }
  return { startCell: start, candidateEvaluations };
}

function generateRandomizedKruskal(state, { random, budget }) {
  const edges = shuffle(allEdges(state), random);
  const sets = unionFind(state.logicalCells);
  let evaluations = 0;
  for (const edge of edges) {
    budget.consume("evaluations");
    evaluations += 1;
    if (sets.union(edge.from, edge.to)) addPassage(state, edge.from, edge.to, edge.direction);
  }
  return { evaluations, shuffledEdgeCount: edges.length };
}

function generateEller(state, { random, budget }) {
  let nextSetId = 1;
  let current = new Int32Array(state.logicalWidth);
  let rowSets = new Map();
  let horizontalMerges = 0;
  let verticalConnections = 0;
  let relabelOperations = 0;
  let maxRowSetCount = 0;
  for (let row = 0; row < state.logicalHeight; row++) {
    for (let column = 0; column < state.logicalWidth; column++) {
      budget.consume("steps");
      if (current[column] !== 0) continue;
      const setId = nextSetId++;
      current[column] = setId;
      rowSets.set(setId, new Set([column]));
    }
    maxRowSetCount = Math.max(maxRowSetCount, rowSets.size);
    for (let column = 0; column + 1 < state.logicalWidth; column++) {
      budget.consume("steps");
      const leftSet = current[column];
      const rightSet = current[column + 1];
      const shouldMerge = row === state.logicalHeight - 1 || random() < 0.5;
      if (leftSet === rightSet || !shouldMerge) continue;
      addPassage(state, cellIndex(state, column, row), cellIndex(state, column + 1, row), "east");
      horizontalMerges += 1;
      let keepSet = leftSet;
      let moveSet = rightSet;
      if (rowSets.get(keepSet).size < rowSets.get(moveSet).size) [keepSet, moveSet] = [moveSet, keepSet];
      const keepMembers = rowSets.get(keepSet);
      const moveMembers = rowSets.get(moveSet);
      for (const member of moveMembers) {
        budget.consume("steps");
        current[member] = keepSet;
        keepMembers.add(member);
        relabelOperations += 1;
      }
      rowSets.delete(moveSet);
    }
    if (row === state.logicalHeight - 1) continue;
    const next = new Int32Array(state.logicalWidth);
    const nextRowSets = new Map();
    for (const setId of [...rowSets.keys()].sort((left, right) => left - right)) {
      const members = rowSets.get(setId);
      const memberList = [...members];
      budget.consume("steps");
      const selected = new Set([memberList[chooseIndex(random, memberList.length)]]);
      for (const member of memberList) {
        budget.consume("steps");
        if (random() < 0.35) selected.add(member);
      }
      for (const column of [...selected].sort((left, right) => left - right)) {
        budget.consume("steps");
        addPassage(state, cellIndex(state, column, row), cellIndex(state, column, row + 1), "south");
        next[column] = setId;
        if (!nextRowSets.has(setId)) nextRowSets.set(setId, new Set());
        nextRowSets.get(setId).add(column);
        verticalConnections += 1;
      }
    }
    current = next;
    rowSets = nextRowSets;
  }
  return {
    horizontalMerges,
    verticalConnections,
    rows: state.logicalHeight,
    relabelOperations,
    maxRowSetCount
  };
}

function generateWilson(state, { random, budget }) {
  const inTree = new Uint8Array(state.logicalCells);
  const walkMarks = new Int32Array(state.logicalCells);
  const walkPositions = new Int32Array(state.logicalCells);
  const root = chooseIndex(random, state.logicalCells);
  inTree[root] = 1;
  let remaining = state.logicalCells - 1;
  let walkSteps = 0;
  let walkCount = 0;
  let loopEraseCount = 0;
  let unvisitedScanSteps = 0;
  let nextUnvisitedCursor = 0;
  let walkToken = 0;
  const advanceUnvisitedCursor = () => {
    while (nextUnvisitedCursor < state.logicalCells && inTree[nextUnvisitedCursor]) {
      budget.consume("steps");
      unvisitedScanSteps += 1;
      nextUnvisitedCursor += 1;
    }
  };
  while (remaining > 0) {
    advanceUnvisitedCursor();
    if (nextUnvisitedCursor >= state.logicalCells) break;
    const start = nextUnvisitedCursor;
    walkCount += 1;
    walkToken += 1;
    const path = [start];
    walkMarks[start] = walkToken;
    walkPositions[start] = 0;
    let current = start;
    let target = -1;
    while (!inTree[current]) {
      budget.consume("steps");
      walkSteps += 1;
      const choices = neighbors(state, current);
      const choice = choices[chooseIndex(random, choices.length)];
      if (inTree[choice.index]) {
        target = choice.index;
        break;
      }
      const candidatePosition = walkPositions[choice.index];
      const previousPosition = walkMarks[choice.index] === walkToken
        && candidatePosition < path.length
        && path[candidatePosition] === choice.index
        ? candidatePosition
        : -1;
      if (previousPosition >= 0) {
        loopEraseCount += path.length - previousPosition - 1;
        path.length = previousPosition + 1;
      } else {
        walkMarks[choice.index] = walkToken;
        walkPositions[choice.index] = path.length;
        path.push(choice.index);
      }
      current = choice.index;
    }
    if (target < 0) throw new Error("Wilson loop-erased walkが木へ到達できません");
    for (let index = 1; index < path.length; index++) {
      addPassage(state, path[index - 1], path[index], directionBetween(state, path[index - 1], path[index]));
    }
    addPassage(state, path[path.length - 1], target, directionBetween(state, path[path.length - 1], target));
    for (const cell of path) {
      if (inTree[cell]) continue;
      inTree[cell] = 1;
      remaining -= 1;
    }
  }
  return {
    rootCell: root,
    walkSteps,
    walkCount,
    loopEraseCount,
    unvisitedScanSteps,
    nextUnvisitedCursor
  };
}

function generateAldousBroder(state, { random, budget }) {
  const inTree = new Uint8Array(state.logicalCells);
  const start = chooseIndex(random, state.logicalCells);
  let current = start;
  inTree[current] = 1;
  let remaining = state.logicalCells - 1;
  let walkSteps = 0;
  while (remaining > 0) {
    budget.consume("steps");
    walkSteps += 1;
    const choices = neighbors(state, current);
    const choice = choices[chooseIndex(random, choices.length)];
    if (!inTree[choice.index]) {
      addPassage(state, current, choice.index, choice.direction);
      inTree[choice.index] = 1;
      remaining -= 1;
    }
    current = choice.index;
  }
  return { rootCell: start, randomWalkSteps: walkSteps };
}

function generateRecursiveDivision(state, { random, budget }) {
  const blocked = new Set();
  const divisions = { vertical: 0, horizontal: 0, wallSegments: 0 };
  const edgeKey = (from, to) => `${Math.min(from, to)}:${Math.max(from, to)}`;
  const divide = (left, right, top, bottom) => {
    budget.consume("iterations");
    const width = right - left + 1;
    const height = bottom - top + 1;
    if (width < 2 && height < 2) return;
    const canVertical = width >= 2;
    const canHorizontal = height >= 2;
    const vertical = canVertical && (!canHorizontal || width > height || (width === height && random() < 0.5));
    if (vertical) {
      const split = left + 1 + chooseIndex(random, width - 1);
      const gap = top + chooseIndex(random, height);
      divisions.vertical += 1;
      for (let row = top; row <= bottom; row++) if (row !== gap) {
        blocked.add(edgeKey(cellIndex(state, split - 1, row), cellIndex(state, split, row)));
        budget.consume("iterations");
        divisions.wallSegments += 1;
      }
      divide(left, split - 1, top, bottom);
      divide(split, right, top, bottom);
      return;
    }
    const split = top + 1 + chooseIndex(random, height - 1);
    const gap = left + chooseIndex(random, width);
    divisions.horizontal += 1;
    for (let column = left; column <= right; column++) if (column !== gap) {
      blocked.add(edgeKey(cellIndex(state, column, split - 1), cellIndex(state, column, split)));
      budget.consume("iterations");
      divisions.wallSegments += 1;
    }
    divide(left, right, top, split - 1);
    divide(left, right, split, bottom);
  };
  divide(0, state.logicalWidth - 1, 0, state.logicalHeight - 1);
  for (const edge of allEdges(state)) if (!blocked.has(edgeKey(edge.from, edge.to))) {
    addPassage(state, edge.from, edge.to, edge.direction);
  }
  return {
    divisionCount: divisions.vertical + divisions.horizontal,
    verticalDivisions: divisions.vertical,
    horizontalDivisions: divisions.horizontal,
    wallSegments: divisions.wallSegments
  };
}

function generateGrowingTree(state, { random, budget, params }) {
  const selection = params?.selection === undefined ? "mixed" : String(params.selection);
  if (!["mixed", "newest", "oldest", "random"].includes(selection)) {
    throw new Error("growing-tree.selectionはmixed/newest/oldest/randomのいずれかが必要です");
  }
  const traceSelections = params?.traceSelections === true;
  const traceLimit = integerParameter(params?.traceLimit, 4_096, 1, 65_536, "growing-tree.traceLimit");
  const visited = new Uint8Array(state.logicalCells);
  const active = [0];
  visited[0] = 1;
  let oldestHead = 0;
  let newestSelections = 0;
  let randomSelections = 0;
  let oldestSelections = 0;
  let steps = 0;
  const selectionTrace = traceSelections ? [] : null;
  const discoveryOrder = traceSelections ? [0] : null;
  while (active.length) {
    if (selection === "oldest" && oldestHead >= active.length) break;
    budget.consume("steps");
    steps += 1;
    let activeIndex;
    if (selection === "newest" || (selection === "mixed" && random() < 0.65)) {
      activeIndex = active.length - 1;
      newestSelections += 1;
    } else if (selection === "oldest") {
      activeIndex = oldestHead;
      oldestSelections += 1;
    } else {
      activeIndex = chooseIndex(random, active.length);
      randomSelections += 1;
    }
    const current = active[activeIndex];
    if (selectionTrace && selectionTrace.length < traceLimit) selectionTrace.push(current);
    const candidates = neighbors(state, current, { unvisited: visited });
    if (!candidates.length) {
      if (selection === "oldest") oldestHead += 1;
      else removeAt(active, activeIndex);
      continue;
    }
    const choice = candidates[chooseIndex(random, candidates.length)];
    addPassage(state, current, choice.index, choice.direction);
    visited[choice.index] = 1;
    active.push(choice.index);
    if (discoveryOrder && discoveryOrder.length < traceLimit) discoveryOrder.push(choice.index);
  }
  return {
    selection,
    steps,
    newestSelections,
    randomSelections,
    oldestSelections,
    ...(selection === "oldest" ? { oldestHeadAdvances: oldestHead, oldestQueueDiscipline: "head-cursor" } : {}),
    ...(selectionTrace ? { selectionTrace, discoveryOrder } : {})
  };
}

function generateHuntAndKill(state, { random, budget }) {
  const visited = new Uint8Array(state.logicalCells);
  let current = 0;
  let visitedCount = 1;
  visited[current] = 1;
  let killSteps = 0;
  let huntScans = 0;
  let huntCount = 0;
  while (visitedCount < state.logicalCells) {
    while (true) {
      budget.consume("steps");
      killSteps += 1;
      const candidates = neighbors(state, current, { unvisited: visited });
      if (!candidates.length) break;
      const choice = candidates[chooseIndex(random, candidates.length)];
      addPassage(state, current, choice.index, choice.direction);
      visited[choice.index] = 1;
      visitedCount += 1;
      current = choice.index;
    }
    if (visitedCount >= state.logicalCells) break;
    let found = -1;
    let foundNeighbor = null;
    for (let index = 0; index < state.logicalCells && found < 0; index++) {
      budget.consume("steps");
      huntScans += 1;
      if (visited[index]) continue;
      const attached = neighbors(state, index).filter(candidate => visited[candidate.index]);
      if (!attached.length) continue;
      found = index;
      foundNeighbor = attached[chooseIndex(random, attached.length)];
    }
    if (found < 0 || !foundNeighbor) throw new Error("hunt-and-killが未訪問cellを接続できません");
    addPassage(state, found, foundNeighbor.index, foundNeighbor.direction);
    visited[found] = 1;
    visitedCount += 1;
    current = found;
    huntCount += 1;
  }
  return { killSteps, huntScans, huntCount };
}

function generateSidewinder(state, { random, budget, params }) {
  const continuation = finiteParameter(params?.runContinuation, 0.5, 0, 1, "sidewinder.runContinuation");
  let runCount = 0;
  let maxRunLength = 0;
  let topRowPassageLength = 0;
  for (let row = 0; row < state.logicalHeight; row++) {
    let run = [];
    for (let column = 0; column < state.logicalWidth; column++) {
      budget.consume("iterations");
      const current = cellIndex(state, column, row);
      run.push(current);
      const closeRun = column === state.logicalWidth - 1 || (row > 0 && random() >= continuation);
      if (!closeRun) {
        addPassage(state, current, cellIndex(state, column + 1, row), "east");
        continue;
      }
      if (row > 0) {
        const selected = run[chooseIndex(random, run.length)];
        const position = cellPosition(state, selected);
        addPassage(state, selected, cellIndex(state, position.column, position.row - 1), "north");
      }
      runCount += 1;
      maxRunLength = Math.max(maxRunLength, run.length);
      if (row === 0) topRowPassageLength = Math.max(topRowPassageLength, run.length);
      run = [];
    }
  }
  return { runContinuation: continuation, runCount, maxRunLength, topRowPassageLength };
}

function generateBinaryTreeMaze(state, { random, budget, params }) {
  const directionPreference = params?.directions === undefined ? "north-east" : String(params.directions);
  const preferenceMap = {
    "north-east": ["north", "east"],
    "north-west": ["north", "west"],
    "south-east": ["south", "east"],
    "south-west": ["south", "west"]
  };
  const preferred = preferenceMap[directionPreference];
  if (!preferred) throw new Error("binary-tree-maze.directionsが不正です");
  let selectedEdges = 0;
  const directionCounts = Object.fromEntries(DIRECTIONS.map(direction => [direction.name, 0]));
  for (let row = 0; row < state.logicalHeight; row++) for (let column = 0; column < state.logicalWidth; column++) {
    budget.consume("iterations");
    const current = cellIndex(state, column, row);
    const candidates = neighbors(state, current).filter(candidate => preferred.includes(candidate.direction));
    if (!candidates.length) continue;
    const choice = candidates[chooseIndex(random, candidates.length)];
    if (addPassage(state, current, choice.index, choice.direction)) {
      selectedEdges += 1;
      directionCounts[choice.direction] += 1;
    }
  }
  return { directions: directionPreference, selectedEdges, preferredDirectionCounts: directionCounts };
}

function generateBraidedMaze(state, { random, budget, params }) {
  const base = generateRecursiveBacktrackerPassages(state, { random, budget });
  const braidProbability = finiteParameter(params?.braidProbability, 0.75, 0, 1, "braided-maze.braidProbability");
  const degrees = new Uint8Array(state.logicalCells);
  for (const edge of state.passages.values()) {
    degrees[edge.from] += 1;
    degrees[edge.to] += 1;
  }
  const initialDeadEnds = [];
  for (let index = 0; index < state.logicalCells; index++) if (degrees[index] === 1) initialDeadEnds.push(index);
  let addedBraids = 0;
  for (const current of initialDeadEnds) {
    budget.consume("iterations");
    if (random() > braidProbability) continue;
    const candidates = neighbors(state, current).filter(candidate => !passageExists(state, current, candidate.index));
    if (!candidates.length) continue;
    const nonDeadEnd = candidates.filter(candidate => degrees[candidate.index] > 1);
    const choice = (nonDeadEnd.length ? nonDeadEnd : candidates)[chooseIndex(random, nonDeadEnd.length || candidates.length)];
    if (addPassage(state, current, choice.index, choice.direction)) {
      degrees[current] += 1;
      degrees[choice.index] += 1;
      addedBraids += 1;
    }
  }
  return { ...base, braidProbability, initialDeadEnds: initialDeadEnds.length, addedBraids };
}

function analyzeMaze(state) {
  const degrees = new Uint8Array(state.logicalCells);
  const sets = unionFind(state.logicalCells);
  const directionCounts = Object.fromEntries(DIRECTIONS.map(direction => [direction.name, 0]));
  const records = [...state.passages.values()].sort((left, right) => left.from - right.from || left.to - right.to);
  for (const edge of records) {
    degrees[edge.from] += 1;
    degrees[edge.to] += 1;
    sets.union(edge.from, edge.to);
    directionCounts[edge.direction] = (directionCounts[edge.direction] || 0) + 1;
  }
  const roots = new Set();
  for (let index = 0; index < state.logicalCells; index++) roots.add(sets.find(index));
  let deadEndCount = 0;
  let isolatedCellCount = 0;
  for (const degree of degrees) {
    if (degree === 1) deadEndCount += 1;
    if (degree === 0) isolatedCellCount += 1;
  }
  const componentCount = roots.size;
  const cycleCount = Math.max(0, records.length - state.logicalCells + componentCount);
  return Object.freeze({
    logicalWidth: state.logicalWidth,
    logicalHeight: state.logicalHeight,
    logicalCellCount: state.logicalCells,
    passageCount: records.length,
    componentCount,
    cycleCount,
    deadEndCount,
    isolatedCellCount,
    directionCounts: Object.freeze(directionCounts),
    perfect: componentCount === 1 && cycleCount === 0 && isolatedCellCount === (state.logicalCells === 1 ? 1 : 0)
  });
}

function carveLine(data, state, from, to) {
  const x0 = from.x - state.bounds.x;
  const y0 = from.y - state.bounds.y;
  const x1 = to.x - state.bounds.x;
  const y1 = to.y - state.bounds.y;
  if (x0 === x1) {
    const low = Math.min(y0, y1), high = Math.max(y0, y1);
    for (let y = low; y <= high; y++) data[y * state.bounds.width + x0] = 1;
  } else if (y0 === y1) {
    const low = Math.min(x0, x1), high = Math.max(x0, x1);
    for (let x = low; x <= high; x++) data[y0 * state.bounds.width + x] = 1;
  } else {
    throw new Error("Mazeの入口は直線だけを許可します");
  }
}

function rasterize(state, mode) {
  const data = new Uint8Array(state.outputCells);
  for (let index = 0; index < state.logicalCells; index++) {
    const center = cellCenter(state, index);
    data[(center.y - state.bounds.y) * state.bounds.width + center.x - state.bounds.x] = 1;
  }
  for (const edge of [...state.passages.values()].sort((left, right) => left.from - right.from || left.to - right.to)) {
    carveLine(data, state, cellCenter(state, edge.from), cellCenter(state, edge.to));
  }
  const entrances = [];
  if (mode === "playable") {
    const start = cellCenter(state, 0);
    const goal = cellCenter(state, state.logicalCells - 1);
    const top = { x: start.x, y: state.bounds.y };
    const bottom = { x: goal.x, y: state.bounds.y + state.bounds.height - 1 };
    carveLine(data, state, top, start);
    carveLine(data, state, goal, bottom);
    entrances.push(
      Object.freeze({ side: "north", x: top.x, y: top.y, cell: 0 }),
      Object.freeze({ side: "south", x: bottom.x, y: bottom.y, cell: state.logicalCells - 1 })
    );
  }
  return { data, entrances: Object.freeze(entrances) };
}

function mazeOutput(state, invocation, algorithmMetrics = {}) {
  const variant = invocation.mode || "raw";
  const metrics = analyzeMaze(state);
  const raster = rasterize(state, variant);
  const maze = {
    encoding: "cell-centers-and-passages",
    algorithm: state.kind,
    canonicalStrategy: MAZE_CANONICAL_STRATEGY,
    canonicalBounds: state.bounds,
    requiredHalo: 0,
    variant,
    memoryEstimateBytes: state.memoryEstimateBytes,
    memoryBreakdown: state.memoryBreakdown,
    ...metrics,
    ...algorithmMetrics,
    boundaryEntrances: raster.entrances
  };
  return {
    map: createTypedValue("tile-map", {
      bounds: state.bounds,
      width: state.bounds.width,
      height: state.bounds.height,
      data: raster.data,
      tiles: [0, 1],
      maze
    })
  };
}

function runRecursiveBacktracker(invocation) {
  const state = createMazeState(invocation, "recursive-backtracker");
  return mazeOutput(state, invocation, generateRecursiveBacktrackerPassages(state, invocation));
}

function runRandomizedPrim(invocation) {
  const state = createMazeState(invocation, "randomized-prim");
  return mazeOutput(state, invocation, generateRandomizedPrim(state, invocation));
}

function runRandomizedKruskal(invocation) {
  const state = createMazeState(invocation, "randomized-kruskal");
  return mazeOutput(state, invocation, generateRandomizedKruskal(state, invocation));
}

function runEller(invocation) {
  const state = createMazeState(invocation, "eller");
  return mazeOutput(state, invocation, generateEller(state, invocation));
}

function runWilson(invocation) {
  const state = createMazeState(invocation, "wilson");
  return mazeOutput(state, invocation, generateWilson(state, invocation));
}

function runAldousBroder(invocation) {
  const state = createMazeState(invocation, "aldous-broder");
  return mazeOutput(state, invocation, generateAldousBroder(state, invocation));
}

function runRecursiveDivision(invocation) {
  const state = createMazeState(invocation, "recursive-division");
  return mazeOutput(state, invocation, generateRecursiveDivision(state, invocation));
}

function runGrowingTree(invocation) {
  const state = createMazeState(invocation, "growing-tree");
  return mazeOutput(state, invocation, generateGrowingTree(state, invocation));
}

function runHuntAndKill(invocation) {
  const state = createMazeState(invocation, "hunt-and-kill");
  return mazeOutput(state, invocation, generateHuntAndKill(state, invocation));
}

function runSidewinder(invocation) {
  const state = createMazeState(invocation, "sidewinder");
  return mazeOutput(state, invocation, generateSidewinder(state, invocation));
}

function runBinaryTreeMaze(invocation) {
  const state = createMazeState(invocation, "binary-tree-maze");
  return mazeOutput(state, invocation, generateBinaryTreeMaze(state, invocation));
}

function runBraidedMaze(invocation) {
  const state = createMazeState(invocation, "braided-maze");
  return mazeOutput(state, invocation, generateBraidedMaze(state, invocation));
}

const EXECUTORS = Object.freeze({
  "recursive-backtracker": runRecursiveBacktracker,
  "randomized-prim": runRandomizedPrim,
  "randomized-kruskal": runRandomizedKruskal,
  eller: runEller,
  wilson: runWilson,
  "aldous-broder": runAldousBroder,
  "recursive-division": runRecursiveDivision,
  "growing-tree": runGrowingTree,
  "hunt-and-kill": runHuntAndKill,
  sidewinder: runSidewinder,
  "binary-tree-maze": runBinaryTreeMaze,
  "braided-maze": runBraidedMaze
});

const DEFINITIONS = Object.freeze({
  "recursive-backtracker": { inputs: { bounds: "region-bounds" }, outputs: { map: { type: "tile-map", maxItems: MAZE_MAX_OUTPUT_CELLS } }, raw: true, playable: true, costClass: "medium", budget: { steps: 1_000_000 }, requiredHalo: 0, canonicalStrategy: MAZE_CANONICAL_STRATEGY, memoryPolicy: "owned-snapshot", maxMemoryBytes: MAZE_MAX_MEMORY_BYTES, maxOutputCells: MAZE_MAX_OUTPUT_CELLS },
  "randomized-prim": { inputs: { bounds: "region-bounds" }, outputs: { map: { type: "tile-map", maxItems: MAZE_MAX_OUTPUT_CELLS } }, raw: true, playable: true, costClass: "medium", budget: { candidates: 1_000_000 }, requiredHalo: 0, canonicalStrategy: MAZE_CANONICAL_STRATEGY, memoryPolicy: "owned-snapshot", maxMemoryBytes: MAZE_MAX_MEMORY_BYTES, maxOutputCells: MAZE_MAX_OUTPUT_CELLS },
  "randomized-kruskal": { inputs: { bounds: "region-bounds" }, outputs: { map: { type: "tile-map", maxItems: MAZE_MAX_OUTPUT_CELLS } }, raw: true, playable: true, costClass: "medium", budget: { evaluations: 1_000_000 }, requiredHalo: 0, canonicalStrategy: MAZE_CANONICAL_STRATEGY, memoryPolicy: "owned-snapshot", maxMemoryBytes: MAZE_MAX_MEMORY_BYTES, maxOutputCells: MAZE_MAX_OUTPUT_CELLS },
  eller: { inputs: { bounds: "region-bounds" }, outputs: { map: { type: "tile-map", maxItems: MAZE_MAX_OUTPUT_CELLS } }, raw: true, playable: true, costClass: "medium", budget: { steps: 1_000_000 }, requiredHalo: 0, canonicalStrategy: MAZE_CANONICAL_STRATEGY, memoryPolicy: "owned-snapshot", maxMemoryBytes: MAZE_MAX_MEMORY_BYTES, maxOutputCells: MAZE_MAX_OUTPUT_CELLS },
  wilson: { inputs: { bounds: "region-bounds" }, outputs: { map: { type: "tile-map", maxItems: MAZE_MAX_OUTPUT_CELLS } }, raw: true, playable: true, costClass: "heavy", budget: { steps: 1_000_000 }, requiredHalo: 0, canonicalStrategy: MAZE_CANONICAL_STRATEGY, memoryPolicy: "owned-snapshot", maxMemoryBytes: MAZE_MAX_MEMORY_BYTES, maxOutputCells: MAZE_MAX_OUTPUT_CELLS },
  "aldous-broder": { inputs: { bounds: "region-bounds" }, outputs: { map: { type: "tile-map", maxItems: MAZE_MAX_OUTPUT_CELLS } }, raw: true, playable: true, costClass: "heavy", budget: { steps: 1_000_000 }, requiredHalo: 0, canonicalStrategy: MAZE_CANONICAL_STRATEGY, memoryPolicy: "owned-snapshot", maxMemoryBytes: MAZE_MAX_MEMORY_BYTES, maxOutputCells: MAZE_MAX_OUTPUT_CELLS },
  "recursive-division": { inputs: { bounds: "region-bounds" }, outputs: { map: { type: "tile-map", maxItems: MAZE_MAX_OUTPUT_CELLS } }, raw: true, playable: true, costClass: "medium", budget: { iterations: 1_000_000 }, requiredHalo: 0, canonicalStrategy: MAZE_CANONICAL_STRATEGY, memoryPolicy: "owned-snapshot", maxMemoryBytes: MAZE_MAX_MEMORY_BYTES, maxOutputCells: MAZE_MAX_OUTPUT_CELLS },
  "growing-tree": { inputs: { bounds: "region-bounds" }, outputs: { map: { type: "tile-map", maxItems: MAZE_MAX_OUTPUT_CELLS } }, raw: true, playable: true, costClass: "medium", budget: { steps: 1_000_000 }, requiredHalo: 0, canonicalStrategy: MAZE_CANONICAL_STRATEGY, memoryPolicy: "owned-snapshot", maxMemoryBytes: MAZE_MAX_MEMORY_BYTES, maxOutputCells: MAZE_MAX_OUTPUT_CELLS },
  "hunt-and-kill": { inputs: { bounds: "region-bounds" }, outputs: { map: { type: "tile-map", maxItems: MAZE_MAX_OUTPUT_CELLS } }, raw: true, playable: true, costClass: "medium", budget: { steps: 1_000_000 }, requiredHalo: 0, canonicalStrategy: MAZE_CANONICAL_STRATEGY, memoryPolicy: "owned-snapshot", maxMemoryBytes: MAZE_MAX_MEMORY_BYTES, maxOutputCells: MAZE_MAX_OUTPUT_CELLS },
  sidewinder: { inputs: { bounds: "region-bounds" }, outputs: { map: { type: "tile-map", maxItems: MAZE_MAX_OUTPUT_CELLS } }, raw: true, playable: true, costClass: "light", budget: { iterations: 1_000_000 }, requiredHalo: 0, canonicalStrategy: MAZE_CANONICAL_STRATEGY, memoryPolicy: "owned-snapshot", maxMemoryBytes: MAZE_MAX_MEMORY_BYTES, maxOutputCells: MAZE_MAX_OUTPUT_CELLS },
  "binary-tree-maze": { inputs: { bounds: "region-bounds" }, outputs: { map: { type: "tile-map", maxItems: MAZE_MAX_OUTPUT_CELLS } }, raw: true, playable: true, costClass: "light", budget: { iterations: 1_000_000 }, requiredHalo: 0, canonicalStrategy: MAZE_CANONICAL_STRATEGY, memoryPolicy: "owned-snapshot", maxMemoryBytes: MAZE_MAX_MEMORY_BYTES, maxOutputCells: MAZE_MAX_OUTPUT_CELLS },
  "braided-maze": { inputs: { bounds: "region-bounds" }, outputs: { map: { type: "tile-map", maxItems: MAZE_MAX_OUTPUT_CELLS } }, raw: true, playable: true, costClass: "medium", budget: { iterations: 1_000_000, steps: 1_000_000 }, requiredHalo: 0, canonicalStrategy: MAZE_CANONICAL_STRATEGY, memoryPolicy: "owned-snapshot", maxMemoryBytes: MAZE_MAX_MEMORY_BYTES, maxOutputCells: MAZE_MAX_OUTPUT_CELLS }
});

export const MAZE_ALGORITHM_KINDS = MAZE_KINDS;
export const E1_ALGORITHM_KINDS = MAZE_KINDS;
export const MAZE_MAX_LOGICAL_CELL_COUNT = MAZE_MAX_LOGICAL_CELLS;
export const MAZE_ALGORITHM_DEFINITIONS = Object.freeze(Object.fromEntries(
  MAZE_KINDS.map(kind => [kind, Object.freeze({ kind, ...DEFINITIONS[kind] })])
));
export const E1_MAZE_ALGORITHM_DEFINITIONS = MAZE_ALGORITHM_DEFINITIONS;

export function isMazeAlgorithmKind(kind) {
  return MAZE_KIND_SET.has(kind);
}

export function registerMazeAlgorithmKernels(registry) {
  if (!registry || typeof registry.register !== "function") throw new Error("AlgorithmKernelRegistryが必要です");
  for (const kind of MAZE_KINDS) registry.register(MAZE_ALGORITHM_DEFINITIONS[kind], EXECUTORS[kind]);
  return registry;
}

export function createMazeAlgorithmKernelRegistry() {
  return registerMazeAlgorithmKernels(createAlgorithmKernelRegistry()).freeze();
}

export const createE1AlgorithmKernelRegistry = createMazeAlgorithmKernelRegistry;

export function executeMazeAlgorithm(kind, inputs, options = {}) {
  if (!MAZE_KIND_SET.has(kind)) throw new Error(`E1で未登録のMaze Algorithm kindです: ${String(kind)}`);
  const registry = options.registry || createMazeAlgorithmKernelRegistry();
  return executeAlgorithmKernel(kind, inputs, { ...options, registry });
}

export const executeE1MazeAlgorithm = executeMazeAlgorithm;

export function mazeAlgorithmDefinition(kind) {
  if (!MAZE_KIND_SET.has(kind)) throw new Error(`E1で未登録のMaze Algorithm kindです: ${String(kind)}`);
  return MAZE_ALGORITHM_DEFINITIONS[kind];
}

export function mazeAlgorithmKindCount() {
  return MAZE_KINDS.length;
}

export function mazeAlgorithmCatalogSubset() {
  return Object.freeze(MAZE_KINDS.map(kind => ({ kind, definition: MAZE_ALGORITHM_DEFINITIONS[kind] })));
}

if (!MAZE_KINDS.every(kind => WORLDGEN45_ALGORITHM_KINDS.includes(kind))) {
  throw new Error("E1 Maze Algorithm kindがWorldGen 4.5 catalogにありません");
}
