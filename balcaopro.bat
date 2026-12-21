@echo off
cd /d "%~dp0"
if not exist ".next\BUILD_ID" (
  echo Execute npm run build antes de iniciar o aplicativo.
  pause
  exit /b 1
)
call npm run start
if errorlevel 1 pause
