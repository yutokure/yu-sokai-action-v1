import { applicationLocalization, t } from "./localization/index.js";
import { languageCopy } from "./localization/language-copy.js";
import "./localization/ja-shell.js";
import { LANGUAGE_SETTING_INDEX, SETTINGS_ENTRY_IDS } from "./settings-presentation.js";
import { COLOR } from "./combat-ui-tokens.js";
import { drawMenuPlate, drawMenuTab } from "./menu-ui.js";
import { pointInRect } from "./pause-layout.js";
import {
  RESULT_RETURN, SETTINGS_PANEL, menuLineHeight, settingsLayout, settingsPageIndices, wrapMenuText
} from "./support-screen-layout.js";

const BOOLEAN_SETTINGS = new Set([1, 2, 3, 6, 7, 8, 9, 17, 18, 19, 20, 21, 30]);
const VOLUME_SETTINGS = new Set([14, 25, 26, 27, 28]);
const DATA_SETTINGS = new Set([23, 24]);

function drawButton(ctx, rect, label, { text, hovered, primary = false, focused = false, size = 18 }) {
  drawMenuPlate(ctx, rect, { hovered: hovered(rect), primary, focused });
  text(label, rect.x + rect.w / 2, rect.y + rect.h / 2, size,
    primary || focused ? COLOR.textGold : COLOR.textPrimary, "center", "800");
}

export function createSettingsView({
  entries, page, focus, tabFocus = null, scrollStart, isSmartphone, uiSize, headerReserve = 0, guide, measure, resolveTextSize
}) {
  const ids = settingsPageIndices(page);
  const selected = ids.includes(focus) ? focus : ids[0];
  const items = entries.map((entry, id) => {
    if (!Array.isArray(entry)) {
      const { kind, value } = entry;
      return { ...entry, displayValue: kind === "choice" ? `‹  ${value}  ›` : value };
    }
    const [label, value] = entry;
    const kind = DATA_SETTINGS.has(id) ? "data" : VOLUME_SETTINGS.has(id) ? "volume" : BOOLEAN_SETTINGS.has(id) ? "toggle" : "choice";
    return {
      label, kind, displayValue: kind === "choice" ? `‹  ${value}  ›` : value,
      busy: id === 24 && value === "読込中", destructive: id === 24 && value === "実行待ち",
      checked: kind === "toggle" && value !== "OFF" && value !== "非表示",
      ratio: kind === "volume" ? Math.min(1, Math.max(0, parseFloat(value) / 100 || 0)) : 0
    };
  });
  const description = selected === LANGUAGE_SETTING_INDEX
    ? languageCopy(applicationLocalization.locale).description
    : t("settings." + SETTINGS_ENTRY_IDS[selected] + ".description");
  return settingsLayout({ page, focus: selected, tabFocus, scrollStart, isSmartphone, uiSize, headerReserve, entries: items,
    description, guide, measure, resolveTextSize });
}

export function drawSettingsScreen(ctx, { view, pointerX, pointerY, text, markerScale = 1 }) {
  const hovered = rect => pointInRect(rect, pointerX, pointerY);
  const { type, lineHeight, title, tabs, page, focus, tabFocus, rows, description, footer, returnButton } = view;
  function drawLines(lines, x, y, role, color, align, weight) {
    const top = y - (lines.length - 1) * lineHeight[role] / 2;
    lines.forEach((line, index) => text(line, x, top + index * lineHeight[role], type[role], color, align, weight));
  }
  drawMenuPlate(ctx, SETTINGS_PANEL, { panel: true, alpha: 0.98 });
  text(t("settings.title"), title.x, title.y, type.title, COLOR.textGold, "left", "900");
  for (const tab of tabs) {
    drawMenuTab(ctx, tab, tab.label, {
      active: page === tab.id, focused: tabFocus === tab.id, hovered: hovered(tab), fontSize: type.tab, markerScale,
      text: (_, x, y, size, color, align, weight) => drawLines(tab.lines, x, y, "tab", color, align, weight)
    });
  }

  for (const row of rows) {
    const selected = tabFocus == null && focus === row.id;
    const cy = row.y + row.h / 2;
    drawMenuPlate(ctx, row, { focused: selected, hovered: hovered(row), destructive: row.destructive, busy: row.busy, markerScale });
    drawLines(row.label, row.labelX, cy, "label", selected ? COLOR.textPrimary : COLOR.textSecondary, "left", selected ? "800" : "700");
    const valueColor = row.busy ? COLOR.textMuted : selected ? COLOR.textGold : COLOR.textPrimary;
    const indicatorRight = row.valueRight - row.valueTextWidth - 18;
    if (row.kind === "volume") {
      const width = Math.min(135, Math.max(0, row.valueWidth - row.valueTextWidth - 24));
      ctx.fillStyle = COLOR.surfaceInset;
      ctx.fillRect(indicatorRight - width, cy - 2, width, 4);
      ctx.fillStyle = COLOR.accentCyan;
      ctx.fillRect(indicatorRight - width, cy - 2, width * row.ratio, 4);
    } else if (row.kind === "toggle" && row.valueWidth - row.valueTextWidth > lineHeight.value + 18) {
      text(row.checked ? "■" : "□", indicatorRight, cy, type.value, row.checked ? COLOR.accentGreen : COLOR.textMuted, "right");
    }
    drawLines(row.value, row.valueRight, cy, "value", valueColor, "right", "800");
  }
  if (view.previous) drawButton(ctx, view.previous, "▲", { text, hovered, size: type.control });
  if (view.next) drawButton(ctx, view.next, "▼", { text, hovered, size: type.control });

  drawMenuPlate(ctx, description, { panel: true, alpha: 0.88 });
  drawLines(description.lines, description.x + 20, description.y + description.h / 2, "description", COLOR.textSecondary, "left", "500");
  drawMenuPlate(ctx, returnButton, { hovered: hovered(returnButton) });
  drawLines(returnButton.lines, returnButton.x + returnButton.w / 2, returnButton.y + returnButton.h / 2,
    "control", COLOR.textPrimary, "center", "800");
  drawLines(footer.lines, footer.x, footer.y, "guide", COLOR.textMuted, "left", "500");
}

