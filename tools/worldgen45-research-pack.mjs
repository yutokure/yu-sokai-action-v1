import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { deterministicStoredZip } from "./fantasy-realms/build-packages.mjs";
import { readMod3Zip } from "../src/mods3/zip-reader.js";
import { mergeKernelParams, normalizeKernelDefinition } from "../src/worldgen45/algorithm-kernel-registry.js";
import {
  RESEARCH_ALGORITHM_DEFINITIONS,
  RESEARCH_ALGORITHM_FAMILY_BY_KIND,
  RESEARCH_ALGORITHM_KINDS,
  RESEARCH_ALGORITHM_FAMILIES,
  researchAlgorithmFamily
} from "../src/worldgen45/research-algorithm-pack.js";

export const RESEARCH_PACK_ID = "worldgen-research-algorithms";
export const RESEARCH_PACK_VERSION = "1.0.0";
export const RESEARCH_PACK_RUNTIME = "4.5.0";
export const RESEARCH_PACK_FEATURES = Object.freeze(["algorithm-kernels-v1", "algorithm-pipelines-v1"]);

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const RESEARCH_PACK_ROOT = path.join(ROOT, "mods", RESEARCH_PACK_ID);
export const RESEARCH_PACK_DIST = path.join(ROOT, "dist", "worldgen45");
export const RESEARCH_PACK_ARCHIVE = path.join(RESEARCH_PACK_DIST, `${RESEARCH_PACK_ID}-${RESEARCH_PACK_VERSION}.yuactionmod`);

export const RESEARCH_BENCHMARK_BOUNDS = Object.freeze({ x: 0, y: 0, width: 8, height: 8 });
const SMALL_BOUNDS = Object.freeze({ x: 0, y: 0, width: 8, height: 8 });

function jsonClone(value) {
  return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
}

function typed(type, value) {
  return { type, value };
}

function gridData(bounds = SMALL_BOUNDS, phase = 0) {
  return Array.from({ length: bounds.width * bounds.height }, (_, index) => (index + Math.floor(index / bounds.width) + phase) % 2);
}

function openAdjacency() {
  return {
    north: { "0": [0, 1], "1": [0, 1] },
    east: { "0": [0, 1], "1": [0, 1] },
    south: { "0": [0, 1], "1": [0, 1] },
    west: { "0": [0, 1], "1": [0, 1] }
  };
}

function tileDomain(bounds = SMALL_BOUNDS, phase = 0, extra = {}) {
  return typed("tile-domain", {
    bounds,
    width: bounds.width,
    height: bounds.height,
    tiles: [0, 1],
    data: gridData(bounds, phase),
    adjacency: openAdjacency(),
    ...extra
  });
}

function categoricalField(bounds = SMALL_BOUNDS, phase = 0) {
  return typed("categorical-field", {
    bounds,
    width: bounds.width,
    height: bounds.height,
    states: [0, 1],
    data: gridData(bounds, phase)
  });
}

function scalarField(bounds = SMALL_BOUNDS, phase = 0) {
  return typed("scalar-field", {
    bounds,
    width: bounds.width,
    height: bounds.height,
    data: Array.from({ length: bounds.width * bounds.height }, (_, index) => ((index + phase) % 17) / 16)
  });
}

function binaryMask(bounds = SMALL_BOUNDS, phase = 0) {
  return typed("binary-mask", {
    bounds,
    width: bounds.width,
    height: bounds.height,
    data: gridData(bounds, phase)
  });
}

function pointSet(bounds = SMALL_BOUNDS) {
  const points = [
    { id: "north-west", x: bounds.x + 1, y: bounds.y + 1 },
    { id: "north-east", x: bounds.x + bounds.width - 2, y: bounds.y + 1 },
    { id: "south-west", x: bounds.x + 1, y: bounds.y + bounds.height - 2 },
    { id: "south-east", x: bounds.x + bounds.width - 2, y: bounds.y + bounds.height - 2 },
    { id: "center", x: bounds.x + Math.floor(bounds.width / 2), y: bounds.y + Math.floor(bounds.height / 2) }
  ];
  return typed("point-set", { bounds, items: points, count: points.length });
}

function graph(bounds = SMALL_BOUNDS) {
  const points = pointSet(bounds).value.items;
  const edges = [];
  for (let from = 0; from < points.length; from++) {
    for (let to = from + 1; to < points.length; to++) {
      edges.push({
        id: `edge-${from}-${to}`,
        from,
        to,
        weight: Math.hypot(points[to].x - points[from].x, points[to].y - points[from].y)
      });
    }
  }
  return typed("graph", { bounds, points, edges, triangles: [] });
}

function roomSet(bounds = RESEARCH_BENCHMARK_BOUNDS) {
  const roomWidth = Math.min(4, Math.max(2, Math.floor((bounds.width - 2) / 2)));
  const roomHeight = Math.min(4, Math.max(2, Math.floor((bounds.height - 2) / 2)));
  const left = bounds.x + 1;
  const right = bounds.x + bounds.width - roomWidth - 1;
  const bottom = bounds.y + bounds.height - roomHeight - 1;
  const items = [
    { id: "room-a", bounds: { x: left, y: bounds.y + 1, width: roomWidth, height: roomHeight } },
    { id: "room-b", bounds: { x: Math.max(left, right), y: bounds.y + 1, width: roomWidth, height: roomHeight } },
    { id: "room-c", bounds: { x: bounds.x + Math.floor((bounds.width - roomWidth) / 2), y: Math.max(bounds.y + 1, bottom), width: roomWidth, height: roomHeight } }
  ];
  return typed("room-set", { bounds, items, count: items.length });
}

