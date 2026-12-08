// The canonical bundled MOD / frontend build pipeline (Manual Batch root fix,
// Gate R-B.7, R-B.8, R-B.9).
//
//   MOD package build
//     -> authenticated restore of the managed MME packages (DSR-01/02; the
//        distributed originals are restored, never regenerated)
//     -> strict audit (inspectYuActionMod3, dependency closure, integrity,
//        warnings, media profile)
//     -> bundled catalog (assets/bundled-mods-index.json, versioned)
//     -> expanded resource tree (tauri-resources/bundled-mods)
//     -> resource audit (1:1 with the catalog, per-file size + sha256,
//        Android path/case safety, no frontendDist payload copy)
//     -> frontend stage (tauri-dist)
//
// src-tauri/tauri.conf.json runs this as beforeDevCommand and
// beforeBuildCommand, so a release build can never ship a stale dist/ or a
// stale resource tree. It never invokes the Tauri CLI itself, which is what
// keeps a Tauri build from recursing (R-B.8): the CLI calls this script, this
// script calls the pack builders and the staging step, and then the CLI bundles
// whatever the pipeline produced.
//
// Usage:
//   node tools/prepare-tauri-build.mjs           # release: rebuild packages
//   node tools/prepare-tauri-build.mjs --dev     # dev: reuse verified outputs
//   node tools/prepare-tauri-build.mjs --skip-packages
//   node tools/prepare-tauri-build.mjs --target=windows|android|all  (default all; android skips only the Windows frontend stage)
import path from "node:path";
import { fileURLToPath } from "node:url";
import { rm } from "node:fs/promises";
import { auditBundledResources, expandBundledResources, loadCanonicalIndex } from "./build-bundled-resources.mjs";
import { auditBundledDistribution, BUNDLED_DIST_OUTPUT_DIRS, buildBundledIndex } from "./bundled-mods.mjs";
import { auditOfficialPackageFreshness } from "./fantasy-realms/pf04-package-freshness.mjs";
import { auditWindowsFrontendDistribution } from "./lib/bundled-resources.mjs";
import { auditAndroidBundled } from "./android-bundled-harness.mjs";
import { stageTauriDist, stageWindowsFrontendDist } from "./stage-tauri-dist.mjs";
import { assertRuntimeReleaseFresh, assertRuntimeReleaseTree, writeRuntimeRelease } from "./runtime-release.mjs";
import { auditRuntimeDistribution } from "./runtime-distribution-audit.mjs";
import { stageProductCatalog } from "./mme-g16/distribution-authority.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");

// Re-export the scanner's authority for existing callers/tests. Unknown dist
// directories are not touched because they may belong to another workflow.
export { BUNDLED_DIST_OUTPUT_DIRS };

export function shouldCleanBundledPackageOutputs({ dev = false, skipPackages = false } = {}) {
  return !dev && !skipPackages;
}

export async function cleanBundledPackageOutputs({ root = ROOT, remove = rm } = {}) {
  const removed = [];
  for (const directory of BUNDLED_DIST_OUTPUT_DIRS) {
    const target = path.join(root, "dist", directory);
    await remove(target, { recursive: true, force: true });
    removed.push(path.relative(root, target).replaceAll("\\", "/"));
  }
  return removed;
}

