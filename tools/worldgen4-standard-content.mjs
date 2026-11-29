const EXISTING_ADDITIONS = Object.freeze({
  openland: ["prairie-windbreaks", "mosaic-pastures", "chalk-downs"],
  forest: ["canopy-aisles", "birch-clearings", "cedar-ravines"],
  cave: ["honeycomb-caverns", "fault-tunnels", "echo-grottoes"],
  hydrology: ["oxbow-country", "spring-fed-channels", "reservoir-web"],
  highland: ["mesa-corridors", "folded-ridges", "scree-passes"],
  archipelago: ["atoll-chain", "volcanic-islet-web", "mist-skerries"],
  coast: ["barrier-beach", "fjord-coast", "estuary-coast"],
  "road-network": ["ring-road-provinces", "switchback-routes", "causeway-grid"],
  settlement: ["terraced-villages", "orchard-towns", "lakefront-hamlets"],
  city: ["axial-metropolis", "garden-districts", "viaduct-city"],
  fortress: ["bastion-chain", "concentric-citadels", "ridgewall-forts"],
  temple: ["processional-sanctuaries", "stepwell-temples", "oracle-courts"],
  structure: ["service-tunnel-grid", "vault-complex"],
  basin: ["stepped-caldera", "sinkhole-country"],
  ruin: ["drowned-foundations", "shattered-forum"]
});

const FAMILY_CONFIG = Object.freeze({
  openland: ["openland-family", "openland", "surface-grass", "surface-dirt", "wall-earth-bank"],
  forest: ["forest-family", "forest", "surface-forest-floor", "surface-moss", "wall-root"],
  cave: ["cave-family", "cave", "surface-rough-rock", "surface-gravel", "wall-cave-rock"],
  hydrology: ["hydrology-family", "wetland", "surface-grass", "surface-riverbank", "surface-deep-water-as-wall"],
  highland: ["highland-family", "highland", "surface-rough-rock", "surface-gravel", "wall-cliff-rock"],
  structure: ["structure-family", "structure", "surface-cobblestone", "surface-polished-stone", "wall-stone"],
  archipelago: ["archipelago-family", "wetland", "surface-grass", "surface-riverbank", "surface-deep-water-as-wall"],
  basin: ["basin-family", "openland", "surface-grass", "surface-dirt", "wall-earth-bank"],
  coast: ["coast-family", "wetland", "surface-sand", "surface-riverbank", "surface-deep-water-as-wall"],
  "road-network": ["road-network-family", "openland", "surface-grass", "surface-trail", "wall-earth-bank"],
  settlement: ["settlement-family", "structure", "surface-grass", "surface-wood-floor", "wall-wood"],
  city: ["city-family", "structure", "surface-cobblestone", "surface-paved-road", "wall-brick"],
  fortress: ["fortress-family", "structure", "surface-cobblestone", "surface-polished-stone", "wall-stone"],
  temple: ["temple-family", "structure", "surface-cobblestone", "surface-polished-stone", "wall-stone"],
  ruin: ["ruin-family", "structure", "surface-gravel", "surface-cobblestone", "wall-ruin"]
});

const NEW_FAMILY_CONFIG = Object.freeze({
  organic: ["organic-family", "forest", "surface-moss", "surface-forest-floor", "wall-root", ["biological", "natural"]],
  industrial: ["industrial-family", "structure", "surface-metal-floor", "surface-concrete", "wall-metal", ["industrial", "infrastructure"]],
  crystal: ["crystal-family", "special", "surface-polished-stone", "surface-rough-rock", "wall-crystal", ["crystal", "geometric"]],
  abstract: ["abstract-family", "special", "surface-polished-stone", "surface-concrete", "wall-concrete", ["abstract", "geometric"]],
  liminal: ["liminal-family", "special", "surface-concrete", "surface-asphalt", "wall-concrete", ["liminal", "atmospheric"]],
  void: ["void-family", "special", "surface-polished-stone", "surface-metal-floor", "surface-cliff-as-wall", ["void", "abstract"]],
  skyland: ["skyland-family", "highland", "surface-grass", "surface-rough-rock", "wall-cliff-rock", ["natural", "layered"]],
  delta: ["delta-family", "wetland", "surface-mud", "surface-riverbank", "surface-deep-water-as-wall", ["tidal", "water"]],
  megastructure: ["megastructure-family", "structure", "surface-metal-floor", "surface-concrete", "wall-metal", ["megastructure", "industrial"]],
  strata: ["strata-family", "highland", "surface-rough-rock", "surface-gravel", "wall-cliff-rock", ["layered", "stone"]],
  fractal: ["fractal-family", "special", "surface-polished-stone", "surface-rough-rock", "wall-crystal", ["fractal", "abstract"]],
  infrastructure: ["infrastructure-family", "structure", "surface-cobblestone", "surface-paved-road", "wall-stone", ["infrastructure", "geometric"]]
});