function featureSet(bounds = SMALL_BOUNDS) {
  const items = [
    { id: "feature-a", shape: "rectangle", bounds: { x: bounds.x + 1, y: bounds.y + 1, width: 2, height: 2 }, values: [-2, 1, 3, 4] },
    { id: "feature-b", shape: "rectangle", bounds: { x: bounds.x + 4, y: bounds.y + 3, width: 2, height: 2 }, values: [2, -1, 0, 5] },
    { id: "feature-c", shape: "rectangle", bounds: { x: bounds.x + 6, y: bounds.y + 1, width: 1, height: 2 }, values: [1, 1, -2, 2] }
  ];
  return typed("feature-set", { bounds, items });
}

function sequence(bounds = SMALL_BOUNDS) {
  return typed("symbol-sequence", {
    bounds,
    symbols: ["A"],
    count: 1,
    rules: { A: "AB", B: "A" }
  });
}

function constraintDomain(bounds = SMALL_BOUNDS) {
  return typed("constraint-domain", {
    bounds,
    variables: [
      { id: "x", domain: [1, 2] },
      { id: "y", domain: [1, 2] }
    ],
    constraints: [
      { id: "different", type: "not-equal", variables: ["x", "y"] },
      { id: "sum", type: "sum-equals", variables: ["x", "y"], target: 3 }
    ]
  });
}

function booleanConstraintDomain(bounds = SMALL_BOUNDS) {
  return typed("constraint-domain", {
    bounds,
    variables: [{ id: "a", domain: [true, false] }, { id: "b", domain: [true, false] }],
    clauses: [
      [{ variable: "a", value: true }, { variable: "b", value: true }],
      [{ variable: "a", value: false }, { variable: "b", value: true }]
    ]
  });
}

function aspConstraintDomain(bounds = SMALL_BOUNDS) {
  return typed("constraint-domain", {
    bounds,
    variables: [{ id: "p", domain: [true, false] }, { id: "q", domain: [true, false] }],
    facts: [{ variable: "p", value: true }],
    rules: [{ id: "derive-q", head: { variable: "q", value: true }, body: [{ variable: "p", value: true }] }]
  });
}

function mixedIntegerDomain(bounds = SMALL_BOUNDS) {
  return typed("constraint-domain", {
    bounds,
    variables: [
      { id: "cell-0", domain: [0, 1], index: 0 },
      { id: "cell-1", domain: [0, 1], index: 1 },
      { id: "cell-2", domain: [0, 1], index: 2 },
      { id: "cell-3", domain: [0, 1], index: 3 }
    ],
    target: Array(bounds.width * bounds.height).fill(0)
  });
}

const TILE_DOMAIN_KINDS = new Set([
  "cave-cellular-automata", "multi-state-cellular-automata", "majority-cellular-automata",
  "model-synthesis", "wfc-simple-tiled", "wfc-overlapping", "wfc-nested", "wfc-boundary-conditioned",
  "evolutionary-wfc", "pcgrl-narrow", "pcgrl-wide", "variational-autoencoder-pcg",
  "autoregressive-transformer-pcg", "discrete-diffusion-pcg"
]);
const CATEGORICAL_FIELD_KINDS = new Set(["markov-chain-pcg", "n-gram-pcg", "neural-cellular-automata"]);
const SCALAR_FIELD_KINDS = new Set(["thermal-erosion", "hydraulic-erosion", "domain-warp"]);
const BINARY_MASK_KINDS = new Set(["morphological-growth"]);
const POINT_SET_KINDS = new Set(["lloyd-relaxation", "delaunay", "gabriel-graph", "relative-neighborhood-graph"]);
const GRAPH_KINDS = new Set(["minimum-spanning-tree", "graph-grammar"]);
const ROOM_KINDS = new Set(["tunneling", "room-corridor"]);
const FEATURE_KINDS = new Set([
  "hill-climbing", "simulated-annealing", "tabu-search", "genetic-algorithm", "differential-evolution",
  "cma-es", "monte-carlo-tree-search", "novelty-search", "map-elites", "constrained-map-elites", "cma-me", "behavior-tree-pcg"
]);
const CONSTRAINT_KINDS = new Set(["constraint-satisfaction", "mixed-integer-repair"]);

export function benchmarkInputsForKind(kind, bounds = RESEARCH_BENCHMARK_BOUNDS) {
  if (TILE_DOMAIN_KINDS.has(kind)) return { domain: tileDomain(bounds) };
  if (CATEGORICAL_FIELD_KINDS.has(kind)) return { field: categoricalField(bounds) };
  if (SCALAR_FIELD_KINDS.has(kind)) return { field: scalarField(bounds) };
  if (BINARY_MASK_KINDS.has(kind)) return { mask: binaryMask(bounds) };
  if (POINT_SET_KINDS.has(kind)) return { points: pointSet(bounds) };
  if (GRAPH_KINDS.has(kind)) return { graph: graph(bounds) };
  if (ROOM_KINDS.has(kind)) return { rooms: roomSet(bounds) };
  if (FEATURE_KINDS.has(kind)) return { candidates: featureSet(bounds) };
  if (CONSTRAINT_KINDS.has(kind)) return { domain: kind === "mixed-integer-repair" ? mixedIntegerDomain(bounds) : constraintDomain(bounds) };
  if (kind === "shape-grammar") return { features: featureSet(bounds) };
  if (["sat-style-constraint"].includes(kind)) return { domain: booleanConstraintDomain(bounds) };
  if (["asp-style-constraint"].includes(kind)) return { domain: aspConstraintDomain(bounds) };
  if (["l-system", "stochastic-l-system"].includes(kind)) return { sequence: sequence(bounds) };
  if (["morphological-growth"].includes(kind)) return { mask: binaryMask(bounds) };
  if (["voronoi", "weighted-voronoi", "poisson-disk"].includes(kind)) return { bounds: typed("region-bounds", bounds) };
  if (kind === "diffusion-limited-aggregation" || kind === "reaction-diffusion") return { bounds: typed("region-bounds", bounds) };
  if (["bsp", "weighted-bsp", "room-scatter", "room-packing", "drunkards-walk", "multi-walker"].includes(kind)) return { bounds: typed("region-bounds", bounds) };
  if (["recursive-backtracker", "randomized-prim", "randomized-kruskal", "eller", "wilson", "aldous-broder", "recursive-division", "growing-tree", "hunt-and-kill", "sidewinder", "binary-tree-maze", "braided-maze"].includes(kind)) {
    return { bounds: typed("region-bounds", bounds) };
  }
  if (["value-noise", "gradient-noise", "simplex-noise", "worley-noise", "fractal-brownian-motion", "ridged-multifractal", "diamond-square", "midpoint-displacement", "fault-formation"].includes(kind)) {
    return { bounds: typed("region-bounds", bounds) };
  }
  throw new Error(`Research benchmark fixtureが未定義です: ${kind}`);
}

