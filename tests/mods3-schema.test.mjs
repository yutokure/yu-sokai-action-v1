import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { GENERATION_NODE_TYPES, RESOURCE_TYPES, WORLDGEN45_ALGORITHM_KINDS } from "../src/mods3/constants.js";
import { SEMANTIC_VOCABULARY } from "../src/mods3/semantic-vocabulary.js";

const root = new URL("../schemas/mod3/", import.meta.url);

async function schema(name) {
  return JSON.parse(await readFile(new URL(name, root), "utf8"));
}

test("all MOD 3 schemas are valid JSON Schema 2020-12 documents", async () => {
  for (const name of ["manifest.schema.json", "resources.schema.json", "generation-graph.schema.json", "semantic-vocabulary.json"]) {
    const document = await schema(name);
    assert.equal(document.$schema, "https://json-schema.org/draft/2020-12/schema", name);
    assert.ok(document.$id, name);
  }
});

test("schema resource and node enums stay synchronized with runtime registries", async () => {
  const resources = await schema("resources.schema.json");
  const graph = await schema("generation-graph.schema.json");
  const schemaResources = RESOURCE_TYPES.filter(type => resources.$defs[type]);
  assert.deepEqual(schemaResources.sort(), [...RESOURCE_TYPES].sort());
  assert.deepEqual([...graph.$defs.nodeType.enum].sort(), [...GENERATION_NODE_TYPES].sort());
});

test("generation graph schema publishes the canonical reference, output, and collision contracts", async () => {
  const graph = await schema("generation-graph.schema.json");
  assert.deepEqual(graph.required, ["nodes", "outputs", "collision"]);
  assert.deepEqual(graph.$defs.inputReference.oneOf.map(branch => branch.required), [["ref"], ["literal"]]);
  assert.equal(graph.$defs.node.properties.inputs.additionalProperties.$ref, "#/$defs/inputReference");
  assert.equal(graph.$defs.outputReference.$ref, "#/$defs/outputObject");
  assert.equal(graph.$defs.indexOutputReference.$ref, "#/$defs/indexOutputObject");
  assert.deepEqual(graph.$defs.collisionOwner.enum, ["explicit", "host-derived"]);
  assert.equal(graph.allOf.length, 2, "collision ownership cross-field rules");
  assert.deepEqual(graph.allOf[0].then.properties.outputs.required, ["objectCollisionMask"]);
  assert.deepEqual(graph.allOf[1].then.properties.outputs.not.required, ["objectCollisionMask"]);
  assert.ok(!graph.$defs.outputReference.oneOf, "bare output slugs must not be a schema alternative");
  assert.ok(!graph.properties.outputs.properties.biomeMap.$ref.endsWith("boundIndexOutputReference"));
  for (const channel of ["floorMaterialMap", "wallMaterialMap", "objectMap", "decorationMap"]) {
    assert.equal(graph.properties.outputs.properties[channel].$ref, "#/$defs/boundIndexOutputReference", channel);
  }
});

test("manifest schema exposes both inline collections and explicit content paths", async () => {
  const manifest = await schema("manifest.schema.json");
  for (const collection of ["generators", "modifiers", "biomes", "materialSets", "imageAtlases", "visualScenes", "decorationSets", "surfaceTreatmentSets", "animations", "particleEmitters", "audioScenes", "fixedMaps", "realmProfiles", "palettes", "assetCollections", "generatorTemplates", "catalogRecipes", "objectSets", "audioAssets", "worldArchitectures", "worldCompositions", "algorithmKernels", "algorithmPipelines", "macroLandmasses", "environmentalFields", "macroFeatureNetworks", "biomeArchitectures", "ecotoneProfiles", "worldGeographies"]) {
    assert.ok(manifest.properties[collection], collection);
    assert.ok(manifest.properties.content.properties[collection], `content.${collection}`);
  }
  assert.equal(manifest.additionalProperties, false);
});

test("WorldGen 4.5 schema publishes all feature gates, resource definitions, and safe paths", async () => {
  const manifest = await schema("manifest.schema.json");
  const resources = await schema("resources.schema.json");
  for (const feature of ["algorithm-kernels-v1", "algorithm-pipelines-v1", "macro-landmass-v1", "environmental-fields-v1", "macro-feature-network-v1", "biome-architecture-v1", "ecotone-v1", "world-geography-v1", "fixed-geography-v1"]) {
    assert.ok(manifest.properties.features.items.enum.includes(feature), feature);
  }
  for (const type of ["algorithmKernel", "algorithmPipeline", "macroLandmass", "environmentalField", "macroFeatureNetwork", "biomeArchitecture", "ecotoneProfile", "worldGeography"]) {
    assert.ok(resources.$defs[type], type);
    assert.match(manifest.$defs.contentPath.pattern, new RegExp(type === "worldGeography" ? "worlds" : type === "macroLandmass" || type === "environmentalField" || type === "macroFeatureNetwork" || type === "biomeArchitecture" || type === "ecotoneProfile" ? "geography" : "algorithms"));
  }
  assert.deepEqual(resources.$defs.algorithmKernel.allOf[1].properties.kind.enum, [...WORLDGEN45_ALGORITHM_KINDS]);
});

test("World Architecture params are a closed JSON Schema contract", async () => {
  const resources = await schema("resources.schema.json");
  const architecture = resources.$defs.worldArchitecture;
  const params = resources.$defs.worldArchitectureParams;
  assert.equal(architecture.allOf[1].properties.params.$ref, "#/$defs/worldArchitectureParams");
  assert.equal(params.additionalProperties, false);
  assert.deepEqual(Object.keys(params.properties).sort(), ["regionOrder", "scale"]);
  assert.equal(params.properties.sacle, undefined, "a typo must not be an accepted schema key");
  const weightedGuard = architecture.allOf.find(branch => branch.if?.properties?.kind?.enum?.includes("continental"));
  assert.deepEqual(weightedGuard.then.properties.params.not.required, ["regionOrder"]);
});

test("published semantic vocabulary stays synchronized with runtime", async () => {
  const published = await schema("semantic-vocabulary.json");
  assert.deepEqual({
    version: published.version,
    roles: published.roles,
    traits: published.traits,
    usage: published.usage,
    reuseScopes: published.reuseScopes,
    shareGroups: published.shareGroups,
    paletteSlots: published.paletteSlots
  }, SEMANTIC_VOCABULARY);
});
