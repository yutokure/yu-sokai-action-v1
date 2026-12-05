// Bundled MOD catalog build + audit (Manual Batch Gate B, sections 1-2; the
// catalog half of the Gate R-B distribution pipeline).
// Source of truth: assets/bundled-mods-index.json (versioned).
// dist/**/*.yuactionmod are gitignored build outputs; this tool selects the
// latest version per pack id, excludes the examples starter and stale
// versions, and verifies strict package / index / dependency / integrity /
// quarantine checks. It also records the Gate R-B resource metadata
// (resourceRoot / manifestPath) every pack is expanded into, and checks that
// Tauri resource ownership still points at that expanded tree.
// Runtime gameplay, migration/coexistence and loader changes are out of scope.
import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { lstat, readdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { bundledManifestPath, bundledResourceRoot } from "../src/mods3/bundled-resources.js";
import { BUNDLED_RESOURCE_TREE, auditBundledResourceTree, buildPackResourceCatalog, expandArchiveToResourceFiles } from "./lib/bundled-resources.mjs";
import { readEffectiveTauriConfig } from "./lib/tauri-config.mjs";
import { assertOfficialPackageFreshness } from "./fantasy-realms/pf04-package-freshness.mjs";
import { FANTASY_BUNDLED_PREDECESSORS } from "./fantasy-realms/build-bundled-compatibility.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");
const INDEX_PATH = path.join(ROOT, "assets", "bundled-mods-index.json");
const STARTER_ID = "yu-sokai-starter";

// These are the only dist directories owned by the bundled package builders.
// Catalog discovery must not treat unrelated dist workflows as bundled MOD
// input, even when they happen to contain valid .yuactionmod files.
export const BUNDLED_DIST_OUTPUT_DIRS = Object.freeze([
  "fantasy-realms",
  "fixed-map-200",
  "core-visual-showcase",
  "mega-mega-expansion",
  "worldgen-biomes",
  "worldgen45",
  "worldgen45-showcase",
  "yu-standard-tiles"
]);

// Warnings produced by legitimate unlisted sidecar JSON inside shipped packs.
// Anything else is treated as an unexpected package warning.
const WARNING_ALLOWLIST = [
  /^\u672A\u5217\u6319JSON\u306F\u8AAD\u307F\u8FBC\u307F\u307E\u305B\u3093: assets\/tiles\/atlas\.meta\.json$/,
  /^\u672A\u5217\u6319JSON\u306F\u8AAD\u307F\u8FBC\u307F\u307E\u305B\u3093: visuals\/resource-manifest\.json$/,
];

const sha256HexOf = (bytes) => createHash("sha256").update(bytes).digest("hex");
const jsonOut = (value) => JSON.stringify(value, null, 2) + "\n";

function compareVersions(a, b) {
  const pa = String(a).split(".").map(Number);
  const pb = String(b).split(".").map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const x = pa[i] || 0;
    const y = pb[i] || 0;
    if (x !== y) return x - y;
  }
  return 0;
}

async function walkYuactionmods(dir, out = []) {
  let entries = [];
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) await walkYuactionmods(full, out);
    else if (entry.name.toLowerCase().endsWith(".yuactionmod")) out.push(full);
  }
  return out;
}

function localModFile(absPath, bytes) {
  return {
    name: path.basename(absPath),
    size: bytes.length,
    arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
  };
}

async function readRawManifest(absPath) {
  const { readMod3Zip } = await import("../src/mods3/zip-reader.js");
  const bytes = await readFile(absPath);
  const archive = await readMod3Zip(localModFile(absPath, bytes));
  try {
    return await archive.readJson("manifest.json");
  } finally {
    archive.dispose();
  }
}

