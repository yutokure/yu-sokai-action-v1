import { createMapFragment, setFragmentBindings, setFragmentCollision } from "../worldgen3/map-fragment.js";
import { FixedWorldMap } from "../worldgen3/world-map.js";
import { legacyFloorTypeCategory, legacyTextureCategory } from "../legacy-visual-registry.js";

const STANDARD_SET = "yu-standard-tiles:standard-materials";
const PROFILE_BINDINGS = Object.freeze({
  I: ["core:floor-checker", "core:wall-polygon-wall", "core:scene-geometry-neutral"],
  CM: ["surface-polished-stone", "wall-stone", "core:scene-medieval-castle"],
  CE: ["surface-wood-floor", "wall-wood", "core:scene-east-asian-shrine"],
  VF: ["surface-grass", "wall-root", "core:scene-verdant-forest"],
  VS: ["surface-swamp", "wall-root", "core:scene-wetland-fungal"],
  DA: ["surface-sand", "wall-sandstone", "core:scene-arid-frontier"],
  DV: ["surface-ash", "wall-volcanic", "core:scene-volcanic-infernal"],
  CW: ["surface-riverbank", "wall-canal", "core:scene-waterways-coast"],
  CR: ["surface-shallow-water", "wall-coral", "core:scene-reef-undersea"],
  CI: ["surface-snow", "wall-ice", "core:scene-ice-snow"],
  NC: ["core:floor-circuit-grid", "core:wall-neon-barrier", "core:scene-neon-cyber"],
  NS: ["core:floor-spaceship-panel", "core:wall-bulkhead-panel", "core:scene-space-hologram"],
  FI: ["core:floor-reactor-deck", "core:wall-utility-pipe-wall", "core:scene-industrial-factory"],
  FL: ["core:floor-laboratory-tile", "core:wall-laboratory-panel", "core:scene-laboratory-facility"],
  AD: ["core:floor-dream-ripple", "core:wall-wave-barrier", "core:scene-dream-festival"],
  AG: ["core:floor-hex-grid", "core:wall-crystal-lattice", "core:scene-crystal-geometric"],
  XH: ["core:floor-shattered-plane", "core:wall-shattered-wall", "core:scene-gothic-horror"],
  XC: ["core:floor-void-rift", "core:wall-void-frame", "core:scene-cosmic-void"],
  XP: ["core:floor-biotech-membrane", "core:wall-biotech-wall", "core:scene-organic-corruption"]
});

// Built-in generators have stable IDs.  Keep this table explicit so a
// generator name can never silently select a visual family by substring.
const BUILTIN_BINDINGS = Object.freeze({
  field: ["surface-grass", "wall-earth-bank", "core:scene-verdant-forest"],
  grid: ["surface-paved-road", "wall-concrete", "core:scene-modern-metropolis"],
  "open-space": ["surface-cobblestone", "wall-stone", "core:scene-geometry-neutral"],
  cave: ["surface-rough-rock", "wall-cave-rock", "core:scene-geometry-neutral"],
  maze: ["surface-polished-stone", "wall-stone", "core:scene-geometry-neutral"],
  "imperfect-maze": ["surface-polished-stone", "wall-stone", "core:scene-geometry-neutral"],
  rooms: ["surface-cobblestone", "wall-stone", "core:scene-medieval-castle"],
  "single-room": ["surface-cobblestone", "wall-stone", "core:scene-medieval-castle"],
  circle: ["surface-polished-stone", "wall-stone", "core:scene-geometry-neutral"],
  "narrow-maze": ["surface-rough-rock", "wall-cave-rock", "core:scene-geometry-neutral"],
  "wide-maze": ["surface-cobblestone", "wall-stone", "core:scene-medieval-castle"],
  snake: ["surface-paved-road", "wall-concrete", "core:scene-modern-metropolis"],
  mixed: ["surface-cobblestone", "wall-stone", "core:scene-geometry-neutral"],
  "circle-rooms": ["surface-polished-stone", "wall-stone", "core:scene-geometry-neutral"]
});

// Only legacy semantic hints that change the terrain meaning become material
// bindings.  Wear, cracks, moss, and color variation remain visual recipes in
// the adapter.  The order is explicit so mixed legacy hints stay deterministic.
const LEGACY_CATEGORY_BINDINGS = Object.freeze({
  water: ["surface-shallow-water", "wall-canal"],
  reef: ["surface-shallow-water", "wall-coral"],
  ice: ["surface-ice", "wall-ice"],
  volcanic: ["surface-lava", "wall-volcanic"],
  corruption: ["surface-ash", "wall-ruin"],
  nature: ["surface-grass", "wall-root"],
  shrine: ["surface-wood-floor", "wall-wood"],
  industrial: ["surface-metal-floor", "wall-metal"],
  abstract: ["surface-polished-stone", "wall-crystal"],
  medieval: ["surface-cobblestone", "wall-stone"],
  route: ["surface-trail", "wall-stone"],
  bridge: ["surface-paved-road", "wall-canal"],
  festive: ["surface-grass", "wall-stone"],
  hazard: ["surface-ash", "wall-ruin"],
  portal: ["surface-polished-stone", "wall-crystal"],
  glow: ["surface-polished-stone", "wall-crystal"]
});
const LEGACY_CATEGORY_PRIORITY = Object.freeze([
  "water", "reef", "ice", "volcanic", "corruption", "nature", "shrine", "industrial",
  "abstract", "medieval", "route", "bridge", "festive", "hazard", "portal", "glow"
]);

