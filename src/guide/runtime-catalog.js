import { SOURCE_LOCALE, localeFallbackChain } from "../localization/index.js";
import { BASIC_LESSON } from "../tutorial/session.js";
import { learningArticle, learningArticles } from "../learning/catalog.js";
import { japaneseGuideArticles } from "./articles/ja.js";
import { guideSlug, parseGuideMarkup } from "./markup.js";
import "./ja-guide.js";
import "../learning/messages.js";

export const GUIDE_HOME_ARTICLE = "basic-controls";

const chapters = [
  ["start", ["basic-controls", "introduction"]],
  ["play", ["exploration", "combat", "challenge", "free-play", "mugen-jigen", "generated-worlds", "block-dim"]],
  ["create", ["workshop"]],
  ["settings", ["mods", "music", "settings", "troubleshooting", "glossary"]]
];

const availableArticles = new Map([
  ["basic-controls", { anchors: ["move", "map", "guide-navigation"], lessons: [BASIC_LESSON.id] }],
  ["introduction", { anchors: ["first-adventure", "modes"], lessons: [] }],
  ["exploration", { anchors: ["map", "stairs"], lessons: [] }],
  ["combat", { anchors: ["combat", "growth", "battle-end"], lessons: [] }],
  ["challenge", { anchors: ["select", "layouts", "resume"], lessons: [] }],
  ["free-play", { anchors: ["depart", "generation", "resume"], lessons: [] }],
  ["mugen-jigen", { anchors: ["visits", "resume"], lessons: [] }],
  ["generated-worlds", { anchors: ["select", "seed", "resume"], lessons: [] }],
  ["workshop", { anchors: ["edit", "regenerate", "playtest", "projects"], lessons: ["workshop"] }],
  ["block-dim", { anchors: ["dimensions", "launch"], lessons: ["block-dim"] }],
  ["mods", { anchors: ["dependencies", "saves"], lessons: [] }],
  ["music", { anchors: ["player", "effects", "analyze"], lessons: [] }],
  ["settings", { anchors: ["options", "saves", "continue"], lessons: [] }],
  ["troubleshooting", { anchors: ["problems"], lessons: [] }],
  ["glossary", { anchors: ["play-terms", "create-terms"], lessons: [] }]
]);
const originalDomains = { music: "audio" };
const byLanguage = new Map([[SOURCE_LOCALE, new Map(Object.entries(japaneseGuideArticles))]]);
const guideLoaders = {
  en: async () => (await import("./articles/en.js")).englishGuideArticles,
  ko: async () => (await import("./articles/ko.js")).koreanGuideArticles,
  "zh-Hans": async () => (await import("./articles/zh-Hans.js")).simplifiedChineseGuideArticles,
  fr: async () => (await import("./articles/fr.js")).frenchGuideArticles,
  es: async () => (await import("./articles/es.js")).spanishGuideArticles,
  de: async () => (await import("./articles/de.js")).germanGuideArticles,
  "pt-BR": async () => (await import("./articles/pt-BR.js")).brazilianPortugueseGuideArticles,
  ru: async () => (await import("./articles/ru.js")).russianGuideArticles,
  it: async () => (await import("./articles/it.js")).italianGuideArticles
};
const compiled = new Map();
const searchIndex = new Map();
const learningByLanguage = new Map();
const guideLoads = new Map();
const learningLoads = new Map();
const learningLoaders = {
  "ja": () => import("../learning/articles/ja.js"),
  "en": () => import("../learning/articles/en.js"),
  "ko": () => import("../learning/articles/ko.js"),
  "zh-Hans": () => import("../learning/articles/zh-Hans.js"),
  "fr": () => import("../learning/articles/fr.js"),
  "es": () => import("../learning/articles/es.js"),
  "de": () => import("../learning/articles/de.js"),
  "pt-BR": () => import("../learning/articles/pt-BR.js"),
  "ru": () => import("../learning/articles/ru.js"),
  "it": () => import("../learning/articles/it.js")
};

