const THEME_POLICY_VERSION = 1;

const KIND_KEYS = Object.freeze({ floor: "floors", wall: "walls", object: "objects", decoration: "decorations" });
const CANDIDATE_COUNTS = Object.freeze({ floor: 12, wall: 8, object: 16, decoration: 24 });

function freezePolicy(policy) {
  const preferredFamilies = Object.fromEntries(Object.entries(policy.preferredFamilies || {}).map(([kind, values]) => [kind, Object.freeze([...values])]));
  const compatibleFamilies = Object.fromEntries(Object.entries(policy.compatibleFamilies || {}).map(([kind, values]) => [kind, Object.freeze([...values])]));
  const fallbackFamilies = Object.fromEntries(Object.entries(policy.fallbackFamilies || {}).map(([kind, values]) => [kind, Object.freeze([...values])]));
  return Object.freeze({
    version: THEME_POLICY_VERSION,
    preferredFamilies: Object.freeze(preferredFamilies),
    preferredTags: Object.freeze([...(policy.preferredTags || [])]),
    compatibleFamilies: Object.freeze(compatibleFamilies),
    compatibleTags: Object.freeze([...(policy.compatibleTags || [])]),
    excludedTags: Object.freeze([...(policy.excludedTags || [])]),
    excludedGenres: Object.freeze([...(policy.excludedGenres || [])]),
    fallbackFamilies: Object.freeze(fallbackFamilies),
    decorationRoles: Object.freeze([...(policy.decorationRoles || ["ground-scatter", "surface-detail", "ambient-detail", "accent/effect"])]),
    ambientDensity: Number(policy.ambientDensity ?? .34),
    selectionProfile: String(policy.selectionProfile || "balanced")
  });
}

function policy(preferredFamilies, preferredTags, options = {}) {
  return freezePolicy({
    preferredFamilies,
    preferredTags,
    compatibleFamilies: options.compatibleFamilies || preferredFamilies,
    compatibleTags: options.compatibleTags || preferredTags,
    excludedTags: options.excludedTags || [],
    excludedGenres: options.excludedGenres || [],
    fallbackFamilies: options.fallbackFamilies || preferredFamilies,
    decorationRoles: options.decorationRoles,
    ambientDensity: options.ambientDensity,
    selectionProfile: options.selectionProfile
  });
}

const NATURAL_EXCLUSIONS = Object.freeze(["airlock", "binary", "biohazard", "circuit", "cyber", "laboratory", "machine", "spaceship"]);
const NON_TECHNICAL_EXCLUSIONS = Object.freeze(["airlock", "binary", "biohazard", "circuit", "cyber", "laboratory", "spaceship"]);
const NON_NATURAL_EXCLUSIONS = Object.freeze(["forest", "vegetation", "grass", "flower", "leaf", "moss", "wood", "water", "wet", "frozen", "desert", "volcanic"]);