async function withPngShim(fn) {
  const { PNG } = await import("pngjs");
  const prevBitmap = globalThis.createImageBitmap;
  const prevDocument = globalThis.document;
  globalThis.createImageBitmap = async (blob) => {
    const decoded = PNG.sync.read(Buffer.from(await blob.arrayBuffer()));
    return { width: decoded.width, height: decoded.height, data: decoded.data, close() {} };
  };
  globalThis.document = {
    createElement: (type) => {
      if (type !== "canvas") throw new Error("shim creates canvas only: " + type);
      let bitmap = null;
      return {
        width: 0,
        height: 0,
        getContext: () => ({
          drawImage(value) { bitmap = value; },
          getImageData() { return { data: bitmap?.data || new Uint8Array() }; },
        }),
      };
    },
  };
  try {
    return await fn();
  } finally {
    if (prevBitmap === undefined) delete globalThis.createImageBitmap;
    else globalThis.createImageBitmap = prevBitmap;
    if (prevDocument === undefined) delete globalThis.document;
    else globalThis.document = prevDocument;
  }
}

// Read the checked-out commit without spawning a process. This is the same
// value `git rev-parse HEAD` reports: HEAD either holds the object id (detached)
// or names a ref that holds it. It is only a fallback for environments where
// spawning git is denied (sandboxes, transient EPERM); the recorded provenance
// stays the real commit, never "unknown", whenever the repository is readable.
async function readCommitFromGitDir(root) {
  const readHead = async gitDir => {
    const head = (await readFile(path.join(gitDir, "HEAD"), "utf8")).trim();
    if (/^[0-9a-f]{40}([0-9a-f]{24})?$/i.test(head)) return head;
    const match = /^ref:\s*(\S+)$/.exec(head);
    if (!match) throw new Error("unrecognized .git/HEAD");
    return (await readFile(path.join(gitDir, ...match[1].split("/")), "utf8")).trim();
  };
  const dotGit = path.join(root, ".git");
  let info;
  try { info = await lstat(dotGit); } catch { return "unknown"; }
  if (info.isFile()) {
    const pointer = (await readFile(dotGit, "utf8")).trim();
    const match = /^gitdir:\s*(.+)$/.exec(pointer);
    if (!match) return "unknown";
    const gitDir = path.resolve(root, match[1]);
    return readHead(gitDir);
  }
  return readHead(dotGit);
}

async function currentCommit(root = ROOT) {
  let viaGit = "unknown";
  try {
    viaGit = await new Promise((resolve) => {
      execFile("git", ["rev-parse", "HEAD"], { cwd: root }, (err, stdout) => {
        resolve(err ? "unknown" : String(stdout).trim());
      });
    });
  } catch {
    viaGit = "unknown";
  }
  if (/^[0-9a-f]{40,64}$/i.test(viaGit)) return viaGit;
  try { return await readCommitFromGitDir(root); }
  catch { return "unknown"; }
}

export async function scanBundledDist({ root = ROOT, rootDirs = BUNDLED_DIST_OUTPUT_DIRS } = {}) {
  const files = (await Promise.all(
    rootDirs.map(directory => walkYuactionmods(path.join(root, "dist", directory)))
  )).flat().sort();
  const rows = [];
  for (const abs of files) {
    const bytes = await readFile(abs);
    let manifest = null;
    try {
      manifest = await readRawManifest(abs);
    } catch (error) {
      rows.push({ abs, file: path.relative(root, abs).replaceAll("\\", "/"), bytes: bytes.length, sha256: sha256HexOf(bytes), manifestError: String(error?.message || error) });
      continue;
    }
    rows.push({
      abs,
      file: path.relative(root, abs).replaceAll("\\", "/"),
      bytes: bytes.length,
      sha256: sha256HexOf(bytes),
      id: manifest.id,
      version: manifest.version,
      mediaProfile: manifest.mediaProfile || null,
      dependencies: (manifest.imports || []).map((dep) => ({ pack: dep.pack, version: dep.version || "*" })),
    });
  }
  return rows;
}