const MOTIFS = Object.freeze([
  "seed", "braid", "nexus", "terraces", "labyrinth", "frontier",
  "rings", "spines", "clusters", "corridors", "basins", "confluence"
]);

// The original family kernels intentionally have conservative defaults.  The
// WorldGen 4 additions pin topology parameters here so the named presets are
// distinct topologies rather than differently labelled copies of a default.
const EXISTING_PARAM_OVERRIDES = Object.freeze({
  "prairie-windbreaks": { obstacleCoverage: .035, patchScale: 54, parcelSize: 24, routeFloor: true },
  "mosaic-pastures": { obstacleCoverage: .07, patchScale: 19, parcelSize: 16 },
  "chalk-downs": { obstacleCoverage: .14, patchScale: 72, parcelSize: 0 },
  "canopy-aisles": { canopyCoverage: .38, clusterScale: 15, gladeSpacing: 32, gladeRadius: 5 },
  "birch-clearings": { canopyCoverage: .52, clusterScale: 27, gladeSpacing: 48, gladeRadius: 12 },
  "cedar-ravines": { canopyCoverage: .65, clusterScale: 39, gladeSpacing: 68, gladeRadius: 7 },
  "honeycomb-caverns": { chamberSpacing: 24, chamberRadiusScale: 1.28, tunnelWidth: 1.2, topology: "looping", roughness: .08 },
  "fault-tunnels": { chamberSpacing: 42, chamberRadiusScale: .68, tunnelWidth: 1.5, topology: "maze", roughness: .22 },
  "echo-grottoes": { chamberSpacing: 58, chamberRadiusScale: 1.5, tunnelWidth: 2.8, topology: "organic", roughness: .12 },
  "oxbow-country": { topology: "river", waterWidth: 5, bankWidth: 4, meander: 26, meanderPeriod: 72 },
  "spring-fed-channels": { topology: "channels", waterWidth: 2.5, bankWidth: 2, meander: 8, meanderPeriod: 52 },
  "reservoir-web": { topology: "lakes", waterWidth: 3, bankWidth: 5, lakeSpacing: 44 },
  "mesa-corridors": { topology: "canyon", canyonWidth: 9, passWidth: 2, meander: 25 },
  "folded-ridges": { topology: "ridges", ridgeThreshold: .48, ridgeScale: 26, passWidth: 1.3 },
  "scree-passes": { topology: "ridges", ridgeThreshold: .66, ridgeScale: 58, passWidth: 3.6 },
  "atoll-chain": { islandSpacing: 34, islandRadius: 10, islandStretch: 1.65, fragmentation: .08 },
  "volcanic-islet-web": { islandSpacing: 23, islandRadius: 6.5, islandStretch: .75, fragmentation: .22 },
  "mist-skerries": { islandSpacing: 48, islandRadius: 12, islandStretch: 1.1, fragmentation: .36 },
  "barrier-beach": { orientation: "vertical", shoreWidth: 7, meander: 5, inletStrength: 2 },
  "fjord-coast": { orientation: "horizontal", shoreWidth: 2, meander: 28, inletStrength: 12, inletPeriod: 23 },
  "estuary-coast": { orientation: "vertical", reverse: true, shoreWidth: 5, meander: 17, inletStrength: 7, inletPeriod: 47 },
  "ring-road-provinces": { topology: "radial", roadSpacing: 29, roadWidth: 1.5, spokes: 8, obstacleCoverage: .23 },
  "switchback-routes": { topology: "branching", roadSpacing: 41, roadWidth: 2, meander: 18, obstacleCoverage: .31 },
  "causeway-grid": { topology: "grid", roadSpacing: 22, roadWidth: 2.8, obstacleCoverage: .43 },
  "terraced-villages": { blockSize: 18, buildingRate: .78, buildingMargin: 4, squareRadius: 1 },
  "orchard-towns": { blockSize: 30, buildingRate: .5, buildingMargin: 7, squareRadius: 4 },
  "lakefront-hamlets": { blockSize: 42, buildingRate: .35, buildingMargin: 8, squareRadius: 6 },
  "axial-metropolis": { blockSize: 14, roadWidth: 3, topology: "grid", buildingInset: 3, courtyardSize: 1 },
  "garden-districts": { blockSize: 26, roadWidth: 1.5, topology: "radial", spokes: 5, buildingInset: 6, courtyardSize: 4 },
  "viaduct-city": { blockSize: 20, roadWidth: 2, topology: "broken-grid", buildingInset: 4, courtyardSize: 2 },
  "bastion-chain": { fortressSpacing: 48, rings: 1, shape: "square", radius: 16, wallWidth: 1.4 },
  "concentric-citadels": { fortressSpacing: 72, rings: 3, radius: 27, wallWidth: 1.2 },
  "ridgewall-forts": { fortressSpacing: 88, rings: 2, starPoints: 6, radius: 34, wallWidth: 1.5 },
  "processional-sanctuaries": { templeSpacing: 46, axisWidth: 1.5, courtyardRadius: 10, rings: 1, crossAxis: false },
  "stepwell-temples": { templeSpacing: 64, axisWidth: 2, courtyardRadius: 17, rings: 3, shape: "courtyard" },
  "oracle-courts": { templeSpacing: 82, axisWidth: 3, courtyardRadius: 25, rings: 2, crossAxis: true },
  "service-tunnel-grid": { blockSize: 18, corridorWidth: 1, roomMargin: 3, topology: "mine" },
  "vault-complex": { blockSize: 30, corridorWidth: 2.5, roomMargin: 7, topology: "ring" },
  "stepped-caldera": { basinSpacing: 46, basinRadius: 15, rimWidth: 2, centerWall: true, centerRadius: 4, rimRoughness: 3 },
  "sinkhole-country": { basinSpacing: 74, basinRadius: 27, rimWidth: 5, centerWall: false, rimRoughness: 12 },
  "drowned-foundations": { blockSize: 17, wallDensity: .34, erosion: .62, inset: 3, monuments: false },
  "shattered-forum": { blockSize: 32, wallDensity: .72, erosion: .28, inset: 7, monuments: true, monumentRadius: 5 }
});

