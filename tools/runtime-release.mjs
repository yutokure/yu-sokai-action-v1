import { createHash } from "node:crypto";
import { open, readFile, readdir, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  assertProductCatalogAuthority,
  declarationFilesPresent,
  PRODUCT_CATALOG_GZIP_PATH
} from "./mme-g16/distribution-authority.mjs";

const TOOL_PATH = fileURLToPath(import.meta.url);
const REPOSITORY_ROOT = path.resolve(path.dirname(TOOL_PATH), "..");
const IDENTITY_SOURCE = "src/runtime-release.generated.js";
const GENERATED_OUTPUTS = Object.freeze([
  "sw.js",
  "runtime-release.json",
  IDENTITY_SOURCE
]);
const REQUIRED_INPUTS = Object.freeze([
  "index.html",
  "styles.css",
  "manifest.webmanifest",
  "assets/hero-directional.json",
  "assets/blockdata.json",
  "assets/bundled-mods-index.json",
  "assets/characters-alpha.png",
  "assets/hero-directional.png",
  "assets/hero-directional-gold.png",
  "assets/hero-portrait-normal.png",
  "assets/hero-portrait-awakened.png",
  "assets/hero-weapon-sword.png",
  "assets/hero-weapon-gun.png",
  "assets/tiles-atlas.png",
  "assets/icon.svg",
  "assets/audio/se/se-attack-hit.wav",
  "assets/audio/se/se-enemy-defeat.ogg",
  "assets/audio/se/se-level-up.ogg",
  "assets/audio/se/se-enemy-clear.ogg",
  "assets/audio/se/se-ui-confirm.ogg",
  "assets/audio/se/se-player-death.wav",
  "assets/audio/se/se-health-recover.wav",
  "assets/audio/se/se-footstep.wav",
  "sw.template.js"
]);
const SCANNED_TREES = Object.freeze([
  // `.gz` carries the compressed MME distribution catalog (F-1, v1.1.2): the
  // frontend fetches and expands it, so it is a sealed runtime input even though
  // it is not a script.
  { root: "src", extensions: new Set([".js", ".mjs", ".json", ".html", ".gz"]) },
  { root: "schemas", extensions: new Set([".json"]) },
  { root: "legacy-dungeontypes", extensions: new Set([".js"]) },
  // Runtime media is not all precached, but every local asset is fingerprinted
  // so an old worker can verify it before filling a cache miss.
  { root: "assets", extensions: null }
]);
const PRECACHED_TREES = Object.freeze(["src/", "schemas/", "legacy-dungeontypes/", "assets/guide/"]);
// F-1 (v1.1.2): the expanded 322 MB catalog is a build and audit product, never
// a runtime file. The shipped catalog is the authenticated gzip original
// (src/mme-distribution.generated.json.gz). Excluding the expanded file here is
// what stops it from being sealed, staged, and embedded again.
export const NON_RUNTIME_PRODUCT_FILES = Object.freeze([
  "src/mme-distribution.generated.json"
]);

function sha256(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}

/**
 * Uncompressed size recorded in the gzip trailer (RFC 1952 ISIZE) without
 * expanding the stream. Only the last four bytes are read.
 */
export async function gzipExpandedBytes(file) {
  const handle = await open(file, "r");
  try {
    const info = await handle.stat();
    if (info.size < 18) return null;
    const trailer = Buffer.alloc(4);
    await handle.read(trailer, 0, 4, info.size - 4);
    return trailer.readUInt32LE(0);
  } finally {
    await handle.close();
  }
}

