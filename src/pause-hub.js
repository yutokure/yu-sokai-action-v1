import { t } from "./localization/index.js";
import "./localization/ja-pause.js";
import "./localization/ja-support-screens.js";

// GF-S..GF-AA: Pause hub model (no DOM or canvas).
//
// The Pause screen is a HUB, not an enemy-detail screen. This module owns the state / routing / back-stack /
// Enemy Scan snapshot / input-device focus ownership; main.js owns drawing and the side effects (switchWeapon,
// openMap, ...). Nothing here touches game simulation, RNG, map or audio.
//
//   page model      Overview | Character | Enemies | Map | Music | Settings | System
//   primary escape  Resume (Esc / B / P / the persistent Resume button), never a page
//   destructive     Return to Title lives only on System and always asks first
//   enemy selection belongs to Enemy Scan only (hub.scan); entering Pause selects nothing

export const PAUSE_PAGES = Object.freeze(["overview", "character", "enemies", "map", "music", "settings", "system"]
  .map(id => Object.freeze({ id, get label() { return t("pause.page." + id); } })));

export const PAUSE_PAGE_IDS = Object.freeze(PAUSE_PAGES.map(page => page.id));
export const PAUSE_HOME_PAGE = "overview";

/** The Return-to-Title confirmation ignores Confirm for this long after it opens (a held / double press cannot fire it). */
export const CONFIRM_ARM_MS = 350;
/** Pointer travel (canvas px) that lets a mouse take focus back from keyboard / gamepad. */
export const POINTER_TAKEOVER_PX = 14;

export function createPauseHub() {
  return {
    page: PAUSE_HOME_PAGE,
    tabFocus: null,
    focus: Object.create(null),
    scan: { order: [], selected: -1, stale: true, scroll: 0, facts: null, builds: 0 },
    confirm: null,
    openedAtMs: 0,
    pageChangedAtMs: -1e9,
    pageDir: 0,
    owner: { device: "keyboard", anchorX: 0, anchorY: 0 }
  };
}

/** Called once per pauseGame(). Does NOT run when coming back from Map / Music / Settings / Hero detail. */
export function resetPauseHub(hub, device = "keyboard", pointerX = 0, pointerY = 0) {
  hub.page = PAUSE_HOME_PAGE;
  hub.tabFocus = null;
  hub.focus = Object.create(null);
  hub.scan.order = [];
  hub.scan.selected = -1;
  hub.scan.stale = true;
  hub.scan.scroll = 0;
  hub.scan.facts = null;
  hub.confirm = null;
  hub.openedAtMs = 0;
  hub.pageChangedAtMs = -1e9;
  hub.pageDir = 0;
  noteDevice(hub.owner, device, pointerX, pointerY);
  return hub;
}

export function pageIndex(id) {
  const index = PAUSE_PAGE_IDS.indexOf(id);
  return index >= 0 ? index : 0;
}

export function isPauseSubpage(page) {
  return page !== PAUSE_HOME_PAGE;
}

/** Switch page. Entering Enemies marks the Enemy Scan snapshot stale (rebuilt once, never per frame). */
export function setPage(hub, id, nowMs = 0) {
  const next = PAUSE_PAGE_IDS.includes(id) ? id : PAUSE_HOME_PAGE;
  if (next === hub.page) return false;
  hub.pageDir = Math.sign(pageIndex(next) - pageIndex(hub.page)) || 0;
  hub.pageChangedAtMs = Number(nowMs) || 0;
  hub.page = next;
  hub.confirm = null;
  if (next === "enemies") hub.scan.stale = true;
  return true;
}

export function stepPage(hub, direction, nowMs = 0) {
  const dir = Math.sign(Number(direction)) || 0;
  if (!dir) return false;
  const count = PAUSE_PAGE_IDS.length;
  const changed = setPage(hub, PAUSE_PAGE_IDS[(pageIndex(hub.page) + dir + count) % count], nowMs);
  if (changed) hub.pageDir = dir; // wrapping (System -> Overview) still travels in the pressed direction
  return changed;
}

