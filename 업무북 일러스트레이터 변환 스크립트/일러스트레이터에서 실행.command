#!/bin/bash
# 더블클릭하면 out/ 안의 변환본을 Illustrator 에서 실행한다.
# (처음 한 번은 오른쪽 클릭 → 열기 로 열어야 할 수 있다)
cd "$(dirname "$0")"

# 책자마다 제 폴더에 들어 있다. out/<책자이름>/<책자이름>.jsx
shopt -s nullglob
JSXS=(out/*/*.jsx)
shopt -u nullglob

if [ ${#JSXS[@]} -eq 0 ]; then
  echo "변환본이 없습니다."
  echo "먼저 ./convert.sh 를 돌리세요."
  echo; read -n 1 -s -r -p "아무 키나 누르면 닫힙니다"; exit 1
fi

if [ ${#JSXS[@]} -eq 1 ]; then
  JSX="$PWD/${JSXS[0]}"
else
  echo "변환본이 여러 개 있습니다. 어느 것을 돌릴까요?"
  echo
  for i in "${!JSXS[@]}"; do
    f="${JSXS[$i]}"
    printf "  %d) %s\n" "$((i+1))" "$(basename "$(dirname "$f")")"
  done
  echo
  read -r -p "번호: " n
  case "$n" in
    ''|*[!0-9]*) echo "번호가 아닙니다."; read -n 1 -s -r -p "아무 키나 누르면 닫힙니다"; exit 1 ;;
  esac
  if [ "$n" -lt 1 ] || [ "$n" -gt ${#JSXS[@]} ]; then
    echo "그런 번호는 없습니다."; read -n 1 -s -r -p "아무 키나 누르면 닫힙니다"; exit 1
  fi
  JSX="$PWD/${JSXS[$((n-1))]}"
fi

DIR="$(dirname "$JSX")"
NAME="$(basename "$JSX" .jsx)"

if ! osascript -e 'tell application "System Events" to (name of processes) contains "Adobe Illustrator"' | grep -q true; then
  echo "Illustrator 를 켭니다…"
  open -a "Adobe Illustrator"
  until osascript -e 'tell application "System Events" to (name of processes) contains "Adobe Illustrator"' | grep -q true; do sleep 2; done
  sleep 8
fi

echo "실행: $NAME"
echo "면 수에 따라 몇 분 걸립니다. 창을 닫지 마세요."
# AppleEvent 기본 응답 대기는 120초다. 그보다 오래 걸리므로 늘려 준다.
osascript <<OSA
with timeout of 1800 seconds
  tell application "Adobe Illustrator" to do javascript file "$JSX"
end timeout
OSA
rc=$?
echo
if [ $rc -eq 0 ]; then
  echo "끝났습니다. 아래 자리에 있습니다."
  echo "  $DIR/$NAME.ai"
  echo "  $DIR/$NAME.pdf"
  echo "변환 보고서: $DIR/$NAME.jsx.report.md"
else
  echo "실행 중 문제가 있었습니다. Illustrator 의 자바스크립트 콘솔을 확인해 주세요."
fi
read -n 1 -s -r -p "아무 키나 누르면 닫힙니다"
