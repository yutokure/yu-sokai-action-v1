//! Windows mandatory-integrity measurement and classification.
//!
//! Why this module exists: the v1.1 Windows launch failure was traced to a
//! mandatory label, not to a WebView2 defect. The workspace root carries an
//! explicit *Low* label; every artifact copied below it inherits that label;
//! Windows starts such an image at Low integrity even when the launching shell
//! is Medium; a Low token cannot write an unlabelled (effectively Medium)
//! directory such as `%LOCALAPPDATA%\com.yutokure.yusokaiaction`; WebView2 then
//! cannot create its user-data folder, so no window appears.
//!
//! The app must therefore record what it can measure and must never guess:
//!
//! * a *mandatory label* is not an ACL, a file owner, or Mark of the Web;
//! * an object without a label (`Unlabeled`) is not "Low";
//! * a measurement failure (`Unreadable`, `Unknown`) is not "Low" either.
//!
//! Everything here is read-only apart from [`probe_write`], which creates and
//! immediately removes one uniquely named probe file to answer "could this
//! process write here?". No label, ACL, token or policy is ever modified, and
//! no elevation is attempted.

use std::fmt;

pub const RID_UNTRUSTED: u32 = 0x0000;
pub const RID_LOW: u32 = 0x1000;
pub const RID_MEDIUM: u32 = 0x2000;
pub const RID_HIGH: u32 = 0x3000;
pub const RID_SYSTEM: u32 = 0x4000;
pub const RID_PROTECTED_PROCESS: u32 = 0x5000;

/// `INHERITED_ACE` from winnt.h: the label came from an ancestor, not from the
/// object itself.
pub const ACE_FLAG_INHERITED: u8 = 0x10;

/// Mandatory integrity level of a token or of a labelled object.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum IntegrityLevel {
  Untrusted,
  Low,
  Medium,
  High,
  System,
  ProtectedProcess,
  /// Not measured, or measured as something this build does not classify.
  Unknown,
}

impl IntegrityLevel {
  /// Maps a mandatory-label RID to a level. Pure.
  pub fn from_rid(rid: u32) -> Self {
    match rid {
      RID_UNTRUSTED => IntegrityLevel::Untrusted,
      RID_LOW => IntegrityLevel::Low,
      RID_MEDIUM => IntegrityLevel::Medium,
      RID_HIGH => IntegrityLevel::High,
      RID_SYSTEM => IntegrityLevel::System,
      RID_PROTECTED_PROCESS => IntegrityLevel::ProtectedProcess,
      _ => IntegrityLevel::Unknown,
    }
  }

  /// The RID when the level is known.
  #[allow(dead_code)]
  pub fn rid(self) -> Option<u32> {
    match self {
      IntegrityLevel::Untrusted => Some(RID_UNTRUSTED),
      IntegrityLevel::Low => Some(RID_LOW),
      IntegrityLevel::Medium => Some(RID_MEDIUM),
      IntegrityLevel::High => Some(RID_HIGH),
      IntegrityLevel::System => Some(RID_SYSTEM),
      IntegrityLevel::ProtectedProcess => Some(RID_PROTECTED_PROCESS),
      IntegrityLevel::Unknown => None,
    }
  }

  /// Stable token for the trace log.
  pub fn name(self) -> &'static str {
    match self {
      IntegrityLevel::Untrusted => "untrusted",
      IntegrityLevel::Low => "low",
      IntegrityLevel::Medium => "medium",
      IntegrityLevel::High => "high",
      IntegrityLevel::System => "system",
      IntegrityLevel::ProtectedProcess => "protected",
      IntegrityLevel::Unknown => "unknown",
    }
  }

  /// True only for levels at or below Low. `Unknown` is deliberately false so
  /// an unmeasured level is never rewritten as Low.
  pub fn is_at_most_low(self) -> bool {
    matches!(
      self,
      IntegrityLevel::Untrusted | IntegrityLevel::Low
    )
  }
}

impl fmt::Display for IntegrityLevel {
  fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
    f.write_str(self.name())
  }
}

/// A mandatory label that was actually read.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct LabelInfo {
  pub rid: u32,
  /// `true` when the ACE carries INHERITED_ACE (came from a parent directory).
  pub inherited: bool,
  /// The ACE's ACCESS_MASK (0x1 = NO_WRITE_UP for a typical Low label).
  pub mask: u32,
}

impl LabelInfo {
  pub fn level(self) -> IntegrityLevel {
    IntegrityLevel::from_rid(self.rid)
  }
}

