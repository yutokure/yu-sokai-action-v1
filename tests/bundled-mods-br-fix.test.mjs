import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile, stat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import {
  BUNDLED_BOOT_DEGRADED,
  BUNDLED_BOOT_READY,
  BUNDLED_BOOT_WEB_FALLBACK,
  BUNDLED_INDEX_COMMAND,
  BUNDLED_READ_COMMAND,
  createTauriBundledResourceReader,
  normalizeBundledResourcePath,
  resolveBundledResourceSource
} from "../src/mods3/bundled-resources.js";
import { MemoryMod3Repository, Mod3PackageManager } from "../src/mods3/package-store.js";
import { bundledPackFixture, minimalManifest, storedZip } from "./mod3-test-helpers.mjs";
import { cleanBundledPackageOutputs, BUNDLED_DIST_OUTPUT_DIRS, shouldCleanBundledPackageOutputs } from "../tools/prepare-tauri-build.mjs";
import { scanBundledDist, selectBundled } from "../tools/bundled-mods.mjs";

async function writeSyntheticMod(root, directory, manifest) {
  const archive = storedZip([["manifest.json", JSON.stringify(manifest)]], `${manifest.id}-${manifest.version}`);
  const bytes = new Uint8Array(await archive.arrayBuffer());
  const target = path.join(root, "dist", directory, `${manifest.id}-${manifest.version}.yuactionmod`);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, bytes);
}

test("BR-FIX canonical Tauri reader forwards one complete logical resource path", async () => {
  const calls = [];
  const reader = createTauriBundledResourceReader({
    invoke: async (command, args) => {
      calls.push({ command, args });
      return Uint8Array.of(1);
    }
  });
  const logical = "bundled-mods/fantasy-arcane/1.1.0/manifest.json";
  await reader(logical);
  assert.deepEqual(calls, [{ command: BUNDLED_READ_COMMAND, args: { path: logical } }]);
  assert.throws(() => normalizeBundledResourcePath("bundled-mods/bundled-mods/fantasy-arcane/1.1.0/manifest.json"), /論理パス/u);
  assert.throws(() => normalizeBundledResourcePath("fantasy-arcane/1.1.0/manifest.json"), /論理パス/u);
});

test("BR-FIX plain Web falls back when the expanded bundle is unavailable", async () => {
  let fetches = 0;
  const result = await resolveBundledResourceSource({
    fetchImpl: async () => {
      fetches += 1;
      throw new Error("must not fetch");
    }
  });
  assert.equal(result.status, BUNDLED_BOOT_WEB_FALLBACK);
  assert.equal(result.index, null);
  assert.equal(result.readFile, null);
  assert.equal(fetches, 1);
});

test("BR-CLOSE Tauri boot degrades malformed and empty indexes but accepts a valid non-empty catalog", async () => {
  const fixture = await bundledPackFixture({
    name: "br-close-valid-1.0.0",
    entries: [["manifest.json", { api: "3.0", kind: "map-visual", id: "br-close-valid", name: "BR Close", version: "1.0.0", author: "Test" }]]
  });
  const cases = [
    { value: { schemaVersion: 1, packs: "broken" }, status: BUNDLED_BOOT_DEGRADED },
    { value: { schemaVersion: 1, packs: [] }, status: BUNDLED_BOOT_DEGRADED },
    { value: { schemaVersion: 1, packs: [fixture.indexEntry] }, status: BUNDLED_BOOT_READY }
  ];
  for (const { value, status } of cases) {
    const result = await resolveBundledResourceSource({ invoke: async () => JSON.stringify(value) });
    assert.equal(result.status, status);
    assert.equal(result.requirement, "required");
    if (status === BUNDLED_BOOT_DEGRADED) {
      assert.equal(result.index, null);
      assert.equal(result.readFile, null);
      assert.match(String(result.error?.message), /構造|packs|at least one/u);
    } else {
      assert.deepEqual(result.index, value);
      assert.equal(result.error, null);
      assert.equal(typeof result.readFile, "function");
    }
  }
});

