import {validateDigitalContent,requireDigitalFoundation} from '../../src/worldgen45/mme-digital-content.js';
import {validateMegastructureContent,requireMegastructureFoundation} from '../../src/worldgen45/mme-megastructure-content.js';
import { validateDreamContent, requireDreamFoundation } from '../../src/worldgen45/mme-dream-content.js';
import {validateArtMediumContent,requireArtMediumFoundation} from '../../src/worldgen45/mme-art-medium-content.js';
import {validateMicroscopicContent,requireMicroscopicFoundation} from '../../src/worldgen45/mme-microscopic-content.js';
import {validateAbstractContent,requireAbstractFoundation} from '../../src/worldgen45/mme-abstract-content.js';
import { validateReclamationContent, requireReclamationFoundation } from '../../src/worldgen45/mme-reclamation-content.js';
import { validatePlanetContent, requirePlanetFoundation } from '../../src/worldgen45/mme-planet-content.js';
import {HIGHWAY_RAW_TEMPLATES} from '../../src/worldgen45/mme-highway-library.generated.js';
import {validateHighwayPool,validateHighwayTemplate} from '../../src/worldgen45/mme-highway-source.js';
import { validateDecayContent, requireDecayFoundation } from '../../src/worldgen45/mme-decay-content.js';
import { validateExtremeContent, requireExtremeFoundation } from '../../src/worldgen45/mme-extreme-content.js';
import {gunzipSync as ashGunzipSync} from 'node:zlib';
import { validateWeatherContent, requireWeatherFoundation } from "../../src/worldgen45/mme-weather-content.js";
import {compactSnowTemplate,snowPool} from '../../src/worldgen45/mme-weather-snow-source.js';
import {compactAshTemplate,ashPool} from '../../src/worldgen45/mme-weather-ash-source.js';
import { validateSkyContent, requireSkyFoundation } from '../../src/worldgen45/mme-sky-content.js';
import { normalizeCoastMaterialPolicy } from '../../src/worldgen45/coast-material-policy.js';
import{QUARRY_TEMPLATES}from'../../src/worldgen45/mme-quarry-library.generated.js';
import{validateQuarryPool,validateQuarryTemplate}from'../../src/worldgen45/mme-quarry-source.js';
import{PIPE_TEMPLATES}from'../../src/worldgen45/mme-pipe-library.generated.js';
import{validatePipePool,validatePipeTemplate}from'../../src/worldgen45/mme-pipe-source.js';
import {SWITCHYARD_TEMPLATES} from '../../src/worldgen45/mme-switchyard-library.generated.js';
import {validateSwitchyardPool,validateSwitchyardTemplate} from '../../src/worldgen45/mme-switchyard-source.js';
import {YARD_RAW_TEMPLATES} from '../../src/worldgen45/mme-marshalling-library.generated.js';
import {validateYardPool,validateYardTemplate} from '../../src/worldgen45/mme-marshalling-source.js';
import { validateInfrastructureContent } from '../../src/worldgen45/mme-infrastructure-content.js';
import {compactEarthenTemplate} from '../../src/worldgen45/mme-regional-earthen.js';
import { validateRegionalContent } from '../../src/worldgen45/mme-regional-content.js';
import { validateOceanContent } from '../../src/worldgen45/mme-ocean-content.js';
import {compactWardTemplate} from '../../src/worldgen45/mme-hospital-wards.js';
import {compactTrenchTemplate} from '../../src/worldgen45/mme-trench-observatory.js';
import {compactRailTemplate,railTemplates} from '../../src/worldgen45/mme-history-rail-source.js';
import {validateRailScene} from '../../src/worldgen45/mme-history-rail.js';
import { compileStructuralPreset } from './structural-presets.mjs';
import { compactClockTemplate, validateClockScene } from '../../src/worldgen45/mme-clockwork-grove.js';
import { validateOrchardScene } from '../../src/worldgen45/mme-orchard-castle.js';
import { compactGlassTemplate } from '../../src/worldgen45/mme-glass-gardens.js';
import { requiredResourceFeatures } from "../../src/mods3/resource-features.js";
import { declaredReferences } from '../../src/mods3/dependency-resolver.js';
// MME G Track — category content expansion.
//
// One authoring document per category (authoring/mme/content/tNN.v1.json)
// declares Biomes, bounded local-source layouts, ecology/transition choices,
// landmark/exploration/depth profiles and the Gameplay selection window of each
// logical World. This module deterministically expands it into
//   * MOD API 3.0 resources of the category package (Biome, Macro Landmass,
//     Environmental Field, K1 network, Biome Architecture, Ecotone, World
//     Geography, Algorithm Pipeline, F-Track Visual Scene bundle),
//   * `mme-logical-world-authoring-v1` rows that the existing strict B1
//     compiler (compiler.mjs) compiles against the loaded runtime.
//
// Nothing here adds a Kernel, a Gameplay Bridge or a runtime capability: every
// resource kind, strategy, local-source type and landmark policy is one the
// frozen host already owns. Unknown fields are rejected.
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { compileGeographyPreset, loadGeographyPresetLibrary } from "./geography-presets.mjs";
import { categoryGeographyStructure } from "./category-structural-geography.mjs";
import { loadPipelineLibrary, toHostPipeline, successorPipelineEntry, PIPELINE_LIBRARY_SUCCESSOR } from "./pipeline-library.mjs";
import { normalizeNoiseABI } from '../../src/worldgen45/procedural-noise.js';
import { BIOME_ARCHITECTURE_STRATEGIES, SECONDARY_FEATURE_KINDS, WORLDGEN45_FEATURES } from "../../src/mods3/constants.js";
import { MME_EXECUTION_LIMITS, validateMMELocalEditContracts, validateMMELocalEditMask } from "../../src/worldgen45/mme-contract.js";
import { validateMMECooperativePlacement } from "../../src/worldgen45/mme-cooperative-placement.js";
import { validateSpatialIntent } from "../../src/worldgen45/mme-spatial-intent.js";
import { validateK1TerminalBinding } from "../../src/worldgen45/mme-k1-terminal.js";
import { validateLandmarksV2 } from "../../src/worldgen45/mme-landmark-v2.js";
import { compositeResourceRefs, validateComposites } from "../../src/worldgen45/mme-composite.js";
import { WORLDGEN45_PSC_PLACEMENT_POLICY, materializedStampSourceRef } from "../../src/worldgen45/pipeline-stamp-consumer.js";
import { pscSha256, validatePSCStampBuild } from "../../src/worldgen45/mme-psc-structure.js";
import { colonyGenerator } from "./t01-colony-content.mjs";
import { validateGoalFields, validateLinearNetworks } from "./mex-11.4-fields.mjs";
import { CSC_KINDS, cscGeneratorResources, validateCSCNetworkTerminals, validateStructuralContract } from "../../src/worldgen45/mme-csc.js";
import { lowerFloorStages, validateRunLifecycle } from "../../src/worldgen45/mme-floor-lifecycle.js";
import { fungalBuilderOutputs, validateFungalProducer } from "../../src/worldgen45/mme-fungal-producer.js";
import { validateConsumerPlacement } from "../../src/worldgen45/mme-composite-consumer-placement.js";
import { validateUndergroundContent, requireUndergroundFoundation } from "../../src/worldgen45/mme-underground-content.js";
import {compactOreTemplate,oreTemplates} from '../../src/worldgen45/mme-underground-ore-source.js';
import { validateHistoryContent, requireHistoryFoundation } from "../../src/worldgen45/mme-history-content.js";
import { validateFairyTaleContent } from "../../src/worldgen45/mme-fairy-tale.js";
import { validateUrbanContent } from "../../src/worldgen45/mme-urban-content.js";
import { validateJapaneseContent } from "../../src/worldgen45/mme-japanese-content.js";
import { validateFacilityContent } from "../../src/worldgen45/mme-facility-content.js";
import { validateWorldTreeContent } from "../../src/worldgen45/mme-world-tree.js";
import { validateMythContent } from "../../src/worldgen45/mme-myth-content.js";
import { validateNatureContent } from "../../src/worldgen45/mme-nature-content.js";
import { readFileSync } from "node:fs";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
export const CONTENT_SCHEMA = "mme-category-content-v1";
export const CONTENT_SCHEMA_V2 = "mme-category-content-v2";
export const CONTENT_DIRECTORY = "authoring/mme/content";
export const GENERATED_DIRECTORY = "generated/mega-mega-expansion";
export const contentPathFor = (categoryId, schemaVersion = CONTENT_SCHEMA) =>
  `${CONTENT_DIRECTORY}/${categoryId.toLowerCase()}.${schemaVersion === CONTENT_SCHEMA_V2 ? "v2" : "v1"}.json`;
export const packageIdFor = categoryId => `mega-mega-expansion-${categoryId.toLowerCase()}`;
export const CORE_PACKAGE_ID = "mega-mega-expansion-core";
export const WINDOW_SIZE_LIMIT = 160;

const SLUG = /^[a-z0-9][a-z0-9-]{0,23}$/;
const RESOURCE_ID = /^[a-z0-9][a-z0-9_-]{0,63}$/;
const QUALIFIED = /^[a-z0-9][a-z0-9-]*:[a-z0-9][a-z0-9_-]*$/;
const field = resource => ({ type: "environmentalField", resource });

export const COLLECTION_FILES = Object.freeze({
  biomes: "biomes/biomes.json",
  macroLandmasses: "geography/landmasses/worlds.json",
  environmentalFields: "geography/fields/worlds.json",
  macroFeatureNetworks: "geography/features/worlds.json",
  biomeArchitectures: "geography/biomes/worlds.json",
  ecotoneProfiles: "geography/ecotones/worlds.json",
  worldGeographies: "worlds/geographies/worlds.json",
  algorithmPipelines: "algorithms/pipelines/local-sources.json",
  visualScenes: "visuals/scenes.json",
  decorationSets: "visuals/decorations.json",
  surfaceTreatmentSets: "visuals/treatments.json",
  particleEmitters: "visuals/particles.json",
  generators: "generators/local-content.json"
});
const EXPORT_TYPES = Object.freeze({
  biomes: "biome",
  macroLandmasses: "macroLandmass",
  environmentalFields: "environmentalField",
  macroFeatureNetworks: "macroFeatureNetwork",
  biomeArchitectures: "biomeArchitecture",
  ecotoneProfiles: "ecotoneProfile",
  worldGeographies: "worldGeography",
  algorithmPipelines: "algorithmPipeline",
  visualScenes: "visualScene",
  decorationSets: "decorationSet",
  surfaceTreatmentSets: "surfaceTreatmentSet",
  particleEmitters: "particleEmitter",
  generators: "generator"
});

function fail(where, message, code = null) {
  const error = new Error(`${where}: ${message}`);
  if (code) error.code = code;
  throw error;
}

function closed(value, allowed, where, required = [], codes = null) {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail(where, "object required", codes?.object);
  for (const key of Object.keys(value)) if (!allowed.includes(key)) fail(`${where}.${key}`, "unknown field", codes?.unknown);
  for (const key of required) if (value[key] === undefined) fail(`${where}.${key}`, "required", codes?.required);
  return value;
}

// v2 error taxonomy: signed 11.2 negatives assert the exact code, never a
// message or a crash. Shared validators tag the handful of signed codes at the
// throw site; everything else is a bounded contract violation. Codes exist only
// on the v2 path so the v1 document and its diagnostics stay unchanged.
const V2_CODES = Object.freeze({ object: "E_FIELD_TYPE", unknown: "E_UNKNOWN_FIELD", required: "E_REQUIRED_FIELD" });
const V2_CAPABILITIES = Object.freeze(["spatialIntent", "landmarkPolicyV2", "editMask", "cooperativePlacement", "compositeRecipes", "k1TerminalBinding", "goalBinding", "goalRegions", "linearNetworks", "experiencePredicates", "structuralContract", "fungalProducer", "fungalContract", "compositeConsumerPlacement", "materializedStamp", "stampBuilds", "floorStages", "runLifecycle", "natureContent", "worldTreeContent", "historyContent", "mythContent", "fairyTaleContent", "japaneseContent", "regionalContent", "urbanContent", "facilityContent", "oceanContent", "skyContent", "extremeContent", "decayContent", "planetContent", "digitalContent", "megastructureContent", "dreamContent", "artMediumContent", "microscopicContent", "abstractContent", "reclamationContent", "weatherContent", "infrastructureContent", "undergroundContent"]);
// Signed design contracts a Category may pin by reference (MEX-11.2).
const DESIGN_CONTRACTS = Object.freeze({ "w05-producer.json": "reports/mme/mex/mex-11.2/w05-producer.json" });

function coded(where, action, fallback = "E_CONTRACT") {
  try {
    return action();
  } catch (error) {
    if (error?.code) throw error;
    fail(where, error?.message || String(error), fallback);
  }
}

export const jsonText = value => `${JSON.stringify(value, null, 2)}\n`;
export const sha256 = value => createHash("sha256").update(value).digest("hex");

// ---------------------------------------------------------------- loading

export async function loadCategoryContent(categoryId, { schemaVersion = CONTENT_SCHEMA } = {}) {
  const file = contentPathFor(categoryId, schemaVersion);
  const source = await fs.readFile(path.join(ROOT, file));
  const text = source.toString("utf8");
  const doc = JSON.parse(text);
  return { file, doc, bytes: sha256(JSON.stringify(doc)), sourceSha256: sha256(source), sourceTextSha256: sha256(text.replace(/\r\n/g, "\n")) };
}

// ------------------------------------------------------------- validation

const WORLD_KEYS = [
  "logicalWorldId", "slug", "gate", "name", "geography", "pipeline", "ecology", "ecotones", "anchors",
  "window", "selectionSeed", "patches", "landmarks", "exploration", "depth", "visualSceneId", "costTier",
  "novelty", "card"
];
const WORLD_KEYS_V2 = [...WORLD_KEYS, "spatialIntent", "landmarkPolicyV2", "compositeRecipes", "requiredCapabilities", "k1TerminalBinding", "goalBinding", "goalRegions", "linearNetworks", "experiencePredicates", "structuralContract", "fungalProducer", "fungalContract", "compositeConsumerPlacement", "floorStages", "runLifecycle", "natureContent", "worldTreeContent", "historyContent", "mythContent", "fairyTaleContent", "japaneseContent", "regionalContent", "urbanContent", "facilityContent", "oceanContent", "skyContent", "extremeContent", "decayContent", "planetContent", "digitalContent", "megastructureContent", "dreamContent", "artMediumContent", "microscopicContent", "abstractContent", "reclamationContent", "weatherContent", "infrastructureContent", "undergroundContent", "sourceContracts", "foundationContract"];
const GEOGRAPHY_KEYS = ["preset", "size", "landmassParams", "k1", "k2", "structuralMode", "noiseABI", "coastMaterialPolicy"];
const ECOLOGY_KEYS = ["strategy", "fields", "archetypes", "calibration"];
const ARCHETYPE_KEYS = ["id", "biome", "share", "weight", "priority", "predicates"];
const PATCH_KEYS = ["id", "role", "source", "bounds", "cooperativePlacement"];
const PATCH_KEYS_V2 = [...PATCH_KEYS, "editMask", "executionContract", "workContract"];

// MEX-11.7: materializedStamp / stampBuilds are document-level declarations
// ($content.stamps / $content.stampBuilds) of the World's stamp patches.
function v2CapabilityPresent(world, capability, doc = {}) {
  if (capability === "editMask") return world.patches.some(patch => patch.editMask !== undefined);
  if (capability === "cooperativePlacement") return world.patches.some(patch => patch.cooperativePlacement !== undefined);
  if (capability === "materializedStamp" || capability === "stampBuilds") {
    const refs = world.patches.filter(patch => patch.source?.type === "materializedStamp").map(patch => patch.source.ref);
    const declared = capability === "materializedStamp" ? doc.stamps : doc.stampBuilds;
    return refs.length > 0 && Array.isArray(declared) && refs.every(ref => declared.some(row => row?.artifactId === ref));
  }
  return world[capability] !== undefined;
}

function v2CapabilityField(capability, where) {
  if (capability === "materializedStamp") return "$content.stamps";
  if (capability === "stampBuilds") return "$content.stampBuilds";
  return `${where}.${capability === "editMask" ? "patches[0].editMask" : capability === "cooperativePlacement" ? "patches[0].cooperativePlacement" : capability}`;
}

