# FM-18 — Modern Japan

This directory exclusively owns FM-18 authoring and its local build/QA harnesses.
The canonical names and IDs were checked at the initial baseline
`8c2cbf4ac9faef7cb53a66b8402d04b10ab48c0f` and rechecked unchanged after rebasing
onto main `cfe56ed6b2c0beb38d2c1eb9d0df925489b18756`. Shared tools are read-only.
The current FM-07P amendment permits content production; FM-07R release/device
certification remains open and is not claimed by this pack.

The pack follows a day through familiar Japanese places: the warm regional
station, a cool night crossing, domestic lanes, the shop arcade, a bright
convenience store, an open schoolyard, an indoor office garden, parallel subway
platforms, a shaded viaduct and dawn paddies. Buildings, signs, paving and light
carry the fiction; no new asset IDs, rendering layers or runtime semantics exist.

FM18-01 reuses the formal FM-06 station recipe without changing that source or
its historical slice. Its production manifest/tags and pack-level review context
are FM-18 owned. The other nine recipes are individually authored here. The
station's market/shrine are supporting town context; FM18-04 develops a long
commercial corridor as its primary place.

## Commands

From the repository root, with the existing `pngjs` dependency available:

```sh
node art/fixed-map-200/modern-japan/build.mjs
node art/fixed-map-200/modern-japan/build.mjs --check
node art/fixed-map-200/modern-japan/qa.mjs
node art/fixed-map-200/modern-japan/capture.mjs
```

Capture requires an existing Playwright installation and Chromium. Set
`FM18_PLAYWRIGHT` to its module URL if it is outside Node's search path and
`FULL_MAP_BROWSER` for a different browser executable. Python 3 standard library
is used only for deterministic DEFLATE archives and optional static serving.
No dependency/lockfile modification is needed. Production output is exactly
`generated/fixed-map-200/fixed-map-200-fm18/{manifest.json,maps/*,visuals/scenes.json}`.
The importable archive and evidence live in `reports/fixed-map-200/fm18/`.

At this baseline, `server.mjs` rejects stale shared runtime release metadata.
`FM18_DIAGNOSTIC_STATIC=1` explicitly selects a read-only Python static server
for content diagnosis. It does not repair the release, implement `/__runtime`,
replace assets, change game code, or establish standard startup success. Service
workers are blocked in that isolated browser context. All resulting screenshots
are labelled diagnostic desktop evidence. HTTP 404s and their URLs are preserved.

Keyboard traversal dispatches DOM key events to the normal game handlers and uses
the game's `advanceTime` simulation
hook, with normal collision, enemies removed and stairs disabled. Player/camera
positioning occurs before the smoke route or screenshots. There is no teleport
inside the smoke route. These checks establish content traversal, not elapsed
time, frame performance, combat, hardware or physical Android certification.

Review entry/exit anchors are authoring-only. The game retains its existing
centre-nearest-floor spawn behavior, which is checked independently. All maps'
spawn, review anchors and every passable cell share one component. The planned
entry/access/exit paths are at least two cells wide. No disconnected area is
silently repaired or removed to make QA pass.

The Standard Tiles library is the only external dependency, imported explicitly
as `yu-standard-tiles@^1.1.0`; its actual tested version is 1.1.0. Core procedural
assets are built in. Standard Tiles has a large media profile and still requires
the existing opt-in/device support when imported; the FM-18 content pack uses
normal profile. No shared atlas bytes are copied into this pack. No dedicated
audio scene is bound, consistent with the formal FM-06 station; the existing
game audio behavior remains in use. This is an explicit artistic/asset choice,
not a claim of new modern-Japan environmental audio.

No global catalog, selection UI or registry is edited. Importing the pack into
the existing MOD manager yields ten runtime catalog entries; final bundled
selection integration remains FM-30's responsibility.