function baseKernelId(kind) {
  return `${kind}-kernel`;
}

function packKernel(kind, id, params) {
  const normalized = normalizeKernelDefinition({ ...RESEARCH_ALGORITHM_DEFINITIONS[kind], id }, { path: `$pack.algorithmKernel.${id}` });
  const resource = {
    id,
    kind: normalized.kind,
    inputs: jsonClone(normalized.inputs),
    outputs: jsonClone(normalized.outputs),
    raw: true,
    playable: normalized.playable,
    costClass: normalized.costClass,
    budget: jsonClone(normalized.budget),
    requiredHalo: normalized.requiredHalo,
    memoryPolicy: normalized.memoryPolicy,
    maxMemoryBytes: normalized.maxMemoryBytes,
    maxOutputCells: normalized.maxOutputCells
  };
  const effectiveParams = params === undefined ? normalized.params : mergeKernelParams(normalized.params, params);
  if (effectiveParams !== undefined) resource.params = jsonClone(effectiveParams);
  return resource;
}

export const RESEARCH_PRESET_SPECS = Object.freeze([
  Object.freeze({ id: "preset-growing-tree", kind: "growing-tree", params: Object.freeze({ selection: "oldest" }), family: "maze" }),
  Object.freeze({ id: "preset-weighted-bsp", kind: "weighted-bsp", params: Object.freeze({ maxRooms: 12, orientationBias: 0.8 }), family: "constructive" }),
  Object.freeze({ id: "preset-morphological-growth", kind: "morphological-growth", params: Object.freeze({ operation: "erode", iterations: 1 }), family: "cellular" }),
  Object.freeze({ id: "preset-voronoi", kind: "voronoi", params: Object.freeze({ siteSpacing: 4, jitter: 0.1 }), family: "geometry" }),
  Object.freeze({ id: "preset-value-noise", kind: "value-noise", params: Object.freeze({ frequency: 0.12, amplitude: 0.75 }), family: "field" }),
  Object.freeze({ id: "preset-l-system", kind: "l-system", params: Object.freeze({ iterations: 2, maxSymbols: 1024 }), family: "grammar" }),
  Object.freeze({ id: "preset-wfc-overlapping", kind: "wfc-overlapping", params: Object.freeze({ patternSize: 2, symmetry: 1 }), family: "wfc" }),
  Object.freeze({ id: "preset-hill-climbing", kind: "hill-climbing", params: Object.freeze({ iterations: 8, neighbors: 2, stepSize: 1 }), family: "search" }),
  Object.freeze({ id: "preset-map-elites", kind: "map-elites", params: Object.freeze({ iterations: 8, batchSize: 2, mutationCount: 1 }), family: "quality-diversity" }),
  Object.freeze({ id: "preset-markov-chain-pcg", kind: "markov-chain-pcg", params: Object.freeze({ temperature: 0.8 }), family: "learned" })
]);

function output(node, port, type, maxItems) {
  return { node, port, type, ...(maxItems === undefined ? {} : { maxItems }) };
}

function kernelNode(id, kind, { inputs, params, resourceId } = {}) {
  return {
    id,
    kernel: resourceId || baseKernelId(kind),
    ...(inputs === undefined ? {} : { inputs }),
    ...(params === undefined ? {} : { params })
  };
}

function adapterNode(id, adapter, { inputs, params } = {}) {
  return {
    id,
    adapter,
    ...(inputs === undefined ? {} : { inputs }),
    ...(params === undefined ? {} : { params })
  };
}

function edge(fromNode, fromPort, toNode, toPort) {
  return { from: { node: fromNode, port: fromPort }, to: { node: toNode, port: toPort } };
}

function pipeline(id, description, nodes, edges, outputs) {
  return { id, name: id.replaceAll("-", " "), description, outputs, nodes, ...(edges.length ? { edges } : {}) };
}

