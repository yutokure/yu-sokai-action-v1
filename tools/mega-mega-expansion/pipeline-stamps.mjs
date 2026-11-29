// MME E1: bounded build-time stamp processing for authoring Pipelines.
//
// A Pipeline whose computed executionClass is build-time (executionProfile:
// e.g. DLA / erosion under the Master Plan performance policy, a
// non-projectable output, an authored typed input) is never run by a
// gameplay route (no gameplayProjection; the Gate W catalog and the B1
// compiler reject it). Instead this tool executes it at build time through
// the same host route as every library Pipeline (MOD3 lab pack →
// Mod3Runtime.executeWorldgen45Pipeline, Raw mode, authored work / memory /
// output budgets, Gate R bridge bounds only) on the fixed stamp specs
// declared in the library (`buildStamp.stamps`: bounds + source seed), and
// writes one deterministic stamp artifact per Pipeline with full provenance:
// algorithm kinds / contract hashes / implementation hashes, host definition
// hash, inputs, params, budget and measured usage, source seed, bounds,
// output hash, intended consumer and runtime use.
//
// Stamps are static authoring data: nothing here (or anywhere in the host)
// re-runs the heavy kernel at gameplay time. Measured wall-clock cost is not
// written into the stamp (it is not deterministic); audit-e1 records it.
//
//   node tools/mega-mega-expansion/pipeline-stamps.mjs --write   (re)generate
//   node tools/mega-mega-expansion/pipeline-stamps.mjs --check   verify committed bytes
import fs from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import { RESEARCH_ALGORITHM_DEFINITIONS } from "../../src/worldgen45/research-algorithm-pack.js";
import { WORLDGEN45_RUNTIME_VERSION } from "../../src/mods3/constants.js";
import { hash } from "./metric-utils.mjs";
import { normalizePipelineGameplayProjection, projectPipelineGameplayOutput } from "../../src/worldgen45/pipeline-gameplay-projection.js";
import {
  E2_1_LIBRARY_FIXES, EXECUTION_REASONS, HOST_KERNEL_PACK, ROOT, STAMP_SCHEMA, classifyPipeline, compiledLabPipeline, executeLabPipeline, executionProfile, kernelResourceId,
  loadPipelineLab, loadPipelineLibrary, qualifiedPipelineId, rasterHash, rasterMetrics, rasterOf, rawOutputMetrics, regionSetMetrics, toHostPipeline, typedOutputHash
} from "./pipeline-library.mjs";
import { CONVERTER_VERSION, interpretOutput as interpretGrammarOutput, tileDomainFidelity } from "./grammar-converter.mjs";
import { CATEGORICAL_CONVERTER_FILE, CATEGORICAL_CONVERTER_VERSION, encodeCategoricalLabels, interpretCategoricalOutput, isCategoricalConverter } from "./categorical-converter.mjs";

const fileSha = async file => createHash("sha256").update(await fs.readFile(path.join(ROOT, file))).digest("hex");

