import test from "node:test";
import assert from "node:assert/strict";
import {
  Mod3ValidationError,
  assertSafeDeclarative,
  satisfiesSemver,
  validateManifest3,
  validateResource3
} from "../src/mods3/validation.js";
import { minimalManifest } from "./mod3-test-helpers.mjs";

test("MOD 3 manifest accepts the normative identity and inline resources", () => {
  const manifest = minimalManifest({
    generators: [{
      id: "quiet-cave",
      space: { mode: "fixed", width: 31, height: 31 },
      graph: {
        nodes: [{ id: "field", type: "value-noise", params: { scale: 0.1 } }],
        outputs: { floorMask: { node: "field", encoding: "normalized" } },
        collision: "host-derived"
      }
    }]
  });
  assert.equal(validateManifest3(manifest), manifest);
});

test("MOD 4.0 runtime keeps MOD API 3.0 and gates extensions explicitly", () => {
  const manifest = minimalManifest({
    minimumRuntime: "3.1.0",
    features: [
      "global-field-seeding-v1",
      "indexed-map-output-v1",
      "local-biome-scenes-v1",
      "filtered-decorations-v1",
      "candidate-landmarks-v1",
      "fixed-region-map-v1",
      "semantic-material-bindings-v1",
      "core-procedural-assets-v1",
      "worldgen-profiles-v1",
      "terrain-modifiers-v1"
    ]
  });
  assert.equal(validateManifest3(manifest), manifest);
  assert.throws(() => validateManifest3(minimalManifest({ minimumRuntime: "4.1.0" })), /runtime 4\.1\.0以上/);
  assert.throws(() => validateManifest3(minimalManifest({ features: ["future-feature-v9"] })), /未対応のMOD 3\.0機能/);
});

test("WorldGen 4 resources validate architecture, composition, effect kernels, and cross-realm slots", () => {
  assert.equal(validateResource3("modifier", { id: "monsoon", kind: "monsoon", effectKernel: "hydrology-fill" }).effectKernel, "hydrology-fill");
  assert.throws(() => validateResource3("modifier", { id: "unsafe", kind: "custom" }), /effectKernel/);
  assert.equal(validateResource3("generatorTemplate", {
    id: "delta-template", family: "delta", kind: "delta-family", bindingSlots: { floor: { 1: "floor", 2: "water" }, wall: { 1: "wall" } }
  }).kind, "delta-family");
  assert.equal(validateResource3("worldArchitecture", {
    id: "radial", kind: "radial", minimumArchetypes: 2, maximumArchetypes: 8, costClass: "constant"
  }).kind, "radial");
  const composition = {
    id: "twin-realms", architecture: "radial", regions: [
      { id: "left", biomes: [{ generator: "worldgen:forest", weight: 1 }] },
      { id: "right", biomes: [{ recipe: "recipes:desert", weight: 1 }] }
    ]
  };
  assert.equal(validateResource3("worldComposition", composition), composition);
  assert.throws(() => validateResource3("worldComposition", { ...composition, regions: [composition.regions[0]] }), /2件以上/);
  // WG4-WEIGHT-01: an explicit 0 disables a region or biome instead of failing.
  const disabled = {
    ...composition,
    regions: [
      { id: "left", weight: 0, biomes: [{ generator: "worldgen:forest", weight: 1 }] },
      { id: "right", weight: 2, biomes: [{ recipe: "recipes:desert", weight: 0 }, { generator: "worldgen:forest", weight: 1 }] }
    ]
  };
  assert.equal(validateResource3("worldComposition", disabled), disabled);
  assert.throws(() => validateResource3("worldComposition", {
    ...composition,
    regions: [
      { id: "left", weight: -1, biomes: [{ generator: "worldgen:forest" }] },
      composition.regions[1]
    ]
  }), /0以上/);
  assert.throws(() => validateResource3("worldComposition", {
    ...composition,
    regions: [
      { id: "left", biomes: [{ generator: "worldgen:forest", weight: "lots" }] },
      composition.regions[1]
    ]
  }), /数値/);
  // WG4-CONN-01: optional topology overrides are accepted when valid.
  assert.equal(validateResource3("worldArchitecture", {
    id: "custom-ring", kind: "ring", minimumArchetypes: 2, maximumArchetypes: 8, costClass: "constant", topology: { ew: "evenY", ns: "all" }
  }).topology.ew, "evenY");
  assert.throws(() => validateResource3("worldArchitecture", {
    id: "bad-topology", kind: "ring", minimumArchetypes: 2, maximumArchetypes: 8, costClass: "constant", topology: { ew: "everywhere" }
  }), /いずれか/);
  assert.throws(() => validateResource3("worldComposition", {
    ...composition,
    regions: [
      { id: "recursive", biomes: [{ worldComposition: "other-world", weight: 1 }] },
      composition.regions[1]
    ]
  }), /未対応フィールド/);
  assert.throws(() => validateResource3("catalogRecipe", {
    id: "bad-cross", tier: "curated", generator: "worldgen:forest", secondaryPalette: "fantasy:palette", secondarySlots: ["wall"]
  }), /primary palette/);
  assert.throws(() => validateResource3("catalogRecipe", {
    id: "bad-slots", tier: "curated", generator: "worldgen:forest", palette: "one", secondaryPalette: "two", secondarySlots: ["wall", "wall"]
  }), /重複/);
});

