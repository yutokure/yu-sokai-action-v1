@echo off
rem One-click build launcher for Windows + Android (build-all.ps1)
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0build-all.ps1" %*
exit /b %ERRORLEVEL%
