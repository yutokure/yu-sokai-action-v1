# Windows launch smoke test with staged, non-forgeable pass criteria.
#
# Why this replaces work/dsr/review4/smoke.ps1:
#
# The previous smoke declared PASS when `Process.MainWindowHandle != 0`. Tao
# creates a visible 16x16 "Tao Thread Event Target" window for its event loop
# *before* Tauri creates the product window, and `MainWindowHandle` returns that
# window. The v1.1.0 candidate therefore passed the old smoke while producing no
# product window, no WebView2 child process and zero writes to the WebView2 user
# data folder.
#
# Staged verdicts (each judged independently, never collapsed into one boolean):
#   S0 EXE process starts, and the launched PID/start time/path are this EXE
#   S1 Tauri native initialisation completed
#      (startup.log session for THIS pid: stage=tauri-build status=ok)
#   S2 main window + WebView2 created
#      (visible non-Tao window >= 640x360, or minimized, AND a msedgewebview2
#       process that is a DESCENDANT of the candidate and whose --user-data-dir
#       is the folder this smoke asked for)
#   S3 frontend initialisation completed (no native IPC marker -> UNVERIFIED)
#   S4 title screen visible and operable (needs owner's eyes -> UNVERIFIED)
#   S5 no abnormal exit while observed
#
# Evidence rules learned from the incident:
#   * A newly created msedgewebview2 process is NOT proof of ownership: other
#     applications (including the agent host) run WebView2 at the same time.
#     Ownership = parent chain to the candidate PID (+ UDF match when known).
#   * Tao's 16x16 event-target window is recorded but is never a pass reason.
#   * A minimized window is normal. Windows reports minimized windows at
#     (-32000, -32000), so the size filter is not applied to them.
#   * "We stopped it" is not "it crashed", and "we could not observe" is not a
#     reproduction of the failure. Both are reported as such.
#   * A build without session-aware diagnostics reports S1/S3 as UNVERIFIED
#     instead of guessing from a recycled PID.
#
# Isolation note: on Windows, overriding APPDATA/LOCALAPPDATA in the child
# environment does NOT redirect Tauri's known-folder lookups (Tauri resolves them
# through SHGetKnownFolderPath, not the environment). The only mechanism this
# script trusts is WEBVIEW2_USER_DATA_FOLDER, which WebView2 honours (verified by
# reading `--user-data-dir=` from the owned browser command line).
#
# Usage:
#   pwsh -File tools/windows-launch-smoke.ps1 -Exe <path to candidate exe>
#   pwsh -File tools/windows-launch-smoke.ps1 -Exe <exe> -ProfileMode Production
#   pwsh -File tools/windows-launch-smoke.ps1 -Exe <exe> -KeepRunning

[CmdletBinding()]
param(
  [Parameter(Mandatory = $true)][string]$Exe,
  [int]$TimeoutSec = 60,
  [int]$StableSeconds = 8,
  [ValidateSet('Isolated', 'Production')][string]$ProfileMode = 'Isolated',
  [string]$WorkDir = '',
  [string]$StartupLog = '',
  [switch]$KeepRunning
)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

. (Join-Path $PSScriptRoot 'lib/windows-integrity.ps1')
. (Join-Path $PSScriptRoot 'lib/windows-smoke.ps1')

if (-not (Test-Path -LiteralPath $Exe -PathType Leaf)) { throw "Candidate EXE not found: $Exe" }
$exeItem = Get-Item -LiteralPath $Exe
$exeFullPath = $exeItem.FullName
$exeHash = (Get-FileHash -LiteralPath $Exe -Algorithm SHA256).Hash.ToLowerInvariant()
$exeLabel = Get-ObjectIntegrityLabel -Path $exeFullPath

if ($StartupLog -eq '') {
  $StartupLog = Join-Path $env:LOCALAPPDATA 'com.yutokure.yusokaiaction\logs\startup.log'
}
$rotatedLog = [System.IO.Path]::ChangeExtension($StartupLog, '.log.1')

