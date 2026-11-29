import { createWorldgen45GameplayWorld } from "../worldgen45/gameplay-bridge.js";

function resourceProvider(resourceKind, createMethod, materializeMethod = null) {
  return Object.freeze({
    definition(runtime, entry, materialized = false) {
      return materialized && materializeMethod
        ? runtime[materializeMethod](entry.id)
        : runtime.resource(resourceKind, entry.id);
    },
    create(runtime, entry, options) {
      return runtime[createMethod](entry.id, options);
    }
  });
}

const providers = new Map([
  ["generator", resourceProvider("generator", "createGeneratorWorld")],
  ["fixed-map", resourceProvider("fixedMap", "createFixedWorld")],
  ["catalog-recipe", resourceProvider("catalogRecipe", "createCatalogRecipeWorld", "materializeCatalogRecipe")],
  ["world-composition", resourceProvider("worldComposition", "createWorldComposition", "materializeWorldComposition")]
]);

const worldgen45 = Object.freeze({
  definition(runtime, entry, materialized = false) {
    return materialized
      ? runtime.materializeWorldgen45Resource(entry.resourceKind, entry.resourceId)
      : runtime.resource(entry.resourceKind, entry.resourceId);
  },
  create: createWorldgen45GameplayWorld
});

// MME selection supplies an existing catalog entry. Its source group never
// chooses a second generator or alters the options forwarded to the World.
export function gameplayWorldProvider(entry) {
  if (entry.sourceSystem === "worldgen45") return worldgen45;
  const provider = providers.get(entry.kind);
  if (!provider) throw new Error(`未対応の生成タイプです: ${entry.kind}`);
  return provider;
}
