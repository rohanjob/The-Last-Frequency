@echo off
setlocal
cd /d "%~dp0"
title The Last Frequency
if exist "The-Last-Frequency-realistic.html" (
  start "" "%~dp0The-Last-Frequency-realistic.html"
  exit /b 0
)
if not exist "game\dist\index.html" (
  echo To play offline, run npm ci and npm run portable in this folder.
  echo Opening The Last Frequency online...
  start "" "https://the-last-frequency-opal.vercel.app/"
  exit /b 0
)
where node.exe >nul 2>&1
if errorlevel 1 (
  echo Install Node.js 22.12 or later from nodejs.org to start the game.
  pause
  exit /b 1
)
node game/launch.mjs
if errorlevel 1 pause