// Host implementation file of every kind an E1 authoring Pipeline uses.
export const STAMP_IMPLEMENTATION_FILES = Object.freeze({
  "diffusion-limited-aggregation": "src/worldgen45/cellular-algorithms.js",
  "morphological-growth": "src/worldgen45/cellular-algorithms.js",
  "simplex-noise": "src/worldgen45/field-terrain-algorithms.js",
  "thermal-erosion": "src/worldgen45/field-terrain-algorithms.js",
  "diamond-square": "src/worldgen45/field-terrain-algorithms.js",
  "hydraulic-erosion": "src/worldgen45/field-terrain-algorithms.js",
  "field-threshold": "src/worldgen45/algorithm-adapters.js",
  "mask-invert": "src/worldgen45/algorithm-adapters.js",
  "mask-to-regions": "src/worldgen45/algorithm-adapters.js",
  // E2 kinds
  "poisson-disk": "src/worldgen45/foundational-algorithms.js",
  delaunay: "src/worldgen45/foundational-algorithms.js",
  "minimum-spanning-tree": "src/worldgen45/foundational-algorithms.js",
  "weighted-bsp": "src/worldgen45/constructive-algorithms.js",
  "relative-neighborhood-graph": "src/worldgen45/geometry-network-algorithms.js",
  "graph-grammar": "src/worldgen45/grammar-constraint-algorithms.js",
  "shape-grammar": "src/worldgen45/grammar-constraint-algorithms.js",
  "l-system": "src/worldgen45/grammar-constraint-algorithms.js",
  "stochastic-l-system": "src/worldgen45/grammar-constraint-algorithms.js",
  "model-synthesis": "src/worldgen45/grammar-constraint-algorithms.js",
  "mixed-integer-repair": "src/worldgen45/grammar-constraint-algorithms.js",
  "sat-style-constraint": "src/worldgen45/grammar-constraint-algorithms.js",
  "asp-style-constraint": "src/worldgen45/grammar-constraint-algorithms.js",
  "wfc-simple-tiled": "src/worldgen45/foundational-algorithms.js",
  "wfc-overlapping": "src/worldgen45/wfc-algorithms.js",
  "wfc-nested": "src/worldgen45/wfc-algorithms.js",
  "wfc-boundary-conditioned": "src/worldgen45/wfc-algorithms.js",
  "bounds-to-tile-domain": "src/worldgen45/algorithm-adapters.js",
  "rooms-to-centroids": "src/worldgen45/algorithm-adapters.js",
  "graph-to-paths": "src/worldgen45/algorithm-adapters.js",
  "paths-to-mask-v2": "src/worldgen45/algorithm-adapters.js",
  // E3 kinds
  "reaction-diffusion": "src/worldgen45/cellular-algorithms.js",
  "ridged-multifractal": "src/worldgen45/field-terrain-algorithms.js",
  "midpoint-displacement": "src/worldgen45/field-terrain-algorithms.js",
  "fault-formation": "src/worldgen45/field-terrain-algorithms.js",
  voronoi: "src/worldgen45/geometry-network-algorithms.js",
  "weighted-voronoi": "src/worldgen45/geometry-network-algorithms.js",
  "mask-difference": "src/worldgen45/algorithm-adapters.js"
});
export const CONVERTER_FILE = "tools/mega-mega-expansion/grammar-converter.mjs";

// Which authoring converter interprets a stamp: the E2 grammar / solver
// converter, or (E3) the categorical projection converter. Each stamp records
// the file, version and sha256 of the converter that actually ran.
export function converterFor(interpretation) {
  return interpretation && isCategoricalConverter(interpretation.converter)
    ? { file: CATEGORICAL_CONVERTER_FILE, version: CATEGORICAL_CONVERTER_VERSION, interpret: interpretCategoricalOutput }
    : { file: CONVERTER_FILE, version: CONVERTER_VERSION, interpret: interpretGrammarOutput };
}
export function interpretOutput(interpretation, output, bounds) {
  return converterFor(interpretation).interpret(interpretation, output, bounds);
}

// E2 encodings: rows-hex-v1 keeps every tile value (0..15, one hex digit per
// cell); symbols-v1 / feature-items-v1 / assignments-v1 keep the typed Raw
// value itself.
export function encodeE2Output(output) {
  // E3: categorical labels that do not fit one hex digit (voronoi site
  // hashes) keep their exact values in a label table.
  if (output.type === "categorical-field" && Array.from(output.value.data).some(value => Number(value) > 15)) return encodeCategoricalLabels(output);
  if (output.value.data) {
    const { width, height, data } = output.value;
    return { encoding: "rows-hex-v1", data: Array.from({ length: height }, (_, y) => Array.from(data.subarray(y * width, (y + 1) * width), value => {
      const number = Number(value);
      if (!Number.isInteger(number) || number < 0 || number > 15) throw new Error(`rows-hex-v1 cannot encode ${value}`);
      return number.toString(16);
    }).join("")) };
  }
  if (output.type === "symbol-sequence") return { encoding: "symbols-v1", data: output.value.symbols.join("") };
  if (output.type === "feature-set") return { encoding: "feature-items-v1", data: output.value.items.map(item => ({ id: item.id, bounds: { ...item.bounds }, ...(item.grammarParent ? { grammarParent: item.grammarParent } : {}) })) };
  if (output.type === "constraint-domain") return { encoding: "assignments-v1", data: output.value.assignments.map(row => ({ id: row.id, value: row.value })) };
  throw new Error(`no E2 stamp encoding for ${output.type}`);
}
export function decodeHexRows(rows) {
  return Uint8Array.from(rows.join(""), char => Number.parseInt(char, 16));
}

