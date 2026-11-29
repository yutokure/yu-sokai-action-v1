import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { guideArticleLink, guideContents, guideImage, loadGuideLearning, resolveGuideArticle } from "../src/guide/catalog.js";
import { learningArticle, learningArticles } from "../src/learning/catalog.js";
import { diagonalObservation, mazeObservation, powerObservation } from "../src/learning/exercises.js";
import { createTutorialSession, observeTutorialEvent, tutorialLesson } from "../src/tutorial/session.js";
import { createLocalization, LOCALES, sourceMessageTemplates } from "../src/localization/index.js";
import { learningCandidateEntries } from "../src/localization/candidates/learning.js";
import japaneseLearning from "../src/learning/articles/ja.js";

function protectedLinks(tokens) {
  return tokens.flatMap(token => {
    if (token.kind === "key") return [[token.kind, token.text]];
    if (token.kind === "article" || token.kind === "lesson") return [[token.kind, token.id, token.anchor]];
    return [];
  });
}

function protectedStructure(block) {
  switch (block.kind) {
    case "heading": return [block.kind, block.level, block.anchor];
    case "figure": return [block.kind, block.id];
    case "list": return [block.kind, block.items.map(protectedLinks)];
    case "table": return [block.kind, block.header.length, block.rows.map(row => row.map(protectedLinks))];
    default: return [block.kind, protectedLinks(block.text)];
  }
}

test("learning registration preserves old access paths and links every new article and practice", async () => {
  assert.equal(guideContents("ja").flatMap(({ articles }) => articles).length, 15);
  await loadGuideLearning("ja");
  const learning = guideContents("ja", { includeLearning: true }).find(chapter => chapter.id === "learning").articles;
  assert.deepEqual(learning.map(({ id }) => id), learningArticles.map(({ id }) => id));
  for (const article of learningArticles) {
    assert.ok(guideArticleLink(article.id, "try", "ja"), article.id);
    const predecessors = new Set([article.id]);
    for (let id = article.prerequisite; id; id = learningArticle(id)?.prerequisite) {
      assert.ok(resolveGuideArticle(id, "ja"));
      assert.ok(!predecessors.has(id), id);
      predecessors.add(id);
    }
    assert.ok(article.lessons.every(lessonId => tutorialLesson(lessonId)), article.id);
    const content = resolveGuideArticle(article.id, "ja");
    const input = block => block.text ?? block.items?.flat() ?? block.rows?.flat(2) ?? [];
    const links = content.blocks.filter(block => block.kind !== "heading").flatMap(input);
    for (const link of links) {
      if (link.kind === "article") assert.ok(guideArticleLink(link.id, link.anchor, "ja"), `${article.id} → ${link.id}#${link.anchor}`);
      if (link.kind === "lesson") assert.ok(article.lessons.includes(link.id), `${article.id} → ${link.id}`);
    }
    assert.ok(article.lessons.every(id => links.some(token => token.kind === "lesson" && token.id === id)), article.id);
    if (article.comparison && article.lessons.includes(article.id)) {
      assert.ok(content.practice?.cases.length && content.practice.fields.length, article.id);
    }
  }
  assert.equal(resolveGuideArticle("combat-intro", "ja").lessons[0], "basic");
  for (const [series, articles] of Map.groupBy(learningArticles, article => article.series)) {
    assert.deepEqual(articles.map(article => article.level), ["intro", "use", "analysis"], series);
  }
});

test("learning searches aliases and intersects domain with level without changing old anchors", async () => {
  await loadGuideLearning("ja");
  const articles = filters => guideContents("ja", { includeLearning: true, ...filters }).flatMap(chapter => chapter.articles.map(article => article.id));
  assert.ok(articles({ domain: "audio", query: "ＥＱ" }).includes("eq-intro"));
  assert.ok(articles({ domain: "math", query: "巨大数" }).includes("power-intro"));
  for (const query of ["曲順", "並べ替え", "リンク解除"]) assert.ok(articles({ query }).includes("music"), query);
  for (const query of ["選択曲を解析", "未解析曲", "全曲を解析", "解析を中止", "解析キャッシュを消去"]) {
    assert.ok(articles({ query }).includes("music"), query);
  }
  assert.ok(guideArticleLink("music", "analyze", "ja"));
  for (const query of ["Research Lab", "研究ラボ"]) assert.ok(articles({ query }).includes("generation-use"), query);
  assert.deepEqual(articles({ domain: "math", level: "analysis" }),
    learningArticles.filter(article => article.domain === "math" && article.level === "analysis").map(article => article.id));
  assert.deepEqual(articles({ domain: "audio", level: "analysis", query: "not found" }), []);
  assert.ok(guideArticleLink("combat", "growth", "ja"));
});

