# FM-06 Three-Style Vertical Slice (NON-SHIPPING)

Three fixed-tile maps authored for Gate FM-06. They use the frozen FM-04 fixed-tile v1 contract and the FM-05 runtime. No Core, renderer, WorldMap, Save/Load, or schema code was changed to make them.

| Canonical ID | Map | Runtime ID | Size | Structure |
|---|---|---|---|---|
| FM10-02 | 冒険者の宿屋 | `fixed-map-200-fm10:fm10-02` | 46×34 (S) | hub + layered, organic forest clearing |
| FM18-01 | 地方駅前 | `fixed-map-200-fm18:fm18-01` | 60×42 (M) | asymmetric hub with branching routes, a walk through one town |
| FM26-06 (candidate) | 月光大聖堂 | `fixed-map-200-fm26:fm26-06` | 51×62 (L) | axis + asymmetry (intact west / fallen east) + reveal + landmark chain |

The three maps were **redesigned for the Core Visual update** (palette projection, semantic landmarks, per-material states). Their identity (canonical ID, pack ID, runtime ID) is unchanged; the layouts, sizes, scenes and review metadata are new.

## Layout

~~~text
authoring/<map>.layout.json   generated authoring layout: ASCII terrain/object/decoration grids,
                              legend (real asset / material IDs), visual scene,
                              package metadata and review metadata (anchors, routes).
                              It is the compiler's input and what a Production Gate copies.
packs/<pack-id>/              build output: one MOD 3.0 package per map
  manifest.json
  maps/<map>.json             fixed-tile dense-v1 resource
  visuals/scenes.json         the map's local visual scene (lighting, grade, Core style)
~~~

The layouts are **generated** from the deterministic design scripts in `tools/fixed-map-200/design/` (`painter.mjs` is the shared toolkit; `inn.mjs`, `station.mjs`, `cathedral.mjs` hold each map's regions, curves and placements). Edit those scripts, not the JSON:

~~~text
node tools/fixed-map-200/design-fm06.mjs           # regenerate authoring/*.layout.json
node tools/fixed-map-200/design-fm06.mjs --check   # fail if a layout is stale (FM06_ONLY=fm26-06 limits the maps)
~~~

Build and check:

~~~text
node tools/fixed-map-200/build-fm06.mjs           # regenerate packs/
node tools/fixed-map-200/build-fm06.mjs --check   # fail if packs/ is stale
node --test tests/fixed-map-200-fm06.test.mjs     # Mechanical QA M01–M10
node tools/fixed-map-200/capture-fm06-evidence.mjs # browser evidence (needs dist/ dependency packages)
~~~

The build validates each map and scene with the production `validateResource3` and `compileFixedTileDescriptor`. It also runs the authoring-side Review Anchor / Protected Route / enclosure analysis (`tools/fixed-map-200/map-qa.mjs`) and refuses to write a map with findings.

## Dependencies

- `yu-standard-tiles` (`materialSet:standard-materials`): all three maps.
- `fantasy-shadow` (`materialSet:materials`, `audioScene:audio-lunar-mausoleum`): the cathedral only.
- Core procedural objects and decorations are referenced directly by Core ID.

Shared atlases are referenced, not copied. These packages are not registered in the bundled index. Global registration is FM-30's job.

## Production inheritance

To inherit a map, its Production Gate copies `authoring/<map>.layout.json` to `art/fixed-map-200/<pack-dir>/<map>/` and the built `maps/<map>.json` into its own pack. It then replaces the slice `package` block with the production manifest. See `reports/fixed-map-200/FM-06_IMPLEMENTATION_REPORT.md` for the per-map recommendation.
