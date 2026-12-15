$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$file = Read-Host 'Bybit CSV or CSV.GZ full path (without quotes)'
$symbol = Read-Host 'Symbol, e.g. HYPEUSDT'
if (-not (Test-Path -LiteralPath $file -PathType Leaf)) { throw 'File not found' }
& (Join-Path $PSScriptRoot 'launcher.ps1') -ImportFile $file -Symbol $symbol.ToUpperInvariant()
Read-Host 'Press Enter to close'
