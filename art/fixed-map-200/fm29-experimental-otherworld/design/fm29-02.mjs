// FM29-02 本棚でできた都市 — the city of shelves.
//
// Every building is one bookcase the size of a block: its walls are drawn as rows of
// book spines between dark shelf boards, each district in the colours of its subject —
// the warm west is Fiction, the cool east is Science. The streets are the gaps between
// the cases, paved with paper and carpet runners, and a long avenue runs north from the
// arrival steps past the two districts to Index Square and the Tower of the Index: a
// fifteen-wide stack of book covers in rings, brighter inward, with a south gate onto a
// reading court where a celestial globe stands among four pedestals of open books.
// Axis + Landmark Chain + Layered; the grid of alleys is the pack's one orthogonal city.
import { PACKAGE, Canvas, debugDump, hash2, look, makeScene, near, placeAll, placeDecos, protectedRoute, reserveRoute, routeBetween, toSource, worldKit } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 72, H = 64;
const AX = 35;                                              // avenue: x 35..38
const box = (x0, y0, x1, y1, fn) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) fn(x, y); };

export function designBooks() {
  const c = new Canvas({ width: W, height: H, seed: 2902 });
  const K = worldKit(c);

  // ---------------------------------------------------------------- vocabulary
  K.pf("paper", "#efe4c8", 0.7, 1.08);
  K.pf("paperWarm", "#e8d4a8", 0.8, 1.04);
  K.pf("paperDark", "#c8b488", 0.8, 0.92);
  K.pf("carpet", "#a8322a", 1.1, 0.96);
  K.pf("carpetBlue", "#2a4a98", 1.1, 0.9);
  K.pf("carpetGold", "#d8a838", 1.1, 1.05);
  K.sf("woodAlley", "surface-wood-floor", look("#b88a58", 0.9, 0.94));
  K.sf("woodAlleyDark", "surface-wood-floor", look("#7a5636", 0.9, 0.8));
  K.pf("marble", "#f0eadc", 0.4, 1.1);
  K.pf("marbleGrey", "#c0bcb4", 0.5, 0.96);
  K.pf("gold", "#ecc258", 1.05, 1.14);
  K.pf("lapis", "#2c58b0", 1.05, 0.9);
  K.pf("ink", "#2a2438", 0.7, 0.55);
  K.sf("grass", "surface-grass", look("#7ab058", 0.95, 0.98));
  // the shelf boards and the spines (flat paint; one tone per spine)
  K.pw("board", "#4a3220");
  K.pw("boardLight", "#8a6038");
  K.pw("top", "#d8b060");
  K.pw("mask", "#241a14");
  const SPINES = {
    fiction: ["#c8483a", "#e07a3a", "#d8a838", "#8a3a6a", "#a8402a", "#e8c068", "#b8603a", "#6a2a3a"],
    science: ["#2a5aa8", "#3a8ab8", "#58a8a0", "#7a8aa8", "#2a3a78", "#a8c0d8", "#3a6a68", "#586888"],
    index: ["#2a2a6a", "#6a2a3a", "#2a5a4a", "#7a5a2a", "#4a2a5a", "#2a4a6a"],
    neutral: ["#a89878", "#c8b898", "#8a7a5a", "#d8c8a0", "#6a5a42", "#b8a888"]
  };
  for (const [kind, list] of Object.entries(SPINES)) list.forEach((color, i) => K.pw(`${kind}${i}`, color));
  K.pw("titleGold", "#f0c850");
  K.pw("coverA", "#7a2a3a"); K.pw("coverB", "#2a3a7a"); K.pw("coverC", "#2a6a4a"); K.pw("coverD", "#8a5a2a"); K.pw("coverE", "#5a2a7a"); K.pw("coverF", "#2a6a7a");
  K.pw("coverBright", "#c8603a"); K.pw("coverBrightB", "#e8b040"); K.pw("coverBrightC", "#3a9a8a");

  K.o("shelf", "bookshelf", { body: "#7a5636", surface: "#a8784a", trim: "#3a2616" });
  K.o("shelfBlue", "bookshelf", { body: "#3a4a78", surface: "#5a78b8", trim: "#1a2440" });
  K.o("table", "long-table", { body: "#a8784a", surface: "#d0a070", trim: "#5a3a1e" });
  K.o("chair", "chair", { body: "#8a5a3a", surface: "#c08a5a", trim: "#4a2a14" });
  K.o("round", "round-table", { body: "#a8784a", surface: "#d0a070", trim: "#5a3a1e" });
  K.o("globe", "celestial-globe", { body: "#2a4a98", surface: "#58a0e0", trim: "#c8962c", metal: "#e8c458", emissive: "#a8e0ff" });
  K.o("pedestal", "spellbook-pedestal", { body: "#c8b488", surface: "#f0e4c0", trim: "#7a6a44", metal: "#e8c458", emissive: "#fff0b0" });
  K.o("astrolabe", "astrolabe", { body: "#c8962c", surface: "#f0c850", trim: "#7a5418", metal: "#e8c458", emissive: "#fff0b0" });
  K.o("lantern", "stone-lantern", { body: "#c8b488", surface: "#f0e4c0", trim: "#7a6a44", emissive: "#ffd890" });
  K.o("column", "stone-column", { body: "#e8e0cc", surface: "#f8f2e2", trim: "#a8a08a" });
  K.o("bench", "bench", { body: "#8a5a3a", surface: "#c08a5a", trim: "#4a2a14" });
  K.o("armor", "armor-stand", { body: "#9a9aa8", surface: "#c8c8d8", trim: "#4a4a58" });
  K.o("cart", "handcart", { body: "#8a5a3a", surface: "#c08a5a", trim: "#4a2a14" });
  K.o("crate", "crate-stack", { body: "#8a5a3a", surface: "#c08a5a", trim: "#4a2a14" });
  K.o("tree", "broadleaf-tree");
  K.o("hedge", "hedge-block");

  K.d("book", "book"); K.d("books", "book-stack"); K.d("scroll", "scroll"); K.d("candle", "candle"); K.d("candles", "candle-cluster");
  K.d("page", "levitating-page", { base: "#f0e4c0", secondary: "#fffaf0", line: "#7a6a4a", accent: "#e8b030", emissive: "#fff0b0", outline: "#4a3a22" });
  K.d("crane", "paper-crane", { base: "#f0e4c0", secondary: "#fffaf0", line: "#c8483a", accent: "#e8b030", emissive: "#fff0b0", outline: "#4a3a22" });
  K.d("ink", "ink-splash"); K.d("lamp", "street-lamp"); K.d("sign", "signboard"); K.d("rune", "floating-rune"); K.d("glyph", "rune-glyph", { base: "#c89a2c", secondary: "#f0c850", line: "#fff0b0", accent: "#ffd860", emissive: "#fff0b0", outline: "#5a3e10" });
  K.d("rug", "rug"); K.d("cushion", "cushion"); K.d("plant", "potted-plant"); K.d("stardust", "stardust"); K.d("poster", "poster"); K.d("tuft", "grass-tuft"); K.d("flower", "flower");

  // ------------------------------------------------------------------ helpers
  // a bookcase building: spines between boards, a gold roofline, a darker shadow row at the foot
  const bookcase = (x0, y0, x1, y1, kind, seed) => {
    const list = SPINES[kind];
    box(x0, y0, x1, y1, (x, y) => {
      const row = y - y0;
      if (row === 0) return c.set(x, y, "top");
      if (row % 4 === 1) return c.set(x, y, row === 1 ? "boardLight" : "board");
      const shelf = Math.floor(row / 4);
      const cell = Math.floor(hash2(x, shelf, seed) * list.length);
      if (y === y1) return c.set(x, y, "board");
      c.set(x, y, `${kind}${cell}`);
    });
  };

  // ================================================================ terrain
  c.fillAll("paper");
  c.paint((x, y) => c.noise(x, y, 6, 2) > 0.62, "paperWarm");
  c.seal("mask");
  // streets: the avenue (a carpet runner down the middle), cross streets
  const hStreets = [34, 46, 56], vStreets = { west: [15, 26], east: [47, 58] };
  box(AX, 6, AX + 3, H - 2, (x, y) => c.set(x, y, x === AX + 1 || x === AX + 2 ? "carpet" : "paperDark"));
  box(AX + 1, 6, AX + 2, H - 2, (x, y) => c.set(x, y, (y % 6 === 0) ? "carpetGold" : "carpet"));
  for (const y of hStreets) box(1, y, W - 2, y + 3, (x, y2) => { if (x < AX || x > AX + 3) c.set(x, y2, "woodAlley"); });
  for (const x of vStreets.west) box(x, 22, x + 3, H - 2, (cx, cy) => c.set(cx, cy, "woodAlley"));
  for (const x of vStreets.east) box(x, 22, x + 3, H - 2, (cx, cy) => c.set(cx, cy, "woodAlley"));

  // the quarters north of the square, either side of the Tower: History in browns, the Index quarter in dark jewel colours
  box(15, 2, 18, 21, (x, y) => c.set(x, y, "woodAlley")); box(47, 2, 50, 21, (x, y) => c.set(x, y, "woodAlley")); box(58, 2, 61, 21, (x, y) => c.set(x, y, "woodAlley"));
  box(1, 11, 27, 14, (x, y) => c.set(x, y, "woodAlley")); box(45, 11, 70, 14, (x, y) => c.set(x, y, "woodAlley"));
  for (const [ya, yb] of [[2, 10], [15, 21]]) {
    for (const [xa, xb] of [[1, 14], [19, 26]]) bookcase(xa, ya, xb, yb, "neutral", 30 + xa + ya);
    for (const [xa, xb] of [[51, 57], [62, 70]]) bookcase(xa, ya, xb, yb, "index", 40 + xa + ya);
  }
  // the blocks: bookcases (and a few reading courts) between the streets
  const blocks = [];
  const rowsY = [[23, 33], [38, 45], [50, 55], [60, 62]];
  const colsW = [[1, 14], [19, 25], [30, 34]];
  const colsE = [[39, 46], [51, 57], [62, 70]];
  for (const [ya, yb] of rowsY) {
    for (const [xa, xb] of colsW) if (xb - xa >= 3) blocks.push({ x0: xa, y0: ya, x1: xb, y1: yb, side: "w" });
    for (const [xa, xb] of colsE) if (xb - xa >= 3) blocks.push({ x0: xa, y0: ya, x1: xb, y1: yb, side: "e" });
  }
  const courts = [];
  blocks.forEach((b, i) => {
    const wide = b.x1 - b.x0 >= 12 && b.y1 - b.y0 >= 8;
    const court = (i === 4 || i === 9 || i === 13) && b.y1 - b.y0 >= 4 && b.y0 > 36;                 // a few reading courts open to the street
    if (court) { courts.push(b); box(b.x0, b.y0, b.x1, b.y1, (x, y) => c.set(x, y, "grass")); return; }
    bookcase(b.x0, b.y0, b.x1, b.y1, b.side === "w" ? "fiction" : "science", 11 + i);
    if (wide) box(b.x0 + 4, b.y0 + 3, b.x0 + 6, b.y1 - 2, (x, y) => c.set(x, y, "woodAlleyDark"));         // a passage through the big cases: an arcade
  });
  // the avenue's frontage: marble colonnade strips along the carpet
  box(AX - 1, 35, AX - 1, H - 2, (x, y) => c.set(x, y, "marbleGrey"));
  box(AX + 4, 35, AX + 4, H - 2, (x, y) => c.set(x, y, "marbleGrey"));
  // the arrival steps at the south: a flight of paper-white stairs widening to the avenue's foot
  box(AX - 3, 59, AX + 6, 62, (x, y) => c.set(x, y, ((y + 1) % 2 === 0) ? "marble" : "paper"));

  // --- Index Square and the Tower of the Index
  box(24, 23, 49, 32, (x, y) => c.set(x, y, (x + y) % 2 === 0 ? "marble" : "marbleGrey"));                     // the square: a checker of marble
  c.disc(AX + 2, 28, 3.6, "lapis"); c.disc(AX + 2, 28, 2.2, "gold"); c.disc(AX + 2, 28, 1.2, "marble");        // a compass rose in the square
  const TX0 = 28, TY0 = 5, TX1 = 44, TY1 = 21;                                                                  // the tower, 17 x 17
  const covers = ["coverA", "coverB", "coverC", "coverD", "coverE", "coverF"];
  const brightCovers = ["coverBright", "coverBrightB", "coverBrightC"];
  for (let ring = 0; ring < 4; ring++) {
    const x0 = TX0 + ring * 2, y0 = TY0 + ring * 2, x1 = TX1 - ring * 2, y1 = TY1 - ring * 2;
    box(x0, y0, x1, y1, (x, y) => {
      if (Math.min(x - x0, x1 - x, y - y0, y1 - y) > 0 && ring < 3 && false) return;
      const stripe = Math.floor((ring === 0 ? y - y0 : (x - x0) + (y - y0)) / 2);
      c.set(x, y, ring >= 2 ? brightCovers[(stripe + ring) % 3] : covers[(stripe + ring * 2) % 6]);
      if ((y - y0) % 4 === 3 && ring % 2 === 0) c.set(x, y, "titleGold");
    });
  }
  // chamfer the corners of the tower so it reads as a stacked, rounded mass
  for (const [cx, cy] of [[TX0, TY0], [TX1, TY0], [TX0, TY1], [TX1, TY1]]) for (let d = 0; d < 3; d++) for (let e = 0; e < 3 - d; e++) c.set(cx + (cx === TX0 ? d : -d), cy + (cy === TY0 ? e : -e), "paper");
  // the reading court at the tower's heart, and the gate through the rings
  box(32, 9, 40, 17, (x, y) => c.set(x, y, (x + y) % 2 === 0 ? "marble" : "paper"));
  box(33, 10, 39, 16, (x, y) => c.set(x, y, "carpetBlue"));
  box(34, 11, 38, 15, (x, y) => c.set(x, y, "carpetGold"));
  box(AX + 1, 17, AX + 2, TY1, (x, y) => c.set(x, y, "carpet"));
  box(AX, 17, AX + 3, TY1, (x, y) => { c.set(x, y, "carpet"); if (x === AX || x === AX + 3) c.set(x, y, "gold"); });
  box(AX, TY1 + 1, AX + 3, 22, (x, y) => c.set(x, y, "carpet"));
  c.seal("mask");

  // ---------------------------------------------------------------- landmark first
  placeAll(c, [["globe", 36, 13]], { snap: 0 });
  placeAll(c, [["pedestal", 34, 11], ["pedestal", 38, 11], ["pedestal", 34, 15], ["pedestal", 38, 15]], { snap: 0 });
  placeAll(c, [["astrolabe", 36, 11], ["astrolabe", 36, 15]], { snap: 0 });

  // ---------------------------------------------------------------- anchors
  const entry = near(c, 36, 61), avenue = near(c, 36, 52), square = near(c, 36, 28), access = near(c, 36, 17);
  const fiction = near(c, 8, 44), science = near(c, 64, 44), court = near(c, 24, 28), exit = near(c, 12, 28);
  const alleyW = near(c, 16, 52), alleyE = near(c, 57, 52);
  const courtWest = courts[0] ? near(c, Math.floor((courts[0].x0 + courts[0].x1) / 2), Math.floor((courts[0].y0 + courts[0].y1) / 2)) : near(c, 8, 52);
  const routes = {
    toAvenue: routeBetween(c, [entry.x, entry.y], [avenue.x, avenue.y], { wide: 3 }),
    toSquare: routeBetween(c, [avenue.x, avenue.y], [square.x, square.y], { wide: 3 }),
    toTower: routeBetween(c, [square.x, square.y], [access.x, access.y], { wide: 3 }),
    toFiction: routeBetween(c, [avenue.x, avenue.y], [fiction.x, fiction.y], { wide: 3 }),
    toScience: routeBetween(c, [avenue.x, avenue.y], [science.x, science.y], { wide: 3 }),
    toExit: routeBetween(c, [square.x, square.y], [exit.x, exit.y], { wide: 3 }),
    toCourt: routeBetween(c, [fiction.x, fiction.y], [courtWest.x, courtWest.y], { wide: 2 }),
    toAlleyE: routeBetween(c, [science.x, science.y], [alleyE.x, alleyE.y], { wide: 3 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);
  c.reserve([entry, avenue, square, access, fiction, science, court, exit, alleyW, alleyE, courtWest].map(point => [point.x, point.y]));

  // ================================================================ dressing
  // the reading court: lanterns of gold light round the globe
  placeAll(c, [["lantern", 33, 9], ["lantern", 39, 9], ["lantern", 33, 17], ["lantern", 39, 17], ["bench", 32, 13], ["bench", 40, 13]], { snap: 1 });
  // the square: columns in two rows, lanterns, benches round the compass rose
  placeAll(c, [["column", 25, 24], ["column", 25, 31], ["column", 48, 24], ["column", 48, 31], ["column", 31, 24], ["column", 42, 24], ["column", 31, 31], ["column", 42, 31], ["bench", 29, 28], ["bench", 44, 28], ["lantern", 34, 31], ["lantern", 39, 31]], { snap: 1 });
  // the avenue: a lantern every ten cells, armour stands and carts at the cross streets
  for (let y = 58; y >= 36; y -= 6) { c.put("lantern", AX - 1, y); c.put("lantern", AX + 4, y); }
  placeAll(c, [["armor", AX - 1, 44], ["armor", AX + 4, 44], ["cart", 33, 48], ["crate", 41, 52]], { snap: 1 });
  // alleys: reading nooks (table + chairs + a shelf case face) at the crossings
  for (const [x, y] of [[8, 35], [21, 47], [10, 57], [20, 35], [50, 35], [62, 47], [54, 57], [66, 35]]) placeAll(c, [["table", x, y], ["chair", x, y + 1], ["chair", x + 1, y + 1]], { snap: 1 });
  // the reading courts: shelves round the edge, tables, a tree
  courts.forEach((b, i) => {
    for (let x = b.x0; x <= b.x1; x += 2) c.put(i % 2 ? "shelf" : "shelfBlue", x, b.y0, { removable: true });
    placeAll(c, [["round", Math.floor((b.x0 + b.x1) / 2), Math.floor((b.y0 + b.y1) / 2)], ["chair", Math.floor((b.x0 + b.x1) / 2) - 1, Math.floor((b.y0 + b.y1) / 2) + 1], ["tree", b.x0 + 1, b.y1 - 1]], { snap: 2 });
  });
  // loose books and pages: floating pages above the avenue, books beside shelves, ink where a case is leaking
  c.scatterDeco(["page", "crane"], { region: (x, y) => c.isFloorAt(x, y) && x >= AX - 2 && x <= AX + 5 && y >= 24, count: 26, spacing: 3.2 });
  c.scatterDeco(["book", "books", "scroll"], { region: (x, y) => c.isFloorAt(x, y) && [c.get(x, y - 1), c.get(x, y + 1)].some(t => t && c.isWall(t)) && (x < AX - 2 || x > AX + 5), count: 70, spacing: 2.4, allowOn: s => [c.tok("woodAlley"), c.tok("paper"), c.tok("paperWarm")].includes(s) });
  c.scatterDeco(["lamp"], { region: (x, y) => c.get(x, y) === c.tok("woodAlley") && y > 35 && (x % 5 === 0), count: 12, spacing: 6 });
  c.scatterDeco(["ink"], { region: (x, y) => c.get(x, y) === c.tok("paperWarm") || c.get(x, y) === c.tok("paper"), count: 8, spacing: 8 });
  placeDecos(c, [["glyph", 36, 25], ["glyph", 38, 31], ["rune", 36, 12], ["rune", 36, 14], ["stardust", 35, 13], ["stardust", 37, 13], ["candles", 34, 13], ["candles", 38, 13], ["sign", 33, 59], ["sign", 40, 59], ["poster", 33, 36], ["poster", 40, 36]]);
  for (const b of courts) c.scatterDeco(["flower", "tuft"], { region: (x, y) => x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1 && c.isFloorAt(x, y), count: 14, spacing: 1.8 });

  const repair = c.ensureConnected(() => "mask");

  // ================================================================ lights
  c.light(36.5, 13.5, 11, "#fff0b8", 0.7);                                               // the globe
  c.light(36.5, 28.5, 10, "#ffe8b0", 0.45);                                              // Index Square
  for (let y = 58; y >= 36; y -= 6) { c.light(AX - 0.5, y + 0.5, 4.5, "#ffc870", 0.38, { flicker: 0.05 }); c.light(AX + 4.5, y + 0.5, 4.5, "#ffc870", 0.38, { flicker: 0.05 }); }
  for (const [x, y] of [[8, 40], [20, 52], [64, 42], [54, 52]]) c.light(x + 0.5, y + 0.5, 8, x < 36 ? "#ffb070" : "#a8d8ff", 0.35);
  c.light(36.5, 60.5, 7, "#fff4d0", 0.4);

  const scene = makeScene({
    id: "fm29-02-library-city",
    name: "本棚の都市 — 午後の紙の光",
    description: "Warm afternoon paper light: brown shelf boards, amber lantern pools along the avenue, a gold-white glow over the Tower's reading court.",
    theme: "core:scene-paper-ink",
    palette: { base: "#4a3220", secondary: "#8a6038", line: "#efe4c8", accent: "#d8a838", emissive: "#fff0b8", outline: "#241a14", body: "#a8784a", surface: "#d0a070", trim: "#5a3a1e", metal: "#c8962c", fabric: "#2a4a98", detail: "#e8d4a8", leaf: "#5a9a40", stem: "#4a3a2a", petal: "#e8586a" },
    ambientColor: "#ffe4b8",
    ambientIntensity: 0.7,
    fog: { mode: "low-ground", color: "#f0dcb0", opacity: 0.08, speed: 0.012, scale: 1.8 },
    grading: [{ type: "color-tint", color: "#ffc880", strength: 0.1 }, { type: "contrast", strength: 0.1 }, { type: "light-bloom", strength: 0.26, blur: 1.6 }, { type: "vignette", strength: 0.28 }]
  });

  const review = {
    sizeTier: "L",
    spatialStructure: ["axis", "landmark-chain", "layered"],
    densityClass: "high",
    themeStatement: "本棚でできた都市。建物の壁は背表紙の並ぶ巨大な本棚で、西は暖色の文芸地区、東は寒色の科学地区。南の階段から赤い絨毯の大通りを北へ進み、指標広場を経て、表紙の輪を積み重ねた『索引の塔』の南門から、天球儀が立つ閲覧の中庭へ。",
    primaryLandmark: { description: "索引の塔：本の表紙を輪にして積み上げた塔と、その中心の閲覧の中庭に立つ天球儀と四つの開いた本の台座", cells: [[TX0, TY0], [TX1, TY1]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "南の紙の階段の下、大通りの起点" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "塔の中庭、天球儀の手前" },
      exit: { ...exit, passableRequired: true, note: "指標広場の西の出口、文芸地区への入口" },
      exits: [],
      secondaryLandmarks: [{ id: "avenue", ...avenue, note: "赤い絨毯の大通り" }, { id: "indexSquare", ...square, note: "大理石のチェッカーの指標広場" }, { id: "fictionDistrict", ...fiction, note: "文芸地区の路地" }, { id: "scienceDistrict", ...science, note: "科学地区の路地" }, { id: "readingCourt", ...courtWest, note: "西の閲覧の庭" }],
      activityZones: [{ id: "squareCrossing", ...near(c, 30, 28) }],
      quietZones: [{ id: "eastAlley", ...alleyE }]
    },
    requiredConnections: [["entry", "avenue"], ["avenue", "indexSquare"], ["indexSquare", "primaryLandmarkAccess"], ["avenue", "fictionDistrict"], ["avenue", "scienceDistrict"], ["indexSquare", "exit"], ["fictionDistrict", "readingCourt"], ["scienceDistrict", "eastAlley"]],
    protectedRoutes: [
      protectedRoute(c, { id: "steps-to-avenue", from: "entry", to: "avenue", waypoints: routes.toAvenue, purpose: "紙の階段から赤い絨毯の大通りへ" }),
      protectedRoute(c, { id: "avenue-to-square", from: "avenue", to: "indexSquare", waypoints: routes.toSquare, purpose: "大通りを北へ、指標広場へ" }),
      protectedRoute(c, { id: "square-to-tower", from: "indexSquare", to: "primaryLandmarkAccess", waypoints: routes.toTower, purpose: "広場から塔の南門を抜け閲覧の中庭の天球儀へ" }),
      protectedRoute(c, { id: "avenue-to-fiction", from: "avenue", to: "fictionDistrict", waypoints: routes.toFiction, purpose: "大通りから西の十字路を文芸地区へ" }),
      protectedRoute(c, { id: "avenue-to-science", from: "avenue", to: "scienceDistrict", waypoints: routes.toScience, purpose: "大通りから東の十字路を科学地区へ" }),
      protectedRoute(c, { id: "square-to-west", from: "indexSquare", to: "exit", waypoints: routes.toExit, purpose: "広場の西の出口へ" }),
      protectedRoute(c, { id: "fiction-to-court", from: "fictionDistrict", to: "readingCourt", waypoints: routes.toCourt, purpose: "文芸地区の路地から閲覧の庭へ" }),
      protectedRoute(c, { id: "science-to-east-alley", from: "scienceDistrict", to: "eastAlley", waypoints: routes.toAlleyE, purpose: "科学地区から東の静かな路地へ" })
    ],
    visualSelfQa: SELF_QA["fm29-02"],
    intendedEnclosures: []
  };
  debugDump(c, "fm29-02");
  return { c, scene, review, repair, routes };
}

export function booksSource() {
  const { c, scene, review } = designBooks();
  return toSource(c, {
    canonicalId: "FM29-02",
    id: "fm29-02",
    name: "本棚でできた都市",
    description: "建物がすべて巨大な本棚の都市。背表紙の壁の間の路地を抜け、赤い絨毯の大通りを北へ、表紙を積み上げた索引の塔と天球儀の中庭へ。",
    tags: ["fixed-map-200", "fm-29", "experimental-otherworld", "bookshelf-city", "library", "axis", "landmark-chain"],
    visualScene: scene.id,
    audioScene: "fantasy-arcane:audio-infinite-library",
    package: PACKAGE,
    scene,
    review
  });
}
