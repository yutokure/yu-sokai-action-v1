# Runtime update lifecycle

The web app installs each Service Worker generation into a cache named for its
runtime build ID. Installation verifies every app-shell response against the
generation's SHA-256 manifest. A partial or mixed deployment fails the new
worker's install and removes only its own cache.

A successfully installed worker waits while pages controlled by the active
worker remain open. The app keeps those pages on their cached HTML, JavaScript,
and verified resources. Its update notice asks users to close every game tab
and open the app again. Once the old controlled pages are gone, the browser's
normal Service Worker lifecycle activates the waiting generation; the worker
does not force activation or claim existing pages. The old generation cache
is removed during that normal activation.

## First update from an older release

This lifecycle cannot be applied retroactively to a Service Worker that was
already distributed. Until the newly deployed worker installs and takes over,
an older worker may still use its previous network-first navigation behavior
and may have cached files fetched during that transition. The new code cannot
change bytes already loaded into an open page or rewrite the old worker's
behavior. Users should close all existing game tabs and reopen the app after
the deployment so the browser can install the current worker. Once this worker
controls the app, a cache miss is served only when both the current server
build ID and the resource's generation hash match; otherwise the resource
request fails closed.

The repository's formal release build must run `runtime:audit` after the
selected Tauri frontend stages have been produced. Android-only audits ignore
leftover Windows frontend stages; `all` requires both platform stages.
