import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  LOCALES, LOCALE_AVAILABILITY, PUBLISHED_LOCALES, applicationLocalization, createLocalization, defineMessages, defineTranslations,
  localeFallbackChain, resolvePublishedLocale, sourceMessageCoverage
} from "../src/localization/index.js";
import { verifyNativeLocaleReview } from "../src/localization/runtime.js";
import { bindDocumentLocalization } from "../src/localization/dom.js";
import { createPreferences, settingsFromStorage } from "../src/settings.js";
import { buildSaveExport, parseSaveExport } from "../src/save-transfer.js";
import "../src/localization/ja-shell.js";
import "../src/localization/ja-mod-bulk.js";

defineMessages("test-ui", [
  ["title", "練習"],
  ["level", "Lv{level}", undefined, { provisional: true }],
  ["floor", "{floor}階", { floor: "integer" }],
  ["count", "{count}個", { count: "integer" }]
]);

test("exactly the ten existing locales participate in production selection", () => {
  const releaseLocales = ["ja", "en", "ko", "zh-Hans", "fr", "es", "de", "pt-BR", "ru", "it"];
  assert.deepEqual(LOCALES.map(({ id }) => id), releaseLocales);
  assert.deepEqual(PUBLISHED_LOCALES.map(({ id }) => id), releaseLocales);
  assert.deepEqual(localeFallbackChain("EN-us"), ["en", "ja"]);
  assert.deepEqual(localeFallbackChain("en-Latn-US-u-nu-latn"), ["en", "ja"]);
  assert.deepEqual(localeFallbackChain("ZH-cn"), ["zh-Hans", "ja"]);
  assert.deepEqual(localeFallbackChain("zh-Hans-SG"), ["zh-Hans", "ja"]);
  assert.deepEqual(localeFallbackChain("zh-Hant-CN"), ["ja"]);
  assert.deepEqual(localeFallbackChain("zh-TW"), ["ja"]);
  assert.deepEqual(localeFallbackChain("pt-Latn-BR"), ["pt-BR", "ja"]);
  assert.deepEqual(localeFallbackChain("pt-PT"), ["ja"]);
  assert.deepEqual(localeFallbackChain("en-Cyrl-US"), ["ja"]);
  assert.deepEqual(localeFallbackChain("not_a_locale"), ["ja"]);
  assert.equal(resolvePublishedLocale("de-DE"), "de");
  for (const locale of ["nl-NL", "zh-Hant", "pt-PT", "qps-ploc", "en-XA", "ar-XB"]) {
    assert.equal(resolvePublishedLocale(locale), "ja", locale);
  }
});

test("dictionary failures leave the previous preview locale and dictionary intact", () => {
  const localization = createLocalization({ preview: true });
  const changes = [];
  const unsubscribe = localization.onChange(locale => changes.push(locale));
  const original = [["test-ui.title", "Training"], ["test-ui.floor", "Floor {floor}"]];
  assert.equal(localization.setLocale("en-US", { entries: original }), true);
  assert.equal(localization.t("test-ui.floor", { floor: 1234 }), "Floor 1,234");
  assert.equal(localization.t("test-ui.count", { count: 1234 }), "1,234個");
  assert.equal(localization.setLocale("de"), false);
  assert.equal(localization.setLocale("en", { entries: [["test-ui.floor", "Floor {level}"]] }), false);
  assert.equal(localization.setLocale("de", { entries: [["test-ui.missing", "Falsch"]] }), false);
  assert.equal(localization.setLocale("de", { entries: [["test-ui.title", "Übung"], ["test-ui.title", "Doppelt"]] }), false);
  assert.equal(localization.locale, "en");
  assert.equal(localization.profile.availability, LOCALE_AVAILABILITY.PREVIEW);
  assert.equal(localization.t("test-ui.floor", { floor: 5 }), "Floor 5");
  assert.deepEqual(changes, ["en"]);
  unsubscribe();
  assert.equal(localization.setLocale("ja"), true);
  assert.equal(localization.t("test-ui.floor", { floor: 5 }), "5階");
  assert.deepEqual(changes, ["en"]);
});

