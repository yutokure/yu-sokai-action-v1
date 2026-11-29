// MME E2: authoring converter (TOOL/grammar-converter, Master Plan E2).
//
// Grammar, solver and feature outputs (symbol-sequence, feature-set,
// constraint-domain) have no WG45-PGI projection kind and no host converter
// (§26.3). E2 therefore interprets them only here, at build time, as pure
// data → data with explicit finite tables:
//
//   * authored input constructors build the typed axiom / model a grammar or
//     solver kernel needs (a Gate R bridge supplies only region-bounds). Each
//     constructor is a fixed function of (spec, execution bounds): nothing is
//     a fixed production raster, slot geometry is derived from the bounds, and
//     every rule comes from a closed template table;
//   * interpreters turn a typed Raw output into a tile-map raster with a fixed
//     command vocabulary (turtle commands, rectangle rooms, slot commands).
//
// No eval, no expression interpreter, no dynamic code, no recursion: every
// loop is bounded by a declared limit (symbols, turtle stack depth, steps,
// features, slots, cells) and exceeding a limit is a bounded failure (throw),
// never a retry or a fallback. Symbols are never executed as gameplay
// commands; the converter output is authoring data (a stamp), and its gameplay
// meaning comes only from an explicit WG45-PGI projection table applied by the
// host `projectPipelineGameplayOutput`.
import { createTypedValue } from "../../src/worldgen45/types.js";

// v2 (E2.1): every symbol of a turtle sequence must be in the closed command
// table (an explicit "noop" entry, never an implicit one) and feature-rect
// rejects invalid rectangle geometry; outputs of valid inputs are unchanged.
export const CONVERTER_VERSION = "mme-e2-authoring-converter-v2";
const fail = (code, message) => { const error = new Error(`${code}: ${message}`); error.code = code; throw error; };
const isObject = value => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const keysExactly = (value, required, optional, label) => {
  if (!isObject(value)) fail("converter-spec", `${label} must be an object`);
  for (const key of required) if (!Object.hasOwn(value, key)) fail("converter-spec", `${label}.${key} is required`);
  for (const key of Object.keys(value)) if (!required.includes(key) && !optional.includes(key)) fail("converter-spec", `${label}.${key} is not a known field`);
};
const intIn = (value, min, max, label) => {
  if (!Number.isInteger(value) || value < min || value > max) fail("converter-spec", `${label} must be an integer in ${min}..${max}`);
  return value;
};

// ---------- slot grid (bounds-derived) ----------
//
// A slot grid tiles the execution bounds with cellSize × cellSize slots
// separated (and surrounded) by `gap` street cells. Counts follow from the
// bounds; nothing is hard-coded to one patch.
export const MAX_SLOTS = 64;
export function slotGrid(spec, bounds) {
  const cellSize = intIn(spec.cellSize, 3, 32, "slot.cellSize");
  const gap = intIn(spec.gap, 1, 4, "slot.gap");
  const cols = Math.floor((bounds.width - gap) / (cellSize + gap));
  const rows = Math.floor((bounds.height - gap) / (cellSize + gap));
  if (cols < 1 || rows < 1) fail("slot-grid", `bounds ${bounds.width}×${bounds.height} hold no ${cellSize}-cell slot`);
  if (cols * rows > MAX_SLOTS) fail("slot-grid", `${cols * rows} slots exceed ${MAX_SLOTS}`);
  const slots = [];
  for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
    const x = bounds.x + gap + col * (cellSize + gap), y = bounds.y + gap + row * (cellSize + gap);
    slots.push({ id: `s${row}x${col}`, row, col, rect: { x, y, width: cellSize, height: cellSize }, anchor: { x: x + Math.floor(cellSize / 2), y: y + Math.floor(cellSize / 2) } });
  }
  return { cellSize, gap, cols, rows, slots };
}
const slotAt = (grid, row, col) => (row >= 0 && col >= 0 && row < grid.rows && col < grid.cols ? grid.slots[row * grid.cols + col] : null);
const isCorner = (grid, slot) => (slot.row === 0 || slot.row === grid.rows - 1) && (slot.col === 0 || slot.col === grid.cols - 1);

// ---------- authored input constructors (closed table) ----------

