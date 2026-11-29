// Android/Tauri APK-readiness harness (Manual Batch Gate A section 4/A-1,
// realigned to the Gate R-B resource layout).
//
// STRUCTURAL ONLY (Gate BR-X section 20): no Android SDK, device, or APK
// install is needed, and a PASS here never means the APK runtime transport
// (Rust -> tauri-plugin-fs -> AssetManager) was executed. This verifies that
// the canonical index (Gate B) maps 1:1 onto the dist/ sources and the
// expanded resource tree the APK ships, that tauri.conf.json owns those
// resources through bundle.resources and keeps them out of frontendDist, and
// that every shipped resource path is safe on the case-sensitive Android asset
// path (forward slashes, no traversal, no URL-breaking characters, no case
// collisions). It also checks representative real pack resources against the
// per-pack canonical metadata. Resource paths are pack root + relative path,
// so identically named files in different packs stay distinct and no basename
// flattening is involved (Gate R-B.11). The result carries an explicit
// STRUCTURAL PASS/FAIL and DEVICE RUNTIME MANUAL_REQUIRED status plus the
// hardware checklist; it never presents a structural audit as a device run.
//
// Usage:
//   node tools/android-bundled-harness.mjs
import { readdir, readFile, stat } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  BUNDLED_INDEX_FILE,
  bundledManifestPath,
  bundledResourceRoot,
  normalizeBundledResourcePath
} from "../src/mods3/bundled-resources.js";
import {
  BUNDLED_RESOURCE_TREE,
  androidPathIssues,
  auditAndroidResourcePaths,
  auditBundledResourceTree,
  findCaseCollisions,
  repositoryPath
} from "./lib/bundled-resources.mjs";
import { readEffectiveTauriConfig } from "./lib/tauri-config.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");
const DEVICE_RUNTIME_CHECKLIST = Object.freeze([
  "Clean-build an Android release APK.",
  "Uninstall the old APK or clear app data to remove stale package state.",
  "Open Sandbox Workshop > MOD management.",
  "Confirm bundled MOD resource failures are zero.",
  "Confirm no Fantasy Realms packs are unexpectedly quarantined; inspect fantasy-ruins in particular.",
  "Load the fixed map / oracle plaza path when available.",
  "Enter a WorldGen 4.0 Standard Palette world and confirm floor and wall textures use the Standard Tiles atlas.",
  "Repeat with multiple WorldGen 4.0 generators.",
  "Restart the app and confirm the failure does not return.",
  "Spot-check bundled packs and Standard Tiles rendering on Windows.",
]);
const DEVICE_FAILURE_DIAGNOSTICS = Object.freeze([
  "failing logical path",
  "transport",
  "returned byte length",
  "error reason",
  "pack id and version",
  "resourceRoot",
  "catalog read success or failure",
  "Standard Tiles atlas read success or failure",
]);

export { androidPathIssues, findCaseCollisions };

// Resource-relative roots of the indexed packs: exactly what the Android asset
// manager has to resolve at runtime.
export function indexedResourceRoots(packs) {
  return packs.map(pack => ({
    key: pack?.key || pack?.id || "?",
    resourceRoot: String(pack?.resourceRoot || ""),
    manifestPath: String(pack?.manifestPath || "")
  }));
}

