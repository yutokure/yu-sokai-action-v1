import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { recipeExplorationParams } from "../../src/worldgen3/recipe-exploration.js";
import { validateManifest3, validateResource3 } from "../../src/mods3/validation.js";
import { REALMS } from "../../mods/fantasy-realms/world-cards.mjs";
import { CROSS_REALM_MATRIX, CROSS_REALM_SECONDARY_SLOTS } from "../../mods/fantasy-realms/cross-realm-matrix.mjs";
import { buildGoldenRecipes } from "./build-golden-recipes.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const FANTASY_WORLDGEN_COMPOSITION_ROOT = path.join(ROOT, "generated", "fantasy-realms", "fantasy-realms-worldgen-compositions");

const REALM_MODIFIER_SUFFIXES = Object.freeze(["aura", "patina", "growth", "path", "scar", "current"]);
const WORLD_ARCHITECTURES = Object.freeze([
  "continental", "archipelago", "ring", "radial", "watershed", "linear-journey", "hub-and-spoke", "nested",
  "fractured", "spiral", "grid-provinces", "voronoi-provinces", "mountain-spine", "coastline", "crater-world"
]);

function title(value) {
  return value.split("-").map(part => `${part[0].toUpperCase()}${part.slice(1)}`).join(" ");
}

export function explicitRealmPairs() {
  const known = new Set(REALMS.map(realm => realm.id));
  const result = CROSS_REALM_MATRIX.map(([primary, secondary]) => Object.freeze([primary, secondary]));
  const keys = result.map(pair => [...pair].sort().join("|"));
  if (result.some(([primary, secondary]) => primary === secondary || !known.has(primary) || !known.has(secondary))) throw new Error("Cross-Realm matrix contains an invalid Realm pair");
  if (result.length !== 66 || new Set(keys).size !== 66) throw new Error(`Fantasy Realm pair matrix must contain 66 unique checked-in entries, received ${result.length}/${new Set(keys).size}`);
  return Object.freeze(result);
}

