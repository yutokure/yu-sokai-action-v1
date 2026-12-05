// Restore the managed MME packages the Tauri bundled catalog is missing.
//
// v1.0 shipped 40 bundled MODs and no MME: the managed distribution
// (tools/mme-g16/distribution.v1.json + distribution/mme/manifest.json) is the
// only authenticated source of the 28 MME packages, and the canonical Tauri
// build cleans dist/mega-mega-expansion before it rebuilds anything, so those
// packages were silently dropped from the bundled catalog. This module adds the
// missing restore step between the package builders and the catalog build.
//
// It deliberately does NOT call prepareManagedDistribution(): that function
// requires a committed distribution config plus the pinned runtime build ID and
// prepares the managed runtime, which is generated *after* the bundled index is
// rewritten. Restoring must not depend on the index/Runtime generation it
// enables, so the package half of the managed authentication is reimplemented
// here as a narrow, pure helper with the same fail-closed rules:
//
//   * distribution.v1.json is the pinned authority: the manifest bytes must
//     hash to manifestSha256, the release IDs must agree, and every
//     packages[] pin must match the release index.json package row.
//   * index.json is read from its compressed original, authenticated through
//     the manifest (gzip sha256 -> expanded bytes -> expanded sha256).
//   * every restored package is read from the gzip original, re-verified after
//     decompression, its id/version re-read from the package manifest, and only
//     then written atomically inside the owned dist/mega-mega-expansion output.
//   * the four host packages that are both bundled and managed are NOT written
//     over. The official builders own those files; this module compares the
//     managed original byte-for-byte (sha256 + bytes) with the built file and
//     fails closed on any difference, naming both identities so the difference
//     can be classified instead of being overwritten.
//
// The Git-commit equality check and the Runtime generation stay in
// prepareManagedDistribution(); nothing here weakens them.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { readManagedFile } from "../managed-file.mjs";

const MODULE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

export const MANAGED_CONFIG_PATH = "tools/mme-g16/distribution.v1.json";
export const MANAGED_MANIFEST_PATH = "distribution/mme/manifest.json";
// Owned output directory of the canonical Tauri package build
// (tools/bundled-mods.mjs BUNDLED_DIST_OUTPUT_DIRS). The restore step only ever
// writes below it.
export const RESTORE_DIST_DIRECTORY = "dist/mega-mega-expansion";
// The managed release packages that are restored; the remaining four managed
// packages are the host packages the official builders generate themselves.
export const MANAGED_RESTORE_PACKAGE_COUNT = 28;
// Mirrors HOST_PACKAGES in tools/mega-mega-expansion/g-gate-runtime.mjs (the
// authority the managed release was built from). A test pins the two lists
// equal so this mirror cannot drift silently.
export const HOST_PACKAGE_DIST_PATHS = Object.freeze([
  "dist/yu-standard-tiles/Yu-Standard-Tiles-1.1.0.yuactionmod",
  "dist/worldgen-biomes/WorldGen-Biomes-0.3.0.yuactionmod",
  "dist/worldgen45/worldgen-research-algorithms-1.0.0.yuactionmod",
  "dist/worldgen45-showcase/WorldGen45-Gate-N-Showcase-1.0.0.yuactionmod"
]);

const hashPattern = /^[a-f0-9]{64}$/;
const sha256Hex = bytes => createHash("sha256").update(bytes).digest("hex");
const normalizeRelative = value => String(value).replaceAll("\\", "/");

// Same rules as the managed reader: a repository-relative forward-slash path
// with no empty/./.. component can never escape the root.
function safeRelative(relative) {
  assert.equal(typeof relative, "string", "Managed path must be a string");
  assert.ok(relative && !relative.includes("\\") && !relative.includes(":") && !relative.includes("\0")
    && !relative.split("/").some(part => !part || part === "." || part === ".."), `Unsafe managed path: ${relative}`);
  return relative;
}

function inside(root, relative) {
  const absolute = path.resolve(root, safeRelative(relative));
  const tail = path.relative(root, absolute);
  assert.ok(tail && !tail.startsWith("..") && !path.isAbsolute(tail), `Managed path escapes root: ${relative}`);
  return absolute;
}

async function lstatOrNull(target) {
  try { return await fs.lstat(target); }
  catch (error) { if (error.code === "ENOENT") return null; throw error; }
}

