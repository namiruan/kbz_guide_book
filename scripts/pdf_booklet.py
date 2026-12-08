#!/usr/bin/env python3
"""
책자 PDF → 웹 슬라이드 이미지 생성기.

kbz.co.kr/guide_book 의 슬라이드 슬롯 규격(기본 1065×750, 배경 투명)에 맞춰
PDF 를 2면 펼침면 이미지로 만든다. 표지 썸네일용 단면 렌더도 지원한다.

필요: poppler-utils(pdftoppm), Pillow

사용 예
  python3 scripts/pdf_booklet.py info  book.pdf
  python3 scripts/pdf_booklet.py pages book.pdf --out out/pages
  python3 scripts/pdf_booklet.py spread book.pdf --pairs 2-3 6-7 10-11 --out out/slides
  python3 scripts/pdf_booklet.py cover  book.pdf --out out/cover.png --width 1440
"""
from __future__ import annotations

import argparse
import os
import shutil
import subprocess
import sys
import tempfile

try:
    from PIL import Image, ImageDraw, ImageFilter
except ImportError:
    sys.exit("Pillow 가 필요합니다:  pip install Pillow")

# ── 기본값 ────────────────────────────────────────────────
SLIDE_W, SLIDE_H = 1065, 750          # kbz.co.kr 슬라이드 슬롯
HAIRLINE = (184, 184, 185, 255)       # 기존 슬라이드와 같은 테두리색
SS = 2                                # 슈퍼샘플 배율
RENDER_DPI = 150                      # 페이지 렌더 해상도


def need_pdftoppm() -> str:
    exe = shutil.which("pdftoppm")
    if not exe:
        sys.exit("pdftoppm 이 없습니다.  apt-get install poppler-utils  (mac: brew install poppler)")
    return exe


def render_pages(pdf: str, out_dir: str, dpi: int = RENDER_DPI,
                 first: int | None = None, last: int | None = None) -> list[str]:
    """PDF 를 페이지별 PNG 로 렌더하고 경로 목록을 돌려준다."""
    os.makedirs(out_dir, exist_ok=True)
    cmd = [need_pdftoppm(), "-png", "-r", str(dpi)]
    if first:
        cmd += ["-f", str(first)]
    if last:
        cmd += ["-l", str(last)]
    cmd += [pdf, os.path.join(out_dir, "pg")]
    subprocess.run(cmd, check=True)
    return sorted(
        os.path.join(out_dir, f) for f in os.listdir(out_dir)
        if f.startswith("pg-") and f.endswith(".png")
    )


def page_path(pages_dir: str, n: int) -> str:
    """pdftoppm 은 전체 쪽수에 따라 자리수를 바꾼다. 둘 다 받아준다."""
    for width in (2, 3, 1, 4):
        p = os.path.join(pages_dir, f"pg-{n:0{width}d}.png")
        if os.path.exists(p):
            return p
    raise FileNotFoundError(f"{pages_dir} 에 {n}쪽 렌더가 없습니다")


