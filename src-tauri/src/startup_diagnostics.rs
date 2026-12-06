//! Release-build startup diagnostics: evidence, not verdicts.
//!
//! A shipped Windows build has no console (`windows_subsystem = "windows"`) and
//! the `tauri-plugin-log` backend is only registered in debug builds, so every
//! `log::*` call is a no-op in the artifact the owner runs. This module is the
//! only startup evidence the shipped artifact can leave behind.
//!
//! What changed after the v1.1 launch incident:
//!
//! * The old watchdog *terminated* the process (`std::process::exit`) when it
//!   could not see a window within a deadline. "I could not observe a window"
//!   is not proof of failure, and the termination destroyed the very state a
//!   diagnosis needs. The observer now only records, classifies and notifies.
//!   It cannot exit: [`ObserverVerdict`] has no "exit" variant at all.
//! * The old watchdog started *after* `tauri::Builder::build()`, so a hang
//!   before the builder left no trace. The observer now starts before the
//!   builder, from the same place the trace is opened.
//! * The old watchdog called `is_visible()` on the main thread from a
//!   background thread and treated an error as "not visible". The observer
//!   never touches Tauri: the main thread samples window state and publishes
//!   it through atomics. An unreadable window state is `unknown`, never hidden.
//! * Integrity (mandatory label) is now measured and recorded: process level,
//!   image-file label and inheritance, and whether the save / WebView2 folders
//!   are writable. The 2026-12 launch failure was a Low mandatory label, not a
//!   WebView2 defect, and none of that was visible in the old trace.
//!
//! Everything here is best effort. A diagnostic failure (no local app data
//! directory, read-only disk, message box unavailable) must never become a new
//! startup failure, so every fallible step is ignored or recorded and the
//! normal startup path is left untouched. Nothing here escalates privileges,
//! changes an ACL or an integrity label, disables a WebView2 sandbox, or moves
//! or re-creates user save data.
//!
//! The trace never records user saves, file contents, tokens, or environment
//! variable *values*. Stages and short, caller-supplied reasons only.

use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicI32, AtomicU8, Ordering};
use std::sync::{Arc, Mutex, OnceLock};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use tauri::Manager;

use crate::windows_integrity::{
  self, IntegrityLevel, LabelLookup, WriteAccess,
};

/// Identifier from `tauri.conf.json`; Tauri resolves the app-local data
/// directory as `<local app data>/<identifier>`.
pub const APP_IDENTIFIER: &str = "com.yutokure.yusokaiaction";

/// Hard cap for the trace file. The previous run plus one rotation is kept.
pub const MAX_LOG_BYTES: u64 = 256 * 1024;

/// Longest reason fragment written to a single line.
pub const MAX_DETAIL_CHARS: usize = 400;

/// Default observation deadline. This is a *reporting* deadline: reaching it
/// never terminates the process.
pub const DEFAULT_WATCHDOG_SECS: u64 = 45;

/// Frozen bounds for the `YU_STARTUP_WATCHDOG_SECS` diagnostic override.
pub const MIN_WATCHDOG_SECS: u64 = 5;
pub const MAX_WATCHDOG_SECS: u64 = 600;

/// Historical exit code of the removed auto-termination. Nothing in this module
/// produces it any more; it stays documented so old logs remain readable.
#[allow(dead_code)]
pub const EXIT_STARTUP_TIMEOUT: i32 = 2;
/// Exit code used when Tauri itself refused to build the application.
pub const EXIT_TAURI_BUILD_FAILED: i32 = 3;
/// Exit code used when `setup` reported a fatal error.
pub const EXIT_TAURI_SETUP_FAILED: i32 = 4;

const LOG_DIR_NAME: &str = "logs";
const LOG_FILE_NAME: &str = "startup.log";
const LOG_LOCK_SUFFIX: &str = "log.lock";
const POLL_INTERVAL: Duration = Duration::from_millis(500);
/// A rotation lock older than this is considered abandoned.
const STALE_LOCK: Duration = Duration::from_secs(10);
/// How long the observer keeps watching after its first anomaly report.
const ANOMALY_GRACE: Duration = Duration::from_secs(30);

/// Application version, baked at compile time.
pub const APP_VERSION: &str = env!("CARGO_PKG_VERSION");

/// Catalog of stages the startup path reports. Keeping the list closed makes
/// the trace comparable across builds and prevents ad-hoc free-form stages.
#[allow(dead_code)]
pub const STAGES: &[&str] = &[
  "main-entry",
  "environment",
  "integrity",
  "music-worker-mode",
  "music-stream-server",
  "tauri-builder",
  "tauri-build",
  "tauri-setup",
  "event-loop",
  "window",
  "observer",
  "shutdown",
  "panic",
];

fn trace_slot() -> &'static Mutex<Option<Arc<BootTrace>>> {
  static SLOT: OnceLock<Mutex<Option<Arc<BootTrace>>>> = OnceLock::new();
  SLOT.get_or_init(|| Mutex::new(None))
}

/// Per-process session identifier. It survives PID reuse: two runs that happen
/// to get the same PID still carry different session ids, and the boot time is
/// recorded next to it.
pub fn session_id() -> &'static str {
  static SESSION: OnceLock<String> = OnceLock::new();
  SESSION.get_or_init(|| uuid::Uuid::new_v4().simple().to_string())
}

/// Append-only startup trace.
pub struct BootTrace {
  path: Option<PathBuf>,
  pid: u32,
  writable: AtomicBool,
  write_error: Mutex<Option<String>>,
}

impl BootTrace {
  /// Starts the trace against the resolved app-local log directory and records
  /// the measured environment. Returns `None` when no writable location
  /// exists; callers treat that as "diagnostics unavailable" and continue
  /// starting normally.
  pub fn begin(mode: &str, environment: &EnvironmentReport) -> Option<Arc<BootTrace>> {
    if !desktop_diagnostics_enabled() {
      return None;
    }
    let dir = log_directory()?;
    let trace = BootTrace::begin_in(&dir)?;
    trace.record_environment(environment);
    trace.stage("main-entry", mode);
    install_panic_hook(&trace);
    if let Ok(mut slot) = trace_slot().lock() {
      *slot = Some(trace.clone());
    }
    Some(trace)
  }

