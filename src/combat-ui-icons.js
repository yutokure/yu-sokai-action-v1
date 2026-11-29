// GF-K: vector combat icons. Replaces the font dependent glyphs used in the combat HUD
// (weapon "⚔" / "◇", charging "⚡", pause "Ⅱ") so shapes never change with the installed font.
//
// Contract: every drawXxxIcon(ctx, x, y, size, color) draws inside the square [x, x+size] x [y, y+size]
// (stroke widths included), uses only flat fills / strokes of `color` (no gradients, no filter, no blur),
// builds no objects beyond path ops, and restores the context state it touched.
// Pure: no DOM, no globals; ctx is any Canvas2D-like object.

export const ICON_NAMES = Object.freeze(["sword", "gun", "bolt", "pause", "alert"]);

function begin(ctx, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineJoin = "miter";
  ctx.lineCap = "butt";
  ctx.beginPath();
}

/** Diagonal blade (bottom-left grip -> top-right tip), crossguard and pommel. */
export function drawSwordIcon(ctx, x, y, size, color) {
  const s = size;
  begin(ctx, color);
  // blade: tip at the top-right corner, a tapered kite down to the guard
  ctx.moveTo(x + s * 0.94, y + s * 0.06);
  ctx.lineTo(x + s * 0.74, y + s * 0.2);
  ctx.lineTo(x + s * 0.34, y + s * 0.6);
  ctx.lineTo(x + s * 0.4, y + s * 0.66);
  ctx.lineTo(x + s * 0.8, y + s * 0.26);
  ctx.closePath();
  ctx.fill();
  // crossguard (perpendicular to the blade)
  ctx.beginPath();
  ctx.moveTo(x + s * 0.2, y + s * 0.52);
  ctx.lineTo(x + s * 0.28, y + s * 0.44);
  ctx.lineTo(x + s * 0.56, y + s * 0.72);
  ctx.lineTo(x + s * 0.48, y + s * 0.8);
  ctx.closePath();
  ctx.fill();
  // grip + pommel
  ctx.beginPath();
  ctx.moveTo(x + s * 0.36, y + s * 0.64);
  ctx.lineTo(x + s * 0.44, y + s * 0.72);
  ctx.lineTo(x + s * 0.2, y + s * 0.92);
  ctx.lineTo(x + s * 0.1, y + s * 0.84);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Side-on pistol: slide, barrel tip, trigger guard notch and grip. */
export function drawGunIcon(ctx, x, y, size, color) {
  const s = size;
  begin(ctx, color);
  ctx.moveTo(x + s * 0.04, y + s * 0.22);
  ctx.lineTo(x + s * 0.96, y + s * 0.22);
  ctx.lineTo(x + s * 0.96, y + s * 0.5);
  ctx.lineTo(x + s * 0.56, y + s * 0.5);
  ctx.lineTo(x + s * 0.56, y + s * 0.62);
  ctx.lineTo(x + s * 0.44, y + s * 0.62);
  ctx.lineTo(x + s * 0.44, y + s * 0.5);
  ctx.lineTo(x + s * 0.4, y + s * 0.5);
  ctx.lineTo(x + s * 0.34, y + s * 0.88);
  ctx.lineTo(x + s * 0.12, y + s * 0.88);
  ctx.lineTo(x + s * 0.18, y + s * 0.5);
  ctx.lineTo(x + s * 0.04, y + s * 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Lightning bolt (charging). */
export function drawBoltIcon(ctx, x, y, size, color) {
  const s = size;
  begin(ctx, color);
  ctx.moveTo(x + s * 0.62, y + s * 0.04);
  ctx.lineTo(x + s * 0.2, y + s * 0.56);
  ctx.lineTo(x + s * 0.46, y + s * 0.56);
  ctx.lineTo(x + s * 0.34, y + s * 0.96);
  ctx.lineTo(x + s * 0.8, y + s * 0.4);
  ctx.lineTo(x + s * 0.54, y + s * 0.4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Two upright bars (pause). */
export function drawPauseIcon(ctx, x, y, size, color) {
  const s = size;
  begin(ctx, color);
  ctx.rect(x + s * 0.22, y + s * 0.16, s * 0.2, s * 0.68);
  ctx.rect(x + s * 0.58, y + s * 0.16, s * 0.2, s * 0.68);
  ctx.fill();
  ctx.restore();
}

/** Warning triangle with an exclamation cut-out in `cutColor` (HP low / danger marker; shape, not just colour). */
export function drawAlertIcon(ctx, x, y, size, color, cutColor = "#050a13") {
  const s = size;
  begin(ctx, color);
  ctx.moveTo(x + s * 0.5, y + s * 0.06);
  ctx.lineTo(x + s * 0.96, y + s * 0.92);
  ctx.lineTo(x + s * 0.04, y + s * 0.92);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = cutColor;
  ctx.beginPath();
  ctx.rect(x + s * 0.45, y + s * 0.34, s * 0.1, s * 0.32);
  ctx.rect(x + s * 0.45, y + s * 0.73, s * 0.1, s * 0.1);
  ctx.fill();
  ctx.restore();
}

const DRAWERS = Object.freeze({
  sword: drawSwordIcon,
  gun: drawGunIcon,
  bolt: drawBoltIcon,
  pause: drawPauseIcon,
  alert: drawAlertIcon
});

/** Draw by name; returns false for an unknown icon (nothing is drawn). */
export function drawCombatIcon(ctx, name, x, y, size, color) {
  const draw = DRAWERS[name];
  if (!draw) return false;
  draw(ctx, x, y, size, color);
  return true;
}