/**
 * Items of a page's own list (Enemies uses hub.scan instead). Ids are the action ids main.js dispatches.
 * ctx: { weapon: "sword"|"gun", musicFallbackVisible: bool, hasMap: bool }
 */
export function pageItems(page, ctx = {}) {
  switch (page) {
    case "overview":
      return [
        { id: "resume", label: t("pause.resume"), primary: true },
        { id: "map", label: t("pause.full-map"), enabled: ctx.hasMap !== false },
        { id: "weapon", label: t(ctx.weapon === "sword" ? "pause.switch-gun" : "pause.switch-sword") }
      ];
    case "character":
      return [
        { id: "weapon-sword", label: t("pause.sword"), weapon: "sword", equipped: ctx.weapon === "sword", defaultFocus: ctx.weapon === "sword" },
        { id: "weapon-gun", label: t("pause.gun"), weapon: "gun", equipped: ctx.weapon === "gun", defaultFocus: ctx.weapon === "gun" },
        { id: "hero-detail", label: t("pause.hero-detail") }
      ];
    case "map":
      return [{ id: "map", label: t("pause.open-full-map"), enabled: ctx.hasMap !== false }];
    case "music": {
      const items = [{ id: "music", label: t("pause.music-player") }];
      if (ctx.musicFallbackVisible) items.push({ id: "music-off", label: t("pause.restore-game-bgm") });
      return items;
    }
    case "settings":
      return [{ id: "settings", label: t("pause.open-settings") }];
    case "system":
      return [{ id: "title", label: t("result.return"), destructive: true }];
    default:
      return [];
  }
}

function firstEnabled(items) {
  const found = items.find(item => item.enabled !== false && item.defaultFocus) || items.find(item => item.enabled !== false);
  return found ? found.id : items[0]?.id || "";
}

/** Focused item id of `page`, repaired against the current item list. */
export function focusedItem(hub, page, items) {
  const wanted = hub.focus[page];
  if (wanted && items.some(item => item.id === wanted && item.enabled !== false)) return wanted;
  const fallback = firstEnabled(items);
  hub.focus[page] = fallback;
  return fallback;
}

export function moveFocus(hub, page, items, direction) {
  const dir = Math.sign(Number(direction)) || 0;
  const usable = items.filter(item => item.enabled !== false);
  if (!dir || usable.length === 0) return false;
  const current = focusedItem(hub, page, items);
  const at = Math.max(0, usable.findIndex(item => item.id === current));
  const next = usable[(at + dir + usable.length) % usable.length].id;
  hub.focus[page] = next;
  return next !== current;
}

export function setFocus(hub, page, id) {
  hub.focus[page] = id;
}

// ---------------------------------------------------------------------------------------------
// Confirmation (Return to Title)
// ---------------------------------------------------------------------------------------------

export function openConfirm(hub, id, nowMs) {
  hub.confirm = { id, focus: "cancel", armedAtMs: Number(nowMs) + CONFIRM_ARM_MS };
  return hub.confirm;
}

export function confirmArmed(hub, nowMs) {
  return Boolean(hub.confirm) && Number(nowMs) >= hub.confirm.armedAtMs;
}

export function toggleConfirmFocus(hub) {
  if (hub.confirm) hub.confirm.focus = hub.confirm.focus === "cancel" ? "accept" : "cancel";
}

// ---------------------------------------------------------------------------------------------
// Back-stack. One level up, always the same answer:
//   modal -> closes the modal;  subpage -> Overview;  Overview -> Resume.
// ---------------------------------------------------------------------------------------------

/** @returns "close-confirm" | "overview" | "resume" (and applies the first two). */
export function back(hub, nowMs = 0) {
  if (hub.confirm) {
    hub.confirm = null;
    return "close-confirm";
  }
  if (isPauseSubpage(hub.page)) {
    setPage(hub, PAUSE_HOME_PAGE, nowMs);
    return "overview";
  }
  return "resume";
}

// ---------------------------------------------------------------------------------------------
// Enemy Scan (explicit entry only). One snapshot per entry; never sorted per frame.
// ---------------------------------------------------------------------------------------------

