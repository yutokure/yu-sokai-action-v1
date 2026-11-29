import { mkdir, writeFile } from "node:fs/promises";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";
import { validateManifest3, validateResource3 } from "../../src/mods3/validation.js";
import { WALL_TEXTURE_TRANSFORM } from "../../src/visual3/autotile.js";
import { migrateLegacyGenerationGraph } from "../../src/worldgen3/generation-graph.js";
import { FANTASY_EXPLORATION_NODE, encodeFantasyExplorationProfile } from "../../src/worldgen3/fantasy-exploration-config.js";
import { explorationProfileFor } from "../../mods/fantasy-realms/exploration-profiles.mjs";
import {
  FANTASY_REALMS_FEATURES, FANTASY_REALMS_RUNTIME, FANTASY_REALMS_VERSION, FANTASY_REALMS_CORE_VERSION,
  REALMS, WORLD_CARDS, assertWorldCardCatalog, realmCards
} from "../../mods/fantasy-realms/world-cards.mjs";
import { writeGoldenRecipes } from "./build-golden-recipes.mjs";
import { writeFantasyWorldgenCompositions } from "./build-worldgen4-compositions.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const OUTPUT_ROOT = path.join(ROOT, "generated", "fantasy-realms");
const ROLES = ["fringe", "threshold", "wound", "heart", "echo", "afterglow"];
const PALETTES = Object.freeze({
  sylvan: ["#84b56a", "#315f3c", "#6d344d", "#b9c8e8", "#4fd2a0", "#836f9c"],
  crown: ["#a9956c", "#6f6659", "#844c45", "#8f9eb2", "#d6bd72", "#665c69"],
  arcane: ["#63769a", "#477fc2", "#8e4dad", "#63d7cc", "#c0a8ff", "#566071"],
  celestial: ["#b7c7d9", "#d8e6f0", "#8d8292", "#f2dfa0", "#ffd27a", "#9aa8b8"],
  sunlands: ["#c8a565", "#9c7147", "#8f5a49", "#67a99f", "#e7bc5e", "#a86f55"],
  jade: ["#6d8d7a", "#4d806b", "#7c5b87", "#55a88d", "#67c3af", "#708a86"],
  frost: ["#becbd5", "#819eb4", "#4e718e", "#c18a58", "#7bb9b4", "#9ba9b8"],
  deepforge: ["#625b58", "#806d5a", "#704c45", "#c26b3b", "#86aab2", "#59646a"],
  tidemire: ["#728c84", "#687e5b", "#4e5f69", "#51a59d", "#79b8b2", "#637b82"],
  ruins: ["#71836b", "#8d826a", "#6c625d", "#b39b6a", "#7aa5a2", "#8b8173"],
  shadow: ["#6b6770", "#615c6d", "#6d3f61", "#714654", "#a9a4c1", "#514e5b"],
  infernal: ["#665a55", "#3f4650", "#944b3e", "#744b87", "#575568", "#8a604b"]
});
const REALM_SHARE_GROUPS = Object.freeze({
  sylvan: "sylvan-forest", crown: "royal-civilization", arcane: "arcane-machinery", celestial: "celestial-sanctuary",
  sunlands: "desert-civilization", jade: "jade-water-garden", frost: "crystal-ice", deepforge: "forge-industry",
  tidemire: "tidal-wetland", ruins: "ancient-ruins", shadow: "shadow-necropolis", infernal: "infernal-volcanic"
});
const REALM_TRAITS = Object.freeze({
  sylvan: ["fantasy", "forest", "sylvan"], crown: ["fantasy", "urban", "stone"], arcane: ["fantasy", "arcane", "magical"],
  celestial: ["fantasy", "magical", "crystal"], sunlands: ["fantasy", "dry", "sand"], jade: ["fantasy", "jade", "water"],
  frost: ["fantasy", "frozen", "ice"], deepforge: ["fantasy", "structure", "stone"], tidemire: ["fantasy", "muddy", "water"],
  ruins: ["fantasy", "ancient", "ruined"], shadow: ["fantasy", "shadow", "dark"], infernal: ["fantasy", "infernal", "ashen"]
});
const COMPOSABLE_FAMILIES = Object.freeze([
  "openland", "forest", "cave", "hydrology", "highland", "structure", "archipelago", "basin", "coast",
  "road-network", "settlement", "city", "fortress", "temple", "ruin", "organic", "industrial", "crystal",
  "abstract", "liminal", "void", "skyland", "delta", "megastructure", "strata", "fractal", "infrastructure"
]);
const REALM_MODIFIER_SPECS = Object.freeze([
  ["aura", "atmosphere-overlay", "visual", ["visual"], false],
  ["patina", "material-overlay", "surface", ["materials", "decorations"], false],
  ["growth", "decoration-overlay", "objects", ["decorations"], false],
  ["path", "infrastructure-carve", "topology", ["collision", "walkability", "materials", "topology"], true],
  ["scar", "geology-transform", "surface", ["materials", "decorations"], false],
  ["current", "hydrology-carve", "topology", ["collision", "walkability", "materials", "topology"], true]
]);
const REALM_PROCEDURAL_DECORATIONS = Object.freeze([
  "core:decor-fern", "core:decor-pebble-cluster", "core:decor-ice-crystals", "core:decor-wildflower-cluster",
  "core:decor-desert-grass", "core:decor-small-bonsai", "core:decor-snow-drift", "core:decor-ember-fissure",
  "core:decor-cattail", "core:decor-lichen-patch", "core:decor-ash-pile", "core:decor-obsidian-shards"
]);

function federation(realm, semanticRoles, { scope = "realm-local", usage = { generator: true, modifier: true, composer: true } } = {}) {
  return {
    semanticRoles,
    traits: REALM_TRAITS[realm.id],
    usage,
    reuseScope: scope,
    realm: realm.id,
    ...(scope === "thematic-shared" ? { shareGroup: REALM_SHARE_GROUPS[realm.id] } : {})
  };
}

