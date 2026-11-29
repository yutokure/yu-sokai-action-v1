import { deterministicUnit, motionSample, resolveAppearance, stableStringify } from "./appearance.js";
import { visualMetadataForAsset } from "./theme-policy.js";
import { knownRenderSlot, renderSlotsFor, renderColor } from './palette-contract.js';
import { compileSemanticPattern } from './semantic-geometry.js';

const SOURCE_OPERATIONS = new Set(["rectangle", "roundedRectangle", "circle", "ellipse", "line", "polyline", "polygon", "path", "transform", "repeat", "jitter", "clip", "layer", "pattern"]);
const SAFE_PATHS = Object.freeze({
  diamond: [[.5, .08], [.92, .5], [.5, .92], [.08, .5]],
  crystal: [[.5, .04], [.83, .31], [.72, .9], [.28, .9], [.17, .31]],
  leaf: [[.08, .62], [.22, .2], [.7, .08], [.94, .34], [.62, .82], [.22, .92]],
  shield: [[.14, .12], [.86, .12], [.82, .62], [.5, .94], [.18, .62]],
  chevron: [[.08, .24], [.5, .62], [.92, .24], [.92, .52], [.5, .9], [.08, .52]]
});
const GEOMETRY_CACHE = new Map();
const MAXIMUM_GEOMETRY_CACHE = 4096;
const DEFAULT_SPRITE_CACHE_BYTES = 48 * 1024 * 1024;
const SPRITE_PADDING_RATIO = .32;
const SOURCE_IDENTITIES = new WeakMap();
const PALETTE_CHECKS = new WeakMap();
const SOURCE_TOKENS = new Map();
let nextSourceToken = 1;

function deeplyFrozen(value) {
  return !value || typeof value !== 'object' || (Object.isFrozen(value) && Object.values(value).every(deeplyFrozen));
}

export function geometrySourceIdentity(asset) {
  const cached = SOURCE_IDENTITIES.get(asset);
  if (cached) return cached;
  const identity = stableStringify({id:asset.id, kind:asset.kind, recipe:asset.geometryRecipe, genre:asset.genre, materialFamily:asset.materialFamily, topology:asset.kind==='floor'?asset.topology:undefined, stateAliases:asset.stateAliases});
  // Exact content interning avoids hash collisions and long per-frame cache strings.
  let token=SOURCE_TOKENS.get(identity);
  if(!token){token=nextSourceToken++;SOURCE_TOKENS.set(identity,token);if(SOURCE_TOKENS.size>MAXIMUM_GEOMETRY_CACHE)SOURCE_TOKENS.delete(SOURCE_TOKENS.keys().next().value);}
  if (deeplyFrozen(asset)) SOURCE_IDENTITIES.set(asset,token);
  return token;
}

function geometryMask(asset, mask) {
  return ['object','decoration'].includes(asset.kind) ? 0 : Number(mask) & 85;
}

function finite(value, fallback = 0) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function clamp01(value) {
  return Math.max(0, Math.min(1, finite(value)));
}

function rng(seed) {
  let value = Number(seed) >>> 0;
  return () => {
    value += 0x6d2b79f5;
    let result = value;
    result = Math.imul(result ^ result >>> 15, result | 1);
    result ^= result + Math.imul(result ^ result >>> 7, result | 61);
    return ((result ^ result >>> 14) >>> 0) / 4294967296;
  };
}

function validatePoint(point, path) {
  if (!Array.isArray(point) || point.length !== 2 || point.some(value => !Number.isFinite(Number(value)))) throw new Error(`${path} must be a finite [x,y] point`);
}

export function validateGeometryRecipe(recipe, path = "geometryRecipe", depth = 0, kind = null) {
  if (depth > 8) throw new Error(`${path} exceeds geometry nesting limit`);
  if (!Array.isArray(recipe) || !recipe.length || recipe.length > 128) throw new Error(`${path} must contain 1..128 operations`);
  for (const [index, operation] of recipe.entries()) {
    const label = `${path}[${index}]`;
    if (!operation || typeof operation !== "object" || Array.isArray(operation)) throw new Error(`${label} must be an object`);
    if (!SOURCE_OPERATIONS.has(operation.op)) throw new Error(`${label}.op is unsupported: ${operation.op}`);
    for (const slot of [operation.fill, operation.stroke].filter(Boolean)) if (!knownRenderSlot(slot)) throw new Error(`${label}: unknown palette slot ${slot}`);
    if (operation.op === "path" && !SAFE_PATHS[operation.name]) throw new Error(`${label} references an unknown built-in path`);
    if (["polyline", "polygon"].includes(operation.op)) for (const [pointIndex, point] of (operation.points || []).entries()) validatePoint(point, `${label}.points[${pointIndex}]`);
    if (["transform", "repeat", "jitter", "clip", "layer"].includes(operation.op)) validateGeometryRecipe(operation.children, `${label}.children`, depth + 1, kind);
    if (operation.op === "repeat" && (Math.floor(finite(operation.count)) < 1 || Math.floor(finite(operation.count)) > 64)) throw new Error(`${label}.count must be 1..64`);
    if (operation.op === "pattern") {
      if (!/^[a-z][a-z0-9-]{1,63}$/.test(String(operation.pattern || ""))) throw new Error(`${label}.pattern is invalid`);
      if (kind && !hasPatternHandler(kind, operation.pattern)) throw new Error(`${label}.pattern is unsupported for ${kind}: ${operation.pattern}`);
    }
    if ("text" in operation || "svg" in operation || "d" in operation || "script" in operation) throw new Error(`${label} embeds forbidden content`);
  }
  return true;
}

function push(commands, type, values) {
  commands.push(Object.freeze({ type, ...values }));
}

function rect(commands, x, y, width, height, fill, stroke = null, lineWidth = .025, radius = 0) {
  push(commands, radius ? "roundedRect" : "rect", { x, y, width, height, fill, stroke, lineWidth, radius });
}

function line(commands, x1, y1, x2, y2, stroke = "line", lineWidth = .025, alpha = 1) {
  push(commands, "line", { x1, y1, x2, y2, stroke, lineWidth, alpha });
}

function circle(commands, x, y, radius, fill, stroke = null, lineWidth = .025) {
  push(commands, "circle", { x, y, radius, fill, stroke, lineWidth });
}

function ellipse(commands, x, y, radiusX, radiusY, fill, stroke = null, lineWidth = .025) {
  push(commands, "ellipse", { x, y, radiusX, radiusY, fill, stroke, lineWidth });
}

function polygon(commands, points, fill, stroke = null, lineWidth = .025) {
  push(commands, "polygon", { points, fill, stroke, lineWidth });
}

function modulo(value, divisor) {
  const number = Math.floor(finite(value));
  return ((number % divisor) + divisor) % divisor;
}

function hasToken(value, tokens) {
  return tokens.some(token => value.includes(token));
}

function motifBits(source) {
  const motif = Math.max(0, Math.floor(finite(source.motif))) >>> 0;
  return Object.freeze({
    x: motif & 7,
    y: motif >>> 3 & 7,
    z: motif >>> 6 & 3,
    w: motif >>> 8 & 3
  });
}

function materialVariation(source, random, minimum = .86, spread = .22) {
  const bits = motifBits(source);
  return {
    bits,
    scale: minimum + random() * spread,
    x: (bits.x - 3.5) * .012,
    y: (bits.y - 3.5) * .012
  };
}

function floorConnections(commands, mask, stroke = "emissive", lineWidth = .045) {
  const edges = [[1, .5, 0, .5, .5], [4, 1, .5, .5, .5], [16, .5, 1, .5, .5], [64, 0, .5, .5, .5]];
  for (const [bit, x1, y1, x2, y2] of edges) if (mask & bit) line(commands, x1, y1, x2, y2, stroke, lineWidth);
}

function panelFloorPattern(asset, source, commands, random, mask) {
  rect(commands, 0, 0, 1, 1, "base");
  const mode = modulo(source.phase + source.motif, 5);
  const variation = materialVariation(source, random);
  if (mode === 0) {
    const columns = 2 + modulo(source.phase, 3);
    const rows = 2 + modulo(source.motif, 3);
    for (let y = 0; y < rows; y++) for (let x = 0; x < columns; x++) {
      const inset = .018 + random() * .018;
      rect(commands, x / columns + inset, y / rows + inset, 1 / columns - inset * 2, 1 / rows - inset * 2, (x + y) % 3 ? "secondary" : "base", "line", .012, .018);
    }
  } else if (mode === 1) {
    const bands = 2 + modulo(source.phase, 3);
    const frameX = .25 + variation.scale * .06;
    const frameY = .2 + variation.scale * .05;
    const frameWidth = .5 - variation.scale * .08;
    const frameHeight = .56 - variation.scale * .05;
    for (let index = 0; index < bands; index++) {
      const y = .12 + index * (.19 + variation.bits.z * .008);
      line(commands, .08, y, .92, y, index % 2 ? "line" : "secondary", .018);
      line(commands, .08, y + .045 + variation.bits.w * .006, .92, y + .045 + variation.bits.w * .006, "accent", .01);
    }
    rect(commands, frameX, frameY, frameWidth, frameHeight, null, "outline", .03, .02);
    line(commands, frameX + .06, frameY + .06, frameX + frameWidth - .06, frameY + frameHeight - .06, "emissive", .018);
    line(commands, frameX + frameWidth - .06, frameY + .06, frameX + .06, frameY + frameHeight - .06, "emissive", .018);
  } else if (mode === 2) {
    const rows = 3 + modulo(source.phase, 3);
    for (let index = 0; index < rows; index++) {
      const y = .08 + index / rows * (.78 + variation.scale * .08);
      line(commands, .06, y, .94, y, "line", .016);
      const offset = index % 2 ? .12 + variation.bits.x * .01 : .02 + variation.bits.y * .006;
      for (let x = offset; x < 1; x += .22 + variation.bits.z * .01) line(commands, x, y, x, y + (.78 + variation.scale * .08) / rows, "secondary", .012);
    }
  } else if (mode === 3) {
    const notch = variation.bits.x * .012;
    polygon(commands, [[.08, .18 + variation.y], [.38, .08], [.7, .18 - variation.y], [.92, .08], [.8, .48], [.92, .88], [.55, .78 - notch], [.2, .92], [.08, .56]], "secondary", "line", .018);
    line(commands, .15, .26 + variation.y, .83, .74 - variation.y, "accent", .022);
    line(commands, .83, .26 - variation.y, .15, .74 + variation.y, "emissive", .014);
  } else if (mode === 4) {
    rect(commands, .08, .08, .84, .84, null, "line", .02, .02);
    ellipse(commands, .5 + variation.x, .5 + variation.y, .23 + variation.scale * .05, .19 + variation.scale * .07, null, "accent", .025);
    ellipse(commands, .5 + variation.x, .5 + variation.y, .1 + variation.scale * .035, .08 + variation.scale * .045, "secondary", "emissive", .018);
    for (const [x, y] of [[.18, .18], [.82, .18], [.18, .82], [.82, .82]]) circle(commands, x + variation.x, y + variation.y, .035, "accent", "outline", .01);
  }
  if (asset.topology !== "fill") floorConnections(commands, mask);
}

function networkFloorPattern(asset, source, commands, random, mask) {
  rect(commands, 0, 0, 1, 1, "base");
  const count = 3 + modulo(source.phase + source.motif, 5);
  const variation = materialVariation(source, random);
  for (let index = 0; index < count; index++) {
    const axis = modulo(index + source.phase, 2);
    const position = .1 + index / Math.max(1, count - 1) * (.76 - variation.bits.z * .018) + variation.x;
    line(commands, axis ? position : .08, axis ? .08 : position, axis ? position : .92, axis ? .92 : position, index % 3 ? "line" : "emissive", .018 + random() * .018);
    if (index % 2 === 0) circle(commands, axis ? position : .5, axis ? .5 : position, .035 + random() * .025, "accent", "outline", .01);
  }
  floorConnections(commands, mask);
}

function fieldFloorPattern(asset, source, commands, random, mask) {
  rect(commands, 0, 0, 1, 1, "base");
  const mode = modulo(source.phase + source.motif, 3);
  const count = 4 + modulo(source.phase, 5);
  const variation = materialVariation(source, random);
  if (mode === 0) {
    for (let index = 0; index < count + 2; index++) {
      const radius = .07 + index * (.06 + variation.bits.z * .004);
      ellipse(commands, .5 + variation.x + (random() - .5) * .12, .5 + variation.y + (random() - .5) * .12, radius * (1 + random() * .5), radius * (1 + variation.bits.w * .035), null, index % 2 ? "line" : "emissive", .012 + random() * .016);
    }
  } else if (mode === 1) {
    for (let index = 0; index < count; index++) {
      const y = .12 + index / Math.max(1, count - 1) * .76;
      const bend = .08 + random() * .12;
      line(commands, .08, y, .32, y - bend, "line", .016);
      line(commands, .32, y - bend, .68, y + bend, "emissive", .018);
      line(commands, .68, y + bend, .92, y, "line", .016);
    }
  } else if (mode === 2) {
    for (let index = 0; index < count; index++) {
      const x = .12 + random() * .76;
      const y = .12 + random() * .76;
      polygon(commands, [[x, y - .08], [x + .08, y], [x, y + .08], [x - .08, y]], null, index % 2 ? "accent" : "emissive", .018);
    }
  }
  if (asset.topology !== "fill") floorConnections(commands, mask);
}

