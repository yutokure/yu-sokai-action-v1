// Run against the regular managed server. All actions use the visible product
// UI; __yuDebug is used only to observe the selected World and persisted state.
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { CONFIRM_LAYOUT, itemRects, pauseTabRects } from "../src/pause-layout.js";

const { chromium } = createRequire(import.meta.url)("playwright");
const origin = process.argv[2] || "http://127.0.0.1:4173";
const scratch = await mkdtemp(path.join(os.tmpdir(), "rfa-mod-creator-"));
const errors = [];
let context, page;

async function boot(profile) {
  context = await chromium.launchPersistentContext(profile, {
    headless: true, executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
    args: ["--no-sandbox", "--disable-dev-shm-usage"], viewport: { width: 1280, height: 720 }
  });
  page = context.pages()[0];
  page.on("pageerror", error => errors.push(error.message));
  page.on("dialog", dialog => dialog.accept());
  await page.goto(origin, { waitUntil: "commit", timeout: 180000 });
  await page.waitForFunction(() => {
    const s = window.__yuDebug?.state;
    return s?.screen === "title" && s.saveReady && s.modulesReady && s.gameplayGenerationCatalogReady;
  }, null, { timeout: 180000 });
}

async function clickCanvas(x, y) {
  const box = await page.locator("#game").boundingBox();
  await page.mouse.click(box.x + box.width * x / 1280, box.y + box.height * y / 720);
}

async function key(code) {
  await page.keyboard.down(code);
  await page.waitForTimeout(100);
  await page.keyboard.up(code);
}

async function manager() {
  await clickCanvas(1020, 595);
  await page.waitForFunction(() => window.__yuDebug.state.screen === "mod-manager");
}

async function importFile(file, packId) {
  const picker = page.waitForEvent("filechooser");
  await clickCanvas(260, 596);
  await (await picker).setFiles(file);
  await page.waitForFunction(id => {
    const d = window.__yuDebug;
    return d.getMod3Packages().packages.some(pack => pack.id === id && pack.enabled)
      && d.state.modManagement.message.includes("有効化しました");
  }, packId);
}

async function waitEnabled(id, enabled) {
  await page.waitForFunction(({ id, enabled }) =>
    window.__yuDebug.getMod3Packages().packages.find(pack => pack.id === id)?.enabled === enabled, { id, enabled });
}

async function createFile(template, packId) {
  await key("KeyC");
  const dialog = page.getByRole("dialog", { name: "MODを作成" });
  await dialog.getByLabel("テンプレート").selectOption(template);
  await dialog.getByLabel("パックID").fill(packId);
  if (template === "shared") await dialog.getByLabel("参照する背景").selectOption({ label: "my-world:dawn" });
  const download = page.waitForEvent("download");
  await dialog.getByRole("button", { name: "検査して書き出す" }).click();
  const exported = await download;
  assert.equal(exported.suggestedFilename(), packId + ".yuactionmod");
  const file = path.join(scratch, exported.suggestedFilename());
  await exported.saveAs(file);
  await dialog.getByRole("button", { name: "閉じる" }).click();
  return file;
}

async function liveWorld(id) {
  await page.waitForFunction(id => {
    const s = window.__yuDebug.state;
    return s.screen === "playing" && s.map?.generationType?.id === id && s.map.mod3Visual?.ready;
  }, id, { timeout: 90000 });
  return page.evaluate(() => {
    const s = window.__yuDebug.state;
    return { world: s.map.generationType, floor: s.floor, seed: s.seed, runId: s.runLineage.runId,
      packKeys: s.map.resolvedModPackKeys, modSetHash: s.map.resolvedModSetHash };
  });
}

async function clickRect(r) {
  await clickCanvas(r.x + r.w / 2, r.y + r.h / 2);
}

async function saveAndLeave(id) {
  await key("Escape");
  await page.waitForFunction(() => window.__yuDebug.state.screen === "pause");
  await clickRect(pauseTabRects().find(tab => tab.id === "system"));
  await clickRect(itemRects("system", [{ id: "title" }])[0]);
  await page.waitForFunction(() => {
    const s = window.__yuDebug.state, confirm = s.pauseHub.confirm;
    return confirm && s.uiElapsed * 1000 >= confirm.armedAtMs;
  });
  await clickRect(CONFIRM_LAYOUT.accept);
  await page.waitForFunction(id => {
    const s = window.__yuDebug.state;
    return s.screen === "result" && s.continueCheckpoint?.floorGenerationType?.id === id
      && s.persistence.durable?.localSerial === s.persistence.localSerial;
  }, id);
}

try {
  for (const name of process.argv.slice(3)) assert.ok(["world", "fixed", "shared"].includes(name), "Unknown template: " + name);
  for (const [template, id, world] of [
    ["world", "my-world", "my-world:rooms"], ["fixed", "my-courtyard", "my-courtyard:courtyard"],
    ["shared", "my-caves", "my-caves:caves"]
  ]) {
    if (process.argv.length > 3 && !process.argv.slice(3).includes(template)) continue;
    const profile = path.join(scratch, template);
    await boot(profile);
    await manager();
    if (template === "shared") await importFile(await createFile("world", "my-world"), "my-world");
    const file = await createFile(template, id);
    await importFile(file, id);
    if (template === "fixed") {
      await key("Enter"); await waitEnabled(id, false);
      await key("Enter"); await waitEnabled(id, true);
      await key("Delete");
      await page.waitForFunction(id => !window.__yuDebug.getMod3Packages().packages.some(pack => pack.id === id), id);
      await importFile(file, id);
    }
    await key("KeyP");
    const before = await liveWorld(world);
    await saveAndLeave(world);
    assert.ok(before.packKeys.includes(id + "@1.0.0"));
    assert.ok(before.runId && before.modSetHash);
    await context.close();
    await boot(profile);
    await clickCanvas(875, 537);
    const after = await liveWorld(world);
    assert.deepEqual(after, before);
    console.log(JSON.stringify({ template, result: "PASS", ...after }));
    await context.close(); context = null;
  }
  assert.deepEqual(errors, []);
} catch (error) {
  if (page && !page.isClosed()) console.error(await page.evaluate(() => {
    const s = window.__yuDebug?.state;
    return { screen: s?.screen, selected: s?.modManagement, toast: s?.toast, map: s?.map?.generationType,
      floorStatus: s?.floorGenerationUi?.status, slot: s?.continueCheckpoint?.floorGenerationType, errors: s?.persistence?.failures };
  }));
  throw error;
} finally {
  await context?.close();
  await rm(scratch, { recursive: true, force: true });
}