test("BR-FIX bundled resource quarantine promotes product health, while an explicit disable does not", async () => {
  const fixture = await bundledPackFixture({
    name: "br-fix-resource-failure-1.0.0",
    entries: [["manifest.json", { api: "3.0", kind: "map-visual", id: "br-fix-resource-failure", name: "BR Fix", version: "1.0.0", author: "Test" }]]
  });
  fixture.dropFile("manifest.json");
  const manager = new Mod3PackageManager(new MemoryMod3Repository());
  await manager.initialize({
    allowLarge: true,
    bundled: { index: { schemaVersion: 1, packs: [fixture.indexEntry] }, openArchive: fixture.openArchive }
  });
  const degraded = manager.bundledResourceHealth();
  assert.equal(degraded.expected, 1);
  assert.equal(degraded.bundledOwned, 1);
  assert.equal(degraded.quarantined, 1);
  assert.equal(degraded.resourceErrors.length, 1);
  assert.equal(degraded.degraded, true);

  const healthyFixture = await bundledPackFixture({
    name: "br-fix-resource-healthy-1.0.0",
    entries: [["manifest.json", { api: "3.0", kind: "map-visual", id: "br-fix-resource-healthy", name: "BR Fix", version: "1.0.0", author: "Test" }]]
  });
  const healthyManager = new Mod3PackageManager(new MemoryMod3Repository());
  await healthyManager.initialize({
    allowLarge: true,
    bundled: { index: { schemaVersion: 1, packs: [healthyFixture.indexEntry] }, openArchive: healthyFixture.openArchive }
  });
  await healthyManager.setEnabled(healthyFixture.key, false);
  assert.equal(healthyManager.bundledResourceHealth().degraded, false);
  manager.close();
  healthyManager.close();
});

test("BR-FIX release cleanup removes only owned dist output directories", async t => {
  const root = await mkdtemp(path.join(os.tmpdir(), "yu-sokai-br-fix-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(path.join(root, "dist", "unknown-workflow"), { recursive: true });
  await writeFile(path.join(root, "dist", "unknown-workflow", "keep.txt"), "keep");
  for (const directory of BUNDLED_DIST_OUTPUT_DIRS) {
    await mkdir(path.join(root, "dist", directory), { recursive: true });
    await writeFile(path.join(root, "dist", directory, "stale-9.9.9.yuactionmod"), "stale");
  }
  await cleanBundledPackageOutputs({ root });
  for (const directory of BUNDLED_DIST_OUTPUT_DIRS) {
    await assert.rejects(() => stat(path.join(root, "dist", directory)));
  }
  assert.equal(await stat(path.join(root, "dist", "unknown-workflow", "keep.txt")).then(() => true), true);
});

test("BR-CLOSE catalog scan ignores foreign roots and unknown foreign packs", async t => {
  const root = await mkdtemp(path.join(os.tmpdir(), "yu-sokai-br-close-scan-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const base = { api: "3.0", kind: "map-visual", name: "Synthetic", author: "Test" };
  await writeSyntheticMod(root, "worldgen-biomes", minimalManifest({ ...base, id: "WorldGen-Biomes", version: "0.3.0" }));
  await writeSyntheticMod(root, "worldgen-biomes", minimalManifest({ ...base, id: "WorldGen-Biomes", version: "0.2.0" }));
  await writeSyntheticMod(root, "old-experiment", minimalManifest({ ...base, id: "WorldGen-Biomes", version: "9.9.9" }));
  await writeSyntheticMod(root, "unknown-workflow", minimalManifest({ ...base, id: "completely-new-pack", version: "1.0.0" }));

  const rows = await scanBundledDist({ root });
  const { selected, stale } = selectBundled(rows);
  assert.deepEqual(selected.map(row => `${row.id}@${row.version}`), ["WorldGen-Biomes@0.3.0"]);
  assert.deepEqual(stale.map(row => row.version), ["0.2.0"]);
  assert.equal(rows.some(row => row.version === "9.9.9"), false);
  assert.equal(rows.some(row => row.id === "completely-new-pack"), false);
});

test("BR-CLOSE release skip-packages preserves outputs while normal release cleans them", () => {
  assert.equal(shouldCleanBundledPackageOutputs({ dev: false, skipPackages: false }), true);
  assert.equal(shouldCleanBundledPackageOutputs({ dev: false, skipPackages: true }), false);
  assert.equal(shouldCleanBundledPackageOutputs({ dev: true, skipPackages: false }), false);
  assert.equal(shouldCleanBundledPackageOutputs({ dev: true, skipPackages: true }), false);
});

test("BR-FIX index command remains a Tauri-only resource contract", () => {
  assert.equal(BUNDLED_INDEX_COMMAND, "bundled_mod_index");
});
