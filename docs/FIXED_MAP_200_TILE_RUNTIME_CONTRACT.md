# Fixed Map 200 — Fixed-tile Runtime Contract v1.0

**FM-04: CONTRACT v1.0 FROZEN (2026-09-27).** **Implementation: FM-05 COMPLETE / CLOSED. FM-07 production certification: BLOCKED (2026-10-04).**
This is a MOD 3.0 resource kind, not RPG Maker MZ file-format compatibility. FM-05 implements the discriminator and retains the normative legacy fixed-image path. FM-07's desktop capacity/regression evidence does not certify physical Android or resolve its process-memory threshold failure. No v1 invariant, schema, dimension or size cap is changed by this status update. **Amendment A1 (2026-10-18, user-approved, additive): optional authored `spawn` — see section 5.** Related: FIXED_MAP_200_MASTER_PLAN.md, FM-04_FEASIBILITY_AUDIT.md, FIXED_MAP_200_QA_CONTRACT.md and FM-07_CAPACITY_ANDROID_CERTIFICATION.md.

## 1. Shipping boundary and actual resource shape

One authored map is one JSON at maps/<id>.json. Manifest content.fixedMaps is an explicit array of those paths; exports.fixedMap lists their local IDs. Exactly 10 authored maps per production pack, 20 independent packs, no generated per-map base / foreground / collision image required. FM-04's complete, **non-shipping** 8x8 resource and manifest are under examples/fixed-map-200-fm04-nonshipping/. They use real Core asset IDs. FM-05 verifies their loadability; the historical FM-04 rejection evidence predates that implementation.

Allowed fixed-tile resource fields: id, name, description, tags, the existing semantic metadata fields, kind, space, tileMap, visualScene, audioScene. The kind must be fixed-tile; space must have mode=fixed, width and height. imageMap, standalone collision, biomeTable, atmosphere, ambientCycle and unrecognized fields are forbidden on fixed-tile v1. They remain supported on fixed-image exactly as before. Local visualScene/audioScene references and their optional external qualified form follow existing MOD 3.0 declaration and dependency rules.

The tileMap object requires exactly format, bindings, terrain, floor, wall, object, decoration. format must equal dense-v1. All five arrays are flat, row-major integer arrays of exactly width*height values: index=y*width+x and origin (0,0) at top-left. terrain 1=floor and 2=wall; value 0 is reserved, **rejected in v1** to avoid silently appearing as an invented wall. Each cell has one and only one terrain class. On terrain=1: floor is a declared binding index 1 or greater, wall=0. On terrain=2: wall is a declared binding index 1 or greater, floor=object=decoration=0. An object or decoration is anchored only on a floor cell; object=0 and decoration=0 mean absent. All five arrays are required even if no objects or decorations exist.

Binding tables are required arrays under bindings.floor / wall / object / decoration. All four reserve index 0 as literal null and prohibit a non-null entry there; every other referenced index must point at an existing entry of the matching kind. Capacity, **including index 0**, is floor 256, wall 256, object 512, decoration 512. No negative/fractional/string/NaN/Infinity indices; no sparse holes or unused non-null bindings; no duplicate semantic binding definitions. FM-05 may canonicalize equal bindings deterministically but must never reinterpret index 0 as terrain. The current MapFragment allows floor/wall binding index 0 in other modes; this stricter reservation is scoped only to the new authored fixed-tile input.

A floor/wall entry is either { asset: fully-qualified-core-id, appearance?: ... } or { materialSet: fully-qualified-pack:id, material: local-material-id, appearance?: ... }. The two forms are mutually exclusive. Every object entry has a real Core object asset, mandatory collision=blocking|passable, optional orientation=0|90|180|270 and supported appearance/attachments. A decoration entry has a real Core decoration asset plus optional appearance; collision is forbidden. For the first version, **external arbitrary objectSet / decorationSet entries cannot be placed by ID**: the current binding normalizer only supports Core objects/decorations. Optional external visualScene-based effects do not count as deterministic placed external objects. Broader placed-asset support requires a separate tested contract amendment, not a silent generic-ref assumption.