if ($WorkDir -eq '') {
  $WorkDir = Join-Path ([System.IO.Path]::GetTempPath()) ("ysa-launch-smoke-" + (Get-Date -Format 'yyyyMMdd-HHmmss'))
}
New-Item -ItemType Directory -Force -Path $WorkDir | Out-Null

Add-Type -Namespace YsaSmoke -Name Win -MemberDefinition @'
[DllImport("user32.dll")] private static extern bool EnumWindows(EnumWindowsProc cb, IntPtr p);
private delegate bool EnumWindowsProc(IntPtr h, IntPtr p);
[DllImport("user32.dll")] private static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
[DllImport("user32.dll")] private static extern bool IsWindowVisible(IntPtr h);
[DllImport("user32.dll")] private static extern bool IsIconic(IntPtr h);
[DllImport("user32.dll", CharSet = CharSet.Unicode)] private static extern int GetClassNameW(IntPtr h, System.Text.StringBuilder b, int max);
[DllImport("user32.dll")] private static extern bool GetWindowRect(IntPtr h, out RECT r);
[StructLayout(LayoutKind.Sequential)] private struct RECT { public int Left, Top, Right, Bottom; }
public static string[] Windows(int pid) {
  var list = new System.Collections.Generic.List<string>();
  EnumWindows((h, p) => {
    uint owner; GetWindowThreadProcessId(h, out owner);
    if (owner == (uint)pid) {
      var sb = new System.Text.StringBuilder(256); GetClassNameW(h, sb, 256);
      RECT r; GetWindowRect(h, out r);
      list.Add(sb.ToString() + "|" + IsWindowVisible(h) + "|" + IsIconic(h) + "|" + (r.Right - r.Left) + "|" + (r.Bottom - r.Top));
    }
    return true;
  }, IntPtr.Zero);
  return list.ToArray();
}
'@

function Get-AppWindows([int]$ProcessId) {
  $rows = [YsaSmoke.Win]::Windows($ProcessId)
  foreach ($row in $rows) {
    $parts = $row.Split('|')
    [pscustomobject]@{
      Class     = $parts[0]
      Visible   = ($parts[1] -eq 'True')
      Minimized = ($parts[2] -eq 'True')
      Width     = [int]$parts[3]
      Height    = [int]$parts[4]
      Role      = (Get-WindowClassRole -Class $parts[0])
      Product   = (Test-ProductWindow -Class $parts[0] -Visible ($parts[1] -eq 'True') -Minimized ($parts[2] -eq 'True') -Width ([int]$parts[3]) -Height ([int]$parts[4]))
    }
  }
}

function Get-WebViewSnapshot {
  $rows = @(Get-CimInstance -ClassName Win32_Process -Filter "Name='msedgewebview2.exe'" -ErrorAction SilentlyContinue)
  foreach ($row in $rows) {
    [pscustomobject]@{
      Name            = 'msedgewebview2.exe'
      ProcessId       = [int]$row.ProcessId
      ParentProcessId = [int]$row.ParentProcessId
      CreationDate    = $row.CreationDate
      CommandLine     = $row.CommandLine
    }
  }
}

$startupLogBytesBefore = if (Test-Path -LiteralPath $StartupLog) { (Get-Item -LiteralPath $StartupLog).Length } else { 0 }
$preexisting = @(Get-WebViewSnapshot)
$preexistingIds = @($preexisting | ForEach-Object { $_.ProcessId })

$udf = ''
$psi = New-Object System.Diagnostics.ProcessStartInfo
$psi.FileName = $exeFullPath
$psi.WorkingDirectory = $WorkDir
$psi.UseShellExecute = $false
if ($ProfileMode -eq 'Isolated') {
  $udf = Join-Path $WorkDir 'webview2'
  New-Item -ItemType Directory -Force -Path $udf | Out-Null
  $psi.EnvironmentVariables['WEBVIEW2_USER_DATA_FOLDER'] = $udf
  # Notices are diagnostics; silencing them keeps automated runs unattended
  # without changing any startup decision.
  $psi.EnvironmentVariables['YU_STARTUP_NOTICE'] = '0'
} else {
  $psi.EnvironmentVariables.Remove('WEBVIEW2_USER_DATA_FOLDER') | Out-Null
}