  /// Test/embedded constructor without an environment record. `dir` is used
  /// verbatim (it is created when missing). Returns `None` when the directory
  /// or the file cannot actually be written.
  pub fn begin_in(dir: &Path) -> Option<Arc<BootTrace>> {
    if fs::create_dir_all(dir).is_err() {
      return None;
    }
    let path = dir.join(LOG_FILE_NAME);
    rotate_if_needed(&path, MAX_LOG_BYTES);
    let trace = Arc::new(BootTrace {
      path: Some(path),
      pid: std::process::id(),
      writable: AtomicBool::new(true),
      write_error: Mutex::new(None),
    });
    // Prove we can actually append before advertising the path.
    if trace.write_line("main-entry", "trace-open", "start") {
      Some(trace)
    } else {
      None
    }
  }

  /// Path of the trace file, when diagnostics are available. Used by tests and
  /// by callers that need the raw location; user-facing messages use
  /// [`BootTrace::reportable_path`] instead.
  #[allow(dead_code)]
  pub fn path(&self) -> Option<&Path> {
    self.path.as_deref()
  }

  /// Path that may honestly be shown to a user: only while the last write
  /// succeeded. A path we cannot write is reported as unavailable instead.
  pub fn reportable_path(&self) -> Option<&Path> {
    if self.writable.load(Ordering::SeqCst) {
      self.path.as_deref()
    } else {
      None
    }
  }

  /// Last write failure, for the user-facing message.
  pub fn write_error(&self) -> Option<String> {
    self.write_error.lock().ok().and_then(|slot| slot.clone())
  }

  fn mark_unwritable(&self, error: &str) {
    self.writable.store(false, Ordering::SeqCst);
    if let Ok(mut slot) = self.write_error.lock() {
      if slot.is_none() {
        *slot = Some(sanitize(error));
      }
    }
  }

  /// Records a stage transition with a short, non-secret reason.
  pub fn stage(&self, stage: &str, detail: &str) {
    self.write_line(stage, detail, "ok");
  }

  /// Records a non-fatal anomaly that the reader must not mistake for success.
  pub fn stage_warning(&self, stage: &str, detail: &str) {
    self.write_line(stage, detail, "warning");
  }

  /// Records a failed stage. The reason is truncated and sanitised; callers
  /// must not pass secrets.
  pub fn stage_error(&self, stage: &str, reason: &str) {
    self.write_line(stage, reason, "error");
  }

  /// Records a fatal startup failure and reports it to the user.
  ///
  /// Returns the exit code the caller should pass to `std::process::exit`.
  /// This is the only place that produces a termination, and it is reserved for
  /// failures the caller has already identified (Tauri build/setup errors).
  pub fn fatal(&self, stage: &str, reason: &str, exit_code: i32) -> i32 {
    self.write_line(stage, reason, "fatal");
    let message = fatal_message(stage, reason, self.reportable_path(), self.write_error().as_deref());
    show_fatal_dialog("Yuソーカイアクション — 起動エラー", &message);
    exit_code
  }

  /// Writes the measured environment as trace lines. A failure here is not
  /// fatal: the trace simply stays partially incomplete.
  pub fn record_environment(&self, environment: &EnvironmentReport) {
    self.write_line(
      "environment",
      &format!(
        "app={} version={} build={} session={} pid={} started={}",
        sanitize(environment.app_name),
        environment.version,
        environment.build,
        environment.session,
        environment.pid,
        environment.started_utc
      ),
      "start",
    );
    self.write_line(
      "environment",
      &format!(
        "exe={} cwd={} data={} webview={} log={}",
        display_path(environment.exe.as_deref()),
        display_path(environment.cwd.as_deref()),
        display_path(environment.data_dir.as_deref()),
        display_path(environment.webview_dir.as_deref()),
        display_path(environment.log_path.as_deref())
      ),
      "start",
    );
    self.write_line("integrity", &environment.summary(), "start");
    if let Some(advice) = environment.guidance() {
      self.write_line("integrity", advice, "warning");
    }
  }