Every supplied binding field is allow-listed, and appearance/attachments are validated with the existing Core normalizers (valid asset state, orientation, palette, up to four unique compatible attachment slots; no recursive attachments). For object collision, the declared value must match the current asset recommendedCollision. Overrides are not part of v1; a request for one must reopen a separate, explicit contract revision. Attachments follow current Core slot compatibility, not arbitrary per-cell layered decoration.

## 2. Terrain, collision, footprints, border and render ordering

The **single authored source of collision truth** is terrain plus the explicit object binding collision. The compiler translates terrain into floorMask/wallMask and index arrays; derives objectCollisionMask via the Core asset's footprint and rotated orientation; and does not accept another authored collision grid. Decoration is non-colliding. All objects, including passable ones, reserve their full rotated footprint for placement-overlap validation; objects may not overlap other objects, a wall, the outer border or the map exterior. A decoration anchor may not land inside any object's reserved footprint; use a supported object attachment where intended. For multi-cell objects v1 supports orientation 0 only until a separate rotation/pivot visual proof is added in FM-05; 1x1 objects support the four existing orientations.

All outermost cells MUST explicitly declare terrain=2 and a valid wall binding. No object or decoration or spawn/exit is allowed there. The existing FixedWorldMap(forceBorder=true) stays enabled as a defensive invariant, never as a silent repair of invalid authoring data. Border openings / portals traversed through the literal outermost wall are not a v1 capability; put the transition trigger on an interior walkable tile. A solid interior wall cannot contain an object or fixed decoration.

The collision-masked floor under a blocking object **must still render as floor**. Terrain appearance is chosen from floor/wall masks or an equivalent explicit terrain semantic, never from collisionAt alone; the latter includes object blocking. The existing VisualResourceResolver and main draw path currently branch on collision and must be corrected or provided an explicit terrain-kind override in FM-05. Equally, a multi-cell object's visible sprite/occlusion needs to correspond to its declared footprint: a one-tile-sized sprite with a 3x3 collision mask is not accepted as a proven landmark rendering. The exact static/dynamic cache representation is FM-05 implementation detail, but render completeness, offscreen-anchor visibility, draw order and mutation invalidation are mandatory tests.

Base terrain is the normal tile/material rendering path; fixed-image is selected only when definition.kind is fixed-image. Placed Core decorations and objects use the existing semantic resolver and normal cache, with explicit deterministic anchor locations. v1 does not introduce a general foreground cell layer, per-cell stacking, region PNG, arbitrary custom raster placement or local scripts. Existing visualScene foreground/effects may be used where their current schema legitimately allows it; they do not rewrite authored tile arrays. A production map needing unsupported layering cannot be waved through with an invisible fixed-image fallback.

## 3. Reference policy, sizes and lifecycle

Core asset IDs are allowed directly. A non-Core floor/wall materialSet must be fully qualified and resolved to an actual, enabled, exported dependency or owned local resource. FM-05 must traverse bindings as declared resource references; the FM-04 audit found that the then-current dependency resolver did not inspect new tileMap bindings, and FM-05 implements that traversal. Missing required pack, unavailable export, wrong material kind, unknown Core ID and unloaded atlas must have distinguishable diagnostics. A semantic Standard Tile fallback can be useful in headless tests but is **not proof that the real atlas rendered**. The canonical Standard set is yu-standard-tiles:standard-materials; actual packaged art/dependency is checked in FM-05 and FM-07. Never duplicate shared atlases into all 20 packs.

Both profiles retain their current dimension limits (normal: width/height <=512; large: <=1024 and subject to the existing large-pack opt-in and device check). Additionally, fixed-tile v1 limits area to **65,536 cells in either profile** because assertSafeDeclarative currently restricts any individual array to that many elements. Profile does not waive the area cap. Each JSON file must obey the current 2 MiB JSON limit, per-pack archive limits (normal compressed/uncompressed 64/128 MiB; large 192/384 MiB), max 2,048 archive entries and existing normalized safe maps/ paths. Reject overflow before allocation; no coercion, partial truncation or automatic clipping. FM-07 may measure and propose an amended area cap, never silently increase it.

