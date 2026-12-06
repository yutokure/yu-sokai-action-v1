/**
 * Permanent developer-console contract (release build).
 *
 * The native side cannot be exercised without a GUI, so these tests pin the
 * two halves that can be verified deterministically: the exact user gesture
 * and platform gating, and the build/config wiring that makes the inspector
 * available in the official release. They also keep the "never automatic"
 * and "no broad permission change" requirements reviewable.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  DEVELOPER_CONSOLE_COMMAND,
  installDeveloperConsoleShortcut,
  isDeveloperConsoleShortcut
} from "../src/developer-console.js";
import { isTauriDesktopEnvironment } from "../src/audio3/tauri-music.js";

function fakeScope() {
  const listeners = new Map();
  const calls = [];
  const scope = {
    __TAURI__: { core: { invoke: (...args) => { calls.push(args); return Promise.resolve(true); } } },
    addEventListener(type, handler, options) {
      listeners.set(`${type}:${options === true || options?.capture === true}`, handler);
    },
    removeEventListener(type, handler, options) {
      const key = `${type}:${options === true || options?.capture === true}`;
      if (listeners.get(key) === handler) listeners.delete(key);
    }
  };
  return {
    scope,
    calls,
    get capture() { return listeners.get("keydown:true") || null; },
    get bubble() { return listeners.get("keydown:false") || null; }
  };
}

function keyEvent(overrides = {}) {
  const event = {
    code: "KeyI",
    key: "I",
    ctrlKey: true,
    shiftKey: true,
    altKey: false,
    metaKey: false,
    repeat: false,
    isComposing: false,
    defaultPrevented: false,
    prevented: 0,
    stopped: 0,
    preventDefault() { this.prevented += 1; },
    stopPropagation() { this.stopped += 1; },
    ...overrides
  };
  return event;
}

test("the documented gesture is exactly Shift+Ctrl+I", () => {
  assert.equal(isDeveloperConsoleShortcut(keyEvent()), true);
  assert.equal(isDeveloperConsoleShortcut(keyEvent({ code: "KeyJ", key: "J" })), false);
  assert.equal(isDeveloperConsoleShortcut(keyEvent({ ctrlKey: false })), false);
  assert.equal(isDeveloperConsoleShortcut(keyEvent({ shiftKey: false })), false);
  assert.equal(isDeveloperConsoleShortcut(keyEvent({ altKey: true })), false);
  assert.equal(isDeveloperConsoleShortcut(keyEvent({ metaKey: true })), false);
  assert.equal(isDeveloperConsoleShortcut(keyEvent({ repeat: true })), false);
  assert.equal(isDeveloperConsoleShortcut(keyEvent({ isComposing: true })), false);
  assert.equal(isDeveloperConsoleShortcut(keyEvent({ defaultPrevented: true })), false);
});

test("Ctrl+Shift+I consumes the gesture and invokes only the no-argument command", async () => {
  const fake = fakeScope();
  const dispose = installDeveloperConsoleShortcut({
    scope: fake.scope,
    isDesktop: () => true
  });
  assert.equal(typeof dispose, "function");
  assert.ok(fake.capture, "the shortcut must be a capture-phase window listener");
  assert.equal(fake.bubble, null, "no bubble-phase duplicate is installed");

  const event = keyEvent();
  fake.capture(event);
  await Promise.resolve();
  assert.equal(event.prevented, 1, "the game's own KeyI action must not run");
  assert.equal(event.stopped, 1, "the event never reaches the gameplay handler");
  assert.deepEqual(fake.calls, [[DEVELOPER_CONSOLE_COMMAND, {}]],
    "the native command receives no arguments");

  const other = keyEvent({ code: "KeyJ", key: "J" });
  fake.capture(other);
  assert.equal(other.prevented, 0, "unrelated keys are untouched");
  assert.equal(fake.calls.length, 1);

  assert.equal(dispose(), undefined);
  assert.equal(fake.capture, null, "disposal removes the listener");
});

test("browser and Android scopes install no listener and make no IPC call", () => {
  const fake = fakeScope();
  const dispose = installDeveloperConsoleShortcut({ scope: fake.scope, isDesktop: () => false });
  assert.equal(dispose, null);
  assert.equal(fake.capture, null);
  assert.equal(fake.bubble, null);
  assert.equal(fake.calls.length, 0);
  // A desktop-shaped scope without the IPC bridge is also inert.
  const noBridge = fakeScope();
  noBridge.scope.__TAURI__ = {};
  assert.equal(installDeveloperConsoleShortcut({ scope: noBridge.scope, isDesktop: () => true }), null);
  assert.equal(noBridge.calls.length, 0);
});

test("the real desktop predicate rejects an Android Tauri scope", () => {
  const fake = fakeScope();
  fake.scope.__TAURI__ = {
    os: { platform: "android" },
    core: { invoke: () => Promise.resolve(true) }
  };
  fake.scope.navigator = { userAgent: "Mozilla/5.0 (Linux; Android 14) Mobile" };
  assert.equal(isTauriDesktopEnvironment(fake.scope), false);
  assert.equal(installDeveloperConsoleShortcut({
    scope: fake.scope,
    isDesktop: isTauriDesktopEnvironment
  }), null);
  assert.equal(fake.capture, null);
  assert.equal(fake.calls.length, 0);
  // A Windows-shaped scope passes the same predicate.
  const windows = fakeScope();
  windows.scope.__TAURI__ = {
    os: { platform: "windows" },
    core: { invoke: (...args) => { windows.calls.push(args); return Promise.resolve(true); } }
  };
  windows.scope.navigator = { userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" };
  assert.equal(isTauriDesktopEnvironment(windows.scope), true);
  assert.equal(typeof installDeveloperConsoleShortcut({
    scope: windows.scope,
    isDesktop: isTauriDesktopEnvironment
  }), "function");
});

test("the shortcut is consumed even when a text input or dialog owns focus", async () => {
  const fake = fakeScope();
  installDeveloperConsoleShortcut({ scope: fake.scope, isDesktop: () => true });
  for (const target of [
    { tagName: "INPUT", closest: () => null },
    { tagName: "TEXTAREA", closest: () => null },
    { tagName: "DIV", closest: () => ({ tagName: "DIALOG" }) }
  ]) {
    const event = keyEvent({ target });
    fake.capture(event);
    await Promise.resolve();
    assert.equal(event.prevented, 1, `${target.tagName}: the browser shortcut wins over the control`);
    assert.equal(event.stopped, 1);
  }
  assert.equal(fake.calls.length, 3);
});

test("the __TAURI_INTERNALS__ fallback, key-only matcher and error handler work", async () => {
  const calls = [];
  const scope = {
    __TAURI_INTERNALS__: { invoke: (...args) => { calls.push(args); return Promise.resolve(true); } },
    addEventListener() {},
    removeEventListener() {}
  };
  const errors = [];
  installDeveloperConsoleShortcut({
    scope,
    isDesktop: () => true,
    onError: error => errors.push(String(error?.message || error))
  });
  // The fake addEventListener ignores registration; exercise the matcher only.
  assert.equal(isDeveloperConsoleShortcut({ key: "i", ctrlKey: true, shiftKey: true }), true);
  assert.equal(isDeveloperConsoleShortcut({ key: "i", ctrlKey: true }), false);
  const failing = {
    __TAURI_INTERNALS__: { invoke: () => Promise.reject(new Error("no inspector")) },
    listeners: [],
    addEventListener(type, handler) { this.listeners.push(handler); },
    removeEventListener() {}
  };
  installDeveloperConsoleShortcut({ scope: failing, isDesktop: () => true, onError: error => errors.push(error.message) });
  const event = keyEvent({ code: "", key: "i" });
  failing.listeners[0](event);
  await Promise.resolve();
  await Promise.resolve();
  assert.deepEqual(errors, ["no inspector"]);
});

test("the release build enables devtools and registers the native command", () => {
  const cargo = readFileSync(new URL("../src-tauri/Cargo.toml", import.meta.url), "utf8");
  assert.match(cargo, /tauri\s*=\s*\{[^}]*features\s*=\s*\[[^\]]*"protocol-asset"[^\]]*"devtools"/,
    "devtools must be in the same release feature list as protocol-asset");
  const lib = readFileSync(new URL("../src-tauri/src/lib.rs", import.meta.url), "utf8");
  assert.match(lib, /mod developer_console;/);
  assert.match(lib, /developer_console::open_developer_console/);
  const command = readFileSync(new URL("../src-tauri/src/developer_console.rs", import.meta.url), "utf8");
  assert.match(command, /pub fn open_developer_console/);
  assert.match(command, /window\.open_devtools\(\)/);
  assert.match(command, /#\[cfg\(desktop\)\]/);
  assert.doesNotMatch(command, /std::process::exit|remove_file|read_to_string|fs::/,
    "the console command must not gain file/process capabilities");
  const main = readFileSync(new URL("../src/main.js", import.meta.url), "utf8");
  assert.match(main, /installDeveloperConsoleShortcut\(\{/);
  assert.match(main, /isDesktop: isTauriDesktopEnvironment/);
  assert.doesNotMatch(main, /open_developer_console\(/,
    "the native console command is invoked only by the keyboard handler module, never from game code");
  const config = readFileSync(new URL("../src-tauri/tauri.conf.json", import.meta.url), "utf8");
  assert.doesNotMatch(config, /devtools/i,
    "no CSP/asset window setting is relaxed for the console");
});