  fn write_line(&self, stage: &str, detail: &str, status: &str) -> bool {
    let Some(path) = self.path.as_ref() else {
      return false;
    };
    let line = format_log_line(
      SystemTime::now(),
      self.pid,
      session_id(),
      APP_VERSION,
      crate::bundled_mods::build_sha(),
      stage,
      status,
      detail,
    );
    match fs::OpenOptions::new().create(true).append(true).open(path) {
      Ok(mut file) => {
        if let Err(error) = file.write_all(line.as_bytes()).and_then(|_| file.flush()) {
          self.mark_unwritable(&error.to_string());
          return false;
        }
        self.writable.store(true, Ordering::SeqCst);
        // Rotation happens after the write so the current line is never lost.
        if let Ok(metadata) = file.metadata() {
          if metadata.len() > MAX_LOG_BYTES {
            drop(file);
            rotate_if_needed(path, MAX_LOG_BYTES);
          }
        }
        true
      }
      Err(error) => {
        self.mark_unwritable(&error.to_string());
        false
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
/// build has no console; mobile builds keep their existing behaviour and must
/// not gain a desktop observer.
fn desktop_diagnostics_enabled() -> bool {
  !cfg!(any(target_os = "android", target_os = "ios"))
}

fn log_directory() -> Option<PathBuf> {
  let base = std::env::var_os("LOCALAPPDATA")?;
  if base.is_empty() {
    return None;
  }
  Some(PathBuf::from(base).join(APP_IDENTIFIER).join(LOG_DIR_NAME))
}

fn display_path(path: Option<&Path>) -> String {
  match path {
    Some(path) => path.display().to_string(),
    None => String::from("<none>"),
  }
}

// ---------------------------------------------------------------------------
// Environment measurement
// ---------------------------------------------------------------------------

/// Everything the trace should say about the running environment, measured once
/// at startup. Values are measurements: `unknown` means "could not measure",
/// never "assumed Low" or "assumed fine".
pub struct EnvironmentReport {
  pub app_name: &'static str,
  pub version: &'static str,
  pub build: &'static str,
  pub session: &'static str,
  pub pid: u32,
  pub started_utc: String,
  pub exe: Option<PathBuf>,
  pub cwd: Option<PathBuf>,
  pub data_dir: Option<PathBuf>,
  pub webview_dir: Option<PathBuf>,
  pub log_path: Option<PathBuf>,
  pub process_level: IntegrityLevel,
  pub exe_label: LabelLookup,
  pub data_write: WriteAccess,
  pub webview_write: WriteAccess,
  pub log_write: WriteAccess,
}

impl EnvironmentReport {
  pub fn summary(&self) -> String {
    format!(
      "{} log_write={}",
      windows_integrity::environment_summary(
        self.process_level,
        self.exe_label,
        self.data_write,
        self.webview_write,
      ),
      self.log_write.name()
    )
  }

  pub fn guidance(&self) -> Option<&'static str> {
    windows_integrity::guidance(
      self.process_level,
      self.exe_label,
      self.data_write,
      self.webview_write,
    )
  }
}

/// Measures the environment without changing it. Read-only apart from one
/// create-and-remove probe file per directory.
pub fn probe_environment() -> EnvironmentReport {
  let exe = std::env::current_exe().ok();
  let cwd = std::env::current_dir().ok();
  let local_app_data = std::env::var_os("LOCALAPPDATA").map(PathBuf::from);
  let data_dir = local_app_data
    .as_ref()
    .map(|base| base.join(APP_IDENTIFIER));
  let webview_dir = data_dir.as_ref().map(|dir| dir.join("EBWebView"));
  let log_dir = data_dir.as_ref().map(|dir| dir.join(LOG_DIR_NAME));
  let log_path = log_dir.as_ref().map(|dir| dir.join(LOG_FILE_NAME));

  let process_level = if desktop_diagnostics_enabled() {
    windows_integrity::process_integrity_level()
  } else {
    IntegrityLevel::Unknown
  };
  let exe_label = match exe.as_deref() {
    Some(path) if desktop_diagnostics_enabled() => windows_integrity::file_label(path),
    _ => LabelLookup::Unreadable(0),
  };
  let data_write = match data_dir.as_deref() {
    Some(dir) if dir.exists() => windows_integrity::probe_write(dir),
    Some(_) => WriteAccess::Missing,
    None => WriteAccess::Unknown,
  };
  let webview_write = match webview_dir.as_deref() {
    Some(dir) => windows_integrity::probe_write(dir),
    None => WriteAccess::Unknown,
  };
  let log_write = match log_dir.as_deref() {
    Some(dir) if dir.exists() => windows_integrity::probe_write(dir),
    Some(_) => WriteAccess::Missing,
    None => WriteAccess::Unknown,
  };

  EnvironmentReport {
    app_name: "Yuソーカイアクション",
    version: APP_VERSION,
    build: crate::bundled_mods::build_sha(),
    session: session_id(),
    pid: std::process::id(),
    started_utc: format_timestamp(SystemTime::now()),
    exe,
    cwd,
    data_dir,
    webview_dir,
    log_path,
    process_level,
    exe_label,
    data_write,
    webview_write,
    log_write,
  }
}

// ---------------------------------------------------------------------------
// Boot state machine (main thread writes, observer reads)
// ---------------------------------------------------------------------------

/// Startup stages, in order. `Running` means the event loop is delivering
/// events; it does not by itself prove a window exists.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord)]
#[repr(u8)]
pub enum BootPhase {
  Starting = 0,
  Builder = 1,
  Built = 2,
  SetupDone = 3,
  LoopRunning = 4,
  ShuttingDown = 5,
  Exited = 6,
}

impl BootPhase {
  pub fn from_u8(value: u8) -> Self {
    match value {
      0 => BootPhase::Starting,
      1 => BootPhase::Builder,
      2 => BootPhase::Built,
      3 => BootPhase::SetupDone,
      4 => BootPhase::LoopRunning,
      5 => BootPhase::ShuttingDown,
      _ => BootPhase::Exited,
    }
  }

  pub fn name(self) -> &'static str {
    match self {
      BootPhase::Starting => "starting",
      BootPhase::Builder => "builder",
      BootPhase::Built => "built",
      BootPhase::SetupDone => "setup-done",
      BootPhase::LoopRunning => "loop-running",
      BootPhase::ShuttingDown => "shutting-down",
      BootPhase::Exited => "exited",
    }
  }
}

/// What the main thread last observed about the product window.
///
/// `Unknown` is a first-class answer: a failing visibility query must not be
/// reported as "hidden", and `Minimized` is a normal state, not a failure.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
#[repr(u8)]
pub enum WindowObservation {
  NotSampled = 0,
  Absent = 1,
  Visible = 2,
  Minimized = 3,
  Hidden = 4,
  Unknown = 5,
  Destroyed = 6,
}

impl WindowObservation {
  pub fn from_u8(value: u8) -> Self {
    match value {
      1 => WindowObservation::Absent,
      2 => WindowObservation::Visible,
      3 => WindowObservation::Minimized,
      4 => WindowObservation::Hidden,
      5 => WindowObservation::Unknown,
      6 => WindowObservation::Destroyed,
      0 => WindowObservation::NotSampled,
      _ => WindowObservation::Unknown,
    }
  }

  pub fn name(self) -> &'static str {
    match self {
      WindowObservation::NotSampled => "not-sampled",
      WindowObservation::Absent => "absent",
      WindowObservation::Visible => "visible",
      WindowObservation::Minimized => "minimized",
      WindowObservation::Hidden => "hidden",
      WindowObservation::Unknown => "unknown",
      WindowObservation::Destroyed => "destroyed",
    }
  }

  /// True when a window exists in some form. `Minimized` and `Hidden` count:
  /// only a missing window is missing.
  pub fn is_present(self) -> bool {
    matches!(
      self,
      WindowObservation::Visible | WindowObservation::Minimized | WindowObservation::Hidden
    )
  }
}

/// Classifies one window sample. Pure.
pub fn classify_window(
  exists: bool,
  visible: Result<bool, ()>,
  minimized: Result<bool, ()>,
) -> WindowObservation {
  if !exists {
    return WindowObservation::Absent;
  }
  match visible {
    Err(()) => WindowObservation::Unknown,
    Ok(false) => WindowObservation::Hidden,
    Ok(true) => match minimized {
      Ok(true) => WindowObservation::Minimized,
      _ => WindowObservation::Visible,
    },
  }
}

/// Folds a new sample into the state history. Pure.
///
/// A window that was present and is now absent is `Destroyed`; a window that
/// was never present is still `Absent` (not yet created, not a crash).
pub fn next_window_state(
  previous: WindowObservation,
  sampled: WindowObservation,
) -> WindowObservation {
  if previous == WindowObservation::Destroyed {
    return WindowObservation::Destroyed;
  }
  if sampled == WindowObservation::Absent && previous.is_present() {
    return WindowObservation::Destroyed;
  }
  sampled
}

/// Verdicts the observer may reach. There is deliberately no `Exit` variant:
/// the monitor cannot terminate the application, by construction.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ObserverVerdict {
  /// Still inside the observation window.
  Wait,
  /// Window present at the deadline. The application is up.
  Running,
  /// The application shut down on its own; normal termination.
  ShutDown,
  /// The window was present and disappeared without a shutdown request.
  WindowLost,
  /// The deadline passed before `setup` completed.
  StartupDelayed,
  /// `setup` completed but no window was observed.
  WindowNotObserved,
  /// The window state could not be queried; no claim is made either way.
  WindowStateUnavailable,
}

