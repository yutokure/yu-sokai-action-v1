import { combineSeed, createDeterministicRng } from "../mods3/hash.js";
import { createNearestFeatureSampler } from "./sampling-hash.js";
import { createFantasyExplorationField } from "./fantasy-exploration.js";
import { FANTASY_EXPLORATION_NODE, decodeFantasyExplorationProfile } from "./fantasy-exploration-config.js";

function clamp(value, minimum = 0, maximum = 1) {
  return Math.max(minimum, Math.min(maximum, Number(value) || 0));
}

function positiveInteger(value, fallback = 1, maximum = 64) {
  return Math.max(1, Math.min(maximum, Math.floor(Number(value) || fallback)));
}

export function createField(bounds, fill = 0, kind = "scalar") {
  const length = bounds.width * bounds.height;
  const data = kind === "mask" ? new Uint8Array(length) : new Float32Array(length);
  if (fill) data.fill(fill);
  return { kind, bounds, width: bounds.width, height: bounds.height, data };
}

export function fieldIndex(field, worldX, worldY) {
  const x = Math.floor(worldX) - field.bounds.x;
  const y = Math.floor(worldY) - field.bounds.y;
  if (x < 0 || y < 0 || x >= field.width || y >= field.height) return -1;
  return y * field.width + x;
}

export function fieldValue(field, worldX, worldY, fallback = 0) {
  const index = fieldIndex(field, worldX, worldY);
  return index < 0 ? fallback : field.data[index];
}

function eachCell(context, callback, kind = "scalar") {
  const output = createField(context.bounds, 0, kind);
  for (let localY = 0; localY < context.bounds.height; localY++) {
    const y = context.bounds.y + localY;
    for (let localX = 0; localX < context.bounds.width; localX++) {
      const x = context.bounds.x + localX;
      output.data[localY * output.width + localX] = callback(x, y, localX, localY);
    }
  }
  return output;
}

function hash01(seed, x, y, salt = 0) {
  return combineSeed(seed, Math.floor(x), Math.floor(y), salt) / 4294967295;
}

function fade(value) {
  return value * value * value * (value * (value * 6 - 15) + 10);
}

function lerp(left, right, amount) {
  return left + (right - left) * amount;
}

function valueNoiseAt(seed, x, y, frequency = 0.08) {
  const px = x * frequency;
  const py = y * frequency;
  const x0 = Math.floor(px);
  const y0 = Math.floor(py);
  const tx = fade(px - x0);
  const ty = fade(py - y0);
  const top = lerp(hash01(seed, x0, y0), hash01(seed, x0 + 1, y0), tx);
  const bottom = lerp(hash01(seed, x0, y0 + 1), hash01(seed, x0 + 1, y0 + 1), tx);
  return lerp(top, bottom, ty);
}

const GRADIENTS = Object.freeze([[1, 0], [-1, 0], [0, 1], [0, -1], [.707, .707], [-.707, .707], [.707, -.707], [-.707, -.707]]);

function gradientNoiseAt(seed, x, y, frequency = 0.08) {
  const px = x * frequency;
  const py = y * frequency;
  const x0 = Math.floor(px);
  const y0 = Math.floor(py);
  const dot = (gx, gy, dx, dy) => {
    const gradient = GRADIENTS[combineSeed(seed, gx, gy) % GRADIENTS.length];
    return gradient[0] * dx + gradient[1] * dy;
  };
  const tx = px - x0;
  const ty = py - y0;
  const u = fade(tx);
  const v = fade(ty);
  const top = lerp(dot(x0, y0, tx, ty), dot(x0 + 1, y0, tx - 1, ty), u);
  const bottom = lerp(dot(x0, y0 + 1, tx, ty - 1), dot(x0 + 1, y0 + 1, tx - 1, ty - 1), u);
  return clamp(lerp(top, bottom, v) * 0.7 + 0.5);
}

function fractalAt(seed, x, y, params = {}) {
  const octaves = positiveInteger(params.octaves, 4, 8);
  let frequency = Math.max(0.0001, Number(params.frequency ?? params.scale) || 0.04);
  const lacunarity = Math.max(1, Math.min(4, Number(params.lacunarity) || 2));
  const persistence = clamp(params.persistence ?? 0.5, 0.05, 0.95);
  let amplitude = 1;
  let total = 0;
  let weight = 0;
  for (let octave = 0; octave < octaves; octave++) {
    total += gradientNoiseAt(combineSeed(seed, octave), x, y, frequency) * amplitude;
    weight += amplitude;
    amplitude *= persistence;
    frequency *= lacunarity;
  }
  return total / Math.max(0.0001, weight);
}