const SYMBOL = /^[A-Za-z+\-[\]]$/;
const BOOLEAN_TEMPLATES = Object.freeze({
  // at most one of two horizontally adjacent slots is built
  "no-horizontal-built-pair": grid => grid.slots.flatMap(slot => { const right = slotAt(grid, slot.row, slot.col + 1); return right ? [[{ variable: slot.id, value: false }, { variable: right.id, value: false }]] : []; }),
  // every row has at least one built slot
  "row-has-built": grid => Array.from({ length: grid.rows }, (_, row) => grid.slots.filter(slot => slot.row === row).map(slot => ({ variable: slot.id, value: true }))),
  // every column has at least one open slot
  "column-has-open": grid => Array.from({ length: grid.cols }, (_, col) => grid.slots.filter(slot => slot.col === col).map(slot => ({ variable: slot.id, value: false }))),
  // corner slots stay open
  "corners-open": grid => grid.slots.filter(slot => isCorner(grid, slot)).map(slot => [{ variable: slot.id, value: false }])
});
const PROGRAM_TEMPLATES = Object.freeze({
  // facts: corner slots are gates
  "corner-gates": grid => ({ facts: grid.slots.filter(slot => isCorner(grid, slot)).map(slot => ({ variable: slot.id, value: "gate" })) }),
  // integrity: a gate only at corners
  "gate-only-at-corners": grid => ({ integrityConstraints: grid.slots.filter(slot => !isCorner(grid, slot)).map(slot => [{ variable: slot.id, value: "gate" }]) }),
  // integrity: no two horizontally adjacent courts
  "no-horizontal-court-pair": grid => ({ integrityConstraints: grid.slots.flatMap(slot => { const right = slotAt(grid, slot.row, slot.col + 1); return right ? [[{ variable: slot.id, value: "court" }, { variable: right.id, value: "court" }]] : []; }) }),
  // integrity: no two vertically adjacent halls
  "no-vertical-hall-pair": grid => ({ integrityConstraints: grid.slots.flatMap(slot => { const below = slotAt(grid, slot.row + 1, slot.col); return below ? [[{ variable: slot.id, value: "hall" }, { variable: below.id, value: "hall" }]] : []; }) }),
  // rule: a store sits below every hall
  "store-below-hall": grid => ({ rules: grid.slots.flatMap(slot => { const below = slotAt(grid, slot.row + 1, slot.col); return below ? [{ id: `store-below-${slot.id}`, head: { variable: below.id, value: "store" }, body: [{ variable: slot.id, value: "hall" }] }] : []; }) })
});
const INTEGER_TEMPLATES = Object.freeze({
  // horizontally adjacent footprints differ in size class
  "horizontal-not-equal": grid => grid.slots.flatMap(slot => { const right = slotAt(grid, slot.row, slot.col + 1); return right ? [{ type: "not-equal", variables: [slot.id, right.id] }] : []; }),
  // each row's total footprint class is capped at 2 per slot
  "row-capacity": grid => Array.from({ length: grid.rows }, (_, row) => ({ type: "sum-less-equal", variables: grid.slots.filter(slot => slot.row === row).map(slot => slot.id), target: 2 * grid.cols }))
});
// Preferred size class per slot (MIR integer target), derived from the slot's
// distance to the grid centre: centre slots prefer 3, rim slots prefer 1.
function centrePreference(grid, slot) {
  const dx = Math.abs(slot.col - (grid.cols - 1) / 2) / Math.max(1, (grid.cols - 1) / 2);
  const dy = Math.abs(slot.row - (grid.rows - 1) / 2) / Math.max(1, (grid.rows - 1) / 2);
  return Math.max(dx, dy) < 0.34 ? 3 : Math.max(dx, dy) < 0.67 ? 2 : 1;
}
const MAX_TEMPLATE_CONSTRAINTS = 256;
const templateList = (spec, table, label) => {
  if (!Array.isArray(spec.templates) || spec.templates.length < 1 || spec.templates.length > Object.keys(table).length) fail("converter-spec", `${label}.templates`);
  for (const name of spec.templates) if (!Object.hasOwn(table, name)) fail("converter-spec", `${label}: unknown template ${name}`);
  if (new Set(spec.templates).size !== spec.templates.length) fail("converter-spec", `${label}: duplicate template`);
  return spec.templates;
};

