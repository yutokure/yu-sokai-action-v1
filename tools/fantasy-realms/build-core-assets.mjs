import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";
import { REALMS } from "../../mods/fantasy-realms/world-cards.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const ART = path.join(ROOT, "art", "fantasy-realms");
const OUTPUT = path.join(ROOT, "generated", "fantasy-realms", "fantasy-realms-core");

function setPixel(image, x, y, color, alpha = 255) {
  x = Math.round(x); y = Math.round(y);
  if (x < 0 || y < 0 || x >= image.width || y >= image.height) return;
  const offset = (y * image.width + x) * 4;
  const sourceAlpha = alpha / 255;
  const destinationAlpha = image.data[offset + 3] / 255;
  const outputAlpha = sourceAlpha + destinationAlpha * (1 - sourceAlpha);
  if (!outputAlpha) return;
  for (let channel = 0; channel < 3; channel += 1) image.data[offset + channel] = (color[channel] * sourceAlpha + image.data[offset + channel] * destinationAlpha * (1 - sourceAlpha)) / outputAlpha;
  image.data[offset + 3] = outputAlpha * 255;
}

function circle(image, cx, cy, radius, color, alpha = 255, innerRadius = 0) {
  const minimumX = Math.floor(cx - radius), maximumX = Math.ceil(cx + radius);
  const minimumY = Math.floor(cy - radius), maximumY = Math.ceil(cy + radius);
  for (let y = minimumY; y <= maximumY; y += 1) for (let x = minimumX; x <= maximumX; x += 1) {
    const distance = Math.hypot(x - cx, y - cy);
    if (distance <= radius && distance >= innerRadius) setPixel(image, x, y, color, alpha);
  }
}

function line(image, x0, y0, x1, y1, width, color, alpha = 255) {
  const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.4));
  for (let index = 0; index <= steps; index += 1) {
    const amount = index / steps;
    circle(image, x0 + (x1 - x0) * amount, y0 + (y1 - y0) * amount, width / 2, color, alpha);
  }
}

function tint(color, factor, add = 0) { return color.map(value => Math.max(0, Math.min(255, value * factor + add))); }

async function realmColors() {
  const colors = [];
  for (const [index, realm] of REALMS.entries()) {
    const image = PNG.sync.read(await readFile(path.join(ART, realm.id, "style-anchor.png")));
    const x = Math.floor((.18 + (index % 4) * .19) * image.width) % image.width;
    const y = Math.floor((.24 + Math.floor(index / 4) * .22) * image.height) % image.height;
    const offset = (y * image.width + x) * 4;
    colors.push([image.data[offset], image.data[offset + 1], image.data[offset + 2]]);
  }
  return colors;
}

function sharedMotifs(colors) {
  const image = new PNG({ width: 64 * 12, height: 64 });
  for (let frame = 0; frame < 12; frame += 1) {
    const ox = frame * 64;
    const color = colors[frame];
    const bright = tint(color, 1.25, 18);
    const dark = tint(color, .38);
    circle(image, ox + 32, 58, 8, [2, 5, 9], 105);
    if (frame === 0) {
      circle(image, ox + 32, 31, 23, dark, 245, 17);
      circle(image, ox + 32, 31, 18, bright, 205, 15);
      for (let ray = 0; ray < 8; ray += 1) {
        const angle = ray / 8 * Math.PI * 2;
        line(image, ox + 32 + Math.cos(angle) * 19, 31 + Math.sin(angle) * 19, ox + 32 + Math.cos(angle) * 26, 31 + Math.sin(angle) * 26, 2, bright, 210);
      }
    } else if (frame < 6) {
      circle(image, ox + 32, 39, 17 + frame % 2 * 3, dark, 245, 12 + frame % 2 * 2);
      circle(image, ox + 32, 39, 11, bright, 185, 9);
      line(image, ox + 32, 20, ox + 32, 58, 3, dark, 220);
    } else {
      line(image, ox + 13, 57, ox + 51, 30 - (frame % 3) * 4, 8, dark, 240);
      line(image, ox + 13, 54, ox + 50, 27 - (frame % 3) * 4, 2, bright, 195);
      circle(image, ox + 47, 27 - (frame % 3) * 4, 7, bright, 220, 4);
    }
  }
  return image;
}

function starGateAnimation(colors) {
  const image = new PNG({ width: 96 * 6, height: 96 });
  const average = [0, 1, 2].map(channel => colors.reduce((sum, color) => sum + color[channel], 0) / colors.length);
  for (let frame = 0; frame < 6; frame += 1) {
    const ox = frame * 96;
    const pulse = 1 + Math.sin(frame / 6 * Math.PI * 2) * .14;
    const bright = tint(average, 1.35, 28);
    const dark = tint(average, .34);
    circle(image, ox + 48, 82, 12, [2, 5, 9], 100);
    circle(image, ox + 48, 48, 31 * pulse, dark, 250, 24 * pulse);
    circle(image, ox + 48, 48, 24 * pulse, bright, 170, 21 * pulse);
    circle(image, ox + 48, 48, 18 * pulse, bright, 28 + frame * 8);
    for (let ray = 0; ray < 8; ray += 1) {
      const angle = ray / 8 * Math.PI * 2 + frame * .05;
      line(image, ox + 48 + Math.cos(angle) * 27, 48 + Math.sin(angle) * 27, ox + 48 + Math.cos(angle) * 36, 48 + Math.sin(angle) * 36, 2, bright, 170);
    }
  }
  return image;
}

function gateDust(colors) {
  const image = new PNG({ width: 32, height: 32 });
  const color = [0, 1, 2].map(channel => colors.reduce((sum, value) => sum + value[channel], 0) / colors.length);
  for (let radius = 9; radius >= 1; radius -= 1) circle(image, 16, 16, radius, tint(color, 1.25, 15), 14 + (9 - radius) * 24);
  return image;
}

async function writePng(relative, image) {
  const file = path.join(OUTPUT, relative);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, PNG.sync.write(image));
}

export async function buildCoreAssets() {
  const colors = await realmColors();
  await writePng("assets/props/shared-motifs.png", sharedMotifs(colors));
  await writePng("assets/animations/star-gate-pulse.png", starGateAnimation(colors));
  await writePng("assets/particles/gate-dust.png", gateDust(colors));
  return { realmSources: colors.length, staticProps: 12, animationFrames: 6, particles: 1 };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) console.log(JSON.stringify(await buildCoreAssets(), null, 2));
