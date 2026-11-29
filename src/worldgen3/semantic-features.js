// Resource-driven global semantic features. No resource identity participates
// in sampling, topology or projection. All geometry is in world-cell units.
import { combineSeed } from '../mods3/hash.js';

export function semanticFeatureSeed(source) {
  return source?.worldSeed ?? source?.seed ?? 1;
}

export function semanticAnchor(config, seed, gx, gy) {
  const { spacing, offsetX = 0, offsetY = 0, jitter = 0 } = config.layout;
  const noise = axis => ((combineSeed(seed, gx, gy, 'semantic-anchor', axis) >>> 0) / 2 ** 32 - .5) * jitter;
  return { key: `${gx},${gy}`, gx, gy, x: gx * spacing + offsetX + noise('x'), y: gy * spacing + offsetY + noise('y') };
}

export function semanticAnchors(config, seed, bounds, margin = config.radius) {
  const { spacing, offsetX = 0, offsetY = 0 } = config.layout;
  const extra = margin + (config.layout.jitter || 0) / 2;
  const anchors = [];
  const x0 = Math.floor((bounds.x - offsetX - extra) / spacing), x1 = Math.ceil((bounds.x + bounds.width - offsetX + extra) / spacing);
  const y0 = Math.floor((bounds.y - offsetY - extra) / spacing), y1 = Math.ceil((bounds.y + bounds.height - offsetY + extra) / spacing);
  for (let gy = y0; gy <= y1; gy++) for (let gx = x0; gx <= x1; gx++) anchors.push(semanticAnchor(config, seed, gx, gy));
  return anchors;
}

export function nearestSemanticAnchor(config, seed, x, y) {
  const { spacing, offsetX = 0, offsetY = 0 } = config.layout;
  const gx = Math.round((x - offsetX) / spacing), gy = Math.round((y - offsetY) / spacing);
  let nearest = null, distance = Infinity;
  for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
    const anchor = semanticAnchor(config, seed, gx + ox, gy + oy), d = Math.hypot(x - anchor.x, y - anchor.y);
    if (d < distance) { nearest = anchor; distance = d; }
  }
  return { anchor: nearest, distance };
}

export function semanticRelations(config, seed, anchor) {
  if (!config.relations) return [];
  // Canonical edge ownership: right/down neighbors, including all crossing
  // edges when callers expand queries by one spacing. Actual node endpoints.
  return [[1, 0], [0, 1]].map(([dx, dy]) => ({ from: anchor, to: semanticAnchor(config, seed, anchor.gx + dx, anchor.gy + dy) }));
}

export function semanticTerrain(config, seed, x, y) {
  if (!config.terrain) return null;
  const t = config.terrain, { anchor, distance } = nearestSemanticAnchor(config, seed, x, y);
  const angle = Math.atan2(y - anchor.y, x - anchor.x);
  const phase = (combineSeed(seed, anchor.gx, anchor.gy, 'morphology') >>> 0) / 2 ** 32 * Math.PI * 2;
  // Gentle periodic contours, identical in cropped/chunked generation.
  const d = distance / (1 + .045 * Math.sin(angle * 3 + phase));
  if (t.morphology === 'lake') {
    if (d < t.innerRadius) return { collision: 1, material: d > t.innerRadius - t.shorelineWidth ? t.shallowMaterial : t.waterMaterial };
    return { collision: 0, material: d < t.outerRadius ? t.shoreMaterial : t.landMaterial };
  }
  const gapAngle = Math.atan2(Math.sin(angle - phase), Math.cos(angle - phase));
  const broken = t.morphology === 'broken-ring' && Math.abs(gapAngle) < t.breakWidth;
  const land = d >= t.innerRadius && d <= t.outerRadius && !broken;
  return { collision: land ? 0 : 1, material: land ? t.shoreMaterial : d <= t.outerRadius + t.shorelineWidth ? t.shallowMaterial : t.waterMaterial };
}
