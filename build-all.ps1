<#
  build-all.ps1 - Yuソーカイアクション 一括ビルド（Windows + Android）

  使い方:
    - build-all.cmd をダブルクリック（Windows と Android を両方ビルド）
    - PowerShell から: .\build-all.ps1
    - Windows のみ:      .\build-all.ps1 -WindowsOnly
    - Android のみ:      .\build-all.ps1 -AndroidOnly
    - 事前確認のみ:      .\build-all.ps1 -WindowsOnly -Preflight
    - 正式候補のビルド:  .\build-all.ps1 -WindowsOnly -CandidateSha <40桁の承認済みSHA>

  実行前に必要なもの（初回のみ）:
    - Node.js / Rust（MSVC ツールチェーン）/ Visual Studio Build Tools 2022
    - Android SDK + NDK + JDK 17、Windows の「開発者モード」
    - 詳細は README.md の「デスクトップ／Android アプリ（Tauri 2）」を参照

  Cargo キャッシュとチェックアウトパス:
    共有 CARGO_TARGET_DIR には「最後にビルドしたチェックアウトの絶対パス」を
    .yu-sokai-checkout-path.json として記録します。別の場所へ移動したツリーで
    ビルドすると旧パスを埋め込んだビルド単位だけを自動的に無効化し、依存クレートの
    キャッシュ（release/deps）は再利用します。-Preflight では検出と報告のみ行います。
#>
param(
  [switch]$WindowsOnly,
  [switch]$AndroidOnly,
  [switch]$Preflight,
  [string]$CandidateSha
)

$ErrorActionPreference = "Stop"
$root = $PSScriptRoot
Set-Location $root

$buildWindows = -not $AndroidOnly
$buildAndroid = -not $WindowsOnly
$release = $PSBoundParameters.ContainsKey("CandidateSha")
$strictChecks = $Preflight -or $release
$releaseVersion = "1.1.2"

if ($WindowsOnly -and $AndroidOnly) { throw "Choose one platform." }
if ($release -and ($buildWindows -eq $buildAndroid -or $CandidateSha -cnotmatch '^[a-f0-9]{40}$')) {
  throw "Use -CandidateSha with a full Git SHA and exactly one platform switch."
}

function Write-Step([string]$message) {
  Write-Host ""
  Write-Host "==== $message ====" -ForegroundColor Cyan
}
function Write-Warn([string]$message) {
  Write-Host "注意: $message" -ForegroundColor Yellow
}
function Format-Size([string]$path) {
  if (Test-Path $path) { return "{0:N1} MB" -f ((Get-Item $path).Length / 1MB) }
  return "未生成"
}

# ---------- 配布 Integrity 検証（ゲーム固有処理とは分離した責務） ----------
# 2026-12 の起動障害は、ワークスペースルートの明示 Low ラベルを成果物が継承し、
# 起動したプロセスが Low になり、保存領域/WebView2 に書き込めなくなったことが原因。
# ビルド環境が Low でもビルド自体は許可するが、Low を継承した成果物を
# 「正式配布可能」とは判定しない（official publish では fail させる）。
# Preflight と開発ビルドの dist 確認は診断に留め、Windows ラベルが存在しない
# Android は Windows Integrity の対象外（not-applicable）として扱う。
$windowsHost = ([System.Environment]::OSVersion.Platform -eq [System.PlatformID]::Win32NT)
$integrityScript = Join-Path $PSScriptRoot "tools/lib/windows-integrity.ps1"
# The decision/summary helpers are pure and are also used by the Android
# (not-applicable) path, so the library must be loaded even on a non-Windows
# host. Measurement functions are only invoked when $windowsHost is true.
if (Test-Path -LiteralPath $integrityScript) {
  . $integrityScript
}

# 共有Cargoキャッシュのチェックアウトパス記録・移行検出（tools/lib/cargo-target-path.ps1）。
# path 依存クレートのビルドスクリプト出力は絶対パスを埋め込むため、ツリーを移動すると
# 旧パスを読みに行って失敗する。このライブラリが影響単位だけを無効化する。
. (Join-Path $PSScriptRoot "tools/lib/cargo-target-path.ps1")