// Raw → (authoring interpretation) → host WG45-PGI projection, recorded as
// separate evidence blocks of one stamp.
export function stampPlayableEvidence(entry, output, bounds) {
  const stamp = entry.buildStamp;
  if (!stamp.projection) return {};
  let target = output, interpretation;
  if (stamp.interpretation) {
    const interpreted = interpretOutput(stamp.interpretation, output, bounds);
    target = interpreted.map;
    interpretation = { converter: interpreted.converter, version: interpreted.version, counts: interpreted.counts, outputHash: typedOutputHash(target), ...encodeE2Output(target) };
  }
  const policy = normalizePipelineGameplayProjection(stamp.projection.policy, `${entry.id}.buildStamp.projection.policy`);
  const projected = projectPipelineGameplayOutput(policy, target, bounds, `${entry.id}.buildStamp.projection`);
  const raster = projected.raster;
  return {
    ...(interpretation ? { interpretation } : {}),
    projection: {
      policy: { output: policy.output, kind: policy.kind, values: policy.values },
      evidence: { ...projected.evidence },
      projectedHash: rasterHash(raster),
      metrics: rasterMetrics(raster),
      encoding: "rows-01-v1",
      data: Array.from({ length: raster.height }, (_, y) => Array.from(raster.data.subarray(y * raster.width, (y + 1) * raster.width), value => (value ? "1" : "0")).join(""))
    }
  };
}

export const stampEncoding = type => (type === "region-set" ? "region-items-v1" : "rows-01-v1");

// rows-01-v1: one string per row (y ascending from bounds.y), "1" = output 1.
export function encodeStampOutput(output) {
  if (output.type === "region-set") return output.value.items.map(item => ({ id: item.id, bounds: { ...item.bounds }, area: item.area }));
  const { width, height, data } = output.value;
  return Array.from({ length: height }, (_, y) => Array.from(data.subarray(y * width, (y + 1) * width), value => (Number(value) > 0 ? "1" : "0")).join(""));
}

export function decodeStampRows(rows) {
  return Uint8Array.from(rows.join(""), char => (char === "1" ? 1 : 0));
}

async function packVersion() {
  return JSON.parse(await fs.readFile(path.join(ROOT, "mods", HOST_KERNEL_PACK, "manifest.json"), "utf8")).version;
}

