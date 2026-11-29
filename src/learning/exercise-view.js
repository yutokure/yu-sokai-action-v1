import { tutorialLesson } from "../tutorial/session.js";
import { loadTutorialProgress, saveTutorialProgress } from "../tutorial/progress.js";
import { learningArticle } from "./catalog.js";
import { diagonalObservation, mazeExercises, mazeObservation, powerExercises, powerObservation } from "./exercises.js";

const powerChoices = {
  "power-intro": ["one-hundred-million", "billion", "trillion"],
  "power-use": ["one-m", "one-b", "one-t"],
  "power-analysis": ["512", "513", "514"]
};

const eqConditions = {
  "eq-intro": [["bypass", null], ["center", 1.4]],
  "eq-use": [["bypass", null], ["wide", 0.7], ["narrow", 3]],
  "eq-analysis": [["bypass", null], ["wide", 0.7], ["narrow", 3]]
};
let progressWrites = Promise.resolve();

const comparisonModules = {
  game: async id => {
    const [{ gameComparison }, { workshopComparison }] = await Promise.all([
      import("./comparisons/game.js"), import("./comparisons/game-workshop.js")
    ]);
    return gameComparison(id) ?? workshopComparison(id);
  },
  math: async id => (await import("./comparisons/math.js")).mathComparison(id),
  audio: async id => (await import("./comparisons/audio.js")).audioComparison(id),
  computing: async id => (await import("./comparisons/computing.js")).computingComparison(id)
};