// Reject symlinks before descending or creating below them, exactly like the
// managed cache preparation does. The restore never follows a local alias; the
// realpath equality also catches Windows directory junctions, which some Node
// builds report as ordinary directories to lstat().
async function ensureRealDirectory(root, relative) {
  const absolute = inside(root, relative);
  try { await fs.mkdir(absolute); }
  catch (error) { if (error.code !== "EEXIST") throw error; }
  const info = await fs.lstat(absolute);
  assert.ok(info.isDirectory() && !info.isSymbolicLink(), `Restore output must be a real directory: ${relative}`);
  assert.equal(await fs.realpath(absolute), path.resolve(absolute), `Restore output must not be a link or junction: ${relative}`);
  return absolute;
}

async function writeFlushed(file, content) {
  const handle = await fs.open(file, "wx");
  try { await handle.writeFile(content); await handle.sync(); }
  finally { await handle.close(); }
}

// Write one package atomically: a complete flushed temporary file in the same
// directory is renamed over the destination, so a failed restore leaves either
// the previous file or no file, never a truncated package.
async function writePackageAtomic(directory, name, bytes) {
  const target = path.join(directory, name);
  const tail = path.relative(directory, target);
  assert.ok(tail && !tail.includes("..") && !path.isAbsolute(tail), `Unsafe package file name: ${name}`);
  const temporary = path.join(directory, `.${name}.${process.pid}.${Date.now()}.tmp`);
  try {
    await writeFlushed(temporary, bytes);
    await fs.rename(temporary, target);
  } finally {
    await fs.rm(temporary, { force: true });
  }
  return target;
}

async function readJsonSafe(root, relative, label) {
  let bytes;
  try { bytes = await readManagedFile(root, relative); }
  catch (error) { throw new Error(`${label} is unreadable (${relative}): ${error?.message || error}`); }
  try { return { bytes, json: JSON.parse(bytes.toString("utf8")) }; }
  catch (error) { throw new Error(`${label} is not valid JSON (${relative}): ${error?.message || error}`); }
}

// gzip original -> expanded bytes, verifying every recorded identity. This is
// the same chain prepareManagedDistribution() enforces, applied to one row.
export async function readAuthenticatedOriginal(root, manifestRow) {
  assert.ok(manifestRow && typeof manifestRow === "object", "Managed manifest row is required");
  const relative = safeRelative(manifestRow.path);
  assert.equal(manifestRow.source?.format, "gzip", `Managed original must be gzip: ${relative}`);
  assert.match(String(manifestRow.source.sha256 || ""), hashPattern, `Managed gzip sha256 is malformed: ${relative}`);
  assert.ok(Number.isSafeInteger(manifestRow.bytes) && manifestRow.bytes > 0, `Managed expanded size is invalid: ${relative}`);
  assert.match(String(manifestRow.sha256 || ""), hashPattern, `Managed expanded sha256 is malformed: ${relative}`);
  const originalFile = safeRelative(manifestRow.source.file);
  const packed = await readManagedFile(root, originalFile);
  assert.equal(sha256Hex(packed), manifestRow.source.sha256, `Managed compressed original changed or missing: ${originalFile}`);
  let raw;
  try { raw = gunzipSync(packed); }
  catch (error) { throw new Error(`Managed gzip original is corrupt: ${originalFile}: ${error?.message || error}`); }
  assert.equal(raw.length, manifestRow.bytes, `Managed expanded size changed after gunzip: ${relative}`);
  assert.equal(sha256Hex(raw), manifestRow.sha256, `Managed expanded content changed after gunzip: ${relative}`);
  return raw;
}

export function packageFileBasename(manifestPath) {
  const normalized = safeRelative(manifestPath);
  const name = normalized.split("/").pop();
  assert.ok(name && !name.includes("/") && !name.includes("\\"), `Managed package name is unsafe: ${manifestPath}`);
  assert.ok(!name.startsWith("."), `Managed package name is hidden: ${manifestPath}`);
  return name;
}