function title(value) {
  return value.split("-").map(part => `${part[0].toUpperCase()}${part.slice(1)}`).join(" ");
}

function generatorDefinition({ id, family, kind, scene, floor, secondaryFloor, wall, index, traits = [], implementFirst = false }) {
  const role = index % 4 === 0 ? "independent" : index % 4 === 3 ? "composition" : "preset";
  const roleBasis = role === "independent" ? "novel-kernel" : role === "composition" ? "multi-system-composition" : "parameter-specialization";
  return {
    id,
    name: title(id),
    description: `${title(id)} is a deterministic ${kind} region-safe topology specialization for WorldGen 4.0.`,
    tags: [...new Set([family, ...traits, ...(implementFirst ? ["implement-first"] : []), role === "independent" ? "primitive" : role])],
    semanticRoles: [role === "composition" ? "generator.composition" : "generator.primitive"],
    traits: [...new Set(["universal", ...traits])].slice(0, 16),
    usage: { generator: true, modifier: false, composer: true },
    reuseScope: "universal",
    role,
    roleBasis,
    family,
    class: "region",
    capabilities: ["chunked", "region"],
    space: { mode: "chunked", chunkSize: 32 },
    kind,
    params: {
      floor, secondaryFloor, wall,
      waterWall: "surface-deep-water-as-wall",
      routeSpacing: 40 + index % 5 * 8,
      patternScale: 14 + index * 3 % 35,
      density: .28 + index % 6 * .075,
      featureWidth: 1 + index % 4 * .65,
      signature: id,
      ...(EXISTING_PARAM_OVERRIDES[id] || {})
    },
    profile: {
      topologyTags: [family, ...traits, MOTIFS[index % MOTIFS.length]].slice(0, 12),
      playStyle: index % 3 === 0 ? ["branching", "loop-heavy"] : index % 3 === 1 ? ["hybrid", "chokepoint"] : ["open", "maze-like"],
      eligibleFor: ["biome-composer", "world-composer"],
      regionSafe: true,
      modifierSafe: true,
      metaEligible: false,
      requiredSemantics: [],
      providedMasks: ["protected-route", family],
      costClass: role === "composition" ? "heavy" : "medium"
    },
    visualScene: scene
  };
}