const POLICIES = {
  "geometry-neutral": policy(
    { floor: ["geometry-tessellation", "abstract-void"], wall: ["geometry-structure", "abstract-void"], object: ["geometry-abstract-dream-toy", "magic-crystal-celestial"], decoration: ["geometry-abstract-dream-toy", "magic-crystal-celestial"] },
    ["geometry", "abstract", "pattern", "shape", "line"],
    { compatibleTags: ["geometry", "abstract", "crystal", "magic"], ambientDensity: .28, selectionProfile: "geometric" }
  ),
  "medieval-castle": policy(
    { floor: ["geometry-tessellation"], wall: ["geometry-structure"], object: ["medieval-fortress", "village-domestic-market"], decoration: ["history-ritual", "market-craft", "domestic-small-goods"] },
    ["stone", "fortress", "castle", "ritual", "wood", "market"],
    { compatibleFamilies: { floor: ["geometry-tessellation"], wall: ["geometry-structure"], object: ["medieval-fortress", "village-domestic-market", "east-asian-shrine"], decoration: ["history-ritual", "market-craft", "domestic-small-goods", "gothic-ruin", "surface-vegetation"] }, excludedTags: ["airlock", "binary", "biohazard", "circuit", "cyber", "laboratory", "machine", "spaceship"], ambientDensity: .31 }
  ),
  "east-asian-shrine": policy(
    { floor: ["geometry-tessellation"], wall: ["geometry-structure"], object: ["east-asian-shrine", "forest-large-vegetation"], decoration: ["history-ritual", "surface-vegetation", "garden-farming"] },
    ["shrine", "ritual", "wood", "bamboo", "garden", "water"],
    { compatibleFamilies: { floor: ["geometry-tessellation"], wall: ["geometry-structure"], object: ["east-asian-shrine", "forest-large-vegetation", "village-domestic-market"], decoration: ["history-ritual", "surface-vegetation", "garden-farming", "wetland-coast-undersea"] }, excludedTags: ["airlock", "binary", "biohazard", "circuit", "cyber", "laboratory", "machine", "spaceship"], ambientDensity: .29 }
  ),
  "verdant-forest": policy(
    { floor: ["geometry-tessellation"], wall: ["geometry-structure"], object: ["forest-large-vegetation"], decoration: ["surface-vegetation", "garden-farming"] },
    ["vegetation", "forest", "grass", "flower", "organic", "moss", "wood", "stone", "natural"],
    { compatibleFamilies: { floor: ["geometry-tessellation"], wall: ["geometry-structure"], object: ["forest-large-vegetation", "wetland-coast-undersea"], decoration: ["surface-vegetation", "garden-farming", "wetland-coast-undersea"] }, excludedTags: ["airlock", "binary", "biohazard", "circuit", "cyber", "laboratory", "machine", "spaceship"], ambientDensity: .36, selectionProfile: "natural" }
  ),
  "wetland-fungal": policy(
    { floor: ["alien-biotech", "geometry-tessellation"], wall: ["alien-biotech"], object: ["wetland-coast-undersea", "forest-large-vegetation", "alien-biotech"], decoration: ["wetland-coast-undersea", "surface-vegetation", "alien-biotech"] },
    ["wet", "water", "fungal", "moss", "organic", "spore", "swamp", "coral"],
    { compatibleFamilies: { floor: ["alien-biotech", "geometry-tessellation"], wall: ["alien-biotech", "geometry-structure"], object: ["wetland-coast-undersea", "forest-large-vegetation", "alien-biotech"], decoration: ["wetland-coast-undersea", "surface-vegetation", "alien-biotech"] }, excludedTags: ["airlock", "binary", "biohazard", "circuit", "cyber", "industrial", "laboratory", "machine", "spaceship"], ambientDensity: .34, selectionProfile: "wetland" }
  ),
  "arid-frontier": policy(
    { floor: ["geometry-tessellation"], wall: ["geometry-structure"], object: ["desert-volcanic-frozen-prehistoric"], decoration: ["desert-volcanic-frozen"] },
    ["desert", "sand", "dry", "stone", "fossil", "frontier", "volcanic"],
    { compatibleFamilies: { floor: ["geometry-tessellation"], wall: ["geometry-structure"], object: ["desert-volcanic-frozen-prehistoric", "gothic-ruin"], decoration: ["desert-volcanic-frozen", "gothic-ruin", "surface-vegetation"] }, excludedTags: [...NON_TECHNICAL_EXCLUSIONS, "wet", "water", "biotech", "fungal"], ambientDensity: .27, selectionProfile: "arid" }
  ),
  "volcanic-infernal": policy(
    { floor: ["abstract-void", "geometry-tessellation"], wall: ["abstract-void", "geometry-structure"], object: ["desert-volcanic-frozen-prehistoric"], decoration: ["desert-volcanic-frozen", "magic-crystal-celestial"] },
    ["volcanic", "lava", "ember", "ash", "obsidian", "hazard", "fissure"],
    { compatibleFamilies: { floor: ["abstract-void", "geometry-tessellation"], wall: ["abstract-void", "geometry-structure"], object: ["desert-volcanic-frozen-prehistoric", "magic-crystal-celestial"], decoration: ["desert-volcanic-frozen", "magic-crystal-celestial", "surface-vegetation"] }, excludedTags: [...NON_TECHNICAL_EXCLUSIONS, "wet", "water", "biotech", "fungal"], ambientDensity: .25, selectionProfile: "hazard" }
  ),
  "waterways-coast": policy(
    { floor: ["geometry-tessellation"], wall: ["geometry-structure"], object: ["wetland-coast-undersea", "forest-large-vegetation"], decoration: ["wetland-coast-undersea", "surface-vegetation"] },
    ["water", "wet", "coast", "river", "sea", "coral", "kelp", "shell"],
    { compatibleFamilies: { floor: ["geometry-tessellation"], wall: ["geometry-structure"], object: ["wetland-coast-undersea", "forest-large-vegetation"], decoration: ["wetland-coast-undersea", "surface-vegetation", "garden-farming"] }, excludedTags: [...NON_TECHNICAL_EXCLUSIONS, "volcanic", "desert", "cyber"], ambientDensity: .35, selectionProfile: "water" }
  ),
  "reef-undersea": policy(
    { floor: ["alien-biotech", "geometry-tessellation"], wall: ["alien-biotech"], object: ["wetland-coast-undersea", "alien-biotech"], decoration: ["wetland-coast-undersea", "alien-biotech"] },
    ["reef", "water", "coral", "sea", "kelp", "organic", "shell"],
    { compatibleFamilies: { floor: ["alien-biotech", "geometry-tessellation"], wall: ["alien-biotech", "geometry-structure"], object: ["wetland-coast-undersea", "alien-biotech"], decoration: ["wetland-coast-undersea", "alien-biotech", "surface-vegetation"] }, excludedTags: [...NON_TECHNICAL_EXCLUSIONS, "desert", "volcanic", "cyber"], ambientDensity: .33, selectionProfile: "reef" }
  ),
  "ice-snow": policy(
    { floor: ["geometry-tessellation", "abstract-void"], wall: ["geometry-structure", "abstract-void"], object: ["desert-volcanic-frozen-prehistoric", "magic-crystal-celestial"], decoration: ["desert-volcanic-frozen", "magic-crystal-celestial"] },
    ["frozen", "ice", "snow", "frost", "glacier", "crystal", "cold"],
    { compatibleFamilies: { floor: ["geometry-tessellation", "abstract-void"], wall: ["geometry-structure", "abstract-void"], object: ["desert-volcanic-frozen-prehistoric", "magic-crystal-celestial"], decoration: ["desert-volcanic-frozen", "magic-crystal-celestial", "surface-vegetation"] }, excludedTags: [...NON_TECHNICAL_EXCLUSIONS, "wet", "water", "biotech", "cyber"], ambientDensity: .26, selectionProfile: "frozen" }
  ),
  "neon-cyber": policy(
    { floor: ["cyber-data", "energy-field"], wall: ["cyber-data", "energy-field"], object: ["cyber-data", "modern-urban-solarpunk"], decoration: ["cyber-data", "science-fiction-space", "industrial-machine"] },
    ["cyber", "data", "neon", "binary", "circuit", "glitch", "hologram", "signal"],
    { compatibleFamilies: { floor: ["cyber-data", "energy-field", "geometry-tessellation"], wall: ["cyber-data", "energy-field", "geometry-structure"], object: ["cyber-data", "modern-urban-solarpunk", "science-fiction-space"], decoration: ["cyber-data", "science-fiction-space", "industrial-machine", "geometry-abstract-dream-toy"] }, excludedTags: ["forest", "vegetation", "grass", "flower", "moss", "water", "wet", "desert", "volcanic", "frozen", "fungal"], ambientDensity: .32, selectionProfile: "technical" }
  ),
  "space-hologram": policy(
    { floor: ["spaceship-orbital", "energy-field", "cyber-data"], wall: ["spaceship-orbital", "energy-field"], object: ["science-fiction-space", "cyber-data"], decoration: ["science-fiction-space", "cyber-data", "magic-crystal-celestial"] },
    ["spaceship", "orbital", "space", "hologram", "energy", "star", "gravity", "quantum"],
    { compatibleFamilies: { floor: ["spaceship-orbital", "energy-field", "cyber-data"], wall: ["spaceship-orbital", "energy-field", "cyber-data"], object: ["science-fiction-space", "cyber-data", "alien-biotech"], decoration: ["science-fiction-space", "cyber-data", "magic-crystal-celestial", "alien-biotech"] }, excludedTags: [...NON_NATURAL_EXCLUSIONS, "laboratory", "biohazard"], ambientDensity: .29, selectionProfile: "orbital" }
  ),
  "industrial-factory": policy(
    { floor: ["industrial-laboratory"], wall: ["industrial-laboratory"], object: ["industrial-factory", "steampunk-scrap-post-apocalyptic"], decoration: ["industrial-machine", "laboratory-medical"] },
    ["industrial", "factory", "machine", "metal", "pipe", "gear", "boiler", "conveyor"],
    { compatibleFamilies: { floor: ["industrial-laboratory", "spaceship-orbital"], wall: ["industrial-laboratory", "spaceship-orbital"], object: ["industrial-factory", "steampunk-scrap-post-apocalyptic", "laboratory-medical"], decoration: ["industrial-machine", "laboratory-medical", "market-craft"] }, excludedTags: ["forest", "vegetation", "grass", "flower", "moss", "water", "wet", "desert", "volcanic", "frozen", "fungal", "biotech"], ambientDensity: .28, selectionProfile: "industrial" }
  ),
  "laboratory-facility": policy(
    { floor: ["industrial-laboratory", "alien-biotech"], wall: ["industrial-laboratory", "alien-biotech"], object: ["laboratory-medical", "science-fiction-space"], decoration: ["laboratory-medical", "industrial-machine", "cyber-data"] },
    ["laboratory", "medical", "sterile", "specimen", "sample", "research", "science", "bio"],
    { compatibleFamilies: { floor: ["industrial-laboratory", "alien-biotech", "cyber-data"], wall: ["industrial-laboratory", "alien-biotech", "cyber-data"], object: ["laboratory-medical", "science-fiction-space", "alien-biotech"], decoration: ["laboratory-medical", "industrial-machine", "cyber-data", "alien-biotech"] }, excludedTags: ["forest", "vegetation", "grass", "flower", "moss", "water", "wet", "desert", "volcanic", "frozen"], ambientDensity: .27, selectionProfile: "laboratory" }
  ),
  "dream-festival": policy(
    { floor: ["abstract-void", "geometry-tessellation", "energy-field"], wall: ["abstract-void", "geometry-structure", "energy-field"], object: ["geometry-abstract-dream-toy", "magic-crystal-celestial"], decoration: ["geometry-abstract-dream-toy", "magic-crystal-celestial"] },
    ["dream", "abstract", "magic", "spark", "ribbon", "floating", "festival", "color"],
    { compatibleFamilies: { floor: ["abstract-void", "geometry-tessellation", "energy-field"], wall: ["abstract-void", "geometry-structure", "energy-field"], object: ["geometry-abstract-dream-toy", "magic-crystal-celestial"], decoration: ["geometry-abstract-dream-toy", "magic-crystal-celestial", "history-ritual"] }, excludedTags: [...NATURAL_EXCLUSIONS, "industrial", "laboratory"], ambientDensity: .32, selectionProfile: "dream" }
  ),
  "crystal-geometric": policy(
    { floor: ["geometry-tessellation", "energy-field"], wall: ["geometry-structure", "energy-field"], object: ["magic-crystal-celestial", "geometry-abstract-dream-toy"], decoration: ["magic-crystal-celestial", "geometry-abstract-dream-toy"] },
    ["crystal", "geometric", "prism", "polygon", "lattice", "rune", "magic"],
    { compatibleFamilies: { floor: ["geometry-tessellation", "energy-field", "abstract-void"], wall: ["geometry-structure", "energy-field", "abstract-void"], object: ["magic-crystal-celestial", "geometry-abstract-dream-toy"], decoration: ["magic-crystal-celestial", "geometry-abstract-dream-toy", "history-ritual"] }, excludedTags: [...NATURAL_EXCLUSIONS, "industrial", "laboratory", "cyber"], ambientDensity: .3, selectionProfile: "crystal" }
  ),
  "gothic-horror": policy(
    { floor: ["abstract-void", "geometry-tessellation"], wall: ["abstract-void", "geometry-structure"], object: ["gothic-ruin", "medieval-fortress"], decoration: ["gothic-ruin", "history-ritual"] },
    ["gothic", "ruin", "bone", "grave", "occult", "shadow", "horror", "ritual"],
    { compatibleFamilies: { floor: ["abstract-void", "geometry-tessellation"], wall: ["abstract-void", "geometry-structure"], object: ["gothic-ruin", "medieval-fortress"], decoration: ["gothic-ruin", "history-ritual", "magic-crystal-celestial", "surface-vegetation", "desert-volcanic-frozen"] }, excludedTags: ["airlock", "binary", "biohazard", "circuit", "cyber", "laboratory", "machine", "spaceship"], ambientDensity: .24, selectionProfile: "gothic" }
  ),
  "cosmic-void": policy(
    { floor: ["abstract-void", "energy-field"], wall: ["abstract-void", "energy-field"], object: ["science-fiction-space", "magic-crystal-celestial"], decoration: ["magic-crystal-celestial", "science-fiction-space", "geometry-abstract-dream-toy"] },
    ["cosmic", "void", "star", "stardust", "singularity", "portal", "abstract", "space"],
    { compatibleFamilies: { floor: ["abstract-void", "energy-field", "spaceship-orbital"], wall: ["abstract-void", "energy-field", "spaceship-orbital"], object: ["science-fiction-space", "magic-crystal-celestial", "geometry-abstract-dream-toy"], decoration: ["magic-crystal-celestial", "science-fiction-space", "geometry-abstract-dream-toy"] }, excludedTags: [...NATURAL_EXCLUSIONS, "industrial", "laboratory", "cyber", "biohazard"], ambientDensity: .25, selectionProfile: "cosmic" }
  ),
  "organic-corruption": policy(
    { floor: ["alien-biotech"], wall: ["alien-biotech"], object: ["alien-biotech", "forest-large-vegetation", "wetland-coast-undersea"], decoration: ["alien-biotech", "wetland-coast-undersea", "surface-vegetation"] },
    ["organic", "biotech", "corruption", "vein", "spore", "chitin", "tissue", "parasite"],
    { compatibleFamilies: { floor: ["alien-biotech", "abstract-void"], wall: ["alien-biotech", "abstract-void"], object: ["alien-biotech", "forest-large-vegetation", "wetland-coast-undersea"], decoration: ["alien-biotech", "wetland-coast-undersea", "surface-vegetation"] }, excludedTags: ["airlock", "binary", "biohazard", "circuit", "cyber", "industrial", "laboratory", "machine", "spaceship", "desert", "volcanic", "frozen"], ambientDensity: .3, selectionProfile: "organic" }
  ),
  "village-domestic": policy(
    { floor: ["geometry-tessellation"], wall: ["geometry-structure"], object: ["village-domestic-market", "medieval-fortress"], decoration: ["domestic-small-goods", "market-craft", "garden-farming"] },
    ["village", "domestic", "market", "wood", "stone", "garden", "craft"],
    { compatibleFamilies: { floor: ["geometry-tessellation"], wall: ["geometry-structure"], object: ["village-domestic-market", "medieval-fortress", "east-asian-shrine"], decoration: ["domestic-small-goods", "market-craft", "garden-farming", "history-ritual", "surface-vegetation"] }, excludedTags: NATURAL_EXCLUSIONS, ambientDensity: .3, selectionProfile: "domestic" }
  ),
  "modern-metropolis": policy(
    { floor: ["industrial-laboratory", "geometry-tessellation"], wall: ["industrial-laboratory", "geometry-structure"], object: ["modern-urban-solarpunk", "industrial-factory"], decoration: ["modern-urban", "industrial-machine"] },
    ["modern", "urban", "street", "road", "traffic", "city", "solar", "public"],
    { compatibleFamilies: { floor: ["industrial-laboratory", "geometry-tessellation"], wall: ["industrial-laboratory", "geometry-structure"], object: ["modern-urban-solarpunk", "industrial-factory", "village-domestic-market"], decoration: ["modern-urban", "industrial-machine", "domestic-small-goods", "cyber-data"] }, excludedTags: ["forest", "vegetation", "grass", "flower", "moss", "water", "wet", "desert", "volcanic", "frozen", "fungal", "biotech", "spaceship"], ambientDensity: .3, selectionProfile: "urban" }
  ),
  "paper-ink": policy(
    { floor: ["geometry-tessellation", "abstract-void"], wall: ["geometry-structure", "abstract-void"], object: ["geometry-abstract-dream-toy", "domestic-small-goods"], decoration: ["geometry-abstract-dream-toy", "domestic-small-goods"] },
    ["paper", "ink", "book", "blueprint", "mark", "line", "crane", "newspaper"],
    { compatibleFamilies: { floor: ["geometry-tessellation", "abstract-void"], wall: ["geometry-structure", "abstract-void"], object: ["geometry-abstract-dream-toy", "domestic-small-goods", "village-domestic-market"], decoration: ["geometry-abstract-dream-toy", "domestic-small-goods", "market-craft", "magic-crystal-celestial"] }, excludedTags: [...NATURAL_EXCLUSIONS, "industrial", "laboratory", "cyber", "spaceship"], ambientDensity: .22, selectionProfile: "paper" }
  ),
  "steampunk-clockwork": policy(
    { floor: ["industrial-laboratory"], wall: ["industrial-laboratory"], object: ["steampunk-scrap-post-apocalyptic", "industrial-factory"], decoration: ["industrial-machine", "market-craft"] },
    ["steampunk", "clockwork", "gear", "brass", "steam", "engine", "craft"],
    { compatibleFamilies: { floor: ["industrial-laboratory", "geometry-tessellation"], wall: ["industrial-laboratory", "geometry-structure"], object: ["steampunk-scrap-post-apocalyptic", "industrial-factory", "village-domestic-market"], decoration: ["industrial-machine", "market-craft", "domestic-small-goods", "desert-volcanic-frozen", "gothic-ruin"] }, excludedTags: ["forest", "vegetation", "grass", "flower", "moss", "water", "wet", "desert", "volcanic", "frozen", "fungal", "biotech", "cyber"], ambientDensity: .28, selectionProfile: "clockwork" }
  ),
  "post-apocalyptic-scrapyard": policy(
    { floor: ["industrial-laboratory", "abstract-void"], wall: ["industrial-laboratory", "abstract-void"], object: ["steampunk-scrap-post-apocalyptic", "industrial-factory", "desert-volcanic-frozen-prehistoric"], decoration: ["industrial-machine", "desert-volcanic-frozen"] },
    ["scrap", "wreck", "rust", "post", "apocalypse", "debris", "industrial", "salvage"],
    { compatibleFamilies: { floor: ["industrial-laboratory", "abstract-void"], wall: ["industrial-laboratory", "abstract-void", "geometry-structure"], object: ["steampunk-scrap-post-apocalyptic", "industrial-factory", "desert-volcanic-frozen-prehistoric"], decoration: ["industrial-machine", "desert-volcanic-frozen", "cyber-data"] }, excludedTags: ["forest", "vegetation", "grass", "flower", "moss", "water", "wet", "frozen", "fungal", "biotech", "laboratory"], ambientDensity: .26, selectionProfile: "scrap" }
  ),
  "alien-biotech": policy(
    { floor: ["alien-biotech", "energy-field"], wall: ["alien-biotech", "energy-field"], object: ["alien-biotech", "laboratory-medical"], decoration: ["alien-biotech", "laboratory-medical", "cyber-data"] },
    ["alien", "biotech", "hive", "chitin", "vein", "synapse", "organic", "bio"],
    { compatibleFamilies: { floor: ["alien-biotech", "energy-field", "cyber-data"], wall: ["alien-biotech", "energy-field", "cyber-data"], object: ["alien-biotech", "laboratory-medical", "science-fiction-space"], decoration: ["alien-biotech", "laboratory-medical", "cyber-data", "science-fiction-space"] }, excludedTags: ["forest", "vegetation", "grass", "flower", "moss", "water", "wet", "desert", "volcanic", "frozen"], ambientDensity: .31, selectionProfile: "biotech" }
  ),
  "solarpunk-eco-future": policy(
    { floor: ["geometry-tessellation", "industrial-laboratory"], wall: ["geometry-structure", "industrial-laboratory"], object: ["modern-urban-solarpunk", "forest-large-vegetation", "village-domestic-market"], decoration: ["surface-vegetation", "garden-farming", "modern-urban"] },
    ["solar", "eco", "future", "vegetation", "garden", "hydroponic", "wood", "green"],
    { compatibleFamilies: { floor: ["geometry-tessellation", "industrial-laboratory"], wall: ["geometry-structure", "industrial-laboratory"], object: ["modern-urban-solarpunk", "forest-large-vegetation", "village-domestic-market", "laboratory-medical"], decoration: ["surface-vegetation", "garden-farming", "modern-urban", "laboratory-medical"] }, excludedTags: ["airlock", "binary", "biohazard", "circuit", "cyber", "spaceship", "volcanic", "desert", "gothic"], ambientDensity: .35, selectionProfile: "eco" }
  ),
  "celestial-sky": policy(
    { floor: ["energy-field", "geometry-tessellation"], wall: ["energy-field", "geometry-structure"], object: ["magic-crystal-celestial", "geometry-abstract-dream-toy"], decoration: ["magic-crystal-celestial", "geometry-abstract-dream-toy"] },
    ["celestial", "sky", "star", "moon", "sun", "aurora", "magic", "cloud"],
    { compatibleFamilies: { floor: ["energy-field", "geometry-tessellation", "abstract-void"], wall: ["energy-field", "geometry-structure", "abstract-void"], object: ["magic-crystal-celestial", "geometry-abstract-dream-toy"], decoration: ["magic-crystal-celestial", "geometry-abstract-dream-toy", "science-fiction-space"] }, excludedTags: [...NATURAL_EXCLUSIONS, "industrial", "laboratory", "cyber"], ambientDensity: .3, selectionProfile: "celestial" }
  ),
  "toy-candy": policy(
    { floor: ["geometry-tessellation"], wall: ["geometry-structure"], object: ["geometry-abstract-dream-toy"], decoration: ["geometry-abstract-dream-toy", "domestic-small-goods"] },
    ["toy", "candy", "color", "play", "block", "dream", "geometric"],
    { compatibleFamilies: { floor: ["geometry-tessellation"], wall: ["geometry-structure"], object: ["geometry-abstract-dream-toy", "magic-crystal-celestial"], decoration: ["geometry-abstract-dream-toy", "domestic-small-goods", "market-craft", "magic-crystal-celestial"] }, excludedTags: [...NATURAL_EXCLUSIONS, "industrial", "laboratory", "cyber", "spaceship", "biotech"], ambientDensity: .33, selectionProfile: "toy" }
  ),
  "prehistoric-tribal": policy(
    { floor: ["geometry-tessellation"], wall: ["geometry-structure", "abstract-void"], object: ["desert-volcanic-frozen-prehistoric", "forest-large-vegetation"], decoration: ["desert-volcanic-frozen", "surface-vegetation", "history-ritual"] },
    ["prehistoric", "tribal", "fossil", "stone", "bone", "cactus", "wood", "ritual"],
    { compatibleFamilies: { floor: ["geometry-tessellation"], wall: ["geometry-structure", "abstract-void"], object: ["desert-volcanic-frozen-prehistoric", "forest-large-vegetation", "wetland-coast-undersea"], decoration: ["desert-volcanic-frozen", "surface-vegetation", "history-ritual"] }, excludedTags: NATURAL_EXCLUSIONS, ambientDensity: .3, selectionProfile: "prehistoric" }
  ),
  "microscopic-cellular": policy(
    { floor: ["alien-biotech"], wall: ["alien-biotech"], object: ["alien-biotech", "laboratory-medical"], decoration: ["alien-biotech", "laboratory-medical"] },
    ["cellular", "micro", "cell", "membrane", "spore", "tissue", "organic", "bio"],
    { compatibleFamilies: { floor: ["alien-biotech", "geometry-tessellation"], wall: ["alien-biotech", "geometry-structure"], object: ["alien-biotech", "laboratory-medical", "geometry-abstract-dream-toy"], decoration: ["alien-biotech", "laboratory-medical", "geometry-abstract-dream-toy"] }, excludedTags: ["forest", "vegetation", "grass", "flower", "moss", "water", "wet", "desert", "volcanic", "frozen", "spaceship"], ambientDensity: .28, selectionProfile: "microscopic" }
  ),
  "minimalist-bauhaus": policy(
    { floor: ["geometry-tessellation"], wall: ["geometry-structure"], object: ["geometry-abstract-dream-toy"], decoration: ["geometry-abstract-dream-toy"] },
    ["bauhaus", "minimal", "geometry", "shape", "grid", "primary", "line"],
    { compatibleFamilies: { floor: ["geometry-tessellation"], wall: ["geometry-structure"], object: ["geometry-abstract-dream-toy", "magic-crystal-celestial"], decoration: ["geometry-abstract-dream-toy", "modern-urban", "magic-crystal-celestial"] }, excludedTags: [...NATURAL_EXCLUSIONS, "industrial", "laboratory", "cyber", "spaceship", "biotech"], ambientDensity: .2, selectionProfile: "minimal" }
  )
};

