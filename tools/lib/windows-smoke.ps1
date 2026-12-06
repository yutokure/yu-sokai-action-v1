# Pure decision functions for the Windows launch smoke test.
#
# The launch smoke must not decide "the app works" from a side effect that any
# process could produce. Each stage is judged from its own evidence, and the
# functions here are deliberately free of process, file and window I/O so that
# tools/windows-integrity.tests.ps1 can verify the rules without launching the
# product.
#
# Rules that came out of the v1.1 incident:
#   * a new `msedgewebview2.exe` process is NOT proof that *this* application
#     started WebView2: other applications run WebView2 too. Ownership requires
#     a parent chain up to the candidate PID, and the `--user-data-dir` value is
#     compared with the folder the smoke asked for.
#   * Tao's 16x16 "Tao Thread Event Target" window appears before the product
#     window and must never satisfy a window check.
#   * a minimized window is a normal state. Windows moves minimized windows to
#     (-32000, -32000) with a tiny client rect, so the size check must not be
#     applied to a minimized window.
#   * "the app exited" and "we stopped the app" are different observations, and
#     "we could not observe" is not a reproduction of the failure.
#
# Compatibility: Windows PowerShell 5.1 and PowerShell 7.x.

$script:YsaTaoWindowClasses = @(
  'Tao Thread Event Target',
  'IME',
  'MSCTFIME UI',
  'BingIMESysMessageWindow',
  'GDI+ Hook Window Class'
)

function Get-WindowClassRole {
  <#
    .SYNOPSIS
      'tao' for Tao's event-target window, 'aux' for IME/helper windows,
      'product-candidate' for everything else. Pure.
  #>
  param([Parameter(Mandatory = $false)][string]$Class = '')

  if ($Class -eq 'Tao Thread Event Target') { return 'tao' }
  if ($script:YsaTaoWindowClasses -contains $Class) { return 'aux' }
  return 'product-candidate'
}

function Test-ProductWindow {
  <#
    .SYNOPSIS
      True when a window sample can be the product window. Pure.
    .DESCRIPTION
      A minimized window is accepted without checking its size: Windows
      reports a minimized window at (-32000, -32000) with a tiny rectangle, so
      a size filter would misclassify normal minimization as a missing window.
  #>
  param(
    [Parameter(Mandatory = $false)][string]$Class = '',
    [Parameter(Mandatory = $false)][bool]$Visible = $false,
    [Parameter(Mandatory = $false)][int]$Width = 0,
    [Parameter(Mandatory = $false)][int]$Height = 0,
    [Parameter(Mandatory = $false)][bool]$Minimized = $false,
    [Parameter(Mandatory = $false)][int]$MinimumWidth = 640,
    [Parameter(Mandatory = $false)][int]$MinimumHeight = 360
  )

  if (-not $Visible) { return $false }
  if ((Get-WindowClassRole -Class $Class) -ne 'product-candidate') { return $false }
  if ($Minimized) { return $true }
  return ($Width -ge $MinimumWidth -and $Height -ge $MinimumHeight)
}

function Split-SmokeLogLine {
  <#
    .SYNOPSIS
      Parses one startup.log line. Returns $null when the line is not a trace
      line. Tolerates the pre-diagnostics format (no session=, no v=/build=).
  #>
  param([Parameter(Mandatory = $false)][string]$Line = '')

  if ([string]::IsNullOrWhiteSpace($Line)) { return $null }
  $m = [regex]::Match($Line, '^(?<ts>\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z)\s')
  if (-not $m.Success) { return $null }
  $timestamp = [datetime]::MinValue
  $styles = [Globalization.DateTimeStyles]([int][Globalization.DateTimeStyles]::AssumeUniversal -bor [int][Globalization.DateTimeStyles]::AdjustToUniversal)
  if (-not [datetime]::TryParseExact(
      $m.Groups['ts'].Value,
      'yyyy-MM-ddTHH:mm:ss.fffZ',
      [Globalization.CultureInfo]::InvariantCulture,
      $styles,
      [ref]$timestamp)) {
    return $null
  }
  $session = $null
  $sessionMatch = [regex]::Match($Line, '(?:^|\s)session=(?<session>[0-9a-fA-F]+)')
  if ($sessionMatch.Success) { $session = $sessionMatch.Groups['session'].Value.ToLowerInvariant() }
  $pidMatch = [regex]::Match($Line, '(?:^|\s)pid=(?<pid>\d+)')
  $stageMatch = [regex]::Match($Line, '(?:^|\s)stage=(?<stage>[a-z0-9-]+)')
  $statusMatch = [regex]::Match($Line, '(?:^|\s)status=(?<status>[a-z]+)')
  $detailMatch = [regex]::Match($Line, 'detail="(?<detail>[^"]*)"')
  return [pscustomobject]@{
    Raw       = $Line
    Timestamp = $timestamp
    Session   = $session
    ProcessId = if ($pidMatch.Success) { [int]$pidMatch.Groups['pid'].Value } else { $null }
    Stage     = if ($stageMatch.Success) { $stageMatch.Groups['stage'].Value } else { '' }
    Status    = if ($statusMatch.Success) { $statusMatch.Groups['status'].Value } else { '' }
    Detail    = if ($detailMatch.Success) { $detailMatch.Groups['detail'].Value } else { '' }
  }
}

