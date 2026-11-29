export const MOD3_API = "3.0";
export const MOD3_KIND = "map-visual";
export const GENERATOR_KERNEL_VERSION = "3.1.0";
export const MOD3_RUNTIME_VERSION = "4.0.0";
export const EXTENDED_GENERATOR_KERNEL_VERSION = "3.1.0";
export const PROFILED_GENERATOR_KERNEL_VERSION = "3.2.0";
export const FEDERATED_GENERATOR_KERNEL_VERSION = "3.3.0";
export const COMPOSED_GENERATOR_KERNEL_VERSION = "4.0.0";
export const WORLDGEN45_RUNTIME_VERSION = "4.5.0";

export const WORLDGEN45_FEATURES = Object.freeze([
  "algorithm-kernels-v1",
  "algorithm-pipelines-v1",
  "macro-landmass-v1",
  "environmental-fields-v1",
  "macro-feature-network-v1",
  "biome-architecture-v1",
  "ecotone-v1",
  "world-geography-v1",
  "fixed-geography-v1"
]);

// Successors are supported capabilities, never blanket declarations added to
// old packages by builders that consume WORLDGEN45_FEATURES.
export const WORLDGEN45_OPT_IN_FEATURES = Object.freeze(['pipeline-runtime-envelope-v1', 'mme-noise-v2', 'mme-coast-material-v2', 'wfc-overlapping-strict-v1', 'poisson-disk-numeric-v2']);

export const WORLDGEN45_RESOURCE_TYPES = Object.freeze([
  "algorithmKernel",
  "algorithmPipeline",
  "macroLandmass",
  "environmentalField",
  "macroFeatureNetwork",
  "biomeArchitecture",
  "ecotoneProfile",
  "worldGeography"
]);

// Gate J starts with one host-owned deterministic boundary-noise algorithm.
// Keep this catalog separate from the broad WorldGen algorithm catalog so a
// declarative profile cannot select an arbitrary kernel at execution time.
export const ECOTONE_BOUNDARY_NOISE_KINDS = Object.freeze([
  "value-noise"
]);

export const MACRO_LANDMASS_KINDS = Object.freeze([
  "continental",
  "multi-continent",
  "archipelago",
  "island-chain",
  "supercontinent",
  "fractured-continent",
  "inland-sea",
  "peninsula-world",
  "rifted-world",
  "basin-world",
  "crater-landmass",
  "noise-islands"
]);

export const MACRO_LANDMASS_SEED_POLICIES = Object.freeze([
  "world",
  "world-definition",
  "definition"
]);

export const ENVIRONMENTAL_FIELD_KINDS = Object.freeze([
  "elevation",
  "temperature",
  "moisture",
  "rainfall",
  "continentality",
  "roughness",
  "geology",
  "fertility",
  "water-table",
  "disturbance"
]);

// Gate I is deliberately a separate catalog from WORLDGEN45_ALGORITHM_KINDS.
// These are host-owned Biome Architecture selectors, not declarative kernel
// names and not aliases for the research algorithm catalog.
export const BIOME_ARCHITECTURE_STRATEGIES = Object.freeze([
  "climate-grid",
  "altitude-bands",
  "moisture-gradient",
  "watershed-mosaic",
  "voronoi-ecology",
  "patch-mosaic",
  "nested-biomes",
  "coast-gradient",
  "river-corridor",
  "ridge-valley",
  "island-zonation",
  "disturbance-mosaic",
  "radial-ecology",
  "linear-succession",
  "settlement-gradient",
  "hybrid-field"
]);

export const BIOME_ARCHITECTURE_STRATEGY_CATALOG = BIOME_ARCHITECTURE_STRATEGIES;

// Gate K1 owns these natural-geography outputs.  Keep this catalog separate
// from the later Biome Architecture and K2 feature catalogs so a declarative
// MOD cannot smuggle a downstream dependency into the primary host layer.
export const PRIMARY_NATURAL_FEATURE_KINDS = Object.freeze([
  "river",
  "watershed",
  "ridge",
  "valley",
  "coast"
]);