export const AUTHORED_INPUT_CONSTRUCTORS = Object.freeze({
  // L-system axiom: a short authored symbol string and (optionally) its
  // deterministic production table. MOD3 resource params admit only scalars,
  // so the host l-system reads an object rule table from its typed input
  // payload (`params.rules ?? sequence.rules`). The kernel inherits the
  // execution bounds (no bounds literal).
  "symbol-axiom": {
    type: "symbol-sequence",
    validate(spec) {
      keysExactly(spec, ["symbols"], ["rules"], "symbol-axiom");
      if (!Array.isArray(spec.symbols) || spec.symbols.length < 1 || spec.symbols.length > 16 || !spec.symbols.every(symbol => typeof symbol === "string" && SYMBOL.test(symbol))) fail("converter-spec", "symbol-axiom.symbols must be 1..16 single symbols");
      if (spec.rules !== undefined) {
        if (!isObject(spec.rules) || Object.keys(spec.rules).length < 1 || Object.keys(spec.rules).length > 8) fail("converter-spec", "symbol-axiom.rules must map 1..8 symbols");
        for (const [symbol, successor] of Object.entries(spec.rules)) {
          if (!SYMBOL.test(symbol) || typeof successor !== "string" || successor.length < 1 || successor.length > 16 || ![...successor].every(item => SYMBOL.test(item))) fail("converter-spec", `symbol-axiom.rules.${symbol}`);
        }
      }
    },
    build: spec => createTypedValue("symbol-sequence", { symbols: [...spec.symbols], ...(spec.rules ? { rules: { ...spec.rules } } : {}) })
  },
  // WFC / model-synthesis domain: every cell of the execution bounds
  // unconstrained (-1), plus the authored rule tables the host kernels read
  // from the domain payload (tiles 4..8 values, adjacency, weights, boundary
  // conditions, nested inner tables). MOD3 resource params admit only
  // scalars, so these object tables cannot be node params. No cell value is
  // authored: the domain is derived from the bounds.
  "bounds-tile-domain-model": {
    type: "tile-domain",
    validate(spec) {
      keysExactly(spec, ["tiles", "adjacency"], ["weights", "boundary", "innerTiles", "innerAdjacency", "innerWeights", "children"], "bounds-tile-domain-model");
      const tileList = (list, label) => {
        if (!Array.isArray(list) || list.length < 4 || list.length > 8 || !list.every(tile => Number.isInteger(tile) && tile >= 0 && tile <= 15) || new Set(list).size !== list.length) fail("converter-spec", `${label} must list 4..8 distinct tile values 0..15 (E2: WFC domains start from 4-8 values)`);
      };
      tileList(spec.tiles, "bounds-tile-domain-model.tiles");
      if (!isObject(spec.adjacency)) fail("converter-spec", "bounds-tile-domain-model.adjacency");
      if (spec.weights !== undefined && (!Array.isArray(spec.weights) || spec.weights.length !== spec.tiles.length || !spec.weights.every(value => Number.isFinite(value) && value > 0))) fail("converter-spec", "bounds-tile-domain-model.weights");
      if (spec.boundary !== undefined) {
        if (!isObject(spec.boundary)) fail("converter-spec", "bounds-tile-domain-model.boundary");
        for (const [edge, values] of Object.entries(spec.boundary)) {
          if (!["north", "east", "south", "west"].includes(edge)) fail("converter-spec", `boundary edge ${edge}`);
          // bounds-agnostic only: an allowed value set, never a per-cell sequence
          if (!Array.isArray(values) || !values.length || !values.every(value => spec.tiles.includes(value))) fail("converter-spec", `boundary.${edge} must be an allowed tile set`);
        }
      }
      const nested = ["innerTiles", "innerAdjacency", "children"].filter(key => spec[key] !== undefined);
      if (nested.length && nested.length !== 3) fail("converter-spec", "nested domains need innerTiles, innerAdjacency and children");
      if (spec.innerTiles !== undefined) {
        tileList(spec.innerTiles, "bounds-tile-domain-model.innerTiles");
        if (!isObject(spec.innerAdjacency) || !isObject(spec.children)) fail("converter-spec", "nested tables");
        for (const tile of spec.tiles) if (!Array.isArray(spec.children[String(tile)]) || !spec.children[String(tile)].every(child => spec.innerTiles.includes(child))) fail("converter-spec", `children.${tile}`);
        if (spec.innerWeights !== undefined && (!Array.isArray(spec.innerWeights) || spec.innerWeights.length !== spec.innerTiles.length)) fail("converter-spec", "innerWeights");
      }
    },
    build(spec, bounds) {
      const { boundary, ...tables } = spec;
      return createTypedValue("tile-domain", {
        bounds: { ...bounds }, width: bounds.width, height: bounds.height,
        data: new Int8Array(bounds.width * bounds.height).fill(-1),
        ...structuredClone(tables),
        ...(boundary ? { boundary: structuredClone(boundary) } : {})
      });
    }
  },
  // Shape-grammar axiom: one lot rectangle = execution bounds inset by margin.
  "bounds-lot": {
    type: "feature-set",
    validate(spec) { keysExactly(spec, ["margin"], [], "bounds-lot"); intIn(spec.margin, 0, 8, "bounds-lot.margin"); },
    build(spec, bounds) {
      const width = bounds.width - 2 * spec.margin, height = bounds.height - 2 * spec.margin;
      if (width < 3 || height < 3) fail("bounds-lot", `bounds ${bounds.width}×${bounds.height} leave no lot inside margin ${spec.margin}`);
      return createTypedValue("feature-set", { bounds: { ...bounds }, items: [{ id: "lot", shape: "rectangle", bounds: { x: bounds.x + spec.margin, y: bounds.y + spec.margin, width, height } }] });
    }
  },
  // SAT model: one boolean per slot (true = built), clauses from templates.
  "slot-grid-boolean-model": {
    type: "constraint-domain",
    validate(spec) { keysExactly(spec, ["cellSize", "gap", "templates"], [], "slot-grid-boolean-model"); templateList(spec, BOOLEAN_TEMPLATES, "slot-grid-boolean-model"); },
    build(spec, bounds) {
      const grid = slotGrid(spec, bounds);
      const clauses = spec.templates.flatMap(name => BOOLEAN_TEMPLATES[name](grid));
      if (clauses.length > MAX_TEMPLATE_CONSTRAINTS) fail("slot-grid", `${clauses.length} clauses exceed ${MAX_TEMPLATE_CONSTRAINTS}`);
      return createTypedValue("constraint-domain", { bounds: { ...bounds }, variables: grid.slots.map(slot => ({ id: slot.id, domain: [false, true], x: slot.anchor.x, y: slot.anchor.y })), clauses: clauses.map(literals => ({ literals })) });
    }
  },
  // ASP program: one categorical variable per slot, facts / rules /
  // integrity constraints from templates.
  "slot-grid-categorical-program": {
    type: "constraint-domain",
    validate(spec) {
      keysExactly(spec, ["cellSize", "gap", "values", "templates"], [], "slot-grid-categorical-program");
      if (!Array.isArray(spec.values) || spec.values.length < 2 || spec.values.length > 8 || !spec.values.every(value => /^[a-z]{2,16}$/.test(value))) fail("converter-spec", "slot-grid-categorical-program.values");
      templateList(spec, PROGRAM_TEMPLATES, "slot-grid-categorical-program");
    },
    build(spec, bounds) {
      const grid = slotGrid(spec, bounds);
      const program = { facts: [], rules: [], integrityConstraints: [] };
      for (const name of spec.templates) for (const [key, rows] of Object.entries(PROGRAM_TEMPLATES[name](grid))) program[key].push(...rows);
      const literals = [...program.facts, ...program.rules.flatMap(rule => [rule.head, ...rule.body]), ...program.integrityConstraints.flat()];
      if (literals.some(literal => !spec.values.includes(literal.value))) fail("converter-spec", "a template names a value outside spec.values");
      if (program.rules.length > MAX_TEMPLATE_CONSTRAINTS || program.integrityConstraints.length > MAX_TEMPLATE_CONSTRAINTS) fail("slot-grid", "program exceeds the rule bound");
      return createTypedValue("constraint-domain", { bounds: { ...bounds }, variables: grid.slots.map(slot => ({ id: slot.id, domain: [...spec.values], x: slot.anchor.x, y: slot.anchor.y })), ...program });
    }
  },
  // Integer model for mixed-integer-repair: one size class per slot at the
  // slot anchor, hard constraints from templates, integer target = the
  // bounds-derived centre preference at each anchor (0 elsewhere).
  "slot-grid-integer-model": {
    type: "constraint-domain",
    validate(spec) {
      keysExactly(spec, ["cellSize", "gap", "domain", "templates"], [], "slot-grid-integer-model");
      if (!Array.isArray(spec.domain) || spec.domain.length < 2 || spec.domain.length > 8 || !spec.domain.every(value => Number.isInteger(value) && value >= 1 && value <= 15)) fail("converter-spec", "slot-grid-integer-model.domain");
      templateList(spec, INTEGER_TEMPLATES, "slot-grid-integer-model");
    },
    build(spec, bounds) {
      const grid = slotGrid(spec, bounds);
      const constraints = spec.templates.flatMap(name => INTEGER_TEMPLATES[name](grid)).map((row, index) => ({ id: `c${index + 1}`, ...row }));
      if (constraints.length > MAX_TEMPLATE_CONSTRAINTS) fail("slot-grid", "too many constraints");
      const target = new Array(bounds.width * bounds.height).fill(0);
      for (const slot of grid.slots) target[(slot.anchor.y - bounds.y) * bounds.width + slot.anchor.x - bounds.x] = centrePreference(grid, slot);
      return createTypedValue("constraint-domain", { bounds: { ...bounds }, variables: grid.slots.map(slot => ({ id: slot.id, domain: [...spec.domain], x: slot.anchor.x, y: slot.anchor.y })), constraints, target });
    }
  }
});