function Select-SmokeSession {
  <#
    .SYNOPSIS
      Picks the trace session that belongs to one launch. Pure.
    .DESCRIPTION
      A PID alone is not an identity: Windows reuses PIDs. The session is taken
      from the first line that has this PID *and* a timestamp at or after the
      launch instant, and all lines carrying that session become the trace.
      Mode is 'session' when a session id was found, 'legacy' when the binary
      predates session-aware diagnostics, and 'none' when nothing matched.
  #>
  param(
    [Parameter(Mandatory = $false)][string[]]$Lines = @(),
    [Parameter(Mandatory = $true)][int]$ProcessId,
    [Parameter(Mandatory = $true)][datetime]$NotBefore
  )

  $parsed = @()
  foreach ($line in $Lines) {
    $entry = Split-SmokeLogLine -Line $line
    if ($null -ne $entry) { $parsed += $entry }
  }
  $candidates = @($parsed | Where-Object {
      $_.ProcessId -eq $ProcessId -and $_.Timestamp -ge $NotBefore
    } | Sort-Object Timestamp)
  if ($candidates.Count -eq 0) {
    return [pscustomobject]@{ Mode = 'none'; Session = $null; Lines = @(); FirstStage = $null }
  }
  $session = $candidates[0].Session
  if ([string]::IsNullOrEmpty($session)) {
    # Pre-diagnostics build: the PID/timestamp pairing is all the evidence
    # there is, and it is not session-addressable.
    return [pscustomobject]@{
      Mode = 'legacy'; Session = $null; Lines = @($candidates); FirstStage = $candidates[0].Stage
    }
  }
  $sessionLines = @($parsed | Where-Object { $_.Session -eq $session } | Sort-Object Timestamp)
  return [pscustomobject]@{
    Mode = 'session'; Session = $session; Lines = $sessionLines; FirstStage = $candidates[0].Stage
  }
}

function Get-StartupVerdict {
  <#
    .SYNOPSIS
      S1: did Tauri finish building this process? Pure.
    .DESCRIPTION
      PASS      trace for this launch contains stage=tauri-build status=ok
      FAIL      the trace shows a fatal/panic/build error for this launch
      PARTIAL   a trace exists but the build marker is missing
      UNVERIFIED no session-addressable trace (old build, or no log)
  #>
  param([Parameter(Mandatory = $false)][object]$Session = $null)

  if ($null -eq $Session -or $Session.Mode -eq 'none') { return 'UNVERIFIED' }
  if ($Session.Mode -eq 'legacy') {
    # Without a session id, a recycled PID could be mistaken for this launch.
    return 'UNVERIFIED'
  }
  $lines = @($Session.Lines)
  if (@($lines | Where-Object { $_.Stage -eq 'panic' }).Count -gt 0) { return 'FAIL' }
  if (@($lines | Where-Object { $_.Status -eq 'fatal' }).Count -gt 0) { return 'FAIL' }
  if (@($lines | Where-Object { $_.Stage -eq 'tauri-build' -and $_.Status -eq 'ok' }).Count -gt 0) { return 'PASS' }
  if (@($lines | Where-Object { $_.Stage -eq 'tauri-build' -and $_.Status -eq 'error' }).Count -gt 0) { return 'FAIL' }
  return 'PARTIAL'
}

