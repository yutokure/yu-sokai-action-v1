import { focusMenuControl, handleMenuKey } from "../ui-nav.js";
import { languageCopy } from "./language-copy.js";
import { PUBLISHED_LOCALES } from "./locales.js";

export function createLanguagePicker(dialog, { localization, select, fallbackFocus }) {
  const { ownerDocument: document } = dialog;
  const title = dialog.querySelector("h2");
  const options = dialog.querySelector(".language-picker__choices");
  const status = dialog.querySelector("[role=status]");
  const close = dialog.querySelector("button[value=close]");
  let origin;
  let initial;
  let request;

  const buttons = PUBLISHED_LOCALES.map(({ id, nativeName, translationStatus }) => {
    const button = document.createElement("button");
    button.type = "button";
    button.lang = id;
    button.dataset.locale = id;
    const name = document.createElement("span");
    name.textContent = nativeName;
    button.append(name);
    if (translationStatus === "in-progress") {
      const notice = document.createElement("small");
      notice.textContent = languageCopy(id).inProgress;
      button.append(notice);
    }
    button.addEventListener("click", async () => {
      if (!dialog.open || request?.locale === id) return;
      request?.controller.abort();
      const controller = new AbortController();
      request = { controller, locale: id };
      status.lang = id;
      status.textContent = languageCopy(id).loading;
      const result = await select(id, { signal: controller.signal });
      if (!dialog.open || request?.controller !== controller) return;
      request = null;
      if (result === "selected") dialog.close();
      else {
        const feedbackLocale = initial ? id : localization.locale;
        status.lang = feedbackLocale;
        status.textContent = languageCopy(feedbackLocale)[result] ?? "";
      }
    });
    options.append(button);
    return button;
  });

  function update() {
    const copy = languageCopy(localization.locale);
    title.textContent = copy.title;
    close.textContent = copy.close;
    for (const button of buttons) button.setAttribute("aria-pressed", String(button.dataset.locale === localization.locale));
  }

  function dismiss() {
    request?.controller.abort();
    request = null;
    dialog.close();
  }

  close.addEventListener("click", dismiss);
  dialog.addEventListener("cancel", event => {
    event.preventDefault();
    dismiss();
  });
  dialog.addEventListener("keydown", event => handleMenuKey(dialog, event));
  dialog.addEventListener("close", () => {
    if (dialog.open) return;
    request?.controller.abort();
    request = null;
    if (origin === document.body || !origin?.isConnected || !focusMenuControl(origin, { reveal: false })) {
      fallbackFocus.focus({ preventScroll: true });
    }
  });
  localization.onChange(update);

  return {
    dialog,
    dismiss,
    open({ firstRun = false } = {}) {
      if (dialog.open) return false;
      origin = document.activeElement;
      initial = firstRun;
      dialog.dataset.firstRun = String(firstRun);
      status.textContent = "";
      update();
      dialog.showModal();
      focusMenuControl(buttons.find(button => button.dataset.locale === localization.locale));
      return true;
    }
  };
}
