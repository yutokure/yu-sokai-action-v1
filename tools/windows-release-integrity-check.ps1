# Release-distribution integrity check for an existing candidate directory.
#
# Answers one question: may these exact bytes be handed to a normal user?
#
# The 2026-12 launch failure was not a WebView2 defect. The workspace root
# carried an explicit Low mandatory label, artifacts copied below it inherited
# that label, and Windows starts a Low-labelled image at Low integrity even when
# the launching shell is Medium. A Low process cannot write an unlabelled
# (effectively Medium) profile directory, so WebView2 could not create its user
# data folder and no window appeared.
#
# Therefore this script fails when an artifact carries a Low label, explicit or
# inherited. It records the build environment's own integrity separately from
# the artifact labels, because a Low build environment is allowed — only a Low
# *artifact* is not distributable.
#
# Read-only: it never changes a label, an ACL, a token, or user data, and it
# never elevates.
#
# Usage:
#   pwsh -File tools/windows-release-integrity-check.ps1
#   pwsh -File tools/windows-release-integrity-check.ps1 -ArtifactDir dist\frp\v1.1.0\<sha>\windows
#   pwsh -File tools/windows-release-integrity-check.ps1 -Json .\reports\integrity.json
#
# Exit code: 0 = distribution allowed (ready/conditional), 1 = blocked (not
# distributable), 2 = unverified (measurement impossible / verification not
# performed) or the check could not run (no artifacts found). An unverified
# official determination is never reported as exit 0.

[CmdletBinding()]
param(
  [string]$ArtifactDir = '',
  [string]$RepoRoot = '',
  [string]$JsonPath = ''
)

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'lib/windows-integrity.ps1')

if ($RepoRoot -eq '') { $RepoRoot = Split-Path -Parent $PSScriptRoot }

if ($ArtifactDir -eq '') {
  $candidates = @(Get-ChildItem -LiteralPath (Join-Path $RepoRoot 'dist/frp') -Directory -ErrorAction SilentlyContinue |
    ForEach-Object {
      Get-ChildItem -LiteralPath $_.FullName -Directory -ErrorAction SilentlyContinue
    } |
    ForEach-Object {
      $windows = Join-Path $_.FullName 'windows'
      if (Test-Path -LiteralPath $windows -PathType Container) {
        Get-Item -LiteralPath $windows
      }
    } | Sort-Object LastWriteTimeUtc -Descending)
  if ($candidates.Count -eq 0) {
    Write-Output 'No candidate artifact directory found under dist/frp.'
    exit 2
  }
  $ArtifactDir = $candidates[0].FullName
}
if (-not (Test-Path -LiteralPath $ArtifactDir -PathType Container)) {
  Write-Output "Artifact directory not found: $ArtifactDir"
  exit 2
}

$artifacts = @(Get-ChildItem -LiteralPath $ArtifactDir -File -Filter '*.exe' -ErrorAction SilentlyContinue | Sort-Object Name)
if ($artifacts.Count -eq 0) {
  Write-Output "No .exe artifacts in $ArtifactDir"
  exit 2
}

$token = Get-ProcessTokenIntegrity -ProcessId $PID -Label 'release-check'
$dirLabel = Get-ObjectIntegrityLabel -Path $ArtifactDir
$parentLabel = Get-ParentIntegrityLabel -Path $ArtifactDir

$findings = @()
$findings += Get-ReleaseIntegrityFinding -Role 'build-env' -LabelState 'labeled' -TokenRid $(if ($token.Available) { $token.Rid } else { $null })
$findings += Get-ReleaseIntegrityFinding -Role 'directory' -LabelState $dirLabel.State -LabelRid $dirLabel.Rid -LabelSource $dirLabel.Source -Path $ArtifactDir

$rows = @()
foreach ($artifact in $artifacts) {
  $label = Get-ObjectIntegrityLabel -Path $artifact.FullName
  $motw = Get-ObjectMotw -Path $artifact.FullName
  $hash = (Get-FileHash -LiteralPath $artifact.FullName -Algorithm SHA256).Hash.ToLowerInvariant()
  $rows += [pscustomobject]@{
    Name        = $artifact.Name
    Bytes       = $artifact.Length
    Sha256      = $hash
    Label       = $label.Name
    LabelState  = $label.State
    LabelSource = $label.Source
    LabelMask   = $label.Mask
    Motw        = $motw.Present
    MotwZoneId  = $motw.ZoneId
  }
  $findings += Get-ReleaseIntegrityFinding -Role 'artifact' -LabelState $label.State -LabelRid $label.Rid -LabelSource $label.Source -Path $artifact.FullName
}

