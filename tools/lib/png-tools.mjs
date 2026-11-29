import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import pngjs from "pngjs";

const { PNG } = pngjs;

export async function readPng(path) {
  return PNG.sync.read(await readFile(path));
}

export async function writePng(path, image) {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, PNG.sync.write(image, {
    colorType: 6,
    inputColorType: 6,
    bitDepth: 8,
    inputHasAlpha: true,
    deflateLevel: 9,
    deflateStrategy: 3
  }));
}

export function createPng(width, height, color = [0, 0, 0, 0]) {
  const image = new PNG({ width, height, colorType: 6 });
  for (let index = 0; index < width * height; index += 1) {
    const offset = index * 4;
    image.data[offset] = color[0];
    image.data[offset + 1] = color[1];
    image.data[offset + 2] = color[2];
    image.data[offset + 3] = color[3];
  }
  return image;
}

export function alphaBounds(image, rect = { x: 0, y: 0, width: image.width, height: image.height }) {
  let left = rect.x + rect.width;
  let top = rect.y + rect.height;
  let right = rect.x - 1;
  let bottom = rect.y - 1;
  let pixels = 0;
  for (let y = rect.y; y < rect.y + rect.height; y += 1) {
    for (let x = rect.x; x < rect.x + rect.width; x += 1) {
      if (image.data[(y * image.width + x) * 4 + 3] === 0) continue;
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x);
      bottom = Math.max(bottom, y);
      pixels += 1;
    }
  }
  return pixels ? { x: left, y: top, width: right - left + 1, height: bottom - top + 1, pixels } : null;
}

export function connectedAlphaComponents(image, minimumPixels = 1) {
  const visited = new Uint8Array(image.width * image.height);
  const components = [];
  for (let start = 0; start < visited.length; start += 1) {
    if (visited[start] || image.data[start * 4 + 3] === 0) continue;
    visited[start] = 1;
    const stack = [start];
    const pixels = [];
    let left = image.width;
    let top = image.height;
    let right = -1;
    let bottom = -1;
    let sumX = 0;
    let sumY = 0;
    while (stack.length) {
      const index = stack.pop();
      const x = index % image.width;
      const y = Math.floor(index / image.width);
      pixels.push(index);
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x);
      bottom = Math.max(bottom, y);
      sumX += x;
      sumY += y;
      for (let ny = Math.max(0, y - 1); ny <= Math.min(image.height - 1, y + 1); ny += 1) {
        for (let nx = Math.max(0, x - 1); nx <= Math.min(image.width - 1, x + 1); nx += 1) {
          const neighbor = ny * image.width + nx;
          if (visited[neighbor] || image.data[neighbor * 4 + 3] === 0) continue;
          visited[neighbor] = 1;
          stack.push(neighbor);
        }
      }
    }
    if (pixels.length < minimumPixels) continue;
    components.push({
      pixels,
      pixelCount: pixels.length,
      bounds: { x: left, y: top, width: right - left + 1, height: bottom - top + 1 },
      centroid: { x: sumX / pixels.length, y: sumY / pixels.length }
    });
  }
  return components.sort((left, right) => right.pixelCount - left.pixelCount);
}

export function imageFromComponent(image, component) {
  const output = createPng(image.width, image.height);
  for (const index of component.pixels) {
    const offset = index * 4;
    output.data[offset] = image.data[offset];
    output.data[offset + 1] = image.data[offset + 1];
    output.data[offset + 2] = image.data[offset + 2];
    output.data[offset + 3] = image.data[offset + 3];
  }
  return output;
}

export function blit(source, target, sourceRect, targetX, targetY) {
  for (let y = 0; y < sourceRect.height; y += 1) {
    const destinationY = targetY + y;
    if (destinationY < 0 || destinationY >= target.height) continue;
    for (let x = 0; x < sourceRect.width; x += 1) {
      const destinationX = targetX + x;
      if (destinationX < 0 || destinationX >= target.width) continue;
      const sourceOffset = ((sourceRect.y + y) * source.width + sourceRect.x + x) * 4;
      const targetOffset = (destinationY * target.width + destinationX) * 4;
      const alpha = source.data[sourceOffset + 3] / 255;
      if (alpha <= 0) continue;
      const inverse = 1 - alpha;
      target.data[targetOffset] = Math.round(source.data[sourceOffset] * alpha + target.data[targetOffset] * inverse);
      target.data[targetOffset + 1] = Math.round(source.data[sourceOffset + 1] * alpha + target.data[targetOffset + 1] * inverse);
      target.data[targetOffset + 2] = Math.round(source.data[sourceOffset + 2] * alpha + target.data[targetOffset + 2] * inverse);
      target.data[targetOffset + 3] = Math.round((alpha + target.data[targetOffset + 3] / 255 * inverse) * 255);
    }
  }
}

export function copyRegion(source, rect) {
  const output = createPng(rect.width, rect.height);
  for (let y = 0; y < rect.height; y += 1) {
    for (let x = 0; x < rect.width; x += 1) {
      const sourceOffset = ((rect.y + y) * source.width + rect.x + x) * 4;
      const targetOffset = (y * output.width + x) * 4;
      output.data[targetOffset] = source.data[sourceOffset];
      output.data[targetOffset + 1] = source.data[sourceOffset + 1];
      output.data[targetOffset + 2] = source.data[sourceOffset + 2];
      output.data[targetOffset + 3] = source.data[sourceOffset + 3];
    }
  }
  return output;
}

