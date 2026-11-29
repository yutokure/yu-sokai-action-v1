import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { recipeExplorationParams } from "../../src/worldgen3/recipe-exploration.js";
import { CURATED_ROUTE_LAYOUTS } from "../../src/worldgen3/curated-recipe-routes.js";
import { CURATED_SACRED_RECIPE_LAYOUTS } from "../../src/worldgen3/curated-recipe-sacred.js";
import { CURATED_WATER_RECIPE_LAYOUTS } from "../../src/worldgen3/curated-recipe-water.js";
import { CURATED_RECIPE_LAYOUTS } from "../../src/worldgen3/curated-recipe-terrain.js";
import { validateManifest3, validateResource3 } from "../../src/mods3/validation.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const GOLDEN_RECIPE_ROOT = path.join(ROOT, "generated", "fantasy-realms", "fantasy-realms-golden-recipes");

const RECIPE_SPECS = Object.freeze([
  ["sylvan", "living-tree-labyrinth", "Living Tree Labyrinth", "forest-hamlet", "settlement-family", ["rootbound", "blooming"], ["forest", "rootbound", "blooming"]],
  ["crown", "royal-canal-city", "Royal Canal City", "canal-city", "city-family", ["ancient", "rebuilt"], ["urban", "ancient", "rebuilt"]],
  ["arcane", "leyline-network", "Leyline Network", "radial-road-network", "road-network-family", ["crystallized", "more-loops"], ["arcane", "crystal"]],
  ["celestial", "floating-sanctuary-isles", "Floating Sanctuary Isles", "skyland-clusters", "archipelago-family", ["crystallized", "blooming"], ["fantasy", "crystal", "blooming"]],
  ["sunlands", "oasis-network", "Oasis Network", "networked-oasis-basin", "basin-family", ["sandy", "ancient"], ["sand", "ancient"]],
  ["jade", "water-garden-city", "Water Garden City", "coastal-settlement", "settlement-family", ["mossy", "blooming"], ["jade", "mossy", "blooming"]],
  ["frost", "ice-crystal-cathedral", "Ice Crystal Cathedral", "crystal-cathedral", "temple-family", ["frozen", "crystallized"], ["frozen", "crystal"]],
  ["deepforge", "branch-mine-network", "Branch Mine Network", "mountain-pass-road", "road-network-family", ["branching", "excavated"], ["excavated", "stone"]],
  ["tidemire", "mangrove-coast", "Mangrove Coast", "kelp-coast", "coast-family", ["muddy", "rootbound"], ["coastal", "muddy", "rootbound"]],
  ["ruins", "multi-era-ruin", "Multi-Era Ruin", "multi-era-ruin", "ruin-family", ["ancient", "excavated"], ["ancient", "excavated", "ruined"]],
  ["shadow", "necropolis-fortress", "Necropolis Fortress", "shadow-citadel", "fortress-family", ["ancient", "darkened"], ["shadow", "ancient", "dark"]],
  ["infernal", "magma-river-province", "Magma River Province", "caldera-basin", "basin-family", ["charred", "obsidianized"], ["infernal", "charred", "obsidian"]]
]);

const REALM_RECIPE_VARIANTS = Object.freeze([
  ["living-frontier", "Organic Frontier", "organic-world-frontier", "organic-family", ["aura", "growth"], ["biological", "natural"]],
  ["forged-corridors", "Forged Corridors", "industrial-world-corridors", "industrial-family", ["patina", "path"], ["industrial", "infrastructure"]],
  ["crystal-nexus", "Crystal Nexus", "crystal-world-nexus", "crystal-family", ["aura", "scar"], ["crystal", "geometric"]],
  ["sacred-delta", "Sacred Delta", "delta-world-confluence", "delta-family", ["current", "growth"], ["tidal", "water"]],
  ["layered-terraces", "Layered Terraces", "strata-world-terraces", "strata-family", ["scar", "path"], ["layered", "stone"]],
  ["pilgrim-spines", "Pilgrim Spines", "infrastructure-world-spines", "infrastructure-family", ["path", "aura"], ["infrastructure", "geometric"]],
  ["liminal-rings", "Liminal Rings", "liminal-world-rings", "liminal-family", ["aura", "patina"], ["liminal", "atmospheric"]]
]);

export const REQUIRED_GOLDEN_KERNELS = Object.freeze([
  "archipelago-family", "basin-family", "coast-family", "road-network-family", "settlement-family",
  "city-family", "fortress-family", "temple-family", "ruin-family"
]);

const CURATED_LAYOUTS = {
  ...CURATED_RECIPE_LAYOUTS,
  ...CURATED_ROUTE_LAYOUTS,
  ...CURATED_SACRED_RECIPE_LAYOUTS,
  ...CURATED_WATER_RECIPE_LAYOUTS
};