async function walkResourcePaths(directory, prefix = "") {
  const out = [];
  let entries = [];
  try {
    entries = await readdir(directory, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const entry of entries) {
    const relative = prefix ? prefix + "/" + entry.name : entry.name;
    if (entry.isDirectory()) out.push(...await walkResourcePaths(path.join(directory, entry.name), relative));
    else out.push(relative);
  }
  return out;
}

async function auditRepresentativeResource({ tree, packs, resourcePaths, id, relativePath, errors }) {
  const result = {
    id,
    path: null,
    presentInCatalog: false,
    presentInStagedTree: false,
    bytes: null,
    packageMetadataMatches: false,
  };
  const pack = packs.find(entry => entry?.id === id);
  if (!pack) {
    errors.push("canonical bundled catalog is missing required pack: " + id);
    return result;
  }
  result.presentInCatalog = true;

  let canonicalRoot = null;
  try {
    canonicalRoot = bundledResourceRoot({ id: pack.id, version: pack.version });
  } catch (error) {
    errors.push("pack " + id + " has invalid canonical metadata: " + String(error?.message || error));
    return result;
  }
  result.path = canonicalRoot + "/" + relativePath;
  if (pack.resourceRoot !== canonicalRoot) {
    errors.push("pack " + id + " resourceRoot does not match canonical package metadata: " + String(pack.resourceRoot));
  }
  result.presentInStagedTree = resourcePaths.includes(result.path);
  if (!result.presentInStagedTree) {
    errors.push("required representative resource is missing from the staged Android tree: " + result.path);
  }

  const packRoot = path.join(tree, ...canonicalRoot.split("/").slice(1));
  const packageCatalogPath = path.join(packRoot, "mod3-package.json");
  const resourceFilePath = path.join(packRoot, ...relativePath.split("/"));
  let packageCatalog;
  let resourceBytes;
  try {
    [packageCatalog, resourceBytes] = await Promise.all([
      readFile(packageCatalogPath, "utf8").then(JSON.parse),
      readFile(resourceFilePath),
    ]);
  } catch {
    errors.push("required representative resource or package catalog cannot be read: " + result.path);
    return result;
  }

  result.bytes = resourceBytes.length;
  if (resourceBytes.length === 0) errors.push("required representative resource is empty: " + result.path);

  const expectedIntegrity = String(pack.integrity || pack.sha256 || "").toLowerCase();
  const fileRecord = Array.isArray(packageCatalog?.files)
    ? packageCatalog.files.find(file => file?.path === relativePath)
    : null;
  const actualSha256 = createHash("sha256").update(resourceBytes).digest("hex");
  const metadataMatches = packageCatalog?.key === pack.key
    && String(packageCatalog?.integrity || "").toLowerCase() === expectedIntegrity
    && Number(packageCatalog?.packageBytes) === Number(pack.bytes)
    && Number(fileRecord?.bytes) === resourceBytes.length
    && String(fileRecord?.sha256 || "").toLowerCase() === actualSha256;
  result.packageMetadataMatches = metadataMatches;
  if (!metadataMatches) {
    errors.push("staged representative resource does not match canonical package metadata: " + result.path);
  }
  return result;
}

export async function auditAndroidBundled({ root = ROOT } = {}) {
  const errors = [];
  const warnings = [];
  const checks = {};
  let index = null;
  let indexText = null;
  try {
    indexText = await readFile(path.join(root, "assets", "bundled-mods-index.json"), "utf8");
    index = JSON.parse(indexText);
  } catch {
    errors.push("missing canonical index: assets/bundled-mods-index.json");
  }
  checks.indexPresent = index !== null;
  const packs = Array.isArray(index?.packs) ? index.packs : [];
  checks.indexEntries = packs.length;
  if (index && packs.length === 0) errors.push("canonical index has no packs");
  for (const pack of packs) {
    const key = pack?.key || pack?.id || "?";
    for (const issue of androidPathIssues(pack?.file)) {
      errors.push("pack " + key + ": " + issue + ": " + String(pack?.file));
    }
    if (typeof pack?.file !== "string" || !pack.file.startsWith("dist/")) {
      errors.push("pack " + key + " must live under dist/: " + String(pack?.file));
    }
    if (pack?.defaultEnabled !== !pack?.restoreOnly) errors.push("pack " + key + " has an incorrect first-boot default");
    if (pack?.source !== "bundled") errors.push("pack " + key + " source must be bundled");
    if (!pack?.integrity && !pack?.sha256) errors.push("pack " + key + " is missing integrity");
    if (typeof pack?.file === "string" && pack.file.startsWith("dist/") && !pack.file.includes("..")) {
      try {
        const fetched = await stat(path.join(root, ...pack.file.split("/")));
        if (pack.bytes != null && fetched.size !== pack.bytes) {
          errors.push("dist byte size drift (rebuild the index): " + pack.file);
        }
      } catch {
        errors.push("dist source missing for indexed pack: " + pack.file);
      }
    }
    // The resource root is what the APK actually ships (R-B.3/R-B.11).
    let canonicalRoot = null;
    try {
      canonicalRoot = bundledResourceRoot({ id: pack?.id, version: pack?.version });
    } catch (error) {
      errors.push("pack " + key + ": " + String(error?.message || error));
    }
    if (canonicalRoot) {
      if (pack?.resourceRoot !== canonicalRoot) {
        errors.push("pack " + key + " resourceRoot must be " + canonicalRoot + ": " + String(pack?.resourceRoot));
      }
      if (pack?.manifestPath !== bundledManifestPath(canonicalRoot)) {
        errors.push("pack " + key + " manifestPath must be " + bundledManifestPath(canonicalRoot) + ": " + String(pack?.manifestPath));
      }
    }
  }
  const roots = indexedResourceRoots(packs);
  for (const entry of roots) {
    for (const issue of androidPathIssues(entry.resourceRoot)) {
      errors.push("pack " + entry.key + " resource root: " + issue + ": " + entry.resourceRoot);
    }
    try {
      normalizeBundledResourcePath(entry.resourceRoot);
    } catch (error) {
      errors.push("pack " + entry.key + " resource root is not a safe resource path: " + String(error?.message || error));
    }
  }
  for (const [first, second] of findCaseCollisions(roots.map(entry => entry.resourceRoot))) {
    errors.push("case-colliding pack resource roots (one would shadow the other on Android): " + first + " vs " + second);
  }

  // Gate BR-X Phase C: Android ships the resource tree through the platform
  // overlay (tauri.android.conf.json); the base file carries no bundled
  // resources. The effective config is what the APK build resolves.
  let conf = null;
  try {
    conf = await readEffectiveTauriConfig({ root, platform: "android" });
  } catch (error) {
    errors.push("missing effective Android Tauri config: " + String(error?.message || error));
  }
  const resources = conf?.bundle?.resources;
  const resourceMap = resources && !Array.isArray(resources) && typeof resources === "object" ? resources : {};
  checks.resourceTarget = resourceMap["../tauri-resources/bundled-mods"] ?? null;
  if (checks.resourceTarget !== "bundled-mods") {
    errors.push("effective Android bundle.resources must map ../tauri-resources/bundled-mods to bundled-mods (the APK would miss or duplicate the packs)");
  }
  if (String(conf?.build?.frontendDist || "") !== "../tauri-dist") {
    errors.push("effective Android frontendDist must stay ../tauri-dist: " + String(conf?.build?.frontendDist));
  }
  try {
    const stageSource = await readFile(path.join(root, "tools", "stage-tauri-dist.mjs"), "utf8");
    checks.stageScriptKeepsLegacy = /legacy-dungeontypes/.test(stageSource);
    checks.stageScriptRejectsPayload = /bundled pack payload must not be staged/.test(stageSource);
    if (!checks.stageScriptKeepsLegacy) errors.push("tools/stage-tauri-dist.mjs lost the legacy-dungeontypes route");
    if (!checks.stageScriptRejectsPayload) errors.push("tools/stage-tauri-dist.mjs must reject bundled pack payloads in tauri-dist");
  } catch {
    errors.push("missing tools/stage-tauri-dist.mjs");
  }

  const tree = path.join(root, ...BUNDLED_RESOURCE_TREE.split("/"));
  let resourcePaths = [];
  try {
    await stat(tree);
    resourcePaths = (await walkResourcePaths(tree)).map(file => "bundled-mods/" + file);
  } catch {
    errors.push("expanded resource tree is missing: " + repositoryPath(root, tree) + " (run: node tools/build-bundled-resources.mjs expand)");
  }
  checks.resourcePaths = resourcePaths.length;
  checks.requiredPackIds = {
    fantasyRuins: packs.some(pack => pack?.id === "fantasy-ruins"),
    yuStandardTiles: packs.some(pack => pack?.id === "yu-standard-tiles"),
  };
  const representativeResources = {};
  representativeResources.fantasyRuinsRegions = await auditRepresentativeResource({
    tree,
    packs,
    resourcePaths,
    id: "fantasy-ruins",
    relativePath: "maps/ruins-oracle-plaza-regions.png",
    errors,
  });
  representativeResources.yuStandardTilesAtlas = await auditRepresentativeResource({
    tree,
    packs,
    resourcePaths,
    id: "yu-standard-tiles",
    relativePath: "assets/tiles/atlas.png",
    errors,
  });
  checks.representativeResources = representativeResources;
  if (resourcePaths.length) {
    const android = auditAndroidResourcePaths(resourcePaths);
    errors.push(...android.errors);
    warnings.push(...android.warnings);
    if (index) {
      const treeAudit = await auditBundledResourceTree({ root, index, canonicalIndexText: indexText, verifyHashes: false });
      for (const finding of treeAudit.errors) errors.push(finding);
      checks.indexResourceFiles = treeAudit.counts.indexedFiles;
      checks.resourceFiles = treeAudit.counts.resourceFiles;
      if (treeAudit.counts.indexedFiles !== treeAudit.counts.resourceFiles) {
        errors.push("index and expanded resource file set are not 1:1");
      }
      // Basename flattening must not be relied on: the same file name is
      // expected in several packs, and each keeps its own resource path.
      const leaves = new Map();
      for (const file of resourcePaths) {
        const leaf = file.split("/").pop();
        leaves.set(leaf, (leaves.get(leaf) || 0) + 1);
      }
      const shared = [...leaves.entries()].filter(([, count]) => count > 1);
      checks.sharedBasenames = shared.length;
      if (!shared.length) {
        warnings.push("no shared basenames in the resource tree; the distinct pack root + relative path property is not exercised by this catalog");
      }
      for (const [leaf] of shared) {
        const owners = resourcePaths.filter(file => file.split("/").pop() === leaf);
        if (new Set(owners).size !== owners.length) errors.push("resource paths are not unique: " + leaf);
      }
    }
  }
  // Gate BR-X section 20: a structural PASS is not an executed APK/device
  // check. The runtime half (APK contents, AssetManager reads, device boot
  // counts) is verified on hardware, never by this harness.
  return {
    ok: errors.length === 0,
    status: errors.length === 0 ? "STRUCTURAL PASS" : "STRUCTURAL FAIL",
    scope: "structural",
    runtimeTransport: "MANUAL_REQUIRED",
    deviceRuntime: "DEVICE RUNTIME MANUAL_REQUIRED",
    deviceRuntimeChecklist: DEVICE_RUNTIME_CHECKLIST,
    deviceFailureDiagnostics: DEVICE_FAILURE_DIAGNOSTICS,
    errors,
    warnings,
    checks
  };
}

const invoked = typeof process.argv?.[1] === "string" && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invoked) {
  auditAndroidBundled().then(result => {
    console.log(JSON.stringify(result, null, 2));
    process.exitCode = result.ok ? 0 : 1;
  }).catch(error => {
    console.error(String(error?.stack || error));
    process.exitCode = 1;
  });
}
