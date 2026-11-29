// FM-13 browser evidence capture (FM-13-owned; writes only to reports/fixed-map-200/fm13/).
//
//   node art/fixed-map-200/fm13-jrpg-fields/capture.mjs
//
// Serves a scratch copy of the app (so the tracked runtime-release artifacts are
// never touched), imports the real Standard Tiles dependency and the FM-13
// package, starts each fixed-tile map in normal gameplay, and records
// screenshots, the Sandbox MOD Preview (with the game's own collision overlay),
// runtime collision, diagnostics, per-map review records, the pack review and
// the contact sheet.
//
// Environment: FM13_ONLY (comma list of map ids), FM13_PACK_DIR, FM13_EVIDENCE_OUT,
// FM13_QUICK=1 (design iteration: only the shots named in FM13_SHOTS, default "representative"; no
// MOD Preview, no review records), FM13_SOURCE_COMMIT (authored content commit), FM13_BASELINE_HEAD, FM13_APP_ROOT
// (scratch app root), PLAYWRIGHT_MODULE, FM13_BROWSER, PORT.
import { createHash } from "node:crypto";
import { deflateRawSync } from "node:zlib";
import { cp, mkdir, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import os from "node:os";
import path from "node:path";
import { PNG } from "pngjs";
import { startServer } from "../../../server.mjs";
import { writeRuntimeRelease } from "../../../tools/runtime-release.mjs";
import { storedZip } from "../../../tests/mod3-test-helpers.mjs";
import { compileLayout, derivedCollision } from "../../../tools/fixed-map-200/layout-compiler.mjs";
import { analyzeReview, collisionOverlayPng, COLLISION_OVERLAY_LEGEND } from "../../../tools/fixed-map-200/map-qa.mjs";
import { MAP_IDS, PACK_DIR, PACK_ID, REPORT_DIR, ROOT, loadLayouts } from "./pack.mjs";

const OUT = process.env.FM13_EVIDENCE_OUT ? path.resolve(ROOT, process.env.FM13_EVIDENCE_OUT) : REPORT_DIR;
const PACK_SOURCE = process.env.FM13_PACK_DIR ? path.resolve(ROOT, process.env.FM13_PACK_DIR) : PACK_DIR;
const PORT = Number(process.env.PORT || 4210);
const APP_ROOT = process.env.FM13_APP_ROOT ? path.resolve(process.env.FM13_APP_ROOT) : path.join(os.tmpdir(), "fm13-app-root");
const only = process.env.FM13_ONLY ? process.env.FM13_ONLY.split(",") : null;
const QUICK = process.env.FM13_QUICK === "1";
const quickShots = (process.env.FM13_SHOTS || "representative").split(",");
const sha256 = bytes => createHash("sha256").update(bytes).digest("hex");
const rel = target => path.relative(ROOT, target).replaceAll("\\", "/");
const git = (...args) => execFileSync("git", args, { cwd: ROOT, encoding: "utf8" }).trim();

async function loadPlaywright() {
  const candidates = [process.env.PLAYWRIGHT_MODULE, "playwright", "/opt/node-tools/node_modules/playwright/index.mjs"].filter(Boolean);
  for (const candidate of candidates) { try { return await import(candidate); } catch { /* try the next */ } }
  throw new Error("playwright is not available; set PLAYWRIGHT_MODULE to its index.mjs");
}

async function prepareAppRoot() {
  await rm(APP_ROOT, { recursive: true, force: true });
  await mkdir(APP_ROOT, { recursive: true });
  for (const item of ["index.html", "styles.css", "manifest.webmanifest", "sw.template.js", "src", "schemas", "legacy-dungeontypes", "assets"]) {
    await cp(path.join(ROOT, item), path.join(APP_ROOT, item), { recursive: true });
  }
  await writeRuntimeRelease({ root: APP_ROOT });
}

async function listFiles(directory, relative = "") {
  const out = [];
  for (const name of (await readdir(path.join(directory, relative))).sort()) {
    const child = relative ? `${relative}/${name}` : name;
    if ((await stat(path.join(directory, child))).isDirectory()) out.push(...await listFiles(directory, child));
    else out.push(child);
  }
  return out;
}

async function zipDirectory(directory, name) {
  const entries = await Promise.all((await listFiles(directory)).map(async file => [file, new Uint8Array(await readFile(path.join(directory, file)))]));
  const zip = storedZip(entries, name);
  const bytes = Buffer.from(await zip.arrayBuffer());
  return { name: zip.name, bytes, sha256: sha256(bytes), entries: entries.length, uncompressed: entries.reduce((sum, [, data]) => sum + data.length, 0) };
}

async function importBytes(page, name, bytes) {
  return page.evaluate(async ({ b64, name }) => {
    const data = Uint8Array.from(atob(b64), character => character.charCodeAt(0));
    return window.__yuDebug.importModFile(new File([data], name), { confirmLarge: true });
  }, { b64: bytes.toString("base64"), name });
}

async function startMap(page, qualifiedId) {
  const index = await page.evaluate(id => window.__yuDebug.selectGenerationType("fixed-map", id), qualifiedId);
  if (index < 0) throw new Error(`${qualifiedId} is not in the gameplay catalog`);
  await page.evaluate(() => window.__yuDebug.start({ seed: 6 }));
  await page.waitForFunction(() => window.__yuDebug.state.screen === "playing" && window.__yuDebug.state.map?.worldMap, null, { timeout: 120000 });
  const spawn = await page.evaluate(() => ({ x: window.__yuDebug.state.player.x, y: window.__yuDebug.state.player.y }));
  await page.evaluate(() => {
    const state = window.__yuDebug.state;
    state.enemies = [];
    if (state.stairs) state.stairs.active = false;
    window.advanceTime(1500);
  });
  await page.waitForFunction(() => JSON.parse(window.render_game_to_text()).map?.mod3VisualReady === true, null, { timeout: 120000 });
  return spawn;
}

// The camera is framed on (x, y); the player stands at `player` (default: the camera cell),
// which must be a passable cell so the screenshot shows a real play position.
async function shoot(page, file, { x, y, zoom, player }) {
  await page.evaluate(({ x, y, zoom, player }) => {
    const state = window.__yuDebug.state;
    state.enemies = [];
    if (state.stairs) state.stairs.active = false;
    state.camera.zoom = zoom;
    state.player.x = player?.x ?? x; state.player.y = player?.y ?? y;
    state.camera.x = x; state.camera.y = y;
    window.advanceTime(1200);
  }, { x, y, zoom, player: player || null });
  await page.locator("#game").screenshot({ path: file, type: "jpeg", quality: 84 });
}

async function runtimeSnapshot(page) {
  return page.evaluate(() => {
    const state = window.__yuDebug.state;
    const world = state.map.worldMap;
    const { width, height } = state.map;
    const collision = [], terrain = [], decorations = [];
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const tile = world.tileAt(x, y);
      collision.push(world.collisionAt(x, y) ? 1 : 0);
      terrain.push(tile.terrainKind);
      decorations.push((tile.decorationIds || []).length);
    }
    const text = JSON.parse(window.render_game_to_text());
    const resolver = state.map.visualResolver?.diagnosticsSnapshot?.();
    return {
      generationType: state.map.generationType,
      dimensions: { width, height },
      fixedTile: Boolean(world.fixedTile),
      accessibleFloorCount: state.map.accessibleFloorCount,
      gridAgreesWithWorld: state.map.grid.every((row, y) => row.every((value, x) => Boolean(value) === Boolean(world.collisionAt(x, y)))),
      visualScene: text.map?.mod3VisualScene || null,
      visualReady: text.map?.mod3VisualReady || false,
      activeScenes: text.map?.mod3ActiveScenes || [],
      audioScene: state.map.mod3?.audioScene || null,
      renderPathCounts: resolver?.renderPathCounts || null,
      atlasFailedFallbacks: resolver?.atlasFailedFallbacks ?? null,
      collision, terrain, decorations
    };
  });
}

