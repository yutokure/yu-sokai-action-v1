import { FLOOR_GENERATION_VERSION } from "../floor-generation.js";
import { combineSeed } from "../mods3/hash.js";

const GOLDEN_PACK = "fantasy-realms-golden-recipes:";

export const CURATED_SACRED_RECIPE_LAYOUTS = Object.freeze({
  "leyline-network": "leyline-rings",
  "ice-crystal-cathedral": "cathedral-aisles",
  "necropolis-fortress": "necropolis-gates"
});

const FLOOR = 1;
const PAVING = 2;
const WALL = -1;
const TURN = Math.PI * 2;

function layoutFor(recipe) {
  if (!recipe?.id?.startsWith(GOLDEN_PACK)) return null;
  const id = recipe.id.slice(GOLDEN_PACK.length);
  const layout = Object.hasOwn(CURATED_SACRED_RECIPE_LAYOUTS, id) ? CURATED_SACRED_RECIPE_LAYOUTS[id] : null;
  return layout === recipe.params?.explorationLayout ? layout : null;
}

function sitePeriod(layout, params) {
  if (layout === "leyline-rings") return 2 * Math.floor(params.roadSpacing);
  if (layout === "cathedral-aisles") return Math.floor(params.templeSpacing);
  return Math.floor(params.fortressSpacing);
}

export function curatedSacredRecipeBounds(recipe, definition, objectiveSize) {
  const layout = layoutFor(recipe);
  if (!layout) return null;
  const params = { ...definition.params, ...recipe.params };
  const period = sitePeriod(layout, params);
  // Include the outer approaches of the central site before sealing the edge.
  // Leylines also have enough room for routes into the neighbouring districts.
  const requiredSpan = layout === "leyline-rings" ? Math.round(period * 1.55) : period;
  const span = Math.max(requiredSpan, objectiveSize);
  return { x: -Math.floor(span / 2) - 1, y: -Math.floor(span / 2) - 1, width: span + 2, height: span + 2 };
}

function leylineSite(period, seed, params) {
  const radius = period * (.31 + (seed % 5) * .009);
  const width = Math.max(1.3, params.roadWidth);
  const phase = ((seed >>> 8) % 9 - 4) * Math.PI / 90;
  const spokes = Math.max(4, Math.floor(params.spokes || 8));
  const step = TURN / spokes;
  const nexusRadius = period * .12;
  return (x, y) => {
    const distance = Math.hypot(x, y);
    if (distance <= nexusRadius) return PAVING;
    // Four roads join the next site at matching, world-aligned seam points.
    if (distance >= radius - 1 && Math.min(Math.abs(x), Math.abs(y)) <= width) return PAVING;
    if (Math.abs(distance - radius) <= width) return PAVING;
    const angle = Math.atan2(y, x) - phase;
    const spoke = Math.round(angle / step);
    const deviation = angle - spoke * step;
    const acrossSpoke = Math.abs(Math.sin(deviation) * distance);
    if (distance <= radius && acrossSpoke <= width) return PAVING;
    // A diagonal spoke can continue to a small shrine. Its mouth joins
    // the outer circuit, while the rear wall gives it a definite end.
    const hasShrine = (spoke & 1) !== 0 && (spoke & 7) !== ((seed >>> 22) & 6) + 1;
    if (hasShrine && distance >= radius && distance <= radius + 6 && acrossSpoke <= 3) {
      if (distance >= radius + 5 || (distance >= radius + 2 && acrossSpoke > 1.8)) return WALL;
      return PAVING;
    }
    return 0;
  };
}

function cathedralSite(seed, params) {
  const court = params.courtyardRadius;
  const aisle = Math.round(court * .46);
  const transept = Math.round(court * .51);
  const naveWidth = Math.max(2, params.axisWidth);
  const rotate = seed & 1;
  const highEnd = seed & 2 ? -1 : 1;
  return (localX, localY) => {
    const x = rotate ? localY : localX;
    const y = (rotate ? localX : localY) * highEnd;
    const ax = Math.abs(x);
    const ay = Math.abs(y);
    const nave = ax <= naveWidth;
    const sideAisle = Math.abs(ax - aisle) <= 1.5 && ay <= court - 3;
    const transverse = Math.abs(ay - transept) <= 1.5 && ax <= court - 1;
    const sanctuary = ax <= 4 && Math.abs(y - (court - 5)) <= 4;
    if (nave || sideAisle || transverse || sanctuary) return PAVING;
    // Two chapels have a doorway on the transept side. Two-column piers leave
    // the nave readable and allow a full walk back via the lateral aisles.
    const chapelSide = ax >= court - 5 && ax <= court - 1 && Math.abs(y - transept) <= 4;
    if (chapelSide) return FLOOR;
    const pier = Math.abs(ax - (aisle - 3)) <= 1 && Math.abs(ay - 3) <= 1;
    return pier ? WALL : 0;
  };
}

