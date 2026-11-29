import { combineSeed } from "../mods3/hash.js";

const KERNEL_ROUTES = Object.freeze({
  "organic-family": ["groves", 30, 5],
  "industrial-family": ["workshops", 25, 0],
  "crystal-family": ["facets", 27, 2],
  "abstract-family": ["waves", 30, 5],
  "liminal-family": ["rooms", 28, 0],
  "void-family": ["island-links", 24, 0],
  "skyland-family": ["island-links", 28, 0],
  "delta-family": ["banks", 32, 5],
  "megastructure-family": ["halls", 31, 0],
  "strata-family": ["terraces", 26, 4],
  "fractal-family": ["fractures", 30, 4],
  "infrastructure-family": ["stations", 30, 1]
});

const REALM_ROUTE_SHAPE = Object.freeze({
  sylvan: [1, 1, 4], crown: [0, 2, 5], arcane: [-2, 1, 3],
  celestial: [4, 1, 4], sunlands: [5, 2, 4], jade: [2, 1, 5],
  frost: [3, 1, 3], deepforge: [-3, 2, 3], tidemire: [4, 1, 3],
  ruins: [2, 1, 4], shadow: [-2, 1, 2], infernal: [1, 2, 3]
});

export function recipeExplorationParams(kernel, primary, secondary = null) {
  const route = KERNEL_ROUTES[kernel];
  if (!route || !Object.hasOwn(REALM_ROUTE_SHAPE, primary)) return {};
  const [explorationLayout, period, amplitude] = route;
  const [span, width, landmark] = REALM_ROUTE_SHAPE[primary];
  const otherSpan = secondary ? REALM_ROUTE_SHAPE[secondary]?.[0] ?? 0 : 0;
  return {
    explorationLayout,
    explorationPeriod: period + span + Math.round(otherSpan / 2),
    explorationAmplitude: amplitude,
    explorationWidth: width,
    explorationLandmarkRadius: landmark,
    ...(secondary ? { explorationRealmBoundary: true } : {})
  };
}

function signedPeriod(value, period) {
  return value - Math.round(value / period) * period;
}

export function recipeRouteSampler(params, seed, kernelScale) {
  const {
    explorationLayout: layout,
    explorationPeriod: period,
    explorationAmplitude: amplitude,
    explorationWidth: width,
    explorationLandmarkRadius: radius,
    explorationRealmBoundary: realmBoundary
  } = params;
  if (!Number.isInteger(period) || period < 16 || period > 60 || !Number.isFinite(width)
    || !Number.isFinite(amplitude) || !Number.isFinite(radius)) return null;
  const phase = ((seed >>> 10) % 1024) / 1024 * Math.PI * 2;
  const step = Math.PI * 2 / (period * 2.5);
  const phaseX = ((seed >>> 3) % 7) - 3;
  const phaseY = ((seed >>> 18) % 7) - 3;
  const angle = ((seed >>> 26) % 8) * Math.PI / 4;
  const sideX = Math.cos(angle), sideY = Math.sin(angle);
  const roomPattern = layout === "rooms" || layout === "island-links";
  const terraces = layout === "banks" || layout === "terraces";
  const industrial = layout === "workshops" || layout === "halls" || layout === "stations";
  const pointy = layout === "facets" || layout === "fractures";
  return {
    at(x, y) {
      if (roomPattern) {
        // Use the existing kernel's room doors and island centres as a seam.
        const lane = layout === "island-links" ? 0 : kernelScale * 0.5;
        const dx = Math.abs(signedPeriod(x - lane, kernelScale));
        const dy = Math.abs(signedPeriod(y - lane, kernelScale));
        if (dx <= radius && dy <= radius) return 2;
        if (dx <= width || dy <= width) return 1;
        if (layout === "rooms") {
          const roomX = Math.floor(x / kernelScale), roomY = Math.floor(y / kernelScale);
          const localX = x - roomX * kernelScale, localY = y - roomY * kernelScale;
          const gate = axis => kernelScale * 0.25 + combineSeed(seed, roomX, roomY, axis) % Math.floor(kernelScale * 0.5);
          if ((localX <= 7 && Math.abs(localY - gate("west")) <= width)
            || (localY <= 7 && Math.abs(localX - gate("north")) <= width)) return 1;
        }
        return 0;
      }
      const bendX = Math.round(amplitude * Math.sin(y * step + phase));
      const bendY = Math.round(amplitude * Math.sin(x * step - phase));
      const dx = Math.abs(signedPeriod(x + phaseX + (terraces ? 0 : bendX), period));
      const dy = Math.abs(signedPeriod(y + phaseY + bendY, period));
      if (industrial ? dx <= radius && dy <= radius : dx * dx + dy * dy <= radius * radius) return 2;
      const spur = terraces ? Math.abs(signedPeriod(x + phaseX, period * 2)) : dx;
      if (dy <= width || spur <= width) return 1;
      if (pointy && dx + dy <= radius + 2) return 2;
      // Service bays and clearings share an entrance with the through lane.
      if ((industrial || layout === "groves") && dy <= width + 2
        && Math.abs(signedPeriod(x + phaseX + period * 0.5, period)) <= radius) return 2;
      return 0;
    },
    side(x, y, field) {
      return realmBoundary ? Number(x * sideX + y * sideY + (field - .5) * period * .8 >= 0) : null;
    }
  };
}
