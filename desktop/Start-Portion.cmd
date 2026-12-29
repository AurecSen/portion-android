@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Install Node.js 22 or newer from https://nodejs.org and try again.
  pause
  exit /b 1
)
if exist "%~dp0Portion-1.2-PC.html" (
  set "PORTION_PREVIEW_FILE=%~dp0Portion-1.2-PC.html"
) else (
  node ..\build.mjs
  if errorlevel 1 exit /b 1
)
node preview.cjs --open
if errorlevel 1 pause