test("isolated observations use actual combat-power and maze results", () => {
  assert.equal(powerObservation(71, "manoku").display, "10億");
  assert.equal(powerObservation(71, "scientific").display, "1.00×10⁹");
  assert.equal(powerObservation(5100, "comma").digits, 512);
  assert.equal(powerObservation(5101, "comma").digits, 513);
  const first = mazeObservation(27);
  assert.deepEqual(first, mazeObservation(27));
  const second = mazeObservation(28);
  assert.notDeepEqual(first.grid, second.grid);
  assert.deepEqual([first.count, first.distance, second.count, second.distance], [97, 36, 97, 44]);
  assert.equal(diagonalObservation().distance, -1);
});

test("a combat comparison accepts a matching hit only once for this run, step and distance", () => {
  const session = createTutorialSession("combat-analysis", "trial", "far");
  const hit = { action: "hit", weapon: "gun", runId: "trial", stepId: "far", combatDistance: 8, actual: 2 };
  assert.equal(observeTutorialEvent(session, { ...hit, runId: "old-run" }), false);
  assert.equal(observeTutorialEvent(session, { ...hit, stepId: "near" }), false);
  assert.equal(observeTutorialEvent(session, { ...hit, weapon: "sword" }), false);
  assert.equal(observeTutorialEvent(session, { ...hit, actual: 0 }), false);
  assert.equal(observeTutorialEvent(session, { ...hit, combatDistance: 7 }), false);
  assert.equal(observeTutorialEvent(session, hit), true);
  assert.equal(session.observedDamage, 2);
  assert.equal(observeTutorialEvent(session, hit), false);
});

test("every candidate has native learning articles, controls and figure descriptions", async () => {
  const keys = sourceMessageTemplates().filter(([key]) => key.startsWith("learning.")).map(([key]) => key);
  for (const { id: locale } of LOCALES) {
    await loadGuideLearning(locale);
    const preview = createLocalization({ preview: true, strict: true });
    if (locale !== "ja") {
      const entries = learningCandidateEntries(locale);
      assert.deepEqual(entries.map(([key]) => key).sort(), [...keys].sort(), locale);
      assert.ok(preview.setLocale(locale, { entries }));
    }
    for (const { id } of learningArticles) {
      const article = resolveGuideArticle(id, locale);
      assert.equal(article?.locale, locale, id);
      assert.ok(article.lessons.every(lessonId => tutorialLesson(lessonId)), id);
      assert.deepEqual(article.blocks.map(protectedStructure), resolveGuideArticle(id, "ja").blocks.map(protectedStructure), `${locale} ${id}`);
      for (const block of article.blocks.filter(block => block.kind === "figure")) {
        const figure = guideImage(block.id, locale);
        assert.ok(preview.t(figure.alt));
        assert.ok(preview.t(figure.caption));
        if (locale !== "ja") continue;
        const png = await readFile(new URL(figure.url));
        assert.equal(png.length, figure.bytes);
        assert.equal(png.readUInt32BE(16), figure.width);
        assert.equal(png.readUInt32BE(20), figure.height);
      }
    }
  }
});

test("learning translations name the Japanese article revision reviewed for localization", async () => {
  const revisions = new Map(japaneseLearning.map(({ id, title, source, search, practice }) => [id,
    createHash("sha256").update(JSON.stringify([title, source, search, practice ?? null])).digest("hex")]));
  for (const { id: locale } of LOCALES) {
    const { default: articles } = await import(`../src/learning/articles/${locale}.js`);
    assert.equal(articles.length, revisions.size, locale);
    for (const article of articles) assert.equal(article.sourceRevision, revisions.get(article.id), `${locale} ${article.id}`);
  }
});

test("localized practice keeps the same condition order, required fields and correct answer", async () => {
  const reference = new Map(japaneseLearning.map(article => [article.id, article.practice]));
  for (const { id: locale } of LOCALES) {
    const { default: articles } = await import(`../src/learning/articles/${locale}.js`);
    for (const { id, practice } of articles) {
      const translated = [practice?.cases?.length, practice?.fields?.length, practice?.choices?.length, practice?.correct];
      const original = reference.get(id);
      assert.deepEqual(translated, [original?.cases?.length, original?.fields?.length, original?.choices?.length, original?.correct], `${locale} ${id}`);
      if (practice?.choices) {
        assert.ok(practice.question?.trim() && practice.hint?.trim() && practice.explanation?.trim(), `${locale} ${id}`);
        assert.ok(Number.isInteger(practice.correct) && practice.choices[practice.correct]?.trim(), `${locale} ${id}`);
      }
    }
  }
});

test("arbitrary learning translations stay transient and isolated in native review mode", () => {
  const entries = [["learning.chapter", "Review-only learning title"]];
  const normal = createLocalization();
  normal.setLocale("de", { nativeReview: true, entries });
  assert.equal(normal.locale, "ja");
  assert.notEqual(normal.t("learning.chapter"), entries[0][1]);
  const review = createLocalization({ allowNativeReview: () => true });
  assert.equal(review.setLocale("de", { entries }), false);
  assert.ok(review.setLocale("de", { nativeReview: true, entries }));
  assert.equal(review.locale, "de");
  assert.equal(review.t("learning.chapter"), entries[0][1]);
  assert.equal(createLocalization({ allowNativeReview: () => true }).locale, "ja");
  assert.equal(normal.setLocale("de"), false);
});
