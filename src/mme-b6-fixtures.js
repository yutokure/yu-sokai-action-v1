import runtimeFixtureDocument from "./mme-b6-fixtures.generated.json" with { type: "json" };
import { buildMMELogicalWorldCatalog, resolveMMELogicalWorldSelection } from "./mme-catalog.js";
import { canonicalMMESerialize, mmeSha256Hex } from "./worldgen45/mme-contract.js";
import { hydrateMMEArtifact } from "./worldgen45/gameplay-bridge.js";

const FIXTURE_NAMESPACE = "mme-fixture-b6-";
const { authoringCatalog, compiledCatalog } = runtimeFixtureDocument;
const fixtureById = new Map(compiledCatalog.fixtures.map(fixture => [fixture.logicalWorldId, fixture]));

function authoringDefinitionHash(profile) {
  const source = structuredClone(profile);
  for (const key of ["status", "decision", "evidence", "rejectionReason"]) delete source[key];
  if (source.provenance) delete source.provenance.definitionHash;
  return mmeSha256Hex(canonicalMMESerialize(source));
}

function compiledArtifactFor(profile, runtime) {
  if (!profile.logicalWorldId.startsWith(FIXTURE_NAMESPACE)) {
    throw new Error(`B6 profile escaped its fixture namespace: ${profile.logicalWorldId}`);
  }
  const fixture = fixtureById.get(profile.logicalWorldId);
  const storedArtifact = fixture?.artifact;
  const descriptor = storedArtifact?.descriptor;
  const expectedAuthoringHash = authoringDefinitionHash(profile);
  if (!descriptor
    || descriptor.logicalWorldId !== profile.logicalWorldId
    || descriptor.identity?.authoringDefinitionHash !== expectedAuthoringHash
    || storedArtifact.provenance?.authoringDefinitionSha256 !== expectedAuthoringHash
    || descriptor.worldGeographyRef !== profile.worldGeographyRef) {
    throw new Error(`B6 strict compiler artifact is stale for ${profile.logicalWorldId}`);
  }
  const entry = runtime.gameplayGenerationCatalog().find(candidate => candidate.sourceSystem === "worldgen45"
    && candidate.resourceKind === "worldGeography"
    && candidate.resourceId === profile.worldGeographyRef);
  if (!entry) throw new Error(`B6 Geography is not an enabled existing Gameplay entry: ${profile.worldGeographyRef}`);
  return hydrateMMEArtifact(runtime, entry, structuredClone(storedArtifact));
}

export function buildMMEB6FixtureCatalog(runtime) {
  if (authoringCatalog.schemaVersion !== "mme-b6-fixture-catalog-v1"
    || authoringCatalog.namespace !== "mme-fixture-b6"
    || authoringCatalog.releaseEligible !== false
    || authoringCatalog.worlds.length !== 3
    || fixtureById.size !== authoringCatalog.worlds.length) {
    throw new Error("B6 fixture catalog has an invalid namespace or fixture count");
  }
  return buildMMELogicalWorldCatalog({
    authoringCatalog,
    runtime,
    enabled: true,
    compileWorld: compiledArtifactFor
  });
}

export function resolveMMEB6FixtureSelection(catalog, logicalWorldId) {
  const fixture = fixtureById.get(logicalWorldId);
  if (!fixture || !logicalWorldId.startsWith(FIXTURE_NAMESPACE)) {
    throw new Error(`Unknown B6 fixture logicalWorldId: ${logicalWorldId}`);
  }
  return resolveMMELogicalWorldSelection(catalog, logicalWorldId, fixture.selectionPlan);
}

export function mmeB6FixtureNames() {
  return Object.freeze(authoringCatalog.worlds.map(profile => Object.freeze({
    logicalWorldId: profile.logicalWorldId,
    displayName: profile.name.en || profile.name.ja,
    themeCategory: profile.category.nameJa
  })));
}
