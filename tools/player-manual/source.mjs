import { readFile } from "node:fs/promises";
import { guideContents, loadGuideLearning, resolveGuideArticle } from "../../src/guide/catalog.js";
import { createLocalization, SOURCE_LOCALE, sourceMessageTemplates } from "../../src/localization/index.js";
import { tutorialLesson } from "../../src/tutorial/session.js";
import "../../src/tutorial/messages.js";

export const anchor = (id, section) => "guide-" + id + (section ? "-" + section : "");
export const chapterKey = id => id === "learning" ? "learning.chapter" : "guide.chapter." + id;

export function guideRouteFor(t) {
  return [t("tutorial.menu.how-to"), t("tutorial.menu.guide")].join(" → ");
}

export function lessonRoute(id, t) {
  const lesson = tutorialLesson(id);
  if (!lesson) throw new Error("Unknown manual lesson " + id);
  if (lesson.kind) return guideRouteFor(t);
  return [t("tutorial.menu.how-to"), t("tutorial.menu.practice"), t(lesson.titleKey)].join(" → ");
}

export async function loadManualGuide(locale, { published = false } = {}) {
  if (published) {
    await Promise.all([
      import("../../src/localization/ja-shell.js"),
      import("../../src/localization/ja-support-screens.js")
    ]);
  }
  const localization = createLocalization({ preview: true, strict: true });
  let keys = null;
  if (locale !== SOURCE_LOCALE) {
    let entries;
    if (published) {
      const url = new URL("../../src/localization/published/" + locale + ".json", import.meta.url);
      const dictionary = JSON.parse(await readFile(url, "utf8"));
      if (dictionary.locale !== locale || !dictionary.entries?.length || dictionary.entries.length !== dictionary.entryCount) {
        throw new Error("Invalid published dictionary " + locale);
      }
      entries = dictionary.entries;
    } else {
      const { ltaCandidateEntries } = await import("../../src/localization/candidates/index.js");
      entries = ltaCandidateEntries(locale);
    }
    const known = new Set(sourceMessageTemplates().map(([key]) => key));
    entries = entries.filter(([key]) => known.has(key));
    keys = new Set(entries.map(([key]) => key));
    if (!localization.setLocale(locale, { entries })) throw new Error("No guide dictionary for " + locale);
  }
  await loadGuideLearning(locale);
  const chapters = guideContents(locale, { includeLearning: true }).map(({ id, articles }) => ({
    id,
    articles: articles.map(article => resolveGuideArticle(article.id, locale))
  }));
  return { t: localization.t, chapters, languageOf: key => keys === null || keys.has(key) ? locale : SOURCE_LOCALE };
}
