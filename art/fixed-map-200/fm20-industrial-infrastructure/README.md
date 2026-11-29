# FM-20 — Industrial & Infrastructure (NON-SHIPPING DRAFT)

Ten individually authored facilities using fixed-tile v1, Core Visual assets and
owned visual scenes. Source `design.mjs` defines the spatial composition; each
`fm20-NN/layout.json` is its readable compiler input. Generated runtime data is
under `generated/fixed-map-200/fixed-map-200-fm20/`.

This is a user-authorized draft while FM-07 remains BLOCKED. It is not registered
in the global catalog/bundled index. ProductionUnlock=false. Independent content
review and required physical Android certification have not occurred.

## Commands

From the repository root, with the existing `pngjs` package available:

```sh
node art/fixed-map-200/fm20-industrial-infrastructure/build.mjs
node art/fixed-map-200/fm20-industrial-infrastructure/build.mjs --check
node art/fixed-map-200/fm20-industrial-infrastructure/qa.mjs
```

The QA command checks the actual committed package files through the production
ZIP inspector, dependency resolver and Mod3Runtime, including every collision
cell, real spawn selection, all connected components and full three-cell
Protected Route widths. It writes a conservative actual ZIP_STORED import archive
and runtime-derived collision diagrams exclusively under the FM-20 report root.

With Playwright and Chromium available:

```sh
FULL_MAP_BROWSER=/path/to/chromium node art/fixed-map-200/fm20-industrial-infrastructure/capture-preview.mjs
node art/fixed-map-200/fm20-industrial-infrastructure/finalize-review.mjs
```

The preview harness serves only the Core geometry library and pack-specific
preview HTML. It does **not** load the game, override a freshness check or claim
to reproduce the game renderer. Its three views per map and contact sheet are
labelled CORE ASSET PREVIEW / NOT GAMEPLAY. Lighting, player rendering, game
collision overlay, controls and audio remain unverified. Finalization checks
source/map/capture hashes before linking evidence into review records.

The cloud session used a temporary module-resolution loader in `/tmp` to reuse
preinstalled `pngjs` and Playwright; no dependency or lockfile change was needed.
For another machine, install/use the repository's normal development environment
and make Playwright available without changing FM-20's package manifest.

## Runtime details

- Core assets resolve directly through built-in Core, with zero external MOD
  dependency bytes. No atlas or built-in audio file is copied into the pack.
- Audio is left to unmodified runtime default BGM selection. There is no public
  Core audioScene export to bind directly; a scene/theme-specific industrial BGM
  is **not** claimed. Inspect actual audio during the later gameplay review.
- The runtime has no authorable fixed-tile spawn field. The authored entry is
  verified against `findNearestFloor(map centre)` and reaches every walkable
  cell; no schema field has been added.
- S/M/L are pack review labels based on area (<=1500 / <=2500 / >2500 cells).
  All ten maps use the runtime's normal media profile.
- Basins and hot channels are solid covered infrastructure / guarded equipment
  surfaces represented by walls. No passable water, simulated machinery, damage
  trigger or special collision behavior is implied by decoration.

See `reports/fixed-map-200/fm20/REPORT.md` and `SCOPE_LOCK.md` for evidence,
limitations, ownership and the release blocker reproductions.
