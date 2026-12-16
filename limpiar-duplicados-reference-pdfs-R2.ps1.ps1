# PeakScore - limpieza segura de 34 PDFs duplicados en Supabase Storage.
# PowerShell 5.1 compatible. REST Storage API directa: sin Docker ni Supabase CLI.
# Build corregido: 2026-11-29-R2 (rutas exactas verificadas contra storage.objects).
# Lee la URL y la clave de servidor desde .env.local / .env y usa la Storage REST API.

$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$projectRef = 'avmywztnsrnyjhvbaiio'
$bucket = 'reference-pdfs'
$folder = 'a72e2869-97d5-4dcc-9636-4afabc229879'

# Cada objeto debe coincidir con el ETag y el tamaño observados en la base de datos.
# Se conserva un original por grupo; estos son exclusivamente los 34 duplicados.
$groups = @{
  'S4' = @{ ETag = '076ecc8aea25ddd6dacf531e6b0eb6ee-2'; Bytes = 17274231; Names = @(
    '1787442615838-S4-Segunda-Sesion-1-.pdf',
    '1787442742642-S4-Segunda-Sesion-1-.pdf',
    '1787443117019-S4-Segunda-Sesion-1-.pdf',
    '1787443478280-S4-Segunda-Sesion-1-.pdf',
    '1787443912428-S4-Segunda-Sesion-1-.pdf',
    '1787444528416-S4-Segunda-Sesion-1-.pdf',
    '1787445318461-S4-Segunda-Sesion-1-.pdf',
    '1787445935258-S4-Segunda-Sesion-1-.pdf',
    '1787446328158-S4-Segunda-Sesion-1-.pdf',
    '1787447050586-S4-Segunda-Sesion-1-.pdf',
    '1787447386355-S4-Segunda-Sesion-1-.pdf',
    '1787448474337-S4-Segunda-Sesion-1-.pdf',
    '1787449136070-S4-Segunda-Sesion-1-.pdf',
    '1787449688583-S4-Segunda-Sesion-1-.pdf',
    '1787450272122-S4-Segunda-Sesion-1-.pdf',
    '1787451584909-S4-Segunda-Sesion-1-.pdf',
    '1787452235006-S4-Segunda-Sesion-1-.pdf',
    '1787506235747-S4-Segunda-Sesion-1-.pdf'
  ) }
  'Lectura' = @{ ETag = 'af5d13b8f66eece532e4a08c97a87335-2'; Bytes = 20813772; Names = @(
    '1788220444230-COMPENDIO-LECTURA-2026.pdf',
    '1788220968110-COMPENDIO-LECTURA-2026.pdf',
    '1788298787523-COMPENDIO-LECTURA-2026.pdf',
    '1788299678678-COMPENDIO-LECTURA-2026.pdf',
    '1788303110983-COMPENDIO-LECTURA-2026.pdf',
    '1788308865971-COMPENDIO-LECTURA-2026.pdf',
    '1788310111922-COMPENDIO-LECTURA-2026.pdf',
    '1788311281807-COMPENDIO-LECTURA-2026.pdf',
    '1788312151888-COMPENDIO-LECTURA-2026.pdf',
    '1788567559691-COMPENDIO-LECTURA-2026.pdf',
    '1788567985447-COMPENDIO-LECTURA-2026.pdf',
    '1788568678232-COMPENDIO-LECTURA-2026.pdf',
    '1788623676670-COMPENDIO-LECTURA-2026.pdf',
    '1788636984242-COMPENDIO-LECTURA-2026.pdf'
  ) }
  'Sociales' = @{ ETag = '797dab64f89244360eadddcc7cb3f06d-2'; Bytes = 28554279; Names = @(
    '1788644009400-COMPENDIO-SOCIALES-2026.pdf'
  ) }
  'Matematicas' = @{ ETag = '2000f67dc7f561c3955aa3003163bf18-2'; Bytes = 30222888; Names = @(
    '1789314255309-COMPENDIO-MATEMATICAS-2026.pdf'
  ) }
}

$canonical = @(
  @{ Name = '1787442273055-S4-Segunda-Sesion-1-.pdf'; ETag = '076ecc8aea25ddd6dacf531e6b0eb6ee-2'; Bytes = 17274231 },
  @{ Name = '1788126429747-COMPENDIO-LECTURA-2026.pdf'; ETag = 'af5d13b8f66eece532e4a08c97a87335-2'; Bytes = 20813772 },
  @{ Name = '1788213727568-COMPENDIO-MATEMATICAS-2026.pdf'; ETag = '2000f67dc7f561c3955aa3003163bf18-2'; Bytes = 30222888 },
  @{ Name = '1788222466507-COMPENDIO-SOCIALES-2026.pdf'; ETag = '797dab64f89244360eadddcc7cb3f06d-2'; Bytes = 28554279 }
)

