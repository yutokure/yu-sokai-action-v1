import { mergeBindingTable, normalizeBindingTable } from "../core-visuals/bindings.js";
import { FLOOR_GENERATION_VERSION } from "../floor-generation.js";
import { combineSeed } from "../mods3/hash.js";

const RECIPE_PACK = "fantasy-realms-golden-recipes:";
const OASIS = "oasis-ponds";
const MANGROVE = "mangrove-shore";
const MAGMA = "magma-crossings";
const STANDARD_MATERIALS = "yu-standard-tiles:standard-materials";
const BANK = 1;
const WATER = 2;
const CROSSING = 3;

export const CURATED_WATER_RECIPE_LAYOUTS = Object.freeze({
  "oasis-network": OASIS,
  "mangrove-coast": MANGROVE,
  "magma-river-province": MAGMA
});

function waterLayout(recipe) {
  if (!recipe?.id?.startsWith(RECIPE_PACK)) return null;
  const id = recipe.id.slice(RECIPE_PACK.length);
  const expected = Object.hasOwn(CURATED_WATER_RECIPE_LAYOUTS, id) ? CURATED_WATER_RECIPE_LAYOUTS[id] : null;
  return recipe.params?.explorationLayout === expected ? expected : null;
}

function basinSpacing(params, layout) {
  return Math.max(28, Math.min(128, Math.floor(Number(params?.basinSpacing) || (layout === OASIS ? 49 : 58))));
}

function recipeSeed(recipe, worldSeed) {
  return combineSeed(Number(worldSeed) >>> 0, recipe.id, "basin-water");
}

function verticalFlow(seed) {
  return (seed & 4) !== 0;
}

export function curatedWaterRecipeBounds(recipe, generator, objectiveSize, worldSeed) {
  const layout = waterLayout(recipe);
  if (layout !== OASIS && layout !== MAGMA) return null;
  const period = basinSpacing({ ...generator.params, ...recipe.params }, layout);
  const along = Math.max(objectiveSize, period * 2 + 2);
  const across = Math.max(objectiveSize, period + 2);
  const alongStart = -1 - Math.floor((along - period * 2 - 2) / 2);
  const acrossStart = -1 - Math.floor((across - period - 2) / 2);
  return verticalFlow(recipeSeed(recipe, worldSeed))
    ? { x: acrossStart, y: alongStart, width: across, height: along }
    : { x: alongStart, y: acrossStart, width: along, height: across };
}

function addMaterial(fragment, kind, material) {
  const addition = normalizeBindingTable(kind, { 0: { materialSet: STANDARD_MATERIALS, material } });
  return mergeBindingTable(kind, fragment[`${kind}Bindings`], addition).get(0);
}

function oasisGeometry(period, params, seed) {
  const rim = Math.min(period * .37, Number(params?.basinRadius) || 14);
  const rimWidth = Number(params?.rimWidth) || 3;
  const basins = new Map();
  return (along, across) => {
    const longitudinal = Math.floor(along / period);
    const transverse = Math.floor(across / period);
    const localAlong = along - (longitudinal + .5) * period;
    const localAcross = across - (transverse + .5) * period;
    let row = basins.get(longitudinal);
    if (!row) basins.set(longitudinal, row = new Map());
    let pool = row.get(transverse);
    if (!pool) {
      const poolSeed = combineSeed(seed, longitudinal, transverse);
      pool = { radius: rim * (.49 + poolSeed % 7 * .02),
        stretch: .80 + (poolSeed >>> 8) % 5 * .06,
        lookoutSide: (poolSeed >>> 12 & 1) ? 1 : -1 };
      row.set(transverse, pool);
    }
    const distanceSquared = localAlong ** 2 + (localAcross / pool.stretch) ** 2;
    if (distanceSquared <= pool.radius ** 2) return WATER;
    if (distanceSquared <= (pool.radius + 2.2) ** 2) return BANK;

    // A path enters the basin on two sides and loops along the spring's edge.
    // A wider stop beside the water gives the smaller spring a place to rest.
    const throughDunes = Math.abs(localAcross) <= 1.25 && Math.abs(localAlong) > pool.radius;
    const shore = pool.radius * pool.stretch;
    const lookoutDistance = localAcross * pool.lookoutSide;
    const lookout = Math.abs(localAlong) <= 2.5 && lookoutDistance >= shore
      && lookoutDistance <= Math.min(rim + rimWidth, shore + 5);
    return throughDunes || lookout ? BANK : 0;
  };
}