impl ObserverVerdict {
  pub fn name(self) -> &'static str {
    match self {
      ObserverVerdict::Wait => "wait",
      ObserverVerdict::Running => "running",
      ObserverVerdict::ShutDown => "shutdown",
      ObserverVerdict::WindowLost => "window-lost",
      ObserverVerdict::StartupDelayed => "startup-delayed",
      ObserverVerdict::WindowNotObserved => "window-not-observed",
      ObserverVerdict::WindowStateUnavailable => "window-state-unavailable",
    }
  }

  #[allow(dead_code)]
  pub fn is_anomaly(self) -> bool {
    matches!(
      self,
      ObserverVerdict::WindowLost
        | ObserverVerdict::StartupDelayed
        | ObserverVerdict::WindowNotObserved
        | ObserverVerdict::WindowStateUnavailable
    )
  }
}

/// Decides what the observer should report. Pure.
pub fn observer_verdict(
  phase: BootPhase,
  window: WindowObservation,
  elapsed: Duration,
  deadline: Duration,
  close_requested: bool,
) -> ObserverVerdict {
  if phase == BootPhase::Exited {
    return ObserverVerdict::ShutDown;
  }
  if phase == BootPhase::ShuttingDown || close_requested {
    return ObserverVerdict::ShutDown;
  }
  if window == WindowObservation::Destroyed {
    return ObserverVerdict::WindowLost;
  }
  if elapsed < deadline {
    return ObserverVerdict::Wait;
  }
  if window == WindowObservation::Unknown {
    return ObserverVerdict::WindowStateUnavailable;
  }
  if phase < BootPhase::SetupDone {
    return ObserverVerdict::StartupDelayed;
  }
  if window.is_present() {
    return ObserverVerdict::Running;
  }
  ObserverVerdict::WindowNotObserved
}

const NO_EXIT_CODE: i32 = i32::MIN;

/// Shared startup state. The main thread writes; the observer reads.
pub struct BootState {
  phase: AtomicU8,
  window: AtomicU8,
  close_requested: AtomicBool,
  exit_code: AtomicI32,
}

impl BootState {
  pub fn new() -> Arc<BootState> {
    Arc::new(BootState {
      phase: AtomicU8::new(BootPhase::Starting as u8),
      window: AtomicU8::new(WindowObservation::NotSampled as u8),
      close_requested: AtomicBool::new(false),
      exit_code: AtomicI32::new(NO_EXIT_CODE),
    })
  }

  pub fn set_phase(&self, phase: BootPhase) {
    self.phase.store(phase as u8, Ordering::SeqCst);
  }

  pub fn phase(&self) -> BootPhase {
    BootPhase::from_u8(self.phase.load(Ordering::SeqCst))
  }

  pub fn note_window(&self, sampled: WindowObservation) {
    let mut current = self.window.load(Ordering::SeqCst);
    loop {
      let next = next_window_state(WindowObservation::from_u8(current), sampled);
      match self.window.compare_exchange(
        current,
        next as u8,
        Ordering::SeqCst,
        Ordering::SeqCst,
      ) {
        Ok(_) => return,
        Err(observed) => current = observed,
      }
    }
  }

  pub fn window(&self) -> WindowObservation {
    WindowObservation::from_u8(self.window.load(Ordering::SeqCst))
  }

  /// Records that a normal shutdown path was entered (user close or exit
  /// request), so a disappearing window is not reported as a crash.
  pub fn note_close_requested(&self) {
    self.close_requested.store(true, Ordering::SeqCst);
  }

  pub fn close_requested(&self) -> bool {
    self.close_requested.load(Ordering::SeqCst)
  }

  pub fn note_exit(&self, code: Option<i32>) {
    if let Some(code) = code {
      self.exit_code.store(code, Ordering::SeqCst);
    }
  }

  pub fn exit_code(&self) -> Option<i32> {
    let value = self.exit_code.load(Ordering::SeqCst);
    if value == NO_EXIT_CODE {
      None
    } else {
      Some(value)
    }
  }
}

/// Samples the product window from the main thread. Never panics, never
/// changes a window.
pub fn sample_window(handle: &tauri::AppHandle) -> WindowObservation {
  let windows = handle.webview_windows();
  if windows.is_empty() {
    return WindowObservation::Absent;
  }
  let window = windows
    .get("main")
    .or_else(|| windows.values().next())
    .cloned();
  let Some(window) = window else {
    return WindowObservation::Absent;
  };
  let visible = window.is_visible().map_err(|_| ());
  let minimized = window.is_minimized().map_err(|_| ());
  classify_window(true, visible, minimized)
}

// ---------------------------------------------------------------------------
// Observer
// ---------------------------------------------------------------------------