// Builds the stamp document for one authoring Pipeline through the lab.
export async function buildStampDocument(lab, entry) {
  const classification = classifyPipeline(entry);
  if (classification.executionClass !== "build-time") throw new Error(`${entry.id} is not a build-time Pipeline (${classification.executionClass})`);
  const prepared = compiledLabPipeline(lab.runtime, entry);
  const version = await packVersion();
  const algorithms = [];
  for (const node of entry.nodes) {
    const kind = node.kernel || node.adapter;
    const file = STAMP_IMPLEMENTATION_FILES[kind];
    if (!file) throw new Error(`${entry.id}.${node.id}: no implementation file recorded for ${kind}`);
    algorithms.push({
      node: node.id,
      kind,
      nodeType: node.kernel ? "kernel" : "adapter",
      ...(node.kernel ? { kernelResource: kernelResourceId(kind), hostPack: `${HOST_KERNEL_PACK}@${version}`, costClass: RESEARCH_ALGORITHM_DEFINITIONS[kind].costClass, contractHash: hash(RESEARCH_ALGORITHM_DEFINITIONS[kind]) } : {}),
      implementation: { file, sha256: await fileSha(file) },
      params: structuredClone(node.params || {})
    });
  }
  const e2 = !["E0", "E1"].includes(entry.gate);
  const stamps = [];
  for (const spec of entry.buildStamp.stamps) {
    const run = executeLabPipeline(lab.runtime, entry, { bounds: spec.bounds, seed: spec.seed }, prepared);
    const output = run.output;
    if (e2) {
      assertRawFidelity(entry, output, spec);
      const encoded = encodeE2Output(output);
      stamps.push({
        id: spec.id,
        bounds: { ...spec.bounds },
        sourceSeed: spec.seed,
        outputType: output.type,
        raw: { outputHash: typedOutputHash(output), metrics: rawOutputMetrics(output, spec.bounds), ...(output.value.data && encoded.encoding !== "categorical-labels-v1" ? { valueCensus: valueCensus(output.value.data) } : {}), hostMetadata: hostMetadata(output), ...encoded },
        budgetUsage: Object.fromEntries(Object.entries(run.result.budget.usage).filter(([, value]) => value > 0)),
        nodeOrder: [...run.result.nodeOrder],
        ...stampPlayableEvidence(entry, output, spec.bounds)
      });
      continue;
    }
    const metrics = output.value.data ? rasterMetrics(rasterOf(output)) : regionSetMetrics(output, spec.bounds);
    stamps.push({
      id: spec.id,
      bounds: { ...spec.bounds },
      sourceSeed: spec.seed,
      outputType: output.type,
      encoding: stampEncoding(output.type),
      outputHash: typedOutputHash(output),
      metrics,
      budgetUsage: Object.fromEntries(Object.entries(run.result.budget.usage).filter(([, value]) => value > 0)),
      nodeOrder: [...run.result.nodeOrder],
      data: encodeStampOutput(output)
    });
  }
  const { basis } = executionProfile(entry);
  return {
    schemaVersion: STAMP_SCHEMA,
    pipeline: {
      id: entry.id, gate: entry.gate, planComposition: entry.planComposition, useCase: entry.useCase, intent: entry.intent,
      qualifiedPipelineId: qualifiedPipelineId(entry.id),
      structureClass: classification.structureClass, kernelKinds: classification.kernelKinds
    },
    execution: {
      location: classification.executionClass,
      reasons: classification.executionReasons.map(code => ({ code, basis: basis[code], contract: EXECUTION_REASONS[code] })),
      generator: "tools/mega-mega-expansion/pipeline-stamps.mjs",
      route: "MOD3 lab pack → Mod3Runtime.executeWorldgen45Pipeline (algorithmMode raw)",
      hostRuntime: WORLDGEN45_RUNTIME_VERSION,
      definitionHash: prepared.compiled.definitionHash,
      resourceHash: hash(toHostPipeline(entry))
    },
    algorithms,
    graph: { nodes: entry.nodes.map(node => `${node.id}:${node.kernel ? `kernel/${node.kernel}` : `adapter/${node.adapter}`}`), edges: entry.edges.map(edge => `${edge.from}->${edge.to}`) },
    inputs: structuredClone(entry.externalInputs),
    ...(e2 ? {
      authoredInputs: structuredClone(entry.authoredInputs || []),
      converter: entry.buildStamp.interpretation || entry.authoredInputs ? { file: converterFor(entry.buildStamp.interpretation).file, version: converterFor(entry.buildStamp.interpretation).version, sha256: await fileSha(converterFor(entry.buildStamp.interpretation).file), interpretation: structuredClone(entry.buildStamp.interpretation || null) } : null,
      projection: entry.buildStamp.projection ? structuredClone(entry.buildStamp.projection) : null,
      evidenceSeparation: "raw = typed Pipeline output; interpretation = authoring converter output; projection = host WG45-PGI floor/wall raster"
    } : {}),
    output: { ...entry.output, semantics: entry.outputSemantics },
    budget: structuredClone(entry.budget),
    intendedConsumer: entry.buildStamp.intendedConsumer,
    runtimeUse: entry.buildStamp.runtimeUse,
    runtimeConsumerAvailable: false,
    stamps
  };
}

function valueCensus(data) {
  const census = {};
  for (const value of data) census[String(value)] = (census[String(value)] || 0) + 1;
  return Object.fromEntries(Object.entries(census).sort(([left], [right]) => Number(left) - Number(right)));
}

// Deterministic host solver / grammar metadata kept with the Raw stamp (search
// work, truncation, rewrite counts). Memory estimates are kept; nothing
// time-dependent is.
const HOST_METADATA_KEYS = ["algorithm", "rewriteCounts", "steps", "iterations", "count", "symbolsExpanded", "randomDraws", "visitedNodes", "candidateEvaluations", "prunedBranches", "bestScore", "searchComplete", "optimal", "truncated", "backtrackCount", "rollbackCount", "patternCount", "solveRule", "memoryEstimateBytes", "levels"];
function hostMetadata(output) {
  return Object.fromEntries(HOST_METADATA_KEYS.filter(key => output.value[key] !== undefined).map(key => [key, structuredClone(output.value[key])]));
}

