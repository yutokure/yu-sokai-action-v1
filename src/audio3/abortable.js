function defaultAbortError() {
  const error = new Error("Operation aborted");
  error.name = "AbortError";
  return error;
}

function makeAbortError(factory) {
  try {
    const error = factory?.();
    if (error) return error;
  } catch {
    // An abort factory is diagnostic only; cancellation must still settle.
  }
  return defaultAbortError();
}

/**
 * Bind a caller's abort signal to a resource lease before the next async
 * boundary. This is intentionally synchronous: a scheduled owner task must
 * observe the lease as released before it can start work.
 */
export function bindAbortToRelease(signal, release) {
  let released = false;
  const releaseOnce = () => {
    if (released) return;
    released = true;
    signal?.removeEventListener?.("abort", releaseOnce);
    release?.();
  };
  if (signal?.addEventListener) {
    signal.addEventListener("abort", releaseOnce, { once: true });
    if (signal.aborted) releaseOnce();
  }
  return releaseOnce;
}

/**
 * Run one operation behind a start boundary owned by `signal`.
 *
 * The task is not scheduled until after the initial signal check and is
 * checked again immediately before invocation. Once invoked, the task owns
 * cancellation through the signal it receives. A late value is handed to
 * `onLate` so a caller can release any resource that was created before the
 * cancellation became visible.
 */
export function awaitWithAbort(task, signal = null, onLate = null, abortError = defaultAbortError, onUnderlyingSettled = null) {
  if (typeof task !== "function") return Promise.reject(new TypeError("abortable task must be a function"));
  if (!signal) return Promise.resolve().then(() => task(undefined));
  if (signal.aborted) return Promise.reject(makeAbortError(abortError));

  let settled = false;
  const operation = new Promise((resolve, reject) => {
    const reportUnderlyingSettled = () => {
      try { onUnderlyingSettled?.(); } catch {}
    };
    const reportLate = value => {
      let cleanup;
      try { cleanup = onLate?.(value); } catch {}
      Promise.resolve(cleanup)
        .catch(() => {})
        .then(reportUnderlyingSettled, reportUnderlyingSettled);
    };
    const cleanup = () => signal.removeEventListener("abort", abort);
    const finish = (callback, value) => {
      if (settled) return;
      settled = true;
      cleanup();
      callback(value);
    };
    const abort = () => finish(reject, makeAbortError(abortError));

    signal.addEventListener("abort", abort, { once: true });
    Promise.resolve().then(() => {
      // The abort event may have arrived after the initial check but before
      // this microtask. No task callback or underlying I/O may begin then.
      if (settled || signal.aborted) {
        if (!settled) abort();
        return;
      }
      let taskResult;
      try { taskResult = task(signal); }
      catch (error) {
        finish(reject, error);
        reportUnderlyingSettled();
        return;
      }
      Promise.resolve(taskResult).then(
        value => {
          if (settled) {
            reportLate(value);
            return;
          }
          finish(resolve, value);
          reportUnderlyingSettled();
        },
        error => {
          if (!settled) finish(reject, error);
          reportUnderlyingSettled();
        }
      );
    });
  });
  return operation;
}
