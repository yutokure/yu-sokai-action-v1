import { compiledDescriptorSha256, canonicalMMESerialize, selectionKeySha256 } from "./worldgen45/mme-contract.js";
import { isMMELogicalWorldEntry, MME_LOGICAL_WORLD_CATALOG_GROUP } from "./mme-catalog-marker.js";

const COMPILED_ARTIFACT = Symbol("mme-compiled-artifact");
export { isMMELogicalWorldEntry, MME_LOGICAL_WORLD_CATALOG_GROUP };

function enabledPackIds(runtime) {
  const packs = runtime?.packs instanceof Map
    ? [...runtime.packs.values()]
    : Array.isArray(runtime?.resolved?.packs) ? runtime.resolved.packs : [];
  return new Set(packs.map(pack => pack?.id).filter(id => typeof id === "string" && id));
}

function runtimeGameplayCatalog(runtime) {
  if (typeof runtime?.gameplayGenerationCatalog !== "function") return [];
  const catalog = runtime.gameplayGenerationCatalog();
  return Array.isArray(catalog) ? catalog : [];
}

function discoveryMetadata(profile) {
  const exploration = profile.explorationProfile;
  const depth = profile.depthProfile;
  return Object.freeze({
    ownershipGate: profile.ownershipGate || null,
    authoringStatus: profile.status || null,
    decision: profile.decision || null,
    costTier: profile.costTier || null,
    exploration: exploration ? Object.freeze({
      profileId: exploration.profileId,
      archetypeId: exploration.archetypeId,
      routeRequirements: exploration.routeRequirements
        ? Object.freeze({ ...exploration.routeRequirements })
        : null,
      requiredLandmarkIds: Object.freeze([...(exploration.requiredLandmarkIds || [])])
    }) : null,
    depth: depth ? Object.freeze({
      profileId: depth.profileId,
      modelId: depth.modelId,
      floorCount: depth.floorProgression?.length || 0
    }) : null,
    novelty: profile.novelty ? Object.freeze({ ...profile.novelty }) : null
  });
}

function requiredPackageMetadata(profile, artifact) {
  const dependencies = artifact?.provenance?.dependencyVersions || [];
  if (dependencies.length) {
    return Object.freeze(dependencies.map(dependency => Object.freeze({
      packageId: dependency.packId,
      version: dependency.version
    })));
  }
  return Object.freeze([Object.freeze({ packageId: profile.packageId || null, version: null })]);
}

function compiledArtifactProblem(profile, artifact, runtime) {
  const descriptor = artifact?.descriptor;
  if (!descriptor || !["mme-compiled-world-v1", "mme-compiled-world-v2"].includes(descriptor.schemaVersion)) {
    return "Strict compiler did not produce a versioned mme-compiled-world descriptor.";
  }
  if (descriptor.schemaVersion !== (profile.schemaVersion === "mme-logical-world-authoring-v2" ? "mme-compiled-world-v2" : "mme-compiled-world-v1")) {
    return "Compiled descriptor version does not match the explicitly authored profile version.";
  }
  if (descriptor.logicalWorldId !== profile.logicalWorldId
    || descriptor.identity?.logicalWorldId !== profile.logicalWorldId) {
    return "Compiled descriptor logicalWorldId does not match the authoring row.";
  }
  if (descriptor.worldGeographyRef !== profile.worldGeographyRef
    || descriptor.generation?.kind !== "world-composition"
    || descriptor.generation?.catalogResourceKind !== "worldGeography"
    || descriptor.generation?.catalogResourceId !== profile.worldGeographyRef) {
    return "Compiled descriptor does not resolve to the row's exact worldGeography resource.";
  }
  if (artifact.serializedDescriptor !== canonicalMMESerialize(descriptor)
    || artifact.provenance?.compiledDescriptorSha256 !== compiledDescriptorSha256(descriptor)
    || artifact.provenance?.authoringDefinitionSha256 !== descriptor.identity?.authoringDefinitionHash) {
    return "Compiled descriptor provenance does not match its canonical contents.";
  }
  if (artifact.resolved?.worldGeography !== runtime?.resource?.("worldGeography", profile.worldGeographyRef)
    || artifact.resolved?.worldGeographyEntry?.resourceId !== profile.worldGeographyRef) {
    return "Compiled descriptor resolution is not backed by the loaded runtime Geography resource.";
  }
  return null;
}

