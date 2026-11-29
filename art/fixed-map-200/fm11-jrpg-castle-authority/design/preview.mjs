// FM-11 layout preview renderer (authoring aid / review evidence, not a runtime asset).
//
// Renders a flat top-down map of a compiled layout: Standard Tiles material
// colours for terrain (with the authored tint / HSV adjustment approximated),
// Core objects as footprint blocks (red edge = blocking), decorations as dots,
// and authored lights as a soft glow. It is a design aid; the game screenshots
// remain the visual evidence of record.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";
import { compileLayout, derivedCollision } from "../../../../tools/fixed-map-200/layout-compiler.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "..");
const materialSet = JSON.parse(readFileSync(path.join(ROOT, "generated/yu-standard-tiles/visuals/material-set.json"), "utf8"));
const SET = Array.isArray(materialSet) ? materialSet[0] : materialSet;
const COLORS = new Map();
for (const row of [...Object.values(SET.floors), ...Object.values(SET.walls)]) COLORS.set(row.id, row.color || row.representativeColor);

const hex = value => [1, 3, 5].map(index => parseInt(value.slice(index, index + 2), 16));
const hashColor = text => {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const hue = ((h >>> 0) % 360) / 360;
  const f = (n, k = (n + hue * 12) % 12) => 0.55 - 0.35 * Math.max(Math.min(k - 3, 9 - k, 1), -1);
  return [f(0), f(8), f(4)].map(v => Math.round(Math.min(1, Math.max(0, v)) * 255));
};
function material(binding) {
  const id = binding.materialSet ? binding.material : binding.asset;
  let color = hex(COLORS.get(id) || "#808080");
  const appearance = binding.appearance;
  if (appearance?.tint) { const t = hex(appearance.tint); color = color.map((v, i) => Math.round(v * 0.45 + t[i] * 0.55)); }
  if (appearance?.hsv) {
    const value = appearance.hsv.value ?? 1, saturation = appearance.hsv.saturation ?? 1;
    const grey = (color[0] + color[1] + color[2]) / 3;
    color = color.map(v => Math.round(Math.min(255, Math.max(0, (grey + (v - grey) * saturation) * value))));
  }
  return color;
}

export function previewPng(source, { cell = 10 } = {}) {
  const resource = compileLayout(source);
  const { width, height } = resource.space;
  const { tileMap } = resource;
  const collision = derivedCollision(resource);
  const png = new PNG({ width: width * cell, height: height * cell });
  const put = (x, y, [r, g, b], a = 1) => {
    if (x < 0 || y < 0 || x >= png.width || y >= png.height) return;
    const o = (y * png.width + x) * 4;
    png.data[o] = Math.round(png.data[o] * (1 - a) + r * a);
    png.data[o + 1] = Math.round(png.data[o + 1] * (1 - a) + g * a);
    png.data[o + 2] = Math.round(png.data[o + 2] * (1 - a) + b * a);
    png.data[o + 3] = 255;
  };
  const block = (cx, cy, w, h, color, a = 1) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) put(cx + x, cy + y, color, a); };
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = y * width + x;
    const wall = tileMap.terrain[i] === 2;
    const binding = wall ? tileMap.bindings.wall[tileMap.wall[i]] : tileMap.bindings.floor[tileMap.floor[i]];
    let color = material(binding);
    if (wall) color = color.map(v => Math.round(v * 0.62));
    block(x * cell, y * cell, cell, cell, color);
  }
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = y * width + x;
    const kind = collision.objectKind[i];
    if (kind) {
      const color = hashColor(kind.asset);
      block(x * cell + 1, y * cell + 1, cell - 2, cell - 2, color);
      if (kind.collision === "blocking") { for (let k = 1; k < cell - 1; k++) { put(x * cell + k, y * cell + 1, [150, 30, 30]); put(x * cell + k, y * cell + cell - 2, [150, 30, 30]); put(x * cell + 1, y * cell + k, [150, 30, 30]); put(x * cell + cell - 2, y * cell + k, [150, 30, 30]); } }
    }
    if (tileMap.decoration[i]) block(x * cell + cell / 2 - 1, y * cell + cell / 2 - 1, 3, 3, [250, 250, 250], 0.85);
  }
  for (const light of source.scene?.lighting?.lights || []) {
    const r = light.radius * cell;
    const lx = light.x * cell, ly = light.y * cell;
    const [lr, lg, lb] = hex(light.color);
    for (let y = Math.floor(ly - r); y <= ly + r; y++) for (let x = Math.floor(lx - r); x <= lx + r; x++) {
      const d = Math.hypot(x - lx, y - ly) / r;
      if (d < 1) put(x, y, [lr, lg, lb], 0.22 * light.intensity * (1 - d));
    }
  }
  return PNG.sync.write(png);
}
