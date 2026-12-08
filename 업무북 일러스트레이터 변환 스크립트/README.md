# 클로드 디자인 캔버스 → Illustrator 변환

클로드 디자인 캔버스(아티팩트)로 만든 책자 기획안을 **인쇄용 Illustrator 파일**로 바꾼다.
기획·교정은 캔버스에서 하고, 여기서는 그 결과를 그대로 옮기기만 한다.

```
캔버스 .dc.html  ──①추출──▶  레이아웃 IR(JSON)  ──②변환──▶  .jsx  ──③실행──▶  .ai / PDF
                                     └──────③′검증(SVG 대조)──────┘
```

## 파일

| 파일 | 하는 일 |
|---|---|
| `dc_extract.js` | 캔버스 페이지를 헤드리스 크로미움으로 렌더해 **모든 글자 줄과 박스의 절대 좌표**를 뽑는다 |
| `palette.json` | 캔버스 HEX → 기준 파일 CMYK 견본 대응표. **여기에 없는 색을 만나면 변환이 멈춘다** |
| `ir_to_jsx.py` | IR + 대응표 → Illustrator 실행 스크립트(.jsx)와 변환 보고서 |
| `guidebook-A4-template.jsx` | 판형 템플릿 — 문서·견본 색상·단락 스타일·안내선. 내용은 얹지 않는다 |
| `items_to_svg.js` | 검증용. **.jsx 에 들어가는 바로 그 mm 수치**를 SVG 로 되돌려 원본과 픽셀 대조한다 |
| `ir_to_svg.js` | 검증용. IR 단계를 SVG 로 되돌린다 |

## 왜 CSS 를 직접 읽지 않고 렌더하나

캔버스 페이지는 flex·grid 로 짜여 있어서 **HTML 에는 좌표가 없다.**
브라우저가 계산한 뒤라야 글자 한 줄 한 줄의 위치를 알 수 있다.
그래서 크로미움으로 한 번 그리고, 그 결과를 좌표로 받아 적는다.

추출은 반드시 `deviceScaleFactor: 1` 에서 한다. 2 로 두면 크로미움이
베이스라인을 다른 격자에 맞춰 글자가 최대 1.5px 어긋난다.

## 판형 (기준: 건설업_노무관리_가이드북_2027_251203)

| | 값 |
|---|---|
| 재단 | A4 세로 210 × 297mm · CMYK |
| 재단여백 | 사방 3mm. 가장자리에 닿는 면은 **자동으로** 재단 밖 3mm 까지 늘린다 |
| 여백 | 위 13.3 · 아래 13.0 · 제본쪽 14.7 · 바깥쪽 16.4mm → 본문 폭 178.9mm |
| 쪽 방향 | 홀수 = 오른쪽 면(제본 왼쪽), 짝수 = 왼쪽 면(제본 오른쪽) |
| 캔버스 프레임 | 재단 기준 794 × 1123px |

**좌표 환산** — 캔버스 px 는 96dpi 이므로 `1px = 0.75pt` 로 그대로 옮긴다.
덕분에 글자 크기가 깔끔하게 떨어진다 (14px → 10.5pt, 16px → 12pt).
794 × 1123px 는 210.04 × 297.18mm 로 A4 보다 아주 조금 크고,
그 차이(사방 0.02~0.09mm)는 면 가운데 맞춤으로 흡수한다.

## 맥에 받기

```bash
git clone --depth 1 --branch claude/sharp-goldberg-kg0e0z https://github.com/namiruan/kbz_guide_book.git kbz-tmp && mv kbz-tmp/"업무북 일러스트레이터 변환 스크립트" . && rm -rf kbz-tmp
```

`업무북 일러스트레이터 변환 스크립트/` 폴더가 생긴다.
안에 판형 템플릿과 변환된 `out/booklet.jsx` 가 함께 들어 있다.

변환본이 갱신될 때마다 다시 받으려면 레포를 통째로 클론해 두고 `git pull` 하는 편이 낫다.
폴더 이름에 공백이 있으니 터미널에서는 **따옴표로 감싸거나** 탭 자동완성을 쓴다.

**Illustrator 실행만 할 거면 node·python 은 필요 없다.** `.jsx` 두 개와 Pretendard 만 있으면 된다.
아래 ①~④ 는 변환까지 맥에서 직접 돌릴 때만 해당한다 (node + playwright, python3 + Pillow 필요).

## 쓰는 법

### ① 캔버스 파일 받기

Claude Code 가 아티팩트에서 `project/*.dc.html` 과 `project/canvas.json` 을 내려받아
한 폴더에 둔다. 면 순서는 `canvas.json` 의 `order` 를 따른다.

### ② 추출

```bash
node dc_extract.js --page pages/Main.dc.html --out ir --scale 1
```

