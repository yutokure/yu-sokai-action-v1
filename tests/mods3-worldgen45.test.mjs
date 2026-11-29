import test from "node:test";
import assert from "node:assert/strict";
import { inspectYuActionMod3 } from "../src/mods3/package-loader.js";
import { resolveMod3Set } from "../src/mods3/dependency-resolver.js";
import { Mod3Runtime } from "../src/mods3/runtime.js";
import {
  RESOURCE_TYPES,
  WORLDGEN45_ALGORITHM_KINDS,
  WORLDGEN45_FEATURES,
  WORLDGEN45_RESOURCE_TYPES
} from "../src/mods3/constants.js";
import { validateManifest3, validateResource3 } from "../src/mods3/validation.js";
import { createAlgorithmKernelRegistry } from "../src/worldgen45/algorithm-kernel-registry.js";
import { createTypedValue } from "../src/worldgen45/types.js";
import { minimalManifest, storedZip } from "./mod3-test-helpers.mjs";

const FULL_FEATURES = Object.freeze([...WORLDGEN45_FEATURES, "world-composition-v1"]);
const BOUNDS = Object.freeze({ x: -64, y: -64, width: 128, height: 128 });
const CONTENT_BY_TYPE = Object.freeze({
  algorithmKernel: ["algorithmKernels", "algorithms/kernels/bsp.json"],
  algorithmPipeline: ["algorithmPipelines", "algorithms/pipelines/layout.json"],
  macroLandmass: ["macroLandmasses", "geography/landmasses/continental.json"],
  environmentalField: ["environmentalFields", "geography/fields/elevation.json"],
  macroFeatureNetwork: ["macroFeatureNetworks", "geography/features/rivers.json"],
  biomeArchitecture: ["biomeArchitectures", "geography/biomes/climate.json"],
  ecotoneProfile: ["ecotoneProfiles", "geography/ecotones/temperate-wet.json"],
  worldGeography: ["worldGeographies", "worlds/geographies/test.json"]
});

function worldgen45Definitions({ pipelineKernel = "bsp-kernel", typedNodeInputs = false, typedPipelineOutput = false, kernelOutputType = "region-set", pipelineOutputType = kernelOutputType, kernelPlayable = true } = {}) {
  const pipelineNode = { id: "bsp", kernel: pipelineKernel };
  if (typedNodeInputs) pipelineNode.inputs = {
    bounds: { type: "region-bounds", value: BOUNDS }
  };
  return {
    algorithmKernel: {
      id: "bsp-kernel",
      kind: "bsp",
      inputs: { bounds: "region-bounds" },
      outputs: { regions: kernelOutputType },
      raw: true,
      playable: kernelPlayable,
      costClass: "medium",
      budget: { iterations: 1 }
    },
    algorithmPipeline: {
      id: "layout-pipeline",
      inputs: { bounds: "region-bounds" },
      outputs: { regions: typedPipelineOutput
        ? { node: "bsp", port: "regions", type: pipelineOutputType }
        : { node: "bsp", port: "regions" } },
      nodes: [pipelineNode],
      edges: []
    },
    macroLandmass: {
      id: "continental",
      kind: "continental",
      bounds: BOUNDS,
      seedPolicy: "world-definition"
    },
    environmentalField: {
      id: "elevation",
      kind: "elevation",
      bounds: BOUNDS,
      sampler: {
        kind: "global-coordinate",
        inputs: [{ type: "macroLandmass", resource: "continental" }]
      },
      scale: 0.01
    },
    macroFeatureNetwork: {
      id: "river-network",
      stage: "primary",
      kind: "river",
      sources: [
        { type: "macroLandmass", resource: "continental" },
        { type: "environmentalField", resource: "elevation" }
      ],
      algorithm: { type: "algorithmKernel", resource: pipelineKernel },
      constraints: { maxFeatures: 8, landWater: "land-only" },
      protectedConnectors: []
    },
    biomeArchitecture: {
      id: "climate",
      strategy: "climate-grid",
      fields: [{ type: "environmentalField", resource: "elevation" }],
      archetypes: [
        {
          id: "temperate",
          biome: "temperate",
          predicates: [{
            field: { type: "environmentalField", resource: "elevation" },
            operator: "between",
            value: { min: -10, max: 10 }
          }],
          pipeline: { type: "algorithmPipeline", resource: "layout-pipeline" }
        },
        { id: "wet", biome: "wet" }
      ]
    },
    ecotoneProfile: {
      id: "temperate-wet",
      biomes: ["temperate", "wet"],
      width: 2,
      curve: "smooth",
      density: { min: 0.1, max: 0.4, curve: "linear" },
      boundaryNoise: { kind: "value-noise", scale: 0.1, amplitude: 0.2, seedPolicy: "world" }
    },
    worldGeography: {
      id: "test-geography",
      landmass: "continental",
      fields: [{ type: "environmentalField", resource: "elevation" }],
      architecture: "radial",
      biomeArchitecture: "climate",
      networks: ["river-network"],
      ecotones: ["temperate-wet"],
      backend: { mode: "fixed" }
    }
  };
}

