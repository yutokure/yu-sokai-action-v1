// FM25-08 天文観測遺跡 — an observatory on a mountain top, by starlight.
//
// A climb with four stations. The visitor starts on a rocky saddle below the Sun Gate,
// walks the zig-zag path up the black mountain — the Moon Well on a terrace, the long
// Star-chart wall with its bench alcove — and comes out onto the summit: a disc of black
// stone inlaid with gold, the Great Armillary: a ring of the year, a ring of the equator,
// the tilted ring of the ecliptic, the lines of the solstices and the equinox running
// out across the stone, twelve dark plinths for the twelve houses, and in the middle
// the astrolabe and the gnomon. Everything outside the mountain is night sky, strewn with
// stars. Ring + Landmark Chain + Symmetry; the quietest night map.
import { PACKAGE, Canvas, BASE_PALETTE, blob, curve, debugDump, hash2, makeScene, near, placeAll, placeDecos, protectedRoute, reserveRoute, ringPlace, routeBetween, ruinsKit, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 64, H = 72;
const AX = 32;
const SX = 32, SY = 17, SR = 13.5;                                 // the summit disc

export function designObservatory() {
  const c = new Canvas({ width: W, height: H, seed: 2508 });
  ruinsKit(c);

  // ================================================================ terrain
  // night sky all round, with the Milky Way running from the upper right to the lower left
  c.fillAll("pNight");
  c.paint((x, y) => Math.abs((x - 32) * 0.7 + (y - 36) * 0.7) < 7 + c.noise(x, y, 4, 2) * 5 && c.noise(x + 4, y, 3, 2) > 0.45, "pLapisDark");
  c.paint((x, y) => hash2(x, y, 9) < 0.06 || (Math.abs((x - 32) * 0.7 + (y - 36) * 0.7) < 6 && hash2(x, y, 11) < 0.14), "pStar");
  c.paint((x, y) => hash2(x, y, 13) < 0.012, "pGold");

  // --- the mountain: a mass of black rock, with a pale rim where the moon catches it
  const mountain = (x, y) => ((x + 0.5 - 32) / 29) ** 2 + ((y + 0.5 - 46) / 24) ** 2 <= 1 + (c.noise(x, y, 4, 2) - 0.5) * 0.35 || Math.hypot(x + 0.5 - SX - 0.5, y + 0.5 - SY - 0.5) <= SR + 2.2;
  c.paint((x, y) => mountain(x, y), (x, y) => c.noise(x, y, 3, 2) > 0.6 ? "basaltDark" : c.noise(x + 6, y + 3, 4, 2) > 0.72 ? "cliffDark" : "basalt");
  c.paint((x, y) => mountain(x, y) && (!mountain(x + 1, y) || !mountain(x - 1, y) || !mountain(x, y - 1)) && c.noise(x, y, 2, 2) > 0.35, "cliffPale");

  // --- the summit: a disc of black stone, the Great Armillary inlaid in gold, lapis and moonlight
  const dist = (x, y, cx = SX, cy = SY) => Math.hypot(x + 0.5 - cx - 0.5, y + 0.5 - cy - 0.5);
  c.disc(SX + 0.5, SY + 0.5, SR, "flagBlack");
  c.paint((x, y) => dist(x, y) <= SR && c.noise(x, y, 2.5, 2) > 0.7, "obsidian");
  c.paint((x, y) => dist(x, y) <= SR && c.noise(x + 9, y + 2, 4, 2) > 0.78, "marbleDark");
  const band = (r, w) => (x, y) => Math.abs(dist(x, y) - r) <= w / 2;
  c.paint(band(SR - 0.6, 1.2), "goldDark");                                    // the rim
  c.paint(band(10.6, 0.8), "goldDark");                                         // the ring of the year, a quiet outer ornament
  // the Great Armillary: a dark plinth, so that the metal hoops stand out of the night instead of glowing into it. Three hoops,
  // each one cell wide with a dark gap between them (gold outer, blue equator, gold inner), a tilted blue-white ecliptic crossing
  // them, a gold meridian and equinox, and a dark hub, so the gold astrolabe stands against it. It fits inside the player's own view (15 rows).
  c.paint((x, y) => dist(x, y) <= 7.9, "ringVoid");
  c.paint(band(7.1, 1.0), "ringGold");                                           // the outer hoop
  c.paint(band(4.9, 1.0), "ringBlue");                                           // the equatorial hoop
  c.paint(band(2.8, 1.0), "ringGold");                                           // the inner hoop
  // the tilted ring of the ecliptic: an ellipse rotated 23 degrees, in blue-white, crossing the hoops
  const theta = 23 * Math.PI / 180;
  const ecliptic = (x, y) => { const dx = x + 0.5 - SX - 0.5, dy = y + 0.5 - SY - 0.5; const u = dx * Math.cos(theta) + dy * Math.sin(theta), v = -dx * Math.sin(theta) + dy * Math.cos(theta); return Math.abs(Math.hypot(u / 6.6, v / 3.9) - 1) * 4.8 <= 0.55; };
  c.paint((x, y) => ecliptic(x, y) && dist(x, y) < 7.9, "lightCool");
  // the lines: meridian (north-south) and equinox (east-west), reaching from the hub to the plinth's edge and on along the ground
  c.paint((x, y) => dist(x, y) <= SR - 1 && (x === SX || y === SY) && dist(x, y) > 1.5, (x, y) => dist(x, y) <= 7.9 ? "ringGold" : "gold");
  c.paint((x, y) => dist(x, y) <= 7.9 && dist(x, y) > 1.5 && Math.abs(Math.abs(x - SX) - Math.abs(y - SY)) < 0.7, "goldDark");   // the solstice diagonals
  // the twelve houses: a pale tile where each plinth stands
  for (let i = 0; i < 12; i++) { const a = i * 30 * Math.PI / 180; const x = Math.round(SX + Math.cos(a) * 12.3), y = Math.round(SY + Math.sin(a) * 12.3); c.rect(x - 1, y - 1, x + 1, y + 1, "lightCool"); c.set(x, y, "lapis"); }
  // the way into the platform, from the south: a broad stair of pale stone
  for (let y = 30; y <= 36; y++) for (let x = SX - 3; x <= SX + 3; x++) c.set(x, y, y % 2 === 0 ? "lightCool" : "marbleDark");

  // --- the path up the mountain: a zig-zag five wide, with terraces at the corners
  const path = [[32, 69], [32, 58], [46, 58], [46, 50], [18, 50], [18, 42], [46, 42], [46, 37], [32, 37]];
  const road = (x, y) => (x + y) % 5 === 0 ? "marbleDark" : (hash2(x, y, 5) < 0.4 ? "flagGrey" : "flagDark");
  for (let i = 0; i < path.length - 1; i++) {
    const [ax, ay] = path[i], [bx, by] = path[i + 1];
    box(Math.min(ax, bx) - 2, Math.min(ay, by) - 2, Math.max(ax, bx) + 2, Math.max(ay, by) + 2, (x, y) => c.set(x, y, road(x, y)));
  }
  // the path's edge: a low parapet of pale stone with gaps (lets the player see the sky)
  // the Sun Gate: two pillars on the path, a lit avenue between them
  for (const x of [26, 38]) for (let y = 61; y <= 64; y++) for (let dx = 0; dx <= 1; dx++) c.set(x + dx, y, y === 61 ? "pGold" : (dx ? "pStoneDark" : "pStone"));
  c.rect(28, 61, 36, 64, "lightCool"); c.rect(30, 61, 34, 64, "gold"); c.rect(31, 61, 33, 64, "lightWarm");
  for (let y = 60; y <= 65; y++) { c.set(27, y, "ruinDeep"); c.set(37, y, "ruinDeep"); }
  // --- the Moon Well terrace: a round pool at the west corner
  const MX = 18, MY = 46;
  c.disc(MX + 0.5, MY + 0.5, 6, "flagGrey"); c.disc(MX + 0.5, MY + 0.5, 5, "lightCool"); c.disc(MX + 0.5, MY + 0.5, 4, "flagDark"); c.disc(MX + 0.5, MY + 0.5, 3.2, "shallow"); c.disc(MX + 0.5, MY + 0.5, 1.6, "pSeaDeep");
  c.disc(MX + 0.5, MY + 0.5, 1.2, "deepWaterWall");                                    // the well itself cannot be walked
  // --- the Star-chart wall and its lodge: a long mural of the sky along the last flights
  for (let x = 20; x <= 44; x++) { c.set(x, 39, hash2(x, 39, 3) < 0.3 ? "pStar" : (x % 3 === 0 ? "pBlueDark" : "pNight")); c.set(x, 38, (x % 4 === 0) ? "pGold" : "pLapisDark"); }
  // the lodge: a small stone room on the east terrace, one door
  box(48, 44, 58, 52, (x, y) => c.set(x, y, "pStoneDark"));
  box(49, 45, 57, 51, (x, y) => c.set(x, y, "woodDark"));
  for (let y = 47; y <= 49; y++) c.set(48, y, "tomb");
  box(49, 45, 51, 45, (x, y) => c.set(x, y, "pSeaDeep"));                                     // the window onto the night
  box(44, 46, 48, 50, (x, y) => c.set(x, y, road(x, y)));
  c.seal("pNight");

  // ---------------------------------------------------------------- anchors
  const entry = near(c, 32, 66), gate = near(c, 32, 61), well = near(c, MX + 6, MY), terrace = near(c, 46, 54), wall = near(c, 32, 40), stairFoot = near(c, 32, 33), access = near(c, 32, 29), exit = near(c, 32, 19), lodge = near(c, 52, 48), quiet = near(c, 24, 50), houses = near(c, 32, 5);
  const rim1 = near(c, SX + 5, SY + 3), rim2 = near(c, SX + 5, SY - 4);
  const routes = {
    toGate: routeBetween(c, [entry.x, entry.y], [gate.x, gate.y], { wide: 3 }),
    toTerrace: routeBetween(c, [gate.x, gate.y], [terrace.x, terrace.y], { wide: 3 }),
    toWell: routeBetween(c, [terrace.x, terrace.y], [well.x, well.y], { wide: 3 }),
    toWall: routeBetween(c, [well.x, well.y], [wall.x, wall.y], { wide: 3 }),
    toStair: routeBetween(c, [wall.x, wall.y], [stairFoot.x, stairFoot.y], { wide: 3 }),
    climb: routeBetween(c, [stairFoot.x, stairFoot.y], [access.x, access.y], { wide: 3 }),
    toCentre: routeBetween(c, [access.x, access.y], [exit.x, exit.y], { wide: 3 }),
    toLodge: routeBetween(c, [terrace.x, terrace.y], [lodge.x, lodge.y], { wide: 2 }),
    toHouses: [...routeBetween(c, [exit.x, exit.y], [rim1.x, rim1.y], { wide: 2 }), ...routeBetween(c, [rim1.x, rim1.y], [rim2.x, rim2.y], { wide: 2 }).slice(1), ...routeBetween(c, [rim2.x, rim2.y], [houses.x, houses.y], { wide: 2 }).slice(1)]      // round the instrument, never through it
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);
  c.reserve([entry, gate, well, terrace, wall, stairFoot, access, exit, lodge, quiet, houses].map(point => [point.x, point.y]));

  // ---------------------------------------------------------------- landmark first
  // the instrument at the centre: the astrolabe, flanked by two star-globes; the gnomon
  placeAll(c, [["astrolabe", SX, SY], ["constellation", SX - 3, SY], ["globe", SX + 3, SY]], { snap: 0 });
  placeAll(c, [["obelisk", SX - 2, SY - 3], ["obeliskDark", SX - 3, SY + 3]], { snap: 2 });
  // twelve plinths of the houses on the outer ring, alternating dark obelisks and blue rune stones
  ringPlace(c, ["runeStoneBlue", "obeliskDark"], SX, SY, 12.3, 12, { phase: 0 });
  // lanterns along the path, a pair of guardians at the gate, benches, the instrument stands
  placeAll(c, [["guardianBlack", 29, 62], ["guardianBlack", 35, 62], ["brazier", 28, 60], ["brazier", 36, 60], ["brazier", 44, 56], ["brazier", 20, 49], ["brazier", 44, 48], ["brazier", 20, 43], ["brazier", 44, 41], ["brazier", 34, 36], ["brazierBlue", SX - 5, 31], ["brazierBlue", SX + 5, 31], ["bench", 24, 52], ["bench", 40, 52], ["bench", 24, 40], ["bench", 40, 40]]);
  // the well: eight stones round the pool, a bench
  ringPlace(c, ["megalithPale", "megalithPale", "steleDark"], MX, MY, 5.4, 8, { phase: 22.5 });
  // the lodge: tables with star charts, a crate of instruments, a stove
  placeAll(c, [["longTableScroll", 51, 48], ["lowTableBook", 55, 47], ["chair", 52, 49], ["shelf", 57, 45], ["shelf", 57, 50], ["crates", 55, 50], ["brazier", 50, 46], ["astrolabe", 54, 46]]);
  // rocks on the saddle at the start, and a lone pine
  placeAll(c, [["boulderDark", 22, 66], ["boulderDark", 42, 64], ["boulderDark", 24, 58], ["spireDark", 47, 66], ["spire", 20, 62], ["pine", 25, 67], ["pine", 40, 68]]);

  // ================================================================ decoration
  placeDecos(c, [["starMark", SX - 6, SY - 6], ["starMark", SX + 6, SY - 6], ["starMark", SX - 6, SY + 6], ["starMark", SX + 6, SY + 6], ["blueMoon", SX, SY - 9], ["sun", SX, SY + 9], ["blueRune", SX - 9, SY], ["blueRune", SX + 9, SY], ["blueGlyph", SX - 4, SY - 4], ["blueGlyph", SX + 4, SY + 4], ["stardust", SX - 2, SY - 2], ["stardust", SX + 2, SY + 2], ["blueSpark", SX + 2, SY - 2], ["blueSpark", SX - 2, SY + 2]]);
  placeDecos(c, [["blueRune", 32, 56], ["blueRune", 32, 52], ["blueGlyph", 32, 66], ["goldRune", 32, 63], ["blueRune", 40, 58], ["blueRune", 24, 50], ["blueGlyph", 38, 42], ["blueRune", 26, 42]]);
  placeDecos(c, [["waterLily", MX - 1, MY + 1], ["lilyPad", MX + 2, MY - 1], ["reed", MX + 4, MY + 3], ["starMark", MX + 2, MY + 4]]);
  placeDecos(c, [["scroll", 52, 48], ["books", 55, 47], ["candles", 54, 49], ["page", 53, 50], ["ink", 56, 49]]);
  c.scatterDeco(["pebbles", "rubble", "tuft", "starMark", "stardust"], { region: (x, y) => c.isFloorAt(x, y), count: 40, spacing: 4, allowOn: s => [c.tok("flagDark"), c.tok("flagGrey"), c.tok("marbleDark"), c.tok("flagBlack")].includes(s) });

  const repair = c.ensureConnected(() => "basalt");

  // ================================================================ lights
  c.light(SX + 0.5, SY + 0.5, 16, "#cfe0ff", 0.42);                                  // moonlight on the summit
  c.light(SX + 0.5, SY + 0.5, 6, "#ffd890", 0.3);                                    // the astrolabe: a warm gold glow, not a white one
  for (const [x, y] of [[28, 60], [36, 60], [44, 56], [20, 49], [44, 48], [20, 43], [44, 41], [34, 36], [50, 46]]) c.light(x + 0.5, y + 0.5, 5, "#ffb868", 0.55, { flicker: 0.05 });
  for (const x of [SX - 5, SX + 5]) c.light(x + 0.5, 31.5, 5, "#8ab4ff", 0.55, { flicker: 0.03 });
  c.light(MX + 0.5, MY + 0.5, 7, "#9ad8ff", 0.55, { flicker: 0.02 });                // the well
  c.light(SX + 0.5, 62.5, 8, "#ffe090", 0.5);                                         // the Sun Gate, a gold lane
  c.light(32.5, 39.5, 12, "#9ab4ff", 0.35);                                           // the chart wall

  const scene = makeScene({
    id: "fm25-08-observatory-night",
    name: "天文観測遺跡 — 星明かりの山頂",
    description: "A cloudless, moonless night on a mountain: the sky is blue-black and thick with stars, the path glows with lanterns, the armillary's gold rings shine in cool light.",
    palette: { ...BASE_PALETTE, base: "#141c34", secondary: "#3a5a98", accent: "#f0c850", surface: "#a8c0f0", emissive: "#cfe0ff", light: "#e8f0ff", leaf: "#3a5a4a", petal: "#e8586a" },
    theme: "core:scene-celestial-sky",
    ambientColor: "#5a70b8",
    ambientIntensity: 0.5,
    fog: { mode: "low-ground", color: "#2a3a78", opacity: 0.1, speed: 0.015, scale: 1.6 },
    grading: [{ type: "color-tint", color: "#5a80e0", strength: 0.12 }, { type: "contrast", strength: 0.14 }, { type: "light-bloom", strength: 0.36, blur: 1.8 }, { type: "vignette", strength: 0.34 }]
  });

  const review = {
    sizeTier: "M",
    spatialStructure: ["ring", "landmark-chain", "symmetry"],
    densityClass: "low",
    themeStatement: "星明かりの山頂の天文観測遺跡。南の鞍部の太陽の門から、ランタンの灯る九十九折りの道を登り、月の井戸、星図の壁、観測者の小屋を過ぎて山頂へ。黒い石の円盤に金と青の大きな渾天儀が象嵌され、十二の石柱が囲み、中心に星盤と日時計の柱が立つ。山の外はすべて星の散らばる夜空。",
    primaryLandmark: { description: "山頂の大渾天儀（黒い石の円盤に金の年輪、青の赤道環、傾いた黄道環、至点の斜線と子午線、十二宮の石柱、中央の星盤）", cells: [[SX - 14, SY - 14], [SX + 14, SY + 14]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "南の鞍部、太陽の門の手前" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "山頂の円盤の南縁、渾天儀の手前" },
      exit: { ...exit, passableRequired: true, note: "円盤の中心、星盤の前" },
      exits: [],
      secondaryLandmarks: [{ id: "sunGate", ...gate, note: "太陽の門（二本の柱の間の金の道）" }, { id: "moonWell", ...well, note: "月の井戸のテラス" }, { id: "chartWall", ...wall, note: "星図の壁" }, { id: "lodge", ...lodge, note: "観測者の小屋" }, { id: "houses", ...houses, note: "円盤の北縁、十二宮の石柱" }],
      activityZones: [{ id: "summit", ...near(c, SX + 6, SY + 4) }],
      quietZones: [{ id: "wellCorner", ...quiet }]
    },
    requiredConnections: [["entry", "sunGate"], ["sunGate", "moonWell"], ["moonWell", "chartWall"], ["chartWall", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "exit"], ["sunGate", "lodge"], ["exit", "houses"]],
    protectedRoutes: [
      protectedRoute(c, { id: "saddle-to-gate", from: "entry", to: "sunGate", waypoints: routes.toGate, purpose: "鞍部から太陽の門へ" }),
      protectedRoute(c, { id: "gate-to-well", from: "sunGate", to: "moonWell", waypoints: [...routes.toTerrace, ...routes.toWell.slice(1)], purpose: "門から九十九折りを登り、月の井戸のテラスへ" }),
      protectedRoute(c, { id: "well-to-wall", from: "moonWell", to: "chartWall", waypoints: routes.toWall, purpose: "井戸から折り返して星図の壁へ" }),
      protectedRoute(c, { id: "wall-to-summit", from: "chartWall", to: "primaryLandmarkAccess", waypoints: [...routes.toStair, ...routes.climb.slice(1)], purpose: "星図の壁から最後の階段を上り、山頂の円盤へ" }),
      protectedRoute(c, { id: "summit-to-centre", from: "primaryLandmarkAccess", to: "exit", waypoints: routes.toCentre, purpose: "円盤の南から子午線に沿って中心の星盤へ" }),
      protectedRoute(c, { id: "terrace-to-lodge", from: "sunGate", to: "lodge", waypoints: [...routes.toTerrace, ...routes.toLodge.slice(1)], purpose: "東のテラスから観測者の小屋へ" })
    ],
    visualSelfQa: SELF_QA["fm25-08"],
    intendedEnclosures: []
  };
  debugDump(c, "fm25-08");
  return { c, scene, review, repair, routes };
}

function box(x0, y0, x1, y1, fn) { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) fn(x, y); }

export function observatorySource() {
  const { c, scene, review } = designObservatory();
  return toSource(c, {
    canonicalId: "FM25-08",
    id: "fm25-08",
    name: "天文観測遺跡",
    description: "星明かりの山頂の天文観測遺跡。ランタンの灯る九十九折りの道を登り、黒い石の円盤に金と青の大渾天儀が象嵌された山頂に出る。",
    tags: ["fixed-map-200", "fm-25", "ancient-ruins", "observatory", "armillary", "night", "stars", "landmark-chain"],
    visualScene: scene.id,
    audioScene: "fantasy-ruins:audio-ruins-convergence",
    package: PACKAGE,
    scene,
    review
  });
}
