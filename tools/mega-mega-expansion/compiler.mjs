import {validateDigitalContent,requireDigitalFoundation} from '../../src/worldgen45/mme-digital-content.js';
import {validateMegastructureContent,requireMegastructureFoundation} from '../../src/worldgen45/mme-megastructure-content.js';
import { validateDreamContent, requireDreamFoundation } from '../../src/worldgen45/mme-dream-content.js';
import {admitsBlueprintRawPipeline} from '../../src/worldgen45/mme-blueprint-corridors.js';
import {admitsGlassRawPipeline} from '../../src/worldgen45/mme-stained-glass-garden.js';
import {validateArtMediumContent,requireArtMediumFoundation} from '../../src/worldgen45/mme-art-medium-content.js';
import {validateMicroscopicContent,requireMicroscopicFoundation} from '../../src/worldgen45/mme-microscopic-content.js';
import {validateAbstractContent,requireAbstractFoundation} from '../../src/worldgen45/mme-abstract-content.js';
import { validateReclamationContent, requireReclamationFoundation } from '../../src/worldgen45/mme-reclamation-content.js';
import { validatePlanetContent, requirePlanetFoundation } from '../../src/worldgen45/mme-planet-content.js';
import { validateDecayContent, requireDecayFoundation } from '../../src/worldgen45/mme-decay-content.js';
import { validateExtremeContent, requireExtremeFoundation } from '../../src/worldgen45/mme-extreme-content.js';
import { validateWeatherContent, requireWeatherFoundation } from "../../src/worldgen45/mme-weather-content.js";
import { validateSkyContent, requireSkyFoundation, requireSkyGeography } from '../../src/worldgen45/mme-sky-content.js';
import { validateInfrastructureContent, validateInfrastructureProductBinding } from '../../src/worldgen45/mme-infrastructure-content.js';
import { validateRegionalContent } from '../../src/worldgen45/mme-regional-content.js';
import { validateOceanContent } from '../../src/worldgen45/mme-ocean-content.js';
import {validateRailProductBinding} from '../../src/worldgen45/mme-history-rail.js';
import { validateSchemaNode, validateSchemaDefinition } from './schema-validator.mjs';
import { strictMMESchema } from './strict-schema-successor.mjs';
import { validateGeographyStructure, validateGeographyStructureResources } from '../../src/worldgen45/mme-geography-structure.js';
import { authorizeCompiledArtifact } from "../../src/worldgen45/mme-dependency-authority.js";
import { buildFoundationIdentity, validateFoundationContract, generationVersionForContract } from "../../src/worldgen45/mme-foundation-identity.js";
import { derivePipelineWorkPlan } from "../../src/worldgen45/pipeline-work-contract.js";
import { compilePipelineExecutionPlan, validatePipelineExecutionContract } from "../../src/worldgen45/pipeline-execution-contract.js";
import { validateThematicProfile, normalizeThematicProfile, thematicEffectiveProfile, validateThematicTable, THEMATIC_TABLE } from "../../src/worldgen45/mme-thematic-stage.js";
import { validateComposites, normalizeComposites, compositeResourceRefs, validateCompositeResources } from '../../src/worldgen45/mme-composite.js';
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { canonicalResourceDefinition, stableStringify } from "../../src/mods3/hash.js";
import { satisfiesSemver } from "../../src/mods3/validation.js";
import { WORLDGEN45_RESOURCE_TYPES } from "../../src/mods3/constants.js";
import { compileAlgorithmPipeline } from "../../src/worldgen45/algorithm-pipeline.js";
import { worldgen45GameplayPipelineInputContract } from "../../src/worldgen45/gameplay-bridge.js";
import { resolvePipelineGameplayEndpoint } from "../../src/worldgen45/pipeline-gameplay-projection.js";
import { assertTypedValue, cloneTypedValue, isTypedValue } from "../../src/worldgen45/types.js";
import { normalizeExecutionBounds } from "../../src/worldgen45/execution-context.js";
import {
  MME_EXECUTION_LIMITS,
  validateMMELocalEditContracts,
  canonicalMMESerialize,
  compiledDescriptorSha256,
  mmeSha256Hex,
  selectionKeySha256
} from "../../src/worldgen45/mme-contract.js";
import { validateLandmarksV2, normalizeLandmarksV2, LANDMARK_V2 } from "../../src/worldgen45/mme-landmark-v2.js";
import { validateMMEB3ProfileBundle } from "../../src/worldgen45/mme-landmark-route.js";
import { WORLDGEN45_PSC_SOURCE_TYPE, consumeMaterializedStampBinding } from "../../src/worldgen45/pipeline-stamp-consumer.js";
import { pscSha256, validatePSCBuildReceipt, validatePSCDoorSidecar } from "../../src/worldgen45/mme-psc-structure.js";

import { normalizeSpatialIntent, validateSpatialIntent, validateSpatialSourceContracts } from "../../src/worldgen45/mme-spatial-intent.js";
import { normalizeRouteComposition, validateRouteComposition, validateRouteResources } from "../../src/worldgen45/mme-route-composition.js";
import { validateK1TerminalBinding } from "../../src/worldgen45/mme-k1-terminal.js";
import { validateGoalFields, validateLinearNetworks } from "./mex-11.4-fields.mjs";
import { validateCSCNetworkTerminals, validateStructuralContract } from "../../src/worldgen45/mme-csc.js";
import { expectedFungalAssembly, validateFungalContract } from "../../src/worldgen45/mme-fungal-producer.js";
import { validateConsumerPlacement } from "../../src/worldgen45/mme-composite-consumer-placement.js";
import { requireLifecycleStageTable, validateFloorStageBinding, validateRunLifecycle } from "../../src/worldgen45/mme-floor-lifecycle.js";
import { validateMMECooperativePlacement } from "../../src/worldgen45/mme-cooperative-placement.js";

import { validateUndergroundContent, requireUndergroundFoundation } from "../../src/worldgen45/mme-underground-content.js";
import { validateHistoryContent, requireHistoryFoundation } from "../../src/worldgen45/mme-history-content.js";
import { validateFairyTaleContent } from "../../src/worldgen45/mme-fairy-tale.js";
import { validateUrbanContent } from "../../src/worldgen45/mme-urban-content.js";
import { validateJapaneseContent } from "../../src/worldgen45/mme-japanese-content.js";
import { validateFacilityContent } from "../../src/worldgen45/mme-facility-content.js";
import { validateWorldTreeContent } from "../../src/worldgen45/mme-world-tree.js";
import { validateMythContent } from "../../src/worldgen45/mme-myth-content.js";
import { validateNatureContent } from "../../src/worldgen45/mme-nature-content.js";

const TOOL_DIRECTORY = path.dirname(fileURLToPath(import.meta.url));
const AUTHORING_SCHEMA = JSON.parse(fs.readFileSync(path.resolve(TOOL_DIRECTORY, "../../schemas/mme-logical-world-authoring-v1.schema.json"), "utf8"));
const COMPILED_SCHEMA = JSON.parse(fs.readFileSync(path.resolve(TOOL_DIRECTORY, "../../schemas/mme-compiled-world-v1.schema.json"), "utf8"));
const AUTHORING_SCHEMA_V2_BASE = JSON.parse(fs.readFileSync(path.resolve(TOOL_DIRECTORY, "../../schemas/mme-logical-world-authoring-v2.schema.json"), "utf8"));
const COMPILED_SCHEMA_V2_BASE = JSON.parse(fs.readFileSync(path.resolve(TOOL_DIRECTORY, "../../schemas/mme-compiled-world-v2.schema.json"), "utf8"));
const AUTHORING_SCHEMA_V2 = strictMMESchema(AUTHORING_SCHEMA_V2_BASE, 'authoring');
const COMPILED_SCHEMA_V2 = strictMMESchema(COMPILED_SCHEMA_V2_BASE, 'compiled');
for (const schema of [AUTHORING_SCHEMA, COMPILED_SCHEMA, AUTHORING_SCHEMA_V2, COMPILED_SCHEMA_V2]) validateSchemaDefinition(schema);
const SOURCE_TYPE_TO_RESOURCE = Object.freeze({
  generator: "generator",
  catalogRecipe: "catalogRecipe",
  algorithmPipeline: "algorithmPipeline"
});
const PORT = /^[a-z0-9][a-z0-9_-]{0,63}$/;
const BINDING_SOURCE = /^([a-z0-9][a-z0-9-]*)\.([a-z0-9][a-z0-9_-]{0,63})$/;
const MUTABLE_AUTHORING_FIELDS = new Set(["status", "decision", "evidence", "rejectionReason"]);
const LIMITS = Object.freeze({ values: 100_000, depth: 64 });

function deepFreeze(value) {
  if (!value || typeof value !== "object" || Object.isFrozen(value)) return value;
  for (const child of Object.values(value)) deepFreeze(child);
  return Object.freeze(value);
}

function isPlainObject(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function assertJsonValue(value, pathValue = "$", seen = new WeakSet(), state = { values: 0 }, depth = 0) {
  state.values += 1;
  if (state.values > LIMITS.values || depth > LIMITS.depth) throw new Error(`${pathValue}がJSON宣言データの上限を超えています`);
  if (value === null || typeof value === "string" || typeof value === "boolean") return;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new Error(`${pathValue}には有限値が必要です`);
    return;
  }
  if (!Array.isArray(value) && !isPlainObject(value)) throw new Error(`${pathValue}にはplain JSON値が必要です`);
  if (seen.has(value)) throw new Error(`${pathValue}に循環参照があります`);
  seen.add(value);
  if (Array.isArray(value)) {
    for (let index = 0; index < value.length; index++) assertJsonValue(value[index], `${pathValue}[${index}]`, seen, state, depth + 1);
  } else {
    for (const [key, child] of Object.entries(value)) {
      if (["__proto__", "prototype", "constructor"].includes(key)) throw new Error(`${pathValue}.${key}は使用できません`);
      assertJsonValue(child, `${pathValue}.${key}`, seen, state, depth + 1);
    }
  }
  seen.delete(value);
}

