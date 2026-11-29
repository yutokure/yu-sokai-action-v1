// Fantasy Realms exploration v2 uses coordinate fields for organic terrain.
// The topology layer owns connected crossings and authored routes.
const DEFAULTS = Object.freeze({
  forest:    [35, .58, .45, .75, 1.2],
  meadow:    [42, .76, .23, .63, 1.4],
  dunes:     [40, .72, .26, .64, 2.5],
  marsh:     [38, .59, .38, .85, 1.8],
  caves:     [31, .46, .55, .60, 1.25],
  islands:   [47, .54, .49, .72, 1.45],
  voronoi:   [34, .58, .38, .94, 1.1],
  fractured: [38, .53, .54, .90, 1.6]
});
const CONVERGENCE_DEFAULTS = ["forest", "meadow", "caves", "voronoi"];

function bound(value, low, high) {
  return Math.min(high, Math.max(low, value));
}

function parameter(value, fallback, low, high) {
  return Number.isFinite(value) ? bound(value, low, high) : fallback;
}

function smooth(value) {
  const t = bound(value, 0, 1);
  return t * t * (3 - 2 * t);
}

function unitHash(seed, x, y) {
  let value = seed ^ Math.imul(x, 0x7feb352d) ^ Math.imul(y, 0x9e3779b9);
  value = Math.imul(value ^ (value >>> 16), 0x21f0aaad);
  value = Math.imul(value ^ (value >>> 15), 0x735a2d97);
  return ((value ^ (value >>> 15)) >>> 0) / 0x1_0000_0000;
}

function noise(seed, x, y, scale) {
  const px = x / scale, py = y / scale;
  const ix = Math.floor(px), iy = Math.floor(py);
  const tx = smooth(px - ix), ty = smooth(py - iy);
  const northwest = unitHash(seed, ix, iy), northeast = unitHash(seed, ix + 1, iy);
  const southwest = unitHash(seed, ix, iy + 1), southeast = unitHash(seed, ix + 1, iy + 1);
  const top = northwest + (northeast - northwest) * tx;
  const bottom = southwest + (southeast - southwest) * tx;
  return (top + (bottom - top) * ty) * 2 - 1;
}

function createDomain(seed, scale, warp, aspect) {
  const heading = unitHash(seed ^ 0x6e8cb821, 0, 0) * Math.PI * 2;
  const cos = Math.cos(heading), sin = Math.sin(heading);
  const stretch = Math.sqrt(aspect);
  const amplitude = scale * warp * .32;
  return (x, y) => {
    const xWarped = x + noise(seed ^ 0x39ab0fcd, x, y, scale * 1.15) * amplitude;
    const yWarped = y + noise(seed ^ 0x2e22fe3b, x, y, scale * 1.33) * amplitude;
    return {
      x: (xWarped * cos - yWarped * sin) / stretch,
      y: (xWarped * sin + yWarped * cos) * stretch
    };
  };
}

function createSiteField(seed, scale) {
  let cachedX = Infinity, cachedY = Infinity;
  const neighbors = [];
  return (x, y) => {
    const gridX = Math.floor(x / scale), gridY = Math.floor(y / scale);
    if (gridX !== cachedX || gridY !== cachedY) {
      cachedX = gridX;
      cachedY = gridY;
      neighbors.length = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const col = gridX + dx, row = gridY + dy;
        neighbors.push({
          x: (col + .23 + unitHash(seed ^ 0x8a302ccf, col, row) * .54) * scale,
          y: (row + .23 + unitHash(seed ^ 0xf978a623, col, row) * .54) * scale,
          variant: unitHash(seed ^ 0x3fdf0881, col, row),
          size: unitHash(seed ^ 0x38db6bd7, col, row)
        });
      }
    }
    let first = null, second = null, best = Infinity, next = Infinity;
    for (const site of neighbors) {
      const dx = x - site.x, dy = y - site.y;
      const squared = dx * dx + dy * dy;
      if (squared < best) {
        second = first;
        next = best;
        first = site;
        best = squared;
      } else if (squared < next) {
        second = site;
        next = squared;
      }
    }
    const distance = Math.sqrt(best) / scale;
    const otherDistance = Math.sqrt(next) / scale;
    return { first, second, distance, otherDistance, gap: otherDistance - distance };
  };
}

