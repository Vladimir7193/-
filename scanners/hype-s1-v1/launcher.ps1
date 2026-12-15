param([string]$ImportFile = "", [string]$Symbol = "HYPEUSDT")
# Windows PowerShell 5.1+. Saved as UTF-8 with BOM for Cyrillic paths/messages.
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version 2.0

function Test-NodeVersion([string] $Executable) {
    try {
        $version = & $Executable --version 2>$null
        return ($LASTEXITCODE -eq 0 -and "$version" -match '^v(\d+)\.' -and [int]$Matches[1] -ge 22)
    } catch { return $false }
}

function Get-LocalRuntime([string] $RuntimeRoot) {
    if (Test-Path -LiteralPath $RuntimeRoot) {
        $folders = @(Get-ChildItem -LiteralPath $RuntimeRoot -Directory -Filter 'node-v*-win-*' |
            Sort-Object LastWriteTime -Descending)
        foreach ($folder in $folders) {
            $node = Join-Path $folder.FullName 'node.exe'
            $npm = Join-Path $folder.FullName 'npm.cmd'
            if ((Test-Path -LiteralPath $npm) -and (Test-NodeVersion $node)) {
                return @{ Node = $node; Npm = $npm }
            }
        }
    }
    return $null
}

function Install-PortableNode([string] $RuntimeRoot) {
    Write-Host ''
    Write-Host 'Нужен Node.js версии 22 или новее (вместе с npm).'
    Write-Host 'Разрешить скачать официальный Node.js LTS с https://nodejs.org?'
    Write-Host 'Он будет распакован только в .runtime рядом с программой, без администратора.'
    Write-Host 'Системные программы и постоянный PATH изменены не будут.'
    $answer = Read-Host 'Для согласия введите Y (любая другая строка — отказ)'
    if ($answer.Trim() -ine 'Y') {
        throw 'Загрузка отменена. Установите Node.js 22+ с npm самостоятельно или разрешите переносимую установку при следующем запуске.'
    }
    if (-not [Environment]::Is64BitOperatingSystem) {
        throw 'Автоматическая установка рассчитана на 64-разрядную Windows x64/ARM64. Эта ОС не поддерживается.'
    }
    $architecture = $env:PROCESSOR_ARCHITECTURE
    if ($env:PROCESSOR_ARCHITEW6432) { $architecture = $env:PROCESSOR_ARCHITEW6432 }
    switch ($architecture.ToUpperInvariant()) {
        'ARM64' { $arch = 'arm64' }
        'AMD64' { $arch = 'x64' }
        default { throw 'Не удалось определить поддерживаемую архитектуру Windows (x64/ARM64).' }
    }
    [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
    New-Item -ItemType Directory -Path $RuntimeRoot -Force | Out-Null
    $work = Join-Path $RuntimeRoot ('.download-' + [Guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Path $work | Out-Null
    try {
        Write-Host 'Получаю список официальных выпусков Node.js LTS...'
        $releases = Invoke-RestMethod -Uri 'https://nodejs.org/dist/index.json' -TimeoutSec 120
        $release = @($releases | Where-Object {
            $_.lts -and $_.version -match '^v\d+\.\d+\.\d+$' -and
            [int]($_.version.Substring(1).Split('.')[0]) -ge 22 -and
            $_.files -contains "win-$arch-zip"
        } | Sort-Object { [Version]$_.version.Substring(1) } -Descending | Select-Object -First 1)
        if ($release.Count -ne 1) { throw 'В официальном списке не найден подходящий Node.js LTS ZIP.' }
        $version = [string]$release[0].version
        $name = "node-$version-win-$arch"
        $zipName = "$name.zip"
        $base = "https://nodejs.org/dist/$version"
        $zip = Join-Path $work $zipName
        $sumsPath = Join-Path $work 'SHASUMS256.txt'
        Write-Host "Загружаю $zipName..."
        Invoke-WebRequest -UseBasicParsing -Uri "$base/$zipName" -OutFile $zip -TimeoutSec 300
        Invoke-WebRequest -UseBasicParsing -Uri "$base/SHASUMS256.txt" -OutFile $sumsPath -TimeoutSec 120
        $pattern = '^(?<hash>[0-9a-fA-F]{64})\s+\*?' + [regex]::Escape($zipName) + '$'
        $expected = $null
        foreach ($line in (Get-Content -LiteralPath $sumsPath)) {
            if ($line -match $pattern) { $expected = $Matches['hash']; break }
        }
        if (-not $expected) { throw 'В официальном SHASUMS256.txt отсутствует контрольная сумма ZIP.' }
        $actual = (Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash
        if ($actual -ine $expected) { throw 'Контрольная сумма ZIP не совпала. Распаковка отменена.' }
        Write-Host 'SHA-256 совпал. Распаковываю переносимый Node.js...'
        Expand-Archive -LiteralPath $zip -DestinationPath $work -Force
        $extracted = Join-Path $work $name
        $node = Join-Path $extracted 'node.exe'
        $npm = Join-Path $extracted 'npm.cmd'
        if (-not ((Test-Path -LiteralPath $npm) -and (Test-NodeVersion $node))) {
            throw 'Распакованный Node.js не запускается или npm отсутствует. Проверьте поддержку вашей версии Windows.'
        }
        $destination = Join-Path $RuntimeRoot $name
        if (Test-Path -LiteralPath $destination) { Remove-Item -LiteralPath $destination -Recurse -Force }
        Move-Item -LiteralPath $extracted -Destination $destination
        return @{ Node = (Join-Path $destination 'node.exe'); Npm = (Join-Path $destination 'npm.cmd') }
    } catch {
        throw ('Не удалось подготовить Node.js: ' + $_.Exception.Message + ' Проверьте интернет, доступ к nodejs.org и возможность записи в папку программы; затем повторите запуск.')
    } finally {
        if (Test-Path -LiteralPath $work) { Remove-Item -LiteralPath $work -Recurse -Force -ErrorAction SilentlyContinue }
    }
}

try {
    Set-Location -LiteralPath $PSScriptRoot
    Write-Host 'Bybit Scanner — локальный запуск'
    if (-not ((Test-Path -LiteralPath 'package.json') -and (Test-Path -LiteralPath 'server.mjs'))) {
        throw 'Не найдены package.json / server.mjs. Сначала полностью распакуйте архив, не запускайте BAT внутри ZIP.'
    }
    $runtime = $null
    $systemNode = Get-Command node.exe -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($systemNode -and (Test-NodeVersion $systemNode.Source)) {
        $npm = Join-Path (Split-Path -Parent $systemNode.Source) 'npm.cmd'
        if (Test-Path -LiteralPath $npm) { $runtime = @{ Node = $systemNode.Source; Npm = $npm } }
    }
    $runtimeRoot = Join-Path $PSScriptRoot '.runtime'
    if (-not $runtime) { $runtime = Get-LocalRuntime $runtimeRoot }
    if (-not $runtime) { $runtime = Install-PortableNode $runtimeRoot }
    $env:PATH = (Split-Path -Parent $runtime.Node) + [IO.Path]::PathSeparator + $env:PATH
    Write-Host ('Node.js: ' + (& $runtime.Node --version))
    Write-Host 'Проверяю и устанавливаю зависимости npm (при первом запуске нужен интернет)...'
    if (Test-Path -LiteralPath 'package-lock.json') {
        & $runtime.Npm ci --omit=dev --no-audit --no-fund
    } else {
        & $runtime.Npm install --omit=dev --no-audit --no-fund
    }
    if ($LASTEXITCODE -ne 0) {
        throw 'Установка зависимостей npm завершилась ошибкой. Проверьте интернет, доступ к registry.npmjs.org и права записи; не удаляйте lock-файл для обхода ошибки.'
    }
    Write-Host ''
    Write-Host 'Запускаю сканер. Окно браузера откроется после готовности локального сервера.'
    Write-Host 'Не закрывайте это окно: закрытие останавливает сканер. Остановка: Ctrl+C.'
    if ($ImportFile) {
        & $runtime.Node (Join-Path $PSScriptRoot 'replay.mjs') $ImportFile $Symbol
    } else {
        & $runtime.Node (Join-Path $PSScriptRoot 'server.mjs')
    }
    if ($LASTEXITCODE -ne 0) { throw "Сканер остановился с кодом $LASTEXITCODE. Смотрите сообщение выше." }
} catch {
    Write-Host ''
    Write-Host ('ОШИБКА: ' + $_.Exception.Message) -ForegroundColor Red
    Write-Host 'При передаче диагностики не отправляйте токен, chat_id, пароль или полный URL прокси.'
    Read-Host 'Нажмите Enter, чтобы закрыть окно' | Out-Null
    exit 1
}