// Authenticate the pinned managed distribution without preparing any Runtime.
// Returns the release index (the authoritative package id/version/path/sha256
// table) plus the manifest rows needed to restore individual packages.
// The managed-configuration authenticator in prepare-distribution.mjs also
// requires the shipped configuration and manifest to be the bytes committed at
// HEAD ("Committed authentic distribution configuration/manifest required").
// The restore re-implements the hash/path half of the contract, so it has to
// keep the Git half as well or a locally edited pin could be restored.
//
// P2-05: the official distribution path and the isolated test fixture path are
// deliberately different contracts. The official path (the default) must fail
// closed unless the Git comparison actually succeeded; a deployment without
// Git can never silently pass as authenticated. Only an explicit fixture flag
// on a root outside this module may skip that comparison, and the flag is never
// accepted for the repository root itself, so production cannot opt in by
// accident.
let moduleRootRealPromise = null;
function moduleRootReal() {
  moduleRootRealPromise ??= fs.realpath(MODULE_ROOT);
  return moduleRootRealPromise;
}

async function assertIsolatedFixtureRoot(root) {
  const moduleRoot = await moduleRootReal();
  const relative = path.relative(moduleRoot, root);
  const outside = relative !== "" && (relative === ".." || relative.startsWith(".." + path.sep) || path.isAbsolute(relative));
  assert.ok(outside, `Managed restore fixture mode is only allowed for an isolated root outside the repository: ${root}`);
}

async function committedBytes(root, relative) {
  return new Promise(resolve => {
    execFile("git", ["show", `HEAD:${relative}`], { cwd: root, encoding: "buffer", maxBuffer: 8 * 1024 * 1024 }, (error, stdout) => {
      if (!error) return resolve({ bytes: Buffer.from(stdout), reason: null, detail: null });
      const reason = error.code === "ENOENT" ? "git-unavailable" : "git-command-failed";
      resolve({ bytes: null, reason, detail: String(error.message || error) });
    });
  });
}

export async function verifyCommittedManagedInputs({ root, configBytes, manifestBytes, config, manifest, gitShow = committedBytes }) {
  const committedConfig = await gitShow(root, MANAGED_CONFIG_PATH);
  const committedManifest = await gitShow(root, safeRelative(config.manifest || MANAGED_MANIFEST_PATH));
  if (!committedConfig?.bytes || !committedManifest?.bytes) {
    return {
      verified: false,
      reason: committedConfig?.reason || committedManifest?.reason || "git-unavailable",
      detail: committedConfig?.detail || committedManifest?.detail || null
    };
  }
  assert.equal(sha256Hex(committedConfig.bytes), sha256Hex(configBytes),
    "Managed distribution configuration differs from the committed authentic file");
  assert.equal(sha256Hex(committedManifest.bytes), sha256Hex(manifestBytes),
    "Managed distribution manifest differs from the committed authentic file");
  return { verified: true, configSha256: sha256Hex(configBytes), manifestSha256: sha256Hex(manifestBytes) };
}