/// Starts the startup observer. It begins before `tauri::Builder::build()` and
/// never terminates the process: see [`ObserverVerdict`].
pub fn spawn_observer(
  trace: Option<Arc<BootTrace>>,
  environment: Arc<EnvironmentReport>,
  state: Arc<BootState>,
) {
  if !desktop_diagnostics_enabled() {
    return;
  }
  let deadline = watchdog_timeout();
  let trace_for_thread = trace.clone();
  let spawned = std::thread::Builder::new()
    .name("yu-startup-observer".to_string())
    .spawn(move || {
      let trace = trace_for_thread;
      let started = Instant::now();
      let mut last_phase = state.phase();
      let mut last_window = state.window();
      let mut reported: Option<ObserverVerdict> = None;
      let mut give_up_at: Option<Duration> = None;

      loop {
        let phase = state.phase();
        if phase != last_phase {
          record(&trace, "observer", &format!("phase {}->{}", last_phase.name(), phase.name()), false);
          last_phase = phase;
        }
        let window = state.window();
        if window != last_window {
          match window {
            WindowObservation::Visible | WindowObservation::Minimized => {
              record(&trace, "window", &format!("observed {}", window.name()), false);
            }
            WindowObservation::Hidden => {
              record(&trace, "window", "observed hidden (not treated as a failure)", true);
            }
            WindowObservation::Unknown => {
              record(&trace, "window", "window state unavailable (UNKNOWN, not hidden)", true);
            }
            WindowObservation::Destroyed => {
              record(&trace, "window", "window destroyed", true);
            }
            WindowObservation::Absent | WindowObservation::NotSampled => {}
          }
          last_window = window;
        }

        let elapsed = started.elapsed();
        let verdict = observer_verdict(phase, window, elapsed, deadline, state.close_requested());
        match verdict {
          ObserverVerdict::Wait => {}
          ObserverVerdict::Running => {
            record(
              &trace,
              "observer",
              &format!("startup complete window={} after {:.1}s", window.name(), elapsed.as_secs_f64()),
              false,
            );
            return;
          }
          ObserverVerdict::ShutDown => {
            let code = state
              .exit_code()
              .map(|code| code.to_string())
              .unwrap_or_else(|| String::from("unknown"));
            record(
              &trace,
              "observer",
              &format!("application shut down normally (exit={code})"),
              false,
            );
            return;
          }
          ObserverVerdict::WindowLost => {
            record(
              &trace,
              "observer",
              "window disappeared without a shutdown request; recording only, not exiting",
              true,
            );
            notify_anomaly(&environment, &trace, verdict, phase, elapsed);
            return;
          }
          other => {
            if reported.is_none() {
              reported = Some(other);
              give_up_at = Some(elapsed + deadline + ANOMALY_GRACE);
              record(
                &trace,
                "observer",
                &format!(
                  "{} after {:.1}s phase={} window={}; recording only, not exiting",
                  other.name(),
                  elapsed.as_secs_f64(),
                  phase.name(),
                  window.name()
                ),
                true,
              );
              notify_anomaly(&environment, &trace, other, phase, elapsed);
            } else if give_up_at.map(|limit| elapsed >= limit).unwrap_or(false) {
              record(
                &trace,
                "observer",
                "observer stopped after the anomaly grace period; process untouched",
                true,
              );
              return;
            }
          }
        }
        std::thread::sleep(POLL_INTERVAL);
      }
    });
  if spawned.is_err() {
    if let Some(trace) = &trace {
      trace.stage_error("observer", "observer thread could not be spawned");
    }
  }
}

fn record(trace: &Option<Arc<BootTrace>>, stage: &str, detail: &str, warning: bool) {
  if let Some(trace) = trace {
    if warning {
      trace.stage_warning(stage, detail);
    } else {
      trace.stage(stage, detail);
    }
  }
}

/// Shows a native notice for an anomaly. It never exits the process.
fn notify_anomaly(
  environment: &EnvironmentReport,
  trace: &Option<Arc<BootTrace>>,
  verdict: ObserverVerdict,
  phase: BootPhase,
  elapsed: Duration,
) {
  if !startup_notices_enabled() {
    return;
  }
  let log = match trace.as_ref().and_then(|trace| trace.reportable_path()) {
    Some(path) => path.display().to_string(),
    None => String::from("<unavailable: 診断ログに書き込めません>"),
  };
  let advice = environment
    .guidance()
    .unwrap_or("診断ログを確認してください。");
  let message = format!(
    "起動の観測結果: {}\n\n段階: {}\n経過: {:.0}秒\nPID: {}\nIntegrity: {}\n実行ファイルのラベル: {}\nデータ領域への書込み: {}\nWebView2 領域への書込み: {}\n\n{}\n\n診断ログ: {}\n\nこのプロセスは自動終了しません。",
    verdict.name(),
    phase.name(),
    elapsed.as_secs_f64(),
    environment.pid,
    environment.process_level.name(),
    environment.exe_label.name(),
    environment.data_write.name(),
    environment.webview_write.name(),
    advice,
    log
  );
  show_notice_dialog("Yuソーカイアクション — 起動状態の通知", &message);
}

/// Notices can be silenced for automated runs (`YU_STARTUP_NOTICE=0`). They are
/// diagnostics, so silencing them must not change startup behaviour.
fn startup_notices_enabled() -> bool {
  match std::env::var("YU_STARTUP_NOTICE") {
    Ok(value) => !matches!(
      value.trim().to_ascii_lowercase().as_str(),
      "0" | "off" | "false" | "quiet" | "no"
    ),
    Err(_) => true,
  }
}

// ---------------------------------------------------------------------------
// Log formatting
// ---------------------------------------------------------------------------

/// One trace line. Pure; the caller supplies the timestamp so it is testable.
pub fn format_log_line(
  timestamp: SystemTime,
  pid: u32,
  session: &str,
  version: &str,
  build: &str,
  stage: &str,
  status: &str,
  detail: &str,
) -> String {
  format!(
    "{} session={} v={} build={} pid={} stage={} status={} detail=\"{}\"\n",
    format_timestamp(timestamp),
    sanitize_token(session),
    sanitize_token(version),
    sanitize_token(build),
    pid,
    sanitize_token(stage),
    sanitize_token(status),
    sanitize(detail)
  )
}

/// User-facing message for a fatal startup failure. Pure.
pub fn fatal_message(
  stage: &str,
  reason: &str,
  path: Option<&Path>,
  write_error: Option<&str>,
) -> String {
  let location = match path {
    Some(path) => path.display().to_string(),
    None => String::from("<unavailable: 診断ログに書き込めませんでした>"),
  };
  let mut message = format!(
    "起動に失敗しました。\n\n段階: {stage}\n理由: {}\n\n診断ログ: {location}",
    sanitize(reason)
  );
  if let Some(error) = write_error {
    message.push_str(&format!("\nログ書込みエラー: {}", sanitize(error)));
  }
  message.push_str("\n\nこの内容を開発者に共有してください。");
  message
}

