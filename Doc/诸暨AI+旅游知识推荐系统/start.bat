@echo off
setlocal
cd /d "%~dp0"
where java >nul 2>&1
if errorlevel 1 (
 echo Please install Java 21 and reopen this file.
 echo winget install -e --id EclipseAdoptium.Temurin.21.JDK
 pause
 exit /b 1
)
if not exist travel.jar (
 echo Extract the entire zip first. Missing travel.jar.
 pause
 exit /b 1
)
echo Open http://127.0.0.1:8096 after startup. Press Ctrl+C to stop.
start "" /b powershell.exe -NoProfile -Command "for($i=0;$i -lt 45;$i++){try{if((Invoke-WebRequest -UseBasicParsing 'http://127.0.0.1:8096/api/spots' -TimeoutSec 2).StatusCode -eq 200){Start-Process 'http://127.0.0.1:8096';break}}catch{};Start-Sleep 1}"
java -jar travel.jar
pause
