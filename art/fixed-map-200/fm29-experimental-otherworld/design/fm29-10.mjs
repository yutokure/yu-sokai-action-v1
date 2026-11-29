// FM29-10 あらゆる世界への扉が並ぶ「世界のロビー」 — the lobby of all worlds.
//
// The pack's last map is where all the others could start: a grand round hall whose
// marble wall is pierced by twelve doors, each opening on the threshold of a different
// world — forest, desert, ocean, ice, lava, candy, cyber, space, castle, clockwork, dream
// and library — and by a thirteenth, golden door on the north axis. The hall's floor is
// a clock face of twelve coloured carpets running from the centre to the doors, round a
// dais with a globe, four astrolabes and a ring of columns; there is a reception desk
// near the south entrance, benches, kiosks, vending machines, plants. You arrive from a
// forecourt in the south, and every threshold is a small place with its own floor, its
// own wall colour, and the objects of its world.
// Ring + Symmetry + Hub (radial); the largest and the densest map of the pack.
import { PACKAGE, Canvas, debugDump, hash2, look, makeScene, near, placeAll, placeDecos, protectedRoute, reserveRoute, routeBetween, toSource, worldKit } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 88, H = 88;
const C0 = { x: 44, y: 38 };
const R = 26;                                                       // radius of the hall floor
const deg = Math.PI / 180;
const box = (x0, y0, x1, y1, fn) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) fn(x, y); };
const dir = angle => [Math.cos(angle * deg), Math.sin(angle * deg)];

const WORLDS = [
  { id: "forest", name: "森", color: "#58b848", wall: "#2a5a30" }, { id: "desert", name: "砂漠", color: "#e8c068", wall: "#c89a58" },
  { id: "ocean", name: "海", color: "#3a8ae0", wall: "#2a6a9a" }, { id: "ice", name: "氷", color: "#a8e0ff", wall: "#88c0e0" },
  { id: "lava", name: "溶岩", color: "#ff6a30", wall: "#4a2420" }, { id: "candy", name: "菓子", color: "#f088b8", wall: "#e0508a" },
  { id: "cyber", name: "電脳", color: "#3af0ff", wall: "#2a3a8a" }, { id: "space", name: "宇宙", color: "#8a7aff", wall: "#6a7a98" },
  { id: "castle", name: "城", color: "#c8403a", wall: "#8a8a98" }, { id: "clockwork", name: "歯車", color: "#c89a3a", wall: "#8a6a3a" },
  { id: "dream", name: "夢", color: "#d078ff", wall: "#a868e0" }, { id: "library", name: "書庫", color: "#a87a4a", wall: "#7a5636" }
].map((world, k) => ({ ...world, angle: 15 + 30 * k }));

