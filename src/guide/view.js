import { gamepadGlyph } from "../gamepad.js";
import { applicationLocalization, localeProfile } from "../localization/index.js";
import { handleDialogPad } from "../menu-dialog.js";
import { learningArticle, learningLessonUsesArticle, relatedLearningArticles } from "../learning/catalog.js";
import { tutorialLesson } from "../tutorial/session.js";
import { tutorialModeForArticle } from "../tutorial/contexts.js";
import { loadTutorialProgressIndex } from "../tutorial/progress.js";
import { focusMenuControl, handleMenuKey, menuControlAvailable, moveDomMenu, visibleMenuControls } from "../ui-nav.js";
import {
  GUIDE_HOME_ARTICLE, guideArticleLink, guideContents, guideImage, loadGuideArticles, loadGuideLearning, resolveGuideArticle
} from "./runtime-catalog.js";

const PAD_SCROLL_DEADZONE = 0.12;
const PAD_SCROLL_MAX_SPEED = 1050;

export function createPlayerGuide({ document, localization = applicationLocalization }) {
  const t = localization.t;
  const positions = new Map();
  let lastArticle = GUIDE_HOME_ARTICLE;
  let session = null;

  function node(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text) element.textContent = text;
    return element;
  }

  function button(label, action, className, focusKey) {
    const element = node("button", className, label);
    element.type = "button";
    if (focusKey) element.dataset.guideFocus = focusKey;
    element.addEventListener("click", action);
    return element;
  }

  function scrollRegion(element, label) {
    element.tabIndex = 0;
    element.dataset.menuNav = "";
    element.setAttribute("aria-label", label);
    return element;
  }

  const dialog = node("dialog", "guide-panel menu-surface");
  dialog.id = "player-guide";
  dialog.setAttribute("aria-labelledby", "player-guide-title");
  const header = node("header", "guide-panel__header");
  const title = node("h1");
  title.id = "player-guide-title";
  const up = button("", back);
  const contentsButton = button("", () => {
    session.exerciseRequest = null;
    setPane(session.pane === "contents" ? "article" : "contents");
  });
  const closeButton = button("", () => finish());
  const padHint = node("p", "guide-panel__pad-hint");
  header.append(up, title, contentsButton, closeButton, padHint);

  const columns = node("div", "guide-panel__columns");
  const contents = scrollRegion(node("nav", "guide-panel__contents"), "");
  const filters = node("div", "guide-panel__filters");
  const query = node("input");
  query.type = "search";
  query.maxLength = 100;
  query.dataset.guideFocus = "filter:query";
  query.dataset.menuVertical = "";
  const levels = ["all", "intro", "use", "analysis"];
  const domains = ["all", "game", "math", "audio", "computing"];
  const levelFilter = button("", () => cycleFilter("level", levels), "", "filter:level");
  const domainFilter = button("", () => cycleFilter("domain", domains), "", "filter:domain");
  const articleList = node("div", "guide-panel__article-list");
  filters.append(query, levelFilter, domainFilter);
  contents.append(filters, articleList);
  const reading = scrollRegion(node("article", "guide-panel__reading"), "");
  columns.append(contents, reading);

  const zoomPane = node("div", "guide-panel__zoom");
  const zoomControls = node("div", "guide-panel__zoom-controls");
  const reduce = button("", () => changeScale(-0.5));
  const enlarge = button("", () => changeScale(0.5));
  zoomControls.append(reduce, enlarge);
  const zoomView = scrollRegion(node("section", "guide-panel__zoom-view"), "");
  zoomPane.append(zoomControls, zoomView);
  dialog.append(header, columns, zoomPane);
  document.body.append(dialog);

  query.addEventListener("input", () => {
    session.filters.query = query.value;
    renderContents(visibleChapters());
  });

  function cycleFilter(key, values) {
    session.filters[key] = values[(values.indexOf(session.filters[key]) + 1) % values.length];
    renderContents(visibleChapters());
  }

  function visibleChapters() {
    return guideContents(localization.locale, session.filters);
  }

  function refreshProgressLabels() {
    for (const label of articleList.querySelectorAll("[data-guide-status]")) {
      const article = resolveGuideArticle(label.dataset.guideStatus, localization.locale);
      const primary = session.progress.get(article?.lessons[0]);
      const parts = [];
      if (session.viewed.has(article?.id)) parts.push("opened");
      if (primary) {
        parts.push(primary.status === "active" ? "previous-active" : primary.status);
        if (primary.completed && primary.status !== "complete") parts.push("complete");
        if (primary.observed && primary.status !== "observed") parts.push("observed");
        if (primary.reflected) parts.push("reflected");
      }
      label.textContent = parts.map(key => t(`learning.progress.${key}`)).join(" · ");
      label.hidden = !parts.length;
    }
  }

  function requestProgress() {
    const owner = session;
    const request = {};
    owner.progressRequest = request;
    loadTutorialProgressIndex().then(records => {
      if (session !== owner || owner.progressRequest !== request) return;
      owner.progress = records;
      refreshProgressLabels();
    }).catch(() => {});
  }

  function requestLocalizedArticles() {
    const owner = session;
    const locale = localization.locale;
    Promise.allSettled([loadGuideArticles(locale), loadGuideLearning(locale)]).then(results => {
      if (session !== owner || localization.locale !== locale) return;
      for (const result of results) {
        if (result.status === "rejected") console.warn("Guide articles could not be loaded", result.reason);
      }
      if (!results.some(result => result.status === "fulfilled" && result.value)) return;
      const focus = document.activeElement;
      const top = reading.scrollTop;
      render();
      reading.scrollTop = top;
      if (focus?.dataset.guideFocus && !focus.isConnected) {
        focusMenuControl([...dialog.querySelectorAll("[data-guide-focus]")]
          .find(control => control.dataset.guideFocus === focus.dataset.guideFocus), { reveal: false });
      }
    });
  }

  function currentArticle() {
    return resolveGuideArticle(session.articleId, localization.locale);
  }

  function savePosition() {
    if (session && !session.zoom && reading.getClientRects().length) {
      positions.set(session.articleId, reading.scrollTop);
    }
  }

  function renderPadHint() {
    const { gamepadProfile, zoom } = session;
    padHint.hidden = gamepadProfile == null || Boolean(zoom);
    if (!padHint.hidden) padHint.textContent = t("guide.controls.pad", {
      confirm: gamepadGlyph("confirm", gamepadProfile), cancel: gamepadGlyph("cancel", gamepadProfile)
    });
  }

  function renderHeader() {
    title.textContent = t("guide.title");
    const paneTitle = session.pane === "contents" ? "guide.reading" : "guide.contents";
    contentsButton.textContent = t(paneTitle);
    contentsButton.hidden = Boolean(session.zoom || session.exercise);
    closeButton.textContent = t("guide.close");
    up.textContent = t(session.zoom ? "guide.zoom-close" : "guide.back");
    reduce.textContent = t("guide.zoom-out");
    enlarge.textContent = t("guide.zoom-in");
    contents.setAttribute("aria-label", t("guide.contents"));
    query.placeholder = t("learning.search");
    query.setAttribute("aria-label", query.placeholder);
    reading.setAttribute("aria-label", currentArticle()?.title ?? t("guide.reading"));
    zoomView.setAttribute("aria-label", t("guide.zoom"));
    renderPadHint();
  }

  function currentContentsButton() {
    return contents.querySelector('[aria-current="page"]');
  }

  function focusContents() {
    return focusMenuControl(currentContentsButton() ?? visibleMenuControls(articleList)[0] ?? query);
  }

  function setPane(pane, focus = true) {
    if (!session || session.zoom) return;
    savePosition();
    session.pane = pane;
    dialog.dataset.pane = pane;
    renderHeader();
    if (pane === "article") reading.scrollTop = positions.get(session.articleId) ?? 0;
    if (focus && pane === "contents") focusContents();
    if (focus && pane === "article") focusMenuControl(reading, { reveal: false });
  }

  function linkedLesson(article, id) {
    const lesson = article.lessons.includes(id) && tutorialLesson(id);
    return lesson && (lesson.articleId === article.id || learningLessonUsesArticle(id, article.id)) ? lesson : null;
  }

  function appendInline(parent, tokens, article) {
    for (const token of tokens) {
      if (token.kind === "key") parent.append(node("kbd", "", token.text));
      else if (token.kind === "article" && guideArticleLink(token.id, token.anchor, localization.locale)) {
        parent.append(button(token.text, () => navigate(token.id, token.anchor), "guide-panel__text-link", `article:${token.id}#${token.anchor ?? ""}`));
      } else if (token.kind === "lesson") {
        const lesson = linkedLesson(article, token.id);
        if (!lesson) continue;
        if (session.onPractice || lesson.kind === "exercise") {
          parent.append(button(token.text, () => startPractice(token.id), "guide-panel__text-link", `lesson:${token.id}`));
        } else parent.append(document.createTextNode(token.text));
      } else parent.append(document.createTextNode(token.text));
    }
  }

  function makePicture(asset, onFailure, labels = true) {
    const picture = node("div", "guide-panel__picture");
    const image = node("img");
    image.alt = t(asset.alt);
    image.width = asset.width;
    image.height = asset.height;
    image.decoding = "async";
    const fallback = node("p", "guide-panel__image-fallback", image.alt);
    fallback.hidden = true;
    function failed() {
      image.hidden = true;
      for (const marker of picture.querySelectorAll(".guide-panel__image-marker")) marker.hidden = true;
      fallback.hidden = false;
      onFailure?.();
    }
    image.addEventListener("error", failed, { once: true });
    image.addEventListener("load", () => {
      if (image.naturalWidth !== asset.width || image.naturalHeight !== asset.height) failed();
    }, { once: true });
    for (const [index, label] of (labels ? asset.labels : []).entries()) {
      const marker = node("span", "guide-panel__image-marker", String(index + 1));
      marker.style.left = `${label.x}%`;
      marker.style.top = `${label.y}%`;
      marker.setAttribute("aria-hidden", "true");
      picture.append(marker);
    }
    image.src = asset.url;
    picture.prepend(image, fallback);
    return picture;
  }

  function figure(id) {
    const asset = guideImage(id, localization.locale);
    if (!asset) return node("p", "guide-panel__image-fallback", t("guide.image-unavailable"));
    const result = node("figure");
    const zoom = button(t("guide.zoom"), () => openZoom(asset, zoom), "", `figure:${asset.id}`);
    const caption = node("figcaption", "", t(asset.caption));
    const labels = node("ol", "guide-panel__image-labels");
    for (const label of asset.labels) labels.append(node("li", "", t(label.text)));
    if (asset.labels.length) caption.append(labels);
    result.append(makePicture(asset, () => {
      const wasFocused = document.activeElement === zoom;
      zoom.hidden = true;
      if (wasFocused && !focusMenuControl(articleActions()[0])) focusMenuControl(reading, { reveal: false });
    }), caption, zoom);
    return result;
  }

  function renderTable(block, article) {
    const table = node("table");
    const headerRow = node("tr");
    const body = node("tbody");
    for (const label of block.header) {
      const cell = node("th", "", label);
      cell.scope = "col";
      headerRow.append(cell);
    }
    for (const cells of block.rows) {
      const row = node("tr");
      for (const tokens of cells) {
        const cell = node("td");
        appendInline(cell, tokens, article);
        row.append(cell);
      }
      body.append(row);
    }
    const head = node("thead");
    head.append(headerRow);
    table.append(head, body);
    const overflow = node("div", "guide-panel__table");
    overflow.append(table);
    return overflow;
  }

  function renderContents(chapterList) {
    levelFilter.textContent = t(`learning.levels.${session.filters.level}`);
    domainFilter.textContent = t(`learning.domains.${session.filters.domain}`);
    articleList.replaceChildren();
    for (const chapter of chapterList) {
      const heading = node("h2", "", t(chapter.id === "learning" ? "learning.chapter" : `guide.chapter.${chapter.id}`));
      const list = node("ul");
      for (const { id, title: label } of chapter.articles) {
        const entry = node("li");
        const open = button(label, () => selectArticle(id), "", `contents:${id}`);
        if (id === session.articleId) open.setAttribute("aria-current", "page");
        const progress = node("small", "guide-panel__article-progress");
        progress.dataset.guideStatus = id;
        progress.id = `guide-status-${id}`;
        open.setAttribute("aria-describedby", progress.id);
        entry.append(open, progress);
        list.append(entry);
      }
      articleList.append(heading, list);
    }
    if (!chapterList.length) articleList.append(node("p", "", t("learning.empty")));
    else refreshProgressLabels();
  }

  function render(chapterList = visibleChapters()) {
    renderHeader();
    renderContents(chapterList);
    if (session.exercise) {
      renderExerciseHeading();
      return;
    }
    const readingArticle = currentArticle();
    reading.replaceChildren();
    if (!readingArticle) {
      reading.append(node("p", "", t("guide.article-unavailable")));
      return;
    }
    reading.lang = readingArticle.locale;
    reading.style.fontFamily = localeProfile(readingArticle.locale).fontFamily;
    reading.append(node("h2", "", readingArticle.title));
    if (readingArticle.fallback) {
      reading.append(node("p", "guide-panel__language-note",
        t("guide.language-fallback", { language: localeProfile(readingArticle.locale).nativeName })));
    }
    if (!session.onPractice && readingArticle.lessons.some(id => {
      const lesson = linkedLesson(readingArticle, id);
      return lesson && lesson.kind !== "exercise";
    })) {
      reading.append(node("p", "guide-panel__language-note", t("guide.practice-from-title", {
        howTo: t("tutorial.menu.how-to"), practice: t("tutorial.menu.practice"), chapter: t("learning.chapter")
      })));
    }
    const mode = tutorialModeForArticle(readingArticle.id);
    const openMode = mode && session.modeAction?.(mode);
    if (openMode) {
      reading.append(button(t(mode.openKey), () => finish(openMode), "", `open-${mode.id}`));
    }
    for (const block of readingArticle.blocks) {
      if (block.kind === "heading") {
        const heading = node(`h${block.level + 1}`, "", block.text);
        heading.dataset.anchor = block.anchor;
        reading.append(heading);
      } else if (block.kind === "figure") reading.append(figure(block.id));
      else if (block.kind === "table") reading.append(renderTable(block, readingArticle));
      else if (block.kind === "list") {
        const list = node("ul");
        for (const tokens of block.items) {
          const item = node("li");
          appendInline(item, tokens, readingArticle);
          list.append(item);
        }
        reading.append(list);
      } else {
        const paragraph = node("p");
        appendInline(paragraph, block.text, readingArticle);
        reading.append(paragraph);
      }
    }
    const articles = chapterList.flatMap(chapter => chapter.articles);
    const index = articles.findIndex(article => article.id === readingArticle.id);
    const related = node("footer", "guide-panel__neighbors");
    const predecessor = resolveGuideArticle(learningArticle(readingArticle.id)?.prerequisite, localization.locale);
    if (predecessor) {
      related.append(button(`${t("learning.prerequisite")}　${predecessor.title}`, () => navigate(predecessor.id), "", `related:${predecessor.id}`));
    }
    for (const reference of relatedLearningArticles(readingArticle.id)) {
      const target = resolveGuideArticle(reference.id, localization.locale);
      if (target) related.append(button(target.title, () => navigate(target.id), "", `related:${target.id}`));
    }
    for (const [step, text] of [[-1, "guide.previous"], [1, "guide.next"]]) {
      const article = index >= 0 && articles[index + step];
      if (article) related.append(button(t(text, { title: article.title }), () => navigate(article.id), "", text));
    }
    reading.append(related);
  }

  function showArticle(id, anchor = null, { focus = "article", scroll = positions.get(id) ?? 0 } = {}) {
    const contentsScroll = contents.scrollTop;
    session.exerciseRequest = null;
    session.articleId = id;
    session.pane = "article";
    lastArticle = id;
    dialog.dataset.pane = "article";
    render();
    contents.scrollTop = contentsScroll;
    reading.scrollTop = 0;
    const heading = anchor && [...reading.querySelectorAll("[data-anchor]")].find(element => element.dataset.anchor === anchor);
    reading.scrollTop = heading ? heading.getBoundingClientRect().top - reading.getBoundingClientRect().top - 12 : scroll;
    if (focus === "contents") focusContents();
    else focusMenuControl(reading, { reveal: false });
  }

  function navigate(id, anchor = null, options) {
    if (!session || !guideArticleLink(id, anchor, localization.locale)) return false;
    savePosition();
    if (session.articleId !== id || anchor) {
      session.history.push({ id: session.articleId, scroll: positions.get(session.articleId) ?? 0, pane: session.pane });
      if (session.history.length > 24) session.history.shift();
    }
    session.viewed.add(id);
    showArticle(id, anchor, options ?? { focus: session.gamepadProfile != null ? "contents" : "article" });
    return true;
  }

  function selectArticle(id, keepContentsFocus = false) {
    if (session.articleId !== id) return navigate(id, null, { focus: keepContentsFocus ? "contents" : "article", scroll: 0 });
    session.viewed.add(id);
    refreshProgressLabels();
    if (!keepContentsFocus) setPane("article");
    return true;
  }

  function openZoom(asset, origin) {
    if (!session || session.zoom) return;
    session.exerciseRequest = null;
    savePosition();
    const zoom = { origin, picture: null, assetId: asset.id, scale: 1 };
    const picture = makePicture(asset, () => {
      if (session?.zoom !== zoom) return;
      reduce.disabled = true;
      enlarge.disabled = true;
    });
    zoom.picture = picture;
    session.zoom = zoom;
    zoomView.replaceChildren(picture);
    columns.hidden = true;
    zoomPane.hidden = false;
    renderHeader();
    changeScale(0);
    focusMenuControl(zoomView, { reveal: false });
  }

  function changeScale(change) {
    const zoom = session?.zoom;
    if (!zoom) return;
    zoom.scale = Math.max(1, Math.min(3, zoom.scale + change));
    zoom.picture.style.width = `${zoom.scale * 100}%`;
    reduce.disabled = zoom.scale === 1;
    enlarge.disabled = zoom.scale === 3;
    if (document.activeElement.disabled) focusMenuControl(zoomView, { reveal: false });
  }

  function closeZoom() {
    const { origin } = session.zoom;
    session.zoom = null;
    zoomPane.hidden = true;
    zoomView.replaceChildren();
    columns.hidden = false;
    renderHeader();
    reading.scrollTop = positions.get(session.articleId) ?? 0;
    if (menuControlAvailable(reading, origin)) focusMenuControl(origin, { reveal: false });
    else if (session.gamepadProfile != null) focusContents();
    else focusMenuControl(reading, { reveal: false });
  }

  function finish(transfer = null) {
    if (!session) return false;
    savePosition();
    const { origin, onClose } = session;
    session.exercise?.close();
    session = null;
    if (dialog.open) dialog.close();
    reading.replaceChildren();
    zoomView.replaceChildren();
    articleList.replaceChildren();
    if (origin?.isConnected) origin.focus({ preventScroll: true });
    onClose?.();
    if (typeof transfer === "function") transfer();
    return true;
  }

  function startPractice(lesson) {
    const { articleId, onPractice } = session;
    if (tutorialLesson(lesson)?.kind === "exercise") return openExercise(lesson);
    if (onPractice) finish(() => onPractice(lesson, articleId));
  }

  function renderExerciseHeading() {
    const { title, locale } = session.exercise.refresh();
    reading.lang = locale;
    reading.style.fontFamily = localeProfile(locale).fontFamily;
    reading.setAttribute("aria-label", title);
  }

  async function openExercise(lessonId, comparisonResults = null) {
    const owner = session;
    const before = owner.articleId;
    const origin = document.activeElement;
    const request = {};
    owner.exerciseRequest = request;
    try {
      const { createExerciseView } = await import("../learning/exercise-view.js");
      if (session !== owner || owner.articleId !== before || owner.exerciseRequest !== request || owner.exercise) return;
      const scroll = reading.scrollTop;
      const lesson = tutorialLesson(lessonId);
      const resolveArticle = () => resolveGuideArticle(lesson.articleId, localization.locale);
      owner.exercise = createExerciseView({ document, lessonId, localization, resolveArticle, comparisonResults, onClose: ({ restart } = {}) => {
        closeExercise();
        if (restart) startPractice(lessonId);
      } });
      owner.exerciseReturn = { scroll, focus: origin?.dataset.guideFocus };
      reading.replaceChildren(owner.exercise.root);
      reading.scrollTop = 0;
      renderExerciseHeading();
      contentsButton.hidden = true;
      contents.hidden = true;
      dialog.dataset.exercise = "";
      focusMenuControl(reading, { reveal: false });
    } catch (error) {
      if (session === owner && owner.exerciseRequest === request) {
        reading.append(node("p", "", t("learning.load-failed")));
        console.error("Learning exercise could not be loaded", error);
      }
    }
  }

  function closeExercise() {
    const owner = session;
    const { exercise, exerciseReturn } = session;
    exercise.close().then(() => { if (session === owner) requestProgress(); });
    session.exercise = null;
    session.exerciseRequest = null;
    delete dialog.dataset.exercise;
    contents.hidden = false;
    render();
    reading.scrollTop = exerciseReturn.scroll;
    const origin = articleActions().find(control => control.dataset.guideFocus === exerciseReturn.focus);
    focusMenuControl(origin ?? reading, { reveal: false });
  }

  function back() {
    if (!session) return;
    session.exerciseRequest = null;
    if (session.exercise) return closeExercise();
    if (session.zoom) return closeZoom();
    const previous = session.history.pop();
    if (previous) {
      savePosition();
      positions.set(previous.id, previous.scroll);
      showArticle(previous.id);
      if (previous.pane === "contents") setPane("contents");
      return;
    }
    if (session.pane === "article" && !menuControlAvailable(dialog, currentContentsButton())) return setPane("contents");
    return finish();
  }

  function articleActions() {
    return visibleMenuControls(reading).filter(control => control.matches("button, a[href]"));
  }

  function useGamepad(profile) {
    if (session.gamepadProfile === profile) return;
    session.gamepadProfile = profile;
    dialog.dataset.device = "gamepad";
    renderPadHint();
  }

  function useNonPadInput(target) {
    if (!session || session.gamepadProfile == null) return;
    if (contents.contains(target)) setPane("contents", false);
    else if (reading.contains(target)) setPane("article", false);
    session.gamepadProfile = null;
    delete dialog.dataset.device;
    renderPadHint();
  }

  function scrollWithStick(input, dt) {
    const magnitude = Math.abs(input);
    if (magnitude <= PAD_SCROLL_DEADZONE) return;
    const fraction = (magnitude - PAD_SCROLL_DEADZONE) / (1 - PAD_SCROLL_DEADZONE);
    reading.scrollTop += Math.sign(input) * Math.max(120, fraction * PAD_SCROLL_MAX_SPEED) * dt;
  }

  function stepContents(direction, from, select) {
    const entries = visibleMenuControls(contents);
    const next = entries[entries.indexOf(from) + direction];
    const key = next?.dataset.guideFocus;
    return Boolean(next && (select && key?.startsWith("contents:") ? selectArticle(key.slice("contents:".length), true) : focusMenuControl(next)));
  }

  function move(axis, direction, pad = false) {
    const active = document.activeElement;
    if (session.zoom) {
      if (active === zoomView) {
        const property = axis === "h" ? "scrollLeft" : "scrollTop";
        const start = zoomView[property];
        zoomView[property] += direction * 72;
        if (zoomView[property] !== start) return true;
      }
      return moveDomMenu(dialog, axis, direction, { pad });
    }
    if (contents.contains(active)) {
      if (axis === "h") {
        if (direction < 0) return false;
        if (!pad && !menuControlAvailable(dialog, reading)) return setPane("article");
        return focusMenuControl(articleActions()[0]);
      }
      return stepContents(direction, active, pad);
    }
    if (reading.contains(active)) {
      if (session.exercise) {
        const actions = articleActions();
        const index = actions.indexOf(active);
        return axis === "v" && focusMenuControl(actions[index + direction]);
      }
      if (axis === "h" && direction < 0) {
        if (!menuControlAvailable(dialog, currentContentsButton())) return setPane("contents");
        return focusContents();
      }
      const actions = articleActions();
      if (active !== reading) {
        return axis === "v" && focusMenuControl(actions[actions.indexOf(active) + direction]);
      }
      if (axis === "h") return focusMenuControl(actions[0]);
      if (pad) return stepContents(direction, currentContentsButton(), true);
      reading.scrollTop += direction * 82;
      return true;
    }
    return pad ? focusContents() : moveDomMenu(dialog, axis, direction);
  }

  // A touch on the Canvas can open the dialog on pointerup and deliver its
  // following click to a newly displayed button. Pointer actions belong to
  // the guide only when their press began inside this viewing session.
  dialog.addEventListener("pointerdown", event => {
    if (session && event.isPrimary && event.button === 0) session.pointerPress = event.pointerId;
  }, true);
  dialog.addEventListener("pointercancel", event => {
    if (session?.pointerPress === event.pointerId) session.pointerPress = null;
  }, true);
  dialog.addEventListener("click", event => {
    if (event.detail > 0 && session?.pointerPress == null) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    // Keep panes in place between press and release, so a touch still hits its intended button.
    if (event.detail > 0) useNonPadInput(event.target);
    if (session) session.pointerPress = null;
  }, true);
  dialog.addEventListener("cancel", event => {
    event.preventDefault();
    back();
  });
  dialog.addEventListener("close", () => {
    if (!dialog.open) finish();
  });
  dialog.addEventListener("keydown", event => {
    useNonPadInput(event.target);
    handleMenuKey(dialog, event, move);
  });
  localization.onChange(() => {
    if (!session) return;
    const focus = document.activeElement;
    const controls = key => key && [...dialog.querySelectorAll("[data-guide-focus]")].find(item => item.dataset.guideFocus === key);
    savePosition();
    render();
    if (session.zoom) {
      session.zoom.origin = controls(`figure:${session.zoom.assetId}`) || reading;
      const asset = guideImage(session.zoom.assetId, localization.locale);
      if (asset) {
        const { scrollLeft, scrollTop } = zoomView;
        const picture = makePicture(asset);
        session.zoom.picture = picture;
        zoomView.replaceChildren(picture);
        changeScale(0);
        zoomView.scrollLeft = scrollLeft;
        zoomView.scrollTop = scrollTop;
      } else closeZoom();
    } else reading.scrollTop = positions.get(session.articleId) ?? 0;
    if (!focus?.isConnected && !session.zoom && !focusMenuControl(controls(focus?.dataset.guideFocus), { reveal: false })) {
      if (session.gamepadProfile != null || session.pane === "contents") focusContents();
      else focusMenuControl(reading, { reveal: false });
    }
    requestLocalizedArticles();
  });

  return Object.freeze({
    dialog,
    open({ articleId = guideArticleLink(lastArticle, null, localization.locale) ? lastArticle : GUIDE_HOME_ARTICLE,
      anchor = null, onClose, onPractice, modeAction, gamepadProfile = null, onlyPractices = false, comparisonResults = null } = {}) {
      if (dialog.open || !guideArticleLink(articleId, anchor, localization.locale)) return false;
      session = { origin: document.activeElement, articleId, pane: "article", zoom: null, onClose, onPractice, modeAction,
        gamepadProfile, history: [], pointerPress: null, viewed: new Set(onlyPractices ? [] : [articleId]), progress: new Map(),
        filters: { includeLearning: true, onlyPractices, level: "all", domain: "all", query: "" } };
      query.value = "";
      if (gamepadProfile != null) dialog.dataset.device = "gamepad";
      else delete dialog.dataset.device;
      columns.hidden = false;
      contents.hidden = false;
      delete dialog.dataset.exercise;
      zoomPane.hidden = true;
      dialog.showModal();
      showArticle(articleId, anchor, { focus: gamepadProfile != null ? "contents" : "article" });
      if (onlyPractices) setPane("contents");
      requestLocalizedArticles();
      requestProgress();
      if (comparisonResults) openExercise(articleId, comparisonResults);
      return true;
    },
    handlePad({ vertical, horizontal, confirm, cancel, scrollY, dt, profile }) {
      if (!dialog.open || !session || !(vertical || horizontal || confirm || cancel || Math.abs(scrollY) > PAD_SCROLL_DEADZONE)) return;
      useGamepad(profile);
      if (session.zoom) return handleDialogPad(dialog, { vertical, horizontal, confirm, cancel }, (axis, dir) => move(axis, dir, true));
      scrollWithStick(scrollY, dt);
      const active = document.activeElement;
      if (cancel) {
        if (session.exercise) return closeExercise();
        if (reading.contains(active)) return focusContents();
        return finish();
      }
      if (vertical || horizontal) return move(vertical ? "v" : "h", vertical || horizontal, true);
      if (!confirm) return;
      if (active === levelFilter || active === domainFilter) return active.click();
      if (contents.contains(active) || active === reading) return focusMenuControl(articleActions()[0]);
      if (menuControlAvailable(dialog, active) && active.matches("button, a[href]")) active.click();
      else focusContents();
    }
  });
}