$launchUtc = [datetime]::UtcNow
$process = [System.Diagnostics.Process]::Start($psi)
$processId = $process.Id
$startTime = $null
$exePathMatches = 'UNVERIFIED'
try {
  $process.Refresh()
  $startTime = $process.StartTime.ToUniversalTime()
} catch {
  $startTime = $null
}
try {
  $cimRow = Get-CimInstance -ClassName Win32_Process -Filter ("ProcessId = {0}" -f $processId) -ErrorAction Stop
  if ($cimRow -and $cimRow.ExecutablePath) {
    $exePathMatches = if ([string]::Equals($cimRow.ExecutablePath, $exeFullPath, [StringComparison]::OrdinalIgnoreCase)) { 'MATCH' } else { 'MISMATCH' }
  }
} catch {
  $exePathMatches = 'UNVERIFIED'
}

$sawProductWindow = $false
$windowDimensions = ''
$windowClassSeen = ''
$minimizedObserved = $false
$windowVanishedAtSec = $null
$firstOwnedAtSec = $null
$ownedCommandLine = ''
$maxOwned = 0
$maxConfirmed = 0
$ownershipVerdict = 'ABSENT'
$taoWindowSeen = $false
$selfExited = $false
$exitCode = $null
$exitAfterSec = $null
$observationFailed = $false
$observationNote = ''
$classesSeen = [System.Collections.Generic.List[string]]::new()
$foreignSeen = 0
$stableSince = $null
$stableAtEnd = $false

try {
  while (((Get-Date).ToUniversalTime() - $launchUtc).TotalSeconds -lt $TimeoutSec) {
    Start-Sleep -Milliseconds 400
    if ($process.HasExited) {
      $selfExited = $true
      $exitCode = $process.ExitCode
      $exitAfterSec = [math]::Round(((Get-Date).ToUniversalTime() - $launchUtc).TotalSeconds, 1)
      break
    }
    $windows = @(Get-AppWindows $processId)
    foreach ($w in $windows) {
      $tag = "$($w.Class)|visible=$($w.Visible)|minimized=$($w.Minimized)|$($w.Width)x$($w.Height)|role=$($w.Role)|product=$($w.Product)"
      if (-not $classesSeen.Contains($tag)) { $classesSeen.Add($tag) }
      if ($w.Role -eq 'tao' -and $w.Visible) { $taoWindowSeen = $true }
    }
    $product = @($windows | Where-Object { $_.Product })
    if ($product.Count -gt 0 -and -not $sawProductWindow) {
      $sawProductWindow = $true
      $windowClassSeen = $product[0].Class
      # Report the size only when the window is not minimized: a minimized
      # window has a meaningless (-32000, -32000) rectangle.
      $windowDimensions = if ($product[0].Minimized) { 'minimized' } else { "$($product[0].Width)x$($product[0].Height)" }
    }
    if ($product.Count -gt 0 -and ($product | Where-Object { $_.Minimized })) { $minimizedObserved = $true }
    if ($sawProductWindow -and $product.Count -eq 0 -and $null -eq $windowVanishedAtSec) {
      $windowVanishedAtSec = [math]::Round(((Get-Date).ToUniversalTime() - $launchUtc).TotalSeconds, 1)
    }
    if ($windowVanishedAtSec -ne $null) { break }

    $snapshot = @(Get-WebViewSnapshot)
    $ownership = Select-OwnedWebViewProcess -Processes $snapshot -RootProcessId $processId -CreatedAfter $launchUtc -ExpectedUserDataDir $udf
    $ownershipVerdict = Get-OwnershipVerdict -Ownership $ownership
    if ($ownership.OwnedCount -gt $maxOwned) { $maxOwned = $ownership.OwnedCount }
    if ($ownership.ConfirmedCount -gt $maxConfirmed) { $maxConfirmed = $ownership.ConfirmedCount }
    if ($ownership.OwnedCount -gt 0 -and $null -eq $firstOwnedAtSec) {
      $firstOwnedAtSec = [math]::Round(((Get-Date).ToUniversalTime() - $launchUtc).TotalSeconds, 1)
      $ownedCommandLine = ($ownership.Owned[0].CommandLine -replace '\s+', ' ')
    }
    $foreignSeen = $ownership.ForeignCount

    if ($sawProductWindow -and ($ownershipVerdict -eq 'CONFIRMED' -or $ownershipVerdict -eq 'PARENT-CHAIN-ONLY')) {
      if ($null -eq $stableSince) { $stableSince = Get-Date }
      elseif (((Get-Date) - $stableSince).TotalSeconds -ge $StableSeconds) {
        $stableAtEnd = $true
        break
      }
    } else {
      $stableSince = $null
    }
  }
} catch {
  $observationFailed = $true
  $observationNote = $_.Exception.Message
}

