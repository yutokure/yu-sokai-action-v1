#!/usr/bin/env node
// WG45-PSC build step: committed E1 / E2 build-time stamp → canonical
// materialized stamp artifact (worldgen45-psc-materialized-stamp-v1).
//
// This runs at build time only and reads committed stamp files; it never
// executes a Pipeline, kernel or adapter (the Raw evidence already exists in
// the stamp file and stays there).  The output is a finite local raster of
// interpreted semantic roles (floor / wall) plus provenance and a content
// hash, which is all the runtime consumer (src/worldgen45/pipeline-stamp-
// consumer.js) ever sees.
//
// Semantic roles come from the host WG45-PGI projection
// (normalizePipelineGameplayProjection / projectPipelineGameplayOutput):
//   * E2 stamps carry a reviewed projection block.  The build step re-derives
//     it from the stamp's own Raw (or authoring-converter interpretation) and
//     requires it to equal the committed projected raster bit for bit.
//   * E1 stamps carry Raw only.  A binary-mask stamp needs an explicit
//     value → role table in the materialization spec (recorded as origin
//     "materialization-spec").  A stamp without a cell raster (PL21
//     region-set) cannot be materialized and fails closed.
//
// The MME patch limit (256 cells) is smaller than every full E1 / E2 stamp
// except one, so the spec names an explicit build-time window
// (worldgen45-psc-build-window-v1, local stamp coordinates).  This is a
// recorded, content-hashed build selection, not a runtime crop: at runtime a
// stamp that does not fit its patch fails closed.
//
//   node tools/worldgen45-psc-materialize.mjs --write   regenerate fixture artifacts
//   node tools/worldgen45-psc-materialize.mjs --check   verify committed bytes
import fs from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { normalizePipelineGameplayProjection, projectPipelineGameplayOutput, WORLDGEN45_PIPELINE_GAMEPLAY_PROJECTION_VERSION } from "../src/worldgen45/pipeline-gameplay-projection.js";
import {
  WORLDGEN45_PSC_ARTIFACT_SCHEMA, WORLDGEN45_PSC_BUILD_WINDOW_POLICY, WORLDGEN45_PSC_ENCODINGS, WORLDGEN45_PSC_SEMANTIC_PROJECTION_VERSION,
  WORLDGEN45_PSC_STAMP_VERSION, materializedStampContentHash, preflightMaterializedStamp
} from "../src/worldgen45/pipeline-stamp-consumer.js";
import { WORLDGEN45_RUNTIME_VERSION } from "../src/mods3/constants.js";
import { PSC_FIXTURE_SPECS } from "./worldgen45-psc-fixture.mjs";

export const PSC_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const PSC_STAMP_DIRECTORY = "authoring/mme/pipelines/stamps";
export const PSC_ARTIFACT_DIRECTORY = "authoring/mme/pipelines/materialized";
export const PSC_GENERATOR = "tools/worldgen45-psc-materialize.mjs";
const ENCODING = WORLDGEN45_PSC_ENCODINGS[0];
const SEMANTIC_VALUES = Object.freeze({ 0: "wall", 1: "floor" });

const sha256 = value => createHash("sha256").update(value).digest("hex");

export function stampFileFor(pipelineId) {
  return `${PSC_STAMP_DIRECTORY}/${pipelineId.toLowerCase()}.stamps.json`;
}

export async function readStampFile(pipelineId, root = PSC_ROOT) {
  const file = stampFileFor(pipelineId);
  const bytes = await fs.readFile(path.join(root, file));
  return { file, bytes, sha256: sha256(bytes), document: JSON.parse(bytes.toString("utf8")) };
}

function decodeRows(rows, width, height, encoding, label) {
  if (!Array.isArray(rows) || rows.length !== height || rows.some(row => typeof row !== "string" || row.length !== width)) {
    throw new Error(`${label}: ${encoding} rows do not match ${width}x${height}`);
  }
  const digits = encoding === "rows-hex-v1" ? /^[0-9a-f]$/ : encoding === "rows-01-v1" ? /^[01]$/ : null;
  if (!digits) throw new Error(`${label}: encoding ${encoding} has no cell raster`);
  const data = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const char = rows[y][x];
    if (!digits.test(char)) throw new Error(`${label}: invalid ${encoding} cell ${JSON.stringify(char)} at ${x},${y}`);
    data[y * width + x] = Number.parseInt(char, 16);
  }
  return data;
}

const typed = (type, bounds, data) => ({ type, value: { bounds: { ...bounds }, width: bounds.width, height: bounds.height, data } });