async function modPreview(page, qualifiedId, directory) {
  await page.evaluate(() => window.__yuDebug.openSandbox());
  const selected = await page.evaluate(async ({ packId, qualifiedId }) => {
    const debug = window.__yuDebug;
    const state = debug.state;
    state.sandbox.modManagerIndex = debug.getMod3Packages().packages.findIndex(row => row.id === packId);
    for (let index = 0; index < 24; index++) {
      state.sandbox.modPreviewIndex = index;
      await debug.previewSelectedMod3();
      const target = debug.getMod3PreviewState().target;
      if (target?.type === "fixedMap" && target.id === qualifiedId) return target;
    }
    return null;
  }, { packId: PACK_ID, qualifiedId });
  if (!selected) throw new Error(`MOD Preview could not select ${qualifiedId}`);
  await page.waitForFunction(() => window.__yuDebug.getMod3PreviewState().visualReady === true, null, { timeout: 120000 });
  await page.evaluate(() => {
    const state = window.__yuDebug.state;
    state.sandbox.modManagerOpen = false;
    state.sandbox.enemies = [];
    state.sandbox.stairs = null;
    state.sandbox.showCollision = false;
    window.advanceTime(800);
  });
  const preview = path.join(directory, "mod-preview.jpg");
  await page.locator("#game").screenshot({ path: preview, type: "jpeg", quality: 84 });
  await page.evaluate(() => { window.__yuDebug.state.sandbox.showCollision = true; window.advanceTime(200); });
  const previewCollision = path.join(directory, "mod-preview-collision.jpg");
  await page.locator("#game").screenshot({ path: previewCollision, type: "jpeg", quality: 84 });
  const state = await page.evaluate(() => ({ preview: window.__yuDebug.getMod3PreviewState() }));
  await page.evaluate(() => { window.__yuDebug.state.sandbox.showCollision = false; });
  return { target: selected, ...state, files: [rel(preview), rel(previewCollision)] };
}

