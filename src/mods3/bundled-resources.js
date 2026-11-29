// Bundled MOD resource distribution layer (Manual Batch root fix, Gate R-B:
// Tauri distribution / build pipeline).
//
// The physical owner of a bundled pack is the Tauri resource set, and exactly
// one expanded copy per pack ships:
//
//   $RESOURCE/bundled-mods/index.json          runtime catalog (R-B.3)
//   $RESOURCE/bundled-mods/<id>/<version>/     resourceRoot (Gate R-A layout)
//     mod3-package.json                        per-pack build catalog
//     manifest.json, content JSON, assets/**   read on demand only
//
// The build materializes the same relative layout in the staged tree
// tauri-resources/bundled-mods, so the resource paths an expanding build
// audits are the paths the app reads at runtime. frontendDist carries only the
// small bootstrap copy of the catalog and never a pack payload (R-B.4).
//
// Platform difference is closed inside this module with no caller branches
// and no user-agent sniffing (Gate BR-X Phase C). Windows embeds the expanded
// tree in its own frontendDist (single EXE, transport "embedded-frontend");
// Android keeps the Tauri resource set read through the Rust commands, which
// resolve the resource directory through tauri::path::Resource and read
// through the file system plugin (asset://localhost/**, transport
// "tauri-resource"). A Tauri build probes the embedded index first and falls
// back to the resource commands when no embedded tree is served, so each
// platform lands on its transport by content, not by identity. A plain page
// keeps the fetch transport for dev/browser.
import { MOD3_LIMITS } from "./constants.js";
import { Mod3ArchiveError, normalizeArchivePath } from "./zip-reader.js";
import { t } from "../localization/index.js";
import "../localization/ja-mod-runtime.js";

export const BUNDLED_RESOURCE_DIR = "bundled-mods";
export const BUNDLED_INDEX_FILE = "index.json";
// Path relative to the bundled resource root, and therefore the same string
// inside the bundle and inside the staged build tree.
export const BUNDLED_INDEX_PATH = BUNDLED_RESOURCE_DIR + "/" + BUNDLED_INDEX_FILE;
export const BUNDLED_MANIFEST_FILE = "manifest.json";
// Small bootstrap catalog that may live in frontendDist (R-B.4). It is a byte
// copy of the resource index; any drift fails the distribution audit.
export const BUNDLED_BOOTSTRAP_INDEX_PATH = "assets/bundled-mods-index.json";
// Rust commands (src-tauri/src/bundled_mods.rs).
export const BUNDLED_INDEX_COMMAND = "bundled_mod_index";
export const BUNDLED_READ_COMMAND = "read_bundled_mod_file";
// Transports selected inside this module (Gate BR-X Phase C). Windows
// production serves the embedded frontend tree; Android production uses the
// Tauri resource commands; a plain page keeps the frontend fetch.
export const BUNDLED_TRANSPORT_EMBEDDED_FRONTEND = "embedded-frontend";
export const BUNDLED_TRANSPORT_TAURI_RESOURCE = "tauri-resource";
export const BUNDLED_TRANSPORT_FRONTEND_FETCH = "frontend-fetch";

// Distribution path grammar. Pack ids, versions and file names are ASCII path
// segments so a resource path means the same thing on Windows and on the
// case-sensitive Android asset manager, and so no part of it can be mistaken
// for a URL escape, a drive letter or a traversal step (R-B.6, R-B.11).
const RESOURCE_SEGMENT = /^[A-Za-z0-9._@+-]+$/;

export function assertBundledResourceSegment(value, label) {
  const segment = String(value ?? "");
  if (!RESOURCE_SEGMENT.test(segment) || segment === "." || segment === "..") {
    throw new Mod3ArchiveError(`同梱リソースのパス要素が不正です: ${label}=${segment}`);
  }
  return segment;
}