function Select-OwnedWebViewProcess {
  <#
    .SYNOPSIS
      Attributes msedgewebview2 processes to the candidate. Pure.
    .DESCRIPTION
      `Processes` rows need ProcessId, ParentProcessId, CreationDate (DateTime)
      and CommandLine. Ownership = descendant of the candidate PID, created at
      or after the launch instant. When an expected user-data folder is given,
      a descendant only counts as confirmed when its command line names that
      folder; other applications' WebView2 processes are reported separately and
      never counted.
  #>
  param(
    [Parameter(Mandatory = $false)][object[]]$Processes = @(),
    [Parameter(Mandatory = $true)][int]$RootProcessId,
    [Parameter(Mandatory = $false)][System.Nullable[datetime]]$CreatedAfter = $null,
    [Parameter(Mandatory = $false)][string]$ExpectedUserDataDir = ''
  )

  $all = @($Processes | Where-Object { $null -ne $_ })
  $webviews = @($all | Where-Object { $_.Name -eq 'msedgewebview2.exe' })
  $owned = @()
  $frontier = @($RootProcessId)
  for ($depth = 0; $depth -lt 5; $depth++) {
    $next = @()
    foreach ($parent in $frontier) {
      foreach ($row in $webviews) {
        if ([int]$row.ParentProcessId -ne [int]$parent) { continue }
        if (@($owned | Where-Object { $_.ProcessId -eq $row.ProcessId }).Count -gt 0) { continue }
        $owned += $row
        $next += [int]$row.ProcessId
      }
    }
    if ($next.Count -eq 0) { break }
    $frontier = $next
  }
  if ($null -ne $CreatedAfter) {
    $owned = @($owned | Where-Object {
        $null -eq $_.CreationDate -or [datetime]$_.CreationDate -ge $CreatedAfter
      })
  }
  $confirmed = 0
  if ($ExpectedUserDataDir -ne '') {
    $needle = '--user-data-dir="' + $ExpectedUserDataDir
    $confirmed = @($owned | Where-Object {
        $_.CommandLine -and $_.CommandLine.IndexOf($needle, [StringComparison]::OrdinalIgnoreCase) -ge 0
      }).Count
  }
  $ownedIds = @($owned | ForEach-Object { [int]$_.ProcessId })
  $foreign = @($webviews | Where-Object { $ownedIds -notcontains [int]$_.ProcessId })
  return [pscustomobject]@{
    Owned            = $owned
    OwnedCount       = $owned.Count
    ConfirmedCount   = $confirmed
    ExpectedUdfGiven = ($ExpectedUserDataDir -ne '')
    Foreign          = $foreign
    ForeignCount     = $foreign.Count
  }
}

function Get-OwnershipVerdict {
  <#
    .SYNOPSIS
      S2 ownership part: how strong is the WebView2 evidence? Pure.
  #>
  param([Parameter(Mandatory = $false)][object]$Ownership = $null)

  if ($null -eq $Ownership -or $Ownership.OwnedCount -eq 0) { return 'ABSENT' }
  if ($Ownership.ExpectedUdfGiven) {
    if ($Ownership.ConfirmedCount -ge 1) { return 'CONFIRMED' }
    return 'UNCONFIRMED'
  }
  # Without a known user-data folder, the parent chain is the only evidence and
  # is reported as such.
  return 'PARENT-CHAIN-ONLY'
}

function Get-WindowVerdict {
  <#
    .SYNOPSIS
      S2: product window + owned WebView2. Pure.
  #>
  param(
    [Parameter(Mandatory = $false)][bool]$WindowSeen = $false,
    [Parameter(Mandatory = $false)][string]$Ownership = 'ABSENT',
    [Parameter(Mandatory = $false)][bool]$Vanished = $false,
    [Parameter(Mandatory = $false)][bool]$ObservationFailed = $false
  )

  if ($ObservationFailed) { return 'UNVERIFIED' }
  if ($Vanished) { return 'FAIL' }
  $ownershipOk = ($Ownership -eq 'CONFIRMED' -or $Ownership -eq 'PARENT-CHAIN-ONLY')
  if ($WindowSeen -and $ownershipOk) { return 'PASS' }
  if ($WindowSeen -or $Ownership -eq 'CONFIRMED' -or $Ownership -eq 'UNCONFIRMED') { return 'PARTIAL' }
  return 'FAIL'
}

