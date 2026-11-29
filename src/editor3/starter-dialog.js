import { t } from "../localization/index.js";
import "../localization/ja-mod-manager.js";
import { createStarterMod, exportedScenes, STARTER_PACKS } from "./starter-mod.js";
import { acceptMenuAction } from "../menu-ui.js";

export function openStarterDialog(resolved, feedback) {
  const dialog = document.getElementById("mod-creator");
  if (dialog.open) return false;
  const form = dialog.querySelector("form"), fields = form.elements;
  const status = form.querySelector("[role=status]");
  const scenes = exportedScenes(resolved);
  fields.scene.replaceChildren(...scenes.map((scene, i) => new Option(`${scene.pack}:${scene.localId}`, String(i))));
  fields.template.value = "world";
  fields.author.value ||= t("mod-manager.starter-author");
  function changeTemplate() {
    const { id, name } = STARTER_PACKS[fields.template.value];
    fields.id.value = id;
    fields.name.value = name;
    const shared = fields.template.value === "shared";
    fields.color.closest("label").hidden = fields.template.value !== "world";
    fields.scene.closest("label").hidden = !shared;
    fields.scene.required = shared;
    status.textContent = shared && !scenes.length
      ? t("mod-manager.starter-share-hint") : "";
  }
  changeTemplate();
  fields.template.onchange = () => acceptMenuAction(feedback, changeTemplate);
  fields.scene.onchange = () => acceptMenuAction(feedback, () => fields.scene.checkValidity());
  const close = () => acceptMenuAction(feedback, () => dialog.close());
  form.querySelector("[data-close]").onclick = close;
  const submit = form.querySelector("button[type=submit]");
  const session = new AbortController();
  dialog.addEventListener("close", () => {
    session.abort();
    submit.disabled = false;
    form.removeAttribute("aria-busy");
  }, { once: true });
  dialog.addEventListener("cancel", event => {
    event.preventDefault();
    close();
  }, { signal: session.signal });
  form.onsubmit = async event => {
    event.preventDefault();
    if (submit.disabled) return;
    submit.disabled = true;
    form.setAttribute("aria-busy", "true");
    try {
      const file = await acceptMenuAction(feedback, () => createStarterMod({ template: fields.template.value, id: fields.id.value.trim(),
        name: fields.name.value.trim(), author: fields.author.value.trim(), color: fields.color.value,
        scene: scenes[fields.scene.selectedIndex] }));
      if (session.signal.aborted) return;
      const url = URL.createObjectURL(file);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = file.name;
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      status.textContent = t("mod-manager.starter-exported", { file: file.name });
    } catch (error) {
      if (!session.signal.aborted) status.textContent = t("mod-manager.starter-export-failed", { reason: String(error.message ?? error) });
    } finally {
      if (!session.signal.aborted) {
        submit.disabled = false;
        form.removeAttribute("aria-busy");
      }
    }
  };
  // The game binds navigation keys at window level. Leave native form input,
  // tab order and Escape handling in the modal while it owns focus.
  dialog.onkeydown = event => event.stopPropagation();
  dialog.showModal();
  return true;
}
