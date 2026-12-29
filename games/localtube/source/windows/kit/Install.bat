@echo off
rem locatube installer. Produced by Jack Orville Rose Jr
rem Installs into the folder this file is run from, and takes out any earlier version first.
setlocal EnableExtensions DisableDelayedExpansion
title locatube
cd /d "%~dp0"
set "HERE=%~dp0locatube"
set "KEY=HKCU\Software\locatube"
if not exist "%HERE%\locatube.exe" (
  echo Please unzip the whole folder first, then run Install.bat again.
  pause
  exit /b 1
)
echo Installing locatube into:
echo   %HERE%
taskkill /im locatube.exe /f >nul 2>&1
ping -n 2 127.0.0.1 >nul
rem Your folder list, favorites and places live in AppData and are never touched here.
set "OLD="
for /f "tokens=2,*" %%a in ('reg query "%KEY%" /v InstallDir 2^>nul ^| find "REG_SZ"') do set "OLD=%%b"
if not defined OLD goto fresh
if /i "%OLD%"=="%HERE%" goto fresh
if /i not "%OLD:~-9%"=="\locatube" goto fresh
if not exist "%OLD%\locatube.exe" goto fresh
if not exist "%OLD%\resources\app\web\player.js" goto fresh
echo Removing the earlier version from:
echo   %OLD%
rmdir /s /q "%OLD%"
:fresh
reg delete "HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall\locatube" /f >nul 2>&1
reg add "%KEY%" /v InstallDir /t REG_SZ /d "%HERE%" /f >nul
set "LT_EXE=%HERE%\locatube.exe"
set "LT_DIR=%HERE%"
powershell -NoProfile -ExecutionPolicy Bypass -Command "$w=New-Object -ComObject WScript.Shell; foreach($d in [Environment]::GetFolderPath('Desktop'),[Environment]::GetFolderPath('Programs')){ $s=$w.CreateShortcut((Join-Path $d 'locatube.lnk')); $s.TargetPath=$env:LT_EXE; $s.WorkingDirectory=$env:LT_DIR; $s.IconLocation=$env:LT_EXE+',0'; $s.Description='Your own videos, as TV channels'; $s.Save() }"
if errorlevel 1 echo The shortcuts could not be made. You can still open locatube.exe yourself.
echo.
echo Done. Look for locatube on your desktop or in the Start menu.
pause