export function createExerciseView({ document, lessonId, localization, resolveArticle, onClose, comparisonResults = null }) {
  const lesson = tutorialLesson(lessonId);
  let article = resolveArticle?.();
  const previousRecord = progressWrites.then(() => loadTutorialProgress(lessonId)).catch(() => null);
  const t = (key, values) => localization.t("learning." + key, values);
  const lifetime = new AbortController();
  const root = document.createElement("section");
  root.className = "guide-panel__exercise";
  const heading = document.createElement("h2");
  const body = document.createElement("div");
  const status = document.createElement("p");
  status.setAttribute("role", "status");
  const feedback = document.createElement("p");
  feedback.setAttribute("aria-live", "polite");
  let runId;
  let outcome;
  let previousOutcome;
  let attemptStarted;
  let stopAudio;
  const buttons = [];
  const copy = [];

  function addText(parent, tag, messageKey, values) {
    const element = document.createElement(tag);
    copy.push(() => { element.textContent = t(messageKey, values); });
    parent.append(element);
    return element;
  }

  function prepareButton(element, action) {
    element.type = "button";
    element.dataset.guideFocus = `exercise:${lessonId}:${buttons.length}`;
    buttons.push(element);
    element.addEventListener("click", () => {
      if (lifetime.signal.aborted) return;
      startAttempt();
      action();
    });
    return element;
  }

  function button(parent, key, action, values) {
    return prepareButton(addText(parent, "button", key, values), action);
  }

  function literalButton(parent, label, action) {
    const control = document.createElement("button");
    control.textContent = label;
    parent.append(control);
    return prepareButton(control, action);
  }

  function persist(state, { start = false, reflection = false } = {}) {
    const record = { lessonId, runId, status: state, stepId: state === "active" ? lesson.steps[0].id : null,
      skipped: state === "skipped", start, reflection };
    progressWrites = progressWrites.then(async () => {
      if (start) await previousRecord;
      return saveTutorialProgress(record);
    }).catch(() => {
      if (!lifetime.signal.aborted) status.textContent = localization.t("tutorial.notice.save-failed");
    });
  }

  function showOutcome() {
    status.textContent = t(`progress.${outcome ?? previousOutcome ?? "active"}`);
  }

  function startAttempt() {
    if (attemptStarted) return;
    attemptStarted = true;
    previousOutcome = null;
    persist("active", { start: true });
    showOutcome();
  }

  function finish(state) {
    if (outcome === state || outcome === "complete") return;
    startAttempt();
    outcome = state;
    persist(state);
    showOutcome();
  }

  let readyToAnswer = () => true;
  function gradeAnswer(id, correct) {
    feedback.textContent = t(correct ? `solution.${id}` : `hint.${id}`);
    if (correct) finish("complete");
  }

  function questions(box, id, choices, answer, onPrediction) {
    const question = document.createElement("fieldset");
    addText(question, "legend", `question.${id}`);
    for (const key of choices) {
      const choice = button(question, `answer.${key}`, () => {
        if (onPrediction) {
          for (const option of question.querySelectorAll("button")) option.setAttribute("aria-pressed", String(option === choice));
          onPrediction(key);
          return;
        }
        if (!readyToAnswer()) {
          feedback.textContent = t("try-first");
          return;
        }
        gradeAnswer(id, key === answer);
      });
      if (onPrediction) choice.setAttribute("aria-pressed", "false");
    }
    box.append(question);
  }

  function power(exercise) {
    let selectedLevel = exercise.levels[0];
    let selectedFormat = exercise.formats[0];
    const observed = new Set();
    const value = document.createElement("output");
    value.setAttribute("aria-live", "polite");
    function show() {
      const { display } = powerObservation(selectedLevel, selectedFormat);
      observed.add(`${selectedLevel}/${selectedFormat}`);
      value.textContent = `${display} J`;
    }
    const levels = document.createElement("fieldset");
    addText(levels, "legend", "level");
    for (const level of exercise.levels) button(levels, "hero-level", () => {
      selectedLevel = level;
      show();
    }, { level });
    const formats = document.createElement("fieldset");
    addText(formats, "legend", "format");
    for (const format of exercise.formats) button(formats, `format.${format}`, () => {
      selectedFormat = format;
      show();
    });
    body.append(levels, formats, value);
    show();
    readyToAnswer = () => exercise.observed.every(condition => observed.has(condition));
    questions(body, lessonId, powerChoices[lessonId], exercise.answer);
  }

  function maze(exercise) {
    const results = [];
    const summary = document.createElement("div");
    const plots = document.createElement("div");
    plots.className = "guide-panel__maze-maps";
    const createPlot = (parent, index) => {
      const plot = document.createElement("pre");
      plot.setAttribute("role", "img");
      plot.hidden = true;
      copy.push(() => plot.setAttribute("aria-label", t("map-description", { index })));
      parent.append(plot);
      return plot;
    };
    const fillPlot = (plot, grid, diagonal) => {
      const start = diagonal ? 0 : 1;
      const goal = diagonal ? 1 : 13;
      plot.textContent = grid.map((row, y) => row.map((value, x) => {
        if (x === start && y === start) return "S";
        if (x === goal && y === goal) return "G";
        return value ? "■" : "·";
      }).join(" ")).join("\n");
      plot.hidden = false;
    };
    if (exercise.seeds.length) {
      exercise.seeds.forEach((seed, index) => {
        const plot = createPlot(plots, index + 1);
        const row = document.createElement("p");
        copy.push(() => {
          const result = results[index];
          if (result) row.textContent = t("maze-result", { seed, count: result.count, distance: result.distance });
        });
        summary.append(row);
        button(body, "generate", () => {
          results[index] = mazeObservation(seed);
          row.textContent = t("maze-result", { seed, count: results[index].count, distance: results[index].distance });
          fillPlot(plot, results[index].grid, false);
          if (lessonId === "maze-intro" && exercise.seeds.every((_, index) => Boolean(results[index]))) {
            const same = results[0].grid.every((row, y) => row.every((cell, x) => results[1].grid[y][x] === cell));
            feedback.textContent = t(same ? "map-same" : "map-different");
          }
        }, { seed, index: index + 1 });
      });
      readyToAnswer = () => exercise.seeds.every((_, index) => Boolean(results[index]));
    } else {
      const plot = createPlot(plots, 1);
      fillPlot(plot, diagonalObservation().grid, true);
      copy.push(() => plot.setAttribute("aria-label", t("diagonal-description")));
      let prediction;
      questions(body, lessonId, exercise.choices, exercise.answer, choice => { prediction = choice; });
      const result = document.createElement("p");
      result.setAttribute("aria-live", "polite");
      button(body, "explore", () => {
        const { distance } = diagonalObservation();
        result.textContent = t(distance < 0 ? "unreachable" : "reachable");
        if (prediction) gradeAnswer(lessonId, prediction === (distance < 0 ? "unreachable" : distance === 1 ? "one" : "two"));
      });
      summary.append(result);
    }
    addText(summary, "p", "map-legend");
    body.append(plots, summary);
    if (exercise.seeds.length) questions(body, lessonId, exercise.choices, exercise.answer);
    if (lessonId === "maze-intro") {
      const free = document.createElement("div");
      free.hidden = true;
      const open = button(body, "free-maze", () => {
        free.hidden = !free.hidden;
        open.setAttribute("aria-expanded", String(!free.hidden));
      });
      open.setAttribute("aria-expanded", "false");
      const explore = document.createElement("div");
      let seed = exercise.seeds[0];
      let trial;
      const message = document.createElement("output");
      const plot = createPlot(explore, 3);
      const number = document.createElement("p");
      function renderTrial() {
        number.textContent = t("free-maze-seed", { seed });
        message.textContent = trial ? t("maze-result", { seed: trial.seed, count: trial.count, distance: trial.distance }) : "";
      }
      function changeSeed(delta) {
        seed = (seed + delta + 2 ** 32) % (2 ** 32);
        renderTrial();
      }
      copy.push(renderTrial);
      addText(free, "p", "free-maze-help");
      free.append(number);
      button(free, "free-maze-previous", () => changeSeed(-1));
      button(free, "free-maze-next", () => changeSeed(1));
      button(free, "free-maze-generate", () => {
        trial = { seed, ...mazeObservation(seed) };
        fillPlot(plot, trial.grid, false);
        renderTrial();
        reflect.disabled = false;
      });
      free.append(message, explore);
      const reflect = button(free, "free-maze-reflect", () => {
        persist(outcome ?? "active", { reflection: true });
        feedback.textContent = t("progress.reflected");
      });
      reflect.disabled = true;
      body.append(free);
    }
  }

  function sound(conditions) {
    addText(body, "p", "audio-safety");
    const output = document.createElement("div");
    output.setAttribute("aria-live", "polite");
    const observed = new Map();
    const audioModule = import("./eq-exercise.js");
    let measurement = 0;
    let selected = conditions[0];
    function stop() {
      stopAudio?.();
      stopAudio = null;
    }
    document.defaultView.addEventListener("pagehide", stop, { signal: lifetime.signal });
    document.addEventListener("visibilitychange", () => { if (document.hidden) stop(); }, { signal: lifetime.signal });
    lifetime.signal.addEventListener("abort", stop, { once: true });
    for (const condition of conditions) {
      button(body, `eq.${condition[0]}`, () => {
        stop();
        selected = condition;
        output.textContent = t(`eq.${condition[0]}`);
      });
    }
    const play = button(body, "play-tone", () => {});
    play.disabled = true;
    audioModule.then(({ playEq }) => {
      if (lifetime.signal.aborted) return;
      play.disabled = false;
      play.addEventListener("click", () => {
        stop();
        try {
          stopAudio = playEq(selected[1], () => { stopAudio = null; });
        } catch {
          feedback.textContent = t("audio-unavailable");
        }
      });
    }).catch(() => { feedback.textContent = t("audio-unavailable"); });
    button(body, "stop-tone", stop);
    button(body, "measure", async () => {
      if (measurement) return;
      measurement = 1;
      const [label, q] = selected;
      try {
        const { measureEq } = await audioModule;
        observed.set(label, await measureEq(q, lifetime.signal));
        if (lifetime.signal.aborted) return;
        output.replaceChildren();
        const bypass = observed.get("bypass");
        if (!bypass) {
          output.textContent = t("measure-bypass");
          return;
        }
        for (const [id, values] of observed) {
          const row = document.createElement("p");
          row.textContent = `${t(`eq.${id}`)}: ${values.map(({ frequency, amplitude }, index) => {
            const db = 20 * Math.log10(amplitude / bypass[index].amplitude);
            return `${frequency} Hz · ${localization.formatNumber(Math.abs(db) < 0.005 ? 0 : Number(db.toFixed(2)))} dB`;
          }).join(" / ")}`;
          output.append(row);
        }
        if (lessonId === "eq-intro" && observed.size === conditions.length) finish("observed");
      } catch {
        if (!lifetime.signal.aborted) feedback.textContent = t("audio-unavailable");
      } finally {
        measurement = 0;
      }
    });
    body.append(output);
    if (lessonId !== "eq-intro") {
      readyToAnswer = () => observed.size === conditions.length;
      const choices = lessonId === "eq-use" ? ["wide", "narrow", "same"] : ["plus-six", "minus-six", "zero"];
      questions(body, lessonId, choices, lessonId === "eq-use" ? "narrow" : "minus-six");
    }
  }

  function compare(metadata) {
    let practice = article?.practice;
    if (!practice?.cases?.length) throw new Error(`Missing comparison: ${lessonId}`);
    const conditions = document.createElement("div");
    const results = document.createElement("div");
    results.className = "guide-panel__comparison-results";
    results.setAttribute("aria-live", "polite");
    const observed = new Set();
    const rows = new Map();
    let number;
    let controls, runners, playing, attempt;
    let selected = 0;
    let answer;

    function stop() {
      playing?.();
      playing = null;
    }

    function pause() {
      stop();
      if (attempt) {
        attempt.abort();
        feedback.textContent = "";
      }
    }
    document.defaultView.addEventListener("pagehide", pause, { signal: lifetime.signal });
    document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); }, { signal: lifetime.signal });
    lifetime.signal.addEventListener("abort", pause, { once: true });

    function renderWave(parent, { values, dots }, label) {
      const plot = document.createElement("canvas");
      plot.className = "guide-panel__wave";
      plot.width = 360;
      plot.height = 112;
      plot.setAttribute("role", "img");
      plot.setAttribute("aria-label", label);
      parent.append(plot);
      const graphics = plot.getContext("2d");
      if (!graphics) return;
      const axis = plot.height / 2;
      const x = index => 8 + index * (plot.width - 16) / (values.length - 1);
      const y = value => axis - Math.max(-1, Math.min(1, value)) * (axis - 8);
      graphics.fillStyle = "#213750";
      graphics.fillRect(8, axis, plot.width - 16, 1);
      graphics.strokeStyle = "#8bd5ff";
      graphics.lineWidth = 2;
      graphics.beginPath();
      graphics.moveTo(x(0), y(values[0]));
      values.slice(1).forEach((value, index) => graphics.lineTo(x(index + 1), y(value)));
      graphics.stroke();
      graphics.fillStyle = "#ffe49a";
      for (const index of dots) {
        graphics.beginPath();
        graphics.arc(x(index), y(values[index]), 3, 0, Math.PI * 2);
        graphics.fill();
      }
    }

    function renderValue(parent, value, label) {
      if (Array.isArray(value)) {
        const map = document.createElement("pre");
        const marks = ["·", "■", "×", "S", "G", "E"];
        map.textContent = value.map(row => row.map(cell => marks[cell] ?? "?").join(" ")).join("\n");
        parent.append(map);
      } else if (typeof value === "number") {
        parent.textContent = number.format(value);
      } else if (typeof value === "boolean" || value == null) {
        parent.textContent = t(`comparison.${value == null ? "none" : value ? "yes" : "no"}`);
      } else if (value?.kind === "wave") {
        renderWave(parent, value, label);
      } else if (value?.kind === "label") {
        parent.textContent = localization.t(value.key);
      } else if (value?.kind === "labels") {
        const names = value.items.map(({ key, id }) => key ? localization.t(key) : id);
        parent.textContent = new Intl.ListFormat(article.locale).format(names);
      } else {
        parent.textContent = String(value);
        if (/^#[\da-f]{6}(?:[\da-f]{2})?$/iu.test(value)) {
          const swatch = document.createElement("span");
          const color = document.createElement("span");
          swatch.className = "guide-panel__swatch";
          swatch.setAttribute("aria-hidden", "true");
          color.style.backgroundColor = value;
          swatch.append(color);
          parent.prepend(swatch);
        }
      }
    }

    function showResults() {
      const rendered = [];
      for (const [index, values] of Array.from(rows).sort(([a], [b]) => a - b)) {
        const row = document.createElement("section");
        const name = document.createElement("h3");
        name.textContent = practice.cases[index];
        const output = document.createElement("dl");
        values.forEach((value, field) => {
          const label = document.createElement("dt");
          label.textContent = practice.fields[field];
          const data = document.createElement("dd");
          renderValue(data, value, practice.fields[field]);
          output.append(label, data);
        });
        row.append(name, output);
        rendered.push(row);
      }
      results.replaceChildren(...rendered);
    }

    const preview = document.createElement("div");
    preview.hidden = true;
    addText(preview, "p", "audio-safety");
    const playBefore = button(preview, "play-before", () => playSelected("playBefore"));
    playBefore.dataset.guideFocus = "exercise:play-before";
    const play = literalButton(preview, "", () => playSelected("play"));
    const playFocus = play.dataset.guideFocus;
    const stopButton = button(preview, "stop-tone", stop);
    stopButton.dataset.guideFocus = "exercise:stop-tone";

    function playSelected(method) {
      stop();
      const playCase = runners?.[selected]?.[method];
      if (!playCase) return;
      let stopCase;
      const stopCurrent = () => stopCase?.();
      playing = stopCurrent;
      try {
        stopCase = playCase(
          () => { if (playing === stopCurrent) playing = null; },
          () => { if (playing === stopCurrent) feedback.textContent = t("audio-unavailable"); }
        );
      } catch {
        playing = null;
        feedback.textContent = t("audio-unavailable");
      }
    }

    function updatePreviewControls() {
      const runner = runners?.[selected];
      playBefore.hidden = !runner?.playBefore;
      play.textContent = t(playBefore.hidden ? "play-tone" : "play-after");
      play.dataset.guideFocus = playBefore.hidden ? playFocus : "exercise:play-after";
      play.disabled = !runner?.play;
    }
    copy.push(updatePreviewControls);

    async function run(index) {
      if (!runners) return;
      stop();
      attempt?.abort();
      answer = null;
      selected = index;
      updatePreviewControls();
      controls.forEach((control, i) => control.setAttribute("aria-pressed", String(i === index)));
      const task = new AbortController();
      attempt = task;
      feedback.textContent = t("comparison.running");
      try {
        const values = await runners[index]({ signal: task.signal });
        if (task.signal.aborted) return;
        if (!Array.isArray(values) || values.length !== practice.fields.length) throw new Error(`Invalid comparison result: ${lessonId}`);
        rows.set(index, values);
        showResults();
        observed.add(index);
        feedback.textContent = "";
        if (!practice.choices && observed.size === runners.length) finish("observed");
      } catch (error) {
        if (task.signal.aborted) return;
        feedback.textContent = t("comparison.failed");
        console.error("Learning comparison failed", error);
      } finally {
        if (attempt === task) attempt = null;
      }
    }

    controls = comparisonResults ? [] : practice.cases.map((label, index) => {
      const control = literalButton(conditions, label, () => run(index));
      control.disabled = true;
      control.setAttribute("aria-pressed", "false");
      return control;
    });
    body.append(preview, conditions, results);
    const answers = [];
    let legend;
    if (practice.choices) {
      const question = document.createElement("fieldset");
      legend = document.createElement("legend");
      question.append(legend);
      practice.choices.forEach((label, index) => answers.push(literalButton(question, label, () => {
        if (observed.size !== practice.cases.length) {
          feedback.textContent = t("try-first");
          return;
        }
        answer = index;
        feedback.textContent = index === practice.correct ? practice.explanation : practice.hint;
        if (index === practice.correct) finish("complete");
      })));
      body.append(question);
    }
    copy.push(() => {
      practice = article.practice;
      number = new Intl.NumberFormat(article.locale, { maximumSignificantDigits: 8 });
      controls.forEach((control, index) => { control.textContent = practice.cases[index]; });
      if (legend) legend.textContent = practice.question;
      answers.forEach((control, index) => { control.textContent = practice.choices[index]; });
      if (answer != null) feedback.textContent = answer === practice.correct ? practice.explanation : practice.hint;
      showResults();
    });
    if (comparisonResults) {
      if (comparisonResults.length !== practice.cases.length
          || comparisonResults.some(values => values.length !== practice.fields.length)) {
        throw new Error(`Invalid comparison results: ${lessonId}`);
      }
      comparisonResults.forEach((values, index) => {
        rows.set(index, values);
        observed.add(index);
      });
      return;
    }
    comparisonModules[metadata.domain](lessonId).then(loaded => {
      if (lifetime.signal.aborted) return;
      if (loaded?.length !== controls.length) throw new Error(`Invalid comparison inputs: ${lessonId}`);
      runners = loaded;
      preview.hidden = !runners.some(runCase => runCase.play);
      updatePreviewControls();
      if (!playBefore.hidden) controls[selected].setAttribute("aria-pressed", "true");
      controls.forEach(control => { control.disabled = false; });
    }).catch(error => {
      if (lifetime.signal.aborted) return;
      feedback.textContent = t("load-failed");
      console.error("Learning comparison could not be loaded", error);
    });
  }

  function begin() {
    runId = crypto.randomUUID();
    outcome = null;
    attemptStarted = false;
    body.replaceChildren();
    feedback.textContent = "";
    buttons.length = 0;
    copy.length = 0;
    if (Object.hasOwn(powerExercises, lessonId)) power(powerExercises[lessonId]);
    else if (Object.hasOwn(mazeExercises, lessonId)) maze(mazeExercises[lessonId]);
    else if (Object.hasOwn(eqConditions, lessonId)) sound(eqConditions[lessonId]);
    else compare(learningArticle(lessonId));
    render();
  }

  function render() {
    article = resolveArticle?.() ?? article;
    heading.textContent = lesson.titleKey ? localization.t(lesson.titleKey) : article.title;
    for (const update of copy) update();
    showOutcome();
  }

  root.append(heading, status, body, feedback);
  const actions = document.createElement("div");
  actions.className = "guide-panel__neighbors";
  const reset = document.createElement("button");
  const skip = document.createElement("button");
  const exit = document.createElement("button");
  for (const [control, id, callback] of [
    [reset, "retry", onClose ? () => onClose({ restart: true }) : begin],
    [skip, "skip", () => { finish("skipped"); onClose?.(); }],
    [exit, "return", () => onClose?.()]
  ]) {
    control.type = "button";
    control.dataset.guideFocus = `exercise:${id}`;
    control.addEventListener("click", callback);
    actions.append(control);
  }
  root.append(actions);
  begin();
  previousRecord.then(previous => {
    if (!lifetime.signal.aborted && !attemptStarted) {
      if (previous) previousOutcome = `previous-${previous.status}`;
      showOutcome();
    }
  }).catch(() => {});

  function refresh() {
    reset.textContent = localization.t("tutorial.menu.retry");
    skip.textContent = localization.t("tutorial.menu.skip");
    exit.textContent = localization.t("guide.back");
    render();
    return { title: heading.textContent, locale: article?.locale ?? localization.locale };
  }
  refresh();
  return { root, refresh, close() { lifetime.abort(); return progressWrites; } };
}