function loadArticles(locale, catalog, pending, load) {
  if (catalog.has(locale)) return Promise.resolve(false);
  if (!pending.has(locale)) {
    pending.set(locale, load().then(articles => {
      catalog.set(locale, articles);
      searchIndex.clear();
      return true;
    }).finally(() => pending.delete(locale)));
  }
  return pending.get(locale);
}

export async function loadGuideArticles(requestedLocale) {
  const locales = localeFallbackChain(requestedLocale).filter(locale => Object.hasOwn(guideLoaders, locale));
  const results = await Promise.all(locales.map(locale => loadArticles(locale, byLanguage, guideLoads, async () =>
    new Map(Object.entries(await guideLoaders[locale]())))));
  return results.some(Boolean);
}

export async function loadGuideLearning(requestedLocale) {
  // Load Japanese articles alongside the requested language so missing translated articles remain readable.
  const locales = localeFallbackChain(requestedLocale).filter(locale => Object.hasOwn(learningLoaders, locale));
  const results = await Promise.allSettled(locales.map(locale => loadArticles(locale, learningByLanguage, learningLoads, async () => {
    const { default: articles } = await learningLoaders[locale]();
    return new Map(articles.map(article => [article.id, article]));
  })));
  if (results.some(result => result.status === "fulfilled" && result.value)) return true;
  const failure = results.find(result => result.status === "rejected");
  if (failure) throw failure.reason;
  return false;
}

