import { createHash } from "node:crypto";
import { lstat, mkdir, mkdtemp, rename, rm, stat } from "node:fs/promises";
import path from "node:path";
import { BUNDLED_CATALOG_FILE, normalizeBundledIndex } from "../src/mods3/bundled-source.js";
import { materializeBundledResourceTree } from "./lib/bundled-resources.mjs";
import { readManagedFile } from "./managed-file.mjs";

const ROOT = "bundled-mods/";
const INDEX = "index.json";
const hash = bytes => createHash("sha256").update(bytes).digest("hex");

export async function prepareBrowserBundledRuntime({ sourceRoot, indexBytes, buildMissingArtifacts }) {
  const text = indexBytes.toString("utf8");
  const index = JSON.parse(text);
  const entries = normalizeBundledIndex(index);
  const byRoot = new Map(index.packs.map(pack => [pack.resourceRoot, pack]));
  if (!index.packs.every(pack => /^[a-f0-9]{64}$/.test(pack.resourceCatalogSha256 ?? ""))) {
    throw new Error("同梱MODカタログに展開済みファイルの識別子がありません");
  }

  const cache = path.join(sourceRoot, "work", "browser-bundled-runtime");
  await mkdir(cache, { recursive: true });
  if (!(await lstat(cache)).isDirectory()) throw new Error("同梱MODキャッシュは通常のディレクトリが必要です");
  const tree = path.join(cache, hash(indexBytes));
  const verifyIndex = async () => (await readManagedFile(tree, INDEX)).equals(indexBytes);
  let active;
  try { active = await verifyIndex(); }
  catch (error) { if (error.code !== "ENOENT") throw error; }
  if (active === false) throw new Error("展開済み同梱MODインデックスが一致しません");
  if (!active) {
    const artifacts = await Promise.all(entries.map(async entry => {
      try { return (await stat(path.resolve(sourceRoot, entry.file))).size === entry.bytes; }
      catch (error) { if (error.code === "ENOENT") return false; throw error; }
    }));
    if (!artifacts.every(Boolean)) await buildMissingArtifacts();
    const stage = await mkdtemp(path.join(cache, ".stage-"));
    try {
      await materializeBundledResourceTree({ root: sourceRoot, index, canonicalIndexText: text, treeDir: stage });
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
  return async function readBundle(relative) {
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
}