const predecessorPaths = new Map(FANTASY_BUNDLED_PREDECESSORS.map(row => [row.file, row]));

export function selectBundled(rows) {
  const byId = new Map();
  const starter = [];
  const stale = [];
  const unreadable = [];
  const predecessors = [];
  for (const row of rows) {
    const expected = predecessorPaths.get(row.file);
    if (expected) {
      if (row.manifestError || row.id !== expected.id || row.version !== expected.version
        || row.sha256 !== expected.sha256 || row.bytes !== expected.bytes) {
        unreadable.push({ ...row, manifestError: "Published Fantasy Realms predecessor identity differs" });
      } else {
        predecessors.push({ ...row, restoreOnly: true });
      }
      continue;
    }
    if (row.manifestError) {
      unreadable.push(row);
      continue;
    }
    if (row.id === STARTER_ID) {
      starter.push(row);
      continue;
    }
    const prev = byId.get(row.id);
    if (!prev) {
      byId.set(row.id, row);
    } else if (compareVersions(row.version, prev.version) > 0) {
      stale.push(prev);
      byId.set(row.id, row);
    } else {
      stale.push(row);
    }
  }
  const active = [...byId.values()].sort((a, b) => String(a.id).localeCompare(String(b.id)));
  const readyPredecessors = predecessors.filter(row => compareVersions(byId.get(row.id)?.version || "", row.version) > 0);
  stale.push(...predecessors.filter(row => !readyPredecessors.includes(row)));
  return { selected: [...active, ...readyPredecessors.sort((a, b) => a.id.localeCompare(b.id))], starter, stale, unreadable };
}

// Pure build-time index/file-set comparison (Manual Batch Gate F, F-1).
// Compares canonical index entries against the selected dist rows (keyed by
// id@version) and every scanned row (keyed by file path for byte/sha drift),
// so both directions of catalog/file mismatch are caught before any runtime
// boot. Returns structured findings; the audit formats them as errors.
export function diffBundledCatalog(indexPacks, selectedRows, allRows = []) {
  const missingFromDist = [];
  const missingFromIndex = [];
  const drifts = [];
  const packs = Array.isArray(indexPacks) ? indexPacks : [];
  const selected = Array.isArray(selectedRows) ? selectedRows : [];
  const rows = Array.isArray(allRows) ? allRows : [];
  const indexKeys = new Set(packs.map((p) => p.id + "@" + p.version));
  const distKeys = new Set(selected.map((r) => r.id + "@" + r.version));
  for (const key of indexKeys) {
    if (!distKeys.has(key)) missingFromDist.push("index entry missing from dist/: " + key);
  }
  for (const row of selected) {
    const key = row.id + "@" + row.version;
    if (!indexKeys.has(key)) missingFromIndex.push("dist bundled pack missing from index: " + key + " (" + row.file + ")");
  }
  for (const pack of packs) {
    const row = rows.find((r) => r.file === pack.file);
    if (!row) continue;
    if (row.bytes !== pack.bytes) drifts.push("byte size drift: " + pack.file);
    if (row.sha256 !== pack.sha256) drifts.push("sha256 drift: " + pack.file);
  }
  return { missingFromDist, missingFromIndex, drifts };
}