export const PRIMARY_NATURAL_DERIVED_FIELDS = Object.freeze([
  "flowDirection",
  "flowAccumulation",
  "distanceToRiver",
  "distanceToRidge",
  "distanceToValley",
  "distanceToCoast"
]);

export const PRIMARY_NATURAL_ALLOWED_SOURCE_TYPES = Object.freeze([
  "macroLandmass",
  "environmentalField",
  "worldArchitecture"
]);

export const PRIMARY_NATURAL_DEPENDENCY_CONTRACT = Object.freeze({
  stage: "primary",
  requiredSources: Object.freeze([
    Object.freeze({ type: "macroLandmass" }),
    Object.freeze({ type: "environmentalField", kind: "elevation" })
  ]),
  optionalSources: Object.freeze([
    Object.freeze({ type: "environmentalField", kind: "roughness" }),
    Object.freeze({ type: "worldArchitecture" })
  ]),
  forbiddenDownstreamSources: Object.freeze(["biome", "settlementIntent", "road", "route", "infrastructure"])
});

export const PRIMARY_NATURAL_CONSTRAINT_KEYS = Object.freeze([
  "maxFeatures",
  "maxMemoryBytes",
  "maxOutputCells",
  "maxWork",
  "maxRiverSources",
  "maxPathLength",
  "riverSourceThreshold",
  "minRiverLength",
  "ridgeThreshold",
  "valleyConcavityThreshold",
  "landWater",
  "regionBoundary"
]);

// Gate K2 is deliberately kept out of the K1 primary catalog.  These are the
// only secondary feature kinds exposed by the host-owned compiler; a MOD can
// describe the inputs and bounded policy, but it cannot provide the network
// algorithm implementation.
export const SECONDARY_FEATURE_KINDS = Object.freeze([
  "road",
  "route",
  "settlement-connection",
  "infrastructure"
]);

export const SECONDARY_ALLOWED_SOURCE_TYPES = Object.freeze([
  "biomeArchitecture",
  "ecotoneProfile",
  "macroFeatureNetwork"
]);

export const SECONDARY_SOURCE_CARDINALITY = Object.freeze({
  biomeArchitecture: Object.freeze({ min: 1, max: 1, required: true }),
  ecotoneProfile: Object.freeze({ min: 0, max: 1, required: false }),
  macroFeatureNetwork: Object.freeze({ min: 0, max: 1, required: false, stage: "primary" })
});

export const SECONDARY_DEPENDENCY_CONTRACT = Object.freeze({
  stage: "secondary",
  requiredSources: Object.freeze([
    Object.freeze({ type: "biomeArchitecture" })
  ]),
  optionalSources: Object.freeze([
    Object.freeze({ type: "ecotoneProfile" }),
    Object.freeze({ type: "macroFeatureNetwork", stage: "primary" })
  ]),
  sourceCardinality: SECONDARY_SOURCE_CARDINALITY,
  requiredRuntimeInputs: Object.freeze(["settlementIntent", "biomeArchitecture"]),
  optionalRuntimeInputs: Object.freeze(["ecotone", "k1"]),
  forbiddenDownstreamSources: Object.freeze([
    "worldArchitecture",
    "environmentalField",
    "settlementGraph",
    "road",
    "route",
    "infrastructure",
    "gameplay"
  ])
});

export const SECONDARY_CONSTRAINT_KEYS = Object.freeze([
  "maxAnchors",
  "maxCandidateEdges",
  "maxExtraEdges",
  "maxFeatures",
  "maxPathLength",
  "maxRepairAttempts",
  "maxMemoryBytes",
  "maxOutputCells",
  "maxWork",
  "extraEdgeRatio",
  "landWater",
  "regionBoundary"
]);

export const SECONDARY_FEATURE_ALGORITHM_POLICY = "worldgen45-k2-host-secondary-network-v1";

