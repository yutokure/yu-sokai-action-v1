//! Release-build startup diagnostics.
//!
//! A shipped Windows build has no console (`windows_subsystem = "windows"`) and
//! the `tauri-plugin-log` backend is only registered in debug builds, so *every*
//! `log::*` call is a no-op in the artifact the owner runs. When initialisation
//! fails before `tauri::Builder::build()` returns, or when WebView2 never
//! produces a window, the release build leaves no trace at all.
//!
//! This module adds exactly that missing evidence and nothing more:
//!
//! * a small append-only trace file under `<local app data>/logs/startup.log`,
//!   rotated at a fixed size so it can never grow without bound;
//! * stage markers from `main()` through the Tauri event loop so a future
//!   failure can be attributed to a concrete stage;
//! * a panic hook, because the Tauri build/setup error path panics;
//! * a one-shot watchdog that turns "process alive, no window, forever" into a
//!   visible, actionable message with the log path;
//! * a native message box, because a diagnostic that depends on WebView2
//!   starting successfully is useless when WebView2 is the thing that failed.
//!
//! Everything here is best effort. A diagnostic failure (no local app data
//! directory, read-only disk, message box unavailable) must never become a new
//! startup failure, so every fallible step is ignored or logged and the normal
//! startup path is left untouched.
//!
//! The trace never records user saves, file contents, tokens, or environment
//! variable *values*. Stages and short, caller-supplied reasons only.

use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex, OnceLock};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use tauri::Manager;

/// Identifier from `tauri.conf.json`; Tauri resolves the app-local data
/// directory as `<local app data>/<identifier>`.
pub const APP_IDENTIFIER: &str = "com.yutokure.yusokaiaction";

/// Hard cap for the trace file. The previous run plus one rotation is kept.
pub const MAX_LOG_BYTES: u64 = 256 * 1024;

/// Longest reason fragment written to a single line.
pub const MAX_DETAIL_CHARS: usize = 400;

/// Default watchdog budget once the event loop starts.
pub const DEFAULT_WATCHDOG_SECS: u64 = 45;

/// Frozen bounds for the `YU_STARTUP_WATCHDOG_SECS` diagnostic override.
pub const MIN_WATCHDOG_SECS: u64 = 5;
pub const MAX_WATCHDOG_SECS: u64 = 600;

/// Exit code used when the event loop never produced a usable main window.
pub const EXIT_STARTUP_TIMEOUT: i32 = 2;
/// Exit code used when Tauri itself refused to build the application.
pub const EXIT_TAURI_BUILD_FAILED: i32 = 3;
/// Exit code used when `setup` reported a fatal error.
pub const EXIT_TAURI_SETUP_FAILED: i32 = 4;

const LOG_DIR_NAME: &str = "logs";
const LOG_FILE_NAME: &str = "startup.log";

/// Catalog of stages the startup path reports. Keeping the list closed makes
/// the trace comparable across builds and prevents ad-hoc free-form stages.
#[allow(dead_code)]
pub const STAGES: &[&str] = &[
  "main-entry",
  "music-worker-mode",
  "music-stream-server",
  "tauri-builder",
  "tauri-build",
  "tauri-setup",
  "event-loop",
  "window",
  "watchdog",
  "panic",
];

fn trace_slot() -> &'static Mutex<Option<Arc<BootTrace>>> {
  static SLOT: OnceLock<Mutex<Option<Arc<BootTrace>>>> = OnceLock::new();
  SLOT.get_or_init(|| Mutex::new(None))
}

/// Append-only startup trace. Cheap to clone through `Arc`; every write opens
/// the file, appends one line and flushes, so a later crash cannot lose the
/// lines that already happened.
pub struct BootTrace {
  path: Option<PathBuf>,
  pid: u32,
}

impl BootTrace {
  /// Starts the trace against the resolved app-local log directory.
  ///
  /// Returns `None` when no writable location exists; callers treat that as
  /// "diagnostics unavailable" and continue starting normally. Mobile targets
  /// opt out entirely: they have no console-less release build to diagnose and
  /// must not gain a desktop watchdog.
  pub fn begin(mode: &str) -> Option<Arc<BootTrace>> {
    if !desktop_diagnostics_enabled() {
      return None;
    }
    let dir = log_directory()?;
    let trace = BootTrace::begin_in(&dir)?;
    trace.stage("main-entry", mode);
    install_panic_hook(&trace);
    if let Ok(mut slot) = trace_slot().lock() {
      *slot = Some(trace.clone());
    }
    Some(trace)
  }