// `featureHash` is an optional scoped memo of the same hash01 formula. It has no
// effect on the produced value (see sampling-hash.js); it only avoids recomputing
// the same nine lattice cells for every output cell of a Voronoi/cellular field.
function nearestFeature(seed, x, y, frequency, returnCell = false, featureHash = null) {
  const hash = featureHash ?? ((wx, wy, salt) => hash01(seed, wx, wy, salt));
  const px = x * frequency;
  const py = y * frequency;
  const cellX = Math.floor(px);
  const cellY = Math.floor(py);
  let bestDistance = Infinity;
  let bestHash = 0;
  for (let offsetY = -1; offsetY <= 1; offsetY++) {
    for (let offsetX = -1; offsetX <= 1; offsetX++) {
      const gx = cellX + offsetX;
      const gy = cellY + offsetY;
      const fx = gx + hash(gx, gy, 1);
      const fy = gy + hash(gx, gy, 2);
      const distance = Math.hypot(px - fx, py - fy);
      if (distance < bestDistance) {
        bestDistance = distance;
        bestHash = hash(gx, gy, 3);
      }
    }
  }
  return returnCell ? bestHash : clamp(bestDistance / 1.414);
}

function inputValue(input, index, fallback = 0) {
  if (typeof input === "number") return input;
  if (input?.data) return input.data[index] ?? fallback;
  return fallback;
}

function sourceInput(inputs) {
  return inputs.source || inputs.field || inputs.mask || inputs.a || null;
}

function mapUnary(context, source, callback, kind = source?.kind || "scalar") {
  const output = createField(context.bounds, 0, kind);
  for (let index = 0; index < output.data.length; index++) output.data[index] = callback(inputValue(source, index), index);
  return output;
}

function mapBinary(context, left, right, callback, kind = "scalar") {
  const output = createField(context.bounds, 0, kind);
  for (let index = 0; index < output.data.length; index++) output.data[index] = callback(inputValue(left, index), inputValue(right, index), index);
  return output;
}

function thresholdField(context, source, threshold = 0.5, upper = Infinity) {
  return mapUnary(context, source, value => value >= threshold && value <= upper ? 1 : 0, "mask");
}

function morph(context, source, radius, predicate) {
  const output = createField(context.bounds, 0, "mask");
  const r = positiveInteger(radius, 1, 8);
  for (let y = 0; y < output.height; y++) {
    for (let x = 0; x < output.width; x++) {
      let active = 0;
      let total = 0;
      for (let oy = -r; oy <= r; oy++) {
        for (let ox = -r; ox <= r; ox++) {
          total += 1;
          const sx = x + ox;
          const sy = y + oy;
          if (sx >= 0 && sy >= 0 && sx < output.width && sy < output.height && inputValue(source, sy * output.width + sx)) active += 1;
        }
      }
      output.data[y * output.width + x] = predicate(active, total) ? 1 : 0;
    }
  }
  return output;
}

function connectedComponents(field, targetValue) {
  const seen = new Uint8Array(field.data.length);
  const regions = [];
  for (let start = 0; start < field.data.length; start++) {
    if (seen[start] || Boolean(field.data[start]) !== targetValue) continue;
    const queue = [start];
    seen[start] = 1;
    for (let head = 0; head < queue.length; head++) {
      const index = queue[head];
      const x = index % field.width;
      const y = Math.floor(index / field.width);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx;
        const ny = y + dy;
        const next = ny * field.width + nx;
        if (nx < 0 || ny < 0 || nx >= field.width || ny >= field.height || seen[next] || Boolean(field.data[next]) !== targetValue) continue;
        seen[next] = 1;
        queue.push(next);
      }
    }
    regions.push(queue);
  }
  return regions;
}

function lineDistance(x, y, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const length2 = dx * dx + dy * dy;
  if (!length2) return Math.hypot(x - x1, y - y1);
  const t = clamp(((x - x1) * dx + (y - y1) * dy) / length2);
  return Math.hypot(x - (x1 + dx * t), y - (y1 + dy * t));
}

