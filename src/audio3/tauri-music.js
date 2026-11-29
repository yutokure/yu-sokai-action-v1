import { SUPPORTED_AUDIO_EXTENSIONS } from "./music-library.js";
import { awaitWithAbort } from "./abortable.js";
import { createNativeMusicError } from "./music-recovery.js";
import { t } from "../localization/index.js";
import "../localization/ja-music.js";

function defaultAbortError() {
  const error = new Error("Operation aborted");
  error.name = "AbortError";
  return error;
}

function makeOwnerError(factory, fallback) {
  try {
    const error = factory?.();
    if (error) return error;
  } catch {
    // Error factories are diagnostic only; ownership must still settle.
  }
  return fallback();
}

/**
 * Share one native stream-info query without letting a cancelled consumer
 * orphan the owner operation. The native invoke has no portable cancellation
 * signal, so a started query remains attached to this owner until it settles.
 */
export function createTauriMusicStreamInfoOwner({
  getStreamInfo,
  timeoutMs = 15000,
  abortError = defaultAbortError,
  timeoutError = () => new Error("Operation timed out")
} = {}) {
  if (typeof getStreamInfo !== "function") throw new TypeError("stream-info operation must be a function");
  const timeout = Math.max(1, Number(timeoutMs) || 15000);
  let flight = null;
  let disposed = false;

  const makeAbort = () => makeOwnerError(abortError, defaultAbortError);
  const makeTimeout = () => makeOwnerError(timeoutError, () => new Error("Operation timed out"));

  function clearFlight(current) {
    if (flight === current) flight = null;
  }

  function settleShared(current, error = null, value = undefined) {
    if (current.sharedSettled) return;
    current.sharedSettled = true;
    clearTimeout(current.timer);
    current.timer = null;
    if (error) current.rejectShared(error);
    else current.resolveShared(value);
  }

  function settleNative(current, error = null, value = undefined) {
    if (current.nativeSettled) return;
    current.nativeSettled = true;
    clearTimeout(current.timer);
    current.timer = null;
    if (error) {
      current.expired = true;
      clearFlight(current);
      settleShared(current, error);
      return;
    }
    if (current.expired || disposed) {
      clearFlight(current);
      if (!current.sharedSettled) settleShared(current, makeAbort());
      return;
    }
    // A successful result is safe to cache for later consumers. The native
    // operation is already settled, so a zero-consumer flight owns no work.
    settleShared(current, null, value);
  }

  function startFlight(current) {
    if (current.startScheduled || current.nativeSettled || current.expired) return;
    current.startScheduled = true;
    current.timer = setTimeout(() => {
      if (current.nativeSettled || current.sharedSettled) return;
      current.expired = true;
      settleShared(current, makeTimeout());
      // Once native invoke has started there is no portable way to stop it.
      // Its tracked promise still owns cleanup through settleNative().
      if (!current.nativeStarted) current.controller.abort();
    }, timeout);
    current.timer.unref?.();
    current.nativeOperation = awaitWithAbort(
      ownerSignal => {
        if (ownerSignal.aborted || current.expired || !current.consumers) throw makeAbort();
        current.nativeStarted = true;
        let result;
        try { result = getStreamInfo(); }
        catch (error) {
          settleNative(current, error);
          throw error;
        }
        return Promise.resolve(result).then(
          value => {
            settleNative(current, null, value);
            return value;
          },
          error => {
            settleNative(current, error);
            throw error;
          }
        );
      },
      current.controller.signal,
      null,
      abortError
    );
    current.nativeOperation.then(
      value => settleNative(current, null, value),
      error => settleNative(current, error)
    );
  }

  function createFlight() {
    let resolveShared;
    let rejectShared;
    const current = {
      consumers: 0,
      controller: new AbortController(),
      nativeStarted: false,
      nativeSettled: false,
      startScheduled: false,
      expired: false,
      sharedSettled: false,
      timer: null,
      nativeOperation: null,
      promise: new Promise((resolve, reject) => {
        resolveShared = resolve;
        rejectShared = reject;
      }),
      resolveShared,
      rejectShared
    };
    // A cancelled last consumer may retire the shared promise before the
    // owner microtask reports its rejection. Keep that internal rejection
    // handled while preserving the rejected promise for active consumers.
    current.promise.catch(() => {});
    return current;
  }

  function acquire(signal) {
    let current = flight;
    if (current?.expired && !current.nativeSettled) {
      throw createNativeMusicError("NATIVE_BUSY", {
        operation: "stream-info",
        status: 503,
        retryAt: Date.now() + 1000
      });
    }
    if (current?.expired && current.nativeSettled) {
      clearFlight(current);
      current = null;
    }
    if (!current || current.expired) {
      current = createFlight();
      flight = current;
    }
    current.consumers += 1;
    let released = false;
    const onAbort = () => release();
    const release = () => {
      if (released) return;
      released = true;
      signal?.removeEventListener?.("abort", onAbort);
      current.consumers = Math.max(0, current.consumers - 1);
      if (!current.consumers && !current.nativeSettled && !current.nativeStarted && !current.expired) {
        current.expired = true;
        clearFlight(current);
        settleShared(current, makeAbort());
        current.controller.abort();
      }
    };
    signal?.addEventListener?.("abort", onAbort, { once: true });
    if (signal?.aborted) release();
    if (!released) startFlight(current);
    return { flight: current, release };
  }

  async function resolve(signal = null) {
    if (disposed || signal?.aborted) throw makeAbort();
    const lease = acquire(signal);
    try {
      return await awaitWithAbort(
        consumerSignal => {
          if (consumerSignal?.aborted) throw makeAbort();
          return lease.flight.promise;
        },
        signal,
        null,
        abortError
      );
    } finally {
      lease.release();
    }
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    const current = flight;
    if (!current) return;
    current.expired = true;
    if (!current.sharedSettled) settleShared(current, makeAbort());
    if (!current.nativeStarted && !current.nativeSettled) {
      current.controller.abort();
      clearFlight(current);
    }
  }

  function snapshot() {
    if (!flight) return Object.freeze({ logical: null, physical: null, quarantined: false });
    return Object.freeze({
      logical: flight.sharedSettled ? flight.expired ? "RETIRED" : "SETTLED" : "PENDING",
      physical: flight.nativeSettled ? "DRAINED" : flight.nativeStarted ? "DRAINING" : "RESERVED",
      quarantined: Boolean(flight.expired && !flight.nativeSettled),
      consumers: flight.consumers,
      nativeStarted: flight.nativeStarted,
      nativeSettled: flight.nativeSettled
    });
  }

  return { resolve, dispose, snapshot };
}

