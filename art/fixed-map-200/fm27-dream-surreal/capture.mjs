// FM-27 browser evidence capture.
//
//   node art/fixed-map-200/fm27-dream-surreal/capture.mjs
//   FM27_ONLY=fm27-01,fm27-02 FM27_QUICK=1 node ...   preview a few maps (screenshots only)
//   FM27_SHOTS=representative,spawn ...                restrict to some named shots
//   FM27_RECORDS_ONLY=1 node ...                       rewrite review records from run-summary.json
//
// Three kinds of evidence are produced and must not be confused:
//   navigation  (navigation-N-*.jpg) real keyboard movement, real collision, real camera, natural
//               zoom, starting on the authored spawn and following the designed entry -> landmark
//               route; nothing is teleported. Enemies are REMOVED for capture (state.enemies = []
//               every step) so that the walk is not interrupted, so these are not full-gameplay frames.
//   framing     (representative / overview / ... .jpg, MOD Preview) deliberately changed zoom and
//               composition for art direction; enemies removed; presentation evidence only. Frames
//               named wide-* use zoom < 1, which the player cannot reproduce.
//   mechanical  (gameplay-diagnostics.json, collision-overlay.png) numbers taken from the runtime.
//
// Serves the app with the repository's own production development server (server.mjs), which refuses to
// start when the shared runtime release metadata is stale; FM27_STATIC_SERVER=1 falls back to the static
// server with the same /__runtime contract and records that it did. Imports the real dependency (Standard
// Tiles) and the FM-27 package built from generated/, starts every fixed-tile map in normal gameplay and
// records everything under reports/fixed-map-200/fm27/. Nothing under src/ or any shared tool is modified; the app is only
// driven through its debug API.
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { auditOwnership } from "./ownership-audit.mjs";
import { BROWSER, LAUNCH_ARGS, importBytes, rel, sha256, startServer as startStaticServer, zipDirectory } from "../../../tools/fixed-map-200/fm16/browser-harness.mjs";
import { startServer as startProductionServer } from "../../../server.mjs";
import { PACK_DIR, PACK_ID, ROOT, LAYOUTS, loadLayouts } from "./build.mjs";
import { compileLayout, derivedCollision } from "../../../tools/fixed-map-200/layout-compiler.mjs";
import { analyzeReview, collisionOverlayPng, COLLISION_OVERLAY_LEGEND } from "../../../tools/fixed-map-200/map-qa.mjs";
import { SHOTS } from "./design/shots.mjs";
import { PACK_NOTES } from "./design/selfqa.mjs";

const DEPENDENCIES = [["generated/yu-standard-tiles", "yu-standard-tiles"]];

const EVIDENCE_CLASSES = Object.freeze({
  navigation: {
    files: "navigation-N-{spawn,route-1,route-2,landmark}.jpg",
    input: "keyboard events through the normal movement and collision code; the hero is never placed",
    camera: "the game's own follow camera",
    zoom: "natural (the in-game default; never changed by the tool)",
    enemies: "removed for capture (state.enemies = [] every step); not a full-gameplay frame",
    proves: "the designed entry -> landmark route is walkable from the authored spawn and what the player sees along it"
  },
  framing: {
    files: "representative / wide-representative / overview / per-place .jpg, mod-preview*.jpg, contact-sheet*.jpg",
    zoom: "representative / secondary frames use the default camera; wide-* and overview frames use zoom < 1 and are labelled as such",
    enemies: "removed for capture",
    proves: "art direction and landmark composition only; not gameplay evidence"
  },
  mechanical: {
    files: "gameplay-diagnostics.json, collision-overlay.png",
    proves: "runtime collision / terrain agree with the authored derived collision; render path counts; anchors and routes"
  }
});

const OUT = process.env.FM27_EVIDENCE_OUTPUT ? path.resolve(ROOT, process.env.FM27_EVIDENCE_OUTPUT) : path.join(ROOT, "reports", "fixed-map-200", "fm27");
const PORT = Number(process.env.PORT || 4227);
const QUICK = Boolean(process.env.FM27_QUICK);
const require = createRequire(process.env.PLAYWRIGHT_RESOLVE_FROM || "/opt/node-tools/node_modules/");
const { chromium } = require("playwright");

// Route-following walk: shortest legs between consecutive designed waypoints.
function planRouteWalk(grid, waypoints) {
  const cells = [];
  for (let index = 1; index < waypoints.length; index++) {
    const leg = planWalk(grid, waypoints[index - 1], waypoints[index]);
    if (!leg) throw new Error(`no walkable leg ${waypoints[index - 1]} -> ${waypoints[index]}`);
    cells.push(...(cells.length ? leg.slice(1) : leg));
  }
  return cells;
}

// entry -> primaryLandmarkAccess through the protected routes (BFS over the route graph).
function journeyWaypoints(review) {
  const edges = review.protectedRoutes.filter(route => route.waypoints?.length > 1);
  const queue = [{ node: "entry", chain: [] }];
  const seen = new Set(["entry"]);
  while (queue.length) {
    const { node, chain } = queue.shift();
    if (node === "primaryLandmarkAccess") return chain.flatMap((route, i) => (i ? route.waypoints.slice(1) : route.waypoints));
    for (const route of edges.filter(item => item.from === node && !seen.has(item.to))) {
      seen.add(route.to);
      queue.push({ node: route.to, chain: [...chain, route] });
    }
  }
  throw new Error("no protected route chain from entry to primaryLandmarkAccess");
}

function landmarkBounds(review) {
  const points = review.primaryLandmark.cells;
  const xs = points.map(point => point[0]), ys = points.map(point => point[1]);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs) + 1, y1: Math.max(...ys) + 1 };
}

