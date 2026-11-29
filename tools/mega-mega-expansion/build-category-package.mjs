#!/usr/bin/env node
import {materializeSeedVisualAssets} from '../mme-g22/seed-visual-assets.mjs';
import {materializeMaintenanceVisualAssets} from '../mme-g22/maintenance-visual-assets.mjs';
import {materializeGrainVisualAssets} from '../mme-g22/grain-visual-assets.mjs';
import {materializeFibreVisualAssets} from '../mme-g22/fibre-visual-assets.mjs';
import {materializeHyphalVisualAssets} from '../mme-g22/hyphal-visual-assets.mjs';
import {materializeSpringSource} from '../mme-g14/spring-bake.mjs';
// Build the generated MOD3 package of one MME category content Gate (and the
// shared core package is assembled separately) from the authoring document.
//
//   node tools/mega-mega-expansion/build-category-package.mjs --category=T01 --gates=G01A [--check|--write] [--no-dist]
//   node tools/mega-mega-expansion/build-category-package.mjs --category=T01 --gates=G01B --content=<repo-relative.json> --plan
//
//   --content  build from an explicit Category JSON (for example a signed 11.2
//              fixture) instead of authoring/mme/content/<tnn>.v1.json. The
//              default stays the frozen v1 content path.
//   --schema   v1 (default) or v2 content file selection when --content is absent.
//   --plan     build and print the summary without writing or checking the
//              generated tree (safe production dry run).
//
//   --write  stage this category only under work/package-mme-category
//   --check  compare that isolated category stage with the model
//
// The A1 skeleton manifests under mods/mega-mega-expansion/ stay untouched: they
// record the dependency-direction contract and are the base of the core
// manifest. Use collection-build.mjs for coherent Core/category/catalog output.
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { inspectYuActionMod3 } from "../../src/mods3/package-loader.js";
import { deterministicStoredZip } from "../fantasy-realms/build-packages.mjs";
import { F0_COMPILED, loadVisualBundle, loadScenePatches } from "./g-gate-inputs.mjs";
import { GENERATED_DIRECTORY, CONTENT_SCHEMA, CONTENT_SCHEMA_V2, ROOT, buildCategoryModel, loadCategoryContent, loadExpansionLibraries, sha256 } from "./category-content.mjs";
import { CORE_GENERATED_DIRECTORY, buildCoreModel, buildCoreZip } from "./core-pack.mjs";
import { materializeCategoryStamps } from "./g-gate-stamps.mjs";

import {materializeCalderaSource} from '../mme-g14/caldera-bake.mjs';
import {materializeGlacierSource} from '../mme-g14/glacier-bake.mjs';

const memoryFile = (name, bytes) => ({ name, size: bytes.length, arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) });
export const packageFileName = (categoryId, version = "1.0.0") => `Mega-Mega-Expansion-${categoryId.toUpperCase()}-${version}.yuactionmod`;
export const CORE_FILE_NAME = "Mega-Mega-Expansion-Core-1.0.0.yuactionmod";
export const DIST_DIRECTORY = "dist/mega-mega-expansion";
// The pooled-audio core is a different byte stream than the A1 skeleton core that B6 fixtures pin
// (dist/mega-mega-expansion/Mega-Mega-Expansion-Core-1.0.0.yuactionmod), so it lives in its own directory.
export const POOLED_CORE_DIRECTORY = `${DIST_DIRECTORY}/pooled-core`;

export async function readCategoryContent(contentPath) {
  const file = path.resolve(ROOT, contentPath);
  const source = await fs.readFile(file);
  const text = source.toString("utf8");
  // The raw bytes depend on the checkout's EOL policy. The LF-normalized hash
  // is the portable identity (it equals the git blob for these files).
  return {
    file: path.relative(ROOT, file).split(path.sep).join("/"),
    doc: JSON.parse(text),
    sourceSha256: sha256(source),
    sourceTextSha256: sha256(text.replace(/\r\n/g, "\n"))
  };
}