export function worldgen4GeneratorDefinitions() {
  const existing = Object.entries(EXISTING_ADDITIONS).flatMap(([family, ids]) => {
    const [kind, scene, floor, secondaryFloor, wall] = FAMILY_CONFIG[family];
    return ids.map((id, index) => generatorDefinition({ id, family, kind, scene, floor, secondaryFloor, wall, index, traits: [] }));
  });
  const newFamilies = Object.entries(NEW_FAMILY_CONFIG).flatMap(([family, config], familyIndex) => {
    const [kind, scene, floor, secondaryFloor, wall, traits] = config;
    return MOTIFS.map((motif, index) => generatorDefinition({
      id: `${family}-world-${motif}`,
      family,
      kind,
      scene,
      floor,
      secondaryFloor,
      wall,
      index: familyIndex * MOTIFS.length + index,
      traits,
      implementFirst: index === 0
    }));
  });
  const result = [...existing, ...newFamilies];
  if (existing.length !== 42 || newFamilies.length !== 144 || result.length !== 186) throw new Error(`WorldGen 4 generator additions must be 42 + 144 = 186, received ${existing.length} + ${newFamilies.length}`);
  if (new Set(result.map(entry => entry.id)).size !== result.length) throw new Error("WorldGen 4 generator additions contain duplicate IDs");
  return result;
}

const MODIFIER_GROUPS = Object.freeze([
  ["climate", [
    ["drought", "material-overlay"], ["humid", "material-overlay"], ["monsoon", "hydrology-fill"],
    ["permafrost", "material-overlay"], ["wind-eroded", "geology-transform"], ["seasonal", "atmosphere-overlay"]
  ]],
  ["hydrology", [
    ["river-cut", "hydrology-carve"], ["lake-filled", "hydrology-fill"], ["marshified", "hydrology-fill"],
    ["tidal", "hydrology-fill"], ["channelized", "hydrology-carve"], ["floodplain", "hydrology-fill"]
  ]],
  ["atmosphere", [
    ["mist-veiled", "atmosphere-overlay"], ["moonlit", "atmosphere-overlay"], ["twilight", "atmosphere-overlay"],
    ["haunted", "atmosphere-overlay"], ["sacred", "atmosphere-overlay"], ["dreamlike", "atmosphere-overlay"]
  ]],
  ["infrastructure", [
    ["roaded", "infrastructure-carve"], ["canalized", "infrastructure-carve"], ["walled", "infrastructure-carve"],
    ["terraced", "infrastructure-carve"], ["aqueduct-crossed", "infrastructure-carve"]
  ]],
  ["geological", [
    ["faulted", "geology-transform"], ["karstified", "geology-transform"], ["cratered", "geology-transform"],
    ["volcanic", "geology-transform"], ["fossilized", "geology-transform"]
  ]]
]);