function validateV2Capabilities(world, where, doc) {
  const declared = world.requiredCapabilities;
  if (!Array.isArray(declared) || declared.some(token => typeof token !== "string")) {
    fail(`${where}.requiredCapabilities`, "capability token list required", "E_REQUIRED_CAPABILITY");
  }
  if (new Set(declared).size !== declared.length) fail(`${where}.requiredCapabilities`, "duplicate capability token", "E_REQUIRED_CAPABILITY");
  // Keep the 11.5 v2 capability contract intact. The signed 11.3 K1 fixture
  // is a second, explicit v2 capability family and does not author spatial
  // regions; its typed terminal binding is sufficient to select v2 lowering.
  if ((!declared.includes("spatialIntent") && !declared.includes("k1TerminalBinding") && !declared.includes("goalBinding"))
    || (declared.includes("spatialIntent") && !v2CapabilityPresent(world, "spatialIntent"))) {
    fail(`${where}.spatialIntent`, "v2 World requires spatialIntent", "E_REQUIRED_CAPABILITY");
  }
  for (const token of declared) {
    if (!V2_CAPABILITIES.includes(token)) fail(`${where}.requiredCapabilities`, `unsupported v2 capability ${token}`, "E_REQUIRED_CAPABILITY");
    if (!v2CapabilityPresent(world, token, doc)) fail(v2CapabilityField(token, where), `declared capability ${token} has no field`, "E_REQUIRED_CAPABILITY");
    const dependencies = token === "compositeRecipes" ? ["spatialIntent", "landmarkPolicyV2"]
      : token === "landmarkPolicyV2" ? ["spatialIntent"] : token === "fungalProducer" ? ["compositeRecipes", "editMask"] : token === "fungalContract" ? ["fungalProducer"] : token === "compositeConsumerPlacement" ? ["compositeRecipes"]
        : token === "stampBuilds" ? ["materializedStamp"]
          // MEX-11.8: a Floor Stage table and its terminal profile are one lifecycle.
          : token === "floorStages" ? ["runLifecycle"] : token === "runLifecycle" ? ["floorStages"] : [];
    for (const dependency of dependencies) {
      if (!declared.includes(dependency)) fail(`${where}.requiredCapabilities`, `${token} requires ${dependency}`, "E_REQUIRED_CAPABILITY");
    }
  }
  for (const token of V2_CAPABILITIES) {
    if (v2CapabilityPresent(world, token, doc) && !declared.includes(token)) {
      fail(`${where}.requiredCapabilities`, `field ${token} must be declared exactly`, "E_REQUIRED_CAPABILITY");
    }
  }
}