function commonCoreContent() {
  const decorationSets = [{
    id: "shared-motifs", name: "星門・環状紋・失われた古道の共通痕跡",
    entries: Array.from({ length: 12 }, (_, index) => ({
      id: index === 0 ? "shared-gate" : index < 6 ? `ring-marker-${index}` : `lost-road-marker-${index - 5}`,
      sprite: { asset: "assets/props/shared-motifs.png", frameWidth: 64, frameHeight: 64, frame: index, anchor: { x: 32, y: 64 } },
      ...(index === 0 ? { animation: "star-gate-pulse", particleEmitter: "gate-dust", light: { radius: 5, color: "#b9dfff", intensity: .55, falloff: "smooth", flicker: .02 } } : {}),
      renderLayer: index % 4 === 0 ? "upper-decoration" : "lower-decoration"
    })),
    placement: { mode: "candidate", density: .12, minSpacing: 18 },
    filters: { candidateSources: ["regional-candidates"] }
  }];
  const animations = [{
    id: "star-gate-pulse", name: "共通星門残光",
    sprite: { asset: "assets/animations/star-gate-pulse.png", frameWidth: 96, frameHeight: 96, anchor: { x: 48, y: 96 } },
    frameCount: 6, fps: 3, mode: "ping-pong", randomStart: true,
    light: { radius: 6, color: "#c7e7ff", intensity: .62, falloff: "smooth", flicker: .018 },
    particleEmitter: "gate-dust", renderLayer: "upper-decoration"
  }];
  const particleEmitters = [{
    id: "gate-dust", name: "共通星門塵",
    texture: "assets/particles/gate-dust.png", space: "prop", rate: 2.2, maxAlive: 18,
    lifetime: { min: 1.8, max: 4.2 }, size: { min: 2, max: 7 },
    velocity: { x: { min: -.5, max: .5 }, y: { min: -1.3, max: -.15 } },
    opacity: { start: 0, middle: .5, end: 0 }, blendMode: "lighter", props: ["shared-gate"]
  }];
  return { decorationSets, animations, particleEmitters };
}

function structureType(card) {
  const joined = card.macroGrammar.join(" ");
  if (joined.includes("Maze")) return "maze";
  if (joined.includes("Grid City")) return "grid-city";
  if (joined.includes("Settlement")) return "rooms";
  if (joined.includes("Archipelago")) return "island-field";
  if (joined.includes("Spiral")) return "spiral";
  if (joined.includes("Nested Rings")) return "ring";
  if (joined.includes("Cellular")) return "cellular-cave";
  if (joined.includes("Braided") || joined.includes("Network")) return "corridor-network";
  if (joined.includes("Fractured")) return "cave-worm";
  if (joined.includes("Voronoi")) return "voronoi-city";
  if (joined.includes("Axial")) return "road-pattern";
  return "rooms";
}

function structureParams(type, variant) {
  if (type === "maze") return { scale: 5 + variant % 2 * 2, extraConnections: .18 };
  if (type === "grid-city") return { blockSize: 10 + variant % 4 * 2, roadWidth: 3 };
  if (type === "rooms") return { cellSize: 20 + variant % 4 * 4, corridorWidth: 2 };
  if (type === "island-field") return { cellSize: 72 + variant % 3 * 16 };
  if (type === "spiral") return { centerX: 0, centerY: 0, turnRate: .18 + variant % 4 * .02, width: 1.5 };
  if (type === "ring") return { centerX: 0, centerY: 0, radius: 24 + variant % 5 * 5, width: 2 };
  if (type === "cellular-cave") return { threshold: .45, iterations: 3 + variant % 3 };
  if (type === "corridor-network") return { cellSize: 54 + variant % 4 * 10, width: 2.2 };
  if (type === "cave-worm") return { frequency: .018 + variant % 4 * .002, width: .52 };
  if (type === "voronoi-city") return { frequency: .035 + variant % 3 * .006, roadWidth: .14 };
  return { cellSize: 62 + variant % 4 * 10, width: 2.4 };
}

// Keep the v1 authored graph available for exact comparisons and rebuilds.
function legacyTopologyNodes(card, variant) {
  const type = structureType(card);
  return [
    { id: "lost-roads", type: "road-pattern", params: { cellSize: 64 + variant % 4 * 16, width: 2.4 } },
    { id: "origin-axis-distance", type: "line-distance", params: { x1: -1000000, y1: 0, x2: 1000000, y2: 0, scale: 32 } },
    { id: "origin-axis", type: "range", inputs: { source: "origin-axis-distance" }, params: { min: 0, max: .1 } },
    { id: "paths", type: "union", inputs: { a: "lost-roads", b: "origin-axis" } },
    { id: "structure", type, params: structureParams(type, variant) },
    { id: "floor", type: "union", inputs: { a: "paths", b: "structure" } }
  ];
}