export function imageHash(image) {
  return createHash("sha256")
    .update(`${image.width}x${image.height}:`)
    .update(image.data)
    .digest("hex");
}

export function resizeNearest(source, width, height) {
  const output = createPng(width, height);
  for (let y = 0; y < height; y += 1) {
    const sourceY = Math.min(source.height - 1, Math.floor(y * source.height / height));
    for (let x = 0; x < width; x += 1) {
      const sourceX = Math.min(source.width - 1, Math.floor(x * source.width / width));
      const sourceOffset = (sourceY * source.width + sourceX) * 4;
      const targetOffset = (y * width + x) * 4;
      output.data[targetOffset] = source.data[sourceOffset];
      output.data[targetOffset + 1] = source.data[sourceOffset + 1];
      output.data[targetOffset + 2] = source.data[sourceOffset + 2];
      output.data[targetOffset + 3] = source.data[sourceOffset + 3];
    }
  }
  return output;
}

export function setPixel(image, x, y, color) {
  if (x < 0 || y < 0 || x >= image.width || y >= image.height) return;
  const offset = (Math.floor(y) * image.width + Math.floor(x)) * 4;
  image.data[offset] = color[0];
  image.data[offset + 1] = color[1];
  image.data[offset + 2] = color[2];
  image.data[offset + 3] = color[3] ?? 255;
}

export function fillRect(image, x, y, width, height, color) {
  for (let py = Math.max(0, y); py < Math.min(image.height, y + height); py += 1) {
    for (let px = Math.max(0, x); px < Math.min(image.width, x + width); px += 1) {
      setPixel(image, px, py, color);
    }
  }
}

export function strokeRect(image, x, y, width, height, color, lineWidth = 1) {
  fillRect(image, x, y, width, lineWidth, color);
  fillRect(image, x, y + height - lineWidth, width, lineWidth, color);
  fillRect(image, x, y, lineWidth, height, color);
  fillRect(image, x + width - lineWidth, y, lineWidth, height, color);
}

export function drawLine(image, startX, startY, endX, endY, color, lineWidth = 1) {
  let x0 = Math.round(startX);
  let y0 = Math.round(startY);
  const x1 = Math.round(endX);
  const y1 = Math.round(endY);
  const dx = Math.abs(x1 - x0);
  const sx = x0 < x1 ? 1 : -1;
  const dy = -Math.abs(y1 - y0);
  const sy = y0 < y1 ? 1 : -1;
  let error = dx + dy;
  while (true) {
    fillRect(image, x0 - Math.floor(lineWidth / 2), y0 - Math.floor(lineWidth / 2), lineWidth, lineWidth, color);
    if (x0 === x1 && y0 === y1) break;
    const twice = 2 * error;
    if (twice >= dy) {
      error += dy;
      x0 += sx;
    }
    if (twice <= dx) {
      error += dx;
      y0 += sy;
    }
  }
}

export function drawDirectionArrow(image, centerX, centerY, angle, color = [255, 224, 102, 255]) {
  const length = 18;
  const endX = centerX + Math.cos(angle) * length;
  const endY = centerY + Math.sin(angle) * length;
  drawLine(image, centerX, centerY, endX, endY, color, 2);
  drawLine(image, endX, endY, endX - Math.cos(angle - 0.65) * 6, endY - Math.sin(angle - 0.65) * 6, color, 2);
  drawLine(image, endX, endY, endX - Math.cos(angle + 0.65) * 6, endY - Math.sin(angle + 0.65) * 6, color, 2);
}

const FONT = {
  "A": ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  "B": ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  "C": ["01111", "10000", "10000", "10000", "10000", "10000", "01111"],
  "D": ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  "E": ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  "F": ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  "G": ["01111", "10000", "10000", "10111", "10001", "10001", "01111"],
  "H": ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  "I": ["11111", "00100", "00100", "00100", "00100", "00100", "11111"],
  "J": ["00111", "00010", "00010", "00010", "10010", "10010", "01100"],
  "K": ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  "L": ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  "M": ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  "N": ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  "O": ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  "P": ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  "Q": ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  "R": ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  "S": ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  "T": ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  "U": ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  "V": ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  "W": ["10001", "10001", "10001", "10101", "10101", "10101", "01010"],
  "X": ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  "Y": ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  "Z": ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00010", "00100", "01000", "11111"],
  "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "10000", "11110", "00001", "00001", "11110"],
  "6": ["01110", "10000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00001", "01110"],
  ".": ["00000", "00000", "00000", "00000", "00000", "00110", "00110"],
  "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
  "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
  ":": ["00000", "00110", "00110", "00000", "00110", "00110", "00000"],
  "_": ["00000", "00000", "00000", "00000", "00000", "00000", "11111"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"]
};

export function drawText(image, text, x, y, color = [230, 242, 255, 255], scale = 1) {
  let cursor = x;
  for (const rawCharacter of String(text).toUpperCase()) {
    const glyph = FONT[rawCharacter] || FONT[" "];
    glyph.forEach((row, rowIndex) => {
      [...row].forEach((value, columnIndex) => {
        if (value === "1") fillRect(image, cursor + columnIndex * scale, y + rowIndex * scale, scale, scale, color);
      });
    });
    cursor += 6 * scale;
  }
}
