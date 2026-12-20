@echo off
setlocal
cd /d "%~dp0"
where mvn >nul 2>&1 || (
  echo Install JDK 21 and Maven 3.9 and reopen this window.
  pause
  exit /b 1
)
for /d %%D in ("Doc\*") do for /d %%B in ("%%~fD\3-*") do (
  pushd "%%~fB"
  call mvn clean package
  if errorlevel 1 goto failed
  copy /y "target\travel.jar" "..\travel.jar" || goto failed
  popd
  echo Build succeeded. Open start.bat or AI.bat in the project folder.
  pause
  exit /b 0
)
:failed
echo Build failed. Check the project structure and Maven output.
pause
exit /b 1
