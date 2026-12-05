# Windows launch smoke test with staged, non-forgeable pass criteria.
#
# Why this replaces work/dsr/review4/smoke.ps1:
#
# The previous smoke declared PASS when `Process.MainWindowHandle != 0`. Tao
# creates a visible 16x16 "Tao Thread Event Target" window for its event loop
# *before* Tauri creates the product window, and `MainWindowHandle` returns that
# window. The v1.1.0 candidate therefore passed the old smoke while producing no
# product window, no WebView2 child process and zero writes to the WebView2 user
# data folder. That is the observation recorded in
# docs/V1_1_RELEASE_EVIDENCE.md section 8.3, and it is exactly the failure the
# owner hit on the real machine.
#
# Staged verdicts (each judged independently, never collapsed into one boolean):
#   S0 EXE process starts
#   S1 Tauri native initialisation completed  (startup.log: stage=tauri-build status=ok)
#   S2 main window + WebView2 created         (visible non-Tao window >= 640x360 AND msedgewebview2 child)
#   S3 frontend initialisation completed      (no native IPC marker yet -> UNVERIFIED)
#   S4 title screen visible and operable      (needs owner's eyes -> UNVERIFIED)
#   S5 no abnormal exit while observed        (window still present at the end)
#
# S3/S4 are reported as UNVERIFIED on purpose: this environment cannot observe
# the DOM, and a smoke-only state must never be presented as a product success.
#
# Isolation note: on Windows, overriding APPDATA/LOCALAPPDATA in the child
# environment does NOT redirect Tauri's known-folder lookups (Tauri resolves them
# through SHGetKnownFolderPath, not the environment). The only mechanism this
# script trusts is WEBVIEW2_USER_DATA_FOLDER, which WebView2 honours (verified by
# reading `--user-data-dir=` from the child browser command line).
#
# Usage:
#   pwsh -File tools/windows-launch-smoke.ps1 -Exe <path to candidate exe>
#   pwsh -File tools/windows-launch-smoke.ps1 -Exe <exe> -ProfileMode Production
#   pwsh -File tools/windows-launch-smoke.ps1 -Exe <exe> -KeepRunning

[CmdletBinding()]
param(
  [Parameter(Mandatory = $true)][string]$Exe,
  [int]$TimeoutSec = 60,
  [ValidateSet('Isolated', 'Production')][string]$ProfileMode = 'Isolated',
  [string]$WorkDir = '',
  [switch]$KeepRunning
)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

if (-not (Test-Path -LiteralPath $Exe)) { throw "Candidate EXE not found: $Exe" }
$exeItem = Get-Item -LiteralPath $Exe
$exeHash = (Get-FileHash -LiteralPath $Exe -Algorithm SHA256).Hash.ToLowerInvariant()

if ($WorkDir -eq '') {
  $WorkDir = Join-Path ([System.IO.Path]::GetTempPath()) ("ysa-launch-smoke-" + (Get-Date -Format 'yyyyMMdd-HHmmss'))
}
New-Item -ItemType Directory -Force -Path $WorkDir | Out-Null

Add-Type -Namespace YsaSmoke -Name Win -MemberDefinition @'
[DllImport("user32.dll")] private static extern bool EnumWindows(EnumWindowsProc cb, IntPtr p);
private delegate bool EnumWindowsProc(IntPtr h, IntPtr p);
[DllImport("user32.dll")] private static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
[DllImport("user32.dll")] private static extern bool IsWindowVisible(IntPtr h);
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
      list.Add(sb.ToString() + "|" + IsWindowVisible(h) + "|" + (r.Right - r.Left) + "|" + (r.Bottom - r.Top));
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
      Class   = $parts[0]
      Visible = ($parts[1] -eq 'True')
      Width   = [int]$parts[2]
      Height  = [int]$parts[3]
    }
  }
}

