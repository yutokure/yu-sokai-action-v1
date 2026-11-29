// Global UI direction repeat glue (GF-B).
//
// Sits between the raw held/edge direction inputs (keyboard, D-pad, stick) and
// the GF-A repeat helper in ui-repeat.js. It has no DOM access and no imports
// other than ui-repeat.js so it can be unit tested with deterministic time.
//
// Per UI frame the caller does:
//   uiNavBeginFrame(nav, { h, v }, nowMs)   // combined direction per axis
//   uiNavStep(nav, axis, scope, mode)       // 0 or +-1, from each menu handler
//   uiNavEndFrame(nav)                      // resets axes nobody consumed
//
// Only discrete UI cursor / value navigation may call uiNavStep. Confirm,
// destructive actions, attack, gameplay movement and continuous map panning
// must keep reading edge or held input directly.

import { createUiRepeat, resetUiRepeat, uiRepeatStep } from "./ui-repeat.js";

// Stick deflection (after the gamepad deadzone rescale, 0..1) that counts as a
// digital menu direction. High enough that drift never reaches it.
export const UI_NAV_STICK_THRESHOLD = 0.6;

const AXES = ["h", "v"];

/** Two opposing booleans -> -1 / 0 / +1. Both held (or neither) is 0. */
export function combineUiDirection(negative, positive) {
  if (Boolean(negative) === Boolean(positive)) return 0;
  return negative ? -1 : 1;
}

/** Digitise a stick on its dominant axis only (no diagonals). */
export function stickUiDirections(x, y, threshold = UI_NAV_STICK_THRESHOLD) {
  const sx = Number(x) || 0;
  const sy = Number(y) || 0;
  const ax = Math.abs(sx);
  const ay = Math.abs(sy);
  if (ax >= threshold && ax > ay) return { h: Math.sign(sx), v: 0 };
  if (ay >= threshold && ay > ax) return { h: 0, v: Math.sign(sy) };
  return { h: 0, v: 0 };
}

function emptyAxis() {
  return { scope: "", blockedDir: 0 };
}

export function createUiNav() {
  return {
    repeat: createUiRepeat(),
    frame: { h: 0, v: 0 },
    prev: { h: 0, v: 0 },
    touched: { h: false, v: false },
    axis: { h: emptyAxis(), v: emptyAxis() },
    nowMs: 0
  };
}

export function uiNavBeginFrame(nav, directions, nowMs) {
  nav.frame.h = Math.sign(Number(directions?.h)) || 0;
  nav.frame.v = Math.sign(Number(directions?.v)) || 0;
  nav.touched.h = false;
  nav.touched.v = false;
  nav.nowMs = Number.isFinite(Number(nowMs)) ? Number(nowMs) : nav.nowMs;
}

function releaseAxis(nav, axis) {
  resetUiRepeat(nav.repeat, axis);
  nav.axis[axis].scope = "";
  nav.axis[axis].blockedDir = 0;
}

/**
 * @returns -1 / 0 / +1: the direction the cursor should step this frame.
 * A direction that was already held when the scope changed (screen change,
 * overlay opened, row changed) is swallowed until released or reversed, so
 * holding a key never leaks into the next menu.
 */
export function uiNavStep(nav, axis, scope, mode = "normal") {
  if (!nav || !AXES.includes(axis)) return 0;
  nav.touched[axis] = true;
  const dir = nav.frame[axis];
  const slot = nav.axis[axis];
  if (!dir) {
    releaseAxis(nav, axis);
    return 0;
  }
  const scopeKey = String(scope ?? "");
  if (slot.blockedDir) {
    if (slot.blockedDir === dir && slot.scope === scopeKey) return 0;
    slot.blockedDir = 0;
  }
  if (slot.scope !== scopeKey && nav.prev[axis] === dir) {
    slot.scope = scopeKey;
    slot.blockedDir = dir;
    resetUiRepeat(nav.repeat, axis);
    return 0;
  }
  slot.scope = scopeKey;
  return uiRepeatStep(nav.repeat, axis, scopeKey, dir, nav.nowMs, { mode }) ? dir : 0;
}

export function uiNavEndFrame(nav) {
  for (const axis of AXES) {
    if (!nav.touched[axis]) releaseAxis(nav, axis);
    nav.prev[axis] = nav.frame[axis];
  }
}