// F-1 (v1.1.2): the frontend cannot fetch runtime-release.json for the catalog
// identity, because the Service Worker fails closed on any path outside the
// sealed generation manifest (and runtime-release.json cannot seal its own hash).
// The identity is therefore published in the generated identity module, which
// the worker already serves and pins.
async function catalogIdentity(root, files, authorityStatus) {
  const sealed = files.find(file => file.path === PRODUCT_CATALOG_GZIP_PATH);
  if (!sealed) {
    // A root that declares the managed distribution must ship the compressed
    // catalog; sealing without it would silently publish MME-less binaries.
    if (authorityStatus !== "absent") {
      throw new Error(`${PRODUCT_CATALOG_GZIP_PATH} is missing; run npm run mme:catalog:stage before sealing`);
    }
    return null;
  }
  const expandedBytes = await gzipExpandedBytes(path.join(root, ...PRODUCT_CATALOG_GZIP_PATH.split("/")));
  if (expandedBytes === null) throw new Error(`${PRODUCT_CATALOG_GZIP_PATH} has no readable gzip trailer`);
  return {
    path: PRODUCT_CATALOG_GZIP_PATH,
    bytes: sealed.bytes,
    sha256: sealed.sha256,
    expandedBytes
  };
}

function comparePaths(left, right) {
  return left < right ? -1 : left > right ? 1 : 0;
}

async function collectTreeFiles(root, relativeDirectory, extensions, output) {
  const absoluteDirectory = path.join(root, ...relativeDirectory.split("/"));
  const entries = await readdir(absoluteDirectory, { withFileTypes: true });
  entries.sort((left, right) => comparePaths(left.name, right.name));
  for (const entry of entries) {
    const relativePath = `${relativeDirectory}/${entry.name}`;
    if (entry.isDirectory()) {
      await collectTreeFiles(root, relativePath, extensions, output);
      continue;
    }
    if (!entry.isFile() || (extensions && !extensions.has(path.extname(entry.name).toLowerCase()))) continue;
    if (relativePath === IDENTITY_SOURCE) continue;
    if (NON_RUNTIME_PRODUCT_FILES.includes(relativePath)) continue;
    output.push(relativePath);
  }
}

export async function collectRuntimeFiles({ root = REPOSITORY_ROOT } = {}) {
  const resolvedRoot = path.resolve(root);
  const relativePaths = new Set(REQUIRED_INPUTS);
  for (const tree of SCANNED_TREES) {
    const found = [];
    await collectTreeFiles(resolvedRoot, tree.root, tree.extensions, found);
    for (const relativePath of found) relativePaths.add(relativePath);
  }
  const sortedPaths = [...relativePaths].sort(comparePaths);
  const files = [];
  for (const relativePath of sortedPaths) {
    const bytes = await readFile(path.join(resolvedRoot, ...relativePath.split("/"))).catch(error => {
      if (error.code === "ENOENT") throw new Error(`Required runtime input is missing: ${relativePath}`);
      throw error;
    });
    files.push({ path: relativePath, bytes: bytes.length, sha256: sha256(bytes) });
  }
  return files;
}

function aggregateBuildId(files) {
  const canonical = files
    .map(file => `${file.path}\0${file.bytes}\0${file.sha256}\n`)
    .join("");
  return sha256(Buffer.from(canonical, "utf8"));
}

function replaceExactlyOnce(source, marker, replacement) {
  const first = source.indexOf(marker);
  if (first < 0 || source.indexOf(marker, first + marker.length) >= 0) {
    throw new Error(`Service Worker template must contain exactly one ${marker} marker`);
  }
  return source.slice(0, first) + replacement + source.slice(first + marker.length);
}

export function renderServiceWorker(template, { buildId, runtimeFiles, packageFiles = [] }) {
  if (!/^[a-f0-9]{64}$/.test(buildId)) throw new Error("runtime buildId must be a lowercase SHA-256");
  const normalizedFiles = runtimeFiles.map(file => typeof file === "string"
    ? { path: file, sha256: null, precache: true }
    : {
      path: String(file.path || ""),
      sha256: typeof file.sha256 === "string" ? file.sha256 : null,
      precache: file.precache === true
    });
  let rendered = replaceExactlyOnce(template, "__RUNTIME_BUILD_ID__", buildId);
  rendered = replaceExactlyOnce(rendered, "__RUNTIME_APP_SHELL_FILES__", JSON.stringify(normalizedFiles, null, 2));
  rendered = replaceExactlyOnce(rendered, "__RUNTIME_BUNDLED_PACKAGE_FILES__", JSON.stringify(packageFiles, null, 2));
  return rendered;
}

