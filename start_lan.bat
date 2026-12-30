@echo off
title La Porteuse - Serveur Multijoueur LAN (Colyseus 0.18 + Node.js)
cd /d "%~dp0"
setlocal

if "%PORT%"=="" set "PORT=8765"
if not "%~1"=="" set "PORT=%~1"

echo.
echo ====================================================================
echo   LA PORTEUSE - DEMARRAGE SERVEUR MULTIJOUEUR COLYSEUS 0.18 (LAN)
echo ====================================================================
echo.

powershell -NoProfile -Command "try { $r = Invoke-RestMethod -Uri 'http://127.0.0.1:%PORT%/api/info' -TimeoutSec 1; Write-Host ('  Serveur DEJA ACTIF (' + $r.engine + ' ' + $r.colyseusVersion + ') : http://' + $r.ip + ':' + $r.port + '/LaPorteuse.html') -ForegroundColor Green; exit 0 } catch { exit 1 }"
if %errorlevel%==0 (
  echo.
  echo   Rien a relancer : ouvre cette adresse sur ton PC ou ton telephone.
  echo.
  pause
  exit /b 0
)

set "NODE_BIN=node"
where node >nul 2>&1
if not %errorlevel%==0 (
  if exist "C:\Program Files\nodejs\node.exe" (
    set "NODE_BIN=C:\Program Files\nodejs\node.exe"
  ) else (
    echo   [ERREUR] Node.js introuvable. Installe Node.js LTS depuis https://nodejs.org/
    pause
    exit /b 1
  )
)

if not exist "node_modules\@colyseus\core" (
  echo   Installation des dependances Colyseus 0.18...
  call npm install --ignore-scripts
  if not %errorlevel%==0 (
    echo   [ERREUR] Echec npm install.
    pause
    exit /b 1
  )
)

if not exist "client\colyseus-client.bundle.js" (
  echo   Generation du bundle client Colyseus 0.18...
  "%NODE_BIN%" scripts\build-client.js
)

echo   Lancement du serveur autoritaire sur le port %PORT%...
echo   (Astuce : execute setup_firewall.ps1 en Administrateur si un telephone ne peut pas se connecter.)
echo.
"%NODE_BIN%" server\index.js
pause
