@echo off
cd /d "%~dp0"
echo Membuat installer Solace dari folder solace-remake...
echo Tutup dulu aplikasi Solace kalau sedang terbuka.
pause
if not exist node_modules call npm install
call npm run build
if errorlevel 1 (
  echo.
  echo BUILD GAGAL. Baca pesan error di atas.
  pause
  exit /b 1
)
echo.
echo SELESAI! Installer ada di folder dist.
start "" "%~dp0dist"
pause
