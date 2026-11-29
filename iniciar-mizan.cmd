@echo off
rem Dois cliques: liga o Mizan (busca ao vivo) e abre no navegador.
cd /d "%~dp0"
if not exist node_modules\playwright-core (
  echo Instalando dependencias pela primeira vez...
  call npm install --no-fund --no-audit
)
powershell -NoProfile -Command "if (Get-NetTCPConnection -LocalPort 5180 -State Listen -ErrorAction SilentlyContinue) { exit 0 } else { exit 1 }"
if %errorlevel%==0 (
  echo Mizan ja esta ligado.
) else (
  wscript "%~dp0scripts\mizan-oculto.vbs"
  timeout /t 3 >nul
)
start "" http://localhost:5180
