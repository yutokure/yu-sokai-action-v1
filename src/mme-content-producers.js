import { admitsBlueprintRawPipeline } from './worldgen45/mme-blueprint-corridors.js';
import { admitsGlassRawPipeline } from './worldgen45/mme-stained-glass-garden.js';
import { validateDigitalContent, requireDigitalFoundation, produceDigitalContent, verifyDigitalContent } from './worldgen45/mme-digital-content.js';
import { validateMegastructureContent, requireMegastructureFoundation, produceMegastructureContent, verifyMegastructureContent } from './worldgen45/mme-megastructure-content.js';
import { validateDreamContent, requireDreamFoundation, produceDreamContent, verifyDreamContent } from './worldgen45/mme-dream-content.js';
import { validateArtMediumContent, requireArtMediumFoundation, produceArtMediumContent, verifyArtMediumContent } from './worldgen45/mme-art-medium-content.js';
import { validateMicroscopicContent, requireMicroscopicFoundation, produceMicroscopicContent, verifyMicroscopicContent } from './worldgen45/mme-microscopic-content.js';
import { validateAbstractContent, requireAbstractFoundation, produceAbstractContent, verifyAbstractContent } from './worldgen45/mme-abstract-content.js';
import { validateReclamationContent, requireReclamationFoundation, produceReclamationContent, verifyReclamationContent } from './worldgen45/mme-reclamation-content.js';
import { validatePlanetContent, requirePlanetFoundation, producePlanetContent, verifyPlanetContent } from './worldgen45/mme-planet-content.js';
import { validateDecayContent, requireDecayFoundation, produceDecayContent, verifyDecayContent } from './worldgen45/mme-decay-content.js';
import { validateExtremeContent, requireExtremeFoundation, produceExtremeContent, verifyExtremeContent } from './worldgen45/mme-extreme-content.js';
import { validateWeatherContent, requireWeatherFoundation, produceWeatherContent, verifyWeatherContent } from './worldgen45/mme-weather-content.js';
import { validateSkyContent, produceSkyContent, verifySkyContent, requireSkyFoundation, requireSkyGeography, prepareSkyTopology } from './worldgen45/mme-sky-content.js';
import { validateUndergroundContent, requireUndergroundFoundation, produceUndergroundContent, verifyUndergroundContent } from './worldgen45/mme-underground-content.js';
import { produceInfrastructureContent, validateInfrastructureContent, validateInfrastructureProductBinding, verifyInfrastructureContent } from './worldgen45/mme-infrastructure-content.js';
import { validateRegionalContent, produceRegionalContent, verifyRegionalContent } from './worldgen45/mme-regional-content.js';
import { validateOceanContent, produceOceanContent, verifyOceanContent } from './worldgen45/mme-ocean-content.js';
import { validateRailProductBinding } from './worldgen45/mme-history-rail.js';
import { verifyTerrainSeal } from './worldgen45/mme-nature-fields.js';
import { produceFungalFloodplain, applyFloodplainBiomes, verifyFungalFloodplain } from './worldgen45/mme-nature-floodplain.js';
import { verifyHiddenValley } from './worldgen45/mme-nature-valley.js';
import { verifyKarstLandscape } from './worldgen45/mme-nature-karst.js';
import { verifyRecoveryLandscape } from './worldgen45/mme-nature-recovery.js';
import { produceHistoryContent, validateHistoryContent, verifyHistoryContent, requireHistoryFoundation } from './worldgen45/mme-history-content.js';
import { validateFairyTaleContent, produceFairyTaleContent, verifyFairyTaleContent } from './worldgen45/mme-fairy-tale.js';
import { produceUrbanContent, validateUrbanContent, verifyUrbanContent } from './worldgen45/mme-urban-content.js';
import { produceJapaneseContent, validateJapaneseContent, verifyJapaneseContent } from './worldgen45/mme-japanese-content.js';
import { produceFacilityContent, validateFacilityContent, verifyFacilityContent } from './worldgen45/mme-facility-content.js';
import { produceWorldTreeContent, validateWorldTreeContent, verifyWorldTreeContent } from './worldgen45/mme-world-tree.js';
import { validateMythContent, produceMythContent, verifyMythContent } from './worldgen45/mme-myth-content.js';
import { produceNatureContent, validateNatureContent, verifyNatureContent } from './worldgen45/mme-nature-content.js';

