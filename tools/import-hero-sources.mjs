import { mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  alphaBounds,
  connectedAlphaComponents,
  copyRegion,
  createPng,
  readPng,
  resizeNearest,
  writePng
} from "./lib/png-tools.mjs";
import { measureCoreAnchor, measureFootAnchor } from "./lib/hero-metrics.mjs";
import { GOLD_HAIR_PALETTE } from "./hero-gold-palette.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const GENERATED_ROOT = join(ROOT, "art", "source", "hero", "_generated", "official-v1");
const SOURCE_ROOT = join(ROOT, "art", "source", "hero");
const ASSET_ROOT = join(ROOT, "assets");
const FRAME_WIDTH = 192;
const FRAME_HEIGHT = 192;
const PIVOT_X = 96;
const PIVOT_Y = 184;
const TARGET_CHARACTER_HEIGHT = 168;
const EDGE_PADDING = 2;
const CARDINAL_DIRECTIONS = Object.freeze(["south", "east", "north", "west"]);
const DIAGONAL_DIRECTIONS = Object.freeze(["south-east", "north-east", "north-west", "south-west"]);

const ACTION_SHEETS = Object.freeze({
  idle: Object.freeze({
    cardinal: "hero-idle-cardinal-transparent.png",
    diagonal: "hero-idle-diagonal-transparent.png"
  }),
  sword: Object.freeze({
    cardinal: "hero-sword-cardinal-transparent.png",
    diagonal: "hero-sword-diagonal-transparent.png"
  }),
  gun: Object.freeze({
    cardinal: "hero-gun-cardinal-transparent.png",
    diagonal: "hero-gun-diagonal-transparent.png"
  }),
  hit: Object.freeze({
    cardinal: "hero-hit-cardinal-transparent.png",
    diagonal: "hero-hit-diagonal-transparent.png"
  })
});

function copyPixels(source, target, targetX, targetY) {
  for (let y = 0; y < source.height; y += 1) {
    for (let x = 0; x < source.width; x += 1) {
      const sourceOffset = (y * source.width + x) * 4;
      if (source.data[sourceOffset + 3] === 0) continue;
      const destinationX = targetX + x;
      const destinationY = targetY + y;
      if (destinationX < 0 || destinationY < 0 || destinationX >= target.width || destinationY >= target.height) {
        throw new Error(`Pixel placement overflow at ${destinationX},${destinationY}`);
      }
      const targetOffset = (destinationY * target.width + destinationX) * 4;
      target.data[targetOffset] = source.data[sourceOffset];
      target.data[targetOffset + 1] = source.data[sourceOffset + 1];
      target.data[targetOffset + 2] = source.data[sourceOffset + 2];
      target.data[targetOffset + 3] = source.data[sourceOffset + 3];
    }
  }
}

function sheetGrid(image, columns, rows, label) {
  const components = connectedAlphaComponents(image, 500)
    .filter(component => component.pixelCount >= 500);
  if (components.length !== columns * rows) {
    throw new Error(`${label}: expected ${columns * rows} sprites, found ${components.length}`);
  }
  const cells = new Map();
  for (const component of components) {
    const column = Math.max(0, Math.min(columns - 1, Math.floor(component.centroid.x * columns / image.width)));
    const row = Math.max(0, Math.min(rows - 1, Math.floor(component.centroid.y * rows / image.height)));
    const key = `${row}:${column}`;
    if (cells.has(key)) throw new Error(`${label}: more than one sprite maps to ${key}`);
    cells.set(key, component);
  }
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      if (!cells.has(`${row}:${column}`)) throw new Error(`${label}: missing sprite ${row}:${column}`);
    }
  }
  return cells;
}

