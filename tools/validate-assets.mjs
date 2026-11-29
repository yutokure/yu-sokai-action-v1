import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { alphaBounds, copyRegion, imageHash, readPng } from "./lib/png-tools.mjs";
import { measureCoreAnchor, measureFootAnchor } from "./lib/hero-metrics.mjs";
import {
  HERO_ACTIONS,
  HERO_DIRECTIONS,
  heroFrameId,
  validateHeroManifest
} from "../src/hero-sprites.js";
import {
  GOLD_HAIR_PALETTE,
  goldHairDifferenceStats
} from "./hero-gold-palette.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const REPORT_ROOT = join(ROOT, "reports", "assets");
const MANIFEST_PATH = join(ROOT, "assets", "hero-directional.json");
const IMAGE_LIMIT = 4096;
const FILE_LIMIT = 16 * 1024 * 1024;

function frameRectsOverlap(left, right) {
  return left.x < right.x + right.width
    && left.x + left.width > right.x
    && left.y < right.y + right.height
    && left.y + left.height > right.y;
}

function mirrorHorizontal(image) {
  const output = { width: image.width, height: image.height, data: Buffer.alloc(image.data.length) };
  for (let y = 0; y < image.height; y += 1) {
    for (let x = 0; x < image.width; x += 1) {
      const sourceOffset = (y * image.width + x) * 4;
      const targetOffset = (y * image.width + image.width - x - 1) * 4;
      image.data.copy(output.data, targetOffset, sourceOffset, sourceOffset + 4);
    }
  }
  return output;
}

function footPosition(image) {
  const centerX = image.width / 2;
  let y = -1;
  const rows = new Map();
  for (let py = 0; py < image.height; py += 1) {
    for (let px = 0; px < image.width; px += 1) {
      if (Math.abs(px - centerX) > 48 || image.data[(py * image.width + px) * 4 + 3] === 0) continue;
      const xs = rows.get(py) || [];
      xs.push(px);
      rows.set(py, xs);
    }
  }
  for (const [rowY, xs] of rows) if (xs.length >= 5) y = Math.max(y, rowY);
  const xs = [...rows]
    .filter(([rowY]) => rowY >= y - 7 && rowY <= y)
    .flatMap(([, rowXs]) => rowXs);
  xs.sort((left, right) => left - right);
  return { x: xs.length ? xs[Math.floor(xs.length / 2)] : centerX, y };
}

function add(result, severity, code, message, details = null) {
  result[severity === "error" ? "errors" : "warnings"].push({ code, message, details });
}