function distanceToPolyline(x, y, points) {
  let distance = Infinity;
  for (let index = 1; index < points.length; index++) {
    distance = Math.min(distance, lineDistance(x, y, points[index - 1][0], points[index - 1][1], points[index][0], points[index][1]));
  }
  return distance;
}

function roomPattern(context, params) {
  const cellSize = positiveInteger(params.cellSize, 16, 64);
  const corridorWidth = positiveInteger(params.corridorWidth, 2, 8);
  return eachCell(context, (x, y) => {
    const cellX = Math.floor(x / cellSize);
    const cellY = Math.floor(y / cellSize);
    const localX = x - cellX * cellSize;
    const localY = y - cellY * cellSize;
    const marginX = 2 + combineSeed(context.seed, cellX, cellY, "mx") % Math.max(2, Math.floor(cellSize / 4));
    const marginY = 2 + combineSeed(context.seed, cellX, cellY, "my") % Math.max(2, Math.floor(cellSize / 4));
    const room = localX >= marginX && localX < cellSize - marginX && localY >= marginY && localY < cellSize - marginY;
    const center = Math.floor(cellSize / 2);
    const corridor = Math.abs(localX - center) < corridorWidth || Math.abs(localY - center) < corridorWidth;
    return room || corridor ? 1 : 0;
  }, "mask");
}

function mazePattern(context, params) {
  const scale = Math.max(2, positiveInteger(params.scale, 3, 9) | 1);
  const extra = clamp(params.extraConnections ?? 0.12);
  return eachCell(context, (x, y) => {
    const gx = Math.floor(x / scale);
    const gy = Math.floor(y / scale);
    const lx = ((x % scale) + scale) % scale;
    const ly = ((y % scale) + scale) % scale;
    const center = Math.floor(scale / 2);
    if (lx === center && ly === center) return 1;
    const horizontal = ly === center && (lx === center - 1 || lx === center + 1);
    const vertical = lx === center && (ly === center - 1 || ly === center + 1);
    if (horizontal) {
      const edgeX = lx < center ? gx - 1 : gx;
      const childX = lx < center ? gx : gx + 1;
      const parentWest = combineSeed(context.seed, childX, gy, "parent") & 1;
      return parentWest || hash01(context.seed, edgeX, gy, "extra-h") < extra ? 1 : 0;
    }
    if (vertical) {
      const edgeY = ly < center ? gy - 1 : gy;
      const childY = ly < center ? gy : gy + 1;
      const parentNorth = !(combineSeed(context.seed, gx, childY, "parent") & 1);
      return parentNorth || hash01(context.seed, gx, edgeY, "extra-v") < extra ? 1 : 0;
    }
    return 0;
  }, "mask");
}

function networkPattern(context, params) {
  const cellSize = positiveInteger(params.cellSize, 24, 96);
  const width = Math.max(0.5, Number(params.width) || 1.5);
  return eachCell(context, (x, y) => {
    const cellX = Math.floor(x / cellSize);
    const cellY = Math.floor(y / cellSize);
    let best = Infinity;
    for (let oy = -1; oy <= 1; oy++) {
      for (let ox = -1; ox <= 1; ox++) {
        const ax = cellX + ox;
        const ay = cellY + oy;
        const px = ax * cellSize + hash01(context.seed, ax, ay, 1) * cellSize;
        const py = ay * cellSize + hash01(context.seed, ax, ay, 2) * cellSize;
        const qx = (ax + 1) * cellSize + hash01(context.seed, ax + 1, ay, 1) * cellSize;
        const qy = ay * cellSize + hash01(context.seed, ax + 1, ay, 2) * cellSize;
        const rx = ax * cellSize + hash01(context.seed, ax, ay + 1, 1) * cellSize;
        const ry = (ay + 1) * cellSize + hash01(context.seed, ax, ay + 1, 2) * cellSize;
        best = Math.min(best, lineDistance(x, y, px, py, qx, qy), lineDistance(x, y, px, py, rx, ry));
      }
    }
    return best <= width ? 1 : 0;
  }, "mask");
}

