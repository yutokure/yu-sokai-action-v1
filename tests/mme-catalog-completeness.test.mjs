import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";
import { diagnoseMmeCatalog, renderMmeCatalogDiagnostics } from "../tools/mme-catalog-completeness.mjs";

const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
const ids = (category, count) => Array.from({ length: count }, (_, index) => `mme-${category}-${String(index + 1).padStart(2, "0")}`);

function fixtureRoot(t, { expectedIds, productIds, declaredCatalogSha = null, sealedCatalogSha = null, sealedBuildId = "b".repeat(64), declaredBuildId = "b".repeat(64), duplicate = null, extraIds = [] }) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "mme-catalog-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const worlds = [...productIds, ...extraIds, ...(duplicate ? [duplicate] : [])].map((id) => ({
    profile: { logicalWorldId: id, category: { id: `T${id.slice(4, 6)}`, nameJa: null } }, artifact: {}, selectionPlan: {}
  }));
  const productBytes = Buffer.from(JSON.stringify({ schemaVersion: "mme-distribution-catalog-v1", dependencyHistory: [], packageVersions: {}, worlds }), "utf8");
  fs.writeFileSync(path.join(root, "product.json"), productBytes);
  // F-1 (v1.1.2): the shipped runtime artifact is the compressed catalog, so the
  // seal records the gzip bytes and the diagnostic derives the expanded identity
  // by expanding them. product.json remains the expanded build/audit product.
  const packedBytes = gzipSync(productBytes);
  fs.writeFileSync(path.join(root, "product.json.gz"), packedBytes);
  const config = {
    schemaVersion: "mme-g16-managed-distribution-v1",
    worlds: expectedIds.length,
    logicalWorldIds: expectedIds,
    catalogSha256: declaredCatalogSha ?? sha256(productBytes),
    runtimeBuildId: declaredBuildId,
    packages: []
  };
  fs.writeFileSync(path.join(root, "config.json"), JSON.stringify(config, null, 2));
  fs.writeFileSync(path.join(root, "runtime-release.json"), JSON.stringify({
    schemaVersion: 1,
    buildId: sealedBuildId,
    files: { "product.json.gz": sealedCatalogSha ?? sha256(packedBytes) },
    sizes: { "product.json.gz": packedBytes.length }
  }, null, 2));
  return root;
}

function diagnose(root, extra = {}) {
  return diagnoseMmeCatalog({
    root,
    configPath: "config.json",
    manifestPath: "manifest.json",
    releaseCatalogPath: "catalog.json.gz",
    productCatalogPath: "product.json",
    runtimeCatalogPath: "product.json.gz",
    runtimeReleasePath: "runtime-release.json",
    labelsPath: "labels.json",
    ...extra
  });
}

test("a complete catalog passes every check and reports the measured set", (t) => {
  const expected = [...ids("01", 6), ...ids("02", 6)];
  const root = fixtureRoot(t, { expectedIds: expected, productIds: expected });
  const report = diagnose(root);
  assert.equal(report.result, "PASS");
  assert.equal(report.missing.count, 0);
  assert.equal(report.measured.worlds, 12, "measured count comes from the catalog, not from the expectation");
  assert.equal(report.expected.logicalWorldIds, 12);
  assert.equal(report.fallback.used, false);
  assert.equal(report.firstFailedStage, null);
});

test("a missing category fails at staging and is reported per category with its MOD", (t) => {
  const expected = [...ids("01", 6), ...ids("02", 6)];
  const root = fixtureRoot(t, { expectedIds: expected, productIds: ids("01", 6) });
  const report = diagnose(root);
  assert.equal(report.result, "FAIL");
  assert.equal(report.missing.count, 6);
  assert.deepEqual(report.missing.ids, ids("02", 6));
  assert.match(report.firstFailedStage, /staging/);
  const t02 = report.categories.measured.find((row) => row.category === "T02");
  assert.equal(t02, undefined, "an absent category has no measured row");
  const expectedT02 = report.categories.expected.find((row) => row.category === "T02");
  assert.equal(expectedT02.ids.length, 6);
  const text = renderMmeCatalogDiagnostics(report);
  assert.match(text, /Category: T02 .*Expected: 6 {2,}Actual: 0 {2,}Missing: 6/);
  assert.match(text, /Source MOD: mega-mega-expansion-t02/);
  assert.match(text, /Result: +FAIL/);
});

