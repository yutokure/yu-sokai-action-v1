// Browser/server bundled runtime.
//
// Two independent integrity contracts meet here (P1-01):
//
//   * the expanded resource cache (work/browser-bundled-runtime/<index hash>/)
//     serves bundled-mods/** and is verified per read against the expanded
//     catalog, and
//   * the directly servable dist/.../*.yuactionmod archives are what server.mjs
//     serves on the packages path (and what the update/restore path reads).
//
// A complete cache used to be treated as proof that dist/ was complete, so a
// missing archive produced a 404 for a resource the cache could still serve.
// Both contracts are now checked independently: a valid cache is never rebuilt,
// but a missing/invalid archive is repaired on its own. Managed MME archives are
// restored one at a time from their authenticated gzip originals; archives the
// managed distribution does not own (the official builder outputs, host
// packages, fixtures) fall back to the existing official build callback. If a
// managed archive cannot be authenticated or restored, startup fails closed
// instead of serving unverified content or silently using another generation.
import { createHash } from "node:crypto";
import { lstat, mkdir, mkdtemp, readFile, realpath, rename, rm, stat } from "node:fs/promises";
import path from "node:path";
import { BUNDLED_CATALOG_FILE, normalizeBundledIndex } from "../src/mods3/bundled-source.js";
import { materializeBundledResourceTree } from "./lib/bundled-resources.mjs";
import { readManagedFile } from "./managed-file.mjs";
import {
  RESTORE_DIST_DIRECTORY,
  authenticateManagedPackageSet,
  restoreManagedPackageArchive
} from "./mme-g16/restore-bundled-packages.mjs";

const ROOT = "bundled-mods/";
const INDEX = "index.json";
const DIST_PREFIX = "dist/";
const MANAGED_RESTORE_PREFIX = RESTORE_DIST_DIRECTORY + "/";
const hash = bytes => createHash("sha256").update(bytes).digest("hex");
const sha256Pattern = /^[a-f0-9]{64}$/;

// Resolve a catalog-recorded artifact strictly inside the source root. The
// canonical index only records dist/... paths; anything else is refused rather
// than resolved against the process cwd or an absolute path.
function artifactPath(sourceRoot, entry) {
  const relative = entry.file;
  if (typeof relative !== "string" || !relative.startsWith(DIST_PREFIX) || relative.includes("\\")
    || relative.includes(":") || relative.includes("\0")
    || relative.split("/").some(part => !part || part === "." || part === "..")) {
    throw new Error("同梱MODアーカイブのパスが不正です: " + entry.key + " (" + String(relative) + ")");
  }
  const root = path.resolve(sourceRoot);
  const resolved = path.resolve(root, ...relative.split("/"));
  const tail = path.relative(root, resolved);
  if (!tail || tail.startsWith("..") || path.isAbsolute(tail)) {
    throw new Error("同梱MODアーカイブのパスがルート外を指しています: " + relative);
  }
  return resolved;
}

function isManagedRestoreCandidate(entry) {
  return entry.file.startsWith(MANAGED_RESTORE_PREFIX);
}

// A directly servable archive is valid when its size is the catalog-recorded
// size. Managed archives additionally get a startup sha256 check: the managed
// set is small, and the authenticated original is what lets a same-size
// tampering be repaired instead of being served on the packages path.
async function inspectArtifact(target, entry) {
  if (!Number.isSafeInteger(entry.bytes) || entry.bytes <= 0 || !sha256Pattern.test(String(entry.integrity))) {
    throw new Error("同梱MODインデックスのアーカイブ識別子が不正です: " + entry.key);
  }
  let info;
  try {
    info = await stat(target);
  } catch (error) {
    if (error.code === "ENOENT") return { valid: false, reason: "missing" };
    throw error;
  }
  if (!info.isFile()) return { valid: false, reason: "not-a-regular-file" };
  if (info.size !== entry.bytes) return { valid: false, reason: "size-mismatch" };
  if (isManagedRestoreCandidate(entry)) {
    const body = await readFile(target);
    if (hash(body) !== entry.integrity) return { valid: false, reason: "sha256-mismatch" };
  }
  return { valid: true };
}

