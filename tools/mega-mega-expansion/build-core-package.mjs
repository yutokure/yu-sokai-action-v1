import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { deterministicStoredZip } from "../fantasy-realms/build-packages.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const manifestPath = path.join(ROOT, "mods", "mega-mega-expansion", "core", "manifest.json");
const outputDirectory = path.join(ROOT, "dist", "mega-mega-expansion");
const outputPath = path.join(outputDirectory, "Mega-Mega-Expansion-Core-1.0.0.yuactionmod");

const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
if (manifest.id !== "mega-mega-expansion-core" || manifest.version !== "1.0.0") {
  throw new Error("Unexpected MME core package identity");
}
const archive = deterministicStoredZip([
  ["manifest.json", Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`, "utf8")]
]);
await mkdir(outputDirectory, { recursive: true });
await writeFile(outputPath, archive);
console.log(JSON.stringify({ packageId: manifest.id, version: manifest.version, output: path.relative(ROOT, outputPath), bytes: archive.length }));