function nativeJoin(parent, name) {
  const left = String(parent || "").replace(/[\\/]+$/, "");
  if (!left) return String(name || "");
  const separator = left.includes("\\") ? "\\" : "/";
  return left + separator + String(name || "");
}

export function getTauriGlobal(scope = globalThis) {
  return scope?.__TAURI__ || null;
}

export function isTauriEnvironment(scope = globalThis) {
  return Boolean(
    getTauriGlobal(scope)
      || scope?.__TAURI_INTERNALS__
      || scope?.document?.documentElement?.dataset?.tauri === "true"
  );
}

export function isTauriAndroidEnvironment(scope = globalThis) {
  if (!isTauriEnvironment(scope)) return false;
  const platform = scope?.__TAURI__?.os?.platform;
  if (typeof platform === "string" && platform.toLowerCase() === "android") return true;
  return /\bandroid\b/i.test(String(scope?.navigator?.userAgent || ""));
}

export function isTauriDesktopEnvironment(scope = globalThis) {
  return isTauriEnvironment(scope) && !isTauriAndroidEnvironment(scope)
    && !/\bios\b/i.test(String(scope?.navigator?.userAgent || ""));
}

function isTauriWindowsEnvironment(scope = globalThis) {
  const platform = scope?.__TAURI__?.os?.platform;
  return /windows/i.test(String(platform || ""))
    || /windows/i.test(String(scope?.navigator?.userAgent || ""))
    || /^win/i.test(String(scope?.navigator?.platform || ""))
    || /windows/i.test(String(scope?.navigator?.userAgentData?.platform || ""));
}

