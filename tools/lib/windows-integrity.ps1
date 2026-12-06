# Windows integrity / mandatory-label measurement helpers.
#
# Why this exists: the v1.1 Windows launch incident left one unmeasured
# hypothesis — that a *Low* mandatory label (either on the artifact, inherited
# from its parent directory, or on the process token) prevents the app from
# writing the WebView2 user-data folder or the save directory, and the app then
# exits or hangs with no window.
#
# The mandatory label is NOT the same thing as:
#   * the file owner                      (Get-Acl .Owner)
#   * the discretionary ACL               (Get-Acl .Access)
#   * Mark of the Web                     (Zone.Identifier alternate data stream)
#   * the process token's *identity*      (which user the process runs as)
# Each is measured separately here and never collapsed into one "permissions"
# verdict.
#
# This file is a library only: dot-source it. It performs no measurement and
# writes nothing until a caller invokes one of the functions. Everything that
# can be decided without touching Windows is a pure function so that
# tools/windows-integrity.tests.ps1 can verify the classification rules.
#
# Release gate: the summary verdict is one of
#   ready        measured, nothing blocks distribution
#   conditional  measured, a non-blocking warning is recorded
#   unverified   no usable measurement was taken (label unknown, target
#                missing, or integrity measurement unavailable)
#   blocked      a Low artifact label (explicit or inherited) is present
# Get-IntegrityDistributionDecision maps that verdict, the platform
# applicability and the profile (development vs official Windows distribution)
# to Allowed/Outcome. build-all.ps1,
# tools/windows-release-integrity-check.ps1 and the tests share this single
# rule set: an official Windows distribution requires a confirmed measurement,
# while a development build only warns and diagnoses.
#
# Compatibility: Windows PowerShell 5.1 and PowerShell 7.x. No ternary,
# no null-coalescing, no classes in the public surface.

