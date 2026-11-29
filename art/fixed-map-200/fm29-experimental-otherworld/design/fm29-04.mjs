// FM29-04 菓子でできた町 — the town of sweets.
//
// Gingerbread houses with icing eaves and gumdrop roofs line a street of pink-and-white
// sugar tiles; lollipop trees with spiral heads stand in mint-grass gardens; a river of
// melted chocolate cuts the town in two and is crossed on wafer bridges; a pond of
// caramel bubbles in the east. At the north end of the street, over the Town Square, the
// castle is a three-tier cake seen from the front like the town's houses: a wide hot-pink
// lowest tier piped with white beads and a chocolate door, a cream tier with a row of
// strawberries, a narrow pink top tier with candle flames and a cherry. In front of it
// lies the court, a golden sponge plate with a chocolate fountain among candy machines.
// Landmark Chain + Organic; a medium-density, soft map.
import { PACKAGE, Canvas, debugDump, hash2, look, makeScene, near, placeAll, placeDecos, protectedRoute, reserveRoute, routeBetween, toSource, worldKit } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 60, H = 54;
const SX = 30;                                              // the street's centre column
const CAKE = { x: 30, y: 13 };
const box = (x0, y0, x1, y1, fn) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) fn(x, y); };

export function designCandy() {
  const c = new Canvas({ width: W, height: H, seed: 2904 });
  const K = worldKit(c);

  // ---------------------------------------------------------------- vocabulary
  K.pf("sugarA", "#fdeaf2", 0.5, 1.12);
  K.pf("sugarB", "#f8bcd6", 0.9, 1.06);
  K.pf("sugarMint", "#c8f2dc", 0.7, 1.1);
  K.pf("cream", "#fff6dc", 0.5, 1.14);
  K.pf("creamPink", "#ffd8e6", 0.7, 1.1);
  K.pf("sponge", "#f6d890", 0.9, 1.08);
  K.pf("spongeDark", "#d8a860", 0.9, 0.96);
  K.pf("wafer", "#e8b868", 0.9, 1.04);
  K.pf("waferDark", "#b88440", 0.9, 0.86);
  K.pf("lemon", "#fbe46a", 1, 1.12);
  K.pf("licorice", "#2a2030", 0.6, 0.6);
  K.pf("blue", "#9ab8f8", 0.8, 1.1);
  K.sf("grass", "surface-grass", look("#9ae8b0", 0.9, 1.16));
  K.sf("grassDeep", "surface-grass", look("#78d890", 0.95, 1.06));
  K.sf("cookie", "surface-sand", look("#d8a868", 0.95, 1));
  K.sf("caramel", "surface-mud", look("#d89a30", 1.1, 1.1));
  K.sf("caramelDark", "surface-mud", look("#b87820", 1.1, 0.95));
  // walls: all flat paint
  const P = { frost: "#fff6f8", pink: "#f06ca0", pinkLight: "#f8a8c8", rose: "#e8508a", mint: "#7adcb0", mintLight: "#b8f0d8", choc: "#5a3420", chocLight: "#7a4a2c", chocShine: "#a0683c",
    ginger: "#9a5a30", gingerDark: "#6e3c1e", gingerLight: "#c08048", icing: "#fffaf0", red: "#e03a4a", white: "#fffaf0", lemon: "#fbe46a", orange: "#f8a040", blue: "#6a8ae8", blueLight: "#a8c0f8",
    purple: "#b068e0", berry: "#e8283c", berryLeaf: "#3a9a50", candle: "#fffaf0", flame: "#ffb830", cakePink: "#f4a0c0", cakeWhite: "#fff6ec", cakeChoc: "#6a3a22", floss: "#f8c0e0", flossBlue: "#b8d8f8", mask: "#e87aa8" };
  for (const [name, color] of Object.entries(P)) K.pw(name, color);

  const cp = (body, surface, extra = {}) => ({ body, surface, trim: "#6a3a22", metal: "#e8c458", fabric: surface, emissive: "#fff4d0", outline: "#4a2a1a", ...extra });
  K.o("fountain", "mana-fountain", cp("#7a4a2c", "#c88a5a", { emissive: "#ffc890", light: "#ffc890" }));
  K.o("candyPink", "candy-machine", cp("#e0508a", "#f8a8d0"));
  K.o("candyBlue", "candy-machine", cp("#5a8ae8", "#a8c8f8"));
  K.o("candyYellow", "candy-machine", cp("#e8b830", "#f8e070"));
  K.o("stall", "market-stall", cp("#e0508a", "#fff6ec"));
  K.o("stallMint", "market-stall", cp("#48b890", "#fff6ec"));
  K.o("bench", "bench", cp("#c08048", "#f0c080"));
  K.o("lantern", "stone-lantern", cp("#f8a8c8", "#fff0f6", { emissive: "#ffd8e8" }));
  K.o("shell", "giant-shell", cp("#f8a8c8", "#fff0f6"));
  K.o("lily", "giant-lily", cp("#78d890", "#c8f8d8"));
  K.o("tulipTree", "bonsai-pedestal", cp("#f8a8c8", "#fff0f6"));
  K.o("crate", "crate-stack", cp("#c08048", "#f0c080"));
  K.o("barrel", "barrel-stack", cp("#c05a8a", "#f8a8d0"));
  K.o("table", "long-table", cp("#c08048", "#f0c080"));
  K.o("chair", "chair", cp("#c08048", "#f0c080"));
  K.o("blockPink", "giant-toy-block", cp("#f06ca0", "#f8a8c8"));
  K.o("blockMint", "giant-toy-block", cp("#48b890", "#b8f0d8"));
  K.o("mushroom", "giant-mushroom", cp("#e03a4a", "#fffaf0"));
  K.o("hedge", "hedge-block", cp("#58b878", "#a8f0b8"));

  K.d("candy", "candy-piece"); K.d("sprinkles", "confetti"); K.d("flower", "flower"); K.d("daisy", "daisy"); K.d("tulip", "tulip"); K.d("tuft", "grass-tuft");
  K.d("candle", "candle"); K.d("candles", "candle-cluster"); K.d("cherry", "berry-cluster"); K.d("bubbles", "mud-bubbles"); K.d("sign", "signboard");
  K.d("sweets", "bread-tray"); K.d("fruit", "fruit-display"); K.d("cup", "cup"); K.d("dish", "dish-set"); K.d("star", "dream-star"); K.d("sparkle", "stardust");
  K.d("cloud", "cloud-wisp"); K.d("lollipop", "toy-brick"); K.d("spiral", "spiral-mark"); K.d("pot", "potted-plant"); K.d("mush", "small-mushroom"); K.d("clover", "clover-patch");

  // ------------------------------------------------------------------ helpers
  // a lollipop tree: a head disc of spiral stripes on a one-cell stick
  const lolli = (cx, cy, r, a, b) => {
    c.disc(cx + 0.5, cy + 0.5, r, a);
    c.paint((x, y) => Math.hypot(x - cx, y - cy) <= r && Math.floor(((Math.atan2(y - cy, x - cx) + Math.PI) / (Math.PI * 2)) * 6 + Math.hypot(x - cx, y - cy) * 0.9) % 2 === 0, b);
    c.set(cx, cy + Math.ceil(r), "ginger");
  };
  // a gingerbread house: body, icing eaves along the roof edge, pink windows, a door nook, gumdrops on the roof
  const house = (x0, y0, x1, y1, door) => {
    box(x0, y0, x1, y1, (x, y) => c.set(x, y, y - y0 < 2 ? ((x + y) % 2 === 0 ? "icing" : "pinkLight") : "ginger"));
    box(x0, y0 + 2, x1, y0 + 2, (x, y) => c.set(x, y, (x + y) % 2 === 0 ? "icing" : "gingerLight"));
    for (let x = x0 + 1; x < x1; x += 2) if (y1 - y0 > 3) c.set(x, y0 + 4 > y1 - 1 ? y1 - 1 : y0 + 4, "pinkLight");
    for (let x = x0 + 1; x < x1; x += 3) c.set(x, y0, ["red", "mint", "lemon", "blue", "purple"][(x + y0) % 5]);
    box(x0, y1, x1, y1, (x, y) => c.set(x, y, "gingerDark"));
    c.set(door, y1, "sugarB");                                                           // the door nook, open floor
  };

  // ================================================================ terrain
  c.fillAll("sugarMint");
  c.paint((x, y) => c.noise(x, y, 5, 2) > 0.6, "grass");
  c.paint((x, y) => c.noise(x + 9, y + 4, 4, 2) > 0.74, "grassDeep");
  c.seal("mask");
  // the frosting wall of the town: pink and white scallops
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (Math.min(x, y, W - 1 - x, H - 1 - y) < 2) c.set(x, y, (x + y) % 4 < 2 ? "frost" : "pink");
  // the chocolate river across the town, with wafer bridges
  const river = [[0, 40], [10, 42], [20, 43], [30, 41], [40, 39], [50, 41], [60, 40]];
  c.stroke(river, 2.2, "choc", { jitter: 0.3, seed: 4 });
  c.paint((x, y) => c.get(x, y) === c.tok("choc") && c.noise(x, y, 3, 2) > 0.66, "chocLight");
  c.paint((x, y) => c.get(x, y) === c.tok("choc") && (x * 3 + y * 7) % 11 === 0, "chocShine");
  const bridge = (x0, x1) => { box(x0, 36, x1, 46, (x, y) => { if (c.isWall(c.get(x, y)) && (c.get(x, y) === c.tok("choc") || c.get(x, y) === c.tok("chocLight") || c.get(x, y) === c.tok("chocShine"))) c.set(x, y, (x + y) % 2 === 0 ? "wafer" : "waferDark"); }); };
  bridge(SX - 1, SX + 2); bridge(7, 9); bridge(51, 53);
  // the main street: pink-and-white sugar tiles, then the south plaza, the Town Square
  box(SX - 2, 20, SX + 3, 51, (x, y) => c.set(x, y, (x + y) % 2 === 0 ? "sugarA" : "sugarB"));
  box(SX - 1, 20, SX + 2, 51, (x, y) => c.set(x, y, (x + y) % 2 === 0 ? "cream" : "sugarB"));
  c.disc(SX + 1, 31, 7.5, "sugarA"); c.paint((x, y) => Math.hypot(x - SX, y - 31) <= 7.5 && (x + y) % 2 === 0, "sugarB");
  c.disc(SX + 1, 31, 4.2, "lemon"); c.disc(SX + 1, 31, 3, "sugarA");
  // lanes: west and east gingerbread lanes off the street
  box(8, 28, SX - 3, 31, (x, y) => c.set(x, y, "cookie"));
  box(SX + 4, 22, 54, 25, (x, y) => c.set(x, y, "cookie"));
  box(SX + 4, 28, 50, 31, (x, y) => c.set(x, y, "cookie"));
  box(8, 44, 22, 47, (x, y) => c.set(x, y, "cookie")); box(38, 44, 52, 47, (x, y) => c.set(x, y, "cookie"));
  // the caramel pond
  c.ellipse(47.5, 33.5, 5, 2.8, "caramel"); c.ellipse(47.5, 33.5, 3, 1.6, "caramelDark");
  // gingerbread houses
  house(4, 21, 11, 26, 7); house(14, 21, 21, 26, 17); house(4, 33, 11, 38, 7); house(14, 33, 22, 38, 18);
  house(40, 15, 46, 20, 43); house(48, 15, 55, 20, 51); house(40, 8, 46, 13, 43); house(47, 8, 55, 13, 51); house(38, 33, 44, 36, 41);
  house(4, 8, 11, 13, 7); house(14, 8, 21, 13, 17);
  house(9, 48, 16, 51, 12); house(43, 48, 50, 51, 46);
  // candy-cane fence along the street edge on the south side of the river
  for (let y = 46; y <= 51; y += 1) { c.set(SX - 3, y, y % 2 === 0 ? "red" : "white"); c.set(SX + 4, y, y % 2 === 0 ? "red" : "white"); }
  // the south gate: two candy-cane posts and an arch of mint above
  for (let y = 51; y >= 49; y--) { c.set(SX - 4, y, "red"); c.set(SX + 5, y, "red"); }
  c.set(SX - 4, 48, "mint"); c.set(SX + 5, 48, "mint");
  // lollipop groves
  for (const [lx, ly, r, a, b] of [[8, 16, 2, "pink", "white"], [14, 30, 1.6, "orange", "lemon"], [25, 36, 1.8, "purple", "white"], [53, 46, 2, "red", "white"], [34, 46, 1.8, "mint", "white"], [20, 48, 1.8, "pink", "white"], [55, 30, 2, "blue", "blueLight"], [46, 28, 1.6, "pink", "white"]]) lolli(lx, ly, r, a, b);

  // --- THE CAKE: a three-tier cake seen from the FRONT, like the town's gingerbread houses, standing at the north end of the court.
  // Seven rows tall and fifteen wide, so a player standing on the court's north edge sees the whole of it in one screen: a wide
  // hot-pink lowest tier piped with white beads, a cream middle tier with a row of strawberries, a narrow pink top tier with
  // candle flames and a cherry, and a chocolate door (the cake is a castle) in the middle of the lowest tier.
  K.pw("k_t1", "#ee4f8c"); K.pw("k_t1base", "#b02a64"); K.pw("k_t3", "#f68cb4"); K.pw("k_t2", "#fffaf0"); K.pw("k_bead", "#ffffff"); K.pw("k_berry", "#f01a38");
  K.pw("k_flame", "#ffb020"); K.pw("k_cherry", "#d8102c"); K.pw("k_drip", "#f9a8c8"); K.pw("k_sky", "#f7d6e6");
  K.pf("k_pool", "#8a4a28", 1.1, 0.95); K.pf("k_sheen", "#e0a060", 1, 1.2); K.pf("k_plate", "#f6c35a", 1.05, 1.16); K.pf("k_plateB", "#e8a640", 1.05, 1.08); K.pf("k_door", "#6a3a22", 0.9, 0.9);
  const dc = (x, y) => Math.hypot(x - CAKE.x, y - CAKE.y);
  const COURT = { x0: 24, x1: 36, y0: 14, y1: 21 };
  box(COURT.x0, COURT.y0, COURT.x1, COURT.y1, (x, y) => c.set(x, y, (x + y) % 2 === 0 ? "k_plate" : "k_plateB"));                // the court, a golden sponge plate
  c.paint((x, y) => Math.hypot(x - 30, y - 17.5) <= 2.2, (x, y) => ((x + y) % 2 === 0 ? "k_sheen" : "k_pool"));                  // the melted chocolate under the fountain
  box(23, 11, 37, 13, (x, y) => c.set(x, y, "k_t1"));                                                                          // the lowest tier, 15 wide
  box(23, 11, 37, 11, (x, y) => c.set(x, y, x % 2 === 0 ? "k_bead" : "k_drip"));                                              // white piping and pink drips along its top edge
  box(23, 12, 37, 12, (x, y) => c.set(x, y, x % 3 === 0 ? "k_bead" : "k_t1"));
  box(23, 13, 37, 13, (x, y) => c.set(x, y, "k_t1base"));
  box(25, 9, 35, 10, (x, y) => c.set(x, y, "k_t2"));                                                                          // the cream middle tier, 11 wide
  box(25, 9, 35, 9, (x, y) => c.set(x, y, x % 2 === 1 ? "k_berry" : "k_t2"));                                                 // a row of strawberries
  box(25, 10, 35, 10, (x, y) => c.set(x, y, x % 4 === 1 ? "k_drip" : "k_t2"));
  box(27, 7, 33, 8, (x, y) => c.set(x, y, "k_t3"));                                                                           // the narrow pink top tier, 7 wide
  box(27, 8, 33, 8, (x, y) => c.set(x, y, x % 2 === 0 ? "k_bead" : "k_t3"));
  c.set(28, 7, "k_flame"); c.set(30, 7, "k_cherry"); c.set(32, 7, "k_flame");                                                    // two candle flames and a cherry
  box(29, 12, 31, 13, (x, y) => c.set(x, y, "k_door"));                                                                        // the chocolate door of the castle: an open nook
  box(SX - 1, 20, SX + 2, 21, (x, y) => c.set(x, y, (x + y) % 2 === 0 ? "cream" : "sugarB"));                                    // the street runs up into the court
  c.seal("mask");
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (Math.min(x, y, W - 1 - x, H - 1 - y) < 2) c.set(x, y, (x + y) % 4 < 2 ? "frost" : "pink");

  // ---------------------------------------------------------------- landmark first
  placeAll(c, [["fountain", 30, 17]], { snap: 0 });
  placeAll(c, [["candyPink", 25, 16], ["candyBlue", 35, 16], ["candyYellow", 25, 20], ["candyPink", 35, 20]], { snap: 1 });

  // ---------------------------------------------------------------- anchors
  const entry = near(c, SX + 1, 49), bridgeA = near(c, SX + 1, 41), square = near(c, SX + 1, 33), plate = near(c, 27, 19), access = near(c, 30, 14);
  const exit = near(c, 30, 23), ginger = near(c, 14, 29), caramel = near(c, 43, 31), grove = near(c, 46, 46), westBridge = near(c, 8, 41), east = near(c, 52, 23);
  const routes = {
    toBridge: routeBetween(c, [entry.x, entry.y], [bridgeA.x, bridgeA.y], { wide: 4 }),
    toSquare: routeBetween(c, [bridgeA.x, bridgeA.y], [square.x, square.y], { wide: 4 }),
    toCake: routeBetween(c, [square.x, square.y], [plate.x, plate.y], { wide: 3 }),
    toPlate: routeBetween(c, [plate.x, plate.y], [access.x, access.y], { wide: 3 }),
    toStreet: routeBetween(c, [square.x, square.y], [exit.x, exit.y], { wide: 3 }),
    toGinger: routeBetween(c, [square.x, square.y], [ginger.x, ginger.y], { wide: 3 }),
    toCaramel: routeBetween(c, [square.x, square.y], [caramel.x, caramel.y], { wide: 3 }),
    toGrove: routeBetween(c, [entry.x, entry.y], [grove.x, grove.y], { wide: 2 }),
    toWest: routeBetween(c, [entry.x, entry.y], [westBridge.x, westBridge.y], { wide: 2 }),
    toEast: routeBetween(c, [caramel.x, caramel.y], [east.x, east.y], { wide: 2 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);
  c.reserve([entry, bridgeA, square, plate, access, exit, ginger, caramel, grove, westBridge, east].map(point => [point.x, point.y]));

  // ================================================================ dressing
  // the Town Square: sweet stalls round the lemon disc, lanterns, benches
  placeAll(c, [["stall", SX - 6, 29], ["stallMint", SX + 7, 29], ["stall", SX - 6, 34], ["stallMint", SX + 7, 34], ["lantern", SX - 3, 27], ["lantern", SX + 4, 27], ["lantern", SX - 3, 36], ["lantern", SX + 4, 36], ["bench", SX - 4, 31], ["bench", SX + 5, 31]], { snap: 1 });
  placeAll(c, [["lantern", SX - 3, 44], ["lantern", SX + 4, 44], ["lantern", SX - 3, 24], ["lantern", SX + 4, 24], ["shell", 6, 29], ["shell", 53, 30], ["mushroom", 24, 44], ["mushroom", 38, 28]], { snap: 1 });
  // houses' front: crates and barrels (sugar and syrup), blocks of marzipan in the gardens
  placeAll(c, [["crate", 12, 30], ["barrel", 22, 29], ["barrel", 36, 30], ["crate", 45, 24], ["blockPink", 18, 40], ["blockMint", 41, 42], ["table", 14, 47], ["chair", 14, 48], ["table", 44, 46], ["chair", 45, 47], ["lily", 47, 34]], { snap: 1 });
  c.scatter(["hedge"], { region: (x, y) => (c.get(x, y) === c.tok("grass") || c.get(x, y) === c.tok("sugarMint")) && Math.hypot(x - SX, y - 31) > 9 && dc(x, y) > 13, count: 18, spacing: 4 });
  // decoration: sweets at the stalls, candles on the cake's plate, cherries, sprinkles on the ground
  placeDecos(c, [["sweets", SX - 5, 29], ["fruit", SX + 6, 29], ["sweets", SX - 5, 34], ["fruit", SX + 6, 34], ["cup", SX - 4, 30], ["dish", SX + 5, 30], ["sign", SX - 3, 49], ["sign", SX + 4, 49], ["bubbles", 46, 33], ["bubbles", 49, 34], ["bubbles", 47, 32], ["sparkle", 27, 15], ["sparkle", 34, 19], ["cherry", 33, 15]]);
  for (const [x, y] of [[25, 14], [27, 14], [33, 14], [35, 14], [24, 18], [36, 18]]) c.deco("candles", x, y);                    // candles on the court, in front of the cake
  c.scatterDeco(["sprinkles", "candy"], { region: (x, y) => c.isFloorAt(x, y), count: 60, spacing: 2.4 });
  c.scatterDeco(["flower", "daisy", "tulip", "tuft", "clover"], { region: (x, y) => (c.get(x, y) === c.tok("grass") || c.get(x, y) === c.tok("grassDeep") || c.get(x, y) === c.tok("sugarMint")) && dc(x, y) > 13, count: 70, spacing: 2 });
  c.scatterDeco(["cloud", "star"], { region: (x, y) => c.isFloorAt(x, y) && y < 8 || (c.isFloorAt(x, y) && x < 5), count: 8, spacing: 4 });
  c.scatterDeco(["mush"], { region: (x, y) => c.get(x, y) === c.tok("grassDeep"), count: 8, spacing: 4 });

  const repair = c.ensureConnected(() => "mask");

  // ================================================================ lights
  c.light(30.5, 10.5, 9, "#ffd0e0", 0.6);                                                  // the cake's glow
  c.light(30.5, 7.5, 3, "#ffc060", 0.5, { flicker: 0.08 });                                // its candles
  c.light(30.5, 17.5, 6, "#ffc890", 0.5, { flicker: 0.06 });                               // the chocolate fountain
  for (const [x, y] of [[25, 15], [35, 15], [25, 20], [35, 20]]) c.light(x + 0.5, y + 0.5, 4, "#ffd890", 0.35, { flicker: 0.08 });
  c.light(SX + 1.5, 31.5, 9, "#fff0b8", 0.45);                                             // the square
  for (const [x, y] of [[SX - 3, 44], [SX + 4, 44], [SX - 3, 24], [SX + 4, 24]]) c.light(x + 0.5, y + 0.5, 5, "#ffc8e0", 0.38);
  c.light(47.5, 33.5, 6, "#ffb040", 0.4, { flicker: 0.05 });                                // the caramel pond
  c.light(SX + 1.5, 49.5, 7, "#fff4d8", 0.4);

  const scene = makeScene({
    id: "fm29-04-sugar-light",
    name: "菓子の町 — 砂糖の光",
    description: "Soft pink daylight, pale sugar haze, warm amber lamps at the lanterns and the fountain.",
    theme: "core:scene-toy-candy",
    palette: { base: "#f8bcd6", secondary: "#fff6dc", line: "#fffaf0", accent: "#f06ca0", emissive: "#fff4d0", outline: "#4a2a1a", body: "#f06ca0", surface: "#fff6ec", trim: "#6a3a22", metal: "#e8c458", fabric: "#5a8ae8", detail: "#fbe46a", leaf: "#78d890", stem: "#7a4a26", petal: "#f06ca0", light: "#fff4d8" },
    ambientColor: "#fff0f2",
    ambientIntensity: 0.95,
    grading: [{ type: "color-tint", color: "#ffd8e8", strength: 0.04 }, { type: "contrast", strength: 0.16 }, { type: "light-bloom", strength: 0.24, blur: 1.6 }, { type: "vignette", strength: 0.14 }]
  });

  const review = {
    sizeTier: "M",
    spatialStructure: ["landmark-chain", "organic", "ring"],
    densityClass: "medium",
    themeStatement: "菓子でできた町。ジンジャーブレッドの家、渦巻きのロリポップの木、チョコレートの川に架かるウエハースの橋、キャラメルの池。通りの突き当たりには、正面から見ると三段のケーキの形をしたお城：白いビーズを絞ったピンクの下段、いちごを並べたクリームの中段、ろうそくとさくらんぼの上段、チョコレートの扉、前庭のチョコレートの噴水。",
    primaryLandmark: { description: "町の北端のケーキの城：三段のケーキ（ピンクの下段・いちごのクリームの中段・ろうそくの上段）と、前庭のスポンジの皿に立つチョコレートの噴水とキャンディマシン", cells: [[22, 6], [38, 21]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "南の飴細工の門の内側" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "ケーキの扉の前、前庭の北端" },
      exit: { ...exit, passableRequired: true, note: "前庭の南、ストリートの北端" },
      exits: [],
      secondaryLandmarks: [{ id: "waferBridge", ...bridgeA, note: "チョコレートの川に架かるウエハースの橋" }, { id: "townSquare", ...square, note: "レモン色の円の町の広場" }, { id: "cakePlate", ...plate, note: "ケーキの前庭のスポンジの皿" }, { id: "gingerLane", ...ginger, note: "西のジンジャーブレッドの路地" }, { id: "caramelPond", ...caramel, note: "キャラメルの池の岸" }, { id: "lollipopGrove", ...grove, note: "南東のロリポップの森" }, { id: "westBridge", ...westBridge, note: "西のウエハースの橋" }],
      activityZones: [{ id: "squareStalls", ...near(c, SX - 4, 33) }],
      quietZones: [{ id: "eastLane", ...east }]
    },
    requiredConnections: [["entry", "waferBridge"], ["waferBridge", "townSquare"], ["townSquare", "cakePlate"], ["cakePlate", "primaryLandmarkAccess"], ["townSquare", "exit"], ["townSquare", "gingerLane"], ["townSquare", "caramelPond"], ["entry", "lollipopGrove"], ["entry", "westBridge"], ["caramelPond", "eastLane"]],
    protectedRoutes: [
      protectedRoute(c, { id: "gate-to-bridge", from: "entry", to: "waferBridge", waypoints: routes.toBridge, purpose: "飴の門から通りを北へウエハースの橋へ" }),
      protectedRoute(c, { id: "bridge-to-square", from: "waferBridge", to: "townSquare", waypoints: routes.toSquare, purpose: "橋を渡って町の広場へ" }),
      protectedRoute(c, { id: "square-to-cake", from: "townSquare", to: "cakePlate", waypoints: routes.toCake, purpose: "広場から通りを北へケーキの前庭のスポンジの皿へ" }),
      protectedRoute(c, { id: "plate-to-court", from: "cakePlate", to: "primaryLandmarkAccess", waypoints: routes.toPlate, purpose: "前庭を北へ進みケーキの扉の前へ" }),
      protectedRoute(c, { id: "square-to-street", from: "townSquare", to: "exit", waypoints: routes.toStreet, purpose: "広場からケーキの南の通りの北端へ" }),
      protectedRoute(c, { id: "square-to-ginger", from: "townSquare", to: "gingerLane", waypoints: routes.toGinger, purpose: "広場から西のジンジャーブレッドの路地へ" }),
      protectedRoute(c, { id: "square-to-caramel", from: "townSquare", to: "caramelPond", waypoints: routes.toCaramel, purpose: "広場から東のキャラメルの池へ" }),
      protectedRoute(c, { id: "gate-to-grove", from: "entry", to: "lollipopGrove", waypoints: routes.toGrove, purpose: "門から南東のロリポップの森へ" }),
      protectedRoute(c, { id: "gate-to-west-bridge", from: "entry", to: "westBridge", waypoints: routes.toWest, purpose: "門から西の橋へ" }),
      protectedRoute(c, { id: "caramel-to-east", from: "caramelPond", to: "eastLane", waypoints: routes.toEast, purpose: "キャラメルの池から東の静かな路地へ" })
    ],
    visualSelfQa: SELF_QA["fm29-04"],
    intendedEnclosures: []
  };
  debugDump(c, "fm29-04");
  return { c, scene, review, repair, routes };
}

export function candySource() {
  const { c, scene, review } = designCandy();
  return toSource(c, {
    canonicalId: "FM29-04",
    id: "fm29-04",
    name: "菓子でできた町",
    description: "ジンジャーブレッドの家とロリポップの木、チョコレートの川の町。通りの突き当たりのお城は、正面から見ると三段のケーキの形をしている。",
    tags: ["fixed-map-200", "fm-29", "experimental-otherworld", "candy-town", "cake", "landmark-chain", "sweets"],
    visualScene: scene.id,
    audioScene: "fantasy-celestial:audio-cloud-archipelago",
    package: PACKAGE,
    scene,
    review
  });
}
