@echo off
setlocal
cd /d "%~dp0"
set "INVENTORY_DATA_DIR=%LOCALAPPDATA%\InventarioLelosBakery\data"
set "APP_PASSWORD=12345"
if not exist "node_modules" (
  echo Instala Node.js 18 o mas reciente y ejecuta npm install en esta carpeta primero.
  pause
  exit /b 1
)
start "InventarioLelosBakery - servidor" /min cmd /k "npm start"
timeout /t 3 /nobreak >nul
start "" "http://localhost:3000"
exit /b 0