export function validateMMEAuthoringProfile(profile) {
  assertJsonValue(profile);
  const schema = profile.schemaVersion === "mme-logical-world-authoring-v2" ? AUTHORING_SCHEMA_V2 : AUTHORING_SCHEMA;
  validateSchemaNode(profile, schema, schema, "$authoring");
  if (profile.foundationContract?.generationVersion === 'mme-generation-v2'
    && /^G(?:2[5-9]|3[0-6])$/.test(profile.authoringPresetRefs?.geography || '') && !Object.hasOwn(profile, 'geographyStructure')) {
    throw new TypeError('mme-generation-v2 D2 authoring requires an explicit geographyStructure mode');
  }
  if (Object.hasOwn(profile, 'geographyStructure')) {
    validateGeographyStructure(profile.geographyStructure);
    if (profile.authoringPresetRefs?.geography !== profile.geographyStructure.presetId) throw new TypeError('geographyStructure preset differs from authoringPresetRefs.geography');
    if (profile.foundationContract?.generationVersion !== 'mme-generation-v2') throw new TypeError('geographyStructure requires mme-generation-v2');
  }
  if (Object.hasOwn(profile, "k1TerminalBinding")) validateK1TerminalBinding(profile.k1TerminalBinding);
  if (profile.extremeContent) { requireExtremeFoundation(profile.foundationContract); validateExtremeContent(profile.extremeContent, profile.logicalWorldId); }
  if(profile.artMediumContent){requireArtMediumFoundation(profile.foundationContract);validateArtMediumContent(profile.artMediumContent,profile.logicalWorldId);}
  if(profile.reclamationContent){requireReclamationFoundation(profile.foundationContract);validateReclamationContent(profile.reclamationContent,profile.logicalWorldId);}
  if(profile.weatherContent){requireWeatherFoundation(profile.foundationContract);validateWeatherContent(profile.weatherContent,profile.logicalWorldId);}
  if (profile.skyContent) { requireSkyFoundation(profile.foundationContract); validateSkyContent(profile.skyContent, profile.logicalWorldId);requireSkyGeography(profile.geographyStructure,profile.skyContent); }
  if(profile.undergroundContent){requireUndergroundFoundation(profile.foundationContract);validateUndergroundContent(profile.undergroundContent,profile.logicalWorldId);}
  if (profile.historyContent) { requireHistoryFoundation(profile.foundationContract); validateHistoryContent(profile.historyContent, profile.logicalWorldId); validateRailProductBinding(profile,profile.worldGeographyRef); }
  if (profile.mythContent) validateMythContent(profile.mythContent, profile.logicalWorldId);
  if (profile.infrastructureContent) {validateInfrastructureContent(profile.infrastructureContent, profile.logicalWorldId);validateInfrastructureProductBinding(profile,profile.worldGeographyRef);}
  if (profile.japaneseContent) validateJapaneseContent(profile.japaneseContent, profile.logicalWorldId);
  if (profile.urbanContent) validateUrbanContent(profile.urbanContent, profile.logicalWorldId);
  if(['W04','W06'].includes(profile.digitalContent?.world)&&profile.localSourceBindings.length)throw new TypeError('T19 W04/W06 build-only source forbids Runtime local bindings');
  if(profile.digitalContent){requireDigitalFoundation(profile.foundationContract);validateDigitalContent(profile.digitalContent,profile.logicalWorldId);if(['W02','W03','W05'].includes(profile.digitalContent.world)){const s=profile.digitalContent.source,b=profile.localSourceBindings.find(b=>b.bindingId===s.bindingId);if(!b||b.sourceType!=='algorithmPipeline'||b.sourceRef!==s.resourceRef||Object.keys(b.scope).length||Object.keys(b.patchPolicy).length||b.executionContract?.purpose!=='preserve-raw')throw Error(`T19 ${profile.digitalContent.world} authoring requires its genuine empty-scope Raw ${s.pipelineId} source`);}}
  if(profile.megastructureContent){requireMegastructureFoundation(profile.foundationContract);validateMegastructureContent(profile.megastructureContent,profile.logicalWorldId);}
  if(profile.dreamContent){requireDreamFoundation(profile.foundationContract);validateDreamContent(profile.dreamContent,profile.logicalWorldId);}
  if(profile.microscopicContent){requireMicroscopicFoundation(profile.foundationContract);validateMicroscopicContent(profile.microscopicContent,profile.logicalWorldId);}
  if(profile.abstractContent){requireAbstractFoundation(profile.foundationContract);validateAbstractContent(profile.abstractContent,profile.logicalWorldId);}
  if(profile.planetContent){requirePlanetFoundation(profile.foundationContract);validatePlanetContent(profile.planetContent,profile.logicalWorldId);}
  if(profile.decayContent){requireDecayFoundation(profile.foundationContract);validateDecayContent(profile.decayContent,profile.logicalWorldId);}
  if (profile.facilityContent) validateFacilityContent(profile.facilityContent, profile.logicalWorldId);
  if (profile.worldTreeContent) validateWorldTreeContent(profile.worldTreeContent, profile.logicalWorldId);
  if (profile.oceanContent) validateOceanContent(profile.oceanContent, profile.logicalWorldId);
  if (profile.regionalContent) validateRegionalContent(profile.regionalContent, profile.logicalWorldId);
  if (profile.fairyTaleContent) validateFairyTaleContent(profile.fairyTaleContent, profile.logicalWorldId);
  if (profile.fairyTaleContent?.source.projectionRevision === 'pl31-whole-glass-gardens-v2' && profile.foundationContract?.generationVersion !== 'mme-generation-v2') throw new TypeError('successor glass projection requires an explicit mme-generation-v2 contract');
  if (profile.natureContent) validateNatureContent(profile.natureContent, profile.logicalWorldId);
  validateGoalFields(profile);
  if (Object.hasOwn(profile, "linearNetworks")) validateLinearNetworks(profile.linearNetworks);
  if (Object.hasOwn(profile, "structuralContract")) validateStructuralContract(profile.structuralContract, { patches: profile.localSourceBindings, packageId: profile.packageId });
  validateCSCNetworkTerminals(profile.structuralContract, profile.linearNetworks);
  if (Object.hasOwn(profile, "fungalContract") && !Object.hasOwn(profile, "fungalAssembly")) throw new TypeError("fungalContract requires its Builder-pinned fungalAssembly");
  if (Object.hasOwn(profile, "fungalAssembly")) expectedFungalAssembly({ ...profile, localSources: profile.localSourceBindings }, profile.logicalWorldId);
  if (Object.hasOwn(profile, "fungalContract")) validateFungalContract(profile.fungalContract);
  if (Object.hasOwn(profile, "compositeConsumerPlacement")) validateConsumerPlacement(profile.compositeConsumerPlacement, { ...profile, localSources: profile.localSourceBindings });
  if (Object.hasOwn(profile, "thematicStageProfile")) validateThematicProfile(profile.thematicStageProfile, profile);
  // MEX-11.8: a lifecycle World is a root with its Floor Stage table; a
  // floorStage binding exists only on the compiled leaf of one v2 Stage.
  if (Object.hasOwn(profile, "runLifecycle")) {
    validateRunLifecycle(profile.runLifecycle, { floorCount: profile.depthProfile?.floorProgression?.length });
    if (!Object.hasOwn(profile, "floorStage") && profile.thematicStageProfile?.schemaVersion !== "mme-thematic-stage-profile-v2") {
      const error = new Error("lifecycle World requires its Floor Stage table"); error.code = "E_STAGE_REQUIRED"; throw error;
    }
  }
  if (Object.hasOwn(profile, "floorStage")) {
    validateFloorStageBinding(profile.floorStage);
    if (Object.hasOwn(profile, "thematicStageProfile") || !Object.hasOwn(profile, "runLifecycle")) throw new TypeError("floorStage is a lifecycle leaf binding");
  }
  validateMMELocalEditContracts(profile.localSourceBindings);
  for (const source of profile.localSourceBindings) if (source.patchPolicy?.cooperativePlacement !== undefined) {
    validateMMECooperativePlacement(source.patchPolicy.cooperativePlacement, source);
  }
  if (profile.spatialIntent) validateSpatialIntent(profile.spatialIntent, profile.localSourceBindings);
  if (Object.hasOwn(profile, "routeComposition")) validateRouteComposition(profile.routeComposition, profile);
  if (Object.hasOwn(profile, 'compositeRecipes')) validateComposites(profile.compositeRecipes, profile);
  validateMMEB3ProfileBundle({
    spatialIntent: profile.spatialIntent,
    landmarkPolicy: profile.landmarkPolicy,
    explorationProfile: profile.explorationProfile,
    depthProfile: profile.depthProfile
  });
  if (profile.experienceRequirements.profile !== "gate-w-frozen" || profile.experienceRequirements.overrideAllowed !== false) {
    throw new Error("Gate W Quality / Experience閾値の変更は許可されません");
  }
  return profile;
}

export function validateCompiledWorldDescriptor(descriptor) {
  assertJsonValue(descriptor);
  const schema = descriptor.schemaVersion === "mme-compiled-world-v2" ? COMPILED_SCHEMA_V2 : COMPILED_SCHEMA;
  validateSchemaNode(descriptor, schema, schema, "$compiled");
  if (Object.hasOwn(descriptor.bindings, 'geographyStructure')) validateGeographyStructure(descriptor.bindings.geographyStructure);
  if (Object.hasOwn(descriptor.bindings, "k1TerminalBinding")) validateK1TerminalBinding(descriptor.bindings.k1TerminalBinding);
  if (descriptor.bindings.extremeContent) validateExtremeContent(descriptor.bindings.extremeContent, descriptor.logicalWorldId);
  if(descriptor.bindings.artMediumContent)validateArtMediumContent(descriptor.bindings.artMediumContent,descriptor.logicalWorldId);
  if(descriptor.bindings.reclamationContent)validateReclamationContent(descriptor.bindings.reclamationContent,descriptor.logicalWorldId);
  if(descriptor.bindings.weatherContent){validateWeatherContent(descriptor.bindings.weatherContent,descriptor.logicalWorldId);}
  if (descriptor.bindings.skyContent) {validateSkyContent(descriptor.bindings.skyContent, descriptor.logicalWorldId);requireSkyGeography(descriptor.bindings.geographyStructure,descriptor.bindings.skyContent);}
  if(descriptor.bindings.undergroundContent)validateUndergroundContent(descriptor.bindings.undergroundContent,descriptor.logicalWorldId);
  if (descriptor.bindings.historyContent) {validateHistoryContent(descriptor.bindings.historyContent, descriptor.logicalWorldId);validateRailProductBinding(descriptor.bindings,descriptor.worldGeographyRef);}
  if (descriptor.bindings.mythContent) validateMythContent(descriptor.bindings.mythContent, descriptor.logicalWorldId);
  if (descriptor.bindings.infrastructureContent) {validateInfrastructureContent(descriptor.bindings.infrastructureContent, descriptor.logicalWorldId);validateInfrastructureProductBinding(descriptor.bindings,descriptor.worldGeographyRef);}
  if (descriptor.bindings.japaneseContent) validateJapaneseContent(descriptor.bindings.japaneseContent, descriptor.logicalWorldId);
  if (descriptor.bindings.urbanContent) validateUrbanContent(descriptor.bindings.urbanContent, descriptor.logicalWorldId);
  if(descriptor.bindings.digitalContent)validateDigitalContent(descriptor.bindings.digitalContent,descriptor.logicalWorldId);
  if(descriptor.bindings.megastructureContent)validateMegastructureContent(descriptor.bindings.megastructureContent,descriptor.logicalWorldId);
  if(descriptor.bindings.dreamContent)validateDreamContent(descriptor.bindings.dreamContent,descriptor.logicalWorldId);
  if(descriptor.bindings.microscopicContent)validateMicroscopicContent(descriptor.bindings.microscopicContent,descriptor.logicalWorldId);
  if(descriptor.bindings.abstractContent)validateAbstractContent(descriptor.bindings.abstractContent,descriptor.logicalWorldId);
  if(descriptor.bindings.planetContent)validatePlanetContent(descriptor.bindings.planetContent,descriptor.logicalWorldId);
  if(descriptor.bindings.decayContent)validateDecayContent(descriptor.bindings.decayContent,descriptor.logicalWorldId);
  if (descriptor.bindings.facilityContent) validateFacilityContent(descriptor.bindings.facilityContent, descriptor.logicalWorldId);
  if (descriptor.bindings.worldTreeContent) validateWorldTreeContent(descriptor.bindings.worldTreeContent, descriptor.logicalWorldId);
  if (descriptor.bindings.oceanContent) validateOceanContent(descriptor.bindings.oceanContent, descriptor.logicalWorldId);
  if (descriptor.bindings.regionalContent) validateRegionalContent(descriptor.bindings.regionalContent, descriptor.logicalWorldId);
  if (descriptor.bindings.fairyTaleContent) validateFairyTaleContent(descriptor.bindings.fairyTaleContent, descriptor.logicalWorldId);
  if (descriptor.bindings.natureContent) validateNatureContent(descriptor.bindings.natureContent, descriptor.logicalWorldId);
  validateGoalFields(descriptor.bindings);
  if (Object.hasOwn(descriptor.bindings, "linearNetworks")) validateLinearNetworks(descriptor.bindings.linearNetworks);
  if (Object.hasOwn(descriptor.bindings, "structuralContract")) validateStructuralContract(descriptor.bindings.structuralContract, { patches: descriptor.bindings.localSources, packageId: descriptor.packageId });
  validateCSCNetworkTerminals(descriptor.bindings.structuralContract, descriptor.bindings.linearNetworks);
  if (Object.hasOwn(descriptor.bindings, "fungalContract") && !Object.hasOwn(descriptor.bindings, "fungalAssembly")) throw new TypeError("fungalContract requires its Builder-pinned fungalAssembly");
  if (Object.hasOwn(descriptor.bindings, "fungalAssembly")) expectedFungalAssembly(descriptor.bindings, descriptor.logicalWorldId);
  if (Object.hasOwn(descriptor.bindings, "fungalContract")) validateFungalContract(descriptor.bindings.fungalContract);
  if (Object.hasOwn(descriptor.bindings, "compositeConsumerPlacement")) validateConsumerPlacement(descriptor.bindings.compositeConsumerPlacement, descriptor.bindings);
  if (descriptor.bindings.spatialIntent && !/^[a-f0-9]{64}$/.test(descriptor.provenance.localSourceDefinitionHash || "")) {
    throw new TypeError("MME spatial local source seed basis missing");
  }
  if (descriptor.bindings.spatialIntent) validateSpatialIntent(descriptor.bindings.spatialIntent, descriptor.bindings.localSources);
  if (Object.hasOwn(descriptor.bindings, "routeComposition")) validateRouteComposition(descriptor.bindings.routeComposition, descriptor.bindings);
  if (Object.hasOwn(descriptor.bindings, 'compositeRecipes')) validateComposites(descriptor.bindings.compositeRecipes, descriptor.bindings);
  validateMMEB3ProfileBundle(descriptor.bindings);
  if (descriptor.identity.logicalWorldId !== descriptor.logicalWorldId) throw new Error("compiled identity.logicalWorldIdがdescriptorと一致しません");
  if (descriptor.worldGeographyRef !== descriptor.generation.catalogResourceId) throw new Error("compiled worldGeography/catalog referenceが一致しません");
  if (Object.hasOwn(descriptor.bindings, "thematicStageProfile")) {
    const t = validateThematicTable(descriptor.bindings.thematicStageProfile, descriptor);
    validateThematicProfile(t.profile, { ...descriptor.bindings, schemaVersion: "mme-logical-world-authoring-v2", localSourceBindings: descriptor.bindings.localSources });
    for (const row of t.variants) {
      validateCompiledWorldDescriptor(row.artifact.descriptor);
      validateMMEBuildProvenance(row.artifact);
      if (row.artifact.descriptor.logicalWorldId !== descriptor.logicalWorldId || row.artifact.descriptor.packageId !== descriptor.packageId) throw new Error("Thematic leaf World/package mismatch");
    }
  }
  if (Object.hasOwn(descriptor.bindings, "floorStage")) {
    validateFloorStageBinding(descriptor.bindings.floorStage);
    if (!Object.hasOwn(descriptor.bindings, "runLifecycle") || Object.hasOwn(descriptor.bindings, "thematicStageProfile")) throw new TypeError("floorStage is a lifecycle leaf binding");
  } else if (Object.hasOwn(descriptor.bindings, "runLifecycle")) requireLifecycleStageTable(descriptor);
  validateMMELocalEditContracts(descriptor.bindings.localSources);
  for (const source of descriptor.bindings.localSources) if (source.patchPolicy?.cooperativePlacement !== undefined) {
    validateMMECooperativePlacement(source.patchPolicy.cooperativePlacement, source);
  }
  validateCompiledLocalSourceContract(descriptor);
  return descriptor;
}