const RESULT_PANEL = Object.freeze({ x: 129, y: 60, w: 1022, h: 610 });
const RESULT_LEVEL = Object.freeze({ x: 163, y: 245, w: 954, h: 153 });
const RESULT_EXP = Object.freeze({ x: 163, y: 411, w: 465, h: 118 });
const RESULT_KILLS = Object.freeze({ x: 652, y: 411, w: 465, h: 118 });
export function drawResultScreen(ctx, {
  result, destination, saveStatus, text, measure, formatInteger, resolveTextSize = size => size, pointerX, pointerY,
  returnLabel = t("result.return")
}) {
  const lineHeight = size => menuLineHeight(size, resolveTextSize);
  const drawLines = (lines, x, y, size, color, align, weight) => {
    lines.forEach((line, index) => text(line, x, y + (index - (lines.length - 1) / 2) * lineHeight(size), size, color, align, weight));
  };
  const hovered = rect => pointInRect(rect, pointerX, pointerY);
  const cleared = result.reason === "clear";
  drawMenuPlate(ctx, RESULT_PANEL, { panel: true, alpha: 0.98 });
  text(t("result.title"), 640, 105, 36, COLOR.textGold, "center", "900");
  text(t(cleared ? "result.cleared" : "result.ended"), 640, 155, 20,
    cleared ? COLOR.accentGreen : COLOR.textSecondary, "center", "800");
  const location = wrapMenuText(destination, 16, 920, "600", measure);
  const destinationLines = location.slice(0, 2);
  if (location.length > 2) {
    let last = destinationLines[1];
    while (last.length && measure(last + "…", 16, "600") > 920) last = last.slice(0, -1);
    destinationLines[1] = last + "…";
  }
  drawLines(destinationLines, 640, 204, 16, COLOR.textSecondary, "center", "600");

  drawMenuPlate(ctx, RESULT_LEVEL, { panel: true });
  text(t("result.level"), 185, 274, 16, COLOR.textMuted);
  const gain = `${result.levelGain < 0 ? "−" : "+"}${formatInteger(Math.abs(result.levelGain))}`;
  if (result.gainGlow > 0) {
    const gainWidth = measure(gain, 20, "800");
    ctx.save();
    ctx.globalAlpha *= 0.45 * result.gainGlow;
    ctx.fillStyle = COLOR.keylineStrong;
    ctx.fillRect(1095 - gainWidth, 274 + lineHeight(20) / 2, gainWidth, 2);
    ctx.restore();
  }
  text(gain, 1095, 274, 20, result.gainGlow > 0 ? COLOR.textGold : COLOR.accentGreen, "right", "800");
  const firstLevel = t("result.level-value", { level: formatInteger(result.startLevel) });
  const lastLevel = t("result.level-value", { level: formatInteger(result.endLevel) });
  const levelPair = `${firstLevel} → ${lastLevel}`;
  const levelLines = measure(levelPair, 32, "900") <= 910 ? [levelPair] : [firstLevel, `→ ${lastLevel}`];
  drawLines(levelLines, 640, 343, 32, COLOR.textPrimary, "center", "900");

  const drawMetric = (rect, label, value, color) => {
    drawMenuPlate(ctx, rect, { panel: true });
    text(label, rect.x + 22, rect.y + 22, 15, COLOR.textMuted);
    const lines = wrapMenuText(value, 26, rect.w - 44, "900", measure);
    drawLines(lines, rect.x + rect.w - 22, rect.y + 74, 26, color, "right", "900");
  };
  drawMetric(RESULT_EXP, t("result.exp"), `+${formatInteger(result.totalExp)}`, COLOR.expHigh);
  drawMetric(RESULT_KILLS, t("result.kills"), formatInteger(result.kills), COLOR.textGold);
  text(t("result.segment-summary"), 163, 554, 16, COLOR.textSecondary);
  const safeStatus = ["pending", "saved", "failed"].includes(saveStatus) ? saveStatus : "pending";
  text(t("result.save." + safeStatus), 1117, 554, 16,
    saveStatus === "failed" ? COLOR.dangerSoft : saveStatus === "saved" ? COLOR.accentGreen : COLOR.textMuted, "right");
  drawButton(ctx, RESULT_RETURN, result.active ? t("result.show-all") : returnLabel, { text, hovered, focused: true, primary: true });
}