// Fraction (0..1) of the landmark bounding box inside the current camera view.
async function landmarkVisibility(page, bounds) {
  return page.evaluate(({ bounds }) => {
    const { camera, map } = window.__yuDebug.state;
    const tile = 48 * camera.zoom;
    const halfW = 1280 / tile / 2, halfH = 720 / tile / 2;
    const view = { x0: camera.x - halfW, x1: camera.x + halfW, y0: camera.y - halfH, y1: camera.y + halfH };
    const width = Math.max(0, Math.min(bounds.x1, view.x1) - Math.max(bounds.x0, view.x0));
    const height = Math.max(0, Math.min(bounds.y1, view.y1) - Math.max(bounds.y0, view.y0));
    return {
      zoom: Number(camera.zoom.toFixed(3)),
      viewTiles: [Number((halfW * 2).toFixed(1)), Number((halfH * 2).toFixed(1))],
      landmarkVisibleFraction: Number((width * height / ((bounds.x1 - bounds.x0) * (bounds.y1 - bounds.y0))).toFixed(3)),
      camera: [Number(camera.x.toFixed(2)), Number(camera.y.toFixed(2))],
      mapSize: [map.width, map.height]
    };
  }, { bounds });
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

// Evidence framing. The game's camera follows the player every frame, so a screenshot cannot place
// the camera independently of the player without changing the runtime. A shot therefore names a cell
// the hero can stand on: it must be open floor on the runtime collision grid and reachable from the
// gameplay spawn; the hero is then really walked there with keyboard input through the normal
// movement and collision code, and the camera settles by its own follow logic.
const STEPS4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

function planWalk({ collision, width, height }, from, to) {
  const blocked = (x, y) => x < 0 || y < 0 || x >= width || y >= height || collision[y * width + x] === 1;
  if (blocked(...from) || blocked(...to)) return null;
  // Dijkstra preferring cells away from walls so the hero does not scrape along them.
  const near = (x, y) => STEPS4.some(([dx, dy]) => blocked(x + dx, y + dy)) ? 2.5 : 0;
  const cost = new Float64Array(width * height).fill(Infinity);
  const previous = new Int32Array(width * height).fill(-1);
  const start = from[1] * width + from[0], goal = to[1] * width + to[0];
  cost[start] = 0;
  const open = [[0, start]];
  while (open.length) {
    let best = 0;
    for (let i = 1; i < open.length; i++) if (open[i][0] < open[best][0]) best = i;
    const [value, cell] = open.splice(best, 1)[0];
    if (value > cost[cell]) continue;
    if (cell === goal) break;
    const x = cell % width, y = Math.floor(cell / width);
    for (const [dx, dy] of STEPS4) {
      const nx = x + dx, ny = y + dy;
      if (blocked(nx, ny)) continue;
      const next = ny * width + nx;
      const step = value + 1 + near(nx, ny);
      if (step < cost[next]) { cost[next] = step; previous[next] = cell; open.push([step, next]); }
    }
  }
  if (previous[goal] === -1 && start !== goal) return null;
  const cells = [];
  for (let cell = goal; cell !== -1; cell = previous[cell]) cells.push([cell % width, Math.floor(cell / width)]);
  return cells.reverse();
}

function reachableFrom({ collision, width, height }, from) {
  const seen = new Uint8Array(width * height);
  const queue = [from[1] * width + from[0]];
  seen[queue[0]] = 1;
  for (let cursor = 0; cursor < queue.length; cursor++) {
    const x = queue[cursor] % width, y = Math.floor(queue[cursor] / width);
    for (const [dx, dy] of STEPS4) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height || collision[ny * width + nx] === 1 || seen[ny * width + nx]) continue;
      seen[ny * width + nx] = 1;
      queue.push(ny * width + nx);
    }
  }
  return seen;
}

// Design iteration only: move an ad-hoc camera cell to the nearest open cell reachable from the spawn.
function snapToOpen(grid, spawn, x, y) {
  const reach = reachableFrom(grid, [Math.floor(spawn.x), Math.floor(spawn.y)]);
  let best = null;
  for (let cy = 0; cy < grid.height; cy++) for (let cx = 0; cx < grid.width; cx++) {
    if (!reach[cy * grid.width + cx]) continue;
    const d = Math.hypot(cx + 0.5 - x, cy + 0.5 - y);
    if (!best || d < best.d) best = { d, x: cx + 0.5, y: cy + 0.5 };
  }
  return best;
}

async function walkTo(page, cells) {
  return page.evaluate(cells => {
    const state = window.__yuDebug.state;
    const held = new Set();
    const hold = (code, on) => {
      if (on && !held.has(code)) { window.dispatchEvent(new KeyboardEvent("keydown", { code })); held.add(code); }
      else if (!on && held.has(code)) { window.dispatchEvent(new KeyboardEvent("keyup", { code })); held.delete(code); }
    };
    let steps = 0, stuck = 0, failed = null;
    outer: for (let index = 1; index < cells.length; index++) {
      const last = index === cells.length - 1;
      const tx = cells[index][0] + 0.5, ty = cells[index][1] + 0.5;
      for (let guard = 0; guard < 900; guard++) {
        const dx = tx - state.player.x, dy = ty - state.player.y;
        if (Math.hypot(dx, dy) < (last ? 0.12 : 0.3)) continue outer;
        const dead = last ? 0.06 : 0.14;
        hold("KeyD", dx > dead); hold("KeyA", dx < -dead); hold("KeyS", dy > dead); hold("KeyW", dy < -dead);
        const bx = state.player.x, by = state.player.y;
        state.enemies = [];
        window.advanceTime(last ? 16 : 33);
        steps++;
        if (Math.hypot(state.player.x - bx, state.player.y - by) < 0.0005) { if (++stuck > 12) { failed = { cell: cells[index], player: [state.player.x, state.player.y] }; break outer; } } else stuck = 0;
      }
      failed = { cell: cells[index], player: [state.player.x, state.player.y], reason: "guard" };
      break;
    }
    for (const code of [...held]) hold(code, false);
    return { ok: !failed, failed, steps, player: [Number(state.player.x.toFixed(2)), Number(state.player.y.toFixed(2))] };
  }, cells);
}