export async function buildBundledIndex() {
  // This is a distribution-time gate. It prevents a mutually consistent old
  // dist/index pair from being republished when generated official JSON has
  // moved on. Runtime startup continues to use the compact bundled catalog.
  await assertOfficialPackageFreshness();
  const rows = await scanBundledDist();
  if (!rows.length) throw new Error("dist/ has no .yuactionmod files; build the MOD packages first");
  const { selected, starter, stale, unreadable } = selectBundled(rows);
  if (unreadable.length) throw new Error("unreadable manifests: " + unreadable.map((r) => r.file).join(", "));
  if (!selected.length) throw new Error("no bundled packs selected");
  for (const row of FANTASY_BUNDLED_PREDECESSORS) {
    if (selected.some(pack => pack.id === row.id && !pack.restoreOnly)
      && !selected.some(pack => pack.file === row.file && pack.restoreOnly)) {
      throw new Error(`Bundled Fantasy Realms predecessor is missing: ${row.file}`);
    }
  }
  const commit = await currentCommit();
  // Loader-verified metadata: strict-load every selected pack so the index
  // records the same id/version/integrity/mediaProfile the runtime enforces.
  const { inspectYuActionMod3 } = await import("../src/mods3/package-loader.js");
  const verified = await withPngShim(async () => {
    const out = [];
    for (const row of selected) {
      const bytes = await readFile(row.abs);
      const pack = await inspectYuActionMod3(localModFile(row.file, bytes), { allowLarge: true, deviceSupportsLargeImages: true });
      const entry = {
        row,
        integrity: pack.integrity,
        mediaProfile: pack.mediaProfile || row.mediaProfile,
        warnings: [...(pack.warnings || [])],
        resourceCatalogSha256: sha256HexOf(jsonOut(await buildPackResourceCatalog({
          key: row.id + "@" + row.version,
          integrity: pack.integrity,
          packageBytes: bytes.length,
          files: await expandArchiveToResourceFiles(bytes)
        })))
      };
      try { pack.assetRegistry?.dispose?.(); } catch {}
      try { pack.archive?.dispose?.(); } catch {}
      out.push(entry);
    }
    return out;
  });
  const index = {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    sourceCommit: commit,
    policy: {
      source: "bundled",
      defaultEnabled: true,
      starterExcluded: STARTER_ID,
      selection: "latest version per pack id, plus pinned Fantasy Realms predecessors for checkpoint restore",
      legacyRoute: "legacy-dungeontypes is preserved via the existing Tauri staging path",
    },
    packs: verified.map(({ row, integrity, mediaProfile, warnings, resourceCatalogSha256 }) => {
      // Build-generated resource metadata (Gate R-B.3): the runtime needs the
      // expanded resource root and the manifest path, and the distribution
      // audits assert this one layout.
      const resourceRoot = bundledResourceRoot({ id: row.id, version: row.version });
      return {
        id: row.id,
        version: row.version,
        key: row.id + "@" + row.version,
        file: row.file,
        bytes: row.bytes,
        sha256: row.sha256,
        integrity,
        mediaProfile,
        resourceRoot,
        resourceCatalogSha256,
        manifestPath: bundledManifestPath(resourceRoot),
        defaultEnabled: !row.restoreOnly,
        ...(row.restoreOnly ? { restoreOnly: true } : {}),
        source: "bundled",
        sourcePath: row.file,
        dependencies: row.dependencies,
        warnings,
      };
    }),
    excluded: {
      starter: starter.map((row) => row.file),
      staleVersions: stale.map((row) => ({ id: row.id, version: row.version, file: row.file })),
    },
  };
  // Keep the versioned catalog stable across reproducible rebuilds: an
  // unchanged pack set keeps its recorded provenance instead of churning
  // generatedAt/sourceCommit on every release build.
  const previous = await readFile(INDEX_PATH, "utf8").then(JSON.parse).catch(() => null);
  const comparable = value => JSON.stringify({
    schemaVersion: value?.schemaVersion,
    policy: value?.policy,
    packs: value?.packs,
    excluded: value?.excluded,
  });
  if (previous && comparable(previous) === comparable(index)) return previous;
  await writeFile(INDEX_PATH, jsonOut(index));
  return index;
}

