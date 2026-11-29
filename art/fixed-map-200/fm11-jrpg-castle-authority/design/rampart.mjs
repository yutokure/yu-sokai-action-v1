// FM11-06 城壁上の通路 — the wall-walk along the castle's curtain wall at stormy dusk (M, 88x26).
//
// One long, six-cell walk between a crenellated outer parapet (cliffs below) and an
// inner parapet (rooftops below), and a chain of places along it: the stairhead
// tower with the alarm bell where you come up; the open gun bastion; a stretch
// where the wall has been breached and the walk shrinks to a ledge; the gate
// tower's armoury and barracks; and, at the far end, the round Beacon Tower whose
// pyre of four furnaces burns against a bruise-coloured sky.
import { Castle, near, castleSource, selfQa } from "./kit.mjs";

const W = 88, H = 26;

export function designRampart() {
  const c = new Castle({ width: W, height: H, seed: 1106 });
  const inside = (x, y, x0, y0, x1, y1) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
  const d = (x, y, cx, cy) => Math.hypot(x + 0.5 - cx, y + 0.5 - cy);

  // ------------------------------------------------------------- the world below the wall
  c.fillAll("wCliff");
  c.paint((x, y) => y <= 8 && c.noise(x, y, 4, 2) > 0.62, "wCliffDark");
  c.paint((x, y) => y <= 8 && c.noise(x + 30, y, 5, 2) > 0.74, "wCliffWarm");
  // Rooftops of the inner ward to the south: ridged brick, chimney stacks.
  for (let y = 17; y <= 24; y++) c.rect(1, y, 86, y, Math.floor((y - 17) / 2) % 2 === 0 ? "wBrickRed" : "wBrickDark");
  c.paint((x, y) => y >= 17 && y <= 24 && c.noise(x, y, 3, 2) > 0.74, "wBrickWarm");
  c.paint((x, y) => y >= 17 && y <= 24 && (x * 7 + y * 3) % 23 === 0, "wStoneDark");

  // ------------------------------------------------------------- the walk
  const flags = (x, y) => (c.noise(x, y, 3, 2) > 0.7 ? "stoneMoss" : c.noise(x + 5, y, 2, 2) > 0.62 ? "stoneDark" : "stone");
  c.rect(2, 10, 85, 15, "stone");
  c.paint((x, y) => inside(x, y, 2, 10, 85, 15), flags);
  c.rect(2, 12, 85, 13, "cobbleCool");                       // the worn middle of the walk
  c.paint((x, y) => inside(x, y, 2, 12, 85, 13) && c.noise(x, y, 2, 1) > 0.55, "stoneDark");
  // Parapets: outer crenellation (merlons are wall, embrasures stay floor), inner low wall.
  for (let x = 2; x <= 85; x++) { c.set(x, 9, x % 2 === 0 ? "wStonePale" : "stoneDark"); c.set(x, 16, "wStonePale"); }
  c.rect(1, 9, 1, 16, "wStonePale"); c.rect(86, 9, 86, 16, "wStonePale");

  // ------------------------------------------------------------- Tower A: the stairhead and the alarm bell (x 2..11)
  c.hull([[3, 6, 10, 19]], { wall: "wStonePale", floor: "woodHall", doors: [[11, 12], [11, 13]], doorFloor: "stoneDark" });
  c.paint((x, y) => inside(x, y, 3, 6, 10, 19) && (x + y) % 2 === 0, "woodWorn");
  for (let y = 15; y <= 19; y++) c.rect(3, y, 5, y, y % 2 === 0 ? "stoneDeep" : "stoneDark");   // the stair down
  c.rect(3, 12, 10, 13, "rugRed");
  // ------------------------------------------------------------- Bastion: the open gun platform (x 22..35)
  c.hull([[23, 6, 34, 19]], { wall: "wStonePale", floor: "stoneDark", doors: [[22, 12], [22, 13], [35, 12], [35, 13], [22, 10], [22, 11], [22, 14], [22, 15], [35, 10], [35, 11], [35, 14], [35, 15]], doorFloor: "stone" });
  c.paint((x, y) => inside(x, y, 23, 6, 34, 19), (x, y) => (inside(x, y, 23, 10, 34, 15) ? flags(x, y) : (c.noise(x, y, 2.5, 2) > 0.6 ? "stone" : "stoneDark")));
  c.rect(23, 12, 34, 13, "cobbleCool");
  for (let x = 23; x <= 34; x++) { c.set(x, 5, "wStonePale"); c.set(x, 20, "wStonePale"); }
  // ------------------------------------------------------------- the breach (x 42..49)
  c.rect(43, 10, 48, 11, "wRuinPale");
  c.paint((x, y) => inside(x, y, 42, 9, 49, 9) && x % 2 === 1, "wRuin");
  c.paint((x, y) => inside(x, y, 41, 14, 50, 15) && c.noise(x + 4, y, 2, 1) > 0.58, "stoneMoss");
  c.rect(44, 14, 47, 15, "stoneMoss");
  c.paint((x, y) => inside(x, y, 42, 10, 49, 11) && (x === 42 || x === 49), "stoneDark");
  c.rect(43, 16, 46, 16, "wRuin");                           // the inner parapet is cracked too
  // ------------------------------------------------------------- Tower B: gate tower with armoury (N) and barracks (S) (x 50..61)
  c.hull([[51, 6, 60, 19]], { wall: "wStonePale", floor: "stoneDark", doors: [[50, 12], [50, 13], [61, 12], [61, 13], [50, 11], [50, 14], [61, 11], [61, 14]], doorFloor: "stone" });
  c.rect(51, 11, 60, 14, "stoneDark"); c.rect(51, 12, 60, 13, "carpetCrimson");
  c.rect(51, 10, 60, 10, "wStoneDark"); c.rect(51, 15, 60, 15, "wStoneDark");
  c.rect(54, 10, 55, 10, "stoneDark"); c.rect(56, 15, 57, 15, "stoneDark");
  c.rect(51, 6, 60, 9, "woodDark"); c.paint((x, y) => inside(x, y, 51, 6, 60, 9) && (x + y) % 2 === 0, "woodWorn");
  c.rect(51, 16, 60, 19, "woodHall"); c.paint((x, y) => inside(x, y, 51, 16, 60, 19) && (x + y) % 2 === 0, "woodWorn");
  // ------------------------------------------------------------- Tower C: the Beacon (x 68..85)
  c.hull([{ disc: [77, 12.5, 8.2] }], { wall: "wStonePale", floor: "stoneDark", doors: [[68, 11], [68, 12], [68, 13], [68, 14]], doorFloor: "stone" });
  c.ring(77, 12.5, 5.4, 8.2, "stoneWarm");
  c.ring(77, 12.5, 3.2, 5.4, "stoneDark");
  c.disc(77, 12.5, 3.2, "ember");
  c.disc(77, 12.5, 1.8, "ash");
  c.rect(69, 12, 75, 13, "stone");

  // ------------------------------------------------------------- reserve
  c.reserveRect(2, 11, 75, 14);
  c.reserveRect(3, 15, 5, 19);        // the stair
  c.reserve([[54, 10], [55, 10], [56, 15], [57, 15]]);

  // ------------------------------------------------------------- Tower A furniture
  c.putAll([["weaponRackBlade", 4, 6], ["weaponRackShield", 6, 6], ["bell", 8, 7], ["cupboard", 10, 6], ["benchStone", 4, 9], ["benchStone", 9, 9], ["longCup", 5, 9], ["chairE", 4, 10]]);
  c.tryAll([["barrel-stack", 8, 18], ["barrel-stack", 9, 18], ["armorSteel", 7, 16], ["armorSteel", 7, 19], ["lanternStone", 3, 15], ["bedMonk", 8, 16], ["chairW", 9, 16], ["hearthWarm", 10, 19]]);
  // ------------------------------------------------------------- the bastion: a gun platform
  for (const x of [24, 26, 28, 30, 32]) c.tryAll([["barricadeOld", x, 6], ["barricadeOld", x, 19]]);
  c.tryAll([["weaponRackBlade", 24, 8], ["weaponRackShield", 33, 8], ["crate-stack", 26, 8], ["crate-stack", 31, 8], ["barrel-stack", 28, 9], ["barrel-stack", 29, 9], ["handcart", 24, 17], ["barrel-stack", 27, 17], ["crate-stack", 29, 17], ["barrel-stack", 30, 17], ["weaponRackBlade", 33, 17], ["armorSteel", 25, 17],
    ["scrap-heap", 32, 17], ["crateTop", 24, 9], ["siege-barricade", 31, 9]]);
  c.tryAll([["column", 22, 10], ["column", 22, 15], ["column", 35, 10], ["column", 35, 15]]);
  // ------------------------------------------------------------- the breach: fallen stone and one tilted arch
  c.tryAll([["ruinedColumnMoss", 44, 15], ["brokenArchMoss", 45, 10], ["ruinedColumn", 47, 14], ["ruinedColumnMoss", 43, 15], ["crateRuin", 49, 15], ["fallen-log", 46, 15]]);
  // ------------------------------------------------------------- tower B
  c.tryAll([["weaponRackBlade", 52, 6], ["weaponRackShield", 54, 6], ["weaponRackBlade", 56, 6], ["weaponRackShield", 58, 6], ["armorSteel", 52, 8], ["armorGold", 55, 8], ["armorSteel", 59, 8], ["crate-stack", 60, 9], ["knight", 51, 9],
    ["bedBlue", 52, 17], ["bedBlue", 54, 17], ["bedBlue", 58, 17], ["bedBlue", 60, 17], ["bedBlue", 52, 19], ["bedBlue", 60, 19], ["hearthWarm", 56, 19], ["longCup", 54, 19], ["chairE", 53, 19], ["barrel-stack", 58, 19], ["wardrobe", 57, 17], ["armorSteel", 55, 16]]);
  // ------------------------------------------------------------- the beacon
  c.putAll([["furnace", 76, 12], ["furnace", 77, 12], ["furnace", 76, 13], ["furnace", 77, 13]]);
  for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + Math.PI / 6; c.tryAll([["benchStone", Math.round(77 + 6.6 * Math.cos(a) - 0.5), Math.round(12.5 + 6.6 * Math.sin(a) - 0.5)]]); }
  c.tryAll([["weaponRackBlade", 81, 7], ["weaponRackShield", 73, 8], ["armorSteel", 83, 9], ["armorSteel", 71, 9], ["crateTop", 83, 17], ["crate-stack", 81, 18], ["barrel-stack", 72, 17], ["barrel-stack", 73, 17], ["longBook", 72, 15], ["chairE", 71, 16], ["cupboard", 80, 19], ["knightDark", 77, 6], ["bell", 85, 12]]);
  // ------------------------------------------------------------- the walk
  c.tryAll([["gargoyle", 16, 10], ["gargoyle", 40, 10], ["gargoyle", 64, 10], ["column", 15, 15], ["column", 19, 15], ["column", 38, 15], ["column", 62, 15], ["column", 66, 15], ["knight", 13, 15], ["knight", 67, 15]]);

  const repair = c.ensureConnected(() => "wStonePale");
  c.seal("wCliff");

  // ------------------------------------------------------------- decoration
  // The walk: heraldry in the embrasures, lanterns on the posts, fire where the watch stands.
  for (let x = 14; x <= 66; x += 6) { if (inside(x, 0, 42, 0, 49, 0)) continue; c.deco(x % 12 === 2 ? "bannerBlue" : "bannerRed", x + 1, 9); }
  for (const x of [15, 19, 38, 62, 66]) c.deco("hanging-lantern", x, 14);
  for (const x of [18, 36, 63]) { c.deco("brazier-flame", x, 11); c.deco("brazier-flame", x, 14); }
  c.scatterDeco(["pebble-cluster", "leaf-litter", "moss-patch", "bone-pile", "rubble"], { region: (x, y) => inside(x, y, 12, 10, 21, 15) || inside(x, y, 62, 10, 67, 15), count: 14, spacing: 2.2 });
  c.decoAll([["rope-coil", 14, 11], ["bucket", 20, 15], ["sack", 21, 10], ["firewood", 63, 10], ["crossed-weapons", 12, 10], ["signboard", 12, 12]]);
  // Tower A.
  c.decoAll([["bannerRed", 4, 7], ["shieldBlue", 5, 7], ["crossed-weapons", 7, 7], ["candle-cluster", 8, 8], ["rope-coil", 8, 9], ["cup", 5, 10], ["scroll", 6, 10], ["brazier-flame", 4, 12], ["brazier-flame", 10, 12], ["rug", 6, 13], ["bannerBlue", 10, 7],
    ["hanging-lantern", 3, 11], ["hanging-lantern", 3, 14], ["firewood", 10, 18], ["blanket", 8, 17], ["bucket", 9, 19], ["signboard", 4, 19], ["fluid-stain", 5, 15], ["moss-patch", 6, 17]]);
  // The bastion.
  c.decoAll([["rope-coil", 25, 7], ["rope-coil", 31, 7], ["sack", 27, 7], ["sack", 29, 7], ["firewood", 28, 8], ["firewood", 29, 8], ["ash-pile", 28, 10], ["ash-pile", 29, 10], ["brazier-flame", 23, 8], ["brazier-flame", 34, 8], ["brazier-flame", 23, 17], ["brazier-flame", 34, 17],
    ["chain-coil", 26, 9], ["chain-coil", 32, 9], ["scratch-marks", 24, 18], ["bucket", 26, 18], ["bucket", 31, 18], ["rope-coil", 28, 18], ["crossed-weapons", 30, 18], ["shield-display", 33, 18], ["rust-patch", 25, 8], ["rust-patch", 32, 16]]);
  // The breach: dust, rubble, chain left hanging.
  c.decoAll([["rubble", 43, 12], ["rubble", 44, 13], ["rubble", 46, 12], ["rubble", 48, 13], ["rubble", 45, 14], ["rubble", 47, 11], ["rubble", 49, 12], ["cracked-plaster", 42, 11], ["cracked-plaster", 49, 14], ["leaf-litter", 45, 13], ["moss-patch", 44, 14], ["chain-coil", 46, 13], ["grass-tuft", 43, 14], ["grass-tuft", 48, 15], ["bone-pile", 46, 11], ["torn-drape", 47, 12]]);
  // Tower B: armoury and barracks, where the gear and the sleep are.
  c.decoAll([["shieldBlue", 53, 6], ["crossed-weapons", 55, 6], ["shieldRed", 57, 6], ["crossed-weapons", 59, 6], ["bannerBlue", 51, 7], ["bannerRed", 60, 7], ["scroll", 55, 9], ["cup", 57, 9], ["candle", 56, 9], ["tool-set", 53, 9], ["smith-tools", 58, 9],
    ["blanket", 52, 18], ["blanket", 54, 18], ["blanket", 58, 18], ["blanket", 60, 18], ["firewood", 55, 19], ["cup", 55, 19], ["bread-tray", 54, 18], ["rug", 56, 17], ["candle", 53, 17], ["hanging-lantern", 53, 16], ["hanging-lantern", 59, 16], ["hanging-lantern", 53, 12], ["hanging-lantern", 58, 13]]);
  // The beacon: fire in a ring, signal flags, the watch's ledger.
  for (let k = 0; k < 14; k++) { const a = k * Math.PI * 2 / 14; c.deco("brazier-flame", Math.round(77 + 4.4 * Math.cos(a) - 0.5), Math.round(12.5 + 4.4 * Math.sin(a) - 0.5)); }
  for (const [x, y] of [[75, 11], [78, 11], [75, 14], [78, 14], [74, 12], [79, 13]]) c.deco("ember-fissure", x, y);
  c.decoAll([["ash-pile", 74, 13], ["ash-pile", 79, 12], ["bannerRed", 70, 7], ["bannerRed", 84, 7], ["bannerGold", 77, 5], ["bannerBlack", 72, 18], ["bannerBlack", 82, 18], ["scroll", 72, 16], ["book", 73, 15], ["cup", 71, 15], ["firewood", 82, 17], ["firewood", 83, 18], ["bucket", 72, 18], ["sack", 82, 19],
    ["hanging-lantern", 69, 10], ["hanging-lantern", 69, 15], ["steam-puff", 77, 11], ["steam-puff", 77, 14], ["crossed-weapons", 81, 8], ["shieldRed", 73, 7]]);

  // ------------------------------------------------------------- lights
  const beacon = "#ff8a2a", torch = "#ff9a4a", cold = "#8a9ad8", lamp = "#ffd08a";
  c.light(77, 12.5, 16, beacon, 0.9, { flicker: 0.15 }); c.light(77, 12.5, 8, "#ffb060", 0.7, { flicker: 0.12 }); c.light(77, 12.5, 3.2, "#fff0c0", 0.5, { flicker: 0.1 });
  c.light(68, 12.5, 7, beacon, 0.34, { flicker: 0.12 });
  c.light(5, 12.5, 6, torch, 0.46, { flicker: 0.1 }); c.light(10.5, 12.5, 4, torch, 0.34, { flicker: 0.1 }); c.light(8.5, 8.5, 3.4, "#ffe6a8", 0.36, { flicker: 0.05 });
  for (const x of [18.5, 36.5, 63.5]) { c.light(x, 11.5, 4.2, torch, 0.5, { flicker: 0.13 }); c.light(x, 14.5, 4.2, torch, 0.5, { flicker: 0.13 }); }
  for (const x of [15.5, 19.5, 38.5, 62.5, 66.5]) c.light(x, 14.5, 3.4, lamp, 0.28, { flicker: 0.05 });
  for (const [x, y] of [[23.5, 8.5], [34.5, 8.5], [23.5, 17.5], [34.5, 17.5]]) c.light(x, y, 4, torch, 0.46, { flicker: 0.13 });
  c.light(28.5, 12.5, 8, "#ffc27a", 0.2);
  c.light(45.5, 12.5, 7, cold, 0.14);
  c.light(55.5, 8, 4, lamp, 0.38, { flicker: 0.05 }); c.light(55.5, 17.5, 4, lamp, 0.38, { flicker: 0.05 }); c.light(55.5, 12.5, 5, "#ffb870", 0.3, { flicker: 0.06 });
  for (const x of [8, 30, 50, 72]) c.light(x, 4, 12, cold, 0.1);       // storm light seeping in over the cliffs

  const scene = {
    id: "fm11-06-storm-dusk",
    name: "城壁上の通路 — 嵐の黄昏",
    description: "A bruised violet storm dusk, cloud banks drifting low against the wall, torch pools along the walk and the beacon blazing orange at the far end.",
    coreStyle: {
      theme: "core:scene-medieval-castle",
      decorationDensity: 0,
      palette: { base: "#4a4a60", secondary: "#686a82", line: "#c8c8e0", accent: "#c0503a", emissive: "#ff9a4a", outline: "#14141e", body: "#7a7a86", surface: "#a0a0aa", trim: "#5a5a68", metal: "#8a8a98", fabric: "#9a2430", detail: "#c8c8d8", light: "#e0e0f8", leaf: "#4a6a4a", stem: "#4a3a30", petal: "#c08aa0" }
    },
    lighting: { ambientColor: "#5a5878", ambientIntensity: 0.66 },
    fog: { mode: "low-ground", color: "#8a88b0", opacity: 0.17, speed: 0.07, scale: 1.1 },
    colorGrading: [{ type: "color-tint", color: "#7a6ad0", strength: 0.1 }, { type: "contrast", strength: 0.16 }, { type: "light-bloom", strength: 0.28, blur: 1.6 }, { type: "vignette", strength: 0.4 }]
  };

  const review = {
    sizeTier: "M",
    spatialStructure: ["corridor", "landmark-chain", "layered"],
    densityClass: "medium",
    themeStatement: "嵐の黄昏の城壁上の通路。外側は胸壁の凹凸と崖、内側は屋根の海に挟まれた幅六マスの長い一本道。階段を登りついた警鐘の塔から、砲台の張り出し、崩れて足場が細くなった壁、武具庫と兵舎のある城門塔を経て、道の果ての円形の烽火台の塔へ。四基の炉でできた烽火が、紫の暮れの空にひときわ明るく燃える。",
    primaryLandmark: { type: "beacon-tower", description: "城壁の東端、円形の烽火台の塔の中心で燃える四基の炉の烽火（紫の暮れの空に最も強い橙の光。幾つもの塔の連なりの終点で、道のどこからも光が見える）", cells: [[76, 12], [77, 12], [76, 13], [77, 13]], viewOnly: false },
    anchors: {
      entry: { x: 4, y: 18, passableRequired: true, note: "階段を登りついた警鐘の塔の石段" },
      primaryLandmarkAccess: { x: 75, y: 12, passableRequired: true, note: "烽火の炉の西、環状の石畳の上" },
      exit: null,
      secondaryLandmarks: [
        { id: "alarmBell", ...near(c, 8, 9), note: "警鐘の塔の鐘の下" },
        { id: "wallWalkWest", x: 16, y: 12, note: "石畳の城壁上の道、西の見張り" },
        { id: "bastion", x: 28, y: 12, note: "砲台の張り出しの中央" },
        { id: "bastionNorth", ...near(c, 28, 7), note: "砲台の北側、防盾と油樽" },
        { id: "breach", x: 45, y: 13, note: "崩れた壁の足場" },
        { id: "gateTower", x: 55, y: 12, note: "城門塔の通路の中央" },
        { id: "armoury", ...near(c, 55, 8), note: "城門塔の北の武具庫" },
        { id: "barracks", ...near(c, 55, 17), note: "城門塔の南の兵舎" },
        { id: "wallWalkEast", x: 64, y: 12, note: "烽火台へ続く城壁上の道" },
        { id: "beaconRing", x: 77, y: 7, note: "烽火台の外周の石畳" }
      ],
      activityZones: [{ id: "bastionPlatform", x: 28, y: 12 }],
      quietZones: [{ id: "bellLoft", ...near(c, 5, 8) }]
    },
    requiredConnections: [
      ["entry", "primaryLandmarkAccess"], ["entry", "alarmBell"], ["entry", "wallWalkWest"], ["entry", "bastion"], ["entry", "bastionNorth"], ["entry", "breach"], ["entry", "gateTower"],
      ["entry", "armoury"], ["entry", "barracks"], ["entry", "wallWalkEast"], ["entry", "beaconRing"]
    ],
    protectedRoutes: [
      { id: "wall-walk", from: "entry", to: "primaryLandmarkAccess", waypoints: [[4, 18], [4, 12], [75, 12]], minWidth: 4, narrowIntent: "the breach (x 42..49) narrows the walk to four cells on purpose", purpose: "階段の降り口から警鐘の塔、城壁上の道、砲台、崩れた壁、城門塔を通って烽火台の炉まで" }
    ],
    evidenceShots: [
      { name: "representative", x: 72, y: 12.5, zoom: 0.62, player: { x: 66.5, y: 12.5 }, note: "Primary Landmark: the Beacon Tower's pyre of four furnaces at the end of the walk, the ring of fire and flags." },
      { name: "arrival", x: 6.5, y: 13.5, zoom: 0.8, player: { x: 4.5, y: 17.5 }, note: "Entry: the stairhead tower, the alarm bell and the open walk beyond." },
      { name: "bastion", x: 28.5, y: 12.5, zoom: 0.7, player: { x: 24.5, y: 12.5 }, note: "The gun bastion: mantlets, ammunition and oil on a platform wider than the walk." },
      { name: "breach", x: 45.5, y: 12.5, zoom: 0.8, player: { x: 41.5, y: 12.5 }, note: "The breach: the parapet gone, rubble and a narrowed ledge." },
      { name: "gate-tower", x: 55.5, y: 12.5, zoom: 0.7, player: { x: 55.5, y: 12.5 }, note: "Gate tower: the blue-carpeted passage, armoury to the north and barracks to the south." },
      { name: "walk", x: 17, y: 12.5, zoom: 0.8, player: { x: 17, y: 12.5 }, note: "The wall-walk: crenellations, banners, lanterns and braziers." },
      { name: "overview", x: 44, y: 13, zoom: 0.3, player: { x: 41.5, y: 12.5 }, note: "Zoomed-out gameplay overview of the whole wall." }
    ],
    visualSelfQa: selfQa([
      "道の果ての円形の烽火台の塔で四基の炉が燃え、紫の暮れの空に最も強い橙の光を放つ。representative で光の溜まりが中心に見える。",
      "胸壁の凹凸、崖と屋根の海、警鐘の塔、砲台、崩れた壁、城門塔、烽火台で、城壁上の通路として読める。",
      "階段の降り口から塔、城壁上の道、砲台、崩れた壁の足場、城門塔の通路を通って烽火まで幅4以上の一本道。崩れた壁だけ幅が4に狭まる（意図）。",
      "油樽と矢の箱と防盾は砲台、武具は城門塔の武具庫、寝台は兵舎、鐘は警鐘の塔、烽火と旗は烽火台に限定した。",
      "中密度。道は広く空け、塔と砲台の中に物を集めた。",
      "胸壁の壁と炉・柱・防盾は blocking、胸壁の凹みと道は床。外側は崖、内側は屋根の壁で一致する。",
      "紫の嵐の暮れと烽火の橙。細長い一本道で、他の9マップと形が違う。",
      "corridor（一本の長い道）+ landmark-chain（鐘→砲台→崩れ→城門塔→烽火）+ layered（崖・道・屋根）。"
    ]),
    intendedEnclosures: []
  };
  return { c, repair, scene, review };
}

export function rampartSource() {
  const { c, scene, review } = designRampart();
  return castleSource(c, {
    canonicalId: "FM11-06", id: "fm11-06", name: "城壁上の通路",
    description: "嵐の黄昏の城壁の上を、胸壁と屋根の海に挟まれた長い一本道が貫く。警鐘の塔、砲台、崩れた壁、城門塔を経て、道の果ての円形の烽火台に烽火が燃える。",
    tags: ["rampart", "wall-walk", "battlements", "beacon", "corridor", "storm-dusk"], scene, review
  });
}
