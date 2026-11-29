// FM27-07 巨大な時計の内部 — inside a clock the size of a cathedral, at ten past ten for ever.
//
// The only fully circular map and the only dark, warm one: a bronze casing ringed with twelve lit
// numeral windows (the dial seen from behind, light pouring in), an outer walkway of brass mosaic, and
// inside it a black shaft crossed by walkways that are the machine's own parts. The hour and minute hands
// are bridges three cells wide from the hub to the two largest gears; a pendulum rod with a golden bob
// runs south from the hub to the outer ring (the way in); two more gears hang off the ring in the south.
// At the centre the Primary Landmark: the mainspring barrel, a spiral corridor of brass wound in on
// itself round a glowing axle. Ring + Hub + Layered; dense with small mechanism, built for slow looking.
import { PACKAGE, Canvas, BASE_PALETTE, dreamKit, makeScene, near, placeAll, placeDecos, protectedRoute, reserveRoute, routeBetween, tint, hash2, debugDump, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 76, H = 76;
const CX = 38, CY = 38;               // pixel centre of the dial (cell edge between 37 and 38)
const SNOW = "surface-snow-as-wall";

const polar = (x, y) => { const dx = x + 0.5 - CX, dy = y + 0.5 - CY; return { r: Math.hypot(dx, dy), th: Math.atan2(dy, dx), dx, dy }; };

export function designClockInside() {
  const c = new Canvas({ width: W, height: H, seed: 2707 });
  const K = dreamKit(c);
  const o = (...a) => K.o(...a), D = (...a) => K.d(...a);

  // ---- the shaft: warm black with a little noise
  const shaft = K.sw("shaft", SNOW, tint("#120c08", 0.5, 0.3));
  const shaftB = K.sw("shaftB", SNOW, tint("#1c130c", 0.55, 0.36));
  const shaftGlow = K.sw("shaftGlow", SNOW, tint("#2c1c10", 0.7, 0.5));
  // the casing
  const casing = K.cw("clockwork-wall", "brass");
  const casingDark = K.sw("casingDark", SNOW, tint("#6a4a22", 0.8, 0.75));
  const casingHi = K.sw("casingHi", SNOW, tint("#c89a48", 0.8, 1.1));
  const numeral = K.sw("numeral", SNOW, tint("#fff0b0", 0.7, 1.9));
  const tickLit = K.sw("tickLit", SNOW, tint("#ffe090", 0.8, 1.6));
  const tickDim = K.sw("tickDim", SNOW, tint("#a8782a", 0.8, 1.0));
  // floors
  const ring = K.cf("clockwork-mosaic", "brass");
  const ringB = K.sf("ringB", "surface-metal-floor", tint("#c8a058", 0.7, 1.1));
  const ringC = K.sf("ringC", "surface-metal-floor", tint("#a88040", 0.7, 0.95));
  const gearFloor = K.sf("gearFloor", "surface-metal-floor", tint("#d0a860", 0.65, 1.15));
  const gearFloorB = K.sf("gearFloorB", "surface-metal-floor", tint("#b88a48", 0.7, 1.0));
  const gearHub = K.cf("concentric", "brass");
  const gearTooth = K.sf("gearTooth", "surface-metal-floor", tint("#e8c878", 0.6, 1.3));
  const copperGear = K.sf("copperGear", "surface-metal-floor", tint("#d08058", 0.7, 1.05));
  const copperGearB = K.sf("copperGearB", "surface-metal-floor", tint("#b86a44", 0.75, 0.95));
  const steelGear = K.sf("steelGear", "surface-metal-floor", tint("#a8b4c8", 0.45, 1.15));
  const steelGearB = K.sf("steelGearB", "surface-metal-floor", tint("#8a96aa", 0.5, 1.0));
  const handFloor = K.cf("magnetic-track", "brass");
  const handEdge = K.sf("handEdge", "surface-metal-floor", tint("#f0d080", 0.6, 1.35));
  const bobFloor = K.cf("radial-sectors", "gold");
  const bobRing = K.sf("bobRing", "surface-metal-floor", tint("#ffe090", 0.6, 1.45));
  const plaza = K.sf("plaza", "surface-polished-stone", tint("#d8b068", 0.65, 1.15));
  const plazaB = K.sf("plazaB", "surface-polished-stone", tint("#c09850", 0.7, 1.05));
  const springWall = K.cw("hydraulic-wall", "brass");
  const springWallDark = K.sw("springWallDark", SNOW, tint("#5a3814", 0.85, 0.55));
  const springFloor = K.sf("springFloor", "surface-polished-stone", tint("#f4dc98", 0.6, 1.35));
  const springFloorB = K.sf("springFloorB", "surface-polished-stone", tint("#e8c878", 0.65, 1.25));
  const axleFloor = K.cf("singularity-orbit", "gold");
  const axleGlow = K.sf("axleGlow", "surface-snow", tint("#fff4c0", 0.6, 1.6));

  // ================================================================ terrain
  c.paint(() => true, (x, y) => { const v = c.noise(x, y, 3.4, 2); return v > 0.7 ? shaftGlow : v > 0.45 ? shaftB : shaft; });
  const castR0 = 33.2, castR1 = 37.8;
  // the casing ring and the walkway inside it
  c.paint((x, y) => { const { r } = polar(x, y); return r >= castR0 && r <= castR1; }, (x, y) => { const { r } = polar(x, y); return r > castR1 - 1.1 ? casingDark : r < castR0 + 0.9 ? casingHi : casing; });
  c.paint((x, y) => { const { r } = polar(x, y); return r >= 25.8 && r < castR0; }, (x, y) => ((x + y) % 2 ? ring : (c.noise(x, y, 2.4, 2) > 0.5 ? ringB : ringC)));
  // the dial's numerals (12 windows, 3 cells wide) and minute ticks, seen from behind: lit holes in the casing
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2 - Math.PI / 2;
    for (let ddx = -1; ddx <= 1; ddx++) for (let ddy = -1; ddy <= 1; ddy++) {
      const px = CX + Math.cos(a) * 35.6, py = CY + Math.sin(a) * 35.6;
      const x = Math.floor(px + ddx), y = Math.floor(py + ddy);
      if (c.inside(x, y) && polar(x, y).r >= castR0 && polar(x, y).r <= castR1 + 0.5) c.set(x, y, (ddx === 0 || ddy === 0) ? numeral : tickLit);
    }
  }
  for (let k = 0; k < 60; k++) {
    if (k % 5 === 0) continue;
    const a = (k / 60) * Math.PI * 2 - Math.PI / 2;
    const x = Math.floor(CX + Math.cos(a) * 34.6), y = Math.floor(CY + Math.sin(a) * 34.6);
    if (c.inside(x, y)) c.set(x, y, k % 15 === 0 ? tickLit : tickDim);
  }

  // ---- the gears: platform = rim band + spokes + hub, teeth on the outside
  const gears = [
    { id: "hourGear", x: 17.5, y: 25.5, R: 9.5, teeth: 14, spokes: 5, tone: ["gearFloor", "gearFloorB"], rot: 0.2 },
    { id: "minuteGear", x: 59, y: 25.5, R: 8.4, teeth: 12, spokes: 4, tone: ["copperGear", "copperGearB"], rot: 0.5 },
    { id: "swGear", x: 17, y: 57.5, R: 8.2, teeth: 12, spokes: 4, tone: ["steelGear", "steelGearB"], rot: 0.1 },
    { id: "seGear", x: 60, y: 56.5, R: 10, teeth: 16, spokes: 6, tone: ["gearFloor", "gearFloorB"], rot: 0.3 }
  ];
  const tokenOf = Object.fromEntries([["gearFloor", gearFloor], ["gearFloorB", gearFloorB], ["copperGear", copperGear], ["copperGearB", copperGearB], ["steelGear", steelGear], ["steelGearB", steelGearB]]);
  for (const g of gears) {
    const cells = [];
    for (let y = Math.floor(g.y - g.R - 2); y <= Math.ceil(g.y + g.R + 2); y++) for (let x = Math.floor(g.x - g.R - 2); x <= Math.ceil(g.x + g.R + 2); x++) {
      const dx = x + 0.5 - g.x, dy = y + 0.5 - g.y, r = Math.hypot(dx, dy), th = Math.atan2(dy, dx);
      const tooth = Math.sin(g.teeth * (th + g.rot)) > 0 ? g.R : g.R - 1.3;
      if (r > tooth) continue;
      const rim = r >= g.R - 3.3;
      const hub = r <= 2.7;
      const spoke = (() => { for (let k = 0; k < g.spokes; k++) { const a = (k / g.spokes) * Math.PI * 2 + g.rot; const d = Math.abs(Math.sin(th - a)) * r; const along = Math.cos(th - a); if (along > 0 && d <= 1.1) return true; } return false; })();
      if (rim || hub || spoke) cells.push([x, y, hub ? "hub" : r > g.R - 1.4 ? "tooth" : "body"]);
    }
    for (const [x, y, kind] of cells) if (c.inside(x, y)) c.set(x, y, kind === "hub" ? gearHub : kind === "tooth" ? gearTooth : ((x + y) % 2 ? tokenOf[g.tone[0]] : tokenOf[g.tone[1]]));
    g.cells = cells;
  }
  // (re-assert the casing over any gear overlap)
  c.paint((x, y) => { const { r } = polar(x, y); return r >= castR0 && r <= castR1; }, (x, y) => { const { r } = polar(x, y); return r > castR1 - 1.1 ? casingDark : r < castR0 + 0.9 ? casingHi : casing; });
  for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2 - Math.PI / 2; for (let ddx = -1; ddx <= 1; ddx++) for (let ddy = -1; ddy <= 1; ddy++) { const x = Math.floor(CX + Math.cos(a) * 35.6 + ddx), y = Math.floor(CY + Math.sin(a) * 35.6 + ddy); if (c.inside(x, y) && polar(x, y).r >= castR0 && polar(x, y).r <= castR1 + 0.5) c.set(x, y, (ddx === 0 || ddy === 0) ? numeral : tickLit); } }
  // gears connect to the walkway where they overlap it: make sure the walkway cells win inside r < castR0
  c.paint((x, y) => { const { r } = polar(x, y); return r >= 25.8 && r < castR0 && !gears.some(g => Math.hypot(x + 0.5 - g.x, y + 0.5 - g.y) < g.R - 1); }, (x, y) => ((x + y) % 2 ? ring : (c.noise(x, y, 2.4, 2) > 0.5 ? ringB : ringC)));

  // ---- the hands (10:10): bridges 3 wide from the hub to the two big gears
  const bridge = (x0, y0, x1, y1, half, core, edge) => {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 3);
    for (let i = 0; i <= n; i++) {
      const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n;
      for (let dy = -Math.ceil(half) - 1; dy <= Math.ceil(half) + 1; dy++) for (let dx = -Math.ceil(half) - 1; dx <= Math.ceil(half) + 1; dx++) {
        const px = Math.floor(x) + dx, py = Math.floor(y) + dy;
        const dist = Math.hypot(px + 0.5 - x, py + 0.5 - y);
        if (dist <= half && c.inside(px, py) && polar(px, py).r < castR0) c.set(px, py, dist > half - 0.9 ? edge : core);
      }
    }
  };
  const hourEnd = [gears[0].x, gears[0].y], minuteEnd = [gears[1].x, gears[1].y];
  bridge(CX, CY, hourEnd[0] + 1, hourEnd[1] + 1, 1.7, handFloor, handEdge);
  bridge(CX, CY, minuteEnd[0] - 1, minuteEnd[1] + 1, 1.7, handFloor, handEdge);
  // counterweight tails
  bridge(CX, CY, CX + 7.5, CY + 4.3, 1.5, handFloor, handEdge); bridge(CX, CY, CX - 7.5, CY + 4.3, 1.5, handFloor, handEdge);
  // the pendulum: a rod south from the hub to a golden bob that touches the walkway
  const bob = { x: CX, y: 60.5, r: 5.6 };
  bridge(CX, CY, CX, bob.y - 3, 1.5, handFloor, handEdge);
  c.disc(bob.x, bob.y, bob.r, bobRing); c.disc(bob.x, bob.y, bob.r - 1.1, bobFloor); c.disc(bob.x, bob.y, 1.6, axleFloor);
  // ---- the hub plaza and the mainspring
  const SPR = { r: 11.4, rin: 9.6 };
  c.paint((x, y) => polar(x, y).r <= SPR.r, (x, y) => ((x + y) % 2 ? plaza : plazaB));
  // spiral walls: phase = (r + pitch * theta / 2pi) mod pitch, wall where phase < 1
  const pitch = 3;
  c.paint((x, y) => { const { r } = polar(x, y); return r <= SPR.rin; }, (x, y) => {
    const { r, th } = polar(x, y);
    if (r <= 2.9) return (x + y) % 2 ? axleFloor : axleGlow;
    const phase = ((r + pitch * (th / (Math.PI * 2))) % pitch + pitch) % pitch;
    return phase < 1.05 ? springWallDark : ((x + y) % 2 ? springFloor : springFloorB);
  });
  // the spiral's entrance at the plaza: make the outermost path cell open on the south-west
  c.seal(shaft);

  // ================================================================ anchors, routes
  const entry = { x: 38, y: 67 };
  const bobMid = near(c, bob.x, bob.y - 1);
  const plazaEdge = near(c, 38, 49);
  const spring = near(c, 38, 38);
  const access = near(c, 38, 41);
  const hourTip = near(c, hourEnd[0], hourEnd[1]), minuteTip = near(c, minuteEnd[0], minuteEnd[1]), swGear = near(c, gears[2].x, gears[2].y), seGear = near(c, gears[3].x, gears[3].y), numeral12 = near(c, 38, 30 - 5);
  const north = near(c, 38, 29);
  const routes = {
    pendulum: routeBetween(c, [entry.x, entry.y], [plazaEdge.x, plazaEdge.y], { wide: 2 }),
    spiral: routeBetween(c, [plazaEdge.x, plazaEdge.y], [access.x, access.y], { wide: 1 }),
    toHour: routeBetween(c, [plazaEdge.x, plazaEdge.y], [hourTip.x, hourTip.y], { wide: 2 }),
    toMinute: routeBetween(c, [plazaEdge.x, plazaEdge.y], [minuteTip.x, minuteTip.y], { wide: 2 }),
    toSW: routeBetween(c, [entry.x, entry.y], [swGear.x, swGear.y], { wide: 2 }),
    toSE: routeBetween(c, [entry.x, entry.y], [seGear.x, seGear.y], { wide: 2 }),
    toNorth: routeBetween(c, [minuteTip.x, minuteTip.y], [north.x, north.y], { wide: 2 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);
  c.reserve([entry, bobMid, plazaEdge, spring, access, hourTip, minuteTip, swGear, seGear, north].flatMap(a => [[a.x, a.y], [a.x + 1, a.y], [a.x - 1, a.y], [a.x, a.y + 1], [a.x, a.y - 1]]));
  // the spiral path itself is a protected route (nothing may block it)
  for (let y = 27; y <= 49; y++) for (let x = 27; x <= 49; x++) { const { r } = polar(x, y); if (r <= SPR.rin && c.isFloorAt(x, y)) c.reserve([[x, y]]); }

  // ================================================================ mechanism
  const rows = [];
  const place = list => placeAll(c, list);
  // the axle
  place([[o("clockwork-engine", "brass"), 38, 38], [o("gear-stack", "brass"), 37, 38], [o("gear-stack", "brass"), 39, 38]]);
  rows.push([D("stardust", "glow"), 37, 37], [D("stardust", "glow"), 38, 37], [D("small-gear", "gold"), 37, 39], [D("gear-train", "gold"), 39, 39]);
  // the plaza: pressure gauges, valves, a workbench
  place([[o("steam-pump", "brass"), 28, 48], [o("steam-pump", "brass"), 48, 28], [o("improvised-workbench", "wood"), 48, 46], [o("brass-console", "gold"), 27, 31], [o("valve-station", "brass"), 49, 40], [o("furnace", "coral"), 26, 40]]);
  rows.push([D("pressure-gauge", "brass"), 29, 47], [D("valve-wheel", "brass"), 47, 29], [D("blueprint", "paper"), 47, 46], [D("steam-puff", "milk"), 29, 48], [D("steam-puff", "milk"), 49, 29], [D("loose-cable", "steel"), 26, 39], [D("small-gear", "brass"), 49, 41]);
  // gear hubs: a gear stack on each, a brass lantern
  for (const g of gears) { place([[o("gear-stack", g.tone[0].startsWith("copper") ? "coral" : g.tone[0].startsWith("steel") ? "steel" : "brass"), Math.floor(g.x), Math.floor(g.y)]]); rows.push([D("gear-train", "brass"), Math.floor(g.x) + 1, Math.floor(g.y)], [D("steam-puff", "milk"), Math.floor(g.x) - 1, Math.floor(g.y) - 1]); }
  // the walkway: benches (for the clock-keeper), lamps, tool cases, a key
  const ringSpots = [];
  for (let k = 0; k < 24; k++) { const a = (k / 24) * Math.PI * 2 - Math.PI / 2 + 0.1; ringSpots.push([Math.floor(CX + Math.cos(a) * 29.2), Math.floor(CY + Math.sin(a) * 29.2)]); }
  ringSpots.forEach(([x, y], i) => { if (i % 4 === 0) place([[o("stone-lantern", "gold"), x, y]]); else if (i % 4 === 2 && Math.abs(x - 38) > 3) place([[i % 8 === 2 ? o("bench", "wood") : o("cargo-crate", "brass"), x, y]]); else if (i % 4 === 1) rows.push([D(i % 8 === 1 ? "rivet-line" : "chain-hook", "brass"), x, y], [D("small-gear", "brass"), x, y + 1]); });
  for (const [x, y] of [[20, 64], [56, 64], [10, 38], [66, 38], [30, 8], [46, 8], [20, 14], [56, 14]]) rows.push([D("steam-puff", "milk"), x, y]);
  // the pendulum's bob: lantern and a plaque; the way in
  rows.push([D("concentric-mark", "gold"), 38, 61], [D("spiral-mark", "gold"), 38, 63], [D("dream-star", "gold"), 36, 60], [D("dream-star", "gold"), 40, 60], [D("paper-crane", "milk"), 38, 66]);
  place([[o("stone-lantern", "gold"), 34, 66], [o("stone-lantern", "gold"), 42, 66]]);
  // on the hands: gold arrows (the hour and minute hands point the way)
  rows.push([D("neon-arrow", "glow", { orientation: 270 }), 30, 33]);
  // loose gears, springs and keys in the corners of the shaft are decoration only where there is floor (none): the shaft itself is wall
  rows.push([D("floating-card", "gold"), 28, 22], [D("floating-card", "gold"), 50, 22], [D("floating-card", "gold"), 30, 56], [D("floating-card", "gold"), 48, 54]);
  c.ensureConnected(() => casingDark);
  placeDecos(c, rows);

  // ---- lights: each numeral pours light inwards; the hub is gold; the bob glows
  for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2 - Math.PI / 2; c.light(CX + Math.cos(a) * 33.5, CY + Math.sin(a) * 33.5, 9, "#ffe8a0", 0.6); }
  c.light(CX, CY, 14, "#ffd878", 0.5); c.light(CX, CY, 5, "#fff6d0", 0.5);
  for (const g of gears) c.light(g.x, g.y, 7.5, g === gears[1] ? "#ffb888" : "#ffe0a0", 0.5);
  c.light(bob.x, bob.y, 8, "#fff0b8", 0.7); c.light(38, 66, 6, "#ffe8b0", 0.5);
  for (const [x, y] of ringSpots.filter((_, i) => i % 4 === 0)) c.light(x + 0.5, y + 0.5, 3.4, "#ffd890", 0.45);
  debugDump(c, "fm27-07");

  const scene = makeScene({
    id: "fm27-07-brass-dark", name: "時計の内部 — 文字盤の裏の光",
    description: "A warm black shaft, brass catching light from twelve numeral windows.",
    theme: "core:scene-steampunk-clockwork",
    palette: { ...BASE_PALETTE, base: "#2a1c10", secondary: "#6a4a22", line: "#d0a050", accent: "#ffd070", trim: "#c89a48", light: "#ffe8a0", emissive: "#fff6d0", outline: "#0c0804", metal: "#c8a060", body: "#4a3018", surface: "#8a6430", detail: "#a8782a", panel: "#7a5a28", fabric: "#a8482a", warning: "#ffb040" },
    ambientColor: "#a88860", ambientIntensity: 0.5,
    fog: { mode: "drifting-bands", color: "#6a4a28", opacity: 0.14, speed: 0.04, scale: 2.6 },
    grading: [{ type: "color-tint", color: "#c8903c", strength: 0.1 }, { type: "contrast", strength: 0.1 }, { type: "light-bloom", strength: 0.55, blur: 1.7 }, { type: "vignette", strength: 0.34 }, { type: "film-grain", strength: 0.08 }]
  });
  const review = {
    sizeTier: "M", spatialStructure: ["ring", "hub", "layered", "landmark-chain"], densityClass: "high",
    themeStatement: "大聖堂ほどの時計の内部。青銅の外殻の十二の数字の窓から文字盤の裏の光が射し込み、黒い縦穴を真鍮の歯車と、長針・短針の橋が横切る。南から振り子の棒を北へ辿ると、中心に主ゼンマイの渦巻状の回廊が軸のまわりに巻き込まれて光る。十時十分のまま止まった巨大な機械の内側。",
    primaryLandmark: { description: "時計の中心の主ゼンマイ（真鍮の渦巻状の回廊が光る軸を巻き込む）と、そこから伸びる長針・短針・振り子", cells: [[26, 26], [50, 50]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "外周の通路の南、振り子の錘の真下（authored spawn）" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "渦巻の中心、光る軸の足元" },
      exit: { ...spring, passableRequired: true, note: "軸の上" },
      exits: [],
      secondaryLandmarks: [{ id: "plazaEdge", ...plazaEdge, note: "中心の広場、渦巻の入口" }, { id: "hourGear", ...hourTip, note: "短針の先の大歯車" }, { id: "minuteGear", ...minuteTip, note: "長針の先の銅の歯車" }, { id: "swGear", ...swGear, note: "南西の鋼の歯車" }, { id: "seGear", ...seGear, note: "南東の大歯車" }, { id: "north", ...north, note: "北の十二時の窓の下" }],
      activityZones: [{ id: "plaza", ...near(c, 33, 45) }],
      quietZones: [{ id: "walkwayWest", ...near(c, 10, 38) }]
    },
    requiredConnections: [["entry", "plazaEdge"], ["plazaEdge", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "exit"], ["plazaEdge", "hourGear"], ["plazaEdge", "minuteGear"], ["entry", "swGear"], ["entry", "seGear"], ["minuteGear", "north"]],
    protectedRoutes: [
      protectedRoute(c, { id: "pendulum-to-hub", from: "entry", to: "plazaEdge", waypoints: routes.pendulum, purpose: "振り子の錘から棒を北へ、中心の広場へ" }),
      protectedRoute(c, { id: "spiral-to-axle", from: "plazaEdge", to: "primaryLandmarkAccess", waypoints: routes.spiral, purpose: "主ゼンマイの渦巻の回廊を軸へ", narrowIntent: "渦巻の回廊は細い道として意図" }),
      protectedRoute(c, { id: "hub-to-hour-gear", from: "plazaEdge", to: "hourGear", waypoints: routes.toHour, purpose: "短針の橋を北西の大歯車へ" }),
      protectedRoute(c, { id: "hub-to-minute-gear", from: "plazaEdge", to: "minuteGear", waypoints: routes.toMinute, purpose: "長針の橋を北東の歯車へ" }),
      protectedRoute(c, { id: "to-sw-gear", from: "entry", to: "swGear", waypoints: routes.toSW, purpose: "外周を西へ南西の歯車へ" }),
      protectedRoute(c, { id: "to-se-gear", from: "entry", to: "seGear", waypoints: routes.toSE, purpose: "外周を東へ南東の歯車へ" }),
      protectedRoute(c, { id: "minute-gear-to-twelve", from: "minuteGear", to: "north", waypoints: routes.toNorth, purpose: "外周を北の十二時の窓へ" })
    ],
    visualSelfQa: SELF_QA["fm27-07"],
    intendedEnclosures: []
  };
  return { c, K, scene, review, entry, routes };
}

export function clockInsideSource() {
  const { c, scene, review, entry } = designClockInside();
  return toSource(c, {
    canonicalId: "FM27-07", id: "fm27-07", name: "巨大な時計の内部",
    description: "十時十分で止まった巨大な時計の内側。数字の窓から射す光、歯車、長針と短針の橋、中心の主ゼンマイ。",
    tags: ["fixed-map-200", "fm-27", "dream", "surreal", "clock", "gears", "mainspring"],
    visualScene: scene.id, package: PACKAGE, scene, review, spawn: entry
  });
}
