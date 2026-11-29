// Expanded bundled MOD resource tree: build + audit (Manual Batch root fix,
// Gate R-B: Tauri distribution / build pipeline).
//
// One command produces the tree Tauri owns:
//
//   tauri-resources/bundled-mods/index.json       byte copy of the catalog
//   tauri-resources/bundled-mods/<id>/<version>/  expanded pack files
//     mod3-package.json                           per-file build metadata
//
// Usage:
//   node tools/build-bundled-resources.mjs expand [--reuse] [--quiet]
//   node tools/build-bundled-resources.mjs audit [--no-hash] [--quiet]
//   node tools/build-bundled-resources.mjs verify [--quiet]
//
// "expand --reuse" keeps an existing tree only when it is still an exact
// structural match for the current catalog (index drift, a missing or extra
// file, a size change or a foreign root all force a rebuild), which is what
// lets the dev pipeline skip re-expanding 346 MiB while still detecting drift
// (Gate R-B.9). The audit re-reads and hashes every resource file, so
// modification of a shipped file cannot pass unnoticed (Gate R-B.10).
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { BUNDLED_INDEX_FILE } from "../src/mods3/bundled-resources.js";
import {
  BUNDLED_RESOURCE_TREE,
  auditBundledFrontendDistribution,
  auditBundledResourceTree,
  materializeBundledResourceTree,
  repositoryPath
} from "./lib/bundled-resources.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const DEFAULT_ROOT = path.resolve(HERE, "..");
export const CANONICAL_INDEX = "assets/bundled-mods-index.json";

export async function loadCanonicalIndex({ root = DEFAULT_ROOT } = {}) {
  const indexPath = path.join(root, ...CANONICAL_INDEX.split("/"));
  const text = await readFile(indexPath, "utf8");
  return { indexPath, text, index: JSON.parse(text) };
}

// The tree is reusable when the runtime catalog copy and every pack root still
// match the canonical catalog exactly (structure and sizes).
async function treeIsCurrent({ root, index, canonicalIndexText }) {
  const tree = path.join(root, BUNDLED_RESOURCE_TREE);
  try {
    const runtimeIndex = await readFile(path.join(tree, BUNDLED_INDEX_FILE), "utf8");
    if (runtimeIndex !== canonicalIndexText) return false;
  } catch {
    return false;
  }
  const audit = await auditBundledResourceTree({ root, index, canonicalIndexText, verifyHashes: false });
  return audit.ok;
}

export async function expandBundledResources({ root = DEFAULT_ROOT, reuse = false, log = () => {} } = {}) {
  const { text, index } = await loadCanonicalIndex({ root });
  if (reuse && await treeIsCurrent({ root, index, canonicalIndexText: text })) {
    log("bundled resource tree reused: " + BUNDLED_RESOURCE_TREE);
    return { tree: BUNDLED_RESOURCE_TREE, reused: true, packs: index.packs.length };
  }
  const report = await materializeBundledResourceTree({ root, index, canonicalIndexText: text, log });
  log("bundled resource tree written: " + report.tree + " (" + report.files + " files)");
  return { ...report, reused: false };
}

export async function auditBundledResources({ root = DEFAULT_ROOT, verifyHashes = true } = {}) {
  const { text, index } = await loadCanonicalIndex({ root });
  const tree = await auditBundledResourceTree({ root, index, canonicalIndexText: text, verifyHashes });
  const frontend = await auditBundledFrontendDistribution({ root, canonicalIndexText: text });
  const errors = [...tree.errors, ...frontend.errors];
  const warnings = [...tree.warnings, ...frontend.warnings];
  return {
    schemaVersion: 1,
    ok: errors.length === 0,
    resourceTree: { ok: tree.ok, tree: tree.tree, ...tree.counts },
    frontendDist: { ok: frontend.ok, ...frontend.counts },
    verifyHashes,
    errors,
    warnings
  };
}

const invoked = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invoked) {
  const command = process.argv[2] || "verify";
  const quiet = process.argv.includes("--quiet");
  const log = quiet ? () => {} : message => console.log(message);
  if (command === "expand") {
    const report = await expandBundledResources({ reuse: process.argv.includes("--reuse"), log });
    console.log(JSON.stringify(report, null, 2));
  } else if (command === "audit" || command === "verify") {
    if (command === "verify") await expandBundledResources({ log });
    const report = await auditBundledResources({ verifyHashes: !process.argv.includes("--no-hash") });
    console.log(JSON.stringify(report, null, 2));
    if (!report.ok) process.exitCode = 1;
  } else {
    console.error("usage: build-bundled-resources.mjs expand|audit|verify [--reuse] [--no-hash] [--quiet]");
    process.exitCode = 2;
  }
}
