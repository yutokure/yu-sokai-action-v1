// v1.1.0 DSR — external review #2 P2-04: lightweight contracts for the
// old-Service-Worker -> new-Runtime update path that the existing suites do not
// pin directly.
//
// Existing coverage (reused, not duplicated here):
//   - runtime generation metadata / provenance: tests/runtime-distribution-audit.test.mjs
//   - bundled index update and catalog integrity: tests/mme-bundled-distribution.test.mjs,
//     tests/mme-bundled-runtime-integrity.test.mjs
//   - save preservation: tests/v11-save-compatibility.test.mjs,
//     tests/v11-real-catalog-save-migration.test.mjs
//   - manual MOD + enabled/disabled preservation: tests/bundled-mods-migration-r-c.test.mjs,
//     tests/mod3-checkpoint-management.test.mjs
//
// This file pins the remaining critical contracts:
//   1. the update guard blocks runtime operation while a newer generation is
//      waiting/active, never reload-loops one tab, and only auto-reloads a page
//      already controlled by a different generation;
//   2. the update path preserves user data: the guard and the worker touch only
//      asset caches / a reload latch (no IndexedDB or localStorage mutation);
//   3. the worker activates by deleting only old runtime/asset cache keys and
//      keeps runtime metadata / distribution transport network-only;
//   4. the generated worker is bound to the current sealed runtime generation.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRuntimeUpdateGuard } from "../src/runtime-update-guard.js";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");
const SW_TEMPLATE = await readFile(path.join(ROOT, "sw.template.js"), "utf8");
const SW = await readFile(path.join(ROOT, "sw.js"), "utf8");
const GUARD_SOURCE = await readFile(path.join(ROOT, "src", "runtime-update-guard.js"), "utf8");
const RELEASE = JSON.parse(await readFile(path.join(ROOT, "runtime-release.json"), "utf8"));

const BUILD = "a".repeat(64);
const OTHER = "b".repeat(64);

class FakeMessageChannel {
  constructor() {
    this.port1 = { onmessage: null, close() {}, start() {} };
    this.port2 = {
      close() {},
      postMessage: data => queueMicrotask(() => this.port1.onmessage?.({ data }))
    };
  }
}

function fakeWorker(buildId) {
  return {
    buildId,
    addEventListener() {},
    postMessage(message, ports) {
      if (message?.type === "GET_RUNTIME_BUILD_ID") {
        queueMicrotask(() => ports?.[0]?.postMessage({ type: "RUNTIME_BUILD_ID", buildId }));
      }
    }
  };
}

function fakeElement() {
  return { hidden: false, textContent: "", addEventListener() {}, removeEventListener() {} };
}

function harness({ controllerBuildId = null, waitingBuildId = null } = {}) {
  const elements = {
    "runtime-update-notice": fakeElement(),
    "runtime-update-message": fakeElement(),
    "runtime-update-reload": fakeElement()
  };
  const storage = new Map();
  const handlers = new Map();
  const container = {
    controller: controllerBuildId == null ? null : fakeWorker(controllerBuildId),
    register: async () => registration,
    addEventListener: (type, handler) => handlers.set(type, handler),
    removeEventListener: type => handlers.delete(type)
  };
  const registration = {
    waiting: waitingBuildId == null ? null : fakeWorker(waitingBuildId),
    installing: null,
    addEventListener: () => {},
    update: async () => {}
  };
  const location = { reloads: 0, reload() { this.reloads += 1; } };
  return {
    container, registration, elements, storage, handlers, location,
    document: { getElementById: id => elements[id] ?? null },
    sessionStorage: {
      getItem: key => (storage.has(key) ? storage.get(key) : null),
      setItem: (key, value) => storage.set(key, String(value))
    }
  };
}

function createGuard(harnessState, overrides = {}) {
  return createRuntimeUpdateGuard({
    runtimeBuildId: BUILD,
    serviceWorkerContainer: harnessState.container,
    document: harnessState.document,
    location: harnessState.location,
    sessionStorage: harnessState.sessionStorage,
    MessageChannelClass: FakeMessageChannel,
    queryTimeoutMs: 100,
    ...overrides
  });
}

test("P2-04 a matching controller allows runtime operation", async () => {
  const state = harness({ controllerBuildId: BUILD });
  const guard = createGuard(state);
  try {
    await guard.start();
    assert.equal(guard.allowRuntimeOperation(), true);
    assert.equal(guard.isPending(), false);
    assert.equal(state.location.reloads, 0);
  } finally {
    guard.destroy();
  }
});

