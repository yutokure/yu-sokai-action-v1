// Build-time presentation of the committed PL20 DLA raster using existing
// Generation Graph nodes. No kernel runs here or in gameplay. Empty ground
// outside the one-cell hyphal fringe carries no local collision authority.
export function colonyGenerator(id, bounds, stamp) {
  if (stamp.sourcePipelineId !== "PL20" || stamp.width !== bounds.width - 2 || stamp.height !== bounds.height - 2) {
    throw new Error(`${id}: exact PL20 patch interior required`);
  }
  const nodes = [];
  const ref = id => ({ ref: id });
  const node = (id, type, inputs = {}, params = {}) => { nodes.push({ id, type, inputs, params }); return id; };
  const runs = [];
  for (let y = 0; y < stamp.height; y++) {
    for (const match of stamp.cells[y].matchAll(/0+/g)) {
      const x = bounds.x + 1 + match.index, wy = bounds.y + 1 + y;
      // spline-distance supports a degenerate segment without the legacy
      // line-distance node's zero-coordinate fallback.
      runs.push(node(`hypha-${runs.length}`, "spline-distance", {}, { points: [[x, wy], [x + match[0].length - 1, wy]], scale: 8 }));
    }
  }
  if (!runs.length) throw new Error(`${id}: PL20 has no hyphae`);
  let distance = runs[0];
  for (let i = 1; i < runs.length; i++) distance = node(`join-${i}`, "min", { a: ref(distance), b: ref(runs[i]) });
  const core = node("body", "range", { source: ref(distance) }, { min: 0, max: 0.001 });
  const fringe = node("fringe", "range", { source: ref(distance) }, { min: 0, max: 0.18 });
  const floor = node("walkable-fringe", "difference", { a: ref(fringe), b: ref(core) });
  const noise = node("spore-clusters", "value-noise", {}, { scale: 0.7 });
  const spores = node("fruiting", "threshold", { source: ref(noise) }, { value: 0.55 });
  const decor = node("fruiting-fringe", "intersection", { a: ref(floor), b: ref(spores) });
  if (nodes.length > 64) throw new Error(`${id}: graph exceeds existing node budget`);
  const out = (node, asset) => ({ node, encoding: "index", ...(asset ? { bindings: { 1: { asset,
    ...(asset.includes("mycelial") ? { appearance: { palette: {
      tissue: "#595744", membrane: "#68664d", outline: "#595744",
      vein: "#aca57e", bioluminescent: "#d2c89a", fluid: "#454d3a", eye: "#d2c89a"
    } } } : {})
  } } } : {}) });
  return {
    id, name: "PL20 hyphal body and fruiting fringe", description: `PL20 ${stamp.sourceStampId}; source content ${stamp.contentHash}. Unpainted exterior preserves the floodplain.`,
    class: "region", role: "preset", roleBasis: "parameter-specialization", family: "organic",
    capabilities: ["region"], profile: { regionSafe: true, metaEligible: false },
    graph: { nodes, collision: "host-derived", outputs: {
      floorMask: { node: floor, encoding: "normalized" }, wallMask: { node: core, encoding: "normalized" },
      floorMaterialMap: out(floor, "core:floor-mycelial-web"), wallMaterialMap: out(core, "core:wall-mycelial-wall"),
      decorationMap: out(decor, "core:decor-small-mushroom")
    } }
  };
}
