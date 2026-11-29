import { STANDARD_TILES_CONTRACT } from "../core-visuals/standard-tiles-contract.generated.js";

// Standard Tiles is an approved runtime library, not a user-enabled MOD.  The
// compact declaration below intentionally carries the semantic contract even
// when the optional atlas file is not available (for example in a headless
// audit or an offline save preview).
const FLOOR_IDS = Object.freeze([
  "surface-grass", "surface-forest-floor", "surface-dense-forest", "surface-moss", "surface-dirt", "surface-mud",
  "surface-sand", "surface-gravel", "surface-rough-rock", "surface-barren-ground", "surface-ash", "surface-snow",
  "surface-ice", "surface-deep-water", "surface-shallow-water", "surface-river", "surface-riverbank", "surface-swamp",
  "surface-lava", "surface-trail", "surface-paved-road", "surface-farmland", "surface-cobblestone", "surface-brick",
  "surface-concrete", "surface-asphalt", "surface-metal-floor", "surface-wood-floor", "surface-polished-stone", "surface-cliff"
]);

const WALL_IDS = Object.freeze([
  "wall-cliff-rock", "wall-cave-rock", "wall-earth-bank", "wall-sandstone", "wall-root", "wall-ice", "wall-volcanic",
  "wall-mine", "wall-ore", "wall-crystal", "wall-stone", "wall-brick", "wall-wood", "wall-concrete", "wall-metal",
  "wall-canal", "wall-coral", "wall-ruin", ...FLOOR_IDS.map(id => `${id}-as-wall`)
]);

const COLORS = Object.freeze({
  "surface-grass": "#6a8c2f", "surface-forest-floor": "#3f2f20", "surface-dense-forest": "#4c6a1d", "surface-moss": "#788d2a",
  "surface-dirt": "#857357", "surface-mud": "#594738", "surface-sand": "#d9bd88", "surface-gravel": "#918b80",
  "surface-rough-rock": "#7e7b74", "surface-barren-ground": "#98846a", "surface-ash": "#817b79", "surface-snow": "#d9e3e8",
  "surface-ice": "#83c5d1", "surface-deep-water": "#1b4268", "surface-shallow-water": "#4e9bb5", "surface-river": "#438fc2",
  "surface-riverbank": "#718d5a", "surface-swamp": "#4e6540", "surface-lava": "#a94427", "surface-trail": "#9b805d",
  "surface-paved-road": "#686c73", "surface-farmland": "#6c5435", "surface-cobblestone": "#88837c", "surface-brick": "#8c6e56",
  "surface-concrete": "#9e9d97", "surface-asphalt": "#75736f", "surface-metal-floor": "#7c7a76", "surface-wood-floor": "#a47f57",
  "surface-polished-stone": "#b9b5ac", "surface-cliff": "#888276"
});

const WATER_IDS = new Set(["surface-deep-water", "surface-shallow-water", "surface-river", "surface-riverbank", "surface-swamp"]);
const HAZARD_IDS = new Set(["surface-lava"]);
const VEGETATION_IDS = new Set(["surface-grass", "surface-forest-floor", "surface-dense-forest", "surface-moss"]);

function materialTags(id, kind) {
  const parts = id.replace(/-as-wall$/, "").split("-").slice(1);
  const tags = new Set(["terrain", ...parts]);
  if (kind === "wall") tags.add("barrier");
  if (VEGETATION_IDS.has(id)) tags.add("vegetation");
  if (WATER_IDS.has(id)) tags.add("water");
  if (HAZARD_IDS.has(id)) tags.add("hazard");
  return [...tags].sort();
}

function material(id, kind) {
  const baseId = id.replace(/-as-wall$/, "");
  const role = kind === "wall" ? "barrier" : "surface";
  const minimapRole = kind === "wall" ? "barrier" : HAZARD_IDS.has(baseId) ? "hazard" : WATER_IDS.has(baseId) ? "water" : VEGETATION_IDS.has(baseId) ? "vegetation" : "floor";
  return {
    id,
    runtimeId: id.replace(/-/g, "."),
    name: baseId.replace(/^surface-/, "").replace(/^wall-/, "").replace(/-/g, " "),
    category: kind === "wall" ? "structure" : "terrain",
    color: COLORS[baseId] || (kind === "wall" ? "#3f4650" : "#7b7d78"),
    representativeColor: COLORS[baseId] || (kind === "wall" ? "#3f4650" : "#7b7d78"),
    role,
    semanticTags: materialTags(baseId, kind),
    traits: WATER_IDS.has(baseId) ? ["water"] : VEGETATION_IDS.has(baseId) ? ["vegetation"] : [],
    topology: kind === "wall" ? "wall" : "fill",
    minimapRole,
    walkability: kind === "wall" ? "blocked" : HAZARD_IDS.has(baseId) ? "blocked" : "walkable"
    // Semantic-only fallback: no tile/variations/autotile. The builtin
    // declaration must never guess atlas rectangles; only the formal
    // yu-standard-tiles pack carries real layout coordinates. Without a
    // registered formal pack the resolver draws the semantic color.
  };
}

export function createBuiltinStandardTilesResources() {
  const materialSet = Object.freeze({
    id: "yu-standard-tiles:standard-materials",
    localId: "standard-materials",
    packId: "yu-standard-tiles",
    resourceType: "materialSet",
    name: "Yu Standard Tiles",
    atlas: "yu-standard-tiles:standard-atlas",
    floors: Object.freeze(FLOOR_IDS.map(id => Object.freeze(material(id, "floor")))),
    walls: Object.freeze(WALL_IDS.map(id => Object.freeze(material(id, "wall"))))
  });
  const imageAtlas = Object.freeze({
    id: "yu-standard-tiles:standard-atlas",
    localId: "standard-atlas",
    packId: "yu-standard-tiles",
    resourceType: "imageAtlas",
    pages: Object.freeze([{ id: "standard-atlas-page", asset: "assets/tiles/atlas.png", tileWidth: 48, tileHeight: 48 }])
  });
  const visualScene = Object.freeze({
    id: "yu-standard-tiles:standard",
    localId: "standard",
    packId: "yu-standard-tiles",
    resourceType: "visualScene",
    name: "Yu Standard Tiles",
    materialSet: materialSet.id,
    backgrounds: [{ type: "solid", color: "#07111f", opacity: 1 }],
    lighting: { ambientColor: "#ffffff", ambientIntensity: 1, lights: [] }
  });
  return Object.freeze({ materialSet, imageAtlas, visualScene, contract: STANDARD_TILES_CONTRACT });
}

export const BUILTIN_STANDARD_TILES = Object.freeze(createBuiltinStandardTilesResources());
export { FLOOR_IDS as STANDARD_FLOOR_IDS, WALL_IDS as STANDARD_WALL_IDS };