function terrainNode(type, context, inputs, params) {
  const source = sourceInput(inputs);
  if (type === "cave") return thresholdField(context, source || eachCell(context, (x, y) => fractalAt(context.seed, x, y, params)), Number(params.threshold) || 0.48);
  if (type === "rooms") return roomPattern(context, params);
  if (type === "maze") return mazePattern(context, params);
  if (type === "cellular-cave") {
    let field = thresholdField(context, source || eachCell(context, (x, y) => hash01(context.seed, x, y)), Number(params.threshold) || 0.45);
    for (let step = 0; step < positiveInteger(params.iterations, 3, 8); step++) field = morph(context, field, 1, (active, total) => active >= Math.ceil(total * 0.5));
    return field;
  }
  if (type === "cave-worm") return eachCell(context, (x, y) => {
    const angle = fractalAt(context.seed ^ 0x73ab, x, y, { ...params, frequency: Number(params.frequency) || 0.018 }) * Math.PI * 4;
    const wave = Math.sin(x * 0.045 + Math.cos(angle) * 3) + Math.cos(y * 0.045 + Math.sin(angle) * 3);
    return Math.abs(wave) < (Number(params.width) || 0.42) ? 1 : 0;
  }, "mask");
  if (type === "island-field" || type === "continent") return eachCell(context, (x, y) => {
    const cellSize = Number(params.cellSize) || (type === "continent" ? 256 : 72);
    const cx = (Math.floor(x / cellSize) + 0.5) * cellSize;
    const cy = (Math.floor(y / cellSize) + 0.5) * cellSize;
    const distance = Math.hypot(x - cx, y - cy) / (cellSize * 0.58);
    const noise = fractalAt(context.seed, x, y, { ...params, frequency: 1 / cellSize * 3 });
    return distance < 0.72 + noise * 0.35 ? 1 : 0;
  }, "mask");
  if (type === "river-pattern") return eachCell(context, (x, y) => {
    const period = Number(params.period) || 96;
    const center = Math.sin(x / period * Math.PI * 2 + valueNoiseAt(context.seed, x, 0, .01) * 4) * (Number(params.amplitude) || 18);
    return Math.abs(y - center - (Number(params.offset) || 0)) <= (Number(params.width) || 2) ? 1 : 0;
  }, "mask");
  if (type === "road-pattern") return networkPattern(context, { ...params, width: Number(params.width) || 2.2 });
  if (type === "ring") return eachCell(context, (x, y) => {
    const radius = Number(params.radius) || 16;
    return Math.abs(Math.hypot(x - (Number(params.centerX) || 0), y - (Number(params.centerY) || 0)) - radius) <= (Number(params.width) || 1.5) ? 1 : 0;
  }, "mask");
  if (type === "spiral") return eachCell(context, (x, y) => {
    const dx = x - (Number(params.centerX) || 0);
    const dy = y - (Number(params.centerY) || 0);
    const radius = Math.hypot(dx, dy);
    const expected = (Math.atan2(dy, dx) + Math.PI * 2) % (Math.PI * 2) + radius * (Number(params.turnRate) || .24);
    return Math.abs(Math.sin(expected * .5)) * Math.max(1, radius * .04) <= (Number(params.width) || 1.2) ? 1 : 0;
  }, "mask");
  if (type === "grid-city") return eachCell(context, (x, y) => {
    const block = positiveInteger(params.blockSize, 12, 64);
    const width = positiveInteger(params.roadWidth, 2, 8);
    const lx = ((x % block) + block) % block;
    const ly = ((y % block) + block) % block;
    return lx < width || ly < width ? 1 : 0;
  }, "mask");
  if (type === "voronoi-city") {
    const featureHash = createNearestFeatureSampler(context.seed);
    return eachCell(context, (x, y) => nearestFeature(context.seed, x, y, Number(params.frequency) || .045, false, featureHash) < (Number(params.roadWidth) || .12) ? 1 : 0, "mask");
  }
  if (type === "corridor-network") return networkPattern(context, params);
  throw new Error(`未実装の地形ノードです: ${type}`);
}

