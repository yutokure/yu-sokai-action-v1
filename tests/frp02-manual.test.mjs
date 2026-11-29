import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { basename, posix } from "node:path";
import test from "node:test";
import { PUBLISHED_LOCALES } from "../src/localization/locales.js";
import { buildHtmlManual, htmlBuildRequest, version } from "../tools/player-manual/build.mjs";
import { setupCapture, setupImage } from "../tools/player-manual/setup-figure.mjs";
import { isOfficialManualLink, officialRelease, renderSupport } from "../tools/player-manual/support.mjs";
import { manualZip } from "../tools/player-manual/zip.mjs";

const generated = buildHtmlManual();
const releaseGenerated = buildHtmlManual({ edition: "release" });
const hash = bytes => createHash("sha256").update(bytes).digest("hex");

test("the v1.0.0 preview ZIP has deterministic bytes and inventories every shipped article and figure", async () => {
  const files = await generated;
  const coverage = JSON.parse(files.get("coverage.json"));
  assert.equal(coverage.version, "1.0.0");
  assert.equal(coverage.edition, "preview");
  assert.deepEqual(coverage.locales.map(({ id, nativeName, availability }) => ({ id, nativeName, availability })),
    PUBLISHED_LOCALES.map(({ id, nativeName, availability }) => ({ id, nativeName, availability })));
  assert.equal(coverage.sources.length, 7);
  assert.equal(coverage.figures.length, 20);
  assert.equal(coverage.notices.length, 4);
  for (const notice of coverage.notices) assert.equal(hash(files.get(notice.path)), notice.sha256);
  for (const figure of coverage.figures) {
    assert.equal(hash(files.get(figure.path)), figure.sha256);
    assert.ok(figure.capture.article && (figure.capture.head || figure.capture.buildId));
  }
  const sealed = coverage.figures.find(({ path }) => path === setupImage);
  assert.equal(sealed.status, "sealed-freeze");
  for (const [key, value] of Object.entries(setupCapture)) assert.equal(sealed.capture[key], value);
  assert.match(files.get("ja/quickstart.html"), /<img src="..\/images\/frp-l0-language-picker.png"/u);

  for (const entry of coverage.locales) {
    assert.equal(entry.total, 103, entry.id);
    assert.equal(entry.articles.length, entry.total);
    assert.equal(entry.original + entry.candidate + entry.fallback, entry.total);
    for (const article of entry.articles) {
      const page = files.get(entry.id + "/" + article.id + ".html");
      assert.ok(page.includes('<html lang="' + entry.id + '">'), article.id);
      assert.ok(page.includes('id="guide-' + article.id + '"'), article.id);
      assert.ok(page.includes('<article lang="' + article.actualLocale + '"'), article.id);
      assert.ok(page.includes('class="article-state ' + article.status + '"'), article.id);
    }
    if (entry.id !== "ja") {
      assert.ok(entry.candidate >= 81 && entry.fallback >= coverage.sources.length, entry.id);
      const transfer = files.get(entry.id + "/save-data.html");
      assert.ok(transfer.includes('id="save-warning"'), entry.id);
      assert.ok(transfer.includes('<article lang="ja"'));
    }
  }
  assert.equal(hash(manualZip(files)), hash(manualZip(await buildHtmlManual())));
  assert.throws(() => manualZip(new Map([["../outside.html", "x"]])), /Invalid manual ZIP path/);
});