// Normalize a path relative to the bundled resource root and reject every
// escape the bundled read API is not allowed to perform: traversal,
// absolute/drive/backslash paths, URL-breaking or non-ASCII characters.
export function normalizeBundledResourcePath(value) {
  const raw = String(value ?? "");
  if (raw.includes("\\")) {
    throw new Mod3ArchiveError(`同梱リソースのパスが不正です: ${raw}`);
  }
  const path = normalizeArchivePath(raw);
  const segments = path.split("/");
  if (segments[0] !== BUNDLED_RESOURCE_DIR || segments[1] === BUNDLED_RESOURCE_DIR) {
    throw new Mod3ArchiveError(`同梱リソースの論理パスが不正です: ${path}`);
  }
  for (const segment of segments) {
    if (!RESOURCE_SEGMENT.test(segment)) {
      throw new Mod3ArchiveError(`同梱リソースのパスが不正です: ${path}`);
    }
  }
  return path;
}

// Canonical resource root of a catalog pack: the runtime, the Tauri backend,
// the resource audit and the Android path audit all use this one convention.
export function bundledResourceRoot({ id, version }) {
  return BUNDLED_RESOURCE_DIR
    + "/" + assertBundledResourceSegment(id, "id")
    + "/" + assertBundledResourceSegment(version, "version");
}

export function bundledManifestPath(resourceRoot) {
  return normalizeBundledResourcePath(resourceRoot) + "/" + BUNDLED_MANIFEST_FILE;
}

function toBytes(value, path) {
  if (value instanceof Uint8Array) return value;
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  if (ArrayBuffer.isView(value)) return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  if (Array.isArray(value)) return Uint8Array.from(value);
  throw new Mod3ArchiveError(`同梱リソースの形式が不正です: ${path}`);
}

function parseBundledIndex(text, label) {
  if (typeof text !== "string") throw withBootReason(new Mod3ArchiveError(`同梱カタログを読み取れません: ${label}`), BUNDLED_BOOT_REASON_CATALOG_INVALID);
  if (text.length > MOD3_LIMITS.jsonBytes) throw withBootReason(new Mod3ArchiveError(`同梱カタログが大きすぎます: ${label}`), BUNDLED_BOOT_REASON_CATALOG_INVALID);
  try {
    return JSON.parse(text);
  } catch {
    throw withBootReason(new Mod3ArchiveError(`同梱カタログを解析できません: ${label}`), BUNDLED_BOOT_REASON_CATALOG_INVALID);
  }
}

async function validateTauriBundledIndex(index, label) {
  // bundled-source.js already imports this module for the shared resource
  // path constants. Keep the canonical structural validator in that module,
  // but load it after this module has initialized to avoid a static cycle.
  const { normalizeBundledIndex } = await import("./bundled-source.js");
  try {
    const entries = normalizeBundledIndex(index);
    if (!entries.length) throw new Error("bundled index must contain at least one pack");
  } catch (error) {
    throw withBootReason(new Mod3ArchiveError(`同梱カタログの構造が不正です: ${label}: ${String(error?.message || error)}`), BUNDLED_BOOT_REASON_CATALOG_INVALID);
  }
}

// Tauri transport (Windows and Android): one backend request per requested
// file. The backend validates the path against the bundle-resident index and
// refuses any pack root the index does not list, so the frontend cannot turn
// this into a general file read.
export function createTauriBundledResourceReader({ invoke, command = BUNDLED_READ_COMMAND } = {}) {
  if (typeof invoke !== "function") throw new Mod3ArchiveError("同梱リソースにはTauri invokeが必要です");
  return async relativePath => {
    const path = normalizeBundledResourcePath(relativePath);
    let value;
    try {
      value = await invoke(command, { path });
    } catch (error) {
      throw new Mod3ArchiveError(`同梱リソースを読み取れません: ${path}: ${String(error?.message || error)}`);
    }
    const bytes = toBytes(value, path);
    if (!bytes.length) throw new Mod3ArchiveError(`同梱リソースが空です: ${path}`);
    return bytes;
  };
}

// Plain-page transport: the same relative paths, one request per requested
// file, over the frontend URL. Never a whole pack.
export function createBundledResourceReader({ fetchImpl } = {}) {
  const fetchPath = fetchImpl || (path => globalThis.fetch(path));
  return async relativePath => {
    const path = normalizeBundledResourcePath(relativePath);
    let response = null;
    try {
      response = await fetchPath(path);
    } catch (error) {
      throw new Mod3ArchiveError(`同梱リソースを取得できません: ${path}: ${String(error?.message || error)}`);
    }
    if (!response || response.ok === false) {
      throw new Mod3ArchiveError(`同梱リソースを取得できません: ${path} (status ${response?.status ?? "?"})`);
    }
    const buffer = await response.arrayBuffer();
    if (!buffer || !buffer.byteLength) throw new Mod3ArchiveError(`同梱リソースが空です: ${path}`);
    return buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  };
}