function normalizeCharacter(source, label, lift = 0) {
  const bounds = alphaBounds(source);
  if (!bounds) throw new Error(`${label}: source sprite is empty`);
  const cropped = copyRegion(source, bounds);
  let height = TARGET_CHARACTER_HEIGHT;
  let width = Math.max(1, Math.round(cropped.width * height / cropped.height));
  const maximumWidth = FRAME_WIDTH - EDGE_PADDING * 2;
  if (width > maximumWidth) {
    height = Math.max(1, Math.floor(height * maximumWidth / width));
    width = maximumWidth;
  }
  const resized = resizeNearest(cropped, width, height);
  const core = measureCoreAnchor(resized);
  const foot = measureFootAnchor(resized);
  const targetX = Math.round(PIVOT_X - core.x);
  const targetY = PIVOT_Y - lift - foot.y;
  if (
    targetX < EDGE_PADDING
    || targetY < EDGE_PADDING
    || targetX + resized.width > FRAME_WIDTH - EDGE_PADDING
    || targetY + resized.height > FRAME_HEIGHT - EDGE_PADDING
  ) {
    throw new Error(`${label}: normalized sprite does not fit ${FRAME_WIDTH}x${FRAME_HEIGHT}; size=${width}x${height}, target=${targetX},${targetY}`);
  }
  const output = createPng(FRAME_WIDTH, FRAME_HEIGHT);
  copyPixels(resized, output, targetX, targetY);
  return output;
}

function goldVariant(frame) {
  const output = createPng(frame.width, frame.height);
  output.data.set(frame.data);
  const bounds = alphaBounds(frame);
  if (!bounds) return output;
  const core = measureCoreAnchor(frame);
  const hairBottom = bounds.y + Math.round(bounds.height * 0.42);
  const eyeTop = bounds.y + Math.round(bounds.height * 0.18);
  const eyeBottom = bounds.y + Math.round(bounds.height * 0.37);
  const chestTop = bounds.y + Math.round(bounds.height * 0.30);
  const chestBottom = bounds.y + Math.round(bounds.height * 0.60);
  const selected = [];
  for (let y = bounds.y; y < bounds.y + bounds.height; y += 1) {
    for (let x = bounds.x; x < bounds.x + bounds.width; x += 1) {
      const offset = (y * frame.width + x) * 4;
      if (frame.data[offset + 3] === 0) continue;
      const red = frame.data[offset];
      const green = frame.data[offset + 1];
      const blue = frame.data[offset + 2];
      const maximum = Math.max(red, green, blue);
      const minimum = Math.min(red, green, blue);
      const blueMaterial = blue >= red + 9 && blue >= green + 3 && blue >= 26;
      const hair = y <= hairBottom && blueMaterial;
      const eyes = y >= eyeTop && y <= eyeBottom && Math.abs(x - core.x) <= 34 && blue >= red + 18;
      const chestEmblem = y >= chestTop && y <= chestBottom
        && Math.abs(x - core.x) <= 18
        && (blueMaterial || (maximum >= 116 && maximum - minimum <= 82));
      if (hair || eyes || chestEmblem) selected.push({ offset, value: maximum });
    }
  }
  if (!selected.length) throw new Error("Gold mask selected no pixels");
  const valueCounts = new Map();
  for (const { value } of selected) valueCounts.set(value, (valueCounts.get(value) || 0) + 1);
  const paletteIndexByValue = new Map();
  let cumulative = 0;
  for (const [value, count] of [...valueCounts].sort(([left], [right]) => left - right)) {
    const percentile = (cumulative + count / 2) / selected.length;
    paletteIndexByValue.set(value, Math.min(GOLD_HAIR_PALETTE.length - 1, Math.floor(percentile * GOLD_HAIR_PALETTE.length)));
    cumulative += count;
  }
  for (const { offset, value } of selected) {
    const [red, green, blue] = GOLD_HAIR_PALETTE[paletteIndexByValue.get(value)];
    output.data[offset] = red;
    output.data[offset + 1] = green;
    output.data[offset + 2] = blue;
  }
  return output;
}

async function writeCharacterFrame(action, direction, index, normal) {
  await writePng(join(SOURCE_ROOT, "normal", action, direction, `${index}.png`), normal);
  await writePng(join(SOURCE_ROOT, "gold", action, direction, `${index}.png`), goldVariant(normal));
}

