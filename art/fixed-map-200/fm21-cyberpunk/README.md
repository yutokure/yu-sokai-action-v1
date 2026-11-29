# FM-21 Cyberpunk authoring

This directory owns FM-21 only. `design/fm21-NN.mjs` are ten deterministic design scripts, one place
each; `layouts/fm21-NN.layout.json` are their readable, reproducible authoring sources (never edit the
JSON, edit the script). `build.mjs` uses the existing FM-06 layout compiler and the production MOD 3.0
validator read-only and writes the frozen fixed-tile v1 package under
`generated/fixed-map-200/fixed-map-200-fm21/`. Every spawn is the authored `spawn` of Amendment A1 and
equals the review `entry` anchor.

## Run

From the repository root, with the environment's existing `pngjs` (and, for capture, `playwright`)
resolvable by Node:

```sh
node art/fixed-map-200/fm21-cyberpunk/design.mjs            # scripts -> layouts   (--check: fail if stale)
node art/fixed-map-200/fm21-cyberpunk/build.mjs             # layouts -> package   (--check: fail if stale)
node art/fixed-map-200/fm21-cyberpunk/qa.mjs                # production-path QA, writes mechanical-qa.json + the archive
FULL_MAP_BROWSER=/opt/pw-browsers/chromium node art/fixed-map-200/fm21-cyberpunk/capture.mjs   # real-game evidence
node art/fixed-map-200/fm21-cyberpunk/ownership-audit.mjs   # P08 from the real Git difference
```

Design iteration helpers (never evidence): `FM21_ONLY=fm21-04` restricts the design runner,
`FM21_STRAY=1` lists unreachable pockets, `FM21_ASCII=fm21-04` prints a wall map,
`FM21_LAYOUTS_DIR` / `FM21_PACK_OUT` / `FM21_EVIDENCE_OUTPUT` redirect output away from the committed files,
`FM21_QUICK=1 FM21_CAMERA="x,y,zoom;..."` takes ad-hoc frames.

`capture.mjs` serves the working tree with the repository's own production `server.mjs` (its runtime-release
freshness assertion must pass; `FM21_STATIC_SERVER=1` selects a static server with the same `/__runtime`
contract and labels the run as such), imports the real Standard Tiles package and the FM-21 archive,
starts every map in normal gameplay, walks the hero with keyboard input along the designed
entry -> landmark route (no teleport), takes framing shots and writes review records. Evidence is
diagnostic content-review evidence (headless Chromium / SwiftShader), not hardware, FPS, Android or release
certification. `FM21_SHEETS_ONLY=1` rebuilds the contact / journey sheets from an existing `run-summary.json`;
`FM21_RECORDS_ONLY=1` rewrites `review.json` / `pack-review.json` from it.

## Design language

Cyberpunk is rationed by *colour per place*, not painted once over ten maps. The shared vocabulary
(`design/kit.mjs`) is: blue-black asphalt and concrete that has soaked up the neon (Standard Tiles,
tinted), facades of one flat wall material re-tinted into dark mass / lit window / neon tube (so the
renderer does not outline every window), and Core procedural cyber, laboratory and industrial floors,
walls, objects and decorations carrying per-scheme palettes (`cyan`, `magenta`, `amber`, `green`,
`violet`, `red`, `white`, `chrome`, `steel`, `rust`, `hazard`, `dark`). Light comes from scene lights next
to every sign, screen and pylon; the density of light is the pack's main axis of variation.

| Map | Size | Structure | Primary Landmark | Light | Density |
|---|---|---|---|---|---|
| 01 neon avenue | L 88x64 | axis, hub, landmark chain | stepped neon tower at the head of the avenue | magenta / cyan tube light, wet | high |
| 02 corporate lobby | L 73x60 | symmetry, axis, layered | glass cylinder with a column of light, in a ring emblem | cold white grid, company red | low |
| 03 slum alley | M 52x68 | corridor, organic, layered | the Stack — a stepped heap of saturated containers on a near-black halo, with a pink neon blade sign | sick green, amber, one pink sign | high |
| 04 cyber market | M 70x56 | ring, hub, layered | a giant cybernetic eye as the plaza floor | lantern orange, magenta, cyan iris | high |
| 05 underground club | S 46x44 | reveal, symmetry, hub | DJ stage under a wall of screens | saturated, flickering, everywhere | medium |
| 06 skyscraper rooftop | M 66x50 | reveal, fragmented, layered | helipad under the back of a billboard | cyan edge lips, red beacon, city below | low |
| 07 ad-saturated station | L 90x64 | axis, hub, layered | the station: arch, ring clock, code-rain marquee | every ad colour at once | high |
| 08 data centre | L 79x68 | layered, corridor, symmetry | the Mainframe in a circular vault | cold blue rhythm, amber plant | medium |
| 09 android factory | L 84x58 | corridor, landmark chain, layered | awakening hall of cradles at the end of the line | orange work light, blue-white hall | medium |
| 10 rainy neon street | M 72x52 | organic, reveal, landmark chain | giant neon torii framing a violet portal | pink and blue only, wet street: puddles with ripples and neon reflections | low |

Audio: no audio scene is bound. The only audio resources reachable from a pack are Fantasy Realms audio
scenes (all fantasy-themed) and pack-local media; neither fits cyberpunk and nothing is fabricated or copied.

## Material rules learned from the renderer

* Standard Tiles tints multiply the atlas colour, so dark street tints (`#2a2e46`) are already near black
  in game; lights are painted *over* the tiles (translucent gradients), so a strong light on a bright wall
  washes it to pastel — landmarks are lit from the floor in front of them, not on their faces.
* Floors of different materials get transition outlines; the pack keeps one material per area and varies
  tint instead. Wall materials also outline at every change, so all facade, roof and sign cells share one
  material (`surface-polished-stone-as-wall`) and differ only in tint.
* Core cyber walls (`glitch-wall`, `code-rain-wall`, `data-wall`, `neon-barrier`, `scanline-barrier`, ...)
  read as lit screens and carry the advertising; `hangar-rib` in a colour scheme reads as corrugated
  shipping containers; `hologram-partition` reads as glass.
* Rain is a material, not an effect: wet places are lighter, saturated `surface-shallow-water` patches with a drawn
  edge on near-black asphalt, tinted by the neon above them (sky blue, magenta, cyan, violet, amber), stretched
  away from their light like a reflection and carrying `latency-ripple` decorations (map 10).
* A landmark inside a mass of the same material needs a silhouette: the Stack (map 03) keeps its saturated
  container colours to itself and sits in a halo of near-black container mass, with a lit lip on each tier.
* Objects are drawn smaller than their cell, so landmarks are built from wall tiles (the tower, the clock,
  the torii, the eye, the stack) and objects carry texture around them.