export function serializeCompiledWorldDescriptor(descriptor) {
  validateCompiledWorldDescriptor(descriptor);
  return canonicalMMESerialize(descriptor);
}

export function authoringHash(profile) {
  const source = structuredClone(profile);
  if (source.localSourceBindings.some(b => b.patchPolicy.editMask)) source.localSourceBindings.sort((a,b) => a.bindingId < b.bindingId ? -1 : a.bindingId > b.bindingId ? 1 : 0);
  if (source.schemaVersion === "mme-logical-world-authoring-v2") {
    if (Object.hasOwn(source, "thematicStageProfile")) source.thematicStageProfile = normalizeThematicProfile(source.thematicStageProfile, source);
    if (Object.hasOwn(source, "routeComposition")) source.routeComposition = normalizeRouteComposition(source.routeComposition, source);
    if (Object.hasOwn(source, 'compositeRecipes')) source.compositeRecipes = normalizeComposites(source.compositeRecipes, source);
    if (source.landmarkPolicy?.schemaVersion === LANDMARK_V2) source.landmarkPolicy = normalizeLandmarksV2(source.landmarkPolicy);
    if (source.spatialIntent) source.spatialIntent = normalizeSpatialIntent(source.spatialIntent, source.localSourceBindings);
    source.localSourceBindings.sort((a,b) => a.bindingId < b.bindingId ? -1 : a.bindingId > b.bindingId ? 1 : 0);
    source.pipelineBindings.sort((a,b) => a.pipelineRef < b.pipelineRef ? -1 : a.pipelineRef > b.pipelineRef ? 1 : 0);
  }
  for (const key of MUTABLE_AUTHORING_FIELDS) delete source[key];
  if (source.provenance) delete source.provenance.definitionHash;
  return mmeSha256Hex(canonicalMMESerialize(source));
}

function runtimePack(runtime, id) {
  const packs = runtime?.packs instanceof Map ? [...runtime.packs.values()] : [];
  const matches = packs.filter(pack => pack?.id === id);
  if (matches.length > 1) throw new Error(`有効な依存pack versionが一意ではありません: ${id}`);
  return matches[0] || null;
}

function dependencyClosure(runtime, ownerPackId) {
  const owner = runtimePack(runtime, ownerPackId);
  if (!owner) throw new Error(`authoring owner packがruntimeで有効ではありません: ${ownerPackId}`);
  const reached = new Map([[ownerPackId, owner]]);
  const pending = [owner];
  while (pending.length) {
    const current = pending.shift();
    for (const dependency of current.manifest?.imports || []) {
      const target = runtimePack(runtime, dependency.pack);
      if (!target || !satisfiesSemver(target.version, dependency.version || "*")) {
        if (dependency.required === false) continue;
        throw new Error(`必須依存pack/versionが不足しています: ${current.id} -> ${dependency.pack}@${dependency.version || "*"}`);
      }
      if (!reached.has(target.id)) {
        reached.set(target.id, target);
        pending.push(target);
      }
    }
  }
  return { owner, reached };
}

function parseQualifiedReference(reference, label) {
  if (typeof reference !== "string" || !/^[a-z0-9][a-z0-9-]*:[a-z0-9][a-z0-9-]*$/.test(reference)) {
    throw new Error(`${label}はqualified pack-id:resource-id参照が必要です`);
  }
  const [packId, localId] = reference.split(":");
  return { packId, localId };
}

function resolveResource(runtime, ownerAndDependencies, type, reference, label = type) {
  const { packId, localId } = parseQualifiedReference(reference, label);
  const { owner, reached } = ownerAndDependencies;
  if (!reached.has(packId)) throw new Error(`${label}の依存packが不足しています: ${owner.id} -> ${packId}`);
  const pack = reached.get(packId);
  if (!(pack.manifest?.exports?.[type] || []).includes(localId)) throw new Error(`${label}が依存packからexportされていません: ${type}:${reference}`);
  const policy = owner.manifest?.usePolicy || "allow-list";
  if (packId !== owner.id && policy === "self-only") throw new Error(`${label}はself-only packageから参照できません: ${reference}`);
  if (packId !== owner.id && policy === "allow-list") {
    const dependency = (owner.manifest?.imports || []).find(row => row.pack === packId);
    if (!dependency || !(dependency.allow || []).includes(`${type}:${localId}`)) {
      throw new Error(`${label}がowner packageのallow-listにありません: ${type}:${reference}`);
    }
  }
  const resource = runtime.resource(type, reference);
  if (!resource || resource.id !== reference || resource.packId !== packId) throw new Error(`${label}をexact resolveできません: ${type}:${reference}`);
  return { type, reference, localId, resource, pack };
}

function sourceHashRecord(resolved) {
  const { type, reference, resource, pack } = resolved;
  const raw = pack.resources?.get?.(type)?.get?.(reference) || resource;
  const isWorldgen45 = WORLDGEN45_RESOURCE_TYPES.includes(type);
  const hostDefinitionHash = isWorldgen45 ? resource.definitionHash : null;
  if (isWorldgen45 && !/^[a-f0-9]{64}$/.test(hostDefinitionHash || "")) {
    throw new Error(`${type}:${reference}にhost-owned SHA-256 definitionHashがありません`);
  }
  const canonicalSha256 = isWorldgen45 ? null : mmeSha256Hex(stableStringify(canonicalResourceDefinition(raw, type)));
  return Object.freeze({
    resourceType: type,
    resourceId: reference,
    packId: pack.id,
    packVersion: pack.version,
    definitionHash: hostDefinitionHash,
    canonicalSha256,
    hashAuthority: isWorldgen45 ? "worldgen45-host-definitionHash" : "mme-build-canonical-resource-sha256"
  });
}

function addResolvedResource(resources, resolved) {
  const key = `${resolved.type}:${resolved.reference}`;
  if (!resources.has(key)) resources.set(key, sourceHashRecord(resolved));
}

function exactGameplayEntry(runtime, type, reference) {
  return runtime.gameplayGenerationCatalog().find(entry => entry.sourceSystem === "worldgen45"
    && entry.resourceKind === type && entry.resourceId === reference) || null;
}

// WG45-PGI: the host endpoint rule (playable tile-map kernel, or an explicit
// gameplayProjection validated against the compiled graph).
function pipelineEndpoint(materialized, compiled, reference) {
  const endpoint = resolvePipelineGameplayEndpoint(materialized, compiled, `${reference}.gameplayProjection`);
  if (!endpoint) return null;
  const output = compiled.outputs[endpoint.outputName];
  return Object.freeze({
    outputName: endpoint.outputName,
    nodeId: endpoint.node.id,
    outputPort: output.endpoint.port,
    resourceId: reference,
    ...(endpoint.projection ? { projection: endpoint.projection } : {})
  });
}

function compilePipeline(runtime, ownerAndDependencies, pipelineRef, resources, profile) {
  const resolved = resolveResource(runtime, ownerAndDependencies, "algorithmPipeline", pipelineRef, "algorithmPipeline");
  addResolvedResource(resources, resolved);
  const materialized = runtime.materializeAlgorithmPipeline(pipelineRef);
  const compiled = compileAlgorithmPipeline(materialized, {
    registry: runtime.algorithmKernelRegistry,
    adapterRegistry: runtime.algorithmAdapterRegistry,
    resolveKernel: reference => runtime.materializeAlgorithmKernel(reference)
  });
  const endpoint = pipelineEndpoint(materialized, compiled, pipelineRef);
  if (!endpoint && !admitsGlassRawPipeline(profile?.artMediumContent,profile?.logicalWorldId,pipelineRef,profile?.localSourceBindings??[],materialized,compiled) && !admitsBlueprintRawPipeline(profile?.artMediumContent,profile?.logicalWorldId,pipelineRef,profile?.localSourceBindings??[],materialized,compiled)) throw new Error(`runtime選択Pipelineにraw=true / playable=trueのtile-map endpointがありません（明示gameplayProjectionもありません）: ${pipelineRef}`);
  const inputContract = worldgen45GameplayPipelineInputContract(compiled);
  const kernelResources = [];
  for (const node of compiled.nodes) {
    if (node.kind !== "kernel") continue;
    const reference = node.reference;
    const kernel = resolveResource(runtime, ownerAndDependencies, "algorithmKernel", reference, `algorithmPipeline ${pipelineRef} kernel`);
    addResolvedResource(resources, kernel);
    kernelResources.push(kernel);
  }
  return Object.freeze({ pipelineRef, resolved, materialized, compiled, endpoint, inputContract, kernelResources: Object.freeze(kernelResources) });
}

export function normalizePipelineTarget(pipeline, target, label = "pipelineBinding.inputBindings") {
  if (typeof target !== "string" || !target.length) throw new Error(`${label}はpipeline input portを示す必要があります`);
  const compiled = pipeline?.compiled || pipeline;
  if (!compiled || !Array.isArray(compiled.nodes)) throw new Error(`${label}はcompiled Pipeline DAGが必要です`);
  const inputContract = pipeline?.compiled ? pipeline.inputContract : worldgen45GameplayPipelineInputContract(compiled);
  const canonicalMatch = /^([a-z0-9][a-z0-9_-]{0,63})\.([a-z0-9][a-z0-9_-]{0,63})$/.exec(target);
  if (canonicalMatch) {
    const [, nodeId, portName] = canonicalMatch;
    const node = compiled.nodes.find(candidate => candidate.id === nodeId);
    const port = node?.definition.inputs?.[portName];
    if (!port) throw new Error(`${label}が未定義のPipeline node inputです: ${target}`);
    const internallyWired = Object.hasOwn(node.literalInputs || {}, portName)
      || (compiled.incoming[nodeId] || []).some(edge => edge.port === portName);
    if (internallyWired) throw new Error(`${label}が内部接続済みinputを上書きします: ${target}`);
    const missing = inputContract.missing.filter(row => row.nodeId === nodeId && row.name === portName);
    if (missing.length !== 1) throw new Error(`${label}は未解決のrequired inputではありません: ${target}`);
    return { inputValueKey: `${nodeId}.${portName}`, canonicalTarget: `${nodeId}.${portName}`, missing };
  }

  if (!PORT.test(target)) throw new Error(`${label}のpipeline input keyが不正です: ${target}`);
  const pipelinePort = compiled.inputs?.[target];
  if (!pipelinePort) throw new Error(`${label}が宣言されていないPipeline inputです: ${target}`);
  const candidates = compiled.nodes.filter(node => {
    if (!Object.hasOwn(node.definition.inputs || {}, target)) return false;
    return !Object.hasOwn(node.literalInputs || {}, target)
      && !(compiled.incoming[node.id] || []).some(edge => edge.port === target);
  });
  if (candidates.length > 1) throw new Error(`${label}のaliasが複数のDAG inputに一致して曖昧です: ${target}`);
  if (candidates.length === 0) throw new Error(`${label}のaliasが未解決のDAG inputに一致しません: ${target}`);
  const node = candidates[0];
  const port = node.definition.inputs[target];
  const canonicalTarget = `${node.id}.${target}`;
  const missing = inputContract.missing.filter(row => row.nodeId === node.id && row.name === target);
  if (missing.length !== 1) throw new Error(`${label}は未解決のrequired inputではありません: ${target}`);
  const actualType = typeof port === "string" ? port : port.type;
  const declaredType = typeof pipelinePort === "string" ? pipelinePort : pipelinePort.type;
  if (declaredType !== actualType || missing[0].pipelineInputType !== actualType) {
    throw new Error(`${label}のpipeline input宣言型がnode portと一致しません: ${target}`);
  }
  return { inputValueKey: canonicalTarget, canonicalTarget, missing };
}

