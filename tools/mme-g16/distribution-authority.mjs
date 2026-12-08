// Authority resolution for the managed MME distribution catalog.
//
// Issue #7 (v1.1.0, 84/144 Worlds): the Tauri release path sealed the frontend
// from whatever `src/mme-distribution.generated.json` happened to contain and
// recomputed a build ID from that same tree, so an incomplete catalog sealed
// itself successfully. This module is the missing independent authority:
//
//   tools/mme-g16/distribution.v1.json   declares the release ID, the catalog
//                                        SHA-256, the World count, the exact
//                                        logical World ID set and the pinned
//                                        package set.
//   distribution/mme/manifest.json       is authenticated by the declaration
//                                        (manifestSha256) and authenticates the
//                                        compressed originals it lists.
//   distribution/mme/archives/catalog.json.gz
//                                        is the only source the expanded product
//                                        catalog may come from. The chain is
//                                        gzip original -> declared gzip SHA-256
//                                        -> expanded bytes/length -> declared
//                                        catalog SHA-256.
//
// Nothing here trusts the shipped catalog, a cache, or a previously sealed
// tree: expected values only ever come from the declaration and the
// authenticated original. The expanded catalog is a build product, so it is
// authored here (staged) and then verified here again by the seal.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";
import { gunzipSync } from "node:zlib";

export const MANAGED_CONFIG_PATH = "tools/mme-g16/distribution.v1.json";
export const MANAGED_MANIFEST_PATH = "distribution/mme/manifest.json";
export const RELEASE_CATALOG_PATH = "catalog.json";
export const PRODUCT_CATALOG_PATH = "src/mme-distribution.generated.json";
// F-1 (v1.1.2): the SHIPPED runtime artifact is the authenticated gzip original
// itself, copied byte for byte. The expanded 322 MB catalog above is a build and
// audit product only; it must never reach a frontend tree (see
// tools/stage-tauri-dist.mjs and tools/asset-response-size-audit.mjs).
export const PRODUCT_CATALOG_GZIP_PATH = "src/mme-distribution.generated.json.gz";

const hashPattern = /^[a-f0-9]{64}$/;
const sha256Hex = bytes => createHash("sha256").update(bytes).digest("hex");

function safeRelative(relative, label) {
  assert.equal(typeof relative, "string", `${label} must be a repository-relative string`);
  assert.ok(relative && !relative.includes("\\") && !relative.includes(":") && !relative.includes("\0")
    && !relative.split("/").some(part => !part || part === "." || part === ".."),
    `${label} is not a safe repository-relative path: ${relative}`);
  return relative;
}

function inside(root, relative, label = "path") {
  const absolute = path.resolve(root, safeRelative(relative, label));
  const tail = path.relative(root, absolute);
  assert.ok(tail && !tail.startsWith("..") && !path.isAbsolute(tail), `${label} escapes the root: ${relative}`);
  return absolute;
}

function formatIds(ids, limit = 8) {
  if (!ids.length) return "none";
  const shown = ids.slice(0, limit).join(", ");
  return ids.length > limit ? `${shown}, ... (${ids.length} total)` : shown;
}

function categoryOf(logicalWorldId) {
  const match = /^mme-(\d{2})-\d{2}$/.exec(String(logicalWorldId || ""));
  return match ? `T${match[1]}` : "unknown";
}

function categoryRollup(ids) {
  const counts = new Map();
  for (const id of ids) {
    const category = categoryOf(id);
    counts.set(category, (counts.get(category) || 0) + 1);
  }
  return Object.fromEntries([...counts].sort(([left], [right]) => left.localeCompare(right)));
}

/**
 * True when this root carries the complete managed distribution declaration.
 * Product roots have it; an isolated managed-runtime tree
 * (work/g16-managed-runtime/.../runtime) deliberately does not. A partial or
 * unparsable declaration is NOT the authority: assertProductCatalogAuthority()
 * still fails closed for it when the authority is required, so a damaged
 * declaration can never act as a silent bypass.
 */
export function catalogAuthorityPresent(root) {
  return declarationShape(root).complete;
}

/** True when either declaration file exists, even if the declaration is damaged. */
export function declarationFilesPresent(root) {
  return declarationShape(root).filesPresent;
}

