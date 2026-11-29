// MEX-04: optional MME adapter contract. No Host geography semantics or RNG changes.
import { BINDING_LIMITS } from "../core-visuals/bindings.js";
import { combineSeed } from "../mods3/hash.js";
import {
  canonicalMMESerialize,
  mmeSha256Hex,
  MME_EXECUTION_LIMITS,
} from "./mme-contract.js";

export const MME_SPATIAL_VERSION = "mme-spatial-intent-v2";
export const MME_SPATIAL_LIMITS = Object.freeze({
  regions: 8,
  anchors: 8,
  mapCells: 4096,
  cells: MME_EXECUTION_LIMITS.maxTotalPatchCells,
});
const idPattern = /^[a-z][a-z0-9-]{0,63}$/;
const qualified = /^[a-z0-9][a-z0-9-]*:[a-z0-9][a-z0-9-]*$/;
const fail = (message, code = null) => {
  const error = new TypeError(`MME spatial: ${message}`);
  if (code) error.code = code;
  throw error;
};
export const spatialHash = (value) =>
  mmeSha256Hex(canonicalMMESerialize(value));
const plain = (x) =>
  x &&
  typeof x === "object" &&
  !Array.isArray(x) &&
  [Object.prototype, null].includes(Object.getPrototypeOf(x));
function exact(x, keys, label) {
  if (
    !plain(x) ||
    Object.keys(x).length !== keys.length ||
    keys.some((k) => !Object.hasOwn(x, k))
  )
    fail(`${label}: unknown/missing field`, "E_UNKNOWN_FIELD");
}
function integer(x, min, max, label) {
  if (!Number.isSafeInteger(x) || x < min || x > max) fail(`invalid ${label}`);
}
function id(x, label) {
  if (typeof x !== "string" || !idPattern.test(x)) fail(`invalid ${label}`);
}
function list(x, limit, label) {
  if (!Array.isArray(x) || x.length > limit) fail(`invalid ${label}`);
}
const compareId = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const coordinateOrder = (a, b) => a.y - b.y || a.x - b.x;
const key = (p) => `${p.x},${p.y}`;
export const spatialCellIndex = (b, p) =>
  p.x < b.x || p.y < b.y || p.x >= b.x + b.width || p.y >= b.y + b.height
    ? -1
    : (p.y - b.y) * b.width + p.x - b.x;
const coord = (b, i) => ({
  x: b.x + (i % b.width),
  y: b.y + Math.floor(i / b.width),
});
const edge = (b, p) =>
  p.x === b.x ||
  p.y === b.y ||
  p.x === b.x + b.width - 1 ||
  p.y === b.y + b.height - 1;
const distance = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const equal = (a, b) => canonicalMMESerialize(a) === canonicalMMESerialize(b);

