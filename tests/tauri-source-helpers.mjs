// Shared helper for source-backed contract tests (Gate BR-X).
//
// Reads the pinned Tauri dependency sources out of the local cargo registry
// so tests can assert the exact upstream contract (open modes, asset URIs,
// embedding rules) instead of assuming it. Not a test file itself.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(HERE, "..");

export async function cargoLockVersion(crateName) {
  const lock = await readFile(path.join(REPO_ROOT, "src-tauri", "Cargo.lock"), "utf8");
  const match = lock.match(new RegExp(`name = "${crateName}"\\r?\\nversion = "([^"]+)"`));
  if (!match) throw new Error(`Cargo.lock does not pin ${crateName}`);
  return match[1];
}

// Registry source root of a pinned crate, or { root: null, version } when the
// local registry does not carry it (callers skip explicitly in that case).
export async function cargoRegistrySource(crateName) {
  const version = await cargoLockVersion(crateName);
  const homes = [
    process.env.CARGO_HOME,
    process.env.USERPROFILE ? path.join(process.env.USERPROFILE, ".cargo") : null,
    process.env.HOME ? path.join(process.env.HOME, ".cargo") : null
  ].filter(Boolean);
  for (const home of homes) {
    const candidate = path.join(
      home, "registry", "src", "index.crates.io-1949cf8c6b5b557f", `${crateName}-${version}`
    );
    try {
      await readFile(path.join(candidate, "Cargo.toml"), "utf8");
      return { root: candidate, version };
    } catch {
      // Try the next candidate.
    }
  }
  return { root: null, version };
}

export async function readRegistryFile(crateName, relativePath) {
  const { root, version } = await cargoRegistrySource(crateName);
  if (!root) return { root: null, version, text: null };
  return { root, version, text: await readFile(path.join(root, ...relativePath.split("/")), "utf8") };
}

// Vendored dependency source inside the repo (Gate ANDROID-ASSET-FD-ROOTFIX:
// tauri-plugin-fs is [patch.crates-io]'d to a locally fixed copy, so the app
// builds the vendor tree, not the registry copy). Returns
// { root: null, version } when the vendor dir is absent.
export async function vendoredPluginSource(crateName) {
  const version = await cargoLockVersion(crateName);
  const root = path.join(REPO_ROOT, "src-tauri", "vendor", crateName);
  try {
    await readFile(path.join(root, "Cargo.toml"), "utf8");
    return { root, version };
  } catch {
    return { root: null, version };
  }
}
