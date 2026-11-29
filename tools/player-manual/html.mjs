import { guideImage } from "../../src/guide/catalog.js";
import { relatedLearningArticles, learningArticle } from "../../src/learning/catalog.js";
import { PUBLISHED_LOCALES, SOURCE_LOCALE } from "../../src/localization/index.js";
import { anchor, chapterKey, lessonRoute } from "./source.mjs";

const escaped = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const html = value => String(value).replace(/[&<>"']/gu, character => escaped[character]);

export function articlePath(id, section) {
  return `${id}.html${section ? "#" + anchor(id, section) : ""}`;
}

const levelIds = ["intro", "use", "analysis"];
const domainIds = ["game", "math", "audio", "computing"];

function link(href, body, attributes = "") {
  return `<a href="${html(href)}"${attributes}>${body}</a>`;
}

export function renderGuide(article, { sections, language, localizations, figures, copy }) {
  const { t, languageOf } = localizations.get(article.locale);
  const text = [];
  const related = new Set();
  const index = value => { text.push(value); return html(value); };
  const inline = tokens => tokens.map(token => {
    const label = index(token.text);
    switch (token.kind) {
      case "text": return label;
      case "key": return `<kbd>${label}</kbd>`;
      case "lesson": {
        const route = index(lessonRoute(token.id, t));
        return `<strong>${label}</strong> <span class="lesson-route">(${route})</span>`;
      }
      case "article":
        if (!sections.has(anchor(token.id, token.anchor))) throw new Error(`Broken guide reference: ${article.id} → ${token.id}#${token.anchor}`);
        if (article.id !== token.id) related.add(token.id);
        return link(articlePath(token.id, token.anchor), label);
      default: throw new Error("Unknown inline token " + token.kind);
    }
  }).join("");
  let saveProcedure = -1;
  if (article.id === "settings") {
    const heading = article.blocks.findIndex(block => block.kind === "heading" && block.anchor === "saves");
    saveProcedure = heading + 1;
    if (heading < 0 || article.blocks[saveProcedure]?.kind !== "paragraph") {
      throw new Error("Missing save transfer paragraph in the settings guide");
    }
  }
  const body = article.blocks.map((block, position) => {
    if (position === saveProcedure) {
      // Send readers to the external procedure and its warning above the numbered steps.
      return `<p>${link(articlePath("save-data"), index(t("settings.import-save.label")))}</p>`;
    }
    switch (block.kind) {
      case "paragraph": return `<p>${inline(block.text)}</p>`;
      case "heading": return `<h${block.level} id="${anchor(article.id, block.anchor)}" tabindex="-1">${index(block.text)}</h${block.level}>`;
      case "list": return `<ul>${block.items.map(item => `<li>${inline(item)}</li>`).join("")}</ul>`;
      case "table": return `<div class="table-scroll" role="region" aria-label="${html(article.title)}" tabindex="0"><table>
        <thead><tr>${block.header.map(cell => `<th scope="col">${index(cell)}</th>`).join("")}</tr></thead>
        <tbody>${block.rows.map(row => `<tr>${row.map(cell => `<td>${inline(cell)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
      case "figure": {
        const image = guideImage(block.id, language);
        if (!image) throw new Error(`Unknown guide figure ${block.id}`);
        figures.set(image.file, image);
        const altLanguage = languageOf(image.alt);
        const captionLanguage = languageOf(image.caption);
        const alt = index(t(image.alt));
        const caption = index(t(image.caption));
        const referenceImage = html(copy.referenceImage);
        const path = `../images/${image.file}`;
        return `<figure>${link(path, `<img src="${path}" lang="${altLanguage}" alt="${alt}" width="${image.width}" height="${image.height}" loading="lazy">`, ` class="zoom" aria-label="${html(t("guide.zoom"))} · ${alt}"`)}
          <figcaption><span lang="${captionLanguage}">${caption}</span> <small lang="${language}">${referenceImage}</small></figcaption></figure>`;
      }
      default: throw new Error("Unknown guide block " + block.kind);
    }
  }).join("\n");
  const learning = learningArticle(article.id);
  if (learning) related.add(learning.prerequisite);
  for (const item of relatedLearningArticles(article.id)) related.add(item.id);
  return { body, text: [...article.search, ...text].join(" "), related: [...related] };
}

export function createPages({ profile, localizations, chapters, figures, copy, totals, version, edition }) {
  const { id: locale, translationStatus } = profile;
  const { t, languageOf } = localizations.get(locale);
  const all = chapters.flatMap(chapter => chapter.articles);
  const byId = new Map(all.map(article => [article.id, article]));
  const chapterTitle = id => id === "support" ? copy.support : t(chapterKey(id));
  const label = article => `<span lang="${article.locale}">${html(article.title)}</span>`;
  const status = article => ({ original: copy.original, candidate: copy.candidate, fallback: copy.untranslated })[article.status];
  const state = article => `<span class="article-state ${article.status}">${html(status(article))}</span>`;
  const sourceLocale = PUBLISHED_LOCALES.find(({ id }) => id === SOURCE_LOCALE);
  const guideTitle = t("guide.title");
  const fallbackNotice = t("guide.language-fallback", { language: sourceLocale.nativeName });

  function shell(title, content, { article, root = false } = {}) {
    const assets = root ? "" : "../";
    const local = root ? `${locale}/` : "";
    const current = article ?? null;
    const languages = PUBLISHED_LOCALES.map(({ id, nativeName }) => {
      const currentLocale = id === locale;
      const target = root && currentLocale ? "index.html" : `${assets}${id}/${current ? articlePath(current.id) : "index.html"}`;
      return `<li>${link(target, html(nativeName), ` lang="${id}" hreflang="${id}" data-locale="${id}"${currentLocale ? ' aria-current="page"' : ""}`)}</li>`;
    }).join("");
    const navigation = chapters.map(({ id, articles }) => {
      const inChapter = current?.chapter === id;
      const neighbors = inChapter && id !== "learning" ? `<ul>${articles.map(item => `<li>${link(articlePath(item.id), label(item), item.id === current.id ? ' aria-current="page"' : "")}</li>`).join("")}</ul>` : "";
      return `<li>${link(`index.html#chapter-${id}`, html(chapterTitle(id)), inChapter ? ' aria-current="location"' : "")}${neighbors}</li>`;
    }).join("");
    const format = new Intl.NumberFormat(locale);
    const percentage = new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 1 });
    const counts = [[copy.original, totals.original], [copy.candidate, totals.candidate], [copy.untranslated, totals.fallback]];
    const coverage = `<dl class="coverage">${counts.map(([name, n]) => `<div><dt>${html(name)}</dt><dd>${format.format(n)} / ${format.format(totals.total)} <small>(${percentage.format(n / totals.total)})</small></dd></div>`).join("")}</dl>`;
    return `<!doctype html>
<html lang="${locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
${edition === "preview" ? '<meta name="robots" content="noindex,nofollow">' : ""}<title>${html(title)} · ${html(copy.product)} v${version}</title>
<link rel="stylesheet" href="${assets}style.css"><script defer src="${local}search-index.js"></script><script defer src="${assets}manual.js"></script></head>
<body><a class="skip" href="#main">${html(copy.skip)}</a>
<header class="masthead"><div class="masthead-inner">
  <a class="brand" href="${local}index.html"><span class="brand-mark" aria-hidden="true"><b></b></span><span>${html(copy.product)}<small>${html(guideTitle)}</small></span></a>
  <span class="edition">v${version}${edition === "preview" ? ` <span>${html(copy.preview)}</span>` : ""}</span>
  <details class="languages" id="language-picker"><summary>${html(copy.language)} <span lang="${locale}">${html(profile.nativeName)}</span></summary><ul>${languages}</ul></details>
</div></header>
<div class="layout">
  <details class="sidebar" id="contents" open><summary>${html(t("guide.contents"))}</summary><nav aria-label="${html(t("guide.contents"))}"><ul>${navigation}</ul></nav></details>
  <main id="main" tabindex="-1">
    <form role="search" class="search" id="manual-search" hidden data-prefix="${local}" data-empty="${html(t("learning.empty"))}" data-fallback="${html(copy.untranslated)}" data-candidate="${html(copy.candidate)}">
      <label for="q">${html(t("learning.search"))}</label><input id="q" type="search" autocomplete="off" maxlength="120" aria-controls="search-results"></form>
    <div id="search-results" class="search-results" hidden><p role="status" id="search-status"></p><ul id="search-items"></ul></div>
    ${translationStatus === "in-progress" ? `<p class="translation-notice">${html(copy.inProgress)}</p>` : ""}
    ${content}
  </main>
</div>
<footer class="site-footer"><details id="translation-coverage"><summary>${html(copy.coverage)}</summary>${coverage}</details>
<p>${html(copy.attribution)} ${link(assets + "notices.html", html(copy.notices), ' hreflang="ja"')}</p></footer>
</body></html>\n`;
  }

  function landing(root = false) {
    const prefix = root ? `${locale}/` : "";
    const titleLinks = ["install", "quickstart", "basic-controls"].map(id => byId.get(id));
    const lead = `<div class="hero"><div><h1>${html(guideTitle)}</h1><ul>${titleLinks.map(article => `<li>${link(prefix + articlePath(article.id), label(article))}</li>`).join("")}</ul></div>`;
    const map = guideImage("exploration-full-map", locale);
    figures.set(map.file, map);
    const hero = `${lead}<figure>${link(prefix + articlePath("exploration", "map"), `<img src="${root ? "" : "../"}images/${map.file}" alt="${html(t(map.alt))}" width="${map.width}" height="${map.height}">`)}
      <figcaption>${html(t(map.caption))} <small>${html(copy.referenceImage)}</small></figcaption></figure></div>`;
    const articleList = entries => `<ul class="contents-list">${entries.map(article => `<li>${link(prefix + articlePath(article.id), label(article))}${article.status === "fallback" ? state(article) : ""}</li>`).join("")}</ul>`;
    const contents = chapters.map(({ id, articles }) => {
      const list = id === "learning" ? domainIds.map(domain => `<details class="topic" id="topic-${domain}"><summary>${html(t(`learning.domains.${domain}`))}</summary>
        ${levelIds.map(level => `<h3>${html(t(`learning.levels.${level}`))}</h3>${articleList(articles.filter(item => item.domain === domain && item.level === level))}`).join("")}</details>`).join("") : articleList(articles);
      return `<section class="chapter" id="chapter-${id}"><h2>${html(chapterTitle(id))}</h2>${list}</section>`;
    }).join("\n");
    return shell(guideTitle, hero + `<div class="chapters">${contents}</div>`, { root });
  }

  function articlePage(article, rendered) {
    const chapterHref = `index.html#chapter-${article.chapter}`;
    const { body, related } = rendered;
    const position = all.indexOf(article);
    const adjacent = [["previous", all[position - 1]], ["next", all[position + 1]]].filter(([, item]) => item).map(([direction, item]) =>
      link(articlePath(item.id), `<small>${html(t(`guide.${direction}`, { title: "" }).trim())}</small>${label(item)}`, ` rel="${direction === "previous" ? "prev" : "next"}"`)).join("");
    const links = [...new Set(related)].filter(id => id !== article.id).map(id => {
      const item = byId.get(id);
      if (!item) throw new Error(`Unknown related article ${id} in ${article.id}`);
      return `<li>${link(articlePath(id), label(item))}</li>`;
    }).join("");
    const learning = article.chapter === "learning" ? `<a href="index.html#topic-${article.domain}">${html(t(`learning.domains.${article.domain}`))}</a><span>${html(t(`learning.levels.${article.level}`))}</span>` : "";
    const bodyTitle = `<h1>${label(article)}</h1>`;
    const notices = article.status === "fallback" ? `${state(article)} <span>${html(fallbackNotice)}</span>` : state(article);
    const safetyKeys = ["settings.import-save.label", "settings.import-save.description", "dialog.change-save",
      "dialog.apply-save-change", "dialog.cancel-confirmation"];
    let saveNotice = "";
    if (article.id === "save-data" && article.status === "fallback") {
      if (safetyKeys.some(key => languageOf(key) !== locale)) throw new Error("Missing localized save warning for " + locale);
      const [name, warning, dialog, apply, cancel] = safetyKeys.map(key => t(key));
      saveNotice = `<aside class="translation-notice" id="save-warning"><strong>${html(name)}</strong>
        <p>${html(warning)}</p><p>${html(dialog)} · <kbd>${html(apply)}</kbd> / <kbd>${html(cancel)}</kbd></p></aside>`;
    }
    const content = `<div class="breadcrumb">${link(chapterHref, html(chapterTitle(article.chapter)))}${learning}</div>
<div class="article-heading" id="${anchor(article.id)}" tabindex="-1">${bodyTitle}<p>${notices}</p></div>
${saveNotice}
<article lang="${article.locale}" aria-label="${html(article.title)}">${body}</article>
${links ? `<section class="related"><h2>${html(t("learning.related"))}</h2><ul>${links}</ul></section>` : ""}
<nav class="pagination" aria-label="${html(guideTitle)}">${adjacent}</nav>`;
    return shell(article.title, content, { article });
  }

  return { landing, articlePage };
}
