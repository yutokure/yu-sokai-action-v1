# FM-27 Dream / Surreal authoring

This directory owns FM-27 only. `design/fm27-NN.mjs` are ten deterministic design scripts, one place
each; `layouts/fm27-NN.layout.json` are their readable, reproducible authoring sources (never edit the
JSON, edit the script). `build.mjs` uses the existing FM-06 layout compiler and the production MOD 3.0
validator read-only and writes the frozen fixed-tile v1 package under
`generated/fixed-map-200/fixed-map-200-fm27/`. Every spawn is the authored `spawn` of Amendment A1 and
equals the review `entry` anchor.

## Run

From the repository root, with the environment's existing `pngjs` (and, for capture, `playwright`)
resolvable by Node:

```sh
node art/fixed-map-200/fm27-dream-surreal/design.mjs            # scripts -> layouts   (--check: fail if stale)
node art/fixed-map-200/fm27-dream-surreal/build.mjs             # layouts -> package   (--check: fail if stale)
node art/fixed-map-200/fm27-dream-surreal/qa.mjs                # production-path QA, writes mechanical-qa.json + the archive
FULL_MAP_BROWSER=/opt/pw-browsers/chromium-1194/chrome-linux/chrome node art/fixed-map-200/fm27-dream-surreal/capture.mjs   # real-game evidence
node art/fixed-map-200/fm27-dream-surreal/ownership-audit.mjs   # P08 from the real Git difference
```

Design iteration helpers (never evidence): `FM27_ONLY=fm27-04` restricts the design runner,
`FM27_PARTIAL=1` lets the builder accept fewer than ten layouts, `FM27_LAYOUTS_DIR` / `FM27_PACK_OUT` /
`FM27_EVIDENCE_OUTPUT` redirect output away from the committed files, `FM27_ASCII=fm27-04` prints a wall map,
`FM27_STRAY=1` lists unreachable pockets, and `preview.mjs <out-dir> "<map>:<x>,<y>,<zoom>" ...` places the hero
by debug state (a teleport) and screenshots it: a design aid only.

`capture.mjs` serves the working tree with the repository's own production `server.mjs` (its runtime-release
freshness assertion passes at the baseline; `FM27_STATIC_SERVER=1` selects a static server with the same
`/__runtime` contract and labels the run as such), imports the real Standard Tiles package and the FM-27
archive, starts every map in normal gameplay, walks the hero with keyboard input along the designed
entry -> landmark route (no teleport), takes framing shots and writes review records. Evidence is
diagnostic content-review evidence (headless Chromium / SwiftShader), not hardware, FPS, Android or release
certification.

## Design language

Dream logic is built from everyday things in impossible places, rationed by *colour world per place*:

| Map | Size (accessible cells) | Structure | Primary Landmark | World | Density |
|---|---|---|---|---|---|
| 01 endless white corridor | L 108x76 (5492) | ring, axis, corridor, landmark chain | seven nested white walls narrowing to a small red door | milk white, gold core | low |
| 02 suburb in the sky | S 84x62 (1099) | fragmented, landmark chain, reveal | the Last House: coral roof, three chimneys, open door, on the largest island | dawn peach / sky | medium |
| 03 flooded school | M 72x60 (1901) | corridor, layered, hub, landmark chain | brick bell tower whose dial is stopped at 9:00 (long hand up, short red hand left, shared hub), beside a dry pool | teal flood | medium |
| 04 giant stair under the night sky | M 56x106 (1691) | axis, landmark chain, reveal | full moon with a gold-framed doorway at the head of the stair | indigo night, cream moon | low |
| 05 meadow of furniture | L 88x62 (3701) | organic, axis, landmark chain | barn-sized wardrobe, one door ajar on gold light, at the end of a carpet avenue | spring green, red carpet, wallpaper horizon | medium |
| 06 station above the clouds | M 88x44 (2299) | axis, corridor, reveal, landmark chain | the Cloud Express: locomotive + five carriages cut open as rooms | lilac evening, pastel | medium |
| 07 inside a giant clock | M 76x76 (2092) | ring, hub, layered, landmark chain | spiral mainspring round a glowing axle, hands and pendulum as bridges | black, bronze, gold | high |
| 08 upside-down city | M 100x76 (2709) | symmetry, axis, layered, landmark chain | gold tower and teal tower meeting tip to tip at a mirror seam | dusk gold vs inverted night teal | high |
| 09 space of countless doors | M 72x73 (1994) | hub, fragmented, reveal, landmark chain | the Great Door (13 wide), red leaf closed, other leaf ajar on gold light | dark violet, four colour quarters | high |
| 10 ordinary convenience store on the moon | S 48x40 (951) | reveal, hub, landmark chain | the lit shop with orange / green / red stripes in a lunar crater | grey dust, white store, blue Earth | medium |

Size tier is judged by accessible play area (Master Plan 6.3: S < 1,500 cells, M 1,500-3,500, L > 3,500); the
map rectangle is often much larger than the floor (sky, void, lake).

Audio: no audio scene is bound. The only audio resources reachable from a content pack are Fantasy Realms
audio scenes (large, fantasy-themed dependencies) and pack-local media; neither fits a dream pack and nothing
is fabricated, copied or imported for it.

## Material rules learned from the renderer

* Standard Tiles floors are mid-grey textures: tints multiply them, so pastels need a value above 1.0
  (1.3-1.6) or a white base. `surface-snow` / `surface-snow-as-wall` are the white bases of the pack
  (sky, clouds, white walls, pastel façades, doors); `surface-polished-stone` is only used where a grey stone is wanted.
* Standard Tiles "as-wall" materials render as flat textured blocks; walls of one material and several tints
  do not outline each other, so skies, façades, door leaves and gradients are built as tints of one wall material.
* Core geometry floors (`checker`, `radial-sectors`, `impossible-stairs`, `dream-ripple`, `shattered-plane`,
  `probability-cloud`, `singularity-orbit`, `clockwork-mosaic`) take their colours from the scheme palette; the
  industrial / laboratory families take them from the *scene* palette, so the clockwork map sets a brass scene palette.
* Objects are drawn smaller than their cell: landmarks are built from wall and floor tiles (the clock, the tower,
  the moon, the doors, the wardrobe, the train); `core:obstacle-dream-door` reads as a framed ring, not as a door,
  so every door in the pack is tile art (dark frame, two-tone leaf, bright knob).
* A scene light is a translucent gradient painted over the tiles, so one strong light washes pastel to white;
  landmarks are lit from the floor in front of them and the maximum light radius is 16.
