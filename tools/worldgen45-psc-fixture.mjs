// WG45-PSC representative fixtures (non-release).
//
// One materialized stamp per type / converter family of the E1 / E2
// build-time Pipelines, placed through the real MME B1 compiler → B2 local
// assembly route on the WG45-PGI route-probe Geography (negative patch
// coordinates).  Nothing here is shipped content, and the E1 value → role
// tables below are fixture-authored (pending external review), not a
// promotion of any E1 / E2 Pipeline to player-facing use.
import { readRouteProbeBaseProfile, routeProbeProfile, ROUTE_PROBE_GEOGRAPHY, ROUTE_PROBE_PATCH } from "./mega-mega-expansion/pipeline-library.mjs";
import { WORLDGEN45_PSC_PLACEMENT_POLICY, WORLDGEN45_PSC_SOURCE_TYPE, materializedStampSourceRef } from "../src/worldgen45/pipeline-stamp-consumer.js";

export const PSC_PATCH = ROUTE_PROBE_PATCH; // { x: -16, y: -16, width: 15, height: 15 }
export const PSC_GEOGRAPHY = ROUTE_PROBE_GEOGRAPHY;
export const PSC_WORLD_BOUNDS = Object.freeze({ x: -32, y: -32, width: 40, height: 40 });
export const PSC_SEED = 7;
// The B2 assembly never writes a patch's outer ring (Geography seam guard),
// so fixture stamps fill the patch interior exactly.
export const PSC_WINDOW_SIZE = PSC_PATCH.width - 2;
export const PSC_ANCHOR = Object.freeze({ x: PSC_PATCH.x + 1, y: PSC_PATCH.y + 1 });

// E1 binary-mask stamps have no reviewed projection.  Tables follow each
// Pipeline's declared outputSemantics / intendedConsumer (1 = aggregate /
// highland / upland body → wall, 0 = open / lowland / basin → floor).
export const PSC_E1_PROJECTIONS = Object.freeze({
  PL20: Object.freeze({ values: Object.freeze({ 0: "floor", 1: "wall" }) }),
  PL23: Object.freeze({ values: Object.freeze({ 0: "floor", 1: "wall" }) }),
  PL24: Object.freeze({ values: Object.freeze({ 0: "floor", 1: "wall" }) })
});

// All 16 build-time Pipelines (E1: PL20, PL21, PL23, PL24; E2: PL25–PL36).
export const PSC_BUILD_TIME_PIPELINES = Object.freeze(["PL20", "PL21", "PL23", "PL24", "PL25", "PL26", "PL27", "PL28", "PL29", "PL30", "PL31", "PL32", "PL33", "PL34", "PL35", "PL36"]);

// Representative family per required fixture.
export const PSC_FAMILIES = Object.freeze({
  PL20: "E1 DLA growth mask (binary-mask, spec projection)",
  PL21: "E1 region-set (no cell raster) — must fail closed",
  PL24: "E1 erosion basin mask (binary-mask, spec projection)",
  PL25: "E2 network / graph grammar → paths-to-mask-v2 (binary-mask)",
  PL27: "E2 shape grammar → feature-rect-v1 converter (tile-map)",
  PL28: "E2 L-system → turtle-v1 converter (tile-map)",
  PL29: "E2 WFC simple tiled (tile-map)",
  PL31: "E2 WFC boundary-conditioned (tile-map)",
  PL34: "E2 mixed-integer solver → slot-raster-v1 converter (tile-map)",
  PL35: "E2 SAT-style solver → slot-raster-v1 converter (constraint-domain)",
  PL36: "E2 ASP-style solver → slot-raster-v1 converter (constraint-domain)"
});

// Centered build window of at most `size` × `size` cells (local stamp
// coordinates; worldgen45-psc-build-window-v1).
export function centeredWindow(bounds, size) {
  const width = Math.min(size, bounds.width);
  const height = Math.min(size, bounds.height);
  return { x: Math.floor((bounds.width - width) / 2), y: Math.floor((bounds.height - height) / 2), width, height };
}

export function pscSpec(pipelineId, stampId, sourceBounds, { size = PSC_WINDOW_SIZE } = {}) {
  return {
    artifactId: `psc-${pipelineId.toLowerCase()}-${stampId}-c${size}`,
    pipelineId,
    stampId,
    window: centeredWindow(sourceBounds, size),
    ...(PSC_E1_PROJECTIONS[pipelineId] ? { projection: PSC_E1_PROJECTIONS[pipelineId] } : {})
  };
}

// Committed fixture artifacts (stamp "a" of each represented family; PL21 is
// a rejection fixture and has no artifact).  Source bounds are copied from the
// committed stamp files and re-checked by the materializer.
const STAMP_A_BOUNDS = Object.freeze({
  PL20: { width: 64, height: 64 },
  PL24: { width: 64, height: 64 },
  PL25: { width: 64, height: 48 },
  PL27: { width: 64, height: 48 },
  PL28: { width: 64, height: 48 },
  PL29: { width: 32, height: 24 },
  PL31: { width: 32, height: 24 },
  PL34: { width: 64, height: 48 },
  PL35: { width: 64, height: 48 },
  PL36: { width: 64, height: 48 }
});
export const PSC_FIXTURE_SPECS = Object.freeze(Object.entries(STAMP_A_BOUNDS).map(([pipelineId, bounds]) => pscSpec(pipelineId, "a", bounds)));

export function pscPlacement(anchor = PSC_ANCHOR) {
  return { policy: WORLDGEN45_PSC_PLACEMENT_POLICY, anchor: { x: anchor.x, y: anchor.y } };
}

export function pscBinding(artifact, { bindingId = "stamp-source", patch = PSC_PATCH, anchor = PSC_ANCHOR, collisionAuthority = "local-source", pin = {} } = {}) {
  return {
    bindingId,
    scope: { bounds: { ...patch } },
    sourceType: WORLDGEN45_PSC_SOURCE_TYPE,
    sourceRef: materializedStampSourceRef(pin.artifactId ?? artifact.artifactId),
    patchPolicy: { collisionAuthority, maxPatchCells: patch.width * patch.height },
    materializedStamp: {
      artifactId: artifact.artifactId,
      contentHash: artifact.contentHash,
      sourcePipelineDefinitionHash: artifact.sourcePipelineDefinitionHash,
      placement: pscPlacement(anchor),
      ...pin
    }
  };
}

// MME authoring row whose only local source is the given materialized stamp.
export async function pscProfile(artifact, options = {}) {
  const base = await readRouteProbeBaseProfile();
  const profile = routeProbeProfile(base, "worldgen-research-algorithms:hybrid-maze-field-ensemble");
  profile.localSourceBindings = [pscBinding(artifact, options)];
  return profile;
}
