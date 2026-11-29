// WGCP-E: a visual projection of Gate J's already-curved raster. No formal
// channel, RNG stream, route, collision, profile width or save identity changes.
import { CORE_VISUAL_LIBRARY as library } from "../core-visuals/catalog.js";
import { hashText32 } from "../mods3/hash.js";
import { resolveSurfaceTreatments } from "./visual-recipes.js";
const payload = (typed) => typed?.value || typed;
const clamp = (n) => Math.max(0, Math.min(1, Number(n) || 0));
const qualify = (ref, pack) =>
  ref?.includes(":") ? ref : ref ? `${pack}:${ref}` : null;
const rgb = (color) =>
  /^#[a-f\d]{6}$/i.test(color || "")
    ? [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16))
    : null;
function identity(runtime, biomeRef) {
  const biome = runtime.resource("biome", biomeRef);
  const generator =
    biome?.generator &&
    runtime.resource("generator", qualify(biome.generator, biome.packId));
  // The Generator's reviewed identity is more specific than a family Biome scene.
  const sceneRef = generator?.visualScene
    ? qualify(generator.visualScene, generator.packId)
    : qualify(biome?.visualScene, biome?.packId);
  const scene = (sceneRef && runtime.resource("visualScene", sceneRef))
    || (biome?.visualScene && runtime.resource("visualScene", qualify(biome.visualScene, biome.packId)));
  if (!scene) return null;
  const theme = library.theme(scene.coreStyle?.theme);
  const palette = { ...theme.palette, ...scene.coreStyle?.palette };
  const treatments = (scene.surfaceTreatmentSets || [])
    .map((ref) => runtime.resource("surfaceTreatmentSet", qualify(ref, scene.packId)))
    .filter(Boolean);
  const materialSet = runtime.resource(
    "materialSet",
    qualify(scene.materialSet, scene.packId),
  );
  const materials = [
    generator?.params?.floor,
    generator?.params?.secondaryFloor,
  ]
    .map((ref) =>
      (materialSet?.floors || []).find(
        (m) => m.id === ref || m.localId === ref || m.runtimeId === ref,
      ),
    )
    .filter(Boolean);
  const colors = materials
    .map((m) => rgb(m.representativeColor || m.color))
    .filter(Boolean);
  const color = colors.length
    ? [0, 1, 2].map((i) =>
        Math.round(colors.reduce((sum, c) => sum + c[i], 0) / colors.length),
      )
    : rgb(palette.base) || rgb(theme.palette.base);
  return Object.freeze({
    biomeRef,
    sceneRef: scene.id || sceneRef,
    scene,
    theme: theme.id,
    palette,
    color,
    floorBindings: Object.freeze(
      materials.map((m) =>
        Object.freeze({ materialSet: materialSet.id, material: m.id }),
      ),
    ),
    surfaceTreatmentSets: Object.freeze(treatments),
  });
}
export function ecotoneProgress(strength, side) {
  const s = clamp(strength);
  return side === 1 ? s * 0.5 : side === 2 ? 1 - s * 0.5 : null;
}
export function createEcotoneLandscapeProjection(
  view,
  runtime,
  { worldSeed = 1 } = {},
) {
  const plans = Object.values(view?.ecotonePlans || {})
    .map(payload)
    .filter((p) => p?.data && p?.transitionStrength && p?.side);
  if (!plans.length) return null;
  const identities = new Map();
  const layers = plans.map((p) => {
    const categories = new Map(
      (p.categories || [])
        .filter((c) => c.index && c.canonicalBiomePair)
        .map((c) => {
          const pair = c.canonicalBiomePair.map((ref) => {
            if (!identities.has(ref))
              identities.set(ref, identity(runtime, ref));
            return identities.get(ref);
          });
          // Missing one endpoint inherits the available identity. Missing both has
          // no projection, preserving existing terrain rather than neutral fallback.
          return [
            c.index,
            Object.freeze({
              profile: c.profileResourceId || c.id,
              pair: Object.freeze([pair[0] || pair[1], pair[1] || pair[0]]),
            }),
          ];
        }),
    );
    return Object.freeze({
      bounds: p.bounds,
      categories,
      data: p.data,
      strength: p.transitionStrength,
      side: p.side,
      density: p.density,
      distance: p.distanceToBoundary,
    });
  });
  return Object.freeze({
    worldSeed,
    layers: Object.freeze(layers),
    identities,
    cell(x, y) {
      let winner = null;
      for (const layer of layers) {
        const b = layer.bounds,
          dx = Math.floor(x) - b.x,
          dy = Math.floor(y) - b.y;
        if (dx < 0 || dy < 0 || dx >= b.width || dy >= b.height) continue;
        const i = dy * b.width + dx,
          category = layer.categories.get(layer.data[i]);
        if (!category?.pair[0]) continue;
        const t = ecotoneProgress(layer.strength[i], layer.side[i]);
        if (t === null) continue;
        const candidate = {
          layer,
          index: i,
          category,
          t,
          strength: clamp(layer.strength[i]),
          density: layer.density?.[i] >= 0 ? clamp(layer.density[i]) : 1,
        };
        if (
          !winner ||
          candidate.strength > winner.strength ||
          (candidate.strength === winner.strength &&
            candidate.category.profile < winner.category.profile)
        )
          winner = candidate;
      }
      return winner;
    },
  });
}
function colorAt(a, b, t) {
  return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(",")})`;
}
// Select a visual-only material binding; the authoritative tile is never mutated.
export function ecotoneVisualTile(projection, tile, x, y) {
  const cell = projection?.cell(x, y);
  if (
    !cell ||
    tile?.collision ||
    tile?.protectedRoute ||
    tile?.objectBinding ||
    tile?.objectId
  )
    return tile;
  const hash = hashText32(
    `${projection.worldSeed}|${cell.category.profile}|${x},${y}|material`,
  );
  const selected =
    (hash >>> 0) / 0x100000000 < cell.t
      ? cell.category.pair[1]
      : cell.category.pair[0];
  const bindings = selected.floorBindings;
  return bindings.length
    ? {
        ...tile,
        floorBinding: bindings[hashText32(`${hash}|accent`) % bindings.length],
      }
    : tile;
}
export function drawEcotoneLandscape(
  context,
  projection,
  x,
  y,
  sx,
  sy,
  size,
  { tile, quality = "standard" } = {},
) {
  if (!projection || quality === "off") return null;
  const cell = projection.cell(x, y);
  if (!cell) return null;
  const { category, t, strength, layer, index } = cell,
    [a, b] = category.pair;
  const own = layer.side[index] === 1 ? a : b;
  const target = colorAt(a.color, b.color, t);
  const bounds = layer.bounds,
    ix = index % bounds.width,
    iy = Math.floor(index / bounds.width);
  // The formal distance/side raster supplies the normal. Never sample camera,
  // time, scan order, or regenerate a transition here.
  let normal = null;
  for (const [dx, dy] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    const nx = ix + dx,
      ny = iy + dy;
    if (nx < 0 || ny < 0 || nx >= bounds.width || ny >= bounds.height) continue;
    const ni = ny * bounds.width + nx;
    if (
      layer.data[ni] === layer.data[index] &&
      (layer.side[ni] !== layer.side[index] ||
        layer.distance?.[ni] < layer.distance?.[index])
    ) {
      normal = { dx, dy, ni };
      break;
    }
  }
  context.save();
  try {
    if (normal) {
      const { dx, dy } = normal;
      const gradient = context.createLinearGradient(
        sx + size * (dx < 0 ? 1 : dx > 0 ? 0 : 0.5),
        sy + size * (dy < 0 ? 1 : dy > 0 ? 0 : 0.5),
        sx + size * (dx < 0 ? 0 : dx > 0 ? 1 : 0.5),
        sy + size * (dy < 0 ? 0 : dy > 0 ? 1 : 0.5),
      );
      const outerIndex = index - dx - dy * bounds.width;
      const outerValid =
        ix - dx >= 0 &&
        ix - dx < bounds.width &&
        iy - dy >= 0 &&
        iy - dy < bounds.height &&
        layer.data[outerIndex] === layer.data[index];
      const outer = outerValid
        ? (strength + clamp(layer.strength[outerIndex])) * 0.5
        : 0;
      const inner =
        layer.side[normal.ni] !== layer.side[index]
          ? 1
          : (strength + clamp(layer.strength[normal.ni])) * 0.5;
      const edgeColor = (progress, alpha) =>
        colorAt(a.color, b.color, progress)
          .replace("rgb(", "rgba(")
          .replace(")", `,${alpha})`);
      const outerT = outerValid
        ? ecotoneProgress(layer.strength[outerIndex], layer.side[outerIndex])
        : layer.side[index] === 1
          ? 0
          : 1;
      const innerT = ecotoneProgress(
        layer.strength[normal.ni],
        layer.side[normal.ni],
      );
      gradient.addColorStop(0, edgeColor((t + outerT) * 0.5, outer * 0.12));
      gradient.addColorStop(0.5, edgeColor(t, strength * 0.12));
      gradient.addColorStop(1, edgeColor((t + innerT) * 0.5, inner * 0.12));
      context.fillStyle = gradient;
    } else {
      context.globalAlpha = strength * 0.12;
      context.fillStyle = target;
    }
    context.fillRect(sx, sy, size, size);
  } finally {
    context.restore();
  }
  return {
    profile: category.profile,
    t,
    from: a.sceneRef,
    to: b.sceneRef,
    own: own.sceneRef,
  };
}

// Reuse complete D recipes, including tint, sprites, placement/filters and blend.
// The map's normal scene may differ from either Biome scene (e.g. Geography).
// Its residual goes to zero at the centre and returns continuously at both edges.
// Resolve placement before weighting: repeated-line phases and density hashes
// stay exactly those of the normal pipeline, independent of t or quality history.
export function resolveEcotoneSurfaceTreatments(projection, options = {}) {
  const cell = options.quality === "off" ? null : projection?.cell(options.x, options.y);
  const normal = () => resolveSurfaceTreatments(options);
  if (!cell || cell.strength === 0) return normal();
  const [a, b] = cell.category.pair;
  const contributions = [
    { scene: options.scene, sets: options.surfaceTreatmentSets || [], weight: 1 - cell.strength },
    { scene: a.scene, sets: a.surfaceTreatmentSets, biome: a.biomeRef, weight: cell.strength * (1 - cell.t) },
    { scene: b.scene, sets: b.surfaceTreatmentSets, biome: b.biomeRef, weight: cell.strength * cell.t },
  ];
  const recipes = new Map();
  for (const { scene, sets, biome, weight } of contributions) {
    if (weight <= 0 || !sets.length) continue;
    // Only visual biome filter context changes. Geometry, material filters and
    // all critical-cell exclusions still use the original authoritative tile.
    const tile = biome ? { ...options.tile, biomeId: biome, biomeRuntimeId: biome } : options.tile;
    for (const recipe of resolveSurfaceTreatments({ ...options, tile, sets })) {
      // Tints/sprites have no Core palette. Core assets merge only when their
      // scene appearance is the same; distinct endpoint palettes keep their weight.
      const appearance = recipe.asset ? scene?.id || scene : "";
      const key = `${recipe.id}|${appearance || ""}`;
      const previous = recipes.get(key);
      const opacity = recipe.opacity * weight + (previous?.opacity || 0);
      recipes.set(key, { ...recipe, opacity, scene, theme: scene?.coreStyle?.theme });
    }
  }
  return [...recipes.values()];
}
