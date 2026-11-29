import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { deterministicStoredZip } from "../fantasy-realms/build-packages.mjs";
import { inspectYuActionMod3 } from "../../src/mods3/package-loader.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const SOURCE = path.join(ROOT, "mods/core-visual-showcase");
const OUTPUT = path.join(ROOT, "dist/core-visual-showcase/Core-Visual-Showcase-1.0.0.yuactionmod");
const FILES = Object.freeze(["manifest.json", "generators/showcase.json", "visuals/scenes.json"]);

export async function buildCoreVisualShowcase() {
  const entries = [];
  for (const name of FILES) entries.push([name, await readFile(path.join(SOURCE, ...name.split("/")))]);
  const bytes = deterministicStoredZip(entries);
  await mkdir(path.dirname(OUTPUT), { recursive: true });
  await writeFile(OUTPUT, bytes);
  const file = { name: path.basename(OUTPUT), size: bytes.length, arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) };
  const pack = await inspectYuActionMod3(file);
  try {
    if (pack.id !== "core-visual-showcase" || pack.resourceSummary.generator.length !== 1 || pack.resourceSummary.visualScene.length !== 2) throw new Error("showcase strict-load audit failed");
  } finally {
    pack.assetRegistry.dispose();
    pack.archive.dispose();
  }
  const result = { output: path.relative(ROOT, OUTPUT).replaceAll("\\", "/"), entries: FILES.length, bytes: bytes.length, sha256: createHash("sha256").update(bytes).digest("hex"), rasterAssets: 0 };
  await writeFile(path.join(path.dirname(OUTPUT), "build.json"), `${JSON.stringify(result, null, 2)}\n`);
  return result;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(JSON.stringify(await buildCoreVisualShowcase(), null, 2));
