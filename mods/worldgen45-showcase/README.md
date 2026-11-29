# WorldGen 4.5 Gate N showcase pack

This is the declarative Gate N showcase pack. It contains 17 local `worldGeography` roots (including a Fixed/Chunked parity pair), 16 Biome Architecture strategies, 12 Macro Landmass shapes, the formal ten-field environmental dependency DAG, K1/K2 network declarations, and 16 ecotone profiles.

The pack imports host-owned definitions from:

- `worldgen-research-algorithms` for all 80 canonical algorithm kernels, 10 deterministic presets, and all 53 existing typed pipelines;
- `worldgen-biomes` for existing world architectures, generator identities, and the nine existing visual scenes.

No executable algorithm, arbitrary JavaScript, image, shader, gameplay script, or new visual asset is included. The host owns execution. The visual binding path is `biome -> worldgen-biomes visualScene -> yu-standard-tiles materialSet`.

The companion files under `catalog/` are Gate N audit fixtures, not new MOD 3 resource types:

- `gate-n-showcases.json` records each showcase purpose, selected resources, strategy parameters, biome bindings, seed behavior, and distinguishing property;
- `research-algorithm-history.json` records the reused Gate F identities and provenance;
- `research-same-seed-grid.json` records fixed seed/bounds/context comparisons and audited output hashes.

Build and audit from the repository root:

```text
npm run worldgen45:showcase:build
npm run worldgen45:test:gate-n
npm run worldgen45:audit:gate-n
```

The showcase pack is frozen for the completed WorldGen 4.5 release. Gate P
and Gate Q evidence is recorded in
`reports/worldgen45/final-release-report.json` and
`reports/worldgen45/gate-q-closure.json`.