function tessellationFloorPattern(asset, source, commands, random, mask) {
  rect(commands, 0, 0, 1, 1, "base");
  const columns = 2 + modulo(source.phase + source.motif, 4);
  const mode = modulo(source.phase, 4);
  const variation = materialVariation(source, random);
  for (let y = 0; y < columns; y++) for (let x = 0; x < columns; x++) {
    const inset = .012 + random() * .025;
    const fill = (x + y + source.phase) % 3 ? "secondary" : "accent";
    if (mode === 0) rect(commands, x / columns + inset, y / columns + inset, 1 / columns - inset * 2, 1 / columns - inset * 2, fill, "line", .012, source.phase % 2 ? .04 : 0);
    else if (mode === 1) polygon(commands, [[x / columns + .5 / columns, y / columns + inset], [x / columns + 1 / columns - inset, y / columns + .5 / columns], [x / columns + .5 / columns, y / columns + 1 / columns - inset], [x / columns + inset, y / columns + .5 / columns]], fill, "line", .012);
    else if (mode === 2) ellipse(commands, (x + .5) / columns + variation.x / columns, (y + .5) / columns + variation.y / columns, (.32 + variation.scale * .08) / columns, (.18 + variation.scale * .08) / columns, null, fill, .016);
    else if (mode === 3) polygon(commands, [[x / columns + inset, y / columns + inset], [x / columns + 1 / columns - inset, y / columns + inset], [x / columns + 1 / columns - inset * 2, y / columns + 1 / columns - inset], [x / columns + inset * 2, y / columns + 1 / columns - inset]], fill, "line", .012);
  }
  if (asset.topology !== "fill") floorConnections(commands, mask);
}

function structuralWallPattern(asset, source, commands, random, mask) {
  const mode = modulo(source.phase + source.motif, 4);
  const variation = materialVariation(source, random);
  rect(commands, .05, .05, .9, .9, "base", "outline", .03 + variation.bits.z * .003, .02 + variation.bits.w * .006);
  if (mode === 0) {
    const rows = 3 + modulo(source.phase, 3);
    const columns = 2 + modulo(source.motif, 3);
    for (let y = 0; y < rows; y++) for (let x = 0; x < columns; x++) {
      const offset = y % 2 ? .04 + variation.bits.x * .008 : 0;
      rect(commands, .09 + x / columns * .82 + offset / 2, .1 + y / rows * (.76 + variation.scale * .04), .82 / columns - .022 - variation.bits.y * .002, (.76 + variation.scale * .04) / rows - .022, (x + y) % 2 ? "secondary" : null, "line", .014 + variation.bits.z * .002, .01 + variation.bits.w * .004);
    }
  } else if (mode === 1) {
    const ribs = 3 + modulo(source.phase, 5);
    for (let index = 0; index < ribs; index++) {
      const x = .13 + index / Math.max(1, ribs - 1) * (.7 + variation.scale * .04) + variation.x;
      line(commands, x, .1, x, .9 + variation.y, index % 2 ? "secondary" : "accent", .025 + variation.bits.z * .003);
      if (index < ribs - 1) line(commands, x, .22 + variation.y, x + (.7 + variation.scale * .04) / Math.max(1, ribs - 1), .22 + variation.y, "line", .012);
    }
    line(commands, .1, .7, .9, .7, "emissive", .018);
  } else if (mode === 2) {
    const pillarWidth = .15 + variation.scale * .04;
    rect(commands, .13 + variation.x, .22, pillarWidth, .58 + variation.y, "secondary", "line", .018 + variation.bits.z * .003, .02);
    rect(commands, .72 - pillarWidth + variation.x, .22, pillarWidth, .58 + variation.y, "secondary", "line", .018 + variation.bits.z * .003, .02);
    polygon(commands, [[.12, .25], [.2, .1 + variation.y], [.8, .1 - variation.y], [.88, .25]], null, "accent", .025 + variation.bits.w * .003);
    line(commands, .22, .5 + variation.y, .78, .5 + variation.y, "emissive", .018 + variation.bits.z * .002);
  } else if (mode === 3) {
    const brace = .04 + variation.scale * .04;
    const braces = [[.12, .18, .42 + brace, .44], [.42, .44, .75, .18 + variation.y], [.25, .82, .58 - variation.x, .55], [.58, .55, .88, .82 - variation.y]];
    for (const [x1, y1, x2, y2] of braces) line(commands, x1, y1, x2, y2, "accent", .025);
    for (const [x, y] of [[.12, .18], [.42, .44], [.75, .18], [.25, .82], [.58, .55], [.88, .82]]) circle(commands, x, y, .035, "emissive", "outline", .01);
  }
  const edges = [[1, .34, 0, .66, .12], [4, 1, .34, .88, .66], [16, .34, 1, .66, .88], [64, 0, .34, .12, .66]];
  for (const [bit, x1, y1, x2, y2] of edges) if (mask & bit) line(commands, x1, y1, x2, y2, "outline", .05);
}

function fieldWallPattern(asset, source, commands, random, mask) {
  const variation = materialVariation(source, random);
  rect(commands, .05, .05, .9, .9, null, "emissive", .05 + variation.bits.z * .004, .05 + variation.bits.w * .012);
  const rows = 3 + modulo(source.phase + source.motif, 5);
  for (let index = 0; index < rows; index++) {
    const y = .1 + index / Math.max(1, rows - 1) * (.74 + variation.scale * .06);
    line(commands, .1 + variation.x, y, .9 + variation.x, y + (random() - .5) * (.04 + variation.bits.w * .006), index % 2 ? "line" : "emissive", .016 + variation.bits.z * .002);
  }
  if (modulo(source.phase, 2)) for (let index = 1; index < rows; index++) line(commands, index / rows, .1, index / rows, .9, "emissive", .012);
  const edges = [[1, .34, 0, .66, .12], [4, 1, .34, .88, .66], [16, .34, 1, .66, .88], [64, 0, .34, .12, .66]];
  for (const [bit, x1, y1, x2, y2] of edges) if (mask & bit) line(commands, x1, y1, x2, y2, "emissive", .05);
}

function organicWallPattern(asset, source, commands, random, mask) {
  const variation = materialVariation(source, random);
  rect(commands, .05, .05, .9, .9, "base", "outline", .028 + variation.bits.z * .003, .035 + variation.bits.w * .008);
  const strands = 5 + modulo(source.phase + source.motif, 4);
  for (let index = 0; index < strands; index++) {
    const x = .12 + random() * (.7 + variation.scale * .06) + variation.x;
    line(commands, x, .12, .5 + (random() - .5) * (.28 + variation.bits.w * .02), .88 + variation.y, index % 2 ? "vein" : "line", .016 + random() * .025);
    circle(commands, x, .18 + random() * (.58 + variation.scale * .06), .025 + random() * (.045 + variation.bits.z * .008), index % 2 ? "tissue" : "bioluminescent");
  }
  const edges = [[1, .34, 0, .66, .12], [4, 1, .34, .88, .66], [16, .34, 1, .66, .88], [64, 0, .34, .12, .66]];
  for (const [bit, x1, y1, x2, y2] of edges) if (mask & bit) line(commands, x1, y1, x2, y2, "outline", .05);
}

function geometricWallPattern(asset, source, commands, random, mask) {
  const variation = materialVariation(source, random);
  rect(commands, .05, .05, .9, .9, "base", "outline", .028 + variation.bits.z * .003, .02 + variation.bits.w * .006);
  const sides = 3 + modulo(source.phase + source.motif, 5);
  const rotation = variation.bits.x * .035;
  for (let ring = 0; ring < 3; ring++) {
    const radius = (.15 + ring * .12) * (1 + variation.scale * .08);
    polygon(commands, Array.from({ length: sides }, (_, index) => [.5 + Math.cos(index / sides * Math.PI * 2 + rotation) * radius, .5 + Math.sin(index / sides * Math.PI * 2 + rotation) * radius]), ring === 0 ? "accent" : null, ring % 2 ? "line" : "emissive", .016 + variation.bits.z * .002);
  }
  const edges = [[1, .34, 0, .66, .12], [4, 1, .34, .88, .66], [16, .34, 1, .66, .88], [64, 0, .34, .12, .66]];
  for (const [bit, x1, y1, x2, y2] of edges) if (mask & bit) line(commands, x1, y1, x2, y2, "outline", .05);
}

function stateDetails(commands, state, random) {
  if (state === "damaged" || state === "burnt") {
    for (let index = 0; index < 3; index++) line(commands, .2 + random() * .25, .2 + random() * .55, .55 + random() * .25, .2 + random() * .55, "outline", .025);
  } else if (state === "frozen") {
    for (let index = 0; index < 4; index++) polygon(commands, [[.12 + index * .2, .82], [.2 + index * .2, .6], [.28 + index * .2, .82]], "emissive", "line", .012);
  } else if (state === "corroded" || state === "overgrown") {
    for (let index = 0; index < 5; index++) circle(commands, .18 + random() * .64, .18 + random() * .64, .018 + random() * .035, state === "overgrown" ? "leaf" : "warning");
  } else if (state === "holographic" || state === "unstable") {
    for (let index = 0; index < 5; index++) line(commands, .12, .18 + index * .14 + (state === "unstable" ? (random() - .5) * .05 : 0), .88, .18 + index * .14, "emissive", .015, .65);
  }
}

function objectShadow(commands) {
  ellipse(commands, .5, .88, .34, .08, "shadow");
}

function vegetationObjectPattern(asset, source, commands, random) {
  objectShadow(commands);
  const variation = materialVariation(source, random);
  const name = String(asset.id).toLowerCase();
  const mode = hasToken(name, ["conifer", "cypress"]) ? 1 : hasToken(name, ["palm", "willow"]) ? 2 : hasToken(name, ["bamboo", "cactus"]) ? 3 : modulo(source.phase + source.motif, 4);
  if (mode === 0) {
    rect(commands, .43 + variation.x, .38, .14 + variation.scale * .025, .48 + variation.y, "trunk", "outline", .025, .04);
    const crowns = 3 + modulo(source.phase, 4);
    for (let index = 0; index < crowns; index++) circle(commands, .28 + random() * .44, .18 + random() * .36, .13 + random() * .1, index % 2 ? "leaf" : "body", "outline", .018);
  } else if (mode === 1) {
    rect(commands, .45 + variation.x, .4, .1 + variation.scale * .018, .46 + variation.y, "trunk", "outline", .022, .02);
    for (let index = 0; index < 4; index++) polygon(commands, [[.5, .18 + index * .13], [.2 + index * .04, .35 + index * .12], [.8 - index * .04, .35 + index * .12]], "leaf", "outline", .016);
  } else if (mode === 2) {
    line(commands, .5 + variation.x, .84, .5 + variation.x, .26 + variation.y, "trunk", .05 + variation.bits.z * .004);
    for (let index = 0; index < 5; index++) {
      const x = .18 + index * (.14 + variation.scale * .02);
      line(commands, .5 + variation.x, .35 + (index % 2) * .08, x, .16 + (index % 3) * .05 + variation.y, "trunk", .025);
      ellipse(commands, x, .13 + (index % 3) * .05 + variation.y, .085 + variation.scale * .018, .04, "leaf", "outline", .012);
    }
  } else if (mode === 3) {
    const stems = 3 + modulo(source.phase, 4);
    for (let index = 0; index < stems; index++) {
      const x = .3 + index * (.08 + variation.scale * .025) + variation.x;
      line(commands, x, .86, x + (index % 2 ? .02 : -.02), .2 + variation.y, "trunk", .025);
      for (let y = .3; y < .78; y += .16) line(commands, x, y, x + (index % 2 ? .1 : -.1), y - .04 + variation.y, "leaf", .018);
    }
  }
}

