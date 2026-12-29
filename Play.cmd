@echo off
setlocal
cd /d "%~dp0"
title The Last Frequency
where node.exe >nul 2>&1
if errorlevel 1 (
  echo Install Node.js 22.12 or later from nodejs.org to start the game.
  pause
  exit /b 1
)
node game/launch.mjs
if errorlevel 1 pause
