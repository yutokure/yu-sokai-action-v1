/**
 * Permanent developer console shortcut (Windows/macOS/Linux desktop build).
 *
 * The official release build enables Tauri's `devtools` feature, so the
 * inspector is always available. This module owns only the user gesture:
 *
 * - `Ctrl + Shift + I` asks the native side to open the inspector,
 * - nothing is opened on startup,
 * - the shortcut is installed only for a Tauri desktop scope,
 * - the browser build and Android install no listener at all,
 * - the gesture is consumed before the game's own key handler sees it, so
 *   `Ctrl+Shift+I` cannot leak into a gameplay shortcut (for example the
 *   mod-manager import picker bound to `I`),
 * - the event is not consumed for any other key combination, so normal
 *   gameplay keys keep their existing meaning.
 *
 * The shortcut handler carries no game state and no file access. The native
 * command takes no arguments.
 */

export const DEVELOPER_CONSOLE_COMMAND = "open_developer_console";

/** True only for the documented gesture (Shift+Ctrl+I). */
export function isDeveloperConsoleShortcut(event) {
  if (!event || event.defaultPrevented || event.repeat || event.isComposing) return false;
  if (event.altKey || event.metaKey) return false;
  if (!event.ctrlKey || !event.shiftKey) return false;
  const code = String(event.code || "");
  if (code) return code === "KeyI";
  return String(event.key || "").toLowerCase() === "i";
}

function tauriInvoke(scope) {
  const invoke = scope?.__TAURI__?.core?.invoke ?? scope?.__TAURI_INTERNALS__?.invoke;
  return typeof invoke === "function" ? invoke : null;
}

/**
 * Install the listener. Returns a disposer, or `null` when the scope is not a
 * Tauri desktop environment / does not expose IPC (browser and Android).
 */
export function installDeveloperConsoleShortcut({
  scope = globalThis,
  invoke = null,
  isDesktop = null,
  onError = null
} = {}) {
  if (typeof isDesktop === "function" && !isDesktop(scope)) return null;
  const nativeInvoke = typeof invoke === "function" ? invoke : tauriInvoke(scope);
  if (typeof nativeInvoke !== "function" || typeof scope?.addEventListener !== "function") return null;
  const handler = event => {
    if (!isDeveloperConsoleShortcut(event)) return;
    event.preventDefault();
    event.stopPropagation();
    Promise.resolve(nativeInvoke(DEVELOPER_CONSOLE_COMMAND, {})).catch(error => {
      try { onError?.(error); } catch { /* diagnostics cannot affect input */ }
    });
  };
  scope.addEventListener("keydown", handler, true);
  return () => scope.removeEventListener?.("keydown", handler, true);
}