function validateCompiledLocalSourceContract(descriptor) {
  const sources = descriptor.bindings.localSources;
  if (sources.length > MME_EXECUTION_LIMITS.maxLocalSources) {
    throw new Error(`localSourceBindingsは${MME_EXECUTION_LIMITS.maxLocalSources}件以下にしてください`);
  }
  const byId = new Map();
  const byPipelineRef = new Map();
  for (const source of sources) {
    if (byId.has(source.bindingId)) throw new Error(`compiled localSource bindingIdが重複しています: ${source.bindingId}`);
    byId.set(source.bindingId, source);
    // WG45-PSC: the materializedStamp field exists only on the explicit
    // opt-in source type, and that type always embeds its artifact.
    if ((source.sourceType === WORLDGEN45_PSC_SOURCE_TYPE) !== Object.hasOwn(source, "materializedStamp")) {
      throw new Error(`materializedStamp fieldはsourceType materializedStampにだけ必要です: ${source.bindingId}`);
    }
    if (source.sourceType === WORLDGEN45_PSC_SOURCE_TYPE) {
      if (!Object.hasOwn(source.materializedStamp, "artifact")) throw new Error(`compiled materialized stampにartifactがありません: ${source.bindingId}`);
      consumeMaterializedStampBinding(source);
      // MEX-11.7: a built stamp's Raw door sidecar and build receipt are
      // re-derived / re-validated against the embedded artifact on every load.
      if (Object.hasOwn(source.materializedStamp, "semanticSidecar")) {
        validatePSCDoorSidecar(source.materializedStamp.semanticSidecar, source.materializedStamp.artifact);
        validatePSCBuildReceipt(source.materializedStamp.buildReceipt, { artifact: source.materializedStamp.artifact, sidecar: source.materializedStamp.semanticSidecar });
      }
    }
    if (source.sourceType === "algorithmPipeline") {
      const group = byPipelineRef.get(source.sourceRef) || [];
      group.push(source);
      byPipelineRef.set(source.sourceRef, group);
    }
  }

  const usedPipelineSources = new Set();
  if(['W02','W03'].includes(descriptor.bindings.megastructureContent?.world)){const s=descriptor.bindings.megastructureContent.source,b=byId.get(s.bindingId);if(!b||b.sourceType!=='algorithmPipeline'||b.sourceRef!==s.resourceRef||Object.keys(b.scope).length||Object.keys(b.patchPolicy).length||b.executionContract?.purpose!=='preserve-raw')throw Error('T18 own actual empty-scope preserve-raw source missing');usedPipelineSources.add(s.bindingId);}
  if(descriptor.bindings.artMediumContent){const s=descriptor.bindings.artMediumContent.source;if(s.kind==='sealed-build-time'){if(descriptor.logicalWorldId!=='mme-21-06'||descriptor.bindings.artMediumContent.world!=='W06'||descriptor.bindings.localSources.length)throw Error('T21 sealed W06 source cannot claim Runtime local sources');}else{const b=byId.get(s.bindingId);if(!b||b.sourceType!=='algorithmPipeline'||b.sourceRef!==s.resourceRef||Object.keys(b.scope).length||Object.keys(b.patchPolicy).length||b.executionContract?.purpose!=='preserve-raw')throw Error('T21 genuine empty-scope preserve-raw source missing');usedPipelineSources.add(s.bindingId);}}
  if(['W03','W04','W06'].includes(descriptor.bindings.decayContent?.world)){const s=descriptor.bindings.decayContent.source,b=byId.get(s.bindingId);if(!b||b.sourceType!=='algorithmPipeline'||b.sourceRef!==s.resourceRef||Object.keys(b.scope).length||Object.keys(b.patchPolicy).length||b.executionContract?.purpose!=='preserve-raw')throw Error('T16 W03 actual empty-scope preserve-raw source missing');usedPipelineSources.add(s.bindingId);}
  if(descriptor.bindings.extremeContent){const s=descriptor.bindings.extremeContent.source;if(s.kind==='sealed-build-time'){if(descriptor.bindings.localSources.length)throw Error('T14 baked PL39 cannot claim Runtime local sources');}else{const b=byId.get(s.bindingId);if(!b||b.sourceType!=='algorithmPipeline'||b.sourceRef!==s.resourceRef||Object.keys(b.scope).length||Object.keys(b.patchPolicy).length||b.executionContract?.purpose!=='preserve-raw')throw Error('T14 genuine empty-scope preserve-raw source missing');usedPipelineSources.add(s.bindingId);}}
  if(descriptor.bindings.skyContent){const s=descriptor.bindings.skyContent.source,b=byId.get(s.bindingId);if(!b||b.sourceType!=='algorithmPipeline'||b.sourceRef!==s.resourceRef||Object.keys(b.scope).length||Object.keys(b.patchPolicy).length||b.executionContract?.purpose!=='preserve-raw')throw Error('T13 genuine empty-scope preserve-raw source missing');usedPipelineSources.add(s.bindingId);}
  if(descriptor.bindings.reclamationContent){const p=descriptor.bindings.reclamationContent,s=p.source,b=byId.get(s.bindingId);if(['W02','W05'].includes(p.world)){if(s.kind!=='sealed-build-time'||descriptor.bindings.localSources.length||descriptor.bindings.pipelines.length)throw Error('T24 sealed build-time content cannot claim Runtime sources');}else{if(!b||b.sourceType!=='algorithmPipeline'||b.sourceRef!==s.resourceRef||Object.keys(b.scope).length||Object.keys(b.patchPolicy).length||b.executionContract?.purpose!=='preserve-raw')throw Error('T24 genuine empty-scope Raw source required');usedPipelineSources.add(s.bindingId);}}
  if(descriptor.bindings.weatherContent){const s=descriptor.bindings.weatherContent.source,b=byId.get(s.bindingId);if(s.kind==='sealed-build-time'){if(!['W03','W04'].includes(descriptor.bindings.weatherContent.world)||descriptor.bindings.localSources.length)throw Error('T15 sealed build-time source cannot claim Runtime local sources');}else{if(!b||b.sourceType!=='algorithmPipeline'||b.sourceRef!==s.resourceRef||Object.keys(b.scope).length||Object.keys(b.patchPolicy).length||b.executionContract?.purpose!=='preserve-raw')throw Error('T15 genuine empty-scope preserve-raw source missing');usedPipelineSources.add(s.bindingId);}}
  if (descriptor.bindings.infrastructureContent) {
    const source = descriptor.bindings.infrastructureContent.source, binding = byId.get(source.bindingId);
    if(source.kind==='sealed-build-time'){if(descriptor.bindings.localSources.length)throw Error('World03 build-time PL26 cannot claim Runtime local sources');}
    else {
      if (!binding || binding.sourceType !== 'algorithmPipeline' || binding.sourceRef !== source.resourceRef || binding.executionContract?.purpose !== 'preserve-raw') throw Error('T10 genuine Raw source missing from strict compiled sources');
      usedPipelineSources.add(source.bindingId);
    }
  }
  if(['W01','W03','W04','W05','W06'].includes(descriptor.bindings.urbanContent?.world)){
    const s=descriptor.bindings.urbanContent.source,b=byId.get(s.bindingId);
    if(!b||b.sourceType!=="algorithmPipeline"||b.sourceRef!==s.resourceRef)throw Error("T08 typed source missing from strict compiled local sources");
    usedPipelineSources.add(s.bindingId);
  }
  if(['W01','W04','W06'].includes(descriptor.bindings.facilityContent?.world)){
    const s=descriptor.bindings.facilityContent.source,b=byId.get(s.bindingId);
    if(!b||b.sourceType!=='algorithmPipeline'||b.sourceRef!==s.resourceRef)throw Error('T09 typed source missing from strict compiled local sources');
    usedPipelineSources.add(s.bindingId);
  }
  if(descriptor.bindings.microscopicContent?.world==='W01'){const s=descriptor.bindings.microscopicContent.source,b=byId.get(s.bindingId);if(!b||b.sourceType!=='algorithmPipeline'||b.sourceRef!==s.resourceRef||Object.keys(b.scope).length||Object.keys(b.patchPolicy).length||b.executionContract?.purpose!=='preserve-raw')throw Error('T22 actual empty-scope preserve-raw PL41 source missing');usedPipelineSources.add(s.bindingId);}
  if(['W02','W03','W04','W06'].includes(descriptor.bindings.oceanContent?.world)){const s=descriptor.bindings.oceanContent.source,b=byId.get(s.bindingId);if(!b||b.sourceType!=='algorithmPipeline'||b.sourceRef!==s.resourceRef||Object.keys(b.scope).length||Object.keys(b.patchPolicy).length||b.executionContract?.purpose!=='preserve-raw')throw Error('T11 actual empty-scope preserve-raw ocean Pipeline source missing');usedPipelineSources.add(s.bindingId);}
  if(descriptor.bindings.historyContent?.world==='W05'){
    if(descriptor.bindings.localSources.length||descriptor.bindings.pipelines.length)throw Error('W05 sealed build-time source forbids a claimed Runtime Pipeline binding');
  }else if(descriptor.bindings.historyContent){const s=descriptor.bindings.historyContent.source,b=byId.get(s.bindingId);if(!b||b.sourceType!=="algorithmPipeline"||b.sourceRef!==s.resourceRef||Object.keys(b.scope).length||Object.keys(b.patchPolicy).length||b.executionContract?.purpose!=="preserve-raw")throw Error("T07 genuine empty-scope preserve-raw typed source missing");usedPipelineSources.add(s.bindingId);}
  if(descriptor.bindings.japaneseContent){
    const s=descriptor.bindings.japaneseContent.source,b=byId.get(s.bindingId);
    if(!b||b.sourceType!=='algorithmPipeline'||b.sourceRef!==s.resourceRef)throw Error('T05 typed source missing from strict compiled local sources');
    usedPipelineSources.add(s.bindingId);
  }
  if(['W02','W03','W05','W06'].includes(descriptor.bindings.worldTreeContent?.world)){
    const s=descriptor.bindings.worldTreeContent.source,b=byId.get(s.bindingId);
    if(!b||b.sourceType!=='algorithmPipeline'||b.sourceRef!==s.resourceRef)throw Error(`${descriptor.bindings.worldTreeContent.world} typed source is missing from its strict compiled local sources`);
    usedPipelineSources.add(s.bindingId);
  }
  // W06's typed feature/raster assets are authenticated by its closed profile
  // validator. PL27 remains BUILD-TIME and is never a runtime local source.
  if(descriptor.bindings.regionalContent && descriptor.bindings.regionalContent.world !== 'W06'){const s=descriptor.bindings.regionalContent.source,b=byId.get(s.bindingId);if(!b||b.sourceType!=='algorithmPipeline'||b.sourceRef!==s.resourceRef||b.executionContract?.purpose!=='preserve-raw')throw Error('Regional typed source/preserve-raw differs');usedPipelineSources.add(s.bindingId);}
  if (['W01', 'W03', 'W04', 'W05'].includes(descriptor.bindings.fairyTaleContent?.world)) {
    const source = descriptor.bindings.fairyTaleContent.source, binding = byId.get(source.bindingId);
    if (!binding || binding.sourceType !== 'algorithmPipeline' || binding.sourceRef !== source.resourceRef
      || binding.executionContract?.purpose !== 'preserve-raw') throw Error('T04 genuine Raw Pipeline source is missing from strict compiled local sources');
    usedPipelineSources.add(source.bindingId);
    if (descriptor.bindings.fairyTaleContent.world === 'W03') for (const [i, id] of source.companionBindingIds.entries()) { const b = byId.get(id); if (!b || b.sourceType !== 'algorithmPipeline' || b.sourceRef !== source.companionResourceRefs[i] || b.executionContract?.purpose !== 'preserve-raw') throw Error('T04 genuine companion Raw source missing'); usedPipelineSources.add(id); }
  }
  if(['W04','W06'].includes(descriptor.bindings.digitalContent?.world)&&descriptor.bindings.localSources.length)throw new TypeError('T19 W04/W06 build-only source forbids Runtime local bindings');
  if(['W02','W03','W05'].includes(descriptor.bindings.digitalContent?.world)){const s=descriptor.bindings.digitalContent.source,b=byId.get(s.bindingId);if(!b||b.sourceType!=='algorithmPipeline'||b.sourceRef!==s.resourceRef||Object.keys(b.scope).length||Object.keys(b.patchPolicy).length||b.executionContract?.purpose!=='preserve-raw')throw Error(`T19 ${descriptor.bindings.digitalContent.world} genuine empty-scope Raw ${s.pipelineId} source missing`);usedPipelineSources.add(s.bindingId);}
  if(descriptor.bindings.mythContent){
    const s=descriptor.bindings.mythContent.source,b=byId.get(s.bindingId);
    if(!b||b.sourceType!=='algorithmPipeline'||b.sourceRef!==s.resourceRef||b.executionContract?.purpose!=='preserve-raw')throw Error('myth content requires its genuine Raw Pipeline source');
    usedPipelineSources.add(s.bindingId);
  }
  if(descriptor.bindings.undergroundContent && descriptor.bindings.undergroundContent.world!=='W03'){const s=descriptor.bindings.undergroundContent.source,b=byId.get(s.bindingId);if(!b||b.sourceType!=="algorithmPipeline"||b.sourceRef!==s.resourceRef||Object.keys(b.scope).length||Object.keys(b.patchPolicy).length||b.executionContract?.purpose!=="preserve-raw")throw Error("T12 genuine empty-scope Raw Pipeline source required");usedPipelineSources.add(s.bindingId);}
  if(['W02','W03','W04'].includes(descriptor.bindings.dreamContent?.world)){const s=descriptor.bindings.dreamContent.source,b=byId.get(s.bindingId);if(!b||b.sourceType!=='algorithmPipeline'||b.sourceRef!==s.resourceRef||b.executionContract?.purpose!=='preserve-raw')throw Error('T20 runtime World requires its genuine Raw source');usedPipelineSources.add(s.bindingId);}
  if(descriptor.bindings.abstractContent?.world==='W03'&&descriptor.bindings.localSources.length)throw Error('T23 W03 sealed build-time PL32 forbids claimed Runtime local sources');
  if(['W02','W04','W05','W06'].includes(descriptor.bindings.abstractContent?.world)){
    const s=descriptor.bindings.abstractContent.source,b=byId.get(s.bindingId);
    if(!b||b.sourceType!=='algorithmPipeline'||b.sourceRef!==s.resourceRef||Object.keys(b.scope).length||Object.keys(b.patchPolicy).length||b.executionContract?.purpose!=='preserve-raw')throw Error('T23 W02 actual empty-scope Raw Pipeline source required');
    usedPipelineSources.add(s.bindingId);
  }
  const pipelineRefs = new Set();
  for (const pipeline of descriptor.bindings.pipelines) {
    if (pipelineRefs.has(pipeline.pipelineRef)) throw new Error(`compiled pipelineRefが重複しています: ${pipeline.pipelineRef}`);
    pipelineRefs.add(pipeline.pipelineRef);
    if ((byPipelineRef.get(pipeline.pipelineRef) || []).length !== 1) {
      throw new Error(`compiled pipelineBindingがlocal Pipeline sourceに一意に対応しません: ${pipeline.pipelineRef}`);
    }
    for (const typedSource of Object.values(pipeline.inputBindings)) {
      const match = BINDING_SOURCE.exec(typedSource.source);
      const source = match ? byId.get(match[1]) : null;
      if (!source || source.sourceType !== "algorithmPipeline") {
        throw new Error(`compiled Pipeline input sourceがlocal Algorithm Pipelineではありません: ${typedSource.source}`);
      }
      usedPipelineSources.add(source.bindingId);
    }
  }

  let patchCount = 0;
  let totalPatchCells = 0;
  for (const source of sources) {
    const hasBounds = Object.hasOwn(source.scope, "bounds");
    if (!hasBounds) {
      if (source.sourceType !== "algorithmPipeline") {
        throw new Error(`Generator / Catalog Recipeにはpatch scope.boundsが必要です: ${source.bindingId}`);
      }
      if (Object.keys(source.scope).length || Object.keys(source.patchPolicy).length) {
        throw new Error(`source-only Pipelineはscope={}とpatchPolicy={}が必要です: ${source.bindingId}`);
      }
      if (!usedPipelineSources.has(source.bindingId)) {
        throw new Error(`未使用source-only Pipelineは許可されません: ${source.bindingId}`);
      }
      continue;
    }

    const { x, y, width, height } = source.scope.bounds;
    if (![x, y, width, height].every(Number.isSafeInteger)) throw new Error(`patch boundsはsafe integerが必要です: ${source.bindingId}`);
    if (!Number.isSafeInteger(x + width) || !Number.isSafeInteger(y + height)) {
      throw new Error(`patch boundsの終端座標がsafe integer範囲外です: ${source.bindingId}`);
    }
    if (width < MME_EXECUTION_LIMITS.minPatchDimension || height < MME_EXECUTION_LIMITS.minPatchDimension) {
      throw new Error(`patch width / heightは各${MME_EXECUTION_LIMITS.minPatchDimension}以上が必要です: ${source.bindingId}`);
    }
    const area = width * height;
    if (!Number.isSafeInteger(area) || area > MME_EXECUTION_LIMITS.maxPatchCells) {
      throw new Error(`patch areaは${MME_EXECUTION_LIMITS.maxPatchCells}セル以下が必要です: ${source.bindingId}`);
    }
    if (!["geography", "local-source"].includes(source.patchPolicy.collisionAuthority)
      || !Number.isSafeInteger(source.patchPolicy.maxPatchCells)
      || source.patchPolicy.maxPatchCells < 1
      || source.patchPolicy.maxPatchCells > MME_EXECUTION_LIMITS.maxPatchCells) {
      throw new Error(`patchPolicyはcollisionAuthorityと1〜${MME_EXECUTION_LIMITS.maxPatchCells}のmaxPatchCellsが必要です: ${source.bindingId}`);
    }
    if (source.patchPolicy.maxPatchCells < area) {
      throw new Error(`patchPolicy.maxPatchCellsが実際のpatch areaより小さいです: ${source.bindingId}`);
    }
    patchCount += 1;
    totalPatchCells += area;
  }
  if (totalPatchCells > MME_EXECUTION_LIMITS.maxTotalPatchCells) {
    throw new Error(`patch合計areaは${MME_EXECUTION_LIMITS.maxTotalPatchCells}セル以下にしてください`);
  }
  if (patchCount > MME_EXECUTION_LIMITS.maxPatches) {
    throw new Error(`patch数は${MME_EXECUTION_LIMITS.maxPatches}件以下にしてください`);
  }
}

