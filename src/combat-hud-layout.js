// Combat HUD spatial architecture (GF-J) — single source of truth for which kind of
// information OWNS which screen region. Pure module: no DOM, no canvas, no globals.
//
// All rectangles are expressed in the 1280x720 logical canvas (VIEW_WIDTH/VIEW_HEIGHT in
// main.js). The canvas element is CSS-scaled to a 16:9 shell and phones render the very
// same logical numbers, so "phone" only changes which zones exist and how big the touch
// controls are. For a future 16:9 surface of another logical size the layout scales
// uniformly (k = min(w/1280, h/720)) and is centred.
//
// Ownership (see docs/COMBAT_PRESENTATION_VISUAL_LANGUAGE.md section 10 and
// reports/game-feel/gf-j-spatial-audit.md):
//   playerStatus  top-left      Player HUD (+ floor / enemy-count caption row)
//   boss          top-centre    Boss HUD only
//   minimap       top-right     world context
//   deviceStatus  right, phone  clock + battery
//   comboPlayer   right-middle  player-side TOTAL DAMAGE / COMBO
//   comboEnemy    left-middle   enemy-side pressure combo
//   toast         bottom-centre transient notification
//   touch.*       bottom corners touch controls (geometry owned here too)
//   levelBanner   full screen   key-moment overlay, intentionally above everything (not audited)
//   world space   damage numbers, enemy labels / rails, exp popup: reserve nothing.

export const BASE_WIDTH = 1280;
export const BASE_HEIGHT = 720;

export const HUD_ZONE_IDS = Object.freeze({
  playerStatus: "playerStatus",
  boss: "boss",
  minimap: "minimap",
  deviceStatus: "deviceStatus",
  comboPlayer: "comboPlayer",
  comboEnemy: "comboEnemy",
  toast: "toast",
  touchMove: "touch.move",
  touchAttack: "touch.attack",
  touchDash: "touch.dash",
  touchWeapon: "touch.weapon",
  touchPause: "touch.pause",
  touchMap: "touch.map"
});

// Base-space (1280x720) geometry. One place for every number.
// GF-K: h 158 -> 148, captionH 26 -> 24. The premium player HUD is a portrait anchor (96px) beside five
// stacked rows (LV / HP number / HP rail / EXP hairline / EXP + ATK/DEF) over the quiet floor caption.
const PLAYER = Object.freeze({ x: 18, y: 16, w: 388, h: 148, captionH: 24 });
const PLAYER_ROWS = Object.freeze({
  pad: 12, portrait: 96, textLeft: 120, textRightPad: 14,
  lv: { y: 10, h: 30 },
  hpText: { y: 41, h: 22 },
  hpRail: { y: 66, h: 16 },
  expRail: { y: 90, h: 4 },
  info: { y: 98, h: 18 }
});
const BOSS = Object.freeze({ x: 430, y: 18, w: 420, h: 68 });
const MINIMAP = Object.freeze({ size: 178, margin: 20, y: 18 });
const DEVICE = Object.freeze({ y: 204, w: 84, h: 42, gap: 10 });
const COMBO = Object.freeze({ w: 298, h: 116 });
const COMBO_PLAYER_Y = 258;
const COMBO_ENEMY_Y = PLAYER.y + PLAYER.h + 14; // 188: below the player zone
const TOAST = Object.freeze({ y: 658, w: 520, h: 42, maxRight: 900, touchGap: 16 });
const TOUCH = Object.freeze({
  move: { x: 115, y: 590, radius: 70 },
  attack: { x: 1160, y: 590, radius: 54 },
  dash: { x: 930, y: 625, radius: 48 },
  weapon: { x: 1045, y: 625, radius: 48 },
  pause: { x: 1080, y: 500, radius: 48 },
  map: { x: 1200, y: 480, radius: 48 }
});
const TOUCH_IDS = Object.freeze(["move", "attack", "dash", "weapon", "pause", "map"]);

const rect = (x, y, w, h) => Object.freeze({ x, y, w, h });
const circleBox = (c, id) => Object.freeze({ x: c.x - c.radius, y: c.y - c.radius, w: c.radius * 2, h: c.radius * 2, id });

function quantizeScale(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return 1;
  return Math.min(2, Math.max(0.5, Math.round(n * 20) / 20));
}

const touchCache = new Map();
/** Touch control circles (centre + radius) for a UI scale; cached, frozen, allocation-free on hit. */
export function touchControlGeometry(scale = 1) {
  const s = quantizeScale(scale);
  let value = touchCache.get(s);
  if (value) return value;
  const out = {};
  for (const id of TOUCH_IDS) {
    const c = TOUCH[id];
    out[id] = Object.freeze({ x: c.x, y: c.y, radius: c.radius * s });
  }
  value = Object.freeze(out);
  if (touchCache.size > 32) touchCache.clear();
  touchCache.set(s, value);
  return value;
}

const layoutCache = new Map();

