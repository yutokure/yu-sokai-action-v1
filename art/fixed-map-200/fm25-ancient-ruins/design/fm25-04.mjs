// FM25-04 円形闘技場 — a collapsed Roman-style amphitheatre in the late afternoon.
//
// Plan view, one great ellipse that is deliberately sized to the camera: stand on the
// sand and the whole arena — the sun mosaic, the podium wall, the rising tiers — is
// one screen. The visitor starts in the weed-grown forecourt, walks the long dark
// vomitorium under the seating and steps out into the blaze of the arena. The imperial
// box stands on the north axis, gladiators' gates east and west. The north-west quarter
// has fallen: tiers and outer wall slump into a rubble breach that lets grass and sky
// in, and gives a second way out. Ring + Symmetry + Reveal; the one map of the pack
// that is a single closed form seen from above.
import { PACKAGE, Canvas, BASE_PALETTE, blob, debugDump, makeScene, near, placeAll, placeDecos, protectedRoute, reserveRoute, ringPlace, routeBetween, rowPlace, ruinsKit, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 66, H = 60;
const CX = 33, CY = 26, RX = 28, RY = 20;
const GATE_Y = CY + RY;                                              // the outer wall at the south axis (y 46)
const ARENA = 0.46, PODIUM = 0.5, SEATS = 0.86, WALL = 0.93;            // normalised radii

// normalised elliptical distance (0 at the centre, 1 at the outer face of the wall) and bearing
const T = (x, y) => Math.hypot((x + 0.5 - CX) / RX, (y + 0.5 - CY) / RY);
const BEARING = (x, y) => (Math.atan2((y + 0.5 - CY) / RY, (x + 0.5 - CX) / RX) * 180 / Math.PI + 360) % 360;   // 0 east, 90 south, 180 west, 270 north
const angleGap = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
const polar = (bearing, t) => [CX + Math.cos(bearing * Math.PI / 180) * t * RX, CY + Math.sin(bearing * Math.PI / 180) * t * RY];

export function designArena() {
  const c = new Canvas({ width: W, height: H, seed: 2504 });
  ruinsKit(c);

  // ================================================================ terrain
  // the hills and ruined town around the arena
  c.fillAll("cliffWarm");
  c.paint((x, y) => c.noise(x, y, 4, 2) > 0.6, "cliffPale");
  c.paint((x, y) => c.noise(x + 30, y + 9, 5, 2) > 0.7, "cliff");
  // the forecourt and apron: dry grass and gravel round the whole oval
  c.paint((x, y) => T(x, y) <= 1.2 || (y > CY && Math.abs(x - CX) <= 16 + (y - CY) * 0.12 && y < H - 1), (x, y) => c.noise(x, y, 5, 2) > 0.52 ? "gravel" : "grassDry");
  c.paint((x, y) => T(x, y) > 1 && c.noise(x + 5, y, 3, 2) > 0.7 && (T(x, y) <= 1.2 || y > GATE_Y), "dirt");
  c.paint((x, y) => y > GATE_Y && c.noise(x, y + 11, 4, 2) > 0.62 && Math.abs(x - CX) > 4, "grass");
  // the sacred road from the south edge to the gate, with a paved apron in front of it
  c.rect(CX - 3, GATE_Y, CX + 3, H - 2, "road");
  c.rect(CX - 6, GATE_Y + 3, CX + 6, GATE_Y + 4, "roadDark");
  c.paint((x, y) => y > GATE_Y && x >= CX - 3 && x <= CX + 3 && (x + y) % 6 === 0, "roadDark");

  // --- the outer wall ring (cut stone laid in courses, one block per few degrees)
  c.paint((x, y) => T(x, y) > WALL && T(x, y) <= 1.0, (x, y) => {
    const course = Math.floor((T(x, y) - WALL) / 0.035);
    const block = Math.floor(BEARING(x, y) / 6);
    return (course + block) % 2 === 0 ? "ruinLight" : "ruin";
  });
  // --- the ambulatory behind the seats
  c.paint((x, y) => T(x, y) > SEATS && T(x, y) <= WALL, "flagGrey");
  // --- the cavea: six rings of stone tiers, pale and warm in turn
  c.paint((x, y) => T(x, y) > PODIUM && T(x, y) <= SEATS, (x, y) => Math.floor((T(x, y) - PODIUM) / 0.06) % 2 === 0 ? "flagPale" : "flagWarm");
  // the radial stairs between wedges of seating (every 30 degrees, narrow)
  const aisle = (x, y) => { const b = BEARING(x, y); const k = Math.round(b / 30) * 30; return angleGap(b, k) * Math.PI / 180 * T(x, y) * Math.min(RX, RY) < 0.95; };
  c.paint((x, y) => T(x, y) > PODIUM && T(x, y) <= SEATS && aisle(x, y), (x, y) => Math.floor((T(x, y) - PODIUM) / 0.06) % 2 === 0 ? "marble" : "marbleVein");
  // --- the podium wall round the arena, cut by the stairs
  c.paint((x, y) => T(x, y) > ARENA && T(x, y) <= PODIUM, "limestoneWarm");
  c.paint((x, y) => T(x, y) > ARENA && T(x, y) <= PODIUM && aisle(x, y), "marble");
  // --- the arena sand
  c.paint((x, y) => T(x, y) <= ARENA, (x, y) => c.noise(x, y, 3.5, 2) > 0.6 ? "sandPale" : c.noise(x + 8, y, 2.2, 2) > 0.66 ? "sandGold" : "sand");
  // the great mosaic: a sun of marble and gold at the heart of the sand
  c.paint((x, y) => T(x, y) <= 0.31 && T(x, y) > 0.27, "flagRed");
  c.paint((x, y) => T(x, y) <= 0.27 && T(x, y) > 0.23, "marbleWarm");
  c.paint((x, y) => T(x, y) <= 0.23, "sandPale");
  c.paint((x, y) => T(x, y) <= 0.15, "gold");
  c.paint((x, y) => T(x, y) <= 0.15 && T(x, y) > 0.1, "goldDark");
  c.paint((x, y) => T(x, y) <= 0.07, "marble");
  // sun rays: eight spokes of dark gold reaching the red ring
  c.paint((x, y) => T(x, y) > 0.15 && T(x, y) <= 0.27 && Math.abs(Math.sin(BEARING(x, y) * Math.PI / 45)) < 0.2, "goldDark");
  // hypogeum hatches: four sunk lifts, two of them still shut
  for (const [hx, hy] of [[CX - 11, CY - 6], [CX + 10, CY - 6], [CX - 11, CY + 5], [CX + 10, CY + 5]]) { c.rect(hx, hy, hx + 1, hy + 1, "woodDark"); c.set(hx, hy, "woodOld"); c.set(hx + 1, hy + 1, "woodOld"); }

  // --- the gates: tunnels from the arena through the seating and the outer wall
  const tunnelCell = (x, y, t, horizontal) => {
    for (let k = -1; k <= 1; k++) c.set(horizontal ? x : x + k, horizontal ? y + k : y, t > WALL ? "roadDark" : "tomb");
    for (const k of [-2, 2]) c.set(horizontal ? x : x + k, horizontal ? y + k : y, "ruinDark");
  };
  for (let t = ARENA; t <= 1.02; t += 0.004) {
    for (const sign of [-1, 1]) tunnelCell(Math.round(CX + sign * t * RX), CY, t, true);       // east and west gates
    tunnelCell(CX, Math.round(CY + t * RY), t, false);                                          // the south vomitorium
  }
  // gate thresholds: warm stone at the south mouth
  for (let dx = -1; dx <= 1; dx++) c.set(CX + dx, GATE_Y, "flagWarm");

  // --- the imperial box, a marble podium on the north axis, reached from the ambulatory
  const boxY0 = CY - Math.round(SEATS * RY) - 1, boxY1 = CY - Math.round(PODIUM * RY) + 1;
  c.rect(CX - 7, boxY0, CX + 7, boxY1, "ruinLight");
  c.rect(CX - 6, boxY0 + 1, CX + 6, boxY1 - 1, "marbleWarm");
  c.rect(CX - 2, boxY0 + 1, CX + 2, boxY1 - 1, "carpet");
  c.rect(CX - 1, boxY0 + 1, CX + 1, boxY1 - 1, "carpetDark");
  for (let x = CX - 7; x <= CX + 7; x++) if (Math.abs(x - CX) > 1) c.set(x, boxY1, "limestoneShade");   // the parapet in front of the box
  c.rect(CX - 1, boxY1, CX + 1, boxY1, "marble");                                                       // the stair down to the arena
  c.rect(CX - 7, boxY0, CX + 7, boxY0, "limestone");                                                    // back parapet
  c.rect(CX - 1, boxY0 - 3, CX + 1, boxY0, "marble");                                                   // door onto the ambulatory
  const boxMid = Math.round((boxY0 + boxY1) / 2);

  // --- the fallen north-west quarter: a rubble slope, no wall left standing except at its edges
  const collapse = (x, y) => angleGap(BEARING(x, y), 225) < 40 && T(x, y) > 0.56;
  c.paint((x, y) => collapse(x, y), (x, y) => {
    const strength = 1 - angleGap(BEARING(x, y), 225) / 40;                    // 1 on the breach axis, 0 at the edge
    if (strength < 0.18 && c.noise(x, y, 2.5, 2) > 0.4) return null;           // the intact wall resumes at the edges
    const n = c.noise(x + 20, y, 2.5, 2);
    if (n > 0.7) return "moss";
    if (c.noise(x, y + 20, 2, 2) > 0.68) return "grassDry";
    return T(x, y) > WALL ? "rubble" : (c.noise(x, y, 1.6, 2) < 0.45 ? "cobble" : "rubble");
  });
  // slumped blocks of wall standing in the breach
  for (const [bx, by] of [[12, 12], [16, 8], [9, 17]]) blob(c, bx, by, 1.4, 1.1, "ruinMoss", { seed: bx * 7 + by });
  c.seal("cliffDark");

  // ---------------------------------------------------------------- anchors
  const entry = near(c, CX, GATE_Y + 6), gateSouth = near(c, CX, GATE_Y - 2), arenaEdge = near(c, CX, Math.round(CY + ARENA * RY) - 1), access = near(c, CX + 4, CY + 3), box = near(c, CX, boxMid), throne = near(c, CX, boxY0 + 3);
  const [bx, by] = polar(225, 0.78);
  const breach = near(c, Math.round(bx), Math.round(by));
  const [ex] = polar(0, 0.56), [wx] = polar(180, 0.56);
  const eastGate = near(c, Math.round(ex), CY), westGate = near(c, Math.round(wx), CY), quiet = near(c, W - 10, H - 6);
  const routes = {
    toGate: routeBetween(c, [entry.x, entry.y], [gateSouth.x, gateSouth.y], { wide: 3 }),
    tunnel: routeBetween(c, [gateSouth.x, gateSouth.y], [arenaEdge.x, arenaEdge.y], { wide: 3 }),
    toSun: routeBetween(c, [arenaEdge.x, arenaEdge.y], [access.x, access.y], { wide: 3 }),
    toBox: routeBetween(c, [access.x, access.y], [box.x, box.y], { wide: 3 }),
    toThrone: routeBetween(c, [box.x, box.y], [throne.x, throne.y], { wide: 2 }),
    toEast: routeBetween(c, [access.x, access.y], [eastGate.x, eastGate.y], { wide: 3 }),
    toWest: routeBetween(c, [access.x, access.y], [westGate.x, westGate.y], { wide: 3 }),
    toBreach: routeBetween(c, [access.x, access.y], [breach.x, breach.y], { wide: 3 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);

  // ---------------------------------------------------------------- landmark dressing
  // the box: throne, four pale columns, braziers and two guardians
  placeAll(c, [["throne", CX, boxY0 + 2], ["columnPale", CX - 5, boxY0 + 1], ["columnPale", CX + 5, boxY0 + 1], ["columnPale", CX - 5, boxY1 - 1], ["columnPale", CX + 5, boxY1 - 1], ["brazierGold", CX - 3, boxY0 + 1], ["brazierGold", CX + 3, boxY0 + 1], ["guardianPale", CX - 3, boxY0 + 3], ["guardianPale", CX + 3, boxY0 + 3]]);
  // the gladiators' gates: weapon racks, armour and the beasts' cages either side of each tunnel mouth
  const [gx] = polar(0, 0.52);
  placeAll(c, [["weapons", Math.round(gx), CY - 4], ["weapons", Math.round(2 * CX - gx), CY - 4], ["armor", Math.round(gx) + 1, CY + 3], ["armor", Math.round(2 * CX - gx) - 1, CY + 3], ["cage", Math.round(gx), CY + 5], ["cage", Math.round(2 * CX - gx), CY + 5]]);
  // the sand: fallen blocks and one toppled pale column where a fight ended
  placeAll(c, [["brokenPale", CX - 8, CY - 5], ["boulder", CX + 5, CY + 6], ["brokenPale", CX + 9, CY - 4], ["amphora", CX - 9, CY + 3]]);
  // the south gate and forecourt: lion-guardians, a milestone, two ruined arches
  placeAll(c, [["guardianPale", CX - 4, GATE_Y + 1], ["guardianPale", CX + 4, GATE_Y + 1], ["columnPale", CX - 7, GATE_Y + 2], ["brokenPale", CX + 7, GATE_Y + 2], ["steleOvergrown", CX - 6, GATE_Y + 8], ["archOvergrown", CX - 4, GATE_Y + 6], ["arch", CX + 4, GATE_Y + 6]]);
  rowPlace(c, ["cypress", "olive"], { x0: 9, y0: GATE_Y + 2, x1: 9, y1: H - 3, step: 3 });
  rowPlace(c, ["cypress", "olive"], { x0: W - 10, y0: GATE_Y + 2, x1: W - 10, y1: H - 3, step: 3 });
  // statues in the arches of the ambulatory, every 15 degrees except at aisles, gates and the collapse
  ringPlace(c, ["guardianPale", "knightPale", "guardianPale", "knightOvergrown"], CX, CY, 0.895 * RX, 24, { phase: 7.5, squash: RY / RX, skip: (angle, x, y) => collapse(x, y) || [0, 90, 180, 270].some(a => angleGap(angle, a) < 12) });
  // the collapse: broken columns and fallen blocks lie where the wall fell
  placeAll(c, [["brokenOvergrown", 12, 14], ["brokenOvergrown", 16, 10], ["boulderMoss", 10, 11], ["archOvergrown", 18, 8], ["boulderMoss", 20, 14], ["brokenOvergrown", 11, 17], ["roots", 15, 16], ["giantTreeDry", 7, 8]]);
  placeAll(c, [["cypress", 5, 24], ["olive", 4, 36], ["cypress", 61, 20], ["olive", 60, 34], ["megalithPale", 8, 52], ["boulderDark", 57, 52]]);

  // ================================================================ decoration
  c.scatterDeco(["tuft", "tall", "wild", "desertGrass", "clover"], { region: (x, y) => (T(x, y) > 1.0 && T(x, y) < 1.2) || (y > GATE_Y + 1), count: 55, spacing: 2.4, allowOn: s => [c.tok("grassDry"), c.tok("gravel"), c.tok("grass")].includes(s) });
  // the sacred road: offerings and banners at the gate
  placeDecos(c, [["offering", CX - 2, GATE_Y + 2], ["offering", CX + 2, GATE_Y + 2], ["bannerRed", CX - 3, GATE_Y - 1], ["bannerRed", CX + 3, GATE_Y - 1], ["coin", CX + 1, GATE_Y + 3], ["pottery", CX - 5, GATE_Y + 5], ["rubble", CX + 6, GATE_Y + 4], ["pebbles", CX - 7, GATE_Y + 3], ["torn", CX + 3, GATE_Y + 5]]);
  // the tunnel: sconces of flame at intervals
  for (let y = GATE_Y - 8; y < GATE_Y - 1; y += 3) { c.deco("torch", CX - 2, y); c.deco("torch", CX + 2, y); }
  // the arena: the sun's rays, hatch chains and the day's litter
  placeDecos(c, [["sun", CX, CY], ["goldCircle", CX, CY - 3], ["goldCircle", CX, CY + 3], ["goldRune", CX - 4, CY], ["goldRune", CX + 4, CY], ["chains", CX - 11, CY - 5], ["chains", CX + 11, CY + 5], ["skull", CX - 6, CY + 7], ["bonePile", CX + 8, CY - 6], ["bone", CX + 4, CY + 7], ["crossedWeapons", Math.round(gx) - 1, CY - 2], ["crossedWeapons", Math.round(2 * CX - gx) + 1, CY + 2], ["shield", Math.round(gx) - 1, CY + 1], ["shield", Math.round(2 * CX - gx) + 1, CY - 1]]);
  c.scatterDeco(["pebbles", "bone", "rubble", "scratch"], { region: (x, y) => T(x, y) < ARENA - 0.02, count: 20, spacing: 3, allowOn: s => [c.tok("sand"), c.tok("sandPale"), c.tok("sandGold")].includes(s) });
  // the cavea: weeds in the joints grow thicker towards the collapse; a banner on every second aisle top
  c.scatterDeco(["tuft", "mossPatch", "ivy", "leaves"], { region: (x, y) => T(x, y) > PODIUM && T(x, y) < 0.9 && angleGap(BEARING(x, y), 225) < 90, count: 50, spacing: 2, allowOn: s => [c.tok("flagPale"), c.tok("flagWarm"), c.tok("rubble"), c.tok("cobble")].includes(s) });
  c.scatterDeco(["tuft", "ivy", "mossPatch", "fern", "lichen"], { region: (x, y) => collapse(x, y), count: 60, spacing: 1.6, allowOn: s => [c.tok("rubble"), c.tok("cobble"), c.tok("moss"), c.tok("grassDry")].includes(s) });
  for (let a = 15; a < 360; a += 30) {
    const [px, py] = polar(a, 0.885);
    if (!collapse(Math.round(px), Math.round(py)) && angleGap(a, 90) > 25) c.deco(a % 60 === 15 ? "bannerGold" : "bannerLapis", Math.round(px), Math.round(py));
  }
  // the box: cushions on the stone benches, incense, tapestries
  placeDecos(c, [["incense", CX - 4, boxMid], ["incense", CX + 4, boxMid], ["cushion", CX - 4, boxMid + 2], ["cushion", CX + 4, boxMid + 2], ["goldCrest", CX, boxY0 + 1], ["tapestryGold", CX - 2, boxY0 + 1], ["tapestryGold", CX + 2, boxY0 + 1], ["offering", CX, boxMid + 2], ["goldSpark", CX - 1, boxMid], ["goldSpark", CX + 1, boxMid]]);

  const repair = c.ensureConnected(() => "ruinDark");

  // ================================================================ lights
  c.light(CX + 0.5, CY + 0.5, 14, "#ffe6a8", 0.5);                                // the sun on the sand
  c.light(CX + 0.5, boxY0 + 3.5, 8, "#ffd890", 0.7, { flicker: 0.03 });           // the throne
  for (const x of [CX - 3, CX + 3]) c.light(x + 0.5, boxY0 + 1.5, 4, "#ffc860", 0.6, { flicker: 0.05 });
  c.light(polar(180, 0.56)[0] + 0.5, CY + 0.5, 6, "#ffb860", 0.55, { flicker: 0.05 });   // the west gate
  c.light(polar(0, 0.56)[0] + 0.5, CY + 0.5, 6, "#ffb860", 0.55, { flicker: 0.05 });     // the east gate
  for (let y = GATE_Y - 8; y < GATE_Y - 1; y += 4) c.light(CX + 0.5, y + 0.5, 5, "#ff9a48", 0.5, { flicker: 0.06 });   // the vomitorium torches
  c.light(CX + 0.5, GATE_Y + 3.5, 8, "#ffd898", 0.45);                            // the gate in the afternoon sun
  const [lx, ly] = polar(225, 0.8);
  c.light(lx + 0.5, ly + 0.5, 11, "#fff0c0", 0.5);                                 // sunlight pouring through the breach

  const scene = makeScene({
    id: "fm25-04-arena-afternoon",
    name: "円形闘技場 — 午後の砂",
    description: "Late afternoon gold: the sand arena blazes, the tiers fall to long amber shade, the broken quarter lets in green light and dust.",
    palette: { ...BASE_PALETTE, base: "#6a5238", secondary: "#c8a070", accent: "#c8962c", surface: "#f0e0b8", emissive: "#ffd890", light: "#fff0c8", leaf: "#7a9a50", petal: "#e8586a" },
    ambientColor: "#ffe6b8",
    ambientIntensity: 0.92,
    fog: { mode: "low-ground", color: "#ffe2b0", opacity: 0.06, speed: 0.02, scale: 1.6 },
    grading: [{ type: "color-tint", color: "#ffc070", strength: 0.1 }, { type: "contrast", strength: 0.14 }, { type: "light-bloom", strength: 0.28, blur: 1.6 }, { type: "vignette", strength: 0.28 }]
  });

  const review = {
    sizeTier: "M",
    spatialStructure: ["ring", "symmetry", "reveal"],
    densityClass: "medium",
    themeStatement: "午後の円形闘技場。雑草の茂る前庭から長い暗い通路（ヴォミトリウム）を抜けると、石の観客席に囲まれた黄金の砂の闘技場が一画面に開ける。中央に大理石と金の太陽の象嵌、北に皇帝席、東西に剣闘士の門。北西の四分の一は崩れ落ち、瓦礫の裂け目から緑と空が入る。",
    primaryLandmark: { description: "六段の石の観客席に囲まれた橢円の砂の闘技場（中央に金と大理石の太陽の象嵌、北に柱と玉座の皇帝席、北西の崩落）", cells: [[5, 6], [60, 46]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "南の前庭、聖なる道の上" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "闘技場の砂の上、太陽の象嵌のそば" },
      exit: { ...throne, passableRequired: true, note: "皇帝席の玉座の前" },
      exits: [],
      secondaryLandmarks: [{ id: "southGate", ...gateSouth, note: "南のヴォミトリウムの入口" }, { id: "imperialBox", ...box, note: "北の皇帝席（絨毯の階段）" }, { id: "eastGate", ...eastGate, note: "東の剣闘士の門" }, { id: "westGate", ...westGate, note: "西の剣闘士の門" }, { id: "collapsedBreach", ...breach, note: "北西の崩落の裂け目" }],
      activityZones: [{ id: "sandArena", ...near(c, CX, CY + 1) }],
      quietZones: [{ id: "forecourtCorner", ...quiet }]
    },
    requiredConnections: [["entry", "southGate"], ["southGate", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "imperialBox"], ["imperialBox", "exit"], ["primaryLandmarkAccess", "eastGate"], ["primaryLandmarkAccess", "westGate"], ["primaryLandmarkAccess", "collapsedBreach"]],
    protectedRoutes: [
      protectedRoute(c, { id: "forecourt-to-gate", from: "entry", to: "southGate", waypoints: routes.toGate, purpose: "前庭から聖なる道を北へ、南門へ" }),
      protectedRoute(c, { id: "vomitorium", from: "southGate", to: "primaryLandmarkAccess", waypoints: [...routes.tunnel, ...routes.toSun.slice(1)], purpose: "暗い通路を抜けて砂の闘技場へ、太陽の象嵌のそばへ", narrowIntent: "ヴォミトリウムの三マス幅の通路（意図した絞り）" }),
      protectedRoute(c, { id: "arena-to-box", from: "primaryLandmarkAccess", to: "imperialBox", waypoints: routes.toBox, purpose: "砂から北へ、絨毯の階段を上って皇帝席へ" }),
      protectedRoute(c, { id: "box-to-throne", from: "imperialBox", to: "exit", waypoints: routes.toThrone, purpose: "皇帝席の絨毯の上を玉座の前へ" }),
      protectedRoute(c, { id: "arena-to-east", from: "primaryLandmarkAccess", to: "eastGate", waypoints: routes.toEast, purpose: "東の剣闘士の門へ" }),
      protectedRoute(c, { id: "arena-to-west", from: "primaryLandmarkAccess", to: "westGate", waypoints: routes.toWest, purpose: "西の剣闘士の門へ" }),
      protectedRoute(c, { id: "arena-to-breach", from: "primaryLandmarkAccess", to: "collapsedBreach", waypoints: routes.toBreach, purpose: "崩れた観客席の斜面を登り、北西の裂け目へ" })
    ],
    visualSelfQa: SELF_QA["fm25-04"],
    intendedEnclosures: []
  };
  debugDump(c, "fm25-04");
  return { c, scene, review, repair, routes };
}

export function arenaSource() {
  const { c, scene, review } = designArena();
  return toSource(c, {
    canonicalId: "FM25-04",
    id: "fm25-04",
    name: "円形闘技場",
    description: "午後の円形闘技場。長い暗い通路を抜けると石の観客席に囲まれた黄金の砂の闘技場が開け、北に皇帝席、北西の四分の一は崩れ落ちている。",
    tags: ["fixed-map-200", "fm-25", "ancient-ruins", "arena", "amphitheatre", "collapse", "ring"],
    visualScene: scene.id,
    audioScene: "fantasy-ruins:audio-oracle-plaza",
    package: PACKAGE,
    scene,
    review
  });
}
