import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { createPng, imageHash, readPng, writePng } from "./lib/png-tools.mjs";
import { measureCoreAnchor, measureFootAnchor } from "./lib/hero-metrics.mjs";
import { HERO_ACTIONS, HERO_DIRECTIONS, heroFrameId } from "../src/hero-sprites.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SOURCE_ROOT = join(ROOT, "art", "source", "hero");
const FRAME_WIDTH = 192;
const FRAME_HEIGHT = 192;
const PIVOT_X = 96;
const PIVOT_Y = 184;
const GUARD = 2;
const CELL_WIDTH = FRAME_WIDTH + GUARD * 2;
const CELL_HEIGHT = FRAME_HEIGHT + GUARD * 2;
const ROWS = [
  { action: "idle", index: 0 },
  { action: "run", index: 0 },
  { action: "run", index: 1 },
  { action: "sword", index: 0 },
  { action: "gun", index: 0 },
  { action: "hit", index: 0 }
];
const VARIANTS = {
  normal: {
    output: join(ROOT, "assets", "hero-directional.png"),
    webPath: "./assets/hero-directional.png"
  },
  gold: {
    output: join(ROOT, "assets", "hero-directional-gold.png"),
    webPath: "./assets/hero-directional-gold.png"
  }
};

async function loadFrame(variant, action, direction, index) {
  const path = join(SOURCE_ROOT, variant, action, direction, `${index}.png`);
  const image = await readPng(path);
  if (image.width !== FRAME_WIDTH || image.height !== FRAME_HEIGHT) {
    throw new Error(`${relative(ROOT, path)} must be ${FRAME_WIDTH}x${FRAME_HEIGHT}, got ${image.width}x${image.height}`);
  }
  return { image, path };
}

function copyFrame(source, atlas, targetX, targetY) {
  for (let y = 0; y < source.height; y += 1) {
    for (let x = 0; x < source.width; x += 1) {
      const sourceOffset = (y * source.width + x) * 4;
      const targetOffset = ((targetY + y) * atlas.width + targetX + x) * 4;
      atlas.data[targetOffset] = source.data[sourceOffset];
      atlas.data[targetOffset + 1] = source.data[sourceOffset + 1];
      atlas.data[targetOffset + 2] = source.data[sourceOffset + 2];
      atlas.data[targetOffset + 3] = source.data[sourceOffset + 3];
    }
  }
}

async function buildVariant(variant) {
  const atlas = createPng(HERO_DIRECTIONS.length * CELL_WIDTH, ROWS.length * CELL_HEIGHT);
  const hashes = {};
  const metrics = {};
  for (let row = 0; row < ROWS.length; row += 1) {
    const { action, index } = ROWS[row];
    for (let column = 0; column < HERO_DIRECTIONS.length; column += 1) {
      const direction = HERO_DIRECTIONS[column];
      const { image } = await loadFrame(variant, action, direction, index);
      const x = column * CELL_WIDTH + GUARD;
      const y = row * CELL_HEIGHT + GUARD;
      copyFrame(image, atlas, x, y);
      const id = heroFrameId(action, direction, index);
      hashes[id] = imageHash(image);
      if (action === "run") {
        const core = measureCoreAnchor(image);
        const foot = measureFootAnchor(image);
        metrics[id] = {
          coreAnchorX: Math.round(core.x),
          coreAnchorY: Math.round(core.y),
          footAnchorX: PIVOT_X,
          footAnchorY: foot.y,
          grounded: index === 0,
          verticalLift: index === 1 ? 2 : 0
        };
      }
    }
  }
  await writePng(VARIANTS[variant].output, atlas);
  return { atlas, hashes, metrics };
}

