// MEX-07: finite, optional MME adapter selection. No Host solver or seed reroll.
import { combineSeed } from "../mods3/hash.js";
import { normalizeLandmarksV2 } from "./mme-landmark-v2.js";
import { normalizeSpatialIntent } from "./mme-spatial-intent.js";
import { normalizeRouteComposition } from "./mme-route-composition.js";
import {
  canonicalMMESerialize,
  compiledDescriptorSha256,
  selectionKeySha256,
  mmeSha256Hex,
} from "./mme-contract.js";
import { floorStageBinding } from "./mme-floor-lifecycle.js";
export const THEMATIC_PROFILE = "mme-thematic-stage-profile-v1";
// MEX-11.8 successor: a Floor Stage table lowered from Category floorStages.
// Same selectors as v1 plus one typed physicalRecipe per variant; every Stage
// is bound to exactly one Floor. v1 tables keep their exact meaning.
export const THEMATIC_PROFILE_V2 = "mme-thematic-stage-profile-v2";
const THEMATIC_PROFILES = [THEMATIC_PROFILE, THEMATIC_PROFILE_V2];
export const THEMATIC_TABLE = "mme-thematic-stage-table-v1";
export const THEMATIC_LIMITS = Object.freeze({
  stages: 16,
  variants: 16,
  perStage: 2,
  regions: 8,
  routes: 8,
  bytes: 262144,
});
const fail = (message) => {
  throw new TypeError(`MME thematic: ${message}`);
};
const plain = (v) =>
  v &&
  typeof v === "object" &&
  !Array.isArray(v) &&
  [Object.prototype, null].includes(Object.getPrototypeOf(v));