function declarationShape(root) {
  const resolved = path.resolve(root);
  const configPath = path.join(resolved, ...MANAGED_CONFIG_PATH.split("/"));
  const manifestPath = path.join(resolved, ...MANAGED_MANIFEST_PATH.split("/"));
  if (!existsSync(configPath) || !existsSync(manifestPath)) return { filesPresent: false, complete: false };
  try {
    const config = JSON.parse(readFileSync(configPath, "utf8"));
    const complete = config?.schemaVersion === "mme-g16-managed-distribution-v1"
      && Array.isArray(config.logicalWorldIds) && config.logicalWorldIds.length > 0
      && Number.isSafeInteger(config.worlds) && config.worlds > 0
      && hashPattern.test(config.catalogSha256 || "");
    return { filesPresent: true, complete };
  } catch {
    return { filesPresent: true, complete: false };
  }
}

const authorityCache = new Map();

async function readRegularFile(absolute, label, hint = null) {
  let info;
  try {
    info = await fs.lstat(absolute);
  } catch (error) {
    if (error.code === "ENOENT") throw new Error(`${label} is missing: ${path.basename(absolute)}${hint ? ` (${hint})` : ""}`);
    throw error;
  }
  if (!info.isFile() || info.isSymbolicLink()) throw new Error(`${label} must be a regular file, not a link: ${absolute}`);
  return fs.readFile(absolute);
}

/**
 * Authenticate the declaration, the manifest and the compressed original, and
 * return the expected facts. Cached per (root, config bytes, manifest bytes) so
 * repeated build gates do not re-expand 322 MB in one process.
 */
