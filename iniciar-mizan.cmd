@echo off
rem Dois cliques: liga o Mizan (busca ao vivo) e abre no navegador.
cd /d "%~dp0"
title Mizan - pese antes de comprar
if not exist node_modules\playwright-core (
  echo Instalando dependencias pela primeira vez...
  call npm install --no-fund --no-audit
)
start "" http://localhost:5180
node scripts\servidor.mjs
pause