function validateV2WorldContracts(doc, world, where) {
  const bindings = world.patches.map(patch => ({
    ...(patch.workContract ? { workContract: structuredClone(patch.workContract) } : {}),
    ...(patch.executionContract ? { executionContract: structuredClone(patch.executionContract) } : {}),
    bindingId: patch.id,
    scope: { bounds: { ...patch.bounds } },
    sourceType: patch.source.type,
    patchPolicy: {
      collisionAuthority: "local-source",
      maxPatchCells: patch.bounds.width * patch.bounds.height,
      ...(patch.editMask !== undefined ? { editMask: patch.editMask } : {}),
      ...(patch.cooperativePlacement !== undefined ? { cooperativePlacement: patch.cooperativePlacement } : {})
    }
  }));
  if (world.spatialIntent !== undefined) {
    coded(`${where}.spatialIntent`, () => validateSpatialIntent(world.spatialIntent, bindings));
  }
  if (world.landmarkPolicyV2 !== undefined) {
    coded(`${where}.landmarkPolicyV2`, () => validateLandmarksV2(world.landmarkPolicyV2, world.spatialIntent));
    for (const row of world.landmarkPolicyV2.landmarks) {
      if (!world.landmarks.some(entry => entry.id === row.id)) {
        fail(`${where}.landmarkPolicyV2.landmarks`, `landmark ${row.id} is not declared in landmarks`, "E_REQUIRED_CAPABILITY");
      }
    }
    for (const entry of world.landmarks) {
      if (entry.requiredness === "required" && !world.landmarkPolicyV2.landmarks.some(row => row.id === entry.id)) {
        fail(`${where}.landmarkPolicyV2.landmarks`, `required landmark ${entry.id} has no v2 policy`, "E_REQUIRED_CAPABILITY");
      }
    }
  }
  if (world.compositeRecipes !== undefined) {
    coded(`${where}.compositeRecipes`, () => validateComposites(world.compositeRecipes, {
      packageId: doc.packageId,
      landmarkPolicy: world.landmarkPolicyV2,
      spatialIntent: world.spatialIntent,
      localSourceBindings: bindings
    }));
  }
  if (world.k1TerminalBinding !== undefined) {
    coded(`${where}.k1TerminalBinding`, () => validateK1TerminalBinding(world.k1TerminalBinding));
  }
  if (world.extremeContent !== undefined) {
    coded(where, () => requireExtremeFoundation(world.foundationContract));
    coded(where, () => validateExtremeContent(world.extremeContent, world.logicalWorldId));
    const source=world.extremeContent.source;
    if(sha256(readFileSync(path.join(ROOT,source.file)))!==source.fileSha256 || world.geography.preset!==world.extremeContent.geographyPreset || world.geography.noiseABI!=='mme-noise-v2' || world.pipeline.primary!==source.pipelineId || (source.kind==='sealed-build-time' ? world.patches.length||world.sourceContracts?.length : !doc.pipelines.some(p=>p.plId===source.pipelineId&&`${doc.packageId}:${p.resourceId}`===source.resourceRef&&p.contractVersion==='mme-pipeline-library-v2'))) fail(where,'T14 actual G19/noise-v2/Library-v2/source identity differs','E_EXTREME_CONTENT');
  }
  if(world.artMediumContent !== undefined){
    requireArtMediumFoundation(world.foundationContract);validateArtMediumContent(world.artMediumContent,world.logicalWorldId);
    const source=world.artMediumContent.source;
    if(sha256(readFileSync(path.join(ROOT,source.file)))!==source.fileSha256||world.geography.preset!==world.artMediumContent.geographyPreset||world.geography.size!==(world.artMediumContent.world==='W02'?128:64)||world.geography.noiseABI!=='mme-noise-v2'||world.pipeline.primary!==source.pipelineId||world.patches.length||(source.kind==='sealed-build-time'?world.artMediumContent.world!=='W06'||world.sourceContracts?.length||world.geography.structuralMode!=='formal':!doc.pipelines.some(p=>p.plId===source.pipelineId&&`${doc.packageId}:${p.resourceId}`===source.resourceRef&&p.contractVersion==='mme-pipeline-library-v2')))fail(where,'T21 genuine G16/PL22/v2 source identity differs','E_ART_MEDIUM_CONTENT');
  }
  if (world.reclamationContent !== undefined) {
    coded(where, () => requireReclamationFoundation(world.foundationContract));
    coded(where, () => validateReclamationContent(world.reclamationContent, world.logicalWorldId));
    const source=world.reclamationContent.source;
    if(world.reclamationContent.world==='W05'&&world.geography.structuralMode!=='formal')fail(where,'W05 requires formal G29 structural ownership','E_RECLAMATION_CONTENT');
    if(sha256(readFileSync(path.join(ROOT,source.file)))!==source.fileSha256 || world.geography.preset!==world.reclamationContent.geographyPreset || world.geography.noiseABI!=='mme-noise-v2' || world.pipeline.primary!==source.pipelineId || (['W02','W05'].includes(world.reclamationContent.world) ? source.kind!=='sealed-build-time'||world.patches.length||world.sourceContracts?.length : !doc.pipelines.some(p=>p.plId===source.pipelineId&&`${doc.packageId}:${p.resourceId}`===source.resourceRef&&p.contractVersion==='mme-pipeline-library-v2')))fail(where,'T24 actual Geography/Library-v2 source identity differs','E_RECLAMATION_CONTENT');
  }
  if (world.weatherContent !== undefined) {
    coded(where, () => requireWeatherFoundation(world.foundationContract));
    coded(where, () => validateWeatherContent(world.weatherContent, world.logicalWorldId));
    const source=world.weatherContent.source;
    if(world.weatherContent.world==='W04'){
      const bytes=readFileSync(path.join(ROOT,source.file)),saved=JSON.parse(ashGunzipSync(bytes));
      if(sha256(bytes)!==source.fileSha256||JSON.stringify(saved.templates.map(compactSnowTemplate))!==JSON.stringify(snowPool())||world.geography.preset!=='G20'||world.geography.size!==64||world.geography.structuralMode!==undefined||world.geography.noiseABI!=='mme-noise-v2'||world.pipeline.primary!=='PL39'||world.patches.length||world.sourceContracts?.length)fail(where,'W04 requires authentic sealed PL39/canonical G20/no Runtime binding','E_WEATHER_CONTENT');
    }else if(world.weatherContent.world==='W03'){
      const bytes=readFileSync(path.join(ROOT,source.file)),saved=JSON.parse(ashGunzipSync(bytes));
      if(sha256(bytes)!==source.fileSha256||JSON.stringify(saved.templates.map(compactAshTemplate))!==JSON.stringify(ashPool())||world.geography.preset!=='G05'||![128,192].includes(world.geography.size)||world.geography.structuralMode!==undefined||world.geography.noiseABI!=='mme-noise-v2'||world.pipeline.primary!=='PL23'||world.patches.length||world.sourceContracts?.length)fail(where,'W03 requires authentic sealed PL23/canonical G05/no Runtime binding','E_WEATHER_CONTENT');
    }else if(world.weatherContent.world==='W06'){
      if(sha256(readFileSync(path.join(ROOT,source.file)))!==source.fileSha256||world.geography.preset!=='G32'||world.geography.size!==64||world.geography.structuralMode!=='formal'||world.geography.noiseABI!=='mme-noise-v2'||world.pipeline.primary!=='PL02'||!doc.pipelines.some(p=>p.plId==='PL02'&&`${doc.packageId}:${p.resourceId}`===source.resourceRef&&p.contractVersion==='mme-pipeline-library-v2'))fail(where,'W06 formal G32/Library-v2 PL02 source identity differs','E_WEATHER_CONTENT');
    }else if(sha256(readFileSync(path.join(ROOT,source.file)))!==source.fileSha256 || world.geography.preset!==({W01:'G22',W02:'G16',W05:'G19'}[world.weatherContent.world]) || world.weatherContent.world==='W05'&&world.geography.size!==64 || world.geography.structuralMode!==undefined || world.geography.noiseABI!=='mme-noise-v2' || world.pipeline.primary!==source.pipelineId || !doc.pipelines.some(p=>p.plId===source.pipelineId&&`${doc.packageId}:${p.resourceId}`===source.resourceRef&&p.contractVersion==='mme-pipeline-library-v2')) fail(where,'T15 canonical D1 Geography/Library-v2 source identity differs','E_WEATHER_CONTENT');
  }
  if (world.skyContent !== undefined) {
    coded(where, () => requireSkyFoundation(world.foundationContract));
    coded(where, () => validateSkyContent(world.skyContent, world.logicalWorldId));
    const source=world.skyContent.source;
    if(sha256(readFileSync(path.join(ROOT,source.file)))!==source.fileSha256 || world.geography.preset!==({W01:'G27',W02:'G26',W03:'G25',W04:'G28',W05:'G04',W06:'G14'}[world.skyContent.world]) || world.geography.structuralMode!==({W01:'custom',W02:'custom',W03:'custom',W04:'custom',W05:undefined,W06:undefined}[world.skyContent.world]) || world.pipeline.primary!==source.pipelineId || !doc.pipelines.some(p=>p.plId===source.pipelineId&&`${doc.packageId}:${p.resourceId}`===source.resourceRef)) fail(where,'T13 actual custom Geography/Pipeline/source identity differs','E_SKY_CONTENT');
  }
  if (world.undergroundContent !== undefined) {
    requireUndergroundFoundation(world.foundationContract);
    coded(where,()=>validateUndergroundContent(world.undergroundContent,world.logicalWorldId));
    const s=world.undergroundContent.source;
    if(world.undergroundContent.world==='W03'){
      const bytes=readFileSync(path.join(ROOT,s.file)),saved=JSON.parse(bytes);
      if(sha256(bytes)!==s.fileSha256||JSON.stringify(saved.templates.map(compactOreTemplate))!==JSON.stringify(oreTemplates(s))||world.geography.preset!=='G09'||world.pipeline.primary!=='PL20'||world.patches.length||world.sourceContracts?.length)fail(where,'W03 sealed genuine build-time PL20/G09/no Runtime binding identity differs','E_UNDERGROUND_CONTENT');
    }else if(sha256(readFileSync(path.join(ROOT,s.file)))!==s.fileSha256||world.geography.preset!==world.undergroundContent.geographyPreset||world.pipeline.primary!==s.pipelineId||!doc.pipelines.some(p=>p.plId===s.pipelineId&&`${doc.packageId}:${p.resourceId}`===s.resourceRef))fail(where,"T12 genuine Geography/Pipeline source differs","E_UNDERGROUND_CONTENT");
  }
  if (world.historyContent !== undefined) {
    coded(where, () => requireHistoryFoundation(world.foundationContract));
    coded(where, () => validateHistoryContent(world.historyContent, world.logicalWorldId));
    const source=world.historyContent.source;
    if(world.historyContent.world==='W05'){
      const bytes=readFileSync(path.join(ROOT,source.file)),saved=JSON.parse(bytes);
      coded(where,()=>validateRailScene(doc.categoryVisuals?.visualScenes?.find(scene=>scene.id===world.visualSceneId)));
      if(sha256(bytes)!==source.fileSha256||JSON.stringify(saved.templates.map(compactRailTemplate))!==JSON.stringify(railTemplates(source))||world.geography.preset!=='G33'||world.geography.structuralMode!=='formal'||world.pipeline.primary!=='PL25'||world.patches.length||world.sourceContracts?.length)fail(where,'W05 sealed genuine PL25/formal G33/no Runtime binding identity differs','E_HISTORY_CONTENT');
    }else if(sha256(readFileSync(path.join(ROOT,source.file)))!==source.fileSha256 || world.geography.preset!==({W01:"G13",W02:"G28",W03:"G26",W04:"G14",W06:"G07"}[world.historyContent.world]) || world.pipeline.primary!==source.pipelineId || !doc.pipelines.some(p=>p.plId===source.pipelineId&&`${doc.packageId}:${p.resourceId}`===source.resourceRef)) fail(where,"T07 actual Geography/Pipeline/source identity differs","E_HISTORY_CONTENT");
  }
  if (world.mythContent !== undefined) {
    coded(where, () => validateMythContent(world.mythContent, world.logicalWorldId));
    if(world.pipeline.primary!==world.mythContent.source.pipelineId || world.geography.preset!==world.mythContent.geographyPreset) fail(where, "myth content Geography/Pipeline identity differs", "E_MYTH_CONTENT");
  }
  if (world.infrastructureContent !== undefined) {
    coded(where, () => validateInfrastructureContent(world.infrastructureContent, world.logicalWorldId));
    const source = world.infrastructureContent.source;
    if (world.geography.preset !== ({W01:'G13',W02:'G24',W03:'G31',W04:'G33',W05:'G31',W06:'G17'}[world.infrastructureContent.world]) || world.pipeline.primary !== source.pipelineId || world.foundationContract?.generationVersion !== 'mme-generation-v2') fail(where, 'T10 exact assigned Geography/Pipeline generation v2 required', 'E_INFRASTRUCTURE_CONTENT');
    if (sha256(readFileSync(path.join(ROOT, source.file))) !== source.fileSha256) fail(where, 'T10 source library changed', 'E_INFRASTRUCTURE_CONTENT');
    if(world.infrastructureContent.world==='W03'){const raw=JSON.parse(readFileSync(path.join(ROOT,source.file),'utf8'));if(world.geography.structuralMode!=='formal'||raw.generationIdentityVersion!=='mme-generation-v2'||JSON.stringify(raw.templates)!==JSON.stringify(YARD_RAW_TEMPLATES))fail(where,'World03 requires the exact actual v2 build data and formal G31','E_INFRASTRUCTURE_CONTENT');validateYardPool(raw.templates);for(const t of raw.templates)validateYardTemplate(t);}
    if(world.infrastructureContent.world==='W04'){const raw=JSON.parse(readFileSync(path.join(ROOT,source.file),'utf8'));if(world.geography.structuralMode!=='formal'||raw.generationIdentityVersion!=='mme-generation-v2'||world.patches.length||world.sourceContracts?.length||JSON.stringify(raw.templates)!==JSON.stringify(SWITCHYARD_TEMPLATES))fail(where,'World04 requires exact actual v2 PL35 domains, formal G33, no Runtime binding','E_INFRASTRUCTURE_CONTENT');validateSwitchyardPool(raw.templates);for(const t of raw.templates)validateSwitchyardTemplate(t);}
    if(world.infrastructureContent.world==='W05'){const raw=JSON.parse(readFileSync(path.join(ROOT,source.file),'utf8'));if(world.geography.structuralMode!=='formal'||raw.generationIdentityVersion!=='mme-generation-v2'||world.patches.length||world.sourceContracts?.length||JSON.stringify(raw.templates)!==JSON.stringify(PIPE_TEMPLATES))fail(where,'World05 requires exact genuine bounded v2 PL25, formal G31, no Runtime binding','E_INFRASTRUCTURE_CONTENT');validatePipePool(raw.templates);for(const t of raw.templates)validatePipeTemplate(t);}
    if(world.infrastructureContent.world==='W06'){const raw=JSON.parse(readFileSync(path.join(ROOT,source.file),'utf8'));if(world.geography.structuralMode!==undefined||raw.generationIdentityVersion!=='mme-generation-v2'||world.patches.length||world.sourceContracts?.length||JSON.stringify(raw.templates)!==JSON.stringify(QUARRY_TEMPLATES))fail(where,'World06 requires exact genuine v2 PL27 features, actual D1 G17, no Runtime binding','E_INFRASTRUCTURE_CONTENT');validateQuarryPool(raw.templates);for(const t of raw.templates)validateQuarryTemplate(t);}
  }
  if (world.urbanContent !== undefined) {
    coded(where, () => validateUrbanContent(world.urbanContent, world.logicalWorldId));
    if(world.pipeline.primary!==(world.urbanContent.world==='W06'?"PL17":world.urbanContent.world==='W05'?"PL19":world.urbanContent.world==='W04'?"PL11":world.urbanContent.world==='W03'?"PL18":world.urbanContent.world==='W02'?"PL27":"PL13") || world.geography.preset!==(world.urbanContent.world==='W05'?"G32":world.urbanContent.world==='W04'?"G13":world.urbanContent.world==='W03'?"G31":world.urbanContent.world==='W02'?"G33":"G34") || (world.urbanContent.world==='W04'?world.geography.structuralMode!==undefined:world.geography.structuralMode!=="formal") || world.foundationContract?.generationVersion!=="mme-generation-v2") fail(where,"T08 requires its own formal Geography/Pipeline and generation v2","E_URBAN_CONTENT");
    if(sha256(readFileSync(path.join(ROOT,world.urbanContent.source.file)))!==world.urbanContent.source.fileSha256) fail(where,"T08 source library changed","E_URBAN_CONTENT");
    if(world.urbanContent.world==='W02'){const source=world.urbanContent.source,raw=JSON.parse(readFileSync(path.join(ROOT,source.file)));if(sha256(readFileSync(path.join(ROOT,'authoring/mme/pipelines/pipeline-library.v1.json')))!==source.librarySha256||JSON.stringify(source.converter)!==JSON.stringify(raw.converter)||source.stamps.some(stamp=>{const parent=raw.stamps.find(s=>s.id===stamp.id);return !parent||Object.keys(stamp).some(k=>JSON.stringify(stamp[k])!==JSON.stringify(parent[k]));}))fail(where,'W02 genuine PL27 stamp features/provenance differ','E_URBAN_CONTENT');}
  }
  if(world.digitalContent !== undefined) {
    requireDigitalFoundation(world.foundationContract);validateDigitalContent(world.digitalContent,world.logicalWorldId);
    const source=world.digitalContent.source;
    if(world.digitalContent.world==='W01'){if(world.geography.preset!=='G14'||world.geography.size!==64||world.geography.noiseABI!=='mme-noise-v2'||world.pipeline.primary!=='PL26'||world.patches.length||world.sourceContracts?.length||sha256(readFileSync(path.join(ROOT,source.file)))!==source.fileSha256)fail(where,'T19 genuine G14/unchanged shared PL26/build-only/generation-v2 required','E_DIGITAL_CONTENT');}
    else if(world.digitalContent.world==='W02'&&(world.geography.preset!=='G33'||world.geography.structuralMode!=='formal'||world.geography.size!==64||world.geography.noiseABI!=='mme-noise-v2'||world.pipeline.primary!=='PL45'||world.patches.length||world.sourceContracts?.length!==1||world.sourceContracts[0].bindingId!==source.bindingId||world.sourceContracts[0].executionContract?.purpose!=='preserve-raw'||!doc.pipelines.some(p=>p.plId==='PL45'&&`${doc.packageId}:${p.resourceId}`===source.resourceRef)))fail(where,'W02 exact formal G33 and runtime Raw PL45 required','E_DIGITAL_CONTENT');
    if(world.digitalContent.world==='W05'&&(world.geography.preset!=='G28'||world.geography.structuralMode!=='formal'||world.geography.size!==64||world.geography.noiseABI!=='mme-noise-v2'||world.pipeline.primary!=='PL44'||world.patches.length||world.sourceContracts?.length!==1||world.sourceContracts[0].bindingId!==source.bindingId||world.sourceContracts[0].executionContract?.purpose!=='preserve-raw'||!doc.pipelines.some(p=>p.plId==='PL44'&&p.contractVersion==='mme-pipeline-library-v2'&&`${doc.packageId}:${p.resourceId}`===source.resourceRef)))fail(where,'W05 requires exact formal G28 and genuine bounded runtime Raw PL44','E_DIGITAL_CONTENT');
    if(world.digitalContent.world==='W04'&&(world.geography.preset!=='G35'||world.geography.structuralMode!=='formal'||world.geography.size!==64||world.geography.noiseABI!=='mme-noise-v2'||world.pipeline.primary!=='PL42'||world.patches.length||world.sourceContracts?.length||sha256(readFileSync(path.join(ROOT,source.file)))!==source.fileSha256))fail(where,'W04 requires native formal G35, genuine sealed PL42 and no Runtime source','E_DIGITAL_CONTENT');
    if(world.digitalContent.world==='W06'&&(world.geography.preset!=='G34'||world.geography.structuralMode!=='formal'||world.geography.size!==64||world.geography.noiseABI!=='mme-noise-v2'||world.pipeline.primary!=='PL43'||world.patches.length||world.sourceContracts?.length||sha256(readFileSync(path.join(ROOT,source.file)))!==source.fileSha256))fail(where,'W06 requires native formal G34, genuine weighted sealed PL43 and no Runtime source','E_DIGITAL_CONTENT');
    if(world.digitalContent.world==='W03'&&(world.geography.preset!=='G19'||world.geography.structuralMode!==undefined||world.geography.size!==64||world.geography.noiseABI!=='mme-noise-v2'||world.pipeline.primary!=='PL18'||world.patches.length||world.sourceContracts?.length!==1||world.sourceContracts[0].bindingId!==source.bindingId||world.sourceContracts[0].executionContract?.purpose!=='preserve-raw'||!doc.pipelines.some(p=>p.plId==='PL18'&&p.contractVersion==='mme-pipeline-library-v2'&&`${doc.packageId}:${p.resourceId}`===source.resourceRef)))fail(where,'W03 exact native G19 and genuine runtime Raw PL18 required','E_DIGITAL_CONTENT');
  }
  if(world.megastructureContent!==undefined){requireMegastructureFoundation(world.foundationContract);validateMegastructureContent(world.megastructureContent,world.logicalWorldId);const c=world.megastructureContent,source=c.source;if(world.geography.preset!==c.geographyPreset||world.geography.size!==(c.world==='W05'?128:64)||world.geography.structuralMode!==(c.world==='W05'?undefined:'formal')||world.pipeline.primary!==source.pipelineId||world.patches.length||sha256(readFileSync(path.join(ROOT,source.file)))!==source.fileSha256)fail(where,'T18 own assigned Geography/Pipeline/source identity required','E_MEGASTRUCTURE_CONTENT');if(['W01','W04','W05','W06'].includes(c.world)&&world.sourceContracts?.length)fail(where,'W01 source is build-time only','E_MEGASTRUCTURE_CONTENT');if(['W02','W03'].includes(c.world)&&(!doc.pipelines.some(p=>p.plId===source.pipelineId&&p.contractVersion==='mme-pipeline-library-v2'&&`${doc.packageId}:${p.resourceId}`===source.resourceRef)||world.sourceContracts?.length!==1||world.sourceContracts[0].bindingId!==source.bindingId||world.sourceContracts[0].executionContract?.purpose!=='preserve-raw'))fail(where,'T18 actual own Runtime Pipeline/v2 preserve-raw binding required','E_MEGASTRUCTURE_CONTENT');}
  if(world.dreamContent !== undefined) {
    requireDreamFoundation(world.foundationContract);validateDreamContent(world.dreamContent,world.logicalWorldId);
    const source=world.dreamContent.source, raw=JSON.parse(readFileSync(path.join(ROOT,source.file)));
    if(world.dreamContent.world==='W06'&&(world.geography.preset!=='G10'||world.geography.size!==128||world.geography.structuralMode!==undefined||world.geography.noiseABI!=='mme-noise-v2'||world.geography.coastMaterialPolicy?.environment!=='inland'||world.pipeline.primary!=='PL27'||world.patches.length||world.sourceContracts?.length||sha256(readFileSync(path.join(ROOT,source.file)))!==source.fileSha256))fail(where,'T20 exact canonical G10/sealed genuine PL27/no Runtime binding required','E_DREAM_CONTENT');
    if(world.dreamContent.world==='W05'&&(world.geography.preset!=='G36'||world.geography.size!==64||world.geography.structuralMode!=='formal'||world.pipeline.primary!=='PL30'||world.patches.length||world.sourceContracts?.length||sha256(readFileSync(path.join(ROOT,source.file)))!==source.fileSha256||JSON.stringify(raw.templates)!==JSON.stringify(source.templates)))fail(where,'T20 exact formal G36/whole faithful PL30 build-time source required','E_DREAM_CONTENT');
    if(world.dreamContent.world==='W01'&&(world.geography.preset!=='G29'||world.geography.size!==64||world.geography.structuralMode!=='formal'||world.pipeline.primary!=='PL29'||world.patches.length||world.sourceContracts?.length||sha256(readFileSync(path.join(ROOT,source.file)))!==source.fileSha256||JSON.stringify(raw.templates)!==JSON.stringify(source.templates)))fail(where,'T20 exact formal G29/whole PL29 source required','E_DREAM_CONTENT');
    if(world.dreamContent.world==='W02'&&(world.geography.preset!=='G34'||world.geography.size!==64||world.geography.structuralMode!=='formal'||world.pipeline.primary!=='PL10'||world.patches.length||world.sourceContracts?.length!==1||world.sourceContracts[0].bindingId!==source.bindingId||world.sourceContracts[0].executionContract?.purpose!=='preserve-raw'||sha256(readFileSync(path.join(ROOT,source.file)))!==source.fileSha256))fail(where,'T20 school requires exact formal G34/runtime PL10','E_DREAM_CONTENT');
    if(world.dreamContent.world==='W03'&&(world.geography.preset!=='G26'||world.geography.size!==64||world.geography.structuralMode!=='formal'||world.pipeline.primary!=='PL45'||world.patches.length||world.sourceContracts?.length!==1||world.sourceContracts[0].bindingId!==source.bindingId||world.sourceContracts[0].executionContract?.purpose!=='preserve-raw'||sha256(readFileSync(path.join(ROOT,source.file)))!==source.fileSha256))fail(where,'T20 galleries requires exact formal G26/runtime PL45','E_DREAM_CONTENT');
    if(world.dreamContent.world==='W04'&&(!doc.pipelines.some(p=>p.plId==='PL13'&&p.resourceId==='pl13-packed-memories'&&source.resourceRef==='mme-g20-w04-source-v1:pl13-packed-memories'&&p.contractVersion===PIPELINE_LIBRARY_SUCCESSOR)||world.geography.preset!=='G35'||world.geography.size!==64||world.geography.structuralMode!=='formal'||world.pipeline.primary!=='PL13'||world.patches.length||world.sourceContracts?.length!==1||world.sourceContracts[0].bindingId!==source.bindingId||world.sourceContracts[0].executionContract?.purpose!=='preserve-raw'||sha256(readFileSync(path.join(ROOT,source.file)))!==source.fileSha256))fail(where,'T20 memory neighborhood requires exact formal G35/runtime PL13','E_DREAM_CONTENT');
  }
  if(world.microscopicContent !== undefined) {
    requireMicroscopicFoundation(world.foundationContract);validateMicroscopicContent(world.microscopicContent,world.logicalWorldId);
    const source=world.microscopicContent.source;
    if(world.microscopicContent.world==='W01'){if(world.geography.preset!=='G34'||world.geography.size!==64||world.geography.structuralMode!=='formal'||world.geography.noiseABI!=='mme-noise-v2'||world.pipeline.primary!=='PL41'||world.patches.length||world.ecology.strategy!=='voronoi-ecology'||sha256(readFileSync(path.join(ROOT,source.file)))!==source.fileSha256||!doc.pipelines.some(p=>p.plId==='PL41'&&p.contractVersion==='mme-pipeline-library-v2'&&`${doc.packageId}:${p.resourceId}`===source.resourceRef)||world.sourceContracts?.length!==1||world.sourceContracts[0].bindingId!==source.bindingId||world.sourceContracts[0].executionContract?.purpose!=='preserve-raw')fail(where,'T22 actual formal G34/PL41 Raw/generation v2 required','E_MICROSCOPIC_CONTENT');}
    else if(world.microscopicContent.world==='W06'){if(!doc.activeGates.includes('G22B')||world.geography.preset!=='G29'||world.geography.size!==64||world.geography.structuralMode!=='formal'||world.geography.noiseABI!=='mme-noise-v2'||world.pipeline.primary!=='PL11'||world.patches.length||world.sourceContracts?.length||world.ecology.strategy!=='settlement-gradient'||sha256(readFileSync(path.join(ROOT,source.file)))!==source.fileSha256)fail(where,'T22 World06 exact formal G29/genuine sealed PL11/G22B required','E_MICROSCOPIC_CONTENT');}
    else if(world.microscopicContent.world==='W05'){if(!doc.activeGates.includes('G22B')||world.geography.preset!=='G28'||world.geography.size!==64||world.geography.structuralMode!=='formal'||world.geography.noiseABI!=='mme-noise-v2'||world.pipeline.primary!=='PL25'||world.patches.length||world.sourceContracts?.length||world.ecology.strategy!=='coast-gradient'||sha256(readFileSync(path.join(ROOT,source.file)))!==source.fileSha256)fail(where,'T22 World05 exact formal G28/genuine sealed PL25 geometry-v2/G22B required','E_MICROSCOPIC_CONTENT');}
    else if(world.microscopicContent.world==='W04'){if(!doc.activeGates.includes('G22B')||world.geography.preset!=='G34'||world.geography.size!==64||world.geography.structuralMode!=='formal'||world.geography.noiseABI!=='mme-noise-v2'||world.pipeline.primary!=='PL43'||world.patches.length||world.sourceContracts?.length||world.ecology.strategy!=='voronoi-ecology'||sha256(readFileSync(path.join(ROOT,source.file)))!==source.fileSha256)fail(where,'T22 World04 exact formal G34/genuine sealed build-time PL43/G22B required','E_MICROSCOPIC_CONTENT');}
    else if(world.microscopicContent.world==='W03'){if(world.geography.preset!=='G26'||world.geography.size!==64||world.geography.structuralMode!=='formal'||world.geography.noiseABI!=='mme-noise-v2'||world.pipeline.primary!=='PL28'||world.patches.length||world.sourceContracts?.length||world.ecology.strategy!=='linear-succession'||sha256(readFileSync(path.join(ROOT,source.file)))!==source.fileSha256)fail(where,'T22 World03 exact formal G26/genuine sealed build-time PL28 required','E_MICROSCOPIC_CONTENT');}
    else if(world.geography.preset!=='G25'||world.geography.size!==64||world.geography.structuralMode!=='formal'||world.geography.noiseABI!=='mme-noise-v2'||world.pipeline.primary!=='PL20'||world.patches.length||world.sourceContracts?.length||world.ecology.strategy!=='settlement-gradient'||sha256(readFileSync(path.join(ROOT,source.file)))!==source.fileSha256)fail(where,'T22 World02 exact formal G25/genuine sealed build-time PL20 required','E_MICROSCOPIC_CONTENT');
  }
  if(world.abstractContent !== undefined){
    requireAbstractFoundation(world.foundationContract);validateAbstractContent(world.abstractContent,world.logicalWorldId);
    const source=world.abstractContent.source;
    if(world.geography.size!==64||world.geography.structuralMode!=='formal'||world.patches.length||sha256(readFileSync(path.join(ROOT,source.file)))!==source.fileSha256)fail(where,'T23 exact formal64/actual source required','E_ABSTRACT_CONTENT');
    if(world.abstractContent.world==='W03'&&(world.geography.preset!=='G36'||world.pipeline.primary!=='PL32'||world.sourceContracts?.length))fail(where,'T23 W03 original G36/baked PL32 required','E_ABSTRACT_CONTENT');
    if(world.abstractContent.world==='W01'&&(world.geography.preset!=='G34'||world.pipeline.primary!=='PL42'||world.sourceContracts?.length))fail(where,'T23 W01 original G34/baked PL42 required','E_ABSTRACT_CONTENT');
    if(world.abstractContent.world==='W02'&&(world.geography.preset!=='G33'||world.pipeline.primary!=='PL48'||!doc.pipelines.some(p=>p.plId==='PL48'&&`${doc.packageId}:${p.resourceId}`===source.resourceRef)||world.sourceContracts?.length!==1||world.sourceContracts[0].bindingId!==source.bindingId||world.sourceContracts[0].executionContract?.purpose!=='preserve-raw'))fail(where,'T23 W02 actual G33/Runtime Raw PL48 required','E_ABSTRACT_CONTENT');
    if(world.abstractContent.world==='W04'&&(world.geography.preset!=='G31'||world.pipeline.primary!=='PL16'||!doc.pipelines.some(p=>p.plId==='PL16'&&`${doc.packageId}:${p.resourceId}`===source.resourceRef)||world.sourceContracts?.length!==1||world.sourceContracts[0].bindingId!==source.bindingId||world.sourceContracts[0].executionContract?.purpose!=='preserve-raw'))fail(where,'T23 W04 actual G31/Runtime Raw PL16 required','E_ABSTRACT_CONTENT');
    if(world.abstractContent.world==='W05'&&(world.geography.preset!=='G30'||world.pipeline.primary!=='PL44'||!doc.pipelines.some(p=>p.plId==='PL44'&&`${doc.packageId}:${p.resourceId}`===source.resourceRef)||world.sourceContracts?.length!==1||world.sourceContracts[0].bindingId!==source.bindingId||world.sourceContracts[0].executionContract?.purpose!=='preserve-raw'))fail(where,'T23 W05 actual G30/Runtime Raw PL44 required','E_ABSTRACT_CONTENT');
    if(world.abstractContent.world==='W06'&&(world.geography.preset!=='G29'||world.pipeline.primary!=='PL46'||!doc.pipelines.some(p=>p.plId==='PL46'&&`${doc.packageId}:${p.resourceId}`===source.resourceRef)||world.sourceContracts?.length!==1||world.sourceContracts[0].bindingId!==source.bindingId||world.sourceContracts[0].executionContract?.purpose!=='preserve-raw'))fail(where,'T23 W06 actual G29/Runtime Raw PL46 required','E_ABSTRACT_CONTENT');
  }
  if(world.planetContent !== undefined) {
    requirePlanetFoundation(world.foundationContract);validatePlanetContent(world.planetContent,world.logicalWorldId);
    const source=world.planetContent.source,raw=JSON.parse(readFileSync(path.join(ROOT,source.file)));
    if(world.planetContent.world==='W01'){if(world.geography.preset!=='G11'||world.geography.size!==128||world.geography.noiseABI!=='mme-noise-v2'||world.pipeline.primary!=='PL31'||world.patches.length||world.sourceContracts?.length||sha256(readFileSync(path.join(ROOT,source.file)))!==source.fileSha256||JSON.stringify(raw.templates.map(compactTrenchTemplate))!==JSON.stringify(source.templates))fail(where,'T17 exact G11/whole PL31 source/generation v2 required','E_PLANET_CONTENT');}
    else if(world.planetContent.world==='W02'){if(world.geography.preset!=='G09'||world.geography.size!==128||world.geography.noiseABI!=='mme-noise-v2'||world.pipeline.primary!=='PL40'||world.patches.length||world.sourceContracts?.length||sha256(readFileSync(path.join(ROOT,source.file)))!==source.fileSha256)fail(where,'T17 exact G09/real baked PL40/generation v2 required','E_PLANET_CONTENT');}
    else if(world.planetContent.world==='W03'){if(world.geography.preset!=='G10'||world.geography.size!==128||world.geography.noiseABI!=='mme-noise-v2'||world.pipeline.primary!=='PL37'||world.patches.length||world.sourceContracts?.length||sha256(readFileSync(path.join(ROOT,source.file)))!==source.fileSha256)fail(where,'T17 exact G10/genuine categorical PL37/generation v2 required','E_PLANET_CONTENT');}
    else if(world.planetContent.world==='W04'){if(world.geography.preset!=='G20'||world.geography.size!==64||world.geography.noiseABI!=='mme-noise-v2'||world.pipeline.primary!=='PL39'||world.patches.length||world.sourceContracts?.length||sha256(readFileSync(path.join(ROOT,source.file)))!==source.fileSha256)fail(where,'T17 exact G20/genuine complete PL39/generation v2 required','E_PLANET_CONTENT');}
    else if(world.planetContent.world==='W05'){if(world.geography.preset!=='G12'||world.geography.size!==128||world.geography.noiseABI!=='mme-noise-v2'||world.pipeline.primary!=='PL09'||world.patches.length||world.sourceContracts?.length||sha256(readFileSync(path.join(ROOT,source.file)))!==source.fileSha256)fail(where,'T17 exact G12/genuine complete PL09/generation v2 required','E_PLANET_CONTENT');}
    else if(world.planetContent.world==='W06'){if(world.geography.preset!=='G01'||world.geography.size!==128||world.geography.noiseABI!=='mme-noise-v2'||world.pipeline.primary!=='PL42'||world.patches.length||world.sourceContracts?.length||sha256(readFileSync(path.join(ROOT,source.file)))!==source.fileSha256)fail(where,'T17 exact G01/genuine categorical PL42/generation v2 required','E_PLANET_CONTENT');}
  }
  if(world.decayContent !== undefined){
    requireDecayFoundation(world.foundationContract);validateDecayContent(world.decayContent,world.logicalWorldId);
    const source=world.decayContent.source,raw=JSON.parse(readFileSync(path.join(ROOT,source.file)));
    if(world.decayContent.world==='W05'){
      if(world.geography.preset!=='G28'||world.geography.structuralMode!=='formal'||world.geography.noiseABI!=='mme-noise-v2'||world.pipeline.primary!=='PL26'||world.patches.length||world.sourceContracts?.length||sha256(readFileSync(path.join(ROOT,source.file)))!==source.fileSha256||JSON.stringify(raw.templates)!==JSON.stringify(HIGHWAY_RAW_TEMPLATES))fail(where,'W05 exact formal G28 and genuine build PL26 required','E_DECAY_CONTENT');validateHighwayPool(raw.templates);for(const t of raw.templates)validateHighwayTemplate(t);
    }else if(['W03','W04','W06'].includes(world.decayContent.world)){
      if(world.geography.preset!==(world.decayContent.world==='W03'?'G24':world.decayContent.world==='W06'?'G34':'G32')||world.geography.structuralMode!==(world.decayContent.world==='W03'?undefined:'formal')||world.geography.noiseABI!=='mme-noise-v2'||world.pipeline.primary!==source.pipelineId||world.patches.length||sha256(readFileSync(path.join(ROOT,source.file)))!==source.fileSha256||!doc.pipelines.some(p=>p.plId===source.pipelineId&&p.contractVersion==='mme-pipeline-library-v2'&&`${doc.packageId}:${p.resourceId}`===source.resourceRef)||world.sourceContracts?.length!==1||world.sourceContracts[0].bindingId!==source.bindingId||world.sourceContracts[0].executionContract?.purpose!=='preserve-raw')fail(where,'W03 requires genuine G24/noise-v2 and runtime PL10 v2 preserve-raw binding','E_DECAY_CONTENT');
    }else if(world.geography.preset!==({W01:'G33',W02:'G21'}[world.decayContent.world])||world.geography.structuralMode!==({W01:'formal',W02:undefined}[world.decayContent.world])||world.geography.noiseABI!=='mme-noise-v2'||world.pipeline.primary!==source.pipelineId||world.patches.length||world.sourceContracts?.length||sha256(readFileSync(path.join(ROOT,source.file)))!==source.fileSha256||JSON.stringify(raw.stamps)!==JSON.stringify(source.stamps))fail(where,'T16 genuine complete build-time source/formal assigned geography/noise-v2 differs','E_DECAY_CONTENT');
  }
  if (world.facilityContent !== undefined) {
    coded(where, () => validateFacilityContent(world.facilityContent, world.logicalWorldId));
    const source=world.facilityContent.source;
    if (world.geography.preset!==(world.facilityContent.world==='W01'?'G29':world.facilityContent.world==='W02'?'G31':world.facilityContent.world==='W04'?'G26':world.facilityContent.world==='W05'?'G34':world.facilityContent.world==='W06'?'G33':'G28') || world.geography.structuralMode!=='formal' || world.pipeline.primary!==source.pipelineId || world.foundationContract?.generationVersion!=='mme-generation-v2'
      || sha256(readFileSync(path.join(ROOT,source.file)))!==source.fileSha256) fail(where,'T09 source/formal Geography identity differs','E_FACILITY_CONTENT');
    if(world.facilityContent.world==='W05'&&JSON.stringify(JSON.parse(readFileSync(path.join(ROOT,source.file),'utf8')).templates.map(({raw,trace,budget,...t})=>t))!==JSON.stringify(source.templates))fail(where,'T09 whole PL33 source candidates differ','E_FACILITY_CONTENT');
    if(world.facilityContent.world==='W03'&&JSON.stringify(JSON.parse(readFileSync(path.join(ROOT,source.file),'utf8')).templates)!==JSON.stringify(source.templates))fail(where,'T09 whole hotel templates differ','E_FACILITY_CONTENT');
    if(world.facilityContent.world==='W02'&&JSON.stringify(JSON.parse(readFileSync(path.join(ROOT,source.file),'utf8')).templates.map(compactWardTemplate))!==JSON.stringify(source.templates))fail(where,'T09 genuine whole ward templates differ','E_FACILITY_CONTENT');
  }
  if (world.japaneseContent !== undefined) {
    coded(where, () => validateJapaneseContent(world.japaneseContent, world.logicalWorldId));
    const source = world.japaneseContent.source;
    if (source.projectionRevision === 'pl11-market-backyards-v2' && world.foundationContract?.generationVersion !== 'mme-generation-v2') fail(where, 'successor market projection requires an explicit mme-generation-v2 contract', 'E_JAPANESE_CONTENT');
    if (sha256(readFileSync(path.join(ROOT, source.file))) !== source.fileSha256) fail(where, "T05 source library changed", "E_JAPANESE_CONTENT");
  }
  if (world.worldTreeContent !== undefined) {
    coded(where, () => validateWorldTreeContent(world.worldTreeContent, world.logicalWorldId));
    if (world.worldTreeContent.world === 'W04') {
      const source=world.worldTreeContent.source, bytes=readFileSync(path.join(ROOT,source.file)), raw=JSON.parse(bytes);
      if(sha256(bytes)!==source.fileSha256 || sha256(readFileSync(path.join(ROOT,'authoring/mme/pipelines/pipeline-library.v1.json')))!==source.librarySha256 || world.geography.preset!=='G26' || world.pipeline.primary!=='PL28' || JSON.stringify(source.converter)!==JSON.stringify(raw.converter) || source.stamps.some(stamp=>{const p=raw.stamps.find(x=>x.id===stamp.id);return !p||Object.keys(stamp).some(k=>JSON.stringify(p[k])!==JSON.stringify(stamp[k]));})) fail(where,'W04 genuine PL28 stamp/converter/source identity differs','E_WORLD_TREE_CONTENT');
    }
    if (world.worldTreeContent.world === 'W06') {
      const source=world.worldTreeContent.source;
      if(sha256(readFileSync(path.join(ROOT,source.file)))!==source.fileSha256 || world.geography.preset!=='G26' || world.pipeline.primary!=='PL47' || !doc.pipelines.some(p=>p.plId==='PL47'&&`${doc.packageId}:${p.resourceId}`===source.resourceRef)) fail(where,'W06 PL47 library/source identity differs','E_WORLD_TREE_CONTENT');
    }
    if (world.worldTreeContent.world === 'W05') {
      const source=world.worldTreeContent.source;
      if(sha256(readFileSync(path.join(ROOT,source.file)))!==source.fileSha256 || world.geography.preset!=='G27' || world.pipeline.primary!=='PL14' || !doc.pipelines.some(p=>p.plId==='PL14'&&`${doc.packageId}:${p.resourceId}`===source.resourceRef)) fail(where,'W05 PL14 library/source identity differs','E_WORLD_TREE_CONTENT');
    }
    if (world.worldTreeContent.world === 'W03') {
      const source=world.worldTreeContent.source;
      if(sha256(readFileSync(path.join(ROOT,source.file)))!==source.fileSha256 || world.geography.preset!=='G29' || world.pipeline.primary!=='PL13' || !doc.pipelines.some(p=>p.plId==='PL13'&&`${doc.packageId}:${p.resourceId}`===source.resourceRef)) fail(where,'W03 PL13 library/source identity differs','E_WORLD_TREE_CONTENT');
    }
    if (world.worldTreeContent.world === 'W02') {
      const source=world.worldTreeContent.source;
      if(sha256(readFileSync(path.join(ROOT,source.file)))!==source.fileSha256 || world.geography.preset!=='G24' || world.pipeline.primary!=='PL07' || !doc.pipelines.some(p=>p.plId==='PL07'&&`${doc.packageId}:${p.resourceId}`===source.resourceRef)) fail(where,'W02 PL07 library/source identity differs','E_WORLD_TREE_CONTENT');
    }
    if (world.worldTreeContent.world === 'W01') {
      const source = world.worldTreeContent.source;
      const bytes = readFileSync(path.join(ROOT, source.file));
      const raw = JSON.parse(bytes);
      if (sha256(bytes) !== source.fileSha256 || source.stamps.some(stamp => {
        const parent = raw.stamps.find(row => row.id === stamp.id);
        return !parent || parent.outputHash !== stamp.outputHash || JSON.stringify(parent.data) !== JSON.stringify(stamp.rows);
      })) fail(where, 'PL20 source bytes or embedded raster differ from the genuine build-time parent', 'E_WORLD_TREE_CONTENT');
    }
  }
  if (world.oceanContent !== undefined) {
    coded(where, () => validateOceanContent(world.oceanContent, world.logicalWorldId));
    const source=world.oceanContent.source,bytes=readFileSync(path.join(ROOT,source.file)),raw=JSON.parse(bytes);
    if(world.oceanContent.world==='W06'&&(world.geography.structuralMode!=='formal'||world.geography.size!==64||world.foundationContract?.generationVersion!=='mme-generation-v2'||world.ecology.strategy!=='patch-mosaic'))fail(where,'W06 requires genuine full64 formal G33 and original patch-mosaic','E_OCEAN_CONTENT');
    if (world.geography.preset!==world.oceanContent.geographyPreset || world.pipeline.primary!==source.pipelineId || sha256(bytes)!==source.fileSha256
      || (world.oceanContent.world==='W01' ? source.stamps.some(stamp=>{const parent=raw.stamps.find(row=>row.id===stamp.id);return !parent||parent.outputHash!==stamp.outputHash||JSON.stringify(parent.data)!==JSON.stringify(stamp.rows);})
      : world.oceanContent.world==='W05' ? JSON.stringify(raw.templates.map(compactTrenchTemplate))!==JSON.stringify(source.templates)
      : !doc.pipelines.some(p=>p.plId===source.pipelineId&&`${doc.packageId}:${p.resourceId}`===source.resourceRef)))
      fail(where,'T11 genuine source bytes/resources or Geography identity differs','E_OCEAN_CONTENT');
  }
  if (world.regionalContent !== undefined) {
    coded(where, () => validateRegionalContent(world.regionalContent, world.logicalWorldId));
    const source = world.regionalContent.source;
    if(world.regionalContent.world === 'W06') {
      const bytes=readFileSync(path.join(ROOT,source.file)),saved=JSON.parse(bytes);
      if(sha256(bytes)!==source.fileSha256 || JSON.stringify(saved.templates.map(compactEarthenTemplate))!==JSON.stringify(source.templates) || world.geography.preset!=='G21' || world.geography.size!==64 || world.pipeline.primary!=='PL27' || world.foundationContract?.generationVersion!=='mme-generation-v2') fail(where,'W06 genuine BUILD-TIME PL27/G21 assets differ','E_REGIONAL_CONTENT');
    } else {
      if (sha256(readFileSync(path.join(ROOT, source.file))) !== source.fileSha256 || world.geography.preset !== ({W01:'G14',W02:'G21',W03:'G17',W04:'G08',W05:'G06'}[world.regionalContent.world]) || world.pipeline.primary !== source.pipelineId || !doc.pipelines.some(p => p.plId === source.pipelineId && `${doc.packageId}:${p.resourceId}` === source.resourceRef)) fail(where, 'Regional source identity differs', 'E_REGIONAL_CONTENT');
    }
  }
  if (world.fairyTaleContent !== undefined) {
    coded(where, () => validateFairyTaleContent(world.fairyTaleContent, world.logicalWorldId));
    const source = world.fairyTaleContent.source;
    if (source.projectionRevision === 'pl31-whole-glass-gardens-v2' && world.foundationContract?.generationVersion !== 'mme-generation-v2') fail(where, 'successor glass projection requires an explicit mme-generation-v2 contract', 'E_FAIRY_TALE_CONTENT');
    if (world.fairyTaleContent.world === 'W06') {
      coded(where, () => validateClockScene(doc.categoryVisuals?.visualScenes?.find(scene => scene.id === world.visualSceneId)));
      const bytes = readFileSync(path.join(ROOT, source.file)), saved = JSON.parse(bytes);
      if (sha256(bytes) !== source.fileSha256 || JSON.stringify(saved.templates.map(compactClockTemplate)) !== JSON.stringify(source.templates) || world.geography.preset !== 'G31' || world.geography.size !== 64 || world.pipeline.primary !== 'PL25' || world.ecology.strategy !== 'watershed-mosaic' || world.ecology.fields.join(',') !== 'elevation') fail(where, 'W06 original build-time PL25 templates/G31 identity differ', 'E_FAIRY_TALE_CONTENT');
    } else if (world.fairyTaleContent.world === 'W02') {
      const bytes = readFileSync(path.join(ROOT, source.file)), saved = JSON.parse(bytes);
      if (sha256(bytes) !== source.fileSha256 || JSON.stringify(saved.templates.map(compactGlassTemplate)) !== JSON.stringify(source.templates)
        || world.geography.preset !== 'G29' || world.pipeline.primary !== 'PL31') fail(where, 'W02 genuine whole PL31 templates/Geography differ', 'E_FAIRY_TALE_CONTENT');
    } else if (world.fairyTaleContent.world === 'W05') {
      coded(where, () => validateOrchardScene(doc.categoryVisuals?.visualScenes?.find(scene => scene.id === world.visualSceneId)));
      if (sha256(readFileSync(path.join(ROOT, source.file))) !== source.fileSha256 || world.geography.preset !== 'G10' || world.pipeline.primary !== 'PL11' || !doc.pipelines.some(row => row.plId === 'PL11' && `${doc.packageId}:${row.resourceId}` === source.resourceRef)) fail(where, 'W05 genuine PL11 source/Geography identity differs', 'E_FAIRY_TALE_CONTENT');
    } else if (world.fairyTaleContent.world === 'W04') {
      if (sha256(readFileSync(path.join(ROOT, source.file))) !== source.fileSha256 || world.geography.preset !== 'G04' || world.pipeline.primary !== 'PL17' || !doc.pipelines.some(row => row.plId === 'PL17' && `${doc.packageId}:${row.resourceId}` === source.resourceRef)) fail(where, 'W04 genuine PL17 source/Geography identity differs', 'E_FAIRY_TALE_CONTENT');
    } else if (world.fairyTaleContent.world === 'W03') {
      if (sha256(readFileSync(path.join(ROOT, source.file))) !== source.fileSha256 || world.geography.preset !== 'G14' || world.pipeline.primary !== 'PL18'
        || [source.resourceRef, ...source.companionResourceRefs].some(ref => !doc.pipelines.some(row => row.plId === 'PL18' && `${doc.packageId}:${row.resourceId}` === ref))) fail(where, 'W03 genuine PL18 source/Geography identity differs', 'E_FAIRY_TALE_CONTENT');
    } else if (sha256(readFileSync(path.join(ROOT, source.file))) !== source.fileSha256 || world.geography.preset !== 'G01' || world.pipeline.primary !== 'PL46'
      || !doc.pipelines.some(row => row.plId === 'PL46' && `${doc.packageId}:${row.resourceId}` === source.resourceRef)) fail(where, 'W01 genuine PL46 source/Geography identity differs', 'E_FAIRY_TALE_CONTENT');
  }
  if (world.natureContent !== undefined) coded(where, () => validateNatureContent(world.natureContent, world.logicalWorldId));
  coded(where, () => validateGoalFields(world));
  if (world.linearNetworks !== undefined) coded(`${where}.linearNetworks`, () => validateLinearNetworks(world.linearNetworks));
  if (world.structuralContract !== undefined) {
    const builtArtifacts = new Set((doc.stampBuilds || []).map(row => row?.artifactId));
    coded(`${where}.structuralContract`, () => validateStructuralContract(world.structuralContract, { patches: world.patches, packageId: doc.packageId, builtArtifacts }));
    coded(`${where}.linearNetworks`, () => validateCSCNetworkTerminals(world.structuralContract, world.linearNetworks));
  }
  if (world.fungalProducer !== undefined) coded(`${where}.fungalProducer`, () => validateFungalProducer(world, { packageId: doc.packageId }));
  if (world.fungalContract !== undefined && world.fungalProducer === undefined) fail(`${where}.fungalContract`, "fungalContract requires fungalProducer", "E_REQUIRED_CAPABILITY");
  if (world.compositeConsumerPlacement !== undefined) coded(`${where}.compositeConsumerPlacement`, () => validateConsumerPlacement(world.compositeConsumerPlacement, {
    compositeRecipes: world.compositeRecipes, landmarkPolicy: world.landmarkPolicyV2, spatialIntent: world.spatialIntent, localSources: bindings,
    formalBiomes: (world.ecology?.archetypes ?? []).map(row => `${doc.packageId}:${row.biome}`) }));
  if (world.runLifecycle !== undefined) coded(`${where}.runLifecycle`, () => validateRunLifecycle(world.runLifecycle, { floorCount: world.depth?.floors?.length }), "E_TERMINAL_PROFILE");
  if (world.floorStages !== undefined) coded(`${where}.floorStages`, () => lowerFloorStages(world, {
    worldGeographyRef: `${doc.packageId}:${world.slug}-world`, audioSceneRef: null,
    depthProfile: { floorProgression: (world.depth?.floors || []).map(floor => ({ routeMilestoneId: floor.milestone })) } }), "E_STAGE_OVERRIDE");
  coded(`${where}.patches`, () => validateMMELocalEditContracts(bindings), "E_EDIT_MASK");
}