function getTauriInvoke(scope = globalThis) {
  return getTauriGlobal(scope)?.core?.invoke;
}

export function invokeTauriMusicCommand(command, args = {}, scope = globalThis) {
  const invoke = getTauriInvoke(scope);
  if (typeof invoke !== "function") throw new Error("Tauriの音楽commandを利用できません");
  return invoke(command, args);
}

export function scanTauriMusicFolder(rootPath, scope = globalThis, owner = {}) {
  return invokeTauriMusicCommand("scan_music_folder", {
    rootPath: String(rootPath || ""),
    jobId: owner?.jobId,
    rootOwner: owner?.rootOwner,
    flightOwner: owner?.flightOwner,
    generation: owner?.generation
  }, scope);
}

export function registerTauriMusicFolder(rootPath, scope = globalThis, owner = {}) {
  return invokeTauriMusicCommand("register_music_folder", {
    rootPath: String(rootPath || ""),
    jobId: owner?.jobId,
    rootOwner: owner?.rootOwner,
    flightOwner: owner?.flightOwner,
    generation: owner?.generation
  }, scope);
}

export function cancelTauriMusicFolderJob(owner = {}, scope = globalThis) {
  return invokeTauriMusicCommand("cancel_music_folder_job", {
    jobId: String(owner?.jobId || ""),
    rootOwner: String(owner?.rootOwner || ""),
    flightOwner: String(owner?.flightOwner || ""),
    generation: Number(owner?.generation) || 0
  }, scope);
}

export function getTauriMusicFolderJobStatus(owner = {}, scope = globalThis) {
  return invokeTauriMusicCommand("get_music_folder_job_status", {
    jobId: String(owner?.jobId || ""),
    rootOwner: String(owner?.rootOwner || ""),
    flightOwner: String(owner?.flightOwner || ""),
    generation: Number(owner?.generation) || 0
  }, scope);
}

export function revokeTauriMusicFolder(streamToken, scope = globalThis) {
  return invokeTauriMusicCommand("revoke_music_folder", { streamToken: String(streamToken || "") }, scope);
}

export function getTauriMusicStreamInfo(scope = globalThis) {
  return invokeTauriMusicCommand("get_music_stream_info", {}, scope);
}

export function getTauriMusicFileIdentity(streamToken, relativePath, scope = globalThis) {
  return invokeTauriMusicCommand("get_music_file_identity", {
    streamToken: String(streamToken || ""),
    relativePath: String(relativePath || "")
  }, scope);
}

export function getTauriMusicFileIdentityByPath(absolutePath, scope = globalThis) {
  return invokeTauriMusicCommand("get_music_file_identity_by_path", {
    absolutePath: String(absolutePath || "")
  }, scope);
}