/// Rotates `startup.log` to `startup.log.1` when it exceeds `limit` bytes.
///
/// Rotation is guarded by a lock file created with `create_new`, so two
/// releases of the app starting at the same time cannot both rename the file.
/// A lock older than [`STALE_LOCK`] is treated as abandoned (a crashed writer
/// must not disable rotation forever).
pub fn rotate_if_needed(path: &Path, limit: u64) {
  if !should_rotate(fs::metadata(path).map(|m| m.len()).unwrap_or(0), limit) {
    return;
  }
  let lock_path = path.with_extension(LOG_LOCK_SUFFIX);
  let mut lock = match fs::OpenOptions::new().write(true).create_new(true).open(&lock_path) {
    Ok(file) => file,
    Err(error) if error.kind() == std::io::ErrorKind::AlreadyExists => {
      let stale = fs::metadata(&lock_path)
        .and_then(|meta| meta.modified())
        .map(|modified| {
          SystemTime::now()
            .duration_since(modified)
            .map(|age| is_stale_lock(age))
            .unwrap_or(false)
        })
        .unwrap_or(false);
      if !stale {
        return;
      }
      let _ = fs::remove_file(&lock_path);
      match fs::OpenOptions::new().write(true).create_new(true).open(&lock_path) {
        Ok(file) => file,
        Err(_) => return,
      }
    }
    Err(_) => return,
  };
  let _ = lock.write_all(session_id().as_bytes());
  let rotated = path.with_extension("log.1");
  let _ = fs::remove_file(&rotated);
  let _ = fs::rename(path, &rotated);
  drop(lock);
  let _ = fs::remove_file(&lock_path);
}

/// Pure rotation decision.
pub fn should_rotate(len: u64, limit: u64) -> bool {
  len > limit
}

/// Pure stale-lock decision.
pub fn is_stale_lock(age: Duration) -> bool {
  age >= STALE_LOCK
}

