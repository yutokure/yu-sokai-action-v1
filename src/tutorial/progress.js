import { openAppDatabase } from "../database.js";
import { tutorialLesson } from "./session.js";

const STORAGE_KEY = "tutorialProgress";
const VERSION = 1;
const TERMINAL_STATUSES = new Set(["complete", "skipped", "observed"]);

function readProgress(store, lesson) {
  const entry = store?.version === VERSION ? store.lessons?.[lesson.id] : null;
  if (!entry || !["active", ...TERMINAL_STATUSES].includes(entry.status)) return null;
  if (entry.status === "observed" && lesson.kind !== "exercise") return null;
  if (typeof entry.runId !== "string" || !/^[A-Za-z0-9_-]{1,100}$/.test(entry.runId)) return null;
  if (entry.status === "active" && !lesson.steps.some(step => step.id === entry.stepId)) return null;
  return { status: entry.status, runId: entry.runId, stepId: entry.status === "active" ? entry.stepId : null,
    skipped: entry.skipped === true, completed: entry.completed === true,
    ...((entry.status === "observed" || entry.observed === true) && { observed: true }),
    ...(entry.reflected === true && { reflected: true }) };
}

async function readProgressStore() {
  const database = await openAppDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const request = database.transaction("data").objectStore("data").get(STORAGE_KEY);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally {
    database.close();
  }
}

export async function loadTutorialProgress(lessonId) {
  const lesson = tutorialLesson(lessonId);
  return lesson ? readProgress(await readProgressStore(), lesson) : null;
}

export async function loadTutorialProgressIndex() {
  const stored = await readProgressStore();
  const records = new Map();
  for (const id of Object.keys(stored?.lessons ?? {})) {
    const lesson = tutorialLesson(id);
    const entry = lesson && readProgress(stored, lesson);
    if (entry) records.set(id, entry);
  }
  return records;
}

export async function saveTutorialProgress({ lessonId, runId, status, stepId, skipped, start = false, reflection = false }) {
  const lesson = tutorialLesson(lessonId);
  const entry = { runId, status, stepId, skipped };
  if (start && reflection || !lesson || !readProgress({ version: VERSION, lessons: { [lessonId]: entry } }, lesson)) {
    throw new TypeError("Invalid tutorial progress");
  }
  const database = await openAppDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction("data", "readwrite");
      const store = transaction.objectStore("data");
      let written = false;
      transaction.oncomplete = () => resolve(written);
      transaction.onabort = () => reject(transaction.error);
      const request = store.get(STORAGE_KEY);
      request.onsuccess = () => {
        const previous = readProgress(request.result, lesson);
        if (!start && (previous?.runId !== runId || !reflection && previous.status !== "active")) return;
        const lessons = request.result?.version === VERSION ? request.result.lessons : null;
        const completed = previous?.completed === true || status === "complete";
        const next = reflection ? { ...lessons[lessonId], reflected: true }
          : { ...entry, completed, ...((previous?.observed || status === "observed") && { observed: true }),
            ...(previous?.reflected && { reflected: true }) };
        store.put({ version: VERSION, lessons: { ...lessons, [lessonId]: next } }, STORAGE_KEY);
        written = true;
      };
    });
  } finally {
    database.close();
  }
}