// E2.1 fail-closed guard: a WFC / model-synthesis stamp whose Raw breaks the
// authored rule table it was built from (adjacency, inner adjacency, boundary
// allowed sets) is never written. The host wfc-overlapping training-sample
// completion relaxes an empty allowed set to every tile (host behaviour,
// recorded by E2.1), so the authored table is re-checked here.
export function assertRawFidelity(entry, output, spec) {
  const binding = (entry.authoredInputs || []).find(row => row.constructor === "bounds-tile-domain-model");
  if (!binding || output.type !== "tile-map") return null;
  const fidelity = tileDomainFidelity(binding.spec, output);
  if (!fidelity.faithful) throw new Error(`${entry.id} stamp ${spec.id}: Raw breaks the authored rule table (${fidelity.adjacencyViolations} adjacency / ${fidelity.boundaryViolations} boundary violations); stamp not written (fail closed)`);
  return fidelity;
}

export const stampBytes = document => `${JSON.stringify(document, null, 2)}\n`;

// E-REVIEW-FIX changed only classification provenance in the stamp documents
// (schema v1 → v2: pipeline.classification removed, execution.reason →
// execution.reasons). This view drops exactly those fields, so a v1 and a v2
// document of the same Pipeline compare equal iff every Raw /
// interpretation / projection block, algorithm, input, budget and hash is
// unchanged.
export function withoutMigratedProvenance(document) {
  const copy = structuredClone(document);
  delete copy.schemaVersion;
  delete copy.pipeline.classification;
  delete copy.execution.reason;
  delete copy.execution.reasons;
  return copy;
}

// E2.1 changed the authoring converter (v1 → v2: fail-closed turtle symbols
// and feature geometry) and recorded authoring-data fixes
// (E2_1_LIBRARY_FIXES). Converter file hash / version and those exact fix
// values are the only stamp bytes E2.1 may change; this view removes them on
// top of withoutMigratedProvenance, so every Raw / interpretation /
// projection data block must still equal the earlier commit.
export function withoutE21Provenance(document) {
  const copy = withoutMigratedProvenance(document);
  if (copy.converter) {
    delete copy.converter.sha256;
    delete copy.converter.version;
    for (const fix of E2_1_LIBRARY_FIXES.filter(row => row.id === copy.pipeline.id && row.path[0] === "buildStamp" && row.path[1] === "interpretation")) {
      const parent = fix.path.slice(2, -1).reduce((node, key) => node?.[key], copy.converter.interpretation);
      const key = fix.path[fix.path.length - 1];
      if (parent && parent[key] === fix.value) delete parent[key];
    }
  }
  for (const stamp of copy.stamps || []) if (stamp.interpretation) delete stamp.interpretation.version;
  return copy;
}

export async function buildAllStamps({ entries } = {}) {
  const list = entries || (await loadPipelineLibrary()).pipelines.filter(entry => classifyPipeline(entry).executionClass === "build-time");
  const lab = await loadPipelineLab(list);
  try {
    const documents = new Map();
    for (const entry of list) documents.set(entry.id, { file: entry.buildStamp.artifact, document: await buildStampDocument(lab, entry) });
    return documents;
  } finally {
    lab.dispose();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const mode = process.argv[2];
  if (!["--write", "--check"].includes(mode)) throw new Error("usage: pipeline-stamps.mjs --write | --check");
  const documents = await buildAllStamps();
  let mismatches = 0;
  for (const [id, { file, document }] of documents) {
    const bytes = stampBytes(document);
    const target = path.join(ROOT, file);
    if (mode === "--write") {
      await fs.mkdir(path.dirname(target), { recursive: true });
      await fs.writeFile(target, bytes);
      process.stdout.write(`${id}: wrote ${file} (${document.stamps.map(stamp => `${stamp.id} ${(stamp.outputHash || stamp.raw.outputHash).slice(0, 12)}`).join(", ")})\n`);
    } else {
      const committed = await fs.readFile(target, "utf8").catch(() => null);
      if (committed !== bytes) { mismatches++; process.stdout.write(`${id}: ${file} differs from a fresh deterministic build\n`); }
      else process.stdout.write(`${id}: ${file} reproduces byte-identically\n`);
    }
  }
  if (mismatches) process.exit(1);
}
