# FM-10 — JRPG Towns (authoring source)

Production Gate FM-10 owns this directory, `generated/fixed-map-200/fixed-map-200-fm10/`, `reports/fixed-map-200/fm10/` and `tests/fixed-map-200-fm10.test.mjs`. Nothing else is written by this Gate.

| Canonical ID | Map | Size | Spatial structure | Primary Landmark |
|---|---|---|---|---|
| FM10-01 | 城下町の中央広場 | 64×48 (L) | ring + hub + axis + symmetry | statue-in-the-pond fountain |
| FM10-02 | 冒険者の宿屋 | 46×34 (S) | hub + layered + organic clearing | stone hearth bay (inherited from the closed FM-06 slice, unchanged) |
| FM10-03 | 武器屋と鍛冶場 | 44×32 (S) | layered + corridor + landmark chain | the great forge bay |
| FM10-04 | 魔法道具店 | 41×41 (S) | ring + fragmented alcoves + symmetry | rune plate with the celestial globe |
| FM10-05 | 港町の市場 | 72×44 (L) | axis + landmark chain + layered | the moored trading ship |
| FM10-06 | 山間の小村 | 50×56 (M) | layered + reveal + switchback | the stone windmill on the top terrace |
| FM10-07 | 湖畔の村 | 64×50 (L) | ring + axis + reveal | the moon-viewing pavilion at the end of the jetty |
| FM10-08 | 森のエルフ集落 | 60×54 (L) | organic + landmark chain + ring | the Heart Tree hollow |
| FM10-09 | 鉱山ドワーフ集落 | 58×50 (L) | axis + fragmented + corridor | the king's throne at the end of the Hall of Pillars |
| FM10-10 | 辺境の交易所 | 56×40 (M) | axis + hub + ring | the stone-footed watchtower |

## Layout

~~~text
fm10-NN/fm10-NN.layout.json   authoring source (fixed-map-200-layout-v1): ASCII terrain / object / decoration
                              grids, legend of real asset ids, visual scene, review anchors / routes, evidence shots
design/                       deterministic design scripts that generate the layouts (kit.mjs is the FM-10 toolkit)
design/preview.mjs            flat top-down layout preview renderer (design aid / extra evidence)
design.mjs                    design runner  (--check, --preview)
pack.mjs / build.mjs          layouts -> generated/fixed-map-200/fixed-map-200-fm10/  (--check)
capture.mjs                   browser evidence capture -> reports/fixed-map-200/fm10/
~~~

FM10-02 is the only map that is not generated: its layout was copied once from `examples/fixed-map-200-fm06-vertical-slice/authoring/fm10-02.layout.json` (FM-06 production inheritance candidate) and is owned here from then on. Only the package block, tags, `review.evidenceShots` and `review.primaryLandmark.type` were added or replaced; `provenance.gridSha256` pins the unchanged terrain / object / decoration grids and the test checks it.

## Commands

~~~text
node art/fixed-map-200/fm10-jrpg-towns/design.mjs [--check] [--preview]   regenerate (or verify) the layouts
node art/fixed-map-200/fm10-jrpg-towns/build.mjs  [--check]               regenerate (or verify) the package
node --test tests/fixed-map-200-fm10.test.mjs                             Mechanical + Pack QA on the production path
node art/fixed-map-200/fm10-jrpg-towns/capture.mjs                        browser evidence (needs Playwright + Chromium)
~~~

`FM10_DEBUG=1` prints skipped placements and any cell the connectivity repair had to wall off; `FM10_ONLY=fm10-03,fm10-05` limits `design.mjs`; `FM10_ONLY` with `FM10_BUILD_OUT=<dir>` writes a partial development package outside the real package directory.

## Dependencies

`yu-standard-tiles` (`materialSet:standard-materials`) is the only imported pack. Core procedural objects and decorations are referenced by Core id. No atlas, image or audio is copied or added. No `audioScene` is bound: every Fantasy Realms audio scene lives in a 29 MB large-profile pack, which this content gate does not pull in.
