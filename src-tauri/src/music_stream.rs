use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine as _};
use serde::{Deserialize, Serialize};
use std::{
  collections::{HashMap, HashSet, VecDeque},
  fs::{self, File, OpenOptions},
  io::{self, BufReader, Read, Seek, SeekFrom, Write},
  net::{Shutdown, TcpListener, TcpStream},
  path::{Component, Path, PathBuf},
  sync::{
    atomic::{AtomicBool, AtomicU64, AtomicUsize, Ordering},
    mpsc::{self, Receiver, SyncSender, TryRecvError, TrySendError},
    Arc, Condvar, Mutex, RwLock,
  },
    thread::{self, JoinHandle},
  time::{Duration, Instant, UNIX_EPOCH},
};
#[cfg(windows)]
use std::{ffi::OsString, os::windows::{ffi::OsStringExt, io::{AsRawHandle, AsRawSocket}}};
#[cfg(unix)]
use std::{
  ffi::CString,
  os::unix::{ffi::OsStrExt, io::{AsRawFd, FromRawFd}},
};
#[cfg(all(any(unix, windows), not(any(target_os = "android", target_os = "ios")), not(test)))]
use std::{
  io::ErrorKind,
  process::{ChildStdin, ChildStdout, Command, Stdio},
};
#[cfg(all(any(unix, windows), not(any(target_os = "android", target_os = "ios"))))]
use std::process::Child;
#[cfg(all(any(unix, windows), not(any(target_os = "android", target_os = "ios")), not(test)))]
use std::sync::OnceLock;
use tauri::{http::{header, Request, Response, StatusCode}, State};
use tauri_plugin_fs::FsExt;
use uuid::Uuid;

// This is the transfer buffer for one active HTTP response. It is deliberately
// independent from the requested range length and the file size.
pub const MUSIC_STREAM_SCHEME: &str = "yu-music";
pub const MUSIC_STREAM_IO_BUFFER_BYTES: usize = 256 * 1024;
pub const MUSIC_STREAM_WORKER_COUNT: usize = 4;
const MUSIC_STREAM_FILE_WORKER_COUNT: usize = MUSIC_STREAM_WORKER_COUNT;
const MUSIC_STREAM_FILE_QUEUE_CAPACITY: usize = MUSIC_STREAM_FILE_WORKER_COUNT * 2;
const MUSIC_STREAM_QUEUE_CAPACITY: usize = 8;
const MUSIC_STREAM_MAX_REQUEST_HEADER_BYTES: usize = 16 * 1024;
const MUSIC_STREAM_MAX_REQUESTS_PER_CONNECTION: usize = 8;
#[cfg(all(any(unix, windows), not(any(target_os = "android", target_os = "ios")), not(test)))]
const MUSIC_STREAM_READ_POLL_MS: u32 = 50;
// Parser reads are intentionally short-bounded so shutdown and peer FIN do
// not depend on a long socket timeout. The pending header buffer preserves
// slow-but-valid requests across these wakeups, while the absolute request
// deadline prevents an idle keep-alive from owning a worker forever.
const MUSIC_STREAM_READ_TIMEOUT: Duration = Duration::from_millis(50);
const MUSIC_STREAM_WRITE_TIMEOUT: Duration = Duration::from_secs(2);
const MUSIC_STREAM_REQUEST_IDLE_TIMEOUT: Duration = Duration::from_secs(5);
const MUSIC_STREAM_FILE_OPERATION_TIMEOUT: Duration = Duration::from_secs(5);
const MUSIC_SCAN_JOB_TIMEOUT: Duration = Duration::from_secs(15);
const MUSIC_SCAN_CLEANUP_GRACE: Duration = Duration::from_secs(1);
// A single physical worker also prevents raw path aliases from overlapping
// while child-side canonicalize resolves their shared target. Quarantine keeps
// this slot occupied until try_wait observes and reaps the process.
const MUSIC_SCAN_PHYSICAL_JOB_LIMIT: usize = 1;
const MUSIC_FILE_REAPER_SLOT_LIMIT: usize = MUSIC_STREAM_FILE_WORKER_COUNT;
const MUSIC_SCAN_JOB_HISTORY_LIMIT: usize = 128;
const MUSIC_SCAN_FRAME_MAX_BYTES: usize = 256 * 1024;
const MUSIC_SCAN_TOTAL_MAX_BYTES: usize = 64 * 1024 * 1024;
const MUSIC_SCAN_RECORD_MAX_COUNT: usize = 50_000;
const MUSIC_SCAN_DIRECTORY_ENTRY_MAX_COUNT: usize = 50_000;
#[cfg(all(any(unix, windows), not(any(target_os = "android", target_os = "ios")), not(test)))]
const MUSIC_STREAM_IDENTITY_OPERATION_TIMEOUT: Duration = Duration::from_secs(1);
#[cfg(all(any(unix, windows), not(any(target_os = "android", target_os = "ios")), not(test)))]
const MUSIC_FILE_WORKER_MAX_PATH_BYTES: usize = 64 * 1024;

// Retained only for the explicit non-production legacy benchmark transport
// below. Normal playback uses MusicStreamServer and its unbounded HTTP range
// body instead.
const LEGACY_OPEN_RANGE_CHUNK_BYTES: u64 = 8 * 1024 * 1024;

const AUDIO_EXTENSIONS: &[&str] = &["mp3", "m4a", "aac", "wav", "ogg", "flac"];

#[cfg(all(any(unix, windows), not(any(target_os = "android", target_os = "ios"))))]
struct NativeMusicScanJob {
  id: String,
  operation: String,
  raw_root_key: String,
  root_owner: String,
  flight_owner: String,
  generation: u64,
  deadline: Instant,
  cancelled: AtomicBool,
  expired: AtomicBool,
  worker_done: AtomicBool,
  physical_drained: AtomicBool,
  process_success: AtomicBool,
  kill_requested: AtomicBool,
  stop_requested_at: Mutex<Option<Instant>>,
  finish_requested_at: Mutex<Option<Instant>>,
  kill_requested_at: Mutex<Option<Instant>>,
  child: Mutex<Option<Child>>,
  canonical_root: Mutex<Option<String>>,
  terminal: Mutex<NativeMusicScanTerminal>,
  wait_lock: Mutex<()>,
  changed: Condvar,
}

#[cfg(all(any(unix, windows), not(any(target_os = "android", target_os = "ios"))))]
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum NativeMusicScanTerminal {
  Running,
  Cancelled,
  TimedOut,
  Failed,
  Complete,
  GrantIssued,
}

#[derive(Debug, Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct NativeMusicScanJobStatus {
  pub job_id: String,
  pub state: String,
  pub physical_state: String,
  pub physical_drained: bool,
  pub cancel_requested: bool,
}

#[cfg(all(any(unix, windows), not(any(target_os = "android", target_os = "ios"))))]
struct NativeMusicScanRegistry {
  active: HashMap<String, Arc<NativeMusicScanJob>>,
  raw_roots: HashMap<String, String>,
  canonical_roots: HashMap<String, String>,
  history: VecDeque<Arc<NativeMusicScanJob>>,
  cancel_tombstones: VecDeque<NativeMusicScanCancelTombstone>,
}

#[cfg(all(any(unix, windows), not(any(target_os = "android", target_os = "ios"))))]
struct NativeMusicScanCancelTombstone {
  job_id: String,
  root_owner: String,
  flight_owner: String,
  generation: u64,
}

#[cfg(all(any(unix, windows), not(any(target_os = "android", target_os = "ios"))))]
struct NativeMusicScanSupervisor {
  registry: Mutex<NativeMusicScanRegistry>,
  file_reapers: Mutex<Vec<Child>>,
  file_reader_slots: AtomicUsize,
  stopping: AtomicBool,
}

#[cfg(all(any(unix, windows), not(any(target_os = "android", target_os = "ios")), not(test)))]
fn shared_music_scan_supervisor() -> Arc<NativeMusicScanSupervisor> {
  static SUPERVISOR: OnceLock<Arc<NativeMusicScanSupervisor>> = OnceLock::new();
  SUPERVISOR.get_or_init(NativeMusicScanSupervisor::start).clone()
}

#[cfg(all(any(unix, windows), not(any(target_os = "android", target_os = "ios"))))]
impl NativeMusicScanSupervisor {
  fn start() -> Arc<Self> {
    let supervisor = Arc::new(Self {
      registry: Mutex::new(NativeMusicScanRegistry {
        active: HashMap::new(),
        raw_roots: HashMap::new(),
        canonical_roots: HashMap::new(),
        history: VecDeque::new(),
        cancel_tombstones: VecDeque::new(),
      }),
      file_reapers: Mutex::new(Vec::new()),
      file_reader_slots: AtomicUsize::new(0),
      stopping: AtomicBool::new(false),
    });
    let monitor = supervisor.clone();
    if thread::Builder::new()
      .name("yu-music-scan-supervisor".to_string())
      .spawn(move || monitor.monitor_loop())
      .is_err()
    {
      // Fail closed: a process worker must never be admitted without the one
      // bounded owner that can kill/reap it and release its physical slot.
      supervisor.stopping.store(true, Ordering::Release);
    }
    supervisor
  }

  fn reserve(
    &self,
    job_id: String,
    operation: &str,
    raw_root: &str,
    root_owner: String,
    flight_owner: String,
    generation: u64,
  ) -> Result<Arc<NativeMusicScanJob>, MusicNativeError> {
    let raw_root_key = normalize_music_root_key(raw_root);
    let mut registry = self.registry.lock().map_err(|_| MusicNativeError::new("NATIVE_BUSY", "scan", 503, true, "Music scan admission is unavailable"))?;
    if self.stopping.load(Ordering::Acquire) {
      return Err(MusicNativeError::new("NATIVE_BUSY", "scan", 503, true, "Music scan service is stopping"));
    }
    if let Some(tombstone) = registry.cancel_tombstones.iter().find(|item| item.job_id == job_id) {
      if tombstone.root_owner == root_owner && tombstone.flight_owner == flight_owner && tombstone.generation == generation {
        return Err(MusicNativeError::new("NATIVE_CANCELLED", operation, 499, false, "Music folder operation was cancelled before worker admission"));
      }
      return Err(MusicNativeError::new("NATIVE_INVALID_REQUEST", operation, 400, false, "Music scan owner does not match the cancelled job"));
    }
    if registry.active.len() >= MUSIC_SCAN_PHYSICAL_JOB_LIMIT || registry.raw_roots.contains_key(&raw_root_key) {
      return Err(MusicNativeError::new("NATIVE_BUSY", "scan", 503, true, "Music folder already has an active scan"));
    }
    if registry.active.contains_key(&job_id) || registry.history.iter().any(|job| job.id == job_id) {
      return Err(MusicNativeError::new("NATIVE_INVALID_REQUEST", "scan", 400, false, "Music scan job identity was reused"));
    }
    let job = Arc::new(NativeMusicScanJob {
      id: job_id.clone(),
      operation: operation.to_string(),
      raw_root_key: raw_root_key.clone(),
      root_owner,
      flight_owner,
      generation,
      deadline: Instant::now() + MUSIC_SCAN_JOB_TIMEOUT,
      cancelled: AtomicBool::new(false),
      expired: AtomicBool::new(false),
      worker_done: AtomicBool::new(false),
      physical_drained: AtomicBool::new(false),
      process_success: AtomicBool::new(false),
      kill_requested: AtomicBool::new(false),
      stop_requested_at: Mutex::new(None),
      finish_requested_at: Mutex::new(None),
      kill_requested_at: Mutex::new(None),
      child: Mutex::new(None),
      canonical_root: Mutex::new(None),
      terminal: Mutex::new(NativeMusicScanTerminal::Running),
      wait_lock: Mutex::new(()),
      changed: Condvar::new(),
    });
    registry.raw_roots.insert(raw_root_key, job_id.clone());
    registry.active.insert(job_id, job.clone());
    Ok(job)
  }

  fn attach_canonical_root(&self, job: &Arc<NativeMusicScanJob>, root: &Path) -> Result<(), MusicNativeError> {
    let key = normalize_music_root_key(&root.to_string_lossy());
    let mut registry = self.registry.lock().map_err(|_| MusicNativeError::new("NATIVE_BUSY", "scan", 503, true, "Music scan ownership is unavailable"))?;
    if registry.canonical_roots.get(&key).is_some_and(|owner| owner != &job.id) {
      return Err(MusicNativeError::new("NATIVE_BUSY", "scan", 503, true, "Music folder already has a physical scan owner"));
    }
    if job.cancelled.load(Ordering::Acquire) || Instant::now() >= job.deadline {
      return Err(job.native_error(&job.operation));
    }
    registry.canonical_roots.insert(key, job.id.clone());
    *job.canonical_root.lock().map_err(|_| MusicNativeError::new("NATIVE_BUSY", "scan", 503, true, "Music scan ownership is unavailable"))? = Some(root.to_string_lossy().into_owned());
    Ok(())
  }

  fn attach_child(&self, job: &Arc<NativeMusicScanJob>, child: Child) -> io::Result<()> {
    let mut slot = job.child.lock().map_err(|_| io::Error::new(io::ErrorKind::Other, "music scan process owner is unavailable"))?;
    if slot.is_some() {
      return Err(io::Error::new(io::ErrorKind::AlreadyExists, "music scan worker is already attached"));
    }
    *slot = Some(child);
    Ok(())
  }

  fn reserve_file_reader_slot(&self) -> io::Result<()> {
    if self.stopping.load(Ordering::Acquire) {
      return Err(io::Error::new(io::ErrorKind::BrokenPipe, "music file worker supervisor is stopping"));
    }
    let mut active = self.file_reader_slots.load(Ordering::Acquire);
    loop {
      if active >= MUSIC_FILE_REAPER_SLOT_LIMIT {
        return Err(io::Error::new(io::ErrorKind::WouldBlock, "music file worker capacity is quarantined"));
      }
      match self.file_reader_slots.compare_exchange_weak(active, active + 1, Ordering::AcqRel, Ordering::Acquire) {
        Ok(_) => return Ok(()),
        Err(next) => active = next,
      }
    }
  }

  fn release_file_reader_slot(&self) {
    let _ = self.file_reader_slots.fetch_update(Ordering::AcqRel, Ordering::Acquire, |active| active.checked_sub(1));
  }

  fn retain_file_reader_for_reap(&self, child: Child) {
    // A caller transfers an already-killed process here after a bounded local
    // reap attempt. The slot stays occupied until this one supervisor observes
    // and reaps the process; new file workers cannot grow an unbounded orphan
    // list because admission reserves from the same four physical slots.
    let mut reapers = self.file_reapers.lock().unwrap_or_else(|poisoned| poisoned.into_inner());
    reapers.push(child);
  }

  fn stop_file_reader(&self, mut child: Child) {
    let _ = child.kill();
    let reap_by = Instant::now() + MUSIC_SCAN_CLEANUP_GRACE;
    loop {
      match child.try_wait() {
        Ok(Some(_)) => {
          self.release_file_reader_slot();
          return;
        }
        Ok(None) if Instant::now() < reap_by => thread::sleep(Duration::from_millis(10)),
        Ok(None) | Err(_) => {
          self.retain_file_reader_for_reap(child);
          return;
        }
      }
    }
  }

  fn reap_file_readers(&self, shutting_down: bool) {
    let mut reapers = self.file_reapers.lock().unwrap_or_else(|poisoned| poisoned.into_inner());
    let mut index = 0;
    while index < reapers.len() {
      let child = &mut reapers[index];
      if shutting_down { let _ = child.kill(); }
      match child.try_wait() {
        Ok(Some(_)) => {
          reapers.swap_remove(index);
          self.release_file_reader_slot();
        }
        Ok(None) | Err(_) => index += 1,
      }
    }
  }

  fn status(&self, job_id: &str, root_owner: &str, flight_owner: &str, generation: u64) -> Result<NativeMusicScanJobStatus, MusicNativeError> {
    let job = self.registry.lock().ok().and_then(|registry| {
      registry.active.get(job_id).or_else(|| registry.history.iter().find(|job| job.id == job_id)).cloned()
    });
    if let Some(job) = job {
      if !job.owners_match(root_owner, flight_owner, generation) {
        return Err(MusicNativeError::new("NATIVE_INVALID_REQUEST", &job.operation, 400, false, "Music scan owner does not match"));
      }
      return Ok(job.status());
    }
    if let Some(tombstone) = self.registry.lock().ok().and_then(|registry| registry.cancel_tombstones.iter().find(|item| item.job_id == job_id).map(|item| (item.root_owner.clone(), item.flight_owner.clone(), item.generation))) {
      if tombstone.0 != root_owner || tombstone.1 != flight_owner || tombstone.2 != generation {
        return Err(MusicNativeError::new("NATIVE_INVALID_REQUEST", "scan", 400, false, "Music scan owner does not match"));
      }
      return Ok(NativeMusicScanJobStatus {
        job_id: job_id.to_string(),
        state: "NATIVE_CANCELLED".to_string(),
        physical_state: "DRAINED".to_string(),
        physical_drained: true,
        cancel_requested: true,
      });
    }
    Ok(NativeMusicScanJobStatus {
      job_id: job_id.to_string(),
      state: "UNKNOWN".to_string(),
      physical_state: "DRAINED".to_string(),
      physical_drained: true,
      cancel_requested: false,
    })
  }

  fn cancel(&self, job_id: &str, root_owner: &str, flight_owner: &str, generation: u64) -> Result<NativeMusicScanJobStatus, MusicNativeError> {
    let mut registry = self.registry.lock().map_err(|_| MusicNativeError::new("NATIVE_BUSY", "scan", 503, true, "Music scan ownership is unavailable"))?;
    let job = registry.active.get(job_id).or_else(|| registry.history.iter().find(|job| job.id == job_id)).cloned();
    if let Some(job) = job {
      drop(registry);
      if !job.owners_match(root_owner, flight_owner, generation) {
        return Err(MusicNativeError::new("NATIVE_INVALID_REQUEST", &job.operation, 400, false, "Music scan owner does not match"));
      }
      job.request_cancel();
      return Ok(job.status());
    }
    if let Some(existing) = registry.cancel_tombstones.iter().find(|item| item.job_id == job_id) {
      if existing.root_owner != root_owner || existing.flight_owner != flight_owner || existing.generation != generation {
        return Err(MusicNativeError::new("NATIVE_INVALID_REQUEST", "scan", 400, false, "Music scan owner does not match"));
      }
    } else {
      registry.cancel_tombstones.push_back(NativeMusicScanCancelTombstone {
        job_id: job_id.to_string(),
        root_owner: root_owner.to_string(),
        flight_owner: flight_owner.to_string(),
        generation,
      });
      while registry.cancel_tombstones.len() > MUSIC_SCAN_JOB_HISTORY_LIMIT { registry.cancel_tombstones.pop_front(); }
    }
    drop(registry);
    Ok(NativeMusicScanJobStatus {
      job_id: job_id.to_string(),
      state: "NATIVE_CANCELLED".to_string(),
      physical_state: "DRAINED".to_string(),
      physical_drained: true,
      cancel_requested: true,
    })
  }

  fn shutdown(&self) {
    self.stopping.store(true, Ordering::Release);
    let jobs = self.registry.lock().map(|registry| registry.active.values().cloned().collect::<Vec<_>>()).unwrap_or_default();
    for job in jobs { job.request_cancel(); }
    self.reap_file_readers(true);
  }

  fn monitor_loop(self: Arc<Self>) {
    loop {
      let jobs = self.registry.lock().map(|registry| registry.active.values().cloned().collect::<Vec<_>>()).unwrap_or_default();
      for job in jobs { job.supervisor_tick(self.stopping.load(Ordering::Acquire)); }
      self.reap_file_readers(self.stopping.load(Ordering::Acquire));
      self.release_drained_jobs();
      if self.stopping.load(Ordering::Acquire)
        && self.registry.lock().map(|registry| registry.active.is_empty()).unwrap_or(true)
        && self.file_reapers.lock().map(|reapers| reapers.is_empty()).unwrap_or(false)
        && self.file_reader_slots.load(Ordering::Acquire) == 0
      {
        break;
      }
      thread::sleep(Duration::from_millis(25));
    }
  }

  fn release_drained_jobs(&self) {
    let Ok(mut registry) = self.registry.lock() else { return; };
    let drained = registry.active.values()
      .filter(|job| job.worker_done.load(Ordering::Acquire) && job.physical_drained.load(Ordering::Acquire))
      .map(|job| job.id.clone())
      .collect::<Vec<_>>();
    for job_id in drained {
      if let Some(job) = registry.active.remove(&job_id) {
        registry.raw_roots.remove(&job.raw_root_key);
        if let Some(root) = job.canonical_root.lock().ok().and_then(|root| root.clone()) {
          registry.canonical_roots.remove(&normalize_music_root_key(&root));
        }
        registry.history.push_back(job);
      }
    }
    while registry.history.len() > MUSIC_SCAN_JOB_HISTORY_LIMIT { registry.history.pop_front(); }
  }
}

#[cfg(all(any(unix, windows), not(any(target_os = "android", target_os = "ios"))))]
impl NativeMusicScanJob {
  fn owners_match(&self, root_owner: &str, flight_owner: &str, generation: u64) -> bool {
    self.root_owner == root_owner && self.flight_owner == flight_owner && self.generation == generation
  }

  fn native_error(&self, operation: &str) -> MusicNativeError {
    if self.expired.load(Ordering::Acquire) || Instant::now() >= self.deadline {
      MusicNativeError::new("NATIVE_TIMED_OUT", operation, 504, true, "Music folder operation timed out")
    } else if self.cancelled.load(Ordering::Acquire) {
      MusicNativeError::new("NATIVE_CANCELLED", operation, 499, false, "Music folder operation was cancelled")
    } else {
      // Do not relock terminal here: callers may already hold that mutex while
      // fencing a grant or transitioning a completed result.
      MusicNativeError::new("NATIVE_IO", operation, 503, true, "Music folder worker failed")
    }
  }

  fn request_cancel(&self) {
    let Ok(mut terminal) = self.terminal.lock() else { return; };
    if *terminal == NativeMusicScanTerminal::GrantIssued { return; }
    if *terminal == NativeMusicScanTerminal::Running || *terminal == NativeMusicScanTerminal::Complete {
      *terminal = NativeMusicScanTerminal::Cancelled;
      self.cancelled.store(true, Ordering::Release);
      if let Ok(mut time) = self.stop_requested_at.lock() { if time.is_none() { *time = Some(Instant::now()); } }
      self.changed.notify_all();
    }
  }

  fn is_cancelled_or_expired(&self) -> bool {
    if Instant::now() >= self.deadline {
      self.expired.store(true, Ordering::Release);
      self.cancelled.store(true, Ordering::Release);
      if let Ok(mut terminal) = self.terminal.try_lock() {
        if *terminal == NativeMusicScanTerminal::Running { *terminal = NativeMusicScanTerminal::TimedOut; }
      }
      if let Ok(mut time) = self.stop_requested_at.lock() { if time.is_none() { *time = Some(Instant::now()); } }
    }
    self.cancelled.load(Ordering::Acquire) || self.expired.load(Ordering::Acquire)
  }

  fn mark_worker_done(&self) {
    if !self.worker_done.swap(true, Ordering::AcqRel) {
      if let Ok(mut finish) = self.finish_requested_at.lock() {
        if finish.is_none() { *finish = Some(Instant::now()); }
      }
    }
    self.changed.notify_all();
  }

  fn request_finish(&self) {
    if let Ok(mut finish) = self.finish_requested_at.lock() {
      if finish.is_none() { *finish = Some(Instant::now()); }
    }
  }

  fn timeout(&self) {
    self.expired.store(true, Ordering::Release);
    self.cancelled.store(true, Ordering::Release);
    if let Ok(mut terminal) = self.terminal.lock() {
      if *terminal == NativeMusicScanTerminal::Running { *terminal = NativeMusicScanTerminal::TimedOut; }
    }
    if let Ok(mut time) = self.stop_requested_at.lock() { if time.is_none() { *time = Some(Instant::now()); } }
    self.changed.notify_all();
  }

  fn fail(&self) {
    if let Ok(mut terminal) = self.terminal.lock() {
      if *terminal == NativeMusicScanTerminal::Running { *terminal = NativeMusicScanTerminal::Failed; }
    }
    if let Ok(mut time) = self.stop_requested_at.lock() { if time.is_none() { *time = Some(Instant::now()); } }
    self.changed.notify_all();
  }

  fn wait_for_physical_drain(&self, timeout: Duration) -> bool {
    let until = Instant::now() + timeout;
    let Ok(mut guard) = self.wait_lock.lock() else { return false; };
    while !self.worker_done.load(Ordering::Acquire) || !self.physical_drained.load(Ordering::Acquire) {
      let remaining = until.saturating_duration_since(Instant::now());
      if remaining.is_zero() { return false; }
      match self.changed.wait_timeout(guard, remaining.min(Duration::from_millis(50))) {
        Ok((next, _)) => guard = next,
        Err(_) => return false,
      }
    }
    true
  }

  fn mark_complete(&self) -> Result<(), MusicNativeError> {
    let mut terminal = self.terminal.lock().map_err(|_| MusicNativeError::new("NATIVE_BUSY", "scan", 503, true, "Music scan owner is unavailable"))?;
    if self.is_cancelled_or_expired() { return Err(self.native_error("scan")); }
    if *terminal != NativeMusicScanTerminal::Running {
      return Err(self.native_error("scan"));
    }
    *terminal = NativeMusicScanTerminal::Complete;
    Ok(())
  }

  fn mark_grant_issued<T>(&self, operation: &str, issue: impl FnOnce() -> T) -> Result<T, MusicNativeError> {
    let mut terminal = self.terminal.lock().map_err(|_| MusicNativeError::new("NATIVE_BUSY", operation, 503, true, "Music scan owner is unavailable"))?;
    if self.is_cancelled_or_expired() || *terminal != NativeMusicScanTerminal::Complete {
      return Err(self.native_error(operation));
    }
    *terminal = NativeMusicScanTerminal::GrantIssued;
    Ok(issue())
  }

  fn status(&self) -> NativeMusicScanJobStatus {
    let terminal = self.terminal.lock().map(|state| *state).unwrap_or(NativeMusicScanTerminal::Failed);
    let physical_drained = self.physical_drained.load(Ordering::Acquire);
    let child_attached = self.child.lock().map(|child| child.is_some()).unwrap_or(true);
    let stop_requested_at = self.stop_requested_at.lock().ok().and_then(|time| *time);
    let physical_state = if physical_drained { "DRAINED" }
      else if stop_requested_at.is_some_and(|time| time.elapsed() >= MUSIC_SCAN_CLEANUP_GRACE) { "QUARANTINED" }
      else if stop_requested_at.is_some() { "TERMINATING" }
      else if child_attached { "RUNNING" }
      else { "RESERVED" };
    let state = match terminal {
      NativeMusicScanTerminal::Running => "RUNNING",
      NativeMusicScanTerminal::Cancelled => "NATIVE_CANCELLED",
      NativeMusicScanTerminal::TimedOut => "NATIVE_TIMED_OUT",
      NativeMusicScanTerminal::Failed => "FAILED",
      NativeMusicScanTerminal::Complete => "COMPLETE",
      NativeMusicScanTerminal::GrantIssued => "GRANTED",
    };
    NativeMusicScanJobStatus {
      job_id: self.id.clone(),
      state: state.to_string(),
      physical_state: physical_state.to_string(),
      physical_drained,
      cancel_requested: self.cancelled.load(Ordering::Acquire),
    }
  }

