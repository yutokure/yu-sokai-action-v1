// Resource requirements are derived after input normalization. Builder and Loader
// use this table; the Loader always checks its own strictly parsed resources.
export function requiredResourceFeatures(type, resource) {
  const required = new Set();
  if (resource.noiseABI !== undefined) required.add("mme-noise-v2");
  const semanticFields = ["semanticRoles", "traits", "usage", "reuseScope", "realm", "shareGroup"];
  if (semanticFields.some(field => resource[field] !== undefined) || ["realmProfile", "palette", "assetCollection", "objectSet", "audioAsset"].includes(type)) {
    required.add("resource-federation-v1");
  }
  if (["generatorTemplate", "catalogRecipe"].includes(type)) required.add("catalog-recipes-v1");
  if (type === "generatorTemplate" && resource.bindingSlots !== undefined) required.add("cross-realm-palette-v1");
  if (type === "catalogRecipe" && ["secondaryPalette", "secondarySlots"].some(field => resource[field] !== undefined)) required.add("cross-realm-palette-v1");
  if (["worldArchitecture", "worldComposition"].includes(type)) required.add("world-composition-v1");
  if (type === "generator") {
    if (resource.role !== undefined || resource.family !== undefined || resource.params !== undefined || resource.profile !== undefined) {
      required.add("worldgen-profiles-v1");
    }
    if (resource.graph?.nodes?.some(node => node.type === "fantasy-exploration-v2")) {
      required.add("fantasy-exploration-v2");
      required.add("global-field-seeding-v1");
    }
    const indexedOutput = Object.values(resource.graph?.outputs || {}).some(output => output && typeof output === "object" && output.encoding === "index");
    if (indexedOutput) required.add("indexed-map-output-v1");
    const bindingOutputs = Object.values(resource.graph?.outputs || {}).filter(output => output && typeof output === "object" && output.bindings);
    if (bindingOutputs.length) required.add("semantic-material-bindings-v1");
    if (bindingOutputs.some(output => JSON.stringify(output.bindings).includes('"core:'))) required.add("core-procedural-assets-v1");
    if (resource.biomeTable !== undefined || resource.atmosphere !== undefined) {
      required.add("local-biome-scenes-v1");
    }
    if (resource.semanticFeatures) required.add("semantic-features-v1");

  }
  if (type === "modifier") {
    required.add("terrain-modifiers-v1");
    if (resource.effectKernel !== undefined) required.add("modifier-kernels-v1");
  }
  if (type === "decorationSet") {
    const filters = resource.filters || {};
    if (["includeBiomes", "excludeBiomes", "floorMaterials", "wallMaterials"].some(key => filters[key] !== undefined)) {
      required.add("filtered-decorations-v1");
    }
    if (resource.placement?.mode === "candidate" || filters.candidateSources !== undefined) {
      required.add("candidate-landmarks-v1");
    }
    if (resource.criticalCellExclusion !== undefined || (resource.entries || []).some(entry => entry.semanticTags || entry.minimapRole !== undefined)) {
      required.add("visual-recipes-v1");
    }
    if ((resource.entries || []).some(entry => entry.proceduralAsset)) required.add("core-procedural-assets-v1");
  }
  if (type === "surfaceTreatmentSet") required.add("visual-recipes-v1");
  if (type === "materialSet" && [...(resource.floors || []), ...(resource.walls || [])].some(material => material.proceduralAsset)) {
    required.add("core-procedural-assets-v1");
  }
  if (type === "visualScene" && resource.coreStyle) required.add("core-procedural-assets-v1");
  if (type === "visualScene" && resource.surfaceTreatmentSets?.length) required.add("visual-recipes-v1");
  if (type === "fixedMap" && (resource.imageMap?.regionMap !== undefined || resource.biomeTable !== undefined || resource.atmosphere !== undefined)) {
    required.add("fixed-region-map-v1");
  }
  const worldgen45Feature = {
    algorithmKernel: "algorithm-kernels-v1",
    algorithmPipeline: "algorithm-pipelines-v1",
    macroLandmass: "macro-landmass-v1",
    environmentalField: "environmental-fields-v1",
    macroFeatureNetwork: "macro-feature-network-v1",
    biomeArchitecture: "biome-architecture-v1",
    ecotoneProfile: "ecotone-v1",
    worldGeography: "world-geography-v1"
  }[type];
  if (worldgen45Feature) required.add(worldgen45Feature);
  if (type === 'algorithmPipeline' && resource.runtimeEnvelope !== undefined) required.add('pipeline-runtime-envelope-v1');
  const algorithmParams = type === 'algorithmKernel' ? [resource.params]
    : type === 'algorithmPipeline' ? (resource.nodes || []).map(node => node.params) : [];
  // Presence is enough: malformed or unsupported ABI values must never let a
  // package be accepted by an older Host that ignores the new parameter.
  if (algorithmParams.some(params => params && Object.hasOwn(params, 'completionABI'))) required.add('wfc-overlapping-strict-v1');
  if (algorithmParams.some(params => params && Object.hasOwn(params, 'numericalABI'))) required.add('poisson-disk-numeric-v2');
  if (type === 'worldGeography' && resource.coastMaterialPolicy !== undefined) required.add('mme-coast-material-v2');
  if (type === "environmentalField") {
    const samplerInputs = resource.sampler && typeof resource.sampler === "object" ? (resource.sampler.inputs || []) : [];
    const macroInputs = [...(resource.inputs || []), ...samplerInputs].filter(reference => reference?.type === "macroLandmass");
    if (macroInputs.length) required.add("macro-landmass-v1");
  }
  if (type === "worldGeography" && resource.backend?.mode === "fixed") required.add("fixed-geography-v1");
  return Object.freeze([...required]);
}