export function worldgen4ModifierDefinitions() {
  const families = [...Object.keys(FAMILY_CONFIG), ...Object.keys(NEW_FAMILY_CONFIG)];
  const result = MODIFIER_GROUPS.flatMap(([family, entries]) => entries.map(([id, effectKernel], index) => {
    const atmosphere = effectKernel === "atmosphere-overlay";
    const changesCollision = ["hydrology-carve", "hydrology-fill", "infrastructure-carve", "geology-transform"].includes(effectKernel);
    return {
      id,
      name: title(id),
      description: `${title(id)} uses the declarative ${effectKernel} kernel.`,
      tags: [family, "modifier-kernel-v1"],
      semanticRoles: [atmosphere ? "scene.visual" : "surface.floor"],
      traits: [family === "geological" ? "stone" : family === "infrastructure" ? "infrastructure" : family === "atmosphere" ? "atmospheric" : "natural"],
      usage: { generator: false, modifier: true, composer: true },
      reuseScope: "universal",
      family,
      kind: id,
      effectKernel,
      params: {
        coverage: .18 + index % 4 * .06,
        strength: .45 + index % 3 * .12,
        ...(atmosphere ? { hint: id } : {}),
        ...(effectKernel === "infrastructure-carve" ? { spacing: 9 + index * 2, width: 1 + index % 2 } : {}),
        ...(effectKernel === "geology-transform" ? { collision: true } : {}),
        ...(effectKernel === "hydrology-fill" ? { blocking: true } : {})
      },
      appliesToFamilies: families,
      requiredSemantics: [],
      changesCollision,
      changesWalkability: changesCollision,
      maxCoverage: .68,
      stage: atmosphere ? "visual" : effectKernel === "infrastructure-carve" || effectKernel === "geology-transform" ? "topology" : "surface",
      eligibleFor: [],
      effectMetric: { minimumScore: atmosphere ? .001 : .006, maximumScore: .85, channels: atmosphere ? ["visual"] : changesCollision ? ["collision", "walkability", "materials", "topology"] : ["materials", "decorations"] }
    };
  }));
  if (result.length !== 28) throw new Error(`WorldGen 4 modifier additions must be 28, received ${result.length}`);
  return result;
}

export function legacyModifierEffectKernel(modifier) {
  if (["more-loops", "fewer-loops", "branching", "fragmented", "centralized", "ring-shaped", "radial", "linearized", "widened", "narrowed", "giant-chambers", "dense-rooms", "sparse-rooms", "broken-corridors", "extra-shortcuts", "dead-end-heavy"].includes(modifier.kind)) return "topology-parameter";
  if (modifier.kind === "darkened") return "atmosphere-overlay";
  if (modifier.kind === "flooded") return "hydrology-fill";
  if (["lava-scarred", "crystallized", "collapsed"].includes(modifier.kind)) return "geology-transform";
  return "material-overlay";
}

export function worldgen4TemplateDefinitions() {
  return Object.entries(NEW_FAMILY_CONFIG).map(([family, [kind, , , , , traits]]) => ({
    id: `${family}-template`,
    name: `${title(family)} Generator Template`,
    semanticRoles: ["generator.primitive"],
    traits: ["universal", ...traits].slice(0, 16),
    usage: { generator: true, modifier: true, composer: true },
    reuseScope: "universal",
    family,
    kind,
    defaults: {},
    requiredSlots: ["floor", "wall"],
    bindingSlots: { floor: { 1: "floor", 2: "secondary-floor", 3: "water" }, wall: { 1: "wall", 2: "secondary-wall", 3: "natural-barrier" }, object: { 1: "object" }, decoration: { 1: "decoration" } },
    profile: { regionSafe: true, modifierSafe: true, eligibleFor: ["world-composer"], providedMasks: ["protected-route"], costClass: "medium" }
  }));
}

