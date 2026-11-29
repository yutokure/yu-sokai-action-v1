import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  legacyModifierEffectKernel,
  standardWorldArchitectureDefinitions,
  standardWorldCompositionDefinitions,
  worldgen4GeneratorDefinitions,
  worldgen4ModifierDefinitions,
  worldgen4TemplateDefinitions
} from "./worldgen4-standard-content.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUTPUT = path.join(ROOT, "mods", "worldgen-biomes", "generators", "expansion.json");
const WORLDGEN4_OUTPUT = path.join(ROOT, "mods", "worldgen-biomes", "generators", "worldgen4.json");
const WORLDGEN4_MODIFIERS = path.join(ROOT, "mods", "worldgen-biomes", "generators", "modifier-worldgen4.json");
const WORLD_ARCHITECTURES = path.join(ROOT, "mods", "worldgen-biomes", "worlds", "architectures.json");
const WORLD_COMPOSITIONS = path.join(ROOT, "mods", "worldgen-biomes", "worlds", "compositions.json");
const MANIFEST = path.join(ROOT, "mods", "worldgen-biomes", "manifest.json");
const EXISTING_GENERATORS = path.join(ROOT, "mods", "worldgen-biomes", "generators", "worlds.json");
const EXISTING_MODIFIERS = path.join(ROOT, "mods", "worldgen-biomes", "generators", "modifiers.json");
const EXPANSION_MODIFIERS = path.join(ROOT, "mods", "worldgen-biomes", "generators", "modifier-expansion.json");
const TEMPLATES = path.join(ROOT, "mods", "worldgen-biomes", "generators", "templates.json");
const STANDARD_PALETTE = path.join(ROOT, "mods", "worldgen-biomes", "realms", "standard-palette.json");
const STANDARD_ASSETS = path.join(ROOT, "mods", "worldgen-biomes", "realms", "standard-assets.json");

const CLASSIFICATION = Object.freeze({
  primitive: Object.freeze({ role: "independent", roleBasis: "novel-kernel" }),
  preset: Object.freeze({ role: "preset", roleBasis: "parameter-specialization" }),
  composition: Object.freeze({ role: "composition", roleBasis: "multi-system-composition" }),
  meta: Object.freeze({ role: "meta", roleBasis: "catalog-orchestration" })
});
const ROLE_BASIS_BY_ROLE = Object.freeze(Object.fromEntries(Object.values(CLASSIFICATION).map(value => [value.role, value.roleBasis])));

// Classification is selected explicitly for each semantic design below. Array position is never consulted.
const primitive = (id, name, params = {}, tags = []) => ({ id, name, classification: "primitive", params, tags });
const preset = (id, name, params = {}, tags = []) => ({ id, name, classification: "preset", params, tags });
const composition = (id, name, params = {}, tags = []) => ({ id, name, classification: "composition", params, tags });

