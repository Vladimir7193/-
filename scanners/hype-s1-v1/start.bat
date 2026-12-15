@echo off
setlocal
cd /d "%~dp0"
if errorlevel 1 (
  echo Cannot open the scanner folder. Extract the ZIP to a local writable folder.
  pause
  exit /b 1
)
where powershell.exe >nul 2>&1
if errorlevel 1 (
  echo Windows PowerShell is required to start the scanner.
  pause
  exit /b 1
)
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0launcher.ps1"
set "SCANNER_EXIT=%ERRORLEVEL%"
exit /b %SCANNER_EXIT%
