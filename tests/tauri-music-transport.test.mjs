import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

async function readTauriConfig(name) {
  return JSON.parse(await readFile(new URL(`../src-tauri/${name}`, import.meta.url), "utf8"));
}

const base = await readTauriConfig("tauri.conf.json");
const windows = await readTauriConfig("tauri.windows.conf.json");
const windowsSecurity = { ...base.app.security, ...windows.app?.security };
const directives = new Map(windowsSecurity.csp.split(";").map(directive => {
  const [name, ...sources] = directive.trim().split(/\s+/);
  return [name, sources];
}));

test("Windows allows fetch for the scoped Tauri asset fallback, not arbitrary HTTP origins", () => {
  // `<audio>` uses media-src, but Loudness analysis fetches the same URL and
  // uses connect-src. The native token-stream transports still need access.
  assert.ok(directives.get("media-src").includes("http://asset.localhost"));
  assert.deepEqual(new Set(directives.get("connect-src")), new Set([
    "'self'", "ipc:", "http://ipc.localhost", "http://127.0.0.1:*",
    "yu-music:", "http://yu-music.localhost", "http://asset.localhost"
  ]));
});

test("Windows Tauri asset protocol has no static file grants", () => {
  assert.deepEqual(windowsSecurity.assetProtocol, { enable: true, scope: [] });
});