const FAMILIES = Object.freeze([
  {
    family: "archipelago", kind: "archipelago-family", scene: "wetland",
    defaults: { floor: "surface-grass", secondaryFloor: "surface-riverbank", wall: "wall-coral", waterWall: "surface-deep-water-as-wall", routeSpacing: 48, islandSpacing: 28, islandRadius: 8 },
    entries: [
      primitive("island-chain", "Island Chain", { islandStretch: 1.8, islandSpacing: 25 }, ["islands", "implement-first"]),
      primitive("stepping-stone-isles", "Stepping-Stone Isles", { islandRadius: 4.5, islandSpacing: 18, fragmentation: .05 }, ["small-islands"]),
      composition("forest-archipelago", "Forest Archipelago", { floor: "surface-forest-floor", wall: "surface-dense-forest-as-wall", islandRadius: 9, decoration: "core:decor-moss-patch", decorationDensity: .12 }, ["forest"]),
      composition("cave-archipelago", "Cave Archipelago", { floor: "surface-rough-rock", secondaryFloor: "surface-gravel", wall: "wall-cave-rock", islandRadius: 10, fragmentation: .24 }, ["cave"]),
      composition("glacier-archipelago", "Glacier Archipelago", { floor: "surface-snow", secondaryFloor: "surface-ice", wall: "wall-ice", islandRadius: 9, fragmentation: .18 }, ["cold"]),
      composition("mangrove-archipelago", "Mangrove Archipelago", { floor: "surface-mud", secondaryFloor: "surface-swamp", wall: "wall-root", islandStretch: .7, decoration: "core:decor-reed-clump", decorationDensity: .16 }, ["wetland"]),
      composition("void-archipelago", "Void Archipelago", { floor: "surface-polished-stone", secondaryFloor: "surface-metal-floor", wall: "wall-crystal", islandSpacing: 35, islandRadius: 7, fragmentation: .32 }, ["void"]),
      preset("skyland-clusters", "Skyland Clusters", { floor: "surface-grass", secondaryFloor: "surface-rough-rock", wall: "wall-cliff-rock", islandSpacing: 42, islandRadius: 11, islandStretch: 1.25 }, ["skyland"]),
      composition("coral-islands", "Coral Islands", { floor: "surface-sand", secondaryFloor: "surface-shallow-water", wall: "wall-coral", islandSpacing: 23, islandRadius: 7, decoration: "core:decor-pebble-cluster" }, ["coral"]),
      composition("river-islands", "River Islands", { floor: "surface-riverbank", secondaryFloor: "surface-grass", wall: "surface-river-as-wall", islandStretch: 2.2, islandSpacing: 30 }, ["river"]),
      composition("ember-islands", "Ember Islands", { floor: "surface-ash", secondaryFloor: "surface-barren-ground", wall: "surface-lava-as-wall", islandRadius: 7, fragmentation: .2, decoration: "core:decor-ash-pile" }, ["volcanic"]),
      primitive("fragmented-isles", "Fragmented Isles", { islandSpacing: 31, islandRadius: 8, fragmentation: .5, islandStretch: .85 }, ["fragmented"])
    ]
  },
  {
    family: "basin", kind: "basin-family", scene: "openland",
    defaults: { floor: "surface-grass", secondaryFloor: "surface-dirt", wall: "wall-earth-bank", routeSpacing: 48, basinSpacing: 58, basinRadius: 18, rimWidth: 3 },
    entries: [
      preset("wildflower-basin", "Wildflower Basin", { decoration: "core:decor-wildflower-cluster", decorationDensity: .19, basinRadius: 21 }, ["flowers"]),
      composition("giant-tree-basin", "Giant Tree Basin", { floor: "surface-forest-floor", secondaryFloor: "surface-moss", wall: "wall-root", centerWall: true, centerRadius: 5, decoration: "core:decor-moss-patch" }, ["forest"]),
      preset("snow-basin", "Snow Basin", { floor: "surface-snow", secondaryFloor: "surface-ice", wall: "wall-ice", basinSpacing: 66 }, ["cold"]),
      preset("salt-basin", "Salt Basin", { floor: "surface-barren-ground", secondaryFloor: "surface-sand", wall: "wall-sandstone", rimRoughness: 3 }, ["dryland"]),
      composition("networked-oasis-basin", "Networked Oasis Basin", { floor: "surface-sand", secondaryFloor: "surface-riverbank", wall: "surface-shallow-water-as-wall", basinSpacing: 49, basinRadius: 14, centerWall: true, centerRadius: 3 }, ["oasis"]),
      primitive("crater-basin", "Crater Basin", { floor: "surface-rough-rock", secondaryFloor: "surface-ash", wall: "wall-volcanic", basinRadius: 22, rimWidth: 5, rimRoughness: 12 }, ["crater", "implement-first"]),
      preset("mud-basin", "Mud Basin", { floor: "surface-grass", secondaryFloor: "surface-mud", wall: "wall-earth-bank", basinSpacing: 43, decoration: "core:decor-reed-clump" }, ["wetland"]),
      composition("lake-basin", "Lake Basin", { floor: "surface-grass", secondaryFloor: "surface-riverbank", wall: "surface-deep-water-as-wall", centerWall: true, centerRadius: 7, basinRadius: 24 }, ["lake"]),
      composition("caldera-basin", "Caldera Basin", { floor: "surface-ash", secondaryFloor: "surface-rough-rock", wall: "surface-lava-as-wall", centerWall: true, centerRadius: 8, basinRadius: 23, rimWidth: 4 }, ["volcanic"]),
      primitive("concentric-basin", "Concentric Basin", { basinSpacing: 76, basinRadius: 27, rimWidth: 2, centerWall: true, centerRadius: 11, rimRoughness: 1 }, ["concentric"])
    ]
  },
  {
    family: "coast", kind: "coast-family", scene: "wetland",
    defaults: { floor: "surface-grass", secondaryFloor: "surface-riverbank", wall: "wall-earth-bank", waterWall: "surface-deep-water-as-wall", routeSpacing: 48, shoreWidth: 4, meander: 13 },
    entries: [
      primitive("bay-coast", "Bay Coast", { inletStrength: 12, inletPeriod: 42, meander: 8 }, ["bay", "implement-first"]),
      primitive("cape-coast", "Cape Coast", { reverse: true, inletStrength: 9, inletPeriod: 35, coastOffset: -4 }, ["cape"]),
      primitive("inlet-coast", "Inlet Coast", { orientation: "vertical", inletStrength: 17, inletPeriod: 26, meander: 19 }, ["inlet"]),
      preset("tidal-flat", "Tidal Flat", { floor: "surface-mud", secondaryFloor: "surface-shallow-water", wall: "surface-deep-water-as-wall", shoreWidth: 11, meander: 7 }, ["tidal"]),
      preset("rocky-shore", "Rocky Shore", { floor: "surface-rough-rock", secondaryFloor: "surface-gravel", wall: "wall-cliff-rock", shoreWidth: 3, meander: 21 }, ["rocky"]),
      preset("sandy-shore", "Sandy Shore", { floor: "surface-grass", secondaryFloor: "surface-sand", wall: "surface-deep-water-as-wall", shoreWidth: 8 }, ["sand"]),
      preset("cliff-coast", "Cliff Coast", { floor: "surface-rough-rock", secondaryFloor: "surface-cliff", wall: "wall-cliff-rock", shoreWidth: 2, meander: 24 }, ["cliff"]),
      composition("kelp-coast", "Kelp Coast", { floor: "surface-mud", secondaryFloor: "surface-shallow-water", wall: "surface-deep-water-as-wall", orientation: "vertical", decoration: "core:decor-reed-clump", decorationDensity: .18 }, ["kelp"]),
      composition("coral-coast", "Coral Coast", { floor: "surface-sand", secondaryFloor: "surface-shallow-water", wall: "wall-coral", reverse: true, decoration: "core:decor-pebble-cluster" }, ["coral"]),
      primitive("liminal-coast", "Liminal Coast", { floor: "surface-concrete", secondaryFloor: "surface-asphalt", wall: "wall-concrete", orientation: "vertical", coastOffset: 7, meander: 0, shoreWidth: 1 }, ["liminal"])
    ]
  },
  {
    family: "road-network", kind: "road-network-family", scene: "openland",
    defaults: { floor: "surface-grass", secondaryFloor: "surface-trail", wall: "wall-earth-bank", routeSpacing: 48, roadSpacing: 34, roadWidth: 2, obstacleCoverage: .18 },
    entries: [
      preset("ancient-road-network", "Ancient Road Network", { floor: "surface-grass", secondaryFloor: "surface-cobblestone", topology: "branching", decoration: "core:decor-rubble" }, ["ancient"]),
      primitive("crossroads-region", "Crossroads Region", { topology: "grid", roadSpacing: 30, roadWidth: 3, obstacleCoverage: .1 }, ["crossroads", "implement-first"]),
      preset("abandoned-highway", "Abandoned Highway", { floor: "surface-barren-ground", secondaryFloor: "surface-asphalt", topology: "branching", roadSpacing: 45, roadWidth: 4, obstacleCoverage: .28 }, ["abandoned"]),
      preset("stone-causeway", "Stone Causeway", { floor: "surface-mud", secondaryFloor: "surface-polished-stone", wall: "surface-deep-water-as-wall", topology: "grid", roadSpacing: 52, roadWidth: 2 }, ["causeway"]),
      preset("caravan-route", "Caravan Route", { floor: "surface-sand", secondaryFloor: "surface-trail", wall: "wall-sandstone", topology: "branching", roadSpacing: 40 }, ["caravan"]),
      composition("pilgrimage-route", "Pilgrimage Route", { floor: "surface-grass", secondaryFloor: "surface-polished-stone", topology: "radial", spokes: 5, decoration: "core:decor-flower" }, ["pilgrimage"]),
      preset("haunted-road-network", "Haunted Road Network", { floor: "surface-forest-floor", secondaryFloor: "surface-cobblestone", wall: "wall-root", topology: "branching", obstacleCoverage: .34 }, ["haunted"]),
      preset("scorched-road-network", "Scorched Road Network", { floor: "surface-ash", secondaryFloor: "surface-paved-road", wall: "wall-volcanic", topology: "grid", obstacleCoverage: .24 }, ["scorched"]),
      primitive("inverted-roads", "Inverted Roads", { floor: "surface-polished-stone", secondaryFloor: "surface-metal-floor", wall: "wall-metal", topology: "inverted", roadSpacing: 28 }, ["inverted"]),
      primitive("braided-trails", "Braided Trails", { topology: "braided", roadSpacing: 37, roadWidth: 2, meander: 16 }, ["braided"]),
      primitive("radial-road-network", "Radial Road Network", { topology: "radial", roadSpacing: 27, spokes: 8, roadWidth: 1.5 }, ["radial"]),
      composition("mountain-pass-road", "Mountain Pass Road", { floor: "surface-rough-rock", secondaryFloor: "surface-trail", wall: "wall-cliff-rock", topology: "branching", roadSpacing: 56, obstacleCoverage: .48 }, ["mountain"])
    ]
  },
  {
    family: "settlement", kind: "settlement-family", scene: "structure",
    defaults: { floor: "surface-grass", secondaryFloor: "surface-wood-floor", wall: "wall-wood", routeSpacing: 48, blockSize: 24, buildingRate: .62, buildingMargin: 5 },
    entries: [
      primitive("rural-settlement", "Rural Settlement", { blockSize: 27, buildingRate: .48, squareRadius: 3 }, ["rural", "implement-first"]),
      composition("river-village", "River Village", { floor: "surface-riverbank", secondaryFloor: "surface-wood-floor", blockSize: 22, buildingRate: .55 }, ["river"]),
      composition("forest-hamlet", "Forest Hamlet", { floor: "surface-forest-floor", secondaryFloor: "surface-wood-floor", wall: "wall-root", blockSize: 30, buildingRate: .42, decoration: "core:decor-moss-patch" }, ["forest"]),
      composition("walled-village", "Walled Village", { floor: "surface-grass", secondaryFloor: "surface-cobblestone", wall: "wall-stone", buildingRate: .74, buildingMargin: 4 }, ["walled"]),
      preset("market-town", "Market Town", { floor: "surface-cobblestone", secondaryFloor: "surface-wood-floor", wall: "wall-brick", blockSize: 20, buildingRate: .7, squareRadius: 6 }, ["market"]),
      composition("mountain-settlement", "Mountain Settlement", { floor: "surface-rough-rock", secondaryFloor: "surface-cobblestone", wall: "wall-cliff-rock", blockSize: 26, buildingRate: .52 }, ["mountain"]),
      composition("oasis-settlement", "Oasis Settlement", { floor: "surface-sand", secondaryFloor: "surface-polished-stone", wall: "wall-sandstone", blockSize: 23, squareRadius: 5 }, ["oasis"]),
      composition("coastal-settlement", "Coastal Settlement", { floor: "surface-sand", secondaryFloor: "surface-wood-floor", wall: "wall-wood", blockSize: 19, buildingRate: .66 }, ["coastal"]),
      composition("swamp-settlement", "Swamp Settlement", { floor: "surface-mud", secondaryFloor: "surface-wood-floor", wall: "wall-root", blockSize: 21, buildingRate: .5 }, ["swamp"]),
      composition("ruined-settlement", "Ruined Settlement", { floor: "surface-gravel", secondaryFloor: "surface-cobblestone", wall: "wall-ruin", buildingRate: .38, decoration: "core:decor-rubble", decorationDensity: .16 }, ["ruined"]),
      composition("underground-settlement", "Underground Settlement", { floor: "surface-rough-rock", secondaryFloor: "surface-wood-floor", wall: "wall-cave-rock", blockSize: 18, buildingRate: .75 }, ["underground"]),
      primitive("ring-settlement", "Ring Settlement", { blockSize: 32, buildingRate: .8, buildingMargin: 7, squareRadius: 7 }, ["ring"])
    ]
  },
  {
    family: "city", kind: "city-family", scene: "structure",
    defaults: { floor: "surface-cobblestone", secondaryFloor: "surface-paved-road", wall: "wall-brick", routeSpacing: 48, blockSize: 18, roadWidth: 2, buildingInset: 4, courtyardSize: 2 },
    entries: [
      primitive("organic-medieval-city", "Organic Medieval City", { topology: "broken-grid", blockSize: 19, roadWidth: 2.5, courtyardSize: 1 }, ["medieval", "implement-first"]),
      primitive("radial-city", "Radial City", { topology: "radial", blockSize: 21, spokes: 7, roadWidth: 2 }, ["radial"]),
      primitive("ring-city-v2", "Ring City", { topology: "ring", blockSize: 17, roadWidth: 2.5 }, ["ring"]),
      composition("canal-city", "Canal City", { topology: "canal", floor: "surface-cobblestone", secondaryFloor: "surface-polished-stone", wall: "wall-canal", blockSize: 22, meander: 9 }, ["canal"]),
      primitive("layered-city", "Layered City", { topology: "ring", blockSize: 12, roadWidth: 1, courtyardSize: 3 }, ["layered"]),
      primitive("broken-grid-city-v2", "Broken Grid City", { topology: "broken-grid", blockSize: 16, roadWidth: 3 }, ["broken-grid"]),
      composition("fortress-city", "Fortress City", { topology: "radial", wall: "wall-stone", blockSize: 24, spokes: 6, buildingInset: 3 }, ["fortress"]),
      composition("underground-city", "Underground City", { topology: "grid", floor: "surface-rough-rock", secondaryFloor: "surface-cobblestone", wall: "wall-cave-rock", blockSize: 20 }, ["underground"]),
      composition("buried-city", "Buried City", { topology: "broken-grid", floor: "surface-sand", secondaryFloor: "surface-cobblestone", wall: "wall-ruin", blockSize: 17 }, ["buried"]),
      primitive("empty-plaza-network", "Empty Plaza Network", { topology: "grid", floor: "surface-concrete", secondaryFloor: "surface-polished-stone", wall: "wall-concrete", courtyardSize: 5, blockSize: 25 }, ["plaza"]),
      primitive("liminal-offices", "Liminal Offices", { topology: "grid", floor: "surface-concrete", secondaryFloor: "surface-asphalt", wall: "wall-concrete", blockSize: 11, roadWidth: 1, courtyardSize: 0 }, ["liminal"]),
      primitive("mega-corridor-city", "Mega Corridor City", { topology: "broken-grid", floor: "surface-metal-floor", secondaryFloor: "surface-concrete", wall: "wall-metal", blockSize: 36, roadWidth: 5, buildingInset: 8 }, ["mega-corridor"])
    ]
  },
  {
    family: "fortress", kind: "fortress-family", scene: "structure",
    defaults: { floor: "surface-cobblestone", secondaryFloor: "surface-polished-stone", wall: "wall-stone", routeSpacing: 48, fortressSpacing: 64, radius: 24, rings: 2, wallWidth: 2 },
    entries: [
      primitive("citadel", "Citadel", { rings: 1, radius: 21, wallWidth: 3 }, ["citadel", "implement-first"]),
      primitive("double-ring-fortress", "Double-Ring Fortress", { rings: 2, radius: 26, wallWidth: 2 }, ["double-ring"]),
      primitive("star-fortress", "Star Fortress", { rings: 1, radius: 24, starPoints: 5, wallWidth: 1.5 }, ["star"]),
      primitive("hill-fortress", "Hill Fortress", { floor: "surface-rough-rock", secondaryFloor: "surface-cobblestone", rings: 2, radius: 20, fortressSpacing: 58 }, ["hill"]),
      composition("river-fortress", "River Fortress", { floor: "surface-riverbank", secondaryFloor: "surface-cobblestone", wall: "wall-canal", shape: "square", rings: 2, radius: 22 }, ["river"]),
      composition("border-fortress-network", "Border Fortress Network", { shape: "square", rings: 1, radius: 28, fortressSpacing: 72, wallWidth: 2 }, ["border"]),
      preset("ice-fortress", "Ice Fortress", { floor: "surface-snow", secondaryFloor: "surface-ice", wall: "wall-ice", rings: 3, radius: 25 }, ["cold"]),
      preset("shadow-citadel", "Shadow Citadel", { floor: "surface-rough-rock", secondaryFloor: "surface-polished-stone", wall: "wall-ruin", rings: 2, radius: 23, wallWidth: 3 }, ["shadow"]),
      preset("infernal-fortress", "Infernal Fortress", { floor: "surface-ash", secondaryFloor: "surface-rough-rock", wall: "wall-volcanic", rings: 3, radius: 27 }, ["infernal"]),
      composition("sky-citadel", "Sky Citadel", { floor: "surface-polished-stone", secondaryFloor: "surface-grass", wall: "wall-cliff-rock", shape: "square", rings: 2, fortressSpacing: 80, radius: 29 }, ["skyland"])
    ]
  },
  {
    family: "temple", kind: "temple-family", scene: "structure",
    defaults: { floor: "surface-cobblestone", secondaryFloor: "surface-polished-stone", wall: "wall-stone", routeSpacing: 48, templeSpacing: 54, axisWidth: 2, courtyardRadius: 12, rings: 2, wallWidth: 1.5 },
    entries: [
      primitive("temple-axis", "Temple Axis", { crossAxis: false, rings: 1, courtyardRadius: 15, axisWidth: 3 }, ["axis", "implement-first"]),
      primitive("temple-complex", "Temple Complex", { crossAxis: true, rings: 3, courtyardRadius: 17, templeSpacing: 68 }, ["complex"]),
      primitive("courtyard-temple", "Courtyard Temple", { shape: "courtyard", rings: 1, courtyardRadius: 14, axisWidth: 2 }, ["courtyard"]),
      primitive("solar-ring-temple", "Solar Ring Temple", { rings: 4, courtyardRadius: 20, templeSpacing: 76, axisWidth: 1 }, ["solar", "ring"]),
      preset("buried-temple", "Buried Temple", { floor: "surface-sand", secondaryFloor: "surface-cobblestone", wall: "wall-ruin", rings: 2, courtyardRadius: 13 }, ["buried"]),
      preset("frozen-temple", "Frozen Temple", { floor: "surface-snow", secondaryFloor: "surface-ice", wall: "wall-ice", shape: "courtyard", courtyardRadius: 16 }, ["frozen"]),
      composition("sunken-temple", "Sunken Temple", { floor: "surface-mud", secondaryFloor: "surface-shallow-water", wall: "wall-canal", rings: 3, courtyardRadius: 15 }, ["sunken"]),
      preset("overgrown-temple", "Overgrown Temple", { floor: "surface-forest-floor", secondaryFloor: "surface-moss", wall: "wall-root", shape: "courtyard", decoration: "core:decor-moss-patch", decorationDensity: .14 }, ["overgrown"]),
      preset("infernal-temple", "Infernal Temple", { floor: "surface-ash", secondaryFloor: "surface-rough-rock", wall: "wall-volcanic", rings: 3, courtyardRadius: 18 }, ["infernal"]),
      composition("crystal-cathedral", "Crystal Cathedral", { floor: "surface-polished-stone", secondaryFloor: "surface-rough-rock", wall: "wall-crystal", shape: "courtyard", rings: 2, templeSpacing: 72, courtyardRadius: 22 }, ["crystal"])
    ]
  },
  {
    family: "ruin", kind: "ruin-family", scene: "structure",
    defaults: { floor: "surface-gravel", secondaryFloor: "surface-cobblestone", wall: "wall-ruin", routeSpacing: 48, blockSize: 20, wallDensity: .48, erosion: .35, inset: 4, decoration: "core:decor-rubble", decorationDensity: .12 },
    entries: [
      primitive("multi-era-ruin", "Multi-Era Ruin", { blockSize: 23, wallDensity: .7, erosion: .42, strataScale: 41, monuments: true }, ["multi-era", "implement-first"]),
      preset("broken-palace", "Broken Palace", { floor: "surface-polished-stone", secondaryFloor: "surface-cobblestone", blockSize: 28, inset: 6, monuments: true, monumentRadius: 5 }, ["palace"]),
      composition("buried-ruin-city", "Buried Ruin City", { floor: "surface-sand", secondaryFloor: "surface-cobblestone", blockSize: 16, wallDensity: .55, erosion: .58 }, ["buried", "city"]),
      composition("forest-swallowed-city", "Forest-Swallowed City", { floor: "surface-forest-floor", secondaryFloor: "surface-moss", wall: "wall-root", blockSize: 18, erosion: .63, decoration: "core:decor-moss-patch", decorationDensity: .2 }, ["forest", "city"]),
      composition("flooded-ruin-network", "Flooded Ruin Network", { floor: "surface-mud", secondaryFloor: "surface-shallow-water", wall: "wall-canal", blockSize: 21, wallDensity: .38, erosion: .46 }, ["flooded"]),
      composition("crater-ruins", "Crater Ruins", { floor: "surface-ash", secondaryFloor: "surface-rough-rock", wall: "wall-volcanic", blockSize: 25, erosion: .31, monuments: true }, ["crater"]),
      composition("ruin-archipelago", "Ruin Archipelago", { floor: "surface-riverbank", secondaryFloor: "surface-cobblestone", wall: "wall-canal", blockSize: 14, wallDensity: .3, erosion: .7 }, ["archipelago"]),
      primitive("fragmented-monument-field", "Fragmented Monument Field", { blockSize: 31, wallDensity: .2, erosion: .72, monuments: true, monumentRadius: 4 }, ["monuments"]),
      primitive("archaeological-strata", "Archaeological Strata", { blockSize: 12, wallDensity: .64, erosion: .49, strataScale: 11, inset: 3 }, ["strata"])
    ]
  }
]);