function catalogRow(profile, runtime, options) {
  const {
    enabled,
    compileWorld,
    packageIds,
    gameplayEntries,
    duplicateIds
  } = options;
  const disabledReasons = [];
  let artifact = null;
  let resolvedGameplayEntry = null;

  if (!enabled) {
    disabledReasons.push("MME catalog is disabled by the current feature setting.");
  } else {
    if (duplicateIds.has(profile.logicalWorldId)) {
      disabledReasons.push("The authoring catalog contains this logicalWorldId more than once.");
    }
    if (!runtime || typeof runtime.gameplayGenerationCatalog !== "function") {
      disabledReasons.push("The MOD runtime gameplay catalog is not loaded.");
    }
    if (!packageIds.has(profile.packageId)) {
      disabledReasons.push(`Required owner package '${profile.packageId}' is not enabled.`);
    }
    if (profile.status === "PLANNED") {
      disabledReasons.push("Authoring status is PLANNED; the strict compiler accepts only AUTHORED or COMPILED profiles.");
    } else if (profile.status === "REJECTED" || profile.decision === "REJECT") {
      disabledReasons.push("The authoring row is rejected.");
    }
    if (!profile.worldGeographyRef) {
      disabledReasons.push(`No runtime worldGeographyRef is assigned (authoring preset '${profile.authoringPresetRefs?.geography || "unknown"}' is planning metadata only).`);
    }
  }

  if (!disabledReasons.length) {
    if (typeof compileWorld !== "function") {
      disabledReasons.push("No strict MME compiler is available to validate this authoring row.");
    } else {
      try {
        artifact = compileWorld(profile, runtime);
        const artifactProblem = compiledArtifactProblem(profile, artifact, runtime);
        if (artifactProblem) disabledReasons.push(artifactProblem);
        if (!disabledReasons.length) {
          resolvedGameplayEntry = gameplayEntries.find(entry => entry.kind === "world-composition"
            && entry.resourceKind === "worldGeography"
            && entry.resourceId === profile.worldGeographyRef
            && entry.id === artifact.resolved.worldGeographyEntry.id) || null;
          if (!resolvedGameplayEntry) {
            disabledReasons.push(`No existing playable world-composition/worldGeography entry resolves '${profile.worldGeographyRef}'.`);
          }
        }
      } catch (error) {
        const detail = String(error?.message || error || "unknown compiler error");
        disabledReasons.push(`Strict MME compiler rejected this row: ${detail}`);
      }
    }
  }

  const descriptor = artifact?.descriptor;
  const row = {
    catalogGroup: MME_LOGICAL_WORLD_CATALOG_GROUP,
    logicalWorldId: typeof profile.logicalWorldId === "string" ? profile.logicalWorldId : "",
    displayName: profile.name?.en || profile.name?.ja || profile.logicalWorldId || "Unknown MME World",
    themeCategory: Object.freeze({
      id: profile.category?.id || null,
      displayName: profile.category?.nameJa || profile.category?.id || "Unknown theme"
    }),
    requiredPackages: requiredPackageMetadata(profile, artifact),
    geography: Object.freeze({
      authoringPresetRef: profile.authoringPresetRefs?.geography || null,
      worldGeographyRef: profile.worldGeographyRef || null
    }),
    discovery: discoveryMetadata(profile),
    compiledDescriptor: descriptor ? Object.freeze({
      schemaVersion: descriptor.schemaVersion,
      logicalWorldId: descriptor.logicalWorldId,
      worldGeographyRef: descriptor.worldGeographyRef,
      sha256: artifact.provenance.compiledDescriptorSha256
    }) : null,
    resolvedGameplayEntry: resolvedGameplayEntry ? Object.freeze({
      key: resolvedGameplayEntry.key,
      kind: resolvedGameplayEntry.kind,
      id: resolvedGameplayEntry.id,
      resourceKind: resolvedGameplayEntry.resourceKind,
      resourceId: resolvedGameplayEntry.resourceId
    }) : null,
    selectable: disabledReasons.length === 0,
    disabledReasons: Object.freeze(disabledReasons),
    disabledReason: disabledReasons.length ? disabledReasons.join(" ") : null
  };
  Object.defineProperty(row, COMPILED_ARTIFACT, { value: artifact, enumerable: false });
  return Object.freeze(row);
}

