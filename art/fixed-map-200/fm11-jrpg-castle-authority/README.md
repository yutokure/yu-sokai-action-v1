# FM-11 — JRPG Castle & Authority (authoring source)

Production Gate FM-11 owns this directory, `generated/fixed-map-200/fixed-map-200-fm11/`, `reports/fixed-map-200/fm11/` and `tests/fixed-map-200-fm11.test.mjs`. Nothing else is written by this Gate.

Theme: castle, kingship, religion, knights, ritual. Design focus: axis, symmetry, gate, stairs, throne, altar, awe.

| Canonical ID | Map | Size | Spatial structure | Primary Landmark | Light |
|---|---|---|---|---|---|
| FM11-01 | 王城正門 | 64×48 (L) | axis + symmetry + layered + reveal | twin-towered gatehouse across a chained drawbridge | dawn mist, torches |
| FM11-02 | 王宮大広間 | 64×40 (M) | axis + symmetry + layered | the Grand Staircase in three flights | candlelit feast night |
| FM11-03 | 玉座の間 | 33×48 (S) | axis + symmetry + reveal | gilded throne on three semicircular tiers | slanted gold afternoon |
| FM11-04 | 城の中庭 | 61×53 (L) | hub + ring + symmetry | the Founders' Tree on the crossing plaza | hard noon |
| FM11-05 | 王城地下牢 | 48×40 (S) | corridor + hub + fragmented | the oubliette pit ringed by hanging cages | teal dark, torch pools |
| FM11-06 | 城壁上の通路 | 88×26 (M) | corridor + landmark chain + layered | the Beacon Tower's pyre | bruise-violet storm dusk |
| FM11-07 | 騎士団本部 | 57×47 (M) | hub + ring + layered | the Round Table ring round the Founding Knight | warm working afternoon |
| FM11-08 | 大聖堂 | 49×63 (L) | axis + symmetry + reveal + layered | the High Altar under six coloured rose-window lights | cool stained-glass white |
| FM11-09 | 修道院 | 56×50 (M) | organic + landmark chain + layered | the open belfry and its great bell | green-gold morning mist |
| FM11-10 | 廃れた旧王宮 | 64×56 (L) | fragmented + reveal + axis | the cracked royal crest mosaic in the collapsed rotunda | silver-violet moonlight, wisps |

Size tiers (by play area): S 2, M 4, L 4. Density: sparse 3 (04, 09, 10), medium 4 (01, 03, 06, 08), dense 3 (02, 05, 07).

## Layout

~~~text
fm11-NN/fm11-NN.layout.json   authoring source (fixed-map-200-layout-v1): ASCII terrain / object / decoration
                              grids, legend of real asset ids, visual scene, review anchors / routes, evidence shots
design/                       deterministic design scripts that generate the layouts (kit.mjs is the FM-11 toolkit)
design/preview.mjs            flat top-down layout preview renderer (design aid)
design.mjs                    design runner  (--check, --preview)
pack.mjs / build.mjs          layouts -> generated/fixed-map-200/fixed-map-200-fm11/  (--check)
capture.mjs                   browser evidence capture -> reports/fixed-map-200/fm11/
~~~

All ten maps are designed here from scratch; none is inherited from another Gate. The shared FM-06 painter, layout compiler and review analysis under `tools/fixed-map-200/` are imported read-only.

## Commands

~~~text
node art/fixed-map-200/fm11-jrpg-castle-authority/design.mjs [--check] [--preview]   regenerate (or verify) the layouts
node art/fixed-map-200/fm11-jrpg-castle-authority/build.mjs  [--check]               regenerate (or verify) the package
node --test tests/fixed-map-200-fm11.test.mjs                                       Mechanical + Pack QA on the production path
node art/fixed-map-200/fm11-jrpg-castle-authority/capture.mjs                        browser evidence (needs Playwright + Chromium)
~~~

`FM11_DEBUG=1` prints skipped placements and any cell the connectivity repair had to wall off; `FM11_ONLY=fm11-03,fm11-05` limits `design.mjs`; `FM11_ONLY` with `FM11_BUILD_OUT=<dir>` writes a partial development package outside the real package directory; `FM11_PREVIEW_DIR=<dir>` redirects `--preview` output.

## Dependencies

`yu-standard-tiles` (`materialSet:standard-materials`) is the only imported pack. Core procedural objects and decorations are referenced by Core id; recolours and `damaged` / `overgrown` states use the existing Core appearance contract. No atlas, image or audio is copied or added. No `audioScene` is bound: every Fantasy Realms audio scene lives in a large-profile pack, which this content gate does not pull in.