// Formal spatial scales are host-owned. Builtin/noise samplers interpret them
// as frequency controls; scalar-only operators must retain these defaults so
// scale cannot become a hash-only, non-executed parameter.
export const ENVIRONMENTAL_FIELD_DEFAULT_SCALES = Object.freeze({
  elevation: 0.018,
  temperature: 0.002,
  moisture: 0.018,
  rainfall: 0.018,
  continentality: 0.018,
  roughness: 0.018,
  geology: 0.018,
  fertility: 0.018,
  "water-table": 0.018,
  disturbance: 0.018
});

// This is the single host-owned semantic contract for the spatial channels
// that each formal builtin can observe. Keep identity canonicalization,
// execution, and work accounting derived from this table rather than from
// separate per-kind lists.
export const ENVIRONMENTAL_FIELD_BUILTIN_SPATIAL_CONTRACTS = Object.freeze({
  elevation: Object.freeze({ usedSpatialChannels: Object.freeze(["detail"]) }),
  temperature: Object.freeze({ usedSpatialChannels: Object.freeze(["broad"]) }),
  continentality: Object.freeze({ usedSpatialChannels: Object.freeze(["broad"]) }),
  roughness: Object.freeze({ usedSpatialChannels: Object.freeze(["detail"]) }),
  geology: Object.freeze({ usedSpatialChannels: Object.freeze(["broad", "detail"]) }),
  moisture: Object.freeze({ usedSpatialChannels: Object.freeze(["broad", "detail"]) }),
  rainfall: Object.freeze({ usedSpatialChannels: Object.freeze(["broad", "detail"]) }),
  "water-table": Object.freeze({ usedSpatialChannels: Object.freeze(["detail"]) }),
  disturbance: Object.freeze({ usedSpatialChannels: Object.freeze(["broad", "detail"]) }),
  fertility: Object.freeze({ usedSpatialChannels: Object.freeze([]) })
});

export const ENVIRONMENTAL_FIELD_BUILTIN_SPATIAL_CHANNEL_OCTAVES = Object.freeze({
  broad: 3,
  detail: 2
});

export const ENVIRONMENTAL_FIELD_OPERATOR_KINDS = Object.freeze([
  "builtin",
  "constant",
  "noise",
  "add",
  "subtract",
  "multiply",
  "min",
  "max",
  "blend",
  "remap",
  "clamp",
  "invert"
]);

export const ENVIRONMENTAL_FIELD_SAMPLER_KINDS = Object.freeze([
  "global-coordinate",
  "derived",
  ...ENVIRONMENTAL_FIELD_OPERATOR_KINDS
]);

