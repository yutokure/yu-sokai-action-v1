// Fixed Map 200 global catalog (FM-30).
//
//   node tools/fixed-map-200/global-catalog.mjs            print the audit summary
//   node tools/fixed-map-200/global-catalog.mjs --write    regenerate src/fixed-map-200-catalog.js
//   node tools/fixed-map-200/global-catalog.mjs --check    fail when the committed module is stale
//   node tools/fixed-map-200/global-catalog.mjs --audit-out <file>   also write the audit as JSON
//
// Sources of truth, in order of authority:
//   1. docs/FIXED_MAP_200_CONTENT_CATALOG.md   canonical pack / map authoring IDs, English pack titles, Japanese map names
//   2. generated/fixed-map-200/<pack>/         the authored packages (manifest + one JSON per map)
// The only value this file owns is the Japanese short pack name used in the selection UI.
// The module it emits (src/fixed-map-200-catalog.js) is the shared registry the game reads. It never
// copies map data: a map is registered by its qualified ID and resolved from the loaded MOD 3.0 pack.
import { readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
export const CATALOG_DOC = path.join(ROOT, "docs", "FIXED_MAP_200_CONTENT_CATALOG.md");
export const GENERATED_ROOT = path.join(ROOT, "generated", "fixed-map-200");
export const REGISTRY_MODULE = path.join(ROOT, "src", "fixed-map-200-catalog.js");

export const EXPECTED_PACK_COUNT = 20;
export const MAPS_PER_PACK = 10;
export const EXPECTED_MAP_COUNT = EXPECTED_PACK_COUNT * MAPS_PER_PACK;

// Short Japanese theme names for the selection UI (<= 9 full-width characters so a filter row stays readable).
export const PACK_NAME_JA = Object.freeze({
  FM10: "JRPGの町", FM11: "JRPGの城と権威", FM12: "JRPGダンジョン", FM13: "JRPGフィールド", FM14: "西洋・欧州",
  FM15: "和風", FM16: "中華・東アジア", FM17: "中東・砂漠", FM18: "現代日本", FM19: "現代の国際都市",
  FM20: "産業・インフラ", FM21: "サイバーパンク", FM22: "宇宙・SF", FM23: "大自然", FM24: "水と氷",
  FM25: "古代文明・遺跡", FM26: "魔法・ハイファンタジー", FM27: "夢・シュール", FM28: "リミナル・不穏", FM29: "実験的異世界"
});

export function parseCatalogDocument(text) {
  const packs = [];
  let current = null;
  for (const line of text.split(/\r?\n/)) {
    let match = /^## (FM-(\d{2})) — (.+?)\s*$/.exec(line);
    if (match) {
      current = { gate: match[1], authoringId: `FM${match[2]}`, titleEn: match[3], slug: null, maps: [] };
      packs.push(current);
      continue;
    }
    if (!current) continue;
    match = /^\*\*Pack Authoring ID:\*\* `(FM\d{2})`/.exec(line);
    if (match && match[1] !== current.authoringId) throw new Error(`${current.gate}: Pack Authoring ID ${match[1]} does not match the heading`);
    match = /^\*\*Pack slug:\*\* `([a-z0-9-]+)`/.exec(line);
    if (match) current.slug = match[1];
    match = /^\s*(\d+)\. \*\*(FM\d{2}-\d{2})\*\* — (.+?)\s*$/.exec(line);
    if (match) current.maps.push({ order: Number(match[1]), canonicalId: match[2], name: match[3] });
  }
  return packs;
}

async function readJson(file) {
  return JSON.parse(await readFile(file, "utf8"));
}

export async function buildGlobalCatalog({ doc = CATALOG_DOC, generatedRoot = GENERATED_ROOT } = {}) {
  const docPacks = parseCatalogDocument(await readFile(doc, "utf8"));
  const directories = (await readdir(generatedRoot, { withFileTypes: true })).filter(entry => entry.isDirectory()).map(entry => entry.name).sort();
  const packs = [];
  for (const [index, docPack] of docPacks.entries()) {
    const runtimePackId = `fixed-map-200-${docPack.authoringId.toLowerCase()}`;
    const directory = path.join(generatedRoot, runtimePackId);
    const manifest = await readJson(path.join(directory, "manifest.json"));
    const maps = [];
    for (const docMap of docPack.maps) {
      const localId = docMap.canonicalId.toLowerCase();
      const resource = await readJson(path.join(directory, "maps", `${localId}.json`));
      maps.push({
        order: docMap.order,
        canonicalId: docMap.canonicalId,
        localId,
        qualifiedId: `${runtimePackId}:${localId}`,
        name: docMap.name,
        resourceId: resource.id,
        resourceName: resource.name,
        kind: resource.kind,
        width: resource.space?.width ?? null,
        height: resource.space?.height ?? null,
        spawn: resource.spawn ? { x: resource.spawn.x, y: resource.spawn.y } : null,
        tags: resource.tags || []
      });
    }
    packs.push({
      order: index + 1,
      gate: docPack.gate,
      authoringId: docPack.authoringId,
      slug: docPack.slug,
      runtimePackId,
      titleEn: docPack.titleEn,
      nameJa: PACK_NAME_JA[docPack.authoringId] || null,
      manifest: {
        id: manifest.id,
        name: manifest.name,
        version: manifest.version,
        mediaProfile: manifest.mediaProfile,
        usePolicy: manifest.usePolicy,
        dependencies: (manifest.imports || []).map(item => item.pack),
        declaredMaps: manifest.content?.fixedMaps || [],
        exportedMaps: manifest.exports?.fixedMap || []
      },
      maps
    });
  }
  return { directories, packs };
}

// Everything the catalog must satisfy before it may be registered. Returns findings instead of throwing so
// the same function feeds the committed audit, the tests and the build refusal.
export function auditCatalogStructure(catalog) {
  const findings = [];
  const fail = (code, message) => findings.push({ code, message });
  const { packs, directories } = catalog;
  if (packs.length !== EXPECTED_PACK_COUNT) fail("pack-count", `expected ${EXPECTED_PACK_COUNT} packs, found ${packs.length}`);
  const packIds = new Set();
  const mapIds = new Set();
  const canonicalIds = new Set();
  const slugs = new Set();
  for (const pack of packs) {
    if (!pack.nameJa) fail("pack-name-ja", `${pack.gate}: missing Japanese pack name`);
    if (!pack.slug) fail("pack-slug", `${pack.gate}: missing pack slug`);
    if (slugs.has(pack.slug)) fail("duplicate-slug", `${pack.gate}: duplicate slug ${pack.slug}`);
    slugs.add(pack.slug);
    if (packIds.has(pack.runtimePackId)) fail("duplicate-pack", `${pack.gate}: duplicate pack ${pack.runtimePackId}`);
    packIds.add(pack.runtimePackId);
    if (pack.manifest.id !== pack.runtimePackId) fail("manifest-id", `${pack.gate}: manifest id ${pack.manifest.id} != ${pack.runtimePackId}`);
    if (pack.maps.length !== MAPS_PER_PACK) fail("maps-per-pack", `${pack.gate}: expected ${MAPS_PER_PACK} maps, found ${pack.maps.length}`);
    const expectedLocal = pack.maps.map(map => map.localId);
    if (JSON.stringify(pack.manifest.exportedMaps) !== JSON.stringify(expectedLocal)) fail("export-mismatch", `${pack.gate}: manifest exports.fixedMap differs from the catalog`);
    const expectedPaths = expectedLocal.map(id => `maps/${id}.json`);
    if (JSON.stringify(pack.manifest.declaredMaps) !== JSON.stringify(expectedPaths)) fail("declared-mismatch", `${pack.gate}: manifest content.fixedMaps differs from the catalog`);
    pack.maps.forEach((map, index) => {
      if (map.order !== index + 1) fail("map-order", `${map.canonicalId}: order ${map.order} at position ${index + 1}`);
      if (!map.canonicalId.startsWith(`${pack.authoringId}-`)) fail("misclassified", `${map.canonicalId} listed under ${pack.authoringId}`);
      if (mapIds.has(map.qualifiedId)) fail("duplicate-map", `duplicate qualified map ID ${map.qualifiedId}`);
      mapIds.add(map.qualifiedId);
      if (canonicalIds.has(map.canonicalId)) fail("duplicate-canonical", `duplicate canonical map ID ${map.canonicalId}`);
      canonicalIds.add(map.canonicalId);
      if (map.resourceId !== map.localId) fail("resource-id", `${map.canonicalId}: resource id ${map.resourceId} != ${map.localId}`);
      if (map.resourceName !== map.name) fail("display-name", `${map.canonicalId}: map name "${map.resourceName}" != catalog "${map.name}"`);
      if (map.kind !== "fixed-tile") fail("map-kind", `${map.canonicalId}: kind ${map.kind}`);
    });
  }
  const directoryIds = new Set(directories);
  for (const id of packIds) if (!directoryIds.has(id)) fail("missing-pack", `generated package ${id} is missing`);
  for (const id of directoryIds) if (!packIds.has(id)) fail("unregistered-pack", `generated package ${id} is not in the catalog`);
  return findings;
}

function js(value) {
  return JSON.stringify(value, null, 2);
}

export function renderRegistryModule(catalog) {
  const packs = catalog.packs.map(pack => ({
    order: pack.order,
    gate: pack.gate,
    authoringId: pack.authoringId,
    slug: pack.slug,
    runtimePackId: pack.runtimePackId,
    titleEn: pack.titleEn,
    nameJa: pack.nameJa,
    maps: pack.maps.map(map => ({ order: map.order, canonicalId: map.canonicalId, localId: map.localId, qualifiedId: map.qualifiedId, name: map.name }))
  }));
  return `// GENERATED by tools/fixed-map-200/global-catalog.mjs --write. Do not edit by hand.
// Fixed Map 200 global catalog (FM-30): the 20 theme packs and 200 authored maps, in display order.
// Source of truth: docs/FIXED_MAP_200_CONTENT_CATALOG.md checked against generated/fixed-map-200/.
// The registry only names and orders maps. Map data is always resolved from the loaded MOD 3.0 pack.

export const FIXED_MAP_200_SCHEMA = "fixed-map-200-global-catalog-v1";
export const FIXED_MAP_200_PACK_COUNT = ${catalog.packs.length};
export const FIXED_MAP_200_MAP_COUNT = ${catalog.packs.reduce((total, pack) => total + pack.maps.length, 0)};
export const FIXED_MAP_200_FILTER_ALL = "fm200";
export const FIXED_MAP_200_FILTER_PREFIX = "fm200:";

export const FIXED_MAP_200_PACKS = Object.freeze(${js(packs)}.map(pack => Object.freeze({ ...pack, maps: Object.freeze(pack.maps.map(map => Object.freeze({ ...map }))) })));

const MAP_INDEX = new Map();
const PACK_INDEX = new Map();
for (const pack of FIXED_MAP_200_PACKS) {
  PACK_INDEX.set(pack.authoringId, pack);
  PACK_INDEX.set(pack.runtimePackId, pack);
  for (const map of pack.maps) MAP_INDEX.set(map.qualifiedId, Object.freeze({ pack, map, rank: (pack.order - 1) * ${MAPS_PER_PACK} + (map.order - 1) }));
}

// Registry row of a gameplay catalog entry ({ kind: "fixed-map", id: "<pack>:<map>" }), or null.
export function fixedMap200Lookup(entry) {
  if (!entry || entry.kind !== "fixed-map") return null;
  return MAP_INDEX.get(String(entry.id)) || null;
}

export function fixedMap200Pack(idOrAuthoringId) {
  return PACK_INDEX.get(String(idOrAuthoringId)) || null;
}

// Display order of a catalog entry: 0..${EXPECTED_MAP_COUNT - 1} for registered maps, -1 for everything else.
export function fixedMap200Rank(entry) {
  return fixedMap200Lookup(entry)?.rank ?? -1;
}

// "FM-10 JRPGの町" - short enough for a filter row.
export function fixedMap200PackLabel(pack) {
  return \`\${pack.gate} \${pack.nameJa}\`;
}

// Selection filters in display order: the whole collection first, then the 20 theme packs.
export function fixedMap200Filters() {
  return [
    { value: FIXED_MAP_200_FILTER_ALL, label: "Fixed Map 200（全体）" },
    ...FIXED_MAP_200_PACKS.map(pack => ({ value: FIXED_MAP_200_FILTER_PREFIX + pack.authoringId, label: fixedMap200PackLabel(pack) }))
  ];
}

export function isFixedMap200Filter(value) {
  return value === FIXED_MAP_200_FILTER_ALL || (typeof value === "string" && value.startsWith(FIXED_MAP_200_FILTER_PREFIX));
}

export function fixedMap200FilterLabel(value) {
  return fixedMap200Filters().find(filter => filter.value === value)?.label || String(value);
}

export function fixedMap200MatchesFilter(entry, filter) {
  const row = fixedMap200Lookup(entry);
  if (!row) return false;
  if (filter === FIXED_MAP_200_FILTER_ALL) return true;
  return filter === FIXED_MAP_200_FILTER_PREFIX + row.pack.authoringId;
}

// Extra words the selection search matches for a registered map: canonical ID, gate, slug and both pack titles.
export function fixedMap200SearchText(entry) {
  const row = fixedMap200Lookup(entry);
  if (!row) return "";
  const { pack, map } = row;
  return [map.canonicalId, map.canonicalId.replace("-", ""), pack.gate, pack.authoringId, pack.slug, pack.titleEn, pack.nameJa, "fixed map 200", "固定マップ"].join(" ");
}

// Audit of a live gameplay catalog (Mod3Runtime.gameplayGenerationCatalog()) against the registry.
export function auditFixedMap200Catalog(gameplayCatalog) {
  const entries = (gameplayCatalog || []).filter(entry => entry?.kind === "fixed-map");
  const seen = new Map();
  const duplicateMapIds = [];
  const unregisteredEntries = [];
  const wrongPack = [];
  for (const entry of entries) {
    const row = MAP_INDEX.get(String(entry.id));
    const owned = String(entry.sourcePackId || "").startsWith("fixed-map-200-");
    if (!row) {
      if (owned) unregisteredEntries.push(entry.id);
      continue;
    }
    if (seen.has(entry.id)) duplicateMapIds.push(entry.id);
    seen.set(entry.id, entry);
    if (entry.sourcePackId !== row.pack.runtimePackId) wrongPack.push({ id: entry.id, sourcePackId: entry.sourcePackId, expected: row.pack.runtimePackId });
  }
  const missingMaps = [...MAP_INDEX.keys()].filter(id => !seen.has(id));
  const registeredPacks = FIXED_MAP_200_PACKS.filter(pack => pack.maps.every(map => seen.has(map.qualifiedId)));
  const nameMismatches = [];
  for (const [id, entry] of seen) if (entry.name !== MAP_INDEX.get(id).map.name) nameMismatches.push({ id, catalogName: entry.name, expected: MAP_INDEX.get(id).map.name });
  return {
    RegisteredPackCount: registeredPacks.length,
    RegisteredMapCount: seen.size,
    DuplicateMapIdCount: duplicateMapIds.length,
    MissingMapCount: missingMaps.length,
    UnregisteredEntryCount: unregisteredEntries.length,
    WrongPackCount: wrongPack.length,
    NameMismatchCount: nameMismatches.length,
    duplicateMapIds, missingMaps, unregisteredEntries, wrongPack, nameMismatches
  };
}
`;
}

async function main() {
  const args = process.argv.slice(2);
  const catalog = await buildGlobalCatalog();
  const findings = auditCatalogStructure(catalog);
  const summary = {
    packs: catalog.packs.length,
    maps: catalog.packs.reduce((total, pack) => total + pack.maps.length, 0),
    findings
  };
  const module = renderRegistryModule(catalog);
  if (args.includes("--write")) {
    if (findings.length) throw new Error(`refusing to write a registry with ${findings.length} finding(s):\n${findings.map(item => `  ${item.code}: ${item.message}`).join("\n")}`);
    await writeFile(REGISTRY_MODULE, module);
    console.log(`wrote ${path.relative(ROOT, REGISTRY_MODULE)} (${summary.packs} packs / ${summary.maps} maps)`);
  } else if (args.includes("--check")) {
    const current = await readFile(REGISTRY_MODULE, "utf8").catch(() => "");
    if (findings.length) throw new Error(`catalog findings:\n${findings.map(item => `  ${item.code}: ${item.message}`).join("\n")}`);
    if (current !== module) throw new Error("src/fixed-map-200-catalog.js is stale; run node tools/fixed-map-200/global-catalog.mjs --write");
    console.log(`registry is current (${summary.packs} packs / ${summary.maps} maps)`);
  } else {
    console.log(JSON.stringify(summary, null, 2));
  }
  const out = args.indexOf("--audit-out");
  if (out >= 0) await writeFile(path.resolve(args[out + 1]), `${JSON.stringify({ summary, packs: catalog.packs }, null, 2)}\n`);
  if (findings.length) process.exitCode = 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