export async function auditBundledDistribution({ root = ROOT } = {}) {
  root = path.resolve(root);
  const indexPath = path.join(root, "assets", "bundled-mods-index.json");
  const stageScript = path.join(root, "tools", "stage-tauri-dist.mjs");
  const tauriConfig = path.join(root, "src-tauri", "tauri.conf.json");
  const errors = [];
  const checks = {};
  const startedAt = Date.now();
  let index = null;
  let canonicalIndexText = null;
  try {
    canonicalIndexText = await readFile(indexPath, "utf8");
    index = JSON.parse(canonicalIndexText);
  } catch {
    errors.push("missing canonical index: assets/bundled-mods-index.json (run: node tools/bundled-mods.mjs build)");
  }
  checks.indexPresent = index !== null;
  if (index && index.schemaVersion !== 1) errors.push("index schemaVersion must be 1");
  if (index && !Array.isArray(index.packs)) errors.push("index packs must be an array");

  const rows = await scanBundledDist({ root });
  checks.distFiles = rows.length;
  if (!rows.length) errors.push("dist/ has no .yuactionmod files");
  const unreadable = rows.filter((r) => r.manifestError);
  if (unreadable.length) errors.push("unreadable manifests: " + unreadable.map((r) => r.file + ": " + r.manifestError).join("; "));
  const { selected, starter, stale } = selectBundled(rows.filter((r) => !r.manifestError));
  checks.detected = selected.length;
  checks.staleExcluded = stale.length;
  if (starter.length) errors.push("starter pack must not be bundled: " + starter.map((r) => r.file).join(", "));

  if (index && Array.isArray(index.packs)) {
    // F-1 catalog/file mismatch is detected here at build time through the
    // shared pure helper above; the runtime never silently ignores it.
    const catalogDiff = diffBundledCatalog(index.packs, selected, rows);
    checks.catalogConsistent = catalogDiff.missingFromDist.length === 0
      && catalogDiff.missingFromIndex.length === 0
      && catalogDiff.drifts.length === 0;
    for (const finding of [...catalogDiff.missingFromDist, ...catalogDiff.missingFromIndex]) errors.push(finding);
    for (const pack of index.packs) {
      for (const field of ["id", "version", "file", "bytes", "sha256", "integrity", "mediaProfile", "source", "defaultEnabled", "dependencies", "warnings"]) {
        if (pack[field] === undefined || pack[field] === null) errors.push("index pack " + (pack.id || "?") + " is missing field: " + field);
      }
      if (pack.source !== "bundled") errors.push("index pack " + pack.id + " source must be bundled");
      const selectedPack = selected.find(row => row.file === pack.file);
      if (pack.defaultEnabled !== !selectedPack?.restoreOnly || Boolean(pack.restoreOnly) !== Boolean(selectedPack?.restoreOnly)) {
        errors.push("index pack " + pack.key + " has an incorrect default or restore-only policy");
      }
      if (pack.id === STARTER_ID) errors.push("starter pack must not appear in the index");
      if (pack.file && pack.file.includes("examples/")) errors.push("examples path must not appear in the index: " + pack.file);
      if (pack.sha256 && !/^[0-9a-f]{64}$/.test(pack.sha256)) errors.push("index pack " + pack.id + " has a malformed sha256");
    }
    for (const finding of catalogDiff.drifts) errors.push(finding);
    checks.indexEntries = index.packs.length;
    checks.enabled = index.packs.filter((p) => p.defaultEnabled === true).length;
  }

  // Strict package load + warnings + quarantine (the browser PNG shim is used
  // because collision/region PNG decoding needs createImageBitmap).
  let packs = [];
  let quarantined = [];
  let unexpectedWarnings = [];
  if (selected.length) {
    const { inspectYuActionMod3 } = await import("../src/mods3/package-loader.js");
    const strictResults = await withPngShim(async () => {
      const out = [];
      for (const row of selected) {
        const bytes = await readFile(path.join(root, row.file));
        const file = localModFile(row.file, bytes);
        try {
          const pack = await inspectYuActionMod3(file, { allowLarge: true, deviceSupportsLargeImages: true });
          const warnings = [...(pack.warnings || [])];
          const unexpected = warnings.filter((w) => !WARNING_ALLOWLIST.some((re) => re.test(w)));
          out.push({ row, pack, warnings, unexpected });
          try { pack.assetRegistry?.dispose?.(); } catch {}
          try { pack.archive?.dispose?.(); } catch {}
        } catch (error) {
          out.push({ row, error: String(error?.message || error) });
        }
      }
      return out;
    });
    for (const item of strictResults) {
      if (item.error) quarantined.push({ id: item.row.id, version: item.row.version, file: item.row.file, reason: item.error });
      else {
        if (!item.row.restoreOnly) packs.push(item.pack);
        if (item.row.mediaProfile && item.pack.mediaProfile && item.row.mediaProfile !== item.pack.mediaProfile) {
          errors.push("mediaProfile drift: " + item.row.file);
        }
        const indexed = index.packs.find((p) => p.file === item.row.file);
        if (indexed && indexed.integrity && item.pack.integrity && indexed.integrity !== item.pack.integrity) {
          errors.push("integrity drift: " + item.row.file);
        }
        for (const w of item.unexpected) unexpectedWarnings.push(item.row.file + ": " + w);
      }
    }
  }
  checks.strictLoaded = selected.length - quarantined.length;
  checks.quarantined = quarantined.length;
  if (quarantined.length) errors.push("quarantined packs: " + quarantined.map((q) => q.file + ": " + q.reason).join("; "));
  if (unexpectedWarnings.length) errors.push("unexpected package warnings: " + unexpectedWarnings.join("; "));
  checks.warningsChecked = true;

  // Dependency graph over the strict-loaded packs.
  let resolved = null;
  let dependencyErrors = [];
  if (packs.length) {
    const { resolveMod3Set } = await import("../src/mods3/dependency-resolver.js");
    try {
      resolved = await resolveMod3Set(packs.map((p) => ({ ...p, enabled: true })), 20260921);
    } catch (error) {
      dependencyErrors.push(String(error?.message || error));
      errors.push("dependency resolution failed: " + String(error?.message || error));
    }
  }
  checks.dependencyErrors = dependencyErrors.length;
  checks.modSetHash = resolved?.modSetHash || null;

  // Tauri resource ownership (Gate BR-X Phase C): Android owns the expanded
  // pack tree through its platform overlay (the single physical copy, in the
  // bundle resources, not in frontendDist); the base file and the Windows
  // overlay carry no bundled resources (Windows embeds its own frontend).
  let baseConf = null;
  let androidConf = null;
  let windowsConf = null;
  try {
    baseConf = JSON.parse(await readFile(tauriConfig, "utf8"));
  } catch {
    errors.push("cannot read src-tauri/tauri.conf.json");
  }
  try {
    androidConf = await readEffectiveTauriConfig({ root, platform: "android" });
  } catch (error) {
    errors.push("cannot read effective Android Tauri config: " + String(error?.message || error));
  }
  try {
    windowsConf = await readEffectiveTauriConfig({ root, platform: "windows" });
  } catch (error) {
    errors.push("cannot read effective Windows Tauri config: " + String(error?.message || error));
  }
  if (baseConf?.bundle?.resources !== undefined) {
    errors.push("base tauri.conf.json must not carry bundled resources (they live in tauri.android.conf.json)");
  }
  if (windowsConf?.bundle?.resources !== undefined) {
    errors.push("effective Windows config must not carry bundled resources (Windows embeds its own frontend)");
  }
  const resources = androidConf?.bundle?.resources;
  const resourceEntries = resources && !Array.isArray(resources) && typeof resources === "object"
    ? Object.entries(resources)
    : [];
  const bundledResourceEntry = resourceEntries.find(([, target]) => String(target).replaceAll("\\", "/").replace(/\/+$/u, "") === "bundled-mods");
  checks.tauriResourceTarget = bundledResourceEntry ? bundledResourceEntry[1] : null;
  checks.tauriResourcesConfigured = Boolean(bundledResourceEntry);
  if (!bundledResourceEntry) {
    errors.push("effective Android bundle.resources must map the expanded pack tree to bundled-mods (map form; a string entry would be rewritten with _up_)");
  } else {
    const resourceSource = String(bundledResourceEntry[0]).replaceAll("\\", "/").replace(/^\.\//u, "");
    if (!resourceSource.startsWith("../")) errors.push("effective Android bundle.resources source must live outside src-tauri: " + resourceSource);
    if (!resourceSource.endsWith(BUNDLED_RESOURCE_TREE)) {
      errors.push("effective Android bundle.resources source must be " + BUNDLED_RESOURCE_TREE + ": " + resourceSource);
    }
  }
  let stageSource = "";
  try {
    stageSource = await readFile(stageScript, "utf8");
  } catch {
    errors.push("cannot read tools/stage-tauri-dist.mjs");
  }
  const stagesLegacy = /legacy-dungeontypes/.test(stageSource);
  checks.stageLegacy = stagesLegacy;
  if (!stagesLegacy) errors.push("stage-tauri-dist.mjs lost the legacy-dungeontypes route");
  try {
    await stat(path.join(root, "legacy-dungeontypes"));
    checks.legacyRoutePresent = true;
  } catch {
    checks.legacyRoutePresent = false;
    errors.push("legacy-dungeontypes directory is missing");
  }

  // Expanded resource tree (structure and sizes here; the resource audit
  // re-reads every file and verifies its recorded sha256). A missing tree is an
  // error: without it the packaged app would boot with no bundled MODs.
  let resourceTree = null;
  if (index) {
    resourceTree = await auditBundledResourceTree({ root, index, canonicalIndexText, verifyHashes: false });
    checks.resourceTree = resourceTree.ok;
    checks.resourceRoots = resourceTree.counts.packs;
    for (const finding of resourceTree.errors) errors.push(finding);
  }

  const report = {
    schemaVersion: 1,
    ok: errors.length === 0,
    head: await currentCommit(root),
    durationMs: Date.now() - startedAt,
    counts: {
      distFiles: checks.distFiles || 0,
      detected: checks.detected || 0,
      enabled: checks.enabled ?? checks.indexEntries ?? 0,
      quarantined: checks.quarantined || 0,
      dependencyErrors: checks.dependencyErrors || 0,
      staleExcluded: checks.staleExcluded || 0,
    },
    modSetHash: checks.modSetHash,
    quarantined,
    dependencyErrors,
    unexpectedWarnings,
    tauri: {
      resourcesConfigured: checks.tauriResourcesConfigured || false,
      resourceTarget: checks.tauriResourceTarget || null,
      resourceTree: checks.resourceTree || false,
      stageLegacy: checks.stageLegacy || false,
      legacyRoutePresent: checks.legacyRoutePresent || false,
    },
    resourceTree: resourceTree
      ? { ok: resourceTree.ok, tree: resourceTree.tree, ...resourceTree.counts }
      : null,
    checks,
    errors,
  };
  return report;
}

// CLI entry only (Gate R-D.6, R-B completion): importing this module - the
// release pipeline, the catalog helpers and the tests do - must not run an
// audit and must not touch the importing process's exit code. The import used
// to audit the tree before the pipeline had expanded it and to leave
// process.exitCode = 1 behind, so a successful release build reported failure.
const invoked = Boolean(process.argv[1]) && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
const command = invoked ? (process.argv[2] || "audit") : null;
if (command === "build") {
  const index = await buildBundledIndex();
  console.log(jsonOut({ ok: true, packs: index.packs.length, index: "assets/bundled-mods-index.json" }));
} else if (command === "audit") {
  const report = await auditBundledDistribution();
  console.log(jsonOut(report));
  if (!report.ok) process.exitCode = 1;
} else if (command) {
  console.error("usage: bundled-mods.mjs build|audit");
  process.exitCode = 2;
}