export function buildFantasyWorldgenCompositions() {
  const pairs = explicitRealmPairs();
  const recipes = CROSS_REALM_MATRIX.map(([primaryRealm, secondaryRealm, kernel, generator, primaryModifier, secondaryModifier]) => {
    const id = `${primaryRealm}-${secondaryRealm}-confluence`;
    return {
      id,
      name: `${title(primaryRealm)} × ${title(secondaryRealm)} Confluence`,
      description: `Explicit cross-Realm recipe for ${primaryRealm} and ${secondaryRealm}; secondary semantic slots are selected deterministically.`,
      tags: ["cross-realm", "pair-matrix", primaryRealm, secondaryRealm],
      semanticRoles: ["generator.composition"],
      traits: ["fantasy", "thematic", "layered"],
      usage: { generator: true, modifier: false, composer: true },
      reuseScope: "universal",
      tier: "curated",
      generator: `worldgen-biomes:${generator}`,
      template: `worldgen-biomes:${kernel.replace(/-family$/, "")}-template`,
      modifiers: [`fantasy-${primaryRealm}:${primaryRealm}-${primaryModifier}`, `fantasy-${secondaryRealm}:${secondaryRealm}-${secondaryModifier}`],
      palette: `fantasy-${primaryRealm}:palette`,
      secondaryPalette: `fantasy-${secondaryRealm}:palette`,
      secondarySlots: [...CROSS_REALM_SECONDARY_SLOTS],
      params: recipeExplorationParams(kernel, primaryRealm, secondaryRealm),
      kernel
    };
  });
  const golden = buildGoldenRecipes().recipes;
  const compositions = Array.from({ length: 20 }, (_, index) => {
    const architecture = WORLD_ARCHITECTURES[index % WORLD_ARCHITECTURES.length];
    const crossIndexes = [index * 3 % recipes.length, (index * 3 + 17) % recipes.length, (index * 3 + 41) % recipes.length];
    const single = golden[(index * 5 + 7) % golden.length];
    return {
      id: `fantasy-world-${String(index + 1).padStart(2, "0")}-${architecture}`,
      name: `Fantasy World ${String(index + 1).padStart(2, "0")} — ${title(architecture)}`,
      description: `A non-recursive four-archetype Fantasy World Composition using the ${architecture} Macro sampler.`,
      tags: ["fantasy", "world-composition", "cross-realm"],
      semanticRoles: ["world.composition"],
      traits: ["fantasy", "thematic", "layered"],
      usage: { generator: false, modifier: false, composer: true },
      reuseScope: "universal",
      architecture: `worldgen-biomes:${architecture}`,
      macroScale: 128 + index % 4 * 32,
      biomeScale: 32,
      regions: [
        ...crossIndexes.map((recipeIndex, regionIndex) => ({
          id: `confluence-${regionIndex + 1}`,
          weight: 1 + (index + regionIndex) % 3,
          biomes: [{ recipe: recipes[recipeIndex].id, weight: 1 }]
        })),
        { id: "single-realm-anchor", weight: 2, biomes: [{ recipe: `fantasy-realms-golden-recipes:${single.id}`, weight: 1 }] }
      ]
    };
  });

  const worldgenAllow = [...new Set([
    ...recipes.flatMap(recipe => [`generator:${recipe.generator.split(":")[1]}`, `generatorTemplate:${recipe.template.split(":")[1]}`]),
    ...WORLD_ARCHITECTURES.map(id => `worldArchitecture:${id}`)
  ])].sort();
  const manifest = {
    api: "3.0",
    minimumRuntime: "4.0.0",
    features: ["resource-federation-v1", "catalog-recipes-v1", "worldgen-family-kernels-v2", "terrain-modifiers-v2", "modifier-kernels-v1", "cross-realm-palette-v1", "world-composition-v1"],
    kind: "map-visual",
    id: "fantasy-realms-worldgen-compositions",
    name: "Fantasy Realms Cross-Realm Recipes and World Compositions",
    version: "1.1.0",
    author: "Fantasy Realms Project",
    description: "The explicit 66-pair cross-Realm matrix and twenty Chunked Macro Fantasy World Compositions.",
    imports: [
      { pack: "worldgen-biomes", version: "^0.3.0", required: true, allow: worldgenAllow },
      ...REALMS.map(realm => ({
        pack: `fantasy-${realm.id}`, version: "^1.1.0", required: true,
        allow: ["palette:palette", ...REALM_MODIFIER_SUFFIXES.map(suffix => `modifier:${realm.id}-${suffix}`)]
      })),
      { pack: "fantasy-realms-golden-recipes", version: "^1.1.0", required: true, allow: golden.map(recipe => `catalogRecipe:${recipe.id}`) }
    ],
    content: { catalogRecipes: "recipes/cross-realm.json", worldCompositions: "worlds/compositions.json" },
    usePolicy: "allow-list",
    exports: { catalogRecipe: recipes.map(recipe => recipe.id), worldComposition: compositions.map(composition => composition.id) }
  };
  validateManifest3(manifest);
  recipes.forEach((recipe, index) => validateResource3("catalogRecipe", recipe, `crossRealm.recipes[${index}]`));
  compositions.forEach((composition, index) => validateResource3("worldComposition", composition, `fantasy.worldCompositions[${index}]`));
  if (recipes.length !== 66 || compositions.length !== 20) throw new Error(`Fantasy WorldGen 4 matrix must be 66 recipes / 20 compositions, received ${recipes.length} / ${compositions.length}`);
  return Object.freeze({ manifest: Object.freeze(manifest), pairs, recipes: Object.freeze(recipes), compositions: Object.freeze(compositions) });
}

export async function writeFantasyWorldgenCompositions(outputRoot = FANTASY_WORLDGEN_COMPOSITION_ROOT) {
  const built = buildFantasyWorldgenCompositions();
  await mkdir(path.join(outputRoot, "recipes"), { recursive: true });
  await mkdir(path.join(outputRoot, "worlds"), { recursive: true });
  await writeFile(path.join(outputRoot, "manifest.json"), `${JSON.stringify(built.manifest, null, 2)}\n`, "utf8");
  await writeFile(path.join(outputRoot, "recipes", "cross-realm.json"), `${JSON.stringify(built.recipes, null, 2)}\n`, "utf8");
  await writeFile(path.join(outputRoot, "worlds", "compositions.json"), `${JSON.stringify(built.compositions, null, 2)}\n`, "utf8");
  return built;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const built = await writeFantasyWorldgenCompositions();
  console.log(JSON.stringify({ output: FANTASY_WORLDGEN_COMPOSITION_ROOT, pairRecipes: built.recipes.length, worldCompositions: built.compositions.length }, null, 2));
}