// Embedded-frontend probe states (GATE-BR-X-CLOSE): "absent" and "invalid"
// must never share one fallback. ABSENT means no embedded catalog is served
// (Android has no embedded tree; a dev frontend may not stage one) and is the
// only state allowed to fall back to the Tauri resource commands. INVALID
// means a catalog response was served but is unreadable or corrupt, and fails
// closed with catalog-invalid so a broken Windows distribution can never be
// masked by the backend (including debug_resource_path on a dev machine).
const EMBEDDED_PROBE_READY = "ready";
const EMBEDDED_PROBE_ABSENT = "absent";
const EMBEDDED_PROBE_INVALID = "invalid";

function embeddedResponseContentType(response) {
  try {
    const headers = response?.headers;
    if (!headers) return "";
    if (typeof headers.get === "function") return String(headers.get("content-type") || "");
    if (typeof headers === "object") {
      for (const [name, value] of Object.entries(headers)) {
        if (String(name).toLowerCase() === "content-type") return String(value || "");
      }
    }
  } catch {
    // Fall through to content sniffing below.
  }
  return "";
}

// True when a served 200 response is the production index.html fallback
// document rather than a catalog. The asset provider has no fallback itself:
// an unknown key is None there and the request handler serves index.html one
// layer up (see src-tauri/tests/windows_embedded_assets.rs), so a missing
// embedded file can surface as HTTP 200 with the app shell bytes. Only that
// document shape counts as absent; any other unparseable body is corruption.
function isEmbeddedAbsentDocument(text, response) {
  if (embeddedResponseContentType(response).toLowerCase().includes("text/html")) return true;
  if (typeof text !== "string") return false;
  const head = text.replace(/^(\uFEFF|\s)+/, "").slice(0, 256).toLowerCase();
  return /^<!doctype\s+html\b/.test(head) || /^<html[\s>/]/.test(head);
}

// Embedded-frontend probe (Gate BR-X Phase C, fail-closed since
// GATE-BR-X-CLOSE): the Windows production build serves the expanded tree
// from its own frontendDist. READY returns the source; ABSENT (fetch threw,
// HTTP missing, or the index.html fallback document) lets the caller fall
// back to the Tauri resource commands; INVALID (served but undecodable,
// unparseable, or structurally invalid, including an empty catalog) carries
// the catalog-invalid error and must never fall back.
async function probeEmbeddedBundledSource({ fetchImpl } = {}) {
  const fetchPath = fetchImpl || (path => globalThis.fetch(path));
  let response = null;
  try {
    response = await fetchPath(BUNDLED_INDEX_PATH);
  } catch {
    // No response at all proves nothing about corruption, so this stays
    // absent: the invoke-only caller path (which has no fetch stub) and a
    // WebView that cannot serve the frontend tree both fall through.
    return { state: EMBEDDED_PROBE_ABSENT };
  }
  if (!response || response.ok === false) return { state: EMBEDDED_PROBE_ABSENT };
  let text = null;
  try {
    if (typeof response.text === "function") text = await response.text();
    else if (typeof response.arrayBuffer === "function") {
      text = new TextDecoder("utf-8", { fatal: true }).decode(await response.arrayBuffer());
    } else {
      throw new Error("response has no readable body");
    }
  } catch (error) {
    return {
      state: EMBEDDED_PROBE_INVALID,
      error: withBootReason(new Mod3ArchiveError(`同梱カタログを読み取れません: ${BUNDLED_INDEX_PATH}: ${String(error?.message || error)}`), BUNDLED_BOOT_REASON_CATALOG_INVALID)
    };
  }
  try {
    const index = parseBundledIndex(text, BUNDLED_INDEX_PATH);
    await validateTauriBundledIndex(index, BUNDLED_INDEX_PATH);
    return {
      state: EMBEDDED_PROBE_READY,
      source: {
        transport: BUNDLED_TRANSPORT_EMBEDDED_FRONTEND,
        indexPath: BUNDLED_INDEX_PATH,
        index,
        readFile: createBundledResourceReader({ fetchImpl: fetchPath })
      }
    };
  } catch (error) {
    // A valid catalog always wins above; only a failure reaches this
    // classification. The fallback document means "not served" (absent), and
    // everything else means "served but corrupt" (invalid, fail closed).
    if (isEmbeddedAbsentDocument(text, response)) return { state: EMBEDDED_PROBE_ABSENT };
    return { state: EMBEDDED_PROBE_INVALID, error };
  }
}