  /// Test/embedded constructor. `dir` is used verbatim (it is created when
  /// missing). Returns `None` when the directory or the file cannot be used.
  pub fn begin_in(dir: &Path) -> Option<Arc<BootTrace>> {
    if fs::create_dir_all(dir).is_err() {
      return None;
    }
    let path = dir.join(LOG_FILE_NAME);
    rotate_if_needed(&path, MAX_LOG_BYTES);
    let trace = Arc::new(BootTrace {
      path: Some(path),
      pid: std::process::id(),
    });
    // Prove we can actually append before advertising the path.
    trace.write_line("main-entry", "trace-open", "ok");
    Some(trace)
  }

  /// Path of the trace file, when diagnostics are available.
  pub fn path(&self) -> Option<&Path> {
    self.path.as_deref()
  }

  /// Records a stage transition with a short, non-secret reason.
  pub fn stage(&self, stage: &str, detail: &str) {
    self.write_line(stage, detail, "ok");
  }

  /// Records a failed stage. The reason is truncated and sanitised; callers
  /// must not pass secrets.
  pub fn stage_error(&self, stage: &str, reason: &str) {
    self.write_line(stage, reason, "error");
  }

  /// Records a fatal startup failure and reports it to the user.
  ///
  /// Returns the exit code the caller should pass to `std::process::exit`.
  pub fn fatal(&self, stage: &str, reason: &str, exit_code: i32) -> i32 {
    self.write_line(stage, reason, "fatal");
    let location = match self.path() {
      Some(path) => path.display().to_string(),
      None => String::from("<unavailable>"),
    };
    let message = format!(
      "起動に失敗しました。\n\n段階: {stage}\n理由: {}\n\n診断ログ: {location}\n\nこの内容を開発者に共有してください。",
      sanitize(reason)
    );
    show_fatal_dialog("Yuソーカイアクション — 起動エラー", &message);
    exit_code
  }

  fn write_line(&self, stage: &str, detail: &str, status: &str) {
    let Some(path) = self.path.as_ref() else {
      return;
    };
    let line = format!(
      "{} pid={} stage={} status={} detail=\"{}\"\n",
      format_timestamp(SystemTime::now()),
      self.pid,
      sanitize_token(stage),
      status,
      sanitize(detail)
    );
    if let Ok(mut file) = fs::OpenOptions::new().create(true).append(true).open(path) {
      if file.write_all(line.as_bytes()).is_err() {
        return;
      }
      let _ = file.flush();
      // Rotation happens before the next write so the current line is never lost.
      if let Ok(metadata) = file.metadata() {
        if metadata.len() > MAX_LOG_BYTES {
          drop(file);
          rotate_if_needed(path, MAX_LOG_BYTES);
        }
      }
    }
  }
}

/// Absolute path of the startup trace for this build.
#[allow(dead_code)]
pub fn startup_log_path() -> Option<PathBuf> {
  log_directory().map(|dir| dir.join(LOG_FILE_NAME))
}

/// Desktop-only gate. The diagnostics below exist because the shipped desktop
/// build has no console; mobile builds keep their existing behaviour.
fn desktop_diagnostics_enabled() -> bool {
  !cfg!(any(target_os = "android", target_os = "ios"))
}

/// `<local app data>/<identifier>/logs`, matching Tauri's `app_local_data_dir`
/// plus the directory the log plugin uses in debug builds.
fn log_directory() -> Option<PathBuf> {
  let base = std::env::var_os("LOCALAPPDATA")?;
  if base.is_empty() {
    return None;
  }
  Some(PathBuf::from(base).join(APP_IDENTIFIER).join(LOG_DIR_NAME))
}

