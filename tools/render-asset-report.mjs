import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  blit,
  copyRegion,
  createPng,
  drawDirectionArrow,
  drawLine,
  drawText,
  fillRect,
  readPng,
  resizeNearest,
  strokeRect,
  writePng
} from "./lib/png-tools.mjs";
import { HERO_DIRECTIONS, heroFrameId } from "../src/hero-sprites.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const REPORT_ROOT = join(ROOT, "reports", "assets");
const manifest = JSON.parse(await readFile(join(ROOT, "assets", "hero-directional.json"), "utf8"));
const atlases = {
  normal: await readPng(join(ROOT, manifest.variants.normal.image.replace(/^\.\//, ""))),
  gold: await readPng(join(ROOT, manifest.variants.gold.image.replace(/^\.\//, "")))
};
const standaloneAssets = {
  portraitNormal: await readPng(join(ROOT, manifest.portraits.normal.image.replace(/^\.\//, ""))),
  portraitGold: await readPng(join(ROOT, manifest.portraits.gold.image.replace(/^\.\//, ""))),
  sword: await readPng(join(ROOT, manifest.weaponLayers.sword.image.replace(/^\.\//, ""))),
  gun: await readPng(join(ROOT, manifest.weaponLayers.gun.image.replace(/^\.\//, "")))
};
const DISPLAY_ROWS = [
  { action: "idle", index: 0, label: "IDLE" },
  { action: "run", index: 0, label: "RUN 0" },
  { action: "run", index: 1, label: "RUN 1" },
  { action: "sword", index: 0, label: "SWORD" },
  { action: "gun", index: 0, label: "GUN" },
  { action: "hit", index: 0, label: "HIT" }
];
const DIRECTION_ANGLES = new Map(HERO_DIRECTIONS.map((direction, index) => [direction, index * Math.PI / 4]));
const CELL_WIDTH = 216;
const CELL_HEIGHT = 236;
const FRAME_X = 12;
const FRAME_Y = 34;

function checker(image, x, y, width, height) {
  const size = 12;
  for (let py = 0; py < height; py += size) {
    for (let px = 0; px < width; px += size) {
      fillRect(image, x + px, y + py, Math.min(size, width - px), Math.min(size, height - py),
        ((px / size + py / size) & 1) ? [29, 43, 62, 255] : [18, 29, 45, 255]);
    }
  }
}

function drawPivot(image, x, y, frame) {
  const pivotX = x + frame.pivotX;
  const pivotY = y + frame.pivotY;
  drawLine(image, pivotX - 8, pivotY, pivotX + 8, pivotY, [255, 80, 100, 255], 2);
  drawLine(image, pivotX, pivotY - 8, pivotX, pivotY + 7, [255, 80, 100, 255], 2);
}

function drawWeapon(image, x, y, frame) {
  if (!["sword", "gun"].includes(frame.action)) return;
  const angle = DIRECTION_ANGLES.get(frame.direction);
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const specification = manifest.weaponLayers[frame.action];
  const directionOrigin = specification.origins?.[frame.direction] || {};
  const originX = x + frame.pivotX + (
    Number.isFinite(Number(directionOrigin.x)) ? Number(directionOrigin.x) : specification.originX || 0
  ) * 2;
  const originY = y + frame.pivotY + (
    Number.isFinite(Number(directionOrigin.y)) ? Number(directionOrigin.y) : specification.originY || -40
  ) * 2;
  const handX = originX + dx * 10;
  const handY = originY + dy * 10;
  drawRotatedAsset(
    standaloneAssets[frame.action],
    image,
    handX,
    handY,
    angle,
    specification.scale * 2,
    specification.handleX,
    specification.handleY
  );
}

function drawRotatedAsset(source, target, originX, originY, angle, scale, handleX, handleY) {
  const cosine = Math.cos(angle);
  const sine = Math.sin(angle);
  for (let y = 0; y < source.height; y += 1) {
    for (let x = 0; x < source.width; x += 1) {
      const sourceOffset = (y * source.width + x) * 4;
      if (source.data[sourceOffset + 3] === 0) continue;
      const localX = (x - handleX) * scale;
      const localY = (y - handleY) * scale;
      const targetX = Math.round(originX + localX * cosine - localY * sine);
      const targetY = Math.round(originY + localX * sine + localY * cosine);
      for (let oy = 0; oy < Math.max(1, Math.ceil(scale)); oy += 1) {
        for (let ox = 0; ox < Math.max(1, Math.ceil(scale)); ox += 1) {
          const px = targetX + ox;
          const py = targetY + oy;
          if (px < 0 || py < 0 || px >= target.width || py >= target.height) continue;
          const targetOffset = (py * target.width + px) * 4;
          target.data[targetOffset] = source.data[sourceOffset];
          target.data[targetOffset + 1] = source.data[sourceOffset + 1];
          target.data[targetOffset + 2] = source.data[sourceOffset + 2];
          target.data[targetOffset + 3] = source.data[sourceOffset + 3];
        }
      }
    }
  }
}

function tintedSilhouette(source, color, opacity) {
  const output = createPng(source.width, source.height);
  for (let offset = 0; offset < source.data.length; offset += 4) {
    if (source.data[offset + 3] === 0) continue;
    output.data[offset] = color[0];
    output.data[offset + 1] = color[1];
    output.data[offset + 2] = color[2];
    output.data[offset + 3] = Math.round(source.data[offset + 3] * opacity);
  }
  return output;
}

async function renderContactSheet() {
  const image = createPng(CELL_WIDTH * HERO_DIRECTIONS.length, CELL_HEIGHT * DISPLAY_ROWS.length, [8, 18, 34, 255]);
  for (let row = 0; row < DISPLAY_ROWS.length; row += 1) {
    const definition = DISPLAY_ROWS[row];
    for (let column = 0; column < HERO_DIRECTIONS.length; column += 1) {
      const direction = HERO_DIRECTIONS[column];
      const id = heroFrameId(definition.action, direction, definition.index);
      const frame = manifest.frames[id];
      const cellX = column * CELL_WIDTH;
      const cellY = row * CELL_HEIGHT;
      checker(image, cellX + FRAME_X, cellY + FRAME_Y, frame.width, frame.height);
      const cropped = copyRegion(atlases.normal, frame);
      blit(cropped, image, { x: 0, y: 0, width: cropped.width, height: cropped.height }, cellX + FRAME_X, cellY + FRAME_Y);
      strokeRect(image, cellX + FRAME_X, cellY + FRAME_Y, frame.width, frame.height, [89, 130, 171, 255], 1);
      drawPivot(image, cellX + FRAME_X, cellY + FRAME_Y, frame);
      drawWeapon(image, cellX + FRAME_X, cellY + FRAME_Y, frame);
      drawText(image, id, cellX + 5, cellY + 5, [232, 243, 255, 255], 1);
      drawText(image, direction, cellX + 5, cellY + 17, [138, 205, 244, 255], 1);
      drawDirectionArrow(image, cellX + 190, cellY + 17, DIRECTION_ANGLES.get(direction));
    }
  }
  await writePng(join(REPORT_ROOT, "hero-contact-sheet.png"), image);
}

async function renderPivotSheet() {
  const image = createPng(CELL_WIDTH * HERO_DIRECTIONS.length, CELL_HEIGHT * DISPLAY_ROWS.length, [11, 16, 28, 255]);
  for (let row = 0; row < DISPLAY_ROWS.length; row += 1) {
    const definition = DISPLAY_ROWS[row];
    for (let column = 0; column < HERO_DIRECTIONS.length; column += 1) {
      const direction = HERO_DIRECTIONS[column];
      const frame = manifest.frames[heroFrameId(definition.action, direction, definition.index)];
      const cellX = column * CELL_WIDTH;
      const cellY = row * CELL_HEIGHT;
      checker(image, cellX + FRAME_X, cellY + FRAME_Y, frame.width, frame.height);
      const cropped = copyRegion(atlases.normal, frame);
      blit(cropped, image, { x: 0, y: 0, width: cropped.width, height: cropped.height }, cellX + FRAME_X, cellY + FRAME_Y);
      const baseline = cellY + FRAME_Y + frame.pivotY;
      drawLine(image, cellX + FRAME_X, baseline, cellX + FRAME_X + frame.width - 1, baseline, [255, 80, 100, 255], 1);
      drawPivot(image, cellX + FRAME_X, cellY + FRAME_Y, frame);
      strokeRect(image, cellX + FRAME_X, cellY + FRAME_Y, frame.width, frame.height, [75, 99, 130, 255], 1);
      drawText(image, `${definition.label} ${direction}`, cellX + 5, cellY + 10, [239, 226, 154, 255], 1);
    }
  }
  await writePng(join(REPORT_ROOT, "hero-pivot-sheet.png"), image);
}

async function renderComparison() {
  const comparisonCellWidth = 410;
  const image = createPng(comparisonCellWidth * HERO_DIRECTIONS.length, CELL_HEIGHT * DISPLAY_ROWS.length, [7, 15, 28, 255]);
  for (let row = 0; row < DISPLAY_ROWS.length; row += 1) {
    const definition = DISPLAY_ROWS[row];
    for (let column = 0; column < HERO_DIRECTIONS.length; column += 1) {
      const direction = HERO_DIRECTIONS[column];
      const frame = manifest.frames[heroFrameId(definition.action, direction, definition.index)];
      const cellX = column * comparisonCellWidth;
      const cellY = row * CELL_HEIGHT;
      drawText(image, `${definition.label} ${direction}`, cellX + 7, cellY + 8, [235, 244, 255, 255], 1);
      for (const [variantIndex, variant] of ["normal", "gold"].entries()) {
        const x = cellX + 7 + variantIndex * 198;
        checker(image, x, cellY + FRAME_Y, frame.width, frame.height);
        const cropped = copyRegion(atlases[variant], frame);
        blit(cropped, image, { x: 0, y: 0, width: cropped.width, height: cropped.height }, x, cellY + FRAME_Y);
        drawPivot(image, x, cellY + FRAME_Y, frame);
        strokeRect(image, x, cellY + FRAME_Y, frame.width, frame.height, variant === "normal" ? [90, 157, 220, 255] : [235, 197, 77, 255], 1);
        drawText(image, variant, x + 3, cellY + 23, variant === "normal" ? [130, 202, 255, 255] : [255, 218, 105, 255], 1);
      }
    }
  }
  await writePng(join(REPORT_ROOT, "hero-normal-gold-comparison.png"), image);
}

async function renderRunStability() {
  const image = createPng(CELL_WIDTH * HERO_DIRECTIONS.length, CELL_HEIGHT, [7, 15, 28, 255]);
  for (let column = 0; column < HERO_DIRECTIONS.length; column += 1) {
    const direction = HERO_DIRECTIONS[column];
    const grounded = manifest.frames[heroFrameId("run", direction, 0)];
    const airborne = manifest.frames[heroFrameId("run", direction, 1)];
    const cellX = column * CELL_WIDTH;
    checker(image, cellX + FRAME_X, FRAME_Y, grounded.width, grounded.height);
    const groundedImage = copyRegion(atlases.normal, grounded);
    const airborneImage = copyRegion(atlases.normal, airborne);
    const firstTint = tintedSilhouette(groundedImage, [60, 210, 255], 0.58);
    const secondTint = tintedSilhouette(airborneImage, [255, 92, 190], 0.58);
    blit(firstTint, image, { x: 0, y: 0, width: firstTint.width, height: firstTint.height }, cellX + FRAME_X, FRAME_Y);
    blit(secondTint, image, { x: 0, y: 0, width: secondTint.width, height: secondTint.height }, cellX + FRAME_X, FRAME_Y);
    const coreX = cellX + FRAME_X + grounded.coreAnchorX;
    drawLine(image, coreX, FRAME_Y + 4, coreX, FRAME_Y + grounded.height - 4, [255, 230, 90, 255], 1);
    drawLine(image, cellX + FRAME_X, FRAME_Y + grounded.footAnchorY, cellX + FRAME_X + grounded.width - 1, FRAME_Y + grounded.footAnchorY, [80, 225, 255, 255], 1);
    drawLine(image, cellX + FRAME_X, FRAME_Y + airborne.footAnchorY, cellX + FRAME_X + airborne.width - 1, FRAME_Y + airborne.footAnchorY, [255, 110, 202, 255], 1);
    strokeRect(image, cellX + FRAME_X, FRAME_Y, grounded.width, grounded.height, [89, 130, 171, 255], 1);
    drawText(image, direction, cellX + 5, 7, [232, 243, 255, 255], 1);
    drawText(
      image,
      `CORE DX ${Math.abs(grounded.coreAnchorX - airborne.coreAnchorX)} BOB ${grounded.footAnchorY - airborne.footAnchorY}`,
      cellX + 5,
      19,
      [239, 226, 154, 255],
      1
    );
  }
  await writePng(join(REPORT_ROOT, "hero-run-stability.png"), image);
}

async function renderGameScale() {
  const cell = 112;
  const image = createPng(cell * HERO_DIRECTIONS.length, cell * 2, [8, 18, 34, 255]);
  for (const [variantIndex, variant] of ["normal", "gold"].entries()) {
    for (let column = 0; column < HERO_DIRECTIONS.length; column += 1) {
      const direction = HERO_DIRECTIONS[column];
      const frame = manifest.frames[heroFrameId("idle", direction, 0)];
      const cropped = copyRegion(atlases[variant], frame);
      const scaled = resizeNearest(cropped, 96, 96);
      const x = column * cell + 8;
      const y = variantIndex * cell + 12;
      checker(image, column * cell, variantIndex * cell, cell, cell);
      blit(scaled, image, { x: 0, y: 0, width: scaled.width, height: scaled.height }, x, y);
      drawText(image, direction, column * cell + 3, variantIndex * cell + 3, variant === "normal" ? [130, 202, 255, 255] : [255, 218, 105, 255], 1);
    }
  }
  await writePng(join(REPORT_ROOT, "hero-game-scale-112.png"), image);
}

async function renderPortraitWeaponSheet() {
  const image = createPng(1100, 560, [7, 15, 28, 255]);
  const normal = resizeNearest(standaloneAssets.portraitNormal, 256, 256);
  const gold = resizeNearest(standaloneAssets.portraitGold, 256, 256);
  checker(image, 24, 44, 256, 256);
  checker(image, 304, 44, 256, 256);
  blit(normal, image, { x: 0, y: 0, width: normal.width, height: normal.height }, 24, 44);
  blit(gold, image, { x: 0, y: 0, width: gold.width, height: gold.height }, 304, 44);
  drawText(image, "NORMAL PORTRAIT", 24, 20, [130, 202, 255, 255], 1);
  drawText(image, "AWAKENED PORTRAIT", 304, 20, [255, 218, 105, 255], 1);
  const sword = resizeNearest(standaloneAssets.sword, 512, 160);
  const gun = resizeNearest(standaloneAssets.gun, 320, 160);
  checker(image, 24, 352, 512, 160);
  checker(image, 584, 352, 320, 160);
  blit(sword, image, { x: 0, y: 0, width: sword.width, height: sword.height }, 24, 352);
  blit(gun, image, { x: 0, y: 0, width: gun.width, height: gun.height }, 584, 352);
  drawText(image, "SWORD IMAGE LAYER", 24, 328, [239, 226, 154, 255], 1);
  drawText(image, "MAGIC GUN IMAGE LAYER", 584, 328, [239, 226, 154, 255], 1);
  await writePng(join(REPORT_ROOT, "hero-portraits-weapons.png"), image);
}

async function renderBeforeAfter() {
  const legacy = await readPng(join(ROOT, "art", "source", "hero", "_legacy", "hero-directional-keyed.png"));
  const legacyPreview = resizeNearest(legacy, 627, 627);
  const newPreview = resizeNearest(atlases.normal, 784, 588);
  const image = createPng(1450, 690, [8, 17, 31, 255]);
  drawText(image, "BEFORE: 1254X1254 / FRACTIONAL 8-COLUMN SLICING", 25, 18, [255, 170, 150, 255], 2);
  drawText(image, "AFTER: 1568X1176 / INTEGER MANIFEST FRAMES", 700, 18, [146, 225, 172, 255], 2);
  blit(legacyPreview, image, { x: 0, y: 0, width: legacyPreview.width, height: legacyPreview.height }, 20, 52);
  blit(newPreview, image, { x: 0, y: 0, width: newPreview.width, height: newPreview.height }, 666, 75);
  strokeRect(image, 20, 52, legacyPreview.width, legacyPreview.height, [202, 104, 95, 255], 2);
  strokeRect(image, 666, 75, newPreview.width, newPreview.height, [91, 188, 126, 255], 2);
  await writePng(join(REPORT_ROOT, "hero-before-after.png"), image);
}

async function renderHtmlPreview() {
  const normalBytes = await readFile(join(ROOT, "assets", "hero-directional.png"));
  const goldBytes = await readFile(join(ROOT, "assets", "hero-directional-gold.png"));
  const embeddedManifest = JSON.stringify(manifest).replace(/</g, "\\u003c");
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>Hero Asset Preview</title><style>
body{margin:0;background:#07101d;color:#eaf4ff;font:14px system-ui,sans-serif}header{position:sticky;top:0;z-index:2;background:#0c1930ee;padding:12px 18px;border-bottom:1px solid #31506e}
h1{font-size:18px;margin:0 0 4px}.controls{display:flex;gap:14px;align-items:center}.grid{display:grid;grid-template-columns:repeat(8,150px);gap:8px;padding:14px;width:max-content}
.card{background:#101e32;border:1px solid #36536d;border-radius:8px;padding:6px;text-align:center}.card canvas{width:128px;height:128px;image-rendering:pixelated;background:repeating-conic-gradient(#1c2c40 0 25%,#132237 0 50%) 50%/16px 16px}
.id{font:10px ui-monospace,monospace;white-space:nowrap;overflow:hidden}.dir{color:#8fd3ff}
</style></head><body><header><h1>Yu Sokai Action — manifest-driven hero preview</h1>
<div class="controls"><label>Variant <select id="variant"><option>normal</option><option>gold</option></select></label><label><input id="animate" type="checkbox" checked> animate run/actions</label><span>red cross = feet pivot; white weapon = separate Canvas layer</span></div></header>
<main class="grid" id="grid"></main><script>
const manifest=${embeddedManifest};
const urls={normal:"data:image/png;base64,${normalBytes.toString("base64")}",gold:"data:image/png;base64,${goldBytes.toString("base64")}"};
const directions=${JSON.stringify(HERO_DIRECTIONS)};
const actions=["idle","run","sword","gun","hit"];
const angles=Object.fromEntries(directions.map((direction,index)=>[direction,index*Math.PI/4]));
const images={}; const cards=[];
function weapon(context,frame){
 if(!["sword","gun"].includes(frame.action))return;
 const angle=angles[frame.direction],dx=Math.cos(angle),dy=Math.sin(angle),px=-dy,py=dx;
 const spec=manifest.weaponLayers[frame.action],origin=spec.origins[frame.direction]||{},ox=64+(origin.x??spec.originX??0),oy=112+(origin.y??spec.originY??-40),hx=ox+dx*5,hy=oy+dy*5,length=spec.length||((spec.width-spec.handleX)*spec.scale),ex=hx+dx*length,ey=hy+dy*length;
 context.lineCap="round";context.strokeStyle="#07101d";context.lineWidth=frame.action==="sword"?8:9;context.beginPath();context.moveTo(hx,hy);context.lineTo(ex,ey);context.stroke();
 context.strokeStyle=frame.action==="sword"?"#d7e8f5":"#a9b4bc";context.lineWidth=frame.action==="sword"?5:5;context.beginPath();context.moveTo(hx,hy);context.lineTo(ex,ey);context.stroke();
 context.strokeStyle="#fff";context.lineWidth=2;context.beginPath();context.moveTo(hx,hy);context.lineTo(ex,ey);context.stroke();
 if(frame.action==="sword"){context.strokeStyle="#d3a83f";context.lineWidth=4;context.beginPath();context.moveTo(hx-px*6,hy-py*6);context.lineTo(hx+px*6,hy+py*6);context.stroke()}
}
function build(){
 const grid=document.querySelector("#grid");grid.textContent="";
 for(const action of actions)for(const direction of directions){
  const card=document.createElement("div");card.className="card";const canvas=document.createElement("canvas");canvas.width=128;canvas.height=128;
  card.append(canvas);card.insertAdjacentHTML("beforeend",'<div class="dir">'+action+" / "+direction+'</div><div class="id"></div>');
  grid.append(card);cards.push({canvas,action,direction,label:card.querySelector(".id")});
 }
}
function load(variant){return images[variant]||(images[variant]=new Promise(resolve=>{const image=new Image();image.onload=()=>resolve(image);image.src=urls[variant]}))}
async function render(time=0){
 const variant=document.querySelector("#variant").value,image=await load(variant),animate=document.querySelector("#animate").checked;
 for(const card of cards){const ids=manifest.animations[card.action][card.direction],index=animate&&ids.length>1?Math.floor(time/110)%ids.length:0,frame=manifest.frames[ids[index]],context=card.canvas.getContext("2d");
  context.imageSmoothingEnabled=false;context.clearRect(0,0,128,128);const scale=manifest.render.scale;context.drawImage(image,frame.x,frame.y,frame.width,frame.height,64-frame.pivotX*scale,112-frame.pivotY*scale,frame.width*scale,frame.height*scale);
  weapon(context,frame);context.strokeStyle="#ff5064";context.lineWidth=1;context.beginPath();context.moveTo(58,112);context.lineTo(70,112);context.moveTo(64,106);context.lineTo(64,118);context.stroke();card.label.textContent=frame.id}
 requestAnimationFrame(render)
}
build();document.querySelector("#variant").addEventListener("change",()=>{});requestAnimationFrame(render);
</script></body></html>`;
  await writeFile(join(REPORT_ROOT, "hero-preview.html"), html, "utf8");
}

async function writeDifferenceReport() {
  const report = `# Hero Sprite Before/After

## Before

- Both keyed sheets were 1254x1254.
- Runtime divided the width by eight, producing a 156.75px source width.
- Every 156.75x209 crop was stretched to 112x112.
- Action rows inherited one column table even though their body/weapon directions were not semantically consistent.
- Sword arcs, muzzle flashes, and hit sparkles were embedded in or adjacent to body frames.
- The legacy south run cells contain a side-running silhouette.
- Frame feet used row-dependent source positions and an additional unsynchronized runtime bob.

## After

- Both generated sheets are 1568x1176 with 48 explicit 192x192 integer rectangles and 2px atlas guards.
- The shared manifest supplies logical IDs, action, direction, frame index, duration, and feet-center pivot.
- Normal and gold variants share the same layout and pivot data.
- Direction-verified, body-only ImageGen authoring sheets supply every direction independently for idle, run, sword, gun, and hit poses. No direction is reconstructed or horizontally reflected.
- Sword/gun bodies are separately authored weapon-free poses. Per-direction hand origins and \`actionFacing\` drive the separate transparent PNG weapon layers.
- No sword, gun, shadow, arc, muzzle flash, tracer, or hit sparkle is packed into a body frame; existing combat VFX remains authoritative.
- The import script normalizes every body to the same 192x192 canvas and \`pivot=(96,184)\`, then derives the awakened variant with fixed masks and a fixed six-color gold ramp without changing alpha geometry.
- Run phase 0 is grounded at y=184 and phase 1 is lifted by exactly 2 source pixels. Core anchor X differs by at most 1px in every direction; the shadow stays fixed at the player ground coordinate.
- Rendering uses one 0.5 scale on both axes, and the foot pivot and shadow share the player coordinate.
- See [visual comparison](./hero-before-after.png), [all frames](./hero-contact-sheet.png), [run stability overlay](./hero-run-stability.png), [112x112 display comparison](./hero-game-scale-112.png), [portraits and weapons](./hero-portraits-weapons.png), [normal/gold comparison](./hero-normal-gold-comparison.png), [pivot sheet](./hero-pivot-sheet.png), and [animated preview](./hero-preview.html).
`;
  await writeFile(join(REPORT_ROOT, "HERO_SPRITE_BEFORE_AFTER.md"), report, "utf8");
}

await mkdir(REPORT_ROOT, { recursive: true });
await renderContactSheet();
await renderPivotSheet();
await renderComparison();
await renderRunStability();
await renderGameScale();
await renderPortraitWeaponSheet();
await renderBeforeAfter();
await renderHtmlPreview();
await writeDifferenceReport();
console.log("Rendered contact, pivot, run-stability, 112px, portrait/weapon, normal/gold, before/after, and HTML previews.");