// This is host-owned execution metadata.  Resource declarations may name the
// references, but they cannot change which dependencies a formal builtin
// reads.  Keep the lists in semantic (not declaration) order so the compiler
// can reject missing, extra, or duplicate inputs before evaluation.
export const ENVIRONMENTAL_FIELD_BUILTIN_DEPENDENCY_CONTRACTS = Object.freeze({
  elevation: Object.freeze({
    requiredFieldDependencies: Object.freeze([]),
    requiredMacroInputs: 1,
    allowedFieldDependencies: Object.freeze([]),
    allowedMacroInputs: 1,
    optionalDependencies: Object.freeze([])
  }),
  temperature: Object.freeze({
    requiredFieldDependencies: Object.freeze(["elevation"]),
    requiredMacroInputs: 0,
    allowedFieldDependencies: Object.freeze(["elevation"]),
    allowedMacroInputs: 0,
    optionalDependencies: Object.freeze([])
  }),
  continentality: Object.freeze({
    requiredFieldDependencies: Object.freeze([]),
    requiredMacroInputs: 1,
    allowedFieldDependencies: Object.freeze([]),
    allowedMacroInputs: 1,
    optionalDependencies: Object.freeze([])
  }),
  roughness: Object.freeze({
    requiredFieldDependencies: Object.freeze(["elevation"]),
    requiredMacroInputs: 0,
    allowedFieldDependencies: Object.freeze(["elevation"]),
    allowedMacroInputs: 0,
    optionalDependencies: Object.freeze([])
  }),
  geology: Object.freeze({
    requiredFieldDependencies: Object.freeze(["elevation", "continentality"]),
    requiredMacroInputs: 0,
    allowedFieldDependencies: Object.freeze(["elevation", "continentality"]),
    allowedMacroInputs: 0,
    optionalDependencies: Object.freeze([])
  }),
  moisture: Object.freeze({
    requiredFieldDependencies: Object.freeze(["elevation", "temperature", "continentality"]),
    requiredMacroInputs: 1,
    allowedFieldDependencies: Object.freeze(["elevation", "temperature", "continentality"]),
    allowedMacroInputs: 1,
    optionalDependencies: Object.freeze([])
  }),
  rainfall: Object.freeze({
    requiredFieldDependencies: Object.freeze(["moisture", "temperature", "elevation", "continentality"]),
    requiredMacroInputs: 0,
    allowedFieldDependencies: Object.freeze(["moisture", "temperature", "elevation", "continentality"]),
    allowedMacroInputs: 0,
    optionalDependencies: Object.freeze([])
  }),
  "water-table": Object.freeze({
    requiredFieldDependencies: Object.freeze(["moisture", "rainfall", "continentality"]),
    requiredMacroInputs: 1,
    allowedFieldDependencies: Object.freeze(["moisture", "rainfall", "continentality"]),
    allowedMacroInputs: 1,
    optionalDependencies: Object.freeze([])
  }),
  disturbance: Object.freeze({
    requiredFieldDependencies: Object.freeze(["roughness", "geology", "moisture", "temperature"]),
    requiredMacroInputs: 0,
    allowedFieldDependencies: Object.freeze(["roughness", "geology", "moisture", "temperature"]),
    allowedMacroInputs: 0,
    optionalDependencies: Object.freeze([])
  }),
  fertility: Object.freeze({
    requiredFieldDependencies: Object.freeze(["temperature", "moisture", "rainfall", "water-table", "geology", "roughness", "disturbance"]),
    requiredMacroInputs: 0,
    allowedFieldDependencies: Object.freeze(["temperature", "moisture", "rainfall", "water-table", "geology", "roughness", "disturbance"]),
    allowedMacroInputs: 0,
    optionalDependencies: Object.freeze([])
  })
});

const macroLandmassParam = (min, max, integer = false) => Object.freeze({ min, max, integer });