export function generatorGraph(card, variant = 0, { version = 2 } = {}) {
  const legacy = version === 1;
  const topology = legacy ? legacyTopologyNodes(card, variant) : [
    { id: "exploration", type: FANTASY_EXPLORATION_NODE, params: encodeFantasyExplorationProfile(explorationProfileFor(card)) },
    { id: "floor", type: "range", inputs: { source: "exploration" }, params: { min: 1, max: 3 } },
    { id: "paths", type: "range", inputs: { source: "exploration" }, params: { min: 2, max: 3 } },
    { id: "regional-candidates", type: "range", inputs: { source: "exploration" }, params: { min: 3, max: 3 } }
  ];
  const materialNodes = authoredFamilies(card.realmId) ? [
    { id: "floor-cells", type: "voronoi", params: { frequency: .085, output: "cell" } },
    { id: "floor-local-variant", type: "curve", inputs: { source: "floor-cells" }, params: { points: [
      [0, 0], [.249999, 0], [.25, 1], [.499999, 1], [.5, 2], [.749999, 2], [.75, 3], [1, 3]
    ] } },
    { id: "floor-locale-base", type: "multiply", inputs: { a: "locales", b: 4 } },
    { id: "floor-locale-materials", type: "add", inputs: { a: "floor-locale-base", b: "floor-local-variant" } },
    { id: "shared-floor-cells", type: "voronoi", params: { frequency: .047, output: "cell" } },
    { id: "shared-floor-materials", type: "curve", inputs: { source: "shared-floor-cells" }, params: { points: [
      [0, 20], [.249999, 20], [.25, 21], [.499999, 21], [.5, 22], [.749999, 22], [.75, 23], [1, 23]
    ] } },
    { id: "floor-materials", type: "blend", inputs: { a: "floor-locale-materials", b: "shared-floor-materials", amount: "paths" } },
    { id: "wall-cells", type: "voronoi", params: { frequency: .061, output: "cell" } },
    { id: "wall-local-variant", type: "curve", inputs: { source: "wall-cells" }, params: { points: [
      [0, 0], [.333332, 0], [.333333, 1], [.666665, 1], [.666666, 2], [1, 2]
    ] } },
    { id: "wall-locale-base", type: "multiply", inputs: { a: "locales", b: 3 } },
    { id: "wall-locale-materials", type: "add", inputs: { a: "wall-locale-base", b: "wall-local-variant" } },
    { id: "wall-materials", type: "blend", inputs: { a: "wall-locale-materials", b: 15, amount: "origin-mask" } }
  ] : [
    { id: "floor-cells", type: "voronoi", params: { frequency: .085, output: "cell" } },
    { id: "floor-materials", type: "remap", inputs: { source: "floor-cells" }, params: { fromMin: 0, fromMax: 1, toMin: 0, toMax: 23 } },
    { id: "wall-cells", type: "voronoi", params: { frequency: .061, output: "cell" } },
    { id: "wall-materials", type: "remap", inputs: { source: "wall-cells" }, params: { fromMin: 0, fromMax: 1, toMin: 0, toMax: 15 } }
  ];
  return migrateLegacyGenerationGraph({
    nodes: [
      ...topology,
      { id: "locale-cells", type: "voronoi", params: { frequency: 1 / 32, output: "cell" } },
      { id: "locale-index", type: "curve", inputs: { source: "locale-cells" }, params: { points: [
        [0, 0], [.249999, 0], [.25, 1], [.399999, 1], [.4, 2], [.549999, 2], [.55, 3], [.649999, 3], [.65, 4], [1, 4]
      ] } },
      { id: "origin-distance", type: "radial-distance", params: { centerX: 0, centerY: 0, radius: 42 } },
      { id: "origin-mask", type: "range", inputs: { source: "origin-distance" }, params: { min: 0, max: .99 } },
      { id: "outside-mask", type: "invert", inputs: { source: "origin-mask" } },
      { id: "regional-locales", type: "multiply", inputs: { a: "locale-index", b: "outside-mask" } },
      { id: "origin-heart", type: "multiply", inputs: { a: "origin-mask", b: 3 } },
      { id: "locales", type: "add", inputs: { a: "regional-locales", b: "origin-heart" } },
      ...materialNodes,
      ...(legacy ? [
        { id: "regional-field", type: "cellular-noise", params: { frequency: 1 / 128 } },
        { id: "regional-candidates", type: "threshold", inputs: { source: "regional-field" }, params: { value: .995 } }
      ] : [])
    ],
    outputs: {
      floorMask: "floor",
      biomeMap: { node: "locales", encoding: "index" },
      floorMaterialMap: { node: "floor-materials", encoding: "index" },
      wallMaterialMap: { node: "wall-materials", encoding: "index" },
      decorationCandidates: "regional-candidates",
      ...(!legacy ? { protectedRouteMask: "paths" } : {})
    }
  });
}

function tileReference(index) {
  const stride = 50;
  return { page: "atlas-page", x: index % 40 * stride + 1, y: Math.floor(index / 40) * stride + 1, width: 48, height: 48 };
}

function authoredFamilies(realmId) {
  const file = path.join(ROOT, "art", "fantasy-realms", realmId, "tiles", "atlas.authoring.json");
  if (!existsSync(file)) return null;
  const manifest = JSON.parse(readFileSync(file, "utf8"));
  return {
    floors: manifest.families.filter(family => family.kind === "floor").sort((a, b) => a.slot - b.slot),
    walls: manifest.families.filter(family => family.kind === "wall").sort((a, b) => a.slot - b.slot)
  };
}

const representativeSourceCache = new Map();

function representativeSourcePixels(realmId, relativePath) {
  const file = path.join(ROOT, "art", "fantasy-realms", realmId, "tiles", relativePath);
  if (!representativeSourceCache.has(file)) {
    representativeSourceCache.set(file, PNG.sync.read(readFileSync(file)));
  }
  return representativeSourceCache.get(file);
}

