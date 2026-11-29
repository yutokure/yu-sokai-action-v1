// FM27-04 夜空の下の巨大階段 — a staircase that climbs the night sky towards a moon with a door in it.
//
// The longest and quietest map of the pack: one wide stair on a single axis, narrowing as it rises (the
// only perspective a top-down map can fake), through an indigo sky that lightens towards the top. Every
// flight ends on a landing where somebody has left a piece of an ordinary life - an armchair and a rug,
// a bed and a wardrobe, a table laid for two, a fountain - and a trail of paper cranes thickens along the
// carpet towards the top. Stubs of stair run off sideways into the void and end at doors that lead nowhere.
// At the head of the stair the Primary Landmark: a full moon, built from tiles, with a small lit doorway
// at its foot. Reveal + Axis + Landmark Chain; low density; almost all of it is walkable stone and sky.
import { PACKAGE, Canvas, BASE_PALETTE, dreamKit, makeScene, near, placeAll, placeDecos, protectedRoute, reserveRoute, routeBetween, tint, hash2, debugDump, toSource } from "./kit.mjs";
import { SELF_QA } from "./selfqa.mjs";

const W = 56, H = 106, CX = 28;

const lerp = (a, b, t) => a + (b - a) * t;
const hex = (r, g, b) => `#${[r, g, b].map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("")}`;