export function validateCategoryContent(doc, { geographyById = null, pipelineById = null } = {}) {
  const isV2 = doc?.schemaVersion === CONTENT_SCHEMA_V2;
  const codes = isV2 ? V2_CODES : null;
  const worldKeys = isV2 ? WORLD_KEYS_V2 : WORLD_KEYS;
  const patchKeys = isV2 ? PATCH_KEYS_V2 : PATCH_KEYS;
  closed(doc, ["schemaVersion", "categoryId", "categoryNameJa", "packageId", "version", "activeGates", "stamps", ...(isV2 ? ["stampBuilds"] : []), "colonySources", "categoryVisuals", "visualBundleCategory", "audioSceneId", "atmosphereProfileId", "biomes", "landmarkArchetypes", "pipelines", "worlds", "notes"], "$content",
    ["schemaVersion", "categoryId", "packageId", "version", "biomes", "landmarkArchetypes", "pipelines", "worlds"], codes);
  if (doc.schemaVersion !== CONTENT_SCHEMA && !isV2) {
    fail("$content.schemaVersion", `expected ${CONTENT_SCHEMA} or ${CONTENT_SCHEMA_V2}`, "E_SCHEMA_VERSION");
  }
  for (const key of ["biomes", "landmarkArchetypes", "pipelines", "worlds"]) {
    if (!Array.isArray(doc[key])) fail(`$content.${key}`, "array required", isV2 ? "E_FIELD_TYPE" : null);
  }
  if (!/^T(0[1-9]|1[0-9]|2[0-4])$/.test(doc.categoryId)) fail("$content.categoryId", "T01..T24");
  if (doc.activeGates !== undefined && (!Array.isArray(doc.activeGates) || !doc.activeGates.length || doc.activeGates.some(gate => !new RegExp(`^G${doc.categoryId.slice(1)}[AB]$`).test(gate)))) fail("$content.activeGates", "non-empty list of this category's Gates (e.g. G01A)");
  if (doc.packageId !== packageIdFor(doc.categoryId)) fail("$content.packageId", `expected ${packageIdFor(doc.categoryId)}`);
  const prefix = `${doc.categoryId.toLowerCase()}-`;
  for (const entry of doc.colonySources || []) {
    closed(entry, ["id", "artifactId", "worldId", "patchId"], "$content.colonySources", ["id", "artifactId", "worldId", "patchId"]);
    if (doc.categoryId !== "T01" || !RESOURCE_ID.test(entry.id)) fail("$content.colonySources", "T01 owned generator ID required");
  }
  if (doc.categoryVisuals) closed(doc.categoryVisuals, ["visualScenes", "decorationSets", "surfaceTreatmentSets", "particleEmitters"], "$content.categoryVisuals");
  const biomeIds = new Set();
  for (const [index, biome] of doc.biomes.entries()) {
    const where = `$content.biomes[${index}]`;
    closed(biome, ["id", "name", "description", "tags", "generator", "visualScene", "materialToken"], where, ["id", "name", "description", "generator", "visualScene"]);
    if (!RESOURCE_ID.test(biome.id) || !biome.id.startsWith(prefix)) fail(`${where}.id`, `must start with ${prefix}`);
    if (biomeIds.has(biome.id)) fail(`${where}.id`, "duplicate");
    biomeIds.add(biome.id);
    if (!QUALIFIED.test(biome.generator)) fail(`${where}.generator`, "qualified reference required");
    if (!QUALIFIED.test(biome.visualScene)) fail(`${where}.visualScene`, "qualified reference required");
  }
  if (doc.biomes.length > (doc.categoryId === 'T02' ? 13 : doc.categoryId === 'T04' ? 10 : doc.categoryId === 'T12' ? 11 : doc.categoryId === 'T15' ? 18 : doc.categoryId === 'T20' ? (doc.worlds.some(w=>w.logicalWorldId==='mme-20-06'&&w.dreamContent?.world==='W06')?19:doc.worlds.some(w=>w.logicalWorldId==='mme-20-05'&&w.dreamContent?.world==='W05')?16:doc.worlds.some(w=>w.logicalWorldId==='mme-20-04'&&w.dreamContent?.world==='W04')?13:10) : doc.categoryId === 'T22' ? (doc.activeGates.includes('G22B')&&Array.isArray(doc.worlds)&&doc.worlds.some(w=>w.logicalWorldId==='mme-22-06'&&w.microscopicContent?.world==='W06')?19:doc.activeGates.includes('G22B')&&Array.isArray(doc.worlds)&&doc.worlds.some(w=>w.logicalWorldId==='mme-22-05'&&w.microscopicContent?.world==='W05')?16:doc.activeGates.includes('G22B')&&Array.isArray(doc.worlds)&&doc.worlds.some(w=>w.logicalWorldId==='mme-22-04'&&w.microscopicContent?.world==='W04')?13:10) : doc.categoryId === 'T24' ? 13 : 8)) fail("$content.biomes", "the category exceeds its Biome definition limit (T02:13; T04 candidate:10; T12 candidate:11; T15 candidate:18; T20 A candidate:10 / implemented W04 candidate:13 / implemented W05 candidate:16 / implemented W06 candidate:19; T22 A:10/B4:13/B5:16/B6:19; T24 candidate:13; other categories:8)");
  const supplementalHarvest = doc.categoryId === 'T06' && doc.landmarkArchetypes.length === 4
    && new Set(doc.landmarkArchetypes.map(e => e.id)).size === 4
    && ['shared-water-court','loading-apron','sheltered-garden','shared-harvest-floor'].every(id => doc.landmarkArchetypes.some(e => e.id === id))
    && doc.worlds.some(w => w.logicalWorldId === 'mme-06-03' && w.regionalContent?.world === 'W03' && w.regionalContent.destinationLandmarkId === 'shared-harvest-floor');
  const landmarkClasses = new Set();
  for (const [index, entry] of doc.landmarkArchetypes.entries()) {
    closed(entry, ["id", "class", "nameJa", "intent"], `$content.landmarkArchetypes[${index}]`, ["id", "class", "intent"]);
    if (!["primary", "secondary", "minor"].includes(entry.class) || (landmarkClasses.has(entry.class) && !(supplementalHarvest && entry.id === 'shared-harvest-floor' && entry.class === 'primary'))) fail(`$content.landmarkArchetypes[${index}].class`, "one archetype per class");
    landmarkClasses.add(entry.class);
  }
  if (doc.landmarkArchetypes.length !== 3 && !(supplementalHarvest && doc.landmarkArchetypes.some(e => e.id === 'shared-harvest-floor' && e.class === 'primary'))) fail("$content.landmarkArchetypes", "exactly three landmark archetypes per category");
  const pipelineIds = new Set();
  for (const [index, row] of doc.pipelines.entries()) {
    const where = `$content.pipelines[${index}]`;
    closed(row, ["plId", "resourceId", "gate", "reason", "budget", "outputs", "contractVersion"], where, ["plId", "resourceId", "gate"]);
    if (row.contractVersion !== undefined && row.contractVersion !== PIPELINE_LIBRARY_SUCCESSOR) fail(`${where}.contractVersion`, 'unsupported Pipeline Library successor');
    if (!/^PL(0[1-9]|[1-3][0-9]|4[0-8])$/.test(row.plId)) fail(`${where}.plId`, "PL01..PL48");
    if (!RESOURCE_ID.test(row.resourceId) || pipelineIds.has(row.resourceId)) fail(`${where}.resourceId`, "unique resource id");
    pipelineIds.add(row.resourceId);
    if (pipelineById && !pipelineById.has(row.plId)) fail(`${where}.plId`, "unknown library Pipeline");
  }
  const worldIds = new Set();
  const slugs = new Set();
  for (const [index, world] of doc.worlds.entries()) {
    const where = `$content.worlds[${index}]`;
    closed(world, worldKeys, where, ["logicalWorldId", "slug", "gate", "name", "geography", "ecology", "anchors", "window", "selectionSeed", "patches", "landmarks", "exploration", "depth", "visualSceneId", "costTier", "novelty"], codes);
    for (const key of ["patches", "landmarks"]) {
      if (!Array.isArray(world[key])) fail(`${where}.${key}`, "array required", isV2 ? "E_FIELD_TYPE" : null);
    }
    if (isV2) validateV2Capabilities(world, where, doc);
    if (!new RegExp(`^mme-${doc.categoryId.slice(1)}-0[1-6]$`).test(world.logicalWorldId) || worldIds.has(world.logicalWorldId)) fail(`${where}.logicalWorldId`, "category World id");
    worldIds.add(world.logicalWorldId);
    if (!SLUG.test(world.slug) || slugs.has(world.slug)) fail(`${where}.slug`, "unique slug");
    slugs.add(world.slug);
    const number = Number(world.logicalWorldId.slice(-2));
    if (world.gate !== `G${doc.categoryId.slice(1)}${number <= 3 ? "A" : "B"}`) fail(`${where}.gate`, "ownership Gate mismatch");
    closed(world.name, ["ja", "en"], `${where}.name`, ["ja", "en"]);
    closed(world.geography, GEOGRAPHY_KEYS, `${where}.geography`, ["preset", "size"]);
    normalizeNoiseABI(world.geography.noiseABI);
    normalizeCoastMaterialPolicy(world.geography.coastMaterialPolicy);
    if (world.geography.k2) {
      if (!Array.isArray(world.geography.k2) || world.geography.k2.length > 1) fail(`${where}.geography.k2`, "at most one bounded secondary network");
      for (const network of world.geography.k2) {
        closed(network, ["id", "kind", "primaryFeature", "constraints"], `${where}.geography.k2`, ["id", "kind", "constraints"]);
        if (!RESOURCE_ID.test(network.id) || !SECONDARY_FEATURE_KINDS.includes(network.kind)) fail(`${where}.geography.k2`, "existing host secondary kind and stable ID required");
      }
    }
    if (geographyById && !geographyById.has(world.geography.preset)) fail(`${where}.geography.preset`, "unknown preset");
    if (geographyById) categoryGeographyStructure(world, geographyById);
    closed(world.ecology, ECOLOGY_KEYS, `${where}.ecology`, ["strategy", "fields", "archetypes"]);
    if (!BIOME_ARCHITECTURE_STRATEGIES.includes(world.ecology.strategy)) fail(`${where}.ecology.strategy`, "host Biome Architecture strategy required");
    if (!Array.isArray(world.ecology.archetypes) || world.ecology.archetypes.length < 2 || world.ecology.archetypes.length > 8) fail(`${where}.ecology.archetypes`, "2..8 archetypes");
    const archetypeIds = new Set();
    for (const [k, archetype] of world.ecology.archetypes.entries()) {
      closed(archetype, ARCHETYPE_KEYS, `${where}.ecology.archetypes[${k}]`, ["id", "biome", "share"]);
      if (archetypeIds.has(archetype.id)) fail(`${where}.ecology.archetypes[${k}].id`, "duplicate");
      archetypeIds.add(archetype.id);
      if (!biomeIds.has(archetype.biome)) fail(`${where}.ecology.archetypes[${k}].biome`, `${archetype.biome} is not a category Biome`);
    }
    for (const [k, ecotone] of (world.ecotones || []).entries()) {
      closed(ecotone, ["id", "biomes", "profile", "type", "width", "curve", "density", "boundaryNoise", "abrupt"], `${where}.ecotones[${k}]`, ["id", "biomes", "width", "curve", "density"]);
      for (const biome of ecotone.biomes) if (!biomeIds.has(biome)) fail(`${where}.ecotones[${k}].biomes`, `${biome} is not a category Biome`);
    }
    if (world.patches.length > MME_EXECUTION_LIMITS.maxPatches) fail(`${where}.patches`, `at most ${MME_EXECUTION_LIMITS.maxPatches} patches`);
    let totalArea = 0;
    const rectangles = [];
    const patchIds = new Set();
    for (const [k, patch] of world.patches.entries()) {
      const pw = `${where}.patches[${k}]`;
      closed(patch, patchKeys, pw, ["id", "source", "bounds"], codes);
      if (patchIds.has(patch.id)) fail(`${pw}.id`, "duplicate");
      patchIds.add(patch.id);
      closed(patch.source, ["type", "ref", "pl"], `${pw}.source`, ["type", "ref"], codes);
      if (patch.source.type === "materializedStamp") {
        const stamp = (doc.stamps || []).find(entry => entry.artifactId === patch.source.ref);
        if (!stamp) fail(`${pw}.source.ref`, `materialized stamp ${patch.source.ref} is not declared in $content.stamps`);
        if (patch.bounds.width !== stamp.window.width + 2 || patch.bounds.height !== stamp.window.height + 2) fail(`${pw}.bounds`, "a stamp fills its patch interior exactly (patch = stamp window + the skipped outer ring)");
      }
      if (!["generator", "algorithmPipeline", "materializedStamp"].includes(patch.source.type)) fail(`${pw}.source.type`, "generator | algorithmPipeline | materializedStamp", isV2 ? "E_SOURCE_KIND" : null);
      closed(patch.bounds, ["x", "y", "width", "height"], `${pw}.bounds`, ["x", "y", "width", "height"], codes);
      if (patch.cooperativePlacement !== undefined) {
        coded(`${pw}.cooperativePlacement`, () => validateMMECooperativePlacement(patch.cooperativePlacement, {
          bindingId: patch.id, sourceType: patch.source.type, scope: { bounds: patch.bounds },
          patchPolicy: { collisionAuthority: "local-source", cooperativePlacement: patch.cooperativePlacement }
        }));
      }
      const area = patch.bounds.width * patch.bounds.height;
      if (patch.bounds.width < MME_EXECUTION_LIMITS.minPatchDimension || patch.bounds.height < MME_EXECUTION_LIMITS.minPatchDimension) fail(`${pw}.bounds`, "patch dimension below minimum");
      if (area > MME_EXECUTION_LIMITS.maxPatchCells) fail(`${pw}.bounds`, `patch area ${area} > ${MME_EXECUTION_LIMITS.maxPatchCells}`);
      if (isV2 && patch.editMask !== undefined) {
        coded(`${pw}.editMask`, () => validateMMELocalEditMask({ collisionAuthority: "local-source", maxPatchCells: area, editMask: patch.editMask }, patch.bounds));
      }
      totalArea += area;
      for (const other of rectangles) {
        const overlap = patch.bounds.x < other.x + other.width && other.x < patch.bounds.x + patch.bounds.width
          && patch.bounds.y < other.y + other.height && other.y < patch.bounds.y + patch.bounds.height;
        if (overlap) fail(`${pw}.bounds`, "patch rectangles must not overlap (local collision authority is exclusive)");
      }
      rectangles.push(patch.bounds);
      const win = world.window;
      if (patch.bounds.x < win.x || patch.bounds.y < win.y || patch.bounds.x + patch.bounds.width > win.x + win.width || patch.bounds.y + patch.bounds.height > win.y + win.height) {
        fail(`${pw}.bounds`, "patch must lie inside the Gameplay window");
      }
    }
    if (totalArea > MME_EXECUTION_LIMITS.maxTotalPatchCells) fail(`${where}.patches`, "aggregate patch area over the host limit");
    closed(world.window, ["x", "y", "width", "height"], `${where}.window`, ["x", "y", "width", "height"]);
    if (world.window.width > WINDOW_SIZE_LIMIT || world.window.height > WINDOW_SIZE_LIMIT) fail(`${where}.window`, "Gameplay window larger than the host objective size limit");
    if (isV2) validateV2WorldContracts(doc, world, where);
  }
  // MEX-11.7: declarative stampBuilds admission (finite recipe, pinned
  // template, whole-build window), after every World's capability check so a
  // missing declaration reports E_REQUIRED_CAPABILITY. Execution happens in
  // the build step.
  if (doc.stampBuilds !== undefined) {
    if (!Array.isArray(doc.stampBuilds) || !doc.stampBuilds.length || doc.stampBuilds.length > MME_EXECUTION_LIMITS.maxPatches) fail("$content.stampBuilds", "1..8 builds required", "E_PSC_BUILD");
    const seen = new Set();
    for (const [index, build] of doc.stampBuilds.entries()) {
      coded(`$content.stampBuilds[${index}]`, () => validatePSCStampBuild(build, (doc.stamps || []).find(row => row.artifactId === build?.artifactId), `$content.stampBuilds[${index}]`), "E_PSC_BUILD");
      if (seen.has(build.artifactId)) fail(`$content.stampBuilds[${index}]`, "duplicate build", "E_PSC_BUILD");
      seen.add(build.artifactId);
    }
  }
  return doc;
}