const MODIFIER_GROUPS = Object.freeze([
  { family: "surface", stage: "surface", changesCollision: false, changesWalkability: false, maxCoverage: .65, minimumScore: .025, channels: ["materials", "decorations"], entries: [
    ["snow-covered", "Snow-Covered"], ["sandy", "Sandy"], ["mossy", "Mossy"], ["muddy", "Muddy"],
    ["obsidianized", "Obsidianized"], ["charred", "Charred"], ["salt-crusted", "Salt-Crusted"], ["rime-coated", "Rime-Coated"]
  ] },
  { family: "structural", stage: "topology", changesCollision: true, changesWalkability: true, maxCoverage: .55, minimumScore: .001, channels: ["collision", "walkability", "topology"], entries: [
    ["more-loops", "More Loops"], ["fewer-loops", "Fewer Loops"], ["branching", "Branching"], ["fragmented", "Fragmented"],
    ["centralized", "Centralized"], ["ring-shaped", "Ring-Shaped"], ["radial", "Radial"], ["linearized", "Linearized"],
    ["widened", "Widened"], ["narrowed", "Narrowed"], ["giant-chambers", "Giant Chambers"], ["dense-rooms", "Dense Rooms"],
    ["sparse-rooms", "Sparse Rooms"], ["broken-corridors", "Broken Corridors"], ["extra-shortcuts", "Extra Shortcuts"], ["dead-end-heavy", "Dead-End Heavy"]
  ] },
  { family: "ecology", stage: "surface", changesCollision: false, changesWalkability: false, maxCoverage: .48, minimumScore: .02, channels: ["materials", "decorations"], entries: [
    ["rootbound", "Rootbound"], ["mushroom-infested", "Mushroom-Infested"], ["thorny", "Thorny"], ["coral-grown", "Coral-Grown"],
    ["kelp-grown", "Kelp-Grown"], ["fungal", "Fungal"], ["dead-vegetation", "Dead Vegetation"], ["blooming", "Blooming"]
  ] },
  { family: "age", stage: "surface", changesCollision: false, changesWalkability: false, maxCoverage: .52, minimumScore: .02, channels: ["materials", "decorations"], entries: [
    ["abandoned", "Abandoned"], ["ancient", "Ancient"], ["rebuilt", "Rebuilt"], ["war-damaged", "War-Damaged"],
    ["excavated", "Excavated"], ["buried", "Buried"], ["fire-damaged", "Fire-Damaged"], ["repurposed", "Repurposed"]
  ] }
]);