test("a duplicate logical World ID fails even when the expected set is covered", (t) => {
  const expected = ids("01", 6);
  const root = fixtureRoot(t, { expectedIds: expected, productIds: expected, duplicate: expected[0] });
  const report = diagnose(root);
  assert.equal(report.result, "FAIL");
  assert.deepEqual(report.measured.duplicateWorldIds, [{ id: "mme-01-01", count: 2 }]);
  assert.equal(report.measured.worlds, 7);
  assert.equal(report.missing.count, 0);
  assert.ok(report.checks.some((check) => check.id === "no-duplicate-world-ids" && check.ok === false));
});

test("an undeclared World fails instead of being silently accepted", (t) => {
  const expected = ids("01", 6);
  const root = fixtureRoot(t, { expectedIds: expected, productIds: expected, extraIds: ["mme-99-01"] });
  const report = diagnose(root);
  assert.equal(report.result, "FAIL");
  assert.deepEqual(report.extra.ids, ["mme-99-01"]);
  assert.ok(report.checks.some((check) => check.id === "no-extra-world-ids" && check.ok === false));
});

test("a sealed build derived from a different catalog fails and records the fallback signals", (t) => {
  const expected = ids("01", 6);
  const root = fixtureRoot(t, {
    expectedIds: expected,
    productIds: expected,
    declaredCatalogSha: "a".repeat(64),
    sealedBuildId: "c".repeat(64),
    declaredBuildId: "d".repeat(64)
  });
  const report = diagnose(root);
  // The declared catalog SHA no longer matches the shipped file; the sealed one does.
  assert.equal(report.result, "FAIL");
  assert.equal(report.fallback.used, true);
  assert.match(report.fallback.signals.join(" "), /sealed catalog differs from the declared catalog/);
  assert.match(report.fallback.signals.join(" "), /sealed runtime build ID differs/);
  const text = renderMmeCatalogDiagnostics(report);
  assert.match(text, /Fallback Used: +yes:/);
});

test("deep release authentication is reported as not measured when it is not requested", (t) => {
  const expected = ids("01", 6);
  const root = fixtureRoot(t, { expectedIds: expected, productIds: expected });
  const report = diagnose(root, { deep: false });
  assert.equal(report.release.authenticatedCatalog, null);
  assert.ok(report.notes.some((note) => /not measured/.test(note)));
  const text = renderMmeCatalogDiagnostics(report);
  assert.match(text, /Authenticated Worlds: +not measured/);
});

test("the rendered report always separates expected, measured and unmeasured values", (t) => {
  const expected = [...ids("01", 6), ...ids("02", 6)];
  const root = fixtureRoot(t, { expectedIds: expected, productIds: ids("01", 6) });
  const text = renderMmeCatalogDiagnostics(diagnose(root), { appVersion: "1.1.1", buildId: "a".repeat(64) });
  for (const heading of ["[MME Catalog Diagnostics]", "[Category Summary]", "[Missing World Details]", "[Pipeline Result]"]) {
    assert.ok(text.includes(heading), `report is missing ${heading}`);
  }
  assert.match(text, /App Version: +1\.1\.1/);
  assert.match(text, /Source Worlds \(measured\): 6/);
  assert.match(text, /Expected Worlds: +12/);
  assert.match(text, /First Failed Stage: +\S/);
  // Unmeasured platform facts must never be presented as measurements.
  assert.match(text, /Authenticated Worlds: +not measured/);
});

// ---------------------------------------------------------------------------
// Issue #7 additions: the report is only PASS when the shipped catalog, its
// authenticated original and the sealed build identity all agree.
// ---------------------------------------------------------------------------

