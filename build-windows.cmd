@echo off
rem One-click Windows-only build launcher (build-all.ps1 -WindowsOnly)
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0build-all.ps1" -WindowsOnly %*
exit /b %ERRORLEVEL%
