# Measures Windows Integrity state for the v1.1 launch incident (B1).
#
# What this answers, and what it does not:
#   * Mandatory Label of a file / directory (GetNamedSecurityInfoW +
#     SYSTEM_MANDATORY_LABEL_ACE), whether it is inherited or explicit;
#   * Integrity Level of a live process token (GetTokenInformation);
#   * Mark of the Web (Zone.Identifier), recorded separately and never used as
#     a label substitute;
#   * SHA-256 of the exact bytes measured.
#
# It does not read or display the DACL, the owner, or any file content. It never
# changes a label, an ACL, a token, or a process. Everything is read-only.
#
# Usage:
#   pwsh -File tools/windows-integrity-probe.ps1
#   pwsh -File tools/windows-integrity-probe.ps1 -RepoRoot <path> -Json <path>
#   pwsh -File tools/windows-integrity-probe.ps1 -Path <file-or-dir> [-Path ...]
#   pwsh -File tools/windows-integrity-probe.ps1 -ProcessId <pid> [-ProcessId ...]
#
# Exit code: 0 when every requested measurement was produced, 1 when any target
# could not be measured. An "UNKNOWN" label is a measurement failure, not a
# value, and is never reported as Medium or Low.

[CmdletBinding()]
param(
  [string]$RepoRoot = '',
  [string[]]$Path = @(),
  [int[]]$ProcessId = @(),
  [int[]]$AncestorDepth = @(),
  [string]$JsonPath = '',
  [switch]$Quiet
)

$ErrorActionPreference = 'Stop'

. (Join-Path $PSScriptRoot 'lib/windows-integrity.ps1')

if ($RepoRoot -eq '') {
  $RepoRoot = Split-Path -Parent $PSScriptRoot
}

$hashCache = @{}
$failures = 0

function Write-Row([object]$row) {
  if ($Quiet) { return }
  $mask = if ($null -ne $row.LabelMask) { 'mask=0x{0:x}' -f [int]$row.LabelMask } else { 'mask=-' }
  Write-Output ('{0,-10} {1,-10} {2,-10} {3,-10} {4,-13} {5,-11} {6,-9} {7,-8} {8}' -f `
    $row.TargetId, $row.Kind, $row.LabelName,
    $(if ($row.LabelState -eq 'labeled') { $row.LabelSource } else { $row.LabelState }),
    $(if ($row.LabelRid -ne $null) { '0x{0:x4}' -f [int]$row.LabelRid } else { '-' }),
    $mask, $row.ParentName, `
    $(if ($row.Sha256) { $row.Sha256.Substring(0, 12) } else { '-' }), $row.Path)
}

function Add-TargetRow([string]$TargetId, [string]$Kind, [string]$CandidatePath) {
  $report = Get-IntegrityTargetReport -TargetId $TargetId -Kind $Kind -Path $CandidatePath -HashCache $hashCache
  $script:rows += $report
  Write-Row $report
  if ($report.LabelState -eq 'unknown-error') {
    # A label that could not be read must stay visible instead of vanishing.
    $script:labelFailures += [pscustomobject]@{ TargetId = $TargetId; Path = $CandidatePath; Reason = $report.LabelError }
  }
}

$rows = @()
$labelFailures = @()

