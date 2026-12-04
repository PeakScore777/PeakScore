[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$ErrorActionPreference = "Stop"
$repoRoot = Split-Path -Parent $PSScriptRoot
$target = Join-Path $repoRoot "public/meetings/sounds"
New-Item -ItemType Directory -Force -Path $target | Out-Null

# Locally hosted previews. All listed Freesound samples were verified as CC0 1.0.
# Keep event sounds distinct: race-start is only the start fanfare; sad-trombone
# is only the fail/lose cue; level-up sounds never enter the failure path.
$assets = @(
  @{ File = "race-start.mp3"; Url = "https://cdn.freesound.org/previews/854/854137_3428684-hq.mp3"; Creator = "vintprox" },
  @{ File = "race-countdown.mp3"; Url = "https://cdn.freesound.org/previews/231/231277_696454-hq.mp3"; Creator = "steel2008" },
  @{ File = "sad-trombone.mp3"; Url = "https://cdn.freesound.org/previews/175/175409_1326576-hq.mp3"; Creator = "kirbydx" },
  @{ File = "sad-trombone-alt.mp3"; Url = "https://cdn.freesound.org/previews/362/362206_6629901-hq.mp3"; Creator = "TaranP" },
  @{ File = "airhorn.mp3"; Url = "https://cdn.freesound.org/previews/547/547020_7295304-hq.mp3"; Creator = "neopolitansixth" },
  @{ File = "applause.mp3"; Url = "https://cdn.freesound.org/previews/182/182571_71257-hq.mp3"; Creator = "qubodup" },
  @{ File = "record-scratch.mp3"; Url = "https://cdn.freesound.org/previews/483/483448_8466114-hq.mp3"; Creator = "f-r-a-g-i-l-e" }
)

$ffmpeg = Get-Command ffmpeg -ErrorAction SilentlyContinue
foreach ($asset in $assets) {
  $destination = Join-Path $target $asset.File
  $temporary = "$destination.download"
  Write-Host "Descargando $($asset.File) de Freesound ($($asset.Creator))..."
  Invoke-WebRequest -Uri $asset.Url -OutFile $temporary -MaximumRedirection 5 -UseBasicParsing
  if (!(Test-Path $temporary) -or (Get-Item $temporary).Length -lt 1200) {
    Remove-Item $temporary -Force -ErrorAction SilentlyContinue
    throw "El archivo $($asset.File) no parece ser un MP3 válido."
  }
  if ($ffmpeg) {
    $normalized = "$destination.normalized.mp3"
    & $ffmpeg.Source -hide_banner -loglevel error -y -i $temporary -af "loudnorm=I=-16:TP=-1.5:LRA=11" -ar 44100 -ac 2 -b:a 128k $normalized
    if ($LASTEXITCODE -eq 0 -and (Test-Path $normalized) -and (Get-Item $normalized).Length -gt 1200) {
      Move-Item -Force $normalized $destination
    } else {
      Remove-Item $normalized -Force -ErrorAction SilentlyContinue
      Move-Item -Force $temporary $destination
      Write-Warning "ffmpeg no pudo normalizar $($asset.File); se conserva el preview original."
    }
  } else {
    Move-Item -Force $temporary $destination
    Write-Warning "ffmpeg no está instalado; se conserva el preview original."
  }
  if (Test-Path $temporary) { Remove-Item $temporary -Force }
  Write-Host "OK: $($asset.File) ($([math]::Round((Get-Item $destination).Length / 1KB)) KB)"
}

$cricket = Join-Path $target "cricket.mp3"
if ($ffmpeg -and (Test-Path $cricket)) {
  $normalizedCricket = "$cricket.normalized.mp3"
  Write-Host "Normalizando el efecto de grillos..."
  & $ffmpeg.Source -hide_banner -loglevel error -y -i $cricket -af "loudnorm=I=-14:TP=-1.5:LRA=7" -ar 44100 -ac 2 -b:a 128k $normalizedCricket
  if ($LASTEXITCODE -eq 0 -and (Test-Path $normalizedCricket) -and (Get-Item $normalizedCricket).Length -gt 1200) {
    Move-Item -Force $normalizedCricket $cricket
    Write-Host "OK: cricket.mp3 normalizado a -14 LUFS"
  } else {
    Remove-Item $normalizedCricket -Force -ErrorAction SilentlyContinue
    Write-Warning "No se pudo normalizar cricket.mp3; se conserva el archivo original."
  }
}

Write-Host ""
Write-Host "Efectos actualizados. Agrega public/meetings/sounds/*.mp3 y haz push a feat/founder-intro."
