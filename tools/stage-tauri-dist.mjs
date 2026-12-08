// Stages the runtime-only files of the PWA into tauri-dist/ for Tauri
// embedding. The repository root contains large non-runtime directories
// (work/, reports/, art/, .git/, ...) that must not be embedded into the
// desktop/mobile binaries, so only the files the game actually loads at
// runtime are copied here.
//
// Gate R-B: the bundled MOD payload is NOT part of this stage. Packs are
// expanded into the Tauri resource tree (tauri-resources/bundled-mods, see
// tools/build-bundled-resources.mjs) and owned by bundle.resources, so
// frontendDist keeps only the web runtime plus the small bootstrap catalog
// (assets/bundled-mods-index.json). The checks at the end fail loudly if a pack
// payload or a drifted bootstrap catalog ever lands here again.
//
// Usage:
//   node tools/stage-tauri-dist.mjs [--windows]
//
// Gate BR-X Phase C adds the Windows single-EXE stage (tauri-dist-windows):
// a copy of the normal stage plus exactly one canonical expanded tree. That
// is the only frontend tree allowed to carry a pack payload.
//
// Called by tools/prepare-tauri-build.mjs, which src-tauri/tauri.conf.json runs
// as beforeDevCommand and beforeBuildCommand (Gate R-B.7/R-B.8).
import { cp, mkdir, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { assertRuntimeReleaseTree, NON_RUNTIME_PRODUCT_FILES } from "./runtime-release.mjs";
import { readManagedFile } from "./mme-g16/prepare-distribution.mjs";

const MODULE_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

// F-1 (v1.1.2): the expanded 322 MB MME catalog is a build/audit product. The
// frontend ships the authenticated gzip original instead, so the expanded file
// must never be copied into an embedded frontend tree.
const NON_RUNTIME_PRODUCT_SET = new Set(NON_RUNTIME_PRODUCT_FILES);

async function assertNoExpandedCatalog(directory, root) {
  for (const relative of NON_RUNTIME_PRODUCT_SET) {
    const present = await stat(join(directory, relative)).then(() => true, () => false);
    if (present) {
      throw new Error(`Expanded MME catalog must not be staged into a frontend tree (${root}): ${relative}`);
    }
  }
}

// Files/directories (relative to the repository root) that the game needs at
// runtime. Keep in sync with the asset loading paths in src/ and sw.js.
const ENTRIES = [
  "index.html",
  "styles.css",
  "manifest.webmanifest",
  "runtime-release.json",
  "sw.js",
  "src",
  "assets",
  "legacy-dungeontypes",
  "schemas"
];

function formatBytes(bytes) {
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

async function totalSize(directory) {
  let total = 0;
  let files = 0;
  const walk = async path => {
    const entries = await readdir(path, { withFileTypes: true });
    for (const entry of entries) {
      const full = join(path, entry.name);
      if (entry.isDirectory()) {
        await walk(full);
      } else {
        total += (await stat(full)).size;
        files += 1;
      }
    }
  };
  await walk(directory);
  return { total, files };
}

// Every staged file as a forward-slash path relative to the staging root.
export async function walkRelative(directory, prefix = "") {
  const out = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) out.push(...await walkRelative(join(directory, entry.name), relative));
    else out.push(relative);
  }
  return out;
}

export const WINDOWS_FRONTEND_DIST_DIR = "tauri-dist-windows";

function assertInsideRoot(root, directory) {
  const resolvedRoot = resolve(root);
  const resolved = resolve(directory);
  if (resolved !== resolvedRoot && !resolved.startsWith(resolvedRoot + "\\") && !resolved.startsWith(resolvedRoot + "/")) {
    throw new Error(`Refusing to touch a path outside the repository: ${resolved}`);
  }
  if (resolved === resolvedRoot) throw new Error(`Refusing to touch the repository root: ${resolved}`);
  return resolved;
}