// The player can only zoom the scene camera between 1 and 2 (src/main.js GAMEPAD_SCENE_ZOOM_MIN/MAX) and
// the default is 1..1.35. A shot with no `zoom` keeps the game's default camera; zoom < 1 is a "wide"
// evidence view that the player cannot reproduce and is labelled as such in every record.
async function shoot(page, file, { x, y, zoom }, context) {
  const { grid, spawn } = context;
  const target = [Math.floor(x), Math.floor(y)];
  const index = target[1] * grid.width + target[0];
  if (grid.collision[index] === 1) throw new Error(`${file}: stand cell ${target} is blocked on the runtime collision grid`);
  if (!reachableFrom(grid, [Math.floor(spawn.x), Math.floor(spawn.y)])[index]) throw new Error(`${file}: stand cell ${target} is not reachable from the spawn`);
  const here = await page.evaluate(() => [Math.floor(window.__yuDebug.state.player.x), Math.floor(window.__yuDebug.state.player.y)]);
  const route = planWalk(grid, here, target);
  if (!route) throw new Error(`${file}: no walkable path ${here} -> ${target}`);
  const walk = route.length > 1 ? await walkTo(page, route) : { ok: true, steps: 0 };
  if (!walk.ok) throw new Error(`${file}: the hero could not walk ${here} -> ${target}: ${JSON.stringify(walk.failed)}`);
  await page.evaluate(({ zoom }) => {
    const state = window.__yuDebug.state;
    state.enemies = [];
    if (state.stairs) state.stairs.active = false;
    if (zoom) state.camera.zoom = zoom;
    for (let frame = 0; frame < 70; frame++) window.advanceTime(16);
  }, { zoom });
  await page.locator("#game").screenshot({ path: file, type: "jpeg", quality: 84 });
  const final = await page.evaluate(() => ({ player: [window.__yuDebug.state.player.x, window.__yuDebug.state.player.y], camera: [window.__yuDebug.state.camera.x, window.__yuDebug.state.camera.y], zoom: window.__yuDebug.state.camera.zoom }));
  return { zoomUsed: Number(final.zoom.toFixed(3)), normalPlayRange: final.zoom >= 1 && final.zoom <= 2, movement: { mode: "keyboard-walk", from: here, to: target, pathCells: route.length, steps: walk.steps, finalPlayer: final.player.map(value => Number(value.toFixed(2))), finalCamera: final.camera.map(value => Number(value.toFixed(2))) } };
}

// Natural-zoom evidence: the camera zoom is never touched; the hero is only walked.
async function settleNatural(page) {
  await page.evaluate(() => {
    const state = window.__yuDebug.state;
    state.enemies = [];
    if (state.stairs) state.stairs.active = false;
    for (let frame = 0; frame < 70; frame++) window.advanceTime(16);
  });
}

async function gameplayJourney(page, directory, source, grid, spawn) {
  const bounds = landmarkBounds(source.review);
  const waypoints = journeyWaypoints(source.review);
  const route = planRouteWalk(grid, [[Math.floor(spawn.x), Math.floor(spawn.y)], ...waypoints.slice(1)]);
  const total = route.length;
  const stops = [
    { name: "spawn", index: 0, note: "Authored spawn, natural zoom, straight after Start." },
    { name: "route-1", index: Math.round(total * 0.34), note: "A third of the way along the designed entry -> landmark route." },
    { name: "route-2", index: Math.round(total * 0.67), note: "Two thirds of the way along the designed route." },
    { name: "landmark", index: total - 1, note: "At the primaryLandmarkAccess anchor, natural zoom: approach to the Primary Landmark." }
  ];
  const shots = [];
  let at = 0;
  for (const [order, stop] of stops.entries()) {
    let walk = { ok: true, steps: 0 };
    if (stop.index > at) {
      walk = await walkTo(page, route.slice(at, stop.index + 1));
      if (!walk.ok) throw new Error(`${source.id} ${stop.name}: walk failed ${JSON.stringify(walk.failed)}`);
      at = stop.index;
    }
    await settleNatural(page);
    const file = path.join(directory, `navigation-${order + 1}-${stop.name}.jpg`);
    await page.locator("#game").screenshot({ path: file, type: "jpeg", quality: 84 });
    const visibility = await landmarkVisibility(page, bounds);
    const player = await page.evaluate(() => [window.__yuDebug.state.player.x, window.__yuDebug.state.player.y].map(value => Number(value.toFixed(2))));
    shots.push({
      name: stop.name, kind: "navigation", evidenceClass: "navigation", conditions: { input: "keyboard walk", zoom: "natural", enemies: "removed for capture" }, file: rel(file), note: stop.note,
      movement: { mode: "keyboard-walk", routeCell: route[stop.index], routeCells: total, steps: walk.steps, finalPlayer: player },
      view: visibility
    });
  }
  return { shots, routeLength: total, landmark: bounds };
}