Validation is performed before heavy fragment allocation. Define and inspect all fixed-map resources during pack inspection, but do not eagerly materialize all 200 MapFragments or keep an unbounded decoded-world cache. Only materialize the selected map or a bounded explicitly justified cache. Stable pack:local map IDs and existing fixed-map catalog/Save/Load and resolved MOD-set identity are preserved. The current fixed-image compiler and renderer remain a distinct, unchanged kind-specific path. The existence of a new kind must not change world-generator and legacy fragment semantics.

The MOD 3.0 api=3.0 and kind=map-visual manifest remain. The fixed-tile kind is the compatibility discriminator; a separate feature flag is not necessary for the FM-04 contract. The precise minimumRuntime release version is assigned when FM-05 produces a shipping runtime; do not label today's 4.0.0/4.5.0 implementation as already supporting fixed-tile. The FM-04 fixture omits minimumRuntime for that reason and is marked non-shipping.

## 4. FM-04 proven design versus FM-05 required implementation

**FM-04 static proof:** the Core test/catalog identifies core:floor-checker, core:wall-polygon-wall, core:obstacle-baobab-tree (3x3), core:decor-flower. The proposed 8x8 resource anchors the tree at (2,2), a flower at (5,3), and has explicit walls at all 28 perimeter cells. Nine interior footprint cells block traversal, leaving 27 mutually reachable interior floor cells; (1,1) can reach (6,6). This proves input expressibility and a coherent footprint/collision/route **on paper and by standalone fixture arithmetic**, not today's manifest load or Android rendering.

FM-05 must implement these non-negotiable acceptance rows before claiming runtime PASS:

| ID | Positive or negative evidence |
| --- | --- |
| V01 | The non-shipping FM-04 fixture loads after FM-05, all four real Core IDs resolve, stable qualified fixed-map ID registered. |
| V02 | Two compiles of identical input yield identical fragment hash, collision and draw record ordering. |
| V03 | All 28 outer cells stay solid; 9 footprint cells block; 27 remaining interior cells are mutually traversable. |
| V04 | Core terrain/object/decor appear at intended coordinates; blocking tree sits on floor, not a substituted wall. |
| V05 | 3x3 draw footprint matches occupancy including crossing the 8x8 static render-cache chunk boundary and screen edge. |
| V06 | Modified/removed objects or decorations invalidate the right caches without rebuilding unrelated world regions. |
| V07 | Packed, installed and bundled asset transport resolve the same qualified references; missing atlas is diagnosed, not called a rendered PASS. |
| V08 | Valid exported external floor/wall materialSet loads; undeclared, missing, wrong-kind and unexported references each reject. |
| V09 | Legacy fixed-image package still compiles and renders, including foreground and regionMap; legacy save restores. |
| V10 | New fixed-tile pack selection and Save/Load restore the same map and effects without an image renderer. |
| N01 | Missing/unknown kind; mixed imageMap/tileMap; unknown field; forbidden region/extra-layer fields reject. |
| N02 | Width/height/area above limits; zero or noninteger dimensions; wrong array lengths; >2 MiB JSON reject. |
| N03 | Index 0 used for active terrain; missing binding; negative/fractional/string/overflow index; wrong Core kind reject. |
| N04 | Terrain 0; floor+wall conflict; object/decor on wall; authored border opening; missing border wall reject. |
| N05 | Object footprint out of bounds, on wall, across border, overlapping even passable object, or overlapped by decoration rejects. |
| N06 | Incorrect recommendedCollision, unsupported multi-cell rotation, illegal attachment/appearance and unsafe paths reject. |
| N07 | Pack export duplicate, duplicate qualified ID, undeclared external material set, dependency cycle and unsupported large profile reject. |
| P01 | Peak fragment residency and input-size rejection are bounded; no eager materialization of all 200 worlds. |
| P02 | Normal renderer cache/visual asset availability on Windows and Android is measured separately at FM-07, not inferred from headless PASS. |