// The semantic color stays on the realm palette (minimap + identity) while the
// representative color approximates the authored texture (atlas-missing
// fallback + transition edges). Sampled deterministically from the same
// authoring crop that build-assets renders, with the same floor/wall shading.
function familyRepresentativeColor(realmId, family, kind, fallback) {
  try {
    const sourcePath = family?.source?.path;
    if (!sourcePath) return fallback;
    const image = representativeSourcePixels(realmId, sourcePath);
    const crop = family.source.crop || { x: 0, y: 0, width: image.width, height: image.height };
    const x0 = Math.max(0, Math.min(image.width - 1, Math.floor(crop.x) || 0));
    const y0 = Math.max(0, Math.min(image.height - 1, Math.floor(crop.y) || 0));
    const x1 = Math.max(x0 + 1, Math.min(image.width, x0 + (Math.floor(crop.width) || image.width)));
    const y1 = Math.max(y0 + 1, Math.min(image.height, y0 + (Math.floor(crop.height) || image.height)));
    let red = 0, green = 0, blue = 0, count = 0;
    const stride = 8;
    for (let y = y0; y < y1; y += stride) for (let x = x0; x < x1; x += stride) {
      const offset = (y * image.width + x) * 4;
      if (image.data[offset + 3] < 32) continue;
      red += image.data[offset]; green += image.data[offset + 1]; blue += image.data[offset + 2]; count += 1;
    }
    if (!count) return fallback;
    const factor = kind === "wall" ? .76 : .92;
    const toHex = value => Math.max(0, Math.min(255, Math.round(value / count * factor))).toString(16).padStart(2, "0");
    return `#${toHex(red)}${toHex(green)}${toHex(blue)}`;
  } catch {
    return fallback;
  }
}

function mediaResources(realm) {
  const palette = PALETTES[realm.id];
  const authored = authoredFamilies(realm.id);
  const imageAtlases = [{ id: "atlas", ...federation(realm, ["surface.floor", "barrier.wall"]), pages: [{ id: "atlas-page", asset: "assets/tiles/atlas.png", tileWidth: 48, tileHeight: 48 }] }];
  const floors = Array.from({ length: 24 }, (_, material) => ({
    id: `floor-${String(material).padStart(2, "0")}`, name: authored?.floors[material]?.name || `${realm.name} 床 ${material + 1}`,
    ...(authored?.floors[material] ? { category: authored.floors[material].localeRoles[0] } : {}),
    color: palette[material % palette.length], representativeColor: familyRepresentativeColor(realm.id, authored?.floors[material] || null, "floor", palette[material % palette.length]), variations: Array.from({ length: 6 }, (_, variation) => tileReference(material * 6 + variation)),
    connectGroup: authored?.floors[material]?.connectGroup || `floor-${material}`, transitionPriority: material, proceduralOverlay: false
  }));
  const walls = Array.from({ length: 16 }, (_, material) => ({
    id: `wall-${String(material).padStart(2, "0")}`, name: authored?.walls[material]?.name || `${realm.name} 壁 ${material + 1}`,
    ...(authored?.walls[material] ? { category: authored.walls[material].localeRoles[0] } : {}),
    color: palette[(material + 2) % palette.length], representativeColor: familyRepresentativeColor(realm.id, authored?.walls[material] || null, "wall", palette[(material + 2) % palette.length]), tile: tileReference(144 + material * 47),
    connectGroup: authored?.walls[material]?.connectGroup || `wall-${material}`,
    wallTextureTransform: WALL_TEXTURE_TRANSFORM.GRID_MIRROR,
    transitionPriority: material, proceduralOverlay: false,
    autotileKeyFormat: "blob47-index",
    autotile: Object.fromEntries(Array.from({ length: 47 }, (_, mask) => [String(mask), tileReference(144 + material * 47 + mask)]))
  }));
  const materialSets = [{ id: "materials", ...federation(realm, ["surface.floor", "barrier.wall"], { scope: "thematic-shared" }), atlas: "atlas", floors, walls, proceduralOverlay: false,
    minimap: Object.fromEntries(ROLES.slice(0, 5).map((role, index) => [role, palette[index]])) }];
  const decorationSets = ROLES.map((role, localeIndex) => ({
    id: `decor-${role}`, ...federation(realm, ["decoration.vegetation", "object.landmark"], { scope: localeIndex === 5 ? "realm-local" : "thematic-shared" }), entries: Array.from({ length: 12 }, (_, index) => ({
      id: `${role}-prop-${String(index + 1).padStart(2, "0")}`,
      sprite: { asset: `assets/props/${role}.png`, frameWidth: 48, frameHeight: 48, frame: index, anchor: { x: 24, y: 48 } },
      renderLayer: index % 3 === 0 ? "upper-decoration" : "lower-decoration"
    })),
    placement: { mode: localeIndex === 5 ? "sparse" : "random", density: localeIndex === 5 ? .015 : .045, minSpacing: 2 },
    filters: { includeBiomes: [`biome-${localeIndex === 5 ? "echo" : role}`] }
  }));
  decorationSets.push({ id: "origin-landmarks", ...federation(realm, ["object.landmark"]), entries: Array.from({ length: 6 }, (_, index) => ({
    id: `origin-${index + 1}`, sprite: { asset: "assets/landmarks/origin.png", frameWidth: 144, frameHeight: 144, frame: index, anchor: { x: 72, y: 144 } }, renderLayer: "upper-decoration"
  })), placement: { mode: "landmark", density: 1, points: [[0, 0]] }, filters: { includeBiomes: ["biome-heart"] } });
  decorationSets.push({ id: "regional-landmarks", ...federation(realm, ["object.landmark"], { scope: "thematic-shared" }), entries: Array.from({ length: 12 }, (_, index) => ({
    id: `regional-${String(index + 1).padStart(2, "0")}`,
    sprite: { asset: "assets/landmarks/regional.png", frameWidth: 96, frameHeight: 96, frame: index, anchor: { x: 48, y: 96 } }, renderLayer: "upper-decoration"
  })), placement: { mode: "candidate", density: .25, minSpacing: 16 }, filters: { candidateSources: ["regional-candidates"] } });
  const animations = Array.from({ length: 8 }, (_, index) => ({
    id: `ambient-animation-${index + 1}`, ...federation(realm, ["decoration.light"]), sprite: { asset: "assets/animations/ambient.png", frameWidth: 48, frameHeight: 48, anchor: { x: 24, y: 48 } },
    frameCount: 6, fps: 3 + index % 4, mode: index % 2 ? "ping-pong" : "loop", randomStart: true,
    renderLayer: index % 3 ? "lower-decoration" : "upper-decoration"
  }));
  const particleEmitters = Array.from({ length: 10 }, (_, index) => ({
    id: `particle-${index + 1}`, ...federation(realm, ["effect.particle"]), texture: `assets/particles/particle-${index + 1}.png`, space: index < 5 ? "biome" : "foreground",
    rate: 1.5 + index * .35, maxAlive: 12 + index * 3, lifetime: [2, 5 + index * .25], size: [3, 10 + index],
    velocity: { x: [-1 - index * .1, 1 + index * .1], y: [-2 - index * .15, -.2] },
    opacity: { start: 0, middle: .45, end: 0 }, blendMode: index % 3 === 0 ? "lighter" : "source-over",
    ...(index < 5 ? { biomes: [`biome-${ROLES[index]}`] } : {})
  }));
  const visualScenes = ROLES.map((role, index) => ({
    id: `scene-${role}`, name: `${realm.scenes[index]} Scene`, ...federation(realm, ["scene.visual"], { scope: index < 5 ? "thematic-shared" : "realm-local" }),
    backgrounds: [
      { type: "gradient", colors: ["#0b0d12", palette[index]], parallax: .1 + index * .05, opacity: 1, scale: 1, speed: index % 2 ? .008 : -.006 },
      { type: "image", asset: `assets/backgrounds/${role}.png`, mode: "cover", parallax: .08 + index * .03, opacity: .48, scale: 1, speed: 0 }
    ],
    materialSet: "materials", decorationSets: [`decor-${role}`, "origin-landmarks", "regional-landmarks", "fantasy-realms-core:shared-motifs"],
    animations: [...animations.map(value => value.id), "fantasy-realms-core:star-gate-pulse"], particleEmitters: [...particleEmitters.map(value => value.id), "fantasy-realms-core:gate-dust"],
    lighting: { ambientColor: palette[index], ambientIntensity: [.78, .66, .52, .82, .7, .64][index], lights: [] },
    fog: { mode: index % 2 ? "drifting-bands" : "layered-noise", color: palette[index], opacity: [.08, .14, .22, .1, .12, .16][index], speed: .01, scale: 1.4 },
    colorGrading: [{ type: "color-tint", color: palette[index], strength: [.06, .1, .16, .08, .1, .12][index] }],
    screenOverlay: { color: palette[index], opacity: index === 2 ? .08 : .025 },
    foreground: { asset: `assets/foregrounds/foreground-${index % 3 + 1}.png`, opacity: .36, actorOpacity: .16 },
    audioScene: `audio-locale-${role}`
  }));
  const objectSets = [{
    id: "objects",
    ...federation(realm, ["obstacle.structure", "object.landmark"], { scope: "thematic-shared" }),
    entries: Array.from({ length: 12 }, (_, index) => ({
      id: `object-${String(index + 1).padStart(2, "0")}`,
      sprite: { asset: "assets/props/fringe.png", frameWidth: 48, frameHeight: 48, frame: index, anchor: { x: 24, y: 48 } },
      blocking: index % 3 === 0,
      passable: index % 3 !== 0,
      footprint: { width: index % 6 === 0 ? 2 : 1, height: index % 6 === 0 ? 2 : 1 },
      semanticRoles: [index % 3 === 0 ? "obstacle.structure" : "object.landmark"],
      traits: REALM_TRAITS[realm.id]
    }))
  }];
  return { imageAtlases, materialSets, decorationSets, animations, particleEmitters, visualScenes, objectSets };
}

