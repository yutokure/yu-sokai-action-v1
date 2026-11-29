import { drawFlatPlate } from "./combat-ui-chrome.js";
import { COLOR, withAlpha } from "./combat-ui-tokens.js";

export function drawMenuMarker(ctx, x, y, size = 8, color = COLOR.menuFocus) {
  ctx.beginPath();
  ctx.moveTo(x, y - size);
  ctx.lineTo(x + size * 0.9, y);
  ctx.lineTo(x, y + size);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

/** The plate's rect is also its input target. Insets leave the interaction target intact. */
export function drawMenuPlate(ctx, rect, {
  focused = false, hovered = false, primary = false, destructive = false,
  disabled = false, busy = false, panel = false, alpha = 1, visualInset = 0, marker = focused && !panel, markerScale = 1
} = {}) {
  const { x, w } = rect;
  const y = rect.y + visualInset;
  const h = rect.h - visualInset * 2;
  const actionable = !disabled && !busy;
  const hasFocus = actionable && focused;
  const fill = panel ? COLOR.surface : busy ? COLOR.surfaceTop
    : destructive ? (hasFocus ? "#57152c" : COLOR.damageTakenOutline)
    : hasFocus ? "#203657" : hovered && actionable ? COLOR.surfaceTop
    : primary ? "#33281a" : COLOR.surfaceRaised;
  const keyline = hasFocus ? COLOR.menuFocus : busy ? COLOR.textMuted
    : destructive ? (hovered && actionable ? COLOR.danger : COLOR.hpDeep)
    : primary ? COLOR.keylineStrong : panel || (hovered && actionable) ? COLOR.keyline : COLOR.keylineSoft;
  const previousAlpha = ctx.globalAlpha;
  ctx.globalAlpha = previousAlpha * alpha * (disabled ? 0.46 : 1);
  drawFlatPlate(ctx, x, y, w, h, fill, keyline, hasFocus ? 3 : 1, panel ? 10 : 5, undefined, false);
  if (marker && actionable) drawMenuMarker(ctx, x + 7, y + h / 2, Math.min(8 * markerScale, h * 0.29));
  ctx.globalAlpha = previousAlpha;
}

export function drawMenuTab(ctx, rect, label, { active = false, focused = false, hovered = false, text, fontSize = 16, markerScale = 1 } = {}) {
  drawMenuPlate(ctx, rect, { focused, hovered, markerScale, alpha: active || focused ? 1 : 0.8 });
  const underline = active ? 4 : 1;
  ctx.fillStyle = active ? COLOR.keylineStrong : withAlpha(COLOR.keyline, 0.4);
  ctx.fillRect(rect.x + 6, rect.y + rect.h - underline - 4, rect.w - 12, underline);
  text(label, rect.x + rect.w / 2, rect.y + rect.h / 2 - 1, fontSize,
    active ? COLOR.textPrimary : COLOR.textSecondary, "center", active ? "800" : "700");
}

/** Called at the accepting input handler, including native DOM click/submit handlers. */
export function acceptMenuAction(feedback, command) {
  const result = command();
  if (result !== false) feedback?.();
  return result;
}