function createManifest(normal, gold) {
  const frames = {};
  const animations = {};
  for (const [action, specification] of Object.entries(HERO_ACTIONS)) {
    animations[action] = {};
    for (const direction of HERO_DIRECTIONS) {
      animations[action][direction] = Array.from({ length: specification.frames }, (_, index) => heroFrameId(action, direction, index));
    }
  }
  for (let row = 0; row < ROWS.length; row += 1) {
    const { action, index } = ROWS[row];
    for (let column = 0; column < HERO_DIRECTIONS.length; column += 1) {
      const direction = HERO_DIRECTIONS[column];
      const id = heroFrameId(action, direction, index);
      frames[id] = {
        id,
        page: "hero",
        x: column * CELL_WIDTH + GUARD,
        y: row * CELL_HEIGHT + GUARD,
        width: FRAME_WIDTH,
        height: FRAME_HEIGHT,
        pivotX: PIVOT_X,
        pivotY: PIVOT_Y,
        direction,
        action,
        index,
        duration: HERO_ACTIONS[action].duration,
        source: `art/source/hero/{variant}/${action}/${direction}/${index}.png`,
        contentHash: {
          normal: normal.hashes[id],
          gold: gold.hashes[id]
        },
        ...(action === "run" ? normal.metrics[id] : {})
      };
    }
  }
  return {
    version: 2,
    generator: "tools/build-hero-atlas.mjs",
    directions: HERO_DIRECTIONS,
    atlas: {
      width: normal.atlas.width,
      height: normal.atlas.height,
      frameWidth: FRAME_WIDTH,
      frameHeight: FRAME_HEIGHT,
      guard: GUARD,
      page: "hero"
    },
    render: {
      scale: 0.5,
      interpolation: "nearest",
      anchor: "feet-center",
      shadowOffsetX: 0,
      shadowOffsetY: 0
    },
    variants: {
      normal: { image: VARIANTS.normal.webPath, layout: "shared" },
      gold: { image: VARIANTS.gold.webPath, layout: "shared" }
    },
    portraits: {
      normal: { image: "./assets/hero-portrait-normal.png", width: 512, height: 512 },
      gold: { image: "./assets/hero-portrait-awakened.png", width: 512, height: 512 }
    },
    animations,
    frames,
    weaponLayers: {
      sword: {
        renderer: "image",
        image: "./assets/hero-weapon-sword.png",
        width: 128,
        height: 40,
        handleX: 24,
        handleY: 20,
        scale: 0.55,
        originX: 0,
        originY: -40,
        origins: {
          east: { x: 11, y: -30 },
          "south-east": { x: 16, y: -29 },
          south: { x: 0, y: -30 },
          "south-west": { x: -16, y: -29 },
          west: { x: -11, y: -30 },
          "north-west": { x: -11, y: -20 },
          north: { x: 0, y: -21 },
          "north-east": { x: 11, y: -20 }
        },
        behindDirections: ["north-west", "north", "north-east"],
        vfx: "existing-sword-arc"
      },
      gun: {
        renderer: "image",
        image: "./assets/hero-weapon-gun.png",
        width: 96,
        height: 48,
        handleX: 21,
        handleY: 29,
        scale: 0.62,
        originX: 0,
        originY: -40,
        origins: {
          east: { x: 11, y: -30 },
          "south-east": { x: 16, y: -29 },
          south: { x: 0, y: -30 },
          "south-west": { x: -16, y: -29 },
          west: { x: -11, y: -30 },
          "north-west": { x: -11, y: -20 },
          north: { x: 0, y: -21 },
          "north-east": { x: 11, y: -20 }
        },
        behindDirections: ["north-west", "north", "north-east"],
        vfx: "existing-tracer-and-hit"
      }
    },
    validation: {
      edgePadding: 2,
      footTolerance: 2,
      allowedDuplicateDirections: [],
      requireIndependentDirections: true,
      runCoreAnchorXTolerance: 1,
      runFootAnchorXTolerance: 2,
      runVerticalBob: 2
    },
    provenance: {
      immutableOriginals: [
        "./art/reference/hero/protagonist-character-sheet-v1.0.png",
        "./art/reference/hero/protagonist-sprite-spec-v1.0.png",
        "./docs/Yu_sokai_protagonist_character_spec_v1.0.md"
      ],
      generatedSources: [
        "./art/source/hero/_generated/official-v1"
      ],
      directionOrders: {
        cardinal: ["south", "east", "north", "west"],
        diagonal: ["south-east", "north-east", "north-west", "south-west"]
      },
      construction: {
        directions: "eight independently authored sprites; no horizontal reflection or missing-direction reconstruction",
        awakened: "fixed masks and fixed gold palette over normal frames; identical alpha geometry",
        effects: "sword arc, muzzle flash, projectiles, and hit sparks remain Canvas VFX"
      }
    }
  };
}

async function main() {
  const normal = await buildVariant("normal");
  const gold = await buildVariant("gold");
  if (normal.atlas.width !== gold.atlas.width || normal.atlas.height !== gold.atlas.height) {
    throw new Error("Normal and gold atlas dimensions differ");
  }
  const manifest = createManifest(normal, gold);
  const manifestPath = join(ROOT, "assets", "hero-directional.json");
  await mkdir(dirname(manifestPath), { recursive: true });
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  console.log(`Built ${normal.atlas.width}x${normal.atlas.height} normal/gold hero atlases with ${Object.keys(manifest.frames).length} integer frames.`);
}

await main();