function furnitureObjectPattern(asset, source, commands, random) {
  objectShadow(commands);
  const mode = modulo(source.phase + source.motif, 4);
  const variation = materialVariation(source, random);
  if (mode === 0) {
    ellipse(commands, .5 + variation.x, .35, .3 + variation.scale * .04, .115 + variation.scale * .02, "surface", "outline", .03);
    for (const x of [.28, .72]) line(commands, x + variation.x, .4, x + variation.x, .8 + variation.y, "body", .028);
    line(commands, .28 + variation.x, .8 + variation.y, .22 + variation.x, .88, "body", .022);
    line(commands, .72 + variation.x, .8 + variation.y, .78 + variation.x, .88, "body", .022);
  } else if (mode === 1) {
    rect(commands, .23 + variation.x, .3, .5 + variation.scale * .06, .12 + variation.bits.z * .012, "surface", "outline", .03, .025);
    rect(commands, .28 + variation.x, .42, .1 + variation.scale * .012, .38 + variation.y, "body", "outline", .022, .018);
    rect(commands, .62 + variation.x, .42, .1 + variation.scale * .012, .38 + variation.y, "body", "outline", .022, .018);
    line(commands, .32 + variation.x, .58 + variation.y, .68 + variation.x, .58 + variation.y, "trim", .02);
  } else if (mode === 2) {
    rect(commands, .16 + variation.x, .42, .62 + variation.scale * .07, .25 + variation.scale * .04, "surface", "outline", .03, .035);
    rect(commands, .21 + variation.x, .27, .53 + variation.scale * .06, .16 + variation.scale * .03, "fabric", "outline", .025, .05);
    for (const x of [.22, .78]) line(commands, x + variation.x, .7, x + variation.x, .87 + variation.y, "body", .025);
  } else if (mode === 3) {
    rect(commands, .22 + variation.x, .2, .5 + variation.scale * .06, .58 + variation.scale * .05, "body", "outline", .03, .018);
    const shelves = 2 + modulo(source.phase, 3);
    for (let index = 1; index <= shelves; index++) line(commands, .25 + variation.x, .2 + index / (shelves + 1) * (.56 + variation.scale * .05), .75 + variation.x, .2 + index / (shelves + 1) * (.56 + variation.scale * .05), "surface", .022);
    for (let index = 0; index < 3; index++) circle(commands, .32 + index * .16 + variation.x, .34 + variation.y, .025 + variation.bits.z * .004, random() > .5 ? "accent" : "detail", "outline", .008);
  }
}

function machineObjectPattern(asset, source, commands, random) {
  objectShadow(commands);
  const mode = modulo(source.phase + source.motif, 4);
  const variation = materialVariation(source, random);
  if (mode === 0) {
    rect(commands, .16 + variation.x, .2, .62 + variation.scale * .08, .6 + variation.scale * .06, "metal", "outline", .032 + variation.bits.z * .003, .05 + variation.bits.w * .008);
    rect(commands, .25 + variation.x, .29 + variation.y, .46 + variation.scale * .06, .22 + variation.scale * .04, "panel", "line", .025, .025);
    for (let index = 0; index < 3 + modulo(source.phase, 3); index++) circle(commands, .3 + index * .16, .66, .045, index % 2 ? "warning" : "emissive", "outline", .012);
  } else if (mode === 1) {
    ellipse(commands, .5 + variation.x, .5 + variation.y, .22 + variation.scale * .05, .3 + variation.scale * .05, "metal", "outline", .032 + variation.bits.z * .003);
    ellipse(commands, .5 + variation.x, .5 + variation.y, .13 + variation.scale * .03, .2 + variation.scale * .04, null, "emissive", .025);
    for (let index = 0; index < 4; index++) line(commands, .18 + index * .21 + variation.x, .22, .18 + index * .21 + variation.x, .78 + variation.y, "secondary", .018);
  } else if (mode === 2) {
    rect(commands, .2 + variation.x, .5 + variation.y, .55 + variation.scale * .08, .21 + variation.scale * .04, "metal", "outline", .028 + variation.bits.z * .003, .025);
    for (let index = 0; index < 4; index++) {
      const x = .22 + index * .17 + variation.x;
      const y = .24 + random() * (.1 + variation.bits.w * .01);
      line(commands, x, .5, x + .07, y, "pipe", .028);
      circle(commands, x + .07, y, .035, "warning", "outline", .01);
    }
  } else if (mode === 3) {
    polygon(commands, [[.16 + variation.x, .76], [.24, .18 + variation.y], [.72 + variation.x, .12], [.84, .76 + variation.y]], "metal", "outline", .032 + variation.bits.z * .003);
    rect(commands, .3 + variation.x, .3 + variation.y, .35 + variation.scale * .05, .17 + variation.scale * .03, "panel", "emissive", .018, .015);
    for (let index = 0; index < 5; index++) line(commands, .28 + index * .1 + variation.x, .62, .28 + index * .1 + variation.x, .7 + variation.y, index % 2 ? "warning" : "emissive", .018);
  }
}

function organicObjectPattern(asset, source, commands, random) {
  objectShadow(commands);
  const mode = modulo(source.phase + source.motif, 4);
  const variation = materialVariation(source, random);
  if (mode === 0) {
    ellipse(commands, .5 + variation.x, .53 + variation.y, .26 + variation.scale * .06, .31 + variation.scale * .06, "tissue", "outline", .032 + variation.bits.z * .003);
    for (let index = 0; index < 5; index++) {
      const angle = index / 5 * Math.PI * 2;
      line(commands, .5, .52, .5 + Math.cos(angle) * .36, .52 + Math.sin(angle) * .3, "vein", .025);
    }
    circle(commands, .5, .45, .09, "eye", "outline", .02);
  } else if (mode === 1) {
    ellipse(commands, .5 + variation.x, .48 + variation.y, .22 + variation.scale * .05, .33 + variation.scale * .06, "membrane", "outline", .028 + variation.bits.z * .003);
    for (let index = 0; index < 5; index++) ellipse(commands, .24 + index * .12 + variation.x, .22 + (index % 2) * .08 + variation.y, .05 + variation.scale * .012, .095 + variation.scale * .018, "tissue", "vein", .014);
  } else if (mode === 2) {
    for (let index = 0; index < 5; index++) {
      const x = .24 + index * .12 + variation.x;
      const y = .54 - (index % 2) * .08 + variation.y;
      ellipse(commands, x, y, .09 + variation.scale * .018, .13 + variation.scale * .025, "tissue", "outline", .018);
      circle(commands, x, y, .03 + variation.bits.z * .006, "eye", "outline", .01);
    }
  } else if (mode === 3) {
    ellipse(commands, .5 + variation.x, .5 + variation.y, .16 + variation.scale * .035, .18 + variation.scale * .04, "tissue", "outline", .025);
    for (let index = 0; index < 6; index++) {
      const angle = index / 6 * Math.PI * 2;
      line(commands, .5, .55, .5 + Math.cos(angle) * .4, .55 + Math.sin(angle) * .34, "vein", .03);
    }
    circle(commands, .5, .35, .06, "bioluminescent", "outline", .012);
  }
}

function abstractObjectPattern(asset, source, commands, random) {
  objectShadow(commands);
  const mode = modulo(source.phase + source.motif, 4);
  const variation = materialVariation(source, random);
  if (mode === 0) {
    const sides = 3 + modulo(source.phase, 6);
    polygon(commands, Array.from({ length: sides }, (_, index) => [.5 + Math.cos(index / sides * Math.PI * 2) * (.24 + random() * .1), .49 + Math.sin(index / sides * Math.PI * 2) * (.32 + random() * .06)]), "body", "emissive", .035);
    circle(commands, .5, .49, .08, "accent", "outline", .018);
  } else if (mode === 1) {
    polygon(commands, [[.5 + variation.x, .08], [.78, .34 + variation.y], [.66 + variation.x, .84], [.34, .84], [.17, .31 + variation.y]], "body", "outline", .028 + variation.bits.z * .003);
    polygon(commands, [[.5 + variation.x, .2], [.65, .4], [.58, .68 + variation.y], [.42, .68], [.35, .4]], null, "emissive", .022);
  } else if (mode === 2) {
    rect(commands, .24 + variation.x, .22 + variation.y, .46 + variation.scale * .08, .46 + variation.scale * .08, null, "emissive", .032 + variation.bits.z * .003, .02);
    polygon(commands, [[.5 + variation.x, .12], [.88, .5 + variation.y], [.5 + variation.x, .88], [.12, .5 + variation.y]], "accent", "outline", .022);
    circle(commands, .5 + variation.x, .5 + variation.y, .06 + variation.scale * .014, "body", "emissive", .014);
  } else if (mode === 3) {
    polygon(commands, [[.16, .72], [.3 + variation.x, .2], [.62, .12 + variation.y], [.84, .56], [.68 + variation.x, .84], [.35, .86]], "body", "outline", .028 + variation.bits.z * .003);
    line(commands, .25, .64 + variation.y, .7, .28, "emissive", .025);
    line(commands, .3, .32, .72 + variation.x, .7 + variation.y, "accent", .018);
  }
}

function monumentObjectPattern(asset, source, commands, random) {
  objectShadow(commands);
  const mode = modulo(source.phase + source.motif, 4);
  const variation = materialVariation(source, random);
  if (mode === 0) {
    rect(commands, .33 + variation.x, .17, .3 + variation.scale * .06, .61 + variation.scale * .06, "body", "outline", .032 + variation.bits.z * .003, .045 + variation.bits.w * .006);
    polygon(commands, [[.22, .27], [.5 + variation.x, .08 + variation.y], [.78, .27]], "accent", "outline", .025);
    rect(commands, .22 + variation.x, .74 + variation.y, .52 + variation.scale * .06, .11 + variation.scale * .02, "secondary", "outline", .025, .025);
  } else if (mode === 1) {
    rect(commands, .22 + variation.x, .64 + variation.y, .52 + variation.scale * .06, .14 + variation.scale * .03, "secondary", "outline", .025, .02);
    rect(commands, .3 + variation.x, .26, .36 + variation.scale * .06, .36 + variation.scale * .05, "body", "outline", .03, .02);
    polygon(commands, [[.3, .27], [.5 + variation.x, .08], [.7, .27 + variation.y]], "accent", "outline", .022);
    rect(commands, .43 + variation.x, .42, .12 + variation.scale * .025, .21 + variation.scale * .03, null, "emissive", .018, .01);
  } else if (mode === 2) {
    rect(commands, .18 + variation.x, .68 + variation.y, .6 + variation.scale * .06, .13 + variation.scale * .025, "secondary", "outline", .025, .02);
    for (const x of [.24, .76]) rect(commands, x - .06 + variation.x, .26, .1 + variation.scale * .025, .4 + variation.scale * .05, "body", "outline", .022, .02);
    polygon(commands, [[.18, .28], [.5 + variation.x, .1 + variation.y], [.82, .28]], null, "accent", .028);
  } else if (mode === 3) {
    polygon(commands, [[.5 + variation.x, .08], [.78, .3 + variation.y], [.7, .78], [.3, .78], [.22, .3]], "body", "outline", .03 + variation.bits.z * .003);
    ellipse(commands, .5 + variation.x, .42 + variation.y, .14 + variation.scale * .03, .18 + variation.scale * .04, null, "emissive", .025);
    circle(commands, .5 + variation.x, .42 + variation.y, .045 + variation.bits.w * .006, "accent", "outline", .01);
  }
}