function Get-ReleaseIntegrityReport {
  param(
    [string[]]$ArtifactPaths = @(),
    [string]$ArtifactDirectory = "",
    [ValidateSet("windows", "android")][string]$Platform = "windows",
    [ValidateSet("official", "development")][string]$Profile = "development"
  )
  $applicable = ($Platform -eq "windows")
  $report = [ordered]@{
    applicable         = $applicable
    platform           = $Platform
    measured           = $false
    buildEnvironment   = $null
    artifactDirectory  = $null
    artifacts          = @()
    findings           = @()
    verdict            = "not-applicable"
    decision           = $null
  }
  if (-not $applicable) {
    # Android に Windows の Mandatory Label は存在しない。測定も Windows ラベルの
    # finding 追加も行わず、対象外として許可する。
    $report.decision = Get-IntegrityDistributionDecision -Verdict "not-applicable" -Applicable $false -Profile $Profile -Platform $Platform
    return [pscustomobject]$report
  }
  if (-not $windowsHost -or -not (Get-Command Get-ObjectIntegrityLabel -ErrorAction SilentlyContinue)) {
    $report.findings += [pscustomobject]@{
      Severity = "warning"; Code = "integrity-unavailable"
      Detail   = "Integrity measurement is unavailable on this host; artifacts are NOT confirmed distributable."
    }
    $summary = Get-IntegrityFindingSummary -Findings $report.findings
    $report.verdict = $summary.Verdict
    $report.decision = Get-IntegrityDistributionDecision -Verdict $report.verdict -Applicable $true -Profile $Profile -Platform $Platform
    return [pscustomobject]$report
  }
  $report.measured = $true

  $token = Get-ProcessTokenIntegrity -ProcessId $PID -Label "build"
  $report.buildEnvironment = [ordered]@{
    pid              = $PID
    processIntegrity = $token.Name
    tokenReadable    = $token.Available
    measuredBy       = "GetTokenInformation(TokenIntegrityLevel)"
  }
  $report.findings += Get-ReleaseIntegrityFinding -Role "build-env" -LabelState "labeled" -TokenRid $(if ($token.Available) { $token.Rid } else { $null })

  if ($ArtifactDirectory -ne "") {
    $label = Get-ObjectIntegrityLabel -Path $ArtifactDirectory
    $parent = Get-ParentIntegrityLabel -Path $ArtifactDirectory
    $report.artifactDirectory = [ordered]@{
      path        = $ArtifactDirectory
      label       = $label.Name
      labelState  = $label.State
      labelSource = $label.Source
      labelMask   = $label.Mask
      parentPath  = $parent.Path
      parentLabel = $parent.Name
    }
    $report.findings += Get-ReleaseIntegrityFinding -Role "directory" -LabelState $label.State -LabelRid $label.Rid -LabelSource $label.Source -Path $ArtifactDirectory
  }

  foreach ($path in $ArtifactPaths) {
    if (-not (Test-Path -LiteralPath $path -PathType Leaf)) {
      $report.findings += Get-ReleaseIntegrityFinding -Role "artifact" -LabelState "missing" -Path $path
      continue
    }
    $label = Get-ObjectIntegrityLabel -Path $path
    $motw = Get-ObjectMotw -Path $path
    $hash = (Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash.ToLowerInvariant()
    $report.artifacts += [ordered]@{
      name        = (Split-Path -Leaf $path)
      sha256      = $hash
      label       = $label.Name
      labelState  = $label.State
      labelSource = $label.Source
      labelMask   = $label.Mask
      motw        = $motw.Present
      motwZoneId  = $motw.ZoneId
    }
    $report.findings += Get-ReleaseIntegrityFinding -Role "artifact" -LabelState $label.State -LabelRid $label.Rid -LabelSource $label.Source -Path $path
  }

  $summary = Get-IntegrityFindingSummary -Findings $report.findings
  $report.verdict = $summary.Verdict
  $report.decision = Get-IntegrityDistributionDecision -Verdict $report.verdict -Applicable $true -Profile $Profile -Platform $Platform
  return [pscustomobject]$report
}

function Write-ReleaseIntegrityReport($report) {
  if (-not $report.applicable) {
    Write-Host ("  Windows Integrity      : 対象外 (platform={0})" -f $report.platform)
    Write-Host ("  Integrity 判定: {0} (distribution_outcome={1})" -f $report.verdict, $report.decision.Outcome)
    return
  }
  if ($report.measured -and $report.buildEnvironment) {
    Write-Host ("  ビルド環境 Integrity      : {0} (PID {1})" -f $report.buildEnvironment.processIntegrity, $report.buildEnvironment.pid)
  }
  if ($report.artifactDirectory) {
    Write-Host ("  成果物ディレクトリ Label  : {0} ({1})  {2}" -f $report.artifactDirectory.label, $report.artifactDirectory.labelSource, $report.artifactDirectory.path)
    Write-Host ("  親ディレクトリ Label      : {0}  {1}" -f $report.artifactDirectory.parentLabel, $report.artifactDirectory.parentPath)
  }
  foreach ($artifact in $report.artifacts) {
    Write-Host ("  成果物 {0}" -f $artifact.name)
    Write-Host ("    sha256 = {0}" -f $artifact.sha256)
    Write-Host ("    label  = {0} ({1}, mask={2})  MOTW={3}" -f $artifact.label, $artifact.labelSource, $artifact.labelMask, $artifact.motw)
  }
  foreach ($finding in $report.findings) {
    $prefix = switch ($finding.Severity) {
      "blocking" { "[配布不可]" }
      "warning" { "[注意]" }
      "info" { "[情報]" }
      default { "[OK]" }
    }
    Write-Host ("  {0} {1}: {2}" -f $prefix, $finding.Code, $finding.Detail)
  }
  Write-Host ("  Integrity 判定: {0} (distribution_allowed={1}, distribution_outcome={2})" -f $report.verdict, $report.decision.Allowed, $report.decision.Outcome)
  if ($report.decision.Outcome -notin @("ready", "not-applicable")) {
    Write-Host ("  {0}: {1}" -f $report.decision.Outcome, $report.decision.Reason)
  }
}

function Write-OwnerLaunchProcedure {
  Write-Host ""
  Write-Host "  正式公開前の通常ユーザー環境での起動確認（オーナー実施）:" -ForegroundColor Cyan
  Write-Host "    1. 成果物の SHA-256 が build.json と一致することを確認する。"
  Write-Host "    2. 単体EXEをラベルのない場所（ダウンロード/デスクトップ）へコピーして起動する。"
  Write-Host "       dist 配下やリポジトリ内から直接起動しない（Low を継承している場合がある）。"
  Write-Host "    3. ウィンドウが表示され、タイトル画面が操作できることを確認する。"
  Write-Host "    4. %LOCALAPPDATA%\com.yutokure.yusokaiaction\logs\startup.log に"
  Write-Host "       stage=tauri-build status=ok / stage=tauri-setup status=ok / stage=shutdown status=ok が並ぶことを確認する。"
  Write-Host "    5. `"pwsh -File tools/windows-launch-smoke.ps1 -Exe <コピーしたEXE> -ProfileMode Production`" で S1/S2 を確認する。"
  Write-Host "    6. 起動しない場合は startup.log と Integrity 判定を添えて報告する（自動昇格・ラベル変更は行わない）。"
}

function Assert-Candidate {
  $head = & git rev-parse HEAD
  if ($LASTEXITCODE -ne 0 -or $head -cne $CandidateSha) { throw "HEAD differs from the approved candidate SHA." }

  $changed = & git --no-optional-locks status --porcelain=v1 --untracked-files=no
  if ($LASTEXITCODE -ne 0 -or $changed) { throw "Candidate tracked files differ from HEAD: $($changed -join ', ')" }
  # The Android scaffold is tracked. Generated files and local signing settings are ignored.
  $untracked = & git ls-files --others --exclude-standard --directory --no-empty-directory -- .
  if ($LASTEXITCODE -ne 0 -or $untracked) { throw "Unexpected untracked candidate files: $($untracked -join ', ')" }
}

$androidSigningVariables = "YU_ANDROID_RELEASE_STORE_FILE", "YU_ANDROID_RELEASE_STORE_PASSWORD",
  "YU_ANDROID_RELEASE_KEY_ALIAS", "YU_ANDROID_RELEASE_KEY_PASSWORD"

function Assert-AndroidSigningInput {
  foreach ($name in $androidSigningVariables) {
    if ([string]::IsNullOrWhiteSpace([Environment]::GetEnvironmentVariable($name, "Process"))) {
      throw "Set all four YU_ANDROID_RELEASE signing environment variables."
    }
  }

  $storePath = [Environment]::GetEnvironmentVariable($androidSigningVariables[0], "Process")
  if ($storePath -notmatch '^(?:[A-Za-z]:[\\/]|[\\/]{2}[^\\/]+[\\/][^\\/]+[\\/])' -or
      -not (Test-Path -LiteralPath $storePath -PathType Leaf -ErrorAction SilentlyContinue)) {
    throw "Android release signing requires an existing keystore at an absolute path."
  }
  $repositoryPath = [IO.Path]::GetFullPath($root).TrimEnd('\', '/') + [IO.Path]::DirectorySeparatorChar
  if ([IO.Path]::GetFullPath($storePath).StartsWith($repositoryPath, [StringComparison]::OrdinalIgnoreCase)) {
    throw "Keep the Android release keystore outside the repository."
  }
}

function Invoke-AndroidReleaseTauri([string]$Command, [string[]]$Arguments) {
  $redactions = @(foreach ($name in $androidSigningVariables) {
    [Environment]::GetEnvironmentVariable($name, "Process")
  })
  $storePath = [IO.Path]::GetFullPath($redactions[0])
  $redactions = @($redactions + $storePath + $storePath.Replace('\', '/') |
    Where-Object { $_ } | Sort-Object -Property Length -Descending)
  $oldGradleOptions = $env:GRADLE_OPTS
  $ErrorActionPreference = "Continue"
  $PSNativeCommandUseErrorActionPreference = $false
  try {
    $env:GRADLE_OPTS = "$oldGradleOptions -Dorg.gradle.configuration-cache=false".Trim()
    & $Command @Arguments 2>&1 | ForEach-Object {
      $line = $_.ToString()
      foreach ($value in $redactions) { $line = $line.Replace($value, "[redacted]") }
      Write-Host $line
    }
    if ($LASTEXITCODE -ne 0) { throw "Tauri Android build failed with exit code $LASTEXITCODE." }
  } finally {
    $env:GRADLE_OPTS = $oldGradleOptions
  }
}

function Assert-ProductVersion {
  $base = Get-Content -LiteralPath "src-tauri/tauri.conf.json" -Raw -Encoding UTF8 | ConvertFrom-Json
  $override = Get-Content -LiteralPath "src-tauri/tauri.$platform.conf.json" -Raw -Encoding UTF8 | ConvertFrom-Json
  $manifest = Get-Content -LiteralPath "package.json" -Raw -Encoding UTF8 | ConvertFrom-Json
  # Windows PowerShell 5.1 cannot parse the npm lockfile's empty root package key.
  & node -e "const lock = require('./package-lock.json'); if (lock.version !== process.argv[1] || lock.packages?.['']?.version !== process.argv[1]) process.exitCode = 1" $releaseVersion
  if ($base.version -cne $releaseVersion -or ($override.version -and $override.version -cne $releaseVersion) -or
      $manifest.version -cne $releaseVersion -or $LASTEXITCODE -ne 0) {
    throw "Tauri, npm and the npm lockfile must agree on $releaseVersion."
  }
  & node -e "const name = 'node_modules/@tauri-apps/cli'; if (require('./' + name + '/package.json').version !== require('./package-lock.json').packages[name].version) process.exitCode = 1"
  if ($LASTEXITCODE -ne 0) { throw "The installed Tauri CLI does not match package-lock.json." }
  # Cargo metadata reads only the root package here. Check its own lock entry below.
  $cargoMetadata = & cargo metadata --manifest-path src-tauri/Cargo.toml --no-deps --offline --locked --format-version 1
  if ($LASTEXITCODE -ne 0) { throw "Cannot read Cargo package metadata." }
  $cargoPackage = ($cargoMetadata | ConvertFrom-Json).packages | Where-Object Name -EQ "yu-sokai-action"
  $cargoLock = Get-Content -LiteralPath "src-tauri/Cargo.lock" -Raw -Encoding UTF8
  if ($cargoPackage.version -cne $releaseVersion -or
      $cargoLock -cnotmatch ('(?m)^name = "yu-sokai-action"\r?\nversion = "' + [regex]::Escape($releaseVersion) + '"\r?$')) {
    throw "Cargo and its lockfile must agree on $releaseVersion."
  }
  if ($buildAndroid) {
    $code = $override.bundle.android.versionCode
    if ($null -eq $code -or $code -lt 1 -or $code -gt 2100000000 -or
        $base.bundle.android.autoIncrementVersionCode -or $override.bundle.android.autoIncrementVersionCode) {
      throw "The Android release needs a fixed versionCode in tauri.android.conf.json."
    }
    return $code
  }
}

function Get-FreshArtifact($spec, $previous, [datetime]$startedAt, [datetime]$finishedAt) {
  $found = @(Get-ChildItem -LiteralPath $spec.Directory -Filter $spec.Filter -File -ErrorAction SilentlyContinue |
    Where-Object {
      $_.Length -gt 0 -and $_.LastWriteTimeUtc -ge $startedAt -and $_.LastWriteTimeUtc -le $finishedAt -and
      $_.LastWriteTimeUtc -ne $previous[$_.FullName]
    })
  if ($found.Count -ne 1) { throw "Expected one fresh artifact for $($spec.Name). Found $($found.Count)." }
  if ($found[0].Length -ge 2GB) { throw "$($spec.Name) reaches the 2 GiB release asset limit." }
  return $found[0]
}

# ---------- 前提チェック ----------
Write-Step "前提チェック"

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  throw "Node.js が見つかりません。https://nodejs.org からインストールしてください。"
}
if (-not (Test-Path "$root\node_modules\@tauri-apps\cli")) {
  if ($strictChecks) { throw "The pinned local Tauri CLI is required." }
  Write-Step "npm install（@tauri-apps/cli の導入）"
  & npm install
  if ($LASTEXITCODE -ne 0) { throw "npm install に失敗しました" }
}

if (-not (Get-Command cargo -ErrorAction SilentlyContinue)) {
  $cargoBin = Join-Path $env:USERPROFILE ".cargo\bin"
  if (Test-Path "$cargoBin\cargo.exe") {
    $env:Path = "$cargoBin;$env:Path"
  } else {
    throw "Rust (cargo) が見つかりません。https://rustup.rs からインストールしてください。"
  }
}
if (-not $env:CARGO_TARGET_DIR) {
  $env:CARGO_TARGET_DIR = Join-Path $env:USERPROFILE ".cargo-target"
  Write-Warn "CARGO_TARGET_DIR が未設定のため $env:CARGO_TARGET_DIR を使用します"
}

# 共有Cargoキャッシュの再利用可否。前回と別のパスでビルドすると、旧パスを埋め込んだ
# ビルドスクリプト出力（例: tauri-plugin-fs の GLOBAL_API_SCRIPT_PATH）が原因で
# ビルドが失敗する。記録と不一致なら該当単位だけを無効化し、依存キャッシュは残す。
Write-Step "Cargo キャッシュの再利用可否を確認"
$cargoPathState = Invoke-CargoCheckoutPathGuard -TargetDir $env:CARGO_TARGET_DIR -CheckoutPath $root -Apply:(-not $Preflight)
switch ($cargoPathState.Status) {
  "match" {
    Write-Host ("  前回と同じチェックアウトパスです: {0}" -f $cargoPathState.CurrentPath) -ForegroundColor Green
  }
  "first-use" {
    Write-Host ("  初回使用としてチェックアウトパスを記録しました: {0}" -f $cargoPathState.CurrentPath)
    Write-Host ("  記録先: {0}" -f $cargoPathState.MarkerPath)
  }
  "no-target-dir" {
    Write-Host ("  {0} は未作成です（初回ビルド時に作成します）" -f $cargoPathState.TargetDir)
  }
  "unknown-previous" {
    Write-Warn ("前回のチェックアウトパスが未記録です（{0}）。ビルドが旧パス（例: C:\ysa-build\...）の読み取りで失敗する場合は、cargo clean --release -p tauri-plugin-fs -p yu-sokai-action を実行してください。" -f $cargoPathState.TargetDir)
  }
  "moved" {
    if ($cargoPathState.Applied) {
      if ($cargoPathState.Invalidated -gt 0) {
        Write-Warn ("前回のチェックアウトパス {0} から移動しています。旧パスを埋め込んだ {1} 個のビルド単位を無効化しました（再生成 {2:N1} MB）。依存クレートのキャッシュは再利用します。" -f $cargoPathState.PreviousPath, $cargoPathState.Invalidated, ($cargoPathState.FreedBytes / 1MB))
      } else {
        Write-Host ("  前回のパス {0} から移動していますが、旧パスを埋め込んだキャッシュは見つかりませんでした。" -f $cargoPathState.PreviousPath)
      }
    } else {
      Write-Warn ("前回のチェックアウトパス {0} と現在の {1} が異なります。ビルド時は該当する {2} 個のビルド単位を無効化します（Preflight のため変更していません）。" -f $cargoPathState.PreviousPath, $cargoPathState.CurrentPath, $cargoPathState.FoundUnits)
    }
  }
  default {
    Write-Host ("  Cargo キャッシュの状態: {0}" -f $cargoPathState.Status)
  }
}

if ($release) {
  if ($env:TAURI_CONFIG) { throw "Clear TAURI_CONFIG before building the approved candidate." }
  Assert-Candidate
}
if ($strictChecks) {
  if (-not (Test-Path -LiteralPath "node_modules/.bin/tauri.cmd" -PathType Leaf)) { throw "The local tauri.cmd is missing." }
  if (-not [IO.Path]::IsPathRooted($env:CARGO_TARGET_DIR)) { throw "Use an absolute CARGO_TARGET_DIR for the release." }
  if ($buildWindows) { $platform = "windows" } else { $platform = "android" }
  if ($Preflight -and $buildWindows -and $buildAndroid) { throw "Select -WindowsOnly or -AndroidOnly for preflight." }
  $versionCode = Assert-ProductVersion
  Write-Host "Product version $releaseVersion ($platform)."
  if ($buildWindows) {
    $rust = & rustc -vV
    if ($LASTEXITCODE -ne 0 -or $rust -cnotcontains "host: x86_64-pc-windows-msvc" -or $env:CARGO_BUILD_TARGET) {
      throw "The Windows x64 release needs the native x86_64-pc-windows-msvc toolchain without a CARGO_BUILD_TARGET override."
    }
  }
}

if ($buildAndroid) {
  # Android ビルドは .so 配置にシンボリックリンクを使うため開発者モードが必須
  $devMode = Get-ItemProperty -Path "HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\AppModelUnlock" `
    -Name AllowDevelopmentWithoutDevLicense -ErrorAction SilentlyContinue
  if (-not $devMode -or $devMode.AllowDevelopmentWithoutDevLicense -ne 1) {
    throw "Android ビルドには Windows の「開発者モード」が必要です。設定 > プライバシーとセキュリティ > 開発者向け から有効にしてください。"
  }

  if (-not $env:ANDROID_HOME) {
    $candidates = @((Join-Path $env:LOCALAPPDATA "Android\Sdk"), "C:\Android\Sdk")
    $env:ANDROID_HOME = $candidates | Where-Object { Test-Path $_ } | Select-Object -First 1
    if (-not $env:ANDROID_HOME) {
      throw "ANDROID_HOME が未設定で Android SDK が見つかりません。Android Studio または sdkmanager で SDK を導入してください。"
    }
  }
  if (-not (Test-Path $env:ANDROID_HOME)) {
    throw "ANDROID_HOME が存在しません: $env:ANDROID_HOME"
  }

  if (-not $env:NDK_HOME) {
    $ndkDir = Get-ChildItem (Join-Path $env:ANDROID_HOME "ndk") -Directory -ErrorAction SilentlyContinue |
      Sort-Object Name -Descending | Select-Object -First 1
    if ($ndkDir) { $env:NDK_HOME = $ndkDir.FullName }
  }
  if (-not $env:NDK_HOME -or -not (Test-Path $env:NDK_HOME)) {
    throw "Android NDK が見つかりません。sdkmanager で ndk;29.0.13846066 をインストールしてください。"
  }

  if (-not $env:JAVA_HOME) {
    $jdk = Get-ChildItem "C:\Program Files\Eclipse Adoptium" -Directory -Filter "jdk-17*" -ErrorAction SilentlyContinue |
      Sort-Object Name -Descending | Select-Object -First 1
    if ($jdk) { $env:JAVA_HOME = $jdk.FullName }
  }
  if (-not $env:JAVA_HOME -or -not (Test-Path (Join-Path $env:JAVA_HOME "bin\java.exe"))) {
    throw "JDK 17 以上が見つかりません。JAVA_HOME を設定してください。"
  }

  if (-not (Test-Path -LiteralPath "src-tauri/gen/android/app/build.gradle.kts" -PathType Leaf)) {
    throw "Android Gradle project is missing from the checkout."
  }
  Assert-AndroidSigningInput

  $env:Path = "$env:ANDROID_HOME\platform-tools;$env:ANDROID_HOME\cmdline-tools\latest\bin;$env:ANDROID_HOME\cmdline-tools\bin;$env:Path"

  $targets = & rustup target list --installed
  if ($LASTEXITCODE -ne 0 -or -not ($targets -match "aarch64-linux-android")) {
    throw "Android 用 Rust ターゲットが未導入です。次のコマンドを実行してください: rustup target add aarch64-linux-android armv7-linux-androideabi i686-linux-android x86_64-linux-android"
  }
  if ($strictChecks) {
    $requiredTargets = "aarch64-linux-android", "armv7-linux-androideabi", "i686-linux-android", "x86_64-linux-android"
    if ($requiredTargets | Where-Object { $_ -notin $targets }) { throw "The universal Android release needs all four Rust Android targets." }
    $sdkTools = Get-ChildItem -LiteralPath (Join-Path $env:ANDROID_HOME "build-tools") -Directory |
      Where-Object {
        (Test-Path -LiteralPath (Join-Path $_.FullName "aapt2.exe")) -and
        (Test-Path -LiteralPath (Join-Path $_.FullName "apksigner.bat"))
      } | Sort-Object Name -Descending | Select-Object -First 1
    $jarsigner = Join-Path $env:JAVA_HOME "bin/jarsigner.exe"
    if (-not $sdkTools -or -not (Test-Path -LiteralPath $jarsigner -PathType Leaf)) {
      throw "Android release verification needs aapt2, apksigner and jarsigner."
    }
    $propertiesPath = "src-tauri/gen/android/app/tauri.properties"
    if (Test-Path -LiteralPath $propertiesPath -PathType Leaf) {
      $localVersion = @(Get-Content -LiteralPath $propertiesPath -Encoding UTF8)
      $localCode = @($localVersion -creplace '^tauri\.android\.versionCode=(\d+)$', '$1' -match '^\d+$')
      if ($localCode -and [long]$localCode[0] -ge $versionCode -and
          ($localCode[0] -ne "$versionCode" -or $localVersion -cnotcontains "tauri.android.versionName=$releaseVersion")) {
        throw "The generated Android version conflicts with the release. Check the local Tauri version properties."
      }
    }
    Write-Host "Configured Android versionCode $versionCode. Tauri writes app/tauri.properties during the build."
  }
}

if ($Preflight) {
  # 成果物を生成する前に、ビルド環境と成果物ディレクトリのラベルを記録する。
  # Low 環境でのビルドは禁止しない。Preflight は診断であり、正式配布の可否を
  # 強制するのは Windows 候補成果物の publish 直前だけ（Android は対象外）。
  Write-Step "配布 Integrity 確認（Preflight）"
  $preflightProfile = if ($release) { "official" } else { "development" }
  $preflightPlatform = if ($buildWindows) { "windows" } else { "android" }
  $preflightIntegrity = Get-ReleaseIntegrityReport -ArtifactDirectory (Join-Path $root "dist/frp") -Platform $preflightPlatform -Profile $preflightProfile
  Write-ReleaseIntegrityReport $preflightIntegrity
  # 既存契約を維持: 成果物ディレクトリ自体が Low を継承している場合はビルド前に停止する。
  # 「未検証/unverified」は Preflight では診断に留め、publish 時に official で拒否する。
  if ($preflightIntegrity.decision.Outcome -eq "blocked") {
    throw "The artifact directory carries a mandatory label that makes every artifact below it non-distributable. This script does not change labels; fix the directory or build in an unlabelled location."
  }
  if ($preflightIntegrity.decision.Outcome -notin @("ready", "not-applicable")) {
    Write-Warn ("Preflight の Integrity は {0} です。Preflight はビルドを停止しませんが、正式配布の可否は候補成果物の publish 時に判定されます。" -f $preflightIntegrity.decision.Outcome)
  }
  if ($buildWindows) { Write-OwnerLaunchProcedure }
  Write-Host "Preflight complete. Build and artifact checks are pending."
  return
}

function Invoke-CandidateBuild {
  $stage = Join-Path $root "dist/frp/v$releaseVersion/$CandidateSha/$platform"
  if (Test-Path -LiteralPath $stage) { throw "Candidate platform output already exists: $stage" }
  Assert-Candidate
  New-Item -ItemType Directory -Force -Path $env:CARGO_TARGET_DIR | Out-Null
  $prefix = "Yu-Sokai-Action-v$releaseVersion"
  if ($buildWindows) {
    $tauriArgs = "build", "--ci"
    $specs = @(
      @{ Directory = Join-Path $env:CARGO_TARGET_DIR "release"; Filter = "yu-sokai-action.exe"; Name = "$prefix-windows-x64.exe" }
      @{ Directory = Join-Path $env:CARGO_TARGET_DIR "release/bundle/nsis"; Filter = "*_$($releaseVersion)_x64-setup.exe"; Name = "$prefix-windows-x64-setup.exe" }
    )
  } else {
    $tauriArgs = "android", "build", "--apk", "--aab", "--ci"
    $androidOutputs = Join-Path $root "src-tauri/gen/android/app/build/outputs"
    $specs = @(
      @{ Directory = Join-Path $androidOutputs "apk/universal/release"; Filter = "app-universal-release.apk"; Name = "$prefix-android.apk" }
      @{ Directory = Join-Path $androidOutputs "bundle/universalRelease"; Filter = "app-universal-release.aab"; Name = "$prefix-android.aab" }
    )
  }

  $previous = @{}
  foreach ($spec in $specs) {
    Get-ChildItem -LiteralPath $spec.Directory -Filter $spec.Filter -File -ErrorAction SilentlyContinue |
      ForEach-Object { $previous[$_.FullName] = $_.LastWriteTimeUtc }
  }
  $oldBuildSha = $env:YU_BUILD_SHA
  $startedAt = [datetime]::UtcNow
  try {
    $env:YU_BUILD_SHA = $CandidateSha
    $tauriCommand = "$root\node_modules\.bin\tauri.cmd"
    if ($buildAndroid) {
      Invoke-AndroidReleaseTauri $tauriCommand $tauriArgs
    } else {
      & $tauriCommand @tauriArgs
      if ($LASTEXITCODE -ne 0) { throw "Tauri Windows build failed with exit code $LASTEXITCODE." }
    }
  } finally {
    $env:YU_BUILD_SHA = $oldBuildSha
  }
  $finishedAt = [datetime]::UtcNow
  Assert-Candidate
  $outputs = @($specs | ForEach-Object { Get-FreshArtifact $_ $previous $startedAt $finishedAt })

  if ($buildWindows) {
    if ($outputs[0].VersionInfo.ProductVersion -notin $releaseVersion, "$releaseVersion.0") {
      throw "The Windows executable carries an unexpected product version."
    }
  } else {
    $generatedVersion = Get-Content -LiteralPath $propertiesPath -Encoding UTF8
    if ($generatedVersion -cnotcontains "tauri.android.versionName=$releaseVersion" -or
        $generatedVersion -cnotcontains "tauri.android.versionCode=$versionCode") {
      throw "Tauri generated unexpected Android version properties."
    }
    $apk = $outputs[0].FullName
    $badging = & (Join-Path $sdkTools.FullName "aapt2.exe") dump badging $apk
    if ($LASTEXITCODE -ne 0 -or -not ($badging -cmatch "^package: name='com\.yutokure\.yusokaiaction' versionCode='$versionCode' versionName='$([regex]::Escape($releaseVersion))'")) {
      throw "The APK has an unexpected application ID or version."
    }
    $apkCerts = @(& (Join-Path $sdkTools.FullName "apksigner.bat") verify --print-certs $apk)
    $apkSignerSha256 = @($apkCerts -replace '^Signer #\d+ certificate SHA-256 digest: ([a-fA-F0-9]{64})$', '$1' -match '^[a-fA-F0-9]{64}$')
    if ($LASTEXITCODE -ne 0 -or -not $apkSignerSha256) { throw "APK signature verification failed." }
    $aabCheck = & $jarsigner "-J-Duser.language=en" "-J-Duser.country=US" -verify $outputs[1].FullName
    if ($LASTEXITCODE -ne 0 -or -not ($aabCheck -match '^\s*jar verified\.\s*$')) { throw "AAB signature verification failed." }
  }

  # Publish both files together after verifying them.
  $pending = "$stage.pending-$([guid]::NewGuid())"
  New-Item -ItemType Directory -Path $pending | Out-Null
  try {
    $artifacts = @(for ($i = 0; $i -lt $specs.Count; $i++) {
      $source = $outputs[$i]
      $destination = Join-Path $pending $specs[$i].Name
      $hash = (Get-FileHash -LiteralPath $source.FullName -Algorithm SHA256).Hash.ToLowerInvariant()
      Copy-Item -LiteralPath $source.FullName -Destination $destination
      if ((Get-FileHash -LiteralPath $destination -Algorithm SHA256).Hash -ne $hash) { throw "Artifact copy hash mismatch." }
      [ordered]@{ name = $specs[$i].Name; bytes = $source.Length; sha256 = $hash; lastWriteUtc = $source.LastWriteTimeUtc.ToString("o") }
    })
    # 配布可否は「コピー後の実ファイルのラベル」で判定する。ビルド環境が Low でも
    # ビルド自体は許すが、Windows 候補成果物は official プロファイルで判定し、
    # blocked だけでなく測定不能/unverified も「正式配布可能」としない。
    # Android は Windows Mandatory Label を持たないため Windows ゲートを実行しない。
    $pendingArtifactPaths = @($specs | ForEach-Object { Join-Path $pending $_.Name })
    if ($buildWindows) {
      Write-Step "配布 Integrity 確認（成果物）"
      $integrityReport = Get-ReleaseIntegrityReport -ArtifactPaths $pendingArtifactPaths -ArtifactDirectory $pending -Platform "windows" -Profile "official"
      Write-ReleaseIntegrityReport $integrityReport
      if (-not $integrityReport.decision.Allowed) {
        $message = ("Artifacts are NOT officially distributable (integrity verdict: {0}, distribution_outcome: {1}). {2} " -f `
            $integrityReport.verdict, $integrityReport.decision.Outcome, $integrityReport.decision.Reason) +
          "Nothing was published. The build outputs remain under $env:CARGO_TARGET_DIR. " +
          "This script never changes labels or ACLs; rebuild from an unlabelled workspace or inspect with tools/windows-release-integrity-check.ps1."
        throw $message
      }
    } else {
      # Android: Windows の Mandatory Label 検証は適用外。測定せず not-applicable を記録する。
      $integrityReport = Get-ReleaseIntegrityReport -Platform "android" -Profile "official"
    }
    $receipt = [ordered]@{
      candidateSha = $CandidateSha
      version = $releaseVersion
      platform = $platform
      command = "tauri $($tauriArgs -join ' ')"
      startedUtc = $startedAt.ToString("o")
      finishedUtc = $finishedAt.ToString("o")
      runtimeBuildId = (Get-Content -LiteralPath "runtime-release.json" -Raw -Encoding UTF8 | ConvertFrom-Json).buildId
      bundledIndexSha256 = (Get-FileHash -LiteralPath "assets/bundled-mods-index.json" -Algorithm SHA256).Hash.ToLowerInvariant()
      artifacts = $artifacts
      # ハッシュとファイルラベルは別項目として記録する（同じ値ではない）。
      integrity = [ordered]@{
        applicable = $integrityReport.applicable
        platform = $integrityReport.platform
        verdict = $integrityReport.verdict
        decision = [ordered]@{
          allowed = $integrityReport.decision.Allowed
          outcome = $integrityReport.decision.Outcome
          reason = $integrityReport.decision.Reason
        }
        buildEnvironment = $integrityReport.buildEnvironment
        artifactDirectory = $integrityReport.artifactDirectory
        artifacts = $integrityReport.artifacts
        findings = @($integrityReport.findings | ForEach-Object {
          [ordered]@{ severity = $_.Severity; code = $_.Code; detail = $_.Detail }
        })
      }
    }
    if ($buildAndroid) {
      $receipt["androidVersionCode"] = $versionCode
      $receipt["apkSignerSha256"] = $apkSignerSha256
      $receipt["aabSignatureVerified"] = $true
    }
    $receipt | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath (Join-Path $pending "build.json") -Encoding UTF8
    Assert-Candidate
    [IO.Directory]::Move($pending, $stage)
  } finally {
    if (Test-Path -LiteralPath $pending -PathType Container) {
      foreach ($name in @($specs | ForEach-Object { $_.Name }) + "build.json") {
        [IO.File]::Delete((Join-Path $pending $name))
      }
      [IO.Directory]::Delete($pending)
    }
  }
  Write-Host "Candidate artifacts and SHA-256 hashes: $stage"
  Write-OwnerLaunchProcedure
}

if ($release) {
  $releaseLock = [Threading.Mutex]::new($false, "Local\YuSokaiActionFrpBuild")
  try {
    if (-not $releaseLock.WaitOne(0)) { throw "A release build is already running. Build the platforms in sequence." }
    try {
      Invoke-CandidateBuild
    } finally {
      $releaseLock.ReleaseMutex()
    }
  } finally {
    $releaseLock.Dispose()
  }
  return
}

# ---------- ビルド ----------
New-Item -ItemType Directory -Force -Path $env:CARGO_TARGET_DIR | Out-Null
if ($buildWindows) {
  Write-Step "Windows ビルド（NSIS インストーラ + exe）"
  & npx tauri build
  if ($LASTEXITCODE -ne 0) { throw "Windows ビルドに失敗しました" }
}

if ($buildAndroid) {
  Write-Step "Android ビルド（署名付き APK + AAB）"
  Invoke-AndroidReleaseTauri "npx.cmd" @("tauri", "android", "build", "--apk", "--aab")
}

# ---------- 成果物を dist フォルダへ集約 ----------
Write-Step "成果物を dist フォルダへコピー"
$dist = Join-Path $root "dist"
New-Item -ItemType Directory -Force -Path $dist | Out-Null

$copied = @()
if ($buildWindows) {
  $exe = Join-Path $env:CARGO_TARGET_DIR "release\yu-sokai-action.exe"
  $installer = Get-ChildItem (Join-Path $env:CARGO_TARGET_DIR "release\bundle\nsis\*.exe") -ErrorAction SilentlyContinue |
    Select-Object -First 1
  if (Test-Path $exe) {
    Copy-Item $exe (Join-Path $dist "yu-sokai-action.exe") -Force
    $copied += "yu-sokai-action.exe"
  }
  if ($installer) {
    Copy-Item $installer.FullName (Join-Path $dist $installer.Name) -Force
    $copied += $installer.Name
  }
}
if ($buildAndroid) {
  $apk = "$root\src-tauri\gen\android\app\build\outputs\apk\universal\release\app-universal-release.apk"
  $aab = "$root\src-tauri\gen\android\app\build\outputs\bundle\universalRelease\app-universal-release.aab"
  if (Test-Path $apk) {
    Copy-Item $apk (Join-Path $dist "yu-sokai-action.apk") -Force
    $copied += "yu-sokai-action.apk"
  }
  if (Test-Path $aab) {
    Copy-Item $aab (Join-Path $dist "yu-sokai-action.aab") -Force
    $copied += "yu-sokai-action.aab"
  }
}

# ---------- 結果表示 ----------
Write-Step "ビルド結果（$dist）"
foreach ($name in $copied) {
  $path = Join-Path $dist $name
  Write-Host "  $name  ($(Format-Size $path))" -ForegroundColor Green
}

# dist へコピーした時点のラベルを記録する。ここで Low を検出しても
# ビルド自体は失敗させない（開発ビルド）。ただし「正式配布可能」とは表示しない。
if ($buildWindows -and $copied.Count -gt 0) {
  Write-Step "配布 Integrity 確認（dist）"
  $distArtifacts = @($copied | Where-Object { $_ -like "*.exe" } | ForEach-Object { Join-Path $dist $_ })
  $distIntegrity = Get-ReleaseIntegrityReport -ArtifactPaths $distArtifacts -ArtifactDirectory $dist -Platform "windows" -Profile "development"
  Write-ReleaseIntegrityReport $distIntegrity
  switch ($distIntegrity.decision.Outcome) {
    "blocked" {
      Write-Warn "dist の成果物が Low ラベルを継承しているため「正式配布可能」ではありません。配布前にラベルのない場所で検証してください（本スクリプトはラベルを変更しません）。"
    }
    "unverified" {
      Write-Warn "dist の成果物の Integrity を確認できませんでした。「正式配布可能」とは判定できません（開発ビルドは継続します）。"
    }
    "conditional" {
      Write-Warn "dist の成果物に非阻害の警告があります。証拠として記録してください。"
    }
  }
  Write-OwnerLaunchProcedure
}

Write-Host ""
Write-Host "すべて完了しました。" -ForegroundColor Green
Read-Host "Enter キーで閉じます"
