import { createHash } from "node:crypto";

export function canonical(value) {
  if (value === null || typeof value !== "object") {
    if (typeof value === "number" && !Number.isFinite(value)) throw new Error("Non-finite metric");
    return Object.is(value, -0) ? 0 : value;
  }
  if (Array.isArray(value) || ArrayBuffer.isView(value)) return Array.from(value, canonical);
  return Object.fromEntries(Object.keys(value).sort().filter(key => value[key] !== undefined)
    .map(key => [key, canonical(value[key])]));
}
export const hash = value => createHash("sha256").update(JSON.stringify(canonical(value))).digest("hex");
export const measured = value => ({ status: "measured", value, reason: null });
export const unavailable = (status, reason) => ({ status, value: null, reason });
export const ratio = (numerator, denominator) => denominator > 0
  ? measured(numerator / denominator) : unavailable("unmeasurable", "empty-denominator");

export function neighbors(index, bounds) {
  const { width, height } = bounds;
  const x = index % width, y = Math.floor(index / width);
  return [y > 0 ? index - width : -1, x > 0 ? index - 1 : -1,
    x + 1 < width ? index + 1 : -1, y + 1 < height ? index + width : -1].filter(i => i >= 0);
}

export function components(mask, bounds) {
  const seen = new Uint8Array(mask.length), result = [];
  for (let start = 0; start < mask.length; start++) {
    if (!mask[start] || seen[start]) continue;
    const queue = [start];
    seen[start] = 1;
    for (let head = 0; head < queue.length; head++) for (const next of neighbors(queue[head], bounds)) {
      if (!mask[next] || seen[next]) continue;
      seen[next] = 1;
      queue.push(next);
    }
    result.push(queue);
  }
  return result.sort((a, b) => b.length - a.length || a[0] - b[0]);
}

export function paths(mask, bounds, start) {
  const distances = new Int32Array(mask.length).fill(-1);
  const parents = new Int32Array(mask.length).fill(-1);
  if (start < 0 || !mask[start]) return { distances, parents };
  const queue = [start];
  distances[start] = 0;
  for (let head = 0; head < queue.length; head++) for (const next of neighbors(queue[head], bounds)) {
    if (!mask[next] || distances[next] >= 0) continue;
    distances[next] = distances[queue[head]] + 1;
    parents[next] = queue[head];
    queue.push(next);
  }
  return { distances, parents };
}

// Undirected unit edge capacity. At most four augmentations on a 4-neighbor grid.
export function edgeDisjointPaths(mask, bounds, start, target) {
  if (start === target) return unavailable("not_applicable", "coincident-endpoints");
  const flows = new Map();
  let count = 0;
  for (;;) {
    const parents = new Int32Array(mask.length).fill(-1), queue = [start];
    parents[start] = start;
    for (let head = 0; head < queue.length && parents[target] < 0; head++) {
      const current = queue[head];
      for (const next of neighbors(current, bounds)) {
        if (!mask[next] || parents[next] >= 0 || (flows.get(`${current}:${next}`) || 0) >= 1) continue;
        parents[next] = current;
        queue.push(next);
      }
    }
    if (parents[target] < 0) return measured(count);
    count++;
    for (let next = target; next !== start;) {
      const current = parents[next], key = `${current}:${next}`, reverse = `${next}:${current}`;
      flows.set(key, (flows.get(key) || 0) + 1);
      flows.set(reverse, (flows.get(reverse) || 0) - 1);
      next = current;
    }
  }
}
