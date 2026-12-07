# Lightweight tests for the Windows integrity / smoke decision functions.
#
# There is no Pester in this repository, so this is a plain script: it
# dot-sources the libraries, asserts, prints PASS/FAIL per case and exits 1 when
# anything fails. The decision functions are pure, so nothing here launches the
# product, changes a label, or touches user data.
#
# Usage:
#   pwsh -File tools/windows-integrity.tests.ps1
#
# Exit code: 0 all assertions passed, 1 at least one failed.

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'lib/windows-integrity.ps1')
. (Join-Path $PSScriptRoot 'lib/windows-smoke.ps1')

$script:Passed = 0
$script:Failed = 0
$script:Failures = @()

function Assert-Equal {
  param($Expected, $Actual, [Parameter(Mandatory = $true)][string]$Name)
  $expectedText = if ($null -eq $Expected) { '<null>' } else { "$Expected" }
  $actualText = if ($null -eq $Actual) { '<null>' } else { "$Actual" }
  if ($expectedText -ceq $actualText) {
    $script:Passed++
    Write-Host ("PASS  {0}" -f $Name)
  } else {
    $script:Failed++
    $script:Failures += $Name
    Write-Host ("FAIL  {0}  expected='{1}' actual='{2}'" -f $Name, $expectedText, $actualText)
  }
}

function Assert-True {
  param([Parameter(Mandatory = $true)][bool]$Condition, [Parameter(Mandatory = $true)][string]$Name)
  Assert-Equal 'True' $Condition $Name
}

function Assert-False {
  param([Parameter(Mandatory = $true)][bool]$Condition, [Parameter(Mandatory = $true)][string]$Name)
  Assert-Equal 'False' $Condition $Name
}

function Get-ScratchDir {
  # A Low-integrity process (this workspace is Low-labelled) cannot write
  # %TEMP%; fall back to the build directory that the same process can write.
  $temp = Join-Path ([System.IO.Path]::GetTempPath()) ("ysa-ps-tests-" + [guid]::NewGuid().ToString('N').Substring(0, 8))
  try {
    New-Item -ItemType Directory -Force -Path $temp | Out-Null
    if (Test-Path -LiteralPath $temp) { return $temp }
  } catch { }
  $fallback = Join-Path $PSScriptRoot '..\src-tauri\target\test-scratch-ps'
  New-Item -ItemType Directory -Force -Path $fallback | Out-Null
  return (Resolve-Path -LiteralPath $fallback).Path
}

# ---------------------------------------------------------------------------
# A. Integrity classification
# ---------------------------------------------------------------------------
Write-Host ''
Write-Host '=== integrity classification ==='
Assert-Equal 'Low' (ConvertFrom-IntegrityRid -Rid 0x1000) 'rid 0x1000 is Low'
Assert-Equal 'Medium' (ConvertFrom-IntegrityRid -Rid 0x2000) 'rid 0x2000 is Medium'
Assert-Equal 'High' (ConvertFrom-IntegrityRid -Rid 0x3000) 'rid 0x3000 is High'
Assert-Equal 'Unknown' (ConvertFrom-IntegrityRid -Rid 0x1234) 'unclassified rid stays Unknown'
Assert-Equal 'Unknown' (ConvertFrom-IntegrityRid -Rid $null) 'missing rid stays Unknown'
Assert-Equal 'UNKNOWN' (Format-IntegrityLabel -Rid $null) 'unknown label formats as UNKNOWN'
Assert-Equal 'Low (0x1000, S-1-16-4096)' (Format-IntegrityLabel -Rid 0x1000) 'low label formats with rid'

$inherited = ConvertFrom-AceFlags -AceFlags 0x10
Assert-Equal 'Inherited' $inherited.Source 'INHERITED_ACE marks the label inherited'
Assert-True $inherited.Inherited 'inherited flag is true'
$explicit = ConvertFrom-AceFlags -AceFlags 0x02
Assert-Equal 'Explicit' $explicit.Source 'container-inherit-only ACE is explicit on this object'
Assert-True $explicit.ContainerInherit 'container-inherit bit decoded'
Assert-Equal 'Unknown' (ConvertFrom-AceFlags -AceFlags $null).Source 'missing flags stay Unknown'

