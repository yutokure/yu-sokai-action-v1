export function measureCoreAnchor(image) {
  const bounds = alphaBoundsForMetrics(image);
  if (!bounds) return { x: image.width / 2, y: image.height / 2 };
  const rows = [];
  const startY = bounds.y + Math.floor(bounds.height * 0.05);
  const endY = bounds.y + Math.floor(bounds.height * 0.58);
  for (let y = startY; y <= endY; y += 1) {
    let left = image.width;
    let right = -1;
    let count = 0;
    for (let x = 0; x < image.width; x += 1) {
      if (image.data[(y * image.width + x) * 4 + 3] < 96) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      count += 1;
    }
    if (count >= 8) rows.push({ x: (left + right) / 2, y, count });
  }
  if (!rows.length) return { x: image.width / 2, y: image.height / 2 };
  rows.sort((left, right) => left.x - right.x);
  const x = rows[Math.floor(rows.length / 2)].x;
  const y = rows.reduce((sum, row) => sum + row.y * row.count, 0)
    / rows.reduce((sum, row) => sum + row.count, 0);
  return { x, y };
}

export function measureFootAnchor(image) {
  const bounds = alphaBoundsForMetrics(image);
  if (!bounds) return { x: image.width / 2, y: -1 };
  let bottom = -1;
  for (let y = 0; y < image.height; y += 1) {
    let rowPixels = 0;
    for (let x = 0; x < image.width; x += 1) {
      if (image.data[(y * image.width + x) * 4 + 3] >= 96) rowPixels += 1;
    }
    if (rowPixels >= 4) bottom = y;
  }
  if (bottom < 0) return { x: image.width / 2, y: -1 };
  const centers = [];
  const lowerBodyTop = bounds.y + Math.floor(bounds.height * 0.72);
  for (let y = lowerBodyTop; y <= bottom; y += 1) {
    let left = image.width;
    let right = -1;
    let count = 0;
    for (let x = 0; x < image.width; x += 1) {
      if (image.data[(y * image.width + x) * 4 + 3] < 96) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      count += 1;
    }
    if (count >= 4) centers.push((left + right) / 2);
  }
  centers.sort((left, right) => left - right);
  return {
    x: centers.length ? centers[Math.floor(centers.length / 2)] : image.width / 2,
    y: bottom
  };
}

function alphaBoundsForMetrics(image) {
  let left = image.width;
  let top = image.height;
  let right = -1;
  let bottom = -1;
  for (let y = 0; y < image.height; y += 1) {
    for (let x = 0; x < image.width; x += 1) {
      if (image.data[(y * image.width + x) * 4 + 3] < 96) continue;
      left = Math.min(left, x);
      top = Math.min(top, y);
      right = Math.max(right, x);
      bottom = Math.max(bottom, y);
    }
  }
  return right >= left
    ? { x: left, y: top, width: right - left + 1, height: bottom - top + 1 }
    : null;
}