function Get-AppOutcome {
  <#
    .SYNOPSIS
      Classifies how the observation ended. Pure.
    .DESCRIPTION
      RUNNING                 still alive when observation ended
      EXITED_NORMAL           the app closed itself and the exit looks normal
      EXITED_EARLY            it exited before a product window existed, or with a failure code
      STOPPED_BY_SMOKE        the smoke stopped it; this is not an app failure
      OBSERVATION_UNAVAILABLE the smoke could not observe (permissions, API error)
  #>
  param(
    [Parameter(Mandatory = $false)][bool]$SelfExited = $false,
    [Parameter(Mandatory = $false)][System.Nullable[int]]$ExitCode = $null,
    [Parameter(Mandatory = $false)][bool]$WindowSeen = $false,
    [Parameter(Mandatory = $false)][bool]$StoppedBySmoke = $false,
    [Parameter(Mandatory = $false)][bool]$ObservationFailed = $false,
    [Parameter(Mandatory = $false)][bool]$ShutdownLogged = $false
  )

  if ($ObservationFailed) { return 'OBSERVATION_UNAVAILABLE' }
  if ($StoppedBySmoke) { return 'STOPPED_BY_SMOKE' }
  if (-not $SelfExited) { return 'RUNNING' }
  $code = if ($null -eq $ExitCode) { $null } else { [int]$ExitCode }
  if ($WindowSeen -and ($null -eq $code -or $code -eq 0)) { return 'EXITED_NORMAL' }
  if ($WindowSeen -and $ShutdownLogged -and $code -ne 0) { return 'EXITED_NORMAL' }
  return 'EXITED_EARLY'
}

function Get-StabilityVerdict {
  <#
    .SYNOPSIS
      S5: did the app survive observation? Pure.
    .DESCRIPTION
      A normal self-exit after the product window appeared is not a startup
      failure. A smoke-induced stop is an observation that ended early, not a
      product verdict.
  #>
  param(
    [Parameter(Mandatory = $false)][string]$Outcome = 'OBSERVATION_UNAVAILABLE',
    [Parameter(Mandatory = $false)][bool]$WindowAtEnd = $false
  )

  switch ($Outcome) {
    'RUNNING' { if ($WindowAtEnd) { return 'PASS' } else { return 'FAIL' } }
    'EXITED_NORMAL' { return 'PASS' }
    'EXITED_EARLY' { return 'FAIL' }
    'STOPPED_BY_SMOKE' { return 'PARTIAL' }
    default { return 'UNVERIFIED' }
  }
}

function Get-OverallSmokeResult {
  <#
    .SYNOPSIS
      Collapses the stages into the one line the owner reads. Pure.
  #>
  param(
    [Parameter(Mandatory = $false)][string]$S0 = 'UNVERIFIED',
    [Parameter(Mandatory = $false)][string]$S1 = 'UNVERIFIED',
    [Parameter(Mandatory = $false)][string]$S2 = 'UNVERIFIED',
    [Parameter(Mandatory = $false)][string]$S3 = 'UNVERIFIED',
    [Parameter(Mandatory = $false)][string]$S4 = 'UNVERIFIED',
    [Parameter(Mandatory = $false)][string]$S5 = 'UNVERIFIED'
  )

  $stages = @($S0, $S1, $S2, $S3, $S4, $S5)
  if ($stages -contains 'FAIL') { return 'SMOKE_RESULT=FAIL' }
  if ($S5 -eq 'PARTIAL' -or $S2 -eq 'UNVERIFIED' -or $S5 -eq 'UNVERIFIED') {
    return 'SMOKE_RESULT=UNVERIFIED_OBSERVATION'
  }
  if ($S0 -eq 'PASS' -and $S1 -eq 'PASS' -and $S2 -eq 'PASS' -and $S5 -eq 'PASS') {
    if ($S3 -eq 'VERIFIED' -and $S4 -eq 'VERIFIED') { return 'SMOKE_RESULT=PASS' }
    return 'SMOKE_RESULT=PARTIAL_S3_S4_UNVERIFIED'
  }
  return 'SMOKE_RESULT=PARTIAL'
}
