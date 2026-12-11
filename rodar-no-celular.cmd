@echo off
rem Roda o APK do Mizan num celular Android e espelha a tela aqui no PC (scrcpy).
rem Este PC e Windows ARM (Snapdragon): o Google nao oferece o Android Emulator para ele,
rem entao o "emulador" e o seu proprio celular, mostrado numa janela do Windows.
setlocal
cd /d "%~dp0"
set "ADB=%~dp0.tooling\android-sdk\platform-tools\adb.exe"
for /d %%D in ("%~dp0.tooling\scrcpy\scrcpy-*") do set "SCRCPY=%%D\scrcpy.exe"
set "APK=%~dp0android\app\build\outputs\apk\debug\app-debug.apk"
if exist "%APK%" goto apk_pronto
set "APK="
for /f "delims=" %%A in ('dir /b /a-d /o-d "%~dp0output\mizan-android-beta*.apk" 2^>nul') do if not defined APK set "APK=%~dp0output\%%A"
if not defined APK (
  echo  Nenhum APK encontrado. Compile o app ou baixe a ultima versao para output.
  exit /b 1
)
:apk_pronto

echo.
echo  === Mizan no celular, espelhado no PC ===
echo.
"%ADB%" start-server >nul 2>&1
"%ADB%" devices | findstr /r /c:"device$" >nul
if %errorlevel%==0 goto instalar

echo  Nenhum celular conectado. Escolha como conectar:
echo.
echo   [1] Cabo USB  - no celular: Configuracoes ^> Sobre o telefone ^> toque 7x em "Numero da versao";
echo                   depois Opcoes do desenvolvedor ^> ligue "Depuracao USB". Conecte o cabo e aceite o aviso.
echo   [2] Wi-Fi     - (Android 11+) Opcoes do desenvolvedor ^> "Depuracao por Wi-Fi" ^> "Parear com codigo".
echo.
set /p ESCOLHA=  Digite 1 ou 2 e Enter:
if "%ESCOLHA%"=="2" goto wifi
echo  Conecte o cabo e aceite "Permitir depuracao USB" no celular...
"%ADB%" wait-for-device
goto instalar

:wifi
echo.
set /p PAREAR=  Endereco de PAREAMENTO mostrado no celular (ex.: 192.168.0.10:37123):
set /p CODIGO=  Codigo de 6 digitos:
"%ADB%" pair %PAREAR% %CODIGO%
set /p CONECTAR=  Endereco de CONEXAO da tela "Depuracao por Wi-Fi" (ex.: 192.168.0.10:41567):
"%ADB%" connect %CONECTAR%
"%ADB%" wait-for-device

:instalar
echo.
echo  Instalando o APK...
"%ADB%" install -r "%APK%"
if errorlevel 1 (
  echo  Falhou a instalacao. Se ja existe outra versao do Mizan assinada de outro jeito, desinstale-a no celular e rode de novo.
  pause
  exit /b 1
)
echo  Abrindo o Mizan no celular...
"%ADB%" shell am start -n com.mizan.app/.MainActivity >nul
echo  Espelhando a tela aqui no PC (use mouse e teclado; feche a janela para sair)...
start "" "%SCRCPY%" --window-title "Mizan - celular" --stay-awake --turn-screen-off
endlocal