function magmaGeometry(period, seed, alongStart, alongCount) {
  const phase = (seed >>> 9) % 360 * Math.PI / 180;
  const radius = period * .14;
  const profile = Array.from({ length: alongCount }, (_, i) => {
    const along = alongStart + i;
    const sector = Math.floor(along / period);
    const localAlong = along - sector * period;
    const channel = period / 2 + Math.sin(along / period * Math.PI * 2 + phase) * period * .12;
    // The channel fans out where the native calderas reach its valley floor.
    const width = 2.5 + 4.5 * Math.max(0, 1 - Math.abs(localAlong - period / 2) / radius);
    const crossingAt = Math.floor(period * .2) + combineSeed(seed, sector, "crossing") % 7 - 3;
    return { channel, width, crossing: Math.abs(localAlong - crossingAt) <= 1 };
  });
  return (along, across) => {
    const { channel, width, crossing } = profile[along - alongStart];
    const distance = Math.abs(across - channel);
    if (crossing && distance <= width + 3) return CROSSING;
    if (distance <= width) return WATER;
    return distance <= width + 2.8 ? BANK : 0;
  };
}

export function applyCuratedRecipeWater(fragment, recipe, context, params) {
  if (context.terrainPolicy !== FLOOR_GENERATION_VERSION) return fragment;
  const layout = waterLayout(recipe);
  if (layout === MANGROVE) {
    // The coast already supplies an inland route and shore branches. Keep
    // their geometry and show the walkable boardwalk against the tidal water.
    const water = addMaterial(fragment, "wall", "surface-deep-water-as-wall");
    const boardwalk = addMaterial(fragment, "floor", "surface-wood-floor");
    for (let index = 0; index < fragment.floorMask.length; index++) {
      if (fragment.wallMask[index]) fragment.wallMaterialMap[index] = water;
      else if (fragment.protectedRouteMask[index]) fragment.floorMaterialMap[index] = boardwalk;
    }
    return fragment;
  }
  if (layout !== OASIS && layout !== MAGMA) return fragment;
  const oasis = layout === OASIS;
  const seed = recipeSeed(recipe, context.worldSeed ?? context.seed);
  const vertical = verticalFlow(seed);
  const period = basinSpacing(params, layout);
  const { x: left, y: top, width, height } = fragment.bounds;
  const roleAt = oasis ? oasisGeometry(period, params, seed)
    : magmaGeometry(period, seed, vertical ? top : left, vertical ? height : width);
  const water = addMaterial(fragment, "wall", oasis ? "surface-shallow-water-as-wall" : "surface-lava-as-wall");
  const crossing = oasis ? 0 : addMaterial(fragment, "floor", "surface-rough-rock");
  const bank = fragment.floorBindings[2] ? 2 : 1;

  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const worldX = x + left;
    const worldY = y + top;
    const role = vertical ? roleAt(worldY, worldX) : roleAt(worldX, worldY);
    if (!role) continue;

    const index = y * width + x;
    const blocked = role === WATER;
    fragment.floorMask[index] = blocked ? 0 : 1;
    fragment.wallMask[index] = blocked ? 1 : 0;
    fragment.floorMaterialMap[index] = blocked ? 0 : role === CROSSING ? crossing : bank;
    fragment.wallMaterialMap[index] = blocked ? water : 0;
    fragment.protectedRouteMask[index] = blocked ? 0 : 1;
    fragment.objectMap[index] = 0;
    fragment.objectCollisionMask[index] = 0;
    fragment.decorationMap[index] = 0;
  }
  return fragment;
}
