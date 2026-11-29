// FM11-05 王城地下牢 — the castle's dungeon under the keep (S, 48x40).
//
// Damp, dark and dense. A spiral stair lets out at the south; a four-cell spine runs
// north through the Warden's guardroom (the hub, with its hearth and key cupboards)
// to the round oubliette chamber: a black pit ringed by hanging cages and chains.
// A cell block of barred cells opens west off the guardroom, the interrogation
// chambers (racks, braziers, a rack of irons) east. Torches make small orange
// pools in a teal dark; water drips; bones lie where they fell.
import { Castle, near, castleSource, selfQa } from "./kit.mjs";

const W = 48, H = 40;
const mx = x => W - 1 - x;           // mirror about the axis between cells 23 and 24

export function designDungeon() {
  const c = new Castle({ width: W, height: H, seed: 1105 });
  const inside = (x, y, x0, y0, x1, y1) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
  const d = (x, y, cx, cy) => Math.hypot(x + 0.5 - cx, y + 0.5 - cy);

  // ------------------------------------------------------------- shell
  c.fillAll("wStoneDeep");
  c.paint((x, y) => c.noise(x, y, 5, 2) > 0.7, "wStoneMoss");
  const damp = (x, y) => (c.noise(x, y, 3, 2) > 0.7 ? "dungeonWet" : c.noise(x + 9, y, 2.5, 2) > 0.62 ? "dungeonBrick" : "dungeon");
  // The oubliette chamber: a rounded room with a central pit.
  c.paint((x, y) => y >= 2 && y <= 11 && d(x, y, 24, 7) < 8.6 && !(Math.abs(x + 0.5 - 24) > 7 && y < 4), damp);
  c.disc(24, 6.5, 3.2, "wPit");
  c.ring(24, 6.5, 3.2, 4.8, "stoneDeep");
  // Spine from the chamber to the stair.
  c.rect(22, 11, 25, 33, "dungeon");
  c.paint((x, y) => inside(x, y, 22, 11, 25, 33), damp);
  // The Warden's guardroom (hub) with a plank floor.
  c.rect(16, 22, 31, 30, "woodDark");
  c.paint((x, y) => inside(x, y, 16, 22, 31, 30) && c.noise(x, y, 2.5, 2) > 0.58, "woodWorn");
  c.rect(20, 25, 27, 26, "stoneDark");
  // Cross corridors (west cells, east interrogation) and the doors into the guardroom.
  c.rect(2, 25, 15, 26, "dungeon"); c.rect(32, 25, 45, 26, "dungeon");
  c.paint((x, y) => (inside(x, y, 2, 25, 15, 26) || inside(x, y, 32, 25, 45, 26)), damp);
  // West cell block: three barred cells north, three south.
  for (const x0 of [3, 7, 11]) {
    c.rect(x0, 19, x0 + 2, 23, "bonefloor"); c.rect(x0, 28, x0 + 2, 32, "bonefloor");
    c.paint((x, y) => (inside(x, y, x0, 19, x0 + 2, 23) || inside(x, y, x0, 28, x0 + 2, 32)) && c.noise(x, y, 2, 1) > 0.55, "dungeonMoss");
    c.set(x0 + 1, 24, "dungeon"); c.set(x0 + 1, 27, "dungeon");        // the cell doors
    c.set(x0, 24, "dungeonBrick"); c.set(x0 + 2, 24, "dungeonBrick"); c.set(x0, 27, "dungeonBrick"); c.set(x0 + 2, 27, "dungeonBrick");
  }
  // East: interrogation chamber (north), the ossuary (south) and two more cells.
  c.rect(35, 15, 44, 23, "stoneDark"); c.rect(35, 24, 44, 24, "dungeonBrick");
  c.paint((x, y) => inside(x, y, 35, 15, 44, 23) && c.noise(x, y, 2, 1) > 0.6, "dungeonWet");
  c.rect(35, 27, 44, 27, "dungeonBrick");
  c.rect(35, 28, 41, 33, "bonefloor"); c.rect(42, 28, 44, 33, "dungeonBrick");
  c.paint((x, y) => inside(x, y, 35, 28, 41, 33) && c.noise(x, y, 1.8, 1) > 0.58, "dungeonMoss");
  c.set(39, 27, "dungeonBrick"); c.set(36, 27, "dungeon"); c.set(37, 27, "dungeon");
  c.rect(36, 24, 38, 24, "dungeon");
  c.rect(42, 27, 44, 27, "dungeonBrick"); c.set(43, 27, "dungeon");
  // The stair: steps alternate light and dark, a landing at the foot.
  c.rect(19, 33, 28, 38, "wStoneDeep");
  c.rect(20, 33, 27, 38, "dungeon");
  for (let y = 34; y <= 36; y++) c.rect(20, y, 27, y, y % 2 === 0 ? "stoneDeep" : "dungeonBrick");
  c.rect(22, 34, 25, 36, "stoneDark");
  for (let y = 34; y <= 36; y++) c.rect(22, y, 25, y, y % 2 === 0 ? "stoneDeep" : "stoneDark");
  c.rect(20, 37, 27, 38, "dungeon");

  // ------------------------------------------------------------- reserve
  c.reserveRect(22, 10, 25, 38); c.reserveRect(2, 25, 45, 26);
  for (const x0 of [3, 7, 11]) { c.reserve([[x0 + 1, 24], [x0 + 1, 27], [mx(x0 + 1), 24], [mx(x0 + 1), 27]]); }
  c.reserve([[36, 24], [37, 24], [38, 24], [36, 27], [37, 27], [43, 27]]);

  // ------------------------------------------------------------- the oubliette
  // A ring of hanging cages round the pit, gaps at the four compass points.
  for (let k = 0; k < 16; k++) {
    const a = (k + 0.5) * Math.PI / 8;
    const x = Math.round(24 + 5.2 * Math.cos(a) - 0.5), y = Math.round(6.5 + 5.2 * Math.sin(a) - 0.5);
    const compass = Math.abs(Math.cos(a)) > 0.92 || Math.abs(Math.sin(a)) > 0.92;
    if (!compass) c.tryAll([["cageRust", x, y]]);
  }
  c.tryAll([["gargoyle", 17, 3], ["gargoyle", 30, 3], ["rackIron", 17, 9], ["rackIron", 30, 9], ["knightDark", 19, 2], ["knightDark", 28, 2], ["coffinRuin", 16, 6], ["coffinRuin", 31, 6], ["barrelRuin", 18, 10], ["crateRuin", 29, 10]]);
  // ------------------------------------------------------------- guardroom
  c.putAll([
    ["hearthWarm", 16, 24], ["hearthWarm", 31, 24], ["banquetCup", 18, 23], ["banquetBottle", 28, 23], ["chairE", 17, 23], ["chairW", 30, 23], ["chairN", 19, 24], ["chairN", 29, 24],
    ["cupboard", 17, 29], ["cupboard", 18, 29], ["cupboard", 29, 29], ["cupboard", 30, 29], ["weaponRackBlade", 21, 28], ["weaponRackBlade", 26, 28], ["armorRust", 20, 22], ["armorRust", 27, 22],
    ["benchCup", 20, 29], ["benchCup", 27, 29], ["barrel-stack", 16, 28], ["barrel-stack", 31, 28], ["crate-stack", 16, 22], ["crate-stack", 31, 22], ["bedStraw", 21, 22], ["bedStraw", 26, 22]
  ]);
  // ------------------------------------------------------------- west cell block
  for (const x0 of [3, 7, 11]) {
    // Barred fronts either side of each door, a pallet, a pail and the prisoner's cage-stool.
    c.tryAll([["cageRust", x0, 24], ["cageRust", x0 + 2, 24], ["cageRust", x0, 27], ["cageRust", x0 + 2, 27]]);
    c.tryAll([["bedStraw", x0, 20], ["bedStrawV", x0 + 2, 21], ["bedStraw", x0, 29], ["bedStrawV", x0 + 2, 30]]);
  }
  c.tryAll([["rackRust", 5, 22], ["chairRuin", 9, 22], ["iron-cage", 13, 19], ["barrelRuin", 5, 31], ["chairRuin", 9, 30], ["cageRust", 13, 30], ["crateRuin", 11, 31]]);
  c.tryAll([["lanternStone", 2, 25], ["lanternStone", 15, 26]]);
  // ------------------------------------------------------------- east: interrogation, ossuary
  c.tryAll([["rackRust", 36, 16], ["rackIron", 38, 16], ["rackRust", 41, 16], ["cageRust", 43, 16], ["cageRust", 43, 18], ["banquetRuin", 38, 19], ["chairRuin", 37, 20], ["chairRuin", 40, 20], ["hearthWarm", 44, 22], ["weaponRackBlade", 36, 22], ["barrel-stack", 36, 18],
    ["crateRuin", 41, 22], ["armorRust", 40, 18], ["gallows", 43, 20]]);
  c.tryAll([["cageRust", 36, 24], ["cageRust", 38, 24], ["cageRust", 39, 27], ["cageRust", 41, 27]]);
  c.tryAll([["coffinRuin", 36, 29], ["coffinRuin", 38, 29], ["sarcophagusRuin", 40, 31], ["graveMoss", 36, 32], ["graveMoss", 38, 32], ["graveMoss", 41, 29], ["barrelRuin", 43, 29], ["crateRuin", 43, 32], ["cageRust", 43, 30]]);
  // ------------------------------------------------------------- stair
  c.tryAll([["portcullisRust", 20, 33], ["portcullisRust", 26, 33], ["armorRust", 20, 37], ["armorRust", 27, 37], ["barrel-stack", 21, 38], ["crate-stack", 26, 38], ["gargoyle", 19, 35], ["gargoyle", 28, 35]]);
  // The spine: a cart abandoned in a niche and a forgotten bench.
  c.tryAll([["handcart", 21, 15], ["barrelRuin", 21, 18], ["crateRuin", 26, 14], ["benchStoneV", 26, 19], ["cageRust", 21, 12], ["cageRust", 26, 12]]);

  const repair = c.ensureConnected(() => "wStoneDeep");
  c.seal("wStoneDeep");

  // ------------------------------------------------------------- decoration
  // Pit: chains, bones and the dark's offerings.
  for (const [x, y] of [[19, 6], [28, 6], [24, 2], [20, 3], [27, 3], [20, 9], [27, 9]]) c.deco("broken-chains", x, y);
  for (const [x, y] of [[18, 5], [29, 7], [23, 10], [24, 10], [21, 2], [26, 2]]) c.deco(["skull", "bone-pile"][(x + y) % 2], x, y);
  c.decoAll([["chain-coil", 22, 3], ["chain-coil", 25, 3], ["rope-coil", 24, 3], ["fluid-stain", 22, 9], ["fluid-stain", 25, 9], ["scratch-marks", 19, 4], ["scratch-marks", 28, 8], ["cobweb", 17, 2], ["cobweb", 30, 2], ["eye-symbol", 24, 10], ["occult-circle", 24, 9]]);
  // Spine and stair: drips, rats, rubble.
  for (const y of [13, 16, 19, 22, 28, 31]) { c.deco("fluid-stain", 22 + (y % 3), y); }
  c.decoAll([["rat-hole", 22, 17], ["rubble", 25, 20], ["mud-bubbles", 24, 24], ["cobweb", 22, 11], ["cobweb", 25, 11], ["scratch-marks", 22, 14], ["bone-pile", 23, 30], ["rope-coil", 25, 31], ["fluid-stain", 23, 35], ["rat-hole", 27, 38], ["hanging-lantern", 22, 36], ["hanging-lantern", 25, 36], ["signboard", 23, 38]]);
  // Guardroom: the keepers' leisure, keys and a dice game.
  c.decoAll([["cup", 18, 22], ["bottle", 28, 22], ["dish-set", 19, 23], ["book", 29, 23], ["candle", 17, 24], ["candle", 30, 24], ["rug", 22, 28], ["rug", 25, 28], ["crossed-weapons", 21, 29], ["crossed-weapons", 26, 29],
    ["bucket", 16, 29], ["firewood", 17, 24], ["firewood", 30, 24], ["ash-pile", 16, 25], ["ash-pile", 31, 25], ["blanket", 21, 23], ["scroll", 24, 22], ["coin-pile", 20, 24], ["weighing-scale", 27, 24]]);
  // Cells: straw, chains, prisoners' marks.
  for (const x0 of [3, 7, 11]) {
    c.decoAll([["broken-chains", x0 + 1, 19], ["scratch-marks", x0 + 1, 22], ["bucket", x0 + 2, 22], ["bone-pile", x0, 23], ["rope-coil", x0 + 1, 21], ["fluid-stain", x0 + 1, 29], ["broken-chains", x0 + 1, 32], ["scratch-marks", x0, 31], ["bucket", x0 + 2, 31], ["skull", x0 + 1, 30]]);
    c.decoAll([["hanging-lantern", x0 + 1, 25], ["hanging-lantern", x0 + 1, 26]]);
  }
  c.decoAll([["cobweb", 3, 19], ["cobweb", 13, 19], ["cobweb", 3, 32], ["cobweb", 13, 32], ["rat-hole", 2, 25], ["rat-hole", 15, 26], ["fluid-stain", 6, 25], ["fluid-stain", 9, 26], ["fluid-stain", 12, 25]]);
  // Interrogation: tools and blood-dark stains, only where the work is done.
  c.decoAll([["fluid-stain", 37, 17], ["fluid-stain", 40, 17], ["fluid-stain", 39, 20], ["chain-coil", 36, 20], ["chain-coil", 42, 17], ["broken-chains", 43, 19], ["smith-tools", 37, 22], ["tool-set", 39, 22], ["brazier-flame", 37, 15], ["brazier-flame", 42, 15], ["brazier-flame", 41, 23], ["scratch-marks", 35, 19], ["skull", 44, 16], ["scroll", 38, 20], ["book", 39, 20], ["ash-pile", 43, 23], ["hanging-lantern", 36, 24], ["hanging-lantern", 38, 24]]);
  c.decoAll([["bone-pile", 36, 31], ["skull", 37, 29], ["bone-pile", 40, 29], ["skull", 41, 32], ["bone-pile", 38, 33], ["cobweb", 35, 28], ["cobweb", 41, 33], ["grave-candle", 37, 28], ["grave-candle", 40, 28], ["ghost-wisp", 39, 30], ["rubble", 43, 31], ["rat-hole", 42, 33], ["fluid-stain", 36, 33]]);
  c.scatterDeco(["fluid-stain", "mud-bubbles", "moss-patch", "rubble", "pebble-cluster", "cobweb", "rat-hole"], { region: (x, y) => inside(x, y, 3, 25, 15, 26) || inside(x, y, 32, 25, 44, 26) || inside(x, y, 22, 11, 25, 21), count: 22, spacing: 2.2 });
  c.scatterDeco(["bone-pile", "skull", "scratch-marks", "cobweb"], { region: (x, y) => inside(x, y, 15, 2, 32, 10), count: 10, spacing: 2.4, allowOn: s => s !== c.tok("stoneDeep") });

  // ------------------------------------------------------------- lights
  const torch = "#ff9a3a", ember = "#ff7a2a", cold = "#6fb8c0", pit = "#78d8c0";
  c.light(24, 6.5, 6, pit, 0.32); c.light(24, 6.5, 2.6, "#a8f0e0", 0.2);
  for (const [x, y] of [[17.5, 3.5], [30.5, 3.5], [17.5, 9.5], [30.5, 9.5]]) c.light(x, y, 3.4, torch, 0.46, { flicker: 0.14 });
  c.light(24, 12, 5, torch, 0.24, { flicker: 0.08 }); c.light(24, 18, 5, cold, 0.16);
  for (const [x, y] of [[16.5, 24.5], [31.5, 24.5]]) c.light(x, y, 5.6, ember, 0.78, { flicker: 0.13 });
  c.light(24, 26, 8, "#ffb870", 0.34, { flicker: 0.06 }); c.light(24, 29.5, 4, torch, 0.3, { flicker: 0.06 });
  for (const x of [4.5, 8.5, 12.5]) { c.light(x, 25.5, 3.4, torch, 0.34, { flicker: 0.1 }); c.light(x, 21.5, 2.8, cold, 0.1); c.light(x, 30.5, 2.8, cold, 0.1); }
  c.light(2.5, 25.5, 3.2, torch, 0.42, { flicker: 0.1 }); c.light(15.5, 25.5, 3.2, torch, 0.4, { flicker: 0.1 });
  for (const [x, y] of [[37.5, 15.5], [42.5, 15.5], [41.5, 23.5]]) c.light(x, y, 4.4, ember, 0.62, { flicker: 0.16 });
  c.light(39.5, 19.5, 6, "#ff8a50", 0.22); c.light(44.5, 22.5, 3.4, ember, 0.5, { flicker: 0.12 });
  c.light(38.5, 30.5, 5, "#9fe0d8", 0.18); c.light(39.5, 30, 2.4, "#c8f8f0", 0.14);
  c.light(23.5, 36, 5.6, torch, 0.44, { flicker: 0.09 }); c.light(23.5, 38, 4, "#ffb870", 0.3);
  c.light(8, 25.5, 9, torch, 0.1); c.light(40, 25.5, 9, torch, 0.1);

  const scene = {
    id: "fm11-05-drip-and-torch",
    name: "王城地下牢 — 滴る闇と松明",
    description: "A teal, wet darkness with small orange pools of torchlight and a cold green glow rising out of the oubliette.",
    coreStyle: {
      theme: "core:scene-gothic-horror",
      decorationDensity: 0,
      palette: { base: "#242a30", secondary: "#38424a", line: "#9fb0b8", accent: "#a02a2a", emissive: "#ff9a3a", outline: "#0a0e12", body: "#4a4e52", surface: "#6a7074", trim: "#2a2e32", metal: "#6a6860", fabric: "#5a3a3a", detail: "#8a9296", light: "#c8d8dc", leaf: "#3a5a3a", stem: "#3a2e24", petal: "#7a5a6a" }
    },
    lighting: { ambientColor: "#1a2a3a", ambientIntensity: 0.46 },
    fog: { mode: "low-ground", color: "#4a6a72", opacity: 0.12, speed: 0.025, scale: 1.2 },
    colorGrading: [{ type: "color-tint", color: "#4a8a9a", strength: 0.12 }, { type: "contrast", strength: 0.2 }, { type: "light-bloom", strength: 0.2, blur: 1.3 }, { type: "vignette", strength: 0.46 }]
  };

  const review = {
    sizeTier: "S",
    spatialStructure: ["corridor", "hub", "fragmented"],
    densityClass: "dense",
    themeStatement: "濡れた暗闇の王城地下牢。南の螺旋階段から北へ伸びる通路が、番人の詰め所（暖炉と鍵の戸棚のある拠点）を抜けて、黒い穴を吊り檻の輪が囲む円形の囚獄の間へ至る。詰め所から西に鉄格子の独房の列、東に拷問台と炉のある尋問の間と納骨室。松明の小さな橙の光溜まりが、青緑の闇の中に点在する。",
    primaryLandmark: { type: "oubliette-pit", description: "北の円形の間の中央に口を開ける黒い竪穴（吊り檻の輪と鎖、骨に囲まれ、穴の底から冷たい緑の光が滲む。通路の軸線の突き当たり）", cells: [[24, 6]], viewOnly: false },
    anchors: {
      entry: { x: 23, y: 37, passableRequired: true, note: "螺旋階段の降り口の踊り場" },
      primaryLandmarkAccess: { x: 23, y: 10, passableRequired: true, note: "穴の南の縁、吊り檻の輪の切れ目" },
      exit: null,
      secondaryLandmarks: [
        { id: "guardroom", x: 23, y: 25, note: "番人の詰め所の中央、二つの暖炉の間" },
        { id: "westCells", x: 8, y: 25, note: "西の独房の列の通路" },
        { id: "eastCells", x: 40, y: 25, note: "東の通路、尋問の間と納骨室の分かれ目" },
        { id: "interrogation", ...near(c, 39, 18), note: "尋問の間の中央（拷問台と炉）" },
        { id: "ossuary", ...near(c, 38, 31), note: "納骨室（棺と骨）" },
        { id: "cellNorth", x: 8, y: 24, note: "北側の独房の扉口（鉄格子の間）" },
        { id: "cellSouth", x: 8, y: 27, note: "南側の独房の扉口" },
        { id: "spineMiddle", x: 23, y: 16, note: "囚獄へ続く通路の中ほど" },
        { id: "stairs", x: 23, y: 34, note: "階段の上段" }
      ],
      activityZones: [{ id: "wardenHub", x: 23, y: 26 }],
      quietZones: [{ id: "ossuaryNook", ...near(c, 37, 32) }]
    },
    requiredConnections: [
      ["entry", "primaryLandmarkAccess"], ["entry", "guardroom"], ["entry", "westCells"], ["entry", "eastCells"], ["entry", "interrogation"], ["entry", "ossuary"],
      ["entry", "cellNorth"], ["entry", "cellSouth"], ["entry", "spineMiddle"], ["entry", "stairs"]
    ],
    protectedRoutes: [
      { id: "stair-to-pit", from: "entry", to: "primaryLandmarkAccess", waypoints: [[23, 37], [23, 10]], minWidth: 3, purpose: "階段の踊り場から通路、番人の詰め所を抜けて囚獄の穴の縁まで" },
      { id: "cell-corridor", from: "westCells", to: "eastCells", waypoints: [[8, 25], [40, 25]], minWidth: 2, purpose: "西の独房の列の通路から詰め所を抜けて東の尋問の通路まで" }
    ],
    evidenceShots: [
      { name: "representative", x: 24, y: 8, zoom: 0.78, player: { x: 24.5, y: 13.5 }, note: "Primary Landmark: the oubliette, a black pit ringed by hanging cages and chains at the end of the spine." },
      { name: "arrival", x: 23.5, y: 33.5, zoom: 0.9, player: { x: 23.5, y: 37.5 }, note: "Entry: the foot of the spiral stair and the gate frames, the dark spine ahead." },
      { name: "guardroom", x: 23.5, y: 25.5, zoom: 0.85, player: { x: 23.5, y: 27.5 }, note: "The Warden's guardroom: hearths, table, key cupboards." },
      { name: "cells", x: 8, y: 25.5, zoom: 0.8, player: { x: 8.5, y: 25.5 }, note: "The west cell block: barred cells either side of a damp corridor." },
      { name: "interrogation", x: 39.5, y: 19.5, zoom: 0.85, player: { x: 39.5, y: 24.5 }, note: "East: the interrogation chamber with racks, braziers and chains." },
      { name: "ossuary", x: 38.5, y: 30.5, zoom: 0.9, player: { x: 38.5, y: 26.5 }, note: "East: the ossuary with its coffins and bones." },
      { name: "overview", x: 24, y: 20, zoom: 0.42, player: { x: 23.5, y: 26.5 }, note: "Zoomed-out gameplay overview." }
    ],
    visualSelfQa: selfQa([
      "北の円形の間の黒い竪穴を吊り檻の輪と鎖が囲み、穴の底から冷たい緑の光が滲む。通路の突き当たりで、青緑の暗闇の中で最も目立つ光として読める。",
      "鉄格子の独房、番人の詰め所の暖炉と鍵の戸棚、拷問台、納骨室、骨と鎖で、王城の地下牢として読める。",
      "階段の降り口から通路、番人の詰め所、囚獄の穴の縁まで幅3以上の一本。独房の扉口は1マスだがすべて開いている。",
      "鎖と骨は穴と独房、暖炉と戸棚と杯は詰め所、拷問台と炉は尋問の間、棺は納骨室に限定した。",
      "狭く高密度。ただし通路と詰め所の床は空けて、松明の光溜まりの間を歩ける。",
      "壁、鉄格子（檻）、棺、拷問台は blocking、独房の扉口と通路は床。穴は壁。collision overlay と一致する。",
      "青緑の闇に橙の松明の小さな光溜まり。広間や庭の明るい絵と全く違う、唯一の暗い地下。",
      "corridor（通路）+ hub（詰め所）+ fragmented（独房と尋問の間と納骨室）。"
    ]),
    intendedEnclosures: []
  };
  return { c, repair, scene, review };
}

export function dungeonSource() {
  const { c, scene, review } = designDungeon();
  return castleSource(c, {
    canonicalId: "FM11-05", id: "fm11-05", name: "王城地下牢",
    description: "濡れた暗闇の王城地下牢。螺旋階段から番人の詰め所を抜けた通路が、吊り檻に囲まれた黒い囚獄の穴に至る。西に鉄格子の独房、東に尋問の間と納骨室。",
    tags: ["dungeon", "prison", "oubliette", "corridor", "dark", "castle-undercroft"], scene, review
  });
}