export function createCoreNodeRegistry() {
  const registry = new Map();
  const register = (type, evaluator) => registry.set(type, evaluator);

  register("value-noise", (context, inputs, params) => eachCell(context, (x, y) => valueNoiseAt(context.seed, x, y, Math.max(.0001, Number(params.frequency ?? params.scale) || .08))));
  register("gradient-noise", (context, inputs, params) => eachCell(context, (x, y) => gradientNoiseAt(context.seed, x, y, Math.max(.0001, Number(params.frequency ?? params.scale) || .08))));
  register("fractal-noise", (context, inputs, params) => eachCell(context, (x, y) => fractalAt(context.seed, x, y, params)));
  register("ridged-noise", (context, inputs, params) => eachCell(context, (x, y) => 1 - Math.abs(fractalAt(context.seed, x, y, params) * 2 - 1)));
  register("cellular-noise", (context, inputs, params) => {
    const featureHash = createNearestFeatureSampler(context.seed);
    return eachCell(context, (x, y) => 1 - nearestFeature(context.seed, x, y, Number(params.frequency) || .08, false, featureHash));
  });
  register("voronoi", (context, inputs, params) => {
    const featureHash = createNearestFeatureSampler(context.seed);
    return eachCell(context, (x, y) => nearestFeature(context.seed, x, y, Number(params.frequency) || .08, params.output === "cell", featureHash));
  });
  register("domain-warp", (context, inputs, params) => {
    const source = sourceInput(inputs) || eachCell(context, (x, y) => fractalAt(context.seed, x, y, params));
    const amount = Math.max(0, Math.min(32, Number(params.amount) || 4));
    return eachCell(context, (x, y) => {
      const wx = (fieldValue(inputs.warpX, x, y, valueNoiseAt(context.seed ^ 1, x, y, .03)) - .5) * amount;
      const wy = (fieldValue(inputs.warpY, x, y, valueNoiseAt(context.seed ^ 2, x, y, .03)) - .5) * amount;
      return fieldValue(source, Math.round(x + wx), Math.round(y + wy));
    });
  });
  register("radial-distance", (context, inputs, params) => eachCell(context, (x, y) => clamp(Math.hypot(x - (Number(params.centerX) || 0), y - (Number(params.centerY) || 0)) / (Number(params.radius) || Math.max(context.bounds.width, context.bounds.height) / 2))));
  register("line-distance", (context, inputs, params) => eachCell(context, (x, y) => clamp(lineDistance(x, y, Number(params.x1) || 0, Number(params.y1) || 0, Number(params.x2) || 1, Number(params.y2) || 1) / (Number(params.scale) || 32))));
  register("spline-distance", (context, inputs, params) => {
    const points = (Array.isArray(params.points) ? params.points : [[0, 0], [1, 1]]).slice(0, 64).map(point => [Number(point[0]) || 0, Number(point[1]) || 0]);
    return eachCell(context, (x, y) => clamp(distanceToPolyline(x, y, points) / (Number(params.scale) || 32)));
  });
  register("directional-noise", (context, inputs, params) => eachCell(context, (x, y) => clamp(fractalAt(context.seed, x, y, params) * .7 + (Math.sin((x * Math.cos(Number(params.angle) || 0) + y * Math.sin(Number(params.angle) || 0)) * (Number(params.frequency) || .08)) + 1) * .15)));
  register("periodic-pattern", (context, inputs, params) => eachCell(context, (x, y) => (
    Math.sin(x * (Number(params.frequencyX) || .1) + (Number(params.phaseX) || 0))
    + Math.cos(y * (Number(params.frequencyY) || .1) + (Number(params.phaseY) || 0))
    + 2
  ) / 4));

  for (const type of ["add", "subtract", "multiply", "min", "max", "blend"]) register(type, (context, inputs, params) => mapBinary(context, inputs.a, inputs.b, (a, b, index) => {
    const left = inputs.a === undefined ? Number(params.a) || 0 : a;
    const right = inputs.b === undefined ? Number(params.b) || 0 : b;
    if (type === "add") return left + right;
    if (type === "subtract") return left - right;
    if (type === "multiply") return left * right;
    if (type === "min") return Math.min(left, right);
    if (type === "max") return Math.max(left, right);
    const amount = inputs.amount === undefined ? clamp(params.amount ?? .5) : inputValue(inputs.amount, index, .5);
    return lerp(left, right, amount);
  }));
  register("clamp", (context, inputs, params) => mapUnary(context, sourceInput(inputs), value => clamp(value, Number(params.min) || 0, Number(params.max ?? 1))));
  register("absolute", (context, inputs) => mapUnary(context, sourceInput(inputs), value => Math.abs(value)));
  register("remap", (context, inputs, params) => mapUnary(context, sourceInput(inputs), value => {
    const fromMin = Number(params.fromMin) || 0;
    const fromMax = Number(params.fromMax ?? 1);
    const amount = fromMax === fromMin ? 0 : (value - fromMin) / (fromMax - fromMin);
    return lerp(Number(params.toMin) || 0, Number(params.toMax ?? 1), amount);
  }));
  register("curve", (context, inputs, params) => {
    const points = (Array.isArray(params.points) ? params.points : [[0, 0], [1, 1]]).slice(0, 64).map(point => [Number(point[0]) || 0, Number(point[1]) || 0]).sort((a, b) => a[0] - b[0]);
    return mapUnary(context, sourceInput(inputs), value => {
      if (value <= points[0][0]) return points[0][1];
      for (let index = 1; index < points.length; index++) if (value <= points[index][0]) return lerp(points[index - 1][1], points[index][1], (value - points[index - 1][0]) / Math.max(.0001, points[index][0] - points[index - 1][0]));
      return points.at(-1)[1];
    });
  });
  register("terrace", (context, inputs, params) => {
    const steps = positiveInteger(params.steps, 4, 64);
    return mapUnary(context, sourceInput(inputs), value => Math.floor(clamp(value) * steps) / Math.max(1, steps - 1));
  });

  register("threshold", (context, inputs, params) => thresholdField(context, sourceInput(inputs), Number(params.value ?? params.threshold) || .5));
  register("range", (context, inputs, params) => thresholdField(context, sourceInput(inputs), Number(params.min) || 0, Number(params.max ?? 1)));
  register("union", (context, inputs) => mapBinary(context, inputs.a, inputs.b, (a, b) => a || b ? 1 : 0, "mask"));
  register("intersection", (context, inputs) => mapBinary(context, inputs.a, inputs.b, (a, b) => a && b ? 1 : 0, "mask"));
  register("difference", (context, inputs) => mapBinary(context, inputs.a, inputs.b, (a, b) => a && !b ? 1 : 0, "mask"));
  register("invert", (context, inputs) => mapUnary(context, sourceInput(inputs), value => value ? 0 : 1, "mask"));
  register("expand", (context, inputs, params) => morph(context, sourceInput(inputs), params.radius, active => active > 0));
  register("erode", (context, inputs, params) => morph(context, sourceInput(inputs), params.radius, (active, total) => active === total));
  register("smooth", (context, inputs, params) => {
    let result = sourceInput(inputs);
    for (let step = 0; step < positiveInteger(params.iterations, 1, 8); step++) result = morph(context, result, params.radius, (active, total) => active >= Math.ceil(total * (Number(params.threshold) || .5)));
    return result;
  });
  register("remove-islands", (context, inputs, params) => {
    const source = mapUnary(context, sourceInput(inputs), value => value ? 1 : 0, "mask");
    const minimum = positiveInteger(params.minimum ?? params.minSize, 8, 65_536);
    for (const region of connectedComponents(source, true)) if (region.length < minimum) for (const index of region) source.data[index] = 0;
    return source;
  });
  register("fill-holes", (context, inputs, params) => {
    const source = mapUnary(context, sourceInput(inputs), value => value ? 1 : 0, "mask");
    const maximum = positiveInteger(params.maximum ?? params.maxSize, 8, 65_536);
    for (const region of connectedComponents(source, false)) {
      const touchesEdge = region.some(index => index < source.width || index >= source.data.length - source.width || index % source.width === 0 || index % source.width === source.width - 1);
      if (!touchesEdge && region.length <= maximum) for (const index of region) source.data[index] = 1;
    }
    return source;
  });

  for (const type of ["cave", "rooms", "maze", "cellular-cave", "cave-worm", "island-field", "continent", "river-pattern", "road-pattern", "ring", "spiral", "grid-city", "voronoi-city", "corridor-network"]) {
    register(type, (context, inputs, params) => terrainNode(type, context, inputs, params));
  }
  register(FANTASY_EXPLORATION_NODE, (context, inputs, params) =>
    createFantasyExplorationField(context, decodeFantasyExplorationProfile(params)));
  return registry;
}

export const CORE_NODE_REGISTRY = createCoreNodeRegistry();

export function evaluateGenerationNode(type, context, inputs = {}, params = {}, registry = CORE_NODE_REGISTRY) {
  const evaluator = registry.get(type);
  if (!evaluator) throw new Error(`安全生成ノードが登録されていません: ${type}`);
  const seededContext = { ...context, seed: combineSeed(context.seed, context.nodeId || type) };
  return evaluator(seededContext, inputs, params, createDeterministicRng(seededContext.seed));
}