# ---------------------------------------------------------------------------
# B. Release gate: build environment vs artifact (B5 rules)
# ---------------------------------------------------------------------------
Write-Host ''
Write-Host '=== release gate rules ==='
$buildLow = Get-ReleaseIntegrityFinding -Role 'build-env' -LabelState 'unlabeled' -TokenRid 0x1000
Assert-Equal 'info' $buildLow.Severity 'Low build environment is information, not a blocker'
Assert-Equal 'low-build-environment' $buildLow.Code 'Low build environment keeps its own code'

$artifactLow = Get-ReleaseIntegrityFinding -Role 'artifact' -LabelState 'labeled' -LabelRid 0x1000 -LabelSource 'Inherited' -Path 'dist\x.exe'
Assert-Equal 'blocking' $artifactLow.Severity 'Low artifact blocks distribution'
Assert-Equal 'low-artifact' $artifactLow.Code 'Low artifact has a dedicated code'

$artifactLowExplicit = Get-ReleaseIntegrityFinding -Role 'artifact' -LabelState 'labeled' -LabelRid 0x1000 -LabelSource 'Explicit'
Assert-Equal 'blocking' $artifactLowExplicit.Severity 'explicitly Low artifact also blocks'

$artifactMedium = Get-ReleaseIntegrityFinding -Role 'artifact' -LabelState 'labeled' -LabelRid 0x2000 -LabelSource 'Explicit'
Assert-Equal 'ok' $artifactMedium.Severity 'explicit Medium artifact is fine'
$artifactInheritedMedium = Get-ReleaseIntegrityFinding -Role 'artifact' -LabelState 'labeled' -LabelRid 0x2000 -LabelSource 'Inherited'
Assert-Equal 'warning' $artifactInheritedMedium.Severity 'inherited Medium artifact is recorded as a warning'
$artifactUnlabeled = Get-ReleaseIntegrityFinding -Role 'artifact' -LabelState 'unlabeled'
Assert-Equal 'ok' $artifactUnlabeled.Severity 'unlabelled artifact is treated as Medium, not Low'
$artifactUnknown = Get-ReleaseIntegrityFinding -Role 'artifact' -LabelState 'unknown-error'
Assert-Equal 'warning' $artifactUnknown.Severity 'unreadable label is a warning, never a pass'
$artifactMissing = Get-ReleaseIntegrityFinding -Role 'artifact' -LabelState 'missing'
Assert-Equal 'warning' $artifactMissing.Severity 'missing artifact is never a pass'
$dirInheritedLow = Get-ReleaseIntegrityFinding -Role 'directory' -LabelState 'labeled' -LabelRid 0x1000 -LabelSource 'Inherited'
Assert-Equal 'warning' $dirInheritedLow.Severity 'Low artifact directory warns about inheritance'

$summaryBlocked = Get-IntegrityFindingSummary -Findings @($buildLow, $artifactLow)
Assert-Equal 'blocked' $summaryBlocked.Verdict 'any blocking finding blocks the release gate'
$summaryReady = Get-IntegrityFindingSummary -Findings @($buildLow, $artifactMedium, $artifactUnlabeled)
Assert-Equal 'ready' $summaryReady.Verdict 'info/ok findings are ready'
$summaryConditional = Get-IntegrityFindingSummary -Findings @($artifactInheritedMedium)
Assert-Equal 'conditional' $summaryConditional.Verdict 'a warning makes the result conditional'

