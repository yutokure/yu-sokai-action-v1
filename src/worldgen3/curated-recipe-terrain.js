import { FLOOR_GENERATION_VERSION } from "../floor-generation.js";
import { combineSeed } from "../mods3/hash.js";

export const CURATED_RECIPE_LAYOUTS = Object.freeze({
  "branch-mine-network": "mine",
  "floating-sanctuary-isles": "sanctuary-isles",
  "multi-era-ruin": "ruin-quarters"
});

const RECIPE_PREFIX = "fantasy-realms-golden-recipes:";
const TURN = 2 * Math.PI;
const FLOOR = 1;
const MAIN_ROUTE = 2;
const PAVED_DISTRICT = 3;
const mod = (value, period) => ((value % period) + period) % period;
const sample = (seed, ...parts) => (combineSeed(seed, ...parts) >>> 0) / 0x1_0000_0000;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function recipeLayout(recipe) {
  if (!recipe?.id?.startsWith(RECIPE_PREFIX)) return null;
  const layout = CURATED_RECIPE_LAYOUTS[recipe.id.slice(RECIPE_PREFIX.length)];
  return layout === recipe.params?.explorationLayout ? layout : null;
}

export function curatedRecipeGameplayBounds(recipe, definition, objectiveSize) {
  const layout = recipeLayout(recipe);
  if (!layout) return null;
  const span = layout === "sanctuary-isles" ? 2 * (definition.params.islandSpacing + 1)
    : layout === "ruin-quarters" ? 3 * definition.params.blockSize + 2 : 74;
  const size = Math.max(span, objectiveSize ?? 0);
  return { x: -1, y: -1, width: size, height: size };
}

function mineLayout(seed, params, bounds, finiteGameplay) {
  const period = 72;
  const branchSpacing = 14;
  const phase = sample(seed, "mine-axis") * TURN;
  const meander = clamp(params.meander * .23, 2, 6);
  const axis = x => 35 + meander * Math.sin(x * TURN / period + phase);
  const trunkWidth = clamp(params.roadWidth, 1.5, 3.5);
  const branches = new Map();
  const first = Math.floor(bounds.x / branchSpacing) - 1;
  const last = Math.floor((bounds.x + bounds.width - 1) / branchSpacing) + 1;
  for (let column = first; column <= last; column++) {
    const station = Math.floor(column / 2);
    const side = mod(station, 2) === 0 ? 1 : -1;
    const entranceX = column * branchSpacing + 6 + Math.floor(sample(seed, column, "mine-entrance") * 3);
    const entranceY = axis(entranceX);
    const endX = entranceX + Math.floor(sample(seed, column, "mine-offset") * 5) - 2;
    const endY = 35 + side * (13 + Math.floor(sample(seed, station, "mine-depth") * 12));
    branches.set(column, { entranceX, entranceY, endX, endY,
      chamber: 3 + sample(seed, column, "mine-gallery"),
      serviceLoop: sample(seed, station, "mine-service-loop") < .65 });
  }
  return (x, y, fragment, index) => {
    const row = mod(y, period);
    const depth = Math.abs(row - axis(x));
    const shaft = Math.abs(mod(x, period) - 35);
    if (depth <= trunkWidth || (shaft <= 1 && (!finiteGameplay || depth <= 17))) return MAIN_ROUTE;
    if (finiteGameplay && shaft <= 3 && Math.abs(depth - 16) <= 2) return PAVED_DISTRICT;
    const column = Math.floor(x / branchSpacing);
    const branch = branches.get(column);
    const other = branches.get(column + (mod(column, 2) ? -1 : 1));
    const branchStep = (row - branch.entranceY) / (branch.endY - branch.entranceY);
    const branchX = branch.entranceX + (branch.endX - branch.entranceX) * clamp(branchStep, 0, 1);
    const entrance = branchStep >= 0 && branchStep <= 1 && Math.abs(x - branchX) <= 1.3;
    const chamber = (x - branch.endX) ** 2 + (row - branch.endY) ** 2 <= branch.chamber ** 2;
    const serviceLoop = branch.serviceLoop && Math.abs(row - branch.endY) <= 1
      && x >= Math.min(branch.endX, other.endX) && x <= Math.max(branch.endX, other.endX);
    if (chamber) return PAVED_DISTRICT;
    if (entrance || serviceLoop) return FLOOR;
    // The existing mountain-rock field remains visible in short rough alcoves.
    return fragment.floorMask[index] && branchStep > .2 && branchStep < .8 && Math.abs(x - branchX) <= 2 ? FLOOR : 0;
  };
}

function squaredDistanceToSegment(x, y, from, to) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const progress = clamp(((x - from.x) * dx + (y - from.y) * dy) / (dx * dx + dy * dy), 0, 1);
  return (x - from.x - progress * dx) ** 2 + (y - from.y - progress * dy) ** 2;
}