function fieldPipelines() {
  const rows = [
    ["hybrid-field-warp-value", "value-noise", "domain-warp", { amplitude: 1.5, frequency: 0.1, iterations: 1 }],
    ["hybrid-field-warp-worley", "worley-noise", "domain-warp", { amplitude: 1, frequency: 0.12, iterations: 1 }],
    ["hybrid-field-thermal-gradient", "gradient-noise", "thermal-erosion", { iterations: 1, talus: 0.02, rate: 0.35 }],
    ["hybrid-field-thermal-fbm", "fractal-brownian-motion", "thermal-erosion", { iterations: 1, talus: 0.03, rate: 0.4 }],
    ["hybrid-field-hydraulic-simplex", "simplex-noise", "hydraulic-erosion", { steps: 1, rain: 0.05, evaporation: 0.05 }],
    ["hybrid-field-hydraulic-diamond", "diamond-square", "hydraulic-erosion", { steps: 1, rain: 0.04, evaporation: 0.05 }],
    ["hybrid-field-thermal-midpoint", "midpoint-displacement", "thermal-erosion", { iterations: 1, talus: 0.02, rate: 0.3 }],
    ["hybrid-field-hydraulic-fault", "fault-formation", "hydraulic-erosion", { steps: 1, rain: 0.03, evaporation: 0.06 }]
  ];
  return rows.map(([id, first, second, params]) => pipeline(
    id,
    `${first} creates a deterministic scalar field and ${second} refines it with a bounded erosion or warp pass.`,
    [
      kernelNode("source", first, { inputs: { bounds: typed("region-bounds", SMALL_BOUNDS) } }),
      kernelNode("refine", second, { params })
    ],
    [edge("source", "field", "refine", "field")],
    { field: output("refine", "field", "scalar-field") }
  ));
}

function geometryPipelines() {
  const rows = [
    ["hybrid-geometry-poisson-delaunay", "poisson-disk", "delaunay", "graph"],
    ["hybrid-geometry-poisson-gabriel", "poisson-disk", "gabriel-graph", "graph"],
    ["hybrid-geometry-poisson-relative", "poisson-disk", "relative-neighborhood-graph", "graph"],
    ["hybrid-geometry-poisson-lloyd", "poisson-disk", "lloyd-relaxation", "point-set"],
    ["hybrid-geometry-delaunay-mst", "delaunay", "minimum-spanning-tree", "graph"],
    ["hybrid-geometry-lloyd-delaunay", "lloyd-relaxation", "delaunay", "graph"]
  ];
  const result = rows.map(([id, first, second, type]) => {
    const firstInputs = first === "poisson-disk" ? { bounds: typed("region-bounds", SMALL_BOUNDS) } : { points: pointSet(SMALL_BOUNDS) };
    const secondParams = second === "lloyd-relaxation" ? { iterations: 1, relaxation: 0.75 } : undefined;
    return pipeline(
      id,
      `${first} supplies typed geometry to ${second}; the pipeline preserves the explicit geometry ABI.`,
      [kernelNode("source", first, { inputs: firstInputs }), kernelNode("transform", second, { params: secondParams })],
      [edge("source", first === "poisson-disk" ? "points" : first === "delaunay" ? "graph" : "points", "transform", second === "minimum-spanning-tree" ? "graph" : "points")],
      { result: output("transform", second === "lloyd-relaxation" ? "points" : second === "delaunay" || second === "minimum-spanning-tree" || second === "gabriel-graph" || second === "relative-neighborhood-graph" ? "graph" : "points", type) }
    );
  });
  result.push(
    pipeline(
      "hybrid-geometry-bsp-centroid-delaunay",
      "BSP rooms become explicit centroids before Delaunay network construction.",
      [
        kernelNode("rooms", "bsp", { inputs: { bounds: typed("region-bounds", RESEARCH_BENCHMARK_BOUNDS) } }),
        adapterNode("centroids", "rooms-to-centroids"),
        kernelNode("network", "delaunay")
      ],
      [edge("rooms", "rooms", "centroids", "rooms"), edge("centroids", "points", "network", "points")],
      { graph: output("network", "graph", "graph") }
    ),
    pipeline(
      "hybrid-geometry-scatter-centroid-gabriel",
      "Scattered rooms are reduced to centroids and filtered into a Gabriel graph.",
      [
        kernelNode("rooms", "room-scatter", { inputs: { bounds: typed("region-bounds", RESEARCH_BENCHMARK_BOUNDS), }, params: { roomCount: 4, maxCandidates: 256 } }),
        adapterNode("centroids", "rooms-to-centroids"),
        kernelNode("network", "gabriel-graph")
      ],
      [edge("rooms", "rooms", "centroids", "rooms"), edge("centroids", "points", "network", "points")],
      { graph: output("network", "graph", "graph") }
    ),
    pipeline(
      "hybrid-geometry-packing-centroid-relative",
      "Packed rooms become centroids and then a relative-neighborhood network.",
      [
        kernelNode("rooms", "room-packing", { inputs: { bounds: typed("region-bounds", RESEARCH_BENCHMARK_BOUNDS) }, params: { roomCount: 4, maxCandidates: 1024 } }),
        adapterNode("centroids", "rooms-to-centroids"),
        kernelNode("network", "relative-neighborhood-graph")
      ],
      [edge("rooms", "rooms", "centroids", "rooms"), edge("centroids", "points", "network", "points")],
      { graph: output("network", "graph", "graph") }
    ),
    pipeline(
      "hybrid-geometry-delaunay-paths",
      "Delaunay edges are reduced by a minimum spanning tree before explicit path conversion.",
      [
        kernelNode("network", "delaunay", { inputs: { points: pointSet(SMALL_BOUNDS) } }),
        kernelNode("tree", "minimum-spanning-tree"),
        adapterNode("paths", "graph-to-paths")
      ],
      [edge("network", "graph", "tree", "graph"), edge("tree", "graph", "paths", "graph")],
      { paths: output("paths", "paths", "path-set") }
    ),
    pipeline(
      "hybrid-geometry-bsp-network-paths",
      "Room layout, centroid network, minimum spanning tree, and path conversion form a bounded route candidate.",
      [
        kernelNode("rooms", "bsp", { inputs: { bounds: typed("region-bounds", RESEARCH_BENCHMARK_BOUNDS) } }),
        adapterNode("centroids", "rooms-to-centroids"),
        kernelNode("network", "delaunay"),
        kernelNode("tree", "minimum-spanning-tree"),
        adapterNode("paths", "graph-to-paths")
      ],
      [edge("rooms", "rooms", "centroids", "rooms"), edge("centroids", "points", "network", "points"), edge("network", "graph", "tree", "graph"), edge("tree", "graph", "paths", "graph")],
      { paths: output("paths", "paths", "path-set") }
    )
  );
  return result;
}