const ARCHITECTURES = Object.freeze([
  "continental", "archipelago", "ring", "radial", "watershed", "linear-journey", "hub-and-spoke", "nested",
  "fractured", "twin", "spiral", "grid-provinces", "voronoi-provinces", "mountain-spine", "coastline", "crater-world"
]);

// Gate G: honest per-kind descriptions. Every architecture is a Region
// Archetype partitioner only; names that suggest terrain (islands, coasts,
// mountains, watersheds, craters, provinces) say so explicitly instead of
// implying terrain generation.
const ARCHITECTURE_DESCRIPTIONS = Object.freeze({
  continental: "Continental is a noise-weighted Region Archetype partitioner for WorldGen 4.0 Macro Worlds. It assigns regions only and generates no continent or land/sea terrain.",
  archipelago: "Archipelago is a Voronoi-cell Region Archetype partitioner for WorldGen 4.0 Macro Worlds. It assigns regions only and generates no island, water, or shoreline terrain.",
  ring: "Ring is a concentric distance-band Region Archetype partitioner for WorldGen 4.0 Macro Worlds. Bands assign regions only.",
  radial: "Radial is an angular-sector Region Archetype partitioner for WorldGen 4.0 Macro Worlds. Sectors assign regions only.",
  watershed: "Watershed is a noise-perturbed band Region Archetype partitioner for WorldGen 4.0 Macro Worlds. It performs no flow-accumulation analysis and generates no hydrology terrain.",
  "linear-journey": "Linear Journey is a diagonal-gradient Region Archetype partitioner for WorldGen 4.0 Macro Worlds. It lays out region order only.",
  "hub-and-spoke": "Hub And Spoke is a center-disc plus angular-sector Region Archetype partitioner for WorldGen 4.0 Macro Worlds. The first region owns the center; spokes are wide sectors, not corridors.",
  nested: "Nested is a nested-band Region Archetype partitioner for WorldGen 4.0 Macro Worlds. Bands assign regions only.",
  fractured: "Fractured is a noise-weighted Region Archetype partitioner for WorldGen 4.0 Macro Worlds. It assigns regions only and fractures no terrain.",
  twin: "Twin is a dual-half Region Archetype partitioner for WorldGen 4.0 Macro Worlds. It requires exactly two regions and assigns one half to each.",
  spiral: "Spiral is a spiral-band Region Archetype partitioner for WorldGen 4.0 Macro Worlds. Bands assign regions only.",
  "grid-provinces": "Grid Provinces is a periodic-grid Region Archetype partitioner for WorldGen 4.0 Macro Worlds. Cells cycle through archetypes and are not distinct province instances.",
  "voronoi-provinces": "Voronoi Provinces is a large Voronoi-cell Region Archetype partitioner for WorldGen 4.0 Macro Worlds. Cells assign regions only.",
  "mountain-spine": "Mountain Spine is a distance-band Region Archetype partitioner around a wavy axis for WorldGen 4.0 Macro Worlds. It generates no mountain or elevation terrain.",
  coastline: "Coastline is a band Region Archetype partitioner split by a wavy boundary for WorldGen 4.0 Macro Worlds. It performs no land/sea classification and generates no coast terrain.",
  "crater-world": "Crater World is a periodic concentric-motif Region Archetype partitioner for WorldGen 4.0 Macro Worlds. It tiles a repeating motif and generates no crater terrain."
});

export function standardWorldArchitectureDefinitions() {
  return ARCHITECTURES.map((kind, index) => ({
    id: kind,
    name: title(kind),
    description: ARCHITECTURE_DESCRIPTIONS[kind],
    semanticRoles: ["world.architecture"],
    traits: ["universal", ["abstract", "geometric", "layered", "natural"][index % 4]],
    usage: { generator: false, modifier: false, composer: true },
    reuseScope: "universal",
    kind,
    minimumArchetypes: 2,
    maximumArchetypes: kind === "twin" ? 2 : 8,
    costClass: ["fractured", "voronoi-provinces"].includes(kind) ? "bounded" : "constant",
    params: { scale: 5 + index % 6 * 2 }
  }));
}