test("the explicit release route uses the official filename, version and canonical install lead", async () => {
  assert.equal(htmlBuildRequest([]).edition, "preview");
  assert.equal(basename(htmlBuildRequest([]).output), "yu-sokai-action-manual-v1.0.0-preview.zip");
  const release = htmlBuildRequest(["--release"]);
  assert.equal(release.edition, "release");
  assert.equal(basename(release.output), "Yu-Sokai-Action-v1.0.0-manual.zip");
  assert.equal(basename(htmlBuildRequest(["--output=dist/test.zip", "--release"]).output), "test.zip");
  assert.throws(() => htmlBuildRequest(["--release", "--output=outside.zip"]), /under dist/);
  assert.throws(() => htmlBuildRequest(["--release=false"]));

  const files = await releaseGenerated;
  const coverage = JSON.parse(files.get("coverage.json"));
  assert.equal(coverage.version, "1.0.0");
  assert.equal(coverage.edition, "release");
  assert.deepEqual(coverage.notices, JSON.parse((await generated).get("coverage.json")).notices);
  for (const html of ["index.html", "notices.html", "ja/install.html", "en/install.html", "ja/quickstart.html"]) {
    assert.match(files.get(html), /class="edition">v1\.0\.0<\/span>/u, html);
    assert.doesNotMatch(files.get(html), /name="robots" content="noindex,nofollow"/u, html);
  }
  assert.ok(files.get("ja/install.html").includes(`href="${officialRelease(version)}" rel="noreferrer"`));
  assert.match(files.get("ja/install.html"), /GitHub Release の「Assets」から入手できます/u);
  assert.ok(!(await generated).get("ja/install.html").includes(officialRelease(version)));
  assert.equal(hash(manualZip(files)), hash(manualZip(await buildHtmlManual({ edition: "release" }))));
});

function validateLinks(files, edition) {
  const anchors = new Map();
  let localLinks = 0;
  let onlineLinks = 0;
  for (const [path, page] of files) {
    if (!path.endsWith(".html")) continue;
    const ids = [...page.matchAll(/\sid="([^"]+)"/gu)].map(([, id]) => id);
    assert.equal(ids.length, new Set(ids).size, path);
    anchors.set(path, new Set(ids));
  }
  for (const [path, page] of files) {
    if (!path.endsWith(".html")) continue;
    for (const match of page.matchAll(/\s(href|src)="([^"]+)"/gu)) {
      const [, attr, url] = match;
      if (url.startsWith("https://") && attr === "href") {
        assert.equal(edition, "release", path);
        assert.ok(isOfficialManualLink(url, version), path + " → " + url);
        onlineLinks++;
        continue;
      }
      assert.doesNotMatch(url, /^(?:\/|\\|[^/]+:)/u, path + " → " + url);
      const [relative, fragment] = url.split("#");
      const target = relative ? posix.join(posix.dirname(path), relative) : path;
      assert.ok(files.has(target), path + " → " + url);
      if (fragment) assert.ok(anchors.get(target)?.has(decodeURIComponent(fragment)), path + " → " + url);
      localLinks++;
    }
  }
  assert.ok(localLinks > 20_000);
  return { edition, htmlPages: anchors.size, localLinks, onlineLinks };
}

test("every packaged URL resolves locally or is an allowlisted optional release link", async () => {
  const preview = validateLinks(await generated, "preview");
  const release = validateLinks(await releaseGenerated, "release");
  assert.equal(preview.onlineLinks, 0);
  assert.ok(release.onlineLinks >= PUBLISHED_LOCALES.length);
  console.log(JSON.stringify([preview, release]));
});

test("support Markdown renders HTML as text and rejects unsafe or missing relative links", () => {
  const base = { id: "fixture", path: "docs/fixture.md", heading: { level: 1, id: "fixture" } };
  const fixture = line => ({ ...base, lines: [{ line }] });
  const escaped = renderSupport(fixture('<img src=x onerror="alert(1)"> & **Safety**'), [], new Map());
  assert.equal(escaped.body, "<p>&lt;img src=x onerror=&quot;alert(1)&quot;&gt; &amp; <strong>Safety</strong></p>");
  assert.throws(() => renderSupport(fixture("[link](javascript:alert)"), [], new Map()), /Unsupported Markdown link/);
  assert.throws(() => renderSupport(fixture("[link](missing.md)"), [], new Map()), /Unbundled Markdown link/);
  for (const url of [
    "https://example.com", "https://github.com@outside.example/yutokure/yu-sokai-action/releases/tag/v1.0.0",
    "https://github.com/yutokure/yu-sokai-action-v1/releases/tag/v2.0.0",
    "https://github.com/yutokure/yu-sokai-action-v1/issues/272?redirect=example.com",
    "https://github.com/yutokure/yu-sokai-action-v1/issues/%32%37%32"
  ]) {
    assert.throws(() => renderSupport(fixture(`[link](${url})`), [], new Map(), { edition: "release", version }),
      /Unapproved external manual link/);
  }
});
