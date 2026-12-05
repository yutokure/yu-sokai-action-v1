// v1.1.0 DSR-12 PERF-02 regression: the scoped feature-hash sampler must return
// exactly the historic `hash01` value, and the Voronoi/cellular generation nodes
// must keep their historic field bytes.
//
// The sampler is a pure memo of `combineSeed(seed, floor(x), floor(y), salt) /
// 4294967295`; these tests pin both the sampler itself and the two registry nodes
// that use it against a direct reference implementation of the previous code.
import test from "node:test";
import assert from "node:assert/strict";
import { combineSeed } from "../src/mods3/hash.js";
import { createNearestFeatureSampler, nearestFeatureHash01 } from "../src/worldgen3/sampling-hash.js";
import { evaluateGenerationNode } from "../src/worldgen3/node-registry.js";

function referenceHash01(seed, x, y, salt = 0) {
  return combineSeed(seed, Math.floor(x), Math.floor(y), salt) / 4294967295;
}

function referenceNearestFeature(seed, x, y, frequency, returnCell, hash01 = referenceHash01) {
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
      const fx = gx + hash01(seed, gx, gy, 1);
      const fy = gy + hash01(seed, gx, gy, 2);
      const distance = Math.hypot(px - fx, py - fy);
      if (distance < bestDistance) {
        bestDistance = distance;
        bestHash = hash01(seed, gx, gy, 3);
      }
    }
  }
  return returnCell ? bestHash : Math.max(0, Math.min(1, bestDistance / 1.414));
}

function referenceGrid(seed, bounds, frequency, returnCell) {
  return Array.from({ length: bounds.width * bounds.height }, (_, index) => {
    const x = bounds.x + index % bounds.width;
    const y = bounds.y + Math.floor(index / bounds.width);
    return referenceNearestFeature(seed, x, y, frequency, returnCell);
  });
}

test("PERF-02 the scoped feature-hash sampler is bit-identical to the historic hash01", () => {
  const seeds = [0, 1, 20260921, 0xffffffff, 0x9e3779b9];
  const coordinates = [-7.5, -3, -1, 0, 1, 3, 7, 12.25, 100, 4096];
  const salts = [0, 1, 2, 3, "mx", "my", "parent", "extra-h", "extra-v"];
  for (const seed of seeds) {
    const sample = createNearestFeatureSampler(seed);
    // Second sampler instance proves the memo is per-field state, not global.
    const independent = createNearestFeatureSampler(seed);
    for (const x of coordinates) {
      for (const y of coordinates) {
        for (const salt of salts) {
          const expected = referenceHash01(seed, x, y, salt);
          assert.equal(sample(x, y, salt), expected, `seed ${seed} (${x},${y},${salt})`);
          assert.equal(independent(x, y, salt), expected, `independent seed ${seed} (${x},${y},${salt})`);
        }
      }
    }
    // Repeated reads (the hot path) keep returning the same value.
    assert.equal(sample(3, 4, 1), referenceHash01(seed, 3, 4, 1));
    assert.equal(sample(3, 4, 1), referenceHash01(seed, 3, 4, 1));
  }
  assert.equal(nearestFeatureHash01(20260921, 3.9, -2.2, 1), referenceHash01(20260921, 3.9, -2.2, 1));
});

test("PERF-02 voronoi/cellular nodes keep their historic field bytes", () => {
  const bounds = { x: -13, y: 7, width: 29, height: 23 };
  const seed = 20260921;
  for (const [type, nodeId, params] of [
    ["voronoi", "test-voronoi", { frequency: 0.08 }],
    ["voronoi", "test-voronoi-cell", { frequency: 0.08, output: "cell" }],
    ["voronoi", "test-voronoi-wide", { frequency: 0.021 }],
    ["cellular-noise", "test-cellular", { frequency: 0.08 }],
    ["cellular-noise", "test-cellular-dense", { frequency: 0.2 }],
    ["voronoi-city", "test-city", { frequency: 0.045, roadWidth: 0.12 }]
  ]) {
    const context = { bounds, seed, nodeId };
    const field = evaluateGenerationNode(type, context, {}, params);
    const seeded = combineSeed(seed, nodeId);
    let expected;
    if (type === "voronoi-city") {
      expected = referenceGrid(seeded, bounds, params.frequency, false)
        .map(value => value < params.roadWidth ? 1 : 0);
    } else if (type === "cellular-noise") {
      // eachCell stores scalar fields in a Float32Array, so compare the exact
      // float32 values the product keeps.
      expected = [...new Float32Array(referenceGrid(seeded, bounds, params.frequency, false).map(value => 1 - value))];
    } else {
      expected = [...new Float32Array(referenceGrid(seeded, bounds, params.frequency, params.output === "cell"))];
    }
    assert.equal(field.width, bounds.width, type);
    assert.equal(field.height, bounds.height, type);
    assert.deepEqual([...field.data], expected, `${type}/${nodeId} must not change its generated field`);
  }
});