function propObjectPattern(asset, source, commands, random) {
  objectShadow(commands);
  const variation = materialVariation(source, random);
  const family = visualMetadataForAsset(asset).visualFamily;
  const name = String(asset.id).toLowerCase();
  if (family === "natural-prop") {
    const mode = hasToken(name, ["shell", "anemone", "lily"]) ? 1 : modulo(source.phase + source.motif, 3);
    if (mode === 0) {
      polygon(commands, [[.12, .76 + variation.y], [.22 + variation.x, .3], [.46, .14], [.78 + variation.x, .28], [.9, .72], [.64, .86], [.3, .84]], "body", "outline", .028 + variation.bits.z * .003);
      line(commands, .28 + variation.x, .34, .7, .68 + variation.y, "accent", .018);
      line(commands, .22, .68, .66 + variation.x, .3, "secondary", .014);
    } else if (mode === 1) {
      ellipse(commands, .5 + variation.x, .52 + variation.y, .3 + variation.scale * .05, .21 + variation.scale * .04, "body", "outline", .025 + variation.bits.z * .003);
      for (let index = 0; index < 6; index++) {
        const angle = index / 6 * Math.PI * 2;
        line(commands, .5 + variation.x, .52 + variation.y, .5 + variation.x + Math.cos(angle) * (.34 + variation.scale * .05), .52 + variation.y + Math.sin(angle) * (.24 + variation.scale * .04), "accent", .018);
      }
    } else if (mode === 2) {
      polygon(commands, [[.5 + variation.x, .12], [.76, .4 + variation.y], [.68 + variation.x, .82], [.32, .82], [.24, .4]], "secondary", "outline", .028 + variation.bits.z * .003);
      for (let index = 0; index < 3; index++) line(commands, .3 + index * .1 + variation.x, .28, .45 + index * .08, .72 + variation.y, "accent", .018);
    }
  } else if (family === "container-prop") {
    const mode = modulo(source.phase + source.motif, 3);
    if (mode === 0) {
      for (let index = 0; index < 3; index++) rect(commands, .24 + index * .13 + variation.x, .42 - index * (.05 + variation.bits.z * .008), .27 + variation.scale * .04, .31 + variation.scale * .04, index % 2 ? "secondary" : "body", "outline", .022, .018);
      line(commands, .24 + variation.x, .5, .68 + variation.x, .42 + variation.y, "trim", .018);
    } else if (mode === 1) {
      for (let index = 0; index < 3; index++) {
        const x = .32 + index * .16 + variation.x;
        ellipse(commands, x, .55 + variation.y, .095 + variation.scale * .02, .2 + variation.scale * .04, "body", "outline", .022);
        line(commands, x - .08, .4 + variation.y, x + .08, .4 + variation.y, "trim", .014);
        line(commands, x - .08, .7 + variation.y, x + .08, .7 + variation.y, "trim", .014);
      }
    } else if (mode === 2) {
      rect(commands, .18 + variation.x, .3 + variation.y, .58 + variation.scale * .06, .38 + variation.scale * .05, "body", "outline", .026 + variation.bits.z * .003, .018);
      for (let index = 0; index < 4; index++) line(commands, .18 + index * .19 + variation.x, .32 + variation.y, .18 + index * .19 + variation.x, .7 + variation.y, "trim", .018);
      line(commands, .2 + variation.x, .51 + variation.y, .8 + variation.x, .51 + variation.y, "accent", .02);
    }
  } else if (family === "context-prop") {
    const mode = modulo(source.phase + source.motif, 3);
    if (mode === 0) {
      rect(commands, .2 + variation.x, .46 + variation.y, .54 + variation.scale * .06, .16 + variation.scale * .03, "surface", "outline", .026 + variation.bits.z * .003, .02);
      for (const x of [.28, .72]) line(commands, x + variation.x, .64 + variation.y, x + variation.x, .85, "body", .025);
      polygon(commands, [[.16, .46], [.5 + variation.x, .2], [.84, .46]], null, "accent", .025);
    } else if (mode === 1) {
      rect(commands, .27 + variation.x, .25 + variation.y, .4 + variation.scale * .06, .46 + variation.scale * .06, "body", "outline", .028 + variation.bits.z * .003, .02);
      polygon(commands, [[.27, .25], [.5 + variation.x, .1], [.73, .25]], "accent", "outline", .018);
      rect(commands, .38 + variation.x, .42 + variation.y, .2 + variation.scale * .03, .17 + variation.scale * .04, null, "emissive", .018, .01);
    } else if (mode === 2) {
      polygon(commands, [[.5 + variation.x, .1], [.82, .4 + variation.y], [.72, .82], [.28, .82], [.18, .4]], "body", "outline", .028 + variation.bits.z * .003);
      line(commands, .24 + variation.x, .55 + variation.y, .76 + variation.x, .55 + variation.y, "trim", .025);
    }
  } else {
    const mode = modulo(source.phase + source.motif, 4);
    if (mode === 0) {
      rect(commands, .43 + variation.x, .3, .12 + variation.scale * .03, .46 + variation.scale * .05, "body", "outline", .025, .02);
      circle(commands, .5 + variation.x, .24 + variation.y, .12 + variation.scale * .035, "accent", "outline", .02);
      line(commands, .38 + variation.x, .8, .62 + variation.x, .8 + variation.y, "trim", .022);
    } else if (mode === 1) {
      ellipse(commands, .5 + variation.x, .5 + variation.y, .24 + variation.scale * .06, .3 + variation.scale * .06, "body", "outline", .028 + variation.bits.z * .003);
      rect(commands, .42 + variation.x, .72, .14 + variation.scale * .03, .1 + variation.scale * .02, "secondary", "outline", .018, .01);
      line(commands, .36 + variation.x, .46 + variation.y, .64 + variation.x, .46 + variation.y, "accent", .02);
    } else if (mode === 2) {
      polygon(commands, [[.15, .75 + variation.y], [.28 + variation.x, .24], [.7, .18], [.86, .7], [.62 + variation.x, .84], [.3, .84]], "body", "outline", .028 + variation.bits.z * .003);
      line(commands, .27 + variation.x, .65, .75, .32 + variation.y, "emissive", .02);
      circle(commands, .5 + variation.x, .5 + variation.y, .05 + variation.scale * .014, "accent", "outline", .012);
    } else if (mode === 3) {
      circle(commands, .34 + variation.x, .54 + variation.y, .17 + variation.scale * .04, null, "outline", .032 + variation.bits.z * .003);
      circle(commands, .66 + variation.x, .54 + variation.y, .17 + variation.scale * .04, null, "outline", .032 + variation.bits.z * .003);
      line(commands, .34 + variation.x, .34 + variation.y, .66 + variation.x, .34 + variation.y, "trim", .025);
      line(commands, .34 + variation.x, .74 + variation.y, .66 + variation.x, .74 + variation.y, "trim", .025);
      line(commands, .5 + variation.x, .34 + variation.y, .5 + variation.x, .74 + variation.y, "accent", .018);
    }
  }
}

function scatterDecorationPattern(asset, source, commands, random) {
  const count = 4 + modulo(source.phase + source.motif, 5);
  const variation = materialVariation(source, random);
  for (let index = 0; index < count; index++) {
    const x = .14 + variation.x + random() * (.68 + variation.scale * .04), y = .18 + variation.y + random() * (.62 + variation.scale * .04), radius = .025 + random() * (.06 + variation.bits.z * .008);
    const shape = modulo(index + source.phase, 3);
    if (shape === 0) polygon(commands, [[x, y - radius], [x + radius, y], [x, y + radius], [x - radius, y]], index % 2 ? "secondary" : "accent", "outline", .008);
    else if (shape === 1) ellipse(commands, x, y, radius * 1.25, radius * .65, index % 2 ? "secondary" : "accent", "outline", .008);
    else if (shape === 2) polygon(commands, [[x - radius, y + radius], [x + radius * .7, y + radius], [x + radius, y - radius * .65], [x - radius * .5, y - radius]], index % 2 ? "secondary" : "accent", "outline", .008);
  }
}

function vegetationDecorationPattern(asset, source, commands, random, mask, state) {
  const name = String(asset.id).toLowerCase();
  const mode = hasToken(name, ["grass", "reed", "cattail", "kelp"]) ? 0 : hasToken(name, ["vine", "ivy", "runner"]) ? 1 : hasToken(name, ["moss", "lichen", "patch"]) ? 2 : 3;
  const variation = materialVariation(source, random);
  if (mode === 0) {
    const stems = 4 + modulo(source.phase + source.motif, 5) + variation.bits.z % 2;
    for (let index = 0; index < stems; index++) {
      const x = .2 + index / Math.max(1, stems - 1) * (.56 + variation.scale * .04) + variation.x;
      line(commands, x, .88 + variation.y, x + (random() - .5) * (.1 + variation.bits.w * .01), .22 + random() * .2, "stem", .018 + random() * .02);
    }
  } else if (mode === 1) {
    const points = [[.12 + variation.x, .8], [.3 + variation.x, .66 + variation.y], [.42, .5], [.58 + variation.x, .42 + variation.y], [.76, .24], [.9, .18 + variation.y]];
    push(commands, "polyline", { points, fill: null, stroke: "stem", lineWidth: .035 });
    for (let index = 1; index < points.length; index++) {
      const [x, y] = points[index];
      ellipse(commands, x, y, .075 + variation.scale * .018, .03 + variation.bits.z * .006, "leaf", "outline", .01);
    }
  } else if (mode === 2) {
    ellipse(commands, .5 + variation.x, .64 + variation.y, .3 + variation.scale * .05, .15 + variation.scale * .03, "body", "outline", .018);
    for (let index = 0; index < 7; index++) circle(commands, .2 + variation.x + random() * .56, .5 + variation.y + random() * .23, .03 + random() * (.03 + variation.bits.w * .006), index % 2 ? "leaf" : "body", null, .01);
  } else if (mode === 3) {
    const tilt = (state === "withered" ? .16 : 0) + variation.x;
    line(commands, .5, .87 + variation.y, .5 + tilt, .35 + variation.y, "stem", .05 + variation.bits.z * .004);
    const petals = Math.max(3, 6 + modulo(source.phase, 4) + variation.bits.w - (state === "withered" ? 3 : 0));
    for (let index = 0; index < petals; index++) {
      const angle = index / petals * Math.PI * 2;
      ellipse(commands, .5 + tilt + Math.cos(angle) * (.12 + variation.scale * .025), .32 + variation.y + Math.sin(angle) * (.1 + variation.scale * .02), .07 + variation.scale * .012, .04 + variation.bits.z * .004, "petal", "outline", .012);
    }
    circle(commands, .5 + tilt, .32 + variation.y, .065 + variation.scale * .014, "flowerCenter", "outline", .012);
    polygon(commands, [[.49 + variation.x, .66], [.27, .55 + variation.y], [.46 + variation.x, .74]], "leaf", "outline", .012);
  }
}

function puddleWaterDecorationPattern(asset, source, commands, random) {
  const count = 2 + modulo(source.phase + source.motif, 3);
  const variation = materialVariation(source, random);
  for (let index = 0; index < count; index++) {
    const x = .25 + variation.x + random() * (.44 + variation.scale * .04), y = .3 + variation.y + random() * (.4 + variation.scale * .04);
    const rx = .1 + random() * (.14 + variation.bits.z * .01), ry = .04 + random() * (.05 + variation.bits.w * .008);
    ellipse(commands, x, y, rx, ry, index % 2 ? "fluid" : null, "emissive", .014);
    ellipse(commands, x - rx * .12, y - ry * .25, rx * .48, ry * .32, null, "line", .01);
  }
}

function crackStainDecorationPattern(asset, source, commands, random) {
  const branches = 2 + modulo(source.phase + source.motif, 4);
  const variation = materialVariation(source, random);
  for (let index = 0; index < branches; index++) {
    const x = .22 + variation.x + random() * (.5 + variation.scale * .04), y = .2 + variation.y + random() * (.52 + variation.scale * .04);
    const midX = x + (random() - .5) * .2, midY = y + .12 + random() * .12;
    const endX = midX + (random() - .5) * .18, endY = midY + .12 + random() * .16;
    push(commands, "polyline", { points: [[x, y], [midX, midY], [endX, endY]], fill: null, stroke: "outline", lineWidth: .018 });
    if (index % 2 === 0) line(commands, midX, midY, midX + (random() - .5) * .18, midY + .1, "outline", .012);
  }
  for (let index = 0; index < 2; index++) ellipse(commands, .3 + random() * .4, .35 + random() * .35, .08 + random() * .07, .035 + random() * .04, "secondary", null, .01);
}

function paperBlueprintDecorationPattern(asset, source, commands, random) {
  const sheets = 1 + modulo(source.phase + source.motif, 2);
  const variation = materialVariation(source, random);
  for (let index = 0; index < sheets; index++) {
    const x = .2 + index * .14 + variation.x, y = .16 + (index % 2) * .08 + variation.y;
    const width = .54 - index * .07 + variation.scale * .04, height = .58 - index * .07 + variation.scale * .04;
    rect(commands, x, y, width, height, "body", "outline", .018, .012);
    polygon(commands, [[x + width - .12, y], [x + width, y + .12], [x + width - .12, y + .12]], "secondary", "line", .01);
    for (let row = 0; row < 4; row++) line(commands, x + .1, y + .18 + row * .09, x + width - .1 - (row % 2) * .08, y + .18 + row * .09, row === 0 ? "accent" : "line", .012);
    if (index === 0) rect(commands, x + .1, y + .4, .16, .12, null, "emissive", .014, 0);
  }
}

function bookStackDecorationPattern(asset, source, commands, random) {
  const count = 2 + modulo(source.phase + source.motif, 3);
  const variation = materialVariation(source, random);
  for (let index = 0; index < count; index++) {
    const x = .22 + index * .04 + variation.x, y = .7 - index * (.11 + variation.bits.z * .01) + variation.y;
    const width = .52 - index * .05 + variation.scale * .04;
    rect(commands, x, y, width, .1 + variation.bits.w * .008, index % 2 ? "secondary" : "body", "outline", .018, .008);
    line(commands, x + .12, y + .025, x + width - .08, y + .025, "detail", .01);
    line(commands, x + .1, y + .09, x + width - .16, y + .09, "accent", .01);
  }
}

function textileDecorationPattern(asset, source, commands, random) {
  const mode = modulo(source.phase + source.motif, 3);
  const variation = materialVariation(source, random);
  if (mode === 0) {
    rect(commands, .16 + variation.x, .28 + variation.y, .62 + variation.scale * .06, .4 + variation.scale * .05, "fabric", "outline", .025, .06);
    for (let index = 0; index < 5; index++) line(commands, .2 + index * .14 + variation.x, .33, .3 + index * .11 + variation.x, .67 + variation.y, "trim", .012);
  } else if (mode === 1) {
    polygon(commands, [[.18 + variation.x, .2], [.82 + variation.x, .2], [.72, .78 + variation.y], [.28, .78]], "fabric", "outline", .025);
    for (let index = 0; index < 6; index++) line(commands, .22 + index * .1 + variation.x, .72 + variation.y, .24 + index * .09 + variation.x, .84, "trim", .012);
  } else if (mode === 2) {
    ellipse(commands, .5 + variation.x, .53 + variation.y, .3 + variation.scale * .05, .19 + variation.scale * .04, "fabric", "outline", .025);
    ellipse(commands, .5 + variation.x, .5 + variation.y, .16 + variation.scale * .03, .08 + variation.scale * .025, null, "accent", .018);
    for (let index = 0; index < 4; index++) line(commands, .2 + index * .18 + variation.x, .38, .26 + index * .16 + variation.x, .68 + variation.y, "trim", .012);
  }
}

