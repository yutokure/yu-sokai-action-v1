const levels = Object.freeze(["intro", "use", "analysis"]);
const additionalLessons = { "game-design-analysis": ["workshop"] };

const curriculum = [
  ["growth", "game", "combat", "basic"],
  ["explore", "game", "exploration", "basic"],
  ["challenge-play", "game", "challenge"],
  ["generation", "game", "free-play"],
  ["world-visits", "game", "generated-worlds"],
  ["block-combine", "game", "block-dim", "block-dim"],
  ["create-world", "game", "workshop", "workshop"],
  ["mod-workflow", "game", "mods"],
  ["play-setup", "game", "settings", "basic"],
  ["math-log", "math", "power-intro"],
  ["math-towers", "math", "power-intro"],
  ["math-chance", "math", "free-play"],
  ["math-combinations", "math", "block-dim"],
  ["audio-wave", "audio", "music"],
  ["audio-level", "audio", "eq-intro"],
  ["audio-deesser", "audio", "music"],
  ["audio-dynamics", "audio", "audio-level-intro"],
  ["audio-playback", "audio", "music"],
  ["image-collision", "computing", "maze-intro"],
  ["visual-materials", "computing", "workshop"],
  ["generation-compute", "computing", "maze-intro"],
  ["dependency-graph", "computing", "mods"],
  ["game-design", "computing", "workshop", ["game-design-intro", "workshop"]]
];

const series = [
  ["combat", "game", "combat", ["basic", "combat-use", "combat-analysis"]],
  ["power", "math", "combat", ["power-intro", "power-use", "power-analysis"]],
  ["eq", "audio", "music", ["eq-intro", "eq-use", "eq-analysis"]],
  ["maze", "computing", "free-play", ["maze-intro", "maze-use", "maze-analysis"]],
  ...curriculum.map(([id, domain, prerequisite, intro]) => [id, domain, prerequisite,
    [intro ?? `${id}-intro`, `${id}-use`, `${id}-analysis`], true])
];

export const learningArticles = Object.freeze(series.flatMap(([id, domain, introduction, lessons, comparison = false]) =>
  levels.map((level, index) => Object.freeze({
    id: `${id}-${level}`,
    series: id,
    domain,
    level,
    comparison,
    anchors: Object.freeze(["learn", "try"]),
    lessons: Object.freeze([lessons[index]].flat().concat(additionalLessons[`${id}-${level}`] ?? [])),
    prerequisite: index > 0 ? `${id}-${levels[index - 1]}` : introduction
  }))
));

const articlesById = new Map(learningArticles.map(article => [article.id, article]));

export function learningArticle(id) {
  return articlesById.get(id) ?? null;
}

export function relatedLearningArticles(id) {
  return learningArticles.filter(article => article.prerequisite === id);
}

export function learningLessonUsesArticle(lessonId, articleId) {
  return learningArticle(articleId)?.lessons.includes(lessonId) ?? false;
}