function necropolisSite(seed, params) {
  const outer = params.radius;
  const inner = outer * (params.rings - 1) / params.rings;
  const wallWidth = params.wallWidth;
  const outerGate = (seed & 3) * Math.PI / 4;
  const innerGate = outerGate + Math.PI / 4;
  const outerGateX = Math.cos(outerGate), outerGateY = Math.sin(outerGate);
  const innerGateX = Math.cos(innerGate), innerGateY = Math.sin(innerGate);
  const circularRoad = Math.round((outer + inner) / 2);
  const cryptDistance = outer + 5;
  const cryptEnd = outer + 8;
  return (x, y) => {
    const distance = Math.hypot(x, y);
    const outerGateCross = Math.abs(x * outerGateY - y * outerGateX);
    const innerGateCross = Math.abs(x * innerGateY - y * innerGateX);
    const throughOuter = outerGateCross <= 1.6 && distance >= circularRoad - 1 && distance <= outer + 6;
    const throughInner = innerGateCross <= 1.6 && distance >= 2 && distance <= circularRoad + 1;
    if (throughOuter || throughInner || Math.abs(distance - circularRoad) <= 1.5 || distance <= 3.4) return PAVING;
    // Staggered gates guide players around the cemetery instead of directly
    // through both concentric walls. Reclose the generic straight cut only
    // along the curtain and keep the original fortification material.
    if (Math.abs(distance - outer) <= wallWidth || Math.abs(distance - inner) <= wallWidth) return WALL;
    if (Math.abs(distance - cryptDistance) <= 1.4) return FLOOR;
    const cryptAxis = Math.abs(x * innerGateX + y * innerGateY);
    if (cryptAxis <= 3 && Math.abs(distance - cryptEnd) <= 2) return FLOOR;
    if (cryptAxis <= 4 && Math.abs(distance - cryptEnd) <= 3) return WALL;
    return 0;
  };
}

export function applyCuratedSacredRecipe(fragment, recipe, context, params) {
  if (context.terrainPolicy !== FLOOR_GENERATION_VERSION) return fragment;
  const layout = layoutFor(recipe);
  if (!layout) return fragment;
  const period = sitePeriod(layout, params);
  const { x: left, y: top, width, height } = fragment.bounds;
  const right = left + width, bottom = top + height;
  const firstColumn = Math.floor((left + period / 2) / period);
  const lastColumn = Math.floor((right - 1 + period / 2) / period);
  const firstRow = Math.floor((top + period / 2) / period);
  const lastRow = Math.floor((bottom - 1 + period / 2) / period);
  const seed = combineSeed(Number(context.worldSeed ?? context.seed) >>> 0, recipe.id);

  // Iterate just the part of each site that this fragment owns. Classifying
  // world coordinates yields identical terrain on lazily generated seams.
  for (let row = firstRow; row <= lastRow; row++) {
    const centerY = row * period;
    for (let column = firstColumn; column <= lastColumn; column++) {
      const centerX = column * period;
      const siteSeed = combineSeed(seed, column, row);
      const classify = layout === "leyline-rings" ? leylineSite(period, siteSeed, params)
        : layout === "cathedral-aisles" ? cathedralSite(siteSeed, params) : necropolisSite(siteSeed, params);
      const startX = Math.max(left, Math.ceil(centerX - period / 2));
      const endX = Math.min(right, Math.ceil(centerX + period / 2));
      const startY = Math.max(top, Math.ceil(centerY - period / 2));
      const endY = Math.min(bottom, Math.ceil(centerY + period / 2));
      for (let y = startY; y < endY; y++) {
        for (let x = startX; x < endX; x++) {
          const index = (y - top) * width + x - left;
          const role = classify(x - centerX, y - centerY);
          if (role === 0) {
            // The legacy looping modifier projected a regular road grid.
            // Keep its floor and obstacles but give the leyline paving the
            // route material so both networks do not compete for attention.
            if (layout === "leyline-rings" && fragment.floorMaterialMap[index] === PAVING) {
              fragment.floorMaterialMap[index] = FLOOR;
            }
            continue;
          }
          const blocked = role === WALL;
          fragment.floorMask[index] = blocked ? 0 : 1;
          fragment.wallMask[index] = blocked ? 1 : 0;
          fragment.floorMaterialMap[index] = blocked ? 0 : role;
          fragment.wallMaterialMap[index] = blocked ? 1 : 0;
          fragment.protectedRouteMask[index] = blocked ? 0 : 1;
          fragment.objectMap[index] = 0;
          fragment.objectCollisionMask[index] = 0;
          fragment.decorationMap[index] = 0;
        }
      }
    }
  }
  return fragment;
}