function fantasyAudioAssets() {
  const bgm = ["quiet-cycle", "wonder-cycle"].map(id => ({
    asset: `assets/audio/bgm/${id}.wav`, volume: id === "quiet-cycle" ? .42 : .46,
    loop: true, fadeIn: 2.4, fadeOut: 2.4
  }));
  const loops = Array.from({ length: 8 }, (_, index) => ({
    asset: `assets/audio/loops/loop-${String(index + 1).padStart(2, "0")}.wav`,
    volume: .2 + (index % 4) * .035, loop: true, fadeIn: 1.6, fadeOut: 1.6
  }));
  const intermittent = Array.from({ length: 16 }, (_, index) => ({
    asset: `assets/audio/oneshots/one-shot-${String(index + 1).padStart(2, "0")}.wav`,
    interval: { min: 7 + index * 1.35, max: 15 + index * 2.1 },
    volume: { min: .12 + (index % 4) * .025, max: .24 + (index % 4) * .035 },
    pan: { min: -.8 + (index % 3) * .15, max: .8 - (index % 4) * .1 }
  }));
  const positionalRoles = ["fringe", "threshold", "heart", "echo"];
  const positional = positionalRoles.map((role, index) => ({
    source: `prop:${role}-prop-01`, asset: `assets/audio/positional/positional-${index + 1}.wav`,
    radius: 11 + index * 3, volume: .34 + index * .04, spatial: true
  }));
  return Object.freeze({ bgm, loops, intermittent, positional });
}

