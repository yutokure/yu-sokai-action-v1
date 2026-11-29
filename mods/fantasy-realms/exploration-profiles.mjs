import { WORLD_CARDS } from "./world-cards.mjs";

const NATURAL_DEFAULTS = Object.freeze({
  forest: { scale: 38, openness: .53, warp: .9, roughness: .53, landmarkRate: .3 },
  meadow: { scale: 48, openness: .73, warp: .65, roughness: .25, landmarkRate: .22 },
  dunes: { scale: 56, openness: .75, warp: .50, roughness: .26, aspect: 2.3, landmarkRate: .22 },
  marsh: { scale: 34, openness: .47, warp: 1, roughness: .64, aspect: 1.4, landmarkRate: .24 },
  caves: { scale: 30, openness: .52, warp: .75, roughness: .66, landmarkRate: .36 },
  islands: { scale: 48, openness: .50, warp: .76, roughness: .44, landmarkRate: .38 },
  voronoi: { scale: 43, openness: .63, warp: .87, roughness: .42, landmarkRate: .31 },
  fractured: { scale: 35, openness: .49, warp: .62, roughness: .66, aspect: 1.7, landmarkRate: .27 }
});

const natural = (type, overrides = {}) => ({ natural: type, ...NATURAL_DEFAULTS[type], ...overrides });
const rings = (ringShape, ringCount, overrides = {}) => ({ ringShape, ringCount, layout: "radial", ...overrides });
const axis = (regionSize, passageWidth, branches, overrides = {}) => ({ layout: "axial", regionSize, passageWidth, branches, ...overrides });
const maze = (cells, loopChance, overrides = {}) => ({ cells, loopChance, ...overrides });

