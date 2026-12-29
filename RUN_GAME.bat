@echo off
setlocal
cd /d "%~dp0"
echo ========================================
echo   MINI CITY - BUILD YOUR WORLD
echo ========================================
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js was not found. Install Node.js 22 LTS from https://nodejs.org/ and run this file again.
  pause
  exit /b 1
)
if not exist "node_modules" (
  echo Installing game dependencies. This requires an internet connection...
  call npm install
  if errorlevel 1 (
    echo Dependency installation failed. Check your internet connection and try again.
    pause
    exit /b 1
  )
)
echo Starting Mini City...
call npm run dev
pause