# ---------------------------------------------------------------------------
# C. Real measurements (read-only)
# ---------------------------------------------------------------------------
Write-Host ''
Write-Host '=== live measurements ==='
$repoRoot = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
$repoLabel = Get-ObjectIntegrityLabel -Path $repoRoot
Assert-True ($repoLabel.State -in @('labeled', 'unlabeled')) "repository label is measurable (state=$($repoLabel.State))"
$token = Get-ProcessTokenIntegrity -ProcessId $PID -Label 'self'
Assert-True $token.Available "own process token integrity is readable ($($token.Name))"
$missing = Get-ObjectIntegrityLabel -Path (Join-Path ([System.IO.Path]::GetTempPath()) 'definitely-missing-ysa-target')
Assert-Equal 'missing' $missing.State 'a missing path is Missing, not UNKNOWN'

$scratch = Get-ScratchDir
try {
  $plain = Join-Path $scratch 'plain.txt'
  Set-Content -LiteralPath $plain -Value 'x' -Encoding UTF8
  $plainMotw = Get-ObjectMotw -Path $plain
  Assert-False $plainMotw.Present 'a normal file has no Mark of the Web'

  $withMotw = Join-Path $scratch 'marked.txt'
  Set-Content -LiteralPath $withMotw -Value 'x' -Encoding UTF8
  Set-Content -LiteralPath $withMotw -Stream 'Zone.Identifier' -Value "[ZoneTransfer]`r`nZoneId=3" -Encoding UTF8
  $motw = Get-ObjectMotw -Path $withMotw
  Assert-True $motw.Present 'Zone.Identifier is detected as MOTW'
  Assert-Equal 3 $motw.ZoneId 'MOTW zone id is read'
  $motwLabel = Get-ObjectIntegrityLabel -Path $withMotw
  Assert-True ($motwLabel.State -in @('labeled', 'unlabeled')) 'MOTW does not replace the mandatory-label measurement'

  $probeLabel = Get-ObjectIntegrityLabel -Path $scratch
  Assert-True ($probeLabel.State -in @('labeled', 'unlabeled')) "scratch directory label measurable ($($probeLabel.Name))"
} finally {
  Remove-Item -LiteralPath $scratch -Recurse -Force -ErrorAction SilentlyContinue
}

# ---------------------------------------------------------------------------
# D. Startup log / session correlation
# ---------------------------------------------------------------------------
Write-Host ''
Write-Host '=== startup log session correlation ==='
$launch = [datetime]::UtcNow
function Format-TestStamp([int]$offsetSeconds) {
  return $launch.AddSeconds($offsetSeconds).ToString('yyyy-MM-ddTHH:mm:ss.fffZ')
}
$old = (Format-TestStamp -600) + ' session=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa v=1.1.0 build=abc pid=4242 stage=main-entry status=start detail="desktop-gui"'
$mine = (Format-TestStamp -5) + ' session=bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb v=1.1.0 build=abc pid=4242 stage=main-entry status=start detail="desktop-gui"'
$mineBuild = (Format-TestStamp -4) + ' session=bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb v=1.1.0 build=abc pid=4242 stage=tauri-build status=ok detail="ok"'
$legacy = (Format-TestStamp -3) + ' pid=7777 stage=tauri-build status=ok detail="ok"'

$parsed = Split-SmokeLogLine -Line $mineBuild
Assert-Equal 'tauri-build' $parsed.Stage 'new-format log line stage parsed'
Assert-Equal 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb' $parsed.Session 'new-format log line session parsed'
Assert-Equal 4242 $parsed.ProcessId 'new-format log line pid parsed'
Assert-Equal 'ok' $parsed.Status 'new-format log line status parsed'
$legacyParsed = Split-SmokeLogLine -Line $legacy
Assert-Equal $null $legacyParsed.Session 'legacy log line has no session'
Assert-Equal 'tauri-build' $legacyParsed.Stage 'legacy log line stage parsed'
Assert-Equal $null (Split-SmokeLogLine -Line 'not a trace line') 'non-trace line is ignored'

