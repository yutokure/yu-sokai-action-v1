// FM27-08 逆さまの都市 — a city and its reflection, meeting tip to tip along a mirror boulevard.
//
// The lower half is a sunset city: cream, peach and butter façades, terracotta roofs, warm windows. The
// upper half is the same city turned upside down and left out in the night: navy, teal and violet façades,
// cyan windows, lamps and cones hanging the other way up. Between them runs a silver boulevard that is
// really a seam: every north-south street crosses it unbroken, so the player can walk out of the dusk
// city and into the inverted one without noticing. In the middle of the seam a gold tower rises from the
// south and a teal tower hangs from the north; their tips meet at one glowing cell - the Primary Landmark
// (an hourglass of towers). The two halves are *almost* identical: a building missing here, a window row
// added there, a street laid out one block off. Symmetry + Axis + Layered; high density; the largest place.
import { PACKAGE, Canvas, BASE_PALETTE, dreamKit, makeScene, near, placeAll, placeDecos, protectedRoute, reserveRoute, routeBetween, tint, hash2, debugDump, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 100, H = 76;
const SNOW = "surface-snow-as-wall";
const lowerY = d => 38 + d, upperY = d => 37 - d;

export function designUpsideDownCity() {
  const c = new Canvas({ width: W, height: H, seed: 2708 });
  const K = dreamKit(c);
  const o = (...a) => K.o(...a), D = (...a) => K.d(...a);

  const mk = (name, color, s = 0.8, v = 1.2) => K.sw(name, SNOW, tint(color, s, v));
  const T = {
    lower: {
      roof: [mk("lr0", "#d8745a"), mk("lr1", "#e89a8a"), mk("lr2", "#a07888")], roofHi: [mk("lrh0", "#f09a80", 0.7, 1.3), mk("lrh1", "#f8bcae", 0.6, 1.35), mk("lrh2", "#c4a0b0", 0.5, 1.3)],
      face: [mk("lf0", "#f8e4c0", 0.55, 1.35), mk("lf1", "#f4c4a0", 0.6, 1.3), mk("lf2", "#fae8a0", 0.6, 1.35), mk("lf3", "#ecb8a8", 0.6, 1.3)],
      winLit: mk("lwl", "#ffcc60", 0.9, 1.6), winAlt: mk("lwa", "#ffb070", 0.9, 1.5), winDim: mk("lwd", "#b09484", 0.5, 1.0), door: mk("ld", "#8a4a3a", 0.8, 1.0), sign: mk("ls", "#e8505a", 0.9, 1.4), base: mk("lb", "#c8a890", 0.5, 1.1),
      edge: mk("le", "#8a6a70", 0.5, 0.9), voidT: mk("lv", "#5a3a48", 0.5, 0.6)
    },
    upper: {
      roof: [mk("ur0", "#206070", 0.85, 1.1), mk("ur1", "#3a3a8a", 0.8, 1.1), mk("ur2", "#5a2a70", 0.75, 1.1)], roofHi: [mk("urh0", "#40a0b0", 0.7, 1.25), mk("urh1", "#6a6ac0", 0.6, 1.3), mk("urh2", "#9060b0", 0.6, 1.3)],
      face: [mk("uf0", "#1c2a5a", 0.8, 0.95), mk("uf1", "#1a4a5a", 0.8, 1.0), mk("uf2", "#2c2468", 0.8, 1.0), mk("uf3", "#182244", 0.8, 0.9)],
      winLit: mk("uwl", "#60e8ff", 0.85, 1.7), winAlt: mk("uwa", "#a0b8ff", 0.8, 1.6), winDim: mk("uwd", "#2a3a5a", 0.6, 0.9), door: mk("ud", "#88e0ff", 0.7, 1.5), sign: mk("us", "#b070ff", 0.9, 1.4), base: mk("ub", "#3a3a68", 0.6, 0.95),
      edge: mk("ue", "#1c1c44", 0.6, 0.8), voidT: mk("uv", "#0c1030", 0.6, 0.5)
    }
  };
  // streets, sidewalks, the seam
  const street = { lower: K.sf("streetL", "surface-asphalt", tint("#b0a0a8", 0.4, 1.3)), upper: K.sf("streetU", "surface-asphalt", tint("#4a4a80", 0.5, 1.1)) };
  const streetB = { lower: K.sf("streetLB", "surface-asphalt", tint("#a09098", 0.4, 1.25)), upper: K.sf("streetUB", "surface-asphalt", tint("#3e3e70", 0.5, 1.05)) };
  const walk = { lower: K.sf("walkL", "surface-concrete", tint("#e8d4c0", 0.4, 1.35)), upper: K.sf("walkU", "surface-concrete", tint("#6a6ab0", 0.5, 1.1)) };
  const line = { lower: K.sf("lineL", "surface-concrete", tint("#fff4d0", 0.5, 1.5)), upper: K.sf("lineU", "surface-concrete", tint("#a0e8ff", 0.5, 1.5)) };
  const seamS = K.cf("shattered-plane", "milk"), seamN = K.cf("shattered-plane", "sky");
  const seamLine = K.cf("dream-ripple", "glow");
  const plazaS = K.sf("plazaS", "surface-polished-stone", tint("#f8e8dc", 0.4, 1.5)), plazaN = K.sf("plazaN", "surface-polished-stone", tint("#b0d4f0", 0.5, 1.4));
  const contactFloor = K.cf("singularity-orbit", "gold");
  const towerGold = [mk("tg0", "#e8b848", 0.85, 1.3), mk("tg1", "#f8d878", 0.7, 1.45), mk("tg2", "#b88a28", 0.85, 1.05)];
  const towerTeal = [mk("tt0", "#38b0b8", 0.8, 1.2), mk("tt1", "#78e0e0", 0.65, 1.4), mk("tt2", "#1c7a88", 0.85, 1.0)];
  const towerWinS = mk("tws", "#fff2b0", 0.8, 1.9), towerWinN = mk("twn", "#c0fcff", 0.7, 1.9);

  // ================================================================ terrain
  c.paint((x, y) => y >= 38, (x, y) => (c.noise(x, y, 4, 2) > 0.5 ? T.lower.voidT : T.lower.edge));
  c.paint((x, y) => y < 38, (x, y) => (c.noise(x, y, 4, 2) > 0.5 ? T.upper.voidT : T.upper.edge));
  const Y = (half, d) => (half === "lower" ? lowerY(d) : upperY(d));
  const blocksX = [[4, 17], [23, 43], [56, 76], [82, 95]];
  const streetsX = [[18, 22], [44, 55], [77, 81]];
  const rowsD = [[4, 16], [21, 33]];
  const crossD = [[17, 20]];
  const buildings = [];
  for (const half of ["lower", "upper"]) {
    const th = T[half];
    // streets: all of the blocks' gaps
    for (const [x0, x1] of streetsX) for (let d = 4; d <= 34; d++) for (let x = x0; x <= x1; x++) c.set(x, Y(half, d), ((x + d) % 2 ? street[half] : streetB[half]));
    for (const [d0, d1] of crossD) for (let d = d0; d <= d1; d++) for (let x = 3; x <= 96; x++) c.set(x, Y(half, d), ((x + d) % 2 ? street[half] : streetB[half]));
    // sidewalk edges along every street and cross street
    for (const [x0, x1] of streetsX) for (let d = 4; d <= 34; d++) { c.set(x0, Y(half, d), walk[half]); c.set(x1, Y(half, d), walk[half]); }
    for (const [d0, d1] of crossD) for (let x = 3; x <= 96; x++) { if (!streetsX.some(([a, b]) => x >= a && x <= b)) { c.set(x, Y(half, d0), walk[half]); c.set(x, Y(half, d1), walk[half]); } }
    // dashed centre lines
    for (const [x0, x1] of streetsX) { const m = Math.floor((x0 + x1) / 2); for (let d = 6; d <= 33; d += 3) if (!(d >= 16 && d <= 21)) c.set(m, Y(half, d), line[half]); }
    for (let x = 6; x <= 94; x += 4) if (!streetsX.some(([a, b]) => x >= a - 1 && x <= b + 1)) c.set(x, Y(half, 18), line[half]);
    // buildings
    let seed = half === "lower" ? 101 : 202;
    for (const [bx0, bx1] of blocksX) for (const [d0, d1] of rowsD) {
      let x = bx0;
      while (x <= bx1) {
        seed++;
        let w = 6 + Math.floor(hash2(x, d0, seed) * 4);
        if (bx1 - (x + w) < 4) w = bx1 - x + 1;
        const style = Math.floor(hash2(x, d0, seed + 5) * 3), faceStyle = Math.floor(hash2(x, d0, seed + 9) * 4);
        const skip = half === "upper" && ((bx0 === 23 && d0 === 21 && x > 30 && x < 38) || (bx0 === 56 && d0 === 4 && x > 62 && x < 70)); // a building the other city has and this one has not
        const depth = d1 - d0 + 1, roofRows = Math.round(depth * 0.5);
        if (!skip) {
          for (let dd = 0; dd < depth; dd++) for (let xx = x; xx < x + w; xx++) {
            let tok;
            if (dd < roofRows) tok = (dd === Math.floor(roofRows / 2)) ? th.roofHi[style] : th.roof[style];
            else {
              const fr = dd - roofRows;
              const winRow = fr % 2 === 1 && fr < depth - roofRows - 1;
              const winCol = (xx - x) % 2 === 1 && xx > x && xx < x + w - 1;
              if (winRow && winCol) tok = hash2(xx, dd, seed + 3) < (half === "lower" ? 0.7 : 0.55) ? (hash2(xx, dd, seed + 4) < 0.3 ? th.winAlt : th.winLit) : th.winDim;
              else if (fr === depth - roofRows - 1 && xx === x + Math.floor(w / 2)) tok = th.door;
              else if (fr === depth - roofRows - 1 && (xx - x) % 3 === 0) tok = th.sign;
              else tok = th.face[faceStyle];
            }
            c.set(xx, Y(half, d0 + dd), tok);
          }
          buildings.push({ half, x, w, d0, d1 });
        } else {
          // a vacant lot: street surface and a lamp
          for (let dd = 0; dd < depth; dd++) for (let xx = x; xx < x + w; xx++) c.set(xx, Y(half, d0 + dd), walk[half]);
        }
        x += w + 1;
      }
    }
  }
  // the seam: the boulevard (d 0..3 on both sides) and the plaza
  for (let d = 0; d <= 3; d++) for (let x = 2; x <= 97; x++) { c.set(x, lowerY(d), ((x + d) % 2 ? seamS : plazaS)); c.set(x, upperY(d), ((x + d) % 2 ? seamN : plazaN)); }
  for (let x = 2; x <= 97; x++) { c.set(x, 38, seamLine); c.set(x, 37, seamLine); }
  // street continuity: streets run into the seam; blocks' edges frame it (nothing to add)
  // the plaza disc round the contact point
  c.disc(50, 38, 8.5, plazaS); c.paint((x, y) => y < 38 && (x + 0.5 - 50) ** 2 + (y + 0.5 - 38) ** 2 <= 8.5 ** 2, plazaN);
  for (let x = 41; x <= 58; x++) { c.set(x, 38, seamLine); c.set(x, 37, seamLine); }
  // ---- the hourglass: two towers meeting tip to tip at (49..50, 37..38)
  const tower = (half, tones, win) => {
    const sign = half === "lower" ? 1 : -1;
    for (let d = 1; d <= 14; d++) {
      const hw = 0.9 + (d - 1) * 0.23;                    // half width grows from the tip
      const y = Y(half, d);
      for (let x = Math.floor(49.5 - hw); x <= Math.ceil(49.5 + hw); x++) {
        const edge = Math.abs(x + 0.5 - 50) >= hw - 0.7;
        c.set(x, y, edge ? tones[2] : (d % 4 === 0 ? tones[1] : (d % 2 === 0 && Math.abs(x + 0.5 - 50) < hw - 1.5 && (x % 2 === 0) ? win : tones[0])));
      }
    }
    // a lit door at the base
    const baseY = Y(half, 14);
    c.set(49, baseY, win); c.set(50, baseY, win);
  };
  tower("lower", towerGold, towerWinS); tower("upper", towerTeal, towerWinN);
  // the contact: a glowing 2x2 of floor where the tips meet, the only cells that are not tower
  for (const [x, y] of [[49, 37], [50, 37], [49, 38], [50, 38]]) c.set(x, y, contactFloor);
  c.rect(1, 1, 98, 1, T.upper.voidT); c.rect(1, 74, 98, 74, T.lower.voidT);
  c.seal(T.upper.voidT);

  // ================================================================ anchors, routes
  const entry = { x: 50, y: 69 };
  const access = near(c, 50, 38);
  const crossS = near(c, 50, 40);
  const westStreet = near(c, 20, 55), eastStreet = near(c, 79, 55), westUp = near(c, 20, 20), eastUp = near(c, 79, 20), upEntry = near(c, 50, 6);
  const lowerPlaza = near(c, 38, 44), upperPlaza = near(c, 62, 31);
  const routes = {
    toCentre: routeBetween(c, [entry.x, entry.y], [access.x, access.y], { wide: 2 }),
    toWest: routeBetween(c, [entry.x, entry.y], [westStreet.x, westStreet.y], { wide: 2 }),
    toEast: routeBetween(c, [entry.x, entry.y], [eastStreet.x, eastStreet.y], { wide: 2 }),
    crossWest: routeBetween(c, [westStreet.x, westStreet.y], [westUp.x, westUp.y], { wide: 2 }),
    crossEast: routeBetween(c, [eastStreet.x, eastStreet.y], [eastUp.x, eastUp.y], { wide: 2 }),
    toUpper: routeBetween(c, [access.x, access.y], [upEntry.x, upEntry.y], { wide: 2 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);
  c.reserve([entry, access, crossS, westStreet, eastStreet, westUp, eastUp, upEntry, lowerPlaza, upperPlaza].flatMap(a => [[a.x, a.y], [a.x + 1, a.y], [a.x - 1, a.y], [a.x, a.y + 1], [a.x, a.y - 1]]));
  for (const [x0, x1] of streetsX) c.reserveRect(x0 + 1, 4, x1 - 1, H - 5);
  c.reserveRect(3, 38 - 4, 96, 38 + 3);

  // ================================================================ street life, mirrored
  const rows = [];
  const place = list => placeAll(c, list);
  for (const half of ["lower", "upper"]) {
    const flip = half === "upper";
    const o180 = flip ? 180 : 0;
    const tone = flip ? "sky" : "peach";
    // lamps on the sidewalks every 6 cells down every street, hanging the other way up in the north
    for (const [x0, x1] of streetsX) for (let d = 6; d <= 33; d += 6) { if (d >= 16 && d <= 21) continue; rows.push([D("street-lamp", flip ? "aqua" : "gold", { orientation: o180 }), x0, Y(half, d)], [D("street-lamp", flip ? "aqua" : "gold", { orientation: o180 }), x1, Y(half, d)]); }
    // furniture: benches, kiosks, shelters, bins at the ends of blocks; cones and hydrants in the cross street
    for (const [x0, x1] of streetsX.slice(0, 1).concat(streetsX.slice(2))) { place([[o("park-bench", flip ? "teal" : "wood"), x0 + 1, Y(half, 9)], [o("vending-machine", flip ? "aqua" : "rose"), x1 - 1, Y(half, 13)], [o("dumpster", flip ? "indigo" : "steel"), x0 + 1, Y(half, 27)], [o("traffic-barrier", flip ? "teal" : "coral"), x1 - 1, Y(half, 31)]]); }
    place([[o("bus-shelter", tone), 24, Y(half, 18)], [o("street-kiosk", flip ? "lilac" : "gold"), 68, Y(half, 19)], [o("hedge-block", "meadow"), 36, Y(half, 17)], [o("hedge-block", "meadow"), 37, Y(half, 17)], [o("hedge-block", "meadow"), 8, Y(half, 20)], [o("hedge-block", "meadow"), 9, Y(half, 20)], [o("hedge-block", "meadow"), 88, Y(half, 17)], [o("park-bench", flip ? "teal" : "wood"), 60, Y(half, 20)], [o("hedge-block", "meadow"), 61, Y(half, 17)]]);
    for (const x of [10, 30, 62, 88]) rows.push([D(flip ? "fire-hydrant" : "traffic-cone", flip ? "aqua" : "coral", { orientation: o180 }), x, Y(half, 19)]);
    for (let x = 8; x <= 92; x += 12) rows.push([D("mailbox", flip ? "indigo" : "coral", { orientation: o180 }), x, Y(half, 20)], [D(flip ? "newspaper" : "trash-bag", "paper", { orientation: o180 }), x + 4, Y(half, 17)]);
    for (const [x, d] of [[20, 10], [20, 28], [79, 12], [79, 30], [46, 24], [53, 10]]) rows.push([D("manhole-cover", "steel"), x, Y(half, d)], [D("drain-grate", "steel"), x + 1, Y(half, d + 1)]);
    // leaves, cards and cranes falling the "wrong" way: up in the lower city, down in the upper
    for (const [x, d] of [[19, 8], [21, 14], [78, 9], [80, 25], [46, 30], [53, 7], [48, 26], [51, 12]]) rows.push([D(flip ? "floating-card" : "leaf-litter", flip ? "aqua" : "gold"), x, Y(half, d)]);
    for (const [x, d] of [[47, 24], [52, 28], [20, 18]]) rows.push([D("paper-crane", "milk", { orientation: o180 }), x, Y(half, d)]);
    for (const [x, d] of [[44, 12], [55, 12], [44, 22], [55, 22], [44, 30], [55, 30]]) rows.push([D("planter-box", "meadow"), x, Y(half, d)], [D("poster", flip ? "candy" : "paper", { orientation: o180 }), x + (x < 50 ? 1 : -1), Y(half, d)]);
  }
  // the tower plaza: a ring of lanterns, the seam's stars
  for (let a = 0; a < 16; a++) { const ang = (a / 16) * Math.PI * 2; const x = Math.round(50 + Math.cos(ang) * 7.4), y = Math.round(38 + Math.sin(ang) * 7.4); place([[o(y >= 38 ? "stone-lantern" : "stone-lantern", y >= 38 ? "gold" : "aqua"), x, y]]); }
  for (let x = 4; x <= 95; x += 6) if (x < 41 || x > 58) rows.push([D("stardust", "glow"), x, 38], [D("dream-star", "gold"), x + 2, 37]);
  rows.push([D("concentric-mark", "gold"), 49, 40], [D("concentric-mark", "aqua"), 50, 35], [D("spiral-mark", "gold"), 48, 38], [D("spiral-mark", "aqua"), 51, 37]);
  c.ensureConnected(() => T.lower.edge);
  placeDecos(c, rows);

  // ---- lights: dusk gold in the south, cyan in the north, the contact point blazing
  for (const half of ["lower", "upper"]) {
    const warm = half === "lower";
    for (const b of buildings.filter(b => b.half === half)) c.light(b.x + b.w / 2, Y(half, b.d1 - 3) + 0.5, 4.6, warm ? "#ffd088" : "#78e0ff", 0.45);
    for (const [x0, x1] of streetsX) for (let d = 6; d <= 33; d += 6) { if (d >= 16 && d <= 21) continue; c.light(x0 + 0.5, Y(half, d) + 0.5, 3.4, warm ? "#ffe0a0" : "#a0f0ff", 0.4); }
  }
  c.light(50, 38, 16, "#fff4d0", 0.7); c.light(50, 38, 7, "#ffffff", 0.9); c.light(50, 48, 11, "#ffd070", 0.55); c.light(50, 28, 11, "#78e8f0", 0.55);
  debugDump(c, "fm27-08");

  const scene = makeScene({
    id: "fm27-08-seam-light", name: "逆さまの都市 — 夕暮れと夜の継ぎ目",
    description: "Warm dusk in the south, cold cyan night in the north, white at the seam.",
    theme: "core:scene-dream-festival",
    palette: { ...BASE_PALETTE, base: "#3a2a4a", secondary: "#6a5a9a", accent: "#ffd070", light: "#fff4d0", emissive: "#ffffff", outline: "#0c0a1c" },
    ambientColor: "#b8a8d8", ambientIntensity: 0.6,
    fog: { mode: "vignette-fog", color: "#7a6aa8", opacity: 0.12, speed: 0.03, scale: 3 },
    grading: [{ type: "contrast", strength: 0.08 }, { type: "light-bloom", strength: 0.55, blur: 1.7 }, { type: "vignette", strength: 0.3 }, { type: "film-grain", strength: 0.06 }]
  });
  const review = {
    sizeTier: "M", spatialStructure: ["symmetry", "axis", "layered", "landmark-chain"], densityClass: "high",
    themeStatement: "夕暮れの都市と、その上下を逆さにして夜に置いた都市が、銀色の大通り（継ぎ目）で出会う。南北の通りは継ぎ目を途切れずに横切り、夕暮れの街を歩いていたはずが逆さの街に入っている。継ぎ目の中央で、南から立つ金の塔と北から垂れる青緑の塔が先端を合わせ、砂時計の形をつくる。二つの街はほぼ同じだが、建物が一つ欠け、街が一区画ずれている。",
    primaryLandmark: { description: "継ぎ目の中央で先端を合わせる金の塔（南）と青緑の塔（北）の砂時計（接点の光る床）", cells: [[45, 24], [54, 52]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "夕暮れの都市の中央の大通りの南端（authored spawn）" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "二つの塔が接する光る床" },
      exit: { ...upEntry, passableRequired: true, note: "逆さの都市の中央の大通りの北端" },
      exits: [],
      secondaryLandmarks: [{ id: "westStreetSouth", ...westStreet, note: "西の通り（夕暮れ側）" }, { id: "eastStreetSouth", ...eastStreet, note: "東の通り（夕暮れ側）" }, { id: "westStreetNorth", ...westUp, note: "西の通り（逆さの側）" }, { id: "eastStreetNorth", ...eastUp, note: "東の通り（逆さの側）" }, { id: "lowerPlaza", ...lowerPlaza, note: "夕暮れ側の広場の縁" }, { id: "upperPlaza", ...upperPlaza, note: "逆さの側の広場の縁" }],
      activityZones: [{ id: "seam", ...near(c, 30, 38) }],
      quietZones: [{ id: "farNorth", ...near(c, 20, 6) }]
    },
    requiredConnections: [["entry", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "exit"], ["entry", "westStreetSouth"], ["entry", "eastStreetSouth"], ["westStreetSouth", "westStreetNorth"], ["eastStreetSouth", "eastStreetNorth"], ["lowerPlaza", "upperPlaza"]],
    protectedRoutes: [
      protectedRoute(c, { id: "avenue-to-contact", from: "entry", to: "primaryLandmarkAccess", waypoints: routes.toCentre, purpose: "中央の大通りを北へ、塔の先端の接点へ" }),
      protectedRoute(c, { id: "contact-to-inverted-avenue", from: "primaryLandmarkAccess", to: "exit", waypoints: routes.toUpper, purpose: "接点から逆さの都市の大通りを北端へ" }),
      protectedRoute(c, { id: "to-west-street", from: "entry", to: "westStreetSouth", waypoints: routes.toWest, purpose: "西の通りへ" }),
      protectedRoute(c, { id: "to-east-street", from: "entry", to: "eastStreetSouth", waypoints: routes.toEast, purpose: "東の通りへ" }),
      protectedRoute(c, { id: "west-street-through-the-seam", from: "westStreetSouth", to: "westStreetNorth", waypoints: routes.crossWest, purpose: "西の通りで継ぎ目を渡り逆さの街へ" }),
      protectedRoute(c, { id: "east-street-through-the-seam", from: "eastStreetSouth", to: "eastStreetNorth", waypoints: routes.crossEast, purpose: "東の通りで継ぎ目を渡り逆さの街へ" })
    ],
    visualSelfQa: SELF_QA["fm27-08"],
    intendedEnclosures: []
  };
  return { c, K, scene, review, entry, routes, buildings };
}

export function upsideDownCitySource() {
  const { c, scene, review, entry } = designUpsideDownCity();
  return toSource(c, {
    canonicalId: "FM27-08", id: "fm27-08", name: "逆さまの都市",
    description: "夕暮れの都市と、その逆さまの夜の都市が銀の継ぎ目で出会う。中央で先端を合わせる金と青緑の二つの塔。",
    tags: ["fixed-map-200", "fm-27", "dream", "surreal", "city", "mirror", "inverted"],
    visualScene: scene.id, package: PACKAGE, scene, review, spawn: entry
  });
}
