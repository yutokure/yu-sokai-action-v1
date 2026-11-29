import assert from "node:assert/strict";
import test from "node:test";
import bundled from "../assets/bundled-mods-index.json" with { type: "json" };
import managed from "../tools/mme-g16/distribution.v1.json" with { type: "json" };
import { LOCALES } from "../src/localization/locales.js";
import { modDisplayTranslation } from "../src/mods3/display-translations.js";
import { disposeMod3Pack, inspectBundledMod3, inspectYuActionMod3 } from "../src/mods3/package-loader.js";
import { generationDisplayAliases, generationDisplayDescription, generationDisplayName, setModDisplayPackLookup } from "../src/ui-display-names.js";
import { bundledPackFixture, minimalManifest, storedZip } from "./mod3-test-helpers.mjs";

const manifest = minimalManifest({
  generators: [{
    id: "quiet", name: "静かな林", space: { mode: "chunked", chunkSize: 32 },
    graph: {
      nodes: [{ id: "noise", type: "value-noise", params: { scale: 0.08 } }],
      outputs: { floorMask: "noise" }
    }
  }]
});
const base = [["manifest.json", manifest]];

test("official pack labels follow exact archive pins and leave the pack identity intact", () => {
  const current = [...bundled.packs.filter(pack => !pack.restoreOnly), ...managed.packages];
  for (const { id, version, sha256 } of current) {
    const pack = Object.freeze({ id, key: version && `${id}@${version}`, integrity: sha256, version });
    const before = { ...pack };
    for (const { id: locale } of LOCALES.filter(entry => entry.id !== "ja")) {
      assert.ok(modDisplayTranslation(pack, "pack.name", locale), `${locale} ${id}`);
    }
    assert.deepEqual(pack, before);
  }
  const record = bundled.packs.find(pack => pack.id === "fixed-map-200-fm20");
  const pack = Object.freeze({ ...record, integrity: record.sha256 });
  assert.match(modDisplayTranslation(pack, "pack.name", "en-US"), /^Fixed Map 200 FM20 .*NON-SHIPPING DRAFT/);
  assert.match(modDisplayTranslation(pack, "pack.name", "zh-Hans"), /工业与基础设施.*非发布草案/);
  assert.equal(modDisplayTranslation(pack, "pack.description", "en"), undefined);
  assert.equal(modDisplayTranslation({ ...pack, integrity: "0".repeat(64) }, "pack.name", "en"), undefined);
  assert.equal(modDisplayTranslation({ ...pack, id: "user-pack" }, "pack.name", "en"), undefined);
  assert.equal(modDisplayTranslation({ ...pack, integrity: "0".repeat(64),
    displayTranslations: { en: { "pack.name": "My Own Map Pack" } } }, "pack.name", "en"), "My Own Map Pack");
});

test("official fixed-map descriptions require the pack digest and an owned map", () => {
  const pack = bundled.packs.find(entry => entry.id === "fixed-map-200-fm10");
  const key = "fixedMap.fm10-01.description";
  for (const { id: locale } of LOCALES.filter(entry => entry.id !== "ja")) {
    assert.ok(modDisplayTranslation(pack, key, locale), locale);
  }
  assert.equal(modDisplayTranslation(pack, key, "ja"), undefined);
  assert.equal(modDisplayTranslation(pack, "fixedMap.fm11-01.description", "en"), undefined);
  assert.equal(modDisplayTranslation({ ...pack, integrity: "0".repeat(64) }, key, "en"), undefined);
  assert.equal(modDisplayTranslation({ ...pack, displayTranslations: { en: { [key]: "Archive’s own caption" } } }, key, "en"),
    "Archive’s own caption");
});

