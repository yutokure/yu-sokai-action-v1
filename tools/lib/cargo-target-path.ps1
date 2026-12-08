# Cargo 共有ターゲットディレクトリの「チェックアウトパス移行」対策。
#
# 背景（2026-12-08 の v1.1.1 Windows ビルド失敗）:
#   CARGO_TARGET_DIR を使い回したままチェックアウトの絶対パスを変えると、
#   path 依存クレートのビルドスクリプト出力が旧パスを埋め込んだまま再利用され、
#   次のビルドが旧パスを読みに行って失敗する。実際の失敗例:
#
#     failed to read plugin permissions:
#       failed to read file '\\?\C:\ysa-build\3aaab10\src-tauri\vendor\tauri-plugin-fs\permissions\app.toml'
#
#   tauri-plugin-fs のビルドスクリプトは
#     cargo:GLOBAL_API_SCRIPT_PATH=\\?\C:\ysa-build\3aaab10\src-tauri\vendor\...
#   を出力し、ソース未変更のため再実行されず、キャッシュ済み output が再利用された。
#
# 対策:
#   CARGO_TARGET_DIR 内に「最後にビルドしたチェックアウトの絶対パス」を記録し、
#   現在のパスと一致しない場合に、旧パスを含むビルド単位（build/<unit> と
#   .fingerprint/<unit>）だけを無効化する。依存クレートのキャッシュ（release/deps
#   の約 21 GB）には触れないため、次回ビルドは該当パッケージの再コンパイルだけで済む。
#
# Windows PowerShell 5.1 互換（build-all.cmd は powershell.exe で起動する）。

function Get-CargoCheckoutMarkerPath {
  param([Parameter(Mandatory = $true)][string]$TargetDir)
  return (Join-Path $TargetDir '.yu-sokai-checkout-path.json')
}

function Read-CargoCheckoutMarker {
  param([Parameter(Mandatory = $true)][string]$TargetDir)
  $marker = Get-CargoCheckoutMarkerPath -TargetDir $TargetDir
  if (-not (Test-Path -LiteralPath $marker -PathType Leaf)) { return $null }
  $text = $null
  try { $text = [IO.File]::ReadAllText($marker) } catch { return $null }
  if ([string]::IsNullOrWhiteSpace($text)) { return $null }
  try {
    $json = $text | ConvertFrom-Json
    if ($json -and $json.checkoutPath) { return [string]$json.checkoutPath }
  } catch {
    # 旧形式（1行のパス）として読み直す。
  }
  foreach ($line in ($text -split "`r?`n")) {
    if (-not [string]::IsNullOrWhiteSpace($line)) { return $line.Trim() }
  }
  return $null
}

function Write-CargoCheckoutMarker {
  param(
    [Parameter(Mandatory = $true)][string]$TargetDir,
    [Parameter(Mandatory = $true)][string]$CheckoutPath
  )
  $marker = Get-CargoCheckoutMarkerPath -TargetDir $TargetDir
  $record = [ordered]@{
    schemaVersion = 1
    checkoutPath  = $CheckoutPath
    writtenUtc    = [DateTime]::UtcNow.ToString('o')
    writtenBy     = 'build-all.ps1'
  }
  $json = $record | ConvertTo-Json -Depth 4
  # PowerShell 5.1 の Set-Content -Encoding UTF8 は BOM を付けるため、BOM なしで書く。
  [IO.File]::WriteAllText($marker, $json, (New-Object System.Text.UTF8Encoding($false)))
}

# 対象になり得る build ディレクトリ（Windows ネイティブと Android のターゲット別）。
function Get-CargoBuildRoots {
  param([Parameter(Mandatory = $true)][string]$TargetDir)
  $roots = New-Object System.Collections.ArrayList
  $native = Join-Path $TargetDir 'release\build'
  if (Test-Path -LiteralPath $native) { [void]$roots.Add($native) }
  foreach ($sub in (Get-ChildItem -LiteralPath $TargetDir -Directory -ErrorAction SilentlyContinue)) {
    if ($sub.Name -eq 'release') { continue }
    $triple = Join-Path $sub.FullName 'release\build'
    if (Test-Path -LiteralPath $triple) { [void]$roots.Add($triple) }
  }
  return $roots
}

# キャッシュ済みビルドスクリプト出力のうち、指定した旧パスを含む単位を返す。
function Find-StaleCargoBuildUnits {
  param(
    [Parameter(Mandatory = $true)][string]$TargetDir,
    [Parameter(Mandatory = $true)][string]$StalePath
  )
  $found = New-Object System.Collections.ArrayList
  foreach ($root in (Get-CargoBuildRoots -TargetDir $TargetDir)) {
    foreach ($unit in (Get-ChildItem -LiteralPath $root -Directory -ErrorAction SilentlyContinue)) {
      $output = Join-Path $unit.FullName 'output'
      if (-not (Test-Path -LiteralPath $output -PathType Leaf)) { continue }
      $text = $null
      try { $text = Get-Content -LiteralPath $output -Raw -ErrorAction Stop } catch { continue }
      if ($null -eq $text) { continue }
      if ($text.IndexOf($StalePath, [StringComparison]::OrdinalIgnoreCase) -ge 0) {
        [void]$found.Add([pscustomobject]@{
          Unit      = $unit.Name
          Directory = $unit.FullName
          BuildRoot = $root
        })
      }
    }
  }
  return $found
}

