import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, relative, resolve, isAbsolute, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { PUBLISHED_LOCALES, SOURCE_LOCALE } from "../../src/localization/index.js";
import { manualCopy } from "./copy.mjs";
import { createPages, renderGuide } from "./html.mjs";
import { addManualNotices } from "./notices.mjs";
import { anchor, loadManualGuide } from "./source.mjs";
import { loadSetupFigure, setupCapture } from "./setup-figure.mjs";
import { officialRelease, readSupportSources, renderSupport } from "./support.mjs";
import { manualZip } from "./zip.mjs";

const root = new URL("../../", import.meta.url);
export const version = "1.1.0";
const editions = Object.freeze({
  preview: `yu-sokai-action-manual-v${version}-preview.zip`,
  release: `Yu-Sokai-Action-v${version}-manual.zip`
});
const sha256 = value => createHash("sha256").update(value).digest("hex");

const supportSources = [
  // The canonical lead paragraph announces the distribution after publication.
  ["install", "docs/player/INSTALL.md", { omitPreamble: true }],
  ["quickstart", "docs/player/QUICKSTART.md"],
  ["controls-reference", "docs/player/CONTROLS.md"],
  ["configuration", "docs/player/CONFIGURATION.md"],
  ["save-data", "docs/player/SAVE_DATA.md"],
  ["faq", "docs/player/FAQ.md"],
  ["known-issues", "docs/player/KNOWN_ISSUES.md"]
];

function guideSections(chapters) {
  const ids = new Map();
  for (const { articles } of chapters) {
    for (const article of articles) {
      const headings = [null, ...article.blocks.filter(block => block.kind === "heading").map(block => block.anchor)];
      for (const section of headings) {
        const id = anchor(article.id, section);
        if (ids.has(id)) throw new Error("Duplicate manual anchor " + id);
        ids.set(id, { article: article.id, section });
      }
    }
  }
  return ids;
}

export async function buildHtmlManual({ edition = "preview" } = {}) {
  if (!Object.hasOwn(editions, edition)) throw new Error("Unknown HTML manual edition " + edition);
  const localizations = new Map();
  for (const { id } of PUBLISHED_LOCALES) localizations.set(id, await loadManualGuide(id, { published: true }));
  const sections = guideSections(localizations.get(SOURCE_LOCALE).chapters);
  const [support, setupFigure] = await Promise.all([readSupportSources(supportSources, root, { edition }), loadSetupFigure()]);
  const supportBodies = new Map(support.map(source => [source.id, renderSupport(source, support, sections, {
    edition, version, leadFigure: source.id === "quickstart" ? setupFigure : undefined
  })]));
  if (edition === "release" && !supportBodies.get("install").externalLinks.has(officialRelease(version))) {
    throw new Error("The canonical installation guide must link to " + officialRelease(version));
  }
  const figures = new Map();
  const files = new Map();
  const locales = [];
  for (const profile of PUBLISHED_LOCALES) {
    const { id, nativeName, availability, translationStatus } = profile;
    const { chapters } = localizations.get(id);
    const localizedSections = guideSections(chapters);
    if (localizedSections.size !== sections.size || [...sections].some(([key]) => !localizedSections.has(key))) {
      throw new Error("Guide anchors differ from " + SOURCE_LOCALE + " for " + id);
    }
    const copy = manualCopy(id);
    const variants = [...chapters, { id: "support", articles: support }].map(chapter => ({
      id: chapter.id,
      articles: chapter.articles.map(article => ({ ...article, chapter: chapter.id,
        status: id === SOURCE_LOCALE ? "original" : article.locale === id ? "candidate" : "fallback" }))
    }));
    const all = variants.flatMap(chapter => chapter.articles);
    if (all.length !== new Set(all.map(article => article.id)).size) throw new Error("Duplicate manual article ID");
    const totals = { total: all.length, original: 0, candidate: 0, fallback: 0 };
    for (const { status } of all) totals[status]++;
    const pages = createPages({ profile, localizations, chapters: variants, figures, copy, totals, version, edition });
    const search = [];
    for (const article of all) {
      const rendered = supportBodies.get(article.id) ?? renderGuide(article, { sections, language: id, localizations, figures, copy });
      files.set(`${id}/${article.id}.html`, pages.articlePage(article, rendered));
      search.push({ id: article.id, title: article.title, status: article.status, locale: article.locale, text: rendered.text });
    }
    files.set(`${id}/index.html`, pages.landing());
    // A classic script is permitted from file://. Only this locale’s displayed
    // content, including explicitly marked fallback articles, is indexed.
    files.set(`${id}/search-index.js`, `window.manualSearchIndex = ${JSON.stringify(search)};\n`);
    if (id === SOURCE_LOCALE) files.set("index.html", pages.landing(true));
    locales.push({ id, nativeName, availability, translationStatus, ...totals,
      articles: search.map(({ id, status, locale }) => ({ id, status, actualLocale: locale })) });
  }
  const figureSources = [];
  for (const [filename, figure] of [...figures].sort(([left], [right]) => left < right ? -1 : left === right ? 0 : 1)) {
    const source = `assets/guide/${filename}`;
    const bytes = await readFile(new URL(source, root));
    if (bytes.length !== figure.bytes) throw new Error("Expected frozen figure " + source);
    const path = `images/${filename}`;
    files.set(path, bytes);
    figureSources.push({ path, source, sha256: sha256(bytes), width: figure.width, height: figure.height,
      status: figure.state ?? "reference", capture: figure.capture });
  }
  files.set(setupFigure.source.path, setupFigure.bytes);
  figureSources.push(setupFigure.source);
  for (const path of ["manual.js", "style.css"]) {
    files.set(path, (await readFile(new URL(path, import.meta.url), "utf8")).replace(/\r\n/gu, "\n"));
  }
  const notices = await addManualNotices(files, root, { version, edition });
  const coverage = { version, edition, gameContentBaseline: setupCapture.sourceCommit,
    sources: support.map(({ id, path, sha256 }) => ({ id, path, sha256 })), locales, figures: figureSources, notices };
  files.set("coverage.json", JSON.stringify(coverage, null, 2) + "\n");
  return files;
}

export function htmlBuildRequest(args) {
  const { values } = parseArgs({ args, options: { release: { type: "boolean" }, output: { type: "string" } } });
  const edition = values.release ? "release" : "preview";
  const dist = fileURLToPath(new URL("dist/", root));
  const output = values.output === undefined ? resolve(dist, "frp02", editions[edition]) : resolve(values.output);
  const withinDist = relative(dist, output);
  if (!withinDist || isAbsolute(withinDist) || withinDist === ".." || withinDist.startsWith(".." + sep) || !output.endsWith(".zip")) {
    throw new Error("HTML manual output must be a ZIP path under dist/");
  }
  return { edition, output };
}

export async function runHtmlManual(args) {
  const { edition, output } = htmlBuildRequest(args);
  const files = await buildHtmlManual({ edition });
  const zip = manualZip(files);
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, zip, { flag: "wx" });
  console.log(`[manual v${version} ${edition}] ${output} (${files.size} files, ${zip.length} bytes, SHA-256 ${sha256(zip)})`);
}
