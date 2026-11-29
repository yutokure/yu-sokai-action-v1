import { applicationLocalization, t } from "./localization/index.js";
import "./localization/ja-shell.js";

const RELOAD_ATTEMPT_PREFIX = "yu-sokai-action-runtime-reload:";
const UPDATE_CURRENT = "current";
const UPDATE_WAITING = "waiting";
const UPDATE_ACTIVATED_MISMATCH = "activated-mismatch";

function readWorkerBuildId(worker, MessageChannelClass, timeoutMs) {
  if (!worker || typeof worker.postMessage !== "function" || !MessageChannelClass) return Promise.resolve(null);
  return new Promise(resolve => {
    let settled = false;
    const finish = buildId => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      channel.port1.close?.();
      channel.port2.close?.();
      resolve(typeof buildId === "string" && buildId ? buildId : null);
    };
    const channel = new MessageChannelClass();
    const timeout = setTimeout(() => finish(null), timeoutMs);
    channel.port1.onmessage = event => {
      if (event.data?.type === "RUNTIME_BUILD_ID") finish(event.data.buildId);
      else finish(null);
    };
    channel.port1.start?.();
    try {
      worker.postMessage({ type: "GET_RUNTIME_BUILD_ID" }, [channel.port2]);
    } catch {
      channel.port2.close?.();
      finish(null);
    }
  });
}