const COMPOSITION_SPECS = Object.freeze([
  ["old-world-continents", "continental", ["open-grassland", "forest-glades", "ridge-passes"]],
  ["island-realms", "archipelago", ["island-chain", "skyland-seed", "coral-coast"]],
  ["ring-civilizations", "ring", ["ring-city-v2", "concentric-citadels", "solar-ring-temple"]],
  ["radial-capitals", "radial", ["radial-city", "radial-road-network", "oracle-courts"]],
  ["great-watershed", "watershed", ["river-valley", "delta-confluence", "alpine-watershed"]],
  ["pilgrim-road", "linear-journey", ["trail-plains", "pilgrimage-route", "processional-sanctuaries"]],
  ["central-nexus", "hub-and-spoke", ["crystal-nexus", "infrastructure-corridors", "garden-districts"]],
  ["world-within-world", "nested", ["strata-rings", "liminal-labyrinth", "abstract-nexus"]],
  ["shattered-provinces", "fractured", ["fragmented-isles", "shattered-forum", "fractal-frontier"]],
  ["twin-horizons", "twin", ["void-clusters", "skyland-clusters"]],
  ["spiral-marches", "spiral", ["braided-trails", "crystal-spines", "organic-braid"]],
  ["grid-empires", "grid-provinces", ["axial-metropolis", "industrial-corridors", "terraced-villages"]],
  ["free-provinces", "voronoi-provinces", ["mosaic-pastures", "cedar-ravines", "sinkhole-country"]],
  ["mountain-kingdoms", "mountain-spine", ["folded-ridges", "ridgewall-forts", "stepwell-temples"]],
  ["endless-coast", "coastline", ["fjord-coast", "estuary-coast", "lakefront-hamlets"]],
  ["crater-nations", "crater-world", ["crater-basin", "stepped-caldera", "strata-basins"]],
  ["living-world", "continental", ["organic-seed", "forest-hamlet", "mycelial-veins"]],
  ["machine-world", "grid-provinces", ["industrial-seed", "megastructure-corridors", "infrastructure-clusters"]],
  ["dream-world", "spiral", ["abstract-braid", "liminal-frontier", "fractal-confluence"]],
  ["layered-world", "nested", ["strata-terraces", "megastructure-rings", "void-basins", "skyland-nexus"]]
]);

export function standardWorldCompositionDefinitions() {
  const available = new Set(worldgen4GeneratorDefinitions().map(entry => entry.id));
  const legacyAliases = new Set(["open-grassland", "forest-glades", "ridge-passes", "island-chain", "skyland-clusters", "coral-coast", "ring-city-v2", "solar-ring-temple", "radial-city", "radial-road-network", "river-valley", "alpine-watershed", "trail-plains", "pilgrimage-route", "fragmented-isles", "braided-trails", "crater-basin", "forest-hamlet"]);
  const substitutions = { "mycelial-veins": "organic-world-braid" };
  const result = COMPOSITION_SPECS.map(([id, architecture, generatorIds]) => ({
    id,
    name: title(id),
    description: `${title(id)} composes deterministic Region Archetype instances through the ${architecture} sampler.`,
    semanticRoles: ["world.composition"],
    traits: ["universal", "layered"],
    usage: { generator: false, modifier: false, composer: true },
    reuseScope: "universal",
    architecture,
    macroScale: 128,
    biomeScale: 32,
    regions: generatorIds.map((raw, index) => {
      const direct = substitutions[raw] || raw;
      const worldVariant = direct.replace(/^([a-z]+)-/, "$1-world-");
      const generator = available.has(direct) || legacyAliases.has(direct) ? direct : worldVariant;
      if (!available.has(generator) && !legacyAliases.has(generator)) throw new Error(`Standard World Composition references unknown generator: ${id} -> ${generator}`);
      return { id: `region-${index + 1}`, weight: 1 + index % 3, biomes: [{ generator, weight: 1 }] };
    })
  }));
  if (result.length !== 20) throw new Error(`Standard World Compositions must be 20, received ${result.length}`);
  return result;
}