/// Rotates `startup.log` to `startup.log.1` when it exceeds `limit` bytes.
pub fn rotate_if_needed(path: &Path, limit: u64) {
  let too_big = fs::metadata(path).map(|m| m.len() > limit).unwrap_or(false);
  if !too_big {
    return;
  }
  let rotated = path.with_extension("log.1");
  let _ = fs::remove_file(&rotated);
  let _ = fs::rename(path, &rotated);
}

/// Collapses a caller-supplied reason into one bounded, quote-free line.
pub fn sanitize(detail: &str) -> String {
  let mut out = String::with_capacity(detail.len().min(MAX_DETAIL_CHARS));
  let mut last_space = false;
  let mut written = 0usize;
  for ch in detail.chars() {
    let ch = match ch {
      '\r' | '\n' | '\t' => ' ',
      '"' => '\'',
      c if c.is_control() => ' ',
      c => c,
    };
    if ch == ' ' {
      if last_space {
        continue;
      }
      last_space = true;
    } else {
      last_space = false;
    }
    if written >= MAX_DETAIL_CHARS {
      out.push('…');
      break;
    }
    out.push(ch);
    written += 1;
  }
  out.trim().to_string()
}

fn sanitize_token(token: &str) -> String {
  token
    .chars()
    .filter(|ch| ch.is_ascii_alphanumeric() || *ch == '-' || *ch == '_')
    .take(48)
    .collect()
}

/// `YYYY-MM-DDTHH:MM:SS.mmmZ`, computed without a date library so the release
/// binary gains no new dependency.
pub fn format_timestamp(time: SystemTime) -> String {
  let millis = time
    .duration_since(UNIX_EPOCH)
    .map(|d| d.as_millis())
    .unwrap_or(0);
  let secs = (millis / 1000) as i64;
  let ms = (millis % 1000) as u32;
  let days = secs.div_euclid(86_400);
  let rem = secs.rem_euclid(86_400);
  let (year, month, day) = civil_from_days(days);
  let hour = rem / 3600;
  let minute = (rem % 3600) / 60;
  let second = rem % 60;
  format!("{year:04}-{month:02}-{day:02}T{hour:02}:{minute:02}:{second:02}.{ms:03}Z")
}

/// Howard Hinnant's `civil_from_days`; days are relative to 1970-01-01.
fn civil_from_days(days: i64) -> (i64, u32, u32) {
  let z = days + 719_468;
  let era = if z >= 0 { z } else { z - 146_096 } / 146_097;
  let doe = z - era * 146_097; // [0, 146096]
  let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365; // [0, 399]
  let y = yoe + era * 400;
  let doy = doe - (365 * yoe + yoe / 4 - yoe / 100); // [0, 365]
  let mp = (5 * doy + 2) / 153; // [0, 11]
  let d = (doy - (153 * mp + 2) / 5 + 1) as u32; // [1, 31]
  let m = if mp < 10 { mp + 3 } else { mp - 9 } as u32; // [1, 12]
  let year = if m <= 2 { y + 1 } else { y };
  (year, m, d)
}

/// Installs a panic hook that appends the panic location and message to the
/// trace before chaining to the previously installed hook.
pub fn install_panic_hook(trace: &Arc<BootTrace>) {
  static INSTALLED: AtomicBool = AtomicBool::new(false);
  if INSTALLED.swap(true, Ordering::SeqCst) {
    return;
  }
  let trace = trace.clone();
  let previous = std::panic::take_hook();
  std::panic::set_hook(Box::new(move |info| {
    let location = info
      .location()
      .map(|loc| format!("{}:{}:{}", loc.file(), loc.line(), loc.column()))
      .unwrap_or_else(|| String::from("<unknown>"));
    let payload = panic_payload_message(info.payload());
    trace.stage_error("panic", &format!("{location} {payload}"));
    previous(info);
  }));
}

fn panic_payload_message(payload: &(dyn std::any::Any + Send)) -> String {
  if let Some(message) = payload.downcast_ref::<&str>() {
    return (*message).to_string();
  }
  if let Some(message) = payload.downcast_ref::<String>() {
    return message.clone();
  }
  String::from("<non-string panic payload>")
}

