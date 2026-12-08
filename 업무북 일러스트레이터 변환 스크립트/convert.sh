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

command -v python3 >/dev/null || { echo "python3 가 필요합니다."; exit 1; }
[ -f "$SRC/canvas.json" ] || { echo "canvas.json 이 없습니다: $SRC"; exit 1; }

# 결과물 이름은 캔버스(아티팩트) 제목을 그대로 쓴다.
# 파일 이름에 못 쓰는 글자만 바꾸고, 한글과 띄어쓰기는 그대로 둔다.
NAME="$(python3 -I - "$SRC/canvas.json" <<'PYEOF'
import json, re, sys
t = json.load(open(sys.argv[1])).get('title') or 'booklet'
t = re.sub(r'[\\/:*?"<>|]', '-', t).strip(' .')
print(t or 'booklet')
PYEOF
)"
DEST="$OUT/$NAME"

command -v node >/dev/null || { echo "node 가 필요합니다."; exit 1; }

ORDER=$(python3 -c "import json;print(' '.join(json.load(open('$SRC/canvas.json'))['order']))")
TITLES=$(python3 -c "
import json; d=json.load(open('$SRC/canvas.json'))
print(','.join(d['boards'][f]['title'] for f in d['order']))")

echo "── 1/4  캔버스를 렌더해서 좌표 뽑기"
rm -rf "$DEST/ir"; mkdir -p "$DEST/ir"
for f in $ORDER; do
  node dc_extract.js --page "$SRC/pages/$f" --out "$DEST/ir" --assets "$SRC/assets" --scale 1
done

echo "── 2/4  대응표에 없는 색 채우기"
python3 extend_palette.py --ir "$DEST/ir" --palette palette.json --svg "$SRC/assets"

echo "── 3/4  .jsx 만들기"
IRS=()
for f in $ORDER; do IRS+=("$DEST/ir/${f%.dc.html}.ir.json"); done
python3 ir_to_jsx.py --ir "${IRS[@]}" --out "$DEST/$NAME.jsx" \
  --ai "$NAME.ai" --pdf "$NAME.pdf" --name "$NAME" --titles "$TITLES" \
  --items-json "$DEST/items.json"

echo "── 4/4  Illustrator 없이 되돌려 보고 원본과 대조"
N=$(echo $ORDER | wc -w | tr -d ' ')
for i in $(seq 1 "$N"); do
  node items_to_svg.js "$DEST/items.json" "$i" palette.json --truecolor > "$DEST/ir/v$i.svg"
done
node verify.js "$SRC" "$DEST" || true

# 한눈에 보는 12면 미리보기 — 눈으로 넘겨보기용
python3 -I - "$SRC" "$DEST" "$NAME" <<'PYEOF' || echo "  (미리보기는 못 만들었습니다 — Pillow 가 없어도 변환은 끝난 것입니다)"
import json, sys, os
from PIL import Image, ImageDraw
src, dest, name = sys.argv[1], sys.argv[2], sys.argv[3]
c = json.load(open(os.path.join(src, 'canvas.json')))
order = c['order']
TH, pad, lab = 330, 14, 22
first = Image.open(os.path.join(dest, 'ir', 'v1.png'))
tw = TH * first.width // first.height
cols = 4 if len(order) > 6 else len(order)
rows = (len(order) + cols - 1) // cols
sheet = Image.new('RGB', (cols*tw + pad*(cols+1), rows*(TH+lab) + pad*(rows+1)), '#F2F2F2')
d = ImageDraw.Draw(sheet)
for i, f in enumerate(order):
    p = os.path.join(dest, 'ir', 'v%d.png' % (i+1))
    if not os.path.exists(p):
        continue
    im = Image.open(p).convert('RGB').resize((tw, TH), Image.LANCZOS)
    x = pad + (i % cols) * (tw + pad)
    y = pad + (i // cols) * (TH + lab + pad)
    d.rectangle([x-1, y-1, x+tw, y+TH], outline='#BBBBBB')
    sheet.paste(im, (x, y))
    d.text((x+2, y+TH+5), c['boards'][f]['title'], fill='#333333')
sheet.save(os.path.join(dest, name + ' 미리보기.png'))
PYEOF

echo
echo "끝. 결과물은 책자마다 제 폴더에 들어갑니다."
echo "  $DEST/$NAME.jsx        ← Illustrator 가 읽는 것"
echo "  $DEST/$NAME.jsx.report.md  ← 변환 보고서. 넘기기 전에 읽으세요"
echo "  $DEST/$NAME 미리보기.png      ← 면 전체를 한 장에"
echo "  돌리고 나면 같은 자리에 $NAME.ai 와 $NAME.pdf 가 생깁니다."
echo
echo "맥에서 돌리려면 '일러스트레이터에서 실행.command' 를 두 번 누르세요."