# The P/Invoke surface is only needed when a measurement runs. Dot-sourcing
# this library on a non-Windows host (for the pure distribution decision used by
# Android builds) must not fail because of a Win32 Add-Type.
$script:YsaIntegrityOnWindows = (($env:OS -eq 'Windows_NT') -or ($IsWindows -eq $true))
if (-not ('YsaIntegrity.Native' -as [type]) -and $script:YsaIntegrityOnWindows) {
  Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;

namespace YsaIntegrity
{
    public sealed class LabelResult
    {
        public bool Available;
        // True when the security API answered at all. A SACL without a
        // mandatory-label ACE is a MEASURED absence, not a read failure.
        public bool Measured;
        public bool HasSacl;
        public int Rid = -1;
        public int AceFlags = -1;
        public int AceCount = -1;
        public int Mask = -1;
        public int Win32Error = 0;
        public string Error = null;
    }

    public sealed class TokenResult
    {
        public bool Available;
        public int Rid = -1;
        public int Win32Error = 0;
        public string Error = null;
    }

    public static class Native
    {
        public const uint PROCESS_QUERY_LIMITED_INFORMATION = 0x1000;
        public const uint TOKEN_QUERY = 0x0008;
        public const int TokenIntegrityLevel = 25;
        public const int SE_FILE_OBJECT = 1;
        public const uint LABEL_SECURITY_INFORMATION = 0x00000010;
        public const byte SYSTEM_MANDATORY_LABEL_ACE_TYPE = 0x11;

        [DllImport("kernel32.dll", SetLastError = true)]
        public static extern IntPtr OpenProcess(uint dwDesiredAccess, bool bInheritHandle, int dwProcessId);

        [DllImport("kernel32.dll", SetLastError = true)]
        public static extern bool CloseHandle(IntPtr hObject);

        [DllImport("advapi32.dll", SetLastError = true)]
        public static extern bool OpenProcessToken(IntPtr ProcessHandle, uint DesiredAccess, out IntPtr TokenHandle);

        [DllImport("advapi32.dll", SetLastError = true)]
        public static extern bool GetTokenInformation(IntPtr TokenHandle, int TokenInformationClass,
            IntPtr TokenInformation, int TokenInformationLength, out int ReturnLength);

        [DllImport("advapi32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
        public static extern uint GetNamedSecurityInfoW(string pObjectName, int ObjectType, uint SecurityInfo,
            out IntPtr ppsidOwner, out IntPtr ppsidGroup, out IntPtr ppDacl, out IntPtr ppSacl,
            out IntPtr ppSecurityDescriptor);

        [DllImport("advapi32.dll", SetLastError = true)]
        public static extern bool GetAce(IntPtr pAcl, uint dwAceIndex, out IntPtr pAce);

        [DllImport("advapi32.dll")]
        public static extern IntPtr GetSidSubAuthority(IntPtr pSid, uint nSubAuthority);

        [DllImport("advapi32.dll")]
        public static extern IntPtr GetSidSubAuthorityCount(IntPtr pSid);

        [DllImport("kernel32.dll")]
        public static extern IntPtr LocalFree(IntPtr hMem);

        private static int LastSubAuthority(IntPtr sid)
        {
            if (sid == IntPtr.Zero) { return -1; }
            IntPtr countPtr = GetSidSubAuthorityCount(sid);
            if (countPtr == IntPtr.Zero) { return -1; }
            byte count = Marshal.ReadByte(countPtr);
            if (count == 0) { return -1; }
            IntPtr ridPtr = GetSidSubAuthority(sid, (uint)(count - 1));
            if (ridPtr == IntPtr.Zero) { return -1; }
            return Marshal.ReadInt32(ridPtr);
        }

        public static TokenResult GetProcessTokenLabel(int pid)
        {
            TokenResult result = new TokenResult();
            IntPtr process = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid);
            if (process == IntPtr.Zero)
            {
                result.Win32Error = Marshal.GetLastWin32Error();
                result.Error = "OpenProcess";
                return result;
            }
            IntPtr token = IntPtr.Zero;
            try
            {
                if (!OpenProcessToken(process, TOKEN_QUERY, out token))
                {
                    result.Win32Error = Marshal.GetLastWin32Error();
                    result.Error = "OpenProcessToken";
                    return result;
                }
                int length = 0;
                GetTokenInformation(token, TokenIntegrityLevel, IntPtr.Zero, 0, out length);
                int lengthError = Marshal.GetLastWin32Error();
                if (length <= 0)
                {
                    result.Win32Error = lengthError;
                    result.Error = "GetTokenInformation(size)";
                    return result;
                }
                IntPtr buffer = Marshal.AllocHGlobal(length);
                try
                {
                    int written = 0;
                    // TOKEN_MANDATORY_LABEL { SID_AND_ATTRIBUTES Label } -> the SID is the first pointer.
                    if (!GetTokenInformation(token, TokenIntegrityLevel, buffer, length, out written))
                    {
                        result.Win32Error = Marshal.GetLastWin32Error();
                        result.Error = "GetTokenInformation(data)";
                        return result;
                    }
                    IntPtr sid = Marshal.ReadIntPtr(buffer);
                    int rid = LastSubAuthority(sid);
                    if (rid < 0)
                    {
                        result.Error = "unreadable SID";
                        return result;
                    }
                    result.Available = true;
                    result.Rid = rid;
                    return result;
                }
                finally
                {
                    Marshal.FreeHGlobal(buffer);
                }
            }
            finally
            {
                if (token != IntPtr.Zero) { CloseHandle(token); }
                CloseHandle(process);
            }
        }

        public static LabelResult GetObjectLabel(string path)
        {
            LabelResult result = new LabelResult();
            IntPtr owner;
            IntPtr group;
            IntPtr dacl;
            IntPtr sacl;
            IntPtr descriptor;
            uint rc = GetNamedSecurityInfoW(path, SE_FILE_OBJECT, LABEL_SECURITY_INFORMATION,
                out owner, out group, out dacl, out sacl, out descriptor);
            result.Win32Error = (int)rc;
            if (rc != 0)
            {
                result.Error = "GetNamedSecurityInfoW";
                return result;
            }
            try
            {
                if (sacl == IntPtr.Zero)
                {
                    result.Measured = true;
                    result.HasSacl = false;
                    result.Error = "no SACL (no mandatory label)";
                    return result;
                }
                // ACL header: Revision(1) Sbz1(1) AclSize(2) AceCount(2) Sbz2(2)
                int aceCount = Marshal.ReadInt16(sacl, 4);
                result.AceCount = aceCount;
                result.HasSacl = true;
                for (uint i = 0; i < (uint)aceCount; i++)
                {
                    IntPtr ace;
                    if (!GetAce(sacl, i, out ace)) { continue; }
                    byte aceType = Marshal.ReadByte(ace, 0);
                    if (aceType != SYSTEM_MANDATORY_LABEL_ACE_TYPE) { continue; }
                    byte aceFlags = Marshal.ReadByte(ace, 1);
                    int mask = Marshal.ReadInt32(ace, 4);
                    // SYSTEM_MANDATORY_LABEL_ACE { ACE_HEADER(4) ACCESS_MASK(4) SidStart }
                    IntPtr sid = new IntPtr(ace.ToInt64() + 8);
                    int rid = LastSubAuthority(sid);
                    if (rid < 0)
                    {
                        result.Error = "unreadable mandatory label SID";
                        return result;
                    }
                    result.Available = true;
                    result.Measured = true;
                    result.Rid = rid;
                    result.AceFlags = aceFlags;
                    result.Mask = mask;
                    return result;
                }
                result.Measured = true;
                result.Error = "no SYSTEM_MANDATORY_LABEL_ACE";
                return result;
            }
            finally
            {
                LocalFree(descriptor);
            }
        }
    }
}
'@
}

# ACE flags (winnt.h). INHERITED_ACE is the bit that proves the label came from
# an ancestor rather than the object itself.
$script:YsaAceInherited = 0x10
$script:YsaAceContainerInherit = 0x02
$script:YsaAceObjectInherit = 0x01
$script:YsaAceInheritOnly = 0x08

function ConvertFrom-IntegrityRid {
  <#
    .SYNOPSIS
      Maps a mandatory-label RID to the Windows name. Pure; no Windows call.
    .DESCRIPTION
      Returns 'Unknown' for RIDs this script does not classify, so a missing or
      surprising measurement is never silently reported as Medium.
  #>
  param([Parameter(Mandatory = $false)][System.Nullable[int]]$Rid)

  if ($null -eq $Rid -or $Rid -lt 0) { return 'Unknown' }
  switch ([int]$Rid) {
    0x0000 { return 'Untrusted' }
    0x1000 { return 'Low' }
    0x2000 { return 'Medium' }
    0x3000 { return 'High' }
    0x4000 { return 'System' }
    0x5000 { return 'ProtectedProcess' }
    default { return 'Unknown' }
  }
}

function Format-IntegrityLabel {
  <#
    .SYNOPSIS
      'Low (0x1000, S-1-16-4096)' style single-line label for reports.
  #>
  param([Parameter(Mandatory = $false)][System.Nullable[int]]$Rid)

  if ($null -eq $Rid -or $Rid -lt 0) { return 'UNKNOWN' }
  $name = ConvertFrom-IntegrityRid -Rid $Rid
  return ('{0} (0x{1:x4}, S-1-16-{1})' -f $name, [int]$Rid)
}

function ConvertFrom-AceFlags {
  <#
    .SYNOPSIS
      Decodes a mandatory-label ACE's flag byte. Pure.
    .DESCRIPTION
      Inheritance is reported as 'Inherited', 'Explicit' or 'Unknown'. A
      container-inherit-only ACE is still "explicit on this object"; the raw
      flags are returned separately so the caller does not have to guess.
  #>
  param([Parameter(Mandatory = $false)][System.Nullable[int]]$AceFlags)

  $result = [pscustomobject]@{
    Source            = 'Unknown'
    Inherited         = $null
    ContainerInherit  = $false
    ObjectInherit     = $false
    InheritOnly       = $false
    RawFlags          = $null
  }
  if ($null -eq $AceFlags -or $AceFlags -lt 0) { return $result }
  $flags = [int]$AceFlags
  $result.RawFlags = $flags
  $inherited = (($flags -band $script:YsaAceInherited) -ne 0)
  $result.Inherited = $inherited
  $result.Source = if ($inherited) { 'Inherited' } else { 'Explicit' }
  $result.ContainerInherit = (($flags -band $script:YsaAceContainerInherit) -ne 0)
  $result.ObjectInherit = (($flags -band $script:YsaAceObjectInherit) -ne 0)
  $result.InheritOnly = (($flags -band $script:YsaAceInheritOnly) -ne 0)
  return $result
}

function Get-ProcessTokenIntegrity {
  <#
    .SYNOPSIS
      Reads the Integrity Level RID from a live process token.
    .DESCRIPTION
      Uses GetTokenInformation(TokenIntegrityLevel). Returns an object with
      Available=$false and a reason instead of guessing when the token cannot
      be opened (another user, protected process, exited process).
  #>
  param(
    [Parameter(Mandatory = $true)][int]$ProcessId,
    [Parameter(Mandatory = $false)][string]$Label = ''
  )

  if ($ProcessId -le 0) {
    return [pscustomobject]@{
      Label = $Label; ProcessId = $ProcessId; Available = $false
      Rid = $null; Name = 'Unknown'; Error = 'invalid-pid'; Win32Error = $null
    }
  }
  $raw = [YsaIntegrity.Native]::GetProcessTokenLabel($ProcessId)
  $rid = $null
  if ($raw.Available) { $rid = [int]$raw.Rid }
  return [pscustomobject]@{
    Label      = $Label
    ProcessId  = $ProcessId
    Available  = [bool]$raw.Available
    Rid        = $rid
    Name       = (ConvertFrom-IntegrityRid -Rid $rid)
    Error      = $raw.Error
    Win32Error = if ($raw.Available) { $null } else { $raw.Win32Error }
  }
}

function Get-ObjectIntegrityLabel {
  <#
    .SYNOPSIS
      Reads the Mandatory Label of a file or directory.
    .DESCRIPTION
      GetNamedSecurityInfoW(LABEL_SECURITY_INFORMATION) + the
      SYSTEM_MANDATORY_LABEL_ACE. Reports the object's own label and whether
      the ACE is inherited, so "Low because of the artifact" and "Low because
      of an ancestor directory" stay distinguishable.

      State is one of:
        labeled       a mandatory label ACE exists (Rid/Name/Mask/Source valid)
        unlabeled     the API answered and there is no mandatory label; such an
                      object is treated as Medium by the mandatory policy
        missing       the path does not exist
        unknown-error the label could not be read; Rid is $null, Name 'Unknown'
      'unlabeled' must never be reported as Low, and 'unknown-error' must never
      be reported as either Low or Medium.
  #>
  param([Parameter(Mandatory = $true)][string]$Path)

  $exists = Test-Path -LiteralPath $Path -ErrorAction SilentlyContinue
  if (-not $exists) {
    return [pscustomobject]@{
      Path = $Path; Exists = $false; Available = $false; State = 'missing'
      Rid = $null; Name = 'None'; Source = 'Unknown'; Inherited = $null
      AceFlags = $null; Mask = $null; Error = 'not-found'; Win32Error = $null
    }
  }
  $raw = [YsaIntegrity.Native]::GetObjectLabel($Path)
  if ($raw.Available) {
    $flags = ConvertFrom-AceFlags -AceFlags $raw.AceFlags
    return [pscustomobject]@{
      Path       = $Path
      Exists     = $true
      Available  = $true
      State      = 'labeled'
      Rid        = [int]$raw.Rid
      Name       = (ConvertFrom-IntegrityRid -Rid ([int]$raw.Rid))
      Source     = $flags.Source
      Inherited  = $flags.Inherited
      AceFlags   = $flags.RawFlags
      Mask       = [int]$raw.Mask
      AceCount   = $raw.AceCount
      Error      = $null
      Win32Error = $null
    }
  }
  if ($raw.Measured) {
    return [pscustomobject]@{
      Path = $Path; Exists = $true; Available = $false; State = 'unlabeled'
      Rid = $null; Name = 'None'; Source = 'None'; Inherited = $null
      AceFlags = $null; Mask = $null; AceCount = $raw.AceCount
      Error = $raw.Error; Win32Error = $null
    }
  }
  return [pscustomobject]@{
    Path = $Path; Exists = $true; Available = $false; State = 'unknown-error'
    Rid = $null; Name = 'Unknown'; Source = 'Unknown'; Inherited = $null
    AceFlags = $null; Mask = $null; AceCount = $raw.AceCount
    Error = $raw.Error; Win32Error = $raw.Win32Error
  }
}

function Get-ParentIntegrityLabel {
  <#
    .SYNOPSIS
      Mandatory label of the nearest existing ancestor directory.
  #>
  param([Parameter(Mandatory = $true)][string]$Path)

  $current = $Path
  if (-not (Test-Path -LiteralPath $current -PathType Container -ErrorAction SilentlyContinue)) {
    $current = Split-Path -Parent $Path
  }
  for ($i = 0; $i -lt 8; $i++) {
    if ([string]::IsNullOrEmpty($current)) { break }
    if (Test-Path -LiteralPath $current -PathType Container -ErrorAction SilentlyContinue) {
      return (Get-ObjectIntegrityLabel -Path $current)
    }
    $next = Split-Path -Parent $current
    if ($next -eq $current) { break }
    $current = $next
  }
  return [pscustomobject]@{
    Path = ''; Exists = $false; Available = $false; Rid = $null; Name = 'Unknown'
    Source = 'Unknown'; Inherited = $null; Error = 'no-ancestor'; Win32Error = $null
  }
}

function Get-ObjectMotw {
  <#
    .SYNOPSIS
      Mark-of-the-Web (Zone.Identifier) state, measured separately from labels.
    .DESCRIPTION
      MOTW is an alternate data stream written by browsers/download managers.
      It is NOT an integrity label; a file can be Medium with MOTW and Low
      without it. Reported as Present/ZoneId or Present=$false.
  #>
  param([Parameter(Mandatory = $true)][string]$Path)

  $streamName = 'Zone.Identifier'
  if (-not (Test-Path -LiteralPath $Path -PathType Leaf -ErrorAction SilentlyContinue)) {
    return [pscustomobject]@{ Path = $Path; Present = $false; ZoneId = $null; Kind = 'no-file' }
  }
  $streams = @(Get-Item -LiteralPath $Path -Stream $streamName -ErrorAction SilentlyContinue)
  if ($streams.Count -eq 0) {
    return [pscustomobject]@{ Path = $Path; Present = $false; ZoneId = $null; Kind = 'absent' }
  }
  $zoneId = $null
  try {
    $lines = @(Get-Content -LiteralPath $Path -Stream $streamName -ErrorAction Stop)
    foreach ($line in $lines) {
      if ($line -match '^ZoneId=(\d+)\s*$') { $zoneId = [int]$Matches[1] }
    }
  } catch {
    $zoneId = $null
  }
  return [pscustomobject]@{ Path = $Path; Present = $true; ZoneId = $zoneId; Kind = 'present' }
}

function Get-ParentProcessId {
  <#
    .SYNOPSIS
      Parent PID via CIM; $null when unavailable. Never guesses.
  #>
  param([Parameter(Mandatory = $true)][int]$ProcessId)

  try {
    $row = Get-CimInstance -ClassName Win32_Process -Filter ("ProcessId = {0}" -f $ProcessId) -ErrorAction Stop
    if ($row -and $row.ParentProcessId) { return [int]$row.ParentProcessId }
  } catch {
    return $null
  }
  return $null
}

function Get-ShallowFileHash {
  <#
    .SYNOPSIS
      SHA-256 of a file, reusing a cache entry keyed by path+size+mtime.
    .DESCRIPTION
      Release artifacts are ~400 MB each; hashing them repeatedly is slow. The
      cache key includes length and LastWriteTimeUtc so a replaced file is
      always re-hashed. Pass -Cache $null to force a fresh hash.
  #>
  param(
    [Parameter(Mandatory = $true)][string]$Path,
    [Parameter(Mandatory = $false)][hashtable]$Cache
  )

  $item = Get-Item -LiteralPath $Path -ErrorAction Stop
  $key = '{0}|{1}|{2}' -f $item.FullName, $item.Length, $item.LastWriteTimeUtc.Ticks
  if ($Cache -and $Cache.ContainsKey($key)) { return $Cache[$key] }
  $hash = (Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash.ToLowerInvariant()
  if ($Cache) { $Cache[$key] = $hash }
  return $hash
}

function Get-IntegrityTargetReport {
  <#
    .SYNOPSIS
      One row per path: SHA-256, mandatory label, inheritance, parent label,
      MOTW. Pure composition of the measurements above.
  #>
  param(
    [Parameter(Mandatory = $true)][string]$Path,
    [Parameter(Mandatory = $false)][string]$TargetId = '',
    [Parameter(Mandatory = $false)][string]$Kind = 'file',
    [Parameter(Mandatory = $false)][hashtable]$HashCache
  )

  $label = Get-ObjectIntegrityLabel -Path $Path
  $parent = Get-ParentIntegrityLabel -Path $Path
  $motw = Get-ObjectMotw -Path $Path
  $bytes = $null
  $hash = $null
  if ($label.Exists -and $Kind -eq 'file') {
    $item = Get-Item -LiteralPath $Path -ErrorAction SilentlyContinue
    if ($item) {
      $bytes = $item.Length
      try { $hash = Get-ShallowFileHash -Path $Path -Cache $HashCache } catch { $hash = $null }
    }
  }
  return [pscustomobject]@{
    TargetId      = $TargetId
    Kind          = $Kind
    Path          = $Path
    Bytes         = $bytes
    Sha256        = $hash
    LabelRid      = $label.Rid
    LabelName     = $label.Name
    LabelState    = $label.State
    LabelSource   = $label.Source
    LabelMask     = $label.Mask
    LabelError    = $label.Error
    ParentPath    = $parent.Path
    ParentRid     = $parent.Rid
    ParentName    = $parent.Name
    ParentSource  = $parent.Source
    MotwPresent   = $motw.Present
    MotwZoneId    = $motw.ZoneId
  }
}

# ---------------------------------------------------------------------------
# Release-gate classification (B5/RC-06). Pure functions so build-all.ps1,
# tools/windows-release-integrity-check.ps1 and the tests share exactly one
# rule set: measurement -> verdict (ready/conditional/unverified/blocked) ->
# distribution decision (development vs official, Windows vs non-Windows).
# ---------------------------------------------------------------------------

function Get-ReleaseIntegrityFinding {
  <#
    .SYNOPSIS
      Classifies one measured object for release purposes. Pure.
    .DESCRIPTION
      Severity levels:
        ok       - nothing blocks distribution
        info     - worth recording; does not block
        warning  - a distribution constraint exists but the file is usable
        blocking - must not be labelled "正式配布可能"
      The rules deliberately do NOT claim that a Low *build environment* is
      invalid: building under Low is allowed, because the artifact's own label
      is what decides how a normal user's Windows treats it. A Low-labelled
      *artifact* is blocking, explicit or inherited.
  #>
  param(
    [Parameter(Mandatory = $true)][ValidateSet('build-env', 'artifact', 'directory')][string]$Role,
    [Parameter(Mandatory = $false)][string]$LabelState = 'unknown-error',
    [Parameter(Mandatory = $false)][System.Nullable[int]]$LabelRid,
    [Parameter(Mandatory = $false)][string]$LabelSource = 'Unknown',
    [Parameter(Mandatory = $false)][System.Nullable[int]]$TokenRid,
    [Parameter(Mandatory = $false)][string]$Path = ''
  )

  $name = ConvertFrom-IntegrityRid -Rid $LabelRid
  $where = if ($Path) { $Path } else { '<unmeasured>' }

  if ($LabelState -eq 'unknown-error') {
    return [pscustomobject]@{
      Severity = 'warning'
      Code     = 'label-unknown'
      Detail   = ("{0}: mandatory label UNKNOWN for {1}; distribution readiness cannot be confirmed" -f $Role, $where)
    }
  }
  if ($LabelState -eq 'missing') {
    return [pscustomobject]@{
      Severity = 'warning'
      Code     = 'target-missing'
      Detail   = ("{0}: {1} does not exist; nothing was verified" -f $Role, $where)
    }
  }
  if ($Role -eq 'build-env') {
    if ($null -eq $TokenRid -or $TokenRid -lt 0) {
      return [pscustomobject]@{
        Severity = 'info'; Code = 'build-token-unknown'
        Detail   = ("build environment: process integrity UNKNOWN; artifacts are still verified individually")
      }
    }
    $tokenName = ConvertFrom-IntegrityRid -Rid $TokenRid
    if ($TokenRid -le 0x1000) {
      return [pscustomobject]@{
        Severity = 'info'; Code = 'low-build-environment'
        Detail   = ("build environment runs at {0}; building is allowed, artifacts are verified separately" -f $tokenName)
      }
    }
    return [pscustomobject]@{
      Severity = 'ok'; Code = 'build-environment'
      Detail   = ("build environment process integrity {0}" -f $tokenName)
    }
  }
  if ($Role -eq 'directory') {
    if ($LabelState -eq 'unlabeled') {
      return [pscustomobject]@{
        Severity = 'ok'; Code = 'directory-unlabeled'
        Detail   = ("{0} has no mandatory label; new artifacts receive no Low label here" -f $where)
      }
    }
    if ($LabelRid -lt 0x2000) {
      $code = if ($LabelSource -eq 'Inherited') { 'inherited-low-directory' } else { 'low-directory' }
      return [pscustomobject]@{
        Severity = 'warning'; Code = $code
        Detail   = ("{0} is {1} ({2}); artifacts created here inherit that label" -f $where, $name, $LabelSource)
      }
    }
    return [pscustomobject]@{
      Severity = 'ok'; Code = 'directory-label'
      Detail   = ("{0} is {1}" -f $where, $name)
    }
  }
  # artifact
  if ($LabelState -eq 'unlabeled') {
    return [pscustomobject]@{
      Severity = 'ok'; Code = 'artifact-unlabeled'
      Detail   = ("{0} has no mandatory label; Windows treats it as Medium" -f $where)
    }
  }
  if ($LabelRid -lt 0x2000) {
    return [pscustomobject]@{
      Severity = 'blocking'; Code = 'low-artifact'
      Detail   = ("{0} is {1} ({2}); a normal user's launch inherits that level and cannot write its profile, so it is NOT distributable" -f $where, $name, $LabelSource)
    }
  }
  if ($LabelSource -eq 'Inherited') {
    return [pscustomobject]@{
      Severity = 'warning'; Code = 'inherited-artifact-label'
      Detail   = ("{0} is {1} inherited from its parent directory; record it with the build receipt" -f $where, $name)
    }
  }
  return [pscustomobject]@{
    Severity = 'ok'; Code = 'artifact-label'
    Detail   = ("{0} is {1} explicitly" -f $where, $name)
  }
}

function Get-IntegrityFindingSummary {
  <#
    .SYNOPSIS
      Collapses findings into a release-gate result. Pure.
    .DESCRIPTION
      Verdict precedence: 'blocked' when any finding is blocking, then
      'unverified' when a finding proves no usable measurement was taken
      (label-unknown, target-missing, integrity-unavailable), then
      'conditional' when a measured non-blocking warning exists, otherwise
      'ready'. Blocking always wins; unverified wins over conditional. A
      missing measurement is never a silent pass. WarningCount counts every
      warning-severity finding, while UnverifiedCount exposes the subset that
      means the measurement itself was not usable.
  #>
  param([Parameter(Mandatory = $false)][object[]]$Findings)

  $list = @($Findings | Where-Object { $null -ne $_ })
  $unverifiedCodes = @('label-unknown', 'target-missing', 'integrity-unavailable')
  $blocking = @($list | Where-Object { $_.Severity -eq 'blocking' })
  $warning = @($list | Where-Object { $_.Severity -eq 'warning' })
  $unverified = @($list | Where-Object { $_.Code -in $unverifiedCodes })
  $conditional = @($warning | Where-Object { $_.Code -notin $unverifiedCodes })
  $verdict = if ($blocking.Count -gt 0) {
    'blocked'
  } elseif ($unverified.Count -gt 0) {
    'unverified'
  } elseif ($conditional.Count -gt 0) {
    'conditional'
  } else {
    'ready'
  }
  return [pscustomobject]@{
    Verdict          = $verdict
    BlockingCount    = $blocking.Count
    WarningCount     = $warning.Count
    UnverifiedCount  = $unverified.Count
    ConditionalCount = $conditional.Count
    Blocking         = $blocking
    Warnings         = $warning
    Unverified       = $unverified
  }
}

function Get-IntegrityDistributionDecision {
  <#
    .SYNOPSIS
      Decides whether an integrity state may be distributed. Pure.
    .DESCRIPTION
      One rule set shared by build-all.ps1 and
      tools/windows-release-integrity-check.ps1. The caller supplies the
      summary verdict, whether the Windows mandatory-label check applies to the
      target platform, and whether the target is an official Windows
      distribution or a development build:

        not-applicable (non-Windows platform)  allowed, even for official
        ready                                  allowed
        conditional (measured warning)         allowed, recorded as a warning
        blocked                                never allowed
        unverified (no usable measurement)     allowed only for development

      'Allowed' describes the distribution decision, not whether a development
      build may run: a development build continues and reports the outcome as a
      warning, while an official candidate publication treats it as fatal.
      Official is recorded on the result so callers do not have to re-derive
      it; Platform is optional and defaults to Windows.
  #>
  param(
    [Parameter(Mandatory = $true)]
    [ValidateSet('ready', 'conditional', 'blocked', 'unverified', 'not-applicable')]
    [string]$Verdict,
    [Parameter(Mandatory = $false)][bool]$Applicable = $true,
    [Parameter(Mandatory = $false)]
    [ValidateSet('official', 'development')]
    [string]$Profile = 'development',
    [Parameter(Mandatory = $false)][string]$Platform = 'windows'
  )

  $official = ($Profile -eq 'official')
  $allowed = $false
  $warning = $false
  if (-not $Applicable) {
    $allowed = $true
    $outcome = 'not-applicable'
    $reason = ("Windows mandatory-label verification does not apply to platform '{0}'; it is not treated as a distribution failure." -f $Platform)
  } else {
    switch ($Verdict) {
      'ready' {
        $allowed = $true
        $outcome = 'ready'
        $reason = 'The mandatory-label measurement succeeded and no finding blocks distribution.'
      }
      'conditional' {
        $allowed = $true
        $warning = $true
        $outcome = 'conditional'
        $reason = 'The mandatory-label measurement succeeded; a non-blocking warning is recorded with the release evidence.'
      }
      'blocked' {
        $allowed = $false
        $outcome = 'blocked'
        $reason = 'A blocking mandatory-label finding (for example a Low artifact label) makes the artifacts non-distributable.'
      }
      'unverified' {
        $allowed = -not $official
        $outcome = 'unverified'
        if ($official) {
          $reason = 'The mandatory labels were not measured or the measurement was unusable; an official Windows distribution requires a confirmed measurement.'
        } else {
          $reason = 'The mandatory labels were not measured or the measurement was unusable; the development build continues with a diagnostic warning.'
        }
      }
    }
  }
  return [pscustomobject]@{
    Allowed    = [bool]$allowed
    Outcome    = $outcome
    Reason     = $reason
    Official   = [bool]$official
    Warning    = [bool]$warning
    Verdict    = $Verdict
    Profile    = $Profile
    Platform   = $Platform
    Applicable = [bool]$Applicable
  }
}