$paths = @()
$expected = @{}
foreach ($groupName in $groups.Keys) {
  $g = $groups[$groupName]
  foreach ($name in $g.Names) {
    $path = "$folder/$name"
    $paths += $path
    $expected[$name] = @{ ETag = $g.ETag; Bytes = [long]$g.Bytes }
  }
}
if ($paths.Count -ne 34) { throw "La lista contiene $($paths.Count), no 34. Operación cancelada." }

# Cargar variables locales sin imprimir jamás las claves.
$envValues = @{}
$envFiles = @('.env.local', '.env.production.local', '.env.production', '.env')
foreach ($file in $envFiles) {
  $full = Join-Path (Get-Location) $file
  if (Test-Path -LiteralPath $full) {
    foreach ($line in Get-Content -LiteralPath $full) {
      if ($line -match '^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$') {
        $keyName = $matches[1]
        $value = $matches[2].Trim()
        if (($value.StartsWith('"') -and $value.EndsWith('"')) -or ($value.StartsWith("'") -and $value.EndsWith("'"))) {
          $value = $value.Substring(1, $value.Length - 2)
        }
        if (-not $envValues.ContainsKey($keyName) -or [string]::IsNullOrWhiteSpace($envValues[$keyName])) { $envValues[$keyName] = $value }
      }
    }
  }
}

$url = $envValues['NEXT_PUBLIC_SUPABASE_URL']
if ([string]::IsNullOrWhiteSpace($url)) { $url = $envValues['SUPABASE_URL'] }
if ([string]::IsNullOrWhiteSpace($url)) { $url = $env:SUPABASE_URL }
if ([string]::IsNullOrWhiteSpace($url)) { $url = $env:NEXT_PUBLIC_SUPABASE_URL }

$apiKey = $envValues['SUPABASE_SERVICE_ROLE_KEY']
if ([string]::IsNullOrWhiteSpace($apiKey)) { $apiKey = $envValues['SUPABASE_SECRET_KEY'] }
if ([string]::IsNullOrWhiteSpace($apiKey)) { $apiKey = $envValues['SUPABASE_SERVICE_KEY'] }
if ([string]::IsNullOrWhiteSpace($apiKey)) { $apiKey = $env:SUPABASE_SERVICE_ROLE_KEY }
if ([string]::IsNullOrWhiteSpace($apiKey)) { $apiKey = $env:SUPABASE_SECRET_KEY }

if ([string]::IsNullOrWhiteSpace($url)) {
  throw 'No encontré NEXT_PUBLIC_SUPABASE_URL ni SUPABASE_URL en los archivos .env. No se borró nada.'
}
if ([string]::IsNullOrWhiteSpace($apiKey)) {
  throw 'No encontré SUPABASE_SERVICE_ROLE_KEY ni SUPABASE_SECRET_KEY en los .env. Añade la clave de servidor a .env.local (no la compartas por chat) y vuelve a ejecutar.'
}

$url = $url.TrimEnd('/')
$uri = [Uri]$url
if ($uri.Host -ne "$projectRef.supabase.co") {
  throw "El .env apunta a '$($uri.Host)', pero este script solo está preparado para '$projectRef.supabase.co'. No se borró nada."
}
if ($apiKey.StartsWith('sb_publishable_') -or $apiKey.StartsWith('sbp_')) {
  throw 'La clave detectada es publicable y no tiene permisos de servidor. Usa SUPABASE_SERVICE_ROLE_KEY o SUPABASE_SECRET_KEY en .env.local.'
}

$headers = @{ 'apikey' = $apiKey; 'Authorization' = "Bearer $apiKey" }
$listUri = "$url/storage/v1/object/list/$bucket"
$deleteUri = "$url/storage/v1/object/$bucket"

Write-Host ''
Write-Host "Proyecto verificado: $projectRef (remoto)" -ForegroundColor Cyan
Write-Host "Bucket: $bucket | Copias candidatas: $($paths.Count)" -ForegroundColor Yellow
Write-Host 'No se borran filas SQL, preguntas, análisis ni los cuatro PDFs canónicos.' -ForegroundColor Green
Write-Host 'Verificando cada archivo con su tamaño y ETag antes de borrar...' -ForegroundColor Cyan

# Listar únicamente la carpeta conocida; el bucket tiene menos de 100 objetos.
$listBody = @{ prefix = $folder; limit = 1000; offset = 0; sortBy = @{ column = 'name'; order = 'asc' } } | ConvertTo-Json -Depth 6
try {
  $listed = Invoke-RestMethod -Method Post -Uri $listUri -Headers $headers -ContentType 'application/json' -Body $listBody -TimeoutSec 60
} catch {
  throw "No pude consultar Storage REST ($($_.Exception.Message)). No se borró nada. Comprueba la clave de servidor en .env.local."
}

