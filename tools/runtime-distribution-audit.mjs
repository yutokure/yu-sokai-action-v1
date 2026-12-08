import { access } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  assertRuntimeReleaseFresh,
  assertRuntimeReleaseTree,
  generateRuntimeRelease
} from "./runtime-release.mjs";
import { auditBundledDistribution } from "./bundled-mods.mjs";
import { auditOfficialPackageFreshness } from "./fantasy-realms/pf04-package-freshness.mjs";
import { auditStandardTilesDistribution } from "./standard-tiles-distribution.mjs";
import { auditBundledResources } from "./build-bundled-resources.mjs";
import { auditMod3SchemaParity } from "./mod3-schema-parity.mjs";
import { diagnoseMmeCatalog } from "./mme-catalog-completeness.mjs";
import { auditAssetResponseSizes } from "./asset-response-size-audit.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

async function capture(checks, name, run, passed) {
  try {
    const report = await run();
    const ok = passed(report);
    checks[name] = { ok, report };
  } catch (error) {
    checks[name] = { ok: false, error: String(error?.message || error) };
  }
  return checks[name];
}

export async function auditStagedFrontend(root, expectedBuildId, target = "all") {
  if (!new Set(["all", "windows", "android"]).has(target)) {
    throw new Error("runtime audit target must be all, windows, or android");
  }
  const requiredDirectories = target === "android" ? ["tauri-dist"] : ["tauri-dist", "tauri-dist-windows"];
  const staged = [];
  for (const directory of requiredDirectories) {
    const stagedRoot = path.join(root, directory);
    try {
      await access(stagedRoot);
    } catch (error) {
      throw new Error(`${directory} is missing; run node tools/prepare-tauri-build.mjs`);
    }
    staged.push({
      directory,
      ...(await assertRuntimeReleaseTree({ root: stagedRoot, expectedBuildId }))
    });
  }
  return { ok: true, staged };
}

export async function auditRuntimeDistribution({ root = ROOT, target = "all" } = {}) {
  root = path.resolve(root);
  if (!new Set(["all", "windows", "android"]).has(target)) {
    throw new Error("runtime audit target must be all, windows, or android");
  }
  const checks = {};
  let runtimeBuildId = null;
  let sourceError = null;
  try {
    runtimeBuildId = (await generateRuntimeRelease({ root })).buildId;
  } catch (error) {
    sourceError = String(error?.message || error);
  }

  const runtimeRelease = await capture(
    checks,
    "runtimeRelease",
    () => assertRuntimeReleaseFresh({ root }),
    () => true
  );
  if (runtimeBuildId === null && sourceError) runtimeRelease.ok = false;
  if (runtimeBuildId === null && sourceError) runtimeRelease.error = sourceError;

  await capture(
    checks,
    "schemaParity",
    () => auditMod3SchemaParity({ root }),
    report => report.ok === true
  );

  const officialMods = await capture(
    checks,
    "officialMods",
    () => auditBundledDistribution({ root }),
    report => report.ok === true
  );
  const bundledIndexOk = officialMods.report?.checks?.catalogConsistent === true;
  checks.bundledIndex = {
    ok: bundledIndexOk,
    report: officialMods.report
      ? {
        indexPresent: officialMods.report.checks.indexPresent === true,
        catalogConsistent: officialMods.report.checks.catalogConsistent === true,
        distFiles: officialMods.report.counts.distFiles,
        errors: officialMods.report.errors
      }
      : null,
    ...(officialMods.error ? { error: officialMods.error } : {})
  };

  await capture(
    checks,
    "generatedFantasyAndStandardPackageFreshness",
    () => auditOfficialPackageFreshness({ root }),
    report => report.status === "PASS"
  );

  await capture(
    checks,
    "standardTilesDistribution",
    () => auditStandardTilesDistribution({ root, writeReport: false }),
    report => report.ok === true
  );

  await capture(
    checks,
    "expandedTauriBundledResources",
    () => auditBundledResources({ root, verifyHashes: true }),
    report => report.ok === true
  );

  // Issue #7: the release barrier must prove the shipped catalog is the
  // declared one. The diagnostic derives every expectation from the managed
  // declaration and the authenticated gzip original, never from the shipped
  // file, so a self-consistent but incomplete catalog cannot pass here.
  await capture(
    checks,
    "mmeCatalogCompleteness",
    async () => {
      const report = diagnoseMmeCatalog({ root, deep: true });
      if (report.result !== "PASS") {
        const failed = report.checks.filter(check => !check.ok).map(check => `${check.id}: ${check.detail}`);
        throw new Error(`MME catalog completeness FAILED (first failed stage: ${report.firstFailedStage || "unknown"}): ${failed.join("; ")}`);
      }
      return report;
    },
    () => true
  );

  await capture(
    checks,
    "tauriFrontendRuntimeBuildId",
    () => auditStagedFrontend(root, runtimeBuildId, target),
    report => report.ok === true
  );

  // F-5 (v1.1.2): refuse to build while any single frontend response could not
  // be allocated as one Java byte[] on Android. Runs against the sealed source
  // manifest and the actually staged frontend trees.
  await capture(
    checks,
    "assetResponseSizes",
    async () => {
      const report = await auditAssetResponseSizes({
        root,
        trees: target === "android" ? ["tauri-dist"] : ["tauri-dist", "tauri-dist-windows"]
      });
      if (!report.ok) throw new Error(`asset response size audit FAILED: ${report.errors.join("; ")}`);
      return report;
    },
    () => true
  );

  const errors = Object.entries(checks)
    .filter(([, result]) => !result.ok)
    .map(([name, result]) => `${name}: ${result.error || result.report?.errors?.join("; ") || "audit failed"}`);
  return {
    schemaVersion: 1,
    ok: errors.length === 0,
    runtimeBuildId,
    sourceError,
    checks,
    errors
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const argv = process.argv.slice(2);
    let target = "all";
    for (let index = 0; index < argv.length; index += 1) {
      if (argv[index] === "--target" && argv[index + 1]) target = argv[++index];
      else if (argv[index].startsWith("--target=")) target = argv[index].slice("--target=".length);
      else throw new Error("Usage: node tools/runtime-distribution-audit.mjs [--target all|windows|android]");
    }
    const report = await auditRuntimeDistribution({ target });
    console.log(JSON.stringify(report, null, 2));
    if (!report.ok) process.exitCode = 1;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
