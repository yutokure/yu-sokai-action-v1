// Pause hub geometry (pure). One source of truth for drawing AND pointer / touch hit-testing, authored on the fixed
// 1280x720 logical canvas like the combat HUD layout.
//
//   header   y   0..84   "PAUSED" + world context (left / right) and the persistent Resume button (right)
//   tabs     y  92..136  seven page tabs
//   body     y 156..628  page content
//   footer   y 646..700  input hints
import { PAUSE_PAGE_IDS } from "./pause-hub.js";

export const PAUSE_VIEW = Object.freeze({ width: 1280, height: 720 });
export const PAUSE_MARGIN = 56;

export const PAUSE_LAYOUT = Object.freeze({
  header: Object.freeze({ x: PAUSE_MARGIN, y: 20, w: 1280 - PAUSE_MARGIN * 2, h: 56 }),
  resume: Object.freeze({ x: 1280 - PAUSE_MARGIN - 176, y: 22, w: 176, h: 48 }),
  tabs: Object.freeze({ x: PAUSE_MARGIN, y: 92, w: 1280 - PAUSE_MARGIN * 2, h: 44, gap: 6 }),
  body: Object.freeze({ x: PAUSE_MARGIN, y: 156, w: 1280 - PAUSE_MARGIN * 2, h: 472 }),
  footer: Object.freeze({ x: PAUSE_MARGIN, y: 652, w: 1280 - PAUSE_MARGIN * 2, h: 40 }),
  // Overview: player card (left), world summary (middle), minimap preview (right; also the way into the full map)
  player: Object.freeze({ x: PAUSE_MARGIN, y: 172, w: 560, h: 232 }),
  world: Object.freeze({ x: 660, y: 172, w: 300, h: 232 }),
  preview: Object.freeze({ x: 1280 - PAUSE_MARGIN - 232, y: 172, w: 232, h: 232 }),
  // Map page: larger preview (same drawing) on the right; status + the entry row on the left
  mapPreview: Object.freeze({ x: 1280 - PAUSE_MARGIN - 320, y: 172, w: 320, h: 320 }),
  // Music / Settings / System status block (left, above the action list)
  status: Object.freeze({ x: PAUSE_MARGIN, y: 172, w: 700, h: 230 })
});

/** Seven equal tab rects. */
export function pauseTabRects() {
  const { x, y, w, h, gap } = PAUSE_LAYOUT.tabs;
  const count = PAUSE_PAGE_IDS.length;
  const tabW = (w - gap * (count - 1)) / count;
  return PAUSE_PAGE_IDS.map((id, index) => ({ id, x: x + index * (tabW + gap), y, w: tabW, h }));
}

export const ITEM_H = 52;
export const ITEM_GAP = 10;

/** Where each page's own action list starts. Enemies uses scanRowRects instead. `h` overrides the row height. */
export const ITEM_ORIGIN = Object.freeze({
  overview: Object.freeze({ x: PAUSE_MARGIN, y: 436, w: 340 }),
  character: Object.freeze({ x: 660, y: 220, w: 564, h: 76 }),
  map: Object.freeze({ x: PAUSE_MARGIN, y: 436, w: 340 }),
  music: Object.freeze({ x: PAUSE_MARGIN, y: 436, w: 340 }),
  settings: Object.freeze({ x: PAUSE_MARGIN, y: 436, w: 340 }),
  system: Object.freeze({ x: PAUSE_MARGIN, y: 436, w: 340 })
});

export function itemRects(page, items) {
  const origin = ITEM_ORIGIN[page] || ITEM_ORIGIN.overview;
  return menuRowRects(items, { ...origin, h: origin.h || ITEM_H, gap: ITEM_GAP });
}

/** Rectangles are shared by list painting and hit testing, including scrolled windows. */
export function menuRowRects(items, { x, y, w, h, gap = 0 }, start = 0, count = items.length) {
  const first = Math.max(0, start);
  return items.slice(first, first + count).map((item, row) => ({
    id: item.id, index: first + row, x, y: y + row * (h + gap), w, h
  }));
}

export const SCAN_ROW_H = 44;
export const SCAN_ROW_VISUAL_INSET = 2;
export const SCAN_ROWS = 10;
export const SCAN_LIST = Object.freeze({ x: PAUSE_MARGIN, y: 188, w: 330 });
/** Enemy Scan detail column (right edge): the middle of the screen stays free for the frozen world the scan points at. */
export const SCAN_DETAIL = Object.freeze({ x: 884, y: 176, w: 340, h: 424 });

/** 44px interaction rects for the visible Enemy Scan rows; drawing may inset these to preserve visual spacing. */
export function scanRowRects(start, total) {
  const rects = [];
  const end = Math.min(total, start + SCAN_ROWS);
  for (let order = start; order < end; order++) {
    rects.push({ order, x: SCAN_LIST.x, y: SCAN_LIST.y + (order - start) * SCAN_ROW_H, w: SCAN_LIST.w, h: SCAN_ROW_H });
  }
  return rects;
}

/** Scan rows use half-open edges so a shared pitch boundary belongs to the following row, without overlap or a dead zone. */
export function scanRowHitRect(rects, x, y) {
  return hitRect(rects, x, y);
}

/** Return-to-Title confirmation: two buttons, Cancel (left, default) and Accept (right). */
export const CONFIRM_LAYOUT = Object.freeze({
  panel: Object.freeze({ x: 400, y: 250, w: 480, h: 220 }),
  cancel: Object.freeze({ id: "cancel", x: 430, y: 394, w: 200, h: 52 }),
  accept: Object.freeze({ id: "accept", x: 650, y: 394, w: 200, h: 52 })
});

export function hitRect(rects, x, y) {
  for (const rect of rects) {
    if (x >= rect.x && x < rect.x + rect.w && y >= rect.y && y < rect.y + rect.h) return rect;
  }
  return null;
}

export function pointInRect(rect, x, y) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}
