import { FLOOR_GENERATION_VERSION, GATE_N_CURRENT_FLOOR_GENERATION_VERSION, isGateNFloorGenerationVersion } from "../floor-generation.js";
import { buildGateNIslandCrossings, GATE_N_MAJOR_CONTINENTAL_REGION_CELLS, hasGateNContinentalShores } from "./gate-n-island-crossings.js";
import { dependencyAdmission } from "./mme-dependency-compatibility.js";
import { currentPlayableArtifactAdmission } from "./mme-current-playable.js";
import { validateGeographyStructureResources } from "./mme-geography-structure.js";
import { verifyFoundationIdentity, GENERATION_VERSION_V2, generationVersionForContract } from "./mme-foundation-identity.js";
import { compilePipelineExecutionPlan } from "./pipeline-execution-contract.js";
import { applyMMESparseLocalPatches } from "./mme-local-composition.js";
import { coordinateMMECooperativeSources, verifyMMECooperativeFinalMap, validateMMECooperativePlacement } from './mme-cooperative-placement.js';
import { validateK1TerminalBinding } from './mme-k1-terminal.js';
import { validateGoalFields, validateLinearNetworks, k1BindingForDescriptor } from './mme-objective-contract.js';
import { produceGoalStructure, produceLandmarkRouteGoal, produceFungalExitGoal } from './mme-goal-structure.js';
import { verifyGoalStructure } from './mme-goal-verifier.js';
import { selectTypedNetwork, verifyTypedNetwork } from './mme-route-graph.js';
import { produceCanalFinalMap } from './mme-canal-producer.js';
import { createK1Reservation, certifyK1Result } from './mme-k1-execution.js';
import { validateCompositeResources, appendCompositeBinding } from './mme-composite.js';
import { placeCSCSources, produceCSCStructures, validateCSCRuntimeContract, validateCSCNetworkTerminals, verifyCSCStructures, cscNetworkTerminals } from './mme-csc.js';
import { admitFungalAssembly, selectFungalSource, assertFungalComposition, fungalCompositeContext, recordFungalLedger, verifyFungalAssembly, verifyW05BindingConsumption,
  screenFungalSites, fungalDecorationReservation, fungalVariant, FUNGAL_ASSEMBLY_VERSION_V2, FUNGAL_ASSEMBLY_VERSION_V3, FUNGAL_ASSEMBLY_VERSION_V4, validateFungalContract, verifyW05FinalMap } from './mme-fungal-producer.js';
import { createWriterReceipt, fungalWriterAuthority, verifyWriterExecutionReceipt, writerFail } from './mme-writer-receipt.js';
import { validateConsumerPlacement } from './mme-composite-consumer-placement.js';
import { validateThematicProfile, validateThematicTable, selectThematicStage, thematicSelectionPlan } from "./mme-thematic-stage.js";
import { assertLifecycleFloor, requireLifecycleStageTable, validateFloorStageBinding } from "./mme-floor-lifecycle.js";
import { addW03PhysicalRecovery, produceW03DirectionalRecovery, verifyW03DirectionalRecovery } from './mme-w03-directional-recovery.js';
import { generationTypeKey } from "../generation-types.js";
import { validateRouteComposition, validateRouteResources, composeMMERouteView, finalizeMMERouteComposition } from "./mme-route-composition.js";
import { largestWorldFloorRegion } from "../worldgen3/connectivity-validator.js";
import { combineSeed, stableStringify, worldGeographyDefinitionSnapshot } from "../mods3/hash.js";
import { createMapFragment, setFragmentBindings, setFragmentCollision } from "../worldgen3/map-fragment.js";
import { normalizeBinding, rotatedObjectFootprint } from "../core-visuals/bindings.js";
import { coreAdditionCompatibility } from "./mme-core-compatibility.js";
import { categoryAdditionCompatibility } from "./mme-category-compatibility.js";
import { CORE_VISUAL_LIBRARY } from "../core-visuals/catalog.js";
import { FixedWorldMap } from "../worldgen3/world-map.js";
import { compileAlgorithmPipeline, executeAlgorithmPipeline } from "./algorithm-pipeline.js";
import { executeAlgorithmKernel } from "./algorithm-kernel-runtime.js";
import { resolveKernelImplementation } from './algorithm-kernel-registry.js';
import { memoizeCatalogPreflight } from './catalog-preflight-cache.js';
import { createExecutionContext } from "./execution-context.js";
import { effectivePipelineRuntimeEnvelope } from "./pipeline-runtime-envelope.js";
import { normalizeWorldgen45Bounds } from "./canonical-window.js";
import {
  MME_EXECUTION_LIMITS,
  validateMMELocalEditMask,
  validateMMELocalEditContracts,
  canonicalMMESerialize,
  compiledDescriptorSha256,
  selectionKeySha256
} from "./mme-contract.js";
import { createMMEIdentity, snapshotMMEProfile } from "../mme-identity.js";
import {
  assertMMELandmarkEvidencePass,
  fixedBorderProtectedRouteSnapshot,
  finalizeMMELandmarkEvidence,
  placeMMELandmarks,
  validateMMEB3ProfileBundle,
  findMMELandmarkSpawn
} from "./mme-landmark-route.js";
import { assertTypedValue, cloneTypedValue, createTypedValue, isTypedValue, snapshotValue } from "./types.js";
import { researchAlgorithmFamily } from "./research-algorithm-pack.js";
import {
  deriveGeographyExpectedTopology,
  geographySemanticOwnershipMask,
  projectGeographyVisuals
} from "./geography-visual-projection.js";
import {
  projectPipelineGameplayOutput,
  resolvePipelineGameplayEndpoint
} from "./pipeline-gameplay-projection.js";
import {
  WORLDGEN45_GAMEPLAY_TELEMETRY_OPTION,
  resolveWorldgen45GameplayTelemetry
} from "./gameplay-telemetry.js";
import {
  WORLDGEN45_PSC_SOURCE_TYPE,
  consumeMaterializedStampBinding,
  forEachPlacedStampCell
} from "./pipeline-stamp-consumer.js";

import {
  validateSpatialSourceContracts, resolveSpatialRegions, applySpatialRegions,
  finalizeSpatialRegions, spatialSourceSeed, spatialHash, spatialFragmentSnapshot
} from "./mme-spatial-intent.js";

export const WORLDGEN45_GAMEPLAY_BRIDGE_VERSION = "worldgen45-gameplay-bridge-v1";
export const WORLDGEN45_GAMEPLAY_MINIMUM_BOUNDS_SIZE = 6;
export const WORLDGEN45_GAMEPLAY_INPUT_CONTRACT_VERSION = "worldgen45-gameplay-input-contract-v1";
export const WORLDGEN45_GAMEPLAY_CATALOG_ELIGIBILITY_STRATEGY = "static-structural-eligibility";

const RESOURCE_KINDS = Object.freeze(["algorithmKernel", "algorithmPipeline", "worldGeography"]);
const GAMEPLAY_BRIDGE_INPUT_TYPES = Object.freeze(["region-bounds"]);
const K1_PREPARED = Symbol('host-owned-k1-prepared');
const GAMEPLAY_CATALOG_QUALITY_SEED = 240725;
const GAMEPLAY_CATALOG_QUALITY_SEEDS = Object.freeze([GAMEPLAY_CATALOG_QUALITY_SEED, 4511]);
const GAMEPLAY_CATALOG_QUALITY_SIZE = 31;
const GROUP_ORDER = Object.freeze([
  "worldgen45-showcase",
  "worldgen45-world",
  "worldgen45-pipeline",
  "worldgen45-algorithm"
]);
const GROUP_INFO = Object.freeze({
  "worldgen45-showcase": Object.freeze({ label: "WorldGen 4.5 Showcase", shortLabel: "W45 Showcase", category: "world" }),
  "worldgen45-world": Object.freeze({ label: "WorldGen 4.5 Worlds", shortLabel: "W45 World", category: "world" }),
  "worldgen45-pipeline": Object.freeze({ label: "WorldGen 4.5 Pipelines", shortLabel: "W45 Pipeline", category: "pipeline" }),
  "worldgen45-algorithm": Object.freeze({ label: "WorldGen 4.5 Algorithms", shortLabel: "W45 Algorithm", category: "algorithm" })
});

function isPlainObject(value) {
  if (!value || typeof value !== "object") return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function stringValue(value, fallback = null) {
  return typeof value === "string" && value.length ? value : fallback;
}

function resourceLocalId(definition) {
  return String(definition?.localId || definition?.id || "").split(":").at(-1) || "unknown";
}

function outputType(port) {
  return typeof port === "string" ? port : port?.type;
}

function isRequiredPort(port) {
  return typeof port === "object" ? port.required !== false : true;
}

function bridgeCanProvidePort(port) {
  return GAMEPLAY_BRIDGE_INPUT_TYPES.includes(outputType(port));
}

export function worldgen45GameplayKernelInputContract(definition) {
  const missing = Object.entries(definition?.inputs || {})
    .filter(([, port]) => isRequiredPort(port) && !bridgeCanProvidePort(port))
    .map(([name, port]) => Object.freeze({ name, type: outputType(port) || null }));
  return Object.freeze({
    version: WORLDGEN45_GAMEPLAY_INPUT_CONTRACT_VERSION,
    pass: missing.length === 0,
    bridgeInputs: Object.freeze(Object.entries(definition?.inputs || {})
      .filter(([, port]) => isRequiredPort(port) && bridgeCanProvidePort(port))
      .map(([name, port]) => Object.freeze({ name, type: outputType(port) }))),
    missing: Object.freeze(missing)
  });
}

export function worldgen45GameplayKernelInputValues(definition, bounds, inputContract = null) {
  const contract = inputContract || worldgen45GameplayKernelInputContract(definition);
  if (!contract.pass) {
    throw new Worldgen45GameplayInputContractError(
      `playable Algorithm kernel required inputs are not bridge-satisfiable: ${contract.missing.map(input => `${input.name}:${input.type || "unknown"}`).join(", ")}`,
      { contract }
    );
  }
  return Object.freeze(Object.fromEntries(contract.bridgeInputs.map(({ name, type }) => [
    name,
    createTypedValue(type, bounds)
  ])));
}

function sortedResources(runtime, type) {
  return [...(runtime.resources.get(type)?.values() || [])]
    .sort((left, right) => String(left.id).localeCompare(String(right.id)));
}

function packFor(runtime, definition) {
  return runtime.packForDefinition(definition) || null;
}

function versionFor(runtime, definition) {
  return stringValue(definition?.version) || stringValue(packFor(runtime, definition)?.version);
}

function groupForGeography(runtime, definition) {
  const packId = String(definition?.packId || "").toLowerCase();
  return packId.includes("showcase") ? "worldgen45-showcase" : "worldgen45-world";
}

function uniqueStrings(values) {
  return Object.freeze([...new Set((values || []).filter(value => typeof value === "string" && value.length))]);
}

function internCatalogMetadataValue(pool, kind, value) {
  if (!pool || !value || typeof value !== "object") return value;
  const key = `${kind}\0${stableStringify(value)}`;
  const existing = pool.get(key);
  if (existing) return existing;
  pool.set(key, value);
  return value;
}

const GEOGRAPHY_CATALOG_DERIVED_FIELDS = new Set(["key", "id", "displayName", "sourceMetadata"]);

// Repeated synthetic rows share frozen catalog metadata while lazy reads
// materialize the same own-property surface as the eager catalog entry.
function createMetadataProfile(metadata, { geographyCatalogEntry = false, sourceMetadataProfile = null } = {}) {
  const profile = Object.assign(Object.create(null), metadata);
  Object.defineProperty(profile, "toJSON", {
    value() {
      const snapshot = {};
      for (const key of Object.keys(profile)) {
        if (geographyCatalogEntry && GEOGRAPHY_CATALOG_DERIVED_FIELDS.has(key)) continue;
        snapshot[key] = profile[key];
      }
      Object.assign(snapshot, this);
      if (geographyCatalogEntry) {
        snapshot.id = this.id;
        snapshot.key = this.key;
        snapshot.displayName = this.displayName;
        snapshot.sourceMetadata = this.sourceMetadata;
      }
      return snapshot;
    }
  });
  if (geographyCatalogEntry) {
    Object.defineProperties(profile, {
      id: {
        get() { return `worldgen45:${this.resourceKind}:${this.resourceId}`; },
        enumerable: true
      },
      key: {
        get() { return generationTypeKey({ kind: this.kind, id: this.id }); },
        enumerable: true
      },
      displayName: {
        get() { return this.name; },
        enumerable: true
      },
      sourceMetadata: {
        get() {
          return Object.freeze({
            bridgeVersion: sourceMetadataProfile.bridgeVersion,
            sourceSystem: sourceMetadataProfile.sourceSystem,
            resourceKind: sourceMetadataProfile.resourceKind,
            resourceId: this.resourceId,
            sourcePackId: sourceMetadataProfile.sourcePackId,
            sourcePackKey: sourceMetadataProfile.sourcePackKey,
            sourcePackVersion: sourceMetadataProfile.sourcePackVersion,
            resourceVersion: sourceMetadataProfile.resourceVersion,
            definitionHash: this.definitionHash
          });
        },
        enumerable: true
      }
    });
  }
  return Object.freeze(profile);
}

function geographySourceMetadataProfile(source, profiles) {
  const metadata = {};
  for (const [key, value] of Object.entries(source)) {
    if (key !== "resourceId" && key !== "definitionHash") metadata[key] = value;
  }
  const key = stableStringify(metadata);
  let profile = profiles.get(key);
  if (!profile) {
    profile = createMetadataProfile(metadata);
    profiles.set(key, profile);
  }
  return profile;
}

function sourceMetadata(runtime, definition, resourceKind) {
  const pack = packFor(runtime, definition);
  const resourceVersion = versionFor(runtime, definition);
  return Object.freeze({
    bridgeVersion: WORLDGEN45_GAMEPLAY_BRIDGE_VERSION,
    sourceSystem: "worldgen45",
    resourceKind,
    resourceId: definition.id,
    sourcePackId: definition.packId || null,
    sourcePackKey: pack?.key || null,
    sourcePackVersion: pack?.version || null,
    resourceVersion,
    definitionHash: definition.definitionHash || null
  });
}

function baseEntry(runtime, definition, {
  kind,
  group,
  resourceKind,
  family = null,
  outputPort = null,
  extraCapabilities = [],
  description = null,
  metadataPool = null,
  metadataValues = null
} = {}) {
  const groupInfo = GROUP_INFO[group] || GROUP_INFO["worldgen45-world"];
  const localId = resourceLocalId(definition);
  const id = `worldgen45:${resourceKind}:${definition.id}`;
  const pack = metadataValues ? null : packFor(runtime, definition);
  const resourceVersion = metadataValues ? metadataValues.resourceVersion : versionFor(runtime, definition);
  const name = stringValue(definition.name) || localId;
  const parameters = metadataValues?.parameters || internCatalogMetadataValue(
    metadataPool,
    "parameters",
    snapshotValue(definition.params || {}, "$worldgen45.gameplay.parameters")
  );
  const source = metadataValues ? metadataValues.sourceMetadata : sourceMetadata(runtime, definition, resourceKind);
  const tags = metadataValues?.tags || internCatalogMetadataValue(metadataPool, "tags", uniqueStrings([
    ...(Array.isArray(definition.tags) ? definition.tags : []),
    "worldgen45",
    `worldgen45:${groupInfo.category}`,
    ...(family ? [`worldgen45:family:${family}`] : [])
  ]));
  const capabilities = metadataValues?.capabilities || internCatalogMetadataValue(metadataPool, "capabilities", uniqueStrings([
    "worldgen45",
    "playable",
    resourceKind,
    ...extraCapabilities
  ]));
  return Object.freeze({
    key: generationTypeKey({ kind, id }),
    kind,
    id,
    name,
    displayName: name,
    description: stringValue(description) || stringValue(definition.description, ""),
    source: "mod3",
    sourceSystem: "worldgen45",
    sourcePackId: definition.packId || null,
    sourcePackName: metadataValues ? metadataValues.sourcePackName : pack?.manifest?.name || definition.packId || null,
    sourcePackKey: metadataValues ? metadataValues.sourcePackKey : pack?.key || null,
    sourcePackVersion: metadataValues ? metadataValues.sourcePackVersion : pack?.version || null,
    resourceVersion,
    resourceKind,
    resourceId: definition.id,
    definitionHash: definition.definitionHash || null,
    sourceMetadata: source,
    gameplayGroup: group,
    gameplayGroupLabel: groupInfo.label,
    gameplayGroupShort: groupInfo.shortLabel,
    category: groupInfo.category,
    family,
    playable: true,
    realm: definition.realm || null,
    space: definition.backend?.mode || "fixed",
    capabilities,
    tags,
    parameters,
    ...(outputPort ? { outputPort } : {})
  });
}

function diagnostic(definition, resourceKind, code, error) {
  return Object.freeze({
    kind: resourceKind === "worldGeography" ? "world-composition" : "generator",
    id: definition?.id || null,
    resourceKind,
    sourcePackId: definition?.packId || null,
    code,
    message: String(error?.message || error || code)
  });
}

function catalogGeographyStructuralEligibility(runtime, definition, root = null, eligibilityPool = null) {
  const resolvedRoot = root || staticWorldGeographyRoot(runtime, definition);
  const frame = geographyCanonicalFrame(runtime, resolvedRoot);
  const intentBounds = normalizeWorldgen45Bounds(
    resolvedRoot.settlementIntent.bounds,
    "$worldgen45.worldGeography.settlementIntent.bounds"
  );
  if (!boundsContainsNormalized(frame, intentBounds)) {
    throw new Error(`worldGeography settlement intent boundsがcanonical frame外です: ${definition.id}`);
  }
  const requestedBounds = gameplayBounds({ resourceKind: "worldGeography" }, definition, { objectiveSize: GAMEPLAY_CATALOG_QUALITY_SIZE });
  const probeBounds = fitBoundsIntoFrame(requestedBounds, frame);
  if (!probeBounds) {
    throw new Error(`worldGeography gameplay windowがcanonical frameに収まりません: ${definition.id}`);
  }
  const eligibilityKey = [
    frame.x, frame.y, frame.width, frame.height,
    probeBounds.x, probeBounds.y, probeBounds.width, probeBounds.height
  ].join(",");
  const existing = eligibilityPool?.get(eligibilityKey);
  if (existing) return existing;

  const eligibility = Object.freeze({
    version: WORLDGEN45_GAMEPLAY_QUALITY_VERSION,
    pass: true,
    reasons: Object.freeze([]),
    thresholds: WORLDGEN45_GAMEPLAY_QUALITY_BASELINE.thresholds,
    strategy: WORLDGEN45_GAMEPLAY_CATALOG_ELIGIBILITY_STRATEGY,
    certification: "runtime-requested-seed",
    runtimeQualityGateRequired: true,
    fullGeneration: false,
    probeSeed: GAMEPLAY_CATALOG_QUALITY_SEED,
    probeSeeds: GAMEPLAY_CATALOG_QUALITY_SEEDS,
    probeBounds,
    canonicalFrame: frame
  });
  eligibilityPool?.set(eligibilityKey, eligibility);
  return eligibility;
}

function catalogQualityPreflight(runtime, entry, definition, { geographyRoot = null, geographyEligibilityPool = null } = {}) {
  if (entry.resourceKind === "worldGeography") {
    // Geography catalog eligibility is intentionally structural. Full seeded
    // generation is a runtime contract and must not block every catalog rebuild.
    return catalogGeographyStructuralEligibility(runtime, definition, geographyRoot, geographyEligibilityPool);
  }
  const bounds = gameplayBounds(entry, definition, { objectiveSize: GAMEPLAY_CATALOG_QUALITY_SIZE });
  const materialized = entry.resourceKind === "algorithmKernel"
    ? runtime.materializeAlgorithmKernel(entry.resourceId)
    : runtime.materializeAlgorithmPipeline(entry.resourceId);
  // Re-resolve and compile against current resources on every rebuild. Only
  // the seeded quality execution is reused after the complete basis matches.
  const dependencies = entry.resourceKind === 'algorithmKernel' ? [materialized]
    : compileAlgorithmPipeline(adaptPipelineBounds(materialized,bounds), {
      registry:runtime.algorithmKernelRegistry, adapterRegistry:runtime.algorithmAdapterRegistry,
      resolveKernel:reference=>runtime.materializeAlgorithmKernel(reference)
    }).nodes.map(node=>({kind:node.kind,reference:node.reference,definition:node.definition}));
  const hosts = entry.resourceKind === 'algorithmKernel'
    ? [resolveKernelImplementation(runtime.algorithmKernelRegistry,materialized)]
    : dependencies.map(node=>node.kind==='kernel' ? resolveKernelImplementation(runtime.algorithmKernelRegistry,node.definition)
      : runtime.algorithmAdapterRegistry.resolve(node.reference,{required:true}));
  return memoizeCatalogPreflight(runtime, {entry,bounds,seed:GAMEPLAY_CATALOG_QUALITY_SEED,materialized,dependencies,
    quality:WORLDGEN45_GAMEPLAY_QUALITY_BASELINE,experience:WORLDGEN45_GAMEPLAY_EXPERIENCE_BASELINE}, hosts,()=>{
  const result = entry.resourceKind === "algorithmKernel"
    ? executeKernelGameplay(runtime, entry, materialized, bounds, GAMEPLAY_CATALOG_QUALITY_SEED, entry.parameters || {})
    : executePipelineGameplay(runtime, entry, materialized, bounds, GAMEPLAY_CATALOG_QUALITY_SEED, entry.parameters || {});
  return Object.freeze({
    ...result.qualityGate,
    experienceGate: result.experienceGate,
    experience: result.experience,
    probeSeed: GAMEPLAY_CATALOG_QUALITY_SEED,
    probeBounds: bounds
  });
  });
}

function geographyCatalogProjection(runtime, definition, {
  root,
  eligibility,
  group,
  metadataPool,
  sourceMetadataProfiles
}) {
  const groupInfo = GROUP_INFO[group] || GROUP_INFO["worldgen45-world"];
  const family = root.biomeArchitecture?.strategy || null;
  const pack = packFor(runtime, definition);
  const resourceVersion = versionFor(runtime, definition);
  const extraCapabilities = [root.backend.mode, "world-geography", "standard-map-adapter"];
  const source = sourceMetadata(runtime, definition, "worldGeography");
  const metadataValues = Object.freeze({
    sourceMetadata: source,
    sourcePackName: pack?.manifest?.name || definition.packId || null,
    sourcePackKey: pack?.key || null,
    sourcePackVersion: pack?.version || null,
    resourceVersion,
    parameters: internCatalogMetadataValue(
      metadataPool,
      "parameters",
      snapshotValue(definition.params || {}, "$worldgen45.gameplay.parameters")
    ),
    tags: internCatalogMetadataValue(metadataPool, "tags", uniqueStrings([
      ...(Array.isArray(definition.tags) ? definition.tags : []),
      "worldgen45",
      `worldgen45:${groupInfo.category}`,
      ...(family ? [`worldgen45:family:${family}`] : [])
    ])),
    capabilities: internCatalogMetadataValue(metadataPool, "capabilities", uniqueStrings([
      "worldgen45",
      "playable",
      "worldGeography",
      ...extraCapabilities
    ]))
  });
  const sourceProfile = geographySourceMetadataProfile(source, sourceMetadataProfiles);
  const metadata = {
    kind: "world-composition",
    description: stringValue(definition.description, ""),
    source: "mod3",
    sourceSystem: "worldgen45",
    sourcePackId: definition.packId || null,
    sourcePackName: metadataValues.sourcePackName,
    sourcePackKey: metadataValues.sourcePackKey,
    sourcePackVersion: metadataValues.sourcePackVersion,
    resourceVersion,
    resourceKind: "worldGeography",
    gameplayGroup: group,
    gameplayGroupLabel: groupInfo.label,
    gameplayGroupShort: groupInfo.shortLabel,
    category: groupInfo.category,
    family,
    playable: true,
    realm: definition.realm || null,
    space: root.backend.mode || "fixed",
    capabilities: metadataValues.capabilities,
    tags: metadataValues.tags,
    parameters: metadataValues.parameters,
    catalogEligibility: eligibility,
    qualityGate: eligibility
  };
  const name = stringValue(definition.name) || resourceLocalId(definition);
  const id = `worldgen45:worldGeography:${definition.id}`;
  return {
    definition,
    eligibility,
    group,
    family,
    extraCapabilities,
    metadataValues,
    metadata,
    sourceProfile,
    profileKey: stableStringify({ metadata, sourceProfile }),
    key: generationTypeKey({ kind: "world-composition", id }),
    kind: "world-composition",
    id,
    sourcePackId: definition.packId || null,
    name,
    resourceId: definition.id
  };
}

function geographyCatalogEntryFactory(runtime, row, profile = null) {
  const probe = runtime.gameplayCatalogMaterializationProbe;
  if (profile) {
    const factory = () => {
      runtime.recordGameplayCatalogEntryMaterialization(probe);
      const definition = factory.catalogCanonicalRow;
      const metadataProfile = factory.catalogMetadataProfile;
      const metadataValues = Object.assign(Object.create(metadataProfile), {
        resourceId: definition.id,
        definitionHash: definition.definitionHash || null
      });
      const entry = baseEntry(runtime, definition, {
        kind: metadataProfile.kind,
        group: metadataProfile.gameplayGroup,
        resourceKind: "worldGeography",
        family: metadataProfile.family,
        metadataValues
      });
      const eligibility = factory.catalogEligibility;
      const materialized = Object.freeze({ ...entry, catalogEligibility: eligibility, qualityGate: eligibility });
      if (typeof probe.afterMaterialization === "function") probe.afterMaterialization();
      return materialized;
    };
    Object.defineProperties(factory, {
      catalogCanonicalRow: { value: row.definition },
      catalogEligibility: { value: row.eligibility },
      catalogMetadataProfile: { value: profile }
    });
    return Object.freeze(factory);
  }
  const { group, family, metadataValues } = row;
  const factory = () => {
    runtime.recordGameplayCatalogEntryMaterialization(probe);
    const definition = factory.catalogCanonicalRow;
    const eligibility = factory.catalogEligibility;
    const entry = baseEntry(runtime, definition, {
      kind: "world-composition",
      group,
      resourceKind: "worldGeography",
      family,
      metadataValues
    });
    const materialized = Object.freeze({ ...entry, catalogEligibility: eligibility, qualityGate: eligibility });
    if (typeof probe.afterMaterialization === "function") probe.afterMaterialization();
    return materialized;
  };
  Object.defineProperties(factory, {
    catalogCanonicalRow: { value: row.definition },
    catalogEligibility: { value: row.eligibility },
    catalogMetadataProfile: { value: null }
  });
  return Object.freeze(factory);
}

function catalogOrderRow(entry) {
  return {
    entry,
    key: entry.key,
    kind: entry.kind,
    id: entry.id,
    sourcePackId: entry.sourcePackId || null,
    gameplayGroup: entry.gameplayGroup,
    name: entry.name
  };
}

function playableKernelOutput(definition) {
  if (definition?.raw !== true || definition?.playable !== true) return null;
  if (!worldgen45GameplayKernelInputContract(definition).pass) return null;
  const candidates = Object.entries(definition.outputs || {})
    .filter(([, port]) => outputType(port) === "tile-map")
    .sort(([left], [right]) => left.localeCompare(right));
  return candidates[0]?.[0] || null;
}

export function worldgen45GameplayPipelineInputContract(compiled) {
  const missing = [];
  const bridgeInputs = [];
  for (const node of compiled?.nodes || []) {
    const incoming = new Set((compiled.incoming?.[node.id] || []).map(edge => edge.port));
    for (const [name, port] of Object.entries(node.definition?.inputs || {})) {
      if (!isRequiredPort(port) || node.literalInputs?.[name] !== undefined || incoming.has(name)) continue;
      const pipelinePort = compiled.inputs?.[name];
      if (pipelinePort && outputType(pipelinePort) === outputType(port) && bridgeCanProvidePort(pipelinePort)) {
        bridgeInputs.push(Object.freeze({ nodeId: node.id, name, type: outputType(port) }));
      } else {
        missing.push(Object.freeze({
          nodeId: node.id,
          name,
          type: outputType(port) || null,
          pipelineInputType: pipelinePort ? outputType(pipelinePort) || null : null
        }));
      }
    }
  }
  return Object.freeze({
    version: WORLDGEN45_GAMEPLAY_INPUT_CONTRACT_VERSION,
    pass: missing.length === 0,
    bridgeInputs: Object.freeze(bridgeInputs),
    missing: Object.freeze(missing)
  });
}

function playablePipelineOutput(runtime, definition) {
  const materialized = runtime.materializeAlgorithmPipeline(definition.id);
  const compiled = compileAlgorithmPipeline(materialized, {
    registry: runtime.algorithmKernelRegistry,
    adapterRegistry: runtime.algorithmAdapterRegistry,
    resolveKernel: reference => runtime.materializeAlgorithmKernel(reference)
  });
  // WG45-PGI: one endpoint rule for every gameplay consumer.  Without a
  // gameplayProjection this is the unchanged playable tile-map kernel rule.
  const resolvedEndpoint = resolvePipelineGameplayEndpoint(materialized, compiled, `${definition.id}.gameplayProjection`);
  const playableEndpoint = resolvedEndpoint ? { name: resolvedEndpoint.outputName, node: resolvedEndpoint.node } : null;
  if (!playableEndpoint) return null;
  const inputContract = worldgen45GameplayPipelineInputContract(compiled);
  if (!inputContract.pass) {
    const error = new Error(`playable algorithmPipeline required inputs are not bridge-satisfied: ${inputContract.missing.map(input => `${input.nodeId}.${input.name}`).join(", ")}`);
    error.code = "missing-gameplay-input";
    error.details = inputContract;
    throw error;
  }
  return Object.freeze({
    outputPort: playableEndpoint.name,
    endpointNodeId: playableEndpoint.node.id,
    algorithmKind: playableEndpoint.node.definition.kind,
    family: researchAlgorithmFamily(playableEndpoint.node.definition.kind),
    canonicalStrategy: compiled.canonicalStrategy,
    inputContract,
    ...(resolvedEndpoint.projection ? { gameplayProjection: resolvedEndpoint.projection } : {})
  });
}

function qualifiedCatalogReference(definition, reference) {
  const value = typeof reference === "object" && reference !== null
    ? reference.resource
    : reference;
  const text = String(value || "");
  return text.includes(":") ? text : `${definition.packId}:${text}`;
}

function staticWorldGeographyRoot(runtime, definition) {
  definition = worldGeographyDefinitionSnapshot(definition);
  if (!isPlainObject(definition)) throw new Error("worldGeography definitionが必要です");
  const resolve = (reference, type, label) => {
    const id = qualifiedCatalogReference(definition, reference);
    const resource = runtime.resource(type, id);
    if (!resource) throw new Error(`${label}のresourceがありません: ${type}:${id}`);
    return resource.id;
  };
  if (!Array.isArray(definition.fields) || definition.fields.length < 1) {
    throw new Error("worldGeographyのenvironmental field dependencyが不足しています");
  }
  const fields = definition.fields.map((reference, index) => {
    if (!isPlainObject(reference) || reference.type !== "environmentalField") {
      throw new Error(`worldGeography.fields[${index}]はenvironmentalField typed referenceが必要です`);
    }
    const id = qualifiedCatalogReference(definition, reference);
    const resource = runtime.resource("environmentalField", id);
    if (!resource) throw new Error(`worldGeography.fields[${index}]のresourceがありません: ${id}`);
    return Object.freeze({ type: "environmentalField", resource: resource.id });
  });
  const root = {
    ...definition,
    landmass: resolve(definition.landmass, "macroLandmass", "worldGeography.landmass"),
    fields,
    architecture: resolve(definition.architecture, "worldArchitecture", "worldGeography.architecture"),
    biomeArchitecture: resolve(definition.biomeArchitecture, "biomeArchitecture", "worldGeography.biomeArchitecture"),
    ...(definition.networks === undefined
      ? {}
      : { networks: definition.networks.map((reference, index) => resolve(reference, "macroFeatureNetwork", `worldGeography.networks[${index}]`)) }),
    ...(definition.ecotones === undefined
      ? {}
      : { ecotones: definition.ecotones.map((reference, index) => resolve(reference, "ecotoneProfile", `worldGeography.ecotones[${index}]`)) })
  };
  const landmass = runtime.materializeMacroLandmass(root.landmass);
  if (!landmass?.bounds) throw new Error(`worldGeography.landmassにboundsがありません: ${root.landmass}`);
  if (landmass.packId && !landmass.packFeatures?.includes("macro-landmass-v1")) {
    throw new Error(`worldGeography.landmassがmacro-landmass-v1 featureを要求します: ${root.landmass}`);
  }
  for (const reference of root.fields) {
    const field = runtime.materializeEnvironmentalField(reference.resource);
    if (!field?.bounds) throw new Error(`worldGeography fieldにboundsがありません: ${reference.resource}`);
    if (field.packId && !field.packFeatures?.includes("environmental-fields-v1")) {
      throw new Error(`worldGeography fieldがenvironmental-fields-v1 featureを要求します: ${reference.resource}`);
    }
  }
  if (!runtime.resource("worldArchitecture", root.architecture)) {
    throw new Error(`worldGeography architectureがありません: ${root.architecture}`);
  }
  // These are definition/reference checks only. They resolve the formal
  // dependency graph without creating a seeded Geography plan or map.
  runtime.materializeBiomeArchitecture(root.biomeArchitecture);
  for (const id of root.networks || []) runtime.materializeWorldgen45Resource("macroFeatureNetwork", id);
  for (const id of root.ecotones || []) runtime.materializeEcotoneProfile(id);
  if (!isPlainObject(root.backend) || !["fixed", "chunked"].includes(root.backend.mode)) {
    throw new Error(`worldGeography backendが不正です: ${String(root.backend?.mode)}`);
  }
  const intent = root.settlementIntent;
  if (!isPlainObject(intent) || !Array.isArray(intent.anchors) || intent.anchors.length < 1) {
    throw new Error("settlementIntent anchorsを持つplayable Geographyが必要です");
  }
  if (!isPlainObject(intent.bounds)) throw new Error("settlementIntent.boundsがありません");
  normalizeWorldgen45Bounds(intent.bounds, "$worldgen45.worldGeography.settlementIntent.bounds");
  return root;
}

export function createWorldgen45GameplayCatalog(runtime) {
  const build = () => buildWorldgen45GameplayCatalog(runtime);
  return typeof runtime.withGameplayCatalogMaterializationPhase === "function"
    ? runtime.withGameplayCatalogMaterializationPhase("bridge-build", build)
    : build();
}

function buildWorldgen45GameplayCatalog(runtime) {
  const orderedRows = [];
  const geographyRows = [];
  const diagnostics = [];
  const geographyMetadataPool = new Map();
  const geographySourceMetadataProfiles = new Map();
  const geographyEligibilityPool = new Map();
  const audit = {
    algorithmKernel: { discovered: 0, playable: 0, excluded: 0 },
    algorithmPipeline: { discovered: 0, playable: 0, excluded: 0 },
    worldGeography: { discovered: 0, playable: 0, excluded: 0 },
    catalogScalability: {
      eligibilityStrategy: WORLDGEN45_GAMEPLAY_CATALOG_ELIGIBILITY_STRATEGY,
      fullGenerationDuringCatalogRebuild: 0,
      fullGeographyGenerationCount: 0,
      runtimeQualityGate: "strict-requested-seed"
    }
  };

  for (const definition of sortedResources(runtime, "algorithmKernel")) {
    audit.algorithmKernel.discovered += 1;
    const outputPort = playableKernelOutput(definition);
    if (!outputPort) {
      audit.algorithmKernel.excluded += 1;
      if (definition?.raw === true && definition?.playable === true) {
        const inputContract = worldgen45GameplayKernelInputContract(definition);
        if (!inputContract.pass) {
          diagnostics.push(diagnostic(
            definition,
            "algorithmKernel",
            "missing-gameplay-input",
            `playable Algorithm kernel required inputs are not bridge-satisfiable: ${inputContract.missing.map(input => `${input.name}:${input.type || "unknown"}`).join(", ")}`
          ));
        }
      }
      continue;
    }
    const host = runtime.algorithmKernelRegistry.resolve(definition.kind, { required: false });
    if (!host) {
      audit.algorithmKernel.excluded += 1;
      diagnostics.push(diagnostic(definition, "algorithmKernel", "missing-kernel-host", `Algorithm kernel host実装がありません: ${definition.kind}`));
      continue;
    }
    const entry = baseEntry(runtime, definition, {
      kind: "generator",
      group: "worldgen45-algorithm",
      resourceKind: "algorithmKernel",
      family: researchAlgorithmFamily(definition.kind),
      outputPort,
      extraCapabilities: ["fixed", "algorithm-kernel"]
    });
    try {
      const qualityGate = catalogQualityPreflight(runtime, entry, definition);
      if (!qualityGate.pass) throw new Error(`catalog quality preflight failed: ${qualityGate.reasons.join("; ")}`);
      audit.algorithmKernel.playable += 1;
      orderedRows.push(catalogOrderRow(Object.freeze({
        ...entry,
        inputContract: worldgen45GameplayKernelInputContract(definition),
        qualityGate
      })));
    } catch (error) {
      audit.algorithmKernel.excluded += 1;
      diagnostics.push(diagnostic(definition, "algorithmKernel", error?.code === "missing-gameplay-input" ? "missing-gameplay-input" : "quality-preflight-failure", error));
    }
  }

  for (const definition of sortedResources(runtime, "algorithmPipeline")) {
    audit.algorithmPipeline.discovered += 1;
    try {
      const output = playablePipelineOutput(runtime, definition);
      if (!output) {
        audit.algorithmPipeline.excluded += 1;
        continue;
      }
      const entry = baseEntry(runtime, definition, {
        kind: "generator",
        group: "worldgen45-pipeline",
        resourceKind: "algorithmPipeline",
        family: output.family,
        outputPort: output.outputPort,
        extraCapabilities: ["fixed", "algorithm-pipeline"],
        description: definition.description
      });
      const qualityGate = catalogQualityPreflight(runtime, {
        ...entry,
        endpointNodeId: output.endpointNodeId,
        algorithmKind: output.algorithmKind,
        canonicalStrategy: output.canonicalStrategy,
        inputContract: output.inputContract,
        ...(output.gameplayProjection ? { gameplayProjection: output.gameplayProjection } : {})
      }, definition);
      if (!qualityGate.pass) throw new Error(`catalog quality preflight failed: ${qualityGate.reasons.join("; ")}`);
      audit.algorithmPipeline.playable += 1;
      orderedRows.push(catalogOrderRow(Object.freeze({
        ...entry,
        endpointNodeId: output.endpointNodeId,
        algorithmKind: output.algorithmKind,
        canonicalStrategy: output.canonicalStrategy,
        inputContract: output.inputContract,
        ...(output.gameplayProjection ? { gameplayProjection: output.gameplayProjection } : {}),
        qualityGate
      })));
    } catch (error) {
      audit.algorithmPipeline.excluded += 1;
      const code = error?.code === "missing-gameplay-input"
        ? "missing-gameplay-input"
        : error?.code === "quality-failure"
          ? "quality-preflight-failure"
          : "invalid-playable-pipeline";
      diagnostics.push(diagnostic(definition, "algorithmPipeline", code, error));
    }
  }

  for (const definition of sortedResources(runtime, "worldGeography")) {
    audit.worldGeography.discovered += 1;
    try {
      const root = staticWorldGeographyRoot(runtime, definition);
      const group = groupForGeography(runtime, definition);
      const qualityGate = catalogGeographyStructuralEligibility(
        runtime,
        definition,
        root,
        geographyEligibilityPool
      );
      if (!qualityGate.pass) throw new Error(`catalog quality preflight failed: ${qualityGate.reasons.join("; ")}`);
      audit.worldGeography.playable += 1;
      geographyRows.push(geographyCatalogProjection(runtime, definition, {
        root,
        eligibility: qualityGate,
        group,
        metadataPool: geographyMetadataPool,
        sourceMetadataProfiles: geographySourceMetadataProfiles
      }));
    } catch (error) {
      audit.worldGeography.excluded += 1;
      const code = error?.code === "quality-degraded" || error?.code === "quality-failure"
        ? "quality-preflight-failure"
        : "invalid-playable-geography";
      diagnostics.push(diagnostic(definition, "worldGeography", code, error));
    }
  }

  const profileCounts = new Map();
  for (const row of geographyRows) profileCounts.set(row.profileKey, (profileCounts.get(row.profileKey) || 0) + 1);
  const profiles = new Map();
  for (const row of geographyRows) {
    let profile = null;
    if (profileCounts.get(row.profileKey) >= 2) {
      profile = profiles.get(row.profileKey);
      if (!profile) {
        profile = createMetadataProfile(row.metadata, {
          geographyCatalogEntry: true,
          sourceMetadataProfile: row.sourceProfile
        });
        profiles.set(row.profileKey, profile);
      }
    }
    row.factory = geographyCatalogEntryFactory(runtime, row, profile);
  }

  const rows = [...orderedRows, ...geographyRows];
  const withPhase = (phase, callback) => typeof runtime.withGameplayCatalogMaterializationPhase === "function"
    ? runtime.withGameplayCatalogMaterializationPhase(phase, callback)
    : callback();
  withPhase("sort-order", () => rows.sort((left, right) => {
    const groupDelta = GROUP_ORDER.indexOf(left.gameplayGroup ?? left.group)
      - GROUP_ORDER.indexOf(right.gameplayGroup ?? right.group);
    return groupDelta || left.name.localeCompare(right.name) || left.id.localeCompare(right.id);
  }));

  const entries = [];
  const entryMetadata = [];
  for (const row of rows) {
    const index = entries.length;
    if (row.factory) {
      Object.defineProperty(entries, String(index), {
        get: row.factory,
        enumerable: true,
        configurable: true
      });
    } else {
      Object.defineProperty(entries, String(index), {
        value: row.entry,
        writable: true,
        enumerable: true,
        configurable: true
      });
    }
    entryMetadata.push(Object.freeze({
      key: row.key,
      kind: row.kind,
      id: row.id,
      sourcePackId: row.sourcePackId || null
    }));
  }
  const frozenEntries = withPhase("freeze", () => Object.freeze(entries));
  return Object.freeze({
    entries: frozenEntries,
    entryMetadata: Object.freeze(entryMetadata),
    diagnostics: Object.freeze(diagnostics),
    audit: Object.freeze({
      version: WORLDGEN45_GAMEPLAY_BRIDGE_VERSION,
      resources: Object.freeze(Object.fromEntries(Object.entries(audit)
        .filter(([type]) => RESOURCE_KINDS.includes(type))
        .map(([type, row]) => [type, Object.freeze({ ...row })]))),
      catalogScalability: Object.freeze({ ...audit.catalogScalability }),
      totalEntries: frozenEntries.length
    })
  });
}

const GEOGRAPHY_GENERATION_ATTEMPTS = 12;
const GEOGRAPHY_REPEATED_FAILURE_LIMIT = 3;
const GEOGRAPHY_DEGRADED_REPEATED_FAILURE_LIMIT = 6;
const MIN_PLAYABLE_REGION = 12;
export const WORLDGEN45_GAMEPLAY_REPAIR_MAX_INSPECTIONS = 64;

// Quality baseline sampled from the normal Yu Sokai Action gameplay generators
// (worldgen-biomes chunked generators + world compositions) at objectiveSize=31
// and seeds 1 / 7 / 240725.  Ratios are used so the same contract applies to the
// fixed WorldGen 4.5 Geography windows.  The observed normal-game minima were:
//   floorRatio             0.227
//   largestRegionRatio     0.633
//   largestRegionAreaRatio 0.166
//   horizontal/vertical span 64 (full objective window)
//   path diameter           88
// The gameplay gate below deliberately stays far below those minima so genuine
// archipelago / island-chain / fractured-continent semantics are never forced
// into a single floor ratio, while extreme degeneration is rejected.
export const WORLDGEN45_GAMEPLAY_QUALITY_VERSION = "worldgen45-gameplay-quality-v1";
export const WORLDGEN45_GAMEPLAY_QUALITY_BASELINE = Object.freeze({
  sampledGenerators: 5,
  sampledWorldCompositions: 2,
  seeds: Object.freeze([1, 7, 240725]),
  observed: Object.freeze({
    minimumFloorRatio: 0.227,
    minimumLargestRegionRatio: 0.633,
    minimumLargestRegionAreaRatio: 0.166,
    minimumDiameter: 88
  }),
  thresholds: Object.freeze({
    // The gate is below the observed normal-game minima (0.227 / 0.166 /
    // full span / diameter 88), but a 31x31 window must still contain at
    // at least 58 floor cells and a main region covering 6% of the window.
    // This rejects the ~50-cell watershed degeneration while preserving
    // sparse, authored archipelago and island-chain semantics.
    minimumFloorAreaRatio: 0.06,
    minimumLargestRegionAreaRatio: 0.06,
    minimumLargestRegionRatio: 0.35,
    minimumSpanRatio: 0.30,
    minimumDiameterRatio: 0.35,
    maximumDeadEndRatio: 0.9,
    minimumBiomeDiversity: 1
  })
});

export const WORLDGEN45_GAMEPLAY_EXPERIENCE_VERSION = "worldgen45-gameplay-experience-v1";
export const WORLDGEN45_GAMEPLAY_EXPERIENCE_BASELINE = Object.freeze({
  topology: Object.freeze({
    minimumScore: 0.28,
    minimumSignals: 2,
    minimumLocalPatternCount: 4,
    minimumBoundaryEdgeDensity: 0.08,
    minimumBranchOrDeadEndCells: 2,
    minimumObstacleCells: 2,
    minimumCorridorRatio: 0.35,
    maximumDominantOpenAreaRatio: 0.88,
    maximumRegularityScore: 0.84
  }),
  semantic: Object.freeze({
    minimumScore: 0.24,
    minimumSignals: 2,
    minimumBiomeDiversity: 2,
    minimumInfluencedCells: 2,
    minimumSettlementAnchorCells: 2
  }),
  selection: Object.freeze({
    shortlistLimit: 16,
    axisSampleLimit: 64
  })
});

const GEOGRAPHY_ERROR_CATEGORIES = Object.freeze({
  "recoverable-generation-failure": Object.freeze({ retryable: true, label: "recoverable generation failure" }),
  "invalid-resource": Object.freeze({ retryable: false, label: "invalid resource" }),
  "contract-violation": Object.freeze({ retryable: false, label: "contract violation" }),
  "resource-missing": Object.freeze({ retryable: false, label: "resource missing" }),
  "preflight-failure": Object.freeze({ retryable: false, label: "preflight failure" }),
  "connector-failure": Object.freeze({ retryable: true, label: "connector failure" }),
  "quality-failure": Object.freeze({ retryable: true, label: "quality failure" })
});

export class Worldgen45GeographyError extends Error {
  constructor(message, {
    category = "recoverable-generation-failure",
    stage = null,
    retryable = null,
    cause = null,
    attempt = null,
    details = null
  } = {}) {
    super(String(message));
    this.name = "Worldgen45GeographyError";
    this.category = category;
    this.code = category;
    this.stage = stage;
    this.retryable = retryable === null
      ? Boolean(GEOGRAPHY_ERROR_CATEGORIES[category]?.retryable)
      : Boolean(retryable);
    this.attempt = attempt;
    this.details = details;
    if (cause !== null && cause !== undefined) this.cause = cause;
  }
}

// The same production verifier boundary used by the full Gameplay attempt.
// Tests may supply a cloned, fully executed Gameplay result after performing a
// concrete fault-injected write; they cannot substitute its expected ledger.
export function verifyMMEGameplayWriterBoundary(gameplay) {
  try {
    if (!gameplay?.world?.fragment || !gameplay.mmeWriterReceipt || !gameplay.mmeWriterAuthority || !gameplay.mmeFungalLedger) {
      writerFail('E_FINAL_OWNER', 'Gameplay writer evidence is incomplete at the final verification boundary');
    }
    return verifyWriterExecutionReceipt({ receipt: gameplay.mmeWriterReceipt, fragment: gameplay.world.fragment,
      authority: gameplay.mmeWriterAuthority, ledger: gameplay.mmeFungalLedger.ledger,
      ledgerTransfers: gameplay.mmeFungalLedger.transfers });
  } catch (error) {
    throw new Worldgen45GeographyError(`MME writer execution verification failed: ${String(error?.message || error)}`, {
      category: 'contract-violation', stage: 'mme-writer-receipt', retryable: false, cause: error });
  }
}

export class Worldgen45GameplayQualityError extends Error {
  constructor(message, { entry = null, quality = null, qualityGate = null, repairMetadata = null } = {}) {
    super(String(message));
    this.name = "Worldgen45GameplayQualityError";
    this.category = "quality-failure";
    this.code = "quality-failure";
    this.retryable = false;
    this.entry = entry;
    this.quality = quality;
    this.qualityGate = qualityGate;
    this.repairMetadata = repairMetadata;
  }
}

export class Worldgen45GameplayInputContractError extends Error {
  constructor(message, { entry = null, contract = null } = {}) {
    super(String(message));
    this.name = "Worldgen45GameplayInputContractError";
    this.category = "contract-violation";
    this.code = "missing-gameplay-input";
    this.retryable = false;
    this.entry = entry;
    this.contract = contract;
  }
}

export function classifyWorldgen45GeographyError(error, { stage = null } = {}) {
  if (error instanceof Worldgen45GeographyError) return error;
  const message = String(error?.message || error || "unknown WorldGen 4.5 Geography error");
  const combined = `${stage || ""} ${error?.stage || ""} ${message}`.toLowerCase();
  let category = "recoverable-generation-failure";
  if (error?.preflight !== undefined || /preflight|memory|work limit|上限|予算|budget/.test(combined)) {
    category = "preflight-failure";
  } else if (/worldgen 4\.5 resource|mod.*見つかりません|resource.*見つかりません|見つかりません|resource missing/.test(combined)) {
    category = "resource-missing";
  } else if (/connector|protectedconnector|bounded land-only path|secondary\.path|k2 stage|gate l \/ k2/.test(combined)) {
    category = "connector-failure";
  } else if (/quality|攻略可能|playab|repair|修復|connected floor/.test(combined)) {
    category = "quality-failure";
  } else if (/contract|契約|invalid resource|不正|一致しません|が必要です|未対応/.test(combined)) {
    category = "contract-violation";
  }
  const info = GEOGRAPHY_ERROR_CATEGORIES[category];
  return new Worldgen45GeographyError(message, {
    category,
    stage: stage || error?.stage || null,
    retryable: info?.retryable ?? false,
    cause: error,
    details: error?.preflight !== undefined ? Object.freeze({ preflight: error.preflight }) : null
  });
}

function gameplayBounds(entry, definition, options = {}) {
  const requested = options.bounds;
  if (requested) {
    const bounds = normalizeWorldgen45Bounds(requested, "$worldgen45.gameplay.bounds");
    if (bounds.width < WORLDGEN45_GAMEPLAY_MINIMUM_BOUNDS_SIZE || bounds.height < WORLDGEN45_GAMEPLAY_MINIMUM_BOUNDS_SIZE) {
      throw new Worldgen45GeographyError(
        `WorldGen 4.5 gameplay bounds must be at least ${WORLDGEN45_GAMEPLAY_MINIMUM_BOUNDS_SIZE}x${WORLDGEN45_GAMEPLAY_MINIMUM_BOUNDS_SIZE}: received ${bounds.width}x${bounds.height}`,
        { category: "contract-violation", stage: "gameplay-bounds", details: Object.freeze({ bounds, minimumSize: WORLDGEN45_GAMEPLAY_MINIMUM_BOUNDS_SIZE }) }
      );
    }
    return bounds;
  }
  const requestedSize = Math.floor(Number(options.objectiveSize) || 31);
  const width = Math.max(3, Math.min(255, options.objectiveShape?.width ?? requestedSize));
  const height = Math.max(3, Math.min(255, options.objectiveShape?.height ?? requestedSize));
  if (Math.min(width, height) < WORLDGEN45_GAMEPLAY_MINIMUM_BOUNDS_SIZE) {
    throw new Worldgen45GeographyError(
      `WorldGen 4.5 gameplay objectiveSize must be at least ${WORLDGEN45_GAMEPLAY_MINIMUM_BOUNDS_SIZE}: received ${width === height ? width : width + "x" + height}`,
      { category: "contract-violation", stage: "gameplay-bounds", details: Object.freeze({ requestedSize, minimumSize: WORLDGEN45_GAMEPLAY_MINIMUM_BOUNDS_SIZE }) }
    );
  }
  const explicitOrigin = Number.isInteger(options.originX) && Number.isInteger(options.originY);
  let originX = explicitOrigin ? options.originX : 0;
  let originY = explicitOrigin ? options.originY : 0;
  if (!explicitOrigin && entry.resourceKind === "worldGeography") {
    // Algorithm/Pipeline keep the legacy origin semantics.  World Geography
    // positions the requested window over its semantic (settlement) region so
    // the canonical window stays meaningful instead of drifting into open sea.
    const intentBounds = definition?.settlementIntent?.bounds;
    if (intentBounds) {
      const intent = normalizeWorldgen45Bounds(intentBounds, "$worldgen45.worldGeography.settlementIntent.bounds");
      originX = Math.round(intent.x + (intent.width - 1) / 2 - (width - 1) / 2);
      originY = Math.round(intent.y + (intent.height - 1) / 2 - (height - 1) / 2);
    }
  }
  return normalizeWorldgen45Bounds({
    x: originX,
    y: originY,
    width,
    height
  }, "$worldgen45.gameplay.bounds");
}

function seedValue(runtime, options) {
  const value = options.worldSeed ?? options.seed ?? runtime.resolved?.worldSeed ?? 1;
  const number = Number(value);
  if (!Number.isFinite(number)) throw new Error("WorldGen 4.5 gameplay seed\u304c\u4e0d\u6b63\u3067\u3059");
  return Math.floor(number) >>> 0;
}

function executionContext(runtime, entry, definition, bounds, seed, parameters, mode = "playable", pipelineEnvelope = null) {
  const limits = pipelineEnvelope ? effectivePipelineRuntimeEnvelope(pipelineEnvelope, {}) : null;
  return createExecutionContext({
    worldSeed: seed,
    bounds,
    canonicalCoordinates: bounds,
    regionId: entry.id,
    pipelineId: entry.id,
    nodeId: definition.id,
    definitionHash: definition.definitionHash || entry.definitionHash || definition.id,
    algorithmMode: mode,
    backend: "fixed",
    ...(limits || {}),
    params: parameters || {}
  });
}

function adaptPipelineBounds(definition, bounds) {
  return {
    ...definition,
    nodes: (definition.nodes || []).map(node => ({
      ...node,
      ...(node.inputs ? {
        inputs: Object.fromEntries(Object.entries(node.inputs).map(([port, value]) => [
          port,
          value?.type === "region-bounds" ? createTypedValue("region-bounds", bounds) : cloneTypedValue(value, { path: `$worldgen45.pipeline.${node.id}.${port}` })
        ]))
      } : {})
    }))
  };
}

export function worldgen45GameplayPipelineInputValues(definition, bounds, compiled) {
  const values = {};
  for (const [name, port] of Object.entries(compiled?.inputs || definition.inputs || {})) {
    if (outputType(port) !== "region-bounds") continue;
    for (const node of compiled?.nodes || []) {
      const nodePort = node.definition?.inputs?.[name];
      if (!nodePort || !isRequiredPort(nodePort)) continue;
      if (node.literalInputs?.[name] !== undefined) continue;
      if ((compiled.incoming?.[node.id] || []).some(edge => edge.port === name)) continue;
      values[`${node.id}.${name}`] = createTypedValue("region-bounds", bounds);
    }
  }
  return values;
}

function rasterPayload(value, fallbackBounds, path = "$worldgen45.raster", acceptedTypes = ["tile-map"]) {
  if (!isTypedValue(value) || !acceptedTypes.includes(value.type)) throw new Error(`${path}\u306f${acceptedTypes.join("/")} typed value\u304c\u5fc5\u8981\u3067\u3059`);
  const payload = value.value;
  if (!isPlainObject(payload)) throw new Error(`${path}.value\u306fobject\u304c\u5fc5\u8981\u3067\u3059`);
  const bounds = normalizeWorldgen45Bounds(payload.bounds || fallbackBounds, `${path}.value.bounds`);
  const width = Number.isInteger(payload.width) ? payload.width : bounds.width;
  const height = Number.isInteger(payload.height) ? payload.height : bounds.height;
  if (width !== bounds.width || height !== bounds.height) throw new Error(`${path}\u306ewidth/height\u3068bounds\u304c\u4e00\u81f4\u3057\u307e\u305b\u3093`);
  if (!payload.data || typeof payload.data.length !== "number" || payload.data.length !== width * height) {
    throw new Error(`${path}.value.data\u306e\u9577\u3055\u304cbounds\u3068\u4e00\u81f4\u3057\u307e\u305b\u3093`);
  }
  return Object.freeze({ bounds, width, height, data: payload.data });
}

function categoricalData(view, bounds) {
  const value = view?.biomeAssignment;
  if (!isTypedValue(value)) return null;
  const payload = value.value;
  if (!isPlainObject(payload) || !payload.data) return null;
  const sourceBounds = normalizeWorldgen45Bounds(payload.bounds || bounds, "$worldgen45.biome.bounds");
  if (sourceBounds.x !== bounds.x || sourceBounds.y !== bounds.y || sourceBounds.width !== bounds.width || sourceBounds.height !== bounds.height) return null;
  return payload.data;
}

function boundsEqual(leftValue, rightValue) {
  if (!leftValue || !rightValue) return false;
  return ["x", "y", "width", "height"].every(key => Number(leftValue[key]) === Number(rightValue[key]));
}

function unionBounds(leftValue, rightValue) {
  const left = normalizeWorldgen45Bounds(leftValue, "$worldgen45.bounds.left");
  const right = normalizeWorldgen45Bounds(rightValue, "$worldgen45.bounds.right");
  const x = Math.min(left.x, right.x);
  const y = Math.min(left.y, right.y);
  const maxX = Math.max(left.x + left.width, right.x + right.width);
  const maxY = Math.max(left.y + left.height, right.y + right.height);
  return normalizeWorldgen45Bounds({ x, y, width: maxX - x, height: maxY - y }, "$worldgen45.bounds.union");
}

function boundsContainsNormalized(outerValue, innerValue) {
  const outer = normalizeWorldgen45Bounds(outerValue, "$worldgen45.bounds.outer");
  const inner = normalizeWorldgen45Bounds(innerValue, "$worldgen45.bounds.inner");
  return inner.x >= outer.x
    && inner.y >= outer.y
    && inner.x + inner.width <= outer.x + outer.width
    && inner.y + inner.height <= outer.y + outer.height;
}

function strictIntersection(leftValue, rightValue, label) {
  const left = normalizeWorldgen45Bounds(leftValue, "$worldgen45.frame.left");
  const right = normalizeWorldgen45Bounds(rightValue, "$worldgen45.frame.right");
  const x = Math.max(left.x, right.x);
  const y = Math.max(left.y, right.y);
  const maxX = Math.min(left.x + left.width, right.x + right.width);
  const maxY = Math.min(left.y + left.height, right.y + right.height);
  if (x >= maxX || y >= maxY) {
    throw new Worldgen45GeographyError(
      `WorldGen 4.5 Geography canonical frame cannot be formed: ${label} bounds do not intersect the selected landmass`,
      { category: "contract-violation", stage: "geography-frame" }
    );
  }
  return normalizeWorldgen45Bounds({ x, y, width: maxX - x, height: maxY - y }, "$worldgen45.frame");
}

// The canonical Geography frame is the largest window every declared stage
// resource can actually materialize (landmass + environmental fields).  The
// requested gameplay window is projected into this frame deterministically;
// the canonical frame is never upscaled or tiled.
function geographyCanonicalFrame(runtime, root) {
  const landmass = runtime.materializeMacroLandmass(root.landmass);
  let frame = normalizeWorldgen45Bounds(landmass?.bounds, "$worldgen45.frame.landmass");
  for (const reference of root.fields || []) {
    const field = runtime.materializeEnvironmentalField(reference?.resource ?? reference);
    if (!field?.bounds) continue;
    frame = strictIntersection(frame, field.bounds, String(reference?.resource ?? reference));
  }
  return frame;
}

function fitBoundsIntoFrame(boundsValue, frameValue) {
  const bounds = normalizeWorldgen45Bounds(boundsValue, "$worldgen45.gameplay.requestedBounds");
  const frame = normalizeWorldgen45Bounds(frameValue, "$worldgen45.frame");
  if (bounds.width > frame.width || bounds.height > frame.height) return null;
  const x = Math.min(Math.max(bounds.x, frame.x), frame.x + frame.width - bounds.width);
  const y = Math.min(Math.max(bounds.y, frame.y), frame.y + frame.height - bounds.height);
  return normalizeWorldgen45Bounds({ x, y, width: bounds.width, height: bounds.height }, "$worldgen45.gameplay.bounds");
}

function expandBoundsWithinFrame(boundsValue, frameValue, minimumSize) {
  const bounds = normalizeWorldgen45Bounds(boundsValue, "$worldgen45.gameplay.expandBounds");
  const frame = normalizeWorldgen45Bounds(frameValue, "$worldgen45.gameplay.expandFrame");
  const width = Math.min(frame.width, Math.max(bounds.width, minimumSize));
  const height = Math.min(frame.height, Math.max(bounds.height, minimumSize));
  const preferredX = bounds.x - Math.floor((width - bounds.width) / 2);
  const preferredY = bounds.y - Math.floor((height - bounds.height) / 2);
  const minimumX = Math.max(frame.x, bounds.x + bounds.width - width);
  const maximumX = Math.min(bounds.x, frame.x + frame.width - width);
  const minimumY = Math.max(frame.y, bounds.y + bounds.height - height);
  const maximumY = Math.min(bounds.y, frame.y + frame.height - height);
  const x = Math.min(maximumX, Math.max(minimumX, preferredX));
  const y = Math.min(maximumY, Math.max(minimumY, preferredY));
  return normalizeWorldgen45Bounds({ x, y, width, height }, "$worldgen45.gameplay.expandedBounds");
}

// Candidate screening must not reject a window that the final quality gate can
// accept. Rich semantic topology remains the shortlist discriminator.
const GAMEPLAY_WINDOW_SELECTION_FLOOR_RATIO = WORLDGEN45_GAMEPLAY_QUALITY_BASELINE.thresholds.minimumFloorAreaRatio;
const GAMEPLAY_WINDOW_SELECTION_HEADROOM_RATIO = GAMEPLAY_WINDOW_SELECTION_FLOOR_RATIO + 0.04;

function gameplayWindowAxisCandidates(min, max, preferred) {
  const start = Math.ceil(min);
  const end = Math.floor(max);
  if (start > end) return [];
  const span = end - start + 1;
  const values = new Set([start, end, Math.min(end, Math.max(start, Math.round(preferred)))]);
  const sampleCount = Math.min(WORLDGEN45_GAMEPLAY_EXPERIENCE_BASELINE.selection.axisSampleLimit, span);
  if (sampleCount > 1) {
    for (let index = 0; index < sampleCount; index++) {
      values.add(Math.round(start + ((end - start) * index) / (sampleCount - 1)));
    }
  }
  return [...values].sort((left, right) => left - right);
}

function landmassScreeningIntegral(raster) {
  const width = raster.width;
  const height = raster.height;
  const stride = width + 1;
  const floor = new Uint32Array(stride * (height + 1));
  const horizontalPairs = new Uint32Array(stride * (height + 1));
  const verticalPairs = new Uint32Array(stride * (height + 1));
  for (let y = 0; y < height; y++) {
    let floorRow = 0;
    let horizontalRow = 0;
    let verticalRow = 0;
    for (let x = 0; x < width; x++) {
      const index = y * width + x;
      const currentFloor = Number(raster.data[index]) > 0 ? 1 : 0;
      floorRow += currentFloor;
      if (x > 0 && currentFloor && Number(raster.data[index - 1]) > 0) horizontalRow += 1;
      if (y > 0 && currentFloor && Number(raster.data[index - width]) > 0) verticalRow += 1;
      const prefixIndex = (y + 1) * stride + x + 1;
      floor[prefixIndex] = floor[y * stride + x + 1] + floorRow;
      horizontalPairs[prefixIndex] = horizontalPairs[y * stride + x + 1] + horizontalRow;
      verticalPairs[prefixIndex] = verticalPairs[y * stride + x + 1] + verticalRow;
    }
  }
  return Object.freeze({ width, height, stride, floor, horizontalPairs, verticalPairs });
}

function integralArea(data, stride, x0, y0, x1, y1) {
  return data[(y1 * stride) + x1]
    - data[(y0 * stride) + x1]
    - data[(y1 * stride) + x0]
    + data[(y0 * stride) + x0];
}

function rawLandmassWindowStats(raster, bounds, integral) {
  const area = bounds.width * bounds.height;
  const x0 = bounds.x - raster.bounds.x;
  const y0 = bounds.y - raster.bounds.y;
  const x1 = x0 + bounds.width;
  const y1 = y0 + bounds.height;
  const rawFloorCount = integralArea(integral.floor, integral.stride, x0, y0, x1, y1);
  const horizontalPairCount = integralArea(integral.horizontalPairs, integral.stride, x0 + 1, y0, x1, y1);
  const verticalPairCount = integralArea(integral.verticalPairs, integral.stride, x0, y0 + 1, x1, y1);
  const boundaryEdges = Math.max(0, 4 * rawFloorCount - 2 * (horizontalPairCount + verticalPairCount));
  let playableFloorCount = rawFloorCount;
  const rasterFloorAt = (localX, localY) => Number(raster.data[(y0 + localY) * raster.width + x0 + localX]) > 0;
  for (let localX = 0; localX < bounds.width; localX++) {
    if (rasterFloorAt(localX, 0)) playableFloorCount -= 1;
    if (bounds.height > 1 && rasterFloorAt(localX, bounds.height - 1)) playableFloorCount -= 1;
  }
  for (let localY = 1; localY < bounds.height - 1; localY++) {
    if (rasterFloorAt(0, localY)) playableFloorCount -= 1;
    if (bounds.width > 1 && rasterFloorAt(bounds.width - 1, localY)) playableFloorCount -= 1;
  }
  return Object.freeze({
    // FixedWorldMap closes the outer ring, so candidate viability must use
    // the interior floor count rather than landmass cells that will be walls.
    floor: playableFloorCount,
    rawFloor: rawFloorCount,
    // Connected-region work is intentionally deferred to the shortlist's
    // topology evaluation. This cheap screen uses exact floor and boundary
    // counts without allocating or flood-filling for every candidate.
    screenBoundaryDensity: roundedExperienceRatio(boundaryEdges, playableFloorCount * 4),
    // Floor coverage is a deterministic cheap proxy for open-area coverage;
    // the exact connected-region ratio is computed only for shortlist items.
    screenDominantOpenAreaRatio: roundedExperienceRatio(playableFloorCount, area)
  });
}

function rawLandmassTopologyStats(raster, bounds) {
  const area = bounds.width * bounds.height;
  const floor = new Uint8Array(area);
  for (let y = bounds.y; y < bounds.y + bounds.height; y++) {
    for (let x = bounds.x; x < bounds.x + bounds.width; x++) {
      const sourceIndex = (y - raster.bounds.y) * raster.width + x - raster.bounds.x;
      const localIndex = (y - bounds.y) * bounds.width + x - bounds.x;
      const interior = x > bounds.x && y > bounds.y
        && x < bounds.x + bounds.width - 1
        && y < bounds.y + bounds.height - 1;
      floor[localIndex] = interior && Number(raster.data[sourceIndex]) > 0 ? 1 : 0;
    }
  }
  return experienceTopologyMetrics({
    bounds,
    width: bounds.width,
    height: bounds.height,
    area,
    floorMask: floor,
    wallMask: Uint8Array.from(floor, value => value ? 0 : 1),
    biomeValues: new Int32Array(area),
    materialMask: new Uint8Array(area),
    decorationMask: new Uint8Array(area),
    landmarkMask: new Uint8Array(area),
    protectedRouteMask: new Uint8Array(area)
  });
}

function overlapArea(leftValue, rightValue) {
  const left = normalizeWorldgen45Bounds(leftValue, "$worldgen45.window.left");
  const right = normalizeWorldgen45Bounds(rightValue, "$worldgen45.window.right");
  return Math.max(0, Math.min(left.x + left.width, right.x + right.width) - Math.max(left.x, right.x))
    * Math.max(0, Math.min(left.y + left.height, right.y + right.height) - Math.max(left.y, right.y));
}

function gameplayBoundsKey(value) {
  const bounds = normalizeWorldgen45Bounds(value, "$worldgen45.window.key");
  return [bounds.x, bounds.y, bounds.width, bounds.height].join(",");
}

function geographyFailureSignature({ stage, category, bounds, reasons }) {
  return JSON.stringify({
    stage: stage || null,
    category: category || null,
    bounds: bounds ? gameplayBoundsKey(bounds) : null,
    reasons: [...(reasons || [])].map(reason => String(reason)).sort()
  });
}

function gameplayWindowSemanticIntent(root, boundsValue, intentBoundsValue) {
  // This is a bounded intent signal for candidate ordering only. The actual
  // Experience gate remains authoritative; a failed selected window is
  // excluded from deterministic retries below.
  const bounds = normalizeWorldgen45Bounds(boundsValue, "$worldgen45.window.semanticBounds");
  const intentBounds = normalizeWorldgen45Bounds(intentBoundsValue, "$worldgen45.window.semanticIntentBounds");
  const intent = isPlainObject(root?.settlementIntent) ? root.settlementIntent : null;
  const intentArea = Math.max(1, intentBounds.width * intentBounds.height);
  const overlap = overlapArea(bounds, intentBounds);
  const anchors = Array.isArray(intent?.anchors) ? intent.anchors : [];
  const anchorsInside = anchors.filter(anchor => {
    const x = Number(anchor?.x);
    const y = Number(anchor?.y);
    return Number.isFinite(x) && Number.isFinite(y)
      && x >= bounds.x
      && y >= bounds.y
      && x < bounds.x + bounds.width
      && y < bounds.y + bounds.height;
  });
  const roles = new Set(anchorsInside
    .map(anchor => typeof anchor?.role === "string" ? anchor.role : null)
    .filter(Boolean));
  const declaredSemanticStages = [
    Array.isArray(root?.fields) && root.fields.length > 0,
    Array.isArray(root?.networks) && root.networks.length > 0,
    Array.isArray(root?.ecotones) && root.ecotones.length > 0,
    typeof root?.biomeArchitecture === "string" && root.biomeArchitecture.length > 0
  ].filter(Boolean).length;
  const intentionalOpenSpace = root?.intentionalOpenSpace === true || root?.openSpaceIntent === true;
  const containsIntent = boundsContainsNormalized(bounds, intentBounds);
  const overlapRatio = +(overlap / intentArea).toFixed(4);
  const semanticSignals = [
    containsIntent,
    overlap > 0,
    anchorsInside.length >= 1,
    roles.size >= 1,
    declaredSemanticStages >= 2,
    intentionalOpenSpace
  ].filter(Boolean).length;
  const pass = intentionalOpenSpace || (
    (
      (anchorsInside.length >= 1 && declaredSemanticStages >= 1)
      || declaredSemanticStages >= 2
    )
    && overlap > 0
  );
  return Object.freeze({
    pass,
    containsIntent,
    overlapRatio,
    anchorCount: anchorsInside.length,
    roleDiversity: roles.size,
    declaredSemanticStages,
    intentionalOpenSpace,
    signalCount: semanticSignals
  });
}

function selectGameplayGeographyWindowDetailed(runtime, root, preferredBounds, frame, intentBounds, generationSeed, { excludedBounds = null } = {}) {
  const normalizedPreferredBounds = normalizeWorldgen45Bounds(preferredBounds, "$worldgen45.gameplay.preferredBounds");
  const normalizedFrame = normalizeWorldgen45Bounds(frame, "$worldgen45.gameplay.frame");
  const normalizedIntentBounds = normalizeWorldgen45Bounds(intentBounds, "$worldgen45.gameplay.intentBounds");
  const excludedWindowKeys = new Set([...(excludedBounds || [])].map(value => (
    typeof value === "string" ? value : gameplayBoundsKey(value)
  )));
  if (!boundsContainsNormalized(normalizedFrame, normalizedPreferredBounds)) {
    throw new Worldgen45GeographyError(
      "WorldGen 4.5 Geography gameplay window must fit inside its canonical frame",
      { category: "contract-violation", stage: "gameplay-window", details: Object.freeze({ preferredBounds: normalizedPreferredBounds, frame: normalizedFrame }) }
    );
  }
  if (!boundsContainsNormalized(normalizedFrame, normalizedIntentBounds)) {
    throw new Worldgen45GeographyError(
      "WorldGen 4.5 Geography settlement intent must fit inside its canonical frame",
      { category: "contract-violation", stage: "gameplay-window", details: Object.freeze({ intentBounds: normalizedIntentBounds, frame: normalizedFrame }) }
    );
  }
  const macroLandmass = runtime.createMacroLandmass(root.landmass, { worldSeed: generationSeed });
  const raster = rasterPayload(
    macroLandmass.materialize(normalizedFrame),
    normalizedFrame,
    "$worldgen45.worldGeography.gameplayWindow.landmass",
    ["binary-mask", "tile-map"]
  );
  const screeningIntegral = landmassScreeningIntegral(raster);
  const maxX = normalizedFrame.x + normalizedFrame.width - normalizedPreferredBounds.width;
  const maxY = normalizedFrame.y + normalizedFrame.height - normalizedPreferredBounds.height;
  const candidates = [];
  for (const y of gameplayWindowAxisCandidates(normalizedFrame.y, maxY, normalizedPreferredBounds.y)) {
    for (const x of gameplayWindowAxisCandidates(normalizedFrame.x, maxX, normalizedPreferredBounds.x)) {
      const bounds = normalizeWorldgen45Bounds({
        x,
        y,
        width: normalizedPreferredBounds.width,
        height: normalizedPreferredBounds.height
      }, "$worldgen45.gameplay.candidateBounds");
      const stats = rawLandmassWindowStats(raster, bounds, screeningIntegral);
      candidates.push({
        bounds,
        ...stats,
        semanticIntent: gameplayWindowSemanticIntent(root, bounds, normalizedIntentBounds),
        intentOverlap: overlapArea(bounds, normalizedIntentBounds),
        containsIntent: boundsContainsNormalized(bounds, normalizedIntentBounds),
        distance: Math.abs(bounds.x - normalizedPreferredBounds.x) + Math.abs(bounds.y - normalizedPreferredBounds.y),
        screeningScore: +(0.55 * clampExperience(stats.screenBoundaryDensity / 0.18)
          + 0.45 * clampExperience(1 - stats.screenDominantOpenAreaRatio)).toFixed(4)
      });
    }
  }
  const area = normalizedPreferredBounds.width * normalizedPreferredBounds.height;
  const minimumFloor = Math.max(MIN_PLAYABLE_REGION, Math.ceil(area * GAMEPLAY_WINDOW_SELECTION_FLOOR_RATIO));
  // The final floor threshold defines eligibility.  A small headroom band is
  // only a deterministic ordering preference for cheap candidates; it must
  // not remove sparse candidates before semantic/topology evaluation.
  const headroomFloor = Math.max(MIN_PLAYABLE_REGION, Math.ceil(area * GAMEPLAY_WINDOW_SELECTION_HEADROOM_RATIO));
  const viable = candidates.filter(candidate => !excludedWindowKeys.has(gameplayBoundsKey(candidate.bounds))
    && candidate.floor >= minimumFloor);
  if (!viable.length) return Object.freeze({
    bounds: normalizedPreferredBounds,
    metadata: Object.freeze({
      strategy: "cheap-screening-no-viable-candidate",
      candidateCount: candidates.length,
      viableCount: 0,
      excludedCandidateCount: candidates.filter(candidate => excludedWindowKeys.has(gameplayBoundsKey(candidate.bounds))).length,
      shortlistCount: 0,
      selectedTopologyScore: null,
      selectedFlatMonotone: null,
      selectedSemanticRichnessHint: false
    })
  });
  const contained = viable.filter(candidate => candidate.containsIntent);
  const pool = contained.length ? contained : viable;
  const preferredCandidate = pool.find(candidate => boundsEqual(candidate.bounds, normalizedPreferredBounds));
  pool.sort((left, right) => Number(right.floor >= headroomFloor) - Number(left.floor >= headroomFloor)
    || right.screeningScore - left.screeningScore
    || right.intentOverlap - left.intentOverlap
    || left.distance - right.distance
    || left.bounds.y - right.bounds.y
    || left.bounds.x - right.bounds.x);
  const shortlist = [];
  if (preferredCandidate) shortlist.push(preferredCandidate);
  for (const candidate of pool) {
    if (shortlist.length >= WORLDGEN45_GAMEPLAY_EXPERIENCE_BASELINE.selection.shortlistLimit) break;
    if (!shortlist.some(row => boundsEqual(row.bounds, candidate.bounds))) shortlist.push(candidate);
  }
  const scored = shortlist.map(candidate => {
    const topology = rawLandmassTopologyStats(raster, candidate.bounds);
    return {
      ...candidate,
      topology,
      // Keep the selected window close to the normal gameplay origin.  The
      // semantic stages can add barriers after this cheap probe, so distance
      // is only a deterministic tie-break cost; the preferred window is kept
      // unless it is itself flat/regular.
      richScore: +(topology.score - 0.01 * candidate.distance).toFixed(4),
      flatMonotone: topology.flatMonotone,
      regularPattern: topology.regularPattern,
      semanticRichnessHint: candidate.semanticIntent.pass
    };
  });
  scored.sort((left, right) => right.richScore - left.richScore
    || Number(left.flatMonotone) - Number(right.flatMonotone)
    || Number(left.regularPattern) - Number(right.regularPattern)
    || Number(right.containsIntent) - Number(left.containsIntent)
    || right.intentOverlap - left.intentOverlap
    || left.distance - right.distance
    || left.bounds.y - right.bounds.y
    || left.bounds.x - right.bounds.x);
  const preferredScored = scored.find(candidate => boundsEqual(candidate.bounds, normalizedPreferredBounds));
  const selected = preferredScored
    && preferredScored.floor >= headroomFloor
    && (preferredScored.semanticRichnessHint || (!preferredScored.flatMonotone && !preferredScored.regularPattern))
    ? preferredScored
    : scored[0] || preferredCandidate || pool[0];
  return Object.freeze({
    bounds: selected.bounds,
    metadata: Object.freeze({
      strategy: "cheap-screening-shortlist-topology-score",
      screeningStrategy: "integral-floor-boundary",
      candidateCount: candidates.length,
      viableCount: viable.length,
      excludedCandidateCount: candidates.filter(candidate => excludedWindowKeys.has(gameplayBoundsKey(candidate.bounds))).length,
      containedCandidateCount: contained.length,
      shortlistCount: shortlist.length,
      selectedTopologyScore: selected.richScore,
      selectedFlatMonotone: selected.flatMonotone,
      selectedRegularPattern: selected.regularPattern,
      selectedScreeningScore: selected.screeningScore,
      selectedSemanticRichnessHint: selected.semanticRichnessHint === true,
      selectedSemanticIntent: selected.semanticIntent
    })
  });
}

export function selectGameplayGeographyWindow(runtime, root, preferredBounds, frame, intentBounds, generationSeed, selectionOptions = {}) {
  return selectGameplayGeographyWindowDetailed(runtime, root, preferredBounds, frame, intentBounds, generationSeed, selectionOptions).bounds;
}

function fragmentFromRaster(raster, entry, { biomeData = null, compatibility = {} } = {}) {
  const fragment = createMapFragment(raster.bounds);
  for (let index = 0; index < raster.data.length; index++) {
    const worldX = raster.bounds.x + (index % raster.width);
    const worldY = raster.bounds.y + Math.floor(index / raster.width);
    // WorldGen 4.5 tile-map and binary landmass values use positive values
    // for passable/floor cells.  The converter owns this ABI translation.
    setFragmentCollision(fragment, worldX, worldY, Number(raster.data[index]) > 0 ? 0 : 1);
    if (biomeData && biomeData[index] !== undefined) {
      const biome = Number(biomeData[index]);
      fragment.biomeMap[index] = Number.isFinite(biome) ? Math.max(0, Math.min(0xffff, Math.floor(biome))) : 0;
    }
  }
  fragment.visualTags.add("worldgen45");
  fragment.visualTags.add(`worldgen45:${entry.resourceKind}`);
  if (entry.family) fragment.visualTags.add(`worldgen45:family:${entry.family}`);
  fragment.compatibility = {
    ...compatibility,
    worldgen45: {
      bridgeVersion: WORLDGEN45_GAMEPLAY_BRIDGE_VERSION,
      sourceSystem: "worldgen45",
      resourceKind: entry.resourceKind,
      resourceId: entry.resourceId,
      generationId: entry.id,
      generationKey: entry.key,
      family: entry.family || null,
      definitionHash: entry.definitionHash || null
    }
  };
  return fragment;
}

function mmeExactKeys(value, keys, path) {
  if (!isPlainObject(value) || stableStringify(Object.keys(value).sort()) !== stableStringify([...keys].sort())) {
    throw new TypeError(`${path}に未対応または不足したfieldがあります`);
  }
}

function mmeSourceResourceType(sourceType) {
  return sourceType === "generator" ? "generator"
    : sourceType === "catalogRecipe" ? "catalogRecipe"
      : sourceType === "algorithmPipeline" ? "algorithmPipeline" : null;
}

function mmeSourceResourceHashes(artifact) {
  return (artifact.provenance.resources || []).map(row => ({
    resourceType: row.resourceType,
    resourceId: row.resourceId,
    packVersion: row.packVersion,
    definitionHash: row.definitionHash,
    canonicalSha256: row.canonicalSha256
  })).sort((left, right) => `${left.resourceType}:${left.resourceId}`.localeCompare(`${right.resourceType}:${right.resourceId}`));
}

function mmePipelineEndpoint(definition, compiled) {
  const endpoint = resolvePipelineGameplayEndpoint(definition, compiled, `${definition?.id || "mmeProfile"}.gameplayProjection`);
  if (!endpoint) return null;
  return Object.freeze({
    outputName: endpoint.outputName,
    nodeId: endpoint.node.id,
    resourceId: null,
    ...(endpoint.projection ? { projection: endpoint.projection } : {})
  });
}

function validateMMEArtifactDependencies(runtime, artifact, admission = dependencyAdmission(runtime, artifact)) {
  const additions = admission ? [admission] : [];
  if (admission?.kind === "current-local-closure") return additions;
  for (const dependency of artifact?.provenance?.dependencyVersions || []) {
    const matches = [...(runtime.packs?.values?.() || [])].filter(pack => pack.id === dependency.packId);
    if (matches.length !== 1 || matches[0].version !== dependency.version
      || (matches[0].integrity || null) !== (dependency.integrity || null)) {
      const compatible = admission && matches.length === 1 ? { schemaVersion: "mme-closure-admission-v1", packageId: dependency.packId, recordedIntegrity: dependency.integrity, loadedIntegrity: matches[0].integrity } : matches.length === 1 ? coreAdditionCompatibility(runtime, artifact, dependency, matches[0])
        ?? categoryAdditionCompatibility(runtime, artifact, dependency, matches[0]) : null;
      if (!compatible) throw new TypeError(`mmeProfile dependency provenanceがloaded runtimeと一致しません: ${dependency.packId}`);
      additions.push(compatible);
    }
  }
  return additions;
}

export function hydrateMMEArtifact(runtime, entry, artifact) {
  return hydrateMMEArtifactBindings(runtime, entry, artifact, null);
}

export function hydrateCurrentMMEArtifact(runtime, entry, artifact, localFoundation) {
  if (!localFoundation) throw new TypeError("Current playable hydration requires a verified local foundation");
  const { resolved: _discarded, ...canonicalArtifact } = artifact;
  return hydrateMMEArtifactBindings(runtime, entry, canonicalArtifact, { kind: "current-local-closure", foundation: localFoundation });
}

function hydrateMMEArtifactBindings(runtime, entry, artifact, currentAdmission) {
  runtime.mmeContentProducers.hydrate(artifact);
  // This proof belongs only to the current synchronous hydration. Public
  // admission always validates the actual runtime/artifact; the private
  // dependency check below can reuse that result without rebuilding it.
  const foundationAdmission = currentAdmission || (artifact?.provenance?.foundation ? dependencyAdmission(runtime, artifact) : null);
  if (!foundationAdmission) verifyFoundationIdentity(runtime, artifact);
  if (Object.hasOwn(artifact?.descriptor?.bindings || {}, 'compositeRecipes')) {
    if (artifact.descriptor.schemaVersion !== 'mme-compiled-world-v2') throw new TypeError('MME composite requires v2');
    validateCompositeResources(artifact.descriptor.bindings.compositeRecipes, artifact.descriptor.bindings, runtime, artifact);
  }
  if (artifact?.descriptor?.bindings?.localSources) validateMMELocalEditContracts(artifact.descriptor.bindings.localSources);
  if (artifact?.descriptor?.bindings?.thematicStageProfile)
    validateThematicTable(artifact.descriptor.bindings.thematicStageProfile, artifact.descriptor);
  const hasResolvedBindings = artifact?.resolved
    && artifact.resolved.worldGeographyEntry
    && artifact.resolved.localSources instanceof Map
    && artifact.resolved.pipelines instanceof Map;
  if (hasResolvedBindings) return artifact;
  if (artifact?.resolved !== undefined) throw new TypeError("mmeProfile runtime bindings are incomplete");

  const descriptor = artifact?.descriptor;
  const dependencyCompatibility = validateMMEArtifactDependencies(runtime, artifact, foundationAdmission || undefined);
  if (!descriptor || descriptor.worldGeographyRef !== entry.resourceId) {
    throw new TypeError("mmeProfile cannot be rebound to the selected Geography");
  }
  const worldGeography = runtime.resource("worldGeography", descriptor.worldGeographyRef);
  const worldGeographyEntry = runtime.gameplayGenerationCatalog().find(candidate => candidate.sourceSystem === "worldgen45"
    && candidate.resourceKind === "worldGeography" && candidate.resourceId === descriptor.worldGeographyRef);
  if (!worldGeography || !worldGeographyEntry) throw new TypeError("mmeProfile Geography is unavailable in the loaded runtime");

  const pipelineRefs = new Set((descriptor.bindings?.localSources || [])
    .filter(binding => binding.sourceType === "algorithmPipeline")
    .map(binding => binding.sourceRef));
  const pipelines = new Map();
  const localSources = new Map();
  const catalog = runtime.gameplayGenerationCatalog();
  for (const pipelineRef of [...pipelineRefs].sort()) {
    const resource = runtime.resource("algorithmPipeline", pipelineRef);
    if (!resource) throw new TypeError(`mmeProfile Algorithm Pipeline is unavailable: ${pipelineRef}`);
    const materialized = runtime.materializeAlgorithmPipeline(pipelineRef);
    const compiled = compileAlgorithmPipeline(materialized, {
      registry: runtime.algorithmKernelRegistry,
      adapterRegistry: runtime.algorithmAdapterRegistry,
      resolveKernel: reference => runtime.materializeAlgorithmKernel(reference)
    });
    const inputContract = worldgen45GameplayPipelineInputContract(compiled);
    const endpoint = mmePipelineEndpoint(materialized, compiled);
    if (!endpoint && !runtime.mmeContentProducers.admitsRawPipeline(descriptor, pipelineRef, materialized, compiled)) throw new TypeError(`mmeProfile Pipeline has no playable tile-map endpoint or gameplayProjection: ${pipelineRef}`);
    const entryForPipeline = catalog.find(candidate => candidate.sourceSystem === "worldgen45"
      && candidate.resourceKind === "algorithmPipeline" && candidate.resourceId === pipelineRef);
    pipelines.set(pipelineRef, {
      pipelineRef,
      resolved: { resource },
      materialized,
      compiled,
      endpoint,
      inputContract,
      kernelResources: []
    });
    for (const binding of descriptor.bindings.localSources.filter(row => row.sourceRef === pipelineRef)) {
      localSources.set(binding.bindingId, {
        binding,
        resolved: { resource },
        materialized,
        entry: entryForPipeline
      });
    }
  }

  for (const binding of descriptor.bindings?.localSources || []) {
    if (localSources.has(binding.bindingId)) continue;
    if (binding.sourceType === WORLDGEN45_PSC_SOURCE_TYPE) {
      // WG45-PSC: data-only source; the artifact is embedded in the compiled
      // descriptor and fully preflighted here (no runtime resource, no kernel).
      const stamp = consumeMaterializedStampBinding(binding);
      localSources.set(binding.bindingId, { binding, resolved: { resource: stamp }, materialized: stamp, entry: null });
      continue;
    }
    const type = mmeSourceResourceType(binding.sourceType);
    if (!type) throw new TypeError(`mmeProfile local source type is unsupported: ${binding.sourceType}`);
    const resource = runtime.resource(type, binding.sourceRef);
    if (!resource) throw new TypeError(`mmeProfile local source is unavailable: ${binding.sourceRef}`);
    const materialized = type === "catalogRecipe"
      ? runtime.materializeCatalogRecipe(binding.sourceRef)
      : resource;
    const entryKind = binding.sourceType === "catalogRecipe" ? "catalog-recipe" : binding.sourceType;
    const sourceEntry = catalog.find(candidate => candidate.kind === entryKind
      && (candidate.resourceId === binding.sourceRef || candidate.id === binding.sourceRef));
    localSources.set(binding.bindingId, {
      binding,
      resolved: { resource },
      materialized,
      entry: sourceEntry || null
    });
  }

  return {
    ...artifact,
    resolved: {
      ownerPackId: descriptor.packageId,
      dependencyCompatibility: Object.freeze(dependencyCompatibility),
      worldGeography,
      worldGeographyEntry,
      localSources,
      pipelines,
      dependencies: new Map()
    }
  };
}

function mmePipelinePortType(port) {
  return typeof port === "string" ? port : port?.type;
}

function validateMMEPipelineInputContracts(runtime, artifact, descriptor, selectionPlan) {
  const localSources = descriptor.bindings?.localSources;
  const pipelineRows = descriptor.bindings?.pipelines;
  if (!Array.isArray(localSources) || !Array.isArray(pipelineRows)) {
    throw new TypeError("mmeProfile Pipeline binding collection is invalid");
  }
  const pipelineSources = localSources.filter(row => row.sourceType === "algorithmPipeline");
  const sourceById = new Map();
  for (const source of localSources) {
    if (!isPlainObject(source) || typeof source.bindingId !== "string" || sourceById.has(source.bindingId)) {
      throw new TypeError("mmeProfile local-source binding IDs must be unique plain descriptor entries");
    }
    sourceById.set(source.bindingId, source);
  }
  const sourceByPipelineRef = new Map();
  for (const source of pipelineSources) {
    if (sourceByPipelineRef.has(source.sourceRef)) {
      throw new TypeError(`mmeProfile Pipeline source reference is ambiguous: ${source.sourceRef}`);
    }
    sourceByPipelineRef.set(source.sourceRef, source);
  }

  const rowByPipelineRef = new Map();
  for (const [index, row] of pipelineRows.entries()) {
    mmeExactKeys(row, ["pipelineRef", "inputBindings"], `$mme.bindings.pipelines[${index}]`);
    if (rowByPipelineRef.has(row.pipelineRef) || !sourceByPipelineRef.has(row.pipelineRef)) {
      throw new TypeError(`mmeProfile Pipeline input binding is duplicate or has no local source: ${row.pipelineRef}`);
    }
    if (!isPlainObject(row.inputBindings)) throw new TypeError(`mmeProfile Pipeline inputBindings must be an object: ${row.pipelineRef}`);
    rowByPipelineRef.set(row.pipelineRef, row);
  }

  const dependenciesBySource = new Map(pipelineSources.map(source => [source.bindingId, []]));
  const contractsBySource = new Map();
  for (const source of pipelineSources) {
    const pipeline = artifact.resolved.pipelines?.get(source.sourceRef);
    const resolvedSource = artifact.resolved.localSources.get(source.bindingId);
    if (!pipeline?.compiled || !pipeline.materialized
      || pipeline.resolved?.resource !== resolvedSource?.resolved?.resource
      || runtime.resource("algorithmPipeline", source.sourceRef) !== pipeline.resolved.resource) {
      throw new TypeError(`mmeProfile resolved Pipeline does not match its loaded source: ${source.sourceRef}`);
    }

    const contract = pipeline.inputContract || worldgen45GameplayPipelineInputContract(pipeline.compiled);
    const row = rowByPipelineRef.get(source.sourceRef);
    const inputBindings = row?.inputBindings || {};
    const defaults = worldgen45GameplayPipelineInputValues(pipeline.materialized, selectionPlan.bounds, pipeline.compiled);
    const targetSet = new Set();
    for (const [target, typedSource] of Object.entries(inputBindings)) {
      const targetMatch = /^([a-z0-9][a-z0-9_-]{0,63})\.([a-z0-9][a-z0-9_-]{0,63})$/.exec(target);
      if (!targetMatch) throw new TypeError(`mmeProfile Pipeline target must be a canonical node.port key: ${target}`);
      const [, nodeId, portName] = targetMatch;
      const node = pipeline.compiled.nodes.find(candidate => candidate.id === nodeId);
      const port = node?.definition?.inputs?.[portName];
      const required = contract.missing.filter(item => item.nodeId === nodeId && item.name === portName);
      const inputType = mmePipelinePortType(port);
      if (!port || required.length !== 1 || targetSet.has(target) || required[0].type !== inputType) {
        throw new TypeError(`mmeProfile Pipeline target is not one exact required missing port: ${source.sourceRef}.${target}`);
      }
      targetSet.add(target);
      mmeExactKeys(typedSource, ["type", "source"], `$mme.pipelineBindings.${source.sourceRef}.${target}`);
      if (typedSource.type !== inputType) {
        throw new TypeError(`mmeProfile Pipeline input type must exactly match ${source.sourceRef}.${target}`);
      }

      const sourceMatch = /^([a-z0-9][a-z0-9-]*)\.([a-z0-9][a-z0-9_-]{0,63})$/.exec(typedSource.source || "");
      if (!sourceMatch) throw new TypeError(`mmeProfile Pipeline source must be a canonical bindingId.outputPort: ${typedSource.source}`);
      const [, sourceBindingId, outputName] = sourceMatch;
      const sourceBinding = sourceById.get(sourceBindingId);
      const sourcePipeline = sourceBinding?.sourceType === "algorithmPipeline"
        ? artifact.resolved.pipelines?.get(sourceBinding.sourceRef) : null;
      const outputContract = sourcePipeline?.compiled?.outputs?.[outputName];
      if (!sourceBinding || sourceBinding.sourceType !== "algorithmPipeline" || !outputContract?.port) {
        throw new TypeError(`mmeProfile Pipeline source binding/output is not declared: ${typedSource.source}`);
      }
      if (outputContract.port.type !== typedSource.type) {
        throw new TypeError(`mmeProfile Pipeline output type must exactly match ${typedSource.source}`);
      }
      if (sourceBindingId === source.bindingId) {
        throw new TypeError(`mmeProfile Pipeline self-reference is not allowed: ${source.bindingId}`);
      }
      dependenciesBySource.get(source.bindingId).push(sourceBindingId);
    }

    for (const required of contract.missing) {
      const target = `${required.nodeId}.${required.name}`;
      const defaultValue = defaults[target];
      if (targetSet.has(target)) continue;
      if (defaultValue && isTypedValue(defaultValue) && defaultValue.type === required.type) continue;
      throw new TypeError(`mmeProfile Pipeline required input has no canonical binding: ${source.sourceRef}.${target}`);
    }
    contractsBySource.set(source.bindingId, Object.freeze({ pipeline, inputBindings }));
  }

  const visiting = new Set();
  const visited = new Set();
  const visit = sourceId => {
    if (visiting.has(sourceId)) throw new TypeError(`mmeProfile Pipeline source cycle is not allowed: ${sourceId}`);
    if (visited.has(sourceId)) return;
    visiting.add(sourceId);
    for (const dependencyId of dependenciesBySource.get(sourceId) || []) visit(dependencyId);
    visiting.delete(sourceId);
    visited.add(sourceId);
  };
  for (const source of pipelineSources) visit(source.bindingId);
  return contractsBySource;
}

function validateMMEGameplaySelection(runtime, entry, value, seed, requestedBounds, currentScope) {
  if (value === undefined || value === null) return null;
  mmeExactKeys(value, ["artifact", "selectionPlan"], "$options.mmeProfile");
  const selectionPlan = value.selectionPlan;
  const currentAdmission = currentScope === undefined ? null : currentPlayableArtifactAdmission(runtime, value.artifact, currentScope);
  const artifact = currentAdmission ? hydrateCurrentMMEArtifact(runtime, entry, value.artifact, currentAdmission.foundation)
    : hydrateMMEArtifact(runtime, entry, value.artifact);
  const descriptor = artifact?.descriptor;
  let actualDescriptorHash;
  let actualSelectionKey;
  try {
    actualDescriptorHash = compiledDescriptorSha256(descriptor);
    actualSelectionKey = selectionKeySha256(selectionPlan);
  } catch (error) {
    throw new TypeError(`mmeProfile canonical hash input is invalid: ${String(error?.message || error)}`);
  }
  if (!/^[a-f0-9]{64}$/.test(artifact?.provenance?.compiledDescriptorSha256 || "")
    || artifact.provenance.compiledDescriptorSha256 !== actualDescriptorHash) {
    throw new TypeError("mmeProfile compiled descriptor SHA-256 mismatch");
  }
  if (typeof selectionPlan?.selectionKey !== "string" || selectionPlan.selectionKey !== actualSelectionKey) {
    throw new TypeError("mmeProfile selectionKey SHA-256 mismatch");
  }
  if (!((descriptor?.schemaVersion === "mme-compiled-world-v1" && artifact.provenance?.compilerVersion === "mme-compiler-v1")
      || (descriptor?.schemaVersion === "mme-compiled-world-v2" && artifact.provenance?.compilerVersion === "mme-compiler-v2"))
    || !/^[a-f0-9]{64}$/.test(artifact.provenance?.authoringDefinitionSha256 || "")
    || artifact.serializedDescriptor !== canonicalMMESerialize(descriptor)) {
    throw new TypeError("mmeProfile B1 compiled descriptor schema/provenance is invalid");
  }
  if (entry.resourceKind !== "worldGeography"
    || descriptor.generation?.kind !== "world-composition"
    || descriptor.generation?.catalogResourceKind !== "worldGeography"
    || descriptor.worldGeographyRef !== entry.resourceId
    || descriptor.generation?.catalogResourceId !== entry.resourceId
    || descriptor.identity?.logicalWorldId !== descriptor.logicalWorldId
    || descriptor.identity?.authoringDefinitionHash !== artifact.provenance.authoringDefinitionSha256
    || descriptor.provenance?.worldGeographyDefinitionHash !== entry.definitionHash
    || artifact.resolved?.worldGeographyEntry?.resourceId !== entry.resourceId
    || artifact.resolved?.worldGeography !== runtime.resource("worldGeography", entry.resourceId)) {
    throw new TypeError("mmeProfileのGeography identity/provenanceが選択済みcatalog entryと一致しません");
  }
  if (!Array.isArray(descriptor.bindings?.localSources)
    || descriptor.bindings.localSources.length > MME_EXECUTION_LIMITS.maxLocalSources
    || !(artifact.resolved?.localSources instanceof Map)) {
    throw new TypeError("mmeProfile local-source collectionがB2 host limitを超えるかresolvedではありません");
  }
  validateMMEArtifactDependencies(runtime, artifact, currentAdmission || undefined);
  for (const binding of descriptor.bindings.localSources) {
    const resolved = artifact.resolved.localSources.get(binding.bindingId);
    if (binding.sourceType === WORLDGEN45_PSC_SOURCE_TYPE) {
      const stamp = consumeMaterializedStampBinding(binding);
      if (!resolved || resolved.binding?.sourceType !== binding.sourceType || resolved.binding?.sourceRef !== binding.sourceRef
        || resolved.resolved?.resource?.identityKey !== stamp.identityKey) {
        throw new TypeError(`mmeProfile materialized stamp bindingがcompiled descriptorと一致しません: ${binding.bindingId}`);
      }
      continue;
    }
    const type = mmeSourceResourceType(binding.sourceType);
    if (!type || !resolved || resolved.binding?.sourceType !== binding.sourceType
      || resolved.binding?.sourceRef !== binding.sourceRef
      || runtime.resource(type, binding.sourceRef) !== resolved.resolved?.resource) {
      throw new TypeError(`mmeProfile local-source bindingがloaded runtimeと一致しません: ${binding.bindingId}`);
    }
  }
  for (const [type, reference] of [["visualScene", descriptor.bindings.visualSceneRef], ["audioScene", descriptor.bindings.audioSceneRef]]) {
    if (reference && !runtime.resource(type, reference)) throw new TypeError(`mmeProfile ${type} referenceがloaded runtimeにありません: ${reference}`);
  }
  validateMMEB3ProfileBundle(descriptor.bindings);
  mmeExactKeys(selectionPlan, [
    "schemaVersion", "logicalWorldId", "authoringDefinitionHash", "seed", "bounds",
    "worldGeographyRef", "worldGeographyDefinitionHash", "candidates", "sourceResourceHashes", "selectionKey"
  ], "$options.mmeProfile.selectionPlan");
  if (!selectionPlan || selectionPlan.schemaVersion !== "mme-local-source-selection-v1"
    || selectionPlan.logicalWorldId !== descriptor.logicalWorldId
    || selectionPlan.authoringDefinitionHash !== descriptor.identity.authoringDefinitionHash
    || selectionPlan.worldGeographyRef !== descriptor.worldGeographyRef
    || selectionPlan.worldGeographyDefinitionHash !== descriptor.provenance.worldGeographyDefinitionHash
    || selectionPlan.seed !== (Math.floor(Number(seed)) >>> 0)
    || !boundsEqual(selectionPlan.bounds, requestedBounds)) {
    throw new TypeError("mmeProfile B1 local-source selection planがseed/bounds/descriptorと一致しません");
  }
  const candidates = descriptor.bindings.localSources.map(binding => ({
    bindingId: binding.bindingId,
    sourceType: binding.sourceType,
    sourceRef: binding.sourceRef
  })).sort((left, right) => left.bindingId.localeCompare(right.bindingId));
  if (stableStringify(selectionPlan.candidates) !== stableStringify(candidates)
    || stableStringify(selectionPlan.sourceResourceHashes) !== stableStringify(mmeSourceResourceHashes(artifact))) {
    throw new TypeError("mmeProfile selection plan source candidates/provenanceがcompiled artifactと一致しません");
  }
  if (descriptor.schemaVersion === "mme-compiled-world-v2") {
    const hasK1 = Object.hasOwn(descriptor.bindings, 'k1TerminalBinding');
    const hasSpatial = Object.hasOwn(descriptor.bindings, 'spatialIntent');
    const hasGoal = Object.hasOwn(descriptor.bindings, 'goalBinding');
    if (!hasK1 && !hasSpatial && !hasGoal) throw new TypeError('MME v2 requires a typed binding');
    if (hasK1) validateK1TerminalBinding(descriptor.bindings.k1TerminalBinding);
    runtime.mmeContentProducers.validate(descriptor);
    if (descriptor.bindings.geographyStructure) validateGeographyStructureResources(descriptor.bindings.geographyStructure,
      runtime.materializeWorldGeography(descriptor.worldGeographyRef), runtime);
    validateGoalFields(descriptor.bindings);
    if (Object.hasOwn(descriptor.bindings, 'linearNetworks')) validateLinearNetworks(descriptor.bindings.linearNetworks);
    if (hasGoal && descriptor.bindings.goalBinding.entry.kind === 'k1-bank-path-offset') validateK1TerminalBinding(k1BindingForDescriptor(descriptor));
    const hasStructures = Object.hasOwn(descriptor.bindings, 'structuralContract');
    if (hasStructures) { validateCSCRuntimeContract(descriptor, runtime); validateCSCNetworkTerminals(descriptor.bindings.structuralContract, descriptor.bindings.linearNetworks); }
    if (Object.hasOwn(descriptor.bindings, 'fungalContract')) {
      if (!Object.hasOwn(descriptor.bindings, 'fungalAssembly')) throw new TypeError('MME fungalContract requires its pinned fungalAssembly');
      validateFungalContract(descriptor.bindings.fungalContract);
    }
    if (Object.hasOwn(descriptor.bindings, 'fungalAssembly')) admitFungalAssembly(descriptor, runtime);
    if (Object.hasOwn(descriptor.bindings, 'compositeConsumerPlacement')) validateConsumerPlacement(descriptor.bindings.compositeConsumerPlacement, descriptor.bindings);
    // 11.4 refuge terminals or 11.6 CSC door terminals; mixed sets fail closed.
    const doorIds = new Set(hasStructures ? descriptor.bindings.structuralContract.doors.map(d => d.id) : []);
    const cscTerminals = Object.hasOwn(descriptor.bindings, 'linearNetworks') && descriptor.bindings.linearNetworks.every(n => n.nodes.every(node => doorIds.has(node.terminal)));
    if (Object.hasOwn(descriptor.bindings, 'linearNetworks') && (!hasGoal || (!cscTerminals && descriptor.bindings.goalBinding.target.kind !== 'refuge'))) {
      const error = new Error('Typed network requires its actual refuge objective or CSC door terminals'); error.code = 'E_NETWORK_GRAPH'; throw error;
    }
    mmeExactKeys(descriptor, ["schemaVersion", "logicalWorldId", "packageId", "generation", "worldGeographyRef", "bindings", "experienceProfile", "identity", "provenance"], "$mme.v2.descriptor");
    mmeExactKeys(descriptor.bindings, ["localSources", "pipelines", "landmarkPolicy", "visualSceneRef", "atmosphereProfileId", "audioSceneRef", "explorationProfile", "depthProfile", "costTier", ...(hasSpatial ? ['spatialIntent'] : []), ...(hasK1 ? ['k1TerminalBinding'] : []), ...['goalBinding', 'goalRegions', 'linearNetworks', 'experiencePredicates', 'structuralContract', 'fungalAssembly', 'fungalContract', 'compositeConsumerPlacement', 'runLifecycle', 'floorStage', ...runtime.mmeContentProducers.bindingKeys, 'geographyStructure'].filter(key => Object.hasOwn(descriptor.bindings, key)), ...(Object.hasOwn(descriptor.bindings, "routeComposition") ? ["routeComposition"] : []), ...(Object.hasOwn(descriptor.bindings, "thematicStageProfile") ? ["thematicStageProfile"] : []), ...(Object.hasOwn(descriptor.bindings, 'compositeRecipes') ? ['compositeRecipes'] : [])], "$mme.v2.bindings");
    if (Object.hasOwn(descriptor.bindings, "thematicStageProfile")) {
      const t = validateThematicTable(descriptor.bindings.thematicStageProfile, descriptor);
      validateThematicProfile(t.profile, { ...descriptor.bindings, schemaVersion: "mme-logical-world-authoring-v2", localSourceBindings: descriptor.bindings.localSources });
    }
    // MEX-11.8: a lifecycle root must carry its compiled Floor Stage table;
    // only a selected Stage leaf carries floorStage.
    if (Object.hasOwn(descriptor.bindings, "floorStage")) {
      validateFloorStageBinding(descriptor.bindings.floorStage);
      if (!Object.hasOwn(descriptor.bindings, "runLifecycle") || Object.hasOwn(descriptor.bindings, "thematicStageProfile")) {
        const error = new TypeError("floorStage is a lifecycle Stage leaf binding"); error.code = "E_STAGE_REQUIRED"; throw error;
      }
    } else if (Object.hasOwn(descriptor.bindings, "runLifecycle")) requireLifecycleStageTable(descriptor);
    if (Object.hasOwn(descriptor.bindings, "routeComposition")) {
      validateRouteComposition(descriptor.bindings.routeComposition, descriptor.bindings);
      validateRouteResources(descriptor.bindings.routeComposition, runtime.materializeWorldGeography(descriptor.worldGeographyRef), runtime);
    }
    mmeExactKeys(descriptor.provenance, ["compilerVersion", "sourceCatalogVersion", "worldGeographyDefinitionHash", "algorithmRefs", ...(hasSpatial ? ['localSourceDefinitionHash'] : [])], "$mme.v2.provenance");
    if (descriptor.provenance.compilerVersion !== "mme-compiler-v2") throw new TypeError("MME v2 compiler provenance version mismatch");
    if (hasSpatial) {
      if (!/^[a-f0-9]{64}$/.test(descriptor.provenance?.localSourceDefinitionHash || "")) throw new TypeError("MME spatial local source seed basis missing");
      validateSpatialSourceContracts(descriptor.bindings.spatialIntent, descriptor.bindings.localSources, runtime);
    }
    if (selectionPlan.bounds.width * selectionPlan.bounds.height > 4096) throw new RangeError("MME spatial map budget exceeded");
  } else if (['k1TerminalBinding', 'spatialIntent', 'routeComposition', 'thematicStageProfile', 'compositeRecipes', 'goalBinding', 'goalRegions', 'linearNetworks', 'experiencePredicates', 'structuralContract', 'fungalAssembly', 'fungalContract', 'compositeConsumerPlacement', 'runLifecycle', 'floorStage'].some(key => Object.hasOwn(descriptor.bindings, key))) throw new TypeError("MME v2 contract cannot leak into v1 profile");
  const pipelineContracts = validateMMEPipelineInputContracts(runtime, artifact, descriptor, selectionPlan);
  return Object.freeze({ artifact, descriptor, selectionPlan, pipelineContracts });
}

function normalizeMMELocalPatchSpec(binding, canonicalBounds) {
  const path = `$mme.bindings.${binding.bindingId}`;
  if (!isPlainObject(binding.scope) || Object.keys(binding.scope).some(key => key !== "bounds")) {
    throw new TypeError(`${path}.scope contains an unsupported field`);
  }
  if (!Object.hasOwn(binding.scope, "bounds")) {
    mmeExactKeys(binding.patchPolicy, [], `${path}.patchPolicy`);
    return null;
  }
  mmeExactKeys(binding.scope, ["bounds"], `${path}.scope`);
  const bounds = normalizeWorldgen45Bounds(binding.scope.bounds, `${path}.scope.bounds`);
  if (bounds.width < MME_EXECUTION_LIMITS.minPatchDimension || bounds.height < MME_EXECUTION_LIMITS.minPatchDimension) {
    throw new RangeError(`${path} patch bounds must leave a one-cell Geography seam guard`);
  }
  if (bounds.width * bounds.height > MME_EXECUTION_LIMITS.maxPatchCells) {
    throw new RangeError(`${path} patch area exceeds the finite B2 limit (${MME_EXECUTION_LIMITS.maxPatchCells})`);
  }
  if (bounds.x < canonicalBounds.x || bounds.y < canonicalBounds.y
    || bounds.x + bounds.width > canonicalBounds.x + canonicalBounds.width
    || bounds.y + bounds.height > canonicalBounds.y + canonicalBounds.height) {
    throw new RangeError(`${path} absolute patch bounds must fit inside Geography canonical bounds`);
  }
  mmeExactKeys(binding.patchPolicy, ["collisionAuthority", "maxPatchCells", ...(Object.hasOwn(binding.patchPolicy, "editMask") ? ["editMask"] : []),
    ...(Object.hasOwn(binding.patchPolicy, "cooperativePlacement") ? ["cooperativePlacement"] : [])], `${path}.patchPolicy`);
  if (binding.patchPolicy.cooperativePlacement !== undefined) validateMMECooperativePlacement(binding.patchPolicy.cooperativePlacement, binding);
  validateMMELocalEditMask(binding.patchPolicy, bounds);
  const { collisionAuthority, maxPatchCells } = binding.patchPolicy;
  if (!["geography", "local-source"].includes(collisionAuthority)
    || !Number.isInteger(maxPatchCells) || maxPatchCells < 1 || maxPatchCells > MME_EXECUTION_LIMITS.maxPatchCells
    || bounds.width * bounds.height > maxPatchCells) {
    throw new TypeError(`${path}.patchPolicy must declare bounded collisionAuthority and maxPatchCells`);
  }
  return Object.freeze({ bounds, collisionAuthority, maxPatchCells });
}

function assertMMELocalSourceFragment(fragment, bounds, path) {
  if (!fragment || !boundsEqual(fragment.bounds, bounds)) throw new TypeError(`${path} MapFragment must use its exact absolute patch bounds`);
  const area = bounds.width * bounds.height;
  for (const [field, Type] of [
    ["floorMask", Uint8Array], ["wallMask", Uint8Array], ["objectCollisionMask", Uint8Array],
    ["floorMaterialMap", Uint16Array], ["wallMaterialMap", Uint16Array],
    ["objectMap", Uint16Array], ["decorationMap", Uint16Array]
  ]) {
    if (!(fragment[field] instanceof Type) || fragment[field].length !== area) throw new TypeError(`${path}.${field} must be a bounded typed array`);
  }
  for (const field of ["floorBindings", "wallBindings", "objectBindings", "decorationBindings"]) {
    if (!Array.isArray(fragment[field])) throw new TypeError(`${path}.${field} binding table is invalid`);
  }
  for (let index = 0; index < area; index++) {
    if (![0, 1].includes(fragment.floorMask[index]) || ![0, 1].includes(fragment.wallMask[index])
      || ![0, 1].includes(fragment.objectCollisionMask[index])) {
      throw new TypeError(`${path} collision masks must contain only 0/1 values`);
    }
    if (fragment.floorMask[index] && fragment.wallMask[index]) throw new TypeError(`${path} has contradictory floor/wall output at cell ${index}`);
    if (fragment.floorMaterialMap[index] && !fragment.floorBindings[fragment.floorMaterialMap[index]]) throw new TypeError(`${path} floor binding is missing at cell ${index}`);
    if (fragment.wallMaterialMap[index] && !fragment.wallBindings[fragment.wallMaterialMap[index]]) throw new TypeError(`${path} wall binding is missing at cell ${index}`);
    if (fragment.objectMap[index] && !fragment.objectBindings[fragment.objectMap[index]]) throw new TypeError(`${path} object binding is missing at cell ${index}`);
    if (fragment.decorationMap[index] && !fragment.decorationBindings[fragment.decorationMap[index]]) throw new TypeError(`${path} decoration binding is missing at cell ${index}`);
  }
  return fragment;
}

function mmePipelineInputValues(profile, binding, pipelineBounds, outputsByBindingId) {
  const { artifact } = profile;
  const pipeline = artifact.resolved.pipelines?.get(binding.sourceRef);
  if (!pipeline?.compiled || !pipeline.materialized) throw new TypeError(`resolved Pipeline is missing: ${binding.sourceRef}`);
  const values = worldgen45GameplayPipelineInputValues(pipeline.materialized, pipelineBounds, pipeline.compiled);
  const pipelineContract = profile.pipelineContracts?.get(binding.bindingId);
  if (!pipelineContract || pipelineContract.pipeline !== pipeline) {
    throw new TypeError(`resolved Pipeline input contract was not validated: ${binding.sourceRef}`);
  }
  const explicit = {};
  for (const [target, source] of Object.entries(pipelineContract.inputBindings)) {
    const targetMatch = /^([a-z0-9][a-z0-9_-]{0,63})\.([a-z0-9][a-z0-9_-]{0,63})$/.exec(target);
    if (!targetMatch) throw new TypeError(`typed Pipeline target is not a canonical node.port key: ${target}`);
    const [, nodeId, portName] = targetMatch;
    const node = pipeline.compiled.nodes.find(candidate => candidate.id === nodeId);
    const port = node?.definition?.inputs?.[portName];
    const required = pipeline.inputContract?.missing?.filter(row => row.nodeId === nodeId && row.name === portName) || [];
    if (!port || required.length !== 1 || mmePipelinePortType(port) !== source.type || required[0].type !== source.type) {
      throw new TypeError(`typed Pipeline target is not an exact required input: ${binding.sourceRef}.${target}`);
    }
    const sourceMatch = /^([a-z0-9][a-z0-9-]*)\.([a-z0-9][a-z0-9_-]{0,63})$/.exec(source.source || "");
    if (!sourceMatch) throw new TypeError(`typed Pipeline source is malformed: ${source.source}`);
    const [, sourceBindingId, outputName] = sourceMatch;
    const sourceBinding = profile.descriptor.bindings.localSources.find(row => row.bindingId === sourceBindingId);
    const sourcePipeline = sourceBinding?.sourceType === "algorithmPipeline"
      ? artifact.resolved.pipelines?.get(sourceBinding.sourceRef) : null;
    const outputContract = sourcePipeline?.compiled?.outputs?.[outputName];
    const outputs = outputsByBindingId[sourceBindingId];
    if (!sourceBinding || sourceBinding.sourceType !== "algorithmPipeline"
      || !outputContract?.port || outputContract.port.type !== source.type
      || !isPlainObject(outputs) || !Object.hasOwn(outputs, outputName)) {
      throw new TypeError(`typed Pipeline output is unresolved: ${source.source}`);
    }
    const output = outputs[outputName];
    if (!isTypedValue(output) || output.type !== source.type) {
      throw new TypeError(`typed Pipeline output has an unexpected exact type: ${source.source}`);
    }
    assertTypedValue(output, source.type, { path: `$mme.pipelineBindings.${binding.sourceRef}.${target}` });
    explicit[target] = cloneTypedValue(output, { path: `$mme.pipelineBindings.${binding.sourceRef}.${target}` });
  }
  for (const required of pipeline.inputContract?.missing || []) {
    const target = `${required.nodeId}.${required.name}`;
    if (!Object.hasOwn(values, target) && !Object.hasOwn(explicit, target)) {
      throw new TypeError(`required Pipeline input is not supplied at execution: ${binding.sourceRef}.${target}`);
    }
  }
  return { ...values, ...explicit };
}

function localSourceSeed(profile, binding, sourceProof, bounds) {
  if (profile.descriptor.identity.generationIdentity) {
    const source = profile.artifact.provenance.foundation.closure.resources.find(row => row.resourceId === binding.sourceRef && row.resourceType === mmeSourceResourceType(binding.sourceType));
    if (!source?.generationSha256) throw new TypeError('Semantic source identity is missing');
    return combineSeed(profile.selectionPlan.seed, generationVersionForContract(profile.artifact.provenance.foundation.generationBasis.contract), profile.generationSeedBasis || profile.descriptor.identity.generationIdentity,
      source.generationSha256, binding.bindingId, stableStringify(bounds));
  }
  if (profile.descriptor.bindings.spatialIntent) return spatialSourceSeed(profile, binding, sourceProof, bounds);
  const sourceHash = sourceProof?.definitionHash || sourceProof?.canonicalSha256;
  if (!/^[a-f0-9]{64}$/.test(sourceHash || "")) throw new TypeError(`MME local source hash is missing: ${binding.sourceRef}`);
  // MEX-11.8: every Floor Stage of one lifecycle World samples the same local
  // field (root authoring basis); the Stage changes it only through its typed
  // physical recipe, never by a hidden per-leaf reseed.
  const basis = profile.descriptor.bindings.floorStage ? profile.stageSeedBasis : profile.descriptor.identity.authoringDefinitionHash;
  if (!/^[a-f0-9]{64}$/.test(basis || "")) throw new TypeError("MME Floor Stage local source seed basis is missing");
  return combineSeed(profile.selectionPlan.seed, "mme-local-source-v1",
    basis, sourceHash, binding.bindingId, stableStringify(bounds));
}

// WG45-PSC: a placed materialized stamp becomes a MapFragment over its exact
// patch bounds.  Stamp cells carry their projected floor / wall role; patch
// cells outside the placed stamp stay empty (no collision source), which the
// existing assembly already skips.  Translation only; nothing is executed.
function materializedStampFragment(stamp, binding, patchBounds) {
  const fragment = createMapFragment(patchBounds);
  forEachPlacedStampCell(stamp.decoded, stamp.placed, (worldX, worldY, role) => {
    if (!setFragmentCollision(fragment, worldX, worldY, role === "floor" ? 0 : 1)) {
      throw new RangeError(`$mme.localSources.${binding.bindingId} stamp cell ${worldX},${worldY} is outside its patch`);
    }
  });
  fragment.visualTags.add("worldgen45");
  fragment.visualTags.add("worldgen45:materializedStamp");
  fragment.compatibility = {
    mmeBindingId: binding.bindingId,
    localSourceSeed: null,
    materializedStamp: { ...stamp.identity, placedBounds: { ...stamp.placed.bounds }, counts: { ...stamp.decoded.report.counts } }
  };
  return fragment;
}

function translatedStageFragment(fragment, patchBounds, offset) {
  if (!boundsEqual({ ...fragment.bounds, x: fragment.bounds.x - offset, y: fragment.bounds.y - offset }, patchBounds)) {
    throw new TypeError("MME Floor Stage Generator fragment does not cover its offset patch");
  }
  const translated = createMapFragment(patchBounds, fragment);
  translated.decorationCandidates = translated.decorationCandidates.map(candidate => ({ ...candidate,
    ...(Number.isFinite(candidate.x) ? { x: candidate.x - offset } : {}), ...(Number.isFinite(candidate.y) ? { y: candidate.y - offset } : {}) }));
  translated.compatibility = { ...(fragment.compatibility || {}), mmeFloorStageOffsetCells: offset };
  return translated;
}

function sourcePatchFragment(runtime, profile, binding, resolved, patchBounds, sourcePolicy, sourceSeed, outputsByBindingId, options) {
  const path = `$mme.localSources.${binding.bindingId}`;
  let fragment;
  if (binding.sourceType === WORLDGEN45_PSC_SOURCE_TYPE) {
    const stamp = resolved?.resolved?.resource;
    if (!stamp?.decoded || !stamp.placed || !boundsEqual(stamp.placed.patchBounds, patchBounds)) throw new TypeError(`${path} materialized stamp is not resolved for its patch`);
    fragment = materializedStampFragment(stamp, binding, patchBounds);
  } else if (binding.sourceType === "generator") {
    // MEX-11.8 Floor recipe: the Stage samples the same Generator field
    // stageOffsetCells further along both axes and writes it into the
    // unchanged patch rectangle (same seed, same ownership rules).
    // Typed CSC structure Generators are authenticated templates, not terrain
    // fields; a Floor Stage never shifts them.
    const structureSource = profile.descriptor.bindings.structuralContract?.structures?.some(row => row.patchId === binding.bindingId);
    const offset = structureSource ? 0 : profile.descriptor.bindings.floorStage?.stageOffsetCells ?? 0;
    const samplingBounds = offset ? { ...patchBounds, x: patchBounds.x + offset, y: patchBounds.y + offset } : patchBounds;
    fragment = runtime.generateFragment(binding.sourceRef, {
      bounds: samplingBounds, seed: sourceSeed, worldSeed: sourceSeed, generatorId: binding.sourceRef,
      floor: options.floor ?? 1, maxFloor: options.maxFloor ?? 10
    });
    if (offset) fragment = translatedStageFragment(fragment, patchBounds, offset);
  } else if (binding.sourceType === "catalogRecipe") {
    fragment = runtime.generateCatalogRecipe(binding.sourceRef, {
      bounds: patchBounds, seed: sourceSeed, worldSeed: sourceSeed, generatorId: binding.sourceRef,
      generationPass: 0, floor: options.floor ?? 1, maxFloor: options.maxFloor ?? 10
    });
  } else if (binding.sourceType === "algorithmPipeline") {
    const pipeline = profile.artifact.resolved.pipelines?.get(binding.sourceRef);
    if (!pipeline?.compiled || !pipeline.materialized) throw new TypeError(`${path} resolved Pipeline is missing`);
    const executionBounds = sourcePolicy.bounds;
    const area = executionBounds.width * executionBounds.height;
    if (area > MME_EXECUTION_LIMITS.maxPipelineCells) throw new RangeError(`${path} input area exceeds the finite B2 limit`);
    const inputValues = mmePipelineInputValues(profile, binding, executionBounds, outputsByBindingId);
    const projection = pipeline.endpoint?.projection || null;
    const executionPlan = binding.executionContract && binding.executionContract.purpose !== 'legacy'
      ? compilePipelineExecutionPlan(pipeline.compiled, binding.executionContract, {
        endpointNodeId: resolved.endpoint?.nodeId ?? pipeline.endpoint?.nodeId, projected: !!projection
      }) : null;
    const executed = runtime.executeWorldgen45Pipeline(binding.sourceRef, {
      ...sourcePolicy.limits,
      ...(executionPlan ? { executionPlan } : {}),
      ...(profile.descriptor.identity.generationIdentity ? { generationIdentityVersion: generationVersionForContract(profile.artifact.provenance.foundation.generationBasis.contract) } : {}),
      ...(binding.workContract ? { workContract: binding.workContract } : {}),
      bounds: executionBounds,
      seed: sourceSeed,
      worldSeed: sourceSeed,
      algorithmMode: "raw",
      inputValues,
      // A projected endpoint is a Raw node; only declared Playable kernels run
      // in Playable mode.
      nodeAlgorithmMode: node => sourcePolicy.forceRaw
        ? "raw" : (!projection && node.id === resolved.endpoint?.nodeId) || node.definition.playable === true ? "playable" : "raw"
    });
    outputsByBindingId[binding.bindingId] = executed.outputs;
    options.onTypedSource?.({binding,sourceSeed,executed});
    if (!patchBounds) return null;
    if (projection) {
      const projected = projectPipelineGameplayOutput(projection, executed.outputs[projection.output], patchBounds, `${path}.gameplayProjection`);
      fragment = fragmentFromRaster(projected.raster, resolved.entry || {
        resourceKind: "algorithmPipeline", resourceId: binding.sourceRef,
        id: binding.sourceRef, key: `algorithmPipeline:${binding.sourceRef}`
      }, { compatibility: { mmeBindingId: binding.bindingId, localSourceSeed: sourceSeed, gameplayProjection: projected.evidence } });
      return assertMMELocalSourceFragment(fragment, patchBounds, path);
    }
    const outputName = resolved.endpoint?.outputName;
    const output = outputName ? executed.outputs[outputName]
      : Object.values(executed.outputs).filter(value => value?.type === "tile-map").length === 1
        ? Object.values(executed.outputs).find(value => value?.type === "tile-map") : null;
    if (!isTypedValue(output) || output.type !== "tile-map" || !isPlainObject(output.value)
      || !output.value.bounds || !boundsEqual(output.value.bounds, patchBounds)) {
      throw new TypeError(`${path} playable output must be an exact absolute tile-map typed value`);
    }
    const raster = rasterPayload(output, patchBounds, `${path}.output`, ["tile-map"]);
    fragment = fragmentFromRaster(raster, resolved.entry || {
      resourceKind: "algorithmPipeline", resourceId: binding.sourceRef,
      id: binding.sourceRef, key: `algorithmPipeline:${binding.sourceRef}`
    }, { compatibility: { mmeBindingId: binding.bindingId, localSourceSeed: sourceSeed } });
  } else {
    throw new TypeError(`${path} has an unsupported source type`);
  }
  if (binding.sourceType === "algorithmPipeline" && !patchBounds) return null;
  return assertMMELocalSourceFragment(fragment, patchBounds, path);
}

function resolveMMELocalSourcePatches(runtime, profile, canonicalBounds, options) {
  const { descriptor, artifact, selectionPlan } = profile;
  validateMMELocalEditContracts(descriptor.bindings.localSources);
  const localBindings = [...descriptor.bindings.localSources].sort((left, right) => left.bindingId.localeCompare(right.bindingId));
  if (localBindings.length > MME_EXECUTION_LIMITS.maxLocalSources) throw new RangeError("MME local source execution exceeds the finite B2 binding limit");
  const byId = new Map(localBindings.map(binding => [binding.bindingId, binding]));
  const typedInputSources = runtime.mmeContentProducers.requiredSources(descriptor.bindings);
  for (const pipeline of descriptor.bindings.pipelines || []) for (const source of Object.values(pipeline.inputBindings || {})) {
    const match = /^([a-z0-9][a-z0-9-]*)\./.exec(source.source || "");
    if (match) typedInputSources.add(match[1]);
  }
  const patchSpecs = new Map();
  let totalPatchArea = 0;
  let patchCount = 0;
  for (const binding of localBindings) {
    if (!isPlainObject(binding.scope)) throw new TypeError(`MME local source scope must be an object: ${binding.bindingId}`);
    if (!Object.hasOwn(binding.scope, "bounds")) {
      if (binding.sourceType === "algorithmPipeline" && typedInputSources.has(binding.bindingId)) continue;
      throw new TypeError(`MME local source requires canonical absolute scope.bounds: ${binding.bindingId}`);
    }
    const spec = normalizeMMELocalPatchSpec(binding, canonicalBounds);
    totalPatchArea += spec.bounds.width * spec.bounds.height;
    patchCount += 1;
    if (patchCount > MME_EXECUTION_LIMITS.maxPatches || totalPatchArea > MME_EXECUTION_LIMITS.maxTotalPatchCells) {
      throw new RangeError("MME local patch execution exceeds the finite B2 count/area budget");
    }
    patchSpecs.set(binding.bindingId, spec);
  }

  const pipelineBindings = localBindings.filter(binding => binding.sourceType === "algorithmPipeline");
  if (pipelineBindings.length > MME_EXECUTION_LIMITS.maxLocalSources) throw new RangeError("MME Pipeline count exceeds the finite B2 budget");
  const pipelineOrder = [];
  const visiting = new Set();
  const visited = new Set();
  const visit = binding => {
    if (visited.has(binding.bindingId)) return;
    if (visiting.has(binding.bindingId)) throw new TypeError("MME typed Pipeline source cycle is not allowed");
    visiting.add(binding.bindingId);
    const pipelineBinding = descriptor.bindings.pipelines.find(row => row.pipelineRef === binding.sourceRef);
    for (const source of Object.values(pipelineBinding?.inputBindings || {})) {
      const match = /^([a-z0-9][a-z0-9-]*)\./.exec(source.source || "");
      const dependency = match ? byId.get(match[1]) : null;
      if (!dependency || dependency.sourceType !== "algorithmPipeline") throw new TypeError(`MME typed Pipeline source is not a local Pipeline: ${source.source}`);
      visit(dependency);
    }
    visiting.delete(binding.bindingId);
    visited.add(binding.bindingId);
    pipelineOrder.push(binding);
  };
  for (const binding of pipelineBindings) visit(binding);

  const outputsByBindingId = {};
  const fragments = new Map();
  const sourceProofByRef = new Map(artifact.provenance.resources.map(row => [`${row.resourceType}:${row.resourceId}`, row]));
  for (const binding of [...localBindings.filter(row => row.sourceType !== "algorithmPipeline"), ...pipelineOrder]) {
    const resolved = artifact.resolved.localSources.get(binding.bindingId);
    const spec = patchSpecs.get(binding.bindingId) || null;
    const patchBounds = spec?.bounds || null;
    const sourcePolicy = runtime.mmeContentProducers.localSourcePolicy(descriptor.bindings, binding, patchBounds, selectionPlan.bounds);
    // A materialized stamp is static data: it consumes no seed / RNG.
    const sourceSeed = binding.sourceType === WORLDGEN45_PSC_SOURCE_TYPE ? null
      : localSourceSeed(profile, binding, sourceProofByRef.get(`${mmeSourceResourceType(binding.sourceType)}:${binding.sourceRef}`), sourcePolicy.bounds);
    const fragment = sourcePatchFragment(runtime, profile, binding, resolved, patchBounds, sourcePolicy, sourceSeed, outputsByBindingId, options);
    if (fragment) fragments.set(binding.bindingId, Object.freeze({ binding, spec, sourceSeed, fragment }));
  }
  return [...fragments.values()].sort((left, right) => left.binding.bindingId.localeCompare(right.binding.bindingId));
}

function appendLocalBinding(target, source, kind, sourceIndex) {
  const property = `${kind}Bindings`;
  if (!target[property].length) target[property].push(null);
  const sourceBinding = source[property]?.[sourceIndex];
  if (!sourceBinding || !isPlainObject(sourceBinding)) throw new TypeError(`MME local ${kind} binding is invalid at slot ${sourceIndex}`);
  const key = stableStringify(sourceBinding);
  let index = target[property].findIndex((binding, candidate) => candidate > 0 && binding && stableStringify(binding) === key);
  if (index < 0) {
    index = target[property].length;
    target[property].push(snapshotValue(sourceBinding, `$mme.local.${kind}Bindings[${sourceIndex}]`));
  }
  return index;
}

function mmeLocalCellSemanticSignature(fragment, index) {
  const binding = (mapField, tableField) => fragment[tableField]?.[fragment[mapField][index]] || null;
  return stableStringify({
    floor: fragment.floorMask[index],
    wall: fragment.wallMask[index],
    objectCollision: fragment.objectCollisionMask[index],
    biome: fragment.biomeMap[index],
    floorMaterial: binding("floorMaterialMap", "floorBindings"),
    wallMaterial: binding("wallMaterialMap", "wallBindings"),
    object: binding("objectMap", "objectBindings"),
    decoration: binding("decorationMap", "decorationBindings")
  });
}

// A multi-cell local object anchored on a free cell must not extend its
// footprint over a K1-reserved river/bank cell (11.3 prefix guard). Such an
// object is skipped by the writer instead of making the whole Floor fail.
function objectFootprintTouchesMask(fragment, source, sourceIndex, worldX, worldY, mask) {
  const binding = source.objectBindings[source.objectMap[sourceIndex]];
  if (!binding) return false;
  const normalized = normalizeBinding("object", binding);
  const asset = CORE_VISUAL_LIBRARY.asset(normalized.asset);
  const b = fragment.bounds;
  for (const [dx, dy] of rotatedObjectFootprint(asset.footprint, normalized.orientation)) {
    const x = worldX + dx - b.x, y = worldY + dy - b.y;
    if (x >= 0 && y >= 0 && x < b.width && y < b.height && mask[y * b.width + x]) return true;
  }
  return false;
}

function applyMMELocalSourcePatches(fragment, patches, expectedTopology, semanticOwnershipMask, canonicalBounds, protectedFootprintMask = null) {
  const area = fragment.floorMask.length;
  const collisionOwnership = new Uint8Array(area);
  const decorationOwnership = new Uint8Array(area);
  const ownerByCell = new Array(area).fill(null);
  const results = [];
  for (const { binding, spec, sourceSeed, fragment: source } of patches) {
    const sourceBounds = source.bounds;
    const sourceArea = sourceBounds.width * sourceBounds.height;
    let changedCollisionCells = 0;
    let placedObjectCells = 0;
    let placedDecorationCells = 0;
    let skippedNonLandCells = 0;
    let skippedSemanticCells = 0;
    let skippedRouteCells = 0;
    let skippedSeamCells = 0;
    let skippedOutsideGameplayWindowCells = 0;
    let skippedEmptyOutputCells = 0;
    let skippedIncompatibleSurfaceCells = 0;
    let skippedNoEffectCells = 0;
    let skippedProtectedFootprintObjects = 0;
    let evaluatedCellCount = 0;
    let acceptedCellCount = 0;
    for (let sourceIndex = 0; sourceIndex < sourceArea; sourceIndex++) {
      const sourceX = sourceIndex % sourceBounds.width;
      const sourceY = Math.floor(sourceIndex / sourceBounds.width);
      if (sourceX === 0 || sourceY === 0 || sourceX === sourceBounds.width - 1 || sourceY === sourceBounds.height - 1) {
        skippedSeamCells += 1;
        continue;
      }
      const worldX = sourceBounds.x + sourceIndex % sourceBounds.width;
      const worldY = sourceBounds.y + Math.floor(sourceIndex / sourceBounds.width);
      const targetX = worldX - fragment.bounds.x;
      const targetY = worldY - fragment.bounds.y;
      if (targetX < 0 || targetY < 0 || targetX >= fragment.bounds.width || targetY >= fragment.bounds.height) {
        skippedOutsideGameplayWindowCells += 1;
        continue;
      }
      evaluatedCellCount += 1;
      const targetIndex = targetY * fragment.bounds.width + targetX;
      if (targetX === 0 || targetY === 0 || targetX === fragment.bounds.width - 1 || targetY === fragment.bounds.height - 1
        || worldX === canonicalBounds.x || worldY === canonicalBounds.y
        || worldX === canonicalBounds.x + canonicalBounds.width - 1
        || worldY === canonicalBounds.y + canonicalBounds.height - 1) {
        skippedSeamCells += 1;
        continue;
      }
      if (!expectedTopology.formalLandMask[targetIndex]) {
        skippedNonLandCells += 1;
        continue;
      }
      if (expectedTopology.materializedProtectedRouteMask[targetIndex]) {
        skippedRouteCells += 1;
        continue;
      }
      if (semanticOwnershipMask[targetIndex]) {
        skippedSemanticCells += 1;
        continue;
      }
      const hasCollisionSource = Boolean(source.floorMask[sourceIndex] || source.wallMask[sourceIndex] || source.objectCollisionMask[sourceIndex]);
      let hasObject = Boolean(source.objectMap[sourceIndex]);
      if (hasObject && protectedFootprintMask && objectFootprintTouchesMask(fragment, source, sourceIndex, worldX, worldY, protectedFootprintMask)) {
        hasObject = false;
        skippedProtectedFootprintObjects += 1;
      }
      const hasDecoration = Boolean(source.decorationMap[sourceIndex]);
      if (!hasCollisionSource && !hasObject && !hasDecoration) {
        skippedEmptyOutputCells += 1;
        continue;
      }
      const beforeSignature = mmeLocalCellSemanticSignature(fragment, targetIndex);
      const compatibleSurface = Boolean(fragment.floorMask[targetIndex] && !fragment.wallMask[targetIndex]);

      const ownsCollision = spec.collisionAuthority === "local-source";
      const mayOwnCompatibleFloorUnderlay = binding.patchPolicy.cooperativePlacement?.strategy === 'owner-safe-rigid-translation-v2-floor-underlay'
        && Boolean(source.wallMask[sourceIndex]) && Boolean(fragment.floorMask[targetIndex])
        && !fragment.wallMask[targetIndex] && !fragment.objectCollisionMask[targetIndex]
        && !fragment.objectMap[targetIndex] && !fragment.decorationMap[targetIndex];
      if (ownsCollision && collisionOwnership[targetIndex] && ownerByCell[targetIndex] !== binding.bindingId
          && !mayOwnCompatibleFloorUnderlay) {
        throw new TypeError(`MME local collision patches overlap at absolute coordinate ${worldX},${worldY}`);
      }
      if (ownsCollision && (source.wallMask[sourceIndex] || source.floorMask[sourceIndex])) {
        const previousFloor = fragment.floorMask[targetIndex];
        const previousWall = fragment.wallMask[targetIndex];
        if (source.wallMask[sourceIndex]) {
          fragment.floorMask[targetIndex] = 0;
          fragment.wallMask[targetIndex] = 1;
          if (source.wallBindings[source.wallMaterialMap[sourceIndex]]) {
            fragment.wallMaterialMap[targetIndex] = appendLocalBinding(fragment, source, "wall", source.wallMaterialMap[sourceIndex]);
          }
        } else {
          fragment.floorMask[targetIndex] = 1;
          fragment.wallMask[targetIndex] = 0;
          if (source.floorBindings[source.floorMaterialMap[sourceIndex]]) {
            fragment.floorMaterialMap[targetIndex] = appendLocalBinding(fragment, source, "floor", source.floorMaterialMap[sourceIndex]);
          }
        }
        collisionOwnership[targetIndex] = 1;
        ownerByCell[targetIndex] = binding.bindingId;
        if (previousFloor !== fragment.floorMask[targetIndex] || previousWall !== fragment.wallMask[targetIndex]) changedCollisionCells += 1;
      }
      if (hasObject && fragment.floorMask[targetIndex] && !fragment.wallMask[targetIndex]) {
        if (!ownsCollision && source.objectCollisionMask[sourceIndex]) {
          throw new TypeError(`MME local object requires explicit local-source collision authority at ${worldX},${worldY}`);
        }
        if (fragment.objectMap[targetIndex]) {
          throw new TypeError(`MME local object patch overlaps an existing Geography object at ${worldX},${worldY}`);
        }
        const objectSlot = appendLocalBinding(fragment, source, "object", source.objectMap[sourceIndex]);
        fragment.objectMap[targetIndex] = objectSlot;
        const collision = ownsCollision ? source.objectCollisionMask[sourceIndex] : fragment.objectCollisionMask[targetIndex];
        if (ownsCollision && fragment.objectCollisionMask[targetIndex] !== collision) {
          fragment.objectCollisionMask[targetIndex] = collision;
          collisionOwnership[targetIndex] = 1;
          ownerByCell[targetIndex] = binding.bindingId;
          changedCollisionCells += 1;
        }
        decorationOwnership[targetIndex] = 1;
        ownerByCell[targetIndex] = binding.bindingId;
        placedObjectCells += 1;
      }
      if (hasDecoration && fragment.floorMask[targetIndex] && !fragment.wallMask[targetIndex]
        && !fragment.objectCollisionMask[targetIndex]) {
        if (decorationOwnership[targetIndex] && ownerByCell[targetIndex] !== binding.bindingId) {
          throw new TypeError(`MME local decoration patches overlap at absolute coordinate ${worldX},${worldY}`);
        }
        const decorationSlot = appendLocalBinding(fragment, source, "decoration", source.decorationMap[sourceIndex]);
        fragment.decorationMap[targetIndex] = decorationSlot;
        decorationOwnership[targetIndex] = 1;
        ownerByCell[targetIndex] = binding.bindingId;
        placedDecorationCells += 1;
      }
      const accepted = mmeLocalCellSemanticSignature(fragment, targetIndex) !== beforeSignature;
      if (accepted) acceptedCellCount += 1;
      else if ((hasObject || hasDecoration) && !compatibleSurface) skippedIncompatibleSurfaceCells += 1;
      else skippedNoEffectCells += 1;
    }
    const skippedCellCount = skippedNonLandCells + skippedSemanticCells + skippedRouteCells + skippedSeamCells
      + skippedOutsideGameplayWindowCells + skippedEmptyOutputCells + skippedIncompatibleSurfaceCells + skippedNoEffectCells;
    results.push(Object.freeze({
      bindingId: binding.bindingId,
      sourceType: binding.sourceType,
      sourceRef: binding.sourceRef,
      sourceSeed,
      ...(binding.sourceType === WORLDGEN45_PSC_SOURCE_TYPE ? { materializedStamp: source.compatibility.materializedStamp } : {}),
      bounds: sourceBounds,
      collisionAuthority: spec.collisionAuthority,
      executionCount: 1,
      executedCellCount: sourceArea,
      evaluatedCellCount,
      skippedCellCount,
      acceptedCellCount,
      accepted: acceptedCellCount > 0,
      changedCollisionCells,
      placedObjectCells,
      placedDecorationCells,
      skippedOutsideGameplayWindowCells,
      skippedNonLandCells,
      skippedSemanticCells,
      skippedRouteCells,
      skippedSeamCells,
      skippedEmptyOutputCells,
      skippedIncompatibleSurfaceCells,
      skippedNoEffectCells,
      ...(protectedFootprintMask ? { skippedProtectedFootprintObjects } : {})
    }));
  }
  return Object.freeze({
    collisionOwnership,
    decorationOwnership,
    ownerByCell,
    patches: Object.freeze(results),
    executedPatchCount: results.filter(row => row.executionCount === 1).length,
    skippedPatchCount: results.filter(row => row.acceptedCellCount === 0).length,
    acceptedPatchCount: results.filter(row => row.acceptedCellCount > 0).length,
    executedCellCount: results.reduce((sum, row) => sum + row.executedCellCount, 0),
    skippedCellCount: results.reduce((sum, row) => sum + row.skippedCellCount, 0),
    acceptedCellCount: results.reduce((sum, row) => sum + row.acceptedCellCount, 0),
    changedCollisionCells: results.reduce((sum, row) => sum + row.changedCollisionCells, 0),
    placedObjectCells: results.reduce((sum, row) => sum + row.placedObjectCells, 0),
    placedDecorationCells: results.reduce((sum, row) => sum + row.placedDecorationCells, 0)
  });
}

function floorComponents(fragment) {
  const { width, height } = fragment.bounds;
  const seen = new Uint8Array(width * height);
  const components = [];
  for (let start = 0; start < seen.length; start++) {
    if (seen[start] || !fragment.floorMask[start]) continue;
    seen[start] = 1;
    const queue = [start];
    const cells = [];
    for (let head = 0; head < queue.length; head++) {
      const index = queue[head];
      cells.push(index);
      const x = index % width;
      const y = Math.floor(index / width);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        const next = ny * width + nx;
        if (seen[next] || !fragment.floorMask[next]) continue;
        seen[next] = 1;
        queue.push(next);
      }
    }
    components.push(cells);
  }
  components.sort((left, right) => right.length - left.length);
  return components;
}

function carveCorridor(fragment, from, to, changed, repairableFloorMask = null) {
  const { x, y, width, height } = fragment.bounds;
  const path = [];
  const collect = (worldX, worldY) => {
    if (worldX <= x || worldY <= y || worldX >= x + width - 1 || worldY >= y + height - 1) return false;
    const index = (worldY - y) * width + worldX - x;
    if (!fragment.floorMask[index] && repairableFloorMask && !repairableFloorMask[index]) return false;
    path.push(index);
    return true;
  };
  let currentX = from.x;
  let currentY = from.y;
  while (currentX !== to.x) {
    currentX += Math.sign(to.x - currentX);
    if (!collect(currentX, currentY)) return false;
  }
  while (currentY !== to.y) {
    currentY += Math.sign(to.y - currentY);
    if (!collect(currentX, currentY)) return false;
  }
  for (const index of path) if (!fragment.floorMask[index]) {
    fragment.floorMask[index] = 1;
    fragment.wallMask[index] = 0;
    changed.add(index);
  }
  return true;
}

function repairFragmentConnectivity(source, { maxChangedCells = Infinity, repairableFloorMask = null } = {}) {
  const fragment = createMapFragment(source.bounds, source);
  const components = floorComponents(fragment);
  const beforeLargest = components[0]?.length || 0;
  const metadata = {
    operation: "connectivity",
    repaired: false,
    changedCells: 0,
    changedRatio: 0,
    maxChangedCells,
    reason: beforeLargest ? "largest-region-sufficient" : "no-floor",
    strategy: "none",
    beforeComponentCount: components.length,
    beforeLargestRegionCells: beforeLargest
  };
  if (beforeLargest >= MIN_PLAYABLE_REGION) return { fragment, metadata };
  const { width } = fragment.bounds;
  const toCoordinate = index => ({ x: fragment.bounds.x + (index % width), y: fragment.bounds.y + Math.floor(index / width) });
  const largest = new Set(components[0] || []);
  const changed = new Set();
  for (const component of components.slice(1)) {
    let best = null;
    for (const index of largest) {
      const left = toCoordinate(index);
      for (const candidate of component) {
        const right = toCoordinate(candidate);
        const distance = Math.abs(left.x - right.x) + Math.abs(left.y - right.y);
        if (!best || distance < best.distance) best = { left, right, distance };
      }
    }
    if (!best) continue;
    if (!carveCorridor(fragment, best.left, best.right, changed, repairableFloorMask)) continue;
    for (const cell of component) largest.add(cell);
    if (largest.size >= MIN_PLAYABLE_REGION) break;
  }
  metadata.repaired = changed.size > 0;
  metadata.changedCells = changed.size;
  metadata.changedRatio = +(changed.size / Math.max(1, fragment.bounds.width * fragment.bounds.height)).toFixed(4);
  metadata.reason = metadata.repaired ? "disconnected-floor-components" : "no-connectable-floor";
  metadata.strategy = metadata.repaired ? "nearest-component-corridor" : "none";
  metadata.afterComponentCount = floorComponents(fragment).length;
  metadata.afterLargestRegionCells = floorComponents(fragment)[0]?.length || 0;
  if (changed.size > maxChangedCells) {
    const error = new Worldgen45GeographyError(
      `WorldGen 4.5 playability repair would modify ${changed.size} cells, above the bounded budget of ${maxChangedCells}`,
      {
        category: "quality-failure",
        stage: "gameplay-repair",
        details: Object.freeze({
          ...metadata,
          maxChangedCells,
          qualityReasons: Object.freeze([`playability repair changed ${changed.size} cells above ${maxChangedCells}`])
        })
      }
    );
    error.repairMetadata = metadata;
    throw error;
  }
  return { fragment, metadata };
}

function qualityRepairForFragment(source, {
  requireBiomeDiversity = null,
  maxChangedCells = Infinity,
  repairableFloorMask = null,
  thresholds = {}
} = {}) {
  const fragment = createMapFragment(source.bounds, source);
  const inspect = () => {
    const world = new FixedWorldMap(fragment, { forceBorder: false });
    const quality = gameplayQualityReport(world);
    const qualityGate = evaluateGameplayQuality(quality, { thresholds, requireBiomeDiversity });
    return { quality, qualityGate };
  };
  let current = inspect();
  const initialQuality = current.quality;
  const changed = new Set();
  const coordinateForIndex = index => ({
    x: fragment.bounds.x + index % fragment.bounds.width,
    y: fragment.bounds.y + Math.floor(index / fragment.bounds.width)
  });
  const componentPair = components => {
    const largest = components[0] || [];
    let best = null;
    for (const component of components.slice(1)) for (const leftIndex of largest) {
      const left = coordinateForIndex(leftIndex);
      for (const rightIndex of component) {
        const right = coordinateForIndex(rightIndex);
        const distance = Math.abs(left.x - right.x) + Math.abs(left.y - right.y);
        if (!best || distance < best.distance
          || distance === best.distance && (right.y < best.right.y || right.y === best.right.y && right.x < best.right.x)) {
          best = { left, right, distance };
        }
      }
    }
    return best;
  };
  const frontierIndex = (region, quality, thresholds) => {
    if (!region.length) return -1;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const index of region) {
      const point = coordinateForIndex(index);
      minX = Math.min(minX, point.x);
      maxX = Math.max(maxX, point.x);
      minY = Math.min(minY, point.y);
      maxY = Math.max(maxY, point.y);
    }
    const needCells = quality.totalFloorCells < thresholds.minimumFloorCells
      || quality.largestRegionRatio < thresholds.minimumLargestRegionRatio;
    const needX = quality.horizontalSpan < thresholds.minimumSpanX;
    const needY = quality.verticalSpan < thresholds.minimumSpanY;
    const needDiameter = quality.diameter < thresholds.minimumDiameter;
    const candidates = new Set();
    for (const index of region) {
      const point = coordinateForIndex(index);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = point.x + dx;
        const y = point.y + dy;
        if (x <= fragment.bounds.x || y <= fragment.bounds.y
          || x >= fragment.bounds.x + fragment.bounds.width - 1
          || y >= fragment.bounds.y + fragment.bounds.height - 1) continue;
        const candidate = (y - fragment.bounds.y) * fragment.bounds.width + x - fragment.bounds.x;
        if (fragment.floorMask[candidate] || candidates.has(candidate)
          || repairableFloorMask && !repairableFloorMask[candidate]) continue;
        candidates.add(candidate);
      }
    }
    return [...candidates].sort((left, right) => {
      const a = coordinateForIndex(left);
      const b = coordinateForIndex(right);
      const aExtendsX = a.x < minX || a.x > maxX;
      const bExtendsX = b.x < minX || b.x > maxX;
      const aExtendsY = a.y < minY || a.y > maxY;
      const bExtendsY = b.y < minY || b.y > maxY;
      const score = point => (
        (needX && (point.x < minX || point.x > maxX) ? 1_000_000 : 0)
        + (needY && (point.y < minY || point.y > maxY) ? 100_000 : 0)
        + (needDiameter && ((point.x < minX || point.x > maxX) || (point.y < minY || point.y > maxY)) ? 10_000 : 0)
        + (needCells ? 1_000 : 0)
        + (point.x < minX || point.x > maxX ? 100 : 0)
        + (point.y < minY || point.y > maxY ? 10 : 0)
      );
      return score(b) - score(a) || Number(bExtendsX) - Number(aExtendsX)
        || Number(bExtendsY) - Number(aExtendsY) || a.y - b.y || a.x - b.x;
    })[0] ?? -1;
  };
  const activeThresholds = current.qualityGate.thresholds;
  const iterationLimit = Math.min(fragment.floorMask.length, WORLDGEN45_GAMEPLAY_REPAIR_MAX_INSPECTIONS);
  let repairInspectionCount = 1;
  for (let iteration = 0; iteration < iterationLimit
    && repairInspectionCount < iterationLimit
    && !current.qualityGate.pass; iteration++) {
    const components = floorComponents(fragment);
    if (components.length > 1) {
      const pair = componentPair(components);
      if (!pair) break;
      if (!carveCorridor(fragment, pair.left, pair.right, changed, repairableFloorMask)) break;
    } else {
      const candidate = frontierIndex(components[0] || [], current.quality, activeThresholds);
      if (candidate < 0) break;
      fragment.floorMask[candidate] = 1;
      fragment.wallMask[candidate] = 0;
      changed.add(candidate);
    }
    if (changed.size > maxChangedCells) {
      const repairMetadata = Object.freeze({
        operation: "quality",
        repaired: changed.size > 0,
        changedCells: changed.size,
        changedRatio: +(changed.size / Math.max(1, fragment.bounds.width * fragment.bounds.height)).toFixed(4),
        reason: "quality-gated-gameplay-expansion",
        strategy: "bounded-quality-frontier-and-component-repair",
        maxChangedCells,
        qualityRepairInspectionCount: repairInspectionCount,
        qualityRepairInspectionLimit: iterationLimit
      });
      const error = new Worldgen45GeographyError(
        `WorldGen 4.5 playability repair would modify ${changed.size} cells, above the bounded budget of ${maxChangedCells}`,
        {
          category: "quality-failure",
          stage: "gameplay-repair",
          details: Object.freeze({
            ...repairMetadata,
            qualityReasons: Object.freeze([`playability repair changed ${changed.size} cells above ${maxChangedCells}`])
          })
        }
      );
      error.repairMetadata = repairMetadata;
      throw error;
    }
    current = inspect();
    repairInspectionCount += 1;
  }
  const metadata = {
    operation: "quality",
    repaired: changed.size > 0,
    changedCells: changed.size,
    changedRatio: +(changed.size / Math.max(1, fragment.bounds.width * fragment.bounds.height)).toFixed(4),
    reason: changed.size ? "quality-gated-gameplay-expansion" : "quality-repair-unavailable",
    strategy: changed.size ? "bounded-quality-frontier-and-component-repair" : "none",
    beforeComponentCount: floorComponents(source).length,
    beforeLargestRegionCells: floorComponents(source)[0]?.length || 0,
    afterComponentCount: floorComponents(fragment).length,
    afterLargestRegionCells: floorComponents(fragment)[0]?.length || 0,
    beforeQuality: initialQuality,
    afterQuality: current.quality,
    qualityPass: current.qualityGate.pass,
    qualityRepairInspectionCount: repairInspectionCount,
    qualityRepairInspectionLimit: iterationLimit,
    maxChangedCells
  };
  return { fragment, metadata };
}

export function ensureWorldgen45FloorBindings(fragment) {
  const hasUnboundFloor = fragment.floorMask.some((value, index) => value && !fragment.floorBindings?.[fragment.floorMaterialMap[index]]);
  if (!hasUnboundFloor) return fragment;
  let fallbackIndex = (fragment.floorBindings || []).findIndex(Boolean);
  if (fallbackIndex < 0) {
    setFragmentBindings(fragment, "floor", [null, {
      materialSet: "yu-standard-tiles:standard-materials",
      material: "surface-grass"
    }]);
    fallbackIndex = fragment.floorBindings.findIndex(Boolean);
  }
  for (let index = 0; index < fragment.floorMask.length; index++) {
    if (fragment.floorMask[index] && !fragment.floorBindings?.[fragment.floorMaterialMap[index]]) fragment.floorMaterialMap[index] = fallbackIndex;
  }
  return fragment;
}

function geographyRepairableFloorMask(expectedTopology) {
  if (!expectedTopology?.expectedPassableMask || !expectedTopology?.formalLandMask) return null;
  const { expectedPassableMask, formalLandMask, materializedProtectedRouteMask } = expectedTopology;
  if (expectedPassableMask.length !== formalLandMask.length
    || expectedPassableMask.length !== materializedProtectedRouteMask?.length) return null;
  const repairable = new Uint8Array(expectedPassableMask.length);
  for (let index = 0; index < repairable.length; index++) {
    // This repair-only mask is source-derived and distinct from the complete
    // expected topology: only formal land cells may be repaired, and declared
    // protected routes are already passable exceptions rather than repair work.
    repairable[index] = expectedPassableMask[index] && formalLandMask[index]
      && !materializedProtectedRouteMask[index] ? 1 : 0;
  }
  return repairable;
}

export function deriveGeographyQualityThresholds(bounds, expectedTopologyMask) {
  if (!expectedTopologyMask || expectedTopologyMask.length !== bounds.width * bounds.height) {
    throw new TypeError("formal expected topology mask is required for Geography quality thresholds");
  }
  const visited = new Uint8Array(expectedTopologyMask.length);
  let largest = [];
  for (let start = 0; start < expectedTopologyMask.length; start++) {
    if (visited[start] || !expectedTopologyMask[start]) continue;
    const queue = [start];
    const component = [];
    visited[start] = 1;
    for (let head = 0; head < queue.length; head++) {
      const index = queue[head];
      const localX = index % bounds.width;
      const localY = Math.floor(index / bounds.width);
      if (localX > 0) {
        const next = index - 1;
        if (!visited[next] && expectedTopologyMask[next]) {
          visited[next] = 1;
          queue.push(next);
        }
      }
      if (localX + 1 < bounds.width) {
        const next = index + 1;
        if (!visited[next] && expectedTopologyMask[next]) {
          visited[next] = 1;
          queue.push(next);
        }
      }
      if (localY > 0) {
        const next = index - bounds.width;
        if (!visited[next] && expectedTopologyMask[next]) {
          visited[next] = 1;
          queue.push(next);
        }
      }
      if (localY + 1 < bounds.height) {
        const next = index + bounds.width;
        if (!visited[next] && expectedTopologyMask[next]) {
          visited[next] = 1;
          queue.push(next);
        }
      }
      component.push(index);
    }
    if (component.length > largest.length) largest = component;
  }
  if (!largest.length) return {};
  const largestMask = new Uint8Array(expectedTopologyMask.length);
  let formalCellCount = 0;
  for (const value of expectedTopologyMask) formalCellCount += value ? 1 : 0;
  for (const index of largest) largestMask[index] = 1;
  const farthest = start => {
    const distances = new Int32Array(largestMask.length);
    distances.fill(-1);
    const queue = [start];
    distances[start] = 0;
    let result = { index: start, distance: 0 };
    for (let head = 0; head < queue.length; head++) {
      const index = queue[head];
      const localX = index % bounds.width;
      const localY = Math.floor(index / bounds.width);
      const neighbors = [];
      if (localX > 0) neighbors.push(index - 1);
      if (localX + 1 < bounds.width) neighbors.push(index + 1);
      if (localY > 0) neighbors.push(index - bounds.width);
      if (localY + 1 < bounds.height) neighbors.push(index + bounds.width);
      for (const next of neighbors) {
        if (!largestMask[next] || distances[next] >= 0) continue;
        distances[next] = distances[index] + 1;
        queue.push(next);
        if (distances[next] > result.distance) result = { index: next, distance: distances[next] };
      }
    }
    return result;
  };
  const formalDiameter = farthest(farthest(largest[0]).index).distance;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const index of largest) {
    const localX = index % bounds.width;
    const localY = Math.floor(index / bounds.width);
    if (localX === 0 || localY === 0 || localX === bounds.width - 1 || localY === bounds.height - 1) continue;
    minX = Math.min(minX, bounds.x + localX);
    maxX = Math.max(maxX, bounds.x + localX);
    minY = Math.min(minY, bounds.y + localY);
    maxY = Math.max(maxY, bounds.y + localY);
  }
  if (!Number.isFinite(minX) || !Number.isFinite(minY)) return {};
  // Preserve the authored source topology, including separated islands. Any
  // adapted expectation comes only from this formal passability mask.
  const formalLargestRatio = largest.length / Math.max(1, formalCellCount);
  const reportedLargestRatio = Math.floor(formalLargestRatio * 10_000) / 10_000;
  const spanRatio = (span, dimension) => Math.floor((span / dimension) * 1_000_000_000_000) / 1_000_000_000_000;
  return {
    // The same rule applies to connected ratio and diameter: these are
    // properties of the authored formal-land topology, not repair targets.
    minimumLargestRegionRatio: Math.min(
      WORLDGEN45_GAMEPLAY_QUALITY_BASELINE.thresholds.minimumLargestRegionRatio,
      reportedLargestRatio
    ),
    minimumSpanRatio: Math.min(
      WORLDGEN45_GAMEPLAY_QUALITY_BASELINE.thresholds.minimumSpanRatio,
      spanRatio(maxX - minX + 1, bounds.width),
      spanRatio(maxY - minY + 1, bounds.height)
    ),
    minimumDiameterRatio: Math.min(
      WORLDGEN45_GAMEPLAY_QUALITY_BASELINE.thresholds.minimumDiameterRatio,
      spanRatio(formalDiameter, Math.max(1, Math.hypot(bounds.width, bounds.height)))
    )
  };
}

function fixedPlayableWorld(source, { repairableFloorMask = null, requestedArea = null, k1Execution = null } = {}) {
  const initial = createMapFragment(source.bounds, source);
  const initialComponents = floorComponents(initial);
  const largestBefore = initialComponents[0]?.length || 0;
  let fragment = initial;
  if (source.compatibility?.worldgen45?.resourceKind === "worldGeography") ensureWorldgen45FloorBindings(fragment);
  k1Execution?.checkpoint('floor-bindings', fragment);
  let repairMetadata = {
    repaired: false,
    changedCells: 0,
    changedRatio: 0,
    reason: largestBefore ? "largest-region-sufficient" : "no-floor",
    strategy: "none",
    beforeComponentCount: initialComponents.length,
    beforeLargestRegionCells: largestBefore
  };
  let repairOperations = [];
  if (largestBefore < MIN_PLAYABLE_REGION) {
    const budget = Math.max(MIN_PLAYABLE_REGION * 4, Math.floor((requestedArea || initial.bounds.width * initial.bounds.height) * 0.25));
    const repaired = repairFragmentConnectivity(source, { maxChangedCells: budget, repairableFloorMask });
    fragment = repaired.fragment;
    k1Execution?.checkpoint('connectivity-repair', fragment, { evidence: repaired.metadata });
    repairOperations = [repaired.metadata];
    repairMetadata = repaired.metadata;
    try {
      if (source.compatibility?.worldgen45?.resourceKind === "worldGeography") ensureWorldgen45FloorBindings(fragment);
      k1Execution?.checkpoint('repaired-bindings', fragment);
    } catch (error) {
      error.repairMetadata = Object.freeze({
        gameplayBridge: Object.freeze({
          ...repairMetadata,
          repairOperations: Object.freeze(repairOperations),
          minimumPlayableRegion: MIN_PLAYABLE_REGION
        })
      });
      throw error;
    }
  }
  if (largestBefore >= MIN_PLAYABLE_REGION) {
    k1Execution?.checkpoint('connectivity-repair', fragment, { skipped: true });
    k1Execution?.checkpoint('repaired-bindings', fragment, { skipped: true });
  }
  try {
    const world = new FixedWorldMap(fragment, { forceBorder: true });
    k1Execution?.checkpoint('fixed-border', world.fragment);
    let accessibleCells;
    try {
      accessibleCells = largestWorldFloorRegion(world, world.objectiveBounds, { minimum: MIN_PLAYABLE_REGION });
    } catch (error) {
      throw new Worldgen45GeographyError(
        `WorldGen 4.5 map cannot provide ${MIN_PLAYABLE_REGION} connected floor cells: ${error?.message || error}`,
        {
          category: "quality-failure",
          stage: "gameplay-playability",
          cause: error,
          details: Object.freeze({
            repairMetadata,
            qualityReasons: Object.freeze([`connected floor cells below ${MIN_PLAYABLE_REGION}`])
          })
        }
      );
    }
    return {
      world,
      accessibleCells,
      repairMetadata: Object.freeze({ gameplayBridge: Object.freeze({
        ...repairMetadata,
        repairOperations: Object.freeze(repairOperations),
        minimumPlayableRegion: MIN_PLAYABLE_REGION
      }) })
    };
  } catch (error) {
    if (repairOperations.length && !error?.repairMetadata) {
      error.repairMetadata = Object.freeze({
        gameplayBridge: Object.freeze({
          ...repairMetadata,
          repairOperations: Object.freeze(repairOperations),
          minimumPlayableRegion: MIN_PLAYABLE_REGION
        })
      });
    }
    throw error;
  }
}

function regionSpan(region) {
  if (!region.length) return { horizontalSpan: 0, verticalSpan: 0, minX: 0, minY: 0 };
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const cell of region) {
    minX = Math.min(minX, cell.x);
    maxX = Math.max(maxX, cell.x);
    minY = Math.min(minY, cell.y);
    maxY = Math.max(maxY, cell.y);
  }
  return { horizontalSpan: maxX - minX + 1, verticalSpan: maxY - minY + 1, minX, minY };
}

function approximateDiameter(region, isFloor) {
  if (!region.length) return 0;
  const keyOf = cell => `${cell.x},${cell.y}`;
  const sweep = start => {
    const distance = new Map([[keyOf(start), 0]]);
    const queue = [start];
    let farthest = start;
    let farthestDistance = 0;
    for (let head = 0; head < queue.length; head++) {
      const cell = queue[head];
      const current = distance.get(keyOf(cell));
      if (current > farthestDistance) {
        farthestDistance = current;
        farthest = cell;
      }
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const next = { x: cell.x + dx, y: cell.y + dy };
        const key = keyOf(next);
        if (distance.has(key) || !isFloor(next.x, next.y)) continue;
        distance.set(key, current + 1);
        queue.push(next);
      }
    }
    return { farthest, distance: farthestDistance };
  };
  return sweep(sweep(region[0]).farthest).distance;
}

const EXPERIENCE_FOUR_NEIGHBORS = Object.freeze([
  Object.freeze({ x: 1, y: 0 }),
  Object.freeze({ x: -1, y: 0 }),
  Object.freeze({ x: 0, y: 1 }),
  Object.freeze({ x: 0, y: -1 })
]);
const EXPERIENCE_EIGHT_NEIGHBORS = Object.freeze([
  Object.freeze({ x: -1, y: -1 }),
  Object.freeze({ x: 0, y: -1 }),
  Object.freeze({ x: 1, y: -1 }),
  Object.freeze({ x: -1, y: 0 }),
  Object.freeze({ x: 1, y: 0 }),
  Object.freeze({ x: -1, y: 1 }),
  Object.freeze({ x: 0, y: 1 }),
  Object.freeze({ x: 1, y: 1 })
]);

function clampExperience(value, minimum = 0, maximum = 1) {
  return Math.max(minimum, Math.min(maximum, Number.isFinite(Number(value)) ? Number(value) : minimum));
}

function roundedExperienceRatio(value, denominator) {
  return +(Number(value || 0) / Math.max(1, Number(denominator || 0))).toFixed(4);
}

function normalizeGameplayExperienceOptions(value) {
  if (Array.isArray(value)) return { accessibleCells: value };
  return isPlainObject(value) ? value : {};
}

function payloadOfExperienceValue(value) {
  return isTypedValue(value) ? value.value : value;
}

function experienceSourceBounds(value, fallbackBounds) {
  const payload = payloadOfExperienceValue(value);
  const candidate = payload?.bounds || value?.bounds || fallbackBounds;
  try {
    return normalizeWorldgen45Bounds(candidate, "$worldgen45.experience.sourceBounds");
  } catch {
    return fallbackBounds;
  }
}

function experienceData(value) {
  const payload = payloadOfExperienceValue(value);
  if (ArrayBuffer.isView(payload) || Array.isArray(payload)) return payload;
  if (payload && (ArrayBuffer.isView(payload.data) || Array.isArray(payload.data))) return payload.data;
  return null;
}

function experienceIndex(bounds, x, y) {
  if (x < bounds.x || y < bounds.y || x >= bounds.x + bounds.width || y >= bounds.y + bounds.height) return -1;
  return (y - bounds.y) * bounds.width + x - bounds.x;
}

function addExperienceMaskCells(target, value, bounds, { threshold = 0 } = {}) {
  const data = experienceData(value);
  if (!data) return 0;
  const sourceBounds = experienceSourceBounds(value, bounds);
  if (data.length !== sourceBounds.width * sourceBounds.height) return 0;
  let added = 0;
  for (let localY = 0; localY < sourceBounds.height; localY++) {
    for (let localX = 0; localX < sourceBounds.width; localX++) {
      const sourceIndex = localY * sourceBounds.width + localX;
      if (!(Number(data[sourceIndex]) > threshold)) continue;
      const targetIndex = experienceIndex(bounds, sourceBounds.x + localX, sourceBounds.y + localY);
      if (targetIndex < 0 || target.has(targetIndex)) continue;
      target.add(targetIndex);
      added += 1;
    }
  }
  return added;
}

function addExperiencePointCells(target, points, bounds) {
  if (!Array.isArray(points)) return 0;
  let added = 0;
  for (const point of points) {
    if (Number.isInteger(point)) {
      if (point >= 0 && point < bounds.width * bounds.height && !target.has(point)) {
        target.add(point);
        added += 1;
      }
      continue;
    }
    const x = Number(point?.x);
    const y = Number(point?.y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    const index = experienceIndex(bounds, Math.floor(x), Math.floor(y));
    if (index < 0 || target.has(index)) continue;
    target.add(index);
    added += 1;
  }
  return added;
}

function addExperienceFeaturePoints(target, value, bounds) {
  const payload = payloadOfExperienceValue(value);
  if (!payload || typeof payload !== "object") return 0;
  let added = 0;
  for (const key of ["points", "cells", "coordinates", "path"]) added += addExperiencePointCells(target, payload[key], bounds);
  for (const key of ["items", "paths", "riverItems", "ridgeItems", "valleyItems", "watershedItems", "protectedConnectors", "features"]) {
    if (!Array.isArray(payload[key])) continue;
    for (const item of payload[key]) {
      added += addExperiencePointCells(target, item?.points || item?.cells || item?.coordinates || item?.path, bounds);
    }
  }
  return added;
}

function addExperienceCellValues(target, value, bounds) {
  if (addExperienceMaskCells(target, value, bounds) > 0) return;
  if (Array.isArray(value)) addExperiencePointCells(target, value, bounds);
}

function experienceAccessibleMask(bounds, accessibleCells) {
  if (!Array.isArray(accessibleCells)) return null;
  const mask = new Uint8Array(bounds.width * bounds.height);
  let count = 0;
  for (const cell of accessibleCells) {
    const index = Number.isInteger(cell)
      ? cell >= 0 && cell < mask.length ? cell : -1
      : experienceIndex(bounds, Math.floor(Number(cell?.x)), Math.floor(Number(cell?.y)));
    if (index < 0 || mask[index]) continue;
    mask[index] = 1;
    count += 1;
  }
  return count ? mask : null;
}

function experienceGrid(world, accessibleCells = null) {
  const rawBounds = world?.objectiveBounds || world?.bounds || world?.fragment?.bounds;
  const bounds = normalizeWorldgen45Bounds(rawBounds, "$worldgen45.experience.bounds");
  const area = bounds.width * bounds.height;
  const floorMask = new Uint8Array(area);
  const wallMask = new Uint8Array(area);
  const biomeValues = new Int32Array(area);
  const materialMask = new Uint8Array(area);
  const decorationMask = new Uint8Array(area);
  const landmarkMask = new Uint8Array(area);
  const protectedRouteMask = new Uint8Array(area);
  const playableMask = experienceAccessibleMask(bounds, accessibleCells);
  const fragment = world?.fragment && boundsEqual(world.fragment.bounds, bounds) ? world.fragment : null;
  for (let localY = 0; localY < bounds.height; localY++) {
    for (let localX = 0; localX < bounds.width; localX++) {
      const index = localY * bounds.width + localX;
      const x = bounds.x + localX;
      const y = bounds.y + localY;
      let collision = null;
      let tile = null;
      if (fragment) {
        collision = fragment.floorMask[index] && !fragment.wallMask[index] && !fragment.objectCollisionMask[index] ? 0 : 1;
      } else if (typeof world?.collisionAt === "function") {
        collision = world.collisionAt(x, y);
        if (typeof world?.tileAt === "function") tile = world.tileAt(x, y);
      }
      const floor = collision === 0 || (collision === null && Boolean(fragment?.floorMask[index]) && !fragment?.objectCollisionMask[index]);
      floorMask[index] = floor ? 1 : 0;
      wallMask[index] = floor ? 0 : 1;
      biomeValues[index] = Number.isFinite(Number(fragment?.biomeMap?.[index]))
        ? Number(fragment.biomeMap[index])
        : Number.isFinite(Number(tile?.biome)) ? Number(tile.biome) : 0;
      const materialValue = fragment?.floorMaterialMap?.[index]
        || fragment?.wallMaterialMap?.[index]
        || tile?.floorMaterial
        || tile?.wallMaterial
        || 0;
      materialMask[index] = Number(materialValue) > 0 ? 1 : 0;
      decorationMask[index] = Number(fragment?.decorationMap?.[index] || tile?.decorationIds?.length || 0) > 0 ? 1 : 0;
      const landmarkValue = fragment?.objectMap?.[index]
        || fragment?.objectCollisionMask?.[index]
        || tile?.objectId
        || 0;
      landmarkMask[index] = Number(landmarkValue) > 0 ? 1 : 0;
      protectedRouteMask[index] = Number(fragment?.protectedRouteMask?.[index] || tile?.protectedRoute || 0) > 0 ? 1 : 0;
    }
  }
  return Object.freeze({ bounds, width: bounds.width, height: bounds.height, area, floorMask, wallMask, biomeValues, materialMask, decorationMask, landmarkMask, protectedRouteMask, playableMask });
}

function experienceComponents(grid, mask = grid.floorMask) {
  const { width, height, area } = grid;
  const seen = new Uint8Array(area);
  const components = [];
  for (let start = 0; start < area; start++) {
    if (seen[start] || !mask[start]) continue;
    seen[start] = 1;
    const queue = [start];
    for (let head = 0; head < queue.length; head++) {
      const index = queue[head];
      const x = index % width;
      const y = Math.floor(index / width);
      for (const direction of EXPERIENCE_FOUR_NEIGHBORS) {
        const nextX = x + direction.x;
        const nextY = y + direction.y;
        if (nextX < 0 || nextY < 0 || nextX >= width || nextY >= height) continue;
        const next = nextY * width + nextX;
        if (seen[next] || !mask[next]) continue;
        seen[next] = 1;
        queue.push(next);
      }
    }
    components.push(queue);
  }
  components.sort((left, right) => right.length - left.length);
  return components;
}

function experienceFocusMask(grid) {
  if (grid.playableMask) {
    const mask = new Uint8Array(grid.area);
    for (let index = 0; index < grid.area; index++) {
      if (!grid.playableMask[index] || !grid.floorMask[index]) continue;
      mask[index] = 1;
    }
    const largestPlayable = experienceComponents(grid, mask)[0] || [];
    if (largestPlayable.length) {
      const focus = new Uint8Array(grid.area);
      for (const index of largestPlayable) focus[index] = 1;
      return focus;
    }
  }
  const largest = experienceComponents(grid, grid.floorMask)[0] || [];
  const mask = new Uint8Array(grid.area);
  for (const index of largest) mask[index] = 1;
  return mask;
}

function largestExperienceRectangle(grid, floorMask = grid.floorMask) {
  const { width, height } = grid;
  const heights = new Int32Array(width);
  const stack = new Int32Array(width + 1);
  let best = { area: 0, x: 0, y: 0, width: 0, height: 0 };
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) heights[x] = floorMask[y * width + x] ? heights[x] + 1 : 0;
    let stackSize = 0;
    for (let x = 0; x <= width; x++) {
      const currentHeight = x === width ? 0 : heights[x];
      while (stackSize > 0 && heights[stack[stackSize - 1]] > currentHeight) {
        const bar = stack[--stackSize];
        const left = stackSize > 0 ? stack[stackSize - 1] + 1 : 0;
        const rectangleWidth = x - left;
        const area = heights[bar] * rectangleWidth;
        if (area > best.area) best = {
          area,
          x: left,
          y: y - heights[bar] + 1,
          width: rectangleWidth,
          height: heights[bar]
        };
      }
      if (x < width) stack[stackSize++] = x;
    }
  }
  return Object.freeze({ ...best });
}

function gridDiameter(grid, component, floorMask = grid.floorMask) {
  if (!component?.length) return 0;
  const { width, area } = grid;
  const componentMask = new Uint8Array(area);
  for (const index of component) componentMask[index] = 1;
  const sweep = start => {
    const distances = new Int32Array(area);
    distances.fill(-1);
    const queue = [start];
    distances[start] = 0;
    let farthest = start;
    for (let head = 0; head < queue.length; head++) {
      const current = queue[head];
      if (distances[current] > distances[farthest]) farthest = current;
      const x = current % width;
      const y = Math.floor(current / width);
      for (const direction of EXPERIENCE_FOUR_NEIGHBORS) {
        const nextX = x + direction.x;
        const nextY = y + direction.y;
        if (nextX < 0 || nextY < 0 || nextX >= grid.width || nextY >= grid.height) continue;
        const next = nextY * width + nextX;
        if (!floorMask[next] || !componentMask[next] || distances[next] >= 0) continue;
        distances[next] = distances[current] + 1;
        queue.push(next);
      }
    }
    return { farthest, distance: distances[farthest] };
  };
  return sweep(sweep(component[0]).farthest).distance;
}

function experienceTopologyMetrics(grid) {
  const { bounds, width, height, area, floorMask, protectedRouteMask } = grid;
  const focusMask = experienceFocusMask(grid);
  const totalFloorCells = [];
  const floorCells = [];
  let boundaryEdges = 0;
  let boundaryCells = 0;
  let deadEndCount = 0;
  let branchCellCount = 0;
  let corridorCellCount = 0;
  for (let index = 0; index < area; index++) {
    if (!floorMask[index]) continue;
    totalFloorCells.push(index);
    if (!focusMask[index]) continue;
    floorCells.push(index);
    const x = index % width;
    const y = Math.floor(index / width);
    let neighbors = 0;
    let hasLowDegreeFloorNeighbor = false;
    let hasBoundary = false;
    let allEightNeighborsFloor = true;
    for (const direction of EXPERIENCE_FOUR_NEIGHBORS) {
      const nextX = x + direction.x;
      const nextY = y + direction.y;
      const next = nextX < 0 || nextY < 0 || nextX >= width || nextY >= height ? -1 : nextY * width + nextX;
      if (next >= 0 && focusMask[next]) {
        neighbors += 1;
        let neighborDegree = 0;
        for (const neighborDirection of EXPERIENCE_FOUR_NEIGHBORS) {
          const neighborX = nextX + neighborDirection.x;
          const neighborY = nextY + neighborDirection.y;
          if (neighborX >= 0 && neighborY >= 0 && neighborX < width && neighborY < height && focusMask[neighborY * width + neighborX]) neighborDegree += 1;
        }
        if (neighborDegree <= 2) hasLowDegreeFloorNeighbor = true;
      } else {
        boundaryEdges += 1;
        hasBoundary = true;
      }
    }
    for (const direction of EXPERIENCE_EIGHT_NEIGHBORS) {
      const nextX = x + direction.x;
      const nextY = y + direction.y;
      if (nextX < 0 || nextY < 0 || nextX >= width || nextY >= height || !focusMask[nextY * width + nextX]) {
        allEightNeighborsFloor = false;
        break;
      }
    }
    if (hasBoundary) {
      boundaryCells += 1;
    }
    if (neighbors <= 1) deadEndCount += 1;
    // A fully open room gives almost every cell four neighbours, but that is
    // not route branching. Count junctions only where the floor is actually
    // constrained by a nearby wall; open-space semantics are handled by the
    // semantic richness layer instead.
    if (neighbors >= 3 && hasLowDegreeFloorNeighbor && !allEightNeighborsFloor && x > 1 && y > 1 && x < width - 2 && y < height - 2) branchCellCount += 1;
    if (neighbors === 2) corridorCellCount += 1;
  }
  const allComponents = experienceComponents(grid, floorMask);
  const components = experienceComponents(grid, focusMask);
  const largestComponent = components[0] || [];
  const largestOverallComponent = allComponents[0] || [];
  const largestRectangle = largestExperienceRectangle(grid, focusMask);
  const patternCounts = new Map();
  for (const index of floorCells) {
    const x = index % width;
    const y = Math.floor(index / width);
    let pattern = 0;
    for (let bit = 0; bit < EXPERIENCE_EIGHT_NEIGHBORS.length; bit++) {
      const direction = EXPERIENCE_EIGHT_NEIGHBORS[bit];
      const nextX = x + direction.x;
      const nextY = y + direction.y;
      if (nextX < 0 || nextY < 0 || nextX >= width || nextY >= height) continue;
      if (focusMask[nextY * width + nextX]) pattern |= 1 << bit;
    }
    patternCounts.set(pattern, (patternCounts.get(pattern) || 0) + 1);
  }
  const patternCount = patternCounts.size;
  const dominantPatternCount = Math.max(0, ...patternCounts.values());
  const rowPatterns = new Map();
  const columnPatterns = new Map();
  for (let y = 0; y < height; y++) {
    let row = "";
    for (let x = 0; x < width; x++) row += focusMask[y * width + x] ? "1" : "0";
    rowPatterns.set(row, (rowPatterns.get(row) || 0) + 1);
  }
  for (let x = 0; x < width; x++) {
    let column = "";
    for (let y = 0; y < height; y++) column += focusMask[y * width + x] ? "1" : "0";
    columnPatterns.set(column, (columnPatterns.get(column) || 0) + 1);
  }
  const linePatternDiversity = (rowPatterns.size / Math.max(1, height) + columnPatterns.size / Math.max(1, width)) / 2;
  const regularityScore = +(1 - clampExperience(linePatternDiversity)).toFixed(4);
  const obstacleMask = new Uint8Array(area);
  let meaningfulObstacleCells = 0;
  const obstacleQuadrants = new Set();
  for (let index = 0; index < area; index++) {
    const x = index % width;
    const y = Math.floor(index / width);
    const interior = x > 0 && y > 0 && x < width - 1 && y < height - 1;
    if (!interior || focusMask[index]) continue;
    let floorNeighbors = 0;
    for (const direction of EXPERIENCE_FOUR_NEIGHBORS) {
      const nextX = x + direction.x;
      const nextY = y + direction.y;
      if (nextX >= 0 && nextY >= 0 && nextX < width && nextY < height && focusMask[nextY * width + nextX]) {
        floorNeighbors += 1;
      }
    }
    // A wall that only forms the outside boundary of a disconnected region
    // is not an obstacle in the player's reachable space.  Require at least
    // two adjacent playable cells so isolated interior blockers remain
    // meaningful while detached-component separators do not add richness.
    if (floorNeighbors < 2) continue;
    obstacleMask[index] = 1;
    meaningfulObstacleCells += 1;
    obstacleQuadrants.add(`${x >= width / 2 ? 1 : 0},${y >= height / 2 ? 1 : 0}`);
  }
  for (let index = 0; index < area; index++) {
    if (!grid.landmarkMask[index] || !focusMask[index]) continue;
    const x = index % width;
    const y = Math.floor(index / width);
    if (x <= 0 || y <= 0 || x >= width - 1 || y >= height - 1) continue;
    if (!obstacleMask[index]) {
      obstacleMask[index] = 1;
      meaningfulObstacleCells += 1;
      obstacleQuadrants.add(`${x >= width / 2 ? 1 : 0},${y >= height / 2 ? 1 : 0}`);
    }
  }
  const obstacleComponents = experienceComponents(grid, obstacleMask);
  const focusRouteMask = Uint8Array.from(protectedRouteMask, (value, index) => value && focusMask[index] ? 1 : 0);
  const routeComponents = experienceComponents(grid, focusRouteMask);
  const routeCells = focusRouteMask.reduce((sum, value) => sum + (value ? 1 : 0), 0);
  const branchOrDeadEndCells = branchCellCount + deadEndCount;
  const floorCount = floorCells.length;
  const totalFloorCount = totalFloorCells.length;
  let minFloorX = Infinity;
  let maxFloorX = -Infinity;
  let minFloorY = Infinity;
  let maxFloorY = -Infinity;
  for (const index of largestComponent) {
    const x = index % width;
    const y = Math.floor(index / width);
    minFloorX = Math.min(minFloorX, x);
    maxFloorX = Math.max(maxFloorX, x);
    minFloorY = Math.min(minFloorY, y);
    maxFloorY = Math.max(maxFloorY, y);
  }
  const floorWallBoundaryDensity = roundedExperienceRatio(boundaryEdges, floorCount * 4);
  const boundaryEdgeDensity = roundedExperienceRatio(boundaryEdges, area * 4);
  const largestOpenRectangleAreaRatio = roundedExperienceRatio(largestRectangle.area, area);
  const dominantOpenAreaRatio = roundedExperienceRatio(largestRectangle.area, floorCount);
  const corridorRatio = roundedExperienceRatio(corridorCellCount, floorCount);
  const boundarySignal = floorWallBoundaryDensity >= WORLDGEN45_GAMEPLAY_EXPERIENCE_BASELINE.topology.minimumBoundaryEdgeDensity;
  const openAreaBreakupSignal = dominantOpenAreaRatio <= WORLDGEN45_GAMEPLAY_EXPERIENCE_BASELINE.topology.maximumDominantOpenAreaRatio;
  const patternSignal = patternCount >= WORLDGEN45_GAMEPLAY_EXPERIENCE_BASELINE.topology.minimumLocalPatternCount && regularityScore < WORLDGEN45_GAMEPLAY_EXPERIENCE_BASELINE.topology.maximumRegularityScore;
  const branchSignal = branchOrDeadEndCells >= WORLDGEN45_GAMEPLAY_EXPERIENCE_BASELINE.topology.minimumBranchOrDeadEndCells;
  const corridorSignal = corridorRatio >= WORLDGEN45_GAMEPLAY_EXPERIENCE_BASELINE.topology.minimumCorridorRatio && floorWallBoundaryDensity >= 0.08;
  const obstacleSignal = meaningfulObstacleCells >= WORLDGEN45_GAMEPLAY_EXPERIENCE_BASELINE.topology.minimumObstacleCells && obstacleQuadrants.size >= 2;
  const structureSignal = branchSignal || corridorSignal;
  const regularPattern = regularityScore >= WORLDGEN45_GAMEPLAY_EXPERIENCE_BASELINE.topology.maximumRegularityScore
    && linePatternDiversity <= 0.12
    && corridorRatio < 0.35;
  const flatMonotone = dominantOpenAreaRatio >= 0.88
    && regularityScore >= WORLDGEN45_GAMEPLAY_EXPERIENCE_BASELINE.topology.maximumRegularityScore
    && meaningfulObstacleCells <= 2
    && branchOrDeadEndCells <= 2;
  const signals = Object.freeze({
    boundary: boundarySignal,
    openAreaBreakup: openAreaBreakupSignal,
    localPatternDiversity: patternSignal,
    routeBranchStructure: structureSignal,
    meaningfulObstacleDistribution: obstacleSignal
  });
  const signalCount = Object.values(signals).filter(Boolean).length;
  const boundaryScore = clampExperience(floorWallBoundaryDensity / 0.18);
  const openAreaScore = clampExperience(1 - dominantOpenAreaRatio);
  const patternScore = clampExperience((patternCount - 2) / 8) * (1 - clampExperience((dominantPatternCount / Math.max(1, floorCount) - 0.7) / 0.3));
  const structureScore = clampExperience(branchOrDeadEndCells / Math.max(2, floorCount * 0.08), 0, 1);
  const obstacleScore = clampExperience(meaningfulObstacleCells / Math.max(4, floorCount * 0.12)) * clampExperience(obstacleQuadrants.size / 4);
  const unpenalizedScore = 0.22 * boundaryScore + 0.26 * openAreaScore + 0.18 * patternScore + 0.18 * structureScore + 0.16 * obstacleScore;
  const score = +(unpenalizedScore * (regularPattern || flatMonotone ? 0.35 : 1)).toFixed(4);
  return Object.freeze({
    bounds,
    floorCells: totalFloorCount,
    playableFloorCells: floorCount,
    floorRatio: roundedExperienceRatio(totalFloorCount, area),
    playableFloorRatio: roundedExperienceRatio(floorCount, area),
    wallCells: area - totalFloorCount,
    wallRatio: roundedExperienceRatio(area - totalFloorCount, area),
    floorWallBoundaryEdges: boundaryEdges,
    floorWallBoundaryCells: boundaryCells,
    floorWallBoundaryDensity,
    boundaryEdgeDensity,
    connectedComponentCount: allComponents.length,
    largestConnectedComponentCells: largestOverallComponent.length,
    largestConnectedComponentRatio: roundedExperienceRatio(largestOverallComponent.length, totalFloorCount),
    largestOpenRectangleCells: largestRectangle.area,
    largestOpenRectangle: Object.freeze({ x: bounds.x + largestRectangle.x, y: bounds.y + largestRectangle.y, width: largestRectangle.width, height: largestRectangle.height }),
    largestOpenRectangleAreaRatio,
    dominantOpenAreaRatio,
    horizontalSpan: largestComponent.length ? maxFloorX - minFloorX + 1 : 0,
    verticalSpan: largestComponent.length ? maxFloorY - minFloorY + 1 : 0,
    diameter: gridDiameter(grid, largestComponent, focusMask),
    deadEndCount,
    deadEndRatio: roundedExperienceRatio(deadEndCount, floorCount),
    branchCellCount,
    branchRatio: roundedExperienceRatio(branchCellCount, floorCount),
    corridorCellCount,
    corridorRatio,
    localTopologyPatternCount: patternCount,
    localTopologyPatternDiversity: +clampExperience(patternCount / 16).toFixed(4),
    dominantLocalTopologyPatternRatio: roundedExperienceRatio(dominantPatternCount, floorCount),
    linePatternDiversity: +linePatternDiversity.toFixed(4),
    regularityScore,
    routeCells,
    routeComponentCount: routeComponents.length,
    meaningfulObstacleCells,
    meaningfulObstacleRatio: roundedExperienceRatio(meaningfulObstacleCells, area),
    meaningfulObstacleComponentCount: obstacleComponents.length,
    meaningfulObstacleQuadrants: obstacleQuadrants.size,
    flatMonotone,
    regularPattern,
    signals,
    signalCount,
    score
  });
}

function experienceSemanticMetrics(grid, options) {
  const focusMask = experienceFocusMask(grid);
  const context = {
    ...(isPlainObject(options) ? options : {}),
    ...(isPlainObject(options?.semantic) ? options.semantic : {}),
    ...(isPlainObject(options?.semanticContext) ? options.semanticContext : {})
  };
  const view = context.view || options?.view || null;
  const plan = context.geographyPlan || options?.geographyPlan || null;
  const k1Cells = new Set();
  const k2Cells = new Set();
  const protectedRouteCells = new Set();
  const ecotoneCells = new Set();
  const materialCells = new Set();
  const decorationCells = new Set();
  const landmarkCells = new Set();
  for (let index = 0; index < grid.area; index++) {
    if (grid.protectedRouteMask[index] && focusMask[index]) {
      protectedRouteCells.add(index);
      k2Cells.add(index);
    }
    if (grid.materialMask[index] && focusMask[index]) materialCells.add(index);
    if (grid.decorationMask[index] && focusMask[index]) decorationCells.add(index);
    if (grid.landmarkMask[index] && focusMask[index]) landmarkCells.add(index);
  }
  for (const key of ["k1Masks", "k1InfluenceMasks", "k1Influence", "primaryNaturalFeatures"]) {
    const source = context[key];
    if (!source) continue;
    if (Array.isArray(source)) for (const value of source) addExperienceMaskCells(k1Cells, value, grid.bounds);
    else if (isPlainObject(source)) for (const value of Object.values(source)) addExperienceMaskCells(k1Cells, value, grid.bounds);
  }
  for (const [id, typed] of Object.entries(view?.primaryNaturalFeatures || view?.k1 || {})) {
    const payload = payloadOfExperienceValue(typed);
    for (const key of ["riverMask", "ridgeMask", "valleyMask", "coastMask", "watershedIds"]) addExperienceMaskCells(k1Cells, payload?.[key], grid.bounds);
    addExperienceFeaturePoints(k1Cells, payload, grid.bounds);
  }
  for (const key of ["k2Masks", "k2InfluenceMasks", "k2Influence", "secondaryFeatures"]) {
    const source = context[key];
    if (!source) continue;
    if (Array.isArray(source)) for (const value of source) addExperienceMaskCells(k2Cells, value, grid.bounds);
    else if (isPlainObject(source)) for (const value of Object.values(source)) addExperienceMaskCells(k2Cells, value, grid.bounds);
  }
  for (const typed of Object.values(view?.secondaryFeatures || view?.k2 || {})) {
    const payload = payloadOfExperienceValue(typed);
    addExperienceMaskCells(k2Cells, payload?.raster, grid.bounds);
    addExperienceMaskCells(k2Cells, payload?.canonicalRaster, grid.bounds);
    // K2 connector points are requested metadata.  The raster and
    // materialized items above are the authoritative route geometry because
    // land-only K2 may repair those requested endpoints.
    addExperienceFeaturePoints(k2Cells, {
      items: payload?.items || payload?.paths || payload?.features
    }, grid.bounds);
  }
  for (const key of ["ecotoneMasks", "ecotoneEvidenceMasks", "ecotoneEvidence"]) {
    const source = context[key];
    if (!source) continue;
    if (Array.isArray(source)) for (const value of source) addExperienceMaskCells(ecotoneCells, value, grid.bounds);
    else if (isPlainObject(source)) for (const value of Object.values(source)) addExperienceMaskCells(ecotoneCells, value, grid.bounds);
  }
  for (const typed of Object.values(view?.ecotonePlans || view?.ecotones || {})) {
    const payload = payloadOfExperienceValue(typed);
    addExperienceMaskCells(ecotoneCells, payload?.data, grid.bounds);
    addExperienceMaskCells(ecotoneCells, payload?.transitionStrength, grid.bounds);
    addExperienceMaskCells(ecotoneCells, payload?.density, grid.bounds);
  }
  for (const key of ["materialMap", "materialMask", "materialCells", "materials"]) addExperienceCellValues(materialCells, context[key], grid.bounds);
  for (const key of ["decorationMap", "decorationMask", "decorationCells", "decorations"]) addExperienceCellValues(decorationCells, context[key], grid.bounds);
  for (const key of ["landmarkMap", "landmarkMask", "landmarkCells", "landmarks"]) addExperienceCellValues(landmarkCells, context[key], grid.bounds);

  const intent = context.settlementIntent || view?.settlementIntent || plan?.settlementIntent || null;
  const settlementAnchorCells = new Set();
  const settlementRoles = new Set();
  const anchors = Array.isArray(intent?.anchors) ? intent.anchors : [];
  for (const anchor of anchors) {
    const index = experienceIndex(grid.bounds, Math.floor(Number(anchor?.x)), Math.floor(Number(anchor?.y)));
    if (index < 0 || !focusMask[index]) continue;
    settlementAnchorCells.add(index);
    landmarkCells.add(index);
    if (typeof anchor?.role === "string" && anchor.role.length) settlementRoles.add(anchor.role);
  }
  for (const cells of [k1Cells, k2Cells, protectedRouteCells, ecotoneCells, materialCells, decorationCells, landmarkCells]) {
    for (const index of cells) if (!focusMask[index]) cells.delete(index);
  }
  const biomeSet = new Set();
  let biomeBoundaryEdges = 0;
  const biomeBoundaryCells = new Set();
  for (let index = 0; index < grid.area; index++) {
    if (!focusMask[index]) continue;
    biomeSet.add(grid.biomeValues[index]);
    const x = index % grid.width;
    const y = Math.floor(index / grid.width);
    for (const direction of [{ x: 1, y: 0 }, { x: 0, y: 1 }]) {
      const nextX = x + direction.x;
      const nextY = y + direction.y;
      if (nextX >= grid.width || nextY >= grid.height) continue;
      const next = nextY * grid.width + nextX;
      if (!focusMask[next] || grid.biomeValues[next] === grid.biomeValues[index]) continue;
      biomeBoundaryEdges += 1;
      biomeBoundaryCells.add(index);
      biomeBoundaryCells.add(next);
    }
  }
  const k1FeatureCount = Object.keys(view?.primaryNaturalFeatures || view?.k1 || {}).length;
  const k2FeatureCount = Object.keys(view?.secondaryFeatures || view?.k2 || {}).length;
  const ecotoneProfileCount = Object.keys(view?.ecotonePlans || view?.ecotones || {}).length;
  const semanticInfluenceCells = new Set([...k1Cells, ...k2Cells, ...ecotoneCells, ...materialCells, ...decorationCells, ...landmarkCells]);
  const biomeVariation = biomeSet.size >= WORLDGEN45_GAMEPLAY_EXPERIENCE_BASELINE.semantic.minimumBiomeDiversity;
  const biomeBoundary = biomeBoundaryEdges > 0;
  const k1Influence = k1Cells.size >= WORLDGEN45_GAMEPLAY_EXPERIENCE_BASELINE.semantic.minimumInfluencedCells;
  const k2Influence = k2Cells.size >= WORLDGEN45_GAMEPLAY_EXPERIENCE_BASELINE.semantic.minimumInfluencedCells;
  const protectedRouteInfluence = protectedRouteCells.size >= WORLDGEN45_GAMEPLAY_EXPERIENCE_BASELINE.semantic.minimumInfluencedCells;
  const ecotoneEvidence = ecotoneCells.size >= WORLDGEN45_GAMEPLAY_EXPERIENCE_BASELINE.semantic.minimumInfluencedCells;
  const materialChannel = materialCells.size > 0;
  const decorationChannel = decorationCells.size > 0;
  const landmarkChannel = landmarkCells.size > 0;
  const settlementSemantics = settlementAnchorCells.size >= WORLDGEN45_GAMEPLAY_EXPERIENCE_BASELINE.semantic.minimumSettlementAnchorCells || settlementRoles.size >= 2;
  const intentionalOpenSpace = context.intentionalOpenSpace === true || context.openSpaceIntent === true;
  const signals = Object.freeze({
    biomeVariation,
    biomeBoundary,
    k1Influence,
    k2Influence,
    protectedRouteInfluence,
    ecotoneEvidence,
    materialChannel,
    decorationChannel,
    landmarkChannel,
    settlementSemantics,
    intentionalOpenSpace
  });
  const signalCount = Object.values(signals).filter(Boolean).length;
  const area = grid.area;
  const score = +(0.16 * clampExperience((biomeSet.size - 1) / 3)
    + 0.14 * clampExperience(biomeBoundaryEdges / Math.max(2, area * 0.08))
    + 0.16 * clampExperience(k1Cells.size / Math.max(4, area * 0.08))
    + 0.16 * clampExperience(k2Cells.size / Math.max(4, area * 0.08))
    + 0.1 * clampExperience(ecotoneCells.size / Math.max(4, area * 0.05))
    + 0.1 * (materialChannel ? 1 : 0)
    + 0.1 * (decorationChannel ? 1 : 0)
    + 0.1 * (landmarkChannel || settlementSemantics ? 1 : 0)
    + (intentionalOpenSpace ? 0.08 : 0)).toFixed(4);
  return Object.freeze({
    biomeDiversity: biomeSet.size,
    biomeBoundaryEdges,
    biomeBoundaryCells: biomeBoundaryCells.size,
    biomeBoundaryDensity: roundedExperienceRatio(biomeBoundaryEdges, area * 2),
    k1InfluencedCells: k1Cells.size,
    k1InfluencedRatio: roundedExperienceRatio(k1Cells.size, area),
    k1FeatureCount,
    k2InfluencedCells: k2Cells.size,
    k2InfluencedRatio: roundedExperienceRatio(k2Cells.size, area),
    k2FeatureCount,
    protectedRouteInfluencedCells: protectedRouteCells.size,
    protectedRouteInfluencedRatio: roundedExperienceRatio(protectedRouteCells.size, area),
    ecotoneEvidenceCells: ecotoneCells.size,
    ecotoneEvidenceRatio: roundedExperienceRatio(ecotoneCells.size, area),
    ecotoneProfileCount,
    materialCells: materialCells.size,
    materialRatio: roundedExperienceRatio(materialCells.size, area),
    decorationCells: decorationCells.size,
    decorationRatio: roundedExperienceRatio(decorationCells.size, area),
    landmarkCells: landmarkCells.size,
    landmarkRatio: roundedExperienceRatio(landmarkCells.size, area),
    semanticInfluenceCells: semanticInfluenceCells.size,
    settlementIntentPresent: Boolean(intent),
    settlementAnchorCount: anchors.length,
    settlementAnchorCells: settlementAnchorCells.size,
    settlementRoleDiversity: settlementRoles.size,
    settlementBounds: intent?.bounds || null,
    intentionalOpenSpace,
    signals,
    signalCount,
    score
  });
}

export function gameplayExperienceReport(world, optionsValue = {}) {
  const options = normalizeGameplayExperienceOptions(optionsValue);
  const grid = experienceGrid(world, options.accessibleCells || null);
  const topology = experienceTopologyMetrics(grid);
  const semantic = experienceSemanticMetrics(grid, options);
  const minimumQuality = options.minimumQuality || gameplayQualityReport(world, options.accessibleCells || null);
  const minimumQualityGate = options.minimumQualityGate || evaluateGameplayQuality(minimumQuality, {
    requireBiomeDiversity: options.requireBiomeDiversity === undefined ? null : options.requireBiomeDiversity
  });
  return Object.freeze({
    version: WORLDGEN45_GAMEPLAY_EXPERIENCE_VERSION,
    bounds: grid.bounds,
    dimensions: Object.freeze({ width: grid.width, height: grid.height }),
    area: grid.area,
    minimumQuality,
    minimumQualityGate,
    minimumPlayabilityPass: minimumQualityGate.pass === true,
    floorRatio: topology.floorRatio,
    wallRatio: topology.wallRatio,
    topology,
    semantic,
    topologyRichnessScore: topology.score,
    semanticRichnessScore: semantic.score,
    selectedWindow: options.selectedWindow || null,
    repairMetadata: options.repairMetadata || null
  });
}

function readMinimumPlayabilityEvidence(value) {
  if (value === undefined || value === null) return null;
  if (typeof value === "boolean") return value;
  if (isPlainObject(value) && typeof value.pass === "boolean") return value.pass;
  return false;
}

export function evaluateGameplayExperience(report, { thresholds = {}, minimumPlayability = null } = {}) {
  const thresholdInput = isPlainObject(thresholds) ? thresholds : {};
  const topologyThresholds = {
    ...WORLDGEN45_GAMEPLAY_EXPERIENCE_BASELINE.topology,
    ...(isPlainObject(thresholdInput.topology) ? thresholdInput.topology : {}),
    ...(Object.fromEntries(Object.entries(thresholdInput).filter(([key]) => key in WORLDGEN45_GAMEPLAY_EXPERIENCE_BASELINE.topology)))
  };
  const semanticThresholds = {
    ...WORLDGEN45_GAMEPLAY_EXPERIENCE_BASELINE.semantic,
    ...(isPlainObject(thresholdInput.semantic) ? thresholdInput.semantic : {})
  };
  const topology = report?.topology || report || {};
  const semantic = report?.semantic || report?.semantics || {};
  const reportMinimumEvidence = [
    report?.minimumQualityGate,
    report?.minimumPlayability,
    report?.qualityGate,
    report?.minimumPlayabilityPass
  ].map(readMinimumPlayabilityEvidence).filter(value => value !== null);
  const callerMinimumPass = readMinimumPlayabilityEvidence(minimumPlayability);
  const minimumEvidence = [
    ...reportMinimumEvidence,
    ...(callerMinimumPass === null ? [] : [callerMinimumPass])
  ];
  const hasMinimumPlayabilityEvidence = minimumEvidence.length > 0;
  const minimumPlayabilityPass = hasMinimumPlayabilityEvidence && minimumEvidence.every(Boolean);
  const topologyReasons = [];
  if (topology.flatMonotone === true) topologyReasons.push("flat-monotone topology");
  if (topology.regularPattern === true) topologyReasons.push("regular topology pattern");
  if (Number(topology.signalCount || 0) < topologyThresholds.minimumSignals) topologyReasons.push(`topology signals ${topology.signalCount || 0} < ${topologyThresholds.minimumSignals}`);
  if (Number(topology.score || 0) < topologyThresholds.minimumScore) topologyReasons.push(`topology score ${topology.score || 0} < ${topologyThresholds.minimumScore}`);
  const topologyPass = topology.flatMonotone !== true
    && topology.regularPattern !== true
    && Number(topology.signalCount || 0) >= topologyThresholds.minimumSignals
    && Number(topology.score || 0) >= topologyThresholds.minimumScore;
  const semanticReasons = [];
  if (Number(semantic.signalCount || 0) < semanticThresholds.minimumSignals) semanticReasons.push(`semantic signals ${semantic.signalCount || 0} < ${semanticThresholds.minimumSignals}`);
  if (Number(semantic.score || 0) < semanticThresholds.minimumScore) semanticReasons.push(`semantic score ${semantic.score || 0} < ${semanticThresholds.minimumScore}`);
  const semanticPass = Number(semantic.signalCount || 0) >= semanticThresholds.minimumSignals
    && Number(semantic.score || 0) >= semanticThresholds.minimumScore;
  const reasons = [];
  if (!hasMinimumPlayabilityEvidence) reasons.push("minimum playability evidence missing");
  if (!minimumPlayabilityPass) reasons.push("minimum playability gate failed");
  if (!topologyPass && !semanticPass) reasons.push(...topologyReasons, ...semanticReasons);
  return Object.freeze({
    version: WORLDGEN45_GAMEPLAY_EXPERIENCE_VERSION,
    pass: minimumPlayabilityPass && (topologyPass || semanticPass),
    minimumPlayabilityPass,
    topology: Object.freeze({
      pass: topologyPass,
      score: Number(topology.score || 0),
      signalCount: Number(topology.signalCount || 0),
      flatMonotone: topology.flatMonotone === true,
      regularPattern: topology.regularPattern === true,
      reasons: Object.freeze(topologyReasons)
    }),
    semantic: Object.freeze({
      pass: semanticPass,
      score: Number(semantic.score || 0),
      signalCount: Number(semantic.signalCount || 0),
      reasons: Object.freeze(semanticReasons)
    }),
    reasons: Object.freeze(reasons),
    thresholds: Object.freeze({
      topology: Object.freeze({ ...topologyThresholds }),
      semantic: Object.freeze({ ...semanticThresholds })
    })
  });
}

export function gameplayQualityReport(world, accessibleCells = null, { measureDetached = false } = {}) {
  const bounds = world.objectiveBounds;
  const area = Math.max(1, bounds.width * bounds.height);
  const floorMask = new Uint8Array(area);
  const floorIndex = (x, y) => (y - bounds.y) * bounds.width + x - bounds.x;
  const isFloor = (x, y) => x >= bounds.x && y >= bounds.y
    && x < bounds.x + bounds.width && y < bounds.y + bounds.height
    && floorMask[floorIndex(x, y)] !== 0;
  const floorCells = [];
  for (let y = bounds.y; y < bounds.y + bounds.height; y++) {
    for (let x = bounds.x; x < bounds.x + bounds.width; x++) {
      if (world.collisionAt(x, y)) continue;
      floorMask[floorIndex(x, y)] = 1;
      floorCells.push({ x, y });
    }
  }
  const seen = new Set();
  const components = [];
  for (const cell of floorCells) {
    const key = `${cell.x},${cell.y}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const queue = [cell];
    const region = [];
    for (let head = 0; head < queue.length; head++) {
      const current = queue[head];
      region.push(current);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = current.x + dx;
        const y = current.y + dy;
        const nextKey = `${x},${y}`;
        if (seen.has(nextKey) || !isFloor(x, y)) continue;
        seen.add(nextKey);
        queue.push({ x, y });
      }
    }
    components.push(region);
  }
  components.sort((left, right) => right.length - left.length);
  const largest = components[0] || [];
  const span = regionSpan(largest);
  let deadEndCount = 0;
  for (const cell of floorCells) {
    let neighbors = 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (isFloor(cell.x + dx, cell.y + dy)) neighbors += 1;
    if (neighbors <= 1) deadEndCount += 1;
  }
  const biomes = new Set();
  for (const cell of floorCells) {
    const biome = world.tileAt(cell.x, cell.y)?.biome ?? 0;
    biomes.add(Number.isFinite(Number(biome)) ? Math.floor(Number(biome)) : 0);
  }
  return Object.freeze({
    version: WORLDGEN45_GAMEPLAY_QUALITY_VERSION,
    bounds,
    dimensions: Object.freeze({ width: bounds.width, height: bounds.height }),
    area,
    totalFloorCells: floorCells.length,
    floorRatio: +(floorCells.length / area).toFixed(4),
    accessibleCells: Array.isArray(accessibleCells) ? accessibleCells.length : largest.length,
    componentCount: components.length,
    ...(measureDetached ? { largestDetachedComponent: components[1]?.length ?? 0 } : {}),
    largestRegionCells: largest.length,
    largestRegionRatio: +(largest.length / Math.max(1, floorCells.length)).toFixed(4),
    largestRegionAreaRatio: +(largest.length / area).toFixed(4),
    horizontalSpan: span.horizontalSpan,
    verticalSpan: span.verticalSpan,
    diameter: approximateDiameter(largest, isFloor),
    deadEndCount,
    deadEndRatio: +(deadEndCount / Math.max(1, floorCells.length)).toFixed(4),
    biomeDiversity: biomes.size
  });
}

export function evaluateGameplayQuality(report, { thresholds = {}, requireBiomeDiversity = null } = {}) {
  const baseline = { ...WORLDGEN45_GAMEPLAY_QUALITY_BASELINE.thresholds, ...thresholds };
  const reasons = [];
  const width = report.bounds.width;
  const height = report.bounds.height;
  const minimumFloorCells = Math.max(MIN_PLAYABLE_REGION, Math.ceil(report.area * baseline.minimumFloorAreaRatio));
  const minimumLargestCells = Math.max(MIN_PLAYABLE_REGION, Math.ceil(report.area * baseline.minimumLargestRegionAreaRatio));
  const minimumSpanX = Math.max(3, Math.ceil(width * baseline.minimumSpanRatio));
  const minimumSpanY = Math.max(3, Math.ceil(height * baseline.minimumSpanRatio));
  const minimumDiameter = Math.max(6, Math.ceil(Math.hypot(width, height) * baseline.minimumDiameterRatio));
  const biomeRequirement = requireBiomeDiversity === null ? baseline.minimumBiomeDiversity : requireBiomeDiversity;
  if (report.totalFloorCells < minimumFloorCells) reasons.push(`floor cells ${report.totalFloorCells} < ${minimumFloorCells}`);
  if (report.largestRegionCells < minimumLargestCells) reasons.push(`largest region ${report.largestRegionCells} < ${minimumLargestCells}`);
  if (report.largestRegionRatio < baseline.minimumLargestRegionRatio) reasons.push(`largest region ratio ${report.largestRegionRatio} < ${baseline.minimumLargestRegionRatio}`);
  if (report.horizontalSpan < minimumSpanX) reasons.push(`horizontal span ${report.horizontalSpan} < ${minimumSpanX}`);
  if (report.verticalSpan < minimumSpanY) reasons.push(`vertical span ${report.verticalSpan} < ${minimumSpanY}`);
  if (report.diameter < minimumDiameter) reasons.push(`diameter ${report.diameter} < ${minimumDiameter}`);
  if (report.deadEndRatio > baseline.maximumDeadEndRatio) reasons.push(`dead-end ratio ${report.deadEndRatio} > ${baseline.maximumDeadEndRatio}`);
  if (biomeRequirement > 0 && report.biomeDiversity < biomeRequirement) reasons.push(`biome diversity ${report.biomeDiversity} < ${biomeRequirement}`);
  return Object.freeze({
    version: WORLDGEN45_GAMEPLAY_QUALITY_VERSION,
    pass: reasons.length === 0,
    reasons: Object.freeze(reasons),
    thresholds: Object.freeze({
      minimumFloorAreaRatio: baseline.minimumFloorAreaRatio,
      minimumLargestRegionAreaRatio: baseline.minimumLargestRegionAreaRatio,
      minimumFloorCells,
      minimumLargestCells,
      minimumLargestRegionRatio: baseline.minimumLargestRegionRatio,
      minimumSpanX,
      minimumSpanY,
      minimumDiameter,
      maximumDeadEndRatio: baseline.maximumDeadEndRatio,
      minimumBiomeDiversity: biomeRequirement
    })
  });
}

function summarizeGeographyRepairOperations(operations, requestedArea, fallback = {}) {
  const area = Math.max(1, Number(requestedArea) || 1);
  const normalizedOperations = operations.map(operation => Object.freeze({
    ...operation,
    changedRatio: +(Number(operation.changedCells || 0) / area).toFixed(4)
  }));
  const latest = normalizedOperations[normalizedOperations.length - 1] || {};
  const changedCells = normalizedOperations.reduce((sum, operation) => sum + Number(operation.changedCells || 0), 0);
  const strategies = normalizedOperations
    .map(operation => operation.strategy)
    .filter(strategy => typeof strategy === "string" && strategy !== "none");
  const reasons = normalizedOperations
    .filter(operation => operation.repaired === true)
    .map(operation => operation.reason)
    .filter(reason => typeof reason === "string");
  const summary = {
    ...fallback,
    ...latest,
    repaired: normalizedOperations.some(operation => operation.repaired === true),
    changedCells,
    changedRatio: +(changedCells / area).toFixed(4),
    reason: reasons.join("+") || latest.reason || fallback.reason || "no-repair-performed",
    strategy: strategies.join("+") || latest.strategy || fallback.strategy || "none",
    repairOperations: Object.freeze(normalizedOperations)
  };
  if (normalizedOperations.length > 1) {
    delete summary.operation;
    delete summary.maxChangedCells;
    delete summary.qualityRepairInspectionCount;
    delete summary.qualityRepairInspectionLimit;
  } else if (normalizedOperations.length === 0) {
    delete summary.operation;
    delete summary.maxChangedCells;
    delete summary.qualityRepairInspectionCount;
    delete summary.qualityRepairInspectionLimit;
  }
  return Object.freeze(summary);
}

function resultFromFragment(runtime, entry, definition, fragment, seed, extra = {}, {
  requireQualityPass = false,
  requireExperiencePass = false,
  experienceContext = null,
  telemetry = null,
  repairableFloorMask = null,
  expectedTopologyMask = null,
  postRepairHook = null,
  k1Execution = null,
  requireContinentalContinuity = false
} = {}) {
  let playable;
  let quality;
  let qualityGate;
  const qualityThresholds = entry.resourceKind === "worldGeography"
    ? deriveGeographyQualityThresholds(fragment.bounds, expectedTopologyMask)
    : {};
  let activeSemanticProjection = extra.semanticProjection || null;
  const reportQuality = () => gameplayQualityReport(playable.world, playable.accessibleCells,
    { measureDetached: requireContinentalContinuity });
  const refreshSemanticProjection = () => {
    const view = experienceContext?.view;
    if (entry.resourceKind !== "worldGeography" || !view) return;
    activeSemanticProjection = projectGeographyVisuals(
      playable.world.fragment,
      view,
      playable.world.objectiveBounds,
      experienceContext?.localProjectionContext || undefined
    );
    playable.world.fragment.compatibility = {
      ...(playable.world.fragment.compatibility || {}),
      worldgen45: {
        ...(playable.world.fragment.compatibility?.worldgen45 || {}),
        semanticProjection: activeSemanticProjection
      }
    };
  };
  const evaluatePlayability = () => {
    const requestedBounds = extra.geographyAttempt?.requestedBounds || fragment.bounds;
    const requestedArea = requestedBounds.width * requestedBounds.height;
    playable = fixedPlayableWorld(fragment, { repairableFloorMask, requestedArea, k1Execution });
    const initialRepair = playable.repairMetadata?.gameplayBridge || {};
    playable.repairMetadata = Object.freeze({
      gameplayBridge: summarizeGeographyRepairOperations(
        initialRepair.repairOperations || [],
        requestedArea,
        initialRepair
      )
    });
    quality = reportQuality();
    qualityGate = evaluateGameplayQuality(quality, {
      thresholds: qualityThresholds,
      requireBiomeDiversity: entry.resourceKind === "worldGeography" ? 1 : null
    });
    if (!qualityGate.pass && entry.resourceKind === "worldGeography") {
      const repairBudget = Math.max(MIN_PLAYABLE_REGION * 4, Math.floor(requestedArea * 0.25));
      let repaired;
      try {
        repaired = qualityRepairForFragment(playable.world.fragment, {
          requireBiomeDiversity: 1,
          maxChangedCells: repairBudget,
          repairableFloorMask,
          thresholds: qualityThresholds
        });
      } catch (error) {
        const operationMetadata = error?.repairMetadata || error?.details?.repairMetadata || error?.details;
        const previous = playable.repairMetadata?.gameplayBridge || {};
        if (operationMetadata && typeof operationMetadata === "object"
          && typeof operationMetadata.repaired === "boolean"
          && Number.isFinite(operationMetadata.changedCells)) {
          const operations = [
            ...(previous.repairOperations || []),
            { ...operationMetadata, operation: "quality" }
          ];
          const summary = summarizeGeographyRepairOperations(operations, requestedArea, previous);
          playable.repairMetadata = Object.freeze({ gameplayBridge: summary });
          error.repairMetadata = playable.repairMetadata;
        } else {
          error.repairMetadata = playable.repairMetadata;
          error.repairEvidenceUnavailable = true;
        }
        throw error;
      }
      const previous = playable.repairMetadata?.gameplayBridge || {};
      const operations = [
        ...(previous.repairOperations || []),
        { ...repaired.metadata, operation: "quality" }
      ];
      playable.repairMetadata = Object.freeze({
        gameplayBridge: summarizeGeographyRepairOperations(operations, requestedArea, previous)
      });
      k1Execution?.checkpoint('quality-repair', repaired.fragment, { evidence: repaired.metadata });
      if (repaired.metadata.qualityPass) {
        ensureWorldgen45FloorBindings(repaired.fragment);
        k1Execution?.checkpoint('quality-bindings', repaired.fragment);
        playable.world.fragment = repaired.fragment;
        refreshSemanticProjection();
        k1Execution?.checkpoint('refresh-projection', playable.world.fragment);
        playable.accessibleCells = largestWorldFloorRegion(playable.world, playable.world.objectiveBounds, { minimum: MIN_PLAYABLE_REGION });
        quality = reportQuality();
        qualityGate = evaluateGameplayQuality(quality, { thresholds: qualityThresholds, requireBiomeDiversity: 1 });
      }
      else {
        k1Execution?.checkpoint('quality-bindings', playable.world.fragment, { skipped: true });
        k1Execution?.checkpoint('refresh-projection', playable.world.fragment, { skipped: true });
      }
    }
    else {
      k1Execution?.checkpoint('quality-repair', playable.world.fragment, { skipped: true });
      k1Execution?.checkpoint('quality-bindings', playable.world.fragment, { skipped: true });
      k1Execution?.checkpoint('refresh-projection', playable.world.fragment, { skipped: true });
    }
  };
  try {
    if (telemetry) telemetry.measureStage("playability-evaluation", evaluatePlayability);
    else evaluatePlayability();
  } catch (error) {
    if (playable?.repairMetadata && !error?.repairMetadata) {
      error.repairMetadata = playable.repairMetadata;
    }
    throw error;
  }
  if (requireContinentalContinuity) {
    const maximumDetachedComponent = GATE_N_MAJOR_CONTINENTAL_REGION_CELLS - 1;
    const reasons = quality.largestDetachedComponent > maximumDetachedComponent
      ? [...qualityGate.reasons, `detached continent cells ${quality.largestDetachedComponent} > ${maximumDetachedComponent}`]
      : qualityGate.reasons;
    qualityGate = Object.freeze({
      ...qualityGate,
      pass: reasons.length === 0,
      reasons: Object.freeze(reasons),
      thresholds: Object.freeze({ ...qualityGate.thresholds, maximumDetachedComponent })
    });
  }
  if (requireQualityPass && !qualityGate.pass) {
    throw new Worldgen45GameplayQualityError(
      `WorldGen 4.5 ${entry.resourceKind} quality gate failed (${qualityGate.reasons.join("; ")})`,
      { entry, quality, qualityGate, repairMetadata: playable.repairMetadata }
    );
  }
  if (typeof postRepairHook === "function") {
    try {
      const recheckMMEComposite = postRepairHook(playable.world.fragment, playable.repairMetadata);
      // Only the optional composite writer changes topology after repair. Reuse
      // frozen thresholds and actual final accessibility; never repair its shape.
      if (recheckMMEComposite === true) {
        playable.accessibleCells = largestWorldFloorRegion(playable.world, playable.world.objectiveBounds, { minimum: MIN_PLAYABLE_REGION });
        quality = gameplayQualityReport(playable.world, playable.accessibleCells);
        qualityGate = evaluateGameplayQuality(quality, { thresholds: qualityThresholds, requireBiomeDiversity: 1 });
        if (!qualityGate.pass) throw new Worldgen45GeographyError('MME composite final quality failure', {
          category: 'quality-failure', stage: 'mme-composite-placement', retryable: false, details: {quality,qualityGate}
        });
      }
    } catch (error) {
      if (playable?.repairMetadata && !error?.repairMetadata) error.repairMetadata = playable.repairMetadata;
      throw error;
    }
  }
  let experience;
  let experienceGate;
  const evaluateExperience = () => {
    experience = gameplayExperienceReport(playable.world, {
      ...(experienceContext || {}),
      ...(activeSemanticProjection ? { semanticProjection: activeSemanticProjection } : {}),
      accessibleCells: playable.accessibleCells,
      minimumQuality: quality,
      minimumQualityGate: qualityGate
    });
    experienceGate = evaluateGameplayExperience(experience, { minimumPlayability: qualityGate });
  };
  try {
    if (telemetry) telemetry.measureStage("experience-evaluation", evaluateExperience);
    else evaluateExperience();
  } catch (error) {
    if (playable?.repairMetadata && !error?.repairMetadata) {
      error.repairMetadata = playable.repairMetadata;
    }
    throw error;
  }
  if (requireExperiencePass && !experienceGate.pass) {
    const error = new Worldgen45GameplayQualityError(
      `WorldGen 4.5 ${entry.resourceKind} experience gate failed (${experienceGate.reasons.join("; ")})`,
      { entry, quality, qualityGate, repairMetadata: playable.repairMetadata }
    );
    error.experience = experience;
    error.experienceGate = experienceGate;
    throw error;
  }
  return {
    ...playable,
    quality,
    qualityGate,
    experience,
    experienceGate,
    ...extra,
    ...(activeSemanticProjection ? { semanticProjection: activeSemanticProjection } : {}),
    definition,
    visualScene: definition.visualScene || null,
    audioScene: definition.audioScene || null,
    resolvedModSetHash: runtime.visualModSetHashForDefinition(definition, seed),
    generationParameters: snapshotValue(entry.parameters || {}, "$worldgen45.gameplay.generationParameters")
  };
}

function executeKernelGameplay(runtime, entry, definition, bounds, seed, parameters) {
  const inputContract = worldgen45GameplayKernelInputContract(definition);
  if (!inputContract.pass) {
    throw new Worldgen45GameplayInputContractError(
      `playable Algorithm kernel required inputs are not bridge-satisfiable: ${inputContract.missing.map(input => `${input.name}:${input.type || "unknown"}`).join(", ")}`,
      { entry, contract: inputContract }
    );
  }
  const context = executionContext(runtime, entry, definition, bounds, seed, parameters);
  const result = executeAlgorithmKernel(definition, {
    ...worldgen45GameplayKernelInputValues(definition, bounds, inputContract)
  }, {
    registry: runtime.algorithmKernelRegistry,
    resolveKernel: reference => runtime.materializeAlgorithmKernel(reference),
    context,
    params: parameters
  });
  const output = result.outputs[entry.outputPort] || result.outputs.map || Object.values(result.outputs).find(value => value?.type === "tile-map");
  const raster = rasterPayload(output, bounds, `$worldgen45.algorithmKernel.${entry.resourceId}`);
  return resultFromFragment(runtime, entry, definition, fragmentFromRaster(raster, entry, {
    compatibility: { algorithm: definition.kind, outputPort: entry.outputPort }
  }), seed, { execution: result, inputContract }, { requireQualityPass: true, requireExperiencePass: false });
}

function executePipelineGameplay(runtime, entry, definition, bounds, seed, parameters) {
  const adapted = adaptPipelineBounds(definition, bounds);
  const compiled = compileAlgorithmPipeline(adapted, {
    registry: runtime.algorithmKernelRegistry,
    adapterRegistry: runtime.algorithmAdapterRegistry,
    resolveKernel: reference => runtime.materializeAlgorithmKernel(reference)
  });
  const inputContract = worldgen45GameplayPipelineInputContract(compiled);
  if (!inputContract.pass) {
    throw new Worldgen45GameplayInputContractError(
      `playable algorithmPipeline required inputs are not bridge-satisfiable: ${inputContract.missing.map(input => `${input.nodeId}.${input.name}`).join(", ")}`,
      { entry, contract: inputContract }
    );
  }
  // WG45-PGI: the projection policy is re-read from the definition being
  // executed (never trusted from a cached catalog row).
  const resolvedEndpoint = resolvePipelineGameplayEndpoint(adapted, compiled, `${definition.id}.gameplayProjection`);
  const projection = resolvedEndpoint?.projection || null;
  // The standalone caller follows the same authenticated limits as direct Raw execution.
  const context = executionContext(runtime, entry, definition, bounds, seed, parameters, "playable", compiled.runtimeEnvelope);
  const result = executeAlgorithmPipeline(compiled, {
    registry: runtime.algorithmKernelRegistry,
    adapterRegistry: runtime.algorithmAdapterRegistry,
    resolveKernel: reference => runtime.materializeAlgorithmKernel(reference),
    context,
    inputValues: worldgen45GameplayPipelineInputValues(adapted, bounds, compiled),
    // A gameplay pipeline may use Raw-only field/geometry nodes as bounded
    // supporting evidence, but its selected public tile-map endpoint must be
    // a Playable kernel. The endpoint is therefore run in Playable mode while
    // auxiliary nodes retain the least-privilege mode their contract allows.
    // A WG45-PGI projected endpoint is a Raw node and keeps Raw mode.
    nodeAlgorithmMode: node => (!projection && node.id === entry.endpointNodeId) || node.definition.playable === true ? "playable" : "raw"
  });
  if (projection) {
    const projected = projectPipelineGameplayOutput(projection, result.outputs[projection.output], bounds, `$worldgen45.algorithmPipeline.${entry.resourceId}.gameplayProjection`);
    return resultFromFragment(runtime, entry, definition, fragmentFromRaster(projected.raster, entry, {
      compatibility: {
        algorithmPipeline: definition.id,
        outputPort: projection.output,
        endpointNodeId: resolvedEndpoint.node.id,
        algorithmKind: entry.algorithmKind || null,
        gameplayProjection: projected.evidence
      }
    }), seed, { execution: result, inputContract }, { requireQualityPass: true, requireExperiencePass: false });
  }
  const output = result.outputs[entry.outputPort] || Object.values(result.outputs).find(value => value?.type === "tile-map");
  const raster = rasterPayload(output, bounds, `$worldgen45.algorithmPipeline.${entry.resourceId}`);
  return resultFromFragment(runtime, entry, definition, fragmentFromRaster(raster, entry, {
    compatibility: {
      algorithmPipeline: definition.id,
      outputPort: entry.outputPort,
      endpointNodeId: entry.endpointNodeId || null,
      algorithmKind: entry.algorithmKind || null
    }
  }), seed, { execution: result, inputContract }, { requireQualityPass: true, requireExperiencePass: false });
}

function deriveGeographyAttemptSeed(seed, attempt) {
  return attempt === 0 ? seed >>> 0 : combineSeed(seed >>> 0, "worldgen45-geography-attempt", attempt);
}

function recordAttemptRepairEvidence(telemetry, resultOrRepair, requestedArea) {
  const repair = resultOrRepair?.repairMetadata?.gameplayBridge
    || resultOrRepair?.repairMetadata
    || resultOrRepair?.gameplayBridge
    || resultOrRepair?.details?.repairMetadata?.gameplayBridge
    || resultOrRepair?.details?.repairMetadata
    || resultOrRepair?.details
    || resultOrRepair;
  if (!telemetry) return;
  if (resultOrRepair?.repairEvidenceUnavailable === true) {
    const partialRepair = repair && typeof repair === "object" ? repair : null;
    const partialOperations = Array.isArray(partialRepair?.repairOperations)
      ? partialRepair.repairOperations.map(operation => Object.freeze({
        ...operation,
        changedRatio: +(Number(operation.changedCells || 0) / Math.max(1, Number(requestedArea) || 1)).toFixed(4)
      }))
      : [];
    const partialChangedCells = partialOperations.reduce((sum, operation) => sum + Number(operation.changedCells || 0), 0);
    telemetry.recordCandidate({
      repairEvidenceAvailable: false,
      repairRepaired: partialOperations.some(operation => operation.repaired === true),
      repairChangedCells: partialChangedCells,
      repairChangedRatio: +(partialChangedCells / Math.max(1, Number(requestedArea) || 1)).toFixed(4),
      repairOperations: partialOperations,
      repairEvidenceIncomplete: true
    });
    return;
  }
  const area = Math.max(1, Number(requestedArea) || 1);
  const hasRepairSummary = repair && typeof repair === "object"
    && typeof repair.repaired === "boolean"
    && Number.isFinite(repair.changedCells) && repair.changedCells >= 0;
  const rawOperations = Array.isArray(repair?.repairOperations)
    ? repair.repairOperations
    : hasRepairSummary && typeof repair.operation === "string"
      ? [repair]
      : [];
  const repairOperations = rawOperations.map(operation => Object.freeze({
    operation: typeof operation.operation === "string" ? operation.operation : "unknown",
    repaired: operation.repaired,
    changedCells: operation.changedCells,
    reason: typeof operation.reason === "string" ? operation.reason : null,
    strategy: typeof operation.strategy === "string" ? operation.strategy : null,
    maxChangedCells: operation.maxChangedCells ?? null,
    qualityRepairInspectionCount: operation.qualityRepairInspectionCount ?? null,
    qualityRepairInspectionLimit: operation.qualityRepairInspectionLimit ?? null,
    changedRatio: +(Number(operation.changedCells || 0) / area).toFixed(4)
  }));
  const changedCells = repairOperations.reduce((sum, operation) => sum + Number(operation.changedCells || 0), 0);
  const repaired = repairOperations.some(operation => operation.repaired === true);
  const explicitNoRepair = repairOperations.length === 0
    && (hasRepairSummary
      ? repair.repaired === false && repair.changedCells === 0
      : true);
  const operationEvidenceComplete = repairOperations.every(operation => typeof operation.repaired === "boolean"
    && Number.isFinite(operation.changedCells) && operation.changedCells >= 0);
  const evidenceAvailable = operationEvidenceComplete
    && (repairOperations.length > 0 || explicitNoRepair)
    && (!hasRepairSummary || repair.changedCells === changedCells && repair.repaired === repaired);
  telemetry.recordCandidate({
    repairEvidenceAvailable: evidenceAvailable,
    repairRepaired: evidenceAvailable ? repaired : null,
    repairChangedCells: evidenceAvailable ? changedCells : null,
    repairChangedRatio: evidenceAvailable ? +(changedCells / area).toFixed(4) : null,
    repairOperations: evidenceAvailable ? repairOperations : null,
    repairReason: typeof repair?.reason === "string" ? repair.reason : null,
    repairStrategy: typeof repair?.strategy === "string" ? repair.strategy : null,
    qualityRepairInspectionCount: repair?.qualityRepairInspectionCount ?? null,
    qualityRepairInspectionLimit: repair?.qualityRepairInspectionLimit ?? null
  });
}

function requireMMELandmarkPass(evidence, attempt, repairMetadata = null) {
  try {
    return assertMMELandmarkEvidencePass(evidence);
  } catch (error) {
    throw new Worldgen45GeographyError(error.message, {
      category: "quality-failure",
      stage: "mme-landmark-reachability",
      retryable: false,
      attempt,
      cause: error,
      details: Object.freeze({
        ...(error.details || {}),
        ...(repairMetadata ? { repairMetadata } : {})
      })
    });
  }
}

function prepareGeographyGameplay(runtime, entry, definition, gameplayBoundsValue, canonicalBounds, generationSeed, telemetry, mmeProfile, producerCounts = null, terrainPolicy = null) {
  const regionAssignment = {
    identity: `worldgen45:${entry.resourceId}:region`,
    bounds: canonicalBounds,
    architectureId: definition.architecture
  };
  const createGameplayPlan = runtime.createGameplayWorldGeographyPlan || runtime.createWorldGeographyPlan;
  if (typeof createGameplayPlan !== "function") {
    throw new Worldgen45GeographyError(
      `WorldGen 4.5 Geography gameplay bridge requires the host-owned gameplay plan entry point: ${entry.resourceId}`,
      { category: "contract-violation", stage: "geography-plan" }
    );
  }
  if (producerCounts) producerCounts.planCalls++;
  const plan = createGameplayPlan.call(runtime, entry.resourceId, {
    bounds: canonicalBounds,
    worldSeed: generationSeed,
    regionAssignment,
    ...(terrainPolicy ? { terrainPolicy } : {}),
    ...(generationVersionForContract(mmeProfile?.artifact?.provenance?.foundation?.generationBasis?.contract) === GENERATION_VERSION_V2
      ? { generationIdentityVersion: GENERATION_VERSION_V2 } : {}),
    ...(telemetry ? { [WORLDGEN45_GAMEPLAY_TELEMETRY_OPTION]: telemetry } : {})
  });
  let geographyMap;
  let view;
  let planRepairMetadata = null;
  const handoff = () => {
    if (producerCounts) producerCounts.mapCalls++;
    geographyMap = runtime.createWorldGeographyMap(plan, { worldSeed: generationSeed });
    const oneTimeGateNView = entry.sourcePackId === "worldgen45-showcase" && isGateNFloorGenerationVersion(terrainPolicy);
    view = oneTimeGateNView ? geographyMap.getUncached(gameplayBoundsValue) : geographyMap.get(gameplayBoundsValue);
    planRepairMetadata = view.repairMetadata || null;
    if (telemetry && planRepairMetadata) telemetry.recordCandidate({ planRepairMetadata });
  };
  if (telemetry) telemetry.measureStage("map-handoff-floor-start", handoff);
  else handoff();
  const routeContract = mmeProfile?.descriptor.bindings.routeComposition;
  let mmeRouteState = null;
  if (routeContract) {
    try { mmeRouteState = composeMMERouteView(view, routeContract, gameplayBoundsValue, generationSeed); }
    catch (error) { throw new Worldgen45GeographyError(String(error.message), { category: "contract-violation", stage: "mme-route-composition", retryable: false, cause: error }); }
  }
  let projectionView = mmeRouteState?.projectionView || view;
  const readLandmass = () => rasterPayload(
    isTypedValue(view.landmassSnapshot) ? view.landmassSnapshot : null,
    gameplayBoundsValue,
    `$worldgen45.worldGeography.${entry.resourceId}.landmass`,
    ["binary-mask", "tile-map"]
  );
  const landmass = telemetry ? telemetry.measureStage("geography-raster", readLandmass) : readLandmass();
  if ((terrainPolicy === FLOOR_GENERATION_VERSION || isGateNFloorGenerationVersion(terrainPolicy))
    && entry.sourcePackId === "worldgen45-showcase") {
    const cells = buildGateNIslandCrossings(entry.resourceId, gameplayBoundsValue, landmass.data);
    if (cells.size) {
      const { x, y, width } = gameplayBoundsValue;
      projectionView = {
        ...projectionView,
        secondaryFeatures: {
          ...projectionView.secondaryFeatures,
          "gate-n-island-causeways": {
            featureKind: "route",
            semanticRole: "gate-n-island-causeway",
            items: [...cells].map(index => ({ x: x + index % width, y: y + Math.floor(index / width) }))
          }
        }
      };
    }
  }
  const deriveTopology = () => deriveGeographyExpectedTopology(landmass.data, projectionView, gameplayBoundsValue, {
    worldBounds: canonicalBounds
  });
  const expectedTopology = telemetry ? telemetry.measureStage("geography-raster", deriveTopology) : deriveTopology();
  if (!expectedTopology) {
    throw new Worldgen45GeographyError(
      `WorldGen 4.5 Geography is missing a formal expected-topology input: ${entry.resourceId}`,
      { category: "contract-violation", stage: "gameplay-quality" }
    );
  }
  const repairableFloorMask = geographyRepairableFloorMask(expectedTopology);
  if (!repairableFloorMask) {
    throw new Worldgen45GeographyError(
      `WorldGen 4.5 Geography cannot derive its repairable formal-land mask: ${entry.resourceId}`,
      { category: "contract-violation", stage: "gameplay-quality" }
    );
  }
  const buildFragment = () => fragmentFromRaster(landmass, entry, {
    biomeData: categoricalData(view, gameplayBoundsValue),
    compatibility: {
      geography: entry.resourceId,
      backend: geographyMap.backend || geographyMap.mode,
      planId: plan.id,
      canonicalBounds,
      partialWindow: !boundsEqual(plan.canonicalBounds, gameplayBoundsValue),
      definitionHash: plan.definitionHash,
      dependencyHash: plan.dependencyHash,
      materializedHash: view.materializedHash || null,
      canonicalContentHash: view.canonicalContentHash || null
    }
  });
  const fragment = telemetry ? telemetry.measureStage("geography-raster", buildFragment) : buildFragment();
  return { plan, geographyMap, view, planRepairMetadata, routeContract, mmeRouteState, projectionView,
    expectedTopology, repairableFloorMask, fragment };
}

function prepareK1Geography(runtime, entry, definition, profile, seed, options, telemetry) {
  const root = runtime.materializeWorldGeography(entry.resourceId);
  const frame = geographyCanonicalFrame(runtime, root);
  const bounds = profile.selectionPlan.bounds;
  const canonicalBounds = unionBounds(bounds, root.settlementIntent.bounds);
  if (!boundsContainsNormalized(frame, canonicalBounds)) throw new TypeError('K1 canonical Window exceeds selected Stage frame');
  const producerCounts = { planCalls: 0, mapCalls: 0 };
  const prepared = prepareGeographyGameplay(runtime, entry, definition, bounds, canonicalBounds, seed, telemetry, profile, producerCounts);
  prepared.semanticProjection = projectGeographyVisuals(prepared.fragment, prepared.projectionView, {
    windowBounds: bounds, worldBounds: canonicalBounds
  });
  ensureWorldgen45FloorBindings(prepared.fragment);
  prepared.fragment = new FixedWorldMap(prepared.fragment, { forceBorder: true }).fragment;
  const floor = options.floor ?? 1, mode = options.mode ?? 'exploration';
  if (!Number.isSafeInteger(floor) || floor < 1 || !['exploration','combat'].includes(mode)) throw new TypeError('K1 Stage Floor/mode is invalid');
  const execution = createK1Reservation({ view: prepared.geographyMap.get(canonicalBounds), plan: prepared.plan,
    fragment: prepared.fragment, profile, seed, floor, mode, producerCounts: Object.freeze({ ...producerCounts }) });
  execution.checkpoint('base-projection', prepared.fragment, { evidence: { initialProjection: true, fixedBorder: true, producerInvocations: 1 } });
  prepared.execution = execution;
  return prepared;
}

// MEX-11.6 AMEND-v2 mme-fungal-site-selection-v1 (opt-in by a v2 fungal
// assembly sidecar only). A pure screen on the canonical pre-reservation map
// orders the admissible sites; each site is then executed as one transaction
// on a freshly prepared canonical map (the immutable pre-reservation snapshot),
// so a candidate that fails a later real condition leaves nothing behind. The
// first passing site is the committed result. No alternative seed, Floor,
// window or Biome relaxation; exhaustion fails closed with E_FUNGAL_PLACEMENT.
function fungalSiteFailure(error) {
  const chain = [], seen = new Set();
  for (let current = error; current && !seen.has(current); current = current.cause) {
    seen.add(current);
    chain.push({ error: current, code: /^E_/.test(current.code ?? "") ? current.code : null,
      category: current.category ?? null, stage: current.stage ?? null, message: String(current.message ?? current).slice(0, 240) });
  }
  const root = chain.at(-1) ?? { error, code: null, category: null, stage: null, message: String(error?.message ?? error).slice(0, 240) };
  const compositePlacement = chain.find(row => row.stage === 'mme-composite-placement'
    && row.category === 'quality-failure' && Array.isArray(row.error.details?.compositeCandidates));
  const envelopePlacement = chain.find(row => row.code === 'E_FUNGAL_PLACEMENT'
    && row.error.details?.fungalSiteFailure === 'CANDIDATE_LOCAL');
  const finalMapAccess = chain.find(row => row.code === 'E_FUNGAL_ACCESS')
    && chain.find(row => row.stage === 'mme-fungal-verifier');
  const candidateFailure = compositePlacement || envelopePlacement || (finalMapAccess && finalMapAccess);
  const classificationReason = compositePlacement ? 'COMPOSITE_CANDIDATE_PLACEMENT'
    : envelopePlacement ? 'FUNGAL_ENVELOPE_CANDIDATE_COLLISION'
      : finalMapAccess ? 'FINAL_MAP_CANDIDATE_ACCESS' : null;
  const codedCause = [...chain].reverse().find(row => row.code);
  return {
    retryableCandidate: Boolean(candidateFailure),
    classification: candidateFailure ? 'CANDIDATE_DEPENDENT_RETRY' : 'STOP_IMMEDIATELY',
    classificationLayer: 'gameplay-bridge.fungalSiteFailure', classificationReason,
    sourceLayer: candidateFailure?.stage ?? (candidateFailure ? 'mme-fungal-verifier' : root.stage),
    rootCause: { code: root.code, stage: root.stage, message: root.message },
    codedCause: codedCause ? { code: codedCause.code, stage: codedCause.stage, message: codedCause.message } : null,
    exceptionChain: chain.map(({ code, category, stage, message }) => ({ code, category, stage, message }))
  };
}

// The candidate loop is isolated so its fail-closed classification can be
// tested without a Runtime escape hatch. Production passes the real screened
// sites and the official Gameplay attempt as `run`.
export function executeFungalSiteAttempts({ candidates, budget, summary, run }) {
  const executed = [];
  for (const candidate of candidates.slice(0, budget)) {
    try {
      return { candidate, result: run(candidate, executed), executed };
    } catch (error) {
      const failure = fungalSiteFailure(error);
      if (!failure.retryableCandidate) throw error;
      executed.push({ origin: candidate.origin, status: 'ROLLED_BACK', ...failure });
    }
  }
  const cause = new TypeError(`MME fungal: E_FUNGAL_PLACEMENT bounded site selection exhausted (${summary.admissible} admissible of ${summary.domainSites}, ${executed.length} executed)`);
  cause.code = 'E_FUNGAL_PLACEMENT';
  cause.details = { siteSelection: { ...summary, executed } };
  throw new Worldgen45GeographyError(cause.message, { category: 'contract-violation', stage: 'mme-fungal-site-selection', retryable: false, cause, details: cause.details });
}
function buildGeographyGameplay(runtime, entry, definition, gameplayBoundsValue, canonicalBounds, generationSeed, displaySeed, parameters, attempt, windowSelection = null, telemetry = null, mmeProfile = null, localSourceOptions = {}) {
  const sidecar = mmeProfile?.descriptor?.bindings?.fungalAssembly;
  const run = options => buildGeographyGameplayAttempt(runtime, entry, definition, gameplayBoundsValue, canonicalBounds, generationSeed, displaySeed, parameters, attempt, windowSelection, telemetry, mmeProfile, options);
  if (![FUNGAL_ASSEMBLY_VERSION_V2, FUNGAL_ASSEMBLY_VERSION_V3, FUNGAL_ASSEMBLY_VERSION_V4].includes(sidecar?.schemaVersion)) return run(localSourceOptions);
  if (localSourceOptions.k1Prepared) throw new TypeError("MME fungal site selection is not admitted on a K1 pinned attempt");
  // Screening reads the canonical map only; its preparation is not an attempt stage.
  const canonical = prepareGeographyGameplay(runtime, entry, definition, gameplayBoundsValue, canonicalBounds, generationSeed, null, mmeProfile);
  const bindings = mmeProfile.descriptor.bindings, floor = localSourceOptions.floor ?? 1;
  const region = bindings.spatialIntent.regions.find(row => row.id === sidecar.placementRegionId);
  const landmark = bindings.landmarkPolicy.landmarks.find(row => row.id === sidecar.landmarkId);
  if (region?.authority?.kind !== "biome-v1" || !landmark) throw new TypeError("MME fungal site selection requires the strict biome-v1 Region and its Landmark");
  const categories = new Map(canonical.view.biomeAssignment.value.categories.map((row, i) => [row.index ?? i, row.biome ?? row.id]));
  const screen = screenFungalSites(canonical.fragment, { sidecar, floor, variant: fungalVariant(generationSeed, floor),
    formalLandMask: canonical.expectedTopology.formalLandMask, protectedRouteMask: canonical.expectedTopology.materializedProtectedRouteMask,
    semanticOwnershipMask: geographySemanticOwnershipMask(canonical.projectionView, gameplayBoundsValue, canonicalBounds), canonicalBounds,
    otherScopes: bindings.localSources.filter(row => row.bindingId !== sidecar.sourceBindingId && row.scope?.bounds).map(row => row.scope.bounds),
    biomeOf: i => categories.get(canonical.fragment.biomeMap[i]) ?? null, regionBiome: region.authority.ref, landmarkBiome: landmark.constraints.biomeRef });
  const budget = sidecar.siteSelection.maxExecutedCandidates;
  const summary = { schemaVersion: screen.schemaVersion, order: screen.order, domainSites: screen.domainSites, orderSha256: screen.orderSha256,
    admissible: screen.candidates.length, rejections: screen.rejections, biomeCoverage: screen.biomeCoverage, executionBudget: budget };
  const completed = executeFungalSiteAttempts({ candidates: screen.candidates, budget, summary, run: (candidate, executed) => {
    const receipt = Object.freeze({ ...summary, selectedCandidate: Object.freeze({ origin: candidate.origin, preliminaryWitnessCells: candidate.preliminaryWitnessCells,
      ...(candidate.organismBiomeEvidence ? { organismBiomeEvidence: candidate.organismBiomeEvidence } : {}),
      ...(candidate.memberBiomeEvidence ? { memberBiomeEvidence: candidate.memberBiomeEvidence } : {}) }), executedBefore: Object.freeze(executed.map(row => Object.freeze({ ...row }))) });
    return run({ ...localSourceOptions, fungalSite: Object.freeze({ ...candidate.origin, screen: receipt }) });
  } });
  const { candidate, result, executed } = completed;
  const receipt = Object.freeze({ ...summary, selectedCandidate: Object.freeze({ origin: candidate.origin, preliminaryWitnessCells: candidate.preliminaryWitnessCells,
    ...(candidate.organismBiomeEvidence ? { organismBiomeEvidence: candidate.organismBiomeEvidence } : {}),
    ...(candidate.memberBiomeEvidence ? { memberBiomeEvidence: candidate.memberBiomeEvidence } : {}) }), executedBefore: Object.freeze(executed.map(row => Object.freeze({ ...row }))) });
  result.mmeFungalSiteSelection = Object.freeze({ ...receipt, selected: candidate.origin, executedScope: candidate.scope, executedCandidates: executed.length + 1,
    transaction: "first passing site committed; earlier sites rolled back to the canonical pre-reservation snapshot" });
  return result;
}

function buildGeographyGameplayAttempt(runtime, entry, definition, gameplayBoundsValue, canonicalBounds, generationSeed, displaySeed, parameters, attempt, windowSelection = null, telemetry = null, mmeProfile = null, localSourceOptions = {}) {
  const prepared = localSourceOptions.k1Prepared || prepareGeographyGameplay(runtime, entry, definition,
    gameplayBoundsValue, canonicalBounds, generationSeed, telemetry, mmeProfile, null, localSourceOptions.terrainPolicy);
  const { plan, geographyMap, view, planRepairMetadata, routeContract, mmeRouteState, projectionView,
    expectedTopology: geographyExpectedTopology, repairableFloorMask, fragment } = prepared;
  let expectedTopology=geographyExpectedTopology;
  const k1 = prepared.execution || null;
  if (k1) for (let i = 0; i < repairableFloorMask.length; i++) if (k1.mask[i]) repairableFloorMask[i] = 0;
  let mmeSparsePatches = [];
  let mmeSpatialPatches = null;
  let mmeSpatialOwners = null;
  let mmeSpatialIntegration = null;
  let mmeLocalAssembly = null;
  const contentSources = mmeProfile && runtime.mmeContentProducers.createSources(mmeProfile.descriptor.bindings);
  let localCollisionOwnershipMask = null;
  let localDecorationOwnershipMask = null;
  let mmeStructural = null;
  let mmeStructuralPlacement = null;
  let mmeFungal = null;
  let mmeCooperativePlacement = null;
  let localProjectionContext = null;
  let semanticOwnershipMask = null;
  let mmeNatureOwnership = null;
  let mmeNatureBiomeIntent = null;
  if (mmeProfile) {
    semanticOwnershipMask = geographySemanticOwnershipMask(projectionView, gameplayBoundsValue, canonicalBounds);
    if (k1) for (let i = 0; i < semanticOwnershipMask.length; i++) if (k1.mask[i]) semanticOwnershipMask[i] = 1;
    let applied;
    try {
      let patches = resolveMMELocalSourcePatches(runtime, mmeProfile, canonicalBounds, {
        floor: localSourceOptions.floor,
        maxFloor: localSourceOptions.maxFloor,
        onTypedSource: contentSources.record
      });
      if (mmeProfile.descriptor.bindings.structuralContract) {
        // MEX-11.6 CSC: authenticate each structure Generator raster and choose
        // its bounded in-patch placement before any local collision write.
        const placed = placeCSCSources(patches, { descriptor: mmeProfile.descriptor, fragment, formalLandMask: expectedTopology.formalLandMask,
          semanticOwnershipMask, protectedRouteMask: expectedTopology.materializedProtectedRouteMask, canonicalBounds });
        patches = placed.patches; mmeStructuralPlacement = placed.placement;
      }
      if (mmeProfile.descriptor.bindings.fungalAssembly) {
        // MEX-11.6 W05: execute the pinned Floor/variant Generator for the
        // fungal binding (exact raster checked) instead of its envelope.
        const fungal = selectFungalSource(patches, { descriptor: mmeProfile.descriptor, runtime, rootSeed: mmeProfile.selectionPlan.seed,
          floor: localSourceOptions.floor ?? 1, maxFloor: localSourceOptions.maxFloor, site: localSourceOptions.fungalSite ?? null });
        patches = fungal.patches; mmeFungal = { selection: fungal.selection, sidecar: fungal.sidecar };
        const nature = runtime.mmeContentProducers.prepareFloodplain(fragment, mmeProfile.descriptor.bindings, {
          selection: fungal.selection, landMask: expectedTopology.formalLandMask,
          semanticMask: semanticOwnershipMask, seed: displaySeed, floor: localSourceOptions.floor ?? 1
        });
        if (nature) {
          mmeNatureOwnership = nature.ownership;
          mmeNatureBiomeIntent = nature.biomeIntent ?? null;
        }

      }
      if (patches.some(p => p.binding.patchPolicy?.cooperativePlacement)) {
        const coordinated = coordinateMMECooperativeSources(patches, { fragment, formalLandMask: expectedTopology.formalLandMask,
          semanticOwnershipMask, protectedRouteMask: expectedTopology.materializedProtectedRouteMask, canonicalBounds });
        patches = coordinated.patches;
        mmeCooperativePlacement = coordinated.receipt;
      }
      mmeSparsePatches = patches.filter(p => p.binding.patchPolicy.editMask);
      const localWriterOrder = patches.filter(p => !p.binding.patchPolicy.editMask).slice().sort((left, right) => {
        const leftUnderlay = left.binding.patchPolicy.cooperativePlacement?.strategy === 'owner-safe-rigid-translation-v2-floor-underlay';
        const rightUnderlay = right.binding.patchPolicy.cooperativePlacement?.strategy === 'owner-safe-rigid-translation-v2-floor-underlay';
        return Number(leftUnderlay) - Number(rightUnderlay);
      });
      applied = applyMMELocalSourcePatches(fragment, localWriterOrder, expectedTopology, semanticOwnershipMask, canonicalBounds, k1?.mask ?? null);
      if (mmeProfile.descriptor.bindings.spatialIntent) { mmeSpatialPatches = patches; mmeSpatialOwners = applied.ownerByCell; }
    } catch (error) {
      if (error instanceof Worldgen45GeographyError) throw error;
      throw new Worldgen45GeographyError(`MME local assembly contract violation: ${String(error?.message || error)}`, {
        category: "contract-violation",
        stage: "mme-local-assembly",
        details: { producerCode: error.code ?? null, producerDetails: error.details ?? null },
        cause: error
      });
    }
    const evidence = Object.freeze({
      version: "mme-geography-local-assembly-v1",
      requestedGameplayBounds: mmeProfile.selectionPlan.bounds,
      selectedGameplayBounds: gameplayBoundsValue,
      canonicalBounds,
      semanticOwnershipCells: semanticOwnershipMask.reduce((sum, value) => sum + value, 0),
      collisionOwnedCells: applied.collisionOwnership.reduce((sum, value) => sum + value, 0),
      decorationOwnedCells: applied.decorationOwnership.reduce((sum, value) => sum + value, 0),
      executedPatchCount: applied.executedPatchCount,
      skippedPatchCount: applied.skippedPatchCount,
      acceptedPatchCount: applied.acceptedPatchCount,
      executedCellCount: applied.executedCellCount,
      skippedCellCount: applied.skippedCellCount,
      acceptedCellCount: applied.acceptedCellCount,
      changedCollisionCells: applied.changedCollisionCells,
      placedObjectCells: applied.placedObjectCells,
      placedDecorationCells: applied.placedDecorationCells,
      patches: applied.patches
      , ...(mmeCooperativePlacement ? { cooperativePlacement: mmeCooperativePlacement } : {})
    });
    const missedPatch = applied.patches.find(row => !row.accepted);
    if (missedPatch) {
      throw new Worldgen45GeographyError(
        `MME local patch did not compose any cells inside the selected Gameplay window: ${missedPatch.bindingId}`,
        {
          category: "quality-failure",
          stage: "mme-local-composition",
          retryable: windowSelection?.strategy !== "explicit-bounds",
          details: Object.freeze({
            failureStage: "mme-local-composition",
            mmeLocalAssembly: evidence,
            missedPatchBindingId: missedPatch.bindingId
          })
        }
      );
    }
    if (mmeProfile.descriptor.bindings.structuralContract) {
      // MEX-11.6 CSC: verify Generator role witnesses and carve/claim the
      // typed corridors before projection, repair and every later writer.
      try {
        mmeStructural = produceCSCStructures(fragment, { descriptor: mmeProfile.descriptor, runtime, placement: mmeStructuralPlacement, ownerByCell: applied.ownerByCell,
          collisionOwnership: applied.collisionOwnership, formalLandMask: expectedTopology.formalLandMask, semanticOwnershipMask,
          protectedRouteMask: expectedTopology.materializedProtectedRouteMask, canonicalBounds,
          appendFloorBinding: binding => appendCompositeBinding(fragment, 'floor', binding), appendWallBinding: binding => appendCompositeBinding(fragment, 'wall', binding) });
      } catch (error) {
        throw new Worldgen45GeographyError(`MME structural contract violation: ${String(error?.message || error)}`, {
          category: "contract-violation", stage: "mme-csc-producer", retryable: false, cause: error, details: error?.details || null
        });
      }
    }
    localCollisionOwnershipMask = applied.collisionOwnership;
    localDecorationOwnershipMask = applied.decorationOwnership;
    if (mmeNatureOwnership) {
      localCollisionOwnershipMask = Uint8Array.from(localCollisionOwnershipMask, (v,i)=>v||mmeNatureOwnership[i]?1:0);
      localDecorationOwnershipMask = Uint8Array.from(localDecorationOwnershipMask, (v,i)=>v||mmeNatureOwnership[i]?1:0);
    }
    for (let index = 0; index < localCollisionOwnershipMask.length; index++) {
      if (localCollisionOwnershipMask[index]) repairableFloorMask[index] = 0;
    }
    localProjectionContext = Object.freeze({
      windowBounds: gameplayBoundsValue,
      worldBounds: canonicalBounds,
      localCollisionOwnershipMask,
      localDecorationOwnershipMask
    });
    mmeLocalAssembly = evidence;
  }
  k1?.checkpoint('local-patches', fragment, { skipped: !mmeProfile, evidence: mmeLocalAssembly });
  if (mmeFungal?.selection.siteOffset) {
    // AMEND-v2: reserve exactly the pinned member cells before landscape
    // decoration projection (an exclusion only, no authority).
    mmeFungal.reservation = fungalDecorationReservation(fragment, mmeFungal);
    localProjectionContext = Object.freeze({ ...localProjectionContext, decorationReservationMask: mmeFungal.reservation.mask });
  }
  const projectionContext = localProjectionContext || {
    windowBounds: gameplayBoundsValue,
    worldBounds: canonicalBounds
  };
  const semanticProjection = k1 ? prepared.semanticProjection : telemetry
    ? telemetry.measureStage("semantic-projection", () => projectGeographyVisuals(fragment, projectionView, projectionContext))
    : projectGeographyVisuals(fragment, projectionView, projectionContext);
  // W05 owns only its unreserved outer habitat Biomes, after category indices
  // exist and before the signed inner sparse writer/ledger starts.
  if (mmeNatureBiomeIntent) runtime.mmeContentProducers.applyFloodplainBiomes(fragment,semanticProjection,mmeNatureBiomeIntent);
  if (mmeSparsePatches.length) {
    try {
      if (mmeSparsePatches.some(p => ["collision", "material", "object", "decoration"].every(c => p.binding.patchPolicy.editMask[c].every(v => v === 0)))) {
        throw new TypeError("MME sparse all-zero authority did not compose any changed cells");
      }
      // AMEND-v2: observe the actual sparse Generator invocation on the
      // executed scope (applied cells include same-value writes).
      if (mmeFungal?.selection.siteOffset) {
        mmeFungal.writers = createWriterReceipt({ fragment, scope: mmeFungal.selection.patchBounds, assemblyId: mmeFungal.selection.assemblyId, k1Certificate: null });
        mmeFungal.writers.begin(`mme-local-source:${mmeFungal.selection.bindingId}`, 'sparse-generator', fragment);
      }
      const sparse = applyMMESparseLocalPatches(fragment, mmeSparsePatches, expectedTopology, semanticOwnershipMask, canonicalBounds, runtime);
      if (mmeFungal?.writers) mmeFungal.writers.end(fragment, Object.fromEntries(["collision", "material", "object", "decoration"].map(channel =>
        [channel, Array.from(sparse.ownership[channel]).flatMap((v, i) => v && sparse.ownerByCell[i] === mmeFungal.selection.bindingId ? [i] : [])])));
      if (mmeFungal) assertFungalComposition(fragment, { selection: mmeFungal.selection, ownership: sparse.ownership, ownerByCell: sparse.ownerByCell,
        skipped: sparse.patches.find(row => row.bindingId === mmeFungal.selection.bindingId)?.skipped ?? null });
      const merge = (old, next) => Uint8Array.from(old, (v, i) => v || next[i] ? 1 : 0);
      localCollisionOwnershipMask = merge(localCollisionOwnershipMask, sparse.ownership.collision);
      localDecorationOwnershipMask = merge(localDecorationOwnershipMask, sparse.ownership.decoration);
      for (let i = 0; i < localCollisionOwnershipMask.length; i++) {
        if (localCollisionOwnershipMask[i]) repairableFloorMask[i] = 0;
        if (sparse.ownerByCell[i] && mmeSpatialOwners) mmeSpatialOwners[i] = sparse.ownerByCell[i];
      }
      localProjectionContext = Object.freeze({ ...localProjectionContext, localCollisionOwnershipMask, localDecorationOwnershipMask,
        localMaterialOwnershipMask: sparse.ownership.material, localObjectOwnershipMask: sparse.ownership.object });
      const rows = [...mmeLocalAssembly.patches, ...sparse.patches];
      mmeLocalAssembly = Object.freeze({ ...mmeLocalAssembly, version: "mme-geography-local-assembly-v2",
        maskEntries: sparse.maskEntries, maskValidationVisits: sparse.maskEntries, objectOccupancy: sparse.objectOccupancy,
        collisionOwnedCells: localCollisionOwnershipMask.reduce((s,v) => s+v,0),
        decorationOwnedCells: localDecorationOwnershipMask.reduce((s,v) => s+v,0),
        materialOwnedCells: sparse.ownership.material.reduce((s,v) => s+v,0),
        objectOwnedCells: sparse.ownership.object.reduce((s,v) => s+v,0),
        patches: Object.freeze(rows),
        ...Object.fromEntries(["executedCellCount", "skippedCellCount", "acceptedCellCount", "changedCollisionCells", "placedObjectCells", "placedDecorationCells"].map(k => [k, rows.reduce((s,r) => s+r[k],0)])),
        changedMaterialCells: sparse.patches.reduce((s,r) => s+r.changedMaterialCells,0),
        executedPatchCount: rows.length, acceptedPatchCount: rows.filter(r => r.accepted).length, skippedPatchCount: rows.filter(r => !r.accepted).length
      });
      const missedPatch = sparse.patches.find(r => !r.accepted);
      if (missedPatch) throw new Worldgen45GeographyError(
        `MME sparse patch did not compose any changed cells: ${missedPatch.bindingId}`,
        { category: "quality-failure", stage: "mme-local-composition",
          retryable: windowSelection?.strategy !== "explicit-bounds",
          details: Object.freeze({ failureStage: "mme-local-composition", mmeLocalAssembly,
            missedPatchBindingId: missedPatch.bindingId }) }
      );
    } catch (error) {
      if (error instanceof Worldgen45GeographyError) throw error;
      throw new Worldgen45GeographyError(`MME sparse local assembly contract violation: ${error.message}`, { category: "contract-violation", stage: "mme-local-assembly", cause: error });
    }
  }
  if (mmeProfile) {
    const topology = runtime.mmeContentProducers.prepareTopology(fragment, mmeProfile.descriptor.bindings, contentSources, {
      seed: displaySeed, expectedTopology, repairableFloorMask, semanticMask: semanticOwnershipMask,
      view, plan, floor: localSourceOptions.floor ?? 1
    });
    if (topology) {
      expectedTopology = topology.expectedTopology;
      semanticOwnershipMask = topology.semanticMask;
    }
  }
  k1?.checkpoint('sparse-patches', fragment, { skipped: !mmeSparsePatches.length, evidence: { patchCount: mmeSparsePatches.length, initialProjection: 'SKIPPED_REUSED' } });
  let mmeLandmarkPlacement = null;
  let mmeGoalStructure = null;
  let mmeTypedNetwork = null;
  let mmeLandmarkFinalFragment = fragment;
  const protectedRouteMaskBeforeRepair = (mmeProfile?.descriptor.bindings.landmarkPolicy || mmeProfile?.descriptor.bindings.spatialIntent)
    ? fixedBorderProtectedRouteSnapshot(fragment)
    : null;
  fragment.compatibility = {
    ...fragment.compatibility,
    worldgen45: {
      ...fragment.compatibility.worldgen45,
      canonicalBounds,
      semanticProjection
    }
  };
  let result;
  try {
    result = resultFromFragment(runtime, entry, definition, fragment, displaySeed, {
      geographyPlan: plan,
      geographyView: view,
      geographyBackend: geographyMap,
      ...(mmeLocalAssembly ? { mmeLocalAssembly } : {}),
      geographyAttempt: Object.freeze({
        attempt,
        playerSeed: displaySeed >>> 0,
        generationSeed,
        requestedBounds: gameplayBoundsValue,
        canonicalBounds,
        windowSelection
      }),
      semanticProjection
    }, {
      experienceContext: {
        view: projectionView,
        geographyPlan: plan,
        settlementIntent: view.settlementIntent || plan.settlementIntent || null,
        selectedWindow: windowSelection,
        repairMetadata: planRepairMetadata,
        semanticProjection,
        ...(localProjectionContext ? { localProjectionContext } : {})
      },
      telemetry,
      repairableFloorMask,
      expectedTopologyMask: expectedTopology.expectedPassableMask,
      k1Execution: k1,
      requireContinentalContinuity: localSourceOptions.terrainPolicy === GATE_N_CURRENT_FLOOR_GENERATION_VERSION
        && hasGateNContinentalShores(entry.resourceId),
      ...(protectedRouteMaskBeforeRepair ? {
        postRepairHook: (finalFragment, repairMetadata) => {
          runtime.mmeContentProducers.produce(finalFragment, mmeProfile.descriptor.bindings, contentSources, {
            landMask: expectedTopology.formalLandMask, semanticMask: semanticOwnershipMask,
            seed: displaySeed, floor: localSourceOptions.floor ?? 1, view, plan, meter: k1?.meter,
            qualityThresholds: () => deriveGeographyQualityThresholds(finalFragment.bounds, expectedTopology.expectedPassableMask)
          });
          mmeLandmarkFinalFragment = finalFragment;
          const landmarkV2 = mmeProfile.descriptor.bindings.landmarkPolicy?.schemaVersion === "mme-landmark-policy-v2";
          const assemblyExitGoal = Boolean(mmeFungal && mmeProfile.descriptor.bindings.fungalContract
            && mmeProfile.descriptor.bindings.goalBinding?.target?.kind === 'refuge'
            && mmeProfile.descriptor.bindings.goalBinding.target.landmarkId === null);
          const landmarkApproachGoal = mmeProfile.descriptor.bindings.goalBinding?.target?.kind === 'landmark-approach';
          let landmarkSpatialContext = null;
          try {
            if (mmeProfile.descriptor.bindings.goalBinding?.entry?.kind === 'region-cell') {
              mmeGoalStructure = assemblyExitGoal || landmarkApproachGoal ? null : produceGoalStructure(finalFragment, {
                  bindings: mmeProfile.descriptor.bindings, formalLandMask: expectedTopology.formalLandMask,
                  semanticOwnershipMask, localCollisionOwnershipMask, floorIndex: localSourceOptions.floor ?? 1
                });
              ensureWorldgen45FloorBindings(finalFragment);
              if (mmeProfile.descriptor.bindings.linearNetworks) {
                mmeTypedNetwork = selectTypedNetwork({fragment:finalFragment,candidate:mmeGoalStructure,networks:mmeProfile.descriptor.bindings.linearNetworks,
                  structural:mmeStructural ? cscNetworkTerminals(mmeProfile.descriptor, mmeStructural) : null});
              }
            }
            if (landmarkV2) {
              const spawn = findMMELandmarkSpawn(finalFragment);
              // Explicit v2 visual reservation: one cosmetic cell, never object/collision.
              const spawnDecorationReservation = { index: spawn, binding: spawn >= 0
                ? finalFragment.decorationBindings[finalFragment.decorationMap[spawn]] || null : null };
              if (spawn >= 0) finalFragment.decorationMap[spawn] = 0;
              const sourceDefinitions = new Map(mmeProfile.descriptor.bindings.localSources.map(b => [b.bindingId, runtime.resource("generator", b.sourceRef)]));
              landmarkSpatialContext = { fragment: finalFragment, view, patches: mmeSpatialPatches, sourceDefinitions,
                semanticOwnershipMask, ownerByCell: mmeSpatialOwners, selectionPlan: mmeProfile.selectionPlan,
                descriptor: mmeProfile.descriptor, canonicalBounds, spawnDecorationReservation, reservedLandmarkCells: new Set([findMMELandmarkSpawn(finalFragment)]) };
              if (mmeFungal) {
                // Reserve the whole 9x9 compound only from the decorative Region.
                mmeFungal.context = fungalCompositeContext(finalFragment, { selection: mmeFungal.selection, sidecar: mmeFungal.sidecar, bindings: mmeProfile.descriptor.bindings });
                if (mmeFungal.writers) mmeFungal.context.fixedComposite.writerObserver = { begin: (...a) => mmeFungal.writers.begin(...a), end: (...a) => mmeFungal.writers.end(...a) };
                for (const i of mmeFungal.context.reserved) landmarkSpatialContext.reservedLandmarkCells.add(i);
              }
              mmeSpatialIntegration = resolveSpatialRegions(mmeProfile.descriptor.bindings.spatialIntent, landmarkSpatialContext);
            }
            if (mmeProfile.descriptor.bindings.landmarkPolicy) {
              mmeLandmarkPlacement = placeMMELandmarks(finalFragment, {
                bindings: mmeFungal?.context?.bindings ?? mmeProfile.descriptor.bindings,
                ...(mmeFungal?.context ? { fixedComposite: mmeFungal.context.fixedComposite } : {}),
                ...(mmeProfile.descriptor.bindings.compositeConsumerPlacement ? { consumerPlacement: mmeProfile.descriptor.bindings.compositeConsumerPlacement } : {}),
                selectionPlan: mmeProfile.selectionPlan,
                descriptorSha256: mmeProfile.artifact.provenance.compiledDescriptorSha256,
                authoringDefinitionHash: mmeProfile.descriptor.identity.authoringDefinitionHash,
                semanticOwnershipMask,
                expectedProtectedRouteMask: protectedRouteMaskBeforeRepair,
                floorIndex: localSourceOptions.floor ?? 1,
                goalStructure: mmeGoalStructure,
                ...(mmeProfile.descriptor.bindings.compositeRecipes ? { compositeContext: { formalLandMask: expectedTopology.formalLandMask, canonicalBounds } } : {}),
                spatialContext: landmarkV2 ? { ...landmarkSpatialContext, regions: mmeSpatialIntegration.regions } : null
              });
              const evidence = finalizeMMELandmarkEvidence(finalFragment, mmeLandmarkPlacement, repairMetadata);
              requireMMELandmarkPass(evidence, attempt, repairMetadata);
              if (mmeFungal) mmeFungal.ledger = recordFungalLedger(finalFragment, { selection: mmeFungal.selection, sidecar: mmeFungal.sidecar,
                composite: mmeLandmarkPlacement.composites?.find(r => r.landmarkId === mmeFungal.sidecar.landmarkId) ?? {} });
            }
            if (assemblyExitGoal) {
              const composite = mmeLandmarkPlacement?.composites?.find(r => r.recipeId === mmeProfile.descriptor.bindings.fungalContract.nucleusRecipeId);
              mmeGoalStructure = produceFungalExitGoal(finalFragment, { bindings: mmeProfile.descriptor.bindings,
                selection: mmeFungal.selection, sidecar: mmeFungal.sidecar, composite, floorIndex: localSourceOptions.floor ?? 1 });
            }
          } catch (error) {
            if (mmeFungal && !mmeFungal.selection.siteOffset && !error.code) {
              // Signed failurePolicy: no fallback/alternative seed; explicit STOP.
              error.code = 'E_FUNGAL_PLACEMENT';
              error.message = `MME fungal: E_FUNGAL_PLACEMENT ${error.message}`;
            }
            if (!landmarkV2) throw error;
            if (error.stage === 'mme-composite-placement') throw new Worldgen45GeographyError(error.message, {
              category: 'quality-failure', stage: error.stage, retryable: false, cause: error, details: error.details
            });
            throw new Worldgen45GeographyError(`MME landmark v2 contract violation: ${String(error?.message || error)}`, {
              category: "contract-violation", stage: "mme-landmark-v2", retryable: false, cause: error, details: error.details || null
            });
          }
          if (mmeProfile.descriptor.bindings.spatialIntent) {
            try {
              const sourceDefinitions = new Map(mmeProfile.descriptor.bindings.localSources.map(b => [b.bindingId, runtime.resource("generator", b.sourceRef)]));
              if (!landmarkV2) mmeSpatialIntegration = resolveSpatialRegions(mmeProfile.descriptor.bindings.spatialIntent, {
                fragment: finalFragment, view, patches: mmeSpatialPatches, sourceDefinitions,
                semanticOwnershipMask, ownerByCell: mmeSpatialOwners,
                selectionPlan: mmeProfile.selectionPlan, descriptor: mmeProfile.descriptor, canonicalBounds
              });
              // The MME marker writer has verified every Host-owned mask unchanged.
              // Include its authorized objectMap/binding additions before Decoration finalization.
              if (landmarkV2) mmeSpatialIntegration.nonDecorationSha256 = spatialHash(spatialFragmentSnapshot(finalFragment, false));
              mmeFungal?.writers?.begin('mme-spatial-intent:applySpatialRegions', 'region-decoration', finalFragment);
              applySpatialRegions(finalFragment, mmeSpatialIntegration);
              mmeFungal?.writers?.end(finalFragment, { decoration: mmeSpatialIntegration.regions.flatMap(r => r.cells.map(p =>
                (p.y - finalFragment.bounds.y) * finalFragment.bounds.width + p.x - finalFragment.bounds.x)) });
            } catch (error) {
              throw new Worldgen45GeographyError(`MME semantic spatial contract violation: ${String(error?.message || error)}`, {
                category: "contract-violation", stage: "mme-semantic-spatial", cause: error
              });
            }
          }
          const bindings = mmeProfile.descriptor.bindings;
          return Boolean(bindings.compositeRecipes || runtime.mmeContentProducers.bindingKeys.some(key => bindings[key]) || mmeGoalStructure);
        }
      } : {})
    });
  } catch (error) {
    if (!mmeLandmarkPlacement) throw error;
    let evidence;
    let capFailure = false;
    try {
      evidence = finalizeMMELandmarkEvidence(mmeLandmarkFinalFragment, mmeLandmarkPlacement, error?.repairMetadata || null);
    } catch (repairError) {
      capFailure = true;
      evidence = Object.freeze({
        ...finalizeMMELandmarkEvidence(mmeLandmarkFinalFragment, mmeLandmarkPlacement),
        repairAttemptCount: null,
        repairCount: null,
        changedCellCount: null,
        reason: String(repairError?.message || repairError),
        repairReason: String(repairError?.message || repairError),
        repairCapExceeded: true,
        repairMetadata: error?.repairMetadata || null
      });
    }
    const classified = classifyWorldgen45GeographyError(error);
    const wrapped = new Worldgen45GeographyError(
      classified.message,
      {
        category: capFailure ? "quality-failure" : classified.category,
        stage: capFailure ? "mme-landmark-repair" : classified.stage,
        retryable: capFailure ? false : classified.retryable,
        attempt: classified.attempt,
        cause: error,
        details: Object.freeze({
          ...(classified.details || {}),
          mmeLandmarkIntegration: evidence
        })
      }
    );
    wrapped.repairMetadata = error?.repairMetadata || null;
    throw wrapped;
  }
  k1?.checkpoint('landmark-spatial', result.world.fragment, { skipped: !protectedRouteMaskBeforeRepair, evidence: result.world.fragment.compatibility?.natureContent ?? null });
  if (mmeGoalStructure) result.mmeGoalStructureCandidate = mmeGoalStructure;
  result.repairMetadata = Object.freeze({
    ...(planRepairMetadata ? { plan: planRepairMetadata } : {}),
    gameplayBridge: result.repairMetadata?.gameplayBridge || null
  });
  if (mmeLandmarkPlacement) {
    const evidence = finalizeMMELandmarkEvidence(result.world.fragment, mmeLandmarkPlacement, result.repairMetadata);
    result.mmeLandmarkIntegration = evidence;
    requireMMELandmarkPass(evidence, attempt, result.repairMetadata);
    if (mmeLandmarkPlacement.composites) {
      result.mmeCompositeIntegration = evidence.compositeIntegration;
      result.mmeCompositeRecords = mmeLandmarkPlacement.composites;
    }
  }
  if (mmeProfile?.descriptor?.bindings?.goalBinding?.target?.kind === 'landmark-approach') {
    mmeGoalStructure = produceLandmarkRouteGoal(result.world.fragment, { bindings:mmeProfile.descriptor.bindings,
      landmarkEvidence:result.mmeLandmarkIntegration, floorIndex:localSourceOptions.floor ?? 1 });
    result.mmeGoalStructureCandidate = mmeGoalStructure;
  }
  if (mmeSpatialIntegration) {
    result.mmeSpatialIntegration = finalizeSpatialRegions(result.world.fragment, mmeSpatialIntegration);
  }
  if (mmeRouteState) {
    try {
      result.mmeRouteIntegration = finalizeMMERouteComposition(result.world.fragment, routeContract, mmeRouteState, {
        landmarks: result.mmeLandmarkIntegration, regions: result.mmeSpatialIntegration,
        expectedProtectedRouteMask: protectedRouteMaskBeforeRepair
      });
    } catch (error) { throw new Worldgen45GeographyError(String(error.message), { category: "contract-violation", stage: "mme-route-composition", retryable: false, cause: error }); }
  }
  if (mmeGoalStructure && mmeGoalStructure.source !== 'mme-fungal-assembly-exit-v1') {
    result.mmeGoalIntegration = verifyGoalStructure({ fragment:result.world.fragment, candidate:mmeGoalStructure,
      profile:mmeProfile, landmarkEvidence:result.mmeLandmarkIntegration,
      floor:localSourceOptions.floor ?? 1, mode:localSourceOptions.mode ?? 'exploration', attempt:result.geographyAttempt, upstream:view.preflight });
  }
  if (mmeStructural) {
    // mex112.csc.v1 after every collision/object writer of this Stage.
    const f = result.world.fragment, goalSpawn = result.mmeGoalIntegration?.spawn, fallback = goalSpawn ? -1 : findMMELandmarkSpawn(f);
    const spawn = goalSpawn ? { x: f.bounds.x + goalSpawn.x, y: f.bounds.y + goalSpawn.y }
      : fallback >= 0 ? { x: f.bounds.x + fallback % f.bounds.width, y: f.bounds.y + Math.floor(fallback / f.bounds.width) } : null;
    try {
      result.mmeStructuralIntegration = verifyCSCStructures({ fragment: f, descriptor: mmeProfile.descriptor, producer: mmeStructural,
        floor: localSourceOptions.floor ?? 1, mode: localSourceOptions.mode ?? 'exploration', spawn });
    } catch (error) {
      throw new Worldgen45GeographyError(`MME structural post-write verification failed: ${String(error?.message || error)}`, {
        category: "contract-violation", stage: "mme-csc-verifier", retryable: false, cause: error });
    }
    result.mmeStructuralProducer = mmeStructural;
  }
  if (mmeProfile?.descriptor.schemaVersion === 'mme-compiled-world-v2' && mmeProfile.descriptor.bindings.compositeRecipes) {
    // MEX-11.6 W05-B Consumer receipt: the 11.5 Builder seam's four bindings.
    try {
      result.mmeW05Consumption = verifyW05BindingConsumption({ fragment: result.world.fragment, descriptor: mmeProfile.descriptor,
        composites: mmeLandmarkPlacement?.composites, localAssembly: result.mmeLocalAssembly, spatialIntegration: result.mmeSpatialIntegration,
        landmarkEvidence: result.mmeLandmarkIntegration });
    } catch (error) {
      throw new Worldgen45GeographyError(`MME W05 binding consumption failed: ${String(error?.message || error)}`, {
        category: "contract-violation", stage: "mme-w05-consumption", retryable: false, cause: error });
    }
  }
  if (mmeFungal) {
    const f = result.world.fragment, spawnIndex = findMMELandmarkSpawn(f);
    const fungalBiomeCategories = new Map((view?.biomeAssignment?.value?.categories || []).map((row, i) => [row.index ?? i, row.biome ?? row.id]));
    const fungalBiomeOf = i => fungalBiomeCategories.get(f.biomeMap?.[i]) ?? null;
    try {
      result.mmeFungalIntegration = verifyFungalAssembly({ fragment: f, descriptor: mmeProfile.descriptor, selection: mmeFungal.selection, ledger: mmeFungal.ledger?.ledger,
        composite: mmeLandmarkPlacement?.composites?.find(r => r.landmarkId === mmeFungal.sidecar.landmarkId), spatialIntegration: result.mmeSpatialIntegration,
        spawn: spawnIndex >= 0 ? { x: f.bounds.x + spawnIndex % f.bounds.width, y: f.bounds.y + Math.floor(spawnIndex / f.bounds.width) } : null, biomeOf: fungalBiomeOf });
    } catch (error) {
      throw new Worldgen45GeographyError(`MME fungal post-write verification failed: ${String(error?.message || error)}`, {
        category: "contract-violation", stage: "mme-fungal-verifier", retryable: false, cause: error });
    }
    if (mmeFungal.writers) {
      // AMEND-v2 mme-writer-execution-receipt-v1 at the Gameplay boundary,
      // after every writer of this Stage: actual invocations vs the expected
      // ledger, explicit transfers, late writers and the live final map.
      const composite = mmeLandmarkPlacement?.composites?.find(r => r.landmarkId === mmeFungal.sidecar.landmarkId);
      result.mmeWriterReceipt = mmeFungal.writers.seal(f);
      result.mmeWriterAuthority = fungalWriterAuthority(f, { selection: mmeFungal.selection,
        editMask: mmeProfile.descriptor.bindings.localSources.find(b => b.bindingId === mmeFungal.selection.bindingId).patchPolicy.editMask,
        recipe: mmeFungal.sidecar.compositesByFloor[mmeFungal.selection.floor].recipe, origin: composite.origin, landmarkId: mmeFungal.sidecar.landmarkId,
        regionCells: result.mmeSpatialIntegration.regions.flatMap(r => r.cells) });
      result.mmeFungalLedger = mmeFungal.ledger;
      result.mmeWriterVerification = verifyMMEGameplayWriterBoundary(result);
      if (mmeProfile.descriptor.bindings.fungalContract) {
        result.mmeW05FinalMap = verifyW05FinalMap({ fragment:f, descriptor:mmeProfile.descriptor, selection:mmeFungal.selection,
          producerReceipt:result.mmeFungalIntegration, writerReceipt:result.mmeWriterReceipt, writerVerification:result.mmeWriterVerification,
          compiledDescriptorSha256:localSourceOptions.mmeRootCompiledDescriptorSha256
            ?? mmeProfile.artifact?.provenance?.compiledDescriptorSha256 ?? mmeProfile.compiledDescriptorSha256 ?? null,
          stageDescriptorSha256:mmeProfile.artifact?.provenance?.compiledDescriptorSha256 ?? null,
          mode:localSourceOptions.mode ?? null, biomeOf:fungalBiomeOf });
      }
    }
    result.mmeFungalLedger = mmeFungal.ledger;
    result.mmeFungalSelection = mmeFungal.selection;
    if (mmeFungal.reservation) result.mmeFungalReservation = Object.freeze({ schemaVersion: mmeFungal.reservation.schemaVersion, policy: mmeFungal.reservation.policy,
      cells: mmeFungal.reservation.cells, cellsSha256: mmeFungal.reservation.cellsSha256, grantsAuthority: mmeFungal.reservation.grantsAuthority });
  }
  if (mmeGoalStructure?.source === 'mme-fungal-assembly-exit-v1') {
    result.mmeGoalIntegration = verifyGoalStructure({ fragment:result.world.fragment, candidate:mmeGoalStructure,
      profile:mmeProfile, landmarkEvidence:result.mmeLandmarkIntegration, fungalReceipt:result.mmeW05FinalMap,
      fungalSelection:mmeFungal?.selection ?? null,
      floor:localSourceOptions.floor ?? 1, mode:localSourceOptions.mode ?? 'exploration', attempt:result.geographyAttempt, upstream:view.preflight });
  }
  if (mmeProfile) {
    runtime.mmeContentProducers.verify(result, mmeProfile.descriptor.bindings, contentSources, localSourceOptions.floor ?? 1, view);
  }
  const hasCanalNetwork = Boolean(mmeTypedNetwork && mmeProfile?.descriptor?.bindings?.linearNetworks?.some(network => network.family === 'canal'));
  if (mmeTypedNetwork && !hasCanalNetwork) {
    result.mmeNetworkIntegration = verifyTypedNetwork({fragment:result.world.fragment,graph:mmeTypedNetwork,
      declarations:mmeProfile.descriptor.bindings.linearNetworks,goalCertificate:result.mmeGoalIntegration,
      structuralCertificate:result.mmeStructuralIntegration ?? null});
    result.mmeTypedNetwork = mmeTypedNetwork;
  }
  if (mmeProfile?.descriptor?.bindings?.experiencePredicates?.metricProfile === 'W03-v1') {
    const fragment = result.world.fragment;
    const floor = localSourceOptions.floor ?? 1;
    const mode = localSourceOptions.mode ?? 'exploration';
    const seed = result.mmeGoalIntegration?.seed ?? localSourceOptions.seed ?? localSourceOptions.worldSeed ?? 0;
    const architectureId = result.geographyPlan?.biomeArchitecture?.resourceId;
    const architecture = architectureId ? runtime.resource('biomeArchitecture', architectureId) : null;
    if (!architecture || architecture.strategy !== 'linear-succession') {
      throw new Worldgen45GeographyError('MME W03 route recovery requires the selected linear-succession BiomeArchitecture', {
        category: 'contract-violation', stage: 'mme-w03-directional-recovery'
      });
    }
    try {
      const verifyGoal = () => verifyGoalStructure({ fragment, candidate: mmeGoalStructure, profile: mmeProfile,
        landmarkEvidence: result.mmeLandmarkIntegration, floor, mode, attempt: result.geographyAttempt, upstream: view.preflight });
      const initialGoal = result.mmeGoalIntegration;
      if (!initialGoal || initialGoal.status !== 'POSTWRITE_VERIFIED') throw new Error('W03 authenticated initial Goal route is missing');
      const physicalReceipt = addW03PhysicalRecovery({ fragment, goal: initialGoal, archetypes: architecture.archetypes, floor, seed });
      const physicalGoal = verifyGoal();
      const producerReceipt = produceW03DirectionalRecovery({ fragment, physicalReceipt, finalGoal: physicalGoal,
        archetypes: architecture.archetypes, floor, seed });
      const finalGoal = verifyGoal();
      result.mmeGoalIntegration = finalGoal;
      result.mmeW03DirectionalRecovery = verifyW03DirectionalRecovery({ fragment, goal: finalGoal,
        archetypes: architecture.archetypes, floor, producerReceipt, seed, mode });
    } catch (error) {
      throw new Worldgen45GeographyError(`MME W03 route-directional recovery failed: ${String(error?.message || error)}`, {
        category: 'contract-violation', stage: 'mme-w03-directional-recovery', retryable: false, cause: error
      });
    }
  }
  if (mmeCooperativePlacement) {
    try {
      result.mmeCooperativePlacement = verifyMMECooperativeFinalMap(result.world.fragment, mmeCooperativePlacement);
    } catch (error) {
      throw new Worldgen45GeographyError(`MME cooperative Placement post-write verification failed: ${String(error?.message || error)}`, {
        category: 'contract-violation', stage: 'mme-cooperative-placement-verifier', retryable: false, cause: error, details: error.details || null
      });
    }
  }
  if (hasCanalNetwork) {
    try {
      const declarations = mmeProfile.descriptor.bindings.linearNetworks;
      result.mmeCanalProducer = produceCanalFinalMap(result.world.fragment, { graph:mmeTypedNetwork,
        declarations, goalCertificate:result.mmeGoalIntegration });
      result.mmeGoalIntegration = verifyGoalStructure({ fragment:result.world.fragment, candidate:mmeGoalStructure,
        profile:mmeProfile, landmarkEvidence:result.mmeLandmarkIntegration,
        floor:localSourceOptions.floor ?? 1, mode:localSourceOptions.mode ?? 'exploration', attempt:result.geographyAttempt, upstream:view.preflight });
      if (mmeStructural) {
        const finalFragment = result.world.fragment, goalSpawn = result.mmeGoalIntegration?.spawn;
        const fallback = goalSpawn ? -1 : findMMELandmarkSpawn(finalFragment);
        const spawn = goalSpawn ? { x: finalFragment.bounds.x + goalSpawn.x, y: finalFragment.bounds.y + goalSpawn.y }
          : fallback >= 0 ? { x: finalFragment.bounds.x + fallback % finalFragment.bounds.width,
            y: finalFragment.bounds.y + Math.floor(fallback / finalFragment.bounds.width) } : null;
        result.mmeStructuralIntegration = verifyCSCStructures({ fragment:finalFragment, descriptor:mmeProfile.descriptor,
          producer:mmeStructural, floor:localSourceOptions.floor ?? 1, mode:localSourceOptions.mode ?? 'exploration', spawn });
      }
      result.mmeNetworkIntegration = verifyTypedNetwork({fragment:result.world.fragment,graph:mmeTypedNetwork,
        declarations,goalCertificate:result.mmeGoalIntegration,structuralCertificate:result.mmeStructuralIntegration ?? null,
        producerReceipt:result.mmeCanalProducer});
      result.mmeTypedNetwork = mmeTypedNetwork;
    } catch (error) {
      throw new Worldgen45GeographyError(`MME canal FinalMap production or post-write verification failed: ${String(error?.message || error)}`, {
        category: 'contract-violation', stage: 'mme-canal-finalmap-consumer', retryable: false, cause: error });
    }
  }
  const degradations = Object.freeze(Object.entries(planRepairMetadata || {})
    .filter(([, value]) => value?.degraded === true)
    .map(([resourceId, value]) => Object.freeze({
      resourceId,
      code: value.degradationCode || "degraded",
      stage: value.stage || "k2-secondary-features",
      reason: value.degradationReason || null
    })));
  if (degradations.length) {
    // This is an internal attempt result. executeGeographyGameplay records it
    // as failure evidence and never exposes it as normal Gameplay success.
    result.qualityDegraded = true;
    result.degradations = degradations;
    result.qualityGate = Object.freeze({
      ...result.qualityGate,
      pass: false,
      degraded: true,
      reasons: Object.freeze([
        ...(result.qualityGate.reasons || []),
        ...degradations.map(entry => `degraded:${entry.resourceId}:${entry.code}`)
      ])
    });
    return result;
  }
  if (!result.qualityGate.pass) {
    throw new Worldgen45GeographyError(
      `WorldGen 4.5 Geography quality gate failed (${result.qualityGate.reasons.join("; ")})`,
      {
        category: "quality-failure",
        stage: "gameplay-quality",
        attempt,
        details: Object.freeze({
          quality: result.quality,
          qualityGate: result.qualityGate,
          repairMetadata: result.repairMetadata,
          ...(mmeLocalAssembly ? { mmeLocalAssembly } : {})
        })
      }
    );
  }
  if (!result.experienceGate.pass) {
    throw new Worldgen45GeographyError(
      `WorldGen 4.5 Geography experience gate failed (${result.experienceGate.reasons.join("; ")})`,
      {
        category: "quality-failure",
        stage: "gameplay-experience",
        attempt,
        details: Object.freeze({
          quality: result.quality,
          qualityGate: result.qualityGate,
          experience: result.experience,
          experienceGate: result.experienceGate,
          lastQualityReport: result.quality,
          lastQualityGate: result.qualityGate,
          lastQualityReasons: result.qualityGate.reasons,
          lastExperienceReasons: result.experienceGate.reasons,
          gameplayBounds: gameplayBoundsValue,
          windowSelection,
          failureStage: "gameplay-experience",
          repairMetadata: result.repairMetadata,
          ...(mmeLocalAssembly ? { mmeLocalAssembly } : {})
        })
      }
    );
  }
  return result;
}

function executeGeographyGameplay(runtime, entry, definition, options, seed, parameters) {
  const telemetry = options?.[WORLDGEN45_GAMEPLAY_TELEMETRY_OPTION] || null;
  const root = runtime.materializeWorldGeography(entry.resourceId);
  const frame = geographyCanonicalFrame(runtime, root);
  const intentBounds = normalizeWorldgen45Bounds(root.settlementIntent.bounds, "$worldgen45.worldGeography.settlementIntent.bounds");
  if (!boundsContainsNormalized(frame, intentBounds)) {
    throw new Worldgen45GeographyError(
      `WorldGen 4.5 Geography settlement intent bounds exceed the canonical frame for ${entry.resourceId}`,
      { category: "contract-violation", stage: "geography-frame", details: Object.freeze({ frame, intentBounds }) }
    );
  }
  const explicitBounds = Boolean(options?.bounds)
    || (Number.isInteger(options?.originX) && Number.isInteger(options?.originY));
  const requestedBounds = gameplayBounds(entry, definition, options || {});
  const preferredGameplayBounds = fitBoundsIntoFrame(requestedBounds, frame);
  if (!preferredGameplayBounds) {
    throw new Worldgen45GeographyError(
      `WorldGen 4.5 Geography requested bounds ${requestedBounds.width}x${requestedBounds.height} exceed the ${frame.width}x${frame.height} canonical frame for ${entry.resourceId}`,
      { category: "contract-violation", stage: "geography-frame", details: Object.freeze({ requestedBounds, frame }) }
    );
  }
  if (explicitBounds && !boundsEqual(requestedBounds, preferredGameplayBounds)) {
    throw new Worldgen45GeographyError(
      `WorldGen 4.5 Geography explicit gameplay bounds must fit inside the canonical frame for ${entry.resourceId}`,
      { category: "contract-violation", stage: "geography-frame", details: Object.freeze({ requestedBounds, gameplayBoundsValue: preferredGameplayBounds, frame }) }
    );
  }
  const k1Prepared = options[K1_PREPARED];
  if (k1Prepared) {
    const pinned = k1Prepared.execution.attempt;
    if (pinned.generationSeed !== seed || !boundsEqual(pinned.window, requestedBounds)
      || !boundsEqual(k1Prepared.plan.canonicalBounds, unionBounds(requestedBounds, intentBounds))) {
      throw new TypeError('K1 AttemptExecutionPlan does not match the official Host invocation');
    }
    const attemptTelemetry = telemetry?.beginAttempt({ attempt: 0, generationSeed: seed, selectedBounds: requestedBounds });
    try {
      const result = buildGeographyGameplay(runtime, entry, definition, requestedBounds, k1Prepared.plan.canonicalBounds,
        seed, seed, parameters, 0, { strategy: 'k1-pinned-window' }, telemetry, options.mmeProfile,
        { floor: options.floor, maxFloor: options.maxFloor, k1Prepared,
          mmeRootCompiledDescriptorSha256: options.mmeRootCompiledDescriptorSha256 });
      recordAttemptRepairEvidence(telemetry, result, requestedBounds.width * requestedBounds.height);
      if (result.qualityDegraded || !result.qualityGate?.pass || !result.experienceGate?.pass) {
        throw new Worldgen45GeographyError('K1 pinned attempt failed actual quality/experience; retry forbidden', {
          category: 'quality-failure', stage: 'gameplay-quality', retryable: false, attempt: 0,
          details: { attempts: 1, generationSeed: seed, requestedBounds, qualityGate: result.qualityGate, experienceGate: result.experienceGate }
        });
      }
      telemetry?.finishAttempt(attemptTelemetry, { status: 'passed', qualityPass: true, experiencePass: true });
      return result;
    } catch (error) {
      telemetry?.finishAttempt(attemptTelemetry, { status: 'failed', retryable: false, failureStage: error.stage || error.code || 'k1-build' });
      error.mmeK1AttemptExecution = Object.freeze({ admitted: true, attemptId: 0,
        seed, floor: pinned.floor, mode: pinned.mode, stage: k1Prepared.execution.stage,
        failureDisposition: 'EXECUTED_FAIL_NO_RETRY' });
      throw error;
    }
  }
  let lastClassified = null;
  let lastDegradedResult = null;
  const degradationEvidence = [];
  let lastQualityReport = null;
  let lastQualityGate = null;
  let lastQualityReasons = [];
  let lastExperienceReport = null;
  let lastExperienceGate = null;
  let lastExperienceReasons = [];
  let lastMMELocalAssembly = null;
  let lastFailureStage = null;
  let attemptsCompleted = 0;
  let lastFailureSignature = null;
  let repeatedFailureCount = 0;
  let earlyAbort = null;
  const excludedWindowKeys = new Set();
  const authoredObjective = Boolean(options.mmeProfile?.descriptor?.bindings?.goalBinding);
  for (let attempt = 0; attempt < GEOGRAPHY_GENERATION_ATTEMPTS; attempt++) {
    if (authoredObjective && attempt > 0) break;
    attemptsCompleted = attempt + 1;
    const generationSeed = deriveGeographyAttemptSeed(seed, attempt);
    let windowSelection = null;
    let gameplayBoundsValue = explicitBounds ? preferredGameplayBounds : null;
    const attemptTelemetry = telemetry?.beginAttempt({
      attempt,
      generationSeed,
      selectedBounds: gameplayBoundsValue
    });
    let result;
    try {
      const selectWindow = () => explicitBounds
        ? Object.freeze({ strategy: "explicit-bounds", selectedTopologyScore: null, selectedFlatMonotone: null })
        : selectGameplayGeographyWindowDetailed(
            runtime,
            root,
            preferredGameplayBounds,
            frame,
            intentBounds,
            generationSeed,
            { excludedBounds: excludedWindowKeys }
          );
      windowSelection = telemetry
        ? telemetry.measureStage("gameplay-window-search", selectWindow)
        : selectWindow();
      gameplayBoundsValue = explicitBounds ? preferredGameplayBounds : windowSelection.bounds;
      telemetry?.recordCandidate({
        candidateCount: windowSelection.metadata?.candidateCount || 0,
        selectedBounds: gameplayBoundsValue,
        selectedFlatMonotone: windowSelection.metadata?.selectedFlatMonotone ?? null
      });
      // Keep the canonical materialization bounded to the requested play area
      // whenever that area already contains the settlement intent.  The
      // larger union is only needed when the selected window would otherwise
      // clip the intent.  This preserves the semantic containment invariant
      // without making a 47x47 Gameplay request exceed K2's declared work
      // budget merely because the intent region is smaller.
      const requestedCanonicalBounds = boundsContainsNormalized(gameplayBoundsValue, intentBounds)
        ? gameplayBoundsValue
        : unionBounds(intentBounds, gameplayBoundsValue);
      const expandSmallCanonicalWindow = !explicitBounds
        && (gameplayBoundsValue.width < 31 || gameplayBoundsValue.height < 31);
      // The canonical plan must contain both the selected Gameplay window and
      // the settlement intent.  Seeding expansion from intent alone can move
      // an off-centre 20x20 request outside the resulting 31x31 plan.
      const canonicalSeedBounds = requestedCanonicalBounds;
      const canonicalBounds = !explicitBounds
        && expandSmallCanonicalWindow
        ? expandBoundsWithinFrame(canonicalSeedBounds, frame, 31)
        : requestedCanonicalBounds;
      if (!boundsContainsNormalized(canonicalBounds, gameplayBoundsValue)) {
        throw new Worldgen45GeographyError(
          "WorldGen 4.5 Geography canonical bounds must contain the selected Gameplay window",
          {
            category: "contract-violation",
            stage: "geography-frame",
            details: Object.freeze({ gameplayBounds: gameplayBoundsValue, canonicalBounds, frame })
          }
        );
      }
      result = buildGeographyGameplay(runtime, entry, definition, gameplayBoundsValue, canonicalBounds, generationSeed, seed, parameters, attempt, explicitBounds ? windowSelection : windowSelection.metadata, telemetry, options?.[WORLDGEN45_GAMEPLAY_TELEMETRY_OPTION]?.mmeProfile || options?.mmeProfile || null, {
        floor: options?.floor,
        maxFloor: options?.maxFloor,
        mode: options?.mode,
        terrainPolicy: options?.terrainPolicy,
        mmeRootCompiledDescriptorSha256: options?.mmeRootCompiledDescriptorSha256
      });
      recordAttemptRepairEvidence(telemetry, result, requestedBounds.width * requestedBounds.height);
    } catch (error) {
      recordAttemptRepairEvidence(
        telemetry,
        error,
        requestedBounds.width * requestedBounds.height
      );
      const classified = classifyWorldgen45GeographyError(error, {
        stage: windowSelection ? null : "gameplay-window-search"
      });
      classified.attempt = attempt;
      lastClassified = classified;
      lastMMELocalAssembly = classified.details?.mmeLocalAssembly || lastMMELocalAssembly;
      lastFailureStage = classified.details?.failureStage || classified.stage || lastFailureStage;
      const failureReasons = classified.details?.lastExperienceReasons
        || classified.details?.lastQualityReasons
        || classified.details?.experienceGate?.reasons
        || classified.details?.qualityGate?.reasons
        || classified.details?.qualityReasons
        || classified.details?.failureReasons
        || (classified.category === "quality-failure" ? [classified.message] : [])
        || [];
      telemetry?.recordFailure({
        stage: classified.stage,
        category: classified.category,
        reasons: failureReasons,
        message: classified.message
      });
      if (!explicitBounds
        && ["gameplay-experience", "gameplay-quality", "mme-local-composition"].includes(classified.stage)
        && gameplayBoundsValue) {
        excludedWindowKeys.add(gameplayBoundsKey(gameplayBoundsValue));
      }
      if (classified.category === "quality-failure") {
        lastQualityReport = classified.details?.lastQualityReport || classified.details?.quality || lastQualityReport;
        lastQualityGate = classified.details?.lastQualityGate || classified.details?.qualityGate || lastQualityGate;
        lastQualityReasons = [...(classified.details?.lastQualityReasons ?? (
          classified.stage === "gameplay-quality" ? classified.details?.qualityGate?.reasons : lastQualityReasons
        ) ?? [])];
        lastExperienceReport = classified.details?.experience || lastExperienceReport;
        lastExperienceGate = classified.details?.experienceGate || lastExperienceGate;
        lastExperienceReasons = [...(classified.details?.lastExperienceReasons ?? (
          classified.stage === "gameplay-experience" ? classified.details?.experienceGate?.reasons : lastExperienceReasons
        ) ?? [])];
      }
      const signature = geographyFailureSignature({
        stage: classified.stage,
        category: classified.category,
        // A structured gate failure is window-dependent and may benefit from
        // the deterministic alternate-window retry.  A bare retryable error
        // is an upstream failure independent of the selected window; keeping
        // its signature stable preserves bounded early-abort behavior.
        bounds: classified.details === null ? null : gameplayBoundsValue,
        reasons: failureReasons
      });
      if (classified.retryable) {
        repeatedFailureCount = signature === lastFailureSignature ? repeatedFailureCount + 1 : 1;
        lastFailureSignature = signature;
      } else {
        repeatedFailureCount = 0;
        lastFailureSignature = null;
      }
      const repeatedFailure = classified.retryable
        && repeatedFailureCount >= GEOGRAPHY_REPEATED_FAILURE_LIMIT;
      telemetry?.finishAttempt(attemptTelemetry, {
        status: "failed",
        retryable: classified.retryable === true,
        failureStage: classified.stage,
        failureCategory: classified.category,
        repeatedFailure
      });
      if (repeatedFailure) {
        earlyAbort = Object.freeze({
          reason: "repeated-failure-signature",
          signature,
          stage: classified.stage,
          category: classified.category,
          repeatCount: repeatedFailureCount,
          limit: GEOGRAPHY_REPEATED_FAILURE_LIMIT
        });
        break;
      }
      if (!classified.retryable) throw classified;
      continue;
    }
    if (result.qualityDegraded || result.qualityGate?.pass !== true) {
      lastDegradedResult = result;
      lastMMELocalAssembly = result.mmeLocalAssembly || lastMMELocalAssembly;
      lastQualityReport = result.quality || lastQualityReport;
      lastQualityGate = result.qualityGate || lastQualityGate;
      lastQualityReasons = [...(result.qualityGate?.reasons || lastQualityReasons)];
      lastExperienceReport = result.experience || lastExperienceReport;
      lastExperienceGate = result.experienceGate || lastExperienceGate;
      lastExperienceReasons = [...(result.experienceGate?.reasons || lastExperienceReasons)];
      lastFailureStage = "gameplay-quality";
      telemetry?.recordFailure({
        stage: "gameplay-quality",
        category: "quality-failure",
        reasons: result.qualityGate?.reasons,
        message: "quality degradation"
      });
      const signature = geographyFailureSignature({
        stage: "gameplay-quality",
        category: "quality-failure",
        bounds: gameplayBoundsValue,
        reasons: result.qualityGate?.reasons || []
      });
      repeatedFailureCount = signature === lastFailureSignature ? repeatedFailureCount + 1 : 1;
      lastFailureSignature = signature;
      const repeatedFailure = repeatedFailureCount >= GEOGRAPHY_DEGRADED_REPEATED_FAILURE_LIMIT;
      telemetry?.finishAttempt(attemptTelemetry, {
        status: "failed",
        retryable: true,
        failureStage: "gameplay-quality",
        failureCategory: "quality-failure",
        repeatedFailure
      });
      for (const degradation of result.degradations || []) {
        degradationEvidence.push(Object.freeze({
          attempt,
          generationSeed,
          ...degradation
        }));
      }
      if (repeatedFailure) {
        earlyAbort = Object.freeze({
          reason: "repeated-failure-signature",
          signature,
          stage: "gameplay-quality",
          category: "quality-failure",
          repeatCount: repeatedFailureCount,
          limit: GEOGRAPHY_DEGRADED_REPEATED_FAILURE_LIMIT
        });
        break;
      }
      continue;
    }
    telemetry?.finishAttempt(attemptTelemetry, {
      status: "passed",
      qualityPass: result.qualityGate?.pass === true,
      experiencePass: result.experienceGate?.pass === true
    });
    return result;
  }
  if (lastDegradedResult || lastClassified?.category === "quality-failure") {
    const failureStage = lastFailureStage || lastClassified?.stage || "gameplay-quality";
    const qualityReasons = lastQualityReasons.length
      ? lastQualityReasons
      : [...(lastQualityGate?.reasons || [])];
    const experienceReasons = lastExperienceReasons.length
      ? lastExperienceReasons
      : [...(lastExperienceGate?.reasons || [])];
    const failureReasons = failureStage === "gameplay-experience" && experienceReasons.length
      ? experienceReasons
      : qualityReasons;
    const failureLabel = failureStage === "gameplay-experience" ? "experience gate" : "quality gate";
    const attemptLabel = earlyAbort
      ? `${attemptsCompleted} attempts with bounded early abort`
      : `${attemptsCompleted} deterministic attempts`;
    throw new Worldgen45GeographyError(
      `WorldGen 4.5 Geography ${failureLabel} failed after ${attemptLabel}: ${failureReasons.join("; ") || "quality degradation"}`,
      {
        category: "quality-failure",
        stage: failureStage,
        retryable: false,
        attempt: Math.max(0, attemptsCompleted - 1),
        cause: lastClassified,
        details: Object.freeze({
          attempts: attemptsCompleted,
          maxAttempts: authoredObjective ? 1 : GEOGRAPHY_GENERATION_ATTEMPTS,
          earlyAbort,
          degradations: Object.freeze(degradationEvidence),
          lastQualityReport,
          lastQualityGate,
          lastQualityReasons: Object.freeze(qualityReasons),
          lastExperienceReport,
          lastExperienceGate,
          lastExperienceReasons: Object.freeze(experienceReasons),
          lastMMELocalAssembly,
          failureStage,
          lastDegradedAttempt: lastDegradedResult?.geographyAttempt || null,
          lastCategory: lastClassified?.category || "quality-failure"
        })
      }
    );
  }
  throw new Worldgen45GeographyError(
    `WorldGen 4.5 Geography generation failed after ${attemptsCompleted} deterministic attempts: ${lastClassified?.message || "unknown error"}`,
    {
      category: lastClassified?.category || "quality-failure",
      stage: lastClassified?.stage || "geography-generation",
      retryable: false,
      cause: lastClassified,
      details: Object.freeze({
        attempts: attemptsCompleted,
        maxAttempts: authoredObjective ? 1 : GEOGRAPHY_GENERATION_ATTEMPTS,
        earlyAbort,
        lastCategory: lastClassified?.category || null
      })
    }
  );
}

export function createWorldgen45GameplayWorld(runtime, entry, options = {}) {
  if (!entry || entry.sourceSystem !== "worldgen45" || !RESOURCE_KINDS.includes(entry.resourceKind)) {
    throw new Error("WorldGen 4.5 gameplay catalog entryが必要です");
  }
  const telemetry = resolveWorldgen45GameplayTelemetry(options?.telemetry);
  const internalOptions = telemetry
    ? { ...options, [WORLDGEN45_GAMEPLAY_TELEMETRY_OPTION]: telemetry }
    : options;
  const definition = runtime.resource(entry.resourceKind, entry.resourceId);
  if (!definition) throw new Error(`必要なWorldGen 4.5 resource / MODが見つかりません: ${entry.resourceKind}:${entry.resourceId}`);
  const seed = seedValue(runtime, internalOptions);
  const parameters = internalOptions.parameters === undefined ? entry.parameters || {} : internalOptions.parameters;
  const bounds = gameplayBounds(entry, definition, internalOptions);
  if (internalOptions.mmeProfile != null && entry.resourceKind !== "worldGeography") {
    throw new TypeError("mmeProfile is only supported for an existing worldGeography gameplay entry");
  }
  if (entry.resourceKind === "worldGeography") {
    try {
      const validatedMMEProfile = validateMMEGameplaySelection(runtime, entry, internalOptions.mmeProfile, seed, bounds, internalOptions.currentPlayableAdmission);
      // The terminal rule runs before any Stage lookup: a Floor outside the
      // lifecycle is rejected, never generated (Issue #91).
      if (validatedMMEProfile?.descriptor.bindings.runLifecycle) assertLifecycleFloor(validatedMMEProfile.descriptor.bindings.runLifecycle, internalOptions.floor ?? 1);
      const thematic = validatedMMEProfile ? selectThematicStage(validatedMMEProfile.artifact, internalOptions.floor ?? 1, seed) : null;
      const executionEntry = thematic ? runtime.gameplayGenerationCatalog().find(e => e.sourceSystem === "worldgen45" && e.resourceKind === "worldGeography" && e.resourceId === thematic.artifact.descriptor.worldGeographyRef) : entry;
      if (!executionEntry) throw new TypeError("MME thematic selected Geography unavailable");
      let executionProfile = thematic ? validateMMEGameplaySelection(runtime, executionEntry, {
        artifact: thematic.artifact, selectionPlan: thematicSelectionPlan(thematic.artifact, { seed, bounds })
      }, seed, bounds, internalOptions.currentPlayableAdmission) : validatedMMEProfile;
      const executionDefinition = thematic ? runtime.resource("worldGeography", executionEntry.resourceId) : definition;
      const k1Prepared = executionProfile && k1BindingForDescriptor(executionProfile.descriptor)
        ? prepareK1Geography(runtime, executionEntry, executionDefinition, executionProfile, seed, internalOptions, telemetry) : null;
      if (k1Prepared) {
        // Actual A1 after B, on the same effective Stage and fixed attempt.
        executionProfile = validateMMEGameplaySelection(runtime, executionEntry, {
          artifact: executionProfile.artifact, selectionPlan: executionProfile.selectionPlan
        }, seed, bounds, internalOptions.currentPlayableAdmission);
        k1Prepared.execution.admit(executionProfile, validatedMMEProfile);
      }
      if (thematic && executionProfile.descriptor.bindings.floorStage) {
        executionProfile = Object.freeze({ ...executionProfile, stageSeedBasis: validatedMMEProfile.descriptor.identity.authoringDefinitionHash,
          ...(validatedMMEProfile.descriptor.identity.generationIdentity ? { generationSeedBasis: validatedMMEProfile.descriptor.identity.generationIdentity } : {}) });
      }
      const executionOptions = executionProfile ? { ...internalOptions, mmeProfile: executionProfile,
        ...(validatedMMEProfile.descriptor.bindings.fungalContract ? {
          mmeRootCompiledDescriptorSha256: createMMEIdentity(validatedMMEProfile.artifact).compiledDescriptorSha256
        } : {}),
        ...(k1Prepared ? { [K1_PREPARED]: k1Prepared, bounds: k1Prepared.execution.attempt.window } : {}) } : internalOptions;
      const execute = () => executeGeographyGameplay(runtime, executionEntry, executionDefinition, executionOptions, seed, parameters);
      const result = telemetry ? telemetry.measureStage("retry-orchestration", execute) : execute();
      const selectedResult = validatedMMEProfile ? {
        ...result,
        visualScene: executionProfile.descriptor.bindings.visualSceneRef || result.visualScene,
        audioScene: executionProfile.descriptor.bindings.audioSceneRef || result.audioScene,
        mmeVisualSceneIdentity: `${validatedMMEProfile.descriptor.logicalWorldId}:${validatedMMEProfile.artifact.provenance.compiledDescriptorSha256}${thematic ? `:${thematic.identity.stageId}:${thematic.identity.variantId}` : ""}`,
        mmeIdentity: createMMEIdentity(validatedMMEProfile.artifact),
        mmeProfile: snapshotMMEProfile({ artifact: validatedMMEProfile.artifact, selectionPlan: validatedMMEProfile.selectionPlan }),
        ...((k1Prepared || executionProfile.descriptor.bindings.goalBinding) ? { mmeAdmittedProfile: snapshotMMEProfile({ artifact: executionProfile.artifact, selectionPlan: executionProfile.selectionPlan }) } : {}),
        ...(thematic ? {
          mmeThematicIntegration: thematic.identity,
          mmeLandmarkIntegration: { ...result.mmeLandmarkIntegration, thematicStageIdentity: thematic.identity }
        } : {})
      } : result;
      if (k1Prepared) {
        selectedResult.mmeK1TerminalIntegration = certifyK1Result({ runtime, result: selectedResult,
          profile: executionProfile, execution: k1Prepared.execution }).integration;
      }
      if (!telemetry) return selectedResult;
      telemetry.recordFinal({
        status: "passed",
        resourceId: entry.resourceId,
        size: bounds.width,
        seed,
        attempt: selectedResult.geographyAttempt?.attempt ?? null,
        selectedBounds: selectedResult.geographyAttempt?.requestedBounds || null
      });
      return {
        ...selectedResult,
        generationTelemetry: telemetry.snapshot()
      };
    } catch (error) {
      if (telemetry) {
        telemetry.recordFinal({
          status: "failed",
          resourceId: entry.resourceId,
          size: bounds.width,
          seed,
          failureStage: error?.details?.failureStage || error?.stage || null
        });
        error.generationTelemetry = telemetry.snapshot();
      }
      throw error;
    }
  }
  const materialized = entry.resourceKind === "algorithmKernel"
    ? runtime.materializeAlgorithmKernel(entry.resourceId)
    : runtime.materializeAlgorithmPipeline(entry.resourceId);
  return entry.resourceKind === "algorithmKernel"
    ? executeKernelGameplay(runtime, entry, materialized, bounds, seed, parameters)
    : executePipelineGameplay(runtime, entry, materialized, bounds, seed, parameters);
}

function normalizeWorldgen45IdentitySeed(seed) {
  return Math.floor(seed) >>> 0;
}

export function createWorldgen45GenerationIdentity(entry, { generationType = null, seed = null, parameters = undefined } = {}) {
  if (!entry || entry.sourceSystem !== "worldgen45") return null;
  const type = generationType || { kind: entry.kind, id: entry.id };
  const numericSeed = seed === null || seed === undefined ? null : Number(seed);
  if (numericSeed !== null && !Number.isFinite(numericSeed)) throw new Error("WorldGen 4.5 generation identity seedが不正です");
  const normalizedSeed = numericSeed === null ? null : normalizeWorldgen45IdentitySeed(numericSeed);
  return Object.freeze({
    schemaVersion: 1,
    sourceSystem: "worldgen45",
    generationType: Object.freeze({ kind: type.kind, id: type.id }),
    resourceKind: entry.resourceKind,
    resourceId: entry.resourceId,
    sourcePackId: entry.sourcePackId || null,
    sourcePackKey: entry.sourcePackKey || null,
    sourcePackVersion: entry.sourcePackVersion || null,
    packId: entry.sourcePackId || null,
    packKey: entry.sourcePackKey || null,
    packVersion: entry.sourcePackVersion || null,
    resourceVersion: entry.resourceVersion || null,
    definitionHash: entry.definitionHash || null,
    ...(normalizedSeed === null ? {} : { seed: normalizedSeed }),
    parameters: snapshotValue(parameters === undefined ? entry.parameters || {} : parameters, "$worldgen45.generationIdentity.parameters")
  });
}

export function worldgen45GenerationIdentityMatchesEntry(identity, entry, context = {}) {
  if (!identity || identity.sourceSystem !== "worldgen45" || !entry || entry.sourceSystem !== "worldgen45") return false;
  if (identity.schemaVersion === 1) {
    const requiredString = value => typeof value === "string" && value.length > 0;
    const exact = (left, right) => requiredString(left) && requiredString(right) && left === right;
    const identityType = identity.generationType;
    if (!identityType || identityType.kind !== entry.kind || identityType.id !== entry.id) return false;
    if (!exact(identity.resourceKind, entry.resourceKind) || !exact(identity.resourceId, entry.resourceId)) return false;
    if (!Number.isInteger(identity.seed) || identity.seed < 0 || identity.seed > 0xffffffff) return false;
    if (Object.hasOwn(context, "seed")) {
      const expectedSeed = Number(context.seed);
      if (!Number.isFinite(expectedSeed)
        || identity.seed !== normalizeWorldgen45IdentitySeed(expectedSeed)) return false;
    }
    const expectedParameters = context.parameters === undefined ? entry.parameters || {} : context.parameters;
    if (!Object.hasOwn(identity, "parameters")
      || stableStringify(identity.parameters) !== stableStringify(expectedParameters)) return false;
    // Schema 1 records both canonical source fields and their aliases.  Both
    // copies are required to agree, so a stale or partially edited identity
    // cannot be accepted as the current resource provenance.
    return exact(identity.sourcePackId, entry.sourcePackId)
      && exact(identity.packId, entry.sourcePackId)
      && exact(identity.sourcePackKey, entry.sourcePackKey)
      && exact(identity.packKey, entry.sourcePackKey)
      && exact(identity.sourcePackVersion, entry.sourcePackVersion)
      && exact(identity.packVersion, entry.sourcePackVersion)
      && exact(identity.resourceVersion, entry.resourceVersion)
      && exact(identity.definitionHash, entry.definitionHash);
  }
  if (identity.schemaVersion !== undefined) return false;
  const same = (left, right) => left === undefined || left === null || left === "" || left === right;
  return identity.generationType?.kind === entry.kind
    && identity.generationType?.id === entry.id
    && same(identity.resourceKind, entry.resourceKind)
    && same(identity.resourceId, entry.resourceId)
    && same(identity.sourcePackId ?? identity.packId, entry.sourcePackId)
    && same(identity.sourcePackKey ?? identity.packKey, entry.sourcePackKey)
    && same(identity.sourcePackVersion ?? identity.packVersion, entry.sourcePackVersion)
    && same(identity.resourceVersion, entry.resourceVersion)
    && same(identity.definitionHash, entry.definitionHash);
}