test("semantic federation uses the managed vocabulary and thematic share groups", () => {
  const palette = {
    id: "sylvan-palette",
    reuseScope: "thematic-shared",
    shareGroup: "sylvan-forest",
    semanticRoles: ["surface.floor", "obstacle.tree"],
    traits: ["forest", "sylvan"],
    usage: { generator: true, modifier: true, composer: true },
    realm: "sylvan",
    slots: { floor: [{ type: "materialSet", resource: "fantasy-sylvan:materials", member: "floor-01" }] }
  };
  assert.equal(validateResource3("palette", palette), palette);
  assert.throws(() => validateResource3("palette", { ...palette, shareGroup: undefined }), /shareGroup/);
  assert.throws(() => validateResource3("palette", { ...palette, semanticRoles: ["object.made-up"] }), /いずれか/);
  assert.throws(() => validateResource3("palette", { ...palette, reuseScope: "realm-local" }), /thematic-shared専用/);
});

test("Catalog Recipe has at most two modifiers and generator roles carry a semantic basis", () => {
  assert.equal(validateResource3("catalogRecipe", {
    id: "golden-city", tier: "curated", generator: "worldgen-biomes:canal-city",
    modifiers: ["worldgen-biomes:ancient", "worldgen-biomes:mossy"], kernel: "city-family"
  }).modifiers.length, 2);
  assert.throws(() => validateResource3("catalogRecipe", {
    id: "too-many", tier: "curated", generator: "base", modifiers: ["one", "two", "three"]
  }), /2以下|最大2件/);
  assert.equal(validateResource3("generator", {
    id: "city", kind: "city-family", role: "independent", roleBasis: "novel-kernel"
  }).roleBasis, "novel-kernel");
  assert.throws(() => validateResource3("generator", {
    id: "city", kind: "city-family", role: "preset", roleBasis: "novel-kernel"
  }), /意味分類/);
});

test("MOD 3 recursively rejects game rules, executable URLs, and unknown fields", () => {
  assert.throws(() => validateManifest3(minimalManifest({ enemyFamily: 2 })), Mod3ValidationError);
  assert.throws(() => assertSafeDeclarative({ scene: { onHit: "boom" } }), /禁止フィールド/);
  assert.throws(() => assertSafeDeclarative({ image: "https://example.com/a.png" }), /外部URL/);
  assert.throws(() => validateResource3("visualScene", { id: "scene", customShader: "x" }), /未対応フィールド/);
  assert.throws(() => validateResource3("particleEmitter", { id: "rain", space: "screen", rate: 2, maxAlive: 10, velocity: { x: [0, 1], arbitrary: [0, 1] } }), /未対応フィールド/);
  assert.throws(() => validateResource3("audioScene", { id: "sound", ambientLoops: [{ asset: "assets/audio/rain.ogg", nodeGraph: {} }] }), /未対応フィールド/);
  assert.throws(() => validateResource3("fixedMap", { id: "paint", kind: "fixed-image", space: { mode: "fixed", width: 8, height: 8 } }), /imageMap/);
  assert.throws(() => validateResource3("generator", { id: "unknown", kind: "arbitrary-code" }), /地形生成ノード/);
});

