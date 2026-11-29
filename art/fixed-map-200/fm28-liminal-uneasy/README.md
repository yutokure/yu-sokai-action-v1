# FM-28 Liminal / Uneasy authoring

This directory owns FM-28 only (`FM28-01` .. `FM28-10`, runtime pack `fixed-map-200-fm28`).
`design/fm28-NN.mjs` paints ten individually designed places; each `layouts/fm28-NN.layout.json`
is the readable, reproducible authoring source it emits. `tools/fixed-map-200/fm28/build-fm28.mjs`
uses the shared FM-06 layout compiler read-only and writes the frozen fixed-tile v1 package to
`generated/fixed-map-200/fixed-map-200-fm28/`. Every floor and wall is a Standard Tiles material
(`yu-standard-tiles:standard-materials`) and every object and decoration is a Core asset. The manifest has one
import (Standard Tiles) and **no audio binding on purpose**: the theme is absence, and Fantasy Realms music would
contradict it. No atlas is copied, no runtime field is added.

## Run

The tools import `pngjs` (a repository dev dependency; `node_modules/` is git-ignored and may be absent in a
fresh checkout) and the capture imports `playwright`. From the repository root:

```sh
node tools/fixed-map-200/fm28/design-fm28.mjs            # design scripts -> layouts/*.layout.json
node tools/fixed-map-200/fm28/build-fm28.mjs             # layouts -> generated package (validates every map)
node tools/fixed-map-200/fm28/design-fm28.mjs --check    # fail when the layouts are stale
node tools/fixed-map-200/fm28/build-fm28.mjs --check     # fail when the package is stale
node --test tests/fixed-map-200-fm28.test.mjs            # Mechanical / Visual-structure / Pack QA (M01-M10, P01-P08)
node tools/fixed-map-200/fm28/ownership-audit.mjs --write
```

