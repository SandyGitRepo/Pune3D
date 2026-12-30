@echo off
cd /d "%~dp0"
set "PY=C:\Users\Admin\anaconda3\python.exe"
if not exist "%PY%" set "PY=python"
netstat -ano | findstr ":8041 " | findstr "LISTENING" >nul
if %errorlevel%==0 (
  echo Pune 3D is already running at http://127.0.0.1:8041/
  start "" http://127.0.0.1:8041/v45/
  exit /b 0
)
start "" cmd /c "timeout /t 2 >nul & start http://127.0.0.1:8041/v45/"
echo Pune 3D is running at http://127.0.0.1:8041/   (close this window to stop)
"%PY%" -m http.server 8041 --bind 127.0.0.1
pause