  fn supervisor_tick(&self, shutting_down: bool) {
    let timed_out = Instant::now() >= self.deadline;
    if timed_out {
      self.expired.store(true, Ordering::Release);
      self.cancelled.store(true, Ordering::Release);
      if let Ok(mut terminal) = self.terminal.lock() {
        if *terminal == NativeMusicScanTerminal::Running { *terminal = NativeMusicScanTerminal::TimedOut; }
      }
      if let Ok(mut time) = self.stop_requested_at.lock() { if time.is_none() { *time = Some(Instant::now()); } }
    }
    let failed = self.terminal.lock().map(|terminal| *terminal == NativeMusicScanTerminal::Failed).unwrap_or(true);
    let cancelled = self.cancelled.load(Ordering::Acquire) || timed_out || shutting_down || failed;
    let finish_requested = self.finish_requested_at.lock().ok().and_then(|value| *value);
    let cleanup_elapsed = finish_requested.is_some_and(|time| time.elapsed() >= MUSIC_SCAN_CLEANUP_GRACE);
    let should_kill = cancelled || cleanup_elapsed;
    let Ok(mut child) = self.child.lock() else { return; };
    let Some(process) = child.as_mut() else {
      if self.worker_done.load(Ordering::Acquire) {
        self.physical_drained.store(true, Ordering::Release);
        self.changed.notify_all();
      }
      return;
    };
    if should_kill {
      if !self.kill_requested.swap(true, Ordering::AcqRel) {
        if let Ok(mut time) = self.kill_requested_at.lock() { *time = Some(Instant::now()); }
      }
      let _ = process.kill();
    }
    match process.try_wait() {
      Ok(Some(status)) => {
        child.take();
        self.process_success.store(status.success(), Ordering::Release);
        self.physical_drained.store(true, Ordering::Release);
        self.changed.notify_all();
      }
      Ok(None) => {}
      Err(_) => {
        if !self.kill_requested.swap(true, Ordering::AcqRel) {
          if let Ok(mut time) = self.kill_requested_at.lock() { *time = Some(Instant::now()); }
        }
        if let Some(process) = child.as_mut() { let _ = process.kill(); }
      }
    }
  }
}

#[cfg(all(any(unix, windows), not(any(target_os = "android", target_os = "ios"))))]
fn normalize_music_root_key(raw: &str) -> String {
  let normalized = PathBuf::from(raw.trim()).components().collect::<PathBuf>().to_string_lossy().replace('\\', "/");
  if cfg!(windows) { normalized.to_lowercase() } else { normalized }
}

#[derive(Clone)]
pub struct MusicStreamState {
  grants: Arc<RwLock<HashMap<String, MusicStreamGrant>>>,
  metrics: Arc<StreamMetrics>,
  #[cfg(all(any(unix, windows), not(any(target_os = "android", target_os = "ios")), not(test)))]
  scan_jobs: Arc<NativeMusicScanSupervisor>,
}

impl Default for MusicStreamState {
  fn default() -> Self {
    Self {
      grants: Arc::new(RwLock::new(HashMap::new())),
      metrics: Arc::new(StreamMetrics::default()),
      #[cfg(all(any(unix, windows), not(any(target_os = "android", target_os = "ios")), not(test)))]
      scan_jobs: shared_music_scan_supervisor(),
    }
  }
}

impl MusicStreamState {
  fn root_for_token(&self, token: &str) -> Option<PathBuf> {
    self.grants.read().ok()?.get(token).map(|grant| grant.root.clone())
  }

  fn acquire_operation(&self) -> Option<OperationLease> {
    let lifecycle = Arc::new(ConnectionLifecycle::default());
    let id = self.metrics.register_operation(lifecycle.clone())?;
    Some(OperationLease { id, lifecycle, metrics: self.metrics.clone() })
  }

  fn acquire_grant_operation(&self, token: &str) -> Option<(PathBuf, OperationLease)> {
    let grants = self.grants.read().ok()?;
    let root = grants.get(token)?.root.clone();
    let lifecycle = Arc::new(ConnectionLifecycle::default());
    let id = self.metrics.register_grant_operation(token, lifecycle.clone())?;
    Some((root, OperationLease { id, lifecycle, metrics: self.metrics.clone() }))
  }

  fn associate_connection_grant(&self, token: &str, lifecycle: &Arc<ConnectionLifecycle>) -> bool {
    let grants = match self.grants.read() {
      Ok(grants) => grants,
      Err(_) => return false,
    };
    if !grants.contains_key(token) {
      return false;
    }
    lifecycle.associate_grant_token(token);
    true
  }

  fn revoke_grant(&self, token: &str) -> bool {
    let removed = self.grants.write()
      .map(|mut grants| grants.remove(token).is_some())
      .unwrap_or(false);
    if removed {
      // The grant write lock is released before waiting so request admission
      // can observe the revocation and fail closed. Connections that admitted
      // this token before removal are cancelled and joined by the registry
      // barrier below.
      self.metrics.cancel_and_wait_for_grant(token);
    }
    removed
  }
}

pub fn shutdown_music_scan_jobs(state: &MusicStreamState) {
  #[cfg(all(any(unix, windows), not(any(target_os = "android", target_os = "ios")), not(test)))]
  state.scan_jobs.shutdown();
  #[cfg(not(all(any(unix, windows), not(any(target_os = "android", target_os = "ios")), not(test))))]
  let _ = state;
}

struct OperationLease {
  id: u64,
  lifecycle: Arc<ConnectionLifecycle>,
  metrics: Arc<StreamMetrics>,
}

impl Drop for OperationLease {
  fn drop(&mut self) {
    self.metrics.unregister_connection(self.id);
  }
}

#[derive(Debug, Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct MusicStreamInfo {
  pub origin: String,
  pub transport: String,
  pub io_buffer_bytes: usize,
  pub max_active_streams: usize,
  pub active_streams: usize,
  pub total_requests: u64,
  pub bytes_streamed: u64,
  pub cancelled_requests: u64,
  pub last_time_to_first_body_chunk_ms: u64,
}

#[repr(u8)]
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum ConnectionStage {
  Accepted = 0,
  Queued = 1,
  RequestParsing = 2,
  ActiveStreaming = 3,
  FileReadPending = 4,
  ResponseWritePending = 5,
  KeepAliveWaiting = 6,
  Closed = 7,
}

impl ConnectionStage {
  fn from_raw(value: u8) -> Self {
    match value {
      0 => Self::Accepted,
      1 => Self::Queued,
      2 => Self::RequestParsing,
      3 => Self::ActiveStreaming,
      4 => Self::FileReadPending,
      5 => Self::ResponseWritePending,
      6 => Self::KeepAliveWaiting,
      _ => Self::Closed,
    }
  }
}

struct ConnectionLifecycle {
  stage: AtomicUsize,
  cancelled: AtomicBool,
  socket: Mutex<Option<TcpStream>>,
  grant_tokens: Mutex<HashSet<String>>,
}

impl Default for ConnectionLifecycle {
  fn default() -> Self {
    Self {
      stage: AtomicUsize::new(ConnectionStage::Accepted as usize),
      cancelled: AtomicBool::new(false),
      socket: Mutex::new(None),
      grant_tokens: Mutex::new(HashSet::new()),
    }
  }
}

impl ConnectionLifecycle {
  fn new(stream: &TcpStream) -> io::Result<Self> {
    let lifecycle = Self {
      socket: Mutex::new(Some(stream.try_clone()?)),
      ..Self::default()
    };
    Ok(lifecycle)
  }

  fn stage(&self) -> ConnectionStage {
    ConnectionStage::from_raw(self.stage.load(Ordering::Acquire) as u8)
  }

  fn set_stage(&self, stage: ConnectionStage) {
    let mut current = self.stage() as usize;
    loop {
      if ConnectionStage::from_raw(current as u8) == ConnectionStage::Closed {
        return;
      }
      match self.stage.compare_exchange_weak(
        current,
        stage as usize,
        Ordering::AcqRel,
        Ordering::Acquire,
      ) {
        Ok(_) => return,
        Err(next) => current = next,
      }
    }
  }

  fn is_cancelled(&self) -> bool {
    self.cancelled.load(Ordering::Acquire)
  }

  fn cancel(&self) {
    self.cancelled.store(true, Ordering::Release);
    self.stage.store(ConnectionStage::Closed as usize, Ordering::Release);
    let socket = match self.socket.lock() {
      Ok(mut socket) => socket.take(),
      Err(poisoned) => poisoned.into_inner().take(),
    };
    if let Some(socket) = socket {
      let _ = socket.shutdown(Shutdown::Both);
    }
  }

  fn close(&self) {
    self.cancel();
  }

  fn associate_grant_token(&self, token: &str) {
    match self.grant_tokens.lock() {
      Ok(mut tokens) => {
        tokens.insert(token.to_string());
      }
      Err(poisoned) => {
        poisoned.into_inner().insert(token.to_string());
      }
    }
  }

  fn serves_grant(&self, token: &str) -> bool {
    match self.grant_tokens.lock() {
      Ok(tokens) => tokens.contains(token),
      Err(poisoned) => poisoned.into_inner().contains(token),
    }
  }
}

#[derive(Debug, PartialEq, Eq)]
enum ConnectionRegistrationError {
  Shutdown,
  RegistryUnavailable,
}

#[derive(Default)]
struct StreamMetrics {
  next_request_id: AtomicU64,
  next_connection_id: AtomicU64,
  total_requests: AtomicU64,
  active_streams: AtomicUsize,
  max_active_streams: AtomicUsize,
  bytes_streamed: AtomicU64,
  cancelled_requests: AtomicU64,
  last_time_to_first_body_chunk_ms: AtomicU64,
  shutdown_requested: AtomicBool,
  connections: Mutex<HashMap<u64, Arc<ConnectionLifecycle>>>,
  connections_changed: Condvar,
}

impl StreamMetrics {
  fn begin_request(&self) -> u64 {
    self.total_requests.fetch_add(1, Ordering::Relaxed);
    self.next_request_id.fetch_add(1, Ordering::Relaxed) + 1
  }

  fn stream_started(&self) {
    let active = self.active_streams.fetch_add(1, Ordering::Relaxed) + 1;
    let mut current = self.max_active_streams.load(Ordering::Relaxed);
    while active > current {
      match self.max_active_streams.compare_exchange_weak(
        current,
        active,
        Ordering::Relaxed,
        Ordering::Relaxed,
      ) {
        Ok(_) => break,
        Err(next) => current = next,
      }
    }
  }

  fn stream_finished(&self, bytes: u64, first_body_chunk: Option<Duration>, cancelled: bool) {
    self.active_streams.fetch_sub(1, Ordering::Relaxed);
    self.bytes_streamed.fetch_add(bytes, Ordering::Relaxed);
    if let Some(duration) = first_body_chunk {
      self.last_time_to_first_body_chunk_ms.store(duration.as_millis().min(u128::from(u64::MAX)) as u64, Ordering::Relaxed);
    }
    if cancelled {
      self.cancelled_requests.fetch_add(1, Ordering::Relaxed);
    }
  }

  fn request_shutdown(&self) {
    self.shutdown_requested.store(true, Ordering::Release);
    let connections = match self.connections.lock() {
      Ok(connections) => connections,
      Err(poisoned) => poisoned.into_inner(),
    };
    for connection in connections.values() {
      connection.cancel();
    }
  }

  fn shutdown_requested(&self) -> bool {
    self.shutdown_requested.load(Ordering::Acquire)
  }

  fn register_connection(&self, stream: &TcpStream) -> Result<(u64, Arc<ConnectionLifecycle>), ConnectionRegistrationError> {
    if self.shutdown_requested() {
      return Err(ConnectionRegistrationError::Shutdown);
    }
    let lifecycle = Arc::new(ConnectionLifecycle::new(stream).map_err(|_| ConnectionRegistrationError::RegistryUnavailable)?);
    let connection_id = self.next_connection_id.fetch_add(1, Ordering::Relaxed) + 1;
    let mut connections = self.connections.lock().map_err(|_| ConnectionRegistrationError::RegistryUnavailable)?;
    if self.shutdown_requested() {
      lifecycle.cancel();
      return Err(ConnectionRegistrationError::Shutdown);
    }
    connections.insert(connection_id, lifecycle.clone());
    Ok((connection_id, lifecycle))
  }

  fn unregister_connection(&self, connection_id: u64) {
    let mut connections = match self.connections.lock() {
      Ok(connections) => connections,
      Err(poisoned) => poisoned.into_inner(),
    };
    if let Some(connection) = connections.remove(&connection_id) {
      connection.close();
    }
    self.connections_changed.notify_all();
  }

  fn register_operation(&self, lifecycle: Arc<ConnectionLifecycle>) -> Option<u64> {
    if self.shutdown_requested() {
      return None;
    }
    let connection_id = self.next_connection_id.fetch_add(1, Ordering::Relaxed) + 1;
    let mut connections = self.connections.lock().ok()?;
    if self.shutdown_requested() {
      lifecycle.cancel();
      return None;
    }
    connections.insert(connection_id, lifecycle);
    Some(connection_id)
  }

  fn register_grant_operation(&self, token: &str, lifecycle: Arc<ConnectionLifecycle>) -> Option<u64> {
    if self.shutdown_requested() {
      return None;
    }
    lifecycle.associate_grant_token(token);
    self.register_operation(lifecycle)
  }

  fn cancel_and_wait_for_grant(&self, token: &str) {
    let mut connections = match self.connections.lock() {
      Ok(connections) => connections,
      Err(poisoned) => poisoned.into_inner(),
    };
    loop {
      let mut found = false;
      for connection in connections.values() {
        if connection.serves_grant(token) {
          found = true;
          connection.cancel();
        }
      }
      if !found {
        return;
      }
      connections = match self.connections_changed.wait(connections) {
        Ok(connections) => connections,
        Err(poisoned) => poisoned.into_inner(),
      };
    }
  }

  fn cancel_and_wait_for_all(&self) {
    let mut connections = match self.connections.lock() {
      Ok(connections) => connections,
      Err(poisoned) => poisoned.into_inner(),
    };
    loop {
      if connections.is_empty() {
        return;
      }
      for connection in connections.values() {
        connection.cancel();
      }
      connections = match self.connections_changed.wait(connections) {
        Ok(connections) => connections,
        Err(poisoned) => poisoned.into_inner(),
      };
    }
  }
}

enum StreamJob {
  Connection(ConnectionJob),
  Shutdown,
}

type FileIoOperation = Box<dyn FnOnce() + Send + 'static>;

// Every desktop file connection owns one helper process whose validated open,
// metadata, and read syscalls can be killed/reaped on cancellation. The
// process is reused for range chunks and keep-alive requests on that
// connection. A fixed, server-owned pool bounds active sessions and keeps
// every connection/helper handle under the stream server's lifecycle. No
// thread or process is created per range read or HTTP request.
struct FileIoPool {
  sender: Mutex<Option<SyncSender<FileIoOperation>>>,
  shutdown: AtomicBool,
  workers: Mutex<Vec<JoinHandle<()>>>,
}

impl FileIoPool {
  fn start() -> io::Result<Arc<Self>> {
    let (sender, receiver) = mpsc::sync_channel::<FileIoOperation>(MUSIC_STREAM_FILE_QUEUE_CAPACITY);
    let receiver = Arc::new(Mutex::new(receiver));
    let mut workers: Vec<JoinHandle<()>> = Vec::with_capacity(MUSIC_STREAM_FILE_WORKER_COUNT);
    for index in 0..MUSIC_STREAM_FILE_WORKER_COUNT {
      let receiver = receiver.clone();
      let name = format!("yu-music-file-pool-{index}");
      let worker = match thread::Builder::new().name(name).spawn(move || loop {
        let message = match receiver.lock() {
          Ok(receiver) => receiver.recv(),
          Err(_) => return,
        };
        match message {
          Ok(operation) => operation(),
          Err(_) => return,
        }
      }) {
        Ok(worker) => worker,
        Err(error) => {
          drop(sender);
          for worker in workers {
            let _ = worker.join();
          }
          return Err(error);
        }
      };
      workers.push(worker);
    }
    Ok(Arc::new(Self {
      sender: Mutex::new(Some(sender)),
      shutdown: AtomicBool::new(false),
      workers: Mutex::new(workers),
    }))
  }

  fn disabled() -> Arc<Self> {
    Arc::new(Self {
      sender: Mutex::new(None),
      shutdown: AtomicBool::new(true),
      workers: Mutex::new(Vec::new()),
    })
  }

  fn enqueue<T, F>(&self, lifecycle: Arc<ConnectionLifecycle>, operation: F) -> io::Result<Receiver<io::Result<T>>>
  where
    T: Send + 'static,
    F: FnOnce() -> io::Result<T> + Send + 'static,
  {
    if self.shutdown.load(Ordering::Acquire) {
      return Err(io::Error::new(io::ErrorKind::BrokenPipe, "music file pool is stopped"));
    }
    let (response, receiver) = mpsc::sync_channel(1);
    let task = Box::new(move || {
      if lifecycle.is_cancelled() {
        let _ = response.send(Err(stream_cancelled_error()));
        return;
      }
      let result = operation();
      let result = if lifecycle.is_cancelled() {
        Err(stream_cancelled_error())
      } else {
        result
      };
      let _ = response.send(result);
    });
    let sender = match self.sender.lock() {
      Ok(sender) => sender.as_ref().cloned(),
      Err(poisoned) => poisoned.into_inner().as_ref().cloned(),
    }
    .ok_or_else(|| io::Error::new(io::ErrorKind::BrokenPipe, "music file pool is stopped"))?;
    sender.try_send(task).map_err(|error| match error {
      TrySendError::Full(_) => io::Error::new(io::ErrorKind::WouldBlock, "music file pool is busy"),
      TrySendError::Disconnected(_) => io::Error::new(io::ErrorKind::BrokenPipe, "music file pool stopped"),
    })?;
    Ok(receiver)
  }

  fn shutdown(&self) {
    // Closing the queue cancels queued operations through their connection
    // lifecycle. The worker mutex is held while joining so a concurrent
    // shutdown caller cannot return before the same join barrier completes.
    // Production desktop filesystem operations run in a child owner that can
    // be killed and reaped. The generic pool still joins every operation so
    // shutdown never detaches an unowned task.
    let was_shutdown = self.shutdown.swap(true, Ordering::AcqRel);
    if !was_shutdown {
      let sender = match self.sender.lock() {
        Ok(mut sender) => sender.take(),
        Err(poisoned) => poisoned.into_inner().take(),
      };
      drop(sender);
    }
    let mut workers = match self.workers.lock() {
      Ok(workers) => workers,
      Err(poisoned) => poisoned.into_inner(),
    };
    let current = thread::current().id();
    let pending = std::mem::take(&mut *workers);
    let mut current_worker = Vec::new();
    for worker in pending {
      if worker.thread().id() == current {
        current_worker.push(worker);
      } else {
        let _ = worker.join();
      }
    }
    *workers = current_worker;
  }
}

impl Drop for FileIoPool {
  fn drop(&mut self) {
    self.shutdown();
  }
}

#[derive(Clone)]
pub struct MusicStreamServer {
  inner: Arc<MusicStreamServerInner>,
}

struct MusicStreamServerInner {
  origin: String,
  metrics: Arc<StreamMetrics>,
  file_pool: Arc<FileIoPool>,
  stop: Mutex<Option<mpsc::Sender<()>>>,
  accept_thread: Mutex<Option<JoinHandle<()>>>,
  worker_threads: Mutex<Vec<JoinHandle<()>>>,
}

impl MusicStreamServer {
  pub fn start(state: MusicStreamState) -> io::Result<Self> {
    let listener = TcpListener::bind(("127.0.0.1", 0))?;
    listener.set_nonblocking(true)?;
    let port = listener.local_addr()?.port();
    let origin = format!("http://127.0.0.1:{port}");
    let metrics = state.metrics.clone();
    let file_pool = FileIoPool::start()?;
    let (stop_tx, stop_rx) = mpsc::channel();
    let (jobs_tx, jobs_rx) = mpsc::sync_channel(MUSIC_STREAM_QUEUE_CAPACITY);
    let shared_jobs = Arc::new(Mutex::new(jobs_rx));
    let mut workers: Vec<JoinHandle<()>> = Vec::with_capacity(MUSIC_STREAM_WORKER_COUNT);

    for index in 0..MUSIC_STREAM_WORKER_COUNT {
      let state = state.clone();
      let metrics = metrics.clone();
      let jobs = shared_jobs.clone();
      let origin = origin.clone();
      let file_pool = file_pool.clone();
      let worker_file_pool = file_pool.clone();
      let name = format!("yu-music-stream-worker-{index}");
      let worker = match thread::Builder::new().name(name).spawn(move || worker_loop(jobs, state, metrics, origin, worker_file_pool)) {
        Ok(worker) => worker,
        Err(error) => {
          drop(jobs_tx);
          file_pool.shutdown();
          for worker in workers {
            let _ = worker.join();
          }
          return Err(error);
        }
      };
      workers.push(worker);
    }

    let accept_metrics = metrics.clone();
    let accept_thread = match thread::Builder::new()
      .name("yu-music-stream-accept".to_string())
      .spawn(move || accept_loop(listener, jobs_tx, stop_rx, accept_metrics))
    {
      Ok(thread) => thread,
      Err(error) => {
        let _ = stop_tx.send(());
        file_pool.shutdown();
        // The sender is owned by the failed accept-loop closure, so dropping
        // it makes all workers leave their receive loop.
        for worker in workers {
          let _ = worker.join();
        }
        return Err(error);
      }
    };

    Ok(Self {
      inner: Arc::new(MusicStreamServerInner {
        origin,
        metrics,
        file_pool,
        stop: Mutex::new(Some(stop_tx)),
        accept_thread: Mutex::new(Some(accept_thread)),
        worker_threads: Mutex::new(workers),
      }),
    })
  }

  pub fn disabled(state: MusicStreamState) -> Self {
    Self {
      inner: Arc::new(MusicStreamServerInner {
        origin: String::new(),
        // Keep disabled/mobile and failed-startup modes on the same lifecycle
        // registry as the managed state. Path-based identity commands may
        // still be active even when loopback HTTP is unavailable.
        metrics: state.metrics.clone(),
        file_pool: FileIoPool::disabled(),
        stop: Mutex::new(None),
        accept_thread: Mutex::new(None),
        worker_threads: Mutex::new(Vec::new()),
      }),
    }
  }

  pub fn shutdown(&self) {
    self.inner.shutdown();
  }

  fn info(&self) -> MusicStreamInfo {
    let metrics = &self.inner.metrics;
    MusicStreamInfo {
      origin: self.inner.origin.clone(),
      transport: if self.inner.origin.is_empty() { "asset-protocol" } else { "loopback-http-stream" }.to_string(),
      io_buffer_bytes: MUSIC_STREAM_IO_BUFFER_BYTES,
      max_active_streams: MUSIC_STREAM_WORKER_COUNT,
      active_streams: metrics.active_streams.load(Ordering::Relaxed),
      total_requests: metrics.total_requests.load(Ordering::Relaxed),
      bytes_streamed: metrics.bytes_streamed.load(Ordering::Relaxed),
      cancelled_requests: metrics.cancelled_requests.load(Ordering::Relaxed),
      last_time_to_first_body_chunk_ms: metrics.last_time_to_first_body_chunk_ms.load(Ordering::Relaxed),
    }
  }
}

impl MusicStreamServerInner {
  fn shutdown(&self) {
    self.metrics.request_shutdown();
    // Cancel connection lifecycles before closing the file queue so queued
    // operations return cancellation without starting new filesystem work.
    // FileIoPool::shutdown is the ownership barrier for the actual syscalls;
    // this method does not report completion while a file worker is live.
    self.file_pool.shutdown();
    let stop = self.stop.lock().ok().and_then(|mut sender| sender.take());
    if let Some(stop) = stop {
      let _ = stop.send(());
    }
    let accept_thread = self.accept_thread.lock().ok().and_then(|mut thread| thread.take());
    if let Some(thread) = accept_thread {
      if thread.thread().id() != thread::current().id() {
        let _ = thread.join();
      }
    }
    let workers = self.worker_threads.lock().ok().map(|mut workers| std::mem::take(&mut *workers)).unwrap_or_default();
    for worker in workers {
      if worker.thread().id() != thread::current().id() {
        let _ = worker.join();
      }
    }
    self.metrics.cancel_and_wait_for_all();
  }
}

impl Drop for MusicStreamServerInner {
  fn drop(&mut self) {
    self.shutdown();
  }
}