function constructivePipelines() {
  const rows = [
    ["hybrid-constructive-scatter-tunneling", "room-scatter", "tunneling"],
    ["hybrid-constructive-packing-tunneling", "room-packing", "tunneling"],
    ["hybrid-constructive-scatter-corridor", "room-scatter", "room-corridor"],
    ["hybrid-constructive-bsp-corridor", "bsp", "room-corridor"]
  ];
  return rows.map(([id, first, second]) => pipeline(
    id,
    `${first} produces room-set input for the ${second} layout pass without converting room geometry implicitly.`,
    [
      kernelNode("rooms", first, { inputs: { bounds: typed("region-bounds", RESEARCH_BENCHMARK_BOUNDS) }, params: first === "bsp" ? undefined : { roomCount: 4, maxCandidates: 512 } }),
      kernelNode("layout", second, { params: second === "room-corridor" ? { corridorWidth: 1, extraEdges: 1 } : { maxPaths: 16 } })
    ],
    [edge("rooms", "rooms", "layout", "rooms")],
    { result: output("layout", second === "tunneling" ? "paths" : "map", second === "tunneling" ? "path-set" : "tile-map") }
  ));
}

function cellularPipelines() {
  const rows = [
    ["hybrid-cellular-drunkard-morphology", "drunkards-walk"],
    ["hybrid-cellular-multi-morphology", "multi-walker"],
    ["hybrid-cellular-dla-morphology", "diffusion-limited-aggregation"],
    ["hybrid-cellular-cave-morphology", "cave-cellular-automata"],
    ["hybrid-cellular-majority-morphology", "majority-cellular-automata"]
  ];
  const result = rows.map(([id, first]) => pipeline(
    id,
    `${first} creates a binary mask which is then refined by the morphology kernel.`,
    [
      kernelNode("source", first, { inputs: first === "cave-cellular-automata" || first === "majority-cellular-automata" ? { domain: tileDomain(SMALL_BOUNDS) } : { bounds: typed("region-bounds", SMALL_BOUNDS) } }),
      kernelNode("refine", "morphological-growth", { params: { operation: "dilate", iterations: 1 } })
    ],
    [edge("source", "mask", "refine", "mask")],
    { mask: output("refine", "mask", "binary-mask") }
  ));
  result.push(
    pipeline(
      "hybrid-cellular-noise-mask-morphology",
      "A scalar noise field is explicitly thresholded before cellular morphology.",
      [
        kernelNode("noise", "value-noise", { inputs: { bounds: typed("region-bounds", SMALL_BOUNDS) } }),
        adapterNode("threshold", "field-threshold", { params: { threshold: 0.55 } }),
        kernelNode("morphology", "morphological-growth", { params: { operation: "erode", iterations: 1 } })
      ],
      [edge("noise", "field", "threshold", "field"), edge("threshold", "mask", "morphology", "mask")],
      { mask: output("morphology", "mask", "binary-mask") }
    ),
    pipeline(
      "hybrid-cellular-reaction-markov",
      "Reaction-diffusion and Markov PCG provide separate categorical-field research views in one deterministic ensemble.",
      [
        kernelNode("reaction", "reaction-diffusion", { inputs: { bounds: typed("region-bounds", SMALL_BOUNDS) } }),
        kernelNode("learned", "markov-chain-pcg", { inputs: { field: categoricalField(SMALL_BOUNDS) } })
      ],
      [],
      { reaction: output("reaction", "field", "categorical-field"), map: output("learned", "map", "tile-map") }
    ),
    pipeline(
      "hybrid-cellular-voronoi-markov",
      "Voronoi partitioning and Markov PCG provide separate deterministic categorical research views.",
      [
        kernelNode("regions", "voronoi", { inputs: { bounds: typed("region-bounds", SMALL_BOUNDS) } }),
        kernelNode("learned", "markov-chain-pcg", { inputs: { field: categoricalField(SMALL_BOUNDS, 1) } })
      ],
      [],
      { regions: output("regions", "field", "categorical-field"), map: output("learned", "map", "tile-map") }
    ),
    pipeline(
      "hybrid-cellular-states-ngram",
      "Multi-state cellular output and n-gram PCG remain separate typed views for reproducible comparison.",
      [
        kernelNode("states", "multi-state-cellular-automata", { inputs: { domain: tileDomain(SMALL_BOUNDS) } }),
        kernelNode("learned", "n-gram-pcg", { inputs: { field: categoricalField(SMALL_BOUNDS, 1) } })
      ],
      [],
      { states: output("states", "field", "categorical-field"), map: output("learned", "map", "tile-map") }
    )
  );
  return result;
}