/** Drop all repeat/block state (pause, resume, transient input clear). */
export function resetUiNav(nav) {
  resetUiRepeat(nav.repeat);
  for (const axis of AXES) {
    nav.axis[axis].scope = "";
    nav.axis[axis].blockedDir = 0;
  }
}

/** Menu history excludes gameplay/persistence. Focus IDs use the pause hub's item contract. */
export function createMenuNavigation() {
  return { trail: [], focus: Object.create(null), scroll: Object.create(null) };
}

export function enterMenu(nav, from, to) {
  if (from === to) return to;
  if (nav.trail.at(-1) !== from) nav.trail = [from];
  const parent = nav.trail.indexOf(to);
  if (parent >= 0) nav.trail.length = parent + 1;
  else nav.trail.push(to);
  return to;
}

export function leaveMenu(nav, current, fallback) {
  if (nav.trail.at(-1) === current) nav.trail.pop();
  else nav.trail.length = 0;
  return nav.trail.at(-1) ?? fallback;
}

/** Keep the repaired focus visible when a screen is restored or its items change. */
export function menuWindowStart(nav, screen, items, visibleCount) {
  const count = Math.max(1, visibleCount);
  const selected = Math.max(0, items.findIndex(item => item.id === nav.focus[screen]));
  const lastStart = Math.max(0, items.length - count);
  const previous = nav.scroll[screen] ?? 0;
  nav.scroll[screen] = Math.max(0, Math.min(selected, lastStart, Math.max(previous, selected - count + 1)));
  return nav.scroll[screen];
}

// The game loop keeps state.screen authoritative. Gamepad mappings and pointer
// ownership use this same list, including DOM, transition and recovery screens.
export const SCREEN_INPUT_ROLE = Object.freeze({
  title: "selection", play: "selection", freeplay: "selection", other: "selection",
  adventures: "selection", special: "selection", detail: "selection", blockdim: "form",
  "mugen-resume": "selection", "mme-hub": "form", "mod-manager": "menu",
  pause: "menu", map: "menu", settings: "settings", "hero-detail": "menu",
  "music-player": "music", "music-eq": "music", "music-deesser": "music", "music-loudness": "music",
  sandbox: "editor", playing: "game", generation: "transition", result: "menu", "diagnostic-safe": "recovery"
});

/** The focused form receives one pad intent per frame. Direction can repeat, activation is edge-only. */
export function menuFormInput(nav, scope, pressed) {
  return {
    vertical: uiNavStep(nav, "v", scope),
    horizontal: uiNavStep(nav, "h", scope),
    confirm: pressed.has("Enter") || pressed.has("Space"),
    cancel: pressed.has("Escape")
  };
}

/** Rectangles use the same coordinates for input and rendering. Items without a target are omitted. */
export function spatialMenuTarget(current, items, axis, direction) {
  if (!current || !direction || !AXES.includes(axis)) return null;
  const horizontal = axis === "h";
  const along = horizontal ? "x" : "y";
  const across = horizontal ? "y" : "x";
  const length = horizontal ? "w" : "h";
  const breadth = horizontal ? "h" : "w";
  const center = current[along] + current[length] / 2;
  const crossCenter = current[across] + current[breadth] / 2;
  let best = null;
  let bestScore = Infinity;
  for (const item of items) {
    if (item === current || (current.id != null && item.id === current.id) || item.disabled || item.enabled === false
      || item.hidden || item.w <= 0 || item.h <= 0) continue;
    const itemCenter = item[along] + item[length] / 2;
    const advance = (itemCenter - center) * direction;
    if (advance < 1) continue;
    // Controls sharing a row can have different heights, including wrapped labels.
    if (itemCenter < current[along] + current[length] && itemCenter > current[along]
      && center < item[along] + item[length] && center > item[along]) continue;
    const overlap = Math.min(current[across] + current[breadth], item[across] + item[breadth])
      - Math.max(current[across], item[across]);
    const crossDistance = Math.abs(item[across] + item[breadth] / 2 - crossCenter);
    const gap = Math.max(0, advance - (current[length] + item[length]) / 2);
    const score = gap + 0.25 * advance + (overlap > 0 ? 0.3 * crossDistance : crossDistance + 1.7 * -overlap + 20);
    if (score < bestScore) {
      best = item;
      bestScore = score;
    }
  }
  return best;
}

const MENU_CONTROL = "button, select, input:not([type=hidden]), textarea, a[href], [data-menu-nav]";