const DEFAULT_POLICY = POLICIES["geometry-neutral"];

function nameOf(asset) {
  return String(asset?.id || "").replace(/^core:(?:floor|wall|obstacle|decor)-/, "").toLowerCase();
}

function hasAny(value, words) {
  return words.some(word => value.includes(word));
}

function patternOf(asset) {
  return (asset?.geometryRecipe || []).find(operation => operation.op === "pattern")?.pattern || null;
}

function decorationFamily(name, pattern, genre) {
  if (hasAny(name,['street-lamp','lamp-post'])) return 'street-lighting';
  if (hasAny(name,['traffic-cone','parking-meter','fire-hydrant','mailbox','bollard'])) return 'street-fixture';
  if (hasAny(name,['manhole','drain'])) return 'urban-cover';
  if (hasAny(name,['trash','cardboard'])) return 'urban-waste';
  if (hasAny(name, ["grass", "flower", "fern", "moss", "ivy", "vine", "plant", "reed", "cattail", "kelp", "lily", "cactus", "clover", "sapling", "slender-tree", "tiered-conifer", "bush", "seedling", "sprout", "seaweed", "coral", "duckweed", "mangrove", "barnacle", "sponge", "tulip", "rose", "herb", "bonsai", "berry", "bramble", "daisy", "sunflower", "lotus", "crop", "wheat", "pumpkin", "flowerbed", "potted", "garden", "tumbleweed", "lichen", "root"])) return "vegetation";
  if (hasAny(name, ["puddle", "spill", "foam", "fluid", "mud-bubbles", "chemical", "acid", "tide-foam", "water"])) return "puddle-water";
  if (hasAny(name, ["crack", "scratch", "stain", "rust", "fissure", "scar", "plaster", "graffiti", "oil-stain"])) return "crack-stain";
  if (hasAny(name, ["book-stack"])) return "book-stack";
  if (hasAny(name, ["book", "scroll", "page", "newspaper", "blueprint", "data-sheet", "paper", "poster", "label", "crane"])) return "paper-blueprint";
  if (hasAny(name, ["rug", "cushion", "blanket", "fabric", "cloth", "tapestry", "drape", "canopy", "loom"])) return "textile";
  if (hasAny(name, ["banner", "hanging-lantern", "hanging-goods", "canopy-trim", "flag"])) return "banner-hanging";
  if (hasAny(name, ["ritual", "rune", "offering", "prayer", "incense", "brazier", "candle", "altar", "crest", "charm", "tribal-mark", "occult", "circle"])) return "ritual-shrine";
  if (hasAny(name, ["market", "craft", "pottery", "basket", "bread", "fruit", "fish", "rope", "chain", "tool", "smith", "scale", "goods"])) return "market-craft";
  if (hasAny(name, ["warning-stripe", "hazard", "airlock-marking", "road-marking", "road-sign", "traffic", "parking", "fire-hydrant", "escape-marker", "cargo-label", "gravity-arrows", "scan-marker", "biohazard-marking"])) return "industrial-marking";
  if (hasAny(name, ["cable", "circuit", "wire", "node", "trace", "packet", "loose-cable", "cable-bundle", "living-cable"])) return "cable-circuit";
  if (hasAny(name, ["gear", "gauge", "pipe", "valve", "camera", "screen", "beacon", "microscope", "vial", "petri", "tube", "sterilizer", "monitor", "probe", "antenna", "canister", "drone"])) return "machine-detail";
  if (hasAny(name, ["glyph", "symbol", "spark", "stardust", "aurora", "hologram", "portal", "code-rain", "scan-beam", "latency", "cursor", "firewall", "pixel"])) return "hologram-glyph";
  if (hasAny(name, ["crystal", "shard", "prism", "pebble", "pearl", "shell"])) return "crystal";
  if (hasAny(name, ["fungal", "fungus", "spore", "mycel", "mushroom", "pollen", "nodule", "cocoon"])) return "fungal-spore";
  if (hasAny(name, ["vein", "membrane", "tissue", "tentacle", "tooth", "eye-growth", "slime", "ectoplasm", "bone", "skull", "rat-hole"]) || genre.includes("alien")) return "organic";
  if (hasAny(name, ["star-map", "constellation", "cloud-wisp", "ghost-wisp", "floating", "dream", "impossible", "confetti", "candy", "toy", "op-art", "spiral", "concentric", "polygon"])) return "cosmic-abstract";
  if (hasAny(name, ["traffic-cone", "street-lamp", "mailbox", "drain", "manhole", "cardboard", "trash"])) return "urban-signage";
  if (pattern === "scatter-decoration") return "scatter";
  if (pattern === "plant-decoration") return "vegetation";
  if (pattern === "energy-decoration") return "hologram-glyph";
  if (pattern === "machine-decoration") return "machine-detail";
  return "domestic-prop";
}

