@echo off
setlocal
cd /d "%~dp0"
curl.exe --silent --output NUL --fail --max-time 2 http://127.0.0.1:5848/editor.html
if not errorlevel 1 (
  echo Humanoit is already running at http://127.0.0.1:5848/editor.html
  start "" "http://127.0.0.1:5848/editor.html"
  exit /b 0
)
if not exist ".tools\humanoit\package.json" (
  echo Humanoit is missing from .tools\humanoit.
  echo See docs\humanoit-workflow.md.
  pause
  exit /b 1
)
set "NODE_OPTIONS=--max-old-space-size=4096"
set "HUMANOIT_HOME=%~dp0.tools\HumanoitAssets"
echo Starting Humanoit preview.
echo When it says ready, open http://127.0.0.1:5848/editor.html
cd /d ".tools\humanoit"
npm.cmd run dev:petite -- --host 127.0.0.1 --port 5848 --strictPort
if errorlevel 1 pause