export async function loadCatalogAuthority({ root }) {
  const resolved = path.resolve(root);
  const configBytes = await readRegularFile(inside(resolved, MANAGED_CONFIG_PATH, "managed configuration"), "Managed distribution configuration");
  const manifestBytes = await readRegularFile(inside(resolved, MANAGED_MANIFEST_PATH, "managed manifest"), "Managed distribution manifest");
  const cacheKey = `${resolved}\u0000${sha256Hex(configBytes)}\u0000${sha256Hex(manifestBytes)}`;
  const cached = authorityCache.get(cacheKey);
  if (cached) return cached;

  const config = JSON.parse(configBytes.toString("utf8"));
  const manifest = JSON.parse(manifestBytes.toString("utf8"));
  const configSha256 = sha256Hex(configBytes);
  const manifestSha256 = sha256Hex(manifestBytes);

  if (config.schemaVersion !== "mme-g16-managed-distribution-v1") {
    throw new Error(`Managed distribution configuration has an unsupported schemaVersion: ${config.schemaVersion}`);
  }
  if (!hashPattern.test(config.catalogSha256 || "")) {
    throw new Error("Managed distribution configuration does not declare a SHA-256 for the release catalog");
  }
  if (manifestSha256 !== config.manifestSha256) {
    throw new Error(`Managed distribution manifest does not match the declaration: ${manifestSha256} != ${config.manifestSha256}`);
  }
  if (manifest.releaseId !== config.releaseId) {
    throw new Error(`Managed distribution manifest release ID ${manifest.releaseId} != declared ${config.releaseId}`);
  }
  assert.ok(Array.isArray(manifest.files) && manifest.files.length, "Managed distribution manifest has no files array");
  const declaredIds = config.logicalWorldIds;
  assert.ok(Array.isArray(declaredIds) && declaredIds.length, "Managed distribution configuration declares no logical World IDs");
  assert.equal(new Set(declaredIds).size, declaredIds.length, "Managed distribution configuration declares duplicate logical World IDs");
  assert.ok(Number.isSafeInteger(config.worlds) && config.worlds > 0, "Managed distribution configuration declares no World count");
  assert.equal(config.worlds, declaredIds.length,
    `Managed distribution declares ${config.worlds} Worlds but lists ${declaredIds.length} logical World IDs`);

  const row = manifest.files.find(file => file.path === RELEASE_CATALOG_PATH);
  if (!row) throw new Error(`Managed distribution manifest does not list ${RELEASE_CATALOG_PATH}`);
  if (row.source?.format !== "gzip") throw new Error(`${RELEASE_CATALOG_PATH} is not authenticated as a gzip original`);
  if (!hashPattern.test(row.sha256 || "") || !hashPattern.test(row.source?.sha256 || "")) {
    throw new Error(`${RELEASE_CATALOG_PATH} is missing an authenticated SHA-256`);
  }
  if (row.sha256 !== config.catalogSha256) {
    throw new Error(`Manifest catalog SHA-256 ${row.sha256} != declared catalog SHA-256 ${config.catalogSha256}`);
  }
  const gzipPath = inside(resolved, row.source.file, "authenticated gzip original");
  const packed = await readRegularFile(gzipPath, "Authenticated catalog gzip original");
  const gzipSha256 = sha256Hex(packed);
  if (gzipSha256 !== row.source.sha256) {
    throw new Error(`Authenticated catalog gzip original changed or is missing: ${gzipSha256} != ${row.source.sha256}`);
  }
  const raw = gunzipSync(packed);
  if (raw.length !== row.bytes) {
    throw new Error(`Authenticated catalog expanded size changed: ${raw.length} != ${row.bytes}`);
  }
  const catalogSha256 = sha256Hex(raw);
  if (catalogSha256 !== config.catalogSha256) {
    throw new Error(`Authenticated catalog expanded SHA-256 ${catalogSha256} != declared ${config.catalogSha256}`);
  }

  const document = JSON.parse(raw.toString("utf8"));
  const worlds = Array.isArray(document.worlds) ? document.worlds : [];
  const catalogIds = worlds.map(world => world?.profile?.logicalWorldId).filter(id => typeof id === "string");
  const distinctIds = [...new Set(catalogIds)].sort();
  if (distinctIds.length !== catalogIds.length) {
    throw new Error("Authenticated release catalog repeats a logical World ID");
  }
  if (catalogIds.length !== config.worlds) {
    throw new Error(`Authenticated release catalog has ${catalogIds.length} Worlds; the declaration says ${config.worlds}`);
  }
  const declaredSorted = [...declaredIds].sort();
  const missingFromCatalog = declaredSorted.filter(id => !distinctIds.includes(id));
  const undeclared = distinctIds.filter(id => !declaredSorted.includes(id));
  if (missingFromCatalog.length || undeclared.length) {
    throw new Error(`Authenticated release catalog World IDs differ from the declaration: missing ${formatIds(missingFromCatalog)}; undeclared ${formatIds(undeclared)}`);
  }
  if (config.historyRecords !== undefined && (document.dependencyHistory || []).length !== config.historyRecords) {
    throw new Error(`Authenticated release catalog dependency history is ${(document.dependencyHistory || []).length}; the declaration says ${config.historyRecords}`);
  }
  const packageVersions = document.packageVersions || {};
  const packageIds = Object.keys(packageVersions).sort();
  if (!packageIds.length) throw new Error("Authenticated release catalog declares no package versions");

  const facts = Object.freeze({
    root: resolved,
    configSha256,
    manifestSha256,
    releaseId: config.releaseId,
    catalogSha256,
    catalogBytes: raw.length,
    catalogSourceFile: row.source.file,
    gzipSha256,
    gzipBytes: packed.length,
    declaredWorlds: config.worlds,
    logicalWorldIds: Object.freeze(declaredSorted),
    packageVersions: Object.freeze({ ...packageVersions }),
    packageIds: Object.freeze(packageIds),
    dependencyHistoryRecords: (document.dependencyHistory || []).length,
    categories: Object.freeze(categoryRollup(declaredSorted)),
    runtimeBuildId: config.runtimeBuildId
  });
  authorityCache.set(cacheKey, facts);
  return facts;
}

/**
 * Compare arbitrary catalog bytes with the authenticated authority. The strong
 * check is byte equality with the authenticated original (that subsumes World
 * IDs, categories and package versions). When the bytes differ, the product
 * catalog is parsed so the failure names the actual missing/extra Worlds and
 * package drift instead of only a hash.
 */