function grammarAndWfcPipelines() {
  return [
    pipeline(
      "hybrid-grammar-graph-mst",
      "Graph grammar rewrites are followed by an explicit minimum spanning tree reduction.",
      [kernelNode("grammar", "graph-grammar", { inputs: { graph: graph(SMALL_BOUNDS) } }), kernelNode("tree", "minimum-spanning-tree")],
      [edge("grammar", "graph", "tree", "graph")],
      { graph: output("tree", "graph", "graph") }
    ),
    pipeline(
      "hybrid-grammar-shape-hill",
      "Shape grammar features are passed into hill climbing as the shared feature-set ABI.",
      [kernelNode("grammar", "shape-grammar", { inputs: { features: featureSet(SMALL_BOUNDS) }, params: { steps: 1 } }), kernelNode("search", "hill-climbing", { params: { iterations: 4, neighbors: 2 } })],
      [edge("grammar", "features", "search", "candidates")],
      { candidates: output("search", "candidates", "feature-set") }
    ),
    pipeline(
      "hybrid-grammar-lsystem-stochastic",
      "A deterministic L-system pass feeds a weighted stochastic L-system pass with no implicit cast.",
      [kernelNode("deterministic", "l-system", { inputs: { sequence: sequence(SMALL_BOUNDS) }, params: { iterations: 1, maxSymbols: 128 } }), kernelNode("stochastic", "stochastic-l-system", { params: { iterations: 1, maxSymbols: 128 } })],
      [edge("deterministic", "sequence", "stochastic", "sequence")],
      { sequence: output("stochastic", "sequence", "symbol-sequence") }
    ),
    pipeline(
      "hybrid-grammar-csp-iteration",
      "Constraint satisfaction is applied twice to the same finite constraint-domain ABI.",
      [kernelNode("first", "constraint-satisfaction", { inputs: { domain: constraintDomain(SMALL_BOUNDS) }, params: { maxVariables: 8 } }), kernelNode("second", "constraint-satisfaction", { params: { maxVariables: 8 } })],
      [edge("first", "domain", "second", "domain")],
      { domain: output("second", "domain", "constraint-domain") }
    ),
    pipeline(
      "hybrid-grammar-sat-asp",
      "SAT-style and ASP-style constraint solvers provide separate deterministic assignment views.",
      [kernelNode("sat", "sat-style-constraint", { inputs: { domain: booleanConstraintDomain(SMALL_BOUNDS) }, params: { maxVariables: 8 } }), kernelNode("asp", "asp-style-constraint", { inputs: { domain: aspConstraintDomain(SMALL_BOUNDS) }, params: { maxVariables: 8 } })],
      [],
      { sat: output("sat", "domain", "constraint-domain"), asp: output("asp", "domain", "constraint-domain") }
    ),
    pipeline(
      "hybrid-grammar-model-wfc",
      "Model synthesis and simple tiled WFC form a two-solver tile-domain ensemble with separate typed outputs.",
      [
        kernelNode("synthesis", "model-synthesis", { inputs: { domain: tileDomain(SMALL_BOUNDS) }, params: { backtrackLimit: 128 } }),
        kernelNode("wfc", "wfc-simple-tiled", { inputs: { domain: tileDomain(SMALL_BOUNDS, 1) } })
      ],
      [],
      { synthesis: output("synthesis", "map", "tile-map"), wfc: output("wfc", "map", "tile-map") }
    ),
    pipeline(
      "hybrid-grammar-repair-model",
      "Integer repair and model synthesis expose independent bounded outputs for a constraint-to-layout research comparison.",
      [
        kernelNode("repair", "mixed-integer-repair", { inputs: { domain: mixedIntegerDomain(SMALL_BOUNDS) }, params: { maxCandidates: 128 } }),
        kernelNode("synthesis", "model-synthesis", { inputs: { domain: tileDomain(SMALL_BOUNDS, 1) }, params: { backtrackLimit: 128 } })
      ],
      [],
      { repaired: output("repair", "map", "tile-map"), synthesized: output("synthesis", "map", "tile-map") }
    ),
    pipeline(
      "hybrid-wfc-overlap-nested",
      "Overlapping and nested WFC solvers consume separate copies of the same typed tile domain.",
      [
        kernelNode("overlap", "wfc-overlapping", { inputs: { domain: tileDomain(SMALL_BOUNDS) }, params: { patternSize: 2, symmetry: 1 } }),
        kernelNode("nested", "wfc-nested", { inputs: { domain: tileDomain(SMALL_BOUNDS, 1) }, params: { nestSize: 2, nestingDepth: 1 } })
      ],
      [],
      { overlap: output("overlap", "map", "tile-map"), nested: output("nested", "map", "tile-map") }
    ),
    pipeline(
      "hybrid-wfc-boundary-evolution",
      "Boundary-conditioned WFC and evolutionary WFC run as typed tile-map alternatives.",
      [
        kernelNode("boundary", "wfc-boundary-conditioned", { inputs: { domain: tileDomain(SMALL_BOUNDS) }, params: { boundaryMode: "allowed" } }),
        kernelNode("evolution", "evolutionary-wfc", { inputs: { domain: tileDomain(SMALL_BOUNDS, 1) }, params: { populationSize: 3, generations: 2 } })
      ],
      [],
      { boundary: output("boundary", "map", "tile-map"), evolution: output("evolution", "map", "tile-map") }
    ),
    pipeline(
      "hybrid-wfc-learned-domain",
      "Simple tiled WFC and PCGRL narrow both operate on explicit tile-domain data.",
      [
        kernelNode("wfc", "wfc-simple-tiled", { inputs: { domain: tileDomain(SMALL_BOUNDS) } }),
        kernelNode("pcgrl", "pcgrl-narrow", { inputs: { domain: tileDomain(SMALL_BOUNDS, 1) }, params: { steps: 1 } })
      ],
      [],
      { wfc: output("wfc", "map", "tile-map"), pcgrl: output("pcgrl", "map", "tile-map") }
    )
  ];
}

