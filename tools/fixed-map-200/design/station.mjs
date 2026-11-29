// FM18-01 地方駅前 — redesign for the updated Core Visual (FM-06 v2).
//
// Golden hour at a small regional station. The map is a walk through one town:
// a commuter train waiting at the platform, the brick station and its portico,
// a plaza with sakura planters, a rotary with the founder's statue, a pocket
// park with a pond and a playground to the west, a lantern-lit shopping street
// that becomes the approach (参道) to a small shrine grove to the east, and the
// main road down to a canal bridge in the south.
import { Canvas, curve, toSource } from "./painter.mjs";

const W = 60, H = 42;
const STD = "yu-standard-tiles:standard-materials";
const hsv = (saturation, value, hue = 0) => ({ hsv: { hue, saturation, value } });
const palette = value => ({ palette: value });

export function designStation() {
  const c = new Canvas({ width: W, height: H, seed: 1801 });

  // ---------------------------------------------------------------- legend
  const f = (name, ch, material, appearance) => c.floor(name, ch, STD, material, appearance);
  const w = (name, ch, material, appearance) => c.wall(name, ch, STD, material, appearance);
  f("concrete", "c", "surface-concrete", { tint: "#e3d0b0" });
  f("sidewalk", "e", "surface-concrete", { tint: "#cdb594", hsv: { hue: 0, saturation: 0.9, value: 0.9 } });
  f("asphalt", "a", "surface-asphalt");
  f("asphaltDark", "A", "surface-asphalt", hsv(1, 0.78));
  f("stone", "i", "surface-polished-stone", { tint: "#dcc4a0", hsv: { hue: 0, saturation: 0.72, value: 0.82 } });
  f("concourse", "k", "surface-polished-stone", { tint: "#e8d4b0", hsv: { hue: 0, saturation: 0.8, value: 0.9 } });
  f("runner", "z", "surface-brick", { tint: "#d9a58c", hsv: { hue: 0, saturation: 0.7, value: 1.0 } });
  f("platform", "q", "surface-concrete", { tint: "#c7d0d9", hsv: { hue: 0, saturation: 0.7, value: 0.98 } });
  f("brick", "b", "surface-brick");
  f("brickPale", "B", "surface-brick", hsv(0.55, 1.1));
  f("cobble", "o", "surface-cobblestone");
  f("gravel", "v", "surface-gravel");
  f("grass", "g", "surface-grass");
  f("grassDeep", "G", "surface-grass", hsv(1.05, 0.8));
  f("forestFloor", "f", "surface-forest-floor");
  f("moss", "m", "surface-moss", hsv(0.9, 0.82));
  f("dirt", "d", "surface-dirt");
  f("bank", "r", "surface-riverbank");
  f("shallow", "s", "surface-shallow-water");
  f("deck", "w", "surface-wood-floor", hsv(0.8, 0.9));
  f("shopFloor", "u", "surface-wood-floor", hsv(0.95, 0.95));
  f("shopTile", "U", "surface-brick", hsv(0.5, 1.15));
  w("brickWall", "#", "wall-brick", { tint: "#e0a08a" });
  w("brickDark", "K", "wall-brick");
  w("woodWall", "W", "wall-wood");
  w("concreteWall", "X", "wall-concrete");
  w("trainBody", "T", "wall-metal", { tint: "#dfe8f0", hsv: { hue: 0, saturation: 0.5, value: 1.3 } });
  w("trainWindow", "N", "wall-metal", { tint: "#ffe9a8", hsv: { hue: 0, saturation: 0.6, value: 1.5 } });
  w("trainDoor", "D", "wall-metal", { tint: "#e0a030" });
  w("trainStripe", "Z", "wall-metal", { tint: "#2f9a6e", hsv: { hue: 0, saturation: 1.2, value: 1.1 } });
  w("ballast", "L", "surface-gravel-as-wall", hsv(0.6, 0.62));
  w("deep", "~", "surface-deep-water-as-wall");
  w("forest", "Y", "wall-root", hsv(0.9, 0.82));
  w("thickFoliage", "Q", "surface-moss-as-wall", hsv(1, 0.5));
  w("redPillar", "P", "wall-wood", { tint: "#c0452f" });
  w("shopRed", "R", "wall-brick", { tint: "#c47a5a" });
  w("shopCream", "H", "wall-concrete", { tint: "#e8dcc0" });
  w("shopWood", "V", "wall-wood", hsv(1.1, 0.9));
  w("fence", "F", "wall-metal", hsv(0.9, 0.8));
  w("rock", "O", "surface-rough-rock-as-wall");

  const o = (name, ch, asset, options) => c.object(name, ch, asset, options);
  o("vending", "v", "core:obstacle-vending-machine");
  o("vendingB", "J", "core:obstacle-vending-machine", { appearance: palette({ metal: "#3b6fa8", secondary: "#9fc0e8" }) });
  o("lockers", "l", "core:obstacle-locker-bank");
  o("bench", "b", "core:obstacle-park-bench");
  o("shelter", "u", "core:obstacle-bus-shelter");
  o("kiosk", "K", "core:obstacle-street-kiosk");
  o("bikeCanopy", "s", "core:obstacle-solar-canopy");
  o("planter", "p", "core:obstacle-hydroponic-planter");
  o("gate", "g", "core:obstacle-scanner");
  o("desk", "d", "core:obstacle-office-desk");
  o("sofa", "f", "core:obstacle-sofa");
  o("candy", "y", "core:obstacle-candy-machine");
  o("signal", "S", "core:obstacle-signal-tower");
  o("barrier", "x", "core:obstacle-traffic-barrier");
  o("dumpster", "D", "core:obstacle-dumpster");
  o("taxi", "T", "core:obstacle-vehicle-wreck", { appearance: palette({ body: "#e0b020", surface: "#f4d860", metal: "#8a8a8a" }) });
  o("carWhite", "W", "core:obstacle-vehicle-wreck", { appearance: palette({ body: "#e8ecf0", surface: "#ffffff", metal: "#9aa3ad" }) });
  o("carBlue", "B", "core:obstacle-vehicle-wreck", { appearance: palette({ body: "#3b5f9a", surface: "#7fa0d0", metal: "#8a8a8a" }) });
  o("stallRed", "M", "core:obstacle-market-stall", { appearance: palette({ fabric: "#c0453a", surface: "#c8a070" }) });
  o("stallGreen", "N", "core:obstacle-market-stall", { appearance: palette({ fabric: "#4a8a5a", surface: "#c8a070" }) });
  o("stallBlue", "n", "core:obstacle-market-stall", { appearance: palette({ fabric: "#3b6fa8", surface: "#c8a070" }) });
  o("stallYellow", "m", "core:obstacle-market-stall", { appearance: palette({ fabric: "#d8a62a", surface: "#c8a070" }) });
  o("lantern", "j", "core:obstacle-stone-lantern");
  o("altar", "A", "core:obstacle-shrine-altar");
  o("bell", "e", "core:obstacle-temple-bell");
  o("guardian", "G", "core:obstacle-guardian-statue");
  o("statue", "H", "core:obstacle-knight-statue");
  o("sakura", "k", "core:obstacle-broadleaf-tree", { appearance: palette({ body: "#e9a0b8", leaf: "#f0b2c6", stem: "#6a4a3a", petal: "#f7c9d6", flowerCenter: "#e8789a" }) });
  o("tree", "t", "core:obstacle-broadleaf-tree", { appearance: palette({ body: "#5b9a48", leaf: "#4f8a3a", stem: "#5a4030" }) });
  o("conifer", "c", "core:obstacle-conifer-tree", { appearance: palette({ body: "#2f6a4a", leaf: "#2f6a4a", stem: "#4a3428" }) });
  o("willow", "w", "core:obstacle-willow-tree", { appearance: palette({ body: "#6a9a4a", leaf: "#6a9a4a", stem: "#5a4030" }) });
  o("bonsai", "o", "core:obstacle-bonsai-pedestal");
  o("lowTable", "q", "core:obstacle-low-table");
  o("roundTable", "r", "core:obstacle-round-table", { attachments: [{ slot: "surface", asset: "core:decor-cup" }] });
  o("chair", "h", "core:obstacle-chair");
  o("column", "i", "core:obstacle-stone-column");
  o("carousel", "a", "core:obstacle-carousel-core");
  o("toyBlock", "z", "core:obstacle-giant-toy-block");
  o("lily", "L", "core:obstacle-giant-lily");
  o("hedge", "E", "core:obstacle-hedge-block");
  o("log", "F", "core:obstacle-fallen-log");
  o("rock", "R", "core:obstacle-standing-stone");
  o("crates", "C", "core:obstacle-crate-stack");
  o("barrels", "Q", "core:obstacle-barrel-stack");
  o("handcart", "Y", "core:obstacle-handcart");
  o("well", "V", "core:obstacle-well");
  o("board", "I", "core:obstacle-bauhaus-screen");
  o("longBread", "1", "core:obstacle-long-table", { attachments: [{ slot: "surface", asset: "core:decor-bread-tray" }] });
  o("longPottery", "2", "core:obstacle-long-table", { attachments: [{ slot: "surface", asset: "core:decor-pottery-set" }] });
  o("cupboard", "3", "core:obstacle-cupboard");
  o("lampPost", "P", "core:obstacle-stone-column", { appearance: palette({ body: "#4a5058", surface: "#6a7078", trim: "#3a4048" }) });

  const d = (name, ch, asset) => c.decoration(name, ch, asset);
  d("lamp", "l", "core:decor-street-lamp");
  d("marking", "m", "core:decor-road-marking");
  d("roadSign", "s", "core:decor-road-sign");
  d("manhole", "h", "core:decor-manhole-cover");
  d("drain", "D", "core:decor-drain-grate");
  d("mailbox", "b", "core:decor-mailbox");
  d("meter", "p", "core:decor-parking-meter");
  d("hydrant", "y", "core:decor-fire-hydrant");
  d("trash", "t", "core:decor-trash-bag");
  d("newspaper", "n", "core:decor-newspaper");
  d("poster", "P", "core:decor-poster");
  d("cardboard", "c", "core:decor-cardboard-stack");
  d("planterBox", "x", "core:decor-planter-box");
  d("cone", "C", "core:decor-traffic-cone");
  d("camera", "S", "core:decor-security-camera");
  d("stripe", "w", "core:decor-warning-stripe");
  d("banner", "B", "core:decor-banner");
  d("sign", "g", "core:decor-signboard");
  d("lanternHang", "H", "core:decor-hanging-lantern");
  d("trim", "T", "core:decor-canopy-trim");
  d("goods", "G", "core:decor-hanging-goods");
  d("food", "F", "core:decor-food-basket");
  d("fruit", "U", "core:decor-fruit-display");
  d("fish", "f", "core:decor-fish-basket");
  d("bread", "R", "core:decor-bread-tray");
  d("pottery", "J", "core:decor-pottery-set");
  d("cloth", "Z", "core:decor-fabric-roll");
  d("flowerbed", "e", "core:decor-flowerbed-border");
  d("flower", "o", "core:decor-flower");
  d("tulip", "u", "core:decor-tulip");
  d("daisy", "d", "core:decor-daisy");
  d("sunflower", "O", "core:decor-sunflower");
  d("potted", "i", "core:decor-potted-plant");
  d("bonsaiS", "j", "core:decor-small-bonsai");
  d("lotus", "L", "core:decor-lotus");
  d("waterLily", "V", "core:decor-water-lily");
  d("lilyPad", "A", "core:decor-lily-pad");
  d("reed", "r", "core:decor-reed-clump");
  d("cattail", "a", "core:decor-cattail");
  d("tall", "1", "core:decor-tall-grass");
  d("tuft", "2", "core:decor-grass-tuft");
  d("fern", "3", "core:decor-fern");
  d("mossPatch", "4", "core:decor-moss-patch");
  d("pebbles", "5", "core:decor-pebble-cluster");
  d("leaves", "6", "core:decor-leaf-litter");
  d("incense", "7", "core:decor-incense-burner");
  d("offering", "8", "core:decor-offering-tray");
  d("prayer", "9", "core:decor-prayer-paper");
  d("knot", "0", "core:decor-knot-charm");
  d("crest", "!", "core:decor-crest-plaque");
  d("coin", "@", "core:decor-coin-pile");
  d("scale", "#", "core:decor-weighing-scale");
  d("rose", "$", "core:decor-rose");
  d("wild", "%", "core:decor-wildflower-cluster");
  d("sapling", "&", "core:decor-sapling");
  d("bush", "*", "core:decor-small-bush");
  d("rope", "=", "core:decor-rope-coil");
  d("bottle", "^", "core:decor-bottle");
  d("cup", "(", "core:decor-cup");
  d("book", "k", "core:decor-book");
  d("cushion", "z", "core:decor-cushion");
  d("rug", ")", "core:decor-rug");

  // ================================================================ terrain
  // Ground: city concrete, with a root-wall treeline that frames the map.
  c.fillAll("concrete");
  const edgeDistance = (x, y) => Math.min(x, W - 1 - x, y, H - 1 - y);
  const foliage = (x, y) => (c.noise(x + 40, y + 7, 3, 2) > 0.5 ? "thickFoliage" : "forest");

  // North: embankment, ballast, the train and the platform.
  c.rect(0, 0, W - 1, 2, "forest");
  c.paint((x, y) => y <= 2 && c.noise(x, y, 3, 2) > 0.55, "thickFoliage");
  c.rect(2, 2, 57, 6, "ballast");
  const trainSpans = [[8, 28], [31, 51]];
  for (const [x0, x1] of trainSpans) {
    c.rect(x0, 3, x1, 3, "trainBody");
    c.rect(x0, 4, x1, 4, "trainWindow");
    c.rect(x0, 5, x1, 5, "trainStripe");
    for (const dx of [4, 10, 16]) { c.rect(x0 + dx, 3, x0 + dx + 1, 5, "trainDoor"); }
    c.rect(x0, 3, x0, 5, "trainBody");
    c.rect(x1, 3, x1, 5, "trainBody");
  }
  c.rect(2, 7, 57, 10, "platform");

  // Station building: wings, concourse, gate opening to the platform, arcade to the plaza.
  c.rect(15, 11, 44, 18, "brickWall");
  c.rect(16, 12, 43, 17, "concourse");
  c.rect(27, 11, 33, 11, "concourse");
  c.rect(27, 13, 32, 17, "runner");
  c.paint((x, y) => x >= 16 && x <= 43 && y >= 12 && y <= 17 && c.get(x, y) === c.tok("concourse") && ((x + y) % 6 === 0), "stone");
  c.rect(26, 18, 33, 18, "concourse");
  c.rect(21, 18, 22, 18, "concourse");
  c.rect(37, 18, 38, 18, "concourse");
  c.rect(15, 14, 15, 15, "concourse");
  c.rect(44, 14, 44, 15, "concourse");
  // The central pavilion is taller: a darker brick bay flanks the arcade.
  c.rect(24, 17, 25, 18, "brickDark");
  c.rect(34, 17, 35, 18, "brickDark");

  // Forecourt and plaza.
  c.rect(14, 19, 52, 20, "stone");
  c.ellipse(30, 25, 15.5, 5, "stone");
  c.paint((x, y) => y >= 19 && y <= 28 && c.get(x, y) === c.tok("stone") && c.noise(x, y, 2.6, 1) > 0.78, "concrete");
  c.rect(26, 19, 33, 28, "brick");
  c.paint((x, y) => y >= 21 && y <= 28 && x >= 26 && x <= 33 && ((x + y) % 7 === 0), "brickPale");
  for (const [bx, by, br] of [[19.5, 24.2, 3.6], [40.5, 28.3, 3.3], [24.5, 22.5, 1.5]]) c.disc(bx, by, br, (x, y) => (c.noise(x, y, 2, 1) > 0.72 ? "grassDeep" : "grass"));
  // Sidewalks along the main road.
  c.paint((x, y) => y >= 27 && y <= 34 && c.get(x, y) === c.tok("concrete"), "sidewalk");

  // Main road with a Y-junction into the rotary road.
  c.stroke(curve([[1, 30.9], [14, 30.6], [30, 30.9], [46, 30.5], [58, 30.2]], 10), 1.9, "asphalt", { jitter: 0.1, seed: 31 });
  c.stroke(curve([[13, 25.5], [19, 26.7], [23, 28.4], [26, 30.2]], 8), 1.4, "asphalt", { jitter: 0.1, seed: 32 });
  // Rotary: ring road, concrete curb and a planted island.
  const ROT = [8.5, 25.3];
  c.disc(ROT[0], ROT[1], 5.6, "asphalt");
  c.disc(ROT[0], ROT[1], 3.2, "concrete");
  c.disc(ROT[0], ROT[1], 2.55, (x, y) => (c.noise(x, y, 2, 1) > 0.7 ? "grassDeep" : "grass"));

  // Taxi rank (east of the forecourt, west of the shopping street).
  c.rect(34, 21, 43, 24, "asphaltDark");
  // Shopping street and shrine approach.
  c.rect(48, 21, 52, 29, "brickPale");
  c.rect(49, 19, 51, 20, "brickPale");
  // Four tiny enterable shops, two on each side of the lane, each with a door onto it.
  c.rect(44, 21, 47, 24, "shopRed"); c.rect(45, 22, 46, 23, "shopTile"); c.set(47, 23, "shopTile");
  c.rect(44, 25, 47, 28, "shopCream"); c.rect(45, 26, 46, 27, "shopFloor"); c.set(47, 27, "shopFloor");
  c.rect(53, 21, 57, 24, "shopWood"); c.rect(54, 22, 56, 23, "shopFloor"); c.set(53, 23, "shopFloor");
  c.rect(53, 25, 57, 28, "shopRed"); c.rect(54, 26, 56, 27, "shopTile"); c.set(53, 27, "shopTile");
  c.rect(53, 29, 57, 29, "concreteWall");

  // River with a promenade bank and a bridge.
  const river = curve([[-2, 38.1], [14, 37.7], [30, 38.2], [46, 37.8], [62, 38.3]], 10);
  c.stroke(river, 3.4, (x, y) => (c.noise(x, y, 3, 1) > 0.66 ? "dirt" : "bank"));
  c.stroke(river, 2.5, "shallow");
  c.stroke(river, 1.45, "deep");
  c.paint((x, y) => y >= 33 && y <= 35 && c.get(x, y) === c.tok("sidewalk"), (x, y) => (c.noise(x + 5, y, 4, 2) > 0.45 ? "grass" : "grassDeep"));
  c.stroke(curve([[2, 34.6], [14, 34.1], [30, 34.5], [46, 34.2], [57, 34.6]], 8), 0.85, "cobble");
  c.rect(28, 33, 32, 40, "deck");
  c.rect(27, 36, 27, 40, "fence");
  c.rect(33, 36, 33, 40, "fence");
  c.rect(28, 31, 32, 32, "asphalt");
  c.rect(28, 33, 32, 35, "brick");

  // West: a pocket park with a pond.
  c.rect(1, 11, 14, 11, "thickFoliage");
  c.paint((x, y) => x >= 1 && x <= 14 && y >= 12 && y <= 19 && !(((x - 8.5) ** 2 + (y - 25.3) ** 2) < 33), (x, y) => (c.noise(x + 12, y, 3.4, 2) > 0.55 ? "grassDeep" : "grass"));
  c.disc(5.6, 15.6, 3.4, "bank");
  c.disc(5.6, 15.6, 2.6, "shallow");
  c.disc(5.4, 15.4, 1.3, "deep");
  c.stroke(curve([[14, 19.5], [11, 17], [9, 14.5], [10.5, 12.5]], 8), 0.8, "cobble");
  // East: the shrine grove.
  c.rect(45, 11, 58, 11, "forest");
  c.paint((x, y) => x >= 45 && x <= 58 && y >= 12 && y <= 18, (x, y) => { const n = c.noise(x, y, 3, 2); return n > 0.66 ? "moss" : n > 0.34 ? "forestFloor" : "grassDeep"; });
  c.rect(49, 12, 51, 19, "cobble");
  c.rect(47, 12, 53, 14, "woodWall");
  c.rect(48, 13, 52, 14, "deck");
  c.rect(48, 19, 48, 19, "redPillar");
  c.rect(52, 19, 52, 19, "redPillar");
  c.rect(49, 19, 51, 19, "cobble");

  // Frame the map with a treeline of irregular thickness.
  c.paint((x, y) => edgeDistance(x, y) <= 1 + Math.floor(c.noise(x, y, 4, 2) * 2.6) && y > 2 && y < H - 1, foliage);
  c.rect(28, 36, 32, 40, "deck");
  c.seal("forest");

  // ---------------------------------------------------------------- reserve
  const routes = {
    gatesToForecourt: [[31, 13], [31, 20]],
    forecourtToTown: [[31, 20], [31, 40]],
    forecourtToShrine: [[31, 20], [50, 20], [50, 15]]
  };
  for (const waypoints of Object.values(routes)) c.reservePath(waypoints, 0);
  c.reserveRect(30, 20, 32, 25);
  c.reserveRect(32, 20, 50, 20);
  c.reserveRect(50, 15, 50, 20);
  c.reserveRect(27, 19, 32, 28);
  c.reserveRect(50, 15, 50, 29);
  c.reserveRect(28, 31, 32, 40);
  c.reserveRect(28, 13, 33, 17);
  c.reserveRect(14, 14, 14, 15);
  c.reserveRect(45, 14, 46, 15);
  c.reserveRect(21, 19, 22, 20);
  c.reserveRect(37, 19, 38, 20);

  // ---------------------------------------------------------------- station
  c.putAll([
    // gates (two 2-wide passages) and the ticket hall
    ["gate", 27, 12], ["gate", 30, 12], ["gate", 33, 12],
    ["desk", 17, 13], ["desk", 18, 13], ["desk", 19, 13], ["gate", 21, 13], ["gate", 22, 13], ["board", 24, 13],
    ["bench", 17, 16], ["bench", 19, 16], ["sofa", 23, 16], ["sofa", 24, 16],
    ["vending", 36, 13], ["vendingB", 37, 13], ["vending", 38, 13], ["kiosk", 40, 13],
    ["candy", 35, 16], ["candy", 36, 16], ["lockers", 42, 15], ["lockers", 42, 16], ["lockers", 42, 17], ["bench", 39, 16], ["bench", 38, 17], ["bench", 26, 16], ["bench", 35, 14], ["planter", 27, 17], ["planter", 25, 13], ["roundTable", 22, 14], ["chair", 21, 14], ["chair", 23, 14]
  ]);
  // portico pillars and entrance planters
  c.putAll([["column", 24, 19], ["column", 35, 19], ["column", 26, 19], ["column", 33, 19], ["planter", 25, 19], ["planter", 34, 19]]);
  // platform furniture
  for (const x of [6, 11, 17, 21, 37, 41, 47, 52]) c.put("bench", x, 9, { strict: true });
  for (const x of [14, 25, 45]) c.put("shelter", x, 9, { strict: true });
  c.putAll([["vending", 23, 10], ["vendingB", 39, 10], ["signal", 55, 8], ["barrier", 3, 8], ["barrier", 3, 9], ["barrier", 56, 9], ["lockers", 34, 10], ["planter", 8, 10], ["planter", 19, 10], ["planter", 42, 10], ["planter", 53, 10], ["handcart", 10, 8], ["handcart", 46, 8], ["crates", 9, 8], ["dumpster", 3, 10], ["candy", 49, 10]]);

  // ---------------------------------------------------------------- plaza
  c.putAll([
    ["sakura", 19, 23], ["sakura", 40, 27], ["bench", 22, 24], ["bench", 17, 25], ["bench", 38, 28], ["bench", 43, 28],
    ["planter", 22, 22], ["planter", 36, 27], ["taxi", 35, 22], ["taxi", 38, 22], ["carWhite", 41, 22],
    ["bikeCanopy", 15, 19], ["bikeCanopy", 17, 19], ["bikeCanopy", 19, 19],
    ["vending", 24, 28], ["dumpster", 20, 28], ["shelter", 24, 26], ["carBlue", 12, 31], ["carWhite", 38, 31], ["taxi", 47, 31]
  ]);
  // rotary: the founder's statue among sakura
  c.putAll([["statue", 8, 25], ["sakura", 6, 23], ["sakura", 9, 27], ["bonsai", 11, 25]]);
  // south promenade
  for (const x of [5, 13, 20, 36, 44, 51]) c.put("bench", x, 35, { strict: true });
  c.putAll([["kiosk", 38, 33], ["roundTable", 36, 34], ["roundTable", 41, 35], ["chair", 35, 34], ["chair", 37, 34], ["chair", 40, 35], ["chair", 42, 35]]);
  c.putAll([["willow", 9, 34], ["willow", 24, 34], ["willow", 46, 34], ["willow", 54, 34]]);

  // ---------------------------------------------------------------- park
  c.putAll([["carousel", 10, 12], ["toyBlock", 12, 16], ["candy", 13, 19], ["bench", 3, 19], ["bench", 8, 18], ["rock", 3, 13]]);
  for (const [x, y] of [[2, 12], [4, 12], [2, 18], [11, 19]]) c.put("hedge", x, y);
  c.scatter(["sakura", "tree"], { region: (x, y) => x >= 2 && x <= 13 && y >= 12 && y <= 19, count: 4, spacing: 3.2, allowOn: s => [c.tok("grass"), c.tok("grassDeep")].includes(s) });
  c.scatter(["lily"], { region: (x, y) => (x - 5.6) ** 2 + (y - 15.6) ** 2 < 5, count: 1, spacing: 3, allowOn: s => s === c.tok("shallow") });

  // ---------------------------------------------------------------- shopping street
  c.putAll([
    ["stallRed", 51, 21], ["stallGreen", 51, 24], ["stallBlue", 48, 25], ["stallYellow", 51, 28],
    // bakery, florist, fishmonger and a pottery and cloth shop
    ["longBread", 45, 22], ["planter", 45, 26], ["planter", 46, 26],
    ["barrels", 54, 22], ["crates", 55, 22], ["barrels", 56, 22], ["longPottery", 54, 26], ["cupboard", 56, 26]
  ]);

  // ---------------------------------------------------------------- shrine
  c.putAll([
    ["altar", 50, 13], ["bell", 52, 14], ["lantern", 48, 17], ["lantern", 52, 17], ["lantern", 48, 15], ["lantern", 52, 15],
    ["guardian", 48, 18], ["guardian", 52, 18], ["well", 46, 16], ["rock", 47, 18]
  ]);
  c.scatter(["conifer", "conifer", "tree"], { region: (x, y) => x >= 45 && x <= 58 && y >= 12 && y <= 18 && !(x >= 47 && x <= 53 && y <= 19), count: 14, spacing: 2.6, allowOn: s => [c.tok("moss"), c.tok("forestFloor"), c.tok("grassDeep")].includes(s) });

  // ---------------------------------------------------------------- repair
  c.scatter(["tree", "sakura", "conifer"], { region: (x, y) => (x <= 5 || x >= 55) && y > 11 && y < 33, count: 8, spacing: 3, allowOn: s => [c.tok("grass"), c.tok("grassDeep"), c.tok("concrete"), c.tok("sidewalk")].includes(s) });
  const repair = c.ensureConnected((x, y) => (c.get(x, y) === c.tok("grass") || c.get(x, y) === c.tok("grassDeep") ? "thickFoliage" : "concreteWall"));

  // ================================================================ decoration
  const onFloor = (...names) => surface => names.map(n => c.tok(n)).includes(surface);
  // Platform: edge stripe, lamps, name boards.
  for (let x = 3; x <= 56; x++) c.deco("stripe", x, 7);
  for (const x of [5, 13, 20, 27, 35, 42, 49, 55]) c.deco("lamp", x, 8);
  c.decoAll([["newspaper", 7, 9], ["trash", 15, 10], ["cone", 4, 7], ["cone", 55, 7], ["poster", 33, 10], ["cardboard", 35, 10]]);
  // Concourse and station front.
  c.decoAll([
    ["poster", 16, 14], ["poster", 20, 13], ["poster", 25, 14], ["poster", 41, 17], ["potted", 16, 17], ["potted", 43, 17], ["potted", 43, 13], ["potted", 16, 13],
    ["trash", 40, 17], ["newspaper", 18, 17], ["cardboard", 36, 17],
    ["banner", 27, 20], ["banner", 32, 20], ["crest", 29, 19], ["crest", 31, 19], ["lamp", 24, 21], ["lamp", 35, 21],
    ["flowerbed", 25, 21], ["flowerbed", 34, 21], ["tulip", 25, 22], ["tulip", 34, 22], ["mailbox", 21, 21], ["hydrant", 23, 20], ["meter", 17, 21]
  ]);
  // Plaza planters and flowers.
  for (const [cx, cy, count] of [[19.5, 24, 14], [40.5, 28, 12]]) {
    c.scatterDeco(["flowerbed", "flower", "tulip", "daisy", "tuft"], { region: (x, y) => Math.hypot(x + 0.5 - cx, y + 0.5 - cy) < 3, count, spacing: 1.2, allowOn: onFloor("stone", "concrete", "sidewalk", "grass") });
  }
  c.decoAll([["lamp", 14, 21], ["lamp", 45, 20], ["lamp", 24, 24], ["lamp", 37, 25], ["lamp", 22, 28], ["lamp", 34, 28], ["camera", 29, 19], ["manhole", 26, 26], ["drain", 36, 28], ["trash", 21, 28], ["newspaper", 25, 28]]);
  c.decoAll([["marking", 36, 23], ["marking", 40, 23], ["cone", 33, 22], ["cone", 33, 24]]);
  // Main road: lamps, markings, crossing at the bridge street.
  for (const x of [4, 16, 26, 36, 46, 55]) c.deco("lamp", x, 28);
  for (const x of [9, 21, 41, 53]) c.deco("marking", x, 31);
    c.decoAll([["manhole", 18, 31], ["manhole", 44, 30], ["drain", 12, 33], ["drain", 40, 33], ["hydrant", 47, 28], ["mailbox", 41, 28], ["meter", 36, 32], ["meter", 38, 32]]);
  // Rotary island.
  c.scatterDeco(["flowerbed", "flower", "tulip", "daisy", "rose", "tuft"], { region: (x, y) => Math.hypot(x + 0.5 - 8.5, y + 0.5 - 25.3) < 2.7, count: 22, spacing: 1.1, allowOn: onFloor("grass", "grassDeep", "concrete") });
  c.decoAll([["cone", 13, 22], ["cone", 4, 29], ["roadSign", 14, 28], ["roadSign", 3, 21], ["lamp", 13, 24], ["lamp", 3, 27]]);
  // Park.
  const distPond = (x, y) => Math.hypot(x + 0.5 - 5.6, y + 0.5 - 15.6);
  c.scatterDeco(["reed", "cattail", "reed"], { region: (x, y) => distPond(x, y) > 2.4 && distPond(x, y) < 3.6, count: 12, spacing: 1.5, allowOn: onFloor("bank", "shallow") });
  c.scatterDeco(["lilyPad", "waterLily", "lotus"], { region: (x, y) => distPond(x, y) < 2.7 && distPond(x, y) > 1.4, count: 7, spacing: 1.5, allowOn: onFloor("shallow") });
  c.scatterDeco(["flower", "tulip", "daisy", "sunflower", "tuft", "bush", "wild"], { region: (x, y) => x >= 1 && x <= 14 && y >= 12 && y <= 19, count: 46, spacing: 1.3, allowOn: onFloor("grass", "grassDeep") });
  c.decoAll([["lamp", 8, 19], ["lamp", 12, 13], ["lamp", 3, 16], ["potted", 9, 18], ["sign", 13, 18]]);
  // Shopping street: awnings, signs and goods in front of each shopfront.
  const westFront = [[21, "food"], [22, "fruit"], [23, "bread"], [24, "pottery"], [25, "cloth"], [26, "goods"], [27, "fish"], [28, "goods"]];
  const eastFront = [[21, "goods"], [22, "cloth"], [23, "fish"], [24, "food"], [25, "fruit"], [26, "bread"], [27, "pottery"], [28, "trim"]];
  for (const [y, name] of westFront) c.deco(name, 48, y);
  for (const [y, name] of eastFront) c.deco(name, 52, y);
  for (const y of [22, 25, 28]) { c.deco("lanternHang", 49, y); c.deco("lanternHang", 51, y); }
  c.decoAll([["sign", 48, 21], ["sign", 52, 21], ["trim", 49, 21], ["trim", 51, 21], ["newspaper", 50, 28], ["trash", 52, 29], ["cardboard", 48, 29], ["hydrant", 51, 20], ["banner", 49, 20], ["banner", 51, 20], ["lanternHang", 49, 23], ["lanternHang", 51, 23]]);
  c.decoAll([
    ["bread", 45, 23], ["food", 46, 23], ["tulip", 45, 27], ["flower", 46, 27], ["daisy", 45, 27], ["fish", 54, 23], ["fish", 55, 23], ["food", 56, 23],
    ["cloth", 54, 27], ["cloth", 55, 27], ["pottery", 56, 27], ["lanternHang", 47, 23], ["lanternHang", 47, 27], ["lanternHang", 53, 23], ["lanternHang", 53, 27]
  ]);
  // Shrine.
  c.decoAll([["incense", 49, 14], ["offering", 50, 14], ["coin", 51, 14], ["knot", 48, 13], ["knot", 52, 13], ["prayer", 49, 16], ["prayer", 51, 16], ["incense", 47, 17], ["offering", 47, 16]]);
  c.scatterDeco(["fern", "mossPatch", "leaves", "tall", "pebbles", "tuft"], { region: (x, y) => x >= 45 && x <= 58 && y >= 12 && y <= 18, count: 46, spacing: 1.3, allowOn: onFloor("moss", "forestFloor", "grassDeep") });
  // Promenade and river.
  for (const x of [4, 12, 21, 27, 33, 43, 50, 56]) c.deco("lamp", x, 33);
  c.decoAll([["lamp", 28, 35], ["lamp", 32, 35], ["flowerbed", 29, 33], ["flowerbed", 30, 33], ["potted", 36, 33], ["potted", 40, 33], ["cup", 36, 33], ["trash", 47, 35], ["manhole", 18, 33]].filter(([n, x, y]) => !(n === "cup" && c.occupied.has(c.index(x, y)))));
  const distRiver = (x, y) => Math.abs(y - 38) ;
  c.scatterDeco(["reed", "cattail", "reed", "reed"], { region: (x, y) => (y === 35 || y === 36 || y === 40) && !(x >= 27 && x <= 33), count: 38, spacing: 1.3, allowOn: onFloor("bank", "shallow", "dirt") });
  c.scatterDeco(["lilyPad", "waterLily", "lotus"], { region: (x, y) => (y === 36 || y === 40) && !(x >= 27 && x <= 33), count: 14, spacing: 2, allowOn: onFloor("shallow") });
  c.scatterDeco(["flower", "daisy", "tuft", "tall", "wild", "tulip"], { region: (x, y) => y >= 33 && y <= 35, count: 36, spacing: 1.6, allowOn: onFloor("grass", "grassDeep") });

  // ================================================================ lights
  const lampLight = "#ffd9a0";
  for (const [x, y] of [[5, 8.5], [13, 8.5], [20, 8.5], [27, 8.5], [35, 8.5], [42, 8.5], [49, 8.5], [55, 8.5]]) c.light(x + 0.5, y, 4, lampLight, 0.42, { flicker: 0.02 });
  for (const [x, y] of [[24, 21], [35, 21], [14, 21], [45, 20], [24, 24], [37, 25], [22, 28], [34, 28], [4, 28], [16, 28], [26, 28], [36, 28], [46, 28], [55, 28], [13, 24], [3, 27], [8, 19], [12, 13], [3, 16], [4, 33], [12, 33], [21, 33], [27, 33], [33, 33], [43, 33], [50, 33], [56, 33]]) c.light(x + 0.5, y + 0.5, 3.6, lampLight, 0.4, { flicker: 0.02 });
  c.light(30, 14.5, 6.5, "#fff0c8", 0.75);
  c.light(21, 14.5, 4, "#fff0c8", 0.45);
  c.light(38, 14.5, 4, "#fff0c8", 0.45);
  c.light(30, 9.5, 5.5, "#fff0c8", 0.45);
  for (const x of [13, 20, 36, 44]) c.light(x, 4.5, 3, "#ffe7b0", 0.45);
  for (const [x, y] of [[36.5, 13.5], [37.5, 13.5], [38.5, 13.5], [23.5, 10.5], [39.5, 10.5], [24.5, 28.5], [35.5, 16.5], [36.5, 16.5], [13.5, 19.5]]) c.light(x, y, 1.9, "#cfe8ff", 0.35);
  for (const [x, y] of [[48.5, 22], [52.5, 22], [48.5, 25.5], [52.5, 25.5], [50.5, 23.5], [50.5, 27], [49.5, 29]]) c.light(x, y, 2.7, "#ffb35a", 0.55, { flicker: 0.05 });
  for (const [x, y] of [[48.5, 17.5], [52.5, 17.5], [48.5, 15.5], [52.5, 15.5]]) c.light(x, y, 2.8, "#ff9a4a", 0.62, { flicker: 0.07 });
  c.light(50.5, 13.8, 3.2, "#ffb870", 0.55, { flicker: 0.06 });
  c.light(38.8, 33.8, 3.6, "#ffd18a", 0.5, { flicker: 0.03 });
  c.light(5.6, 15.6, 4.4, "#b4cdff", 0.28);
  c.light(8.5, 25.3, 4, "#ffcf9a", 0.3);
  for (const x of [8, 20, 40, 52]) c.light(x, 38, 4.2, "#a9c2ff", 0.22);
  c.light(1, 10, 16, "#ff9a50", 0.3);
  c.light(1, 30, 16, "#ff9a50", 0.28);

  const scene = {
    id: "fm18-01-goldenhour",
    name: "地方駅前 — 夕景",
    description: "Golden hour: low warm sun from the west, lamps and lanterns just coming on, a warm haze over the canal.",
    coreStyle: {
      theme: "core:scene-modern-metropolis",
      decorationDensity: 0,
      palette: { base: "#4a5563", secondary: "#7d8a99", line: "#e8e8e8", accent: "#e0a030", emissive: "#fff2b0", outline: "#1c222b", body: "#5f6b7a", surface: "#c9ced6", trim: "#3a4350", metal: "#9aa3ad", fabric: "#c0563f", detail: "#d7dde5", leaf: "#4f8a3a", stem: "#3d6a2a", petal: "#e86f7f", light: "#ffe8b0" }
    },
    lighting: { ambientColor: "#ffc896", ambientIntensity: 0.74 },
    fog: { mode: "low-ground", color: "#ffcf9a", opacity: 0.04, speed: 0.025, scale: 1.6 },
    colorGrading: [{ type: "color-tint", color: "#ff9a50", strength: 0.1 }, { type: "contrast", strength: 0.18 }, { type: "light-bloom", strength: 0.14, blur: 1.2 }, { type: "vignette", strength: 0.24 }]
  };

  const near = (x, y) => { const [nx, ny] = c.nearestFree(x, y); return { x: nx, y: ny }; };
  const review = {
    sizeTier: "M",
    spatialStructure: ["hub", "asymmetric-branching", "town-walk"],
    densityClass: "medium",
    themeStatement: "夕暮れの地方駅前。停車中の電車とホーム、赤煉瓦の駅舎、桜の植わる広場とロータリー、西の公園、提灯の参道商店街から続く東の鎮守の森、南の本通りと運河の橋が、ひとつの町の歩行として非対称に連なる。",
    primaryLandmark: { description: "赤煉瓦の駅舎の正面アーケードと柱廊（広場の煉瓦の軸線が真正面から受ける）", cells: [[30, 18]], viewOnly: false },
    anchors: {
      entry: { x: 31, y: 13, passableRequired: true, note: "改札を抜けた直後の駅舎コンコース" },
      primaryLandmarkAccess: { x: 31, y: 20, passableRequired: true, note: "柱廊を出た駅前広場の入口" },
      exit: { x: 31, y: 40, passableRequired: true, note: "運河の橋を渡った先（町へ）" },
      exits: [{ id: "shrine", x: 50, y: 15, note: "参道の奥、鎮守の森の社の前" }],
      secondaryLandmarks: [
        { id: "platform", ...near(30, 8), note: "電車が停まるホーム" },
        { id: "taxiPool", ...near(36, 25), note: "タクシー乗り場の前" },
        { id: "statue", ...near(9, 24), note: "ロータリー中央島の銅像" },
        { id: "busStop", ...near(25, 27), note: "広場の縁のバス停" },
        { id: "pondPark", ...near(8, 17), note: "西の公園の池のほとり" },
        { id: "playground", ...near(9, 15), note: "公園の回転遊具のそば" },
        { id: "shopLane", ...near(50, 22), note: "提灯の下がる参道商店街" },
        { id: "kiosk", ...near(37, 33), note: "運河沿いの売店のテラス" }
      ],
      activityZones: [{ id: "square", ...near(31, 23) }, { id: "lane", ...near(50, 24) }],
      quietZones: [{ id: "park", ...near(6, 18) }, { id: "shrineGrove", ...near(55, 14) }, { id: "promenade", ...near(22, 34) }]
    },
    requiredConnections: [
      ["entry", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "exit"], ["primaryLandmarkAccess", "shrine"], ["entry", "platform"], ["entry", "taxiPool"],
      ["entry", "statue"], ["entry", "busStop"], ["entry", "pondPark"], ["entry", "playground"], ["entry", "shopLane"], ["entry", "kiosk"]
    ],
    protectedRoutes: [
      { id: "gates-to-forecourt", from: "entry", to: "primaryLandmarkAccess", waypoints: routes.gatesToForecourt, minWidth: 2, purpose: "改札の先のコンコースから柱廊を抜けて広場へ" },
      { id: "forecourt-to-town", from: "primaryLandmarkAccess", to: "exit", waypoints: routes.forecourtToTown, minWidth: 2, purpose: "広場の軸線から本通りを渡り、運河の橋へ" },
      { id: "forecourt-to-shrine", from: "primaryLandmarkAccess", to: "shrine", waypoints: routes.forecourtToShrine, minWidth: 2, purpose: "広場から参道商店街を抜けて鎮守の森の社へ" }
    ],
    visualSelfQa: {
      V01_primaryLandmarkReadability: { status: "SELF_QA_PASS", note: "赤煉瓦の駅舎を最大の質量とし、正面の柱廊と煉瓦の軸線が広場の真正面から受ける。軸線の左右に桜の植え込みとタクシー乗り場を非対称に置く。" },
      V02_themeReadability: { status: "SELF_QA_PASS", note: "停車中の電車とホーム、改札、券売機、コインロッカー、売店、ロータリー、バス停、タクシー乗り場、横断の本通りと運河の橋が揃い、地方駅前として読める。参道商店街と神社が日本の町であることを補強する。" },
      V03_routeReadability: { status: "SELF_QA_PASS", note: "改札から広場へ出ると、西のロータリーと公園、東の商店街から神社、南の本通りと橋へ3方向に分岐する。舗装（煉瓦、石畳、アスファルト）の違いで行き先が読める。" },
      V04_decorationSemanticCoherence: { status: "SELF_QA_PASS", note: "ホームの縁に注意縞、駅前に旗と家紋板、車道に路面標示、商店の前に商品（パン、果物、魚、陶器、布）と庇、神社に賽銭・線香・祈願紙、運河に葦と蓮を限定。矢印型の看板は分岐にのみ使う。" },
      V05_density: { status: "SELF_QA_PASS", note: "広場の中央は余白として空け、物は経路の縁と施設の前に寄せる。商店街と神社は密、ホームと本通りは疎。" },
      V06_collisionReadability: { status: "SELF_QA_PASS", note: "遮蔽は建物、電車、柵、木、改札機、自販機、ベンチ、屋台、深い水だけ。芝と桜の植え込み、橋の上は歩ける。改札機の間の2マス通路は意図として開放。collision overlayとscreenshotに意味論ズレなし。" },
      V07_screenshotDistinctiveness: { status: "SELF_QA_PASS", note: "唯一の夕景・屋外・舗装の町歩き。暖色の宿屋の室内、寒色の大聖堂とは光・素材・構図が異なる（contact-sheet.jpg）。" },
      V08_compositionIntent: { status: "SELF_QA_PASS", note: "非対称なhub（駅前広場）から、ロータリー、参道商店街と神社、本通りと橋の3本へ分岐し、北に電車とホームを重ねる。" }
    },
    intendedEnclosures: []
  };
  return { c, repair, routes, scene, review };
}

export function stationSource() {
  const { c, scene, review } = designStation();
  return toSource(c, {
    canonicalId: "FM18-01",
    id: "fm18-01",
    name: "地方駅前",
    description: "夕暮れの小さな駅。停車中の電車とホームから改札を抜けると、赤煉瓦の駅舎の前に桜の広場が開く。西にロータリーと公園、東に提灯の参道商店街から鎮守の森、南には本通りと運河の橋が続く。",
    tags: ["fixed-map-200", "fm-06", "modern-japan", "outdoor", "station", "shrine"],
    visualScene: scene.id,
    package: {
      id: "fixed-map-200-fm18",
      name: "Fixed Map 200 FM18 — FM-06 Vertical Slice (NON-SHIPPING)",
      version: "0.7.0",
      author: "Yu Sokai Action Project",
      description: "FM-06 vertical slice (Core Visual update redesign): FM18-01 地方駅前. Non-shipping; FM-18 owns the production pack.",
      features: ["core-procedural-assets-v1"],
      imports: [{ pack: "yu-standard-tiles", version: "^1.1.0", required: true, allow: ["materialSet:standard-materials"] }]
    },
    scene,
    review
  });
}
