import test from "node:test";
import assert from "node:assert/strict";
import { inspectYuActionMod3, MOD3_LARGE_MEDIA_CONFIRMATION_REQUIRED } from "../src/mods3/package-loader.js";
import { readMod3Zip } from "../src/mods3/zip-reader.js";
import { minimalManifest, storedZip } from "./mod3-test-helpers.mjs";

test("MOD 3 loads explicit split JSON and namespaces every public resource", async () => {
  const manifest = minimalManifest({ content: { generators: "generators/quiet.json" } });
  const generator = {
    id: "quiet",
    space: { mode: "chunked", chunkSize: 32 },
    graph: {
      nodes: [{ id: "noise", type: "value-noise", params: { scale: 0.08 } }],
      outputs: { floorMask: "noise" }
    }
  };
  const pack = await inspectYuActionMod3(storedZip([
    ["manifest.json", manifest],
    ["generators/quiet.json", generator],
    ["visuals/unlisted.json", { ignored: true }]
  ]));
  assert.equal(pack.key, "synthetic-pack@1.0.0");
  assert.ok(pack.resources.get("generator").has("synthetic-pack:quiet"));
  assert.deepEqual(pack.resourceSummary.generator, ["synthetic-pack:quiet"]);
  assert.match(pack.warnings[0], /未列挙JSON/);
  pack.assetRegistry.dispose();
  pack.archive.dispose();
});

test("MOD 3 migrates deprecated poisson visual recipes before validation and records the diagnostic", async () => {
  const pack = await inspectYuActionMod3(storedZip([[
    "manifest.json",
    minimalManifest({
      features: ["visual-recipes-v1", "core-procedural-assets-v1"],
      decorationSets: [{
        id: "legacy-scatter",
        placement: { mode: "poisson", minSpacing: 4, minDistance: 99 },
        entries: [{ id: "ash", proceduralAsset: "core:decor-ash-pile" }]
      }]
    })
  ]]));
  try {
    const resource = pack.resources.get("decorationSet").get("synthetic-pack:legacy-scatter");
    assert.equal(resource.placement.mode, "jittered-grid");
    assert.equal(resource.placement.minDistance, undefined);
    assert.ok(pack.warnings.some(warning => /poisson -> jittered-grid/.test(warning)));
  } finally {
    pack.assetRegistry.dispose();
    pack.archive.dispose();
  }
});

test("MOD 3 rejects traversal, duplicate entries, and unsupported files", async () => {
  await assert.rejects(readMod3Zip(storedZip([["../manifest.json", minimalManifest()]])), /危険なパス/);
  await assert.rejects(readMod3Zip(storedZip([
    ["manifest.json", minimalManifest()],
    ["manifest.json", minimalManifest()]
  ])), /重複/);
  await assert.rejects(inspectYuActionMod3(storedZip([
    ["manifest.json", minimalManifest()],
    ["scripts/evil.js", "alert(1)"]
  ])), /危険なファイル/);
  await assert.rejects(inspectYuActionMod3(storedZip([
    ["manifest.json", minimalManifest({ exports: { generator: ["missing"] } })]
  ])), /存在しないgenerator/);
});

test("MOD 3 permits optional tile-atlas metadata without treating arbitrary asset JSON as executable content", async () => {
  const accepted = await inspectYuActionMod3(storedZip([
    ["manifest.json", minimalManifest()],
    ["assets/tiles/atlas.meta.json", { schemaVersion: 1, tiles: [] }]
  ]));
  assert.equal(accepted.key, "synthetic-pack@1.0.0");
  accepted.assetRegistry.dispose();
  accepted.archive.dispose();
  await assert.rejects(inspectYuActionMod3(storedZip([
    ["manifest.json", minimalManifest()],
    ["assets/arbitrary.json", { executable: false }]
  ])), /assets\/arbitrary\.json/);
});

test("large media packs require an explicit confirmation and capability gate", async () => {
  const file = storedZip([["manifest.json", minimalManifest({ mediaProfile: "large" })]]);
  await assert.rejects(inspectYuActionMod3(file), { code: MOD3_LARGE_MEDIA_CONFIRMATION_REQUIRED, message: /容量確認/ });
  await assert.rejects(inspectYuActionMod3(file, { allowLarge: true, deviceSupportsLargeImages: false }), /端末/);
  const accepted = await inspectYuActionMod3(file, { allowLarge: true, deviceSupportsLargeImages: true });
  assert.equal(accepted.mediaProfile, "large");
  accepted.archive.dispose();
});

test("extension resource syntax requires the matching declared feature", async () => {
  const indexedGenerator = {
    id: "indexed",
    space: { mode: "chunked", chunkSize: 32 },
    graph: {
      nodes: [{ id: "field", type: "value-noise", params: { scale: .08 } }],
      outputs: { biomeMap: { node: "field", encoding: "index" } }
    }
  };
  await assert.rejects(inspectYuActionMod3(storedZip([
    ["manifest.json", minimalManifest({ generators: [indexedGenerator] })]
  ])), /indexed-map-output-v1/);
  const accepted = await inspectYuActionMod3(storedZip([
    ["manifest.json", minimalManifest({
      minimumRuntime: "3.0.1",
      features: ["indexed-map-output-v1"],
      generators: [indexedGenerator]
    })]
  ]));
  assert.ok(accepted.resources.get("generator").has("synthetic-pack:indexed"));
  accepted.archive.dispose();
});

test("WorldGen 4.0 resources require explicit feature gates and minimumRuntime 4.0.0", async () => {
  const architecture = { id: "radial", kind: "radial", minimumArchetypes: 2, maximumArchetypes: 8, costClass: "constant" };
  await assert.rejects(inspectYuActionMod3(storedZip([
    ["manifest.json", minimalManifest({ worldArchitectures: [architecture] })]
  ])), /world-composition-v1/);
  await assert.rejects(inspectYuActionMod3(storedZip([
    ["manifest.json", minimalManifest({ minimumRuntime: "3.3.0", features: ["world-composition-v1"], worldArchitectures: [architecture] })]
  ])), /minimumRuntime 4\.0\.0/);
  const accepted = await inspectYuActionMod3(storedZip([
    ["manifest.json", minimalManifest({ minimumRuntime: "4.0.0", features: ["world-composition-v1"], worldArchitectures: [architecture] })]
  ]));
  assert.ok(accepted.resources.get("worldArchitecture").has("synthetic-pack:radial"));
  accepted.archive.dispose();

  const modifier = { id: "monsoon", kind: "monsoon", effectKernel: "hydrology-fill" };
  await assert.rejects(inspectYuActionMod3(storedZip([
    ["manifest.json", minimalManifest({ minimumRuntime: "4.0.0", features: ["terrain-modifiers-v1"], modifiers: [modifier] })]
  ])), /modifier-kernels-v1/);
});
