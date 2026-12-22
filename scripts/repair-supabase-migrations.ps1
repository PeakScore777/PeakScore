[CmdletBinding()]
param(
  [switch]$Restore
)

$ErrorActionPreference = "Stop"
$ExpectedProjectRef = "avmywztnsrnyjhvbaiio"
$ExpectedProjectName = "PeakScore"
$ExpectedBranch = "repair/db-migration-reconciliation-2026-12-21"

$Root = (Get-Location).Path
$SupabaseDir = Join-Path $Root "supabase"
$MigrationDir = Join-Path $SupabaseDir "migrations"
$ArchiveDir = Join-Path $SupabaseDir "migration-archive-2026-12-21"
$ManifestPath = Join-Path $ArchiveDir "MANIFEST.csv"

function Stop-Safely([string]$Message) { throw $Message }

# Windows PowerShell 5.1 can turn native stderr output into NativeCommandError
# records. Supabase CLI prints its project banner there even on successful runs.
# Capture both streams while preserving the actual native exit code.
function Invoke-NpxCapture {
  param([string[]]$Arguments)

  $previousPreference = $ErrorActionPreference
  $ErrorActionPreference = "Continue"
  try {
    $captured = @(& npx @Arguments 2>&1 | ForEach-Object { $_.ToString() })
    $nativeExitCode = $LASTEXITCODE
  } finally {
    $ErrorActionPreference = $previousPreference
  }

  return [pscustomobject]@{
    Lines = [string[]]$captured
    ExitCode = $nativeExitCode
  }
}

function Get-CurrentBranch {
  $value = & git branch --show-current 2>&1
  if ($LASTEXITCODE -ne 0) { Stop-Safely "No pude leer la rama Git actual." }
  return ($value | Out-String).Trim()
}

function Get-SqlHash([string]$Path) {
  $content = [System.IO.File]::ReadAllText($Path)
  $newline = [string][char]10
  $content = $content.Replace(([string][char]13 + [string][char]10), $newline)
  $content = $content.Replace([string][char]13, $newline).Trim()
  $bytes = [System.Text.Encoding]::UTF8.GetBytes($content)
  $sha = [System.Security.Cryptography.SHA256]::Create()
  try {
    return ([System.BitConverter]::ToString($sha.ComputeHash($bytes))).Replace("-", "").ToLowerInvariant()
  } finally { $sha.Dispose() }
}

function Get-MigrationFiles {
  $result = @()
  foreach ($file in (Get-ChildItem -LiteralPath $MigrationDir -File -Filter "*.sql")) {
    if ($file.BaseName -notmatch '^(?<version>\d{14})_(?<suffix>.+)$') { continue }
    $version = $Matches.version
    $suffix = $Matches.suffix
    $canonical = $suffix -replace '^\d{14}_', ''
    $result += [pscustomobject]@{
      File = $file
      Version = $version
      Suffix = $suffix
      Canonical = $canonical
      NestedTimestamp = ($suffix -match '^\d{14}_')
      Hash = Get-SqlHash $file.FullName
    }
  }
  return $result
}

function Invoke-MigrationList {
  $command = Invoke-NpxCapture -Arguments @("supabase", "migration", "list", "--remote")
  $lines = @($command.Lines)
  $exitCode = $command.ExitCode
  $text = $lines | Out-String
  if ($exitCode -ne 0) {
    Write-Host $text
    Stop-Safely "Falló migration list --remote."
  }
  $target = "Target: project $ExpectedProjectName ($ExpectedProjectRef)"
  if (-not $text.Contains($target)) {
    Write-Host $text
    Stop-Safely "El destino no es PeakScore ($ExpectedProjectRef). No se modificó nada."
  }

  $remote = New-Object 'System.Collections.Generic.HashSet[string]'
  foreach ($line in $lines) {
    if ($line -match '^\s*[\x60]?(?<local>\d{14})?[\x60]?\s*\|\s*[\x60]?(?<remote>\d{14})?[\x60]?\s*\|') {
      if ($Matches.remote) { [void]$remote.Add($Matches.remote) }
    }
  }
  if ($remote.Count -lt 100) {
    Write-Host $text
    Stop-Safely "No pude leer el historial remoto completo. No se archivó ningún archivo."
  }
  return [pscustomobject]@{ Text = $text; RemoteVersions = $remote }
}

if (-not (Test-Path -LiteralPath $MigrationDir)) {
  Stop-Safely "Ejecuta desde la raíz del repositorio PeakScore."
}