function assetFamily(asset, pattern, name) {
  if (asset.kind === "decoration") return decorationFamily(name, pattern, asset.genre || "");
  if (asset.kind === "floor" || asset.kind === "wall") {
    if (asset.materialFamily?.includes("spaceship")) return "orbital-structure";
    if (asset.materialFamily?.includes("industrial")) return "industrial-structure";
    if (asset.materialFamily?.includes("cyber")) return "cyber-structure";
    if (asset.materialFamily?.includes("alien")) return "organic-structure";
    if (asset.materialFamily?.includes("energy")) return "energy-structure";
    if (asset.materialFamily?.includes("geometry")) return "geometric-structure";
    return "abstract-structure";
  }
  if (pattern === "vegetation-object") return "vegetation-object";
  if (pattern === "furniture-object") return "furniture-object";
  if (pattern === "machine-object") return "machine-object";
  if (pattern === "organic-object") return "organic-object";
  if (pattern === "abstract-object") return "abstract-object";
  if (pattern === "monument-object") return "monument-object";
  if (hasAny(name, ["rock", "stone", "boulder", "spire", "fossil", "lava", "obsidian", "glacier", "shell", "coral", "anemone", "lily", "driftwood", "vent"])) return "natural-prop";
  if (hasAny(name, ["crate", "barrel", "pallet", "container", "dumpster", "sack", "wreck", "heap", "barricade"])) return "container-prop";
  if (hasAny(name, ["table", "stall", "rack", "stand", "altar", "throne", "shelter", "canopy"])) return "context-prop";
  return "general-prop";
}