// The package-builder sequence. It is exported so the release ordering can be
// tested without running the heavy builders: the managed MME restore MUST stay
// the last step, because it is the only producer of the 28 managed packages and
// must run after the cleanup and after the builders that own the host packages
// it verifies (4 duplicated ids) have produced their files.
export function bundledPackageBuildSteps({ root = ROOT, log = () => {} } = {}) {
  return [
    ["fantasy-realms packages", async () => {
      await (await import("./fantasy-realms/build-packages.mjs")).buildAvailablePackages();
      await (await import("./fantasy-realms/build-bundled-compatibility.mjs")).buildFantasyBundledCompatibility();
    }],
    ["core visual showcase", async () => (await import("./core-visuals/build-showcase.mjs")).buildCoreVisualShowcase()],
    ["worldgen biomes", async () => (await import("./worldgen-biomes.mjs")).buildWorldgenBiomes()],
    ["worldgen research algorithms", async () => (await import("./worldgen45-research-pack.mjs")).buildResearchPack()],
    ["worldgen45 showcase", async () => {
      const { buildGateNPackage } = await import("./worldgen45-gate-n-pack.mjs");
      await buildGateNPackage({ write: true });
    }],
    ["standard tiles library", async () => {
      const { buildStandardTilesDistribution } = await import("./standard-tiles-distribution.mjs");
      await buildStandardTilesDistribution();
    }],
    ["fixed map 200 packages", async () => (await import("./fixed-map-200/build-distribution.mjs")).buildFixedMap200Packages()],
    // v1.1 DSR-01/02: the managed MME packages are restored from the
    // authenticated distributed originals (never regenerated) after every
    // builder ran, so they are present when buildBundledIndex() scans dist/.
    ["managed MME packages (authenticated restore)", async () => {
      const { restoreBundledManagedPackages } = await import("./mme-g16/restore-bundled-packages.mjs");
      return restoreBundledManagedPackages({ root, log });
    }]
  ];
}

export async function buildModPackages({ root = ROOT, log = () => {}, steps = null } = {}) {
  for (const [name, run] of steps || bundledPackageBuildSteps({ root, log })) {
    log("MOD packages: " + name);
    await run();
  }
}

// Dev reuse: keep the existing dist artifacts only when they are exactly the
// artifacts the versioned catalog recorded (size and sha256), so a stale or
// hand-edited package is always rebuilt instead of being shipped.
export async function packagesMatchCatalog({ root, index, freshnessCheck = auditOfficialPackageFreshness }) {
  const { createHash } = await import("node:crypto");
  const { readFile } = await import("node:fs/promises");
  for (const pack of index.packs) {
    if (typeof pack.file !== "string" || !pack.file.startsWith("dist/")) return false;
    let bytes = null;
    try {
      bytes = await readFile(path.join(root, ...pack.file.split("/")));
    } catch {
      return false;
    }
    if (pack.bytes && bytes.length !== pack.bytes) return false;
    if (pack.sha256 && createHash("sha256").update(bytes).digest("hex") !== String(pack.sha256).toLowerCase()) return false;
  }
  // Catalog/archive agreement alone can bless an old pair. These checks run
  // only during build preparation and compare official package JSON against
  // the current generated trees plus the approved atlas hashes.
  const freshness = await freshnessCheck({ root });
  return freshness.status === "PASS";
}

export const BUNDLED_BUILD_TARGETS = Object.freeze(["all", "windows", "android"]);

export function parseBundledBuildTarget(argv = process.argv.slice(2)) {
  let target = "all";
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--target" && index + 1 < argv.length) target = argv[index + 1];
    else if (arg.startsWith("--target=")) target = arg.slice("--target=".length);
  }
  if (!BUNDLED_BUILD_TARGETS.includes(target)) throw new Error("unknown --target (expected all|windows|android): " + target);
  return target;
}

export async function stageRuntimeFrontend({ root = ROOT, stage = stageTauriDist, log = () => {}, requireDeclaredBuildId = false } = {}) {
  const written = await writeRuntimeRelease({ root, requireCatalogAuthority: true });
  if (written.catalogAuthority !== "verified") {
    throw new Error(`the frontend catalog was not authenticated against the managed distribution (status: ${written.catalogAuthority})`);
  }
  // Release builds only: fail here, with the declared value named, instead of
  // after both frontend trees are staged. A runtime-source change that is not
  // the declared build must never be published as the managed release. Dev
  // builds intentionally allow a working tree that is ahead of the pin.
  if (requireDeclaredBuildId && written.declaredRuntimeBuildId && written.buildId !== written.declaredRuntimeBuildId) {
    throw new Error(`runtime build ID ${written.buildId} is not the declared managed build ID ${written.declaredRuntimeBuildId}; `
      + "the authenticated catalog is current but the runtime sources differ from the declared release");
  }
  const fresh = await assertRuntimeReleaseFresh({ root });
  if (written.buildId !== fresh.buildId) throw new Error("runtimeBuildId changed between generation and freshness check");
  const stageResult = await stage({ root, log });
  const stagedIdentity = await assertRuntimeReleaseTree({
    root: path.join(root, "tauri-dist"),
    expectedBuildId: fresh.buildId
  });
  return { ...stageResult, runtimeBuildId: stagedIdentity.buildId, catalogAuthority: written.catalogAuthority };
}