function realmAudioScenes(realm, cards) {
  const assets = fantasyAudioAssets();
  const localeScenes = ROLES.map((role, index) => {
    const biomeRole = index < 5 ? role : "echo";
    return {
      id: `audio-locale-${role}`, name: `${realm.name} ${role} ambience`,
      description: `${realm.law} ${realm.audio} ロケール層 ${role}。`,
      tags: [realm.id, "fantasy", "local-atmosphere", role],
      bgm: assets.bgm[index === 2 || index === 3 ? 1 : 0],
      ambientLoops: [assets.loops[index % 8], assets.loops[(index + 5) % 8]],
      biomeLoops: [{ ...assets.loops[(index + 2) % 8], biome: `biome-${biomeRole}`, volume: .32 }],
      intermittent: assets.intermittent,
      positional: assets.positional
    };
  });
  const mapScenes = cards.map((card, index) => ({
    id: `audio-${card.id.slice(realm.id.length + 1)}`, name: `${card.name} map audio`,
    description: `${card.audioScene} 90–180秒の環境周期と局所biome重みへ追従する。`,
    tags: [realm.id, "fantasy", "map-atmosphere", card.fixed ? "fixed" : "generated"],
    bgm: assets.bgm[index % 4 === 2 || index % 4 === 3 ? 1 : 0],
    ambientLoops: [assets.loops[index % 8], assets.loops[(index + 6) % 8]],
    biomeLoops: ROLES.slice(1, 5).map((role, roleIndex) => ({
      ...assets.loops[(index + roleIndex + 1) % 8], biome: `biome-${role}`, volume: .28 + roleIndex * .035
    })),
    intermittent: assets.intermittent,
    positional: assets.positional
  }));
  return [...localeScenes, ...mapScenes];
}

function standaloneAudioAssets(realm) {
  const assets = fantasyAudioAssets();
  return [
    ...assets.bgm.map((asset, index) => ({ id: `bgm-${index + 1}`, category: "bgm", ...federation(realm, ["audio.bgm"], { scope: "thematic-shared" }), ...asset })),
    ...assets.loops.map((asset, index) => ({ id: `ambient-${index + 1}`, category: "ambient", ...federation(realm, ["audio.ambient"], { scope: "thematic-shared" }), ...asset })),
    ...assets.intermittent.map((asset, index) => ({ id: `intermittent-${index + 1}`, category: "intermittent", ...federation(realm, ["audio.ambient"]), asset: asset.asset, volume: asset.volume.max })),
    ...assets.positional.map((asset, index) => ({ id: `positional-${index + 1}`, category: "positional", ...federation(realm, ["audio.positional"]), asset: asset.asset, volume: asset.volume }))
  ];
}

export function realmModifierDefinitions(realm) {
  return REALM_MODIFIER_SPECS.map(([suffix, effectKernel, stage, channels, changesWalkability], index) => ({
    id: `${realm.id}-${suffix}`,
    name: `${realm.name} ${suffix}`,
    description: `${realm.name}の意味Paletteを保ったまま${effectKernel}を適用するWorldGen 4.0 Realm Modifier。`,
    tags: [realm.id, "fantasy", "realm-modifier", suffix],
    ...federation(realm, [effectKernel === "atmosphere-overlay" ? "scene.visual" : effectKernel === "decoration-overlay" ? "decoration.vegetation" : "surface.floor"]),
    family: `fantasy-${realm.id}`,
    kind: `${realm.id}-${suffix}`,
    effectKernel,
    params: {
      coverage: [.16, .24, .2, .18, .22, .14][index],
      strength: [.45, .5, .42, .56, .48, .52][index],
      ...(effectKernel === "atmosphere-overlay" ? { hint: `${realm.id}-${suffix}` } : {}),
      ...(effectKernel === "infrastructure-carve" ? { spacing: 13 + index, width: 1 } : {})
    },
    appliesToFamilies: COMPOSABLE_FAMILIES,
    requiredSemantics: [],
    changesCollision: changesWalkability,
    changesWalkability,
    maxCoverage: .5,
    stage,
    eligibleFor: [],
    effectMetric: { minimumScore: effectKernel === "atmosphere-overlay" ? .001 : .004, maximumScore: .85, channels }
  }));
}

