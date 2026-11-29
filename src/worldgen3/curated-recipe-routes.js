import { mergeBindingTable, normalizeBindingTable } from "../core-visuals/bindings.js";
import { FLOOR_GENERATION_VERSION } from "../floor-generation.js";
import { combineSeed } from "../mods3/hash.js";
import { WORLD_ACCESS_LIMITS } from "./world-access-limits.js";

const RECIPE_PACK = "fantasy-realms-golden-recipes:";
const STANDARD_MATERIALS = "yu-standard-tiles:standard-materials";
const STREET = 1;
const COURT = 2;
const CROSSING = 3;
const WATER = 4;
const ROOT = 5;

function wrap(value, period) {
  return ((value % period) + period) % period;
}

function districtSeed(seed, x, y) {
  const mixed = seed ^ Math.imul(x, 0x9e3779b9) ^ Math.imul(y, 0x85ebca6b);
  return Math.imul(mixed ^ mixed >>> 16, 0x7feb352d) >>> 0;
}

function royalCanalRoutes(block, roadWidth, seed) {
  const frequency = Math.PI / block;
  const phase = (seed % 360) * Math.PI / 180;
  const canalDistrict = (seed >>> 16) % 2;
  const center = Math.floor(block / 2);
  const extraBridges = (seed >>> 24) % 3;
  return (x, lx, ly, districtX, districtY) => {
    if (wrap(districtY, 2) === canalDistrict) {
      const canal = Math.floor(block * .31) + Math.round(2 * Math.sin(x * frequency + phase));
      const distance = Math.abs(ly - canal);
      const bridge = lx <= roadWidth || (wrap(districtX + districtY, 3) === extraBridges && Math.abs(lx - center) <= 1);
      if (distance <= 1) return bridge ? CROSSING : WATER;
      if (distance <= 3) return STREET;
    }
    if (Math.abs(lx - center) <= 3 && Math.abs(ly - center - 2) <= 3) return COURT;
    // The narrow rear alley gives the interior courts access from both banks.
    return Math.abs(lx - center) <= 1 ? STREET : 0;
  };
}

function waterGardenRoutes(block, seed) {
  const center = Math.floor(block / 2);
  return (_x, lx, ly, districtX, districtY) => {
    const bankDistance = Math.min(ly, block - ly);
    const bridge = lx <= 2 || Math.abs(lx - center) <= 1;
    if (bankDistance <= 1) return bridge ? CROSSING : WATER;
    if (bankDistance <= 3) return STREET;
    // Side channels are set among the yards. The central axis reaches the
    // house-door side of the district without cutting the garden basin.
    const site = districtSeed(seed, districtX, districtY);
    const rightSide = (site & 1) === 1;
    const pondX = rightSide ? block - 5 : 4;
    const pondY = 7 + (site >>> 8) % 3;
    if (lx === pondX && ly === 5) return CROSSING;
    if (lx === pondX && ly <= pondY + 2) return WATER;
    if (lx === pondX + (rightSide ? 1 : -1) && Math.abs(ly - pondY) <= 1) return WATER;
    if (Math.abs(lx - center) <= 1 && (ly >= block - 6 || ly <= 6)) return COURT;
    return lx <= 2 ? STREET : 0;
  };
}

function livingTreeRoutes(block, seed) {
  const center = Math.floor(block / 2);
  const east = Math.floor(block * .73);
  const west = Math.floor(block * .27);
  const margin = Math.max(4, Math.floor(block / 6));
  return (_x, lx, ly, districtX, districtY) => {
    // Both districts use the same entrance at their shared root wall.
    if (lx <= 1 || lx >= block - 2) {
      const seam = lx <= 1 ? districtX - 1 : districtX;
      const gate = center - 2 + districtSeed(seed ^ 0x36a1, seam, districtY) % 5;
      return Math.abs(ly - gate) <= 1 ? STREET : ROOT;
    }
    if (ly <= 1 || ly >= block - 2) {
      const seam = ly <= 1 ? districtY - 1 : districtY;
      const gate = center - 2 + districtSeed(seed ^ 0x51a9, districtX, seam) % 5;
      return Math.abs(lx - gate) <= 1 ? STREET : ROOT;
    }
    const site = districtSeed(seed, districtX, districtY);
    const trunkX = center - 2 + site % 5;
    const turn = center - 2 + (site >>> 8) % 5;
    const upper = turn - 4;
    const lower = turn + 4;
    const leftChamber = (lx - west) ** 2 + (ly - upper) ** 2 <= 9;
    const rightChamber = (lx - east) ** 2 + (ly - lower) ** 2 <= 9;
    if (leftChamber || rightChamber || (lx - trunkX) ** 2 + (ly - turn) ** 2 <= 14) return COURT;
    const trunk = Math.abs(lx - trunkX) <= 1;
    const westRoot = lx <= trunkX && Math.abs(ly - upper) <= 1;
    const eastRoot = lx >= trunkX && Math.abs(ly - lower) <= 1;
    const westernLoop = (site & 4) !== 0;
    const loopX = westernLoop ? west : east;
    const loopY = westernLoop ? lower : upper;
    const across = lx >= Math.min(trunkX, loopX) && lx <= Math.max(trunkX, loopX) && Math.abs(ly - loopY) <= 1;
    const along = Math.abs(lx - loopX) <= 1 && ly >= upper && ly <= lower;
    const loop = across || along;
    if (trunk || westRoot || eastRoot || loop) return STREET;
    return lx >= margin && lx < block - margin && ly >= margin && ly < block - margin ? ROOT : 0;
  };
}

