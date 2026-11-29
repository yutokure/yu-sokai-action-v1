import { formatColor, hsvToRgb, normalizeColor, parseColor, rgbToHsv, validColor } from "../core-visuals/appearance.js";

export const WORKSHOP_COLOR_SWATCHES = Object.freeze([
  { id: "vermilion", palette: true, hex: "#ed8371" },
  { id: "gold", palette: true, hex: "#e8bc6c" },
  { id: "leaf", palette: true, hex: "#a0e88b" },
  { id: "sky", palette: true, hex: "#83d5ee" },
  { id: "wisteria", palette: true, hex: "#bb91e8" },
  { id: "ivory", palette: true, hex: "#ffffff" },
  { id: "black", hex: "#000000" },
  { id: "red", hex: "#ff0000" },
  { id: "orange", hex: "#ffa500" },
  { id: "yellow", hex: "#ffff00" },
  { id: "green", hex: "#008000" },
  { id: "blue", hex: "#0000ff" },
  { id: "purple", hex: "#800080" },
  { id: "pink", hex: "#ffc0cb" },
  { id: "brown", hex: "#a52a2a" },
  { id: "gray", hex: "#808080" }
].map(color => Object.freeze(color)));

export const WORKSHOP_RECENT_COLOR_LIMIT = 8;

export function workshopColorHex(value, allowAlpha = false) {
  if (typeof value !== "string") return null;
  const text = value.trim();
  const prefixed = text.startsWith("#") ? text : `#${text}`;
  if (!validColor(prefixed) || (!allowAlpha && prefixed.length !== 7)) return null;
  return formatColor(parseColor(normalizeColor(prefixed)));
}

export function workshopColorFromRgb(rgb, previousHue = 0) {
  const hex = formatColor(rgb);
  const displayed = parseColor(hex);
  const hsv = rgbToHsv(displayed);
  if (hsv.saturation === 0) hsv.hue = previousHue;
  return { hex, rgb: displayed, hsv };
}

export function workshopColorFromHsv(hsv, alpha) {
  // Retain the requested hue/saturation/value until a direct RGB/HEX change.
  // Reconstructing these from rounded RGB on every drag step would drift.
  const rgb = { ...hsvToRgb(hsv), alpha };
  return { hex: formatColor(rgb), rgb, hsv };
}

export function workshopColorWithAlpha(color, alpha) {
  const rgb = { ...color.rgb, alpha };
  return { hex: formatColor(rgb), rgb, hsv: color.hsv };
}

export function recordWorkshopColor(recent, hex) {
  return [hex, ...recent.filter(color => color !== hex)].slice(0, WORKSHOP_RECENT_COLOR_LIMIT);
}

function nameKey(value) {
  return value.normalize("NFKC").trim().toLowerCase();
}

export function findWorkshopColorNames(input, colors) {
  const query = nameKey(input);
  if (!query) return { exact: null, matches: colors };
  const tokens = color => [nameKey(color.label), ...(color.alias ? [nameKey(color.alias)] : [])];
  const exact = colors.filter(color => tokens(color).includes(query));
  return { exact: exact.length === 1 ? exact[0] : null,
    matches: exact.length ? exact : colors.filter(color => tokens(color).some(token => token.includes(query))) };
}