if ($Restore) {
  if (-not (Test-Path -LiteralPath $ManifestPath)) {
    Stop-Safely "No existe el manifiesto de archivo."
  }
  $manifest = Import-Csv -LiteralPath $ManifestPath
  foreach ($entry in $manifest) {
    $from = Join-Path $Root $entry.ArchivedPath
    $to = Join-Path $Root $entry.OriginalPath
    if (Test-Path -LiteralPath $from) {
      if (Test-Path -LiteralPath $to) {
        Stop-Safely "Ya existe $to. No sobrescribí ningún SQL."
      }
      Move-Item -LiteralPath $from -Destination $to
    }
  }
  Write-Host "Restauración local completada. Supabase no fue modificado." -ForegroundColor Green
  exit 0
}

$branchName = Get-CurrentBranch
if ($branchName -ne $ExpectedBranch) {
  Stop-Safely "Estás en '$branchName'. Cambia a '$ExpectedBranch' antes de ejecutar."
}

$desktop = [Environment]::GetFolderPath("Desktop")
$backupPath = Join-Path $desktop ("PeakScore-migrations-before-reconcile-" + (Get-Date -Format "yyyyMMdd-HHmmss") + ".zip")
Compress-Archive -Path $MigrationDir -DestinationPath $backupPath -CompressionLevel Optimal

Write-Host "1/6 Verificando el proyecto y el historial remoto..." -ForegroundColor Cyan
$before = Invoke-MigrationList
$files = @(Get-MigrationFiles)
if ($files.Count -lt 400) {
  Stop-Safely "Solo encontré $($files.Count) migraciones locales; se esperaba el repositorio PeakScore completo."
}
Write-Host "Migraciones locales: $($files.Count)"
Write-Host "Versiones remotas: $($before.RemoteVersions.Count)"
Write-Host "Respaldo ZIP: $backupPath"

$appliedByCanonical = @{}
foreach ($entry in $files) {
  if ($before.RemoteVersions.Contains($entry.Version)) {
    if (-not $appliedByCanonical.ContainsKey($entry.Canonical)) {
      $appliedByCanonical[$entry.Canonical] = @()
    }
    $appliedByCanonical[$entry.Canonical] += $entry
  }
}

$candidates = @()
$conflicts = @()
$seen = @{}

# Archive an older local timestamp only when SQL content is byte-identical
# (after line-ending normalization) to an already-applied remote migration.
foreach ($entry in $files) {
  if ($before.RemoteVersions.Contains($entry.Version)) { continue }
  if (-not $appliedByCanonical.ContainsKey($entry.Canonical)) { continue }
  $matches = @($appliedByCanonical[$entry.Canonical] | Where-Object { $_.Hash -eq $entry.Hash })
  if ($matches.Count -gt 0) {
    $candidates += [pscustomobject]@{
      Entry = $entry
      Reason = "SQL SHA-256 idéntico a una versión ya aplicada con el mismo nombre lógico"
    }
  } else {
    $conflicts += $entry
  }
}

# When migration fetch produced two local filenames for one applied timestamp,
# archive the duplicate only when both SQL hashes are identical.
foreach ($group in ($files | Group-Object Version)) {
  if ($group.Count -lt 2) { continue }
  if (-not $before.RemoteVersions.Contains($group.Name)) { continue }
  $hashes = @($group.Group | Select-Object -ExpandProperty Hash -Unique)
  if ($hashes.Count -ne 1) {
    foreach ($entry in $group.Group) { $conflicts += $entry }
    continue
  }

  $ordered = @($group.Group | Sort-Object -Property @{ Expression = { if ($_.NestedTimestamp) { 0 } else { 1 } } }, @{ Expression = { $_.File.Name } })
  foreach ($duplicate in ($ordered | Select-Object -Skip 1)) {
    $candidates += [pscustomobject]@{
      Entry = $duplicate
      Reason = "Duplicado local: mismo timestamp remoto y SQL SHA-256 idéntico"
    }
  }
}

$uniqueCandidates = @()
foreach ($candidate in $candidates) {
  $key = $candidate.Entry.File.FullName
  if (-not $seen.ContainsKey($key)) {
    $seen[$key] = $true
    $uniqueCandidates += $candidate
  }
}