async function collectBundledPackageFiles(root) {
  let index;
  try {
    index = JSON.parse(await readFile(path.join(root, "assets", "bundled-mods-index.json"), "utf8"));
  } catch (error) {
    throw new Error(`Bundled MOD index cannot be read for runtime resource pinning: ${String(error?.message || error)}`);
  }
  if (!Array.isArray(index?.packs)) throw new Error("Bundled MOD index must contain a packs array");
  const byPath = new Map();
  for (const pack of index.packs) {
    const relativePath = String(pack?.file || "").replaceAll("\\", "/");
    const hash = String(pack?.sha256 || pack?.integrity || "").toLowerCase();
    if (!relativePath.startsWith("dist/") || relativePath.split("/").some(part => !part || part === "." || part === "..")
      || !/^[a-f0-9]{64}$/.test(hash)) {
      throw new Error(`Bundled MOD index has an invalid immutable package identity: ${relativePath || "<missing path>"}`);
    }
    const previous = byPath.get(relativePath);
    if (previous && previous !== hash) throw new Error(`Bundled MOD index assigns conflicting hashes to ${relativePath}`);
    byPath.set(relativePath, hash);
  }
  return [...byPath.entries()].sort(([left], [right]) => comparePaths(left, right))
    .map(([relativePath, hash]) => ({ path: `./${relativePath}`, sha256: hash }));
}

// A managed distribution substitutes exactly one authenticated catalog input.
// It writes its outputs to an isolated runtime tree; source/build callers keep
// the original, explicit root contract and never discover a mutable pointer.
//
// Issue #7: a build ID recomputed from the tree being sealed is a receipt, not
// an authority. When this root carries the managed distribution declaration,
// the catalog that enters the digest is first authenticated against that
// declaration and its compressed original; an incomplete or stale catalog can
// no longer seal itself successfully.
export async function generateRuntimeRelease({ root = REPOSITORY_ROOT } = {}) {
  const resolvedRoot = path.resolve(root);
  const catalogAuthority = await assertProductCatalogAuthority({ root: resolvedRoot });
  const files = await collectRuntimeFiles({ root: resolvedRoot });
  const buildId = aggregateBuildId(files);
  const template = await readFile(path.join(resolvedRoot, "sw.template.js"), "utf8");
  const catalog = await catalogIdentity(resolvedRoot, files, catalogAuthority.status);
  const generatedModule = `export const RUNTIME_BUILD_ID = "${buildId}";\n`
    + `export const RUNTIME_MME_CATALOG = ${catalog ? `Object.freeze(${JSON.stringify(catalog)})` : "null"};\n`;
  const generatedModuleHash = sha256(Buffer.from(generatedModule, "utf8"));
  const runtimeFiles = files
    .filter(file => file.path !== "sw.template.js")
    .map(file => ({
      path: `./${file.path}`,
      sha256: file.sha256,
      precache: PRECACHED_TREES.some(prefix => file.path.startsWith(prefix)) || REQUIRED_INPUTS.includes(file.path)
    }));
  runtimeFiles.push({ path: "./src/runtime-release.generated.js", sha256: generatedModuleHash, precache: true });
  const packageFiles = await collectBundledPackageFiles(resolvedRoot);
  const worker = renderServiceWorker(template, { buildId, runtimeFiles, packageFiles });
  const metadata = {
    schemaVersion: 1,
    buildId,
    files: Object.fromEntries(files.map(file => [file.path, file.sha256])),
    sizes: Object.fromEntries(files.map(file => [file.path, file.bytes])),
    generated: {
      "sw.js": sha256(Buffer.from(worker, "utf8")),
      [IDENTITY_SOURCE]: sha256(Buffer.from(generatedModule, "utf8"))
    }
  };
  const outputs = new Map([
    ["sw.js", worker],
    ["runtime-release.json", `${JSON.stringify(metadata, null, 2)}\n`],
    [IDENTITY_SOURCE, generatedModule]
  ]);
  return { buildId, files, metadata, outputs, catalogAuthority: catalogAuthority.status };
}