function exact(v, keys, label) {
  if (
    !plain(v) ||
    Object.keys(v).length !== keys.length ||
    keys.some((k) => !Object.hasOwn(v, k))
  )
    fail(`${label}: unknown/missing field`);
}
function id(v) {
  if (typeof v !== "string" || !/^[a-z][a-z0-9-]{0,63}$/.test(v))
    fail("invalid stage ID");
}
function list(v, max, label) {
  if (!Array.isArray(v) || v.length > max) fail(`${label} budget exceeded`);
}
function unique(rows, key, label) {
  const m = new Map();
  for (const r of rows) {
    id(r[key]);
    if (m.has(r[key])) fail(`duplicate ${label}`);
    m.set(r[key], r);
  }
  return m;
}
function ordered(rows, label) {
  const m = unique(rows, "id", label),
    visiting = new Set(),
    done = new Set(),
    orders = new Set();
  for (const r of rows) {
    if (
      !Number.isSafeInteger(r.order) ||
      r.order < 0 ||
      r.order >= 16 ||
      orders.has(r.order)
    )
      fail(`invalid ${label} order`);
    orders.add(r.order);
    if (r.afterStageId !== null && !m.has(r.afterStageId))
      fail(`unknown ${label} dependency`);
  }
  const visit = (r) => {
    if (visiting.has(r.id)) fail(`cyclic ${label}`);
    if (done.has(r.id)) return;
    visiting.add(r.id);
    if (r.afterStageId !== null) visit(m.get(r.afterStageId));
    visiting.delete(r.id);
    done.add(r.id);
  };
  rows.forEach(visit);
  for (const r of rows)
    if (r.afterStageId !== null && m.get(r.afterStageId).order >= r.order)
      fail(`${label} dependency violates order`);
  return m;
}
export function validateThematicProfile(p, base) {
  exact(
    p,
    ["schemaVersion", "profileId", "budget", "stages", "floors"],
    "profile",
  );
  if (!THEMATIC_PROFILES.includes(p.schemaVersion)) fail("unsupported profile version");
  const v2 = p.schemaVersion === THEMATIC_PROFILE_V2;
  id(p.profileId);
  exact(p.budget, ["maxVariants", "maxTableBytes"], "budget");
  if (
    !Number.isSafeInteger(p.budget.maxVariants) ||
    p.budget.maxVariants < 1 ||
    p.budget.maxVariants > 16 ||
    !Number.isSafeInteger(p.budget.maxTableBytes) ||
    p.budget.maxTableBytes < 1 ||
    p.budget.maxTableBytes > THEMATIC_LIMITS.bytes
  )
    fail("invalid table budget");
  const needsRegions = !v2 || p.stages?.some?.((s) => s?.regionStages?.length || s?.routeStages?.length);
  if (
    base.schemaVersion !== "mme-logical-world-authoring-v2" ||
    !base.depthProfile ||
    (needsRegions && !base.spatialIntent)
  )
    fail("v2 Depth/Region profiles required");
  list(p.stages, 16, "stage");
  if (!p.stages.length) fail("empty stages");
  for (const s of p.stages)
    exact(
      s,
      [
        "id",
        "order",
        "afterStageId",
        "variants",
        "regionStages",
        "routeStages",
      ],
      "stage",
    );
  const stages = ordered(p.stages, "stage"),
    regions = new Map((base.spatialIntent?.regions || []).map((r) => [r.id, r])),
    sources = new Map(base.localSourceBindings.map((b) => [b.bindingId, b]));
  let total = 0;
  for (const s of p.stages) {
    list(s.variants, 2, "variation");
    if (!s.variants.length) fail("empty bounded variation");
    unique(s.variants, "id", "variant");
    total += s.variants.length;
    for (const v of s.variants) {
      exact(
        v,
        [
          "id",
          "worldGeographyRef",
          "sourceRefs",
          "visualSceneRef",
          "atmosphereRef",
          "audioSceneRef",
          "landmarkPolicy",
          ...(v2 ? ["physicalRecipe"] : []),
        ],
        "variant",
      );
      if (v2) {
        exact(v.physicalRecipe, ["recipeId", "stageOffsetCells", "physicalPredicate", "minimumPhysicalChangeCells"], "physical recipe");
        if (
          !/^(?:w0[1-6]|t02-w0[123456]|t03-w0[123456]|t04-w0[123456]|t05-w0[123456]|t06-w0[123456]|t07-w0[123456]|t08-w0[123456]|t09-w0[123456]|t11-w0[123456]|t10-w0[123456]|t12-w0[123456]|t13-w0[123456]|t15-w0[123456]|t14-w0[123456]|t16-w0[123456]|t19-w0[123456]|t18-w0[123456]|t20-w0[123456]|t21-w0[123456]|t22-w0[123456]|t23-w0[123456]|t24-w0[123456]|t17-w0[123456])-physical-[1-9]$/.test(v.physicalRecipe.recipeId) ||
          !Number.isSafeInteger(v.physicalRecipe.stageOffsetCells) || v.physicalRecipe.stageOffsetCells < 0 || v.physicalRecipe.stageOffsetCells > 8 ||
          !/^(?:W0[1-6]|T02-W0[123456]|T03-W0[123456]|T04-W0[123456]|T05-W0[123456]|T06-W0[123456]|T07-W0[123456]|T08-W0[123456]|T09-W0[123456]|T11-W0[123456]|T10-W0[123456]|T12-W0[123456]|T13-W0[123456]|T15-W0[123456]|T14-W0[123456]|T16-W0[123456]|T19-W0[123456]|T18-W0[123456]|T20-W0[123456]|T21-W0[123456]|T22-W0[123456]|T23-W0[123456]|T24-W0[123456]|T17-W0[123456])-ADJACENT-v1$/.test(v.physicalRecipe.physicalPredicate) ||
          !Number.isSafeInteger(v.physicalRecipe.minimumPhysicalChangeCells) || v.physicalRecipe.minimumPhysicalChangeCells < 1 || v.physicalRecipe.minimumPhysicalChangeCells > 256
        )
          fail("invalid Floor physical recipe");
        if (v.physicalRecipe.recipeId.startsWith('t03-') && (!['W01','W02','W03','W04','W05','W06'].includes(base.mythContent?.world)||!v.physicalRecipe.recipeId.startsWith(`t03-${base.mythContent.world.toLowerCase()}-`))) fail('T03 physical recipe requires its own content contract');
        if(v.physicalRecipe.recipeId.startsWith('t18-')&&(!['W01','W02','W03','W04','W05','W06'].includes(base.megastructureContent?.world)||!v.physicalRecipe.recipeId.startsWith(`t18-${base.megastructureContent.world.toLowerCase()}-`)))fail('T18 recipe requires its own completed content');
        if(v.physicalRecipe.recipeId.startsWith('t14-') && (!['W01','W02','W03','W04','W05','W06'].includes(base.extremeContent?.world)||!v.physicalRecipe.recipeId.startsWith(`t14-${base.extremeContent.world.toLowerCase()}-`)))fail('T14 recipe requires its own implemented content');
        if(v.physicalRecipe.recipeId.startsWith('t24-')&&(!['W01','W02','W03','W04','W05','W06'].includes(base.reclamationContent?.world)||!v.physicalRecipe.recipeId.startsWith(`t24-${base.reclamationContent.world.toLowerCase()}-`)))fail('T24 recipe requires own content');
        if(v.physicalRecipe.recipeId.startsWith('t15-')&&(!['W01','W02','W03','W04','W05','W06'].includes(base.weatherContent?.world)||!v.physicalRecipe.recipeId.startsWith(`t15-${base.weatherContent.world.toLowerCase()}-`)))fail('T15 recipe requires its own content contract');
        if(v.physicalRecipe.recipeId.startsWith('t13-') && (!['W01','W02','W03','W04','W05','W06'].includes(base.skyContent?.world)||!v.physicalRecipe.recipeId.startsWith(`t13-${base.skyContent.world.toLowerCase()}-`)))fail('T13 recipe requires its own content contract');
        if(v.physicalRecipe.recipeId.startsWith('t12-')&&(!['W01','W02','W03','W04','W05','W06'].includes(base.undergroundContent?.world)||!v.physicalRecipe.recipeId.startsWith(`t12-${base.undergroundContent.world.toLowerCase()}-`)))fail('T12 recipe requires its own content');
        if (v.physicalRecipe.recipeId.startsWith('t10-') && (!['W01','W02','W03','W04','W05','W06'].includes(base.infrastructureContent?.world) || !v.physicalRecipe.recipeId.startsWith(`t10-${base.infrastructureContent.world.toLowerCase()}-`))) fail('T10 physical recipe requires its own implemented content contract');
        if (v.physicalRecipe.recipeId.startsWith('t08-') && (!['W01','W02','W03','W04','W05','W06'].includes(base.urbanContent?.world)||!v.physicalRecipe.recipeId.startsWith(`t08-${base.urbanContent.world.toLowerCase()}-`))) fail('T08 physical recipe requires its own content contract');
        if(v.physicalRecipe.recipeId.startsWith('t07-') && (!['W01','W02','W03','W04','W05','W06'].includes(base.historyContent?.world)||!v.physicalRecipe.recipeId.startsWith(`t07-${base.historyContent.world.toLowerCase()}-`)))fail('T07 recipe requires its own content contract');
        if (v.physicalRecipe.recipeId.startsWith('t05-') && (!['W01','W02','W03','W04','W05','W06'].includes(base.japaneseContent?.world)||!v.physicalRecipe.recipeId.startsWith(`t05-${base.japaneseContent.world.toLowerCase()}-`))) fail('T05 physical recipe requires its own content contract');
        if(v.physicalRecipe.recipeId.startsWith('t19-')&&(!['W01','W02','W03','W04','W05','W06'].includes(base.digitalContent?.world)||!v.physicalRecipe.recipeId.startsWith(`t19-${base.digitalContent.world.toLowerCase()}-`)))fail('T19 physical recipe requires own content');
        if(v.physicalRecipe.recipeId.startsWith('t20-')&&(!['W01','W02','W03','W04','W05','W06'].includes(base.dreamContent?.world)||!v.physicalRecipe.recipeId.startsWith(`t20-${base.dreamContent.world.toLowerCase()}-`)))fail('T20 physical recipe requires own content');
        if(v.physicalRecipe.recipeId.startsWith('t21-')&&(!['W01','W02','W03','W04','W05','W06'].includes(base.artMediumContent?.world)||!v.physicalRecipe.recipeId.startsWith(`t21-${base.artMediumContent.world.toLowerCase()}-`)))fail('T21 recipe requires its own implemented World');
        if(v.physicalRecipe.recipeId.startsWith('t22-')&&(!['W01','W02','W03','W04','W05','W06'].includes(base.microscopicContent?.world)||!v.physicalRecipe.recipeId.startsWith(`t22-${base.microscopicContent.world.toLowerCase()}-`)))fail('T22 physical recipe requires its own implemented World');
        if(v.physicalRecipe.recipeId.startsWith('t23-')&&(!['W01','W02','W03','W04','W05','W06'].includes(base.abstractContent?.world)||!v.physicalRecipe.recipeId.startsWith(`t23-${base.abstractContent.world.toLowerCase()}-`)))fail('T23 physical recipe requires own content');
        if(v.physicalRecipe.recipeId.startsWith('t17-')&&(!['W01','W02','W03','W04','W05','W06'].includes(base.planetContent?.world)||!v.physicalRecipe.recipeId.startsWith(`t17-${base.planetContent.world.toLowerCase()}-`)))fail('T17 physical recipe requires own content');
        if(v.physicalRecipe.recipeId.startsWith('t16-')&&(!['W01','W02','W03','W04','W05','W06'].includes(base.decayContent?.world)||!v.physicalRecipe.recipeId.startsWith(`t16-${base.decayContent.world.toLowerCase()}-`)))fail('T16 physical recipe requires own content');
        if (v.physicalRecipe.recipeId.startsWith('t09-') && (!['W01','W02','W03','W04','W05','W06'].includes(base.facilityContent?.world)||!v.physicalRecipe.recipeId.startsWith(`t09-${base.facilityContent.world.toLowerCase()}-`))) fail('T09 physical recipe requires its own content contract');
        if (v.physicalRecipe.recipeId.startsWith('t02-') && (!['W01','W02','W03','W04','W05','W06'].includes(base.worldTreeContent?.world)||!v.physicalRecipe.recipeId.startsWith(`t02-${base.worldTreeContent.world.toLowerCase()}-`))) fail('T02 physical recipe requires its own content contract');
        if(v.physicalRecipe.recipeId.startsWith('t11-') && (!['W01','W02','W03','W04','W05','W06'].includes(base.oceanContent?.world) || !v.physicalRecipe.recipeId.startsWith(`t11-${base.oceanContent.world.toLowerCase()}-`))) fail('T11 recipe requires its own implemented ocean content');
        if(v.physicalRecipe.recipeId.startsWith('t06-') && (!['W01','W02','W03','W04','W05','W06'].includes(base.regionalContent?.world)||!v.physicalRecipe.recipeId.startsWith(`t06-${base.regionalContent.world.toLowerCase()}-`))) fail('T06 physical recipe requires its own content contract');
        if (v.physicalRecipe.recipeId.startsWith('t04-') && (!['W01','W02','W03','W04','W05','W06'].includes(base.fairyTaleContent?.world) || !v.physicalRecipe.recipeId.startsWith(`t04-${base.fairyTaleContent.world.toLowerCase()}-`) || base.logicalWorldId && base.logicalWorldId !== `mme-04-${base.fairyTaleContent.world.slice(1)}`)) fail('T04 physical recipe requires its own content contract');
        if (v.landmarkPolicy !== null || s.variants.length !== 1) fail("Floor Stage variant cannot override landmarks or branch");
      }
      if (v.atmosphereRef !== null)
        fail(
          "standalone Atmosphere selector has no Runtime consumer; select a Visual Scene with atmosphere settings",
        );
      list(v.sourceRefs, 16, "source");
      unique(v.sourceRefs, "bindingId", "source binding");
      for (const b of v.sourceRefs) {
        exact(b, ["bindingId", "sourceRef"], "source");
        if (
          !sources.has(b.bindingId) ||
          sources.get(b.bindingId).sourceType !== "generator"
        )
          fail("source override requires existing Generator binding");
      }
    }
    list(s.regionStages, 8, "Region stage");
    for (const r of s.regionStages) {
      exact(
        r,
        [
          "id",
          "order",
          "afterStageId",
          "regionId",
          "authorityRef",
          "sourceBindingId",
          "cells",
        ],
        "Region stage",
      );
      if (
        typeof r.authorityRef !== "string" ||
        !/^[a-z0-9][a-z0-9-]*:[a-z0-9][a-z0-9-]*$/.test(r.authorityRef) ||
        !regions.has(r.regionId) ||
        regions.get(r.regionId).authority.kind !== "biome-v1" ||
        r.order !== regions.get(r.regionId).order ||
        !sources.has(r.sourceBindingId) ||
        !Number.isSafeInteger(r.cells) ||
        r.cells < 1 ||
        r.cells > 256
      )
        fail("invalid Region/source/budget");
    }
    const local = ordered(s.regionStages, "Region stage");
    if (
      new Set(s.regionStages.map((r) => r.regionId)).size !==
      s.regionStages.length
    )
      fail("duplicate Region assignment");
    for (const r of s.regionStages) {
      if (r.afterStageId !== null) {
        const before = local.get(r.afterStageId);
        if (regions.get(before.regionId).order >= regions.get(r.regionId).order)
          fail("Region authority order mismatch");
      }
    }
    list(s.routeStages, 8, "Route stage");
    unique(s.routeStages, "id", "Route stage");
    if (
      new Set(s.routeStages.map((r) => r.regionStageId)).size !==
      s.routeStages.length
    )
      fail("duplicate Route Region target");
    for (const r of s.routeStages) {
      exact(
        r,
        ["id", "routeMilestoneId", "regionStageId", "anchorId", "maxDistance"],
        "Route stage",
      );
      const target = local.get(r.regionStageId),
        a = base.spatialIntent.anchors.find((a) => a.id === r.anchorId);
      if (
        !target ||
        !a ||
        a.kind !== "protected-route-v1" ||
        !Number.isSafeInteger(r.maxDistance) ||
        r.maxDistance < 0 ||
        r.maxDistance > 256
      )
        fail("unresolved Route/Region authority");
    }
  }
  if (total > p.budget.maxVariants) fail("total variation budget exceeded");
  list(p.floors, 16, "floor");
  const depth = base.depthProfile.floorProgression;
  if (p.floors.length !== depth.length) fail("incomplete floor coverage");
  let last = -1;
  const milestones = new Set(),
    used = new Set();
  for (const [i, f] of p.floors.entries()) {
    exact(f, ["floorIndex", "routeMilestoneId", "stageId"], "floor");
    const s = stages.get(f.stageId);
    if (!s) fail("unknown Stage ID");
    if (
      f.floorIndex !== i + 1 ||
      f.routeMilestoneId !== depth[i].routeMilestoneId ||
      milestones.has(f.routeMilestoneId)
    )
      fail("invalid floor/milestone order or duplicate");
    if (s.order < last) fail("floor stage order violation");
    last = s.order;
    milestones.add(f.routeMilestoneId);
    used.add(s.id);
    for (const r of s.routeStages)
      if (r.routeMilestoneId !== f.routeMilestoneId)
        fail("Route stage milestone mismatch");
  }
  if (used.size !== stages.size) fail("unreachable Stage declaration");
  if (v2 && new Set(p.floors.map((f) => f.stageId)).size !== p.floors.length) fail("Floor Stage must bind exactly one Floor");
  return p;
}
export function normalizeThematicProfile(p, base) {
  validateThematicProfile(p, base);
  const n = structuredClone(p);
  n.stages.sort((a, b) => a.order - b.order);
  for (const s of n.stages) {
    s.variants.sort((a, b) => a.id.localeCompare(b.id));
    s.variants.forEach((v) =>
      v.sourceRefs.sort((a, b) => a.bindingId.localeCompare(b.bindingId)),
    );
    s.regionStages.sort((a, b) => a.order - b.order);
    s.routeStages.sort((a, b) => a.id.localeCompare(b.id));
  }
  return n;
}
export function thematicEffectiveProfile(base, stage, variant, profile = null) {
  const p = structuredClone(base);
  delete p.thematicStageProfile;
  if (variant.physicalRecipe) {
    if (!profile) fail("Floor Stage variant requires its profile");
    p.floorStage = floorStageBinding(profile, stage, variant);
  }
  p.provenance = {
    definitionHash: null,
    compiledResourceRefs: [],
    algorithmRefs: [],
    // MEX-11.8: a genuinely built PSC stamp keeps its build receipt per leaf.
    ...(base.provenance?.pscBuildReceipts ? { pscBuildReceipts: structuredClone(base.provenance.pscBuildReceipts) } : {}),
  };
  p.worldGeographyRef = variant.worldGeographyRef;
  p.visualSceneRef = variant.visualSceneRef;
  p.atmosphereRef = variant.atmosphereRef;
  p.audioSceneRef = variant.audioSceneRef;
  if (variant.landmarkPolicy !== null)
    p.landmarkPolicy = structuredClone(variant.landmarkPolicy);
  for (const b of variant.sourceRefs)
    p.localSourceBindings.find((x) => x.bindingId === b.bindingId).sourceRef =
      b.sourceRef;
  for (const r of stage.regionStages) {
    const target = p.spatialIntent.regions.find((x) => x.id === r.regionId);
    target.authority.ref = r.authorityRef;
    target.consumer.bindingId = r.sourceBindingId;
    target.budget.cells = r.cells;
  }
  for (const route of stage.routeStages) {
    const regionStage = stage.regionStages.find(
      (r) => r.id === route.regionStageId,
    );
    const target = p.spatialIntent.regions.find(
      (r) => r.id === regionStage.regionId,
    );
    target.selector.anchorId = route.anchorId;
    target.selector.maxDistance = route.maxDistance;
  }
  return p;
}
export const thematicHash = (v) => mmeSha256Hex(canonicalMMESerialize(v));
// Comparison only: preserve the existing descriptor/save serialization. Both
// Landmark consumers execute in ID order; semanticOwners is a membership set.
const normalizedPolicy = (policy) =>
  policy == null ? null : normalizeLandmarksV2(policy);