function bannerHangingDecorationPattern(asset, source, commands, random) {
  const variation = materialVariation(source, random);
  line(commands, .5 + variation.x, .08, .5 + variation.x, .88 + variation.y, "trim", .022 + variation.bits.z * .003);
  const mode = modulo(source.phase + source.motif, 3);
  if (mode === 0) polygon(commands, [[.52 + variation.x, .2], [.84 + variation.x, .28], [.76 + variation.x, .68 + variation.y], [.52 + variation.x, .78]], "fabric", "outline", .022);
  else if (mode === 1) polygon(commands, [[.48 + variation.x, .18], [.82 + variation.x, .24], [.7 + variation.x, .7], [.5 + variation.x, .82 + variation.y]], "body", "accent", .022);
  else if (mode === 2) polygon(commands, [[.5 + variation.x, .16], [.8 + variation.x, .3], [.72 + variation.x, .72], [.5 + variation.x, .62]], "secondary", "outline", .022);
  for (let index = 0; index < 4; index++) line(commands, .56 + index * .055 + variation.x, .7 + variation.y, .56 + index * .055 + variation.x, .82 + random() * .06, "trim", .012);
}

function ritualShrineDecorationPattern(asset, source, commands, random) {
  const mode = modulo(source.phase + source.motif, 3);
  const variation = materialVariation(source, random);
  if (mode === 0) {
    ellipse(commands, .5 + variation.x, .58 + variation.y, .26 + variation.scale * .05, .15 + variation.scale * .04, null, "accent", .025);
    ellipse(commands, .5 + variation.x, .58 + variation.y, .13 + variation.scale * .03, .075 + variation.scale * .02, "secondary", "emissive", .014);
    for (const x of [.25, .5, .75]) {
      line(commands, x + variation.x, .78, x + variation.x, .42 + variation.y, "trim", .018);
      circle(commands, x + variation.x, .36 + variation.y, .05 + variation.bits.z * .006, "emissive", "outline", .012);
    }
  } else if (mode === 1) {
    polygon(commands, [[.5 + variation.x, .1], [.84, .72 + variation.y], [.16, .72]], null, "accent", .028);
    circle(commands, .5 + variation.x, .5 + variation.y, .1 + variation.scale * .025, "body", "emissive", .018);
    for (let index = 0; index < 5; index++) line(commands, .3 + index * .09 + variation.x, .76 + variation.y, .34 + index * .075 + variation.x, .84, "trim", .012);
  } else if (mode === 2) {
    rect(commands, .24 + variation.x, .42 + variation.y, .46 + variation.scale * .06, .25 + variation.scale * .04, "body", "outline", .025, .02);
    polygon(commands, [[.22, .42], [.5 + variation.x, .16], [.78, .42 + variation.y]], "secondary", "outline", .022);
    rect(commands, .43 + variation.x, .52 + variation.y, .12 + variation.scale * .02, .16 + variation.scale * .03, null, "emissive", .014, .01);
  }
}

function marketCraftDecorationPattern(asset, source, commands, random) {
  const mode = modulo(source.phase + source.motif, 4);
  const variation = materialVariation(source, random);
  if (mode === 0) {
    ellipse(commands, .5 + variation.x, .58 + variation.y, .24 + variation.scale * .05, .15 + variation.scale * .04, "body", "outline", .022);
    for (let index = 0; index < 5; index++) line(commands, .25 + index * .11 + variation.x, .48 + variation.y, .27 + index * .1 + variation.x, .7, "trim", .012);
    ellipse(commands, .5 + variation.x, .42 + variation.y, .16 + variation.scale * .03, .05 + variation.bits.z * .006, null, "accent", .014);
  } else if (mode === 1) {
    for (let index = 0; index < 3; index++) {
      const x = .28 + index * (.19 + variation.scale * .02) + variation.x;
      polygon(commands, [[x, .2 + variation.y], [x + .12 + variation.scale * .02, .26], [x + .09, .68], [x - .07, .72 + variation.y], [x - .11, .3]], index % 2 ? "secondary" : "body", "outline", .018);
    }
  } else if (mode === 2) {
    ellipse(commands, .5 + variation.x, .5 + variation.y, .17 + variation.scale * .04, .26 + variation.scale * .05, null, "trim", .028);
    for (let index = 0; index < 6; index++) line(commands, .32 + index * .06 + variation.x, .26, .38 + index * .055 + variation.x, .74 + variation.y, "accent", .012);
    line(commands, .28 + variation.x, .28 + variation.y, .72 + variation.x, .72 + variation.y, "body", .018);
  } else if (mode === 3) {
    const points = Array.from({ length: 6 }, (_, index) => [.18 + index * (.11 + variation.scale * .018) + variation.x, .5 + Math.sin(index) * (.1 + variation.scale * .025) + variation.y]);
    push(commands, "polyline", { points, fill: null, stroke: "trim", lineWidth: .028 });
    for (const [x, y] of points) circle(commands, x, y, .03 + variation.bits.z * .006, "accent", "outline", .01);
  }
}

function industrialMarkingDecorationPattern(asset, source, commands, random) {
  const mode = modulo(source.phase + source.motif, 3);
  const variation = materialVariation(source, random);
  if (mode === 0) {
    const stripes = 4 + variation.bits.z % 2;
    for (let index = 0; index < stripes; index++) {
      const x = .12 + index * (.7 / Math.max(1, stripes - 1)) + variation.x;
      polygon(commands, [[x, .74 + variation.y], [x + .1 + variation.scale * .025, .74], [x + .18 + variation.scale * .04, .26], [x + .08, .26 + variation.y]], index % 2 ? "warning" : "accent", null, .01);
    }
  } else if (mode === 1) {
    polygon(commands, [[.12 + variation.x, .5], [.62 + variation.x, .5 + variation.y], [.62, .32], [.9, .6], [.62, .88], [.62 + variation.x, .7], [.12 + variation.x, .7]], null, "warning", .032 + variation.bits.z * .004);
    for (let index = 0; index < 3 + variation.bits.w % 2; index++) line(commands, .2 + variation.x, .38 + index * .1 + variation.y, .52 + variation.x, .38 + index * .1 + variation.y, "line", .012);
  } else if (mode === 2) {
    rect(commands, .18 + variation.x, .24 + variation.y, .58 + variation.scale * .06, .45 + variation.scale * .05, null, "warning", .026 + variation.bits.z * .003, .02);
    line(commands, .25 + variation.x, .38 + variation.y, .75 + variation.x, .62 + variation.y, "warning", .018);
    line(commands, .75 + variation.x, .38 + variation.y, .25 + variation.x, .62 + variation.y, "warning", .018);
    circle(commands, .5 + variation.x, .5 + variation.y, .08 + variation.bits.w * .006, null, "emissive", .014);
  }
}

function machineDetailDecorationPattern(asset, source, commands, random) {
  const mode = modulo(source.phase + source.motif, 4);
  const variation = materialVariation(source, random);
  if (mode === 0) {
    rect(commands, .2 + variation.x, .27 + variation.y, .54 + variation.scale * .06, .43 + variation.scale * .05, "metal", "outline", .026 + variation.bits.z * .003, .035);
    for (let index = 0; index < 3; index++) circle(commands, .32 + index * .16 + variation.x, .51 + variation.y, .05 + variation.scale * .012, index === modulo(source.phase, 3) ? "emissive" : "panel", "outline", .012);
  } else if (mode === 1) {
    circle(commands, .5 + variation.x, .5 + variation.y, .22 + variation.scale * .05, null, "outline", .032);
    circle(commands, .5 + variation.x, .5 + variation.y, .07 + variation.bits.z * .006, "emissive", "outline", .014);
    const spokes = 7 + variation.bits.w;
    for (let index = 0; index < spokes; index++) {
      const angle = index / spokes * Math.PI * 2;
      line(commands, .5 + variation.x + Math.cos(angle) * .14, .5 + variation.y + Math.sin(angle) * .14, .5 + variation.x + Math.cos(angle) * (.25 + variation.scale * .04), .5 + variation.y + Math.sin(angle) * (.25 + variation.scale * .04), "trim", .014);
    }
  } else if (mode === 2) {
    rect(commands, .26 + variation.x, .28 + variation.y, .43 + variation.scale * .05, .38 + variation.scale * .05, "metal", "outline", .025, .018);
    for (let index = 0; index < 4; index++) line(commands, .32 + index * .11 + variation.x, .36 + variation.y, .32 + index * .11 + variation.x, .62 + variation.y, index % 2 ? "panel" : "emissive", .018);
    line(commands, .2 + variation.x, .76 + variation.y, .8 + variation.x, .76 + variation.y, "warning", .018);
  } else if (mode === 3) {
    polygon(commands, [[.2 + variation.x, .72], [.28, .28 + variation.y], [.72 + variation.x, .22], [.82, .72 + variation.y]], "metal", "outline", .025);
    for (let index = 0; index < 3 + variation.bits.w % 2; index++) line(commands, .32 + variation.x, .34 + index * .11 + variation.y, .68 + variation.x, .34 + index * .11 + variation.y, "panel", .014);
    circle(commands, .5 + variation.x, .82 + variation.y, .04 + variation.bits.z * .006, "warning", "outline", .01);
  }
}

function cableCircuitDecorationPattern(asset, source, commands, random) {
  const variation = materialVariation(source, random);
  const points = [[.12 + variation.x, .72 + variation.y], [.28 + variation.x, .72], [.38, .42 + variation.y], [.62 + variation.x, .42], [.72, .22 + variation.y], [.9, .22]];
  push(commands, "polyline", { points, fill: null, stroke: "line", lineWidth: .026 });
  push(commands, "polyline", { points: points.map(([x, y], index) => [x, y + (index % 2 ? .03 : -.03) + variation.y]), fill: null, stroke: "emissive", lineWidth: .012 });
  for (const [x, y] of points) circle(commands, x, y, .04 + variation.scale * .01, "accent", "outline", .012);
}

function hologramGlyphDecorationPattern(asset, source, commands, random) {
  const mode = modulo(source.phase + source.motif, 4);
  const variation = materialVariation(source, random);
  if (mode === 0) {
    const sides = 3 + modulo(source.phase + variation.bits.z, 6);
    const rotation = variation.bits.x * .04;
    polygon(commands, Array.from({ length: sides }, (_, index) => [.5 + variation.x + Math.cos(index / sides * Math.PI * 2 + rotation) * (.24 + variation.scale * .05), .5 + variation.y + Math.sin(index / sides * Math.PI * 2 + rotation) * (.24 + variation.scale * .05)]), null, "emissive", .032 + variation.bits.w * .003);
    circle(commands, .5 + variation.x, .5 + variation.y, .07 + variation.scale * .014, "accent", "outline", .012);
  } else if (mode === 1) {
    circle(commands, .5 + variation.x, .5 + variation.y, .24 + variation.scale * .05, null, "emissive", .022);
    line(commands, .25 + variation.x, .5 + variation.y, .75 + variation.x, .5 + variation.y, "accent", .02);
    line(commands, .5 + variation.x, .25 + variation.y, .5 + variation.x, .75 + variation.y, "accent", .02);
    polygon(commands, [[.5 + variation.x, .18], [.82 + variation.x, .5], [.5 + variation.x, .82], [.18 + variation.x, .5]], null, "line", .014);
  } else if (mode === 2) {
    const rows = 3 + variation.bits.w % 3;
    for (let index = 0; index < rows; index++) {
      const y = .22 + index * (.56 / Math.max(1, rows - 1)) + variation.y;
      line(commands, .2 + variation.x, y, .8 + variation.x, y, "emissive", .016, .65);
      if (index % 2) line(commands, .28 + variation.x, y - .06, .42 + variation.x, y + .06, "accent", .022);
    }
  } else if (mode === 3) {
    polygon(commands, [[.5 + variation.x, .12], [.58, .4 + variation.y], [.86, .5], [.58 + variation.x, .6], [.5, .88 + variation.y], [.42, .6], [.14 + variation.x, .5], [.42, .4]], null, "emissive", .025);
    circle(commands, .5 + variation.x, .5 + variation.y, .045 + variation.bits.z * .006, "accent", "outline", .01);
  }
}

