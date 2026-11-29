import { awaitWithAbort } from "../audio3/abortable.js";
import { checkWorkshopImage } from "./media-requirements.js";

function confirmWorkshopAudioUrl(url, signal) {
  const audio = new Audio();
  return awaitWithAbort(() => new Promise((resolve, reject) => {
    audio.preload = "metadata";
    audio.onloadedmetadata = resolve;
    audio.onerror = () => reject(new Error("Audio metadata could not be decoded"));
    audio.src = url;
  }), signal).finally(() => {
    audio.onloadedmetadata = null;
    audio.onerror = null;
    audio.removeAttribute("src");
    audio.load();
  });
}

export async function prepareWorkshopAudioAsset(registry, asset, ownerSignal, { timeoutMs = 8000 } = {}) {
  const controller = new AbortController();
  const cancel = () => controller.abort(ownerSignal.reason);
  if (ownerSignal?.aborted) cancel();
  else ownerSignal?.addEventListener("abort", cancel, { once: true });
  const timeout = setTimeout(() => controller.abort(new Error("Audio preparation timed out")), timeoutMs);
  let url = null;
  const release = () => {
    if (url === null) return;
    url = null;
    registry.revoke(asset);
  };
  try {
    url = await awaitWithAbort(() => registry.url(asset), controller.signal, () => registry.revoke(asset));
    await confirmWorkshopAudioUrl(url, controller.signal);
    if (controller.signal.aborted) throw controller.signal.reason;
    return { release };
  } catch (error) {
    release();
    throw controller.signal.reason ?? error;
  } finally {
    clearTimeout(timeout);
    ownerSignal?.removeEventListener("abort", cancel);
  }
}

export async function verifyWorkshopMedia(requirements, imageCache, signal) {
  for (const requirement of requirements) {
    const { pack, path, kind } = requirement;
    if (signal.aborted) throw signal.reason;
    if (kind === "image") {
      const lease = await imageCache.acquire(pack, path, { signal });
      try {
        if (!checkWorkshopImage(requirement, lease.image)) throw new Error(`Invalid image geometry: ${pack.id}/${path}`);
      } finally {
        lease.release();
      }
      continue;
    }
    const lease = await prepareWorkshopAudioAsset(pack.assetRegistry, path, signal);
    lease.release();
  }
}

function currentRegistries(registries) {
  return [...registries].every(([registry, generation]) => !registry.disposed && registry.generation === generation);
}

export function createWorkshopMediaChecks({ generation, plan, verify, report }) {
  const checks = new Map();
  const waiting = [];
  let active = 0;

  function cancel(key) {
    const entry = checks.get(key);
    if (entry?.status !== "checking") return;
    checks.delete(key);
    const index = waiting.indexOf(entry);
    if (index >= 0) waiting.splice(index, 1);
    entry.controller.abort();
    entry.complete("unverified");
  }

  function next() {
    while (active < 4 && waiting.length) {
      const entry = waiting.shift();
      if (checks.get(entry.key) !== entry) continue;
      active++;
      const timeout = setTimeout(() => entry.controller.abort(), 12000);
      void Promise.resolve().then(() => verify(entry.requirements.media, entry.controller.signal)).then(() => {
        if (checks.get(entry.key) !== entry) return;
        if (entry.generation !== generation() || !currentRegistries(entry.registries)) cancel(entry.key);
        else entry.complete(entry.requirements.substitute ? "substitute" : "ready");
      }, error => {
        if (checks.get(entry.key) !== entry) return;
        if (entry.generation !== generation() || !currentRegistries(entry.registries)) cancel(entry.key);
        else {
          report(error, entry.key);
          entry.complete("unavailable");
        }
      }).finally(() => {
        clearTimeout(timeout);
        active--;
        next();
      });
    }
  }

  function request(row, { priority = false } = {}) {
    const key = row.key;
    let entry = checks.get(key);
    const source = generation();
    if (entry && (entry.generation !== source || !currentRegistries(entry.registries)
        || priority && entry.status === "unavailable")) {
      cancel(key);
      checks.delete(key);
      entry = null;
    }
    if (entry) {
      checks.delete(key);
      checks.set(key, entry);
      if (priority && !entry.priority) {
        entry.priority = true;
        const index = waiting.indexOf(entry);
        if (index >= 0) waiting.unshift(...waiting.splice(index, 1));
      }
      return entry;
    }
    let finish;
    const pending = new Promise(resolve => { finish = resolve; });
    entry = { key, status: "checking", generation: source, registries: new Map(), priority, pending,
      controller: new AbortController(), complete: status => {
        entry.status = status;
        finish(status);
      } };
    checks.set(key, entry);
    const oldest = checks.keys().next().value;
    if (checks.size > 256) {
      cancel(oldest);
      checks.delete(oldest);
    }
    try {
      const requirements = plan(row.ref);
      entry.registries = new Map(requirements.media.map(({ pack }) => [pack.assetRegistry, pack.assetRegistry.generation]));
      if (!requirements.media.length) entry.complete(requirements.substitute ? "substitute" : "ready");
      else {
        entry.requirements = requirements;
        if (priority) waiting.unshift(entry);
        else waiting.push(entry);
        next();
      }
    } catch (error) {
      report(error, key);
      entry.complete("unavailable");
    }
    return entry;
  }

  function keepVisible(keys) {
    const visible = new Set(keys);
    for (const [key, entry] of checks) {
      if (entry.status === "checking" && !entry.priority && !visible.has(key)) cancel(key);
    }
  }

  return { request, keepVisible, cancel };
}
