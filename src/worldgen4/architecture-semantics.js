// World Architecture semantic contracts (Gate G, Findings 62-72).
//
// Every WorldGen 4 architecture kind is a Region Archetype partitioner: it
// maps macro coordinates to a declared Region Archetype index. No kind owns
// terrain morphology (islands, coasts, mountains, watersheds, craters as
// terrain are never generated here), and no kind owns connectivity traversal
// (that belongs to the ARCHITECTURE_TOPOLOGY table in macro-topology.js; the
// per-resource topology override stays the only way to change traversal).
//
// Public kind IDs are stable: nothing is renamed, so no deprecated alias is
// needed. Instead the partition-only nature is declared here (API), enforced
// in validation (schema), restated in content descriptions (docs), and
// exposed on sampler and plan objects (runtime API).
//
// This module stays a leaf: it imports the kind list and the Gate F topology
// table form only, never samplers, plans, validation, or the runtime.

import { WORLD_ARCHITECTURE_TYPES } from "../mods3/constants.js";
import { ARCHITECTURE_TOPOLOGY } from "./macro-topology.js";

function record(kind, partitionModel, orderDependent, description) {
  return Object.freeze({
    kind,
    owns: Object.freeze(["region-partition"]),
    terrainMorphology: false,
    partitionModel,
    orderDependent,
    topology: ARCHITECTURE_TOPOLOGY[kind],
    description
  });
}

// orderDependent marks the kinds whose geography walks structural positions
// (bands, sectors, grid cells) over the regions array: without an explicit
// params.regionOrder, reordering the regions array reorders the world. The
// weighted kinds select by hash and never depend on array order.
const DEFINITIONS = Object.freeze([
  record("continental", "noise-weighted", false,
    "Noise-weighted Region Archetype partition over large blended zones. It does not generate continents or land/sea terrain."),
  record("archipelago", "voronoi-cells", false,
    "Voronoi-cell Region Archetype partition with one weighted archetype per cell. It does not generate islands, water, or shoreline terrain; the name describes the patchwork layout, not terrain."),
  record("ring", "concentric-distance-bands", true,
    "Concentric distance-band Region Archetype partition around the origin. Bands assign regions only; they are not terrain rings."),
  record("radial", "angular-sectors", true,
    "Angular-sector Region Archetype partition around the origin. Sectors assign regions; they carry no terrain meaning."),
  record("watershed", "noise-perturbed-y-bands", true,
    "Noise-perturbed horizontal-band Region Archetype partition. It performs no flow-accumulation or drainage analysis; the name describes banded layout, not hydrology."),
  record("linear-journey", "diagonal-gradient-bands", true,
    "Diagonal-gradient Region Archetype partition along a travel axis. It lays out region order, not roads or journey content."),
  record("hub-and-spoke", "center-disc-plus-sectors", true,
    "Center-disc plus angular-sector Region Archetype partition: the first region in structural order owns the central disc and the rest own the outer sectors. Spokes are wide sectors, not thin corridors or transport links."),
  record("nested", "chebyshev-distance-bands", true,
    "Chebyshev-distance-band Region Archetype partition in square nested bands around the origin. Bands assign regions only."),
  record("fractured", "noise-hash-weighted", false,
    "Noise-and-hash-weighted Region Archetype partition. It assigns regions with jitter; it does not fracture terrain."),
  record("twin", "dual-halves", true,
    "Dual-half Region Archetype partition across one noisy divider. Requires exactly two enabled archetypes and fails fast otherwise, instead of degrading into stripes."),
  record("spiral", "spiral-bands", true,
    "Spiral-band Region Archetype partition winding out from the origin. Bands assign regions only."),
  record("grid-provinces", "periodic-grid-cyclic", true,
    "Periodic-grid Region Archetype partition cycling through archetype indices. Cells repeat archetypes; they are not distinct province instances, and the grid carries no terrain meaning."),
  record("voronoi-provinces", "voronoi-cells-large", false,
    "Large Voronoi-cell Region Archetype partition with one weighted archetype per cell. Cells assign regions; they are not province instances or terrain."),
  record("mountain-spine", "wavy-axis-distance-bands", true,
    "Distance-band Region Archetype partition measured from a noise-wavy vertical axis. It does not generate mountains, ridges, or elevation terrain."),
  record("coastline", "wavy-boundary-bands", true,
    "Region Archetype partition in bands split by a noise-wavy vertical boundary. It performs no land/sea classification and generates no coast terrain."),
  record("crater-world", "periodic-concentric-tiling", true,
    "Periodic tiling of concentric-band Region Archetype motifs repeating every 6 scales. It is a repeating tile pattern, not a random crater field, and it generates no crater terrain.")
]);

const BY_KIND = Object.freeze(Object.fromEntries(DEFINITIONS.map(entry => [entry.kind, entry])));

for (const kind of WORLD_ARCHITECTURE_TYPES) {
  if (!BY_KIND[kind]) throw new Error("World Architecture semantic contractがありません: " + kind);
}

export const ARCHITECTURE_SEMANTICS = BY_KIND;

export const STRUCTURAL_KINDS = Object.freeze(
  DEFINITIONS.filter(entry => entry.orderDependent).map(entry => entry.kind)
);

export const WEIGHTED_KINDS = Object.freeze(
  DEFINITIONS.filter(entry => !entry.orderDependent).map(entry => entry.kind)
);

export function architectureSemantics(kind) {
  const entry = BY_KIND[String(kind || "")];
  if (!entry) throw new Error("未対応のWorld Architectureです: " + String(kind || "(empty)"));
  return entry;
}

export function isStructuralKind(kind) {
  return architectureSemantics(kind).orderDependent;
}

// Gate G (Finding 72): architecture params are a closed set per kind. Every
// kind reads scale; only the order-dependent structural kinds read
// regionOrder (an explicit structural binding of stable Region IDs). Anything
// else is a typo or a stale key and must fail, never be ignored.
const PARAM_KEYS = Object.freeze(
  Object.fromEntries(DEFINITIONS.map(entry => [
    entry.kind,
    Object.freeze(entry.orderDependent ? ["scale", "regionOrder"] : ["scale"])
  ]))
);

export const ARCHITECTURE_PARAM_KEYS = PARAM_KEYS;

export function architectureParamKeys(kind) {
  architectureSemantics(kind);
  return PARAM_KEYS[String(kind || "")];
}