function mechanicalReview(source, resource, snapshot, spawn) {
  const { width, height } = resource.space;
  const derived = derivedCollision(resource);
  const blockedAt = (x, y) => snapshot.collision[y * width + x] === 1;
  const analysis = analyzeReview(width, height, blockedAt, source.review);
  let collisionMismatches = 0, terrainMismatches = 0;
  for (let index = 0; index < width * height; index++) {
    if ((snapshot.collision[index] === 1) !== (derived.blocked[index] === 1)) collisionMismatches++;
    if (snapshot.terrain[index] !== (resource.tileMap.terrain[index] === 2 ? "wall" : "floor")) terrainMismatches++;
  }
  const spawnCell = [Math.floor(spawn.x), Math.floor(spawn.y)];
  return { analysis, collisionMismatches, terrainMismatches, spawnCell, spawnPassable: !blockedAt(...spawnCell), derived };
}

async function canonicalIdentity(source) {
  const text = await readFile(path.join(ROOT, "docs", "FIXED_MAP_200_CONTENT_CATALOG.md"), "utf8");
  for (const line of text.split(/\r?\n/)) {
    const match = line.match(/^\d+\. \*\*(FM\d{2}-\d{2})\*\* — (.+?)\s*$/);
    if (match?.[1] === source.canonicalId) return { displayName: match[2], canonicalDisplayName: `${source.canonicalId} — ${match[2]}` };
  }
  throw new Error(`no catalog entry for ${source.canonicalId}`);
}

async function contactSheet(context, files, target, { columns = 5, width = 384, height = 216 } = {}) {
  const images = await Promise.all(files.map(async file => `data:image/jpeg;base64,${(await readFile(file)).toString("base64")}`));
  const rows = Math.ceil(images.length / columns);
  const sheet = await context.newPage();
  try {
    await sheet.setViewportSize({ width: width * columns + 6 * (columns - 1), height: height * rows + 6 * (rows - 1) });
    await sheet.setContent(`<html><body style="margin:0;background:#111;display:grid;grid-template-columns:repeat(${columns},${width}px);gap:6px">${images.map(src => `<img src="${src}" width="${width}" height="${height}">`).join("")}</body></html>`);
    await sheet.screenshot({ path: target, type: "jpeg", quality: 86 });
  } finally { await sheet.close(); }
}