export function validateAuthoredInput(binding) {
  const constructor = AUTHORED_INPUT_CONSTRUCTORS[binding.constructor];
  if (!constructor) fail("unknown-constructor", `${binding.constructor}`);
  if (constructor.type !== binding.type) fail("type-mismatch", `${binding.constructor} builds ${constructor.type}, not ${binding.type}`);
  constructor.validate(binding.spec);
  return constructor;
}

export function buildAuthoredInput(binding, bounds) {
  return validateAuthoredInput(binding).build(binding.spec, bounds);
}

// ---------- interpreters (closed command tables) ----------

const TURTLE_COMMANDS = Object.freeze(["draw", "move", "turn-left", "turn-right", "push", "pop", "noop"]);
const HEADINGS = Object.freeze([{ dx: 0, dy: -1 }, { dx: 1, dy: 0 }, { dx: 0, dy: 1 }, { dx: -1, dy: 0 }]);
const SLOT_COMMANDS = Object.freeze(["fill", "room", "footprint"]);
const tileValue = (value, label) => intIn(value, 0, 15, label);

export const INTERPRETERS = Object.freeze({
  // symbol-sequence → tile-map (0 = untouched, 1 = drawn channel). The
  // turtle starts at the bounds' bottom centre heading north; turns are 90°.
  "turtle-v1": {
    input: "symbol-sequence",
    validate(spec) {
      keysExactly(spec, ["commands", "step", "maxSymbols", "maxStackDepth", "maxSteps"], [], "turtle-v1");
      if (!isObject(spec.commands) || !Object.keys(spec.commands).length) fail("converter-spec", "turtle-v1.commands");
      for (const [symbol, command] of Object.entries(spec.commands)) {
        if (!SYMBOL.test(symbol)) fail("converter-spec", `turtle-v1.commands key ${symbol}`);
        if (!TURTLE_COMMANDS.includes(command)) fail("converter-spec", `turtle-v1 command ${command} is not in the finite command set`);
      }
      intIn(spec.step, 1, 8, "turtle-v1.step");
      intIn(spec.maxSymbols, 1, 65536, "turtle-v1.maxSymbols");
      intIn(spec.maxStackDepth, 1, 64, "turtle-v1.maxStackDepth");
      intIn(spec.maxSteps, 1, 65536, "turtle-v1.maxSteps");
    },
    run(spec, output, bounds) {
      const symbols = output.value.symbols;
      if (!Array.isArray(symbols)) fail("turtle", "symbol-sequence has no symbols");
      if (symbols.length > spec.maxSymbols) fail("turtle-budget", `${symbols.length} symbols > maxSymbols ${spec.maxSymbols}`);
      const data = new Uint8Array(bounds.width * bounds.height);
      let x = bounds.x + Math.floor(bounds.width / 2), y = bounds.y + bounds.height - 1, heading = 0;
      const stack = [];
      const counts = { symbols: symbols.length, steps: 0, drawnCells: 0, clippedCells: 0, maxStackDepth: 0, noops: 0, turns: 0 };
      const mark = () => {
        if (x < bounds.x || y < bounds.y || x >= bounds.x + bounds.width || y >= bounds.y + bounds.height) { counts.clippedCells++; return; }
        const index = (y - bounds.y) * bounds.width + x - bounds.x;
        if (!data[index]) counts.drawnCells++;
        data[index] = 1;
      };
      mark();
      for (const [index, symbol] of symbols.entries()) {
        // E2.1: fail closed. A symbol outside the closed command table (or not
        // a single grammar symbol at all) is never silently a no-op.
        if (typeof symbol !== "string" || !SYMBOL.test(symbol)) fail("turtle-symbol", `symbol ${index} is not a single grammar symbol`);
        if (!Object.hasOwn(spec.commands, symbol)) fail("turtle-symbol", `symbol ${symbol} at ${index} has no command in the closed table (fail closed)`);
        const command = spec.commands[symbol];
        if (command === "draw" || command === "move") {
          counts.steps++;
          if (counts.steps > spec.maxSteps) fail("turtle-budget", `steps > maxSteps ${spec.maxSteps}`);
          for (let cell = 0; cell < spec.step; cell++) {
            x += HEADINGS[heading].dx; y += HEADINGS[heading].dy;
            if (command === "draw") mark();
          }
        } else if (command === "turn-left" || command === "turn-right") {
          heading = (heading + (command === "turn-right" ? 1 : 3)) % 4;
          counts.turns++;
        } else if (command === "push") {
          if (stack.length >= spec.maxStackDepth) fail("turtle-budget", `stack depth > maxStackDepth ${spec.maxStackDepth}`);
          stack.push([x, y, heading]);
          counts.maxStackDepth = Math.max(counts.maxStackDepth, stack.length);
        } else if (command === "pop") {
          if (!stack.length) fail("turtle", "pop on an empty stack (unbalanced sequence)");
          [x, y, heading] = stack.pop();
        } else counts.noops++;
      }
      return { map: createTypedValue("tile-map", { bounds: { ...bounds }, width: bounds.width, height: bounds.height, data }), counts };
    }
  },
  // feature-set → tile-map: every rectangle item is a room (1-cell wall ring,
  // floor inside); a door pierces every wall pair shared by two adjacent
  // rooms (≥ 3 cells of overlap) and one entrance door opens the southmost
  // room to the outside. Non-rectangle items are rejected.
  "feature-rect-v1": {
    input: "feature-set",
    validate(spec) {
      keysExactly(spec, ["outside", "floor", "wall", "door", "maxFeatures"], [], "feature-rect-v1");
      for (const key of ["outside", "floor", "wall", "door"]) tileValue(spec[key], `feature-rect-v1.${key}`);
      intIn(spec.maxFeatures, 1, 256, "feature-rect-v1.maxFeatures");
    },
    run(spec, output, bounds) {
      const items = output.value.items;
      if (!Array.isArray(items)) fail("feature-rect", "feature-set has no items");
      if (items.length > spec.maxFeatures) fail("feature-rect-budget", `${items.length} features > maxFeatures ${spec.maxFeatures}`);
      const data = new Uint8Array(bounds.width * bounds.height).fill(spec.outside);
      const inside = (px, py) => px >= bounds.x && py >= bounds.y && px < bounds.x + bounds.width && py < bounds.y + bounds.height;
      const set = (px, py, value) => { if (!inside(px, py)) fail("feature-rect", `cell (${px},${py}) outside the bounds`); data[(py - bounds.y) * bounds.width + px - bounds.x] = value; };
      const rects = items.map(item => {
        if (item.shape !== "rectangle" || !item.bounds) fail("feature-rect", `${item.id} is not a rectangle feature`);
        // E2.1: invalid geometry fails closed (integer cells, positive size,
        // fully inside the execution bounds) instead of drawing nothing.
        const { x, y, width, height } = item.bounds;
        if (![x, y, width, height].every(Number.isInteger) || width < 1 || height < 1) fail("feature-geometry", `${item.id} is not an integer rectangle of positive size`);
        if (!inside(x, y) || !inside(x + width - 1, y + height - 1)) fail("feature-geometry", `${item.id} lies outside the execution bounds`);
        return { id: item.id, x, y, width, height };
      }).sort((left, right) => left.y - right.y || left.x - right.x || String(left.id).localeCompare(String(right.id)));
      // Rooms partition the lot: overlapping rectangles are invalid geometry.
      for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
        const a = rects[i], b = rects[j];
        if (a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height) fail("feature-geometry", `${a.id} overlaps ${b.id}`);
      }
      const counts = { features: rects.length, rooms: 0, solidFeatures: 0, doors: 0, entranceDoors: 0 };
      for (const rect of rects) {
        for (let py = rect.y; py < rect.y + rect.height; py++) for (let px = rect.x; px < rect.x + rect.width; px++) {
          const edge = px === rect.x || py === rect.y || px === rect.x + rect.width - 1 || py === rect.y + rect.height - 1;
          set(px, py, edge ? spec.wall : spec.floor);
        }
        if (rect.width >= 3 && rect.height >= 3) counts.rooms++; else counts.solidFeatures++;
      }
      const door = (px, py) => { set(px, py, spec.door); counts.doors++; };
      for (let i = 0; i < rects.length; i++) for (let j = 0; j < rects.length; j++) {
        if (i === j) continue;
        const a = rects[i], b = rects[j];
        if (a.x + a.width === b.x) {
          const low = Math.max(a.y, b.y) + 1, high = Math.min(a.y + a.height, b.y + b.height) - 2;
          if (high - low >= 0 && a.height >= 3 && b.height >= 3 && a.width >= 3 && b.width >= 3) { const py = Math.floor((low + high) / 2); door(a.x + a.width - 1, py); door(b.x, py); }
        }
        if (a.y + a.height === b.y) {
          const low = Math.max(a.x, b.x) + 1, high = Math.min(a.x + a.width, b.x + b.width) - 2;
          if (high - low >= 0 && a.height >= 3 && b.height >= 3 && a.width >= 3 && b.width >= 3) { const px = Math.floor((low + high) / 2); door(px, a.y + a.height - 1); door(px, b.y); }
        }
      }
      const rooms = rects.filter(rect => rect.width >= 3 && rect.height >= 3);
      if (rooms.length) {
        const bottom = Math.max(...rooms.map(rect => rect.y + rect.height));
        const entrance = rooms.filter(rect => rect.y + rect.height === bottom).sort((left, right) => left.x - right.x)[0];
        door(entrance.x + Math.floor(entrance.width / 2), entrance.y + entrance.height - 1);
        counts.entranceDoors = 1;
      }
      return { map: createTypedValue("tile-map", { bounds: { ...bounds }, width: bounds.width, height: bounds.height, data }), counts };
    }
  },
  // constraint-domain (assignments) or tile-map (value at each slot anchor)
  // → tile-map: streets between slots, and per slot the command its value
  // names in `commands` (fill / room / footprint).
  "slot-raster-v1": {
    input: ["constraint-domain", "tile-map"],
    validate(spec) {
      keysExactly(spec, ["cellSize", "gap", "street", "commands"], [], "slot-raster-v1");
      intIn(spec.cellSize, 3, 32, "slot-raster-v1.cellSize"); intIn(spec.gap, 1, 4, "slot-raster-v1.gap"); tileValue(spec.street, "slot-raster-v1.street");
      if (!isObject(spec.commands) || Object.keys(spec.commands).length < 1 || Object.keys(spec.commands).length > 8) fail("converter-spec", "slot-raster-v1.commands");
      for (const [value, command] of Object.entries(spec.commands)) {
        if (!Array.isArray(command) || !SLOT_COMMANDS.includes(command[0])) fail("converter-spec", `slot-raster-v1.commands.${value} must name fill / room / footprint`);
        if (command[0] === "fill" && command.length !== 2) fail("converter-spec", `fill takes one tile value`);
        if (command[0] === "room" && command.length !== 4) fail("converter-spec", `room takes wall, floor, door`);
        if (command[0] === "footprint" && command.length !== 4) fail("converter-spec", `footprint takes tile, inset, ground`);
        command.slice(1).forEach((value, index) => (command[0] === "footprint" && index === 1 ? intIn(value, 0, 8, "footprint.inset") : tileValue(value, `slot-raster-v1.commands.${value}`)));
      }
    },
    run(spec, output, bounds) {
      const grid = slotGrid(spec, bounds);
      const valueOf = slot => {
        if (output.type === "constraint-domain") {
          const row = (output.value.assignments || []).find(item => item.id === slot.id);
          if (!row) fail("slot-raster", `no assignment for ${slot.id}`);
          return row.value;
        }
        const { bounds: mapBounds, width, data } = output.value;
        return Number(data[(slot.anchor.y - mapBounds.y) * width + slot.anchor.x - mapBounds.x]);
      };
      const data = new Uint8Array(bounds.width * bounds.height).fill(spec.street);
      const set = (px, py, value) => { data[(py - bounds.y) * bounds.width + px - bounds.x] = value; };
      const census = {};
      for (const slot of grid.slots) {
        const value = valueOf(slot);
        const command = spec.commands[String(value)];
        if (!command) fail("slot-raster", `value ${String(value)} of ${slot.id} has no command (fail closed)`);
        census[String(value)] = (census[String(value)] || 0) + 1;
        const { x, y, width, height } = slot.rect;
        for (let py = y; py < y + height; py++) for (let px = x; px < x + width; px++) {
          const edge = px === x || py === y || px === x + width - 1 || py === y + height - 1;
          if (command[0] === "fill") set(px, py, command[1]);
          else if (command[0] === "room") set(px, py, edge ? command[1] : command[2]);
          else {
            const inset = command[2];
            const within = px >= x + inset && py >= y + inset && px < x + width - inset && py < y + height - inset;
            set(px, py, within ? command[1] : command[3]);
          }
        }
        if (command[0] === "room") set(x + Math.floor(width / 2), y + height - 1, command[3]);
      }
      return { map: createTypedValue("tile-map", { bounds: { ...bounds }, width: bounds.width, height: bounds.height, data }), counts: { slots: grid.slots.length, cols: grid.cols, rows: grid.rows, valueCensus: census } };
    }
  }
});