/// Result of reading an object's mandatory label.
///
/// The three non-`Label` cases stay distinct on purpose: "no label" and "could
/// not read the label" have different consequences and must not collapse into
/// one another in the trace.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum LabelLookup {
  Label(LabelInfo),
  /// The security API answered and the object has no mandatory label.
  Unlabeled,
  /// The label could not be read (missing path, access denied, API failure).
  Unreadable(u32),
}

impl LabelLookup {
  /// Maps a measured label to a level. `Unknown` covers both "no label" and
  /// "could not read", which is why callers usually test [`Self::is_low`].
  #[allow(dead_code)]
  pub fn level(self) -> IntegrityLevel {
    match self {
      LabelLookup::Label(info) => info.level(),
      _ => IntegrityLevel::Unknown,
    }
  }

  pub fn name(self) -> &'static str {
    match self {
      LabelLookup::Label(info) => info.level().name(),
      LabelLookup::Unlabeled => "none",
      LabelLookup::Unreadable(_) => "unknown",
    }
  }

  /// True only when a label was read and it is Low or below.
  pub fn is_low(self) -> bool {
    match self {
      LabelLookup::Label(info) => info.level().is_at_most_low(),
      _ => false,
    }
  }
}

/// Result of the non-destructive write probe.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum WriteAccess {
  Writable,
  Denied,
  /// The directory does not exist, so nothing was written.
  Missing,
  Unknown,
}

impl WriteAccess {
  pub fn name(self) -> &'static str {
    match self {
      WriteAccess::Writable => "writable",
      WriteAccess::Denied => "denied",
      WriteAccess::Missing => "missing",
      WriteAccess::Unknown => "unknown",
    }
  }
}

/// Guidance text for the trace and the user-facing notice. Pure.
///
/// Only produced when there is positive evidence: a Low token or a Low image
/// label *and* a denied write. A missing measurement never produces "you are
/// Low"; it produces an explicit UNKNOWN statement instead.
pub fn guidance(
  process: IntegrityLevel,
  image_label: LabelLookup,
  data_write: WriteAccess,
  webview_write: WriteAccess,
) -> Option<&'static str> {
  let low_signal = process.is_at_most_low() || image_label.is_low();
  let write_denied = matches!(data_write, WriteAccess::Denied) || matches!(webview_write, WriteAccess::Denied);
  if low_signal && write_denied {
    return Some(
      "Low Integrity で起動しています。保存領域/WebView2 のユーザーデータフォルダへ書き込めないため、\
       ウィンドウが表示されない可能性があります。実行ファイルをラベルのない場所（デスクトップ等）へ移動して\
       起動してください。管理者権限への昇格や ACL/Integrity ラベルの自動変更は行いません。",
    );
  }
  if !low_signal && write_denied && !matches!(process, IntegrityLevel::Unknown) {
    return Some(
      "書き込みが拒否されました。Integrity Level は Low ではないため、保存先のアクセス権または\
       ディスクの状態を確認してください。自動修復は行いません。",
    );
  }
  if matches!(process, IntegrityLevel::Unknown) && write_denied {
    return Some(
      "Integrity Level を取得できませんでした（UNKNOWN）。Low とは断定できません。\
       保存領域へ書き込めないため、実行ファイルの場所とラベルを確認してください。",
    );
  }
  None
}

/// One-line summary of the measured environment for the trace.
pub fn environment_summary(
  process: IntegrityLevel,
  image_label: LabelLookup,
  data_write: WriteAccess,
  webview_write: WriteAccess,
) -> String {
  let inherited = match image_label {
    LabelLookup::Label(info) => {
      if info.inherited {
        "inherited"
      } else {
        "explicit"
      }
    }
    LabelLookup::Unlabeled => "none",
    LabelLookup::Unreadable(_) => "unknown",
  };
  format!(
    "process={} image_label={} image_label_source={} data_write={} webview_write={}",
    process.name(),
    image_label.name(),
    inherited,
    data_write.name(),
    webview_write.name()
  )
}