async function importOneRowSheet(action, filename, directions) {
  const image = await readPng(join(GENERATED_ROOT, filename));
  const cells = sheetGrid(image, directions.length, 1, filename);
  for (let column = 0; column < directions.length; column += 1) {
    const component = cells.get(`0:${column}`);
    const source = copyRegion(image, component.bounds);
    const normal = normalizeCharacter(source, `${action}:${directions[column]}`);
    await writeCharacterFrame(action, directions[column], 0, normal);
  }
}

async function importRunSheet(filename, directions) {
  const image = await readPng(join(GENERATED_ROOT, filename));
  const cells = sheetGrid(image, directions.length, 2, filename);
  for (let phase = 0; phase < 2; phase += 1) {
    for (let column = 0; column < directions.length; column += 1) {
      const direction = directions[column];
      const component = cells.get(`${phase}:${column}`);
      const source = copyRegion(image, component.bounds);
      const normal = normalizeCharacter(source, `run:${direction}:${phase}`, phase === 1 ? 2 : 0);
      await writeCharacterFrame("run", direction, phase, normal);
    }
  }
}

function fitToCanvas(source, canvasWidth, canvasHeight, padding = 4) {
  const bounds = alphaBounds(source);
  if (!bounds) throw new Error("Standalone asset is empty");
  const cropped = copyRegion(source, bounds);
  const scale = Math.min(
    (canvasWidth - padding * 2) / cropped.width,
    (canvasHeight - padding * 2) / cropped.height
  );
  const width = Math.max(1, Math.round(cropped.width * scale));
  const height = Math.max(1, Math.round(cropped.height * scale));
  const resized = resizeNearest(cropped, width, height);
  const output = createPng(canvasWidth, canvasHeight);
  copyPixels(resized, output, Math.round((canvasWidth - width) / 2), Math.round((canvasHeight - height) / 2));
  return output;
}

async function importPortraits() {
  const filename = "hero-portrait-pair-transparent.png";
  const image = await readPng(join(GENERATED_ROOT, filename));
  const cells = sheetGrid(image, 2, 1, filename);
  for (const [column, name] of [[0, "normal"], [1, "awakened"]]) {
    const component = cells.get(`0:${column}`);
    const portrait = fitToCanvas(copyRegion(image, component.bounds), 512, 512, 6);
    await writePng(join(ASSET_ROOT, `hero-portrait-${name}.png`), portrait);
  }
}

async function importWeapons() {
  const filename = "hero-weapon-pair-transparent.png";
  const image = await readPng(join(GENERATED_ROOT, filename));
  const cells = sheetGrid(image, 2, 1, filename);
  const sword = fitToCanvas(copyRegion(image, cells.get("0:0").bounds), 128, 40, 4);
  const gun = fitToCanvas(copyRegion(image, cells.get("0:1").bounds), 96, 48, 4);
  await writePng(join(ASSET_ROOT, "hero-weapon-sword.png"), sword);
  await writePng(join(ASSET_ROOT, "hero-weapon-gun.png"), gun);
}

async function main() {
  await mkdir(SOURCE_ROOT, { recursive: true });
  for (const [action, sheets] of Object.entries(ACTION_SHEETS)) {
    await importOneRowSheet(action, sheets.cardinal, CARDINAL_DIRECTIONS);
    await importOneRowSheet(action, sheets.diagonal, DIAGONAL_DIRECTIONS);
  }
  await importRunSheet("hero-run-cardinal-transparent.png", CARDINAL_DIRECTIONS);
  await importRunSheet("hero-run-diagonal-transparent.png", DIAGONAL_DIRECTIONS);
  await importPortraits();
  await importWeapons();
  console.log("Imported 48 independent official hero frames per variant; no direction was mirrored or reconstructed.");
  console.log("Run phase 0 is grounded at y=184; phase 1 is lifted to y=182 with a shared core-X anchor.");
  console.log("Wrote dedicated 512x512 normal/awakened portraits and transparent sword/gun assets.");
}

await main();