export async function stageTauriDist({ root = MODULE_ROOT, runtimeRoot = root, log = console.log } = {}) {
  // Optional explicit managed-runtime input. Never consult current.json here:
  // a formal build pins its input before staging, just as a Node server does.
  if (resolve(runtimeRoot) !== resolve(root)) await assertRuntimeReleaseTree({ root: runtimeRoot });
  // Remove the previous staging output (it is generated, never hand-edited).
  // The path is validated to stay inside the repository root.
  const resolvedDist = assertInsideRoot(root, join(root, "tauri-dist"));
  await rm(resolvedDist, { recursive: true, force: true });
  await mkdir(resolvedDist, { recursive: true });

  if (resolve(runtimeRoot) !== resolve(root)) {
    const metadata = JSON.parse(await readManagedFile(runtimeRoot, "runtime-release.json"));
    const selected = [...Object.keys(metadata.files), ...Object.keys(metadata.generated), "runtime-release.json"];
    for (const relative of selected.filter(file => file !== "sw.template.js")) {
      const content = await readManagedFile(runtimeRoot, relative);
      const target = join(resolvedDist, relative);
      await mkdir(dirname(target), { recursive: true });
      await writeFile(target, content);
    }
  } else {
    const excluded = candidate => {
      const relative = resolve(candidate).slice(resolve(root).length + 1).split("\\").join("/");
      return !NON_RUNTIME_PRODUCT_SET.has(relative);
    };
    for (const entry of ENTRIES) {
      const source = join(runtimeRoot, entry);
      const target = join(resolvedDist, entry);
      try { await stat(source); }
      catch { throw new Error(`Missing runtime entry: ${entry}`); }
      await cp(source, target, { recursive: true, filter: excluded });
    }
  }
  await assertNoExpandedCatalog(resolvedDist, "tauri-dist");

  // Bundled MOD payload ownership check (Gate R-B.4/R-B.10): frontendDist must
  // carry no pack payload, and the bootstrap catalog must stay a byte copy of
  // the canonical index the resource tree is built from.
  for (const file of await walkRelative(resolvedDist)) {
    const lowered = file.toLowerCase();
    if (lowered.endsWith(".yuactionmod") || file === "bundled-mods" || file.startsWith("bundled-mods/")) {
      throw new Error(`bundled pack payload must not be staged into tauri-dist: ${file}`);
    }
  }
  const canonicalIndex = await readFile(join(root, "assets", "bundled-mods-index.json"), "utf8");
  JSON.parse(canonicalIndex);
  const bootstrapIndex = await readFile(join(resolvedDist, "assets", "bundled-mods-index.json"), "utf8").catch(() => null);
  if (bootstrapIndex === null) throw new Error("assets/bundled-mods-index.json is missing from the staged frontend");
  if (bootstrapIndex !== canonicalIndex) {
    throw new Error("staged assets/bundled-mods-index.json is not a byte copy of the canonical index");
  }

  const { total, files } = await totalSize(resolvedDist);
  log(`tauri-dist staged: ${files} files, ${formatBytes(total)}`);
  return { files, bytes: total };
}

// Gate BR-X Phase C: Windows single-EXE frontend. The canonical expanded
// tree (tauri-resources/bundled-mods, the same authority Android ships) is
// overlaid onto a copy of the normal stage as bundled-mods/, so the Windows
// build embeds exactly one payload tree and needs no external resources.
// There is no second expansion implementation: the canonical tree is copied
// verbatim and the distribution audit verifies it file by file.
export async function stageWindowsFrontendDist({ root = MODULE_ROOT, log = console.log } = {}) {
  const normal = assertInsideRoot(root, join(root, "tauri-dist"));
  const windows = assertInsideRoot(root, join(root, WINDOWS_FRONTEND_DIST_DIR));
  try {
    await stat(normal);
  } catch {
    throw new Error("Missing normal frontend stage: tauri-dist (the pipeline stages it before the Windows tree)");
  }
  const canonicalTree = join(root, "tauri-resources", "bundled-mods");
  try {
    await stat(join(canonicalTree, "index.json"));
  } catch {
    throw new Error("Missing canonical expanded tree: tauri-resources/bundled-mods (the pipeline expands it before staging)");
  }
  await rm(windows, { recursive: true, force: true });
  await mkdir(windows, { recursive: true });
  await cp(normal, windows, { recursive: true });
  await cp(canonicalTree, join(windows, "bundled-mods"), { recursive: true });
  await assertNoExpandedCatalog(windows, WINDOWS_FRONTEND_DIST_DIR);
  const { total, files } = await totalSize(windows);
  log(`tauri-dist-windows staged: ${files} files, ${formatBytes(total)}`);
  return { files, bytes: total };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const runtimeRoot = process.argv.find(arg => arg.startsWith("--runtime-root="))?.slice("--runtime-root=".length);
  await stageTauriDist({ ...(runtimeRoot ? { runtimeRoot: resolve(runtimeRoot) } : {}) });
  if (process.argv.includes("--windows")) await stageWindowsFrontendDist();
}