function searchPipelines() {
  return [
    pipeline(
      "hybrid-search-hill-anneal",
      "Hill climbing produces candidates for a bounded simulated annealing refinement.",
      [kernelNode("hill", "hill-climbing", { inputs: { candidates: featureSet(SMALL_BOUNDS) }, params: { iterations: 4, neighbors: 2 } }), kernelNode("anneal", "simulated-annealing", { params: { iterations: 4 } })],
      [edge("hill", "candidates", "anneal", "candidates")],
      { candidates: output("anneal", "candidates", "feature-set") }
    ),
    pipeline(
      "hybrid-search-genetic-cma",
      "Genetic search feeds CMA-ES using the shared feature-set candidate contract.",
      [kernelNode("genetic", "genetic-algorithm", { inputs: { candidates: featureSet(SMALL_BOUNDS) }, params: { populationSize: 4, generations: 2 } }), kernelNode("cma", "cma-es", { params: { populationSize: 4, generations: 2 } })],
      [edge("genetic", "candidates", "cma", "candidates")],
      { candidates: output("cma", "candidates", "feature-set") }
    ),
    pipeline(
      "hybrid-search-novelty-map",
      "Novelty search and MAP-Elites provide separate deterministic diversity-preserving candidate views.",
      [kernelNode("novelty", "novelty-search", { inputs: { candidates: featureSet(SMALL_BOUNDS) }, params: { iterations: 4, archiveCapacity: 16 } }), kernelNode("map", "map-elites", { inputs: { candidates: featureSet(SMALL_BOUNDS, 1) }, params: { iterations: 4, batchSize: 2 } })],
      [],
      { novelty: output("novelty", "candidates", "feature-set"), candidates: output("map", "candidates", "feature-set") }
    ),
    pipeline(
      "hybrid-search-cma-hill",
      "CMA-ES output is locally refined by hill climbing.",
      [kernelNode("cma", "cma-es", { inputs: { candidates: featureSet(SMALL_BOUNDS) }, params: { populationSize: 4, generations: 2 } }), kernelNode("hill", "hill-climbing", { params: { iterations: 4, neighbors: 2 } })],
      [edge("cma", "candidates", "hill", "candidates")],
      { candidates: output("hill", "candidates", "feature-set") }
    ),
    pipeline(
      "hybrid-qd-map-constrained",
      "MAP-Elites and constrained MAP-Elites provide separate deterministic archive views.",
      [kernelNode("map", "map-elites", { inputs: { candidates: featureSet(SMALL_BOUNDS) }, params: { iterations: 4, batchSize: 2 } }), kernelNode("constrained", "constrained-map-elites", { inputs: { candidates: featureSet(SMALL_BOUNDS, 1) }, params: { iterations: 4, batchSize: 2, maxGeneSum: 12 } })],
      [],
      { map: output("map", "candidates", "feature-set"), constrained: output("constrained", "candidates", "feature-set") }
    ),
    pipeline(
      "hybrid-qd-novelty-cma",
      "Novelty search and CMA-ME provide separate deterministic archive-aware optimization views.",
      [kernelNode("novelty", "novelty-search", { inputs: { candidates: featureSet(SMALL_BOUNDS) }, params: { iterations: 4, archiveCapacity: 16 } }), kernelNode("cma", "cma-me", { inputs: { candidates: featureSet(SMALL_BOUNDS, 1) }, params: { generations: 2, populationSize: 4 } })],
      [],
      { novelty: output("novelty", "candidates", "feature-set"), candidates: output("cma", "candidates", "feature-set") }
    ),
    pipeline(
      "hybrid-grammar-shape-map",
      "Shape grammar feature generation feeds a MAP-Elites archive.",
      [kernelNode("shape", "shape-grammar", { inputs: { features: featureSet(SMALL_BOUNDS) }, params: { steps: 1 } }), kernelNode("map", "map-elites", { params: { iterations: 4, batchSize: 2 } })],
      [edge("shape", "features", "map", "candidates")],
      { candidates: output("map", "candidates", "feature-set") }
    )
  ];
}

function mazeAndLearnedPipelines() {
  return [
    pipeline(
      "hybrid-maze-field-ensemble",
      "Maze layout and scalar terrain refinement remain separate typed outputs in one deterministic research pipeline.",
      [
        kernelNode("maze", "growing-tree", { inputs: { bounds: typed("region-bounds", SMALL_BOUNDS) }, params: { selection: "oldest" } }),
        kernelNode("field", "value-noise", { inputs: { bounds: typed("region-bounds", SMALL_BOUNDS) } }),
        kernelNode("warp", "domain-warp", { params: { amplitude: 1, frequency: 0.1, iterations: 1 } })
      ],
      [edge("field", "field", "warp", "field")],
      { maze: output("maze", "map", "tile-map"), terrain: output("warp", "field", "scalar-field") }
    ),
    pipeline(
      "hybrid-maze-geometry-ensemble",
      "Maze layout and a point network provide separate typed layout evidence for later geography gates.",
      [
        kernelNode("maze", "randomized-prim", { inputs: { bounds: typed("region-bounds", SMALL_BOUNDS) } }),
        kernelNode("points", "poisson-disk", { inputs: { bounds: typed("region-bounds", SMALL_BOUNDS) } }),
        kernelNode("network", "delaunay")
      ],
      [edge("points", "points", "network", "points")],
      { maze: output("maze", "map", "tile-map"), graph: output("network", "graph", "graph") }
    ),
    pipeline(
      "hybrid-learned-field-ensemble",
      "Markov-chain and n-gram learned experiments consume independent categorical-field views.",
      [
        kernelNode("markov", "markov-chain-pcg", { inputs: { field: categoricalField(SMALL_BOUNDS) } }),
        kernelNode("ngram", "n-gram-pcg", { inputs: { field: categoricalField(SMALL_BOUNDS, 1) } })
      ],
      [],
      { markov: output("markov", "map", "tile-map"), ngram: output("ngram", "map", "tile-map") }
    ),
    pipeline(
      "hybrid-learned-domain-ensemble",
      "PCGRL narrow and discrete diffusion consume separate tile-domain inputs for bounded learned-algorithm comparison.",
      [
        kernelNode("pcgrl", "pcgrl-narrow", { inputs: { domain: tileDomain(SMALL_BOUNDS) }, params: { steps: 1 } }),
        kernelNode("diffusion", "discrete-diffusion-pcg", { inputs: { domain: tileDomain(SMALL_BOUNDS, 1) }, params: { steps: 4 } })
      ],
      [],
      { pcgrl: output("pcgrl", "map", "tile-map"), diffusion: output("diffusion", "map", "tile-map") }
    )
  ];
}