// Returns the full-stamp projected role raster (1 = floor, 0 = wall) and how
// it was obtained.  Throws (fail closed) when the stamp has no cell raster or
// its committed projection cannot be reproduced.
export function stampSemanticRaster(document, stampId, spec = {}) {
  const pipelineId = document.pipeline.id;
  const stamp = document.stamps.find(row => row.id === stampId);
  const label = `${pipelineId} stamp ${stampId}`;
  if (!stamp) throw new Error(`${label}: stamp instance is missing`);
  const { bounds } = stamp;
  if (stamp.projection) {
    if (spec.projection) throw new Error(`${label}: the stamp carries its own reviewed projection; a spec projection is not allowed`);
    const policy = normalizePipelineGameplayProjection({
      version: WORLDGEN45_PIPELINE_GAMEPLAY_PROJECTION_VERSION,
      ...stamp.projection.policy,
      boundsAuthority: "execution-bounds",
      materialBinding: "host-semantic-projection"
    }, `${label}.projection.policy`);
    const source = stamp.interpretation
      ? typed("tile-map", bounds, decodeRows(stamp.interpretation.data, bounds.width, bounds.height, stamp.interpretation.encoding, `${label}.interpretation`))
      : typed(stamp.outputType, bounds, decodeRows(stamp.raw.data, bounds.width, bounds.height, stamp.raw.encoding, `${label}.raw`));
    if (source.type !== policy.kind) throw new Error(`${label}: projection kind ${policy.kind} does not match ${source.type}`);
    const projected = projectPipelineGameplayOutput(policy, source, bounds, `${label}.projection`);
    const committed = decodeRows(stamp.projection.data, bounds.width, bounds.height, stamp.projection.encoding, `${label}.projection`);
    if (Buffer.compare(Buffer.from(committed), Buffer.from(projected.raster.data)) !== 0) {
      throw new Error(`${label}: re-derived projection differs from the committed projected raster`);
    }
    return {
      raster: projected.raster.data,
      bounds,
      stamp,
      projection: { origin: "stamp-projection", output: policy.output, kind: policy.kind, values: { ...policy.values }, converterVersion: stamp.interpretation?.version || null },
      hashes: { rawOutputHash: stamp.raw.outputHash, interpretationOutputHash: stamp.interpretation?.outputHash || null, projectedHash: stamp.projection.projectedHash }
    };
  }
  if (stamp.encoding !== "rows-01-v1" || stamp.outputType !== "binary-mask") {
    throw new Error(`${label}: ${stamp.outputType} (${stamp.encoding}) has no cell raster; a materialized stamp cannot be derived (fail closed)`);
  }
  if (!spec.projection) throw new Error(`${label}: the stamp has no reviewed projection; the materialization spec must declare an explicit value → role table`);
  const policy = normalizePipelineGameplayProjection({
    version: WORLDGEN45_PIPELINE_GAMEPLAY_PROJECTION_VERSION,
    output: document.output.name,
    kind: "binary-mask",
    values: spec.projection.values,
    boundsAuthority: "execution-bounds",
    materialBinding: "host-semantic-projection"
  }, `${label}.spec.projection`);
  const projected = projectPipelineGameplayOutput(policy, typed("binary-mask", bounds, decodeRows(stamp.data, bounds.width, bounds.height, stamp.encoding, `${label}.raw`)), bounds, `${label}.spec.projection`);
  return {
    raster: projected.raster.data,
    bounds,
    stamp,
    projection: { origin: "materialization-spec", output: policy.output, kind: policy.kind, values: { ...policy.values }, converterVersion: null },
    hashes: { rawOutputHash: stamp.outputHash, interpretationOutputHash: null, projectedHash: null }
  };
}

function normalizeWindow(window, bounds, label) {
  const keys = ["x", "y", "width", "height"];
  if (!window || typeof window !== "object" || Object.keys(window).sort().join() !== [...keys].sort().join() || !keys.every(key => Number.isSafeInteger(window[key]))) {
    throw new Error(`${label}: window must be {x, y, width, height} integers (local stamp coordinates)`);
  }
  if (window.x < 0 || window.y < 0 || window.width < 1 || window.height < 1 || window.x + window.width > bounds.width || window.y + window.height > bounds.height) {
    throw new Error(`${label}: window ${JSON.stringify(window)} is outside the ${bounds.width}x${bounds.height} stamp`);
  }
  return { x: window.x, y: window.y, width: window.width, height: window.height };
}

