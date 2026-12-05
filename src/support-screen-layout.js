import { applicationLocalization, t } from "./localization/index.js";
import "./localization/ja-shell.js";
import "./localization/ja-support-screens.js";
import { LANGUAGE_SETTING_INDEX } from "./settings-presentation.js";

export const RESULT_RETURN = Object.freeze({ x: 445, y: 587, w: 390, h: 62 });
export const RECOVERY_RETURN = Object.freeze({ x: 445, y: 430, w: 390, h: 62 });

export const SETTINGS_CATEGORIES = Object.freeze([
  ["game", [2, 21, 10, LANGUAGE_SETTING_INDEX]],
  ["controls", [22, 5, 6, 7]],
  ["display", [0, 1, 3, 4, 8, 9, 11, 12]],
  ["audio", [25, 26, 27, 28, 14, 29, 15]],
  ["mod-and-visibility", [13, 16, 30, 17, 18, 19, 20]],
  ["data", [23, 24]]
].map(([name, entries], index) => Object.freeze({
  id: index,
  get label() { return t("settings.category." + name); },
  entries: Object.freeze(entries)
})));

export const SETTINGS_PANEL = Object.freeze({ x: 56, y: 24, w: 1168, h: 672 });

export function menuLineHeight(size, resolveTextSize) {
  return Math.ceil(resolveTextSize(size) * 1.22);
}

const segmenters = new Map();

function segments(value, locale, granularity) {
  if (!Intl.Segmenter) return value;
  const key = locale + "." + granularity;
  if (!segmenters.has(key)) segmenters.set(key, new Intl.Segmenter(locale, { granularity }));
  return Array.from(segmenters.get(key).segment(value), item => item.segment);
}

function wrapLine(copy, size, maxWidth, weight, measure, locale) {
  if (measure(copy, size, weight) <= maxWidth) return [copy];
  const lines = [];
  let line = "";
  const granularity = locale === "ja" ? "grapheme" : "word";
  function append(part) {
    if (line && measure(line + part, size, weight) > maxWidth) {
      lines.push(line.trimEnd());
      line = "";
    }
    if (line || part.trim()) line += part;
  }
  for (const part of segments(copy, locale, granularity)) {
    if (measure(part, size, weight) <= maxWidth) append(part);
    else for (const character of segments(part, locale, "grapheme")) append(character);
  }
  if (line) lines.push(line.trimEnd());
  return lines;
}

export function wrapMenuText(value, size, maxWidth, weight, measure, locale = applicationLocalization.locale) {
  return String(value ?? "").split(/\r?\n/u).flatMap(copy => wrapLine(copy, size, maxWidth, weight, measure, locale));
}

export function settingsPageIndices(page = 0) {
  return SETTINGS_CATEGORIES[page]?.entries ?? SETTINGS_CATEGORIES[0].entries;
}

const SETTINGS_TYPE = Object.freeze({ title: 26, tab: 16, label: 18, value: 18, description: 16, guide: 15, control: 18 });