export function createResearchKernelResources() {
  return RESEARCH_ALGORITHM_KINDS.map(kind => packKernel(kind, baseKernelId(kind)));
}

export function createResearchPresetResources() {
  return RESEARCH_PRESET_SPECS.map(spec => packKernel(spec.kind, spec.id, spec.params));
}

export function createResearchPipelineResources() {
  const resources = [
    ...fieldPipelines(),
    ...geometryPipelines(),
    ...constructivePipelines(),
    ...cellularPipelines(),
    ...grammarAndWfcPipelines(),
    ...searchPipelines(),
    ...mazeAndLearnedPipelines()
  ];
  const ids = new Set();
  for (const resource of resources) {
    if (ids.has(resource.id)) throw new Error(`Research pipeline IDが重複しています: ${resource.id}`);
    ids.add(resource.id);
  }
  if (resources.length < 32) throw new Error(`Research pipelineは32件以上必要です: ${resources.length}`);
  return resources;
}

export function createResearchPackResources() {
  return {
    algorithmKernels: [...createResearchKernelResources(), ...createResearchPresetResources()],
    algorithmPipelines: createResearchPipelineResources()
  };
}

export function createResearchManifest(resources = createResearchPackResources()) {
  return {
    api: "3.0",
    kind: "map-visual",
    id: RESEARCH_PACK_ID,
    name: "WorldGen 4.5 Research Algorithms",
    version: RESEARCH_PACK_VERSION,
    author: "Yu Sokai Action",
    description: "Declarative WorldGen 4.5 algorithm kernel research pack with deterministic presets and typed hybrid pipelines.",
    minimumRuntime: RESEARCH_PACK_RUNTIME,
    features: [...RESEARCH_PACK_FEATURES],
    usePolicy: "self-only",
    content: {
      algorithmKernels: ["algorithms/kernels/catalog.json", "algorithms/kernels/presets.json"],
      algorithmPipelines: "algorithms/pipelines/catalog.json"
    },
    exports: {
      algorithmKernel: resources.algorithmKernels.map(resource => resource.id),
      algorithmPipeline: resources.algorithmPipelines.map(resource => resource.id)
    }
  };
}

async function folderEntries(root, relative = "") {
  const entries = [];
  for (const entry of await readdir(path.join(root, relative), { withFileTypes: true })) {
    const child = path.join(relative, entry.name);
    if (entry.isDirectory()) entries.push(...await folderEntries(root, child));
    else if (child === "manifest.json" || child.endsWith(".json")) entries.push([child.replaceAll("\\", "/"), await readFile(path.join(root, child))]);
  }
  return entries;
}

function json(value) {
  return `${JSON.stringify(value, null, 2)}\n`;
}

export async function buildResearchPack() {
  const resources = createResearchPackResources();
  const manifest = createResearchManifest(resources);
  await mkdir(path.join(RESEARCH_PACK_ROOT, "algorithms", "kernels"), { recursive: true });
  await mkdir(path.join(RESEARCH_PACK_ROOT, "algorithms", "pipelines"), { recursive: true });
  await writeFile(path.join(RESEARCH_PACK_ROOT, "manifest.json"), json(manifest), "utf8");
  await writeFile(path.join(RESEARCH_PACK_ROOT, "algorithms", "kernels", "catalog.json"), json(resources.algorithmKernels.filter(resource => !resource.id.startsWith("preset-"))), "utf8");
  await writeFile(path.join(RESEARCH_PACK_ROOT, "algorithms", "kernels", "presets.json"), json(resources.algorithmKernels.filter(resource => resource.id.startsWith("preset-"))), "utf8");
  await writeFile(path.join(RESEARCH_PACK_ROOT, "algorithms", "pipelines", "catalog.json"), json(resources.algorithmPipelines), "utf8");
  const entries = await folderEntries(RESEARCH_PACK_ROOT);
  const bytes = deterministicStoredZip(entries);
  await mkdir(RESEARCH_PACK_DIST, { recursive: true });
  await writeFile(RESEARCH_PACK_ARCHIVE, bytes);
  const archive = await readMod3Zip({ name: path.basename(RESEARCH_PACK_ARCHIVE), size: bytes.length, arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) });
  const archiveEntries = archive.list();
  archive.dispose();
  if (archiveEntries.length !== entries.length) throw new Error("Research pack ZIP entry count mismatch");
  return {
    root: RESEARCH_PACK_ROOT,
    archive: RESEARCH_PACK_ARCHIVE,
    bytes: bytes.length,
    entries: entries.length,
    kernels: resources.algorithmKernels.length,
    baseKernels: RESEARCH_ALGORITHM_KINDS.length,
    presets: RESEARCH_PRESET_SPECS.length,
    pipelines: resources.algorithmPipelines.length,
    manifest,
    sha256Input: bytes
  };
}

export function researchPackFamilyCounts() {
  return Object.fromEntries(RESEARCH_ALGORITHM_FAMILIES.map(family => [family, RESEARCH_ALGORITHM_KINDS.filter(kind => RESEARCH_ALGORITHM_FAMILY_BY_KIND[kind] === family).length]));
}

export function researchPackResourceFamily(resource) {
  return researchAlgorithmFamily(resource.kind);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = await buildResearchPack();
  console.log(JSON.stringify({ ...result, sha256Input: undefined }, null, 2));
}
