@echo off
setlocal
cd /d "%~dp0"
where ollama >nul 2>&1
if errorlevel 1 (
 echo Install Ollama at https://ollama.com/download/windows and launch it first.
 pause
 exit /b 1
)
set TRIP_MODEL=qwen2.5:0.5b
ollama show %TRIP_MODEL% >nul 2>&1
if errorlevel 1 (
 ollama pull %TRIP_MODEL%
 if errorlevel 1 (
  echo Check Ollama service and internet. Use start.bat for offline mode.
  pause
  exit /b 1
 )
)
call start.bat
