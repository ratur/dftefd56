@echo off
rem Doppio clic: risolve di notte i flop della libreria (tools\presolvi.mjs).
rem Usa tutti i core meno uno. Si puo' chiudere quando si vuole: riparte da dove era.
rem Mentre lavora Windows non va in sospensione (lo schermo invece puo' spegnersi).
cd /d "%~dp0.."
title GTO Trainer - pre-risoluzione dei flop
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js non trovato: installalo da https://nodejs.org e riprova.
  pause
  exit /b 1
)
set /a PROCESSI=%NUMBER_OF_PROCESSORS%-1
if %PROCESSI% LSS 1 set PROCESSI=1
echo Avvio con %PROCESSI% processi di calcolo. Per fermare: chiudi la finestra o Ctrl+C.
echo.
node tools\presolvi.mjs --processi %PROCESSI% %*
echo.
echo Finito (o interrotto). I risultati sono in dati\flop.
pause
