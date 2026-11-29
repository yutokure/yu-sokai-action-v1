// FM29-03 巨大玩具箱世界 — the toy box country.
//
// You are the size of a marble and the floor of the world is the bottom of a toy box:
// wooden planks, a play-mat printed with a town (green fields, grey roads with a
// dashed line, a pond), a railway ring round the whole mat, and walls of striped
// painted wood that rise on every side. Everything standing on it is a toy at the scale
// of a house: a studded-brick castle, a tower of lettered blocks, a locomotive that
// has stopped on its track, a ball pit, a run of toppling dominoes. The Primary Landmark
// is the carousel in the middle of the ring road, on a disc of red-and-white sectors.
// Ring + Organic; bright, flat, noisy colour in the pack's most cheerful, loudest map.
import { PACKAGE, Canvas, debugDump, hash2, look, makeScene, near, placeAll, placeDecos, protectedRoute, reserveRoute, routeBetween, toSource, worldKit } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 70, H = 58;
const CX = 35, CY = 29;
const box = (x0, y0, x1, y1, fn) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) fn(x, y); };

export function designToyBox() {
  const c = new Canvas({ width: W, height: H, seed: 2903 });
  const K = worldKit(c);

  // ---------------------------------------------------------------- vocabulary
  K.sf("plank", "surface-wood-floor", look("#d0a470", 0.95, 1.02));
  K.sf("plankB", "surface-wood-floor", look("#b8884e", 0.95, 0.94));
  K.sf("mat", "surface-grass", look("#78d060", 1, 1.18));
  K.sf("matDeep", "surface-grass", look("#58b848", 1, 1.04));
  K.pf("fringeA", "#f6ecd8", 0.4, 1.1);
  K.pf("fringeB", "#e04a4a", 1.1, 1);
  K.pf("road", "#7e7e8c", 0.4, 0.95);
  K.pf("roadLine", "#f4f0e0", 0.3, 1.15);
  K.pf("roadYellow", "#f0c030", 1.1, 1.1);
  K.pf("rail", "#5a4030", 0.9, 0.7);
  K.pf("railTie", "#8a6a44", 0.9, 0.9);
  K.pf("crossing", "#f4f0e0", 0.3, 1.1);
  K.sf("water", "surface-shallow-water", look("#58b8f0", 1, 1.12));
  K.sf("waterDeep", "surface-shallow-water", look("#3a90d8", 1, 1));
  K.pf("sandpit", "#f0d890", 0.8, 1.1);
  K.pf("cRed", "#e0403a", 1.1, 1.02);
  K.pf("cWhite", "#f8f4ea", 0.3, 1.12);
  K.pf("cYellow", "#f4c830", 1.1, 1.1);
  K.pf("cBlue", "#3a8ae0", 1.1, 1);
  K.pf("cGold", "#f0b830", 1.1, 1.1);
  K.pf("cTeal", "#38c0b0", 1.1, 1.02);
  K.pf("cPink", "#f088b8", 1, 1.1);
  const BALLS = ["#e04a4a", "#f0c030", "#3a9ae0", "#58c068", "#f088b8", "#a868e0", "#f0883a"];
  BALLS.forEach((color, i) => K.pf(`ball${i}`, color, 1.1, 1.08));
  // the rim of the box and the bricks: flat paint (one colour per brick, studs picked out with a lighter tone)
  const BRICK = { red: "#e04a4a", yellow: "#f4c830", blue: "#3a8ae0", green: "#58c068", orange: "#f0883a", purple: "#a868e0", pink: "#f088b8", white: "#f6f0e4", teal: "#38c0b0" };
  for (const [name, color] of Object.entries(BRICK)) {
    K.pw(`b_${name}`, color);
    const light = `#${[1, 3, 5].map(i => Math.min(255, parseInt(color.slice(i, i + 2), 16) + 38).toString(16).padStart(2, "0")).join("")}`;
    K.pw(`s_${name}`, light);
  }
  K.pw("rimDark", "#7a4a26"); K.pw("rimLight", "#c8884e"); K.pw("black", "#2a2430"); K.pw("silver", "#c8ccd8"); K.pw("shed", "#a8784a"); K.pw("shedRoof", "#6a3a22");
  K.pw("domino", "#f6f0e4"); K.pw("dominoDot", "#2a2430"); K.pw("wheel", "#3a3440");
  K.pw("mask", "#5a3a1e");

  const blockPalette = (body, surface) => ({ body, surface, trim: "#3a2a20", metal: "#d8d8e0", fabric: surface, emissive: "#fff4d0", outline: "#2a1e18" });
  K.o("blockR", "giant-toy-block", blockPalette("#e04a4a", "#f88a7a"));
  K.o("blockY", "giant-toy-block", blockPalette("#e8b830", "#f8e070"));
  K.o("blockB", "giant-toy-block", blockPalette("#3a8ae0", "#80c0f8"));
  K.o("blockG", "giant-toy-block", blockPalette("#48b858", "#90e098"));
  K.o("blockP", "giant-toy-block", blockPalette("#a868e0", "#d0a0f8"));
  K.o("carousel", "carousel-core", blockPalette("#e04a4a", "#f8e8c0"));
  K.o("candy", "candy-machine", blockPalette("#e04a8a", "#f8a8d0"));
  K.o("mobile", "kinetic-mobile", blockPalette("#3a8ae0", "#f4c830"));
  K.o("bauhaus", "bauhaus-screen", blockPalette("#f4c830", "#e04a4a"));
  K.o("door", "dream-door", blockPalette("#a868e0", "#f8d8ff"));
  K.o("tess", "tessellation-block", blockPalette("#38c0b0", "#a8f0e0"));
  K.o("cube", "recursive-cube", blockPalette("#f0883a", "#f8c898"));
  K.o("sculpture", "polygon-sculpture", blockPalette("#58c068", "#b8f0b8"));
  K.o("lantern", "stone-lantern", blockPalette("#c8b488", "#f8e8c0"));
  K.o("tree", "broadleaf-tree");
  K.o("tent", "market-stall", blockPalette("#e04a4a", "#f8f0e0"));
  K.o("crate", "crate-stack", blockPalette("#c8884e", "#e8b880"));

  K.d("brick", "toy-brick"); K.d("confetti", "confetti"); K.d("candyPiece", "candy-piece"); K.d("crane", "paper-crane"); K.d("card", "floating-card");
  K.d("star", "dream-star"); K.d("ink", "ink-splash"); K.d("lily", "water-lily"); K.d("lilyPad", "lily-pad"); K.d("reed", "reed-clump"); K.d("flower", "flower");
  K.d("daisy", "daisy"); K.d("tulip", "tulip"); K.d("tuft", "grass-tuft"); K.d("sign", "signboard"); K.d("roadMark", "road-marking"); K.d("cone", "traffic-cone");
  K.d("stardust", "stardust"); K.d("spiral", "spiral-mark"); K.d("geom", "geometric-glyph"); K.d("color", "color-block-inlay");

  // ------------------------------------------------------------------ helpers
  const studded = (x0, y0, x1, y1, name) => box(x0, y0, x1, y1, (x, y) => c.set(x, y, (x + y) % 2 === 0 ? `s_${name}` : `b_${name}`));
  const ring = (cx, cy, rx, ry, steps = 120) => Array.from({ length: steps + 1 }, (_, i) => [cx + Math.cos((i / steps) * Math.PI * 2) * rx, cy + Math.sin((i / steps) * Math.PI * 2) * ry]);
  const inEllipse = (x, y, rx, ry, cx = CX, cy = CY) => ((x + 0.5 - cx - 0.5) / rx) ** 2 + ((y + 0.5 - cy - 0.5) / ry) ** 2 <= 1;

  // ================================================================ terrain
  c.fillAll("plank");
  c.paint((x, y) => y % 3 === 0, "plankB");
  c.paint((x, y) => c.noise(x, y, 4, 2) > 0.7, "plankB");
  // the printed play-mat
  c.paint((x, y) => inEllipse(x, y, 31.6, 24.6), "fringeA");
  c.paint((x, y) => inEllipse(x, y, 31.6, 24.6) && !inEllipse(x, y, 30.4, 23.4) && (x + y) % 2 === 0, "fringeB");
  c.paint((x, y) => inEllipse(x, y, 30.4, 23.4), "mat");
  c.paint((x, y) => inEllipse(x, y, 30.4, 23.4) && c.noise(x, y, 5, 2) > 0.6, "matDeep");
  // the pond
  c.ellipse(52.5, 41.5, 7.2, 4.6, "sandpit");
  c.ellipse(52.5, 41.5, 6, 3.6, "water"); c.ellipse(52.5, 41.5, 3.4, 2, "waterDeep");
  // roads: the ring road round the carousel, four spokes to the edge of the mat
  c.stroke(ring(CX + 0.5, CY + 0.5, 13.5, 11), 2.1, "road");
  c.stroke([[CX + 0.5, 42], [CX + 0.5, 56]], 2.2, "road");
  c.stroke([[CX + 0.5, 3], [CX + 0.5, 17]], 2.2, "road");
  c.stroke([[4, CY + 0.5], [21, CY + 0.5]], 2.2, "road");
  c.stroke([[49, CY + 0.5], [66, CY + 0.5]], 2.2, "road");
  // the dashed centre line
  c.paint((x, y) => c.get(x, y) === c.tok("road") && (((x === CX || x === CX + 1) && (y > 42 || y < 17) && y % 4 < 2) || ((y === CY || y === CY + 1) && (x < 21 || x > 49) && x % 4 < 2)), "roadYellow");
  // the toy railway: a thin ring track round the mat, ties as a checker, crossing the roads
  c.stroke(ring(CX + 0.5, CY + 0.5, 28.8, 21.8), 0.7, "rail");
  c.paint((x, y) => c.get(x, y) === c.tok("rail") && (x + y) % 2 === 0, "railTie");
  // the carousel's disc: red and white sectors round a gold hub
  const dist = (x, y) => Math.hypot(x - CX, y - CY);
  c.disc(CX + 0.5, CY + 0.5, 7.6, "cWhite");
  c.paint((x, y) => dist(x, y) <= 7.6 && Math.floor(((Math.atan2(y - CY, x - CX) + Math.PI) / (Math.PI * 2)) * 12) % 2 === 0, "cRed");
  c.disc(CX + 0.5, CY + 0.5, 4, "cYellow"); c.disc(CX + 0.5, CY + 0.5, 2.6, "cGold");
  c.paint((x, y) => dist(x, y) > 6.3 && dist(x, y) <= 7.6 && (x + y) % 2 === 0, "cBlue");
  // the box: a rim three cells thick of diagonal stripes
  const stripe = ["b_red", "b_yellow", "b_blue", "b_green"];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (Math.min(x, y, W - 1 - x, H - 1 - y) < 3) c.set(x, y, stripe[Math.floor((x + y) / 3) % 4]);
  box(1, 1, W - 2, 1, (x, y) => c.set(x, y, "rimLight")); box(1, H - 2, W - 2, H - 2, (x, y) => c.set(x, y, "rimLight"));

  // --- the south gap in the rim: the toy box is open at the front, a ramp of painted wood
  box(CX - 1, H - 3, CX + 2, H - 2, (x, y) => c.set(x, y, "road"));
  box(CX - 2, H - 2, CX + 3, H - 2, (x, y) => c.set(x, y, "rimLight")); box(CX, H - 2, CX + 1, H - 2, (x, y) => c.set(x, y, "road"));
  // --- the block castle (NE): studded walls, a gate, four corner towers, battlements
  const CAS = [48, 7, 62, 19];
  studded(CAS[0], CAS[1], CAS[2], CAS[3], "red");
  box(CAS[0] + 1, CAS[1] + 2, CAS[2] - 1, CAS[3] - 1, (x, y) => c.set(x, y, "cWhite"));
  box(CAS[0] + 3, CAS[1] + 4, CAS[2] - 3, CAS[3] - 3, (x, y) => c.set(x, y, (x + y) % 2 === 0 ? "cYellow" : "cWhite"));
  for (let x = CAS[0]; x <= CAS[2]; x += 2) { c.set(x, CAS[1], "b_yellow"); c.set(x + 1 <= CAS[2] ? x + 1 : x, CAS[1], "s_yellow"); }
  for (const [tx, ty, name] of [[CAS[0] - 1, CAS[1] - 1, "blue"], [CAS[2] - 2, CAS[1] - 1, "blue"], [CAS[0] - 1, CAS[3] - 2, "blue"], [CAS[2] - 2, CAS[3] - 2, "blue"]]) studded(tx, ty, tx + 3, ty + 3, name);
  box(54, CAS[3] - 1, 56, CAS[3], (x, y) => c.set(x, y, "cWhite"));                           // the gate on the south side
  box(54, CAS[3] + 1, 56, 21, (x, y) => c.set(x, y, "road"));
  // --- the station and the stopped train (W): a shed, a platform, the locomotive and three carriages on the track
  box(7, 21, 11, 25, (x, y) => c.set(x, y, "shedRoof")); box(8, 22, 10, 24, (x, y) => c.set(x, y, "shed"));
  box(7, 26, 11, 36, (x, y) => c.set(x, y, "cWhite"));
  const train = [["red", 30, 4, 3], ["yellow", 33, 4, 3], ["blue", 36, 4, 3], ["green", 39, 4, 3]];            // [colour, y, ...] along the west track, x 3..5
  // the track passes at x ~ 6 on the west; the train stands just inside, on the platform side
  for (const [name, y] of [["red", 28], ["yellow", 32], ["blue", 36], ["green", 40]]) { studded(5, y, 7, y + 2, name); c.set(6, y + 1, "wheel"); }
  // --- the ABC tower (NW): a tower of lettered blocks is made of objects, placed below; here, its shadow mat
  box(8, 7, 15, 14, (x, y) => c.set(x, y, "plankB"));
  // --- the ball pit (SE): a rim of studded bricks round a floor of coloured balls
  const PIT = [55, 46, 65, 54];
  studded(PIT[0], PIT[1], PIT[2], PIT[3], "teal");
  box(PIT[0] + 1, PIT[1] + 1, PIT[2] - 1, PIT[3] - 1, (x, y) => c.set(x, y, `ball${Math.floor(hash2(x, y, 7) * BALLS.length)}`));
  box(PIT[0], 49, PIT[0], 50, (x, y) => c.set(x, y, "ball0"));                                 // the gap in the rim (west side)
  // --- a run of toppling dominoes (S-W): 1x2 white tiles on an S-curve
  for (let i = 0; i < 12; i++) {
    const x = 12 + i * 2, y = 46 + Math.round(Math.sin(i / 2.2) * 3.2);
    c.set(x, y, "domino"); c.set(x, y + 1, "dominoDot");
  }
  // --- crayons and loose pencils lying on the planks outside the mat
  for (const [x, y, len, name] of [[6, 4, 4, "b_green"], [20, 3, 5, "b_blue"], [58, 24, 1, "b_orange"], [4, 52, 4, "b_purple"], [26, 53, 5, "b_pink"], [63, 30, 1, "b_green"]]) { box(x, y, x + (len > 1 ? len : 0), y, (cx, cy) => c.set(cx, cy, name)); }
  c.seal("mask");

  // ---------------------------------------------------------------- landmark first
  placeAll(c, [["carousel", CX - 1, CY - 1]], { snap: 0 });
  placeAll(c, [["mobile", CX - 5, CY], ["mobile", CX + 5, CY], ["mobile", CX, CY - 5], ["mobile", CX, CY + 5], ["candy", CX - 4, CY - 4], ["candy", CX + 4, CY + 4]], { snap: 0 });

  // ---------------------------------------------------------------- anchors
  const entry = near(c, CX, 55), south = near(c, CX, 45), access = near(c, CX, CY + 8), exit = near(c, 54, 22);
  const castle = near(c, 55, 14), station = near(c, 9, 30), pit = near(c, 60, 49), pond = near(c, 52, 36), tower = near(c, 13, 17), dominoes = near(c, 22, 50);
  const routes = {
    toRoad: routeBetween(c, [entry.x, entry.y], [south.x, south.y], { wide: 3 }),
    toCarousel: routeBetween(c, [south.x, south.y], [access.x, access.y], { wide: 3 }),
    toCastle: routeBetween(c, [access.x, access.y], [exit.x, exit.y], { wide: 3 }),
    inCastle: routeBetween(c, [exit.x, exit.y], [castle.x, castle.y], { wide: 3 }),
    toStation: routeBetween(c, [access.x, access.y], [station.x, station.y], { wide: 3 }),
    toPit: routeBetween(c, [south.x, south.y], [pit.x, pit.y], { wide: 2 }),
    toPond: routeBetween(c, [pit.x, pit.y], [pond.x, pond.y], { wide: 2 }),
    toTower: routeBetween(c, [station.x, station.y], [tower.x, tower.y], { wide: 2 }),
    toDominoes: routeBetween(c, [south.x, south.y], [dominoes.x, dominoes.y], { wide: 2 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);
  c.reserve([entry, south, access, exit, castle, station, pit, pond, tower, dominoes].map(point => [point.x, point.y]));

  // ================================================================ dressing
  // the lettered tower: stacked blocks on the shadow mat
  placeAll(c, [["blockR", 9, 11], ["blockY", 11, 11], ["blockB", 13, 11], ["blockG", 10, 9], ["blockP", 12, 9], ["blockR", 11, 7], ["tess", 15, 14], ["tess", 8, 15]], { snap: 0 });
  // castle yard: a door of dreams on the keep wall, bright blocks, toys of the court
  placeAll(c, [["door", 55, 10], ["bauhaus", 51, 12], ["bauhaus", 59, 12], ["cube", 52, 16], ["sculpture", 58, 16], ["blockB", 51, 9], ["blockY", 59, 9]], { snap: 1 });
  // the carousel's plaza: lanterns where the sectors end; trees on the mat; tents at the road
  placeAll(c, [["lantern", CX - 8, CY - 8], ["lantern", CX + 8, CY - 8], ["lantern", CX - 8, CY + 8], ["lantern", CX + 8, CY + 8], ["tent", 22, 38], ["tent", 46, 20]], { snap: 1 });
  c.scatter(["tree"], { region: (x, y) => c.get(x, y) === c.tok("mat") || c.get(x, y) === c.tok("matDeep"), count: 14, spacing: 5.5, avoid: (x, y) => dist(x, y) < 9 });
  c.scatter(["blockR", "blockY", "blockB", "blockG", "blockP", "crate"], { region: (x, y) => (c.get(x, y) === c.tok("plank") || c.get(x, y) === c.tok("plankB")) && c.isFloorAt(x, y), count: 14, spacing: 6 });
  c.scatter(["cube", "tess", "sculpture", "bauhaus"], { region: (x, y) => c.get(x, y) === c.tok("mat") || c.get(x, y) === c.tok("matDeep"), count: 8, spacing: 7, avoid: (x, y) => dist(x, y) < 11 });
  // decoration
  placeDecos(c, [["sign", CX - 3, 52], ["sign", CX + 4, 52], ["cone", CX - 3, 49], ["cone", CX + 4, 49], ["roadMark", CX, 47], ["stardust", CX - 3, CY], ["stardust", CX + 3, CY], ["spiral", CX - 6, CY - 6], ["spiral", CX + 6, CY + 6], ["lily", 52, 41], ["lilyPad", 50, 42], ["lilyPad", 55, 40], ["reed", 47, 41], ["reed", 58, 43]]);
  c.scatterDeco(["brick", "confetti", "candyPiece"], { region: (x, y) => c.isFloorAt(x, y) && (c.get(x, y) === c.tok("plank") || c.get(x, y) === c.tok("plankB")), count: 40, spacing: 2.4 });
  c.scatterDeco(["flower", "daisy", "tulip", "tuft"], { region: (x, y) => (c.get(x, y) === c.tok("mat") || c.get(x, y) === c.tok("matDeep")) && dist(x, y) > 8, count: 70, spacing: 2 });
  c.scatterDeco(["confetti", "card", "star", "crane"], { region: (x, y) => dist(x, y) <= 8 || (x >= PIT[0] && y >= PIT[1] && c.isFloorAt(x, y)), count: 24, spacing: 1.8 });
  c.scatterDeco(["candyPiece", "confetti"], { region: (x, y) => x > PIT[0] && x < PIT[2] && y > PIT[1] && y < PIT[3], count: 14, spacing: 2 });

  const repair = c.ensureConnected(() => "mask");

  // ================================================================ lights
  c.light(CX + 0.5, CY + 0.5, 12, "#fff0b0", 0.65);                                      // the carousel's bulbs
  for (let i = 0; i < 8; i++) c.light(CX + 0.5 + Math.cos(i * Math.PI / 4) * 6.8, CY + 0.5 + Math.sin(i * Math.PI / 4) * 6.8, 3.6, ["#ff7a7a", "#ffe070", "#7ac8ff", "#9aff9a"][i % 4], 0.38, { flicker: 0.08 });
  c.light(55.5, 14.5, 9, "#ffd890", 0.45);                                              // the castle yard
  c.light(60.5, 50.5, 7, "#c8ffe8", 0.35);                                              // the ball pit
  c.light(9.5, 30.5, 8, "#ffe8b0", 0.35);                                               // the station
  c.light(52.5, 41.5, 6, "#9ad8ff", 0.3);                                               // the pond
  c.light(CX + 0.5, 54.5, 7, "#fff0c8", 0.4);                                            // the open front of the box

  const scene = makeScene({
    id: "fm29-03-toybox-bright",
    name: "玩具箱 — 昼下がり",
    description: "Cheerful, even daylight on painted wood: no fog, a strong warm bloom round the carousel's bulbs.",
    theme: "core:scene-toy-candy",
    palette: { base: "#c8884e", secondary: "#e8b880", line: "#f6f0e4", accent: "#e04a4a", emissive: "#fff4d0", outline: "#2a1e18", body: "#e04a4a", surface: "#f8e8c0", trim: "#3a2a20", metal: "#d8d8e0", fabric: "#3a8ae0", detail: "#f4c830", leaf: "#58c068", stem: "#7a4a26", petal: "#f088b8", light: "#fff4d0" },
    ambientColor: "#fff0d8",
    ambientIntensity: 0.82,
    grading: [{ type: "color-tint", color: "#ffe8b0", strength: 0.06 }, { type: "contrast", strength: 0.12 }, { type: "light-bloom", strength: 0.3, blur: 1.5 }, { type: "vignette", strength: 0.18 }]
  });

  const review = {
    sizeTier: "L",
    spatialStructure: ["ring", "organic"],
    densityClass: "high",
    themeStatement: "巨大な玩具箱の底。木の床の上に町を描いたプレイマット、積み木のお城、文字ブロックの塔、止まった汽車、ボールプール、倒れかけのドミノ。中央の環状道路の真ん中には赤と白のメリーゴーラウンド。",
    primaryLandmark: { description: "プレイマット中央の環状道路に囲まれたメリーゴーラウンド（赤と白の扇形の円盤、金の中心、豆電球の輪）", cells: [[CX - 8, CY - 8], [CX + 8, CY + 8]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "玩具箱の手前の開口部" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "メリーゴーラウンドの南の円盤の縁" },
      exit: { ...exit, passableRequired: true, note: "積み木のお城の門の前" },
      exits: [],
      secondaryLandmarks: [{ id: "southRoad", ...south, note: "南の道路とプレイマットの縁" }, { id: "blockCastle", ...castle, note: "積み木のお城の中庭" }, { id: "station", ...station, note: "止まった汽車の駅" }, { id: "ballPit", ...pit, note: "ボールプール" }, { id: "pond", ...pond, note: "プレイマットの池" }, { id: "abcTower", ...tower, note: "文字ブロックの塔" }, { id: "dominoes", ...dominoes, note: "倒れかけのドミノ" }],
      activityZones: [{ id: "plaza", ...near(c, CX + 6, CY + 7) }],
      quietZones: [{ id: "pondShore", ...pond }]
    },
    requiredConnections: [["entry", "southRoad"], ["southRoad", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "exit"], ["exit", "blockCastle"], ["primaryLandmarkAccess", "station"], ["southRoad", "ballPit"], ["ballPit", "pond"], ["station", "abcTower"], ["southRoad", "dominoes"]],
    protectedRoutes: [
      protectedRoute(c, { id: "front-to-road", from: "entry", to: "southRoad", waypoints: routes.toRoad, purpose: "箱の開口部から南の道路を北へ" }),
      protectedRoute(c, { id: "road-to-carousel", from: "southRoad", to: "primaryLandmarkAccess", waypoints: routes.toCarousel, purpose: "道路から環状道路を抜けメリーゴーラウンドへ" }),
      protectedRoute(c, { id: "carousel-to-castle", from: "primaryLandmarkAccess", to: "exit", waypoints: routes.toCastle, purpose: "環状道路を北東へお城の門へ" }),
      protectedRoute(c, { id: "castle-gate-to-yard", from: "exit", to: "blockCastle", waypoints: routes.inCastle, purpose: "お城の門から中庭へ" }),
      protectedRoute(c, { id: "carousel-to-station", from: "primaryLandmarkAccess", to: "station", waypoints: routes.toStation, purpose: "環状道路を西へ駅のホームへ" }),
      protectedRoute(c, { id: "road-to-pit", from: "southRoad", to: "ballPit", waypoints: routes.toPit, purpose: "道路から南東のボールプールへ" }),
      protectedRoute(c, { id: "pit-to-pond", from: "ballPit", to: "pond", waypoints: routes.toPond, purpose: "ボールプールから池の岸へ" }),
      protectedRoute(c, { id: "station-to-tower", from: "station", to: "abcTower", waypoints: routes.toTower, purpose: "駅から北西の文字ブロックの塔へ" }),
      protectedRoute(c, { id: "road-to-dominoes", from: "southRoad", to: "dominoes", waypoints: routes.toDominoes, purpose: "道路から南西のドミノの列へ" })
    ],
    visualSelfQa: SELF_QA["fm29-03"],
    intendedEnclosures: []
  };
  debugDump(c, "fm29-03");
  return { c, scene, review, repair, routes };
}

export function toyBoxSource() {
  const { c, scene, review } = designToyBox();
  return toSource(c, {
    canonicalId: "FM29-03",
    id: "fm29-03",
    name: "巨大玩具箱世界",
    description: "玩具箱の底の国。プレイマットの町、積み木のお城、止まった汽車、ボールプール、そして中央のメリーゴーラウンド。",
    tags: ["fixed-map-200", "fm-29", "experimental-otherworld", "toy-box", "carousel", "ring", "bright"],
    visualScene: scene.id,
    audioScene: "fantasy-arcane:audio-mage-academy",
    package: PACKAGE,
    scene,
    review
  });
}