test("P2-04 an activated mismatch blocks operations and reloads a different-generation tab once", async () => {
  const state = harness({ controllerBuildId: OTHER });
  const guard = createGuard(state);
  try {
    await guard.start();
    assert.equal(guard.isActivatedMismatch(), true);
    assert.equal(guard.allowRuntimeOperation(), false);
    assert.equal(guard.shouldAutomaticallyReload(), true);
    assert.equal(guard.reload({ automatic: true }), true);
    assert.equal(state.location.reloads, 1);
    // A reload loop is refused in the same page even before sessionStorage is read.
    assert.equal(guard.reload({ automatic: true }), false);
    assert.equal(state.location.reloads, 1);
    // The only persisted update state is the reload-attempt latch; no user data
    // store is written by the update path.
    assert.deepEqual([...state.storage.keys()], [
      `yu-sokai-action-runtime-reload:${BUILD}:${OTHER}`
    ]);
  } finally {
    guard.destroy();
  }
});

test("P2-04 a waiting newer generation is not activated by reloading one tab", async () => {
  const state = harness({ controllerBuildId: BUILD, waitingBuildId: OTHER });
  const guard = createGuard(state);
  try {
    await guard.start();
    assert.equal(guard.isWaiting(), true);
    assert.equal(guard.allowRuntimeOperation(), false);
    assert.equal(guard.shouldAutomaticallyReload(), false);
    assert.equal(guard.reload({ automatic: true }), false);
    assert.equal(state.location.reloads, 0);
  } finally {
    guard.destroy();
  }
});

test("P2-04 a controllerchange to the new generation clears the blocked state", async () => {
  const state = harness({ controllerBuildId: OTHER });
  const guard = createGuard(state);
  try {
    await guard.start();
    assert.equal(guard.allowRuntimeOperation(), false);
    state.container.controller = fakeWorker(BUILD);
    state.handlers.get("controllerchange")?.();
    await new Promise(resolve => setTimeout(resolve, 20));
    assert.equal(guard.isPending(), false);
    assert.equal(guard.allowRuntimeOperation(), true);
  } finally {
    guard.destroy();
  }
});

test("P2-04 the update path preserves saves, manual MODs and enabled state", () => {
  // The worker owns asset caches only; it never opens IndexedDB, localStorage
  // or the save/mod stores, so an asset-generation switch cannot erase them.
  assert.doesNotMatch(SW_TEMPLATE, /indexedDB|localStorage|sessionStorage/u);
  assert.doesNotMatch(GUARD_SOURCE, /indexedDB|localStorage/u);
  // The guard's only persisted value is the per-generation reload latch.
  assert.match(GUARD_SOURCE, /RELOAD_ATTEMPT_PREFIX/u);
  assert.doesNotMatch(GUARD_SOURCE, /\.clear\(\)/u);
  // The worker keeps runtime metadata and the authenticated distribution
  // transport network-only, so a stale generation cannot answer them.
  assert.match(SW_TEMPLATE, /cache: "no-store"/u);
  assert.match(SW_TEMPLATE, /runtime metadata request failed|__runtime/u);
  assert.match(SW_TEMPLATE, /__distribution/u);
});

test("P2-04 the worker deletes only old runtime asset caches on activation", () => {
  // Cache version is derived from the runtime build id: old generations and
  // the legacy v1 caches are the only keys the activation may discard.
  assert.match(SW_TEMPLATE, /const CACHE_VERSION = `yu-sokai-action-runtime-\$\{RUNTIME_BUILD_ID\}`/u);
  assert.match(SW_TEMPLATE, /key !== CACHE_VERSION[\s\S]*startsWith\("yu-sokai-action-runtime-"\)[\s\S]*\/\^yu-sokai-action-v\\d\+-\//u);
  // A failed install discards only its own partial cache, never the active one.
  assert.match(SW_TEMPLATE, /await caches\.delete\(CACHE_VERSION\)/u);
  assert.match(SW_TEMPLATE, /worker and all caches it owns remain untouched/u);
});

test("P2-04 the generated worker is bound to the current sealed runtime generation", () => {
  assert.ok(SW.includes(`"${RELEASE.buildId}"`), "sw.js must carry the sealed build id");
  // Every app-shell hash in sw.js must be the runtime-release hash of the same
  // generation, so an old worker cannot serve a new file (or vice versa).
  const releaseHashes = new Map(Object.entries(RELEASE.files));
  const generated = [...SW.matchAll(/"path": "\.\/([^"]+)",\s*\n\s*"sha256": "([a-f0-9]{64})"/gu)];
  assert.ok(generated.length > 0, "sw.js RUNTIME_FILES entries are missing");
  for (const [, relative, hash] of generated) {
    const expected = releaseHashes.get(relative);
    if (!expected) continue; // generated directory files are validated by the release tool
    assert.equal(hash, expected, "stale sw.js hash for " + relative);
  }
  // The bundled bootstrap catalog is part of the sealed hash set as well.
  assert.ok(RELEASE.files["assets/bundled-mods-index.json"], "bundled index hash missing from runtime release");
});
