// Single source of truth for the neutral terrain semantics of Runtime 3.1.
//
// The VisualResourceResolver falls back to these Core assets when a binding cannot be resolved
// (src/visual3/resource-resolver.js) and the MapFragment composition contract declares them
// explicitly when a finalized terrain cell would otherwise have no material at all
// (Gate A / MF-MATERIAL-1).  Two independently drifting literals would be a contract violation,
// so both sites import this module.
export const NEUTRAL_TERRAIN_ASSETS = Object.freeze({
  floor: "core:floor-checker",
  wall: "core:wall-polygon-wall"
});

export function neutralTerrainAsset(kind) {
  const asset = NEUTRAL_TERRAIN_ASSETS[kind];
  if (!asset) throw new Error(`unknown neutral terrain kind: ${kind}`);
  return asset;
}