function collectAlgorithmRefs(compiledPipelines) {
  const byId = new Map();
  for (const pipeline of compiledPipelines.values()) {
    for (const resolved of [pipeline.resolved, ...pipeline.kernelResources]) {
      const resource = resolved.resource;
      const ref = {
        resourceId: resource.id,
        version: resolved.pack.version,
        definitionHash: resource.definitionHash
      };
      if (!/^[a-f0-9]{64}$/.test(ref.definitionHash || "")) throw new Error(`WorldGen45 definitionHashが不正です: ${resource.id}`);
      const previous = byId.get(ref.resourceId);
      if (previous && stableStringify(previous) !== stableStringify(ref)) throw new Error(`同一Algorithm IDに異なるdefinitionが解決されました: ${ref.resourceId}`);
      byId.set(ref.resourceId, ref);
    }
  }
  return [...byId.values()].sort((left, right) => left.resourceId.localeCompare(right.resourceId));
}

function validateDeclaredAlgorithmRefs(profile, actual) {
  const declared = profile.provenance.algorithmRefs || [];
  if (!declared.length) return;
  const byId = new Map();
  for (const item of declared) {
    if (byId.has(item.id)) throw new Error(`provenance.algorithmRefsに同一IDが複数あります: ${item.id}`);
    byId.set(item.id, { resourceId: item.id, version: item.version, definitionHash: item.definitionHash });
  }
  if (stableStringify([...byId.values()].sort((a, b) => a.resourceId.localeCompare(b.resourceId))) !== stableStringify(actual)) {
    throw new Error("provenance.algorithmRefsが現在のhost resource version/definitionHashと一致しません");
  }
}

function descriptorDirectReferences(descriptor) {
  const b = descriptor.bindings;
  return [descriptor.worldGeographyRef, ...b.localSources.filter(row => row.sourceType !== WORLDGEN45_PSC_SOURCE_TYPE).map(row => row.sourceRef),
    ...b.pipelines.map(row => row.pipelineRef), b.visualSceneRef, b.audioSceneRef,
    ...(b.compositeRecipes ? compositeResourceRefs(b.compositeRecipes).map(ref => ref.resourceId) : [])].filter(Boolean);
}

function validateDeclaredResourceRefs(profile, references) {
  const declared = profile.provenance.compiledResourceRefs || [];
  if (!declared.length) return;
  if (stableStringify([...declared].sort()) !== stableStringify([...references].sort())) {
    throw new Error(`provenance.compiledResourceRefsが解決済みqualified resource refsと一致しません${process.env.MEX_DEBUG_REFS ? JSON.stringify({ declared: [...declared].sort(), references: [...references].sort() }) : ""}`);
  }
}

function validatePipelineBindings(profile, compiledPipelines) {
  const localPipelines = new Map(profile.localSourceBindings
    .filter(binding => binding.sourceType === "algorithmPipeline")
    .map(binding => [binding.bindingId, binding]));
  const pipelinesByRef = new Map();
  for (const binding of localPipelines.values()) {
    const group = pipelinesByRef.get(binding.sourceRef) || [];
    group.push(binding);
    pipelinesByRef.set(binding.sourceRef, group);
  }
  const bindingByPipelineRef = new Map();
  for (const [index, binding] of profile.pipelineBindings.entries()) {
    const matches = pipelinesByRef.get(binding.pipelineRef) || [];
    if (matches.length !== 1) throw new Error(`pipelineBinding.pipelineRefはlocal algorithmPipeline bindingに一意に対応する必要があります: ${binding.pipelineRef}`);
    if (bindingByPipelineRef.has(binding.pipelineRef)) throw new Error(`pipelineRefに対するpipelineBindingsが重複しています: ${binding.pipelineRef}`);
    bindingByPipelineRef.set(binding.pipelineRef, { ...binding, localBinding: matches[0], path: `pipelineBindings[${index}]` });
  }

  const satisfied = new Map();
  const sourceEdges = new Map([...localPipelines.keys()].map(id => [id, []]));
  const normalizedBindings = [];
  for (const [pipelineRef, binding] of bindingByPipelineRef) {
    const pipeline = compiledPipelines.get(pipelineRef);
    const inputTargets = new Set();
    const normalizedInputBindings = {};
    const expectedMissing = pipeline.inputContract.missing;
    for (const [target, typedSource] of Object.entries(binding.inputBindings || {})) {
      const label = `${binding.path}.inputBindings.${target}`;
      const normalized = normalizePipelineTarget(pipeline, target, label);
      if (!normalized.missing.length) throw new Error(`${label}は不足しているrequired inputに対応しません`);
      if (inputTargets.has(normalized.canonicalTarget)) {
        throw new Error(`${label}と別のauthoring keyが同じcanonical Pipeline inputを指定しています: ${normalized.canonicalTarget}`);
      }
      inputTargets.add(normalized.canonicalTarget);
      if (normalized.missing.some(row => row.type !== typedSource.type)) {
        throw new Error(`${label}の宣言型が実際のPipeline input型と一致しません`);
      }
      const match = BINDING_SOURCE.exec(typedSource.source);
      if (!match) throw new Error(`${label}.sourceはbindingId.outputPort形式のtyped sourceが必要です`);
      const [, sourceBindingId, outputName] = match;
      const sourceBinding = localPipelines.get(sourceBindingId);
      if (!sourceBinding) throw new Error(`${label}.sourceがAlgorithm Pipeline outputではありません。暗黙変換は禁止です: ${typedSource.source}`);
      if (sourceBinding.sourceRef === pipelineRef) throw new Error(`Pipeline wrapper recursionは許可されません: ${pipelineRef}`);
      const sourcePipeline = compiledPipelines.get(sourceBinding.sourceRef);
      const output = sourcePipeline?.compiled.outputs[outputName];
      if (!output?.port) throw new Error(`${label}.source outputが未解決です: ${typedSource.source}`);
      if (output.port.type !== typedSource.type) {
        throw new Error(`${label}.sourceの型不一致です: expected ${typedSource.type}, received ${output.port.type}; implicit castは禁止です`);
      }
      sourceEdges.get(binding.localBinding.bindingId).push(sourceBindingId);
      for (const row of normalized.missing) {
        const key = `${row.nodeId}.${row.name}`;
        satisfied.set(`${pipelineRef}:${key}`, true);
      }
      normalizedInputBindings[normalized.canonicalTarget] = typedSource;
    }
    for (const missing of expectedMissing) {
      const key = `${pipelineRef}:${missing.nodeId}.${missing.name}`;
      if (!satisfied.has(key)) throw new Error(`Algorithm Pipeline required inputが未bindingです: ${pipelineRef}:${missing.nodeId}.${missing.name}:${missing.type}`);
    }
    normalizedBindings.push({ pipelineRef, inputBindings: normalizedInputBindings });
  }

  const visiting = new Set();
  const visited = new Set();
  const visit = id => {
    if (visiting.has(id)) throw new Error(`local source wrapper recursion / binding cycleがあります: ${[...visiting, id].join(" -> ")}`);
    if (visited.has(id)) return;
    visiting.add(id);
    for (const sourceId of [...(sourceEdges.get(id) || [])].sort()) visit(sourceId);
    visiting.delete(id);
    visited.add(id);
  };
  for (const id of [...localPipelines.keys()].sort()) visit(id);
  return normalizedBindings.sort((left, right) => left.pipelineRef.localeCompare(right.pipelineRef));
}