export async function buildCategory({ categoryId, gates, contentPath = null, schemaVersion = CONTENT_SCHEMA }) {
  const loaded = contentPath ? await readCategoryContent(contentPath) : await loadCategoryContent(categoryId, { schemaVersion });
  const doc = loaded.doc;
  if (doc.categoryId !== categoryId) throw new Error(`content categoryId ${doc.categoryId} does not match --category=${categoryId}`);
  const libs = await loadExpansionLibraries();
  const visualBundle = await loadVisualBundle(doc.visualBundleCategory);
  const sceneAudioPatches = await loadScenePatches(doc.visualBundleCategory);
  const stamps = await materializeCategoryStamps(doc);
  const bakedGlacierSource = await materializeGlacierSource(doc);
  const bakedCalderaSource = await materializeCalderaSource(doc);
  const bakedSpringSource = await materializeSpringSource(doc);
  const model = buildCategoryModel(doc, libs, { gates, visualBundle, sceneAudioPatches, stampArtifacts: stamps });
  await materializeHyphalVisualAssets(doc, model);
  await materializeFibreVisualAssets(doc, model);
  await materializeGrainVisualAssets(doc, model);
  await materializeMaintenanceVisualAssets(doc, model);
  await materializeSeedVisualAssets(doc, model);
  const core = await buildCoreModel([categoryId]);
  return { doc, libs, model, core, stamps, bakedGlacierSource, bakedCalderaSource, bakedSpringSource, contentFile: loaded.file, contentSha256: loaded.sourceSha256, contentTextSha256: loaded.sourceTextSha256 };
}

export async function categoryZip(model) {
  return deterministicStoredZip(model.files.map(([name, text]) => [name, Buffer.from(text, "utf8")]));
}

async function writeTree(root, files) {
  await fs.rm(root, { recursive: true, force: true });
  for (const [name, text] of files) {
    const target = path.join(root, ...name.split("/"));
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, text);
  }
}

async function checkTree(root, files) {
  const mismatches = [];
  for (const [name, text] of files) {
    const actual = await fs.readFile(path.join(root, ...name.split("/"))).catch(() => null);
    const expected = Buffer.isBuffer(text) ? text : Buffer.from(text, "utf8");
    if (!actual || !actual.equals(expected)) mismatches.push(name);
  }
  return mismatches;
}

async function main() {
  const args = Object.fromEntries(process.argv.slice(2).map(arg => arg.replace(/^--/, "").split("=")).map(([key, value = "true"]) => [key, value]));
  const categoryId = (args.category || "T01").toUpperCase();
  const schemaVersion = args.schema === "v2" ? CONTENT_SCHEMA_V2 : CONTENT_SCHEMA;
  const contentPath = args.content || null;
  const head = contentPath
    ? await readCategoryContent(contentPath)
    : await loadCategoryContent(categoryId, { schemaVersion });
  const gates = args.gates ? args.gates.split(",").filter(Boolean) : head.doc.activeGates;
  if (!gates?.length) throw new Error("--gates=G01A[,G01B] is required (or activeGates in the content document)");
  const { model, contentFile, contentSha256, contentTextSha256 } = await buildCategory({ categoryId, gates, contentPath, schemaVersion });
  const categoryBytes = await categoryZip(model);
  const categorySha256 = sha256(categoryBytes);
  // Category staging is private to this exact input. Only collection-build
  // owns a coherent Core/catalog/distribution pointer.
  const stagingRoot = path.join(ROOT, 'work/package-mme-category', categoryId.toLowerCase(), categorySha256);
  const categoryRoot = path.join(stagingRoot, 'resources');
  const result = { category: categoryId, content: contentFile, contentSha256, contentTextSha256,
    schemaVersion: head.doc.schemaVersion, gates, worlds: model.worlds.map(world => world.logicalWorldId),
    packages: { category: { sha256: categorySha256, bytes: categoryBytes.length } },
    stagingRoot: path.relative(ROOT, stagingRoot), coreAssembly: 'explicit collection lock via collection-build.mjs' };
  if (args.plan && args.check) throw new Error('--plan and --check are mutually exclusive');
  const checked = await inspectYuActionMod3(memoryFile(packageFileName(categoryId, model.version), categoryBytes), { allowLarge: true });
  try { if (checked.warnings?.length) throw new Error(checked.warnings.join('; ')); }
  finally { checked.assetRegistry.dispose(); checked.archive.dispose(); }
  if (args.plan) result.status = 'PLANNED';
  else if (args.check) {
    const mismatches = await checkTree(categoryRoot, model.files);
    if (mismatches.length) throw new Error(`Private category staging differs: ${mismatches.join(', ')}`);
    result.status = 'CURRENT';
  } else {
    await writeTree(categoryRoot, model.files);
    if (!args['no-dist']) await fs.writeFile(path.join(stagingRoot, packageFileName(categoryId, model.version)), categoryBytes);
    result.status = 'STAGED';
  }
  console.log(JSON.stringify(result, null, 2));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => { console.error(error?.stack || String(error)); process.exitCode = 1; });
}