# ---------------------------------------------------------------------------
# File-system targets
# ---------------------------------------------------------------------------
if ($Path.Count -gt 0) {
  $index = 0
  foreach ($candidate in $Path) {
    $kind = if (Test-Path -LiteralPath $candidate -PathType Container -ErrorAction SilentlyContinue) { 'directory' } else { 'file' }
    Add-TargetRow ("arg{0}" -f $index) $kind $candidate
    $index++
  }
} else {
  # (a) Repository / dist release artifacts, discovered rather than assumed.
  $artifactRoot = Join-Path $RepoRoot 'dist/frp'
  $artifactDirs = @()
  if (Test-Path -LiteralPath $artifactRoot) {
    $artifactDirs = @(Get-ChildItem -LiteralPath $artifactRoot -Directory -Recurse -Depth 2 -ErrorAction SilentlyContinue |
      Where-Object { $_.Name -eq 'windows' })
  }
  $artifactIndex = 0
  foreach ($dir in ($artifactDirs | Sort-Object FullName)) {
    $exes = @(Get-ChildItem -LiteralPath $dir.FullName -File -Filter '*.exe' -ErrorAction SilentlyContinue | Sort-Object Name)
    foreach ($exe in $exes) {
      Add-TargetRow ("a{0}" -f $artifactIndex) 'file' $exe.FullName
      $artifactIndex++
    }
  }

  # (b) Any copy that was moved out of the repository (desktop / downloads).
  $desktop = [Environment]::GetFolderPath('Desktop')
  $moveCandidates = @()
  foreach ($dir in @($desktop, (Join-Path $env:USERPROFILE 'Downloads'))) {
    if ([string]::IsNullOrEmpty($dir) -or -not (Test-Path -LiteralPath $dir)) { continue }
    $moveCandidates += @(Get-ChildItem -LiteralPath $dir -File -Filter '*.exe' -ErrorAction SilentlyContinue |
      Where-Object { $_.Name -match '(?i)(yu[-_ ]?sokai|ソーカイ)' })
  }
  if ($moveCandidates.Count -eq 0) {
    Write-Output "(b) desktop/downloads copy: NOT PRESENT (no Yu-Sokai-Action EXE outside the repository)"
  } else {
    $i = 0
    foreach ($exe in $moveCandidates) {
      Add-TargetRow ("b{0}" -f $i) 'file' $exe.FullName
      $i++
    }
  }

  # (c) Installed v1.0.
  $installed = Join-Path $env:LOCALAPPDATA 'Yuソーカイアクション/yu-sokai-action.exe'
  Add-TargetRow 'c' 'file' $installed

  # (d)(e)(f) Directories involved in the build/launch chain.
  Add-TargetRow 'd' 'directory' $RepoRoot
  Add-TargetRow 'e' 'directory' (Join-Path $RepoRoot 'dist')
  Add-TargetRow 'f' 'directory' (Join-Path $RepoRoot 'dist/frp')
  $official = @($artifactDirs | Sort-Object FullName -Descending | Select-Object -First 1)
  if ($official.Count -gt 0) { Add-TargetRow 'f2' 'directory' $official[0].FullName }
  Add-TargetRow 'x1' 'directory' $env:TEMP
  Add-TargetRow 'x2' 'directory' ([Environment]::GetFolderPath('Desktop'))
  Add-TargetRow 'x3' 'directory' $env:LOCALAPPDATA
  Add-TargetRow 'x4' 'directory' (Join-Path $env:LOCALAPPDATA 'com.yutokure.yusokaiaction')
  Add-TargetRow 'x5' 'directory' (Join-Path $env:APPDATA 'com.yutokure.yusokaiaction')
  Add-TargetRow 'x6' 'directory' (Join-Path $env:LOCALAPPDATA 'Yuソーカイアクション')
  Add-TargetRow 'x7' 'directory' (Join-Path $RepoRoot 'src-tauri/target')
  Add-TargetRow 'x8' 'directory' ([Environment]::GetFolderPath('Desktop'))
  if (Test-Path -LiteralPath $env:USERPROFILE) { Add-TargetRow 'x9' 'directory' $env:USERPROFILE }
  # Build outputs: the cargo target used by build-all.ps1 and the local one.
  if ($env:CARGO_TARGET_DIR) { Add-TargetRow 'x10' 'directory' $env:CARGO_TARGET_DIR }
  Add-TargetRow 'x11' 'directory' (Join-Path $env:USERPROFILE '.cargo-target')
  foreach ($candidateExe in @(
      (Join-Path $env:USERPROFILE '.cargo-target/release/yu-sokai-action.exe'),
      (Join-Path $RepoRoot 'src-tauri/target/release/yu-sokai-action.exe'))) {
    if (Test-Path -LiteralPath $candidateExe) { Add-TargetRow 'x12' 'file' $candidateExe }
  }
}