/// Integrity level of the current process token. `Unknown` on any failure.
#[cfg(windows)]
pub fn process_integrity_level() -> IntegrityLevel {
  use windows_sys::Win32::Foundation::CloseHandle;
  use windows_sys::Win32::Security::{
    GetTokenInformation, TokenIntegrityLevel, TOKEN_MANDATORY_LABEL, TOKEN_QUERY,
  };
  use windows_sys::Win32::System::Threading::{GetCurrentProcess, OpenProcessToken};

  unsafe {
    let mut token = std::ptr::null_mut();
    if OpenProcessToken(GetCurrentProcess(), TOKEN_QUERY, &mut token) == 0 {
      return IntegrityLevel::Unknown;
    }
    let mut length: u32 = 0;
    // First call only asks for the buffer size and is expected to fail.
    GetTokenInformation(token, TokenIntegrityLevel, std::ptr::null_mut(), 0, &mut length);
    if length == 0 {
      let _ = CloseHandle(token);
      return IntegrityLevel::Unknown;
    }
    let mut buffer = vec![0u8; length as usize];
    let ok = GetTokenInformation(
      token,
      TokenIntegrityLevel,
      buffer.as_mut_ptr().cast(),
      length,
      &mut length,
    );
    let _ = CloseHandle(token);
    if ok == 0 {
      return IntegrityLevel::Unknown;
    }
    let label = std::ptr::read_unaligned(buffer.as_ptr() as *const TOKEN_MANDATORY_LABEL);
    match last_sub_authority(label.Label.Sid) {
      Some(rid) => IntegrityLevel::from_rid(rid),
      None => IntegrityLevel::Unknown,
    }
  }
}

#[cfg(not(windows))]
pub fn process_integrity_level() -> IntegrityLevel {
  IntegrityLevel::Unknown
}

/// Reads the mandatory label of a file or directory. Read-only.
#[cfg(windows)]
pub fn file_label(path: &std::path::Path) -> LabelLookup {
  use std::os::windows::ffi::OsStrExt;
  use windows_sys::Win32::Foundation::LocalFree;
  use windows_sys::Win32::Security::Authorization::{GetNamedSecurityInfoW, SE_FILE_OBJECT};
  use windows_sys::Win32::Security::{
    GetAce, ACL, LABEL_SECURITY_INFORMATION, PSECURITY_DESCRIPTOR, PSID,
  };

  // A path with an embedded NUL cannot be passed to the wide API; report it as
  // unreadable rather than silently measuring a truncated path.
  if path.as_os_str().to_string_lossy().contains('\0') {
    return LabelLookup::Unreadable(0);
  }
  let wide: Vec<u16> = path
    .as_os_str()
    .encode_wide()
    .chain(std::iter::once(0))
    .collect();

  unsafe {
    let mut owner: PSID = std::ptr::null_mut();
    let mut group: PSID = std::ptr::null_mut();
    let mut dacl: *mut ACL = std::ptr::null_mut();
    let mut sacl: *mut ACL = std::ptr::null_mut();
    let mut descriptor: PSECURITY_DESCRIPTOR = std::ptr::null_mut();
    let rc = GetNamedSecurityInfoW(
      wide.as_ptr(),
      SE_FILE_OBJECT,
      LABEL_SECURITY_INFORMATION,
      &mut owner,
      &mut group,
      &mut dacl,
      &mut sacl,
      &mut descriptor,
    );
    if rc != 0 {
      return LabelLookup::Unreadable(rc);
    }
    if descriptor.is_null() {
      return LabelLookup::Unreadable(0);
    }
    let result = if sacl.is_null() {
      LabelLookup::Unlabeled
    } else {
      let ace_count = (*sacl).AceCount as u32;
      let mut found = None;
      for index in 0..ace_count {
        let mut ace: *mut core::ffi::c_void = std::ptr::null_mut();
        if GetAce(sacl, index, &mut ace) == 0 || ace.is_null() {
          continue;
        }
        let bytes = ace as *const u8;
        // SYSTEM_MANDATORY_LABEL_ACE_TYPE == 0x11
        if *bytes != 0x11 {
          continue;
        }
        let flags = *bytes.add(1);
        // ACE_HEADER { AceType, AceFlags, AceSize } then ACCESS_MASK.
        let mask = std::ptr::read_unaligned(bytes.add(4) as *const u32);
        // SYSTEM_MANDATORY_LABEL_ACE { ACE_HEADER, ACCESS_MASK, SidStart }
        let sid = bytes.add(8) as PSID;
        if let Some(rid) = last_sub_authority(sid) {
          found = Some(LabelInfo {
            rid,
            inherited: flags & ACE_FLAG_INHERITED != 0,
            mask,
          });
          break;
        }
      }
      match found {
        Some(info) => LabelLookup::Label(info),
        None => LabelLookup::Unlabeled,
      }
    };
    LocalFree(descriptor);
    result
  }
}

