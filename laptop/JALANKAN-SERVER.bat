@echo off
rem Menyalakan server Solace untuk main bareng. Dunianya disimpan di folder dunia-server.
cd /d "%~dp0"
set "APP=%~dp0dist\win-unpacked\Solace.exe"
if not exist "%APP%" (
  echo Aplikasi servernya belum ada di folder dist.
  echo Jalankan BUILD-APP.bat dulu, lalu coba lagi.
  pause
  exit /b 1
)
set "SOLACE_SERVER_DIR=%~dp0dunia-server"
start "" "%APP%" --server