export function verifyCatalogAgainstAuthority({ bytes, authority, label = "catalog", sha256 = null }) {
  const digest = sha256 || sha256Hex(bytes);
  if (digest === authority.catalogSha256 && bytes.length === authority.catalogBytes) {
    return {
      ok: true,
      label,
      sha256: digest,
      bytes: bytes.length,
      worlds: authority.declaredWorlds,
      missing: [],
      undeclared: [],
      duplicates: [],
      packageIssues: [],
      categoryIssues: []
    };
  }
  let document = null;
  let parseError = null;
  try {
    document = JSON.parse(bytes.toString("utf8"));
  } catch (error) {
    parseError = String(error?.message || error);
  }
  if (!document) {
    return {
      ok: false,
      label,
      sha256: digest,
      bytes: bytes.length,
      worlds: null,
      missing: [...authority.logicalWorldIds],
      undeclared: [],
      duplicates: [],
      packageIssues: [],
      categoryIssues: [],
      parseError,
      detail: `${label} is not the authenticated catalog (sha256 ${digest} != ${authority.catalogSha256}) and cannot be parsed: ${parseError}`
    };
  }
  const worlds = Array.isArray(document.worlds) ? document.worlds : [];
  const ids = worlds.map(world => world?.profile?.logicalWorldId).filter(id => typeof id === "string");
  const counts = new Map();
  for (const id of ids) counts.set(id, (counts.get(id) || 0) + 1);
  const duplicates = [...counts].filter(([, count]) => count > 1).map(([id, count]) => ({ id, count }));
  const present = new Set(counts.keys());
  const missing = authority.logicalWorldIds.filter(id => !present.has(id));
  const undeclared = [...present].filter(id => !authority.logicalWorldIds.includes(id)).sort();
  const measuredCategories = categoryRollup([...present]);
  const categoryIssues = [];
  for (const [category, expected] of Object.entries(authority.categories)) {
    const actual = measuredCategories[category] || 0;
    if (actual !== expected) categoryIssues.push({ category, expected, actual });
  }
  for (const category of Object.keys(measuredCategories)) {
    if (!(category in authority.categories)) categoryIssues.push({ category, expected: 0, actual: measuredCategories[category] });
  }
  const productVersions = document.packageVersions || {};
  const packageIssues = [];
  for (const id of authority.packageIds) {
    if (!(id in productVersions)) packageIssues.push({ id, expected: authority.packageVersions[id], actual: null });
    else if (String(productVersions[id]) !== String(authority.packageVersions[id])) {
      packageIssues.push({ id, expected: authority.packageVersions[id], actual: productVersions[id] });
    }
  }
  for (const id of Object.keys(productVersions)) {
    if (!authority.packageIds.includes(id)) packageIssues.push({ id, expected: null, actual: productVersions[id] });
  }
  // The structural checks exist to explain a mismatch; they can never replace
  // byte equality. Without the digest condition below, a catalog whose World
  // bodies were rewritten would pass as long as the ID set, the category split
  // and the package versions still agreed (the same bug class as Issue #7).
  const digestMatches = digest === authority.catalogSha256 && bytes.length === authority.catalogBytes;
  const ok = digestMatches
    && missing.length === 0 && undeclared.length === 0 && duplicates.length === 0
    && packageIssues.length === 0 && categoryIssues.length === 0 && ids.length === authority.declaredWorlds;
  const parts = [];
  if (!digestMatches) parts.push(`content SHA-256 ${digest} != declared ${authority.catalogSha256}`);
  if (missing.length) parts.push(`${missing.length} declared World(s) missing (${formatIds(missing)})`);
  if (undeclared.length) parts.push(`${undeclared.length} undeclared World(s) (${formatIds(undeclared)})`);
  if (duplicates.length) parts.push(`${duplicates.length} duplicate World ID(s) (${duplicates.map(row => `${row.id}x${row.count}`).join(", ")})`);
  if (packageIssues.length) parts.push(`${packageIssues.length} package version drift (${packageIssues.slice(0, 6).map(row => `${row.id}: ${row.actual ?? "<absent>"} != ${row.expected ?? "<undeclared>"}`).join(", ")})`);
  if (categoryIssues.length) parts.push(`${categoryIssues.length} category count drift (${categoryIssues.slice(0, 6).map(row => `${row.category}: ${row.actual} != ${row.expected}`).join(", ")})`);
  if (ids.length !== authority.declaredWorlds) parts.push(`catalog has ${ids.length} Worlds, the declaration says ${authority.declaredWorlds}`);
  return {
    ok,
    label,
    sha256: digest,
    bytes: bytes.length,
    worlds: worlds.length,
    missing,
    undeclared,
    duplicates,
    packageIssues,
    categoryIssues,
    detail: ok
      ? null
      : `${label} is not the authenticated catalog (sha256 ${digest} != ${authority.catalogSha256}): ${parts.join("; ")}`
  };
}

