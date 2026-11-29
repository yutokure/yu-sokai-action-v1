# FM-22 Space / Sci-Fi authoring

This directory owns FM-22 only. `design.mjs` paints ten individually designed
places; each `fm22-NN/layout.json` is a readable, reproducible authoring source.
`build.mjs` uses the existing FM-06 compiler read-only and writes the frozen
fixed-tile v1 package. All floors, walls, objects and decorations are actual
built-in Core assets. No atlas, arbitrary script or new runtime field ships.

## Run

From the repository root, with existing `pngjs` available to Node:

```sh
node art/fixed-map-200/fm22-space-sci-fi/build.mjs
node art/fixed-map-200/fm22-space-sci-fi/build.mjs --check
node art/fixed-map-200/fm22-space-sci-fi/qa.mjs
node art/fixed-map-200/fm22-space-sci-fi/reports.mjs   # after capture
```

`qa.mjs` inspects a real, deterministic stored ZIP, resolves it without fabricated
dependencies, builds all ten FixedWorldMaps and checks every collision/terrain
cell, identity, asset kind, route, component, the real runtime spawn and cache cap.
It writes `reports/fixed-map-200/fm22/mechanical-qa.json` and the exact archive.
The archive contains only 13 package files, not screenshots or authoring code.

With Playwright and Chromium available:

```sh
FULL_MAP_BROWSER=/opt/pw-browsers/chromium node art/fixed-map-200/fm22-space-sci-fi/capture.mjs --diagnostic-static-server
```

Normal capture uses the existing production development server and fails if its
runtime release is stale. HEAD still has that pre-existing blocker (E02).
Explicit `--diagnostic-static-server` provides read-only static source delivery
for **diagnostic content inspection**. It does not rewrite release metadata or any
shared source, does not claim a current server build, blocks service workers,
and records `runtimeProvenance.status=UNAVAILABLE`, both build fingerprints and
all source hashes. Diagnostic shots are actual game / Sandbox rendering, not
production-server, hardware, FPS, Android or release certification.

The cloud run uses a temporary module-resolution loader only to resolve the
existing `pngjs` and environment Playwright installations; no dependency/lockfile
or shared tooling is edited. Set `FM22_ONLY` to comma-separated local map IDs for
an affected-map diagnostic capture; a full submission requires all ten.

## The spawn is part of the design

The shipped runtime starts the player on the passable cell nearest the **map
centre** (`findNearestFloor(grid, width/2, height/2)`). It has no spawn field and
FM-22 invents none. Every map is therefore authored around that one fact:

* `review.anchors.entry` is the real runtime spawn, computed by the build with the
  same function the runtime uses. The build fails if the main route does not start
  there, and `qa.mjs` fails if the authored entry differs from the runtime spawn.
* The map's landmark composition is placed relative to the centre. Where a
  structure should be approached (the station reactor, the warp gate, the elevator
  cage) the structure is offset from the centre and the centre cell is the *start
  of the approach* (a bridge head, a sealed corridor, a concourse crossing).
* Evidence starts from the real spawn: `spawn.jpg` is the first frame, `approach-1`,
  `approach-2` and `landmark.jpg` are taken during a keyboard walk along the main
  route with no teleport. `representative / secondary / dense` use a labelled setup
  teleport and never stand in for the walk.
* The first screen is 1280x720 at 48 px tiles: about 26.7 x 15 cells. Landmarks that
  must be discovered are placed beyond that window and announced by their light.

## Design language

Each place owns its materials instead of re-colouring one lattice. The blue-green
`gravity-lane` is no longer used (0 cells in all ten maps); guidance is carried by
floors that fit the place, by light, and by a few lit arrows.

| Map | Spawn (cell) | First screen | Primary composition |
|---|---|---|---|
| 01 station | west bridge head (32,22) | void to north/south, the live reactor across a 7-cell crossing | Reactor island in a void ring, four bridges, four deck sectors by function |
| 02 bridge | aft spine (16,17) | spine, vestibule frames, dais glow ahead | Spine opens into a fan: helm row, nav table, captain's chair, bow window |
| 03 habitation | service corridor (22,17) | cold corridor, warm garden mouth to the north | Six differently lived-in cabins and a communal garden table |
| 04 lunar base | open regolith (32,22) | grey plain, shallow crater, rover tracks | Two tiny pressure blocks, a crater to cross, a dish array on the horizon |
| 05 Mars colony | plaza junction (32,24) | red square, water plant gate to the north | Water canals radiate from the plant to housing, greenhouse and depot |
| 06 asteroid mine | loading apron (34,22) | apron, girder, ore glow at the edge | Base -> girder -> ore relay -> extraction crane; industry deepens |
| 07 orbital elevator | concourse crossing (34,20) | gold axis, colonnade, glow from the cage | Long east-west axis, nave, lounge, freight, golden cage with tether |
| 08 alien lab | lab hall (27,21) | white hall, glass gallery, alien chamber | Rational lab vs. organic chamber; floors decay toward the airlock |
| 09 warp facility | calibration corridor (44,26) | corridor, amber threshold, violet glow | Corridor -> threshold -> void bridge -> ring gate with six controllers |
| 10 abandoned ship | breach lip (31,20) | torn hull edge, black void, amber arrows west | Breach, east-lip detour to a dead reactor; evacuation arrows point away |

Audio: local empty audio scenes intentionally add no pack music/loops. The existing
Core mixer controls music/effects. Existing audioScene assets are package-local
media paths, not public Core audio IDs: none are invented or copied. This is a
quiet, media-free pack with explicit audio ownership, not an ambient sound claim.

ProductionUnlock remains false at baseline (FM-07). Content review can proceed,
but external review, physical Android checks and upstream release repair remain
required before Gate completion. See the FM-22 report and scope lock.

## Material rules learned from the renderer

* Spaceship-family floors/walls take all six public palette roles per binding, so
  they are used where one map needs several colour regions.
* Laboratory/industrial-family floors take `line`/`accent`/`trim` from the *scene*
  palette; they are used where a map wants one consistent hue (laboratory, station
  island, concourse) and each map sets its scene palette to match.
* `wave-interference` is the water texture (Mars canals); `noise-contours` is the
  regolith; `singularity-orbit`/`prism-channel`/`phase-grid` carry the warp platform.
* Walls are the only way to build large silhouettes from 1x1 art: the warp ring, the
  crane boom, the elevator cage and the breach edge are authored as wall tiles.
* Scene lights (up to 16 cells) announce landmarks before they enter the screen.
