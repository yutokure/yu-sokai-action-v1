fn main() {
  // Build identifier baked into every binary so device diagnostics can prove
  // which source state an APK was built from. Release builds are clean
  // builds, so `git rev-parse HEAD` is fresh there; incremental or
  // non-git builds fall back to "unknown" instead of failing.
  println!("cargo:rerun-if-env-changed=YU_BUILD_SHA");
  let sha = std::env::var("YU_BUILD_SHA")
    .ok()
    .map(|value| value.trim().to_string())
    .filter(|value| !value.is_empty())
    .or_else(git_head_sha)
    .unwrap_or_else(|| "unknown".to_string());
  println!("cargo:rustc-env=YU_BUILD_SHA={sha}");
  tauri_build::build()
}

fn git_head_sha() -> Option<String> {
  let output = std::process::Command::new("git")
    .args(["rev-parse", "HEAD"])
    .output()
    .ok()?;
  if !output.status.success() {
    return None;
  }
  let sha = String::from_utf8(output.stdout).ok()?;
  let sha = sha.trim().to_string();
  if sha.is_empty() {
    return None;
  }
  Some(sha)
}