export async function authenticateManagedPackageSet({ root = MODULE_ROOT, fixture = false } = {}) {
  root = await fs.realpath(root);
  if (fixture) await assertIsolatedFixtureRoot(root);
  const { bytes: configBytes, json: config } = await readJsonSafe(root, MANAGED_CONFIG_PATH, "Managed distribution configuration");
  assert.equal(config.schemaVersion, "mme-g16-managed-distribution-v1", "Unexpected managed distribution schema");
  assert.match(String(config.manifestSha256 || ""), hashPattern, "Managed manifest sha256 is malformed");
  assert.match(String(config.releaseId || ""), hashPattern, "Managed release ID is malformed");
  assert.ok(Array.isArray(config.packages) && config.packages.length, "Managed distribution packages[] is required");

  const manifestBytes = await readManagedFile(root, safeRelative(config.manifest || MANAGED_MANIFEST_PATH));
  assert.equal(sha256Hex(manifestBytes), config.manifestSha256, "Managed manifest does not match the pinned manifestSha256");
  const manifest = JSON.parse(manifestBytes.toString("utf8"));
  assert.equal(manifest.releaseId, config.releaseId, "Managed manifest release ID differs from the pinned configuration");
  assert.ok(Array.isArray(manifest.files) && manifest.files.length, "Managed manifest files[] is required");
  const committed = fixture
    ? { verified: false, reason: "isolated-fixture", detail: "Git comparison intentionally skipped for an isolated fixture root" }
    : await verifyCommittedManagedInputs({ root, configBytes, manifestBytes, config, manifest });
  if (!fixture && committed.verified !== true) {
    throw new Error("Managed distribution Git verification is required for the official distribution path"
      + ` (reason: ${committed.reason}${committed.detail ? `: ${committed.detail}` : ""});`
      + " use the explicit, isolated fixture mode only for test fixtures outside the repository");
  }
  const files = new Map();
  for (const row of manifest.files) files.set(safeRelative(row.path), row);
  assert.equal(files.size, manifest.files.length, "Managed manifest has duplicate file paths");
  const catalogRow = files.get("catalog.json");
  assert.ok(catalogRow, "Managed manifest must authenticate catalog.json");
  assert.equal(catalogRow.sha256, config.catalogSha256, "Managed catalog sha256 differs from the pinned configuration");
  const indexRow = files.get("index.json");
  assert.ok(indexRow, "Managed manifest must authenticate index.json");
  const indexBytes = await readAuthenticatedOriginal(root, indexRow);
  const releaseIndex = JSON.parse(indexBytes.toString("utf8"));
  assert.equal(releaseIndex.schemaVersion, "mme-distribution-index-v1", "Unexpected managed release index schema");
  assert.equal(releaseIndex.releaseId, config.releaseId, "Managed release index identity differs from the pinned configuration");
  assert.ok(Array.isArray(releaseIndex.packages) && releaseIndex.packages.length, "Managed release index packages[] is required");

  const pins = new Map();
  for (const pin of config.packages) {
    assert.equal(typeof pin.id, "string", "Managed package pin id is required");
    assert.match(String(pin.sha256 || ""), hashPattern, `Managed package pin sha256 is malformed: ${pin.id}`);
    assert.ok(!pins.has(pin.id), `Managed package pin is duplicated: ${pin.id}`);
    pins.set(pin.id, pin.sha256);
  }
  const packages = new Map();
  for (const row of releaseIndex.packages) {
    assert.equal(typeof row.id, "string", "Release index package id is required");
    assert.equal(typeof row.version, "string", `Release index package version is required: ${row.id}`);
    assert.ok(!packages.has(row.id), `Release index package is duplicated: ${row.id}`);
    assert.equal(pins.get(row.id), row.sha256, `Managed pin differs from the release index: ${row.id}`);
    const manifestRow = files.get(safeRelative(row.path));
    assert.ok(manifestRow, `Release package has no authenticated manifest row: ${row.id} (${row.path})`);
    assert.equal(manifestRow.sha256, row.sha256, `Manifest expanded sha256 differs from the release index: ${row.id}`);
    assert.ok(Number.isSafeInteger(manifestRow.bytes) && manifestRow.bytes > 0, `Manifest expanded size is invalid: ${row.id}`);
    packages.set(row.id, { ...row, path: normalizeRelative(row.path), manifestRow });
  }
  assert.equal(packages.size, pins.size, "Managed configuration and release index package counts differ");
  const restorable = [...packages.values()].filter(row => row.role !== "host");
  const host = [...packages.values()].filter(row => row.role === "host");
  return {
    root, config, configSha256: sha256Hex(configBytes), manifest, manifestSha256: config.manifestSha256,
    committedGitVerification: committed,
    fixtureMode: fixture === true,
    releaseIndex, files, packages, pins, restorable, host
  };
}

async function readPackageManifest(bytes, label) {
  const { readMod3Zip } = await import("../../src/mods3/zip-reader.js");
  const file = {
    name: label,
    size: bytes.length,
    arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
  };
  const archive = await readMod3Zip(file);
  try { return await archive.readJson("manifest.json"); }
  finally { archive.dispose(); }
}