# PID reuse: the same PID from an older session must not be attributed.
$session = Select-SmokeSession -Lines @($old, $mine, $mineBuild) -ProcessId 4242 -NotBefore $launch.AddSeconds(-30)
Assert-Equal 'session' $session.Mode 'session mode when ids exist'
Assert-Equal 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb' $session.Session 'the newer session is selected'
Assert-Equal 2 $session.Lines.Count 'only the selected session lines are returned'
Assert-Equal 'PASS' (Get-StartupVerdict -Session $session) 'build marker gives S1 PASS'
$oldOnly = Select-SmokeSession -Lines @($old) -ProcessId 4242 -NotBefore $launch.AddSeconds(-900)
Assert-Equal 'session' $oldOnly.Mode 'the older session is still readable on its own'
Assert-Equal 'PARTIAL' (Get-StartupVerdict -Session $oldOnly) 'session without the build marker is PARTIAL'
$legacySession = Select-SmokeSession -Lines @($legacy) -ProcessId 7777 -NotBefore $launch.AddSeconds(-30)
Assert-Equal 'legacy' $legacySession.Mode 'old build detected as legacy'
Assert-Equal 'UNVERIFIED' (Get-StartupVerdict -Session $legacySession) 'old build cannot verify S1'
Assert-Equal 'UNVERIFIED' (Get-StartupVerdict -Session (Select-SmokeSession -Lines @() -ProcessId 1 -NotBefore $launch)) 'no trace is UNVERIFIED'
$fatalLine = (Format-TestStamp -2) + ' session=bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb v=1.1.0 build=abc pid=4242 stage=tauri-build status=fatal detail="boom"'
$fatalSession = Select-SmokeSession -Lines @($mine, $fatalLine) -ProcessId 4242 -NotBefore $launch.AddSeconds(-30)
Assert-Equal 'FAIL' (Get-StartupVerdict -Session $fatalSession) 'fatal trace gives S1 FAIL'

# ---------------------------------------------------------------------------
# E. Window classification
# ---------------------------------------------------------------------------
Write-Host ''
Write-Host '=== window classification ==='
Assert-Equal 'tao' (Get-WindowClassRole -Class 'Tao Thread Event Target') 'Tao window is its own role'
Assert-Equal 'aux' (Get-WindowClassRole -Class 'IME') 'IME window is auxiliary'
Assert-Equal 'product-candidate' (Get-WindowClassRole -Class 'Tauri Window') 'Tauri window is a product candidate'
Assert-False (Test-ProductWindow -Class 'Tao Thread Event Target' -Visible $true -Width 16 -Height 16) 'Tao 16x16 is never the product window'
Assert-False (Test-ProductWindow -Class 'Tao Thread Event Target' -Visible $true -Width 1296 -Height 759) 'Tao class is excluded even when large'
Assert-False (Test-ProductWindow -Class 'Tauri Window' -Visible $false -Width 1296 -Height 759) 'hidden window is not accepted'
Assert-False (Test-ProductWindow -Class 'Tauri Window' -Visible $true -Width 320 -Height 200) 'too-small window is not accepted'
Assert-True (Test-ProductWindow -Class 'Tauri Window' -Visible $true -Width 1296 -Height 759) 'visible 1296x759 product window accepted'
Assert-True (Test-ProductWindow -Class 'Tauri Window' -Visible $true -Minimized $true -Width 160 -Height 28) 'minimized window accepted despite its tiny rect'