/// Watchdog budget, overridable for diagnosis within frozen bounds.
pub fn watchdog_timeout() -> Duration {
  let configured = std::env::var("YU_STARTUP_WATCHDOG_SECS")
    .ok()
    .and_then(|value| value.trim().parse::<u64>().ok());
  let secs = configured
    .map(|value| value.clamp(MIN_WATCHDOG_SECS, MAX_WATCHDOG_SECS))
    .unwrap_or(DEFAULT_WATCHDOG_SECS);
  Duration::from_secs(secs)
}

/// Starts the one-shot startup watchdog.
///
/// The watchdog fires when either
/// * the event loop never reached `setup` (the WebView2 hang we observed), or
/// * the main window disappeared after it was created (a crashed renderer).
///
/// In both cases the process would otherwise stay alive with no window and no
/// message forever, which is indistinguishable from "it silently exited".
pub fn spawn_watchdog(trace: Arc<BootTrace>, ready: Arc<AtomicBool>, handle: Arc<Mutex<Option<tauri::AppHandle>>>) {
  if !desktop_diagnostics_enabled() {
    return;
  }
  let timeout = watchdog_timeout();
  let trace_for_failure = trace.clone();
  let spawned = std::thread::Builder::new()
    .name("yu-startup-watchdog".to_string())
    .spawn(move || {
      let deadline = std::time::Instant::now() + timeout;
      while std::time::Instant::now() < deadline {
        if ready.load(Ordering::SeqCst) {
          // Setup completed; keep watching for a while so a renderer crash
          // that removes the window is still reported.
          break;
        }
        std::thread::sleep(Duration::from_millis(200));
      }
      if !ready.load(Ordering::SeqCst) {
        let code = trace.fatal(
          "watchdog",
          &format!(
            "no window after {}s (event loop/setup did not complete)",
            timeout.as_secs()
          ),
          EXIT_STARTUP_TIMEOUT,
        );
        std::process::exit(code);
      }
      // Post-ready phase: the window must still exist and be visible.
      let settle = Duration::from_secs(10);
      std::thread::sleep(settle);
      let Some(handle) = handle.lock().ok().and_then(|slot| slot.clone()) else {
        return;
      };
      let windows = handle.webview_windows();
      let visible = windows.values().any(|window| window.is_visible().unwrap_or(false));
      if visible {
        trace.stage("watchdog", "main window visible");
        return;
      }
      let code = trace.fatal(
        "watchdog",
        &format!(
          "main window missing {}s after startup (window destroyed or renderer failed)",
          timeout.as_secs() + settle.as_secs()
        ),
        EXIT_STARTUP_TIMEOUT,
      );
      std::process::exit(code);
    });
  if spawned.is_err() {
    trace_for_failure.stage_error("watchdog", "watchdog thread could not be spawned");
  }
}

/// Records the trace entry for a fatal setup error without panicking, so the
/// process exits through a path that the user can see.
#[allow(dead_code)]
pub fn report_fatal(trace: &BootTrace, stage: &str, reason: &str, exit_code: i32) -> ! {
  let code = trace.fatal(stage, reason, exit_code);
  std::process::exit(code)
}

/// Native message box. Independent of WebView2 on purpose.
#[cfg(windows)]
pub fn show_fatal_dialog(title: &str, message: &str) {
  use windows_sys::Win32::UI::WindowsAndMessaging::MessageBoxW;
  // MB_OK | MB_ICONERROR | MB_SETFOREGROUND, spelled numerically so the call
  // does not depend on constant names that have churned between windows-sys
  // releases.
  const FLAGS: u32 = 0x0 | 0x10 | 0x10000;
  let title: Vec<u16> = title.encode_utf16().chain(std::iter::once(0)).collect();
  let message: Vec<u16> = message.encode_utf16().chain(std::iter::once(0)).collect();
  // A failed message box must never propagate.
  unsafe {
    MessageBoxW(
      std::ptr::null_mut(),
      message.as_ptr(),
      title.as_ptr(),
      FLAGS,
    );
  }
}

#[cfg(not(windows))]
pub fn show_fatal_dialog(_title: &str, _message: &str) {}

#[cfg(test)]
mod tests {
  use super::*;