// Catalog + per-file reader for this environment. The Tauri route prefers the
// embedded frontend tree (Windows single EXE) and falls back to the
// bundle-resident catalog through the backend (Android), so the app never
// depends on a frontend copy of a path neither transport serves; a plain page
// reads the bootstrap catalog from frontendDist.
export async function loadBundledResourceSource({ invoke, fetchImpl } = {}) {
  if (typeof invoke === "function") {
    const probe = await probeEmbeddedBundledSource({ fetchImpl });
    if (probe.state === EMBEDDED_PROBE_READY) return probe.source;
    // INVALID fails closed here: the served catalog is corrupt, so the
    // backend must not be consulted (its answer would mask the corruption
    // and overwrite catalog-invalid with catalog-unavailable). Only ABSENT
    // falls through to the resource commands.
    if (probe.state === EMBEDDED_PROBE_INVALID) throw probe.error;
    let text = null;
    try {
      text = await invoke(BUNDLED_INDEX_COMMAND, {});
    } catch (error) {
      throw withBootReason(new Mod3ArchiveError(`同梱カタログを読み取れません: ${BUNDLED_INDEX_PATH}: ${String(error?.message || error)}`), BUNDLED_BOOT_REASON_CATALOG_UNAVAILABLE);
    }
    const index = parseBundledIndex(text, BUNDLED_INDEX_PATH);
    await validateTauriBundledIndex(index, BUNDLED_INDEX_PATH);
    return {
      transport: BUNDLED_TRANSPORT_TAURI_RESOURCE,
      indexPath: BUNDLED_INDEX_PATH,
      index,
      readFile: createTauriBundledResourceReader({ invoke })
    };
  }
  const fetchPath = fetchImpl || (path => globalThis.fetch(path));
  let response = null;
  try {
    response = await fetchPath(BUNDLED_BOOTSTRAP_INDEX_PATH);
  } catch (error) {
    throw withBootReason(new Mod3ArchiveError(`同梱カタログを取得できません: ${BUNDLED_BOOTSTRAP_INDEX_PATH}: ${String(error?.message || error)}`), BUNDLED_BOOT_REASON_CATALOG_UNAVAILABLE);
  }
  if (!response || response.ok === false) {
    throw withBootReason(new Mod3ArchiveError(`同梱カタログを取得できません: ${BUNDLED_BOOTSTRAP_INDEX_PATH} (status ${response?.status ?? "?"})`), BUNDLED_BOOT_REASON_CATALOG_UNAVAILABLE);
  }
  const text = typeof response.text === "function" ? await response.text() : await response.json();
  return {
    transport: BUNDLED_TRANSPORT_FRONTEND_FETCH,
    indexPath: BUNDLED_BOOTSTRAP_INDEX_PATH,
    index: typeof text === "string" ? parseBundledIndex(text, BUNDLED_BOOTSTRAP_INDEX_PATH) : text,
    readFile: createBundledResourceReader({ fetchImpl })
  };
}

// Boot policy (Gate R-D.8: product boot failure policy).
//
// The physical owner of a bundled pack is the app resource set, so a product
// build (Windows installer / Android APK) has no installed-MODs-only mode: a
// missing or unreadable catalog/resource tree is an explicit degraded state
// and never a silent success. A plain page (dev server, browser build) keeps
// the documented fallback of running with the user's installed MODs only.
// Both environments go through this one decision, so no caller re-derives the
// rule from the platform.
export const BUNDLED_BOOT_READY = "ready";
export const BUNDLED_BOOT_DEGRADED = "degraded";
export const BUNDLED_BOOT_WEB_FALLBACK = "web-fallback";
// Degraded reasons (Gate BR-X Phase D): a catalog failure (the index itself
// is unreachable or invalid) is distinct from a pack resource failure (the
// index loaded, but files under it did not). The screen shows a short
// summary per reason; details stay in the console and the exported state.
export const BUNDLED_BOOT_REASON_CATALOG_UNAVAILABLE = "catalog-unavailable";
export const BUNDLED_BOOT_REASON_CATALOG_INVALID = "catalog-invalid";
export const BUNDLED_BOOT_REASON_RESOURCE_UNAVAILABLE = "resource-unavailable";
export const BUNDLED_BOOT_REASON_RESOURCE_INVALID = "resource-invalid";

