// MME E3: authoring categorical projection converter (TOOL, Master Plan E3
// PL37 / PL42 / PL43 "→categorical投影").
//
// The host has no categorical-field → binary-mask / tile-map adapter and the
// WG45-PGI gameplayProjection admits only binary-mask / tile-map (Master Plan
// §26.3: "categorical-field→binary-mask" does not exist; B1 Task 3 requires the
// categorical mapping to be explicit). A categorical-field Raw output therefore
// gets gameplay meaning only at this explicit build-time boundary, exactly like
// the E2 grammar / solver outputs (grammar-converter.mjs), and only as a
// separate interpretation block of a build-time stamp. It is never a runtime
// route and never a host capability.
//
// Two closed interpreters, both pure data → data, bounded by the raster:
//   * categorical-levels-v1: a complete level → tile table for kernels with a
//     small declared level set (reaction-diffusion levels [0, 1, 2]). The
//     table must cover every level the host output declares; a level outside
//     the table fails closed. No threshold, no arithmetic on levels.
//   * categorical-partition-boundary-v1: for partition kernels whose labels
//     are opaque site identifiers (voronoi / weighted-voronoi: uint32 site
//     hashes, an unbounded value set no complete value table can enumerate).
//     It reads only label equality: a cell is a seam iff one of its four
//     (von Neumann) neighbours inside the window carries a different label,
//     so every partition boundary is two cells wide and 4-connected. Labels are never
//     mapped to roles one by one, so no site is privileged.
// No eval, no expression interpreter, no dynamic code. Separate from
// grammar-converter.mjs so the E2 converter bytes (recorded in every E2 stamp)
// stay unchanged.
import { createTypedValue } from "../../src/worldgen45/types.js";

export const CATEGORICAL_CONVERTER_VERSION = "mme-e3-categorical-converter-v1";
export const CATEGORICAL_CONVERTER_FILE = "tools/mega-mega-expansion/categorical-converter.mjs";
const MAX_LEVELS = 16;
const fail = (code, message) => { const error = new Error(`${code}: ${message}`); error.code = code; throw error; };
const isObject = value => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const keysExactly = (value, required, optional, label) => {
  if (!isObject(value)) fail("converter-spec", `${label} must be an object`);
  for (const key of required) if (!Object.hasOwn(value, key)) fail("converter-spec", `${label}.${key} is required`);
  for (const key of Object.keys(value)) if (!required.includes(key) && !optional.includes(key)) fail("converter-spec", `${label}.${key} is not a known field`);
};
const tileValue = (value, label) => {
  if (!Number.isInteger(value) || value < 0 || value > 15) fail("converter-spec", `${label} must be an integer tile value in 0..15`);
  return value;
};
function gridOf(output, bounds, label) {
  const { width, height, data } = output.value || {};
  if (!data || width !== bounds.width || height !== bounds.height || data.length !== width * height) fail("categorical", `${label}: categorical-field does not match the ${bounds.width}×${bounds.height} execution bounds`);
  return { width, height, data };
}

export const CATEGORICAL_INTERPRETERS = Object.freeze({
  "categorical-levels-v1": {
    input: "categorical-field",
    validate(spec) {
      keysExactly(spec, ["levels"], [], "categorical-levels-v1");
      if (!isObject(spec.levels)) fail("converter-spec", "categorical-levels-v1.levels must map level → tile");
      const keys = Object.keys(spec.levels);
      if (keys.length < 2 || keys.length > MAX_LEVELS) fail("converter-spec", `categorical-levels-v1.levels must list 2..${MAX_LEVELS} levels`);
      for (const key of keys) {
        if (!/^(0|[1-9][0-9]?)$/.test(key)) fail("converter-spec", `categorical-levels-v1 level ${key} must be a small non-negative integer`);
        tileValue(spec.levels[key], `categorical-levels-v1.levels.${key}`);
      }
    },
    run(spec, output, bounds) {
      const { width, height, data } = gridOf(output, bounds, "categorical-levels-v1");
      // Completeness against the host-declared level set (not only the levels
      // that happen to occur): every declared level needs a row.
      const declared = Array.isArray(output.value.levels) ? output.value.levels.map(String) : null;
      if (!declared) fail("categorical-levels", "the categorical-field declares no level set; a level table cannot be proven complete");
      const missing = declared.filter(level => !Object.hasOwn(spec.levels, level));
      if (missing.length) fail("categorical-levels", `levels ${missing.join(", ")} declared by the host output have no tile (incomplete table, fail closed)`);
      const out = new Uint8Array(width * height);
      const census = {};
      for (let index = 0; index < out.length; index++) {
        const level = String(Number(data[index]));
        if (!Object.hasOwn(spec.levels, level)) fail("categorical-levels", `level ${level} at cell ${index} has no tile (fail closed)`);
        out[index] = spec.levels[level];
        census[level] = (census[level] || 0) + 1;
      }
      return { map: createTypedValue("tile-map", { bounds: { ...bounds }, width, height, data: out }), counts: { cells: out.length, declaredLevels: declared.length, levelCensus: Object.fromEntries(Object.entries(census).sort(([a], [b]) => Number(a) - Number(b))) } };
    }
  },
  "categorical-partition-boundary-v1": {
    input: "categorical-field",
    validate(spec) {
      keysExactly(spec, ["seam", "interior", "neighbourhood"], [], "categorical-partition-boundary-v1");
      tileValue(spec.seam, "categorical-partition-boundary-v1.seam");
      tileValue(spec.interior, "categorical-partition-boundary-v1.interior");
      if (spec.seam === spec.interior) fail("converter-spec", "categorical-partition-boundary-v1 seam and interior must differ");
      if (spec.neighbourhood !== "von-neumann-4") fail("converter-spec", "categorical-partition-boundary-v1.neighbourhood must be von-neumann-4 (the only supported rule)");
    },
    run(spec, output, bounds) {
      const { width, height, data } = gridOf(output, bounds, "categorical-partition-boundary-v1");
      const out = new Uint8Array(width * height).fill(spec.interior);
      const labels = new Set();
      let seams = 0;
      for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
        const index = y * width + x;
        const label = Number(data[index]);
        if (!Number.isInteger(label) || label < 0) fail("categorical-partition", `cell ${index} label ${data[index]} is not a non-negative integer label`);
        labels.add(label);
        const differs = (x + 1 < width && Number(data[index + 1]) !== label) || (x > 0 && Number(data[index - 1]) !== label)
          || (y + 1 < height && Number(data[index + width]) !== label) || (y > 0 && Number(data[index - width]) !== label);
        if (differs) { out[index] = spec.seam; seams++; }
      }
      return { map: createTypedValue("tile-map", { bounds: { ...bounds }, width, height, data: out }), counts: { cells: out.length, distinctLabels: labels.size, seamCells: seams } };
    }
  }
});