With Playwright and Chromium available the real-game evidence (spawn frame, a keyboard walk along the main
route, representative and wide frames, the game's own collision overlay, contact sheets, review records) is
produced by `tools/fixed-map-200/fm28/capture-fm28-evidence.mjs`. Design-iteration switches (`FM28_PARTIAL`,
`FM28_FAST`, `FM28_ONLY`, `FM28_PACK_OUT`, `FM28_LAYOUTS_DIR`, `FM28_EVIDENCE_OUTPUT`) write only to scratch
directories and are never used for committed evidence. `tools/fixed-map-200/fm28/preview-fm28.mjs` renders a flat
colour plan of a layout: a design aid, not evidence.

## The spawn is part of the design

Fixed-tile Amendment A1 (authored `spawn`) is in force at the baseline. Every layout carries `spawn` = its
`review.anchors.entry`, so the review anchor and the real gameplay start cannot disagree. The capture refuses to run
if the real gameplay spawn differs from the entry anchor, and the test checks `createFixedWorld(...).authoredSpawn`
for every map. The ten maps start on four different edges (S, W, N, E).

## Design language

Ordinary public places with the people taken out, and **no horror props**: no blood, bodies, monsters, overturned
furniture or messages on walls. Three tools carry the unease, and the pack is built so each map uses them differently.

* **Repetition with one deviation.** The same bay, door, column, desk, house or lamp, again and again, at an exact
  interval — and one thing that is not like the others (one dead tube, one open door, one red poster, one dark house,
  one pale tunnel mouth, one lit car).
* **Light is the composition.** The engine draws a scene light as a coloured radial wash over a flat ambient darkening
  (`src/main.js` `drawMod3PostScene`): ambient intensity is clamped to 0.25..1, a light's alpha is `intensity * 160 / 255`,
  radius is clamped to 16. Each map therefore picks *one* institutional light and spends it on purpose: a yellow tunnel, a
  peach mall with a blue skylight, a lamp on a marble desk, a green-white ward, moonlight in window shapes, cold white and a
  warm train, a teal pool, a dark garage with a trail of pools, an office lit evenly end to end, amber lamps in rain.
* **Rain (FM28-10).** The rain is three pack-owned particle emitters (screen drops near and far, splashes on the wading puddles; `tools/fixed-map-200/fm28/rain-assets.mjs`) plus
  ripple rings painted on the puddles. The pack builder generates thin diagonal streak and elliptical splash PNGs from `rain-assets.mjs`. Near drops are longer/faster/brighter than far drops. Runtime prerequisite PR #73 is already on baseline main; the Issue #64 follow-up independently verifies that path. `fm28-10/motion/` and `rain-motion.json` record real normal-zoom drawing and movement.
* **Emptiness.** Wide floors with almost nothing on them, and a few objects placed with a reason.

| Map | Size (tier) | Spawn | Primary Landmark | Structure | Density |
|---|---|---|---|---|---|
| 01 モール | 104x64 (XL) | main entrance (south) | the round atrium with the fountain still running under a blue-white skylight | Hub + Ring + Axis | medium |
| 02 地下通路 | 120x40 (L) | stair hall (west) | the shuttered kiosk under the one tube that flickers, in a round hall where four passages meet | Corridor + Layered + Landmark Chain | low |
| 03 無人ホテル | 72x56 (M) | glass front (south) | the black-and-white marble lobby with its lamp-lit reception desk and key wall | Layered + Symmetry + Landmark Chain | high |
| 04 閉鎖された病院 | 84x60 (L) | north glass doors | the waiting hall: four rows of identical chairs facing a lit ticket display, the through corridor barricaded | Fragmented + Hub + Corridor | medium |
| 05 深夜の学校 | 88x60 (L) | staff door (west) | the gymnasium under blue moonlight: painted court lines, centre circle, hoops, stage | Ring + Landmark Chain + Axis | medium |
| 06 地下鉄ホーム | 104x34 (L) | east stair | the three-car train standing with every door open and every light on, walkable end to end | Axis + Symmetry + Landmark Chain | low |
| 07 公営プール | 68x52 (M) | ticket vestibule (east) | the still teal 25 m pool: six lanes, diving tower, a wading shallow end, a gallery of empty benches | Ring + Reveal + Landmark Chain | medium |
| 08 地下駐車場 | 104x76 (XL) | stair core (north) | one white car with its headlights on, alone in the orange quarter of a dark level | Layered + Reveal + Landmark Chain | low |
| 09 終わらないオフィス | 112x64 (XL) | lift lobby (south) | the glass conference room, lit and laid for a meeting, in a sea of 140 identical cubicles | Layered + Fragmented + Landmark Chain | high |
| 10 住宅街 | 92x60 (L) | the one road in (south) | eight identical houses with every window lit round a small park, in rain; one house dark | Organic + Ring + Landmark Chain | medium |

## Material and rendering rules learned

* The renderer multiplies the atlas tile by `tint` after scaling its saturation and value (`src/core-visuals/appearance.js`
  `transformColor`). Most Standard Tiles wall art is dark, so a token cannot just name a tint. `kit.mjs` `look(material, "#target")`
  derives the tint / hsv pair that lands on a target colour from the measured tile colour in `design/material-colors.mjs`
  (generated by `tools/fixed-map-200/fm28/measure-materials.mjs` from the atlas, read only).
* Deep water, glass, shutters, roofs and cubicle partitions are walls (they block); tile, carpet, shallow water and puddles
  are floors (they walk). Collision and appearance therefore agree by construction.
* A light colour cannot make a tile brighter than its own art: lighter water (lane floats, a fountain jet) needs a lighter
  material (`surface-snow-as-wall`, `surface-river-as-wall`), not a lighter tint of deep water. The same goes for lit windows
  (`surface-sand-as-wall`).
* Every change of floor material draws a dotted outline and every thin wall draws as a crenellated edge: large surfaces keep one
  material and vary only the tint, and floor patterns are painted as two close tints of the *same* material (checker pairs).
* Hero objects and anything a route would otherwise cross (a kiosk, a desk, a bed, a partition) are placed **before** the
  routes are computed; routes are then reserved so scattered props cannot block them.
