// Gate BR-X Phase D: bundled boot diagnostics (T23 + reason pins).
//
// A catalog failure (the index itself is unreachable or invalid) and a pack
// resource failure (the index loaded, but files under it did not) are
// distinct boot reasons with distinct manager-screen summaries. Details stay
// in the console and the exported MOD state; the screen shows one short line.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { t } from "../src/localization/index.js";
import "../src/localization/ja-runtime-ui.js";
import {
  BUNDLED_BOOT_DEGRADED,
  BUNDLED_BOOT_READY,
  BUNDLED_BOOT_REASON_CATALOG_INVALID,
  BUNDLED_BOOT_REASON_CATALOG_UNAVAILABLE,
  BUNDLED_BOOT_REASON_RESOURCE_INVALID,
  BUNDLED_BOOT_REASON_RESOURCE_UNAVAILABLE,
  BUNDLED_BOOT_WEB_FALLBACK,
  BUNDLED_INDEX_COMMAND,
  BUNDLED_INDEX_PATH,
  bundledBootStatusLine,
  classifyBundledResourceReason,
  resolveBundledResourceSource
} from "../src/mods3/bundled-resources.js";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");
const MAIN_SOURCE = await readFile(path.join(ROOT, "src", "main.js"), "utf8");

const androidNoEmbeddedFetch = async () => ({ ok: false, status: 404 });

test("an unreachable catalog reports catalog-unavailable", async () => {
  const boot = await resolveBundledResourceSource({
    fetchImpl: androidNoEmbeddedFetch,
    invoke: async () => { throw new Error("no resources directory"); }
  });
  assert.equal(boot.status, BUNDLED_BOOT_DEGRADED);
  assert.equal(boot.reason, BUNDLED_BOOT_REASON_CATALOG_UNAVAILABLE);
  assert.equal(boot.reason, "catalog-unavailable");
});

test("an invalid catalog reports catalog-invalid", async () => {
  for (const indexText of ["not json", JSON.stringify({ schemaVersion: 1, packs: "nope" }), JSON.stringify({ schemaVersion: 1, packs: [] })]) {
    const boot = await resolveBundledResourceSource({
      fetchImpl: androidNoEmbeddedFetch,
      invoke: async command => {
        assert.equal(command, BUNDLED_INDEX_COMMAND);
        return indexText;
      }
    });
    assert.equal(boot.status, BUNDLED_BOOT_DEGRADED, indexText);
    assert.equal(boot.reason, BUNDLED_BOOT_REASON_CATALOG_INVALID, indexText);
  }
});

test("ready and web-fallback boots carry no failure reason", async () => {
  const ready = await resolveBundledResourceSource({
    fetchImpl: androidNoEmbeddedFetch,
    invoke: async () => JSON.stringify({
      schemaVersion: 1,
      packs: [{
        id: "t23-ok",
        version: "1.0.0",
        key: "t23-ok@1.0.0",
        file: "dist/t23/T23-Ok-1.0.0.yuactionmod",
        resourceRoot: "bundled-mods/t23-ok/1.0.0",
        integrity: "c".repeat(64),
        defaultEnabled: true
      }]
    })
  });
  assert.equal(ready.status, BUNDLED_BOOT_READY);
  assert.equal(ready.reason, null);
  const fallback = await resolveBundledResourceSource({ fetchImpl: async () => { throw new Error("must not fetch"); } });
  assert.equal(fallback.status, BUNDLED_BOOT_WEB_FALLBACK);
  assert.equal(fallback.reason, null);
});

test("pack resource failures project onto resource-unavailable vs resource-invalid", () => {
  assert.equal(
    classifyBundledResourceReason("同梱リソースを開けません: bundled-mods/x/1.0.0/mod3-package.json: missing"),
    BUNDLED_BOOT_REASON_RESOURCE_UNAVAILABLE
  );
  assert.equal(
    classifyBundledResourceReason("同梱リソースを取得できません: bundled-mods/x/1.0.0/manifest.json (status 404)"),
    BUNDLED_BOOT_REASON_RESOURCE_UNAVAILABLE
  );
  assert.equal(
    classifyBundledResourceReason("同梱リソースのサイズが一致しません: x@1.0.0 manifest.json"),
    BUNDLED_BOOT_REASON_RESOURCE_INVALID
  );
  assert.equal(
    classifyBundledResourceReason("同梱リソースのsha256が一致しません: x@1.0.0 manifest.json"),
    BUNDLED_BOOT_REASON_RESOURCE_INVALID
  );
  assert.equal(classifyBundledResourceReason(""), BUNDLED_BOOT_REASON_RESOURCE_UNAVAILABLE);
  assert.equal(BUNDLED_BOOT_REASON_RESOURCE_UNAVAILABLE, "resource-unavailable");
  assert.equal(BUNDLED_BOOT_REASON_RESOURCE_INVALID, "resource-invalid");
});

test("T23 catalog-failure and resource-failure UI states differ", () => {
  const catalog = bundledBootStatusLine({ status: BUNDLED_BOOT_DEGRADED, reason: BUNDLED_BOOT_REASON_CATALOG_UNAVAILABLE, indexPath: BUNDLED_INDEX_PATH });
  const catalogInvalid = bundledBootStatusLine({ status: BUNDLED_BOOT_DEGRADED, reason: BUNDLED_BOOT_REASON_CATALOG_INVALID, indexPath: BUNDLED_INDEX_PATH });
  const resource = bundledBootStatusLine({ status: BUNDLED_BOOT_DEGRADED, reason: BUNDLED_BOOT_REASON_RESOURCE_UNAVAILABLE, resourceFailureCount: 20 });
  const resourceInvalid = bundledBootStatusLine({ status: BUNDLED_BOOT_DEGRADED, reason: BUNDLED_BOOT_REASON_RESOURCE_INVALID, resourceFailureCount: 3 });
  // The device case (valid catalog, 20 unreadable packs) must not read as an
  // index failure anymore.
  assert.match(catalog, /カタログ/);
  assert.match(catalog, /bundled-mods\/index\.json/);
  assert.match(catalogInvalid, /カタログ/);
  assert.match(resource, /リソース/);
  assert.match(resource, /20件/);
  assert.match(resourceInvalid, /リソース/);
  assert.match(resourceInvalid, /3件/);
  assert.notEqual(catalog, resource);
  assert.ok(!resource.includes("index.json"), "the resource summary stays short; details live in diagnostics");
  assert.equal(bundledBootStatusLine({ status: BUNDLED_BOOT_READY }), null);
  assert.equal(
    bundledBootStatusLine({ status: BUNDLED_BOOT_WEB_FALLBACK }),
    "この環境では同梱MODを使用しません（インストール済みMODのみ）"
  );
});

test("the MOD manager renders the reason-aware line and exports reason plus transport", () => {
  assert.match(MAIN_SOURCE, /bundledBootStatusLine\(/u);
  assert.match(MAIN_SOURCE, /classifyBundledResourceReason\(/u);
  assert.match(MAIN_SOURCE, /resourceFailureCount/u);
  assert.match(MAIN_SOURCE, /mod3BundledReason/u);
  assert.match(MAIN_SOURCE, /mod3BundledTransport/u);
  assert.match(MAIN_SOURCE, /t\("runtime-ui\.notice\.bundled-mods-unavailable"\)/u,
    "the degraded boot state still displays its notification");
  assert.match(t("runtime-ui.notice.bundled-mods-unavailable"), /同梱MODを読み込めません/u);
});
