// FM25-10 地中に沈んだ都市 — a city that sank into the earth, and a cavern full of its roofs.
//
// An entire city fell into the ground and the ground filled with water. What is left is a
// huge black-teal cavern: a lake with islands that were rooftops and plazas, broken streets
// that only show above the water in places, tilted columns, a drowned hall and — at the
// heart — a round spiral ziggurat that still stands, its spiral ramp winding twice round
// before the gold lantern on the top. A shaft in the roof pours a column of daylight
// straight onto it. Everywhere else the light is the glow of fungus and crystal. The visitor
// comes in by a rubble slope from the south, crosses a broken causeway to the plaza under
// the shaft, and may climb the ziggurat or wander the west quarter's streets and the east
// hall. Organic + Fragmented + Reveal; the only underground map of the pack with water.
import { PACKAGE, Canvas, BASE_PALETTE, blob, curve, debugDump, hash2, makeScene, near, placeAll, placeDecos, protectedRoute, reserveRoute, ringPlace, rowPlace, routeBetween, ruinsKit, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 72, H = 68;
const TX = 38, TY = 25;                                              // the ziggurat

const box = (x0, y0, x1, y1, fn) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) fn(x, y); };

export function designSunken() {
  const c = new Canvas({ width: W, height: H, seed: 2510 });
  ruinsKit(c);

  // ================================================================ terrain
  // the rock all round: dark cave stone, roots hanging from the vault at the edges
  c.fillAll("caveDark");
  c.paint((x, y) => c.noise(x, y, 3, 2) > 0.6, "cave");
  c.paint((x, y) => c.noise(x + 5, y + 7, 4, 2) > 0.74, "caveWarm");
  c.paint((x, y) => c.noise(x + 9, y, 2.4, 2) > 0.8, "rootDark");

  // --- the cavern: an irregular hall full of black water
  const inCavern = (x, y) => ((x + 0.5 - 36) / 33) ** 2 + ((y + 0.5 - 34) / 29) ** 2 <= 1 + (c.noise(x, y, 5, 2) - 0.5) * 0.45;
  c.paint((x, y) => inCavern(x, y), (x, y) => c.noise(x, y, 2.2, 2) > 0.62 ? "deepWaterDark" : "sinkWater");
  c.paint((x, y) => inCavern(x, y) && (!inCavern(x + 1, y) || !inCavern(x - 1, y) || !inCavern(x, y + 1) || !inCavern(x, y - 1)) && c.noise(x, y, 1.6, 2) > 0.4, "root");
  // --- floor: islands, ledges, streets and causeways
  const stoneFloor = (x, y) => c.noise(x, y, 3, 2) > 0.68 ? "mossDeep" : (c.noise(x + 4, y, 2, 2) > 0.52 ? "cobbleMoss" : "flagMoss");
  const shallow = (x, y) => c.noise(x, y, 2.5, 2) > 0.5 ? "shallowMurk" : "shallowTeal";
  const island = (cx, cy, rx, ry, rough, seed, fn = stoneFloor) => c.paint((x, y) => {
    const d = ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2;
    return d <= 1 + (c.noise(x + seed * 7, y + seed * 3, 3, 2) - 0.5) * 2 * rough && d <= 1.6;
  }, fn);
  // the entry: a tunnel of rubble from the south edge, widening to a ledge
  c.stroke(curve([[33, 67], [32, 63], [33, 59]], 8), 2.4, (x, y) => c.noise(x, y, 2, 2) > 0.6 ? "rubble" : "rubbleDark");
  island(33, 55, 11, 5, 0.3, 1, (x, y) => c.noise(x, y, 2.2, 2) > 0.6 ? "rubble" : (c.noise(x + 3, y, 3, 2) > 0.5 ? "mossDeep" : "cobbleMoss"));
  // islands: the west quarter, the plaza round the ziggurat, the east hall, a cove
  island(14, 40, 10, 10, 0.18, 2); island(TX, TY + 3, 12, 12, 0.14, 3); island(54, 29, 10, 9, 0.2, 4); island(61, 47, 6, 5, 0.3, 5);
  // shallows ring every island (walkable, murky)
  c.paint((x, y) => c.isWall(c.get(x, y)) && inCavern(x, y) && [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].some(([dx, dy]) => c.isFloorAt(x + dx, y + dy) && ![c.tok("rubble"), c.tok("rubbleDark")].includes(c.get(x + dx, y + dy)) && c.noise(x, y, 2, 2) > 0.3), shallow);
  // the causeways between them: a broken paved line half under water
  const causeway = (pts, width) => c.stroke(curve(pts, 10), width, (x, y) => c.noise(x, y, 2, 2) > 0.62 ? shallow(x, y) : stoneFloor(x, y));
  causeway([[33, 52], [31, 47], [35, 42], [38, 37]], 1.6);                  // ledge -> plaza
  causeway([[26, 54], [20, 49], [15, 44]], 1.5);                             // ledge -> west quarter
  causeway([[29, 30], [23, 33], [18, 37]], 1.5);                             // plaza -> west quarter
  causeway([[46, 29], [49, 30], [51, 30]], 1.6);                             // plaza -> east hall
  causeway([[56, 35], [59, 41], [61, 45]], 1.5);                             // east hall -> cove
  // --- the ziggurat: rings of stone, a spiral ramp winding twice up its flank to a gold lantern
  const tdist = (x, y) => Math.hypot(x + 0.5 - TX - 0.5, y + 0.5 - TY - 0.5);
  c.paint((x, y) => tdist(x, y) <= 9.6, (x, y) => tdist(x, y) > 7.6 ? ((x + y) % 3 === 0 ? "pStoneDeep" : "pBrown") : tdist(x, y) > 5.4 ? ((x + y) % 3 === 0 ? "pMossStoneDark" : "pStoneDeep") : tdist(x, y) > 3.4 ? ((x * 2 + y) % 3 === 0 ? "pStoneDark" : "pMossStoneDark") : "pGoldDark");
  c.paint((x, y) => tdist(x, y) <= 9.6 && tdist(x, y) > 8.6, (x, y) => (Math.floor(Math.atan2(y - TY, x - TX) * 8) % 2 === 0) ? "pBrown" : "pStoneDeep");     // the rim with pilasters
  const rampCells = [];
  for (let t = 0; t <= 4 * Math.PI; t += 0.012) {
    const a = Math.PI / 2 + t, r = 8.7 - 6.2 * (t / (4 * Math.PI));
    const x = TX + 0.5 + Math.cos(a) * r, y = TY + 0.5 + Math.sin(a) * r;
    rampCells.push([x, y, t]);
  }
  for (const [x, y, t] of rampCells) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const cx = Math.floor(x) + dx, cy = Math.floor(y) + dy;
    if (Math.hypot(cx + 0.5 - x, cy + 0.5 - y) <= 1.15) c.set(cx, cy, (Math.floor(t * 6) % 2 === 0) ? "lightWarm" : "gold");
  }
  c.disc(TX + 0.5, TY + 0.5, 2.4, "gold"); c.disc(TX + 0.5, TY + 0.5, 1.5, "lightWarm");
  // the plaza before it: paved, a ring of flags, the ramp's start
  c.disc(TX + 0.5, TY + 11.5, 3, "flagPale");
  // the part of the tower that has fallen: a bite out of the north-east, rubble and water
  c.paint((x, y) => tdist(x, y) <= 9.6 && tdist(x, y) > 6 && Math.atan2(y - TY, x - TX) > -1.2 && Math.atan2(y - TY, x - TX) < -0.4 && c.noise(x, y, 2, 2) > 0.3 && !rampCells.some(([rx, ry]) => Math.hypot(rx - x, ry - y) < 1.6), (x, y) => c.noise(x + 3, y, 1.6, 2) > 0.55 ? "rubble" : "rubbleDark");
  // --- the west quarter: streets in a grid with house blocks, doors onto the streets
  const house = (x0, y0, x1, y1, doorSide, doorAt) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const edge = x === x0 || x === x1 || y === y0 || y === y1;
      c.set(x, y, edge ? (hash2(x, y, 3) < 0.25 ? "ruinMoss" : "stoneMoss") : "flagMoss");
    }
    const d = doorSide === "n" ? [doorAt, y0] : doorSide === "s" ? [doorAt, y1] : doorSide === "w" ? [x0, doorAt] : [x1, doorAt];
    c.set(d[0], d[1], "cobbleMoss");
  };
  house(7, 33, 11, 37, "s", 9); house(14, 33, 19, 37, "s", 16); house(7, 43, 12, 47, "n", 9); house(15, 43, 20, 47, "n", 18); house(8, 38, 10, 41, "e", 40);
  // streets: floor between the blocks
  box(6, 38, 20, 42, (x, y) => { if (c.isFloorAt(x, y) || !c.isWall(c.get(x, y))) return; if (inCavern(x, y)) c.set(x, y, c.noise(x, y, 2, 2) > 0.7 ? "shallowMurk" : "cobbleMoss"); });
  // --- the east hall: a roofless hall with a nave, aisles and a dais, half flooded
  box(48, 23, 60, 35, (x, y) => { const edge = x === 48 || x === 60 || y === 23 || y === 35; c.set(x, y, edge ? "stoneMoss" : "flagMoss"); });
  box(48, 28, 48, 30, (x, y) => c.set(x, y, "cobbleMoss")); box(54, 35, 56, 35, (x, y) => c.set(x, y, "cobbleMoss"));
  c.paint((x, y) => x > 48 && x < 60 && y > 23 && y < 35 && c.noise(x + 2, y + 6, 2.2, 2) > 0.62, shallow);
  box(52, 24, 56, 26, (x, y) => c.set(x, y, "marbleWarm")); box(53, 25, 55, 25, (x, y) => c.set(x, y, "goldDark"));
  // --- the roots that came down: root walls hanging from the cavern's edge into the water
  for (const [x, y] of [[8, 26], [10, 52], [60, 20], [64, 40], [20, 14], [52, 12], [26, 60], [44, 58]]) blob(c, x, y, 2.2, 1.6, "rootDark", { seed: x + y });
  c.seal("voidBlue");

  // ---------------------------------------------------------------- anchors
  const entry = near(c, 33, 58), ledge = near(c, 33, 53), plazaEdge = near(c, TX, TY + 12), plazaEntry = near(c, TX, TY + 10), access = near(c, TX, TY + 9), exit = near(c, TX, TY), west = near(c, 14, 40), east = near(c, 54, 29), cove = near(c, 61, 47), hall = near(c, 54, 27), quiet = near(c, 63, 50);
  const routes = {
    toLedge: routeBetween(c, [entry.x, entry.y], [ledge.x, ledge.y], { wide: 2 }),
    toPlaza: routeBetween(c, [ledge.x, ledge.y], [plazaEdge.x, plazaEdge.y], { wide: 1 }),
    toRamp: routeBetween(c, [plazaEdge.x, plazaEdge.y], [access.x, access.y], { wide: 1 }),
    spiral: routeBetween(c, [access.x, access.y], [exit.x, exit.y], { wide: 1 }),
    toWest: routeBetween(c, [ledge.x, ledge.y], [west.x, west.y], { wide: 1 }),
    westToPlaza: routeBetween(c, [west.x, west.y], [plazaEdge.x, plazaEdge.y], { wide: 1 }),
    toEast: routeBetween(c, [plazaEdge.x, plazaEdge.y], [east.x, east.y], { wide: 1 }),
    toCove: routeBetween(c, [east.x, east.y], [cove.x, cove.y], { wide: 1 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 0);
  c.reserve([entry, ledge, plazaEdge, plazaEntry, access, exit, west, east, cove, hall, quiet].map(point => [point.x, point.y]));

  // ---------------------------------------------------------------- landmark first
  // the gold lantern on the ziggurat's top and the guardians of the ramp's feet
  placeAll(c, [["crystalGold", TX, TY], ["brazierGold", TX - 1, TY + 1], ["brazierGold", TX + 1, TY + 1], ["guardianOvergrown", TX - 3, TY + 12], ["guardianOvergrown", TX + 3, TY + 12], ["brokenMoss", TX - 5, TY + 11], ["archMoss", TX + 5, TY + 11], ["obeliskDark", TX - 8, TY + 9], ["runeStoneBlue", TX + 8, TY + 9]], { snap: 1 });
  // tilted columns and broken arches of the drowned city in the plaza and the shallows
  placeAll(c, [["brokenMoss", TX - 10, TY + 4], ["brokenGrey", TX + 10, TY + 6], ["archMoss", TX - 9, TY + 13], ["columnOvergrown", TX + 9, TY + 14], ["boulderMoss", TX - 12, TY + 8], ["brokenOvergrown", TX + 12, TY + 11]]);
  // west quarter: carts, jars, a well, a statue half-sunk in the street, lamp-lit doorways
  placeAll(c, [["well", 13, 40], ["jar", 8, 40], ["amphora", 19, 41], ["cart", 17, 39], ["guardianOvergrown", 11, 41], ["brokenMoss", 7, 42], ["bench", 9, 35], ["crates", 16, 35], ["columnOvergrown", 18, 45], ["shelf", 12, 36]]);
  // east hall: two files of columns, an altar on the dais, statues in the aisles
  rowPlace(c, ["columnOvergrown", "brokenMoss", "columnGrey"], { x0: 51, y0: 28, x1: 51, y1: 33, step: 2 });
  rowPlace(c, ["brokenMoss", "columnGrey", "columnOvergrown"], { x0: 57, y0: 28, x1: 57, y1: 33, step: 2 });
  placeAll(c, [["altarOvergrown", 54, 25], ["guardianOvergrown", 52, 25], ["guardianOvergrown", 56, 25], ["sarcophagusDamaged", 59, 33], ["coffinDark", 49, 33], ["archMoss", 54, 34]]);
  // fungus and crystal: giant mushrooms at the water's edge, crystal clusters on the cove
  placeAll(c, [["mushroom", 22, 52], ["mushroom", 41, 56], ["mushroom", 28, 56], ["mushroomWarm", 45, 52], ["mushroom", TX - 12, TY - 2], ["mushroom", 62, 44], ["mushroom", 59, 50], ["crystal", 63, 48], ["crystal", 60, 51], ["crystal", 64, 45], ["crystalGold", 62, 46], ["mushroom", 10, 36], ["mushroom", 6, 44], ["crystal", 20, 36]]);
  placeAll(c, [["roots", 24, 56], ["roots", 40, 58], ["boulderDark", 30, 60], ["boulderDark", 37, 61], ["spireDark", 27, 58], ["spire", 41, 60], ["roots", 12, 48], ["roots", 56, 38], ["tideRock", 25, 36], ["tideRock", 47, 40], ["tideRock", 30, 44]]);

  // ================================================================ decoration
  placeDecos(c, [["blueSpark", TX - 2, TY + 11], ["blueSpark", TX + 2, TY + 11], ["goldSpark", TX - 1, TY - 1], ["goldSpark", TX + 1, TY], ["blueRune", TX, TY + 12], ["blueGlyph", TX - 4, TY + 12], ["blueGlyph", TX + 4, TY + 12], ["goldRune", TX, TY + 2], ["stardust", TX, TY + 4], ["offering", TX, TY + 1]]);
  c.scatterDeco(["mushroomSmall", "fern", "mossPatch", "lichen", "hangingVine", "leaves", "ivy", "pebbles", "bone", "cobweb"], { region: (x, y) => c.isFloorAt(x, y), count: 190, spacing: 1.9, allowOn: s => [c.tok("mossDeep"), c.tok("cobbleMoss"), c.tok("flagMoss"), c.tok("rubble"), c.tok("rubbleDark")].includes(s) });
  c.scatterDeco(["reed", "cattail", "lilyPad", "duckweed", "mudBubbles"], { region: (x, y) => c.isFloorAt(x, y) && [c.tok("shallowMurk"), c.tok("shallowTeal")].includes(c.get(x, y)), count: 60, spacing: 2.4, allowOn: s => [c.tok("shallowMurk"), c.tok("shallowTeal")].includes(s) });
  c.scatterDeco(["blueSpark", "crystal", "stardust", "sparkRune"], { region: (x, y) => c.isFloorAt(x, y) && (x < 24 || x > 46 || y > 46), count: 26, spacing: 5, allowOn: s => true });
  placeDecos(c, [["skull", 29, 56], ["bonePile", 36, 55], ["rope", 33, 57], ["tools", 31, 55], ["sack", 35, 54], ["torn", 30, 53]]);

  const repair = c.ensureConnected(() => "sinkWater");

  // ================================================================ lights
  c.light(TX + 0.5, TY + 0.5, 13, "#e4f2ff", 0.26);                                   // the shaft of daylight from the roof
  c.light(TX + 0.5, TY + 0.5, 4, "#ffffff", 0.22);
  c.light(TX + 0.5, TY + 11.5, 9, "#d8eeff", 0.3);                                    // the plaza
  for (const [x, y, r, col, i] of [[22, 52, 6, "#58f0e0", 0.55], [41, 56, 6, "#58f0e0", 0.5], [28, 56, 5, "#58f0e0", 0.5], [45, 52, 5, "#ffc890", 0.5], [26, 38, 6, "#58f0e0", 0.5], [62, 47, 8, "#7ae8ff", 0.65], [10, 36, 5, "#58f0e0", 0.5], [6, 44, 5, "#58f0e0", 0.45], [20, 36, 5, "#7ae8ff", 0.5], [54, 27, 8, "#9ad8ff", 0.4], [14, 40, 9, "#8ad8d0", 0.35]]) c.light(x + 0.5, y + 0.5, r, col, i, { flicker: 0.02 });
  c.light(33.5, 55.5, 8, "#ffd8a0", 0.4);                                             // a lantern left on the ledge

  const scene = makeScene({
    id: "fm25-10-sunken-glow",
    name: "地中に沈んだ都市 — 光の柱と燐光",
    description: "Black-teal depths: one white shaft of daylight on the ziggurat, the rest of the cavern lit only by the green-blue glow of giant fungus and crystal, mist low on the water.",
    palette: { ...BASE_PALETTE, base: "#0e2a30", secondary: "#2a6a70", accent: "#58f0e0", surface: "#8ac8c0", emissive: "#7ae8ff", light: "#f0f8ff", leaf: "#2a8a6a", petal: "#58f0e0" },
    theme: "core:scene-wetland-fungal",
    ambientColor: "#3a6a78",
    ambientIntensity: 0.44,
    fog: { mode: "layered-noise", color: "#2a5a60", opacity: 0.13, speed: 0.02, scale: 1.4 },
    grading: [{ type: "color-tint", color: "#40c8b8", strength: 0.1 }, { type: "contrast", strength: 0.16 }, { type: "light-bloom", strength: 0.4, blur: 1.8 }, { type: "vignette", strength: 0.38 }]
  });

  const review = {
    sizeTier: "L",
    spatialStructure: ["organic", "fragmented", "reveal"],
    densityClass: "medium",
    themeStatement: "地中に沈んだ都市。かつて都市だった場所が地下に落ち、黒緑の水が満ちた巨大な洞窟。屋根や広場の島、半ば水没した石畳の堤道、傾いた円柱、水没した大広間。中心に螺旋の坂が二周する円形のジッグラトが立ち、天井の縦穴から降る光の柱がその頂の金の灯火を照らす。他は巨大な茸と水晶の燐光だけ。",
    primaryLandmark: { description: "光の柱に照らされる円形の螺旋ジッグラト（二周する螺旋の坂、同心円の石の段、頂の金の灯火、北東の崩落、足元の広場と守護像）", cells: [[TX - 10, TY - 10], [TX + 10, TY + 15]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "地上から崩れ落ちた瓦礫の斜面の下" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "ジッグラトの足元、螺旋の坂の入口" },
      exit: { ...exit, passableRequired: true, note: "頂の金の灯火の前" },
      exits: [],
      secondaryLandmarks: [{ id: "ledge", ...ledge, note: "洞窟の入口の岩棚" }, { id: "plaza", ...plazaEdge, note: "ジッグラトの前の広場" }, { id: "westQuarter", ...west, note: "西の街区（碁盤目の街路と家）" }, { id: "eastHall", ...east, note: "水没した東の大広間" }, { id: "crystalCove", ...cove, note: "水晶と茸の入江" }],
      activityZones: [{ id: "plazaFloor", ...near(c, TX + 4, TY + 11) }],
      quietZones: [{ id: "coveEdge", ...quiet }]
    },
    requiredConnections: [["entry", "ledge"], ["ledge", "plaza"], ["plaza", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "exit"], ["ledge", "westQuarter"], ["westQuarter", "plaza"], ["plaza", "eastHall"], ["eastHall", "crystalCove"]],
    protectedRoutes: [
      protectedRoute(c, { id: "slope-to-ledge", from: "entry", to: "ledge", waypoints: routes.toLedge, purpose: "瓦礫の斜面を降りて岩棚へ", narrowIntent: "崩れたトンネルの細い道（意図した細さ）" }),
      protectedRoute(c, { id: "ledge-to-plaza", from: "ledge", to: "plaza", waypoints: routes.toPlaza, purpose: "水没した堤道を北へ、ジッグラトの広場へ", narrowIntent: "水に半ば沈んだ堤道（意図した細さ）" }),
      protectedRoute(c, { id: "plaza-to-ramp", from: "plaza", to: "primaryLandmarkAccess", waypoints: routes.toRamp, purpose: "広場から螺旋の坂の入口へ", narrowIntent: "坂の入口（意図した細さ）" }),
      protectedRoute(c, { id: "spiral", from: "primaryLandmarkAccess", to: "exit", waypoints: routes.spiral, purpose: "螺旋の坂を二周して頂の灯火へ", narrowIntent: "螺旋の坂（意図した細さ）" }),
      protectedRoute(c, { id: "ledge-to-west", from: "ledge", to: "westQuarter", waypoints: routes.toWest, purpose: "岩棚から西の街区へ", narrowIntent: "水の中の堤道（意図した細さ）" }),
      protectedRoute(c, { id: "west-to-plaza", from: "westQuarter", to: "plaza", waypoints: routes.westToPlaza, purpose: "西の街区から広場へ戻る", narrowIntent: "水の中の堤道（意図した細さ）" }),
      protectedRoute(c, { id: "plaza-to-east", from: "plaza", to: "eastHall", waypoints: routes.toEast, purpose: "広場から東の大広間へ", narrowIntent: "水の中の堤道（意図した細さ）" }),
      protectedRoute(c, { id: "east-to-cove", from: "eastHall", to: "crystalCove", waypoints: routes.toCove, purpose: "大広間の南から水晶の入江へ", narrowIntent: "水の中の堤道（意図した細さ）" })
    ],
    visualSelfQa: SELF_QA["fm25-10"],
    intendedEnclosures: []
  };
  debugDump(c, "fm25-10");
  return { c, scene, review, repair, routes };
}

export function sunkenSource() {
  const { c, scene, review } = designSunken();
  return toSource(c, {
    canonicalId: "FM25-10",
    id: "fm25-10",
    name: "地中に沈んだ都市",
    description: "地下に沈んだ都市の洞窟。黒い水に浮かぶ屋根と広場の島を堤道でつなぎ、光の柱に照らされた螺旋のジッグラトの坂を頂の金の灯火まで上る。",
    tags: ["fixed-map-200", "fm-25", "ancient-ruins", "sunken-city", "underground", "ziggurat", "water", "fragmented"],
    visualScene: scene.id,
    audioScene: "fantasy-ruins:audio-sunken-stair-temple",
    package: PACKAGE,
    scene,
    review
  });
}