function withBootReason(error, reason) {
  if (error && typeof error === "object") error.bundledBootReason = reason;
  return error;
}

// Project one pack resource failure onto a boot reason. This is a UI
// projection only: the source of truth stays the PackageManager resource
// failure map (bundledResourceHealth), never this label.
const RESOURCE_INVALID_PATTERN = /一致しません|sha256|解析できません|構造が不正|不正です|integrity|mismatch|invalid|schema|大きすぎます|重複/i;

export function classifyBundledResourceReason(reason) {
  return RESOURCE_INVALID_PATTERN.test(String(reason || ""))
    ? BUNDLED_BOOT_REASON_RESOURCE_INVALID
    : BUNDLED_BOOT_REASON_RESOURCE_UNAVAILABLE;
}

// One short status line for the MOD manager screen. Catalog and resource
// failures render differently; a ready boot renders nothing.
export function bundledBootStatusLine({ status, reason = null, indexPath = null, resourceFailureCount = 0 } = {}) {
  if (status === BUNDLED_BOOT_DEGRADED) {
    if (reason === BUNDLED_BOOT_REASON_RESOURCE_UNAVAILABLE || reason === BUNDLED_BOOT_REASON_RESOURCE_INVALID) {
      const count = Number(resourceFailureCount) || 0;
      return count > 0 ? t("mod-runtime.bundled-resources-unreadable-count", { count: String(count) })
        : t("mod-runtime.bundled-resources-unreadable");
    }
    return t("mod-runtime.bundled-catalog-unreadable", { path: indexPath || BUNDLED_INDEX_PATH });
  }
  if (status === BUNDLED_BOOT_WEB_FALLBACK) {
    return t("mod-runtime.bundled-web-fallback");
  }
  return null;
}

// The Tauri transport is what the packaged app uses; its absence means a
// plain page.
export function bundledSourceRequirement({ invoke } = {}) {
  return typeof invoke === "function" ? "required" : "optional";
}

// Resolve the bundled source once per boot and report the outcome instead of
// throwing: the caller decides how loud a failure has to be for its
// environment, and the returned status is what the boot state is recorded
// from.
export async function resolveBundledResourceSource({ invoke, fetchImpl } = {}) {
  const productBuild = typeof invoke === "function";
  const requirement = bundledSourceRequirement({ invoke });
  const indexPath = BUNDLED_INDEX_PATH;
  try {
    let source;
    if (productBuild) {
      source = await loadBundledResourceSource({ invoke, fetchImpl });
    } else {
      // A normal browser build serves an authenticated expanded bundle at
      // the same path as the embedded app. A static source-only page may
      // lack that route and can still load the user's installed MODs.
      const probe = await probeEmbeddedBundledSource({ fetchImpl });
      if (probe.state !== EMBEDDED_PROBE_READY) {
        throw probe.error ?? new Mod3ArchiveError("同梱MODリソースを配信していません");
      }
      source = probe.source;
    }
    return Object.freeze({
      status: BUNDLED_BOOT_READY,
      requirement,
      transport: source.transport,
      indexPath: source.indexPath,
      index: source.index,
      readFile: source.readFile,
      error: null,
      reason: null
    });
  } catch (error) {
    return Object.freeze({
      status: productBuild ? BUNDLED_BOOT_DEGRADED : BUNDLED_BOOT_WEB_FALLBACK,
      requirement,
      transport: null,
      indexPath,
      index: null,
      readFile: null,
      error,
      reason: error?.bundledBootReason || (productBuild ? BUNDLED_BOOT_REASON_CATALOG_UNAVAILABLE : null)
    });
  }
}