// Profile dimensions are in tiles. Passage width is a radius. The local
// grammar stays responsible for traversability, room and landmark placement.
const profiles = {
  sylvan: {
    "ancient-canopy": { regionSize: 86, passageWidth: 2.2, roomScale: 1.24, roughness: .70,
      naturalProfile: natural("forest", { scale: 62, openness: .50, landmarkRate: .36, aspect: 1.2 }) },
    "moonlit-glade": rings("circular", 3, { regionSize: 78, passageWidth: 2.1, roomScale: 1.23, roughness: .37,
      naturalProfile: natural("forest", { scale: 42, openness: .46, roughness: .32, landmarkRate: .38 }) }),
    "thorn-maze": maze(6, .28, { regionSize: 65, passageWidth: 1.95, roomScale: .91, roughness: .73,
      naturalProfile: natural("caves", { scale: 24, openness: .44, roughness: .86, warp: 1.15 }) }),
    "mushroom-cavern": { regionSize: 66, cells: 6, passageWidth: 1.8, roomScale: 1.09, roughness: .76,
      naturalProfile: natural("caves", { scale: 25, openness: .55, roughness: .80, landmarkRate: .52 }) },
    "faerie-road": axis(83, 2.25, 4, { loopChance: .22, roomScale: .95, roughness: .62 }),
    "elder-root-depths": { regionSize: 63, passageWidth: 1.65, roomScale: .93, roughness: .80, branches: 4,
      naturalProfile: natural("fractured", { scale: 29, openness: .44, roughness: .89, warp: .94, aspect: 1.25 }) },
    "blossom-isles": { regionSize: 89, passageWidth: 1.8, roomScale: 1.16, roughness: .72, branches: 4,
      naturalProfile: natural("islands", { scale: 54, openness: .57, warp: .98, landmarkRate: .56 }) },
    "whispering-meadow": { regionSize: 87, passageWidth: 2.0, roomScale: 1.40, roughness: .49,
      naturalProfile: natural("meadow", { scale: 43, openness: .54, aspect: 1.7, warp: .88 }) },
    "sylvan-convergence": { regionSize: 94, members: ["ancient-canopy", "thorn-maze", "mushroom-cavern", "moonlit-glade", "whispering-meadow"] }
  },
  crown: {
    "royal-capital": { regionSize: 83, passageWidth: 2.7, roomScale: 1.43, roughness: .10, cells: 5, layout: "axial" },
    "ring-fortress": rings("octagonal", 3, { regionSize: 72, passageWidth: 1.90, roomScale: .89, roughness: .12, branches: 4 }),
    "market-city": { regionSize: 75, passageWidth: 2.5, roomScale: 1.56, roughness: .20, cells: 6,
      naturalProfile: natural("voronoi", { scale: 30, openness: .57, warp: .38, aspect: .9 }) },
    "border-hamlets": { regionSize: 88, passageWidth: 2.0, roomScale: .87, roughness: .55, cells: 4,
      naturalProfile: natural("meadow", { scale: 59, openness: .72, warp: .52, landmarkRate: .18 }) },
    "kings-road": axis(84, 2.8, 4, { loopChance: .25, roomScale: 1.21, roughness: .25 }),
    "abandoned-garden-maze": maze(6, .34, rings("square", 3, { regionSize: 64, passageWidth: 2.2, roomScale: 1.16, roughness: .31, branches: 3 })),
    "castle-waterworks": { regionSize: 61, passageWidth: 1.85, roomScale: 1.04, roughness: .25, branches: 4,
      naturalProfile: natural("caves", { scale: 27, openness: .49, warp: .36, aspect: 1.6 }) },
    "old-battlefield": { regionSize: 92, passageWidth: 2.05, roomScale: 1.30, roughness: .59, branches: 3,
      naturalProfile: natural("meadow", { scale: 54, openness: .75, roughness: .53, aspect: 1.8 }) },
    "kingdom-convergence": { regionSize: 95, members: ["border-hamlets", "royal-capital", "ring-fortress", "old-battlefield", "kings-road"] }
  },
  arcane: {
    "mage-academy": { regionSize: 78, passageWidth: 2.25, roomScale: 1.35, roughness: .16, cells: 5, layout: "axial",
      naturalProfile: natural("caves", { scale: 28, openness: .44, warp: .28 }) },
    "infinite-library": maze(7, .26, { regionSize: 71, passageWidth: 2.0, roomScale: 1.02, roughness: .07 }),
    "alchemical-vaults": { regionSize: 62, passageWidth: 1.65, roomScale: .89, roughness: .35, cells: 6,
      naturalProfile: natural("caves", { scale: 23, openness: .42, warp: .38, aspect: 1.3 }) },
    "crystal-nexus": rings("octagonal", 3, { regionSize: 77, passageWidth: 2.05, roomScale: 1.32, roughness: .24, branches: 5 }),
    "rune-maze": maze(6, .22, { regionSize: 67, passageWidth: 1.8, roomScale: .98, roughness: .13, branches: 3 }),
    "golem-foundry": { regionSize: 77, passageWidth: 2.45, roomScale: 1.19, roughness: .05, cells: 5, layout: "axial" },
    "astromancer-tower": rings("circular", 2, { regionSize: 69, passageWidth: 1.45, roomScale: .82, roughness: .14, turns: 2.45, branches: 3 }),
    "clockwork-archive": { regionSize: 67, passageWidth: 2.45, roomScale: 1.13, roughness: .12, branches: 5, loopChance: .33, layout: "axial" },
    "arcane-convergence": { regionSize: 92, members: ["mage-academy", "infinite-library", "crystal-nexus", "clockwork-archive", "alchemical-vaults", "astromancer-tower"] }
  },
  celestial: {
    "pilgrim-road": axis(75, 2.6, 4, { loopChance: .16, roomScale: 1.28, roughness: .26 }),
    "cathedral-city": { regionSize: 87, passageWidth: 2.5, roomScale: 1.44, roughness: .12, cells: 5, layout: "axial" },
    "terraced-monastery": axis(75, 2.0, 4, { loopChance: .20, roomScale: 1.07, roughness: .37,
      naturalProfile: natural("fractured", { scale: 38, openness: .50, aspect: 2.1 }) }),
    "cloud-archipelago": { regionSize: 93, passageWidth: 1.55, roomScale: 1.27, roughness: .39, branches: 4,
      naturalProfile: natural("islands", { scale: 56, openness: .48, aspect: 1.22, roughness: .25 }) },
    "astral-sanctuaries": { regionSize: 84, passageWidth: 1.85, roomScale: 1.02, roughness: .29,
      naturalProfile: natural("voronoi", { scale: 51, openness: .46, warp: .52, landmarkRate: .46 }) },
    "solar-temple-ring": rings("octagonal", 3, { regionSize: 84, passageWidth: 2.3, roomScale: 1.42, roughness: .07, branches: 4 }),
    "lunar-shrine-spiral": { regionSize: 70, passageWidth: 1.35, roomScale: .84, roughness: .18, turns: 2.6, branches: 3, layout: "radial" },
    "angelic-causeways": { regionSize: 91, passageWidth: 1.9, roomScale: 1.13, roughness: .28, branches: 4,
      naturalProfile: natural("islands", { scale: 42, openness: .43, warp: .56, aspect: 1.9 }) },
    "celestial-convergence": { regionSize: 96, members: ["pilgrim-road", "cloud-archipelago", "solar-temple-ring", "lunar-shrine-spiral", "astral-sanctuaries"] }
  },
  sunlands: {
    "dunes-and-springs": { regionSize: 94, passageWidth: 2.2, roomScale: 1.42, roughness: .54,
      naturalProfile: natural("dunes", { scale: 59, openness: .57, aspect: 2.65, landmarkRate: .18 }) },
    "caravan-routes": axis(89, 2.25, 4, { loopChance: .30, roomScale: 1.08, roughness: .42 }),
    "sandstone-canyon": { regionSize: 82, passageWidth: 2.1, roomScale: 1.07, roughness: .76, branches: 4,
      naturalProfile: natural("fractured", { scale: 43, openness: .51, aspect: 2.55, roughness: .76 }) },
    "ring-oasis-city": rings("circular", 3, { regionSize: 76, passageWidth: 2.3, roomScale: 1.38, roughness: .16, cells: 5, branches: 5 }),
    "palace-gardens": { regionSize: 74, passageWidth: 2.1, roomScale: 1.17, roughness: .18, cells: 6,
      naturalProfile: natural("caves", { scale: 26, openness: .47, warp: .22, roughness: .28 }) },
    "buried-necropolis": { regionSize: 66, passageWidth: 1.6, roomScale: .82, roughness: .29, cells: 6,
      naturalProfile: natural("caves", { scale: 22, openness: .40, aspect: 1.8, warp: .40 }) },
    "sun-pyramid-maze": rings("square", 2, { regionSize: 77, passageWidth: 1.4, roomScale: .86, roughness: .06, turns: 2.15, branches: 4 }),
    "glass-desert": { regionSize: 91, passageWidth: 2.35, roomScale: 1.35, roughness: .55,
      naturalProfile: natural("voronoi", { scale: 44, openness: .41, warp: 1.05, aspect: 1.65, landmarkRate: .36 }) },
    "sunlands-convergence": { regionSize: 97, members: ["dunes-and-springs", "sandstone-canyon", "ring-oasis-city", "buried-necropolis", "glass-desert"] }
  },
  jade: {
    "bamboo-path": axis(84, 1.95, 4, { loopChance: .20, roomScale: 1.1, roughness: .81,
      naturalProfile: natural("forest", { scale: 43, openness: .47, warp: 1.24, aspect: 1.6, landmarkRate: .28 }) }),
    "mausoleum-approach": axis(78, 2.14, 3, { loopChance: .16, roomScale: 1.16, roughness: .25 }),
    "mountain-temples": { regionSize: 84, passageWidth: 1.8, roomScale: 1.14, roughness: .78, branches: 4,
      naturalProfile: natural("islands", { scale: 51, openness: .48, warp: .86, aspect: 1.4 }) },
    "jade-canal-city": { regionSize: 79, passageWidth: 2.3, roomScale: 1.28, roughness: .35, branches: 5, cells: 5 },
    "spirit-river-valley": { regionSize: 86, passageWidth: 2.2, roomScale: 1.30, roughness: .68, branches: 4,
      naturalProfile: natural("marsh", { scale: 36, openness: .39, aspect: 2.15, warp: 1.17 }) },
    "pavilion-rings": rings("circular", 3, { regionSize: 73, passageWidth: 2.2, roomScale: 1.13, roughness: .26, branches: 4 }),
    "foxfire-forest": { regionSize: 88, passageWidth: 2.05, roomScale: 1.17, roughness: .77,
      naturalProfile: natural("forest", { scale: 34, openness: .39, warp: 1.17, aspect: 1.3, voronoi: .48, landmarkRate: .51 }) },
    "floating-dragon-peaks": { regionSize: 94, passageWidth: 1.5, roomScale: 1.09, roughness: .60, branches: 4,
      naturalProfile: natural("islands", { scale: 61, openness: .42, aspect: 2.25, warp: 1.02, landmarkRate: .47 }) },
    "jade-convergence": { regionSize: 96, members: ["bamboo-path", "spirit-river-valley", "jade-canal-city", "mountain-temples", "floating-dragon-peaks"] }
  },
  frost: {
    "tundra-road": axis(94, 2.2, 3, { loopChance: .18, roomScale: 1.32, roughness: .42,
      naturalProfile: natural("meadow", { scale: 70, openness: .74, roughness: .36, warp: .52, aspect: 1.9, landmarkRate: .18 }) }),
    "glacial-rifts": { regionSize: 84, passageWidth: 1.85, roomScale: 1.03, roughness: .76, branches: 4,
      naturalProfile: natural("fractured", { scale: 41, openness: .48, aspect: 2.4, roughness: .70, warp: .61 }) },
    "crystal-ice-caves": { regionSize: 69, passageWidth: 1.75, roomScale: 1.00, roughness: .57, cells: 5,
      naturalProfile: natural("caves", { scale: 31, openness: .50, warp: .70, landmarkRate: .49 }) },
    "frozen-fjords": { regionSize: 87, passageWidth: 2.10, roomScale: 1.24, roughness: .44, branches: 4,
      naturalProfile: natural("fractured", { scale: 51, openness: .49, roughness: .37, aspect: 2.3, warp: .76 }) },
    "runestone-expanse": { regionSize: 88, passageWidth: 2.1, roomScale: 1.33, roughness: .40,
      naturalProfile: natural("voronoi", { scale: 31, openness: .37, warp: .60, aspect: 1.32, landmarkRate: .39 }) },
    "giant-palace": { regionSize: 93, passageWidth: 2.7, roomScale: 1.58, roughness: .17, cells: 4,
      naturalProfile: natural("caves", { scale: 46, openness: .54, warp: .39 }) },
    "frost-fortress": rings("octagonal", 3, { regionSize: 77, passageWidth: 2.0, roomScale: 1.15, roughness: .22, branches: 4 }),
    "aurora-isles": { regionSize: 87, passageWidth: 1.6, roomScale: 1.12, roughness: .54, branches: 4,
      naturalProfile: natural("islands", { scale: 52, openness: .50, aspect: 1.42, warp: .69 }) },
    "frost-convergence": { regionSize: 95, members: ["tundra-road", "frozen-fjords", "crystal-ice-caves", "frost-fortress", "aurora-isles"] }
  },
  deepforge: {
    "abandoned-mines": axis(72, 2.15, 5, { roomScale: .96, loopChance: .32, roughness: .43 }),
    "underkingdom": { regionSize: 84, passageWidth: 2.55, roomScale: 1.34, roughness: .23, cells: 5, layout: "axial" },
    "great-forge-gallery": axis(76, 2.35, 3, { roomScale: 1.31, loopChance: .24, roughness: .21,
      naturalProfile: natural("caves", { scale: 33, openness: .46, warp: .43, aspect: 1.6 }) }),
    "lava-conduits": { regionSize: 73, passageWidth: 2.3, roomScale: 1.07, roughness: .41, branches: 5, loopChance: .31 },
    "crystal-caverns": { regionSize: 79, passageWidth: 1.9, roomScale: 1.33, roughness: .73, cells: 5,
      naturalProfile: natural("caves", { scale: 45, openness: .56, warp: .91, landmarkRate: .60 }) },
    "subterranean-lake": { regionSize: 76, passageWidth: 1.8, roomScale: 1.18, roughness: .52, branches: 4, cells: 5,
      naturalProfile: natural("marsh", { scale: 40, openness: .44, warp: .81, aspect: 1.15 }) },
    "mycelial-depths": { regionSize: 70, passageWidth: 1.75, roomScale: 1.10, roughness: .87, cells: 6,
      naturalProfile: natural("caves", { scale: 29, openness: .51, warp: 1.24, roughness: .87, landmarkRate: .50 }) },
    "spiral-shaft": { regionSize: 69, passageWidth: 1.45, roomScale: .84, roughness: .40, turns: 2.35, branches: 4,
      naturalProfile: natural("fractured", { scale: 27, openness: .38, warp: .60, aspect: 1.85 }) },
    "deepforge-convergence": { regionSize: 94, members: ["abandoned-mines", "underkingdom", "great-forge-gallery", "lava-conduits", "crystal-caverns", "subterranean-lake"] }
  },
  tidemire: {
    "coral-islands": { regionSize: 84, passageWidth: 1.75, roomScale: 1.14, roughness: .66, branches: 5,
      naturalProfile: natural("islands", { scale: 42, openness: .56, roughness: .65, warp: 1.1, landmarkRate: .50 }) },
    "drowned-city": { regionSize: 76, passageWidth: 2.45, roomScale: 1.22, roughness: .43, branches: 5, cells: 5 },
    "tidal-caves": { regionSize: 68, passageWidth: 1.85, roomScale: 1.07, roughness: .66, branches: 4,
      naturalProfile: natural("caves", { scale: 32, openness: .50, warp: .97, aspect: 1.72 }) },
    "lagoon-canals": { regionSize: 78, passageWidth: 2.35, roomScale: 1.20, roughness: .65, branches: 5, loopChance: .31,
      naturalProfile: natural("marsh", { scale: 42, openness: .46, warp: 1.19, voronoi: .55, aspect: 1.45 }) },
    "blackwater-marsh": { regionSize: 89, passageWidth: 1.8, roomScale: 1.09, roughness: .82,
      naturalProfile: natural("marsh", { scale: 32, openness: .40, warp: 1.33, roughness: .81, aspect: 1.61, landmarkRate: .24 }) },
    "mangrove-maze": maze(6, .36, { regionSize: 67, passageWidth: 2.15, roomScale: 1.15, roughness: .81,
      naturalProfile: natural("marsh", { scale: 28, openness: .43, warp: 1.28, aspect: 1.2, landmarkRate: .40 }) }),
    "moonlit-coast": axis(89, 2.05, 3, { loopChance: .20, roomScale: 1.24, roughness: .63,
      naturalProfile: natural("islands", { scale: 48, openness: .53, warp: .97, aspect: 1.95 }) }),
    "abyssal-rift": { regionSize: 83, passageWidth: 1.7, roomScale: .94, roughness: .80, branches: 4,
      naturalProfile: natural("fractured", { scale: 43, openness: .42, roughness: .70, aspect: 2.6 }) },
    "tidemire-convergence": { regionSize: 95, members: ["coral-islands", "drowned-city", "tidal-caves", "lagoon-canals", "blackwater-marsh", "abyssal-rift"] }
  },
  ruins: {
    "jungle-temple": { regionSize: 85, passageWidth: 2.1, roomScale: 1.25, roughness: .73, cells: 5,
      naturalProfile: natural("forest", { scale: 49, openness: .53, warp: 1.02, landmarkRate: .43 }) },
    "megalith-city": { regionSize: 84, passageWidth: 2.4, roomScale: 1.44, roughness: .35, cells: 4,
      naturalProfile: natural("voronoi", { scale: 46, openness: .58, warp: .57, landmarkRate: .47 }) },
    "sunken-stair-temple": rings("octagonal", 3, { regionSize: 71, passageWidth: 2.4, roomScale: 1.14, roughness: .37, branches: 5,
      naturalProfile: natural("fractured", { scale: 33, openness: .47, roughness: .61, aspect: 1.95 }) }),
    "broken-aqueduct": axis(80, 2.25, 5, { roomScale: 1.12, loopChance: .27, roughness: .43 }),
    "field-of-pillars": { regionSize: 89, passageWidth: 2.1, roomScale: 1.37, roughness: .43,
      naturalProfile: natural("voronoi", { scale: 52, openness: .55, warp: .73, landmarkRate: .51 }) },
    "lost-labyrinth": maze(7, .30, { regionSize: 72, passageWidth: 2.0, roomScale: 1.08, roughness: .58 }),
    "shattered-metropolis": { regionSize: 85, passageWidth: 2.4, roomScale: 1.28, roughness: .47, cells: 6, branches: 5,
      naturalProfile: natural("fractured", { scale: 44, openness: .48, warp: .57, aspect: 2.2 }) },
    "relic-caves": { regionSize: 75, passageWidth: 1.8, roomScale: 1.21, roughness: .68, cells: 5,
      naturalProfile: natural("caves", { scale: 35, openness: .54, warp: .82, landmarkRate: .44 }) },
    "ruins-convergence": { regionSize: 97, members: ["jungle-temple", "megalith-city", "sunken-stair-temple", "broken-aqueduct", "shattered-metropolis", "lost-labyrinth"] }
  },
  shadow: {
    "cursed-forest": { regionSize: 83, passageWidth: 1.85, roomScale: 1.07, roughness: .82,
      naturalProfile: natural("forest", { scale: 47, openness: .47, warp: 1.21, roughness: .76, landmarkRate: .25 }) },
    "ossuary-fields": { regionSize: 81, passageWidth: 2.05, roomScale: 1.17, roughness: .50,
      naturalProfile: natural("voronoi", { scale: 36, openness: .59, warp: .87, aspect: 1.45, landmarkRate: .42 }) },
    "deep-catacombs": maze(7, .23, { regionSize: 67, passageWidth: 1.7, roomScale: .84, roughness: .43,
      naturalProfile: natural("caves", { scale: 24, openness: .44, warp: .54, aspect: 1.5 }) }),
    "haunted-manor": { regionSize: 68, passageWidth: 1.75, roomScale: 1.00, roughness: .25, cells: 6,
      naturalProfile: natural("caves", { scale: 23, openness: .41, roughness: .42, warp: .31 }) },
    "vampire-city": rings("octagonal", 3, { regionSize: 83, passageWidth: 2.3, roomScale: 1.33, roughness: .20, cells: 6, branches: 5 }),
    "plague-village": { regionSize: 74, passageWidth: 1.95, roomScale: 1.05, roughness: .47, cells: 5,
      naturalProfile: natural("fractured", { scale: 36, openness: .46, aspect: 1.62, warp: .75 }) },
    "river-of-souls": { regionSize: 89, passageWidth: 1.8, roomScale: 1.11, roughness: .63, branches: 4,
      naturalProfile: natural("marsh", { scale: 55, openness: .46, warp: 1.04, aspect: 2.1 }) },
    "ring-necropolis": rings("circular", 4, { regionSize: 81, passageWidth: 2.15, roomScale: 1.16, roughness: .27, branches: 4 }),
    "shadow-convergence": { regionSize: 94, members: ["cursed-forest", "ossuary-fields", "plague-village", "ring-necropolis", "river-of-souls"] }
  },
  infernal: {
    "lava-rifts": { regionSize: 79, passageWidth: 2.1, roomScale: .97, roughness: .72, branches: 4,
      naturalProfile: natural("fractured", { scale: 38, openness: .46, warp: .87, aspect: 2.4 }) },
    "ash-wastes": axis(93, 2.15, 4, { roomScale: 1.21, loopChance: .22, roughness: .52,
      naturalProfile: natural("dunes", { scale: 68, openness: .68, warp: .83, aspect: 1.75, landmarkRate: .22 }) }),
    "demon-citadel": rings("square", 3, { regionSize: 81, passageWidth: 2.3, roomScale: 1.35, roughness: .39, cells: 5, branches: 5 }),
    "crimson-marsh": { regionSize: 83, passageWidth: 1.9, roomScale: 1.06, roughness: .83,
      naturalProfile: natural("marsh", { scale: 36, openness: .51, warp: 1.27, roughness: .78, aspect: 1.32 }) },
    "chaos-maze": maze(7, .35, { regionSize: 68, passageWidth: 2.13, roomScale: 1.05, roughness: .77, branches: 4,
      naturalProfile: natural("fractured", { scale: 26, openness: .45, warp: 1.15, aspect: 1.65 }) }),
    "obsidian-pillars": { regionSize: 86, passageWidth: 2.05, roomScale: 1.27, roughness: .61,
      naturalProfile: natural("voronoi", { scale: 45, openness: .53, warp: .96, aspect: 1.46, landmarkRate: .55 }) },
    "starless-isles": { regionSize: 94, passageWidth: 1.4, roomScale: 1.05, roughness: .56, branches: 4,
      naturalProfile: natural("islands", { scale: 59, openness: .39, warp: .84, aspect: 1.43, landmarkRate: .47 }) },
    "fractured-dream-halls": axis(67, 2.3, 5, { roomScale: 1.15, loopChance: .35, roughness: .76,
      naturalProfile: natural("fractured", { scale: 28, openness: .49, warp: 1.10, aspect: 1.9 }) }),
    "infernal-convergence": { regionSize: 95, members: ["ash-wastes", "lava-rifts", "demon-citadel", "crimson-marsh", "starless-isles", "fractured-dream-halls"] }
  }
};