export const MACRO_LANDMASS_PARAM_SPECS = Object.freeze({
  continental: Object.freeze({
    threshold: macroLandmassParam(0.25, 0.75),
    scale: macroLandmassParam(16, 512),
    distanceCap: macroLandmassParam(1, 1_000_000, true)
  }),
  "multi-continent": Object.freeze({
    componentCount: macroLandmassParam(2, 6, true),
    scale: macroLandmassParam(16, 512),
    threshold: macroLandmassParam(-0.2, 0.4),
    distanceCap: macroLandmassParam(1, 1_000_000, true)
  }),
  archipelago: Object.freeze({
    islandScale: macroLandmassParam(8, 64),
    islandRadius: macroLandmassParam(0.18, 0.48),
    noiseAmplitude: macroLandmassParam(0, 0.4),
    distanceCap: macroLandmassParam(1, 1_000_000, true)
  }),
  "island-chain": Object.freeze({
    chainCount: macroLandmassParam(1, 3, true),
    chainSpacing: macroLandmassParam(0.12, 0.36),
    islandRadius: macroLandmassParam(0.06, 0.18),
    distanceCap: macroLandmassParam(1, 1_000_000, true)
  }),
  supercontinent: Object.freeze({
    scale: macroLandmassParam(16, 512),
    threshold: macroLandmassParam(-0.2, 0.3),
    noiseAmplitude: macroLandmassParam(0, 0.25),
    distanceCap: macroLandmassParam(1, 1_000_000, true)
  }),
  "fractured-continent": Object.freeze({
    fractureCount: macroLandmassParam(1, 4, true),
    riftWidth: macroLandmassParam(0.02, 0.16),
    scale: macroLandmassParam(16, 512),
    threshold: macroLandmassParam(-0.2, 0.3),
    distanceCap: macroLandmassParam(1, 1_000_000, true)
  }),
  "inland-sea": Object.freeze({
    lakeRadius: macroLandmassParam(0.12, 0.38),
    lakeOffsetX: macroLandmassParam(-0.3, 0.3),
    lakeOffsetY: macroLandmassParam(-0.3, 0.3),
    noiseAmplitude: macroLandmassParam(0, 0.2),
    distanceCap: macroLandmassParam(1, 1_000_000, true)
  }),
  "peninsula-world": Object.freeze({
    armCount: macroLandmassParam(1, 5, true),
    armWidth: macroLandmassParam(0.025, 0.14),
    armLength: macroLandmassParam(0.65, 1.25),
    distanceCap: macroLandmassParam(1, 1_000_000, true)
  }),
  "rifted-world": Object.freeze({
    riftWidth: macroLandmassParam(0.035, 0.2),
    riftWaviness: macroLandmassParam(0, 0.18),
    angle: macroLandmassParam(-3.141592653589793, 3.141592653589793),
    distanceCap: macroLandmassParam(1, 1_000_000, true)
  }),
  "basin-world": Object.freeze({
    basinRadius: macroLandmassParam(0.18, 0.55),
    basinDepth: macroLandmassParam(0.15, 0.6),
    noiseAmplitude: macroLandmassParam(0, 0.15),
    distanceCap: macroLandmassParam(1, 1_000_000, true)
  }),
  "crater-landmass": Object.freeze({
    craterRadius: macroLandmassParam(0.16, 0.48),
    rimWidth: macroLandmassParam(0.04, 0.2),
    craterDepth: macroLandmassParam(0.15, 0.7),
    noiseAmplitude: macroLandmassParam(0, 0.15),
    distanceCap: macroLandmassParam(1, 1_000_000, true)
  }),
  "noise-islands": Object.freeze({
    scale: macroLandmassParam(8, 128),
    detailScale: macroLandmassParam(3, 32),
    threshold: macroLandmassParam(0.35, 0.7),
    distanceCap: macroLandmassParam(1, 1_000_000, true)
  })
});

export const WORLDGEN45_VALUE_TYPES = Object.freeze([
  "region-bounds",
  "scalar-field",
  "binary-mask",
  "categorical-field",
  "point-set",
  "segment-set",
  "path-set",
  "graph",
  "region-set",
  "room-set",
  "tile-domain",
  "tile-map",
  "feature-set",
  "symbol-sequence",
  "constraint-domain"
]);

export const WORLDGEN45_ALGORITHM_KINDS = Object.freeze([
  "recursive-backtracker", "randomized-prim", "randomized-kruskal", "eller", "wilson", "aldous-broder",
  "recursive-division", "growing-tree", "hunt-and-kill", "sidewinder", "binary-tree-maze", "braided-maze",
  "bsp", "weighted-bsp", "room-scatter", "room-packing", "drunkards-walk", "multi-walker", "tunneling", "room-corridor",
  "cave-cellular-automata", "multi-state-cellular-automata", "majority-cellular-automata", "morphological-growth", "diffusion-limited-aggregation", "reaction-diffusion",
  "voronoi", "weighted-voronoi", "lloyd-relaxation", "poisson-disk", "delaunay", "minimum-spanning-tree", "gabriel-graph", "relative-neighborhood-graph",
  "value-noise", "gradient-noise", "simplex-noise", "worley-noise", "fractal-brownian-motion", "ridged-multifractal", "domain-warp", "diamond-square", "midpoint-displacement", "fault-formation", "thermal-erosion", "hydraulic-erosion",
  "l-system", "stochastic-l-system", "graph-grammar", "shape-grammar", "constraint-satisfaction", "sat-style-constraint", "asp-style-constraint", "model-synthesis", "wfc-simple-tiled", "wfc-overlapping", "wfc-nested", "wfc-boundary-conditioned", "mixed-integer-repair",
  "hill-climbing", "simulated-annealing", "tabu-search", "genetic-algorithm", "differential-evolution", "cma-es", "monte-carlo-tree-search", "novelty-search", "map-elites", "constrained-map-elites", "cma-me", "evolutionary-wfc", "behavior-tree-pcg",
  "markov-chain-pcg", "n-gram-pcg", "neural-cellular-automata", "pcgrl-narrow", "pcgrl-wide", "variational-autoencoder-pcg", "autoregressive-transformer-pcg", "discrete-diffusion-pcg"
]);