async function validate() {
  const result = {
    generatedAt: new Date().toISOString(),
    manifest: "assets/hero-directional.json",
    status: "pending",
    summary: {},
    checks: [],
    errors: [],
    warnings: [],
    variants: {}
  };
  let manifest;
  try {
    manifest = JSON.parse(await readFile(MANIFEST_PATH, "utf8"));
  } catch (error) {
    add(result, "error", "manifest-read", "Hero manifest cannot be parsed.", error.message);
    return result;
  }
  if (!validateHeroManifest(manifest)) {
    add(result, "error", "manifest-runtime-contract", "Hero manifest fails the runtime schema and completeness contract.");
  } else {
    result.checks.push("runtime manifest contract");
  }
  if (manifest.version !== 2) {
    add(result, "error", "manifest-version", "Formal hero builds require manifest version 2.", manifest.version);
  }

  const frameEntries = Object.entries(manifest.frames || {});
  const required = [];
  for (const direction of HERO_DIRECTIONS) {
    for (const [action, specification] of Object.entries(HERO_ACTIONS)) {
      for (let index = 0; index < specification.frames; index += 1) {
        required.push(heroFrameId(action, direction, index));
      }
    }
  }
  for (const id of required) {
    if (!manifest.frames?.[id]) add(result, "error", "required-frame", `Missing required frame ${id}.`);
  }
  result.checks.push(`${required.length} required logical frames`);

  for (const [id, frame] of frameEntries) {
    for (const field of ["x", "y", "width", "height", "pivotX", "pivotY", "index", "duration"]) {
      if (!Number.isInteger(frame[field])) add(result, "error", "integer-geometry", `${id}.${field} must be an integer.`, frame[field]);
    }
    if (frame.x < 0 || frame.y < 0 || frame.width <= 0 || frame.height <= 0
      || frame.x + frame.width > manifest.atlas.width
      || frame.y + frame.height > manifest.atlas.height) {
      add(result, "error", "atlas-bounds", `${id} is outside the declared atlas.`);
    }
    if (frame.pivotX < 0 || frame.pivotX > frame.width || frame.pivotY < 0 || frame.pivotY > frame.height) {
      add(result, "error", "pivot-bounds", `${id} has an invalid foot pivot.`);
    }
  }
  for (let leftIndex = 0; leftIndex < frameEntries.length; leftIndex += 1) {
    for (let rightIndex = leftIndex + 1; rightIndex < frameEntries.length; rightIndex += 1) {
      const [leftId, left] = frameEntries[leftIndex];
      const [rightId, right] = frameEntries[rightIndex];
      if (frameRectsOverlap(left, right)) {
        add(result, "error", "rectangle-overlap", `${leftId} overlaps ${rightId}.`);
      }
    }
  }
  result.checks.push("integer geometry, atlas bounds, pivots, and rectangle overlap");

  const used = new Set();
  for (const [action, directions] of Object.entries(manifest.animations || {})) {
    for (const [direction, ids] of Object.entries(directions || {})) {
      for (const id of ids || []) {
        used.add(id);
        if (!manifest.frames?.[id]) add(result, "error", "broken-reference", `${action}.${direction} references missing ${id}.`);
      }
    }
  }
  for (const [id] of frameEntries) {
    if (!used.has(id)) add(result, "error", "unused-frame", `${id} is declared but unused.`);
  }
  result.checks.push("broken and unused logical references");

  const coverage = new Uint8Array(manifest.atlas.width * manifest.atlas.height);
  const variantImages = {};
  for (const [, frame] of frameEntries) {
    for (let y = frame.y; y < frame.y + frame.height; y += 1) {
      for (let x = frame.x; x < frame.x + frame.width; x += 1) {
        coverage[y * manifest.atlas.width + x] = 1;
      }
    }
  }

  for (const [variant, specification] of Object.entries(manifest.variants || {})) {
    const imagePath = join(ROOT, specification.image.replace(/^\.\//, ""));
    let image;
    try {
      image = await readPng(imagePath);
    } catch (error) {
      add(result, "error", "png-decode", `${variant} atlas cannot be decoded.`, error.message);
      continue;
    }
    const file = await stat(imagePath);
    variantImages[variant] = image;
    result.variants[variant] = {
      image: specification.image,
      width: image.width,
      height: image.height,
      bytes: file.size,
      frameHashes: {}
    };
    if (image.width !== manifest.atlas.width || image.height !== manifest.atlas.height) {
      add(result, "error", "atlas-size", `${variant} atlas does not match manifest dimensions.`);
    }
    if (image.width > IMAGE_LIMIT || image.height > IMAGE_LIMIT) {
      add(result, "error", "image-limit", `${variant} atlas exceeds ${IMAGE_LIMIT}x${IMAGE_LIMIT}.`);
    }
    if (file.size > FILE_LIMIT) {
      add(result, "error", "file-limit", `${variant} atlas exceeds 16MB.`);
    }
    let outsidePixels = 0;
    for (let index = 0; index < image.width * image.height; index += 1) {
      if (image.data[index * 4 + 3] > 0 && coverage[index] === 0) outsidePixels += 1;
    }
    if (outsidePixels) {
      add(result, "error", "opaque-outside-rectangles", `${variant} has ${outsidePixels} opaque pixels outside declared frames.`);
    }
    const duplicateGroups = new Map();
    for (const [id, frame] of frameEntries) {
      const cropped = copyRegion(image, frame);
      const bounds = alphaBounds(cropped);
      if (!bounds) {
        add(result, "error", "empty-frame", `${variant}:${id} is empty.`);
        continue;
      }
      const edgeDistance = Math.min(
        bounds.x,
        bounds.y,
        cropped.width - (bounds.x + bounds.width),
        cropped.height - (bounds.y + bounds.height)
      );
      if (edgeDistance < Number(manifest.validation?.edgePadding ?? 2)) {
        add(result, "error", "edge-contact", `${variant}:${id} opaque pixels are too close to the frame edge.`, { edgeDistance, bounds });
      }
      const foot = footPosition(cropped);
      const verticalDistance = Math.abs(foot.y - frame.pivotY);
      if (verticalDistance > Number(manifest.validation?.footTolerance ?? 2)) {
        add(result, "error", "foot-pivot", `${variant}:${id} foot baseline differs from its pivot.`, { foot, pivot: { x: frame.pivotX, y: frame.pivotY }, verticalDistance });
      }
      const hash = imageHash(cropped);
      result.variants[variant].frameHashes[id] = hash;
      const duplicateKey = `${frame.action}:${frame.index}:${hash}`;
      const group = duplicateGroups.get(duplicateKey) || [];
      group.push({ id, direction: frame.direction });
      duplicateGroups.set(duplicateKey, group);
      if (frame.contentHash?.[variant] !== hash) {
        add(result, "error", "content-hash", `${variant}:${id} differs from the source hash stored in the manifest.`);
      }
    }
    for (const group of duplicateGroups.values()) {
      const directions = new Set(group.map(entry => entry.direction));
      if (directions.size <= 1) continue;
      const allowKey = [...directions].sort().join("|");
      if (!(manifest.validation?.allowedDuplicateDirections || []).includes(allowKey)) {
        add(
          result,
          manifest.validation?.requireIndependentDirections ? "error" : "warning",
          "duplicate-directions",
          `${variant} reuses identical pixels across directions.`,
          group
        );
      }
    }
  }
  result.checks.push("PNG decode, dimensions, file limits, alpha containment, edge padding, content hashes, and duplicate-direction scan");

  if (result.variants.normal && result.variants.gold) {
    for (const [id, frame] of frameEntries) {
      if (frame.pivotX !== manifest.frames[id].pivotX || frame.pivotY !== manifest.frames[id].pivotY) {
        add(result, "error", "variant-pivot", `${id} variant pivots differ.`);
      }
    }
    result.checks.push("normal/gold shared frame layout and pivots");
  }
  if (variantImages.normal && variantImages.gold) {
    const frameStats = [];
    for (const [id, frame] of frameEntries) {
      const normal = copyRegion(variantImages.normal, frame);
      const gold = copyRegion(variantImages.gold, frame);
      let alphaDifferences = 0;
      for (let offset = 3; offset < normal.data.length; offset += 4) {
        if (normal.data[offset] !== gold.data[offset]) alphaDifferences += 1;
      }
      if (alphaDifferences) {
        add(result, "error", "gold-alpha-geometry", `${id} changes ${alphaDifferences} alpha pixels in the gold variant.`);
      }
      const stats = goldHairDifferenceStats(normal, gold);
      frameStats.push({ id, ...stats });
      if (stats.changedPixels < 100) {
        add(result, "error", "gold-hair-missing", `${id} has too few recolored hair pixels.`, stats.changedPixels);
      }
      if (stats.unexpectedColors.length) {
        add(result, "error", "gold-hair-palette", `${id} uses colors outside the fixed gold-hair palette.`, stats.unexpectedColors);
      }
      if (stats.usedColors.length !== GOLD_HAIR_PALETTE.length) {
        add(result, "error", "gold-hair-ramp", `${id} does not use the complete fixed gold-hair ramp.`, stats.usedColors);
      }
    }
    const luminances = frameStats.map(stats => stats.averageLuminance);
    const minimumLuminance = Math.min(...luminances);
    const maximumLuminance = Math.max(...luminances);
    const luminanceSpread = maximumLuminance - minimumLuminance;
    result.goldHair = {
      palette: GOLD_HAIR_PALETTE,
      minimumLuminance,
      maximumLuminance,
      luminanceSpread,
      frames: frameStats.map(stats => ({
        id: stats.id,
        changedPixels: stats.changedPixels,
        colors: stats.usedColors.length,
        averageLuminance: stats.averageLuminance
      }))
    };
    if (luminanceSpread > 2) {
      add(
        result,
        "error",
        "gold-hair-luminance",
        "Gold-hair average luminance varies too much between frames.",
        { minimumLuminance, maximumLuminance, luminanceSpread, limit: 2 }
      );
    }
    result.checks.push("gold-hair fixed six-color palette, unchanged alpha geometry, and <=2 luminance spread across all frames");
  }

  if (variantImages.normal) {
    const oppositePairs = [
      ["east", "west"],
      ["south-east", "south-west"],
      ["north-east", "north-west"]
    ];
    for (const [action, specification] of Object.entries(HERO_ACTIONS)) {
      for (let index = 0; index < specification.frames; index += 1) {
        for (const [leftDirection, rightDirection] of oppositePairs) {
          const left = copyRegion(variantImages.normal, manifest.frames[heroFrameId(action, leftDirection, index)]);
          const right = copyRegion(variantImages.normal, manifest.frames[heroFrameId(action, rightDirection, index)]);
          if (imageHash(mirrorHorizontal(left)) === imageHash(right)) {
            add(result, "error", "mirrored-directions", `${action}:${index} uses an exact horizontal reflection for ${leftDirection}/${rightDirection}.`);
          }
        }
      }
    }
    result.checks.push("independent-direction exact-reflection rejection");

    const expectedBob = Number(manifest.validation?.runVerticalBob ?? 2);
    for (const direction of HERO_DIRECTIONS) {
      const firstFrame = manifest.frames[heroFrameId("run", direction, 0)];
      const secondFrame = manifest.frames[heroFrameId("run", direction, 1)];
      const firstImage = copyRegion(variantImages.normal, firstFrame);
      const secondImage = copyRegion(variantImages.normal, secondFrame);
      const firstCore = measureCoreAnchor(firstImage);
      const secondCore = measureCoreAnchor(secondImage);
      const firstFoot = measureFootAnchor(firstImage);
      const secondFoot = measureFootAnchor(secondImage);
      const coreDifference = Math.abs(firstCore.x - secondCore.x);
      const footAnchorDifference = Math.abs(firstFrame.footAnchorX - secondFrame.footAnchorX);
      if (coreDifference > Number(manifest.validation?.runCoreAnchorXTolerance ?? 1)) {
        add(result, "error", "run-core-x", `${direction} run core shifts laterally by ${coreDifference}px.`, { firstCore, secondCore });
      }
      if (footAnchorDifference > Number(manifest.validation?.runFootAnchorXTolerance ?? 2)) {
        add(result, "error", "run-foot-x", `${direction} run foot anchor shifts laterally by ${footAnchorDifference}px.`);
      }
      if (firstFoot.y - secondFoot.y !== expectedBob) {
        add(result, "error", "run-vertical-bob", `${direction} run bob must be ${expectedBob}px.`, { first: firstFoot.y, second: secondFoot.y });
      }
      if (!firstFrame.grounded || secondFrame.grounded || firstFrame.verticalLift !== 0 || secondFrame.verticalLift !== expectedBob) {
        add(result, "error", "run-phase", `${direction} run grounded/airborne metadata is inconsistent.`);
      }
      for (const [frame, core, foot] of [[firstFrame, firstCore, firstFoot], [secondFrame, secondCore, secondFoot]]) {
        if (Math.abs(frame.coreAnchorX - Math.round(core.x)) > 1 || frame.footAnchorY !== foot.y) {
          add(result, "error", "run-anchor-metadata", `${frame.id} anchor metadata differs from measured pixels.`, { frame, core, foot });
        }
      }
    }
    result.checks.push("run core-X <=1px, foot-anchor-X <=2px, synchronized 2px grounded/airborne phases");
  }

  result.assets = {};
  const standalone = [
    ["portrait-normal", manifest.portraits?.normal, 512, 512],
    ["portrait-gold", manifest.portraits?.gold, 512, 512],
    ["weapon-sword", manifest.weaponLayers?.sword, 128, 40],
    ["weapon-gun", manifest.weaponLayers?.gun, 96, 48]
  ];
  for (const [name, specification, expectedWidth, expectedHeight] of standalone) {
    if (typeof specification?.image !== "string") {
      add(result, "error", "standalone-reference", `${name} has no image reference.`);
      continue;
    }
    const path = join(ROOT, specification.image.replace(/^\.\//, ""));
    try {
      const image = await readPng(path);
      const file = await stat(path);
      result.assets[name] = { image: specification.image, width: image.width, height: image.height, bytes: file.size };
      if (image.width !== expectedWidth || image.height !== expectedHeight) {
        add(result, "error", "standalone-size", `${name} must be ${expectedWidth}x${expectedHeight}.`, { width: image.width, height: image.height });
      }
      if (!alphaBounds(image)) add(result, "error", "standalone-empty", `${name} is fully transparent.`);
    } catch (error) {
      add(result, "error", "standalone-decode", `${name} cannot be decoded.`, error.message);
    }
  }
  result.checks.push("dedicated 512x512 portraits and transparent sword/gun references");
  result.summary = {
    requiredFrames: required.length,
    declaredFrames: frameEntries.length,
    variants: Object.keys(result.variants).length,
    errors: result.errors.length,
    warnings: result.warnings.length
  };
  result.status = result.errors.length ? "failed" : "passed";
  return result;
}

function markdown(result) {
  const lines = [
    "# Asset Validation Report",
    "",
    `- Generated: ${result.generatedAt}`,
    `- Status: **${result.status.toUpperCase()}**`,
    `- Required/declared frames: ${result.summary.requiredFrames ?? 0}/${result.summary.declaredFrames ?? 0}`,
    `- Errors: ${result.summary.errors ?? result.errors.length}`,
    `- Warnings: ${result.summary.warnings ?? result.warnings.length}`,
    "",
    "## Checks",
    "",
    ...result.checks.map(check => `- ${check}`),
    "",
    "## Variants",
    ""
  ];
  for (const [variant, data] of Object.entries(result.variants)) {
    lines.push(`- ${variant}: ${data.width}x${data.height}, ${data.bytes} bytes, ${Object.keys(data.frameHashes).length} frames`);
  }
  lines.push("", "## Standalone assets", "");
  for (const [name, data] of Object.entries(result.assets || {})) {
    lines.push(`- ${name}: ${data.width}x${data.height}, ${data.bytes} bytes — \`${data.image}\``);
  }
  lines.push("", "## Errors", "");
  lines.push(...(result.errors.length ? result.errors.map(error => `- [${error.code}] ${error.message}${error.details ? ` — \`${JSON.stringify(error.details)}\`` : ""}`) : ["- None."]));
  lines.push("", "## Warnings", "");
  lines.push(...(result.warnings.length ? result.warnings.map(warning => `- [${warning.code}] ${warning.message}${warning.details ? ` — \`${JSON.stringify(warning.details)}\`` : ""}`) : ["- None."]));
  lines.push("");
  return lines.join("\n");
}

const result = await validate();
await mkdir(REPORT_ROOT, { recursive: true });
await writeFile(join(REPORT_ROOT, "asset-validation.json"), `${JSON.stringify(result, null, 2)}\n`, "utf8");
await writeFile(join(REPORT_ROOT, "ASSET_VALIDATION.md"), markdown(result), "utf8");
console.log(`Asset validation ${result.status}: ${result.errors.length} error(s), ${result.warnings.length} warning(s).`);
if (result.errors.length) process.exitCode = 1;