export function worldgenModifierExpansionDefinitions() {
  const definitions = MODIFIER_GROUPS.flatMap(group => group.entries.map(([id, name], index) => ({
    id,
    name,
    description: group.family === "structural"
      ? `${name} changes normalized topology controls before generation.`
      : `${name} applies a deterministic safe ${group.family} treatment after generation.`,
    tags: [group.family, "modifier-v2"],
    family: group.family,
    kind: id,
    params: group.family === "structural" ? { strength: .4 + index % 4 * .12 } : { coverage: .24 + index % 4 * .06 },
    appliesToFamilies: ["openland", "forest", "cave", "hydrology", "highland", "structure", "archipelago", "basin", "coast", "road-network", "settlement", "city", "fortress", "temple", "ruin"],
    requiredSemantics: [],
    changesCollision: group.changesCollision,
    changesWalkability: group.changesWalkability,
    maxCoverage: group.maxCoverage,
    stage: group.stage,
    eligibleFor: ["random-biome", "chaos-biome"],
    effectMetric: { minimumScore: group.minimumScore, maximumScore: .75, channels: group.channels }
  })));
  if (definitions.length !== 40) throw new Error(`WorldGen modifier expansion must contain 40 modifiers, received ${definitions.length}`);
  return definitions;
}

export function worldgenTemplateDefinitions() {
  const families = ["openland", "forest", "cave", "hydrology", "highland", "structure", ...FAMILIES.map(group => group.family)];
  return families.map(family => ({
    id: `${family}-template`, name: `${family} Generator Template`,
    semanticRoles: ["generator.primitive"], traits: ["universal", family === "structure" || ["road-network", "settlement", "city", "fortress", "temple", "ruin"].includes(family) ? "structure" : "natural"],
    usage: { generator: true, modifier: true, composer: true }, reuseScope: "universal",
    family, kind: `${family}-family`, defaults: {}, requiredSlots: ["floor", "wall"],
    profile: { regionSafe: true, modifierSafe: true, providedMasks: ["protected-route"], costClass: "medium" }
  }));
}