const images = new Map([
  ["adventure-overview", {
    file: "adventure-overview.png",
    bytes: 82_359,
    width: 1280,
    height: 720,
    state: "provisional",
    capture: Object.freeze({
      buildId: "54ddc95b95fce77c9a9230a4573bc8b2f0d17c19c948de292349cf522aa816e9",
      article: "basic-controls",
      lesson: BASIC_LESSON.id,
      step: "move",
      input: "keyboard",
      locale: "ja"
    }),
    alt: "guide.figure.controls.alt",
    caption: "guide.figure.controls.caption",
    labels: [
      { x: 52.6, y: 43.5, text: "guide.figure.controls.hero" },
      { x: 83.8, y: 15, text: "guide.figure.controls.map" }
    ]
  }],
  ["music-effects", {
    file: "music-effects.png", width: 1216, height: 372, bytes: 61_623,
    capture: Object.freeze({
      buildId: "53a4a9ff8561229e8605dfdd4c18df36ece652e9bf9bdf9e75581bc8b54e22c6",
      article: "music", section: "effects", input: "mouse-and-keyboard", locale: "ja",
      route: "Play → Challenge → Beginner's Forest → Pause → Music → Open Music Player → Sound Quality"
    }),
    alt: "guide.figure.music-effects.alt", caption: "guide.figure.music-effects.caption", labels: []
  }],
  ["workshop-playtest", {
    file: "workshop-playtest.png", width: 1260, height: 405, bytes: 55_565,
    capture: Object.freeze({
      buildId: "53a4a9ff8561229e8605dfdd4c18df36ece652e9bf9bdf9e75581bc8b54e22c6",
      article: "workshop", section: "playtest", input: "mouse-and-keyboard", locale: "ja",
      route: "Other → My Worlds → New Blank World → Popit → Goodies Bag → Enemy → Live Playtest"
    }),
    alt: "guide.figure.workshop-playtest.alt", caption: "guide.figure.workshop-playtest.caption", labels: []
  }],
  ["workshop-placement", {
    file: "workshop-placement.png", width: 370, height: 175, bytes: 13_389,
    capture: Object.freeze({
      buildId: "53a4a9ff8561229e8605dfdd4c18df36ece652e9bf9bdf9e75581bc8b54e22c6",
      article: "workshop", section: "edit", input: "mouse-and-keyboard", locale: "ja",
      route: "Other → My Worlds → New Blank World → Place Banner → Popit Cursor → Drag"
    }),
    alt: "guide.figure.workshop-placement.alt", caption: "guide.figure.workshop-placement.caption", labels: []
  }],
  ["mugen-jigen-visit-progress", {
    file: "mugen-jigen-visit-progress.png", width: 1212, height: 672, bytes: 60_525,
    capture: Object.freeze({
      buildId: "53a4a9ff8561229e8605dfdd4c18df36ece652e9bf9bdf9e75581bc8b54e22c6",
      article: "mugen-jigen", section: "visits", input: "mouse-and-keyboard", locale: "ja",
      route: "Play → Mugen Jigen → Begin Adventure → Full Map"
    }),
    alt: "guide.figure.mugen-visit.alt", caption: "guide.figure.mugen-visit.caption", labels: []
  }],
  ...[
    ["combat-sword", "combat", 18_265, "sword-hit"],
    ["combat-gun", "combat", 15_172, "gun-hit"],
    ["reward-exp", "growth", 12_170, "experience"],
    ["reward-hp", "growth", 8_929, "recover"]
  ].map(([id, section, bytes, step]) => [id, {
    file: `${id}.png`, width: 394, height: 196, bytes,
    capture: Object.freeze({
      buildId: "53a4a9ff8561229e8605dfdd4c18df36ece652e9bf9bdf9e75581bc8b54e22c6",
      article: "combat", section, lesson: BASIC_LESSON.id, step, input: "mouse-and-keyboard", locale: "ja"
    }),
    alt: `guide.figure.${id}.alt`, caption: `guide.figure.${id}.caption`, labels: []
  }]),
  ...[
    ["exploration-full-map", "exploration", "map", 1212, 672, 56_781, "map", "Play → Challenge → Beginner's Forest → Full Map"],
    ["challenge-world-selection", "challenge", "select", 1100, 550, 150_750, "challenge", "Play → Challenge"],
    ["free-play-generator-settings", "free-play", "generation", 1191, 672, 155_756, "freeplay", "Play → Free Play → Advanced Generation"],
    ["generated-worlds-world-selection", "generated-worlds", "select", 1078, 694, 135_175, "mme", "Play → MME → Choose World"],
    ["block-dim-dimension", "block-dim", "dimensions", 1216, 278, 59_127, "blockdim", "Play → BlockDim → Combination Details"],
    ["workshop-puppet", "workshop", "edit", 700, 370, 34_390, "workshop", "Other → My Worlds → New Blank World → Tab"],
    ["mods-install", "mods", "dependencies", 958, 139, 33_124, "mods", "Mod Manager"],
    ["settings-save-data", "settings", "saves", 1160, 225, 25_253, "settings", "Settings → Data"]
  ].map(([id, article, section, width, height, bytes, key, route]) => [id, {
    file: `${id}.png`, width, height, bytes,
    capture: Object.freeze({
      buildId: "a159c9a3569e01ed5d7c4099995b01a84e48fd1f2ea63306764ccb40e9870916",
      article, section, route, input: "keyboard", locale: "ja"
    }),
    alt: `guide.figure.${key}.alt`, caption: `guide.figure.${key}.caption`, labels: []
  }]),
  ...[
    ["maze-paths", "maze-use", 1040, 550, 25_291, "game-generator"],
    ["eq-measurements", "eq-analysis", 919, 540, 23_896, "chromium-web-audio"]
  ].map(([id, article, width, height, bytes, source]) => [`ltaplus-${id}`, {
    file: `ltaplus-${id}.png`, width, height, bytes,
    capture: Object.freeze({ article, section: "learn", source,
      head: "0ea42d481c52aa9ae08b1c998f116150914e5093" }),
    alt: `learning.figure.${id}.alt`, caption: `learning.figure.${id}.caption`, labels: []
  }])
]);

