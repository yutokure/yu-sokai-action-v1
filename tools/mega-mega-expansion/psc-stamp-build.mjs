// MEX-11.7 official build step for Category `stampBuilds` (mme-psc-structure-v1).
//
// The older WG45-PSC materializer (tools/worldgen45-psc-materialize.mjs)
// crops a window out of a committed stamp instance. A CSC structure must not
// be such a crop: the signed J2-PSC contract requires the genuine named
// build-time Pipeline to run at the structure's own bounds. This step:
//
//   1. pins the committed stamp template (bytes SHA-256 + host definition
//      hash) of the declared Pipeline and admits only a finite build recipe;
//   2. executes the Pipeline through the same host route as every library
//      stamp (MOD3 lab pack -> Mod3Runtime.executeWorldgen45Pipeline, Raw
//      mode, authored input built from the execution bounds, library budget);
//   3. re-checks the Raw against the authored rule table (fail closed);
//   4. projects the whole Raw (no crop) through the reviewed host projection
//      into a worldgen45-psc-materialized-stamp-v1 artifact;
//   5. keeps the Raw door semantics in a mme-psc-door-sidecar-v1 sidecar
//      before they are lost by the floor/wall projection;
//   6. emits a mme-psc-build-receipt-v1 receipt binding all of the above.
import fs from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import { normalizePipelineGameplayProjection, projectPipelineGameplayOutput, WORLDGEN45_PIPELINE_GAMEPLAY_PROJECTION_VERSION } from "../../src/worldgen45/pipeline-gameplay-projection.js";
import {
  WORLDGEN45_PSC_ARTIFACT_SCHEMA, WORLDGEN45_PSC_ENCODINGS, WORLDGEN45_PSC_SEMANTIC_PROJECTION_VERSION, WORLDGEN45_PSC_STAMP_VERSION,
  materializedStampContentHash, preflightMaterializedStamp
} from "../../src/worldgen45/pipeline-stamp-consumer.js";
import {
  PSC_BUILD_RECEIPT_VERSION, PSC_BUILD_WINDOW_POLICY, derivePSCDoorSidecar, pscFail, pscSha256, validatePSCBuildReceipt, validatePSCStampBuild
} from "../../src/worldgen45/mme-psc-structure.js";
import { WORLDGEN45_RUNTIME_VERSION } from "../../src/mods3/constants.js";
import { ROOT, classifyPipeline, compiledLabPipeline, executeLabPipeline, loadPipelineLab, loadPipelineLibrary, qualifiedPipelineId, rasterHash, typedOutputHash } from "./pipeline-library.mjs";
import { assertRawFidelity, encodeE2Output } from "./pipeline-stamps.mjs";