export function validateInterpretation(interpretation, outputType) {
  keysExactly(interpretation, ["converter", "spec"], [], "interpretation");
  const interpreter = INTERPRETERS[interpretation.converter];
  if (!interpreter) fail("unknown-converter", interpretation.converter);
  const accepted = [].concat(interpreter.input);
  if (!accepted.includes(outputType)) fail("type-mismatch", `${interpretation.converter} reads ${accepted.join("/")}, not ${outputType}`);
  interpreter.validate(interpretation.spec);
  return interpreter;
}

export function interpretOutput(interpretation, output, bounds) {
  const interpreter = validateInterpretation(interpretation, output.type);
  const result = interpreter.run(interpretation.spec, output, bounds);
  return { converter: interpretation.converter, version: CONVERTER_VERSION, ...result };
}

// ---------- Raw fidelity (E2.1) ----------
//
// Measures a WFC / model-synthesis tile-map against the authored rule table it
// was built from (bounds-tile-domain-model spec): every horizontal / vertical
// neighbour pair must be allowed by the authored adjacency (the inner table
// for nested domains), and every boundary cell must lie in its edge's allowed
// set. Pure data → counts; used as a fail-closed guard for build-time stamps.
const FIDELITY_DIRECTIONS = Object.freeze([["east", 1, 0], ["south", 0, 1]]);
function allowedLookup(adjacency) {
  const topLevel = ["north", "east", "south", "west"].some(direction => isObject(adjacency[direction]));
  return (tile, direction, neighbour) => {
    const list = topLevel ? adjacency[direction]?.[String(tile)] : adjacency[String(tile)]?.[direction];
    // Host semantics: an omitted list allows every tile.
    return list === undefined ? true : list.includes(neighbour);
  };
}
export function tileDomainFidelity(spec, output) {
  if (output.type !== "tile-map") fail("fidelity", `fidelity needs a tile-map, not ${output.type}`);
  const allowed = allowedLookup(spec.innerAdjacency || spec.adjacency);
  const { width, height, data } = output.value;
  let pairs = 0, adjacencyViolations = 0, boundaryCells = 0, boundaryViolations = 0;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const tile = Number(data[y * width + x]);
    for (const [direction, dx, dy] of FIDELITY_DIRECTIONS) {
      const nx = x + dx, ny = y + dy;
      if (nx >= width || ny >= height) continue;
      pairs++;
      if (!allowed(tile, direction, Number(data[ny * width + nx]))) adjacencyViolations++;
    }
  }
  if (spec.boundary) {
    const edges = { north: [...Array(width).keys()].map(x => x), south: [...Array(width).keys()].map(x => (height - 1) * width + x), west: [...Array(height).keys()].map(y => y * width), east: [...Array(height).keys()].map(y => y * width + width - 1) };
    for (const [edge, values] of Object.entries(spec.boundary)) for (const index of edges[edge]) {
      boundaryCells++;
      if (!values.includes(Number(data[index]))) boundaryViolations++;
    }
  }
  return { pairs, adjacencyViolations, boundaryCells, boundaryViolations, faithful: adjacencyViolations === 0 && boundaryViolations === 0 };
}