export function validateSpatialIntent(value, localSources) {
  exact(value, ["schemaVersion", "anchors", "regions", "budget"], "contract");
  if (value.schemaVersion !== MME_SPATIAL_VERSION)
    fail("unsupported contract version", "E_SCHEMA_VERSION");
  exact(value.budget, ["maxRegions", "maxCells"], "budget");
  integer(value.budget.maxRegions, 1, 8, "region budget");
  integer(value.budget.maxCells, 1, 2048, "cell budget");
  list(value.anchors, 8, "anchors");
  list(value.regions, value.budget.maxRegions, "regions");
  if (!value.regions.length)
    fail("metadata-only contract has no runtime consumer");
  const sources = new Map(localSources.map((x) => [x.bindingId, x]));
  const anchors = new Map(),
    regions = new Map(),
    orders = new Set();
  let total = 0;
  for (const a of value.anchors) {
    exact(a, ["id", "kind", "regionId"], "anchor");
    id(a.id, "anchor ID");
    if (anchors.has(a.id)) fail("duplicate Anchor ID");
    anchors.set(a.id, a);
    if (a.kind === "protected-route-v1") {
      if (a.regionId !== null) fail("route anchor region must be null");
    } else if (a.kind === "region-v1") id(a.regionId, "anchor Region ID");
    else fail(`unsupported anchor authority: ${a.kind}`);
  }
  for (const r of value.regions) {
    exact(
      r,
      [
        "id",
        "authority",
        "selector",
        "tags",
        "relations",
        "exclude",
        "order",
        "budget",
        "ownership",
        "consumer",
      ],
      "region",
    );
    id(r.id, "Region ID");
    if (regions.has(r.id)) fail("duplicate Region ID");
    regions.set(r.id, r);
    integer(r.order, 0, 7, "order");
    if (orders.has(r.order)) fail("duplicate order");
    orders.add(r.order);
    exact(r.authority, ["kind", "ref"], "authority");
    if (r.authority.kind === "biome-v1") {
      if (!qualified.test(r.authority.ref)) fail("invalid Biome reference");
    } else if (r.authority.kind === "local-structure-room-floor-v1") {
      if (!sources.has(r.authority.ref))
        fail("unknown local authority binding", "E_UNBOUND");
    } else fail(`unsupported authority: ${r.authority.kind}`);
    exact(r.selector, ["kind", "anchorId", "maxDistance"], "selector");
    if (!["absolute-xy", "stable-seeded"].includes(r.selector.kind))
      fail(`unknown selector: ${r.selector.kind}`);
    if (r.selector.anchorId !== null) {
      if (!anchors.has(r.selector.anchorId)) fail("unknown Anchor reference", "E_UNBOUND");
      integer(r.selector.maxDistance, 0, 256, "anchor distance");
    } else if (r.selector.maxDistance !== null)
      fail("anchor distance without Anchor reference");
    list(r.tags, 8, "tags");
    r.tags.forEach((t) => id(t, "tag"));
    if (new Set(r.tags).size !== r.tags.length) fail("duplicate tag");
    list(r.relations, 8, "relations");
    list(r.exclude, 8, "exclusion");
    for (const relation of r.relations) {
      exact(relation, ["kind", "regionId"], "relation");
      if (relation.kind !== "adjacent") fail("unsupported relation");
      id(relation.regionId, "relation Region ID");
    }
    for (const ref of r.exclude) id(ref, "exclusion Region ID");
    if (new Set(r.exclude).size !== r.exclude.length)
      fail("duplicate exclusion");
    exact(r.budget, ["cells"], "region budget");
    integer(
      r.budget.cells,
      1,
      MME_EXECUTION_LIMITS.maxPatchCells,
      "region budget",
    );
    total += r.budget.cells;
    if (r.ownership !== "exclusive-decoration") fail("unsupported ownership");
    exact(r.consumer, ["kind", "bindingId"], "consumer");
    if (r.consumer.kind !== "local-source-decoration-v2")
      fail("missing/unsupported Runtime consumer");
    const source = sources.get(r.consumer.bindingId);
    if (!source || source.sourceType !== "generator" || !source.scope?.bounds)
      fail("consumer requires existing bounded generator source", "E_UNBOUND");
    if (r.authority.kind === "local-structure-room-floor-v1" && source.patchPolicy.editMask)
      fail("sparse editMask cannot claim the legacy whole-room floor authority");
    if (
      r.authority.kind === "local-structure-room-floor-v1" &&
      r.authority.ref !== source.bindingId
    )
      fail("conflicting source ownership");
    if (r.budget.cells > source.scope.bounds.width * source.scope.bounds.height)
      fail("budget exceeds local patch");
  }
  if (total > value.budget.maxCells) fail("total cell budget exceeded");
  const deps = (r) => [
    ...r.relations.map((x) => x.regionId),
    ...r.exclude,
    ...(r.selector.anchorId &&
    anchors.get(r.selector.anchorId).kind === "region-v1"
      ? [anchors.get(r.selector.anchorId).regionId]
      : []),
  ];
  for (const a of anchors.values())
    if (a.kind === "region-v1" && !regions.has(a.regionId))
      fail("unknown Anchor Region reference", "E_UNBOUND");
  const visiting = new Set(),
    done = new Set();
  const visit = (r) => {
    if (visiting.has(r.id)) fail("cyclic Region relations");
    if (done.has(r.id)) return;
    visiting.add(r.id);
    for (const ref of deps(r)) {
      const dep = regions.get(ref);
      if (!dep) fail("unknown Region reference", "E_UNBOUND");
      visit(dep);
    }
    visiting.delete(r.id);
    done.add(r.id);
  };
  for (const r of regions.values()) visit(r);
  for (const r of regions.values())
    for (const ref of deps(r))
      if (regions.get(ref).order >= r.order)
        fail("dependency violates explicit order");
  return value;
}