export const MOD3_FEATURES = Object.freeze([
  "global-field-seeding-v1",
  "fantasy-exploration-v2",
  "indexed-map-output-v1",
  "local-biome-scenes-v1",
  "filtered-decorations-v1",
  "candidate-landmarks-v1",
  "fixed-region-map-v1",
  "semantic-material-bindings-v1",
  "core-procedural-assets-v1",
  "worldgen-profiles-v1",
  "terrain-modifiers-v1",
  "resource-federation-v1",
  "catalog-recipes-v1",
  "visual-recipes-v1",
  "semantic-features-v1",
  "worldgen-family-kernels-v2",
  "terrain-modifiers-v2",
  "modifier-kernels-v1",
  "cross-realm-palette-v1",
  "world-composition-v1",
  ...WORLDGEN45_FEATURES,
  ...WORLDGEN45_OPT_IN_FEATURES
]);

export const RESOURCE_TYPES = Object.freeze([
  "generator",
  "modifier",
  "biome",
  "materialSet",
  "imageAtlas",
  "visualScene",
  "decorationSet",
  "surfaceTreatmentSet",
  "animation",
  "particleEmitter",
  "audioScene",
  "fixedMap",
  "realmProfile",
  "palette",
  "assetCollection",
  "generatorTemplate",
  "catalogRecipe",
  "objectSet",
  "audioAsset",
  "worldArchitecture",
  "worldComposition",
  ...WORLDGEN45_RESOURCE_TYPES
]);

export const RESOURCE_COLLECTIONS = Object.freeze({
  generators: "generator",
  modifiers: "modifier",
  biomes: "biome",
  materialSets: "materialSet",
  imageAtlases: "imageAtlas",
  visualScenes: "visualScene",
  decorationSets: "decorationSet",
  surfaceTreatmentSets: "surfaceTreatmentSet",
  animations: "animation",
  particleEmitters: "particleEmitter",
  audioScenes: "audioScene",
  fixedMaps: "fixedMap",
  realmProfiles: "realmProfile",
  palettes: "palette",
  assetCollections: "assetCollection",
  generatorTemplates: "generatorTemplate",
  catalogRecipes: "catalogRecipe",
  objectSets: "objectSet",
  audioAssets: "audioAsset",
  worldArchitectures: "worldArchitecture",
  worldCompositions: "worldComposition",
  algorithmKernels: "algorithmKernel",
  algorithmPipelines: "algorithmPipeline",
  macroLandmasses: "macroLandmass",
  environmentalFields: "environmentalField",
  macroFeatureNetworks: "macroFeatureNetwork",
  biomeArchitectures: "biomeArchitecture",
  ecotoneProfiles: "ecotoneProfile",
  worldGeographies: "worldGeography"
});

export const CONTENT_DIRECTORIES = Object.freeze({
  generators: "generators/",
  modifiers: "generators/",
  biomes: "biomes/",
  materialSets: "visuals/",
  imageAtlases: "visuals/",
  visualScenes: "visuals/",
  decorationSets: "visuals/",
  surfaceTreatmentSets: "visuals/",
  animations: "visuals/",
  particleEmitters: "visuals/",
  audioScenes: "audio/",
  fixedMaps: "maps/",
  realmProfiles: "realms/",
  palettes: "realms/",
  assetCollections: "realms/",
  generatorTemplates: "generators/",
  catalogRecipes: "recipes/",
  objectSets: "visuals/",
  audioAssets: "audio/",
  worldArchitectures: "worlds/",
  worldCompositions: "worlds/",
  algorithmKernels: "algorithms/kernels/",
  algorithmPipelines: "algorithms/pipelines/",
  macroLandmasses: "geography/landmasses/",
  environmentalFields: "geography/fields/",
  macroFeatureNetworks: "geography/features/",
  biomeArchitectures: "geography/biomes/",
  ecotoneProfiles: "geography/ecotones/",
  worldGeographies: "worlds/geographies/"
});