export function isCategoricalConverter(name) {
  return Object.hasOwn(CATEGORICAL_INTERPRETERS, name);
}

export function validateCategoricalInterpretation(interpretation, outputType) {
  keysExactly(interpretation, ["converter", "spec"], [], "interpretation");
  const interpreter = CATEGORICAL_INTERPRETERS[interpretation.converter];
  if (!interpreter) fail("unknown-converter", interpretation.converter);
  if (interpreter.input !== outputType) fail("type-mismatch", `${interpretation.converter} reads ${interpreter.input}, not ${outputType}`);
  interpreter.validate(interpretation.spec);
  return interpreter;
}

export function interpretCategoricalOutput(interpretation, output, bounds) {
  const interpreter = validateCategoricalInterpretation(interpretation, output.type);
  const result = interpreter.run(interpretation.spec, output, bounds);
  return { converter: interpretation.converter, version: CATEGORICAL_CONVERTER_VERSION, ...result };
}

// Raw metrics of a categorical-field (typed Raw value itself; no roles):
// distinct values, largest value share, seam share (cells whose east / south
// neighbour differs), mean region area (4-connected equal-value regions) and
// the coefficient of variation of region areas (district-size hierarchy).
export const CATEGORICAL_RAW_METRIC_KEYS = Object.freeze(["distinctValues", "largestValueShare", "seamShare", "regionCount", "meanRegionArea", "regionAreaCv"]);
export function categoricalMetrics(output) {
  const { width, height, data } = output.value;
  const cells = width * height;
  const counts = new Map();
  let seams = 0;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const index = y * width + x, value = Number(data[index]);
    counts.set(value, (counts.get(value) || 0) + 1);
    if ((x + 1 < width && Number(data[index + 1]) !== value) || (y + 1 < height && Number(data[index + width]) !== value)) seams++;
  }
  const label = new Int32Array(cells).fill(-1);
  const areas = [];
  let regions = 0;
  for (let start = 0; start < cells; start++) {
    if (label[start] >= 0) continue;
    const value = Number(data[start]);
    const stack = [start]; label[start] = regions;
    let area = 0;
    while (stack.length) {
      const index = stack.pop(), x = index % width, y = Math.floor(index / width);
      area++;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        const next = ny * width + nx;
        if (label[next] < 0 && Number(data[next]) === value) { label[next] = regions; stack.push(next); }
      }
    }
    areas.push(area);
    regions++;
  }
  const meanArea = cells / regions;
  const deviation = Math.sqrt(areas.reduce((sum, area) => sum + (area - meanArea) ** 2, 0) / regions);
  const round = value => Number(Number(value).toFixed(4));
  return { cells, distinctValues: counts.size, largestValueShare: round(Math.max(...counts.values()) / cells), seamShare: round(seams / cells), regionCount: regions, meanRegionArea: round(meanArea), regionAreaCv: round(deviation / meanArea) };
}

// Lossless stamp encoding of a categorical Raw value whose labels need not fit
// one hex digit: the sorted distinct label table plus one row string per raster
// row, two base-36 digits (label index) per cell.
export function encodeCategoricalLabels(output) {
  const { width, height, data } = output.value;
  const labels = [...new Set(Array.from(data, Number))].sort((a, b) => a - b);
  if (labels.length > 36 * 36) fail("categorical-encoding", `${labels.length} labels exceed the categorical-labels-v1 table limit`);
  const index = new Map(labels.map((value, position) => [value, position]));
  const rows = Array.from({ length: height }, (_, y) => Array.from(data.subarray(y * width, (y + 1) * width), value => index.get(Number(value)).toString(36).padStart(2, "0")).join(""));
  return { encoding: "categorical-labels-v1", labels, data: rows };
}
export function decodeCategoricalLabels({ labels, data }) {
  return Uint32Array.from(data.flatMap(row => Array.from({ length: row.length / 2 }, (_, cell) => labels[Number.parseInt(row.slice(cell * 2, cell * 2 + 2), 36)])));
}