export function settingsLayout({ page, focus, tabFocus, scrollStart = 0, isSmartphone, uiSize, headerReserve = 0, entries, description, guide, measure, resolveTextSize }) {
  const x = SETTINGS_PANEL.x + 30;
  const width = SETTINGS_PANEL.w - 60;
  const right = x + width;
  const bottom = SETTINGS_PANEL.y + SETTINGS_PANEL.h;
  // Fonts come from the selected text scale. UI size only allocates padding and target area.
  const uiStep = uiSize === "xlarge" ? 2 : uiSize === "large" ? 1 : 0;
  const targetHeight = (isSmartphone ? 48 : 44) + uiStep * 6;
  const gap = 6 + uiStep;
  const lineHeight = Object.fromEntries(Object.entries(SETTINGS_TYPE).map(([key, size]) => [key, menuLineHeight(size, resolveTextSize)]));
  const title = { x, y: SETTINGS_PANEL.y + 14 + lineHeight.title / 2 };
  // `headerReserve` is the view-space y below which the screen content must start
  // (0/absent = historical geometry). It carries the DOM player's-guide shortcut
  // reservation so the tab row is never covered by the overlay.
  const reservedTop = Number.isFinite(headerReserve) ? Math.max(0, headerReserve) : 0;
  const tabTop = Math.max(title.y + lineHeight.title / 2 + 9, reservedTop);
  const tabPadding = 22 + 4 * uiStep;
  const tabWidths = SETTINGS_CATEGORIES.map(tab => Math.ceil(measure(tab.label, SETTINGS_TYPE.tab, "800")) + tabPadding);
  const tabSpace = width - gap * (tabWidths.length - 1);
  const tabSurplus = tabSpace - tabWidths.reduce((sum, item) => sum + item, 0);
  const tabColumns = tabSurplus >= 0 ? SETTINGS_CATEGORIES.length : 3;
  let tabX = x;
  const tabs = SETTINGS_CATEGORIES.map((tab, index) => {
    if (index % tabColumns === 0) tabX = x;
    const w = tabSurplus >= 0 ? tabWidths[index] + tabSurplus / tabColumns : (width - gap * (tabColumns - 1)) / tabColumns;
    const rect = { ...tab, x: tabX, w, lines: wrapMenuText(tab.label, SETTINGS_TYPE.tab, w - tabPadding, "800", measure) };
    tabX += w + gap;
    return rect;
  });
  const tabHeight = Math.max(targetHeight, Math.max(...tabs.map(tab => tab.lines.length)) * lineHeight.tab + 15);
  for (const tab of tabs) {
    tab.y = tabTop + Math.floor(tab.id / tabColumns) * (tabHeight + gap);
    tab.h = tabHeight;
  }
  const rowsTop = tabs.at(-1).y + tabHeight + 11;
  const returnLabel = t("dialog.back");
  const returnWidth = Math.min(360, Math.max(180 + uiStep * 10, measure(returnLabel, SETTINGS_TYPE.control, "800") + 24));
  const returnLines = wrapMenuText(returnLabel, SETTINGS_TYPE.control, returnWidth - 24, "800", measure);
  const returnHeight = Math.max(targetHeight, returnLines.length * lineHeight.control + 13);
  const guideLines = wrapMenuText(guide, SETTINGS_TYPE.guide, width - returnWidth - 30, "500", measure);
  const footerHeight = Math.max(returnHeight, Math.max(2, guideLines.length) * lineHeight.guide + 7);
  const footer = { x, y: bottom - 11 - footerHeight / 2, lines: guideLines };
  const returnButton = { x: right - returnWidth, y: footer.y - returnHeight / 2, w: returnWidth, h: returnHeight, lines: returnLines };
  const descriptionLines = wrapMenuText(description, SETTINGS_TYPE.description, width - 40, "500", measure);
  const descriptionHeight = Math.max(58, Math.max(2, descriptionLines.length) * lineHeight.description + 14);
  const descriptionBox = { x, y: bottom - 20 - footerHeight - descriptionHeight, w: width, h: descriptionHeight, lines: descriptionLines };
  const rowBudget = descriptionBox.y - 10 - rowsTop;
  const scrollWidth = 56 + uiStep * 6;
  const itemWidth = width - scrollWidth - 12;
  const labelX = x + 34;
  const valueRight = x + itemWidth - 22;
  const valueWidth = itemWidth * 0.32;
  const labelWidth = valueRight - valueWidth - labelX - 24;
  const ids = settingsPageIndices(page);
  const rowModels = ids.map((id, index) => {
    const entry = entries[id];
    const label = wrapMenuText(entry.label, SETTINGS_TYPE.label, labelWidth, "800", measure);
    const value = wrapMenuText(entry.displayValue, SETTINGS_TYPE.value, valueWidth, "800", measure);
    const valueTextWidth = Math.max(...value.map(line => measure(line, SETTINGS_TYPE.value, "800")));
    const height = Math.max(targetHeight, Math.max(label.length * lineHeight.label, value.length * lineHeight.value) + 12 + 2 * uiStep);
    return { ...entry, id, index, x, w: itemWidth, h: height, label, value, labelX, valueRight, valueWidth, valueTextWidth };
  });
  const focusIndex = Math.max(0, ids.indexOf(focus));
  let start = Math.max(0, Math.min(focusIndex, scrollStart));
  let end = start;
  let usedHeight = 0;
  for (; end < rowModels.length; end += 1) {
    usedHeight += rowModels[end].h + gap;
    if (usedHeight - gap > rowBudget) {
      if (end > focusIndex) break;
      while (start < end && usedHeight - gap > rowBudget) usedHeight -= rowModels[start++].h + gap;
    }
  }
  let y = rowsTop;
  const rows = rowModels.slice(start, end).map(row => {
    const rect = { ...row, y };
    y += row.h + gap;
    return rect;
  });
  const scroll = (id, top) => ({ id, x: right - scrollWidth, y: top, w: scrollWidth, h: returnHeight });
  return {
    page, focus, tabFocus, scrollStart: start, title, tabs, rows, description: descriptionBox, footer, returnButton, type: SETTINGS_TYPE, lineHeight,
    previous: start ? scroll(ids[start - 1], rowsTop) : null,
    next: end < ids.length ? scroll(ids[end], descriptionBox.y - 10 - returnHeight) : null
  };
}

export const NUMERIC_BUTTONS = Object.freeze([
  ["direct", "settings.numeric.direct"],
  ["random", "settings.numeric.random"],
  ["reset", "settings.numeric.reset"],
  ["accept", "dialog.confirm"],
  ["cancel", "dialog.cancel"]
].map(([id, key], i) => Object.freeze({
  id, get label() { return t(key); }, x: 222 + i * 171, y: 480, w: 152, h: 55
})));

export function numericDigitAt({ start, spacing, count }, x, y) {
  if (!count || y < 244 || y >= 430) return -1;
  const index = spacing ? Math.round((x - start) / spacing) : 0;
  if (index < 0 || index >= count || Math.abs(x - (start + index * spacing)) > 30) return -1;
  return index;
}