test("static decoration sprites may select a deterministic sheet frame", () => {
  assert.equal(validateResource3("decorationSet", {
    id: "framed-props",
    entries: [{ id: "second", sprite: { asset: "assets/props.png", frameWidth: 48, frameHeight: 48, frame: 1 }, renderLayer: "lower-decoration" }]
  }).entries[0].sprite.frame, 1);
});

test("MOD material sets validate explicit autotile key formats and reject unknown formats", () => {
  const tile = { page: "atlas-page", x: 0, y: 0, width: 48, height: 48 };
  const materialSet = {
    id: "terrain",
    floors: [
      { id: "canonical-floor", autotileKeyFormat: "blob47-index", autotile: { "2": tile } },
      { id: "raw-mask-floor", autotileKeyFormat: "raw-mask", autotile: { "4": tile } },
      { id: "legacy-floor", autotile: { "4": tile } }
    ],
    walls: [{ id: "wall" }]
  };
  assert.equal(validateResource3("materialSet", materialSet), materialSet);
  assert.throws(() => validateResource3("materialSet", {
    ...materialSet,
    floors: [{ ...materialSet.floors[0], autotileKeyFormat: "guess-from-keys" }]
  }), /raw-mask・blob47-index/);
});

test("ambient cycles stay visual and audio only within the 90-180 second contract", () => {
  const valid = validateResource3("generator", {
    id: "breathing-world", kind: "cave", space: { mode: "chunked", chunkSize: 32 },
    ambientCycle: { seconds: 135, volumeVariance: .08, particleRateVariance: .15, fogVariance: .05, ambientLightVariance: .08, affectsGameplay: false }
  });
  assert.equal(valid.ambientCycle.seconds, 135);
  assert.throws(() => validateResource3("generator", {
    id: "gameplay-cycle", kind: "cave", ambientCycle: { seconds: 120, affectsGameplay: true }
  }), /ゲームプレイ/);
  assert.throws(() => validateResource3("generator", {
    id: "fast-cycle", kind: "cave", ambientCycle: { seconds: 30, affectsGameplay: false }
  }), /90以上/);
});

test("MOD 3 generator graphs reject cycles by identity preconditions and unsafe node types", () => {
  assert.throws(() => validateResource3("generator", {
    id: "bad",
    space: { mode: "chunked", chunkSize: 24 },
    graph: { nodes: [], outputs: {}, collision: "host-derived" }
  }), /chunkSize/);
  assert.throws(() => validateResource3("generator", {
    id: "bad",
    graph: { nodes: [{ id: "code", type: "javascript", params: {} }], outputs: { floorMask: { node: "code", encoding: "normalized" } }, collision: "host-derived" }
  }), /安全生成ノード/);
  assert.throws(() => validateResource3("generator", {
    id: "cycle",
    graph: {
      nodes: [
        { id: "left", type: "add", inputs: { a: { ref: "right" }, b: { literal: 1 } } },
        { id: "right", type: "add", inputs: { a: { ref: "left" }, b: { literal: 1 } } }
      ],
      outputs: { floorMask: { node: "left", encoding: "normalized" } },
      collision: "host-derived"
    }
  }), /循環/);
});

test("SemVer matching supports exact, caret, tilde, and comparator ranges", () => {
  assert.equal(satisfiesSemver("1.4.2", "^1.0"), true);
  assert.equal(satisfiesSemver("2.0.0", "^1.0"), false);
  assert.equal(satisfiesSemver("1.4.2", "~1.4"), true);
  assert.equal(satisfiesSemver("1.5.0", "~1.4"), false);
  assert.equal(satisfiesSemver("1.4.2", ">=1.2.0 <2.0.0"), true);
  assert.equal(satisfiesSemver("1.4.2", "1.4.2"), true);
});