async function reviewRecord(source, row, mechanical, diagnostics, identity, provenance) {
  const template = JSON.parse(await readFile(path.join(ROOT, "examples", "fixed-map-200-review-template.json"), "utf8"));
  const pass = condition => condition ? "PASS" : "FAIL";
  const { analysis } = mechanical;
  const review = source.review;
  const shot = name => row.shots.find(item => item.name === name)?.file || null;
  return {
    ...template,
    gate: "FM-13",
    map: { ...template.map, canonicalAuthoringId: source.canonicalId, runtimePackId: PACK_ID, runtimeLocalId: source.id, qualifiedRuntimeId: row.qualifiedId, ...identity, sourceCommit: provenance.contentCommit, baselineHead: provenance.baselineHead },
    intent: { sizeTier: review.sizeTier, spatialStructure: review.spatialStructure, densityClass: review.densityClass, primaryLandmark: review.primaryLandmark, themeStatement: review.themeStatement },
    anchors: {
      entry: review.anchors.entry, primaryLandmarkAccess: review.anchors.primaryLandmarkAccess, exit: review.anchors.exit, exits: review.anchors.exits || [],
      secondaryLandmarks: review.anchors.secondaryLandmarks, activityZones: review.anchors.activityZones, quietZones: review.anchors.quietZones,
      runtimeSpawn: { cell: mechanical.spawnCell, passable: mechanical.spawnPassable, note: "fixed-tile v1 has no authored spawn; gameplay spawns at the floor nearest the map centre" }
    },
    protectedRoutes: review.protectedRoutes.map(route => ({ ...route, analysis: analysis.routes.find(item => item.id === route.id) })),
    mechanical: {
      M01_packageLoad: { status: "PASS", evidence: "MOD 3.0 import in the browser session; tests/fixed-map-200-fm13.test.mjs" },
      M02_assetIntegrity: { status: pass((diagnostics.renderPathCounts?.atlas || 0) > 0 && !diagnostics.atlasFailedFallbacks), evidence: "tests/fixed-map-200-fm13.test.mjs (M02); render path counters below", bindingAndDependencyReport: { renderPathCounts: diagnostics.renderPathCounts, atlasFailedFallbacks: diagnostics.atlasFailedFallbacks } },
      M03_dimensionAgreement: { status: pass(diagnostics.dimensions.width === source.terrain[0].length && diagnostics.dimensions.height === source.terrain.length), evidence: "tests/fixed-map-200-fm13.test.mjs (M03)", cellArrayLengthAndFootprintReport: diagnostics.dimensions },
      M04_runtimeIdentity: { status: pass(diagnostics.generationType?.id === row.qualifiedId), evidence: "tests/fixed-map-200-fm13.test.mjs (M01/M04)" },
      M05_fixedWorldMaterialization: { status: pass(diagnostics.fixedTile), evidence: "createFixedWorld(..., { validate: true }) in tests; gameplay session", renderPath: "fixed-tile terrain + Core semantic overlay" },
      M06_accessibleRegion: { status: pass(diagnostics.accessibleFloorCount > 0 && diagnostics.accessibleFloorCount === analysis.largestComponentSize), accessibleCells: diagnostics.accessibleFloorCount, evidence: row.diagnostics },
      M07_requiredAnchorValidity: { status: pass(analysis.anchors.every(item => item.inBounds && item.passable)), evidence: row.diagnostics },
      M08_requiredConnectivity: { status: pass(analysis.connections.every(item => item.connected)), evidence: row.diagnostics },
      M09_noUnintendedEnclosure: { status: pass(analysis.unintendedEnclosedCells.length === 0 && analysis.components === 1), evidence: row.diagnostics },
      M10_collisionVisualAgreement: { status: pass(mechanical.collisionMismatches === 0 && mechanical.terrainMismatches === 0 && diagnostics.gridAgreesWithWorld), evidence: row.diagnostics, derivedCollisionOverlay: row.collisionOverlay }
    },
    visual: review.visualSelfQa,
    evidence: { representativeScreenshot: shot("representative"), collisionOverlay: row.collisionOverlay, layerPreview: row.modPreview[1], fullMapOverview: row.modPreview[0], notes: row.shots.map(item => `${item.file}: ${item.note}`) },
    findings: [],
    verdict: "SELF_QA_PASS / REVIEW_PENDING"
  };
}

