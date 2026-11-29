# FM-04 non-shipping real-ID design fixture

This folder demonstrates the **frozen proposed v1 schema** and an 8x8 physical layout. It is intentionally not included in game-bundled resources or released packs. The currently shipped MOD 3.0 validation rejects kind=fixed-tile; **FM-05** is responsible for making it loadable.

- manifest.json: projected FM10 standalone MOD namespace and explicit per-map path.
- maps/fm10-01.json: existing Core floor, wall, 3x3 blocking object, fixed decoration.
- No generated PNG or independent collision map; collision is derived.
- The 28 border walls are authored explicitly; the 3x3 baobab starts at (2,2); the flower is at (5,3); passable (1,1) can reach (6,6).
- Existing 0-resource example examples/fixed-map-200-pack-template remains a valid **historical fixed-image-era skeleton**, not a fixed-tile loader proof.
- Node proof source: tests/fixed-map-200-fm04-feasibility.test.mjs. The smoke test never passes this file to the old loader.