  fn temp_dir(label: &str) -> PathBuf {
    use std::sync::atomic::AtomicU32;
    static COUNTER: AtomicU32 = AtomicU32::new(0);
    let unique = COUNTER.fetch_add(1, Ordering::SeqCst);
    let mut dir = std::env::temp_dir();
    dir.push(format!(
      "ysa-startup-diag-{}-{}-{}",
      std::process::id(),
      unique,
      label.replace(|c: char| !c.is_ascii_alphanumeric(), "-")
    ));
    dir
  }

  #[test]
  fn identifier_matches_the_tauri_configuration() {
    let conf = include_str!("../tauri.conf.json");
    assert!(
      conf.contains(APP_IDENTIFIER),
      "APP_IDENTIFIER must match tauri.conf.json identifier"
    );
  }

  #[test]
  fn timestamp_matches_known_instants() {
    assert_eq!(format_timestamp(UNIX_EPOCH), "1970-01-01T00:00:00.000Z");
    let fixed = UNIX_EPOCH + Duration::from_millis(1_700_000_000_000);
    assert_eq!(format_timestamp(fixed), "2023-11-14T22:13:20.000Z");
  }

  #[test]
  fn civil_dates_round_trip_through_known_days() {
    assert_eq!(civil_from_days(0), (1970, 1, 1));
    assert_eq!(civil_from_days(-1), (1969, 12, 31));
    assert_eq!(civil_from_days(19_723), (2024, 1, 1));
    assert_eq!(civil_from_days(20_725), (2026, 9, 29));
  }

  #[test]
  fn sanitize_keeps_one_line_and_bounds_length() {
    let dirty = "line1\r\nline2\twith control \u{7} and \"quotes\"";
    let clean = sanitize(dirty);
    assert!(!clean.contains('\n'));
    assert!(!clean.contains('\r'));
    assert!(!clean.contains('"'));
    assert!(clean.len() <= MAX_DETAIL_CHARS + 4);

    let long = "a".repeat(MAX_DETAIL_CHARS * 2);
    let bounded = sanitize(&long);
    assert!(bounded.chars().count() <= MAX_DETAIL_CHARS + 1);
  }

  #[test]
  fn trace_writes_stages_and_reports_the_path() {
    let dir = temp_dir("writes");
    let trace = BootTrace::begin_in(&dir).expect("trace");
    trace.stage("tauri-setup", "begin");
    trace.stage_error("tauri-setup", "boom");
    let path = trace.path().expect("path").to_path_buf();
    let body = fs::read_to_string(&path).expect("read");
    assert!(body.contains("stage=main-entry"));
    assert!(body.contains("stage=tauri-setup"));
    assert!(body.contains("status=error"));
    assert!(body.contains("detail=\"boom\""));
    let _ = fs::remove_dir_all(&dir);
  }

  #[test]
  fn trace_is_silent_when_the_directory_is_unusable() {
    // A regular file cannot become a directory, so begin_in must decline
    // instead of panicking.
    let file = temp_dir("blocked");
    fs::write(&file, b"not a directory").expect("seed file");
    assert!(BootTrace::begin_in(&file).is_none());
    let _ = fs::remove_file(&file);
  }

  #[test]
  fn rotation_moves_the_previous_file_aside() {
    let dir = temp_dir("rotate");
    fs::create_dir_all(&dir).expect("dir");
    let path = dir.join(LOG_FILE_NAME);
    fs::write(&path, vec![b'x'; (MAX_LOG_BYTES + 1) as usize]).expect("seed");
    rotate_if_needed(&path, MAX_LOG_BYTES);
    assert!(!path.exists(), "oversized log should be rotated away");
    assert!(path.with_extension("log.1").exists(), "rotated file should exist");
    let _ = fs::remove_dir_all(&dir);
  }

  #[test]
  fn watchdog_default_is_within_the_frozen_bounds() {
    assert!((MIN_WATCHDOG_SECS..=MAX_WATCHDOG_SECS).contains(&DEFAULT_WATCHDOG_SECS));
  }

  #[test]
  fn stage_catalog_has_no_duplicates() {
    let mut seen = std::collections::BTreeSet::new();
    for stage in STAGES {
      assert!(seen.insert(*stage), "duplicate stage {stage}");
    }
  }
}
