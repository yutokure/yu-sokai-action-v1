// FM10-03 武器屋と鍛冶場 — a weapon shop whose back door opens on a working smithy (S, 44x32).
//
// Layered front-to-back: a dusk street, the lit shop floor with its counter and
// racks, an archway, then the workshop whose north bay holds the great forge.
// A fenced forge yard (kiln, charcoal, practice dummies) and a narrow back alley
// wrap the building. Dense, hot, dusk-cool outside and furnace-orange inside.
import { Town, near, townSource, selfQa } from "./kit.mjs";

const W = 44, H = 32;

export function designForge() {
  const c = new Town({ width: W, height: H, seed: 1003 });

  // ------------------------------------------------------------- ground
  c.fillAll("dirtDry");
  c.paint((x, y) => c.noise(x, y, 3, 2) > 0.62, "gravel");
  c.paint((x, y) => c.noise(x + 40, y, 4, 2) > 0.78, "dirtDark");
  c.rect(1, 27, 42, 30, "cobbleDark");
  c.paint((x, y) => y >= 27 && y <= 30 && c.noise(x, y, 2, 1) > 0.72, "cobble");
  c.rect(1, 26, 42, 26, "cobbleWarm");
  // Back alley (west) and the yard approach.
  c.rect(1, 3, 3, 26, "gravel");
  c.rect(33, 4, 41, 25, "dirtDark");
  c.paint((x, y) => x >= 33 && x <= 41 && y >= 4 && y <= 25 && c.noise(x, y, 3, 2) > 0.66, "ash");
  // Charcoal clamp and kiln floor in the yard.
  c.disc(37.5, 8.5, 3.2, "ash");
  c.disc(37.5, 8.5, 1.6, "emberFloor");

  // ------------------------------------------------------------- building
  c.hull([[7, 19, 30, 25], [5, 8, 31, 17], [14, 4, 25, 7]], { wall: "wBrickWarm", floor: "stoneDark", doors: [[19, 26], [20, 26], [32, 12], [32, 13], [4, 12], [4, 13], [18, 18], [19, 18], [20, 18], [21, 18]], doorFloor: "stoneWarm" });
  // Shop floor.
  c.rect(8, 19, 29, 25, "woodPale");
  c.rect(18, 19, 21, 25, "rugRed");
  c.rect(8, 22, 17, 22, "woodHall"); c.rect(22, 22, 29, 22, "woodHall");
  // Workshop: hot stone, a metal apron round the forge, the quench pit.
  c.paint((x, y) => x >= 6 && x <= 30 && y >= 9 && y <= 17, (x, y) => (c.noise(x, y, 2.5, 2) > 0.62 ? "stoneDark" : c.noise(x + 9, y, 3, 1) > 0.5 ? "brickDark" : "brickWarm"));
  c.paint((x, y) => x >= 15 && x <= 24 && y >= 8 && y <= 12, "metalWarm");
  c.rect(15, 4, 24, 7, "emberFloor");
  c.paint((x, y) => x >= 16 && x <= 23 && y >= 4 && y <= 7 && c.noise(x, y, 2, 1) > 0.55, "ash");
  c.rect(18, 8, 21, 17, "stoneWarm");   // the aisle from the arch to the forge
  c.rect(18, 4, 21, 7, "emberFloor");
  c.rect(10, 12, 12, 13, "wShallowWall");   // quench pit
  c.rect(9, 11, 13, 11, "stoneWarm"); c.rect(9, 14, 13, 14, "stoneWarm"); c.rect(9, 12, 9, 13, "stoneWarm"); c.rect(13, 12, 13, 13, "stoneWarm");
  // Apprentice's sleeping loft in the north-west corner of the workshop.
  c.rect(6, 9, 12, 10, "woodWorn");
  // Yard fence with a gate on the street side and a door from the workshop.
  c.rect(32, 3, 42, 3, "wWoodDark"); c.rect(42, 3, 42, 25, "wWoodDark"); c.rect(33, 25, 41, 25, "wWoodDark");
  c.rect(36, 25, 37, 25, "dirtDark"); c.rect(33, 12, 33, 13, "dirtDark");
  c.rect(32, 3, 32, 7, "wWoodDark");

  // ------------------------------------------------------------- reserve
  c.reserveRect(18, 5, 21, 26);       // the way from the street to the forge
  c.reserveRect(19, 26, 20, 30);
  c.reserveRect(31, 12, 36, 13);      // workshop to yard
  c.reserveRect(36, 24, 37, 26);
  c.reserveRect(2, 12, 5, 13);

  // ------------------------------------------------------------- the great forge (north bay)
  c.putAll([["furnaceForge", 16, 4], ["furnaceForge", 18, 4], ["furnaceForge", 20, 4], ["furnaceForge", 22, 4], ["boiler", 24, 4], ["boiler", 15, 4],
    ["longSmith", 16, 6], ["longSmith", 22, 6], ["barrel-stack", 15, 7], ["barrel-stack", 24, 7], ["crate-stack", 24, 6], ["storage-tank", 15, 5]]);
  // ------------------------------------------------------------- workshop
  c.putAll([
    ["improvised-workbench", 7, 14], ["improvised-workbench", 8, 16], ["weapon-rack", 10, 16], ["armor-stand", 13, 16], ["armor-stand", 15, 14], ["gear-stack", 14, 12],
    ["bedRed", 7, 9], ["bedBlue", 9, 9], ["wardrobe", 11, 9], ["chair", 8, 10],
    ["crate-stack", 28, 9], ["crate-stack", 29, 9], ["barrel-stack", 30, 11], ["scrap-heap", 27, 12], ["handcart", 28, 14], ["longTools", 26, 16], ["barrel-stack", 24, 16], ["crate-stack", 30, 16],
    ["weapon-rack", 23, 14], ["drum-stand", 25, 12], ["machine-press", 29, 13]
  ]);
  // More stations: finishing benches, racks of finished blades, ore and coal.
  c.tryAll([
    ["longSmith", 15, 10], ["barrel-stack", 16, 11], ["crate-stack", 16, 16], ["armor-stand", 16, 13], ["improvised-workbench", 6, 12], ["weapon-rack", 6, 16], ["longTools", 12, 9],
    ["longSmith", 23, 10], ["armor-stand", 25, 10], ["scrap-heap", 27, 10], ["barrel-stack", 23, 12], ["crate-stack", 26, 14], ["weapon-rack", 29, 16], ["improvised-workbench", 22, 16], ["gear-stack", 30, 13], ["handcart", 22, 12]
  ]);
  // ------------------------------------------------------------- shop
  for (const x of [8, 10, 12, 14, 22, 24, 26, 28]) c.put("weapon-rack", x, 19, { strict: true });
  for (const x of [10, 12, 14, 16]) c.put(["longSample", "longCoin", "longScale", "longSample"][(x - 10) / 2], x, 22, { strict: true });
  for (const x of [22, 24, 26]) c.put(["longSample", "longBook", "longCoin"][(x - 22) / 2], x, 22, { strict: true });
  c.putAll([
    ["armor-stand", 9, 21], ["armor-stand", 11, 21], ["armor-stand", 13, 21], ["armor-stand", 23, 21], ["armor-stand", 25, 21], ["knight-statue", 28, 21],
    ["folding-screen", 8, 23], ["bench", 10, 24], ["barrel-stack", 13, 24], ["barrel-stack", 14, 24], ["crate-stack", 16, 24],
    ["armor-stand", 23, 24], ["armor-stand", 25, 24], ["weapon-rack", 27, 24], ["barrel-stack", 29, 25]
  ]);
  // ------------------------------------------------------------- yard
  c.tryAll([
    ["furnaceForge", 37, 8], ["longSmith", 35, 10], ["crate-stack", 34, 6], ["crate-stack", 35, 6], ["barrel-stack", 40, 5], ["barrel-stack", 41, 5], ["handcart", 40, 10],
    ["armor-stand", 35, 18], ["armor-stand", 37, 18], ["armor-stand", 39, 18], ["armor-stand", 35, 21], ["armor-stand", 37, 21], ["weapon-rack", 40, 20], ["weapon-rack", 40, 22],
    ["well", 41, 14], ["crate-stack", 34, 23], ["barrel-stack", 40, 24], ["scrap-heap", 41, 8]
  ]);
  // Back alley.
  c.tryAll([["barrel-stack", 2, 5], ["crate-stack", 2, 9], ["stone-lantern", 2, 16], ["barrel-stack", 2, 20], ["crate-stack", 3, 22], ["handcart", 2, 24]]);
  // Street.
  c.tryAll([["stone-lantern", 15, 27], ["stone-lantern", 24, 27], ["handcart", 28, 28], ["barrel-stack", 12, 28], ["crate-stack", 13, 28], ["stone-lantern", 5, 27], ["stone-lantern", 38, 27], ["tree", 3, 28], ["barrel-stack", 33, 27], ["weapon-rack", 17, 26], ["armor-stand", 22, 26], ["crate-stack", 31, 26]]);
  const repair = c.ensureConnected(() => "wBrickWarm");
  c.seal("wBrickWarm");

  // ------------------------------------------------------------- decoration
  c.decoAll([
    ["shield-display", 9, 20], ["crossed-weapons", 11, 20], ["shield-display", 13, 20], ["crest-plaque", 15, 20], ["banner", 17, 20], ["banner", 22, 20], ["crossed-weapons", 24, 20], ["shield-display", 26, 20], ["crossed-weapons", 28, 20],
    ["coin-pile", 12, 23], ["weighing-scale", 14, 23], ["scroll", 16, 23], ["book", 23, 23], ["cup", 25, 23], ["candle", 11, 22], ["candle", 25, 22],
    ["rug", 9, 25], ["rug", 27, 25], ["signboard", 19, 25], ["crossed-weapons", 20, 25], ["tool-set", 8, 21], ["broom", 29, 24]
  ]);
  c.decoAll([
    ["smith-tools", 17, 5], ["chain-coil", 19, 5], ["ember-fissure", 18, 7], ["ember-fissure", 21, 7], ["ash-pile", 17, 7], ["ash-pile", 23, 5], ["brazier-flame", 20, 5], ["tool-set", 19, 7], ["smith-tools", 23, 7],
    ["smith-tools", 8, 15], ["tool-set", 9, 15], ["small-gear", 15, 13], ["chain-hook", 13, 15], ["rope-coil", 12, 16], ["sack", 29, 10], ["sack", 28, 11], ["chain-coil", 26, 14], ["rust-patch", 27, 10], ["rust-patch", 12, 10], ["bucket", 11, 11], ["bucket", 14, 13], ["steam-puff", 11, 14], ["steam-puff", 12, 14],
    ["blanket", 8, 9], ["blanket", 9, 10], ["book", 10, 10], ["candle", 11, 10], ["oil-stain", 20, 13], ["oil-stain", 19, 15], ["hanging-lantern", 17, 9], ["hanging-lantern", 22, 9], ["hanging-lantern", 19, 16]
  ]);
  c.decoAll([["ember-fissure", 37, 7], ["ash-pile", 36, 9], ["ash-pile", 39, 9], ["firewood", 34, 7], ["firewood", 35, 7], ["tool-set", 36, 10], ["sack", 40, 6], ["chain-coil", 40, 11], ["bucket", 40, 14], ["rope-coil", 41, 15], ["crossed-weapons", 38, 17], ["shield-display", 36, 17], ["cracked-plaster", 36, 19], ["scratch-marks", 38, 20]]);
  c.scatterDeco(["tool-set", "smith-tools", "rust-patch", "ash-pile", "small-gear", "chain-hook", "bucket", "rope-coil", "steam-puff", "scratch-marks", "sack"], { region: (x, y) => x >= 6 && x <= 30 && y >= 9 && y <= 17, count: 44, spacing: 1.7, allowOn: s => [c.tok("stoneDark"), c.tok("woodWorn"), c.tok("metalWarm"), c.tok("stoneWarm")].includes(s) });
  c.scatterDeco(["scroll", "book", "coin-pile", "candle", "cup", "crossed-weapons", "shield-display"], { region: (x, y) => x >= 8 && x <= 29 && y >= 19 && y <= 25, count: 18, spacing: 2, allowOn: s => [c.tok("woodPale"), c.tok("woodHall")].includes(s) });
  c.scatterDeco(["pebble-cluster", "grass-tuft", "tall-grass"], { region: (x, y) => x >= 1 && x <= 3 && y >= 3 && y <= 25, count: 14, spacing: 1.6, allowOn: s => [c.tok("gravel")].includes(s) });
  c.scatterDeco(["pebble-cluster", "leaf-litter", "rust-patch"], { region: (x, y) => y >= 27 && y <= 30, count: 10, spacing: 3 });
  c.decoAll([["signboard", 21, 27], ["crossed-weapons", 22, 27], ["street-lamp", 14, 28], ["street-lamp", 25, 28], ["hanging-lantern", 19, 27], ["hanging-lantern", 20, 27]]);

  // ------------------------------------------------------------- lights
  const forge = "#ff8a2a", ember = "#ff6a1a", warm = "#ffc27a", lamp = "#ffd08a";
  c.light(19, 5.5, 9.5, forge, 0.95, { flicker: 0.14 });
  for (const x of [16.5, 18.5, 20.5, 22.5]) c.light(x, 4.8, 3.2, ember, 0.8, { flicker: 0.15 });
  c.light(19.5, 9.5, 8, "#ff9a4a", 0.5, { flicker: 0.1 }); c.light(12, 13, 6, "#ff9a4a", 0.26, { flicker: 0.08 }); c.light(26, 13, 6, "#ff9a4a", 0.26, { flicker: 0.08 });
  c.light(37.5, 8.5, 6, ember, 0.7, { flicker: 0.14 });
  c.light(11.5, 12.5, 3, "#7fb8ff", 0.3);
  c.light(19.5, 21.5, 7, warm, 0.5, { flicker: 0.04 });
  c.light(12, 21, 5, warm, 0.34); c.light(26, 21, 5, warm, 0.34);
  c.light(19.5, 27.5, 5, lamp, 0.55, { flicker: 0.05 });
  for (const [x, y] of [[14, 28], [25, 28], [5, 28], [38, 28], [15, 27.5], [24, 27.5]]) c.light(x, y, 3.4, lamp, 0.4, { flicker: 0.05 });
  c.light(9.5, 9.5, 3, warm, 0.3); c.light(2.5, 16.5, 3, lamp, 0.34);
  c.light(26, 12, 4, "#ff9a4a", 0.22); c.light(36, 20, 4, ember, 0.2);

  const scene = {
    id: "fm10-03-forgeglow",
    name: "武器屋と鍛冶場 — 夕闇と炉の灯",
    description: "Cool dusk over the street, warm lamps at the shop door, and the furnaces of the back bay burning orange over the whole workshop.",
    coreStyle: {
      theme: "core:scene-steampunk-clockwork",
      decorationDensity: 0,
      palette: { base: "#2b2430", secondary: "#4a3a3a", line: "#d8c2a4", accent: "#e07a2a", emissive: "#ff8a2a", outline: "#140f12", body: "#6a5040", surface: "#a08262", trim: "#3a2a24", metal: "#8a8478", fabric: "#a8402f", detail: "#cdb890", light: "#ffd9a0", leaf: "#4a7a3a", stem: "#4a3428" }
    },
    lighting: { ambientColor: "#4a3d56", ambientIntensity: 0.64 },
    fog: { mode: "low-ground", color: "#7a5a4a", opacity: 0.08, speed: 0.03, scale: 1.3 },
    colorGrading: [{ type: "color-tint", color: "#ff8030", strength: 0.08 }, { type: "contrast", strength: 0.16 }, { type: "light-bloom", strength: 0.24, blur: 1.4 }, { type: "vignette", strength: 0.36 }]
  };

  const review = {
    sizeTier: "S",
    spatialStructure: ["layered", "corridor", "landmark-chain"],
    densityClass: "dense",
    themeStatement: "夕闇の通りに面した武器屋。灯りの漏れる店先、陳列の棚と帳場、アーチを抜けた先の作業場、その北の張り出しに据えた大炉。裏には柵で囲った鍛冶の庭（窯、炭、試し斬りの人形）と細い裏路地が続く。",
    primaryLandmark: { type: "forge-bay", description: "作業場の北に張り出した大炉（四基の炉と鍛冶台、最も強い橙の光。通りの正面の軸線が突き当たる）", cells: [[19, 4]], viewOnly: false },
    anchors: {
      entry: { x: 19, y: 28, passableRequired: true, note: "夕闇の通り。店の扉と軒の灯りの正面" },
      primaryLandmarkAccess: { x: 19, y: 7, passableRequired: true, note: "大炉の前、鍛冶台の間の通路" },
      exit: null,
      secondaryLandmarks: [
        { id: "shopCounter", x: 19, y: 23, note: "陳列棚と帳場の間の赤い通路" },
        { id: "archway", x: 19, y: 18, note: "店と作業場をつなぐアーチ" },
        { id: "quenchPit", ...near(c, 11, 15), note: "焼き入れの水槽" },
        { id: "apprentice", ...near(c, 10, 10), note: "弟子の寝床" },
        { id: "yardKiln", ...near(c, 37, 11), note: "庭の窯と炭" },
        { id: "dummies", ...near(c, 37, 19), note: "試し斬りの人形" },
        { id: "alley", x: 2, y: 14, note: "裏路地" },
        { id: "yardDoor", x: 31, y: 12, note: "作業場から庭へ出る扉の内側" },
        { id: "yardSpine", x: 36, y: 12, note: "庭の中央" }
      ],
      activityZones: [{ id: "forgeBay", x: 19, y: 6 }],
      quietZones: [{ id: "apprenticeLoft", ...near(c, 8, 10) }]
    },
    requiredConnections: [
      ["entry", "primaryLandmarkAccess"], ["entry", "shopCounter"], ["entry", "archway"], ["entry", "quenchPit"], ["entry", "apprentice"], ["entry", "yardKiln"], ["entry", "dummies"], ["entry", "alley"], ["yardDoor", "yardSpine"]
    ],
    protectedRoutes: [
      { id: "street-to-forge", from: "entry", to: "primaryLandmarkAccess", waypoints: [[19, 28], [19, 7]], minWidth: 2, purpose: "通りから店の扉、赤い通路、アーチ、作業場を通って大炉の前へ" },
      { id: "workshop-to-yard", from: "yardDoor", to: "yardSpine", waypoints: [[31, 12], [36, 12]], minWidth: 2, purpose: "作業場の東の扉から鍛冶の庭へ" }
    ],
    evidenceShots: [
      { name: "representative", x: 19.5, y: 9.5, zoom: 0.9, player: { x: 19.5, y: 12.5 }, note: "Primary Landmark: the great forge bay with its four furnaces at the end of the red shop aisle and the archway." },
      { name: "arrival", x: 19.5, y: 25.5, zoom: 0.9, player: { x: 19.5, y: 28.5 }, note: "Entry: the dusk street, the lit door and sign of the weapon shop." },
      { name: "shop", x: 18.5, y: 22.5, zoom: 0.95, player: { x: 19.5, y: 24.5 }, note: "Shop floor: racks, armour stands and the counter." },
      { name: "workshop", x: 15.5, y: 12.5, zoom: 0.95, player: { x: 19.5, y: 12.5 }, note: "Workshop: quench pit, workbenches, apprentice loft." },
      { name: "yard", x: 37.5, y: 13.5, zoom: 0.8, player: { x: 36.5, y: 12.5 }, note: "Forge yard: kiln, charcoal, practice dummies." },
      { name: "overview", x: 22, y: 16, zoom: 0.42, player: { x: 19.5, y: 28.5 }, note: "Zoomed-out gameplay overview." }
    ],
    visualSelfQa: selfQa([
      "作業場の北に張り出した大炉（四基の炉が橙に燃え、通りから赤い通路とアーチの軸線がまっすぐ突き当たる）が最も強い光で、representative の上端に主役として読める。",
      "夕闇の通り、武器の陳列と帳場、作業場の鍛冶台・焼き入れの水槽・弟子の寝床、柵で囲った庭の窯と試し斬りの人形が揃い、武器屋と鍛冶場として読める。",
      "通りの灯りから店の扉、赤い通路、アーチ、作業場を通って大炉の前へ。扉から炉まで blocking なし。庭への扉も開けてある。",
      "剣と盾は店の壁面、帳簿と硬貨は帳場、鍛冶道具と鎖は炉端、灰と炭は炉と庭の窯の周りに限定。装飾は用途の場所にだけ置いた。",
      "店は陳列で密、作業場は台と素材で密だが中央の通路は広く空けた。外の通りと路地は疎。高密度。",
      "遮蔽は壁、台、棚、樽、炉だけ。鎧掛けは通れる。collision overlay と screenshot に意味論ズレなし。",
      "夕闇の青に炉の橙。月夜の宿の暖炉、午後の広場の光とは明確に異なる。",
      "layered（通り→店→アーチ→作業場→炉の張り出し→庭）+ corridor（一本の赤い通路）+ landmark chain。"
    ]),
    intendedEnclosures: []
  };
  return { c, repair, scene, review };
}

export function forgeSource() {
  const { c, scene, review } = designForge();
  return townSource(c, {
    canonicalId: "FM10-03", id: "fm10-03", name: "武器屋と鍛冶場",
    description: "夕闇の通りに面した武器屋の店先から、アーチを抜けた作業場と北の大炉、柵で囲った鍛冶の庭までが一続きになった、炉の灯が全体を橙に染める鍛冶場。",
    tags: ["shop", "smithy", "forge", "layered", "dusk"], scene, review
  });
}
