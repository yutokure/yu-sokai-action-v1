// Build-time PL20 / E1-E2 stamps of a category content document, materialized with the WG45-PSC build step
// (tools/worldgen45-psc-materialize.mjs) from the committed E1 / E2 stamp files. The artifacts are
// static data: nothing at runtime executes a heavy kernel; a World binds them as `materializedStamp`
// local sources placed by translation only.
import fs from "node:fs/promises";
import path from "node:path";
import { ROOT } from "./category-content.mjs";
import { artifactBytes, materializeSpecs } from "../worldgen45-psc-materialize.mjs";
import { buildCategoryStampBuilds } from "./psc-stamp-build.mjs";

export const STAMP_DIRECTORY = "authoring/mme/content/stamps";
export const stampFileFor = artifactId => `${STAMP_DIRECTORY}/${artifactId}.psc.json`;

// MEX-11.7: a stamp with a `stampBuilds` entry is produced by genuinely
// executing its build-time Pipeline (psc-stamp-build.mjs), never by cropping a
// committed stamp. Its door sidecar and build receipt ride on the returned Map
// as `pscBuilds` (artifactId -> { artifact, semanticSidecar, buildReceipt }).
export async function materializeCategoryStamps(doc) {
  const pscBuilds = await buildCategoryStampBuilds(doc);
  const specs = (doc.stamps || []).filter(spec => !pscBuilds.has(spec.artifactId)).map(spec => ({
    artifactId: spec.artifactId, pipelineId: spec.pipelineId, stampId: spec.stampId, window: { ...spec.window },
    ...(spec.projection ? { projection: structuredClone(spec.projection) } : {})
  }));
  const artifacts = await materializeSpecs(specs);
  const stamps = new Map([...artifacts.map(artifact => [artifact.artifactId, artifact]), ...[...pscBuilds].map(([id, built]) => [id, built.artifact])]);
  if (pscBuilds.size) Object.defineProperty(stamps, "pscBuilds", { value: pscBuilds });
  return stamps;
}

export async function writeCategoryStamps(stamps) {
  await fs.mkdir(path.join(ROOT, STAMP_DIRECTORY), { recursive: true });
  for (const artifact of stamps.values()) await fs.writeFile(path.join(ROOT, stampFileFor(artifact.artifactId)), artifactBytes(artifact));
}

export async function staleCategoryStamps(stamps) {
  const stale = [];
  for (const artifact of stamps.values()) {
    if (await fs.readFile(path.join(ROOT, stampFileFor(artifact.artifactId)), "utf8").catch(() => null) !== artifactBytes(artifact)) stale.push(stampFileFor(artifact.artifactId));
  }
  return stale;
}