$process.Refresh()
$aliveAtEnd = -not $process.HasExited
$finalProduct = @()
$finalMinimized = $false
if ($aliveAtEnd) {
  try {
    $finalWindows = @(Get-AppWindows $processId)
    $finalProduct = @($finalWindows | Where-Object { $_.Product })
    $finalMinimized = ($finalProduct | Where-Object { $_.Minimized }).Count -gt 0
  } catch {
    $observationFailed = $true
    $observationNote = $_.Exception.Message
  }
}

# --- startup.log: the only trustworthy proof of the native startup stage -----
$traceLines = @()
if (Test-Path -LiteralPath $StartupLog) {
  $all = @()
  if (Test-Path -LiteralPath $rotatedLog) {
    $all += @(Get-Content -LiteralPath $rotatedLog -ErrorAction SilentlyContinue)
  }
  $all += @(Get-Content -LiteralPath $StartupLog -ErrorAction SilentlyContinue)
  $traceLines = $all
}
$session = Select-SmokeSession -Lines $traceLines -ProcessId $processId -NotBefore $launchUtc
$s1 = Get-StartupVerdict -Session $session
$shutdownLogged = @($session.Lines | Where-Object { $_.Stage -eq 'shutdown' }).Count -gt 0

$s0 = if ($processId -gt 0 -and $exePathMatches -ne 'MISMATCH') { 'PASS' } else { 'FAIL' }
$outcome = Get-AppOutcome -SelfExited $selfExited -ExitCode $exitCode -WindowSeen $sawProductWindow `
  -StoppedBySmoke $false -ObservationFailed $observationFailed -ShutdownLogged $shutdownLogged
$s2 = Get-WindowVerdict -WindowSeen $sawProductWindow -Ownership $ownershipVerdict `
  -Vanished ($null -ne $windowVanishedAtSec) -ObservationFailed $observationFailed
$s3 = 'UNVERIFIED'
$s4 = 'UNVERIFIED'

$stoppedBySmoke = $false
$forcedStop = $false
if (-not $KeepRunning -and $aliveAtEnd) {
  # Prefer a normal close over a forced stop: the product writes user data on
  # exit, and a forced stop can leave the WebView2 profile half-written. There
  # is nothing to close politely when the product window is already gone.
  if ($finalProduct.Count -gt 0) {
    try { [void]$process.CloseMainWindow() } catch { }
    $waited = 0
    while (-not $process.HasExited -and $waited -lt 60) {
      Start-Sleep -Milliseconds 200
      $waited++
      $process.Refresh()
    }
  }
  if (-not $process.HasExited) {
    $forcedStop = $true
    try { $process.Kill($true) } catch { try { $process.Kill() } catch { } }
    Start-Sleep -Milliseconds 600
  } else {
    $stoppedBySmoke = $true
  }
  if ($process.HasExited -and -not $forcedStop) {
    try { $exitCode = $process.ExitCode } catch { }
  }
}