def compose_spread(left: str, right: str, out: str,
                   size: tuple[int, int] = (SLIDE_W, SLIDE_H),
                   pad: int = 34, gutter: int = 26,
                   border: bool = True, shadow: bool = True) -> None:
    """두 페이지를 펼친 책 형태로 합성한다. 배경은 투명."""
    L = Image.open(left).convert("RGB")
    R = Image.open(right).convert("RGB")
    out_w, out_h = size
    cw, ch = out_w * SS, out_h * SS
    pad_s, gut_s = pad * SS, gutter * SS

    ph = ch - pad_s * 2
    pw = round(ph * L.size[0] / L.size[1])
    if pw * 2 > cw - pad_s * 2:                 # 가로가 넘치면 폭 기준으로 맞춘다
        pw = (cw - pad_s * 2) // 2
        ph = round(pw * L.size[1] / L.size[0])
    sw = pw * 2
    x0, y0 = (cw - sw) // 2, (ch - ph) // 2

    canvas = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))

    if shadow:
        sh = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
        ImageDraw.Draw(sh).rounded_rectangle(
            [x0 + 2 * SS, y0 + 6 * SS, x0 + sw - 2 * SS, y0 + ph + 8 * SS],
            radius=4 * SS, fill=(18, 46, 78, 70))
        canvas.alpha_composite(sh.filter(ImageFilter.GaussianBlur(14 * SS)))

    canvas.paste(L.resize((pw, ph), Image.LANCZOS), (x0, y0))
    canvas.paste(R.resize((pw, ph), Image.LANCZOS), (x0 + pw, y0))

    if gut_s > 0:                                # 가운데 접지 음영
        band = Image.new("RGBA", (gut_s, ph), (0, 0, 0, 0))
        bd = ImageDraw.Draw(band)
        for i in range(gut_s):
            t = abs(i - gut_s / 2) / (gut_s / 2)
            bd.line([(i, 0), (i, ph)], fill=(26, 42, 66, int(72 * (1 - t) ** 1.7)))
        canvas.alpha_composite(band, (x0 + pw - gut_s // 2, y0))

    if border:
        ImageDraw.Draw(canvas).rectangle(
            [x0, y0, x0 + sw - 1, y0 + ph - 1], outline=HAIRLINE, width=SS)

    os.makedirs(os.path.dirname(os.path.abspath(out)) or ".", exist_ok=True)
    canvas.resize((out_w, out_h), Image.LANCZOS).save(out)


def parse_pairs(raw: list[str]) -> list[tuple[int, int]]:
    pairs = []
    for item in raw:
        a, _, b = item.partition("-")
        if not b:
            sys.exit(f"--pairs 는 '2-3' 형식입니다: {item!r}")
        pairs.append((int(a), int(b)))
    return pairs


def suggest_pairs(n_pages: int) -> list[tuple[int, int]]:
    """중철 제본에서 실제로 마주보는 짝수-홀수 조합."""
    return [(p, p + 1) for p in range(2, n_pages, 2)]


def pdf_page_count(pdf: str) -> int:
    exe = shutil.which("pdfinfo")
    if exe:
        out = subprocess.run([exe, pdf], capture_output=True, text=True, check=True).stdout
        for line in out.splitlines():
            if line.startswith("Pages:"):
                return int(line.split()[1])
    with tempfile.TemporaryDirectory() as tmp:            # pdfinfo 가 없을 때
        return len(render_pages(pdf, tmp, dpi=12))


# ── 서브커맨드 ────────────────────────────────────────────
def cmd_info(a) -> None:
    n = pdf_page_count(a.pdf)
    pairs = suggest_pairs(n)
    print(f"페이지 수      : {n}")
    print(f"슬라이드 규격  : {a.width}×{a.height}  (비율 {a.width / a.height:.3f})")
    print(f"A4 2면 펼침    : 비율 1.414 — 슬롯에 {'잘 맞음' if abs(a.width / a.height - 1.414) < 0.05 else '안 맞음'}")
    print(f"가능한 펼침면  : {' '.join(f'{x}-{y}' for x, y in pairs)}")
    print("표지(1쪽)·뒤표지는 펼침면이 아니라 단면으로 씁니다.")


def cmd_pages(a) -> None:
    files = render_pages(a.pdf, a.out, dpi=a.dpi)
    print(f"{len(files)}쪽 렌더 → {a.out}")


def cmd_spread(a) -> None:
    pairs = parse_pairs(a.pairs) if a.pairs else suggest_pairs(pdf_page_count(a.pdf))[:3]
    needed = sorted({p for pair in pairs for p in pair})
    with tempfile.TemporaryDirectory() as tmp:
        render_pages(a.pdf, tmp, dpi=a.dpi, first=min(needed), last=max(needed))
        os.makedirs(a.out, exist_ok=True)
        for i, (l, r) in enumerate(pairs, start=1):
            name = a.name.format(i=i, left=l, right=r)
            dst = os.path.join(a.out, name)
            compose_spread(page_path(tmp, l), page_path(tmp, r), dst,
                           size=(a.width, a.height), pad=a.pad, gutter=a.gutter,
                           border=not a.no_border, shadow=not a.no_shadow)
            print(f"{name}  {a.width}×{a.height}  ← {l}-{r}쪽")


def cmd_cover(a) -> None:
    with tempfile.TemporaryDirectory() as tmp:
        render_pages(a.pdf, tmp, dpi=a.dpi, first=a.page, last=a.page)
        im = Image.open(page_path(tmp, a.page)).convert("RGB")
    h = round(a.width * im.size[1] / im.size[0])
    os.makedirs(os.path.dirname(os.path.abspath(a.out)) or ".", exist_ok=True)
    im.resize((a.width, h), Image.LANCZOS).save(a.out)
    print(f"{a.out}  {a.width}×{h}  ← {a.page}쪽")


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__,
                                formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest="cmd", required=True)

    def size_args(sp):
        sp.add_argument("--width", type=int, default=SLIDE_W)
        sp.add_argument("--height", type=int, default=SLIDE_H)

    s = sub.add_parser("info", help="페이지 수·가능한 펼침면 조합")
    s.add_argument("pdf"); size_args(s); s.set_defaults(func=cmd_info)

    s = sub.add_parser("pages", help="페이지별 PNG 렌더")
    s.add_argument("pdf"); s.add_argument("--out", default="out/pages")
    s.add_argument("--dpi", type=int, default=RENDER_DPI); s.set_defaults(func=cmd_pages)

    s = sub.add_parser("spread", help="2면 펼침면 슬라이드 이미지")
    s.add_argument("pdf")
    s.add_argument("--pairs", nargs="+", metavar="L-R",
                   help="예: 2-3 6-7 10-11 (생략 시 앞쪽 펼침면 3개)")
    s.add_argument("--out", default="out/slides")
    s.add_argument("--name", default="slide{i}.png", help="{i} {left} {right} 치환")
    s.add_argument("--dpi", type=int, default=RENDER_DPI)
    s.add_argument("--pad", type=int, default=34, help="캔버스 여백(그림자 자리)")
    s.add_argument("--gutter", type=int, default=26, help="가운데 접지 음영 폭, 0이면 끔")
    s.add_argument("--no-border", action="store_true")
    s.add_argument("--no-shadow", action="store_true")
    size_args(s); s.set_defaults(func=cmd_spread)

    s = sub.add_parser("cover", help="표지 단면 이미지")
    s.add_argument("pdf"); s.add_argument("--out", default="out/cover.png")
    s.add_argument("--page", type=int, default=1)
    s.add_argument("--width", type=int, default=1440)
    s.add_argument("--dpi", type=int, default=RENDER_DPI); s.set_defaults(func=cmd_cover)

    a = p.parse_args()
    if not os.path.exists(a.pdf):
        sys.exit(f"PDF 가 없습니다: {a.pdf}")
    a.func(a)


if __name__ == "__main__":
    main()