function realmContent(realm, realmIndex) {
  const cards = realmCards(realm.id);
  const generated = cards.filter(card => !card.fixed);
  const fixed = cards.find(card => card.fixed);
  const generators = generated.map((card, index) => ({
    id: card.id.slice(realm.id.length + 1), name: card.name, description: card.historyTrace,
    ...federation(realm, ["generator.composition"]),
    tags: [realm.id, "fantasy", "environmental-storytelling", `grammar-${index + 1}`], class: "graph", capabilities: ["chunked"],
    space: { mode: "chunked", chunkSize: 32 }, graph: generatorGraph(card, realmIndex * 9 + index),
    visualScene: "scene-fringe", audioScene: `audio-${card.id.slice(realm.id.length + 1)}`,
    biomeTable: card.biomeTable.map(reference => reference.split(":")[1]),
    atmosphere: { sampleRadius: 4, updateInterval: .25, fadeSeconds: 3.5, hysteresis: .12, maxBlendedScenes: 2 },
    ambientCycle: card.ambientCycle
  }));
  const biomes = ROLES.slice(0, 5).map((role, index) => ({
    id: `biome-${role}`, name: realm.scenes[index], generator: generators[0].id, weight: [25, 15, 15, 10, 35][index],
    ...federation(realm, ["surface.floor", "scene.visual"], { scope: "thematic-shared" }),
    visualScene: `scene-${role}`, audioScene: `audio-locale-${role}`
  }));
  const audioScenes = realmAudioScenes(realm, cards).map(scene => ({ ...scene, ...federation(realm, ["scene.audio"], { scope: "thematic-shared" }) }));
  const audioAssets = standaloneAudioAssets(realm);
  const fixedMaps = [{
    id: fixed.id.slice(realm.id.length + 1), name: fixed.name, description: fixed.historyTrace, tags: [realm.id, "fantasy", "fixed-tableau"],
    ...federation(realm, ["scene.visual"]),
    kind: "fixed-image", space: { mode: "fixed", width: 96, height: 72 },
    imageMap: {
      base: `assets/maps/${fixed.id}-base.png`, foreground: `assets/maps/${fixed.id}-foreground.png`,
      collision: `maps/${fixed.id}-collision.bin`, regionMap: `maps/${fixed.id}-regions.png`, pixelsPerTile: 24
    },
    visualScene: "scene-fringe", audioScene: `audio-${fixed.id.slice(realm.id.length + 1)}`,
    biomeTable: fixed.biomeTable.map(reference => reference.split(":")[1]),
    atmosphere: { sampleRadius: 4, updateInterval: .25, fadeSeconds: 3.5, hysteresis: .12, maxBlendedScenes: 2 },
    ambientCycle: fixed.ambientCycle
  }];
  const realmProfiles = [{
    id: "profile", name: `${realm.name} Realm Profile`,
    ...federation(realm, ["generator.composition"], { usage: { generator: true, modifier: false, composer: true } }),
    laws: [realm.law], grammar: [...new Set(cards.flatMap(card => card.macroGrammar))],
    environment: { ecology: realm.ecology, light: realm.light, audio: realm.audio },
    palette: "palette", visualScenes: ROLES.map(role => `scene-${role}`), audioScenes: ROLES.map(role => `audio-locale-${role}`)
  }];
  const palettes = [{
    id: "palette", name: `${realm.name} Realm Palette`,
    ...federation(realm, ["surface.floor", "barrier.wall", "object.landmark", "scene.visual", "scene.audio"], { scope: "thematic-shared" }),
    slots: {
      floor: Array.from({ length: 24 }, (_, index) => ({ type: "materialSet", resource: "materials", member: `floor-${String(index).padStart(2, "0")}` })),
      "secondary-floor": Array.from({ length: 8 }, (_, index) => ({ type: "materialSet", resource: "materials", member: `floor-${String(index + 16).padStart(2, "0")}` })),
      wall: Array.from({ length: 16 }, (_, index) => ({ type: "materialSet", resource: "materials", member: `wall-${String(index).padStart(2, "0")}` })),
      "secondary-wall": Array.from({ length: 8 }, (_, index) => ({ type: "materialSet", resource: "materials", member: `wall-${String(index + 8).padStart(2, "0")}` })),
      object: [{ type: "objectSet", resource: "objects" }], decoration: [{ type: "decorationSet", resource: "procedural-decor", member: "accent" }],
      "visual-scene": ROLES.map(role => ({ type: "visualScene", resource: `scene-${role}` })),
      "audio-scene": ROLES.map(role => ({ type: "audioScene", resource: `audio-locale-${role}` })),
      bgm: [{ type: "audioAsset", resource: "bgm-1" }, { type: "audioAsset", resource: "bgm-2" }],
      ambient: Array.from({ length: 8 }, (_, index) => ({ type: "audioAsset", resource: `ambient-${index + 1}` }))
    }
  }];
  const assetCollections = [{
    id: "realm-assets", name: `${realm.name} Federated Assets`,
    ...federation(realm, ["surface.floor", "barrier.wall", "object.landmark", "effect.particle", "scene.visual", "scene.audio"], { scope: "thematic-shared" }),
    members: [
      { type: "imageAtlas", resource: "atlas" }, { type: "materialSet", resource: "materials" }, { type: "objectSet", resource: "objects" },
      ...ROLES.map(role => ({ type: "decorationSet", resource: `decor-${role}` })),
      ...ROLES.map(role => ({ type: "visualScene", resource: `scene-${role}` })),
      ...ROLES.map(role => ({ type: "audioScene", resource: `audio-locale-${role}` }))
    ]
  }];
  const modifiers = realmModifierDefinitions(realm);
  const media = mediaResources(realm);
  media.decorationSets = [...media.decorationSets, {
    id: "procedural-decor",
    name: `${realm.name} Procedural Accent`,
    ...federation(realm, ["decoration.vegetation"], { scope: "thematic-shared" }),
    entries: [{ id: "accent", proceduralAsset: REALM_PROCEDURAL_DECORATIONS[realmIndex], renderLayer: "lower-decoration" }],
    placement: { mode: "sparse", density: .04, minSpacing: 2 }
  }];
  return { generators, modifiers, biomes, audioScenes, audioAssets, fixedMaps, realmProfiles, palettes, assetCollections, ...media };
}

function realmManifest(realm, content) {
  const id = `fantasy-${realm.id}`;
  const collections = {
    generators: "generators/worlds.json", modifiers: "generators/modifiers.json", biomes: "biomes/locales.json", imageAtlases: "visuals/atlases.json",
    materialSets: "visuals/materials.json", visualScenes: "visuals/scenes.json", decorationSets: "visuals/decorations.json",
    animations: "visuals/animations.json", particleEmitters: "visuals/particles.json", audioScenes: "audio/scenes.json", fixedMaps: "maps/fixed-maps.json",
    realmProfiles: "realms/profile.json", palettes: "realms/palette.json", assetCollections: "realms/collections.json",
    objectSets: "visuals/objects.json", audioAssets: "audio/assets.json"
  };
  return {
    api: "3.0", minimumRuntime: FANTASY_REALMS_RUNTIME, features: [...FANTASY_REALMS_FEATURES, FANTASY_EXPLORATION_NODE], kind: "map-visual", id,
    name: `Fantasy Realms: ${realm.name}`, version: FANTASY_REALMS_VERSION, author: "Fantasy Realms Project",
    description: realm.law, mediaProfile: "large", imports: [{
      pack: "fantasy-realms-core", version: `^${FANTASY_REALMS_CORE_VERSION}`, required: true,
      allow: ["decorationSet:shared-motifs", "animation:star-gate-pulse", "particleEmitter:gate-dust"]
    }],
    content: collections, defaultVisualScene: "scene-fringe", defaultAudioScene: "audio-locale-fringe", usePolicy: "allow-list",
    exports: {
      generator: content.generators.map(value => value.id), modifier: content.modifiers.map(value => value.id), biome: content.biomes.map(value => value.id), visualScene: content.visualScenes.map(value => value.id),
      materialSet: content.materialSets.map(value => value.id), imageAtlas: content.imageAtlases.map(value => value.id),
      decorationSet: content.decorationSets.map(value => value.id), animation: content.animations.map(value => value.id),
      particleEmitter: content.particleEmitters.map(value => value.id), audioScene: content.audioScenes.map(value => value.id),
      fixedMap: content.fixedMaps.map(value => value.id), realmProfile: content.realmProfiles.map(value => value.id),
      palette: content.palettes.map(value => value.id), assetCollection: content.assetCollections.map(value => value.id),
      objectSet: content.objectSets.map(value => value.id), audioAsset: content.audioAssets.map(value => value.id)
    }
  };
}