function spatialBaseHash(profile) {
  const base = structuredClone(profile);
  delete base.thematicStageProfile;
  delete base.spatialIntent;
  delete base.routeComposition;
  delete base.compositeRecipes;
  // MEX-05 declaration edits must not reroll local terrain. v1 seed basis unchanged.
  if (base.landmarkPolicy?.schemaVersion === LANDMARK_V2) base.landmarkPolicy = null;
  base.schemaVersion = "mme-logical-world-authoring-v1";
  base.localSourceBindings.sort((a,b) => a.bindingId < b.bindingId ? -1 : a.bindingId > b.bindingId ? 1 : 0);
  base.pipelineBindings.sort((a,b) => a.pipelineRef < b.pipelineRef ? -1 : a.pipelineRef > b.pipelineRef ? 1 : 0);
  return authoringHash(base);
}

// The authoring row's own schema selects the compiled contract. Using the
// optional spatial field as a probe would silently lower a v2 row to v1.
export function compiledWorldSchemaVersion(profile) {
  return profile.schemaVersion === "mme-logical-world-authoring-v2" ? "mme-compiled-world-v2" : "mme-compiled-world-v1";
}

function descriptorFor(profile, geography, localSources, pipelineBindings, algorithmRefs, authoringDefinitionHash) {
  const isV2Profile = compiledWorldSchemaVersion(profile) === "mme-compiled-world-v2";
  const descriptor = {
    schemaVersion: compiledWorldSchemaVersion(profile),
    logicalWorldId: profile.logicalWorldId,
    packageId: profile.packageId,
    generation: {
      kind: "world-composition",
      catalogResourceKind: "worldGeography",
      catalogResourceId: profile.worldGeographyRef
    },
    worldGeographyRef: profile.worldGeographyRef,
    bindings: {
      ...(Object.hasOwn(profile, 'compositeRecipes') ? { compositeRecipes: normalizeComposites(profile.compositeRecipes, profile) } : {}),
      ...(Object.hasOwn(profile, "routeComposition") ? { routeComposition: normalizeRouteComposition(profile.routeComposition, profile) } : {}),
      ...(profile.spatialIntent ? { spatialIntent: normalizeSpatialIntent(profile.spatialIntent, localSources) } : {}),
      ...(Object.hasOwn(profile, "k1TerminalBinding") ? { k1TerminalBinding: structuredClone(profile.k1TerminalBinding) } : {}),
      ...Object.fromEntries(["goalBinding", "goalRegions", "linearNetworks", "experiencePredicates", "structuralContract", "fungalAssembly", "fungalContract", "compositeConsumerPlacement", "runLifecycle", "floorStage", "natureContent", "worldTreeContent", "historyContent", "mythContent", "fairyTaleContent", "japaneseContent", "regionalContent", "urbanContent", "facilityContent", "oceanContent", "skyContent", "extremeContent", "decayContent", "planetContent", "digitalContent", "megastructureContent", "dreamContent", "artMediumContent", "microscopicContent", "abstractContent", "reclamationContent", "weatherContent", "infrastructureContent", "undergroundContent", "geographyStructure"]
        .filter(key => Object.hasOwn(profile, key)).map(key => [key, structuredClone(profile[key])])),
      localSources: localSources.sort((left, right) => left.bindingId.localeCompare(right.bindingId)),
      pipelines: pipelineBindings.map(binding => ({
        pipelineRef: binding.pipelineRef,
        inputBindings: Object.fromEntries(Object.entries(binding.inputBindings).sort(([left], [right]) => left.localeCompare(right)))
      })).sort((left, right) => left.pipelineRef.localeCompare(right.pipelineRef)),
      landmarkPolicy: profile.landmarkPolicy?.schemaVersion === LANDMARK_V2 ? normalizeLandmarksV2(profile.landmarkPolicy) : profile.landmarkPolicy,
      visualSceneRef: profile.visualSceneRef,
      atmosphereProfileId: profile.atmosphereRef,
      audioSceneRef: profile.audioSceneRef,
      explorationProfile: profile.explorationProfile,
      depthProfile: profile.depthProfile,
      costTier: profile.costTier
    },
    experienceProfile: "gate-w-frozen",
    identity: { logicalWorldId: profile.logicalWorldId, authoringDefinitionHash },
    provenance: {
      compilerVersion: isV2Profile ? "mme-compiler-v2" : "mme-compiler-v1",
      ...(profile.spatialIntent ? { localSourceDefinitionHash: spatialBaseHash(profile) } : {}),
      sourceCatalogVersion: 1,
      worldGeographyDefinitionHash: geography.definitionHash,
      algorithmRefs
    }
  };
  validateCompiledWorldDescriptor(descriptor);
  return deepFreeze(descriptor);
}

// options.materializedStamps (WG45-PSC): build-step artifacts available to
// `materializedStamp` local sources, as an array or a Map keyed by artifactId.
// Only bindings that explicitly use that source type read it.
function materializedStampStore(value) {
  if (value === undefined || value === null) return new Map();
  if (value instanceof Map) return value;
  if (!Array.isArray(value)) throw new Error("options.materializedStampsはarrayまたはMapが必要です");
  const store = new Map();
  for (const artifact of value) {
    if (!isPlainObject(artifact) || typeof artifact.artifactId !== "string") throw new Error("materialized stamp artifactにartifactIdがありません");
    if (store.has(artifact.artifactId)) throw new Error(`materialized stamp artifactIdが重複しています: ${artifact.artifactId}`);
    store.set(artifact.artifactId, artifact);
  }
  return store;
}