export const SCAN_TIER = Object.freeze({ boss: 0, target: 1, active: 2, near: 3 });
const RECENT_COOLDOWN = 0.4;

/**
 * Meaningful order of the alive enemies (indexes into `enemies`):
 *   1 Boss, 2 current navigation target, 3 recently hit / attacking, 4 nearest, 5 the rest by distance.
 * Uses only state the game already keeps (lastHitTimer, attack windup / cooldown, navigation target).
 * ctx: { px, py, targetId }
 */
export function buildEnemyScanOrder(enemies, ctx = {}) {
  const px = Number(ctx.px) || 0;
  const py = Number(ctx.py) || 0;
  const rows = [];
  for (let index = 0; index < enemies.length; index++) {
    const enemy = enemies[index];
    if (!enemy || !enemy.alive) continue;
    const dist = Math.hypot(enemy.x - px, enemy.y - py);
    let tier = SCAN_TIER.near;
    if (enemy.boss) tier = SCAN_TIER.boss;
    else if (ctx.targetId != null && enemy.id === ctx.targetId) tier = SCAN_TIER.target;
    else if (enemy.lastHitTimer > 0 || enemy.attackPending || enemy.attackWindup > 0 || enemy.attackCooldown > RECENT_COOLDOWN) tier = SCAN_TIER.active;
    rows.push({ index, tier, dist, id: enemy.id ?? index });
  }
  rows.sort((a, b) => a.tier - b.tier || a.dist - b.dist || a.id - b.id);
  return rows;
}

/** Rebuild the snapshot when stale. Selection starts on the first (most relevant) row. Returns true if rebuilt. */
export function ensureEnemyScan(hub, enemies, ctx) {
  if (!hub.scan.stale) return false;
  hub.scan.order = buildEnemyScanOrder(enemies, ctx);
  hub.scan.selected = hub.scan.order.length ? hub.scan.order[0].index : -1;
  hub.scan.scroll = 0;
  hub.scan.facts = null;
  hub.scan.builds += 1;
  hub.scan.stale = false;
  return true;
}

export function scanPosition(hub) {
  return hub.scan.order.findIndex(row => row.index === hub.scan.selected);
}

export function moveScan(hub, direction) {
  const dir = Math.sign(Number(direction)) || 0;
  const count = hub.scan.order.length;
  if (!dir || count === 0) return false;
  const at = Math.max(0, scanPosition(hub));
  hub.scan.selected = hub.scan.order[(at + dir + count) % count].index;
  return true;
}

export function selectScanEnemy(hub, enemyIndex) {
  if (hub.scan.order.some(row => row.index === enemyIndex)) {
    hub.scan.selected = enemyIndex;
    return true;
  }
  return false;
}

/** Keep the selected row inside a window of `rows` rows. */
export function scanWindowStart(hub, rows) {
  const at = Math.max(0, scanPosition(hub));
  const maxStart = Math.max(0, hub.scan.order.length - rows);
  let start = Math.min(hub.scan.scroll, maxStart);
  if (at < start) start = at;
  else if (at >= start + rows) start = at - rows + 1;
  hub.scan.scroll = Math.max(0, Math.min(maxStart, start));
  return hub.scan.scroll;
}

// ---------------------------------------------------------------------------------------------
// Focus ownership: the LAST MEANINGFUL input device owns focus. A mouse that merely jitters (or sits still while
// the keyboard / gamepad drives) never steals it; real travel, a click or a touch does.
// ---------------------------------------------------------------------------------------------

export function noteDevice(owner, device, pointerX, pointerY) {
  owner.device = device;
  owner.anchorX = Number(pointerX) || 0;
  owner.anchorY = Number(pointerY) || 0;
}

export function pointerMayTakeFocus(owner, pointerX, pointerY) {
  if (owner.device === "mouse" || owner.device === "touch") return true;
  return Math.hypot((Number(pointerX) || 0) - owner.anchorX, (Number(pointerY) || 0) - owner.anchorY) >= POINTER_TAKEOVER_PX;
}

export function ownerShowsFocus() {
  return true; // focus is ALWAYS visible (ring + marker), whatever the device; kept as a named rule for tests
}
