// F-5 (v1.1.2): maximum single-response asset size audit.
//
// Why this exists: Tauri serves the embedded frontend through a custom protocol
// handler. On Android that handler is `Rust.handleRequest`, which materialises
// the WHOLE response body into one Java `byte[]` (wry
// `src/android/binding.rs` -> `byte_array_from_slice`). The app heap growth
// limit is 256 MiB on a typical device, so a single asset response above
// ~256 MiB can never be allocated and the app dies with OutOfMemoryError before
// it can render anything. That is exactly what v1.1.1 shipped (a 322,022,288
// byte frontend JSON).
//
// Two properties of the previous failure make a naive check useless:
//   1. Brotli-compressed assets inside the Rust binary are decompressed by
//      `EmbeddedAssets::get` BEFORE the response is built, so the JNI size is
//      the original file size, not the compressed size in the binary. This
//      audit therefore measures the STAGED FILE SIZE, which equals the size the
//      Java side receives.
//   2. Assets that the frontend expands itself (today only the gzip catalog)
//      pass through Java compressed. Their expanded size is still reported,
//      because it is the renderer's cost and must stay reviewable, but it is
//      not the value that can trigger the Android OOM.
import { readFile, readdir, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gzipExpandedBytes, NON_RUNTIME_PRODUCT_FILES } from "./runtime-release.mjs";
import { PRODUCT_CATALOG_GZIP_PATH } from "./mme-g16/distribution-authority.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// Re-exported for callers that only audit sizes.
export { gzipExpandedBytes };

/** Above this a single response is suspicious and must be justified in review. */
export const ASSET_RESPONSE_WARN_BYTES = 64 * 1024 * 1024;
/** Above this the release build is refused: no Android device can allocate it. */
export const ASSET_RESPONSE_FAIL_BYTES = 128 * 1024 * 1024;
/** The compressed catalog must never be replaced by the expanded original. */
export const RUNTIME_CATALOG_ASSET = PRODUCT_CATALOG_GZIP_PATH;

function formatMiB(bytes) {
  return `${(bytes / 1024 / 1024).toFixed(2)} MiB`;
}

async function walkFiles(root, directory, prefix = "", output = []) {
  const entries = await readdir(path.join(root, directory, prefix), { withFileTypes: true });
  entries.sort((left, right) => (left.name < right.name ? -1 : left.name > right.name ? 1 : 0));
  for (const entry of entries) {
    const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) await walkFiles(root, directory, relative, output);
    else if (entry.isFile()) output.push(relative);
  }
  return output;
}

async function readSealedSizes(root) {
  try {
    const raw = await stat(path.join(root, "runtime-release.json"));
    if (!raw.isFile()) return null;
  } catch {
    return null;
  }
  const metadata = JSON.parse(await readFile(path.join(root, "runtime-release.json"), "utf8"));
  return metadata?.sizes && typeof metadata.sizes === "object" ? metadata.sizes : null;
}

/**
 * Audit the sealed source runtime and every staged frontend tree.
 *
 * `trees` may name directories that do not exist yet (a Windows-only or
 * Android-only stage); missing trees are reported as `skipped`, never as a pass.
 */