// Compare the managed original of every host package with the artifact the
// official builder produced. Nothing is overwritten: a difference is reported
// with both identities and fails the restore so the distribution contract can
// decide instead of silently shipping one of the two.
export async function verifyHostDuplicatePacks({ root, contract }) {
  const byBasename = new Map(HOST_PACKAGE_DIST_PATHS.map(relative => [path.basename(relative), relative]));
  const findings = [];
  for (const pkg of contract.host) {
    const name = packageFileBasename(pkg.path);
    const distRelative = byBasename.get(name);
    if (!distRelative) {
      findings.push({ id: pkg.id, reason: "host package has no known bundled builder output", managedFile: pkg.path, distFile: null });
      continue;
    }
    const managed = await readAuthenticatedOriginal(root, pkg.manifestRow);
    const managedManifest = await readPackageManifest(managed, name);
    let built;
    try { built = await readManagedFile(root, distRelative); }
    catch (error) {
      findings.push({ id: pkg.id, reason: "bundled builder output is missing", managedFile: pkg.path, distFile: distRelative, detail: String(error?.message || error) });
      continue;
    }
    if (built.length !== managed.length || sha256Hex(built) !== sha256Hex(managed)) {
      let builtManifest = null;
      try { builtManifest = await readPackageManifest(built, name); } catch { /* reported by hash identity */ }
      findings.push({
        id: pkg.id, reason: "managed original and bundled builder output differ",
        managedFile: pkg.path, distFile: distRelative,
        managedBytes: managed.length, managedSha256: sha256Hex(managed),
        builtBytes: built.length, builtSha256: sha256Hex(built),
        managedManifest: { id: managedManifest?.id, version: managedManifest?.version },
        builtManifest: builtManifest ? { id: builtManifest.id, version: builtManifest.version } : null
      });
    }
  }
  if (findings.length) {
    const details = findings.map(row => `${row.id}: ${row.reason}`
      + (row.managedSha256 ? ` (managed ${row.managedBytes}B ${row.managedSha256} vs bundled ${row.builtBytes}B ${row.builtSha256})` : "")
      + (row.managedManifest ? ` [managed ${row.managedManifest.id}@${row.managedManifest.version}${row.builtManifest ? ` vs bundled ${row.builtManifest.id}@${row.builtManifest.version}` : ""}]` : ""));
    throw new Error("managed host packages do not match the bundled builder output; refusing to overwrite: " + details.join("; "));
  }
  return contract.host.map(pkg => ({
    id: pkg.id, version: pkg.version, managedFile: pkg.path,
    distFile: HOST_PACKAGE_DIST_PATHS.find(relative => path.basename(relative) === packageFileBasename(pkg.path)),
    bytes: pkg.manifestRow.bytes, sha256: pkg.manifestRow.sha256, identical: true
  }));
}

/**
 * Narrow, single-archive restore used by the server's directly-servable dist
 * path (P1-01). A directly fetchable `dist/.../*.yuactionmod` may be missing or
 * invalid even when the expanded resource cache is complete; this helper
 * restores exactly that one archive from its authenticated gzip original.
 *
 * - The path must name one file below RESTORE_DIST_DIRECTORY, so a caller can
 *   never redirect the restore to another dist generation or directory.
 * - The packaged catalog identity (sha256/bytes/id/version) must agree with the
 *   authenticated managed original; a disagreement is a generation mismatch and
 *   fails instead of falling back to an older or unverified archive.
 * - A destination that already matches is not rewritten.
 * - The managed-host packages are builder outputs and are never written here;
 *   they are reported as not restorable so the official builder path can
 *   regenerate them.
 * Returns { restored, managed, restorable, ... }. Non-managed archives return
 * { restored:false, managed:false } and are left to the official builder path.
 */
