// FM25-01 ピラミッド内部 — the spiral of the sun.
//
// The inside of a pyramid is a square, so the map is a square: three corridors, one
// inside the other, torch-lit and painted with friezes of gold, turquoise and red. Each
// corridor is a ring with one door in and one rubble plug that forces the way, so the
// visitor winds clockwise — outer ring, middle ring, inner ring — about 270 steps
// through ever lighter floors (black, brown, ochre) until the great door on the south
// axis opens on the Sun Sanctum: a thirteen-wide room whose floor is itself a pyramid
// seen from above, stepped squares from dark stone to white gold, a gold capstone
// altar at the heart and a shaft of light falling on it from the apex.
// Ring + Layered + Reveal; the densest and darkest small map of the pack.
import { PACKAGE, Canvas, BASE_PALETTE, debugDump, hash2, makeScene, near, placeAll, placeDecos, protectedRoute, reserveRoute, routeBetween, ruinsKit, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 49, H = 49;
const CX = 24, CY = 24;
// ring bounds: [outer, inner] of each corridor (inclusive), wall thickness 2 between rings
const A = [3, 45], A_IN = [6, 42], B = [8, 40], B_IN = [11, 37], C = [13, 35], C_IN = [16, 32];
const SANCTUM = [18, 30];

const box = (x0, y0, x1, y1, fn) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) fn(x, y); };