// Each descriptor binding selects its own producer, final-map verifier and source admission.
// Iteration at validation, generation and certification retains the original product order.
const inWorlds = (...worlds) => profile => worlds.includes(profile.world);
const usesRuntimeSource = profile => profile.source.kind !== 'sealed-build-time';
const always = () => true;
const categories = {
  historyContent: {
    validate: validateHistoryContent, produce: produceHistoryContent,
    verify: verifyHistoryContent, resultKey: 'mmeHistoryContent',
    needsTypedSource: profile => profile.world !== 'W05',
    foundation: requireHistoryFoundation,
    validateProduct: validateRailProductBinding
  },
  mythContent: {
    validate: validateMythContent, produce: produceMythContent,
    verify: verifyMythContent, resultKey: 'mmeMythContent',
    needsTypedSource: always
  },
  infrastructureContent: {
    validate: validateInfrastructureContent, produce: produceInfrastructureContent,
    verify: verifyInfrastructureContent, resultKey: 'mmeInfrastructureContent',
    needsTypedSource: usesRuntimeSource,
    validateProduct: validateInfrastructureProductBinding
  },
  japaneseContent: {
    validate: validateJapaneseContent, produce: produceJapaneseContent,
    verify: verifyJapaneseContent, resultKey: 'mmeJapaneseContent',
    needsTypedSource: always
  },
  urbanContent: {
    validate: validateUrbanContent, produce: produceUrbanContent,
    verify: verifyUrbanContent, resultKey: 'mmeUrbanContent',
    needsTypedSource: inWorlds('W01', 'W03', 'W04', 'W05', 'W06')
  },
  digitalContent: {
    validate: validateDigitalContent, produce: produceDigitalContent,
    verify: verifyDigitalContent, resultKey: 'mmeDigitalContent',
    needsTypedSource: inWorlds('W02', 'W03', 'W05'),
    foundation: requireDigitalFoundation
  },
  megastructureContent: {
    validate: validateMegastructureContent, produce: produceMegastructureContent,
    verify: verifyMegastructureContent, resultKey: 'mmeMegastructureContent',
    needsTypedSource: inWorlds('W02', 'W03'),
    foundation: requireMegastructureFoundation
  },
  dreamContent: {
    validate: validateDreamContent, produce: produceDreamContent,
    verify: verifyDreamContent, resultKey: 'mmeDreamContent',
    needsTypedSource: inWorlds('W02', 'W03', 'W04'),
    foundation: requireDreamFoundation
  },
  artMediumContent: {
    validate: validateArtMediumContent, produce: produceArtMediumContent,
    verify: verifyArtMediumContent, resultKey: 'mmeArtMediumContent',
    needsTypedSource: usesRuntimeSource,
    foundation: requireArtMediumFoundation
  },
  microscopicContent: {
    validate: validateMicroscopicContent, produce: produceMicroscopicContent,
    verify: verifyMicroscopicContent, resultKey: 'mmeMicroscopicContent',
    needsTypedSource: inWorlds('W01'),
    foundation: requireMicroscopicFoundation
  },
  abstractContent: {
    validate: validateAbstractContent, produce: produceAbstractContent,
    verify: verifyAbstractContent, resultKey: 'mmeAbstractContent',
    needsTypedSource: inWorlds('W02', 'W04', 'W05', 'W06'),
    foundation: requireAbstractFoundation
  },
  planetContent: {
    validate: validatePlanetContent, produce: producePlanetContent,
    verify: verifyPlanetContent, resultKey: 'mmePlanetContent',
    foundation: requirePlanetFoundation
  },
  decayContent: {
    validate: validateDecayContent, produce: produceDecayContent,
    verify: verifyDecayContent, resultKey: 'mmeDecayContent',
    needsTypedSource: inWorlds('W03', 'W04', 'W06'),
    foundation: requireDecayFoundation
  },
  facilityContent: {
    validate: validateFacilityContent, produce: produceFacilityContent,
    verify: verifyFacilityContent, resultKey: 'mmeFacilityContent',
    needsTypedSource: inWorlds('W01', 'W04', 'W06')
  },
  worldTreeContent: {
    validate: validateWorldTreeContent, produce: produceWorldTreeContent,
    verify: verifyWorldTreeContent, resultKey: 'mmeWorldTreeContent',
    needsTypedSource: inWorlds('W02', 'W03', 'W05', 'W06')
  },
  extremeContent: {
    validate: validateExtremeContent, produce: produceExtremeContent,
    verify: verifyExtremeContent, resultKey: 'mmeExtremeContent',
    needsTypedSource: usesRuntimeSource,
    foundation: requireExtremeFoundation
  },
  oceanContent: {
    validate: validateOceanContent, produce: produceOceanContent,
    verify: verifyOceanContent, resultKey: 'mmeOceanContent',
    needsTypedSource: inWorlds('W02', 'W03', 'W04', 'W06')
  },
  reclamationContent: {
    validate: validateReclamationContent, produce: produceReclamationContent,
    verify: verifyReclamationContent, resultKey: 'mmeReclamationContent',
    needsTypedSource: inWorlds('W01', 'W03', 'W04', 'W06'),
    foundation: requireReclamationFoundation
  },
  weatherContent: {
    validate: validateWeatherContent, produce: produceWeatherContent,
    verify: verifyWeatherContent, resultKey: 'mmeWeatherContent',
    needsTypedSource: usesRuntimeSource,
    foundation: requireWeatherFoundation
  },
  skyContent: {
    validate: validateSkyContent, produce: produceSkyContent,
    verify: verifySkyContent, resultKey: 'mmeSkyContent',
    needsTypedSource: always,
    foundation: requireSkyFoundation
  },
  undergroundContent: {
    validate: validateUndergroundContent, produce: produceUndergroundContent,
    verify: verifyUndergroundContent, resultKey: 'mmeUndergroundContent',
    needsTypedSource: profile => profile.world !== 'W03',
    foundation: requireUndergroundFoundation
  },
  regionalContent: {
    validate: validateRegionalContent, produce: produceRegionalContent,
    verify: verifyRegionalContent, resultKey: 'mmeRegionalContent',
    needsTypedSource: always
  },
  fairyTaleContent: {
    validate: validateFairyTaleContent, produce: produceFairyTaleContent,
    verify: verifyFairyTaleContent, resultKey: 'mmeFairyTaleContent',
    needsTypedSource: always
  },
  natureContent: {
    validate: validateNatureContent, produce: produceNatureContent
  },
};

