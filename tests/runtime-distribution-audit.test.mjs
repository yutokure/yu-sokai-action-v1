import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { auditRuntimeDistribution } from "../tools/runtime-distribution-audit.mjs";
import { auditBundledDistribution, diffBundledCatalog } from "../tools/bundled-mods.mjs";
import { compareGeneratedJsonWithPackage } from "../tools/fantasy-realms/pf04-package-freshness.mjs";
import { writeRuntimeRelease } from "../tools/runtime-release.mjs";
import {
  createStaleRuntimeError,
  getRuntimeBuildInfo,
  isStaleRuntimeError
} from "../src/runtime-provenance.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

async function withTempDirectory(run) {
  const directory = await mkdtemp(path.join(tmpdir(), "yu-runtime-distribution-"));
  try {
    return await run(directory);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

async function makeRuntimeRoot(root) {
  for (const directory of ["src/mods3", "schemas/mod3", "legacy-dungeontypes", "assets"]) {
    await mkdir(path.join(root, directory), { recursive: true });
  }
  const files = {
    "index.html": "<!doctype html>\n",
    "styles.css": "body {}\n",
    "manifest.webmanifest": "{}\n",
    "assets/hero-directional.json": "{}\n",
    "assets/blockdata.json": "{}\n",
    "assets/bundled-mods-index.json": "{\"schemaVersion\":1,\"packs\":[]}\n",
    "assets/characters-alpha.png": "fixture characters\n",
    "assets/hero-directional.png": "fixture directional\n",
    "assets/hero-directional-gold.png": "fixture directional gold\n",
    "assets/hero-portrait-normal.png": "fixture normal portrait\n",
    "assets/hero-portrait-awakened.png": "fixture awakened portrait\n",
    "assets/hero-weapon-sword.png": "fixture sword\n",
    "assets/hero-weapon-gun.png": "fixture gun\n",
    "assets/tiles-atlas.png": "fixture tile atlas\n",
    "assets/icon.svg": "<svg></svg>\n",
    "assets/audio/se/se-attack-hit.wav": "fixture attack sound\n",
    "assets/audio/se/se-enemy-defeat.ogg": "fixture defeat sound\n",
    "assets/audio/se/se-level-up.ogg": "fixture level sound\n",
    "assets/audio/se/se-enemy-clear.ogg": "fixture clear sound\n",
    "assets/audio/se/se-ui-confirm.ogg": "fixture confirm sound\n",
    "assets/audio/se/se-player-death.wav": "fixture death sound\n",
    "assets/audio/se/se-footstep.wav": "fixture step sound\n",
    "assets/audio/se/se-health-recover.wav": "fixture recover sound\n",
    "src/mods3/validation.js": "export const validationFixture = 1;\n",
    "schemas/mod3/resources.schema.json": "{\"$defs\":{}}\n",
    "legacy-dungeontypes/manifest.json.js": "export default {};\n",
    "sw.template.js": await readFile(path.join(ROOT, "sw.template.js"), "utf8")
  };
  for (const [relative, content] of Object.entries(files)) {
    const target = path.join(root, ...relative.split("/"));
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, content, "utf8");
  }
}

test("runtime distribution audit fails when generated runtime release metadata is stale", async () => {
  await withTempDirectory(async root => {
    await makeRuntimeRoot(root);
    await writeRuntimeRelease({ root });
    await writeFile(path.join(root, "src", "mods3", "validation.js"), "export const validationFixture = 2;\n");

    const report = await auditRuntimeDistribution({ root });
    assert.equal(report.ok, false);
    assert.equal(report.checks.runtimeRelease.ok, false);
    assert.match(report.checks.runtimeRelease.error, /stale/i);
  });
});

test("bundled distribution audit identifies a stale catalog entry", async () => {
  const indexPack = {
    id: "fantasy-sunlands",
    version: "1.1.0",
    file: "dist/fantasy-realms/fantasy-sunlands.yuactionmod",
    bytes: 123,
    sha256: "a".repeat(64)
  };
  const distRow = { ...indexPack, bytes: 124, sha256: "b".repeat(64) };
  const diff = diffBundledCatalog([indexPack], [distRow], [distRow]);
  assert.deepEqual(diff.missingFromDist, []);
  assert.deepEqual(diff.missingFromIndex, []);
  assert.ok(diff.drifts.some(finding => /byte size drift/u.test(finding)));
  assert.ok(diff.drifts.some(finding => /sha256 drift/u.test(finding)));

  await withTempDirectory(async root => {
    await mkdir(path.join(root, "assets"), { recursive: true });
    await writeFile(path.join(root, "assets", "bundled-mods-index.json"), JSON.stringify({
      schemaVersion: 1,
      packs: [indexPack]
    }));
    const report = await auditBundledDistribution({ root });
    assert.equal(report.ok, false);
    assert.equal(report.checks.catalogConsistent, false);
    assert.ok(report.errors.some(finding => /index entry missing from dist/u.test(finding)));
  });
});

test("PF-04 package freshness rejects stale generated dist materials", async () => {
  await withTempDirectory(async root => {
    const generatedRoot = path.join(root, "generated", "fantasy-sunlands");
    await mkdir(path.join(generatedRoot, "visuals"), { recursive: true });
    await writeFile(
      path.join(generatedRoot, "visuals", "materials.json"),
      JSON.stringify([{ id: "materials", walls: [{ wallTextureTransform: "grid-mirror" }] }])
    );
    const staleArchive = {
      list: () => [{ name: "visuals/materials.json" }],
      read: async () => Buffer.from(JSON.stringify([{ id: "materials", walls: [] }]))
    };

    const report = await compareGeneratedJsonWithPackage({
      generatedRoot,
      generatedLabel: "generated/fantasy-sunlands",
      archive: staleArchive
    });
    assert.equal(report.status, "FAIL");
    assert.ok(report.discrepancies.some(row => row.reason === "content-mismatch"));
  });
});

test("runtime provenance detects server build mismatch and marks validation errors as STALE_RUNTIME", async () => {
  const loaded = "a".repeat(64);
  const server = "b".repeat(64);
  let requestUrl = null;
  let requestOptions = null;
  const info = await getRuntimeBuildInfo({
    runtimeBuildId: loaded,
    serviceWorkerBuildId: loaded,
    modSetHash: "modset-12345678",
    bundledCatalogGeneratedAt: "2026-09-27T22:14:30.023Z",
    baseUrl: "https://example.test/app/",
    now: () => 123,
    random: () => 0.5,
    fetchImpl: async (url, options) => {
      requestUrl = new URL(url);
      requestOptions = options;
      return { ok: true, json: async () => ({ schemaVersion: 1, buildId: server }) };
    }
  });

  assert.equal(requestUrl.pathname, "/app/__runtime");
  assert.ok(requestUrl.searchParams.get("_"));
  assert.equal(requestOptions.cache, "no-store");
  assert.equal(info.runtimeBuildId, loaded);
  assert.equal(info.serverRuntimeBuildId, server);
  assert.equal(info.serviceWorkerBuildId, loaded);
  assert.equal(info.modSetHash, "modset-12345678");
  assert.equal(info.bundledCatalogGeneratedAt, "2026-09-27T22:14:30.023Z");
  assert.equal(info.status, "STALE_RUNTIME");
  assert.equal(info.mismatch, true);
  const error = createStaleRuntimeError(info);
  assert.equal(error.code, "STALE_RUNTIME");
  assert.equal(isStaleRuntimeError(error), true);

  const pendingWorkerInfo = await getRuntimeBuildInfo({
    runtimeBuildId: loaded,
    serviceWorkerBuildId: loaded,
    pendingServiceWorkerBuildId: server,
    fetchImpl: async () => ({ ok: true, json: async () => ({ buildId: loaded }) })
  });
  assert.equal(pendingWorkerInfo.status, "STALE_RUNTIME");
  assert.equal(pendingWorkerInfo.mismatches.loadedVsPendingServiceWorker, true);
});

test("release audit validates current official packages, staged Tauri identity, and leaves approved atlas bytes unchanged", async () => {
  const atlasFiles = [];
  for (const entry of await readdir(path.join(ROOT, "generated", "fantasy-realms"), { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const atlas = path.join(ROOT, "generated", "fantasy-realms", entry.name, "assets", "tiles", "atlas.png");
    try {
      const bytes = await readFile(atlas);
      atlasFiles.push([atlas, createHash("sha256").update(bytes).digest("hex")]);
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }
  {
    const atlas = path.join(ROOT, "generated", "yu-standard-tiles", "assets", "tiles", "atlas.png");
    try {
      const bytes = await readFile(atlas);
      atlasFiles.push([atlas, createHash("sha256").update(bytes).digest("hex")]);
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }
  const report = await auditRuntimeDistribution({ root: ROOT });
  assert.equal(report.checks.officialMods.ok, true, report.checks.officialMods.error || report.checks.officialMods.report?.errors?.join("; "));
  assert.equal(report.checks.generatedFantasyAndStandardPackageFreshness.ok, true, report.checks.generatedFantasyAndStandardPackageFreshness.error || report.checks.generatedFantasyAndStandardPackageFreshness.report?.packages?.filter(row => row.status !== "PASS").map(row => row.key).join(", "));
  assert.equal(report.checks.standardTilesDistribution.ok, true, report.checks.standardTilesDistribution.error || report.checks.standardTilesDistribution.report?.errors?.join("; "));
  assert.equal(report.checks.expandedTauriBundledResources.ok, true, report.checks.expandedTauriBundledResources.error || report.checks.expandedTauriBundledResources.report?.errors?.join("; "));
  assert.equal(report.checks.tauriFrontendRuntimeBuildId.ok, true, report.checks.tauriFrontendRuntimeBuildId.error || report.checks.tauriFrontendRuntimeBuildId.report?.staged?.map(row => `${row.directory}:${row.buildId}`).join(", "));
  assert.equal(report.ok, true, report.errors.join("; "));
  for (const [atlas, expectedHash] of atlasFiles) {
    const bytes = await readFile(atlas);
    assert.equal(createHash("sha256").update(bytes).digest("hex"), expectedHash, path.relative(ROOT, atlas));
  }
});