function normalizedBindings(bindings) {
  const { thematicStageProfile, ...leafBindings } = bindings;
  const b = structuredClone(leafBindings);
  b.landmarkPolicy = normalizedPolicy(b.landmarkPolicy);
  b.localSources.sort((a, b) => a.bindingId.localeCompare(b.bindingId));
  b.pipelines.sort((a, b) => a.pipelineRef.localeCompare(b.pipelineRef));
  if (b.spatialIntent !== undefined) b.spatialIntent = normalizeSpatialIntent(b.spatialIntent, b.localSources);
  if (Object.hasOwn(b, "routeComposition"))
    b.routeComposition = normalizeRouteComposition(b.routeComposition, b);
  return b;
}
export function validateThematicTable(t, parent = null) {
  exact(t, ["schemaVersion", "profile", "variants"], "table");
  if (
    t.schemaVersion !== THEMATIC_TABLE ||
    !THEMATIC_PROFILES.includes(t.profile?.schemaVersion)
  )
    fail("invalid compiled table version");
  if (parent)
    validateThematicProfile(t.profile, {
      ...parent.bindings,
      logicalWorldId: parent.logicalWorldId,
      schemaVersion: "mme-logical-world-authoring-v2",
      localSourceBindings: parent.bindings.localSources,
    });
  list(t.variants, 16, "compiled variation");
  if (!t.variants.length || t.variants.length > t.profile.budget.maxVariants)
    fail("invalid compiled variation count");
  const serializedTableBytes = new TextEncoder().encode(canonicalMMESerialize(t)).length;
  if (serializedTableBytes > t.profile.budget.maxTableBytes)
    fail(`serialized table budget exceeded: ${parent?.logicalWorldId ?? "unknown World"} ${serializedTableBytes}/${t.profile.budget.maxTableBytes} bytes`);
  const expected = t.profile.stages.flatMap((s) =>
      s.variants.map((v) => `${s.id}:${v.id}`),
    ),
    actual = [];
  for (const row of t.variants) {
    exact(row, ["stageId", "variantId", "artifact"], "compiled variant");
    const a = row.artifact,
      d = a?.descriptor;
    exact(
      a,
      ["descriptor", "serializedDescriptor", "provenance"],
      "leaf artifact",
    );
    if (
      d?.bindings?.thematicStageProfile ||
      d?.schemaVersion !== "mme-compiled-world-v2" ||
      a.serializedDescriptor !== canonicalMMESerialize(d) ||
      a.provenance?.compiledDescriptorSha256 !== compiledDescriptorSha256(d)
    )
      fail("invalid/non-leaf compiled variant");
    const stage = t.profile.stages.find((s) => s.id === row.stageId),
      variant = stage?.variants.find((v) => v.id === row.variantId);
    if (
      !variant ||
      d.worldGeographyRef !== variant.worldGeographyRef ||
      d.bindings.visualSceneRef !== variant.visualSceneRef ||
      d.bindings.audioSceneRef !== variant.audioSceneRef ||
      d.bindings.atmosphereProfileId !== variant.atmosphereRef
    )
      fail("compiled variant selection mismatch");
    // Leaf hashes prove internal consistency, not fidelity to the author. Bind
    // every candidate to the declared override or the parent's actual policy.
    const policy = variant.landmarkPolicy ?? parent?.bindings.landmarkPolicy;
    if (
      (variant.landmarkPolicy !== null || parent) &&
      thematicHash(normalizedPolicy(d.bindings.landmarkPolicy)) !==
        thematicHash(normalizedPolicy(policy))
    )
      fail("compiled landmark policy mismatch");
    if (
      parent &&
      (d.logicalWorldId !== parent.logicalWorldId ||
        d.packageId !== parent.packageId ||
        thematicHash(d.bindings.depthProfile) !==
          thematicHash(parent.bindings.depthProfile) ||
        thematicHash(d.bindings.explorationProfile) !==
          thematicHash(parent.bindings.explorationProfile))
    )
      fail("compiled leaf World/progression mismatch");
    if (parent) {
      const { thematicStageProfile, ...inheritedBindings } = parent.bindings;
      const effective = thematicEffectiveProfile(
        {
          ...inheritedBindings,
          localSourceBindings: parent.bindings.localSources,
        },
        stage,
        variant,
        t.profile,
      );
      const expectedBindings = {
        ...inheritedBindings,
        ...(effective.floorStage ? { floorStage: effective.floorStage } : {}),
        localSources: effective.localSourceBindings,
        ...(effective.spatialIntent !== undefined ? { spatialIntent: effective.spatialIntent } : {}),
        landmarkPolicy: effective.landmarkPolicy,
        visualSceneRef: variant.visualSceneRef,
        atmosphereProfileId: variant.atmosphereRef,
        audioSceneRef: variant.audioSceneRef,
      };
      if (
        thematicHash(normalizedBindings(d.bindings)) !==
          thematicHash(normalizedBindings(expectedBindings)) ||
        d.experienceProfile !== parent.experienceProfile ||
        thematicHash(d.generation) !==
          thematicHash({
            ...parent.generation,
            catalogResourceId: variant.worldGeographyRef,
          })
      )
        fail("compiled inherited bindings mismatch");
    }
    for (const b of variant.sourceRefs)
      if (
        d.bindings.localSources.find((x) => x.bindingId === b.bindingId)
          ?.sourceRef !== b.sourceRef
      )
        fail("compiled source selection mismatch");
    for (const r of stage.regionStages) {
      const region = d.bindings.spatialIntent.regions.find(
        (x) => x.id === r.regionId,
      );
      if (
        !region ||
        region.authority.ref !== r.authorityRef ||
        region.consumer.bindingId !== r.sourceBindingId ||
        region.budget.cells !== r.cells
      )
        fail("compiled Region selection mismatch");
    }
    for (const route of stage.routeStages) {
      const target = stage.regionStages.find(
        (r) => r.id === route.regionStageId,
      );
      const region = d.bindings.spatialIntent.regions.find(
        (r) => r.id === target.regionId,
      );
      if (
        region.selector.anchorId !== route.anchorId ||
        region.selector.maxDistance !== route.maxDistance
      )
        fail("compiled Route selector mismatch");
    }
    actual.push(`${row.stageId}:${row.variantId}`);
  }
  if (
    canonicalMMESerialize([...expected].sort()) !==
    canonicalMMESerialize([...actual].sort())
  )
    fail("compiled Stage selection table mismatch");
  return t;
}
export function selectThematicStage(artifact, floorIndex, seed) {
  const t = artifact.descriptor.bindings.thematicStageProfile;
  if (!t) return null;
  validateThematicTable(t, artifact.descriptor);
  if (
    !Number.isSafeInteger(floorIndex) ||
    floorIndex < 1 ||
    floorIndex > t.profile.floors.length
  )
    fail("floor outside Stage table");
  const f = t.profile.floors[floorIndex - 1],
    s = t.profile.stages.find((s) => s.id === f.stageId);
  if (!s) fail("unknown Stage ID");
  const index =
      (combineSeed(seed, "mme-thematic-variation-v1", floorIndex) >>> 0) %
      s.variants.length,
    v = s.variants[index],
    row = t.variants.find((r) => r.stageId === s.id && r.variantId === v.id);
  if (!row) fail("unknown Stage variant");
  return {
    artifact: row.artifact,
    identity: {
      schemaVersion: "mme-thematic-stage-identity-v1",
      profileId: t.profile.profileId,
      tableSha256: thematicHash(t),
      rootDescriptorSha256: compiledDescriptorSha256(artifact.descriptor),
      floorIndex,
      routeMilestoneId: f.routeMilestoneId,
      stageId: s.id,
      variantId: v.id,
      selectedDescriptorSha256:
        row.artifact.provenance.compiledDescriptorSha256,
      regionStages: structuredClone(s.regionStages),
      routeStages: structuredClone(s.routeStages),
    },
  };
}
export function thematicSelectionPlan(artifact, { seed, bounds }) {
  const d = artifact.descriptor,
    p = {
      schemaVersion: "mme-local-source-selection-v1",
      logicalWorldId: d.logicalWorldId,
      authoringDefinitionHash: d.identity.authoringDefinitionHash,
      seed,
      bounds,
      worldGeographyRef: d.worldGeographyRef,
      worldGeographyDefinitionHash: d.provenance.worldGeographyDefinitionHash,
      candidates: d.bindings.localSources
        .map((b) => ({
          bindingId: b.bindingId,
          sourceType: b.sourceType,
          sourceRef: b.sourceRef,
        }))
        .sort((a, b) => a.bindingId.localeCompare(b.bindingId)),
      sourceResourceHashes: artifact.provenance.resources
        .map((r) => ({
          resourceType: r.resourceType,
          resourceId: r.resourceId,
          packVersion: r.packVersion,
          definitionHash: r.definitionHash,
          canonicalSha256: r.canonicalSha256,
        }))
        .sort((a, b) =>
          `${a.resourceType}:${a.resourceId}`.localeCompare(
            `${b.resourceType}:${b.resourceId}`,
          ),
        ),
    };
  return { ...p, selectionKey: selectionKeySha256(p) };
}