$s5 = Get-StabilityVerdict -Outcome $outcome -WindowAtEnd ($finalProduct.Count -gt 0)
$verdict = Get-OverallSmokeResult -S0 $s0 -S1 $s1 -S2 $s2 -S3 $s3 -S4 $s4 -S5 $s5

$ownedSummary = @($session.Lines | Where-Object { $_.Stage -eq 'integrity' -or $_.Stage -eq 'environment' } |
    Select-Object -First 6 | ForEach-Object { $_.Raw })

Write-Output "candidate_exe        = $exeFullPath"
Write-Output "candidate_sha256     = $exeHash"
Write-Output "candidate_bytes      = $($exeItem.Length)"
Write-Output "candidate_label      = $($exeLabel.Name) (state=$($exeLabel.State), source=$($exeLabel.Source), mask=$($exeLabel.Mask))"
Write-Output "candidate_parent     = $((Get-ParentIntegrityLabel -Path $exeFullPath).Name)"
Write-Output "profile_mode         = $ProfileMode"
Write-Output "workdir              = $WorkDir"
Write-Output "webview2_udf         = $(if ($udf) { $udf } else { '<production profile>' })"
Write-Output "pid                  = $processId"
Write-Output "start_time_utc       = $startTime"
Write-Output "exe_path_match       = $exePathMatches"
Write-Output "self_exited          = $selfExited"
Write-Output "exit_code            = $exitCode"
Write-Output "exit_after_sec       = $exitAfterSec"
Write-Output "stopped_by_smoke     = $stoppedBySmoke"
Write-Output "forced_stop          = $forcedStop"
Write-Output "observation_failed   = $observationFailed"
if ($observationFailed) { Write-Output "observation_note     = $observationNote" }
Write-Output "outcome              = $outcome"
Write-Output "tao_window_seen      = $taoWindowSeen   # observed but never sufficient"
Write-Output "product_window       = $sawProductWindow (class=$windowClassSeen size=$windowDimensions)"
Write-Output "window_minimized     = $minimizedObserved (normal state, not a failure)"
Write-Output "window_vanished_at   = $windowVanishedAtSec"
Write-Output "window_at_end        = $($finalProduct.Count -gt 0) (minimized=$finalMinimized)"
Write-Output "webview2_preexisting = $($preexisting.Count) (pids=$($preexistingIds -join ','))"
Write-Output "webview2_owned       = $maxOwned (confirmed_udf=$maxConfirmed) first_at=$firstOwnedAtSec"
Write-Output "webview2_ownership   = $ownershipVerdict"
Write-Output "webview2_foreign     = $foreignSeen (unrelated msedgewebview2 processes, never counted)"
if ($ownedCommandLine) { Write-Output "webview2_cmdline     = $ownedCommandLine" }
Write-Output "startup_log          = $StartupLog"
Write-Output "startup_log_bytes    = before=$startupLogBytesBefore after=$(if (Test-Path -LiteralPath $StartupLog) { (Get-Item -LiteralPath $StartupLog).Length } else { 0 })"
Write-Output "trace_session        = $(if ($session.Session) { $session.Session } else { '<none>' }) (mode=$($session.Mode))"
Write-Output "stage_S0_process     = $s0"
Write-Output "stage_S1_tauri       = $s1"
Write-Output "stage_S2_window      = $s2"
Write-Output "stage_S3_frontend    = $s3"
Write-Output "stage_S4_title       = $s4"
Write-Output "stage_S5_stable      = $s5"
Write-Output '--- distinct window signatures for this pid ---'
if ($classesSeen.Count -eq 0) { Write-Output '(none)' } else { $classesSeen | ForEach-Object { Write-Output $_ } }
if ($session.Lines.Count -gt 0) {
  Write-Output "--- startup trace for session $($session.Session) (tail) ---"
  $session.Lines | Select-Object -Last 30 | ForEach-Object { Write-Output $_.Raw }
} else {
  Write-Output '--- startup trace for this launch: none (build predates session-aware diagnostics, or the trace path is unavailable) ---'
}
Write-Output $verdict