// -------------------------------------------------------------- expansion

export async function loadExpansionLibraries() {
  const { byId: geographyById } = await loadGeographyPresetLibrary({ gates: ["D0", "D1", "D2"] });
  const pipelines = await loadPipelineLibrary();
  return { geographyById, pipelineById: pipelines.byId, pipelineLibrary: pipelines };
}

export function expandGeography(world, packageId, geographyById) {
  const slug = world.slug;
  const structure = categoryGeographyStructure(world, geographyById);
  // A custom World may explicitly retain a full D2 input carrier before its
  // closed projection; contract.mode still identifies final fidelity honestly.
  const formal = structure?.compiled != null;
  const isClockwork = !structure && world.logicalWorldId === 'mme-04-06' && world.fairyTaleContent?.world === 'W06';
  const compiled = structure?.compiled ?? (isClockwork ? compileStructuralPreset : compileGeographyPreset)(geographyById, world.geography.preset, { idPrefix: slug, size: world.geography.size });
  // W03's explicit custom G25 successor adopts the original landmass/Field
  // programs, but not the ground-root coast network. No executed owner is erased:
  // its closed prewrite admission still rejects every K1/K2/unknown semantic cell.
  const skyCanopyCarrier = world.logicalWorldId === 'mme-13-03' && world.skyContent?.world === 'W03' && world.geography.preset === 'G25' && world.geography.structuralMode === 'custom';
  if (skyCanopyCarrier) compiled.networks = [];
  // W06 explicitly selects original G14 land and Fields, not its ground K1
  // river/coast owners. Selection happens before any network executes.
  if(world.logicalWorldId==='mme-13-06'&&world.skyContent?.world==='W06'&&world.geography.preset==='G14')compiled.networks=[];
  const macroLandmass = structuredClone(compiled.macroLandmass);
  const noiseABI = normalizeNoiseABI(world.geography.noiseABI);
  if (noiseABI !== undefined) macroLandmass.noiseABI = noiseABI;
  if (world.geography.landmassParams) macroLandmass.params = { ...macroLandmass.params, ...world.geography.landmassParams };
  macroLandmass.name = `${world.name.en} landmass`;
  // Only the Fields the World actually reads (strategy, predicates, K1 sources) and their builtin
  // dependency closure are declared: every declared Field is materialized over the whole canonical
  // frame, which is the dominant Gate T cost of a 128-cell Geography.
  const needed = new Set(world.ecology.fields);
  for (const archetype of world.ecology.archetypes) for (const predicate of archetype.predicates || []) needed.add(predicate.field);
  const thermalCoast = world.oceanContent?.world === "W04";
  const trenchCoast = world.oceanContent?.world === "W05";
  if (compiled.networks.length || thermalCoast || trenchCoast) { needed.add("elevation"); needed.add("roughness"); }
  // A kind may appear twice (builtin Field + Geography-authored auxiliary Field of the same kind): the builtin one is the named dependency.
  const byKind = new Map(compiled.environmentalFields.filter(entry => !entry.id.includes("-x-")).map(entry => [entry.kind, entry]));
  const keep = new Set();
  const visit = entry => {
    if (keep.has(entry.id)) return;
    keep.add(entry.id);
    for (const input of entry.sampler.inputs || []) if (input.type === "environmentalField") {
      const dependency = compiled.environmentalFields.find(candidate => candidate.id === input.resource);
      if (dependency) visit(dependency);
    }
  };
  for (const kind of needed) {
    const entry = byKind.get(kind);
    if (!entry) fail(world.logicalWorldId, `Geography ${world.geography.preset} has no ${kind} Field`);
    visit(entry);
  }
  // Geography-authored auxiliary Fields (`-x-`) stay: K1 and the visual projection may read them.
  for (const entry of compiled.environmentalFields) if (entry.id.includes("-x-")) visit(entry);
  const fields = structuredClone(compiled.environmentalFields.filter(entry => keep.has(entry.id)));
  if (noiseABI !== undefined) for (const field of fields) field.noiseABI = noiseABI;
  for (const entry of fields) entry.name = `${world.name.en} ${entry.kind}`;
  const networks = structuredClone(compiled.networks);
  // W04 explicitly reads the original G11 shoreline through the existing K1
  // coast producer. G11 macro parameters and closed preset bytes stay intact.
  if (thermalCoast) networks.push({id:`${compiled.prefix}-k1-coast`,name:"Submerged caldera coast",description:"Actual G11 crater-water shoreline for coast-gradient",stage:"primary",kind:"coast",sources:[{type:"macroLandmass",resource:macroLandmass.id},{type:"environmentalField",resource:compiled.fieldIds.elevation},{type:"environmentalField",resource:compiled.fieldIds.roughness}],algorithm:{type:"algorithmKernel",resource:"worldgen-research-algorithms:fractal-brownian-motion-kernel"},constraints:{landWater:"land-only",maxFeatures:1024,maxRiverSources:1,maxPathLength:64,ridgeThreshold:1,valleyConcavityThreshold:.08},protectedConnectors:[]});
  if (trenchCoast) networks.push({id:`${compiled.prefix}-k1-coast`,name:"Canyon carrier shoreline",description:"Actual G19 macro shoreline for coast-gradient; not a canyon-depth field",stage:"primary",kind:"coast",sources:[{type:"macroLandmass",resource:macroLandmass.id},{type:"environmentalField",resource:compiled.fieldIds.elevation},{type:"environmentalField",resource:compiled.fieldIds.roughness}],algorithm:{type:"algorithmKernel",resource:"worldgen-research-algorithms:fractal-brownian-motion-kernel"},constraints:{landWater:"land-only",maxFeatures:96,maxRiverSources:1,maxPathLength:64,ridgeThreshold:1,valleyConcavityThreshold:.08},protectedConnectors:[]});
  for (const network of networks) {
    network.name = `${world.name.en} ${network.kind}`;
    const override = world.geography.k1?.[network.kind];
    if (override) network.constraints = { ...network.constraints, ...override };
  }
  const fieldId = kind => {
    const id = compiled.fieldIds[kind];
    if (!id) fail(`${world.logicalWorldId}`, `Geography ${world.geography.preset} has no ${kind} Field`);
    return id;
  };
  const architecture = {
    id: `${slug}-ecology`,
    name: `${world.name.en} ecology`,
    strategy: world.ecology.strategy,
    fields: world.ecology.fields.map(kind => field(fieldId(kind))),
    archetypes: world.ecology.archetypes.map((archetype, index) => ({
      // Gate I takes archetypes in sorted-id order: keep authored order with an index prefix.
      id: `r${index}-${archetype.id}`,
      biome: `${packageId}:${archetype.biome}`,
      weight: archetype.weight ?? archetype.share,
      ...(archetype.priority ? { priority: archetype.priority } : {}),
      ...(archetype.predicates?.length ? { predicates: archetype.predicates.map(predicate => ({ field: field(fieldId(predicate.field)), operator: predicate.operator, value: predicate.value })) } : {})
    }))
  };
  if (formal) for (const network of networks) for (const source of network.sources) {
    if (source.type === "biomeArchitecture") source.resource = architecture.id;
  }
  // Existing K2 content: natural intent anchors feed a bounded trail network.
  // The host still owns routing, semantic projection, protection and repair.
  for (const network of world.geography.k2 || []) {
    const primary = network.primaryFeature ? networks.find(row => row.stage === "primary" && row.kind === network.primaryFeature) : null;
    if (network.primaryFeature && !primary) fail(world.logicalWorldId, `missing primary ${network.primaryFeature} source for K2`);
    networks.push({
      id: `${slug}-k2-${network.id}`, name: `${world.name.en} ${network.id}`,
      stage: "secondary", kind: network.kind,
      sources: [{ type: "biomeArchitecture", resource: architecture.id }, ...(primary ? [{ type: "macroFeatureNetwork", resource: primary.id, stage: "primary" }] : [])],
      algorithm: { type: "algorithmKernel", resource: "worldgen-research-algorithms:fractal-brownian-motion-kernel" },
      constraints: structuredClone(network.constraints), protectedConnectors: []
    });
  }
  const ecotones = (world.ecotones || []).map(ecotone => ({
    id: `${slug}-${ecotone.id}`,
    name: `${world.name.en} ${ecotone.id}`,
    description: ecotone.profile ? `${ecotone.profile} (${ecotone.type || "transition"}) in ${world.logicalWorldId}.` : `Transition in ${world.logicalWorldId}.`,
    biomes: ecotone.biomes.map(biome => `${packageId}:${biome}`),
    width: ecotone.width,
    curve: ecotone.curve,
    density: { ...ecotone.density },
    ...(ecotone.boundaryNoise ? { boundaryNoise: { ...ecotone.boundaryNoise } } : {})
  }));
  if (isClockwork) for (const network of networks) for (const source of network.sources) if (source.type === 'biomeArchitecture') source.resource = architecture.id;
  const focus = compiled.focus;
  const frame = compiled.bounds;
  // Settlement Intent is the host's authored-anchor channel (distance-band decoration gradient and
  // window selection hint). Natural Worlds use non-settlement roles only; the intent region is the
  // canonical frame inset by one cell so anchors can sit anywhere in the World.
  const intent = formal ? structuredClone(compiled.settlementIntent) : {
    type: "settlement-intent",
    bounds: { x: frame.x + 1, y: frame.y + 1, width: frame.width - 2, height: frame.height - 2 },
    anchors: world.anchors.map(anchor => ({ id: anchor.id, x: focus.x + anchor.dx, y: focus.y + anchor.dy, role: anchor.role, weight: anchor.weight ?? 1 })),
    definitionHash: `${compiled.prefix}-intent`,
    settlementIntentHash: `${compiled.prefix}-intent-hash`
  };
  if (thermalCoast || trenchCoast) intent.bounds = { ...world.window };
  if (isClockwork) Object.assign(intent, structuredClone(compiled.settlementIntent));
  const worldGeography = {
    id: `${slug}-world`,
    ...(world.geography.coastMaterialPolicy === undefined ? {} : {coastMaterialPolicy:normalizeCoastMaterialPolicy(world.geography.coastMaterialPolicy)}),
    name: world.name.en,
    description: world.name.en,
    landmass: macroLandmass.id,
    fields: fields.map(entry => field(entry.id)),
    architecture: (formal || isClockwork) ? compiled.architecture : "worldgen-biomes:continental",
    biomeArchitecture: architecture.id,
    networks: networks.map(network => network.id),
    ecotones: ecotones.map(entry => entry.id),
    backend: { mode: "fixed", cacheLimit: 3 },
    settlementIntent: intent
  };
  return { macroLandmass, fields, networks, architecture, ecotones, worldGeography, compiled,
    ...(structure ? { geographyStructure: structure.contract } : {}) };
}