export const PSC_BUILD_GENERATOR = "tools/mega-mega-expansion/psc-stamp-build.mjs";
export const PSC_BUILD_ROUTE = "MOD3 lab pack → Mod3Runtime.executeWorldgen45Pipeline (algorithmMode raw)";
const sha256 = bytes => createHash("sha256").update(bytes).digest("hex");
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Executes every stampBuilds entry of a Category document. Returns
// Map(artifactId -> { artifact, semanticSidecar, buildReceipt }).
export async function buildCategoryStampBuilds(doc, { root = ROOT } = {}) {
  const builds = doc.stampBuilds || [];
  const out = new Map();
  if (!builds.length) return out;
  const library = await loadPipelineLibrary();
  const entries = [];
  for (const [index, build] of builds.entries()) {
    const label = `$content.stampBuilds[${index}]`;
    const recipe = validatePSCStampBuild(build, (doc.stamps || []).find(row => row.artifactId === build.artifactId), label);
    if (out.has(build.artifactId)) pscFail("E_PSC_BUILD", `${label}: duplicate build of ${build.artifactId}`);
    const entry = library.pipelines.find(row => row.id === build.pipelineId);
    const classification = entry ? classifyPipeline(entry) : null;
    if (!entry || classification.executionClass !== "build-time") pscFail("E_PSC_BUILD", `${label}: ${build.pipelineId} is not a build-time library Pipeline`);
    if (!same(classification.kernelKinds, [...recipe.kernelKinds]) || !(entry.authoredInputs || []).some(row => row.constructor === recipe.authoredInput)
      || entry.output.type !== recipe.outputType || qualifiedPipelineId(entry.id) !== recipe.qualifiedPipelineId) {
      pscFail("E_PSC_BUILD", `${label}: ${build.pipelineId} graph is not the ${build.inputRecipe} recipe`);
    }
    if (build.sourceTemplate !== entry.buildStamp.artifact) pscFail("E_PSC_PIN", `${label}: template ${build.sourceTemplate} is not the library stamp file of ${build.pipelineId}`);
    const templateBytes = await fs.readFile(path.join(root, build.sourceTemplate));
    if (sha256(templateBytes) !== build.sourceTemplateSha256) pscFail("E_PSC_PIN", `${label}: template bytes ${sha256(templateBytes)} differ from the pinned ${build.sourceTemplateSha256}`);
    entries.push({ build, recipe, entry, classification, label, template: JSON.parse(templateBytes.toString("utf8")), stamp: doc.stamps.find(row => row.artifactId === build.artifactId) });
  }
  const lab = await loadPipelineLab([...new Map(entries.map(row => [row.entry.id, row.entry])).values()]);
  try {
    for (const { build, recipe, entry, classification, label, template, stamp } of entries) {
      const prepared = compiledLabPipeline(lab.runtime, entry);
      if (prepared.compiled.definitionHash !== template.execution?.definitionHash) {
        pscFail("E_PSC_PIN", `${label}: host definition ${prepared.compiled.definitionHash} differs from the pinned template ${template.execution?.definitionHash} (stale template)`);
      }
      const run = executeLabPipeline(lab.runtime, entry, { bounds: { ...build.sourceBounds }, seed: build.buildSeed }, prepared);
      const output = run.output;
      if (output.type !== recipe.outputType) pscFail("E_PSC_BUILD", `${label}: ${build.pipelineId} did not output ${recipe.outputType}`);
      const fidelity = assertRawFidelity(entry, output, { id: build.stampId });
      const encoded = encodeE2Output(output);
      if (encoded.encoding !== "rows-hex-v1") pscFail("E_PSC_BUILD", `${label}: Raw is not a hex tile raster`);
      const policy = normalizePipelineGameplayProjection({ version: WORLDGEN45_PIPELINE_GAMEPLAY_PROJECTION_VERSION, ...entry.buildStamp.projection.policy,
        boundsAuthority: "execution-bounds", materialBinding: "host-semantic-projection" }, `${label}.projection`);
      if (!same(Object.entries(stamp.projection.values).sort(), Object.entries(policy.values).sort())) {
        pscFail("E_PSC_BUILD", `${label}: $content.stamps projection differs from the reviewed ${build.pipelineId} projection`);
      }
      const projected = projectPipelineGameplayOutput(policy, output, build.sourceBounds, `${label}.projection`);
      const { width, height } = build.sourceBounds, raster = projected.raster;
      const rawOutputHash = typedOutputHash(output);
      const artifact = {
        schemaVersion: WORLDGEN45_PSC_ARTIFACT_SCHEMA,
        stampVersion: WORLDGEN45_PSC_STAMP_VERSION,
        artifactId: build.artifactId,
        sourcePipelineId: entry.id,
        sourcePipelineDefinitionHash: prepared.compiled.definitionHash,
        sourceArtifactHash: build.sourceTemplateSha256,
        sourceStampId: build.stampId,
        sourceSeed: build.buildSeed,
        sourceBounds: { ...build.sourceBounds },
        sourceWindow: { x: 0, y: 0, width, height },
        width, height,
        encoding: WORLDGEN45_PSC_ENCODINGS[0],
        semanticValues: { 0: "wall", 1: "floor" },
        cells: Array.from({ length: height }, (_, y) => Array.from(raster.data.subarray(y * width, (y + 1) * width), value => (value ? "1" : "0")).join("")),
        semanticProjection: { version: WORLDGEN45_PSC_SEMANTIC_PROJECTION_VERSION, hostProjectionVersion: WORLDGEN45_PIPELINE_GAMEPLAY_PROJECTION_VERSION,
          origin: "stamp-projection", output: policy.output, kind: policy.kind, values: { ...policy.values }, converterVersion: null },
        provenance: {
          generator: PSC_BUILD_GENERATOR,
          stampFile: build.sourceTemplate,
          stampSchemaVersion: template.schemaVersion,
          qualifiedPipelineId: qualifiedPipelineId(entry.id),
          structureClass: classification.structureClass,
          sourceOutputType: output.type,
          rawOutputHash,
          interpretationOutputHash: null,
          projectedHash: rasterHash(raster),
          windowPolicy: PSC_BUILD_WINDOW_POLICY,
          buildRecipe: build.inputRecipe,
          hostRuntime: WORLDGEN45_RUNTIME_VERSION
        }
      };
      artifact.contentHash = materializedStampContentHash(artifact);
      preflightMaterializedStamp(artifact);
      const semanticSidecar = derivePSCDoorSidecar({ artifact, rawCells: encoded.data, rawOutputHash, recipeId: build.inputRecipe });
      const buildReceipt = {
        schemaVersion: PSC_BUILD_RECEIPT_VERSION,
        artifactId: build.artifactId,
        stampId: build.stampId,
        pipelineId: entry.id,
        qualifiedPipelineId: qualifiedPipelineId(entry.id),
        buildRecipe: build.inputRecipe,
        kernelKinds: [...classification.kernelKinds],
        authoredInput: recipe.authoredInput,
        route: PSC_BUILD_ROUTE,
        hostRuntime: WORLDGEN45_RUNTIME_VERSION,
        sourceTemplate: build.sourceTemplate,
        sourceTemplateSha256: build.sourceTemplateSha256,
        sourcePipelineDefinitionHash: prepared.compiled.definitionHash,
        resourceHash: template.execution.resourceHash,
        buildSeed: build.buildSeed,
        sourceBounds: { ...build.sourceBounds },
        outputType: output.type,
        rawOutputHash,
        rawFidelity: { faithful: fidelity?.faithful === true, adjacencyViolations: fidelity?.adjacencyViolations ?? null, boundaryViolations: fidelity?.boundaryViolations ?? null },
        budgetUsage: Object.fromEntries(Object.entries(run.result.budget.usage).filter(([, value]) => value > 0)),
        artifactContentHash: artifact.contentHash,
        semanticSidecarSha256: pscSha256(semanticSidecar)
      };
      validatePSCBuildReceipt(buildReceipt, { artifact, sidecar: semanticSidecar }, "E_PSC_BUILD");
      out.set(build.artifactId, Object.freeze({ artifact, semanticSidecar, buildReceipt }));
    }
  } finally {
    lab.dispose();
  }
  return out;
}
