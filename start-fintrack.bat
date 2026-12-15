@echo off
title FinTrack AI - Smart Finance Agent
cd /d "%~dp0"
set "PATH=C:\Users\lenovo\AppData\Roaming\fnm\node-versions\v26.13.1\installation;%PATH%"
echo ===================================================
echo   FinTrack AI - Bank Jago & Livin' Finance Agent
echo ===================================================
echo.
echo Menjalankan server di http://localhost:3456 ...
start "" http://localhost:3456
node server/index.js
pause