export function normalizeSpatialIntent(value, sources) {
  validateSpatialIntent(value, sources);
  const result = structuredClone(value);
  result.anchors.sort((a, b) => compareId(a.id, b.id));
  result.regions.sort((a, b) => a.order - b.order || compareId(a.id, b.id));
  for (const r of result.regions) {
    r.tags.sort(compareId);
    r.exclude.sort(compareId);
    r.relations.sort((a, b) =>
      compareId(`${a.kind}:${a.regionId}`, `${b.kind}:${b.regionId}`),
    );
  }
  return result;
}

export function validateSpatialSourceContracts(contract, sources, runtime) {
  validateSpatialIntent(contract, sources);
  for (const r of contract.regions) {
    const source = sources.find((x) => x.bindingId === r.consumer.bindingId),
      d = runtime.resource("generator", source.sourceRef);
    if (!d || d.composition || typeof d.params?.decoration !== "string")
      fail("consumer source has no canonical Decoration binding");
    if (
      r.authority.kind === "biome-v1" &&
      !runtime.resource("biome", r.authority.ref)
    )
      fail("unknown formal Biome authority");
    if (
      r.authority.kind === "local-structure-room-floor-v1" &&
      (d.kind !== "structure-family" ||
        d.params?.topology !== "rooms" ||
        d.params.ruined ||
        source.patchPolicy.collisionAuthority !== "local-source")
    )
      fail(
        "unsupported facility interior authority; structure-family rooms required",
      );
  }
}