export const expandGeographyForCalibration = expandGeography;

const LANDMARK_BASE = Object.freeze({
  placementPolicy: "passable-object-marker",
  approachCellRule: "cardinal-adjacent-walkable",
  collisionExclusion: Object.freeze({ protectedRoute: true, blockingObjects: true, existingLandmarks: true, semanticOwners: Object.freeze(["K1", "K2"]) })
});

function stampPin(stampArtifacts, patch) {
  const artifact = stampArtifacts?.get(patch.source.ref);
  if (!artifact) fail(patch.id, `materialized stamp ${patch.source.ref} was not built`);
  // MEX-11.7: a genuinely built stamp also pins its Raw door sidecar and build receipt.
  const built = stampArtifacts.pscBuilds?.get(patch.source.ref);
  return {
    artifactId: artifact.artifactId,
    contentHash: artifact.contentHash,
    sourcePipelineDefinitionHash: artifact.sourcePipelineDefinitionHash,
    placement: { policy: WORLDGEN45_PSC_PLACEMENT_POLICY, anchor: { x: patch.bounds.x + 1, y: patch.bounds.y + 1 } },
    ...(built ? { semanticSidecarSha256: pscSha256(built.semanticSidecar), buildReceiptSha256: pscSha256(built.buildReceipt) } : {})
  };
}

// Registry stampBuilds builderOutputPaths /provenance/pscBuildReceipts.
function pscBuildReceipts(world, stampArtifacts) {
  const ids = [...new Set(world.patches.filter(patch => patch.source.type === "materializedStamp").map(patch => patch.source.ref))].sort();
  return ids.map(id => stampArtifacts?.pscBuilds?.get(id)?.buildReceipt).filter(Boolean).map(receipt => structuredClone(receipt));
}