**Stop rule:** an impossible requirement or newly exposed Core bug belongs to FM-05 or a named separate Core gate. Do not silently weaken v1, alter Legacy behavior or unfreeze Production (FM-10..29); FM-07 completion remains the sole Production unlock.

## 5. Amendment A1 (v1.1, additive): authored `spawn`

**Status.** Approved by the user as a limited, backward-compatible exception to the v1.0 freeze (2026-10-18, FM-16 content remediation). It adds one optional top-level field to the fixed-tile resource. Every v1.0 field, the dense-v1 tileMap, binding semantics, size caps, render path, MOD API and resource identity are unchanged. The v1.0 text and the FM-04 / FM-07 evidence records above are left as written; this section is appended, not substituted.

**Why.** Gameplay started every fixed map at the floor cell nearest the map centre. For an authored map that is rarely the designed entrance, so entrance-to-landmark journeys, reveals and approach routes could not be experienced.

**Resource shape.**

~~~json
"spawn": { "x": 18, "y": 52 }
~~~

- `spawn` is optional and top-level on a `fixed-tile` resource. It is forbidden on `fixed-image` and on every other resource kind.
- The object has exactly `x` and `y`: safe integers, top-left origin, cell coordinates in the same row-major space as `tileMap` (not pixels, not floats). The player stands at the cell centre, `(x + 0.5, y + 0.5)`.
- Rejected, always with an explicit error and never repaired or moved to another cell: fractional, string, boolean, `NaN` / `Infinity`, null, array, unknown fields, missing `x` or `y`, a cell outside `space`, a cell on the outer border ring, a cell whose terrain is wall, a cell inside the footprint of a **blocking** object (every footprint cell, not only the anchor) and a cell that is not part of the map's largest explorable region (the region the runtime counts as accessible).
- A decoration cell and a passable object cell are legal spawns.
- Absent `spawn`: unchanged v1.0 behaviour. Gameplay keeps the floor nearest the map centre. There is no auto-derived, hard-coded or per-content-id spawn.

**Enforcement is layered and consistent.**

| Layer | Rule |
|---|---|
| JSON Schema `schemas/mod3/resources.schema.json` | `fixedMap` is now `fixed-image` or `fixed-tile` (`kind` discriminates); `spawn` is a closed `{x, y}` of integers >= 1; fixed-tile is described with a closed tileMap (previously the schema described only fixed-image). Cross-field rules that JSON Schema cannot express are enforced below. |
| `validateResource3` | closed key set, integer range inside the outer wall, floor terrain; `fixed-image` with `spawn` is rejected |
| `compileFixedTileDescriptor` | blocking-footprint and main-region connectivity; `descriptor.spawn` is `null` when absent. Runs at package inspection, so a bad pack cannot be installed. |
| `Mod3Runtime.createFixedWorld` / `createGameplayWorld` | returns `authoredSpawn: { cellX, cellY }` (or `null`); with `validate: true` it must be in the accessible region |
| `createFloor` in `src/main.js` | uses `map.authoredSpawn` when present and throws if the generated grid has a wall there. The explorable region, accessible mask, discovered mask, enemy placement, stairs, camera, Flow Field and minimap are all derived from that start cell, exactly as they were from the centre cell. |

**Unchanged by design.** Floor generation stays a pure function of (map, seed); `spawn` does not depend on the seed. Save / Continue stores generation identity and seed and regenerates the floor, so a restored floor starts at the same authored cell as a new run; no new save field exists and old saves are read exactly as before. Stairs remain the farthest accessible cell from the start. Enemies still avoid the 6-tile start radius.

**Authoring.** Layout sources (`fixed-map-200-layout-v1`) accept an optional top-level `spawn: { x, y }`, copied verbatim by `layout-compiler.mjs`; the FM-16 design kit derives it from `review.anchors.entry` so the review anchor and the real start cannot disagree. Tests: `tests/fixed-tile-spawn.test.mjs`.
