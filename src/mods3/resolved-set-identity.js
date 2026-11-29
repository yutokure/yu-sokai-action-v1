import { COMPOSED_GENERATOR_KERNEL_VERSION, EXTENDED_GENERATOR_KERNEL_VERSION, FEDERATED_GENERATOR_KERNEL_VERSION, GENERATOR_KERNEL_VERSION, PROFILED_GENERATOR_KERNEL_VERSION, WORLDGEN45_FEATURES, WORLDGEN45_RESOURCE_TYPES, WORLDGEN45_RUNTIME_VERSION } from "./constants.js";

// Shared canonical identity builder. It does not resolve or mutate packages.
export function resolvedModSetIdentity(order, worldSeed) {
  const extendedKernel = order.some(pack => (pack.manifest.features || []).includes("global-field-seeding-v1")
    || (pack.manifest.features || []).includes("indexed-map-output-v1"));
  const profiledKernel = order.some(pack => (pack.manifest.features || []).includes("worldgen-profiles-v1")
    || (pack.manifest.features || []).includes("terrain-modifiers-v1"));
  const federatedKernel = order.some(pack => (pack.manifest.features || []).includes("worldgen-family-kernels-v2")
    || (pack.manifest.features || []).includes("terrain-modifiers-v2"));
  const composedKernel = order.some(pack => ["modifier-kernels-v1", "cross-realm-palette-v1", "world-composition-v1"]
    .some(feature => (pack.manifest.features || []).includes(feature)));
  const worldgen45 = order.some(pack => (pack.manifest.features || []).some(feature => WORLDGEN45_FEATURES.includes(feature)));
  const resolved = {
    generatorVersion: composedKernel ? COMPOSED_GENERATOR_KERNEL_VERSION : federatedKernel ? FEDERATED_GENERATOR_KERNEL_VERSION : profiledKernel ? PROFILED_GENERATOR_KERNEL_VERSION : extendedKernel ? EXTENDED_GENERATOR_KERNEL_VERSION : GENERATOR_KERNEL_VERSION,
    worldSeed: Number(worldSeed) >>> 0,
    packs: order.map(pack => ({ id: pack.id, version: pack.version, integrity: pack.integrity })),
    resolvedGeneratorSet: [],
    resolvedModifierSet: [],
    resolvedBiomeSet: [],
    resolvedVisualSet: [],
    resolvedAudioSet: [],
    ...(composedKernel ? { resolvedFederatedSet: [], resolvedWorldSet: [] } : {}),
    ...(worldgen45 ? {
      worldgen45: {
        runtimeVersion: WORLDGEN45_RUNTIME_VERSION,
        features: [],
        resources: Object.fromEntries(WORLDGEN45_RESOURCE_TYPES.map(type => [type, []])),
        definitions: []
      }
    } : {})
  };
  for (const pack of order) {
    resolved.resolvedGeneratorSet.push(...(pack.resourceSummary.generator || []));
    resolved.resolvedModifierSet.push(...(pack.resourceSummary.modifier || []));
    resolved.resolvedBiomeSet.push(...(pack.resourceSummary.biome || []));
    resolved.resolvedVisualSet.push(...[
      ...(pack.resourceSummary.materialSet || []),
      ...(pack.resourceSummary.imageAtlas || []),
      ...(pack.resourceSummary.visualScene || []),
      ...(pack.resourceSummary.decorationSet || []),
      ...(pack.resourceSummary.animation || []),
      ...(pack.resourceSummary.particleEmitter || []),
      ...(pack.resourceSummary.fixedMap || [])
    ]);
    resolved.resolvedAudioSet.push(...(pack.resourceSummary.audioScene || []));
    if (composedKernel) {
      resolved.resolvedFederatedSet.push(...[
        ...(pack.resourceSummary.realmProfile || []),
        ...(pack.resourceSummary.palette || []),
        ...(pack.resourceSummary.assetCollection || []),
        ...(pack.resourceSummary.generatorTemplate || []),
        ...(pack.resourceSummary.catalogRecipe || []),
        ...(pack.resourceSummary.objectSet || []),
        ...(pack.resourceSummary.audioAsset || [])
      ]);
      resolved.resolvedWorldSet.push(...[
        ...(pack.resourceSummary.worldArchitecture || []),
        ...(pack.resourceSummary.worldComposition || [])
      ]);
    }
    if (worldgen45) {
      for (const feature of pack.manifest.features || []) if (WORLDGEN45_FEATURES.includes(feature) && !resolved.worldgen45.features.includes(feature)) resolved.worldgen45.features.push(feature);
      for (const type of WORLDGEN45_RESOURCE_TYPES) {
        resolved.worldgen45.resources[type].push(...(pack.resourceSummary[type] || []));
        for (const definition of pack.canonicalResourceDefinitions?.[type] || []) resolved.worldgen45.definitions.push(definition);
      }
    }
  }
  for (const key of ["resolvedGeneratorSet", "resolvedModifierSet", "resolvedBiomeSet", "resolvedVisualSet", "resolvedAudioSet"]) resolved[key].sort();
  if (composedKernel) for (const key of ["resolvedFederatedSet", "resolvedWorldSet"]) resolved[key].sort();
  if (worldgen45) {
    resolved.worldgen45.features.sort();
    for (const type of WORLDGEN45_RESOURCE_TYPES) resolved.worldgen45.resources[type].sort();
    resolved.worldgen45.definitions.sort((left, right) => `${left.type}:${left.id}`.localeCompare(`${right.type}:${right.id}`));
  }
  return resolved;
}
