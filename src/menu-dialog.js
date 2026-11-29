import { t } from "./localization/index.js";
import "./localization/ja-shell.js";
import "./localization/ja-save.js";
import { acceptMenuAction } from "./menu-ui.js";
import { focusMenuControl, menuControlAvailable, moveDomMenu, repairMenuFocus } from "./ui-nav.js";

// Native dialog focus, Escape and pointer capture also work over DOM-based game screens.
export async function requestSaveDecision(dialog, description, commit, feedback, acceptLabel, exportBackup = null, preview = null) {
  if (dialog.open) return false;
  if (!description) return commit();
  const message = dialog.querySelector("p");
  message.textContent = description;
  if (preview) message.after(preview);
  const acceptButton = dialog.querySelector('[value="accept"]');
  if (acceptLabel) delete acceptButton.dataset.l10n;
  else acceptButton.dataset.l10n = "dialog.apply-save-change";
  acceptButton.textContent = acceptLabel ?? t("dialog.apply-save-change");
  const exportButton = dialog.querySelector('[value="export"]');
  const exportStatus = dialog.querySelector("#save-confirmation-export-status");
  if (exportButton) exportButton.hidden = !exportBackup;
  if (exportStatus) exportStatus.hidden = true;
  const origin = dialog.ownerDocument.activeElement;
  dialog.returnValue = "";
  dialog.showModal();
  focusMenuControl(dialog.querySelector('[value="cancel"]'));
  return new Promise((resolve, reject) => {
    // A form submission closes the modal synchronously. Use the form event to claim
    // this operation before a second click or a new prompt can affect it.
    const session = new AbortController();
    const finish = accepted => {
      session.abort();
      preview?.remove();
      if (dialog.open) dialog.close();
      if (origin?.isConnected && !origin.matches(":disabled")) origin.focus({ preventScroll: true });
      if (accepted) Promise.resolve().then(commit).then(resolve, reject);
      else resolve(false);
    };
    if (exportBackup && exportButton && exportStatus) exportButton.addEventListener("click", () => {
      try {
        acceptMenuAction(feedback, exportBackup);
        exportStatus.textContent = t("save.download-started");
      } catch (error) { exportStatus.textContent = error.message; }
      exportStatus.hidden = false;
    }, { signal: session.signal });
    dialog.addEventListener("submit", event => {
      event.preventDefault();
      acceptMenuAction(feedback, () => finish(event.submitter?.value === "accept"));
    }, { signal: session.signal });
    dialog.addEventListener("cancel", event => {
      event.preventDefault();
      acceptMenuAction(feedback, () => finish(false));
    }, { signal: session.signal });
    dialog.addEventListener("close", () => {
      if (!dialog.open) finish(false);
    }, { signal: session.signal });
  });
}

/** Pad directions share focus targets with keyboard arrows. Accept and cancel are edges. */
export function handleDialogPad(dialog, { vertical, horizontal, confirm, cancel },
  move = (axis, dir) => moveDomMenu(dialog, axis, dir, { pad: true })) {
  if (cancel) {
    const event = new dialog.ownerDocument.defaultView.Event("cancel", { cancelable: true });
    if (dialog.dispatchEvent(event) && dialog.open) dialog.close();
    return;
  }
  if (vertical || horizontal) {
    move(vertical ? "v" : "h", vertical || horizontal);
    return;
  }
  if (!confirm) return;
  const active = dialog.ownerDocument.activeElement;
  if (!menuControlAvailable(dialog, active)) repairMenuFocus(dialog);
  else if (active.matches("button, input[type=checkbox], input[type=radio], a[href]")) active.click();
}

// Only new departures compete for this operation. Resumes continue to use their
// own saved run identities and verification.
let newRunInProgress = false;

export function newRunImpact(destination, normalSave, mmeSave) {
  if (!normalSave && !mmeSave) return "";
  const notices = [];
  if (normalSave) notices.push(destination.mode === "mme"
    ? t("save.resume-kept", { name: normalSave })
    : t("save.resume-discarded", { name: normalSave }));
  if (mmeSave) notices.push(destination.mode === "mme"
    ? t("save.resume-replaced", { name: mmeSave })
    : t("save.resume-kept", { name: mmeSave }));
  return t("save.departure-impact", { destination: destination.label, changes: notices.join("\n") });
}

export async function requestNewRun({ description, readContext, prepare, confirm, commit, stale }) {
  if (newRunInProgress) return false;
  newRunInProgress = true;
  let live = true;
  try {
    const original = readContext();
    const stillCurrent = () => readContext().every((value, index) => Object.is(value, original[index]));
    if (prepare) {
      await prepare();
      if (!stillCurrent()) return stale();
    }
    let claimed = false;
    const accept = () => {
      if (!live || claimed) return false;
      claimed = true;
      return stillCurrent() ? commit() : stale();
    };
    return await confirm(description, accept);
  } finally {
    live = false;
    newRunInProgress = false;
  }
}
