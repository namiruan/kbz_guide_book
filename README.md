# kbz_guide_book

김반장 가이드북 제작 레포. 원고를 받아 **조판 → PDF → 배포 이미지**까지 가져간다.

## 흐름

```
원고(md)  →  조판 HTML  →  인쇄 PDF  →  Figma 표지 목업
                                     └→  웹 슬라이드 펼침면 이미지
```

| 단계 | 따르는 문서 | 결과물 |
|------|-------------|--------|
| 조판 | `템플릿_01_조판지시서.md` | A4 가로 HTML 1개 (브라우저 인쇄 → PDF) |
| 색·타입 | `템플릿_02_디자인토큰.md` | — (조판 시 참조) |
| 배포 이미지·카피 | `.claude/skills/booklet-mockup/` | Figma 표지 목업 · 슬라이드 PNG · 랜딩 카피 |
| 랜딩 미리보기 | `landing/` | 운영 사이트와 같은 마크업의 HTML. 이미지는 커밋하지 않는다 |

## 완성 사례

- `VOL1_우리현장인력_어떻게분류하고신고하나요.html` (21면)
- `VOL2_우리는원도급인가하도급인가.html` (25면)
- 공용 스타일: `kbz-guide.css`

## 배포 이미지 만들기

조판이 끝난 PDF가 있으면 Claude Code에서 `/booklet-mockup` 을 쓰거나,
PDF를 던지면서 "표지 목업이랑 슬라이드 이미지 만들어줘" 라고 하면 된다.
PDF만 주면 표지 목업 · 펼침면 슬라이드 · `kbz.co.kr/guide_book` 랜딩 카피까지 셋 다 만든다.

이미지만 필요하면 스크립트를 직접 쓴다.

```bash
python3 scripts/pdf_booklet.py info book.pdf
```

```bash
python3 scripts/pdf_booklet.py spread book.pdf --pairs 2-3 6-7 10-11 --out out/slides
```

기본 출력은 **1065×750 · 배경 투명**으로, kbz.co.kr/guide_book 캐러셀 슬롯 규격이다.
`info` 가 중철 제본에서 실제로 마주보는 펼침면 조합만 알려주므로 거기서 고른다.

필요 환경: `poppler-utils`(pdftoppm·pdfinfo), Pillow.

```bash
apt-get install poppler-utils   # mac: brew install poppler
pip install Pillow
```

## 레포에 넣지 않는 것

생성한 슬라이드·목업 이미지는 커밋하지 않는다. 원고·조판·규칙만 버전 관리한다.