test("MOD display translations resolve explicit pack and resource keys without changing generation definitions", async () => {
  const old = await inspectYuActionMod3(storedZip(base));
  const updated = await inspectYuActionMod3(storedZip([...base,
    ["locales/en.json", [["pack.name", "Quiet Pack"], ["generator.quiet.name", "Quiet Grove"]]],
    ["locales/ja.json", [["generator.quiet.name", "穏やかな林"],
      ["generator.quiet.description", "広い林を生成します"], ["pack.description", "林を生成します"]]]
  ]));
  try {
    assert.equal(modDisplayTranslation(updated, "pack.name", "en-US"), "Quiet Pack");
    assert.equal(modDisplayTranslation(updated, "generator.quiet.name", "de"), "穏やかな林");
    assert.equal(modDisplayTranslation(updated, "pack.description"), "林を生成します");
    assert.equal(modDisplayTranslation(updated, "shell.title"), undefined);
    assert.equal(modDisplayTranslation(old, "generator.quiet.name"), undefined);
    assert.equal(old.integrity === updated.integrity, false);
    assert.deepEqual(old.manifest, updated.manifest);
    assert.deepEqual(old.canonicalDefinition, updated.canonicalDefinition);
    assert.deepEqual(old.resources, updated.resources);
    setModDisplayPackLookup(id => id === updated.id ? updated : null);
    const entry = Object.freeze({ kind: "generator", id: "synthetic-pack:quiet", name: "静かな林" });
    assert.equal(generationDisplayName(entry), "穏やかな林");
    assert.equal(generationDisplayDescription(entry), "広い林を生成します");
    assert.equal(generationDisplayName({ ...entry, id: "other:quiet" }), "静かな林");
    assert.ok(generationDisplayAliases(entry).includes("静かな林"));
    assert.ok(generationDisplayAliases(entry).includes("synthetic-pack:quiet"));
  } finally {
    setModDisplayPackLookup(undefined);
    disposeMod3Pack(old);
    disposeMod3Pack(updated);
  }
});

test("malformed, unsafe and out-of-scope optional entries cannot disable or change a valid MOD", async () => {
  const pack = await inspectYuActionMod3(storedZip([...base,
    ["locales/ja.json", [["generator.quiet.name", "仮"], ["generator.quiet.name", "重複"]]],
    ["locales/fr.json", [["pack.name", "<strong>Unsafe markup</strong>"]]],
    ["locales/de.json", [["shell.title", "Unrelated namespace"]]],
    ["locales/ru.json", [["generator.missing.name", "Unknown resource"]]],
    ["locales/it.json", [["__proto__", "Unsafe key"]]],
    ["locales/ko.json", [["pack.description", "a".repeat(33 * 1024)]]],
    ["locales/es.json", [["pack.description", "a".repeat(2001)]]],
    ["locales/zh-Hans.json", "{malformed-json}"],
    ["locales/pt-PT.json", [["pack.name", "Unregistered locale"]]],
    ["locales/en.json", [["pack.name", "Valid locale"]]]
  ]));
  try {
    assert.equal(pack.resources.get("generator").get("synthetic-pack:quiet").name, "静かな林");
    assert.deepEqual(Object.keys(pack.displayTranslations), ["en"]);
    assert.equal(modDisplayTranslation(pack, "pack.name", "en"), "Valid locale");
    assert.ok(pack.warnings.includes("MODの翻訳データを読み込めませんでした"));
  } finally {
    disposeMod3Pack(pack);
  }
});

test("bundled MODs use authenticated translation bytes and isolate a damaged sidecar", async () => {
  const fixture = await bundledPackFixture({ name: "localization", entries: [...base,
    ["locales/ja.json", [["pack.name", "穏やかな林"]]]
  ] });
  const read = async () => inspectBundledMod3(await fixture.openArchive(fixture.indexEntry), fixture.indexEntry);
  const valid = await read();
  assert.equal(modDisplayTranslation(valid, "pack.name"), "穏やかな林");
  disposeMod3Pack(valid);
  fixture.serveBytes("locales/ja.json", JSON.stringify([["pack.name", "異なる表示"]]));
  const damaged = await read();
  try {
    assert.equal(modDisplayTranslation(damaged, "pack.name"), undefined);
    assert.equal(damaged.manifest.name, "Synthetic Pack");
    assert.ok(damaged.warnings.includes("MODの翻訳データを読み込めませんでした"));
  } finally {
    disposeMod3Pack(damaged);
  }
});