function makeWorldgen45Pack({
  id = "world45-pack",
  features = FULL_FEATURES,
  resourceTypes = WORLDGEN45_RESOURCE_TYPES,
  includeLegacy = true,
  imports = [],
  exports = null,
  pipelineKernel = "bsp-kernel",
  typedNodeInputs = false,
  typedPipelineOutput = false,
  kernelOutputType = "region-set",
  pipelineOutputType = kernelOutputType,
  kernelPlayable = true
} = {}) {
  const definitions = worldgen45Definitions({ pipelineKernel, typedNodeInputs, typedPipelineOutput, kernelOutputType, pipelineOutputType, kernelPlayable });
  const selectedTypes = new Set(resourceTypes);
  const content = {};
  const entries = [["manifest.json", null]];
  const selectedExports = exports || Object.fromEntries([...selectedTypes].map(type => [type, [definitions[type].id]]));
  const manifest = minimalManifest({
    id,
    name: `${id} WorldGen 4.5`,
    minimumRuntime: "4.5.0",
    features: [...features],
    imports,
    exports: selectedExports,
    ...(includeLegacy ? {
      generators: [{ id: "base", kind: "cave", class: "classic", space: { mode: "fixed", width: 31, height: 31 } }],
      biomes: [{ id: "temperate", generator: "base" }, { id: "wet", generator: "base" }],
      worldArchitectures: [{ id: "radial", kind: "radial", minimumArchetypes: 2, maximumArchetypes: 2, costClass: "constant" }]
    } : {})
  });
  for (const type of selectedTypes) {
    const [collection, path] = CONTENT_BY_TYPE[type];
    content[collection] = path;
    entries.push([path, definitions[type]]);
  }
  manifest.content = content;
  entries[0][1] = manifest;
  return { manifest, definitions, entries };
}

async function inspectFixture(options = {}) {
  const fixture = makeWorldgen45Pack(options);
  return { fixture, pack: await inspectYuActionMod3(storedZip(fixture.entries, `${fixture.manifest.id}.yuactionmod`)) };
}

function disposePack(pack) {
  pack?.assetRegistry?.dispose();
  pack?.archive?.dispose();
}

function hostBspDefinition(id = "host-bsp", { playable = true, budget = { iterations: 1 }, params, maxMemoryBytes, maxOutputCells } = {}) {
  return {
    id,
    kind: "bsp",
    inputs: { bounds: "region-bounds" },
    outputs: { regions: "region-set" },
    raw: true,
    playable,
    costClass: "medium",
    budget,
    ...(params === undefined ? {} : { params }),
    ...(maxMemoryBytes === undefined ? {} : { maxMemoryBytes }),
    ...(maxOutputCells === undefined ? {} : { maxOutputCells })
  };
}

function hostBspImplementation(label) {
  return ({ inputs }) => ({
    regions: createTypedValue("region-set", {
      items: [{ id: label, bounds: inputs.bounds.value }],
      count: 1
    })
  });
}

test("WorldGen 4.5 contract validates all eight resources and keeps the 4.5 feature/runtime gate explicit", () => {
  const fixture = makeWorldgen45Pack();
  validateManifest3(fixture.manifest);
  for (const type of WORLDGEN45_RESOURCE_TYPES) assert.equal(validateResource3(type, fixture.definitions[type]).id, fixture.definitions[type].id);
  assert.deepEqual([...WORLDGEN45_RESOURCE_TYPES], [
    "algorithmKernel", "algorithmPipeline", "macroLandmass", "environmentalField",
    "macroFeatureNetwork", "biomeArchitecture", "ecotoneProfile", "worldGeography"
  ]);
  assert.equal(WORLDGEN45_ALGORITHM_KINDS.length, 80);
  assert.ok(WORLDGEN45_FEATURES.every(feature => fixture.manifest.features.includes(feature)));
  assert.ok(RESOURCE_TYPES.includes("worldGeography"));
  assert.throws(() => validateManifest3({ ...fixture.manifest, minimumRuntime: "4.0.0" }), /4\.5\.0/);
  assert.throws(() => validateResource3("algorithmKernel", { ...fixture.definitions.algorithmKernel, raw: false }), /Raw/);
  assert.throws(() => validateResource3("algorithmKernel", { ...fixture.definitions.algorithmKernel, kind: "unregistered-kind" }), /いずれか/);
  assert.throws(() => validateResource3("worldGeography", { ...fixture.definitions.worldGeography, backend: { mode: "fixed", chunkSize: 32 } }), /chunkSize/);
  assert.throws(() => validateResource3("ecotoneProfile", { ...fixture.definitions.ecotoneProfile, gameplayEffect: "damage" }), /未対応フィールド/);
});