export function buildFantasyDefinitions() {
  assertWorldCardCatalog();
  const coreContent = commonCoreContent();
  const core = { manifest: {
    api: "3.0", minimumRuntime: FANTASY_REALMS_RUNTIME, features: [...FANTASY_REALMS_FEATURES], kind: "map-visual",
    id: "fantasy-realms-core", name: "Fantasy Realms Common Core", version: FANTASY_REALMS_CORE_VERSION,
    author: "Fantasy Realms Project", description: "星門、環状紋、失われた古道を共有するFantasy Realms共通基盤。", usePolicy: "self-only",
    content: { decorationSets: "visuals/decorations.json", animations: "visuals/animations.json", particleEmitters: "visuals/particles.json" },
    exports: {
      decorationSet: coreContent.decorationSets.map(value => value.id),
      animation: coreContent.animations.map(value => value.id),
      particleEmitter: coreContent.particleEmitters.map(value => value.id)
    }
  }, content: coreContent };
  const realms = REALMS.map((realm, realmIndex) => {
    const content = realmContent(realm, realmIndex);
    const manifest = realmManifest(realm, content);
    return { realm, manifest, content };
  });
  validateManifest3(core.manifest);
  for (const [collection, type] of [["decorationSets", "decorationSet"], ["animations", "animation"], ["particleEmitters", "particleEmitter"]]) {
    for (const [index, resource] of core.content[collection].entries()) validateResource3(type, resource, `core.${collection}[${index}]`);
  }
  for (const pack of realms) {
    validateManifest3(pack.manifest);
    for (const [collection, type] of Object.entries({
      generators: "generator", modifiers: "modifier", biomes: "biome", imageAtlases: "imageAtlas", materialSets: "materialSet", visualScenes: "visualScene",
      decorationSets: "decorationSet", animations: "animation", particleEmitters: "particleEmitter", audioScenes: "audioScene", fixedMaps: "fixedMap",
      realmProfiles: "realmProfile", palettes: "palette", assetCollections: "assetCollection", objectSets: "objectSet", audioAssets: "audioAsset"
    })) for (const [index, resource] of pack.content[collection].entries()) validateResource3(type, resource, `${pack.realm.id}.${collection}[${index}]`);
  }
  return Object.freeze({ core, realms: Object.freeze(realms) });
}

async function writeJson(file, value) {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

export async function writeFantasyDefinitions(outputRoot = OUTPUT_ROOT) {
  const definitions = buildFantasyDefinitions();
  await writeJson(path.join(outputRoot, "world-cards.json"), WORLD_CARDS);
  await writeJson(path.join(outputRoot, "fantasy-realms-core", "manifest.json"), definitions.core.manifest);
  await writeJson(path.join(outputRoot, "fantasy-realms-core", "visuals", "decorations.json"), definitions.core.content.decorationSets);
  await writeJson(path.join(outputRoot, "fantasy-realms-core", "visuals", "animations.json"), definitions.core.content.animations);
  await writeJson(path.join(outputRoot, "fantasy-realms-core", "visuals", "particles.json"), definitions.core.content.particleEmitters);
  const files = {
    generators: "generators/worlds.json", modifiers: "generators/modifiers.json", biomes: "biomes/locales.json", imageAtlases: "visuals/atlases.json",
    materialSets: "visuals/materials.json", visualScenes: "visuals/scenes.json", decorationSets: "visuals/decorations.json",
    animations: "visuals/animations.json", particleEmitters: "visuals/particles.json", audioScenes: "audio/scenes.json", fixedMaps: "maps/fixed-maps.json",
    realmProfiles: "realms/profile.json", palettes: "realms/palette.json", assetCollections: "realms/collections.json",
    objectSets: "visuals/objects.json", audioAssets: "audio/assets.json"
  };
  for (const pack of definitions.realms) {
    const folder = path.join(outputRoot, `fantasy-${pack.realm.id}`);
    await writeJson(path.join(folder, "manifest.json"), pack.manifest);
    for (const [collection, relative] of Object.entries(files)) await writeJson(path.join(folder, relative), pack.content[collection]);
  }
  await writeJson(path.join(outputRoot, "build-summary.json"), {
    version: FANTASY_REALMS_VERSION, exploration: FANTASY_EXPLORATION_NODE, runtime: FANTASY_REALMS_RUNTIME, packs: 15, realms: 12, worlds: 120,
    realmModifiers: 72, goldenRecipePacks: 1, goldenRecipes: 96, crossRealmRecipePacks: 1, crossRealmRecipes: 66, fantasyWorldCompositions: 20,
    generatedWorlds: 108, fixedWorlds: 12, tilesPerRealm: 896, staticPropsPerRealm: 72,
    animationsPerRealm: 8, particlesPerRealm: 10, localScenesPerRealm: 6
  });
  await writeGoldenRecipes(path.join(outputRoot, "fantasy-realms-golden-recipes"));
  await writeFantasyWorldgenCompositions(path.join(outputRoot, "fantasy-realms-worldgen-compositions"));
  return definitions;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await writeFantasyDefinitions();
  console.log(`Fantasy Realms definitions written to ${OUTPUT_ROOT}`);
}