function salienceFor(asset, family, name) {
  if (['street-lighting','street-fixture','urban-cover','urban-waste'].includes(family)) return 'high';
  if (hasAny(name, ["small", "grass", "leaf", "petal", "pebble", "spark", "stardust", "fragments", "shards", "rubble", "pollen", "pixel", "noise", "foam", "bubble", "litter"])) return "micro";
  if (family === "banner-hanging" || family === "textile" || family === "paper-blueprint" || family === "urban-signage" || family === "context-prop") return "high";
  if (family === "ritual-shrine" || family === "market-craft" || family === "book-stack" || family === "machine-detail" || family === "cosmic-abstract" || asset.kind === "object") return "medium";
  return "low";
}

function placementFor(asset, family, salience) {
  // Authoring metadata restricts any high-salience motif to explicit recipes.
  if ((asset.semanticTags || []).includes('authored-placement-only')) return 'contextual-detail';
  if (['street-lighting','street-fixture','urban-cover','urban-waste'].includes(family)) return 'contextual-detail';
  if (["banner-hanging", "textile", "paper-blueprint", "book-stack", "ritual-shrine", "market-craft", "urban-signage", "domestic-prop"].includes(family)) return "contextual-detail";
  if (["vegetation", "scatter", "fungal-spore", "crystal"].includes(family)) return salience === "micro" ? "ground-scatter" : "surface-detail";
  if (["puddle-water", "crack-stain"].includes(family)) return "surface-detail";
  if (["hologram-glyph", "cosmic-abstract"].includes(family)) return "accent/effect";
  return "ambient-detail";
}