export function menuControlAvailable(root, control) {
  return Boolean(control?.matches?.(MENU_CONTROL) && root.contains(control)
    && !control.matches(":disabled, [aria-disabled=true]") && !control.closest("[hidden], [inert]")
    && control.getClientRects().length && control.ownerDocument.defaultView.getComputedStyle(control).visibility === "visible");
}

export function visibleMenuControls(root) {
  const visible = [...root.querySelectorAll(MENU_CONTROL)].filter(control =>
    (control.tabIndex >= 0 || control.getAttribute("role") === "tab" || control.hasAttribute("data-menu-nav")) && menuControlAvailable(root, control));
  return visible.filter(control => control.getAttribute("role") !== "tabpanel"
    || !visible.some(other => other !== control && control.contains(other)));
}

export function focusMenuControl(control, { reveal = true } = {}) {
  if (!control) return false;
  control.focus({ preventScroll: true });
  if (control.ownerDocument.activeElement !== control) return false;
  if (reveal) control.scrollIntoView({ block: "nearest", inline: "nearest" });
  return true;
}

export function repairMenuFocus(root, ...preferred) {
  if (menuControlAvailable(root, root.ownerDocument.activeElement)) return true;
  return focusMenuControl(preferred.find(control => menuControlAvailable(root, control))
    || visibleMenuControls(root).find(control => control.dataset.menuVariant !== "danger"));
}

function domMenuRect(control) {
  const { x, y, width, height } = control.getBoundingClientRect();
  return { id: control, x, y, w: width, h: height };
}

function focusAdjacentControl(origin, controls, axis, direction) {
  const target = spatialMenuTarget(origin, controls.map(domMenuRect), axis, direction);
  return focusMenuControl(target?.id);
}

export function moveDomMenuFocus(root, axis, direction) {
  if (!direction) return false;
  const active = root.ownerDocument.activeElement;
  if (!menuControlAvailable(root, active)) return repairMenuFocus(root);
  return focusAdjacentControl(domMenuRect(active), visibleMenuControls(root), axis, direction);
}

/** Single-line selects use left/right. Visible candidate lists use up/down while focused. */
export function stepMenuSelect(select, direction) {
  const options = [...select.options].filter(option => !option.disabled && !option.closest("[hidden], optgroup:disabled"));
  const index = options.indexOf(select.selectedOptions[0]);
  const next = index < 0 && direction < 0 ? options.at(-1) : options[index + direction];
  if (!next) return false;
  select.selectedIndex = next.index;
  const { Event } = select.ownerDocument.defaultView;
  select.dispatchEvent(new Event("input", { bubbles: true }));
  select.dispatchEvent(new Event("change", { bubbles: true }));
  return true;
}

export function moveDomMenu(root, axis, direction, { pad = false,
  navigate = () => moveDomMenuFocus(root, axis, direction) } = {}) {
  const active = root.ownerDocument.activeElement;
  if (!menuControlAvailable(root, active)) return repairMenuFocus(root);
  if (active.tagName === "SELECT" && axis === (active.size > 1 ? "v" : "h")) {
    return stepMenuSelect(active, direction) || (active.size > 1 && navigate());
  }
  if (pad && axis === "h" && active.matches("input[type=number], input[type=range]")) {
    const before = active.value;
    try {
      if (direction > 0) active.stepUp(); else active.stepDown();
    } catch {
      return false;
    }
    if (active.value === before) return false;
    const { Event } = root.ownerDocument.defaultView;
    active.dispatchEvent(new Event("input", { bubbles: true }));
    active.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  }
  return navigate();
}

export function handleMenuKey(root, event, move = (axis, dir) => moveDomMenu(root, axis, dir)) {
  if (event.defaultPrevented || event.isComposing || event.keyCode === 229 || event.altKey || event.ctrlKey || event.metaKey) return;
  const active = event.target;
  const textField = active.matches("textarea, input:not([type=button], [type=submit], [type=checkbox], [type=radio], [type=color], [type=file], [type=range])");
  if (event.repeat && ((event.code === "Space" && !textField) || ["Enter", "NumpadEnter"].includes(event.code))) {
    event.preventDefault();
    return;
  }
  if (active.isContentEditable || event.shiftKey) return;
  const axis = ["ArrowLeft", "ArrowRight"].includes(event.key) ? "h"
    : ["ArrowUp", "ArrowDown"].includes(event.key) ? "v" : null;
  if (!axis || (textField && (axis !== "v" || !active.hasAttribute("data-menu-vertical")))
    || (axis === "h" && active.matches("input[type=range]"))) return;
  event.preventDefault();
  event.stopPropagation();
  move(axis, event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 1);
}