// Pack-level review record (QA contract P01-P08), derived from the layouts and the capture summary.
async function packReview(layouts, summary, provenance) {
  const template = JSON.parse(await readFile(path.join(ROOT, "examples", "fixed-map-200-pack-review-template.json"), "utf8"));
  const files = await listFiles(PACK_SOURCE);
  let uncompressed = 0, deflated = 0;
  for (const file of files) { const bytes = await readFile(path.join(PACK_SOURCE, file)); uncompressed += bytes.length; deflated += deflateRawSync(bytes).length; }
  let dependencyBytes = 0;
  for (const file of await listFiles(path.join(ROOT, "generated", "yu-standard-tiles"))) dependencyBytes += (await stat(path.join(ROOT, "generated", "yu-standard-tiles", file))).size;
  const reviews = layouts.map(source => source.review);
  const uniq = values => [...new Set(values)];
  const allMapsPass = summary.maps.length === 10 && summary.maps.every(row => row.reviewPass && row.collisionMismatches === 0 && row.terrainMismatches === 0 && row.gridAgreesWithWorld && !row.atlasFailedFallbacks);
  return {
    ...template,
    gate: "FM-13",
    pack: { ...template.pack, gate: "FM-13", canonicalPackId: "FM13", runtimePackId: PACK_ID, sourceCommit: provenance.contentCommit, baselineHead: provenance.baselineHead, expectedMapCount: 10 },
    maps: summary.maps.map(row => ({ canonicalId: row.canonicalId, displayName: row.displayName, qualifiedId: row.qualifiedId, review: `${row.canonicalId.toLowerCase().replace("-", "")}`, representative: row.shots.find(shot => shot.name === "representative").file })),
    deliveryMetrics: {
      compressedPackBytes: deflated,
      compressedPackBytesNote: "sum of per-file raw-deflate sizes (estimate; the evidence zip itself is a stored archive)",
      uncompressedPackBytes: uncompressed,
      sharedAssetDependencyBytes: dependencyBytes,
      sharedAssetDependencyNote: "yu-standard-tiles source tree (referenced once, never copied into this pack)",
      measurementDevice: null,
      measurementEvidence: "Not measured. Physical Android and Windows/Radeon runs belong to FM-07R and were not performed by this content gate. Desktop headless Chromium (Linux, SwiftShader) captured the screenshots only."
    },
    checks: {
      P01_count: { status: summary.maps.length === 10 ? "PASS" : "FAIL", actual: summary.maps.length, expected: 10 },
      P02_sizeVariety: { status: uniq(reviews.map(review => review.sizeTier)).length >= 2 ? "SELF_QA_PASS" : "FAIL", sizeTiers: reviews.map((review, index) => `${layouts[index].canonicalId}:${review.sizeTier}`) },
      P03_spatialVariety: { status: uniq(reviews.flatMap(review => review.spatialStructure)).length >= 3 ? "SELF_QA_PASS" : "FAIL", structures: uniq(reviews.flatMap(review => review.spatialStructure)) },
      P04_landmarkVariety: { status: uniq(reviews.map(review => review.primaryLandmark.type)).length === 10 ? "SELF_QA_PASS" : "FAIL", notes: reviews.map((review, index) => `${layouts[index].canonicalId}: ${review.primaryLandmark.type}`).join("; ") },
      P05_densityVariety: { status: ["sparse", "dense"].every(name => reviews.some(review => review.densityClass === name)) ? "SELF_QA_PASS" : "FAIL", densityClasses: reviews.map((review, index) => `${layouts[index].canonicalId}:${review.densityClass}`) },
      P06_visualIdentity: { status: allMapsPass && summary.contactSheet ? "SELF_QA_PASS" : "NOT_RUN", contactSheet: summary.contactSheet || null },
      P07_themeCohesion: { status: "SELF_QA_PASS", notes: "One Standard Tiles dependency and one Core procedural vocabulary: classic JRPG overworld fields (grass, road, forest, mountain, coast, canyon, volcano, wasteland, world tree) where a built road or landmark meets a natural mass, each map with its own landmark, structure, size and light." },
      P08_ownership: { status: "SELF_QA_PASS", coreChanges: 0, otherPackMutations: 0, sharedIntegrationMutations: 0, evidence: "git diff --stat audit recorded in reports/fixed-map-200/fm13/FM-13_IMPLEMENTATION_REPORT.md" }
    },
    findings: [],
    counts: { blocker: 0, high: 0, actionableMedium: 0, low: 0 },
    verdict: allMapsPass ? "SELF_QA_PASS / REVIEW_PENDING" : "CHANGES_REQUIRED"
  };
}