async function runtimeSnapshot(page) {
  return page.evaluate(() => {
    const state = window.__yuDebug.state;
    const world = state.map.worldMap;
    const { width, height } = state.map;
    const collision = [], terrain = [], objects = [], decorations = [];
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const tile = world.tileAt(x, y);
      collision.push(world.collisionAt(x, y) ? 1 : 0);
      terrain.push(tile.terrainKind);
      objects.push(tile.objectId || null);
      decorations.push((tile.decorationIds || []).length);
    }
    const text = JSON.parse(window.render_game_to_text());
    return {
      generationType: state.map.generationType,
      dimensions: { width, height, originX: state.map.originX, originY: state.map.originY },
      fixedTile: Boolean(world.fixedTile),
      overlayAnchors: world.fixedTileOverlayIndex?.anchors?.size ?? null,
      accessibleFloorCount: state.map.accessibleFloorCount,
      gridAgreesWithWorld: state.map.grid.every((row, y) => row.every((value, x) => Boolean(value) === Boolean(world.collisionAt(x, y)))),
      visualScene: text.map?.mod3VisualScene || null,
      visualReady: text.map?.mod3VisualReady || false,
      activeScenes: text.map?.mod3ActiveScenes || [],
      audioScene: state.map.mod3?.audioScene || null,
      audioRuntime: text.map?.mod3Audio || null,
      renderPathCounts: state.map.visualResolver?.diagnosticsSnapshot?.()?.renderPathCounts || null,
      atlasFailedFallbacks: state.map.visualResolver?.diagnosticsSnapshot?.()?.atlasFailedFallbacks ?? null,
      collision, terrain, objects, decorations
    };
  });
}

async function modPreview(page, packId, qualifiedId, directory) {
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
  }, { packId, qualifiedId });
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
  await snap(page, preview);
  await page.evaluate(() => { window.__yuDebug.state.sandbox.showCollision = true; window.advanceTime(200); });
  const previewCollision = path.join(directory, "mod-preview-collision.jpg");
  await snap(page, previewCollision);
  const state = await page.evaluate(() => ({ preview: window.__yuDebug.getMod3PreviewState(), size: { width: window.__yuDebug.state.sandbox.map.width, height: window.__yuDebug.state.sandbox.map.height } }));
  await page.evaluate(() => { window.__yuDebug.state.sandbox.showCollision = false; });
  return { target: selected, ...state, files: [rel(preview), rel(previewCollision)] };
}

// Element screenshots wait for the canvas to be "stable" across animation frames, which a software-GL frame of a
// light-heavy map can starve; fall back to a clip of the canvas rectangle (no stability wait).
async function snap(page, file) {
  try { await page.locator("#game").screenshot({ path: file, type: "jpeg", quality: 84, timeout: 45000 }); }
  catch {
    const box = await page.locator("#game").boundingBox();
    await page.screenshot({ path: file, type: "jpeg", quality: 84, clip: box, timeout: 120000 });
  }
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
  return { analysis, collisionMismatches, terrainMismatches, spawnCell, spawnPassable: !blockedAt(...spawnCell) };
}

// Representative screenshots side by side (V07 / P06 evidence): 5 columns x 2 rows.
async function contactSheet(context, files, labels, target) {
  const images = await Promise.all(files.map(async file => `data:image/jpeg;base64,${(await readFile(file)).toString("base64")}`));
  const columns = Math.min(5, images.length), rows = Math.ceil(images.length / columns);
  const sheet = await context.newPage();
  try {
    await sheet.setViewportSize({ width: 448 * columns + 8 * (columns - 1), height: 276 * rows + 8 * (rows - 1) });
    await sheet.setContent(`<html><body style="margin:0;background:#fff;display:grid;grid-template-columns:repeat(${columns},448px);gap:8px">${images.map((src, index) => `<div style="position:relative"><img src="${src}" width="448" height="252" style="display:block"><div style="font:12px sans-serif;padding:2px 4px;background:#222;color:#fff">${labels[index]}</div></div>`).join("")}</body></html>`);
    await sheet.evaluate(() => Promise.all([...document.images].map(image => image.decode().catch(() => null))));
    await sheet.screenshot({ path: target, type: "jpeg", quality: 86 });
  } finally {
    await sheet.close();
  }
}

// One row per map: spawn -> route -> route -> landmark at natural zoom.
async function journeySheet(context, summary, target) {
  const names = ["spawn", "route-1", "route-2", "landmark"];
  const cells = await Promise.all(summary.maps.flatMap(row => names.map(async name => {
    const shot = row.shots.find(item => item.name === name);
    return shot ? `data:image/jpeg;base64,${(await readFile(path.join(ROOT, shot.file))).toString("base64")}` : "";
  })));
  const sheet = await context.newPage();
  try {
    await sheet.setViewportSize({ width: 4 * 384 + 3 * 6, height: summary.maps.length * 216 + (summary.maps.length - 1) * 6 });
    await sheet.setContent(`<html><body style="margin:0;background:#fff;display:grid;grid-template-columns:repeat(4,384px);gap:6px">${cells.map((src, index) => `<div style="position:relative">${src ? `<img src="${src}" width="384" height="216" style="display:block">` : ""}<div style="position:absolute;left:0;top:0;font:11px sans-serif;padding:1px 4px;background:#222c;color:#fff">${summary.maps[Math.floor(index / 4)].canonicalId} ${names[index % 4]}</div></div>`).join("")}</body></html>`);
    await sheet.evaluate(() => Promise.all([...document.images].map(image => image.decode().catch(() => null))));
    await sheet.screenshot({ path: target, type: "jpeg", quality: 84 });
  } finally {
    await sheet.close();
  }
}

const git = (...args) => execFileSync("git", args, { cwd: ROOT, encoding: "utf8" }).trim();

async function layoutHash(layouts) {
  return sha256(Buffer.from(JSON.stringify(await Promise.all(layouts.map(async source => [source.id, sha256(await readFile(path.join(LAYOUTS, `${source.id}.layout.json`)))])))));
}