test("WorldGen 4.5 loader enforces per-resource feature gates, safe layout, frozen definitions, and definition hashes", async () => {
  const { fixture, pack } = await inspectFixture();
  const originalFieldHash = pack.resourceDefinitionHashes.environmentalField.elevation;
  try {
    for (const type of WORLDGEN45_RESOURCE_TYPES) {
      const id = fixture.definitions[type].id;
      const qualified = `${fixture.manifest.id}:${id}`;
      const resource = pack.resources.get(type).get(qualified);
      assert.ok(resource, `${type}:${id}`);
      assert.equal(pack.resourceSummary[type][0], qualified);
      assert.equal(Object.isFrozen(resource), true);
      assert.equal(resource.definitionHash, pack.resourceDefinitionHashes[type][id]);
      assert.equal(pack.canonicalResourceDefinitions[type][0].id, id);
      assert.equal("packId" in pack.canonicalResourceDefinitions[type][0], false);
    }
    assert.match(pack.canonicalDefinition, /worldgen45Resources/);
  } finally {
    disposePack(pack);
  }

  const changedFixture = makeWorldgen45Pack();
  changedFixture.definitions.environmentalField.scale = 0.02;
  const changedPack = await inspectYuActionMod3(storedZip(changedFixture.entries, "world45-changed.yuactionmod"));
  try {
    assert.notEqual(changedPack.resourceDefinitionHashes.environmentalField.elevation, originalFieldHash);
  } finally {
    disposePack(changedPack);
  }

  const missingKernelGate = [...WORLDGEN45_FEATURES].filter(feature => feature !== "algorithm-kernels-v1");
  await assert.rejects(inspectFixture({ features: [...missingKernelGate, "world-composition-v1"] }), /algorithm-kernels-v1/);
});

test("WorldGen 4.5 federation resolves typed references through import/export allow-lists", async () => {
  const providerResult = await inspectFixture({ id: "kernel-provider", resourceTypes: ["algorithmKernel"], includeLegacy: false, features: ["algorithm-kernels-v1"] });
  const consumerResult = await inspectFixture({
    id: "pipeline-consumer",
    resourceTypes: ["algorithmPipeline"],
    includeLegacy: false,
    features: ["algorithm-pipelines-v1"],
    pipelineKernel: "kernel-provider:bsp-kernel",
    imports: [{ pack: "kernel-provider", version: "1.0.0", required: true, allow: ["algorithmKernel:bsp-kernel"] }]
  });
  try {
    const resolved = await resolveMod3Set([consumerResult.pack, providerResult.pack], 17);
    assert.deepEqual(resolved.order.map(pack => pack.id), ["kernel-provider", "pipeline-consumer"]);
    assert.deepEqual(resolved.worldgen45.resources.algorithmKernel, ["kernel-provider:bsp-kernel"]);
    assert.deepEqual(resolved.worldgen45.resources.algorithmPipeline, ["pipeline-consumer:layout-pipeline"]);
    assert.ok(resolved.worldgen45.definitions.some(definition => definition.id === "bsp-kernel" && definition.type === "algorithmKernel"));
    assert.equal(Object.isFrozen(resolved.worldgen45), true);
    const reordered = await resolveMod3Set([providerResult.pack, consumerResult.pack], 17);
    assert.equal(resolved.modSetHash, reordered.modSetHash);

    const invalidConsumer = await inspectFixture({
      id: "invalid-consumer",
      resourceTypes: ["algorithmPipeline"],
      includeLegacy: false,
      features: ["algorithm-pipelines-v1"],
      pipelineKernel: "kernel-provider:bsp-kernel",
      imports: [{ pack: "kernel-provider", version: "1.0.0", required: true, allow: [] }]
    });
    try {
      await assert.rejects(resolveMod3Set([invalidConsumer.pack, providerResult.pack], 17), /allow-list/);
    } finally {
      disposePack(invalidConsumer.pack);
    }
  } finally {
    disposePack(consumerResult.pack);
    disposePack(providerResult.pack);
  }
});