#[cfg(not(windows))]
pub fn file_label(_path: &std::path::Path) -> LabelLookup {
  LabelLookup::Unreadable(0)
}

/// Reads the last SID sub-authority, which for a mandatory label is the RID.
#[cfg(windows)]
unsafe fn last_sub_authority(sid: windows_sys::Win32::Security::PSID) -> Option<u32> {
  use windows_sys::Win32::Security::{GetSidSubAuthority, GetSidSubAuthorityCount};

  if sid.is_null() {
    return None;
  }
  let count_pointer = GetSidSubAuthorityCount(sid);
  if count_pointer.is_null() {
    return None;
  }
  let count = *count_pointer;
  if count == 0 {
    return None;
  }
  let rid_pointer = GetSidSubAuthority(sid, (count - 1) as u32);
  if rid_pointer.is_null() {
    return None;
  }
  Some(*rid_pointer)
}

/// Answers "can this process write here?" without changing anything that
/// already exists: it creates one uniquely named file, writes four bytes, and
/// removes it again.
///
/// The result distinguishes a missing directory from a denied write, and never
/// reports `Writable` unless the removal also succeeded.
pub fn probe_write(directory: &std::path::Path) -> WriteAccess {
  use std::io::Write;
  use std::sync::atomic::{AtomicU32, Ordering};

  static COUNTER: AtomicU32 = AtomicU32::new(0);
  if !directory.exists() {
    return WriteAccess::Missing;
  }
  let unique = COUNTER.fetch_add(1, Ordering::Relaxed);
  let probe = directory.join(format!(
    ".yu-write-probe-{}-{}",
    std::process::id(),
    unique
  ));
  match std::fs::OpenOptions::new()
    .write(true)
    .create_new(true)
    .open(&probe)
  {
    Ok(mut file) => {
      let wrote = file.write_all(b"probe").is_ok();
      drop(file);
      let removed = std::fs::remove_file(&probe).is_ok();
      if wrote && removed {
        WriteAccess::Writable
      } else {
        // Created but not fully usable: never advertise it as writable.
        let _ = std::fs::remove_file(&probe);
        WriteAccess::Denied
      }
    }
    Err(error) => match error.kind() {
      std::io::ErrorKind::PermissionDenied => WriteAccess::Denied,
      std::io::ErrorKind::NotFound => WriteAccess::Missing,
      // A Low token surfaces as PermissionDenied on Windows; anything else is
      // genuinely unknown and must not be reported as a definitive answer.
      _ => WriteAccess::Unknown,
    },
  }
}

#[cfg(test)]
mod tests {
  use super::*;
  use std::path::PathBuf;

  #[test]
  fn rid_classification_matches_windows_levels() {
    assert_eq!(IntegrityLevel::from_rid(RID_UNTRUSTED), IntegrityLevel::Untrusted);
    assert_eq!(IntegrityLevel::from_rid(RID_LOW), IntegrityLevel::Low);
    assert_eq!(IntegrityLevel::from_rid(RID_MEDIUM), IntegrityLevel::Medium);
    assert_eq!(IntegrityLevel::from_rid(RID_HIGH), IntegrityLevel::High);
    assert_eq!(IntegrityLevel::from_rid(RID_SYSTEM), IntegrityLevel::System);
    assert_eq!(
      IntegrityLevel::from_rid(RID_PROTECTED_PROCESS),
      IntegrityLevel::ProtectedProcess
    );
    // An unclassified RID is Unknown, never Medium and never Low.
    assert_eq!(IntegrityLevel::from_rid(0x1234), IntegrityLevel::Unknown);
    assert_eq!(IntegrityLevel::Unknown.rid(), None);
    assert_eq!(IntegrityLevel::Low.rid(), Some(RID_LOW));
  }

  #[test]
  fn low_inheritance_is_decoded_from_the_ace_flags() {
    let inherited = LabelInfo {
      rid: RID_LOW,
      inherited: true,
      mask: 1,
    };
    assert_eq!(inherited.level(), IntegrityLevel::Low);
    assert!(LabelInfo {
      rid: RID_LOW,
      inherited: false,
      mask: 1
    }
    .level()
    .is_at_most_low());
    assert!(!LabelInfo {
      rid: RID_MEDIUM,
      inherited: true,
      mask: 0
    }
    .level()
    .is_at_most_low());
  }

