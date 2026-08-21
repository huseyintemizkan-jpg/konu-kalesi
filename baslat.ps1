$ErrorActionPreference = "Continue"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $root
$port = 8080

function Get-LanIps {
  $list = @()
  $addrs = Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
    Where-Object {
      $_.IPAddress -notlike "127.*" -and
      $_.IPAddress -notlike "169.254.*"
    }
  foreach ($a in $addrs) {
    if ($a.IPAddress -like "192.168.*") { $list += $a.IPAddress }
  }
  foreach ($a in $addrs) {
    if ($a.IPAddress -like "10.*" -and $list -notcontains $a.IPAddress) { $list += $a.IPAddress }
  }
  foreach ($a in $addrs) {
    if ($list -notcontains $a.IPAddress) { $list += $a.IPAddress }
  }
  if (-not $list) { $list = @("127.0.0.1") }
  return $list
}

$ips = Get-LanIps
$ip = $ips[0]

try {
  netsh advfirewall firewall delete rule name="Konu Kalesi" | Out-Null
  netsh advfirewall firewall add rule name="Konu Kalesi" dir=in action=allow protocol=TCP localport=$port | Out-Null
  Write-Host "Guvenlik duvari 8080 acildi."
} catch {
  Write-Host "Guvenlik duvari kurali eklenemedi. Gerekirse Windows Defender'da 8080 portunu ac."
}

Write-Host ""
Write-Host "Konu Kalesi - Android"
Write-Host "Bu bilgisayar:   http://localhost:$port"
foreach ($item in $ips) {
  Write-Host ("Android telefon: http://{0}:{1}" -f $item, $port)
}
Write-Host "Telefonda Chrome kullan. Ayni Wi-Fi'de olmalisiniz."
Write-Host "Durdurmak icin Ctrl+C"
Write-Host ""

$python = Get-Command python -ErrorAction SilentlyContinue
$py = Get-Command py -ErrorAction SilentlyContinue
if ($python) {
  python "$root\sunucu.py"
  exit $LASTEXITCODE
}
if ($py) {
  py "$root\sunucu.py"
  exit $LASTEXITCODE
}

Write-Host "Python bulunamadi, yedek sunucu basliyor."
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$port/")
foreach ($item in $ips) {
  try { $listener.Prefixes.Add("http://${item}:$port/") } catch {}
}
$listener.Start()
$mime = @{
  ".html" = "text/html; charset=utf-8"
  ".css"  = "text/css; charset=utf-8"
  ".js"   = "application/javascript; charset=utf-8"
  ".json" = "application/json; charset=utf-8"
  ".png"  = "image/png"
  ".svg"  = "image/svg+xml"
}

try {
  while ($listener.IsListening) {
    $ctx = $listener.GetContext()
    $reqPath = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath)
    if ($reqPath -eq "/api/host") {
      $payload = '{"ip":"' + $ip + '","url":"http://' + $ip + ':' + $port + '"}'
      $bytes = [Text.Encoding]::UTF8.GetBytes($payload)
      $ctx.Response.ContentType = "application/json; charset=utf-8"
      $ctx.Response.Headers.Add("Access-Control-Allow-Origin", "*")
      $ctx.Response.ContentLength64 = $bytes.Length
      $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)
      $ctx.Response.Close()
      continue
    }
    $path = $reqPath.TrimStart("/")
    if ([string]::IsNullOrWhiteSpace($path)) { $path = "index.html" }
    $full = Join-Path $root $path
    $rootFull = (Resolve-Path $root).Path
    try { $fullResolved = (Resolve-Path $full -ErrorAction Stop).Path } catch { $fullResolved = $null }
    if (-not $fullResolved -or -not $fullResolved.StartsWith($rootFull)) {
      $ctx.Response.StatusCode = 404
      $ctx.Response.Close()
      continue
    }
    $bytes = [System.IO.File]::ReadAllBytes($fullResolved)
    $ext = [IO.Path]::GetExtension($fullResolved).ToLowerInvariant()
    $ctx.Response.ContentType = $mime[$ext]
    if ($fullResolved.EndsWith("manifest.json")) { $ctx.Response.ContentType = "application/manifest+json" }
    if (-not $ctx.Response.ContentType) { $ctx.Response.ContentType = "application/octet-stream" }
    $ctx.Response.Headers.Add("Access-Control-Allow-Origin", "*")
    $ctx.Response.Headers.Add("Cache-Control", "no-cache")
    $ctx.Response.ContentLength64 = $bytes.Length
    $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)
    $ctx.Response.Close()
  }
} finally {
  $listener.Stop()
}