export function spatialFragmentSnapshot(f, decorations = true) {
  return {
    bounds: f.bounds,
    ...Object.fromEntries(
      [
        "floorMask",
        "wallMask",
        "objectCollisionMask",
        "biomeMap",
        "floorMaterialMap",
        "wallMaterialMap",
        "objectMap",
        "protectedRouteMask",
        ...(decorations ? ["decorationMap"] : []),
      ].map((k) => [k, Array.from(f[k])]),
    ),
    floorBindings: Array.from(f.floorBindings, (x) => x ?? null),
    wallBindings: Array.from(f.wallBindings, (x) => x ?? null),
    objectBindings: Array.from(f.objectBindings, (x) => x ?? null),
    ...(decorations
      ? {
          decorationBindings: Array.from(
            f.decorationBindings,
            (x) => x ?? null,
          ),
        }
      : {}),
  };
}
export function spatialSourceSeed(profile, binding, sourceProof, bounds) {
  const sourceHash =
    sourceProof?.definitionHash || sourceProof?.canonicalSha256;
  if (!/^[a-f0-9]{64}$/.test(sourceHash || ""))
    fail("missing local source hash");
  const basis =
    profile.descriptor.provenance.localSourceDefinitionHash ||
    profile.descriptor.identity.authoringDefinitionHash;
  return combineSeed(
    profile.selectionPlan.seed,
    "mme-local-source-v1",
    basis,
    sourceHash,
    binding.bindingId,
    canonicalMMESerialize(bounds),
  );
}
function biomeTable(view) {
  const categories = view?.biomeAssignment?.value?.categories;
  if (!Array.isArray(categories)) fail("formal Biome authority unavailable");
  const table = new Map();
  for (const [position, r] of categories.entries()) {
    const i = r.index ?? position;
    if (
      !Number.isSafeInteger(i) ||
      table.has(i) ||
      typeof (r.biome ?? r.id) !== "string"
    )
      fail("invalid formal Biome categories");
    table.set(i, r.biome ?? r.id);
  }
  return table;
}
const material = (f, i) => f.floorBindings[f.floorMaterialMap[i]] ?? null;
export function resolveSpatialRegions(contract, context) {
  const {
    fragment: f,
    view,
    patches,
    sourceDefinitions,
    semanticOwnershipMask,
    ownerByCell,
    selectionPlan,
    descriptor,
    canonicalBounds,
    reservedLandmarkCells = new Set(),
  } = context;
  validateSpatialIntent(contract, descriptor.bindings.localSources);
  const b = f.bounds,
    area = b.width * b.height;
  if (area > 4096) fail("map exceeds finite spatial budget");
  const patchById = new Map(patches.map((p) => [p.binding.bindingId, p]));
  const table = biomeTable(view),
    anchors = new Map(contract.anchors.map((a) => [a.id, a]));
  const routeCells = Array.from(f.protectedRouteMask, (v, i) =>
    v ? coord(b, i) : null,
  )
    .filter(Boolean)
    .sort(coordinateOrder);
  const resolved = new Map(),
    owned = new Set(),
    rows = [];
  for (const r of [...contract.regions].sort(
    (a, b) => a.order - b.order || compareId(a.id, b.id),
  )) {
    const patch = patchById.get(r.consumer.bindingId);
    if (!patch) fail("Runtime consumer source absent", "E_UNBOUND");
    const source = patch.fragment,
      sb = source.bounds,
      d = sourceDefinitions.get(r.consumer.bindingId);
    if (
      !d?.params?.decoration ||
      source.decorationBindings?.[1]?.asset !== d.params.decoration
    )
      fail("unresolved source Decoration binding");
    if (
      r.authority.kind === "local-structure-room-floor-v1" &&
      (d.kind !== "structure-family" ||
        d.params.topology !== "rooms" ||
        d.params.ruined ||
        source.floorBindings?.[1]?.material !== d.params.floor ||
        patch.spec.collisionAuthority !== "local-source")
    )
      fail("unavailable facility room-floor authority");
    if (!equal(patch.binding.scope.bounds, sb))
      fail("source bounds identity mismatch");
    for (const p of [coord(sb, 0), coord(sb, sb.width * sb.height - 1)])
      if (spatialCellIndex(b, p) < 0) fail("out-of-bounds Region source");
    let anchor = null;
    if (r.selector.anchorId) {
      const a = anchors.get(r.selector.anchorId);
      anchor =
        a.kind === "protected-route-v1"
          ? routeCells[0]
          : resolved.get(a.regionId)?.cells[0];
      if (!anchor) fail("unresolved required Anchor candidates");
    }
    const candidates = [],
      rejected = [];
    for (let j = 0; j < sb.width * sb.height; j++) {
      const p = coord(sb, j),
        i = spatialCellIndex(b, p);
      let reason = null;
      if (reservedLandmarkCells.has(i)) reason = "landmark-spawn-or-approach";
      else if (edge(sb, p) || edge(b, p) || edge(canonicalBounds, p))
        reason = "patch-or-world-seam";
      else if (f.protectedRouteMask[i] || source.protectedRouteMask[j])
        reason = "protected-route";
      else if (semanticOwnershipMask[i]) reason = "K1-K2-semantic-owner";
      else if (ownerByCell[i] && ownerByCell[i] !== r.consumer.bindingId)
        reason = "conflicting-local-owner";
      else if (
        !f.floorMask[i] ||
        f.wallMask[i] ||
        f.objectCollisionMask[i] ||
        f.objectMap[i]
      )
        reason = "ineligible-final-surface";
      else if (f.decorationMap[i]) reason = "existing-decoration";
      else if (
        r.authority.kind === "biome-v1" &&
        table.get(f.biomeMap[i]) !== r.authority.ref
      )
        reason = "outside-Biome";
      else if (
        r.authority.kind === "local-structure-room-floor-v1" &&
        (!source.floorMask[j] ||
          source.wallMask[j] ||
          source.floorMaterialMap[j] !== 1 ||
          ownerByCell[i] !== r.consumer.bindingId ||
          !equal(material(source, j), material(f, i)))
      )
        reason = "outside-retained-room-floor";
      else if (anchor && distance(p, anchor) > r.selector.maxDistance)
        reason = "outside-anchor-distance";
      else if (
        r.exclude.some((ref) =>
          resolved.get(ref).cells.some((q) => key(p) === key(q)),
        )
      )
        reason = "explicit-exclusion";
      else if (
        r.relations.some(
          (rel) =>
            !resolved.get(rel.regionId).cells.some((q) => distance(p, q) === 1),
        )
      )
        reason = "relation-unsatisfied";
      if (reason) rejected.push({ ...p, reason });
      else candidates.push(p);
    }
    candidates.sort((a, b) =>
      r.selector.kind === "stable-seeded"
        ? (combineSeed(selectionPlan.seed, "mme-spatial-v2", a.x, a.y) >>> 0) -
            (combineSeed(selectionPlan.seed, "mme-spatial-v2", b.x, b.y) >>>
              0) || coordinateOrder(a, b)
        : coordinateOrder(a, b),
    );
    if (candidates.length < r.budget.cells)
      fail(
        `empty/insufficient required Region ${r.id}: ${candidates.length} < ${r.budget.cells}; no nearest fallback`,
      );
    const cells = candidates.slice(0, r.budget.cells);
    for (const p of cells) {
      if (owned.has(key(p))) fail(`exclusive Region overlap at ${key(p)}`);
      owned.add(key(p));
    }
    const row = {
      id: r.id,
      order: r.order,
      tags: [...r.tags].sort(compareId),
      authority: { ...r.authority, version: r.authority.kind },
      selector: { ...r.selector, anchor },
      budget: r.budget,
      ownership: r.ownership,
      exclude: [...r.exclude],
      relations: r.relations,
      candidateCells: candidates,
      rejected,
      cells,
      consumer: {
        ...r.consumer,
        binding: structuredClone(source.decorationBindings[1]),
      },
      sourceRef: patch.binding.sourceRef,
      sourceSeed: patch.sourceSeed,
      sourceSha256: spatialHash(spatialFragmentSnapshot(source)),
    };
    rows.push(row);
    resolved.set(r.id, row);
  }
  return {
    schemaVersion: "mme-spatial-integration-v2",
    identity: {
      seed: selectionPlan.seed,
      bounds: b,
      selectionKey: selectionPlan.selectionKey,
      compiledSha256: spatialHash(descriptor),
      worldGeographyDefinitionHash:
        descriptor.provenance.worldGeographyDefinitionHash,
    },
    contractSha256: spatialHash(
      normalizeSpatialIntent(contract, descriptor.bindings.localSources),
    ),
    regions: rows,
    nonDecorationSha256: spatialHash(spatialFragmentSnapshot(f, false)),
    protectedRouteSha256: spatialHash(Array.from(f.protectedRouteMask)),
  };
}