# ---------------------------------------------------------------------------
# Process targets
# ---------------------------------------------------------------------------
$processRows = @()
function Add-ProcessRow([string]$Label, [int]$TargetPid) {
  $integrity = Get-ProcessTokenIntegrity -ProcessId $TargetPid -Label $Label
  $name = ''
  $started = $null
  try {
    $proc = Get-Process -Id $TargetPid -ErrorAction Stop
    $name = $proc.ProcessName
    $started = $proc.StartTime
  } catch {
    $name = '<exited>'
  }
  $parentPid = Get-ParentProcessId -ProcessId $TargetPid
  $row = [pscustomobject]@{
    Label       = $Label
    ProcessId   = $TargetPid
    Name        = $name
    Started     = $started
    Rid         = $integrity.Rid
    Integrity   = $integrity.Name
    Available   = $integrity.Available
    Error       = $integrity.Error
    ParentPid   = $parentPid
  }
  $script:processRows += $row
  if (-not $Quiet) {
    Write-Output ('proc {0,-12} pid={1,-7} {2,-16} IL={3,-10} parent={4}' -f `
      $row.Label, $row.ProcessId, $row.Name, $row.Integrity, $row.ParentPid)
  }
  if (-not $integrity.Available) { $script:procFailures += $row }
}

$procFailures = @()
foreach ($targetPid in $ProcessId) {
  Add-ProcessRow 'requested' $targetPid
}

if ($ProcessId.Count -eq 0) {
  # (g) The agent runtime process, (h) the shell that started this script.
  Add-ProcessRow 'self' $PID
  $parentPid = Get-ParentProcessId -ProcessId $PID
  $depth = 0
  while ($parentPid -and $depth -lt 6) {
    Add-ProcessRow ("ancestor{0}" -f $depth) ([int]$parentPid)
    $parentPid = Get-ParentProcessId -ProcessId ([int]$parentPid)
    $depth++
  }
}

# ---------------------------------------------------------------------------
# Summary
# ---------------------------------------------------------------------------
if (-not $Quiet) {
  Write-Output ''
  Write-Output '--- summary ---'
  Write-Output ("targets measured: {0}" -f $rows.Count)
  $lowTargets = @($rows | Where-Object { $_.LabelRid -eq 0x1000 })
  $unlabeled = @($rows | Where-Object { $_.LabelState -eq 'unlabeled' })
  Write-Output ("targets at Low: {0}; targets with no mandatory label: {1}" -f $lowTargets.Count, $unlabeled.Count)
  foreach ($row in ($lowTargets | Sort-Object TargetId)) {
    Write-Output ("LOW: {0,-10} inherited={1,-4} {2}" -f $row.TargetId, ($row.LabelSource -eq 'Inherited'), $row.Path)
  }
  foreach ($failure in $labelFailures) {
    Write-Output ("LABEL UNKNOWN: {0} ({1}) -- {2}" -f $failure.TargetId, $failure.Path, $failure.Reason)
  }
  foreach ($failure in $procFailures) {
    Write-Output ("TOKEN UNKNOWN: pid={0} {1} -- {2} (win32={3})" -f $failure.ProcessId, $failure.Name, $failure.Error, $failure.Win32Error)
  }
}

if ($JsonPath -ne '') {
  $payload = [pscustomobject]@{
    measuredUtc = (Get-Date).ToUniversalTime().ToString('o')
    repoRoot    = $RepoRoot
    selfPid     = $PID
    targets     = $rows
    processes   = $processRows
    labelFailures = $labelFailures
    tokenFailures = $procFailures
  }
  $payload | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath $JsonPath -Encoding UTF8
  if (-not $Quiet) { Write-Output ("json written: {0}" -f $JsonPath) }
}

$missing = @($rows | Where-Object { $_.LabelState -eq 'unknown-error' })
if ($missing.Count -gt 0 -or $procFailures.Count -gt 0) { exit 1 }
exit 0
