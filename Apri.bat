@echo off
rem Doppio clic: accende il server di GTO Trainer e apre il browser.
rem Per spegnere chiudi questa finestra (o Ctrl+C).
cd /d "%~dp0"
title GTO Trainer - server
rem apre il browser fra un paio di secondi, quando il server e' gia' su
start "" /b cmd /c "ping -n 3 127.0.0.1 >nul & start "" http://localhost:8150"
python server.py 8150
if errorlevel 1 (
  echo.
  echo Qualcosa non va: Python e' installato? Oppure la porta 8150 e' gia' occupata.
  pause
)