// Per-map review.json (QA contract section 16) and the pack-review.json (section 17), filled from the
// machine evidence of this run. Visual statuses are the author's self-QA; an independent review is
// still required before the Gate can be called complete.
async function writeRecords({ layouts, summary, pack }) {
  const template = JSON.parse(await readFile(path.join(ROOT, "examples", "fixed-map-200-review-template.json"), "utf8"));
  const packTemplate = JSON.parse(await readFile(path.join(ROOT, "examples", "fixed-map-200-pack-review-template.json"), "utf8"));
  const pass = condition => (condition ? "PASS" : "FAIL");
  const sourceHash = await layoutHash(layouts);
  summary.baselineHead = git("rev-parse", "HEAD");
  summary.sourceTreeHash = sourceHash;
  summary.packSha256 = pack.sha256;
  const maps = [];
  for (const row of summary.maps) {
    const source = layouts.find(layout => `${PACK_ID}:${layout.id}` === row.qualifiedId);
    const diagnosticsJson = JSON.parse(await readFile(path.join(ROOT, row.diagnostics), "utf8"));
    const { diagnostics, mechanical } = diagnosticsJson;
    const analysis = mechanical.review;
    const review = source.review;
    const shot = name => row.shots.find(item => item.name === name)?.file || null;
    const record = {
      ...template,
      gate: "FM-27",
      map: {
        ...template.map,
        canonicalAuthoringId: source.canonicalId, runtimePackId: PACK_ID, runtimeLocalId: source.id, qualifiedRuntimeId: row.qualifiedId,
        displayName: source.name, canonicalDisplayName: `${source.canonicalId} — ${source.name}`, sourceCommit: summary.baselineHead, sourceTreeHash: sourceHash
      },
      intent: { sizeTier: review.sizeTier, spatialStructure: review.spatialStructure, densityClass: review.densityClass, primaryLandmark: review.primaryLandmark, themeStatement: review.themeStatement },
      anchors: {
        entry: review.anchors.entry, primaryLandmarkAccess: review.anchors.primaryLandmarkAccess, exit: review.anchors.exit, exits: review.anchors.exits || [],
        secondaryLandmarks: review.anchors.secondaryLandmarks, activityZones: review.anchors.activityZones, quietZones: review.anchors.quietZones,
        runtimeSpawn: { cell: mechanical.spawnCell, passable: mechanical.spawnPassable, authored: true, matchesEntryAnchor: mechanical.spawnCell[0] === review.anchors.entry.x && mechanical.spawnCell[1] === review.anchors.entry.y, note: "fixed-tile v1.1 authored spawn (Amendment A1): gameplay starts on the entry anchor" }
      },
      protectedRoutes: review.protectedRoutes.map(route => ({ ...route, analysis: analysis.routes.find(item => item.id === route.id) })),
      mechanical: {
        M01_packageLoad: { status: "PASS", evidence: "MOD 3.0 import in the browser session and art/fixed-map-200/fm27-dream-surreal/qa.mjs" },
        M02_assetIntegrity: { status: pass((diagnostics.renderPathCounts?.atlas || 0) > 0 && !diagnostics.atlasFailedFallbacks), evidence: "qa.mjs (M02) and the gameplay session", bindingAndDependencyReport: { renderPathCounts: diagnostics.renderPathCounts, atlasFailedFallbacks: diagnostics.atlasFailedFallbacks } },
        M03_dimensionAgreement: { status: pass(diagnostics.dimensions.width === source.terrain[0].length && diagnostics.dimensions.height === source.terrain.length), evidence: "qa.mjs (M03)", cellArrayLengthAndFootprintReport: diagnostics.dimensions },
        M04_runtimeIdentity: { status: pass(diagnostics.generationType?.id === row.qualifiedId), evidence: "qa.mjs (M01/M04)" },
        M05_fixedWorldMaterialization: { status: pass(diagnostics.fixedTile), evidence: "createFixedWorld(..., { validate: true }) in qa.mjs; gameplay session", renderPath: "fixed-tile terrain + Core semantic overlay" },
        M06_accessibleRegion: { status: pass(diagnostics.accessibleFloorCount > 0 && diagnostics.accessibleFloorCount === analysis.largestComponentSize), accessibleCells: diagnostics.accessibleFloorCount, evidence: row.diagnostics },
        M07_requiredAnchorValidity: { status: pass(analysis.anchors.every(item => item.inBounds && item.passable)), evidence: row.diagnostics },
        M08_requiredConnectivity: { status: pass(analysis.connections.every(item => item.connected)), evidence: row.diagnostics },
        M09_noUnintendedEnclosure: { status: pass(analysis.unintendedEnclosedCells.length === 0 && analysis.components === 1), evidence: row.diagnostics },
        M10_collisionVisualAgreement: { status: pass(row.collisionMismatches === 0 && row.terrainMismatches === 0 && diagnostics.gridAgreesWithWorld), evidence: row.diagnostics, derivedCollisionOverlay: row.collisionOverlay }
      },
      visual: review.visualSelfQa,
      evidence: {
        evidenceClasses: EVIDENCE_CLASSES,
        spawnScreenshot: shot("spawn"), routeScreenshots: [shot("route-1"), shot("route-2")], landmarkApproachScreenshot: shot("landmark"),
        landmarkVisibleAtSpawn: row.shots.find(item => item.name === "spawn")?.view?.landmarkVisibleFraction ?? null,
        representativeScreenshot: shot("representative"), wideScreenshots: row.shots.filter(item => item.name.startsWith("wide")).map(item => item.file),
        collisionOverlay: row.collisionOverlay, layerPreview: row.modPreview[1] || null, fullMapOverview: row.modPreview[0] || shot("overview"),
        notes: row.shots.map(item => item.kind === "navigation"
          ? `${item.file}: [navigation evidence, natural zoom ${item.view.zoom}, enemies removed for capture] ${item.note} (keyboard walk, ${item.movement.steps} steps this leg; landmark in view ${Math.round(item.view.landmarkVisibleFraction * 100)}%)`
          : `${item.file}: [framing evidence, zoom ${item.zoomUsed}${item.normalPlayRange ? "" : ", outside the player's 1..2 range"}, enemies removed for capture] ${item.note} (hero walked to cell ${item.movement.to} by keyboard in ${item.movement.steps} steps; camera followed the hero)`)
      },
      findings: [],
      verdict: "SELF_QA_PASS / REVIEW_PENDING"
    };
    await writeFile(path.join(OUT, source.id, "review.json"), `${JSON.stringify(record, null, 2)}\n`);
    maps.push({ id: source.canonicalId, qualifiedRuntimeId: row.qualifiedId, review: rel(path.join(OUT, source.id, "review.json")), sizeTier: review.sizeTier, size: `${diagnostics.dimensions.width}x${diagnostics.dimensions.height}`, spatialStructure: review.spatialStructure, densityClass: review.densityClass, primaryLandmark: review.primaryLandmark.description, mechanicalPass: Object.values(record.mechanical).every(item => item.status === "PASS") });
  }
  // P08 is computed from the real Git difference (see ownership-audit.mjs); it is never a constant.
  const ownership = auditOwnership({ root: ROOT });
  const tiers = [...new Set(maps.map(item => item.sizeTier))], structures = [...new Set(maps.flatMap(item => item.spatialStructure))], densities = [...new Set(maps.map(item => item.densityClass))];
  const packRecord = {
    ...packTemplate,
    pack: { gate: "FM-27", canonicalPackId: "FM27", runtimePackId: PACK_ID, sourceCommit: summary.baselineHead, sourceTreeHash: sourceHash, expectedMapCount: 10 },
    maps,
    evidenceClasses: EVIDENCE_CLASSES,
    deliveryMetrics: { compressedPackBytes: summary.pack.bytes, uncompressedPackBytes: null, sharedAssetDependencyBytes: null, measurementDevice: null, measurementEvidence: "stored (uncompressed) ZIP of generated/fixed-map-200/fixed-map-200-fm27; no Android measurement taken (FM-07R pending)" },
    checks: {
      P01_count: { status: pass(maps.length === 10), actual: maps.length, expected: 10 },
      P02_sizeVariety: { status: pass(tiers.length >= 2), sizeTiers: tiers },
      P03_spatialVariety: { status: pass(structures.length >= 3), structures },
      P04_landmarkVariety: { status: pass(new Set(maps.map(item => item.primaryLandmark)).size === 10), notes: PACK_NOTES.landmarks },
      P05_densityVariety: { status: pass(densities.includes("low") && densities.includes("high")), densityClasses: densities },
      P06_visualIdentity: { status: "SELF_QA_PASS", contactSheet: rel(path.join(OUT, "contact-sheet.jpg")), contactSheetWide: rel(path.join(OUT, "contact-sheet-wide.jpg")), contactSheetSpawn: rel(path.join(OUT, "contact-sheet-spawn.jpg")), journeySheet: rel(path.join(OUT, "journey-sheet.jpg")), notes: PACK_NOTES.identity },
      P07_themeCohesion: { status: "SELF_QA_PASS", notes: PACK_NOTES.cohesion },
      P08_ownership: ownership
    },
    findings: PACK_NOTES.residual,
    counts: { blocker: 0, high: 0, actionableMedium: 0, low: PACK_NOTES.residual.length },
    verdict: ownership.status === "FAIL" ? "FAIL (ownership)" : "SELF_QA_PASS / REVIEW_PENDING"
  };
  await writeFile(path.join(OUT, "pack-review.json"), `${JSON.stringify(packRecord, null, 2)}\n`);
}

