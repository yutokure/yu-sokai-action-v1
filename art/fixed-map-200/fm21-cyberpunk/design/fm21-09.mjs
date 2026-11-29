// FM21-09 アンドロイド工場 — a line that makes people, one stage at a time.
//
// A white-hot factory floor folded into a single S-shaped assembly line. The player starts at the
// raw-materials bay in the south-east and follows the line — the player can walk beside it, and the
// stations announce themselves one after another like a landmark chain: (1) the chassis forge with its
// crane, (2) the skeleton frames hanging in rows, (3) the skin vats, (4) the eye station with a bank
// of glowing lenses, (5) the awakening hall — the Primary Landmark: a long hall of cradles, each with
// a tank and a sleeping android, under a gantry; the cradles' glass glows blue-white against the
// orange work light of the rest of the plant. Beside the line run maintenance gantries, a robot-arm
// cell and a quality gate where finished androids are scanned. Corridor + Landmark Chain + Layered.
import { PACKAGE, Canvas, BASE_PALETTE, cyberKit, palette, makeScene, near, placeAll, placeDecos, protectedRoute, reserveRoute, routeBetween, hash2, debugDump, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 84, H = 58;

export function designAndroidFactory() {
  const c = new Canvas({ width: W, height: H, seed: 2109 });
  const K = cyberKit(c);
  const T = palette(K);
  const belt = K.cf("conveyor-bed", "steel");
  const beltHot = K.cf("conveyor-bed", "amber");

  // ================================================================ terrain
  c.fillAll(T.metalWallDark);
  c.rect(1, 1, W - 2, H - 2, T.metalWallDark);
  // ---- the plant floor: pale steel plates under work light, with hazard-lined walkways
  c.rect(3, 3, W - 4, H - 4, T.metal);
  c.paint((x, y) => x >= 3 && x <= W - 4 && y >= 3 && y <= H - 4 && (x % 7 === 0 || y % 7 === 0), T.metalDark);
  c.paint((x, y) => x >= 3 && x <= W - 4 && y >= 3 && y <= H - 4 && c.noise(x, y, 6, 2) > 0.68, K.cf("fabrication-bed", "steel"));
  // ---- the assembly line: an S of conveyor, three cells wide, running ~210 cells
  const line = [[76, 50], [76, 40], [60, 40], [20, 40], [20, 28], [60, 28], [76, 28], [76, 14], [40, 14], [12, 14]];
  const lineCells = [];
  for (let i = 0; i < line.length - 1; i++) {
    const [ax, ay] = line[i], [bx, by] = line[i + 1];
    for (let t = 0; t <= Math.max(Math.abs(bx - ax), Math.abs(by - ay)); t++) {
      const x = ax + Math.sign(bx - ax) * t, y = ay + Math.sign(by - ay) * t;
      lineCells.push([x, y]);
      for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) if (c.isFloorAt(x + dx, y + dy) || true) c.set(x + dx, y + dy, (ay === by) ? ((dy === 0) ? belt : T.metalDark) : ((dx === 0) ? belt : T.metalDark));
    }
  }
  // hazard-yellow walkways either side of the belt
  for (const [x, y] of lineCells) for (const [dx, dy] of [[0, 2], [0, -2], [2, 0], [-2, 0]]) if (c.isFloorAt(x + dx, y + dy)) c.set(x + dx, y + dy, K.cf("hangar-guideline", "hazard"));
  // ---- the stations: each a lit pad on the line with its own floor
  const pad = (cx, cy, rx, ry, floor) => c.paint((x, y) => Math.abs(x + 0.5 - cx - 0.5) <= rx && Math.abs(y + 0.5 - cy - 0.5) <= ry, floor);
  pad(76, 45, 6, 4, K.cf("containment-pad", "hazard"));            // 0 raw materials
  pad(68, 40, 5, 4, K.cf("reactor-deck", "rust"));                 // 1 chassis forge
  pad(40, 40, 7, 4, K.cf("fabrication-bed", "steel"));             // 2 skeleton rack
  pad(20, 34, 5, 6, K.cf("sterile-seam", "cyan"));                 // 3 skin vats
  pad(40, 28, 7, 4, K.cf("laboratory-tile", "cyan"));              // 4 eye station
  c.rect(60, 28, 66, 28, belt);
  // ---- the awakening hall (north): a long hall of cradles, the Primary Landmark
  c.rect(10, 4, 74, 12, K.cf("sterile-seam", "white"));
  c.rect(12, 5, 72, 11, K.cf("laboratory-tile", "white"));
  for (let x = 12; x <= 72; x++) { c.set(x, 4, K.cw("laboratory-panel", "white")); c.set(x, 12, K.cw("observation-window", "cyan")); }
  for (let x = 12; x <= 72; x += 6) for (let y = 5; y <= 11; y++) c.set(x, y, K.cf("hologram-floor", "cyan"));    // a bar of blue light between every cradle bay
  // the doors of the hall: two gaps in the south wall (y=12) where the line enters and where the hall opens to the plant
  for (const x of [11, 12, 13]) c.set(x, 12, T.metal);
  for (const x of [40, 41, 42, 43, 44]) c.set(x, 12, K.cf("sterile-seam", "white"));
  c.set(10, 8, T.metalWallDark);
  // ---- the quality gate and the robot-arm cell (west and east of the line, mid-plant)
  c.rect(34, 20, 50, 24, K.cf("containment-pad", "cyan"));
  for (let x = 34; x <= 50; x++) { c.set(x, 19, K.cw("scanline-barrier", "cyan")); c.set(x, 25, K.cw("scanline-barrier", "cyan")); }
  for (const y of [20, 21, 22, 23, 24]) c.set(34, y, K.cw("scanline-barrier", "cyan"));
  c.rect(34, 21, 34, 23, K.cf("containment-pad", "cyan")); c.rect(50, 21, 50, 23, K.cf("containment-pad", "cyan"));
  c.rect(60, 18, 74, 26, K.cf("fabrication-bed", "hazard"));
  c.rect(8, 18, 18, 26, K.cf("drainage-mesh", "steel"));
  // ---- the raw-materials bay and the dock (south-east): spawn pad and loading door
  c.rect(70, 46, 82, 54, K.cf("hangar-guideline", "hazard"));
  c.rect(72, 48, 80, 52, K.cf("containment-pad", "hazard"));
  for (let x = 70; x <= 82; x++) c.set(x, 55, T[x % 2 ? "neonAmber" : "neonWhite"]);
  // ---- machine rooms along the south-west: boilers and the forge's heat
  c.rect(6, 44, 28, 54, K.cf("reactor-deck", "rust"));
  // wall faces: pipes and vents
  for (let x = 3; x <= W - 4; x++) { c.set(x, H - 4, K.cw("utility-pipe-wall", "steel")); }
  for (let x = 30; x <= 66; x++) c.set(x, 56 - 6, K.cw("vent-array", "steel"));
  c.seal(T.metalWallDark);

  // ================================================================ anchors & routes
  const entry = { x: 76, y: 50 };
  const forge = near(c, 68, 43), skeleton = near(c, 40, 43), vats = near(c, 20, 31), eyes = near(c, 40, 31), gate = near(c, 42, 22), arms = near(c, 66, 22), hall = near(c, 42, 9), access = near(c, 42, 13), exit = near(c, 12, 13), boiler = near(c, 16, 49);
  const routes = {
    toForge: routeBetween(c, [entry.x, entry.y], [forge.x, forge.y], { wide: 3 }),
    toSkeleton: routeBetween(c, [forge.x, forge.y], [skeleton.x, skeleton.y], { wide: 3 }),
    toVats: routeBetween(c, [skeleton.x, skeleton.y], [vats.x, vats.y], { wide: 3 }),
    toEyes: routeBetween(c, [vats.x, vats.y], [eyes.x, eyes.y], { wide: 3 }),
    toGate: routeBetween(c, [eyes.x, eyes.y], [gate.x, gate.y], { wide: 3 }),
    toHall: routeBetween(c, [gate.x, gate.y], [access.x, access.y], { wide: 3 }),
    toExit: routeBetween(c, [access.x, access.y], [exit.x, exit.y], { wide: 2 }),
    toArms: routeBetween(c, [eyes.x, eyes.y], [arms.x, arms.y], { wide: 3 }),
    toBoiler: routeBetween(c, [skeleton.x, skeleton.y], [boiler.x, boiler.y], { wide: 3 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);
  c.reserve([entry, forge, skeleton, vats, eyes, gate, arms, hall, access, exit, boiler].flatMap(a => [[a.x, a.y], [a.x + 1, a.y], [a.x - 1, a.y], [a.x, a.y + 1], [a.x, a.y - 1]]));

  // ================================================================ dressing
  const o = (name, ...a) => K.o(name, ...a);
  const D = (name, ...a) => K.d(name, ...a);
  // 0 raw bay: crates, drums, a loading crane base
  placeAll(c, [[o("cargo-container", "steel"), 72, 49], [o("cargo-container", "steel"), 80, 49], [o("crate-stack"), 71, 52], [o("pallet-stack"), 80, 52], [o("fuel-drum-stack"), 79, 47], [o("crane-base", "hazard"), 72, 45], [o("safety-barricade", "hazard"), 74, 54], [o("safety-barricade", "hazard"), 78, 54]]);
  // 1 forge: presses and furnaces along the line, a crane
  placeAll(c, [[o("machine-press", "rust"), 63, 37], [o("machine-press", "rust"), 66, 37], [o("furnace"), 69, 37], [o("furnace"), 72, 37], [o("crane-base", "hazard"), 62, 42], [o("generator", "hazard"), 71, 43], [o("pipe-junction", "rust"), 74, 43], [o("boiler", "rust"), 66, 44], [o("steam-pump"), 69, 44]]);
  // 2 skeleton rack: chassis hanging in rows (stasis pods as skeleton cradles) either side of the belt
  for (const x of [30, 33, 36, 44, 47, 50]) placeAll(c, [[o("stasis-pod", "steel"), x, 37], [o("stasis-pod", "steel"), x, 43]]);
  placeAll(c, [[o("conveyor-machine", "steel"), 40, 38], [o("conveyor-machine", "steel"), 40, 42]]);
  // 3 skin vats: specimen tanks in two ranks, parasite vats
  for (const y of [30, 33, 36]) placeAll(c, [[o("specimen-tank", "cyan"), 16, y], [o("specimen-tank", "cyan"), 24, y]]);
  placeAll(c, [[o("containment-pod", "cyan"), 17, 40], [o("containment-pod", "cyan"), 23, 40], [o("life-support-unit", "white"), 14, 34], [o("life-support-unit", "white"), 26, 34]]);
  // 4 eye station: lens banks (scanners and holo tables) with glowing screens
  for (const x of [34, 37, 43, 46]) placeAll(c, [[o("scanner", "cyan"), x, 26], [o("holo-table", "cyan"), x, 30]]);
  placeAll(c, [[o("avatar-terminal", "cyan"), 40, 26], [o("data-pillar", "cyan"), 33, 28], [o("data-pillar", "cyan"), 47, 28]]);
  // the quality gate: scanner posts either side
  for (const x of [36, 39, 45, 48]) placeAll(c, [[o("scanner", "white"), x, 21], [o("forcefield-emitter", "cyan"), x, 23]]);
  // the robot-arm cell: crane bases and cargo around a work table
  placeAll(c, [[o("crane-base", "hazard"), 62, 20], [o("crane-base", "hazard"), 70, 20], [o("crane-base", "hazard"), 62, 24], [o("crane-base", "hazard"), 70, 24], [o("lab-bench", "white"), 66, 22], [o("cargo-crate"), 73, 25], [o("drone-dock", "steel"), 60, 26]]);
  // the awakening hall: a cradle between every pair of light bars — a pod, a tank, a stasis pod
  for (let x = 14; x <= 70; x += 6) {
    placeAll(c, [[o("cryo-pod", "cyan"), x, 6], [o("specimen-tank", "cyan"), x + 2, 6], [o("stasis-pod", "white"), x + 3, 6]]);
    placeAll(c, [[o("medical-bed", "white"), x + 1, 10], [o("life-support-unit", "white"), x + 3, 10]]);
  }
  placeAll(c, [[o("crane-base", "hazard"), 11, 6], [o("crane-base", "hazard"), 72, 6]]);
  // the machine room: boilers and pipes, forklifts of crates
  for (const x of [8, 12, 16, 20, 24]) placeAll(c, [[o("boiler", "rust"), x, 46], [o("generator", "rust"), x, 51]]);
  placeAll(c, [[o("pipe-junction", "rust"), 10, 49], [o("valve-station", "rust"), 22, 49], [o("fuel-drum-stack"), 27, 45]]);
  placeAll(c, [[o("drone-dock", "steel"), 8, 20], [o("drone-dock", "steel"), 16, 24], [o("scrap-heap"), 10, 22]]);
  c.ensureConnected(() => T.metalWallDark);

  const drows = [];
  // the line's direction is shown by arrows on the belt-side walkway
  lineCells.forEach(([x, y], i) => { if (i % 9 === 0 && c.isFloorAt(x, y + 2)) drows.push([D("neon-arrow", "glowAmber", { orientation: 0 }), x, y + 2]); });
  for (const [x, y] of [[74, 44], [66, 39], [40, 39], [20, 36], [40, 30], [42, 22], [66, 22]]) drows.push([D("hazard-symbol"), x, y], [D("warning-stripe"), x + 1, y + 1]);
  for (let i = 0; i < 24; i++) drows.push([D(["oil-stain", "rust-patch", "loose-cable", "pipe-segment", "small-gear", "scrap-parts", "steam-puff", "cable-bundle"][i % 8]), 4 + Math.floor(hash2(i, 1, 101) * (W - 8)), 14 + Math.floor(hash2(i, 2, 101) * 40)]);
  for (let x = 14; x <= 70; x += 6) drows.push([D("specimen-label"), x + 1, 7], [D("monitor-screen"), x + 2, 9], [D("sample-vials"), x + 4, 8], [D("data-sheet"), x + 5, 10]);
  for (const x of [34, 37, 43, 46]) drows.push([D("scan-beam", "glowCyan"), x, 28], [D("holo-screen", "cyan"), x, 31]);
  for (const [x, y] of [[20, 38], [18, 32], [22, 32], [22, 36], [18, 36]]) drows.push([D("decon-mist"), x, y]);
  for (const [x, y] of [[34, 22], [50, 22], [42, 20]]) drows.push([D("scan-marker"), x, y]);
  placeDecos(c, drows);

  // ---- lights: hot orange work light and white-hot sparks in the plant, blue-white in the hall
  for (const [x, y, r, color, i] of [[76, 50, 8, "#ffb02e", 0.7], [68, 40, 8, "#ff6a1a", 0.85], [40, 40, 8, "#ffb02e", 0.65], [20, 34, 8, "#37e6ff", 0.6], [40, 28, 8, "#37e6ff", 0.65], [42, 22, 7, "#37e6ff", 0.7], [66, 22, 8, "#ffb02e", 0.6], [16, 49, 8, "#ff6a1a", 0.7]]) c.light(x + 0.5, y + 0.5, r, color, i, { flicker: color === "#ff6a1a" ? 0.1 : 0.03 });
  for (let x = 6; x <= W - 6; x += 8) for (const y of [20, 33, 46, 52]) if (hash2(x, y, 3) > 0.3) c.light(x + 0.5, y + 0.5, 5, "#ffd890", 0.4);
  for (let x = 14; x <= 70; x += 6) c.light(x + 3.5, 8, 5, "#9ae8ff", 0.7);
  c.light(42.5, 8.5, 12, "#cfe8ff", 0.6);
  for (const x of [34, 37, 43, 46]) c.light(x + 0.5, 28.5, 3.4, "#37e6ff", 0.8);
  for (const [x, y] of [[63, 37], [66, 37], [69, 37], [72, 37]]) c.light(x + 0.5, y + 0.5, 4, "#ff4a1a", 0.8, { flicker: 0.12 });
  debugDump(c, "fm21-09");

  const scene = makeScene({
    id: "fm21-09-atmosphere", name: "アンドロイド工場 — 組立ライン",
    description: "Orange work light and sparks along a single S-shaped assembly line, ending in a long hall of blue-white cradles where the androids wake.",
    palette: { ...BASE_PALETTE, base: "#1a1420", secondary: "#38283a", accent: "#ffb02e", light: "#37e6ff" },
    ambientColor: "#b09a8a", ambientIntensity: 0.62,
    fog: { mode: "low-ground", color: "#6a4a3a", opacity: 0.1, speed: 0.03, scale: 2 },
    grading: [{ type: "color-tint", color: "#ffb070", strength: 0.07 }, { type: "contrast", strength: 0.14 }, { type: "film-grain", strength: 0.1 }, { type: "light-bloom", strength: 0.4, blur: 1.6 }, { type: "vignette", strength: 0.32 }]
  });
  const review = {
    sizeTier: "L", spatialStructure: ["corridor", "landmark-chain", "layered"], densityClass: "medium",
    themeStatement: "アンドロイドを組み立てるS字の一本の生産ライン。南東の原料搬入口から、鋳造炉、骨格のラック、皮膚の槽、眼の工程、品質ゲートを順に辿り、北の長い覚醒の間（青白く光るカプセルの列）に至る。ラインの脇を歩いて工程を追える。",
    primaryLandmark: { description: "北の覚醒の間（青白く光る一列のカプセルとタンクとアンドロイド、観測窓、天井のクレーン）", cells: [[10, 4], [74, 12]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "原料搬入口の床（authored spawn）" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "覚醒の間の入口" },
      exit: { ...exit, passableRequired: true, note: "覚醒の間の西端の出口" },
      exits: [],
      secondaryLandmarks: [{ id: "forge", ...forge, note: "鋳造炉とプレス" }, { id: "skeletonRack", ...skeleton, note: "骨格のラック" }, { id: "skinVats", ...vats, note: "皮膚の槽" }, { id: "eyeStation", ...eyes, note: "眼の工程" }, { id: "qualityGate", ...gate, note: "品質ゲート" }, { id: "armCell", ...arms, note: "ロボットアームのセル" }, { id: "machineRoom", ...boiler, note: "南西のボイラー室" }],
      activityZones: [{ id: "plantFloor", ...near(c, 52, 34) }],
      quietZones: [{ id: "awakeningHall", ...hall }]
    },
    requiredConnections: [["entry", "forge"], ["forge", "skeletonRack"], ["skeletonRack", "skinVats"], ["skinVats", "eyeStation"], ["eyeStation", "qualityGate"], ["qualityGate", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "exit"], ["eyeStation", "armCell"], ["skeletonRack", "machineRoom"]],
    protectedRoutes: [
      protectedRoute(c, { id: "bay-to-forge", from: "entry", to: "forge", waypoints: routes.toForge, purpose: "搬入口から鋳造炉へ" }),
      protectedRoute(c, { id: "forge-to-skeleton", from: "forge", to: "skeletonRack", waypoints: routes.toSkeleton, purpose: "ラインに沿って骨格のラックへ" }),
      protectedRoute(c, { id: "skeleton-to-vats", from: "skeletonRack", to: "skinVats", waypoints: routes.toVats, purpose: "ラインに沿って皮膚の槽へ" }),
      protectedRoute(c, { id: "vats-to-eyes", from: "skinVats", to: "eyeStation", waypoints: routes.toEyes, purpose: "ラインに沿って眼の工程へ" }),
      protectedRoute(c, { id: "eyes-to-gate", from: "eyeStation", to: "qualityGate", waypoints: routes.toGate, purpose: "眼の工程から品質ゲートへ" }),
      protectedRoute(c, { id: "gate-to-hall", from: "qualityGate", to: "primaryLandmarkAccess", waypoints: routes.toHall, purpose: "品質ゲートから覚醒の間の入口へ" }),
      protectedRoute(c, { id: "hall-to-exit", from: "primaryLandmarkAccess", to: "exit", waypoints: routes.toExit, purpose: "覚醒の間を西へ抜ける", narrowIntent: "カプセルの列の間の通路は細い道として意図" }),
      protectedRoute(c, { id: "to-arm-cell", from: "eyeStation", to: "armCell", waypoints: routes.toArms, purpose: "ロボットアームのセルへ" }),
      protectedRoute(c, { id: "to-machine-room", from: "skeletonRack", to: "machineRoom", waypoints: routes.toBoiler, purpose: "南西のボイラー室へ" })
    ],
    visualSelfQa: SELF_QA["fm21-09"],
    intendedEnclosures: []
  };
  return { c, K, T, scene, review, entry, routes };
}

export function androidFactorySource() {
  const { c, scene, review, entry } = designAndroidFactory();
  return toSource(c, {
    canonicalId: "FM21-09", id: "fm21-09", name: "アンドロイド工場",
    description: "S字の一本の組立ラインを辿り、鋳造・骨格・皮膚・眼・品質検査を経て、青白いカプセルの並ぶ覚醒の間に至る。",
    tags: ["fixed-map-200", "fm-21", "cyberpunk", "android", "factory", "assembly-line"],
    visualScene: scene.id, package: PACKAGE, scene, review, spawn: entry
  });
}
