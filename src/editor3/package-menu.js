import { t } from "../localization/index.js";
import "../localization/ja-mod-manager.js";
import "../localization/ja-shell.js";
import { spatialMenuTarget } from "../ui-nav.js";

const LIST_TOP = 170;
const LIST_ROWS = 8;
const ROW_HEIGHT = 43;

// Both the title and Sandbox render these controls and hit-test the same bounds.
export function packageMenuButtons(selected, sandbox) {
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
  return buttons;
}

export function packageListOffset(length, selected) {
  return Math.max(0, Math.min(length - LIST_ROWS, selected - Math.floor(LIST_ROWS / 2)));
}

export function packageListRects(length, selected) {
  const start = packageListOffset(length, selected);
  return Array.from({ length: Math.min(length - start, LIST_ROWS) }, (_, offset) => ({
    index: start + offset, x: 325, y: LIST_TOP + offset * ROW_HEIGHT, w: 570, h: ROW_HEIGHT
  }));
}

/** Return a package index or action ID using the same rectangles as rendering and hit testing. */
export function packageMenuDirection(length, selectedIndex, controls, focused, axis, direction) {
  const rows = packageListRects(length, selectedIndex).map(row => ({ ...row, id: row.index }));
  const actions = controls.filter(action => action.enabled !== false);
  const inList = typeof focused === "number";
  const current = (inList ? rows : actions).find(item => item.id === focused);
  if (!current) return null;
  let items = [...rows, ...actions];
  if (axis === "h") {
    const withinListBand = item => item.y >= LIST_TOP && item.y < LIST_TOP + LIST_ROWS * ROW_HEIGHT;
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

export function packageMenuPointer(packages, selectedIndex, sandbox, x, y) {
  const button = packageMenuButtons(packages[selectedIndex], sandbox)
    .find(control => x >= control.x && x < control.x + control.w && y >= control.y && y <= control.y + control.h);
  if (button) return button.action;
  return packageListRects(packages.length, selectedIndex)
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