# ---------------------------------------------------------------------------
# F. WebView2 ownership
# ---------------------------------------------------------------------------
Write-Host ''
Write-Host '=== webview2 ownership ==='
$udf = 'C:\Temp\ysa-smoke\webview2'
$rows = @(
  [pscustomobject]@{ Name = 'msedgewebview2.exe'; ProcessId = 900; ParentProcessId = 500; CreationDate = $launch.AddSeconds(1); CommandLine = 'msedgewebview2.exe --user-data-dir="C:\Temp\ysa-smoke\webview2\EBWebView" --embedded-browser-webview=1' },
  [pscustomobject]@{ Name = 'msedgewebview2.exe'; ProcessId = 901; ParentProcessId = 900; CreationDate = $launch.AddSeconds(2); CommandLine = 'msedgewebview2.exe --type=renderer' },
  [pscustomobject]@{ Name = 'msedgewebview2.exe'; ProcessId = 902; ParentProcessId = 4242; CreationDate = $launch.AddSeconds(2); CommandLine = 'msedgewebview2.exe --user-data-dir="C:\Other\profile"' },
  [pscustomobject]@{ Name = 'msedgewebview2.exe'; ProcessId = 903; ParentProcessId = 111; CreationDate = $launch.AddMinutes(-10); CommandLine = 'msedgewebview2.exe --user-data-dir="C:\Elsewhere"' }
)
$ownership = Select-OwnedWebViewProcess -Processes $rows -RootProcessId 500 -CreatedAfter $launch.AddSeconds(-30) -ExpectedUserDataDir $udf
Assert-Equal 2 $ownership.OwnedCount 'parent chain (depth 2) finds both owned webviews'
Assert-Equal 1 $ownership.ConfirmedCount 'the UDF match confirms exactly one browser process'
Assert-Equal 'CONFIRMED' (Get-OwnershipVerdict -Ownership $ownership) 'ownership is confirmed by UDF'
Assert-Equal 2 $ownership.ForeignCount 'other applications webviews are foreign'

$ownButWrongUdf = Select-OwnedWebViewProcess -Processes @($rows[2]) -RootProcessId 4242 -CreatedAfter $launch.AddSeconds(-30) -ExpectedUserDataDir $udf
Assert-Equal 'UNCONFIRMED' (Get-OwnershipVerdict -Ownership $ownButWrongUdf) 'descendant with the wrong UDF is not confirmed'

$withoutUdf = Select-OwnedWebViewProcess -Processes @($rows[0]) -RootProcessId 500 -CreatedAfter $launch.AddSeconds(-30) -ExpectedUserDataDir ''
Assert-Equal 'PARENT-CHAIN-ONLY' (Get-OwnershipVerdict -Ownership $withoutUdf) 'production profile records parent-chain-only evidence'

# A freshly created process that is NOT a descendant must never count.
$newButForeign = Select-OwnedWebViewProcess -Processes @($rows[3]) -RootProcessId 500 -CreatedAfter $launch.AddMinutes(-30) -ExpectedUserDataDir $udf
Assert-Equal 0 $newButForeign.OwnedCount 'a new but unrelated webview is not owned'

# ---------------------------------------------------------------------------
# G. Stage verdicts and outcome classification
# ---------------------------------------------------------------------------
Write-Host ''
Write-Host '=== stage verdicts ==='
Assert-Equal 'PASS' (Get-WindowVerdict -WindowSeen $true -Ownership 'CONFIRMED') 'window + confirmed webview passes S2'
Assert-Equal 'PARTIAL' (Get-WindowVerdict -WindowSeen $true -Ownership 'ABSENT') 'window without webview is PARTIAL'
Assert-Equal 'PARTIAL' (Get-WindowVerdict -WindowSeen $false -Ownership 'UNCONFIRMED') 'webview with wrong UDF is PARTIAL, not PASS'
Assert-Equal 'FAIL' (Get-WindowVerdict -WindowSeen $false -Ownership 'ABSENT' -Vanished $false) 'no window and no webview fails S2'
Assert-Equal 'FAIL' (Get-WindowVerdict -WindowSeen $true -Ownership 'CONFIRMED' -Vanished $true) 'a window that vanished fails S2'
Assert-Equal 'UNVERIFIED' (Get-WindowVerdict -ObservationFailed $true) 'an observation failure is UNVERIFIED, not FAIL'

