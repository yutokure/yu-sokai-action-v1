const PRIORITY_VALUES = Object.freeze({
  duration: 10,
  automatic: 20,
  manual: 30,
  playback: 40
});

function priorityValue(priority) {
  if (typeof priority === "number" && Number.isFinite(priority)) return priority;
  return PRIORITY_VALUES[String(priority || "duration")] ?? PRIORITY_VALUES.duration;
}

function abortError() {
  const error = new Error("音楽I/Oが中止されました");
  error.name = "AbortError";
  error.code = "music-aborted";
  return error;
}

/**
 * Shared admission for music background work.
 *
 * A lease owns the operation until its task settles. Aborting the lease only
 * requests cancellation from the task; the arbiter does not race the task's
 * promise and therefore never turns a live reader/decoder into ownerless I/O.
 */
export class MusicIoArbiter {
  constructor() {
    this.foreground = false;
    this.active = new Set();
    this.waiters = new Set();
    this.sequence = 0;
    this.timedOutCleanup = null;
  }

  setForeground(active) {
    this.foreground = Boolean(active);
    if (this.foreground) {
      for (const lease of this.active) {
        if (lease.priority < PRIORITY_VALUES.playback) lease.controller.abort();
      }
    }
    this.notify();
  }

  notify() {
    const candidates = [...this.waiters]
      .filter(waiter => !waiter.lease.controller.signal.aborted && this.canAcquire(waiter.lease));
    if (!candidates.length) return;
    const highestPriority = Math.max(...candidates.map(waiter => waiter.lease.priority));
    const waiter = candidates
      .filter(candidate => candidate.lease.priority === highestPriority)
      .sort((left, right) => left.lease.id - right.lease.id)[0];
    this.waiters.delete(waiter);
    waiter.resolve();
  }

  wait(lease) {
    const signal = lease.controller.signal;
    if (signal?.aborted) return Promise.reject(abortError());
    return new Promise((resolve, reject) => {
      let settled = false;
      const waiter = {
        lease,
        resolve: () => finish(),
        reject: error => fail(error)
      };
      const finish = () => {
        if (settled) return;
        settled = true;
        this.waiters.delete(waiter);
        signal?.removeEventListener?.("abort", onAbort);
        resolve();
      };
      const fail = error => {
        if (settled) return;
        settled = true;
        this.waiters.delete(waiter);
        signal?.removeEventListener?.("abort", onAbort);
        reject(error);
        this.notify();
      };
      const onAbort = () => {
        fail(abortError());
      };
      this.waiters.add(waiter);
      signal?.addEventListener?.("abort", onAbort, { once: true });
      if (signal?.aborted) onAbort();
    });
  }

  quarantineTimedOutIo(cleanup) {
    // An admission deadline cannot stop a file handle, decoder or native read.
    // Keep the physical owner until its promise (including late cleanup) settles.
    for (const lease of this.active) {
      if (lease.controller.signal.aborted) lease.timedOut = true;
    }
    if (cleanup) {
      this.timedOutCleanup = cleanup;
      const release = () => {
        if (this.timedOutCleanup === cleanup) this.timedOutCleanup = null;
        this.notify();
      };
      cleanup.then(release, release);
    }
  }

  get hasTimedOutIo() {
    return Boolean(this.timedOutCleanup) || [...this.active].some(lease => lease.timedOut);
  }

  canAcquire(lease) {
    if (this.hasTimedOutIo) return false;
    if (this.foreground && lease.priority < PRIORITY_VALUES.playback) return false;
    // Foreground playback is a single highest-priority ownership boundary.
    // A second playback lease must wait for the first resolver/backend task
    // (including its cancellation cleanup) instead of overlapping it.
    if (lease.priority === PRIORITY_VALUES.playback && this.active.size) return false;
    return ![...this.active].some(active => active.trackId === lease.trackId || active.priority !== lease.priority);
  }

  preemptLowerPriority(lease) {
    for (const active of this.active) {
      if (active.priority < lease.priority) active.controller.abort();
    }
  }

  async withLease(priority, trackId, task, signal = null) {
    if (typeof task !== "function") throw new TypeError("music I/O lease task must be a function");
    if (signal?.aborted) throw abortError();
    const lease = {
      id: ++this.sequence,
      priority: priorityValue(priority),
      trackId: String(trackId ?? ""),
      controller: new AbortController()
    };
    const onAbort = () => {
      lease.controller.abort();
      this.notify();
    };
    signal?.addEventListener?.("abort", onAbort, { once: true });
    try {
      while (!this.canAcquire(lease)) {
        if (signal?.aborted || lease.controller.signal.aborted) throw abortError();
        this.preemptLowerPriority(lease);
        await this.wait(lease);
      }
      if (signal?.aborted || lease.controller.signal.aborted) throw abortError();
      this.active.add(lease);
      try {
        // The foreground flag can change synchronously after the admission
        // check. Re-check immediately before invoking the I/O task.
        if (this.foreground && lease.priority < PRIORITY_VALUES.playback) throw abortError();
        return await task(lease.controller.signal);
      } finally {
        this.active.delete(lease);
        this.notify();
      }
    } finally {
      signal?.removeEventListener?.("abort", onAbort);
    }
  }

  snapshot() {
    return {
      foreground: this.foreground,
      active: [...this.active].map(lease => ({
        id: lease.id,
        priority: lease.priority,
        trackId: lease.trackId,
        aborted: lease.controller.signal.aborted
      }))
    };
  }
}

export const MUSIC_IO_PRIORITIES = PRIORITY_VALUES;
