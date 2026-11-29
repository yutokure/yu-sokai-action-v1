# FM-19 — Modern Global City

Ten authored public spaces, `fixed-map-200-fm19:fm19-01`..`fm19-10`.
The canonical Japanese catalog names are preserved. Read SCOPE_LOCK.md before
editing. Everything outside the three FM-19 roots is read-only.

Reproduce from the repository root (Node, existing project pngjs dependency):

```sh
node art/fixed-map-200/modern-global-city/build.mjs
node art/fixed-map-200/modern-global-city/build.mjs --check
node art/fixed-map-200/modern-global-city/qa.mjs
```

Browser content evidence uses an installed Playwright and Chromium; set
FM19_PLAYWRIGHT_MODULE to its `index.mjs` if not resolvable as `playwright`, and
FM19_CHROMIUM to the browser executable if different from `/usr/bin/chromium`.

```sh
FM19_PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs node art/fixed-map-200/modern-global-city/capture.mjs
```

Import Yu Standard Tiles 1.1.0 first, then the FM-19 archive under
`reports/fixed-map-200/fm19/`. No atlas is included in the FM-19 package.
The dependency has its existing large media profile and requires the ordinary
large-package opt-in; the FM-19 content itself uses normal profile.
Selection is through the existing imported MOD fixed-map gameplay catalog;
no global authored-map selection integration is supplied (FM-30 ownership).

`design.mjs` is deterministic placement intent; per-map `layout.json` contains
readable terrain/object/decoration grids, full intent, anchors and protected
routes. `build.mjs` validates before emitting one JSON per map. `qa.mjs` imports
the actual ZIPs and compares every runtime cell to authored collision/terrain,
checks atlas/Core references, spawn accessibility, anchors, connectivity,
enclosures, exact identities, package limits and fragment cache bound. Missing
dependency must reject, not fall back. It never writes shared artifacts.

Fixed-tile v1 has no authored runtime spawn field. Authored arrivals and exits
are review/staging cells; actual gameplay uses its existing centre-nearest spawn.
Both spawn and arrival are verified within the same connected accessible region.
Exit staging is not a new portal or progression mechanic. No arbitrary runtime
fields are added. Blue polished-stone in the hotel is medallion inlay, not water;
blocked water is always a terrain wall. The quay gantry is single-level content
geometry, not a new overpass/height mechanic.

Modern-city audio is not exported by the selected dependency. Retain host music
selection; no guessed IDs, copied built-in music or unrelated realm soundtrack.
Core/Standard Tiles provide all placed visuals; no new assets or shared helpers.

Final gate certification is EXTERNAL_BLOCKER; see the FM-19 report. Browser
software smoke, author visual assessment and mechanical PASS do not substitute
for FM-07R/physical Android release certification or independent content review.
The newer main FM-07P/07R amendment permits content authoring; see the scope
lock supplement. FM-07R is not an authoring blocker.

After actual screenshots have been inspected, preserve the author observations
in reports/fixed-map-200/fm19/visual-review.json (self-review, never independent
PASS). review-sheets.mjs composes unmodified evidence; finalize.mjs verifies
hashes and links source/capture identities, visual observations and ownership:

```sh
FM19_PLAYWRIGHT_MODULE=/path/to/playwright/index.mjs node art/fixed-map-200/modern-global-city/review-sheets.mjs
node art/fixed-map-200/modern-global-city/finalize.mjs
```
