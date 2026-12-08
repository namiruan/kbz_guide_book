#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
ir_to_jsx.py — dc_extract.js 가 뽑은 레이아웃 IR 을 Illustrator 실행용 .jsx 로 바꾼다.

    python3 ir_to_jsx.py --ir ir/Main.ir.json ir/Page2.ir.json \
        --out out/booklet.jsx --ai out/booklet.ai --pdf out/booklet.pdf

좌표 규칙
    캔버스 CSS px 는 96dpi 이므로 1px = 0.75pt = 25.4/96 mm 로 그대로 환산한다.
    794x1123px = 210.04 x 297.18mm 로 A4 재단(210x297)보다 아주 조금 크다.
    그 차이는 면 가운데 맞춤으로 흡수한다(사방 0.02~0.09mm).
색 규칙
    palette.json 의 map 에 없는 HEX 를 만나면 중단한다. --allow-unmapped 로 넘길 수 있다.
"""
import argparse, io, json, os, re, shutil, sys, datetime
from urllib.parse import unquote, urlparse

MM_PER_PX = 25.4 / 96.0
TRIM_W, TRIM_H = 210.0, 297.0
BLEED = 3.0
EDGE_TOL_PX = 0.6          # 이 안쪽이면 지면 가장자리에 닿은 것으로 본다


def esc(s: str) -> str:
    """ExtendScript 안전 문자열 — ASCII 밖은 전부 \\uXXXX 로."""
    out = []
    for ch in s:
        o = ord(ch)
        if ch == '\\':
            out.append('\\\\')
        elif ch == '"':
            out.append('\\"')
        elif o < 0x20 or o > 0x7E:
            out.append('\\u%04X' % o)
        else:
            out.append(ch)
    return '"' + ''.join(out) + '"'


def num(v, nd=3):
    r = round(float(v), nd)
    return int(r) if r == int(r) else r


def hex_rgb(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def cmyk_rgb(c, m, y, k):
    f = lambda v, n: 255.0 * (1 - v / 100.0) * (1 - n / 100.0)
    return (f(c, k), f(m, k), f(y, k))


class Palette:
    def __init__(self, path):
        d = json.load(open(path, encoding='utf-8'))
        self.swatches = {s['name']: s for s in d['swatches']}
        self.map = d['map']
        self.psnames = d['font']['psnames']
        self.family = d['font']['family']

    def swatch_for(self, hexv):
        return self.map.get(hexv.upper())

    def nearest(self, hexv):
        r, g, b = hex_rgb(hexv)
        best = None
        for name, s in self.swatches.items():
            rr, gg, bb = cmyk_rgb(s['c'], s['m'], s['y'], s['k'])
            d = (r - rr) ** 2 + (g - gg) ** 2 + (b - bb) ** 2
            if best is None or d < best[0]:
                best = (d, name)
        return best[1]

    def ps(self, weight):
        w = min(self.psnames, key=lambda k: abs(int(k) - int(weight)))
        return self.psnames[w]


SVG_COLOR = re.compile(r'(?:fill|stroke)\s*[:=]\s*["\']?(#[0-9A-Fa-f]{6})')


def svg_colors(path):
    """SVG 안에 박힌 색을 모은다 — 벡터 로고·QR 도 CMYK 로 바꿔 넣기 위해."""
    try:
        t = io.open(path, encoding='utf-8', errors='replace').read()
    except Exception:
        return []
    seen = []
    for h in SVG_COLOR.findall(t):
        h = h.upper()
        if h not in seen:
            seen.append(h)
    return seen


def prepare_image(src_url, crop, assets_out, rep):
    """IR 의 그림 하나를 .jsx 옆 assets 폴더에 놓고, 거기 상대경로를 돌려준다.
    배경이 cover 로 잘려 있으면 미리 잘라 둔다 — Illustrator 에서 마스크를 만들지 않으려고."""
    src = unquote(urlparse(src_url).path) if src_url.startswith('file:') else src_url
    if not os.path.exists(src):
        rep.setdefault('missing_images', []).append(src_url)
        return None, []
    os.makedirs(assets_out, exist_ok=True)
    stem, ext = os.path.splitext(os.path.basename(src))
    if crop:
        from PIL import Image as PILImage
        im = PILImage.open(src)
        box = (max(0, int(round(crop['x']))), max(0, int(round(crop['y']))),
               min(im.width,  int(round(crop['x'] + crop['w']))),
               min(im.height, int(round(crop['y'] + crop['h']))))
        im = im.crop(box)
        name = stem + '-crop' + ('.jpg' if ext.lower() in ('.jpg', '.jpeg') else ext)
        dst = os.path.join(assets_out, name)
        if ext.lower() in ('.jpg', '.jpeg'):
            im.convert('RGB').save(dst, quality=95, subsampling=0)
        else:
            im.save(dst)
        rep.setdefault('images', []).append(
            '%s → %dx%d 로 잘라냄 (원본 %s)' % (name, im.width, im.height, os.path.basename(src)))
    else:
        name = stem + ext
        dst = os.path.join(assets_out, name)
        if os.path.abspath(src) != os.path.abspath(dst):
            shutil.copyfile(src, dst)
        rep.setdefault('images', []).append('%s → 그대로 사용' % name)
    return 'assets/' + name, (svg_colors(dst) if ext.lower() == '.svg' else [])


class Page:
    def __init__(self, ir, index, title=None):
        self.ir = ir
        self.index = index                      # 0부터
        self.no = index + 1                     # 쪽번호 1부터
        self.title = title or ir.get('name')
        fw, fh = ir['frame']['w'], ir['frame']['h']
        self.ox = (TRIM_W - fw * MM_PER_PX) / 2.0
        self.oy = (TRIM_H - fh * MM_PER_PX) / 2.0
        self.fw, self.fh = fw, fh

    def mx(self, px): return px * MM_PER_PX + self.ox
    def my(self, px): return px * MM_PER_PX + self.oy
    def ml(self, px): return px * MM_PER_PX          # 길이


def build_items(page: Page, pal: Palette, rep: dict, assets_out: str):
    ir = page.ir
    items = []
    use = rep.setdefault('colors', {})

    def swatch(hexv, where):
        hexv = hexv.upper()
        ent = pal.swatch_for(hexv)
        rec = use.setdefault(hexv, {'count': 0, 'swatch': None, 'fit': None, 'where': set()})
        rec['count'] += 1
        rec['where'].add(where)
        if ent:
            rec['swatch'], rec['fit'], rec['note'] = ent['swatch'], ent['fit'], ent.get('비고', '')
            return ent['swatch']
        rec['swatch'], rec['fit'], rec['note'] = pal.nearest(hexv), '대응없음', '팔레트에 없음 — 가장 가까운 견본으로 임시 대체'
        rep.setdefault('unmapped', set()).add(hexv)
        return rec['swatch']

    def bleed_fit(x, y, w, h, tag):
        """지면 가장자리에 닿은 요소는 재단선 밖 3mm 에 딱 맞춘다.
        캔버스 프레임이 이미 재단여백을 품고 있어도(818x1147) 같은 자리로 떨어진다."""
        bl = {'l': x <= EDGE_TOL_PX, 't': y <= EDGE_TOL_PX,
              'r': x + w >= page.fw - EDGE_TOL_PX, 'b': y + h >= page.fh - EDGE_TOL_PX}
        X0, Y0 = page.mx(x), page.my(y)
        X1, Y1 = X0 + page.ml(w), Y0 + page.ml(h)
        # 재단여백은 모자라면 늘리되 이미 더 나가 있으면 그대로 둔다.
        # 캔버스 프레임이 재단여백을 품고 있을 때(818x1147) 여백을 깎지 않으려고.
        if bl['l']: X0 = min(X0, -BLEED)
        if bl['t']: Y0 = min(Y0, -BLEED)
        if bl['r']: X1 = max(X1, TRIM_W + BLEED)
        if bl['b']: Y1 = max(Y1, TRIM_H + BLEED)
        X, Y, W, H = X0, Y0, X1 - X0, Y1 - Y0
        if any(bl.values()):
            rep.setdefault('bleed', []).append(
                '%s %s → 재단 밖 3mm 에 맞춤' % (tag, ''.join(k for k, s in bl.items() if s)))
        return X, Y, W, H

    merged = ([('box', b) for b in ir['boxes']] + [('run', r) for r in ir['runs']]
              + [('img', m) for m in ir.get('images', [])])
    merged.sort(key=lambda t: t[1]['z'])

    for kind, v in merged:
        if kind == 'box':
            x, y, w, h = v['x'], v['y'], v['w'], v['h']
            if v['type'] == 'fill':
                if v.get('isRoot') and v['color'].upper() == '#FFFFFF':
                    rep.setdefault('skipped', []).append('지면 전체 흰 바탕 — 종이색이므로 생략')
                    continue
                X, Y, W, H = bleed_fit(x, y, w, h, v['tag'])
                items.append(['R', num(X), num(Y), num(W), num(H),
                              swatch(v['color'], '면'), num(v.get('alpha', 1), 3),
                              v['color'].upper()])
            else:
                t = v['thickness']
                side = v['side']
                # 실선이든 점선이든 띠 한가운데 선을 하나 긋는다.
                # 가는 사각형으로 그려도 결과는 같지만, 선이어야 디자이너가 골라서
                # 굵기를 한 번에 바꿀 수 있고 앵커포인트도 절반이다.
                tm = page.ml(t)
                if side == 'top':      p1, p2 = (x, y + t / 2), (x + w, y + t / 2)
                elif side == 'bottom': p1, p2 = (x, y + h - t / 2), (x + w, y + h - t / 2)
                elif side == 'left':   p1, p2 = (x + t / 2, y), (x + t / 2, y + h)
                else:                  p1, p2 = (x + w - t / 2, y), (x + w - t / 2, y + h)
                if v['style'] == 'dotted':
                    dash, label = [0, tm * 2], '점선'
                elif v['style'] == 'dashed':
                    dash, label = [tm * 3, tm * 2], '점선'
                else:
                    dash, label = [], '괘선'
                items.append(['L', num(page.mx(p1[0])), num(page.my(p1[1])),
                              num(page.mx(p2[0])), num(page.my(p2[1])),
                              swatch(v['color'], label), num(tm, 4),
                              [num(d, 4) for d in dash], v['color'].upper()])
        elif kind == 'img':
            path, cols = prepare_image(v['src'], v.get('crop'), assets_out, rep)
            if not path:
                continue
            X, Y, W, H = bleed_fit(v['x'], v['y'], v['w'], v['h'], '그림')
            table = [[c, swatch(c, '그림 속 색')] for c in cols]
            items.append(['I', num(X), num(Y), num(W), num(H), path, table, None])
        else:
            size_pt = v['fontSize'] * 0.75
            tracking = int(round(v['letterSpacing'] / v['fontSize'] * 1000)) if v['fontSize'] else 0
            items.append(['T', num(page.mx(v['x'])), num(page.my(v['top'] + v['toBaseline'])),
                          v['text'], pal.ps(v['weight']), num(size_pt, 2), tracking,
                          swatch(v['color'], '글자'), num(v.get('alpha', 1), 3),
                          num(page.ml(v['w'])), v['color'].upper()])
            sw4 = pal.swatches.get(items[-1][7])
            if sw4 and size_pt < 12 and sum(1 for ch in 'cmyk' if sw4.get(ch, 0) > 0) >= 3:
                key = (items[-1][7], round(size_pt, 1))
                fc = rep.setdefault('fourcolor', {}).setdefault(key, {'n': 0, 'eg': v['text'][:16]})
                fc['n'] += 1
            rep.setdefault('sizes', {}).setdefault(
                (num(size_pt, 2), pal.ps(v['weight'])), 0)
            rep['sizes'][(num(size_pt, 2), pal.ps(v['weight']))] += 1
    tag_sentences(items, rep)
    return items


def tag_sentences(items, rep):
    """한 줄에 붙어 있는 글자 조각에 같은 번호를 매긴다. Illustrator 에서 그 번호끼리
    묶어 주면 문장 하나를 한 번에 고르고 옮길 수 있다.

    조각을 하나로 합치지는 않는다. 합치면 Illustrator 가 제 조판 간격을 끼워 넣어
    119mm 짜리 줄이 3.27mm 넓어진다(맥 실측). 자리는 조각마다 ±0.007mm 로 정확하니
    그 정확함을 지키고, 다루기만 편하게 한다."""
    for it in items:
        if it[0] == 'T':
            it.append(0)
    gid = 0
    i = 0
    while i < len(items):
        if items[i][0] != 'T':
            i += 1
            continue
        j = i
        while j + 1 < len(items) and items[j + 1][0] == 'T' and abuts(items[j], items[j + 1]):
            j += 1
        if j > i:
            gid += 1
            for k in range(i, j + 1):
                items[k][11] = gid
            rep.setdefault('sentences', []).append(
                (j - i + 1, ''.join(items[k][3] for k in range(i, j + 1))[:40]))
        i = j + 1


def abuts(a, b):
    """같은 줄에서 바로 이어지는 조각인가. 표의 다른 칸끼리는 베이스라인을 공유해도
    틈이 넓으므로 여기서 걸러진다."""
    if abs(a[2] - b[2]) > 0.05:          # 베이스라인
        return False
    if a[5] != b[5] or a[6] != b[6]:     # 크기 · 자간
        return False
    em = a[5] * 25.4 / 72.0
    gap = b[1] - (a[1] + a[9])
    return -0.15 <= gap <= 0.30 * em


def jsx_item(it):
    if it[0] == 'R':
        return '["R",%s,%s,%s,%s,%s,%s]' % (it[1], it[2], it[3], it[4], esc(it[5]), it[6])
    if it[0] == 'L':
        return '["L",%s,%s,%s,%s,%s,%s,[%s]]' % (
            it[1], it[2], it[3], it[4], esc(it[5]), it[6], ','.join(str(d) for d in it[7]))
    if it[0] == 'I':
        tbl = ','.join('[%s,%s]' % (esc(h), esc(n)) for h, n in it[6])
        return '["I",%s,%s,%s,%s,%s,[%s]]' % (it[1], it[2], it[3], it[4], esc(it[5]), tbl)
    return '["T",%s,%s,%s,%s,%s,%s,%s,%s,%s,%s]' % (
        it[1], it[2], esc(it[3]), esc(it[4]), it[5], it[6], esc(it[7]), it[8], it[9],
        it[11] if len(it) > 11 else 0)


HEADER = r'''﻿/*
 * %(name)s — 클로드 디자인 캔버스 → Illustrator 변환본
 * 자동 생성: %(when)s  (ir_to_jsx.py)
 * 손으로 고치지 말 것. 캔버스를 고치고 다시 생성한다.
 *
 * 면 %(pages)d개 · 1px = 0.75pt (96dpi) · 재단 210x297mm · 재단여백 3mm
 */
var __here = null;
try { if ($.fileName) __here = File($.fileName).parent; } catch (e) {}
var __tpl = __here ? File(__here + "/guidebook-A4-template.jsx") : null;
/* 결과물은 책자마다 제 폴더에 들어간다. 틀은 위쪽 어딘가에 하나만 둔다. */
var __dir = __here;
for (var __i = 0; __i < 4 && __tpl && !__tpl.exists && __dir && __dir.parent; __i++) {
  __dir = __dir.parent;
  var __up = File(__dir + "/guidebook-A4-template.jsx");
  if (__up.exists) { __tpl = __up; }
}
if (!__tpl || !__tpl.exists) {
  alert("guidebook-A4-template.jsx \uB97C \uCC3E\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4.\n"
      + "\uC774 \uC2A4\uD06C\uB9BD\uD2B8\uC640 \uAC19\uC740 \uD3F4\uB354\uC5D0 \uB450\uC138\uC694.");
  throw new Error("template not found");
}
$.evalFile(__tpl);

/* 줄 길이 맞추기.
 * 꺼두면 Pretendard 본래 자간으로 흐른다(권장).
 * 켜면 각 줄이 캔버스에서 잰 폭과 같아지도록 자간을 미세 조정한다.
 * Illustrator 의 폭 측정 기준이 브라우저와 달라 과보정될 수 있으니,
 * 줄 끝이 눈에 띄게 어긋날 때만 켠다. */
var FIT_LINE_WIDTH = %(fit)s;

function draw(lay, items) {
  var groups = {}, order = [];
  for (var i = 0; i < items.length; i++) {
    var it = items[i];
    if (it[0] == "R") {
      GB.rect(lay, it[1], it[2], it[3], it[4], it[5], it[6]);
    } else if (it[0] == "L") {
      GB.line(lay, it[1], it[2], it[3], it[4], it[5], it[6], it[7]);
    } else if (it[0] == "I") {
      GB.place(lay, it[1], it[2], it[3], it[4], __here + "/" + it[5], it[6]);
    } else {
      var tf = GB.text(lay, it[1], it[2], it[3], {
        font: it[4], size: it[5], tracking: it[6],
        swatch: it[7], opacity: it[8],
        targetW: FIT_LINE_WIDTH ? it[9] : 0
      });
      if (it[10] && tf) {
        var k = "g" + it[10];
        if (!groups[k]) { groups[k] = []; order[order.length] = k; }
        groups[k][groups[k].length] = tf;
      }
    }
  }
  GB.groupRuns(groups, order);
}

/* 견본은 palette.json 에서 그대로 옮겨 적는다.
 * 템플릿이 따로 들고 있던 목록과 어긋나면 없는 견본이 되고,
 * 없는 견본은 마젠타로 떨어진다. 이름이 한 곳에서만 나오게 둔다. */
var SWATCHES = [
%(swatches)s
];

GB.begin({ pages: %(pages)d, cols: %(cols)d, swatches: SWATCHES });
'''

FOOTER = '''
%(save)s
var __w = GB.warnings();
if (__w.length) {
  $.writeln("\\u2500 \\uACBD\\uACE0 " + __w.length + "\\uAC74 \\u2500");
  for (var i = 0; i < __w.length; i++) $.writeln("  " + __w[i]);
}
$.writeln("\\uC644\\uB8CC: %(name)s");
'''


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--ir', nargs='+', required=True)
    ap.add_argument('--palette', default=os.path.join(os.path.dirname(__file__), 'palette.json'))
    ap.add_argument('--out', required=True)
    ap.add_argument('--ai', default=None)
    ap.add_argument('--pdf', default=None)
    ap.add_argument('--name', default=None)
    ap.add_argument('--titles', default=None, help='쉼표로 구분한 면 이름')
    ap.add_argument('--allow-unmapped', action='store_true')
    ap.add_argument('--fit-width', action='store_true', help='자간으로 줄 길이를 캔버스와 강제로 맞춘다')
    ap.add_argument('--assets-out', default=None,
                    help='그림을 놓을 폴더. 기본값은 .jsx 옆의 assets/')
    ap.add_argument('--items-json', default=None, help='검증용 — 실제로 Illustrator 에 넘기는 수치를 JSON 으로도 쓴다')
    a = ap.parse_args()

    pal = Palette(a.palette)
    titles = a.titles.split(',') if a.titles else []
    pages = []
    for i, p in enumerate(a.ir):
        ir = json.load(open(p, encoding='utf-8'))
        pages.append(Page(ir, i, titles[i].strip() if i < len(titles) else None))

    assets_out = a.assets_out or os.path.join(os.path.dirname(os.path.abspath(a.out)), 'assets')
    rep = {}
    blocks = []
    for pg in pages:
        items = build_items(pg, pal, rep, assets_out)
        blocks.append((pg, items))

    unmapped = sorted(rep.get('unmapped', set()))
    if unmapped and not a.allow_unmapped:
        print('대응되는 CMYK 견본이 없는 색이 있습니다. palette.json 의 map 에 추가하세요:', file=sys.stderr)
        for h in unmapped:
            print('  %s  (가장 가까운 견본: %s)' % (h, pal.nearest(h)), file=sys.stderr)
        sys.exit(3)

    name = a.name or os.path.splitext(os.path.basename(a.out))[0]
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    cols = min(len(pages), 6)
    sw_lines = ',\n'.join(
        '  [%s,%d,%d,%d,%d]' % (esc(nm), sv['c'], sv['m'], sv['y'], sv['k'])
        for nm, sv in pal.swatches.items())
    out = [HEADER % {'name': name, 'when': datetime.datetime.now().strftime('%Y-%m-%d %H:%M'),
                     'pages': len(pages), 'cols': cols, 'swatches': sw_lines,
                     'fit': 'true' if a.fit_width else 'false'}]
    for pg, items in blocks:
        out.append('\n/* ---- %d. %s ---- */' % (pg.no, pg.title))
        out.append('GB.page(%d);' % pg.index)
        out.append('GB.guides(%d);' % pg.no)
        out.append('var L%d = GB.layer(%s);' % (pg.no, esc('%02d %s' % (pg.no, pg.title))))
        out.append('draw(L%d, [' % pg.no)
        out.append(',\n'.join(jsx_item(it) for it in items))
        out.append(']);')
        out.append('L%d.zOrder(ZOrderMethod.SENDTOBACK);' % pg.no)

    def outpath(v):
        # 상대경로는 .jsx 가 놓인 폴더 기준으로 런타임에 푼다 — 다른 PC 에서도 돈다
        if not v:
            return 'null'
        if os.path.isabs(v):
            return esc(v)
        return '(__here + %s)' % esc('/' + v.lstrip('./'))

    save = ''
    if a.ai or a.pdf:
        save = 'GB.save(%s, %s);' % (outpath(a.ai), outpath(a.pdf))
    out.append(FOOTER % {'save': save, 'name': name})

    with open(a.out, 'w', encoding='utf-8') as f:
        f.write('\n'.join(out))

    if a.items_json:
        json.dump([{'page': pg.no, 'title': pg.title, 'ox': pg.ox, 'oy': pg.oy,
                    'fw': pg.fw, 'fh': pg.fh, 'items': items} for pg, items in blocks],
                  open(a.items_json, 'w', encoding='utf-8'), ensure_ascii=False)

    write_report(a.out + '.report.md', name, blocks, rep, pal)
    n_it = sum(len(i) for _, i in blocks)
    print('%s: 면 %d · 객체 %d · 색 %d종 → %s' % (name, len(pages), n_it, len(rep.get('colors', {})), a.out))
    approx = [h for h, v in rep.get('colors', {}).items() if v['fit'] != '정확']
    if approx:
        print('  확인 필요한 색: ' + ', '.join('%s→%s(%s)' % (h, rep['colors'][h]['swatch'], rep['colors'][h]['fit'])
                                             for h in approx))


SPEC_TOP, SPEC_BOTTOM = 13.3, 13.0


def write_report(path, name, blocks, rep, pal):
    L = ['# %s — 변환 보고' % name, '',
         '생성 %s' % datetime.datetime.now().strftime('%Y-%m-%d %H:%M'), '',
         '## 면', '',
         '판형 기준 여백: 위 13.3 / 아래 13.0 / 제본쪽 14.7 / 바깥쪽 16.4mm.',
         '홀수 쪽은 오른쪽 면(제본 왼쪽), 짝수 쪽은 왼쪽 면(제본 오른쪽)이다.', '',
         '판정은 판면(글상자·면)의 좌우 여백으로 한다. 글자 실측은 참고값으로,',
         '가장 긴 줄이 제본쪽까지 닿지 않으면 기준보다 크게 나온다.', '',
         '위아래 기준은 위 13.3 / 아래 13.0mm. 글자 기준으로 잰다.', '',
         '| 쪽 | 이름 | 객체 | 기준 여백 좌/우 | 판면 실측 좌/우 | 글자 실측 좌/우 | 글자 위/아래 | 판정 |',
         '|---|---|---|---|---|---|---|---|']
    for pg, items in blocks:
        odd = pg.no % 2 == 1
        inner, outer = 14.7, 16.4
        left, right = (inner, outer) if odd else (outer, inner)
        side = '오른쪽 면' if odd else '왼쪽 면'
        txt = [it for it in items if it[0] == 'T']
        # 판면 = 재단 안쪽에 놓인 넓은 면. 글상자의 좌우 끝을 이것으로 읽는다.
        box = [it for it in items if it[0] == 'R' and it[3] > 20 and it[1] > -1]
        tl = min((it[1] for it in txt), default=0.0)
        tr = TRIM_W - max((it[1] + it[9] for it in txt), default=TRIM_W)
        tmeas = '%.1f / %.1f mm' % (tl, tr)
        # 글자 위/아래. 쪽번호는 원래 아래 여백 안에 앉으므로 빼고 잰다.
        # 베이스라인이 아니라 글자 윗선(대문자 높이)·아랫선(디센더)으로 어림한다.
        body = [it for it in txt
                if not (it[3].strip().isdigit() and len(it[3].strip()) <= 3
                        and it[2] > TRIM_H - 15)]
        folio = [it for it in txt if it not in body]
        if folio:
            rep.setdefault('folio', set()).add(
                '%s쪽 — 아래에서 %.1fmm' % (folio[0][3], TRIM_H - folio[0][2]))
        if body:
            mm_of = lambda pt: pt * 25.4 / 72
            tt = min(it[2] - 0.72 * mm_of(it[5]) for it in body)
            tb = TRIM_H - max(it[2] + 0.21 * mm_of(it[5]) for it in body)
            vmeas = '%.1f / %.1f mm' % (tt, tb)
            vbad = (tb < SPEC_BOTTOM - 1.5) or (tt < SPEC_TOP - 1.5)
        else:
            vmeas, vbad = '—', False
        if box:
            bl = min(it[1] for it in box)
            br = TRIM_W - max(it[1] + it[3] for it in box)
            bmeas = '%.1f / %.1f mm' % (bl, br)
        else:
            bl = br = None
            bmeas = '—'
        # 앞표지와 뒷표지는 제본쪽/바깥쪽 규칙을 따르지 않는다
        if pg.no == 1 or pg.no == len(blocks):
            L.append('| %d | %s | %d | 표지 — 좌우 대칭 | %s | %s | %s | 표지는 제본쪽/바깥쪽 규칙 적용 안 함 |'
                     % (pg.no, pg.title, len(items), bmeas, tmeas, vmeas))
            continue
        if bl is None:
            ok = '—'
        elif abs(bl - left) < 1.2 and abs(br - right) < 1.2:
            ok = '맞음'
        elif abs(bl - right) < 1.2 and abs(br - left) < 1.2:
            ok = '좌우 뒤바뀜 — 면 방향 확인'
        else:
            ok = '기준과 다름'
        if ok == '맞음' and vbad:
            ok = '위아래 여백 침범'
            rep.setdefault('margin_bleed', []).append(
                '%d쪽 %s — 글자 위/아래 %s (기준 %.1f / %.1f)'
                % (pg.no, pg.title, vmeas, SPEC_TOP, SPEC_BOTTOM))
        L.append('| %d | %s | %d | %.1f / %.1f mm (%s) | %s | %s | %s | %s |'
                 % (pg.no, pg.title, len(items), left, right, side, bmeas, tmeas, vmeas, ok))
    L += ['', '## 색 대응', '', '| 캔버스 HEX | CMYK 견본 | 정확도 | 쓰임 | 비고 |', '|---|---|---|---|---|']
    for h, v in sorted(rep.get('colors', {}).items(), key=lambda kv: -kv[1]['count']):
        s = pal.swatches.get(v['swatch'], {})
        cm = 'C%s M%s Y%s K%s' % (s.get('c'), s.get('m'), s.get('y'), s.get('k'))
        L.append('| %s | %s (%s) | %s | %s ×%d | %s |' %
                 (h, v['swatch'], cm, v['fit'], '·'.join(sorted(v['where'])), v['count'], v.get('note', '')))
    cols = rep.get('colors', {})
    fresh = [h for h, v in cols.items() if v['fit'] == '신규']
    bad   = [h for h, v in cols.items() if v['fit'] in ('근사', '미대응', '대응없음')]
    if fresh:
        L += ['', '### 새로 만든 견본 — 값 확인이 필요합니다', '',
              '기준 파일(건설업_노무관리_가이드북_2027_251203)에 없던 색입니다.',
              'CMYK 는 규칙으로 뽑은 값이라 제가 정한 것이고, 인쇄소 기준이 따로 있으면 그 값이 맞습니다.',
              '모두 global swatch 로 들어가 있어서 Illustrator 견본 패널에서 값 하나만 고치면',
              '그 색을 쓴 요소가 전부 따라옵니다.', '']
        for h in sorted(fresh, key=lambda h: -cols[h]['count']):
            sw = pal.swatches.get(cols[h]['swatch'], {})
            L.append('- `%s` → **%s** (C%s M%s Y%s K%s) — %s ×%d'
                     % (h, cols[h]['swatch'], sw.get('c'), sw.get('m'), sw.get('y'), sw.get('k'),
                        '·'.join(sorted(cols[h]['where'])), cols[h]['count']))
        # 면으로만 쓰이고 잉크가 거의 안 들어가는, 서로 구분이 안 되는 옅은 색들
        pale = sorted(h for h in fresh
                      if cols[h]['where'] <= {'면'}
                      and sum(pal.swatches.get(cols[h]['swatch'], {}).get(c, 0) for c in 'cmyk') <= 12)
        if len(pale) > 2:
            L += ['', '  거의 같은 옅은 면이 %d종 있습니다 — %s.' % (len(pale), ', '.join('`%s`' % h for h in pale)),
                  '  인쇄에서는 서로 구분되지 않으니 몇 개로 합치는 편이 깔끔합니다.']
    L += ['', '### 기존 견본으로 대신한 색', '']
    L += ['- 없음'] if not bad else ['- `%s` → %s (%s) — %s' % (h, cols[h]['swatch'],
                                                               cols[h]['fit'], cols[h].get('note', ''))
                                     for h in bad]
    L += ['', '## 글자 크기', '', '| pt | 폰트 | 줄 수 |', '|---|---|---|']
    for (pt, ps), n in sorted(rep.get('sizes', {}).items(), key=lambda kv: -kv[0][0]):
        L.append('| %s | %s | %d |' % (pt, ps, n))
    if rep.get('folio'):
        L += ['', '## 쪽번호', '', '기준은 아래에서 6.4mm. 쪽번호는 위 표의 위/아래 측정에서 뺐습니다.', '']
        L += ['- %s' % s for s in sorted(rep['folio'])]
    if rep.get('margin_bleed'):
        L += ['', '## 위아래 여백을 넘은 면', '',
              '기준은 위 %.1f / 아래 %.1fmm 입니다. 캔버스 쪽 레이아웃을 손봐야 합니다.' % (SPEC_TOP, SPEC_BOTTOM), '']
        L += ['- %s' % s for s in rep['margin_bleed']]
    if rep.get('images'):
        L += ['', '## 그림', ''] + ['- %s' % s for s in rep['images']]
    if rep.get('missing_images'):
        L += ['', '### 찾지 못한 그림', ''] + ['- %s' % s for s in rep['missing_images']]
    if rep.get('fourcolor'):
        L += ['', '## 작은 글자에 쓰인 4도 색', '',
              '작은 글자를 네 판으로 찍으면 핀이 조금만 어긋나도 테가 집니다.',
              '먹 단색으로 바꿀지 확인해 주세요.', '']
        L += ['| 견본 | CMYK | 크기 | 줄 수 | 예 |', '|---|---|---|---|---|']
        for (nm, pt), fc in sorted(rep['fourcolor'].items(), key=lambda kv: -kv[1]['n']):
            sv = pal.swatches.get(nm, {})
            L.append('| %s | C%s M%s Y%s K%s | %spt | %d | %s |'
                     % (nm, sv.get('c'), sv.get('m'), sv.get('y'), sv.get('k'), pt, fc['n'], fc['eg']))
    if rep.get('bleed'):
        L += ['', '## 재단 밖으로 늘린 요소', ''] + ['- %s' % s for s in sorted(set(rep['bleed']))]
    if rep.get('skipped'):
        L += ['', '## 생략', ''] + ['- %s' % s for s in sorted(set(rep['skipped']))]
    open(path, 'w', encoding='utf-8').write('\n'.join(L) + '\n')


if __name__ == '__main__':
    main()
