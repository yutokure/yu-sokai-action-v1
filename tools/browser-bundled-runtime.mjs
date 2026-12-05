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
//
// P2-01: every directly servable archive is content-addressed by the pinned
// index, so all 82 records (28 managed, 40 non-managed active, 14 restore-only)
// are verified by size AND SHA-256 at startup, not only the managed ones. The
// set totals ~750MB with one file at ~30MB, so the digest is streamed in fixed
// chunks one archive at a time and never buffered whole. Restore stays typed:
// a managed archive is restored from its authenticated original, a non-managed
// archive goes through the official builder once, and because that builder can
// rewrite any output it owns every archive is re-verified afterwards. A
// non-managed archive that cannot be repaired is an explicit fail-closed
// startup error, never a serving path for unverified bytes.
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { lstat, mkdir, mkdtemp, realpath, rename, rm, stat } from "node:fs/promises";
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

// A directly servable archive is valid only when its content is the artifact the
// pinned catalog recorded: the size must match AND the SHA-256 of the streamed
// bytes must be the catalog `integrity`. Size or mtime alone is never treated as
// content identity, including for the archives the managed distribution does not
// own (P2-01): a same-size corruption is otherwise indistinguishable from the
// pinned artifact.
const STREAM_CHUNK_BYTES = 1024 * 1024;

// One sha256 pass over one file, in fixed-size chunks. Callers run this
// sequentially, so the peak allocation is one chunk, never one archive (let
// alone the ~750MB set).
async function hashArchiveStreaming(target) {
  const digest = createHash("sha256");
  let bytes = 0;
  const stream = createReadStream(target, { highWaterMark: STREAM_CHUNK_BYTES });
  try {
    for await (const chunk of stream) {
      bytes += chunk.length;
      digest.update(chunk);
    }
  } finally {
    stream.destroy();
  }
  return { bytes, sha256: digest.digest("hex") };
}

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
  let digest;
  try {
    digest = await hashArchiveStreaming(target);
  } catch (error) {
    if (error.code === "ENOENT") return { valid: false, reason: "missing" };
    throw error;
  }
  // The streamed byte count is part of the same pass: a file that changes size
  // while it is read is not the pinned artifact either.
  if (digest.bytes !== entry.bytes) return { valid: false, reason: "size-mismatch" };
  if (digest.sha256 !== entry.integrity) return { valid: false, reason: "sha256-mismatch" };
  return { valid: true };
}

// Throwing form used after a restore or a builder run. It re-reads the file with
// the same streaming check, so a callback result is never trusted on its own.
async function verifyArtifactContent(target, entry) {
  const status = await inspectArtifact(target, entry);
  if (status.valid) return;
  if (status.reason === "size-mismatch") {
    throw new Error("アーカイブのサイズがカタログと一致しません: " + entry.file);
  }
  if (status.reason === "sha256-mismatch") {
    throw new Error("アーカイブのSHA-256がカタログと一致しません: " + entry.file);
  }
  if (status.reason === "missing") {
    const error = new Error("同梱MODアーカイブが見つかりません (ENOENT): " + entry.file);
    error.code = "ENOENT";
    throw error;
  }
  throw new Error("同梱MODアーカイブが通常のファイルではありません: " + entry.file);
}

// Read-only pass over the directly servable archive contract (P2-01). Every
// catalog record is resolved strictly inside the source root and checked by
// catalog size AND streamed SHA-256, one archive at a time. Nothing is written:
// prepareBrowserBundledRuntime() uses this before deciding on any repair, and
// the startup-cost audit measures this exact loop against a real checkout.
export async function inspectBundledArchiveArtifacts({ sourceRoot, indexBytes }) {
  const text = indexBytes.toString("utf8");
  const index = JSON.parse(text);
  const entries = normalizeBundledIndex(index);
  const source = await realpath(sourceRoot);
  if (!index.packs.every(pack => /^[a-f0-9]{64}$/.test(pack.resourceCatalogSha256 ?? ""))) {
    throw new Error("同梱MODカタログに展開済みファイルの識別子がありません");
  }
  // Every catalog entry records the directly servable archive. Its identity is
  // verified here, independently from the expanded-resource cache below.
  if (!entries.every(entry => entry.file)) {
    throw new Error("同梱MODインデックスに配布アーカイブのパスがない項目があります");
  }
  const targets = new Map(entries.map(entry => [entry.key, artifactPath(source, entry)]));
  const invalid = [];
  for (const entry of entries) {
    const target = targets.get(entry.key);
    const status = await inspectArtifact(target, entry);
    if (!status.valid) invalid.push({ entry, target, reason: status.reason });
  }
  return { source, text, index, entries, targets, invalid };
}

export async function prepareBrowserBundledRuntime({
  sourceRoot, indexBytes, buildMissingArtifacts, fixture = false, log = () => {}
}) {
  // P2-01: this verifies every archive, managed or not. A same-size corruption
  // of a non-managed archive used to pass here unnoticed; it is the exact state
  // that then produced a 404 on the directly servable distribution path.
  const { source, text, index, entries: artifactEntries, targets, invalid } =
    await inspectBundledArchiveArtifacts({ sourceRoot, indexBytes });
  const byRoot = new Map(index.packs.map(pack => [pack.resourceRoot, pack]));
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
        // The restored file itself is re-read from disk and re-hashed before the
        // restore result is accepted.
        try {
          await verifyArtifactContent(row.target, row.entry);
        } catch (error) {
          throw new Error("復元した同梱MODアーカイブがカタログと一致しません ("
            + row.entry.key + ": " + row.entry.file + "): " + String(error?.message || error), { cause: error });
        }
        log("bundled archive restored from authenticated original: " + row.entry.key);
        continue;
      }
      // The path is inside the managed restore directory but is not one of the
      // restorable managed packages (for example a managed host package). Only
      // the official builder owns that file.
      pendingBuild.push(row);
    }
    if (pendingBuild.length) {
      // P2-01: a non-managed archive has no authenticated single-file original,
      // so the only repair path is the existing official builder. Run it once,
      // then re-verify all 82 archives: the builder owns other outputs as well
      // and its result is never trusted without re-reading the files.
      if (typeof buildMissingArtifacts !== "function") {
        const row = pendingBuild[0];
        throw new Error("同梱MODアーカイブを配信可能な状態にできません ("
          + row.entry.key + ": " + row.entry.file + "): 公式ビルダーのコールバックがありません");
      }
      await buildMissingArtifacts();
      for (const entry of artifactEntries) {
        try {
          await verifyArtifactContent(targets.get(entry.key), entry);
        } catch (error) {
          throw new Error("同梱MODアーカイブを配信可能な状態にできません ("
            + entry.key + ": " + entry.file + "): " + String(error?.message || error), { cause: error });
        }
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