export function designLobby() {
  const c = new Canvas({ width: W, height: H, seed: 2910 });
  const K = worldKit(c);

  // ---------------------------------------------------------------- vocabulary
  const CYB = { metal: "#06081a", secondary: "#14183a", panel: "#2a3a8a", light: "#5af0ff", warning: "#ff30c8", emissive: "#d8fdff", outline: "#020308" };
  const SPACE = { metal: "#0c1020", secondary: "#2a3450", panel: "#6a7a98", light: "#8ae0ff", warning: "#ffb030", emissive: "#e0fbff", outline: "#04060c" };
  const DREAM = { base: "#2a1850", secondary: "#8a58d8", line: "#f0d8ff", accent: "#ff90e0", emissive: "#ffffff", outline: "#0c0620" };
  const CLOCK = { metal: "#2a1e0a", secondary: "#6a4a14", panel: "#c89a3a", light: "#ffe27a", warning: "#ff6a30", emissive: "#fff2c0", outline: "#120a02" };
  K.pf("marble", "#f0eadc", 0.4, 1.1); K.pf("marbleB", "#c8c2b4", 0.5, 0.96); K.pf("marbleWarm", "#e8dcc0", 0.6, 1.04); K.pf("gold", "#ecc258", 1.05, 1.16); K.pf("goldDark", "#b8902c", 1, 0.94); K.pf("lapis", "#2c58b0", 1, 0.92); K.pf("black", "#2a2430", 0.6, 0.6);
  WORLDS.forEach(w => { K.pf(`ray_${w.id}`, w.color, 1, 1.02); K.pf(`rayB_${w.id}`, w.color, 0.8, 0.82); K.pw(`wall_${w.id}`, w.wall); K.pw(`wallB_${w.id}`, w.color); });
  K.pf("street", "#9a9aa4", 0.4, 0.95); K.pf("streetLine", "#f0e8d0", 0.3, 1.1); K.pf("carpet", "#a82a3a", 1.1, 0.94); K.pf("carpetGold", "#e0b048", 1.1, 1.05); K.pf("tile", "#e8dcc0", 0.6, 1.05); K.pf("tileDark", "#b8a888", 0.7, 0.9);
  // world floors
  K.sf("grass", "surface-grass", look("#68c050", 1, 1.08)); K.sf("leaf", "surface-forest-floor", look("#4a8a38", 1, 0.95)); K.sf("sand", "surface-sand", look("#e8c880", 0.9, 1.04)); K.sf("sandDark", "surface-sand", look("#c8a060", 0.9, 0.9));
  K.sf("water", "surface-shallow-water", look("#5ab8f0", 1, 1.1)); K.sf("waterDeep", "surface-shallow-water", look("#3a8ad8", 1, 0.95)); K.sf("plank", "surface-wood-floor", look("#b88a52", 0.9, 1)); K.sf("snow", "surface-snow", look("#f0f8ff", 0.4, 1.1)); K.sf("ice", "surface-ice", look("#b8e4ff", 0.8, 1.05));
  K.sf("ash", "surface-ash", look("#5a4a48", 0.6, 0.7)); K.sf("lava", "surface-lava", look("#ff7a30", 1, 1.05)); K.pf("candyA", "#fdeaf2", 0.5, 1.12); K.pf("candyB", "#f8bcd6", 0.9, 1.06); K.sf("metal", "surface-metal-floor", look("#8a7a5e", 0.7, 0.9));
  K.pf("flag", "#b8b8c4", 0.4, 1.02); K.pf("flagB", "#a0a0ae", 0.4, 0.92); K.sf("wood", "surface-wood-floor", look("#c08a52", 0.9, 1)); K.sf("woodDark", "surface-wood-floor", look("#8a5a32", 0.9, 0.84));
  K.cf("neon", "neon-grid", CYB); K.cf("circuit", "circuit-grid", CYB); K.cf("spaceFloor", "spaceship-panel", SPACE); K.cf("dreamFloor", "dream-ripple", DREAM); K.cf("clockMosaic", "clockwork-mosaic", CLOCK);
  K.pw("mask", "#1a1620"); K.pw("hallWall", "#f4eee0"); K.pw("hallWallShade", "#c8c2b2"); K.pw("hallGold", "#e0b048"); K.pw("hallBlack", "#2a2430"); K.pw("glass", "#8ac8e8"); K.pw("glassDark", "#4a88a8"); K.pw("door", "#e0b048"); K.pw("doorDark", "#a87820");
  K.pw("goldWall", "#f0c850"); K.pw("goldWallDark", "#b88a28");

  const mat = (body, surface, extra = {}) => ({ body, surface, trim: "#2a2420", metal: "#e8c458", fabric: surface, emissive: "#fff0d0", outline: "#181410", ...extra });
  K.o("globe", "celestial-globe", mat("#2a4a98", "#58a0e0", { emissive: "#a8e0ff" })); K.o("astrolabe", "astrolabe", mat("#c8962c", "#f0c850", { emissive: "#fff0b0" })); K.o("column", "stone-column", mat("#e8e0cc", "#f8f2e2")); K.o("lantern", "stone-lantern", mat("#c8b488", "#f0e4c0", { emissive: "#ffd890" }));
  K.o("desk", "long-table", mat("#7a5636", "#b88a58")); K.o("pedestal", "spellbook-pedestal", mat("#c8b488", "#f0e4c0")); K.o("bench", "bench", mat("#8a5a3a", "#c08a5a")); K.o("kiosk", "street-kiosk", mat("#c8503a", "#f8e0d0")); K.o("vending", "vending-machine", mat("#3a6ac0", "#8ab4f0")); K.o("locker", "locker-bank", mat("#6a7a8a", "#a8b8c8"));
  K.o("chair", "chair", mat("#8a5a3a", "#c08a5a")); K.o("sofa", "sofa", mat("#a82a3a", "#d85a6a")); K.o("filing", "filing-cabinet", mat("#7a8a9a", "#b0c0d0")); K.o("portal", "portal-frame", mat("#e0b048", "#f8e08a", { emissive: "#ffffff" })); K.o("dreamDoor", "dream-door", mat("#a868e0", "#f8d8ff", { emissive: "#ffffff" }));
  K.o("tree", "broadleaf-tree"); K.o("pine", "conifer-tree"); K.o("cactus", "saguaro-cactus"); K.o("roundCactus", "round-cactus"); K.o("coralColumn", "coral-column"); K.o("shell", "giant-shell"); K.o("kelp", "kelp-trunk"); K.o("iceSpire", "ice-spire"); K.o("glacier", "glacier-boulder"); K.o("lavaVent", "lava-vent"); K.o("obsidian", "obsidian-cluster");
  K.o("candyMachine", "candy-machine", mat("#e0508a", "#f8a8d0")); K.o("toyBlock", "giant-toy-block", mat("#f06ca0", "#f8a8c8")); K.o("dataPillar", "data-pillar", CYB); K.o("hologram", "hologram-obelisk", CYB); K.o("airlock", "airlock-frame", SPACE); K.o("bulkhead", "bulkhead-console", SPACE); K.o("stasis", "stasis-pod", SPACE);
  K.o("throne", "throne", mat("#b82a3a", "#e8584a")); K.o("armor", "armor-stand", mat("#9a9aa8", "#c8c8d4")); K.o("banquet", "banquet-table", mat("#8a5a3a", "#c08a5a")); K.o("gears", "gear-stack", mat("#8a6a3a", "#d8b058")); K.o("engine", "clockwork-engine", mat("#8a6a3a", "#d8b058")); K.o("steamPump", "steam-pump", mat("#6a6a74", "#a8a8b4"));
  K.o("mobile", "kinetic-mobile", mat("#d078ff", "#f8d8ff")); K.o("prism", "mirror-prism", mat("#a8c8ff", "#e8f0ff")); K.o("impossible", "impossible-column", mat("#e8d8ff", "#ffffff")); K.o("shelf", "bookshelf", mat("#7a5636", "#a8784a")); K.o("round", "round-table", mat("#a8784a", "#d0a070")); K.o("globeSmall", "celestial-globe", mat("#2a4a98", "#58a0e0", { emissive: "#a8e0ff" }));
  K.o("cypress", "cypress-cluster"); K.o("palm", "palm-tree"); K.o("rock", "desert-rock-spire", mat("#8a7a5e", "#b8a888"));

  K.d("stardust", "stardust"); K.d("rune", "floor-rune", { base: "#c89a2c", secondary: "#f0c850", line: "#fff0b0", accent: "#ffd860", emissive: "#fff0b0", outline: "#5a3e10" }); K.d("sign", "signboard"); K.d("plant", "potted-plant"); K.d("poster", "poster"); K.d("lamp", "street-lamp"); K.d("candle", "candle"); K.d("book", "book"); K.d("scroll", "scroll");
  K.d("tuft", "grass-tuft"); K.d("flower", "flower"); K.d("fern", "fern"); K.d("cactusSprout", "cactus-sprout"); K.d("tumbleweed", "tumbleweed"); K.d("seashell", "seashell-scatter"); K.d("tideFoam", "tide-foam"); K.d("starfish", "starfish"); K.d("kelpSprig", "kelp-sprig"); K.d("snowDrift", "snow-drift"); K.d("iceCrystals", "ice-crystals");
  K.d("ember", "ember-fissure"); K.d("ashPile", "ash-pile"); K.d("steam", "steam-vent"); K.d("candy", "candy-piece"); K.d("sprinkles", "confetti"); K.d("circuit", "circuit-trace", CYB); K.d("code", "code-rain", CYB); K.d("starMap", "star-map"); K.d("gravity", "gravity-arrows"); K.d("banner", "banner"); K.d("crest", "crest-plaque");
  K.d("gear", "small-gear"); K.d("gearTrain", "gear-train"); K.d("dreamStar", "dream-star"); K.d("floatingCard", "floating-card"); K.d("spiral", "spiral-mark"); K.d("pages", "levitating-page"); K.d("books", "book-stack"); K.d("brazier", "brazier-flame"); K.d("portalSparks", "portal-sparks"); K.d("rug", "rug"); K.d("hanging", "hanging-lantern");

  // ------------------------------------------------------------------ helpers
  const polar = (r, a, t = 0) => { const [dx, dy] = dir(a); return [C0.x + dx * r - dy * t, C0.y + dy * r + dx * t]; };
  const roundCell = ([x, y]) => [Math.round(x - 0.5), Math.round(y - 0.5)];
  const dist = (x, y) => Math.hypot(x - C0.x, y - C0.y);

  // ================================================================ terrain
  c.fillAll("mask");
  // the hall: marble checker, a clock face of coloured carpets, a dais of rings
  c.disc(C0.x + 0.5, C0.y + 0.5, R + 0.5, "marble");
  c.paint((x, y) => dist(x, y) <= R + 0.5 && ((x >> 1) + (y >> 1)) % 2 === 0, "marbleB");
  c.paint((x, y) => dist(x, y) <= R + 0.5 && dist(x, y) > R - 1.4, "marbleWarm");
  c.paint((x, y) => dist(x, y) <= R - 6.5 && dist(x, y) > R - 7.7, "gold");                                       // a gold ring round the outer pavement
  WORLDS.forEach(w => { for (let r = 9; r <= R + 4; r += 0.5) for (let t = -1.6; t <= 1.6; t += 0.5) { const [x, y] = roundCell(polar(r, w.angle, t)); if (x > 0 && y > 0 && x < W - 1 && y < H - 1 && c.isFloorAt(x, y)) c.set(x, y, Math.abs(t) < 0.9 ? `ray_${w.id}` : `rayB_${w.id}`); } });
  c.disc(C0.x + 0.5, C0.y + 0.5, 9.2, "goldDark"); c.disc(C0.x + 0.5, C0.y + 0.5, 8.4, "marble");
  c.paint((x, y) => dist(x, y) <= 8.4 && dist(x, y) > 5.2 && (Math.floor(((Math.atan2(y - C0.y, x - C0.x) / deg + 360) % 360) / 30) % 2 === 0), (x, y) => `ray_${WORLDS[Math.floor(((Math.atan2(y - C0.y, x - C0.x) / deg + 360 - 15 + 15) % 360) / 30) % 12].id}`);
  c.disc(C0.x + 0.5, C0.y + 0.5, 5.2, "lapis"); c.disc(C0.x + 0.5, C0.y + 0.5, 4.2, "gold"); c.disc(C0.x + 0.5, C0.y + 0.5, 3, "marble"); c.disc(C0.x + 0.5, C0.y + 0.5, 1.6, "gold");
  // the hall wall: marble drums with gold bands, two cells thick, with twelve doors and the golden door on the north
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (dist(x, y) > R + 0.5 && dist(x, y) <= R + 2.9) c.set(x, y, (Math.floor(Math.atan2(y - C0.y, x - C0.x) / deg / 5) % 2) ? "hallWall" : "hallWallShade");
  c.paint((x, y) => dist(x, y) > R + 1.9 && dist(x, y) <= R + 2.9 && (x + y) % 4 === 0, "hallGold");
  // thresholds and their worlds
  const alcoves = WORLDS.map(w => {
    const [cx, cy] = roundCell(polar(R + 9, w.angle));
    return { ...w, cx, cy, x0: cx - 4, y0: cy - 4, x1: cx + 4, y1: cy + 4 };
  });
  const floorOf = {
    forest: (x, y) => (c.noise(x, y, 3, 2) > 0.6 ? "leaf" : "grass"), desert: (x, y) => (c.noise(x, y, 3, 2) > 0.6 ? "sandDark" : "sand"), ocean: (x, y) => (c.noise(x, y, 3, 2) > 0.52 ? "waterDeep" : "water"),
    ice: (x, y) => (c.noise(x, y, 3, 2) > 0.6 ? "ice" : "snow"), lava: (x, y) => (c.noise(x, y, 2.4, 2) > 0.7 ? "lava" : "ash"), candy: (x, y) => ((x + y) % 2 ? "candyA" : "candyB"),
    cyber: (x, y) => ((x >> 1) % 2 ? "neon" : "circuit"), space: () => "spaceFloor", castle: (x, y) => ((x + y) % 2 ? "flag" : "flagB"), clockwork: (x, y) => ((x + y) % 3 ? "metal" : "clockMosaic"), dream: () => "dreamFloor", library: (x, y) => ((x + y) % 2 ? "wood" : "woodDark")
  };
  for (const a of alcoves) {
    box(a.x0, a.y0, a.x1, a.y1, (x, y) => { const edge = Math.min(x - a.x0, a.x1 - x, y - a.y0, a.y1 - y); c.set(x, y, edge === 0 ? (hash2(x, y, 3) > 0.7 ? `wallB_${a.id}` : `wall_${a.id}`) : floorOf[a.id](x, y)); });
    // the doorway: a 3-wide passage along the door's direction from the hall wall to the chamber
    for (let r = R - 1; r <= R + 8; r += 0.5) for (let t = -1.4; t <= 1.4; t += 0.5) { const [x, y] = roundCell(polar(r, a.angle, t)); if (x > 0 && y > 0 && x < W - 1 && y < H - 1 && (r < R + 3.2 ? Math.abs(t) <= 1.5 : true) && (r <= R + 3.1 || (x >= a.x0 && x <= a.x1 && y >= a.y0 && y <= a.y1) || Math.abs(t) <= 1.4)) c.set(x, y, r < R + 3.3 ? `ray_${a.id}` : floorOf[a.id](x, y)); }
  }
  // the golden door, north: a chamber whose walls are gold
  box(37, 2, 51, 9, (x, y) => { const edge = Math.min(x - 37, 51 - x, y - 2, 9 - y); c.set(x, y, edge === 0 ? (x % 2 ? "goldWall" : "goldWallDark") : "carpetGold"); });
  box(40, 10, 48, 13, (x, y) => c.set(x, y, "carpet")); box(42, 8, 46, 12, (x, y) => c.set(x, y, "carpetGold")); box(43, 9, 45, 14, (x, y) => c.set(x, y, "carpet")); box(44, 14, 44, 16, (x, y) => c.set(x, y, "carpet"));
  // the south entrance: a hall of five-wide steps down to the forecourt
  box(41, 63, 47, 80, (x, y) => c.set(x, y, y % 2 ? "tile" : "tileDark")); box(43, 63, 45, 80, (x, y) => c.set(x, y, "carpet"));
  // the forecourt
  box(8, 76, 80, 86, (x, y) => c.set(x, y, (y === 77 || y === 85) ? "street" : (x + y) % 6 === 0 ? "streetLine" : "street"));
  box(10, 78, 78, 84, (x, y) => c.set(x, y, ((x >> 1) + (y >> 1)) % 2 ? "marbleB" : "marble"));
  box(41, 63, 47, 80, (x, y) => c.set(x, y, y % 2 ? "tile" : "tileDark")); box(43, 63, 45, 86, (x, y) => c.set(x, y, "carpet"));
  c.seal("mask");

  // ---------------------------------------------------------------- landmark first
  placeAll(c, [["globe", C0.x, C0.y]], { snap: 0 });
  placeAll(c, [["astrolabe", C0.x - 3, C0.y], ["astrolabe", C0.x + 3, C0.y], ["astrolabe", C0.x, C0.y - 3], ["astrolabe", C0.x, C0.y + 3]], { snap: 0 });
  // the ring of columns on the dais, one between each pair of carpets
  WORLDS.forEach(w => { const [x, y] = roundCell(polar(7.2, w.angle + 15)); c.put("column", x, y); });

  // ---------------------------------------------------------------- anchors
  const entry = near(c, 44, 84), forecourt = near(c, 44, 79), hallDoor = near(c, 44, 64), access = near(c, C0.x, C0.y + 6), golden = near(c, 44, 5), desk = near(c, 38, 56);
  const worldAnchors = alcoves.map(a => near(c, a.cx, a.cy));
  const routes = {
    toForecourt: routeBetween(c, [entry.x, entry.y], [forecourt.x, forecourt.y], { wide: 3 }),
    toHall: routeBetween(c, [forecourt.x, forecourt.y], [hallDoor.x, hallDoor.y], { wide: 3 }),
    toDais: routeBetween(c, [hallDoor.x, hallDoor.y], [access.x, access.y], { wide: 3 }),
    toGolden: routeBetween(c, [access.x, access.y], [golden.x, golden.y], { wide: 3 }),
    toDesk: routeBetween(c, [hallDoor.x, hallDoor.y], [desk.x, desk.y], { wide: 2 })
  };
  alcoves.forEach((a, k) => { routes[`to_${a.id}`] = routeBetween(c, [access.x, access.y], [worldAnchors[k].x, worldAnchors[k].y], { wide: 2 }); });
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);
  c.reserve([entry, forecourt, hallDoor, access, golden, desk, ...worldAnchors].map(point => [point.x, point.y]));

  // ================================================================ dressing
  // the hall: lanterns between the carpets, benches, kiosks, vending machines, plants, the reception desk
  WORLDS.forEach(w => { const [x, y] = roundCell(polar(R - 3, w.angle + 15)); placeAll(c, [["lantern", x, y]], { snap: 1 }); const [bx, by] = roundCell(polar(R - 6, w.angle + 15)); placeAll(c, [["bench", bx, by]], { snap: 1 }); });
  placeAll(c, [["desk", 36, 56], ["desk", 39, 56], ["pedestal", 41, 56], ["chair", 37, 58], ["chair", 40, 58], ["sofa", 51, 58], ["sofa", 52, 54], ["kiosk", 52, 61], ["kiosk", 33, 60], ["vending", 54, 56], ["vending", 55, 56], ["locker", 31, 54], ["filing", 36, 54]], { snap: 1 });
  placeAll(c, [["portal", 42, 14], ["portal", 46, 14], ["dreamDoor", 44, 7], ["column", 40, 6], ["column", 48, 6]], { snap: 0 });
  // the doorposts of every world: two portal frames, one each side of the doorway
  alcoves.forEach(a => { for (const t of [-2.4, 2.4]) { const [x, y] = roundCell(polar(R - 1.2, a.angle, t)); c.put("portal", x, y); } });
  // each threshold's own world
  const world = {
    forest: a => placeAll(c, [["tree", a.cx - 2, a.cy - 2], ["tree", a.cx + 2, a.cy - 1], ["pine", a.cx + 2, a.cy + 3], ["tree", a.cx - 3, a.cy + 2]], { snap: 1 }),
    desert: a => placeAll(c, [["cactus", a.cx - 2, a.cy - 2], ["roundCactus", a.cx + 2, a.cy + 2], ["rock", a.cx + 2, a.cy - 2], ["cactus", a.cx - 3, a.cy + 2]], { snap: 1 }),
    ocean: a => placeAll(c, [["coralColumn", a.cx - 2, a.cy - 2], ["shell", a.cx + 2, a.cy - 2], ["kelp", a.cx - 3, a.cy + 1], ["coralColumn", a.cx + 3, a.cy + 3]], { snap: 1 }),
    ice: a => placeAll(c, [["iceSpire", a.cx - 2, a.cy - 2], ["glacier", a.cx + 2, a.cy - 1], ["iceSpire", a.cx + 2, a.cy + 3], ["pine", a.cx - 3, a.cy + 2]], { snap: 1 }),
    lava: a => placeAll(c, [["lavaVent", a.cx - 2, a.cy - 2], ["obsidian", a.cx + 2, a.cy - 2], ["lavaVent", a.cx + 2, a.cy + 2], ["obsidian", a.cx - 3, a.cy + 2]], { snap: 1 }),
    candy: a => placeAll(c, [["candyMachine", a.cx - 2, a.cy - 2], ["candyMachine", a.cx + 2, a.cy - 2], ["toyBlock", a.cx - 3, a.cy + 2]], { snap: 1 }),
    cyber: a => placeAll(c, [["dataPillar", a.cx - 2, a.cy - 2], ["hologram", a.cx + 2, a.cy - 2], ["dataPillar", a.cx + 3, a.cy + 2], ["hologram", a.cx - 3, a.cy + 2]], { snap: 1 }),
    space: a => placeAll(c, [["airlock", a.cx - 2, a.cy - 2], ["bulkhead", a.cx + 2, a.cy - 2], ["stasis", a.cx + 3, a.cy + 2], ["stasis", a.cx - 3, a.cy + 2]], { snap: 1 }),
    castle: a => placeAll(c, [["throne", a.cx, a.cy - 3], ["armor", a.cx - 3, a.cy - 1], ["armor", a.cx + 3, a.cy - 1], ["banquet", a.cx - 1, a.cy + 2], ["column", a.cx - 3, a.cy + 3], ["column", a.cx + 3, a.cy + 3]], { snap: 1 }),
    clockwork: a => placeAll(c, [["engine", a.cx - 2, a.cy - 2], ["gears", a.cx + 2, a.cy - 2], ["steamPump", a.cx + 3, a.cy + 2], ["gears", a.cx - 3, a.cy + 2]], { snap: 1 }),
    dream: a => placeAll(c, [["dreamDoor", a.cx - 2, a.cy - 2], ["mobile", a.cx + 2, a.cy - 2], ["prism", a.cx + 3, a.cy + 2], ["impossible", a.cx - 3, a.cy + 2]], { snap: 1 }),
    library: a => placeAll(c, [["shelf", a.cx - 3, a.cy - 3], ["shelf", a.cx - 1, a.cy - 3], ["shelf", a.cx + 1, a.cy - 3], ["round", a.cx + 2, a.cy + 2], ["globeSmall", a.cx - 2, a.cy + 2]], { snap: 1 })
  };
  alcoves.forEach(a => world[a.id](a));
  const deco = {
    forest: ["tuft", "flower", "fern"], desert: ["cactusSprout", "tumbleweed"], ocean: ["seashell", "tideFoam", "starfish", "kelpSprig"], ice: ["snowDrift", "iceCrystals"], lava: ["ember", "ashPile", "steam"], candy: ["candy", "sprinkles"],
    cyber: ["circuit", "code"], space: ["starMap", "gravity"], castle: ["banner", "crest"], clockwork: ["gear", "gearTrain"], dream: ["dreamStar", "floatingCard", "spiral", "stardust"], library: ["pages", "books", "book", "scroll"]
  };
  alcoves.forEach(a => c.scatterDeco(deco[a.id], { region: (x, y) => c.isFloorAt(x, y) && x >= a.x0 && x <= a.x1 && y >= a.y0 && y <= a.y1, count: 8, spacing: 2 }));
  placeDecos(c, [["sign", 40, 66], ["sign", 48, 66], ["rune", C0.x, C0.y - 5], ["rune", C0.x, C0.y + 5], ["rune", C0.x - 5, C0.y], ["rune", C0.x + 5, C0.y], ["stardust", C0.x - 2, C0.y - 2], ["stardust", C0.x + 2, C0.y + 2], ["lamp", 40, 82], ["lamp", 48, 82], ["lamp", 20, 82], ["lamp", 68, 82], ["poster", 36, 55], ["poster", 40, 55], ["brazier", 41, 8], ["brazier", 47, 8], ["portalSparks", 44, 12], ["portalSparks", 44, 10]]);
  c.scatterDeco(["plant", "poster", "rug"], { region: (x, y) => c.isFloorAt(x, y) && dist(x, y) > 10 && dist(x, y) < R - 2, count: 40, spacing: 4.5, allowOn: s => [c.tok("marble"), c.tok("marbleB")].includes(s) });
  c.scatterDeco(["stardust"], { region: (x, y) => c.isFloorAt(x, y) && dist(x, y) < 9, count: 14, spacing: 1.8 });
  c.scatterDeco(["lamp", "plant"], { region: (x, y) => c.isFloorAt(x, y) && y >= 78 && y <= 84, count: 14, spacing: 5 });

  const repair = c.ensureConnected(() => "mask");

  // ================================================================ lights
  c.light(C0.x + 0.5, C0.y + 0.5, 14, "#fff0c8", 0.6);                                     // the globe
  c.light(C0.x + 0.5, C0.y + 0.5, 6, "#ffffff", 0.35);
  alcoves.forEach(a => c.light(a.cx + 0.5, a.cy + 0.5, 8, a.color, 0.55, { flicker: a.id === "lava" ? 0.1 : 0.03 }));
  alcoves.forEach(a => { const [x, y] = polar(R - 4, a.angle); c.light(x + 0.5, y + 0.5, 5, a.color, 0.3); });
  c.light(44.5, 6.5, 8, "#ffd070", 0.6, { flicker: 0.05 });                                // the golden door
  c.light(44.5, 80.5, 9, "#fff4d8", 0.5);                                                    // the forecourt
  c.light(38.5, 56.5, 6, "#ffe0b0", 0.4);                                                    // the desk

  const scene = makeScene({
    id: "fm29-10-lobby-light",
    name: "世界のロビー — 昼と色々の光",
    description: "A bright hotel-lobby light under the hall, and twelve coloured lamps, one for each world, at the thresholds.",
    theme: "core:scene-dream-festival",
    palette: { base: "#1a1620", secondary: "#6a4a14", line: "#f0d8ff", accent: "#e0b048", emissive: "#fff0d0", outline: "#181410", body: "#e8e0cc", surface: "#f8f2e2", trim: "#2a2420", metal: "#e8c458", fabric: "#2c58b0", detail: "#c8c2b2", panel: "#8ac8e8", light: "#fff0c8", leaf: "#58b848" },
    ambientColor: "#fff2e0",
    ambientIntensity: 0.74,
    grading: [{ type: "color-tint", color: "#fff0d0", strength: 0.05 }, { type: "contrast", strength: 0.1 }, { type: "light-bloom", strength: 0.3, blur: 1.6 }, { type: "vignette", strength: 0.22 }]
  });

  const review = {
    sizeTier: "XL",
    spatialStructure: ["ring", "symmetry", "hub"],
    densityClass: "high",
    themeStatement: "あらゆる世界への扉が並ぶ世界のロビー。大理石の円い大広間の壁に十二の扉（森・砂漠・海・氷・溶岩・菓子・電脳・宇宙・城・歯車・夢・書庫）が開き、床には中心から各扉へ伸びる十二色の絨毯。中心の台座に天球儀と四つのアストロラーベと円柱の輪。北の軸線には十三番目の金の扉。南の入口から広場を抜けて入る。",
    primaryLandmark: { description: "大広間の中心の台座：金と青の輪に囲まれた天球儀と四つのアストロラーベ、円柱の輪、そこから十二の扉へ伸びる十二色の絨毯", cells: [[C0.x - 10, C0.y - 10], [C0.x + 10, C0.y + 10]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "南の前庭、ロビーへの階段の下" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "台座の南、天球儀の手前" },
      exit: { ...golden, passableRequired: true, note: "北の金の扉の奥の間、夢の扉の前" },
      exits: [],
      secondaryLandmarks: [{ id: "forecourt", ...forecourt, note: "ロビーの前庭" }, { id: "hallDoor", ...hallDoor, note: "大広間の南の入口の階段の上" }, { id: "reception", ...desk, note: "受付のカウンター" }, ...alcoves.map((a, k) => ({ id: `world-${a.id}`, ...worldAnchors[k], note: `${a.name}の世界の入口` }))],
      activityZones: [{ id: "daisRing", ...near(c, C0.x + 7, C0.y + 7) }],
      quietZones: [{ id: "forecourtCorner", ...near(c, 14, 82) }]
    },
    requiredConnections: [["entry", "forecourt"], ["forecourt", "hallDoor"], ["hallDoor", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "exit"], ["hallDoor", "reception"], ["forecourt", "forecourtCorner"], ...alcoves.map(a => ["primaryLandmarkAccess", `world-${a.id}`])],
    protectedRoutes: [
      protectedRoute(c, { id: "forecourt-walk", from: "entry", to: "forecourt", waypoints: routes.toForecourt, purpose: "前庭の石畳を北へ" }),
      protectedRoute(c, { id: "forecourt-to-hall", from: "forecourt", to: "hallDoor", waypoints: routes.toHall, purpose: "前庭からロビーの階段を上り大広間へ" }),
      protectedRoute(c, { id: "hall-to-dais", from: "hallDoor", to: "primaryLandmarkAccess", waypoints: routes.toDais, purpose: "南の入口から台座の天球儀へ" }),
      protectedRoute(c, { id: "dais-to-golden-door", from: "primaryLandmarkAccess", to: "exit", waypoints: routes.toGolden, purpose: "台座から北の軸線を金の扉の奥へ" }),
      protectedRoute(c, { id: "hall-to-reception", from: "hallDoor", to: "reception", waypoints: routes.toDesk, purpose: "入口から受付のカウンターへ" }),
      ...alcoves.map((a, k) => protectedRoute(c, { id: `dais-to-${a.id}`, from: "primaryLandmarkAccess", to: `world-${a.id}`, waypoints: routes[`to_${a.id}`], purpose: `台座から${a.name}の扉を抜けその世界の入口へ` }))
    ],
    visualSelfQa: SELF_QA["fm29-10"],
    intendedEnclosures: []
  };
  review.protectedRoutes.push(protectedRoute(c, { id: "forecourt-to-corner", from: "forecourt", to: "forecourtCorner", waypoints: routeBetween(c, [forecourt.x, forecourt.y], [review.anchors.quietZones[0].x, review.anchors.quietZones[0].y], { wide: 2 }), purpose: "前庭の西の静かな隅へ" }));
  debugDump(c, "fm29-10");
  return { c, scene, review, repair, routes };
}

export function lobbySource() {
  const { c, scene, review } = designLobby();
  return toSource(c, {
    canonicalId: "FM29-10",
    id: "fm29-10",
    name: "あらゆる世界への扉が並ぶ「世界のロビー」",
    description: "あらゆる世界への十二の扉が円い大広間に並ぶロビー。床には中心から各扉へ十二色の絨毯、中心には天球儀の台座、北の軸線には金の扉。",
    tags: ["fixed-map-200", "fm-29", "experimental-otherworld", "world-lobby", "doors", "ring", "symmetry", "hub"],
    visualScene: scene.id,
    audioScene: "fantasy-celestial:audio-gate-of-dawn",
    package: PACKAGE,
    scene,
    review
  });
}