$summary = Get-IntegrityFindingSummary -Findings $findings
$decision = Get-IntegrityDistributionDecision -Verdict $summary.Verdict -Applicable $true -Profile 'official' -Platform 'windows'

Write-Output "artifact_dir          = $ArtifactDir"
Write-Output "artifact_dir_label    = $($dirLabel.Name) (state=$($dirLabel.State) source=$($dirLabel.Source) mask=$($dirLabel.Mask))"
Write-Output "parent_dir_label      = $($parentLabel.Name) ($($parentLabel.Path))"
Write-Output "build_env_integrity   = $($token.Name) (pid=$PID, readable=$($token.Available))"
Write-Output '--- artifacts (hash and mandatory label recorded separately) ---'
foreach ($row in $rows) {
  Write-Output ("{0}`n  sha256={1}`n  label={2} state={3} source={4} mask={5} motw={6} zone={7}" -f `
      $row.Name, $row.Sha256, $row.Label, $row.LabelState, $row.LabelSource, $row.LabelMask, $row.Motw, $row.MotwZoneId)
}
Write-Output '--- findings ---'
if ($findings.Count -eq 0) {
  Write-Output '(none)'
} else {
  foreach ($finding in $findings) { Write-Output ("[{0}] {1}: {2}" -f $finding.Severity, $finding.Code, $finding.Detail) }
}
Write-Output "integrity_verdict     = $($summary.Verdict)"
Write-Output "distribution_allowed  = $($decision.Allowed)"
Write-Output "distribution_outcome  = $($decision.Outcome)"
Write-Output "distribution_reason   = $($decision.Reason)"
Write-Output "blocking_count        = $($summary.BlockingCount)"
Write-Output "warning_count         = $($summary.WarningCount)"
Write-Output "unverified_count      = $($summary.UnverifiedCount)"

if ($decision.Outcome -eq 'blocked') {
  Write-Output ''
  Write-Output '配布判定: 正式配布不可（Low ラベルを検出）。'
  Write-Output '対処（このスクリプトは自動実行しません）:'
  Write-Output '  1. 成果物をラベルのないワークスペース（リポジトリ外のコピー等）でビルドし直す。'
  Write-Output '  2. ラベルの確認: icacls は Integrity Label を表示しないため、本スクリプトの label 行を使う。'
  Write-Output '  3. ラベル変更はサンドボックス境界の変更に当たるため、オーナーの明示判断なしに行わない。'
  Write-Output '  4. 通常ユーザー環境での起動確認: 単体EXEをダウンロード/デスクトップへコピーして起動し、'
  Write-Output '     startup.log に stage=tauri-build status=ok が記録されることを確認する。'
} elseif (-not $decision.Allowed) {
  Write-Output ''
  Write-Output '配布判定: 正式配布不可（Integrity を測定できませんでした）。'
  Write-Output '対処（このスクリプトは自動実行しません）:'
  Write-Output '  1. Windows / PowerShell 7 で Mandatory Label を測定できることを確認する。'
  Write-Output '  2. -ArtifactDir で成果物ディレクトリを明示し、-Json で測定結果を保存する。'
  Write-Output '  3. 測定不能のまま正式配布しない。ラベル変更はオーナーの明示判断なしに行わない。'
}

if ($JsonPath -ne '') {
  $payload = [pscustomobject]@{
    measuredUtc     = (Get-Date).ToUniversalTime().ToString('o')
    artifactDir     = $ArtifactDir
    artifactDirLabel = [pscustomobject]@{ name = $dirLabel.Name; state = $dirLabel.State; source = $dirLabel.Source; mask = $dirLabel.Mask }
    parentDirLabel  = [pscustomobject]@{ name = $parentLabel.Name; path = $parentLabel.Path }
    buildEnvironment = [pscustomobject]@{ processIntegrity = $token.Name; pid = $PID; readable = $token.Available }
    artifacts       = $rows
    findings        = @($findings | ForEach-Object { [pscustomobject]@{ severity = $_.Severity; code = $_.Code; detail = $_.Detail } })
    verdict         = $summary.Verdict
    applicable      = $true
    distribution    = [pscustomobject]@{ allowed = $decision.Allowed; outcome = $decision.Outcome; reason = $decision.Reason }
  }
  $payload | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath $JsonPath -Encoding UTF8
  Write-Output "json_written          = $JsonPath"
}

if ($decision.Outcome -eq 'blocked') { exit 1 }
if (-not $decision.Allowed) { exit 2 }
exit 0
