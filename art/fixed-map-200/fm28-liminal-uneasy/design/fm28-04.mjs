// FM28-04 閉鎖された病院 — the waiting hall still has its numbers up, and the way straight through is taped off.
//
// Fragmented + Hub. You come in through the glass doors on the north into a waiting hall in which four rows
// of identical blue chairs face a ticket display that is showing nothing, and a reception counter nobody is behind.
// The corridor that would take you straight through the hospital is closed off with a line of barricades and amber
// hazard marks, so the building has to be crossed the long way: down a west service passage or an east one, past ward
// after identical ward (two beds, a curtain, a monitor) and the lab, radiology, pharmacy and store, to the operating
// suite at the south, where a sterilising lamp is the brightest thing in the building. Nothing is overturned or stained;
// it is a clean building that was told to stop. Green-white light, mint tile, green exit signs. Density: medium.
import { PACKAGE, Canvas, BASE_PALETTE, bandWalls, debugDump, liminalKit, makeScene, near, protectedRoute, reserveAnchors, reserveRoute, routeBetween, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 84, H = 60;

export function designHospital() {
  const c = new Canvas({ width: W, height: H, seed: 2804 });
  liminalKit(c);
  c.fillAll("wVoid");

  // ================================================================ the plan
  const HALL = [26, 4, 57, 20], CENTRE = [38, 21, 45, 45], WEST = [4, 11, 25, 16], EAST = [58, 11, 79, 16];
  const WSERV = [1, 11, 3, 52], ESERV = [80, 11, 82, 52], SOUTH_W = [1, 50, 29, 52], SOUTH_E = [54, 50, 82, 52], SURGERY = [30, 46, 53, 56];
  const checker = (rect, a, b, size = 2) => { const [x0, y0, x1, y1] = rect; c.paint((x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1, (x, y) => ((Math.floor(x / size) + Math.floor(y / size)) % 2 ? a : b)); };
  checker(HALL, "tileMint", "tileMintB", 2);
  for (const rect of [CENTRE, WEST, EAST, WSERV, ESERV, SOUTH_W, SOUTH_E]) checker(rect, "tileGreen", "tileGreenB", 2);
  checker(SURGERY, "tileWhite", "tileGrey", 2);
  // wards: six on the west, lab / radiology / pharmacy / store on the east. Each room is 6 or 10 wide, 7 or 8 high and opens onto the corridor through a four-cell gap.
  const WARDS_N = [[5, 4, 10, 10], [12, 4, 17, 10], [19, 4, 24, 10]], WARDS_S = [[5, 17, 10, 23], [12, 17, 17, 23], [19, 17, 24, 23]];
  for (const [x0, y0, x1, y1] of WARDS_N) { c.rect(x0, y0, x1, y1, "tileBlue"); c.rect(x0 + 1, y1 + 1, x0 + 4, y1 + 1, "tileBlue"); }
  for (const [x0, y0, x1, y1] of WARDS_S) { c.rect(x0, y0, x1, y1, "tileBlue"); c.rect(x0 + 1, y0 - 1, x0 + 4, y0 - 1, "tileBlue"); }
  const ROOMS_E = { lab: [60, 4, 69, 10], radiology: [71, 4, 79, 10], pharmacy: [60, 17, 69, 24], store: [71, 17, 79, 24] };
  c.rect(...ROOMS_E.lab, "tileWhite"); c.rect(...ROOMS_E.radiology, "tileGrey"); c.rect(...ROOMS_E.pharmacy, "tileWhite"); c.rect(...ROOMS_E.store, "concreteDark");
  c.rect(62, 11, 65, 11, "tileWhite"); c.rect(73, 11, 76, 11, "tileGrey"); c.rect(62, 16, 65, 16, "tileWhite"); c.rect(73, 16, 76, 16, "concreteDark");
  c.rect(62, 10, 65, 10, "tileWhite"); c.rect(73, 10, 76, 10, "tileGrey"); c.rect(62, 17, 65, 17, "tileWhite"); c.rect(73, 17, 76, 17, "concreteDark");
  c.rect(4, 11, 4, 16, "tileGreen");
  // the surgery's doors onto the two service passages
  c.rect(29, 50, 29, 52, "tileWhite"); c.rect(54, 50, 54, 52, "tileWhite");
  // painted guide lines: a green line from the entrance to the surgery along each service route, a red one along the closed corridor
  for (let y = 21; y <= 45; y++) c.set(38, y, "zoneRed"), c.set(45, y, "zoneRed");

  bandWalls(c, "wVoid", [[1.2, "wMint"], [2.3, "wPale"]], { wobble: 0, last: "wVoid" });
  // the glass front on the north wall of the hall, with a doorway
  for (let x = 26; x <= 57; x++) c.set(x, 3, x >= 38 && x <= 45 ? "wMetalLight" : "wNightGlass");
  for (let x = 28; x <= 56; x += 4) if (x < 37 || x > 46) c.set(x, 3, "wMetalLight");

  // ================================================================ landmark first: the waiting hall
  const put = (name, x, y) => c.put(name, x, y, { strict: true });
  for (const y of [9, 11, 13, 15]) for (let x = 34; x <= 52; x += 2) c.put(y % 4 === 1 ? "chairBlue" : "chairBlue", x, y, { strict: false });
  for (const x of [28, 30, 32]) put("tableLongWhite", x, 7);                  // the reception counter, nobody behind it
  put("kioskBlue", 28, 13); put("bedMedical", 55, 17);
  for (const [x, y] of [[27, 5], [56, 5], [27, 19], [56, 19]]) c.put("columnWhite", x, y, { strict: false });
  // the closed corridor: eight barricades across it
  for (let x = 38; x <= 45; x++) put("barricade", x, 33);
  for (const [x, y] of [[37, 31], [46, 31], [37, 36], [46, 36]]) c.put("barrier", x, y, { strict: false });
  // wards: two beds, a chair and a curtain each; the middle south ward is the only one with its light on
  const ward = ([x0, y0, x1, y1], north) => {
    const by = north ? y0 + 1 : y1 - 1;
    c.put("bedMedical", x0 + 1, by, { strict: false }); c.put("bedMedical", x0 + 4, by, { strict: false });
    c.put("chairGrey", x0 + 3, north ? y0 + 3 : y1 - 3, { strict: false });
    c.put("cabinet", x1, north ? y0 : y1, { strict: false });
  };
  for (const r of WARDS_N) ward(r, true);
  for (const r of WARDS_S) ward(r, false);
  // lab, radiology, pharmacy, store
  for (const x of [61, 63, 65, 67]) c.put("labBench", x, 5, { strict: false });
  c.put("cryo", 69, 5, { strict: false }); c.put("cleanLocker", 60, 9, { strict: false }); c.put("cleanLocker", 61, 9, { strict: false });
  c.put("scanner", 73, 5, { strict: false }); c.put("scanner", 77, 5, { strict: false }); c.put("bedMedical", 75, 8, { strict: false });
  for (const x of [61, 63, 65, 67]) c.put("tableLongWhite", x, 19, { strict: false });
  for (let x = 60; x <= 69; x++) c.put("door", x, 24, { strict: false });
  for (const [x, y] of [[72, 18], [74, 18], [77, 18], [73, 22], [78, 22], [75, 21]]) c.put(["pallet", "cardboard", "crate"][x % 3], x, y, { strict: false });
  // the operating suite: two tables, consoles, a bench of instruments and a wall of cleanroom lockers
  for (const x of [36, 47]) c.put("bedMedical", x, 51, { strict: false });
  for (const x of [35, 37, 46, 48]) c.put("surgeryConsole", x, 52, { strict: false });
  for (let x = 31; x <= 52; x += 3) c.put("labBench", x, 47, { strict: false });
  c.put("scanner", 41, 54, { strict: false }); c.put("scanner", 43, 54, { strict: false });
  for (const x of [31, 32, 51, 52]) c.put("cleanLocker", x, 56, { strict: false });
  // service passages: a handcart (a wheelchair) every so often, a bench at each bend
  for (const y of [20, 28, 36, 44]) { c.put("handcart", 2, y, { strict: false }); c.put("handcart", 81, y, { strict: false }); }
  c.put("benchBlue", 2, 14, { strict: false }); c.put("benchBlue", 81, 14, { strict: false });

  // ================================================================ anchors, routes
  const entry = near(c, 41, 6);
  const hallMid = near(c, 41, 18), mouth = near(c, 41, 22), tape = near(c, 41, 30), westMid = near(c, 14, 14), litWard = near(c, 15, 20), westServ = near(c, 2, 30), southWest = near(c, 14, 51), surgeryHeart = near(c, 41, 49), southEast = near(c, 68, 51), eastServ = near(c, 81, 30), eastMid = near(c, 68, 14), lab = near(c, 64, 8), pocket = near(c, 41, 40);
  const routes = {
    toHall: routeBetween(c, [entry.x, entry.y], [hallMid.x, hallMid.y], { wide: 3 }),
    toMouth: routeBetween(c, [hallMid.x, hallMid.y], [mouth.x, mouth.y], { wide: 3 }),
    toTape: routeBetween(c, [mouth.x, mouth.y], [tape.x, tape.y], { wide: 3 }),
    toWestMid: routeBetween(c, [hallMid.x, hallMid.y], [westMid.x, westMid.y], { wide: 3 }),
    toLitWard: routeBetween(c, [westMid.x, westMid.y], [litWard.x, litWard.y], { wide: 2 }),
    toWestServ: routeBetween(c, [westMid.x, westMid.y], [westServ.x, westServ.y], { wide: 2 }),
    toSouthWest: routeBetween(c, [westServ.x, westServ.y], [southWest.x, southWest.y], { wide: 2 }),
    toSurgery: routeBetween(c, [southWest.x, southWest.y], [surgeryHeart.x, surgeryHeart.y], { wide: 2 }),
    toEastMid: routeBetween(c, [hallMid.x, hallMid.y], [eastMid.x, eastMid.y], { wide: 3 }),
    toLab: routeBetween(c, [eastMid.x, eastMid.y], [lab.x, lab.y], { wide: 2 }),
    toEastServ: routeBetween(c, [eastMid.x, eastMid.y], [eastServ.x, eastServ.y], { wide: 2 }),
    toSouthEast: routeBetween(c, [eastServ.x, eastServ.y], [southEast.x, southEast.y], { wide: 2 }),
    backToSurgery: routeBetween(c, [southEast.x, southEast.y], [surgeryHeart.x, surgeryHeart.y], { wide: 2 }),
    toPocket: routeBetween(c, [surgeryHeart.x, surgeryHeart.y], [pocket.x, pocket.y], { wide: 2 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);
  reserveAnchors(c, [entry, hallMid, mouth, tape, westMid, litWard, westServ, southWest, surgeryHeart, southEast, eastServ, eastMid, lab, pocket]);
  const repair = c.ensureConnected(() => "wMint");

  // ================================================================ decoration
  const deco = (name, x, y) => c.deco(name, x, y);
  for (let x = 28; x <= 33; x++) deco(["monitorOff", "dataSheet", "cup", "bookStack", "dataSheet", "monitorOff"][x % 6], x, 8);
  for (let x = 54; x <= 56; x++) for (const y of [8, 10, 12]) deco("monitor", x, y);        // the ticket display, still on
  deco("signboardGreen", 36, 5); deco("signboardGreen", 47, 5); deco("exitSign", 41, 21); deco("exitSign", 26 + 1, 12); deco("exitSign", 56, 12);
  for (let x = 35; x <= 51; x += 4) deco("newspaper", x, 17);
  for (const [x, y] of [[30, 10], [53, 9], [31, 17], [48, 6]]) deco("plantPot", x, y);
  for (const [x, y] of [[44, 6], [60, 12], [14, 12], [66, 15]]) deco("camera", x, y);
  // the closed corridor
  for (let x = 38; x <= 45; x += 1) { deco("stripe", x, 32); deco("hazard", x, 35 - 0); }
  for (const x of [39, 42, 44]) deco("cone", x, 29);
  deco("sterilizer", 41, 28); deco("medSupplies", 40, 38); deco("rubble", 43, 42);
  // wards: a curtain, a monitor and a cup at each
  for (const r of [...WARDS_N, ...WARDS_S]) { const [x0, y0, x1, y1] = r; deco("tornDrape", x0 + 2, (y0 + y1) / 2 | 0); deco("monitor", x0 + 2, y1 === 10 || y1 === 23 ? y1 - 1 : y0 + 1); deco("medSupplies", x0 + 5, (y0 + y1) / 2 | 0); }
  for (const x of [8, 15, 22]) { deco("exitSign", x, 12); deco("signboardGreen", x, 15); }
  for (let x = 6; x <= 24; x += 6) { deco("newspaper", x, 13); }
  // lab, radiology, pharmacy, store
  for (const x of [62, 64, 66, 68]) deco(["petri", "dataSheet", "sterilizer", "monitor"].map(n => n === "petri" ? "dataSheet" : n)[x % 4], x, 6);
  deco("monitor", 74, 6); deco("holoScreen", 78, 6); deco("hazard", 72, 9); deco("dataSheet", 76, 9);
  for (const x of [61, 63, 65, 67]) deco(["medSupplies", "bottle", "dataSheet", "medSupplies"][x % 4], x, 20);
  for (const [x, y] of [[72, 20], [76, 23], [74, 19], [78, 20]]) deco(["cardboard", "trashBag", "rubble", "cardboard"][x % 4], x, y);
  // surgery
  for (const x of [34, 39, 44, 49]) deco("sterilizer", x, 50);
  for (const x of [33, 38, 45, 50]) deco("medSupplies", x, 53);
  deco("hazard", 41, 48); deco("hazard", 42, 48); deco("monitor", 35, 54); deco("monitor", 49, 54); deco("exitSign", 29 + 1, 49); deco("exitSign", 53 - 1, 49);
  // service passages: guide stripes, a sign at each corner, a stray glove (a newspaper) and a pair of cones
  for (const y of [14, 24, 32, 40, 48]) { deco("arrowYellow", 1, y); deco("arrowYellow", 82, y); }
  for (const [x, y] of [[2, 51], [81, 51], [10, 51], [72, 51], [20, 51], [60, 51]]) deco(x % 2 ? "cone" : "trashBag", x, y);
  deco("exitSign", 3, 12); deco("exitSign", 80, 12); deco("exitSign", 3, 52 - 0); deco("exitSign", 80, 52);
  deco("glassShards", 41, 44); deco("cableBundle", 40, 41);

  // ================================================================ lights: green-white tubes, two dead in the hall, one lit ward, one amber warning
  c.light(36.5, 12.5, 9, "#d8fff0", 0.5); c.light(46.5, 12.5, 9, "#d8fff0", 0.5);
  c.light(41.5, 6, 6, "#e8fff6", 0.4);
  c.light(41.5, 24.5, 6, "#d8fff0", 0.42);
  c.light(41.5, 30.5, 7, "#ffb040", 0.5, { flicker: 0.1 });                   // the amber warning beacon at the barricade
  c.light(41.5, 38.5, 6, "#cfe8e0", 0.28);
  for (const x of [8, 18]) c.light(x + 0.5, 13.5, 7, "#d8fff0", 0.38);
  for (const x of [64, 74]) c.light(x + 0.5, 13.5, 7, "#d8fff0", 0.38);
  c.light(15.5, 20.5, 7, "#fff4d8", 0.55);                                      // the one ward with its light on
  for (const [x, y] of [[8, 7], [21, 7], [8, 20], [21, 20]]) c.light(x + 0.5, y + 0.5, 4, "#9ab0b0", 0.14);
  c.light(64.5, 7.5, 7, "#c0e8ff", 0.42); c.light(75.5, 7.5, 7, "#b0d0ff", 0.4); c.light(64.5, 20.5, 7, "#e8fff0", 0.4);
  for (let y = 20; y <= 50; y += 10) { c.light(2.5, y + 0.5, 6, "#d0f0e0", 0.34); c.light(81.5, y + 0.5, 6, "#d0f0e0", 0.34); }
  c.light(41.5, 50.5, 12, "#aeeeff", 0.66);                                    // the sterilising lamp: the brightest thing in the building
  c.light(41.5, 50.5, 5, "#e8fbff", 0.5);
  for (const x of [14, 68]) c.light(x + 0.5, 51.5, 7, "#d0f0e0", 0.34);

  const scene = makeScene({
    id: "fm28-04-told-to-stop",
    name: "閉鎖された病院 — 止められた建物",
    description: "Green-white tubes over mint tile, a waiting hall with its ticket display still lit, a corridor taped off with amber warnings, and a sterilising lamp burning in a clean operating suite.",
    theme: "core:scene-laboratory-facility",
    palette: { ...BASE_PALETTE, base: "#4a6a60", secondary: "#a8d0c4", accent: "#aeeeff", emissive: "#e8fff6", surface: "#d8efe8", light: "#e8fff6" },
    ambientColor: "#b0c8c4",
    ambientIntensity: 0.36,
    fog: { mode: "layered-noise", color: "#d8efe8", opacity: 0.035, speed: 0.015, scale: 3 },
    grading: [{ type: "color-tint", color: "#c8ffe8", strength: 0.07 }, { type: "contrast", strength: 0.1 }, { type: "vignette", strength: 0.3 }]
  });

  const review = {
    sizeTier: "L",
    spatialStructure: ["fragmented", "hub", "corridor"],
    densityClass: "medium",
    themeStatement: "閉鎖された病院。北のガラスの扉から入ると、同じ青い椅子が四列に並ぶ待合ホール。順番表は点いたまま何も表示せず、受付には誰もいない。病院を真っ直ぐ貫く廊下はバリケードと琥珀色の警告で塞がれ、建物は西か東のサービス通路を回って渡るしかない。二つのベッドとカーテンとモニターの同じ病室が続き、検査室、放射線室、薬局、倉庫を経て、南の手術室に出る。そこでは殺菌灯が建物でいちばん明るい。倒れたものも汚れもなく、ただ清潔なまま止められた建物。",
    primaryLandmark: { description: "待合ホール：同じ青い椅子が四列に並んで点いたままの順番表に向き、誰もいない受付カウンターがある。手前に塞がれた廊下のバリケードの列", cells: [[26, 4], [57, 20]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "北のガラスの扉（開始地点）" },
      primaryLandmarkAccess: { ...hallMid, passableRequired: true, note: "待合ホールの椅子の列の南" },
      exits: [],
      secondaryLandmarks: [{ id: "closed-corridor", ...tape, note: "バリケードで塞がれた貫通廊下の北側" }, { id: "west-wards", ...westMid, note: "西の病棟廊下" }, { id: "lit-ward", ...litWard, note: "灯りの点いた唯一の病室" }, { id: "west-service", ...westServ, note: "西のサービス通路" }, { id: "south-west", ...southWest, note: "南西の通路" }, { id: "operating-suite", ...surgeryHeart, note: "殺菌灯の光る手術室" }, { id: "south-east", ...southEast, note: "南東の通路" }, { id: "east-service", ...eastServ, note: "東のサービス通路" }, { id: "east-wing", ...eastMid, note: "東の廊下" }, { id: "lab", ...lab, note: "検査室" }, { id: "sealed-pocket", ...pocket, note: "手術室側から入れる塞がれた廊下の南半分" }],
      activityZones: [{ id: "waiting-hall", ...hallMid }],
      quietZones: [{ id: "lit-ward-quiet", ...litWard }]
    },
    requiredConnections: [["entry", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "closed-corridor"], ["primaryLandmarkAccess", "west-wards"], ["west-wards", "lit-ward"], ["west-wards", "west-service"], ["west-service", "south-west"], ["south-west", "operating-suite"], ["primaryLandmarkAccess", "east-wing"], ["east-wing", "lab"], ["east-wing", "east-service"], ["east-service", "south-east"], ["south-east", "operating-suite"], ["operating-suite", "sealed-pocket"]],
    protectedRoutes: [
      protectedRoute(c, { id: "entry-to-hall", from: "entry", to: "primaryLandmarkAccess", waypoints: routes.toHall, purpose: "ガラスの扉から待合ホールへ" }),
      protectedRoute(c, { id: "hall-to-corridor", from: "primaryLandmarkAccess", to: "closed-corridor", waypoints: [...routes.toMouth, ...routes.toTape.slice(1)], purpose: "貫通廊下のバリケードの前まで" }),
      protectedRoute(c, { id: "hall-to-west", from: "primaryLandmarkAccess", to: "west-wards", waypoints: routes.toWestMid, purpose: "西の病棟廊下へ" }),
      protectedRoute(c, { id: "west-to-lit-ward", from: "west-wards", to: "lit-ward", waypoints: routes.toLitWard, purpose: "灯りの点いた病室へ", narrowIntent: "病室の入口" }),
      protectedRoute(c, { id: "west-to-service", from: "west-wards", to: "west-service", waypoints: routes.toWestServ, purpose: "西のサービス通路へ", narrowIntent: "三マス幅のサービス通路" }),
      protectedRoute(c, { id: "service-to-south-west", from: "west-service", to: "south-west", waypoints: routes.toSouthWest, purpose: "南西の通路へ", narrowIntent: "三マス幅のサービス通路" }),
      protectedRoute(c, { id: "south-west-to-suite", from: "south-west", to: "operating-suite", waypoints: routes.toSurgery, purpose: "手術室へ", narrowIntent: "手術室の扉" }),
      protectedRoute(c, { id: "hall-to-east", from: "primaryLandmarkAccess", to: "east-wing", waypoints: routes.toEastMid, purpose: "東の廊下へ" }),
      protectedRoute(c, { id: "east-to-lab", from: "east-wing", to: "lab", waypoints: routes.toLab, purpose: "検査室へ", narrowIntent: "検査室の入口" }),
      protectedRoute(c, { id: "east-to-service", from: "east-wing", to: "east-service", waypoints: routes.toEastServ, purpose: "東のサービス通路へ", narrowIntent: "三マス幅のサービス通路" }),
      protectedRoute(c, { id: "service-to-south-east", from: "east-service", to: "south-east", waypoints: routes.toSouthEast, purpose: "南東の通路へ", narrowIntent: "三マス幅のサービス通路" }),
      protectedRoute(c, { id: "south-east-to-suite", from: "south-east", to: "operating-suite", waypoints: routes.backToSurgery, purpose: "手術室へ（輪）", narrowIntent: "手術室の扉" }),
      protectedRoute(c, { id: "suite-to-pocket", from: "operating-suite", to: "sealed-pocket", waypoints: routes.toPocket, purpose: "手術室から塞がれた廊下の南半分へ" })
    ],
    visualSelfQa: SELF_QA["fm28-04"],
    intendedEnclosures: []
  };
  debugDump(c, "fm28-04");
  return { c, scene, review, repair, routes, entry };
}

export function hospitalSource() {
  const { c, scene, review, entry } = designHospital();
  return toSource(c, {
    canonicalId: "FM28-04",
    id: "fm28-04",
    name: "閉鎖された病院",
    description: "順番表の点いたままの待合ホール、バリケードで塞がれた廊下、同じ病室の列。清潔なまま止められた建物の南で、殺菌灯だけが光っている。",
    tags: ["fixed-map-200", "fm-28", "liminal", "hospital", "closed", "ward", "barricade"],
    visualScene: scene.id,
    package: PACKAGE,
    scene,
    review,
    spawn: entry
  });
}
