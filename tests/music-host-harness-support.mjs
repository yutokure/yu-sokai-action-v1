/**
 * Deterministic host-test inputs shared by Node scenarios.
 *
 * This module deliberately does not import production code. The host adapter
 * scenarios inject these ports into the production adapter under test.
 */

export class FakeMonotonicClock {
  #time = 0;
  #nextTimerId = 1;
  #timers = new Map();

  now = () => this.#time;

  setTimeout = (callback, delayMs = 0) => {
    if (typeof callback !== "function") throw new TypeError("timer callback must be a function");
    if (!Number.isFinite(delayMs)) throw new TypeError("timer delay must be finite");
    const id = this.#nextTimerId++;
    this.#timers.set(id, {
      id,
      dueAt: this.#time + Math.max(0, delayMs),
      callback,
    });
    return id;
  };

  clearTimeout = id => {
    this.#timers.delete(id);
  };

  get pendingTimerCount() {
    return this.#timers.size;
  }

  timerPort() {
    return Object.freeze({
      now: this.now,
      setTimeout: this.setTimeout,
      clearTimeout: this.clearTimeout,
    });
  }

  async advanceBy(deltaMs) {
    if (!Number.isFinite(deltaMs) || deltaMs < 0) {
      throw new RangeError("clock advance must be a finite, non-negative number");
    }

    const target = this.#time + deltaMs;
    let callbacksRun = 0;
    while (true) {
      const next = [...this.#timers.values()]
        .filter(timer => timer.dueAt <= target)
        .sort((left, right) => left.dueAt - right.dueAt || left.id - right.id)[0];
      if (!next) break;
      if (++callbacksRun > 10000) throw new Error("fake clock callback limit exceeded");

      this.#time = next.dueAt;
      this.#timers.delete(next.id);
      const callbackResult = next.callback();
      if (callbackResult && typeof callbackResult.then === "function") {
        // Match setTimeout: do not block clock advancement on an async handler.
        callbackResult.catch(error => {
          queueMicrotask(() => {
            throw error;
          });
        });
      }
      await Promise.resolve();
      await Promise.resolve();
    }

    this.#time = target;
    await Promise.resolve();
    await Promise.resolve();
  }
}

export class DeferredGenerationDriver {
  #clock;
  #record;
  #nextRequestId = 1;
  #requests = new Map();

  constructor({ clock, record = () => {} } = {}) {
    if (!clock || typeof clock.now !== "function") {
      throw new TypeError("generation driver requires an injected clock");
    }
    this.#clock = clock;
    this.#record = record;
  }

  begin(details = {}) {
    const requestId = this.#nextRequestId++;
    let settle;
    const promise = new Promise(resolve => {
      settle = resolve;
    });
    const request = {
      requestId,
      details: { ...details },
      state: "PENDING",
      startedAt: this.#clock.now(),
      settledAt: null,
      result: null,
    };
    this.#requests.set(requestId, { request, settle });
    this.#record("requested", { requestId, ...details });
    return Object.freeze({ requestId, promise });
  }

  commit(requestId, value = null) {
    return this.#settle(requestId, "COMMITTED", { value });
  }

  abort(requestId, reason = "aborted") {
    return this.#settle(requestId, "ABORTED", { reason });
  }

  getRequest(requestId) {
    const entry = this.#requests.get(requestId);
    return entry ? Object.freeze({ ...entry.request, details: { ...entry.request.details } }) : null;
  }

  #settle(requestId, state, details) {
    const entry = this.#requests.get(requestId);
    if (!entry || entry.request.state !== "PENDING") return false;

    const result = Object.freeze({ requestId, status: state, ...details });
    entry.request.state = state;
    entry.request.settledAt = this.#clock.now();
    entry.request.result = result;
    this.#record(state.toLowerCase(), { requestId, ...details });
    entry.settle(result);
    return true;
  }
}

export function createMusicHostHarness({ runtime = null, createAdapter = null } = {}) {
  const clock = new FakeMonotonicClock();
  const observations = {
    backend: [],
    bgm: [],
    generation: [],
    order: [],
  };

  const record = (channel, event, details = {}) => {
    const observation = Object.freeze({
      channel,
      event,
      at: clock.now(),
      details: { ...details },
    });
    observations[channel].push(observation);
    observations.order.push(observation);
    return observation;
  };

  const generation = new DeferredGenerationDriver({
    clock,
    record: (event, details) => record("generation", event, details),
  });
  const ports = Object.freeze({
    runtime,
    clock: clock.timerPort(),
    generation,
    observeBackend: (event, details) => record("backend", event, details),
    observeBgm: (event, details) => record("bgm", event, details),
  });
  const adapter = typeof createAdapter === "function" ? createAdapter(ports) : null;

  return Object.freeze({
    adapter,
    clock,
    generation,
    observations,
    ports,
  });
}