function encodeUtf8Base64Url(value, scope = globalThis) {
  const encoder = scope?.TextEncoder || globalThis.TextEncoder;
  const encode = scope?.btoa || globalThis.btoa;
  if (typeof encoder !== "function" || typeof encode !== "function") throw new Error("音楽stream URLを生成できません");
  const bytes = new encoder().encode(String(value));
  let binary = "";
  for (let index = 0; index < bytes.length; index += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
  }
  return encode(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

export function tauriMusicTransportMode(scope = globalThis) {
  let requested = scope?.__YU_MUSIC_TRANSPORT__;
  if (requested == null) {
    try { requested = new URLSearchParams(String(scope?.location?.search || "")).get("musicTransport"); } catch {}
  }
  const mode = String(requested || "auto").toLowerCase();
  return ["auto", "loopback", "asset", "legacy-custom"].includes(mode) ? mode : "auto";
}

function validateStreamTarget(streamToken, relativePath) {
  const token = String(streamToken || "");
  const relative = String(relativePath || "").replaceAll("\\", "/");
  const parts = relative.split("/");
  if (!/^[0-9a-f]+$/i.test(token) || !relative || relative.startsWith("/") || parts.some(part => !part || part === "." || part === ".." || part.includes(":"))) {
    throw new Error("音楽stream URLの対象が不正です");
  }
  return { token, relative };
}

export function tauriMusicStreamTokenIsCurrent({ token, expectedGeneration, currentToken, currentGeneration } = {}) {
  return Boolean(String(token || ""))
    && String(currentToken || "") === String(token)
    && Number(currentGeneration) === Number(expectedGeneration);
}

/**
 * Owns Native folder-registration I/O independently from a caller's logical
 * wait. Started Tauri invokes cannot be cancelled portably, so a retired
 * operation stays in the per-root physical slot until it settles and any
 * late grant is revoked. A new caller can never join an aborted flight.
 */
export function createTauriMusicRegistrationOwner({
  registerFolder,
  revokeFolder = async () => {},
  cancelJob = null,
  getJobStatus = null,
  tokenFromResult = value => String(value || ""),
  timeoutMs = 15_000,
  now = () => globalThis.performance?.now?.() ?? Date.now(),
  setTimer = setTimeout,
  clearTimer = clearTimeout
} = {}) {
  if (typeof registerFolder !== "function") throw new TypeError("registerFolder must be a function");
  const timeout = Math.max(1, Number(timeoutMs) || 15_000);
  const joinable = new Map();
  const physical = new Map();
  let disposed = false;
  let ownerSequence = 0;

  const makeOwnerId = prefix => {
    const randomUuid = globalThis.crypto?.randomUUID;
    if (typeof randomUuid === "function") return `${prefix}-${randomUuid.call(globalThis.crypto)}`;
    ownerSequence += 1;
    return `${prefix}-${Date.now().toString(36)}-${ownerSequence.toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  };

  const ownerArgs = flight => ({
    jobId: flight.jobId,
    rootOwner: flight.rootOwner,
    flightOwner: flight.flightOwner,
    generation: Number(flight.generation) || 0
  });

  const clearPhysicalStatusTimer = flight => {
    if (flight.statusRetryTimer != null) clearTimer(flight.statusRetryTimer);
    flight.statusRetryTimer = null;
  };

  const schedulePhysicalStatusRetry = flight => {
    if (disposed || flight.physicalDrained || flight.statusRetryTimer != null) return;
    flight.statusRetryTimer = setTimer(() => {
      flight.statusRetryTimer = null;
      void readPhysicalStatus(flight);
    }, 1100);
    flight.statusRetryTimer?.unref?.();
  };

  const readPhysicalStatus = flight => {
    if (flight.statusReadPromise) return flight.statusReadPromise;
    if (typeof getJobStatus !== "function") {
      flight.nativePhysicalDrained = true;
      return Promise.resolve(true);
    }
    const request = Promise.resolve()
      .then(() => getJobStatus(ownerArgs(flight)))
      .then(status => {
        flight.nativePhysicalDrained = status?.physicalDrained === true || status?.physicalState === "DRAINED";
        flight.physicalState = flight.nativePhysicalDrained ? "drained" : String(status?.physicalState || "quarantined").toLowerCase();
        flight.quarantined = !flight.nativePhysicalDrained;
        markDrained(flight);
        if (!flight.nativePhysicalDrained) schedulePhysicalStatusRetry(flight);
        return flight.nativePhysicalDrained;
      }, error => {
        flight.statusError = error;
        flight.nativePhysicalDrained = false;
        flight.physicalState = "quarantined";
        flight.quarantined = true;
        return false;
      })
      .finally(() => {
        if (flight.statusReadPromise === request) flight.statusReadPromise = null;
        if (!flight.nativePhysicalDrained) schedulePhysicalStatusRetry(flight);
      });
    flight.statusReadPromise = request;
    return request;
  };

  const requestNativeCancel = flight => {
    if (!flight.nativeStarted || flight.nativeCancelRequested || typeof cancelJob !== "function") return Promise.resolve(false);
    flight.nativeCancelRequested = true;
    return Promise.resolve()
      .then(() => cancelJob(ownerArgs(flight)))
      .then(status => {
        flight.nativePhysicalDrained = status?.physicalDrained === true || status?.physicalState === "DRAINED";
        flight.physicalState = flight.nativePhysicalDrained ? "drained" : String(status?.physicalState || "quarantined").toLowerCase();
        flight.quarantined = !flight.nativePhysicalDrained;
        markDrained(flight);
        if (!flight.nativePhysicalDrained) schedulePhysicalStatusRetry(flight);
        return flight.nativePhysicalDrained;
      }, error => {
        flight.cancelError = error;
        flight.nativePhysicalDrained = false;
        flight.physicalState = "quarantined";
        flight.quarantined = true;
        schedulePhysicalStatusRetry(flight);
        return false;
      });
  };

  const abortError = () => createNativeMusicError("NATIVE_CANCELLED", { operation: "register" });
  const settleLogical = (flight, error = null, value = "") => {
    if (flight.logicalSettled) return false;
    flight.logicalSettled = true;
    flight.logicalOutcome = error ? error.code || "FAILED" : "REGISTERED";
    if (flight.timer != null) clearTimer(flight.timer);
    flight.timer = null;
    if (error) flight.reject(error);
    else flight.resolve(value);
    return true;
  };

  const unlink = flight => {
    if (joinable.get(flight.rootId) === flight) joinable.delete(flight.rootId);
  };

  const markDrained = flight => {
    if (!flight.nativeSettled || !flight.nativePhysicalDrained || (flight.cleanupStarted && !flight.cleanupSettled)) return false;
    clearPhysicalStatusTimer(flight);
    if (physical.get(flight.rootId) === flight) physical.delete(flight.rootId);
    if (flight.operation === "scan" && joinable.get(flight.rootId) === flight) joinable.delete(flight.rootId);
    flight.physicalDrained = true;
    flight.quarantined = false;
    flight.resolveDrain(Object.freeze({ drained: true, rootId: flight.rootId }));
    return true;
  };

  const revokeLateToken = flight => {
    if (!flight.token || flight.adopted || flight.cleanupStarted) return;
    flight.cleanupStarted = true;
    Promise.resolve()
      .then(() => revokeFolder(flight.token, { rootId: flight.rootId, reason: flight.retireReason || "unadopted-registration" }))
      .then(() => {
        flight.cleanupSettled = true;
        flight.quarantined = !flight.nativePhysicalDrained;
        markDrained(flight);
      }, error => {
        flight.cleanupError = error;
        flight.quarantined = true;
        flight.physicalState = "quarantined";
        // Keep the physical slot occupied until a later retryCleanup confirms
        // that this grant has been revoked.
      });
  };

  const retire = (flight, reason, error = abortError()) => {
    if (flight.retired) return false;
    flight.retired = true;
      flight.retireReason = String(reason || "retired");
    flight.physicalState = flight.nativeStarted && !flight.nativeSettled ? "draining" : flight.nativeSettled ? "settled" : "not-started";
    flight.quarantined = Boolean(flight.nativeStarted && !flight.nativeSettled);
    unlink(flight);
    settleLogical(flight, error);
    if (!flight.nativeStarted) {
      flight.controller.abort();
      flight.nativeSettled = true;
      flight.nativePhysicalDrained = true;
      flight.physicalState = "drained";
      markDrained(flight);
    } else {
      void requestNativeCancel(flight);
      if (flight.nativeSettled) {
      revokeLateToken(flight);
      if (!flight.cleanupStarted) markDrained(flight);
      }
    }
    return true;
  };

  const start = flight => {
    if (flight.startScheduled || flight.nativeStarted || flight.retired) return;
    flight.startScheduled = true;
    // This scheduled boundary is intentional: the first consumer installs its
    // abort listener synchronously before Native I/O can begin.
    Promise.resolve().then(() => {
      if (disposed || flight.retired || flight.controller.signal.aborted || flight.consumers === 0) {
        retire(flight, "cancelled-before-native-start", abortError());
        return;
      }
      flight.nativeStarted = true;
      flight.physicalState = "running";
      flight.timer = setTimer(() => {
        if (flight.nativeSettled || flight.retired) return;
        const error = createNativeMusicError("NATIVE_TIMED_OUT", {
          operation: flight.operation || "register",
          status: 504,
          retryAt: Number(now()) + timeout
        });
        retire(flight, "logical-deadline", error);
      }, timeout);
      flight.timer?.unref?.();
      let result;
      try { result = registerFolder(flight.path, { rootId: flight.rootId, ...ownerArgs(flight) }); }
      catch (error) { finishNative(flight, error, null); return; }
      Promise.resolve(result).then(
        value => finishNative(flight, null, value),
        error => finishNative(flight, error, null)
      );
    });
  };

  const finishNative = (flight, error, value) => {
    if (flight.nativeSettled) return;
    flight.nativeSettled = true;
    flight.value = value;
    try { flight.token = String(tokenFromResult(value) || ""); }
    catch { flight.token = ""; }
    flight.physicalState = "checking-drain";
    if (flight.timer != null) clearTimer(flight.timer);
    flight.timer = null;
    if (flight.statusRetryTimer != null) clearTimer(flight.statusRetryTimer);
    flight.statusRetryTimer = null;
    void readPhysicalStatus(flight).then(() => {
      if (error) {
        const typed = error?.code
          ? error
          : createNativeMusicError(error?.name === "TimeoutError" ? "NATIVE_TIMED_OUT" : "NATIVE_IO", { operation: flight.operation || "register", cause: error });
        if (!flight.logicalSettled) settleLogical(flight, typed);
        markDrained(flight);
        return;
      }
      if (flight.retired || flight.consumers === 0 || disposed) {
        if (flight.token && !flight.adopted) revokeLateToken(flight);
        else markDrained(flight);
        return;
      }
      if (!flight.logicalSettled) settleLogical(flight, null, value);
      if (!flight.token) markDrained(flight);
    });
  };

  const makeRejectedLease = (rootId, error) => {
    const flight = {
      rootId: String(rootId ?? ""), path: "", generation: null,
      operation: "register", jobId: "", rootOwner: "", flightOwner: "",
      promise: Promise.reject(error), consumers: 0, logicalOutcome: error.code || "FAILED",
      logicalSettled: true, nativeStarted: false, nativeSettled: true,
      physicalDrained: true, physicalState: "drained", retired: true,
      adopted: false, token: "", quarantined: false, cleanupError: null
    };
    flight.promise.catch(() => {});
    return { flight, promise: flight.promise, release() {}, adopt() {} };
  };

  function acquire(rootId, path, { signal = null, generation = null, operation = "register" } = {}) {
    const key = String(rootId ?? "");
    if (disposed || signal?.aborted) return makeRejectedLease(key, abortError());
    let flight = joinable.get(key);
    const previousRootOwner = flight?.rootOwner || null;
    if (flight && (flight.retired || (generation != null && flight.generation !== generation) || flight.path !== String(path ?? ""))) {
      retire(flight, "superseded-root-generation", abortError());
      flight = null;
    }
    const physicalFlight = physical.get(key);
    if (!flight && physicalFlight && !physicalFlight.physicalDrained) {
      const error = createNativeMusicError("NATIVE_BUSY", {
        operation: String(operation || "register"),
        status: 503,
        retryAt: Number(now()) + 1000
      });
      error.code = "NATIVE_FLIGHT_DRAINING";
      return makeRejectedLease(key, error);
    }
    if (!flight) {
      const rootOwner = previousRootOwner || makeOwnerId("root");
      let resolve;
      let reject;
      let resolveDrain;
      const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
      promise.catch(() => {});
      const drainPromise = new Promise(yes => { resolveDrain = yes; });
      flight = {
        rootId: key,
        path: String(path ?? ""),
        generation,
        operation: String(operation || "register"),
        jobId: makeOwnerId("job"),
        rootOwner,
        flightOwner: makeOwnerId("flight"),
        consumers: 0,
        adopted: false,
        retired: false,
        retireReason: null,
        logicalSettled: false,
        logicalOutcome: "PENDING",
        nativeStarted: false,
        nativeSettled: false,
        nativePhysicalDrained: false,
        nativeCancelRequested: false,
        physicalDrained: false,
        physicalState: "reserved",
        token: "",
        cleanupStarted: false,
        cleanupSettled: false,
        cleanupError: null,
        quarantined: false,
        startScheduled: false,
        controller: new AbortController(),
        timer: null,
        promise,
        drainPromise,
        resolve,
        reject,
        resolveDrain
      };
      joinable.set(key, flight);
      physical.set(key, flight);
    }
    flight.consumers += 1;
    let released = false;
    const release = () => {
      if (released) return false;
      released = true;
      signal?.removeEventListener?.("abort", onAbort);
      flight.consumers = Math.max(0, flight.consumers - 1);
      if (flight.consumers === 0 && !flight.nativeSettled && !flight.retired) {
        retire(flight, "last-consumer-cancelled", abortError());
      } else if (flight.consumers === 0 && flight.nativeSettled && !flight.adopted) {
        revokeLateToken(flight);
        if (!flight.cleanupStarted) markDrained(flight);
      }
      return true;
    };
    const onAbort = () => release();
    signal?.addEventListener?.("abort", onAbort, { once: true });
    if (signal?.aborted) release();
    else start(flight);
    return {
      flight,
      release,
      adopt(token = flight.token) {
        if (flight.retired || !token || String(token) !== flight.token) return false;
        flight.adopted = true;
        markDrained(flight);
        return true;
      },
      promise: signal ? awaitWithAbort(() => flight.promise, signal, null, abortError) : flight.promise
    };
  }

  function retireRoot(rootId, reason = "root-invalidated") {
    const key = String(rootId ?? "");
    const flight = joinable.get(key) || physical.get(key);
    if (!flight) return Promise.resolve(Object.freeze({ drained: true, rootId: key }));
    retire(flight, reason, abortError());
    return flight.drainPromise;
  }

  function retryCleanup(rootId) {
    const flight = physical.get(String(rootId ?? ""));
    if (!flight?.quarantined) return Promise.resolve(false);
    if (flight.token && flight.cleanupStarted && !flight.cleanupSettled) {
      flight.cleanupStarted = false;
      flight.cleanupSettled = false;
      flight.cleanupError = null;
      revokeLateToken(flight);
      return flight.drainPromise.then(() => true);
    }
    return readPhysicalStatus(flight);
  }

  function snapshot(rootId = null) {
    const values = rootId == null ? [...physical.values()] : [physical.get(String(rootId ?? ""))].filter(Boolean);
    return Object.freeze(values.map(flight => Object.freeze({
      rootId: flight.rootId,
      generation: flight.generation,
      jobId: flight.jobId,
      rootOwner: flight.rootOwner,
      flightOwner: flight.flightOwner,
      logicalOutcome: flight.logicalOutcome,
      logicalSettled: flight.logicalSettled,
      nativeStarted: flight.nativeStarted,
      nativeSettled: flight.nativeSettled,
      physicalDrained: flight.physicalDrained,
      physicalState: flight.physicalState,
      consumers: flight.consumers,
      adopted: flight.adopted,
      quarantined: flight.quarantined,
      cleanupFailed: Boolean(flight.cleanupError)
    })));
  }

  function dispose() {
    disposed = true;
    for (const flight of physical.values()) clearPhysicalStatusTimer(flight);
    for (const flight of [...joinable.values()]) retire(flight, "owner-disposed", abortError());
    for (const flight of [...physical.values()]) retire(flight, "owner-disposed", abortError());
    return Promise.all([...physical.values()].map(flight => flight.drainPromise));
  }

  return Object.freeze({ acquire, retireRoot, retryCleanup, snapshot, dispose });
}

/** Bind a Native music source lease to its registration and track-scoped Range source. */
export function createTauriMusicSourceOpenOwner({
  rootId,
  registrationGeneration,
  streamToken,
  trackId,
  relativePath,
  transport = "native-stream",
  isCurrent = null
} = {}) {
  if (!rootId || !streamToken || !trackId || !relativePath) return null;
  const generation = Number(registrationGeneration);
  if (!Number.isSafeInteger(generation) || generation < 0) return null;
  return Object.freeze({
    rootId: String(rootId),
    registrationGeneration: generation,
    streamToken: String(streamToken),
    trackId: String(trackId),
    relativePath: String(relativePath),
    transport: String(transport || "native-stream"),
    isCurrent: typeof isCurrent === "function" ? isCurrent : null
  });
}

export function tauriMusicStreamUrl(streamToken, relativePath, scope = globalThis, streamOrigin = null) {
  const { token, relative } = validateStreamTarget(streamToken, relativePath);
  const origin = String(streamOrigin || scope?.__YU_MUSIC_STREAM_ORIGIN__ || "").replace(/\/+$/, "");
  const originMatch = origin.match(/^http:\/\/127\.0\.0\.1:([1-9]\d{0,4})$/);
  if (!originMatch || Number(originMatch[1]) > 65535) {
    throw new Error("音楽loopback stream serverを利用できません");
  }
  return `${origin}/track/${token}/${encodeUtf8Base64Url(relative, scope)}`;
}

export function tauriLegacyMusicStreamUrl(streamToken, relativePath, scope = globalThis) {
  const { token, relative } = validateStreamTarget(streamToken, relativePath);
  const origin = isTauriWindowsEnvironment(scope) ? "http://yu-music.localhost" : "yu-music://localhost";
  return `${origin}/track/${token}/${encodeUtf8Base64Url(relative, scope)}`;
}

export function tauriConvertFileSrc(path, scope = globalThis) {
  const convertFileSrc = getTauriGlobal(scope)?.core?.convertFileSrc;
  if (typeof convertFileSrc !== "function") {
    throw new Error(t("music.folder.url-conversion-unavailable"));
  }
  const url = convertFileSrc(String(path || ""));
  if (!url) throw new Error(t("music.folder.url-conversion-failed"));
  return url;
}

export function tauriPathBasename(path) {
  const parts = String(path || "").replaceAll("\\", "/").split("/").filter(Boolean);
  return parts.at(-1) || t("music.folder.unnamed");
}

export async function readTauriAudioEntries(
  rootPath,
  { readDir = getTauriGlobal()?.fs?.readDir, extensions = SUPPORTED_AUDIO_EXTENSIONS } = {}
) {
  if (typeof readDir !== "function") {
    throw new Error(t("music.folder.filesystem-unavailable"));
  }
  const entries = [];
  const errors = [];
  const supported = new Set(extensions.map(extension => String(extension).toLowerCase()));

  async function walk(directory, prefix = "") {
    let items;
    try {
      items = await readDir(directory);
    } catch (error) {
      errors.push({
        path: String(directory),
        relativePath: prefix || t("music.folder.selected"),
        message: String(error?.message || error || t("music.folder.read-failed"))
      });
      return;
    }
    for (const item of Array.isArray(items) ? items : []) {
      const name = String(item?.name || "");
      if (!name) continue;
      const relativePath = prefix ? `${prefix}/${name}` : name;
      const absolutePath = item?.path || nativeJoin(directory, name);
      if (item?.isDirectory) {
        await walk(absolutePath, relativePath);
        continue;
      }
      if (item?.isFile === false) continue;
      const extension = name.split(".").pop()?.toLowerCase() || "";
      if (!supported.has(extension)) continue;
      const rawSize = item?.size;
      const size = rawSize == null ? null : Number(rawSize);
      const rawLastModified = item?.lastModified;
      const lastModified = rawLastModified == null ? null : Number(rawLastModified);
      entries.push({
        name,
        relativePath,
        absolutePath: String(absolutePath),
        size: Number.isSafeInteger(size) && size >= 0 ? size : null,
        lastModified: Number.isSafeInteger(lastModified) && lastModified >= 0 ? lastModified : null,
        sourceKind: "native-file"
      });
    }
  }

  await walk(String(rootPath || ""));
  return { entries, errors };
}