function crystalDecorationPattern(asset, source, commands, random) {
  const count = 2 + modulo(source.phase + source.motif, 4);
  const variation = materialVariation(source, random);
  for (let index = 0; index < count; index++) {
    const x = .26 + index * (.14 + variation.scale * .02) + variation.x, height = .22 + (index % 3) * .07 + variation.scale * .04;
    const lean = variation.y * (index % 2 ? 1 : -1);
    polygon(commands, [[x, .8], [x + .09 + lean, .8 - height], [x + .18, .8], [x + .12, .84 + variation.y], [x + .05, .84]], index % 2 ? "emissive" : "accent", "outline", .014);
    line(commands, x + .09 + lean, .8 - height + .04, x + .09 + lean, .77, "line", .01);
  }
}

function fungalSporeDecorationPattern(asset, source, commands, random) {
  const count = 3 + modulo(source.phase + source.motif, 4);
  const variation = materialVariation(source, random);
  for (let index = 0; index < count; index++) {
    const x = .24 + index * (.14 + variation.scale * .02) + variation.x, capY = .42 + (index % 2) * .08 + variation.y;
    line(commands, x, .82, x + variation.x, capY, "stem", .022);
    ellipse(commands, x, capY, .095 + variation.scale * .018, .06 + variation.scale * .014, index % 2 ? "tissue" : "organic", "outline", .014);
    for (let spore = 0; spore < 2 + variation.bits.z % 2; spore++) circle(commands, x + (spore % 2 ? .13 : -.11) + variation.x, capY - .1 - spore * .045, .018, "bioluminescent", null, .008);
  }
}

function organicDecorationPattern(asset, source, commands, random) {
  const mode = modulo(source.phase + source.motif, 3);
  const variation = materialVariation(source, random);
  if (mode === 0) {
    const points = [[.12 + variation.x, .78], [.28, .62 + variation.y], [.42 + variation.x, .66], [.58, .38 + variation.y], [.74 + variation.x, .42], [.88, .2 + variation.y]];
    push(commands, "polyline", { points, fill: null, stroke: "vein", lineWidth: .032 + variation.bits.z * .003 });
    for (const [x, y] of points.slice(1, 5)) circle(commands, x, y, .04 + variation.scale * .01, "tissue", "outline", .01);
  } else if (mode === 1) {
    ellipse(commands, .5 + variation.x, .5 + variation.y, .26 + variation.scale * .05, .21 + variation.scale * .04, "membrane", "outline", .025);
    for (let index = 0; index < 5; index++) line(commands, .23 + index * .12 + variation.x, .3, .3 + index * .09 + variation.x, .7 + variation.y, "vein", .018);
  } else if (mode === 2) {
    for (let index = 0; index < 4; index++) {
      const x = .28 + index * (.12 + variation.scale * .02) + variation.x;
      line(commands, x, .84 + variation.y, x + (index % 2 ? .08 : -.08), .3 + variation.y, "vein", .026);
      ellipse(commands, x + (index % 2 ? .08 : -.08), .28 + variation.y, .06 + variation.scale * .012, .1 + variation.scale * .025, "tissue", "outline", .012);
    }
  }
}

function cosmicAbstractDecorationPattern(asset, source, commands, random) {
  const mode = modulo(source.phase + source.motif, 3);
  const variation = materialVariation(source, random);
  if (mode === 0) {
    polygon(commands, [[.5 + variation.x, .08], [.56, .42 + variation.y], [.9, .5], [.56 + variation.x, .58], [.5, .92], [.44, .58 + variation.y], [.1 + variation.x, .5], [.44, .42]], "emissive", "outline", .014);
    circle(commands, .5 + variation.x, .5 + variation.y, .06 + variation.scale * .014, "accent", "outline", .01);
  } else if (mode === 1) {
    ellipse(commands, .5 + variation.x, .5 + variation.y, .29 + variation.scale * .06, .14 + variation.scale * .035, null, "emissive", .018);
    ellipse(commands, .5 + variation.x, .5 + variation.y, .14 + variation.scale * .035, .29 + variation.scale * .06, null, "accent", .014);
    circle(commands, .5 + variation.x, .5 + variation.y, .045 + variation.bits.z * .006, "emissive", "outline", .01);
    for (const [x, y] of [[.18, .5], [.82, .5], [.5, .18], [.5, .82]]) circle(commands, x + variation.x, y + variation.y, .025, "accent", null, .008);
  } else if (mode === 2) {
    const sides = 5 + modulo(source.phase + variation.bits.z, 3);
    polygon(commands, Array.from({ length: sides }, (_, index) => [.5 + variation.x + Math.cos(index / sides * Math.PI * 2) * (.26 + variation.scale * .05), .5 + variation.y + Math.sin(index / sides * Math.PI * 2) * (.26 + variation.scale * .05)]), null, "emissive", .024);
    for (let index = 0; index < 4; index++) circle(commands, .2 + variation.x + random() * .6, .2 + variation.y + random() * .6, .02 + random() * .025, "accent", null, .008);
  }
}

function domesticPropDecorationPattern(asset, source, commands, random) {
  const name = String(asset.id).toLowerCase();
  const mode = hasToken(name, ["bottle", "cup", "vial"]) ? 0 : hasToken(name, ["basket", "bucket", "bowl"]) ? 1 : modulo(source.phase + source.motif, 2) + 2;
  const variation = materialVariation(source, random);
  if (mode === 0) {
    ellipse(commands, .5 + variation.x, .68 + variation.y, .14 + variation.scale * .035, .09 + variation.scale * .02, "body", "outline", .018);
    rect(commands, .4 + variation.x, .3, .18 + variation.scale * .03, .34 + variation.scale * .05, "body", "outline", .018, .04);
    rect(commands, .44 + variation.x, .22 + variation.y, .1 + variation.scale * .02, .09 + variation.bits.z * .006, "trim", "outline", .012, .01);
  } else if (mode === 1) {
    ellipse(commands, .5 + variation.x, .58 + variation.y, .24 + variation.scale * .05, .17 + variation.scale * .035, "body", "outline", .018);
    for (let index = 0; index < 5; index++) line(commands, .26 + index * .1 + variation.x, .48 + variation.y, .28 + index * .085 + variation.x, .72 + variation.y, "trim", .01);
  } else if (mode === 2) {
    rect(commands, .22 + variation.x, .32 + variation.y, .5 + variation.scale * .06, .35 + variation.scale * .05, "body", "outline", .02, .025);
    line(commands, .28 + variation.x, .42 + variation.y, .72 + variation.x, .42 + variation.y, "accent", .014);
    line(commands, .28 + variation.x, .58 + variation.y, .72 + variation.x, .58 + variation.y, "detail", .014);
  } else if (mode === 3) {
    const crownWidth = .2 + variation.scale * .05;
    polygon(commands, [[.5 + variation.x, .16], [.5 + crownWidth + variation.x, .38 + variation.y], [.66 + variation.x, .78], [.34, .78], [.5 - crownWidth + variation.x, .38]], "body", "outline", .022);
    line(commands, .34 + variation.x, .45 + variation.y, .66 + variation.x, .45 + variation.y + variation.scale * .018, "accent", .014);
  }
}

const DECORATION_FAMILY_HANDLERS = Object.freeze({
  vegetation: vegetationDecorationPattern,
  scatter: scatterDecorationPattern,
  "puddle-water": puddleWaterDecorationPattern,
  "crack-stain": crackStainDecorationPattern,
  "paper-blueprint": paperBlueprintDecorationPattern,
  "book-stack": bookStackDecorationPattern,
  textile: textileDecorationPattern,
  "banner-hanging": bannerHangingDecorationPattern,
  "ritual-shrine": ritualShrineDecorationPattern,
  "market-craft": marketCraftDecorationPattern,
  "industrial-marking": industrialMarkingDecorationPattern,
  "machine-detail": machineDetailDecorationPattern,
  "cable-circuit": cableCircuitDecorationPattern,
  "hologram-glyph": hologramGlyphDecorationPattern,
  crystal: crystalDecorationPattern,
  "fungal-spore": fungalSporeDecorationPattern,
  organic: organicDecorationPattern,
  "cosmic-abstract": cosmicAbstractDecorationPattern,
  abstract: cosmicAbstractDecorationPattern,
  "urban-signage": industrialMarkingDecorationPattern,
  'street-lighting': domesticPropDecorationPattern,
  'street-fixture': domesticPropDecorationPattern,
  'urban-cover': domesticPropDecorationPattern,
  'urban-waste': domesticPropDecorationPattern,
  "domestic-prop": domesticPropDecorationPattern
});

function detailDecorationPattern(asset, source, commands, random, mask, state) {
  const family = visualMetadataForAsset(asset).visualFamily;
  const handler = DECORATION_FAMILY_HANDLERS[family];
  if (!handler) throw new Error(`unsupported decoration visual family for ${asset.id}: ${family}`);
  handler(asset, source, commands, random, mask, state);
}

function energyDecorationPattern(asset, source, commands, random, mask, state) {
  const family = visualMetadataForAsset(asset).visualFamily;
  if (family === "ritual-shrine") ritualShrineDecorationPattern(asset, source, commands, random, state);
  else if (family === "cosmic-abstract") cosmicAbstractDecorationPattern(asset, source, commands, random, state);
  else hologramGlyphDecorationPattern(asset, source, commands, random, state);
}

function machineDecorationPattern(asset, source, commands, random, mask, state) {
  const family = visualMetadataForAsset(asset).visualFamily;
  if (family === "cable-circuit") cableCircuitDecorationPattern(asset, source, commands, random, state);
  else if (family === "industrial-marking") industrialMarkingDecorationPattern(asset, source, commands, random, state);
  else if (family === "market-craft") marketCraftDecorationPattern(asset, source, commands, random, state);
  else machineDetailDecorationPattern(asset, source, commands, random, state);
}

function scatterPatternHandler(asset, source, commands, random, mask, state) {
  const family = visualMetadataForAsset(asset).visualFamily;
  if (family === "puddle-water") puddleWaterDecorationPattern(asset, source, commands, random, state);
  else if (family === "crack-stain") crackStainDecorationPattern(asset, source, commands, random, state);
  else if (family === "crystal") crystalDecorationPattern(asset, source, commands, random, state);
  else if (family === "fungal-spore") fungalSporeDecorationPattern(asset, source, commands, random, state);
  else if (family === "organic") organicDecorationPattern(asset, source, commands, random, state);
  else scatterDecorationPattern(asset, source, commands, random, state);
}

const PATTERN_HANDLERS = Object.freeze({
  floor: Object.freeze({
    "panel-floor": panelFloorPattern,
    "network-floor": networkFloorPattern,
    "field-floor": fieldFloorPattern,
    "tessellation-floor": tessellationFloorPattern
  }),
  wall: Object.freeze({
    "structural-wall": structuralWallPattern,
    "field-wall": fieldWallPattern,
    "organic-wall": organicWallPattern,
    "geometric-wall": geometricWallPattern
  }),
  object: Object.freeze({
    "prop-object": propObjectPattern,
    "vegetation-object": vegetationObjectPattern,
    "machine-object": machineObjectPattern,
    "furniture-object": furnitureObjectPattern,
    "organic-object": organicObjectPattern,
    "abstract-object": abstractObjectPattern,
    "monument-object": monumentObjectPattern
  }),
  decoration: Object.freeze({
    "detail-decoration": detailDecorationPattern,
    "energy-decoration": energyDecorationPattern,
    "machine-decoration": machineDecorationPattern,
    "scatter-decoration": scatterPatternHandler,
    "plant-decoration": vegetationDecorationPattern
  })
});

function hasPatternHandler(kind, pattern) {
  return Boolean(PATTERN_HANDLERS[kind]?.[pattern]);
}

export function patternHandlerCoverage() {
  return Object.freeze(Object.fromEntries(Object.entries(PATTERN_HANDLERS).map(([kind, handlers]) => [kind, Object.freeze(Object.keys(handlers))])));
}

function compilePattern(asset, source, commands, context) {
  const random = rng((source.seed ^ Math.imul(context.variant + 1, 2654435761)) >>> 0);
  const handler = PATTERN_HANDLERS[asset.kind]?.[source.pattern];
  if (!handler) throw new Error(`unsupported pattern ${source.pattern} for ${asset.kind} asset ${asset.id}`);
  if (!compileSemanticPattern(asset, source, commands, random, context.state)) handler(asset, source, commands, random, context.connectionMask, context.state);
  else if (asset.kind === 'floor' && asset.topology !== 'fill') floorConnections(commands, context.connectionMask);
  else if (asset.kind === 'wall') {
    for (const [bit,x1,y1,x2,y2] of [[1,.35,0,.65,.12],[4,1,.35,.88,.65],[16,.35,1,.65,.88],[64,0,.35,.12,.65]]) {
      if (context.connectionMask & bit) line(commands,x1,y1,x2,y2,'outline',.06);
    }
  }
  // Semantic sprites deform their own material construction. Ice/energy cues remain shared.
  if(!source.semantic || ['frozen','holographic','unstable'].includes(context.state))stateDetails(commands, context.state, random);
}