// FM27_RECORDS_ONLY=1: rewrite review.json / pack-review.json from an existing run-summary.json
// (after a capture that already produced the screenshots), without opening the browser.
async function recordsOnly() {
  const layouts = (await loadLayouts()).map(({ source }) => source);
  const summary = JSON.parse(await readFile(path.join(OUT, "run-summary.json"), "utf8"));
  const pack = await zipDirectory(PACK_DIR, PACK_ID);
  if (summary.pack?.sha256 !== pack.sha256) throw new Error(`run-summary.json was captured from another package build (${summary.pack?.sha256} vs ${pack.sha256})`);
  await writeRecords({ layouts, summary, pack });
  await writeFile(path.join(OUT, "run-summary.json"), `${JSON.stringify(summary, null, 2)}\n`);
  console.log("records rewritten");
}

// FM27_SHEETS_ONLY=1: rebuild the contact / journey sheets from the frames of an existing run-summary.json.
async function sheetsOnly() {
  const layouts = (await loadLayouts()).map(({ source }) => source);
  const summary = JSON.parse(await readFile(path.join(OUT, "run-summary.json"), "utf8"));
  const browser = await chromium.launch({ headless: true, executablePath: BROWSER, args: LAUNCH_ARGS });
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  try {
    const sheetLabel = row => `${row.canonicalId} ${layouts.find(source => source.id === row.qualifiedId.split(":")[1]).name}`;
    const frames = name => summary.maps.map(row => path.join(ROOT, row.shots.find(shot => shot.name === name).file));
    await contactSheet(context, frames("representative"), summary.maps.map(sheetLabel), path.join(OUT, "contact-sheet.jpg"));
    await contactSheet(context, frames("wide-representative"), summary.maps.map(row => `${sheetLabel(row)} (wide, zoom < 1)`), path.join(OUT, "contact-sheet-wide.jpg"));
    await contactSheet(context, frames("spawn"), summary.maps.map(row => `${sheetLabel(row)} spawn ${row.authoredSpawn.x},${row.authoredSpawn.y}`), path.join(OUT, "contact-sheet-spawn.jpg"));
    await journeySheet(context, summary, path.join(OUT, "journey-sheet.jpg"));
  } finally { await context.close(); await browser.close(); }
  console.log("sheets rewritten");
}

