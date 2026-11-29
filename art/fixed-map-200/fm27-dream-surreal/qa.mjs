// FM-27 content QA (QA contract M01–M10 and P01–P08), run on the committed generated package through
// the production path: ZIP inspection -> dependency resolution -> Mod3Runtime catalog ->
// createFixedWorld({ validate: true }) / createGameplayWorld -> FixedWorldMap.
//
//   node art/fixed-map-200/fm27-dream-surreal/qa.mjs        run every check; writes reports/fixed-map-200/fm27/mechanical-qa.json
//
// The dependency is the real Standard Tiles package built from the tracked generated/ sources, never a
// fake. Every assertion that fails throws; the summary is written only when all of them pass.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, readdir, stat, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";
import { CORE_VISUAL_LIBRARY } from "../../../src/core-visuals/catalog.js";
import { inspectYuActionMod3 } from "../../../src/mods3/package-loader.js";
import { resolveMod3Set } from "../../../src/mods3/dependency-resolver.js";
import { Mod3Runtime } from "../../../src/mods3/runtime.js";
import { findNearestFloor, reachableCells } from "../../../src/generator.js";
import { storedZip } from "../../../tests/mod3-test-helpers.mjs";
import { PACK_DIR, PACK_ID, MAP_IDS, ROOT, LAYOUTS, loadLayouts, packFiles, sameText } from "./build.mjs";
import { loadDesigns, layoutText } from "./design.mjs";
import { SHOTS } from "./design/shots.mjs";
import { derivedCollision } from "../../../tools/fixed-map-200/layout-compiler.mjs";
import { analyzeReview, passableComponents, routeCells, shortestPath } from "../../../tools/fixed-map-200/map-qa.mjs";

const REPORT = path.join(ROOT, "reports", "fixed-map-200", "fm27");
const sha = bytes => createHash("sha256").update(bytes).digest("hex");
const CANONICAL = [
  ["FM27-01", "無限に続く白い廊下"], ["FM27-02", "空に浮かぶ住宅街"], ["FM27-03", "水没した学校"], ["FM27-04", "夜空の下の巨大階段"], ["FM27-05", "家具だけが並ぶ草原"],
  ["FM27-06", "雲の上の駅"], ["FM27-07", "巨大な時計の内部"], ["FM27-08", "逆さまの都市"], ["FM27-09", "扉だけが無数にある空間"], ["FM27-10", "月面にある普通のコンビニ"]
];

async function listFiles(directory, relative = "") {
  const out = [];
  for (const name of (await readdir(path.join(directory, relative))).sort()) {
    const child = relative ? `${relative}/${name}` : name;
    if ((await stat(path.join(directory, child))).isDirectory()) out.push(...await listFiles(directory, child));
    else out.push(child);
  }
  return out;
}

export async function zipDirectory(directory, name) {
  const files = await listFiles(directory);
  const entries = await Promise.all(files.map(async file => [file, new Uint8Array(await readFile(path.join(directory, file)))]));
  return { zip: storedZip(entries, name), entries };
}

// Standard Tiles ships PNG atlas pages that the browser decodes; supply the same PNG.js shim the FM-05 regression uses.
async function withPngDecoder(callback) {
  const previousBitmapDecoder = globalThis.createImageBitmap, previousDocument = globalThis.document;
  globalThis.createImageBitmap = async blob => { const decoded = PNG.sync.read(Buffer.from(await blob.arrayBuffer())); return { width: decoded.width, height: decoded.height, data: decoded.data, close() {} }; };
  globalThis.document = { createElement() { const context = { drawImage(bitmap) { this.bitmap = bitmap; }, getImageData() { return { data: this.bitmap.data }; } }; return { getContext() { return context; } }; } };
  try { return await callback(); } finally {
    if (previousBitmapDecoder === undefined) delete globalThis.createImageBitmap; else globalThis.createImageBitmap = previousBitmapDecoder;
    if (previousDocument === undefined) delete globalThis.document; else globalThis.document = previousDocument;
  }
}

