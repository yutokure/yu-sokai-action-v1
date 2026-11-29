import { WORKSHOP_ANALYSIS_LESSON, WORKSHOP_LESSON } from "./workshop.js";
import { BLOCK_DIM_LESSON } from "./block-dim.js";
import { learningArticles } from "../learning/catalog.js";

export const TUTORIAL_SUCCESS_SECONDS = 1.2;

const basicSteps = Object.freeze([
  Object.freeze({ id: "move", action: "move", distance: 2.5 }),
  Object.freeze({ id: "dash", action: "dash", distance: 2.5 }),
  Object.freeze({ id: "sword-hit", action: "hit", weapon: "sword" }),
  Object.freeze({ id: "switch-weapon", action: "switch", weapon: "gun" }),
  Object.freeze({ id: "gun-hit", action: "hit", weapon: "gun" }),
  Object.freeze({ id: "defeat", action: "defeat" }),
  Object.freeze({ id: "experience", action: "experience" }),
  Object.freeze({ id: "recover", action: "health" }),
  Object.freeze({ id: "level-up", action: "level-up" }),
  Object.freeze({ id: "pause", action: "pause" }),
  Object.freeze({ id: "map", action: "map" }),
  Object.freeze({ id: "stairs", action: "floor", floor: 2 }),
  Object.freeze({ id: "clear", action: "clear" })
]);

export const BASIC_LESSON = Object.freeze({
  id: "basic",
  titleKey: "tutorial.basic.title",
  articleId: "basic-controls",
  steps: basicSteps
});

const combatSteps = {
  "combat-use": [{ id: "blocked", action: "blocked", weapon: "gun" }, { id: "clear-line", action: "hit", weapon: "gun" }],
  "combat-analysis": [{ id: "near", action: "hit", weapon: "gun", targetDistance: 2 },
    { id: "far", action: "hit", weapon: "gun", targetDistance: 8 }]
};

const extendedLessons = learningArticles.filter(article => article.lessons.includes(article.id)).map(article => {
  if (article.id === WORKSHOP_ANALYSIS_LESSON.id) return WORKSHOP_ANALYSIS_LESSON;
  const combat = combatSteps[article.id];
  return Object.freeze({
    id: article.lessons[0], articleId: article.id,
    kind: combat ? "combat" : "exercise", titleKey: article.comparison ? null : `learning.${article.id}`,
    steps: Object.freeze((combat ?? [{ id: "practice", action: "practice" }]).map(step => Object.freeze(step)))
  });
});

const lessonsById = new Map([BASIC_LESSON, WORKSHOP_LESSON, BLOCK_DIM_LESSON, ...extendedLessons]
  .map(lesson => [lesson.id, lesson]));

export function tutorialLesson(id) {
  return lessonsById.get(id) ?? null;
}

export function createTutorialSession(lessonId, runId, stepId = null) {
  const lesson = tutorialLesson(lessonId);
  if (!lesson || typeof runId !== "string" || !runId) throw new TypeError("Invalid tutorial session");
  const checkpoint = lesson.steps.findIndex(step => step.id === stepId);
  return { lesson, runId, index: Math.max(0, checkpoint), distance: 0, successRemaining: null, skipped: false, finished: false };
}

export function currentTutorialStep(session) {
  return session.finished ? null : session.lesson.steps[session.index];
}

export function observeTutorialEvent(session, event) {
  const step = currentTutorialStep(session);
  if (!step || session.successRemaining !== null || event?.runId !== session.runId || event.action !== step.action) return false;
  if (session.lesson.kind === "combat" && (event.stepId !== step.id
      || !Number.isFinite(event.actual) || (step.action === "blocked" ? event.actual !== 0 : event.actual <= 0))) return false;
  if (step.weapon && event.weapon !== step.weapon) return false;
  if (step.floor && event.floor !== step.floor) return false;
  if (step.targetDistance && !(Number.isFinite(event.combatDistance)
      && Math.abs(event.combatDistance - step.targetDistance) <= 0.1)) return false;
  if (step.distance) {
    if (!Number.isFinite(event.distance) || event.distance <= 0) return false;
    session.distance += event.distance;
    if (session.distance < step.distance) return false;
  }
  if (session.lesson.kind === "combat") session.observedDamage = event.actual ?? 0;
  session.successRemaining = TUTORIAL_SUCCESS_SECONDS;
  return true;
}

export function tickTutorialSuccess(session, elapsed) {
  if (session.successRemaining === null) return false;
  session.successRemaining = Math.max(0, session.successRemaining - elapsed);
  return session.successRemaining === 0;
}

export function resetTutorialStep(session) {
  session.distance = 0;
  session.successRemaining = null;
  if (session.lesson.kind === "combat") session.observedDamage = null;
}

export function advanceTutorial(session, { skip = false } = {}) {
  if (session.finished || (session.successRemaining === null ? !skip : session.successRemaining > 0)) return false;
  if (session.successRemaining === null) session.skipped = true;
  session.index += 1;
  resetTutorialStep(session);
  session.finished = session.index === session.lesson.steps.length;
  return true;
}