export async function auditAssetResponseSizes({
  root = ROOT,
  trees = ["tauri-dist", "tauri-dist-windows"],
  resourceTrees = ["tauri-resources"],
  allowMissingTrees = false,
  failBytes = ASSET_RESPONSE_FAIL_BYTES,
  warnBytes = ASSET_RESPONSE_WARN_BYTES
} = {}) {
  root = path.resolve(root);
  const errors = [];
  const warnings = [];
  const findings = [];
  const nonRuntime = new Set(NON_RUNTIME_PRODUCT_FILES);

  const flag = (scope, file, bytes, detail) => {
    if (bytes <= warnBytes) return;
    findings.push({ scope, file, bytes, detail });
    if (bytes > failBytes) {
      errors.push(`${scope}: ${file} is ${formatMiB(bytes)}, above the ${formatMiB(failBytes)} single-response limit (${detail})`);
    } else {
      warnings.push(`${scope}: ${file} is ${formatMiB(bytes)}, above the ${formatMiB(warnBytes)} review threshold (${detail})`);
    }
  };

  // 1. Sealed source runtime: sizes come from runtime-release.json, so this layer
  //    costs no file reads and cannot disagree with what the seal published.
  const sealedSizes = await readSealedSizes(root);
  let sourceMax = 0;
  let sourceMaxFile = null;
  if (!sealedSizes) {
    errors.push("runtime-release.json is missing or has no sizes map; the source runtime cannot be audited");
  } else {
    for (const [file, bytes] of Object.entries(sealedSizes)) {
      if (!Number.isSafeInteger(bytes) || bytes < 0) {
        errors.push(`sealed size for ${file} is not a non-negative integer`);
        continue;
      }
      if (nonRuntime.has(file)) errors.push(`expanded MME catalog is sealed as a runtime file: ${file}`);
      if (bytes > sourceMax) { sourceMax = bytes; sourceMaxFile = file; }
      // The WebView receives the decompressed embedded asset, so seal sizes are
      // the JNI response sizes for every non-expanded asset.
      flag("source", file, bytes, "sealed runtime input");
    }
  }

  // 2. Staged frontend trees: the bytes actually embedded into the binaries.
  const staged = {};
  for (const directory of trees) {
    const treeRoot = path.join(root, directory);
    const exists = await stat(treeRoot).then(info => info.isDirectory(), () => false);
    if (!exists) {
      // A missing stage is not a pass: the audit must never report "no oversized
      // asset" for a tree it never looked at.
      staged[directory] = { status: "skipped", reason: "not staged" };
      if (!allowMissingTrees) {
        errors.push(`${directory} is not staged; the frontend response sizes cannot be audited (run the staging step first)`);
      }
      continue;
    }
    const files = await walkFiles(root, directory);
    const sizes = new Map();
    let max = 0;
    let maxFile = null;
    let catalog = null;
    for (const relative of files) {
      const absolute = path.join(treeRoot, relative);
      const bytes = (await stat(absolute)).size;
      sizes.set(relative, bytes);
      if (relative === RUNTIME_CATALOG_ASSET) {
        const expanded = await gzipExpandedBytes(absolute);
        catalog = { file: relative, bytes, expandedBytes: expanded };
        if (expanded !== null && expanded > warnBytes) {
          warnings.push(`${directory}: ${relative} expands to ${formatMiB(expanded)} in the renderer `
            + "(a renderer-side cost, not a Java response size; accepted by F-1)");
        }
      } else {
        flag(directory, relative, bytes, "staged frontend asset");
      }
      if (bytes > max) { max = bytes; maxFile = relative; }
    }
    // 3. Regression guards for the exact v1.1.1 shape.
    for (const relative of nonRuntime) {
      if (sizes.has(relative)) {
        errors.push(`${directory}: expanded MME catalog must not be shipped in a frontend tree (${relative})`);
      }
    }
    for (const [relative, bytes] of sizes) {
      if (relative.endsWith(".json") && bytes > warnBytes) {
        errors.push(`${directory}: ${relative} is a ${formatMiB(bytes)} JSON literal in the frontend; check it is not an expanded catalog`);
      }
    }
    if (!catalog) {
      errors.push(`${directory}: ${RUNTIME_CATALOG_ASSET} is missing; the frontend cannot load the MME catalog offline`);
    } else if (catalog.expandedBytes === null) {
      errors.push(`${directory}: ${RUNTIME_CATALOG_ASSET} has no readable gzip trailer`);
    }
    staged[directory] = { status: "audited", files: files.length, maxBytes: max, maxFile, catalog };
  }

  // 4. Additional resource trees (Android ships bundle.resources through the same
  // custom-protocol handler, so the same single-response limit applies). These
  // are size-only: they carry no frontend catalog and may legitimately be absent
  // in a checkout that was not prepared for a bundle.
  const resources = {};
  for (const directory of resourceTrees) {
    const treeRoot = path.join(root, directory);
    const exists = await stat(treeRoot).then(info => info.isDirectory(), () => false);
    if (!exists) {
      resources[directory] = { status: "skipped", reason: "not staged" };
      continue;
    }
    const files = await walkFiles(root, directory);
    let max = 0;
    let maxFile = null;
    for (const relative of files) {
      const bytes = (await stat(path.join(treeRoot, relative))).size;
      flag(directory, relative, bytes, "staged bundle resource");
      if (bytes > max) { max = bytes; maxFile = relative; }
    }
    resources[directory] = { status: "audited", files: files.length, maxBytes: max, maxFile };
  }

  return {
    schemaVersion: 1,
    ok: errors.length === 0,
    thresholds: { warnBytes, failBytes },
    source: { maxBytes: sourceMax, maxFile: sourceMaxFile, sealedFiles: sealedSizes ? Object.keys(sealedSizes).length : 0 },
    staged,
    resources,
    findings,
    warnings,
    errors
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const argv = process.argv.slice(2);
    const trees = [];
    let allowMissingTrees = false;
    for (const arg of argv) {
      if (arg.startsWith("--tree=") && arg.slice(7)) trees.push(arg.slice("--tree=".length));
      else if (arg === "--allow-missing-trees") allowMissingTrees = true;
      else throw new Error("Usage: node tools/asset-response-size-audit.mjs [--tree=<staged-dir>]... [--allow-missing-trees]");
    }
    const report = await auditAssetResponseSizes({ ...(trees.length ? { trees } : {}), allowMissingTrees });
    console.log(JSON.stringify(report, null, 2));
    if (!report.ok) process.exitCode = 1;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
