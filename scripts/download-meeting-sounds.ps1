[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$ErrorActionPreference = "Stop"
$repoRoot = Split-Path -Parent $PSScriptRoot
$target = Join-Path $repoRoot "public/meetings/sounds"
New-Item -ItemType Directory -Force -Path $target | Out-Null

$assets = @(
  @{ File = "race-start.mp3"; Url = "https://cdn.freesound.org/previews/854/854137_3428684-lq.mp3"; Creator = "vintprox" },
  @{ File = "race-countdown.mp3"; Url = "https://cdn.freesound.org/previews/231/231277_696454-lq.mp3"; Creator = "steel2008" },
  @{ File = "sad-horn-fanfare.mp3"; Url = "https://cdn.freesound.org/previews/242/242208_3271346-lq.mp3"; Creator = "Wagna" },
  @{ File = "applause.mp3"; Url = "https://cdn.freesound.org/previews/777/777709_5287430-lq.mp3"; Creator = "Sadiquecat" },
  @{ File = "record-scratch.mp3"; Url = "https://cdn.freesound.org/previews/483/483448_8466114-lq.mp3"; Creator = "f-r-a-g-i-l-e" }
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
    Write-Warning "ffmpeg no está instalado; se conserva el preview original. El reproductor usa volumen completo."
  }
  if (Test-Path $temporary) { Remove-Item $temporary -Force }
  Write-Host "OK: $($asset.File) ($([math]::Round((Get-Item $destination).Length / 1KB)) KB)"
}
Write-Host ""
Write-Host "Efectos descargados. Agrega public/meetings/sounds/*.mp3 y haz push a feat/founder-intro."
