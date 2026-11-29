// Build-time materialization + audit of the bundled MOD resource tree
// (Manual Batch root fix, Gate R-B: Tauri distribution / build pipeline).
//
// The runtime (src/mods3/bundled-resources.js, src/mods3/bundled-source.js)
// reads expanded resources from $RESOURCE/bundled-mods/<id>/<version>/**. This
// module produces exactly that layout from the strictly verified
// .yuactionmod build artifacts and audits it, so the tree a release ships is
// the tree the runtime contract was written against:
//
//   tauri-resources/bundled-mods/index.json      byte copy of the canonical
//   tauri-resources/bundled-mods/<id>/<version>/ catalog (frontendDist keeps
//     mod3-package.json, manifest.json, ...       only a bootstrap copy)
//
// Everything here is build/test side: it knows the repository layout and the
// file system, while the runtime modules stay free of both.
import { mkdir, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { readMod3Zip } from "../../src/mods3/zip-reader.js";
import { BUNDLED_CATALOG_FILE, BUNDLED_CATALOG_SCHEMA_VERSION, normalizeBundledIndex, openBundledResourceArchive } from "../../src/mods3/bundled-source.js";
import { BUNDLED_INDEX_FILE, BUNDLED_RESOURCE_DIR, bundledManifestPath, bundledResourceRoot, normalizeBundledResourcePath } from "../../src/mods3/bundled-resources.js";
import { audioMime, imageMime, readImageDimensions } from "../../src/mods3/asset-registry.js";
import { sha256Hex } from "../../src/mods3/hash.js";

// Resource source root: a generated (gitignored) tree outside frontendDist,
// referenced by src-tauri/tauri.conf.json bundle.resources as ../tauri-resources/bundled-mods
// -> $RESOURCE/bundled-mods (R-B.4).
export const BUNDLED_RESOURCE_SOURCE_DIR = "tauri-resources";
export const BUNDLED_RESOURCE_TREE = BUNDLED_RESOURCE_SOURCE_DIR + "/bundled-mods";
export const FRONTEND_DIST_DIR = "tauri-dist";
// Gate BR-X Phase C: Windows single-EXE frontend. A copy of the normal stage
// plus exactly one canonical expanded tree at bundled-mods/, embedded into
// yu-sokai-action.exe through the platform frontendDist.
export const WINDOWS_FRONTEND_DIST_DIR = "tauri-dist-windows";

const IMAGE_EXTENSIONS = new Set(["png", "webp", "jpg", "jpeg"]);
const AUDIO_EXTENSIONS = new Set(["ogg", "webm", "mp3", "wav"]);
// Small bootstrap catalog allowed inside frontendDist (R-B.4).
export const FRONTEND_BOOTSTRAP_INDEX = "assets/bundled-mods-index.json";

const message = error => String(error?.message || error);

export function repositoryPath(root, absolute) {
  return path.relative(root, absolute).replaceAll("\\", "/");
}

// Resource paths are relative to the app resource directory, so they start
// with the bundled resource directory name ("bundled-mods/..."). The staged
// tree IS that directory, so a resource path maps onto the tree by dropping
// that one leading component.
export function treeRelativePath(resourcePath) {
  const normalized = String(resourcePath).replaceAll("\\", "/");
  if (!normalized.startsWith(BUNDLED_RESOURCE_DIR + "/")) {
    throw new Error("resource path is not inside " + BUNDLED_RESOURCE_DIR + ": " + normalized);
  }
  return normalized.slice(BUNDLED_RESOURCE_DIR.length + 1);
}

function assertInsideRoot(root, target) {
  const resolvedRoot = path.resolve(root);
  const resolved = path.resolve(target);
  if (resolved !== resolvedRoot && !resolved.startsWith(resolvedRoot + path.sep)) {
    throw new Error("refusing to touch a path outside the repository: " + resolved);
  }
  if (resolved === resolvedRoot) throw new Error("refusing to touch the repository root: " + resolved);
  return resolved;
}

async function pathExists(target) {
  try {
    await stat(target);
    return true;
  } catch {
    return false;
  }
}

// Every file below a directory, as repository-relative forward-slash paths.
async function walkFiles(directory, prefix = "") {
  const out = [];
  let entries = [];
  try {
    entries = await readdir(directory, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const entry of entries.sort((left, right) => left.name.localeCompare(right.name))) {
    const relative = prefix ? prefix + "/" + entry.name : entry.name;
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) out.push(...await walkFiles(full, relative));
    else out.push({ path: relative, bytes: (await stat(full)).size });
  }
  return out;
}

// Path problems that are harmless on Windows but break the Android WebView
// resource path (case-sensitive, URL-based asset lookup). Spaces and non-ASCII
// characters are warnings only because a fetch would percent-encode them; the
// resource tree itself is checked against the strict runtime grammar.
export function androidPathIssues(relativeFile) {
  const issues = [];
  const value = String(relativeFile || "");
  if (!value) issues.push("empty path");
  if (value.includes("\\")) issues.push("backslash separator");
  if (value.split("/").includes("..")) issues.push("parent traversal");
  if (value.startsWith("/") || /^[A-Za-z]:\//.test(value)) issues.push("absolute path");
  if (/[#?%]/.test(value)) issues.push("URL-breaking character (#, ? or %)");
  return issues;
}

export function findCaseCollisions(names) {
  const seen = new Map();
  const collisions = [];
  for (const name of names) {
    const folded = String(name).toLowerCase();
    if (seen.has(folded)) collisions.push([seen.get(folded), name]);
    else seen.set(folded, name);
  }
  return collisions;
}

// Android ships resources as APK assets, which are case-sensitive and
// addressed by path, so two resource paths may not differ only by case - not
// in the leaf name, not in any parent directory (R-B.11).
export function auditAndroidResourcePaths(relativePaths) {
  const errors = [];
  const warnings = [];
  const directories = new Map();
  const leaves = new Map();
  for (const relativePath of relativePaths) {
    const value = String(relativePath);
    for (const issue of androidPathIssues(value)) errors.push("resource path " + value + ": " + issue);
    const segments = value.split("/");
    const leaf = segments.pop();
    let parentKey = "";
    let parentPath = "";
    for (const segment of segments) {
      const folded = parentKey + "\u0000" + segment.toLowerCase();
      const seen = directories.get(folded);
      if (seen !== undefined && seen !== segment) {
        errors.push("case-colliding resource directories (one would shadow the other on Android): " + parentPath + "/" + seen + " vs " + segment + " in " + value);
      } else if (seen === undefined) {
        directories.set(folded, segment);
      }
      parentKey = folded;
      parentPath += "/" + segment;
    }
    const leafKey = parentKey + "\u0000" + leaf.toLowerCase();
    const seenLeaf = leaves.get(leafKey);
    if (seenLeaf !== undefined && seenLeaf !== leaf) {
      errors.push("case-colliding resource files (one would shadow the other on Android): " + parentPath + "/" + seenLeaf + " vs " + leaf);
    } else if (seenLeaf === undefined) {
      leaves.set(leafKey, leaf);
    }
    if (/[\s%]/.test(leaf) || /[^\x20-\x7E]/.test(leaf)) {
      warnings.push("resource name needs URL-encoding when fetched: " + value);
    }
  }
  return { errors, warnings };
}

// Expand a build artifact into the per-file resource map. The artifact was
// already strictly verified (inspectYuActionMod3 + catalog audit); this step
// only copies its entries, so the expanded tree is a faithful expansion.
export async function expandArchiveToResourceFiles(value) {
  const bytes = value instanceof Uint8Array ? value : new Uint8Array(value);
  const archive = await readMod3Zip({
    name: "bundled.yuactionmod",
    size: bytes.length,
    arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
  });
  const files = new Map();
  try {
    for (const entry of archive.list()) files.set(entry.name, await archive.read(entry.name, { cache: false }));
  } finally {
    archive.dispose();
  }
  return files;
}

function extensionOf(file) {
  return String(file).toLowerCase().split(".").pop() || "";
}

// Per-file metadata of a pack root: the facts the runtime needs to validate an
// asset without reading its bytes at startup (Gate R-A.5). Kinds match the
// runtime catalog vocabulary (json / binary / image / audio).
export async function catalogFileRecords(files) {
  const records = [];
  for (const [file, bytes] of files) {
    const extension = extensionOf(file);
    const record = { path: file, bytes: bytes.length, sha256: await sha256Hex(bytes) };
    if (extension === "json") {
      record.kind = "json";
    } else if (IMAGE_EXTENSIONS.has(extension)) {
      record.kind = "image";
      record.mime = imageMime(file);
      const dimensions = readImageDimensions(bytes, file);
      if (dimensions) {
        record.width = dimensions.width;
        record.height = dimensions.height;
      }
    } else if (AUDIO_EXTENSIONS.has(extension)) {
      record.kind = "audio";
      record.mime = audioMime(file);
    } else {
      record.kind = "binary";
    }
    records.push(record);
  }
  return records;
}

export async function buildPackResourceCatalog({ key, integrity, packageBytes, files }) {
  return {
    schemaVersion: BUNDLED_CATALOG_SCHEMA_VERSION,
    key,
    integrity,
    packageBytes,
    files: await catalogFileRecords(files)
  };
}

// Read a resource path out of the staged tree with the same rule the shipped
// backend applies: the path is normalized and must stay inside the tree.
export function createTreeResourceReader({ treeDir }) {
  const root = path.resolve(treeDir);
  return async relativePath => {
    const normalized = normalizeBundledResourcePath(relativePath);
    const target = path.resolve(root, ...treeRelativePath(normalized).split("/"));
    if (!target.startsWith(root + path.sep)) throw new Error("resource path escapes the bundled resource tree: " + normalized);
    return readFile(target);
  };
}

// Write the expanded resource tree (and the runtime catalog copy) from the
// canonical index. The old tree is removed first, so a stale pack root can
// never survive a rebuild; the audit below then proves the result is 1:1.
export async function materializeBundledResourceTree({ root, index, canonicalIndexText, treeDir = null, log = () => {} }) {
  const entries = normalizeBundledIndex(index);
  const tree = assertInsideRoot(root, treeDir || path.join(root, BUNDLED_RESOURCE_TREE));
  await rm(tree, { recursive: true, force: true });
  await mkdir(tree, { recursive: true });
  let files = 0;
  let bytes = 0;
  let packageBytes = 0;
  for (const entry of entries) {
    const expectedRoot = bundledResourceRoot(entry);
    if (entry.resourceRoot !== expectedRoot) {
      throw new Error("pack " + entry.key + " resourceRoot is not the canonical " + expectedRoot);
    }
    const artifactPath = path.join(root, ...String(entry.file).split("/"));
    const artifact = await readFile(artifactPath);
    // The catalog recorded the artifact identity; expansion refuses anything
    // else, so a tampered dist/ cannot silently become a shipped resource
    // (R-B.2).
    if (entry.bytes && artifact.length !== entry.bytes) {
      throw new Error("pack " + entry.key + " artifact size drifted from the catalog: " + entry.file);
    }
    if (entry.sha256 && await sha256Hex(artifact) !== String(entry.sha256).toLowerCase()) {
      throw new Error("pack " + entry.key + " artifact sha256 drifted from the catalog: " + entry.file);
    }
    const expanded = await expandArchiveToResourceFiles(artifact);
    const catalog = await buildPackResourceCatalog({
      key: entry.key,
      integrity: entry.integrity,
      packageBytes: artifact.length,
      files: expanded
    });
    const packRoot = path.join(tree, ...treeRelativePath(entry.resourceRoot).split("/"));
    await mkdir(packRoot, { recursive: true });
    for (const [relative, content] of expanded) {
      const target = path.join(packRoot, ...relative.split("/"));
      await mkdir(path.dirname(target), { recursive: true });
      await writeFile(target, content);
      files += 1;
      bytes += content.length;
    }
    await writeFile(path.join(packRoot, BUNDLED_CATALOG_FILE), JSON.stringify(catalog, null, 2) + "\n");
    files += 1;
    packageBytes += artifact.length;
    log("expanded " + entry.key + ": " + expanded.size + " files");
  }
  await writeFile(path.join(tree, BUNDLED_INDEX_FILE), canonicalIndexText);
  return {
    tree: repositoryPath(root, tree),
    packs: entries.length,
    files: files + 1,
    bytes: bytes,
    packageBytes
  };
}

// Audit the staged tree against the canonical catalog: the runtime catalog
// must be a byte copy, every pack must open through the Gate R-A source, every
// recorded file must exist with the recorded size and sha256, and the resource
// file set must be exactly the indexed one (missing / extra / drift all fail).
export async function auditBundledResourceTree({ root, index, canonicalIndexText = null, treeDir = null, verifyHashes = true }) {
  const errors = [];
  const warnings = [];
  const tree = treeDir || path.join(root, BUNDLED_RESOURCE_TREE);
  const treeLabel = repositoryPath(root, tree);
  let entries = [];
  try {
    entries = normalizeBundledIndex(index);
  } catch (error) {
    errors.push("bundled catalog is invalid: " + message(error));
  }
  let runtimeIndexText = null;
  try {
    runtimeIndexText = await readFile(path.join(tree, BUNDLED_INDEX_FILE), "utf8");
  } catch {
    errors.push("missing runtime catalog: " + treeLabel + "/" + BUNDLED_INDEX_FILE);
  }
  if (runtimeIndexText !== null && canonicalIndexText !== null && runtimeIndexText !== canonicalIndexText) {
    errors.push("runtime catalog is not a byte copy of " + FRONTEND_BOOTSTRAP_INDEX.replace(/^assets\//u, "assets/"));
  }
  const readTreeFile = createTreeResourceReader({ treeDir: tree });
  const expected = new Set();
  let filesVerified = 0;
  let verifiedBytes = 0;
  for (const entry of entries) {
    const canonicalRoot = bundledResourceRoot(entry);
    const resourceRoot = entry.resourceRoot || canonicalRoot;
    if (entry.resourceRoot !== canonicalRoot) {
      errors.push("pack " + entry.key + ": resourceRoot " + (entry.resourceRoot || "(missing)") + " is not the canonical " + canonicalRoot);
    }
    const expectedManifest = bundledManifestPath(resourceRoot);
    if (entry.manifestPath && entry.manifestPath !== expectedManifest) {
      errors.push("pack " + entry.key + ": manifestPath " + entry.manifestPath + " is not " + expectedManifest);
    }
    let source = null;
    try {
      source = await openBundledResourceArchive(entry, { readFile: readTreeFile });
    } catch (error) {
      errors.push("pack " + entry.key + ": " + message(error));
      continue;
    }
    try {
      for (const file of source.list()) {
        const resourcePath = resourceRoot + "/" + file.name;
        expected.add(resourcePath);
        try {
          if (verifyHashes) {
            // read() verifies the recorded size and sha256 (Gate R-A contract).
            const bytes = await source.read(file.name);
            filesVerified += 1;
            verifiedBytes += bytes.length;
          } else {
            const info = await stat(path.join(tree, ...treeRelativePath(resourcePath).split("/")));
            if (info.size !== file.uncompressedSize) errors.push("resource size drift: " + resourcePath);
          }
        } catch (error) {
          errors.push("pack " + entry.key + ": " + message(error));
        }
      }
      expected.add(resourceRoot + "/" + BUNDLED_CATALOG_FILE);
    } finally {
      source.dispose();
    }
  }
  // The walk is tree-relative; resource paths (what the app and the audits
  // compare, and what the Android asset manager resolves) keep the leading
  // bundled resource directory component.
  const walked = (await walkFiles(tree)).map(file => BUNDLED_RESOURCE_DIR + "/" + file.path);
  const actualResourcePaths = walked.filter(file => file !== BUNDLED_RESOURCE_DIR + "/" + BUNDLED_INDEX_FILE);
  const actualSet = new Set(actualResourcePaths);
  for (const resourcePath of [...expected].sort()) {
    if (!actualSet.has(resourcePath)) errors.push("indexed resource file is missing: " + resourcePath);
  }
  for (const resourcePath of actualResourcePaths) {
    if (!expected.has(resourcePath)) errors.push("unexpected resource file, index and resource set must be 1:1: " + resourcePath);
  }
  const android = auditAndroidResourcePaths([BUNDLED_RESOURCE_DIR + "/" + BUNDLED_INDEX_FILE, ...actualResourcePaths]);
  errors.push(...android.errors);
  warnings.push(...android.warnings);
  return {
    ok: errors.length === 0,
    errors,
    warnings,
    tree: treeLabel,
    counts: {
      packs: entries.length,
      indexedFiles: expected.size,
      resourceFiles: actualResourcePaths.length,
      filesVerified,
      verifiedBytes,
      catalogBytes: runtimeIndexText ? runtimeIndexText.length : 0
    }
  };
}

// Windows embedded distribution audit (Gate BR-X Phase C, section 19): the
// Windows frontend owns exactly one canonical expanded tree at
// bundled-mods/. The payload half reuses the resource-tree audit (byte copy
// catalog, 1:1 files, size+sha256, Android path/case safety); the walk half
// forbids archive payloads and any second bundled tree anywhere else.
export async function auditWindowsFrontendDistribution({ root, index, canonicalIndexText = null, windowsDistDir = null, verifyHashes = true }) {
  const errors = [];
  const warnings = [];
  const windows = windowsDistDir || path.join(root, WINDOWS_FRONTEND_DIST_DIR);
  const label = repositoryPath(root, windows);
  if (!await pathExists(windows)) {
    return { ok: false, errors: ["Windows frontend is not staged: " + label + " (run node tools/prepare-tauri-build.mjs --target=windows)"], warnings, counts: { windowsFiles: 0, windowsBytes: 0, payloadFiles: 0, payloadBytes: 0, bootstrapIndex: false } };
  }
  const payloadDir = path.join(windows, BUNDLED_RESOURCE_DIR);
  if (!await pathExists(payloadDir)) {
    errors.push("Windows frontend carries no embedded bundled tree: " + label + "/" + BUNDLED_RESOURCE_DIR);
  }
  const tree = await auditBundledResourceTree({ root, index, canonicalIndexText, treeDir: payloadDir, verifyHashes });
  errors.push(...tree.errors.map(finding => "[windows] " + finding));
  warnings.push(...tree.warnings.map(finding => "[windows] " + finding));
  const files = await walkFiles(windows);
  let windowsBytes = 0;
  let payloadFiles = 0;
  let payloadBytes = 0;
  for (const file of files) {
    windowsBytes += file.bytes;
    const inPayload = file.path === BUNDLED_RESOURCE_DIR || file.path.startsWith(BUNDLED_RESOURCE_DIR + "/");
    if (inPayload) {
      payloadFiles += 1;
      payloadBytes += file.bytes;
    }
    if (file.path.toLowerCase().endsWith(".yuactionmod")) {
      errors.push("archive payload must not be copied into the Windows frontend (" + label + "): " + file.path);
    }
    if (!inPayload && file.path.split("/").includes(BUNDLED_RESOURCE_DIR)) {
      errors.push("second bundled tree inside the Windows frontend (" + label + "): " + file.path);
    }
  }
  let bootstrapIndex = false;
  try {
    const bootstrap = await readFile(path.join(windows, ...FRONTEND_BOOTSTRAP_INDEX.split("/")), "utf8");
    bootstrapIndex = true;
    if (canonicalIndexText !== null && bootstrap !== canonicalIndexText) {
      errors.push(label + "/" + FRONTEND_BOOTSTRAP_INDEX + " is not a byte copy of assets/bundled-mods-index.json");
    }
  } catch {
    errors.push("missing bootstrap catalog in the Windows frontend: " + label + "/" + FRONTEND_BOOTSTRAP_INDEX);
  }
  return {
    ok: errors.length === 0,
    errors,
    warnings,
    counts: {
      packs: tree.counts.packs,
      indexedFiles: tree.counts.indexedFiles,
      resourceFiles: tree.counts.resourceFiles,
      filesVerified: tree.counts.filesVerified,
      verifiedBytes: tree.counts.verifiedBytes,
      windowsFiles: files.length,
      windowsBytes,
      payloadFiles,
      payloadBytes,
      bootstrapIndex
    }
  };
}

// Distribution duplication audit (R-B.10): the huge pack payload may exist
// only once, in the Tauri resource tree. frontendDist keeps the web runtime
// plus the small bootstrap catalog, byte-identical to the resource catalog.
export async function auditBundledFrontendDistribution({ root, canonicalIndexText = null, frontendDistDir = null }) {
  const errors = [];
  const warnings = [];
  const frontend = frontendDistDir || path.join(root, FRONTEND_DIST_DIR);
  const label = repositoryPath(root, frontend);
  if (!await pathExists(frontend)) {
    warnings.push("frontendDist is not staged: " + label + " (run node tools/stage-tauri-dist.mjs)");
    return { ok: true, errors, warnings, counts: { frontendFiles: 0, frontendBytes: 0, payloadFiles: 0, payloadBytes: 0, bootstrapIndex: false } };
  }
  const files = await walkFiles(frontend);
  let frontendBytes = 0;
  let payloadFiles = 0;
  let payloadBytes = 0;
  for (const file of files) {
    frontendBytes += file.bytes;
    const isPackPayload = file.path.toLowerCase().endsWith(".yuactionmod")
      || file.path === "bundled-mods"
      || file.path.startsWith("bundled-mods/");
    if (isPackPayload) {
      payloadFiles += 1;
      payloadBytes += file.bytes;
      errors.push("bundled pack payload must not be copied into frontendDist (" + label + "): " + file.path);
    }
  }
  let bootstrapIndex = false;
  try {
    const bootstrap = await readFile(path.join(frontend, ...FRONTEND_BOOTSTRAP_INDEX.split("/")), "utf8");
    bootstrapIndex = true;
    if (canonicalIndexText !== null && bootstrap !== canonicalIndexText) {
      errors.push(label + "/" + FRONTEND_BOOTSTRAP_INDEX + " is not a byte copy of assets/bundled-mods-index.json");
    }
  } catch {
    errors.push("missing bootstrap catalog in frontendDist: " + label + "/" + FRONTEND_BOOTSTRAP_INDEX);
  }
  return {
    ok: errors.length === 0,
    errors,
    warnings,
    counts: { frontendFiles: files.length, frontendBytes, payloadFiles, payloadBytes, bootstrapIndex }
  };
}