export async function runReleaseRuntimeAudit({ root = ROOT, target = "all", dev = false, audit = auditRuntimeDistribution } = {}) {
  if (dev) return null;
  const report = await audit({ root, target });
  if (!report?.ok) {
    const findings = Array.isArray(report?.errors) ? report.errors.join("; ") : "runtime audit failed";
    throw new Error(`complete runtime distribution audit failed; refusing to build: ${findings}`);
  }
  return report;
}

export async function prepareTauriBuild({
  root = ROOT,
  dev = false,
  skipPackages = false,
  target = "all",
  log = () => {},
  runtimeAudit = auditRuntimeDistribution
} = {}) {
  if (!BUNDLED_BUILD_TARGETS.includes(target)) throw new Error("unknown target (expected all|windows|android): " + target);
  const buildWindowsFrontend = target === "all" || target === "windows";
  const startedAt = Date.now();

  // Issue #7: the shipped MME catalog is an expanded build product of the
  // authenticated gzip original, never a tracked file that can silently keep an
  // older World set. Staging is idempotent and verifies the compressed original,
  // the declared SHA-256 and the declared World ID set before anything else runs.
  log("distribution catalog: authenticate and stage");
  const catalogStage = await stageProductCatalog({ root, log });

  if (shouldCleanBundledPackageOutputs({ dev, skipPackages })) {
    const cleaned = await cleanBundledPackageOutputs({ root });
    log("MOD packages: cleaned owned outputs (" + cleaned.length + " directories)");
  }
  if (!skipPackages) {
    const catalog = await loadCanonicalIndex({ root }).catch(() => null);
    if (dev && catalog && await packagesMatchCatalog({ root, index: catalog.index })) {
      log("MOD packages reused: dist/ matches the recorded catalog");
    } else {
      await buildModPackages({ log });
    }
  }

  log("bundled catalog: strict verification");
  const index = await buildBundledIndex();

  // Gate R-D.6 (R-B completion): the expanded resource tree is a build output,
  // so it is produced before the distribution audit reads it. A clean checkout
  // has no tauri-resources tree yet, and auditing first would fail the release
  // build in the step before the one that creates what it audits. The audit
  // keeps its strength either way: it now verifies the tree this run produced
  // (or the tree dev reuse just proved current) instead of a leftover one.
  log("bundled resources: expand");
  const expansion = await expandBundledResources({ root, reuse: dev, log });

  log("bundled catalog: distribution audit");
  const audit = await auditBundledDistribution();
  if (!audit.ok) {
    for (const finding of audit.errors) console.error("bundled audit: " + finding);
    throw new Error("bundled MOD distribution audit failed; refusing to build (see errors above)");
  }

  // Stage after the canonical index is finalized and before the resource audit
  // reads frontendDist. This prevents a previous run's bootstrap index from
  // being mistaken for the current release catalog.
  log("frontend: stage tauri-dist");
  log("runtime release: generate and check");
  const stage = await stageRuntimeFrontend({ root, log, requireDeclaredBuildId: !dev });
  log(`runtime release: ${stage.runtimeBuildId}`);

  log("bundled resources: audit");
  const resourceAudit = await auditBundledResources({ root, verifyHashes: true });
  if (!resourceAudit.ok) {
    for (const finding of resourceAudit.errors) console.error("resource audit: " + finding);
    throw new Error("bundled resource audit failed; refusing to build (see errors above)");
  }

  // Gate BR-X Phase D: the Android structural proof runs on every target
  // (it audits the shared tree, the effective Android config ownership and
  // the APK path safety, without needing a device). The APK runtime half
  // stays a hardware check; the harness labels that itself.
  log("android: structural audit");
  const androidStructural = await auditAndroidBundled({ root });
  if (!androidStructural.ok) {
    for (const finding of androidStructural.errors) console.error("android audit: " + finding);
    throw new Error("Android structural audit failed; refusing to build (see errors above)");
  }

  // Gate BR-X Phase C: the Windows single-EXE frontend is staged from the
  // just-audited normal stage plus the canonical expanded tree, then audited
  // itself. Android targets skip only this step (they ship the resource tree
  // through bundle.resources instead).
  let windowsStage = null;
  if (buildWindowsFrontend) {
    log("frontend: stage tauri-dist-windows");
    windowsStage = await stageWindowsFrontendDist({ root, log });
    const windowsIdentity = await assertRuntimeReleaseTree({
      root: path.join(root, "tauri-dist-windows"),
      expectedBuildId: stage.runtimeBuildId
    });
    windowsStage = { ...windowsStage, runtimeBuildId: windowsIdentity.buildId };
    log("windows frontend: audit");
    const { text: canonicalIndexText, index: canonicalIndex } = await loadCanonicalIndex({ root });
    const windowsAudit = await auditWindowsFrontendDistribution({ root, index: canonicalIndex, canonicalIndexText, verifyHashes: true });
    if (!windowsAudit.ok) {
      for (const finding of windowsAudit.errors) console.error("windows audit: " + finding);
      throw new Error("Windows frontend audit failed; refusing to build (see errors above)");
    }
    windowsStage = { ...windowsStage, payloadFiles: windowsAudit.counts.payloadFiles, verifiedBytes: windowsAudit.counts.verifiedBytes };
  }

  // This is the formal release barrier: every target frontend and resource
  // stage exists before the full audit inspects the selected platform set.
  log("runtime: complete distribution audit");
  const runtimeAuditReport = await runReleaseRuntimeAudit({ root, target, dev, audit: runtimeAudit });

  return {
    schemaVersion: 1,
    ok: true,
    dev,
    target,
    durationMs: Date.now() - startedAt,
    mmeCatalog: catalogStage,
    catalog: { packs: index.packs.length, modSetHash: audit.modSetHash },
    resources: {
      tree: expansion.tree,
      packs: expansion.packs,
      files: expansion.files,
      reused: expansion.reused === true,
      bytes: expansion.bytes
    },
    resourceAudit: {
      files: resourceAudit.resourceTree.resourceFiles,
      verifiedBytes: resourceAudit.resourceTree.verifiedBytes
    },
    frontend: { files: stage.files, bytes: stage.bytes, payloadFiles: resourceAudit.frontendDist.payloadFiles, runtimeBuildId: stage.runtimeBuildId, catalogAuthority: stage.catalogAuthority },
    runtimeAudit: runtimeAuditReport,
    androidStructural: { packs: androidStructural.checks.indexEntries, resourcePaths: androidStructural.checks.resourcePaths, scope: androidStructural.scope, runtimeTransport: androidStructural.runtimeTransport },
    windowsFrontend: windowsStage === null
      ? { built: false }
      : { built: true, files: windowsStage.files, bytes: windowsStage.bytes, payloadFiles: windowsStage.payloadFiles, verifiedBytes: windowsStage.verifiedBytes, runtimeBuildId: windowsStage.runtimeBuildId }
  };
}

const invoked = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invoked) {
  const report = await prepareTauriBuild({
    dev: process.argv.includes("--dev"),
    skipPackages: process.argv.includes("--skip-packages"),
    target: parseBundledBuildTarget(),
    log: process.argv.includes("--quiet") ? () => {} : message => console.log(message)
  });
  console.log(JSON.stringify(report, null, 2));
}