export function buildGoldenRecipes() {
  const preserved = RECIPE_SPECS.map(([realm, id, name, generator, kernel, modifiers, traits]) => ({
    id,
    name,
    description: `${name} is a curated Fantasy Palette application of the standalone WorldGen 3.5 ${kernel} kernel.`,
    tags: ["golden-recipe", realm, kernel.replace(/-family$/, "")],
    semanticRoles: ["generator.composition"],
    traits: ["fantasy", "thematic", ...traits.filter(trait => !["fantasy", "thematic"].includes(trait))],
    usage: { generator: true, modifier: false, composer: true },
    reuseScope: "realm-local",
    realm,
    tier: "curated",
    generator: `worldgen-biomes:${generator}`,
    template: `worldgen-biomes:${kernel.replace(/-family$/, "")}-template`,
    modifiers: modifiers.map(modifier => `worldgen-biomes:${modifier}`),
    palette: `fantasy-${realm}:palette`,
    params: { explorationLayout: CURATED_LAYOUTS[id] },
    kernel
  }));
  const additions = RECIPE_SPECS.flatMap(([realm]) => REALM_RECIPE_VARIANTS.map(([suffix, name, generator, kernel, modifierSuffixes, traits]) => ({
    id: `${realm}-${suffix}`,
    name: `${name} — ${realm}`,
    description: `${name} combines a WorldGen 4.0 region-safe kernel with the ${realm} Realm Palette and declarative Realm Modifiers.`,
    tags: ["golden-recipe", "single-realm", realm, kernel.replace(/-family$/, "")],
    semanticRoles: ["generator.composition"],
    traits: ["fantasy", "thematic", ...traits],
    usage: { generator: true, modifier: false, composer: true },
    reuseScope: "realm-local",
    realm,
    tier: "curated",
    generator: `worldgen-biomes:${generator}`,
    template: `worldgen-biomes:${kernel.replace(/-family$/, "")}-template`,
    modifiers: modifierSuffixes.map(suffix => `fantasy-${realm}:${realm}-${suffix}`),
    palette: `fantasy-${realm}:palette`,
    params: recipeExplorationParams(kernel, realm),
    kernel
  })));
  const recipes = [...preserved, ...additions];
  const worldgenAllow = [...new Set(recipes.flatMap(recipe => [
    `generator:${recipe.generator.split(":")[1]}`,
    `generatorTemplate:${recipe.template.split(":")[1]}`,
    ...recipe.modifiers.filter(modifier => modifier.startsWith("worldgen-biomes:")).map(modifier => `modifier:${modifier.split(":")[1]}`)
  ]))].sort();
  const manifest = {
    api: "3.0",
    minimumRuntime: "4.0.0",
    features: ["resource-federation-v1", "catalog-recipes-v1", "worldgen-family-kernels-v2", "terrain-modifiers-v2", "modifier-kernels-v1"],
    kind: "map-visual",
    id: "fantasy-realms-golden-recipes",
    name: "Fantasy Realms Golden Recipes",
    version: "1.2.0",
    author: "Fantasy Realms Project",
    description: "Ninety-six curated one-way compositions: eight single-Realm recipes for each of twelve Fantasy Realms.",
    imports: [
      { pack: "worldgen-biomes", version: "^0.3.0", required: true, allow: worldgenAllow },
      ...RECIPE_SPECS.map(([realm]) => ({
        pack: `fantasy-${realm}`, version: "^1.1.0", required: true,
        allow: ["palette:palette", ...REALM_RECIPE_VARIANTS.flatMap(([, , , , modifiers]) => modifiers.map(suffix => `modifier:${realm}-${suffix}`))].filter((value, index, list) => list.indexOf(value) === index)
      }))
    ],
    content: { catalogRecipes: "recipes/golden.json" },
    usePolicy: "allow-list",
    exports: { catalogRecipe: recipes.map(recipe => recipe.id) }
  };
  validateManifest3(manifest);
  recipes.forEach((recipe, index) => validateResource3("catalogRecipe", recipe, `golden.recipes[${index}]`));
  const covered = new Set(recipes.map(recipe => recipe.kernel));
  const missing = REQUIRED_GOLDEN_KERNELS.filter(kernel => !covered.has(kernel));
  if (recipes.length !== 96 || RECIPE_SPECS.some(([realm]) => recipes.filter(recipe => recipe.realm === realm).length !== 8) || missing.length) throw new Error(`Golden Recipe coverage is incomplete: ${missing.join(", ")}`);
  if (recipes.some(recipe => recipe.modifiers.length > 2)) throw new Error("Golden Recipe modifiers exceed the explicit maximum of two");
  return Object.freeze({ manifest: Object.freeze(manifest), recipes: Object.freeze(recipes) });
}

export async function writeGoldenRecipes(outputRoot = GOLDEN_RECIPE_ROOT) {
  const built = buildGoldenRecipes();
  await mkdir(path.join(outputRoot, "recipes"), { recursive: true });
  await writeFile(path.join(outputRoot, "manifest.json"), `${JSON.stringify(built.manifest, null, 2)}\n`, "utf8");
  await writeFile(path.join(outputRoot, "recipes", "golden.json"), `${JSON.stringify(built.recipes, null, 2)}\n`, "utf8");
  return built;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const built = await writeGoldenRecipes();
  console.log(JSON.stringify({ output: GOLDEN_RECIPE_ROOT, recipes: built.recipes.length, realms: 12, recipesPerRealm: 8, preservedRecipes: RECIPE_SPECS.length }, null, 2));
}