export function applySpatialRegions(fragment, state) {
  if (!fragment.decorationBindings.length)
    fragment.decorationBindings.push(null);
  for (const r of state.regions) {
    let slot = fragment.decorationBindings.findIndex(
      (b, i) => i > 0 && b && equal(b, r.consumer.binding),
    );
    if (slot < 0) {
      slot = fragment.decorationBindings.length;
      if (slot >= BINDING_LIMITS.decoration)
        fail("Decoration binding budget exceeded");
      fragment.decorationBindings.push(structuredClone(r.consumer.binding));
    }
    for (const p of r.cells) {
      const i = spatialCellIndex(fragment.bounds, p);
      if (
        i < 0 ||
        fragment.protectedRouteMask[i] ||
        fragment.decorationMap[i] ||
        !fragment.floorMask[i] ||
        fragment.wallMask[i] ||
        fragment.objectCollisionMask[i] ||
        fragment.objectMap[i]
      )
        fail("consumer protected overwrite or invalid final cell");
      fragment.decorationMap[i] = slot;
    }
  }
  return finalizeSpatialRegions(fragment, state);
}
export function finalizeSpatialRegions(fragment, state) {
  if (
    spatialHash(spatialFragmentSnapshot(fragment, false)) !==
      state.nonDecorationSha256 ||
    spatialHash(Array.from(fragment.protectedRouteMask)) !==
      state.protectedRouteSha256
  )
    fail("post-consumer ownership/protected route changed");
  for (const r of state.regions)
    for (const p of r.cells) {
      const i = spatialCellIndex(fragment.bounds, p);
      if (
        i < 0 ||
        !equal(
          fragment.decorationBindings[fragment.decorationMap[i]],
          r.consumer.binding,
        )
      )
        fail("missing Runtime consumer effect on final map");
    }
  state.finalMapSha256 = spatialHash(spatialFragmentSnapshot(fragment));
  return state;
}