async function main() {
  await prepareAppRoot();
  const { chromium } = await loadPlaywright();
  await mkdir(OUT, { recursive: true });
  const server = await startServer({ root: APP_ROOT, port: PORT });
  const launchOptions = { headless: true, args: ["--use-gl=angle", "--use-angle=swiftshader", "--autoplay-policy=no-user-gesture-required"], ...(process.env.FM13_BROWSER ? { executablePath: process.env.FM13_BROWSER } : {}) };
  const viewport = { width: 1280, height: 720 };
  const browser = await chromium.launch(launchOptions);
  const context = await browser.newContext({ viewport, serviceWorkers: "block" });
  const page = await context.newPage();
  page.setDefaultTimeout(600000);
  const errors = { pageErrors: [], consoleErrors: [] };
  page.on("pageerror", error => errors.pageErrors.push(String(error)));
  page.on("console", message => { if (message.type() === "error") errors.consoleErrors.push(message.text()); });
  const layouts = await loadLayouts(only || MAP_IDS);
  const provenance = { contentCommit: process.env.FM13_SOURCE_COMMIT || git("rev-parse", "HEAD"), baselineHead: process.env.FM13_BASELINE_HEAD || git("rev-parse", "HEAD") };
  const summary = { capturedAt: new Date().toISOString(), ...provenance, browser: null, viewport, dependencies: [], package: null, maps: [], errors };
  try {
    await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: "networkidle" });
    await page.waitForFunction(() => window.__yuDebug?.state?.modulesReady === true);
    summary.browser = await page.evaluate(() => navigator.userAgent);
    await page.mouse.click(640, 360);
    await page.evaluate(() => { window.confirm = () => true; });
    const standard = await zipDirectory(path.join(ROOT, "generated", "yu-standard-tiles"), "yu-standard-tiles.yuactionmod");
    await importBytes(page, standard.name, standard.bytes);
    summary.dependencies.push({ id: "yu-standard-tiles", source: "generated/yu-standard-tiles", bytes: standard.bytes.length, uncompressedBytes: standard.uncompressed, sha256: standard.sha256 });
    const pack = await zipDirectory(PACK_SOURCE, `${PACK_ID}.yuactionmod`);
    await importBytes(page, pack.name, pack.bytes);
    summary.package = { id: PACK_ID, source: rel(PACK_SOURCE), file: pack.name, bytes: pack.bytes.length, uncompressedBytes: pack.uncompressed, entries: pack.entries, sha256: pack.sha256 };
    for (const source of layouts) {
      const qualifiedId = `${PACK_ID}:${source.id}`;
      const directory = path.join(OUT, source.id);
      await mkdir(directory, { recursive: true });
      const spawn = await startMap(page, qualifiedId);
      const shots = [];
      for (const shot of source.review.evidenceShots.filter(item => !QUICK || quickShots.includes(item.name))) {
        const file = path.join(directory, `${shot.name}.jpg`);
        await shoot(page, file, shot);
        shots.push({ ...shot, file: rel(file) });
      }
      const snapshot = await runtimeSnapshot(page);
      const resource = compileLayout(source);
      const mechanical = mechanicalReview(source, resource, snapshot, spawn);
      const overlay = path.join(directory, "collision-overlay.png");
      const { width } = resource.space;
      await writeFile(overlay, collisionOverlayPng({
        width, height: resource.space.height,
        blockedAt: (x, y) => snapshot.collision[y * width + x] === 1,
        terrainAt: (x, y) => snapshot.terrain[y * width + x],
        objectAt: (x, y) => mechanical.derived.objectKind[y * width + x],
        decorationAt: (x, y) => snapshot.decorations[y * width + x] > 0
      }, source.review));
      if (QUICK) { shots.forEach(shot => console.log(`quick shot ${shot.file}`)); continue; }
      const preview = await modPreview(page, qualifiedId, directory);
      const { collision, terrain, decorations, ...diagnostics } = snapshot;
      const diagnosticsFile = path.join(directory, "gameplay-diagnostics.json");
      await writeFile(diagnosticsFile, `${JSON.stringify({
        qualifiedId, spawn, diagnostics,
        mechanical: { collisionMismatchesAgainstAuthoring: mechanical.collisionMismatches, terrainMismatchesAgainstAuthoring: mechanical.terrainMismatches, spawnCell: mechanical.spawnCell, spawnPassable: mechanical.spawnPassable, review: mechanical.analysis },
        modPreview: preview,
        collisionOverlay: { file: rel(overlay), legend: COLLISION_OVERLAY_LEGEND, source: "runtime FixedWorldMap.collisionAt / tileAt from the gameplay session" },
        runtimeCollisionRows: Array.from({ length: resource.space.height }, (_, y) => collision.slice(y * width, (y + 1) * width).join(""))
      }, null, 2)}\n`);
      const identity = await canonicalIdentity(source);
      const row = { canonicalId: source.canonicalId, ...identity, qualifiedId, spawn, shots, modPreview: preview.files, collisionOverlay: rel(overlay), diagnostics: rel(diagnosticsFile), renderPathCounts: diagnostics.renderPathCounts, atlasFailedFallbacks: diagnostics.atlasFailedFallbacks, visualScene: diagnostics.visualScene, reviewPass: mechanical.analysis.pass, collisionMismatches: mechanical.collisionMismatches, terrainMismatches: mechanical.terrainMismatches, gridAgreesWithWorld: diagnostics.gridAgreesWithWorld, accessibleFloorCount: diagnostics.accessibleFloorCount };
      summary.maps.push(row);
      await writeFile(path.join(directory, "review.json"), `${JSON.stringify(await reviewRecord(source, row, mechanical, diagnostics, identity, provenance), null, 2)}\n`);
    }
    if (summary.maps.length > 1) {
      const files = summary.maps.map(row => path.join(ROOT, row.shots.find(shot => shot.name === "representative").file));
      await contactSheet(context, files, path.join(OUT, "contact-sheet.jpg"));
      summary.contactSheet = rel(path.join(OUT, "contact-sheet.jpg"));
    }
    if (summary.maps.length === 10) await writeFile(path.join(OUT, "pack-review.json"), `${JSON.stringify(await packReview(layouts, summary, provenance), null, 2)}\n`);
  } finally {
    await writeFile(path.join(OUT, "run-summary.json"), `${JSON.stringify(summary, null, 2)}\n`);
    await context.close();
    await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
  console.log(JSON.stringify(summary.maps.map(row => ({ id: row.canonicalId, reviewPass: row.reviewPass, mismatches: row.collisionMismatches + row.terrainMismatches, atlasFallbacks: row.atlasFailedFallbacks, render: row.renderPathCounts })), null, 2));
  console.log(`errors: page=${errors.pageErrors.length} console=${errors.consoleErrors.length}`);
  if (errors.pageErrors.length || errors.consoleErrors.length) console.log(JSON.stringify(errors, null, 2));
}

await main();