function layersFor(asset, role, family) {
  if (asset.kind === "floor") return ["floor"];
  if (asset.kind === "wall") return ["wall"];
  if (asset.kind === "object") return ["object"];
  if (role === "ground-scatter") return ["floor"];
  if (role === "surface-detail") return ["floor", "wall"];
  if (role === "contextual-detail") return family === "banner-hanging" || family === "textile" ? ["wall", "foreground"] : ["floor", "foreground"];
  return ["floor", "wall", "foreground"];
}

function placementForSalience(salience) {
  if (salience === "high") return { mode: "poisson", minSpacing: 6, density: .16 };
  if (salience === "medium") return { mode: "poisson", minSpacing: 3, density: .34 };
  if (salience === "micro") return { mode: "random", density: .9 };
  return { mode: "random", density: .62 };
}

export function visualMetadataForAsset(asset) {
  const pattern = patternOf(asset);
  const name = nameOf(asset);
  const visualFamily = assetFamily(asset, pattern, name);
  const salience = salienceFor(asset, visualFamily, name);
  const placementRole = placementFor(asset, visualFamily, salience);
  const allowedLayers = layersFor(asset, placementRole, visualFamily);
  const maximumPerCell = asset.kind === "decoration" ? (salience === "high" ? 1 : salience === "medium" ? 2 : 4) : 1;
  return Object.freeze({
    visualFamily,
    placementRole,
    salience,
    allowedLayers: Object.freeze(allowedLayers),
    randomAmbientEligible: asset.kind !== "decoration" || placementRole !== "contextual-detail",
    ambientPlacement: asset.kind === "decoration" && placementRole !== "contextual-detail" ? Object.freeze(placementForSalience(salience)) : null,
    selectionWeight: { micro: 5, low: 4, medium: 2, high: 1 }[salience] || 1,
    maximumPerCell
  });
}

