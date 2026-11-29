// FM16-07 竹林寺院 — a Buddhist temple hidden in a bamboo forest.
//
// A narrow leaf-strewn path winds north through dense bamboo, clump after clump, with
// nothing to see but green. At the last bend a long ochre wall and the small red gate
// appear. Through the gate: a quiet brick court between a bell tower and a drum tower,
// a stone pagoda of tiered eaves on the west, a lotus pool on the east, and at the end
// the Main Hall (the Primary Landmark) with its doors open on a golden Buddha and
// candles. Bamboo presses on every wall. Reveal + Corridor + Landmark Chain; the
// densest green of the pack, with a bright, calm temple at its end.
import { PACKAGE, Canvas, BASE_PALETTE, curve, debugDump, eastAsianKit, elevation, makeScene, near, placeAll, placeDecos, protectedRoute, reserveRoute, ringPlace, routeBetween, rowDeco, rowPlace, tileRoof, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 44, H = 58;
const AX = 22;

// A stone pagoda of tiered eaves in front elevation.
function stonePagoda(c, cx, yb) {
  const rows = [["brick", 3], ["brick", 3], ["roof", 4, "grey"], ["brick", 2], ["roof", 3, "grey"], ["brick", 2], ["roof", 3, "grey"], ["brick", 1], ["roof", 2, "grey"], ["brick", 1], ["roof", 1, "grey"]];
  const tower = elevation(c, { cx, yb, roof: "grey", rows });
  c.set(cx, tower.top - 1, "goldTrim"); c.set(cx, tower.top - 2, "goldTrim");
  return tower;
}

export function designBambooTemple() {
  const c = new Canvas({ width: W, height: H, seed: 1607 });
  eastAsianKit(c);

  // ================================================================ terrain
  // the forest: leaf litter under bamboo; stalk stripes close the edges
  c.fillAll("bambooLeaf");
  c.paint((x, y) => c.noise(x, y, 3, 2) > 0.62, "forest");
  c.paint((x, y) => c.noise(x + 20, y, 4, 2) > 0.74, "moss");
  const stripe = (x, y) => ["bamboo", "bambooLight", "bamboo", "bambooNode", "bambooDeep", "bambooLight", "bambooShade"][(x * 3 + (y >> 2)) % 7];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (x < 3 || x > W - 4 || y > H - 3) c.set(x, y, stripe(x, y));
  // --- the temple compound: ochre walls with a red base line, a gate in the south wall
  c.rect(5, 2, 38, 26, "yellowWall");
  for (let x = 5; x <= 38; x += 3) { c.set(x, 2, "redWall"); c.set(x, 26, "redWall"); }
  for (let y = 2; y <= 26; y += 3) { c.set(5, y, "redWall"); c.set(38, y, "redWall"); }
  c.rect(7, 4, 36, 24, "brick");
  c.paint((x, y) => x >= 7 && x <= 36 && y >= 4 && y <= 24 && ((x - 7) % 5 === 0 || (y - 4) % 5 === 0), "slabDark");   // paving grid
  // the court: gravel with a slab axis
  c.rect(10, 13, 33, 24, "gravel");
  c.paint((x, y) => x >= 10 && x <= 33 && y >= 13 && y <= 24 && c.noise(x, y, 2.5, 2) > 0.7, "sandPale");
  c.rect(AX - 2, 12, AX + 2, 24, "slab"); c.rect(AX - 1, 12, AX + 1, 24, "marbleGrey");
  // west court: the stone pagoda on a marble plinth with a moss ring
  c.rect(7, 13, 13, 24, "mossDeep"); c.rect(8, 14, 12, 23, "moss"); c.rect(8, 21, 12, 23, "slabMoss");
  // east court: the lotus pool
  c.rect(31, 13, 36, 24, "cobbleMoss"); c.ellipse(33.5, 18.5, 3, 4.6, "lotusWater"); c.ellipse(33.5, 18.5, 1.6, 2.8, "shallowJade");
  // the main hall
  const hall = elevation(c, {
    cx: AX, yb: 12, roof: "gold", panel: "lit",
    rows: [["base", 11], ["pillars", 10], ["pillars", 10], ["roof", 12], ["roof", 12], ["roof", 8], ["roof", 4]],
    doorway: { half: 3, rows: 3, floor: "goldFloor" }
  });
  c.set(AX, hall.top - 1, "goldTrim"); c.set(AX - 1, hall.top, "goldTrim"); c.set(AX + 1, hall.top, "goldTrim");
  for (let x = AX - 3; x <= AX + 3; x++) c.set(x, 12, "marble");                           // the doorstep
  // bell tower (west) and drum tower (east)
  elevation(c, { cx: 11, yb: 12, roof: "grey", panel: "lit", rows: [["brick", 2], ["pillars", 2], ["roof", 3], ["roof", 1]] });
  elevation(c, { cx: 33, yb: 12, roof: "grey", panel: "lit", rows: [["brick", 2], ["pillars", 2], ["roof", 3], ["roof", 1]] });
  c.rect(10, 13, 12, 13, "marbleGrey"); c.rect(32, 13, 34, 13, "marbleGrey");
  stonePagoda(c, 10, 22);
  // monks' cells along the north-west and north-east walls
  tileRoof(c, 8, 4, 18, 6, "greyDark"); for (let x = 8; x <= 18; x++) c.set(x, 7, x % 2 ? "lit" : "pillarDark");
  tileRoof(c, 27, 4, 36, 6, "greyDark"); for (let x = 27; x <= 36; x++) c.set(x, 7, x % 2 ? "lit" : "pillarDark");
  // the gate: a small red gatehouse straddling the south wall, a passage right through it
  const gate = elevation(c, { cx: AX, yb: 27, roof: "grey", panel: "doorRed", rows: [["brick", 4], ["pillars", 3], ["pillars", 3], ["roof", 5], ["roof", 2]], doorway: { half: 1, rows: 5, floor: "lacquerDark" } });
  for (const row of [0, 1, 2]) for (let x = AX - 1; x <= AX + 1; x++) c.set(x, 27 - row, row === 0 ? "slab" : "lacquerDark");
  for (let x = AX - 1; x <= AX + 1; x++) c.set(x, 24, "lacquer");
  // --- the approach path: winding through the bamboo
  const spine = curve([[22, 56], [16, 51], [27, 46], [15, 41], [27, 35], [17, 31], [22, 28]], 14);
  c.stroke(spine, 2.5, "moss", { jitter: 0.5, seed: 31 });
  c.stroke(spine, 1.5, (x, y) => (c.noise(x, y, 2, 2) > 0.4 ? "slab" : "slabMoss"), { jitter: 0.2, seed: 32 });
  c.rect(AX - 1, 27, AX + 1, 29, "slab");
  c.seal("bambooShade");

  // ---------------------------------------------------------------- landmark first
  // the golden Buddha and his guardians, candles on the altar
  placeAll(c, [["guardianGold", AX, 9], ["altarGold", AX - 2, 10], ["altarGold", AX + 2, 10], ["lanternGlow", AX - 5, 13], ["lanternGlow", AX + 5, 13], ["censer", AX, 14], ["guardian", AX - 4, 14], ["guardian", AX + 4, 14]]);
  placeAll(c, [["bell", 11, 14], ["drumRed", 33, 14], ["columnRed", 8, 13], ["columnRed", 14, 13], ["columnRed", 30, 13], ["columnRed", 36, 13]]);

  // ---------------------------------------------------------------- anchors
  const entry = near(c, 22, 55), gateCell = near(c, AX, 25), access = near(c, AX, 15), buddha = near(c, AX, 10), pagoda = near(c, 10, 23), pond = near(c, 30, 18), bend = near(c, 17, 30);
  const routes = {
    toBend: routeBetween(c, [entry.x, entry.y], [bend.x, bend.y], { wide: 1 }),
    toGate: routeBetween(c, [bend.x, bend.y], [gateCell.x, gateCell.y], { wide: 1 }),
    toHall: routeBetween(c, [gateCell.x, gateCell.y], [access.x, access.y], { wide: 3 }),
    toBuddha: routeBetween(c, [access.x, access.y], [buddha.x, buddha.y], { wide: 3 }),
    toPagoda: routeBetween(c, [access.x, access.y], [pagoda.x, pagoda.y], { wide: 2 }),
    toPond: routeBetween(c, [access.x, access.y], [pond.x, pond.y], { wide: 2 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);

  // ---------------------------------------------------------------- dressing
  // bamboo clumps in a staggered field everywhere outside the compound, never on the path bed
  const outside = (x, y) => !(x >= 4 && x <= 39 && y >= 1 && y <= 27) && x >= 3 && x <= W - 4 && y <= H - 4 && c.get(x, y) !== c.tok("slab") && c.get(x, y) !== c.tok("slabMoss");
  let clumps = 0;
  // period 3 with a one-cell alley between clumps; the rows stagger and the alleys wander every few rows
  for (let y = 3; y <= H - 5; y += 3) for (let x = 3 + (((y / 3) | 0) % 2) * 1; x <= W - 6; x += 3) {
    const jitter = ((x * 7 + y * 3) % 11 === 0) ? 1 : 0;
    if (!outside(x, y + jitter) || !outside(x + 1, y + jitter + 1)) continue;
    if (c.put(["bamboo", "bambooPale", "bamboo", "bambooGold"][(x + y) % 4], x, y + jitter, { removable: true })) clumps++;
  }
  // inside the compound: bamboo only in the corners behind the cells, pines at the gate
  placeAll(c, [["bamboo", 7, 9], ["bambooPale", 36, 9], ["pine", 14, 8], ["pine", 30, 8], ["bamboo", 7, 19], ["bambooPale", 37, 20]]);
  placeAll(c, [["lanternGlow", AX - 3, 26], ["lanternGlow", AX + 3, 26], ["benchRed", 15, 22], ["benchRed", 30, 22], ["bonsai", AX - 5, 20], ["bonsai", AX + 5, 20], ["taihu", 8, 17]]);
  const repair = c.ensureConnected(() => "bambooShade");

  // ================================================================ decoration
  placeDecos(c, [["incense", AX - 1, 14], ["incense", AX + 1, 14], ["offering", AX, 13], ["candles", AX - 2, 9], ["candles", AX + 2, 9], ["candle", AX - 1, 10], ["candle", AX + 1, 10], ["bannerYellow", AX - 5, 12], ["bannerYellow", AX + 5, 12], ["lanternRed", AX - 3, 14], ["lanternRed", AX + 3, 14], ["goldCrest", AX, 11], ["cushion", AX - 1, 12], ["cushion", AX + 1, 12], ["bowl", AX, 12]]);
  placeDecos(c, [["lotus", 33, 16], ["waterLily", 34, 18], ["lilyPad", 32, 19], ["lotus", 33, 21], ["lilyPad", 34, 15], ["incense", 10, 23], ["offering", 11, 23], ["prayer", 9, 23], ["moon", 8, 22]]);
  placeDecos(c, [["crane", 15, 21], ["goldSpark", 24, 18], ["prayer", 28, 21], ["lantern", 15, 14], ["lantern", 29, 14], ["scroll", 12, 7], ["book", 13, 7], ["brazier", 26, 18]]);
  c.scatterDeco(["leaves", "leaves", "tuft", "mushroom", "mossPatch", "fern", "rootSprout", "tall"], { region: (x, y) => outside(x, y), count: 150, spacing: 1.8, allowOn: s => [c.tok("bambooLeaf"), c.tok("forest"), c.tok("moss")].includes(s) });
  c.scatterDeco(["leaves", "pebbles", "mossPatch"], { region: (x, y) => y >= 28, count: 24, spacing: 3, allowOn: s => [c.tok("slab"), c.tok("slabMoss")].includes(s) });

  // ================================================================ lights
  c.light(AX + 0.5, 9.5, 5, "#ffd070", 0.75, { flicker: 0.05 });                  // candles round the Buddha
  c.light(AX + 0.5, 14.5, 7, "#fff0c0", 0.55);                                    // the court
  c.light(AX + 0.5, 25.5, 5, "#ffc880", 0.5, { flicker: 0.04 });                  // the gate lanterns
  c.light(33.5, 18.5, 4.5, "#c8f0d8", 0.4);
  c.light(10.5, 18.5, 4, "#e8f8d8", 0.4);
  for (const [x, y] of [[AX + 0.5, 48.5], [18.5, 31.5], [20.5, 41.5], [26.5, 36.5], [24.5, 53.5]]) c.light(x, y, 6, "#e8ffc8", 0.4);        // shafts of light in the bamboo
  c.light(11.5, 9.5, 4, "#ffd890", 0.4); c.light(31.5, 9.5, 4, "#ffd890", 0.4);

  const scene = makeScene({
    id: "fm16-07-bamboo-dapple",
    name: "竹林寺院 — 木漏れ日",
    description: "Deep green light filtering through bamboo in dappled shafts, a haze of pollen, then the warm gold of candles and ochre walls inside the temple.",
    palette: { ...BASE_PALETTE, base: "#2e4a34", secondary: "#8ab070", accent: "#e8b438", surface: "#d8e0c0", emissive: "#ffe090", light: "#f0ffd0", leaf: "#4a9a40", petal: "#f4d8a0" },
    ambientColor: "#c8e0b0",
    ambientIntensity: 0.84,
    theme: "core:scene-verdant-forest",
    fog: { mode: "low-ground", color: "#d8f0c0", opacity: 0.14, speed: 0.02, scale: 1.5 },
    grading: [{ type: "color-tint", color: "#a0d890", strength: 0.14 }, { type: "contrast", strength: 0.12 }, { type: "light-bloom", strength: 0.34, blur: 1.8 }, { type: "vignette", strength: 0.42 }]
  });

  const review = {
    sizeTier: "M",
    spatialStructure: ["reveal", "corridor", "landmark-chain"],
    densityClass: "medium",
    themeStatement: "竹林に隠れた寺院。細い落ち葉の小道が竹の株の間を曲がりながら北へ進み、最後の曲がり角で黄土色の長い塀と赤い山門が現れる。門の内は煉瓦の中庭、鐘楼と鼓楼、西の石塔、東の蓮池、突き当たりに開け放たれた大雄宝殿の金の仏像と灯明。壁の外はどこも竹。",
    primaryLandmark: { description: "中庭の突き当たりの大雄宝殿（白大理石の基壇、朱の柱、金の瑠璃瓦の重檐、開け放たれた戸口の奥の金の仏像、灯明と香炉）", cells: [[11, 5], [33, 12]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "竹林の小道の南の入口" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "大雄宝殿の前、香炉の手前" },
      exit: { ...buddha, passableRequired: true, note: "金の仏像の前" },
      exits: [],
      secondaryLandmarks: [{ id: "pathBend", ...bend, note: "最後の曲がり角、塀が見える" }, { id: "templeGate", ...gateCell, note: "赤い山門の通路" }, { id: "stonePagoda", ...pagoda, note: "西の石塔" }, { id: "lotusPool", ...pond, note: "東の蓮池" }],
      activityZones: [{ id: "court", ...near(c, AX, 19) }],
      quietZones: [{ id: "bambooPath", ...near(c, 26, 46) }]
    },
    requiredConnections: [["entry", "pathBend"], ["pathBend", "templeGate"], ["templeGate", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "exit"], ["primaryLandmarkAccess", "stonePagoda"], ["primaryLandmarkAccess", "lotusPool"]],
    protectedRoutes: [
      protectedRoute(c, { id: "entry-to-bend", from: "entry", to: "pathBend", waypoints: routes.toBend, purpose: "竹林の小道を曲がり角まで", narrowIntent: "竹林の小道は細い道として意図" }),
      protectedRoute(c, { id: "bend-to-gate", from: "pathBend", to: "templeGate", waypoints: routes.toGate, purpose: "最後の曲がり角から山門へ", narrowIntent: "竹林の小道は細い道として意図" }),
      protectedRoute(c, { id: "gate-to-hall", from: "templeGate", to: "primaryLandmarkAccess", waypoints: routes.toHall, purpose: "山門の内から中庭の軸を北へ大雄宝殿の前へ" }),
      protectedRoute(c, { id: "hall-to-buddha", from: "primaryLandmarkAccess", to: "exit", waypoints: routes.toBuddha, purpose: "階段を上り金の仏像の前へ" }),
      protectedRoute(c, { id: "hall-to-pagoda", from: "primaryLandmarkAccess", to: "stonePagoda", waypoints: routes.toPagoda, purpose: "中庭から西の石塔へ" }),
      protectedRoute(c, { id: "hall-to-pool", from: "primaryLandmarkAccess", to: "lotusPool", waypoints: routes.toPond, purpose: "中庭から東の蓮池へ" })
    ],
    visualSelfQa: SELF_QA["fm16-07"],
    intendedEnclosures: []
  };
  debugDump(c, "fm16-07");
  return { c, scene, review, repair, routes, clumps };
}

export function bambooTempleSource() {
  const { c, scene, review } = designBambooTemple();
  return toSource(c, {
    canonicalId: "FM16-07",
    id: "fm16-07",
    name: "竹林寺院",
    description: "竹林に隠れた寺院。落ち葉の小道が竹の間を曲がって進み、黄土色の塀と赤い山門が現れ、突き当たりの大雄宝殿に金の仏像が灯明に照らされる。",
    tags: ["fixed-map-200", "fm-16", "east-asian", "buddhist-temple", "bamboo-forest", "golden-buddha", "dappled-light"],
    visualScene: scene.id,
    audioScene: "fantasy-jade:audio-bamboo-path",
    package: PACKAGE,
    scene,
    review
  });
}