test("production uses the published loader and ignores caller-supplied or legacy review entries", async t => {
  const normal = createLocalization();
  const injected = [["test-ui.title", "Injected review-only title"]];
  assert.equal(normal.setLocale("fr", { entries: injected, nativeReview: true }), false);
  assert.equal(normal.locale, "ja");
  assert.equal(normal.t("test-ui.title"), "練習");
  defineTranslations("fr", [["test-ui.title", "Legacy review title"]]);
  assert.throws(() => defineTranslations("fr", [["test-ui.title", "Autre texte"]]), /Duplicate/);
  assert.throws(() => defineTranslations("fr-CA", [["test-ui.title", "Apprentissage"]]), /locale/);
  assert.throws(() => defineTranslations("nl", injected), /locale/);
  const preview = createLocalization({ preview: true, strict: true });
  assert.equal(preview.setLocale("fr-FR"), true);
  assert.equal(preview.t("test-ui.title"), "Legacy review title");
  assert.equal(normal.setLocale("fr-FR"), false);

  const fetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = fetch; });
  let requests = 0;
  let entries = [["test-ui.floor", "Étage {wrong}"]];
  globalThis.fetch = async url => {
    assert.match(String(url), /\/published\/fr\.json$/);
    requests += 1;
    return Response.json({ locale: "fr", entryCount: entries.length, entries });
  };
  await assert.rejects(normal.loadPublishedLocale("fr"), /Variable mismatch/);
  assert.equal(normal.locale, "ja");
  assert.equal(normal.setLocale("fr"), false);
  entries = [["test-ui.title", "Apprentissage"]];
  assert.deepEqual(await Promise.all([normal.loadPublishedLocale("fr"), normal.loadPublishedLocale("fr-FR")]), ["fr", "fr"]);
  await normal.loadPublishedLocale("fr");
  await normal.loadPublishedLocale("ja");
  await normal.loadPublishedLocale("nl");
  assert.equal(requests, 2, "one failed load followed by a single shared retry");

  assert.ok(normal.setLocale("fr-FR"));
  assert.equal(normal.setLocale("fr", { entries: injected, nativeReview: true }), false);
  assert.equal(normal.profile.availability, LOCALE_AVAILABILITY.PUBLISHED);
  assert.equal(normal.t("test-ui.title"), "Apprentissage");
});

test("message compilation checks duplicates, typed variables, and plural form parity", () => {
  assert.throws(() => defineMessages("test-ui", [["title", "重複"]]), /duplicate/);
  assert.throws(() => defineMessages("test-ui", [["new", "値 {value}", { unknown: "text" }]]), /declaration/);
  const localization = createLocalization({ preview: true, strict: true });
  assert.throws(() => localization.t("test-ui.does-not-exist"), /Missing source message/);
  assert.equal(applicationLocalization.t("test-ui.does-not-exist"), "—");
  assert.throws(() => localization.t("test-ui.floor", { floor: "1" }), /Invalid integer variable/);
  assert.throws(() => localization.setLocale("en", {
    entries: [["test-ui.count", { plural: "count", forms: { one: "One item", other: "{count} items" } }]]
  }), /Variable mismatch/);
  localization.setLocale("en", {
    entries: [["test-ui.count", { plural: "count", forms: { one: "{count} item", other: "{count} items" } }]]
  });
  assert.equal(localization.t("test-ui.count", { count: 1 }), "1 item");
  assert.equal(localization.t("test-ui.count", { count: 2 }), "2 items");
  assert.deepEqual(sourceMessageCoverage().find(({ key }) => key === "test-ui.level"), {
    key: "test-ui.level", provisional: true, variables: { level: "text" }
  });
});

test("preformatted huge numbers stay exact and finite localization uses the active locale", () => {
  const localization = createLocalization({ preview: true, strict: true });
  localization.setLocale("de", { entries: [] });
  const value = "1.25×10^90000";
  assert.equal(localization.t("test-ui.level", { level: value }), "Lv1.25×10^90000");
  assert.equal(localization.formatNumber(value), value);
  assert.equal(localization.formatNumber(13_987.5), "13.987,5");
  assert.equal(localization.formatNumber(12_345_678_901_234_567_890n, "integer"), "12.345.678.901.234.567.890");
  assert.throws(() => localization.formatNumber(Infinity), /Invalid number variable/);
});

