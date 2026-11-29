import { semanticAnchors, semanticRelations } from '../worldgen3/semantic-features.js';

export function semanticProjection(config, seed, bounds) {
  if (!config) return [];
  const rows = [], anchors = semanticAnchors(config, seed, bounds, config.radius + (config.relations ? config.layout.spacing : 0));
  for (const anchor of anchors) {
    if (config.relations) for (const edge of semanticRelations(config, seed, anchor)) rows.push({ shape: 'path', points: [[edge.from.x, edge.from.y], [edge.to.x, edge.to.y]], width: config.relations.width, color: config.relations.color, opacity: config.relations.opacity, terrain: 'floor', key: `${anchor.key}/edge/${edge.to.key}` });
    for (let index = 0; index < config.layers.length; index++) {
      const layer = config.layers[index];
      rows.push({ ...layer, x: anchor.x + (layer.x || 0), y: anchor.y + (layer.y || 0), points: layer.points?.map(([x, y]) => [anchor.x + x, anchor.y + y]), key: `${anchor.key}/${index}` });
    }
  }
  return rows.map(row => {
    const xs = row.points?.map(p => p[0]), ys = row.points?.map(p => p[1]), pad = (row.width || 0) / 2;
    return { ...row, bounds: row.shape === 'ellipse'
      ? { x: row.x - row.rx, y: row.y - row.ry, width: row.rx * 2, height: row.ry * 2 }
      : { x: Math.min(...xs) - pad, y: Math.min(...ys) - pad, width: Math.max(...xs) - Math.min(...xs) + pad * 2, height: Math.max(...ys) - Math.min(...ys) + pad * 2 } };
  }).filter(row => intersects(row.bounds, bounds));
}

export function intersects(a, b) {
  return a.x <= b.x + b.width && a.x + a.width >= b.x && a.y <= b.y + b.height && a.y + a.height >= b.y;
}

export function drawSemanticFeatureCell(ctx, rows, worldX, worldY, screenX, screenY, size, tile) {
  if (tile.protectedRoute || tile.unknown) return;
  const terrain = tile.wall ? 'wall' : 'floor';
  ctx.save();
  try {
    ctx.beginPath(); ctx.rect(screenX, screenY, size, size); ctx.clip();
    ctx.translate(screenX - worldX * size, screenY - worldY * size); ctx.scale(size, size);
    for (const row of rows) {
      if (!intersects(row.bounds, { x: worldX, y: worldY, width: 1, height: 1 })) continue;
      if (row.terrain && row.terrain !== 'any' && row.terrain !== terrain) continue;
      ctx.globalAlpha = row.opacity ?? 1; ctx.fillStyle = ctx.strokeStyle = row.color;
      ctx.beginPath();
      if (row.shape === 'ellipse') { ctx.ellipse(row.x, row.y, row.rx, row.ry, 0, 0, Math.PI * 2); ctx.fill(); }
      else {
        row.points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
        if (row.shape === 'polygon') { ctx.closePath(); ctx.fill(); }
        else { ctx.lineWidth = row.width; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke(); }
      }
    }
  } finally { ctx.restore(); }
}