export async function restoreManagedPackageArchive({
  root = MODULE_ROOT,
  relative,
  expectedSha256 = null,
  expectedBytes = null,
  packageId = null,
  packageVersion = null,
  fixture = false,
  contract = null
} = {}) {
  const normalized = safeRelative(relative);
  const prefix = RESTORE_DIST_DIRECTORY + "/";
  assert.ok(normalized.startsWith(prefix),
    `Managed archive restore must stay inside ${RESTORE_DIST_DIRECTORY}: ${relative}`);
  const name = normalized.slice(prefix.length);
  assert.ok(name && !name.includes("/") && !name.startsWith("."),
    `Managed archive restore must name exactly one package file: ${relative}`);
  const packageName = packageFileBasename(name);
  const managed = contract || await authenticateManagedPackageSet({ root, fixture });
  const packageRoot = managed.root;
  const byName = candidate => packageFileBasename(candidate.path) === packageName;
  const pkg = managed.restorable.find(byName);
  if (!pkg) {
    const managedHost = managed.host.some(byName);
    return {
      restored: false, managed: managedHost, restorable: false,
      reason: managedHost ? "managed-host-package-is-an-official-builder-output" : "not-a-managed-package",
      file: normalized
    };
  }
  const expected = expectedSha256 === null ? pkg.sha256 : String(expectedSha256).toLowerCase();
  assert.match(expected, hashPattern, `Bundled archive identity is malformed: ${normalized}`);
  assert.equal(expected, pkg.sha256,
    `Bundled archive identity differs from the authenticated managed original (generation mismatch): ${normalized}`);
  if (expectedBytes !== null && expectedBytes !== undefined) {
    assert.equal(Number(expectedBytes), pkg.manifestRow.bytes,
      `Bundled archive size differs from the authenticated managed original (generation mismatch): ${normalized}`);
  }
  if (packageId !== null && packageId !== undefined) {
    assert.equal(String(packageId), pkg.id,
      `Bundled archive package id differs from the authenticated managed original (generation mismatch): ${normalized}`);
  }
  if (packageVersion !== null && packageVersion !== undefined) {
    assert.equal(String(packageVersion), pkg.version,
      `Bundled archive package version differs from the authenticated managed original (generation mismatch): ${normalized}`);
  }
  const target = path.join(packageRoot, ...normalized.split("/"));
  try {
    const info = await fs.lstat(target);
    assert.ok(info.isFile() && !info.isSymbolicLink(), `Managed archive destination must be a real file: ${normalized}`);
    const existing = await fs.readFile(target);
    if (existing.length === pkg.manifestRow.bytes && sha256Hex(existing) === pkg.sha256) {
      return {
        restored: false, alreadyValid: true, managed: true, restorable: true,
        file: normalized, id: pkg.id, version: pkg.version,
        bytes: existing.length, sha256: pkg.sha256
      };
    }
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  const raw = await readAuthenticatedOriginal(packageRoot, pkg.manifestRow);
  const manifest = await readPackageManifest(raw, packageName);
  assert.equal(manifest.id, pkg.id, `Managed package manifest id differs: ${pkg.path}`);
  assert.equal(manifest.version, pkg.version, `Managed package manifest version differs: ${pkg.path}`);
  await ensureRealDirectory(packageRoot, "dist");
  const directory = await ensureRealDirectory(packageRoot, RESTORE_DIST_DIRECTORY);
  const written = await writePackageAtomic(directory, packageName, raw);
  const after = await fs.readFile(written);
  assert.equal(after.length, raw.length, `Restored package size changed on disk: ${packageName}`);
  assert.equal(after.length, pkg.manifestRow.bytes, `Restored package size differs from the authenticated original: ${packageName}`);
  assert.equal(sha256Hex(after), pkg.sha256, `Restored package content differs from the authenticated original: ${packageName}`);
  return {
    restored: true, managed: true, restorable: true,
    file: normalized, id: pkg.id, version: pkg.version,
    bytes: after.length, sha256: pkg.sha256,
    gzipSha256: pkg.manifestRow.source.sha256
  };
}

/**
 * Restore the managed MME packages into the owned dist output directory.
 *
 * - Reads only the pinned managed configuration/manifest and the gzip
 *   originals they authenticate; a missing, corrupt or changed input fails.
 * - Writes each package atomically below dist/mega-mega-expansion/ and
 *   re-verifies the written bytes.
 * - Verifies the four managed host packages against the bundled builder output
 *   and never overwrites them.
 * - Never calls prepareManagedDistribution() and never reads the managed
 *   runtime cache, so it cannot depend on the catalog/Runtime it feeds.
 */
export async function restoreBundledManagedPackages({
  root = MODULE_ROOT, log = () => {}, enforceManagedShape = true, compareHostDuplicates = true, fixture = false
} = {}) {
  const contract = await authenticateManagedPackageSet({ root, fixture });
  root = contract.root;
  if (enforceManagedShape) {
    assert.equal(contract.restorable.length, MANAGED_RESTORE_PACKAGE_COUNT,
      `managed restore set must be the ${MANAGED_RESTORE_PACKAGE_COUNT} non-host packages, found ${contract.restorable.length}`);
    assert.equal(contract.host.length, HOST_PACKAGE_DIST_PATHS.length,
      `managed host package set must be the ${HOST_PACKAGE_DIST_PATHS.length} bundled packages, found ${contract.host.length}`);
  }
  await ensureRealDirectory(root, "dist");
  const directory = await ensureRealDirectory(root, RESTORE_DIST_DIRECTORY);

  const restored = [];
  const names = new Set();
  for (const pkg of contract.restorable) {
    const name = packageFileBasename(pkg.path);
    assert.ok(!names.has(name), `Restore package file name collides: ${name}`);
    names.add(name);
    const raw = await readAuthenticatedOriginal(root, pkg.manifestRow);
    const manifest = await readPackageManifest(raw, name);
    assert.equal(manifest.id, pkg.id, `Managed package manifest id differs: ${pkg.path}`);
    assert.equal(manifest.version, pkg.version, `Managed package manifest version differs: ${pkg.path}`);
    const target = await writePackageAtomic(directory, name, raw);
    const written = await fs.readFile(target);
    assert.equal(written.length, raw.length, `Restored package size changed on disk: ${name}`);
    assert.equal(sha256Hex(written), sha256Hex(raw), `Restored package content changed on disk: ${name}`);
    restored.push({
      id: pkg.id, version: pkg.version, bytes: raw.length, sha256: sha256Hex(raw),
      file: normalizeRelative(path.relative(root, target)),
      gzipSha256: pkg.manifestRow.source.sha256
    });
  }
  const hostDuplicates = compareHostDuplicates ? await verifyHostDuplicatePacks({ root, contract }) : [];
  log(`managed MME packages: restored ${restored.length} authenticated packages` +
    (compareHostDuplicates ? `; ${hostDuplicates.length} managed host packages byte-identical to the bundled build` : ""));
  return {
    status: "AUTHENTICATED_MANAGED_BUNDLED_PACKAGES_RESTORED",
    releaseId: contract.config.releaseId,
    manifestSha256: contract.manifestSha256,
    runtimeBuildIdPinned: contract.config.runtimeBuildId,
    restoreDirectory: RESTORE_DIST_DIRECTORY,
    restoredCount: restored.length,
    restored,
    hostDuplicateCount: hostDuplicates.length,
    hostDuplicates,
    allManagedCompressedInputsVerified: true,
    committedConfigurationVerified: contract.committedGitVerification?.verified === true,
    fixtureMode: contract.fixtureMode === true,
    gitVerification: {
      mode: contract.fixtureMode === true ? "isolated-fixture" : "committed",
      verified: contract.committedGitVerification?.verified === true,
      reason: contract.committedGitVerification?.reason || null
    },
    prepareManagedDistributionCalled: false
  };
}

// Pure, generation-independent comparison between the canonical bundled index
// and the expected id/version/hash sets. Both directions are checked (missing
// and unexpected entries), together with duplicate/active policy mistakes, so
// matching only the count can never pass.
export function compareBundledCatalogToExpectation(index, expectation) {
  const errors = [];
  const packs = Array.isArray(index?.packs) ? index.packs : null;
  if (index?.schemaVersion !== 1) errors.push("index schemaVersion must be 1");
  if (!packs) return { ok: false, errors: [...errors, "index packs must be an array"], counts: {} };
  const expectedActive = Array.isArray(expectation?.active) ? expectation.active : [];
  const expectedRestoreOnly = Array.isArray(expectation?.restoreOnly) ? expectation.restoreOnly : [];
  if (!expectedActive.length) errors.push("expectation.active is required");
  if (new Set(expectedActive.map(row => row.id)).size !== expectedActive.length) errors.push("expectation.active has duplicate ids");
  const expectedKeys = new Set();
  for (const row of expectedActive) {
    const key = row.id + "@" + row.version;
    if (expectedKeys.has(key)) errors.push("expectation.active has duplicate key: " + key);
    expectedKeys.add(key);
    if (!hashPattern.test(String(row.sha256 || ""))) errors.push("expectation.active has malformed sha256: " + row.id);
  }

  const active = packs.filter(pack => pack.defaultEnabled === true);
  const restoreOnly = packs.filter(pack => pack.restoreOnly === true);
  const byId = new Map();
  for (const pack of packs) {
    for (const field of ["id", "version", "key", "file", "bytes", "sha256", "integrity", "mediaProfile", "resourceRoot", "manifestPath", "source", "defaultEnabled", "dependencies", "warnings"]) {
      if (pack?.[field] === undefined || pack?.[field] === null) errors.push(`index pack ${pack?.id || "?"} is missing field: ${field}`);
    }
    if (pack?.key !== pack?.id + "@" + pack?.version) errors.push(`index pack has an inconsistent key: ${pack?.id || "?"}`);
    if (pack?.defaultEnabled !== !pack?.restoreOnly) errors.push(`index pack has an inconsistent default/restore-only policy: ${pack?.key || "?"}`);
    if (!/^[a-f0-9]{64}$/.test(String(pack?.sha256 || ""))) errors.push(`index pack sha256 is malformed: ${pack?.id || "?"}`);
    if (!(Number.isSafeInteger(pack?.bytes) && pack.bytes > 0)) errors.push(`index pack bytes are invalid: ${pack?.id || "?"}`);
    const file = String(pack?.file || "");
    if (!file.startsWith("dist/") || !file.endsWith(".yuactionmod")) errors.push(`index pack file is outside dist/: ${file || "?"}`);
    if (pack?.resourceRoot !== `bundled-mods/${pack?.id}/${pack?.version}`) errors.push(`index pack resourceRoot is unexpected: ${pack?.key || "?"}`);
    if (pack?.manifestPath !== `bundled-mods/${pack?.id}/${pack?.version}/manifest.json`) errors.push(`index pack manifestPath is unexpected: ${pack?.key || "?"}`);
  }
  for (const pack of active) {
    if (byId.has(pack.id)) errors.push("duplicate active pack id in index: " + pack.id);
    byId.set(pack.id, pack);
  }
  for (const expected of expectedActive) {
    const actual = byId.get(expected.id);
    if (!actual) { errors.push(`active pack missing from catalog: ${expected.id}@${expected.version}`); continue; }
    if (actual.version !== expected.version) errors.push(`active pack version differs: ${expected.id} has ${actual.version}, expected ${expected.version}`);
    if (actual.sha256 !== expected.sha256) errors.push(`active pack sha256 differs: ${expected.id}@${actual.version} ${actual.sha256}, expected ${expected.sha256}`);
  }
  for (const actual of active) if (!expectedActive.some(row => row.id === actual.id)) errors.push(`unexpected active pack in catalog: ${actual.key} (${actual.file})`);

  const expectedRestoreKeys = new Set(expectedRestoreOnly.map(row => row.id + "@" + row.version));
  if (expectedRestoreKeys.size !== expectedRestoreOnly.length) errors.push("expectation.restoreOnly has duplicate keys");
  for (const row of expectedRestoreOnly) {
    if (!row.file || !row.sha256 || !row.version) errors.push("expectation.restoreOnly row is incomplete: " + row.id);
    else if (!hashPattern.test(String(row.sha256))) errors.push("expectation.restoreOnly has malformed sha256: " + row.id);
  }
  const actualRestore = new Map(restoreOnly.map(pack => [pack.id + "@" + pack.version, pack]));
  for (const expected of expectedRestoreOnly) {
    const key = expected.id + "@" + expected.version;
    const actual = actualRestore.get(key);
    if (!actual) { errors.push(`restore-only pack missing from catalog: ${key}`); continue; }
    if (actual.file !== expected.file) errors.push(`restore-only pack file differs: ${key} ${actual.file}, expected ${expected.file}`);
    if (actual.sha256 !== expected.sha256) errors.push(`restore-only pack sha256 differs: ${key} ${actual.sha256}, expected ${expected.sha256}`);
    if (actual.defaultEnabled !== false) errors.push(`restore-only pack must not be default enabled: ${key}`);
    const activeSameId = byId.get(expected.id);
    if (activeSameId && !(Number.parseInt(activeSameId.version.split(".")[0], 10) >= Number.parseInt(expected.version.split(".")[0], 10))) {
      errors.push(`restore-only pack is not older than the active pack: ${key} vs ${activeSameId.key}`);
    }
  }
  for (const actual of restoreOnly) if (!expectedRestoreKeys.has(actual.key)) errors.push(`unexpected restore-only pack in catalog: ${actual.key} (${actual.file})`);

  return {
    ok: errors.length === 0,
    errors,
    counts: {
      active: active.length,
      restoreOnly: restoreOnly.length,
      expectedActive: expectedActive.length,
      expectedRestoreOnly: expectedRestoreOnly.length
    }
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const report = await restoreBundledManagedPackages({ log: message => console.log(message) });
    console.log(JSON.stringify(report, null, 2));
  } catch (error) {
    console.error(error.stack || error);
    process.exitCode = 1;
  }
}
