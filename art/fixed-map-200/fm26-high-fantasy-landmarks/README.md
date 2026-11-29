# FM-26 — High Fantasy Landmark Pack (authoring source)

Production Gate FM-26 owns this directory. Runtime pack: `fixed-map-200-fm26` (`generated/fixed-map-200/fixed-map-200-fm26/`).

| Canonical | Display name | Runtime local ID | Size | Spatial structure | Primary Landmark |
|---|---|---|---|---|---|
| FM26-01 | Arcane魔法学院 | `fm26-01` | 58×46 (M) | hub + ring + symmetry | Astromancer's Tower (round wall tower, celestial globe) |
| FM26-02 | 空中魔法図書館 | `fm26-02` | 62×52 (L) | fragmented + layered + landmark chain | Heart Stacks (two shelf rings round a levitating spellbook) |
| FM26-03 | Celestial天空神殿 | `fm26-03` | 46×70 (L) | axis + symmetry + layered + reveal | Sun peristyle (16 columns, sun mosaic, altar) |
| FM26-04 | Infernal炎の王宮 | `fm26-04` | 56×46 (M) | corridor + hub + reveal | Obsidian throne inside a lava moat |
| FM26-05 | Frost氷晶宮殿 | `fm26-05` | 42×42 (S) | symmetry + ring + hub (six-fold) | Crystal Heart (crystal, prism pillars, ice spires) |
| FM26-06 | Shadow闇の大聖堂 | `fm26-06` | 51×62 (L) | axis + asymmetry + reveal + landmark chain | Moon reliquary gate (3×3) and altar |
| FM26-07 | Sylvan精霊の森 | `fm26-07` | 58×50 (M) | organic + ring + reveal | Spirit Tree (3×3 baobab) in a fairy ring |
| FM26-08 | Deepforge地下鍛冶都市 | `fm26-08` | 62×50 (L) | layered + fragmented + hub | Great Furnace Heart (3×3 reactor core, molten) |
| FM26-09 | Tidemire水没神殿 | `fm26-09` | 56×46 (M) | ring + reveal + landmark chain | Giant Shell altar at the end of a square spiral causeway |
| FM26-10 | Crown黄金王宮 | `fm26-10` | 58×62 (L) | axis + symmetry + layered | Coronation Rotunda (12 gold columns, crown altar) |

## Layout

~~~text
art/fixed-map-200/fm26-high-fantasy-landmarks/
  design/                 deterministic design scripts (edit these, never the generated JSON)
    common.mjs            legend helper (auto-keyed legends), palette fitting, soft placement, connectivity repair
    index.mjs             registry, catalog order
    fm26-NN-*.mjs         one script per map (FM26-06 is inherited from the FM-06 slice, see its header)
  fm26-NN/layout.json     generated authoring layout (fixed-map-200-layout-v1)
generated/fixed-map-200/fixed-map-200-fm26/
  manifest.json           one MOD 3.0 package; imports derived from what the maps reference
  maps/fm26-NN.json       fixed-tile dense-v1 resources
  visuals/scenes.json     ten local visual scenes (lighting, fog, grading, Core style)
reports/fixed-map-200/fm26/   evidence and the Gate report
~~~

## Commands

~~~text
node tools/fixed-map-200/fm26/build-fm26.mjs            # regenerate layouts and the package
node tools/fixed-map-200/fm26/build-fm26.mjs --check    # fail if anything is stale
FM26_VERBOSE=1 FM26_ONLY=fm26-07 node tools/fixed-map-200/fm26/build-fm26.mjs   # one map, with placement diagnostics
node tools/fixed-map-200/fm26/preview-fm26.mjs fm26-07 out.png 14                # quick atlas preview of a layout
node --test tests/fixed-map-200-fm26.test.mjs           # Mechanical QA M01-M10 and Pack QA P01-P08 inputs
node tools/fixed-map-200/fm26/capture-fm26-evidence.mjs # browser evidence (see the script header)
~~~

## Boundary

Content only. No Core, renderer, WorldGen, WorldMap, save/load, schema, global catalog, selection UI or other pack is touched. The build reuses the FM-04..06 compiler, painter and QA tools read-only. Shared atlases are referenced by the package manifest, never copied. Registration in the global catalog belongs to FM-30.