#[derive(Clone)]
struct MusicStreamGrant {
  root: PathBuf,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct MusicScanResult {
  pub stream_token: String,
  pub root_identity: String,
  pub entries: Vec<MusicScanEntry>,
  pub errors: Vec<MusicScanError>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct MusicScanEntry {
  pub name: String,
  pub relative_path: String,
  pub absolute_path: String,
  pub size: u64,
  pub last_modified: Option<u64>,
  pub mime: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MusicFileIdentity {
  pub size: u64,
  pub last_modified: Option<u64>,
  pub kind: String,
}

struct NativeMusicFileIdentity {
  size: u64,
  last_modified: Option<u64>,
  canonical_path: Option<PathBuf>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct MusicScanError {
  pub relative_path: String,
  pub code: String,
  pub status: u16,
  pub retryable: bool,
  pub message: String,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct MusicNativeError {
  pub code: String,
  pub operation: String,
  pub status: u16,
  pub retryable: bool,
  pub message: String,
}

impl MusicNativeError {
  fn new(code: &str, operation: &str, status: u16, retryable: bool, message: &str) -> Self {
    Self {
      code: code.to_string(),
      operation: operation.to_string(),
      status,
      retryable,
      message: message.to_string(),
    }
  }
}

fn native_io_error(operation: &str, error: &io::Error) -> MusicNativeError {
  match error.kind() {
    io::ErrorKind::NotFound => MusicNativeError::new("NATIVE_NOT_FOUND", operation, 404, false, "Music source was not found"),
    io::ErrorKind::PermissionDenied => MusicNativeError::new("NATIVE_PERMISSION", operation, 403, false, "Music source permission is required"),
    io::ErrorKind::TimedOut => MusicNativeError::new("NATIVE_TIMED_OUT", operation, 504, true, "Music source operation timed out"),
    io::ErrorKind::Unsupported => MusicNativeError::new("NATIVE_UNSUPPORTED_FORMAT", operation, 415, false, "Music format is unsupported"),
    io::ErrorKind::Interrupted => MusicNativeError::new("NATIVE_CANCELLED", operation, 499, false, "Music source operation was cancelled"),
    io::ErrorKind::WouldBlock => MusicNativeError::new("NATIVE_BUSY", operation, 503, true, "Music source is temporarily busy"),
    io::ErrorKind::InvalidInput | io::ErrorKind::InvalidData => MusicNativeError::new("NATIVE_INVALID_REQUEST", operation, 400, false, "Music source request is invalid"),
    _ => MusicNativeError::new("NATIVE_IO", operation, 503, true, "Music source I/O failed temporarily"),
  }
}

fn native_http_status(code: &str) -> (u16, &'static str) {
  match code {
    "NATIVE_PERMISSION" => (403, "Forbidden"),
    "NATIVE_NOT_FOUND" => (404, "Not Found"),
    "NATIVE_UNSUPPORTED_FORMAT" => (415, "Unsupported Media Type"),
    "NATIVE_INVALID_REQUEST" => (400, "Bad Request"),
    "NATIVE_CANCELLED" => (499, "Client Closed Request"),
    "NATIVE_TIMED_OUT" => (504, "Gateway Timeout"),
    _ => (503, "Service Unavailable"),
  }
}

fn native_error_body(code: &str) -> Vec<u8> {
  // Codes are selected from the closed Native error vocabulary above; no
  // path, token, or OS error string crosses the media HTTP boundary.
  format!("{{\"code\":\"{code}\"}}").into_bytes()
}

fn music_scan_error(relative_path: String, error: io::Error) -> MusicScanError {
  let native = native_io_error("scan", &error);
  MusicScanError {
    relative_path,
    code: native.code,
    status: native.status,
    retryable: native.retryable,
    message: native.message,
  }
}

fn music_scan_permission_error(relative_path: String) -> MusicScanError {
  let native = MusicNativeError::new("NATIVE_PERMISSION", "scan", 403, false, "Music entry escaped its registered root");
  MusicScanError {
    relative_path,
    code: native.code,
    status: native.status,
    retryable: native.retryable,
    message: native.message,
  }
}

fn native_wire_error_code(kind: io::ErrorKind) -> u8 {
  match kind {
    io::ErrorKind::NotFound => 1,
    io::ErrorKind::PermissionDenied => 2,
    io::ErrorKind::TimedOut => 3,
    io::ErrorKind::Unsupported => 4,
    io::ErrorKind::Interrupted => 5,
    io::ErrorKind::WouldBlock => 6,
    _ => 7,
  }
}

fn native_wire_error(code: u8) -> io::Error {
  match code {
    1 => io::Error::new(io::ErrorKind::NotFound, "music source not found"),
    2 => io::Error::new(io::ErrorKind::PermissionDenied, "music source permission denied"),
    3 => io::Error::new(io::ErrorKind::TimedOut, "music source operation timed out"),
    4 => io::Error::new(io::ErrorKind::Unsupported, "music format unsupported"),
    5 => io::Error::new(io::ErrorKind::Interrupted, "music source operation cancelled"),
    6 => io::Error::new(io::ErrorKind::WouldBlock, "music source temporarily busy"),
    _ => io::Error::new(io::ErrorKind::Other, "music source I/O failed"),
  }
}

fn write_native_io_response(stream: &mut TcpStream, error: &io::Error) -> io::Result<()> {
  let native = native_io_error("stream", error);
  let (status, reason) = native_http_status(&native.code);
  let body = native_error_body(&native.code);
  write_http_response(stream, status, reason, "application/json; charset=utf-8", &body)
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
struct ByteRange {
  start: u64,
  end: u64,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum RangeParseError {
  Invalid,
  Multiple,
}

#[tauri::command(rename_all = "camelCase")]
pub async fn scan_music_folder(
  root_path: String,
  job_id: Option<String>,
  root_owner: Option<String>,
  flight_owner: Option<String>,
  generation: Option<u64>,
  app: tauri::AppHandle,
  state: State<'_, MusicStreamState>,
) -> Result<MusicScanResult, MusicNativeError> {
  let raw = validate_music_path(&root_path, "音楽フォルダのパスが不正です")
    .map_err(|_| MusicNativeError::new("NATIVE_INVALID_REQUEST", "scan", 400, false, "Music folder path is invalid"))?;
  ensure_user_allowed_path(&app, raw, "音楽フォルダはファイル選択で許可されたフォルダではありません")
    .map_err(|_| MusicNativeError::new("NATIVE_PERMISSION", "scan", 403, false, "Music folder permission is required"))?;
  #[cfg(all(any(unix, windows), not(any(target_os = "android", target_os = "ios")), not(test)))]
  {
    let owner = music_scan_owner(job_id, root_owner, flight_owner, generation, "scan")?;
    let supervisor = state.inner().scan_jobs.clone();
    let job = supervisor.reserve(owner.job_id, "scan", &root_path, owner.root_owner, owner.flight_owner, owner.generation)?;
    let task_job = job.clone();
    let task_supervisor = supervisor.clone();
    let task_path = root_path.clone();
    let task_app = app.clone();
    let task = tauri::async_runtime::spawn_blocking(move || {
      run_music_scan_parent_job(task_supervisor, task_job, task_path, task_app)
    });
    let scan = match tokio::time::timeout(MUSIC_SCAN_JOB_TIMEOUT, task).await {
      Ok(Ok(result)) => result?,
      Ok(Err(_)) => {
        job.fail();
        return Err(MusicNativeError::new("NATIVE_IO", "scan", 503, true, "Music folder worker failed"));
      }
      Err(_) => {
        job.timeout();
        return Err(job.native_error("scan"));
      }
    };
    ensure_user_allowed_root(&app, &scan.root)
      .map_err(|_| MusicNativeError::new("NATIVE_PERMISSION", "scan", 403, false, "Music folder permission is required"))?;
    if scan.entries.is_empty() {
      job.fail();
      return Err(MusicNativeError::new("NATIVE_NOT_FOUND", "scan", 404, false, "No supported music files were found"));
    }
    let stream_token = job.mark_grant_issued("scan", || issue_grant(state.inner(), scan.root.clone()))?;
    Ok(MusicScanResult {
      stream_token,
      root_identity: scan.root.to_string_lossy().into_owned(),
      entries: scan.entries,
      errors: scan.errors,
    })
  }
  #[cfg(not(all(any(unix, windows), not(any(target_os = "android", target_os = "ios")), not(test))))]
  {
    // Android/iOS preserve their existing filesystem behavior. They do not
    // have the desktop killable process boundary and remain platform-blocked.
    let root = canonical_music_root(&root_path).map_err(|error| native_io_error("scan", &error))?;
    ensure_user_allowed_root(&app, &root)
      .map_err(|_| MusicNativeError::new("NATIVE_PERMISSION", "scan", 403, false, "Music folder permission is required"))?;
    let registry = state.inner().clone();
    tauri::async_runtime::spawn_blocking(move || scan_and_register(root, registry))
      .await
      .map_err(|_| MusicNativeError::new("NATIVE_IO", "scan", 503, true, "Music folder scan worker failed"))?
  }
}

#[tauri::command(rename_all = "camelCase")]
pub async fn register_music_folder(
  root_path: String,
  job_id: Option<String>,
  root_owner: Option<String>,
  flight_owner: Option<String>,
  generation: Option<u64>,
  app: tauri::AppHandle,
  state: State<'_, MusicStreamState>,
) -> Result<String, MusicNativeError> {
  let raw = validate_music_path(&root_path, "音楽フォルダのパスが不正です")
    .map_err(|_| MusicNativeError::new("NATIVE_INVALID_REQUEST", "register", 400, false, "Music folder path is invalid"))?;
  ensure_user_allowed_path(&app, raw, "音楽フォルダはファイル選択で許可されたフォルダではありません")
    .map_err(|_| MusicNativeError::new("NATIVE_PERMISSION", "register", 403, false, "Music folder permission is required"))?;
  #[cfg(all(any(unix, windows), not(any(target_os = "android", target_os = "ios")), not(test)))]
  {
    let owner = music_scan_owner(job_id, root_owner, flight_owner, generation, "register")?;
    let supervisor = state.inner().scan_jobs.clone();
    let job = supervisor.reserve(owner.job_id, "register", &root_path, owner.root_owner, owner.flight_owner, owner.generation)?;
    let task_job = job.clone();
    let task_supervisor = supervisor.clone();
    let task_path = root_path.clone();
    let task_app = app.clone();
    let task = tauri::async_runtime::spawn_blocking(move || {
      run_music_scan_parent_job(task_supervisor, task_job, task_path, task_app)
    });
    let result = match tokio::time::timeout(MUSIC_SCAN_JOB_TIMEOUT, task).await {
      Ok(Ok(result)) => result?,
      Ok(Err(_)) => {
        job.fail();
        return Err(MusicNativeError::new("NATIVE_IO", "register", 503, true, "Music registration worker failed"));
      }
      Err(_) => {
        job.timeout();
        return Err(job.native_error("register"));
      }
    };
    ensure_user_allowed_root(&app, &result.root)
      .map_err(|_| MusicNativeError::new("NATIVE_PERMISSION", "register", 403, false, "Music folder permission is required"))?;
    job.mark_grant_issued("register", || issue_grant(state.inner(), result.root))
  }
  #[cfg(not(all(any(unix, windows), not(any(target_os = "android", target_os = "ios")), not(test))))]
  {
    // Mobile currently lacks a killable filesystem process; preserve the
    // existing mobile grant flow and report that guarantee as unverified.
    let root = canonical_music_root(&root_path).map_err(|error| native_io_error("register", &error))?;
    ensure_user_allowed_root(&app, &root)
      .map_err(|_| MusicNativeError::new("NATIVE_PERMISSION", "register", 403, false, "Music folder permission is required"))?;
    Ok(issue_grant(state.inner(), root))
  }
}

#[tauri::command(rename_all = "camelCase")]
pub fn cancel_music_folder_job(
  job_id: String,
  root_owner: String,
  flight_owner: String,
  generation: u64,
  state: State<'_, MusicStreamState>,
) -> Result<NativeMusicScanJobStatus, MusicNativeError> {
  #[cfg(all(any(unix, windows), not(any(target_os = "android", target_os = "ios")), not(test)))]
  { return state.inner().scan_jobs.cancel(&job_id, &root_owner, &flight_owner, generation); }
  #[cfg(not(all(any(unix, windows), not(any(target_os = "android", target_os = "ios")), not(test))))]
  { let _ = (job_id, root_owner, flight_owner, generation, state); Err(MusicNativeError::new("NATIVE_BUSY", "scan", 503, true, "Cancellable desktop worker is unavailable on this platform")) }
}

#[tauri::command(rename_all = "camelCase")]
pub fn get_music_folder_job_status(
  job_id: String,
  root_owner: String,
  flight_owner: String,
  generation: u64,
  state: State<'_, MusicStreamState>,
) -> Result<NativeMusicScanJobStatus, MusicNativeError> {
  #[cfg(all(any(unix, windows), not(any(target_os = "android", target_os = "ios")), not(test)))]
  { return state.inner().scan_jobs.status(&job_id, &root_owner, &flight_owner, generation); }
  #[cfg(not(all(any(unix, windows), not(any(target_os = "android", target_os = "ios")), not(test))))]
  { let _ = (job_id, root_owner, flight_owner, generation, state); Err(MusicNativeError::new("NATIVE_BUSY", "scan", 503, true, "Cancellable desktop worker is unavailable on this platform")) }
}

#[tauri::command(rename_all = "camelCase")]
pub fn revoke_music_folder(
  stream_token: String,
  state: State<'_, MusicStreamState>,
) -> bool {
  state.inner().revoke_grant(&stream_token)
}

#[tauri::command(rename_all = "camelCase")]
pub fn get_music_stream_info(server: State<'_, MusicStreamServer>) -> MusicStreamInfo {
  server.info()
}

#[tauri::command(rename_all = "camelCase")]
pub fn get_music_file_identity(
  stream_token: String,
  relative_path: String,
  state: State<'_, MusicStreamState>,
) -> Result<MusicFileIdentity, MusicNativeError> {
  let relative = PathBuf::from(relative_path.replace('\\', "/"));
  let (root, operation) = state
    .inner()
    .acquire_grant_operation(&stream_token)
    .ok_or_else(|| MusicNativeError::new("NATIVE_NOT_FOUND", "identity", 404, false, "Music source grant was not found"))?;
  let identity = read_music_file_identity_from_root(&root, &relative, operation.lifecycle.as_ref())
    .map_err(|error| native_io_error("identity", &error))?;
  Ok(MusicFileIdentity {
    size: identity.size,
    last_modified: identity.last_modified,
    kind: "native-file".to_string(),
  })
}

#[tauri::command(rename_all = "camelCase")]
pub fn get_music_file_identity_by_path(
  absolute_path: String,
  app: tauri::AppHandle,
  state: State<'_, MusicStreamState>,
) -> Result<MusicFileIdentity, MusicNativeError> {
  let raw = validate_music_path(&absolute_path, "音楽ファイルのパスが不正です")
    .map_err(|_| MusicNativeError::new("NATIVE_INVALID_REQUEST", "identity", 400, false, "Music file path is invalid"))?;
  // Scope admission is intentionally before canonicalize/open/metadata. The
  // canonical-path check below remains necessary for symlink/TOCTOU escape
  // prevention after the worker has materialized the current identity.
  ensure_user_allowed_path(&app, raw, "音楽ファイルはファイル選択で許可されたパスではありません")
    .map_err(|_| MusicNativeError::new("NATIVE_PERMISSION", "identity", 403, false, "Music file permission is required"))?;
  let operation = state
    .inner()
    .acquire_operation()
    .ok_or_else(|| MusicNativeError::new("NATIVE_BUSY", "identity", 503, true, "Music stream server is shutting down"))?;
  let identity = read_music_file_identity_by_path(raw, operation.lifecycle.as_ref())
    .map_err(|error| native_io_error("identity", &error))?;
  let path = identity.canonical_path.as_deref().unwrap_or(raw);
  ensure_user_allowed_path(&app, path, "音楽ファイルはファイル選択で許可されたパスではありません")
    .map_err(|_| MusicNativeError::new("NATIVE_PERMISSION", "identity", 403, false, "Music file permission is required"))?;
  Ok(MusicFileIdentity {
    size: identity.size,
    last_modified: identity.last_modified,
    kind: "native-file".to_string(),
  })
}

#[cfg(all(any(unix, windows), not(any(target_os = "android", target_os = "ios")), not(test)))]
fn read_music_file_identity_from_root(root: &Path, relative: &Path, lifecycle: &ConnectionLifecycle) -> io::Result<NativeMusicFileIdentity> {
  if lifecycle.is_cancelled() {
    return Err(stream_cancelled_error());
  }
  let mut reader = DesktopFileReader::spawn_empty()?;
  if lifecycle.is_cancelled() {
    reader.stop();
    return Err(stream_cancelled_error());
  }
  reader.identity_from_root(root, relative, lifecycle, None)
}

#[cfg(not(all(any(unix, windows), not(any(target_os = "android", target_os = "ios")), not(test))))]
fn read_music_file_identity_from_root(root: &Path, relative: &Path, lifecycle: &ConnectionLifecycle) -> io::Result<NativeMusicFileIdentity> {
  if lifecycle.is_cancelled() {
    return Err(stream_cancelled_error());
  }
  let (file, _, _) = open_stream_file_from_root(root, relative, false)?;
  if lifecycle.is_cancelled() {
    return Err(stream_cancelled_error());
  }
  let metadata = file.metadata()?;
  Ok(NativeMusicFileIdentity {
    size: metadata.len(),
    last_modified: modified_millis(&metadata),
    canonical_path: None,
  })
}

#[cfg(all(any(unix, windows), not(any(target_os = "android", target_os = "ios")), not(test)))]
fn read_music_file_identity_by_path(path: &Path, lifecycle: &ConnectionLifecycle) -> io::Result<NativeMusicFileIdentity> {
  if lifecycle.is_cancelled() {
    return Err(stream_cancelled_error());
  }
  let mut reader = DesktopFileReader::spawn_empty()?;
  if lifecycle.is_cancelled() {
    reader.stop();
    return Err(stream_cancelled_error());
  }
  reader.identity_by_path(path, lifecycle, None)
}

#[cfg(not(all(any(unix, windows), not(any(target_os = "android", target_os = "ios")), not(test))))]
fn read_music_file_identity_by_path(path: &Path, lifecycle: &ConnectionLifecycle) -> io::Result<NativeMusicFileIdentity> {
  if lifecycle.is_cancelled() {
    return Err(stream_cancelled_error());
  }
  let canonical_path = fs::canonicalize(path)?;
  if lifecycle.is_cancelled() {
    return Err(stream_cancelled_error());
  }
  let metadata = fs::metadata(&canonical_path)?;
  if !metadata.is_file() {
    return Err(io::Error::new(io::ErrorKind::InvalidInput, "music target is not a file"));
  }
  Ok(NativeMusicFileIdentity {
    size: metadata.len(),
    last_modified: modified_millis(&metadata),
    canonical_path: Some(canonical_path),
  })
}

fn scan_and_register(root: PathBuf, registry: MusicStreamState) -> Result<MusicScanResult, MusicNativeError> {
  let (entries, errors) = scan_root(&root);
  if entries.is_empty() {
    return Err(MusicNativeError::new("NATIVE_NOT_FOUND", "scan", 404, false, "No supported music files were found"));
  }
  // The caller passed a canonical root. This value is an opaque relink key;
  // UI code must not infer identity from a basename or an uncanonicalized path.
  let root_identity = root.to_string_lossy().into_owned();
  let stream_token = issue_grant(&registry, root);
  Ok(MusicScanResult { stream_token, root_identity, entries, errors })
}

fn ensure_user_allowed_root(app: &tauri::AppHandle, root: &Path) -> Result<(), String> {
  ensure_user_allowed_path(app, root, "音楽フォルダはファイル選択で許可されたフォルダではありません")
}

fn validate_music_path<'a>(path: &'a str, message: &str) -> Result<&'a Path, String> {
  let raw = path.trim();
  if raw.is_empty() || raw.contains('\0') {
    return Err(message.to_string());
  }
  Ok(Path::new(raw))
}

fn ensure_user_allowed_path(app: &tauri::AppHandle, path: &Path, message: &str) -> Result<(), String> {
  if app.fs_scope().is_allowed(path) {
    Ok(())
  } else {
    Err(message.to_string())
  }
}

fn canonical_music_root(root_path: &str) -> io::Result<PathBuf> {
  let raw = root_path.trim();
  if raw.is_empty() || raw.contains('\0') {
    return Err(io::Error::new(io::ErrorKind::InvalidInput, "invalid music root path"));
  }
  let root = fs::canonicalize(raw)?;
  let metadata = fs::metadata(&root)?;
  if !metadata.is_dir() {
    return Err(io::Error::new(io::ErrorKind::InvalidInput, "music root is not a directory"));
  }
  Ok(root)
}

fn issue_grant(registry: &MusicStreamState, root: PathBuf) -> String {
  let mut grants = registry.grants.write().expect("music stream registry poisoned");
  loop {
    // UUID v4 contributes 122 random bits. Grants live only in this process,
    // so a persisted folder never reuses a token after an app restart.
    let token = Uuid::new_v4().simple().to_string();
    if !grants.contains_key(&token) {
      grants.insert(token.clone(), MusicStreamGrant { root: root.clone() });
      return token;
    }
  }
}

fn scan_root(root: &Path) -> (Vec<MusicScanEntry>, Vec<MusicScanError>) {
  scan_root_internal(root, false).unwrap_or_default()
}

fn scan_root_bounded(root: &Path) -> io::Result<(Vec<MusicScanEntry>, Vec<MusicScanError>)> {
  scan_root_internal(root, true)
}

struct MusicScanBudget {
  visited_entries: usize,
  result_records: usize,
  result_bytes: usize,
  path_bytes: usize,
}

impl MusicScanBudget {
  fn new() -> Self { Self { visited_entries: 0, result_records: 0, result_bytes: 0, path_bytes: 0 } }

  fn visit_path(&mut self, bytes: usize) -> io::Result<()> {
    self.visited_entries += 1;
    self.path_bytes = self.path_bytes.saturating_add(bytes);
    if self.visited_entries > MUSIC_SCAN_DIRECTORY_ENTRY_MAX_COUNT || self.path_bytes > MUSIC_SCAN_TOTAL_MAX_BYTES {
      return Err(io::Error::new(io::ErrorKind::InvalidData, "music scan exceeded its bounded directory budget"));
    }
    Ok(())
  }

  fn account<T: Serialize>(&mut self, record: &T) -> io::Result<()> {
    self.result_records += 1;
    let bytes = serde_json::to_vec(record)
      .map_err(|_| io::Error::new(io::ErrorKind::InvalidData, "music scan record could not be encoded"))?
      .len();
    self.result_bytes = self.result_bytes.saturating_add(bytes);
    if self.result_records > MUSIC_SCAN_RECORD_MAX_COUNT || self.result_bytes > MUSIC_SCAN_TOTAL_MAX_BYTES {
      return Err(io::Error::new(io::ErrorKind::InvalidData, "music scan exceeded its bounded result budget"));
    }
    Ok(())
  }
}

fn scan_root_internal(root: &Path, bounded: bool) -> io::Result<(Vec<MusicScanEntry>, Vec<MusicScanError>)> {
  let mut entries = Vec::new();
  let mut errors = Vec::new();
  let mut directories = vec![(root.to_path_buf(), String::new())];
  let mut visited_directories = HashSet::new();
  let mut budget = MusicScanBudget::new();

  macro_rules! push_scan_error {
    ($relative:expr, $error:expr) => {{
      let record = music_scan_error($relative, $error);
      if bounded { budget.account(&record)?; }
      errors.push(record);
    }};
  }

  macro_rules! push_permission_error {
    ($relative:expr) => {{
      let record = music_scan_permission_error($relative);
      if bounded { budget.account(&record)?; }
      errors.push(record);
    }};
  }

  while let Some((directory, prefix)) = directories.pop() {
    if bounded && visited_directories.len() >= MUSIC_SCAN_DIRECTORY_ENTRY_MAX_COUNT {
      return Err(io::Error::new(io::ErrorKind::InvalidData, "music scan exceeded its bounded directory budget"));
    }
    let canonical_directory = match fs::canonicalize(&directory) {
      Ok(canonical) if path_within_root(root, &canonical) => canonical,
      Ok(_) => {
        push_permission_error!(if prefix.is_empty() { "選択フォルダ".to_string() } else { prefix });
        continue;
      }
      Err(error) => {
        push_scan_error!(if prefix.is_empty() { "選択フォルダ".to_string() } else { prefix }, error);
        continue;
      }
    };
    if !visited_directories.insert(canonical_directory) {
      continue;
    }
    let mut children = match fs::read_dir(&directory) {
      Ok(read_dir) => {
        let mut children = Vec::new();
        for item in read_dir {
          match item {
            Ok(item) => {
              if bounded {
                budget.visit_path(item.file_name().to_string_lossy().len())?;
                if children.len() >= MUSIC_SCAN_DIRECTORY_ENTRY_MAX_COUNT {
                  return Err(io::Error::new(io::ErrorKind::InvalidData, "music directory exceeds its bounded entry limit"));
                }
              }
              children.push(item);
            }
            Err(error) => {
              if bounded { budget.visit_path(0)?; }
              push_scan_error!(if prefix.is_empty() { "選択フォルダ".to_string() } else { prefix.clone() }, error);
            }
          }
        }
        children
      }
      Err(error) => {
        push_scan_error!(if prefix.is_empty() { "選択フォルダ".to_string() } else { prefix.clone() }, error);
        continue;
      }
    };
    children.sort_by(|left, right| {
      left.file_name().to_string_lossy().to_lowercase()
        .cmp(&right.file_name().to_string_lossy().to_lowercase())
        .then_with(|| left.file_name().cmp(&right.file_name()))
    });

    let mut child_directories = Vec::new();
    for entry in children {
      let name = entry.file_name().to_string_lossy().to_string();
      if name.is_empty() {
        continue;
      }
      let logical_path = entry.path();
      let relative_path = if prefix.is_empty() {
        name.clone()
      } else {
        format!("{prefix}/{name}")
      };
      let file_type = match entry.file_type() {
        Ok(file_type) => file_type,
        Err(error) => {
          push_scan_error!(relative_path, error);
          continue;
        }
      };
      // Do not traverse links/reparse points. A canonical containment check is
      // also performed below for ordinary entries to cover junction-like paths.
      if file_type.is_symlink() {
        continue;
      }
      if file_type.is_dir() {
        match fs::canonicalize(&logical_path) {
          Ok(canonical) if path_within_root(root, &canonical) => {
            child_directories.push((canonical, relative_path));
          }
          Ok(_) => push_permission_error!(relative_path),
          Err(error) => push_scan_error!(relative_path, error),
        }
        continue;
      }
      if !file_type.is_file() || !is_supported_audio_path(&name) {
        continue;
      }
      let canonical = match fs::canonicalize(&logical_path) {
        Ok(canonical) if path_within_root(root, &canonical) => canonical,
        Ok(_) => {
          push_permission_error!(relative_path);
          continue;
        }
        Err(error) => {
          push_scan_error!(relative_path, error);
          continue;
        }
      };
      let metadata = match fs::metadata(&canonical) {
        Ok(metadata) if metadata.is_file() => metadata,
        Ok(_) => continue,
        Err(error) => {
          push_scan_error!(relative_path, error);
          continue;
        }
      };
      let mime = match audio_mime(&canonical) {
        Some(mime) => mime.to_string(),
        None => continue,
      };
      let record = MusicScanEntry {
        name,
        relative_path,
        absolute_path: canonical.to_string_lossy().to_string(),
        size: metadata.len(),
        last_modified: modified_millis(&metadata),
        mime,
      };
      if bounded { budget.account(&record)?; }
      entries.push(record);
    }
    // Reverse push keeps the stable lexical order when the stack is popped.
    for directory in child_directories.into_iter().rev() {
      directories.push(directory);
    }
  }
  errors.sort_by(|left, right| left.relative_path.cmp(&right.relative_path));
  entries.sort_by(|left, right| left.relative_path.cmp(&right.relative_path));
  Ok((entries, errors))
}

fn modified_millis(metadata: &fs::Metadata) -> Option<u64> {
  metadata.modified()
    .ok()
    .and_then(|modified| modified.duration_since(UNIX_EPOCH).ok())
    .map(|duration| duration.as_millis().min(u128::from(u64::MAX)) as u64)
}

#[cfg(all(any(unix, windows), not(any(target_os = "android", target_os = "ios")), not(test)))]
fn optional_modified_millis(value: u64) -> Option<u64> {
  (value != u64::MAX).then_some(value)
}

fn is_supported_audio_path(path: &str) -> bool {
  Path::new(path)
    .extension()
    .and_then(|extension| extension.to_str())
    .map(|extension| AUDIO_EXTENSIONS.iter().any(|supported| extension.eq_ignore_ascii_case(supported)))
    .unwrap_or(false)
}

fn audio_mime(path: &Path) -> Option<&'static str> {
  let extension = path.extension()?.to_str()?.to_ascii_lowercase();
  match extension.as_str() {
    "mp3" => Some("audio/mpeg"),
    "m4a" => Some("audio/mp4"),
    "aac" => Some("audio/aac"),
    "wav" => Some("audio/wav"),
    "ogg" => Some("audio/ogg"),
    "flac" => Some("audio/flac"),
    _ => None,
  }
}

fn path_within_root(root: &Path, candidate: &Path) -> bool {
  let mut root_components = root.components();
  let mut candidate_components = candidate.components();
  loop {
    match (root_components.next(), candidate_components.next()) {
      (Some(root_component), Some(candidate_component)) if path_component_equal(root_component, candidate_component) => {}
      (Some(_), _) => return false,
      (None, _) => return true,
    }
  }
}

fn path_component_equal(left: Component<'_>, right: Component<'_>) -> bool {
  #[cfg(windows)]
  {
    left.as_os_str().to_string_lossy().eq_ignore_ascii_case(&right.as_os_str().to_string_lossy())
  }
  #[cfg(not(windows))]
  {
    left == right
  }
}

fn accept_loop(
  listener: TcpListener,
  jobs: SyncSender<StreamJob>,
  stop: Receiver<()>,
  metrics: Arc<StreamMetrics>,
) {
  loop {
    if metrics.shutdown_requested() {
      break;
    }
    match stop.try_recv() {
      Ok(()) | Err(TryRecvError::Disconnected) => break,
      Err(TryRecvError::Empty) => {}
    }
    match listener.accept() {
      Ok((stream, _)) => {
        if metrics.shutdown_requested() {
          let _ = stream.shutdown(Shutdown::Both);
          break;
        }
        let (connection_id, lifecycle) = match metrics.register_connection(&stream) {
          Ok(connection) => connection,
          Err(ConnectionRegistrationError::Shutdown) => {
            let _ = stream.shutdown(Shutdown::Both);
            break;
          }
          Err(ConnectionRegistrationError::RegistryUnavailable) => {
            // A connection-local clone/registry failure must not terminate the
            // listener. The accepted socket is closed and the next connection
            // gets a fresh lifecycle lease.
            let _ = stream.shutdown(Shutdown::Both);
            continue;
          }
        };
        lifecycle.set_stage(ConnectionStage::Queued);
        if let Err(error) = stream.set_nonblocking(false) {
          log::debug!(target: "yu_music_stream", "accepted connection could not become blocking: kind={:?}", error.kind());
          lifecycle.cancel();
          metrics.unregister_connection(connection_id);
          let _ = stream.shutdown(Shutdown::Both);
          continue;
        }
        let _ = stream.set_nodelay(true);
        let _ = stream.set_read_timeout(Some(MUSIC_STREAM_READ_TIMEOUT));
        let _ = stream.set_write_timeout(Some(MUSIC_STREAM_WRITE_TIMEOUT));
        match jobs.try_send(StreamJob::Connection(ConnectionJob {
          id: connection_id,
          stream,
          lifecycle,
          metrics: metrics.clone(),
        })) {
          Ok(()) => {}
          Err(TrySendError::Full(StreamJob::Connection(mut connection))) => {
            connection.lifecycle.set_stage(ConnectionStage::ResponseWritePending);
            write_busy_response(&mut connection.stream);
          }
          Err(TrySendError::Disconnected(StreamJob::Connection(connection))) => {
            connection.lifecycle.cancel();
            let _ = connection.stream.shutdown(Shutdown::Both);
            metrics.request_shutdown();
            break;
          }
          Err(TrySendError::Disconnected(StreamJob::Shutdown)) => {
            metrics.request_shutdown();
            break;
          }
          Err(TrySendError::Full(StreamJob::Shutdown)) => break,
        }
      }
      Err(error) if error.kind() == io::ErrorKind::WouldBlock => {
        match stop.recv_timeout(Duration::from_millis(50)) {
          Ok(()) | Err(mpsc::RecvTimeoutError::Disconnected) => break,
          Err(mpsc::RecvTimeoutError::Timeout) => {}
        }
      }
      Err(error) if accept_error_is_retryable(&error) => {
        log::debug!(target: "yu_music_stream", "loopback accept retrying: kind={:?}", error.kind());
        match stop.recv_timeout(Duration::from_millis(50)) {
          Ok(()) | Err(mpsc::RecvTimeoutError::Disconnected) => break,
          Err(mpsc::RecvTimeoutError::Timeout) => {}
        }
      }
      Err(error) => {
        log::error!(target: "yu_music_stream", "loopback listener failed: kind={:?}", error.kind());
        metrics.request_shutdown();
        break;
      }
    }
  }
  for _ in 0..MUSIC_STREAM_WORKER_COUNT {
    let _ = jobs.send(StreamJob::Shutdown);
  }
}

fn accept_error_is_retryable(error: &io::Error) -> bool {
  if matches!(
    error.kind(),
    io::ErrorKind::Interrupted
      | io::ErrorKind::ConnectionAborted
      | io::ErrorKind::ConnectionReset
      | io::ErrorKind::TimedOut
  ) {
    return true;
  }
  #[cfg(unix)]
  if matches!(
    error.raw_os_error(),
    Some(libc::EINTR | libc::ECONNABORTED | libc::EPROTO | libc::ENETDOWN | libc::EMFILE | libc::ENFILE | libc::ENOBUFS | libc::ENOMEM)
  ) {
    return true;
  }
  false
}

fn worker_loop(
  jobs: Arc<Mutex<Receiver<StreamJob>>>,
  state: MusicStreamState,
  metrics: Arc<StreamMetrics>,
  origin: String,
  file_pool: Arc<FileIoPool>,
) {
  loop {
    let job = match jobs.lock() {
      Ok(receiver) => receiver.recv(),
      Err(_) => {
        // A poisoned queue is a worker-lifecycle failure.  Cancel every
        // registered connection so queued and active jobs cannot outlive the
        // last usable receiver, then let the accept loop observe shutdown.
        metrics.request_shutdown();
        return;
      }
    };
    match job {
      Ok(StreamJob::Connection(mut connection)) => {
        let lifecycle = connection.lifecycle.clone();
        let _lease = ConnectionLease { id: connection.id, lifecycle: lifecycle.clone(), metrics: metrics.clone() };
        if metrics.shutdown_requested() {
          lifecycle.cancel();
        } else {
          lifecycle.set_stage(ConnectionStage::RequestParsing);
          handle_connection(&mut connection.stream, &state, &metrics, &origin, &lifecycle, &file_pool);
        }
      }
      Ok(StreamJob::Shutdown) | Err(_) => return,
    }
  }
}

struct ConnectionJob {
  id: u64,
  stream: TcpStream,
  lifecycle: Arc<ConnectionLifecycle>,
  metrics: Arc<StreamMetrics>,
}

impl Drop for ConnectionJob {
  fn drop(&mut self) {
    self.lifecycle.cancel();
    self.metrics.unregister_connection(self.id);
  }
}

struct ConnectionLease {
  id: u64,
  lifecycle: Arc<ConnectionLifecycle>,
  metrics: Arc<StreamMetrics>,
}

impl Drop for ConnectionLease {
  fn drop(&mut self) {
    self.lifecycle.close();
    self.metrics.unregister_connection(self.id);
  }
}

struct HttpRequest {
  method: String,
  target: String,
  version: String,
  headers: HashMap<String, String>,
}

fn parse_http_request_bytes(bytes: &[u8]) -> io::Result<HttpRequest> {
  let text = std::str::from_utf8(bytes)
    .map_err(|_| io::Error::new(io::ErrorKind::InvalidData, "HTTP headers are not UTF-8"))?;
  let mut lines = text.split('\n');
  let request_line = lines
    .next()
    .map(str::trim)
    .ok_or_else(|| io::Error::new(io::ErrorKind::InvalidData, "invalid HTTP request line"))?;
  let mut request_parts = request_line.split_ascii_whitespace();
  let method = request_parts.next().unwrap_or_default().to_string();
  let target = request_parts.next().unwrap_or_default().to_string();
  let version = request_parts.next().unwrap_or_default().to_string();
  if method.is_empty() || target.is_empty() || version.is_empty() || request_parts.next().is_some() {
    return Err(io::Error::new(io::ErrorKind::InvalidData, "invalid HTTP request line"));
  }
  let mut headers = HashMap::new();
  for line in lines {
    let line = line.trim();
    if line.is_empty() {
      continue;
    }
    let (name, value) = line
      .split_once(':')
      .ok_or_else(|| io::Error::new(io::ErrorKind::InvalidData, "invalid HTTP header"))?;
    let name = name.trim().to_ascii_lowercase();
    if name.is_empty() || !name.bytes().all(|byte| byte.is_ascii_alphanumeric() || byte == b'-') {
      return Err(io::Error::new(io::ErrorKind::InvalidData, "invalid HTTP header name"));
    }
    if headers.insert(name, value.trim().to_string()).is_some() {
      return Err(io::Error::new(io::ErrorKind::InvalidData, "duplicate HTTP header"));
    }
  }
  Ok(HttpRequest { method, target, version, headers })
}

fn header_end(bytes: &[u8]) -> Option<usize> {
  bytes.windows(4).position(|window| window == b"\r\n\r\n").map(|index| index + 4)
    .or_else(|| bytes.windows(2).position(|window| window == b"\n\n").map(|index| index + 2))
}

fn read_http_request(
  reader: &mut BufReader<TcpStream>,
  pending: &mut Vec<u8>,
  deadline: Instant,
) -> io::Result<Option<HttpRequest>> {
  loop {
    if Instant::now() >= deadline {
      return Err(io::Error::new(io::ErrorKind::TimedOut, "HTTP request deadline exceeded"));
    }
    if let Some(end) = header_end(pending) {
      let header = pending.drain(..end).collect::<Vec<_>>();
      return parse_http_request_bytes(&header).map(Some);
    }
    if pending.len() > MUSIC_STREAM_MAX_REQUEST_HEADER_BYTES {
      return Err(io::Error::new(io::ErrorKind::InvalidData, "HTTP headers are too large"));
    }
    let mut chunk = [0u8; 4096];
    match reader.read(&mut chunk) {
      Ok(0) => {
        return if pending.is_empty() {
          Ok(None)
        } else {
          Err(io::Error::new(io::ErrorKind::UnexpectedEof, "HTTP headers ended early"))
        };
      }
      Ok(bytes) => pending.extend_from_slice(&chunk[..bytes]),
      Err(error) if matches!(error.kind(), io::ErrorKind::TimedOut | io::ErrorKind::WouldBlock) => {
        if Instant::now() >= deadline {
          return Err(io::Error::new(io::ErrorKind::TimedOut, "HTTP request deadline exceeded"));
        }
      }
      Err(error) => return Err(error),
    }
  }
}

fn request_keep_alive(request: &HttpRequest) -> bool {
  let connection = request.headers.get("connection").map(String::as_str).unwrap_or_default();
  if connection.split(',').any(|value| value.trim().eq_ignore_ascii_case("close")) {
    return false;
  }
  request.version.eq_ignore_ascii_case("HTTP/1.1")
    || connection.split(',').any(|value| value.trim().eq_ignore_ascii_case("keep-alive"))
}

fn host_is_allowed(request: &HttpRequest, origin: &str) -> bool {
  let authority = origin.strip_prefix("http://").unwrap_or(origin);
  request.headers.get("host").map(String::as_str).map(|host| host.eq_ignore_ascii_case(authority)).unwrap_or(false)
}

fn target_path(target: &str) -> Option<&str> {
  if !target.starts_with('/') || target.contains('?') || target.contains('#') || target.contains('\\') {
    return None;
  }
  Some(target)
}

fn write_busy_response(stream: &mut TcpStream) {
  let _ = write_http_headers(
    stream,
    503,
    "Service Unavailable",
    "text/plain; charset=utf-8",
    0,
    None,
    false,
    None,
  );
  let _ = stream.shutdown(Shutdown::Both);
}

fn write_http_headers(
  stream: &mut TcpStream,
  status: u16,
  reason: &str,
  mime: &str,
  content_length: u64,
  content_range: Option<&str>,
  keep_alive: bool,
  allow: Option<&str>,
) -> io::Result<()> {
  let connection = if keep_alive { "keep-alive" } else { "close" };
  // The media element uses anonymous CORS for Web Audio. No credentials are
  // accepted, so wildcard origin is the narrowest policy that works across
  // Tauri's platform-specific page origins while the grant token protects the
  // resource itself.
  let mut headers = format!(
    "HTTP/1.1 {status} {reason}\r\nContent-Type: {mime}\r\nContent-Length: {content_length}\r\nAccept-Ranges: bytes\r\nAccess-Control-Allow-Origin: *\r\nAccess-Control-Allow-Methods: GET, HEAD, OPTIONS\r\nAccess-Control-Allow-Headers: Range\r\nAccess-Control-Expose-Headers: Accept-Ranges, Content-Length, Content-Range, Content-Type\r\nConnection: {connection}\r\n"
  );
  if let Some(content_range) = content_range {
    headers.push_str("Content-Range: ");
    headers.push_str(content_range);
    headers.push_str("\r\n");
  }
  if let Some(allow) = allow {
    headers.push_str("Allow: ");
    headers.push_str(allow);
    headers.push_str("\r\n");
  }
  headers.push_str("\r\n");
  stream.write_all(headers.as_bytes())
}

fn write_http_text_response(stream: &mut TcpStream, status: u16, reason: &str, body: &[u8]) -> io::Result<()> {
  write_http_response(stream, status, reason, "text/plain; charset=utf-8", body)
}

fn write_http_response(stream: &mut TcpStream, status: u16, reason: &str, mime: &str, body: &[u8]) -> io::Result<()> {
  write_http_headers(
    stream,
    status,
    reason,
    mime,
    body.len() as u64,
    None,
    false,
    None,
  )?;
  stream.write_all(body)
}

fn write_method_not_allowed(stream: &mut TcpStream) -> io::Result<()> {
  write_http_headers(
    stream,
    405,
    "Method Not Allowed",
    "text/plain; charset=utf-8",
    0,
    None,
    false,
    Some("GET, HEAD, OPTIONS"),
  )
}

struct StreamBodyResult {
  bytes: u64,
  first_body_chunk: Option<Duration>,
}

fn stream_cancelled_error() -> io::Error {
  io::Error::new(io::ErrorKind::Interrupted, "music stream cancelled")
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum PeerConnectionState {
  Open,
  ReadSideClosed,
  Disconnected,
}

#[cfg(windows)]
fn peer_connection_state(stream: &TcpStream) -> PeerConnectionState {
  use windows_sys::Win32::Networking::WinSock::{WSAPoll, WSAPOLLFD, POLLERR, POLLHUP, POLLNVAL, POLLRDNORM};
  let mut descriptor = WSAPOLLFD {
    fd: stream.as_raw_socket() as usize,
    events: POLLRDNORM,
    revents: 0,
  };
  let result = unsafe { WSAPoll(&mut descriptor, 1, 0) };
  if result < 0 || (descriptor.revents & (POLLERR | POLLNVAL)) != 0 {
    return PeerConnectionState::Disconnected;
  }
  if (descriptor.revents & POLLHUP) != 0 {
    return PeerConnectionState::ReadSideClosed;
  }
  if result == 0 || (descriptor.revents & POLLRDNORM) == 0 {
    return PeerConnectionState::Open;
  }
  let mut probe = [0u8; 1];
  match stream.peek(&mut probe) {
    Ok(0) => PeerConnectionState::ReadSideClosed,
    Ok(_) => PeerConnectionState::Open,
    Err(error) if matches!(
      error.kind(),
      io::ErrorKind::BrokenPipe
        | io::ErrorKind::ConnectionReset
        | io::ErrorKind::ConnectionAborted
        | io::ErrorKind::NotConnected
    ) => PeerConnectionState::Disconnected,
    Err(_) => PeerConnectionState::Open,
  }
}

#[cfg(unix)]
fn peer_connection_state(stream: &TcpStream) -> PeerConnectionState {
  let mut descriptor = libc::pollfd {
    fd: stream.as_raw_fd(),
    events: libc::POLLIN,
    revents: 0,
  };
  let result = unsafe { libc::poll(&mut descriptor, 1, 0) };
  if result < 0 || (descriptor.revents & (libc::POLLERR | libc::POLLNVAL)) != 0 {
    return PeerConnectionState::Disconnected;
  }
  if (descriptor.revents & libc::POLLHUP) != 0 {
    return PeerConnectionState::ReadSideClosed;
  }
  if result == 0 || (descriptor.revents & libc::POLLIN) == 0 {
    return PeerConnectionState::Open;
  }
  let mut probe = [0u8; 1];
  match stream.peek(&mut probe) {
    Ok(0) => PeerConnectionState::ReadSideClosed,
    Ok(_) => PeerConnectionState::Open,
    Err(error) if matches!(
      error.kind(),
      io::ErrorKind::BrokenPipe
        | io::ErrorKind::ConnectionReset
        | io::ErrorKind::ConnectionAborted
        | io::ErrorKind::NotConnected
    ) => PeerConnectionState::Disconnected,
    Err(_) => PeerConnectionState::Open,
  }
}

#[cfg(not(any(windows, unix)))]
fn peer_connection_state(_stream: &TcpStream) -> PeerConnectionState {
  PeerConnectionState::Open
}

fn peer_response_closed(stream: &TcpStream) -> bool {
  // A FIN only closes the peer's request direction. HTTP permits a client to
  // half-close after sending a complete GET and continue receiving the body.
  // Only reset/error states, or a failed response write, prove that the
  // response owner is gone; parser EOF remains a normal end-of-input signal.
  matches!(peer_connection_state(stream), PeerConnectionState::Disconnected)
}

#[cfg(all(any(unix, windows), not(any(target_os = "android", target_os = "ios")), not(test)))]
pub fn run_file_worker_process() {
  run_file_worker_session();
}

#[cfg(all(any(unix, windows), not(any(target_os = "android", target_os = "ios")), not(test)))]
#[derive(Debug, Serialize, Deserialize)]
struct MusicScanWorkerRequest {
  job_id: String,
  root_owner: String,
  flight_owner: String,
  generation: u64,
  operation: String,
  root_path: String,
}

#[cfg(all(any(unix, windows), not(any(target_os = "android", target_os = "ios")), not(test)))]
#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
struct MusicScanWorkerIdentity {
  job_id: String,
  root_owner: String,
  flight_owner: String,
  generation: u64,
}

#[cfg(all(any(unix, windows), not(any(target_os = "android", target_os = "ios")), not(test)))]
#[derive(Debug, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
enum MusicScanWorkerFrame {
  Root { owner: MusicScanWorkerIdentity, canonical_root: String },
  Entry { owner: MusicScanWorkerIdentity, entry: MusicScanEntry },
  Error { owner: MusicScanWorkerIdentity, error: MusicScanError },
  Done { owner: MusicScanWorkerIdentity, entries: usize, errors: usize },
  Failure { owner: MusicScanWorkerIdentity, error: MusicNativeError },
}

#[cfg(all(any(unix, windows), not(any(target_os = "android", target_os = "ios")), not(test)))]
fn write_music_scan_frame(output: &mut impl Write, frame: &MusicScanWorkerFrame, total: &mut usize) -> io::Result<()> {
  let payload = serde_json::to_vec(frame)
    .map_err(|_| io::Error::new(io::ErrorKind::InvalidData, "music scan worker frame could not be encoded"))?;
  if payload.is_empty() || payload.len() > MUSIC_SCAN_FRAME_MAX_BYTES {
    return Err(io::Error::new(io::ErrorKind::InvalidData, "music scan worker frame exceeded its bound"));
  }
  *total = (*total).saturating_add(4 + payload.len());
  if *total > MUSIC_SCAN_TOTAL_MAX_BYTES {
    return Err(io::Error::new(io::ErrorKind::InvalidData, "music scan worker output exceeded its bound"));
  }
  output.write_all(&(payload.len() as u32).to_le_bytes())?;
  output.write_all(&payload)?;
  output.flush()
}

#[cfg(all(any(unix, windows), not(any(target_os = "android", target_os = "ios")), not(test)))]
fn read_music_scan_request(input: &mut impl Read) -> io::Result<MusicScanWorkerRequest> {
  let mut length = [0u8; 4];
  input.read_exact(&mut length)?;
  let length = u32::from_le_bytes(length) as usize;
  if length == 0 || length > MUSIC_SCAN_FRAME_MAX_BYTES {
    return Err(io::Error::new(io::ErrorKind::InvalidData, "music scan request frame exceeded its bound"));
  }
  let mut payload = vec![0u8; length];
  input.read_exact(&mut payload)?;
  let request: MusicScanWorkerRequest = serde_json::from_slice(&payload)
    .map_err(|_| io::Error::new(io::ErrorKind::InvalidData, "music scan request frame was malformed"))?;
  if request.job_id.is_empty() || request.root_owner.is_empty() || request.flight_owner.is_empty()
    || request.job_id.len() > 128 || request.root_owner.len() > 128 || request.flight_owner.len() > 128
    || request.root_path.is_empty() || request.root_path.len() > MUSIC_FILE_WORKER_MAX_PATH_BYTES
    || !matches!(request.operation.as_str(), "scan" | "register")
  {
    return Err(io::Error::new(io::ErrorKind::InvalidInput, "music scan request owner or path is invalid"));
  }
  Ok(request)
}

#[cfg(all(any(unix, windows), not(any(target_os = "android", target_os = "ios")), not(test)))]
fn run_music_scan_worker_job(input: &mut impl Read, output: &mut impl Write) -> io::Result<()> {
  let request = read_music_scan_request(input)?;
  let owner = MusicScanWorkerIdentity {
    job_id: request.job_id.clone(),
    root_owner: request.root_owner.clone(),
    flight_owner: request.flight_owner.clone(),
    generation: request.generation,
  };
  let mut total = 0usize;
  let root = match canonical_music_root(&request.root_path) {
    Ok(root) => root,
    Err(error) => {
      write_music_scan_frame(output, &MusicScanWorkerFrame::Failure { owner: owner.clone(), error: native_io_error(&request.operation, &error) }, &mut total)?;
      return Ok(());
    }
  };
  write_music_scan_frame(output, &MusicScanWorkerFrame::Root {
    owner: owner.clone(),
    canonical_root: root.to_string_lossy().into_owned(),
  }, &mut total)?;
  let mut proceed = [0u8; 1];
  input.read_exact(&mut proceed)?;
  if proceed[0] != 1 { return Ok(()); }

  let (entries, errors) = if request.operation == "scan" {
    match scan_root_bounded(&root) {
      Ok(value) => value,
      Err(error) => {
        write_music_scan_frame(output, &MusicScanWorkerFrame::Failure { owner: owner.clone(), error: native_io_error("scan", &error) }, &mut total)?;
        return Ok(());
      }
    }
  } else {
    (Vec::new(), Vec::new())
  };
  for entry in &entries {
    write_music_scan_frame(output, &MusicScanWorkerFrame::Entry { owner: owner.clone(), entry: entry.clone() }, &mut total)?;
  }
  for error in &errors {
    write_music_scan_frame(output, &MusicScanWorkerFrame::Error { owner: owner.clone(), error: error.clone() }, &mut total)?;
  }
  write_music_scan_frame(output, &MusicScanWorkerFrame::Done { owner, entries: entries.len(), errors: errors.len() }, &mut total)
}

#[cfg(all(any(unix, windows), not(any(target_os = "android", target_os = "ios")), not(test)))]
fn run_file_worker_session() {
  let stdin = std::io::stdin();
  let stdout = std::io::stdout();
  let mut input = stdin.lock();
  let mut output = stdout.lock();
  let mut file: Option<File> = None;
  loop {
    let mut operation = [0u8; 1];
    if input.read_exact(&mut operation).is_err() {
      break;
    }
    match operation[0] {
      1 => {
        let mut command = [0u8; 12];
        if input.read_exact(&mut command).is_err() {
          break;
        }
        let mut offset_bytes = [0u8; 8];
        offset_bytes.copy_from_slice(&command[..8]);
        let offset = u64::from_le_bytes(offset_bytes);
        let mut length_bytes = [0u8; 4];
        length_bytes.copy_from_slice(&command[8..12]);
        let length = u32::from_le_bytes(length_bytes) as usize;
        let result = (|| -> io::Result<Vec<u8>> {
          if length > MUSIC_STREAM_IO_BUFFER_BYTES {
            return Err(io::Error::new(ErrorKind::InvalidInput, "music read buffer is too large"));
          }
          let file = file.as_mut().ok_or_else(|| io::Error::new(ErrorKind::NotConnected, "music file is not open"))?;
          file.seek(SeekFrom::Start(offset))?;
          let mut bytes = vec![0u8; length];
          file.read_exact(&mut bytes)?;
          Ok(bytes)
        })();
        let mut response = [0u8; 5];
        let bytes = match result {
          Ok(bytes) => bytes,
          Err(error) => {
            response[0] = native_wire_error_code(error.kind());
            if output.write_all(&response).and_then(|_| output.flush()).is_err() { break; }
            continue;
          }
        };
        response[1..5].copy_from_slice(&(bytes.len() as u32).to_le_bytes());
        if output.write_all(&response).and_then(|_| output.write_all(&bytes)).and_then(|_| output.flush()).is_err() {
          break;
        }
      }
      2 => {
        let mut lengths = [0u8; 8];
        if input.read_exact(&mut lengths).is_err() {
          break;
        }
        let mut root_length = [0u8; 4];
        root_length.copy_from_slice(&lengths[..4]);
        let mut relative_length = [0u8; 4];
        relative_length.copy_from_slice(&lengths[4..]);
        let root_length = u32::from_le_bytes(root_length) as usize;
        let relative_length = u32::from_le_bytes(relative_length) as usize;
        if root_length > MUSIC_FILE_WORKER_MAX_PATH_BYTES || relative_length > MUSIC_FILE_WORKER_MAX_PATH_BYTES {
          break;
        }
        let mut root = vec![0u8; root_length];
        let mut relative = vec![0u8; relative_length];
        if input.read_exact(&mut root).and_then(|_| input.read_exact(&mut relative)).is_err() {
          break;
        }
        let opened = String::from_utf8(root)
          .ok()
          .zip(String::from_utf8(relative).ok())
          .map(|(root, relative)| open_stream_file_from_root(Path::new(&root), Path::new(&relative), false));
        let mut response = [0u8; 9];
        match opened {
          Some(Ok((next_file, _, length))) => {
            file = Some(next_file);
            response[1..9].copy_from_slice(&length.to_le_bytes());
          }
          Some(Err(error)) => response[0] = native_wire_error_code(error.kind()),
          None => response[0] = 7,
        }
        if output.write_all(&response).and_then(|_| output.flush()).is_err() {
          break;
        }
      }
      3 => {
        let mut lengths = [0u8; 8];
        if input.read_exact(&mut lengths).is_err() {
          break;
        }
        let mut root_length = [0u8; 4];
        root_length.copy_from_slice(&lengths[..4]);
        let mut relative_length = [0u8; 4];
        relative_length.copy_from_slice(&lengths[4..]);
        let root_length = u32::from_le_bytes(root_length) as usize;
        let relative_length = u32::from_le_bytes(relative_length) as usize;
        if root_length > MUSIC_FILE_WORKER_MAX_PATH_BYTES || relative_length > MUSIC_FILE_WORKER_MAX_PATH_BYTES {
          break;
        }
        let mut root = vec![0u8; root_length];
        let mut relative = vec![0u8; relative_length];
        if input.read_exact(&mut root).and_then(|_| input.read_exact(&mut relative)).is_err() {
          break;
        }
        let identity = String::from_utf8(root)
          .ok()
          .zip(String::from_utf8(relative).ok())
          .map(|(root, relative)| {
            open_stream_file_from_root(Path::new(&root), Path::new(&relative), false)
              .and_then(|(next_file, _, length)| {
                let metadata = next_file.metadata()?;
                Ok((next_file, length, modified_millis(&metadata)))
              })
          });
        let mut response = [0u8; 17];
        match identity {
          Some(Ok((next_file, length, last_modified))) => {
            file = Some(next_file);
            response[1..9].copy_from_slice(&length.to_le_bytes());
            response[9..17].copy_from_slice(&last_modified.unwrap_or(u64::MAX).to_le_bytes());
          }
          Some(Err(error)) => response[0] = native_wire_error_code(error.kind()),
          None => response[0] = 7,
        }
        if output.write_all(&response).and_then(|_| output.flush()).is_err() {
          break;
        }
      }
      4 => {
        let mut path_length = [0u8; 4];
        if input.read_exact(&mut path_length).is_err() {
          break;
        }
        let path_length = u32::from_le_bytes(path_length) as usize;
        if path_length > MUSIC_FILE_WORKER_MAX_PATH_BYTES {
          break;
        }
        let mut path = vec![0u8; path_length];
        if input.read_exact(&mut path).is_err() {
          break;
        }
        let identity = String::from_utf8(path).ok().map(|path| {
          let canonical_path = fs::canonicalize(&path)?;
          let metadata = fs::metadata(&canonical_path)?;
          if !metadata.is_file() {
            return Err(io::Error::new(ErrorKind::InvalidInput, "music target is not a file"));
          }
          let canonical = canonical_path.to_string_lossy().into_owned().into_bytes();
          if canonical.len() > MUSIC_FILE_WORKER_MAX_PATH_BYTES {
            return Err(io::Error::new(ErrorKind::InvalidInput, "music canonical path is too long"));
          }
          Ok((metadata.len(), modified_millis(&metadata), canonical))
        });
        let mut response = [0u8; 21];
        let mut canonical = Vec::new();
        match identity {
          Some(Ok((size, last_modified, path))) => {
            response[1..9].copy_from_slice(&size.to_le_bytes());
            response[9..17].copy_from_slice(&last_modified.unwrap_or(u64::MAX).to_le_bytes());
            response[17..21].copy_from_slice(&(path.len() as u32).to_le_bytes());
            canonical = path;
          }
          Some(Err(error)) => response[0] = native_wire_error_code(error.kind()),
          None => response[0] = 7,
        }
        if output.write_all(&response).and_then(|_| output.write_all(&canonical)).and_then(|_| output.flush()).is_err() {
          break;
        }
      }
      5 => {
        if run_music_scan_worker_job(&mut input, &mut output).is_err() { break; }
        // A scan/register job is one physical operation. Closing the same
        // worker session lets the supervisor observe process exit and reap it.
        break;
      }
      _ => break,
    }
  }
}

#[cfg(all(any(unix, windows), not(any(target_os = "android", target_os = "ios")), not(test)))]
struct MusicScanJobOwner {
  job_id: String,
  root_owner: String,
  flight_owner: String,
  generation: u64,
}

#[cfg(all(any(unix, windows), not(any(target_os = "android", target_os = "ios")), not(test)))]
fn music_scan_owner(
  job_id: Option<String>,
  root_owner: Option<String>,
  flight_owner: Option<String>,
  generation: Option<u64>,
  operation: &str,
) -> Result<MusicScanJobOwner, MusicNativeError> {
  let job_id = job_id.filter(|value| !value.is_empty()).unwrap_or_else(|| Uuid::new_v4().simple().to_string());
  let root_owner = root_owner.filter(|value| !value.is_empty()).unwrap_or_else(|| Uuid::new_v4().simple().to_string());
  let flight_owner = flight_owner.filter(|value| !value.is_empty()).unwrap_or_else(|| Uuid::new_v4().simple().to_string());
  let valid = |value: &str| value.len() <= 128 && value.bytes().all(|byte| byte.is_ascii_alphanumeric() || b"-_.:".contains(&byte));
  if !valid(&job_id) || !valid(&root_owner) || !valid(&flight_owner) {
    return Err(MusicNativeError::new("NATIVE_INVALID_REQUEST", operation, 400, false, "Music scan owner is invalid"));
  }
  Ok(MusicScanJobOwner { job_id, root_owner, flight_owner, generation: generation.unwrap_or(0) })
}

#[cfg(all(any(unix, windows), not(any(target_os = "android", target_os = "ios")), not(test)))]
struct MusicScanParentResult {
  root: PathBuf,
  entries: Vec<MusicScanEntry>,
  errors: Vec<MusicScanError>,
}

#[cfg(all(any(unix, windows), not(any(target_os = "android", target_os = "ios")), not(test)))]
struct MusicScanWorkerTaskOwner(Arc<NativeMusicScanJob>);

#[cfg(all(any(unix, windows), not(any(target_os = "android", target_os = "ios")), not(test)))]
impl Drop for MusicScanWorkerTaskOwner {
  fn drop(&mut self) { self.0.mark_worker_done(); }
}

#[cfg(all(any(unix, windows), not(any(target_os = "android", target_os = "ios")), not(test)))]
fn run_music_scan_parent_job(
  supervisor: Arc<NativeMusicScanSupervisor>,
  job: Arc<NativeMusicScanJob>,
  root_path: String,
  app: tauri::AppHandle,
) -> Result<MusicScanParentResult, MusicNativeError> {
  let _owner = MusicScanWorkerTaskOwner(job.clone());
  let mut worker = match MusicScanWorkerClient::spawn(supervisor, job.clone()) {
    Ok(worker) => worker,
    Err(error) => {
      job.fail();
      return Err(native_io_error(&job.operation, &error));
    }
  };
  let result = worker.execute(&root_path, &app);
  if result.is_err() && !job.is_cancelled_or_expired() { job.fail(); }
  if result.is_ok() { job.request_finish(); }
  drop(worker);
  job.mark_worker_done();
  if !job.wait_for_physical_drain(MUSIC_SCAN_CLEANUP_GRACE) {
    return Err(MusicNativeError::new("NATIVE_BUSY", &job.operation, 503, true, "Music worker is quarantined until process exit is confirmed"));
  }
  if result.is_ok() && !job.process_success.load(Ordering::Acquire) {
    return Err(MusicNativeError::new("NATIVE_IO", &job.operation, 503, true, "Music worker exited without a clean reap"));
  }
  let result = result?;
  job.mark_complete()?;
  Ok(result)
}

#[cfg(all(any(unix, windows), not(any(target_os = "android", target_os = "ios")), not(test)))]
struct MusicScanWorkerClient {
  input: Option<ChildStdin>,
  output: ChildStdout,
  job: Arc<NativeMusicScanJob>,
  supervisor: Arc<NativeMusicScanSupervisor>,
  total_bytes: usize,
}

#[cfg(all(any(unix, windows), not(any(target_os = "android", target_os = "ios")), not(test)))]
impl MusicScanWorkerClient {
  fn spawn(supervisor: Arc<NativeMusicScanSupervisor>, job: Arc<NativeMusicScanJob>) -> io::Result<Self> {
    let executable = std::env::current_exe()?;
    let mut command = Command::new(executable);
    command.arg("--yu-music-file-worker")
      .stdin(Stdio::piped())
      .stdout(Stdio::piped())
      .stderr(Stdio::null());
    let mut child = command.spawn()?;
    let input = child.stdin.take();
    let output = child.stdout.take();
    supervisor.attach_child(&job, child)?;
    let input = input.ok_or_else(|| io::Error::new(io::ErrorKind::BrokenPipe, "music scan worker stdin is unavailable"))?;
    let output = output.ok_or_else(|| io::Error::new(io::ErrorKind::BrokenPipe, "music scan worker stdout is unavailable"))?;
    #[cfg(unix)]
    {
      let descriptor_flags = unsafe { libc::fcntl(output.as_raw_fd(), libc::F_GETFL) };
      if descriptor_flags < 0 || unsafe { libc::fcntl(output.as_raw_fd(), libc::F_SETFL, descriptor_flags | libc::O_NONBLOCK) } < 0 {
        return Err(io::Error::last_os_error());
      }
    }
    Ok(Self { input: Some(input), output, job, supervisor, total_bytes: 0 })
  }

  fn execute(&mut self, root_path: &str, app: &tauri::AppHandle) -> Result<MusicScanParentResult, MusicNativeError> {
    let request = MusicScanWorkerRequest {
      job_id: self.job.id.clone(),
      root_owner: self.job.root_owner.clone(),
      flight_owner: self.job.flight_owner.clone(),
      generation: self.job.generation,
      operation: self.job.operation.clone(),
      root_path: root_path.to_string(),
    };
    let payload = serde_json::to_vec(&request)
      .map_err(|_| MusicNativeError::new("NATIVE_INVALID_REQUEST", &self.job.operation, 400, false, "Music worker request could not be encoded"))?;
    if payload.len() > MUSIC_SCAN_FRAME_MAX_BYTES {
      return Err(MusicNativeError::new("NATIVE_INVALID_REQUEST", &self.job.operation, 400, false, "Music worker request exceeded its bound"));
    }
    let input = self.input.as_mut().ok_or_else(|| MusicNativeError::new("NATIVE_IO", &self.job.operation, 503, true, "Music worker input is closed"))?;
    input.write_all(&[5]).and_then(|_| input.write_all(&(payload.len() as u32).to_le_bytes()))
      .and_then(|_| input.write_all(&payload)).and_then(|_| input.flush())
      .map_err(|error| native_io_error(&self.job.operation, &error))?;
    if self.job.is_cancelled_or_expired() { return Err(self.job.native_error(&self.job.operation)); }

    let mut root = None;
    let mut entries = Vec::new();
    let mut errors = Vec::new();
    let mut seen_entries = HashSet::new();
    let mut seen_errors = HashSet::new();
    loop {
      let frame = self.read_frame().map_err(|error| {
        if self.job.is_cancelled_or_expired() { self.job.native_error(&self.job.operation) }
        else { native_io_error(&self.job.operation, &error) }
      })?;
      match frame {
        MusicScanWorkerFrame::Root { owner, canonical_root } => {
          self.validate_worker_identity(&owner)?;
          if root.is_some() {
            return Err(MusicNativeError::new("NATIVE_INVALID_REQUEST", &self.job.operation, 400, false, "Music worker returned a stale owner"));
          }
          let canonical = PathBuf::from(canonical_root);
          if !canonical.is_absolute() {
            return Err(MusicNativeError::new("NATIVE_INVALID_REQUEST", &self.job.operation, 400, false, "Music worker returned an invalid root"));
          }
          self.supervisor.attach_canonical_root(&self.job, &canonical)?;
          // Root scope is rechecked after canonicalization and before scan
          // continues. The worker cannot issue a token or skip this gate.
          ensure_user_allowed_root(app, &canonical)
            .map_err(|_| MusicNativeError::new("NATIVE_PERMISSION", &self.job.operation, 403, false, "Music folder permission is required"))?;
          let input = self.input.as_mut().ok_or_else(|| MusicNativeError::new("NATIVE_IO", &self.job.operation, 503, true, "Music worker input is closed"))?;
          input.write_all(&[1]).and_then(|_| input.flush())
            .map_err(|error| native_io_error(&self.job.operation, &error))?;
          root = Some(canonical);
        }
        MusicScanWorkerFrame::Entry { owner, entry } => {
          self.validate_worker_identity(&owner)?;
          if self.job.operation != "scan" { return Err(MusicNativeError::new("NATIVE_INVALID_REQUEST", &self.job.operation, 400, false, "Registration worker returned scan entries")); }
          let Some(canonical) = root.as_deref() else { return Err(MusicNativeError::new("NATIVE_INVALID_REQUEST", &self.job.operation, 400, false, "Music worker omitted its root owner")); };
          validate_music_scan_entry(canonical, &entry)?;
          if !seen_entries.insert(entry.relative_path.clone()) {
            return Err(MusicNativeError::new("NATIVE_INVALID_REQUEST", &self.job.operation, 400, false, "Music worker returned duplicate entries"));
          }
          entries.push(entry);
        }
        MusicScanWorkerFrame::Error { owner, error } => {
          self.validate_worker_identity(&owner)?;
          if self.job.operation != "scan" { return Err(MusicNativeError::new("NATIVE_INVALID_REQUEST", &self.job.operation, 400, false, "Registration worker returned scan errors")); }
          if root.is_none() || !valid_music_relative_path(&error.relative_path, true)
            || !matches!(error.code.as_str(), "NATIVE_PERMISSION" | "NATIVE_NOT_FOUND" | "NATIVE_TIMED_OUT" | "NATIVE_UNSUPPORTED_FORMAT" | "NATIVE_CANCELLED" | "NATIVE_BUSY" | "NATIVE_INVALID_REQUEST" | "NATIVE_IO")
            || !seen_errors.insert(error.relative_path.clone())
          {
            return Err(MusicNativeError::new("NATIVE_INVALID_REQUEST", &self.job.operation, 400, false, "Music worker returned an invalid or duplicate scan error record"));
          }
          errors.push(error);
        }
        MusicScanWorkerFrame::Failure { owner, error } => {
          self.validate_worker_identity(&owner)?;
          if error.operation != self.job.operation {
            return Err(MusicNativeError::new("NATIVE_INVALID_REQUEST", &self.job.operation, 400, false, "Music worker returned a stale failure"));
          }
          return Err(error);
        }
        MusicScanWorkerFrame::Done { owner, entries: entry_count, errors: error_count } => {
          self.validate_worker_identity(&owner)?;
          if root.is_none() || entry_count != entries.len() || error_count != errors.len()
            || (self.job.operation == "register" && (entry_count != 0 || error_count != 0))
          {
            return Err(MusicNativeError::new("NATIVE_INVALID_REQUEST", &self.job.operation, 400, false, "Music worker returned a partial scan"));
          }
          self.job.request_finish();
          self.input.take();
          self.read_terminal_eof().map_err(|error| native_io_error(&self.job.operation, &error))?;
          return Ok(MusicScanParentResult { root: root.expect("root was validated"), entries, errors });
        }
      }
      if entries.len() + errors.len() > MUSIC_SCAN_RECORD_MAX_COUNT {
        return Err(MusicNativeError::new("NATIVE_BUSY", &self.job.operation, 503, true, "Music scan exceeded the result record limit"));
      }
    }
  }

  fn validate_worker_identity(&self, owner: &MusicScanWorkerIdentity) -> Result<(), MusicNativeError> {
    if owner.job_id != self.job.id || owner.root_owner != self.job.root_owner
      || owner.flight_owner != self.job.flight_owner || owner.generation != self.job.generation
    {
      return Err(MusicNativeError::new("NATIVE_INVALID_REQUEST", &self.job.operation, 400, false, "Music worker returned a stale owner"));
    }
    Ok(())
  }

  fn read_frame(&mut self) -> io::Result<MusicScanWorkerFrame> {
    let mut length = [0u8; 4];
    self.read_exact_bounded(&mut length, self.job.deadline)?;
    let length = u32::from_le_bytes(length) as usize;
    if length == 0 || length > MUSIC_SCAN_FRAME_MAX_BYTES {
      return Err(io::Error::new(io::ErrorKind::InvalidData, "music worker frame exceeded its bound"));
    }
    self.total_bytes = self.total_bytes.saturating_add(4 + length);
    if self.total_bytes > MUSIC_SCAN_TOTAL_MAX_BYTES {
      return Err(io::Error::new(io::ErrorKind::InvalidData, "music worker output exceeded its bound"));
    }
    let mut payload = vec![0u8; length];
    self.read_exact_bounded(&mut payload, self.job.deadline)?;
    serde_json::from_slice(&payload)
      .map_err(|_| io::Error::new(io::ErrorKind::InvalidData, "music worker returned malformed IPC"))
  }

  fn read_exact_bounded(&mut self, target: &mut [u8], deadline: Instant) -> io::Result<()> {
    let mut offset = 0usize;
    while offset < target.len() {
      if self.job.is_cancelled_or_expired() { return Err(io::Error::new(io::ErrorKind::Interrupted, "music scan cancelled or timed out")); }
      match self.read_available(&mut target[offset..]) {
        Ok(0) => return Err(io::Error::new(io::ErrorKind::UnexpectedEof, "music scan worker exited")),
        Ok(bytes) => offset += bytes,
        Err(error) if error.kind() == io::ErrorKind::WouldBlock => self.wait_for_output(deadline)?,
        Err(error) => return Err(error),
      }
    }
    Ok(())
  }

  fn read_terminal_eof(&mut self) -> io::Result<()> {
    let deadline = (Instant::now() + MUSIC_SCAN_CLEANUP_GRACE).min(self.job.deadline);
    loop {
      if self.job.is_cancelled_or_expired() { return Err(io::Error::new(io::ErrorKind::Interrupted, "music scan cancelled or timed out")); }
      let mut byte = [0u8; 1];
      match self.read_available(&mut byte) {
        Ok(0) => return Ok(()),
        Ok(_) => return Err(io::Error::new(io::ErrorKind::InvalidData, "music worker returned trailing IPC after completion")),
        Err(error) if error.kind() == io::ErrorKind::WouldBlock => self.wait_for_output(deadline)?,
        Err(error) => return Err(error),
      }
    }
  }

  fn wait_for_output(&mut self, deadline: Instant) -> io::Result<()> {
    loop {
      if self.job.is_cancelled_or_expired() { return Err(io::Error::new(io::ErrorKind::Interrupted, "music scan cancelled or timed out")); }
      let remaining = deadline.saturating_duration_since(Instant::now());
      if remaining.is_zero() { return Err(io::Error::new(io::ErrorKind::TimedOut, "music worker IPC deadline elapsed")); }
      #[cfg(unix)]
      {
        let mut descriptor = libc::pollfd { fd: self.output.as_raw_fd(), events: libc::POLLIN, revents: 0 };
        let timeout = remaining.as_millis().min(25).max(1) as i32;
        let result = unsafe { libc::poll(&mut descriptor, 1, timeout) };
        if result < 0 {
          let error = io::Error::last_os_error();
          if error.kind() == io::ErrorKind::Interrupted { continue; }
          return Err(error);
        }
        if result > 0 { return Ok(()); }
      }
      #[cfg(windows)]
      {
        use windows_sys::Win32::{Foundation::HANDLE, System::Pipes::PeekNamedPipe};
        let mut available = 0u32;
        let result = unsafe { PeekNamedPipe(self.output.as_raw_handle() as HANDLE, std::ptr::null_mut(), 0, std::ptr::null_mut(), &mut available, std::ptr::null_mut()) };
        if result == 0 { return Err(io::Error::last_os_error()); }
        if available > 0 { return Ok(()); }
        thread::sleep(remaining.min(Duration::from_millis(25)));
      }
    }
  }

  fn read_available(&mut self, target: &mut [u8]) -> io::Result<usize> {
    #[cfg(unix)] { return self.output.read(target); }
    #[cfg(windows)] {
      use windows_sys::Win32::{Foundation::HANDLE, System::Pipes::PeekNamedPipe};
      let mut available = 0u32;
      let result = unsafe { PeekNamedPipe(self.output.as_raw_handle() as HANDLE, std::ptr::null_mut(), 0, std::ptr::null_mut(), &mut available, std::ptr::null_mut()) };
      if result == 0 { return Err(io::Error::last_os_error()); }
      if available == 0 { return Err(io::Error::new(io::ErrorKind::WouldBlock, "music scan worker has no output")); }
      self.output.read(target)
    }
  }
}

#[cfg(all(any(unix, windows), not(any(target_os = "android", target_os = "ios")), not(test)))]
fn valid_music_relative_path(value: &str, allow_root_label: bool) -> bool {
  if allow_root_label && value == "選択フォルダ" { return true; }
  let path = Path::new(value);
  !value.is_empty() && !path.is_absolute() && path.components().all(|component| matches!(component, Component::Normal(_)))
}

#[cfg(all(any(unix, windows), not(any(target_os = "android", target_os = "ios")), not(test)))]
fn validate_music_scan_entry(root: &Path, entry: &MusicScanEntry) -> Result<(), MusicNativeError> {
  let absolute = Path::new(&entry.absolute_path);
  let expected_mime = audio_mime(absolute);
  if !valid_music_relative_path(&entry.relative_path, false)
    || !absolute.is_absolute()
    || !path_within_root(root, absolute)
    || !is_supported_audio_path(&entry.name)
    || expected_mime != Some(entry.mime.as_str())
    || entry.name != Path::new(&entry.relative_path).file_name().and_then(|name| name.to_str()).unwrap_or_default()
  {
    return Err(MusicNativeError::new("NATIVE_INVALID_REQUEST", "scan", 400, false, "Music worker returned an out-of-scope entry"));
  }
  Ok(())
}

#[cfg(all(any(unix, windows), not(any(target_os = "android", target_os = "ios")), not(test)))]
struct DesktopFileReader {
  child: Option<Child>,
  input: ChildStdin,
  output: ChildStdout,
  supervisor: Arc<NativeMusicScanSupervisor>,
  stopped: bool,
}

#[cfg(all(any(unix, windows), not(any(target_os = "android", target_os = "ios")), not(test)))]
impl DesktopFileReader {
  fn spawn_process() -> io::Result<Self> {
    let supervisor = shared_music_scan_supervisor();
    supervisor.reserve_file_reader_slot()?;
    let executable = match std::env::current_exe() {
      Ok(executable) => executable,
      Err(error) => {
        supervisor.release_file_reader_slot();
        return Err(error);
      }
    };
    let mut command = Command::new(executable);
    command
      .arg("--yu-music-file-worker")
      .stdin(Stdio::piped())
      .stdout(Stdio::piped())
      .stderr(Stdio::null());
    let mut child = match command.spawn() {
      Ok(child) => child,
      Err(error) => {
        supervisor.release_file_reader_slot();
        return Err(error);
      }
    };
    let input = match child.stdin.take() {
      Some(input) => input,
      None => {
        supervisor.stop_file_reader(child);
        return Err(io::Error::new(ErrorKind::BrokenPipe, "music file worker stdin is unavailable"));
      }
    };
    let output = match child.stdout.take() {
      Some(output) => output,
      None => {
        supervisor.stop_file_reader(child);
        return Err(io::Error::new(ErrorKind::BrokenPipe, "music file worker stdout is unavailable"));
      }
    };
    #[cfg(unix)]
    {
      let descriptor_flags = unsafe { libc::fcntl(output.as_raw_fd(), libc::F_GETFL) };
      if descriptor_flags < 0 || unsafe { libc::fcntl(output.as_raw_fd(), libc::F_SETFL, descriptor_flags | libc::O_NONBLOCK) } < 0 {
        let error = io::Error::last_os_error();
        drop(input);
        drop(output);
        supervisor.stop_file_reader(child);
        return Err(error);
      }
    }
    Ok(Self { child: Some(child), input, output, supervisor, stopped: false })
  }

  fn spawn(
    root: &Path,
    relative: &Path,
    lifecycle: &ConnectionLifecycle,
    peer_probe: Option<&TcpStream>,
  ) -> io::Result<(Self, u64)> {
    let mut reader = Self::spawn_process()?;
    let length = reader.open(root, relative, lifecycle, peer_probe)?;
    Ok((reader, length))
  }

  fn spawn_empty() -> io::Result<Self> {
    Self::spawn_process()
  }

  fn path_pair_command(operation: u8, root: &Path, relative: &Path) -> io::Result<Vec<u8>> {
    let root = root.to_string_lossy().into_owned().into_bytes();
    let relative = relative.to_string_lossy().into_owned().into_bytes();
    if root.len() > MUSIC_FILE_WORKER_MAX_PATH_BYTES || relative.len() > MUSIC_FILE_WORKER_MAX_PATH_BYTES {
      return Err(io::Error::new(ErrorKind::InvalidInput, "music worker path is too long"));
    }
    let root_length = u32::try_from(root.len()).map_err(|_| io::Error::new(ErrorKind::InvalidInput, "music root path is too long"))?;
    let relative_length = u32::try_from(relative.len()).map_err(|_| io::Error::new(ErrorKind::InvalidInput, "music relative path is too long"))?;
    let mut command = Vec::with_capacity(9 + root.len() + relative.len());
    command.push(operation);
    command.extend_from_slice(&root_length.to_le_bytes());
    command.extend_from_slice(&relative_length.to_le_bytes());
    command.extend_from_slice(&root);
    command.extend_from_slice(&relative);
    Ok(command)
  }

  fn open(
    &mut self,
    root: &Path,
    relative: &Path,
    lifecycle: &ConnectionLifecycle,
    peer_probe: Option<&TcpStream>,
  ) -> io::Result<u64> {
    let command = Self::path_pair_command(2, root, relative)?;
    if let Err(error) = self.input.write_all(&command).and_then(|_| self.input.flush()) {
      self.stop();
      return Err(error);
    }
    let mut response = [0u8; 9];
    let deadline = Instant::now() + MUSIC_STREAM_FILE_OPERATION_TIMEOUT;
    if let Err(error) = self.read_exact_abortable(&mut response, lifecycle, peer_probe, deadline) {
      self.stop();
      return Err(error);
    }
    if response[0] != 0 {
      return Err(native_wire_error(response[0]));
    }
    let mut length_bytes = [0u8; 8];
    length_bytes.copy_from_slice(&response[1..9]);
    Ok(u64::from_le_bytes(length_bytes))
  }

  fn identity_from_root(
    &mut self,
    root: &Path,
    relative: &Path,
    lifecycle: &ConnectionLifecycle,
    peer_probe: Option<&TcpStream>,
  ) -> io::Result<NativeMusicFileIdentity> {
    let command = Self::path_pair_command(3, root, relative)?;
    if let Err(error) = self.input.write_all(&command).and_then(|_| self.input.flush()) {
      self.stop();
      return Err(error);
    }
    let mut response = [0u8; 17];
    let deadline = Instant::now() + MUSIC_STREAM_IDENTITY_OPERATION_TIMEOUT;
    if let Err(error) = self.read_exact_abortable(&mut response, lifecycle, peer_probe, deadline) {
      self.stop();
      return Err(error);
    }
    if response[0] != 0 {
      return Err(native_wire_error(response[0]));
    }
    let mut size = [0u8; 8];
    size.copy_from_slice(&response[1..9]);
    let mut last_modified = [0u8; 8];
    last_modified.copy_from_slice(&response[9..17]);
    Ok(NativeMusicFileIdentity {
      size: u64::from_le_bytes(size),
      last_modified: optional_modified_millis(u64::from_le_bytes(last_modified)),
      canonical_path: None,
    })
  }

  fn identity_by_path(
    &mut self,
    path: &Path,
    lifecycle: &ConnectionLifecycle,
    peer_probe: Option<&TcpStream>,
  ) -> io::Result<NativeMusicFileIdentity> {
    let path = path.to_string_lossy().into_owned().into_bytes();
    if path.len() > MUSIC_FILE_WORKER_MAX_PATH_BYTES {
      return Err(io::Error::new(ErrorKind::InvalidInput, "music worker path is too long"));
    }
    let path_length = u32::try_from(path.len()).map_err(|_| io::Error::new(ErrorKind::InvalidInput, "music path is too long"))?;
    let mut command = Vec::with_capacity(5 + path.len());
    command.push(4);
    command.extend_from_slice(&path_length.to_le_bytes());
    command.extend_from_slice(&path);
    if let Err(error) = self.input.write_all(&command).and_then(|_| self.input.flush()) {
      self.stop();
      return Err(error);
    }
    let mut response = [0u8; 21];
    let deadline = Instant::now() + MUSIC_STREAM_IDENTITY_OPERATION_TIMEOUT;
    if let Err(error) = self.read_exact_abortable(&mut response, lifecycle, peer_probe, deadline) {
      self.stop();
      return Err(error);
    }
    if response[0] != 0 {
      return Err(native_wire_error(response[0]));
    }
    let mut size = [0u8; 8];
    size.copy_from_slice(&response[1..9]);
    let mut last_modified = [0u8; 8];
    last_modified.copy_from_slice(&response[9..17]);
    let mut canonical_length = [0u8; 4];
    canonical_length.copy_from_slice(&response[17..21]);
    let canonical_length = u32::from_le_bytes(canonical_length) as usize;
    if canonical_length > MUSIC_FILE_WORKER_MAX_PATH_BYTES {
      self.stop();
      return Err(io::Error::new(ErrorKind::InvalidData, "music canonical path is too long"));
    }
    let mut canonical = vec![0u8; canonical_length];
    if let Err(error) = self.read_exact_abortable(&mut canonical, lifecycle, peer_probe, deadline) {
      self.stop();
      return Err(error);
    }
    let canonical = String::from_utf8(canonical)
      .map_err(|_| io::Error::new(ErrorKind::InvalidData, "music canonical path is not UTF-8"))?;
    Ok(NativeMusicFileIdentity {
      size: u64::from_le_bytes(size),
      last_modified: optional_modified_millis(u64::from_le_bytes(last_modified)),
      canonical_path: Some(PathBuf::from(canonical)),
    })
  }

  fn stop(&mut self) {
    if self.stopped {
      return;
    }
    self.stopped = true;
    if let Some(child) = self.child.take() {
      self.supervisor.stop_file_reader(child);
    }
  }

  fn wait_for_output(
    &mut self,
    lifecycle: &ConnectionLifecycle,
    peer_probe: Option<&TcpStream>,
    deadline: Instant,
  ) -> io::Result<()> {
    loop {
      if lifecycle.is_cancelled() || peer_probe.is_some_and(peer_response_closed) {
        return Err(stream_cancelled_error());
      }
      let remaining = deadline.saturating_duration_since(Instant::now());
      if remaining.is_zero() {
        return Err(io::Error::new(ErrorKind::TimedOut, "music file worker timed out"));
      }
      if self.child.as_mut().ok_or_else(|| io::Error::new(ErrorKind::BrokenPipe, "music file worker is stopped"))?.try_wait()?.is_some() {
        return Err(io::Error::new(ErrorKind::UnexpectedEof, "music file worker exited"));
      }
      #[cfg(unix)]
      {
        let mut descriptor = libc::pollfd {
          fd: self.output.as_raw_fd(),
          events: libc::POLLIN,
          revents: 0,
        };
        let timeout = remaining.as_millis().min(u128::from(MUSIC_STREAM_READ_POLL_MS)).max(1) as i32;
        let result = unsafe { libc::poll(&mut descriptor, 1, timeout) };
        if result < 0 {
          let error = io::Error::last_os_error();
          if error.kind() == ErrorKind::Interrupted {
            continue;
          }
          return Err(error);
        }
        if result > 0 {
          return Ok(());
        }
      }
      #[cfg(windows)]
      {
        use windows_sys::Win32::{Foundation::HANDLE, System::Pipes::PeekNamedPipe};
        let mut available = 0u32;
        let result = unsafe {
          PeekNamedPipe(
            self.output.as_raw_handle() as HANDLE,
            std::ptr::null_mut(),
            0,
            std::ptr::null_mut(),
            &mut available,
            std::ptr::null_mut(),
          )
        };
        if result == 0 {
          return Err(io::Error::last_os_error());
        }
        if available > 0 {
          return Ok(());
        }
        thread::sleep(remaining.min(Duration::from_millis(u64::from(MUSIC_STREAM_READ_POLL_MS))));
      }
    }
  }

  fn read_exact_abortable(
    &mut self,
    target: &mut [u8],
    lifecycle: &ConnectionLifecycle,
    peer_probe: Option<&TcpStream>,
    deadline: Instant,
  ) -> io::Result<()> {
    let mut offset = 0usize;
    while offset < target.len() {
      match self.read_available(&mut target[offset..]) {
        Ok(0) => return Err(io::Error::new(ErrorKind::UnexpectedEof, "music file worker exited")),
        Ok(bytes) => offset += bytes,
        Err(error) if error.kind() == ErrorKind::WouldBlock => {
          self.wait_for_output(lifecycle, peer_probe, deadline)?;
        }
        Err(error) => return Err(error),
      }
    }
    Ok(())
  }

  fn read_available(&mut self, target: &mut [u8]) -> io::Result<usize> {
    #[cfg(unix)]
    {
      return self.output.read(target);
    }
    #[cfg(windows)]
    {
      use windows_sys::Win32::{Foundation::HANDLE, System::Pipes::PeekNamedPipe};
      let mut available = 0u32;
      let result = unsafe {
        PeekNamedPipe(
          self.output.as_raw_handle() as HANDLE,
          std::ptr::null_mut(),
          0,
          std::ptr::null_mut(),
          &mut available,
          std::ptr::null_mut(),
        )
      };
      if result == 0 {
        return Err(io::Error::last_os_error());
      }
      if available == 0 {
        return Err(io::Error::new(ErrorKind::WouldBlock, "music file worker has no output"));
      }
      self.output.read(target)
    }
  }

  fn read_at(
    &mut self,
    offset: u64,
    target: &mut [u8],
    lifecycle: &ConnectionLifecycle,
    peer_probe: Option<&TcpStream>,
  ) -> io::Result<usize> {
    if target.is_empty() {
      return Ok(0);
    }
    if lifecycle.is_cancelled() || peer_probe.is_some_and(peer_response_closed) {
      return Err(stream_cancelled_error());
    }
    let length = u32::try_from(target.len()).map_err(|_| io::Error::new(ErrorKind::InvalidInput, "music read buffer is too large"))?;
    let mut command = [0u8; 13];
    command[0] = 1;
    command[1..9].copy_from_slice(&offset.to_le_bytes());
    command[9..13].copy_from_slice(&length.to_le_bytes());
    if let Err(error) = self.input.write_all(&command).and_then(|_| self.input.flush()) {
      self.stop();
      return Err(error);
    }
    let mut response = [0u8; 5];
    let deadline = Instant::now() + MUSIC_STREAM_FILE_OPERATION_TIMEOUT;
    if let Err(error) = self.read_exact_abortable(&mut response, lifecycle, peer_probe, deadline) {
      self.stop();
      return Err(error);
    }
    if response[0] != 0 { return Err(native_wire_error(response[0])); }
    let mut length_bytes = [0u8; 4];
    length_bytes.copy_from_slice(&response[1..5]);
    let bytes = u32::from_le_bytes(length_bytes) as usize;
    if bytes > target.len() {
      self.stop();
      return Err(io::Error::new(ErrorKind::InvalidData, "music file worker returned too many bytes"));
    }
    self.read_exact_abortable(&mut target[..bytes], lifecycle, peer_probe, deadline)?;
    Ok(bytes)
  }
}

#[cfg(all(any(unix, windows), not(any(target_os = "android", target_os = "ios")), not(test)))]
impl Drop for DesktopFileReader {
  fn drop(&mut self) { self.stop(); }
}

struct CancellableMusicFile {
  file: Option<File>,
  lifecycle: Arc<ConnectionLifecycle>,
  peer_probe: Option<TcpStream>,
  position: u64,
  length: u64,
  #[cfg(all(any(unix, windows), not(any(target_os = "android", target_os = "ios")), not(test)))]
  process: Option<DesktopFileReader>,
}

impl CancellableMusicFile {
  #[cfg(any(test, target_os = "android", target_os = "ios", not(any(unix, windows))))]
  fn new(file: File, lifecycle: Arc<ConnectionLifecycle>, peer_probe: Option<TcpStream>) -> io::Result<Self> {
    let length = file.metadata()?.len();
    Ok(Self {
      file: Some(file),
      lifecycle,
      peer_probe,
      position: 0,
      length,
      #[cfg(all(any(unix, windows), not(any(target_os = "android", target_os = "ios")), not(test)))]
      process: None,
    })
  }

  #[cfg(all(any(unix, windows), not(any(target_os = "android", target_os = "ios")), not(test)))]
  fn spawn(
    root: &Path,
    relative: &Path,
    lifecycle: Arc<ConnectionLifecycle>,
    peer_probe: Option<TcpStream>,
  ) -> io::Result<(Self, StreamFileInfo)> {
    let mime = audio_mime(relative).ok_or_else(music_file_not_found_error)?;
    let (process, length) = DesktopFileReader::spawn(root, relative, &lifecycle, peer_probe.as_ref())?;
    Ok((
      Self {
        file: None,
        lifecycle,
        peer_probe,
        position: 0,
        length,
        process: Some(process),
      },
      StreamFileInfo { mime, length },
    ))
  }

  #[cfg(all(any(unix, windows), not(any(target_os = "android", target_os = "ios")), not(test)))]
  fn reopen(&mut self, root: &Path, relative: &Path) -> io::Result<StreamFileInfo> {
    let mime = audio_mime(relative).ok_or_else(music_file_not_found_error)?;
    let process = self.process.as_mut().ok_or_else(file_worker_no_file_error)?;
    let length = process.open(root, relative, &self.lifecycle, self.peer_probe.as_ref())?;
    self.position = 0;
    self.length = length;
    Ok(StreamFileInfo { mime, length })
  }
}

impl Read for CancellableMusicFile {
  fn read(&mut self, target: &mut [u8]) -> io::Result<usize> {
    if self.lifecycle.is_cancelled() {
      return Err(stream_cancelled_error());
    }
    self.lifecycle.set_stage(ConnectionStage::FileReadPending);
    #[cfg(all(any(unix, windows), not(any(target_os = "android", target_os = "ios")), not(test)))]
    if let Some(process) = self.process.as_mut() {
      if self.peer_probe.as_ref().is_some_and(peer_response_closed) {
        self.lifecycle.cancel();
        process.stop();
        return Err(stream_cancelled_error());
      }
      let result = process.read_at(self.position, target, &self.lifecycle, self.peer_probe.as_ref());
      return match result {
        Ok(bytes) => {
          self.position = self.position.saturating_add(bytes as u64);
          self.lifecycle.set_stage(ConnectionStage::ResponseWritePending);
          Ok(bytes)
        }
        Err(error) => {
          process.stop();
          Err(error)
        }
      };
    }
    let file = self.file.as_mut().ok_or_else(file_worker_no_file_error)?;
    if self.peer_probe.as_ref().is_some_and(peer_response_closed) {
      self.lifecycle.cancel();
      return Err(stream_cancelled_error());
    }
    file.seek(SeekFrom::Start(self.position))?;
    let result = file.read(target);
    if self.lifecycle.is_cancelled() || self.peer_probe.as_ref().is_some_and(peer_response_closed) {
      self.lifecycle.cancel();
      return Err(stream_cancelled_error());
    }
    self.position = self.position.saturating_add(result.as_ref().map(|bytes| *bytes).unwrap_or(0) as u64);
    self.lifecycle.set_stage(ConnectionStage::ResponseWritePending);
    result
  }
}

impl Seek for CancellableMusicFile {
  fn seek(&mut self, position: SeekFrom) -> io::Result<u64> {
    if self.lifecycle.is_cancelled() {
      return Err(stream_cancelled_error());
    }
    let base = match position {
      SeekFrom::Start(value) => i128::from(value),
      SeekFrom::Current(value) => i128::from(self.position) + i128::from(value),
      SeekFrom::End(value) => i128::from(self.length) + i128::from(value),
    };
    if base < 0 || base > i128::from(u64::MAX) {
      return Err(io::Error::new(io::ErrorKind::InvalidInput, "invalid music seek"));
    }
    self.position = base as u64;
    Ok(self.position)
  }
}


fn stream_file_body<R: Read + Seek, W: Write>(
  reader: &mut R,
  writer: &mut W,
  peer_probe: Option<&TcpStream>,
  start: u64,
  length: u64,
  result: &mut StreamBodyResult,
  lifecycle: &ConnectionLifecycle,
) -> io::Result<()> {
  if lifecycle.is_cancelled() {
    return Err(stream_cancelled_error());
  }
  lifecycle.set_stage(ConnectionStage::FileReadPending);
  reader.seek(SeekFrom::Start(start))?;
  let mut limited = reader.take(length);
  let mut buffer = vec![0u8; MUSIC_STREAM_IO_BUFFER_BYTES];
  let started = Instant::now();
  let mut remaining = length;
  while remaining > 0 {
    if lifecycle.is_cancelled() {
      return Err(stream_cancelled_error());
    }
    let requested = remaining.min(buffer.len() as u64) as usize;
    let read = limited.read(&mut buffer[..requested])?;
    if read == 0 {
      return Err(io::Error::new(io::ErrorKind::UnexpectedEof, "music file changed during streaming"));
    }
    lifecycle.set_stage(ConnectionStage::ResponseWritePending);
    if let Err(error) = writer.write_all(&buffer[..read]) {
      lifecycle.cancel();
      return Err(error);
    }
    // The media response owns the connection after the request is parsed;
    // write-side errors are checked in addition to the read-side FIN probe.
    if peer_response_write_failed(peer_probe) {
      lifecycle.cancel();
      return Err(stream_cancelled_error());
    }
    if result.first_body_chunk.is_none() {
      result.first_body_chunk = Some(started.elapsed());
    }
    result.bytes = result.bytes.saturating_add(read as u64);
    remaining -= read as u64;
    if remaining > 0 {
      lifecycle.set_stage(ConnectionStage::ActiveStreaming);
    }
  }
  Ok(())
}

struct ResolvedMusicFile {
  root: PathBuf,
  relative: PathBuf,
}

fn resolve_stream_file(state: &MusicStreamState, path: &str) -> io::Result<ResolvedMusicFile> {
  let (stream_token, encoded_relative_path) = parse_stream_path(path).ok_or_else(music_file_not_found_error)?;
  let relative_path = decode_relative_path(encoded_relative_path).ok_or_else(music_file_not_found_error)?;
  let root = state.root_for_token(stream_token).ok_or_else(music_file_not_found_error)?;
  audio_mime(&relative_path).ok_or_else(|| io::Error::new(io::ErrorKind::Unsupported, "music format is unsupported"))?;
  Ok(ResolvedMusicFile { root, relative: relative_path })
}

fn open_stream_file_from_root(root: &Path, relative: &Path, streaming: bool) -> io::Result<(File, &'static str, u64)> {
  if relative.as_os_str().is_empty() || relative.components().any(|component| !matches!(component, Component::Normal(_))) {
    return Err(music_file_not_found_error());
  }
  let root = fs::canonicalize(root)?;
  let root_metadata = fs::metadata(&root)?;
  if !root_metadata.is_dir() {
    return Err(io::Error::new(io::ErrorKind::InvalidInput, "music root is not a directory"));
  }
  let candidate = root.join(relative);
  let canonical = fs::canonicalize(&candidate)?;
  if !path_within_root(&root, &canonical) {
    return Err(io::Error::new(io::ErrorKind::PermissionDenied, "music file escaped its registered root"));
  }
  let mime = audio_mime(&canonical).ok_or_else(|| io::Error::new(io::ErrorKind::Unsupported, "music format is unsupported"))?;
  let file = open_verified_music_file(&root, &canonical, streaming)?;
  let metadata = file.metadata()?;
  if !metadata.is_file() {
    return Err(io::Error::new(io::ErrorKind::InvalidInput, "music target is not a file"));
  }
  Ok((file, mime, metadata.len()))
}

fn music_file_not_found_error() -> io::Error {
  io::Error::new(io::ErrorKind::NotFound, "music file was not found")
}

fn parse_http_range(value: &str, length: u64) -> Result<Option<ByteRange>, RangeParseError> {
  let value = value.trim();
  let spec = value.strip_prefix("bytes=").ok_or(RangeParseError::Invalid)?.trim();
  if spec.is_empty() {
    return Err(RangeParseError::Invalid);
  }
  if spec.contains(',') {
    return Err(RangeParseError::Multiple);
  }
  if length == 0 {
    return Err(RangeParseError::Invalid);
  }
  let (start, end) = spec.split_once('-').ok_or(RangeParseError::Invalid)?;
  let start = start.trim();
  let end = end.trim();
  if start.is_empty() {
    let suffix = parse_decimal(end).ok_or(RangeParseError::Invalid)?;
    if suffix == 0 {
      return Err(RangeParseError::Invalid);
    }
    let suffix = suffix.min(length);
    return Ok(Some(ByteRange { start: length - suffix, end: length - 1 }));
  }
  let start = parse_decimal(start).ok_or(RangeParseError::Invalid)?;
  if start >= length {
    return Err(RangeParseError::Invalid);
  }
  if end.is_empty() {
    return Ok(Some(ByteRange { start, end: length - 1 }));
  }
  let end = parse_decimal(end).ok_or(RangeParseError::Invalid)?;
  if end < start {
    return Err(RangeParseError::Invalid);
  }
  Ok(Some(ByteRange { start, end: end.min(length - 1) }))
}

fn stream_error_is_disconnect(error: &io::Error) -> bool {
  matches!(
    error.kind(),
    io::ErrorKind::BrokenPipe | io::ErrorKind::ConnectionReset | io::ErrorKind::ConnectionAborted | io::ErrorKind::TimedOut
  )
}

fn peer_response_write_failed(stream: Option<&TcpStream>) -> bool {
  let Some(stream) = stream else { return false; };
  match stream.take_error() {
    Ok(Some(_)) | Err(_) => true,
    Ok(None) => false,
  }
}

fn log_stream_request(
  request_id: u64,
  request: &HttpRequest,
  range: Option<ByteRange>,
  file_open_duration: Duration,
  body: &StreamBodyResult,
  total_duration: Duration,
  cancelled: bool,
  active_streams: usize,
) {
  let method = match request.method.as_str() {
    "GET" | "HEAD" | "OPTIONS" => request.method.as_str(),
    _ => "other",
  };
  log::debug!(
    target: "yu_music_stream",
    "request={} method={} range_start={:?} range_end={:?} file_open_duration_ms={} time_to_first_body_chunk_ms={:?} bytes_streamed={} total_duration_ms={} cancelled={} active_streams={}",
    request_id,
    method,
    range.map(|value| value.start),
    range.map(|value| value.end),
    file_open_duration.as_millis(),
    body.first_body_chunk.map(|value| value.as_millis()),
    body.bytes,
    total_duration.as_millis(),
    cancelled,
    active_streams,
  );
}

#[derive(Clone, Copy)]
struct StreamFileInfo {
  mime: &'static str,
  length: u64,
}

struct ConnectionFileWorker {
  pool: Arc<FileIoPool>,
  lifecycle: Arc<ConnectionLifecycle>,
  peer_probe: Option<TcpStream>,
  session: Arc<Mutex<Option<CancellableMusicFile>>>,
  read_buffer: Option<Vec<u8>>,
}

impl ConnectionFileWorker {
  fn new(pool: Arc<FileIoPool>, lifecycle: Arc<ConnectionLifecycle>, peer_probe: Option<TcpStream>) -> Self {
    Self {
      pool,
      lifecycle,
      peer_probe,
      session: Arc::new(Mutex::new(None)),
      read_buffer: None,
    }
  }

  fn wait<T>(&self, response: Receiver<io::Result<T>>) -> io::Result<T> {
    let deadline = Instant::now() + MUSIC_STREAM_FILE_OPERATION_TIMEOUT;
    let mut cancellation_requested = self.lifecycle.is_cancelled()
      || self.peer_probe.as_ref().is_some_and(peer_response_closed);
    if cancellation_requested {
      self.lifecycle.cancel();
    }
    loop {
      if !cancellation_requested && (self.lifecycle.is_cancelled() || self.peer_probe.as_ref().is_some_and(peer_response_closed)) {
        self.lifecycle.cancel();
        cancellation_requested = true;
      }
      // Cancellation only changes who is allowed to use the result. The pool
      // operation remains owned until it reports its terminal state. Desktop
      // filesystem work belongs to the child process stored in the session;
      // cancellation kills/reaps that owner before this receive completes.
      if cancellation_requested {
        return response.recv().map_err(|_| io::Error::new(io::ErrorKind::BrokenPipe, "music file worker stopped"))
          .and_then(|result| if self.lifecycle.is_cancelled() { Err(stream_cancelled_error()) } else { result });
      }
      let remaining = deadline.saturating_duration_since(Instant::now());
      if remaining.is_zero() {
        self.lifecycle.cancel();
        cancellation_requested = true;
        continue;
      }
      let wait = if remaining < MUSIC_STREAM_READ_TIMEOUT { remaining } else { MUSIC_STREAM_READ_TIMEOUT };
      match response.recv_timeout(wait) {
        Ok(result) => return result,
        Err(mpsc::RecvTimeoutError::Timeout) => {}
        Err(mpsc::RecvTimeoutError::Disconnected) => {
          return Err(io::Error::new(io::ErrorKind::BrokenPipe, "music file worker stopped"));
        }
      }
    }
  }

  fn execute<T, F>(&self, operation: F) -> io::Result<T>
  where
    T: Send + 'static,
    F: FnOnce() -> io::Result<T> + Send + 'static,
  {
    let response = self.pool.enqueue(self.lifecycle.clone(), operation)?;
    self.wait(response)
  }

  fn open(&mut self, state: &MusicStreamState, path: &str) -> io::Result<StreamFileInfo> {
    self.read_buffer = None;
    let resolved = resolve_stream_file(state, path)?;
    let session = self.session.clone();
    let lifecycle = self.lifecycle.clone();
    let peer_probe = self.peer_probe.as_ref().and_then(|stream| stream.try_clone().ok());
    #[cfg(all(any(unix, windows), not(any(target_os = "android", target_os = "ios")), not(test)))]
    {
      let mut session_guard = session
        .lock()
        .map_err(|_| io::Error::other("music file session lock poisoned"))?;
      if let Some(existing) = session_guard.as_mut() {
        let reopened = existing.reopen(&resolved.root, &resolved.relative);
        if reopened.as_ref().is_err_and(|error| error.kind() != io::ErrorKind::NotFound) {
          *session_guard = None;
        }
        return reopened;
      }
      drop(session_guard);
      let (file, info) = CancellableMusicFile::spawn(&resolved.root, &resolved.relative, lifecycle.clone(), peer_probe)?;
      if lifecycle.is_cancelled() {
        return Err(stream_cancelled_error());
      }
      session
        .lock()
        .map_err(|_| io::Error::other("music file session lock poisoned"))?
        .replace(file);
      return Ok(info);
    }
    #[cfg(not(all(any(unix, windows), not(any(target_os = "android", target_os = "ios")), not(test))))]
    {
      let mut session_guard = session
        .lock()
        .map_err(|_| io::Error::other("music file session lock poisoned"))?;
      *session_guard = None;
      drop(session_guard);
      let (file, _, length) = open_stream_file_from_root(&resolved.root, &resolved.relative, false)?;
      if lifecycle.is_cancelled() {
        return Err(stream_cancelled_error());
      }
      session
        .lock()
        .map_err(|_| io::Error::other("music file session lock poisoned"))?
        .replace(CancellableMusicFile::new(file, lifecycle, peer_probe)?);
      let mime = audio_mime(&resolved.relative).ok_or_else(music_file_not_found_error)?;
      Ok(StreamFileInfo { mime, length })
    }
  }
}

impl Read for ConnectionFileWorker {
  fn read(&mut self, target: &mut [u8]) -> io::Result<usize> {
    if target.is_empty() {
      return Ok(0);
    }
    let mut buffer = self.read_buffer.take().unwrap_or_default();
    buffer.resize(target.len(), 0);
    let session = self.session.clone();
    let (buffer, bytes) = self.execute(move || {
      let mut session = session
        .lock()
        .map_err(|_| io::Error::other("music file session lock poisoned"))?;
      session
        .as_mut()
        .ok_or_else(file_worker_no_file_error)
        .and_then(|reader| reader.read(&mut buffer).map(|bytes| (buffer, bytes)))
    })?;
    target[..bytes].copy_from_slice(&buffer[..bytes]);
    self.read_buffer = Some(buffer);
    Ok(bytes)
  }
}

impl Seek for ConnectionFileWorker {
  fn seek(&mut self, position: SeekFrom) -> io::Result<u64> {
    let session = self.session.clone();
    self.execute(move || {
      let mut session = session
        .lock()
        .map_err(|_| io::Error::other("music file session lock poisoned"))?;
      session
        .as_mut()
        .ok_or_else(file_worker_no_file_error)
        .and_then(|reader| reader.seek(position))
    })
  }
}

fn file_worker_no_file_error() -> io::Error {
  io::Error::new(io::ErrorKind::NotConnected, "music file is not open")
}

fn handle_http_request(
  origin: &str,
  metrics: &StreamMetrics,
  state: &MusicStreamState,
  stream: &mut TcpStream,
  request: &HttpRequest,
  request_id: u64,
  lifecycle: &Arc<ConnectionLifecycle>,
  file_pool: &Arc<FileIoPool>,
  file_worker: &mut Option<ConnectionFileWorker>,
) -> io::Result<bool> {
  if lifecycle.is_cancelled() {
    return Err(stream_cancelled_error());
  }
  let keep_alive = request_keep_alive(request);
  if !host_is_allowed(request, origin) {
    lifecycle.set_stage(ConnectionStage::ResponseWritePending);
    write_http_text_response(stream, 400, "Bad Request", b"invalid host")?;
    return Ok(false);
  }
  if request.method == "OPTIONS" {
    lifecycle.set_stage(ConnectionStage::ResponseWritePending);
    write_http_headers(stream, 204, "No Content", "text/plain; charset=utf-8", 0, None, keep_alive, None)?;
    if keep_alive { lifecycle.set_stage(ConnectionStage::KeepAliveWaiting); }
    return Ok(keep_alive);
  }
  if request.method != "GET" && request.method != "HEAD" {
    lifecycle.set_stage(ConnectionStage::ResponseWritePending);
    write_method_not_allowed(stream)?;
    return Ok(false);
  }
  let path = match target_path(&request.target) {
    Some(path) => path,
    None => {
      lifecycle.set_stage(ConnectionStage::ResponseWritePending);
      write_http_text_response(stream, 404, "Not Found", b"not found")?;
      return Ok(false);
    }
  };
  if let Some((stream_token, _)) = parse_stream_path(path) {
    if !state.associate_connection_grant(stream_token, lifecycle) {
      lifecycle.set_stage(ConnectionStage::ResponseWritePending);
      write_http_text_response(stream, 404, "Not Found", b"not found")?;
      return Ok(false);
    }
  }
  let open_started = Instant::now();
  if lifecycle.is_cancelled() {
    return Err(stream_cancelled_error());
  }
  let worker = if let Some(worker) = file_worker.as_mut() {
    worker
  } else {
    let peer_probe = stream.try_clone().ok();
    let worker = ConnectionFileWorker::new(file_pool.clone(), lifecycle.clone(), peer_probe);
    *file_worker = Some(worker);
    file_worker.as_mut().expect("file worker was just installed")
  };
  let StreamFileInfo { mime, length } = match worker.open(state, path) {
    Ok(info) => info,
    Err(error) if lifecycle.is_cancelled() => return Err(error),
    Err(error) => {
      lifecycle.set_stage(ConnectionStage::ResponseWritePending);
      write_native_io_response(stream, &error)?;
      return Ok(false);
    }
  };
  if lifecycle.is_cancelled() {
    return Err(stream_cancelled_error());
  }
  let file_open_duration = open_started.elapsed();
  let mut selected_range = None;
  let (status, reason, start, content_length, content_range) = if let Some(value) = request.headers.get("range") {
    match parse_http_range(value, length) {
      Ok(Some(range)) => {
        selected_range = Some(range);
        (
          206,
          "Partial Content",
          range.start,
          range.end - range.start + 1,
          Some(format!("bytes {}-{}/{}", range.start, range.end, length)),
        )
      }
      Ok(None) => (200, "OK", 0, length, None),
      Err(RangeParseError::Multiple) => {
        // Multi-range multipart bodies are intentionally not implemented.
        // Ignoring the Range header and returning one incremental full body is
        // a safe HTTP fallback for media clients and avoids a multipart Vec.
        (200, "OK", 0, length, None)
      }
      Err(RangeParseError::Invalid) => {
        let content_range = format!("bytes */{length}");
        lifecycle.set_stage(ConnectionStage::ResponseWritePending);
        write_http_headers(stream, 416, "Range Not Satisfiable", mime, 0, Some(&content_range), keep_alive, None)?;
        if keep_alive { lifecycle.set_stage(ConnectionStage::KeepAliveWaiting); }
        return Ok(keep_alive);
      }
    }
  } else {
    (200, "OK", 0, length, None)
  };
  let content_range_ref = content_range.as_deref();
  lifecycle.set_stage(ConnectionStage::ResponseWritePending);
  if let Err(error) = write_http_headers(stream, status, reason, mime, content_length, content_range_ref, keep_alive, None) {
    lifecycle.cancel();
    return Err(error);
  }
  let mut body = StreamBodyResult { bytes: 0, first_body_chunk: None };
  let started = Instant::now();
  if request.method == "GET" && content_length > 0 {
    metrics.stream_started();
    lifecycle.set_stage(ConnectionStage::ActiveStreaming);
    let peer_probe = worker.peer_probe.as_ref().and_then(|probe| probe.try_clone().ok());
    let result = stream_file_body(worker, stream, peer_probe.as_ref(), start, content_length, &mut body, lifecycle);
    let cancelled = lifecycle.is_cancelled() || result.as_ref().is_err_and(|error| stream_error_is_disconnect(error));
    if result.is_err() {
      lifecycle.cancel();
    }
    metrics.stream_finished(body.bytes, body.first_body_chunk, cancelled);
    log_stream_request(
      request_id,
      request,
      selected_range,
      file_open_duration,
      &body,
      started.elapsed(),
      cancelled,
      metrics.active_streams.load(Ordering::Relaxed),
    );
    result?;
  } else {
    log_stream_request(
      request_id,
      request,
      selected_range,
      file_open_duration,
      &body,
      started.elapsed(),
      false,
      metrics.active_streams.load(Ordering::Relaxed),
    );
  }
  if keep_alive { lifecycle.set_stage(ConnectionStage::KeepAliveWaiting); }
  Ok(keep_alive)
}

fn handle_connection(
  mut stream: &mut TcpStream,
  state: &MusicStreamState,
  metrics: &StreamMetrics,
  origin: &str,
  lifecycle: &Arc<ConnectionLifecycle>,
  file_pool: &Arc<FileIoPool>,
) {
  let reader_stream = match stream.try_clone() {
    Ok(stream) => stream,
    Err(_) => {
      lifecycle.cancel();
      return;
    }
  };
  let mut reader = BufReader::new(reader_stream);
  // The reader owns a clone so the response writer can use the original
  // socket. Both handles close together when this bounded worker finishes.
  let mut pending_request_bytes = Vec::new();
  let mut requests_on_connection = 0usize;
  let mut file_worker = None;
  while requests_on_connection < MUSIC_STREAM_MAX_REQUESTS_PER_CONNECTION {
    if lifecycle.is_cancelled() {
      break;
    }
    lifecycle.set_stage(ConnectionStage::RequestParsing);
    let request_deadline = Instant::now() + MUSIC_STREAM_REQUEST_IDLE_TIMEOUT;
    let request = match read_http_request(&mut reader, &mut pending_request_bytes, request_deadline) {
      Ok(Some(request)) => request,
      Ok(None) => break,
      Err(error) if matches!(error.kind(), io::ErrorKind::TimedOut | io::ErrorKind::WouldBlock) => break,
      Err(error) => {
        if lifecycle.is_cancelled() {
          break;
        }
        lifecycle.set_stage(ConnectionStage::ResponseWritePending);
        let _ = write_http_text_response(&mut stream, 400, "Bad Request", b"invalid request");
        log::debug!(target: "yu_music_stream", "request parsing stopped: kind={:?}", error.kind());
        break;
      }
    };
    requests_on_connection += 1;
    let request_id = metrics.begin_request();
    match handle_http_request(origin, metrics, state, &mut stream, &request, request_id, lifecycle, file_pool, &mut file_worker) {
      Ok(true) => {}
      Ok(false) | Err(_) => break,
    }
  }
  lifecycle.close();
  drop(file_worker);
  let _ = stream.shutdown(Shutdown::Both);
}

// Legacy Response<Vec<u8>> compatibility is retained only for the explicit
// benchmark/debug transport. The desktop application defaults to the
// loopback server; this adapter is never selected by normal playback.
pub fn serve_music_request(
  state: &MusicStreamState,
  request: Request<Vec<u8>>,
) -> Response<Vec<u8>> {
  match request.method().as_str() {
    "OPTIONS" => response(StatusCode::NO_CONTENT, "text/plain; charset=utf-8", Vec::new(), None, None),
    "GET" | "HEAD" => serve_media_request(state, &request),
    _ => response(
      StatusCode::METHOD_NOT_ALLOWED,
      "text/plain; charset=utf-8",
      b"method not allowed".to_vec(),
      None,
      Some("GET, HEAD, OPTIONS"),
    ),
  }
}

fn serve_media_request(
  state: &MusicStreamState,
  request: &Request<Vec<u8>>,
) -> Response<Vec<u8>> {
  let (stream_token, encoded_relative_path) = match parse_stream_path(request.uri().path()) {
    Some(target) => target,
    None => return not_found(),
  };
  let relative_path = match decode_relative_path(encoded_relative_path) {
    Some(path) => path,
    None => return not_found(),
  };
  let root = match state.grants.read().ok().and_then(|grants| grants.get(stream_token).cloned()) {
    Some(grant) => grant.root,
    None => return not_found(),
  };
  let (mut file, mime, length) = match open_stream_file_from_root(&root, &relative_path, false) {
    Ok(file) => file,
    Err(error) => return native_io_response(&error),
  };
  let range_header = request.headers().get(header::RANGE).and_then(|value| value.to_str().ok());
  let byte_range = match range_header {
    Some(value) => match parse_range(value, length) {
      Ok(Some(range)) => Some(range),
      _ => return range_not_satisfiable(length, mime),
    },
    None => None,
  };
  let is_head = request.method().as_str() == "HEAD";
  match byte_range {
    Some(range) => {
      let content_length = range.end - range.start + 1;
      let body = if is_head {
        Vec::new()
      } else {
        match read_file_range(&mut file, range) {
          Ok(body) => body,
          Err(_) => return internal_error(),
        }
      };
      response(
        StatusCode::PARTIAL_CONTENT,
        mime,
        body,
        Some((content_length, Some(format!("bytes {}-{}/{}", range.start, range.end, length)))),
        None,
      )
    }
    None => {
      let body = if is_head {
        Vec::new()
      } else {
        match read_full_file(&mut file) {
          Ok(body) => body,
          Err(_) => return internal_error(),
        }
      };
      let content_length = if is_head { length } else { body.len() as u64 };
      response(StatusCode::OK, mime, body, Some((content_length, None)), None)
    }
  }
}

fn parse_stream_path(path: &str) -> Option<(&str, &str)> {
  let path = path.strip_prefix('/')?;
  let mut segments = path.split('/');
  let kind = segments.next()?;
  let token = segments.next()?;
  let encoded_path = segments.next()?;
  if kind != "track" || token.is_empty() || encoded_path.is_empty() || segments.next().is_some() {
    return None;
  }
  if !token.bytes().all(|byte| byte.is_ascii_hexdigit()) {
    return None;
  }
  Some((token, encoded_path))
}

fn decode_relative_path(encoded_path: &str) -> Option<PathBuf> {
  if encoded_path.contains('%') {
    return None;
  }
  let bytes = URL_SAFE_NO_PAD.decode(encoded_path).ok()?;
  let value = String::from_utf8(bytes).ok()?;
  if value.is_empty() || value.contains('\0') || value.contains('\\') || value.starts_with('/') || value.contains(':') {
    return None;
  }
  let path = PathBuf::from(&value);
  if path.components().any(|component| !matches!(component, Component::Normal(_))) {
    return None;
  }
  Some(path)
}

fn parse_range(value: &str, length: u64) -> Result<Option<ByteRange>, ()> {
  let value = value.trim();
  let spec = value.strip_prefix("bytes=").ok_or(())?.trim();
  if spec.is_empty() || spec.contains(',') || length == 0 {
    return Err(());
  }
  let (start, end) = spec.split_once('-').ok_or(())?;
  let start = start.trim();
  let end = end.trim();
  if start.is_empty() {
    let suffix = parse_decimal(end).ok_or(())?;
    if suffix == 0 {
      return Err(());
    }
    let suffix = suffix.min(length);
    return Ok(Some(ByteRange { start: length - suffix, end: length - 1 }));
  }
  let start = parse_decimal(start).ok_or(())?;
  if start >= length {
    return Err(());
  }
  if end.is_empty() {
    let end = start.saturating_add(LEGACY_OPEN_RANGE_CHUNK_BYTES.saturating_sub(1)).min(length - 1);
    return Ok(Some(ByteRange { start, end }));
  }
  let end = parse_decimal(end).ok_or(())?;
  if end < start {
    return Err(());
  }
  Ok(Some(ByteRange { start, end: end.min(length - 1) }))
}

fn parse_decimal(value: &str) -> Option<u64> {
  if value.is_empty() || !value.bytes().all(|byte| byte.is_ascii_digit()) {
    return None;
  }
  value.parse().ok()
}

#[cfg(unix)]
fn open_verified_music_file(root: &Path, canonical: &Path, _streaming: bool) -> std::io::Result<File> {
  use std::os::unix::fs::OpenOptionsExt;
  // Open every path component relative to a directory descriptor with
  // O_NOFOLLOW. Canonicalizing first is useful for the lexical containment
  // check, but it is not sufficient by itself when a parent symlink or mount
  // point can change between validation and open.
  let relative = canonical.strip_prefix(root)
    .map_err(|_| std::io::Error::new(std::io::ErrorKind::PermissionDenied, "music file escaped its registered root"))?;
  let components: Vec<_> = relative.components().collect();
  let (file_component, directory_components) = components.split_last()
    .ok_or_else(|| std::io::Error::new(std::io::ErrorKind::InvalidInput, "music target is a directory"))?;
  let mut directory = OpenOptions::new()
    .read(true)
    .custom_flags(libc::O_DIRECTORY | libc::O_NOFOLLOW | libc::O_CLOEXEC)
    .open(root)?;
  for component in directory_components {
    directory = openat_music_component(&directory, component.as_os_str(), libc::O_RDONLY | libc::O_DIRECTORY | libc::O_NOFOLLOW | libc::O_CLOEXEC)?;
  }
  let file_flags = libc::O_RDONLY | libc::O_NOFOLLOW | libc::O_CLOEXEC;
  openat_music_component(&directory, file_component.as_os_str(), file_flags)
}

#[cfg(not(unix))]
fn open_verified_music_file(root: &Path, canonical: &Path, streaming: bool) -> std::io::Result<File> {
  let file = open_music_file(canonical, streaming)?;
  #[cfg(windows)]
  verify_windows_file_path(&file, root)?;
  Ok(file)
}

#[cfg(unix)]
fn openat_music_component(directory: &File, component: &std::ffi::OsStr, flags: i32) -> std::io::Result<File> {
  let name = CString::new(component.as_bytes())
    .map_err(|_| std::io::Error::new(std::io::ErrorKind::InvalidInput, "music path contains NUL"))?;
  let descriptor = unsafe { libc::openat(directory.as_raw_fd(), name.as_ptr(), flags) };
  if descriptor < 0 {
    return Err(std::io::Error::last_os_error());
  }
  Ok(unsafe { File::from_raw_fd(descriptor) })
}

#[cfg(windows)]
fn open_music_file(path: &Path, streaming: bool) -> std::io::Result<File> {
  use std::os::windows::fs::OpenOptionsExt;
  use windows_sys::Win32::Storage::FileSystem::{FILE_FLAG_OPEN_REPARSE_POINT, FILE_FLAG_OVERLAPPED};

  OpenOptions::new()
    .read(true)
    .custom_flags(FILE_FLAG_OPEN_REPARSE_POINT | if streaming { FILE_FLAG_OVERLAPPED } else { 0 })
    .open(path)
}

#[cfg(not(any(windows, unix)))]
fn open_music_file(path: &Path, _streaming: bool) -> std::io::Result<File> {
  File::open(path)
}

#[cfg(windows)]
fn verify_windows_file_path(file: &File, root: &Path) -> std::io::Result<()> {
  use std::io::{Error, ErrorKind};
  use windows_sys::Win32::Storage::FileSystem::{
    GetFinalPathNameByHandleW,
    FILE_NAME_NORMALIZED,
    VOLUME_NAME_DOS,
  };

  let mut capacity = 512usize;
  let final_path = loop {
    let mut buffer = vec![0u16; capacity];
    let length = unsafe {
      GetFinalPathNameByHandleW(
        file.as_raw_handle(),
        buffer.as_mut_ptr(),
        u32::try_from(buffer.len()).map_err(|_| Error::other("file path is too long"))?,
        FILE_NAME_NORMALIZED | VOLUME_NAME_DOS,
      )
    };
    if length == 0 {
      return Err(Error::last_os_error());
    }
    let length = usize::try_from(length).map_err(|_| Error::other("file path length is invalid"))?;
    if length < buffer.len() {
      buffer.truncate(length);
      break OsString::from_wide(&buffer);
    }
    capacity = capacity.checked_mul(2).ok_or_else(|| Error::other("file path is too long"))?;
    if capacity > 32 * 1024 {
      return Err(Error::new(ErrorKind::InvalidData, "file path is too long"));
    }
  };
  // The handle is the authority: do not canonicalize the returned path a
  // second time, because that would reintroduce a path-based TOCTOU window.
  let actual = normalize_windows_final_path(Path::new(&final_path));
  let registered_root = normalize_windows_final_path(root);
  if path_within_root(&registered_root, &actual) {
    Ok(())
  } else {
    Err(Error::new(ErrorKind::PermissionDenied, "music file escaped its registered root"))
  }
}

#[cfg(windows)]
fn normalize_windows_final_path(path: &Path) -> PathBuf {
  let value = path.to_string_lossy();
  let unprefixed = value.strip_prefix("\\\\?\\UNC\\")
    .map(|rest| format!("\\\\{rest}"))
    .or_else(|| value.strip_prefix("\\\\?\\").map(str::to_string))
    .unwrap_or_else(|| value.to_string());
  let mut normalized = unprefixed;
  while normalized.len() > 3 && (normalized.ends_with('\\') || normalized.ends_with('/')) {
    normalized.pop();
  }
  PathBuf::from(normalized)
}

fn read_full_file(file: &mut File) -> std::io::Result<Vec<u8>> {
  file.seek(SeekFrom::Start(0))?;
  let length = file.metadata()?.len();
  let capacity = usize::try_from(length).map_err(|_| std::io::Error::other("file is too large"))?;
  let mut body = Vec::with_capacity(capacity);
  file.read_to_end(&mut body)?;
  Ok(body)
}

fn read_file_range(file: &mut File, range: ByteRange) -> std::io::Result<Vec<u8>> {
  let length = range.end - range.start + 1;
  let capacity = usize::try_from(length).map_err(|_| std::io::Error::other("range is too large"))?;
  file.seek(SeekFrom::Start(range.start))?;
  let mut body = Vec::with_capacity(capacity);
  file.take(length).read_to_end(&mut body)?;
  if body.len() != capacity {
    return Err(std::io::Error::new(std::io::ErrorKind::UnexpectedEof, "file changed during range read"));
  }
  Ok(body)
}

fn response(
  status: StatusCode,
  content_type: &str,
  body: Vec<u8>,
  range: Option<(u64, Option<String>)>,
  allow: Option<&str>,
) -> Response<Vec<u8>> {
  let content_length = range.as_ref().map(|(length, _)| *length).unwrap_or(body.len() as u64);
  let mut builder = Response::builder()
    .status(status)
    .header(header::CONTENT_TYPE, content_type)
    .header(header::CONTENT_LENGTH, content_length.to_string())
    .header(header::ACCEPT_RANGES, "bytes")
    .header(header::ACCESS_CONTROL_ALLOW_ORIGIN, "*")
    .header(header::ACCESS_CONTROL_ALLOW_METHODS, "GET, HEAD, OPTIONS")
    .header(header::ACCESS_CONTROL_ALLOW_HEADERS, "Range")
    .header(header::ACCESS_CONTROL_EXPOSE_HEADERS, "Accept-Ranges, Content-Length, Content-Range, Content-Type");
  if let Some(allow) = allow {
    builder = builder.header(header::ALLOW, allow);
  }
  if let Some((_, Some(content_range))) = range.as_ref() {
    builder = builder.header(header::CONTENT_RANGE, content_range);
  }
  builder.body(body).expect("music stream response headers are valid")
}

fn not_found() -> Response<Vec<u8>> {
  response(StatusCode::NOT_FOUND, "text/plain; charset=utf-8", b"not found".to_vec(), None, None)
}

fn native_io_response(error: &io::Error) -> Response<Vec<u8>> {
  let native = native_io_error("stream", error);
  let (status, _) = native_http_status(&native.code);
  response(
    StatusCode::from_u16(status).unwrap_or(StatusCode::SERVICE_UNAVAILABLE),
    "application/json; charset=utf-8",
    native_error_body(&native.code),
    None,
    None,
  )
}

fn internal_error() -> Response<Vec<u8>> {
  response(StatusCode::INTERNAL_SERVER_ERROR, "text/plain; charset=utf-8", b"music stream read failed".to_vec(), None, None)
}

fn range_not_satisfiable(length: u64, mime: &str) -> Response<Vec<u8>> {
  let mut result = response(StatusCode::RANGE_NOT_SATISFIABLE, mime, Vec::new(), Some((0, None)), None);
  result.headers_mut().insert(header::CONTENT_RANGE, format!("bytes */{length}").parse().expect("valid content range"));
  result
}

#[cfg(test)]
mod tests {
  use super::*;
  use std::io::Write;

  /// `%TEMP%` is not always writable: inside a Low-integrity workspace the test
  /// process itself runs at Low integrity and is denied writes outside
  /// Low-labelled directories. Fall back to the build directory, which that
  /// same process can write. Test-only; no product behaviour depends on this.
  fn test_temp_root(prefix: &str) -> std::path::PathBuf {
    let candidate = std::env::temp_dir().join(format!("{prefix}-{}", Uuid::new_v4().simple()));
    if std::fs::create_dir_all(&candidate).is_ok() {
      return candidate;
    }
    let fallback = std::path::PathBuf::from(env!("CARGO_MANIFEST_DIR"))
      .join("target/test-scratch")
      .join(format!("{prefix}-{}", Uuid::new_v4().simple()));
    let _ = std::fs::create_dir_all(&fallback);
    fallback
  }

  #[cfg(all(any(unix, windows), not(any(target_os = "android", target_os = "ios"))))]
  fn native_scan_test_supervisor() -> NativeMusicScanSupervisor {
    NativeMusicScanSupervisor {
      registry: Mutex::new(NativeMusicScanRegistry {
        active: HashMap::new(),
        raw_roots: HashMap::new(),
        canonical_roots: HashMap::new(),
        history: VecDeque::new(),
        cancel_tombstones: VecDeque::new(),
      }),
      file_reapers: Mutex::new(Vec::new()),
      file_reader_slots: AtomicUsize::new(0),
      stopping: AtomicBool::new(false),
    }
  }

  #[cfg(all(any(unix, windows), not(any(target_os = "android", target_os = "ios"))))]
  #[test]
  fn native_scan_admission_keeps_quarantine_slot_and_fences_late_grant() {
    let supervisor = native_scan_test_supervisor();
    let job = supervisor.reserve(
      "job-one".to_string(), "scan", "/music", "root-one".to_string(), "flight-one".to_string(), 4,
    ).expect("first physical scan reserves its slot");
    assert!(!job.status().physical_drained, "an admitted job is not called drained before physical exit is observed");
    let blocked = supervisor.reserve(
      "job-two".to_string(), "scan", "/music-alias", "root-two".to_string(), "flight-two".to_string(), 1,
    ).err().expect("the single conservative physical slot rejects aliases too");
    assert_eq!(blocked.code, "NATIVE_BUSY");

    job.timeout();
    let mut grant_count = 0;
    let late = job.mark_grant_issued("scan", || { grant_count += 1; });
    assert!(late.is_err(), "a timed out worker result cannot enter grant issuance");
    assert_eq!(grant_count, 0, "stale result issued no grant");
    assert!(!job.status().physical_drained, "terminal timeout alone does not free the physical slot");
  }

  #[cfg(all(any(unix, windows), not(any(target_os = "android", target_os = "ios"))))]
  #[test]
  fn native_cancel_before_reserve_creates_owner_scoped_tombstone() {
    let supervisor = native_scan_test_supervisor();
    let status = supervisor.cancel("job-cancel-first", "root-owner", "flight-owner", 9)
      .expect("cancel before command admission is recorded");
    assert_eq!(status.state, "NATIVE_CANCELLED");
    assert!(status.physical_drained);
    let cancelled = supervisor.reserve(
      "job-cancel-first".to_string(), "scan", "/music", "root-owner".to_string(), "flight-owner".to_string(), 9,
    ).err().expect("a matching cancelled job ID never launches a worker");
    assert_eq!(cancelled.code, "NATIVE_CANCELLED");
    let wrong_owner = supervisor.reserve(
      "job-cancel-first".to_string(), "scan", "/music", "different-root".to_string(), "flight-owner".to_string(), 9,
    ).err().expect("the tombstone cannot be reused by another owner");
    assert_eq!(wrong_owner.code, "NATIVE_INVALID_REQUEST");
  }

  #[cfg(all(any(unix, windows), not(any(target_os = "android", target_os = "ios"))))]
  #[test]
  fn desktop_file_reader_admission_is_bounded_by_quarantined_process_slots() {
    let supervisor = native_scan_test_supervisor();
    for _ in 0..MUSIC_FILE_REAPER_SLOT_LIMIT {
      supervisor.reserve_file_reader_slot().expect("each fixed physical slot admits one owner");
    }
    let busy = supervisor.reserve_file_reader_slot().expect_err("file worker capacity stays bounded");
    assert_eq!(busy.kind(), io::ErrorKind::WouldBlock);
    supervisor.release_file_reader_slot();
    supervisor.reserve_file_reader_slot().expect("only a released process slot can be reused");
    for _ in 0..MUSIC_FILE_REAPER_SLOT_LIMIT { supervisor.release_file_reader_slot(); }
  }

  #[test]
  fn native_io_errors_preserve_not_found_permission_transient_and_format_codes() {
    let cases = [
      (io::ErrorKind::NotFound, "NATIVE_NOT_FOUND", 404, false),
      (io::ErrorKind::PermissionDenied, "NATIVE_PERMISSION", 403, false),
      (io::ErrorKind::WouldBlock, "NATIVE_BUSY", 503, true),
      (io::ErrorKind::TimedOut, "NATIVE_TIMED_OUT", 504, true),
      (io::ErrorKind::Unsupported, "NATIVE_UNSUPPORTED_FORMAT", 415, false),
    ];
    for (kind, code, status, retryable) in cases {
      let wire_kind = native_wire_error(native_wire_error_code(kind)).kind();
      assert_eq!(wire_kind, kind, "worker wire protocol preserves {kind:?}");
      let error = native_io_error("identity", &io::Error::from(kind));
      assert_eq!(error.code, code);
      assert_eq!(error.status, status);
      assert_eq!(error.retryable, retryable);
      assert_eq!(error.operation, "identity");
    }
    assert_eq!(native_http_status("NATIVE_NOT_FOUND"), (404, "Not Found"));
    assert_eq!(native_http_status("NATIVE_PERMISSION"), (403, "Forbidden"));
    assert_eq!(native_http_status("NATIVE_BUSY"), (503, "Service Unavailable"));
    assert_eq!(native_http_status("NATIVE_TIMED_OUT"), (504, "Gateway Timeout"));
    assert_eq!(native_http_status("NATIVE_UNSUPPORTED_FORMAT"), (415, "Unsupported Media Type"));
    assert_eq!(native_error_body("NATIVE_NOT_FOUND"), br#"{"code":"NATIVE_NOT_FOUND"}"#);
  }

  #[test]
  fn native_unknown_format_is_not_rewritten_as_unsupported_or_resource_budget() {
    // Unknown decoder formats are not an OS I/O kind. This bridge must leave
    // the categorization to the analysis layer instead of inventing an OS
    // error code or an artificial resource limit.
    assert_ne!(native_io_error("decode", &io::Error::other("unknown format")).code, "NATIVE_UNSUPPORTED_FORMAT");
    assert_ne!(native_io_error("decode", &io::Error::other("unknown format")).code, "NATIVE_DECODE_BUDGET");
  }

  #[test]
  fn range_parser_honors_explicit_end_and_caps_only_open_ended_ranges() {
    assert_eq!(parse_range("bytes=0-", 20 * 1024 * 1024).unwrap(), Some(ByteRange { start: 0, end: LEGACY_OPEN_RANGE_CHUNK_BYTES - 1 }));
    assert_eq!(parse_range("bytes=1000-2000", 20_000).unwrap(), Some(ByteRange { start: 1000, end: 2000 }));
    assert_eq!(parse_range("bytes=1000-", 1500).unwrap(), Some(ByteRange { start: 1000, end: 1499 }));
    assert_eq!(parse_range("bytes=-10", 100).unwrap(), Some(ByteRange { start: 90, end: 99 }));
    assert!(parse_range("bytes=100-99", 200).is_err());
    assert!(parse_range("bytes=200-", 200).is_err());
    assert!(parse_range("bytes=0-1,4-5", 200).is_err());
  }

  #[test]
  fn http_range_parser_streams_open_ended_ranges_to_eof_without_an_artificial_cap() {
    let length = 128 * 1024 * 1024;
    assert_eq!(
      parse_http_range("bytes=0-", length).unwrap(),
      Some(ByteRange { start: 0, end: length - 1 })
    );
    assert_eq!(
      parse_http_range("bytes=1000-2000", length).unwrap(),
      Some(ByteRange { start: 1000, end: 2000 })
    );
    assert_eq!(
      parse_http_range("bytes=-10", length).unwrap(),
      Some(ByteRange { start: length - 10, end: length - 1 })
    );
    assert_eq!(
      parse_http_range("bytes=1000-", 1500).unwrap(),
      Some(ByteRange { start: 1000, end: 1499 })
    );
    assert_eq!(parse_http_range("bytes=0-1,4-5", 200), Err(RangeParseError::Multiple));
    assert_eq!(parse_http_range("bytes=200-", 200), Err(RangeParseError::Invalid));
    assert_eq!(parse_http_range("bytes=0-", 0), Err(RangeParseError::Invalid));
  }

  #[test]
  fn connection_lifecycle_has_one_idempotent_close_path() {
    let lifecycle = ConnectionLifecycle::default();
    assert_eq!(lifecycle.stage(), ConnectionStage::Accepted);
    lifecycle.set_stage(ConnectionStage::Queued);
    lifecycle.set_stage(ConnectionStage::RequestParsing);
    lifecycle.set_stage(ConnectionStage::FileReadPending);
    assert_eq!(lifecycle.stage(), ConnectionStage::FileReadPending);
    lifecycle.cancel();
    lifecycle.cancel();
    assert!(lifecycle.is_cancelled());
    assert_eq!(lifecycle.stage(), ConnectionStage::Closed);
    lifecycle.set_stage(ConnectionStage::KeepAliveWaiting);
    assert_eq!(lifecycle.stage(), ConnectionStage::Closed);
  }

  #[test]
  fn parser_deadline_releases_an_idle_connection() {
    let listener = TcpListener::bind(("127.0.0.1", 0)).unwrap();
    let client = TcpStream::connect(listener.local_addr().unwrap()).unwrap();
    let (server, _) = listener.accept().unwrap();
    server.set_read_timeout(Some(MUSIC_STREAM_READ_TIMEOUT)).unwrap();
    let mut reader = BufReader::new(server);
    let mut pending = Vec::new();
    let started = Instant::now();
    let error = match read_http_request(
      &mut reader,
      &mut pending,
      started + Duration::from_millis(120),
    ) {
      Err(error) => error,
      Ok(_) => panic!("idle parser did not reach its deadline"),
    };
    assert_eq!(error.kind(), io::ErrorKind::TimedOut);
    assert!(started.elapsed() < Duration::from_secs(1));
    drop(client);
  }

  fn connected_streams() -> (TcpStream, TcpStream) {
    let listener = TcpListener::bind(("127.0.0.1", 0)).unwrap();
    let address = listener.local_addr().unwrap();
    let client = TcpStream::connect(address).unwrap();
    let (server, _) = listener.accept().unwrap();
    (client, server)
  }

  #[test]
  fn graceful_peer_fin_is_not_treated_as_response_disconnect() {
    let (client, server) = connected_streams();
    client.shutdown(Shutdown::Write).unwrap();
    let mut state = PeerConnectionState::Open;
    for _ in 0..100 {
      state = peer_connection_state(&server);
      if state == PeerConnectionState::ReadSideClosed {
        break;
      }
      std::thread::sleep(Duration::from_millis(1));
    }
    assert_eq!(state, PeerConnectionState::ReadSideClosed);
    assert!(!peer_response_closed(&server));
  }

  #[test]
  fn graceful_peer_fin_does_not_cancel_a_pending_file_read() {
    let root = test_temp_root("yu-music-fin");
    fs::create_dir_all(&root).unwrap();
    let path = root.join("song.mp3");
    fs::write(&path, vec![7u8; MUSIC_STREAM_IO_BUFFER_BYTES]).unwrap();
    let (client, server) = connected_streams();
    client.shutdown(Shutdown::Write).unwrap();
    let lifecycle = Arc::new(ConnectionLifecycle::default());
    let file = File::open(&path).unwrap();
    let mut reader = CancellableMusicFile::new(file, lifecycle.clone(), Some(server.try_clone().unwrap())).unwrap();
    let mut buffer = vec![0u8; 1024];
    let bytes = reader.read(&mut buffer).unwrap();
    assert_eq!(bytes, buffer.len());
    assert!(!lifecycle.is_cancelled());
    fs::remove_dir_all(root).unwrap();
  }

  #[test]
  fn retryable_accept_errors_do_not_request_server_shutdown() {
    for kind in [
      io::ErrorKind::Interrupted,
      io::ErrorKind::ConnectionAborted,
      io::ErrorKind::ConnectionReset,
      io::ErrorKind::TimedOut,
    ] {
      assert!(accept_error_is_retryable(&io::Error::from(kind)));
    }
    assert!(!accept_error_is_retryable(&io::Error::new(io::ErrorKind::InvalidInput, "listener is invalid")));
  }

  #[test]
  fn registry_failure_does_not_request_server_shutdown() {
    let metrics = StreamMetrics::default();
    let (client, server) = connected_streams();
    let poisoned = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| {
      let _guard = metrics.connections.lock().unwrap();
      panic!("poison test");
    }));
    assert!(poisoned.is_err());
    assert!(matches!(metrics.register_connection(&server), Err(ConnectionRegistrationError::RegistryUnavailable)));
    assert!(!metrics.shutdown_requested());
    drop(client);
  }

  #[test]
  fn registry_failure_closes_the_connection_without_stopping_accept() {
    let server = MusicStreamServer::start(MusicStreamState::default()).unwrap();
    let authority = server.inner.origin.strip_prefix("http://").unwrap();
    let poisoned = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| {
      let _guard = server.inner.metrics.connections.lock().unwrap();
      panic!("poison test");
    }));
    assert!(poisoned.is_err());
    let mut client = TcpStream::connect(authority).unwrap();
    client.set_read_timeout(Some(Duration::from_secs(1))).unwrap();
    let mut response = [0u8; 1];
    match client.read(&mut response) {
      Ok(0) => {}
      Ok(bytes) => panic!("registry-rejected connection returned {bytes} bytes"),
      Err(error) => assert!(matches!(
        error.kind(),
        io::ErrorKind::ConnectionReset | io::ErrorKind::ConnectionAborted | io::ErrorKind::NotConnected
      )),
    }
    let accept_thread = server.inner.accept_thread.lock().unwrap();
    assert!(accept_thread.as_ref().is_some_and(|thread| !thread.is_finished()));
    drop(accept_thread);
    server.shutdown();
  }

  #[test]
  fn file_pool_shutdown_waits_for_an_inflight_operation() {
    let pool = FileIoPool::start().unwrap();
    let lifecycle = Arc::new(ConnectionLifecycle::default());
    let (started_tx, started_rx) = mpsc::sync_channel(1);
    let (release_tx, release_rx) = mpsc::sync_channel(1);
    let response = pool
      .enqueue(lifecycle.clone(), move || {
        started_tx.send(()).unwrap();
        release_rx.recv().unwrap();
        Ok(())
      })
      .unwrap();
    started_rx.recv_timeout(Duration::from_secs(1)).unwrap();
    lifecycle.cancel();

    let (shutdown_done_tx, shutdown_done_rx) = mpsc::sync_channel(1);
    let shutdown_pool = pool.clone();
    let shutdown = thread::spawn(move || {
      shutdown_pool.shutdown();
      shutdown_done_tx.send(()).unwrap();
    });
    assert!(shutdown_done_rx.recv_timeout(Duration::from_millis(20)).is_err());
    release_tx.send(()).unwrap();
    shutdown.join().unwrap();
    assert!(matches!(response.recv_timeout(Duration::from_secs(1)).unwrap(), Err(error) if error.kind() == io::ErrorKind::Interrupted));
  }

  #[test]
  fn file_pool_rejects_work_beyond_the_bounded_queue() {
    let pool = FileIoPool::start().unwrap();
    let lifecycle = Arc::new(ConnectionLifecycle::default());
    let released = Arc::new(AtomicBool::new(false));
    let (started_tx, started_rx) = mpsc::channel();
    let mut responses = Vec::new();

    for _ in 0..MUSIC_STREAM_FILE_WORKER_COUNT {
      let started_tx = started_tx.clone();
      let released = released.clone();
      responses.push(pool.enqueue(lifecycle.clone(), move || {
        started_tx.send(()).unwrap();
        while !released.load(Ordering::Acquire) {
          thread::yield_now();
        }
        Ok(())
      }).unwrap());
    }
    for _ in 0..MUSIC_STREAM_FILE_WORKER_COUNT {
      started_rx.recv_timeout(Duration::from_secs(1)).unwrap();
    }

    // All workers are held by the first batch, so these tasks occupy the
    // exact bounded queue capacity and cannot be taken early by a worker.
    for _ in 0..MUSIC_STREAM_FILE_QUEUE_CAPACITY {
      let started_tx = started_tx.clone();
      let released = released.clone();
      responses.push(pool.enqueue(lifecycle.clone(), move || {
        started_tx.send(()).unwrap();
        while !released.load(Ordering::Acquire) {
          thread::yield_now();
        }
        Ok(())
      }).unwrap());
    }
    let rejected = pool.enqueue(lifecycle, || Ok(()));
    assert!(matches!(rejected, Err(error) if error.kind() == io::ErrorKind::WouldBlock));

    released.store(true, Ordering::Release);
    pool.shutdown();
    drop(responses);
  }

  #[test]
  fn file_worker_wait_keeps_operation_owned_after_cancellation() {
    let pool = FileIoPool::start().unwrap();
    let lifecycle = Arc::new(ConnectionLifecycle::default());
    let (started_tx, started_rx) = mpsc::sync_channel(1);
    let (release_tx, release_rx) = mpsc::sync_channel(1);
    let worker = ConnectionFileWorker::new(pool.clone(), lifecycle.clone(), None);
    let operation = thread::spawn(move || worker.execute(move || {
      started_tx.send(()).unwrap();
      release_rx.recv().unwrap();
      Ok(())
    }));
    started_rx.recv_timeout(Duration::from_secs(1)).unwrap();
    lifecycle.cancel();
    assert!(!operation.is_finished());
    release_tx.send(()).unwrap();
    assert!(matches!(operation.join().unwrap(), Err(error) if error.kind() == io::ErrorKind::Interrupted));
    pool.shutdown();
  }

  #[test]
  fn bounded_body_stream_writes_the_first_chunk_before_the_reader_finishes() {
    struct SlowReader {
      bytes: Vec<u8>,
      position: usize,
      reads: Arc<AtomicUsize>,
    }
    impl Read for SlowReader {
      fn read(&mut self, target: &mut [u8]) -> io::Result<usize> {
        std::thread::sleep(Duration::from_millis(1));
        self.reads.fetch_add(1, Ordering::Relaxed);
        if self.position >= self.bytes.len() {
          return Ok(0);
        }
        let count = target.len().min(1024).min(self.bytes.len() - self.position);
        target[..count].copy_from_slice(&self.bytes[self.position..self.position + count]);
        self.position += count;
        Ok(count)
      }
    }
    impl Seek for SlowReader {
      fn seek(&mut self, position: SeekFrom) -> io::Result<u64> {
        let next = match position {
          SeekFrom::Start(value) => value as i128,
          SeekFrom::Current(value) => self.position as i128 + value as i128,
          SeekFrom::End(value) => self.bytes.len() as i128 + value as i128,
        };
        if next < 0 || next as usize > self.bytes.len() {
          return Err(io::Error::new(io::ErrorKind::InvalidInput, "invalid seek"));
        }
        self.position = next as usize;
        Ok(self.position as u64)
      }
    }
    struct ProbeWriter {
      reads: Arc<AtomicUsize>,
      first_write_reads: Option<usize>,
      bytes: usize,
    }
    impl Write for ProbeWriter {
      fn write(&mut self, bytes: &[u8]) -> io::Result<usize> {
        if self.first_write_reads.is_none() {
          self.first_write_reads = Some(self.reads.load(Ordering::Relaxed));
        }
        self.bytes += bytes.len();
        Ok(bytes.len())
      }
      fn flush(&mut self) -> io::Result<()> { Ok(()) }
    }

    let reads = Arc::new(AtomicUsize::new(0));
    let mut reader = SlowReader { bytes: vec![7; MUSIC_STREAM_IO_BUFFER_BYTES * 2 + 1], position: 0, reads: reads.clone() };
    let mut writer = ProbeWriter { reads: reads.clone(), first_write_reads: None, bytes: 0 };
    let mut result = StreamBodyResult { bytes: 0, first_body_chunk: None };
    let lifecycle = ConnectionLifecycle::default();
    let length = reader.bytes.len() as u64;
    stream_file_body(&mut reader, &mut writer, None, 0, length, &mut result, &lifecycle).unwrap();
    assert_eq!(writer.first_write_reads, Some(1));
    assert!(reads.load(Ordering::Relaxed) > 1);
    assert_eq!(writer.bytes, reader.bytes.len());
    assert_eq!(result.bytes, reader.bytes.len() as u64);
    assert!(result.first_body_chunk.is_some());
    assert_eq!(MUSIC_STREAM_IO_BUFFER_BYTES, 256 * 1024);
  }

  #[test]
  fn cancelled_body_stops_before_the_next_file_read() {
    struct CountingReader {
      reads: Arc<AtomicUsize>,
      bytes: usize,
    }
    impl Read for CountingReader {
      fn read(&mut self, target: &mut [u8]) -> io::Result<usize> {
        self.reads.fetch_add(1, Ordering::Relaxed);
        let count = target.len().min(self.bytes);
        self.bytes -= count;
        Ok(count)
      }
    }
    impl Seek for CountingReader {
      fn seek(&mut self, position: SeekFrom) -> io::Result<u64> {
        match position {
          SeekFrom::Start(0) => Ok(0),
          _ => Err(io::Error::new(io::ErrorKind::InvalidInput, "unexpected seek")),
        }
      }
    }
    struct CancellingWriter {
      lifecycle: Arc<ConnectionLifecycle>,
    }
    impl Write for CancellingWriter {
      fn write(&mut self, bytes: &[u8]) -> io::Result<usize> {
        self.lifecycle.cancel();
        Ok(bytes.len())
      }
      fn flush(&mut self) -> io::Result<()> { Ok(()) }
    }

    let lifecycle = Arc::new(ConnectionLifecycle::default());
    let reads = Arc::new(AtomicUsize::new(0));
    let mut reader = CountingReader { reads: reads.clone(), bytes: MUSIC_STREAM_IO_BUFFER_BYTES * 2 };
    let mut writer = CancellingWriter { lifecycle: lifecycle.clone() };
    let mut result = StreamBodyResult { bytes: 0, first_body_chunk: None };
    let error = stream_file_body(
      &mut reader,
      &mut writer,
      None,
      0,
      (MUSIC_STREAM_IO_BUFFER_BYTES * 2) as u64,
      &mut result,
      &lifecycle,
    ).unwrap_err();
    assert_eq!(error.kind(), io::ErrorKind::Interrupted);
    assert_eq!(reads.load(Ordering::Relaxed), 1);
    assert_eq!(result.bytes, MUSIC_STREAM_IO_BUFFER_BYTES as u64);
  }

  #[test]
  fn response_write_failure_cancels_the_connection_owner() {
    struct OneChunkReader;
    impl Read for OneChunkReader {
      fn read(&mut self, target: &mut [u8]) -> io::Result<usize> {
        target[..1].fill(7);
        Ok(1)
      }
    }
    impl Seek for OneChunkReader {
      fn seek(&mut self, position: SeekFrom) -> io::Result<u64> {
        match position {
          SeekFrom::Start(0) => Ok(0),
          _ => Err(io::Error::new(io::ErrorKind::InvalidInput, "unexpected seek")),
        }
      }
    }
    struct BrokenWriter;
    impl Write for BrokenWriter {
      fn write(&mut self, _bytes: &[u8]) -> io::Result<usize> {
        Err(io::Error::new(io::ErrorKind::BrokenPipe, "peer closed response"))
      }
      fn flush(&mut self) -> io::Result<()> { Ok(()) }
    }

    let lifecycle = ConnectionLifecycle::default();
    let mut reader = OneChunkReader;
    let mut writer = BrokenWriter;
    let mut result = StreamBodyResult { bytes: 0, first_body_chunk: None };
    let error = stream_file_body(&mut reader, &mut writer, None, 0, 1, &mut result, &lifecycle).unwrap_err();
    assert_eq!(error.kind(), io::ErrorKind::BrokenPipe);
    assert!(lifecycle.is_cancelled());
  }

  fn server_request_method(server: &MusicStreamServer, method: &str, request_target: &str, headers: &str) -> Vec<u8> {
    let authority = server.inner.origin.strip_prefix("http://").unwrap();
    let mut stream = TcpStream::connect(authority).unwrap();
    write!(stream, "{method} {request_target} HTTP/1.1\r\nHost: {authority}\r\nConnection: close\r\n{headers}\r\n").unwrap();
    let mut response = Vec::new();
    stream.read_to_end(&mut response).unwrap();
    response
  }

  fn server_request(server: &MusicStreamServer, request_target: &str, headers: &str) -> Vec<u8> {
    server_request_method(server, "GET", request_target, headers)
  }

  fn response_parts(response: &[u8]) -> (&[u8], &[u8]) {
    let separator = response.windows(4).position(|window| window == b"\r\n\r\n").unwrap();
    (&response[..separator], &response[separator + 4..])
  }

  #[test]
  fn loopback_server_streams_range_head_and_rejects_unsafe_requests() {
    let root = test_temp_root("yu-music-http");
    fs::create_dir_all(&root).unwrap();
    let file_path = root.join("song.mp3");
    fs::write(&file_path, b"0123456789").unwrap();
    File::create(root.join("empty.wav")).unwrap();
    let state = MusicStreamState::default();
    let token = issue_grant(&state, fs::canonicalize(&root).unwrap());
    let encoded = URL_SAFE_NO_PAD.encode("song.mp3");
    let empty = URL_SAFE_NO_PAD.encode("empty.wav");
    let server = MusicStreamServer::start(state.clone()).unwrap();
    assert!(server.inner.origin.starts_with("http://127.0.0.1:"));
    assert!(!server.inner.origin.starts_with("http://0.0.0.0:"));
    assert_eq!(server.info().max_active_streams, MUSIC_STREAM_WORKER_COUNT);

    let response = server_request(&server, &format!("/track/{token}/{encoded}"), "");
    let (headers, body) = response_parts(&response);
    let headers_text = std::str::from_utf8(headers).unwrap();
    assert!(headers_text.starts_with("HTTP/1.1 200 OK"));
    assert!(headers_text.contains("Content-Length: 10"));
    for header in [
      "Access-Control-Allow-Origin: *",
      "Access-Control-Allow-Methods: GET, HEAD, OPTIONS",
      "Access-Control-Allow-Headers: Range",
      "Access-Control-Expose-Headers: Accept-Ranges, Content-Length, Content-Range, Content-Type",
    ] {
      assert!(headers_text.contains(header), "missing CORS header: {header}");
    }
    assert_eq!(body, b"0123456789");

    let response = server_request_method(&server, "OPTIONS", "/not-found", "");
    let (headers, body) = response_parts(&response);
    let headers_text = std::str::from_utf8(headers).unwrap();
    assert!(headers_text.starts_with("HTTP/1.1 204 No Content"));
    assert!(headers_text.contains("Access-Control-Allow-Origin: *"));
    assert!(body.is_empty());

    let response = server_request_method(&server, "POST", &format!("/track/{token}/{encoded}"), "");
    let (headers, body) = response_parts(&response);
    let headers_text = std::str::from_utf8(headers).unwrap();
    assert!(headers_text.starts_with("HTTP/1.1 405 Method Not Allowed"));
    assert!(headers_text.contains("Allow: GET, HEAD, OPTIONS"));
    assert!(headers_text.contains("Access-Control-Allow-Headers: Range"));
    assert!(body.is_empty());

    let response = server_request(&server, &format!("/track/{token}/{encoded}"), "Range: bytes=2-\r\n");
    let (headers, body) = response_parts(&response);
    let headers = std::str::from_utf8(headers).unwrap();
    assert!(headers.starts_with("HTTP/1.1 206 Partial Content"));
    assert!(headers.contains("Content-Range: bytes 2-9/10"));
    assert_eq!(body, b"23456789");

    let response = server_request(&server, &format!("/track/{token}/{encoded}"), "Range: bytes=-3\r\n");
    let (headers, body) = response_parts(&response);
    assert!(std::str::from_utf8(headers).unwrap().contains("Content-Range: bytes 7-9/10"));
    assert_eq!(body, b"789");

    let response = server_request(&server, &format!("/track/{token}/{encoded}"), "Range: bytes=20-\r\n");
    let (headers, body) = response_parts(&response);
    let headers_text = std::str::from_utf8(headers).unwrap();
    assert!(headers_text.starts_with("HTTP/1.1 416 Range Not Satisfiable"));
    assert!(headers_text.contains("Content-Range: bytes */10"));
    assert!(headers_text.contains("Access-Control-Allow-Origin: *"));
    assert!(body.is_empty());

    let response = server_request(&server, &format!("/track/{token}/{encoded}"), "Range: bytes=0-1,4-5\r\n");
    let (headers, body) = response_parts(&response);
    assert!(std::str::from_utf8(headers).unwrap().starts_with("HTTP/1.1 200 OK"));
    assert_eq!(body, b"0123456789");

    let response = server_request_method(&server, "HEAD", &format!("/track/{token}/{encoded}"), "Range: bytes=2-5\r\n");
    let (headers, body) = response_parts(&response);
    let headers = std::str::from_utf8(headers).unwrap();
    assert!(headers.starts_with("HTTP/1.1 206 Partial Content"));
    assert!(headers.contains("Content-Length: 4"));
    assert!(headers.contains("Content-Range: bytes 2-5/10"));
    assert!(body.is_empty());

    let response = server_request_method(&server, "HEAD", &format!("/track/{token}/{encoded}"), "Range: bytes=20-\r\n");
    let (headers, body) = response_parts(&response);
    let headers = std::str::from_utf8(headers).unwrap();
    assert!(headers.starts_with("HTTP/1.1 416 Range Not Satisfiable"));
    assert!(headers.contains("Content-Range: bytes */10"));
    assert!(body.is_empty());

    let response = server_request(&server, &format!("/track/{token}/{empty}"), "Range: bytes=0-\r\n");
    let (headers, body) = response_parts(&response);
    let headers_text = std::str::from_utf8(headers).unwrap();
    assert!(headers_text.starts_with("HTTP/1.1 416 Range Not Satisfiable"));
    assert!(headers_text.contains("Access-Control-Allow-Origin: *"));
    assert!(body.is_empty());

    let response = server_request(&server, &format!("/track/{token}/{encoded}"), "");
    let (headers, body) = response_parts(&response);
    assert_eq!(body, b"0123456789");
    assert!(std::str::from_utf8(headers).unwrap().contains("Access-Control-Allow-Origin: *"));

    let response = {
      let authority = server.inner.origin.strip_prefix("http://").unwrap();
      let mut stream = TcpStream::connect(authority).unwrap();
      write!(stream, "GET /track/{token}/{encoded} HTTP/1.1\r\nHost: 127.0.0.1:1\r\nConnection: close\r\n\r\n").unwrap();
      let mut bytes = Vec::new();
      stream.read_to_end(&mut bytes).unwrap();
      bytes
    };
    assert!(std::str::from_utf8(response_parts(&response).0).unwrap().starts_with("HTTP/1.1 400 Bad Request"));

    let response = server_request(&server, &format!("/track/{token}/{}", URL_SAFE_NO_PAD.encode("../outside.mp3")), "");
    assert!(std::str::from_utf8(response_parts(&response).0).unwrap().starts_with("HTTP/1.1 404 Not Found"));
    assert!(std::str::from_utf8(response_parts(&response).0).unwrap().contains("Access-Control-Allow-Origin: *"));
    let response = server_request(&server, &format!("/track/{}/{}", "0".repeat(32), encoded), "");
    assert!(std::str::from_utf8(response_parts(&response).0).unwrap().starts_with("HTTP/1.1 404 Not Found"));

    let info = server.info();
    assert!(info.total_requests >= 10);
    assert!(info.bytes_streamed >= 10);
    server.shutdown();
    fs::remove_dir_all(root).unwrap();
  }

  #[test]
  fn busy_response_keeps_cors_diagnostics() {
    let (mut client, mut server) = connected_streams();
    write_busy_response(&mut server);
    let mut response = Vec::new();
    client.read_to_end(&mut response).unwrap();
    let (headers, body) = response_parts(&response);
    let headers_text = std::str::from_utf8(headers).unwrap();
    assert!(headers_text.starts_with("HTTP/1.1 503 Service Unavailable"));
    assert!(headers_text.contains("Access-Control-Allow-Origin: *"));
    assert!(headers_text.contains("Access-Control-Allow-Methods: GET, HEAD, OPTIONS"));
    assert!(headers_text.contains("Access-Control-Allow-Headers: Range"));
    assert!(headers_text.contains("Access-Control-Expose-Headers: Accept-Ranges, Content-Length, Content-Range, Content-Type"));
    assert!(body.is_empty());
  }

  #[test]
  fn shutdown_closes_parser_and_queued_connections() {
    let server = MusicStreamServer::start(MusicStreamState::default()).unwrap();
    let authority = server.inner.origin.strip_prefix("http://").unwrap();
    let mut clients = Vec::new();
    for _ in 0..(MUSIC_STREAM_WORKER_COUNT + MUSIC_STREAM_QUEUE_CAPACITY + 1) {
      clients.push(TcpStream::connect(authority).unwrap());
    }
    for _ in 0..100 {
      let count = server.inner.metrics.connections.lock().map(|connections| connections.len()).unwrap_or(0);
      if count <= MUSIC_STREAM_WORKER_COUNT + MUSIC_STREAM_QUEUE_CAPACITY
        && count >= MUSIC_STREAM_WORKER_COUNT + MUSIC_STREAM_QUEUE_CAPACITY - 1 { break; }
      std::thread::sleep(Duration::from_millis(2));
    }
    let count = server.inner.metrics.connections.lock().unwrap().len();
    // The extra client may briefly be registered while its busy response is
    // being written, but it must not remain in the lifecycle registry after
    // the bounded queue has settled.
    assert!(count <= MUSIC_STREAM_WORKER_COUNT + MUSIC_STREAM_QUEUE_CAPACITY);
    server.shutdown();
    assert_eq!(server.inner.metrics.connections.lock().unwrap().len(), 0);
    assert_eq!(server.info().active_streams, 0);
    drop(clients);
  }

  #[test]
  fn revoking_a_grant_cancels_and_waits_for_its_connections() {
    let root = test_temp_root("yu-music-revoke");
    fs::create_dir_all(&root).unwrap();
    let state = MusicStreamState::default();
    let token = issue_grant(&state, fs::canonicalize(&root).unwrap());
    let (client, server) = connected_streams();
    let (connection_id, lifecycle) = state.metrics.register_connection(&server).unwrap();
    assert!(state.associate_connection_grant(&token, &lifecycle));
    let metrics = state.metrics.clone();
    let (cancelled, observed) = mpsc::channel();
    let worker = thread::spawn(move || {
      while !lifecycle.is_cancelled() {
        thread::sleep(Duration::from_millis(1));
      }
      cancelled.send(()).unwrap();
      metrics.unregister_connection(connection_id);
    });

    assert!(state.revoke_grant(&token));
    assert!(observed.try_recv().is_ok());
    worker.join().unwrap();
    assert!(state.grants.read().unwrap().get(&token).is_none());
    assert!(state.metrics.connections.lock().unwrap().is_empty());
    drop(client);
    fs::remove_dir_all(root).unwrap();
  }

  #[test]
  fn revoking_a_grant_cancels_and_waits_for_an_identity_operation() {
    let root = test_temp_root("yu-music-revoke-identity");
    fs::create_dir_all(&root).unwrap();
    let state = MusicStreamState::default();
    let token = issue_grant(&state, fs::canonicalize(&root).unwrap());
    let (_root, operation) = state.acquire_grant_operation(&token).unwrap();
    let lifecycle = operation.lifecycle.clone();
    let worker = thread::spawn(move || {
      while !lifecycle.is_cancelled() {
        thread::sleep(Duration::from_millis(1));
      }
      drop(operation);
    });

    assert!(state.revoke_grant(&token));
    worker.join().unwrap();
    assert!(state.metrics.connections.lock().unwrap().is_empty());
    fs::remove_dir_all(root).unwrap();
  }

  #[test]
  fn shutdown_cancels_and_waits_for_an_unscoped_identity_operation() {
    let state = MusicStreamState::default();
    let server = MusicStreamServer::start(state.clone()).unwrap();
    let operation = state.acquire_operation().unwrap();
    let lifecycle = operation.lifecycle.clone();
    let (cancelled_tx, cancelled_rx) = mpsc::sync_channel(1);
    let (release_tx, release_rx) = mpsc::sync_channel(1);
    let worker = thread::spawn(move || {
      while !lifecycle.is_cancelled() {
        thread::yield_now();
      }
      cancelled_tx.send(()).unwrap();
      release_rx.recv().unwrap();
      drop(operation);
    });

    let (shutdown_done_tx, shutdown_done_rx) = mpsc::sync_channel(1);
    let shutdown = thread::spawn(move || {
      server.shutdown();
      shutdown_done_tx.send(()).unwrap();
    });
    cancelled_rx.recv_timeout(Duration::from_secs(1)).unwrap();
    assert!(shutdown_done_rx.recv_timeout(Duration::from_millis(20)).is_err());
    release_tx.send(()).unwrap();
    shutdown.join().unwrap();
    worker.join().unwrap();
    assert!(state.metrics.connections.lock().unwrap().is_empty());
  }

  #[test]
  fn identity_refresh_reads_current_metadata_for_root_and_path_queries() {
    let root = test_temp_root("yu-music-identity");
    fs::create_dir_all(&root).unwrap();
    let file_path = root.join("song.mp3");
    fs::write(&file_path, b"one").unwrap();
    let canonical_root = fs::canonicalize(&root).unwrap();

    let lifecycle = ConnectionLifecycle::default();
    let first = read_music_file_identity_from_root(&canonical_root, Path::new("song.mp3"), &lifecycle).unwrap();
    assert_eq!(first.size, 3);
    assert!(first.canonical_path.is_none());

    fs::write(&file_path, b"replacement").unwrap();
    let lifecycle = ConnectionLifecycle::default();
    let second = read_music_file_identity_by_path(&file_path, &lifecycle).unwrap();
    assert_eq!(second.size, 11);
    assert_eq!(second.canonical_path, Some(fs::canonicalize(&file_path).unwrap()));
    assert_ne!(first.size, second.size);

    fs::remove_dir_all(root).unwrap();
  }

  #[test]
  fn scanner_is_sequential_and_preserves_file_identity_metadata() {
    let root = test_temp_root("yu-music-scan");
    let nested = root.join("日本語 album");
    fs::create_dir_all(&nested).unwrap();
    let first = root.join("b.MP3");
    let second = nested.join("a.flac");
    fs::write(&first, b"one").unwrap();
    fs::write(&second, b"two-two").unwrap();
    fs::write(root.join("ignore.txt"), b"ignore").unwrap();

    let canonical_root = fs::canonicalize(&root).unwrap();
    let (entries, errors) = scan_root(&canonical_root);
    assert!(errors.is_empty());
    assert_eq!(entries.iter().map(|entry| entry.relative_path.as_str()).collect::<Vec<_>>(), vec!["b.MP3", "日本語 album/a.flac"]);
    assert_eq!(entries[0].size, 3);
    assert_eq!(entries[0].mime, "audio/mpeg");
    assert!(entries[0].last_modified.is_some_and(|value| value > 0));
    assert_eq!(entries[1].size, 7);
    assert_eq!(entries[1].mime, "audio/flac");

    fs::remove_dir_all(root).unwrap();
  }

  #[test]
  fn unknown_modified_time_is_serialized_as_null_not_zero() {
    let identity = MusicFileIdentity {
      size: 4,
      last_modified: None,
      kind: "native-file".to_string(),
    };
    let value = serde_json::to_value(identity).unwrap();
    assert_eq!(value.get("lastModified"), Some(&serde_json::Value::Null));
  }

  #[test]
  fn protocol_serves_head_full_get_ranges_and_rejects_unauthorized_paths() {
    let root = test_temp_root("yu-music-stream");
    fs::create_dir_all(&root).unwrap();
    let nested = root.join("日本語 album");
    fs::create_dir_all(&nested).unwrap();
    let file_path = nested.join("space% song.mp3");
    let mut file = File::create(&file_path).unwrap();
    file.write_all(b"0123456789").unwrap();
    File::create(root.join("empty.wav")).unwrap();
    let state = MusicStreamState::default();
    let token = issue_grant(&state, fs::canonicalize(&root).unwrap());
    let encoded = URL_SAFE_NO_PAD.encode("日本語 album/space% song.mp3");

    let request = Request::builder().method("HEAD").uri(format!("/track/{token}/{encoded}")).body(Vec::new()).unwrap();
    let response = serve_music_request(&state, request);
    assert_eq!(response.status(), StatusCode::OK);
    assert_eq!(response.headers().get(header::CONTENT_LENGTH).unwrap(), "10");
    assert!(response.body().is_empty());

    let request = Request::builder().method("GET").uri(format!("/track/{token}/{encoded}")).body(Vec::new()).unwrap();
    let response = serve_music_request(&state, request);
    assert_eq!(response.status(), StatusCode::OK);
    assert_eq!(response.body(), b"0123456789");

    let empty = URL_SAFE_NO_PAD.encode("empty.wav");
    let request = Request::builder().method("GET").uri(format!("/track/{token}/{empty}")).body(Vec::new()).unwrap();
    let response = serve_music_request(&state, request);
    assert_eq!(response.status(), StatusCode::OK);
    assert_eq!(response.headers().get(header::CONTENT_LENGTH).unwrap(), "0");
    assert!(response.body().is_empty());

    let request = Request::builder().method("GET").uri(format!("/track/{token}/{empty}")).header(header::RANGE, "bytes=0-").body(Vec::new()).unwrap();
    let response = serve_music_request(&state, request);
    assert_eq!(response.status(), StatusCode::RANGE_NOT_SATISFIABLE);
    assert_eq!(response.headers().get(header::CONTENT_RANGE).unwrap(), "bytes */0");

    let request = Request::builder().method("GET").uri(format!("/track/{token}/{encoded}")).header(header::RANGE, "bytes=2-5").body(Vec::new()).unwrap();
    let response = serve_music_request(&state, request);
    assert_eq!(response.status(), StatusCode::PARTIAL_CONTENT);
    assert_eq!(response.body(), b"2345");
    assert_eq!(response.headers().get(header::CONTENT_RANGE).unwrap(), "bytes 2-5/10");

    let request = Request::builder().method("HEAD").uri(format!("/track/{token}/{encoded}")).header(header::RANGE, "bytes=2-5").body(Vec::new()).unwrap();
    let response = serve_music_request(&state, request);
    assert_eq!(response.status(), StatusCode::PARTIAL_CONTENT);
    assert_eq!(response.headers().get(header::CONTENT_LENGTH).unwrap(), "4");
    assert_eq!(response.headers().get(header::CONTENT_RANGE).unwrap(), "bytes 2-5/10");
    assert!(response.body().is_empty());

    let request = Request::builder().method("GET").uri(format!("/track/{token}/{encoded}")).header(header::RANGE, "bytes=-3").body(Vec::new()).unwrap();
    let response = serve_music_request(&state, request);
    assert_eq!(response.status(), StatusCode::PARTIAL_CONTENT);
    assert_eq!(response.body(), b"789");
    assert_eq!(response.headers().get(header::CONTENT_RANGE).unwrap(), "bytes 7-9/10");

    let request = Request::builder().method("GET").uri(format!("/track/{token}/{encoded}")).header(header::RANGE, "bytes=20-").body(Vec::new()).unwrap();
    let response = serve_music_request(&state, request);
    assert_eq!(response.status(), StatusCode::RANGE_NOT_SATISFIABLE);
    assert_eq!(response.headers().get(header::CONTENT_RANGE).unwrap(), "bytes */10");

    let request = Request::builder().method("OPTIONS").uri("/track").body(Vec::new()).unwrap();
    assert_eq!(serve_music_request(&state, request).status(), StatusCode::NO_CONTENT);
    let request = Request::builder().method("POST").uri("/track").body(Vec::new()).unwrap();
    assert_eq!(serve_music_request(&state, request).status(), StatusCode::METHOD_NOT_ALLOWED);

    let traversal = URL_SAFE_NO_PAD.encode("../outside.mp3");
    let request = Request::builder().method("GET").uri(format!("/track/{token}/{traversal}")).body(Vec::new()).unwrap();
    assert_eq!(serve_music_request(&state, request).status(), StatusCode::NOT_FOUND);

    let missing = URL_SAFE_NO_PAD.encode("missing.mp3");
    let request = Request::builder().method("GET").uri(format!("/track/{token}/{missing}")).body(Vec::new()).unwrap();
    assert_eq!(serve_music_request(&state, request).status(), StatusCode::NOT_FOUND);

    state.grants.write().unwrap().remove(&token);
    let request = Request::builder().method("GET").uri(format!("/track/{token}/{encoded}")).body(Vec::new()).unwrap();
    assert_eq!(serve_music_request(&state, request).status(), StatusCode::NOT_FOUND);

    fs::remove_dir_all(root).unwrap();
  }
}
