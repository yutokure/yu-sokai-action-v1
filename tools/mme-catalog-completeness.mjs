// MME catalog completeness diagnostics.
//
// Read-only. This module never writes a catalog, a cache, a MOD configuration,
// or a save. It compares what the product actually ships against an authority
// that is independent of the shipped file, so a catalog that is internally
// self-consistent but incomplete cannot pass.
//
// Authorities, in order:
//   1. tools/mme-g16/distribution.v1.json        (expected World ID set + catalog SHA + build ID)
//   2. distribution/mme/manifest.json            (authenticated archive sizes/SHAs, gzip originals)
//   3. distribution/mme/archives/catalog.json.gz (authenticated release catalog; deep mode only)
//
// Measured:
//   src/mme-distribution.generated.json (the catalog sealed into the frontend)
//   runtime-release.json                (the build identity actually shipped)
//
// Usage:
//   node tools/mme-catalog-completeness.mjs            # report
//   node tools/mme-catalog-completeness.mjs --check    # exit 1 unless PASS
//   node tools/mme-catalog-completeness.mjs --deep     # also authenticate catalog.json.gz
//   node tools/mme-catalog-completeness.mjs --write=reports/mme-catalog-diagnostics.txt
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { gunzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DEFAULTS = Object.freeze({
  root: ROOT,
  configPath: "tools/mme-g16/distribution.v1.json",
  manifestPath: "distribution/mme/manifest.json",
  releaseCatalogPath: "distribution/mme/archives/catalog.json.gz",
  productCatalogPath: "src/mme-distribution.generated.json",
  // F-1 (v1.1.2): the frontend ships the authenticated gzip original, so the
  // sealed catalog identity is recorded against this path. The expanded path
  // above is the build/audit product only.
  runtimeCatalogPath: "src/mme-distribution.generated.json.gz",
  runtimeReleasePath: "runtime-release.json",
  labelsPath: "src/mme-release-candidates.generated.json"
});

const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
const readJson = (root, relative) => JSON.parse(fs.readFileSync(path.join(root, ...relative.split("/")), "utf8"));
const exists = (root, relative) => fs.existsSync(path.join(root, ...relative.split("/")));

function categoryKeyFromId(logicalWorldId) {
  const match = /^mme-(\d{2})-\d{2}$/.exec(String(logicalWorldId || ""));
  return match ? `T${match[1]}` : "unknown";
}

function labelsFrom(root, relative, enabled) {
  if (!enabled || !exists(root, relative)) return { labels: new Map(), source: null };
  const labels = new Map();
  for (const world of readJson(root, relative).worlds || []) {
    if (world?.logicalWorldId) labels.set(world.logicalWorldId, { categoryNameJa: world.categoryNameJa || null, nameJa: world.name?.ja || null });
  }
  return { labels, source: relative };
}

function rollup(ids, labels) {
  const rows = new Map();
  for (const id of ids) {
    const category = categoryKeyFromId(id);
    if (!rows.has(category)) rows.set(category, { category, categoryNameJa: labels.get(id)?.categoryNameJa || null, ids: [] });
    rows.get(category).ids.push(id);
  }
  return [...rows.values()].sort((a, b) => a.category.localeCompare(b.category));
}

/**
 * Collect the diagnostic facts. Every measured field is read from a file; no
 * expected value is ever copied into a measured field.
 */
export function diagnoseMmeCatalog(options = {}) {
  const settings = { ...DEFAULTS, ...options };
  const root = path.resolve(settings.root);
  const report = { schemaVersion: "mme-catalog-diagnostics-v1", root, platform: process.platform, deep: settings.deep === true, checks: [], notes: [] };

  const config = readJson(root, settings.configPath);
  const expectedIds = [...(config.logicalWorldIds || [])];
  report.expected = {
    declaredWorlds: config.worlds ?? null,
    logicalWorldIds: expectedIds.length,
    catalogSha256: config.catalogSha256 || null,
    runtimeBuildId: config.runtimeBuildId || null,
    releaseId: config.releaseId || null,
    packages: Array.isArray(config.packages) ? config.packages.length : null,
    source: settings.configPath
  };

  // ---- product catalog (measured) ----
  if (!exists(root, settings.productCatalogPath)) throw new Error(`Product catalog is missing: ${settings.productCatalogPath}`);
  const productBytes = fs.readFileSync(path.join(root, ...settings.productCatalogPath.split("/")));
  const product = JSON.parse(productBytes.toString("utf8"));
  const productIds = (product.worlds || []).map((row) => row?.profile?.logicalWorldId).filter((id) => typeof id === "string");
  const counts = new Map();
  for (const id of productIds) counts.set(id, (counts.get(id) || 0) + 1);
  report.measured = {
    worlds: (product.worlds || []).length,
    distinctWorldIds: counts.size,
    duplicateWorldIds: [...counts].filter(([, n]) => n > 1).map(([id, n]) => ({ id, count: n })),
    packageVersions: Object.keys(product.packageVersions || {}).length,
    packageIds: Object.keys(product.packageVersions || {}).sort(),
    catalogSha256: sha256(productBytes),
    catalogBytes: productBytes.length,
    catalogSchemaVersion: product.schemaVersion || null,
    source: settings.productCatalogPath,
    embeddedLegacyCatalogs: product.embeddedLegacyCatalogs === true
  };

  // ---- shipped build identity (measured) ----
  report.build = { sealed: null, sealedCatalogSha256: null, sealedCatalogBytes: null, source: settings.runtimeReleasePath, present: false };
  if (exists(root, settings.runtimeReleasePath)) {
    const release = readJson(root, settings.runtimeReleasePath);
    report.build.present = true;
    report.build.sealed = release.buildId || null;
    // The seal records the COMPRESSED runtime asset. The declared identity is
    // the expanded SHA-256, so expand the sealed asset once and compare that.
    report.build.sealedCatalogGzipSha256 = release.files?.[settings.runtimeCatalogPath] || null;
    report.build.sealedCatalogGzipBytes = release.sizes?.[settings.runtimeCatalogPath] ?? null;
    if (report.build.sealedCatalogGzipSha256 !== null && exists(root, settings.runtimeCatalogPath)) {
      const expanded = gunzipSync(fs.readFileSync(path.join(root, ...settings.runtimeCatalogPath.split("/"))));
      report.build.sealedCatalogSha256 = sha256(expanded);
      report.build.sealedCatalogBytes = expanded.length;
    }
    report.build.sealedForAnotherPath = report.build.sealedCatalogSha256 === null;
  }

  // ---- expected vs measured ----
  const missing = expectedIds.filter((id) => !counts.has(id));
  const extra = [...counts.keys()].filter((id) => !expectedIds.includes(id));
  const labels = labelsFrom(root, settings.labelsPath, true);
  if (labels.source) report.labels = { source: labels.source, note: "label-only source; never used for counts or the expected set" };
  report.missing = {
    count: missing.length,
    ids: missing,
    byCategory: rollup(missing, labels.labels)
  };
  report.extra = { count: extra.length, ids: extra };
  report.categories = { expected: rollup(expectedIds, labels.labels), measured: rollup(productIds, labels.labels) };

  // ---- release provenance (measured) ----
  report.release = { manifestPresent: false, catalogGzipSha256: null, catalogGzipAuthentic: null, authenticatedCatalog: null };
  if (exists(root, settings.manifestPath)) {
    const manifest = readJson(root, settings.manifestPath);
    report.release.manifestPresent = true;
    report.release.manifestSha256 = sha256(fs.readFileSync(path.join(root, ...settings.manifestPath.split("/"))));
    report.release.expectedManifestSha256 = config.manifestSha256 || null;
    report.release.manifestAuthentic = report.release.manifestSha256 === config.manifestSha256;
    const row = (manifest.files || []).find((file) => file.path === "catalog.json");
    report.release.catalogRow = row ? { bytes: row.bytes, sha256: row.sha256, source: row.source } : null;
    if (row?.source && exists(root, row.source.file)) {
      const packed = fs.readFileSync(path.join(root, ...row.source.file.split("/")));
      report.release.catalogGzipSha256 = sha256(packed);
      report.release.catalogGzipAuthentic = report.release.catalogGzipSha256 === row.source.sha256;
      if (report.deep && report.release.catalogGzipAuthentic) {
        const raw = gunzipSync(packed);
        const sha = sha256(raw);
        const doc = JSON.parse(raw.toString("utf8"));
        const ids = (doc.worlds || []).map((world) => world?.profile?.logicalWorldId).filter(Boolean);
        report.release.authenticatedCatalog = {
          bytes: raw.length,
          sha256: sha,
          matchesConfigSha256: sha === config.catalogSha256,
          worlds: ids.length,
          idSetMatchesConfig: ids.length === expectedIds.length && expectedIds.every((id) => ids.includes(id)),
          historyRecords: (doc.dependencyHistory || []).length,
          packageVersions: doc.packageVersions || {},
          packageVersionCount: Object.keys(doc.packageVersions || {}).length
        };
      }
    }
  }

  // ---- verdicts ----
  const add = (id, ok, detail) => report.checks.push({ id, ok, detail });
  add("expected-id-set", expectedIds.length > 0, `${expectedIds.length} logical World IDs declared by ${settings.configPath}`);
  add("no-duplicate-world-ids", report.measured.duplicateWorldIds.length === 0,
    report.measured.duplicateWorldIds.length ? report.measured.duplicateWorldIds.map((row) => `${row.id}x${row.count}`).join(", ") : "no duplicate logical World ID");
  add("no-extra-world-ids", extra.length === 0, extra.length ? `${extra.length} World(s) absent from the declared set: ${extra.slice(0, 10).join(", ")}` : "no undeclared World");
  add("catalog-world-set-complete", missing.length === 0,
    missing.length ? `${missing.length} declared World(s) are absent from the shipped catalog` : "every declared World is present");
  const measuredCategoryCounts = new Map(report.categories.measured.map((row) => [row.category, row.ids.length]));
  const categoryDrift = report.categories.expected
    .map((row) => ({ category: row.category, expected: row.ids.length, actual: measuredCategoryCounts.get(row.category) || 0 }))
    .filter((row) => row.expected !== row.actual);
  add("category-world-counts", categoryDrift.length === 0,
    categoryDrift.length
      ? categoryDrift.map((row) => `${row.category}: ${row.actual} != ${row.expected}`).join(", ")
      : `${report.categories.expected.length} declared categories match the shipped per-category counts`);
  const sealedBuildIdIsDeclared = report.build.sealed !== null
    && config.runtimeBuildId !== null && report.build.sealed === config.runtimeBuildId;
  add("sealed-build-id-is-declared-build-id", sealedBuildIdIsDeclared,
    sealedBuildIdIsDeclared
      ? "the sealed runtime build ID is the declared managed build ID"
      : `sealed ${report.build.sealed || "<not recorded>"} != declared ${config.runtimeBuildId || "<not declared>"}`);
  add("sealed-catalog-is-declared-catalog", report.build.sealedCatalogSha256 === config.catalogSha256,
    report.build.sealedCatalogSha256 === config.catalogSha256
      ? "the sealed frontend catalog is the declared catalog"
      : `sealed ${report.build.sealedCatalogSha256 || "<not recorded>"} != declared ${config.catalogSha256}`);
  // The sealed record is history; this compares the bytes that would ship now.
  // Without it a tampered src/ catalog could pass on a stale-but-matching seal.
  add("shipped-catalog-is-declared-catalog", report.measured.catalogSha256 === config.catalogSha256,
    report.measured.catalogSha256 === config.catalogSha256
      ? "the shipped catalog bytes are the declared catalog"
      : `shipped ${report.measured.catalogSha256} != declared ${config.catalogSha256}`);
  if (report.release.manifestPresent) {
    add("manifest-authentic", report.release.manifestAuthentic === true,
      report.release.manifestAuthentic ? "distribution/mme/manifest.json matches the declared SHA-256" : "manifest SHA-256 differs from the declaration");
    add("release-catalog-authentic", report.release.catalogGzipAuthentic !== false,
      report.release.catalogGzipAuthentic === null ? "catalog.json.gz not present; not measured" : report.release.catalogGzipAuthentic ? "gzip original matches the manifest" : "gzip original differs from the manifest");
  }
  if (report.release.authenticatedCatalog) {
    add("release-catalog-id-set", report.release.authenticatedCatalog.idSetMatchesConfig === true,
      `authenticated release catalog: ${report.release.authenticatedCatalog.worlds} Worlds`);
    add("release-catalog-sha", report.release.authenticatedCatalog.matchesConfigSha256 === true,
      report.release.authenticatedCatalog.matchesConfigSha256 ? "authenticated catalog SHA-256 matches the declaration" : "authenticated catalog SHA-256 differs");
    const authenticatedVersions = report.release.authenticatedCatalog.packageVersions || {};
    const shippedVersions = product.packageVersions || {};
    const packageDrift = [];
    for (const id of Object.keys(authenticatedVersions)) {
      if (!(id in shippedVersions)) packageDrift.push(`${id}: absent`);
      else if (String(shippedVersions[id]) !== String(authenticatedVersions[id])) packageDrift.push(`${id}: ${shippedVersions[id]} != ${authenticatedVersions[id]}`);
    }
    for (const id of Object.keys(shippedVersions)) {
      if (!(id in authenticatedVersions)) packageDrift.push(`${id}: undeclared`);
    }
    add("package-versions-match", packageDrift.length === 0,
      packageDrift.length
        ? `${packageDrift.length} package version(s) differ from the authenticated catalog: ${packageDrift.slice(0, 8).join(", ")}`
        : `all ${Object.keys(authenticatedVersions).length} authenticated package versions match the shipped catalog`);
  } else if (!report.deep) {
    report.notes.push("Deep release authentication was not requested (--deep); catalog.json.gz contents were not measured.");
  }

  const fallbackSignals = [];
  if (report.build.present && report.build.sealedCatalogSha256 && report.build.sealedCatalogSha256 !== config.catalogSha256) fallbackSignals.push("sealed catalog differs from the declared catalog");
  if (report.build.present && report.build.sealed && config.runtimeBuildId && report.build.sealed !== config.runtimeBuildId) fallbackSignals.push("sealed runtime build ID differs from the declared managed build ID");
  for (const predecessor of config.permittedPredecessorCatalogSha256 || []) {
    if (report.build.sealedCatalogSha256 === predecessor) fallbackSignals.push("the sealed catalog is a permitted predecessor catalog");
  }
  report.fallback = { used: fallbackSignals.length > 0, signals: fallbackSignals };

  report.firstFailedStage = (() => {
    if (!report.release.manifestAuthentic && report.release.manifestPresent) return "S1 release manifest authentication";
    if (report.release.authenticatedCatalog && report.release.authenticatedCatalog.idSetMatchesConfig !== true) return "S1 authenticated release catalog";
    if (missing.length) return "S2/S3 distribution catalog staging (declared Worlds absent from src/mme-distribution.generated.json)";
    if (report.build.sealedCatalogSha256 !== config.catalogSha256) return "S4 runtime seal (frontend sealed from a non-declared catalog)";
    if (!sealedBuildIdIsDeclared) return "S4 runtime seal (sealed build ID differs from the declared managed build ID)";
    return null;
  })();
  report.result = report.checks.every((check) => check.ok) ? "PASS" : "FAIL";
  return report;
}

const pad = (value, width) => String(value).padEnd(width, " ");
const line = (label, value) => `${pad(label + ":", 26)}${value === null || value === undefined ? "unavailable" : value}`;

/** Render the copy/paste report. Unmeasured fields are labelled, never filled in. */
export function renderMmeCatalogDiagnostics(report, { appVersion = null, buildId = null } = {}) {
  const out = [];
  const push = (value = "") => out.push(value);
  push("[MME Catalog Diagnostics]");
  push();
  push(line("App Version", appVersion ?? "not measured here"));
  push(line("Platform", `${report.platform} (node)`));
  push(line("Build ID (sealed)", report.build.sealed ?? "unavailable"));
  push(line("Build ID (declared)", report.expected.runtimeBuildId ?? "unavailable"));
  push(line("Catalog Version", `${report.measured.catalogSchemaVersion} / declared ${report.expected.releaseId ?? "unavailable"}`));
  push(line("Catalog Source", report.measured.source));
  push(line("Catalog Bytes", `${report.measured.catalogBytes} (declared ${report.release.catalogRow?.bytes ?? "unavailable"})`));
  push(line("Catalog SHA-256", report.measured.catalogSha256));
  push(line("Declared Catalog SHA-256", report.expected.catalogSha256 ?? "unavailable"));
  push();
  push(line("Expected Worlds", report.expected.logicalWorldIds));
  push(line("Source Worlds (measured)", report.measured.worlds));
  push(line("Distinct World IDs", report.measured.distinctWorldIds));
  push(line("Duplicate World IDs", report.measured.duplicateWorldIds.length ? report.measured.duplicateWorldIds.map((row) => `${row.id}x${row.count}`).join(", ") : "none"));
  push(line("Categories", `${report.categories.measured.length} measured / ${report.categories.expected.length} declared`));
  push(line("Package Versions", report.release.authenticatedCatalog
    ? `${report.measured.packageVersions} measured / ${report.release.authenticatedCatalog.packageVersionCount} authenticated`
    : `${report.measured.packageVersions} measured / not measured (--deep authenticates the original)`));
  push(line("Missing Worlds", report.missing.count ? `${report.missing.count} (${report.missing.ids.slice(0, 6).join(", ")}${report.missing.count > 6 ? ", ..." : ""})` : "none"));
  push(line("Undeclared Worlds", report.extra.count ? `${report.extra.count} (${report.extra.ids.join(", ")})` : "none"));
  push(line("Fallback Used", report.fallback.used ? `yes: ${report.fallback.signals.join("; ")}` : "no"));
  push(line("Legacy Catalog Merge", report.measured.embeddedLegacyCatalogs ? "yes" : "no"));
  push();
  push("[Category Summary]");
  const expectedByCategory = new Map(report.categories.expected.map((row) => [row.category, row]));
  const measuredByCategory = new Map(report.categories.measured.map((row) => [row.category, row]));
  const categories = [...new Set([...expectedByCategory.keys(), ...measuredByCategory.keys()])].sort();
  for (const category of categories) {
    const expected = expectedByCategory.get(category), measured = measuredByCategory.get(category);
    const name = expected?.categoryNameJa || measured?.categoryNameJa || "-";
    const expectedCount = expected ? expected.ids.length : 0;
    const actualCount = measured ? measured.ids.length : 0;
    const missingHere = (expected?.ids || []).filter((id) => !(measured?.ids || []).includes(id)).length;
    push(`Category: ${category} ${name}  Expected: ${expectedCount}  Actual: ${actualCount}  Missing: ${missingHere}`);
  }
  push();
  push("[Missing World Details]");
  if (!report.missing.count) push("none");
  for (const row of report.missing.byCategory) {
    push(`Category: ${row.category} ${row.categoryNameJa ?? "-"}  Missing IDs: ${row.ids.join(", ")}`);
    push(`  Source MOD: ${row.ids.length ? [...new Set(row.ids.map((id) => `mega-mega-expansion-t${categoryKeyFromId(id).slice(1)}`))].join(", ") : "-"}`);
    push(`  Reason: absent from ${report.measured.source} (no catalog row, so no compiled artifact or selection plan exists for it)`);
  }
  push();
  push("[Release Authentication]");
  push(line("Manifest", report.release.manifestPresent ? (report.release.manifestAuthentic ? "authentic" : "AUTHENTICITY FAILED") : "not present"));
  push(line("Catalog Original", report.release.catalogGzipAuthentic === null ? "not measured" : report.release.catalogGzipAuthentic ? "authentic" : "AUTHENTICITY FAILED"));
  push(line("Authenticated Worlds", report.release.authenticatedCatalog ? report.release.authenticatedCatalog.worlds : "not measured (--deep to measure)"));
  push(line("Authenticated ID Set", report.release.authenticatedCatalog ? (report.release.authenticatedCatalog.idSetMatchesConfig ? "matches declaration" : "DIFFERS from declaration") : "not measured"));
  push();
  push("[Checks]");
  for (const check of report.checks) push(`${check.ok ? "PASS" : "FAIL"}  ${check.id}  ${check.detail}`);
  if (report.notes.length) {
    push();
    push("[Notes]");
    for (const note of report.notes) push(`- ${note}`);
  }
  push();
  push("[Pipeline Result]");
  push(line("First Failed Stage", report.firstFailedStage ?? "none"));
  push(line("Result", report.result));
  return out.join("\n") + "\n";
}

const invoked = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invoked) {
  const argv = process.argv.slice(2);
  const deep = argv.includes("--deep");
  const check = argv.includes("--check");
  const writeArg = argv.find((arg) => arg.startsWith("--write="));
  const rootArg = argv.find((arg) => arg.startsWith("--root="));
  try {
    const report = diagnoseMmeCatalog({ deep, ...(rootArg ? { root: rootArg.slice("--root=".length) } : {}) });
    const text = renderMmeCatalogDiagnostics(report);
    process.stdout.write(text);
    if (writeArg) {
      const target = path.resolve(writeArg.slice("--write=".length));
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, text);
      process.stdout.write(`\nWritten: ${target}\n`);
    }
    if (check && report.result !== "PASS") process.exitCode = 1;
  } catch (error) {
    console.error(error.stack || error);
    process.exitCode = 2;
  }
}