/**
 * Build an isolated MME presentation view. `compileWorld` must be the existing
 * strict MME compiler; without it, rows remain visible but cannot be selected.
 */
export function buildMMELogicalWorldCatalog({
  authoringCatalog,
  runtime = null,
  enabled = true,
  compileWorld = null
} = {}) {
  if (!Array.isArray(authoringCatalog?.worlds)) {
    throw new TypeError("MME authoring catalog must contain a worlds array");
  }
  const rows = authoringCatalog.worlds;
  const counts = new Map();
  for (const row of rows) counts.set(row?.logicalWorldId, (counts.get(row?.logicalWorldId) || 0) + 1);
  const duplicateIds = new Set([...counts].filter(([, count]) => count > 1).map(([id]) => id));
  const options = {
    enabled: enabled === true,
    compileWorld,
    packageIds: enabledPackIds(runtime),
    gameplayEntries: runtimeGameplayCatalog(runtime),
    duplicateIds
  };
  return Object.freeze(rows.map(row => catalogRow(row || {}, runtime, options)));
}

/** Resolve only a caller-specified MME logicalWorldId to its existing host entry. */
export function resolveMMELogicalWorldSelection(catalog, logicalWorldId, selectionPlan) {
  if (typeof logicalWorldId !== "string" || !logicalWorldId) {
    throw new TypeError("An explicit MME logicalWorldId is required.");
  }
  const row = Array.isArray(catalog)
    ? catalog.find(candidate => isMMELogicalWorldEntry(candidate) && candidate.logicalWorldId === logicalWorldId)
    : null;
  if (!row) throw new Error(`Unknown MME logicalWorldId: ${logicalWorldId}`);
  if (!row.selectable) throw new Error(`MME logicalWorldId '${logicalWorldId}' is disabled: ${row.disabledReason}`);

  const artifact = row[COMPILED_ARTIFACT];
  const entry = row.resolvedGameplayEntry;
  if (!artifact || !entry || entry.kind !== "world-composition" || entry.resourceKind !== "worldGeography") {
    throw new Error(`MME logicalWorldId '${logicalWorldId}' has no valid existing Gameplay resolution.`);
  }
  if (!selectionPlan || selectionPlan.schemaVersion !== "mme-local-source-selection-v1"
    || selectionPlan.logicalWorldId !== logicalWorldId
    || selectionPlan.authoringDefinitionHash !== artifact.descriptor.identity.authoringDefinitionHash
    || selectionPlan.worldGeographyRef !== artifact.descriptor.worldGeographyRef
    || typeof selectionPlan.selectionKey !== "string"
    || selectionPlan.selectionKey !== selectionKeySha256(selectionPlan)) {
    throw new Error(`MME selection plan is unresolved, stale, or invalid for '${logicalWorldId}'.`);
  }
  return Object.freeze({
    logicalWorldId,
    generationType: Object.freeze({ kind: entry.kind, id: entry.id }),
    mmeProfile: Object.freeze({ artifact, selectionPlan })
  });
}