export function themePolicyFor(themeOrId) {
  const id = String(typeof themeOrId === "string" ? themeOrId : themeOrId?.id || "").replace(/^core:scene-/, "");
  return POLICIES[id] || DEFAULT_POLICY;
}

function tokenSet(asset) {
  return new Set([...(asset.semanticTags || []), ...(asset.genre || "").split("-"), ...(asset.materialFamily || "").split("-")].map(String));
}

function rankScore(asset, kind, selectedPolicy) {
  const metadata = visualMetadataForAsset(asset);
  const families = selectedPolicy.preferredFamilies[kind] || [];
  const compatible = selectedPolicy.compatibleFamilies[kind] || [];
  const fallbacks = selectedPolicy.fallbackFamilies[kind] || [];
  const tags = tokenSet(asset);
  const preferredTags = new Set(selectedPolicy.preferredTags);
  let score = 0;
  const family = String(asset.materialFamily || "");
  const preferredIndex = families.indexOf(family);
  const compatibleIndex = compatible.indexOf(family);
  const fallbackIndex = fallbacks.indexOf(family);
  if (preferredIndex >= 0) score += 1000 - preferredIndex * 40;
  else if (compatibleIndex >= 0) score += 500 - compatibleIndex * 25;
  else if (fallbackIndex >= 0) score += 100 - fallbackIndex * 10;
  score += [...tags].filter(tag => preferredTags.has(tag)).length * 20;
  if (kind === "decoration") {
    const roleIndex = selectedPolicy.decorationRoles.indexOf(metadata.placementRole);
    score += roleIndex >= 0 ? 120 - roleIndex * 12 : -1000;
    score += metadata.randomAmbientEligible ? 25 : -1000;
    score += metadata.selectionWeight * 2;
  }
  if (asset.themeFallbackFamily && fallbacks.includes(asset.themeFallbackFamily)) score += 30;
  return score;
}

