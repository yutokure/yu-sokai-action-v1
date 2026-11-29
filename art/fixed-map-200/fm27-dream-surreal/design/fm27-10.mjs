// FM27-10 月面にある普通のコンビニ — an ordinary convenience store, lit like any other, on the moon.
//
// The smallest and the funniest place of the pack, and the only one that is entirely *plausible* in
// its parts: a strip-striped shopfront, fridges along the back wall, aisles of shelves, a counter, a
// vending machine, a bus stop, a trash bin, a car park with painted bays - set down in grey lunar dust
// at the bottom of a crater, under a black sky with the Earth in it. The surreal is the context, not any
// single object. The player arrives at the crater rim in the dark, follows a pair of wheel tracks and
// sees the store's white light long before its details (Reveal); the store is the one lit thing on the
// map, so its cold daylight-white and its orange / green / red stripes are the Primary Landmark.
import { PACKAGE, Canvas, BASE_PALETTE, dreamKit, makeScene, near, placeAll, placeDecos, protectedRoute, reserveRoute, routeBetween, tint, hash2, debugDump, toSource, rowPlace } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 48, H = 40;

export function designMoonStore() {
  const c = new Canvas({ width: W, height: H, seed: 2710 });
  const K = dreamKit(c);
  const o = (...a) => K.o(...a), D = (...a) => K.d(...a);

  // ---- materials: one lunar family, one store family, one sky
  const dust = K.sf("dust", "surface-barren-ground", tint("#8e8c9a", 0.35, 0.95));
  const dustLight = K.sf("dustLight", "surface-gravel", tint("#a6a4b2", 0.3, 1.05));
  const dustDark = K.sf("dustDark", "surface-barren-ground", tint("#64626f", 0.4, 0.8));
  const track = K.sf("track", "surface-gravel", tint("#54525e", 0.4, 0.78));
  const crater = K.sf("crater", "surface-barren-ground", tint("#5a5866", 0.4, 0.8));
  const rimRock = K.sw("rimRock", "surface-rough-rock-as-wall", tint("#6e6c7c", 0.3, 0.85));
  const rimRockHi = K.sw("rimRockHi", "surface-rough-rock-as-wall", tint("#8e8c9e", 0.3, 1));
  const sky = K.sw("sky", "surface-polished-stone-as-wall", tint("#07071a", 0.9, 0.35));
  const skyStar = K.sw("skyStar", "surface-polished-stone-as-wall", tint("#e8ecff", 0.2, 1.4));
  const skyStarWarm = K.sw("skyStarWarm", "surface-polished-stone-as-wall", tint("#ffe8b0", 0.5, 1.35));
  const earthSea = K.sw("earthSea", "surface-polished-stone-as-wall", tint("#2a6ad0", 1.1, 1.05));
  const earthSeaHi = K.sw("earthSeaHi", "surface-polished-stone-as-wall", tint("#58a0f4", 1, 1.15));
  const earthLand = K.sw("earthLand", "surface-polished-stone-as-wall", tint("#58b050", 1, 0.95));
  const earthCloud = K.sw("earthCloud", "surface-polished-stone-as-wall", tint("#f0f4ff", 0.2, 1.3));
  // the store: pale tile inside, white shell, glass front, three stripes
  const tile = K.cf("checker", "store");
  const tileB = K.sf("tileB", "surface-polished-stone", tint("#e6e6ee", 0.2, 1.05));
  const shell = K.sw("shell", "surface-polished-stone-as-wall", tint("#eceef6", 0.15, 1.1));
  const shellDark = K.sw("shellDark", "surface-polished-stone-as-wall", tint("#b8bccc", 0.2, 1));
  const glass = K.sw("glass", "surface-polished-stone-as-wall", tint("#9ad8f0", 0.9, 1.15));
  const stripeG = K.sw("stripeG", "surface-polished-stone-as-wall", tint("#20b060", 1.2, 1.05));
  const stripeO = K.sw("stripeO", "surface-polished-stone-as-wall", tint("#ff8a20", 1.3, 1.15));
  const stripeR = K.sw("stripeR", "surface-polished-stone-as-wall", tint("#e83040", 1.2, 1.05));
  const stripeW = K.sw("stripeW", "surface-polished-stone-as-wall", tint("#ffffff", 0.05, 1.3));
  const mat = K.sf("mat", "surface-concrete", tint("#2c3040", 0.5, 0.7));
  const asphalt = K.sf("asphalt", "surface-asphalt", tint("#7a7c96", 0.35, 1.45));
  const asphaltB = K.sf("asphaltB", "surface-asphalt", tint("#868aa4", 0.35, 1.5));
  const curb = K.sf("curb", "surface-concrete", tint("#9a9cb0", 0.3, 1.05));
  const line = K.sf("line", "surface-concrete", tint("#e8e8f0", 0.1, 1.2));
  const bayLine = K.sf("bayLine", "surface-concrete", tint("#f0d860", 0.8, 1.15));

  // ================================================================ terrain
  c.fillAll(sky);
  // stars
  c.paint((x, y) => hash2(x, y, 11) < 0.055, (x, y) => (hash2(x, y, 12) < 0.25 ? skyStarWarm : skyStar));
  // the Earth, far north-east, half out of the map: sea, land, cloud
  const earth = { x: 40.5, y: 4.2, r: 4.6 };
  c.disc(earth.x, earth.y, earth.r, earthSea);
  c.paint((x, y) => (x + 0.5 - earth.x) ** 2 + (y + 0.5 - earth.y) ** 2 <= earth.r ** 2 && c.noise(x, y, 3.5, 2) > 0.58, earthLand);
  c.paint((x, y) => (x + 0.5 - earth.x) ** 2 + (y + 0.5 - earth.y) ** 2 <= earth.r ** 2 && c.noise(x + 40, y + 9, 2.6, 2) > 0.66, earthCloud);
  c.paint((x, y) => (x + 0.5 - earth.x) ** 2 + (y + 0.5 - earth.y) ** 2 <= (earth.r * 0.55) ** 2 && (x + 0.5 - earth.x) < -1 && (y + 0.5 - earth.y) < -0.5, earthSeaHi);

  // the crater basin: a ragged ellipse of dust inside a ring of rim rock
  const basin = (x, y, grow = 0) => {
    const nx = (x + 0.5 - 24) / (22 + grow), ny = (y + 0.5 - 24) / (16.5 + grow);
    return nx * nx + ny * ny + (c.noise(x, y, 3, 2) - 0.5) * 0.18 <= 1;
  };
  c.paint((x, y) => basin(x, y, 2.4), (x, y) => (c.noise(x + 5, y, 2.2, 2) > 0.55 ? rimRockHi : rimRock));
  c.paint((x, y) => basin(x, y), (x, y) => {
    const v = c.noise(x, y, 5, 3);
    return v < 0.34 ? dustDark : v > 0.66 ? dustLight : dust;
  });
  // shallow side craters
  const dimple = (cx, cy, rx, ry) => {
    c.ellipse(cx, cy, rx, ry, crater);
    c.paint((x, y) => { const d = ((x + 0.5 - cx) / (rx + 1.3)) ** 2 + ((y + 0.5 - cy) / (ry + 1.3)) ** 2; return d <= 1 && d > ((rx / (rx + 1.3)) ** 2) && basin(x, y); }, dustLight);
  };
  dimple(10, 31, 3.4, 2.4); dimple(39, 34, 3, 2.2); dimple(8, 17, 2.6, 2); dimple(41, 22, 2.4, 2);

  // the wheel tracks: two dark lines from the south rim to the car park
  for (let y = 36; y >= 27; y--) { const sway = Math.round(Math.sin(y * 0.55) * 1.2); c.set(23 + sway, y, track); c.set(26 + sway, y, track); }
  // footprints: alternating dark cells beside the tracks
  for (let y = 35; y >= 28; y -= 2) { c.set(21 - ((y >> 1) & 1), y, dustDark); c.set(28 + ((y >> 1) & 1), y - 1, dustDark); }

  // the car park: asphalt, a kerb, painted bays, a mat at the door
  c.rect(10, 22, 38, 29, asphalt);
  c.paint((x, y) => x >= 10 && x <= 38 && y >= 22 && y <= 29 && c.noise(x, y, 2.5, 2) > 0.62, asphaltB);
  c.rect(9, 21, 39, 21, curb); c.rect(9, 30, 39, 30, curb); c.rect(9, 22, 9, 29, curb); c.rect(39, 22, 39, 29, curb);
  // entrance through the kerb in front of the doors and for the wheel tracks
  for (let x = 23; x <= 27; x++) c.set(x, 30, asphalt);
  for (let x = 11; x <= 37; x += 4) for (let y = 25; y <= 27; y++) c.set(x, y, bayLine);
  c.rect(10, 28, 38, 29, asphalt); // the bays are three cells deep (y 25..27); rows 28-29 are the aisle
  // pedestrian crossing in front of the doors
  for (let x = 20; x <= 28; x += 2) { c.set(x, 22, line); c.set(x, 23, line); }

  // ---- the store: 24 wide, 13 deep (x 12..35, y 8..20); cut-away so that the inside can be walked
  const X0 = 12, X1 = 35, Y0 = 8, Y1 = 20;
  c.rect(X0, Y0, X1, Y1, shell);
  c.rect(X0 + 1, Y0 + 1, X1 - 1, Y1 - 1, tile);
  c.paint((x, y) => x > X0 && x < X1 && y > Y0 && y < Y1 && (x + y) % 2 === 0, tileB);
  // front: three rows - stripes (y=19), glass (y=20 with the doors), and the sill is the car park kerb
  for (let x = X0; x <= X1; x++) {
    const phase = (x - X0) % 4;
    c.set(x, Y1 - 1, phase === 0 ? stripeW : phase === 1 ? stripeG : phase === 2 ? stripeO : stripeR);
    c.set(x, Y1, shellDark);
  }
  for (let x = X0 + 1; x <= X1 - 1; x++) if ((x - X0) % 4 !== 0) c.set(x, Y1, glass);
  // the automatic doors: a 4-wide opening with a mat
  for (let x = 22; x <= 25; x++) { c.set(x, Y1, mat); c.set(x, Y1 - 1, mat); }
  // roof sign band on the north wall: the same stripes, seen from the front as a fascia
  for (let x = X0; x <= X1; x++) { const phase = (x - X0) % 4; c.set(x, Y0, phase === 0 ? stripeW : phase === 1 ? stripeG : phase === 2 ? stripeO : stripeR); }
  // back room door, staff only
  c.set(X1 - 1, Y0 + 1, shellDark);
  c.seal(sky);

  // ================================================================ anchors
  const entry = { x: 24, y: 31 };
  const access = near(c, 23, 22);       // the car park, facing the doors
  const door = near(c, 23, 21);
  const counter = near(c, 31, 17);
  const bus = near(c, 12, 25);
  const vend = near(c, 35, 23);
  const crate = near(c, 8, 32);
  const routes = {
    toStore: routeBetween(c, [entry.x, entry.y], [access.x, access.y], { wide: 3 }),
    toDoor: routeBetween(c, [access.x, access.y], [door.x, door.y], { wide: 3 }),
    toCounter: routeBetween(c, [door.x, door.y], [counter.x, counter.y], { wide: 2 }),
    toBus: routeBetween(c, [access.x, access.y], [bus.x, bus.y], { wide: 2 }),
    toVend: routeBetween(c, [access.x, access.y], [vend.x, vend.y], { wide: 2 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);
  c.reserve([entry, access, door, counter, bus, vend, crate].flatMap(a => [[a.x, a.y], [a.x + 1, a.y], [a.x - 1, a.y], [a.x, a.y + 1], [a.x, a.y - 1]]));

  // ================================================================ furniture (everything an ordinary shop has)
  // drinks fridges along the back wall: a row of glowing cabinets
  const fridge = o("cryo-pod", "aqua"), fridgeB = o("specimen-tank", "aqua");
  for (let x = X0 + 2; x <= X1 - 3; x++) placeAll(c, [[(x % 3 === 0 ? fridgeB : fridge), x, Y0 + 1]]);
  // aisles: two double rows of shelves with a gap for the cross aisle
  const shelf = o("bookshelf", "candy"), shelfB = o("cupboard", "peach"), shelfC = o("bookshelf", "mint");
  for (const [y, name] of [[11, shelf], [12, shelfB], [14, shelfC], [15, shelf]]) for (let x = X0 + 3; x <= X1 - 4; x++) { if (x === 19 || x === 20 || x === 27) continue; c.put(name, x, y); }
  // west end: lockers (parcels), a photocopier, magazines
  placeAll(c, [[o("locker-bank", "steel"), X0 + 1, 17], [o("scanner", "steel"), X0 + 1, 12], [o("chemical-cabinet", "milk"), X0 + 1, 14]]);
  // east end: the counter with the till and the hot-food case
  placeAll(c, [[o("office-desk", "wood"), 31, 17], [o("office-desk", "wood"), 32, 17], [o("office-desk", "wood"), 33, 17], [o("navigation-console", "milk"), 32, 16], [o("furnace", "coral"), 34, 14], [o("storage-tank", "milk"), 34, 12]]);
  // outside: vending machines, a bus stop, a bin, a bench, a shopping cart
  placeAll(c, [
    [o("vending-machine", "rose"), 36, 22], [o("vending-machine", "sky"), 37, 22],
    [o("bus-shelter", "milk"), 10, 24], [o("park-bench", "wood"), 12, 23], [o("dumpster", "steel"), 37, 26], [o("traffic-barrier", "peach"), 29, 29],
    [o("handcart", "steel"), 8, 33], [o("handcart", "steel"), 30, 24], [o("solar-canopy", "steel"), 33, 25], [o("fallen-log", "moon"), 6, 24]
  ]);
  // moon rocks, a planted flag and a lone crane: the only things the store did not bring with it
  placeAll(c, [[o("glacier-boulder", "moon"), 6, 19], [o("glacier-boulder", "moon"), 41, 28], [o("obsidian-cluster", "moon"), 16, 34], [o("obsidian-cluster", "moon"), 33, 35], [o("desert-rock-spire", "moon"), 40, 15], [o("desert-rock-spire", "moon"), 7, 26], [o("coral-boulder", "moon"), 14, 36], [o("glacier-boulder", "moon"), 38, 31]]);
  const decos = [];
  for (const x of [11, 15, 19, 27, 31, 35]) decos.push([D("poster", "candy"), x, Y0 + 2]);
  for (const [x, y] of [[16, 10], [18, 13], [24, 13], [29, 10], [22, 16], [26, 15]]) decos.push([D("cardboard-stack"), x, y]);
  for (const x of [14, 17, 30]) decos.push([D("food-basket"), x, 16]);
  for (const x of [20, 27]) decos.push([D("newspaper"), x, 13]);
  decos.push([D("security-camera", "steel"), 23, Y0 + 2], [D("street-lamp", "steel"), 9, 22], [D("street-lamp", "steel"), 38, 22], [D("street-lamp", "steel"), 24, 34], [D("fire-hydrant", "coral"), 14, 29]);
  decos.push([D("traffic-cone", "coral"), 28, 29], [D("traffic-cone", "coral"), 30, 29], [D("manhole-cover"), 18, 26], [D("drain-grate"), 33, 29], [D("trash-bag"), 38, 27], [D("mailbox", "coral"), 38, 24]);
  decos.push([D("road-marking"), 24, 28], [D("road-marking"), 22, 26]);
  for (const [x, y] of [[20, 31], [27, 31], [16, 33], [32, 33], [13, 28], [9, 28], [42, 24], [5, 22], [22, 36], [29, 36]]) decos.push([D("pebble-cluster", "moon"), x, y]);
  for (const [x, y] of [[8, 29], [18, 35], [35, 31], [41, 25]]) decos.push([D("salt-crystals", "moon"), x, y]);
  decos.push([D("banner", "coral"), 7, 31], [D("paper-crane", "milk"), 24, 18], [D("paper-crane", "milk"), 40, 27]);
  decos.push([D("stardust", "glow"), 22, 30], [D("stardust", "glow"), 25, 33]);
  c.ensureConnected(() => rimRock);
  placeDecos(c, decos);

  // ---- lights: the store is the sun of this map
  for (let x = X0 + 3; x <= X1 - 2; x += 5) for (const y of [11, 16]) c.light(x + 0.5, y + 0.5, 5.2, "#f4f8ff", 0.95);
  c.light(23.5, 21.5, 15, "#f0fff4", 0.55); c.light(23.5, 24.5, 9, "#f4fff8", 0.7);
  for (let x = X0 + 2; x <= X1 - 2; x += 4) c.light(x + 0.5, 19.5, 2.6, ["#ffffff", "#20d070", "#ffa030", "#ff4050"][((x - X0 - 2) / 4) % 4], 0.38);
  c.light(36.5, 22.5, 4.4, "#ff8aa8", 0.85); c.light(37.5, 22.5, 4.4, "#7ac8ff", 0.8);
  c.light(10.5, 24.5, 5.4, "#bfe8ff", 0.85); c.light(9.5, 22.5, 6, "#fff4d0", 0.7); c.light(38.5, 22.5, 6, "#fff4d0", 0.7); c.light(24.5, 34.5, 6, "#fff4d0", 0.55);
  c.light(40.5, 4.2, 9, "#6aa8ff", 0.65);
  c.light(24, 5, 10, "#6a74c8", 0.25);
  debugDump(c, "fm27-10");

  const scene = makeScene({
    id: "fm27-10-lunar-daylight", name: "月面のコンビニ — 蛍光灯の白",
    description: "Black sky and grey dust with one cold white-lit shopfront and a blue Earth.",
    theme: "core:scene-cosmic-void",
    palette: { ...BASE_PALETTE, base: "#1a1a2a", secondary: "#34344a", accent: "#20b060", light: "#f4f8ff", emissive: "#ffffff", outline: "#04040c" },
    ambientColor: "#8088b0", ambientIntensity: 0.46,
    fog: { mode: "low-ground", color: "#303050", opacity: 0.1, speed: 0.02, scale: 3 },
    grading: [{ type: "contrast", strength: 0.1 }, { type: "light-bloom", strength: 0.45, blur: 1.5 }, { type: "vignette", strength: 0.3 }, { type: "film-grain", strength: 0.08 }]
  });
  const review = {
    sizeTier: "S", spatialStructure: ["reveal", "hub", "landmark-chain"], densityClass: "medium",
    themeStatement: "月のクレーターの底に、日本のどこにでもあるコンビニがそのまま立っている。縞の看板、窓の冷蔵ケース、棚の通路、レジ、自販機、バス停、駐車場。暗い灰色の砂と黒い空の中で、店だけが蛍光灯の白で光り、空には青い地球が浮かぶ。不条理は個々の物ではなく、置かれた場所にある。",
    primaryLandmark: { description: "月面のクレーターの底で白く光るコンビニ（緑・橙・赤の縞の庇、ガラスの店頭、自動ドア）", cells: [[X0, Y0], [X1, Y1]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "クレーターの南縁、轍の始まり（authored spawn）" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "駐車場、自動ドアの正面" },
      exit: { ...counter, passableRequired: true, note: "店内のレジ前" },
      exits: [],
      secondaryLandmarks: [{ id: "busStop", ...bus, note: "月面のバス停" }, { id: "vending", ...vend, note: "自販機" }, { id: "cart", ...crate, note: "クレーターの縁に放置されたカート" }, { id: "doors", ...door, note: "自動ドア" }],
      activityZones: [{ id: "carPark", ...near(c, 26, 24) }],
      quietZones: [{ id: "craterFloor", ...near(c, 16, 33) }]
    },
    requiredConnections: [["entry", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "exit"], ["primaryLandmarkAccess", "busStop"], ["primaryLandmarkAccess", "vending"], ["entry", "cart"], ["doors", "exit"]],
    protectedRoutes: [
      protectedRoute(c, { id: "tracks-to-car-park", from: "entry", to: "primaryLandmarkAccess", waypoints: routes.toStore, purpose: "轍をたどって駐車場へ" }),
      protectedRoute(c, { id: "car-park-to-doors", from: "primaryLandmarkAccess", to: "doors", waypoints: routes.toDoor, purpose: "自動ドアへ" }),
      protectedRoute(c, { id: "doors-to-counter", from: "doors", to: "exit", waypoints: routes.toCounter, purpose: "店内を通ってレジへ", narrowIntent: "棚の通路は細い道として意図" }),
      protectedRoute(c, { id: "to-bus-stop", from: "primaryLandmarkAccess", to: "busStop", waypoints: routes.toBus, purpose: "駐車場の西のバス停へ" }),
      protectedRoute(c, { id: "to-vending", from: "primaryLandmarkAccess", to: "vending", waypoints: routes.toVend, purpose: "東の自販機へ" })
    ],
    visualSelfQa: SELF_QA["fm27-10"],
    intendedEnclosures: []
  };
  return { c, K, scene, review, entry, routes };
}

export function moonStoreSource() {
  const { c, scene, review, entry } = designMoonStore();
  return toSource(c, {
    canonicalId: "FM27-10", id: "fm27-10", name: "月面にある普通のコンビニ",
    description: "月のクレーターの底に立つ、どこにでもあるコンビニ。白い蛍光灯、縞の庇、バス停、駐車場、そして空に浮かぶ青い地球。",
    tags: ["fixed-map-200", "fm-27", "dream", "surreal", "moon", "convenience-store"],
    visualScene: scene.id, package: PACKAGE, scene, review, spawn: entry
  });
}