test("verified preferences retain stage-published locales and normalize legacy and unpublished values", () => {
  const legacy = settingsFromStorage(null, { autoBattle: true }, {});
  assert.equal(legacy.locale, "ja");
  assert.equal(legacy.autoBattle, true);
  const parsed = parseSaveExport(JSON.stringify(buildSaveExport({ player: { level: 2 } }, createPreferences(legacy))));
  assert.equal(parsed.preferences.settings.locale, "ja");
  for (const { id } of PUBLISHED_LOCALES) {
    const settings = settingsFromStorage({ schemaVersion: 5, settings: { locale: id } }, null, {});
    assert.equal(settings.locale, id);
    const exported = parseSaveExport(JSON.stringify(buildSaveExport({}, createPreferences(settings))));
    assert.equal(exported.preferences.settings.locale, id);
  }
  for (const locale of ["nl", "qps-ploc", "en-XA"]) {
    assert.equal(settingsFromStorage({ schemaVersion: 5, settings: { locale } }, null, {}).locale, "ja", locale);
  }
  assert.equal(settingsFromStorage(null, { locale: "ja-JP" }, {}).locale, "ja");
});

test("native review requires an affirmative capability response", async t => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "__TAURI__");
  t.after(() => {
    if (original) Object.defineProperty(globalThis, "__TAURI__", original);
    else delete globalThis.__TAURI__;
  });
  delete globalThis.__TAURI__;
  assert.equal(await verifyNativeLocaleReview(), false);
  for (const value of [false, undefined, "true", 1, true]) {
    globalThis.__TAURI__ = { core: { invoke: async command => {
      assert.equal(command, "bundled_build_info");
      return { localeReview: value };
    } } };
    assert.equal(await verifyNativeLocaleReview(), value === true);
  }
  globalThis.__TAURI__.core.invoke = async () => { throw new Error("IPC unavailable"); };
  assert.equal(await verifyNativeLocaleReview(), false);
});

test("native review requires both the opted-in build and a separate native application ID", async () => {
  const read = path => readFile(new URL(`../src-tauri/${path}`, import.meta.url), "utf8");
  const [mainConfig, reviewConfig, manifest, command, capability] = await Promise.all([
    read("tauri.conf.json"), read("tauri.lta-review.conf.json"), read("Cargo.toml"),
    read("src/bundled_mods.rs"), read("capabilities/default.json")
  ]);
  const production = JSON.parse(mainConfig).identifier;
  const review = JSON.parse(reviewConfig).identifier;
  assert.equal(production, "com.yutokure.yusokaiaction");
  assert.equal(review, `${production}.review`);
  assert.match(manifest, /^lta-review\s*=\s*\[\s*\]/m);
  assert.doesNotMatch(manifest, /^default\s*=.*"lta-review"/m);
  assert.ok(command.includes(`locale_review: cfg!(feature = "lta-review") && app.config().identifier == "${review}"`));
  assert.doesNotMatch(capability, /com\.yutokure\.yusokaiaction|\$LOCALAPPDATA|\$APPDATA/);
});

test("DOM binding updates language and allowlisted text without replacing the element", () => {
  const attributes = { "data-l10n": "test-ui.title", "data-l10n-aria-label": "test-ui.title" };
  const node = {
    getAttribute: name => attributes[name],
    setAttribute: (name, value) => { attributes[name] = value; }
  };
  const document = {
    documentElement: { lang: "" },
    querySelectorAll: selector => Object.hasOwn(attributes, selector.slice(1, -1)) ? [node] : []
  };
  const localization = createLocalization({ preview: true });
  const release = bindDocumentLocalization(document, localization);
  assert.equal(document.documentElement.lang, "ja");
  assert.equal(node.textContent, "練習");
  localization.setLocale("en", { entries: [["test-ui.title", "<strong>Training</strong>"]] });
  assert.equal(document.documentElement.lang, "en");
  assert.equal(node.textContent, "<strong>Training</strong>");
  assert.equal(attributes["aria-label"], "<strong>Training</strong>");
  release();
  localization.setLocale("ja");
  assert.equal(document.documentElement.lang, "en");
});

test("localized HTML shell keys agree with the Japanese no-script text", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  const translation = createLocalization({ strict: true });
  const textNodes = [...html.matchAll(/<[^>]+data-l10n="([^"]+)"[^>]*>([^<]+)</gu)];
  assert.ok(textNodes.length > 30);
  for (const [, key, original] of textNodes) assert.equal(translation.t(key), original);
  for (const [, tag] of html.matchAll(/(<[^>]+data-l10n-(?:aria-label|content|placeholder|title)=[^>]+>)/gu)) {
    for (const [, attribute, key] of tag.matchAll(/data-l10n-([\w-]+)="([^"]+)"/gu)) {
      const original = tag.match(new RegExp(`(?:\\s)${attribute}="([^"]+)"`, "u"))?.[1];
      assert.equal(translation.t(key), original);
    }
  }
});