export function compileMMEWorld(profile, runtime, options = {}) {
  validateMMEAuthoringProfile(profile);
  if (profile.foundationContract) validateFoundationContract(profile.foundationContract);
  if (Object.hasOwn(profile, "thematicStageProfile")) return compileThematicWorld(profile, runtime, options);
  if (!runtime || typeof runtime.resource !== "function" || typeof runtime.gameplayGenerationCatalog !== "function") {
    throw new Error("loaded Mod3Runtimeが必要です");
  }
  if (!["AUTHORED", "COMPILED"].includes(profile.status)) throw new Error(`compile対象はAUTHORED/COMPILEDのみです: ${profile.logicalWorldId}`);
  if (profile.decision === "REJECT" || profile.status === "REJECTED") throw new Error(`REJECTED authoring rowはcompileできません: ${profile.logicalWorldId}`);
  if (!profile.worldGeographyRef) throw new Error(`worldGeographyRefが必要です: ${profile.logicalWorldId}`);

  const ownerAndDependencies = dependencyClosure(runtime, profile.packageId);
  const resources = new Map();
  const directReferences = new Set([profile.worldGeographyRef]);
  const geographyResolved = resolveResource(runtime, ownerAndDependencies, "worldGeography", profile.worldGeographyRef, "worldGeographyRef");
  addResolvedResource(resources, geographyResolved);
  const geography = runtime.materializeWorldGeography(profile.worldGeographyRef);
  if (profile.geographyStructure) validateGeographyStructureResources(profile.geographyStructure, geography, runtime);
  if (profile.routeComposition) validateRouteResources(profile.routeComposition, geography, runtime);
  if (!/^[a-f0-9]{64}$/.test(geography.definitionHash || "")) throw new Error("WorldGen45 host-owned Geography definitionHashがありません");
  const geographyEntry = exactGameplayEntry(runtime, "worldGeography", profile.worldGeographyRef);
  if (!geographyEntry || geographyEntry.playable !== true || geographyEntry.catalogEligibility?.pass !== true
    || geographyEntry.definitionHash !== geography.definitionHash) {
    throw new Error(`playable WorldGeography gameplay catalog entryがありません: ${profile.worldGeographyRef}`);
  }

  const compiledPipelines = new Map();
  const pipelineRefs = new Set();
  for (const binding of profile.localSourceBindings) {
    if (binding.sourceType !== "algorithmPipeline") continue;
    pipelineRefs.add(binding.sourceRef);
    directReferences.add(binding.sourceRef);
  }
  for (const binding of profile.pipelineBindings) {
    pipelineRefs.add(binding.pipelineRef);
    directReferences.add(binding.pipelineRef);
  }
  for (const reference of [...pipelineRefs].sort()) compiledPipelines.set(reference, compilePipeline(runtime, ownerAndDependencies, reference, resources, profile));

  const localSources = [];
  const resolvedLocalSources = new Map();
  const localBindingIds = new Set();
  const stamps = materializedStampStore(options?.materializedStamps);
  for (const binding of profile.localSourceBindings) {
    if (localBindingIds.has(binding.bindingId)) throw new Error(`localSource bindingIdが重複しています: ${binding.bindingId}`);
    localBindingIds.add(binding.bindingId);
    if ((binding.sourceType === WORLDGEN45_PSC_SOURCE_TYPE) !== Object.hasOwn(binding, "materializedStamp")) {
      throw new Error(`materializedStamp fieldはsourceType materializedStampにだけ必要です: ${binding.bindingId}`);
    }
    if (binding.sourceType === WORLDGEN45_PSC_SOURCE_TYPE) {
      // WG45-PSC: no MOD3 resource and no catalog entry; the build-step
      // artifact is resolved by its pinned id, fully validated and embedded.
      const artifactId = binding.materializedStamp.artifactId;
      if (!stamps.has(artifactId)) throw new Error(`materialized stamp artifactがありません: ${artifactId} (${binding.bindingId})`);
      const artifact = structuredClone(stamps.get(artifactId));
      consumeMaterializedStampBinding(binding, { artifact });
      // MEX-11.7: a genuinely built artifact also embeds its pinned Raw door
      // sidecar and build receipt (re-validated by consumeMaterializedStampBinding).
      const built = Object.hasOwn(binding.materializedStamp, "semanticSidecarSha256") ? options?.pscBuilds?.get(artifactId) : null;
      if (Object.hasOwn(binding.materializedStamp, "semanticSidecarSha256") && !built) throw new Error(`materialized stamp build evidenceがありません: ${artifactId} (${binding.bindingId})`);
      const compiledBinding = {
        bindingId: binding.bindingId,
        scope: binding.scope,
        sourceType: binding.sourceType,
        sourceRef: binding.sourceRef,
        patchPolicy: binding.patchPolicy,
        materializedStamp: { ...structuredClone(binding.materializedStamp), artifact,
          ...(built ? { semanticSidecar: structuredClone(built.semanticSidecar), buildReceipt: structuredClone(built.buildReceipt) } : {}) }
      };
      const stamp = consumeMaterializedStampBinding(compiledBinding);
      if (built && !(profile.provenance.pscBuildReceipts || []).some(receipt => pscSha256(receipt) === binding.materializedStamp.buildReceiptSha256)) {
        throw new Error(`provenance.pscBuildReceiptsにbuild receiptがありません: ${artifactId} (${binding.bindingId})`);
      }
      localSources.push(compiledBinding);
      resolvedLocalSources.set(binding.bindingId, Object.freeze({ binding: compiledBinding, resolved: { resource: stamp }, materialized: stamp, entry: null }));
      continue;
    }
    const resourceType = SOURCE_TYPE_TO_RESOURCE[binding.sourceType];
    const resolved = resolveResource(runtime, ownerAndDependencies, resourceType, binding.sourceRef, `localSourceBindings.${binding.bindingId}`);
    directReferences.add(binding.sourceRef);
    addResolvedResource(resources, resolved);
    let materialized = resolved.resource;
    if (binding.sourceType === "catalogRecipe") materialized = runtime.materializeCatalogRecipe(binding.sourceRef);
    if (binding.sourceType === "algorithmPipeline") materialized = compiledPipelines.get(binding.sourceRef).materialized;
    const entry = runtime.gameplayGenerationCatalog().find(candidate => candidate.id === resolved.resource.id
      && candidate.kind === (binding.sourceType === "catalogRecipe" ? "catalog-recipe" : binding.sourceType));
    if (binding.sourceType === "algorithmPipeline") {
      const playable = exactGameplayEntry(runtime, "algorithmPipeline", binding.sourceRef);
      const inputContract = compiledPipelines.get(binding.sourceRef).inputContract;
      const hostPlayable = playable?.playable === true && playable.inputContract?.pass === true;
      const explicitBinding = profile.pipelineBindings.some(row => row.pipelineRef === binding.sourceRef);
      const dreamRaw = profile.logicalWorldId==='mme-20-04'&&profile.dreamContent?.world==='W04'&&profile.dreamContent.geographyPreset==='G35'&&profile.dreamContent.source.pipelineId==='PL13'&&profile.dreamContent.source.resourceRef==='mme-g20-w04-source-v1:pl13-packed-memories'&&profile.dreamContent.source.bindingId===binding.bindingId&&profile.dreamContent.source.resourceRef===binding.sourceRef&&Object.keys(binding.scope).length===0&&Object.keys(binding.patchPolicy).length===0&&binding.executionContract?.purpose==='preserve-raw';
      const digitalRaw=['W02','W03','W05'].includes(profile.digitalContent?.world)&&profile.digitalContent.source.bindingId===binding.bindingId&&profile.digitalContent.source.resourceRef===binding.sourceRef&&Object.keys(binding.scope).length===0&&Object.keys(binding.patchPolicy).length===0&&binding.executionContract?.purpose==='preserve-raw';
      const megastructureRaw=['W02','W03'].includes(profile.megastructureContent?.world)&&profile.megastructureContent.source.bindingId===binding.bindingId&&profile.megastructureContent.source.resourceRef===binding.sourceRef&&Object.keys(binding.scope).length===0&&Object.keys(binding.patchPolicy).length===0&&binding.executionContract?.purpose==='preserve-raw';
      const microscopicRaw = profile.microscopicContent?.source.bindingId===binding.bindingId && profile.microscopicContent.source.resourceRef===binding.sourceRef && Object.keys(binding.scope).length===0 && Object.keys(binding.patchPolicy).length===0 && binding.executionContract?.purpose==='preserve-raw';
      const decayRaw = ['W03','W04','W06'].includes(profile.decayContent?.world) && profile.decayContent.source.bindingId===binding.bindingId && profile.decayContent.source.resourceRef===binding.sourceRef && Object.keys(binding.scope).length===0 && Object.keys(binding.patchPolicy).length===0 && binding.executionContract?.purpose==='preserve-raw';
      const extremeRaw = profile.extremeContent?.source.bindingId===binding.bindingId && profile.extremeContent.source.resourceRef===binding.sourceRef && Object.keys(binding.scope).length===0 && binding.executionContract?.purpose==='preserve-raw';
      const oceanSource = profile.oceanContent?.world === 'W02' && profile.oceanContent.source.bindingId === binding.bindingId && profile.oceanContent.source.resourceRef === binding.sourceRef && Object.keys(binding.scope).length === 0 && binding.executionContract?.purpose === 'preserve-raw';
      const skyRaw = profile.skyContent?.source.bindingId===binding.bindingId && profile.skyContent.source.resourceRef===binding.sourceRef && Object.keys(binding.scope).length===0 && binding.executionContract?.purpose==='preserve-raw';
      const artMediumRaw = profile.artMediumContent?.source.bindingId===binding.bindingId&&profile.artMediumContent.source.resourceRef===binding.sourceRef&&Object.keys(binding.scope).length===0&&binding.executionContract?.purpose==='preserve-raw';
      const reclamationRaw = profile.reclamationContent?.source.bindingId===binding.bindingId && profile.reclamationContent.source.resourceRef===binding.sourceRef && Object.keys(binding.scope).length===0 && binding.executionContract?.purpose==='preserve-raw';
      const weatherRaw = profile.weatherContent?.source.bindingId===binding.bindingId && profile.weatherContent.source.resourceRef===binding.sourceRef && Object.keys(binding.scope).length===0 && binding.executionContract?.purpose==='preserve-raw';
      const historySource = profile.historyContent?.source.bindingId === binding.bindingId && profile.historyContent.source.resourceRef === binding.sourceRef && Object.keys(binding.scope).length === 0 && binding.executionContract?.purpose === "preserve-raw";
      const undergroundRaw = profile.undergroundContent?.source.bindingId===binding.bindingId&&profile.undergroundContent.source.resourceRef===binding.sourceRef&&Object.keys(binding.scope).length===0&&binding.executionContract?.purpose==="preserve-raw";
      const regionalRaw = profile.regionalContent?.world === 'W02' && profile.regionalContent.source.resourceRef === binding.sourceRef && profile.regionalContent.source.bindingId === binding.bindingId && binding.executionContract?.purpose === 'preserve-raw';
      const paperTypedSource = ['W04','W05'].includes(profile.fairyTaleContent?.world) && binding.bindingId === profile.fairyTaleContent.source.bindingId && binding.sourceRef === profile.fairyTaleContent.source.resourceRef && binding.executionContract?.purpose === 'preserve-raw';
      const toyTypedSource = profile.fairyTaleContent?.world === 'W03' && [profile.fairyTaleContent.source.bindingId, ...profile.fairyTaleContent.source.companionBindingIds].includes(binding.bindingId) && [profile.fairyTaleContent.source.resourceRef, ...profile.fairyTaleContent.source.companionResourceRefs].includes(binding.sourceRef) && binding.executionContract?.purpose === 'preserve-raw';
      if (!reclamationRaw && !microscopicRaw && !artMediumRaw && !dreamRaw && !digitalRaw && !megastructureRaw && !decayRaw && !weatherRaw && !extremeRaw && !oceanSource && !skyRaw && !undergroundRaw && !historySource && !regionalRaw && !hostPlayable && !toyTypedSource && !paperTypedSource && (inputContract.pass || !explicitBinding)) {
        throw new Error(`Algorithm Pipelineは既存Gameplay catalogでplayableではなく、明示typed input bindingもありません: ${binding.sourceRef}`);
      }
    } else if (!entry) {
      throw new Error(`${binding.sourceType} sourceに既存Gameplay catalog entryがありません: ${binding.sourceRef}`);
    }
    resolvedLocalSources.set(binding.bindingId, Object.freeze({ binding, resolved, materialized, entry: entry || null }));
    if (binding.workContract) {
      if (binding.sourceType !== "algorithmPipeline") throw new TypeError("Work contract requires an algorithmPipeline");
      derivePipelineWorkPlan(compiledPipelines.get(binding.sourceRef).compiled, binding.workContract,
        profile.foundationContract ? { generationIdentityVersion: generationVersionForContract(profile.foundationContract) } : {});
    }
    if (binding.executionContract) {
      validatePipelineExecutionContract(binding.executionContract);
      if (binding.sourceType !== 'algorithmPipeline') throw new TypeError('Execution contract requires an algorithmPipeline');
      const pipeline = compiledPipelines.get(binding.sourceRef);
      compilePipelineExecutionPlan(pipeline.compiled, binding.executionContract, {
        endpointNodeId: pipeline.endpoint?.nodeId, projected: !!pipeline.endpoint?.projection
      });
    }
    localSources.push({
      ...(binding.executionContract ? { executionContract: binding.executionContract } : {}),
      ...(binding.workContract ? { workContract: binding.workContract } : {}),
      bindingId: binding.bindingId,
      scope: binding.scope,
      sourceType: binding.sourceType,
      sourceRef: binding.sourceRef,
      patchPolicy: binding.patchPolicy
    });
  }

  for (const [type, reference] of [["visualScene", profile.visualSceneRef], ["audioScene", profile.audioSceneRef]]) {
    if (!reference) continue;
    const resolved = resolveResource(runtime, ownerAndDependencies, type, reference, type);
    directReferences.add(reference);
    addResolvedResource(resources, resolved);
  }

  const pipelineBindings = validatePipelineBindings(profile, compiledPipelines);
  if (profile.compositeRecipes) {
    validateCompositeResources(profile.compositeRecipes, profile, runtime);
    for (const ref of compositeResourceRefs(profile.compositeRecipes)) {
      addResolvedResource(resources, resolveResource(runtime, ownerAndDependencies, ref.resourceType, ref.resourceId, 'composite material'));
      directReferences.add(ref.resourceId);
    }
  }
  const algorithmRefs = collectAlgorithmRefs(compiledPipelines);
  validateDeclaredAlgorithmRefs(profile, algorithmRefs);
  validateDeclaredResourceRefs(profile, directReferences);

  if (profile.spatialIntent) validateSpatialSourceContracts(profile.spatialIntent, localSources, runtime);
  if (profile.landmarkPolicy?.schemaVersion === LANDMARK_V2) {
    validateLandmarksV2(profile.landmarkPolicy, profile.spatialIntent);
    for (const row of profile.landmarkPolicy.landmarks) {
      const ref = row.constraints.biomeRef;
      if (ref && !runtime.resource("biome", ref)) throw new TypeError(`MME landmark v2 unknown Biome: ${ref}`);
    }
  }
  const authoringDefinitionHash = authoringHash(profile);
  if (profile.provenance.definitionHash && profile.provenance.definitionHash !== authoringDefinitionHash) {
    throw new Error("authoring provenance.definitionHashが現在のauthoring definitionと一致しません");
  }
  let descriptor = descriptorFor(profile, geography, localSources, pipelineBindings, algorithmRefs, authoringDefinitionHash);
  const foundation = profile.foundationContract ? buildFoundationIdentity(runtime, profile, descriptor) : null;
  if (foundation) descriptor = deepFreeze({ ...descriptor, identity: { ...descriptor.identity, generationIdentity: foundation.generationIdentity } });
  const serializedDescriptor = serializeCompiledWorldDescriptor(descriptor);
  const dependencyVersions = [...ownerAndDependencies.reached.values()]
    .map(pack => ({ packId: pack.id, version: pack.version, integrity: pack.integrity || null }))
    .sort((left, right) => left.packId.localeCompare(right.packId));
  const provenance = deepFreeze({
    schemaVersion: "mme-build-provenance-v1",
    ...(foundation ? { foundation } : {}),
    compilerVersion: compiledWorldSchemaVersion(profile) === "mme-compiled-world-v2" ? "mme-compiler-v2" : "mme-compiler-v1",
    ...(profile.compositeRecipes ? { compositeDeclarationSha256: mmeSha256Hex(canonicalMMESerialize(normalizeComposites(profile.compositeRecipes, profile))) } : {}),
    authoringDefinitionSha256: authoringDefinitionHash,
    compiledDescriptorSha256: compiledDescriptorSha256(descriptor),
    worldGeographyDefinitionHash: geography.definitionHash,
    dependencyVersions,
    resources: [...resources.values()].sort((left, right) => `${left.resourceType}:${left.resourceId}`.localeCompare(`${right.resourceType}:${right.resourceId}`))
  });
  const artifact = {
    descriptor,
    serializedDescriptor,
    provenance,
    resolved: Object.freeze({
      ownerPackId: profile.packageId,
      worldGeography: geographyResolved.resource,
      worldGeographyEntry: geographyEntry,
      localSources: resolvedLocalSources,
      pipelines: compiledPipelines,
      dependencies: ownerAndDependencies.reached
    })
  };
  authorizeCompiledArtifact(runtime, artifact);
  return Object.freeze(artifact);
}