function hashGrid(grid) {
  let hash = 2166136261;
  for (const row of grid) for (const value of row) {
    hash ^= Number(value) ? 1 : 0;
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

function standard(material, appearance = {}) {
  return { materialSet: STANDARD_SET, material, appearance };
}

function procedural(asset, appearance = {}) {
  return { asset, appearance };
}

function binding(assetOrMaterial, appearance = {}) {
  return String(assetOrMaterial).startsWith("core:") ? procedural(assetOrMaterial, appearance) : standard(assetOrMaterial, appearance);
}

function standardGeneratorBinding(type) {
  return BUILTIN_BINDINGS[String(type || "").toLowerCase()] || ["core:floor-checker", "core:wall-polygon-wall", "core:scene-geometry-neutral"];
}

export function semanticBindingForMap(map, visualPlan = null) {
  const requestedChallengeProfile = map?.challengeAppearanceProfile;
  const challengeProfile = Object.hasOwn(PROFILE_BINDINGS, requestedChallengeProfile) ? requestedChallengeProfile : null;
  const profileCode = challengeProfile || (visualPlan?.legacy ? visualPlan.profileCode || "I" : null);
  const [floor, wall, theme] = profileCode ? PROFILE_BINDINGS[profileCode] || PROFILE_BINDINGS.I : standardGeneratorBinding(map?.type);
  return Object.freeze({
    floor: binding(floor),
    wall: binding(wall),
    theme,
    source: challengeProfile ? `challenge-profile:${challengeProfile}`
      : profileCode ? `legacy-profile:${profileCode}` : `standard-generator:${map?.type || "unknown"}`
  });
}

function validTint(value) {
  return typeof value === "string" && /^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/i.test(value) ? value.toLowerCase() : null;
}

function bindingIndex(table, byKey, base, tint) {
  const semantic = base.asset || `${base.materialSet || ""}/${base.material || ""}`;
  const key = `${semantic}|${tint || ""}`;
  if (byKey.has(key)) return byKey.get(key);
  if (table.length >= 256) return 0;
  const index = table.length;
  table[index] = tint ? { ...base, appearance: { ...(base.appearance || {}), tint } } : base;
  byKey.set(key, index);
  return index;
}

function legacyCellCategory(map, x, y) {
  const floor = legacyFloorTypeCategory(map?.tileMeta?.floorTypes?.get?.(`${x},${y}`));
  const texture = legacyTextureCategory(map?.tileMeta?.textures?.get?.(`${x},${y}`));
  const categories = new Set([floor, texture].filter(Boolean));
  return LEGACY_CATEGORY_PRIORITY.find(category => categories.has(category)) || null;
}

function bindingForLegacyCategory(selected, category, kind) {
  const override = LEGACY_CATEGORY_BINDINGS[category];
  if (!override) return selected[kind];
  return binding(override[kind === "floor" ? 0 : 1]);
}

export function attachSemanticWorldMap(map, visualPlan = null) {
  if (!map || map.mod3 || map.semanticMigration || !Array.isArray(map.grid) || !map.grid.length) return map;
  const height = map.grid.length;
  const width = map.grid[0]?.length || 0;
  if (!width || map.grid.some(row => !Array.isArray(row) || row.length !== width)) throw new Error("semantic migration requires a rectangular collision grid");
  const before = hashGrid(map.grid);
  const fragment = map.worldMap?.fragment || createMapFragment({ x: 0, y: 0, width, height });
  if (fragment.bounds.width !== width || fragment.bounds.height !== height) throw new Error("semantic migration WorldMap bounds do not match the compatibility grid");
  const selected = semanticBindingForMap(map, visualPlan);
  const floorBindings = [selected.floor], wallBindings = [selected.wall];
  const floorByTint = new Map(), wallByTint = new Map();
  floorByTint.set(`${selected.floor.materialSet || selected.floor.asset}/${selected.floor.material || ""}|`, 0);
  wallByTint.set(`${selected.wall.materialSet || selected.wall.asset}/${selected.wall.material || ""}|`, 0);
  const floorColors = map.tileMeta?.floorColors;
  const wallColors = map.tileMeta?.wallColors;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const index = y * width + x;
    const collision = map.grid[y][x] ? 1 : 0;
    if (!map.worldMap) setFragmentCollision(fragment, fragment.bounds.x + x, fragment.bounds.y + y, collision);
    const key = `${x},${y}`;
    const category = legacyCellCategory(map, x, y);
    const floorBase = bindingForLegacyCategory(selected, category, "floor");
    const wallBase = bindingForLegacyCategory(selected, category, "wall");
    if (collision) fragment.wallMaterialMap[index] = bindingIndex(wallBindings, wallByTint, wallBase, validTint(wallColors?.get?.(key)));
    else fragment.floorMaterialMap[index] = bindingIndex(floorBindings, floorByTint, floorBase, validTint(floorColors?.get?.(key)));
  }
  setFragmentBindings(fragment, "floor", floorBindings);
  setFragmentBindings(fragment, "wall", wallBindings);
  const worldMap = map.worldMap || new FixedWorldMap(fragment, { forceBorder: false });
  const afterGrid = worldMap.toGrid(worldMap.bounds);
  const after = hashGrid(afterGrid);
  if (before !== after || afterGrid.some((row, y) => row.some((value, x) => value !== (map.grid[y][x] ? 1 : 0)))) throw new Error(`semantic migration changed collision: ${before} != ${after}`);
  map.worldMap = worldMap;
  map.semanticMigration = Object.freeze({ source: selected.source, theme: selected.theme, unresolved: 0, collisionHashBefore: before, collisionHashAfter: after, gridHashBefore: before, gridHashAfter: after });
  return map;
}

export function semanticProfileCatalog() {
  return PROFILE_BINDINGS;
}

export function builtinSemanticCatalog() {
  return BUILTIN_BINDINGS;
}