// Builds one canonical artifact.  spec = { artifactId, pipelineId, stampId,
// window, projection? }.
export function materializeStamp(stampFile, spec) {
  const { document } = stampFile;
  if (document.pipeline.id !== spec.pipelineId) throw new Error(`stamp file ${stampFile.file} is not ${spec.pipelineId}`);
  if (document.execution?.location !== "build-time") throw new Error(`${spec.pipelineId} is not a build-time Pipeline stamp`);
  if (!/^[a-f0-9]{64}$/.test(document.execution?.definitionHash || "")) throw new Error(`${spec.pipelineId}: stamp has no host definition hash`);
  const semantic = stampSemanticRaster(document, spec.stampId, spec);
  const window = normalizeWindow(spec.window, semantic.bounds, `${spec.pipelineId} stamp ${spec.stampId}`);
  const cells = Array.from({ length: window.height }, (_, y) => Array.from({ length: window.width }, (_, x) => (semantic.raster[(window.y + y) * semantic.bounds.width + window.x + x] ? "1" : "0")).join(""));
  const artifact = {
    schemaVersion: WORLDGEN45_PSC_ARTIFACT_SCHEMA,
    stampVersion: WORLDGEN45_PSC_STAMP_VERSION,
    artifactId: spec.artifactId,
    sourcePipelineId: document.pipeline.id,
    sourcePipelineDefinitionHash: document.execution.definitionHash,
    sourceArtifactHash: stampFile.sha256,
    sourceStampId: spec.stampId,
    sourceSeed: semantic.stamp.sourceSeed,
    sourceBounds: { ...semantic.bounds },
    sourceWindow: window,
    width: window.width,
    height: window.height,
    encoding: ENCODING,
    semanticValues: { ...SEMANTIC_VALUES },
    cells,
    semanticProjection: {
      version: WORLDGEN45_PSC_SEMANTIC_PROJECTION_VERSION,
      hostProjectionVersion: WORLDGEN45_PIPELINE_GAMEPLAY_PROJECTION_VERSION,
      ...semantic.projection
    },
    provenance: {
      generator: PSC_GENERATOR,
      stampFile: stampFile.file,
      stampSchemaVersion: document.schemaVersion,
      qualifiedPipelineId: document.pipeline.qualifiedPipelineId,
      structureClass: document.pipeline.structureClass,
      sourceOutputType: semantic.stamp.outputType,
      rawOutputHash: semantic.hashes.rawOutputHash,
      interpretationOutputHash: semantic.hashes.interpretationOutputHash,
      projectedHash: semantic.hashes.projectedHash,
      windowPolicy: WORLDGEN45_PSC_BUILD_WINDOW_POLICY,
      hostRuntime: WORLDGEN45_RUNTIME_VERSION
    }
  };
  artifact.contentHash = materializedStampContentHash(artifact);
  preflightMaterializedStamp(artifact);
  return artifact;
}

export const artifactFile = artifactId => `${PSC_ARTIFACT_DIRECTORY}/${artifactId}.psc.json`;
export const artifactBytes = artifact => `${JSON.stringify(artifact, null, 2)}\n`;

export async function materializeSpecs(specs, root = PSC_ROOT) {
  const files = new Map();
  const artifacts = [];
  for (const spec of specs) {
    if (!files.has(spec.pipelineId)) files.set(spec.pipelineId, await readStampFile(spec.pipelineId, root));
    artifacts.push(materializeStamp(files.get(spec.pipelineId), spec));
  }
  return artifacts;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const mode = process.argv[2];
  if (!["--write", "--check"].includes(mode)) throw new Error("usage: worldgen45-psc-materialize.mjs --write | --check");
  const artifacts = await materializeSpecs(PSC_FIXTURE_SPECS);
  let mismatches = 0;
  for (const artifact of artifacts) {
    const file = artifactFile(artifact.artifactId);
    const target = path.join(PSC_ROOT, file);
    if (mode === "--write") {
      await fs.mkdir(path.dirname(target), { recursive: true });
      await fs.writeFile(target, artifactBytes(artifact));
      process.stdout.write(`${artifact.artifactId}: wrote ${file} (${artifact.contentHash.slice(0, 12)})\n`);
    } else {
      const committed = await fs.readFile(target, "utf8").catch(() => null);
      if (committed !== artifactBytes(artifact)) { mismatches++; process.stdout.write(`${artifact.artifactId}: ${file} differs from a fresh deterministic build\n`); }
      else process.stdout.write(`${artifact.artifactId}: ${file} reproduces byte-identically\n`);
    }
  }
  if (mismatches) process.exit(1);
}
