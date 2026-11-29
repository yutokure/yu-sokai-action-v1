export const SEMANTIC_VOCABULARY_VERSION = "1.1.0";

export const SEMANTIC_ROLES = Object.freeze([
  "surface.floor", "surface.floor.secondary", "surface.path", "surface.water", "surface.hazard",
  "barrier.wall", "barrier.natural", "barrier.water", "barrier.cliff",
  "obstacle.tree", "obstacle.rock", "obstacle.crystal", "obstacle.structure", "obstacle.organic",
  "object.landmark", "object.machine", "object.furniture", "object.altar", "object.rubble",
  "decoration.vegetation", "decoration.flower", "decoration.rubble", "decoration.crystal", "decoration.light",
  "effect.particle", "scene.background", "scene.foreground", "scene.visual", "scene.audio",
  "audio.bgm", "audio.ambient", "audio.positional",
  "generator.primitive", "generator.preset", "generator.composition", "generator.meta",
  "world.architecture", "world.composition"
]);

export const SEMANTIC_TRAITS = Object.freeze([
  "ancient", "arcane", "ashen", "blooming", "buried", "charred", "coastal", "cold", "coral",
  "crystal", "dark", "dead", "dry", "excavated", "fantasy", "fire-damaged", "flooded", "forest",
  "frozen", "fungal", "grass", "ice", "infernal", "jade", "kelp", "magical", "mossy", "muddy",
  "natural", "obsidian", "overgrown", "rebuilt", "repurposed", "rime", "rootbound", "ruined", "salt",
  "sand", "shadow", "snow", "stone", "structure", "sylvan", "thematic", "thorny", "universal",
  "urban", "vegetation", "war-damaged", "water", "wood",
  "abstract", "atmospheric", "biological", "fractal", "geometric", "industrial",
  "infrastructure", "layered", "liminal", "megastructure", "tidal", "void"
]);

export const SEMANTIC_USAGE = Object.freeze(["generator", "modifier", "composer"]);
export const REUSE_SCOPES = Object.freeze(["realm-local", "thematic-shared", "universal"]);
export const SHARE_GROUPS = Object.freeze([
  "ancient-ruins", "arcane-machinery", "celestial-sanctuary", "crystal-ice", "desert-civilization",
  "forge-industry", "infernal-volcanic", "jade-water-garden", "royal-civilization", "shadow-necropolis",
  "sylvan-forest", "tidal-wetland", "universal-natural", "universal-structure"
]);

export const PALETTE_SLOT_ROLES = Object.freeze([
  "floor", "secondary-floor", "path", "wall", "secondary-wall", "natural-barrier", "water", "tree", "obstacle",
  "landmark", "object", "decoration", "particle", "visual-scene", "audio-scene", "bgm", "ambient"
]);

export const SEMANTIC_VOCABULARY = Object.freeze({
  version: SEMANTIC_VOCABULARY_VERSION,
  roles: SEMANTIC_ROLES,
  traits: SEMANTIC_TRAITS,
  usage: SEMANTIC_USAGE,
  reuseScopes: REUSE_SCOPES,
  shareGroups: SHARE_GROUPS,
  paletteSlots: PALETTE_SLOT_ROLES
});
