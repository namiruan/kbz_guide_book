#!/bin/bash
# convert.sh — 캔버스 폴더 하나를 Illustrator 실행용 .jsx 로 끝까지 바꾼다.
#
#   ./convert.sh                     canvas/ 를 읽어 out/ 에 만든다
#   ./convert.sh <캔버스폴더> <결과폴더>
#
# 캔버스 폴더에는 canvas.json, pages/*.dc.html, assets/* 가 있어야 한다.
set -euo pipefail
cd "$(dirname "$0")"

SRC="${1:-canvas}"
OUT="${2:-out}"
NAME="$(python3 -c "import json,sys;print(json.load(open('$SRC/canvas.json'))['title'])" 2>/dev/null || echo booklet)"

command -v node >/dev/null || { echo "node 가 필요합니다."; exit 1; }
[ -f "$SRC/canvas.json" ] || { echo "canvas.json 이 없습니다: $SRC"; exit 1; }

ORDER=$(python3 -c "import json;print(' '.join(json.load(open('$SRC/canvas.json'))['order']))")
TITLES=$(python3 -c "
import json; d=json.load(open('$SRC/canvas.json'))
print(','.join(d['boards'][f]['title'] for f in d['order']))")

echo "── 1/4  캔버스를 렌더해서 좌표 뽑기"
rm -rf "$OUT/ir"; mkdir -p "$OUT/ir"
for f in $ORDER; do
  node dc_extract.js --page "$SRC/pages/$f" --out "$OUT/ir" --assets "$SRC/assets" --scale 1
done

echo "── 2/4  대응표에 없는 색 채우기"
python3 extend_palette.py --ir "$OUT/ir" --palette palette.json --svg "$SRC/assets"

echo "── 3/4  .jsx 만들기"
IRS=$(for f in $ORDER; do echo -n "$OUT/ir/${f%.dc.html}.ir.json "; done)
python3 ir_to_jsx.py --ir $IRS --out "$OUT/booklet.jsx" \
  --ai booklet.ai --pdf booklet.pdf --name "$NAME" --titles "$TITLES" \
  --items-json "$OUT/items.json"

echo "── 4/4  Illustrator 없이 되돌려 보고 원본과 대조"
N=$(echo $ORDER | wc -w | tr -d ' ')
for i in $(seq 1 "$N"); do
  node items_to_svg.js "$OUT/items.json" "$i" palette.json --truecolor > "$OUT/ir/v$i.svg"
done
node verify.js "$SRC" "$OUT" || true

echo
echo "끝. 결과: $OUT/booklet.jsx"
echo "보고서:   $OUT/booklet.jsx.report.md"
echo "맥에서 돌리려면 '일러스트레이터에서 실행.command' 를 두 번 누르세요."