/**
 * Read the shipped product catalog and verify it against the authenticated
 * authority. `catalogBytes` lets an authenticated caller (the managed runtime
 * preparation) supply the exact bytes it already authenticated.
 *
 * `require: true` is fail-closed for product roots: a missing declaration is an
 * error, never a silent bypass. Isolated fixture and managed-runtime roots use
 * `require: false` and receive `status: "absent"`, which the release build
 * treats as an error at its own boundary.
 */
export async function assertProductCatalogAuthority({ root, catalogBytes = null, require = false } = {}) {
  const resolved = path.resolve(root);
  if (!catalogAuthorityPresent(resolved)) {
    if (require) {
      const shape = declarationShape(resolved);
      throw new Error(shape.filesPresent
        ? `Managed distribution authority declaration is incomplete (schemaVersion/logicalWorldIds/worlds/catalogSha256): ${MANAGED_CONFIG_PATH}`
        : `Managed distribution authority is required but ${MANAGED_CONFIG_PATH} / ${MANAGED_MANIFEST_PATH} are missing under ${resolved}`);
    }
    return { status: "absent", root: resolved };
  }
  const authority = await loadCatalogAuthority({ root: resolved });
  const supplied = catalogBytes !== null && catalogBytes !== undefined;
  // Never copy the 322 MB buffer just to hash it.
  const bytes = supplied
    ? (Buffer.isBuffer(catalogBytes) ? catalogBytes : Buffer.from(catalogBytes))
    : await readRegularFile(inside(resolved, PRODUCT_CATALOG_PATH, "product catalog"), "Product catalog", "run npm run mme:catalog:stage");
  const report = verifyCatalogAgainstAuthority({ bytes, authority, label: supplied ? "authenticated catalog bytes" : PRODUCT_CATALOG_PATH });
  if (!report.ok) {
    throw new Error(`Refusing to seal an incomplete or unauthenticated MME catalog: ${report.detail}`);
  }
  return {
    status: supplied ? "authenticated-bytes" : "verified",
    root: resolved,
    sha256: report.sha256,
    bytes: report.bytes,
    worlds: report.worlds,
    categories: Object.keys(authority.categories).length,
    packages: authority.packageIds.length,
    declaredSha256: authority.catalogSha256,
    declaredRuntimeBuildId: authority.runtimeBuildId || null,
    releaseId: authority.releaseId
  };
}

async function replaceAtomically(target, bytes) {
  const temporary = `${target}.${process.pid}.tmp`;
  await fs.writeFile(temporary, bytes);
  try {
    for (let attempt = 1; ; attempt += 1) {
      try {
        await fs.rename(temporary, target);
        return;
      } catch (error) {
        // Windows virus scanners and file-sync clients briefly hold a handle on
        // a large freshly written file. Retry the same atomic rename; never
        // fall back to a partial copy.
        if (attempt >= 5 || !["EPERM", "EACCES", "EBUSY"].includes(error.code)) throw error;
        await new Promise(resolve => setTimeout(resolve, 250 * attempt));
      }
    }
  } finally {
    await fs.rm(temporary, { force: true });
  }
}

async function currentProductCatalogSha(root) {
  const absolute = inside(root, PRODUCT_CATALOG_PATH, "product catalog");
  try {
    const info = await fs.lstat(absolute);
    if (!info.isFile() || info.isSymbolicLink()) throw new Error(`${PRODUCT_CATALOG_PATH} must be a regular file, not a link`);
    return { present: true, sha256: sha256Hex(await fs.readFile(absolute)), bytes: info.size };
  } catch (error) {
    if (error.code === "ENOENT") return { present: false };
    throw error;
  }
}