  #[test]
  fn unlabeled_and_unreadable_are_not_low() {
    assert_eq!(LabelLookup::Unlabeled.level(), IntegrityLevel::Unknown);
    assert!(!LabelLookup::Unlabeled.is_low());
    assert_eq!(LabelLookup::Unlabeled.name(), "none");
    assert_eq!(LabelLookup::Unreadable(5).level(), IntegrityLevel::Unknown);
    assert!(!LabelLookup::Unreadable(5).is_low());
    assert_eq!(LabelLookup::Unreadable(5).name(), "unknown");
    assert!(LabelLookup::Label(LabelInfo {
      rid: RID_LOW,
      inherited: true,
      mask: 1
    })
    .is_low());
  }

  #[test]
  fn guidance_requires_positive_low_evidence() {
    // Low process + denied write -> actionable Low guidance.
    assert!(guidance(
      IntegrityLevel::Low,
      LabelLookup::Unlabeled,
      WriteAccess::Denied,
      WriteAccess::Denied
    )
    .is_some());
    // Medium process + writable -> nothing to say.
    assert!(guidance(
      IntegrityLevel::Medium,
      LabelLookup::Label(LabelInfo {
        rid: RID_MEDIUM,
        inherited: false,
        mask: 0
      }),
      WriteAccess::Writable,
      WriteAccess::Writable
    )
    .is_none());
    // Unknown process + denied write must say UNKNOWN, not "you are Low".
    let unknown = guidance(
      IntegrityLevel::Unknown,
      LabelLookup::Unreadable(5),
      WriteAccess::Denied,
      WriteAccess::Unknown,
    )
    .expect("unknown guidance");
    assert!(unknown.contains("UNKNOWN"));
    assert!(!unknown.contains("Low Integrity で起動しています"));
  }

  #[test]
  fn environment_summary_keeps_inheritance_and_unknown_distinct() {
    let summary = environment_summary(
      IntegrityLevel::Medium,
      LabelLookup::Label(LabelInfo {
        rid: RID_LOW,
        inherited: true,
        mask: 1,
      }),
      WriteAccess::Denied,
      WriteAccess::Missing,
    );
    assert!(summary.contains("process=medium"));
    assert!(summary.contains("image_label=low"));
    assert!(summary.contains("image_label_source=inherited"));
    assert!(summary.contains("data_write=denied"));
    assert!(summary.contains("webview_write=missing"));

    let unknown = environment_summary(
      IntegrityLevel::Unknown,
      LabelLookup::Unreadable(87),
      WriteAccess::Unknown,
      WriteAccess::Unknown,
    );
    assert!(unknown.contains("process=unknown"));
    assert!(unknown.contains("image_label=unknown"));
  }

  #[test]
  fn write_probe_is_writable_in_a_directory_this_process_created() {
    let dir = std::env::temp_dir().join(format!("ysa-integrity-probe-{}", std::process::id()));
    if std::fs::create_dir_all(&dir).is_err() {
      // A Low-integrity test process cannot create %TEMP%; fall back to the
      // build directory, which the same process just wrote to.
      let fallback = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("target/test-scratch");
      std::fs::create_dir_all(&fallback).expect("fallback scratch dir");
      assert_eq!(probe_write(&fallback), WriteAccess::Writable);
      return;
    }
    assert_eq!(probe_write(&dir), WriteAccess::Writable);
    let _ = std::fs::remove_dir_all(&dir);
  }

  #[test]
  fn write_probe_reports_missing_directories_as_missing() {
    let missing = std::env::temp_dir().join("ysa-integrity-does-not-exist-xyz");
    assert!(!missing.exists());
    assert_eq!(probe_write(&missing), WriteAccess::Missing);
  }

  #[cfg(windows)]
  #[test]
  fn a_missing_path_is_unreadable_not_unlabeled() {
    let missing = std::env::temp_dir().join("ysa-integrity-missing-label-xyz");
    assert!(!missing.exists());
    match file_label(&missing) {
      LabelLookup::Unreadable(_) => {}
      other => panic!("missing path must be Unreadable, got {other:?}"),
    }
  }

  #[cfg(windows)]
  #[test]
  fn the_running_test_binary_has_a_readable_label_state() {
    let exe = std::env::current_exe().expect("current exe");
    match file_label(&exe) {
      // This workspace may be Low-labelled or not; either answer is valid data.
      LabelLookup::Label(_) | LabelLookup::Unlabeled => {}
      LabelLookup::Unreadable(code) => panic!("test binary label unreadable: {code}"),
    }
    // The token must always be readable for our own process.
    assert_ne!(process_integrity_level(), IntegrityLevel::Unknown);
  }
}