function authoringRow(doc, world, ctx, expanded) {
  const packageId = doc.packageId;
  const isV2Row = doc.schemaVersion === CONTENT_SCHEMA_V2;
  const pipelineRefOf = id => {
    const row = doc.pipelines.find(entry => entry.resourceId === id);
    if (!row) fail(world.logicalWorldId, `pipeline resource ${id} is not declared in $content.pipelines`);
    return `${packageId}:${row.resourceId}`;
  };
  const localSourceBindings = world.patches.map(patch => ({
    ...(patch.workContract ? { workContract: structuredClone(patch.workContract) } : {}),
    ...(patch.executionContract ? { executionContract: structuredClone(patch.executionContract) } : {}),
    bindingId: patch.id,
    scope: { bounds: { ...patch.bounds } },
    sourceType: patch.source.type,
    sourceRef: patch.source.type === "algorithmPipeline" ? pipelineRefOf(patch.source.ref)
      : patch.source.type === "materializedStamp" ? materializedStampSourceRef(patch.source.ref) : patch.source.ref,
    patchPolicy: {
      collisionAuthority: "local-source",
      maxPatchCells: patch.bounds.width * patch.bounds.height,
      ...(patch.editMask !== undefined ? { editMask: structuredClone(patch.editMask) } : {}),
      ...(patch.cooperativePlacement !== undefined ? { cooperativePlacement: structuredClone(patch.cooperativePlacement) } : {})
    },
    ...(patch.source.type === "materializedStamp" ? { materializedStamp: stampPin(ctx.stampArtifacts, patch) } : {})
  }));
  if(['W02','W03','W05'].includes(world.digitalContent?.world))localSourceBindings.push({bindingId:world.digitalContent.source.bindingId,scope:{},sourceType:'algorithmPipeline',sourceRef:world.digitalContent.source.resourceRef,patchPolicy:{}});
  if(['W02','W03'].includes(world.megastructureContent?.world))localSourceBindings.push({bindingId:world.megastructureContent.source.bindingId,scope:{},sourceType:'algorithmPipeline',sourceRef:world.megastructureContent.source.resourceRef,patchPolicy:{}});
  if(['W03','W04','W06'].includes(world.decayContent?.world))localSourceBindings.push({bindingId:world.decayContent.source.bindingId,scope:{},sourceType:'algorithmPipeline',sourceRef:world.decayContent.source.resourceRef,patchPolicy:{}});
  if(world.extremeContent && world.extremeContent.source.kind!=='sealed-build-time') localSourceBindings.push({bindingId:world.extremeContent.source.bindingId,scope:{},sourceType:'algorithmPipeline',sourceRef:world.extremeContent.source.resourceRef,patchPolicy:{}});
  if(['W02','W03','W04','W06'].includes(world.oceanContent?.world)) localSourceBindings.push({bindingId:world.oceanContent.source.bindingId,scope:{},sourceType:'algorithmPipeline',sourceRef:world.oceanContent.source.resourceRef,patchPolicy:{}});
  if(world.artMediumContent&&world.artMediumContent.source.kind!=='sealed-build-time')localSourceBindings.push({bindingId:world.artMediumContent.source.bindingId,scope:{},sourceType:'algorithmPipeline',sourceRef:world.artMediumContent.source.resourceRef,patchPolicy:{}});
  if(['W01','W03','W04','W06'].includes(world.reclamationContent?.world)) localSourceBindings.push({bindingId:world.reclamationContent.source.bindingId,scope:{},sourceType:'algorithmPipeline',sourceRef:world.reclamationContent.source.resourceRef,patchPolicy:{}});
  if(world.weatherContent&&world.weatherContent.source.kind!=='sealed-build-time') localSourceBindings.push({bindingId:world.weatherContent.source.bindingId,scope:{},sourceType:'algorithmPipeline',sourceRef:world.weatherContent.source.resourceRef,patchPolicy:{}});
  if(world.skyContent) localSourceBindings.push({bindingId:world.skyContent.source.bindingId,scope:{},sourceType:'algorithmPipeline',sourceRef:world.skyContent.source.resourceRef,patchPolicy:{}});
  if(world.undergroundContent && world.undergroundContent.world!=='W03')localSourceBindings.push({bindingId:world.undergroundContent.source.bindingId,scope:{},sourceType:"algorithmPipeline",sourceRef:world.undergroundContent.source.resourceRef,patchPolicy:{}});
  if(world.historyContent && world.historyContent.world!=='W05') localSourceBindings.push({bindingId:world.historyContent.source.bindingId,scope:{},sourceType:'algorithmPipeline',sourceRef:world.historyContent.source.resourceRef,patchPolicy:{}});
  if(['W02','W03','W05','W06'].includes(world.worldTreeContent?.world)) localSourceBindings.push({bindingId:world.worldTreeContent.source.bindingId,scope:{},sourceType:'algorithmPipeline',sourceRef:world.worldTreeContent.source.resourceRef,patchPolicy:{}});
  if (world.regionalContent && world.regionalContent.world !== 'W06') localSourceBindings.push({bindingId:world.regionalContent.source.bindingId,scope:{},sourceType:'algorithmPipeline',sourceRef:world.regionalContent.source.resourceRef,patchPolicy:{}});
  if (['W01', 'W03', 'W04', 'W05'].includes(world.fairyTaleContent?.world)) localSourceBindings.push({ bindingId: world.fairyTaleContent.source.bindingId, scope: {}, sourceType: 'algorithmPipeline', sourceRef: world.fairyTaleContent.source.resourceRef, patchPolicy: {} });
  if (world.fairyTaleContent?.world === 'W03') for (const [i, bindingId] of world.fairyTaleContent.source.companionBindingIds.entries()) localSourceBindings.push({ bindingId, scope: {}, sourceType: 'algorithmPipeline', sourceRef: world.fairyTaleContent.source.companionResourceRefs[i], patchPolicy: {} });
  if(world.mythContent) localSourceBindings.push({bindingId:world.mythContent.source.bindingId,scope:{},sourceType:'algorithmPipeline',sourceRef:world.mythContent.source.resourceRef,patchPolicy:{}});
  if(world.infrastructureContent&&world.infrastructureContent.source.kind!=='sealed-build-time') localSourceBindings.push({bindingId:world.infrastructureContent.source.bindingId,scope:{},sourceType:'algorithmPipeline',sourceRef:world.infrastructureContent.source.resourceRef,patchPolicy:{}});
  if(world.japaneseContent) localSourceBindings.push({bindingId:world.japaneseContent.source.bindingId,scope:{},sourceType:'algorithmPipeline',sourceRef:world.japaneseContent.source.resourceRef,patchPolicy:{}});
  if(world.microscopicContent?.world==='W01') localSourceBindings.push({bindingId:world.microscopicContent.source.bindingId,scope:{},sourceType:'algorithmPipeline',sourceRef:world.microscopicContent.source.resourceRef,patchPolicy:{}});
  if(['W01','W03','W04','W05','W06'].includes(world.urbanContent?.world)) localSourceBindings.push({bindingId:world.urbanContent.source.bindingId,scope:{},sourceType:'algorithmPipeline',sourceRef:world.urbanContent.source.resourceRef,patchPolicy:{}});
  if(['W01','W04','W06'].includes(world.facilityContent?.world)) localSourceBindings.push({bindingId:world.facilityContent.source.bindingId,scope:{},sourceType:'algorithmPipeline',sourceRef:world.facilityContent.source.resourceRef,patchPolicy:{}});
  if(['W02','W03','W04'].includes(world.dreamContent?.world))localSourceBindings.push({bindingId:world.dreamContent.source.bindingId,scope:{},sourceType:'algorithmPipeline',sourceRef:world.dreamContent.source.resourceRef,patchPolicy:{}});
  if(['W02','W04','W05','W06'].includes(world.abstractContent?.world))localSourceBindings.push({bindingId:world.abstractContent.source.bindingId,scope:{},sourceType:'algorithmPipeline',sourceRef:world.abstractContent.source.resourceRef,patchPolicy:{}});
  const contractBindings = new Set();
  for (const contract of world.sourceContracts || []) {
    closed(contract, ['bindingId', 'executionContract', 'workContract'], `${world.logicalWorldId}.sourceContracts`, ['bindingId']);
    const binding = localSourceBindings.find(binding => binding.bindingId === contract.bindingId);
    if (!binding || contractBindings.has(contract.bindingId) || (!contract.executionContract && !contract.workContract)) fail(world.logicalWorldId, 'source contract requires a unique existing binding and a contract');
    contractBindings.add(contract.bindingId);
    for (const key of ['executionContract', 'workContract']) if (contract[key]) binding[key] = structuredClone(contract[key]);
  }
  const landmarks = world.landmarks.map(entry => ({
    id: entry.id,
    class: entry.class,
    requiredness: entry.requiredness,
    candidatePolicy: entry.candidatePolicy,
    ...LANDMARK_BASE,
    collisionExclusion: { ...LANDMARK_BASE.collisionExclusion, semanticOwners: [...LANDMARK_BASE.collisionExclusion.semanticOwners] },
    minimumRouteRelation: entry.minimumRouteRelation,
    evidenceIdentity: `${world.logicalWorldId}-${entry.id}`
  }));
  const requiredIds = (world.landmarkPolicyV2?.landmarks ?? world.landmarks)
    .filter(entry => entry.requiredness === "required").map(entry => entry.id);
  const landmarkPolicy = world.landmarkPolicyV2
    ? structuredClone(world.landmarkPolicyV2)
    : { schemaVersion: "mme-landmark-policy-v1", landmarks };
  const visualSceneRef = `${packageId}:${world.visualSceneId}`;
  const pipelinePlIds = [...new Set(world.patches.filter(patch => patch.source.type === "algorithmPipeline").map(patch => patch.source.pl))];
  const primaryPipeline = world.pipeline?.primary || pipelinePlIds[0] || "PL01";
  const row = {
    schemaVersion: isV2Row ? "mme-logical-world-authoring-v2" : "mme-logical-world-authoring-v1",
    ...(world.foundationContract ? { foundationContract: structuredClone(world.foundationContract) } : {}),
    ...(expanded.geographyStructure ? { geographyStructure: structuredClone(expanded.geographyStructure) } : {}),
    logicalWorldId: world.logicalWorldId,
    name: { ja: world.name.ja, en: world.name.en },
    category: { id: doc.categoryId, nameJa: doc.categoryNameJa || doc.categoryId },
    ownershipGate: world.gate,
    authoringPresetRefs: {
      geography: world.geography.preset,
      primaryPipeline,
      auxiliaryPipelines: [...(world.pipeline?.auxiliary || [])]
    },
    worldGeographyRef: `${packageId}:${expanded.worldGeography.id}`,
    localSourceBindings,
    pipelineBindings: [],
    landmarkPolicy,
    ...(isV2Row && world.spatialIntent !== undefined ? { spatialIntent: structuredClone(world.spatialIntent) } : {}),
    ...(isV2Row && world.k1TerminalBinding !== undefined ? { k1TerminalBinding: structuredClone(world.k1TerminalBinding) } : {}),
    ...Object.fromEntries(["goalBinding", "goalRegions", "linearNetworks", "experiencePredicates", "structuralContract", "compositeConsumerPlacement", "natureContent", "worldTreeContent", "historyContent", "mythContent", "fairyTaleContent", "japaneseContent", "regionalContent", "urbanContent", "facilityContent", "oceanContent", "skyContent", "extremeContent", "decayContent", "planetContent", "digitalContent", "megastructureContent", "dreamContent", "artMediumContent", "microscopicContent", "abstractContent", "reclamationContent", "weatherContent", "infrastructureContent", "undergroundContent"]
      .filter(key => isV2Row && world[key] !== undefined).map(key => [key, structuredClone(world[key])])),
    ...(isV2Row && world.fungalContract !== undefined ? { fungalContract: structuredClone(world.fungalContract) } : {}),
    ...(isV2Row && world.compositeRecipes !== undefined ? { compositeRecipes: structuredClone(world.compositeRecipes) } : {}),
    ...(isV2Row && world.runLifecycle !== undefined ? { runLifecycle: structuredClone(world.runLifecycle) } : {}),
    ...(isV2Row && ctx.fungal?.has(world.logicalWorldId) ? { fungalAssembly: structuredClone(ctx.fungal.get(world.logicalWorldId).sidecar) } : {}),
    visualSceneRef,
    atmosphereRef: doc.atmosphereProfileId || null,
    audioSceneRef: doc.audioSceneId ? `${CORE_PACKAGE_ID}:${doc.audioSceneId}` : null,
    explorationProfile: {
      schemaVersion: "mme-exploration-profile-v1",
      profileId: world.exploration.profileId,
      archetypeId: world.exploration.archetypeId,
      routeRequirements: { ...world.exploration.routeRequirements },
      requiredLandmarkIds: requiredIds
    },
    depthProfile: {
      schemaVersion: "mme-depth-profile-v1",
      profileId: world.depth.profileId,
      modelId: world.depth.modelId,
      floorProgression: world.depth.floors.map((floor, index) => ({ floorIndex: index + 1, routeMilestoneId: floor.milestone, requiredLandmarkIds: [...floor.requiredLandmarkIds] })),
      b4Metadata: { progressionKey: world.depth.progressionKey, floorIndexBase: 1, carriesLandmarkEvidence: true, carriesProtectedRouteEvidence: true }
    },
    experienceRequirements: { profile: "gate-w-frozen", overrideAllowed: false },
    costTier: world.costTier,
    packageId,
    novelty: { rationale: world.novelty.rationale, nearestExistingMatch: world.novelty.nearestExistingMatch },
    provenance: { definitionHash: null, compiledResourceRefs: [], algorithmRefs: [],
      ...(isV2Row && pscBuildReceipts(world, ctx.stampArtifacts).length ? { pscBuildReceipts: pscBuildReceipts(world, ctx.stampArtifacts) } : {}) },
    status: "AUTHORED",
    decision: "UNASSESSED",
    evidence: [],
    rejectionReason: null
  };
  // MEX-11.8: Category floorStages lower into the existing C20 Stage table.
  if (isV2Row && world.floorStages !== undefined) {
    row.thematicStageProfile = lowerFloorStages(world, { worldGeographyRef: row.worldGeographyRef, audioSceneRef: row.audioSceneRef, depthProfile: row.depthProfile });
  }
  return row;
}

export function declaredResourceRefs(row) {
  const refs = new Set([row.worldGeographyRef]);
  for (const binding of row.localSourceBindings) if (binding.sourceType !== "materializedStamp") refs.add(binding.sourceRef);
  for (const binding of row.pipelineBindings || []) refs.add(binding.pipelineRef);
  if (row.visualSceneRef) refs.add(row.visualSceneRef);
  if (row.audioSceneRef) refs.add(row.audioSceneRef);
  if (row.compositeRecipes) for (const ref of compositeResourceRefs(row.compositeRecipes)) refs.add(ref.resourceId);
  // MEX-11.8: every selectable Floor Stage variant is a compiled leaf; its
  // Geography / Scene / Generator selectors are resolved resources of the row.
  for (const stage of row.thematicStageProfile?.stages || []) for (const variant of stage.variants) {
    for (const ref of [variant.worldGeographyRef, variant.visualSceneRef, variant.audioSceneRef, ...variant.sourceRefs.map(source => source.sourceRef)]) if (ref) refs.add(ref);
  }
  return [...refs].sort();
}

// ------------------------------------------------------- official receipt

export const CATEGORY_BUILDER_RECEIPT_SCHEMA = "mme-category-builder-receipt-v1";

/**
 * Record the exact authoring rows the Builder exported from a Category input.
 * The receipt is supplementary evidence for review; acceptance re-derives the
 * export and verifies this receipt, it never trusts it as authority.
 */
export function categoryBuilderReceipt(doc, model, { inputFile = null, inputBytesSha256 = null } = {}) {
  if (!model || !Array.isArray(model.rows) || !model.rows.length) {
    fail("$receipt", "official Category model required", "E_OFFICIAL_ORIGIN");
  }
  return {
    schemaVersion: CATEGORY_BUILDER_RECEIPT_SCHEMA,
    categoryId: doc.categoryId,
    categorySchemaVersion: doc.schemaVersion,
    packageId: model.packageId,
    inputFile,
    inputCanonicalSha256: sha256(jsonText(doc)),
    inputBytesSha256,
    rows: model.rows.map(row => ({
      logicalWorldId: row.logicalWorldId,
      authoringRowSha256: sha256(jsonText(row))
    })),
    filesSha256: sha256(JSON.stringify(model.files))
  };
}

/**
 * Bind a pinned official Category input to the exact authoring rows the Builder
 * exported from it. The strict compiler cannot distinguish a Builder export from
 * an equivalent hand-written v2 leaf, so acceptance re-derives the export from
 * the Category document and requires the caller to pass the signed canonical
 * input SHA. A receipt may be supplied as additional evidence; it is verified,
 * never treated as authority.
 *
 * This proves "this row is the Builder export of this pinned Category input".
 * It stays gate-local and is not the signed 11.9 `E_PROVENANCE_BUILDER`/W05-F
 * production provenance obligation.
 */