/**
 * Materialise the SHIPPED catalog artifact: the authenticated gzip original,
 * copied byte for byte to PRODUCT_CATALOG_GZIP_PATH. Copying (never
 * re-compressing) is what keeps the runtime asset identical to the authenticated
 * original, and keeping it compressed is what keeps the single JNI response
 * below the Android heap limit.
 */
async function stageProductCatalogGzip({ resolved, packed, authority }) {
  const expected = authority.gzipSha256;
  const bytes = authority.gzipBytes ?? packed.length;
  if (packed.length !== bytes) {
    throw new Error(`Authenticated catalog gzip original is ${packed.length} bytes but the manifest declares ${bytes}`);
  }
  const target = inside(resolved, PRODUCT_CATALOG_GZIP_PATH, "product catalog gzip asset");
  let current = null;
  try {
    const info = await fs.lstat(target);
    if (!info.isFile() || info.isSymbolicLink()) {
      throw new Error(`${PRODUCT_CATALOG_GZIP_PATH} must be a regular file, not a link`);
    }
    current = { bytes: info.size, sha256: sha256Hex(await fs.readFile(target)) };
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  if (current && current.bytes === bytes && current.sha256 === expected) {
    return { path: PRODUCT_CATALOG_GZIP_PATH, action: "reused", sha256: expected, bytes };
  }
  await replaceAtomically(target, packed);
  const written = await fs.lstat(target);
  if (!written.isFile() || written.size !== bytes || sha256Hex(await fs.readFile(target)) !== expected) {
    throw new Error(`Staged ${PRODUCT_CATALOG_GZIP_PATH} does not match the authenticated gzip original after writing`);
  }
  return { path: PRODUCT_CATALOG_GZIP_PATH, action: "staged", sha256: expected, bytes };
}

/**
 * Materialise the product catalog from the authenticated original. Idempotent:
 * an already-correct catalog is reused without rewriting 322 MB. This is the
 * only writer of the expanded catalog; it never regenerates Worlds.
 *
 * It also stages the compressed runtime artifact (PRODUCT_CATALOG_GZIP_PATH),
 * which is what the frontend actually fetches.
 */
export async function stageProductCatalog({ root, log = () => {} } = {}) {
  const resolved = path.resolve(root);
  const authority = await loadCatalogAuthority({ root: resolved });
  const packed = await readRegularFile(inside(resolved, authority.catalogSourceFile, "authenticated gzip original"), "Authenticated catalog gzip original");
  if (sha256Hex(packed) !== authority.gzipSha256) {
    throw new Error("Authenticated catalog gzip original changed while staging");
  }
  const gzip = await stageProductCatalogGzip({ resolved, packed, authority });
  const summary = {
    worlds: authority.declaredWorlds,
    categories: Object.keys(authority.categories).length,
    packages: authority.packageIds.length,
    gzip
  };
  const current = await currentProductCatalogSha(resolved);
  if (current.present && current.sha256 === authority.catalogSha256 && current.bytes === authority.catalogBytes) {
    log(`distribution catalog: authenticated original already staged (${authority.declaredWorlds} Worlds, ${authority.catalogSha256.slice(0, 8)}…)`);
    return {
      action: "reused",
      sha256: authority.catalogSha256,
      bytes: authority.catalogBytes,
      ...summary
    };
  }
  const raw = gunzipSync(packed);
  if (raw.length !== authority.catalogBytes || sha256Hex(raw) !== authority.catalogSha256) {
    throw new Error("Authenticated catalog changed while staging");
  }
  const target = inside(resolved, PRODUCT_CATALOG_PATH, "product catalog");
  await replaceAtomically(target, raw);
  const written = await currentProductCatalogSha(resolved);
  if (!written.present || written.sha256 !== authority.catalogSha256 || written.bytes !== authority.catalogBytes) {
    throw new Error(`Staged ${PRODUCT_CATALOG_PATH} does not match the authenticated original after writing`);
  }
  log(`distribution catalog: staged ${authority.declaredWorlds} Worlds from the authenticated original `
    + `(${current.present ? `${current.sha256.slice(0, 8)}… -> ` : ""}${authority.catalogSha256.slice(0, 8)}…)`);
  return {
    action: "staged",
    previousSha256: current.present ? current.sha256 : null,
    sha256: authority.catalogSha256,
    bytes: authority.catalogBytes,
    ...summary
  };
}