function addAuthenticatedOriginal(root, { packageVersions = null } = {}) {
  const productBytes = fs.readFileSync(path.join(root, "product.json"));
  const product = JSON.parse(productBytes.toString("utf8"));
  if (packageVersions) product.packageVersions = packageVersions;
  const catalogBytes = packageVersions ? Buffer.from(JSON.stringify(product), "utf8") : productBytes;
  fs.mkdirSync(path.join(root, "archives"), { recursive: true });
  const packed = gzipSync(catalogBytes);
  fs.writeFileSync(path.join(root, "archives", "catalog.json.gz"), packed);
  const manifest = {
    schemaVersion: "mme-v1-distribution-inputs",
    releaseId: "r".repeat(64),
    files: [{
      path: "catalog.json",
      bytes: catalogBytes.length,
      sha256: sha256(catalogBytes),
      source: { format: "gzip", file: "archives/catalog.json.gz", sha256: sha256(packed) }
    }]
  };
  const manifestBytes = Buffer.from(JSON.stringify(manifest, null, 2), "utf8");
  fs.writeFileSync(path.join(root, "manifest.json"), manifestBytes);
  const configPath = path.join(root, "config.json");
  const config = JSON.parse(fs.readFileSync(configPath, "utf8"));
  config.manifestSha256 = sha256(manifestBytes);
  config.releaseId = manifest.releaseId;
  fs.writeFileSync(configPath, JSON.stringify(config, null, 2));
  return { catalogBytes, manifest };
}

test("a complete catalog with an authentic original and a matching seal passes every check", (t) => {
  const expected = [...ids("01", 6), ...ids("02", 6)];
  const root = fixtureRoot(t, { expectedIds: expected, productIds: expected });
  addAuthenticatedOriginal(root);
  const report = diagnose(root, { deep: true });
  assert.equal(report.result, "PASS", report.checks.filter((check) => !check.ok).map((check) => `${check.id}: ${check.detail}`).join("; "));
  assert.equal(report.release.authenticatedCatalog.worlds, 12);
  assert.equal(report.firstFailedStage, null);
});

test("a sealed build ID that is not the declared managed build ID fails at the seal", (t) => {
  const expected = ids("01", 6);
  const root = fixtureRoot(t, {
    expectedIds: expected,
    productIds: expected,
    sealedBuildId: "c".repeat(64),
    declaredBuildId: "d".repeat(64)
  });
  const report = diagnose(root);
  const check = report.checks.find((row) => row.id === "sealed-build-id-is-declared-build-id");
  assert.equal(check.ok, false);
  assert.equal(report.result, "FAIL");
  assert.match(report.firstFailedStage, /S4 runtime seal \(sealed build ID/);
});

test("per-category World counts are compared even when the total matches", (t) => {
  const expected = [...ids("01", 6), ...ids("02", 6)];
  const productIds = [...ids("01", 5), ...ids("02", 5), "mme-03-01", "mme-03-02"];
  const root = fixtureRoot(t, { expectedIds: expected, productIds });
  const report = diagnose(root);
  const check = report.checks.find((row) => row.id === "category-world-counts");
  assert.equal(check.ok, false);
  assert.match(check.detail, /T01: 5 != 6/);
  assert.match(check.detail, /T02: 5 != 6/);
  // An undeclared category is rejected by the World ID set check, not silently
  // folded into the per-category counts.
  assert.equal(report.checks.find((row) => row.id === "no-extra-world-ids").ok, false);
});

test("a package version that differs from the authenticated original is reported", (t) => {
  const expected = ids("01", 6);
  const root = fixtureRoot(t, { expectedIds: expected, productIds: expected });
  addAuthenticatedOriginal(root, { packageVersions: { "mega-mega-expansion-t01": "9.9.9" } });
  const report = diagnose(root, { deep: true });
  const check = report.checks.find((row) => row.id === "package-versions-match");
  assert.equal(check.ok, false);
  assert.match(check.detail, /mega-mega-expansion-t01: absent/);
  assert.equal(report.result, "FAIL");
});
test("a catalog that no longer matches the declared bytes fails even when the seal record is current", (t) => {
  const expected = ids("01", 6);
  const root = fixtureRoot(t, { expectedIds: expected, productIds: expected });
  // Rewrite the shipped bytes after the seal was recorded: the IDs, categories
  // and packages still agree, so only the byte comparison can catch this.
  const productPath = path.join(root, "product.json");
  const document = JSON.parse(fs.readFileSync(productPath, "utf8"));
  document.worlds[0].artifact = { tampered: true };
  fs.writeFileSync(productPath, Buffer.from(JSON.stringify(document), "utf8"));
  const report = diagnose(root);
  const check = report.checks.find((row) => row.id === "shipped-catalog-is-declared-catalog");
  assert.equal(check.ok, false);
  assert.match(check.detail, /^shipped [a-f0-9]{64} != declared [a-f0-9]{64}$/);
  assert.equal(report.result, "FAIL");
});