/**
 * @param {object} [options]
 * @param {number} [options.width=1280] logical canvas width
 * @param {number} [options.height=720] logical canvas height
 * @param {boolean} [options.bossActive] a living boss owns the top-centre zone
 * @param {boolean} [options.coarse] touch controls are drawn
 * @param {boolean} [options.phone] smartphone: device-status zone exists
 * @param {number} [options.touchScale=1] touch control scale (uiSizeScale on phones)
 * @param {boolean} [options.comboActive] combo / total-damage readout visible
 * @param {boolean} [options.toastActive] toast visible
 * Text scale is deliberately not a parameter: zones are fixed and every text-width-based
 * element is fitted into its zone by the renderer (drawFittedText), so large phone text
 * sizes shrink the glyphs instead of growing the zone.
 */
export function computeHudLayout(options = {}) {
  const width = Number(options.width) > 0 ? Number(options.width) : BASE_WIDTH;
  const height = Number(options.height) > 0 ? Number(options.height) : BASE_HEIGHT;
  const flags = (options.bossActive ? 1 : 0) | (options.coarse ? 2 : 0) | (options.phone ? 4 : 0)
    | (options.comboActive ? 8 : 0) | (options.toastActive ? 16 : 0);
  const touchScale = quantizeScale(options.touchScale);
  const key = ((width * 8192 + height) * 32 + flags) * 64 + Math.round(touchScale * 20);
  let layout = layoutCache.get(key);
  if (layout) return layout;
  layout = buildLayout(width, height, flags, touchScale);
  if (layoutCache.size > 128) layoutCache.clear();
  layoutCache.set(key, layout);
  return layout;
}

function buildLayout(width, height, flags, touchScale) {
  const bossActive = Boolean(flags & 1);
  const coarse = Boolean(flags & 2);
  const phone = Boolean(flags & 4);
  const comboActive = Boolean(flags & 8);
  const toastActive = Boolean(flags & 16);
  const k = Math.min(width / BASE_WIDTH, height / BASE_HEIGHT);
  const ox = (width - BASE_WIDTH * k) / 2;
  const oy = (height - BASE_HEIGHT * k) / 2;
  const map = (x, y, w, h) => rect(ox + x * k, oy + y * k, w * k, h * k);

  const touchBase = touchControlGeometry(touchScale);
  const touch = {};
  for (const id of TOUCH_IDS) {
    const c = touchBase[id];
    touch[id] = Object.freeze({ x: ox + c.x * k, y: oy + c.y * k, radius: c.radius * k });
  }

  const minimapX = BASE_WIDTH - MINIMAP.size - MINIMAP.margin;
  const dashLeft = TOUCH.dash.x - TOUCH.dash.radius * touchScale;
  const toastRight = coarse ? Math.min(TOAST.maxRight, dashLeft - TOAST.touchGap) : TOAST.maxRight;
  const toastX = coarse ? toastRight - TOAST.w : (BASE_WIDTH - TOAST.w) / 2;
  const comboPlayerX = BASE_WIDTH - COMBO.w - MINIMAP.margin; // right edge flush with the minimap (1260)

  const zones = {
    playerStatus: map(PLAYER.x, PLAYER.y, PLAYER.w, PLAYER.h),
    boss: map(BOSS.x, BOSS.y, BOSS.w, BOSS.h),
    minimap: map(minimapX, MINIMAP.y, MINIMAP.size, MINIMAP.size),
    deviceStatus: map(minimapX, DEVICE.y, DEVICE.w * 2 + DEVICE.gap, DEVICE.h),
    comboPlayer: map(comboPlayerX, COMBO_PLAYER_Y, COMBO.w, COMBO.h),
    comboEnemy: map(PLAYER.x, COMBO_ENEMY_Y, COMBO.w, COMBO.h),
    toast: map(toastX, TOAST.y, TOAST.w, TOAST.h)
  };
  const active = {
    playerStatus: true,
    boss: bossActive,
    minimap: true,
    deviceStatus: phone,
    comboPlayer: comboActive,
    comboEnemy: comboActive,
    toast: toastActive
  };
  for (const id of TOUCH_IDS) {
    const c = touch[id];
    zones[`touch.${id}`] = rect(c.x - c.radius, c.y - c.radius, c.radius * 2, c.radius * 2);
    active[`touch.${id}`] = coarse;
  }

  // Sub-rects the renderer needs (all derived from the zones above).
  const p = zones.playerStatus;
  const pcap = PLAYER.captionH * k;
  const R = PLAYER_ROWS;
  const textX = p.x + R.textLeft * k;
  const rowW = p.w - (R.textLeft + R.textRightPad) * k;
  const row = r => rect(textX, p.y + r.y * k, rowW, r.h * k);
  const playerParts = Object.freeze({
    panel: p,
    portrait: Object.freeze({ x: p.x + R.pad * k, y: p.y + R.pad * k, size: R.portrait * k }),
    textX,
    textRight: p.x + p.w - R.textRightPad * k,
    barW: rowW,
    lv: row(R.lv),
    hpText: row(R.hpText),
    hpRail: row(R.hpRail),
    expRail: row(R.expRail),
    info: row(R.info),
    caption: rect(p.x, p.y + p.h - pcap, p.w, pcap),
    captionY: p.y + p.h - pcap / 2
  });
  const b = zones.boss;
  const bossParts = Object.freeze({
    panel: b,
    cx: b.x + b.w / 2,
    titleY: b.y + 20 * k,
    titleMaxW: b.w - 40 * k,
    bar: rect(b.x + 20 * k, b.y + 37 * k, b.w - 40 * k, 17 * k),
    hpTextY: b.y + 46 * k
  });
  const m = zones.minimap;
  const dv = zones.deviceStatus;
  const deviceParts = Object.freeze({
    clock: rect(dv.x, dv.y, DEVICE.w * k, dv.h),
    battery: rect(dv.x + (DEVICE.w + DEVICE.gap) * k, dv.y, DEVICE.w * k, dv.h)
  });
  const t = zones.toast;
  const toastParts = Object.freeze({ panel: t, cx: t.x + t.w / 2, cy: t.y + t.h / 2, textMaxW: t.w - 32 * k });

  const layout = {
    width,
    height,
    scale: k,
    flags: Object.freeze({ bossActive, coarse, phone, comboActive, toastActive, touchScale }),
    zones: Object.freeze(zones),
    active: Object.freeze(active),
    touch: Object.freeze(touch),
    player: playerParts,
    boss: bossParts,
    minimap: Object.freeze({ panel: m, size: m.w, x: m.x, y: m.y }),
    device: deviceParts,
    toast: toastParts,
    comboPlayer: comboParts(zones.comboPlayer, k),
    comboEnemy: comboParts(zones.comboEnemy, k),
    levelBanner: Object.freeze({
      cx: ox + 640 * k, cy: oy + 360 * k, titleY: oy + 300 * k, subY: oy + 386 * k,
      // full-screen key-moment overlay; intentionally above all zones, never audited
      overlay: rect(0, 0, width, height)
    })
  };
  return Object.freeze(layout);
}

