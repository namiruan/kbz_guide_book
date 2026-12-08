#!/bin/bash
# 더블클릭하면 out/booklet.jsx 를 Illustrator 에서 실행한다.
# (처음 한 번은 오른쪽 클릭 → 열기 로 열어야 할 수 있다)
cd "$(dirname "$0")"
JSX="$PWD/out/booklet.jsx"

if [ ! -f "$JSX" ]; then
  echo "변환본이 없습니다: $JSX"
  echo "먼저 ./convert.sh 를 돌리세요."
  echo; read -n 1 -s -r -p "아무 키나 누르면 닫힙니다"; exit 1
fi

if ! osascript -e 'tell application "System Events" to (name of processes) contains "Adobe Illustrator"' | grep -q true; then
  echo "Illustrator 를 켭니다…"
  open -a "Adobe Illustrator"
  until osascript -e 'tell application "System Events" to (name of processes) contains "Adobe Illustrator"' | grep -q true; do sleep 2; done
  sleep 8
fi

echo "실행: $JSX"
echo "12면이라 몇 분 걸립니다. 창을 닫지 마세요."
# AppleEvent 기본 응답 대기는 120초다. 12면은 그보다 오래 걸리므로 늘려 준다.
osascript <<OSA
with timeout of 1800 seconds
  tell application "Adobe Illustrator" to do javascript file "$JSX"
end timeout
OSA
rc=$?
echo
if [ $rc -eq 0 ]; then
  echo "끝났습니다. out/ 에 booklet.ai 와 booklet.pdf 가 생깁니다."
  echo "변환 보고서: out/booklet.jsx.report.md"
else
  echo "실행 중 문제가 있었습니다. Illustrator 의 자바스크립트 콘솔을 확인해 주세요."
fi
read -n 1 -s -r -p "아무 키나 누르면 닫힙니다"
