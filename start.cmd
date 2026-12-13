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
set NEED_SCENERY=0
if not exist data\cache\manifest.json set NEED_SCENERY=1
rem A failed download leaves incomplete.txt next to its manifest: fetch again, it resumes.
if exist data\cache\incomplete.txt set NEED_SCENERY=1
if "%NEED_SCENERY%"=="1" (
  echo Downloading Seattle 3D scenery data: about 100 MB, 2-4 minutes, first run only...
  call npm run fetch:scenery
  if errorlevel 1 (
    echo Scenery download failed. Run start.cmd again to resume.
    pause
    exit /b 1
  )
)
call npm run dev -- --open
if errorlevel 1 (
  echo.
  echo The game did not start. If it says another Vite dev process is running,
  echo the game is already up: open http://localhost:5173/ in your browser.
  pause
)
