import test from "node:test";
import assert from "node:assert/strict";
import {
  generationTypeFromCatalog,
  generationTypeKey,
  normalizeGenerationType,
  pickRandomGameplayGeneration
} from "../src/generation-types.js";

const catalog = [
  { key: "generator:field", kind: "generator", id: "field" },
  { key: "fixed-map:fort", kind: "fixed-map", id: "fort" },
  { key: "catalog-recipe:golden", kind: "catalog-recipe", id: "golden" },
  { key: "world-composition:world", kind: "world-composition", id: "world" }
];

test("generation references retain kind and resolve legacy IDs safely", () => {
  assert.deepEqual(normalizeGenerationType("field"), { kind: "generator", id: "field" });
  assert.deepEqual(normalizeGenerationType({ kind: "catalog-recipe", id: "golden" }), { kind: "catalog-recipe", id: "golden" });
  assert.equal(generationTypeKey({ kind: "world-composition", id: "pack:world" }), "world-composition:pack:world");
  assert.deepEqual(generationTypeFromCatalog("field", catalog), { kind: "generator", id: "field" });
  assert.deepEqual(generationTypeFromCatalog("catalog-recipe:golden", catalog), { kind: "catalog-recipe", id: "golden" });
  assert.equal(generationTypeFromCatalog({ kind: "catalog-recipe", id: "missing" }, catalog), null);
  const colliding = [
    { key: "generator:same", kind: "generator", id: "same" },
    { key: "fixed-map:same", kind: "fixed-map", id: "same" },
    { key: "catalog-recipe:same", kind: "catalog-recipe", id: "same" }
  ];
  assert.deepEqual(generationTypeFromCatalog("same", colliding), { kind: "fixed-map", id: "same" });
});

test("80/15/5 picker reaches every kind, renormalizes, and consumes one RNG sample", () => {
  const samples = [0, .4, .799999, .8, .9, .949999, .95, .999999];
  assert.deepEqual(samples.map(sample => pickRandomGameplayGeneration(() => sample, catalog).kind), [
    "generator", "fixed-map", "fixed-map", "catalog-recipe", "catalog-recipe", "catalog-recipe", "world-composition", "world-composition"
  ]);
  let calls = 0;
  pickRandomGameplayGeneration(() => { calls += 1; return .91; }, catalog);
  assert.equal(calls, 1);
  const withoutRecipe = catalog.filter(entry => entry.kind !== "catalog-recipe");
  assert.equal(pickRandomGameplayGeneration(() => .96, withoutRecipe).kind, "world-composition");
});

test("Generator-only picker preserves the former uniform index mapping", () => {
  const legacy = Array.from({ length: 7 }, (_, index) => ({ id: `g${index}`, kind: "generator" }));
  for (const sample of [0, .01, .14, .2, .49, .71, .999999]) {
    const selected = pickRandomGameplayGeneration(() => sample, legacy);
    assert.equal(selected.id, legacy[Math.floor(sample * legacy.length)].id);
  }
});
