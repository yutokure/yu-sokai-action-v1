// FM-27 design-iteration preview (NEVER evidence). Starts a map in the real game, places the hero by
// debug state (a teleport) and screenshots. Usage:
//   FM27_PACK_OUT=<dir> node preview.mjs <out-dir> "<map>:<x>,<y>,<zoom>" ...
import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { BROWSER, LAUNCH_ARGS, importBytes, startServer, zipDirectory } from "../../../tools/fixed-map-200/fm16/browser-harness.mjs";
import { PACK_DIR, PACK_ID, ROOT } from "./build.mjs";

const require = createRequire("/opt/node-tools/node_modules/");
const { chromium } = require("playwright");
const [out, ...shots] = process.argv.slice(2);
await mkdir(out, { recursive: true });
const server = await startServer({ root: ROOT, port: 4327 });
const browser = await chromium.launch({ headless: true, executablePath: BROWSER, args: LAUNCH_ARGS });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 }, serviceWorkers: "block" })).newPage();
page.setDefaultTimeout(300000);
const errors = [];
page.on("pageerror", e => errors.push(String(e)));
try {
  await page.goto("http://127.0.0.1:4327/", { waitUntil: "networkidle" });
  await page.waitForFunction(() => window.__yuDebug?.state?.modulesReady === true);
  await page.mouse.click(640, 360);
  await page.evaluate(() => { window.confirm = () => true; });
  for (const [rel, name] of [["generated/yu-standard-tiles", "yu-standard-tiles"]]) { const z = await zipDirectory(path.join(ROOT, rel), name); await importBytes(page, z.name, z.bytes); }
  const pack = await zipDirectory(PACK_DIR, PACK_ID);
  await importBytes(page, pack.name, pack.bytes);
  const byMap = new Map();
  for (const s of shots) { const [m, rest] = s.split(":"); (byMap.get(m) || byMap.set(m, []).get(m)).push(rest); }
  for (const [map, list] of byMap) {
    await page.evaluate(id => window.__yuDebug.selectGenerationType("fixed-map", id), `${PACK_ID}:${map}`);
    await page.evaluate(() => window.__yuDebug.start({ seed: 6 }));
    await page.waitForFunction(() => window.__yuDebug.state.screen === "playing" && window.__yuDebug.state.map?.worldMap);
    for (const [i, text] of list.entries()) {
      const [x, y, z] = text.split(",").map(Number);
      await page.evaluate(({ x, y, z }) => { const s = window.__yuDebug.state; s.enemies = []; if (s.stairs) s.stairs.active = false; s.player.x = x + 0.5; s.player.y = y + 0.5; if (z) s.camera.zoom = z; for (let f = 0; f < 90; f++) window.advanceTime(16); }, { x, y, z });
      await page.waitForFunction(() => JSON.parse(window.render_game_to_text()).map?.mod3VisualReady === true);
      const file = path.join(out, `${map}-${i + 1}.jpg`);
      try { await page.locator("#game").screenshot({ path: file, type: "jpeg", quality: 82, timeout: 60000 }); } catch { await page.screenshot({ path: file, type: "jpeg", quality: 82, clip: await page.locator("#game").boundingBox() }); }
      console.log(file);
    }
  }
} finally { if (errors.length) console.log("page errors:", errors.slice(0, 3)); await browser.close(); server.close(); }