Assert-Equal 'RUNNING' (Get-AppOutcome -SelfExited $false -WindowSeen $true) 'alive at end is RUNNING'
Assert-Equal 'EXITED_NORMAL' (Get-AppOutcome -SelfExited $true -ExitCode 0 -WindowSeen $true) 'normal self-exit after a window is not a failure'
Assert-Equal 'EXITED_EARLY' (Get-AppOutcome -SelfExited $true -ExitCode 1 -WindowSeen $false) 'exit before a window is early'
Assert-Equal 'STOPPED_BY_SMOKE' (Get-AppOutcome -SelfExited $false -StoppedBySmoke $true) 'smoke stop is distinct from an app exit'
Assert-Equal 'OBSERVATION_UNAVAILABLE' (Get-AppOutcome -ObservationFailed $true) 'observation failure is its own outcome'

Assert-Equal 'PASS' (Get-StabilityVerdict -Outcome 'RUNNING' -WindowAtEnd $true) 'S5 passes while running with a window'
Assert-Equal 'FAIL' (Get-StabilityVerdict -Outcome 'RUNNING' -WindowAtEnd $false) 'S5 fails when the window went away'
Assert-Equal 'PASS' (Get-StabilityVerdict -Outcome 'EXITED_NORMAL') 'S5 does not fail a normal exit'
Assert-Equal 'FAIL' (Get-StabilityVerdict -Outcome 'EXITED_EARLY') 'S5 fails an early exit'
Assert-Equal 'PARTIAL' (Get-StabilityVerdict -Outcome 'STOPPED_BY_SMOKE') 'S5 records a smoke-induced stop as PARTIAL'
Assert-Equal 'UNVERIFIED' (Get-StabilityVerdict -Outcome 'OBSERVATION_UNAVAILABLE') 'S5 is UNVERIFIED when observation failed'

Assert-Equal 'SMOKE_RESULT=FAIL' (Get-OverallSmokeResult -S0 'PASS' -S1 'PASS' -S2 'FAIL' -S5 'FAIL') 'any FAIL gives FAIL'
Assert-Equal 'SMOKE_RESULT=PARTIAL_S3_S4_UNVERIFIED' (Get-OverallSmokeResult -S0 'PASS' -S1 'PASS' -S2 'PASS' -S5 'PASS') 'product-up run stays PARTIAL while S3/S4 are unverified'
Assert-Equal 'SMOKE_RESULT=UNVERIFIED_OBSERVATION' (Get-OverallSmokeResult -S0 'PASS' -S1 'UNVERIFIED' -S2 'UNVERIFIED' -S5 'UNVERIFIED') 'observation failure is never reported as a product failure'

# ---------------------------------------------------------------------------
# H. Distribution decision: development vs official (RC-06 / P2-03, T23/T24)
# ---------------------------------------------------------------------------
Write-Host ''
Write-Host '=== distribution decision (T23/T24) ==='
$officialUnverified = Get-IntegrityDistributionDecision -Verdict 'unverified' -Applicable $true -Profile 'official' -Platform 'windows'
Assert-False $officialUnverified.Allowed 'T23 official + unverified is not distributable'
Assert-Equal 'unverified' $officialUnverified.Outcome 'T23 official + unverified keeps the unverified outcome'
Assert-True $officialUnverified.Official 'T23 official profile is recorded on the decision'

$developmentUnverified = Get-IntegrityDistributionDecision -Verdict 'unverified' -Applicable $true -Profile 'development' -Platform 'windows'
Assert-True $developmentUnverified.Allowed 'T23 development + unverified is allowed (diagnose only)'
Assert-False $developmentUnverified.Official 'T23 development profile is not official'

$officialBlocked = Get-IntegrityDistributionDecision -Verdict 'blocked' -Applicable $true -Profile 'official' -Platform 'windows'
$developmentBlocked = Get-IntegrityDistributionDecision -Verdict 'blocked' -Applicable $true -Profile 'development' -Platform 'windows'
Assert-False $officialBlocked.Allowed 'T23 blocked is not allowed (official)'
Assert-False $developmentBlocked.Allowed 'T23 blocked is never allowed (development)'
Assert-Equal 'blocked' $officialBlocked.Outcome 'T23 blocked keeps the blocked outcome'