# Retire the old local monolith only if all four split clan migrations
# are present in the production migration history.
$splitClanVersions = @("20261221201528","20261221202223","20261221202335","20261221202424")
$monolithicClan = Join-Path $MigrationDir "20261221185946_el_dorado_clanes_guerras_pvp.sql"
if (Test-Path -LiteralPath $monolithicClan) {
  $allSplitApplied = $true
  foreach ($version in $splitClanVersions) {
    if (-not $before.RemoteVersions.Contains($version)) { $allSplitApplied = $false }
  }
  if ($allSplitApplied -and -not ($uniqueCandidates | Where-Object { $_.Entry.File.FullName -eq $monolithicClan })) {
    $entry = $files | Where-Object { $_.File.FullName -eq $monolithicClan } | Select-Object -First 1
    if ($entry) {
      $uniqueCandidates += [pscustomobject]@{
        Entry = $entry
        Reason = "Monolito local reemplazado por las cuatro migraciones de clanes ya aplicadas en producción"
      }
    }
  }
}

Write-Host "2/6 Comparando SQL..." -ForegroundColor Cyan
$conflictCount = @($conflicts | Select-Object -ExpandProperty File -Unique).Count
Write-Host "Duplicados exactos seguros para archivar: $($uniqueCandidates.Count)"
Write-Host "SQL distinto conservado sin tocar: $conflictCount"

if ($uniqueCandidates.Count -gt 0) {
  New-Item -ItemType Directory -Path $ArchiveDir -Force | Out-Null
  if (-not (Test-Path -LiteralPath $ManifestPath)) {
    "OriginalPath,ArchivedPath,Sha256,Reason" | Set-Content -LiteralPath $ManifestPath -Encoding UTF8
  }

  foreach ($candidate in $uniqueCandidates) {
    $sourcePath = $candidate.Entry.File.FullName
    $destinationPath = Join-Path $ArchiveDir $candidate.Entry.File.Name
    if (Test-Path -LiteralPath $destinationPath) {
      Stop-Safely "Ya existe $destinationPath. No sobrescribí nada."
    }

    $relativeSource = $sourcePath.Substring($Root.Length).TrimStart([char]92).Replace([string][char]92, "/")
    $relativeDestination = $destinationPath.Substring($Root.Length).TrimStart([char]92).Replace([string][char]92, "/")
    $reason = $candidate.Reason.Replace('"', '""')
    Move-Item -LiteralPath $sourcePath -Destination $destinationPath
    Add-Content -LiteralPath $ManifestPath -Value ('"{0}","{1}","{2}","{3}"' -f $relativeSource,$relativeDestination,$candidate.Entry.Hash,$reason)

    & git add -- $relativeSource $relativeDestination
    if ($LASTEXITCODE -ne 0) { Stop-Safely "No pude preparar el movimiento Git de $relativeSource." }
  }
  $manifestRelative = $ManifestPath.Substring($Root.Length).TrimStart([char]92).Replace([string][char]92, "/")
  & git add -- $manifestRelative
  if ($LASTEXITCODE -ne 0) { Stop-Safely "No pude preparar el manifiesto." }
}

Write-Host "3/6 Historial tras reconciliar..." -ForegroundColor Cyan
$after = Invoke-MigrationList
Write-Host $after.Text

Write-Host "4/6 Simulación remota; no aplica SQL..." -ForegroundColor Cyan
$dryCommand = Invoke-NpxCapture -Arguments @("supabase", "db", "push", "--dry-run", "--remote")
$dryRun = @($dryCommand.Lines)
$dryExit = $dryCommand.ExitCode
Write-Host ($dryRun | Out-String)
if ($dryExit -ne 0) {
  Write-Host "El dry-run detectó un bloqueo. Producción NO fue modificada." -ForegroundColor Yellow
} else {
  Write-Host "Dry-run completado. Revisa qué migraciones propone aplicar." -ForegroundColor Green
}

Write-Host "5/6 Resumen" -ForegroundColor Cyan
Write-Host "Archivados: $($uniqueCandidates.Count)"
Write-Host "SQL distinto conservado: $conflictCount"
Write-Host "Backup: $backupPath"
Write-Host "Archivo reversible: $ArchiveDir"

Write-Host ""
Write-Host "6/6 Seguridad" -ForegroundColor Cyan
Write-Host "No se ejecutó db push ni migration repair."
Write-Host "Los movimientos seguros están preparados en Git; no se hizo commit."
Write-Host "Revisa: git status --short"
Write-Host "Para revertir: .\scripts\repair-supabase-migrations.ps1 -Restore"
