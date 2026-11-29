# FM-13 — JRPG Fields (authoring source)

Production Gate FM-13 owns this directory, `generated/fixed-map-200/fixed-map-200-fm13/`, `reports/fixed-map-200/fm13/` and `tests/fixed-map-200-fm13.test.mjs`. Nothing else is written by this Gate (see `SCOPE_LOCK.md`).

Theme: 王道フィールドを固定名所として再構成。Design Focus: 遠景的ランドマーク / 自然な曲線 / 道と自然物の対比。
Every map pairs one **built or sacred landmark** with one **natural mass** and joins them with a **road**; the road's material and the way it meets the land change in every map.

| Canonical ID | Map | Size | Spatial structure | Density | Primary Landmark |
|---|---|---|---|---|---|
| FM13-01 | 王都へ続く草原街道 | 80×52 (L) | axis + landmark chain + reveal | sparse | royal castle skyline across a moat, at the end of an S-curved royal road |
| FM13-02 | 山岳峠 | 40×48 (S) | layered + reveal + switchback | medium | ancient stone ring gate on the snowy saddle |
| FM13-03 | 森の一本道 | 88×28 (M) | corridor + landmark chain + reveal | dense | sunlit giant moss stump in a waystone circle |
| FM13-04 | 巨木の森 | 70×60 (L) | ring + organic + reveal | dense | hollow great tree with a glowing spring, ringed by six colossal trunks |
| FM13-05 | 花畑の丘 | 50×36 (S) | organic + ring + reveal | sparse | blossoming great tree on a double-terraced hill of flower beds |
| FM13-06 | 海岸街道 | 74×38 (M) | axis + fragmented + landmark chain | medium | striped lighthouse on a rocky headland |
| FM13-07 | 大峡谷 | 76×56 (L) | fragmented + layered + axis | sparse | long plank suspension bridge across the dark chasm |
| FM13-08 | 火山麓 | 66×50 (L) | reveal + fragmented + landmark chain | medium | the burning volcano cone with lava rivers (view-only), altar plaza at its foot |
| FM13-09 | 荒野の関所 | 60×40 (M) | axis + hub + layered | medium | twin-tower gatehouse the road walks through |
| FM13-10 | 世界樹の根元 | 70×68 (L) | hub + ring + symmetry | medium | World Tree trunk fanning into eight roots (view-only), plaza and doorway at its foot |

Size tiers follow the tier rule used by the sibling content gates: S < 2000 cells, M < 2900, L ≥ 2900.

## Layout

~~~text
fm13-NN/fm13-NN.layout.json   authoring source (fixed-map-200-layout-v1): ASCII terrain / object / decoration
                              grids, legend of real asset ids, visual scene, review anchors / routes, evidence shots
design/                       deterministic design scripts that generate the layouts (kit.mjs is the FM-13 toolkit)
design/preview.mjs            flat top-down layout preview renderer (design aid)
design.mjs                    design runner  (--check, --preview)
pack.mjs / build.mjs          layouts -> generated/fixed-map-200/fixed-map-200-fm13/  (--check)
capture.mjs                   browser evidence capture -> reports/fixed-map-200/fm13/
~~~

## Commands

~~~text
node art/fixed-map-200/fm13-jrpg-fields/design.mjs [--check] [--preview]   regenerate (or verify) the layouts
node art/fixed-map-200/fm13-jrpg-fields/build.mjs  [--check]               regenerate (or verify) the package
node --test tests/fixed-map-200-fm13.test.mjs                              Mechanical + Pack QA on the production path
node art/fixed-map-200/fm13-jrpg-fields/capture.mjs                        browser evidence (needs Playwright + Chromium)
~~~

`FM13_DEBUG=1` prints skipped placements and every cell the connectivity repair had to wall off; `FM13_LENIENT=1` (design iteration only) reports an impossible strict placement instead of throwing; `FM13_ONLY=fm13-03,fm13-05` limits `design.mjs`; `FM13_ONLY` with `FM13_BUILD_OUT=<dir>` writes a partial development package outside the real package directory; `FM13_QUICK=1 FM13_SHOTS=representative capture.mjs` takes only the named screenshots.

## Design notes

- **Landmarks are drawn the way the sibling maps draw them**: walls form the silhouette (cream castle, red roofs, striped lighthouse, bark trunks, root fingers, cliff strata), Core objects add the multi-cell accents (moon gate, giant stump, baobab, stalls, palms, shipwreck), authored decoration carries colour (flower beds as a colour map, banners, braziers).
- **Hazards are explicit walls**: water, lava, chasm and cliff are `*-as-wall` or cliff / volcanic wall materials, never walkable look-alikes. Lava is brightened and its halo is ash, so ember-orange never means "floor".
- **Forests are stands, not noise**: `treeFill` lays 2×2 trunks in a brick pattern; any floor pocket a stand cuts off is walled as undergrowth rather than un-planting the trees (`FM13_DEBUG=1` lists it).
- **Protected routes** are generated from the painted road (cheapest path preferring road cells) so they follow what the player sees, then verified against runtime collision.

## Dependencies

`yu-standard-tiles` (`materialSet:standard-materials`) is the only imported pack. Core procedural objects and decorations are referenced by Core id. No atlas, image or audio is copied or added. No `audioScene` is bound: every Fantasy Realms audio scene lives in a ~29 MB large-profile pack, which this content gate does not pull in.