test("WorldGen 4.5 runtime materializes all resource wrappers without executing algorithm payloads", async () => {
  const { pack } = await inspectFixture();
  try {
    const resolved = await resolveMod3Set([pack], 991);
    const runtime = new Mod3Runtime();
    runtime.load(resolved);
    const materialized = new Map([
      ["algorithmKernel", runtime.materializeAlgorithmKernel("world45-pack:bsp-kernel")],
      ["algorithmPipeline", runtime.materializeAlgorithmPipeline("world45-pack:layout-pipeline")],
      ["macroLandmass", runtime.materializeMacroLandmass("world45-pack:continental")],
      ["environmentalField", runtime.materializeEnvironmentalField("world45-pack:elevation")],
      ["macroFeatureNetwork", runtime.materializeMacroFeatureNetwork("world45-pack:river-network")],
      ["biomeArchitecture", runtime.materializeBiomeArchitecture("world45-pack:climate")],
      ["ecotoneProfile", runtime.materializeEcotoneProfile("world45-pack:temperate-wet")],
      ["worldGeography", runtime.materializeWorldGeography("world45-pack:test-geography")]
    ]);
    assert.deepEqual([...materialized.keys()], [...WORLDGEN45_RESOURCE_TYPES]);
    for (const [type, definition] of materialized) {
      assert.equal(Object.isFrozen(definition), true, type);
      assert.equal(typeof definition.canonicalDefinition, "string", type);
    }
    assert.equal(materialized.get("algorithmPipeline").nodes[0].kernel, "world45-pack:bsp-kernel");
    assert.equal(materialized.get("macroFeatureNetwork").sources[1].resource, "world45-pack:elevation");
    assert.equal(materialized.get("biomeArchitecture").archetypes[0].pipeline.resource, "world45-pack:layout-pipeline");
    assert.equal(materialized.get("worldGeography").backend.mode, "fixed");
    assert.equal(runtime.gameplayGenerationCatalog().some(entry => entry.id === "world45-pack:test-geography"), false);
    assert.throws(() => runtime.materializeWorldGeography("world45-pack:missing"), /resourceがありません/);
  } finally {
    disposePack(pack);
  }
});

test("WorldGen 4.5 Gate B to Gate C integration resolves qualified kernel IDs through the full yuactionmod path", async () => {
  const providerResult = await inspectFixture({
    id: "kernel-provider",
    resourceTypes: ["algorithmKernel"],
    includeLegacy: false,
    features: ["algorithm-kernels-v1"]
  });
  const consumerResult = await inspectFixture({
    id: "pipeline-consumer",
    resourceTypes: ["algorithmPipeline"],
    includeLegacy: false,
    features: ["algorithm-pipelines-v1"],
    typedNodeInputs: true,
    typedPipelineOutput: true,
    pipelineKernel: "kernel-provider:bsp-kernel",
    imports: [{ pack: "kernel-provider", version: "1.0.0", required: true, allow: ["algorithmKernel:bsp-kernel"] }]
  });
  try {
    const resolved = await resolveMod3Set([consumerResult.pack, providerResult.pack], 123);
    const fallbackRegistry = createAlgorithmKernelRegistry();
    fallbackRegistry.register(hostBspDefinition(), hostBspImplementation("kind-fallback"));
    const fallbackRuntime = new Mod3Runtime({ algorithmKernelRegistry: fallbackRegistry });
    fallbackRuntime.load(resolved);
    const materialized = fallbackRuntime.materializeAlgorithmPipeline("pipeline-consumer:layout-pipeline");
    assert.deepEqual(materialized.nodes[0].inputs.bounds, { type: "region-bounds", value: BOUNDS });
    const fallbackResult = fallbackRuntime.executeWorldgen45Pipeline("pipeline-consumer:layout-pipeline", { bounds: BOUNDS });
    assert.equal(fallbackResult.outputs.regions.type, "region-set");
    assert.equal(fallbackResult.outputs.regions.value.items[0].id, "kind-fallback");

    const exactRegistry = createAlgorithmKernelRegistry();
    exactRegistry.register(hostBspDefinition(), hostBspImplementation("kind-fallback"));
    exactRegistry.register(hostBspDefinition("kernel-provider:bsp-kernel"), hostBspImplementation("exact-resource"));
    const exactRuntime = new Mod3Runtime({ algorithmKernelRegistry: exactRegistry });
    exactRuntime.load(resolved);
    const exactResult = exactRuntime.executeWorldgen45Pipeline("pipeline-consumer:layout-pipeline", { bounds: BOUNDS });
    assert.equal(exactResult.outputs.regions.value.items[0].id, "exact-resource");

    const defaultRuntime = new Mod3Runtime();
    defaultRuntime.load(resolved);
    assert.throws(() => defaultRuntime.executeWorldgen45Pipeline("pipeline-consumer:layout-pipeline", { bounds: BOUNDS }), /registry/);
  } finally {
    disposePack(consumerResult.pack);
    disposePack(providerResult.pack);
  }
});