const terrains = {
  forest({ broad, middle, detail }) {
    // Wide stands alternate with glades that can continue across several groves.
    return broad * .78 + middle * .26 + Math.max(0, detail - .46) * .32;
  },
  meadow({ broad, middle, detail }) {
    return broad * .72 + middle * .16 + detail * .12;
  },
  dunes({ broad, middle, detail, x, y, scale }) {
    // Wind-aligned bands vary in wavelength and drift around broad basins.
    const drift = x / scale * .37 + middle * .9;
    const ridge = Math.sin(y / scale * 8.2 + drift) * .21;
    return broad * .6 + middle * .18 + ridge + detail * .05;
  },
  marsh({ broad, middle, detail }) {
    const bank = smooth(Math.abs(broad * .75 + middle * .38 - .08) / .23);
    return broad * .46 + middle * .30 + (bank - .5) * .62 + detail * .14;
  },
  caves({ broad, detail, scale, sites }) {
    const chamber = .25 + sites.first.size * .20 - sites.distance;
    const separation = Math.hypot(sites.first.x - sites.second.x, sites.first.y - sites.second.y) / scale;
    const distanceFromSaddle = sites.distance + sites.otherDistance - separation;
    // Shorter stone saddles are easier to erode. Each shared saddle links
    // neighboring chambers, with the regional topology crossing closed ones.
    const passage = (.11 - separation * .075 - distanceFromSaddle) * 2.8 + broad * .06;
    return Math.max(chamber * 1.45 + broad * .24 + detail * .18, passage);
  },
  islands({ broad, middle, detail, sites }) {
    const shelf = .25 + sites.first.size * .22 + broad * .12;
    const coast = (shelf - sites.distance) * 1.45 + middle * .28 + detail * .18;
    const skerries = (middle - .74) * 1.7 + broad * .28;
    return Math.max(coast, skerries);
  },
  voronoi({ broad, detail, sites }) {
    // Tile ownership changes only at the warped regional boundaries. Relief
    // tapers into a continuous saddle on the edge shared by both provinces.
    const edge = smooth(sites.gap / .20);
    const plateau = .14 + (sites.first.size - .5) * .46 - sites.distance * .3;
    const pinnacle = smooth((.27 - sites.distance) / .22) * Math.max(0, sites.first.variant - .44);
    return broad * .48 + detail * .1 + edge * (plateau - pinnacle) + (1 - edge) * .09;
  },
  fractured({ broad, middle, detail, sites }) {
    // The faults are shared boundaries, so rock shelves end at the same edge.
    const bank = smooth(sites.gap / .19);
    const fault = .17 - Math.abs(middle + broad * .29) * .84;
    const shelf = (sites.first.size - .45) * .55 + broad * .44;
    return fault * (1 - bank) + shelf * bank + detail * .29;
  }
};

function normalizeProfile(profile) {
  const type = Object.hasOwn(DEFAULTS, profile.natural) ? profile.natural : "meadow";
  const [scale, openness, roughness, warp, aspect] = DEFAULTS[type];
  return {
    type,
    scale: parameter(profile.scale, scale, 12, 96),
    openness: parameter(profile.openness, openness, .20, .88),
    roughness: parameter(profile.roughness, roughness, 0, 1),
    warp: parameter(profile.warp, warp, 0, 1.5),
    aspect: parameter(profile.aspect, aspect, .5, 3),
    landmarkRate: parameter(profile.landmarkRate, .38, 0, 1),
    voronoi: parameter(profile.voronoi, 0, 0, 1)
  };
}

function createTerrainField(seed, profile) {
  const { type, scale, openness, roughness, warp, aspect, landmarkRate, voronoi } = normalizeProfile(profile);
  const sampleTerrain = terrains[type];
  const sampleDomain = createDomain(seed, scale, warp, aspect);
  const sampleSites = createSiteField(seed, scale);
  const useSites = ["caves", "islands", "voronoi", "fractured"].includes(type) || voronoi > 0 || landmarkRate > 0;

  return (x, y) => {
    const position = sampleDomain(x, y);
    const px = position.x, py = position.y;
    const broad = noise(seed ^ 0x5a4c6a09, px, py, scale * 1.2);
    const middle = noise(seed ^ 0x9cb24899, px, py, scale * .53);
    const detail = noise(seed ^ 0x66ad110b, px, py, Math.max(3, scale * .23)) * roughness;
    const sites = useSites ? sampleSites(px, py) : null;
    const inputs = { broad, middle, detail, x: px, y: py, scale, sites };
    const base = sampleTerrain(inputs);
    const regionalWeight = voronoi * .62;
    const mixed = regionalWeight > 0 ? base + (terrains.voronoi(inputs) - base) * regionalWeight : base;
    const field = mixed + (openness - .5) * 1.4;
    const open = field >= 0;
    const landmark = open && landmarkRate > 0 && sites.first.variant < landmarkRate && sites.distance * scale <= 1.25;
    const variation = type === "voronoi" || voronoi >= .55 ? sites.first.variant : (broad + 1) * .5;
    const palette = variation < .38 ? 0 : variation < .70 ? 1 : 2;
    return { field, open, region: type, palette, landmark };
  };
}

function createConvergenceField(seed, profile) {
  const requested = Array.isArray(profile.variants) ? profile.variants.slice(0, 8) : [];
  const variants = requested.length >= 2 ? requested : CONVERGENCE_DEFAULTS;
  const scale = parameter(profile.scale, 72, 38, 96) * 1.35;
  const sampleDomain = createDomain(seed ^ 0x5b41d147, scale, parameter(profile.warp, .9, 0, 1.5), 1);
  const sampleSites = createSiteField(seed ^ 0x6f9df735, scale);
  const samplers = variants.map((variant, index) => createTerrainField(seed ^ Math.imul(index + 1, 0x78c37dae),
    typeof variant === "string" ? { natural: variant } : variant ?? {}));
  const variantIndex = site => Math.floor(site.variant * samplers.length);

  return (x, y) => {
    const position = sampleDomain(x, y);
    const sites = sampleSites(position.x, position.y);
    const index = variantIndex(sites.first);
    const local = samplers[index](x, y);
    if (sites.gap > .19 || index === variantIndex(sites.second)) return local;
    const other = samplers[variantIndex(sites.second)](x, y);
    const blend = smooth(sites.gap / .19) * .5;
    const field = local.field * (.5 + blend) + other.field * (.5 - blend);
    return { ...local, field, open: field >= 0, landmark: field >= 0 && local.landmark };
  };
}

export function createFantasyNaturalField(seed, profile = {}) {
  return profile.natural === "convergence" ? createConvergenceField(seed, profile) : createTerrainField(seed, profile);
}
