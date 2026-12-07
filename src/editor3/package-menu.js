import { t } from "../localization/index.js";
import "../localization/ja-mod-manager.js";
import "../localization/ja-shell.js";
import { spatialMenuTarget } from "../ui-nav.js";

const LIST_TOP = 170;
const LIST_ROWS = 8;
const ROW_HEIGHT = 43;
// The bulk toolbar under the list must stay on screen; the visible list window is
// reduced instead of pushing the bottom controls out of the view.
const LIST_BOTTOM = 539;
const TOP_ROW_GAP = 6;

/**
 * The shared player's-guide fallback reserve pushes the top-band controls below
 * the reserved band (`topInset`, the same `topInsetForReserve` contract the
 * settings/My World layouts already use; 0 = historical geometry). The list is
 * kept below the moved toolbar and its visible row count is clipped so the
 * bottom toolbar never leaves the screen.
 */
function guideTopRowInset(topInset) {
  const inset = Math.max(0, Number(topInset) || 0);
  if (!inset) return 0;
  return Math.min(inset, LIST_BOTTOM - ROW_HEIGHT * 2 - 44);
}

function listTopFor(topInset) {
  const topRow = guideTopRowInset(topInset);
  return topRow ? Math.max(LIST_TOP, topRow + 44 + TOP_ROW_GAP) : LIST_TOP;
}

// Both the title and Sandbox render these controls and hit-test the same bounds.
export function packageMenuButtons(selected, sandbox, topInset = 0) {
  const topRow = guideTopRowInset(topInset);
  const conflict = selected?.source === "user" && selected.bundledCounterpart?.status === "integrity-mismatch";
  const action = sandbox ? "preview" : "launch";
  const buttons = [
    { x: sandbox ? 310 : 446, w: 170, label: t("mod-manager.action.import"), action: "import" },
    { x: 495, w: 170, label: selected?.enabled ? t("mod-manager.action.disable") : t("mod-manager.action.enable"), action: "toggle" },
    { x: 680, w: 170, label: sandbox ? t("mod-manager.action.preview") : t("mod-manager.action.launch"), action },
    { x: 865, w: 170, label: t("mod-manager.action.remove"), action: "remove" },
    { x: 1050, w: 180, label: t("mod-manager.action.close"), action: "close" }
  ].map(button => ({ ...button, y: sandbox ? 575 : button.action === "import" ? 88 : 590, h: 44 }));
  if (!sandbox) buttons.push(
    { x: 310, y: 539, w: 240, h: 44, label: t("mod-manager.action.install-available"), action: "all" },
    { x: 557, y: 539, w: 220, h: 44, label: t("mod-manager.action.update-active"), action: "update" },
    { x: 784, y: 539, w: 226, h: 44, label: t("mod-manager.action.restore-vanilla"), action: "vanilla" },
    { x: 1017, y: 539, w: 213, h: 44, label: t("mod-manager.action.startup"), action: "startup" }
  );
  if (!sandbox) buttons.push({ x: 1017, y: 88, w: 213, h: 44, label: t("dialog.manage-saves"), action: "saves" });
  buttons.push({ x: 630, y: 88, w: 192, h: 44, label: t("mod-manager.action.create"), action: "create" });
  if (conflict) buttons.push({
    ...(sandbox ? { x: 670, y: 504, w: 220 } : { x: 310, y: 590, w: 170 }),
    h: 44, label: t("mod-manager.action.use-bundled"), action: "bundled"
  });
  if (selected) buttons.push(
    { x: 940, y: 418, w: 56, h: 44, label: t("mod-manager.action.previous"), action: "previous-target" },
    { x: 1166, y: 418, w: 56, h: 44, label: t("mod-manager.action.next"), action: "next-target" }
  );
  if (topRow) for (const button of buttons) {
    if (button.y === 88) button.y = Math.max(button.y, topRow);
  }
  return buttons;
}

export function packageListOffset(length, selected, rows = LIST_ROWS) {
  const visible = Math.max(1, Math.min(LIST_ROWS, Number(rows) || LIST_ROWS));
  return Math.max(0, Math.min(length - visible, selected - Math.floor(visible / 2)));
}

export function packageListRects(length, selected, topInset = 0) {
  const top = listTopFor(topInset);
  const visible = Math.max(1, Math.min(LIST_ROWS, Math.floor((LIST_BOTTOM - top) / ROW_HEIGHT)));
  const start = packageListOffset(length, selected, visible);
  return Array.from({ length: Math.min(length - start, visible) }, (_, offset) => ({
    index: start + offset, x: 325, y: top + offset * ROW_HEIGHT, w: 570, h: ROW_HEIGHT
  }));
}

/** Return a package index or action ID using the same rectangles as rendering and hit testing. */
export function packageMenuDirection(length, selectedIndex, controls, focused, axis, direction, topInset = 0) {
  const listTop = listTopFor(topInset);
  const rows = packageListRects(length, selectedIndex, topInset).map(row => ({ ...row, id: row.index }));
  const actions = controls.filter(action => action.enabled !== false);
  const inList = typeof focused === "number";
  const current = (inList ? rows : actions).find(item => item.id === focused);
  if (!current) return null;
  let items = [...rows, ...actions];
  if (axis === "h") {
    const listBottom = listTop + LIST_ROWS * ROW_HEIGHT;
    const withinListBand = item => item.y >= listTop && item.y < listBottom;
    if (inList) {
      items = actions.filter(action => withinListBand(action)
        && (direction > 0 ? action.x >= current.x + current.w : action.x + action.w <= current.x));
    } else if (withinListBand(current)) {
      // Lower or upper toolbars must not intercept a move between details and the list.
      items = [...rows, ...actions.filter(withinListBand)];
    } else {
      items = actions.filter(action => action.y < current.y + current.h && action.y + action.h > current.y);
    }
  }
  const target = spatialMenuTarget(current, items, axis, direction);
  // The nearest visible row identifies the list. Re-enter at its remembered row.
  return !inList && typeof target?.id === "number" ? selectedIndex : target?.id ?? null;
}

export function packageMenuPointer(packages, selectedIndex, sandbox, x, y, topInset = 0) {
  const button = packageMenuButtons(packages[selectedIndex], sandbox, topInset)
    .find(control => x >= control.x && x < control.x + control.w && y >= control.y && y <= control.y + control.h);
  if (button) return button.action;
  return packageListRects(packages.length, selectedIndex, topInset)
    .find(row => x >= row.x && x < row.x + row.w && y >= row.y && y < row.y + row.h)?.index ?? null;
}

const PACKAGE_SHORTCUTS = new Map([
  ["Escape", "close"], ["KeyM", "close"], ["KeyI", "import"], ["KeyC", "create"],
  ["Enter", "toggle"], ["Space", "toggle"], ["KeyB", "bundled"], ["Delete", "remove"]
]);

export const TITLE_MENU_OFFSET = 130;

export function packageMenuKey(pressed, sandbox) {
  for (const [key, action] of PACKAGE_SHORTCUTS) if (pressed.has(key)) return action;
  if (!sandbox && pressed.has("KeyD")) return "saves";
  if (pressed.has("KeyP")) return sandbox ? "preview" : "launch";
  return null;
}