test("WorldGen 4.5 full package path preserves Raw-only kernels in Playable mode", async () => {
  const rawOnlyResult = await inspectFixture({
    id: "raw-only-pack",
    resourceTypes: ["algorithmKernel", "algorithmPipeline"],
    includeLegacy: false,
    features: ["algorithm-kernels-v1", "algorithm-pipelines-v1"],
    typedNodeInputs: true,
    typedPipelineOutput: true,
    kernelPlayable: false
  });
  try {
    const resolved = await resolveMod3Set([rawOnlyResult.pack], 456);
    const registry = createAlgorithmKernelRegistry();
    registry.register(hostBspDefinition("host-bsp", { playable: false }), hostBspImplementation("raw-only"));
    const runtime = new Mod3Runtime({ algorithmKernelRegistry: registry });
    runtime.load(resolved);
    assert.throws(() => runtime.executeWorldgen45Pipeline("raw-only-pack:layout-pipeline", {
      bounds: BOUNDS,
      mode: "playable"
    }), /Playable/);
  } finally {
    disposePack(rawOnlyResult.pack);
  }
});

test("WorldGen 4.5 rejects MOD/kernel ABI and public pipeline output mismatches before host execution", async () => {
  const mismatchResult = await inspectFixture({
    id: "contract-mismatch",
    resourceTypes: ["algorithmKernel", "algorithmPipeline"],
    includeLegacy: false,
    features: ["algorithm-kernels-v1", "algorithm-pipelines-v1"],
    typedNodeInputs: true,
    typedPipelineOutput: true,
    kernelOutputType: "scalar-field"
  });
  const outputMismatchResult = await inspectFixture({
    id: "output-mismatch",
    resourceTypes: ["algorithmKernel", "algorithmPipeline"],
    includeLegacy: false,
    features: ["algorithm-kernels-v1", "algorithm-pipelines-v1"],
    typedNodeInputs: true,
    typedPipelineOutput: true,
    pipelineOutputType: "scalar-field"
  });
  try {
    const registry = createAlgorithmKernelRegistry();
    let executed = false;
    registry.register(hostBspDefinition(), invocation => {
      executed = true;
      return hostBspImplementation("unexpected")(invocation);
    });

    const mismatchResolved = await resolveMod3Set([mismatchResult.pack], 3);
    const mismatchRuntime = new Mod3Runtime({ algorithmKernelRegistry: registry });
    mismatchRuntime.load(mismatchResolved);
    assert.throws(() => mismatchRuntime.executeWorldgen45Pipeline("contract-mismatch:layout-pipeline", { bounds: BOUNDS }), /contract/);
    assert.equal(executed, false);

    const outputResolved = await resolveMod3Set([outputMismatchResult.pack], 3);
    const outputRuntime = new Mod3Runtime({ algorithmKernelRegistry: registry });
    outputRuntime.load(outputResolved);
    assert.throws(() => outputRuntime.executeWorldgen45Pipeline("output-mismatch:layout-pipeline", { bounds: BOUNDS }), /型変換|暗黙/);
  } finally {
    disposePack(mismatchResult.pack);
    disposePack(outputMismatchResult.pack);
  }
});

test("WorldGen 4.5 package validation requires typed literal node inputs", async () => {
  const fixture = makeWorldgen45Pack({
    id: "invalid-typed-input",
    resourceTypes: ["algorithmKernel", "algorithmPipeline"],
    includeLegacy: false,
    features: ["algorithm-kernels-v1", "algorithm-pipelines-v1"]
  });
  fixture.definitions.algorithmPipeline.nodes[0].inputs = { bounds: { x: 0, y: 0, width: 4, height: 4 } };
  await assert.rejects(inspectYuActionMod3(storedZip(fixture.entries, "invalid-typed-input.yuactionmod")), /typed value/);
});
