@echo off
rem Abre a janela do Chrome do Mizan para voce entrar na sua conta do Mercado Livre (uma vez so).
echo Uma janela do Chrome vai aparecer. Entre na sua conta do Mercado Livre nela (ate 5 minutos).
powershell -NoProfile -Command "try { $r = Invoke-RestMethod 'http://localhost:5180/api/entrar?loja=ml' -TimeoutSec 330; if ($r.ok) { 'Pronto: Mercado Livre conectado com a sua conta.' } else { 'Nao concluiu: ' + $r.erro } } catch { 'O Mizan nao esta ligado. Rode iniciar-mizan.cmd primeiro.' }"
pause