function Remove-StaleCargoBuildUnits {
  param(
    [Parameter(Mandatory = $true)][string]$TargetDir,
    [Parameter(Mandatory = $true)][AllowEmptyCollection()]$Units
  )
  $removed = 0
  $freedBytes = 0
  $names = New-Object System.Collections.ArrayList
  foreach ($unit in $Units) {
    $size = 0
    try {
      $sum = (Get-ChildItem -LiteralPath $unit.Directory -Recurse -File -Force -ErrorAction SilentlyContinue | Measure-Object Length -Sum)
      if ($sum -and $null -ne $sum.Sum) { $size = [long]$sum.Sum }
    } catch { $size = 0 }
    Remove-Item -LiteralPath $unit.Directory -Recurse -Force -ErrorAction SilentlyContinue
    $fingerprints = Join-Path (Split-Path $unit.BuildRoot -Parent) '.fingerprint'
    $fingerprint = Join-Path $fingerprints $unit.Unit
    if (Test-Path -LiteralPath $fingerprint) {
      Remove-Item -LiteralPath $fingerprint -Recurse -Force -ErrorAction SilentlyContinue
    }
    if (-not (Test-Path -LiteralPath $unit.Directory)) {
      $removed++
      $freedBytes += $size
      [void]$names.Add($unit.Unit)
    }
  }
  return [pscustomobject]@{ Removed = $removed; FreedBytes = $freedBytes; Units = @($names) }
}

<#
.SYNOPSIS
  CARGO_TARGET_DIR に記録した前回のチェックアウトパスと現在のパスを比較し、
  不一致なら旧パスを埋め込んだビルド単位だけを無効化する。

.DESCRIPTION
  -Apply を付けない場合（-Preflight など）は検出と報告のみ行い、ファイルを変更しない。
  戻り値の Status:
    no-target-dir     対象ディレクトリが存在しない（初回ビルドで作成される）
    first-use         記録も成果物もない。今回のパスを記録した
    unknown-previous  成果物はあるが前回パスの記録がない（手動クリーンが必要な場合あり）
    match             前回と同じパス。キャッシュをそのまま再利用する
    moved             パスが変わった。旧パスを含む単位を無効化した（-Apply 時）
#>
function Invoke-CargoCheckoutPathGuard {
  param(
    [string]$TargetDir,
    [string]$CheckoutPath,
    [switch]$Apply
  )
  $current = ([string]$CheckoutPath).TrimEnd('\', '/')
  $result = [pscustomobject]@{
    Status       = 'no-target-dir'
    TargetDir    = $TargetDir
    MarkerPath   = $null
    PreviousPath = $null
    CurrentPath  = $current
    Invalidated  = 0
    FreedBytes   = 0
    FoundUnits   = 0
    Units        = @()
    Applied      = [bool]$Apply
  }
  if ([string]::IsNullOrWhiteSpace($TargetDir)) { return $result }
  if (-not [IO.Path]::IsPathRooted($TargetDir)) { $TargetDir = [IO.Path]::GetFullPath($TargetDir) }
  $TargetDir = $TargetDir.TrimEnd('\', '/')
  $result.TargetDir = $TargetDir
  $result.MarkerPath = Get-CargoCheckoutMarkerPath -TargetDir $TargetDir
  if (-not (Test-Path -LiteralPath $TargetDir -PathType Container)) {
    $result.Status = 'no-target-dir'
    if ($Apply) {
      New-Item -ItemType Directory -Force -Path $TargetDir | Out-Null
      Write-CargoCheckoutMarker -TargetDir $TargetDir -CheckoutPath $current
      $result.Status = 'first-use'
    }
    return $result
  }

  $previous = Read-CargoCheckoutMarker -TargetDir $TargetDir
  if ([string]::IsNullOrWhiteSpace($previous)) {
    $result.Status = 'first-use'
    $release = Join-Path $TargetDir 'release'
    if (Test-Path -LiteralPath $release) {
      $result.Status = 'unknown-previous'
      if ($Apply) { Write-CargoCheckoutMarker -TargetDir $TargetDir -CheckoutPath $current }
    } elseif ($Apply) {
      Write-CargoCheckoutMarker -TargetDir $TargetDir -CheckoutPath $current
    }
    return $result
  }

  $previous = $previous.TrimEnd('\', '/')
  $result.PreviousPath = $previous
  if ([string]::Equals($previous, $current, [StringComparison]::OrdinalIgnoreCase)) {
    $result.Status = 'match'
    return $result
  }

  $result.Status = 'moved'
  $units = @(Find-StaleCargoBuildUnits -TargetDir $TargetDir -StalePath $previous)
  $result.FoundUnits = $units.Count
  if ($Apply -and $units.Count -gt 0) {
    $removal = Remove-StaleCargoBuildUnits -TargetDir $TargetDir -Units $units
    $result.Invalidated = $removal.Removed
    $result.FreedBytes = $removal.FreedBytes
    $result.Units = $removal.Units
  }
  if ($Apply) { Write-CargoCheckoutMarker -TargetDir $TargetDir -CheckoutPath $current }
  return $result
}