function compileSourceOperation(operation, commands, asset, context) {
  if (operation.op === "pattern") return compilePattern(asset, operation, commands, context);
  if (operation.op === "rectangle" || operation.op === "roundedRectangle") return rect(commands, finite(operation.x), finite(operation.y), finite(operation.width), finite(operation.height), operation.fill || null, operation.stroke || null, finite(operation.lineWidth, .025), operation.op === "roundedRectangle" ? finite(operation.radius, .05) : 0);
  if (operation.op === "circle") return circle(commands, finite(operation.x), finite(operation.y), finite(operation.radius), operation.fill || null, operation.stroke || null, finite(operation.lineWidth, .025));
  if (operation.op === "ellipse") return ellipse(commands, finite(operation.x), finite(operation.y), finite(operation.radiusX), finite(operation.radiusY), operation.fill || null, operation.stroke || null, finite(operation.lineWidth, .025));
  if (operation.op === "line") return line(commands, finite(operation.x1), finite(operation.y1), finite(operation.x2), finite(operation.y2), operation.stroke || "line", finite(operation.lineWidth, .025));
  if (operation.op === "polyline" || operation.op === "polygon") return push(commands, operation.op, { points: operation.points.map(point => point.map(finite)), fill: operation.fill || null, stroke: operation.stroke || null, lineWidth: finite(operation.lineWidth, .025) });
  if (operation.op === "path") return polygon(commands, SAFE_PATHS[operation.name], operation.fill || null, operation.stroke || null, finite(operation.lineWidth, .025));
  const children = [];
  for (const child of operation.children || []) compileSourceOperation(child, children, asset, context);
  if (operation.op === "repeat") {
    for (let index = 0; index < Math.floor(operation.count); index++) push(commands, "group", { transform: { translateX: finite(operation.stepX) * index, translateY: finite(operation.stepY) * index, rotate: finite(operation.rotateStep) * index, scale: 1 }, children });
  } else if (operation.op === "jitter") {
    const jitterSeed = operation.seed ?? Math.floor(deterministicUnit(context.seed, asset.id, context.tileX, context.tileY, context.variant) * 0xffffffff);
    const random = rng(jitterSeed);
    push(commands, "group", { transform: { translateX: (random() - .5) * finite(operation.amountX, .02), translateY: (random() - .5) * finite(operation.amountY, .02), rotate: (random() - .5) * finite(operation.rotation, 4), scale: 1 }, children });
  } else if (operation.op === "transform") push(commands, "group", { transform: { translateX: finite(operation.x), translateY: finite(operation.y), rotate: finite(operation.rotate), scale: finite(operation.scale, 1) }, children });
  else push(commands, "group", { layer: operation.name || operation.op, clip: operation.op === "clip" ? operation.bounds || null : null, transform: { translateX: 0, translateY: 0, rotate: 0, scale: 1 }, children });
}

const SOLID_FLOOR_GEOMETRY = Object.freeze([Object.freeze({ type: "rect", x: 0, y: 0, width: 1, height: 1, fill: "base" })]);
const SOLID_WALL_GEOMETRY = Object.freeze([Object.freeze({ ...SOLID_FLOOR_GEOMETRY[0], fill: "outline" })]);

export function compileGeometry(asset, options = {}) {
  if (options.solidSurface && (asset.kind === "floor" || asset.kind === "wall")) {
    const commands = asset.kind === "wall" ? SOLID_WALL_GEOMETRY : SOLID_FLOOR_GEOMETRY;
    validateCompiledSlots(asset, commands);
    return commands;
  }
  validateGeometryRecipe(asset.geometryRecipe, `${asset.id}.geometryRecipe`, 0, asset.kind);
  const context = {
    state: asset.stateAliases?.[options.state] || String(options.state || "normal"),
    variant: Math.max(0, Math.min(15, Math.floor(Number(options.variant) || 0))),
    connectionMask: geometryMask(asset, options.connectionMask),
    seed: Number(options.worldSeed) >>> 0,
    tileX: Math.floor(Number(options.tileX) || 0),
    tileY: Math.floor(Number(options.tileY) || 0)
  };
  const coordinate = geometryUsesCoordinates(asset) ? `${context.seed}|${context.tileX}|${context.tileY}` : '';
  const cacheKey = `${geometrySourceIdentity(asset)}|${context.state}|${context.variant}|${context.connectionMask}|${coordinate}`;
  const cached = GEOMETRY_CACHE.get(cacheKey);
  if (cached) { validateCompiledSlots(asset,cached); return cached; }
  const commands = [];
  for (const operation of asset.geometryRecipe) compileSourceOperation(operation, commands, asset, context);
  validateCompiledSlots(asset,commands);
  const compiled = Object.freeze(commands);
  GEOMETRY_CACHE.set(cacheKey, compiled);
  while (GEOMETRY_CACHE.size > MAXIMUM_GEOMETRY_CACHE) GEOMETRY_CACHE.delete(GEOMETRY_CACHE.keys().next().value);
  return compiled;
}

function validateCompiledSlots(asset,commands) {
  let checked=PALETTE_CHECKS.get(asset);
  if(checked?.has(commands))return;
  const supported = new Set(renderSlotsFor(asset));
  const checkSlots = values => { for (const command of values) {
    for (const slot of [command.fill, command.stroke].filter(Boolean)) {
      if (!knownRenderSlot(slot) || !supported.has(slot)) throw new Error(`${asset.id}: undeclared render palette slot ${slot}`);
    }
    if (command.children) checkSlots(command.children);
  } };
  checkSlots(commands);
  if(SOURCE_IDENTITIES.has(asset)) {
    if(!checked){checked=new WeakSet();PALETTE_CHECKS.set(asset,checked);}
    checked.add(commands);
  }
}

export function clearGeometryCache() {
  GEOMETRY_CACHE.clear();
}

function recipeUsesCoordinates(recipe) {
  return (recipe || []).some(operation => (
    (operation.op === "jitter" && operation.seed === undefined)
    || recipeUsesCoordinates(operation.children)
  ));
}

export function geometryUsesCoordinates(asset) {
  return recipeUsesCoordinates(asset?.geometryRecipe);
}

export function geometryFingerprint(asset, options = {}) {
  return stableStringify(compileGeometry(asset, options));
}

function structuralNumber(value, step = .02) {
  return Math.round(finite(value) / step);
}

function structuralCommand(command) {
  if (command.type === "group") {
    const children = command.children.map(structuralCommand).filter(Boolean);
    return children.length ? {
      type: "group",
      layer: command.layer || null,
      clip: command.clip ? [structuralNumber(command.clip.x), structuralNumber(command.clip.y), structuralNumber(command.clip.width), structuralNumber(command.clip.height)] : null,
      transform: [structuralNumber(command.transform?.translateX), structuralNumber(command.transform?.translateY), structuralNumber(command.transform?.rotate, 5), structuralNumber(command.transform?.scale, .02)],
      children
    } : null;
  }
  if (command.type === "circle" && finite(command.radius) <= .012) return null;
  if (["rect", "roundedRect"].includes(command.type)) return {
    type: command.type,
    geometry: [structuralNumber(command.x), structuralNumber(command.y), structuralNumber(command.width), structuralNumber(command.height), structuralNumber(command.radius)],
    filled: Boolean(command.fill),
    stroked: Boolean(command.stroke)
  };
  if (command.type === "circle") return { type: command.type, geometry: [structuralNumber(command.x), structuralNumber(command.y), structuralNumber(command.radius)], filled: Boolean(command.fill), stroked: Boolean(command.stroke) };
  if (command.type === "ellipse") return { type: command.type, geometry: [structuralNumber(command.x), structuralNumber(command.y), structuralNumber(command.radiusX), structuralNumber(command.radiusY)], filled: Boolean(command.fill), stroked: Boolean(command.stroke) };
  if (command.type === "line") return { type: command.type, geometry: [structuralNumber(command.x1), structuralNumber(command.y1), structuralNumber(command.x2), structuralNumber(command.y2)], stroked: Boolean(command.stroke) };
  if (["polygon", "polyline"].includes(command.type)) return {
    type: command.type,
    points: command.points.map(([x, y]) => [structuralNumber(x), structuralNumber(y)]),
    filled: Boolean(command.fill),
    stroked: Boolean(command.stroke)
  };
  return { type: command.type };
}

export function geometryStructuralFingerprint(asset, options = {}) {
  return stableStringify(compileGeometry(asset, options).map(structuralCommand).filter(Boolean));
}

function colorFor(palette, slot) {
  return renderColor(palette, slot);
}

function applyCanvasCommand(context, command, palette, size) {
  if (command.type === "group") {
    context.save();
    const transform = command.transform || {};
    context.translate((transform.translateX || 0) * size, (transform.translateY || 0) * size);
    context.rotate((transform.rotate || 0) * Math.PI / 180);
    context.scale(transform.scale || 1, transform.scale || 1);
    if (command.clip) {
      context.beginPath();
      context.rect(command.clip.x * size, command.clip.y * size, command.clip.width * size, command.clip.height * size);
      context.clip();
    }
    for (const child of command.children) applyCanvasCommand(context, child, palette, size);
    context.restore();
    return;
  }
  context.save();
  context.globalAlpha *= command.alpha ?? 1;
  if (command.fill) context.fillStyle = colorFor(palette, command.fill);
  if (command.stroke) context.strokeStyle = colorFor(palette, command.stroke);
  context.lineWidth = Math.max(1, (command.lineWidth || .02) * size);
  context.lineJoin = "round";
  context.lineCap = "round";
  context.beginPath();
  if (command.type === "rect" || command.type === "roundedRect") {
    const x = command.x * size, y = command.y * size, width = command.width * size, height = command.height * size;
    if (command.type === "roundedRect" && typeof context.roundRect === "function") context.roundRect(x, y, width, height, command.radius * size);
    else context.rect(x, y, width, height);
  } else if (command.type === "circle") context.arc(command.x * size, command.y * size, command.radius * size, 0, Math.PI * 2);
  else if (command.type === "ellipse") context.ellipse(command.x * size, command.y * size, command.radiusX * size, command.radiusY * size, 0, 0, Math.PI * 2);
  else if (command.type === "line") { context.moveTo(command.x1 * size, command.y1 * size); context.lineTo(command.x2 * size, command.y2 * size); }
  else if (["polygon", "polyline"].includes(command.type)) {
    command.points.forEach(([x, y], index) => index ? context.lineTo(x * size, y * size) : context.moveTo(x * size, y * size));
    if (command.type === "polygon") context.closePath();
  }
  if (command.fill) context.fill();
  if (command.stroke) context.stroke();
  context.restore();
}

export function renderCanvasGeometry(context, asset, { x = 0, y = 0, size = 48, appearance = {}, theme = null, scene = null, worldSeed = 1, tileX = 0, tileY = 0, timeMs = 0, connectionMask = 0, accessibility = {} } = {}) {
  const resolved = appearance.effectivePalette ? appearance : resolveAppearance(asset, appearance, { theme, scene });
  const commands = compileGeometry(asset, { ...resolved, connectionMask, worldSeed, tileX, tileY });
  const motion = motionSample(asset, { worldSeed, x: tileX, y: tileY, variant: resolved.variant, timeMs, reduceMotion: resolved.solidSurface || accessibility.reduceMotion, reduceFlicker: accessibility.reduceFlicker });
  context.save();
  context.translate(x + size / 2, y + size / 2);
  context.rotate(resolved.orientation * Math.PI / 180);
  const motionRotate = ["sway", "flutter", "spin"].includes(motion.type) ? motion.amount * 120 : 0;
  context.rotate(motionRotate * Math.PI / 180);
  const pulse = motion.type === "pulse" ? 1 + motion.amount : 1;
  context.scale(pulse, pulse);
  const bob = ["bob", "bubble", "steam"].includes(motion.type) ? motion.amount * size : 0;
  const flow = ["scroll", "flow"].includes(motion.type) ? motion.amount * size * 4 : 0;
  if (motion.type === "flicker") context.globalAlpha *= 1 - Math.min(.35, Math.abs(motion.amount) * 6);
  context.translate(-size / 2 + flow, -size / 2 + bob);
  for (const command of commands) applyCanvasCommand(context, command, resolved.effectivePalette, size);
  context.restore();
  return { commands, appearance: resolved, motion };
}

function defaultCanvasFactory(width, height) {
  if (typeof OffscreenCanvas === "function") return new OffscreenCanvas(width, height);
  if (typeof document !== "undefined") {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    return canvas;
  }
  throw new Error("Core visual sprite cache requires a Canvas implementation");
}

function spritePixelRatio(value) {
  return Math.max(1, Math.min(3, Number(value) || 1));
}

function spritePixelSize(size, dpr) {
  return Math.max(1, Math.round(Math.max(1, Number(size) || 1) * dpr));
}