const mmeContentBindingKeys = Object.freeze(Object.keys(categories));

const hydrationOrder = [
  'extremeContent', 'skyContent', 'digitalContent', 'megastructureContent', 'dreamContent',
  'artMediumContent', 'microscopicContent', 'abstractContent', 'planetContent', 'decayContent',
  'undergroundContent', 'historyContent', 'reclamationContent', 'weatherContent',
];

const productionOrder = [
  'historyContent', 'fairyTaleContent', 'mythContent', 'infrastructureContent',
  'japaneseContent', 'urbanContent', 'digitalContent', 'megastructureContent', 'dreamContent',
  'artMediumContent', 'abstractContent', 'planetContent', 'decayContent', 'facilityContent',
  'worldTreeContent', 'natureContent', 'extremeContent', 'microscopicContent', 'oceanContent',
  'skyContent', 'reclamationContent', 'weatherContent', 'undergroundContent',
  'regionalContent',
];

const verificationOrder = [
  'extremeContent', 'oceanContent', 'skyContent', 'reclamationContent', 'weatherContent',
  'undergroundContent', 'regionalContent', 'historyContent', 'fairyTaleContent', 'mythContent',
  'infrastructureContent', 'japaneseContent', 'urbanContent', 'digitalContent',
  'megastructureContent', 'dreamContent', 'artMediumContent', 'microscopicContent',
  'abstractContent', 'planetContent', 'decayContent', 'facilityContent', 'worldTreeContent',
];

