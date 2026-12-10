@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js was not found. Please install Node.js from https://nodejs.org and run this again.
  pause
  exit /b 1
)
if not exist node_modules (
  echo Installing dependencies, this can take a minute...
  call npm install
  if errorlevel 1 (
    echo npm install failed.
    pause
    exit /b 1
  )
)
call npm run dev -- --open
if errorlevel 1 (
  echo.
  echo The game did not start. If it says another Vite dev process is running,
  echo the game is already up: open http://localhost:5173/?tiles=off in your browser.
  pause
)