/// Collapses a caller-supplied reason into one bounded, quote-free line, with
/// obvious secret assignments redacted first.
pub fn sanitize(detail: &str) -> String {
  let detail = redact(detail);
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

/// Key fragments whose values must never reach the trace.
const SENSITIVE_MARKERS: &[&str] = &[
  "password",
  "passwd",
  "pwd",
  "secret",
  "token",
  "cert",
  "credential",
  "api_key",
  "apikey",
  "private_key",
];

/// Replaces `key=value` / `key:value` values whose key looks sensitive. Pure.
///
/// Over-redaction is intentional: a truncated diagnostic is recoverable, a
/// leaked certificate path or token is not.
pub fn redact(text: &str) -> String {
  let mut out = String::with_capacity(text.len());
  let mut token = String::new();
  for ch in text.chars() {
    if ch.is_whitespace() {
      push_redacted(&token, &mut out);
      token.clear();
      out.push(ch);
    } else {
      token.push(ch);
    }
  }
  push_redacted(&token, &mut out);
  out
}

fn push_redacted(token: &str, out: &mut String) {
  if let Some(position) = token.find(|ch| ch == '=' || ch == ':') {
    let key = token[..position].to_ascii_lowercase();
    if SENSITIVE_MARKERS.iter().any(|marker| key.contains(marker)) {
      out.push_str(&token[..=position]);
      out.push_str("<redacted>");
      return;
    }
  }
  out.push_str(token);
}

fn sanitize_token(token: &str) -> String {
  token
    .chars()
    .filter(|ch| ch.is_ascii_alphanumeric() || *ch == '-' || *ch == '_' || *ch == '.')
    .take(64)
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

/// Observation deadline, overridable for diagnosis within frozen bounds.
pub fn watchdog_timeout() -> Duration {
  let configured = std::env::var("YU_STARTUP_WATCHDOG_SECS")
    .ok()
    .and_then(|value| value.trim().parse::<u64>().ok());
  let secs = configured
    .map(|value| value.clamp(MIN_WATCHDOG_SECS, MAX_WATCHDOG_SECS))
    .unwrap_or(DEFAULT_WATCHDOG_SECS);
  Duration::from_secs(secs)
}

/// Records the trace entry for a fatal setup error without panicking, so the
/// process exits through a path that the user can see. Reserved for failures
/// the caller has already identified; never used for inferred anomalies.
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

/// Non-fatal notification box (warning icon). Still independent of WebView2.
#[cfg(windows)]
pub fn show_notice_dialog(title: &str, message: &str) {
  use windows_sys::Win32::UI::WindowsAndMessaging::MessageBoxW;
  // MB_OK | MB_ICONWARNING | MB_SETFOREGROUND.
  const FLAGS: u32 = 0x0 | 0x30 | 0x10000;
  let title: Vec<u16> = title.encode_utf16().chain(std::iter::once(0)).collect();
  let message: Vec<u16> = message.encode_utf16().chain(std::iter::once(0)).collect();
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
pub fn show_notice_dialog(_title: &str, _message: &str) {}

#[cfg(test)]
mod tests {
  use super::*;

  /// The workspace may carry a Low mandatory label (this repository does), and
  /// a Low process cannot write `%TEMP%`. Tests therefore need a directory this
  /// process is proven to be able to write: fall back to the build directory.
  fn scratch_root() -> PathBuf {
    static ROOT: OnceLock<PathBuf> = OnceLock::new();
    ROOT.get_or_init(|| {
      let temp = std::env::temp_dir().join(format!("ysa-startup-diag-{}", std::process::id()));
      if fs::create_dir_all(&temp).is_ok() {
        return temp;
      }
      let fallback = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("target/test-scratch");
      let _ = fs::create_dir_all(&fallback);
      fallback
    })
    .clone()
  }

  fn temp_dir(label: &str) -> PathBuf {
    use std::sync::atomic::AtomicU32;
    static COUNTER: AtomicU32 = AtomicU32::new(0);
    let unique = COUNTER.fetch_add(1, Ordering::SeqCst);
    scratch_root().join(format!(
      "{}-{}-{}",
      std::process::id(),
      unique,
      label.replace(|c: char| !c.is_ascii_alphanumeric(), "-")
    ))
  }

  fn with_scratch(label: &str, body: impl FnOnce(&Path)) {
    let dir = temp_dir(label);
    fs::create_dir_all(&dir).expect("scratch dir");
    body(&dir);
    let _ = fs::remove_dir_all(&dir);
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
  fn secret_assignment_values_never_reach_the_trace() {
    let text = "YU_FM07_CERT_FILE=C:\\secrets\\client.pem token=abc123 note=fine";
    let clean = redact(text);
    assert!(!clean.contains("client.pem"), "certificate path leaked: {clean}");
    assert!(!clean.contains("abc123"), "token leaked: {clean}");
    assert!(clean.contains("YU_FM07_CERT_FILE=<redacted>"));
    assert!(clean.contains("note=fine"), "unrelated text must survive: {clean}");
    assert_eq!(redact("no assignments here"), "no assignments here");
  }

  #[test]
  fn trace_writes_stages_and_reports_the_path() {
    with_scratch("writes", |dir| {
      let trace = BootTrace::begin_in(dir).expect("trace");
      trace.stage("tauri-setup", "begin");
      trace.stage_warning("integrity", "low");
      trace.stage_error("tauri-setup", "boom");
      let path = trace.reportable_path().expect("path").to_path_buf();
      let body = fs::read_to_string(&path).expect("read");
      assert!(body.contains("stage=main-entry"));
      assert!(body.contains("status=start"));
      assert!(body.contains("stage=tauri-setup"));
      assert!(body.contains("status=warning"));
      assert!(body.contains("status=error"));
      assert!(body.contains("detail=\"boom\""));
      // Session identity and build identity are on every line.
      assert!(body.contains(&format!("session={}", session_id())));
      assert!(body.contains(&format!("v={APP_VERSION}")));
      assert!(body.contains(&format!("build={}", crate::bundled_mods::build_sha())));
      assert!(body.contains(&format!("pid={}", std::process::id())));
    });
  }

  #[test]
  fn trace_is_silent_when_the_directory_is_unusable() {
    with_scratch("blocked", |dir| {
      let file = dir.join("not-a-directory");
      fs::write(&file, b"not a directory").expect("seed file");
      assert!(BootTrace::begin_in(&file).is_none());
    });
  }

  #[test]
  fn a_log_that_cannot_be_written_is_never_advertised_as_usable() {
    with_scratch("readonly", |dir| {
      let trace = BootTrace::begin_in(dir).expect("trace");
      assert!(trace.reportable_path().is_some());
      let path = trace.path().expect("path").to_path_buf();
      let mut permissions = fs::metadata(&path).expect("metadata").permissions();
      permissions.set_readonly(true);
      fs::set_permissions(&path, permissions).expect("readonly");
      // The write must fail and must flip the trace to "not reportable"; it
      // must not panic and must not stop the caller.
      trace.stage("tauri-build", "after-readonly");
      assert!(
        trace.reportable_path().is_none(),
        "an unwritable log must not be reported as usable"
      );
      let write_error = trace.write_error();
      let message = fatal_message(
        "tauri-build",
        "boom",
        trace.reportable_path(),
        write_error.as_deref(),
      );
      assert!(message.contains("unavailable"));
      let mut permissions = fs::metadata(&path).expect("metadata").permissions();
      permissions.set_readonly(false);
      let _ = fs::set_permissions(&path, permissions);
    });
  }

  #[test]
  fn rotation_moves_the_previous_file_aside() {
    with_scratch("rotate", |dir| {
      let path = dir.join(LOG_FILE_NAME);
      fs::write(&path, vec![b'x'; (MAX_LOG_BYTES + 1) as usize]).expect("seed");
      rotate_if_needed(&path, MAX_LOG_BYTES);
      assert!(!path.exists(), "oversized log should be rotated away");
      assert!(path.with_extension("log.1").exists(), "rotated file should exist");
      assert!(
        !path.with_extension(LOG_LOCK_SUFFIX).exists(),
        "rotation lock must not be left behind"
      );
    });
  }

  #[test]
  fn rotation_decisions_are_pure_and_bounded() {
    assert!(!should_rotate(MAX_LOG_BYTES, MAX_LOG_BYTES));
    assert!(should_rotate(MAX_LOG_BYTES + 1, MAX_LOG_BYTES));
    assert!(!is_stale_lock(Duration::from_secs(1)));
    assert!(is_stale_lock(Duration::from_secs(120)));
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

  #[test]
  fn session_id_is_unique_per_process_and_pid_reuse_safe() {
    let session = session_id();
    assert_eq!(session.len(), 32, "expected a 128-bit hex session id");
    assert!(session.chars().all(|ch| ch.is_ascii_hexdigit()));
    assert_eq!(session, session_id(), "the session is stable inside a process");
    // The line carries the session next to the pid, so two runs with the same
    // recycled pid stay distinguishable.
    let line = format_log_line(
      UNIX_EPOCH,
      std::process::id(),
      session,
      APP_VERSION,
      "deadbeef",
      "main-entry",
      "start",
      "desktop-gui",
    );
    assert!(line.contains(&format!("session={session}")));
    assert!(line.contains(&format!("pid={}", std::process::id())));
    assert!(line.contains("stage=main-entry status=start"));
  }

  #[test]
  fn a_minimized_window_is_normal_and_an_unreadable_state_is_unknown() {
    // Normal minimize: present, visible, minimized.
    assert_eq!(
      classify_window(true, Ok(true), Ok(true)),
      WindowObservation::Minimized
    );
    assert!(WindowObservation::Minimized.is_present());
    // A failed visibility query is UNKNOWN, never "hidden".
    assert_eq!(
      classify_window(true, Err(()), Ok(false)),
      WindowObservation::Unknown
    );
    assert!(!WindowObservation::Unknown.is_present());
    assert_eq!(
      classify_window(true, Ok(false), Ok(false)),
      WindowObservation::Hidden
    );
    assert!(WindowObservation::Hidden.is_present());
    // No window at all is Absent, not Unknown.
    assert_eq!(
      classify_window(false, Err(()), Err(())),
      WindowObservation::Absent
    );
  }

  #[test]
  fn window_history_separates_not_yet_created_from_destroyed() {
    assert_eq!(
      next_window_state(WindowObservation::Absent, WindowObservation::Absent),
      WindowObservation::Absent
    );
    assert_eq!(
      next_window_state(WindowObservation::Visible, WindowObservation::Absent),
      WindowObservation::Destroyed
    );
    assert_eq!(
      next_window_state(WindowObservation::Minimized, WindowObservation::Absent),
      WindowObservation::Destroyed
    );
    assert_eq!(
      next_window_state(WindowObservation::Destroyed, WindowObservation::Visible),
      WindowObservation::Destroyed
    );
    assert_eq!(
      next_window_state(WindowObservation::Absent, WindowObservation::Visible),
      WindowObservation::Visible
    );
    assert_eq!(
      next_window_state(WindowObservation::Unknown, WindowObservation::Unknown),
      WindowObservation::Unknown
    );
  }

  #[test]
  fn normal_shutdown_is_never_reported_as_a_startup_failure() {
    let deadline = Duration::from_secs(45);
    assert_eq!(
      observer_verdict(
        BootPhase::Exited,
        WindowObservation::Destroyed,
        Duration::from_secs(2),
        deadline,
        false
      ),
      ObserverVerdict::ShutDown
    );
    assert_eq!(
      observer_verdict(
        BootPhase::ShuttingDown,
        WindowObservation::Absent,
        Duration::from_secs(2),
        deadline,
        false
      ),
      ObserverVerdict::ShutDown
    );
    assert_eq!(
      observer_verdict(
        BootPhase::LoopRunning,
        WindowObservation::Absent,
        Duration::from_secs(2),
        deadline,
        true
      ),
      ObserverVerdict::ShutDown,
      "an explicit close request must not become a failure"
    );
    assert!(!ObserverVerdict::ShutDown.is_anomaly());
  }

  #[test]
  fn the_observer_reports_but_never_classifies_a_window_as_failed_while_waiting() {
    let deadline = Duration::from_secs(45);
    // Inside the deadline: wait, no verdict.
    assert_eq!(
      observer_verdict(
        BootPhase::Built,
        WindowObservation::Absent,
        Duration::from_secs(3),
        deadline,
        false
      ),
      ObserverVerdict::Wait
    );
    // Deadline with a normal minimized window: running.
    assert_eq!(
      observer_verdict(
        BootPhase::LoopRunning,
        WindowObservation::Minimized,
        deadline,
        deadline,
        false
      ),
      ObserverVerdict::Running
    );
    // Deadline before setup: delayed (a record, not a kill).
    assert_eq!(
      observer_verdict(
        BootPhase::Built,
        WindowObservation::Absent,
        deadline,
        deadline,
        false
      ),
      ObserverVerdict::StartupDelayed
    );
    // Deadline after setup with no window: recorded, not claimed as a crash.
    assert_eq!(
      observer_verdict(
        BootPhase::SetupDone,
        WindowObservation::Absent,
        deadline,
        deadline,
        false
      ),
      ObserverVerdict::WindowNotObserved
    );
    // Unreadable window state: UNKNOWN, not "no window".
    assert_eq!(
      observer_verdict(
        BootPhase::LoopRunning,
        WindowObservation::Unknown,
        deadline,
        deadline,
        false
      ),
      ObserverVerdict::WindowStateUnavailable
    );
    // A window that disappeared mid-run is reported as lost.
    assert_eq!(
      observer_verdict(
        BootPhase::LoopRunning,
        WindowObservation::Destroyed,
        Duration::from_secs(1),
        deadline,
        false
      ),
      ObserverVerdict::WindowLost
    );
  }

  #[test]
  fn the_observer_cannot_terminate_the_application() {
    // Structural guarantee: the verdict type has no "exit" variant, so the
    // observer can only record, classify and notify.
    let verdicts = [
      ObserverVerdict::Wait,
      ObserverVerdict::Running,
      ObserverVerdict::ShutDown,
      ObserverVerdict::WindowLost,
      ObserverVerdict::StartupDelayed,
      ObserverVerdict::WindowNotObserved,
      ObserverVerdict::WindowStateUnavailable,
    ];
    for verdict in verdicts {
      assert!(
        !verdict.name().contains("exit") && !verdict.name().contains("kill"),
        "observer verdict {} implies termination",
        verdict.name()
      );
    }
    // Source-level guarantee: the observer function contains no exit call.
    let source = include_str!("startup_diagnostics.rs");
    let observer_start = source.find("pub fn spawn_observer").expect("observer source");
    let remaining = &source[observer_start..];
    let observer_end = remaining.find("\nfn record(").unwrap_or(remaining.len());
    let observer_body = &remaining[..observer_end];
    assert!(
      !observer_body.contains("process::exit"),
      "the startup observer must never terminate the process"
    );
    assert!(observer_body.contains("notify_anomaly"));
    assert!(
      !observer_body.contains("webview_windows"),
      "the observer must not query Tauri windows from its own thread"
    );
  }

  #[test]
  fn fatal_messages_name_the_stage_and_never_hide_a_missing_log() {
    let path = Path::new("C:\\logs\\startup.log");
    let message = fatal_message("tauri-build", "WebView2 初期化失敗", Some(path), None);
    assert!(message.contains("tauri-build"));
    assert!(message.contains("WebView2 初期化失敗"));
    assert!(message.contains("startup.log"));

    let without = fatal_message("tauri-setup", "invalid", None, Some("access denied"));
    assert!(without.contains("unavailable"));
    assert!(without.contains("access denied"));

    let redacted = fatal_message(
      "tauri-setup",
      "YU_FM07_CERT_FILE=C:\\x\\y.pem failed",
      None,
      None,
    );
    assert!(!redacted.contains("y.pem"));
  }

  #[test]
  fn diagnostics_never_touch_the_worker_protocol_streams() {
    // `--yu-music-file-worker` speaks a length-prefixed protocol over the
    // standard streams; any stray print would corrupt it. The needles are
    // assembled at runtime so this test's own source cannot match them.
    let source = include_str!("startup_diagnostics.rs");
    let print_macro = ["print", "!"].concat();
    let standard_output = ["std", "out"].concat();
    assert!(!source.contains(&print_macro));
    assert!(!source.contains(&standard_output));
  }

  #[test]
  fn the_music_file_worker_mode_is_still_routed_from_main() {
    let main_source = include_str!("main.rs");
    assert!(main_source.contains("--yu-music-file-worker"));
    assert!(main_source.contains("run_music_file_worker"));
    let lib_source = include_str!("lib.rs");
    assert!(lib_source.contains("music_stream::run_file_worker_process"));
    // The worker mode returns before the GUI startup path, so it never opens
    // the trace or the observer.
    let worker_position = main_source.find("--yu-music-file-worker").expect("worker arg");
    let run_position = main_source.find("yu_sokai_action_lib::run()").expect("run call");
    assert!(worker_position < run_position);
  }

  #[test]
  fn the_fm07_fail_closed_contract_is_untouched() {
    let lib_source = include_str!("lib.rs");
    assert!(lib_source.contains("fm07_attestation::start_if_configured"));
    assert!(lib_source.contains("EXIT_TAURI_SETUP_FAILED"));
    assert!(lib_source.contains("fm07_attestation::ConfigurationError"));
    // A configuration error must still be fatal, never silently ignored.
    let fm07_branch = lib_source
      .find("fm07_attestation::start_if_configured")
      .expect("fm07 call");
    let branch = &lib_source[fm07_branch..];
    let branch_end = branch.find("if let Some(trace) = &boot_for_setup").unwrap_or(branch.len());
    let branch = &branch[..branch_end];
    assert!(branch.contains("report_fatal"));
  }
}
