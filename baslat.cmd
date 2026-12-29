@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Pharmaceus deneme sunucusu
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo   Bu bilgisayarda Node.js yok. https://nodejs.org adresinden LTS sürümünü kurup yeniden deneyin.
  echo.
  pause
  exit /b 1
)
node araclar\sunucu.mjs %*
pause