async function atomicWrite(filePath, content) {
  const temporaryPath = `${filePath}.${process.pid}.tmp`;
  await writeFile(temporaryPath, content, "utf8");
  await rename(temporaryPath, filePath);
}

export async function writeRuntimeRelease({ root = REPOSITORY_ROOT, requireCatalogAuthority = false } = {}) {
  const resolvedRoot = path.resolve(root);
  // Fail before hashing the whole tree: a root that is supposed to carry the
  // managed distribution must prove its catalog first. Isolated fixture roots
  // (and the managed runtime snapshot) have no declaration and report "absent".
  const catalogAuthority = await assertProductCatalogAuthority({ root: resolvedRoot, require: requireCatalogAuthority });
  const release = await generateRuntimeRelease({ root: resolvedRoot });
  for (const [relativePath, content] of release.outputs) {
    await atomicWrite(path.join(resolvedRoot, ...relativePath.split("/")), content);
  }
  await assertRuntimeReleaseFresh({ root: resolvedRoot });
  return {
    buildId: release.buildId,
    cacheVersion: `yu-sokai-action-runtime-${release.buildId}`,
    files: release.files.length,
    catalogAuthority: catalogAuthority.status,
    declaredRuntimeBuildId: catalogAuthority.declaredRuntimeBuildId ?? null
  };
}