$officialReady = Get-IntegrityDistributionDecision -Verdict 'ready' -Applicable $true -Profile 'official' -Platform 'windows'
Assert-True $officialReady.Allowed 'T23 ready is allowed for official'
Assert-Equal 'ready' $officialReady.Outcome 'T23 ready outcome'

$officialConditional = Get-IntegrityDistributionDecision -Verdict 'conditional' -Applicable $true -Profile 'official' -Platform 'windows'
Assert-True $officialConditional.Allowed 'T23 conditional is allowed for official'
Assert-Equal 'conditional' $officialConditional.Outcome 'T23 conditional outcome'
Assert-True $officialConditional.Warning 'T23 conditional is recorded as a warning'

$officialNotApplicable = Get-IntegrityDistributionDecision -Verdict 'not-applicable' -Applicable $false -Profile 'official' -Platform 'windows'
Assert-True $officialNotApplicable.Allowed 'T23 not-applicable is allowed even for official'
Assert-Equal 'not-applicable' $officialNotApplicable.Outcome 'T23 not-applicable outcome'

$androidOfficial = Get-IntegrityDistributionDecision -Verdict 'unverified' -Applicable $false -Profile 'official' -Platform 'android'
Assert-True $androidOfficial.Allowed 'T24 Android (not-applicable) is not rejected by the Windows gate'
Assert-False $androidOfficial.Applicable 'T24 Android is recorded as not applicable'
$windowsOfficial = Get-IntegrityDistributionDecision -Verdict 'unverified' -Applicable $true -Profile 'official' -Platform 'windows'
Assert-False $windowsOfficial.Allowed 'T24 Windows + unverified is rejected for official'

# ---------------------------------------------------------------------------
# I. Summary: unverified is distinct from a measured conditional warning
# ---------------------------------------------------------------------------
Write-Host ''
Write-Host '=== unverified vs conditional summary ==='
$labelUnknown = Get-ReleaseIntegrityFinding -Role 'artifact' -LabelState 'unknown-error'
$targetMissing = Get-ReleaseIntegrityFinding -Role 'artifact' -LabelState 'missing'
$measurementUnavailable = [pscustomobject]@{ Severity = 'warning'; Code = 'integrity-unavailable'; Detail = 'measurement unavailable' }
$summaryLabelUnknown = Get-IntegrityFindingSummary -Findings @($labelUnknown)
$summaryTargetMissing = Get-IntegrityFindingSummary -Findings @($targetMissing)
$summaryUnavailable = Get-IntegrityFindingSummary -Findings @($measurementUnavailable)
Assert-Equal 'unverified' $summaryLabelUnknown.Verdict 'summary: unknown label is unverified'
Assert-Equal 'unverified' $summaryTargetMissing.Verdict 'summary: missing target is unverified'
Assert-Equal 'unverified' $summaryUnavailable.Verdict 'summary: unavailable measurement is unverified'
Assert-Equal 'unverified' (Get-IntegrityFindingSummary -Findings @($artifactInheritedMedium, $labelUnknown)).Verdict 'summary: unverified wins over conditional'
Assert-Equal 'blocked' (Get-IntegrityFindingSummary -Findings @($labelUnknown, $artifactLow)).Verdict 'summary: blocking still wins over unverified'
$summaryInheritedMedium = Get-IntegrityFindingSummary -Findings @($artifactInheritedMedium)
Assert-Equal 'conditional' $summaryInheritedMedium.Verdict 'summary: measured inherited Medium warning stays conditional'
Assert-Equal 0 $summaryInheritedMedium.UnverifiedCount 'summary: inherited Medium has no unverified finding'

Write-Host ''
if ($script:Failed -gt 0) {
  Write-Host ("FAILED: {0} passed, {1} failed" -f $script:Passed, $script:Failed) -ForegroundColor Red
  Write-Host ("failing cases: " + ($script:Failures -join ', '))
  exit 1
}
Write-Host ("PASSED: {0} assertions" -f $script:Passed) -ForegroundColor Green
exit 0