export function designStaircase() {
  const c = new Canvas({ width: W, height: H, seed: 2704 });
  const K = dreamKit(c);
  const o = (...a) => K.o(...a), D = (...a) => K.d(...a);

  // ---- the sky: eight bands from black-indigo (bottom) to violet-rose (top), stars and drifting clouds
  const POLISH = "surface-polished-stone-as-wall";
  const skyBand = Array.from({ length: 10 }, (_, i) => {
    const t = i / 9;
    return K.sw(`sky${i}`, POLISH, tint(hex(lerp(10, 86, t) + t * t * 70, lerp(10, 58, t) + t * t * 20, lerp(36, 140, t) + t * 10), 0.95, lerp(0.38, 0.9, t)));
  });
  const skyOf = y => skyBand[Math.max(0, Math.min(9, Math.floor((1 - y / H) * 10)))];
  const star = K.sw("star", POLISH, tint("#f4f6ff", 0.15, 1.45));
  const starWarm = K.sw("starWarm", POLISH, tint("#ffe6b0", 0.5, 1.4));
  const starFaint = K.sw("starFaint", POLISH, tint("#8a92d8", 0.5, 1.1));
  const cloud = K.sw("cloud", POLISH, tint("#4a4a96", 0.55, 0.95));
  const cloudHi = K.sw("cloudHi", POLISH, tint("#7a74b8", 0.4, 1.05));
  const moonBody = K.sw("moonBody", POLISH, tint("#fffbea", 0.3, 1.75));
  const moonMare = K.sw("moonMare", POLISH, tint("#b8a878", 0.55, 1.05));
  const moonCrater = K.sw("moonCrater", POLISH, tint("#8e7e58", 0.55, 0.95));
  const moonHalo = K.sw("moonHalo", POLISH, tint("#8a78d0", 0.55, 1.1));
  // ---- the stair: stone treads, darker risers, a carpet runner, a lit railing
  const tread = K.sf("tread", "surface-polished-stone", tint("#b6a8d8", 0.45, 1));
  const treadB = K.sf("treadB", "surface-polished-stone", tint("#c2b6e0", 0.4, 1.05));
  const riser = K.sf("riser", "surface-polished-stone", tint("#6a5e9e", 0.55, 0.85));
  const runner = K.sf("runner", "surface-polished-stone", tint("#9a3a7a", 0.9, 0.95));
  const runnerEdge = K.sf("runnerEdge", "surface-polished-stone", tint("#e8b860", 0.8, 1.1));
  const runnerRiser = K.sf("runnerRiser", "surface-polished-stone", tint("#6a2458", 0.9, 0.8));
  const landing = K.cf("impossible-stairs", "lilac");
  const landingB = K.sf("landingB", "surface-polished-stone", tint("#d4cae8", 0.3, 1.1));
  const rail = K.sw("rail", "surface-polished-stone-as-wall", tint("#8e82c4", 0.5, 1.1));
  const railHi = K.sw("railHi", "surface-polished-stone-as-wall", tint("#c8bcf0", 0.4, 1.25));
  const door = K.sf("door", "surface-wood-floor", tint("#e8c880", 0.6, 1.2));
  const glowFloor = K.cf("dream-ripple", "glow");
  const rug = K.sf("rug", "surface-polished-stone", tint("#d86a8a", 0.8, 1));
  const rugB = K.sf("rugB", "surface-polished-stone", tint("#f0b0b8", 0.6, 1.1));
  const stub = K.sf("stub", "surface-polished-stone", tint("#9a8ccc", 0.5, 0.95));
  const water = K.sf("water", "surface-shallow-water", tint("#7ab8e8", 0.8, 1.1));

  // ================================================================ terrain
  c.paint(() => true, (x, y) => skyOf(y));
  c.paint((x, y) => hash2(x, y, 41) < lerp(0.012, 0.04, 1 - y / H), (x, y) => (hash2(x, y, 42) < 0.1 ? starWarm : hash2(x, y, 43) < 0.8 ? starFaint : star));
  // drifting clouds in the void either side of the stair (parallax of shapes: bigger and paler higher up)
  const puffs = [[6, 92, 4, 1.6], [48, 86, 5, 2], [10, 70, 5, 2], [46, 64, 4, 1.6], [7, 48, 4, 1.4], [49, 44, 5, 2], [9, 28, 5, 1.8], [47, 24, 4, 1.6], [12, 6, 4, 1.4], [44, 8, 5, 1.8]];
  for (const [px, py, rx, ry] of puffs) { c.ellipse(px, py, rx, ry, cloud); c.ellipse(px - 1, py - 0.6, rx * 0.65, ry * 0.7, cloudHi); c.ellipse(px + rx * 0.6, py + 0.3, rx * 0.5, ry * 0.7, cloud); }

  // the moon: halo, body, seas, craters
  const moon = { x: CX, y: 12.5, r: 11.2 };
  c.disc(moon.x, moon.y, moon.r + 3.4, cloudHi);
  c.disc(moon.x, moon.y, moon.r + 2.0, moonHalo);
  c.disc(moon.x, moon.y, moon.r, moonBody);
  c.paint((x, y) => (x + 0.5 - moon.x) ** 2 + (y + 0.5 - moon.y) ** 2 <= (moon.r - 0.4) ** 2 && c.noise(x, y, 4.5, 2) > 0.58, moonMare);
  for (const [cx, cy, r] of [[22, 8, 2.2], [34, 14, 2.6], [26, 17, 1.5], [37, 7, 1.4], [21, 14, 1.2], [31, 5, 1.2]]) { c.disc(cx, cy, r + 0.9, moonCrater); c.disc(cx + 0.4, cy + 0.4, r - 0.2, moonBody); }

  // the stair: half-width 10 at the foot, 4 at the head (y = 24)
  const Y_TOP = 25, Y_BOT = H - 4;
  const halfWidth = y => Math.round(lerp(4.4, 10.4, (y - Y_TOP) / (Y_BOT - Y_TOP)));
  // landings: [y0, y1, extra half-width]
  const landings = [[78, 85, 6], [54, 60, 6], [36, 41, 5], [Y_TOP, Y_TOP + 4, 4]];
  const onLanding = y => landings.find(([y0, y1]) => y >= y0 && y <= y1);
  for (let y = Y_TOP; y <= Y_BOT + 1; y++) {
    const land = onLanding(y);
    const hw = halfWidth(y) + (land ? land[2] : 0);
    const stepRow = (y - Y_TOP) % 3;
    for (let x = CX - hw; x <= CX + hw; x++) {
      const d = Math.abs(x - CX);
      let token;
      if (land) token = (x + y) % 2 === 0 ? landing : landingB;
      else token = stepRow === 0 ? riser : (x + y) % 2 ? tread : treadB;
      c.set(x, y, token);
    }
    // railing
    c.set(CX - hw - 1, y, y % 4 === 0 ? railHi : rail); c.set(CX + hw + 1, y, y % 4 === 0 ? railHi : rail);
  }
  // the runner (carpet) down the middle of every flight
  for (let y = Y_TOP + 1; y <= Y_BOT; y++) {
    if (onLanding(y)) continue;
    const stepRow = (y - Y_TOP) % 3;
    for (let x = CX - 1; x <= CX + 1; x++) c.set(x, y, stepRow === 0 ? runnerRiser : runner);
    c.set(CX - 2, y, runnerEdge); c.set(CX + 2, y, runnerEdge);
  }

  // side stubs: short flights that leave the stair into the void and end in doors that open on nothing
  const stubFlight = (y, dir, length) => {
    for (let i = 1; i <= length; i++) for (let dy = 0; dy <= 2; dy++) { const x = CX + dir * (halfWidth(y + 1) + 1 + i); c.set(x, y + dy, i % 3 === 0 ? riser : stub); }
    for (let dy = 0; dy <= 2; dy++) c.set(CX + dir * (halfWidth(y + 1) + 1), y + dy, stub); // opens the railing
  };
  stubFlight(68, -1, 11); stubFlight(46, 1, 13); stubFlight(94, 1, 9);
  const stubEnds = [{ x: CX - (halfWidth(69) + 1 + 11), y: 69 }, { x: CX + (halfWidth(47) + 1 + 13), y: 47 }, { x: CX + (halfWidth(95) + 1 + 9), y: 95 }];
  for (const e of stubEnds) for (let dy = -1; dy <= 3; dy++) for (let dx = -2; dx <= 2; dx++) { const x = e.x + dx, y = e.y + dy; if (dy === -1 || dy === 3) continue; c.set(x, y, stub); }

  // the doorway in the foot of the moon: a gold arch round a pool of white light, ending in a small gold door
  const goldJamb = K.sw("goldJamb", POLISH, tint("#f2c448", 0.9, 1.55));
  const goldJambLo = K.sw("goldJambLo", POLISH, tint("#c8982c", 0.9, 1.15));
  const lightPool = K.sf("lightPool", "surface-snow", tint("#fffbe0", 0.35, 1.9));
  const lightPoolB = K.sf("lightPoolB", "surface-snow", tint("#ffefb0", 0.5, 1.8));
  for (let y = 18; y <= Y_TOP; y++) for (let x = CX - 3; x <= CX + 3; x++) c.set(x, y, (x + y) % 2 ? lightPool : lightPoolB);
  for (let y = 16; y <= Y_TOP; y++) { c.set(CX - 4, y, y % 2 ? goldJamb : goldJambLo); c.set(CX + 4, y, y % 2 ? goldJamb : goldJambLo); }
  for (let x = CX - 4; x <= CX + 4; x++) { c.set(x, 16, goldJamb); c.set(x, 17, Math.abs(x - CX) >= 3 ? goldJamb : goldJambLo); }
  for (const x of [CX - 5, CX + 5]) { c.set(x, 17, goldJambLo); c.set(x, 18, goldJambLo); }
  c.seal(skyBand[0]);

  // ================================================================ anchors, routes
  const entry = { x: CX, y: Y_BOT - 1 };
  const access = near(c, CX, 21);       // on the doorstep
  const exitCell = near(c, CX, 19);
  const clock = near(c, CX - 6, 81), bed = near(c, CX + 4, 57), fountain = near(c, CX, 39), stubA = near(c, stubEnds[0].x, stubEnds[0].y), stubB = near(c, stubEnds[1].x, stubEnds[1].y), stubC = near(c, stubEnds[2].x, stubEnds[2].y);
  const route = waypoints => waypoints;
  const routes = {
    toLiving: routeBetween(c, [entry.x, entry.y], [clock.x, clock.y], { wide: 3 }),
    toBed: routeBetween(c, [clock.x, clock.y], [bed.x, bed.y], { wide: 3 }),
    toFountain: routeBetween(c, [bed.x, bed.y], [fountain.x, fountain.y], { wide: 3 }),
    toMoon: routeBetween(c, [fountain.x, fountain.y], [access.x, access.y], { wide: 3 }),
    toDoorA: routeBetween(c, [clock.x, clock.y], [stubA.x, stubA.y], { wide: 2 }),
    toDoorB: routeBetween(c, [bed.x, bed.y], [stubB.x, stubB.y], { wide: 2 }),
    toDoorC: routeBetween(c, [entry.x, entry.y], [stubC.x, stubC.y], { wide: 2 })
  };
  for (const waypoints of Object.values(routes)) reserveRoute(c, waypoints, 1);
  c.reserve([entry, access, exitCell, clock, bed, fountain, stubA, stubB, stubC].flatMap(a => [[a.x, a.y], [a.x + 1, a.y], [a.x - 1, a.y], [a.x, a.y + 1], [a.x, a.y - 1]]));
  c.reserveRect(CX - 3, 36, CX + 3, 41); c.reserveRect(CX - 3, 18, CX + 3, 24);

  // ================================================================ left-behind lives (one landing each) and doors to nowhere
  // landing 1 (y 78..85): a living room - armchair, rug, lamp, small table, bookshelf
  for (let y = 80; y <= 83; y++) for (let x = CX - 12; x <= CX - 6; x++) c.set(x, y, (x + y) % 2 ? rug : rugB);
  placeAll(c, [[o("sofa", "rose"), CX - 11, 79], [o("round-table", "wood"), CX - 9, 81], [o("chair", "wood"), CX - 7, 82], [o("bookshelf", "wood"), CX - 13, 82], [o("stone-lantern", "gold"), CX - 12, 84], [o("handcart", "wood"), CX + 11, 83]]);
  // landing 2 (y 54..60): a bed and a wardrobe, slippers, a wind-up toy
  for (let y = 55; y <= 58; y++) for (let x = CX + 3; x <= CX + 10; x++) c.set(x, y, (x + y) % 2 ? rug : rugB);
  placeAll(c, [[o("bed", "milk"), CX + 5, 56], [o("wardrobe", "wood"), CX + 9, 55], [o("cupboard", "wood"), CX + 11, 59], [o("giant-toy-block", "candy"), CX - 11, 56], [o("kinetic-mobile", "gold"), CX - 8, 59]]);
  // landing 3 (y 36..41): a fountain that pours upward, a table laid for two
  c.disc(CX, 38.5, 2.6, water);
  placeAll(c, [[o("mana-fountain", "aqua"), CX, 38], [o("round-table", "paper"), CX - 8, 38], [o("chair", "wood"), CX - 10, 38], [o("chair", "wood"), CX - 6, 38], [o("celestial-globe", "gold"), CX + 8, 38]]);
  // doors that open on nothing
  placeAll(c, [[o("dream-door", "gold", { orientation: 90 }), stubEnds[0].x - 1, stubEnds[0].y + 1], [o("dream-door", "rose", { orientation: 270 }), stubEnds[1].x + 1, stubEnds[1].y + 1], [o("dream-door", "aqua", { orientation: 270 }), stubEnds[2].x + 1, stubEnds[2].y + 1]]);
  // the door in the moon
  placeAll(c, [[o("dream-door", "gold"), CX, 18]]);
  // posts along the railing (one in every few flights, never in the carpet)
  for (let y = 90; y >= 28; y -= 6) { if (onLanding(y) || onLanding(y + 1)) continue; const hw = halfWidth(y); placeAll(c, [[o("stone-lantern", "lilac"), CX - hw, y], [o("stone-lantern", "lilac"), CX + hw, y]]); }

  const drows = [];
  // the crane trail: sparse at the foot, a stream near the top
  for (let y = Y_BOT - 6; y >= 26; y -= 1) {
    const density = 0.05 + (1 - (y - 26) / (Y_BOT - 32)) * 0.4;
    if (hash2(7, y, 51) < density) drows.push([D("paper-crane", "milk"), CX + (hash2(y, 3, 52) < 0.5 ? -3 : 3) + Math.round((hash2(y, 4, 53) - 0.5) * 3), y]);
  }
  for (const y of [96, 90, 70, 62, 48, 44, 32, 29]) drows.push([D("floating-card", "lilac"), CX - 6 + Math.round(hash2(y, 6, 54) * 12), y]);
  for (let y = Y_BOT - 3; y >= 28; y -= 4) drows.push([D("dream-star", "gold"), CX + (y % 8 === 0 ? -6 : 6) * (halfWidth(y) > 7 ? 1 : 0.5) | 0, y]);
  for (const [x, y] of [[CX - 9, 80], [CX - 8, 83], [CX - 12, 80]]) drows.push([D("book", "paper"), x, y]);
  drows.push([D("cushion", "rose"), CX - 11, 80], [D("blanket", "milk"), CX + 6, 57], [D("candle", "gold"), CX - 10, 82], [D("potted-plant", "meadow"), CX - 13, 80]);
  for (const x of [CX - 9, CX - 7]) drows.push([D("dish-set", "paper"), x, 38]);
  drows.push([D("cup", "paper"), CX - 8, 39], [D("spiral-mark", "gold"), CX, 41], [D("concentric-mark", "aqua"), CX, 36]);
  for (const [x, y] of [[CX - 4, 25], [CX + 4, 25], [CX - 5, 33], [CX + 5, 33]]) drows.push([D("moon-symbol", "gold"), x, y]);
  for (const { x, y } of stubEnds) drows.push([D("cloud-wisp", "milk"), x, y], [D("dream-star", "gold"), x + 1, y - 1]);
  for (const y of [22, 20]) drows.push([D("stardust", "glow"), CX - 1, y], [D("stardust", "glow"), CX + 1, y]);
  c.ensureConnected(() => rail);
  placeDecos(c, drows);

  // ---- lights: warm lanterns up the rails, cool moon, a glow at each landing
  for (let y = 92; y >= 30; y -= 6) { const hw = halfWidth(y); c.light(CX - hw + 0.5, y + 0.5, 4.2, "#ffc880", 0.6); c.light(CX + hw + 0.5, y + 0.5, 4.2, "#ffc880", 0.6); }
  c.light(CX + 0.5, 12.5, 16, "#fff0c8", 0.5); c.light(CX + 0.5, 28, 14, "#e8d8ff", 0.35); c.light(CX + 0.5, 21.5, 6, "#ffe8a0", 0.6);
  c.light(CX - 8.5, 81.5, 7, "#ffb878", 0.7); c.light(CX + 6.5, 57, 7, "#ffd0b0", 0.6); c.light(CX + 0.5, 38.5, 8, "#a8e0ff", 0.7);
  for (const e of stubEnds) c.light(e.x + 0.5, e.y + 1.5, 5, "#ffe8b0", 0.75);
  c.light(CX + 0.5, 98, 9, "#c8b8ff", 0.45);
  debugDump(c, "fm27-04");

  const scene = makeScene({
    id: "fm27-04-night-stair", name: "夜空の階段 — 月への道",
    description: "A violet-indigo night that lightens towards a cream moon; warm lanterns on the rails, a cool halo at the top.",
    theme: "core:scene-celestial-sky",
    palette: { ...BASE_PALETTE, base: "#14163a", secondary: "#3a3c80", accent: "#ffd878", light: "#fff0c8", emissive: "#fff8e0", outline: "#04051a" },
    ambientColor: "#7c82d0", ambientIntensity: 0.5,
    fog: { mode: "drifting-bands", color: "#6a68b8", opacity: 0.1, speed: 0.04, scale: 3.2 },
    grading: [{ type: "color-tint", color: "#9a8cff", strength: 0.08 }, { type: "contrast", strength: 0.08 }, { type: "light-bloom", strength: 0.55, blur: 1.8 }, { type: "vignette", strength: 0.32 }, { type: "film-grain", strength: 0.06 }]
  });
  const review = {
    sizeTier: "M", spatialStructure: ["axis", "landmark-chain", "reveal"], densityClass: "low",
    themeStatement: "夜空に浮かぶ巨大な階段が、上へ行くほど狭まりながら満月へ続く。踊り場ごとに誰かの暮らしの一部（居間の肘掛け椅子、ベッドとワードローブ、二人分の食卓と逆流する噴水）が置き去りにされ、折り紙の鶴の列が上へ向かって濃くなる。横に伸びる階段の先には、どこにも通じない扉が立つ。最上段で、満月の足元に灯る小さな戸口がPrimary Landmark。",
    primaryLandmark: { description: "階段の頂で満月の足元に開く小さな灯りの戸口と扉（半径11の月、淡いハロー）", cells: [[CX - 11, 1], [CX + 11, 24]], viewOnly: false },
    anchors: {
      entry: { ...entry, passableRequired: true, note: "階段の最下段（authored spawn）" },
      primaryLandmarkAccess: { ...access, passableRequired: true, note: "月の戸口の敷居" },
      exit: { ...exitCell, passableRequired: true, note: "月の扉の前" },
      exits: [],
      secondaryLandmarks: [{ id: "livingRoom", ...clock, note: "踊り場1：置き去りの居間" }, { id: "bedroom", ...bed, note: "踊り場2：ベッドとワードローブ" }, { id: "fountain", ...fountain, note: "踊り場3：逆流する噴水と二人分の食卓" }, { id: "doorWest", ...stubA, note: "西の枝の扉" }, { id: "doorEast", ...stubB, note: "東の枝の扉" }, { id: "doorLow", ...stubC, note: "下の東の枝の扉" }],
      activityZones: [{ id: "landings", ...near(c, CX + 2, 80) }],
      quietZones: [{ id: "lowerFlight", ...near(c, CX, 92) }]
    },
    requiredConnections: [["entry", "livingRoom"], ["livingRoom", "bedroom"], ["bedroom", "fountain"], ["fountain", "primaryLandmarkAccess"], ["primaryLandmarkAccess", "exit"], ["livingRoom", "doorWest"], ["bedroom", "doorEast"], ["entry", "doorLow"]],
    protectedRoutes: [
      protectedRoute(c, { id: "foot-to-living-room", from: "entry", to: "livingRoom", waypoints: routes.toLiving, purpose: "最下段から最初の踊り場へ" }),
      protectedRoute(c, { id: "living-room-to-bedroom", from: "livingRoom", to: "bedroom", waypoints: routes.toBed, purpose: "二つ目の踊り場へ" }),
      protectedRoute(c, { id: "bedroom-to-fountain", from: "bedroom", to: "fountain", waypoints: routes.toFountain, purpose: "三つ目の踊り場の噴水へ" }),
      protectedRoute(c, { id: "fountain-to-moon", from: "fountain", to: "primaryLandmarkAccess", waypoints: routes.toMoon, purpose: "最後の段を登り月の戸口へ" }),
      protectedRoute(c, { id: "to-west-door", from: "livingRoom", to: "doorWest", waypoints: routes.toDoorA, purpose: "西の枝の扉へ", narrowIntent: "枝の階段は細い道として意図" }),
      protectedRoute(c, { id: "to-east-door", from: "bedroom", to: "doorEast", waypoints: routes.toDoorB, purpose: "東の枝の扉へ", narrowIntent: "枝の階段は細い道として意図" }),
      protectedRoute(c, { id: "to-low-door", from: "entry", to: "doorLow", waypoints: routes.toDoorC, purpose: "下の東の枝の扉へ", narrowIntent: "枝の階段は細い道として意図" })
    ],
    visualSelfQa: SELF_QA["fm27-04"],
    intendedEnclosures: []
  };
  return { c, K, scene, review, entry, routes, halfWidth };
}

export function staircaseSource() {
  const { c, scene, review, entry } = designStaircase();
  return toSource(c, {
    canonicalId: "FM27-04", id: "fm27-04", name: "夜空の下の巨大階段",
    description: "夜空に浮かぶ巨大な階段。踊り場に置き去りにされた暮らしの断片をたどり、満月の足元の戸口へ登る。",
    tags: ["fixed-map-200", "fm-27", "dream", "surreal", "staircase", "night-sky", "moon"],
    visualScene: scene.id, package: PACKAGE, scene, review, spawn: entry
  });
}