면마다 `<이름>.ir.json`(좌표)과 `<이름>.ref.png`(대조용 렌더)가 나온다.

### ③ 변환

```bash
python3 ir_to_jsx.py --ir ir/Main.ir.json ir/Page2.ir.json --out out/booklet.jsx --ai booklet.ai --pdf booklet.pdf --titles "p1 표지,p2 2027년 달라지는 것"
```

`out/booklet.jsx` 와 `out/booklet.jsx.report.md`(색 대응·글자 크기·여백 점검)가 나온다.
`--ai`/`--pdf` 에 **상대경로**를 주면 .jsx 가 놓인 폴더 기준으로 풀리므로 다른 PC 에서도 그대로 돈다.

### ④ 검증 (Illustrator 없이)

```bash
python3 ir_to_jsx.py ... --items-json out/items.json
node items_to_svg.js out/items.json 1 palette.json > out/p1.svg
```

`.jsx` 에 들어가는 mm 수치를 그대로 SVG 로 되돌린 것이므로,
`ref.png` 와 겹쳐 보면 좌표·재단 연장·괘선·베이스라인이 맞는지 바로 드러난다.

### ⑤ Illustrator 에서 실행

`booklet.jsx` 는 `guidebook-A4-template.jsx` 와 **같은 폴더** 또는 그 **바로 아래 폴더**(`out/`)에 둔다.
저장되는 `.ai`·`.pdf` 는 `booklet.jsx` 옆에 생긴다.

**Mac**

```bash
osascript -e 'tell application "Adobe Illustrator" to do javascript file "/경로/booklet.jsx"'
```

**Windows** (PowerShell)

```powershell
$ai = New-Object -ComObject Illustrator.Application; $ai.DoJavaScriptFile("C:\경로\booklet.jsx")
```

Illustrator 메뉴 `파일 ▸ 스크립트 ▸ 기타 스크립트` 로 직접 열어도 된다.

## 인쇄 규칙

- 캔버스 HEX 는 `palette.json` 의 CMYK 로 **명시 대응**시킨다. 자동 변환에 맡기지 않는다
- 대응이 없는 HEX 를 만나면 변환이 **멈춘다**. `palette.json` 에 추가하고 다시 돌린다
  (급하면 `--allow-unmapped` 로 가장 가까운 견본을 쓰되, 보고서에 `대응없음` 으로 남는다)
- 검정 계열 글자는 K100 또는 K85 **단색**. 리치 블랙을 만들지 않는다
- PDF 는 재단표시 + 사방 3mm 재단여백으로 저장한다. **색상 프로필은 지정하지 않는다** — 인쇄소에 확인한 뒤 넣는다
- 래스터 이미지는 RGB 로 들어간다. 변환 여부는 인쇄소에 확인한다

## 글자

캔버스는 화면용으로 Noto Sans KR 을 쓰지만 **인쇄물은 Pretendard** 다.
`dc_extract.js` 는 `--font Pretendard`(기본값)로 **Pretendard 메트릭에서** 좌표를 잰다.
따라서 .ai 파일은 정확하지만, 캔버스 화면과는 줄바꿈이 미세하게 다를 수 있다.
맞추려면 캔버스 쪽 `font-family` 도 Pretendard 로 바꾸는 편이 낫다.

굵기는 PostScript 이름으로 간다: 400 `Pretendard-Regular` · 500 `Pretendard-Medium` ·
600 `Pretendard-SemiBold` · 700 `Pretendard-Bold` · 900 `Pretendard-Black`.
**Illustrator 가 도는 PC 에 Pretendard 가 설치돼 있어야 한다.**

### 줄 길이 맞추기

`.jsx` 맨 위 `FIT_LINE_WIDTH` 는 기본 `false` 다.
Pretendard 본래 자간으로 흐르게 두는 쪽이 안전하고, 시험 변환에서도
켜든 끄든 차이가 없었다(다른 픽셀 0.3% 이하). 줄 끝이 눈에 띄게 어긋날 때만 `true` 로 바꾼다.

## 알려진 한계

- **글자는 줄 단위 포인트 텍스트**로 들어간다. 캔버스와 줄바꿈이 100% 같아지는 대신,
  Illustrator 에서 문단으로 이어 고치기는 어렵다. 원고 수정은 캔버스에서 하고 다시 뽑는다
- CSS 테두리는 면(사각형)으로 그린다. 모서리에서 CSS 의 대각 이음매와 아주 조금 다르다
- `background-image`(그라데이션·이미지)는 옮기지 않고 보고서에 경고로 남긴다
- 점선은 Illustrator 파선(둥근 점)으로 바꾼다. 점 간격이 브라우저와 미세하게 다르다