function compileThematicWorld(profile, runtime, options) {
  const normalized = normalizeThematicProfile(profile.thematicStageProfile, profile);
  const base = structuredClone(profile);
  delete base.thematicStageProfile;
  base.provenance = { definitionHash: null, compiledResourceRefs: [], algorithmRefs: [],
    ...(profile.provenance.pscBuildReceipts ? { pscBuildReceipts: structuredClone(profile.provenance.pscBuildReceipts) } : {}) };
  // The run lifecycle belongs to the root with its Stage table and is
  // inherited by every leaf; the Stage-less root compile omits it.
  const rootBase = structuredClone(base);
  delete rootBase.runLifecycle;
  const root = compileMMEWorld(rootBase, runtime, options);
  const resources = new Map(root.provenance.resources.map(r => [`${r.resourceType}:${r.resourceId}`, r]));
  const variants = [];
  const dependencies = dependencyClosure(runtime, profile.packageId);
  for (const stage of normalized.stages) for (const variant of stage.variants) {
    // Validate every effective condition, including declarations inherited from the
    // parent. A seed never excuses an invalid, currently unselected candidate.
    const effective = thematicEffectiveProfile(base, stage, variant, normalized);
    const geography = runtime.materializeWorldGeography(variant.worldGeographyRef);
    const architecture = resolveResource(runtime, dependencies, "biomeArchitecture", geography.biomeArchitecture, "thematic Geography Biome Architecture").resource;
    const selectedBiomes = new Set(architecture.archetypes.map(a => a.biome));
    for (const region of effective.spatialIntent?.regions || []) {
      if (region.authority.kind !== "biome-v1") continue;
      const ref = region.authority.ref;
      addResolvedResource(resources, resolveResource(runtime, dependencies, "biome", ref, "thematic Region authority"));
      if (!selectedBiomes.has(ref)) throw new TypeError("Thematic Region authority is not in the selected Geography Biome table");
    }
    for (const landmark of effective.landmarkPolicy?.landmarks || []) {
      const ref = landmark.constraints?.biomeRef;
      if (ref) {
        addResolvedResource(resources, resolveResource(runtime, dependencies, "biome", ref, "thematic landmark Biome"));
        if (!selectedBiomes.has(ref)) throw new TypeError("Thematic landmark Biome is not in the selected Geography Biome table");
        const region = effective.spatialIntent?.regions.find(r => r.id === landmark.constraints.regionId);
        if (region?.authority.kind === "biome-v1" && region.authority.ref !== ref) throw new TypeError("Thematic Landmark constraint contradicts its effective Region Biome authority");
      }
    }
    if (stage.routeStages.length && !geography.networks?.length) throw new TypeError("Thematic Route stage requires formal K1/K2 network authority");
    // Build-time structural closure/order validation, no generation or candidate search.
    runtime.createWorldGeographyPlan(variant.worldGeographyRef, { bounds: geography.settlementIntent.bounds, regionAssignment: { identity: `mme-thematic-preflight:${variant.worldGeographyRef}`, bounds: geography.settlementIntent.bounds, architectureId: geography.architecture }, worldSeed: 0, backendPolicy: { mode: "fixed" } });
    // The ordinary strict compiler checks effective Region/source contracts and
    // dependencies. Seed-dependent candidate availability remains a Runtime check.
    const leaf = compileMMEWorld(effective, runtime, options);
    for (const resource of leaf.provenance.resources) resources.set(`${resource.resourceType}:${resource.resourceId}`, resource);
    // No executable bindings or recursively nested Stage contracts in the table.
    variants.push({ stageId: stage.id, variantId: variant.id, artifact: {
      descriptor: leaf.descriptor, serializedDescriptor: leaf.serializedDescriptor, provenance: leaf.provenance
    } });
  }
  const table = { schemaVersion: THEMATIC_TABLE, profile: normalized, variants };
  const rootBindings = { ...root.descriptor.bindings, ...(Object.hasOwn(profile, "runLifecycle") ? { runLifecycle: structuredClone(profile.runLifecycle) } : {}) };
  validateThematicTable(table, { ...root.descriptor, bindings: rootBindings });
  const hash = authoringHash(profile);
  if (profile.provenance.definitionHash && profile.provenance.definitionHash !== hash) throw new Error("Thematic authoring hash mismatch");
  // v1 keeps its historical transitive-resource check. A v2 Floor Stage table
  // declares the union of the root's and each leaf's direct references.
  validateDeclaredResourceRefs(profile, normalized.schemaVersion === "mme-thematic-stage-profile-v2"
    ? new Set([root.descriptor, ...variants.map(row => row.artifact.descriptor)].flatMap(descriptorDirectReferences))
    : new Set([...resources.values()].map(r => r.resourceId)));
  validateDeclaredAlgorithmRefs(profile, root.descriptor.provenance.algorithmRefs);
  let descriptor = deepFreeze({ ...root.descriptor,
    bindings: { ...rootBindings, thematicStageProfile: table },
    identity: { ...root.descriptor.identity, authoringDefinitionHash: hash }
  });
  const foundation = profile.foundationContract ? buildFoundationIdentity(runtime, profile, descriptor) : null;
  if (foundation) descriptor = deepFreeze({ ...descriptor, identity: { ...descriptor.identity, generationIdentity: foundation.generationIdentity } });
  const provenance = deepFreeze({ ...root.provenance, ...(foundation ? { foundation } : {}), authoringDefinitionSha256: hash,
    compiledDescriptorSha256: compiledDescriptorSha256(descriptor),
    resources: [...resources.values()].sort((a,b) => `${a.resourceType}:${a.resourceId}`.localeCompare(`${b.resourceType}:${b.resourceId}`))
  });
  const artifact = Object.freeze({ ...root, descriptor, serializedDescriptor: serializeCompiledWorldDescriptor(descriptor), provenance });
  authorizeCompiledArtifact(runtime, artifact);
  return artifact;
}

export function compileMMEWorlds(profiles, runtime, options = {}) {
  if (!Array.isArray(profiles)) throw new Error("authoring profiles arrayが必要です");
  const byId = new Map();
  for (const profile of profiles) {
    validateMMEAuthoringProfile(profile);
    const definitionHash = authoringHash(profile);
    const previous = byId.get(profile.logicalWorldId);
    if (previous) {
      if (previous !== definitionHash) throw new Error(`同一logicalWorldIdに異なるdefinitionがあります: ${profile.logicalWorldId}`);
      throw new Error(`logicalWorldIdが重複しています: ${profile.logicalWorldId}`);
    }
    byId.set(profile.logicalWorldId, definitionHash);
  }
  return Object.freeze(profiles.map(profile => compileMMEWorld(profile, runtime, options)));
}

export function resolvePipelineInputBindings(artifact, pipelineRef, outputsByBindingId) {
  validateMMEBuildProvenance(artifact);
  const descriptor = validateCompiledWorldDescriptor(artifact?.descriptor);
  if (!isPlainObject(outputsByBindingId)) throw new Error("outputsByBindingId objectが必要です");
  const binding = descriptor.bindings.pipelines.find(item => item.pipelineRef === pipelineRef);
  if (!binding) return Object.freeze({});
  const values = {};
  for (const [target, typedSource] of Object.entries(binding.inputBindings)) {
    const match = BINDING_SOURCE.exec(typedSource.source);
    if (!match) throw new Error(`typed source形式が不正です: ${typedSource.source}`);
    const [, bindingId, outputName] = match;
    const output = outputsByBindingId[bindingId]?.[outputName];
    if (!isTypedValue(output)) throw new Error(`typed source outputがありません: ${typedSource.source}`);
    assertTypedValue(output, typedSource.type, { path: `$mme.inputBindings.${target}` });
    values[target] = cloneTypedValue(output, { path: `$mme.inputBindings.${target}` });
  }
  return Object.freeze(values);
}

export function createLocalSourceSelectionPlan(artifact, { seed, bounds } = {}) {
  validateMMEBuildProvenance(artifact);
  const descriptor = validateCompiledWorldDescriptor(artifact?.descriptor);
  const numericSeed = Number(seed);
  if (!Number.isFinite(numericSeed)) throw new Error("local source selection seedは有限値が必要です");
  const normalizedSeed = Math.floor(numericSeed) >>> 0;
  const normalizedBounds = normalizeExecutionBounds(bounds, "$mme.selection.bounds");
  if (descriptor.bindings.spatialIntent && normalizedBounds.width * normalizedBounds.height > 4096) throw new Error("MME spatial map budget exceeded");
  const hasSourceOnlyPipeline = descriptor.bindings.localSources.some(binding => binding.sourceType === "algorithmPipeline"
    && !Object.hasOwn(binding.scope, "bounds"));
  const pipelineArea = normalizedBounds.width * normalizedBounds.height;
  if (hasSourceOnlyPipeline && (!Number.isSafeInteger(pipelineArea) || pipelineArea > MME_EXECUTION_LIMITS.maxPipelineCells)) {
    throw new Error(`source-only Pipeline execution areaは${MME_EXECUTION_LIMITS.maxPipelineCells}セル以下にしてください`);
  }
  const candidates = descriptor.bindings.localSources.map(binding => ({
    bindingId: binding.bindingId,
    sourceType: binding.sourceType,
    sourceRef: binding.sourceRef
  })).sort((left, right) => left.bindingId.localeCompare(right.bindingId));
  const selectionIdentity = {
    schemaVersion: "mme-local-source-selection-v1",
    logicalWorldId: descriptor.logicalWorldId,
    authoringDefinitionHash: descriptor.identity.authoringDefinitionHash,
    seed: normalizedSeed,
    bounds: normalizedBounds,
    worldGeographyRef: descriptor.worldGeographyRef,
    worldGeographyDefinitionHash: descriptor.provenance.worldGeographyDefinitionHash,
    candidates,
    sourceResourceHashes: (artifact.provenance.resources || []).map(row => ({
      resourceType: row.resourceType,
      resourceId: row.resourceId,
      packVersion: row.packVersion,
      definitionHash: row.definitionHash,
      canonicalSha256: row.canonicalSha256
    })).sort((left, right) => `${left.resourceType}:${left.resourceId}`.localeCompare(`${right.resourceType}:${right.resourceId}`))
  };
  const selectionKey = selectionKeySha256(selectionIdentity);
  return deepFreeze({ ...selectionIdentity, selectionKey });
}

export function validateMMEBuildProvenance(artifact) {
  const descriptorText = serializeCompiledWorldDescriptor(artifact?.descriptor);
  if (artifact?.serializedDescriptor !== descriptorText) throw new Error("compiled descriptor serialization provenance mismatch");
  if (!/^[a-f0-9]{64}$/.test(artifact?.provenance?.compiledDescriptorSha256 || "")
    || artifact.provenance.compiledDescriptorSha256 !== compiledDescriptorSha256(artifact.descriptor)) {
    throw new Error("compiled descriptor SHA-256 provenance mismatch");
  }
  if (artifact.provenance.authoringDefinitionSha256 !== artifact.descriptor.identity.authoringDefinitionHash) {
    throw new Error("authoring SHA-256 provenance mismatch");
  }
  if (artifact.descriptor.bindings.compositeRecipes && artifact.provenance.compositeDeclarationSha256 !== mmeSha256Hex(canonicalMMESerialize(normalizeComposites(artifact.descriptor.bindings.compositeRecipes, artifact.descriptor.bindings)))) throw new TypeError('MME composite declaration provenance mismatch');
  return true;
}

export function resolveMMEWorld(profile, artifact, runtime, options = {}) {
  validateMMEBuildProvenance(artifact);
  const resolved = compileMMEWorld(profile, runtime, options);
  if (resolved.serializedDescriptor !== artifact.serializedDescriptor
    || resolved.provenance.compiledDescriptorSha256 !== artifact.provenance.compiledDescriptorSha256
    || stableStringify(resolved.provenance.resources) !== stableStringify(artifact.provenance.resources)
    || stableStringify(resolved.provenance.dependencyVersions) !== stableStringify(artifact.provenance.dependencyVersions)) {
    throw new Error("compiled MME artifact provenance is stale for the current authoring/resources/dependencies");
  }
  return resolved;
}
