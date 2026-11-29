# FM-07 capacity fixture (NON-SHIPPING)

Ten deterministic identity clones of the committed FM-06 maps: S4/M3/L3.
No new production content, canonical authoring IDs, registry entries or bundled
index changes. `clones.json` records origin and exact source hash. All terrain,
bindings, objects, decorations and authored lights remain unchanged. Shared
assets use real production dependencies and built-in Core Visual references.

Build: `node tools/fixed-map-200/fm07-fixture.mjs`; check with `--check`.
Measure actual STORE ZIPs and extracted logical bytes:
`node tools/fixed-map-200/measure-fm07-capacity.mjs`.
Archives are staged under ignored `dist/fm07-capacity/`; evidence is under
`reports/fixed-map-200/evidence/FM-07/`. STORE is an actual conservative ZIP,
not a claim about a DEFLATE distribution. Nothing here ships or unlocks production.