export const MOD3_LIMITS = Object.freeze({
  normal: Object.freeze({
    archiveBytes: 64 * 1024 * 1024,
    totalUncompressedBytes: 128 * 1024 * 1024,
    imageBytes: 16 * 1024 * 1024,
    audioBytes: 24 * 1024 * 1024,
    imageDimension: 4096,
    fixedMapDimension: 512
  }),
  large: Object.freeze({
    archiveBytes: 192 * 1024 * 1024,
    totalUncompressedBytes: 384 * 1024 * 1024,
    imageBytes: 24 * 1024 * 1024,
    audioBytes: 32 * 1024 * 1024,
    imageDimension: 8192,
    fixedMapDimension: 1024
  }),
  hardArchiveBytes: 192 * 1024 * 1024,
  hardUncompressedBytes: 384 * 1024 * 1024,
  entryCount: 2048,
  jsonBytes: 2 * 1024 * 1024,
  compressionRatio: 100,
  graphNodes: 256,
  graphDepth: 64,
  pipelinePasses: 32,
  imports: 64,
  exportedIdsPerType: 4096,
  chunkSizes: Object.freeze([16, 32, 64]),
  defaultChunkSize: 32,
  macroRegionChunks: 4,
  worldRegionArchetypes: 8,
  worldRegionBiomes: 4,
  worldgen45: Object.freeze({
    ports: 32,
    pipelineNodes: 64,
    pipelineEdges: 128,
    pipelineDepth: 32,
    fieldDagNodes: 64,
    fieldDagDepth: 32,
    pipelineOutputs: 32,
    references: 64,
    archetypes: 8,
    predicates: 32,
    budgetEntries: 8,
    budgetValue: 1_000_000,
    maxMemoryBytes: 256 * 1024 * 1024,
    maxOutputCells: 1_000_000,
    boundsDimension: 1_000_000,
    connectorPoints: 256,
    secondaryFeatureAnchors: 256,
    secondaryCandidateEdges: 4096,
    secondaryExtraEdges: 1024,
    secondaryRepairAttempts: 32,
    secondaryPathLength: 1_000_000
  })
});

export const IMAGE_EXTENSIONS = Object.freeze(["png", "webp", "jpg", "jpeg"]);
export const AUDIO_EXTENSIONS = Object.freeze(["ogg", "webm", "mp3", "wav"]);
export const COLLISION_EXTENSIONS = Object.freeze(["json", "bin", "png"]);

export const FORBIDDEN_FIELDS = Object.freeze(new Set([
  "enemy",
  "enemyspawn",
  "enemyfamily",
  "boss",
  "damage",
  "hazard",
  "statuseffect",
  "movementspeed",
  "playerability",
  "combatrule",
  "experience",
  "exp",
  "loot",
  "chest",
  "trap",
  "trigger",
  "quest",
  "teleport",
  "warp",
  "script",
  "onenter",
  "onupdate",
  "onhit",
  "item",
  "event",
  "switch",
  "ai"
]));

export const COMPOSITION_MODES = Object.freeze(["single", "selection", "biome-mix", "pipeline"]);
export const FRAGMENT_OPERATIONS = Object.freeze([
  "base",
  "replace",
  "carve",
  "fill",
  "union",
  "intersect",
  "subtract",
  "overlay",
  "visual",
  "decorate",
  "modify"
]);

export const GENERATOR_ROLES = Object.freeze(["independent", "preset", "composition", "meta"]);
export const GENERATOR_ELIGIBILITY = Object.freeze(["random-biome", "chaos-biome", "biome-composer", "world-composer"]);
export const GENERATOR_PLAY_STYLES = Object.freeze([
  "open", "dense", "maze-like", "linear", "branching", "loop-heavy", "river-dominated",
  "island-like", "room-heavy", "corridor-heavy", "chokepoint", "hub", "hybrid"
]);
export const GENERATOR_COST_CLASSES = Object.freeze(["light", "medium", "heavy"]);

