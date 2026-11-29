// Prevents additional console window on Windows in release, DO NOT REMOVE!!
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
  #[cfg(all(any(unix, windows), not(any(target_os = "android", target_os = "ios"))))]
  if std::env::args().nth(1).as_deref() == Some("--yu-music-file-worker") {
    yu_sokai_action_lib::run_music_file_worker();
    return;
  }
  yu_sokai_action_lib::run();
}