# The Tao event-loop window must never be mistaken for the product window.
# Kept as a single script block so every call site applies the same predicate.
$productWindowFilter = {
  $_.Visible -and
  $_.Class -ne 'Tao Thread Event Target' -and
  $_.Class -ne 'IME' -and
  $_.Class -ne 'MSCTFIME UI' -and
  $_.Class -ne 'BingIMESysMessageWindow' -and
  $_.Class -ne 'GDI+ Hook Window Class' -and
  $_.Width -ge 640 -and $_.Height -ge 360
}

$startupLog = Join-Path $env:LOCALAPPDATA 'com.yutokure.yusokaiaction\logs\startup.log'
$logLengthBefore = if (Test-Path -LiteralPath $startupLog) { (Get-Item -LiteralPath $startupLog).Length } else { 0 }

$psi = New-Object System.Diagnostics.ProcessStartInfo
$psi.FileName = $Exe
$psi.WorkingDirectory = $WorkDir
$psi.UseShellExecute = $false
if ($ProfileMode -eq 'Isolated') {
  $udf = Join-Path $WorkDir 'webview2'
  New-Item -ItemType Directory -Force -Path $udf | Out-Null
  $psi.EnvironmentVariables['WEBVIEW2_USER_DATA_FOLDER'] = $udf
} else {
  $psi.EnvironmentVariables.Remove('WEBVIEW2_USER_DATA_FOLDER') | Out-Null
}

$preWebView = @(Get-Process msedgewebview2 -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Id)
$startedAt = Get-Date
$process = [System.Diagnostics.Process]::Start($psi)
$processId = $process.Id

$sawProductWindow = $false
$sawWebViewChild = $false
$windowDimensions = ''
$taoWindowSeen = $false
$selfExited = $false
$exitCode = $null
$exitAfterSec = $null
$windowVanishedAtSec = $null
$classesSeen = [System.Collections.Generic.List[string]]::new()
$maxWebViewChildren = 0

while (((Get-Date) - $startedAt).TotalSeconds -lt $TimeoutSec) {
  Start-Sleep -Milliseconds 400
  if ($process.HasExited) {
    $selfExited = $true
    $exitCode = $process.ExitCode
    $exitAfterSec = [math]::Round(((Get-Date) - $startedAt).TotalSeconds, 1)
    break
  }
  $windows = Get-AppWindows $processId
  $productWindows = @($windows | Where-Object $productWindowFilter)
  foreach ($w in $windows) {
    $isProduct = @($w | Where-Object $productWindowFilter).Count -gt 0
    $tag = "$($w.Class)|visible=$($w.Visible)|$($w.Width)x$($w.Height)|product=$isProduct"
    if (-not $classesSeen.Contains($tag)) { $classesSeen.Add($tag) }
  }
  if (@($windows | Where-Object { $_.Class -eq 'Tao Thread Event Target' }).Count -gt 0) { $taoWindowSeen = $true }
  if (-not $sawProductWindow) {
    if ($productWindows.Count -gt 0) {
      $sawProductWindow = $true
      $windowDimensions = "$($productWindows[0].Width)x$($productWindows[0].Height)"
    }
  } elseif ($productWindows.Count -eq 0) {
    $windowVanishedAtSec = [math]::Round(((Get-Date) - $startedAt).TotalSeconds, 1)
    break
  }
  $newWebView = @(Get-Process msedgewebview2 -ErrorAction SilentlyContinue | Where-Object { $preWebView -notcontains $_.Id })
  if ($newWebView.Count -gt $maxWebViewChildren) { $maxWebViewChildren = $newWebView.Count }
  if ($newWebView.Count -gt 0) { $sawWebViewChild = $true }
}

$process.Refresh()
$aliveAtEnd = -not $process.HasExited
$finalWindows = if ($aliveAtEnd) { Get-AppWindows $processId } else { @() }
$finalProduct = if ($aliveAtEnd) { @($finalWindows | Where-Object $productWindowFilter) } else { @() }

