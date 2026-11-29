import { LOCALES, SOURCE_LOCALE } from "./locales.js";
import { applicationLocalization, verifyNativeLocaleReview } from "./runtime.js";
import { focusMenuControl, handleMenuKey } from "../ui-nav.js";
import "../learning/messages.js";

export function createNativeLocaleReview(document) {
  let dialog;
  let origin;
  let request;

  async function prepare() {
    if (!await verifyNativeLocaleReview() || dialog) return;
    dialog = document.createElement("dialog");
    dialog.id = "native-locale-review";
    dialog.className = "menu-surface guide-panel";
    dialog.setAttribute("aria-labelledby", "native-locale-review-title");
    const heading = document.createElement("h2");
    heading.id = "native-locale-review-title";
    const guidance = document.createElement("p");
    const body = document.createElement("div");
    body.className = "native-locale-review__choices";
    const status = document.createElement("p");
    status.setAttribute("role", "status");
    const close = document.createElement("button");
    close.type = "button";
    close.addEventListener("click", () => dialog.close());
    const buttons = LOCALES.map(({ id, nativeName }) => {
      const button = document.createElement("button");
      button.type = "button";
      button.lang = id;
      button.textContent = nativeName;
      button.addEventListener("click", async () => {
        const owner = {};
        request = owner;
        status.textContent = "";
        try {
          const entries = id === SOURCE_LOCALE ? undefined : (await import("./candidates/index.js")).ltaCandidateEntries(id);
          if (request !== owner || !dialog.open) return;
          if (applicationLocalization.setLocale(id, { nativeReview: true, entries })) dialog.close();
          else status.textContent = applicationLocalization.t("learning.review-failed");
        } catch {
          if (request === owner && dialog.open) status.textContent = applicationLocalization.t("learning.review-failed");
        }
      });
      body.append(button);
      return button;
    });
    const t = applicationLocalization.t;
    function update() {
      heading.textContent = t("learning.review-title");
      guidance.textContent = t("learning.review-description");
      close.textContent = t("guide.close");
      LOCALES.forEach(({ id }, index) => buttons[index].setAttribute("aria-pressed", String(id === applicationLocalization.locale)));
    }
    applicationLocalization.onChange(update);
    dialog.addEventListener("keydown", event => handleMenuKey(dialog, event));
    dialog.addEventListener("close", () => {
      request = null;
      if (origin?.isConnected) focusMenuControl(origin, { reveal: false });
    });
    dialog.append(heading, guidance, body, status, close);
    document.body.append(dialog);
    update();
  }

  return {
    prepare,
    get dialog() { return dialog; },
    open() {
      if (!dialog || dialog.open) return false;
      origin = document.activeElement;
      dialog.showModal();
      focusMenuControl(dialog.querySelector('[aria-pressed="true"]'));
      return true;
    }
  };
}