const ROUTE_RECIPES = Object.freeze({
  "royal-canal-city": {
    create: (block, seed, params) => royalCanalRoutes(block, Math.floor(params.roadWidth || 2), seed),
    districtCount: 3,
    layout: "canal-districts",
    water: "wall-canal"
  },
  "water-garden-city": {
    create: waterGardenRoutes,
    districtCount: 4,
    layout: "water-gardens",
    water: "surface-deep-water-as-wall"
  },
  "living-tree-labyrinth": { create: livingTreeRoutes, districtCount: 2, layout: "root-chambers" }
});

export const CURATED_ROUTE_LAYOUTS = Object.freeze(Object.fromEntries(
  Object.entries(ROUTE_RECIPES).map(([id, profile]) => [id, profile.layout])
));

function recipeProfile(recipe) {
  if (!recipe?.id?.startsWith(RECIPE_PACK)) return null;
  const id = recipe.id.slice(RECIPE_PACK.length);
  const profile = Object.hasOwn(ROUTE_RECIPES, id) ? ROUTE_RECIPES[id] : null;
  if (profile && (recipe.params?.explorationLayout ?? profile.layout) === profile.layout) return profile;
  return null;
}

function districtPeriod(params) {
  return Math.max(16, Math.floor(params?.blockSize || 22));
}

export function curatedRecipeBounds(recipe, generator, objectiveSize) {
  const profile = recipeProfile(recipe);
  if (!profile) return null;
  const block = districtPeriod(recipe.params?.blockSize ? recipe.params : generator.params);
  const maximum = Math.floor((WORLD_ACCESS_LIMITS.objective.maxSpan - 2) / block);
  const count = Math.min(maximum, Math.max(profile.districtCount, Math.ceil(objectiveSize / block)));
  const origin = -block * Math.floor(count / 2) - 1;
  const size = count * block + 2;
  return { x: origin, y: origin, width: size, height: size };
}

function addMaterial(fragment, kind, material) {
  const addition = normalizeBindingTable(kind, { 0: { materialSet: STANDARD_MATERIALS, material } });
  return mergeBindingTable(kind, fragment[`${kind}Bindings`], addition).get(0);
}

export function applyCuratedRecipeRoutes(fragment, recipe, context, generatorParams) {
  if (context.terrainPolicy !== FLOOR_GENERATION_VERSION) return fragment;
  const profile = recipeProfile(recipe);
  if (!profile) return fragment;
  const seed = combineSeed(Number(context.worldSeed ?? context.seed) >>> 0, recipe.id, context.generationPass || 0);
  const block = districtPeriod(generatorParams);
  const routeAt = profile.create(block, seed, generatorParams);
  const crossing = profile.water ? addMaterial(fragment, "floor", "surface-wood-floor") : 0;
  const wall = addMaterial(fragment, "wall", profile.water || "wall-root");
  const { x: left, y: top, width, height } = fragment.bounds;

  // World-aligned route profiles produce the same result for one finite
  // rectangle and for lazily driven adjacent chunks. These writes take place
  // before the world builds its final collision and objective view.
  for (let localY = 0; localY < height; localY++) {
    const y = top + localY;
    const districtY = Math.floor(y / block);
    const ly = wrap(y, block);
    for (let localX = 0; localX < width; localX++) {
      const x = left + localX;
      const role = routeAt(x, wrap(x, block), ly, Math.floor(x / block), districtY);
      if (!role) continue;
      const index = localY * width + localX;
      const blocked = role === WATER || role === ROOT;
      fragment.floorMask[index] = blocked ? 0 : 1;
      fragment.wallMask[index] = blocked ? 1 : 0;
      fragment.floorMaterialMap[index] = blocked ? 0 : role === CROSSING ? crossing : role;
      fragment.wallMaterialMap[index] = blocked ? wall : 0;
      fragment.protectedRouteMask[index] = blocked ? 0 : 1;
      fragment.objectMap[index] = 0;
      fragment.objectCollisionMask[index] = 0;
      fragment.decorationMap[index] = 0;
    }
  }
  return fragment;
}
