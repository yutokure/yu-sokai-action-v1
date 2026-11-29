import test from "node:test";
import assert from "node:assert/strict";
import { resolveMod3Set } from "../src/mods3/dependency-resolver.js";
import { fakeResolvedPack } from "./mod3-test-helpers.mjs";

test("dependency resolution is topological, exported, and reproducibly hashed", async () => {
  const base = fakeResolvedPack("base-pack", {
    exports: { generator: ["forest"] },
    resources: { generator: ["base-pack:forest"] }
  });
  const addon = fakeResolvedPack("addon-pack", {
    imports: [{ pack: "base-pack", version: "^1.0", required: true, allow: ["generator:forest"] }],
    resources: { biome: ["addon-pack:mixed"] }
  });
  const first = await resolveMod3Set([addon, base], 42);
  const second = await resolveMod3Set([base, addon], 42);
  assert.deepEqual(first.order.map(pack => pack.id), ["base-pack", "addon-pack"]);
  assert.equal(first.modSetHash, second.modSetHash);
  assert.deepEqual(first.resolvedGeneratorSet, ["base-pack:forest"]);

  const hiddenBase = fakeResolvedPack("hidden-base", {
    exports: { generator: [] },
    resources: { generator: ["hidden-base:hidden"] }
  });
  const invalidAddon = fakeResolvedPack("invalid-addon", {
    imports: [{ pack: "hidden-base", version: "^1.0", required: true, allow: ["generator:hidden"] }]
  });
  await assert.rejects(resolveMod3Set([invalidAddon, hiddenBase], 42), /exportしていません/);
});

test("legacy-compatible and extended packs both select the MOD 3.1 kernel", async () => {
  const legacy = await resolveMod3Set([fakeResolvedPack("realm-pack")], 7);
  const extended = await resolveMod3Set([fakeResolvedPack("realm-pack", {
    features: ["global-field-seeding-v1", "indexed-map-output-v1"],
    minimumRuntime: "3.1.0"
  })], 7);
  assert.equal(legacy.generatorVersion, "3.1.0");
  assert.equal(extended.generatorVersion, "3.1.0");
  assert.equal(legacy.modSetHash, extended.modSetHash);
});

test("WorldGen 4 features select the composed kernel and hash federated/world resources without changing legacy shape", async () => {
  const world = fakeResolvedPack("world-pack", {
    features: ["world-composition-v1"],
    minimumRuntime: "4.0.0",
    resources: {
      palette: ["world-pack:palette"],
      generatorTemplate: ["world-pack:template"],
      worldArchitecture: ["world-pack:radial"],
      worldComposition: ["world-pack:world"]
    }
  });
  const resolved = await resolveMod3Set([world], 7);
  assert.equal(resolved.generatorVersion, "4.0.0");
  assert.deepEqual(resolved.resolvedFederatedSet, ["world-pack:palette", "world-pack:template"]);
  assert.deepEqual(resolved.resolvedWorldSet, ["world-pack:radial", "world-pack:world"]);
  const legacy = await resolveMod3Set([fakeResolvedPack("legacy-pack")], 7);
  assert.equal("resolvedWorldSet" in legacy, false);
  assert.equal("resolvedFederatedSet" in legacy, false);
  assert.equal("worldgen45" in legacy, false);
});

test("missing required dependencies and dependency cycles are rejected", async () => {
  const missing = fakeResolvedPack("missing-owner", { imports: [{ pack: "none", version: "*", required: true }] });
  await assert.rejects(resolveMod3Set([missing]), /必須依存/);
  const left = fakeResolvedPack("left-pack", { imports: [{ pack: "right-pack", version: "*", required: true }] });
  const right = fakeResolvedPack("right-pack", { imports: [{ pack: "left-pack", version: "*", required: true }] });
  await assert.rejects(resolveMod3Set([left, right]), /循環/);
});

test("optional terrain imports require explicit fallbacks while media may be omitted", async () => {
  const invalid = fakeResolvedPack("invalid-pack", {
    imports: [{ pack: "optional-pack", required: false, allow: ["generator:forest"] }]
  });
  await assert.rejects(resolveMod3Set([invalid]), /fallback/);
  const valid = fakeResolvedPack("valid-pack", {
    imports: [{
      pack: "optional-pack",
      required: false,
      allow: ["generator:forest", "audioScene:rain"],
      fallbacks: { "generator:forest": "core:cave" }
    }]
  });
  const resolved = await resolveMod3Set([valid]);
  assert.equal(resolved.optionalFallbacks.get("valid-pack")[0].fallbacks["generator:forest"], "core:cave");
  assert.deepEqual(resolved.optionalFallbacks.get("valid-pack")[0].omitted, ["audioScene:rain"]);
});
