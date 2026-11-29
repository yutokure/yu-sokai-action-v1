import test from "node:test";
import assert from "node:assert/strict";
import { Mod3AssetRegistry } from "../src/mods3/asset-registry.js";

test("MOD 3 asset URLs stay alive until every map or audio owner releases them", async () => {
  const calls = { created: [], revoked: [] };
  const objectUrl = {
    createObjectURL() {
      const value = `blob:test-${calls.created.length + 1}`;
      calls.created.push(value);
      return value;
    },
    revokeObjectURL(value) { calls.revoked.push(value); }
  };
  const archive = { async read() { return new Uint8Array([1, 2, 3]); } };
  const registry = new Mod3AssetRegistry("test", archive, "normal", objectUrl);
  registry.assetInfo.set("assets/shared.png", { mime: "image/png" });

  const [first, second] = await Promise.all([
    registry.url("assets/shared.png"),
    registry.url("assets/shared.png")
  ]);
  assert.equal(first, second);
  assert.equal(calls.created.length, 1);

  assert.equal(registry.revoke("assets/shared.png"), true);
  assert.deepEqual(calls.revoked, []);
  assert.equal(await registry.url("assets/shared.png"), first);
  assert.equal(calls.created.length, 1);

  registry.revoke("assets/shared.png");
  assert.deepEqual(calls.revoked, []);
  registry.revoke("assets/shared.png");
  assert.deepEqual(calls.revoked, [first]);
});

test("disposing during Blob URL creation revokes the URL once and rejects the pending request", async () => {
  const created = [];
  const revoked = [];
  let registry;
  const objectUrl = {
    createObjectURL() {
      const value = "blob:dispose-race";
      created.push(value);
      registry.dispose();
      return value;
    },
    revokeObjectURL(value) { revoked.push(value); }
  };
  const archive = { async read() { return new Uint8Array([1, 2, 3]); } };
  registry = new Mod3AssetRegistry("test", archive, "normal", objectUrl);
  registry.assetInfo.set("assets/race.png", { mime: "image/png" });

  await assert.rejects(registry.url("assets/race.png"), /破棄済みアセットレジストリ/);
  assert.deepEqual(created, ["blob:dispose-race"]);
  assert.deepEqual(revoked, ["blob:dispose-race"]);
  assert.equal(registry.objectUrls.size, 0);
  assert.equal(registry.objectUrlReferences.size, 0);
  await assert.rejects(registry.url("assets/race.png"), /破棄済みアセットレジストリ/);
});