async function verifyArtifactContent(target, entry) {
  const body = await readFile(target);
  if (body.length !== entry.bytes) {
    throw new Error("アーカイブのサイズがカタログと一致しません: " + entry.file);
  }
  if (hash(body) !== entry.integrity) {
    throw new Error("アーカイブのSHA-256がカタログと一致しません: " + entry.file);
  }
  return body;
}

export async function prepareBrowserBundledRuntime({
  sourceRoot, indexBytes, buildMissingArtifacts, fixture = false, log = () => {}
}) {
  const text = indexBytes.toString("utf8");
  const index = JSON.parse(text);
  const entries = normalizeBundledIndex(index);
  const source = await realpath(sourceRoot);
  const byRoot = new Map(index.packs.map(pack => [pack.resourceRoot, pack]));
  if (!index.packs.every(pack => /^[a-f0-9]{64}$/.test(pack.resourceCatalogSha256 ?? ""))) {
    throw new Error("同梱MODカタログに展開済みファイルの識別子がありません");
  }

  // Every catalog entry records the directly servable archive. Its identity is
  // verified here, independently from the expanded-resource cache below.
  if (!entries.every(entry => entry.file)) {
    throw new Error("同梱MODインデックスに配布アーカイブのパスがない項目があります");
  }
  const artifactEntries = entries;
  const targets = new Map(artifactEntries.map(entry => [entry.key, artifactPath(source, entry)]));
  const entryByFile = new Map(artifactEntries.map(entry => [entry.file, entry]));

  // Authentication of the managed originals is lazy: the normal case (all
  // archives already valid) must not need Git at all, and a request-time repair
  // can reuse one authenticated contract.
  let managedContractPromise = null;
  function managedContract() {
    if (!managedContractPromise) {
      managedContractPromise = authenticateManagedPackageSet({ root: source, fixture });
      managedContractPromise.catch(() => { managedContractPromise = null; });
    }
    return managedContractPromise;
  }
  async function restoreManaged(entry) {
    const contract = await managedContract();
    return restoreManagedPackageArchive({
      root: source,
      contract,
      relative: entry.file,
      expectedSha256: entry.integrity,
      expectedBytes: entry.bytes,
      packageId: entry.id,
      packageVersion: entry.version,
      fixture
    });
  }

  const invalid = [];
  for (const entry of artifactEntries) {
    const status = await inspectArtifact(targets.get(entry.key), entry);
    if (!status.valid) invalid.push({ entry, target: targets.get(entry.key), reason: status.reason });
  }
  if (invalid.length) {
    // Managed archives: restore exactly the missing/invalid files from the
    // authenticated originals. Anything the managed distribution does not own
    // (official builder output, host package, fixture) goes to the existing
    // official build path below; it is never regenerated by this module.
    const pendingBuild = [];
    for (const row of invalid) {
      if (!isManagedRestoreCandidate(row.entry)) { pendingBuild.push(row); continue; }
      let outcome;
      try {
        outcome = await restoreManaged(row.entry);
      } catch (error) {
        throw new Error("同梱MODアーカイブを認証済み原本から復元できません ("
          + row.entry.key + ": " + row.entry.file + "): " + String(error?.message || error), { cause: error });
      }
      if (outcome.restored || outcome.alreadyValid) {
        log("bundled archive restored from authenticated original: " + row.entry.key);
        continue;
      }
      // The path is inside the managed restore directory but is not one of the
      // restorable managed packages (for example a managed host package). Only
      // the official builder owns that file.
      pendingBuild.push(row);
    }
    if (pendingBuild.length) {
      await buildMissingArtifacts();
      for (const row of pendingBuild) {
        try {
          await verifyArtifactContent(row.target, row.entry);
        } catch (error) {
          throw new Error("同梱MODアーカイブを配信可能な状態にできません ("
            + row.entry.key + ": " + row.entry.file + "): " + String(error?.message || error), { cause: error });
        }
      }
    }
    // Re-verify every repaired archive against the catalog identity; a restore
    // or build callback result is never trusted on its own.
    for (const row of invalid) {
      if (pendingBuild.includes(row)) continue;
      try {
        await verifyArtifactContent(row.target, row.entry);
      } catch (error) {
        throw new Error("復元した同梱MODアーカイブがカタログと一致しません ("
          + row.entry.key + ": " + row.entry.file + "): " + String(error?.message || error), { cause: error });
      }
    }
  }

  // Expanded resource cache: only rebuild it when it is missing or belongs to
  // another generation. A valid cache is never regenerated just because an
  // archive had to be repaired above.
  const cache = path.join(source, "work", "browser-bundled-runtime");
  await mkdir(cache, { recursive: true });
  if (!(await lstat(cache)).isDirectory()) throw new Error("同梱MODキャッシュは通常のディレクトリが必要です");
  const tree = path.join(cache, hash(indexBytes));
  const verifyIndex = async () => (await readManagedFile(tree, INDEX)).equals(indexBytes);
  let active;
  try { active = await verifyIndex(); }
  catch (error) { if (error.code !== "ENOENT") throw error; }
  if (active === false) throw new Error("展開済み同梱MODインデックスが一致しません");
  if (!active) {
    const stage = await mkdtemp(path.join(cache, ".stage-"));
    try {
      await materializeBundledResourceTree({ root: source, index, canonicalIndexText: text, treeDir: stage });
      try { await rename(stage, tree); }
      catch (error) {
        if (!["EEXIST", "ENOTEMPTY"].includes(error.code) || !await verifyIndex()) throw error;
      }
    } finally {
      await rm(stage, { recursive: true, force: true });
    }
  }
  const catalogs = new Map();
  async function loadCatalog(root, pack) {
    const catalogFile = root.slice(ROOT.length) + "/" + BUNDLED_CATALOG_FILE;
    const bytes = await readManagedFile(tree, catalogFile);
    if (hash(bytes) !== pack.resourceCatalogSha256) throw new Error("展開済み同梱MODカタログが一致しません");
    const catalog = JSON.parse(bytes);
    if (catalog.key !== pack.key || catalog.integrity !== pack.integrity) throw new Error("展開済み同梱MOD識別子が一致しません");
    return { bytes, files: new Map(catalog.files.map(file => [file.path, file.sha256])) };
  }
  const readBundle = async function readBundle(relative) {
    if (relative === ROOT + INDEX) return indexBytes;
    const [, id, version, ...fileParts] = relative.split("/");
    const packRoot = ROOT + id + "/" + version;
    const pack = byRoot.get(packRoot);
    if (!pack || !fileParts.length) return null;
    if (!catalogs.has(packRoot)) catalogs.set(packRoot, loadCatalog(packRoot, pack));
    const { bytes, files } = await catalogs.get(packRoot);
    const file = fileParts.join("/");
    if (file === BUNDLED_CATALOG_FILE) return bytes;
    const expected = files.get(file);
    if (!expected) return null;
    const body = await readManagedFile(tree, relative.slice(ROOT.length));
    if (hash(body) !== expected) throw new Error("展開済み同梱MODファイルが一致しません");
    return body;
  };

  // Request-time repair for the directly servable packages path. server.mjs
  // keeps its hash check and calls this only after a read or hash failure; a
  // managed archive is restored from its authenticated original and re-read by
  // the caller, anything else stays a 404.
  readBundle.restoreArtifact = async relative => {
    const entry = entryByFile.get(relative);
    if (!entry || !isManagedRestoreCandidate(entry)) return false;
    try {
      const outcome = await restoreManaged(entry);
      if (!outcome.restored && !outcome.alreadyValid) return false;
      await verifyArtifactContent(targets.get(entry.key), entry);
      return true;
    } catch {
      return false;
    }
  };
  return readBundle;
}