export const GENERATOR_FAMILY_TYPES = Object.freeze([
  "openland-family",
  "forest-family",
  "cave-family",
  "hydrology-family",
  "highland-family",
  "structure-family",
  "archipelago-family",
  "basin-family",
  "coast-family",
  "road-network-family",
  "settlement-family",
  "city-family",
  "fortress-family",
  "temple-family",
  "ruin-family",
  "organic-family",
  "industrial-family",
  "crystal-family",
  "abstract-family",
  "liminal-family",
  "void-family",
  "skyland-family",
  "delta-family",
  "megastructure-family",
  "strata-family",
  "fractal-family",
  "infrastructure-family",
  "meta-random",
  "meta-chaos"
]);

export const TERRAIN_MODIFIER_EFFECT_KERNELS = Object.freeze([
  "topology-parameter",
  "material-overlay",
  "hydrology-carve",
  "hydrology-fill",
  "infrastructure-carve",
  "geology-transform",
  "decoration-overlay",
  "atmosphere-overlay"
]);

export const WORLD_ARCHITECTURE_TYPES = Object.freeze([
  "continental",
  "archipelago",
  "ring",
  "radial",
  "watershed",
  "linear-journey",
  "hub-and-spoke",
  "nested",
  "fractured",
  "twin",
  "spiral",
  "grid-provinces",
  "voronoi-provinces",
  "mountain-spine",
  "coastline",
  "crater-world"
]);

export const WORLD_ARCHITECTURE_COST_CLASSES = Object.freeze(["constant", "bounded"]);

export const TERRAIN_MODIFIER_TYPES = Object.freeze([
  "frozen",
  "flooded",
  "lava-scarred",
  "crystallized",
  "ruined",
  "overgrown",
  "collapsed",
  "ashen",
  "darkened",
  "corrupted-organic",
  "snow-covered", "sandy", "mossy", "muddy", "obsidianized", "charred", "salt-crusted", "rime-coated",
  "more-loops", "fewer-loops", "branching", "fragmented", "centralized", "ring-shaped", "radial", "linearized",
  "widened", "narrowed", "giant-chambers", "dense-rooms", "sparse-rooms", "broken-corridors", "extra-shortcuts", "dead-end-heavy",
  "rootbound", "mushroom-infested", "thorny", "coral-grown", "kelp-grown", "fungal", "dead-vegetation", "blooming",
  "abandoned", "ancient", "rebuilt", "war-damaged", "excavated", "buried", "fire-damaged", "repurposed"
]);

export const GENERATION_NODE_TYPES = Object.freeze([
  "value-noise", "gradient-noise", "fractal-noise", "ridged-noise", "cellular-noise", "voronoi",
  "domain-warp", "radial-distance", "line-distance", "spline-distance", "directional-noise", "periodic-pattern",
  "add", "subtract", "multiply", "min", "max", "clamp", "absolute", "remap", "curve", "terrace", "blend",
  "threshold", "range", "union", "intersection", "difference", "invert", "expand", "erode", "smooth",
  "remove-islands", "fill-holes",
  "cave", "rooms", "maze", "cellular-cave", "cave-worm", "island-field", "continent", "river-pattern",
  "road-pattern", "ring", "spiral", "grid-city", "voronoi-city", "corridor-network", "fantasy-exploration-v2"
]);

export const TERRAIN_NODE_TYPES = Object.freeze([
  "cave", "rooms", "maze", "cellular-cave", "cave-worm", "island-field", "continent", "river-pattern",
  "road-pattern", "ring", "spiral", "grid-city", "voronoi-city", "corridor-network"
]);

export const VISUAL_SAFETY_LIMITS = Object.freeze({
  combinedFogOverlayOpacity: 0.55,
  minimumAmbientIntensity: 0.25,
  maximumFlashHz: 3,
  foregroundActorOpacity: 0.35,
  maximumBlurPixels: 2,
  maximumChromaticOffsetPixels: 2
});

export function mediaLimits(profile = "normal") {
  return MOD3_LIMITS[profile === "large" ? "large" : "normal"];
}