function isExcluded(asset, selectedPolicy) {
  const tokens = tokenSet(asset);
  if (selectedPolicy.excludedTags.some(tag => tokens.has(tag))) return true;
  const genre = String(asset.genre || "");
  return selectedPolicy.excludedGenres.some(value => genre === value || genre.startsWith(`${value}-`));
}

export function themeCandidateEligibility(asset, kind, selectedPolicy) {
  if (!asset || asset.kind !== kind || isExcluded(asset, selectedPolicy)) return false;
  const metadata = visualMetadataForAsset(asset);
  if (kind === "decoration" && (!metadata.randomAmbientEligible || !selectedPolicy.decorationRoles.includes(metadata.placementRole))) return false;
  const families = [
    ...(selectedPolicy.preferredFamilies[kind] || []),
    ...(selectedPolicy.compatibleFamilies[kind] || []),
    ...(selectedPolicy.fallbackFamilies[kind] || [])
  ];
  return families.includes(String(asset.materialFamily || ""));
}

export function rankThemeCandidates(themeOrId, assets, kind) {
  const selectedPolicy = themePolicyFor(themeOrId);
  const rows = assets.filter(asset => themeCandidateEligibility(asset, kind, selectedPolicy))
    .map(asset => ({ asset, score: rankScore(asset, kind, selectedPolicy) }))
    .sort((left, right) => right.score - left.score || String(left.asset.id).localeCompare(String(right.asset.id)));
  const count = CANDIDATE_COUNTS[kind];
  if (rows.length < count) throw new Error(`${String(typeof themeOrId === "string" ? themeOrId : themeOrId?.id)} ${kind}: policy produced ${rows.length}/${count} eligible candidates`);
  return Object.freeze(rows.slice(0, count).map(row => row.asset.id));
}

export function candidateCounts() {
  return CANDIDATE_COUNTS;
}

export const VISUAL_THEME_POLICY_VERSION = THEME_POLICY_VERSION;
export const VISUAL_THEME_KIND_KEYS = KIND_KEYS;
