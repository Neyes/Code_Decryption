#!/bin/bash
# 용인고 야자실 괴담 서버 (macOS): 더블클릭하면 설치 후 서버를 켜고 브라우저를 엽니다.
cd "$(dirname "$0")" || exit 1
if ! command -v node >/dev/null 2>&1; then
  echo "[!] Node.js가 설치되어 있지 않아요. https://nodejs.org 에서 LTS 버전을 설치해 주세요."
  read -r -p "엔터를 누르면 닫혀요."
  exit 1
fi
if [ ! -d node_modules ]; then
  echo "처음 실행이라 필요한 파일을 설치하는 중이에요..."
  npm install || { echo "[!] 설치에 실패했어요."; read -r -p "엔터를 누르면 닫혀요."; exit 1; }
fi
echo "서버를 켜는 중이에요. 이 창을 닫으면 게임 서버가 꺼져요. 끝낼 때는 Ctrl+C."
(sleep 3; open "http://localhost:${PORT:-3000}") &
npm start