export function designPyramid() {
  const c = new Canvas({ width: W, height: H, seed: 2501 });
  ruinsKit(c);

  // ================================================================ terrain
  c.fillAll("sandstone");
  c.paint((x, y) => c.noise(x, y, 3, 2) > 0.62, "sandstoneDark");
  c.paint((x, y) => c.noise(x + 9, y + 3, 4, 2) > 0.72, "sandstoneDeep");

  // the three corridors (floors get lighter as the ring goes in), each a square annulus 3 wide
  const ring = (outer, inner, floor, joint) => {
    box(outer[0], outer[0], outer[1], outer[1], (x, y) => { c.set(x, y, ((x + y) % 4 === 0 && joint) ? joint : floor); });
    box(inner[0], inner[0], inner[1], inner[1], (x, y) => c.set(x, y, "sandstone"));
  };
  ring(A, A_IN, "tomb", "tombDark");
  ring(B, B_IN, "flagDark", "tomb");
  ring(C, C_IN, "flagWarm", "flagDark");
  // the thick walls between corridors get weathered texture again
  c.paint((x, y) => c.isWall(c.get(x, y)) && c.get(x, y) === c.tok("sandstone") && c.noise(x + 3, y + 5, 3, 2) > 0.6, "sandstoneDark");

  // --- doors: the way in on the south axis, the three doors of the spiral, the great door
  box(CX - 1, 46, CX + 1, 47, (x, y) => c.set(x, y, "tomb"));                      // the entrance passage (south axis)
  box(41, 29, 42, 31, (x, y) => c.set(x, y, "tomb"));                               // outer -> middle ring, on the east side
  box(CX - 1, 11, CX + 1, 12, (x, y) => c.set(x, y, "flagDark"));                   // middle -> inner ring, on the north axis
  box(CX - 2, 31, CX + 2, 32, (x, y) => c.set(x, y, "flagWarm"));                   // the great door into the sanctum, on the south axis
  // --- rubble plugs: a cave-in in each ring on the side that is not the way on
  box(30, 43, 31, 45, (x, y) => c.set(x, y, "earthDark"));                          // outer ring, south-east
  box(38, 26, 40, 27, (x, y) => c.set(x, y, "earthDark"));                          // middle ring, east, north of the door
  box(20, 13, 21, 15, (x, y) => c.set(x, y, "earthDark"));                          // inner ring, north-west of the door
  for (const [px, py] of [[30, 43], [31, 44], [38, 26], [39, 27], [20, 14], [21, 13]]) c.set(px, py, "earth");

  // --- niches: a one-cell alcove in the face of each wall, facing every corridor side, with a guardian in it
  const niches = [];
  const niche = (x, y, side) => { c.set(x, y, "tombDark"); niches.push({ x, y, side }); };
  for (const [a, b, depth] of [[6, 7, 0], [11, 12, 1], [16, 17, 2]]) {
    const mid = 24, span = [mid - 2, mid, mid + 2];
    for (const m of span) if (!((a === 16 && m === 24) || (a === 11 && m === 24))) { niche(a, m, "w"); }
    for (const m of span) niche(48 - a, m, "e");                                   // east faces
    for (const m of span) if (!(a === 6 && m === 24)) niche(m, a, "n");
    for (const m of span) if (!(a === 6 && m === 24) && !(a === 16 && m === 24) ) niche(m, 48 - a, "s");
  }

  // --- friezes: the face of every wall beside a corridor is painted with a band of gold, turquoise and red
  const band = [`pGold`, `pTurq`, `pRed`, `pTurq`];
  const faces = [];
  for (const [outer, inner] of [[A, A_IN], [B, B_IN], [C, C_IN]]) {
    for (let t = outer[0] + 3; t <= outer[1] - 3; t++) { faces.push([t, inner[0], "n"], [t, inner[1], "s"], [inner[0], t, "w"], [inner[1], t, "e"]); }
  }
  // paint the wall columns that face a corridor (the first wall cell inside each ring)
  for (const [x, y] of [
    ...Array.from({ length: 31 }, (_, i) => [6 + i, 6]), ...Array.from({ length: 31 }, (_, i) => [6 + i, 42]),
    ...Array.from({ length: 31 }, (_, i) => [6, 6 + i]), ...Array.from({ length: 31 }, (_, i) => [42, 6 + i]),
    ...Array.from({ length: 27 }, (_, i) => [11 + i, 11]), ...Array.from({ length: 27 }, (_, i) => [11 + i, 37]),
    ...Array.from({ length: 27 }, (_, i) => [11, 11 + i]), ...Array.from({ length: 27 }, (_, i) => [37, 11 + i]),
    ...Array.from({ length: 19 }, (_, i) => [16 + i, 16]), ...Array.from({ length: 19 }, (_, i) => [16 + i, 32]),
    ...Array.from({ length: 19 }, (_, i) => [16, 16 + i]), ...Array.from({ length: 19 }, (_, i) => [32, 16 + i])
  ]) {
    if (c.isWall(c.get(x, y)) && c.get(x, y) !== c.tok("earth") && c.get(x, y) !== c.tok("earthDark")) c.set(x, y, band[(x * 3 + y * 5) % 4 === 0 ? 0 : (x + y) % 2 === 0 ? 1 : (x + y) % 4 === 1 ? 2 : 3]);
  }
  // the walls behind the friezes keep their stone; the frieze's gold appears again on the niche heads
  for (const n of niches) {
    const dx = n.side === "w" ? -1 : n.side === "e" ? 1 : 0, dy = n.side === "n" ? -1 : n.side === "s" ? 1 : 0;
    c.set(n.x + dx, n.y + dy, "pGoldDark");                                       // the back of the niche is a gilded panel
  }

  // --- the Sun Sanctum: a pyramid seen from above, stepped squares from black stone to white gold
  const rings = ["flagBlack", "tomb", "flagWarm", "sandGold", "gold", "lightWarm", "light"];
  box(SANCTUM[0], SANCTUM[0], SANCTUM[1], SANCTUM[1], (x, y) => c.set(x, y, rings[Math.min(Math.abs(x - CX), Math.abs(y - CY)) > 6 ? 0 : 6 - Math.max(Math.abs(x - CX), Math.abs(y - CY))]));
  // the walls of the sanctum are lapis and gold panels (the inner face of the inner wall)
  for (let t = 16; t <= 32; t++) for (const [x, y] of [[t, 17], [t, 31], [17, t], [31, t]]) if (x >= 17 && x <= 31 && y >= 17 && y <= 31 && c.isWall(c.get(x, y))) c.set(x, y, (t % 4 === 0) ? "pGold" : (t % 2 === 0 ? "pLapis" : "pLapisDark"));
  c.seal("sandstoneDeep");

  // ---------------------------------------------------------------- anchors
  const entry = near(c, CX, 47), gallery = near(c, 10, 44), doorOuter = near(c, 42, 30), doorMid = near(c, CX, 12), doorSun = near(c, CX, 31), access = near(c, CX, 29), exit = near(c, CX, 26), niche1 = near(c, 5, 24), quiet = near(c, 44, 44);
  const routes = {
    toGallery: routeBetween(c, [entry.x, entry.y], [gallery.x, gallery.y], { wide: 3 }),
    outer: routeBetween(c, [gallery.x, gallery.y], [doorOuter.x, doorOuter.y], { wide: 3 }),
    middle: routeBetween(c, [doorOuter.x, doorOuter.y], [doorMid.x, doorMid.y], { wide: 3 }),
    inner: routeBetween(c, [doorMid.x, doorMid.y], [doorSun.x, doorSun.y], { wide: 3 }),
    sanctum: routeBetween(c, [doorSun.x, doorSun.y], [access.x, access.y], { wide: 3 }),
    toAltar: routeBetween(c, [access.x, access.y], [exit.x, exit.y], { wide: 2 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 0);
  c.reserve([entry, gallery, doorOuter, doorMid, doorSun, access, exit, niche1, quiet].map(point => [point.x, point.y]));

  // ---------------------------------------------------------------- landmark first
  // the capstone altar and its four gold columns, braziers at the corners of the room
  placeAll(c, [["altarGold", CX, CY], ["columnGold", CX - 3, CY - 3], ["columnGold", CX + 3, CY - 3], ["columnGold", CX - 3, CY + 3], ["columnGold", CX + 3, CY + 3], ["brazierGold", CX - 5, CY - 5], ["brazierGold", CX + 5, CY - 5], ["brazierGold", CX - 5, CY + 5], ["brazierGold", CX + 5, CY + 5], ["guardianGold", CX - 5, CY], ["guardianGold", CX + 5, CY], ["guardianGold", CX, CY - 5]]);
  // guardians in the niches (alternating gold, pale stone and black), jars at their feet
  const kinds = ["guardianGold", "guardian", "guardianBlack", "knight"];
  niches.forEach((n, i) => c.put(kinds[(n.x + n.y + i) % 4], n.x, n.y));
  // doorways: gold columns either side of every door
  placeAll(c, [["columnGold", 43, 28], ["columnGold", 43, 32], ["columnGold", CX - 2, 13], ["columnGold", CX + 2, 13], ["columnGold", CX - 3, 33], ["columnGold", CX + 3, 33]]);
  // braziers at the corners of every ring, lit
  const corners = [[4, 4], [44, 4], [4, 44], [44, 44], [9, 9], [39, 9], [9, 39], [39, 39], [14, 14], [34, 14], [14, 34], [34, 34]];
  for (const [x, y] of corners) c.put("brazier", x, y);
  // the entrance: jars and the sentinel statues
  placeAll(c, [["amphora", CX - 3, 44], ["amphora", CX + 3, 44], ["guardianBlack", CX - 3, 42], ["guardianBlack", CX + 3, 42], ["jar", 5, 40], ["jar", 43, 8], ["amphora", 10, 36], ["jar", 9, 12], ["amphora", 35, 20], ["jar", 14, 33]]);
  // the cave-ins: broken blocks in front of the plugs; a fallen column
  placeAll(c, [["boulderDark", 29, 44], ["brokenGrey", 34, 44], ["boulderDark", 39, 28], ["brokenGrey", 40, 25], ["boulderDark", 19, 14], ["brokenGrey", 22, 15]]);

  // ================================================================ decoration
  // light and dust: runes before every door, cobwebs in corners, bones where the lost ones stopped
  placeDecos(c, [["goldRune", CX, 45], ["goldRune", 43, 30], ["goldRune", CX, 14], ["goldRune", CX, 33], ["goldGlyph", CX, 29], ["goldCircle", CX, 27]]);
  placeDecos(c, [["goldSpark", CX - 1, CY], ["goldSpark", CX + 1, CY], ["goldSpark", CX, CY - 1], ["goldSpark", CX, CY + 1], ["goldCoin", CX - 2, CY + 2], ["goldCoin", CX + 2, CY - 2], ["offering", CX, CY + 1]]);
  placeDecos(c, [["cobweb", 4, 4], ["cobweb", 44, 4], ["cobweb", 4, 44], ["cobweb", 9, 9], ["cobweb", 39, 39], ["cobweb", 14, 14], ["cobweb", 34, 14], ["bonePile", 32, 44], ["skull", 33, 45], ["bone", 37, 28], ["skull", 22, 14], ["bonePile", 18, 15], ["rubble", 31, 42], ["rubble", 39, 25], ["rubble", 21, 16], ["chains", 6, 24]]);
  c.scatterDeco(["rubble", "pebbles", "cobweb", "scratch", "bone"], { region: (x, y) => (x < 16 || x > 32 || y < 16 || y > 32) && c.isFloorAt(x, y), count: 40, spacing: 5, allowOn: s => [c.tok("tomb"), c.tok("flagDark"), c.tok("flagWarm"), c.tok("tombDark")].includes(s) });
  // sealed doors in the friezes: tapestries are not hung where torches are
  placeDecos(c, [["torch", 4, 24], ["torch", 44, 24], ["torch", 24, 4], ["torch", 9, 24], ["torch", 39, 24], ["torch", 24, 9], ["torch", 14, 24], ["torch", 34, 24], ["torch", 24, 34]]);

  const repair = c.ensureConnected(() => "sandstoneDeep");

  // ================================================================ lights
  c.light(CX + 0.5, CY + 0.5, 10, "#fff4c8", 0.7);                                // the shaft of light from the apex
  c.light(CX + 0.5, CY + 0.5, 6, "#ffffff", 0.5);
  for (const [x, y] of [[CX - 5, CY - 5], [CX + 5, CY - 5], [CX - 5, CY + 5], [CX + 5, CY + 5]]) c.light(x + 0.5, y + 0.5, 5, "#ffc860", 0.7, { flicker: 0.04 });
  for (const [x, y] of corners) c.light(x + 0.5, y + 0.5, 5, "#ff9a48", 0.65, { flicker: 0.06 });
  for (const [x, y] of [[4, 24], [44, 24], [24, 4], [9, 24], [39, 24], [24, 9], [14, 24], [34, 24], [24, 34], [CX, 45], [CX, 14]]) c.light(x + 0.5, y + 0.5, 4, "#ffa858", 0.55, { flicker: 0.07 });
  c.light(CX + 0.5, 31.5, 6, "#ffe0a0", 0.6);                                       // the great door glows from within

  const scene = makeScene({
    id: "fm25-01-pyramid-torchlight",
    name: "ピラミッド内部 — 松明と太陽の回廊",
    description: "Torchlight in sandstone: the outer corridors are almost black with pools of orange at every corner; the floors grow lighter ring by ring, and the sanctum at the centre is flooded with white-gold light.",
    palette: { ...BASE_PALETTE, base: "#3a2a1c", secondary: "#8a6a3c", accent: "#f0c850", surface: "#d8b878", emissive: "#ffd070", light: "#fff4c8", leaf: "#5a8a3a", petal: "#e8586a" },
    ambientColor: "#6a4a30",
    ambientIntensity: 0.52,
    fog: { mode: "low-ground", color: "#4a3420", opacity: 0.05, speed: 0.01, scale: 1.4 },
    grading: [{ type: "color-tint", color: "#ff9a50", strength: 0.1 }, { type: "contrast", strength: 0.16 }, { type: "light-bloom", strength: 0.26, blur: 1.6 }, { type: "vignette", strength: 0.38 }]
  });

  const review = {
    sizeTier: "S",
    spatialStructure: ["ring", "layered", "reveal"],
    densityClass: "high",
    themeStatement: "ピラミッド内部。方形の三重の回廊を、松明の光と金・青緑・赤の壁画の帯に導かれて時計回りに螺旋状に進む。外周は黒に近く、内へ進むほど床が明るくなり、最後に南の軸上の大扉が開いて太陽の聖室が現れる。床が段々の方形で、中心の金の頂石の祭壇に頂点から光が降る。",
    primaryLandmark: { description: "太陽の聖室（十三マス四方、床が暗い石から白い金へ段々に明るくなる方形の階段ピラミッドの形、中心に金の頂石の祭壇と四本の金の柱、頂点から降る光）", cells: [[SANCTUM[0], SANCTUM[0]], [SANCTUM[1], SANCTUM[1]]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "南の入口の通路、外周の回廊の手前" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "大扉を抜けた聖室の南側" },
      exit: { ...exit, passableRequired: true, note: "頂石の祭壇の前" },
      exits: [],
      secondaryLandmarks: [{ id: "outerDoor", ...doorOuter, note: "外周から中周への東の扉" }, { id: "middleDoor", ...doorMid, note: "中周から内周への北の扉" }, { id: "greatDoor", ...doorSun, note: "聖室へ入る南の大扉" }, { id: "westNiche", ...niche1, note: "外周の西面の壁龕と守護像" }],
      activityZones: [{ id: "sanctum", ...near(c, CX, CY + 3) }],
      quietZones: [{ id: "deadEndCorner", ...quiet }]
    },
    requiredConnections: [["entry", "outerDoor"], ["outerDoor", "middleDoor"], ["middleDoor", "greatDoor"], ["greatDoor", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "exit"]],
    protectedRoutes: [
      protectedRoute(c, { id: "entry-to-outer-door", from: "entry", to: "outerDoor", waypoints: [...routes.toGallery, ...routes.outer.slice(1)], purpose: "入口から外周の回廊を時計回りにぐるりと回り、東の扉へ", narrowIntent: "三マス幅の回廊の端を通る最短経路（意図した細さ）" }),
      protectedRoute(c, { id: "outer-to-middle", from: "outerDoor", to: "middleDoor", waypoints: routes.middle, purpose: "中周の回廊を回って北の扉へ" }),
      protectedRoute(c, { id: "middle-to-great-door", from: "middleDoor", to: "greatDoor", waypoints: routes.inner, purpose: "内周の回廊を回って聖室の大扉へ" }),
      protectedRoute(c, { id: "door-to-sanctum", from: "greatDoor", to: "primaryLandmarkAccess", waypoints: routes.sanctum, purpose: "大扉を抜けて聖室へ" }),
      protectedRoute(c, { id: "sanctum-to-altar", from: "primaryLandmarkAccess", to: "exit", waypoints: routes.toAltar, purpose: "金の頂石の祭壇の前へ" })
    ],
    visualSelfQa: SELF_QA["fm25-01"],
    intendedEnclosures: []
  };
  debugDump(c, "fm25-01");
  return { c, scene, review, repair, routes };
}

export function pyramidSource() {
  const { c, scene, review } = designPyramid();
  return toSource(c, {
    canonicalId: "FM25-01",
    id: "fm25-01",
    name: "ピラミッド内部",
    description: "松明の光のピラミッド内部。三重の方形の回廊を螺旋状に進み、南の軸の大扉の先に、床が段々のピラミッドの形をした金色の太陽の聖室が開く。",
    tags: ["fixed-map-200", "fm-25", "ancient-ruins", "pyramid", "tomb", "spiral", "corridor", "sanctum"],
    visualScene: scene.id,
    audioScene: "fantasy-sunlands:audio-sun-pyramid-maze",
    package: PACKAGE,
    scene,
    review
  });
}