# S1: the release diagnostics trace is the only trustworthy proof that Tauri
# finished building the app in this process.
$s1 = 'UNVERIFIED'
$traceLines = @()
if (Test-Path -LiteralPath $startupLog) {
  $all = Get-Content -LiteralPath $startupLog -ErrorAction SilentlyContinue
  $traceLines = @($all | Where-Object { $_ -match ("pid=" + $processId + " ") })
  if (@($traceLines | Where-Object { $_ -match 'stage=tauri-build status=ok' }).Count -gt 0) { $s1 = 'PASS' }
  elseif (@($traceLines | Where-Object { $_ -match 'stage=(panic|watchdog)' }).Count -gt 0) { $s1 = 'FAIL' }
  elseif ($traceLines.Count -gt 0) { $s1 = 'PARTIAL' }
}

$s0 = if ($processId -gt 0) { 'PASS' } else { 'FAIL' }
$s2 = if ($sawProductWindow -and $sawWebViewChild -and $windowVanishedAtSec -eq $null) { 'PASS' }
elseif ($sawProductWindow -or $sawWebViewChild) { 'PARTIAL' }
else { 'FAIL' }
$s3 = 'UNVERIFIED'
$s4 = 'UNVERIFIED'
$s5 = if ($selfExited) { 'FAIL' } elseif ($aliveAtEnd -and $finalProduct.Count -gt 0) { 'PASS' } else { 'FAIL' }

if (-not $KeepRunning -and $aliveAtEnd) {
  # Kill(bool) only exists on .NET Core; Windows PowerShell 5.1 needs the fallback.
  try { $process.Kill($true) } catch { try { $process.Kill() } catch { } }
  Start-Sleep -Milliseconds 600
}

$verdict = if ($s0 -eq 'PASS' -and $s1 -eq 'PASS' -and $s2 -eq 'PASS' -and $s5 -eq 'PASS') {
  'SMOKE_RESULT=PARTIAL_S3_S4_UNVERIFIED'
} else {
  'SMOKE_RESULT=FAIL'
}

Write-Output "candidate_exe      = $Exe"
Write-Output "candidate_sha256   = $exeHash"
Write-Output "candidate_bytes    = $($exeItem.Length)"
Write-Output "profile_mode       = $ProfileMode"
Write-Output "workdir            = $WorkDir"
Write-Output "pid                = $processId"
Write-Output "self_exited        = $selfExited"
Write-Output "exit_code          = $exitCode"
Write-Output "exit_after_sec     = $exitAfterSec"
Write-Output "tao_window_seen    = $taoWindowSeen   # observed but never sufficient"
Write-Output "product_window     = $sawProductWindow ($windowDimensions)"
Write-Output "window_vanished_at = $windowVanishedAtSec"
Write-Output "webview2_child     = $sawWebViewChild (max concurrent new msedgewebview2 = $maxWebViewChildren)"
Write-Output "alive_at_end       = $aliveAtEnd"
Write-Output '--- distinct window signatures observed for this pid ---'
if ($classesSeen.Count -eq 0) { Write-Output '(none)' } else { $classesSeen | ForEach-Object { Write-Output $_ } }
Write-Output "startup_log        = $startupLog"
Write-Output "startup_log_bytes  = before=$logLengthBefore after=$(if (Test-Path -LiteralPath $startupLog) { (Get-Item -LiteralPath $startupLog).Length } else { 0 })"
Write-Output "stage_S0_process   = $s0"
Write-Output "stage_S1_tauri     = $s1"
Write-Output "stage_S2_window    = $s2"
Write-Output "stage_S3_frontend  = $s3"
Write-Output "stage_S4_title     = $s4"
Write-Output "stage_S5_stable    = $s5"
if ($traceLines.Count -gt 0) {
  Write-Output '--- startup trace for this pid (tail) ---'
  $traceLines | Select-Object -Last 25 | ForEach-Object { Write-Output $_ }
} else {
  Write-Output '--- startup trace for this pid: none (build predates startup diagnostics, or the trace path is unavailable) ---'
}
Write-Output $verdict