const prioritySparse = new Set([
  "celestial-pilgrim-road", "ruins-sunken-stair-temple", "infernal-fractured-dream-halls", "arcane-infinite-library",
  "infernal-chaos-maze", "tidemire-mangrove-maze", "crown-abandoned-garden-maze", "ruins-lost-labyrinth",
  "sunlands-glass-desert", "tidemire-lagoon-canals", "deepforge-lava-conduits", "frost-runestone-expanse",
  "infernal-obsidian-pillars", "jade-foxfire-forest", "shadow-ring-necropolis", "deepforge-abandoned-mines",
  "jade-pavilion-rings", "crown-kings-road", "arcane-clockwork-archive", "ruins-broken-aqueduct", "ruins-field-of-pillars"
]);

const priorityOpen = new Set([
  "celestial-lunar-shrine-spiral", "arcane-astromancer-tower", "deepforge-spiral-shaft", "sunlands-sun-pyramid-maze"
]);

const cardsById = new Map(WORLD_CARDS.filter(card => !card.fixed).map(card => [card.id, card]));

function authoredProfile(card) {
  const options = profiles[card?.realmId]?.[card.id.slice(card.realmId.length + 1)];
  if (!options || card.fixed) throw new TypeError(`Missing exploration profile for ${card?.id}`);
  return options;
}

export function explorationProfileFor(card) {
  const { members, ...options } = authoredProfile(card);
  const parameters = { grammars: [...card.macroGrammar], ...options };
  if (members) {
    parameters.convergenceProfiles = members.map(slug => explorationProfileFor(cardsById.get(`${card.realmId}-${slug}`)));
  }
  return parameters;
}

export function explorationDesignFor(card) {
  const { members, naturalProfile } = authoredProfile(card);
  const priority = prioritySparse.has(card.id) ? "sparse" : priorityOpen.has(card.id) ? "over-open" : "standard";
  const openTerrain = ["meadow", "dunes", "forest"].includes(naturalProfile?.natural) && naturalProfile.openness > .6;
  const enclosedTerrain = card.macroGrammar.some(grammar => ["Maze", "Spiral", "Corridor Network"].includes(grammar));
  const expectedFloorShare = openTerrain ? [.43, .91] : enclosedTerrain ? [.18, .64] : [.22, .81];
  return {
    intent: card.topologyRecipe.instructions,
    priority,
    expectedFloorShare,
    convergenceMembers: members?.map(slug => `${card.realmId}-${slug}`) ?? []
  };
}