function compileArticle(id, source, anchors) {
  const parsed = parseGuideMarkup(source, anchors);
  if (!parsed) return null;
  const figures = new Map();
  for (const [imageId, { capture }] of images) {
    if (capture.article !== id || !capture.section) continue;
    if (!figures.has(capture.section)) figures.set(capture.section, []);
    figures.get(capture.section).push({ kind: "figure", id: imageId });
  }
  if (!figures.size) return parsed;
  const blocks = [];
  let section;
  for (const block of parsed) {
    if (block.kind === "heading") {
      if (figures.has(section)) blocks.push(...figures.get(section));
      section = block.anchor;
    }
    blocks.push(block);
  }
  if (figures.has(section)) blocks.push(...figures.get(section));
  return blocks;
}

export function resolveGuideArticle(id, requestedLocale) {
  if (!guideSlug(id)) return null;
  const learning = learningArticle(id);
  const metadata = learning ?? availableArticles.get(id);
  if (!metadata) return null;
  const chain = localeFallbackChain(requestedLocale);
  const translations = learning ? learningByLanguage : byLanguage;
  for (const locale of chain) {
    const variant = translations.get(locale)?.get(id);
    if (!variant?.title || typeof variant.title !== "string" || variant.title.length > 160) continue;
    const key = `${locale}.${id}`;
    if (!compiled.has(key)) compiled.set(key, compileArticle(id, variant.source, metadata.anchors));
    const blocks = compiled.get(key);
    if (!blocks) continue;
    return { id, locale, title: variant.title, blocks, lessons: metadata.lessons, fallback: locale !== chain[0],
      search: variant.search ?? [], practice: variant.practice, sourceRevision: variant.sourceRevision,
      level: learning?.level ?? "intro", domain: learning?.domain ?? originalDomains[id] ?? "game" };
  }
  return null;
}

export function guideContents(locale, filters = {}) {
  const { includeLearning = false, onlyPractices = false, level = "all", domain = "all", query = "" } = filters;
  const language = localeFallbackChain(locale)[0];
  const words = query.normalize("NFKC").toLocaleLowerCase(language).trim().split(/\s+/u).filter(Boolean);
  const entries = includeLearning ? [...chapters, ["learning", learningArticles.map(article => article.id)]] : chapters;
  return entries.flatMap(([id, articles]) => {
    const visible = articles.flatMap(articleId => {
      const article = resolveGuideArticle(articleId, locale);
      if (!article || onlyPractices && !article.lessons.length
          || level !== "all" && article.level !== level || domain !== "all" && article.domain !== domain) return [];
      const item = { id: article.id, title: article.title };
      if (!words.length) return [item];
      const key = `${language}.${article.id}`;
      if (!searchIndex.has(key)) {
        const translations = learningArticle(articleId) ? learningByLanguage : byLanguage;
        const source = translations.get(article.locale)?.get(articleId)?.source;
        searchIndex.set(key, [article.title, ...article.search, source].join(" ").normalize("NFKC").toLocaleLowerCase(language));
      }
      const index = searchIndex.get(key);
      return words.every(word => index.includes(word)) ? [item] : [];
    });
    return visible.length ? [{ id, articles: visible }] : [];
  });
}

export function guideArticleLink(id, anchor, locale) {
  const article = resolveGuideArticle(id, locale);
  return Boolean(article && (anchor == null || article.blocks.some(block => block.kind === "heading" && block.anchor === anchor)));
}

export function guideImage(id, requestedLocale = SOURCE_LOCALE) {
  const base = guideSlug(id) && images.get(id);
  if (!base) return null;
  const variant = localeFallbackChain(requestedLocale).map(locale => base.variants?.get(locale)).find(Boolean);
  const image = variant ? { ...base, ...variant } : base;
  if (!image || !/^[a-z0-9-]+\.(?:png|webp)$/u.test(image.file)
      || !Number.isSafeInteger(image.bytes) || image.bytes < 1 || image.bytes > 256 * 1024
      || image.width < 1 || image.height < 1 || image.width * image.height > 1_200_000) return null;
  return { id, ...image, url: new URL(`../../assets/guide/${image.file}`, import.meta.url).href };
}