function requireDigitalProducer(descriptor) {
  for (const world of ['W05', 'W04', 'W06', 'W03', 'W02']) {
    const logicalWorldId = `mme-19-${world.slice(1)}`;
    const bindings = descriptor?.bindings;
    if (descriptor?.logicalWorldId !== logicalWorldId && bindings?.digitalContent?.world !== world) continue;
    const buildOnly = world === 'W04' || world === 'W06';
    if (descriptor.logicalWorldId !== logicalWorldId || bindings?.digitalContent?.world !== world
        || (buildOnly && bindings.localSources?.length)) {
      throw new TypeError(`T19 ${world} hydration requires its own mandatory ${buildOnly ? 'build-only ' : ''}producer`);
    }
  }
}

function requireDigitalRawSource(profile, bindings) {
  if (!categories.digitalContent.needsTypedSource(profile)) return;
  const source = profile.source;
  const binding = bindings.localSources?.find(candidate => candidate.bindingId === source.bindingId);
  if (!binding || binding.sourceType !== 'algorithmPipeline' || binding.sourceRef !== source.resourceRef
      || Object.keys(binding.scope).length || Object.keys(binding.patchPolicy).length
      || binding.executionContract?.purpose !== 'preserve-raw') {
    throw new TypeError(`T19 ${profile.world} hydration requires its genuine empty-scope Raw ${source.pipelineId} source`);
  }
}

function hydrateMMEContent(artifact) {
  const descriptor = artifact?.descriptor;
  requireDigitalProducer(descriptor);
  const bindings = descriptor?.bindings;
  if (!bindings) return;
  if (bindings.historyContent?.world === 'W05') {
    validateHistoryContent(bindings.historyContent, descriptor.logicalWorldId);
    validateRailProductBinding(bindings, descriptor.worldGeographyRef);
  }
  for (const key of hydrationOrder) {
    const profile = bindings[key];
    if (!profile) continue;
    const category = categories[key];
    if (key !== 'decayContent' && key !== 'undergroundContent' && key !== 'historyContent') {
      category.validate(profile, descriptor.logicalWorldId);
    }
    category.foundation(artifact.provenance?.foundation?.generationBasis?.contract);
    if (key === 'skyContent') requireSkyGeography(bindings.geographyStructure, profile);
    if (key === 'digitalContent') requireDigitalRawSource(profile, bindings);
  }
}

function validateMMEContent(descriptor) {
  const bindings = descriptor.bindings;
  for (const key of mmeContentBindingKeys) {
    const profile = bindings[key];
    if (!profile) continue;
    const category = categories[key];
    category.validate(profile, descriptor.logicalWorldId);
    category.validateProduct?.(bindings, descriptor.worldGeographyRef);
    if (key === 'skyContent') requireSkyGeography(bindings.geographyStructure, profile);
  }
}

function requiredMMEContentSources(bindings) {
  const ids = new Set();
  for (const key of mmeContentBindingKeys) {
    const profile = bindings[key];
    if (profile && categories[key].needsTypedSource?.(profile)) ids.add(profile.source.bindingId);
  }
  for (const id of bindings.fairyTaleContent?.source.companionBindingIds ?? []) ids.add(id);
  return ids;
}

// Retain only witnesses named by an active category; unrelated Raw rasters can be released.
function createContentSources(bindings) {
  const primaryIds = new Set();
  for (const key of mmeContentBindingKeys) {
    const id = bindings[key]?.source?.bindingId;
    if (id) primaryIds.add(id);
  }
  const companionIds = new Set(bindings.fairyTaleContent?.source.companionBindingIds);
  const primary = new Map();
  const companions = [];
  return {
    record(witness) {
      const id = witness.binding.bindingId;
      if (primaryIds.has(id)) primary.set(id, witness);
      if (companionIds.has(id)) companions.push(witness);
    },
    forProfile: profile => primary.get(profile.source?.bindingId) ?? null,
    companions
  };
}

function admitsContentRawPipeline(descriptor, pipelineRef, materialized, compiled) {
  const bindings = descriptor.bindings;
  const args = [bindings.artMediumContent, descriptor.logicalWorldId, pipelineRef, bindings.localSources, materialized, compiled];
  return admitsGlassRawPipeline(...args) || admitsBlueprintRawPipeline(...args);
}