function standardPaletteDefinition() {
  const floorIds = ["surface-grass", "surface-dirt", "surface-forest-floor", "surface-moss", "surface-sand", "surface-gravel", "surface-rough-rock", "surface-snow", "surface-ice", "surface-cobblestone", "surface-polished-stone"];
  const wallIds = ["wall-earth-bank", "wall-root", "wall-cave-rock", "wall-cliff-rock", "wall-sandstone", "wall-stone", "wall-brick", "wall-ice", "wall-ruin"];
  const metadata = { semanticRoles: ["surface.floor", "barrier.wall"], traits: ["universal", "natural", "structure"], usage: { generator: true, modifier: true, composer: true }, reuseScope: "universal" };
  return {
    id: "standard-palette", name: "Yu Standard Palette", ...metadata,
    slots: {
      floor: floorIds.map(member => ({ type: "materialSet", resource: "yu-standard-tiles:standard-materials", member })),
      "secondary-floor": floorIds.slice(1).map(member => ({ type: "materialSet", resource: "yu-standard-tiles:standard-materials", member })),
      wall: wallIds.map(member => ({ type: "materialSet", resource: "yu-standard-tiles:standard-materials", member })),
      "secondary-wall": wallIds.slice(1).map(member => ({ type: "materialSet", resource: "yu-standard-tiles:standard-materials", member })),
      "natural-barrier": ["wall-earth-bank", "wall-root", "wall-cliff-rock", "wall-cave-rock"].map(member => ({ type: "materialSet", resource: "yu-standard-tiles:standard-materials", member })),
      water: ["surface-shallow-water", "surface-deep-water-as-wall"].map(member => ({ type: "materialSet", resource: "yu-standard-tiles:standard-materials", member })),
      "visual-scene": [{ type: "visualScene", resource: "yu-standard-tiles:standard" }]
    }
  };
}

