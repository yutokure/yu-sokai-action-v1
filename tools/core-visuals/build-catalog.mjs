import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const SOURCE = path.join(ROOT, "src/core-visuals/catalog.source.json");
const GENERATED = path.join(ROOT, "src/core-visuals/catalog.generated.js");
const AUDIT = path.join(ROOT, "reports/core-visuals/catalog-build.json");

const sha256 = bytes => createHash("sha256").update(bytes).digest("hex");
const json = value => `${JSON.stringify(value, null, 2)}\n`;

export async function buildCoreVisualCatalog() {
  const bytes = await readFile(SOURCE);
  const source = JSON.parse(bytes);
  const hash = sha256(bytes);
  const moduleText = `// Generated from catalog.source.json. Do not edit directly.\nexport const CORE_VISUAL_CATALOG_SHA256 = ${JSON.stringify(hash)};\nexport const CORE_VISUAL_CATALOG = Object.freeze(${JSON.stringify(source)});\n`;
  await writeFile(GENERATED, moduleText, "utf8");
  const counts = Object.fromEntries(["floor", "wall", "object", "decoration"].map(kind => [kind, source.assets.filter(asset => asset.kind === kind).length]));
  const report = {
    schemaVersion: 1,
    status: Object.entries({ floor: 96, wall: 64, object: 192, decoration: 258 }).every(([kind, count]) => counts[kind] === count) && source.themes.length === 31 ? "passed" : "failed",
    source: path.relative(ROOT, SOURCE).replaceAll("\\", "/"),
    generated: path.relative(ROOT, GENERATED).replaceAll("\\", "/"),
    sourceSha256: hash,
    counts: { ...counts, total: source.assets.length, themes: source.themes.length },
    idsUnique: new Set(source.assets.map(asset => asset.id)).size === source.assets.length,
    recipesUnique: new Set(source.assets.map(asset => JSON.stringify(asset.geometryRecipe))).size === source.assets.length
  };
  await mkdir(path.dirname(AUDIT), { recursive: true });
  await writeFile(AUDIT, json(report));
  if (report.status !== "passed" || !report.idsUnique || !report.recipesUnique) throw new Error(`core visual catalog build failed: ${JSON.stringify(report)}`);
  return report;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(json(await buildCoreVisualCatalog()));