function localSourcePolicy(bindings, binding, patchBounds, selectionBounds) {
  const ownsSource = (profile, world) => profile?.world === world
    && binding.bindingId === profile.source.bindingId && binding.sourceRef === profile.source.resourceRef;
  return {
    bounds: !patchBounds && ownsSource(bindings.fairyTaleContent, 'W05')
      ? bindings.fairyTaleContent.source.executionBounds : patchBounds || selectionBounds,
    // PL18's original Raw call limits and #145's unprojected Raw tree are producer contracts.
    limits: ownsSource(bindings.oceanContent, 'W06') ? { maxOutputCells: 4096, maxMemoryBytes: 1048576 } : null,
    forceRaw: !patchBounds && ownsSource(bindings.worldTreeContent, 'W06')
  };
}

function prepareFloodplain(fragment, bindings, options) {
  if (bindings.natureContent?.world !== 'W05') return null;
  return produceFungalFloodplain(fragment, { profile: bindings.natureContent, ...options });
}

function prepareMMEContentTopology(fragment, bindings, sources, options) {
  const profile = bindings.skyContent;
  if (!profile) return null;
  const expectedTopology = prepareSkyTopology(fragment, {
    profile, typedSource: sources.forProfile(profile), ...options
  });
  const semanticMask = ['W01', 'W03', 'W05', 'W06'].includes(profile.world)
    ? new Uint8Array(options.semanticMask.length) : options.semanticMask;
  return { expectedTopology, semanticMask };
}

function produceMMEContent(fragment, bindings, sources, context) {
  const { qualityThresholds, meter, ...shared } = context;
  for (const key of productionOrder) {
    const profile = bindings[key];
    if (!profile) continue;
    // W05 Nature writes the fungal floodplain before spatial composition.
    if (key === 'natureContent' && profile.world === 'W05') continue;
    const options = { ...shared, profile, typedSource: sources.forProfile(profile) };
    if (key === 'natureContent') options.meter = meter;
    if (key === 'abstractContent') options.sceneRef = bindings.visualSceneRef;
    if (key === 'fairyTaleContent') {
      options.companionSources = sources.companions;
    }
    if (key === 'oceanContent') options.qualityThresholds = qualityThresholds();
    if (key === 'weatherContent' && ['W04', 'W05'].includes(profile.world)) {
      options.sourceAdmissionQuality = qualityThresholds();
    }
    categories[key].produce(fragment, options);
  }
}

function verifyNature(result, profile) {
  const fragment = result.world.fragment;
  const goal = result.mmeGoalIntegration;
  switch (profile.world) {
    case 'W06': result.mmeNatureContent = verifyHiddenValley(fragment, profile, goal); break;
    case 'W05': result.mmeNatureContent = verifyFungalFloodplain(fragment, profile, goal, result.mmeW05FinalMap); break;
    case 'W04': result.mmeNatureContent = verifyKarstLandscape(fragment, profile, goal); break;
    case 'W03': result.mmeNatureContent = verifyRecoveryLandscape(fragment, profile, goal); break;
    case 'W02': verifyTerrainSeal(fragment); break;
    case 'W01': result.mmeNatureContent = verifyNatureContent(fragment, profile, goal); break;
  }
}

function verifyMMEContent(result, bindings, sources, floor, view) {
  for (const key of verificationOrder) {
    const profile = bindings[key];
    if (!profile) continue;
    const category = categories[key];
    result[category.resultKey] = category.verify(
      result.world.fragment, profile, result.mmeGoalIntegration, result.mmeLandmarkIntegration,
      sources.forProfile(profile), floor, view
    );
  }
  if (bindings.natureContent) verifyNature(result, bindings.natureContent);
}

// Mod3Runtime is the composition root. The WorldGen bridge consumes this contract
// through its runtime; it does not load individual content implementations.
export const mmeContentProducers = Object.freeze({
  bindingKeys: mmeContentBindingKeys,
  hydrate: hydrateMMEContent,
  validate: validateMMEContent,
  requiredSources: requiredMMEContentSources,
  createSources: createContentSources,
  admitsRawPipeline: admitsContentRawPipeline,
  localSourcePolicy,
  prepareFloodplain,
  applyFloodplainBiomes,
  prepareTopology: prepareMMEContentTopology,
  produce: produceMMEContent,
  verify: verifyMMEContent
});
