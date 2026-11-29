// FM25-03 密林の石造都市 — a stone city the jungle has taken, green light in shafts.
//
// Organic, a chain of landmarks. The visitor comes in by a trail from the south, reaches
// a clearing of mossy stelae ringed with giant trees, and follows the paved causeway north
// — passing, left and right, the I-shaped ball court and the long, half-fallen palace,
// and a secret cenote far to the west — to the Great Pyramid: five tiers draped in vines
// and trees, a broad stair up its south face, a small shrine and a gold sun-stone at the
// summit. Everything between the stones is jungle: dense walls of canopy, shafts of
// yellow light, ferns, roots and hanging vine. The densest, greenest map of the pack.
import { PACKAGE, Canvas, BASE_PALETTE, blob, curve, debugDump, hash2, makeScene, near, placeAll, placeDecos, protectedRoute, reserveRoute, ringPlace, rowPlace, routeBetween, ruinsKit, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 72, H = 70;
const AX = 36;

export function designJungle() {
  const c = new Canvas({ width: W, height: H, seed: 2503 });
  ruinsKit(c);

  // ================================================================ terrain
  // the jungle: walls of canopy in three greens, with deeper pockets
  c.fillAll("canopy");
  c.paint((x, y) => c.noise(x, y, 3.2, 2) > 0.58, "canopyDeep");
  c.paint((x, y) => c.noise(x + 17, y + 3, 4, 2) > 0.7, "canopyBright");
  c.paint((x, y) => c.noise(x + 40, y + 9, 2.5, 2) > 0.78, "jungleWall");

  // --- clearings and trails: floor tokens by noise, so the green is never flat
  const floorMix = (x, y) => c.noise(x, y, 4, 2) > 0.62 ? "mossBright" : c.noise(x + 7, y, 3, 2) > 0.55 ? "moss" : c.noise(x, y + 13, 5, 2) > 0.62 ? "leaf" : "jungle";
  const clearing = (cx, cy, rx, ry, rough = 0.3, seed = 1) => c.paint((x, y) => {
    const d = ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2;
    return d <= 1 + (c.noise(x + seed * 7, y + seed * 3, 3, 2) - 0.5) * 2 * rough && d <= 1.5;
  }, floorMix);

  // --- the Great Pyramid: five tiers, each a terrace with a riser wall below it
  const TIERS = [[17, 55, 24, 29], [20, 52, 19, 23], [23, 49, 14, 18], [26, 46, 9, 13], [29, 43, 4, 8]];     // [x0, x1, y0, y1]
  const TERRACE = ["flag", "flagWarm", "flagPale", "marbleWarm", "marble"];
  const inPyramid = (x, y) => TIERS.some(([x0, x1, y0, y1]) => x >= x0 && x <= x1 && y >= y0 && y <= y1);
  TIERS.forEach(([x0, x1, y0, y1], i) => {
    // a terrace floor that gets paler tier by tier; its last row is the palest (the lit edge of the stone)
    c.rect(x0, y0, x1, y1 - 3, TERRACE[i]);
    for (let x = x0 + 1; x < x1; x++) c.set(x, y1 - 3, i < 3 ? "flagPale" : "marble");
    c.paint((x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1 - 4 && c.noise(x + i * 11, y, 3, 2) > 0.7, "moss");
    // the riser is a three-row face of laid blocks: a bright lip, a course of dark mossy and warm stone, a dark foot. The middle
    // tiers carry a carved turquoise frieze in the course, the top tier gold and lapis: the further up, the richer the stone.
    for (let x = x0; x <= x1; x++) {
      c.set(x, y1 - 2, "pStoneLight");
      const block = Math.floor((x + i * 2) / 3) % 2 === 0;
      let face = block ? "pMossStoneDark" : "pStoneDeep";
      if (i >= 1 && i <= 3) face = x % 4 < 2 ? "pTurqDark" : "pMossStoneDark";
      if (i === 4) face = x % 4 < 2 ? "pGoldDark" : "pLapisDark";
      c.set(x, y1 - 1, face);
      c.set(x, y1, block ? "pWoodDark" : "pStoneDeep");
    }
    // vines hang down the face from the lip in a few streaks
    for (let x = x0 + 2; x < x1 - 1; x++) if (hash2(x, i, 41) > 0.84) { c.set(x, y1 - 2, "pMoss"); c.set(x, y1 - 1, "pMossDark"); c.set(x, y1, "pMossDark"); }
    // the sides of the tier are walls of stone, so the pyramid reads as a solid mass with an open stair
    for (let y = y0; y <= y1; y++) { c.set(x0, y, "pStoneDark"); c.set(x1, y, "pStoneDeep"); }
  });
  // the shadow the riser throws on the tier below: a dark, mossy strip along its foot (floor, so it is walked on)
  TIERS.forEach(([x0, x1, y0, y1], i) => {
    if (i === 0) return;
    const lower = TIERS[i - 1];
    for (let x = x0 + 1; x < x1; x++) if (c.isFloorAt(x, y1 + 1) && x > lower[0] && x < lower[1] && hash2(x, y1, 53) > 0.2) c.set(x, y1 + 1, "mossDeep");
  });
  // the broad stair: nine wide up every riser, and a paved way continuing across every terrace, so the climb reads as one stair
  // through five tiers: a white tread, a tan step face and a dark step foot in every flight; from the third tier a gold runner
  TIERS.forEach(([x0, x1, y0, y1], i) => {
    for (let x = AX - 4; x <= AX + 4; x++) {
      for (let y = y0; y <= y1 - 3; y++) c.set(x, y, "marbleWarm");
      c.set(x, y1 - 2, "marble");
      c.set(x, y1 - 1, "flagWarm");
      c.set(x, y1, "flag");
    }
    // a kerb either side of the paved way along every terrace, so the stair is one channel up the whole pyramid
    for (const x of [AX - 5, AX + 5]) for (let y = y0; y <= y1 - 3; y++) c.set(x, y, "flag");
    if (i >= 2) for (let x = AX - 1; x <= AX + 1; x++) for (let y = y0; y <= y1; y++) c.set(x, y, i === 4 ? "gold" : (y === y1 - 2 ? "gold" : "goldDark"));
    // the cheeks of the stair: a pale pilaster either side of every flight
    for (const x of [AX - 5, AX + 5]) { c.set(x, y1 - 2, "pWhite"); c.set(x, y1 - 1, "pStoneLight"); c.set(x, y1, "pWhite"); }
  });
  // the summit shrine: a small stone house with a door, a lintel and a roof comb
  for (let x = 32; x <= 40; x++) for (let y = 4; y <= 8; y++) {
    const edge = x === 32 || x === 40 || y === 4;
    c.set(x, y, y === 4 ? ((x % 2) ? "pGold" : "pLapis") : edge ? ((x + y) % 2 ? "pStoneLight" : "pWhite") : "marbleWarm");
  }
  for (let x = AX - 1; x <= AX + 1; x++) c.set(x, 8, "marbleWarm");
  c.rect(AX - 1, 5, AX + 1, 6, "gold");
  // trees and roots tear the pyramid: overgrown blocks on the tiers' corners
  for (const [x, y] of [[18, 25], [54, 25], [21, 20], [51, 20], [24, 15], [48, 15]]) blob(c, x, y, 2.4, 1.8, "canopyBright", { seed: x * 3 + y });
  // the stair's foot: a paved landing
  c.rect(AX - 6, 30, AX + 6, 32, "flagPale");

  // --- the causeway: a paved way from the stair's foot south to the plaza, mossy and cracked
  c.rect(AX - 3, 30, AX + 3, 46, "flag");
  c.paint((x, y) => x >= AX - 3 && x <= AX + 3 && y >= 30 && y <= 46 && (y % 3 === 0), "flagPale");
  c.paint((x, y) => x >= AX - 3 && x <= AX + 3 && y >= 30 && y <= 46 && c.noise(x, y, 2.5, 2) > 0.7, "moss");
  // the stelae plaza: a round clearing with mossy flags
  const PX = AX, PY = 54;
  clearing(PX, PY, 11, 9, 0.18, 2);
  c.disc(PX + 0.5, PY + 0.5, 7.5, "flagPale");
  c.disc(PX + 0.5, PY + 0.5, 6.3, "flag");
  c.disc(PX + 0.5, PY + 0.5, 3.2, "flagPale");
  c.disc(PX + 0.5, PY + 0.5, 1.6, "marbleWarm");
  c.paint((x, y) => Math.hypot(x + 0.5 - PX - 0.5, y + 0.5 - PY - 0.5) < 7.5 && c.noise(x + 3, y, 2, 2) > 0.74, "mossBright");
  // the trail from the south edge to the plaza, winding
  const trail = curve([[AX, 69], [AX - 3, 66], [AX + 2, 62], [AX, 58]], 12);
  c.stroke(trail, 1.9, (x, y) => c.noise(x, y, 3, 2) > 0.6 ? "leaf" : "trail");

  // --- the ball court: an I of two long sloped walls and two end zones, west of the causeway
  const BX0 = 3, BX1 = 27, BY0 = 34, BY1 = 44;
  c.rect(BX0, BY0, BX1, BY1, "flagPale");                                                       // the whole court
  c.paint((x, y) => x >= BX0 && x <= BX1 && y >= BY0 && y <= BY1 && c.noise(x + 2, y + 2, 2.5, 2) > 0.68, "flag");
  for (let x = 9; x <= 21; x++) for (const y of [35, 36, 42, 43]) c.set(x, y, (x + y) % 4 === 0 ? "pStone" : "pStoneLight");     // the two long sloped walls
  for (let x = 9; x <= 21; x++) { c.set(x, 37, "flagPale"); c.set(x, 41, "flagPale"); }                                             // the benches along the alley
  c.rect(9, 38, 21, 40, "marbleWarm"); c.rect(14, 38, 16, 40, "flagWarm");                                                          // the playing floor and centre mark
  c.rect(BX0, BY0, BX0 + 1, BY1, "pStoneDark"); c.rect(BX1 - 1, BY0, BX1, BY1, "pStoneDark");                              // end walls
  c.rect(BX0, 38, BX0 + 1, 40, "flagPale"); c.rect(BX1 - 1, 38, BX1, 40, "flagPale");                                              // open ends
  for (let x = 28; x <= 32; x++) c.set(x, 39, "flag");                                                                          // the way out to the causeway
  c.rect(28, 38, 32, 40, "flag");
  // the court's carved hoops: two ring stones on the long wall
  // --- the Palace: a long range of rooms east of the causeway, half fallen
  const PXA = 44, PXB = 68, PYA = 33, PYB = 46;
  c.rect(PXA, PYA, PXB, PYB, "flagPale");
  c.paint((x, y) => x >= PXA && x <= PXB && y >= PYA && y <= PYB && c.noise(x + 5, y, 3, 2) > 0.62, "moss");
  const wallStone = (x, y) => ((x * 7 + y * 3) % 5 === 0 ? "pStoneDark" : (x + y) % 2 ? "pStone" : "pStoneLight");
  for (let x = PXA; x <= PXB; x++) { c.set(x, PYA, wallStone(x, PYA)); c.set(x, PYB, wallStone(x, PYB)); }
  for (let y = PYA; y <= PYB; y++) { c.set(PXA, y, wallStone(PXA, y)); c.set(PXB, y, wallStone(PXB, y)); }
  // inner rooms: a gallery of cells along the north, a long hall south, doorways between
  for (let x = PXA; x <= PXB; x++) c.set(x, 38, wallStone(x, 38));
  for (const x of [50, 56, 62]) for (let y = PYA; y <= 38; y++) c.set(x, y, wallStone(x, y));
  for (const x of [47, 53, 59, 65]) c.set(x, 38, "flagPale");                                // doors from the gallery cells to the courtyard
  for (let y = 39; y <= PYB - 1; y++) { c.set(55, y, "flagPale"); }
  c.rect(PXA, 41, PXA + 1, 43, "flagPale");                                                    // west entrance (from the causeway side)
  for (let y = 40; y <= 44; y++) c.set(PXA, y, "flagPale");
  c.rect(AX + 4, 40, PXA, 42, "flag");                                                   // the path from causeway to palace
  // the palace's collapse: a gaping breach in the south wall and in two cell walls
  for (let x = 58; x <= 63; x++) { c.set(x, PYB, "rubble"); if (c.noise(x, 3, 1, 1) > 0.3) c.set(x, PYB - 1, "rubble"); }
  c.paint((x, y) => x >= 50 && x <= 62 && y >= 34 && y <= 37 && c.isWall(c.get(x, y)) && hash2(x, y, 5) < 0.25, "rubble");
  // the courtyard's pool (a sunk cistern) with a stone rim
  c.rect(60, 41, 66, 45, "flagPale"); c.rect(61, 42, 65, 44, "shallowTeal"); c.rect(62, 43, 64, 43, "shallow");
  // --- the cenote: a round sacred pool in the north-west, ringed by stone steps
  const CXC = 10, CYC = 13;
  clearing(CXC, CYC, 8.5, 8, 0.15, 5);
  c.disc(CXC + 0.5, CYC + 0.5, 6.4, "flagPale"); c.disc(CXC + 0.5, CYC + 0.5, 5.3, "shallowTeal"); c.disc(CXC + 0.5, CYC + 0.5, 3.6, "deepWater");
  // blocking deep water is a wall token: the centre of the pool cannot be walked
  c.disc(CXC + 0.5, CYC + 0.5, 3.0, "deepWaterWall");
  // --- the west trail: from the ball court north to the cenote
  c.stroke(curve([[8, 34], [6, 30], [8, 25], [9, 20]], 12), 1.6, floorMix);
  // --- hidden clearings: a totem grove east and a root-choked altar west
  clearing(62, 58, 6, 5, 0.3, 7); clearing(10, 58, 6, 5, 0.3, 8); clearing(61, 18, 7, 6, 0.3, 11);
  c.stroke(curve([[AX + 10, 56], [50, 57], [57, 58]], 10), 1.5, floorMix);               // east nook
  c.stroke(curve([[AX - 10, 56], [22, 57], [14, 58]], 10), 1.5, floorMix);               // west nook
  c.stroke(curve([[AX + 4, 31], [46, 30], [54, 26], [58, 20]], 12), 1.5, floorMix);      // trail round the pyramid to the north-east clearing
  // the jungle creeps over the warm stone: moss on floors and walls, thickest at the edges
  const warm = [c.tok("flag"), c.tok("flagPale")];
  c.paint((x, y) => warm.includes(c.get(x, y)) && c.noise(x + 31, y + 17, 3, 2) > 0.66, "moss");
  c.paint((x, y) => warm.includes(c.get(x, y)) && c.noise(x + 5, y + 55, 2, 2) > 0.8, "mossBright");
  c.paint((x, y) => [c.tok("pStone"), c.tok("pStoneLight")].includes(c.get(x, y)) && c.noise(x + 90, y, 2.2, 2) > 0.74, "pMoss");
  c.seal("jungleWallDeep");

  // ---------------------------------------------------------------- anchors
  const entry = near(c, AX, 62), plaza = near(c, PX, PY + 3), causeway = near(c, AX, 40), stairFoot = near(c, AX, 31), access = near(c, AX, 26), exit = near(c, AX, 7);
  const court = near(c, 15, 39), palace = near(c, 51, 41), cenote = near(c, CXC, CYC + 5), grove = near(c, 62, 58), altarNook = near(c, 10, 58), quiet = near(c, 61, 18);
  const routes = {
    toPlaza: routeBetween(c, [entry.x, entry.y], [plaza.x, plaza.y], { wide: 2 }),
    toCauseway: routeBetween(c, [plaza.x, plaza.y], [causeway.x, causeway.y], { wide: 3 }),
    toStair: routeBetween(c, [causeway.x, causeway.y], [stairFoot.x, stairFoot.y], { wide: 3 }),
    climb: routeBetween(c, [stairFoot.x, stairFoot.y], [access.x, access.y], { wide: 3 }),
    toShrine: routeBetween(c, [access.x, access.y], [exit.x, exit.y], { wide: 3 }),
    toCourt: routeBetween(c, [causeway.x, causeway.y], [court.x, court.y], { wide: 3 }),
    toPalace: routeBetween(c, [causeway.x, causeway.y], [palace.x, palace.y], { wide: 2 }),
    toCenote: routeBetween(c, [court.x, court.y], [cenote.x, cenote.y], { wide: 2 }),
    toGrove: routeBetween(c, [plaza.x, plaza.y], [grove.x, grove.y], { wide: 2 }),
    toNook: routeBetween(c, [plaza.x, plaza.y], [altarNook.x, altarNook.y], { wide: 2 }),
    toCrystal: routeBetween(c, [stairFoot.x, stairFoot.y], [quiet.x, quiet.y], { wide: 2 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);
  c.reserve([entry, plaza, causeway, stairFoot, access, exit, court, palace, cenote, grove, altarNook, quiet].map(point => [point.x, point.y]));

  // ---------------------------------------------------------------- landmark first
  // the summit: altar and the gold sun-stone, braziers, two guardians in moss
  placeAll(c, [["crystalGold", AX, 5], ["altarOvergrown", AX - 2, 6], ["altarGold", AX + 2, 6], ["brazierGold", AX - 3, 8], ["brazierGold", AX + 3, 8], ["guardianOvergrown", AX - 5, 9], ["guardianOvergrown", AX + 5, 9]]);
  // the tiers: guardian statues at each stair side, trees and roots
  TIERS.forEach(([x0, x1, y0, y1], i) => { placeAll(c, [["guardianOvergrown", AX - 6, y1 - 1], ["knightOvergrown", AX + 6, y1 - 1]], { snap: 1 }); });
  placeAll(c, [["giantTree", 19, 26], ["giantTreeDeep", 51, 26], ["jungleTree", 22, 20], ["jungleTreeBright", 49, 21], ["roots", 25, 15], ["roots", 47, 16], ["jungleTree", 28, 10], ["jungleTreeFlower", 44, 10], ["totemOvergrown", 31, 12], ["totemOvergrown", 41, 12]]);
  // the stelae plaza: seven stelae round the altar, giant trees at the rim
  ringPlace(c, ["steleOvergrown", "stele", "steleMoss"], PX, PY, 5.6, 7, { phase: 20 });
  placeAll(c, [["altarOvergrown", PX, PY], ["giantTree", PX - 9, PY - 3], ["giantTreeDeep", PX + 9, PY + 3], ["giantTreeDry", PX + 8, PY - 6], ["jungleTreeFlower", PX - 8, PY + 6], ["roots", PX - 3, PY + 7], ["roots", PX + 4, PY - 8]]);
  // the causeway: moss-covered guardians in pairs
  for (let y = 33; y <= 45; y += 4) placeAll(c, [["guardianMoss", AX - 3, y], ["guardianMoss", AX + 3, y]], { snap: 0 });
  // the ball court: stone hoops (the great rings), banners, benches
  placeAll(c, [["gate", 12, 37], ["gate", 18, 41], ["totemOvergrown", 5, 36], ["totemOvergrown", 5, 42], ["totemOvergrown", 25, 36], ["totemOvergrown", 25, 42], ["jungleTree", 8, 46], ["giantTree", 22, 47], ["roots", 12, 33]]);
  // the palace: jars, broken pillars, a throne under a tree
  placeAll(c, [["throne", 66, 36], ["brokenOvergrown", 48, 36], ["brokenOvergrown", 54, 36], ["columnOvergrown", 60, 36], ["amphora", 47, 45], ["jar", 52, 44], ["amphora", 57, 44], ["jungleTree", 49, 42], ["giantTree", 62, 39], ["pillarOvergrown", 45, 34], ["bench", 52, 40]]);
  // the cenote: lilies, mangroves and an old landing stage
  placeAll(c, [["mangrove", CXC - 8, CYC - 5], ["mangrove", CXC + 9, CYC + 4], ["lily", CXC + 2, CYC + 5], ["giantTreeDeep", CXC - 6, CYC + 8], ["roots", CXC + 6, CYC - 7], ["steleOvergrown", CXC, CYC + 8], ["boulderMoss", CXC - 5, CYC + 6]]);
  // the grove and the nook
  placeAll(c, [["totemOvergrown", 62, 58], ["totemOvergrown", 59, 56], ["totemOvergrown", 65, 56], ["mushroomWarm", 64, 60], ["mushroomWarm", 59, 61], ["altarOvergrown", 10, 58], ["roots", 7, 56], ["roots", 13, 60], ["ribcage", 12, 56], ["totemOvergrown", 61, 18], ["crystal", 63, 20], ["mushroom", 58, 16]]);
  // the thick jungle: giant and ordinary trees in the margins of the clearings
  c.scatter(["jungleTree", "jungleTreeBright", "jungleTreeFlower", "palm"], { region: (x, y) => c.isFloorAt(x, y) && !(x >= 28 && x <= 44 && y >= 28) && !(x >= 14 && x <= 58 && y >= 4 && y <= 30), count: 40, spacing: 3.4, removable: true });
  c.scatter(["roots", "thorns", "log", "boulderMoss"], { region: (x, y) => c.isFloorAt(x, y), count: 40, spacing: 3, removable: true });

  // ================================================================ decoration
  c.scatterDeco(["fern", "tall", "ivy", "vine", "mossPatch", "mushroomSmall", "leaves", "bramble", "wild", "flower", "tuft", "rootSprout"], { region: (x, y) => c.isFloorAt(x, y), count: 520, spacing: 1.6, allowOn: s => [c.tok("jungle"), c.tok("moss"), c.tok("mossBright"), c.tok("leaf"), c.tok("flagMoss"), c.tok("cobbleMoss")].includes(s) });
  placeDecos(c, [["goldGlyph", AX, 29], ["goldRune", AX, 31], ["goldSpark", AX - 1, 5], ["goldSpark", AX + 1, 5], ["offering", AX, 7], ["incense", AX - 1, 7], ["incense", AX + 1, 7], ["bowl", PX, PY + 1], ["offering", PX - 1, PY], ["offering", PX + 1, PY], ["tribal", PX - 3, PY + 2], ["tribal", PX + 3, PY - 2]]);
  placeDecos(c, [["lotus", CXC - 3, CYC + 4], ["waterLily", CXC + 3, CYC + 4], ["lilyPad", CXC + 4, CYC + 3], ["lilyPad", CXC - 4, CYC + 2], ["waterLily", CXC - 3, CYC - 4], ["reed", CXC + 5, CYC - 2], ["lotus", 63, 44], ["waterLily", 64, 42]]);
  c.scatterDeco(["hangingVine", "vine", "ivy"], { region: (x, y) => c.isFloorAt(x, y) && (c.isWall(c.get(x, y - 1)) || c.isWall(c.get(x - 1, y))), count: 60, spacing: 2, allowOn: s => true });

  const repair = c.ensureConnected(() => "canopy");

  // ================================================================ lights
  // shafts of yellow-green sun falling into the clearings
  for (const [x, y, r, i] of [[PX, PY, 9, 0.5], [CXC, CYC, 8, 0.5], [62, 58, 6, 0.42], [10, 58, 6, 0.42], [61, 18, 7, 0.4], [15, 39, 9, 0.42], [58, 40, 8, 0.4], [AX, 36, 8, 0.4], [AX, 24, 10, 0.4], [AX, 14, 9, 0.35]]) c.light(x + 0.5, y + 0.5, r, "#f4f0a8", i);
  // the climb warms with every tier: a gold landing light on each flight of the stair, the sun-stone the brightest of all
  for (const [y, r, i] of [[27, 6, 0.3], [21, 6, 0.38], [16, 6, 0.46], [11, 6, 0.55]]) c.light(AX + 0.5, y + 0.5, r, "#ffd890", i);
  c.light(AX + 0.5, 6.5, 8, "#ffe090", 0.8, { flicker: 0.03 });                          // the sun-stone
  c.light(63.5, 20.5, 5, "#8ae8ff", 0.5, { flicker: 0.02 });                              // crystal in the north-east clearing

  const scene = makeScene({
    id: "fm25-03-jungle-shafts",
    name: "密林の石造都市 — 木漏れ日",
    description: "Deep green humidity: the canopy swallows most of the light, a few yellow shafts fall into the clearings, the stone glows green with moss and a faint mist drifts at ground level.",
    palette: { ...BASE_PALETTE, base: "#2a4a2a", secondary: "#6a9a4a", accent: "#e8586a", surface: "#a8c890", emissive: "#f4f0a8", light: "#f4f0a8", leaf: "#4a8a3a", petal: "#e8586a" },
    theme: "core:scene-verdant-forest",
    ambientColor: "#b8d8a0",
    ambientIntensity: 0.78,
    fog: { mode: "layered-noise", color: "#bce0b0", opacity: 0.06, speed: 0.02, scale: 1.4 },
    grading: [{ type: "color-tint", color: "#90d890", strength: 0.1 }, { type: "contrast", strength: 0.12 }, { type: "light-bloom", strength: 0.3, blur: 1.8 }, { type: "vignette", strength: 0.28 }]
  });

  const review = {
    sizeTier: "L",
    spatialStructure: ["organic", "landmark-chain", "layered"],
    densityClass: "high",
    themeStatement: "密林に呑まれた石造都市。南の小道から石碑の円形広場、苔むした参道を北へ。左に球戯場、右に半ば崩れた宮殿、遥か西に聖なる泉（セノーテ）。突き当たりに蔦と巨木に覆われた五段の大ピラミッドが立ち、広い階段の頂に小さな神殿と金の太陽石。壁のような木々と木漏れ日。",
    primaryLandmark: { description: "蔦と木々に覆われた五段の大ピラミッド（南面の九マス幅の大階段、各段の苔むした石の蹴上げ、頂の小神殿と金の太陽石）", cells: [[17, 4], [55, 29]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "南の小道の起点" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "大ピラミッドの階段、下から二段目の上" },
      exit: { ...exit, passableRequired: true, note: "頂の神殿の戸口、太陽石の前" },
      exits: [],
      secondaryLandmarks: [{ id: "stelaePlaza", ...plaza, note: "石碑の円形広場" }, { id: "ballCourt", ...court, note: "I字の球戯場" }, { id: "palace", ...palace, note: "崩れた宮殿" }, { id: "cenote", ...cenote, note: "聖なる泉（セノーテ）" }, { id: "totemGrove", ...grove, note: "トーテムの森の隠れ家" }, { id: "rootAltar", ...altarNook, note: "根に絡まれた祭壇" }],
      activityZones: [{ id: "causeway", ...causeway }],
      quietZones: [{ id: "crystalClearing", ...quiet }]
    },
    requiredConnections: [["entry", "stelaePlaza"], ["stelaePlaza", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "exit"], ["stelaePlaza", "ballCourt"], ["stelaePlaza", "palace"], ["ballCourt", "cenote"], ["stelaePlaza", "totemGrove"], ["stelaePlaza", "rootAltar"]],
    protectedRoutes: [
      protectedRoute(c, { id: "trail-to-plaza", from: "entry", to: "stelaePlaza", waypoints: routes.toPlaza, purpose: "南の小道を北へ、石碑の広場へ", narrowIntent: "ジャングルの小道（意図した細さ）" }),
      protectedRoute(c, { id: "plaza-to-pyramid", from: "stelaePlaza", to: "primaryLandmarkAccess", waypoints: [...routes.toCauseway, ...routes.toStair.slice(1), ...routes.climb.slice(1)], purpose: "苔むした参道を北へ、大ピラミッドの階段を上る" }),
      protectedRoute(c, { id: "stair-to-shrine", from: "primaryLandmarkAccess", to: "exit", waypoints: routes.toShrine, purpose: "階段を頂へ、神殿の戸口へ" }),
      protectedRoute(c, { id: "causeway-to-court", from: "stelaePlaza", to: "ballCourt", waypoints: [...routes.toCauseway, ...routes.toCourt.slice(1)], purpose: "参道から西の球戯場へ" }),
      protectedRoute(c, { id: "causeway-to-palace", from: "stelaePlaza", to: "palace", waypoints: [...routes.toCauseway, ...routes.toPalace.slice(1)], purpose: "参道から東の宮殿へ" }),
      protectedRoute(c, { id: "court-to-cenote", from: "ballCourt", to: "cenote", waypoints: routes.toCenote, purpose: "球戯場から北西の泉へ" })
    ],
    visualSelfQa: SELF_QA["fm25-03"],
    intendedEnclosures: []
  };
  debugDump(c, "fm25-03");
  return { c, scene, review, repair, routes };
}

export function jungleSource() {
  const { c, scene, review } = designJungle();
  return toSource(c, {
    canonicalId: "FM25-03",
    id: "fm25-03",
    name: "密林の石造都市",
    description: "密林に呑まれた石造都市。石碑の広場と苔むした参道、球戯場と崩れた宮殿、泉を過ぎて、蔦と巨木に覆われた五段の大ピラミッドの階段を頂まで上る。",
    tags: ["fixed-map-200", "fm-25", "ancient-ruins", "jungle", "stepped-pyramid", "ball-court", "overgrown", "organic"],
    visualScene: scene.id,
    audioScene: "fantasy-ruins:audio-jungle-temple",
    package: PACKAGE,
    scene,
    review
  });
}
