@echo off
chcp 65001 >nul
title 용인고 야자실 괴담 서버
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo [!] Node.js가 설치되어 있지 않아요.
  echo     https://nodejs.org 에서 LTS 버전을 설치한 뒤 이 파일을 다시 실행해 주세요.
  echo.
  pause
  exit /b 1
)
if not exist node_modules (
  echo 처음 실행이라 필요한 파일을 설치하는 중이에요. 1~2분 걸릴 수 있어요...
  call npm install
  if errorlevel 1 (
    echo [!] 설치에 실패했어요. 인터넷 연결을 확인하고 다시 실행해 주세요.
    pause
    exit /b 1
  )
)
echo.
echo 서버를 켜는 중이에요. 잠시 뒤 브라우저가 열려요.
echo 이 창을 닫으면 게임 서버가 꺼져요. 끝낼 때는 Ctrl+C 를 누르세요.
echo.
start "" /min cmd /c "timeout /t 3 /nobreak >nul && start http://localhost:3000"
call npm start
pause
