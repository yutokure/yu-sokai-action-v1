// GATE-BR-X-CLOSE: JSON Merge Patch (RFC 7396) correctness for the Tauri
// effective-config audit helper (tools/lib/tauri-config.mjs).
//
// A patch object merges recursively even when the target side is not an
// object (the target is treated as {}); null deletes; arrays and scalars are
// replaced wholesale. The Windows/Android effective configs must be unchanged
// by the strict implementation.
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { mergePatch, readEffectiveTauriConfig } from "../tools/lib/tauri-config.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");

test("M1 object merges recursively into an object target", () => {
  assert.deepEqual(
    mergePatch({ a: { x: 1 } }, { a: { y: 2 } }),
    { a: { x: 1, y: 2 } }
  );
});

test("M2 object patch over a non-object target replaces with the merged object", () => {
  assert.deepEqual(
    mergePatch({ a: 5 }, { a: { y: 2 } }),
    { a: { y: 2 } }
  );
});

test("M3 object patch over a missing target merges (nested null deletes)", () => {
  assert.deepEqual(
    mergePatch({}, { a: { x: null, y: 1 } }),
    { a: { y: 1 } }
  );
});

test("M4 nested null deletes the key", () => {
  assert.deepEqual(
    mergePatch({ a: { x: 1, y: 2 } }, { a: { x: null } }),
    { a: { y: 2 } }
  );
});

test("M5 arrays are replaced, never merged", () => {
  assert.deepEqual(
    mergePatch({ a: [1, 2] }, { a: [3] }),
    { a: [3] }
  );
});

test("M6 scalars replace objects", () => {
  assert.deepEqual(
    mergePatch({ a: { x: 1 } }, { a: 7 }),
    { a: 7 }
  );
});

test("M7 a top-level scalar patch yields the scalar", () => {
  assert.equal(mergePatch({ a: 1 }, 7), 7);
  assert.equal(mergePatch({ a: 1 }, "x"), "x");
  assert.equal(mergePatch({ a: 1 }, null), null);
});

test("M8 the effective Windows config is unchanged", async () => {
  const windows = await readEffectiveTauriConfig({ root: ROOT, platform: "windows" });
  assert.equal(windows.build.frontendDist, "../tauri-dist-windows");
  assert.equal(windows.bundle.targets[0], "nsis");
  assert.equal(windows.bundle.resources, undefined);
});

test("M9 the effective Android config is unchanged", async () => {
  const android = await readEffectiveTauriConfig({ root: ROOT, platform: "android" });
  assert.equal(android.build.frontendDist, "../tauri-dist");
  assert.deepEqual(android.bundle.resources, { "../tauri-resources/bundled-mods": "bundled-mods" });
});
