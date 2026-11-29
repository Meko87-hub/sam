@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo.
echo  Запуск приложения. Не закрывайте это окно, пока пользуетесь приложением.
echo.
echo  На этом компьютере откройте в браузере:   http://localhost:8000
echo.
echo  На планшете или телефоне в той же сети Wi-Fi откройте адрес:
for /f "tokens=2 delims=:" %%a in (ipconfig | findstr /c:IPv4) do echo      http://%%a:8000
echo  (уберите пробел после http://)
echo.
where python >nul 2>nul
if errorlevel 1 (
  echo  Python не найден. Откройте файл index.html двойным щелчком: на компьютере приложение работает и так.
  pause
  exit /b 1
)
start "" http://localhost:8000
python -m http.server 8000
pause