export async function assertRuntimeReleaseArtifacts({ root = REPOSITORY_ROOT, expectedBuildId = null } = {}) {
  const resolvedRoot = path.resolve(root);
  const metadataText = await readFile(path.join(resolvedRoot, "runtime-release.json"), "utf8");
  const metadata = JSON.parse(metadataText);
  if (metadata.schemaVersion !== 1 || !/^[a-f0-9]{64}$/.test(metadata.buildId || "")) {
    throw new Error("runtime-release.json has an invalid schema or buildId");
  }
  const filePaths = Object.keys(metadata.files || {}).sort(comparePaths);
  const sizePaths = Object.keys(metadata.sizes || {}).sort(comparePaths);
  if (!filePaths.length || filePaths.length !== sizePaths.length
    || filePaths.some((relativePath, index) => relativePath !== sizePaths[index]
      || !/^[a-f0-9]{64}$/.test(metadata.files[relativePath] || "")
      || !Number.isSafeInteger(metadata.sizes[relativePath])
      || metadata.sizes[relativePath] < 0)) {
    throw new Error("runtime-release.json has an invalid source file manifest");
  }
  const manifestBuildId = aggregateBuildId(filePaths.map(relativePath => ({
    path: relativePath,
    bytes: metadata.sizes[relativePath],
    sha256: metadata.files[relativePath]
  })));
  if (manifestBuildId !== metadata.buildId) throw new Error("runtime-release.json source manifest does not match its buildId");
  if (expectedBuildId && metadata.buildId !== expectedBuildId) {
    throw new Error(`staged runtime buildId mismatch: expected ${expectedBuildId}, got ${metadata.buildId}`);
  }
  const generatedModule = await readFile(path.join(resolvedRoot, ...IDENTITY_SOURCE.split("/")), "utf8");
  const worker = await readFile(path.join(resolvedRoot, "sw.js"), "utf8");
  const moduleId = generatedModule.match(/^export const RUNTIME_BUILD_ID = "([a-f0-9]{64})";$/m)?.[1];
  const workerId = worker.match(/^const RUNTIME_BUILD_ID = "([a-f0-9]{64})";$/m)?.[1];
  const workerCacheVersion = worker.match(/^const CACHE_VERSION = `([^`]+)`;$/m)?.[1];
  const expectedCacheVersion = `yu-sokai-action-runtime-${metadata.buildId}`;
  const generatedHashesMatch = metadata.generated?.["sw.js"] === sha256(Buffer.from(worker, "utf8"))
    && metadata.generated?.[IDENTITY_SOURCE] === sha256(Buffer.from(generatedModule, "utf8"));
  if (moduleId !== metadata.buildId
    || workerId !== metadata.buildId
    || workerCacheVersion !== "yu-sokai-action-runtime-${RUNTIME_BUILD_ID}"
    || !generatedHashesMatch) {
    throw new Error("runtime-release.json, generated runtime module, and Service Worker identity do not match");
  }
  return { buildId: metadata.buildId, cacheVersion: expectedCacheVersion };
}

export async function assertRuntimeReleaseTree({ root = REPOSITORY_ROOT, expectedBuildId = null } = {}) {
  const resolvedRoot = path.resolve(root);
  const identity = await assertRuntimeReleaseArtifacts({ root: resolvedRoot, expectedBuildId });
  const metadata = JSON.parse(await readFile(path.join(resolvedRoot, "runtime-release.json"), "utf8"));
  for (const [relativePath, expectedHash] of Object.entries(metadata.files)) {
    // The canonical template is a build input and is not shipped in the app.
    if (relativePath === "sw.template.js") continue;
    if (relativePath.startsWith("/") || relativePath.includes("\\") || relativePath.split("/").some(part => part === ".." || part === ".")) {
      throw new Error(`runtime release file path is invalid: ${relativePath}`);
    }
    let bytes;
    try {
      bytes = await readFile(path.join(resolvedRoot, ...relativePath.split("/")));
    } catch (error) {
      if (error.code === "ENOENT") throw new Error(`runtime release file is missing from staged tree: ${relativePath}`);
      throw error;
    }
    if (bytes.length !== metadata.sizes[relativePath] || sha256(bytes) !== expectedHash) {
      throw new Error(`runtime release file does not match staged build identity: ${relativePath}`);
    }
  }
  return identity;
}

export async function assertRuntimeReleaseFresh({ root = REPOSITORY_ROOT } = {}) {
  const resolvedRoot = path.resolve(root);
  const expected = await generateRuntimeRelease({ root: resolvedRoot });
  const stale = [];
  for (const relativePath of GENERATED_OUTPUTS) {
    const actual = await readFile(path.join(resolvedRoot, ...relativePath.split("/")), "utf8").catch(error => {
      if (error.code === "ENOENT") return null;
      throw error;
    });
    if (actual !== expected.outputs.get(relativePath)) stale.push(relativePath);
  }
  if (stale.length) {
    throw new Error(`Runtime release artifacts are stale: ${stale.join(", ")}. Run node tools/runtime-release.mjs --write`);
  }
  return { buildId: expected.buildId, cacheVersion: `yu-sokai-action-runtime-${expected.buildId}` };
}

function parseMode(argv) {
  if (argv.length < 1 || argv.length > 2 || !["--write", "--check"].includes(argv[0])
    || (argv.length === 2 && (!argv[1].startsWith("--root=") || !argv[1].slice(7)))) {
    throw new Error("Usage: node tools/runtime-release.mjs --write|--check [--root=explicit-runtime-tree]");
  }
  return { mode: argv[0], root: argv.length === 2 ? path.resolve(argv[1].slice(7)) : REPOSITORY_ROOT };
}

if (process.argv[1] && path.resolve(process.argv[1]) === TOOL_PATH) {
  try {
    const { mode, root } = parseMode(process.argv.slice(2));
    // A tree that carries the managed declaration (even a damaged one) must
    // prove its catalog; only roots without the declaration at all (isolated
    // runtime trees) are sealed without it.
    const requireCatalogAuthority = declarationFilesPresent(root);
    if (requireCatalogAuthority) await assertProductCatalogAuthority({ root, require: true });
    const result = mode === "--write"
      ? await writeRuntimeRelease({ root, requireCatalogAuthority })
      : await assertRuntimeReleaseFresh({ root });
    console.log(JSON.stringify({ ...result, mode }, null, 2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
