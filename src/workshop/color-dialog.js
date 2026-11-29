import { applicationLocalization, t } from "../localization/index.js";
import "../localization/ja-workshop-color.js";
import { handleDialogPad } from "../menu-dialog.js";
import { focusMenuControl, handleMenuKey, moveDomMenu } from "../ui-nav.js";
import { parseColor } from "../core-visuals/appearance.js";
import {
  WORKSHOP_COLOR_SWATCHES, WORKSHOP_RECENT_COLOR_LIMIT, findWorkshopColorNames, recordWorkshopColor,
  workshopColorFromHsv, workshopColorFromRgb, workshopColorHex, workshopColorWithAlpha
} from "./color-values.js";

const RECENT_COLORS_KEY = "yu-sokai-workshop-recent-colors";
const msg = (key, args) => t(`workshop-color.${key}`, args);
const bounded = (value, low, high) => Math.min(high, Math.max(low, value));
const percent = value => Math.round(value * 100);
const local = key => `data-color-message="${key}"`;
const channel = (key, name, maximum) => `<label><span ${local(key)}></span>
  <input type="number" min="0" max="${maximum}" step="1" data-${name} data-menu-vertical></label>`;

export function createWorkshopColorDialog({ root, onOpen, onClose }) {
  const document = root.ownerDocument;
  const dialog = document.createElement("dialog");
  dialog.id = "workshop-color";
  dialog.className = "menu-surface";
  dialog.setAttribute("aria-labelledby", "workshop-color-title");
  dialog.innerHTML = `<form novalidate>
    <header><h2 id="workshop-color-title"></h2><output class="color-preview"></output></header>
    <div class="color-plane-row">
      <button type="button" class="color-plane" aria-pressed="false"><span aria-hidden="true"></span></button>
      <label><span ${local("hue")}></span><input class="color-hue" type="range" min="0" max="359" step="1"></label>
    </div>
    <section><h3 ${local("palette")}></h3><div class="color-swatches" data-palette></div></section>
    <section data-recent-section hidden><h3 ${local("recent")}></h3><div class="color-swatches" data-recent></div></section>
    <button type="button" aria-expanded="false" aria-controls="workshop-color-details" ${local("details")}></button>
    <section id="workshop-color-details" hidden>
      <label><span ${local("format")}></span><select class="color-format">
        <option value="rgb" ${local("rgb")}></option><option value="hsv" ${local("hsv")}></option>
        <option value="hex" ${local("hex")}></option><option value="name" ${local("name")}></option>
      </select></label>
      <div data-color-format="rgb" class="color-channels">
        ${channel("red-channel", "red", 255)}${channel("green-channel", "green", 255)}${channel("blue-channel", "blue", 255)}
      </div>
      <div data-color-format="hsv" class="color-channels" hidden>
        ${channel("hue", "hue", 359)}${channel("saturation", "saturation", 100)}${channel("value", "value", 100)}
      </div>
      <div data-color-format="hex" hidden><label><span ${local("hex")}></span>
        <input type="text" class="color-hex" autocomplete="off" spellcheck="false" maxlength="9" data-menu-vertical>
      </label></div>
      <div data-color-format="name" hidden>
        <label><span ${local("name")}></span><input type="search" class="color-name" autocomplete="off" maxlength="48" data-menu-vertical></label>
        <label><span ${local("names")}></span><select size="3" class="color-names"></select></label>
        <button type="button" class="color-name-apply" ${local("choose-name")}></button>
      </div>
      <div data-alpha-section hidden>${channel("alpha", "alpha", 100)}</div>
    </section>
    <p class="color-error" role="status" hidden></p>
    <footer><button type="button" data-cancel ${local("cancel")}></button>
      <button type="submit" data-menu-variant="primary" ${local("confirm")}></button></footer>
  </form>`;
  root.append(dialog);
  const get = selector => dialog.querySelector(selector);
  const form = get("form"), plane = get(".color-plane"), hue = get(".color-hue"), preview = get(".color-preview");
  const palette = get("[data-palette]"), recentBox = get("[data-recent]"), recentSection = get("[data-recent-section]");
  const details = get("#workshop-color-details"), toggleDetails = get("[aria-controls=workshop-color-details]");
  const format = get(".color-format"), hex = get(".color-hex"), name = get(".color-name"), names = get(".color-names");
  const chooseName = get(".color-name-apply"), error = get(".color-error"), accept = get("button[type=submit]");
  const cancel = get("[data-cancel]"), alphaSection = get("[data-alpha-section]");
  const rgbFields = ["red", "green", "blue"].map(key => [key, get(`[data-${key}]`), 255]);
  const hsvFields = [["hue", get("[data-hue]"), 359], ["saturation", get("[data-saturation]"), 100], ["value", get("[data-value]"), 100]];
  const alpha = get("[data-alpha]");
  let active = null;
  let pointerId = null;
  let planeEditing = false;
  let recent = [];
  try {
    const stored = JSON.parse(document.defaultView.localStorage.getItem(RECENT_COLORS_KEY));
    if (Array.isArray(stored)) recent = stored.slice(0, WORKSHOP_RECENT_COLOR_LIMIT).map(value => workshopColorHex(value, true)).filter(Boolean);
  } catch { /* An unavailable storage provider does not disable editing. */ }

  function setError(key) {
    active.error = key;
    error.textContent = key ? msg(key) : "";
    error.hidden = !key;
  }

  function readNames() {
    return WORKSHOP_COLOR_SWATCHES.map(color => ({ ...color, label: msg(color.id), alias: msg(`${color.id}-alias`) }));
  }

  function updateNames() {
    const previous = names.value;
    const found = findWorkshopColorNames(name.value, readNames());
    names.replaceChildren(...found.matches.map(color => {
      const option = document.createElement("option");
      option.value = color.hex;
      option.textContent = color.label;
      return option;
    }));
    if (found.matches.some(color => color.hex === previous)) names.value = previous;
    else if (found.exact) names.value = found.exact.hex;
    else names.selectedIndex = found.matches.length === 1 ? 0 : -1;
    chooseName.disabled = !names.value;
    return found;
  }

  function refreshLabels() {
    for (const node of dialog.querySelectorAll("[data-color-message]")) node.textContent = msg(node.dataset.colorMessage);
    preview.setAttribute("aria-label", msg("preview"));
    plane.setAttribute("aria-label", msg("plane"));
    if (!active) return;
    setError(active.error);
    const focused = document.activeElement;
    const group = focused?.closest(".color-swatches");
    const selected = focused?.dataset.color;
    renderSwatches();
    if (group && selected) focusMenuControl(group.querySelector(`[data-color="${selected}"]`), { reveal: false });
    updateNames();
  }

  function renderSwatches() {
    const create = ({ hex: color, label }) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "color-swatch";
      button.dataset.color = color;
      button.style.setProperty("--swatch", color);
      button.setAttribute("aria-label", label ?? color);
      button.title = label ?? color;
      button.setAttribute("aria-pressed", String(active.color.hex === color));
      button.addEventListener("click", () => setHex(color));
      return button;
    };
    palette.replaceChildren(...readNames().filter(color => color.palette).map(create));
    const available = recent.filter(color => active.allowAlpha || color.length === 7);
    recentBox.replaceChildren(...available.map(color => create({ hex: color })));
    recentSection.hidden = available.length === 0;
  }

  function updateFields(except = null) {
    const { color } = active;
    const { hsv, rgb } = color;
    const hueStep = Math.min(359, Math.round(hsv.hue));
    const vivid = workshopColorFromHsv({ hue: hsv.hue, saturation: 1, value: 1 }, 255).hex;
    plane.style.setProperty("--color-hue", vivid);
    plane.style.setProperty("--color-saturation", `${hsv.saturation * 100}%`);
    plane.style.setProperty("--color-value", `${(1 - hsv.value) * 100}%`);
    plane.title = msg("plane-value", { saturation: percent(hsv.saturation), value: percent(hsv.value) });
    preview.style.setProperty("--swatch", color.hex);
    preview.textContent = color.hex.toUpperCase();
    hue.value = hueStep;
    for (const [key, field] of rgbFields) if (field !== except) field.value = rgb[key];
    for (const [key, field] of hsvFields) if (field !== except) field.value = key === "hue" ? hueStep : percent(hsv[key]);
    if (alpha !== except) alpha.value = percent(rgb.alpha / 255);
    if (hex !== except) hex.value = color.hex.toUpperCase();
    for (const button of dialog.querySelectorAll("[data-color]")) {
      button.setAttribute("aria-pressed", String(button.dataset.color === color.hex));
    }
  }

  function selectColor(color, except) {
    if (!active || active.committing) return;
    const committed = active.color.hex;
    active.color = color;
    updateFields(except);
    setError(null);
    if (committed !== color.hex) active.preview?.(color.hex);
  }

  function setHex(value, except) {
    if (!active || active.committing) return;
    const chosen = workshopColorHex(value, active.allowAlpha);
    if (chosen) selectColor(workshopColorFromRgb(parseColor(chosen), active.color.hsv.hue), except);
    else setError(active.allowAlpha ? "invalid-hex-alpha" : "invalid-hex");
  }

  function setHsv(partial, except) {
    if (!active || active.committing) return;
    selectColor(workshopColorFromHsv({ ...active.color.hsv, ...partial }, active.color.rgb.alpha), except);
  }

  function setPlaneEditing(editing) {
    planeEditing = editing;
    plane.setAttribute("aria-pressed", String(editing));
  }

  function nudgePlane(axis, direction) {
    if (!active || active.committing) return false;
    const key = axis === "h" ? "saturation" : "value";
    setHsv({ [key]: bounded(active.color.hsv[key] + direction * (axis === "h" ? .025 : -.025), 0, 1) });
    return true;
  }

  function positionPlane(event) {
    const bounds = plane.getBoundingClientRect();
    if (bounds.width === 0 || bounds.height === 0) return;
    setHsv({ saturation: bounded((event.clientX - bounds.x) / bounds.width, 0, 1),
      value: 1 - bounded((event.clientY - bounds.y) / bounds.height, 0, 1) });
  }

  plane.addEventListener("pointerdown", event => {
    if (event.button !== 0 || pointerId !== null || active?.committing) return;
    event.preventDefault();
    focusMenuControl(plane, { reveal: false });
    pointerId = event.pointerId;
    plane.setPointerCapture(pointerId);
    positionPlane(event);
  });
  plane.addEventListener("pointermove", event => { if (event.pointerId === pointerId) positionPlane(event); });
  plane.addEventListener("lostpointercapture", event => { if (event.pointerId === pointerId) pointerId = null; });
  plane.addEventListener("click", event => {
    if (event.detail === 0 && !active?.committing) setPlaneEditing(!planeEditing);
  });
  plane.addEventListener("blur", () => setPlaneEditing(false));
  hue.addEventListener("input", () => setHsv({ hue: Number(hue.value) }));

  function readNumber(field, maximum, apply) {
    if (!active || active.committing) return;
    if (!Number.isInteger(field.valueAsNumber) || field.valueAsNumber < 0 || field.valueAsNumber > maximum) setError("invalid-value");
    else apply(field.valueAsNumber);
  }

  for (const [key, field, max] of rgbFields) field.addEventListener("input", () => readNumber(field, max,
    value => selectColor(workshopColorFromRgb({ ...active.color.rgb, [key]: value }, active.color.hsv.hue), field)));
  for (const [key, field, max] of hsvFields) field.addEventListener("input", () => readNumber(field, max,
    value => setHsv({ [key]: key === "hue" ? value : value / 100 }, field)));
  alpha.addEventListener("input", () => readNumber(alpha, 100,
    value => selectColor(workshopColorWithAlpha(active.color, Math.round(value * 255 / 100)), alpha)));
  hex.addEventListener("input", () => setHex(hex.value, hex));
  name.addEventListener("input", () => {
    if (!active || active.committing) return;
    const matches = updateNames();
    setError(matches.matches.length ? null : "unknown-name");
    if (matches.exact) setHex(matches.exact.hex);
  });
  names.addEventListener("change", () => { chooseName.disabled = !names.value; });
  chooseName.addEventListener("click", () => setHex(names.value));

  function showFormat() {
    for (const zone of details.querySelectorAll("[data-color-format]")) zone.hidden = zone.dataset.colorFormat !== format.value;
  }

  toggleDetails.addEventListener("click", () => {
    details.hidden = !details.hidden;
    toggleDetails.setAttribute("aria-expanded", String(!details.hidden));
    if (details.hidden) { setError(null); updateFields(); }
  });
  format.addEventListener("change", () => { showFormat(); setError(null); updateFields(); });

  function dismiss(session, committed = false) {
    if (active !== session) return false;
    if (!committed) session.cancel?.();
    active = null;
    pointerId = null;
    setPlaneEditing(false);
    session.preview?.(null);
    dialog.close();
    onClose?.();
    return true;
  }

  dialog.addEventListener("cancel", event => {
    event.preventDefault();
    if (planeEditing) return setPlaneEditing(false);
    if (active) dismiss(active);
  });
  cancel.addEventListener("click", () => { if (active) dismiss(active); });
  dialog.addEventListener("keydown", event => {
    // Enter in a direct field validates the field before any form submission.
    if (event.key === "Enter" && event.target.matches("input:not([type=range])") && !event.isComposing) {
      event.preventDefault();
      if (event.target === name && !active?.committing) {
        const found = updateNames();
        if (found.exact) setHex(found.exact.hex);
        else setError(found.matches.length ? "choose-a-match" : "unknown-name");
      }
      return;
    }
    handleMenuKey(dialog, event, (axis, direction) => {
      if (planeEditing && document.activeElement === plane) return nudgePlane(axis, direction);
      return moveDomMenu(dialog, axis, direction);
    });
  });
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const session = active;
    if (!session || session.committing || (session.error && session.error !== "apply-failed")) return;
    if (!session.applyUnchanged && session.original === session.color.hex) return dismiss(session, true);
    session.committing = true;
    accept.disabled = true;
    try {
      if (await session.commit(session.color.hex) === false) {
        if (active === session) setError("apply-failed");
      } else if (active === session) {
        recent = recordWorkshopColor(recent, session.color.hex);
        try { document.defaultView.localStorage.setItem(RECENT_COLORS_KEY, JSON.stringify(recent)); } catch {}
        dismiss(session, true);
      }
    } catch {
      if (active === session) setError("apply-failed");
    } finally {
      if (active === session) {
        session.committing = false;
        accept.disabled = false;
      }
    }
  });

  applicationLocalization.onChange(refreshLabels);
  refreshLabels();
  return {
    element: dialog,
    open({ label, color, allowAlpha = false, applyUnchanged = false, preview: render, commit, cancel: cancelCommit }) {
      if (active) return false;
      const chosen = workshopColorHex(color, allowAlpha);
      if (!chosen) return false;
      active = { color: workshopColorFromRgb(parseColor(chosen)), original: chosen,
        allowAlpha, applyUnchanged, preview: render, commit, cancel: cancelCommit };
      get("h2").textContent = label;
      alphaSection.hidden = !allowAlpha;
      details.hidden = true;
      toggleDetails.setAttribute("aria-expanded", "false");
      format.value = "rgb";
      showFormat();
      name.value = "";
      setError(null);
      accept.disabled = false;
      renderSwatches();
      updateNames();
      updateFields();
      onOpen?.();
      dialog.showModal();
      dialog.scrollTop = 0;
      focusMenuControl(plane, { reveal: false });
      return true;
    },
    controller(action) {
      const { horizontal, vertical, confirm, cancel: back } = action;
      if (!active) return;
      if (planeEditing && document.activeElement === plane) {
        if (back || confirm) return setPlaneEditing(false);
        if (vertical || horizontal) return nudgePlane(vertical ? "v" : "h", vertical || horizontal);
      }
      handleDialogPad(dialog, action);
    },
    close() { return active ? dismiss(active) : false; }
  };
}
