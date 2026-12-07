//! Permanent developer-console entry for the official release build.
//!
//! The game is open source and ships to players who report bugs, write MODs
//! and verify their own worlds. The Tauri `devtools` feature makes the
//! inspector available in a release build; this command only opens it when the
//! user presses the documented shortcut. It is never called on startup, does
//! not alter the CSP, the asset protocol scope or any IPC permission, and has
//! no effect on Android or on the browser build (the frontend never installs
//! the shortcut outside a desktop Tauri environment).
//!
//! The command takes no arguments, so a console action can never be used to
//! redirect the inspector, read a file or change application state.

use tauri::WebviewWindow;

/// Open the WebView inspector for the window that invoked the command.
///
/// Returns `true` when a desktop inspector was requested. On Android/iOS the
/// same call is a no-op in wry, so it reports `false` instead of pretending a
/// console was opened.
#[tauri::command]
pub fn open_developer_console(window: WebviewWindow) -> bool {
  #[cfg(desktop)]
  {
    window.open_devtools();
    true
  }
  #[cfg(not(desktop))]
  {
    let _ = window;
    false
  }
}