function rasterPaddingRatio(commands, logicalSize) {
  // Flat canonical geometry has exact primitive bounds. Nested authored transforms
  // retain the established padding until a transformed-bound contract is supplied.
  if(commands.some(c=>c.type==='group'))return SPRITE_PADDING_RATIO;
  let minX=0,minY=0,maxX=1,maxY=1;
  for(const c of commands){
    let left,top,right,bottom;
    if(c.type==='rect'||c.type==='roundedRect'){left=c.x;top=c.y;right=c.x+c.width;bottom=c.y+c.height;}
    else if(c.type==='circle'){left=c.x-c.radius;right=c.x+c.radius;top=c.y-c.radius;bottom=c.y+c.radius;}
    else if(c.type==='ellipse'){left=c.x-c.radiusX;right=c.x+c.radiusX;top=c.y-c.radiusY;bottom=c.y+c.radiusY;}
    else if(c.type==='line'){left=Math.min(c.x1,c.x2);right=Math.max(c.x1,c.x2);top=Math.min(c.y1,c.y2);bottom=Math.max(c.y1,c.y2);}
    else if(c.points?.length){left=Math.min(...c.points.map(p=>p[0]));right=Math.max(...c.points.map(p=>p[0]));top=Math.min(...c.points.map(p=>p[1]));bottom=Math.max(...c.points.map(p=>p[1]));}
    else return SPRITE_PADDING_RATIO;
    const stroke=c.stroke?Math.max(1/logicalSize,c.lineWidth||.02)/2:0;
    minX=Math.min(minX,left-stroke);minY=Math.min(minY,top-stroke);maxX=Math.max(maxX,right+stroke);maxY=Math.max(maxY,bottom+stroke);
  }
  return Math.max(-minX,-minY,maxX-1,maxY-1)+2/logicalSize;
}

function spriteIdentity(asset, resolved, options, coordinateSensitive) {
  const used = new Set();
  const walk = commands => { for (const c of commands) { for (const s of [c.fill,c.stroke].filter(Boolean)) used.add(s);if(c.children)walk(c.children); } };
  walk(compileGeometry(asset,{...resolved,...options}));
  return stableStringify({
    assetId: asset.id,
    source: geometrySourceIdentity(asset),
    state: asset.stateAliases?.[resolved.state] || resolved.state,
    variant: resolved.variant,
    ...(resolved.solidSurface && { solidSurface: true }),
    palette: Object.fromEntries([...used].sort().map(slot=>[slot,renderColor(resolved.effectivePalette,slot)])),
    connectionMask: geometryMask(asset, options.connectionMask),
    coordinate: coordinateSensitive ? [Number(options.worldSeed) >>> 0, Math.floor(Number(options.tileX) || 0), Math.floor(Number(options.tileY) || 0)] : null
  });
}

function disposeSprite(entry) {
  try { entry?.canvas?.close?.(); } catch { /* best-effort native release */ }
  if (entry?.canvas && "width" in entry.canvas) {
    try { entry.canvas.width = 0; entry.canvas.height = 0; } catch { /* best-effort backing-store release */ }
  }
}

export class CoreVisualSpriteCache {
  constructor({ canvasFactory = defaultCanvasFactory, maximumBytes = DEFAULT_SPRITE_CACHE_BYTES } = {}) {
    this.canvasFactory = canvasFactory;
    this.maximumBytes = Math.max(1024, Math.floor(Number(maximumBytes) || DEFAULT_SPRITE_CACHE_BYTES));
    this.entries = new Map();
    this.bytes = 0;
    this.stats = { hits: 0, misses: 0, evictions: 0, rasterizations: 0, geometryCommands: 0 };
  }

  prepare(asset, { appearance = {}, theme = null, scene = null, worldSeed = 1, tileX = 0, tileY = 0, connectionMask = 0 } = {}) {
    if (!asset?.id) throw new Error("Core visual sprite cache requires a catalog asset");
    const resolved = appearance.effectivePalette ? appearance : resolveAppearance(asset, appearance, { theme, scene });
    const coordinateSensitive = !resolved.solidSurface && geometryUsesCoordinates(asset);
    const options = { worldSeed, tileX, tileY, connectionMask: resolved.solidSurface ? 0 : connectionMask };
    return {
      asset,
      resolved,
      worldSeed: Number(worldSeed) >>> 0,
      tileX: Number(tileX) || 0,
      tileY: Number(tileY) || 0,
      connectionMask: Number(connectionMask) & 255,
      coordinateSensitive,
      identity: spriteIdentity(asset, resolved, options, coordinateSensitive)
    };
  }

  getPrepared(prepared, { size = 48, dpr = 1 } = {}) {
    const ratio = spritePixelRatio(dpr);
    const pixelSize = spritePixelSize(size, ratio);
    const key = `${prepared.identity}|${pixelSize}|${ratio}`;
    const cached = this.entries.get(key);
    if (cached) {
      this.entries.delete(key);
      this.entries.set(key, cached);
      this.stats.hits += 1;
      return cached;
    }
    this.stats.misses += 1;
    const logicalSize = pixelSize / ratio;
    const commands=compileGeometry(prepared.asset,{...prepared.resolved,worldSeed:prepared.worldSeed,tileX:prepared.tileX,tileY:prepared.tileY,connectionMask:prepared.connectionMask});
    const paddingPixels = Math.max(2, Math.ceil(pixelSize * rasterPaddingRatio(commands,logicalSize)));
    const totalPixels = pixelSize + paddingPixels * 2;
    const canvas = this.canvasFactory(totalPixels, totalPixels);
    canvas.width = totalPixels;
    canvas.height = totalPixels;
    const context = canvas.getContext("2d", { alpha: true });
    if (!context) throw new Error("Core visual sprite cache could not create a 2D context");
    if (typeof context.setTransform === "function") context.setTransform(ratio, 0, 0, ratio, 0, 0);
    else if (typeof context.scale === "function") context.scale(ratio, ratio);
    const padding = paddingPixels / ratio;
    const rendered = renderCanvasGeometry(context, prepared.asset, {
      x: padding,
      y: padding,
      size: logicalSize,
      appearance: { ...prepared.resolved, orientation: 0 },
      worldSeed: prepared.worldSeed,
      tileX: prepared.tileX,
      tileY: prepared.tileY,
      connectionMask: prepared.connectionMask,
      accessibility: { reduceMotion: true, reduceFlicker: true }
    });
    const entry = {
      key,
      canvas,
      bytes: totalPixels * totalPixels * 4,
      logicalSize,
      padding,
      coordinateSensitive: prepared.coordinateSensitive,
      transient: totalPixels * totalPixels * 4 > this.maximumBytes
    };
    this.stats.rasterizations += 1;
    this.stats.geometryCommands += rendered.commands.length;
    if (entry.transient) return entry;
    this.entries.set(key, entry);
    this.bytes += entry.bytes;
    this.prune();
    return entry;
  }

  drawPrepared(context, prepared, { x = 0, y = 0, size = 48, dpr = 1, timeMs = 0, accessibility = {} } = {}) {
    const entry = this.getPrepared(prepared, { size, dpr });
    const motion = motionSample(prepared.asset, {
      worldSeed: prepared.worldSeed,
      x: prepared.tileX,
      y: prepared.tileY,
      variant: prepared.resolved.variant,
      timeMs,
      reduceMotion: prepared.resolved.solidSurface || accessibility.reduceMotion,
      reduceFlicker: accessibility.reduceFlicker
    });
    const motionRotate = ["sway", "flutter", "spin"].includes(motion.type) ? motion.amount * 120 : 0;
    const pulse = motion.type === "pulse" ? 1 + motion.amount : 1;
    const bob = ["bob", "bubble", "steam"].includes(motion.type) ? motion.amount * size : 0;
    const flow = ["scroll", "flow"].includes(motion.type) ? motion.amount * size * 4 : 0;
    const scale = size / entry.logicalSize;
    const total = (entry.logicalSize + entry.padding * 2) * scale;
    // Most visible instances are rigid. Keep the parent's transform/alpha and
    // place the same padded raster directly, avoiding six identity transforms.
    if (prepared.resolved.orientation === 0 && motion.amount === 0) {
      const padding = entry.padding * scale;
      context.drawImage(entry.canvas, x - padding, y - padding, total, total);
      if (entry.transient) disposeSprite(entry);
      return { appearance: prepared.resolved, motion, cacheEntry: entry };
    }
    context.save();
    context.translate(x + size / 2, y + size / 2);
    context.rotate((prepared.resolved.orientation + motionRotate) * Math.PI / 180);
    context.scale(pulse, pulse);
    if (motion.type === "flicker") context.globalAlpha *= 1 - Math.min(.35, Math.abs(motion.amount) * 6);
    context.translate(flow, bob);
    context.drawImage(entry.canvas, -total / 2, -total / 2, total, total);
    context.restore();
    if (entry.transient) disposeSprite(entry);
    return { appearance: prepared.resolved, motion, cacheEntry: entry };
  }

  draw(context, asset, options = {}) {
    return this.drawPrepared(context, this.prepare(asset, options), options);
  }

  setMaximumBytes(value) {
    this.maximumBytes = Math.max(1024, Math.floor(Number(value) || DEFAULT_SPRITE_CACHE_BYTES));
    this.prune();
  }

  prune() {
    while (this.bytes > this.maximumBytes && this.entries.size) {
      const [key, entry] = this.entries.entries().next().value;
      this.entries.delete(key);
      this.bytes -= entry.bytes;
      this.stats.evictions += 1;
      disposeSprite(entry);
    }
  }

  clear({ coordinateOnly = false } = {}) {
    for (const [key, entry] of this.entries) {
      if (coordinateOnly && !entry.coordinateSensitive) continue;
      this.entries.delete(key);
      this.bytes -= entry.bytes;
      disposeSprite(entry);
    }
    this.bytes = Math.max(0, this.bytes);
  }

  resetMetrics() {
    this.stats = { hits: 0, misses: 0, evictions: 0, rasterizations: 0, geometryCommands: 0 };
  }

  metrics() {
    const requests = this.stats.hits + this.stats.misses;
    return {
      entries: this.entries.size,
      bytes: this.bytes,
      maximumBytes: this.maximumBytes,
      hits: this.stats.hits,
      misses: this.stats.misses,
      hitRate: requests ? this.stats.hits / requests : 0,
      evictions: this.stats.evictions,
      rasterizations: this.stats.rasterizations,
      geometryCommands: this.stats.geometryCommands
    };
  }
}

function xml(value) {
  return String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function svgCommand(command, palette) {
  if (command.type === "group") {
    const transform = command.transform || {};
    const attributes = `transform="translate(${finite(transform.translateX)} ${finite(transform.translateY)}) rotate(${finite(transform.rotate)}) scale(${finite(transform.scale, 1)})"`;
    return `<g ${attributes}>${command.children.map(child => svgCommand(child, palette)).join("")}</g>`;
  }
  const fill = command.fill ? colorFor(palette, command.fill) : "none";
  const stroke = command.stroke ? colorFor(palette, command.stroke) : "none";
  const style = `fill="${xml(fill)}" stroke="${xml(stroke)}" stroke-width="${finite(command.lineWidth, .02)}" stroke-linejoin="round" stroke-linecap="round" opacity="${finite(command.alpha, 1)}"`;
  if (command.type === "rect" || command.type === "roundedRect") return `<rect x="${command.x}" y="${command.y}" width="${command.width}" height="${command.height}" rx="${command.radius || 0}" ${style}/>`;
  if (command.type === "circle") return `<circle cx="${command.x}" cy="${command.y}" r="${command.radius}" ${style}/>`;
  if (command.type === "ellipse") return `<ellipse cx="${command.x}" cy="${command.y}" rx="${command.radiusX}" ry="${command.radiusY}" ${style}/>`;
  if (command.type === "line") return `<line x1="${command.x1}" y1="${command.y1}" x2="${command.x2}" y2="${command.y2}" ${style}/>`;
  if (command.type === "polygon") return `<polygon points="${command.points.map(point => point.join(",")).join(" ")}" ${style}/>`;
  if (command.type === "polyline") return `<polyline points="${command.points.map(point => point.join(",")).join(" ")}" ${style}/>`;
  throw new Error(`cannot serialize command to SVG: ${command.type}`);
}

export function renderSvgPreview(asset, { appearance = {}, theme = null, scene = null, connectionMask = 0, worldSeed = 1, tileX = 0, tileY = 0 } = {}) {
  const resolved = appearance.effectivePalette ? appearance : resolveAppearance(asset, appearance, { theme, scene });
  const commands = compileGeometry(asset, { ...resolved, connectionMask, worldSeed, tileX, tileY });
  const rotation = resolved.orientation ? ` transform="rotate(${resolved.orientation} .5 .5)"` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1" role="img"><g${rotation}>${commands.map(command => svgCommand(command, resolved.effectivePalette)).join("")}</g></svg>`;
}