export async function runQa({ write = true } = {}) {
  const layouts = new Map((await loadLayouts()).map(({ source }) => [source.id, source]));
  assert.deepEqual([...layouts.keys()].sort(), [...MAP_IDS], "ten layouts");
  // the committed package and layouts are exactly the output of the design scripts
  const expected = await packFiles([...layouts.values()]);
  assert.deepEqual((await listFiles(PACK_DIR)).sort(), [...expected.keys()].sort(), "package file set");
  for (const [relative, text] of expected) assert.ok(sameText(await readFile(path.join(PACK_DIR, relative), "utf8"), text), `${relative} is stale; run node art/fixed-map-200/fm27-dream-surreal/build.mjs`);
  for (const design of await loadDesigns()) assert.ok(sameText(await readFile(path.join(LAYOUTS, `${design.id}.layout.json`), "utf8"), layoutText(design.source())), `${design.id} layout is stale; run node art/fixed-map-200/fm27-dream-surreal/design.mjs`);

  const dependencyZips = await withPngDecoder(() => Promise.all([["generated/yu-standard-tiles", "yu-standard-tiles"]].map(async ([relative, name]) => (await zipDirectory(path.join(ROOT, relative), `${name}.yuactionmod`)).zip)));
  const dependencies = await withPngDecoder(() => Promise.all(dependencyZips.map(zip => inspectYuActionMod3(zip, { allowLarge: true, deviceSupportsLargeImages: true }))));
  const { zip, entries } = await zipDirectory(PACK_DIR, `${PACK_ID}.yuactionmod`);
  const archiveBytes = Buffer.from(await zip.arrayBuffer());
  const pack = await inspectYuActionMod3(zip);
  const resolved = await resolveMod3Set([pack, ...dependencies], 27);
  const runtime = new Mod3Runtime();
  const catalog = runtime.load(resolved);
  const rows = [];
  const allCore = new Set();
  try {
    assert.equal(pack.mediaProfile ?? "normal", "normal");
    assert.equal(pack.compiledFixedMaps.size, 10, "P01: ten compiled fixed maps");
    assert.equal(runtime.fixedTileFragmentCache.size, 0, "no eager materialization at load");
    assert.deepEqual((pack.manifest.imports || []).map(row => row.pack), ["yu-standard-tiles"], "the only dependency is Standard Tiles");
    const resolver = runtime.createVisualResourceResolver();
    const catalogText = await readFile(path.join(ROOT, "docs/FIXED_MAP_200_CONTENT_CATALOG.md"), "utf8");
    for (const [index, [canonicalId, displayName]] of CANONICAL.entries()) {
      const id = MAP_IDS[index], source = layouts.get(id);
      assert.equal(source.canonicalId, canonicalId);
      assert.equal(source.name, displayName, "canonical display name");
      assert.ok(catalogText.includes(`**${canonicalId}** — ${displayName}`), `${canonicalId} matches the canonical catalog`);
      const q = `${PACK_ID}:${id}`;
      // M01 / M04 identity
      const compiled = pack.compiledFixedMaps.get(q);
      assert.equal(compiled.kind, "fixed-tile");
      assert.equal(compiled.fragment, undefined, "inspection keeps a descriptor, not a fragment");
      assert.equal(catalog.filter(entry => entry.id === q).length, 1);
      const gameplayEntries = runtime.gameplayGenerationCatalog().filter(entry => entry.key === `fixed-map:${q}`);
      assert.equal(gameplayEntries.length, 1, "Gameplay Catalog registration count = 1");
      const definition = runtime.resource("fixedMap", q);
      assert.equal(definition.packId, PACK_ID);
      const { width, height } = definition.space;
      // M03 dimensions
      assert.ok(width <= 512 && height <= 512 && width * height <= 65_536);
      assert.ok(Buffer.byteLength(expected.get(`maps/${id}.json`)) <= 2 * 1024 * 1024);
      for (const kind of ["terrain", "floor", "wall", "object", "decoration"]) assert.equal(definition.tileMap[kind].length, width * height, `${id} ${kind} length`);
      // M05 / M06 materialization
      const started = runtime.createFixedWorld(q, { seed: 27, validate: true });
      const { world, accessibleCells } = started;
      assert.equal(world.fixedTile, true);
      assert.deepEqual(world.fragment.bounds, { x: 0, y: 0, width, height });
      assert.ok(accessibleCells.length > 0);
      const gameplay = runtime.createGameplayWorld({ kind: "fixed-map", id: q }, { seed: 27 });
      assert.equal(gameplay.world.fixedTile, true);
      assert.ok(String(gameplay.visualScene).endsWith(source.scene.id), "the authored visual scene is selected");
      // the authored spawn (Amendment A1) is exactly the review entry anchor
      assert.deepEqual(gameplay.authoredSpawn, { cellX: source.review.anchors.entry.x, cellY: source.review.anchors.entry.y }, "authored spawn equals the entry anchor");
      assert.deepEqual(definition.spawn, { x: source.review.anchors.entry.x, y: source.review.anchors.entry.y });
      // M02 asset integrity
      const refs = [];
      for (const kind of ["floor", "wall", "object", "decoration"]) {
        for (const [bindingIndex, binding] of definition.tileMap.bindings[kind].entries()) {
          if (!bindingIndex) { assert.equal(binding, null); continue; }
          const bound = world.fragment[`${kind}Bindings`][bindingIndex];
          const resolvedBinding = resolver.resolveBinding(bound, { kind });
          if (binding.asset) {
            const asset = CORE_VISUAL_LIBRARY.asset(binding.asset);
            assert.equal(asset.kind, kind, `${binding.asset} is a ${kind}`);
            assert.equal(resolvedBinding.source, "core", `${binding.asset} resolves through built-in Core`);
            refs.push(asset.id); allCore.add(asset.id);
            if (kind === "object") assert.equal(binding.collision, asset.recommendedCollision, `${binding.asset} collision`);
            for (const attachment of binding.attachments || []) assert.equal(CORE_VISUAL_LIBRARY.asset(attachment.asset).kind, "decoration");
          } else {
            const set = runtime.resource("materialSet", binding.materialSet);
            assert.ok(set, `${binding.materialSet} is loaded`);
            const pool = kind === "floor" ? set.floors : set.walls;
            assert.ok(pool.some(entry => String(entry.id).split(":").at(-1) === binding.material), `${binding.materialSet}/${binding.material} exists as ${kind}`);
            assert.equal(resolvedBinding.source, "atlas", `${binding.materialSet}/${binding.material} resolves to the real atlas, not a fallback`);
            assert.ok((pack.manifest.imports || []).some(row => row.pack === binding.materialSet.split(":")[0]), "the material set's pack is a declared import");
          }
        }
      }
      const scene = runtime.resource("visualScene", `${PACK_ID}:${source.scene.id}`);
      assert.ok(scene, "local visual scene resolves");
      assert.equal(scene.coreStyle.decorationDensity, 0, "no procedural decoration is scattered over the authored map");
      assert.equal(definition.audioScene, undefined, "no audio scene is bound (recorded, not faked)");
      // M07 / M08 / M09 on the runtime collision
      const blocked = (x, y) => world.collisionAt(x, y) !== 0;
      const review = source.review;
      const analysis = analyzeReview(width, height, blocked, review);
      assert.deepEqual(analysis.findings, [], `${id} review analysis`);
      assert.ok(analysis.anchors.every(anchor => anchor.inBounds && anchor.passable && anchor.inLargestComponent));
      assert.ok(analysis.connections.length >= 3 && analysis.connections.every(row => row.connected));
      assert.equal(analysis.components, 1, "no unintended enclosure: one passable component");
      assert.equal(accessibleCells.length, analysis.largestComponentSize, "accessible region equals the passable region");
      assert.deepEqual(analysis.unintendedEnclosedCells, []);
      // required connectivity: entry -> Primary Landmark access, and -> exit where the map has one
      assert.ok(shortestPath(width, height, blocked, review.anchors.entry, review.anchors.primaryLandmarkAccess), "entry -> primary landmark");
      if (review.anchors.exit) assert.ok(shortestPath(width, height, blocked, review.anchors.primaryLandmarkAccess, review.anchors.exit), "primary landmark -> exit");
      // M10 collision / terrain agreement with the authored derivation, outer border solid
      const derived = derivedCollision(definition);
      let collisionMismatches = 0, terrainMismatches = 0, routeCellCount = 0;
      for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
        const cell = y * width + x, tile = world.tileAt(x, y);
        if (blocked(x, y) !== Boolean(derived.blocked[cell])) collisionMismatches++;
        if (tile.terrainKind !== (definition.tileMap.terrain[cell] === 2 ? "wall" : "floor")) terrainMismatches++;
        if (!x || !y || x === width - 1 || y === height - 1) assert.equal(blocked(x, y), true, "border is solid");
      }
      assert.equal(collisionMismatches, 0); assert.equal(terrainMismatches, 0);
      // protected routes never cross a blocked cell or an object footprint
      for (const route of review.protectedRoutes) for (const cell of routeCells(route.waypoints)) { assert.equal(blocked(cell.x, cell.y), false, `${id} ${route.id} @${cell.x},${cell.y}`); routeCellCount++; }
      // the runtime without the authored spawn would start at the floor nearest the centre; the authored spawn overrides it
      const grid = world.toGrid(world.objectiveBounds);
      const centreSpawn = findNearestFloor(grid, width / 2, height / 2);
      assert.equal(reachableCells(grid, review.anchors.entry).length, accessibleCells.length, "everything is reachable from the authored spawn");
      // composition shots stand on passable cells
      for (const shot of SHOTS[id] || []) assert.equal(blocked(Math.floor(shot.x), Math.floor(shot.y)), false, `${id}: shot ${shot.name} stands on a passable cell`);
      // density numbers (informational): lights, objects, decorations, floor materials
      const objectCount = definition.tileMap.object.filter(Boolean).length, decorationCount = definition.tileMap.decoration.filter(Boolean).length;
      const passableCells = accessibleCells.length;
      const floorCounts = new Map();
      for (let i = 0; i < width * height; i++) if (definition.tileMap.terrain[i] === 1) floorCounts.set(definition.tileMap.floor[i], (floorCounts.get(definition.tileMap.floor[i]) || 0) + 1);
      const topFloorShare = Math.max(...floorCounts.values()) / passableCells;
      assert.ok(topFloorShare <= 0.82, `${id}: one floor material covers ${topFloorShare.toFixed(2)} of the map`);
      assert.ok(source.scene.lighting.lights.length >= 8, `${id}: light sources`);
      assert.ok(source.scene.lighting.lights.length <= 256);
      assert.ok(runtime.fixedTileFragmentCache.size <= 2, "bounded fragment residency");
      rows.push({
        canonicalId, displayName, qualifiedId: q, dimensions: { width, height, area: width * height }, sizeTier: review.sizeTier, spatialStructure: review.spatialStructure, densityClass: review.densityClass,
        jsonBytes: Buffer.byteLength(expected.get(`maps/${id}.json`)), mapSha256: sha(Buffer.from(expected.get(`maps/${id}.json`))), layoutSha256: sha(await readFile(path.join(LAYOUTS, `${id}.layout.json`))),
        authoredSpawn: review.anchors.entry, runtimeCentreSpawnWouldBe: { x: Math.floor(centreSpawn.x), y: Math.floor(centreSpawn.y) },
        passableCells, objects: objectCount, decorations: decorationCount, lights: source.scene.lighting.lights.length, topFloorShare: Number(topFloorShare.toFixed(3)),
        collisionMismatches, terrainMismatches, routeCells: routeCellCount, builtinCoreAssets: [...new Set(refs)].length,
        checks: Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`M${String(i + 1).padStart(2, "0")}`, i === 9 ? "RUNTIME_COLLISION_PASS_VISUAL_REVIEW_SEPARATE" : "PASS"]))
      });
      console.log(`${canonicalId}: M01–M09 PASS; M10 collision=${collisionMismatches}, terrain=${terrainMismatches}; ${passableCells} connected cells; ${source.scene.lighting.lights.length} lights`);
    }
    // P01–P08 pack-level structure
    assert.equal(new Set(rows.map(row => row.qualifiedId)).size, 10);
    const tiers = [...new Set(rows.map(row => row.sizeTier))], structures = [...new Set(rows.flatMap(row => row.spatialStructure))], densities = [...new Set(rows.map(row => row.densityClass))];
    assert.ok(tiers.length >= 2, "P02: at least two size tiers");
    assert.ok(structures.length >= 3, "P03: at least three spatial structures");
    assert.ok(densities.includes("low") && densities.includes("high"), "P05: low and high density maps");
    assert.equal(new Set([...layouts.values()].map(source => source.review.primaryLandmark.description)).size, 10, "P04: ten different primary landmarks");
    assert.equal(new Set(rows.map(row => row.mapSha256)).size, 10, "ten distinct map payloads");
    const extracted = entries.reduce((n, [, bytes]) => n + bytes.length, 0);
    assert.ok(archiveBytes.length <= 24 * 1024 * 1024 && extracted <= 32 * 1024 * 1024, "content budget");
    const summary = {
      gate: "FM-27", status: "MECHANICAL_SELF_QA_PASS", mapCount: 10, brokenReferenceCount: 0, unintendedEntrapmentCount: 0, requiredPrimaryLandmarkCount: 10, profile: "normal",
      archive: { file: `${PACK_ID}.yuactionmod`, compression: "ZIP stored (method 0), the actual deliverable bytes", bytes: archiveBytes.length, extractedBytes: extracted, entries: entries.length, sha256: sha(archiveBytes) },
      dependencies: { externalPackages: ["yu-standard-tiles"], note: "Standard Tiles materials (declared import, allow-list materialSet:standard-materials) plus built-in Core procedural assets; no atlas or media is embedded in the pack.", builtinCoreAssets: [...allCore].sort() },
      cache: { eagerFragmentsAtLoad: 0, maxObservedResidency: runtime.fixedTileFragmentCache.size },
      variety: { sizeTiers: tiers, spatialStructures: structures, densityClasses: densities, landmarkDescriptions: [...layouts.values()].map(source => source.review.primaryLandmark.description) },
      audio: "no audio scene is bound: the only audio resources reachable from a content pack are Fantasy Realms scenes (large dependencies, fantasy-themed) or pack-local media, and none fits a dream pack without fabrication or a large dependency; recorded, not faked",
      maps: rows,
      certification: { productionUnlock: "FM-07P COMPLETE (content production unlocked); FM-07R release certification OPEN", physicalAndroid: null, desktopHardware: null, independentReview: "PENDING" }
    };
    if (write) { await mkdir(REPORT, { recursive: true }); await writeFile(path.join(REPORT, "mechanical-qa.json"), `${JSON.stringify(summary, null, 2)}\n`); await writeFile(path.join(REPORT, `${PACK_ID}.yuactionmod`), archiveBytes); }
    return summary;
  } finally {
    for (const dependencyPack of [pack, ...dependencies]) { dependencyPack.assetRegistry.dispose(); dependencyPack.archive.dispose(); }
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) { await runQa({ write: !process.env.FM27_NO_WRITE }); }