/** Keep tab activation, the focused tab, and each pane's navigation position independent. */
export function createMenuTabs(root, tabList, entries, { scroll = root, footer = null, onChange } = {}) {
  let selected = entries[0];
  const positions = new Map();
  tabList.setAttribute("role", "tablist");
  for (const { tab, panel, id } of entries) {
    tab.id ||= `${root.id}-tab-${id}`;
    panel.id ||= `${root.id}-panel-${id}`;
    tab.setAttribute("role", "tab");
    tab.setAttribute("aria-controls", panel.id);
    panel.setAttribute("role", "tabpanel");
    panel.setAttribute("aria-labelledby", tab.id);
    panel.tabIndex = -1;
    panel.dataset.menuNav = "";
  }
  function setTabStop(tab) {
    for (const entry of entries) entry.tab.tabIndex = entry.tab === tab ? 0 : -1;
  }
  function paint() {
    for (const { tab, panel, id } of entries) {
      tab.setAttribute("aria-selected", String(id === selected.id));
      panel.hidden = id !== selected.id;
    }
    setTabStop(selected.tab);
  }
  function focusBody() {
    const saved = positions.get(selected.id);
    const previous = saved?.id ? root.ownerDocument.getElementById(saved.id) : saved?.control;
    const target = menuControlAvailable(selected.panel, previous) && previous.dataset.menuVariant !== "danger" ? previous
      : visibleMenuControls(selected.panel).find(control => control.dataset.menuVariant !== "danger") || selected.panel;
    return focusMenuControl(target, { reveal: target !== selected.panel });
  }
  function moveWithinPane(active, axis, direction) {
    const panel = selected.panel;
    if (active === panel) {
      if (axis !== "v") return false;
      const end = Math.max(0, scroll.scrollHeight - scroll.clientHeight);
      const top = scroll.scrollTop;
      if ((direction < 0 && top > 1) || (direction > 0 && top < end - 1)) {
        const page = Math.max(24, Math.floor(scroll.clientHeight * 0.8));
        scroll.scrollTop = Math.max(0, Math.min(end, top + direction * page));
        return true;
      }
      if (direction < 0) return focusMenuControl(selected.tab);
      return footer ? focusAdjacentControl(domMenuRect(scroll), visibleMenuControls(footer), axis, direction) : false;
    }
    if (focusAdjacentControl(domMenuRect(active), visibleMenuControls(panel), axis, direction)) return true;
    if (axis !== "v") return false;
    if (direction < 0) return focusMenuControl(selected.tab);
    return footer ? focusAdjacentControl(domMenuRect(active), visibleMenuControls(footer), axis, direction) : false;
  }
  root.addEventListener("focusin", event => {
    if (tabList.contains(event.target)) setTabStop(event.target);
    else if (selected.panel.contains(event.target)) {
      positions.set(selected.id, { ...positions.get(selected.id), id: event.target.id, control: event.target });
      setTabStop(selected.tab);
    }
  });
  paint();
  return {
    get active() { return selected.id; },
    select(id, { focus = "tab" } = {}) {
      const next = entries.find(entry => entry.id === id);
      if (!next) return false;
      const changed = selected !== next;
      if (changed) {
        positions.set(selected.id, { ...positions.get(selected.id), top: scroll.scrollTop });
        selected = next;
        paint();
        onChange?.(id);
        scroll.scrollTop = positions.get(id)?.top ?? 0;
      }
      if (focus === "body") focusBody();
      else if (focus === "tab") focusMenuControl(selected.tab);
      return changed;
    },
    move(axis, direction, { pad = false } = {}) {
      const active = root.ownerDocument.activeElement;
      const index = entries.findIndex(entry => entry.tab === active);
      if (index >= 0) {
        if (axis === "h") {
          const next = entries[index + direction];
          if (next) focusMenuControl(next.tab);
          return true;
        }
        if (direction > 0) return focusBody();
        return moveDomMenuFocus(root, axis, direction);
      }
      if (selected.panel.contains(active) && menuControlAvailable(root, active)) {
        moveDomMenu(root, axis, direction, { pad, navigate: () => moveWithinPane(active, axis, direction) });
        return true;
      }
      if (footer?.contains(active) && axis === "v" && direction < 0) return focusBody();
      return false;
    }
  };
}