function comboParts(z, k) {
  return Object.freeze({
    zone: z,
    cx: z.x + z.w / 2,
    // row centres, identical offsets to the pre-GF-J drawCombo (22px / 39px / 27px rows)
    y: z.y + 21 * k,
    totalY: z.y + 59 * k,
    countY: z.y + 97 * k
  });
}

/** Zones that take part in overlap audits for a layout (active ones only). */
export function activeZoneIds(layout) {
  const ids = [];
  for (const id of Object.keys(layout.zones)) if (layout.active[id]) ids.push(id);
  return ids;
}

/**
 * Pairwise rectangle audit of every active zone, plus a containment check.
 * @returns {{ok:boolean, overlaps:Array<{a:string,b:string,area:number}>, outside:string[], checked:number}}
 */
export function auditOverlaps(layout, { tolerance = 0.5, includeInactive = false, includeTouchPairs = false } = {}) {
  const ids = includeInactive ? Object.keys(layout.zones) : activeZoneIds(layout);
  const overlaps = [];
  const outside = [];
  for (let i = 0; i < ids.length; i++) {
    const a = layout.zones[ids[i]];
    if (a.x < -tolerance || a.y < -tolerance || a.x + a.w > layout.width + tolerance || a.y + a.h > layout.height + tolerance) {
      outside.push(ids[i]);
    }
    for (let j = i + 1; j < ids.length; j++) {
      // Touch controls are circles whose mutual spacing belongs to the touch layout (unchanged by
      // GF-J); their bounding boxes are only audited against every non-touch zone.
      if (!includeTouchPairs && ids[i].startsWith("touch.") && ids[j].startsWith("touch.")) continue;
      const b = layout.zones[ids[j]];
      const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
      const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
      if (w > tolerance && h > tolerance) overlaps.push({ a: ids[i], b: ids[j], area: w * h });
    }
  }
  return { ok: overlaps.length === 0 && outside.length === 0, overlaps, outside, checked: ids.length };
}

/** Circle-accurate touch-control spacing (pre-existing; reported, not owned, by GF-J). */
export function auditTouchControls(layout) {
  const ids = Object.keys(layout.touch);
  const overlaps = [];
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      const a = layout.touch[ids[i]];
      const b = layout.touch[ids[j]];
      const depth = a.radius + b.radius - Math.hypot(a.x - b.x, a.y - b.y);
      if (depth > 0.5) overlaps.push({ a: ids[i], b: ids[j], depth: Math.round(depth * 10) / 10 });
    }
  }
  return overlaps;
}

/** Is rect `inner` fully inside `outer` (within tolerance)? Used to prove fitted content stays in its zone. */
export function rectContains(outer, inner, tolerance = 0.5) {
  return inner.x >= outer.x - tolerance && inner.y >= outer.y - tolerance
    && inner.x + inner.w <= outer.x + outer.w + tolerance && inner.y + inner.h <= outer.y + outer.h + tolerance;
}

/** Clamp a horizontally centred span [cx-half, cx+half] into [min,max]; returns the adjusted centre. */
export function clampCentre(cx, half, min, max) {
  if (half * 2 >= max - min) return (min + max) / 2;
  return Math.min(max - half, Math.max(min + half, cx));
}
