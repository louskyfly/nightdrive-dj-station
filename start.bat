@echo off
title Nightdrive - DJ Station
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  Node.js n'est pas installe.
  echo  Installez-le depuis https://nodejs.org puis relancez ce fichier.
  echo.
  pause
  exit /b 1
)

echo.
echo  Demarrage de Nightdrive...
echo.

node server.js --open

echo.
echo  Le serveur s'est arrete.
pause