function sanctuaryLayout(seed, params, bounds, finiteGameplay) {
  const spacing = params.islandSpacing;
  const stretch = params.islandStretch;
  const points = new Map();
  const key = (column, row) => `${column}/${row}`;
  const left = Math.floor(bounds.x / spacing) - 1;
  const top = Math.floor(bounds.y / spacing) - 1;
  const right = Math.floor((bounds.x + bounds.width - 1) / spacing) + 2;
  const bottom = Math.floor((bounds.y + bounds.height - 1) / spacing) + 2;
  // Reuse the base archipelago's island centres for actual bridge endpoints.
  for (let row = top; row <= bottom; row++) for (let column = left; column <= right; column++) {
    const x = (column + .18 + sample(seed, column, row, "island-x") * .64) * spacing;
    const y = (row + .18 + sample(seed, column, row, "island-y") * .64) * spacing;
    points.set(key(column, row), {
      x, y, radius: params.islandRadius * (.7 + sample(seed, column, row, "island-r") * .55),
      playable: !finiteGameplay || (x > bounds.x && x < bounds.x + bounds.width - 1
        && y > bounds.y && y < bounds.y + bounds.height - 1)
    });
  }
  const crossings = new Map();
  const phase = seed & 1;
  for (let row = top + 1; row < bottom; row++) for (let column = left + 1; column < right; column++) {
    const islands = [];
    const bridges = [];
    for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
      const sx = column + ox, sy = row + oy;
      const from = points.get(key(sx, sy));
      if (!from.playable) continue;
      islands.push(from);
      const east = points.get(key(sx + 1, sy));
      const south = points.get(key(sx, sy + 1));
      if (east?.playable) bridges.push([from, east]);
      if (south?.playable && mod(sx + sy, 2) === phase) bridges.push([from, south]);
    }
    crossings.set(key(column, row), { islands, bridges });
  }
  return (x, y, fragment, index) => {
    const column = Math.floor(x / spacing), row = Math.floor(y / spacing);
    const { islands, bridges } = crossings.get(key(column, row));
    if (bridges.some(([from, to]) => squaredDistanceToSegment(x, y, from, to) <= 1.35 ** 2)) return MAIN_ROUTE;
    const oldCauseway = fragment.protectedRouteMask[index];
    if (fragment.floorMask[index] && ((!finiteGameplay && !oldCauseway) || islands.some(island =>
      ((x - island.x) / stretch) ** 2 + ((y - island.y) * stretch) ** 2 <= island.radius ** 2))) return FLOOR;
    const distant = ((x - (column + .12) * spacing) / 1.5) ** 2 + (y - (row + .88) * spacing) ** 2 <= 3.5 ** 2;
    return distant ? -2 : -3;
  };
}

function ruinLayout(seed, params) {
  const block = params.blockSize;
  const inset = params.inset;
  const phase = seed % 3;
  return (x, y, fragment, index) => {
    const column = Math.floor(x / block), row = Math.floor(y / block);
    const lx = mod(x, block), ly = mod(y, block);
    const era = mod(column - 2 * row + phase, 3);
    const gate = Math.floor(block / 2) + Math.floor(sample(seed, column, row, "ruin-gate") * 5) - 2;
    const square = Math.abs(lx - block / 2) <= 2 && Math.abs(ly - gate) <= 2;
    const street = Math.min(lx, block - lx) <= 1 || Math.min(ly, block - ly) <= 1;
    const passage = Math.abs(ly - gate) <= (era === 2 ? 1 : 0) && lx <= block / 2;
    if (street || passage || square) return MAIN_ROUTE;
    if (fragment.protectedRouteMask[index]) return era === 2 ? PAVED_DISTRICT : FLOOR;
    const perimeter = lx >= inset && lx <= block - inset && ly >= inset && ly <= block - inset
      && (lx === inset || lx === block - inset || ly === inset || ly === block - inset);
    if (era === 0 && perimeter && Math.abs(lx - gate) > 1 && Math.abs(ly - gate) > 1) return -2;
    if (fragment.wallMask[index]) return -(fragment.wallMaterialMap[index] || 1);
    return era === 2 && ly >= inset && ly <= block - inset ? PAVED_DISTRICT : FLOOR;
  };
}

export function applyCuratedRecipeTerrain(fragment, recipe, context, params) {
  if (context.terrainPolicy !== FLOOR_GENERATION_VERSION) return fragment;
  const layout = recipeLayout(recipe);
  if (!layout) return fragment;
  const seed = combineSeed(Number(context.worldSeed ?? context.seed) >>> 0, params.signature);
  const classify = layout === "mine" ? mineLayout(seed, params, fragment.bounds, context.finiteGameplay)
    : layout === "sanctuary-isles" ? sanctuaryLayout(seed, params, fragment.bounds, context.finiteGameplay) : ruinLayout(seed, params);
  const { x: left, y: top, width } = fragment.bounds;
  for (let index = 0; index < fragment.floorMask.length; index++) {
    const x = left + index % width, y = top + Math.floor(index / width);
    const role = classify(x, y, fragment, index);
    if (role > 0) {
      fragment.floorMask[index] = 1;
      fragment.wallMask[index] = 0;
      fragment.floorMaterialMap[index] = role === FLOOR ? 1 : 2;
      fragment.wallMaterialMap[index] = 0;
      fragment.protectedRouteMask[index] = Number(role === MAIN_ROUTE);
      if (fragment.protectedRouteMask[index]) {
        fragment.objectMap[index] = 0;
        fragment.objectCollisionMask[index] = 0;
      }
    } else {
      fragment.floorMask[index] = 0;
      fragment.wallMask[index] = 1;
      fragment.floorMaterialMap[index] = 0;
      fragment.wallMaterialMap[index] = -role || fragment.wallMaterialMap[index] || 1;
      fragment.protectedRouteMask[index] = 0;
      fragment.objectMap[index] = 0;
      fragment.objectCollisionMask[index] = 0;
      fragment.decorationMap[index] = 0;
    }
  }
  return fragment;
}