$objectsByName = @{}
foreach ($item in @($listed)) {
  $leaf = [string]$item.name
  if ($leaf.Contains('/')) { $leaf = ($leaf -split '/')[-1] }
  if (-not [string]::IsNullOrWhiteSpace($leaf)) { $objectsByName[$leaf] = $item }
}

# Confirmar también que los cuatro originales están presentes.
foreach ($original in $canonical) {
  if (-not $objectsByName.ContainsKey($original.Name)) { throw "No aparece el PDF canónico $($original.Name). Limpieza cancelada." }
  $obj = $objectsByName[$original.Name]
  $actualEtag = ([string]$obj.metadata.eTag).Trim('"')
  $actualBytes = [long]$obj.metadata.size
  if ($actualEtag -ne $original.ETag -or $actualBytes -ne [long]$original.Bytes) {
    throw "El original $($original.Name) no coincide con el inventario validado. Limpieza cancelada."
  }
}

$missing = @()
$mismatch = @()
foreach ($path in $paths) {
  $leaf = ($path -split '/')[-1]
  if (-not $objectsByName.ContainsKey($leaf)) { $missing += $leaf; continue }
  $obj = $objectsByName[$leaf]
  $actualEtag = ([string]$obj.metadata.eTag).Trim('"')
  $actualBytes = [long]$obj.metadata.size
  if ($actualEtag -ne $expected[$leaf].ETag -or $actualBytes -ne [long]$expected[$leaf].Bytes) { $mismatch += $leaf }
}
if ($missing.Count -gt 0) { throw "No encontré $($missing.Count) duplicados en Storage: $($missing -join ', '). No se borró nada." }
if ($mismatch.Count -gt 0) { throw "El ETag/tamaño cambió en: $($mismatch -join ', '). No se borró nada." }

$totalBytes = 0L
foreach ($path in $paths) { $totalBytes += [long]$expected[(($path -split '/')[-1])].Bytes }
Write-Host "Verificación correcta: 34 duplicados y 4 originales coinciden con los ETags/tamaños registrados." -ForegroundColor Green
Write-Host ("Espacio físico candidato: {0:N1} MiB" -f ($totalBytes / 1MB)) -ForegroundColor Green
Write-Host ''
$confirmation = Read-Host 'Para eliminar PERMANENTEMENTE solo estos 34 duplicados, escribe BORRAR 34 DUPLICADOS'
if ($confirmation -cne 'BORRAR 34 DUPLICADOS') {
  Write-Host 'Cancelado. No se eliminó ningún objeto.' -ForegroundColor Yellow
  exit 1
}

# Supabase REST API: DELETE /storage/v1/object/{bucket}, body { prefixes: [...] }.
$deleteBody = @{ prefixes = @($paths) } | ConvertTo-Json -Depth 5
try {
  $deleted = Invoke-RestMethod -Method Delete -Uri $deleteUri -Headers $headers -ContentType 'application/json' -Body $deleteBody -TimeoutSec 120
} catch {
  throw "Storage rechazó la eliminación ($($_.Exception.Message)). Revisa Storage > reference-pdfs antes de reintentar."
}

# Re-listar; no confiar solamente en el código HTTP.
try {
  $after = Invoke-RestMethod -Method Post -Uri $listUri -Headers $headers -ContentType 'application/json' -Body $listBody -TimeoutSec 60
} catch {
  throw 'La eliminación fue enviada, pero no pude verificar el listado final. Revisa Storage > reference-pdfs.'
}
$remaining = @{}
foreach ($item in @($after)) {
  $leaf = [string]$item.name
  if ($leaf.Contains('/')) { $leaf = ($leaf -split '/')[-1] }
  if (-not [string]::IsNullOrWhiteSpace($leaf)) { $remaining[$leaf] = $true }
}
$stillThere = @()
foreach ($path in $paths) { $leaf = ($path -split '/')[-1]; if ($remaining.ContainsKey($leaf)) { $stillThere += $leaf } }
foreach ($original in $canonical) { if (-not $remaining.ContainsKey($original.Name)) { throw "ATENCIÓN: el original $($original.Name) no aparece en el listado posterior. Detén nuevas operaciones y revisa Storage." } }
if ($stillThere.Count -gt 0) { throw "La API respondió, pero siguen apareciendo $($stillThere.Count) duplicados. No repitas la operación; revisa Storage." }

Write-Host ''
Write-Host 'LIMPIEZA COMPLETADA: los 34 duplicados ya no aparecen en Storage.' -ForegroundColor Green
Write-Host 'Los cuatro PDFs canónicos siguen presentes. No se tocaron tablas SQL ni documentos OmegaX.' -ForegroundColor Green