async function main() {
  if (process.env.FM27_SHEETS_ONLY) return sheetsOnly();
  if (process.env.FM27_RECORDS_ONLY) return recordsOnly();
  await mkdir(OUT, { recursive: true });
  const server = process.env.FM27_STATIC_SERVER ? await startStaticServer({ root: ROOT, port: PORT }) : await startProductionServer({ root: ROOT, port: PORT });
  const launchOptions = { headless: true, executablePath: BROWSER, args: LAUNCH_ARGS };
  const viewport = { width: 1280, height: 720 };
  const browser = await chromium.launch(launchOptions);
  const context = await browser.newContext({ viewport, serviceWorkers: "block" });
  const page = await context.newPage();
  page.setDefaultTimeout(600000);
  const errors = { pageErrors: [], consoleErrors: [] };
  page.on("pageerror", error => errors.pageErrors.push(String(error)));
  page.on("console", message => { if (message.type() === "error") errors.consoleErrors.push(message.text()); });
  const only = process.env.FM27_ONLY ? process.env.FM27_ONLY.split(",") : null;
  const layouts = (await loadLayouts()).map(({ source }) => source).filter(source => !only || only.includes(source.id));
  const summary = { capturedAt: new Date().toISOString(), evidenceClasses: EVIDENCE_CLASSES, server: process.env.FM27_STATIC_SERVER ? "static fallback server (not the production server)" : "server.mjs production development server (runtime release freshness asserted at start)", browser: null, viewport, dependencies: [], pack: null, maps: [], errors };
  try {
    await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: "networkidle" });
    await page.waitForFunction(() => window.__yuDebug?.state?.modulesReady === true);
    summary.browser = await page.evaluate(() => navigator.userAgent);
    summary.runtimeBuildId = await page.evaluate(async () => (await (await fetch("/__runtime")).json()).buildId);
    await page.mouse.click(640, 360);
    await page.evaluate(() => { window.confirm = () => true; });
    for (const [relative, name] of DEPENDENCIES) {
      const zip = await zipDirectory(path.join(ROOT, relative), name);
      await importBytes(page, zip.name, zip.bytes);
      summary.dependencies.push({ source: relative, bytes: zip.bytes.length, sha256: zip.sha256 });
    }
    // MOD changes are refused while a run uses the runtime: (re)import before any map starts.
    const pack = await zipDirectory(PACK_DIR, PACK_ID);
    for (const key of await page.evaluate(id => window.__yuDebug.getMod3Packages().packages.filter(row => row.id === id).map(row => row.key), PACK_ID)) {
      await page.evaluate(key => window.__yuDebug.removeMod3(key), key);
    }
    await importBytes(page, pack.name, pack.bytes);
    summary.pack = { packId: PACK_ID, file: pack.name, bytes: pack.bytes.length, sha256: pack.sha256 };
    summary.activePackKeys = await page.evaluate(() => window.__yuDebug.getMod3Packages().activePackKeys);

    for (const source of layouts) {
      const qualifiedId = `${PACK_ID}:${source.id}`;
      const directory = path.join(OUT, source.id);
      await mkdir(directory, { recursive: true });
      const spawn = await startMap(page, qualifiedId);
      const initial = await runtimeSnapshot(page);
      const grid = { collision: initial.collision, width: initial.dimensions.width, height: initial.dimensions.height };
      const authoredSpawn = compileLayout(source).spawn;
      if (!authoredSpawn) throw new Error(`${source.id}: the layout declares no spawn`);
      const spawnExact = spawn.x === authoredSpawn.x + 0.5 && spawn.y === authoredSpawn.y + 0.5;
      if (!spawnExact) throw new Error(`${source.id}: gameplay started at ${spawn.x},${spawn.y}, authored spawn is ${authoredSpawn.x},${authoredSpawn.y}`);
      const shots = [];
      let journey = { routeLength: 0, landmark: null, shots: [] };
      if (!process.env.FM27_SHOTS || process.env.FM27_JOURNEY) { journey = await gameplayJourney(page, directory, source, grid, spawn); shots.push(...journey.shots); }
      // FM27_CAMERA="x,y,zoom;x,y,zoom" frames ad-hoc design-iteration shots (cam-1, cam-2 ...); never used for evidence.
      const adHoc = (process.env.FM27_CAMERA || "").split(";").filter(Boolean).map((text, index) => { const [cx, cy, cz] = text.split(",").map(Number); return { name: `cam-${index + 1}`, x: cx, y: cy, zoom: cz || undefined, note: "design iteration" }; });
      const requested = adHoc.length ? adHoc : (SHOTS[source.id] || [{ name: "representative", x: source.terrain[0].length / 2, y: source.terrain.length / 2, zoom: 1, note: "default" }]);
      for (const shot of requested) {
        if (process.env.FM27_SHOTS && !adHoc.length && !process.env.FM27_SHOTS.split(",").includes(shot.name)) continue;
        const file = path.join(directory, `${shot.name}.jpg`);
        if (adHoc.length) { const target = snapToOpen(grid, spawn, shot.x, shot.y); shot.x = target.x; shot.y = target.y; }
        const result = await shoot(page, file, shot, { grid, spawn });
        shots.push({ ...shot, kind: "framing", evidenceClass: "framing", conditions: { input: "keyboard walk", zoom: shot.zoom ? `changed to ${shot.zoom}` : "natural", enemies: "removed for capture" }, file: rel(file), ...result });
      }
      const snapshot = await runtimeSnapshot(page);
      const resource = compileLayout(source);
      const mechanical = mechanicalReview(source, resource, snapshot, spawn);
      const { width } = resource.space;
      const derived = derivedCollision(resource);
      const overlay = path.join(directory, "collision-overlay.png");
      await writeFile(overlay, collisionOverlayPng({
        width,
        height: resource.space.height,
        blockedAt: (x, y) => snapshot.collision[y * width + x] === 1,
        terrainAt: (x, y) => snapshot.terrain[y * width + x],
        objectAt: (x, y) => derived.objectKind[y * width + x],
        decorationAt: (x, y) => snapshot.decorations[y * width + x] > 0
      }, source.review));
      let preview = null;
      if (!QUICK) preview = await modPreview(page, PACK_ID, qualifiedId, directory);
      const { collision, terrain, objects, decorations, ...diagnostics } = snapshot;
      const diagnosticsFile = path.join(directory, "gameplay-diagnostics.json");
      await writeFile(diagnosticsFile, `${JSON.stringify({
        qualifiedId, spawn, authoredSpawn, spawnExact, journey: { routeLength: journey.routeLength, landmark: journey.landmark, stops: journey.shots }, diagnostics,
        mechanical: {
          collisionMismatchesAgainstAuthoring: mechanical.collisionMismatches,
          terrainMismatchesAgainstAuthoring: mechanical.terrainMismatches,
          spawnCell: mechanical.spawnCell,
          spawnPassable: mechanical.spawnPassable,
          review: mechanical.analysis
        },
        modPreview: preview,
        collisionOverlay: { file: rel(overlay), legend: COLLISION_OVERLAY_LEGEND, source: "runtime FixedWorldMap.collisionAt / tileAt from the gameplay session" },
        runtimeCollisionRows: Array.from({ length: resource.space.height }, (_, y) => collision.slice(y * width, (y + 1) * width).join(""))
      }, null, 2)}\n`);
      summary.maps.push({
        canonicalId: source.canonicalId, qualifiedId, spawn, authoredSpawn, spawnExact, shots, modPreview: preview?.files || [], collisionOverlay: rel(overlay), diagnostics: rel(diagnosticsFile),
        renderPathCounts: diagnostics.renderPathCounts, atlasFailedFallbacks: diagnostics.atlasFailedFallbacks, visualScene: diagnostics.visualScene, audioScene: diagnostics.audioScene,
        reviewPass: mechanical.analysis.pass, collisionMismatches: mechanical.collisionMismatches, terrainMismatches: mechanical.terrainMismatches
      });
    }
    const full = summary.maps.length === 10;
    const sheetLabel = row => `${row.canonicalId} ${layouts.find(source => source.id === row.qualifiedId.split(":")[1]).name}`;
    const representatives = summary.maps.map(row => row.shots.find(shot => shot.name === "representative")).filter(Boolean).map(shot => path.join(ROOT, shot.file));
    if (representatives.length === summary.maps.length && full) { await contactSheet(context, representatives, summary.maps.map(sheetLabel), path.join(OUT, "contact-sheet.jpg")); summary.contactSheet = rel(path.join(OUT, "contact-sheet.jpg")); }
    const wides = summary.maps.map(row => row.shots.find(shot => shot.name === "wide-representative")).filter(Boolean).map(shot => path.join(ROOT, shot.file));
    if (wides.length === summary.maps.length && full) { await contactSheet(context, wides, summary.maps.map(row => `${sheetLabel(row)} (wide, zoom < 1)`), path.join(OUT, "contact-sheet-wide.jpg")); summary.contactSheetWide = rel(path.join(OUT, "contact-sheet-wide.jpg")); }
    const spawns = summary.maps.map(row => row.shots.find(shot => shot.name === "spawn")).filter(Boolean).map(shot => path.join(ROOT, shot.file));
    if (spawns.length === summary.maps.length && full) { await contactSheet(context, spawns, summary.maps.map(row => `${sheetLabel(row)} spawn ${row.authoredSpawn.x},${row.authoredSpawn.y}`), path.join(OUT, "contact-sheet-spawn.jpg")); summary.contactSheetSpawn = rel(path.join(OUT, "contact-sheet-spawn.jpg")); }
    if (full && !process.env.FM27_SHOTS) { await journeySheet(context, summary, path.join(OUT, "journey-sheet.jpg")); summary.journeySheet = rel(path.join(OUT, "journey-sheet.jpg")); }
    if (!QUICK && !only && !process.env.FM27_SHOTS) await writeRecords({ layouts, summary, pack });
  } finally {
    await writeFile(path.join(OUT, QUICK ? "run-summary.quick.json" : "run-summary.json"), `${JSON.stringify(summary, null, 2)}\n`);
    await context.close();
    await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
  console.log(JSON.stringify(summary.maps.map(row => ({ id: row.canonicalId, reviewPass: row.reviewPass, mismatches: row.collisionMismatches + row.terrainMismatches, renderPathCounts: row.renderPathCounts, atlasFailedFallbacks: row.atlasFailedFallbacks })), null, 2));
  console.log(`errors: page=${errors.pageErrors.length} console=${errors.consoleErrors.length}`);
  if (errors.pageErrors.length) console.log(errors.pageErrors.slice(0, 5).join("\n"));
  if (errors.consoleErrors.length) console.log(errors.consoleErrors.slice(0, 5).join("\n"));
}

await main();