function definition(group, entry) {
  const classification = CLASSIFICATION[entry.classification];
  if (!classification) throw new Error(`unknown semantic classification: ${entry.id}`);
  const profileEligibility = entry.classification === "composition"
    ? ["chaos-biome", "biome-composer"]
    : ["random-biome", "chaos-biome", "biome-composer"];
  return {
    id: entry.id,
    name: entry.name,
    description: `${entry.name} uses the ${group.kind} topology kernel; role is assigned from its semantic design, never catalog position.`,
    tags: [group.family, ...entry.tags, entry.classification],
    ...classification,
    family: group.family,
    class: "region",
    capabilities: ["chunked", "region"],
    space: { mode: "chunked", chunkSize: 32 },
    kind: group.kind,
    params: { ...group.defaults, ...entry.params, signature: entry.id },
    profile: {
      topologyTags: [group.family, ...entry.tags.filter(tag => tag !== "implement-first")].slice(0, 12),
      playStyle: group.family === "archipelago" ? ["island-like", "branching"]
        : ["road-network", "city", "settlement"].includes(group.family) ? ["branching", "loop-heavy"]
          : ["fortress", "temple"].includes(group.family) ? ["hub", "chokepoint"]
            : group.family === "ruin" ? ["hybrid", "branching"] : ["open", "chokepoint"],
      eligibleFor: profileEligibility,
      regionSafe: true,
      modifierSafe: true,
      requiredSemantics: [],
      providedMasks: ["protected-route", group.family],
      costClass: entry.classification === "composition" ? "heavy" : "medium"
    },
    visualScene: group.scene
  };
}