export function createRuntimeUpdateGuard({
  runtimeBuildId,
  serviceWorkerContainer = globalThis.navigator?.serviceWorker,
  document = globalThis.document,
  location = globalThis.location,
  sessionStorage = globalThis.sessionStorage,
  MessageChannelClass = globalThis.MessageChannel,
  queryTimeoutMs = 1500,
  onPending = () => {}
} = {}) {
  let updateState = UPDATE_CURRENT;
  let pendingBuildId = null;
  let controllerBuildId = null;
  let registration = null;
  let lastController = serviceWorkerContainer?.controller || null;
  let started = false;
  let releaseLocaleListener;
  let automaticReloadAttempted = false;

  const notice = document?.getElementById?.("runtime-update-notice") || null;
  const message = document?.getElementById?.("runtime-update-message") || null;
  const reloadButton = document?.getElementById?.("runtime-update-reload") || null;

  function renderState() {
    if (updateState === UPDATE_WAITING) {
      if (message) message.textContent = t("shell.update-waiting");
      if (notice) notice.hidden = false;
      if (reloadButton) reloadButton.hidden = true;
      return;
    }
    if (updateState === UPDATE_ACTIVATED_MISMATCH) {
      if (message) message.textContent = t("shell.update-mismatch");
      if (notice) notice.hidden = false;
      if (reloadButton) reloadButton.hidden = false;
      return;
    }
    if (message) message.textContent = "";
    if (notice) notice.hidden = true;
    if (reloadButton) reloadButton.hidden = true;
  }

  function notifyPending() {
    renderState();
    onPending({
      runtimeBuildId,
      serviceWorkerBuildId: controllerBuildId,
      pendingServiceWorkerBuildId: pendingBuildId,
      state: updateState
    });
  }

  function markWaiting(buildId = null) {
    if (buildId && buildId === runtimeBuildId) return;
    const changed = updateState !== UPDATE_WAITING || pendingBuildId !== buildId;
    if (buildId) pendingBuildId = buildId;
    updateState = UPDATE_WAITING;
    if (changed) notifyPending();
    else renderState();
  }

  function markActivatedMismatch(buildId = null) {
    const changed = updateState !== UPDATE_ACTIVATED_MISMATCH || controllerBuildId !== buildId;
    controllerBuildId = buildId;
    // Reloading this page cannot activate a known waiting worker. Preserve the
    // close-all-tabs state even if the active worker ID is unknown or stale.
    if (updateState === UPDATE_WAITING || registration?.waiting) {
      updateState = UPDATE_WAITING;
      if (changed) notifyPending();
      else renderState();
      return;
    }
    updateState = UPDATE_ACTIVATED_MISMATCH;
    pendingBuildId = null;
    if (changed) notifyPending();
    else renderState();
  }

  async function compareWorker(worker, role) {
    const buildId = await readWorkerBuildId(worker, MessageChannelClass, queryTimeoutMs);
    if (role === "controller" && worker === serviceWorkerContainer?.controller) {
      if (buildId && buildId === runtimeBuildId) {
        controllerBuildId = buildId;
        if (updateState === UPDATE_ACTIVATED_MISMATCH) {
          updateState = registration?.waiting ? UPDATE_WAITING : UPDATE_CURRENT;
          pendingBuildId = null;
        }
        renderState();
      } else {
        markActivatedMismatch(buildId);
      }
    } else if (role === "waiting") {
      markWaiting(buildId);
    }
    return buildId;
  }

  function watchInstallingWorker(worker) {
    if (!worker?.addEventListener) return;
    const inspect = () => {
      if (worker.state === "installed" && serviceWorkerContainer?.controller) {
        void compareWorker(worker, "waiting");
      }
    };
    worker.addEventListener("statechange", inspect);
    inspect();
  }

  function onUpdateFound() {
    watchInstallingWorker(registration?.installing);
  }

  function onControllerChange() {
    const nextController = serviceWorkerContainer?.controller || null;
    if (nextController === lastController) return;
    lastController = nextController;
    controllerBuildId = null;
    if (nextController) void compareWorker(nextController, "controller");
  }

  function reload({ automatic = false } = {}) {
    // A waiting worker cannot be activated by reloading one tab. Only a page
    // already controlled by a different generation can safely reload into it.
    if (updateState !== UPDATE_ACTIVATED_MISMATCH || typeof location?.reload !== "function") return false;
    const target = controllerBuildId || "unknown";
    const key = `${RELOAD_ATTEMPT_PREFIX}${runtimeBuildId}:${target}`;
    if (automatic) {
      if (automaticReloadAttempted) return false;
      automaticReloadAttempted = true;
      try {
        if (sessionStorage?.getItem(key) === "1") return false;
        sessionStorage?.setItem(key, "1");
      } catch {
        // The in-memory latch still limits automatic retries in this page.
      }
    }
    location.reload();
    return true;
  }

  function onReloadClick(event) {
    event?.preventDefault?.();
    reload();
  }

  async function start() {
    if (started || !serviceWorkerContainer?.register) return null;
    started = true;
    releaseLocaleListener = applicationLocalization.onChange(renderState);
    serviceWorkerContainer.addEventListener?.("controllerchange", onControllerChange);
    reloadButton?.addEventListener?.("click", onReloadClick);
    try {
      registration = await serviceWorkerContainer.register("./sw.js", { updateViaCache: "none" });
      registration?.addEventListener?.("updatefound", onUpdateFound);
      // A waiting worker survives page reloads. Inspect it before requesting a
      // network update so offline tabs still show the right instructions.
      if (registration?.waiting) await compareWorker(registration.waiting, "waiting");
      watchInstallingWorker(registration?.installing);
      const update = registration?.update?.();
      update?.catch?.(() => {});
    } catch {
      // An existing controller may still have a mismatched or unknown ID.
    }
    if (serviceWorkerContainer.controller) {
      lastController = serviceWorkerContainer.controller;
      await compareWorker(lastController, "controller");
    }
    renderState();
    return registration;
  }

  function destroy() {
    releaseLocaleListener?.();
    serviceWorkerContainer?.removeEventListener?.("controllerchange", onControllerChange);
    reloadButton?.removeEventListener?.("click", onReloadClick);
  }

  async function getControllerBuildId() {
    const controller = serviceWorkerContainer?.controller || null;
    if (!controller) {
      controllerBuildId = null;
      return null;
    }
    return compareWorker(controller, "controller");
  }

  return Object.freeze({
    start,
    reload,
    destroy,
    isPending: () => updateState !== UPDATE_CURRENT,
    isWaiting: () => updateState === UPDATE_WAITING,
    isActivatedMismatch: () => updateState === UPDATE_ACTIVATED_MISMATCH,
    shouldAutomaticallyReload: () => updateState === UPDATE_ACTIVATED_MISMATCH,
    allowRuntimeOperation: () => updateState === UPDATE_CURRENT,
    getBuildInfo: () => ({
      runtimeBuildId,
      serviceWorkerBuildId: controllerBuildId,
      pendingServiceWorkerBuildId: updateState === UPDATE_WAITING ? pendingBuildId : null,
      updatePending: updateState !== UPDATE_CURRENT,
      updateState
    }),
    getControllerBuildId
  });
}