export function assertOfficialCategoryRow(row, {
  doc = null,
  libs = null,
  gates = null,
  buildOptions = {},
  receipt = null,
  expectedInputCanonicalSha256 = null
} = {}) {
  if (!doc || typeof doc !== "object" || !libs) {
    fail("$receipt", "official Category input and libraries are required for provenance", "E_OFFICIAL_ORIGIN");
  }
  const inputCanonicalSha256 = sha256(jsonText(doc));
  if (!expectedInputCanonicalSha256 || inputCanonicalSha256 !== expectedInputCanonicalSha256) {
    fail("$input", "Category input is not the pinned signed document", "E_OFFICIAL_ORIGIN");
  }
  const resolvedGates = gates ?? doc.activeGates ?? [...new Set(doc.worlds.map(world => world.gate))];
  if (!Array.isArray(resolvedGates) || !resolvedGates.length) {
    fail("$gates", "at least one Gate is required to re-derive the official export", "E_OFFICIAL_ORIGIN");
  }
  const model = buildCategoryModel(doc, libs, { ...buildOptions, gates: resolvedGates });
  const expected = model.rows.find(entry => entry.logicalWorldId === row?.logicalWorldId);
  if (!expected) {
    fail("$row.logicalWorldId", `row ${row?.logicalWorldId ?? "<missing>"} was not exported by the official Category Builder`, "E_OFFICIAL_ORIGIN");
  }
  if (sha256(jsonText(row)) !== sha256(jsonText(expected))) {
    fail("$row", "handwritten leaf row is not the official Category export", "E_OFFICIAL_ORIGIN");
  }
  if (receipt) {
    if (receipt.schemaVersion !== CATEGORY_BUILDER_RECEIPT_SCHEMA
      || receipt.inputCanonicalSha256 !== inputCanonicalSha256
      || receipt.packageId !== doc.packageId
      || receipt.filesSha256 !== sha256(JSON.stringify(model.files))) {
      fail("$receipt", "receipt does not describe this Category input and Builder export", "E_OFFICIAL_ORIGIN");
    }
    const pinned = receipt.rows.find(entry => entry.logicalWorldId === row.logicalWorldId);
    if (!pinned || pinned.authoringRowSha256 !== sha256(jsonText(expected))) {
      fail("$receipt.rows", "receipt row hash does not match the re-derived official export", "E_OFFICIAL_ORIGIN");
    }
  }
  return { model, row: expected, inputCanonicalSha256 };
}

function importAllow(imports, pack, type, id) {
  const entry = imports.get(pack) ?? new Set();
  entry.add(`${type}:${id}`);
  imports.set(pack, entry);
}

// ---------------------------------------------------------- pack assembly

/**
 * Expand one gate slice (e.g. ["G01A"] or ["G01A","G01B"]) of a category into
 * pack resources, manifest and authoring rows.
 */
export function buildCategoryModel(doc, libs, { gates, visualBundle, sceneAudioPatches = new Map(), stampArtifacts = new Map(), version = doc.version } = {}) {
  validateCategoryContent(doc, libs);
  const packageId = doc.packageId;
  const worlds = doc.worlds.filter(world => gates.includes(world.gate));
  if (!worlds.length) fail("$content", `no World belongs to ${gates.join(",")}`);
  const imports = new Map();
  const collections = Object.fromEntries(Object.keys(COLLECTION_FILES).map(key => [key, []]));
  const usedBiomeIds = new Set();
  for (const world of worlds) for (const archetype of world.ecology.archetypes) usedBiomeIds.add(archetype.biome);
  for (const world of worlds) for (const ecotone of world.ecotones || []) for (const biome of ecotone.biomes) usedBiomeIds.add(biome);
  // The category's Biome set is defined by the first Gate (all Biomes, even those only a later Gate uses).
  for (const biome of doc.biomes) {
    collections.biomes.push({
      id: biome.id,
      name: biome.name,
      description: biome.description,
      tags: [...(biome.tags || ["mme", doc.categoryId.toLowerCase()])],
      generator: biome.generator,
      visualScene: biome.visualScene
    });
    const [generatorPack, generatorId] = biome.generator.split(":");
    if (generatorPack !== packageId) importAllow(imports, generatorPack, "generator", generatorId);
    const [scenePack, sceneId] = biome.visualScene.split(":");
    if (scenePack !== packageId) importAllow(imports, scenePack, "visualScene", sceneId);
  }
  importAllow(imports, "worldgen-biomes", "worldArchitecture", "continental");
  importAllow(imports, "worldgen-research-algorithms", "algorithmKernel", "fractal-brownian-motion-kernel");
  for (const world of worlds) for (const recipe of world.compositeRecipes?.recipes || []) {
    for (const edit of recipe.terrainEdits || []) {
      if (!edit?.binding?.materialSet) continue;
      const [pack, id] = edit.binding.materialSet.split(":");
      if (pack && id && pack !== packageId) importAllow(imports, pack, "materialSet", id);
    }
  }
  // MEX-11.6 W05: bounded-fungal-v2 lowers to seven ordinary Generator
  // resources and one deterministic assembly sidecar after the Builder checks
  // the exact pinned design-contract bytes.
  const fungal = new Map();
  for (const world of worlds) if (world.fungalProducer) {
    const output = coded(`${world.logicalWorldId}.fungalProducer`, () => {
      const file = DESIGN_CONTRACTS[world.fungalProducer.contractRef];
      if (!file) fail(`${world.logicalWorldId}.fungalProducer.contractRef`, "unknown signed design contract", "E_CONTRACT");
      const bytes = readFileSync(path.join(ROOT, file));
      return fungalBuilderOutputs(world, { packageId, contractBytesSha256: sha256(bytes), contract: JSON.parse(bytes) });
    });
    fungal.set(world.logicalWorldId, output);
    collections.generators.push(...output.generators);
    const [pack, id] = output.sidecar.materialBindings.nonfungal.materialSet.split(":");
    if (pack !== packageId) importAllow(imports, pack, "materialSet", id);
  }
  // MEX-11.6 CSC: each Generator structure lowers to one ordinary category-owned
  // Generator resource; the exported row keeps the contract by field identity.
  for (const world of worlds) if (world.structuralContract) {
    // MEX-11.7: with the genuine builds in hand, every PSC structure's room,
    // walls and door binding are derived from its artifact and Raw sidecar.
    coded(`${world.logicalWorldId}.structuralContract`, () => validateStructuralContract(world.structuralContract, { patches: world.patches, packageId, stamps: stampArtifacts,
      builtArtifacts: new Set(stampArtifacts.pscBuilds?.keys() ?? []) }));
    for (const resource of cscGeneratorResources(world.structuralContract, world.patches)) collections.generators.push(resource);
    for (const structure of world.structuralContract.structures) for (const binding of [CSC_KINDS[structure.kind].floor, CSC_KINDS[structure.kind].wall, CSC_KINDS[structure.kind].corridor]) {
      if (!binding.materialSet) continue;
      const [pack, id] = binding.materialSet.split(":");
      if (pack !== packageId) importAllow(imports, pack, "materialSet", id);
    }
  }
  const rows = [];
  const expandedByWorld = new Map();
  const patchPipelines = new Set();
  for (const source of doc.colonySources || []) {
    const world = worlds.find(row => row.logicalWorldId === source.worldId);
    if (!world) continue;
    const patch = world.patches.find(row => row.id === source.patchId);
    const stamp = stampArtifacts.get(source.artifactId);
    if (!patch || patch.source.ref !== `${packageId}:${source.id}` || !stamp) fail(source.id, "colony requires an exact patch and PL20 artifact");
    collections.generators.push(colonyGenerator(source.id, patch.bounds, stamp));
  }
  for (const world of worlds) {
    if(['W02','W04','W05','W06'].includes(world.abstractContent?.world))patchPipelines.add(world.abstractContent.source.resourceRef.split(':')[1]);
    const expanded = expandGeography(world, packageId, libs.geographyById);
    expandedByWorld.set(world.logicalWorldId, expanded);
    collections.macroLandmasses.push(expanded.macroLandmass);
    collections.environmentalFields.push(...expanded.fields);
    collections.macroFeatureNetworks.push(...expanded.networks);
    collections.biomeArchitectures.push(expanded.architecture);
    collections.ecotoneProfiles.push(...expanded.ecotones);
    collections.worldGeographies.push(expanded.worldGeography);
    if(['W02','W03'].includes(world.megastructureContent?.world))patchPipelines.add(world.megastructureContent.source.resourceRef.split(':')[1]);
    if(['W03','W04','W06'].includes(world.decayContent?.world))patchPipelines.add(world.decayContent.source.resourceRef.split(':')[1]);
    if(world.extremeContent && world.extremeContent.source.kind!=='sealed-build-time')patchPipelines.add(world.extremeContent.source.resourceRef.split(':')[1]);
    if(['W02','W03','W04','W06'].includes(world.oceanContent?.world))patchPipelines.add(world.oceanContent.source.resourceRef.split(':')[1]);
    if(world.artMediumContent&&world.artMediumContent.source.kind!=='sealed-build-time')patchPipelines.add(world.artMediumContent.source.resourceRef.split(':')[1]);
    if(['W01','W03','W04','W06'].includes(world.reclamationContent?.world))patchPipelines.add(world.reclamationContent.source.resourceRef.split(':')[1]);
    if(world.weatherContent&&world.weatherContent.source.kind!=='sealed-build-time')patchPipelines.add(world.weatherContent.source.resourceRef.split(':')[1]);
    if(world.skyContent)patchPipelines.add(world.skyContent.source.resourceRef.split(':')[1]);
    if(world.undergroundContent && world.undergroundContent.world!=='W03')patchPipelines.add(world.undergroundContent.source.resourceRef.split(":")[1]);
    if(world.historyContent && world.historyContent.world!=='W05')patchPipelines.add(world.historyContent.source.resourceRef.split(':')[1]);
    if(['W02','W03','W05','W06'].includes(world.worldTreeContent?.world))patchPipelines.add(world.worldTreeContent.source.resourceRef.split(':')[1]);
    if(world.regionalContent && world.regionalContent.world !== 'W06') patchPipelines.add(world.regionalContent.source.resourceRef.split(':')[1]);
    if (['W01', 'W03', 'W04', 'W05'].includes(world.fairyTaleContent?.world)) patchPipelines.add(world.fairyTaleContent.source.resourceRef.split(':')[1]);
    if (world.fairyTaleContent?.world === 'W03') for (const ref of world.fairyTaleContent.source.companionResourceRefs) patchPipelines.add(ref.split(':')[1]);
    if(['W02','W03','W05'].includes(world.digitalContent?.world))patchPipelines.add(world.digitalContent.source.resourceRef.split(':')[1]);
    if(world.mythContent)patchPipelines.add(world.mythContent.source.resourceRef.split(':')[1]);
    if(world.infrastructureContent&&world.infrastructureContent.source.kind!=='sealed-build-time')patchPipelines.add(world.infrastructureContent.source.resourceRef.split(':')[1]);
    if(world.japaneseContent)patchPipelines.add(world.japaneseContent.source.resourceRef.split(':')[1]);
    if(world.microscopicContent?.world==='W01')patchPipelines.add(world.microscopicContent.source.resourceRef.split(':')[1]);
    if(['W01','W03','W04','W05','W06'].includes(world.urbanContent?.world))patchPipelines.add(world.urbanContent.source.resourceRef.split(':')[1]);
    if(['W01','W04','W06'].includes(world.facilityContent?.world))patchPipelines.add(world.facilityContent.source.resourceRef.split(':')[1]);
    if(['W02','W03','W04'].includes(world.dreamContent?.world))patchPipelines.add(world.dreamContent.source.resourceRef.split(':')[1]);
    for (const patch of world.patches) {
      if (patch.source.type === "generator") {
        const [pack, id] = patch.source.ref.split(":");
        if (pack !== packageId) importAllow(imports, pack, "generator", id);
      }
      if (patch.source.type === "algorithmPipeline") patchPipelines.add(patch.source.ref);
    }
    rows.push(authoringRow(doc, world, { ...libs, stampArtifacts, fungal }, expanded));
  }
  for (const resourceId of [...patchPipelines].sort()) {
    const declared = doc.pipelines.find(entry => entry.resourceId === resourceId);
    const originalEntry = libs.pipelineById.get(declared.plId);
    const entry = declared.contractVersion === PIPELINE_LIBRARY_SUCCESSOR ? successorPipelineEntry(originalEntry) : originalEntry;
    const resource = toHostPipeline(entry);
    resource.id = declared.resourceId;
    // W02's versioned finite work envelope for the unchanged PL07 graph. The
    // E0 graph's 128 evaluations under-budget a 12-centroid triangulation.
    // At most 64 Delaunay insertions (64^2 triangle tests) plus four CA steps;
    // cells/output/memory and kernel limits are unchanged.
    if(!declared.budget && worlds.some(w=>w.worldTreeContent?.world==='W02'&&w.worldTreeContent.source.resourceRef===`${packageId}:${resourceId}`))resource.budget={...resource.budget,iterations:68,evaluations:4096};
    // Expose the existing genuine packing endpoint, without changing PL13's nodes or work envelope.
    if(worlds.some(w=>(w.worldTreeContent?.world==='W03'&&w.worldTreeContent.source.resourceRef===`${packageId}:${resourceId}`)||(w.japaneseContent?.world==='W03'&&w.japaneseContent.source.resourceRef===`${packageId}:${resourceId}`)))resource.outputs.rooms={node:'packing',port:'rooms',type:'room-set'};
    // Expose genuine internal PL14 endpoints without replacing any graph node.
    if(worlds.some(w=>w.worldTreeContent?.world==='W05'&&w.worldTreeContent.source.resourceRef===`${packageId}:${resourceId}`))for(const [name,node,port,type] of [['points','poisson','points','point-set'],['delaunay','delaunay','graph','graph'],['tree','mst','graph','graph'],['paths','paths','paths','path-set']])resource.outputs[name]={node,port,type};
    if (declared.budget) resource.budget = structuredClone(declared.budget);
    if (declared.outputs) resource.outputs = { ...resource.outputs, ...structuredClone(declared.outputs) };
    resource.name = `MME ${declared.plId} ${entry.planComposition} (${doc.categoryId})`;
    collections.algorithmPipelines.push(resource);
    for (const node of resource.nodes) if (node.kernel) {
      const [pack, id] = node.kernel.split(":");
      importAllow(imports, pack, "algorithmKernel", id);
    }
  }
  let requiredFeatures = new Set(WORLDGEN45_FEATURES);
  if (collections.generators.length) for (const feature of ["worldgen-profiles-v1", "indexed-map-output-v1", "semantic-material-bindings-v1"]) requiredFeatures.add(feature);
  if (visualBundle) {
    for (const key of ["visualScenes", "decorationSets", "surfaceTreatmentSets", "particleEmitters"]) {
      for (const resource of visualBundle.resources[key]) {
        const patch = key === "visualScenes" ? sceneAudioPatches.get(resource.id) : null;
        collections[key].push(patch ? { ...structuredClone(resource), ...structuredClone(patch) } : structuredClone(resource));
      }
    }
    for (const feature of visualBundle.requiredFeatures) requiredFeatures.add(feature);
    for (const requirement of visualBundle.requiredImports) {
      for (const allowed of requirement.allow) {
        const [type, id] = allowed.split(":");
        importAllow(imports, requirement.pack, type, id);
      }
    }
  }
  if (doc.audioSceneId) importAllow(imports, CORE_PACKAGE_ID, "audioScene", doc.audioSceneId);
  for (const [key, resources] of Object.entries(doc.categoryVisuals || {})) {
    for (const resource of resources) {
      if (!resource.id?.startsWith(`${doc.categoryId.toLowerCase()}-`)) fail("categoryVisuals", "category-owned ID required");
      collections[key].push(structuredClone(resource));
    }
  }
  // Inspect the final collected resources regardless of authoring input route.
  for (const [collection, resources] of Object.entries(collections)) {
    for (const resource of resources) for (const feature of requiredResourceFeatures(EXPORT_TYPES[collection], resource)) requiredFeatures.add(feature);
  }
  const collected = new Map(Object.entries(collections).map(([collection, values]) => [EXPORT_TYPES[collection], new Map(values.map(resource => [resource.id, resource]))]));
  for (const { type, reference } of declaredReferences({ manifest: {}, resources: collected })) {
    if (!reference.includes(':')) continue;
    const [pack, id] = reference.split(':');
    if (pack !== packageId && pack !== 'core') importAllow(imports, pack, type, id);
  }
  const versions = { "yu-standard-tiles": "^1.1.0", "worldgen-biomes": "^0.3.0", "worldgen-research-algorithms": "^1.0.0", [CORE_PACKAGE_ID]: "^1.0.0" };
  const manifestImports = [...imports.keys()].sort().map(pack => ({
    pack,
    version: versions[pack] || "^1.0.0",
    required: true,
    allow: [...imports.get(pack)].sort()
  }));
  const content = {};
  const exportsByType = {};
  const files = [];
  for (const [collection, file] of Object.entries(COLLECTION_FILES)) {
    const values = collections[collection];
    if (!values.length) continue;
    const ids = values.map(value => value.id);
    if (new Set(ids).size !== ids.length) fail(collection, "duplicate resource id");
    content[collection] = file;
    exportsByType[EXPORT_TYPES[collection]] = ids;
    files.push([file, jsonText(values)]);
  }
  const manifest = {
    api: "3.0",
    minimumRuntime: "4.5.0",
    kind: "map-visual",
    id: packageId,
    name: `Mega Mega Expansion ${doc.categoryId}`,
    version,
    author: "Yu Sokai Action",
    description: `${doc.categoryNameJa || doc.categoryId} category package of the Mega Mega Expansion (${gates.join(" + ")}).`,
    features: [...requiredFeatures],
    usePolicy: "allow-list",
    imports: manifestImports,
    content,
    exports: exportsByType
  };
  files.push(["manifest.json", jsonText(manifest)]);
  files.sort((left, right) => left[0].localeCompare(right[0]));
  return { packageId, version, manifest, collections, files, rows, expandedByWorld, worlds };
}