export function worldgenExpansionDefinitions() {
  const result = FAMILIES.flatMap(group => group.entries.map(entry => definition(group, entry)));
  if (result.length !== 97) throw new Error(`WorldGen expansion must contain 97 generators, received ${result.length}`);
  const ids = new Set(result.map(entry => entry.id));
  if (ids.size !== result.length) throw new Error("WorldGen expansion has duplicate ids");
  return result;
}

async function preserveAuthoredGeneratorMetadata(file, definitions) {
  const authored = JSON.parse(await readFile(file, "utf8").catch(error => {
    if (error.code === "ENOENT") return "[]";
    throw error;
  }));
  const authoredById = new Map(authored.map(generator => [generator.id, generator]));
  for (const generator of definitions) {
    const previous = authoredById.get(generator.id);
    if (!previous) continue;
    if (Object.hasOwn(previous, "visualScene")) generator.visualScene = previous.visualScene;
    if (Object.hasOwn(previous, "semanticFeatures")) generator.semanticFeatures = previous.semanticFeatures;
  }
}

export async function writeWorldgenExpansion({ root = ROOT } = {}) {
  const underRoot = absolutePath => path.join(root, path.relative(ROOT, absolutePath));
  const output = underRoot(OUTPUT);
  const worldgen4Output = underRoot(WORLDGEN4_OUTPUT);
  const worldgen4ModifiersPath = underRoot(WORLDGEN4_MODIFIERS);
  const worldArchitecturesPath = underRoot(WORLD_ARCHITECTURES);
  const worldCompositionsPath = underRoot(WORLD_COMPOSITIONS);
  const manifestPath = underRoot(MANIFEST);
  const existingGeneratorsPath = underRoot(EXISTING_GENERATORS);
  const existingModifiersPath = underRoot(EXISTING_MODIFIERS);
  const expansionModifiersPath = underRoot(EXPANSION_MODIFIERS);
  const templatesPath = underRoot(TEMPLATES);
  const standardPalettePath = underRoot(STANDARD_PALETTE);
  const standardAssetsPath = underRoot(STANDARD_ASSETS);
  const definitions = worldgenExpansionDefinitions();
  await preserveAuthoredGeneratorMetadata(output, definitions);
  await mkdir(path.dirname(output), { recursive: true });
  await writeFile(output, `${JSON.stringify(definitions, null, 2)}\n`);
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  const existing = JSON.parse(await readFile(existingGeneratorsPath, "utf8")).map(generator => ({
    ...generator,
    roleBasis: ROLE_BASIS_BY_ROLE[generator.role || "independent"] || "novel-kernel"
  }));
  for (const generator of existing) if (["random-biome", "chaos-biome"].includes(generator.id)) {
    const { candidateIds: _discardedCompatibilityList, ...params } = generator.params || {};
    generator.params = params;
  }
  await writeFile(existingGeneratorsPath, `${JSON.stringify(existing, null, 2)}\n`);
  const existingModifiers = JSON.parse(await readFile(existingModifiersPath, "utf8")).map(modifier => ({
    ...modifier,
    effectKernel: legacyModifierEffectKernel(modifier),
    effectMetric: modifier.effectMetric || {
      minimumScore: modifier.kind === "darkened" ? .02 : .01,
      maximumScore: .8,
      channels: modifier.kind === "darkened" ? ["visual"]
        : modifier.changesCollision ? ["collision", "walkability", "materials"] : ["materials", "decorations"]
    }
  }));
  const expansionModifiers = worldgenModifierExpansionDefinitions().map(modifier => ({ ...modifier, effectKernel: legacyModifierEffectKernel(modifier) }));
  const worldgen4Generators = worldgen4GeneratorDefinitions();
  await preserveAuthoredGeneratorMetadata(worldgen4Output, worldgen4Generators);
  const worldgen4Modifiers = worldgen4ModifierDefinitions();
  const templates = [...worldgenTemplateDefinitions(), ...worldgen4TemplateDefinitions()];
  const architectures = standardWorldArchitectureDefinitions();
  const worldCompositions = standardWorldCompositionDefinitions();
  await writeFile(existingModifiersPath, `${JSON.stringify(existingModifiers, null, 2)}\n`);
  await writeFile(expansionModifiersPath, `${JSON.stringify(expansionModifiers, null, 2)}\n`);
  await writeFile(worldgen4Output, `${JSON.stringify(worldgen4Generators, null, 2)}\n`);
  await writeFile(worldgen4ModifiersPath, `${JSON.stringify(worldgen4Modifiers, null, 2)}\n`);
  await writeFile(templatesPath, `${JSON.stringify(templates, null, 2)}\n`);
  await mkdir(path.dirname(worldArchitecturesPath), { recursive: true });
  await writeFile(worldArchitecturesPath, `${JSON.stringify(architectures, null, 2)}\n`);
  await writeFile(worldCompositionsPath, `${JSON.stringify(worldCompositions, null, 2)}\n`);
  await mkdir(path.dirname(standardPalettePath), { recursive: true });
  await writeFile(standardPalettePath, `${JSON.stringify([standardPaletteDefinition()], null, 2)}\n`);
  await writeFile(standardAssetsPath, `${JSON.stringify([{
    id: "standard-assets", name: "Yu Standard Semantic Assets", semanticRoles: ["surface.floor", "barrier.wall", "scene.visual"],
    traits: ["universal", "natural", "structure"], usage: { generator: true, modifier: true, composer: true }, reuseScope: "universal",
    members: [{ type: "materialSet", resource: "yu-standard-tiles:standard-materials" }, { type: "visualScene", resource: "yu-standard-tiles:standard" }]
  }], null, 2)}\n`);
  manifest.minimumRuntime = "4.0.0";
  manifest.version = "0.3.0";
  manifest.name = "WorldGen 4.0 Biome & World Architecture Library";
  manifest.description = "336 standalone Standard Palette generators, 78 measured modifiers, 27 family kernels, 16 pure World Architectures, and 20 Standard World Compositions. Fantasy remains an optional one-way dependency outside this pack.";
  manifest.features = [...new Set([
    ...(manifest.features || []),
    "worldgen-family-kernels-v2",
    "terrain-modifiers-v2",
    "resource-federation-v1",
    "catalog-recipes-v1",
    "modifier-kernels-v1",
    "cross-realm-palette-v1",
    "world-composition-v1"
  ])];
  manifest.content.generators = ["generators/worlds.json", "generators/expansion.json", "generators/worldgen4.json"];
  manifest.content.modifiers = ["generators/modifiers.json", "generators/modifier-expansion.json", "generators/modifier-worldgen4.json"];
  manifest.content.generatorTemplates = "generators/templates.json";
  manifest.content.palettes = "realms/standard-palette.json";
  manifest.content.assetCollections = "realms/standard-assets.json";
  manifest.content.worldArchitectures = "worlds/architectures.json";
  manifest.content.worldCompositions = "worlds/compositions.json";
  manifest.exports.generator = [...existing, ...definitions, ...worldgen4Generators].map(entry => entry.id);
  manifest.exports.modifier = [...existingModifiers, ...expansionModifiers, ...worldgen4Modifiers].map(entry => entry.id);
  manifest.exports.generatorTemplate = templates.map(entry => entry.id);
  manifest.exports.palette = ["standard-palette"];
  manifest.exports.assetCollection = ["standard-assets"];
  manifest.exports.worldArchitecture = architectures.map(entry => entry.id);
  manifest.exports.worldComposition = worldCompositions.map(entry => entry.id);
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  return {
    output: path.relative(root, output).replaceAll("\\", "/"),
    generators: definitions.length + worldgen4Generators.length,
    totalGenerators: manifest.exports.generator.length,
    modifiers: expansionModifiers.length + worldgen4Modifiers.length,
    totalModifiers: manifest.exports.modifier.length,
    generatorTemplates: templates.length,
    worldArchitectures: architectures.length,
    worldCompositions: worldCompositions.length
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) console.log(JSON.stringify(await writeWorldgenExpansion(), null, 2));
