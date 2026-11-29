// FM-13 package build:  node art/fixed-map-200/fm13-jrpg-fields/build.mjs [--check]
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { MAP_IDS, PACK_DIR, ROOT, loadLayouts, packFiles, sameText } from "./pack.mjs";

// FM13_ONLY=fm13-01,fm13-02 FM13_BUILD_OUT=<dir> writes a partial development package
// to <dir>; the real package (all ten maps) is only ever written to PACK_DIR.
async function main() {
  const check = process.argv.includes("--check");
  const only = process.env.FM13_ONLY ? process.env.FM13_ONLY.split(",") : null;
  const out = process.env.FM13_BUILD_OUT ? path.resolve(process.env.FM13_BUILD_OUT) : null;
  if ((only && !out) || (out && !only)) throw new Error("FM13_ONLY and FM13_BUILD_OUT must be used together (partial packages never go to the real package directory)");
  const stale = [];
  for (const [relative, text] of await packFiles(await loadLayouts(only || MAP_IDS))) {
    const target = path.join(out || PACK_DIR, relative);
    const current = await readFile(target, "utf8").catch(() => null);
    if (sameText(current, text)) continue;
    if (check) { stale.push(path.relative(ROOT, target)); continue; }
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, text, "utf8");
    console.log(`wrote ${path.relative(ROOT, target)}`);
  }
  if (stale.length) { console.error(`stale FM-13 package files:\n${stale.join("\n")}`); process.exitCode = 1; }
  else if (check) console.log("FM-13 package is current");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
