@echo off
rem locatube uninstaller. Produced by Jack Orville Rose Jr
setlocal EnableExtensions DisableDelayedExpansion
title locatube
cd /d "%~dp0"
set "HERE=%~dp0locatube"
choice /c YN /m "Remove locatube from this PC"
if errorlevel 2 exit /b 0
taskkill /im locatube.exe /f >nul 2>&1
ping -n 2 127.0.0.1 >nul
powershell -NoProfile -ExecutionPolicy Bypass -Command "foreach($d in [Environment]::GetFolderPath('Desktop'),[Environment]::GetFolderPath('Programs')){ Remove-Item -LiteralPath (Join-Path $d 'locatube.lnk') -ErrorAction SilentlyContinue }"
if exist "%HERE%\resources\app\web\player.js" rmdir /s /q "%HERE%"
reg delete "HKCU\Software\locatube" /f >nul 2>&1
choice /c YN /m "Also forget your folder list, favorites and places in videos"
if errorlevel 2 goto keep
if defined APPDATA if exist "%APPDATA%\locatube\library.json" rmdir /s /q "%APPDATA%\locatube"
echo locatube is gone. Your videos were not touched.
goto end
:keep
echo locatube is gone. Your folder list and favorites are kept in %APPDATA%\locatube
:end
pause
